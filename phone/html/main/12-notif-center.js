// The notifications the phone keeps. On the lock screen: those not seen yet.
// Pulled down from the top of the screen, home or in an app: all of them,
// until cleared - the iPhone's Notification Center.
//
// Kept per SIM in the page's storage, so they outlive the phone being put
// away, the resource restarting and a reconnect. Unlocking counts the lock
// screen ones as seen; opening an app takes its own away, as read.

const NOTIF_MAX = 40;
const NOTIF_MAX_AGE_MS = 48 * 3600e3;
const NotifStore = { sim: null, list: [] };   // newest first: { id, app, title, body, at, seen }

// The top edge that takes the pull, and the panel: over the screens, under
// the banners (index.html).
phoneEl.querySelector('#phoneBanners').insertAdjacentHTML('beforebegin', `
  <div id="notifPull" class="notif-pull" data-i18n-attr="title:notif.pullHint"></div>
  <section id="notifCenter" class="notif-center" data-i18n-attr="aria-label:notif.title">
    <div class="dynamic-island"></div>
    <div class="notif-center__clock"><div id="ncTime" class="notif-center__time"></div><div id="ncDate" class="notif-center__date"></div></div>
    <div class="notif-center__bar"><strong data-i18n="notif.title"></strong><button type="button" id="ncClear" class="notif-center__clear" data-i18n="notif.clearAll"></button></div>
    <div id="ncList" class="notif-center__list"></div>
    <button type="button" id="ncClose" class="notif-center__grabber" data-i18n-attr="aria-label:notif.close"><span></span></button>
  </section>
`);
formatTime();

const lockNotifs = document.getElementById('lockNotifs');
const ncPanel = document.getElementById('notifCenter');
const ncPull = document.getElementById('notifPull');
const ncList = document.getElementById('ncList');
// Both lists scroll by dragging, too many to show at once (drag-scroll.js).
const lockScrollHints = dragScroll(lockNotifs);
const ncScrollHints = dragScroll(ncList);

function notifUseSim(number) {
  const sim = number || '';
  if (NotifStore.sim === sim) return;
  NotifStore.sim = sim;
  let list = [];
  try { list = JSON.parse(localStorage.getItem(`phone.notifs.${sim}`) || '[]'); } catch (err) { list = []; }
  const now = Date.now();
  NotifStore.list = (Array.isArray(list) ? list : []).filter(n => n && n.id && now - n.at < NOTIF_MAX_AGE_MS).slice(0, NOTIF_MAX);
  renderNotifs();
}

function notifSave() {
  try { localStorage.setItem(`phone.notifs.${NotifStore.sim || ''}`, JSON.stringify(NotifStore.list)); } catch (err) { /* private storage off */ }
}

function keepNotif({ app, title, body, sim }) {
  if (sim) notifUseSim(sim);
  NotifStore.list.unshift({ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, app: app || '', title: title || '', body: body || '', at: Date.now(), seen: false });
  NotifStore.list.length = Math.min(NotifStore.list.length, NOTIF_MAX);
  notifSave();
  renderNotifs();
}

function markNotifsSeen() {
  if (!NotifStore.list.some(n => !n.seen)) return;
  NotifStore.list.forEach(n => { n.seen = true; });
  notifSave();
  renderNotifs();
}

function clearNotifs(test) {
  const before = NotifStore.list.length;
  NotifStore.list = NotifStore.list.filter(n => !test(n));
  if (NotifStore.list.length === before) return;
  notifSave();
  renderNotifs();
}

const clearNotifsFor = (app) => clearNotifs(n => n.app === app);

function notifAgo(at) {
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  if (s < 60) return t('common.now');
  if (s < 3600) return t('common.minutesAgo', { n: Math.floor(s / 60) });
  if (s < 86400) return t('common.hoursAgo', { n: Math.floor(s / 3600) });
  return new Date(at).toLocaleString(dateLocale(), { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

// The same face as a banner (bannerIcon, main/11-notify.js), standing still.
function notifCard(n, clearable) {
  const appId = n.app && Phone.apps[n.app] ? n.app : '';
  const heading = appId ? (labels[appId] || appId) : (n.title || t('common.notification'));
  const lead = appId && n.title && n.title !== heading ? n.title : '';
  const id = escapeHtml(n.id);
  return `
    <div class="notif-card${n.seen ? '' : ' is-new'}">
      <button type="button" class="notif-card__open" data-open="${id}">
        ${bannerIcon(appId, heading)}
        <span class="banner__main">
          <span class="banner__head"><b>${escapeHtml(heading)}</b><small data-at="${Number(n.at)}">${notifAgo(n.at)}</small></span>
          ${lead ? `<strong class="banner__title">${escapeHtml(lead)}</strong>` : ''}
          ${n.body ? `<span class="banner__body">${escapeHtml(n.body)}</span>` : ''}
        </span>
      </button>
      ${clearable ? `<button type="button" class="notif-card__clear" data-clear="${id}" aria-label="${t('notif.clearOne')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>` : ''}
    </div>`;
}

function renderNotifs() {
  // Lock screen: the new ones, all of them - the list scrolls (drag-scroll.js).
  lockNotifs.innerHTML = NotifStore.list.filter(n => !n.seen).map(n => notifCard(n, false)).join('');

  ncList.innerHTML = NotifStore.list.length
    ? NotifStore.list.map(n => notifCard(n, true)).join('')
    : `<div class="notif-center__empty">${t('notif.empty')}</div>`;
  document.getElementById('ncClear').hidden = !NotifStore.list.length;
  lockScrollHints();
  ncScrollHints();
}

// Tapped: into its app, through the lock if need be - the home screen shows
// under it so the app opens out of its icon.
function openFromNotif(id) {
  const n = NotifStore.list.find(item => item.id === id);
  if (!n) return;
  closeNotifCenter(true);
  if (!lockScreen.classList.contains('hidden') && typeof lockHold === 'function' && lockHold(() => openFromNotif(id))) return;
  if (!lockScreen.classList.contains('hidden')) {
    markNotifsSeen();
    lockScreen.classList.add('hidden');
    homeScreen.classList.add('is-back');
    homeScreen.classList.remove('hidden');
  }
  if (n.app && Phone.apps[n.app]) openApp(n.app);
  else clearNotifs(item => item.id === id);
}

function onNotifClick(event) {
  const open = event.target.closest('[data-open]');
  const clear = event.target.closest('[data-clear]');
  if (!open && !clear) return;
  // On the lock screen a tap anywhere unlocks; this one opens its app.
  event.stopPropagation();
  if (clear) clearNotifs(n => n.id === clear.dataset.clear);
  else openFromNotif(open.dataset.open);
}

// Every second with the clock (formatTime): "il y a 3 min" moves on, in place.
function refreshNotifTimes() {
  document.querySelectorAll('.notif-card [data-at]').forEach((el) => {
    const text = notifAgo(Number(el.dataset.at));
    if (el.textContent !== text) el.textContent = text;
  });
}

lockNotifs.addEventListener('click', onNotifClick);
ncList.addEventListener('click', onNotifClick);
document.getElementById('ncClear').addEventListener('click', () => clearNotifs(() => true));

// --- Pulled down from the top of the screen ---------------------------------------
//
// The panel follows the pointer while it is dragged, then settles open or
// shut. A plain click on the top edge opens it too, and Echap or the bar at
// its foot closes it: the drag is never the only way.

let ncDrag = null;

function ncSet(down, animate) {
  ncPanel.classList.add('is-shown');
  ncPanel.classList.toggle('is-anim', !!animate && !prefersReducedMotion());
  const up = Math.round(ncPanel.offsetHeight - down);
  ncPanel.style.transform = `translateY(${-up}px)`;
  // Cut at the top of the screen, like the Control Center (16-control-center-2.js).
  ncPanel.style.clipPath = `inset(${up}px 0 0 0 round var(--screen-radius))`;
}

function openNotifCenter() {
  if (!lockScreen.classList.contains('hidden')) return;
  renderNotifs();
  ncList.scrollTop = 0;
  ncPanel.classList.add('is-open');
  ncSet(ncPanel.offsetHeight, true);
  markNotifsSeen();
}

function closeNotifCenter(instant) {
  if (!ncPanel.classList.contains('is-shown')) return;
  ncPanel.classList.remove('is-open');
  const hide = () => {
    if (ncPanel.classList.contains('is-open')) return;
    ncPanel.classList.remove('is-shown', 'is-anim');
    ncPanel.style.transform = '';
    ncPanel.style.clipPath = '';
  };
  if (instant || prefersReducedMotion()) return hide();
  ncSet(0, true);
  afterTransition(ncPanel, hide, 'transform');
}

function ncPointerDown(event, closing) {
  if (!closing && (!lockScreen.classList.contains('hidden') || document.body.classList.contains('camera-live'))) return;
  const rect = phoneEl.getBoundingClientRect();
  ncDrag = { y0: event.clientY, k: rect.height / phoneEl.offsetHeight || 1, moved: false, closing };
  // Keeps the moves coming once the pointer leaves the strip; a pointer
  // already gone has nothing to capture.
  try { event.currentTarget.setPointerCapture(event.pointerId); } catch (err) { /* released */ }
  if (!closing) renderNotifs();
}

function ncPointerMove(event) {
  if (!ncDrag) return;
  const dy = (event.clientY - ncDrag.y0) / ncDrag.k;
  if (Math.abs(dy) > 6) ncDrag.moved = true;
  if (!ncDrag.moved) return;
  const height = ncPanel.offsetHeight;
  ncSet(ncDrag.closing ? height + Math.min(0, dy) : Math.max(0, Math.min(height, dy)), false);
}

function ncPointerUp(event) {
  if (!ncDrag) return;
  const { closing, moved } = ncDrag;
  const dy = (event.clientY - ncDrag.y0) / ncDrag.k;
  const far = ncPanel.offsetHeight * 0.22;
  ncDrag = null;
  if (closing) {
    if (!moved || dy < -far) closeNotifCenter();
    else openNotifCenter();
  } else if (!moved || dy > far) {
    openNotifCenter();
  } else {
    closeNotifCenter();
  }
}

const ncGrabber = document.getElementById('ncClose');
ncPull.addEventListener('pointerdown', (event) => ncPointerDown(event, false));
ncGrabber.addEventListener('pointerdown', (event) => ncPointerDown(event, true));
[ncPull, ncGrabber].forEach((el) => {
  el.addEventListener('pointermove', ncPointerMove);
  el.addEventListener('pointerup', ncPointerUp);
  el.addEventListener('pointercancel', () => { ncDrag = null; closeNotifCenter(); });
});

// Echap with the list down closes the list only (main/09-input.js asks first).
const notifCenterOpen = () => ncPanel.classList.contains('is-open');
