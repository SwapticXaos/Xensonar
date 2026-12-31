/* Strict zero-DOM, zero-WebAudio pure logic extracted from
 * src/audio/05b_wave_starter_attack_and_direct_synth.js:
 * - Attack integrity congestion pressure & brake state machine
 * - Worklet instrument engine skeleton, processor pressure & voice-pool result builders
 * - Gesture-loop bridge decision & hold-path forensics classification
 * - Entrophon wave start pressure window & voice-budget pruning
 * - Binary C11 TonePlan & Entrophon record validation/encoding and Core Tone Plan eligibility
 */

import { clampFinite, clampNumLo, clampUnit, round3 } from '../core/numeric';
import type { HoldGesture, HoldGestures, HoldLane, HoldPulse } from './holdGesture';
import type {
  EntrophonLayers,
  EntrophonRecord,
  EntrophonSound,
  EntrophonWaveStarts,
} from './scheduledTone';
import type {
  CongestionDecision,
  CongestionInput,
  CongestionState,
  CoreTone,
  EngineSubmission,
  GestureLoopDecision,
  PoolResult,
  VoiceOwnership,
  WaveAttackOptions,
  WaveVoiceSpec,
} from './waveStarterVoice';
import type { WaveStarterReport } from '../runtime/waveStarterReport';

/* ── 1. Attack Integrity Congestion State Machine ─────────────────────────────────────────── */

export interface CongestionBrakeCounters {
  attackIntegrityPreserved: number;
  congestionBrakeEntered: number;
  congestionBrakeActiveMs: number;
  congestionBrakeReleased: number;
  criticalLaneProtectionEvents: number;
  attackSofteningBlockedOutsideCongestion: number;
}

export interface CongestionBrakeTracker {
  currentState: CongestionState;
  previousState: CongestionState | null;
  brakeEnteredAtMs: number | null;
  lastDecision: CongestionDecision | null;
  lastDecisionAtMs: number | null;
  counters: CongestionBrakeCounters;
}

export interface CongestionBrakeReport {
  version: number;
  reportKind: 'xensonar-wave-starter-attack-integrity-congestion-brake';
  generatedAtIso: string;
  currentState: CongestionState;
  previousState: CongestionState | null;
  lastDecision: CongestionDecision | null;
  lastDecisionAgeMs: number | null;
  counters: CongestionBrakeCounters;
  note: string;
}

export function computeCongestionPressureScore(
  pressureBias: number,
  activeScheduledToneCount: number
): number {
  return Math.max(clampFinite(pressureBias, 0, 1), Math.max(0, activeScheduledToneCount) / 176);
}

export function classifyCongestionState(input: CongestionInput): CongestionState {
  const bias = clampFinite(input.pressureBias, 0, 1);
  const activeCount = Math.max(
    0,
    Math.floor(Number.isFinite(input.activeScheduledToneCount) ? input.activeScheduledToneCount : 0)
  );
  const score = computeCongestionPressureScore(bias, activeCount);
  if (score >= 0.955 || activeCount >= 172) return 'critical';
  if (score >= 0.78 || activeCount >= 126) return 'brake';
  if (
    score >= 0.54 ||
    activeCount >= 86 ||
    (input.isKeyboardGlissando && input.isRepeat && (score >= 0.38 || activeCount >= 68))
  ) {
    return 'watch';
  }
  return 'clear';
}

export function buildCongestionDecision(input: CongestionInput): CongestionDecision {
  const bias = clampFinite(input.pressureBias, 0, 1);
  const activeCount = Math.max(
    0,
    Math.floor(Number.isFinite(input.activeScheduledToneCount) ? input.activeScheduledToneCount : 0)
  );
  const score = computeCongestionPressureScore(bias, activeCount);
  const state = classifyCongestionState({
    pressureBias: bias,
    activeScheduledToneCount: activeCount,
    isKeyboardGlissando: input.isKeyboardGlissando,
    isRepeat: input.isRepeat,
  });
  const roundedScore = round3(score);
  if (state === 'critical') {
    return {
      version: 1,
      state,
      reason: 'capacity-critical-lane-protection',
      pressureScore: roundedScore,
      pressureBias: bias,
      activeScheduledToneCount: activeCount,
      isKeyboardGlissando: input.isKeyboardGlissando,
      isRepeat: input.isRepeat,
      attackSoftening: input.isKeyboardGlissando ? 1.28 : 1.16,
      gainScale: input.isKeyboardGlissando ? 0.62 : 0.76,
      voiceDemandMul: input.isKeyboardGlissando ? 0.5 : 0.7,
      rootFollowSegmentQuantizeHint: true,
      workletDirect: input.isKeyboardGlissando,
      workletOnly: input.isKeyboardGlissando,
      previewWaveAllowed: Boolean(input.audioReadyForPreview) && score < 0.985 && activeCount < 188,
      attackIntegrityPreserved: true,
    };
  }
  if (state === 'brake') {
    return {
      version: 1,
      state,
      reason: 'capacity-brake-temporary-wave-starter-window',
      pressureScore: roundedScore,
      pressureBias: bias,
      activeScheduledToneCount: activeCount,
      isKeyboardGlissando: input.isKeyboardGlissando,
      isRepeat: input.isRepeat,
      attackSoftening: input.isKeyboardGlissando ? 1.12 : 1.08,
      gainScale: input.isKeyboardGlissando ? 0.86 : 0.9,
      voiceDemandMul: input.isKeyboardGlissando ? 0.78 : 0.84,
      rootFollowSegmentQuantizeHint: true,
      workletDirect: input.isKeyboardGlissando,
      workletOnly: false,
      previewWaveAllowed: Boolean(input.audioReadyForPreview),
      attackIntegrityPreserved: true,
    };
  }
  if (state === 'watch') {
    return {
      version: 1,
      state,
      reason: 'capacity-watch-full-attack-prep',
      pressureScore: roundedScore,
      pressureBias: bias,
      activeScheduledToneCount: activeCount,
      isKeyboardGlissando: input.isKeyboardGlissando,
      isRepeat: input.isRepeat,
      attackSoftening: 1,
      gainScale: 1,
      voiceDemandMul: 1,
      rootFollowSegmentQuantizeHint: false,
      workletDirect: input.isKeyboardGlissando,
      workletOnly: false,
      previewWaveAllowed: Boolean(input.audioReadyForPreview),
      attackIntegrityPreserved: true,
    };
  }
  return {
    version: 1,
    state,
    reason: 'capacity-clear-full-attack',
    pressureScore: roundedScore,
    pressureBias: bias,
    activeScheduledToneCount: activeCount,
    isKeyboardGlissando: input.isKeyboardGlissando,
    isRepeat: input.isRepeat,
    attackSoftening: 1,
    gainScale: 1,
    voiceDemandMul: 1,
    rootFollowSegmentQuantizeHint: false,
    workletDirect: false,
    workletOnly: false,
    previewWaveAllowed: Boolean(input.audioReadyForPreview),
    attackIntegrityPreserved: true,
  };
}

export function transitionCongestionBrakeState(
  tracker: CongestionBrakeTracker,
  nextState: CongestionState,
  nowMs: number
): void {
  const prev = tracker.currentState;
  if (nextState === prev) return;
  tracker.previousState = prev;
  const enteringBrake =
    (nextState === 'brake' || nextState === 'critical') && prev !== 'brake' && prev !== 'critical';
  const leavingBrake =
    (prev === 'brake' || prev === 'critical') && nextState !== 'brake' && nextState !== 'critical';
  if (enteringBrake) {
    tracker.brakeEnteredAtMs = nowMs;
    tracker.counters.congestionBrakeEntered += 1;
  }
  if (leavingBrake) {
    if (tracker.brakeEnteredAtMs !== null) {
      tracker.counters.congestionBrakeActiveMs += Math.max(
        0,
        Math.round(nowMs - tracker.brakeEnteredAtMs)
      );
    }
    tracker.brakeEnteredAtMs = null;
    tracker.counters.congestionBrakeReleased += 1;
  }
  tracker.currentState = nextState;
}

export function resolveAllowedAttackSoftening(
  requestedSoftening: number | undefined,
  congestionState: CongestionState | undefined
): { softening: number; blockedOutsideCongestion: boolean } {
  const clamped = clampFinite(requestedSoftening ?? 1, 1, 4);
  if (clamped <= 1) {
    return { softening: 1, blockedOutsideCongestion: false };
  }
  if (congestionState === 'brake' || congestionState === 'critical') {
    return { softening: clamped, blockedOutsideCongestion: false };
  }
  return { softening: 1, blockedOutsideCongestion: true };
}

export function buildCongestionBrakeReport(
  tracker: CongestionBrakeTracker,
  nowMs: number,
  generatedAtIso: string
): CongestionBrakeReport {
  const counters: CongestionBrakeCounters = { ...tracker.counters };
  if (
    (tracker.currentState === 'brake' || tracker.currentState === 'critical') &&
    tracker.brakeEnteredAtMs !== null
  ) {
    counters.congestionBrakeActiveMs += Math.max(0, Math.round(nowMs - tracker.brakeEnteredAtMs));
  }
  return {
    version: 1,
    reportKind: 'xensonar-wave-starter-attack-integrity-congestion-brake',
    generatedAtIso,
    currentState: tracker.currentState,
    previousState: tracker.previousState,
    lastDecision: tracker.lastDecision,
    lastDecisionAgeMs:
      tracker.lastDecisionAtMs === null ? null : Math.max(0, Math.round(nowMs - tracker.lastDecisionAtMs)),
    counters,
    note: 'Wave Starter attack integrity: clear/watch preserve the full attack; brake/critical may apply only a temporary light congestion brake and de-escalate back to full directness.',
  };
}

/* ── 2. Worklet Instrument Engine Skeleton & Processor Pressure ───────────────────────────── */

function finiteOrZero(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function isPilotSnapshotReady(snapshot: WaveStarterReport | null | undefined): boolean {
  return Boolean(snapshot && snapshot.keepAliveConnected && snapshot.outputConnected && !snapshot.errorMessage);
}

export function resolveGestureLoopLane(
  options: WaveAttackOptions | null | undefined
): 'wellenstart' | 'klaviatur' | 'direct' {
  if (options?.waveStarterGestureLoopLane === 'wellenstart') return 'wellenstart';
  if (
    options?.waveStarterGestureLoopLane === 'klaviatur' ||
    options?.keyboardGestureSource === 'keyboard-direct' ||
    options?.keyboardGestureSource === 'keyboard-glissando'
  ) {
    return 'klaviatur';
  }
  return 'direct';
}

export function resolveEngineSourceIntent(
  options: WaveAttackOptions | null | undefined
): 'hold-gesture-loop' | 'keyboard-glissando' | 'direct-wave-starter' {
  if (options?.waveStarterGestureLoopWorkletBridge) return 'hold-gesture-loop';
  if (options?.keyboardGlissandoWorkletDirect) return 'keyboard-glissando';
  return 'direct-wave-starter';
}

export function isSampleTokenHydrated(
  voiceSpec: WaveVoiceSpec,
  pilotSnapshot: WaveStarterReport | null | undefined,
  preHydrated?: boolean
): boolean {
  if (voiceSpec.kind !== 'sample') return false;
  if (preHydrated === true) return true;
  const token = voiceSpec.bufferToken || null;
  if (!token || !pilotSnapshot) return false;
  const hydratedCount = pilotSnapshot.sampleBufferTokenHydratedCount ?? 0;
  return Boolean(
    hydratedCount > 0 &&
      (!pilotSnapshot.sampleBufferLastToken ||
        pilotSnapshot.sampleBufferLastToken === token ||
        hydratedCount > 1)
  );
}

export interface EngineSkeletonSubmissionInput {
  voiceSpec: WaveVoiceSpec;
  options?: WaveAttackOptions | null | undefined;
  pilotSnapshot: WaveStarterReport | null | undefined;
  generatedAtIso: string;
}

export function buildEngineSkeletonSubmission(
  input: EngineSkeletonSubmissionInput
): EngineSubmission | null {
  const sourceIntent = resolveEngineSourceIntent(input.options);
  if (sourceIntent === 'direct-wave-starter') return null;

  const pilotReady = isPilotSnapshotReady(input.pilotSnapshot);
  const sampleTokenHydrated = isSampleTokenHydrated(input.voiceSpec, input.pilotSnapshot);
  const spec = input.voiceSpec;

  let submitMode = 'legacy-reference';
  let reason = 'legacy-reference-preserved';
  if (pilotReady) {
    if (spec.kind === 'synth') {
      submitMode = 'synth-voice-pool-candidate';
      reason = 'synth-voice-pool-candidate-owned-by-engine-skeleton';
    } else if (sampleTokenHydrated) {
      submitMode = 'sample-voice-pool-candidate';
      reason = 'sample-voice-pool-candidate-owned-by-engine-skeleton';
    } else {
      submitMode = 'sample-token-pending-legacy-reference';
      reason = 'sample-token-pending-legacy-reference-preserved';
    }
  } else {
    submitMode = 'pilot-unready-legacy-reference';
    reason = 'pilot-unready-legacy-reference-preserved';
  }

  const rawSegments = input.options?.waveStarterGestureLoopSegmentsPerBar;
  const segmentsPerBar =
    typeof rawSegments === 'number' && Number.isFinite(rawSegments)
      ? clampFinite(rawSegments, 1, 256)
      : null;
  const rawPulseIdx = input.options?.waveStarterGestureLoopPulseIndex;
  const pulseIndex =
    typeof rawPulseIdx === 'number' && Number.isFinite(rawPulseIdx)
      ? Math.max(0, Math.floor(rawPulseIdx))
      : null;
  const extendPolicy =
    input.options?.waveStarterGestureLoopExtendPolicy === 'apostrophe-safe-extend'
      ? 'apostrophe-safe-extend'
      : 'none';

  return {
    version: 1,
    engineKind: 'wave-starter-worklet-instrument-engine-skeleton',
    generatedAtIso: input.generatedAtIso,
    voiceSpecId: spec.voiceId,
    voiceKind: spec.kind,
    lane: resolveGestureLoopLane(input.options),
    sourceIntent,
    submitMode,
    pilotReady,
    legacyFallbackPreserved:
      input.options?.waveStarterGestureLoopWorkletOnly !== true &&
      input.options?.keyboardGlissandoWorkletOnly !== true,
    workletFirst: true,
    segmentClockOwnedByEngine: input.options?.waveStarterGestureLoopWorkletBridge === true,
    gestureQueueOwner: 'worklet-instrument-engine-skeleton',
    articulationOwner: 'worklet-instrument-engine-skeleton',
    voicePoolOwner:
      submitMode === 'synth-voice-pool-candidate'
        ? 'synth'
        : submitMode === 'sample-voice-pool-candidate'
          ? 'sample'
          : 'pending',
    segmentsPerBar,
    pulseIndex,
    extendPolicy,
    forceSustainExtend: input.options?.forceSustainExtend === true,
    baseFreqHz: spec.baseFreqHz,
    playbackFreqHz: spec.playbackFreqHz,
    gain: spec.gain,
    sampleBufferToken: spec.kind === 'sample' ? spec.bufferToken : null,
    sampleTokenHydrated,
    reason,
  };
}

export interface ProcessorRuntimePressureReport {
  version: number;
  reportKind: 'xensonar-wave-starter-processor-runtime-pressure-feedback';
  generatedAtIso: string;
  processorPressureState: string;
  processorPressureScore: number;
  processorQueuePressureApprox: number;
  activeSynthVoices: number;
  activeSampleVoices: number;
  acceptedRuntimeVoices: number;
  rejectedRuntimeVoices: number;
  stolenRuntimeVoices: number;
  stealFadeTailPressure: number;
  segmentClockPulseAcceptedCount: number;
  apostropheExtendAcceptedCount: number;
  renderFrameDelta: number;
  compactFeedback: boolean;
  safeForCongestionBarometer: boolean;
  detail: string;
}

export function classifyProcessorPressureState(score: number): CongestionState {
  if (score >= 0.92) return 'critical';
  if (score >= 0.72) return 'brake';
  if (score >= 0.46) return 'watch';
  return 'clear';
}

export function computeProcessorRuntimePressure(
  pilotSnapshot: WaveStarterReport | null | undefined,
  generatedAtIso: string
): ProcessorRuntimePressureReport {
  const activeSynthVoices = finiteOrZero(pilotSnapshot?.processorRuntimeActiveSynthVoices);
  const activeSampleVoices = finiteOrZero(pilotSnapshot?.processorRuntimeActiveSampleVoices);
  const acceptedRuntimeVoices =
    finiteOrZero(pilotSnapshot?.processorRuntimeSynthVoiceAcceptedCount) +
    finiteOrZero(pilotSnapshot?.processorRuntimeSampleVoiceAcceptedCount);
  const rejectedRuntimeVoices =
    finiteOrZero(pilotSnapshot?.processorRuntimeSynthVoiceRejectedCount) +
    finiteOrZero(pilotSnapshot?.processorRuntimeSampleVoiceRejectedCount);
  const stolenRuntimeVoices = finiteOrZero(pilotSnapshot?.processorRuntimeStolenVoiceCount);
  const stealFadeTailPressure = clampUnit(
    finiteOrZero(pilotSnapshot?.processorRuntimeStealFadeTailPressure)
  );
  const processorQueuePressureApprox = clampUnit(
    finiteOrZero(pilotSnapshot?.processorRuntimeQueuePressureApprox)
  );
  const poolPressure =
    clampUnit(activeSynthVoices / Math.max(1, finiteOrZero(pilotSnapshot?.synthFailoverVoicePoolMaxVoices) || 32)) *
      0.58 +
    clampUnit(activeSampleVoices / Math.max(1, finiteOrZero(pilotSnapshot?.sampleFailoverVoicePoolMaxVoices) || 16)) *
      0.42;
  const rejectRatio = clampUnit(
    rejectedRuntimeVoices / Math.max(1, acceptedRuntimeVoices + rejectedRuntimeVoices)
  );
  const renderFrameDelta = finiteOrZero(pilotSnapshot?.processorRuntimeRenderFrameDelta);
  const renderDeltaPressure = clampUnit(renderFrameDelta / 4096);
  const processorPressureScore = round3(
    Math.max(
      processorQueuePressureApprox,
      poolPressure,
      stealFadeTailPressure,
      rejectRatio * 0.65,
      renderDeltaPressure * 0.4
    )
  );

  return {
    version: 1,
    reportKind: 'xensonar-wave-starter-processor-runtime-pressure-feedback',
    generatedAtIso,
    processorPressureState:
      typeof pilotSnapshot?.processorRuntimePressureState === 'string'
        ? pilotSnapshot.processorRuntimePressureState
        : classifyProcessorPressureState(processorPressureScore),
    processorPressureScore,
    processorQueuePressureApprox,
    activeSynthVoices,
    activeSampleVoices,
    acceptedRuntimeVoices,
    rejectedRuntimeVoices,
    stolenRuntimeVoices,
    stealFadeTailPressure: round3(stealFadeTailPressure),
    segmentClockPulseAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeSegmentClockPulseAcceptedCount
    ),
    apostropheExtendAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeApostropheSafeExtendAcceptedCount
    ),
    renderFrameDelta,
    compactFeedback: true,
    safeForCongestionBarometer: true,
    detail:
      'Compact Worklet processor pressure feedback: active runtime voices, queue pressure, steal/tail pressure, and accepted/rejected runtime voices are condensed and may inform the congestion barometer without changing global attack defaults.',
  };
}

export interface ProcessorRuntimeOwnershipReport {
  version: number;
  reportKind: 'xensonar-wave-starter-worklet-processor-runtime-ownership';
  generatedAtIso: string;
  lastResult: PoolResult | null;
  pilotReady: boolean;
  processorRuntimeOwnershipEnabled: boolean;
  processorRuntimeLegacyReferencePreserved: boolean;
  processorRuntimeVoicePoolReusesExistingRenderer: boolean;
  processorOwnsGestureQueueContract: boolean;
  processorOwnsSegmentClockContract: boolean;
  processorOwnsVoicePoolRuntime: boolean;
  synthProcessorRuntimePostedCount: number;
  sampleProcessorRuntimePostedCount: number;
  synthProcessorRuntimeAcceptedCount: number;
  sampleProcessorRuntimeAcceptedCount: number;
  synthProcessorRuntimeRejectedCount: number;
  sampleProcessorRuntimeRejectedCount: number;
  segmentClockPulseAcceptedCount: number;
  apostropheSafeExtendAcceptedCount: number;
  processorRuntimeRenderFrameCount: number;
  processorRuntimeRenderFrameDelta: number;
  lastSourceIntent: string | null;
  lastLane: string | null;
  lastExtendPolicy: string | null;
  lastVoiceSpecId: string | null;
  lastRejectReason: string | null;
  processorRuntimePressure: ProcessorRuntimePressureReport;
  processorOwnedHoldSchedulerEnabled: boolean;
  processorOwnedHoldSchedulerActive: boolean;
  processorOwnedHoldGestureActiveCount: number;
  processorOwnedHoldSegmentPulseCount: number;
  processorOwnedHoldSynthVoiceCreatedCount: number;
  processorOwnedHoldGestureStartAcceptedCount: number;
  processorOwnedHoldGestureUpdateAcceptedCount: number;
  processorOwnedHoldGestureReleaseAcceptedCount: number;
  processorOwnedHoldLastGestureId: string | null;
  processorOwnedHoldLastLane: string | null;
  processorOwnedHoldLastSegmentsPerBar: number | null;
  safeBecauseLegacyFallbackRemains: boolean;
  detail: string;
}

export function buildProcessorRuntimeOwnershipReport(
  pilotSnapshot: WaveStarterReport | null | undefined,
  lastResult: PoolResult | null,
  pressure: ProcessorRuntimePressureReport,
  generatedAtIso: string
): ProcessorRuntimeOwnershipReport {
  const synthAccepted = finiteOrZero(pilotSnapshot?.processorRuntimeSynthVoiceAcceptedCount);
  const sampleAccepted = finiteOrZero(pilotSnapshot?.processorRuntimeSampleVoiceAcceptedCount);
  return {
    version: 1,
    reportKind: 'xensonar-wave-starter-worklet-processor-runtime-ownership',
    generatedAtIso,
    lastResult,
    pilotReady: isPilotSnapshotReady(pilotSnapshot),
    processorRuntimeOwnershipEnabled: pilotSnapshot?.processorRuntimeOwnershipEnabled === true,
    processorRuntimeLegacyReferencePreserved:
      pilotSnapshot?.processorRuntimeLegacyReferencePreserved === true,
    processorRuntimeVoicePoolReusesExistingRenderer:
      pilotSnapshot?.processorRuntimeVoicePoolReusesExistingRenderer === true,
    processorOwnsGestureQueueContract: true,
    processorOwnsSegmentClockContract: true,
    processorOwnsVoicePoolRuntime: synthAccepted + sampleAccepted > 0,
    synthProcessorRuntimePostedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeSynthVoicePostedCount
    ),
    sampleProcessorRuntimePostedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeSampleVoicePostedCount
    ),
    synthProcessorRuntimeAcceptedCount: synthAccepted,
    sampleProcessorRuntimeAcceptedCount: sampleAccepted,
    synthProcessorRuntimeRejectedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeSynthVoiceRejectedCount
    ),
    sampleProcessorRuntimeRejectedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeSampleVoiceRejectedCount
    ),
    segmentClockPulseAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeSegmentClockPulseAcceptedCount
    ),
    apostropheSafeExtendAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeApostropheSafeExtendAcceptedCount
    ),
    processorRuntimeRenderFrameCount: finiteOrZero(
      pilotSnapshot?.processorRuntimeRenderFrameCount
    ),
    processorRuntimeRenderFrameDelta: finiteOrZero(
      pilotSnapshot?.processorRuntimeRenderFrameDelta
    ),
    lastSourceIntent: pilotSnapshot?.processorRuntimeLastSourceIntent ?? null,
    lastLane: pilotSnapshot?.processorRuntimeLastLane ?? null,
    lastExtendPolicy: pilotSnapshot?.processorRuntimeLastExtendPolicy ?? null,
    lastVoiceSpecId: pilotSnapshot?.processorRuntimeLastVoiceSpecId ?? null,
    lastRejectReason: pilotSnapshot?.processorRuntimeLastRejectReason ?? null,
    processorRuntimePressure: pressure,
    processorOwnedHoldSchedulerEnabled:
      pilotSnapshot?.processorOwnedHoldSchedulerEnabled === true,
    processorOwnedHoldSchedulerActive:
      pilotSnapshot?.processorOwnedHoldSchedulerActive === true,
    processorOwnedHoldGestureActiveCount: finiteOrZero(
      pilotSnapshot?.processorOwnedHoldGestureActiveCount
    ),
    processorOwnedHoldSegmentPulseCount: finiteOrZero(
      pilotSnapshot?.processorOwnedHoldSegmentPulseCount
    ),
    processorOwnedHoldSynthVoiceCreatedCount: finiteOrZero(
      pilotSnapshot?.processorOwnedHoldSynthVoiceCreatedCount
    ),
    processorOwnedHoldGestureStartAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorOwnedHoldGestureStartAcceptedCount
    ),
    processorOwnedHoldGestureUpdateAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorOwnedHoldGestureUpdateAcceptedCount
    ),
    processorOwnedHoldGestureReleaseAcceptedCount: finiteOrZero(
      pilotSnapshot?.processorOwnedHoldGestureReleaseAcceptedCount
    ),
    processorOwnedHoldLastGestureId: pilotSnapshot?.processorOwnedHoldLastGestureId ?? null,
    processorOwnedHoldLastLane: pilotSnapshot?.processorOwnedHoldLastLane ?? null,
    processorOwnedHoldLastSegmentsPerBar:
      pilotSnapshot?.processorOwnedHoldLastSegmentsPerBar ?? null,
    safeBecauseLegacyFallbackRemains: true,
    detail:
      'Wave Starter Gesture-/Keyboard-VoiceSpecs use explicit processor-runtime voice messages. The processor owns the voice-pool runtime contract and segment-clock metadata while reusing the proven synth/sample renderer; Legacy remains fail-open until the processor path is confirmed by auditory forensics.',
  };
}

export function isWorkletOnlyRequested(options: WaveAttackOptions | null | undefined): boolean {
  return Boolean(
    options?.keyboardGlissandoWorkletOnly || options?.waveStarterGestureLoopWorkletOnly
  );
}

export function isRuntimeSubmission(submission: EngineSubmission | null | undefined): boolean {
  return Boolean(
    submission &&
      (submission.sourceIntent === 'hold-gesture-loop' ||
        submission.sourceIntent === 'keyboard-glissando')
  );
}

export interface VoicePoolRuntimeResultInput {
  decision: string;
  reason: string;
  handledByWorklet: boolean;
  allowLegacyFallback: boolean;
  voiceSpec: WaveVoiceSpec | null;
  submission: EngineSubmission | null;
  pilotReady?: boolean;
  sampleTokenHydrated?: boolean;
  workletOnlyRequested?: boolean;
  synthMaxVoices: number;
  sampleMaxVoices: number;
  stealFadeMaxTails: number;
  generatedAtIso: string;
}

export function buildVoicePoolRuntimeResult(input: VoicePoolRuntimeResultInput): PoolResult {
  const sub = input.submission ?? null;
  const runtimeSub = isRuntimeSubmission(sub);
  return {
    version: 1,
    reportKind: 'xensonar-wave-starter-worklet-voice-pool-runtime-result',
    generatedAtIso: input.generatedAtIso,
    decision: input.decision,
    handledByWorklet: input.handledByWorklet,
    allowLegacyFallback: input.allowLegacyFallback,
    voiceSpecId: input.voiceSpec?.voiceId ?? null,
    voiceKind: input.voiceSpec?.kind ?? null,
    lane: sub?.lane ?? null,
    sourceIntent: sub?.sourceIntent ?? null,
    runtimeOwnsQueue: runtimeSub,
    runtimeOwnsVoicePool: input.handledByWorklet,
    runtimeOwnsBoundedQueue: runtimeSub,
    runtimeOwnsStealFadeTail: input.handledByWorklet,
    runtimeOwnsSegmentClock: sub?.segmentClockOwnedByEngine === true,
    synthMaxVoices: input.synthMaxVoices,
    sampleMaxVoices: input.sampleMaxVoices,
    stealFadeMaxTails: input.stealFadeMaxTails,
    pilotReady: input.pilotReady === true,
    sampleTokenHydrated: input.sampleTokenHydrated === true,
    legacyFallbackPreserved: input.allowLegacyFallback,
    workletOnlyRequested: input.workletOnlyRequested === true,
    forceSustainExtend: sub?.forceSustainExtend === true,
    processorRuntimeOwnership: input.handledByWorklet && runtimeSub,
    processorRuntimeMessageType:
      input.handledByWorklet && input.voiceSpec?.kind === 'sample'
        ? 'wave-starter-sample-processor-runtime-voice'
        : input.handledByWorklet && input.voiceSpec?.kind === 'synth'
          ? 'wave-starter-synth-processor-runtime-voice'
          : null,
    processorRuntimeSegmentClockOwned:
      sub?.segmentClockOwnedByEngine === true && input.handledByWorklet,
    processorRuntimeExtendPolicy: sub?.extendPolicy ?? null,
    reason: input.reason,
  };
}

export function buildProcessorRuntimeMeta(submission: EngineSubmission): VoiceOwnership {
  return {
    sourceIntent: submission.sourceIntent,
    lane: submission.lane,
    extendPolicy: submission.extendPolicy,
    segmentClockOwnedByProcessor: submission.segmentClockOwnedByEngine === true,
    forceSustainExtend: submission.forceSustainExtend === true,
  };
}

export function hasWorkletBridgeOptions(options: WaveAttackOptions | null | undefined): boolean {
  return (
    options?.keyboardGlissandoWorkletDirect === true ||
    options?.keyboardGlissandoWorkletOnly === true ||
    options?.waveStarterGestureLoopWorkletBridge === true ||
    options?.waveStarterGestureLoopWorkletOnly === true ||
    options?.waveStarterInstrumentEngineSkeleton === true ||
    options?.synthWorkletFailoverCandidate === true ||
    options?.sampleWorkletFailoverCandidate === true
  );
}

export function isDeferredOrBridgeAttack(options: WaveAttackOptions | null | undefined): boolean {
  return (
    options?.fromDeferredSlot === true ||
    options?.waveStarterGestureLoopWorkletBridge === true ||
    options?.waveStarterGestureLoopWorkletOnly === true ||
    options?.synthWorkletFailoverCandidate === true ||
    options?.sampleWorkletFailoverCandidate === true
  );
}

export function isKeyboardGestureAttack(options: WaveAttackOptions | null | undefined): boolean {
  return (
    options?.keyboardGestureSource === 'keyboard-direct' ||
    options?.keyboardGestureSource === 'keyboard-glissando'
  );
}

export function buildLegacyDirectGateOptions(
  options: WaveAttackOptions | null | undefined
): WaveAttackOptions {
  return {
    legacy9061DirectGate: true,
    touchGain: options?.touchGain,
    touchBright: options?.touchBright,
    holdSession: options?.holdSession,
    holdTimbreLane: options?.holdTimbreLane,
    waveLaunchX: options?.waveLaunchX,
    requestedAtMs: options?.requestedAtMs,
    traceId: options?.traceId,
    entrophonWaveActive: options?.entrophonWaveActive,
    waveStarterGestureLoopLane: options?.waveStarterGestureLoopLane,
    forceSustainExtend: options?.forceSustainExtend,
    waveStarterPresetOverride: options?.waveStarterPresetOverride,
    keyboardGestureSource: options?.keyboardGestureSource,
    nodalHoldKeyId: options?.nodalHoldKeyId,
    nodalExpressiveHoldOneShot: options?.nodalExpressiveHoldOneShot,
    nodalHoldGestureEpochMs: options?.nodalHoldGestureEpochMs,
    nodalHoldIntervalMs: options?.nodalHoldIntervalMs,
    nodalHoldStartAtMs: options?.nodalHoldStartAtMs,
    nodalHoldClock: options?.nodalHoldClock,
  };
}

/* ── 3. Gesture Loop Bridge Decision & Hold Path Forensics ────────────────────────────────── */

export function resolveHoldGestureSourceIntent(
  lane: HoldLane
): 'keyboard-hold-gesture-loop' | 'enter-hold-gesture-loop' {
  return lane === 'klaviatur' ? 'keyboard-hold-gesture-loop' : 'enter-hold-gesture-loop';
}

export interface GestureLoopBridgeDecisionInput {
  pulse: HoldPulse;
  pressureBias: number;
  processorPressureScore: number;
  activeScheduledToneCount: number;
  audioReadyForPreview?: boolean;
  generatedAtIso: string;
}

export interface GestureLoopBridgeDecisionBundle {
  congestionDecision: CongestionDecision;
  bridgeDecision: GestureLoopDecision;
}

export function buildGestureLoopBridgeDecision(
  input: GestureLoopBridgeDecisionInput
): GestureLoopBridgeDecisionBundle {
  const pulse = input.pulse;
  const forceSustainExtend =
    pulse.extendPolicy === 'apostrophe-safe-extend' || pulse.sustainExtendActive === true;
  const sourceIntent = resolveHoldGestureSourceIntent(pulse.lane);
  const pressureBias = clampFinite(
    Math.max(input.pressureBias, clampUnit(input.processorPressureScore)),
    0,
    1
  );
  const activeCount = Math.max(
    0,
    Math.floor(Number.isFinite(input.activeScheduledToneCount) ? input.activeScheduledToneCount : 0)
  );
  const congestionDecision = buildCongestionDecision({
    pressureBias,
    activeScheduledToneCount: activeCount,
    isKeyboardGlissando: pulse.lane === 'klaviatur',
    isRepeat: true,
    audioReadyForPreview: input.audioReadyForPreview !== false,
  });

  if (!forceSustainExtend) {
    const microReason = `hold-gesture-loop-9061-direct-pulse:${sourceIntent}`;
    const options: WaveAttackOptions = {
      legacy9061DirectGate: true,
      microReason,
      forceSustainExtend: false,
      keyboardGestureSource: pulse.lane === 'klaviatur' ? 'keyboard-direct' : undefined,
      waveStarterGestureLoopLane: pulse.lane,
      waveStarterGestureLoopPulseIndex: pulse.pulseIndex,
      waveStarterGestureLoopSegmentsPerBar: pulse.segmentsPerBar,
      waveStarterGestureLoopExtendPolicy: pulse.extendPolicy,
    };
    return {
      congestionDecision,
      bridgeDecision: {
        version: 1,
        reportKind: 'xensonar-wave-starter-gesture-loop-worklet-bridge',
        generatedAtIso: input.generatedAtIso,
        lane: pulse.lane,
        keyId: pulse.keyId,
        pulseIndex: pulse.pulseIndex,
        segmentsPerBar: pulse.segmentsPerBar,
        intervalMs: pulse.intervalMs,
        targetHz: pulse.targetHz,
        congestionState: congestionDecision.state,
        congestionBrakeReason: congestionDecision.reason,
        pressureBias,
        activeScheduledToneCount: activeCount,
        workletBridge: false,
        workletFirst: false,
        legacyFallbackPreserved: true,
        specialPathAllowed: true,
        isolatedOffReason: null,
        forceSustainExtend: false,
        extendPolicy: pulse.extendPolicy,
        sourceIntent,
        microReason,
        options,
      },
    };
  }

  const microReason = `hold-gesture-loop-worklet-bridge:${sourceIntent}:apostrophe-safe-extend`;
  const options: WaveAttackOptions = {
    microOrchestrated: true,
    microReason,
    microGainScale: congestionDecision.gainScale,
    microVoiceDemandMul: congestionDecision.voiceDemandMul,
    microAttackSoftening: congestionDecision.attackSoftening,
    congestionBrakeState: congestionDecision.state,
    congestionBrakeReason: congestionDecision.reason,
    attackIntegrityPreserved: true,
    forceSustainExtend,
    keyboardGestureSource: 'apostrophe-hold',
    waveStarterGestureLoopWorkletBridge: true,
    waveStarterGestureLoopWorkletOnly: false,
    waveStarterInstrumentEngineSkeleton: true,
    waveStarterInstrumentEngineSource: 'hold-gesture-loop',
    waveStarterInstrumentEngineSegmentClock: true,
    waveStarterGestureLoopLane: pulse.lane,
    waveStarterGestureLoopPulseIndex: pulse.pulseIndex,
    waveStarterGestureLoopSegmentsPerBar: pulse.segmentsPerBar,
    waveStarterGestureLoopExtendPolicy: pulse.extendPolicy,
  };
  return {
    congestionDecision,
    bridgeDecision: {
      version: 1,
      reportKind: 'xensonar-wave-starter-gesture-loop-worklet-bridge',
      generatedAtIso: input.generatedAtIso,
      lane: pulse.lane,
      keyId: pulse.keyId,
      pulseIndex: pulse.pulseIndex,
      segmentsPerBar: pulse.segmentsPerBar,
      intervalMs: pulse.intervalMs,
      targetHz: pulse.targetHz,
      congestionState: congestionDecision.state,
      congestionBrakeReason: congestionDecision.reason,
      pressureBias,
      activeScheduledToneCount: activeCount,
      workletBridge: true,
      workletFirst: true,
      legacyFallbackPreserved: true,
      specialPathAllowed: true,
      isolatedOffReason: null,
      forceSustainExtend,
      extendPolicy: pulse.extendPolicy,
      sourceIntent,
      microReason,
      options,
    },
  };
}

export type BrowserFamily = 'firefox' | 'opera' | 'chromium' | 'safari' | 'unknown';

export function classifyBrowserFamily(userAgent: string): BrowserFamily {
  const lowered = userAgent.toLowerCase();
  if (lowered.includes('firefox')) return 'firefox';
  if (lowered.includes('opr/') || lowered.includes('opera')) return 'opera';
  if (lowered.includes('edg/') || lowered.includes('chrome') || lowered.includes('chromium')) {
    return 'chromium';
  }
  if (lowered.includes('safari')) return 'safari';
  return 'unknown';
}

export interface HoldGestureSummary {
  lane: HoldLane;
  keyId: string;
  active: boolean;
  targetHz: number | null;
  segmentsPerBar: number;
  intervalMs: number;
  pulseCount: number;
  repeatUpdateCount: number;
  nextPulseInMs: number | null;
  articulation: string;
  extendPolicy: string;
  sustainExtendActive: boolean;
  sustainExtendLatched: boolean;
}

export interface HoldLaneStateSummary {
  immediateHitCount: number;
  loopPulseCount: number;
  repeatAbsorbedCount: number;
  releaseCount: number;
  skippedCatchupCount: number;
  patternMutedPulseCount: number;
  activeGestureCount: number;
  activeByLane: { wellenstart: number; klaviatur: number };
  gestures: HoldGestureSummary[];
}

export function summarizeHoldGesture(gesture: HoldGesture, nowMs: number): HoldGestureSummary {
  const numOrZero = (v: number): number => (Number.isFinite(v) ? v : 0);
  return {
    lane: gesture.lane,
    keyId: gesture.keyId,
    active: gesture.active,
    targetHz: Number.isFinite(gesture.targetHz ?? NaN) ? gesture.targetHz : null,
    segmentsPerBar: numOrZero(gesture.segmentsPerBar),
    intervalMs: numOrZero(gesture.intervalMs),
    pulseCount: numOrZero(gesture.pulseCount),
    repeatUpdateCount: numOrZero(gesture.repeatUpdateCount),
    nextPulseInMs: Number.isFinite(gesture.nextPulseAtMs)
      ? Math.max(0, gesture.nextPulseAtMs - nowMs)
      : null,
    articulation: gesture.articulation,
    extendPolicy: gesture.extendPolicy,
    sustainExtendActive: gesture.sustainExtendActive,
    sustainExtendLatched: gesture.sustainExtendLatched,
  };
}

export function summarizeHoldLaneState(state: HoldGestures, nowMs: number): HoldLaneStateSummary {
  const lanes: readonly HoldLane[] = ['wellenstart', 'klaviatur'];
  const gestures: HoldGestureSummary[] = [];
  for (const lane of lanes) {
    for (const gesture of Object.values(state.gestures[lane])) {
      gestures.push(summarizeHoldGesture(gesture, nowMs));
    }
  }
  let wellenstartActive = 0;
  let klaviaturActive = 0;
  for (const item of gestures) {
    if (!item.active) continue;
    if (item.lane === 'wellenstart') wellenstartActive += 1;
    else klaviaturActive += 1;
  }
  return {
    immediateHitCount: state.immediateHitCount,
    loopPulseCount: state.loopPulseCount,
    repeatAbsorbedCount: state.repeatAbsorbedCount,
    releaseCount: state.releaseCount,
    skippedCatchupCount: state.skippedCatchupCount,
    patternMutedPulseCount: state.patternMutedPulseCount,
    activeGestureCount: wellenstartActive + klaviaturActive,
    activeByLane: {
      wellenstart: wellenstartActive,
      klaviatur: klaviaturActive,
    },
    gestures,
  };
}

export interface InferHoldPathInput {
  phase: string;
  specialPathAllowed: boolean;
  bridgeDecision: GestureLoopDecision | null;
  instrumentEngineReport: { lastSubmission?: { sourceIntent?: string } | null } | null;
  processorOwnershipReport: {
    processorOwnedHoldGestureActiveCount?: number;
    processorOwnedHoldSegmentPulseCount?: number;
    processorOwnedHoldSynthVoiceCreatedCount?: number;
  } | null;
}

export function inferHoldPath(input: InferHoldPathInput): string {
  if (!input.specialPathAllowed) return 'hold-special-path-disabled';
  if (!input.bridgeDecision && input.phase !== 'segment-pulse') return 'not-yet-observed';
  if (input.bridgeDecision && !input.bridgeDecision.workletBridge) {
    return 'legacy-or-direct-hold-reference';
  }
  const proc = input.processorOwnershipReport;
  if (
    (proc?.processorOwnedHoldGestureActiveCount ?? 0) > 0 ||
    (proc?.processorOwnedHoldSegmentPulseCount ?? 0) > 0 ||
    (proc?.processorOwnedHoldSynthVoiceCreatedCount ?? 0) > 0
  ) {
    return 'worklet-processor-owned-hold';
  }
  if (input.instrumentEngineReport?.lastSubmission?.sourceIntent === 'hold-gesture-loop') {
    return 'worklet-instrument-engine-submission';
  }
  if (input.bridgeDecision?.workletBridge) {
    return input.bridgeDecision.legacyFallbackPreserved
      ? 'gesture-loop-bridge-with-legacy-fallback'
      : 'gesture-loop-bridge-worklet-only';
  }
  return 'legacy-or-direct-hold-reference';
}

export interface HoldForensicsDetailInput {
  browserFamily: string;
  phase: string;
  inferredHoldPath: string;
  lastPulse?: { lane?: string; extendPolicy?: string } | null;
  lastFrame?: { lane?: string; extendPolicy?: string } | null;
  lastBridgeDecision?: { lane?: string; extendPolicy?: string } | null;
}

export function formatHoldForensicsDetail(input: HoldForensicsDetailInput): string {
  const lane =
    input.lastPulse?.lane ?? input.lastFrame?.lane ?? input.lastBridgeDecision?.lane ?? 'none';
  const extendPolicy =
    input.lastPulse?.extendPolicy ??
    input.lastFrame?.extendPolicy ??
    input.lastBridgeDecision?.extendPolicy ??
    'none';
  return `${input.browserFamily} · ${input.phase} · ${input.inferredHoldPath} · lane ${lane} · extend ${extendPolicy}`;
}

/* ── 4. Entrophon Wave Pressure & Voice Budget Pruning ────────────────────────────────────── */

export const ENTROPHON_WAVE_LIMITS = Object.freeze({
  activeVoiceCostCap: 22,
  recentCostCap: 18,
  burstCountCap: 4,
  recentWindowMs: 58,
  burstWindowMs: 22,
});

export function pruneRecentEntrophonWaveStartsInPlace(
  state: EntrophonWaveStarts,
  nowMs: number
): void {
  const list = state.recentEntrophonWaveStarts;
  const cutoff = nowMs - ENTROPHON_WAVE_LIMITS.recentWindowMs;
  let dropCount = 0;
  while (dropCount < list.length && list[dropCount].atMs < cutoff) {
    dropCount += 1;
  }
  if (dropCount > 0) list.splice(0, dropCount);
}

export function sumRecentEntrophonWaveCost(
  state: EntrophonWaveStarts,
  nowMs: number,
  windowMs: number
): number {
  const cutoff = nowMs - windowMs;
  let sum = 0;
  const list = state.recentEntrophonWaveStarts;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].atMs >= cutoff) sum += list[i].cost;
  }
  return sum;
}

export function countRecentEntrophonWaveStarts(
  state: EntrophonWaveStarts,
  nowMs: number,
  windowMs: number
): number {
  const cutoff = nowMs - windowMs;
  let count = 0;
  const list = state.recentEntrophonWaveStarts;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].atMs >= cutoff) count += 1;
  }
  return count;
}

export function computeEntrophonWavePressure(state: EntrophonWaveStarts, nowMs: number): number {
  pruneRecentEntrophonWaveStartsInPlace(state, nowMs);
  const activeRatio = state.activeEntrophonWaveVoiceCost / ENTROPHON_WAVE_LIMITS.activeVoiceCostCap;
  const recentCostRatio =
    sumRecentEntrophonWaveCost(state, nowMs, ENTROPHON_WAVE_LIMITS.recentWindowMs) /
    ENTROPHON_WAVE_LIMITS.recentCostCap;
  const burstRatio =
    countRecentEntrophonWaveStarts(state, nowMs, ENTROPHON_WAVE_LIMITS.burstWindowMs) /
    ENTROPHON_WAVE_LIMITS.burstCountCap;
  return clampNumLo(Math.max(activeRatio, recentCostRatio, burstRatio), 0, 1.75);
}

export function recordEntrophonWaveStart(
  state: EntrophonWaveStarts,
  cost: number,
  nowMs: number
): void {
  pruneRecentEntrophonWaveStartsInPlace(state, nowMs);
  state.recentEntrophonWaveStarts.push({ atMs: nowMs, cost: Math.max(0, cost) });
}

export interface EntrophonPartialDropInput {
  state: EntrophonWaveStarts;
  pressure: number;
  prominence: number;
  offsetSec: number;
  nowMs: number;
}

export function shouldDropEntrophonPartial(input: EntrophonPartialDropInput): boolean {
  const burstCount = countRecentEntrophonWaveStarts(
    input.state,
    input.nowMs,
    ENTROPHON_WAVE_LIMITS.burstWindowMs
  );
  return (
    (input.pressure >= 1.08 && input.prominence < 0.92) ||
    (input.pressure >= 0.82 && input.prominence < 0.62) ||
    (burstCount >= 2 && input.offsetSec > 0.002 && input.prominence < 0.78) ||
    (burstCount >= 4 && input.offsetSec > 0 && input.prominence < 0.96)
  );
}

export function resolveEntrophonWaveGainScale(pressure: number): number {
  if (pressure >= 0.82) return 0.46;
  if (pressure >= 0.58) return 0.58;
  if (pressure >= 0.36) return 0.72;
  if (pressure >= 0.18) return 0.86;
  return 1;
}

export function planEntrophonVoiceUnderPressure(
  sound: Pick<EntrophonSound, 'tunedFreq' | 'oscillatorFreqs' | 'colorFreqs'>,
  pressure: number
): EntrophonLayers {
  const oscLen = sound.oscillatorFreqs.length;
  const targetOscCount =
    pressure >= 0.5 ? 1 : pressure >= 0.32 ? 2 : pressure >= 0.18 ? Math.min(3, oscLen) : oscLen;
  const targetColorCount = pressure >= 0.22 ? 0 : pressure >= 0.1 ? 1 : sound.colorFreqs.length;
  const delayScale = pressure >= 0.2 ? 0 : pressure >= 0.12 ? 0.25 : pressure >= 0.06 ? 0.62 : 1;

  let baseFreqs: number[];
  if (targetOscCount >= oscLen) {
    baseFreqs = sound.oscillatorFreqs;
  } else if (targetOscCount === 1) {
    baseFreqs = [sound.tunedFreq];
  } else {
    const low = sound.oscillatorFreqs[0];
    const high = sound.oscillatorFreqs[oscLen - 1];
    baseFreqs = Array.from({ length: targetOscCount }, (_, idx) =>
      low * Math.pow(high / low, idx / (targetOscCount - 1))
    );
  }

  return {
    baseFreqs,
    colorFreqs: sound.colorFreqs.slice(0, Math.max(0, targetColorCount)),
    delayScale,
    pressure,
  };
}

export function computeEntrophonWaveVoiceCost(
  oscillatorCount: number,
  delayActive: boolean
): number {
  return oscillatorCount + (delayActive ? 1.35 : 0);
}

/* ── 5. Binary C11 Record Layout & Core Tone Plan Validation ──────────────────────────────── */

export const CORE_TONE_LAYOUT = Object.freeze({
  VERSION: 1,
  KIND: 1,
  WORDS: 64,
  BYTES: 256,
  MAX_TONES: 8,
  SLOT_STRIDE: 7,
});

export const CORE_TONE_OFFSETS = Object.freeze({
  META: 0,
  TOKEN: 1,
  EPOCH: 2,
  FRAME_LO: 3,
  FRAME_HI: 4,
  TONE_COUNT: 5,
  EVENT_ID: 6,
  TONES: 8,
});

export const CORE_TONE_FIELD_OFFSETS = Object.freeze({
  FREQ_HZ: 0,
  GAIN: 1,
  CUTOFF_HZ: 2,
  RESONANCE: 3,
  DELAY_FRAMES: 4,
  DURATION_FRAMES: 5,
  WAVEFORM: 6,
});

export const ENTROPHON_RECORD_LIMITS = Object.freeze({
  VERSION: 1,
  KIND: 2,
  MAX_BASE_FREQS: 6,
  MAX_COLOR_FREQS: 3,
  MAX_AUX_ROUTES: 6,
  MAX_DELAY_FRAMES: 16384,
});

export interface EntrophonRecordOffsets {
  readonly META: number;
  readonly TOKEN: number;
  readonly EPOCH: number;
  readonly FRAME_LO: number;
  readonly FRAME_HI: number;
  readonly BASE_COUNT: number;
  readonly COLOR_COUNT: number;
  readonly FLAGS: number;
  readonly BASE_FREQS: number;
  readonly COLOR_FREQS: number;
  readonly COLOR_GAINS: number;
  readonly PEAK_GAIN: number;
  readonly SUSTAIN_GAIN: number;
  readonly ATTACK_FRAMES: number;
  readonly DECAY_FRAMES: number;
  readonly RELEASE_START_FRAMES: number;
  readonly RELEASE_FRAMES: number;
  readonly STOP_AFTER_FRAMES: number;
  readonly PITCH_BEND_MUL: number;
  readonly PITCH_BEND_FRAMES: number;
  readonly FILTER_START_HZ: number;
  readonly FILTER_PEAK_HZ: number;
  readonly FILTER_END_HZ: number;
  readonly FILTER_ATTACK_FRAMES: number;
  readonly FILTER_DECAY_FRAMES: number;
  readonly FILTER_Q: number;
  readonly PRE_DRIVE_GAIN: number;
  readonly DRIVE_AMOUNT: number;
  readonly BODY_FREQ_HZ: number;
  readonly BODY_Q: number;
  readonly BODY_GAIN: number;
  readonly DELAY_FRAMES: number;
  readonly DELAY_WET_GAIN: number;
  readonly DELAY_FEEDBACK: number;
  readonly NORMALIZATION_GAIN: number;
  readonly AUX_ROUTE_MASK: number;
  readonly EVENT_ID: number;
}

export const ENTROPHON_RECORD_OFFSETS: EntrophonRecordOffsets = Object.freeze({
  META: 0,
  TOKEN: 1,
  EPOCH: 2,
  FRAME_LO: 3,
  FRAME_HI: 4,
  BASE_COUNT: 5,
  COLOR_COUNT: 6,
  FLAGS: 7,
  BASE_FREQS: 8,
  COLOR_FREQS: 14,
  COLOR_GAINS: 17,
  PEAK_GAIN: 20,
  SUSTAIN_GAIN: 21,
  ATTACK_FRAMES: 22,
  DECAY_FRAMES: 23,
  RELEASE_START_FRAMES: 24,
  RELEASE_FRAMES: 25,
  STOP_AFTER_FRAMES: 26,
  PITCH_BEND_MUL: 27,
  PITCH_BEND_FRAMES: 28,
  FILTER_START_HZ: 29,
  FILTER_PEAK_HZ: 30,
  FILTER_END_HZ: 31,
  FILTER_ATTACK_FRAMES: 32,
  FILTER_DECAY_FRAMES: 33,
  FILTER_Q: 34,
  PRE_DRIVE_GAIN: 35,
  DRIVE_AMOUNT: 36,
  BODY_FREQ_HZ: 37,
  BODY_Q: 38,
  BODY_GAIN: 39,
  DELAY_FRAMES: 40,
  DELAY_WET_GAIN: 41,
  DELAY_FEEDBACK: 42,
  NORMALIZATION_GAIN: 43,
  AUX_ROUTE_MASK: 44,
  EVENT_ID: 45,
});

export const CORE_WAVEFORM_CODES: Readonly<Record<string, number>> = Object.freeze({
  sine: 0,
  triangle: 1,
  sawtooth: 2,
  square: 3,
});

export function encodeCoreMetaWord(flags = 0): number {
  return (
    ((CORE_TONE_LAYOUT.KIND & 255) |
      ((CORE_TONE_LAYOUT.VERSION & 255) << 8) |
      ((flags & 65535) << 16)) >>>
    0
  );
}

export function splitU64ToU32Pair(value: number | bigint): [number, number] {
  const big = typeof value === 'bigint' ? value : BigInt(Math.trunc(value));
  if (big < 0n || big > 0xffffffffffffffffn) {
    throw new RangeError('u64 out of range');
  }
  return [Number(big & 0xffffffffn) >>> 0, Number((big >> 32n) & 0xffffffffn) >>> 0];
}

export function validateU32(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 0 || value > 4294967295) {
    throw new RangeError(label);
  }
  return value >>> 0;
}

export function validateFinite(value: number, label: string): number {
  if (!Number.isFinite(value)) throw new RangeError(label);
  return value;
}

export function validatePositiveFinite(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(label);
  return value;
}

export function encodeEntrophonBinaryRecord(
  u32: Uint32Array,
  f32: Float32Array,
  record: EntrophonRecord
): Uint32Array {
  if (record.baseFreqs.length < 1 || record.baseFreqs.length > ENTROPHON_RECORD_LIMITS.MAX_BASE_FREQS) {
    throw new RangeError('baseFreqs');
  }
  if (
    record.colorFreqs.length > ENTROPHON_RECORD_LIMITS.MAX_COLOR_FREQS ||
    record.colorGains.length < record.colorFreqs.length
  ) {
    throw new RangeError('colorFreqs');
  }
  if (!Number.isInteger(record.waveform) || record.waveform < 0 || record.waveform > 3) {
    throw new RangeError('waveform');
  }
  if (!Number.isInteger(record.filterType) || record.filterType < 0 || record.filterType > 3) {
    throw new RangeError('filterType');
  }
  const auxMask = validateU32(record.auxRouteMask, 'auxRouteMask');
  if (auxMask & -64) throw new RangeError('auxRouteMask');
  if (record.delayFrames < 0 || record.delayFrames >= ENTROPHON_RECORD_LIMITS.MAX_DELAY_FRAMES) {
    throw new RangeError('delayFrames');
  }

  const O = ENTROPHON_RECORD_OFFSETS;
  u32.fill(0);
  u32[O.META] =
    ((ENTROPHON_RECORD_LIMITS.KIND & 255) | ((ENTROPHON_RECORD_LIMITS.VERSION & 255) << 8)) >>> 0;
  u32[O.TOKEN] = validateU32(record.token, 'token');
  u32[O.EPOCH] = validateU32(record.epoch, 'epoch');
  const [frameLo, frameHi] = splitU64ToU32Pair(record.frame);
  u32[O.FRAME_LO] = frameLo;
  u32[O.FRAME_HI] = frameHi;
  u32[O.BASE_COUNT] = record.baseFreqs.length;
  u32[O.COLOR_COUNT] = record.colorFreqs.length;
  u32[O.FLAGS] =
    ((record.waveform & 255) | ((record.filterType & 255) << 8) | (record.held ? 65536 : 0)) >>> 0;

  for (let i = 0; i < record.baseFreqs.length; i += 1) {
    f32[O.BASE_FREQS + i] = validatePositiveFinite(record.baseFreqs[i], `baseFreqs[${i}]`);
  }
  for (let i = 0; i < record.colorFreqs.length; i += 1) {
    f32[O.COLOR_FREQS + i] = validatePositiveFinite(record.colorFreqs[i], `colorFreqs[${i}]`);
    f32[O.COLOR_GAINS + i] = validateFinite(record.colorGains[i], `colorGains[${i}]`);
  }

  f32[O.PEAK_GAIN] = validatePositiveFinite(record.peakGain, 'peakGain');
  f32[O.SUSTAIN_GAIN] = validateFinite(record.sustainGain, 'sustainGain');
  u32[O.ATTACK_FRAMES] = validateU32(record.attackFrames, 'attackFrames');
  u32[O.DECAY_FRAMES] = validateU32(record.decayFrames, 'decayFrames');
  u32[O.RELEASE_START_FRAMES] = validateU32(record.releaseStartFrames, 'releaseStartFrames');
  u32[O.RELEASE_FRAMES] = validateU32(record.releaseFrames, 'releaseFrames');
  u32[O.STOP_AFTER_FRAMES] = validateU32(record.stopAfterFrames, 'stopAfterFrames');
  f32[O.PITCH_BEND_MUL] = validatePositiveFinite(record.pitchBendMul, 'pitchBendMul');
  u32[O.PITCH_BEND_FRAMES] = validateU32(record.pitchBendFrames, 'pitchBendFrames');
  f32[O.FILTER_START_HZ] = validatePositiveFinite(record.filterStartHz, 'filterStartHz');
  f32[O.FILTER_PEAK_HZ] = validatePositiveFinite(record.filterPeakHz, 'filterPeakHz');
  f32[O.FILTER_END_HZ] = validatePositiveFinite(record.filterEndHz, 'filterEndHz');
  u32[O.FILTER_ATTACK_FRAMES] = validateU32(record.filterAttackFrames, 'filterAttackFrames');
  u32[O.FILTER_DECAY_FRAMES] = validateU32(record.filterDecayFrames, 'filterDecayFrames');
  f32[O.FILTER_Q] = validatePositiveFinite(record.filterQ, 'filterQ');
  f32[O.PRE_DRIVE_GAIN] = validateFinite(record.preDriveGain, 'preDriveGain');
  f32[O.DRIVE_AMOUNT] = validateFinite(record.driveAmount, 'driveAmount');
  f32[O.BODY_FREQ_HZ] = validatePositiveFinite(record.bodyFreqHz, 'bodyFreqHz');
  f32[O.BODY_Q] = validatePositiveFinite(record.bodyQ, 'bodyQ');
  f32[O.BODY_GAIN] = validateFinite(record.bodyGain, 'bodyGain');
  u32[O.DELAY_FRAMES] = validateU32(record.delayFrames, 'delayFrames');
  f32[O.DELAY_WET_GAIN] = validateFinite(record.delayWetGain, 'delayWetGain');
  f32[O.DELAY_FEEDBACK] = validateFinite(record.delayFeedback, 'delayFeedback');
  f32[O.NORMALIZATION_GAIN] = validatePositiveFinite(record.normalizationGain, 'normalizationGain');
  u32[O.AUX_ROUTE_MASK] = auxMask;
  u32[O.EVENT_ID] = validateU32(record.eventId ?? 0, 'eventId');
  return u32;
}

export interface CoreTonePlanEligibilityInput {
  gradientAmount: number;
  overtonesEnabled: boolean;
  overtoneLabels: readonly string[];
  overtoneAmounts: Readonly<Record<string, number>>;
  overtoneMode: string;
  presetVoiceCount: number;
  swellBlend: number;
}

export type CoreTonePlanEligibilityResult =
  | { ok: true; toneCount: number }
  | { ok: false; reason: 'custom-gradient-graph' | 'overtone-arp' | 'tone-capacity'; toneCount: number };

export function evaluateCoreTonePlanEligibility(
  input: CoreTonePlanEligibilityInput
): CoreTonePlanEligibilityResult {
  if (input.gradientAmount > 0.018) {
    return { ok: false, reason: 'custom-gradient-graph', toneCount: 0 };
  }
  let overtoneCount = 0;
  if (input.overtonesEnabled) {
    for (let i = 0; i < input.overtoneLabels.length; i += 1) {
      const amount = Number(input.overtoneAmounts[input.overtoneLabels[i]] ?? 0);
      if (Number.isFinite(amount) && amount > 0.001) {
        overtoneCount += 1;
      }
    }
  }
  if (overtoneCount > 0 && input.overtoneMode !== 'direct') {
    return { ok: false, reason: 'overtone-arp', toneCount: 0 };
  }
  const directOvertones = input.overtoneMode === 'direct' ? overtoneCount : 0;
  const swellVoices = input.swellBlend > 0.02 ? 1 : 0;
  const toneCount = input.presetVoiceCount + directOvertones + swellVoices;
  if (toneCount < 1 || toneCount > CORE_TONE_LAYOUT.MAX_TONES) {
    return { ok: false, reason: 'tone-capacity', toneCount };
  }
  return { ok: true, toneCount };
}

export interface PresetVoiceSpecEntry {
  freqMul: number;
  gainMul: number;
  delay: number;
  duration: number;
  waveform: string;
  resonance: number;
  cutoffHz: number;
  prominence?: number;
}

export interface CoreTonePlanPayload {
  version: number;
  kind: 'xensonar-wave-starter-core-tone-plan';
  semanticSource: 'wave-starter-synth-preset-v1';
  manifestVersion: string | number;
  parity: 'parameter-plan-parity-core-v1';
  presetId: string;
  playbackFreqHz: number;
  peak: number;
  tones: CoreTone[];
  excludedFromParity: string[];
}

export function buildCoreTonePlanPayload(input: {
  presetId: string;
  playbackFreqHz: number;
  peak: number;
  manifestVersion: string | number;
  voices: readonly PresetVoiceSpecEntry[];
}): CoreTonePlanPayload {
  const tones: CoreTone[] = input.voices.map((v) => ({
    frequencyHz: input.playbackFreqHz * v.freqMul,
    gain: input.peak * v.gainMul,
    delaySec: v.delay,
    durationSec: v.duration,
    waveform: v.waveform,
    resonance: v.resonance,
    cutoffHz: v.cutoffHz,
    prominence: v.prominence,
  }));
  return {
    version: 1,
    kind: 'xensonar-wave-starter-core-tone-plan',
    semanticSource: 'wave-starter-synth-preset-v1',
    manifestVersion: input.manifestVersion,
    parity: 'parameter-plan-parity-core-v1',
    presetId: input.presetId,
    playbackFreqHz: input.playbackFreqHz,
    peak: input.peak,
    tones,
    excludedFromParity: [
      'gradient-modulation',
      'extra-overtone-layer',
      'body-exciter',
      'swell-reinforcement',
      'sample-presets',
      'entrophon',
      'hold-worklet-special-path',
    ],
  };
}
