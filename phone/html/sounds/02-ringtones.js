// The phone's ringtones (Config.Ringtones offers them, by id): one short tune
// each, written for it. The first is the phone's own.
//
// parts: each voice (01-synth.js) and its notes, [MIDI note, start in
// seconds, length for a held voice]. `loop` is how long one pass lasts,
// silence at the end included - which is what makes it sound like a ringtone
// rather than a tune. `level` evens them out: all about as loud as another.

(() => {
  'use strict';

  const every = (note, step, count, from = 0, dur) => Array.from({ length: count }, (_, i) => [note, from + i * step, dur]);
  const chord = (notes, at, dur) => notes.map(note => [note, at, dur]);

  Object.assign(PhoneSoundsKit.RINGTONES, {
    // Rising, a little nocturnal: the phone's signature.
    vanta: {
      level: 0.48, loop: 3,
      parts: [
        { voice: 'keys', notes: [[62, 0], [69, 0.15], [72, 0.3], [76, 0.45], [81, 0.6], [76, 0.9], [77, 1.05], [72, 1.2], [74, 1.5]] },
        { voice: 'glass', level: 0.4, notes: [[93, 0.6], [89, 1.05], [86, 1.5]] },
        { voice: 'bass', level: 0.6, notes: [[38, 0], [43, 0.9], [38, 1.5]] }
      ]
    },
    // Eighties synths on a straight beat.
    neon: {
      level: 0.77, loop: 2.4,
      parts: [
        { voice: 'bass', level: 0.85, notes: [...every(45, 0.25, 4), ...every(41, 0.25, 4, 1)] },
        { voice: 'pad', level: 0.7, notes: [...chord([57, 60, 64], 0, 0.9), ...chord([53, 57, 60], 1, 0.9)] },
        { voice: 'pluck', notes: [[76, 0], [79, 0.5], [76, 0.75], [74, 1], [72, 1.5], [74, 1.75]] },
        { voice: 'kick', notes: every(0, 0.5, 4) },
        { voice: 'hat', level: 0.3, notes: every(0, 0.5, 4, 0.25) }
      ]
    },
    // The beach: marimba and a shaker.
    vespucci: {
      level: 0.72, loop: 2.72,
      parts: [
        { voice: 'marimba', notes: [[67, 0], [71, 0.17], [74, 0.34], [79, 0.51], [74, 0.85], [76, 1.02], [71, 1.19], [67, 1.36], [69, 1.7]] },
        { voice: 'marimba', level: 0.6, notes: [[43, 0], [50, 0.51], [48, 1.02], [50, 1.36]] },
        { voice: 'hat', level: 0.16, notes: every(0, 0.17, 11) }
      ]
    },
    // An electric piano, late, on the hills.
    vinewood: {
      level: 0.42, loop: 3.4,
      parts: [
        { voice: 'keys', notes: [...chord([60, 64, 67, 71], 0), [83, 0.4], [79, 0.6], [76, 0.8], ...chord([57, 64, 67, 72], 1.2), [84, 1.6], [79, 1.8], [81, 2.1]] },
        { voice: 'bass', level: 0.5, notes: [[36, 0], [33, 1.2]] }
      ]
    },
    // Low and slow: a hip-hop loop.
    grove: {
      level: 0.9, loop: 2.8,
      parts: [
        { voice: 'bass', notes: [[36, 0], [36, 0.525], [39, 0.7], [34, 1.4], [34, 1.925], [41, 2.1]] },
        { voice: 'glass', level: 0.5, notes: [[75, 0], [72, 0.35], [70, 0.7], [72, 1.05], [67, 1.4]] },
        { voice: 'kick', notes: [[0, 0], [0, 0.525], [0, 1.4], [0, 1.925]] },
        { voice: 'clap', level: 0.5, notes: [[0, 0.7], [0, 2.1]] },
        { voice: 'hat', level: 0.24, notes: every(0, 0.175, 14) }
      ]
    },
    // An old games console.
    pixel: {
      level: 0.66, loop: 2.2,
      parts: [
        { voice: 'chip', notes: [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3], [79, 0.5], [84, 0.6], [88, 0.7, 0.18], [84, 1], [88, 1.1], [91, 1.2, 0.26]] },
        { voice: 'chip', level: 0.55, notes: [[48, 0, 0.18], [55, 0.3, 0.18], [48, 0.6, 0.18], [55, 1, 0.18], [60, 1.2, 0.24]] }
      ]
    },
    // The desert: a guitar.
    sandy: {
      level: 1.39, loop: 2.6,
      parts: [
        { voice: 'pluck', notes: [[52, 0], [59, 0.18], [64, 0.36], [68, 0.54], [71, 0.72], [68, 0.9], [64, 1.08], [66, 1.26], [59, 1.44], [64, 1.62]] }
      ]
    },
    // Bells from the mountain, far apart.
    chiliad: {
      level: 0.65, loop: 4,
      parts: [{ voice: 'bell', notes: [[74, 0], [81, 0.5], [78, 1], [86, 1.6], [81, 2.1], [74, 2.6]] }]
    },
    // A music box, in three.
    paleto: {
      level: 0.63, loop: 3.1,
      parts: [
        { voice: 'glass', notes: [[79, 0], [76, 0.26], [72, 0.52], [77, 0.78], [74, 1.04], [71, 1.3], [72, 1.56]] },
        { voice: 'glass', level: 0.5, notes: [[60, 0], [55, 0.78], [60, 1.56]] }
      ]
    },
    // A radio call: hard to miss.
    dispatch: {
      level: 0.39, loop: 2,
      parts: [{ voice: 'beep', notes: [[86, 0, 0.13], [81, 0.17, 0.13], [86, 0.34, 0.13], [81, 0.51, 0.13], [89, 0.8, 0.3]] }]
    },
    // Two notes, twice: discreet.
    pulse: {
      level: 0.7, loop: 2.7,
      parts: [{ voice: 'keys', notes: [[69, 0], [76, 0.15], [69, 0.85], [76, 1]] }]
    },
    // The two bells of an old telephone.
    classic: {
      level: 0.72, loop: 3,
      parts: [{ voice: 'ringer', notes: [[0, 0, 0.45], [0, 0.7, 0.45]] }]
    }
  });
})();
