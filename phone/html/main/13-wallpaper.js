// Wallpapers: a photo from the gallery, cut to the screen's shape and kept by
// the server per SIM and screen (server/requests/09-wallpaper.lua). They used
// to be web addresses, which every phone showing one fetched from that site -
// handing it the player's IP address. Settings → Fond d'ecran sets them.

// Cut here, so the server keeps only what the screen shows: about 500 x 1080
// of a game capture, instead of the whole 1920 x 1080 frame.
const WALLPAPER_MAX_HEIGHT = 1280;
const WALLPAPER_MAX_CHARS = 280000;

function wallpaperAspect() {
  const w = lockScreen.clientWidth;
  const h = lockScreen.clientHeight;
  return w > 0 && h > 0 ? w / h : 374 / 794;
}

// The middle of the photo in the screen's shape, as a JPEG; null when the
// picture cannot be read.
function cutWallpaper(dataUri) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const aspect = wallpaperAspect();
      let sw = img.width;
      let sh = img.height;
      if (sw / sh > aspect) sw = Math.round(sh * aspect);
      else sh = Math.round(sw / aspect);

      const scale = Math.min(1, WALLPAPER_MAX_HEIGHT / sh);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(sw * scale));
      canvas.height = Math.max(1, Math.round(sh * scale));
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);

      let quality = 0.86;
      let out = canvas.toDataURL('image/jpeg', quality);
      while (out.length > WALLPAPER_MAX_CHARS && quality > 0.4) {
        quality -= 0.08;
        out = canvas.toDataURL('image/jpeg', quality);
      }
      resolve(out.length <= WALLPAPER_MAX_CHARS ? out : null);
    };
    img.onerror = () => resolve(null);
    img.src = dataUri;
  });
}

// Asked for once per SIM - the opening of the phone does not carry them, or
// every opening would wait on a few hundred kilobytes. Wallpapers.ready lets
// Settings paint its previews once they are in.
function loadWallpapers() {
  const sim = (Phone.state.sim && Phone.state.sim.number) || null;
  if (sim === Wallpapers.sim) return Wallpapers.ready;
  Wallpapers.sim = sim;
  Wallpapers.home = '';
  Wallpapers.lock = '';
  setTheme();
  if (!sim) return (Wallpapers.ready = Promise.resolve());

  Wallpapers.ready = nuiRequest('wallpaper:get', {}, { quiet: true }).then((res) => {
    // Another SIM went in meanwhile: its own request is on its way.
    if (Wallpapers.sim !== sim) return;
    if (!res.ok || !res.data || Array.isArray(res.data)) {
      Wallpapers.sim = null; // asked again at the next opening
      return;
    }
    Wallpapers.home = typeof res.data.home === 'string' ? res.data.home : '';
    Wallpapers.lock = typeof res.data.lock === 'string' ? res.data.lock : '';
    setTheme();
  });
  return Wallpapers.ready;
}

// One screen's wallpaper, or both ('lock', ['lock', 'home']), from a gallery
// photo: its original, not the grid's small copy, since a wallpaper fills the
// screen - fetched and cut once for both. Says why when it fails.
async function setWallpaperFromGallery(screens, photoId) {
  const photo = await nuiRequest('gallery:get', { id: photoId, data: true });
  if (!photo.ok) return false;
  const image = await cutWallpaper(photo.data && photo.data.image_data);
  if (!image) {
    push(t('wallpaper.title'), t('wallpaper.unreadable'));
    return false;
  }
  let done = true;
  for (const screen of [].concat(screens)) done = (await saveWallpaper(screen, image)) && done;
  return done;
}

// '' puts the phone's own background back.
async function saveWallpaper(screen, image) {
  const res = await nuiRequest('wallpaper:set', { screen, image });
  if (!res.ok) return false;
  Wallpapers[screen] = image;
  setTheme();
  return true;
}
