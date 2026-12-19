// Every sound the phone makes: ringtones, the ringback a caller hears, the
// vibration of a phone on silent, the chime of a text. All of it synthesised -
// the resource ships no audio files - so a ringtone is a short melody written
// out below and played on a small voice: a marimba, a bell, a beeper.
//
// Two kinds of ringing. This phone's own, at a fixed level; and the phones of
// players nearby, which the client asks for by key with a volume it keeps
// updating from the distance between the two players.

const PhoneSoundsKit = {};

(() => {
  'use strict';

  let ctx = null;

  function audio() {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        ctx = new Ctor();
      } catch (err) {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  const midi = (note) => 440 * Math.pow(2, (note - 69) / 12);

  // [MIDI note, start in seconds]. `loop` is how long one pass lasts, silence
  // at the end included - which is what makes it sound like a ringtone rather
  // than a tune.
  const RINGTONES = {
    opening: {
      voice: 'marimba',
      loop: 2.6,
      notes: [[72, 0], [76, 0.14], [79, 0.28], [84, 0.42], [79, 0.7], [84, 0.84], [88, 0.98], [91, 1.12]]
    },
    radar: {
      voice: 'beep',
      loop: 1.9,
      notes: [[96, 0], [96, 0.11], [96, 0.22], [91, 0.55], [91, 0.66], [91, 0.77]]
    },
    silk: {
      voice: 'bell',
      loop: 3.2,
      notes: [[88, 0], [83, 0.32], [79, 0.64], [76, 0.96], [79, 1.6], [83, 1.92]]
    }
  };

  // One note on one voice, into `out`, starting at `at` (audio clock).
  function voiceNote(ac, out, voice, freq, at) {
    const env = ac.createGain();
    env.connect(out);

    const partials = voice === 'bell'
      ? [[1, 1], [2.76, 0.28], [5.4, 0.08]]
      : voice === 'marimba'
        ? [[1, 1], [4, 0.14], [10, 0.03]]
        : [[1, 1]];
    const decay = voice === 'bell' ? 1.5 : voice === 'marimba' ? 0.55 : 0.09;
    const type = voice === 'beep' ? 'triangle' : 'sine';

    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(1, at + 0.006);
    if (voice === 'beep') {
      env.gain.setValueAtTime(1, at + decay);
      env.gain.exponentialRampToValueAtTime(0.0001, at + decay + 0.03);
    } else {
      env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    }

    partials.forEach(([ratio, level]) => {
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      const g = ac.createGain();
      g.gain.value = level;
      osc.connect(g);
      g.connect(env);
      osc.start(at);
      osc.stop(at + decay + 0.1);
    });
  }

  // Plays a pattern over and over into its own gain, scheduling a little ahead
  // of the audio clock so the beat never stutters on a slow frame.
  function loopPattern(pattern, volume) {
    const ac = audio();
    if (!ac) return null;

    const gain = ac.createGain();
    gain.gain.value = volume;
    gain.connect(ac.destination);

    const handle = { gain, timer: 0, stopped: false, next: ac.currentTime + 0.05 };
    const tick = () => {
      if (handle.stopped) return;
      while (handle.next < ac.currentTime + 0.6) {
        pattern(ac, gain, handle.next);
        handle.next += pattern.loop;
      }
      handle.timer = setTimeout(tick, 150);
    };
    tick();
    return handle;
  }

  function stopLoop(handle) {
    if (!handle || handle.stopped) return;
    handle.stopped = true;
    clearTimeout(handle.timer);
    const ac = audio();
    if (!ac) return;
    // A quick fade rather than a cut, which clicks.
    handle.gain.gain.cancelScheduledValues(ac.currentTime);
    handle.gain.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    setTimeout(() => handle.gain.disconnect(), 400);
  }

  function ringtonePattern(id) {
    const tone = RINGTONES[id] || RINGTONES.opening;
    const pattern = (ac, out, at) => {
      tone.notes.forEach(([note, offset]) => voiceNote(ac, out, tone.voice, midi(note), at + offset));
    };
    pattern.loop = tone.loop;
    return pattern;
  }

  // French ringback: 440 Hz, a second and a half on, three and a half off.
  function ringbackPattern() {
    const pattern = (ac, out, at) => {
      const osc = ac.createOscillator();
      const env = ac.createGain();
      osc.frequency.value = 440;
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(0.5, at + 0.02);
      env.gain.setValueAtTime(0.5, at + 1.48);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 1.5);
      osc.connect(env);
      env.connect(out);
      osc.start(at);
      osc.stop(at + 1.55);
    };
    pattern.loop = 5;
    return pattern;
  }

  // A phone on silent still buzzes: a low, rough hum in two pulses.
  function vibratePattern() {
    const pattern = (ac, out, at) => {
      [0, 0.55].forEach(offset => {
        const start = at + offset;
        const osc = ac.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 150;
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const env = ac.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.exponentialRampToValueAtTime(0.6, start + 0.03);
        env.gain.setValueAtTime(0.6, start + 0.38);
        env.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
        osc.connect(filter);
        filter.connect(env);
        env.connect(out);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    };
    pattern.loop = 2.2;
    return pattern;
  }

  Object.assign(PhoneSoundsKit, { audio, midi, RINGTONES, voiceNote, loopPattern, stopLoop, ringtonePattern, ringbackPattern, vibratePattern });
})();
