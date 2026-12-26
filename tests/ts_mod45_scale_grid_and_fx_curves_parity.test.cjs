'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadScaleGridAndFxCurves() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/scaleGridAndFxCurves.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_scaleGridAndFxCurves;`)();
  assert.ok(mod, 'expected __XenTs_scaleGridAndFxCurves');
  return mod;
}

function makeGridDeps() {
  const jiRatios = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8].map((ratio) => ({ ratio }));
  const edo12 = Array.from({ length: 12 }, (_, k) => k * 100);
  const bpCents = Array.from({ length: 13 }, (_, k) => (k * 1200 * Math.log2(3)) / 13);
  return {
    getFrequencyRange: (base) => ({ min: base * 0.25, max: base * 4 }),
    jiRatios,
    getScaleCents: (t) => (t === 'bp' ? bpCents : edo12),
    getScalePeriod: (t) => (t === 'bp' ? 3 : 2),
    yToFreq: (y) => 440 * Math.pow(2, (300 - y) / 150),
    freqToY: (hz) => 300 - 150 * Math.log2(hz / 440),
    playfieldHeight: 600,
  };
}

test('TS-MOD-45 playfield loudness, voice decay profiles & scale degree hue mapping', () => {
  const mod = loadScaleGridAndFxCurves();
  const smooth = (t) => t * t * (3 - 2 * t);

  assert.equal(mod.computePlayfieldLoudnessMultiplier(500, false, 'left_quiet_right_loud', 1000, smooth), 1);
  assert.ok(Math.abs(mod.computePlayfieldLoudnessMultiplier(0, true, 'left_quiet_right_loud', 1000, smooth) - 0.55) < 1e-12);
  assert.ok(Math.abs(mod.computePlayfieldLoudnessMultiplier(1000, true, 'left_quiet_right_loud', 1000, smooth) - 1.35) < 1e-12);
  assert.ok(Math.abs(mod.computePlayfieldLoudnessMultiplier(0, true, 'left_loud_right_quiet', 1000, smooth) - 1.35) < 1e-12);

  assert.equal(mod.evaluateVoiceDecayProfile(0.5, 'abrupt'), 1);
  assert.equal(mod.evaluateVoiceDecayProfile(0.5, 'linear'), 0.5);
  assert.equal(mod.evaluateVoiceDecayProfile(1.0, 'linear'), 0.04);
  assert.ok(mod.evaluateVoiceDecayProfile(0.5, 'bellcurve') >= 0.02);
  assert.ok(mod.evaluateVoiceDecayProfile(0.5, 'exponential') >= 0.02);
  assert.ok(Math.abs(mod.evaluateVoiceDecayProfile(0.5, 'late_falloff') - (1 - 0.09)) < 1e-12);
  assert.equal(mod.evaluateVoiceDecayProfile(1.0, 'late_falloff'), 0.02);

  // BP top tritave degree maps to null; regular degrees span [0..270]
  assert.equal(mod.mapScaleDegreeToHue('bp', 12, 13), null);
  assert.equal(mod.mapScaleDegreeToHue('bp', 11, 13), 270);
  assert.equal(mod.mapScaleDegreeToHue('ji', 0, 7), 0);
  assert.equal(mod.mapScaleDegreeToHue('ji', 6, 7), 270);
});

test('TS-MOD-45 LRU scale grid, binary-search snap, GRID-SHIFT-KBD-01 key pairs & extended keyboard notes', () => {
  const mod = loadScaleGridAndFxCurves();
  const deps = makeGridDeps();
  const gridCache = new Map();
  const kbdCache = new Map();

  // LRU cache hit and eviction
  const tiny = new Map();
  mod.lruMapSet(tiny, 'a', [1], 2);
  mod.lruMapSet(tiny, 'b', [2], 2);
  assert.deepEqual(mod.lruMapGet(tiny, 'a'), [1]); // promotes 'a'
  mod.lruMapSet(tiny, 'c', [3], 2); // evicts 'b'
  assert.equal(mod.lruMapGet(tiny, 'b'), null);
  assert.deepEqual(mod.lruMapGet(tiny, 'a'), [1]);

  // JI and 12-EDO grid frequencies
  const jiGrid = mod.computeGridFrequencies(220, 'ji', [], [], deps, gridCache);
  assert.ok(jiGrid.includes(220));
  assert.ok(jiGrid.includes(330));
  assert.strictEqual(mod.computeGridFrequencies(220, 'ji', [], [], deps, gridCache), jiGrid);

  // Binary search Y snap & degree stepping
  const yRoot = deps.freqToY(220);
  const snapped = mod.snapPlayfieldYToGrid(yRoot + 1, 220, 'ji', [], [], deps, gridCache);
  assert.ok(Math.abs(snapped - yRoot) < 1e-6);
  const steppedUpY = mod.stepPlayfieldYByDegrees(yRoot, 1, 220, 'ji', [], [], deps, gridCache);
  assert.ok(deps.yToFreq(steppedUpY) > 220);

  // GRID-SHIFT-KBD-01: shifting root by +100 cents retunes key without collapsing anchor window
  const baseNotes = mod.computeDescendingKeyboardNotes(220, '12edo', [], [], deps, kbdCache);
  const shiftedNotes = mod.computeDescendingKeyboardNotes(220, '12edo', [], [10], deps, kbdCache);
  assert.equal(shiftedNotes.length, baseNotes.length);
  assert.ok(Math.abs(shiftedNotes[0] / baseNotes[0] - Math.pow(2, 100 / 1200)) < 1e-4);

  // Period-extended descending keyboard continues cleanly below viewport floor
  const extendedHz = mod.resolveExtendedKeyboardFrequency(220, '12edo', baseNotes.length + 2, 0, [], [], deps, kbdCache);
  assert.ok(extendedHz !== null && extendedHz > 0 && extendedHz < baseNotes[baseNotes.length - 1]);
  assert.equal(mod.clampKeyboardNoteIndex(220, '12edo', 999, 0, [], [], deps, kbdCache), baseNotes.length - 1);
});

test('TS-MOD-45 waveshaper/wavefolder curves & audio tap peak/RMS forensics', () => {
  const mod = loadScaleGridAndFxCurves();

  // Curves
  const soft = mod.makeSoftClipperCurve(1.6);
  assert.equal(soft.length, 2048);
  assert.ok(Math.abs(soft[0] + soft[2047]) < 1e-5);
  assert.ok(soft[2047] > 0.999);

  const fold = mod.makeHarmonicWavefolderCurve(0.35);
  assert.equal(fold.length, 4096);
  assert.ok(Math.abs(fold[0]) <= 1 && Math.abs(fold[4095]) <= 1);

  const spiral = mod.makePsychedelicSpiralCurve(0.5, 0.5, 256);
  assert.equal(spiral.length, 256);
  for (let i = 0; i < spiral.length; i++) {
    assert.ok(spiral[i] >= -1 && spiral[i] <= 1);
  }

  const outClip = mod.makeSpiralOutputClipperCurve(128);
  assert.equal(outClip.length, 128);
  assert.ok(Math.abs(outClip[0] + outClip[127]) < 1e-6);

  const tanhCurve = mod.makeTanhDriveCurve(2.1, 128);
  assert.equal(tanhCurve.length, 128);
  assert.ok(Math.abs(tanhCurve[127] - Math.tanh(2.1)) < 1e-6);
  assert.equal(mod.smoothstepUnit(0.5), 0.5);

  // Audio tap forensics
  const fakeAnalyser = {
    getByteTimeDomainData(buf) {
      for (let i = 0; i < buf.length; i++) buf[i] = i % 2 === 0 ? 192 : 64; // +/- 0.5
    },
  };
  const scratch = new Uint8Array(16);
  const snapPre = mod.createAudioTapSnapshot('pre_fx', fakeAnalyser, scratch, 1.0, 2);
  assert.ok(Math.abs(snapPre.peak - 0.5) < 1e-6);
  assert.ok(Math.abs(snapPre.rms - 0.5) < 1e-6);

  let state = { latestTapSnapshots: [] };
  state = mod.pushAudioTapSnapshot(state, { tap: 'pre_fx', activeVoices: 2, timestampSec: 1, rms: 0.1, peak: 0.4 });
  state = mod.pushAudioTapSnapshot(state, { tap: 'post_fx', activeVoices: 2, timestampSec: 1, rms: 0.12, peak: 0.45 });
  state = mod.pushAudioTapSnapshot(state, { tap: 'monitor', activeVoices: 2, timestampSec: 1, rms: 0.25, peak: 0.85 });
  const diag = mod.diagnoseAudioTapBottleneck(state);
  assert.equal(diag.hottestTap, 'monitor');
  assert.match(diag.diagnosis, /Monitor is less stable than Post-FX/);
});

test('TS-MOD-45 manifest, barrel export, no window.__* writes & 01 consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/scaleGridAndFxCurves.ts'), 'utf8');
  const consumer = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/01_voice_gradients_and_effects.js'), 'utf8');

  assert.match(manifest, /"src\/ts\/runtime\/scaleGridAndFxCurves\.ts"/);
  assert.match(barrel, /export \* as scaleGridAndFxCurves from '\.\/runtime\/scaleGridAndFxCurves';/);
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/);
  assert.match(consumer, /__XenTs_scaleGridAndFxCurves\.computeGridFrequencies/);
  assert.match(consumer, /__XenTs_scaleGridAndFxCurves\.makeSoftClipperCurve/);
  assert.match(consumer, /__XenTs_scaleGridAndFxCurves\.diagnoseAudioTapBottleneck/);
});

test('worked example: which frequency a muted or offset step produces (and what remains unknown)', () => {
  const mod = loadScaleGridAndFxCurves();
  const deps = makeGridDeps();

  // JI 3/2 at base 220 Hz is 330 Hz; offsetting degree 4 (3/2 in makeGridDeps) by -2 (-20 cents)
  const unshifted = mod.computeGridFrequencies(220, 'ji', [], [], deps);
  const shifted = mod.computeGridFrequencies(220, 'ji', [], [0, 0, 0, 0, -2], deps);
  const muted = mod.computeGridFrequencies(220, 'ji', [4], [], deps);

  assert.ok(unshifted.includes(330));
  assert.equal(muted.includes(330), false, 'muted degree produces absence (no substitute pitch)');
  const expectedMinus20c = Number((330 * Math.pow(2, -20 / 1200)).toFixed(4));
  assert.equal(shifted.includes(330), false);
  assert.ok(shifted.includes(expectedMinus20c), `expected ${expectedMinus20c} Hz for -20c offset`);
});

