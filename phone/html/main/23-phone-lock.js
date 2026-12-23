// Face ID and passcode, at the unlock (server/requests/20-phone-lock.lua).
//
// Leaving the lock screen - the swipe, a notification, the app kept behind
// it - goes through lockHold first:
//   - no passcode set: straight through, as before;
//   - a passcode: the keypad, every time;
//   - a passcode and Face ID: a glance (the server compares the character
//     playing with the one who set it up); not them, the keypad.
// The server checks the code and the face and keeps the SIM's data back until
// then: this page only shows the way in. Put away or locked with the side
// button, the phone asks again next time.

registerIcons(`
  <symbol id="icon-faceid" viewBox="0 0 48 48"><g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15V9a5 5 0 0 1 5-5h6M33 4h6a5 5 0 0 1 5 5v6M44 33v6a5 5 0 0 1-5 5h-6M15 44H9a5 5 0 0 1-5-5v-6"/><path d="M16 17v4M32 17v4M24 17v9.5a2 2 0 0 1-2 2h-1M17 33.5c4.2 3.6 9.8 3.6 14 0"/></g></symbol>
`);

const PhoneLock = { code: false, faceId: false, unlocked: true, known: false };
let lockBusy = false;

phoneEl.querySelector('#phoneBanners').insertAdjacentHTML('beforebegin', `
  <div id="passcode" class="passcode" hidden>
    <div class="passcode__face" hidden>
      <span class="passcode__glyph">
        <svg class="i passcode__faceIcon" viewBox="0 0 48 48"><use href="#icon-faceid"></use></svg>
        <svg class="i passcode__okIcon" viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="2.6"/><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="m15 24.5 6.2 6.2L33.5 18"/></svg>
      </span>
      <small class="passcode__faceText"></small>
    </div>
    <div class="passcode__pad" hidden>
      <strong class="passcode__title"></strong>
      <div class="passcode__dots"><span></span><span></span><span></span><span></span></div>
      <small class="passcode__error"></small>
      <div class="passcode__keys">
        ${['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => `<button type="button" data-digit="${d}">${d}<small>${({ 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' })[d] || ''}</small></button>`).join('')}
        <span></span><button type="button" data-digit="0">0</button>
        <button type="button" class="passcode__corner" data-corner></button>
      </div>
    </div>
  </div>
`);

const passcodeEl = document.getElementById('passcode');
const passcodePad = passcodeEl.querySelector('.passcode__pad');
const passcodeFace = passcodeEl.querySelector('.passcode__face');
let passcodeAsk = null;   // { verify, resolve, digits }

const lockWait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function lockRefresh() {
  const res = await nuiRequest('lock:status', {}, { quiet: true });
  if (res.ok && res.data) Object.assign(PhoneLock, res.data, { known: true });
  return PhoneLock;
}

// The dots filled so far; the corner key says Cancel until a digit is typed,
// then Delete, as on an iPhone.
function passcodeDots() {
  const n = passcodeAsk ? passcodeAsk.digits.length : 0;
  passcodeEl.querySelectorAll('.passcode__dots span').forEach((dot, i) => dot.classList.toggle('is-on', i < n));
  passcodeEl.querySelector('[data-corner]').textContent = t(n ? 'lock.delete' : 'lock.cancel');
}

// What is behind the keypad or the glyph is blurred with a plain filter on
// it (62-phone-lock.css): a backdrop-filter is what the game's browser draws
// badly (the dock's pale band, 56-dock-glass.css).
function passcodeSync() {
  phoneEl.classList.toggle('is-passcode', !passcodeEl.hidden);
}

function passcodeClose(code) {
  const ask = passcodeAsk;
  passcodeAsk = null;
  passcodePad.hidden = true;
  passcodeEl.hidden = passcodeFace.hidden;
  passcodeSync();
  if (ask) ask.resolve(code);
}

// The keypad: resolves with the 4 digits once verify(code) says { ok }, or
// null if cancelled. verify answers { error } to be asked again.
function askPasscode(title, verify) {
  passcodeClose(null);
  return new Promise(resolve => {
    passcodeAsk = { verify, resolve, digits: '' };
    passcodeEl.querySelector('.passcode__title').textContent = title;
    passcodeEl.querySelector('.passcode__error').textContent = '';
    passcodeFace.hidden = true;
    passcodePad.hidden = false;
    passcodePad.classList.remove('is-wrong');
    passcodeEl.hidden = false;
    passcodeSync();
    passcodeDots();
  });
}

async function passcodeDigit(digit) {
  const ask = passcodeAsk;
  if (!ask || ask.checking || ask.digits.length >= 4) return;
  ask.digits += digit;
  passcodeDots();
  if (ask.digits.length < 4) return;
  ask.checking = true;
  const result = await ask.verify(ask.digits);
  ask.checking = false;
  if (passcodeAsk !== ask) return;
  if (result && result.ok) return passcodeClose(ask.digits);
  ask.digits = '';
  passcodeEl.querySelector('.passcode__error').textContent = (result && result.error) || '';
  passcodePad.classList.remove('is-wrong');
  void passcodePad.offsetWidth;
  passcodePad.classList.add('is-wrong');
  passcodeDots();
}

passcodeEl.addEventListener('click', (event) => {
  const key = event.target.closest('[data-digit]');
  if (key) return passcodeDigit(key.dataset.digit);
  if (!event.target.closest('[data-corner]') || !passcodeAsk) return;
  if (!passcodeAsk.digits) return passcodeClose(null);
  if (passcodeAsk.checking) return;
  passcodeAsk.digits = passcodeAsk.digits.slice(0, -1);
  passcodeDots();
});

// Typed on the keyboard too; Escape cancels instead of putting the phone away.
document.addEventListener('keydown', (event) => {
  if (!passcodeAsk) return;
  if (/^[0-9]$/.test(event.key)) passcodeDigit(event.key);
  else if (event.key === 'Backspace' && !passcodeAsk.checking) { passcodeAsk.digits = passcodeAsk.digits.slice(0, -1); passcodeDots(); }
  else if (event.key === 'Escape') passcodeClose(null);
  else return;
  event.preventDefault();
  event.stopPropagation();
}, true);

// Face ID: the glyph scans, then a tick and in, or a shake and "not
// recognised". At least a beat, so it reads as a scan.
async function faceScan(request = () => nuiRequest('lock:face', {}, { quiet: true })) {
  passcodeClose(null);
  passcodeFace.className = 'passcode__face is-scanning';
  passcodeFace.querySelector('.passcode__faceText').textContent = t('lock.faceScanning');
  passcodeFace.hidden = false;
  passcodeEl.hidden = false;
  passcodeSync();
  const [res] = await Promise.all([request(), lockWait(900)]);
  passcodeFace.className = `passcode__face ${res.ok ? 'is-ok' : 'is-fail'}`;
  if (!res.ok) passcodeFace.querySelector('.passcode__faceText').textContent = t('lock.faceMismatch');
  await lockWait(res.ok ? 450 : 900);
  passcodeFace.hidden = true;
  passcodeEl.hidden = true;
  passcodeSync();
  return res.ok;
}

// Leaving the lock screen: true when this took over (then() runs once in).
function lockHold(then) {
  if (PhoneLock.known && !(PhoneLock.code && !PhoneLock.unlocked)) return false;
  if (lockBusy) return true;
  lockBusy = true;
  (async () => {
    if (!PhoneLock.known) await lockRefresh();
    let ok = !(PhoneLock.code && !PhoneLock.unlocked);
    if (!ok && PhoneLock.faceId) ok = await faceScan();
    if (!ok) {
      ok = await askPasscode(t('lock.enterCode'), async (code) => {
        const res = await nuiRequest('lock:unlock', { code }, { quiet: true });
        return res.ok ? { ok: true } : { error: res.error };
      }) !== null;
    }
    lockBusy = false;
    if (!ok) return;
    PhoneLock.unlocked = true;
    then();
    setupAfterUnlock();   // a first phone still to be set up (24-setup.js)
  })();
  return true;
}

// Put away, or the side button: locked again for the next opening.
function lockRelock() {
  passcodeClose(null);
  if (!PhoneLock.code) return;
  PhoneLock.unlocked = false;
  nuiRequest('lock:lock', {}, { quiet: true });
}

// The preview has no server: the lock lives here, and the face always
// matches unless demoState.faceStranger is set.
const DemoLock = { code: null, face: false, unlocked: false };
function demoLock(action, payload) {
  const status = () => ({ ok: true, data: { code: !!DemoLock.code, faceId: DemoLock.face, unlocked: !DemoLock.code || DemoLock.unlocked } });
  const right = payload.current === DemoLock.code || payload.code === DemoLock.code;
  if (action === 'lock:lock') DemoLock.unlocked = false;
  if (action === 'lock:unlock') { if (!right) return { ok: false, error: t('lock.error.wrong') }; DemoLock.unlocked = true; }
  if (action === 'lock:face') { if (!DemoLock.face || demoState.faceStranger) return { ok: false, error: t('lock.faceMismatch') }; DemoLock.unlocked = true; }
  if (action === 'lock:set') { if (DemoLock.code && payload.current !== DemoLock.code) return { ok: false, error: t('lock.error.wrong') }; DemoLock.code = payload.code; DemoLock.unlocked = true; }
  if (action === 'lock:clear') { if (payload.current !== DemoLock.code) return { ok: false, error: t('lock.error.wrong') }; DemoLock.code = null; DemoLock.face = false; }
  if (action === 'lock:faceSet') { if (payload.current !== DemoLock.code) return { ok: false, error: t('lock.error.wrong') }; DemoLock.face = payload.on === true; }
  return status();
}
