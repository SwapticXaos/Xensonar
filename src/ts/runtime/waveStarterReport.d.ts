/* The report on the Wave Starter worklet: how it was loaded, what it accepted and what it rendered. Zero runtime bytes.

   `Nn(facts)` builds it from the facts known so far; every message of the worklet makes a new one from the last. */

export interface WaveStarterReport {
  version: 1;
  reportKind: 'xensonar-wave-starter-worklet-pilot-report';
  generatedAtIso: string;
  status: 'unstarted' | 'unsupported' | 'loading' | 'loaded' | 'failed';
  /** The furthest step reached, worked out from the counts below. */
  decision: string;

  /* Loading and messages. */
  processorName: string;
  requestedAtMs: number | null;
  completedAtMs: number | null;
  lastMessageAtMs: number | null;
  lastIntentPostedAtMs: number | null;
  lastIntentAckAtMs: number | null;
  lastFrameAdvanceAtMs: number | null;
  readyMessageCount: number;
  postedIntentCount: number;
  ackedIntentCount: number;
  rejectedIntentCount: number;
  processorErrorCount: number;
  processQuantumCount: number;
  renderedFrameCount: number;
  renderedFrameDelta: number;
  activeRenderQuantumCount: number;
  lastAcceptedSequence: number;
  lastPostedSequence: number;
  lastRejectedReason: string | null;
  pendingIntentCount: number;
  latestIntentReplacedCount: number;
  keepAliveConnected: boolean;
  outputConnected: boolean;
  silentShadowOnly: false;
  preservesMainThreadReferencePath: true;
  fileOriginLikelyBlocked: boolean;
  detail: string | null;
  errorMessage: string | null;

  /* The measured silent render. */
  audioShapeProbeEnabled: true;
  audioShapeProbeSilenceOnly: true;
  audioShapeProbeFrameCount: number;
  audioShapeProbeFrameDelta: number;
  audioShapeProbeQuantumCount: number;
  audioShapeProbePeakAbs: number;
  audioShapeProbeCompletedCount: number;
  audioShapeProbeLastRenderAtMs: number | null;
  audioShapeProbeLastFrequencyHz: number | null;
  audioShapeProbeLastWorkletFrame: number | null;

  /* The parallel pilot mix. */
  parallelPilotMixEnabled: true;
  parallelPilotPreservesLegacyReference: true;
  parallelPilotRequiresShapeProof: true;
  parallelPilotGain: number;
  parallelPilotGainDb: number;
  parallelPilotRequiredCompletedShapes: number;
  parallelPilotMutedFrameCount: number;
  parallelPilotRenderFrameCount: number;
  parallelPilotRenderFrameDelta: number;
  parallelPilotRenderQuantumCount: number;
  parallelPilotPeakAbs: number;
  parallelPilotLastRenderAtMs: number | null;
  parallelPilotLastWorkletFrame: number | null;
  parallelPilotAutoMuteReason: string | null;
  parallelPilotRampGuardEnabled: true;
  parallelPilotRampGuardAttackFrames: number;
  parallelPilotRampGuardReleaseFrames: number;
  parallelPilotRampGuardFrameCount: number;
  parallelPilotRampGuardQuantumCount: number;
  parallelPilotRampGuardPeakGain: number;
  parallelPilotRampGuardLastRenderAtMs: number | null;
  parallelPilotRampGuardLastWorkletFrame: number | null;

  /* The synth voices of the worklet. */
  synthFailoverCandidatePostedCount: number;
  synthFailoverCandidateAcceptedCount: number;
  synthFailoverCandidateRejectedCount: number;
  synthFailoverRenderFrameCount: number;
  synthFailoverRenderFrameDelta: number;
  synthFailoverRenderQuantumCount: number;
  synthFailoverPeakAbs: number;
  synthFailoverLastRenderAtMs: number | null;
  synthFailoverLastWorkletFrame: number | null;
  synthFailoverLastSpecId: string | null;
  synthFailoverLastRejectReason: string | null;
  synthFailoverCandidateGainScale: number;
  synthFailoverLastQueuedVoiceCount: number;
  synthFailoverVoicePoolMaxVoices: number;
  synthFailoverVoicePoolAllocatedCount: number;
  synthFailoverVoicePoolReusedCount: number;
  synthFailoverVoicePoolRecycledCount: number;
  synthFailoverVoicePoolDisplacedCount: number;
  synthFailoverVoicePoolPriorityDisplacedCount: number;
  synthFailoverVoicePoolLastDisplacedScore: number | null;
  synthFailoverStealFadeTailQueuedCount: number;
  synthFailoverStealFadeTailDroppedCount: number;
  synthFailoverStealFadeTailRenderFrameCount: number;
  synthFailoverStealFadeTailMaxTails: number;
  synthFailoverVoicePoolFreeCount: number;
  synthFailoverVoicePoolCompactionEnabled: true;
  synthFailoverVoicePoolPriorityDisplacementEnabled: true;
  synthFailoverLegacyDropOnly: true;

  /* The sample voices of the worklet. */
  sampleFailoverBlockedUntilBufferToken: true;
  sampleFailoverBlockedUntilHydratedToken: true;
  sampleRenderingDisabledUntilPilot: false;
  sampleFailoverPilotRendererEnabled: true;
  sampleFailoverPilotOneShotOnly: true;
  sampleFailoverPilotLoopDisabled: true;
  sampleFailoverCandidatePostedCount: number;
  sampleFailoverCandidateAcceptedCount: number;
  sampleFailoverCandidateRejectedCount: number;
  sampleFailoverLastSpecId: string | null;
  sampleFailoverLastToken: string | null;
  sampleFailoverLastRejectReason: string | null;
  sampleFailoverRenderingDisabledUntilPilot: false;
  sampleFailoverHydratedTokenRequired: true;
  sampleFailoverRenderFrameCount: number;
  sampleFailoverRenderFrameDelta: number;
  sampleFailoverRenderQuantumCount: number;
  sampleFailoverPeakAbs: number;
  sampleFailoverLastRenderAtMs: number | null;
  sampleFailoverLastWorkletFrame: number | null;
  sampleFailoverLastQueuedVoiceCount: number;
  sampleFailoverVoicePoolMaxVoices: number;
  sampleFailoverVoicePoolAllocatedCount: number;
  sampleFailoverVoicePoolReusedCount: number;
  sampleFailoverVoicePoolRecycledCount: number;
  sampleFailoverVoicePoolDisplacedCount: number;
  sampleFailoverVoicePoolPriorityDisplacedCount: number;
  sampleFailoverVoicePoolLastDisplacedScore: number | null;
  sampleFailoverStealFadeTailQueuedCount: number;
  sampleFailoverStealFadeTailDroppedCount: number;
  sampleFailoverStealFadeTailRenderFrameCount: number;
  sampleFailoverStealFadeTailMaxTails: number;
  sampleFailoverVoicePoolFreeCount: number;
  sampleFailoverVoicePoolCompactionEnabled: true;
  sampleFailoverVoicePoolPriorityDisplacementEnabled: true;

  /* What the processor itself runs. */
  processorRuntimeOwnershipEnabled: true;
  processorRuntimeLegacyReferencePreserved: true;
  processorRuntimeVoicePoolReusesExistingRenderer: true;
  processorRuntimeSynthVoicePostedCount: number;
  processorRuntimeSampleVoicePostedCount: number;
  processorRuntimeSynthVoiceAcceptedCount: number;
  processorRuntimeSampleVoiceAcceptedCount: number;
  processorRuntimeSynthVoiceRejectedCount: number;
  processorRuntimeSampleVoiceRejectedCount: number;
  processorRuntimeSegmentClockPulseAcceptedCount: number;
  processorRuntimeApostropheSafeExtendAcceptedCount: number;
  processorRuntimeRenderFrameCount: number;
  processorRuntimeRenderFrameDelta: number;
  processorRuntimeLastSourceIntent: string | null;
  processorRuntimeLastLane: string | null;
  processorRuntimeLastExtendPolicy: string | null;
  processorRuntimeLastVoiceSpecId: string | null;
  processorRuntimeLastRejectReason: string | null;
  processorRuntimeActiveSynthVoices: number;
  processorRuntimeActiveSampleVoices: number;
  processorRuntimeQueuePressureApprox: number;
  processorRuntimePressureState: string;
  processorRuntimeStolenVoiceCount: number;
  processorRuntimeStealFadeTailPressure: number;

  /* Held gestures the processor schedules. */
  processorOwnedHoldSchedulerEnabled: true;
  processorOwnedHoldGestureStartPostedCount: number;
  processorOwnedHoldGestureUpdatePostedCount: number;
  processorOwnedHoldGestureReleasePostedCount: number;
  processorOwnedHoldGestureStartAcceptedCount: number;
  processorOwnedHoldGestureUpdateAcceptedCount: number;
  processorOwnedHoldGestureReleaseAcceptedCount: number;
  processorOwnedHoldGestureRejectedCount: number;
  processorOwnedHoldGestureActiveCount: number;
  processorOwnedHoldSegmentPulseCount: number;
  processorOwnedHoldSynthVoiceCreatedCount: number;
  processorOwnedHoldSchedulerActive: boolean;
  processorOwnedHoldLastGestureId: string | null;
  processorOwnedHoldLastLane: string | null;
  processorOwnedHoldLastSegmentsPerBar: number | null;
  processorOwnedHoldLastPitchHz: number | null;
  processorOwnedHoldLastRejectReason: string | null;

  /* Sample buffers handed to the worklet. */
  sampleBufferTokenShadowPostedCount: number;
  sampleBufferTokenShadowAcceptedCount: number;
  sampleBufferTokenShadowRejectedCount: number;
  sampleBufferTokenHydratedCount: number;
  sampleBufferLastToken: string | null;
  sampleBufferLastRejectReason: string | null;
  sampleBufferLastFrameCount: number;
  sampleBufferLastChannelCount: number;

  /* Voice descriptions mirrored to the worklet. */
  voiceSpecMirrorAcceptedCount: number;
  voiceSpecMirrorRejectedCount: number;
  lastVoiceSpecKind: string | null;
  lastVoiceSpecId: string | null;
  lastVoiceSpecExactnessLevel: string | null;
  lastVoiceSpecMirrorAtMs: number | null;
}

/** What is known so far; whatever is missing counts as "not yet". */
export type WaveStarterFacts = Partial<WaveStarterReport>;
