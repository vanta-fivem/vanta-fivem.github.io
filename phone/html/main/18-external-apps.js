// Apps added by other resources (server/requests/16-external-apps.lua). Each
// is drawn like the phone's own on the home screen and in the Store, and
// opens its resource's page in a frame inside the app screen.
//
// That page talks to its own resource through its own NUI callbacks; to the
// phone, through a few messages (install/README.md, "Your own apps"):
//   phone:ready   -> the phone answers phone:context { theme, locale, openKey }
//   phone:notify  { title, body } -> a notification, under the app's name
//   phone:close   -> back to the home screen
//   phone:escape  -> what Echap does in the phone (a frame keeps its keys)
// Nothing else from a frame is listened to: the game's own messages to the
// page are told apart by where they come from (fromExternalApp).

function externalAppUrl(ui) {
  const [resource, ...rest] = String(ui || '').split('/');
  const path = rest.join('/');
  // In the browser preview the phone's own files are served from html/.
  if (isDemoMode) return resource === resourceName() || resource === 'vanta_phone' ? path.replace(/^html\//, '') : 'about:blank';
  return `https://cfx-nui-${resource}/${path}`;
}

// The list the server sent, every time the phone opens: apps of a resource
// that stopped go, new ones come.
function registerExternalApps(list) {
  Object.keys(Phone.apps).forEach(id => {
    if (Phone.apps[id].external && !list.some(app => app.id === id)) {
      delete Phone.apps[id];
      delete labels[id];
    }
  });
  list.forEach(def => {
    if (!def || typeof def.id !== 'string' || (Phone.apps[def.id] && !Phone.apps[def.id].external)) return;
    labels[def.id] = def.label;
    Phone.apps[def.id] = {
      icon: 'external',
      external: def,
      render(root) {
        // The frame fills the screen under the header (53-external-apps.css).
        root.classList.add('is-external');
        onAppTeardown(() => root.classList.remove('is-external'));
        root.innerHTML = `
          <div class="ext-app">
            <iframe class="ext-app-frame" data-app="${escapeHtml(def.id)}" title="${escapeHtml(def.label)}"
              src="${escapeHtml(externalAppUrl(def.ui))}"
              sandbox="allow-scripts allow-same-origin allow-forms" allow="clipboard-read; clipboard-write"></iframe>
          </div>`;
      }
    };
  });
}

// An icon of its own (an image), or the first letter on the app's colour.
function externalGlyph(def, extraClass = '') {
  const style = `style="--ext-color:${escapeHtml(def.color || '#8e8e93')}"`;
  const initial = escapeHtml(String(def.label || '?').charAt(0).toUpperCase());
  // On a pale colour (a yellow, a white) the initial is drawn dark. Worked out
  // with an image too: the initial takes its place if it does not load.
  const hex = /^#([0-9a-f]{6})$/i.exec(String(def.color || '').replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3'));
  if (hex) {
    const [r, g, b] = [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16) / 255);
    if (0.2126 * r * r + 0.7152 * g * g + 0.0722 * b * b > 0.5) extraClass += ' is-light';
  }
  if (def.icon) {
    const src = /^https:\/\//.test(def.icon) ? def.icon : externalAppUrl(def.icon);
    return `<span class="ext-glyph has-img ${extraClass}" ${style} data-initial="${initial}"><img src="${escapeHtml(src)}" alt="" draggable="false"></span>`;
  }
  return `<span class="ext-glyph ${extraClass}" ${style}><span>${initial}</span></span>`;
}

// An icon that does not load (a wrong path, a site that is down) gives way to
// the initial, rather than a broken image. Heard on the document, on the way
// down - an image's error does not bubble - so that it holds wherever the
// glyph was written: home screen, Store, banners.
document.addEventListener('error', (event) => {
  const img = event.target;
  const glyph = img instanceof HTMLImageElement && img.parentElement;
  if (!glyph || !glyph.classList.contains('ext-glyph') || !glyph.classList.contains('has-img')) return;
  const initial = document.createElement('span');
  initial.textContent = glyph.dataset.initial || '?';
  glyph.classList.remove('has-img');
  img.replaceWith(initial);
}, true);

const externalFrames = () => [...document.querySelectorAll('.ext-app-frame')];

function fromExternalApp(event) {
  return !!event.source && externalFrames().some(frame => frame.contentWindow === event.source);
}

function sendContext(frame) {
  if (!frame.contentWindow) return;
  frame.contentWindow.postMessage({
    type: 'phone:context',
    theme: (Phone.state.settings || {}).theme === 'light' ? 'light' : 'dark',
    locale: (typeof I18n !== 'undefined' && I18n.lang) || 'fr',
    openKey: Phone.openKey || 'M'
  }, '*');
}

window.addEventListener('message', (event) => {
  const frame = externalFrames().find(f => f.contentWindow === event.source);
  if (!frame) return;
  const data = event.data;
  if (!data || typeof data.type !== 'string') return;
  const def = Phone.apps[frame.dataset.app] && Phone.apps[frame.dataset.app].external;
  if (!def) return;

  if (data.type === 'phone:ready') sendContext(frame);
  if (data.type === 'phone:notify') {
    const title = String(data.title || '').slice(0, 60);
    const body = String(data.body || '').slice(0, 200);
    if (title || body) push(title || def.label, body, { app: def.id, keep: true });
  }
  if (data.type === 'phone:close' && appScreen.dataset.app === def.id) showHome();
  if (data.type === 'phone:escape') {
    frame.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }
});

// The theme changed while an app is open: it is told, the way it was at first.
function tellExternalTheme() {
  externalFrames().forEach(sendContext);
}
