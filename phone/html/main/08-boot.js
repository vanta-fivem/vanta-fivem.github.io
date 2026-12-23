// push() and the phone peeking out with a notification: main/11-notify.js.

function formatTime() {
  const d = new Date();
  const text = d.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
  document.getElementById('statusTime').textContent = text;
  document.getElementById('homeTime').textContent = text;
  document.getElementById('lockTime').textContent = text;
  document.getElementById('lockDate').textContent = sentenceCase(d.toLocaleDateString(dateLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  }));
  // The pulled-down notifications wear the lock screen's clock. They are put
  // in by 12-notif-center.js, which loads after 09-input.js first calls this.
  const ncTime = document.getElementById('ncTime');
  if (!ncTime) return;
  ncTime.textContent = text;
  document.getElementById('ncDate').textContent = document.getElementById('lockDate').textContent;
  refreshNotifTimes();
}

function boot(data) {
  // The size chosen in Settings comes with the phone, so it opens at that
  // size even if the page asked before the game was ready to say.
  if (data && Number(data.phoneScale) > 0) {
    phoneScaleChosen = clampPhoneScale(data.phoneScale);
    applyPhoneScale();
  }
  // So does its colour (main/22-phone-frame.js).
  if (data && data.phoneFrame) applyFrameColor(data.phoneFrame);
  // Peeking with a notification: it carries on up from there. Otherwise its
  // open animation plays, which a rise from a peek held off.
  if (!peekIntoOpen()) phoneEl.style.animation = '';
  if (data && data.openKey) Phone.openKey = data.openKey;
  // Shown in Settings, under the model name (fxmanifest.lua's version).
  if (data && data.version) Phone.version = String(data.version);
  // A phone closed mid-sentence must not reopen thinking it is still typing,
  // or the game would be left without the keyboard.
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (phoneTyping) {
    phoneTyping = false;
    nuiPost('setTyping', { typing: false });
  }
  applyPhoneState(data);
  notifUseSim(Phone.state.sim && Phone.state.sim.number);
  setTheme();
  loadWallpapers();
  PhoneSounds.prepare(Phone.state.settings.ringtone);
  // Back on the first page, still: the jiggle never outlives the phone.
  resetHome();
  renderHome();
  // The app left open waits behind the lock screen, for the unlock to bring
  // it back (showHome) - unless the SIM changed meanwhile, whose data it would
  // still be showing.
  if (Resume.app && (appScreen.dataset.app !== Resume.app || Resume.sim === null || simNumber() !== Resume.sim)) {
    runAppTeardown();
    appScreen.dataset.app = '';
    forgetResume();
  }
  resetScreens([lockScreen, homeScreen, appScreen]);
  document.body.classList.remove('mouse-free', 'capturing');
  phoneEl.classList.remove('hidden', 'closing');
  lockScreen.classList.remove('hidden');
  homeScreen.classList.add('hidden');
  appScreen.classList.add('hidden');

  // A first phone is set up before anything else (24-setup.js).
  hideSetup();
  if (data && data.setup) startSetup();

  // Opening the phone while it rings, or mid-call, goes straight to the call,
  // the way a phone shows an incoming call over its own lock screen.
  if (Phone.apps.phone && Phone.apps.phone.hasLiveCall && Phone.apps.phone.hasLiveCall()) {
    openApp('phone');
    dropBanner('call');
  } else if (Clock.ringing) {
    // So does an alarm or a timer ringing: answered from the phone, like a call.
    openApp('clock');
  }

  refreshBadges();
  // A card shared while the phone was away is asked about now.
  if (typeof showNextAirdrop === 'function') showNextAirdrop();
}

// Put away or locked (the side button, main/21-phone-keys.js), the open app
// stays as it is, for the next unlock to bring back. Not the camera: it hands
// the screen back to the game, so it closes as before. Put away again before
// that unlock, what was noted the first time stays.
function keepAppForUnlock() {
  if (!Resume.app) {
    const open = appScreen.classList.contains('hidden') ? '' : appScreen.dataset.app;
    const app = open && Phone.apps[open];
    if (app && !app.closeWithPhone) {
      Object.assign(Resume, { app: open, sim: simNumber(), scroll: scrollPositions(appScreen), missed: [] });
    } else {
      Resume.app = '';
      runAppTeardown();
    }
  }
}

function closePhoneUI() {
  PhoneSounds.stopPreview();   // a ringtone being listened to in Settings
  keepAppForUnlock();
  // Asked again next time, if the SIM has a passcode (23-phone-lock.js).
  if (typeof lockRelock === 'function') lockRelock();
  closeNotifCenter(true);
  closeControlCenter(true);
  // Put away while the icons jiggle: the order they were left in is kept.
  endHomeEdit();
  document.body.classList.remove('mouse-free', 'capturing');
  // Hidden, or only peeking with a notification - which goes down by itself.
  if (phoneEl.classList.contains('hidden') || Notify.peek) return;
  phoneEl.style.animation = '';
  phoneEl.classList.add('closing');
  phoneEl.addEventListener('animationend', function onEnd() {
    phoneEl.removeEventListener('animationend', onEnd);
    phoneEl.classList.add('hidden');
    phoneEl.classList.remove('closing');
  }, { once: true });
}

window.addEventListener('message', (event) => {
  // The game's word only: an app's frame has its own few messages
  // (main/18-external-apps.js) and cannot pass for the client.
  if (typeof fromExternalApp === 'function' && fromExternalApp(event)) return;
  const { action, data } = event.data || {};
  // The key that takes the phone out, for "F2 pour repondre" before it ever was.
  if (data && data.openKey) Phone.openKey = data.openKey;
  // The texts first: the phone opens in its language, not on raw keys.
  if (action === 'open') I18n.ready.then(() => boot(data || {}));
  if (action === 'close') closePhoneUI();
  if (action === 'sim') {
    Phone.state.sim = data;
    notifUseSim(data && data.number);
    loadWallpapers();
    clockLoadAlarms();
    // No banner (17/11/2026): it came at every start of the phone and said
    // nothing new. Inserting or ejecting from Settings still says it there.
  }
  if (action === 'push') {
    // A text is headed by who sent it: the contact's name when the server
    // found one, the number otherwise.
    push(data.fromName || data.from || data.title, data.body, { app: data.app, keep: true, sim: data.sim });
    // The server knows the phone's silent setting even when this page has not
    // been opened yet; when it does not say, the last setting the page saw.
    const silent = data.silent ?? !!(Phone.state.settings || {}).silent;
    const quiet = typeof CC !== 'undefined' && CC.dnd;   // Do Not Disturb
    if (!silent && !quiet && typeof PhoneSounds !== 'undefined') PhoneSounds.notify();
    refreshBadges();
    // The app the push is about may be the one on screen - a reply landing in
    // the conversation you are reading has to appear there, not only in a
    // notification over it.
    const target = data.app && Phone.apps[data.app];
    if (target && target.onPush) toOpenApp(data.app, () => target.onPush(data));
  }
  if (action === 'videoFrame' && Phone.apps.phone && Phone.apps.phone.onVideoFrame) Phone.apps.phone.onVideoFrame(data);
  if (action === 'videoUploadAck' && Phone.apps.phone && Phone.apps.phone.onVideoUploadAck) Phone.apps.phone.onVideoUploadAck();
  if (action === 'dtmf' && Phone.apps.phone && Phone.apps.phone.onDtmf) Phone.apps.phone.onDtmf(data);
  if (action === 'callState') {
    // Up for as long as it rings - the phone too, put away - then gone.
    const who = data.name || (data.number && data.number !== '#Unknown' ? data.number : t('call.hiddenNumber'));
    if (data.state === 'ringing' && data.direction === 'incoming') {
      const away = phoneEl.classList.contains('hidden') || !!Notify.peek;
      push(data.line ? t('call.lineIncoming', { line: data.line }) : t('call.incoming'), who, {
        app: 'phone', sticky: true, key: 'call', hint: away ? t('call.answerHint', { key: Phone.openKey || 'M' }) : ''
      });
      if (!Notify.ringing || Notify.ringing.id !== data.id) Notify.ringing = { id: data.id, who, answered: false };
    } else {
      dropBanner('call');
      // Rang, never picked up, not turned down: a missed call, kept.
      const ringing = Notify.ringing;
      if (ringing && ringing.id === data.id && data.state === 'active') ringing.answered = true;
      if (ringing && ringing.id === data.id && data.state === 'ended') {
        // Not when a colleague took a job line's call first.
        if (!ringing.answered && data.reason !== 'declined' && data.reason !== 'taken') push(t('call.missed'), ringing.who, { app: 'phone', keep: true });
        Notify.ringing = null;
      }
    }
    if (Phone.apps.phone && Phone.apps.phone.onCallState) Phone.apps.phone.onCallState(data);
  }
  if (action === 'darkchatMessage') {
    // Shown in the room if that room is open; a notification otherwise.
    const darkchat = Phone.apps.darkchat;
    const shown = darkchat && darkchat.onMessage && toOpenApp('darkchat', () => darkchat.onMessage(data));
    if (!shown) push(data.pseudo, data.content, { app: 'darkchat' });
  }
  // Phones ringing around this player; the client keeps the volume current.
  if (action === 'remoteRing' && typeof PhoneSounds !== 'undefined') PhoneSounds.remote(String(data.key), data.tone, data.volume);
  if (action === 'remoteRingStop' && typeof PhoneSounds !== 'undefined') PhoneSounds.remoteStop(String(data.key));
  if (action === 'airdropOffer' && typeof receiveAirdrop === 'function') receiveAirdrop(data);
  // Flux, live: the badges move, and the open app hears about it.
  if (action === 'flux') {
    refreshBadges();
    const flux = Phone.apps.flux;
    if (flux && flux.onLive) toOpenApp('flux', () => flux.onLive(data));
  }
  // Ember, live: a like, a match, a message, a "Vu".
  if (action === 'ember') {
    refreshBadges();
    const ember = Phone.apps.ember;
    if (ember && ember.onLive) toOpenApp('ember', () => ember.onLive(data));
  }
  if (action === 'focus') document.body.classList.toggle('mouse-free', !data.focused);
  // A text edited on the other side, its conversation on screen here.
  if (action === 'messagesChanged' && Phone.apps.messages) toOpenApp('messages', () => Phone.apps.messages.onPush());
});

// Clicking the game behind the phone hands the mouse back to GTA so the player
// can look around - line up a shot, walk somewhere - with the phone still on
// screen. A left click in game takes the cursor back (see client.lua).
document.addEventListener('mousedown', (event) => {
  if (isDemoMode) return;
  if (phoneEl.classList.contains('hidden')) return;
  if (document.body.classList.contains('mouse-free')) return;
  if (phoneEl.contains(event.target)) return;
  // The camera's controls sit outside the phone frame but are still interface -
  // clicking a filter chip must not throw the cursor back into the game.
  if (event.target.closest && event.target.closest('.keeps-focus')) return;
  nuiPost('setFocus', { focus: false });
});

