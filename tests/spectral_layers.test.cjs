// SPECTRAL-LAYERS-01: Pure logic + real STFT audio roundtrip tests for Non-Destructive Spectral Layers.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Load real Spectral Paint DSP core + Spectral Layers engine into this realm
require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-core-w01.js'), 'utf8'))();
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-layers-w01.js'), 'utf8'))();

const P = globalThis.__XenSpectralPaintCore;
const L = globalThis.__XenSpectralLayers;
const SR = 48000;

const sine = (n, hz, amp = 0.5, phase = 0) => {
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = amp * Math.sin((2 * Math.PI * hz * i) / SR + phase);
  return x;
};
const add = (...xs) => {
  const o = new Float32Array(xs[0].length);
  for (const x of xs) for (let i = 0; i < o.length; i++) o[i] += x[i];
  return o;
};
const tone = (x, hz, from, to) => {
  let r = 0, im = 0, w = 0;
  for (let i = from; i < to; i++) {
    const h = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - from)) / (to - from));
    r += x[i] * h * Math.cos((2 * Math.PI * hz * i) / SR);
    im -= x[i] * h * Math.sin((2 * Math.PI * hz * i) / SR);
    w += h;
  }
  return { mag: (2 * Math.hypot(r, im)) / w };
};
const db = (v) => 20 * Math.log10(Math.max(1e-12, v));
const fill = (field, frames, fn) => {
  for (let m = 0; m < frames; m++) for (let r = 0; r < P.ROWS; r++) field[m * P.ROWS + r] = fn(m, r);
};
const rowOf = (hz) => P.hzToU(hz, SR) * (P.ROWS - 1);

test('fast-path: single visible layer at opacity 1 returns exact field object reference (0-copy)', () => {
  const ly = L.createLayer({ id: 'ly_1', name: 'Layer 1', frames: 20, C: 2 });
  const comp = L.compositeLayers([ly], 20, 2, P.FIELD_DEFAULTS);
  assert.equal(comp, ly.fields);
});

test('multi-layer real STFT audio: Mute, Solo, and Opacity control independent edits non-destructively', () => {
  const n = SR * 2;
  const x = add(sine(n, 300, 0.3), sine(n, 2000, 0.3));
  const a = SR / 4, b = (SR * 7) / 4;
  const an = P.analyze({ start: 0, channels: [x] }, SR, a, b);
  const frames = an.lay.frames;
  const mid = [SR / 2 - a, SR - a];

  // Layer 1: surgical 2 kHz notch cut
  const l1 = L.createLayer({ id: 'ly_1', name: 'Notch 2k', frames, C: 1, colorIndex: 0 });
  const r2k = rowOf(2000);
  fill(l1.fields.gain[0], frames, (m, r) => (Math.abs(r - r2k) < 6 ? 0 : 1));

  // Layer 2: +6 dB boost on 300 Hz
  const l2 = L.createLayer({ id: 'ly_2', name: 'Boost 300', frames, C: 1, colorIndex: 1 });
  const r300 = rowOf(300);
  fill(l2.fields.gain[0], frames, (m, r) => (Math.abs(r - r300) < 6 ? 2.0 : 1));

  // Both visible: 2 kHz gone (>40 dB cut), 300 Hz boosted (~+6 dB)
  const bothOut = P.render(an, L.compositeLayers([l1, l2], frames, 1, P.FIELD_DEFAULTS)).channels[0];
  assert.ok(db(tone(bothOut, 2000, ...mid).mag / 0.3) < -40, '2 kHz should be removed when Layer 1 is visible');
  assert.ok(Math.abs(db(tone(bothOut, 300, ...mid).mag / 0.3) - 6) < 1.2, '300 Hz should be boosted ~+6 dB');

  // Mute Layer 1: 2 kHz returns to 0 dB, 300 Hz stays +6 dB
  l1.visible = false;
  const mute1Out = P.render(an, L.compositeLayers([l1, l2], frames, 1, P.FIELD_DEFAULTS)).channels[0];
  assert.ok(Math.abs(db(tone(mute1Out, 2000, ...mid).mag / 0.3)) < 1, 'muting Layer 1 restores 2 kHz');
  assert.ok(Math.abs(db(tone(mute1Out, 300, ...mid).mag / 0.3) - 6) < 1.2, 'Layer 2 boost stays active');

  // Solo Layer 1 (even while visible=false!): ONLY 2 kHz cut applies, 300 Hz returns to 0 dB
  l1.solo = true;
  const solo1Out = P.render(an, L.compositeLayers([l1, l2], frames, 1, P.FIELD_DEFAULTS)).channels[0];
  assert.ok(db(tone(solo1Out, 2000, ...mid).mag / 0.3) < -40, 'solo overrides mute on Layer 1');
  assert.ok(Math.abs(db(tone(solo1Out, 300, ...mid).mag / 0.3)) < 1, 'non-soloed Layer 2 is excluded');

  // Opacity 0.5 on Layer 1: 2 kHz attenuated by ~-6 dB instead of -inf
  l1.solo = false;
  l1.visible = true;
  l2.visible = false;
  l1.opacity = 0.5;
  const halfOut = P.render(an, L.compositeLayers([l1, l2], frames, 1, P.FIELD_DEFAULTS)).channels[0];
  const halfDb = db(tone(halfOut, 2000, ...mid).mag / 0.3);
  assert.ok(Math.abs(halfDb - (-6.02)) < 1.5, `50% opacity cut expected ~-6 dB, got ${halfDb.toFixed(2)} dB`);

  // Opacity 0 = exact dry passthrough (< -100 dB)
  l1.opacity = 0;
  const zeroOut = P.render(an, L.compositeLayers([l1, l2], frames, 1, P.FIELD_DEFAULTS)).channels[0];
  let maxErr = 0;
  for (let t = 0; t < b - a; t++) maxErr = Math.max(maxErr, Math.abs(zeroOut[t] - x[a + t]));
  assert.ok(db(maxErr / 0.6) < -100, 'opacity 0 should be bit-exact dry passthrough');
});

test('mergeTwoLayers produces acoustically identical fields to stacked layers', () => {
  const frames = 24, C = 2;
  const l1 = L.createLayer({ id: 'a', name: 'A', frames, C, opacity: 0.75 });
  const l2 = L.createLayer({ id: 'b', name: 'B', frames, C, opacity: 0.5, blendMode: 'normal' });
  L.ensureLayerFields(l1, ['add', 'grain', 'dn:d1:fuse'], frames, C, P.FIELD_DEFAULTS);
  L.ensureLayerFields(l2, ['add', 'grain', 'dn:d1:fuse'], frames, C, P.FIELD_DEFAULTS);
  l1.fields.gain[0][100] = 0.4;
  l2.fields.gain[0][100] = 2.0;
  l1.fields.dy[0][100] = 0.1;
  l2.fields.dy[0][100] = 0.05;
  l1.fields.add[0][100] = 0.4;
  l1.fields.grain[0][100] = 1.0;
  l2.fields.add[0][100] = 0.6;
  l2.fields.grain[0][100] = 0.0;
  l1.fields['dn:d1:fuse'][0][100] = 0.8;
  l2.fields['dn:d1:fuse'][0][100] = 0.5;

  const compBefore = L.compositeLayers([l1, l2], frames, C, P.FIELD_DEFAULTS);
  const merged = L.mergeTwoLayers(l1, l2, frames, C, P.FIELD_DEFAULTS);
  const compAfter = L.compositeLayers([merged], frames, C, P.FIELD_DEFAULTS);

  assert.equal(merged.opacity, 1);
  assert.equal(merged.blendMode, 'normal');
  assert.ok(Math.abs(compBefore.gain[0][100] - compAfter.gain[0][100]) < 1e-6);
  assert.ok(Math.abs(compBefore.dy[0][100] - compAfter.dy[0][100]) < 1e-6);
  assert.ok(Math.abs(compBefore.add[0][100] - compAfter.add[0][100]) < 1e-6);
  assert.ok(Math.abs(compBefore.grain[0][100] - compAfter.grain[0][100]) < 1e-6);
  assert.ok(Math.abs(compBefore['dn:d1:fuse'][0][100] - compAfter['dn:d1:fuse'][0][100]) < 1e-6);
  // Weighted grain: l1 contributes 0.4*0.75=0.3 at grain=1, l2 contributes 0.6*0.5=0.3 at grain=0 → 0.5
  assert.ok(Math.abs(compAfter.grain[0][100] - 0.5) < 1e-5);
});

test('non-destructive layer time/pitch offset shifts painted region accurately', () => {
  const frames = 20, C = 1;
  const ly = L.createLayer({ id: 'ly_off', name: 'Shifted', frames, C });
  const c0 = 5, r0 = 100;
  ly.fields.gain[0][c0 * P.ROWS + r0] = 0.25;
  ly.offsetCols = 3;
  ly.offsetRows = 12;

  const comp = L.compositeLayers([ly], frames, C, P.FIELD_DEFAULTS);
  assert.equal(comp.gain[0][c0 * P.ROWS + r0], 1, 'original position is untouched');
  assert.ok(Math.abs(comp.gain[0][(c0 + 3) * P.ROWS + (r0 + 12)] - 0.25) < 1e-6, 'edit appears at shifted position');
});

test('Space-Lift slots across two layers remap cleanly without colliding', () => {
  const frames = 10, C = 1;
  const l1 = L.createLayer({ id: 'l1', name: 'Lift 1', frames, C });
  const l2 = L.createLayer({ id: 'l2', name: 'Lift 2', frames, C });
  L.ensureLayerFields(l1, ['lx', 'ly', 'lg'], frames, C, P.FIELD_DEFAULTS);
  L.ensureLayerFields(l2, ['lx', 'ly', 'lg'], frames, C, P.FIELD_DEFAULTS);
  l1.fields.lg[0][50] = 0.9; l1.fields.ly[0][50] = 0.1;
  l2.fields.lg[0][50] = 0.8; l2.fields.ly[0][50] = -0.1;

  const comp = L.compositeLayers([l1, l2], frames, C, P.FIELD_DEFAULTS);
  assert.ok(Math.abs(comp.lg[0][50] - 0.9) < 1e-6);
  assert.ok(Math.abs(comp.ly[0][50] - 0.1) < 1e-6);
  assert.ok(Math.abs(comp.lg1[0][50] - 0.8) < 1e-6, 'second layer remapped to slot 1');
  assert.ok(Math.abs(comp.ly1[0][50] - (-0.1)) < 1e-6);
});

test('growLayers widens every layer and preserves column coordinates', () => {
  const frames = 10, C = 1;
  const l1 = L.createLayer({ id: 'l1', name: 'L1', frames, C });
  const l2 = L.createLayer({ id: 'l2', name: 'L2', frames, C });
  l1.fields.dy[0][2 * P.ROWS + 40] = 0.22;
  l2.fields.gain[0][3 * P.ROWS + 80] = 0.5;
  L.growLayers([l1, l2], 16, 4, C, P.FIELD_DEFAULTS);
  assert.equal(l1.fields.dy[0].length, 16 * P.ROWS);
  assert.ok(Math.abs(l1.fields.dy[0][6 * P.ROWS + 40] - 0.22) < 1e-6);
  assert.ok(Math.abs(l2.fields.gain[0][7 * P.ROWS + 80] - 0.5) < 1e-6);
  assert.equal(l2.fields.gain[0][0], 1, 'new leading gain columns initialized to 1');
});

test('packLayerStack / unpackLayerStack roundtrips multi-layer metadata & sparse fields exactly', () => {
  const frames = 15, C = 2;
  const l1 = L.createLayer({ id: 'ly_1', name: 'Vocal DNA', frames, C, colorIndex: 0, opacity: 0.85, blendMode: 'normal', offsetCols: 2, offsetRows: -4 });
  const l2 = L.createLayer({ id: 'ly_2', name: 'Cut Hum', frames, C, colorIndex: 1, visible: false, locked: true, opacity: 1, blendMode: 'max' });
  L.ensureLayerFields(l1, ['dn:slotA:fuse'], frames, C, P.FIELD_DEFAULTS);
  l1.fields['dn:slotA:fuse'][0][4 * P.ROWS + 200] = 0.77;
  l2.fields.gain[1][9 * P.ROWS + 55] = 0.1;

  const session = { a: 0, b: 48000, sr: 48000, C, lay: { frames }, layers: [l1, l2], activeLayerId: 'ly_2', donorAnchor: { slotA: 4 } };
  const packed = L.packLayerStack(session, P.FIELD_DEFAULTS);
  // Sparse: only 1 column packed for l1's dn field, 1 column for l2's gain!
  assert.equal(packed.layers[0].sparseFields['dn:slotA:fuse'].length, 1);
  assert.equal(packed.layers[1].sparseFields.gain.length, 1);

  const restored = L.unpackLayerStack(packed, P.FIELD_DEFAULTS);
  assert.equal(restored.layers.length, 2);
  assert.equal(restored.activeLayerId, 'ly_2');
  assert.equal(restored.layers[0].name, 'Vocal DNA');
  assert.equal(restored.layers[0].offsetCols, 2);
  assert.equal(restored.layers[0].offsetRows, -4);
  assert.equal(restored.layers[1].visible, false);
  assert.equal(restored.layers[1].locked, true);
  assert.ok(Math.abs(restored.layers[0].fields['dn:slotA:fuse'][0][4 * P.ROWS + 200] - 0.77) < 1e-6);
  assert.ok(Math.abs(restored.layers[1].fields.gain[1][9 * P.ROWS + 55] - 0.1) < 1e-6);
  assert.equal(restored.layers[1].fields.gain[0][0], 1);
});

test('summarizeLayer reports accurate content badges and duplicateLayer isolates buffers', () => {
  const frames = 8, C = 1;
  const ly = L.createLayer({ id: 'ly_1', name: 'Layer 1', frames, C });
  assert.deepEqual(L.summarizeLayer(ly, P.FIELD_DEFAULTS).kinds, ['Empty']);

  L.ensureLayerFields(ly, ['dn:d:fuse', 'add', 'grain'], frames, C, P.FIELD_DEFAULTS);
  ly.fields['dn:d:fuse'][0][10] = 0.9;
  ly.fields.dy[0][10] = 0.05;
  ly.fields.gain[0][11] = 0.2;
  const sum = L.summarizeLayer(ly, P.FIELD_DEFAULTS);
  assert.equal(sum.dirty, true);
  assert.ok(sum.kinds.includes('DNA'));
  assert.ok(sum.kinds.includes('Morph'));
  assert.ok(sum.kinds.includes('Cut'));

  const dup = L.duplicateLayer(ly, { id: 'ly_2', name: 'Layer 1 copy', colorIndex: 2 });
  dup.fields.gain[0][11] = 1.0;
  assert.ok(Math.abs(ly.fields.gain[0][11] - 0.2) < 1e-6, 'modifying duplicate does not mutate original');
});
