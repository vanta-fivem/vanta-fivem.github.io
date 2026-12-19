/* Flux - the phone's social network.
 *
 * A timeline in two tabs ("Pour
 * toi", "Abonnements"), posts you can answer, republish, quote, like, bookmark
 * and send by text, profiles, search with trends, notifications, private
 * messages, and a side menu with every account signed in on this phone.
 *
 * Everything is decided in server/flux.lua; this file draws it. Lists come
 * back as bundles - posts and accounts keyed by id - and are kept here, so a
 * post liked in one place shows liked everywhere it is drawn. */

const Flux = {
  me: null,             // flux:me - the accounts on this phone, the one in use
  posts: {},            // every post seen, by id
  accounts: {},         // every account seen, by id
  avatars: new Map(),   // `${id}:${av}` -> data URI ('' when it has none)
  media: new Map(),     // media id -> data URI
  blocked: new Set(),
  muted: new Set(),
  app: null             // the open app, for live events
};

const BX_IMAGE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const BX_MAX = 280;

// Only a picture, only base64: nothing in it can leave the url("...") it is
// drawn with.
function bxSafeImage(src) {
  return typeof src === 'string' && BX_IMAGE.test(src) ? src : '';
}

// The server's empty tables can arrive as {} or [].
function bxList(value) {
  return Array.isArray(value) ? value : Object.values(value || {});
}

function bxCount(value) {
  const n = Number(value) || 0;
  if (n < 1000) return String(n);
  // "1,2 k" in French, "1.2K" in English: the language's own short form.
  try {
    return new Intl.NumberFormat(dateLocale(), { notation: 'compact', maximumFractionDigits: n < 1e4 || n >= 1e6 ? 1 : 0 }).format(n);
  } catch (err) {
    return String(n);
  }
}

function bxDate(ts) {
  return new Date((Number(ts) || 0) * 1000);
}

// "12 s", "4 min", "3 h", then the date - how a timeline stamps a post.
function bxAgo(ts) {
  const date = bxDate(ts);
  const s = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (s < 60) return t('flux.ago.s', { n: s });
  if (s < 3600) return t('flux.ago.min', { n: Math.floor(s / 60) });
  if (s < 86400) return t('flux.ago.h', { n: Math.floor(s / 3600) });
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(dateLocale(), sameYear ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
}

function bxFullDate(ts) {
  const date = bxDate(ts);
  const time = date.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  return `${time} · ${date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

function bxPlural(n, one, many) {
  return `${bxCount(n)} ${Number(n) > 1 ? many : one}`;
}

// Escaped first; then #tags and @handles become links, the way X draws them.
// A tag is letters (accents too), digits and _; the & check keeps an escaped
// apostrophe (&#39;) from reading as a tag.
function bxText(value) {
  return escapeHtml(value)
    .replace(/https?:\/\/[^\s<]+/g, '<span class="bx-url">$&</span>')
    .replace(/(^|[^\p{L}\p{N}_&/])#([\p{L}\p{N}_]{1,40})/gu, '$1<button class="bx-link" data-act="tag" data-tag="$2">#$2</button>')
    .replace(/(^|[^\w])@([A-Za-z0-9_]{3,15})/g, '$1<button class="bx-link" data-act="mention" data-handle="$2">@$2</button>')
    .replace(/\n/g, '<br>');
}

function bxIcon(name, extra = '') {
  return `<svg class="i ${extra}" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
}

