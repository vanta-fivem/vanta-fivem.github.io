// The side buttons (17/11/2026), working as an iPhone Pro's:
//   Action - silent mode on and off, the Dynamic Island says which;
//   volume up and down - the phone's sounds, the Control Center's volume;
//   side - locks the screen, the open app kept for the unlock; locked
//          already, the screen goes off: the phone is put away;
//   Camera Control - opens the camera; in the camera, takes the photo.
// They were drawn only before; css/60-phone-keys.css draws them still.

const PhoneKeys = { islandTimer: 0, volumeTimer: 0 };

// One of the two little displays a press brings up, made the first time.
function keyHud(id, className) {
  let hud = document.getElementById(id);
  if (!hud) {
    hud = Object.assign(document.createElement('div'), { id, className });
    hud.setAttribute('role', 'status');
    hud.setAttribute('aria-live', 'polite');
    phoneEl.appendChild(hud);
  }
  return hud;
}

function islandHud(icon, text, warn) {
  const hud = keyHud('islandHud', 'island-hud');
  hud.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${icon}"></use></svg><span>${escapeHtml(text)}</span>`;
  hud.classList.toggle('is-warn', !!warn);
  hud.classList.add('is-shown');
  clearTimeout(PhoneKeys.islandTimer);
  PhoneKeys.islandTimer = setTimeout(() => hud.classList.remove('is-shown'), 1600);
}

function volumeHud(level) {
  const hud = keyHud('volumeHud', 'volume-hud');
  if (!hud.firstChild) hud.appendChild(document.createElement('span'));
  hud.firstChild.style.height = `${Math.round(level * 100)}%`;
  hud.setAttribute('aria-label', `${t('keys.volume')} ${Math.round(level * 100)} %`);
  hud.classList.add('is-shown');
  clearTimeout(PhoneKeys.volumeTimer);
  PhoneKeys.volumeTimer = setTimeout(() => hud.classList.remove('is-shown'), 1400);
}

function toggleSilentKey() {
  const silent = !(Phone.state.settings || {}).silent;
  // Saved the way the Control Center's switch saves it (15-control-center.js).
  ccToggle('silent');
  islandHud(silent ? 'bell-slash' : 'bell', t(silent ? 'keys.silentOn' : 'keys.silentOff'), silent);
}

function stepVolumeKey(step) {
  CC.volume = Math.max(0, Math.min(1, Math.round((Number(CC.volume) + step) * 10) / 10));
  applyControlCenter();
  ccSaveLocal();
  if (controlCenterOpen()) renderControlCenter();
  volumeHud(CC.volume);
}

function lockKey() {
  if (!lockScreen.classList.contains('hidden')) {
    nuiPost('close');
    return;
  }
  keepAppForUnlock();
  closeNotifCenter(true);
  closeControlCenter(true);
  endHomeEdit();
  if (typeof lockRelock === 'function') lockRelock();
  resetScreens([lockScreen, homeScreen, appScreen]);
  lockScreen.classList.remove('hidden');
  homeScreen.classList.add('hidden');
  appScreen.classList.add('hidden');
  syncCallPill();
}

function cameraKey() {
  if (appScreen.dataset.app === 'camera' && !appScreen.classList.contains('hidden')) {
    // The same as a left click while aiming (apps/camera/05-events.js).
    window.postMessage({ action: 'shutter' }, '*');
    return;
  }
  if (!(Phone.state.installed || []).includes('camera')) {
    islandHud('camera', t('keys.noCamera'), true);
    return;
  }
  openApp('camera');
}

const PHONE_KEYS = {
  action: toggleSilentKey,
  volumeUp: () => stepVolumeKey(0.1),
  volumeDown: () => stepVolumeKey(-0.1),
  side: lockKey,
  camera: cameraKey
};

phoneEl.querySelectorAll('.phone-key[data-key]').forEach(button => {
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    const press = PHONE_KEYS[button.dataset.key];
    if (press) press();
  });
});
