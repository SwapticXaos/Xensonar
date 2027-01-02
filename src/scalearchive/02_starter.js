/* SCALE-ARCHIVE-01 · scales that are there without a download. They are calculated from their published definitions, nothing is
   copied from an archive. tests/scale_archive.test.cjs checks the landmarks. */
const starterCents = (/** @type {number} */ c) => c.toFixed(5);
const gcdOf = (/** @type {number} */ a, /** @type {number} */ b) => { while (b) [a, b] = [b, a % b]; return a; };
/** [numerator, denominator] moved into one octave (or another period) above 1/1. @returns {[number, number]} */
function foldRatio(/** @type {number} */ a, /** @type {number} */ b, period = 2) {
  while (a >= b * period) b *= period;
  while (a < b) a *= period;
  const g = gcdOf(a, b);
  return [a / g, b / g];
}
/** Ratios in any order → ascending pitches with the period at the end. */
function ratioScale(/** @type {[number, number][]} */ ratios, period = '2/1') {
  const seen = new Map(ratios.filter(([a, b]) => a !== b).map(([a, b]) => [a + '/' + b, a / b]));
  return [...[...seen].sort((x, y) => x[1] - y[1]).map(([text]) => text), period].join(' ');
}
const typedRatios = (/** @type {string} */ text) => text + ' 2/1';
const equalScale = (/** @type {number} */ n, period = 1200) => Array.from({ length: n }, (_, i) => starterCents(period * (i + 1) / n)).join(' ');
/** Steps of an equal division: "3 3 4" of 10. */
function stepScale(/** @type {string} */ steps, period = 1200) {
  const list = steps.split(' ').map(Number), total = list.reduce((a, b) => a + b, 0);
  let sum = 0;
  return list.map((s) => starterCents(period * (sum += s) / total)).join(' ');
}
/** A chain of one interval: `down` times below 1/1, the rest above. */
function chainScale(/** @type {number} */ generator, /** @type {number} */ tones, down = 0) {
  const list = Array.from({ length: tones }, (_, i) => (((i - down) * generator) % 1200 + 1200) % 1200).filter((c) => c > 1e-9).sort((a, b) => a - b);
  return [...list.map(starterCents), '2/1'].join(' ');
}
const pureFifth = 1200 * Math.log2(3 / 2), syntonic = 1200 * Math.log2(81 / 80), pythagorean = 12 * pureFifth - 8400;
/** Twelve tones from the sizes of the fifths C-G, G-D, … B-F#, F#-C#, … A#-F: how much each is narrowed, in cents. The last fifth closes the circle. */
function wellTempered(/** @type {number[]} */ narrowed) {
  const list = [];
  let pitch = 0;
  for (let i = 0; i < 11; i++) { pitch = (pitch + pureFifth - (narrowed[i] ?? 0)) % 1200; list.push(pitch); }
  return [...list.sort((a, b) => a - b).map(starterCents), '2/1'].join(' ');
}
const q4 = pythagorean / 4, q5 = pythagorean / 5, q6 = pythagorean / 6, s4 = syntonic / 4;
/** All products of `take` different factors, with the lowest as 1/1. */
function combinationScale(/** @type {number[]} */ factors, /** @type {number} */ take) {
  /** @type {number[]} */
  let products = [];
  const walk = (/** @type {number} */ from, /** @type {number} */ left, /** @type {number} */ product) => {
    if (!left) products.push(product);
    else for (let i = from; i <= factors.length - left; i++) walk(i + 1, left - 1, product * factors[i]);
  };
  walk(0, take, 1);
  const root = Math.min(...products);
  return ratioScale(products.map((p) => foldRatio(p, root)));
}
const diamondScale = (/** @type {number[]} */ odd) => ratioScale(odd.flatMap((a) => odd.map((b) => foldRatio(a, b))));
const harmonicScale = (/** @type {number} */ n) => ratioScale(Array.from({ length: n }, (_, i) => foldRatio(n + i, n)));
const subharmonicScale = (/** @type {number} */ n) => ratioScale(Array.from({ length: n }, (_, i) => foldRatio(2 * n, 2 * n - i)));

/** @type {[string, string, string][]} */
const STARTER = [
  // equal divisions
  ...[5, 7, 9, 10, 13, 14, 15, 16, 18, 20, 21, 23, 26, 27, 29, 34, 36, 41, 43, 46, 50, 55, 58, 72].map((n) => /** @type {[string, string, string]} */ ([n + ' equal', n + ' equal divisions of the octave', equalScale(n)])),
  ['Carlos Alpha', 'Wendy Carlos: nine equal steps to the fifth, no octave', equalScale(9, pureFifth)],
  ['Carlos Beta', 'Wendy Carlos: eleven equal steps to the fifth, no octave', equalScale(11, pureFifth)],
  ['Carlos Gamma', 'Wendy Carlos: twenty equal steps to the fifth, no octave', equalScale(20, pureFifth)],
  // history
  ['Pythagorean 12', 'Chain of pure fifths, E flat to G sharp', ratioScale(Array.from({ length: 12 }, (_, i) => (i < 3 ? foldRatio(2 ** (3 - i), 3 ** (3 - i)) : foldRatio(3 ** (i - 3), 2 ** (i - 3)))))],
  ['Pythagorean 17', 'Chain of 17 pure fifths, as in the system of Safi al-Din', ratioScale(Array.from({ length: 17 }, (_, i) => (i < 12 ? foldRatio(2 ** (12 - i), 3 ** (12 - i)) : foldRatio(3 ** (i - 12), 2 ** (i - 12)))))],
  ['Meantone 1/4 comma', 'Pure major thirds, E flat to G sharp (Aaron, 1523)', chainScale(pureFifth - s4, 12, 3)],
  ['Meantone 1/3 comma', 'Pure minor thirds, E flat to G sharp (Salinas, 1577)', chainScale(pureFifth - syntonic / 3, 12, 3)],
  ['Meantone 2/7 comma', 'Zarlino, 1558', chainScale(pureFifth - syntonic * 2 / 7, 12, 3)],
  ['Meantone 1/6 comma', 'Close to 55 equal, E flat to G sharp', chainScale(pureFifth - syntonic / 6, 12, 3)],
  ['Golden meantone', 'Whole and half tone in the golden ratio (Kornerup), 19 tones', chainScale(1200 * (8 - 1.618033988749895) / 11, 19, 6)],
  ['Werckmeister III', 'Four fifths narrowed by 1/4 Pythagorean comma (1691)', wellTempered([q4, q4, q4, 0, 0, q4])],
  ['Kirnberger III', 'Pure third C-E, four fifths of 1/4 comma (1779)', wellTempered([s4, s4, s4, s4, 0, 0, pythagorean - syntonic])],
  ['Vallotti', 'Six fifths F to B narrowed by 1/6 Pythagorean comma', wellTempered([q6, q6, q6, q6, q6])],
  ['Young II', 'Six fifths C to F sharp narrowed by 1/6 Pythagorean comma (1799)', wellTempered([q6, q6, q6, q6, q6, q6])],
  ['Kellner Bach', 'Five fifths narrowed by 1/5 Pythagorean comma (1977)', wellTempered([q5, q5, q5, q5, 0, q5])],
  // Greek and other tetrachords
  ['Archytas enharmonic', 'Two tetrachords 28/27 · 36/35 · 5/4', typedRatios('28/27 16/15 4/3 3/2 14/9 8/5')],
  ['Archytas chromatic', 'Two tetrachords 28/27 · 243/224 · 32/27', typedRatios('28/27 9/8 4/3 3/2 14/9 27/16')],
  ['Archytas diatonic', 'Two tetrachords 28/27 · 8/7 · 9/8', typedRatios('28/27 32/27 4/3 3/2 14/9 16/9')],
  ['Didymus chromatic', 'Two tetrachords 16/15 · 25/24 · 6/5', typedRatios('16/15 10/9 4/3 3/2 8/5 5/3')],
  ['Ptolemy soft diatonic', 'Two tetrachords 21/20 · 10/9 · 8/7', typedRatios('21/20 7/6 4/3 3/2 63/40 7/4')],
  ['Ptolemy equable diatonic', 'Two tetrachords 12/11 · 11/10 · 10/9', typedRatios('12/11 6/5 4/3 3/2 18/11 9/5')],
  ['Ptolemy intense diatonic', 'The pure major scale', typedRatios('9/8 5/4 4/3 3/2 5/3 15/8')],
  ['Shruti 22', 'The 22 shrutis in their common 5-limit reading', typedRatios('256/243 16/15 10/9 9/8 32/27 6/5 5/4 81/64 4/3 27/20 45/32 729/512 3/2 128/81 8/5 5/3 27/16 16/9 9/5 15/8 243/128')],
  // just intonation
  ['Just 12', 'Twelve tones of thirds and fifths, 5-limit', typedRatios('16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8')],
  ['Harmonics 8-16', 'Eight tones of the harmonic series', harmonicScale(8)],
  ['Harmonics 16-32', 'Sixteen tones of the harmonic series', harmonicScale(16)],
  ['Subharmonics 16-8', 'Eight tones of the undertone series', subharmonicScale(8)],
  ['Carlos Harmonic', 'Wendy Carlos: twelve tones of the harmonic series', typedRatios('17/16 9/8 19/16 5/4 21/16 11/8 3/2 13/8 27/16 7/4 15/8')],
  ['Well-Tuned Piano', 'La Monte Young: twelve tones of 3 and 7', typedRatios('567/512 9/8 147/128 21/16 1323/1024 189/128 3/2 49/32 7/4 441/256 63/32')],
  ['Partch 43', 'Harry Partch: 43 tones, 11-limit', typedRatios('81/80 33/32 21/20 16/15 12/11 11/10 10/9 9/8 8/7 7/6 32/27 6/5 11/9 5/4 14/11 9/7 21/16 4/3 27/20 11/8 7/5 10/7 16/11 40/27 3/2 32/21 14/9 11/7 8/5 18/11 5/3 27/16 12/7 7/4 16/9 9/5 20/11 11/6 15/8 40/21 64/33 160/81')],
  ['Diamond 7', 'Tonality diamond of 1 3 5 7', diamondScale([1, 3, 5, 7])],
  ['Diamond 11', 'Tonality diamond of 1 3 5 7 9 11 (Partch)', diamondScale([1, 3, 5, 7, 9, 11])],
  ['Hexany 1 3 5 7', 'Erv Wilson: products of two out of four', combinationScale([1, 3, 5, 7], 2)],
  ['Dekany 1 3 5 7 11', 'Erv Wilson: products of two out of five', combinationScale([1, 3, 5, 7, 11], 2)],
  ['Eikosany 1 3 5 7 9 11', 'Erv Wilson: products of three out of six', combinationScale([1, 3, 5, 7, 9, 11], 3)],
  // moments of symmetry
  ['Mohajira', 'Seven tones with neutral thirds, in 24 equal', stepScale('3 4 3 4 3 4 3')],
  ['Mavila 7', 'Diatonic turned inside out, in 16 equal', stepScale('2 2 2 3 2 2 3')],
  ['Blackwood 10', 'Five fifths close the circle, in 15 equal', stepScale('2 1 2 1 2 1 2 1 2 1')],
  ['Pajara 10', 'Symmetrical decatonic, in 22 equal', stepScale('2 2 3 2 2 2 2 3 2 2')],
  ['Porcupine 7', 'Three equal steps to the fourth, in 22 equal', stepScale('3 3 3 4 3 3 3')],
  ['Orwell 9', 'Chain of nine subminor thirds, in 31 equal', chainScale(1200 * 7 / 31, 9)],
  ['Slendric 11', 'Chain of eleven 8/7, three to the fifth', chainScale(pureFifth / 3, 11)],
  ['Blackjack 21', 'Chain of 21 secors, in 72 equal', chainScale(1200 * 7 / 72, 21)],
  // tritave
  ['Bohlen-Pierce just', 'Thirteen tones of 3, 5 and 7 in the tritave', '27/25 25/21 9/7 7/5 75/49 5/3 9/5 49/25 15/7 7/3 63/25 25/9 3/1'],
  ['Bohlen-Pierce Lambda', 'Nine tones in the tritave', '25/21 9/7 7/5 5/3 9/5 15/7 7/3 25/9 3/1']
];
const starterRows = () => STARTER.map(([name, description, pitches]) => ({ name, description, pitches }));
