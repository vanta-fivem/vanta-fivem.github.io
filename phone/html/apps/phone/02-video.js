const PHONE_VIDEO = { w: 216, h: 288, everyMs: 80, quality: 0.6, window: 3, giveUpMs: 1000 };
const phoneVideo = {
  capture: null,
  inflight: [],       // when each frame not yet confirmed by the server left
  encoding: false,
  lastAt: 0,
  type: null,
  seqs: new Map(),    // per sender, the newest frame received
  images: new Map()   // per sender, the newest frame decoded, to repaint a redrawn screen
};

// WebP carries the same picture in a quarter to a third fewer bytes than JPEG,
// and fewer bytes is what travels faster. A page that cannot write WebP hands
// back a PNG instead, which is how to tell.
function phoneVideoType() {
  if (!phoneVideo.type) {
    const probe = document.createElement('canvas');
    probe.width = probe.height = 2;
    phoneVideo.type = probe.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  }
  return phoneVideo.type;
}

function startPhoneVideo() {
  if (phoneVideo.capture || typeof createGameView !== 'function') return;

  const canvas = document.createElement('canvas');
  canvas.width = PHONE_VIDEO.w;
  canvas.height = PHONE_VIDEO.h;
  canvas.className = 'call-video__self-canvas';

  const view = createGameView(canvas);
  if (!view) {
    push(t('call.video'), t('call.videoUnavailable'));
    return;
  }

  const W = window.innerWidth || 1920;
  const H = window.innerHeight || 1080;
  const dpr = window.devicePixelRatio || 1;
  let w = H * 0.75;
  let h = H;
  if (w > W) {
    w = W;
    h = W / 0.75;
  }
  view.setCrop((W - w) / 2 / W, (H - h) / 2 / H, w / W, h / H, W * dpr, H * dpr);

  phoneVideo.capture = { canvas, view, live: false, timer: 0 };
  phoneVideo.inflight = [];
  phoneVideo.encoding = false;
  pumpPhoneVideo();
}

function stopPhoneVideo() {
  const capture = phoneVideo.capture;
  if (!capture) return;
  clearTimeout(capture.timer);
  capture.view.dispose();
  capture.canvas.remove();
  phoneVideo.capture = null;
  phoneVideo.inflight = [];
  phoneVideo.encoding = false;
}

// Sends a frame if one is due and there is room for it, otherwise books the
// moment to look again. Runs on the beat, and again whenever a confirmation
// frees a place, so a frame never sits waiting for the next tick.
function pumpPhoneVideo() {
  const capture = phoneVideo.capture;
  if (!capture) return;
  clearTimeout(capture.timer);
  // Mid-encode: the encode calls back here when it is done.
  if (phoneVideo.encoding) return;

  const now = performance.now();
  phoneVideo.inflight = phoneVideo.inflight.filter(sentAt => now - sentAt < PHONE_VIDEO.giveUpMs);

  let wait = PHONE_VIDEO.everyMs - (now - phoneVideo.lastAt);
  if (wait <= 0 && phoneEl.classList.contains('hidden')) wait = 250;
  if (wait <= 0 && phoneVideo.inflight.length >= PHONE_VIDEO.window) {
    wait = PHONE_VIDEO.giveUpMs - (now - phoneVideo.inflight[0]);
  }
  // Until the game view is really showing the game, there is nothing to send.
  if (wait <= 0 && !capture.live) {
    capture.live = capture.view.isLive();
    if (!capture.live) wait = 100;
  }
  if (wait > 0) {
    capture.timer = setTimeout(pumpPhoneVideo, Math.max(10, wait));
    return;
  }

  phoneVideo.lastAt = now;
  phoneVideo.encoding = true;

  // Encoded and read off the page's main thread, so sending video does not
  // cost the phone its own smoothness.
  capture.canvas.toBlob(blob => {
    if (phoneVideo.capture !== capture) return;
    if (!blob) {
      phoneVideo.encoding = false;
      pumpPhoneVideo();
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (phoneVideo.capture !== capture) return;
      phoneVideo.encoding = false;
      if (typeof reader.result === 'string') {
        phoneVideo.inflight.push(performance.now());
        nuiPost('videoFrame', { frame: reader.result });
      }
      pumpPhoneVideo();
    };
    reader.readAsDataURL(blob);
  }, phoneVideoType(), PHONE_VIDEO.quality);
}

// Paints a sender's newest decoded frame into its tile, if the tile is on
// screen. A canvas, not an <img>: swapping an image's source shows nothing
// while the new one decodes, which is a blink on every frame.
function paintVideoTile(key) {
  const image = phoneVideo.images.get(key);
  if (!image) return;
  document.querySelectorAll('canvas[data-video]').forEach(tile => {
    if (tile.dataset.video !== key) return;
    if (tile.width !== image.naturalWidth || tile.height !== image.naturalHeight) {
      tile.width = image.naturalWidth;
      tile.height = image.naturalHeight;
    }
    tile.getContext('2d').drawImage(image, 0, 0);
  });
}

// --- Keypad tones ------------------------------------------------------------
// The real DTMF pairs, so the keypad sounds like a phone's.
