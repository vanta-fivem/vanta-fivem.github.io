const PhoneSounds = (() => {
  'use strict';

  const { audio, midi, voiceNote, loopPattern, stopLoop, ringtonePattern, ringbackPattern, vibratePattern, ownRingtones } = PhoneSoundsKit;
  const OWN_VOLUME = 0.32;
  const REMOTE_VOLUME = 0.38;

  // How long a ring waits for a player's own sound before the phone's first
  // ringtone stands in for it.
  const OWN_WAIT_MS = 1500;

  let own = null;        // { kind, tone, handle }
  let trying = null;     // the ringtone being listened to in Settings
  // This phone's volume, set in the Control Center (main/15-control-center.js).
  // Phones ringing near the player are theirs, not this one's: not scaled.
  let master = 1;
  const remote = new Map();

  function playOwn(kind, tone, pattern, volume) {
    if (own && own.kind === kind && own.tone === tone) return;
    stopOwn();
    const handle = loopPattern(pattern, volume);
    if (handle) own = { kind, tone, handle };
  }

  function stopOwn() {
    if (own) stopLoop(own.handle);
    own = null;
  }

  // play(pattern) with the ringtone asked for: at once, or when a player's
  // own sound has come - the phone's first one if it is late or gone. wanted()
  // says whether it still matters by then.
  function withRingtone(tone, wanted, play) {
    if (!ownRingtones.isOwn(tone)) return play(ringtonePattern(tone));
    const ready = ownRingtones.ready(tone);
    if (ready) return play(ready);
    let played = false;
    const once = (pattern) => {
      if (played || !wanted()) return;
      played = true;
      play(pattern || ringtonePattern(''));
    };
    setTimeout(() => once(null), OWN_WAIT_MS);
    ownRingtones.load(tone).then(once);
  }

  function stopTrying() {
    if (trying) stopLoop(trying);
    trying = null;
  }

  // One pass of a pattern, in place of whatever was being listened to.
  function tryPattern(pattern) {
    const ac = audio();
    stopOwn();
    stopTrying();
    if (!ac) return;
    const gain = ac.createGain();
    gain.gain.value = OWN_VOLUME * master;
    gain.connect(ac.destination);
    pattern(ac, gain, ac.currentTime + 0.05);
    const handle = { gain, timer: 0, stopped: false };
    handle.timer = setTimeout(() => { if (trying === handle) stopTrying(); }, (pattern.loop + 1.5) * 1000);
    trying = handle;
  }

  return {
    // 0 to 1. A ring already sounding takes the new level at once.
    setVolume(value) {
      master = Math.max(0, Math.min(1, Number(value)));
      if (!Number.isFinite(master)) master = 1;
      // Only when something is sounding: no audio context made just for this.
      const ac = own && own.handle && audio();
      if (ac) {
        const base = { ring: OWN_VOLUME, vibrate: 0.22, ringback: 0.12 }[own.kind] || OWN_VOLUME;
        own.handle.gain.gain.setTargetAtTime(base * master, ac.currentTime, 0.05);
      }
    },

    // This phone ringing.
    ring(tone) {
      if (own && own.kind === 'ring' && own.tone === tone) return;
      stopOwn();
      stopTrying();
      // Noted before the sound is there, for stopCall to call it off.
      const mine = own = { kind: 'ring', tone, handle: null };
      withRingtone(tone, () => own === mine, (pattern) => { mine.handle = loopPattern(pattern, OWN_VOLUME * master); });
    },

    // The player's own ringtone, fetched ahead of the first call.
    prepare(tone) {
      if (ownRingtones.isOwn(tone)) ownRingtones.load(tone);
    },

    vibrate() {
      playOwn('vibrate', '', vibratePattern(), 0.22 * master);
    },

    // What a caller hears while the other phone rings.
    ringback() {
      playOwn('ringback', '', ringbackPattern(), 0.12 * master);
    },

    stopCall() {
      stopOwn();
    },

    // One pass of a ringtone, to hear it before choosing it.
    preview(tone) {
      const asked = this.asked = {};
      withRingtone(tone, () => this.asked === asked, tryPattern);
    },

    // The same of a sound being imported, not a ringtone yet.
    previewSamples(samples) {
      this.asked = {};
      tryPattern(ownRingtones.patternOf(samples));
    },

    stopPreview() {
      this.asked = {};
      stopTrying();
    },

    // A text, a voicemail, an AirDrop: two short notes.
    notify() {
      const ac = audio();
      if (!ac) return;
      const gain = ac.createGain();
      gain.gain.value = 0.22 * master;
      gain.connect(ac.destination);
      const at = ac.currentTime + 0.02;
      voiceNote(ac, gain, 'marimba', midi(84), at);
      voiceNote(ac, gain, 'marimba', midi(91), at + 0.12);
      setTimeout(() => gain.disconnect(), 1500);
    },

    // A phone ringing near this player, as loud as it is close.
    remote(key, tone, volume) {
      const level = Math.max(0, Math.min(1, Number(volume) || 0)) * REMOTE_VOLUME;
      let entry = remote.get(key);
      if (!entry) {
        entry = { handle: null, level };
        remote.set(key, entry);
        withRingtone(tone, () => remote.get(key) === entry, (pattern) => { entry.handle = loopPattern(pattern, entry.level); });
        return;
      }
      entry.level = level;
      const ac = entry.handle && audio();
      if (ac) entry.handle.gain.gain.setTargetAtTime(level, ac.currentTime, 0.12);
    },

    remoteStop(key) {
      const entry = remote.get(key);
      if (!entry) return;
      stopLoop(entry.handle);
      remote.delete(key);
    }
  };
})();
