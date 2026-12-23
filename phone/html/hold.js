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

// Rows put in order by hand (a contact group's people): the grip
// (data-own-drag, which drag-scroll.js leaves alone) drags its row, the others
// making way; arrow keys do the same. Only rows marked .is-in take part.
// done(ids) with their data-person, once let go.
function orderByDrag(list, done) {
  const inOrder = () => [...list.querySelectorAll('.is-in')].map(row => Number(row.dataset.person));
  const middle = (row) => { const box = row.getBoundingClientRect(); return box.top + box.height / 2; };
  const movable = (row) => row && row.classList.contains('is-in');

  list.addEventListener('pointerdown', (event) => {
    const grip = event.target.closest('[data-own-drag]');
    if (!grip || event.button !== 0) return;
    event.preventDefault();
    const row = grip.parentNode;
    const scroller = row.closest('.sheet-body');
    row.classList.add('is-dragged');
    const move = (at) => {
      const box = scroller.getBoundingClientRect();
      if (at.clientY < box.top + 40) scroller.scrollTop -= 12;
      if (at.clientY > box.bottom - 110) scroller.scrollTop += 12;
      while (movable(row.previousElementSibling) && at.clientY < middle(row.previousElementSibling)) list.insertBefore(row, row.previousElementSibling);
      while (movable(row.nextElementSibling) && at.clientY > middle(row.nextElementSibling)) list.insertBefore(row.nextElementSibling, row);
    };
    const drop = () => {
      window.removeEventListener('pointermove', move);
      ['pointerup', 'pointercancel'].forEach(type => window.removeEventListener(type, drop));
      row.classList.remove('is-dragged');
      done(inOrder());
    };
    window.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel'].forEach(type => window.addEventListener(type, drop));
  });

  list.addEventListener('keydown', (event) => {
    const grip = event.target.closest('[data-own-drag]');
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!grip || !step) return;
    event.preventDefault();
    const row = grip.parentNode;
    const other = step < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (!movable(other)) return;
    list.insertBefore(step < 0 ? row : other, step < 0 ? other : row);
    const id = row.dataset.person;
    done(inOrder());
    const again = list.querySelector(`[data-person="${id}"] [data-own-drag]`);
    if (again) again.focus();
  });
}
