// The players' own ringtones (server/requests/25-ringtones.lua): the format
// they travel and are kept in, and the ones this page has fetched - this
// phone's, and those ringing around.
//
// One channel at 22,050 samples a second, four bits each (IMA ADPCM), after a
// 12-byte header: "VR", version, 0, the sample count, the first sample, two
// bytes free. Twenty seconds take 220 KB, where the browser could only record
// to a lighter format by playing the sound through.

(() => {
  'use strict';

  const RATE = 22050;
  const HEAD = 12;
  const STEPS = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66, 73, 80, 88, 97, 107, 118, 130, 143,
    157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878,
    2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818,
    18500, 20350, 22385, 24623, 27086, 29794, 32767];
  const TURN = [-1, -1, -1, -1, 2, 4, 6, 8];
  const bound = (value, low, high) => Math.max(low, Math.min(high, value));

  // The four bits of one sample: where they leave the predictor and the step.
  function advance(state, code) {
    const step = STEPS[state.index];
    let diff = step >> 3;
    if (code & 4) diff += step;
    if (code & 2) diff += step >> 1;
    if (code & 1) diff += step >> 2;
    state.value = bound(state.value + (code & 8 ? -diff : diff), -32768, 32767);
    state.index = bound(state.index + TURN[code & 7], 0, 88);
  }

  function encode(samples) {
    const bytes = new Uint8Array(HEAD + Math.ceil(samples.length / 2));
    const view = new DataView(bytes.buffer);
    const state = { value: Math.round(bound(samples[0] || 0, -1, 1) * 32767), index: 0 };
    bytes.set([0x56, 0x52, 1, 0]);
    view.setUint32(4, samples.length, true);
    view.setInt16(8, state.value, true);
    for (let i = 0; i < samples.length; i++) {
      const step = STEPS[state.index];
      let diff = Math.round(bound(samples[i], -1, 1) * 32767) - state.value;
      let code = 0;
      if (diff < 0) { code = 8; diff = -diff; }
      if (diff >= step) { code |= 4; diff -= step; }
      if (diff >= step >> 1) { code |= 2; diff -= step >> 1; }
      if (diff >= step >> 2) code |= 1;
      advance(state, code);
      bytes[HEAD + (i >> 1)] |= i & 1 ? code << 4 : code;
    }
    return bytes;
  }

  // Never trusts what it is given: it may come from another player's page.
  function decode(bytes) {
    if (bytes.length <= HEAD || bytes[0] !== 0x56 || bytes[1] !== 0x52 || bytes[2] !== 1) return null;
    const view = new DataView(bytes.buffer, bytes.byteOffset);
    const count = Math.min(view.getUint32(4, true), (bytes.length - HEAD) * 2);
    if (count < RATE / 10) return null;
    const samples = new Float32Array(count);
    const state = { value: view.getInt16(8, true), index: 0 };
    for (let i = 0; i < count; i++) {
      const pair = bytes[HEAD + (i >> 1)];
      advance(state, i & 1 ? pair >> 4 : pair & 15);
      samples[i] = state.value / 32768;
    }
    return samples;
  }

  function toBase64(bytes) {
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  }

  function fromBase64(text) {
    const raw = atob(text);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return bytes;
  }

  // How much to turn a sound up or down so that it is about as loud as the
  // phone's own: a quiet one is raised, one made to deafen brought down.
  function levelOf(samples) {
    let sum = 0;
    let peak = 0;
    for (let i = 0; i < samples.length; i++) {
      sum += samples[i] * samples[i];
      peak = Math.max(peak, Math.abs(samples[i]));
    }
    const rms = Math.sqrt(sum / samples.length);
    return rms > 0.0005 ? Math.min(0.17 / rms, 1 / peak, 4) : 0;
  }

  // A pattern for loopPattern (01-synth.js): the whole sound, then a breath.
  function patternOf(samples) {
    const level = levelOf(samples);
    let buffer = null;
    const pattern = (ac, out, at) => {
      if (!buffer) {
        buffer = ac.createBuffer(1, samples.length, RATE);
        buffer.copyToChannel(samples, 0);
      }
      const source = ac.createBufferSource();
      const env = ac.createGain();
      const end = at + samples.length / RATE;
      source.buffer = buffer;
      // Cut out of a longer sound: in and out softly.
      env.gain.setValueAtTime(0.0001, at);
      env.gain.exponentialRampToValueAtTime(level || 0.0001, at + 0.03);
      env.gain.setValueAtTime(level || 0.0001, Math.max(at + 0.03, end - 0.35));
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      source.connect(env);
      env.connect(out);
      source.start(at);
    };
    pattern.loop = samples.length / RATE + 0.35;
    return pattern;
  }

  const KEPT = 8;
  const known = new Map();   // code -> pattern, or the promise of one

  const isOwn = (id) => typeof id === 'string' && id.startsWith('own_');

  // Resolves with the pattern, or null when it is gone or unreadable.
  function load(code) {
    if (known.has(code)) return Promise.resolve(known.get(code));
    const asked = nuiRequest('ringtones:data', { code }, { quiet: true })
      .then(res => {
        const samples = res.ok && res.data && res.data.data ? decode(fromBase64(res.data.data)) : null;
        return samples && patternOf(samples);
      })
      .catch(() => null)
      .then(pattern => {
        // Not kept when it failed: asked again next time.
        if (pattern) known.set(code, pattern);
        else known.delete(code);
        return pattern;
      });
    known.set(code, asked);
    if (known.size > KEPT) known.delete(known.keys().next().value);
    return asked;
  }

  const ready = (code) => { const pattern = known.get(code); return typeof pattern === 'function' ? pattern : null; };
  const keep = (code, samples) => known.set(code, patternOf(samples));

  Object.assign(PhoneSoundsKit, { ownRingtones: { RATE, isOwn, load, ready, keep, encode, decode, toBase64, fromBase64, patternOf } });
})();
