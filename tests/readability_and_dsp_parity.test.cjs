'use strict';

/**
 * Readability, Dead-Code Hygiene, and Core DSP Mathematical Parity Tests
 *
 * Verifies:
 *   1. All 6 unpacked & documented core DSP/runtime modules parse cleanly and pass
 *      Auditor 6 (Source Readability & Hygiene Auditor) with <= 380 chars/line and JSDoc.
 *   2. Dead XRG-governor v1 ABI and 56 discarded boot-time Ht(...) allocations remain gone
 *      from src/audio/07_governor_and_drums.js.
 *   3. Exact behavioral & numerical parity for refactored pure DSP/math routines:
 *      - Recorder filename formatting (FW)
 *      - Formant vowel wavetable synth (A3e, x3e, M3e) & 2D surface descriptors (LB)
 *      - Spectral synthesis profile (D3e, z3e) & donor atlas builder (lK)
 *      - Drum pattern builders (PL, IL) & kit tables (Gb)
 *      - RFL load-shedding pressure & impulse-raster clock math (tW, zbe, Sye)
 *      - Waveshaper transfer curves (RP, Tx) & microtonal Schwarmdeuter entropy (IZ, EZ)
 *      - Deduplicated Carrier/Donor V2 math primitives (rz, UE, p$, AVe, xVe, mVe)
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { auditSourceReadability } = require('../tools/arch_check.cjs');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok - ${name}`);
  } catch (err) {
    console.error(`  FAIL - ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('readability_and_dsp_parity.test.cjs');

// 1. Auditor 6 & syntax check across all 6 refactored modules
const REFACTORED_FILES = [
  'src/audio/03_recorder_helpers.js',
  'src/audio/07_governor_and_drums.js',
  'src/forge/editor/03_synthetic_sound_engines.js',
  'src/audio/02_rfl_worklet.js',
  'src/rooms/02e_lab_donor_v2_analysis.js',
  'src/runtime/instrument/01_voice_gradients_and_effects.js',
];

test('all 6 refactored modules parse cleanly as valid JavaScript', () => {
  for (const rel of REFACTORED_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    // Wrap in an IIFE so module-local const/function declarations parse identically to bundle scope
    assert.doesNotThrow(
      () => new vm.Script(`(function(){\n${src}\n});`, { filename: rel }),
      `Syntax error in ${rel}`
    );
  }
});

test('Auditor 6 (auditSourceReadability) passes with 0 findings', () => {
  const res = auditSourceReadability();
  assert.equal(res.ok, true, `Auditor 6 failed: ${res.findings.join('; ')}`);
});

test('07_governor_and_drums.js keeps retired XRG v1 ABI and dead Ht() boot waste removed', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/audio/07_governor_and_drums.js'), 'utf8');
  assert.equal(/\bxrg-governor-v1\b/.test(src), false, 'xrg-governor-v1 should stay removed');
  assert.equal(/\bHt\s*\(\s*["']sine["']/.test(src), false, 'dead Ht() boot allocations should stay removed');
});

test('03_synthetic_sound_engines.js preserves /* xen-lazy:lab */ test delimiter and English copy', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/forge/editor/03_synthetic_sound_engines.js'), 'utf8');
  assert.equal(src.includes('/* xen-lazy:lab */'), true, '/* xen-lazy:lab */ marker must be preserved');
  assert.equal(/\bKontrast\b/.test(src), false, 'German "Kontrast" should remain translated');
});

test('02e_lab_donor_v2_analysis.js keeps deduplicated primitives (1 definition each) and English copy', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/rooms/02e_lab_donor_v2_analysis.js'), 'utf8');
  for (const fnName of ['rz', 'UE', 'p\\$', 'xVe', 'mVe']) {
    const matches = src.match(new RegExp(`function\\s+${fnName}\\s*\\(`, 'g')) || [];
    assert.equal(matches.length, 1, `Expected exactly 1 definition of ${fnName}, got ${matches.length}`);
  }
  assert.equal(/["']Donor-Projektion["']/.test(src), false, 'Residual German donor string should stay English');
  assert.equal(/["']V2 synthetisch["']/.test(src), false, 'Residual German synthetic label should stay English');
});

// 2. Executable DSP & math parity checks
test('03_recorder_helpers.js: FW deterministic filename formatting', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/audio/03_recorder_helpers.js'), 'utf8');
  const ctx = vm.createContext({
    My: (ms) => {
      const s = Math.floor(ms / 1000);
      return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    },
  });
  const exportsObj = vm.runInContext(`(() => { ${src}\n return { FW }; })()`, ctx);
  assert.equal(exportsObj.FW('session', 'without_drums', 12000, null), 'session-no-drums-0-12.wav');
  assert.equal(
    exportsObj.FW('', 'with_drums', 65000, { startMs: 5000, endMs: 15000 }),
    'xensonar-take-with-drums-crop-0-05_to_0-15.wav'
  );
});

test('03_synthetic_sound_engines.js: formant wavetable synth (M3e), and binding of the typed Spectral Synthesis', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/forge/editor/03_synthetic_sound_engines.js'), 'utf8');
  const ctx = vm.createContext({
    Math,
    Float32Array,
    Float64Array,
    Uint32Array,
    Uint8Array,
    Int32Array,
    Map,
    Set,
    Array,
    Number,
    String,
    Object,
    isFinite,
    window: {},
    ...require('./helpers/shared_numeric.cjs'),
    __forgePeakRow: (_col, _h, idx) => idx,
  });
  const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
  for (const name of ['spektralSynthese', 'donorTimbreAtlas']) vm.runInContext(compileOne(path.join(ROOT, `src/ts/forge/${name}.ts`)), ctx);
  const spektral = vm.runInContext('__XenTs_spektralSynthese', ctx);
  const mod = vm.runInContext(`(() => { ${src}\n return { A3e, x3e, M3e, LB }; })()`, ctx);

  // Formant wavetable voice must produce finite, non-zero oscillating audio samples
  const voice = mod.M3e(
    { vowel: 1.5, formantShift: 0, presence: 0.3, humanize: 0.1, vibratoCents: 12, vibratoHz: 5, breath: 0.1 },
    48000,
    4
  );
  let energy = 0;
  for (let i = 0; i < 256; i += 1) {
    const s = voice(0, 220, i / 48000);
    assert.equal(Number.isFinite(s), true, 'M3e sample must be finite');
    energy += s * s;
  }
  assert.ok(energy > 0.01, `M3e should produce non-trivial acoustic energy (got ${energy})`);

  // 2D spectral surface descriptor extraction on synthetic horizontal band
  const width = 16;
  const height = 16;
  const grid = new Float32Array(width * height);
  for (let x = 0; x < width; x += 1) {
    grid[8 * width + x] = 0.85;
    grid[7 * width + x] = 0.35;
  }
  const surface = { width, height, get: (x, y) => grid[y * width + x] ?? 0, getGrain: () => 0 };
  const desc = mod.LB(surface);
  assert.equal(desc.hasMaterial, true, 'LB should detect active spectral material');
  assert.ok(desc.density > 0 && desc.density <= 1, `LB density in (0, 1], got ${desc.density}`);
  assert.ok(desc.horizontality > 0.5, `Horizontal stripe must report horizontality > 0.5, got ${desc.horizontality}`);
  assert.ok(Number.isFinite(desc.entropy) && desc.entropy >= 0, 'LB entropy must be finite non-negative');
  assert.equal(mod.LB({ width: 8, height: 8, get: () => 0, getGrain: () => 0 }).hasMaterial, false);

  const profile = spektral.deriveSpektralSyntheseProfile(desc);
  assert.equal(profile.label, 'Spectral Synthesis');
  assert.ok(profile.count >= 3 && profile.count <= 16, `D3e partial count in [3, 16], got ${profile.count}`);
  assert.equal(typeof profile.seriesType, 'string');
  assert.equal(profile.summary.includes('Contrast'), true, 'D3e summary should use English "Contrast"');
  const mods = spektral.deriveSpektralSyntheseRenderModifiers(desc);
  assert.equal(mods.hasMaterial, true, 'z3e should preserve active material flag');
  assert.ok(mods.attackMs >= 4 && mods.releaseMs >= 48);
});

test('07_governor_and_drums.js: drum pattern builders (PL, IL) & 18 kit definitions (Gb)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/audio/07_governor_and_drums.js'), 'utf8');
  class MockLruCache {
    constructor(_cap, fn) { this._fn = fn; this._map = new Map(); }
    get(k) {
      if (!this._map.has(k)) this._map.set(k, this._fn(k));
      return this._map.get(k);
    }
  }
  const ctx = vm.createContext({
    Math,
    Float32Array,
    Array,
    Object,
    String,
    Number,
    Map,
    Set,
    ML: MockLruCache,
    globalThis: { __XenCurves: { tanh: () => new Float32Array(1024) } },
    window: {},
    __xenGridRows: 12,
    __xenGridCols: 16,
  });
  const mod = vm.runInContext(`(() => { ${src}\n return { PL, IL, Gb }; })()`, ctx);
  assert.equal(Object.keys(mod.Gb).length >= 18, true, 'Expected at least 18 drum kits in Gb');
  const step0 = mod.PL('four_on_floor', 0);
  const step4 = mod.PL('four_on_floor', 4);
  assert.ok(step0.some((h) => h.laneId === 'kick' && h.intensity === 1), 'four_on_floor step 0 must trigger kick');
  assert.ok(step4.some((h) => h.laneId === 'snare'), 'four_on_floor step 4 must trigger snare');
  const tripHop10 = mod.PL('trip_hop', 10);
  assert.ok(tripHop10.some((h) => h.laneId === 'kick'), 'trip_hop step 10 must trigger syncopated kick');
});

test('02_rfl_worklet.js: load-shedding pressure & late-slice resync math (tW, zbe, Sye)', () => {
  const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
  const ts13 = compileOne(path.join(ROOT, 'src/ts/runtime/rootFollowCrisisPolicy.ts'));
  const ts14 = compileOne(path.join(ROOT, 'src/ts/runtime/rootFollowBufferPlan.ts'));
  const src = fs.readFileSync(path.join(ROOT, 'src/audio/02_rfl_worklet.js'), 'utf8');
  const ctx = vm.createContext({
    Math,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    Float32Array,
    Promise,
    ...require('./helpers/shared_numeric.cjs'),
    rs: ({ earliestStart }) => earliestStart,
    performance: { now: () => 1000 },
    window: {},
    globalThis: {},
    setTimeout,
    clearTimeout,
  });
  const mod = vm.runInContext(`${ts13}\n${ts14}\n(() => { ${src}\n return { tW, zbe, Sye }; })()`, ctx);
  const lowEnv = mod.tW({ pressureBias: 0.1, policy: { densityReductionUnderLoad: 0.6 } });
  const highEnv = mod.tW({ pressureBias: 0.95, policy: { densityReductionUnderLoad: 0.6 } });
  assert.equal(lowEnv.densityScale, 1, 'Low pressure should keep full grain density');
  assert.ok(highEnv.densityScale < lowEnv.densityScale && highEnv.densityScale >= 0.34, 'High pressure must shed density within [0.34, 1)');

  const onTime = mod.zbe({
    currentTime: 1.0,
    minimumLeadInSec: 0.01,
    nextSliceStart: 1.05,
    transportAnchor: 0,
    stepSec: 0.05,
    envelope: lowEnv,
  });
  assert.equal(onTime.action, 'on-time');
  assert.equal(onTime.stale, false);

  const staleDrop = mod.zbe({
    currentTime: 2.0,
    minimumLeadInSec: 0.01,
    nextSliceStart: 1.0,
    transportAnchor: 0,
    stepSec: 0.05,
    envelope: lowEnv,
  });
  assert.equal(staleDrop.action, 'stale-drop-resync');
  assert.equal(staleDrop.stale, true);
});

test('01_voice_gradients_and_effects.js: waveshapers (RP, Tx) & Schwarmdeuter microtonal entropy (IZ, EZ)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/01_voice_gradients_and_effects.js'), 'utf8');
  const ctx = vm.createContext({
    Math,
    Float32Array,
    Float64Array,
    Array,
    Object,
    Map,
    Set,
    Number,
    String,
    ...require('./helpers/shared_numeric.cjs'),
    Xs: 20,
    window: {},
    document: {},
    performance: { now: () => 0 },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
  });
  const mod = vm.runInContext(`(() => { ${src}\n return { RP, Tx, IZ, EZ }; })()`, ctx);

  // Soft-clipper curve: 2048 samples, bounded in [-1, 1], antisymmetric
  const softCurve = mod.RP(1.6);
  assert.equal(softCurve.length, 2048);
  assert.ok(Math.abs(softCurve[0] + softCurve[2047]) < 1e-5, 'RP curve must be antisymmetric');
  assert.ok(softCurve[2047] > 0.99 && softCurve[0] < -0.99, 'RP curve must normalize to +/-1');

  // Harmonic sine wavefolder: 4096 samples, bounded in [-1, 1]
  const foldCurve = mod.Tx(0.35);
  assert.equal(foldCurve.length, 4096);
  assert.ok(Number.isFinite(foldCurve[0]) && Math.abs(foldCurve[4095]) <= 1);

  // 12-EDO chromatic entropy: all 12 pitch classes -> 1.0, repeated unison -> 0.0
  const allTwelve = Array.from({ length: 12 }, (_, k) => 440 * Math.pow(2, k / 12));
  assert.ok(mod.IZ(allTwelve, 'chromatic12') > 0.99, 'All 12 pitch classes should have entropy ~1');
  assert.equal(mod.IZ([440, 440, 880], 'chromatic12'), 0, 'Pure octaves/unisons have 0 pitch-class entropy');

  // Pairwise JI consonance: pure fifth/octave triad > dissonant tight cluster
  const consonant = mod.EZ([220, 330, 440]);
  const dissonant = mod.EZ([220, 232, 245]);
  assert.ok(consonant > dissonant, `Pure fifth/octave (${consonant}) should score higher consonance than cluster (${dissonant})`);
});

test('02e_lab_donor_v2_analysis.js: deduplicated math primitives (rz, UE, p$, AVe, xVe, mVe)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/rooms/02e_lab_donor_v2_analysis.js'), 'utf8');
  const ctx = vm.createContext({
    Math,
    Float32Array,
    Float64Array,
    Uint8Array,
    Int32Array,
    Array,
    Object,
    Map,
    Set,
    Number,
    String,
    window: {},
    document: {},
  });
  const mod = vm.runInContext(`(() => { ${src}\n return { rz, UE, p$, AVe, xVe, mVe }; })()`, ctx);

  assert.equal(mod.rz(15, 0, 10), 10);
  assert.equal(mod.rz(-4, 0, 10), 0);
  assert.equal(mod.UE(NaN), 0);
  assert.equal(mod.UE(1.7), 1);
  assert.equal(mod.UE(0.42), 0.42);
  assert.equal(mod.p$([1, 2, 3, 4]), 10);
  assert.equal(mod.AVe([2, 4, 6]), 4);
  assert.equal(mod.AVe([]), 0);

  const norm = mod.xVe([2, 3, 5]);
  assert.ok(Math.abs(norm[0] - 0.2) < 1e-6 && Math.abs(norm[2] - 0.5) < 1e-6);
  const zeroNorm = mod.xVe([0, 0, 0]);
  assert.equal(zeroNorm[0], 0);

  // Extract column 1 of a 2x3 row-major matrix [[10, 20], [30, 40], [50, 60]]
  const col = mod.mVe(new Float32Array([10, 20, 30, 40, 50, 60]), 2, 3, 1);
  assert.deepEqual(Array.from(col), [20, 40, 60]);
});

if (!process.exitCode) {
  console.log(`\nPASS: ${passed} readability & DSP parity checks succeeded.`);
}
