'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require('../tools/ts_module.cjs');

function loadWaveStarterAttackMath() {
  const code = compileOne(path.join(ROOT, 'src/ts/live/waveStarterAttackMath.ts'));
  const ctx = vm.createContext({
    Math,
    Number,
    BigInt,
    Object,
    Array,
    Float32Array,
    Uint32Array,
    ArrayBuffer,
    RangeError,
    Date,
  });
  vm.runInContext(code, ctx);
  return ctx.__XenTs_waveStarterAttackMath;
}

const M = loadWaveStarterAttackMath();

test('congestion pressure score, state transitions, softening guard, and brake report', () => {
  assert.equal(M.computeCongestionPressureScore(0.2, 88), 0.5);
  assert.equal(
    M.classifyCongestionState({
      pressureBias: 0.1,
      activeScheduledToneCount: 10,
      isKeyboardGlissando: false,
      isRepeat: false,
    }),
    'clear'
  );
  assert.equal(
    M.classifyCongestionState({
      pressureBias: 0.4,
      activeScheduledToneCount: 20,
      isKeyboardGlissando: true,
      isRepeat: true,
    }),
    'watch'
  );
  const brake = M.buildCongestionDecision({
    pressureBias: 0.8,
    activeScheduledToneCount: 130,
    isKeyboardGlissando: true,
    isRepeat: true,
    audioReadyForPreview: true,
  });
  assert.equal(brake.state, 'brake');
  assert.equal(brake.attackSoftening, 1.12);
  assert.equal(brake.gainScale, 0.86);
  assert.equal(brake.workletDirect, true);
  assert.equal(brake.workletOnly, false);

  const crit = M.buildCongestionDecision({
    pressureBias: 0.99,
    activeScheduledToneCount: 190,
    isKeyboardGlissando: true,
    isRepeat: true,
    audioReadyForPreview: true,
  });
  assert.equal(crit.state, 'critical');
  assert.equal(crit.workletOnly, true);
  assert.equal(crit.previewWaveAllowed, false);

  // Softening guard blocks softening outside brake/critical
  assert.deepEqual({ ...M.resolveAllowedAttackSoftening(1.5, 'watch') }, {
    softening: 1,
    blockedOutsideCongestion: true,
  });
  assert.deepEqual({ ...M.resolveAllowedAttackSoftening(1.25, 'brake') }, {
    softening: 1.25,
    blockedOutsideCongestion: false,
  });

  // Tracker transitions accumulate active brake ms cleanly
  const tracker = {
    currentState: 'clear',
    previousState: null,
    brakeEnteredAtMs: null,
    lastDecision: null,
    lastDecisionAtMs: null,
    counters: {
      attackIntegrityPreserved: 0,
      congestionBrakeEntered: 0,
      congestionBrakeActiveMs: 0,
      congestionBrakeReleased: 0,
      criticalLaneProtectionEvents: 0,
      attackSofteningBlockedOutsideCongestion: 0,
    },
  };
  M.transitionCongestionBrakeState(tracker, 'brake', 1000);
  assert.equal(tracker.counters.congestionBrakeEntered, 1);
  const midReport = M.buildCongestionBrakeReport(tracker, 1250, '2026-12-31T00:00:00.000Z');
  assert.equal(midReport.counters.congestionBrakeActiveMs, 250);
  M.transitionCongestionBrakeState(tracker, 'clear', 1400);
  assert.equal(tracker.counters.congestionBrakeReleased, 1);
  assert.equal(tracker.counters.congestionBrakeActiveMs, 400);
});

test('engine skeleton submission, processor pressure, and gesture-loop bridge decisions', () => {
  const readyPilot = {
    keepAliveConnected: true,
    outputConnected: true,
    errorMessage: null,
    sampleBufferTokenHydratedCount: 1,
    sampleBufferLastToken: 'tok-abc',
    processorRuntimeActiveSynthVoices: 16,
    processorRuntimeActiveSampleVoices: 8,
    synthFailoverVoicePoolMaxVoices: 32,
    sampleFailoverVoicePoolMaxVoices: 16,
    processorRuntimeQueuePressureApprox: 0.25,
    processorRuntimeStealFadeTailPressure: 0.1,
    processorRuntimeSynthVoiceAcceptedCount: 10,
    processorRuntimeSampleVoiceAcceptedCount: 5,
    processorRuntimeSynthVoiceRejectedCount: 1,
    processorRuntimeSampleVoiceRejectedCount: 0,
    processorRuntimeRenderFrameDelta: 128,
  };
  assert.equal(M.isPilotSnapshotReady(readyPilot), true);

  const sampleSpec = {
    kind: 'sample',
    voiceId: 'v-1',
    bufferToken: 'tok-abc',
    baseFreqHz: 220,
    playbackFreqHz: 440,
    gain: 0.5,
  };
  const sub = M.buildEngineSkeletonSubmission({
    voiceSpec: sampleSpec,
    options: {
      waveStarterGestureLoopWorkletBridge: true,
      waveStarterGestureLoopLane: 'klaviatur',
      waveStarterGestureLoopSegmentsPerBar: 8,
      waveStarterGestureLoopPulseIndex: 3,
      waveStarterGestureLoopExtendPolicy: 'apostrophe-safe-extend',
      forceSustainExtend: true,
    },
    pilotSnapshot: readyPilot,
    generatedAtIso: '2026-12-31T00:00:00.000Z',
  });
  assert.ok(sub);
  assert.equal(sub.submitMode, 'sample-voice-pool-candidate');
  assert.equal(sub.voicePoolOwner, 'sample');
  assert.equal(sub.sampleTokenHydrated, true);
  assert.equal(sub.lane, 'klaviatur');

  const pressure = M.computeProcessorRuntimePressure(readyPilot, '2026-12-31T00:00:00.000Z');
  assert.equal(pressure.processorPressureScore, 0.5);
  assert.equal(pressure.processorPressureState, 'watch');

  const bridge = M.buildGestureLoopBridgeDecision({
    pulse: {
      lane: 'wellenstart',
      keyId: 'Enter',
      pulseIndex: 2,
      segmentsPerBar: 4,
      intervalMs: 250,
      targetHz: 220,
      extendPolicy: 'none',
      sustainExtendActive: false,
      articulation: 'direct',
      reason: 'pulse',
      referenceBars: 1,
    },
    pressureBias: 0.1,
    processorPressureScore: 0.2,
    activeScheduledToneCount: 4,
    generatedAtIso: '2026-12-31T00:00:00.000Z',
  });
  assert.equal(bridge.bridgeDecision.workletBridge, false);
  assert.equal(bridge.bridgeDecision.options.legacy9061DirectGate, true);
});

test('hold forensics classification and browser family detection', () => {
  assert.equal(M.classifyBrowserFamily('Mozilla/5.0 Firefox/135.0'), 'firefox');
  assert.equal(M.classifyBrowserFamily('Mozilla/5.0 Chrome/133.0 Safari/537.36'), 'chromium');
  assert.equal(M.classifyBrowserFamily('Mozilla/5.0 Safari/605.1.15'), 'safari');
  assert.equal(
    M.inferHoldPath({
      phase: 'segment-pulse',
      specialPathAllowed: true,
      bridgeDecision: { workletBridge: true, legacyFallbackPreserved: true },
      instrumentEngineReport: null,
      processorOwnershipReport: { processorOwnedHoldSegmentPulseCount: 2 },
    }),
    'worklet-processor-owned-hold'
  );
  assert.equal(
    M.formatHoldForensicsDetail({
      browserFamily: 'chromium',
      phase: 'segment-pulse',
      inferredHoldPath: 'worklet-processor-owned-hold',
      lastPulse: { lane: 'klaviatur', extendPolicy: 'apostrophe-safe-extend' },
    }),
    'chromium · segment-pulse · worklet-processor-owned-hold · lane klaviatur · extend apostrophe-safe-extend'
  );
});

test('Entrophon wave pressure window, partial drop, and voice pruning', () => {
  const state = { activeEntrophonWaveVoiceCost: 11, recentEntrophonWaveStarts: [] };
  M.recordEntrophonWaveStart(state, 5, 1000);
  M.recordEntrophonWaveStart(state, 5, 1020);
  M.recordEntrophonWaveStart(state, 5, 1070);
  // Entry at 1000 is outside 58ms window at nowMs=1070 (cutoff=1012), leaving 1020 & 1070
  const p = M.computeEntrophonWavePressure(state, 1070);
  assert.equal(state.recentEntrophonWaveStarts.length, 2);
  assert.ok(p >= 0.5 && p <= 1.75);

  const layers = M.planEntrophonVoiceUnderPressure(
    { tunedFreq: 220, oscillatorFreqs: [200, 210, 220, 230, 240], colorFreqs: [440, 660] },
    0.35
  );
  assert.equal(layers.baseFreqs.length, 2);
  assert.equal(layers.baseFreqs[0], 200);
  assert.ok(Math.abs(layers.baseFreqs[1] - 240) < 1e-6);
  assert.equal(layers.colorFreqs.length, 0);
  assert.equal(layers.delayScale, 0);
  assert.equal(M.resolveEntrophonWaveGainScale(0.85), 0.46);
  assert.equal(M.computeEntrophonWaveVoiceCost(3, true), 4.35);
});

test('binary Entrophon record encoding and Core Tone Plan eligibility', () => {
  const buf = new ArrayBuffer(M.CORE_TONE_LAYOUT.BYTES);
  const u32 = new Uint32Array(buf);
  const f32 = new Float32Array(buf);
  const encoded = M.encodeEntrophonBinaryRecord(u32, f32, {
    token: 77,
    epoch: 3,
    frame: 48000,
    waveform: 1,
    filterType: 0,
    held: true,
    baseFreqs: [220, 221],
    colorFreqs: [440],
    colorGains: [0.3],
    peakGain: 0.5,
    sustainGain: 0.2,
    attackFrames: 64,
    decayFrames: 256,
    releaseStartFrames: 2048,
    releaseFrames: 1024,
    stopAfterFrames: 4096,
    pitchBendMul: 1,
    pitchBendFrames: 0,
    filterStartHz: 1200,
    filterPeakHz: 2400,
    filterEndHz: 800,
    filterAttackFrames: 64,
    filterDecayFrames: 512,
    filterQ: 1.5,
    preDriveGain: 1,
    driveAmount: 0.2,
    bodyFreqHz: 300,
    bodyQ: 2,
    bodyGain: 0.1,
    delayFrames: 480,
    delayWetGain: 0.15,
    delayFeedback: 0.25,
    normalizationGain: 0.9,
    auxRouteMask: 5,
    eventId: 99,
  });
  const O = M.ENTROPHON_RECORD_OFFSETS;
  assert.equal(encoded[O.TOKEN], 77);
  assert.equal(encoded[O.EPOCH], 3);
  assert.equal(encoded[O.BASE_COUNT], 2);
  assert.equal(encoded[O.COLOR_COUNT], 1);
  assert.equal(encoded[O.FLAGS], 1 | 65536);
  assert.equal(encoded[O.AUX_ROUTE_MASK], 5);
  assert.equal(encoded[O.EVENT_ID], 99);
  assert.ok(Math.abs(f32[O.BASE_FREQS] - 220) < 1e-4);

  const okPlan = M.evaluateCoreTonePlanEligibility({
    gradientAmount: 0.005,
    overtonesEnabled: true,
    overtoneLabels: ['2x', '3x'],
    overtoneAmounts: { '2x': 0.5, '3x': 0 },
    overtoneMode: 'direct',
    presetVoiceCount: 3,
    swellBlend: 0.1,
  });
  assert.deepEqual({ ...okPlan }, { ok: true, toneCount: 5 });

  const rejectGrad = M.evaluateCoreTonePlanEligibility({
    gradientAmount: 0.5,
    overtonesEnabled: false,
    overtoneLabels: [],
    overtoneAmounts: {},
    overtoneMode: 'direct',
    presetVoiceCount: 2,
    swellBlend: 0,
  });
  assert.deepEqual({ ...rejectGrad }, { ok: false, reason: 'custom-gradient-graph', toneCount: 0 });
});
