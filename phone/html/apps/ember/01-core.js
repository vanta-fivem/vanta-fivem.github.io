/* Ember - the phone's dating app.
 *
 * A stack of cards to swipe,
 * or to answer with the buttons underneath (Retour, Passer, J'aime, Coup de
 * coeur); Explorer categories; who liked me; matches and conversations; my
 * profile with up to six photos, several profiles on one phone.
 *
 * Everything is decided in server/ember/; these files draw it. Profiles carry
 * photo ids only - the pictures are asked for once drawn, and kept. */

const Ember = {
  me: null,            // ember:me - the profiles on this phone, the one in use, its limits
  pics: new Map(),     // `${id}:${size}` -> data URI
  loading: new Set(),  // the same keys, while asked for
  app: null            // the open app, for live events
};

// A table of labels in the phone's language, read each time it is used:
// SK_GENDER.man is t('ember.gender.man'). The keys are what the server
// stores; their order is the order the editor lists them in.
function skLabels(prefix, keys) {
  const labels = {};
  keys.forEach(key => Object.defineProperty(labels, key, { enumerable: true, get: () => t(`${prefix}.${key}`) }));
  return labels;
}

const SK_INTERESTS = skLabels('ember.interest', [
  'voyages', 'cuisine', 'musique', 'cinema', 'series', 'jeux', 'sport', 'salle', 'foot', 'rando', 'plage',
  'nature', 'chiens', 'chats', 'mode', 'shopping', 'photo', 'art', 'lecture', 'danse', 'soirees', 'cafe',
  'vin', 'cocktails', 'voitures', 'motos', 'tatouages', 'yoga', 'peche', 'poker', 'karaoke', 'golf'
]);
const SK_LOOKING = skLabels('ember.looking', ['serious', 'fun', 'friends', 'unsure']);
const SK_ZODIAC = skLabels('ember.sign', [
  'belier', 'taureau', 'gemeaux', 'cancer', 'lion', 'vierge', 'balance', 'scorpion', 'sagittaire', 'capricorne', 'verseau', 'poissons'
]);
const SK_GENDER = skLabels('ember.gender', ['man', 'woman', 'other']);
const SK_SHOW = skLabels('ember.show', ['women', 'men', 'all']);
const SK_REASONS = skLabels('ember.reason', ['fake', 'photos', 'rude', 'minor', 'spam', 'other']);
// The Explorer tiles: title, line under it, and the tile's two colours.
const SK_CATEGORIES = {};
[
  ['serious', '#ff6fae', '#8b3dff'], ['fun', '#ffb02e', '#ff6a3d'], ['friends', '#17b8e5', '#3f6ff4'],
  ['online', '#12c48b', '#0e8f9e'], ['common', '#a43cf0', '#5b3cf0'], ['verified', '#3ca4ff', '#2563eb']
].forEach(([key, a, b]) => Object.defineProperty(SK_CATEGORIES, key, {
  enumerable: true, get: () => [t(`ember.category.${key}`), t(`ember.category.${key}Sub`), a, b]
}));
const SK_MAX_PHOTOS = 6;
const SK_MAX_BIO = 500;
const SK_IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/* --- Icons ------------------------------------------------------------------
   Filled shapes with no fill of their own: each takes the colour its button
   gives it, the gradient included (fill: url(#sk-grad)). */
registerIcons(`
  <linearGradient id="sk-grad" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#e08cff"/></linearGradient>
  <symbol id="icon-sk-logo" viewBox="10 8.5 40 40"><path fill="currentColor" fill-rule="evenodd" d="M30 48.5C22 48.5 16.6 43 16.6 35.6C16.6 30.4 18.2 26 19.5 22C20.6 25.4 22.4 27.4 24.6 28.2C23.8 20.6 27.2 14.2 31 9.5C31.6 15.2 34.4 19.6 37.2 23.2C38.6 22.4 40.4 21.4 41.5 20C43.2 24.6 43.6 29.4 43.4 33.6C43.2 42.6 37.6 48.5 30 48.5ZM30 46.2C26.6 46.2 24.6 43.8 24.6 40.8C24.6 37.2 27.4 34.4 30.2 30.6C33 34.4 35.4 37.4 35.4 40.8C35.4 43.8 33.4 46.2 30 46.2Z"/></symbol>
  <symbol id="icon-sk-ember" viewBox="10 8.5 40 40"><path fill-rule="evenodd" d="M30 48.5C22 48.5 16.6 43 16.6 35.6C16.6 30.4 18.2 26 19.5 22C20.6 25.4 22.4 27.4 24.6 28.2C23.8 20.6 27.2 14.2 31 9.5C31.6 15.2 34.4 19.6 37.2 23.2C38.6 22.4 40.4 21.4 41.5 20C43.2 24.6 43.6 29.4 43.4 33.6C43.2 42.6 37.6 48.5 30 48.5ZM30 46.2C26.6 46.2 24.6 43.8 24.6 40.8C24.6 37.2 27.4 34.4 30.2 30.6C33 34.4 35.4 37.4 35.4 40.8C35.4 43.8 33.4 46.2 30 46.2Z"/></symbol>
  <symbol id="icon-sk-sparkle" viewBox="0 0 24 24"><path d="M10.6 3.4c.9 5 3.3 7.6 8.2 8.5v.3c-4.9.9-7.3 3.5-8.2 8.5h-.3c-.9-5-3.3-7.6-8.2-8.5v-.3c4.9-.9 7.3-3.5 8.2-8.5h.3Z"/><path d="M19 1.6c.4 2 1.3 3 3.2 3.4v.2c-1.9.4-2.8 1.4-3.2 3.4h-.2c-.4-2-1.3-3-3.2-3.4V5c1.9-.4 2.8-1.4 3.2-3.4h.2Z"/></symbol>
  <symbol id="icon-sk-explore" viewBox="0 0 24 24"><rect x="3" y="3" width="8" height="8" rx="2.2"/><rect x="13" y="3" width="8" height="8" rx="2.2"/><rect x="3" y="13" width="8" height="8" rx="2.2"/><rect x="13" y="13" width="8" height="8" rx="2.2"/></symbol>
  <symbol id="icon-sk-likes" viewBox="0 0 24 24"><path d="M11 21 9.6 19.7C4.6 15.2 1.3 12.2 1.3 8.5c0-3 2.4-5.4 5.4-5.4 1.7 0 3.3.8 4.3 2.1 1-1.3 2.6-2.1 4.3-2.1 3 0 5.4 2.4 5.4 5.4 0 .4 0 .8-.1 1.1-1-.6-2.1-.9-3.3-.9-3.6 0-6.5 2.9-6.5 6.5 0 2.2 1.1 4.2 2.8 5.4l-2.6 0Z"/><path d="M18 11.2c.4 2.1 1.4 3.2 3.4 3.6v.2c-2 .4-3 1.5-3.4 3.6h-.2c-.4-2.1-1.4-3.2-3.4-3.6v-.2c2-.4 3-1.5 3.4-3.6h.2Z"/></symbol>
  <symbol id="icon-sk-chat" viewBox="0 0 24 24"><path d="M12 3C6.5 3 2.3 6.7 2.3 11.2c0 2.4 1.2 4.6 3.2 6.1L4.7 21l4.4-2.3c.9.2 1.9.3 2.9.3 5.5 0 9.7-3.7 9.7-7.9S17.5 3 12 3Z"/></symbol>
  <symbol id="icon-sk-user" viewBox="0 0 24 24"><circle cx="12" cy="7.8" r="4.4"/><path d="M3.7 20.1c.8-4.3 4.2-6.9 8.3-6.9s7.5 2.6 8.3 6.9c.1.5-.3.9-.8.9H4.5c-.5 0-.9-.4-.8-.9Z"/></symbol>
  <symbol id="icon-sk-undo" viewBox="0 0 24 24"><path d="M12.6 5.1H8.8l1.7-1.7a1.1 1.1 0 0 0-1.6-1.6L5.1 5.6a1.1 1.1 0 0 0 0 1.6l3.8 3.8a1.1 1.1 0 0 0 1.6-1.6L8.8 7.4h3.8a5.4 5.4 0 1 1-5.4 5.4 1.1 1.1 0 0 0-2.3 0 7.7 7.7 0 1 0 7.7-7.7Z"/></symbol>
  <symbol id="icon-sk-x" viewBox="0 0 24 24"><path d="M6.6 4.8 12 10.2l5.4-5.4a1.3 1.3 0 0 1 1.8 1.8L13.8 12l5.4 5.4a1.3 1.3 0 0 1-1.8 1.8L12 13.8l-5.4 5.4a1.3 1.3 0 0 1-1.8-1.8l5.4-5.4-5.4-5.4a1.3 1.3 0 0 1 1.8-1.8Z"/></symbol>
  <symbol id="icon-sk-star" viewBox="0 0 24 24"><path d="M11.1 2.9a1 1 0 0 1 1.8 0l2.4 4.9 5.4.8a1 1 0 0 1 .6 1.7l-3.9 3.8.9 5.4a1 1 0 0 1-1.5 1L12 17.9l-4.8 2.6a1 1 0 0 1-1.5-1l.9-5.4-3.9-3.8a1 1 0 0 1 .6-1.7l5.4-.8 2.4-4.9Z"/></symbol>
  <symbol id="icon-sk-heart" viewBox="0 0 24 24"><path d="M12 20.8 10.6 19.5C5.4 14.8 2 11.7 2 7.9 2 4.9 4.4 2.5 7.4 2.5c1.7 0 3.4.8 4.6 2.1 1.2-1.3 2.9-2.1 4.6-2.1 3 0 5.4 2.4 5.4 5.4 0 3.8-3.4 6.9-8.6 11.6L12 20.8Z"/></symbol>
  <symbol id="icon-sk-bolt" viewBox="0 0 24 24"><path d="M13.7 1.9a.6.6 0 0 1 1 .5l-1.3 7.8h5.3a.6.6 0 0 1 .5 1l-8.9 10.9a.6.6 0 0 1-1-.5l1.3-7.8H5.3a.6.6 0 0 1-.5-1l8.9-10.9Z"/></symbol>
  <symbol id="icon-sk-up" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm-.8 6.1-3.9 3.9a1.1 1.1 0 0 0 1.6 1.6l1.9-1.9V16a1.2 1.2 0 0 0 2.4 0v-4.3l1.9 1.9a1.1 1.1 0 0 0 1.6-1.6l-3.9-3.9a1.1 1.1 0 0 0-1.6 0Z"/></symbol>
  <symbol id="icon-sk-verified" viewBox="0 0 24 24"><path fill-rule="evenodd" d="m12 1.6 2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3.1 1 3.1-2.6 1.9-1 3-3.2-.1L12 22.4l-2.6-1.9-3.2.1-1-3-2.6-1.9 1-3.1-1-3.1 2.6-1.9 1-3 3.2.1L12 1.6Zm-1.4 13.1-2.5-2.5-1.4 1.4 3.9 3.9 6.9-6.9-1.4-1.4-5.5 5.5Z"/></symbol>
  <symbol id="icon-sk-height" viewBox="0 0 24 24"><path d="M12 2.2 16.4 6.6a1 1 0 0 1-1.4 1.4L13 6v12l2-2a1 1 0 0 1 1.4 1.4L12 21.8l-4.4-4.4A1 1 0 0 1 9 16l2 2V6L9 8a1 1 0 0 1-1.4-1.4L12 2.2Z"/></symbol>
  <symbol id="icon-sk-moon" viewBox="0 0 24 24"><path d="M14.3 2.4a9.6 9.6 0 1 0 7.3 12.9 7.7 7.7 0 0 1-7.3-12.9Z"/></symbol>
  <symbol id="icon-sk-search" viewBox="0 0 24 24"><path fill-rule="evenodd" d="M10.5 3a7.5 7.5 0 0 1 6 12l4.2 4.2a1.1 1.1 0 0 1-1.5 1.5L15 16.5A7.5 7.5 0 1 1 10.5 3Zm0 2.2a5.3 5.3 0 1 0 0 10.6 5.3 5.3 0 0 0 0-10.6Z"/></symbol>
  <symbol id="icon-sk-sliders" viewBox="0 0 24 24"><path d="M4 6.1h8.6a2.8 2.8 0 0 1 5.4 0H20a1 1 0 0 1 0 2h-2a2.8 2.8 0 0 1-5.4 0H4a1 1 0 0 1 0-2Zm0 9.8h2a2.8 2.8 0 0 1 5.4 0H20a1 1 0 0 1 0 2h-8.6a2.8 2.8 0 0 1-5.4 0H4a1 1 0 0 1 0-2Z"/></symbol>
  <symbol id="icon-sk-shield" viewBox="0 0 24 24"><path d="M12 2.1 19.6 5a1 1 0 0 1 .6.9v5.3c0 4.9-3.3 9.2-7.9 10.7a1 1 0 0 1-.6 0C7.1 20.4 3.8 16.1 3.8 11.2V5.9a1 1 0 0 1 .6-.9L12 2.1Z"/></symbol>
  <symbol id="icon-sk-plus" viewBox="0 0 24 24"><path d="M12 4a1.2 1.2 0 0 1 1.2 1.2v5.6h5.6a1.2 1.2 0 0 1 0 2.4h-5.6v5.6a1.2 1.2 0 0 1-2.4 0v-5.6H5.2a1.2 1.2 0 0 1 0-2.4h5.6V5.2A1.2 1.2 0 0 1 12 4Z"/></symbol>
`);

function skIcon(name, extra = '') {
  return `<svg class="i ${extra}" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

// Only a picture, only base64: nothing in it can leave the url("...") it is
// drawn with.
function skSafeImage(src) {
  return typeof src === 'string' && SK_IMAGE.test(src) ? src : '';
}

// The server's empty tables can arrive as {} or [].
function skList(value) {
  return Array.isArray(value) ? value : Object.values(value || {});
}

function skInitial(name) {
  return String(name || '?').trim().charAt(0).toUpperCase() || '?';
}

// A profile with no photo still looks deliberate: a gradient keyed off its
// name, with its initial.
function skTint(profile) {
  const seed = [...String((profile && profile.name) || '?')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const hue = (seed * 37) % 360;
  return `background-image:linear-gradient(150deg, hsl(${hue} 72% 60%), hsl(${(hue + 40) % 360} 70% 44%))`;
}

// A round picture of someone: the first photo, or the tinted initial.
function skAvatar(profile, extra = '') {
  const pic = profile && skList(profile.photos)[0];
  return `<span class="sk-avatar ${extra}" style="${skTint(profile)}"${pic ? ` data-pic="${Number(pic)}" data-size="thumb"` : ''}>${pic ? '' : escapeHtml(skInitial(profile && profile.name))}</span>`;
}

function skVerified(profile) {
  return profile && profile.verified ? `<span class="sk-verified" title="${t('ember.verified')}">${skIcon('sk-verified')}</span>` : '';
}

function skOnline(profile) {
  if (!profile || !profile.online) return '';
  return `<span class="sk-online ${profile.online === 'now' ? 'is-now' : ''}"><i></i>${t(profile.online === 'now' ? 'ember.online' : 'ember.onlineRecent')}</span>`;
}

/* --- Photos ---------------------------------------------------------------
   Drawn as an empty box with data-pic="id" data-size="thumb|image"; skHydrate
   asks for what is missing in one request and paints every box showing it. */

function skPaint(el, src) {
  const safe = skSafeImage(src);
  if (!safe) return;
  el.style.backgroundImage = `url("${safe}")`;
  el.classList.add('has-pic');
  el.textContent = '';
}

function skHydrate(scope) {
  if (!scope) return;
  const wanted = { thumb: new Set(), image: new Set() };
  scope.querySelectorAll('[data-pic]').forEach(el => {
    const size = el.dataset.size === 'image' ? 'image' : 'thumb';
    const key = `${el.dataset.pic}:${size}`;
    if (Ember.pics.has(key)) skPaint(el, Ember.pics.get(key));
    else if (!Ember.loading.has(key)) wanted[size].add(Number(el.dataset.pic));
  });

  Object.entries(wanted).forEach(([size, ids]) => {
    const list = [...ids].filter(Boolean);
    const per = size === 'image' ? 8 : 30;
    for (let i = 0; i < list.length; i += per) {
      const chunk = list.slice(i, i + per);
      chunk.forEach(id => Ember.loading.add(`${id}:${size}`));
      nuiRequest('ember:pics', { ids: chunk, size }, { quiet: true }).then(res => {
        const found = (res.ok && res.data) || {};
        chunk.forEach(id => {
          const key = `${id}:${size}`;
          Ember.loading.delete(key);
          if (!found[id]) return;
          Ember.pics.set(key, found[id]);
          const root = Ember.app ? Ember.app.root : document;
          root.querySelectorAll(`[data-pic="${id}"][data-size="${size}"]`).forEach(el => skPaint(el, found[id]));
        });
      });
    }
  });
}

// "Aujourd'hui 14:02" style, from the server's seconds.
function skDate(ts) {
  return new Date((Number(ts) || 0) * 1000);
}
