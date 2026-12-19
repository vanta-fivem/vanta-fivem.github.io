// The Control Center, continued (main/15-control-center.js): its two sliders
// and the pull from the top right corner that brings it down.

// --- The two sliders: the finger's height is the value ---------------------------
// Brightness shows as it moves and is saved when let go; the volume is this
// PC's and is kept as it moves.
function sliderValue(el, event) {
  const rect = el.getBoundingClientRect();
  return Math.max(0, Math.min(1, (rect.bottom - event.clientY) / rect.height));
}

function slide(name, v, done) {
  setSlider(name, v);
  if (name === 'volume') {
    CC.volume = Math.round(v * 100) / 100;
    applyControlCenter();
    if (done) ccSaveLocal();
    return;
  }
  const brightness = Math.round((0.35 + 0.65 * v) * 100) / 100;
  phoneEl.style.setProperty('--brightness', String(brightness));
  if (done) ccSaveSettings({ brightness });
}

ccPanel.querySelectorAll('[data-slider]').forEach(el => {
  let dragging = false;
  el.addEventListener('pointerdown', (event) => {
    dragging = true;
    try { el.setPointerCapture(event.pointerId); } catch (err) { /* released */ }
    slide(el.dataset.slider, sliderValue(el, event), false);
  });
  el.addEventListener('pointermove', (event) => { if (dragging) slide(el.dataset.slider, sliderValue(el, event), false); });
  const end = (event) => { if (!dragging) return; dragging = false; slide(el.dataset.slider, sliderValue(el, event), true); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', () => { dragging = false; renderControlCenter(); });
  el.addEventListener('keydown', (event) => {
    const step = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const now = Number(el.getAttribute('aria-valuenow')) / 100;
    slide(el.dataset.slider, Math.max(0, Math.min(1, now + step)), true);
  });
});

// --- Pulled down from the top right corner ------------------------------------
// The same gesture as the Notification Center: it follows the pointer, then
// settles; a plain click opens it, Echap or the bar at its foot closes it.
let ccDrag = null;

function ccSet(down, animate) {
  ccPanel.classList.add('is-shown');
  ccPanel.classList.toggle('is-anim', !!animate && !prefersReducedMotion());
  const up = Math.round(ccPanel.offsetHeight - down);
  ccPanel.style.transform = `translateY(${-up}px)`;
  // Only the part already down on the screen shows, as on an iPhone: the part
  // still above it hung outside the phone, over the game (08/11).
  ccPanel.style.clipPath = `inset(${up}px 0 0 0 round var(--screen-radius))`;
}

function openControlCenter() {
  if (!lockScreen.classList.contains('hidden')) return;
  if (notifCenterOpen()) closeNotifCenter(true);
  renderControlCenter();
  ccPanel.classList.add('is-open');
  ccSet(ccPanel.offsetHeight, true);
}

function closeControlCenter(instant) {
  if (!ccPanel.classList.contains('is-shown')) return;
  ccPanel.classList.remove('is-open');
  const hide = () => {
    if (ccPanel.classList.contains('is-open')) return;
    ccPanel.classList.remove('is-shown', 'is-anim');
    ccPanel.style.transform = '';
    ccPanel.style.clipPath = '';
  };
  if (instant || prefersReducedMotion()) return hide();
  ccSet(0, true);
  afterTransition(ccPanel, hide, 'transform');
}

const controlCenterOpen = () => ccPanel.classList.contains('is-open');

function ccPointerDown(event, closing) {
  if (!closing && (!lockScreen.classList.contains('hidden') || document.body.classList.contains('camera-live'))) return;
  const rect = phoneEl.getBoundingClientRect();
  ccDrag = { y0: event.clientY, k: rect.height / phoneEl.offsetHeight || 1, moved: false, closing };
  try { event.currentTarget.setPointerCapture(event.pointerId); } catch (err) { /* released */ }
  if (!closing) renderControlCenter();
}

function ccPointerMove(event) {
  if (!ccDrag) return;
  const dy = (event.clientY - ccDrag.y0) / ccDrag.k;
  if (Math.abs(dy) > 6) ccDrag.moved = true;
  if (!ccDrag.moved) return;
  const height = ccPanel.offsetHeight;
  ccSet(ccDrag.closing ? height + Math.min(0, dy) : Math.max(0, Math.min(height, dy)), false);
}

function ccPointerUp(event) {
  if (!ccDrag) return;
  const { closing, moved } = ccDrag;
  const dy = (event.clientY - ccDrag.y0) / ccDrag.k;
  const far = ccPanel.offsetHeight * 0.22;
  ccDrag = null;
  if (closing ? (!moved || dy < -far) : (moved && dy <= far)) closeControlCenter();
  else openControlCenter();
}

const ccGrabber = document.getElementById('ccClose');
ccPull.addEventListener('pointerdown', (event) => ccPointerDown(event, false));
ccGrabber.addEventListener('pointerdown', (event) => ccPointerDown(event, true));
[ccPull, ccGrabber].forEach((el) => {
  el.addEventListener('pointermove', ccPointerMove);
  el.addEventListener('pointerup', ccPointerUp);
  el.addEventListener('pointercancel', () => { ccDrag = null; closeControlCenter(); });
});

applyControlCenter();
