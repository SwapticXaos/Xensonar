'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileBundle } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModules() {
  const eqPath = path.join(rootDir, 'src/ts/runtime/drumEqAndBeatLibrary.ts');
  const mathPath = path.join(rootDir, 'src/ts/audio/drumEqFilterAndBeatMath.ts');
  const compiled = compileBundle([eqPath, mathPath], '__XenTestCore');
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
    JSON,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(mathPath, 'utf8'),
    eq: box.__XenTs_drumEqAndBeatLibrary,
    mod: box.__XenTs_drumEqFilterAndBeatMath,
  };
}

test('drumEqFilterAndBeatMath.ts is strict zero-any TS and exports all expected symbols', () => {
  const { source, mod } = loadModules();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.equal(mod.MIN_DRUM_EQ_SAMPLE_RATE, 8000);
  assert.equal(mod.MAX_DRUM_EQ_SAMPLE_RATE, 192000);
  assert.equal(mod.DEFAULT_DRUM_EQ_SAMPLE_RATE, 48000);
  assert.equal(mod.LRF53_CURVE_UP.length, 33);
  assert.equal(mod.LRF53_CURVE_DOWN.length, 33);

  for (const name of [
    'clampDrumEqSampleRate',
    'buildStaticDrumEqCleanerConfig',
    'buildDrumEqBusFilterChain',
    'clampDrumEqFilterTarget',
    'evaluateBiquadMagnitudeDb',
    'evaluateDrumEqResponseCurveDb',
    'planDrumConfigImportBatch',
    'computeMaterialLoopPlaybackPlan',
    'computeNextRoomBarBoundary',
    'computePreflightLoopOffset',
    'shouldPreserveMaterialPhase',
    'computeMaterialLivePhaseSnapshot',
    'computeRflLivePhaseSnapshot',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('Drum EQ cleaner config, bus filter chain, Nyquist clamping, and exact RBJ magnitude curves', () => {
  const { eq, mod } = loadModules();

  assert.equal(mod.clampDrumEqSampleRate(0), 48000);
  assert.equal(mod.clampDrumEqSampleRate(4000), 8000);
  assert.equal(mod.clampDrumEqSampleRate(384000), 192000);
  assert.equal(mod.clampDrumEqSampleRate(44100), 44100);

  // v2 static cleaner config & active peaking chain
  const v2Eq = {
    schema: 'drum-lane-eq-v2',
    enabled: true,
    bands: 12,
    curve: new Array(12).fill(0),
  };
  const cleaner = mod.buildStaticDrumEqCleanerConfig(v2Eq);
  assert.equal(cleaner.mode, 'raster');
  assert.equal(cleaner.morph, 0);
  assert.equal(cleaner.low, -36);
  assert.equal(cleaner.high, 12);

  const v2Chain = mod.buildDrumEqBusFilterChain(v2Eq, [
    { frequency: 120, gain: 0, q: 1.4 },
    { frequency: 800, gain: 4.5, q: 2.0 },
    { frequency: 6000, gain: -3.0, q: 1.2 },
  ]);
  assert.equal(v2Chain.topology, 'drum-lane-eq-v2:2');
  assert.equal(v2Chain.filters.length, 2);
  assert.equal(v2Chain.filters[0].hz, 800);

  // v1 canonical 3-band chain
  const v1Chain = mod.buildDrumEqBusFilterChain({
    schema: 'drum-lane-eq-v1',
    enabled: true,
    lowDb: 2,
    midDb: -1.5,
    highDb: 3,
  });
  assert.equal(v1Chain.topology, 'drum-lane-eq-v1:3');
  assert.deepEqual(
    Array.from(v1Chain.filters, (f) => f.type),
    ['lowshelf', 'peaking', 'highshelf']
  );

  // Nyquist & Q target clamping
  const clamped = mod.clampDrumEqFilterTarget(
    { type: 'peaking', hz: 30000, gain: 6, q: 100 },
    48000
  );
  assert.equal(clamped.hz, 48000 * 0.47);
  assert.equal(clamped.q, 40);

  // RBJ magnitude verification: flat peaking = 0 dB, +6 dB peaking at 1 kHz = +6 dB at 1 kHz
  const flatCoeffs = eq.computeRbjEqCoefficients('peak', 1000, 0, 48000, 1.5);
  assert.ok(Math.abs(mod.evaluateBiquadMagnitudeDb(flatCoeffs, 1000, 48000)) < 1e-5);

  const boostCoeffs = eq.computeRbjEqCoefficients('peak', 1000, 6, 48000, 2.0);
  const peakDb = mod.evaluateBiquadMagnitudeDb(boostCoeffs, 1000, 48000);
  const farDb = mod.evaluateBiquadMagnitudeDb(boostCoeffs, 100, 48000);
  assert.ok(Math.abs(peakDb - 6) < 0.05, `expected ~6 dB at center, got ${peakDb}`);
  assert.ok(Math.abs(farDb) < 0.5, `expected near 0 dB far from center, got ${farDb}`);

  const curve = mod.evaluateDrumEqResponseCurveDb(
    [boostCoeffs, boostCoeffs],
    [100, 1000, 10000],
    48000
  );
  assert.equal(curve.length, 3);
  assert.ok(Math.abs(curve[1] - 12) < 0.1, `cascaded +6 dB x2 should yield ~12 dB, got ${curve[1]}`);
});

test('planDrumConfigImportBatch reconciles merge, differential, and replace modes cleanly', () => {
  const { mod } = loadModules();
  const existing = [
    { id: 'd1', name: 'Kick Tight', presetSource: 'user' },
    { id: 'd2', name: 'Dub Kit', presetSource: 'user' },
  ];
  const payload = [
    { id: 'd1', name: 'Kick Tight v2' },
    { id: 'd99', name: '  dub kit ' },
    { id: 'd3', name: 'New Kit' },
  ];
  const norm = (row) => String(row.name || '').trim().toLowerCase();
  const clone = (row) => ({ ...row });

  // merge skips d1 by ID, imports d99 & d3
  const merged = mod.planDrumConfigImportBatch({
    mode: 'merge',
    payloadEntries: payload,
    existingEntries: existing,
    normalizeMatchName: norm,
    cloneEntry: clone,
  });
  assert.equal(merged.skippedCount, 1);
  assert.equal(merged.importedCount, 2);
  assert.equal(merged.replacedCount, 0);
  assert.equal(merged.deletes.length, 0);
  assert.equal(merged.nextEntries.length, 4);

  // differential replaces d1 by ID and d2 by normalized name
  const diff = mod.planDrumConfigImportBatch({
    mode: 'differential',
    payloadEntries: payload,
    existingEntries: existing,
    normalizeMatchName: norm,
    cloneEntry: clone,
  });
  assert.equal(diff.importedCount, 3);
  assert.equal(diff.replacedCount, 2);
  assert.equal(diff.nextEntries.length, 3);
  assert.ok(diff.puts.some((row) => row.id === 'd2'));

  // replace deletes all previous IDs and imports fresh payload
  const replaced = mod.planDrumConfigImportBatch({
    mode: 'replace',
    payloadEntries: payload,
    existingEntries: existing,
    normalizeMatchName: norm,
    cloneEntry: clone,
  });
  assert.deepEqual(Array.from(replaced.deletes), ['d1', 'd2']);
  assert.equal(replaced.nextEntries.length, 3);
});

test('LRF53 smoothstep crossfade curves, LRF55 bar boundary, and Material Loop playback plans', () => {
  const { mod } = loadModules();

  // Smoothstep boundary & unity-sum invariants
  assert.equal(mod.LRF53_CURVE_UP[0], 0);
  assert.equal(mod.LRF53_CURVE_UP[16], 0.5);
  assert.equal(mod.LRF53_CURVE_UP[32], 1);
  for (let i = 0; i < 33; i += 1) {
    assert.ok(Math.abs(mod.LRF53_CURVE_UP[i] + mod.LRF53_CURVE_DOWN[i] - 1) < 1e-6);
  }

  // Whole-bar playback plan synced to beat (120 BPM => 0.125s/step => 2.0s/bar)
  const wholePlan = mod.computeMaterialLoopPlaybackPlan({
    sharedTime: { audioNowSec: 1.2, quantizeStepSec: 0.125, anchorSec: 0 },
    entry: { bars: 2, loopStartSec: 0, loopEndSec: 4 },
    bufferDurationSec: 4,
    bpm: 120,
    timeMode: '1x',
    volume: 0.8,
    syncToBeat: true,
  });
  assert.equal(wholePlan.barDurationSec, 2);
  assert.equal(wholePlan.interpretedBars, 2);
  assert.equal(wholePlan.desiredLoopDurationSec, 4);
  assert.equal(wholePlan.playbackRate, 1);
  assert.equal(wholePlan.supported, true);
  assert.equal(wholePlan.startAtSec, 2);

  // Fractional bar exceeding 8x native rate is marked unsupported with clear diagnostic
  const badFractional = mod.computeMaterialLoopPlaybackPlan({
    sharedTime: { audioNowSec: 1.2, quantizeStepSec: 0.125, anchorSec: 0 },
    entry: { bars: 1 / 16 },
    bufferDurationSec: 4,
    bpm: 120,
    timeMode: '1x',
    volume: 0.5,
    syncToBeat: false,
    formatBars: () => '1/16',
  });
  assert.equal(badFractional.supported, false);
  assert.match(badFractional.unsupportedReason, /1\/16 bars needs/);
  assert.equal(badFractional.playbackRate, 8);
  assert.ok(Math.abs(badFractional.startAtSec - 1.21) < 1e-9);

  // LRF5.5 next room bar boundary
  assert.equal(mod.computeNextRoomBarBoundary({ barDurationSec: 0, nowSec: 1 }), null);
  assert.equal(
    mod.computeNextRoomBarBoundary({ barDurationSec: 2, anchorSec: 0, nowSec: 1.95, minLeadSec: 0.08 }),
    4
  );
  assert.equal(
    mod.computeNextRoomBarBoundary({ barDurationSec: 2, anchorSec: 0, nowSec: 1.5, minLeadSec: 0.08 }),
    2
  );

  // Preflight loop offset wraps cleanly within [loopStart, loopStart + sourceDuration)
  const preflight = mod.computePreflightLoopOffset({
    hasOld: true,
    nowSec: 1.0,
    startAtSec: 2.0,
    offsetSec: 0.1,
    loopStartSec: 0,
    sourceDurationSec: 2.0,
    playbackRate: 1.0,
  });
  assert.equal(preflight.preflightAt, 1.75);
  assert.ok(Math.abs(preflight.preflightOffset - 1.85) < 1e-9);

  // Phase preservation check
  const prevTl = { entryId: 'm1', playbackRate: 1, duration: 4, bpm: 120 };
  assert.equal(
    mod.shouldPreserveMaterialPhase(prevTl, {
      entryId: 'm1',
      sameContext: true,
      playbackRate: 1,
      duration: 4,
      bpm: 120,
    }),
    true
  );
  assert.equal(
    mod.shouldPreserveMaterialPhase(prevTl, {
      entryId: 'm1',
      sameContext: false,
      playbackRate: 1,
      duration: 4,
      bpm: 120,
    }),
    false
  );
});

test('passive live phase snapshots compute idle, armed, and playing states accurately', () => {
  const { mod } = loadModules();

  assert.equal(
    mod.computeMaterialLivePhaseSnapshot({
      running: false,
      muted: false,
      nowSec: 1,
      startAtSec: 0,
      originSec: 0,
      durationSec: 4,
      bars: 2,
      bpm: 120,
    }).state,
    'idle'
  );

  const armed = mod.computeMaterialLivePhaseSnapshot({
    running: true,
    muted: false,
    nowSec: 1.5,
    startAtSec: 2.0,
    originSec: 2.0,
    durationSec: 4,
    bars: 2,
    bpm: 120,
  });
  assert.equal(armed.state, 'armed');
  assert.equal(armed.waitSec, 0.5);

  // 120 BPM => 1 beat = 0.5s; at elapsed=2.0s with attBeats=1 => pos = 1.5s / 4.0s = 0.375
  const playing = mod.computeMaterialLivePhaseSnapshot({
    running: true,
    muted: false,
    nowSec: 4.0,
    startAtSec: 2.0,
    originSec: 2.0,
    durationSec: 4.0,
    bars: 2,
    bpm: 120,
    attBeats: 1,
  });
  assert.equal(playing.state, 'playing');
  assert.ok(Math.abs(playing.progress01 - 0.375) < 1e-9);
  assert.equal(playing.loopBeats, 8);

  // RFL live phase snapshot
  const rflArmed = mod.computeRflLivePhaseSnapshot({
    running: true,
    nowSec: 0.75,
    anchorSec: 1.0,
    durationSec: 2.0,
    bars: 1,
    rawBars: 1,
    entryId: 'r1',
  });
  assert.equal(rflArmed.state, 'armed');
  assert.equal(rflArmed.waitSec, 0.25);

  const rflPlaying = mod.computeRflLivePhaseSnapshot({
    running: true,
    nowSec: 2.5,
    anchorSec: 1.0,
    durationSec: 2.0,
    bars: 1,
    rawBars: 1,
    entryId: 'r1',
  });
  assert.equal(rflPlaying.state, 'playing');
  assert.ok(Math.abs(rflPlaying.progress01 - 0.75) < 1e-9);
  assert.equal(rflPlaying.entryId, 'r1');
});
