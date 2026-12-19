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
  if (typeof lockRefresh === 'function') lockRefresh();
  Phone.state.sim = data.sim || null;
  Phone.state.installed = data.apps || data.installed || ['phone', 'contacts', 'messages', 'settings'];
  if (data.mapTiles) Phone.state.mapTiles = data.mapTiles;
  if (data.numberExample) Phone.state.numberExample = data.numberExample;
  Phone.state.settings = data.settings || { theme: 'dark' };
  Phone.state.ringtones = data.ringtones || Phone.state.ringtones || [];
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

function demoAppStore() {
  return [
    { appID: 'bank', name: 'Banque', description: 'Solde, historique et virements.' },
    { appID: 'maps', name: 'Plans', description: 'GPS et points utiles.' },
    { appID: 'camera', name: 'Camera', description: 'Photos et filtres.' },
    { appID: 'gallery', name: 'Galerie', description: 'Photos sauvegardees.' },
    { appID: 'flux', name: 'Flux', description: 'Feed social.' },
    { appID: 'ember', name: 'Ember', description: 'Rencontres.' },
    { appID: 'market', name: 'Market', description: 'Annonces vehicules.' },
    { appID: 'services', name: 'Services', description: 'Entreprises.' },
    { appID: 'home', name: 'Maison', description: 'Proprietes.' },
    { appID: 'garage', name: 'Garage', description: 'Vehicules.' },
    { appID: 'darkchat', name: 'DarkChat', description: 'Salons anonymes.' },
    { appID: 'calculator', name: 'Calculatrice', description: 'Calculatrice.' },
    { appID: 'notes', name: 'Notes', description: 'Notes.' },
    { appID: 'clock', name: 'Horloge', description: 'Alarmes.' }
  ];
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
