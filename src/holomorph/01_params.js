/* HOLOMORPH-01 · parameters of the Holomorph synthesizer (one table for the audio kernel, the workshop and saved sounds).
   index, key, label, min, max, default, curve (lin | exp | cube = fine around zero), unit, group, help */
/** @type {Xen.HolomorphParam[]} */
const HOLO_PARAMS = [
  [0, 'depth', 'Depth', 0, 4, 2.2, 'lin', '', 'orbit', 'How many times the circle is folded into itself. Every step adds a finer copy of the same structure.'],
  [1, 'pull', 'Pull', 0, 1, 0.42, 'lin', '', 'orbit', 'How close the poles sit to the circle: round and flute-like at 0, brilliant at 1.'],
  [2, 'aperture', 'Aperture', 0, 1, 0.38, 'lin', '', 'orbit', 'Angle between the attracting and the repelling pole. Moves the sound like a vowel.'],
  [3, 'flow', 'Flow', 0.005, 12, 0.11, 'exp', 'Hz', 'orbit', 'How fast the poles travel around the circle.'],
  [4, 'abyss', 'Abyss', 0, 1, 0, 'lin', '', 'orbit', 'Opens undertones below the played pitch. In a tritave tuning they fall by 3, otherwise by 2.'],
  [5, 'air', 'Air', 0, 1, 0.04, 'lin', '', 'orbit', 'Breath inside the orbit. It clings to the partials instead of lying on top of them.'],
  [6, 'kinA', 'Kin A', 1.02, 4, 1.5, 'exp', '×', 'kin', 'First interval of the family tree.'],
  [7, 'kinB', 'Kin B', 1.02, 4, 2, 'exp', '×', 'kin', 'Second interval of the family tree.'],
  [8, 'bind', 'Grid bond', 0, 1, 1, 'lin', '', 'kin', 'At 1 every relative sits exactly on a tone of the Live Room grid, at 0 on the free ratio.'],
  [9, 'bloom', 'Bloom', 0, 1, 0.36, 'lin', '', 'kin', 'Loudness of the relatives: children first, then grandchildren.'],
  [10, 'weave', 'Weave', 0, 1, 0.15, 'lin', '', 'kin', 'Parents move the poles of their children. Creates the combination tones of the tuning.'],
  [11, 'unfold', 'Unfold', 0, 3, 0.08, 'cube', 's', 'kin', 'Each generation appears later than the one before.'],
  [12, 'attack', 'Attack', 0.001, 5, 0.012, 'exp', 's', 'env', ''],
  [13, 'decay', 'Decay', 0.03, 12, 1.6, 'exp', 's', 'env', 'Relatives fade faster than the root.'],
  [14, 'sustain', 'Sustain', 0, 1, 0.55, 'lin', '', 'env', ''],
  [15, 'release', 'Release', 0.03, 12, 1.1, 'exp', 's', 'env', ''],
  [16, 'strike', 'Strike', 0, 1, 0.35, 'lin', '', 'env', 'The onset pulls the poles outwards: a strike that belongs to the tone.'],
  [17, 'strikeTime', 'Strike time', 0.01, 3, 0.18, 'exp', 's', 'env', ''],
  [18, 'glide', 'Glide', 0, 1.5, 0.045, 'cube', 's', 'touch', 'Time of a step from one grid tone to the next. The glide always lands exactly on the target.'],
  [19, 'drift', 'Drift', 0, 1, 0.3, 'lin', '', 'motion', 'Depth of the self-similar motion: slow waves carry faster, smaller copies of themselves.'],
  [20, 'driftRate', 'Drift speed', 0.01, 8, 0.13, 'exp', 'Hz', 'motion', ''],
  [21, 'beat', 'Beating', 0, 9, 0.35, 'cube', 'Hz', 'motion', 'Offsets the relatives by a few hertz in golden proportions.'],
  [22, 'tide', 'Tide', 0, 1, 0.1, 'lin', '', 'motion', 'The generations swell against each other.'],
  [23, 'space', 'Space', 0, 1, 0.3, 'lin', '', 'space', ''],
  [24, 'size', 'Size', 0.15, 1, 0.6, 'lin', '', 'space', ''],
  [25, 'tail', 'Tail', 0.2, 20, 3.2, 'exp', 's', 'space', ''],
  [26, 'veil', 'Veil', 0, 1, 0.4, 'lin', '', 'space', 'Darkens the space with every pass.'],
  [27, 'rise', 'Rise / fall', -1, 1, 0, 'lin', '', 'space', 'The space climbs or sinks by Kin A on every pass, always along the tuning.'],
  [28, 'width', 'Width', 0, 1, 0.6, 'lin', '', 'space', 'Left and right hear the same orbit from two angles.'],
  [29, 'tone', 'Tone', 200, 20000, 15000, 'exp', 'Hz', 'out', ''],
  [30, 'level', 'Level', 0, 1, 0.7, 'lin', '', 'out', ''],
  [31, 'macro', 'X position', 0, 1, 0, 'lin', '', 'hidden', ''],
  [32, 'xPull', 'X → Pull', -1, 1, 0.45, 'lin', '', 'touch', 'The pointer position (timbre gradient of the Live Room) moves Pull.'],
  [33, 'xBloom', 'X → Bloom', -1, 1, 0.3, 'lin', '', 'touch', 'The pointer position moves Bloom.'],
  [34, 'xAperture', 'X → Aperture', -1, 1, 0.2, 'lin', '', 'touch', 'The pointer position moves Aperture.'],
  [35, 'landing', 'Landing', 0, 1, 1, 'lin', '', 'touch', 'Mouse glissando without Snap: free while you move, settles exactly on the nearest grid tone when you rest. 0 = stays free.'],
  [36, 'anchor', 'Anchor', 0, 1, 0.3, 'lin', '', 'orbit', 'Keeps the bare played tone inside the sound, so that the melody stays clear however deep the orbit goes.']
];
const HOLO_COUNT = HOLO_PARAMS.length;
/** @type {Record<string, Xen.HolomorphParam>} */
const HOLO_BY_KEY = Object.fromEntries(HOLO_PARAMS.map((p) => [p[1], p]));
const HOLO_RANGES = Object.freeze({
  lo: HOLO_PARAMS.map((p) => p[3]),
  hi: HOLO_PARAMS.map((p) => p[4]),
  def: HOLO_PARAMS.map((p) => p[5])
});
const HOLO_GROUPS = [
  ['orbit', 'ORBIT', 'The tone is a point on a circle. Poles bend its path, again and again, without ever losing the pitch.'],
  ['kin', 'KIN', 'A family tree of tones grown from two intervals of your tuning.'],
  ['env', 'ENVELOPE', ''],
  ['motion', 'MOTION', 'The same wave at four scales.'],
  ['space', 'SPACE', ''],
  ['touch', 'TOUCH', 'Mouse, keyboard and pointer.'],
  ['out', 'OUT', '']
];
const holoClamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.max(lo, Math.min(hi, v));
/** Value → knob position 0…1. */
function holoToUnit(/** @type {Xen.HolomorphParam} */ p, /** @type {number} */ value) {
  const lo = p[3], hi = p[4], v = holoClamp(value, lo, hi);
  if (p[6] === 'exp') return Math.log(v / lo) / Math.log(hi / lo);
  if (p[6] === 'cube') return Math.cbrt((v - lo) / (hi - lo));
  return (v - lo) / (hi - lo);
}
/** Knob position 0…1 → value. */
function holoFromUnit(/** @type {Xen.HolomorphParam} */ p, /** @type {number} */ unit) {
  const lo = p[3], hi = p[4], t = holoClamp(unit, 0, 1);
  if (p[6] === 'exp') return lo * Math.pow(hi / lo, t);
  if (p[6] === 'cube') return lo + (hi - lo) * t * t * t;
  return lo + (hi - lo) * t;
}
function holoFormat(/** @type {Xen.HolomorphParam} */ p, /** @type {number} */ v) {
  const a = Math.abs(v), text = a >= 1000 ? v.toFixed(0) : a >= 100 ? v.toFixed(1) : a >= 10 ? v.toFixed(2) : v.toFixed(3);
  return p[7] ? text + ' ' + p[7] : text;
}
/** A complete, safe list of numbers from whatever was stored. */
function holoParams(/** @type {any} */ input) {
  const out = HOLO_RANGES.def.slice();
  for (const p of HOLO_PARAMS) {
    const raw = Array.isArray(input) ? input[p[0]] : input?.[p[1]];
    const v = raw === null || raw === undefined || raw === '' ? NaN : Number(raw);
    if (Number.isFinite(v)) out[p[0]] = holoClamp(v, p[3], p[4]);
  }
  out[31] = 0;
  return out;
}
