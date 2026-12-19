// Notifications, the iPhone way: a banner drops in at the top of the phone's
// screen, whatever is on it, and goes after a few seconds; tapping it opens the
// app it is about.
//
// With the phone put away, it rises from the bottom-right corner of the game
// just far enough to show its top - the banner on the lock screen - then goes
// back down. A call ringing keeps it up until it stops (dropBanner('call')).
// The sound is the caller's business (the 'push' message in 08-boot.js).

const phoneBanners = document.getElementById('phoneBanners');
const BANNER_MS = 5000;
const PEEK_MS = 5000;

const Notify = {
  banner: null,      // the banner on screen
  bannerTimer: 0,
  peek: null,        // { shown, away, base } transforms, while the phone peeks
  peekTimer: 0,
  peekToken: 0,
  ringing: null      // the incoming call ringing: { id, who, answered }, for a missed one
};

function bannerIcon(appId, heading) {
  if (!appId) {
    return `<span class="banner__icon banner__icon--plain"><svg class="i" viewBox="0 0 24 24"><use href="#icon-bell"></use></svg></span>`;
  }
  // An app added by another resource: its own icon, as on the home screen.
  const external = Phone.apps[appId] && Phone.apps[appId].external;
  if (external) return externalGlyph(external, 'banner__icon app-icon__glyph');
  const art = appArtTile(appId, 'banner__icon app-icon__glyph');
  if (art) return art;
  const icon = (Phone.apps[appId] && Phone.apps[appId].icon) || appId;
  const glyph = glyphs[appId];
  const inside = glyph
    ? `<svg class="i" viewBox="0 0 24 24"><use href="#icon-${glyph}"></use></svg>`
    : `<span>${escapeHtml(String(heading).slice(0, 1).toUpperCase())}</span>`;
  return `<span class="banner__icon app-icon__glyph glyph-${escapeHtml(icon)}">${inside}</span>`;
}

// push(title, body) - what the phone says itself: a confirmation, an error.
// push(title, body, { app, hint, sticky, key, keep, sim }) - a notification:
// tapping it opens `app`; `hint` is a last line (how to answer); a sticky one
// stays until dropBanner(key); a kept one goes on the lock screen and in the
// pull-down list (main/12-notif-center.js). With the phone away, it peeks.
function push(title, body, options = {}) {
  // An app's own word ("Market", "Banque") wears that app's icon.
  const named = !options.app && Object.keys(labels).find(id => labels[id] === title && Phone.apps[id]);
  const appId = options.app && Phone.apps[options.app] ? options.app : (named || '');
  const appName = appId ? (labels[appId] || appId) : '';
  const heading = appName || title || t('common.notification');
  const lead = appName && title && title !== appName ? title : '';

  // Do Not Disturb (Control Center): what comes in is kept, quietly - no
  // banner, no rise from the pocket. A call (sticky) still shows.
  if (options.keep && !options.sticky && typeof CC !== 'undefined' && CC.dnd) {
    keepNotif({ app: appId, title: lead || (appId ? '' : title), body, sim: options.sim });
    return null;
  }

  const banner = document.createElement('button');
  banner.type = 'button';
  banner.className = 'banner';
  if (options.key) banner.dataset.key = options.key;
  banner.innerHTML = `
    ${bannerIcon(appId, heading)}
    <span class="banner__main">
      <span class="banner__head"><b>${escapeHtml(heading)}</b><small>${t('common.now')}</small></span>
      ${lead ? `<strong class="banner__title">${escapeHtml(lead)}</strong>` : ''}
      ${body ? `<span class="banner__body">${escapeHtml(body)}</span>` : ''}
      ${options.hint ? `<span class="banner__hint">${escapeHtml(options.hint)}</span>` : ''}
    </span>
  `;

  banner.onclick = () => {
    dismissBanner(banner);
    // Not the app already on screen; an app kept behind the lock screen is
    // brought back by openApp.
    if (appId && !phoneEl.classList.contains('hidden') && (appScreen.dataset.app !== appId || appScreen.classList.contains('hidden'))) openApp(appId);
  };

  // One at a time, the newest on top - the way a phone shows them.
  if (Notify.banner) removeBanner(Notify.banner);
  clearTimeout(Notify.bannerTimer);
  phoneBanners.appendChild(banner);
  Notify.banner = banner;
  if (!options.sticky) Notify.bannerTimer = setTimeout(() => dismissBanner(banner), BANNER_MS);

  if (options.keep) keepNotif({ app: appId, title: lead || (appId ? '' : title), body, sim: options.sim });
  if (phoneEl.classList.contains('hidden') || phoneEl.classList.contains('closing') || Notify.peek) {
    peekPhone(!!options.sticky);
  }
  return banner;
}

function removeBanner(banner) {
  banner.remove();
  if (Notify.banner === banner) Notify.banner = null;
}

// Slides up and out; the peek, if the phone is peeking for it, goes too.
function dismissBanner(banner) {
  if (!banner || banner.classList.contains('leaving')) return;
  banner.classList.add('leaving');
  if (Notify.banner === banner) {
    Notify.banner = null;
    clearTimeout(Notify.bannerTimer);
  }
  setTimeout(() => banner.remove(), prefersReducedMotion() ? 0 : 260);
  if (Notify.peek && !Notify.banner) endPeek();
}

function dropBanner(key) {
  phoneBanners.querySelectorAll(`.banner[data-key="${CSS.escape(key)}"]`).forEach(dismissBanner);
}

// --- The phone peeking out of the corner ---------------------------------------
//
// Measured rather than written in the stylesheet: on short screens the phone
// is scaled down and on narrow ones centred (22-nav-transitions.css,
// 25-responsive.css), and the rise has to go on top of whichever it is.

// How much of the phone shows, in its own pixels: down to under the banner.
function peekHeight() {
  const banner = Notify.banner;
  if (!banner) return 180;
  return phoneEl.clientTop + phoneBanners.offsetTop + banner.offsetTop + banner.offsetHeight + 16;
}

// Where the phone stands when open, taken once as it starts to peek. The rise
// is a translateY in front of whatever transform the stylesheet gives it.
function peekGeometry() {
  const base = getComputedStyle(phoneEl).transform || 'none';
  const rect = phoneEl.getBoundingClientRect();
  return {
    base,
    keep: base !== 'none' ? ` ${base}` : '',
    top: rect.top,
    scale: rect.height / phoneEl.offsetHeight || 1
  };
}

const peekShown = (g) => `translateY(${window.innerHeight - peekHeight() * g.scale - g.top}px)${g.keep}`;
const peekAway = (g) => `translateY(${window.innerHeight - g.top + 24}px)${g.keep}`;

function peekPhone(sticky) {
  // Still on its way down from being closed: rise once it is gone.
  if (phoneEl.classList.contains('closing')) {
    setTimeout(() => { if (Notify.banner) peekPhone(sticky); }, 240);
    return;
  }

  clearTimeout(Notify.peekTimer);
  const token = ++Notify.peekToken;

  if (!Notify.peek) {
    // The lock screen, as a phone in a pocket shows; boot() resets it all
    // anyway when the phone is taken out.
    resetScreens([lockScreen, homeScreen, appScreen]);
    lockScreen.classList.remove('hidden');
    homeScreen.classList.add('hidden');
    appScreen.classList.add('hidden');
    // Added before showing it: the open animation must not start.
    phoneEl.classList.add('peeking');
    phoneEl.classList.remove('hidden', 'peek-leaving');
    Notify.peek = peekGeometry();
    phoneEl.style.transform = peekAway(Notify.peek);
    flushStyles(phoneEl);
  }

  // Up - or, already up, to the height of this banner, which may be taller.
  phoneEl.classList.remove('peek-leaving');
  phoneEl.classList.toggle('peek-anim', !prefersReducedMotion());
  phoneEl.style.transform = peekShown(Notify.peek);
  if (!sticky) Notify.peekTimer = setTimeout(() => { if (token === Notify.peekToken) endPeek(); }, PEEK_MS);
}

function endPeek() {
  if (!Notify.peek) return;
  clearTimeout(Notify.peekTimer);
  const token = ++Notify.peekToken;
  const finish = () => {
    if (token !== Notify.peekToken || !Notify.peek) return;
    Notify.peek = null;
    phoneEl.classList.add('hidden');
    phoneEl.classList.remove('peeking', 'peek-anim', 'peek-leaving');
    phoneEl.style.transform = '';
  };

  if (prefersReducedMotion()) {
    finish();
    return;
  }
  phoneEl.classList.add('peek-leaving');
  phoneEl.style.transform = peekAway(Notify.peek);
  afterTransition(phoneEl, finish, 'transform');
}

// Taken out while peeking: the phone carries on up from where it is, rather
// than vanishing and popping in again. boot() calls this first.
function peekIntoOpen() {
  if (!Notify.peek) return false;
  clearTimeout(Notify.peekTimer);
  const token = ++Notify.peekToken;
  const base = Notify.peek.base;
  Notify.peek = null;

  // Its open animation would start over on top of the rise: held off until
  // the phone is next put away (closePhoneUI).
  phoneEl.style.animation = 'none';
  phoneEl.classList.remove('peeking', 'peek-leaving', 'hidden');
  if (prefersReducedMotion()) {
    phoneEl.classList.remove('peek-anim');
    phoneEl.style.transform = '';
    return true;
  }
  phoneEl.classList.add('peek-anim');
  phoneEl.style.transform = base === 'none' ? 'none' : base;
  afterTransition(phoneEl, () => {
    if (token !== Notify.peekToken) return;
    phoneEl.classList.remove('peek-anim');
    phoneEl.style.transform = '';
  }, 'transform');
  return true;
}
