/* HOLOMORPH-01 · factory sounds: name, one line for the lists, and only the values that differ from the defaults.
   Kin A / Kin B are wishes: with Grid bond at 1 they take the nearest tones of the tuning that is playing. */
/** @type {[string, string, Record<string, number>][]} */
const HOLO_FACTORY = [
  ['Glass Orbit', 'struck glass that keeps turning', {
    depth: 1.5, pull: 0.54, aperture: 0.52, flow: 0.16, bloom: 0.46, weave: 0.1, attack: 0.002, decay: 3.4, sustain: 0.06, release: 2.4,
    strike: 0.6, strikeTime: 0.14, glide: 0.03, drift: 0.26, beat: 0.5, space: 0.4, size: 0.66, tail: 4.6, veil: 0.24, width: 0.72, anchor: 0.42, level: 0.76 }],
  ['Julia Choir', 'voices that open and close like a mouth', {
    depth: 1.9, pull: 0.44, aperture: 0.64, flow: 0.07, air: 0.17, bloom: 0.52, weave: 0.12, unfold: 0.12, attack: 0.3, decay: 3, sustain: 0.85,
    release: 1.8, strike: 0.12, strikeTime: 0.9, glide: 0.09, drift: 0.52, driftRate: 0.11, beat: 0.7, tide: 0.3, space: 0.46, size: 0.8, tail: 5.2, veil: 0.48, width: 0.8, tone: 9500, xAperture: 0.5, level: 0.62 }],
  ['Abyss Flute', 'a flute with a second flute below the floor', {
    depth: 1, pull: 0.28, aperture: 0.3, flow: 0.24, abyss: 0.46, air: 0.3, bloom: 0.16, kinA: 2, kinB: 3, weave: 0.08, attack: 0.045, decay: 1.2,
    sustain: 0.8, release: 0.5, strike: 0.3, strikeTime: 0.09, glide: 0.07, drift: 0.34, driftRate: 0.3, space: 0.34, size: 0.56, tail: 3, veil: 0.5, anchor: 0.45, level: 0.66 }],
  ['Mandel Kalimba', 'small tongues, very deep wood', {
    depth: 2.6, pull: 0.34, aperture: 0.46, flow: 0.09, bloom: 0.3, kinA: 3, kinB: 2, weave: 0.2, attack: 0.001, decay: 1.05, sustain: 0, release: 0.8,
    strike: 0.82, strikeTime: 0.055, glide: 0.02, drift: 0.14, beat: 0.15, space: 0.24, size: 0.38, tail: 1.9, veil: 0.4, anchor: 0.55, level: 1 }],
  ['Undertow', 'bass that pulls a darker bass along', {
    depth: 1.8, pull: 0.5, aperture: 0.3, flow: 0.12, abyss: 0.72, bloom: 0.14, kinA: 2, kinB: 1.5, weave: 0.1, attack: 0.006, decay: 1.5, sustain: 0.62,
    release: 0.4, strike: 0.55, strikeTime: 0.22, glide: 0.06, drift: 0.2, space: 0.1, size: 0.4, tail: 1.6, veil: 0.7, width: 0.4, tone: 5200, anchor: 0.5, level: 0.86 }],
  ['Tritave Lantern', 'light in thirds of a tritave', {
    depth: 1.6, pull: 0.48, aperture: 0.42, flow: 0.13, bloom: 0.6, kinA: 1.6666667, kinB: 3, weave: 0.16, unfold: 0.06, attack: 0.008, decay: 2.8,
    sustain: 0.34, release: 2, strike: 0.44, strikeTime: 0.2, glide: 0.045, drift: 0.3, beat: 0.4, tide: 0.24, space: 0.38, size: 0.7, tail: 4, veil: 0.36, level: 0.8 }],
  ['Moire Strings', 'many bows beating in golden proportions', {
    depth: 2.3, pull: 0.52, aperture: 0.24, flow: 0.19, air: 0.1, bloom: 0.7, kinA: 1.5, kinB: 2, weave: 0.14, attack: 0.11, decay: 2.4, sustain: 0.86,
    release: 0.75, strike: 0.2, strikeTime: 0.3, glide: 0.09, drift: 0.48, driftRate: 0.24, beat: 2.3, tide: 0.18, space: 0.32, size: 0.62, tail: 2.8, veil: 0.42, width: 0.9, tone: 9800, level: 0.62 }],
  ['Ouroboros', 'its echo climbs the tuning and never arrives', {
    depth: 1.7, pull: 0.42, aperture: 0.5, flow: 0.1, bloom: 0.34, kinA: 1.25, kinB: 1.5, weave: 0.12, attack: 0.01, decay: 2.2, sustain: 0.4, release: 1.6,
    strike: 0.4, glide: 0.05, drift: 0.36, space: 0.62, size: 0.9, tail: 9, veil: 0.3, rise: 0.8, width: 0.8, level: 0.72 }],
  ['Fern', 'every branch grows a smaller branch', {
    depth: 2, pull: 0.36, aperture: 0.56, flow: 0.15, bloom: 0.84, kinA: 1.5, kinB: 1.25, weave: 0.1, unfold: 0.24, attack: 0.006, decay: 2.2, sustain: 0.42,
    release: 1.9, strike: 0.5, strikeTime: 0.16, glide: 0.04, drift: 0.24, beat: 0.3, tide: 0.16, space: 0.42, size: 0.72, tail: 4.4, veil: 0.3, width: 0.86, level: 0.74 }],
  ['Seventh Sun', 'warm septimal light', {
    depth: 2, pull: 0.44, aperture: 0.34, flow: 0.08, abyss: 0.16, bloom: 0.62, kinA: 1.75, kinB: 1.5, weave: 0.2, attack: 0.06, decay: 3, sustain: 0.72,
    release: 1.6, strike: 0.26, strikeTime: 0.6, glide: 0.08, drift: 0.38, beat: 0.45, tide: 0.26, space: 0.4, size: 0.7, tail: 4.2, veil: 0.46, tone: 8200, level: 0.7 }],
  ['Silk Reed', 'one reed, folded three times', {
    depth: 3, pull: 0.38, aperture: 0.7, flow: 0.28, air: 0.14, bloom: 0, weave: 0.3, kinA: 2, attack: 0.03, decay: 0.9, sustain: 0.82, release: 0.28,
    strike: 0.3, strikeTime: 0.12, glide: 0.075, drift: 0.44, driftRate: 0.42, space: 0.22, size: 0.46, tail: 1.9, veil: 0.44, width: 0.5, xPull: 0.6, level: 0.7 }],
  ['Nacre', 'colours change with the angle', {
    depth: 1.5, pull: 0.5, aperture: 0.8, flow: 0.34, bloom: 0.56, kinA: 2, kinB: 3, weave: 0.12, attack: 0.02, decay: 2.8, sustain: 0.6, release: 2, strike: 0.3,
    strikeTime: 0.4, glide: 0.05, drift: 0.6, driftRate: 0.22, beat: 0.9, tide: 0.72, space: 0.44, size: 0.76, tail: 4.8, veil: 0.2, width: 1, level: 0.72 }],
  ['Quasar Pluck', 'four folds collapse into a pure tone', {
    depth: 4, pull: 0.3, aperture: 0.44, flow: 0.2, bloom: 0.2, kinA: 1.5, kinB: 2, weave: 0.24, attack: 0.001, decay: 0.75, sustain: 0.05, release: 0.5,
    strike: 1, strikeTime: 0.16, glide: 0.03, drift: 0.22, space: 0.26, size: 0.5, tail: 2.2, veil: 0.34, xPull: 0.7, anchor: 0.46, level: 1 }],
  ['Hyperbolic Organ', 'pipes on the edge of the disk', {
    depth: 1.2, pull: 0.42, aperture: 0.26, flow: 0.05, abyss: 0.28, bloom: 0.58, kinA: 2, kinB: 3, weave: 0.05, attack: 0.018, decay: 1, sustain: 1, release: 0.22,
    strike: 0.16, strikeTime: 0.06, glide: 0.03, drift: 0.12, beat: 0.5, tide: 0.06, space: 0.3, size: 0.9, tail: 3.6, veil: 0.5, width: 0.6, level: 0.5 }],
  ['Event Horizon', 'a drone whose room sinks without end', {
    depth: 2.8, pull: 0.5, aperture: 0.4, flow: 0.035, abyss: 0.62, air: 0.1, bloom: 0.5, kinA: 1.5, kinB: 1.3333333, weave: 0.3, unfold: 0.4, attack: 0.7, decay: 5,
    sustain: 0.86, release: 4, strike: 0.1, strikeTime: 2, glide: 0.25, drift: 0.66, driftRate: 0.06, beat: 0.6, tide: 0.5, space: 0.6, size: 1, tail: 12, veil: 0.56, rise: -0.7, width: 1, tone: 7000, level: 0.62 }],
  ['Eleventh Petal', 'an undecimal flower opening', {
    depth: 1.8, pull: 0.4, aperture: 0.6, flow: 0.12, bloom: 0.66, kinA: 1.375, kinB: 1.8333333, weave: 0.18, unfold: 0.1, attack: 0.014, decay: 2.6, sustain: 0.44,
    release: 1.7, strike: 0.42, strikeTime: 0.26, glide: 0.05, drift: 0.34, beat: 0.35, tide: 0.3, space: 0.4, size: 0.68, tail: 4, veil: 0.34, width: 0.78, level: 0.68 }]
];
