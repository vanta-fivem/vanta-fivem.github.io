const DTMF_TONES = {
  1: [697, 1209], 2: [697, 1336], 3: [697, 1477],
  4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477],
  '*': [941, 1209], 0: [941, 1336], '#': [941, 1477]
};
let dtmfAudio = null;

function playDtmf(digit) {
  const pair = DTMF_TONES[digit];
  if (!pair) return;
  try {
    dtmfAudio = dtmfAudio || new (window.AudioContext || window.webkitAudioContext)();
    const now = dtmfAudio.currentTime;
    const gain = dtmfAudio.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    gain.connect(dtmfAudio.destination);
    pair.forEach(freq => {
      const osc = dtmfAudio.createOscillator();
      osc.frequency.value = freq;
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + 0.17);
    });
  } catch (err) {
    // No audio is no reason to break the keypad.
  }
}

function setPhoneCall(next) {
  clearTimeout(phoneDialTimeout);
  clearTimeout(phoneEndTimeout);
  clearTimeout(phoneHangTimeout);
  phoneCall = next;

  if (phoneWantsVideo && phoneCall && phoneCall.state === 'active') {
    phoneWantsVideo = false;
    if (!(phoneCall.me && phoneCall.me.video)) nuiPost('setVideo', { on: true });
  }
  if (!phoneCall || phoneCall.state === 'ended') phoneWantsVideo = false;

  // The camera follows the server's word on this side's video, not the button.
  const sending = phoneCall && phoneCall.state === 'active' && phoneCall.me && phoneCall.me.video;
  if (sending) startPhoneVideo();
  else stopPhoneVideo();

  if (!phoneCall || phoneCall.state === 'ended') {
    phoneOverlay = null;
    phoneKeypadDigits = '';
    phoneVideo.seqs.clear();
    phoneVideo.images.clear();
  }

  if (phoneCall && phoneCall.state === 'ended') {
    // Long enough to read why it ended, then back to the history - reloaded,
    // since the call that just finished is now in it. Longer when the screen
    // offers to leave a message, so there is time to decide.
    scheduleCallClose(phoneCall.voicemail ? 9000 : 1800);
  }

  syncCallSounds();
  if (typeof syncCallPill === 'function') syncCallPill();
  if (phoneRerender && phoneAppOnScreen()) phoneRerender(false);
}

function scheduleCallClose(delay) {
  clearTimeout(phoneEndTimeout);
  phoneEndTimeout = setTimeout(closeEndedCall, delay);
}

function closeEndedCall() {
  clearTimeout(phoneEndTimeout);
  phoneCall = null;
  phoneOverlay = null;
  if (typeof syncCallPill === 'function') syncCallPill();
  if (phoneRerender && phoneAppOnScreen()) phoneRerender(true);
}

