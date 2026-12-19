// A press held on something, the way a phone's long press works (08/11/2026):
// a message in Messages opens its actions (chat.js, options.onHold).

// A press held still this long on a bubble, or a right click, calls `fire`.
// Moving first is a scroll or a selection instead (drag-scroll.js). The click
// that ends a hold is not a tap on the bubble - a photo opening.
const HOLD_MS = 450;

function holdToAct(el, fire) {
  let timer = 0;
  let x = 0;
  let y = 0;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  const run = () => {
    el.dataset.held = '1';
    if (window.getSelection) window.getSelection().removeAllRanges();
    fire();
  };
  el.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    x = event.clientX;
    y = event.clientY;
    cancel();
    timer = setTimeout(() => { timer = 0; run(); }, HOLD_MS);
  });
  el.addEventListener('pointermove', (event) => {
    if (timer && Math.hypot(event.clientX - x, event.clientY - y) > 6) cancel();
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(type => el.addEventListener(type, cancel));
  el.addEventListener('contextmenu', (event) => { event.preventDefault(); cancel(); run(); });
  el.addEventListener('click', (event) => {
    if (!el.dataset.held) return;
    delete el.dataset.held;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}
