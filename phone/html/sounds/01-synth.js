// Every sound the phone makes: ringtones, the ringback a caller hears, the
// vibration of a phone on silent, the chime of a text. All of it synthesised -
// the resource ships no audio files - so a ringtone is a short tune written
// out in 02-ringtones.js and played on the small voices below. The players'
// own, imported, are in 03-own-ringtones.js.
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

  // The ringtones, filled in by 02-ringtones.js.
  const RINGTONES = {};

  // The voices. A struck one (decay) rings out by itself; a held one lasts as
  // long as its note, or `hold`. partials: [times the pitch, how loud].
  const VOICES = {
    marimba: { partials: [[1, 1], [4, 0.14], [10, 0.03]], decay: 0.55 },
    bell: { partials: [[1, 1], [2.76, 0.28], [5.4, 0.08]], decay: 1.5 },
    glass: { partials: [[1, 1], [3, 0.2], [6.2, 0.08]], decay: 0.95 },
    keys: { partials: [[1, 1], [2, 0.34], [3, 0.12], [7, 0.04]], decay: 1.3 },
    pluck: { type: 'sawtooth', partials: [[1, 0.6]], decay: 0.8, filter: [3400, 420] },
    bass: { type: 'sawtooth', partials: [[1, 0.8], [0.5, 0.5]], decay: 0.42, filter: [620, 130] },
    beep: { type: 'triangle', partials: [[1, 1]], hold: 0.09 },
    chip: { type: 'square', partials: [[1, 0.34]], hold: 0.09 },
    pad: { type: 'sawtooth', partials: [[0.997, 0.22], [1.003, 0.22]], hold: 1, attack: 0.09, filter: [1500, 1100] }
  };

  let noise = null;
  function noiseBuffer(ac) {
    if (!noise) {
      noise = ac.createBuffer(1, Math.round(ac.sampleRate * 0.4), ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return noise;
  }

  // The drums, and the two bells of an old telephone.
  const HITS = {
    kick(ac, env, at) {
      const osc = ac.createOscillator();
      osc.frequency.setValueAtTime(150, at);
      osc.frequency.exponentialRampToValueAtTime(46, at + 0.11);
      osc.connect(env);
      osc.start(at);
      osc.stop(at + 0.3);
      return 0.26;
    },
    hat: (ac, env, at) => hiss(ac, env, at, 'highpass', 7500, 0.05),
    clap: (ac, env, at) => hiss(ac, env, at, 'bandpass', 1500, 0.16),
    ringer(ac, env, at, dur) {
      // Struck twenty times a second for as long as it lasts.
      const beat = ac.createOscillator();
      const depth = ac.createGain();
      const body = ac.createGain();
      beat.type = 'square';
      beat.frequency.value = 20;
      depth.gain.value = 0.32;
      body.gain.value = 0.55;
      beat.connect(depth);
      depth.connect(body.gain);
      body.connect(env);
      [[1180, 0.5], [1480, 0.5], [2960, 0.16], [4100, 0.08]].forEach(([freq, level]) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.frequency.value = freq;
        g.gain.value = level;
        osc.connect(g);
        g.connect(body);
        osc.start(at);
        osc.stop(at + dur + 0.2);
      });
      beat.start(at);
      beat.stop(at + dur + 0.2);
      return dur;
    }
  };

  function hiss(ac, env, at, type, freq, length) {
    const source = ac.createBufferSource();
    const filter = ac.createBiquadFilter();
    source.buffer = noiseBuffer(ac);
    filter.type = type;
    filter.frequency.value = freq;
    source.connect(filter);
    filter.connect(env);
    source.start(at);
    source.stop(at + length + 0.05);
    return length;
  }

  // One note on one voice, into `out`, starting at `at` (audio clock).
  function voiceNote(ac, out, voice, freq, at, dur = 0, level = 1) {
    const env = ac.createGain();
    env.connect(out);
    env.gain.setValueAtTime(0.0001, at);

    if (HITS[voice]) {
      env.gain.exponentialRampToValueAtTime(level, at + 0.004);
      const length = HITS[voice](ac, env, at, dur || 0.4);
      if (voice === 'ringer') env.gain.setValueAtTime(level, at + length);
      env.gain.exponentialRampToValueAtTime(0.0001, at + length + (voice === 'ringer' ? 0.16 : 0));
      return;
    }

    const { type = 'sine', partials, decay, hold, attack = 0.006, filter } = VOICES[voice] || VOICES.marimba;
    const length = decay || dur || hold;
    env.gain.exponentialRampToValueAtTime(level, at + attack);
    if (decay) {
      env.gain.exponentialRampToValueAtTime(0.0001, at + length);
    } else {
      env.gain.setValueAtTime(level, at + Math.max(attack, length));
      env.gain.exponentialRampToValueAtTime(0.0001, at + length + (attack > 0.05 ? 0.25 : 0.03));
    }

    let into = env;
    if (filter) {
      into = ac.createBiquadFilter();
      into.type = 'lowpass';
      into.frequency.setValueAtTime(filter[0], at);
      into.frequency.exponentialRampToValueAtTime(filter[1], at + length);
      into.connect(env);
    }
    partials.forEach(([ratio, loud]) => {
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      const g = ac.createGain();
      g.gain.value = loud;
      osc.connect(g);
      g.connect(into);
      osc.start(at);
      osc.stop(at + length + 0.3);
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
    const tone = RINGTONES[id] || RINGTONES[Object.keys(RINGTONES)[0]];
    const pattern = (ac, out, at) => {
      tone.parts.forEach(({ voice, level = 1, notes }) => {
        notes.forEach(([note, offset, dur]) => voiceNote(ac, out, voice, midi(note), at + offset, dur, level * tone.level));
      });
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
