function syncCallPill() {
  const phone = Phone.apps.phone;
  const live = !!(phone && phone.hasLiveCall && phone.hasLiveCall());
  const onPhone = appScreen.dataset.app === 'phone' && !appScreen.classList.contains('hidden');
  let pill = document.getElementById('callPill');

  if (!live || onPhone) {
    if (pill) pill.hidden = true;
    return;
  }

  if (!pill) {
    pill = document.createElement('button');
    pill.id = 'callPill';
    pill.className = 'call-pill';
    pill.onclick = () => openApp('phone');
    phoneEl.appendChild(pill);
  }
  pill.textContent = phone.liveCallLabel ? phone.liveCallLabel() : t('shell.callInProgress');
  pill.hidden = false;
}

function registerPhoneApp(id, app) {
  Phone.apps[id] = app;
}

// Most apps live entirely inside their own container, so leaving one is just a
// matter of overwriting it. The camera does not - it takes over the whole
// screen and hands the mouse back to the game - so it needs a way to put the
// phone back the way it found it when the player navigates away.
let leaveCurrentApp = null;

function onAppTeardown(fn) {
  leaveCurrentApp = fn;
}

function runAppTeardown() {
  const fn = leaveCurrentApp;
  leaveCurrentApp = null;
  if (!fn) return;
  try {
    fn();
  } catch (err) {
    // A failing teardown must never trap the player inside an app.
    console.error('teardown', err);
  }
}

// The app left open when the phone was put away, brought back as it was by
// the next unlock: same screen, same scroll. What it missed meanwhile waits in
// `missed`, delivered once it is back on screen.
const Resume = { app: '', sim: null, scroll: [], missed: [] };
const simNumber = () => (Phone.state.sim ? Phone.state.sim.number : null);

function forgetResume() {
  Object.assign(Resume, { app: '', sim: null, scroll: [], missed: [] });
}

// display: none forgets how far each list was scrolled: noted on the way out,
// put back on the way in.
function scrollPositions(root) {
  return [root, ...root.querySelectorAll('*')]
    .filter(el => el.scrollTop || el.scrollLeft)
    .map(el => [el, el.scrollTop, el.scrollLeft]);
}

// Live news for the app on screen. While an app is kept - from the moment the
// phone is put away until an unlock brings it back - it hears nothing (no
// conversation marked read in a pocket, no "Vu" sent) and gets it all, in
// order, once back. Returns what the app returned, false when not on screen.
function toOpenApp(appId, deliver) {
  if (Resume.app) {
    if (Resume.app === appId) {
      Resume.missed.push(deliver);
      if (Resume.missed.length > 100) Resume.missed.shift();
    }
    return false;
  }
  if (appScreen.dataset.app !== appId || appScreen.classList.contains('hidden') || Notify.peek) return false;
  return deliver();
}

// Back into the kept app: with the unlock animation from the lock screen,
// straight away from anywhere else (a tapped notification).
function resumeApp() {
  if (!lockScreen.classList.contains('hidden') && typeof lockHold === 'function' && lockHold(resumeApp)) return;
  const { app, scroll, missed } = Resume;
  forgetResume();
  clearNotifsFor(app);
  if (!lockScreen.classList.contains('hidden')) {
    markNotifsSeen();
    unlockScreen(lockScreen, appScreen);
  } else {
    homeScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
  }
  scroll.forEach(([el, top, left]) => { el.scrollTop = top; el.scrollLeft = left; });
  missed.forEach(deliver => deliver());
  syncCallPill();
}

// The app that sent the player into this one - Services opening a
// conversation or a call - and so where Back goes, the way an iPhone offers
// "◀ Services". Any other way of opening an app forgets it.
let appCameFrom = '';

function openFromApp(appId) {
  const from = appScreen.classList.contains('hidden') ? '' : appScreen.dataset.app;
  openApp(appId);
  if (from && from !== appId) appCameFrom = from;
  if (typeof syncBackLabel === 'function') syncBackLabel();
}

// Back, in an app another one opened: to that one. true when it went there.
function backToOrigin() {
  const to = appCameFrom;
  if (!to || !Phone.apps[to]) return false;
  appCameFrom = '';
  openApp(to);
  return true;
}

function openMessagesTo(number) {
  PhoneIntents.smsTo = number || '';
  openFromApp('messages');
}

function openPhoneTo(number) {
  PhoneIntents.callNumber = number || '';
  openFromApp('phone');
}

// Calls straight away, on the Phone app's call screen: the app that asked
// (Services, a contact's card) has no screen of its own to show a call on.
// { video: true }: a video call.
function callFromApp(number, { video = false } = {}) {
  if (!number) return;
  PhoneIntents.callNumber = String(number);
  PhoneIntents.callNow = true;
  PhoneIntents.callVideo = video === true;
  openFromApp('phone');
}

// The SIM's wallpapers, fetched once per SIM by main/13-wallpaper.js: '' for
// the phone's own background. Here so setTheme can never meet it undefined.
const Wallpapers = { sim: null, home: '', lock: '', ready: Promise.resolve() };

function setTheme() {
  const isLight = Phone.state.settings && Phone.state.settings.theme === 'light';
  const settings = Phone.state.settings || {};
  const cssUrl = (value) => value ? `url("${String(value).replace(/"/g, '\\"')}")` : 'none';
  phoneEl.classList.toggle('theme-light', isLight);
  phoneEl.classList.toggle('theme-dark', !isLight);
  phoneEl.style.setProperty('--home-wallpaper-image', cssUrl(Wallpapers.home));
  phoneEl.style.setProperty('--lock-wallpaper-image', cssUrl(Wallpapers.lock));
  phoneEl.style.setProperty('--brightness', String(Math.max(0.35, Math.min(1, Number(settings.brightness || 1)))));
  // The status bar shows the plane in place of the network, and a crossed
  // bell when the phone is on silent.
  phoneEl.classList.toggle('is-airplane', !!settings.airplane);
  phoneEl.classList.toggle('is-silent', !!settings.silent);
  if (typeof tellExternalTheme === 'function') tellExternalTheme();
}

function appButton(appId, index) {
  const button = document.createElement('button');
  const icon = Phone.apps[appId]?.icon || appId;
  const glyphId = glyphs[appId];
  const glyphMarkup = glyphId
    ? `<svg class="i" viewBox="0 0 24 24"><use href="#icon-${glyphId}"></use></svg>`
    : `<span>${escapeHtml((labels[appId] || appId).slice(0, 1).toUpperCase())}</span>`;
  const external = Phone.apps[appId]?.external;
  button.className = `app-icon app-icon--${appId}`;
  button.style.setProperty('--app-index', String(index || 0));
  // The body is what jiggles in edit mode; the button is what slides to a new
  // place (main/14-home.js).
  button.innerHTML = `
    <span class="app-icon__body">
      ${external ? externalGlyph(external, 'app-icon__glyph') : (appArtTile(appId, 'app-icon__glyph') || `<span class="app-icon__glyph glyph-${icon}">${glyphMarkup}</span>`)}
      <span class="app-icon__label">${escapeHtml(labels[appId] || appId)}</span>
    </span>
  `;
  button.addEventListener('click', () => openApp(appId));
  return button;
}

// renderHome() and homeIcon(): main/14-home.js, with the pages.

function showHome() {
  // Through Face ID or the passcode first, if the SIM has one (23-phone-lock.js).
  if (!lockScreen.classList.contains('hidden') && typeof lockHold === 'function' && lockHold(() => showHome())) return;
  // Unlocking with an app kept from the last time: back into it.
  if (Resume.app && !lockScreen.classList.contains('hidden')) return resumeApp();
  const leaving = appScreen.dataset.app;
  appCameFrom = '';
  runAppTeardown();
  // No app is open any more, whatever the transition below is still doing -
  // so anything asking which app is on screen gets the true answer now.
  appScreen.dataset.app = '';
  syncCallPill();

  if (!lockScreen.classList.contains('hidden')) {
    // Unlocked: what the lock screen showed counts as seen.
    markNotifsSeen();
    // Coming from the lock screen, the icons pop in (21-game-focus.css).
    homeScreen.classList.remove('is-back');
    unlockScreen(lockScreen, homeScreen);
    appScreen.classList.add('hidden');
    return;
  }

  if (!appScreen.classList.contains('hidden')) {
    // Back from an app they stay put: the bubble lands on its icon.
    homeScreen.classList.add('is-back');
    closeScreenTo(appScreen, homeScreen, homeIcon(leaving));
    return;
  }

  homeScreen.classList.remove('hidden');
}

function openApp(appId) {
  const app = Phone.apps[appId];
  if (!app) return;
  // A call is answered without unlocking, as on an iPhone.
  const forCall = appId === 'phone' && typeof phoneCall !== 'undefined' && phoneCall;
  if (!forCall && !lockScreen.classList.contains('hidden') && typeof lockHold === 'function' && lockHold(() => openApp(appId))) return;
  hideSetup();   // the assistant steps aside for a call or an alarm (24-setup.js)
  // The kept app asked for again comes back as it was; any other replaces it.
  if (Resume.app === appId) return resumeApp();
  forgetResume();
  appCameFrom = '';
  // From its icon when the home screen is what the player is looking at. From
  // anywhere else - another app, the lock screen - it slides in as before.
  const icon = homeScreen.classList.contains('hidden') ? null : homeIcon(appId);
  runAppTeardown();
  // Opened, its notifications are read: they leave the lists.
  clearNotifsFor(appId);
  appTitle.textContent = labels[appId] || appId;
  appContent.innerHTML = '';
  appScreen.dataset.app = appId;
  appScreen.classList.remove('calling', 'has-view-back');
  lockScreen.classList.add('hidden');
  openScreenFrom(homeScreen, appScreen, icon);
  app.render(appContent, Phone);
  if (typeof syncBackLabel === 'function') syncBackLabel();
  syncCallPill();
}

// The filter chips used to be decorative - the chosen look was sent along as a
// label and never touched a single pixel. Canvas accepts the same syntax as the
// CSS that styles the viewfinder, so the saved photo now matches what was aimed.
