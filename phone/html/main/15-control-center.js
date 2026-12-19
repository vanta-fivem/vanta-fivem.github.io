// The Control Center: pulled down from the top right corner of the screen, the
// way an iPhone's is (the rest of the top edge pulls the notifications,
// main/12-notif-center.js).
//
// Airplane mode, silent, the appearance and the brightness are the phone's own
// settings, saved on the server like Settings saves them. The rest is this
// PC's, kept in the page's storage: the volume of the phone's sounds, Do Not
// Disturb (no banner or chime for what comes in; it still lands in the
// Notification Center), and Wi-Fi, mobile data and Bluetooth, which for now
// only change the status bar. The flashlight is a real light in the game, seen
// by everyone (client/08-flashlight.lua); on only while the phone is out.

const CC_KEY = 'phone.controlCenter';
const CC = { wifi: true, data: true, bluetooth: false, dnd: false, volume: 0.8 };
try { Object.assign(CC, JSON.parse(localStorage.getItem(CC_KEY) || '{}')); } catch (err) { /* storage off */ }
// The flashlight as the game says it is (the 'flashlight' message): asked by
// the button, confirmed by the server, off when the phone is put away.
let ccFlashlight = false;

registerIcons(`
  <symbol id="icon-cc-antenna" viewBox="0 0 24 24"><circle cx="12" cy="10" r="1.8" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M12 12v8M8.2 6.2a5.4 5.4 0 0 0 0 7.6M15.8 6.2a5.4 5.4 0 0 1 0 7.6M5.4 3.4a9.4 9.4 0 0 0 0 13.2M18.6 3.4a9.4 9.4 0 0 1 0 13.2"/></symbol>
  <symbol id="icon-cc-bluetooth" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" d="m7 7.5 10 9-5 4.5V3l5 4.5-10 9"/></symbol>
  <symbol id="icon-cc-moon" viewBox="0 0 24 24"><path fill="currentColor" d="M14.6 3.2a8.6 8.6 0 1 0 6.2 12.6A7.2 7.2 0 0 1 14.6 3.2Z"/></symbol>
  <symbol id="icon-cc-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.5 1.5M17.1 17.1l1.5 1.5M5.4 18.6l1.5-1.5M17.1 6.9l1.5-1.5"/></symbol>
  <symbol id="icon-cc-appearance" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.4" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="currentColor" d="M12 3.6a8.4 8.4 0 0 1 0 16.8Z"/></symbol>
  <symbol id="icon-cc-flashlight" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M7 3h10v3.4l-2.4 3.4V21H9.4V9.8L7 6.4Z M7 6.4h10"/><circle cx="12" cy="13.4" r="1.2" fill="currentColor"/></symbol>
  <symbol id="icon-cc-play" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5.2v13.6L19 12Z"/></symbol>
  <symbol id="icon-cc-prev" viewBox="0 0 24 24"><path fill="currentColor" d="M11.5 12 20 6v12Zm-8 0L12 6v12Z"/></symbol>
  <symbol id="icon-cc-next" viewBox="0 0 24 24"><path fill="currentColor" d="M12.5 12 4 18V6Zm8 0L12 18V6Z"/></symbol>
`);

const ccRound = (key, icon) => `<button type="button" class="cc-round cc-round--${key}" data-cc="${key}" data-i18n-attr="aria-label:cc.${key};title:cc.${key}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-${icon}"></use></svg></button>`;
const ccShortTile = (key, icon, label) => `<button type="button" class="cc-short" data-short="${key}"><span class="cc-tile cc-square"><svg class="i" viewBox="0 0 24 24"><use href="#icon-${icon}"></use></svg></span><small ${label}></small></button>`;

phoneEl.querySelector('#phoneBanners').insertAdjacentHTML('beforebegin', `
  <div id="ccPull" class="cc-pull" data-i18n-attr="title:cc.pullHint"></div>
  <section id="controlCenter" class="cc" data-i18n-attr="aria-label:cc.title">
    <div class="dynamic-island"></div>
    <div class="cc-grid">
      <div class="cc-tile cc-connect">${ccRound('airplane', 'airplane')}${ccRound('data', 'cc-antenna')}${ccRound('wifi', 'wifi')}${ccRound('bluetooth', 'cc-bluetooth')}</div>
      <div class="cc-tile cc-media" data-i18n-attr="title:cc.noMusic">
        <small data-i18n="cc.media"></small><strong data-i18n="cc.notPlaying"></strong>
        <span class="cc-media__ctl"><button type="button" disabled><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-prev"></use></svg></button><button type="button" disabled class="is-big"><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-play"></use></svg></button><button type="button" disabled><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-next"></use></svg></button></span>
      </div>
      <button type="button" class="cc-tile cc-square cc-silent" data-cc="silent" data-i18n-attr="aria-label:cc.silent;title:cc.silent"><svg class="i" viewBox="0 0 24 24"><use href="#icon-bell-slash"></use></svg></button>
      <button type="button" class="cc-tile cc-square cc-theme" data-cc="theme" data-i18n-attr="aria-label:cc.dark;title:cc.dark"><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-appearance"></use></svg></button>
      <div class="cc-slider cc-brightness" data-slider="brightness" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" data-i18n-attr="aria-label:cc.brightness"><span class="cc-slider__fill"></span><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-sun"></use></svg></div>
      <div class="cc-slider cc-volume" data-slider="volume" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" data-i18n-attr="aria-label:cc.volume"><span class="cc-slider__fill"></span><svg class="i" viewBox="0 0 24 24"><use href="#icon-speaker"></use></svg></div>
      <button type="button" class="cc-tile cc-dnd" data-cc="dnd"><span class="cc-dnd__icon"><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-moon"></use></svg></span><span class="cc-dnd__text"><strong data-i18n="cc.dnd"></strong><small id="ccDndState"></small></span></button>
      <div class="cc-shortcuts">
        ${ccShortTile('flashlight', 'cc-flashlight', 'data-i18n="cc.flashlight"')}
        ${ccShortTile('clock', 'hourglass', 'data-i18n="cc.timer"')}
        ${ccShortTile('camera', 'camera', 'data-label="camera"')}
        ${ccShortTile('calculator', 'calculator', 'data-label="calculator"')}
      </div>
    </div>
    <button type="button" id="ccClose" class="notif-center__grabber" data-i18n-attr="aria-label:cc.close"><span></span></button>
  </section>
`);

const ccPanel = document.getElementById('controlCenter');
const ccPull = document.getElementById('ccPull');
// Added after the page's first translation may have run: translated here too,
// once the language is known.
I18n.ready.then(() => {
  translateStatic(ccPanel);
  ccPanel.setAttribute('aria-label', t('cc.title'));
  ccPull.title = t('cc.pullHint');
});

function ccSaveLocal() {
  try { localStorage.setItem(CC_KEY, JSON.stringify(CC)); } catch (err) { /* storage off */ }
}

// The status bar and the sounds follow this PC's switches, panel open or not.
function applyControlCenter() {
  phoneEl.classList.toggle('is-wifi-off', !CC.wifi);
  phoneEl.classList.toggle('is-data-off', !CC.data);
  phoneEl.classList.toggle('is-dnd', !!CC.dnd);
  if (typeof PhoneSounds !== 'undefined' && PhoneSounds.setVolume) PhoneSounds.setVolume(CC.volume);
}

const ccBrightness = () => Math.max(0.35, Math.min(1, Number((Phone.state.settings || {}).brightness || 1)));

function renderControlCenter() {
  const s = Phone.state.settings || {};
  const on = { airplane: !!s.airplane, data: CC.data, wifi: CC.wifi, bluetooth: CC.bluetooth, silent: !!s.silent, theme: s.theme !== 'light', dnd: !!CC.dnd };
  ccPanel.querySelectorAll('[data-cc]').forEach(button => {
    const key = button.dataset.cc;
    button.classList.toggle('is-on', !!on[key]);
    button.setAttribute('aria-pressed', on[key] ? 'true' : 'false');
  });
  document.getElementById('ccDndState').textContent = t(CC.dnd ? 'cc.on' : 'cc.off');
  setSlider('brightness', (ccBrightness() - 0.35) / 0.65);
  setSlider('volume', CC.volume);
  const installed = new Set(Phone.state.installed || []);
  ccPanel.querySelectorAll('[data-short]').forEach(button => {
    const id = button.dataset.short;
    const label = button.querySelector('[data-label]');
    if (label) label.textContent = labels[id] || id;
    if (id === 'flashlight') {
      button.classList.toggle('is-on', ccFlashlight);
      button.setAttribute('aria-pressed', ccFlashlight ? 'true' : 'false');
      return;
    }
    const ready = installed.has(id) && Phone.apps[id];
    button.disabled = !ready;
    button.title = ready ? '' : t('cc.notInstalled');
  });
}

function setSlider(name, value) {
  const el = ccPanel.querySelector(`[data-slider="${name}"]`);
  const v = Math.max(0, Math.min(1, Number(value) || 0));
  el.querySelector('.cc-slider__fill').style.height = `${Math.round(v * 100)}%`;
  el.setAttribute('aria-valuenow', String(Math.round(v * 100)));
}

// Saved the way Settings saves (apps/settings.js), and Settings, if it is the
// app under the panel, shows the change rather than writing the old value back.
async function ccSaveSettings(patch) {
  const next = { ...(Phone.state.settings || {}), ...patch };
  Phone.state.settings = next;
  setTheme();
  renderControlCenter();
  syncSettingsApp();
  const res = await nuiRequest('settings:save', { settings: next }, { quiet: true });
  if (res.ok && res.data && typeof res.data === 'object' && !Array.isArray(res.data)) {
    Phone.state.settings = { ...next, ...res.data };
    setTheme();
    renderControlCenter();
    syncSettingsApp();
  }
}

function syncSettingsApp() {
  if (appScreen.dataset.app !== 'settings') return;
  const s = Phone.state.settings || {};
  const set = (id, prop, value) => { const el = appContent.querySelector(id); if (el) el[prop] = value; };
  set('#airplane', 'checked', !!s.airplane);
  set('#silent', 'checked', !!s.silent);
  set('#lightMode', 'checked', s.theme === 'light');
  set('#brightness', 'value', String(ccBrightness()));
  // Its filled part is redrawn on `input` (apps/settings.js); nothing is saved.
  const range = appContent.querySelector('#brightness');
  if (range) range.dispatchEvent(new Event('input'));
}

function ccToggle(key) {
  const s = Phone.state.settings || {};
  if (key === 'airplane') return ccSaveSettings({ airplane: !s.airplane });
  if (key === 'silent') return ccSaveSettings({ silent: !s.silent });
  if (key === 'theme') return ccSaveSettings({ theme: s.theme === 'light' ? 'dark' : 'light' });
  CC[key] = !CC[key];
  ccSaveLocal();
  applyControlCenter();
  renderControlCenter();
}

function ccOpenShortcut(id) {
  if (id === 'clock') Clock.tab = 'timer';
  closeControlCenter(true);
  openApp(id);
}

ccPanel.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-cc]');
  if (toggle) return ccToggle(toggle.dataset.cc);
  const short = event.target.closest('[data-short]');
  if (short && short.dataset.short === 'flashlight') return ccSetFlashlight(!ccFlashlight);
  if (short && !short.disabled) ccOpenShortcut(short.dataset.short);
});

// Asked of the game; the button changes once it answers (below). The preview
// has no game: it simply switches.
function ccSetFlashlight(on) {
  if (isDemoMode) {
    ccFlashlight = on;
    return renderControlCenter();
  }
  nuiPost('flashlight', { on });
}

window.addEventListener('message', (event) => {
  if (typeof fromExternalApp === 'function' && fromExternalApp(event)) return;
  const { action, data } = event.data || {};
  if (action !== 'flashlight') return;
  ccFlashlight = !!(data && data.on);
  renderControlCenter();
});

// The sliders and the pull from the corner: main/16-control-center-2.js.
