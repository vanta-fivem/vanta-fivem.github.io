// Merges a server bundle into what is kept.
function bxAbsorb(data) {
  if (!data) return data;
  bxList(data.accounts).forEach(account => {
    Flux.accounts[account.id] = { ...(Flux.accounts[account.id] || {}), ...account };
  });
  bxList(data.posts).forEach(post => { Flux.posts[post.id] = post; });
  bxList(data.people).forEach(person => {
    Flux.accounts[person.id] = { ...(Flux.accounts[person.id] || {}), ...person };
  });
  if (data.account) Flux.accounts[data.account.id] = { ...(Flux.accounts[data.account.id] || {}), ...data.account };
  return data;
}

/* --- Pictures, fetched once and kept ---------------------------------------- */

const bxPending = { avatars: new Set(), media: new Set() };

function bxPaintAvatar(el, src) {
  if (!src) return;
  el.style.backgroundImage = `url('${src}')`;
  el.classList.add('has-photo');
  el.textContent = '';
}

function bxPaintMedia(img, src) {
  if (src && img.getAttribute('src') !== src) img.src = src;
}

async function bxLoadAvatars(ids) {
  const wanted = [...new Set(ids)].filter(id => !bxPending.avatars.has(id)).slice(0, 40);
  if (!wanted.length) return;
  wanted.forEach(id => bxPending.avatars.add(id));
  const res = await nuiRequest('flux:avatars', { ids: wanted }, { quiet: true });
  wanted.forEach(id => {
    bxPending.avatars.delete(id);
    const account = Flux.accounts[id];
    const key = `${id}:${account ? account.av : 0}`;
    const src = res.ok ? bxSafeImage((res.data || {})[String(id)]) : '';
    Flux.avatars.set(key, src);
    document.querySelectorAll(`[data-av="${key}"]`).forEach(el => bxPaintAvatar(el, src));
  });
}

async function bxLoadMedia(ids) {
  const wanted = [...new Set(ids)].filter(id => !bxPending.media.has(id));
  for (let i = 0; i < wanted.length; i += 12) {
    const chunk = wanted.slice(i, i + 12);
    chunk.forEach(id => bxPending.media.add(id));
    const res = await nuiRequest('flux:media', { ids: chunk }, { quiet: true });
    chunk.forEach(id => {
      bxPending.media.delete(id);
      const src = res.ok ? bxSafeImage((res.data || {})[String(id)]) : '';
      if (!src) return;
      Flux.media.set(id, src);
      document.querySelectorAll(`img[data-media="${id}"]`).forEach(img => bxPaintMedia(img, src));
    });
  }
}

// Fills in every picture under `container` that is already known, and asks
// for the rest in one go.
function bxHydrate(container) {
  if (!container) return;
  const avatarIds = [];
  container.querySelectorAll('[data-av]').forEach(el => {
    const key = el.dataset.av;
    const [id, version] = key.split(':');
    if (version === '0' || el.classList.contains('has-photo')) return;
    if (Flux.avatars.has(key)) bxPaintAvatar(el, Flux.avatars.get(key));
    else avatarIds.push(Number(id));
  });
  const mediaIds = [];
  container.querySelectorAll('img[data-media]').forEach(img => {
    const id = Number(img.dataset.media);
    if (Flux.media.has(id)) bxPaintMedia(img, Flux.media.get(id));
    else mediaIds.push(id);
  });
  if (avatarIds.length) bxLoadAvatars(avatarIds);
  if (mediaIds.length) bxLoadMedia(mediaIds);
}

// A photo from the gallery, at the size Flux draws it. contain: whole picture
// in a square (avatar) or cropped to the banner's shape.
function bxShrink(src, width, height, quality = 0.84) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ratio = width / height;
      let sw = img.width;
      let sh = img.width / ratio;
      if (sh > img.height) {
        sh = img.height;
        sw = img.height * ratio;
      }
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
}

