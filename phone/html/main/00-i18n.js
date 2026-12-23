// Every text the phone shows comes from locales/<lang>.json at the resource
// root, shared with the Lua side (shared/locale.lua). French is the
// reference: a key missing from another language falls back to it, then to
// the key itself, so a gap shows as "settings.title" rather than as nothing.
//
// t('sim.active', { number: '555-0101' }) fills in {number}. Static markup
// takes data-i18n="key" for its text and data-i18n-attr="aria-label:key"
// (several separated by ;) for attributes.
// The clock is drawn before the files have loaded: it needs a valid date
// locale from the start.
const I18n = { lang: 'fr', languages: [], strings: {}, fallback: { 'meta.dateLocale': 'fr-FR' }, ready: null };

function t(key, vars) {
  let text = I18n.strings[key] ?? I18n.fallback[key] ?? key;
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] === undefined || vars[name] === null ? match : String(vars[name])));
  }
  return text;
}

// Dates and amounts written the way the language does: "lundi 1 janvier".
function dateLocale() {
  return t('meta.dateLocale');
}

// A date standing on its own starts with a capital, and only its first word:
// "Martes, 22 de diciembre" - CSS's capitalize would write "22 De Diciembre".
function sentenceCase(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// A count with its noun: tn('gallery.count', 3) reads "gallery.count.one" or
// "gallery.count.other" by the language's own rule - French says "0 photo",
// English "0 photos".
function tn(key, n, vars = {}) {
  let form = 'other';
  try { form = new Intl.PluralRules(dateLocale()).select(n) === 'one' ? 'one' : 'other'; } catch (err) { /* keep other */ }
  return t(`${key}.${form}`, { n, ...vars });
}

function translateStatic(root) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    el.dataset.i18nAttr.split(';').forEach(pair => {
      const [attr, key] = pair.split(':').map(part => part && part.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
}

async function readLocale(code) {
  try {
    const res = await fetch(`../locales/${code}.json`, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch (err) {
    return null;
  }
}

// In game the language is the player's, or Config.Locale until they choose,
// asked of the client script (client/10-language.lua) - which may not have
// registered its callback yet when the page first loads. In a preview,
// ?lang=en in the address.
async function wantedLocale() {
  if (typeof GetParentResourceName !== 'function') {
    I18n.languages = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['pt-br', 'Português (Brasil)']]
      .map(([id, label]) => ({ id, label }));
    return new URLSearchParams(location.search).get('lang') || 'fr';
  }
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const res = await fetch(`https://${GetParentResourceName()}/locale`, { method: 'POST', body: '{}' });
      const data = await res.json();
      if (data && Array.isArray(data.languages)) I18n.languages = data.languages;
      if (data && data.lang) return data.lang;
    } catch (err) { /* not ready yet */ }
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  return 'fr';
}

I18n.ready = (async () => {
  const lang = await wantedLocale();
  I18n.fallback = (await readLocale('fr')) || {};
  const strings = lang === 'fr' ? I18n.fallback : await readLocale(lang);
  I18n.strings = strings || I18n.fallback;
  I18n.lang = strings ? lang : 'fr';
  document.documentElement.lang = I18n.lang;
  translateStatic(document);
})();

// The player picks another language: the whole page turns to it at once, and
// the client keeps it. What is drawn already - the home screen's names, the
// open app - is drawn again by whoever asked (apps/settings-language.js,
// main/24-setup.js). False if the file could not be read.
async function useLanguage(id) {
  const strings = id === 'fr' ? I18n.fallback : await readLocale(id);
  if (!strings) return false;
  I18n.strings = strings;
  I18n.lang = id;
  document.documentElement.lang = id;
  translateStatic(document);
  formatTime();
  renderHome();
  if (typeof tellExternalTheme === 'function') tellExternalTheme();
  if (!isDemoMode) nuiPost('locale', { lang: id });
  return true;
}

function languageName() {
  const language = I18n.languages.find(entry => entry.id === I18n.lang);
  return language ? language.label : I18n.lang;
}
