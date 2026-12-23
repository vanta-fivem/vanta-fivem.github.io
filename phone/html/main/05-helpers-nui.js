function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));
}

// One shape for "there is nothing here yet". Compact inside a list card, tall
// when the empty state is the whole screen - before this, half the apps just
// dropped a bare line of grey text in place of their content.
function emptyState({ glyph, title, subtitle, compact = false }) {
  return `
    <div class="ios-empty${compact ? '' : ' tall'}">
      ${glyph ? `<svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-${escapeHtml(glyph)}"></use></svg>` : ''}
      <strong>${escapeHtml(title)}</strong>
      ${subtitle ? `<span>${escapeHtml(subtitle)}</span>` : ''}
    </div>
  `;
}

// The panels sliding up over an app (presentSheet, nav.js). Each kind has its
// picture and its colours, so that one is told from another at a glance:
// [icon, band's colour, its dark end, the accent on a dark background].
const SHEET_KINDS = {
  transfer: ['bank', '#0b7a4b', '#06432b', '#30d18b'],
  announce: ['megaphone', '#c6281f', '#7a130d', '#ff7a6e'],
  alarm: ['clock', '#b04f00', '#662c00', '#ff9f0a'],
  contact: ['person', '#0a6cb8', '#063c70', '#4db5ff'],
  people: ['people', '#0a6cb8', '#063c70', '#4db5ff'],
  favorite: ['star', '#8a5f00', '#4d3400', '#ffcf40'],
  group: ['person-plus', '#14803a', '#0a4720', '#4fe07a'],
  share: ['share', '#2456d8', '#122c80', '#7aa2ff'],
  market: ['tag', '#0a7480', '#053d47', '#3fd9cb'],
  photo: ['gallery', '#b8386a', '#5a2580', '#ff8fb5'],
  import: ['gallery', '#6246c9', '#312076', '#b09bff'],
  wallpaper: ['device', '#2d63cf', '#5a259c', '#8fb0ff'],
  frame: ['device', '#4a4a52', '#1d1d22', '#c9c9d2'],
  dark: ['terminal', '#0d3a1e', '#020a05', '#4dff88']
};

const sheetIcon = (id, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${id}"></use></svg>`;

// title and sub are plain text; body is html; cls adds the sheet's own class.
// Anything marked data-sheet-close closes it (nav.js).
function sheetHtml(kind, { title, sub = '', body, cls = '' }) {
  const [icon, from, to, accent] = SHEET_KINDS[kind];
  return `
    <div class="ios-sheet sheet sheet--${kind} ${cls}" role="dialog" aria-label="${escapeHtml(title)}" style="--sheet-a:${from};--sheet-b:${to};--sheet-c:${accent}">
      <header class="sheet-top">
        ${sheetIcon(icon, 'sheet-top__mark')}
        <span class="sheet-top__icon">${sheetIcon(icon)}</span>
        <span class="sheet-top__text"><strong>${escapeHtml(title)}</strong>${sub ? `<small>${escapeHtml(sub)}</small>` : ''}</span>
        <button type="button" class="sheet-close" data-sheet-close aria-label="${t('common.close')}">${sheetIcon('close')}</button>
      </header>
      <div class="sheet-body">${body}</div>
    </div>`;
}

// A question before something is lost: a card in the middle, not a panel from
// the bottom. photo: the picture concerned, in place of the bin.
function confirmSheet(panel, { title, text, confirm, cancel = t('common.cancel'), photo = '', onConfirm }) {
  presentSheet(panel, () => {
    panel.innerHTML = `
      <div class="ios-sheet sheet-alert" role="alertdialog" aria-label="${escapeHtml(title)}">
        <span class="sheet-alert__icon${photo ? ' has-photo' : ''}">${photo ? '' : sheetIcon('trash')}</span>
        <strong>${escapeHtml(title)}</strong>
        <p>${escapeHtml(text)}</p>
        <button type="button" class="sheet-alert__yes" data-act="confirm">${escapeHtml(confirm)}</button>
        <button type="button" class="sheet-alert__no" data-act="cancel" data-sheet-close>${escapeHtml(cancel)}</button>
      </div>`;
    if (photo) panel.querySelector('.sheet-alert__icon').style.backgroundImage = `url("${photo}")`;
    panel.querySelector('[data-act="confirm"]').onclick = () => { dismissSheet(panel); onConfirm(); };
  });
}

function parseJson(value, fallback = []) {
  if (!value) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (_) {
    return fallback;
  }
}

// A phone number in the server's format (Config.PhoneNumbers), for the
// examples in the fields where one is typed.
const numberExample = () => Phone.state.numberExample || '555-1234';

function applyPhoneState(data = {}) {
  // The SIM's passcode and Face ID, asked again with each state (23-phone-lock.js).
  if (typeof lockRefresh === 'function') Phone.lockReady = lockRefresh();
  Phone.state.sim = data.sim || null;
  Phone.state.installed = data.apps || data.installed || ['phone', 'contacts', 'messages', 'settings'];
  if (data.mapTiles) Phone.state.mapTiles = data.mapTiles;
  if (data.numberExample) Phone.state.numberExample = data.numberExample;
  Phone.state.settings = data.settings || { theme: 'dark' };
  Phone.state.ringtones = data.ringtones || Phone.state.ringtones || [];
  Phone.state.ownRingtones = data.ownRingtones || Phone.state.ownRingtones || { enabled: false };
  Phone.state.appStore = data.appStore || Phone.state.appStore || [];
  Phone.state.hasNetwork = !!data.hasNetwork;
  // Where the icons go, and which apps cannot be taken off (main/14-home.js).
  // Always the whole state: a SIM with no layout of its own must not keep the
  // last one's.
  Phone.state.homeLayout = data.homeLayout || null;
  if (Array.isArray(data.baseApps)) Phone.state.baseApps = data.baseApps;
  // Apps added by other resources (main/18-external-apps.js).
  if (typeof registerExternalApps === 'function') registerExternalApps(Array.isArray(data.externalApps) ? data.externalApps : []);
}

async function refreshPhoneState() {
  const res = await nuiRequest('bootstrap');
  if (res.ok) {
    applyPhoneState(res.data || {});
    setTheme();
    loadWallpapers();
    renderHome();
  }
  return res;
}

// options.quiet: a request made in the background (badge counts, a saved
// preference) fails without throwing an error notification at the player.
async function nuiRequest(action, payload = {}, options = {}) {
  if (isDemoMode) {
    const result = await demoRequest(action, payload);
    if (!result.ok && !options.quiet) push(t('common.error'), result.error || t('common.actionFailed'));
    return result;
  }

  const res = await fetch(`https://${resourceName()}/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, payload })
  });
  const result = await res.json();
  if (!result.ok && !options.quiet) push(t('common.error'), result.error || t('common.actionFailed'));
  return result;
}

// The red badges: unread texts on Messages, unseen missed calls and unheard
// voicemail on Telephone, unread mail on Mail. Asked for again whenever something arrives or gets
// read, a beat later so a burst of events makes one request.
let badgeTimer = null;

function refreshBadges() {
  clearTimeout(badgeTimer);
  badgeTimer = setTimeout(async () => {
    if (!Phone.state.sim) return;
    const res = await nuiRequest('badges:get', {}, { quiet: true });
    if (!res.ok) return;
    Phone.state.badges = { ...Phone.state.badges, ...(res.data || {}) };
    applyBadges();
  }, 250);
}

function badgeText(count) {
  return count > 99 ? '99+' : String(count);
}

function setBadge(host, count, className = 'app-badge') {
  if (!host) return;
  let badge = host.querySelector(`.${className}`);
  if (!count) {
    if (badge) badge.remove();
    return;
  }
  if (!badge) {
    badge = document.createElement('span');
    badge.className = className;
    host.appendChild(badge);
  }
  badge.textContent = badgeText(count);
  badge.setAttribute('aria-label', `${count} non lu${count > 1 ? 's' : ''}`);
}

function applyBadges() {
  const badges = Phone.state.badges || {};
  const counts = {
    phone: (badges.calls || 0) + (badges.voicemail || 0),
    messages: badges.messages || 0,
    flux: (badges.fluxNotifs || 0) + (badges.fluxDms || 0),
    ember: badges.emberMessages || 0,
    mail: badges.mail || 0
  };
  Object.entries(counts).forEach(([appId, count]) => {
    document.querySelectorAll(`.app-icon--${appId} .app-icon__glyph`).forEach(glyph => setBadge(glyph.parentElement, count));
  });
  // The Phone app's own tab bar, if it is on screen.
  setBadge(document.querySelector('.phone-ios-tabbar [data-tab="recents"]'), badges.calls || 0, 'tab-badge');
  setBadge(document.querySelector('.phone-ios-tabbar [data-tab="voicemail"]'), badges.voicemail || 0, 'tab-badge');
  // Flux's own tab bar: notifications and private messages.
  if (typeof applyFluxBadges === 'function') applyFluxBadges();
  // Ember's: likes waiting for an answer, unread messages and new matches.
  if (typeof applyEmberBadges === 'function') applyEmberBadges();
}

async function nuiPost(route, payload = {}) {
  if (isDemoMode) {
    // Walks a slow circle round Legion Square, so the map's dot can be seen to follow.
    if (route === 'getPosition') {
      const a = Date.now() / 9000;
      return { x: 195 + Math.cos(a) * 60, y: -934 + Math.sin(a) * 60, z: 30.7, heading: (a * 180 / Math.PI + 180) % 360, zone: 'Legion Square' };
    }
    if (route === 'streetName') return { street: 'Strawberry Ave', zone: 'Pillbox Hill' };
    if (route === 'capturePhoto') return { ok: false, error: 'Capture disponible en jeu avec screenshot-basic.' };
    if (route === 'startCall') {
      demoState.calls.unshift({
        id: Date.now(),
        from_sim: demoState.sim?.sim_id || 1,
        to_sim: 2,
        other_number: payload.number,
        direction: 'outgoing',
        type: 'outgoing',
        duration: 0,
        timestamp: new Date().toISOString()
      });
      push('Appel', `Appel lance vers ${payload.number || '-'}`);
      return { ok: true };
    }
    if (route === 'endCall' || route === 'acceptCall' || route === 'declineCall') return { ok: true };
    return {};
  }

  const res = await fetch(`https://${resourceName()}/${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json().catch(() => ({}));
}

// A call carries on while you look at something else - Contacts, opened from
// the call screen, for one. The pill says so and takes you back to it, the way
// the green bar does on a phone.

// An app's own icons, added to the page's sprite as its script loads:
// <use href="#icon-..."> finds them like the ones written in index.html.
function registerIcons(symbols) {
  document.body.insertAdjacentHTML('beforeend', `<svg aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden"><defs>${symbols}</defs></svg>`);
}
