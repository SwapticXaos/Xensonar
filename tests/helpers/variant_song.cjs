'use strict';
// A song with changed returns: A, B, A two semitones up, C, B with the same sound over other chords
// (5 × 8 bars, 120 BPM, 80 s).
const { song, SR } = require('./meter_synth.cjs');

const VOICES = {
  A: { root: 55, chord: [1, 1.25, 1.5], chordHz: 220, hats: true, lead: 440 },
  B: { root: 73.4, chord: [1, 1.2, 1.5, 1.8], chordHz: 293.7, hats: false, lead: 660 },
  C: { root: 41.2, chord: [1, 1.335], chordHz: 164.8, hats: true, lead: 0 },
};
// Semitones per bar, repeated.
const A = [0, -4, 3, -2],
  B = [0, 5, -2, 3],
  OTHER = [1, -1, 4, 2];
const PARTS = [
  ['A', A],
  ['B', B],
  ['A', A.map((x) => x + 2)],
  ['C', [0, 0, 0, 0]],
  ['B', OTHER],
];

function variantSong() {
  const sections = PARTS.flatMap(([voice, chords], i) =>
    Array.from({ length: 8 }, (_, bar) => {
      const v = VOICES[voice],
        f = 2 ** (chords[bar % 4] / 12);
      return { bars: 1, ...v, root: v.root * f, chordHz: v.chordHz * f, lead: v.lead * f, seed: 100 + i * 10 + bar };
    }),
  );
  return song({ bpm: 120, S: 4, sections }).samples;
}
module.exports = { variantSong, SR };
