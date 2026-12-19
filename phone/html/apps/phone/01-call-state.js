// The server owns a call and tells this side what state it is in; this holds
// the last state it sent. dialing = asked, nothing back yet; then ringing,
// active, ended. Alongside it: who else is on the call and what they may be
// called, and this side's own mute, speaker and video.
let phoneCall = null;
let phoneTab = 'recents';
let phoneCallTimer = null;
let phoneRerender = null;     // set while the Phone app is on screen
let phoneDialTimeout = null;
let phoneEndTimeout = null;
let phoneHangTimeout = null;
let phoneContacts = [];       // the app's last contact load, to name parties by
let phoneOverlay = null;      // 'keypad' | 'add' - a panel open over the call
let phoneKeypadDigits = '';
let phoneWantsVideo = false;  // called as a video call: video on once answered

const CALL_ENDINGS = {
  hangup: () => t('call.ended'),
  declined: () => t('call.declined'),
  // Hung up by the caller before anyone answered. On the receiving side it
  // has to say so: "Appel manque" read as if this side had let it ring out.
  cancelled: call => call.direction === 'outgoing' ? t('call.cancelled') : t('call.callerHungUp'),
  missed: call => call.direction === 'outgoing' ? t('call.noAnswer') : t('call.missed'),
  unreachable: () => t('call.unreachable'),
  busy: () => t('call.busy'),
  unknown: () => t('call.unknownNumber'),
  self: () => t('call.self'),
  lost: () => t('call.lost'),
  cooldown: () => t('call.cooldown'),
  noresponse: () => t('call.noResponse'),
  airplane: () => t('call.airplane'),
  locked: () => t('call.locked'),
  // A job line: nobody taking it, or a colleague picked up first.
  noAgent: () => t('call.noAgent'),
  taken: () => t('call.taken')
};

// The sounds of a call: this phone's ringtone (or its buzz on silent) while it
// is being rung, the ringback while it rings someone else, nothing otherwise.
// The ringtone and silent setting come with the call from the server, since
// this page may not have been opened yet this session.
function syncCallSounds() {
  if (typeof PhoneSounds === 'undefined') return;
  const call = phoneCall;
  if (call && call.state === 'ringing' && call.direction === 'incoming') {
    const ring = call.ring || {};
    if (ring.silent) PhoneSounds.vibrate();
    else PhoneSounds.ring(ring.tone);
  } else if (call && call.state === 'ringing' && call.direction === 'outgoing') {
    PhoneSounds.ringback();
  } else {
    PhoneSounds.stopCall();
  }
}

function phoneCallDuration(startedAt) {
  const elapsed = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
}

function phoneAppOnScreen() {
  return appScreen.dataset.app === 'phone' && !appScreen.classList.contains('hidden');
}

// A party as this side may name it: the test number by its name, a number by
// the contact it belongs to - and nothing the server did not hand over. A
// party whose number is not ours to know has none here to show.
function phonePartyLabel(party) {
  if (!party) return t('call.generic');
  if (party.name) return party.name;
  if (party.number) {
    const clean = String(party.number).replace(/\s+/g, '');
    const contact = phoneContacts.find(c => String(c.number || '').replace(/\s+/g, '') === clean);
    return contact ? contact.name : party.number;
  }
  return party.hint === 'hidden' ? t('call.hiddenNumber') : t('call.participant');
}

// --- Video -------------------------------------------------------------------
// What this side's camera sends is the middle of the screen, in portrait: the
// same game view the camera app shows, and in the same first person - the
// client switches the view while video is on. Nothing is sent while the phone
// is put away, the way a video call pauses in your pocket.
//
// Frames go out on a steady beat, several on the road at once. Waiting for
// each one to be confirmed before sending the next capped the stream at one
// frame per round trip to the server, three or so a second, which is what made
// it crawl. A small window still stops a slow connection from piling frames
// up: when it is full, the next frame waits for a confirmation, or for the
// oldest one to be given up on.
