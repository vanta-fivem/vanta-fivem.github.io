// Scrolling a list by dragging it, the way a finger does on a phone. The page
// is driven by the mouse, and with the wheel alone a long list did not feel
// like one. The wheel still works.
//
// A drag that moved is not a click on the card it started on. Let go while
// moving, the list carries on and slows down.
//
// dragScroll(el): one list that is always there (the notifications). It also
// gets .more-above / .more-below while there is more to see that way, for a
// fade at that edge.
// dragScrollWithin(root, selector): every list matching `selector` inside
// root, however often the apps redraw them (Messages, Flux, Ember).

// One drag at a time, whichever list it started in.
let scrollDrag = null;
let scrollGlide = 0;
let swallowClick = false;

// Something people wrote (a message, a post - 01-base.css lets it be selected)
// pressed and held still this long, then dragged: that selects it, the way a
// long press does on a phone. A quick drag still scrolls (08/11).
const HOLD_TO_SELECT = 300;
let selectionAtPress = '';
const selectedText = () => String(window.getSelection ? window.getSelection() : '');

function isWrittenText(el) {
  return !!el && el.nodeType === 1 && getComputedStyle(el).userSelect === 'text';
}

// Not a scroll: selecting text in a field, moving a slider, or anything that
// is dragged itself (a Ember card, marked data-own-drag).
const DRAG_SCROLL_SKIP = 'input, textarea, select, [contenteditable], [data-own-drag]';

function canDragScroll(el) {
  return el.scrollHeight > el.clientHeight + 1;
}

// false when this list does not take the press: a list inside another one
// that can scroll takes it first, and the outer one leaves it alone.
function grabScroll(el, event) {
  if (event.dragScrollTaken || event.button !== 0) return false;
  if (event.target.closest && event.target.closest(DRAG_SCROLL_SKIP)) return false;
  if (!canDragScroll(el)) return false;
  event.dragScrollTaken = true;
  cancelAnimationFrame(scrollGlide);
  // The phone may be scaled down on screen: a pixel of mouse is less of list.
  const rect = phoneEl.getBoundingClientRect();
  scrollDrag = {
    el, id: event.pointerId, x: event.clientX, y: event.clientY, top: el.scrollTop,
    k: rect.height / phoneEl.offsetHeight || 1, moved: false, samples: [],
    at: event.timeStamp, onText: isWrittenText(event.target)
  };
  return true;
}

window.addEventListener('pointermove', (event) => {
  const drag = scrollDrag;
  if (!drag || event.pointerId !== drag.id) return;
  const dy = (event.clientY - drag.y) / drag.k;
  if (!drag.moved) {
    const dx = (event.clientX - drag.x) / drag.k;
    if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
    if (drag.onText && event.timeStamp - drag.at > HOLD_TO_SELECT) {
      scrollDrag = null;
      return;
    }
    // Sideways first: a swipe of something else, not a scroll.
    if (Math.abs(dx) > Math.abs(dy)) {
      scrollDrag = null;
      return;
    }
    drag.moved = true;
    drag.el.classList.add('is-dragging');
    // Text the first few pixels started selecting is let go.
    const selection = window.getSelection && window.getSelection();
    if (selection) selection.removeAllRanges();
    try { drag.el.setPointerCapture(event.pointerId); } catch (err) { /* released */ }
  }
  drag.el.scrollTop = drag.top - dy;
  drag.samples.push([event.timeStamp, event.clientY]);
  if (drag.samples.length > 5) drag.samples.shift();
});

function releaseScroll(event) {
  const drag = scrollDrag;
  if (!drag || event.pointerId !== drag.id) return;
  scrollDrag = null;
  const { el, moved, samples, k } = drag;
  el.classList.remove('is-dragging');
  if (!moved) return;

  // The click that follows this drag is swallowed below.
  swallowClick = true;
  setTimeout(() => { swallowClick = false; }, 0);

  if (prefersReducedMotion() || samples.length < 2) return;
  const [t0, y0] = samples[0];
  const [t1, y1] = samples[samples.length - 1];
  let speed = (y1 - y0) / Math.max(1, t1 - t0) / k;   // list px per ms
  const step = () => {
    if (Math.abs(speed) < 0.02 || !el.isConnected) return;
    el.scrollTop -= speed * 16;
    speed *= 0.94;
    scrollGlide = requestAnimationFrame(step);
  };
  scrollGlide = requestAnimationFrame(step);
}

window.addEventListener('pointerup', releaseScroll);
window.addEventListener('pointercancel', releaseScroll);

// Caught on the way down, so neither the card nor what is behind the list
// (the lock screen unlocks on a click) hears it.
window.addEventListener('click', (event) => {
  // Letting go of a selection just made is not a tap on the post or the bubble
  // under it.
  const now = selectedText();
  const selected = now.trim() && now !== selectionAtPress;
  if (!swallowClick && !selected) return;
  swallowClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);
window.addEventListener('pointerdown', () => { selectionAtPress = selectedText(); }, true);

function dragScroll(el) {
  function hints() {
    el.classList.toggle('more-above', el.scrollTop > 2);
    el.classList.toggle('more-below', el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }

  el.addEventListener('scroll', hints, { passive: true });
  // Measured again once shown: hidden, a list is 0px tall and has no "more".
  if (window.ResizeObserver) new ResizeObserver(hints).observe(el);
  el.addEventListener('pointerdown', (event) => grabScroll(el, event));

  hints();
  return hints;
}

// The innermost matching list that can scroll takes the press; one too short
// to scroll hands it to the next one out.
function dragScrollWithin(root, selector) {
  root.addEventListener('pointerdown', (event) => {
    let el = event.target.closest && event.target.closest(selector);
    while (el && root.contains(el)) {
      if (grabScroll(el, event) || event.dragScrollTaken) return;
      el = el.parentElement && el.parentElement.closest(selector);
    }
  });
}
