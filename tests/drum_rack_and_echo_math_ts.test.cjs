'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/live/drumRackAndEchoMath.ts');
  const compiled = compileOne(tsPath);
  const box = {
    Math,
    Number,
    Object,
    Array,
    String,
    Boolean,
    Set,
    Map,
    Float32Array,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_drumRackAndEchoMath,
  };
}

test('drumRackAndEchoMath.ts is strict zero-any, zero-DOM, zero-WebAudio TS with full exports', () => {
  const { source, mod } = loadModule();
  const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(codeOnly, /\bany\b/, 'strict TS module must not use `any`');
  assert.doesNotMatch(codeOnly, /\b(document|window|AudioContext|OfflineAudioContext|AudioBuffer)\b/);

  for (const name of [
    'DRUM_ECHO_LANE_ORDER',
    'DRUM_ECHO_LANE_ALL',
    'DRUM_ECHO_LANE_ALIAS',
    'DRUM_ECHO_INT_LIMITS',
    'DRUM_ECHO_LEGACY_DIVISIONS',
    'DRUM_ECHO_MAX_SEC',
    'DRUM_MIX_REFERENCE',
    'DRUM_RACK_DEFAULTS',
  ]) {
    assert.ok(mod[name] !== undefined, `expected constant export ${name}`);
  }
  assert.equal(mod.DRUM_ECHO_LANE_ORDER.length, 12);
  assert.equal(mod.DRUM_ECHO_LANE_ALL, 4095);

  for (const name of [
    'computeDrumEchoLaneBit',
    'computeGcd',
    'buildEvenEchoGrid',
    'buildEchoGridFromMarkers',
    'computeDrumEchoMarkerRatio',
    'computeDrumEchoTimes',
    'findNearestDrumEchoMarker',
    'findNearestDrumEchoFraction',
    'formatDrumEchoTupletName',
    'sanitizeDrumRackParams',
    'buildDrumBusDriveCurve',
    'generateDrumHallImpulseChannels',
    'transformDrumBeatGrid',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected function export ${name}`);
  }
});

test('echo lane bits, gcd, grids, timing modes, nearest markers/fractions, and tuplet names', () => {
  const { mod } = loadModule();
  assert.equal(mod.computeDrumEchoLaneBit('kick'), 1);
  assert.equal(mod.computeDrumEchoLaneBit('hatClosed'), 4);
  assert.equal(mod.computeDrumEchoLaneBit('hat_closed'), 4);
  assert.equal(mod.computeDrumEchoLaneBit('hat_open'), 8);
  assert.equal(mod.computeDrumEchoLaneBit('sample6'), 1 << 11);
  assert.equal(mod.computeDrumEchoLaneBit('nonexistent'), 0);

  assert.equal(mod.computeGcd(12, 18), 6);
  assert.equal(mod.computeGcd(-24, 9), 3);
  assert.equal(mod.computeGcd(0, 0), 1);

  const even = mod.buildEvenEchoGrid(4);
  assert.equal(even.seg, 4);
  assert.equal(even.shifted, false);
  assert.deepEqual([...even.cuts], [0, 0.25, 0.5, 0.75, 1]);

  const unshifted = mod.buildEchoGridFromMarkers(4, [0.25, 0.5, 0.75]);
  assert.equal(unshifted.shifted, false);
  const swung = mod.buildEchoGridFromMarkers(4, [0.3, 0.5, 0.8]);
  assert.equal(swung.shifted, true);
  assert.equal(mod.computeDrumEchoMarkerRatio(1, swung), 0.3);
  assert.equal(mod.computeDrumEchoMarkerRatio(5, swung), 1.3);

  // stepSec = 0.125 -> bar = 2.0 s (120 BPM)
  const mode0 = mod.computeDrumEchoTimes(
    {
      drumEchoMode: 0,
      drumEchoNum: 3,
      drumEchoDen: 16,
      drumEchoWarp: 2,
      drumEchoFeel: 0.5,
      drumEchoPolyL: 3,
      drumEchoPolyR: 2,
    },
    0.125,
    even
  );
  assert.ok(Math.abs(mode0.base - 0.75) < 1e-9);
  assert.ok(Math.abs(mode0.left - 0.75) < 1e-9);
  assert.ok(Math.abs(mode0.right - 1.125) < 1e-9);
  assert.ok(Math.abs(mode0.feel - 0.03125) < 1e-9);
  assert.ok(Math.abs(mode0.firstLeft - 0.78125) < 1e-9);
  assert.equal(mode0.clamped, false);

  // Mode 1: free ms ignores warp
  const mode1 = mod.computeDrumEchoTimes(
    { drumEchoMode: 1, drumEchoMs: 500, drumEchoWarp: 4, drumEchoPolyL: 1, drumEchoPolyR: 1 },
    0.125,
    even
  );
  assert.equal(mode1.warp, 1);
  assert.ok(Math.abs(mode1.left - 0.5) < 1e-9);

  // Mode 2: marker grid + clamping above DRUM_ECHO_MAX_SEC
  const mode2 = mod.computeDrumEchoTimes(
    { drumEchoMode: 2, drumEchoMarker: 1, drumEchoWarp: 1 },
    0.125,
    swung
  );
  assert.ok(Math.abs(mode2.left - 0.6) < 1e-9);

  const clamped = mod.computeDrumEchoTimes(
    { drumEchoMode: 0, drumEchoNum: 16, drumEchoDen: 1, drumEchoWarp: 4 },
    0.125,
    even
  );
  assert.equal(clamped.clamped, true);
  assert.equal(clamped.left, mod.DRUM_ECHO_MAX_SEC);

  const nearestM = mod.findNearestDrumEchoMarker(0.61, 0.125, swung);
  assert.equal(nearestM.k, 1);
  assert.equal(nearestM.seg, 4);
  assert.ok(nearestM.error < 0.05);

  const nearestF = mod.findNearestDrumEchoFraction(0.375, 0.125, 32);
  assert.equal(nearestF.num, 3);
  assert.equal(nearestF.den, 16);
  assert.ok(nearestF.error < 1e-9);

  assert.equal(mod.formatDrumEchoTupletName(1, 0), '');
  assert.equal(mod.formatDrumEchoTupletName(2, 16), 'straight');
  assert.equal(mod.formatDrumEchoTupletName(3, 16), 'dotted');
  assert.equal(mod.formatDrumEchoTupletName(7, 16), 'double-dotted');
  assert.equal(mod.formatDrumEchoTupletName(5, 16), 'odd 5/16');
  assert.equal(mod.formatDrumEchoTupletName(1, 12), 'triplet');
  assert.equal(mod.formatDrumEchoTupletName(2, 5), 'quintuplet ×2');
  assert.equal(mod.formatDrumEchoTupletName(1, 17), 'free ratio');
});

test('rack parameter sanitization migrates legacy division and enforces limits', () => {
  const { mod } = loadModule();
  const voices = { classic: {}, sub: {} };
  const cleanRecipe = (raw) => (raw && raw.ok ? { ok: true } : null);

  // Legacy drumEchoDivision index 4 -> [3, 16]
  const migrated = mod.sanitizeDrumRackParams(
    {
      bassVoice: 'unknown_voice',
      drumEchoDivision: 4,
      drumEchoFeedback: 5,
      drumEchoMs: 1,
      drumPan: -9,
      drumVolume: 2,
    },
    voices,
    cleanRecipe
  );
  assert.equal(migrated.bassVoice, 'classic');
  assert.equal(migrated.drumEchoNum, 3);
  assert.equal(migrated.drumEchoDen, 16);
  assert.equal(migrated.drumEchoFeedback, 0.92);
  assert.equal(migrated.drumEchoMs, 10);
  assert.equal(migrated.drumPan, -1);
  assert.equal(migrated.drumVolume, 1);

  // Custom voice with valid recipe and string truncation
  const custom = mod.sanitizeDrumRackParams(
    {
      bassVoice: 'custom',
      bassVoiceRecipe: { ok: true },
      bassVoiceUserId: 'u'.repeat(120),
      bassVoiceUserName: 'n'.repeat(90),
    },
    voices,
    cleanRecipe
  );
  assert.equal(custom.bassVoice, 'custom');
  assert.deepEqual({ ...custom.bassVoiceRecipe }, { ok: true });
  assert.equal(custom.bassVoiceUserId.length, 95);
  assert.equal(custom.bassVoiceUserName.length, 60);

  // Custom voice with invalid recipe falls back to classic
  const fallback = mod.sanitizeDrumRackParams(
    { bassVoice: 'custom', bassVoiceRecipe: { ok: false }, bassVoiceUserId: 'abc' },
    voices,
    cleanRecipe
  );
  assert.equal(fallback.bassVoice, 'classic');
  assert.equal(fallback.bassVoiceRecipe, null);
  assert.equal(fallback.bassVoiceUserId, '');
});

test('drum bus drive curve and deterministic stereo hall impulse channels', () => {
  const { mod } = loadModule();
  const curve = mod.buildDrumBusDriveCurve(1024);
  assert.equal(curve.length, 1024);
  assert.ok(curve[0] < -0.9 && curve[0] > -1.05);
  assert.ok(Math.abs(curve[1023] - 1) < 1e-5);
  // Asymmetric even harmonic term: |curve[0]| < |curve[1023]|
  assert.ok(Math.abs(curve[0]) < Math.abs(curve[1023]));

  const ir1 = mod.generateDrumHallImpulseChannels(48000, 2.0);
  const ir2 = mod.generateDrumHallImpulseChannels(48000, 2.0);
  assert.equal(ir1.length, 96000);
  assert.deepEqual(ir1.channels[0], ir2.channels[0]);
  assert.deepEqual(ir1.channels[1], ir2.channels[1]);
  // Stereo decorrelation: channels differ
  assert.notEqual(ir1.channels[0][500], ir1.channels[1][500]);
  // t = 0 starts at zero due to 12 ms attack ramp
  assert.ok(ir1.channels[0][0] === 0);
  assert.ok(ir1.channels[1][0] === 0);
  // Energy decays over time past the hall bloom
  let early = 0;
  let late = 0;
  for (let i = 10000; i < 14000; i++) early += ir1.channels[0][i] ** 2;
  for (let i = 86000; i < 90000; i++) late += ir1.channels[0][i] ** 2;
  assert.ok(early > late * 5);
});

test('transformDrumBeatGrid supports double, humanize, ghost, rotate, sparse, pulse, and backbeat', () => {
  const { mod } = loadModule();
  const ensureProgram = (existing, lane, stepIndex, value) =>
    existing
      ? { ...existing }
      : { stepIndex, value, microOffsetRatio: 0, layers: [{ panOffset: 0 }] };
  const makeGrid = () => ({
    bars: 1,
    segmentsPerBar: 8,
    stepCount: 8,
    laneOrder: ['kick', 'snare', 'hatClosed', 'hatOpen', 'clap'],
    laneSteps: {
      kick: [1, 0, 0, 0, 0.8, 0, 0, 0],
      snare: [0, 0, 0, 0, 0.9, 0, 0, 0],
      hatClosed: [0.6, 0.5, 0.6, 0.5, 0.6, 0.5, 0.6, 0.5],
      hatOpen: [0, 0, 0, 0, 0, 0, 0, 0.7],
      clap: [0, 0, 0.5, 0, 0, 0, 0, 0],
    },
    stepPrograms: {
      kick: { 0: { stepIndex: 0, value: 1, microOffsetRatio: 0, layers: [{ panOffset: 0.1 }] } },
    },
    useCustom: false,
  });

  // Double with stepProgram cloning
  const doubled = mod.transformDrumBeatGrid(makeGrid(), 'double', {
    defaultLaneOrder: ['kick', 'snare'],
    maxBars: 4,
    ensureProgram,
  });
  assert.equal(doubled.bars, 2);
  assert.equal(doubled.stepCount, 16);
  assert.equal(doubled.laneSteps.kick[8], 1);
  assert.equal(doubled.stepPrograms.kick[8].stepIndex, 8);
  assert.notEqual(doubled.stepPrograms.kick[0].layers[0], doubled.stepPrograms.kick[8].layers[0]);

  // Double respects maxBars cap
  const capped = mod.transformDrumBeatGrid(makeGrid(), 'double', {
    defaultLaneOrder: ['kick'],
    maxBars: 1,
    ensureProgram,
  });
  assert.equal(capped.bars, 1);

  // Humanize with deterministic random preserves kick downbeat velocity
  const humanized = mod.transformDrumBeatGrid(makeGrid(), 'humanize', {
    defaultLaneOrder: ['kick'],
    maxBars: 8,
    ensureProgram,
    random: () => 1,
  });
  assert.equal(humanized.laneSteps.kick[0], 1);
  assert.equal(humanized.stepPrograms.kick[0].microOffsetRatio, 0.01);
  assert.ok(humanized.laneSteps.hatClosed[0] > 0.6);

  // Ghost adds snare ghost notes only where snare & kick are empty
  const ghosted = mod.transformDrumBeatGrid(makeGrid(), 'ghost', {
    defaultLaneOrder: ['kick', 'snare'],
    maxBars: 8,
    ensureProgram,
    random: () => 0.5,
  });
  // For seg=8, ghosts round to [2, 4, 5, 8->7]. Step 4 has kick & snare so skipped; steps 2, 5, 7 get 0.31
  assert.equal(ghosted.laneSteps.snare[2], 0.31);
  assert.equal(ghosted.laneSteps.snare[4], 0.9);
  assert.equal(ghosted.laneSteps.snare[5], 0.31);
  assert.equal(ghosted.stepPrograms.snare[2].decayLock, 0.65);

  // Rotate right migrates stepPrograms indices
  const rotatedR = mod.transformDrumBeatGrid(makeGrid(), 'right', {
    defaultLaneOrder: ['kick'],
    maxBars: 8,
    ensureProgram,
  });
  assert.equal(rotatedR.laneSteps.kick[1], 1);
  assert.equal(rotatedR.laneSteps.kick[0], 0);
  assert.equal(rotatedR.stepPrograms.kick[1].stepIndex, 1);
  assert.equal(rotatedR.stepPrograms.kick[0], undefined);

  // Rotate left wraps index 0 -> stepCount - 1
  const rotatedL = mod.transformDrumBeatGrid(makeGrid(), 'left', {
    defaultLaneOrder: ['kick'],
    maxBars: 8,
    ensureProgram,
  });
  assert.equal(rotatedL.laneSteps.kick[7], 1);
  assert.equal(rotatedL.stepPrograms.kick[7].stepIndex, 7);

  // Sparse clears odd indices
  const sparse = mod.transformDrumBeatGrid(makeGrid(), 'sparse', {
    defaultLaneOrder: ['hatClosed'],
    maxBars: 8,
    ensureProgram,
  });
  assert.deepEqual([...sparse.laneSteps.hatClosed], [0.6, 0, 0.6, 0, 0.6, 0, 0.6, 0]);

  // Pulse sets even hatClosed to 0.65 and clears hatOpen
  const pulse = mod.transformDrumBeatGrid(makeGrid(), 'pulse', {
    defaultLaneOrder: ['hatClosed', 'hatOpen'],
    maxBars: 8,
    ensureProgram,
  });
  assert.deepEqual([...pulse.laneSteps.hatClosed], [0.65, 0, 0.65, 0, 0.65, 0, 0.65, 0]);
  assert.deepEqual([...pulse.laneSteps.hatOpen], [0, 0, 0, 0, 0, 0, 0, 0]);

  // Backbeat sets snare on seg/2 to 0.85 and clears clap
  const backbeat = mod.transformDrumBeatGrid(makeGrid(), 'backbeat', {
    defaultLaneOrder: ['snare', 'clap'],
    maxBars: 8,
    ensureProgram,
  });
  assert.deepEqual([...backbeat.laneSteps.snare], [0, 0, 0, 0, 0.85, 0, 0, 0]);
  assert.deepEqual([...backbeat.laneSteps.clap], [0, 0, 0, 0, 0, 0, 0, 0]);
});
