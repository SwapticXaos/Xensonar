'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/melodic/canonicalSampleAndExportMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/rooms/03_canonical_melodic_samples_and_export.js');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    Array,
    Object,
    Float32Array,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'canonicalSampleAndExportMath.ts' });
  return sandbox.__XenTs_canonicalSampleAndExportMath;
}

const M = loadModule();

test('canonicalSampleAndExportMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(/\b(window|document|HTMLElement|AudioContext|AudioBuffer|OfflineAudioContext)\b/.test(stripped), false, 'module must be pure (no DOM/WebAudio)');
});

test('computeDrawnGainProfile: returns null when unattenuated and smooths attenuated columns', () => {
  const base = new Float32Array(14).fill(1);
  assert.equal(M.computeDrawnGainProfile({ width: 7, height: 2, data: base }, base), null);
  assert.equal(M.computeDrawnGainProfile({ width: 7, height: 2, data: base }, null), null);

  const attenuated = new Float32Array(base);
  attenuated[3] = 0.2;
  attenuated[10] = 0.2;
  const prof = M.computeDrawnGainProfile({ width: 7, height: 2, data: attenuated }, base);
  assert.ok(prof && prof.length === 7);
  assert.ok(prof[3] < prof[0], 'center attenuated column must be lower than edges outside radius 2');
  assert.ok(prof[3] > 0 && prof[3] < 0.3, 'center gain reflects power-1.2 attenuation + local min cap');
});

test('smoothFloat32Array5Tap & computeDrawnWarpProfile: smooths and filters sub-threshold warps', () => {
  const empty = new Float32Array(0);
  assert.equal(M.smoothFloat32Array5Tap(empty).length, 0);

  const impulse = new Float32Array([0, 0, 1, 0, 0]);
  const smoothed = M.smoothFloat32Array5Tap(impulse);
  assert.ok(Math.abs(smoothed[2] - 3 / 9) < 1e-6);
  assert.ok(Math.abs(smoothed[1] - 2 / 8) < 1e-6);

  const zeros = new Float32Array([0, 0, 0, 0]);
  assert.equal(M.computeDrawnWarpProfile(zeros, zeros, 0, 2), null);
  assert.equal(M.computeDrawnWarpProfile(zeros, zeros, 0, 0), null);

  const timeGrid = new Float32Array([0, 0.5, 1.0, 0.5]);
  const pitchGrid = new Float32Array([0, 2, 18, 2]);
  const warp = M.computeDrawnWarpProfile(timeGrid, pitchGrid, 1.5, 4);
  assert.ok(warp !== null);
  assert.equal(warp.rangeStartSec, 1.5);
  assert.equal(warp.rangeDurationSec, 4);
  assert.ok(warp.pitchSemitones[2] <= 12, 'pitch warp must clamp to +/-12 semitones');
  assert.ok(warp.timeOffsetsSec[2] > 0.2);
});

test('blendAndNormalizeChannels: equal-power blends and normalizes peaks above 0.98', () => {
  const baseL = new Float32Array([0.8, 0.8, 0.8, 0.8]);
  const baseR = new Float32Array([-0.8, -0.8, -0.8, -0.8]);
  const over = new Float32Array([0.9, 0.9]);
  const outL = new Float32Array(4);
  const outR = new Float32Array(4);
  M.blendAndNormalizeChannels([baseL, baseR], [over], [outL, outR], 0.45);
  let maxPeak = 0;
  for (let i = 0; i < 4; i += 1) {
    maxPeak = Math.max(maxPeak, Math.abs(outL[i]), Math.abs(outR[i]));
  }
  assert.ok(Math.abs(maxPeak - 0.98) < 1e-5, `peak should normalize to 0.98, got ${maxPeak}`);
});

test('computeLoopSeamScore: periodic seam scores near 1, inverted seam scores low', () => {
  const sr = 4000;
  // winLen = min(120, floor(1120 * 0.12)) = 120 -> endIdx - winLen = 1000 = 10 * 100 (exact phase match)
  const periodic = new Float32Array(1120);
  for (let i = 0; i < periodic.length; i += 1) periodic[i] = Math.sin((2 * Math.PI * i) / 100);
  const goodScore = M.computeLoopSeamScore(periodic, sr, 0, 1120 / sr);
  assert.ok(goodScore > 0.99, `aligned periodic seam score should be ~1, got ${goodScore}`);

  const broken = new Float32Array(sr);
  for (let i = 0; i < sr / 2; i += 1) broken[i] = 0.8;
  for (let i = sr / 2; i < sr; i += 1) broken[i] = -0.8;
  const badScore = M.computeLoopSeamScore(broken, sr, 0, 1);
  assert.ok(badScore < 0.2, `discontinuous seam score should be low, got ${badScore}`);
});

test('computeLoopCrossfadeSamples & copyAndCrossfadeLoopChannel: blends loop edges smoothly', () => {
  const fade = M.computeLoopCrossfadeSamples(1000, 48000, 24);
  assert.equal(fade, 120);

  const src = new Float32Array(200);
  for (let i = 0; i < 100; i += 1) src[i] = 1;
  for (let i = 100; i < 200; i += 1) src[i] = 0;
  const dst = new Float32Array(200);
  M.copyAndCrossfadeLoopChannel(dst, src, 0, 200, 20);
  assert.ok(Math.abs(dst[0] - 1) < 1e-6, 't=0 preserves head');
  assert.ok(Math.abs(dst[19] - 0) < 1e-6, 't=1 blends head toward tail');
  assert.ok(Math.abs(dst[199] - 1) < 1e-6, 't=1 blends tail toward head');
});

test('tempo, duration scaling, bar snap, clampBarCount, and nearest candidate helpers', () => {
  assert.equal(M.computeMaterialLoopTempoBpm({ bars: 2, intendedLoopDurationSec: 4 }, 4), 120);
  assert.equal(M.computeMaterialLoopTempoBpm({ bpm: 95 }, 4), 95);
  assert.equal(M.computeMaterialLoopTempoBpm({}, 4), 108);

  assert.equal(M.computeMaterialLoopDurationSec({ intendedLoopDurationSec: 3.5, bars: 2 }, 120, 4), 3.5);
  assert.equal(M.computeMaterialLoopDurationSec({ bars: 2 }, 120, 4), 4);

  assert.equal(M.computeScaledSamplePlaybackDuration(2, 16, 8), 1);
  assert.equal(M.computeScaledSamplePlaybackDuration(0.001, 16, 16), 0.005);

  const snapped = { ...M.computeBarSnappedLoopRange(2.1, 6.2, 120, 0, 10) };
  assert.deepEqual(snapped, { start: 2, end: 6, bars: 2 });

  assert.equal(M.clampBarCount(0), 1);
  assert.equal(M.clampBarCount(14), 8);
  assert.equal(M.clampBarCount(3.6), 4);

  assert.equal(M.findNearestCandidateWithinTolerance([1.0, 2.05, 3.0], 2.0, 0.1), 2.05);
  assert.equal(M.findNearestCandidateWithinTolerance([1.0, 3.0], 2.0, 0.1), 2.0);
});

test('consumer 03_canonical_melodic_samples_and_export.js uses bare __XenTs_canonicalSampleAndExportMath', () => {
  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.ok(src.includes('__XenTs_canonicalSampleAndExportMath.computeLoopSeamScore'));
  assert.ok(src.includes('__XenTs_canonicalSampleAndExportMath.blendAndNormalizeChannels'));
  assert.equal(src.includes('globalThis.__XenTs_canonicalSampleAndExportMath'), false);
});
