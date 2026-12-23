// The first start's assistant: a character's first phone is set up with them
// before anything else - language, size, colour, light or dark, ringtone,
// passcode. Each choice shows at once; Skip leaves it all as it is.
//
// The server says who needs it (server/base/03-settings-state.lua, "setup";
// Config.FirstSetup turns it off) and keeps that it was done with the SIM's
// settings. Settings opens it again (apps/settings-language.js).

registerIcons(`
  <symbol id="icon-globe" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3.4 9.2h17.2M3.4 14.8h17.2M12 3c-5.2 5.4-5.2 12.6 0 18M12 3c5.2 5.4 5.2 12.6 0 18"/></g></symbol>
  <symbol id="icon-resize" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5h6v6M10.5 19.5h-6v-6M19 5l-5.6 5.6M5 19l5.6-5.6"/></symbol>
  <symbol id="icon-palette" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2.2-.5-1.5.3-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.6-4-10-9-10Z"/><g fill="currentColor"><circle cx="7.6" cy="12.4" r="1.4"/><circle cx="9.8" cy="8" r="1.4"/><circle cx="14.6" cy="7.6" r="1.4"/></g></symbol>
  <symbol id="icon-contrast" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path fill="currentColor" d="M12 3.4a8.6 8.6 0 0 1 0 17.2Z"/></symbol>
  <symbol id="icon-safe" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" d="M12 3 5 5.6v5.6c0 4.4 2.9 7.8 7 9.8 4.1-2 7-5.4 7-9.8V5.6Z"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m8.9 11.9 2.2 2.2 4.1-4.4"/></symbol>
  <symbol id="icon-padlock" viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.6" fill="currentColor"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></symbol>
  <symbol id="icon-tick" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" d="m5 12.6 4.6 4.6L19 7.4"/></symbol>
`);

phoneEl.querySelector('#passcode').insertAdjacentHTML('beforebegin', '<section id="setup" class="setup" role="dialog" aria-labelledby="setupTitle" hidden></section>');
const setupEl = document.getElementById('setup');

const Setup = { step: 0, wanted: false, waiting: false, fromSettings: false, code: null };
const SETUP_SIZES = [['s', 0.85], ['m', 1], ['l', 1.15], ['xl', 1.3]];

// A choice among several: a row with a tick, or a card with a picture.
const setupRow = (value, on, label, lead = '') => `
  <button type="button" class="setup-row${on ? ' is-on' : ''}" data-pick="${escapeHtml(value)}" aria-pressed="${on}">
    ${lead}<span>${escapeHtml(label)}</span><i class="setup-tick">${sheetIcon('tick')}</i>
  </button>`;
const setupCard = (value, on, label, picture) => `
  <button type="button" class="setup-card${on ? ' is-on' : ''}" data-pick="${escapeHtml(value)}" aria-pressed="${on}">
    ${picture}<span>${escapeHtml(label)}</span>
  </button>`;

function setupSettings(patch) {
  Phone.state.settings = { ...(Phone.state.settings || {}), ...patch };
  setTheme();
}

// [icon, the band's colour, its dark end]; title and text: setup.<id>.*;
// body() draws the choices, pick(value) makes one.
const SETUP_STEPS = {
  language: {
    look: ['globe', '#6246c9', '#312076'],
    body: () => (I18n.languages.length < 2 ? '' : `<div class="setup-list">${I18n.languages.map(l => setupRow(l.id, l.id === I18n.lang, l.label)).join('')}</div>`),
    pick: (id) => useLanguage(id)
  },
  size: {
    look: ['resize', '#0a6cb8', '#063c70'],
    body: () => `<div class="setup-cards setup-cards--4">${SETUP_SIZES.map(([id, scale]) => setupCard(scale, Math.abs(phoneScaleChosen - scale) < 0.03, t(`setup.size.${id}`), `<i class="setup-phone setup-phone--${id}"></i>`)).join('')}</div>`,
    pick: (scale) => setPhoneScale(scale, true)
  },
  color: {
    look: ['palette', '#b04f00', '#662c00'],
    body: () => `<div class="fc-grid">${FRAME_PRESETS.map(([id, hex]) => `
      <button type="button" class="fc-swatch${hex === frameColor ? ' is-on' : ''}" data-pick="${hex}" aria-pressed="${hex === frameColor}">
        <span class="fc-swatch__dot" style="${frameSwatchStyle(hex)}"></span><small>${t(`frame.c.${id}`)}</small>
      </button>`).join('')}</div>`,
    pick: (hex) => setFrameColor(hex, true)
  },
  theme: {
    look: ['contrast', '#3646b4', '#161d5c'],
    body: () => {
      const light = (Phone.state.settings || {}).theme === 'light';
      const picture = (id) => `<i class="setup-screen setup-screen--${id}"><b></b><b></b><b></b></i>`;
      return `<div class="setup-cards">${[['dark', !light], ['light', light]].map(([id, on]) => setupCard(id, on, t(`setup.theme.${id}`), picture(id))).join('')}</div>`;
    },
    pick: (theme) => setupSettings({ theme })
  },
  ringtone: {
    look: ['bell', '#a11d8f', '#4f0d52'],
    text: () => t((Phone.state.ownRingtones || {}).enabled ? 'setup.ringtone.textOwn' : 'setup.ringtone.text'),
    body: () => {
      const tones = Phone.state.ringtones || [];
      const chosen = (tones.find(tone => tone.id === (Phone.state.settings || {}).ringtone) || tones[0] || {}).id;
      return `<div class="setup-list">${tones.map(tone => setupRow(tone.id, tone.id === chosen, tone.label || tone.id, `<i class="setup-lead">${sheetIcon('speaker')}</i>`)).join('')}</div>`;
    },
    pick: (ringtone) => {
      setupSettings({ ringtone });
      if (typeof PhoneSounds !== 'undefined') PhoneSounds.preview(ringtone);
    }
  },
  // The passcode and the face, asked and kept by the server as in Settings.
  lock: {
    look: ['safe', '#14803a', '#0a4720'],
    body: () => `<div class="setup-list">
      ${setupRow('code', PhoneLock.code, t(PhoneLock.code ? 'setup.lock.on' : 'setup.lock.create'), `<i class="setup-lead">${sheetIcon('padlock')}</i>`)}
      ${PhoneLock.code && (Setup.code || PhoneLock.faceId) ? setupRow('face', PhoneLock.faceId, t('lock.faceToggle'), '<i class="setup-lead"><svg class="i" viewBox="0 0 48 48" aria-hidden="true"><use href="#icon-faceid"></use></svg></i>') : ''}
    </div>`,
    pick: async (what) => {
      if (what === 'code' && !PhoneLock.code) Setup.code = (await PhoneLock.chooseCode(null)) || null;
      if (what === 'face' && !PhoneLock.faceId && Setup.code) {
        await faceScan(() => nuiRequest('lock:faceSet', { on: true, current: Setup.code }, { quiet: true }));
        await lockRefresh();
      }
    }
  },
  done: {
    look: ['tick', '#0a7480', '#053d47'],
    body: () => `<div class="setup-number"><small>${t('setup.done.number')}</small><strong>${escapeHtml(Phone.state.sim ? Phone.state.sim.number : '')}</strong></div>`,
    pick: () => {}
  }
};
const SETUP_ORDER = Object.keys(SETUP_STEPS);

function drawSetup(moved) {
  const id = SETUP_ORDER[Setup.step];
  const { look: [icon, from, to], body, text } = SETUP_STEPS[id];
  const last = Setup.step === SETUP_ORDER.length - 1;
  const focused = setupEl.contains(document.activeElement) && document.activeElement.dataset.pick;
  setupEl.style.setProperty('--setup-a', from);
  setupEl.style.setProperty('--setup-b', to);
  setupEl.innerHTML = `
    <div class="dynamic-island"></div>
    <header class="setup-top">
      ${sheetIcon(icon, 'setup-top__mark')}
      <div class="setup-top__bar">
        <div class="setup-dots" role="img" aria-label="${t('setup.step', { n: Setup.step + 1, total: SETUP_ORDER.length })}">${SETUP_ORDER.map((_, i) => `<span class="${i <= Setup.step ? 'is-on' : ''}"></span>`).join('')}</div>
        ${last ? '' : `<button type="button" class="setup-skip" data-act="skip">${t('setup.skip')}</button>`}
      </div>
      <span class="setup-top__icon">${sheetIcon(icon)}</span>
      <h2 id="setupTitle">${t(`setup.${id}.title`)}</h2>
      <p>${text ? text() : t(`setup.${id}.text`)}</p>
    </header>
    <div class="setup-body${moved ? ' is-new' : ''}">${body()}</div>
    <footer class="setup-foot">
      ${Setup.step ? `<button type="button" class="setup-back" data-act="back" aria-label="${t('common.back')}">${sheetIcon('chevron-left')}</button>` : ''}
      <button type="button" class="setup-next" data-act="next">${t(last ? 'setup.start' : 'setup.next')}</button>
    </footer>`;
  if (focused) { const again = [...setupEl.querySelectorAll('[data-pick]')].find(el => el.dataset.pick === focused); if (again) again.focus({ preventScroll: true }); }
}

function showSetup(fromSettings = false) {
  Object.assign(Setup, { waiting: false, fromSettings, code: null });
  if (fromSettings) Setup.step = 0;
  drawSetup(true);
  setupEl.hidden = false;
}

// Out of the way of whatever opens over it - a call, an alarm: not done yet,
// it is back the next time the phone comes out.
function hideSetup() {
  Setup.wanted = Setup.waiting = false;
  setupEl.hidden = true;
}

// From boot(): once past the passcode, if the SIM has one.
async function startSetup() {
  Setup.wanted = true;
  await Phone.lockReady;   // asked with the phone's state (05-helpers-nui.js)
  if (!Setup.wanted) return;       // a call opened over it meanwhile
  if (PhoneLock.code && !PhoneLock.unlocked) Setup.waiting = true;
  else showSetup();
}

function setupAfterUnlock() {
  if (Setup.waiting) showSetup();
}

function finishSetup() {
  PhoneSounds.stopPreview();
  const back = Setup.fromSettings;
  Setup.step = 0;
  hideSetup();
  ccSaveSettings({ setup: true });
  if (back) redrawSettings();
  else showHome();
}

setupEl.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button || Setup.busy) return;
  if (button.dataset.act === 'skip') return finishSetup();
  if (button.dataset.act === 'back' || button.dataset.act === 'next') {
    if (button.dataset.act === 'next' && Setup.step === SETUP_ORDER.length - 1) return finishSetup();
    PhoneSounds.stopPreview();
    Setup.step += button.dataset.act === 'next' ? 1 : -1;
    return drawSetup(true);
  }
  if (button.dataset.pick === undefined) return;
  Setup.busy = true;
  try { await SETUP_STEPS[SETUP_ORDER[Setup.step]].pick(button.dataset.pick); } finally { Setup.busy = false; }
  if (!setupEl.hidden) drawSetup(false);
});
