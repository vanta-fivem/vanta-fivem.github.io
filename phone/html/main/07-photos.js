const PHOTO_FILTERS = {
  normal: 'none',
  bw: 'grayscale(1)',
  vintage: 'sepia(.55) contrast(1.08)',
  saturated: 'saturate(1.7)'
};

// A capture is re-encoded twice: the photo itself, and a small copy for the
// gallery grid. Without the second one, opening Photos would drag every
// original back out of the database just to draw a row of thumbnails.
//
// `crop` is the viewfinder's rectangle in viewport pixels. screenshot-basic
// hands back the whole game window at native resolution, so cutting that
// rectangle out of it - rather than scaling the window down - is what makes the
// photo match the viewfinder exactly and stay pixel-for-pixel sharp.
// A 3x3 unsharp mask: each pixel pushed away from the average of its four
// neighbours. Enlarging spreads every edge across several pixels; this pulls
// them back in. Light on purpose - past a point it only draws halos.
function sharpenCanvas(ctx, w, h, amount) {
  if (amount <= 0 || w < 3 || h < 3) return;

  const source = ctx.getImageData(0, 0, w, h);
  const out = ctx.createImageData(w, h);
  const s = source.data;
  const d = out.data;
  const row = w * 4;
  const centre = 1 + 4 * amount;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * row + x * 4;
      const up = y > 0 ? i - row : i;
      const down = y < h - 1 ? i + row : i;
      const left = x > 0 ? i - 4 : i;
      const right = x < w - 1 ? i + 4 : i;

      for (let c = 0; c < 3; c++) {
        const v = s[i + c] * centre - amount * (s[up + c] + s[down + c] + s[left + c] + s[right + c]);
        d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      d[i + 3] = 255;
    }
  }

  ctx.putImageData(out, 0, 0);
}

function prepareShot(dataUri, filter = 'normal', options = {}) {
  const { maxSize = 1920, quality = 0.86, maxBytes = 800000, thumbSize = 360, crop = null, minOutput = null } = options;

  return new Promise((resolve) => {
    if (typeof dataUri !== 'string' || !dataUri.startsWith('data:image')) {
      resolve({ full: dataUri, thumb: dataUri });
      return;
    }

    const img = new Image();

    img.onload = () => {
      const css = PHOTO_FILTERS[filter] || 'none';

      // A hidden CEF view reports a zero-sized window; cropping against that
      // would divide by zero, so fall back to the whole frame.
      const usable = crop && window.innerWidth > 0 && window.innerHeight > 0;
      const rx = usable ? img.width / window.innerWidth : 1;
      const ry = usable ? img.height / window.innerHeight : 1;

      const src = usable
        ? {
            x: Math.max(0, Math.round(crop.left * rx)),
            y: Math.max(0, Math.round(crop.top * ry)),
            w: Math.max(1, Math.min(img.width, Math.round(crop.width * rx))),
            h: Math.max(1, Math.min(img.height, Math.round(crop.height * ry)))
          }
        : { x: 0, y: 0, w: img.width, h: img.height };

      // A zoomed shot is a small piece of the frame. Saved at that size it was
      // stretched by whatever displayed it later, with a cheap filter and no
      // sharpening, which is most of why it looked like mush. Enlarging it once
      // here, carefully, and putting the edges back is what a phone's digital
      // zoom does. It cannot add detail the frame never had; it can stop
      // throwing away the detail it does have.
      const floorW = minOutput ? Math.round(minOutput.width * rx) : 0;
      const enlarge = floorW > src.w ? floorW / src.w : 1;

      function encode(maxDimension, startQuality, ceiling, allowEnlarge) {
        const grow = allowEnlarge ? enlarge : 1;
        const scale = Math.min(grow, maxDimension / Math.max(src.w, src.h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(src.w * scale));
        canvas.height = Math.max(1, Math.round(src.h * scale));

        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.filter = css;
        ctx.drawImage(img, src.x, src.y, src.w, src.h, 0, 0, canvas.width, canvas.height);
        ctx.filter = 'none';

        if (scale > 1.05) sharpenCanvas(ctx, canvas.width, canvas.height, Math.min(0.45, (scale - 1) * 0.14));

        // Game frames compress unevenly, so a fixed quality is no size
        // guarantee - step down until it actually fits.
        let q = startQuality;
        let out = canvas.toDataURL('image/jpeg', q);
        while (out.length > ceiling && q > 0.4) {
          q -= 0.08;
          out = canvas.toDataURL('image/jpeg', q);
        }
        return out;
      }

      resolve({
        full: encode(maxSize, quality, maxBytes, true),
        thumb: encode(thumbSize, 0.66, 60000, false)
      });
    };

    img.onerror = () => resolve({ full: dataUri, thumb: dataUri });
    img.src = dataUri;
  });
}

// The phone is an overlay drawn on top of the game, so it has to step out of
// frame for the duration of a capture. Two frames plus a beat gives CEF time
// to actually paint the hidden state before the shot is taken.
async function withPhoneHidden(run) {
  if (isDemoMode) return run();

  document.body.classList.add('capturing');
  await new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 70)));
  });

  try {
    return await run();
  } finally {
    document.body.classList.remove('capturing');
  }
}

// Thumbnails already fetched, by gallery id, for Photos and the photo picker.
// A photo never changes once taken, so opening either again is instant; a
// deleted one simply stops being listed.
const galleryThumbs = new Map();
const THUMB_BATCH = 6;

// The player's photos, newest first, without their pictures: a few bytes
// each, so a grid of them is drawn at once and loadGalleryThumbs fills it.
// Waiting for every thumbnail first - half a megabyte for twenty-odd photos,
// sent 32 KB per round trip - is what kept Photos and the picker from opening.
async function listGalleryPhotos() {
  const res = await nuiRequest('gallery:ids');
  // An empty Lua table can come through as {} rather than [].
  return res.ok && Array.isArray(res.data) ? res.data : [];
}

// Pictures by id, through `action` (answers [{ id, thumb_data }]): the ones in
// `cache` straight away, the rest six per request in the order given.
// onThumb(id, thumb) gets null for one that never comes (deleted meanwhile, or
// a failed answer); keepGoing() stops the requests once the grid showing them
// is gone. Photos and the picker use it, and Market for its listings.
async function loadThumbs(action, cache, ids, onThumb, keepGoing) {
  const missing = ids.filter(id => {
    if (!cache.has(id)) return true;
    onThumb(id, cache.get(id));
    return false;
  });

  for (let i = 0; i < missing.length && keepGoing(); i += THUMB_BATCH) {
    const batch = missing.slice(i, i + THUMB_BATCH);
    const answer = await nuiRequest(action, { ids: batch }, { quiet: true });
    const found = new Map((answer.ok && Array.isArray(answer.data) ? answer.data : []).map(row => [row.id, row.thumb_data]));
    found.forEach((thumb, id) => cache.set(id, thumb));
    batch.forEach(id => onThumb(id, found.get(id) || null));
  }
}

function loadGalleryThumbs(ids, onThumb, keepGoing) {
  return loadThumbs('gallery:thumbs', galleryThumbs, ids, onThumb, keepGoing);
}

// Shared photo picker. Anywhere the phone asks for an image (Ember profile,
// Flux media, a Market listing), the player should be able to reuse a shot
// they already took instead of having to produce a URL. It opens straight
// away on grey squares, then fills them as the thumbnails land.
async function pickPhotoFromGallery(panel, onPick) {
  presentSheet(panel, () => {
    panel.innerHTML = `
      <div class="ios-sheet ember-sheet">
        <div class="ios-sheet__bar"></div>
        <div class="ember-sheet__head">
          <strong>${t('photo.pick')}</strong>
          <button id="pickClose" class="ember-sheet__close" aria-label="${t('common.close')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
        </div>
        <div class="photo-grid" id="pickGrid" aria-busy="true">${'<span class="photo-cell is-loading"></span>'.repeat(9)}</div>
      </div>
    `;
    panel.querySelector('#pickClose').onclick = () => dismissSheet(panel);
  });

  const grid = panel.querySelector('#pickGrid');
  const images = await listGalleryPhotos();
  if (!grid || !grid.isConnected) return;

  if (!images.length) {
    grid.outerHTML = `
      <div class="ios-empty tall">
        <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-camera"></use></svg>
        <strong>${t('photo.none')}</strong>
        <span>${t('photo.noneHint')}</span>
      </div>
    `;
    return;
  }

  const cells = new Map();
  grid.innerHTML = '';
  images.forEach((image, index) => {
    const cell = document.createElement('button');
    cell.className = 'photo-cell is-loading';
    cell.disabled = true;
    cell.setAttribute('aria-label', t('photo.cell', { n: index + 1 }));
    cell.onclick = () => {
      dismissSheet(panel);
      // The small copy is deliberately what gets handed over: these end up as
      // avatars and post media in other tables, which have no business holding
      // a 1920px original. The whole row too: Messages sends a photo by its
      // gallery id.
      onPick(image.thumb_data, image);
    };
    grid.appendChild(cell);
    cells.set(image.id, { cell, image });
  });

  // Ready to be picked once its picture is in; one that never comes stops
  // pulsing and stays out of reach.
  await loadGalleryThumbs(images.map(image => image.id), (id, thumb) => {
    const { cell, image } = cells.get(id);
    cell.classList.remove('is-loading');
    if (!thumb) return;
    image.thumb_data = thumb;
    cell.style.backgroundImage = `url('${thumb}')`;
    cell.disabled = false;
  }, () => grid.isConnected);
  grid.removeAttribute('aria-busy');
}

// Escaped: a notification carries other players' words - a text's body, a
// DarkChat pseudo - and it used to be written in as raw markup, so anyone
// could run script in someone else's phone with a single SMS.
