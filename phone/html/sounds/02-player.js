const PhoneSounds = (() => {
  'use strict';

  const { audio, midi, RINGTONES, voiceNote, loopPattern, stopLoop, ringtonePattern, ringbackPattern, vibratePattern } = PhoneSoundsKit;
  const OWN_VOLUME = 0.32;
  const REMOTE_VOLUME = 0.38;

  let own = null;        // { kind, tone, handle }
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

  return {
    ids: Object.keys(RINGTONES),

    // 0 to 1. A ring already sounding takes the new level at once.
    setVolume(value) {
      master = Math.max(0, Math.min(1, Number(value)));
      if (!Number.isFinite(master)) master = 1;
      // Only when something is sounding: no audio context made just for this.
      const ac = own && audio();
      if (ac) {
        const base = { ring: OWN_VOLUME, vibrate: 0.22, ringback: 0.12 }[own.kind] || OWN_VOLUME;
        own.handle.gain.gain.setTargetAtTime(base * master, ac.currentTime, 0.05);
      }
    },

    // This phone ringing.
    ring(tone) {
      const id = RINGTONES[tone] ? tone : 'opening';
      playOwn('ring', id, ringtonePattern(id), OWN_VOLUME * master);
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
      const ac = audio();
      if (!ac) return;
      stopOwn();
      const gain = ac.createGain();
      gain.gain.value = OWN_VOLUME * master;
      gain.connect(ac.destination);
      const pattern = ringtonePattern(tone);
      pattern(ac, gain, ac.currentTime + 0.05);
      setTimeout(() => gain.disconnect(), (pattern.loop + 2) * 1000);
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
        const handle = loopPattern(ringtonePattern(tone), level);
        if (!handle) return;
        entry = { handle };
        remote.set(key, entry);
        return;
      }
      const ac = audio();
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
