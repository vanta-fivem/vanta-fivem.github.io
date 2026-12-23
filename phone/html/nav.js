// Shared navigation transitions: transform and opacity, will-change put on
// only for the move (CEF repaints blurred surfaces expensively). The screens'
// cut to the phone's outline is in css/22-nav-transitions.css.
//
// Two different mechanisms on purpose:
//  - switchScreen(): full iOS-style two-way push between #lockScreen /
//    #homeScreen / #appScreen. Safe to move both screens because they are
//    absolutely positioned siblings with fixed geometry (.screen).
//  - renderView(): in-app list -> detail navigation. Only the incoming view
//    animates and the outgoing one is dropped immediately, because app
//    content lives in a scrolling container of variable height where
//    absolutely positioning both views would clip content and lose scroll.

const REDUCED_MOTION_QUERY = window.matchMedia('(prefers-reduced-motion: reduce)');

function prefersReducedMotion() {
  return REDUCED_MOTION_QUERY.matches;
}

// With `property`, only that transition on el itself counts: one ending on a
// child bubbles up here too, and would otherwise finish this one early.
function afterTransition(el, done, property) {
  let settled = false;
  const finish = (event) => {
    if (settled) return;
    if (property && event && (event.target !== el || event.propertyName !== property)) return;
    settled = true;
    el.removeEventListener('transitionend', finish);
    done();
  };
  el.addEventListener('transitionend', finish);
  // Fallback: a transition that never starts (element hidden, property not
  // actually changing) would otherwise leave the element stuck mid-animation.
  setTimeout(finish, 600);
}

function clearScreenAnim(el) {
  el.classList.remove(
    'screen-anim', 'screen-from-right', 'screen-from-left',
    'screen-to-right', 'screen-to-left', 'screen-fade-out', 'screen-zoom-in',
    'bubble-in', 'bubble-out', 'bubble-behind', 'bubble-home-in', 'bubble-home-out'
  );
  el.style.willChange = '';
  // What an app opening from its icon leaves behind (nav-bubble.js).
  el.style.clipPath = '';
  el.querySelectorAll(':scope > .bubble-face').forEach(face => face.remove());
}

// Opening another app while a previous transition is still settling must not
// let the older run's cleanup wipe the newer one's classes mid-flight.
let screenTransitionToken = 0;

// A single click can reach two handlers (the unlock button sits inside the
// lock screen, and both listen), which used to start the same transition
// twice in one tick: the second run reset the first one's start state and the
// screen could be left stranded at opacity 0. Identical in-flight transitions
// are now ignored rather than restarted.
let activeTransition = null;

function beginTransition(fromEl, toEl) {
  const key = `${fromEl.id}->${toEl.id}`;
  if (activeTransition === key) return 0;
  activeTransition = key;
  return ++screenTransitionToken;
}

function endTransition(token) {
  if (token === screenTransitionToken) activeTransition = null;
}

// Closing the phone mid-transition would otherwise leave a screen stuck at
// opacity 0 and the in-flight guard armed, so the next open could never
// finish. boot() calls this to start from a known state.
function resetScreens(screens) {
  activeTransition = null;
  screenTransitionToken += 1;
  screens.forEach(clearScreenAnim);
}

// Applying the start state and the end state in the same frame collapses into
// a single style recalculation and the transition never runs. Reading a layout
// property in between forces the start state to be committed first.
function flushStyles(el) {
  return el.offsetWidth;
}

function switchScreen(fromEl, toEl, direction) {
  if (!fromEl || !toEl || fromEl === toEl) return;

  clearScreenAnim(fromEl);
  clearScreenAnim(toEl);

  if (prefersReducedMotion()) {
    fromEl.classList.add('hidden');
    toEl.classList.remove('hidden');
    return;
  }

  const forward = direction !== 'back';
  const enterClass = forward ? 'screen-from-right' : 'screen-from-left';
  const exitClass = forward ? 'screen-to-left' : 'screen-to-right';
  const token = beginTransition(fromEl, toEl);
  if (!token) return;

  toEl.classList.remove('hidden');
  toEl.classList.add(enterClass);
  toEl.style.willChange = 'transform, opacity';
  fromEl.style.willChange = 'transform, opacity';
  flushStyles(toEl);

  requestAnimationFrame(() => {
    if (token !== screenTransitionToken) return;
    toEl.classList.add('screen-anim');
    fromEl.classList.add('screen-anim', exitClass);
    toEl.classList.remove(enterClass);

    afterTransition(fromEl, () => {
      if (token !== screenTransitionToken) return;
      fromEl.classList.add('hidden');
      clearScreenAnim(fromEl);
      clearScreenAnim(toEl);
      endTransition(token);
    });
  });
}

// Lock -> home is a reveal, not a hierarchical push, so it gets its own
// vertical/scale treatment instead of a sideways slide.
function unlockScreen(fromEl, toEl) {
  if (!fromEl || !toEl) return;

  clearScreenAnim(fromEl);
  clearScreenAnim(toEl);

  if (prefersReducedMotion()) {
    fromEl.classList.add('hidden');
    toEl.classList.remove('hidden');
    return;
  }

  const token = beginTransition(fromEl, toEl);
  if (!token) return;

  toEl.classList.remove('hidden');
  toEl.classList.add('screen-zoom-in');
  toEl.style.willChange = 'transform, opacity';
  fromEl.style.willChange = 'transform, opacity';
  flushStyles(toEl);

  requestAnimationFrame(() => {
    if (token !== screenTransitionToken) return;
    toEl.classList.add('screen-anim');
    fromEl.classList.add('screen-anim', 'screen-fade-out');
    toEl.classList.remove('screen-zoom-in');

    afterTransition(fromEl, () => {
      if (token !== screenTransitionToken) return;
      fromEl.classList.add('hidden');
      clearScreenAnim(fromEl);
      clearScreenAnim(toEl);
      endTransition(token);
    });
  });
}

// In-app navigation. `container` holds exactly one `.nav-view`; buildFn fills
// the fresh view the same way app code already fills its holder today.
// direction: 'forward' | 'back' | undefined (first paint, no animation).
function renderView(container, buildFn, direction) {
  if (!container) return null;

  const previous = container.querySelector(':scope > .nav-view');
  const view = document.createElement('div');
  view.className = 'nav-view';

  buildFn(view);
  // A view with a back of its own (a mail, a note) hides the header's.
  const screen = container.closest('.app-screen');
  if (screen) screen.classList.toggle('has-view-back', !!view.querySelector('[data-view-back]'));
  if (previous) previous.remove();
  container.appendChild(view);
  // The header's back says where it leads (main/09-input.js).
  if (typeof syncBackLabel === 'function') syncBackLabel();

  if (direction === 'forward' || direction === 'back') {
    container.scrollTop = 0;
  }

  if (!direction || !previous || prefersReducedMotion()) return view;

  view.classList.add(direction === 'back' ? 'nav-view--from-left' : 'nav-view--from-right');
  view.style.willChange = 'transform, opacity';
  flushStyles(view);

  requestAnimationFrame(() => {
    view.classList.add('nav-view--anim');
    view.classList.remove('nav-view--from-left', 'nav-view--from-right');
    afterTransition(view, () => {
      view.classList.remove('nav-view--anim');
      view.style.willChange = '';
    });
  });

  return view;
}

// Panels over an app (.ios-sheet; their markup: sheetHtml, main/05-helpers-nui.js).
function presentSheet(panel, buildFn) {
  if (!panel) return;

  // The button that opened it kept its focus ring, bright behind the panel.
  if (document.activeElement) document.activeElement.blur();
  buildFn(panel);
  const sheet = panel.querySelector('.ios-sheet');
  if (!sheet) return;
  panel.querySelectorAll('[data-sheet-close]').forEach(button => { button.onclick = () => dismissSheet(panel); });
  // A tap beside the sheet closes it - it reached what lay behind, another
  // contact's card opening (08/11) - unless something typed would be lost.
  const backdrop = Object.assign(document.createElement('div'), { className: 'sheet-backdrop' });
  backdrop.onclick = () => { if (!panel.querySelector('.is-touched') && ![...panel.querySelectorAll('input, textarea')].some(f => f.value !== f.defaultValue)) dismissSheet(panel); };
  panel.prepend(backdrop);
  // Over another sheet (a photo picked for a contact being edited).
  panel.classList.toggle('is-second-sheet', [...document.querySelectorAll('.ios-sheet')].some(other => !panel.contains(other)));
  if (prefersReducedMotion()) return;

  sheet.classList.add('sheet-enter');
  backdrop.classList.add('is-clear');
  flushStyles(sheet);

  requestAnimationFrame(() => {
    sheet.classList.add('sheet-anim');
    sheet.classList.remove('sheet-enter');
    backdrop.classList.remove('is-clear');
    afterTransition(sheet, () => sheet.classList.remove('sheet-anim'), 'transform');
  });
}

function dismissSheet(panel) {
  if (!panel) return;
  // Still there while it fades, but no longer in the way of a tap.
  panel.querySelectorAll(':scope > .sheet-backdrop').forEach(backdrop => backdrop.classList.add('is-clear'));

  const sheet = panel.querySelector('.ios-sheet');
  if (!sheet || prefersReducedMotion()) {
    panel.innerHTML = '';
    return;
  }

  sheet.classList.add('sheet-anim', 'sheet-enter');
  afterTransition(sheet, () => {
    // Only if this sheet is still the one showing: a new sheet presented
    // while this one slid away must not be wiped along with it.
    if (panel.contains(sheet)) panel.innerHTML = '';
  }, 'transform');
}
