// A click anywhere on the lock screen unlocks - the unlock button included,
// whose click comes up to it: listening on both ran the unlock twice.
lockScreen.addEventListener('click', showHome);
// Back to the app that opened this one, if one did; home otherwise. A view
// that hands its back to the header (a conversation: `data-header-back`, kept
// out of sight) is left the way its own button would leave it.
// iOS's back: the chevron and where it leads - the app that opened this one,
// or the home screen. In a view with its own way back (a conversation), the
// chevron alone (css/65-back-button.css).
function syncBackLabel() {
  const button = document.getElementById('backHome');
  const label = document.getElementById('backLabel');
  const inView = !!appContent.querySelector('[data-header-back]');
  const to = appCameFrom && labels[appCameFrom] ? labels[appCameFrom] : t('shell.home');
  label.textContent = inView ? '' : to;
  button.setAttribute('aria-label', inView ? t('common.back') : to);
}

document.getElementById('backHome').addEventListener('click', () => {
  const viewBack = appContent.querySelector('[data-header-back]');
  if (viewBack) return viewBack.click();
  if (!backToOrigin()) showHome();
});
document.querySelector('.app-home-indicator').addEventListener('click', showHome);
// Typing has to own the keyboard. The phone leaves game input on while it has
// focus, so you can walk with it out - but that meant every key also reached
// the game while you typed: Tab opened the inventory, and on AZERTY the
// movement keys are letters. While a text field has focus the client hands the
// keyboard to the page alone, and gives it back the moment the field lets go.
function isTextField(el) {
  if (!el || el.disabled || el.readOnly) return false;
  if (el.isContentEditable) return true;
  // An app of another resource has the focus: its page keeps the keys it
  // gets, so the game must not have them too (main/18-external-apps.js).
  if (el.tagName === 'IFRAME' && el.classList.contains('ext-app-frame')) return true;
  if (el.tagName === 'TEXTAREA') return true;
  if (el.tagName !== 'INPUT') return false;
  const type = (el.type || 'text').toLowerCase();
  return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'].includes(type);
}

let phoneTyping = false;

function syncTyping() {
  const now = isTextField(document.activeElement);
  if (now === phoneTyping) return;
  phoneTyping = now;
  nuiPost('setTyping', { typing: now });
}

document.addEventListener('focusin', syncTyping);
// Focus going into a frame shows only as the page losing it.
window.addEventListener('blur', () => setTimeout(syncTyping, 0));
window.addEventListener('focus', () => setTimeout(syncTyping, 0));
// focusout fires before the next element takes focus; look once it has.
document.addEventListener('focusout', () => setTimeout(syncTyping, 0));

// The keys that still belong to the phone while you type.
document.addEventListener('keydown', (event) => {
  // Escape steps back one level: out of the field first, then out of the
  // phone. It used to close the phone mid-sentence.
  if (event.key === 'Escape') {
    if (isTextField(document.activeElement)) {
      document.activeElement.blur();
      return;
    }
    // The Control Center pulled down: back up first (main/15-control-center.js).
    if (controlCenterOpen()) {
      closeControlCenter();
      return;
    }
    // The notifications pulled down: back up first (main/12-notif-center.js).
    if (notifCenterOpen()) {
      closeNotifCenter();
      return;
    }
    // The icons jiggling: they stop first (main/14-home.js).
    if (homeEditing()) {
      endHomeEdit();
      return;
    }
    nuiPost('close');
    return;
  }

  // The open/close key is a game binding, and game bindings do not fire while
  // the page has the keyboard - so the page answers it itself. A letter (M by
  // default since 15/11/2026: F2 is ESX's inventory) is typed, not taken,
  // while a text field has the keyboard; and m is M.
  const key = String(event.key || '');
  const typing = event.target instanceof HTMLElement
    && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName));
  if (Phone.openKey && key.toUpperCase() === Phone.openKey.toUpperCase()
      && !(typing && key.length === 1) && !event.ctrlKey && !event.altKey && !event.metaKey) {
    event.preventDefault();
    nuiPost('close');
    return;
  }

  // Enter sends, Shift+Enter breaks the line, the way every messenger works.
  // A composer is a .message-input beside its .send button, or any field
  // naming its button with data-enter.
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    const field = event.target;
    if (!(field instanceof HTMLElement)) return;

    let button = null;
    if (field.dataset.enter) {
      button = document.querySelector(field.dataset.enter);
    } else if (field.classList.contains('message-input') && field.parentElement) {
      button = field.parentElement.querySelector('.send');
    }
    if (!button) return;

    event.preventDefault();
    button.click();
  }
});

// Opened from a real phone browser (the LAN preview), the frame has to shrink
// to fit the screen instead of hanging off the corner. Only the narrow-viewport
// media block in style.css consumes this, so in game the factor is ignored.
function fitPhoneToViewport() {
  const FRAME_W = 410; // 392 screen + 9px bezel each side
  const FRAME_H = 830;
  const scale = Math.min(
    1,
    (window.innerWidth - 20) / FRAME_W,
    (window.innerHeight - 20) / FRAME_H
  );
  phoneEl.style.setProperty('--fit-scale', String(Math.max(0.3, scale)));
}

// The lists of Messages, Flux and Ember scroll by dragging, like the
// notifications (drag-scroll.js). A conversation is .conversation-body in
// Messages, the Ember chat and DarkChat alike.
dragScrollWithin(appScreen, [
  '.app-screen[data-app="messages"] .app-content',
  '.conversation-body',
  '.bx-scroll', '.bx-drawer', '.bx-sheet',
  '.sk-scroll', '.sk-profile__scroll', '.sk-editor__scroll'
].join(', '));

// The phone's size on screen, chosen in Settings. Kept by the game on this PC
// (client/03-open-close.lua, "phoneScale"), not on the server: it depends on
// the screen, not on the SIM. --phone-scale on :root is what the stylesheet
// scales the phone by (02-phone-frame.css).
const PHONE_SCALE_MIN = 0.7;
const PHONE_SCALE_MAX = 1.3;
let phoneScaleChosen = 1;

function clampPhoneScale(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(PHONE_SCALE_MAX, Math.max(PHONE_SCALE_MIN, n));
}

function applyPhoneScale() {
  // Never taller than the window: hung from the bottom right corner, a phone
  // that does not fit has its top cut off. 22px below it, 12px kept above.
  const root = document.documentElement;
  // + the titanium band, 5px above and below (07-iphone-pass.css).
  const frameH = (parseFloat(getComputedStyle(root).getPropertyValue('--phone-h')) || 812) + 10;
  const fits = (window.innerHeight - 34) / frameH;
  const scale = Math.max(0.3, Math.min(phoneScaleChosen, fits));
  root.style.setProperty('--phone-scale', scale.toFixed(3));
}

// save: false while the slider is only being moved, true when it is let go.
function setPhoneScale(value, save) {
  phoneScaleChosen = clampPhoneScale(value);
  applyPhoneScale();
  if (!save) return;
  if (isDemoMode) {
    try { localStorage.setItem('phoneScale', String(phoneScaleChosen)); } catch (err) { /* storage off */ }
  } else {
    nuiPost('phoneScale', { scale: phoneScaleChosen });
  }
}

async function loadPhoneScale() {
  let saved = 1;
  if (isDemoMode) {
    try { saved = localStorage.getItem('phoneScale') || 1; } catch (err) { /* storage off */ }
  } else {
    const res = await nuiPost('phoneScale', {}).catch(() => ({}));
    saved = res && res.scale;
  }
  phoneScaleChosen = clampPhoneScale(saved);
  applyPhoneScale();
}

window.addEventListener('resize', fitPhoneToViewport);
window.addEventListener('resize', applyPhoneScale);
fitPhoneToViewport();
applyPhoneScale();
loadPhoneScale();

setInterval(formatTime, 1000);
formatTime();

if (isDemoMode) {
  window.addEventListener('load', async () => {
    const demo = await demoRequest('bootstrap');
    await I18n.ready;
    boot(demo.data || {});
  });
}
