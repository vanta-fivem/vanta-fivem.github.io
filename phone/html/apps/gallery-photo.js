// A photo of Photos on a page of its own (14/11/2026), pushed in from the
// grid like a contact's card - it used to be a sheet over the grid. The
// picture as large as the screen allows, when and where it was taken, and
// what can be done with it. The grid is drawn from small copies, so opening a
// photo is what fetches the original - and its neighbours', kept once fetched.
function galleryPhotoPage(ctx) {
  const { app, body, panel, images, showGrid, refresh } = ctx;
  const fullCache = new Map();
  const glyph = (name) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  const FILTERS = { normal: 'camera.filterNormal', bw: 'camera.filterBw', vintage: 'camera.filterVintage', saturated: 'camera.filterSaturated' };
  let shown = -1;   // the index on screen, -1 when the grid is

  function when(timestamp) {
    const d = new Date(typeof timestamp === 'number' ? timestamp : String(timestamp || '').replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return { short: '', long: '', time: '' };
    const locale = dateLocale();
    return {
      short: d.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
      long: d.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
      time: d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
    };
  }

  // A data URL's weight, from its base64 length.
  const weight = (dataUrl) => {
    const bytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
    return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  };

  // direction: 'forward' from the grid; none to page from one photo to the next.
  function showPhoto(index, direction) {
    const img = images()[index];
    if (!img) return showGrid('back');
    shown = index;
    app.classList.add('is-photo');
    const total = images().length;
    const date = when(img.timestamp);

    const view = renderView(body, (el) => {
      el.innerHTML = `
        <div class="photo-page">
          <div class="photo-page__bar">
            <button class="photo-page__back" data-action="back" data-view-back>${glyph('chevron-left')}<span>${t('app.gallery')}</span></button>
            <div class="photo-page__when"><strong>${escapeHtml(date.short)}</strong><small>${escapeHtml(date.time)}</small></div>
            <span class="photo-page__count">${index + 1} / ${total}</span>
          </div>
          <div class="photo-page__stage" role="img" aria-label="${escapeHtml(t('photo.cell', { n: index + 1 }))}">
            ${total > 1 ? `<button class="photo-page__step is-prev" data-action="prev" aria-label="${t('gallery.previous')}">${glyph('chevron-left')}</button>
            <button class="photo-page__step is-next" data-action="next" aria-label="${t('gallery.next')}">${glyph('chevron-left')}</button>` : ''}
          </div>
          <div class="photo-page__group">
            <div class="photo-page__row"><span>${t('gallery.taken')}</span><strong>${escapeHtml(date.long)}${date.time ? ` · ${escapeHtml(date.time)}` : ''}</strong></div>
            <div class="photo-page__row"><span>${t('gallery.place')}</span><strong>${escapeHtml(img.place || t('gallery.noPlace'))}</strong></div>
            <div class="photo-page__row"><span>${t('gallery.filter')}</span><strong>${t(FILTERS[img.filter] || FILTERS.normal)}</strong></div>
            <div class="photo-page__row"><span>${t('gallery.size')}</span><strong class="photo-page__size">…</strong></div>
          </div>
          <div class="photo-page__group">
            <button class="photo-page__action" data-action="wallpaper">${glyph('gallery')}<span>${t('gallery.useAsWallpaper')}</span></button>
          </div>
          <div class="photo-page__group">
            <button class="photo-page__action is-danger" data-action="delete">${glyph('trash')}<span>${t('gallery.delete')}</span></button>
          </div>
        </div>
      `;
    }, direction);
    if (direction) appContent.scrollTop = 0;

    const stage = view.querySelector('.photo-page__stage');
    const size = view.querySelector('.photo-page__size');
    // This photo first, then the ones on either side: paging on shows them
    // sharp. Any other still waiting was paged past.
    const near = total > 1 ? [index + 1, index - 1].map((n) => images()[(n + total) % total].id) : [];
    line.filter((id) => id !== img.id && !near.includes(id)).forEach(drop);
    paint(img, stage, size);
    near.forEach((id) => original(id));

    const run = {
      back: () => showGrid('back'),
      prev: () => showPhoto((index - 1 + total) % total),
      next: () => showPhoto((index + 1) % total),
      wallpaper: () => chooseWallpaper(img),
      delete: () => confirmDelete(img)
    };
    view.onclick = (event) => {
      const button = event.target.closest('[data-action]');
      if (button && run[button.dataset.action]) run[button.dataset.action]();
    };
  }

  // Originals, fetched once each, one after the other and half a second apart
  // at least: the pace the server allows (Config.EventCooldownMs) - paging
  // through quickly used to get "Too fast". The photo on screen goes first;
  // those paged past before their turn are taken out of the line.
  const SERVER_GAP = 500;
  const line = [];             // ids waiting their turn
  const waiting = new Map();   // id -> resolve, while in the line
  let fetching = false;

  function original(id, first = false) {
    if (!fullCache.has(id)) {
      fullCache.set(id, new Promise((resolve) => waiting.set(id, resolve)));
      line.push(id);
    }
    if (first && line.includes(id)) line.unshift(...line.splice(line.indexOf(id), 1));
    fetchInTurn();
    return fullCache.get(id);
  }

  function drop(id) {
    line.splice(line.indexOf(id), 1);
    waiting.get(id)(null);
    waiting.delete(id);
    fullCache.delete(id);   // asked for again if opened
  }

  async function fetchInTurn() {
    if (fetching) return;
    fetching = true;
    while (line.length) {
      const id = line.shift();
      const started = Date.now();
      // Only the photo on screen says it when it fails.
      const res = await nuiRequest('gallery:get', { id }, { quiet: images()[shown]?.id !== id });
      const full = res.ok && res.data ? res.data.image_data : null;
      if (!full) fullCache.delete(id);
      waiting.get(id)(full);
      waiting.delete(id);
      await new Promise((r) => setTimeout(r, Math.max(0, SERVER_GAP - (Date.now() - started))));
    }
    fetching = false;
  }

  // A picture decoded, ready to be shown without a blank frame.
  function decoded(src) {
    const image = new Image();
    image.src = src;
    return image.decode().then(() => image, () => null);
  }

  // The frame takes the photo's exact shape: no black bands at its sides.
  function fit(stage, src, image) {
    if (!stage.isConnected) return;   // paged on, or left, meanwhile
    stage.style.backgroundImage = `url('${src}')`;
    stage.style.setProperty('--photo-shape', image.naturalWidth / image.naturalHeight);
  }

  // No spinner (14/11): the thumbnail is shown at once, in the photo's own
  // shape (it has the same), and the original takes its place once decoded -
  // the photo only sharpens. Then its pixels and weight.
  async function paint(img, stage, size) {
    let sharp = false;
    const thumb = galleryThumbs.get(img.id);
    if (thumb) {
      stage.style.backgroundImage = `url('${thumb}')`;
      decoded(thumb).then((small) => { if (small && !sharp) fit(stage, thumb, small); });
    }
    const full = await original(img.id, true);
    const big = full && await decoded(full);
    if (!big || !stage.isConnected) return;
    sharp = true;
    fit(stage, full, big);
    // A photo kept by a photo host is a link: its weight is not known here.
    const known = String(full).startsWith('data:') ? ` · ${weight(full)}` : '';
    size.textContent = `${big.naturalWidth} × ${big.naturalHeight}${known}`;
  }

  // Lock screen, home screen or both, as iOS asks it (main/13-wallpaper.js).
  function chooseWallpaper(img) {
    presentSheet(panel, (host) => {
      host.innerHTML = `
        <div class="ios-sheet photo-choice" role="dialog" aria-label="${t('gallery.useAsWallpaper')}">
          <div class="ios-sheet__bar"></div>
          <p class="photo-choice__title">${t('gallery.useAsWallpaper')}</p>
          <button class="photo-choice__btn" data-screens="lock">${t('gallery.lockScreen')}</button>
          <button class="photo-choice__btn" data-screens="home">${t('gallery.homeScreen')}</button>
          <button class="photo-choice__btn" data-screens="lock home">${t('gallery.bothScreens')}</button>
          <button class="photo-choice__btn is-cancel" data-screens="">${t('common.cancel')}</button>
        </div>
      `;
      host.querySelector('.photo-choice').onclick = async (event) => {
        const button = event.target.closest('[data-screens]');
        if (!button) return;
        dismissSheet(panel);
        const screens = button.dataset.screens.split(' ').filter(Boolean);
        if (screens.length && await setWallpaperFromGallery(screens, img.id)) push(t('wallpaper.title'), t('gallery.wallpaperSet'));
      };
    });
  }

  // Deleting cannot be undone: asked once, the photo shown in the question.
  function confirmDelete(img) {
    presentSheet(panel, (host) => {
      host.innerHTML = `
        <div class="ios-sheet photo-choice" role="alertdialog" aria-label="${t('gallery.delete')}">
          <div class="ios-sheet__bar"></div>
          <p class="photo-choice__title">${t('gallery.deleteHint')}</p>
          <button class="photo-choice__btn is-danger" data-answer="yes">${t('gallery.delete')}</button>
          <button class="photo-choice__btn is-cancel" data-answer="no">${t('common.cancel')}</button>
        </div>
      `;
      host.querySelector('.photo-choice').onclick = async (event) => {
        const button = event.target.closest('[data-answer]');
        if (!button) return;
        dismissSheet(panel);
        if (button.dataset.answer !== 'yes') return;
        const deleted = await nuiRequest('gallery:delete', { id: img.id });
        if (!deleted.ok) return;
        fullCache.delete(img.id);
        const at = shown;
        await refresh(true);
        // The next photo takes its place; the grid when there is none left.
        if (!images().length) showGrid('back');
        else showPhoto(Math.min(at, images().length - 1));
      };
    });
  }

  // ← and → page through the photos while one is open.
  function onKey(event) {
    if (shown < 0 || !body.isConnected || panel.querySelector('.ios-sheet')) return;
    if (event.key === 'ArrowLeft') body.querySelector('[data-action="prev"]')?.click();
    if (event.key === 'ArrowRight') body.querySelector('[data-action="next"]')?.click();
  }
  document.addEventListener('keydown', onKey);
  onAppTeardown(() => {
    document.removeEventListener('keydown', onKey);
    [...line].forEach(drop);   // the app closed: nothing more to fetch
  });

  // Back on the grid, the photos still waiting are not needed any more.
  Object.assign(ctx, { showPhoto, leavePhoto: () => { shown = -1; [...line].forEach(drop); } });
}
