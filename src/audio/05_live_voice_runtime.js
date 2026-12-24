/**
 * Live Voice Runtime — Sample Preview, Granular Clock & Hold Integrity
 *
 * Part 1 of the live voice runtime (split with 05b_wave_starter_attack_and_direct_synth.js).
 * Owns sample auditioning, granular scheduling clocks, Hold composite admission, and Wave Starter buffer shadows.
 */
function O1e(e, t) {
  e.port.onmessage = (n) => {
    const r = n.data || {},
      a = N1e();
    if (r.type === "wave-starter-shadow-ready") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          status: "loaded",
          lastMessageAtMs: a,
          readyMessageCount: Number(r.readyMessageCount) || t.snapshot.readyMessageCount + 1,
          detail: "wave-starter-shadow-pilot-ready"
        })
      );
      return;
    }
    if (r.type === "wave-starter-shadow-intent-ack") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          lastIntentAckAtMs: a,
          ackedIntentCount: Number(r.acceptedIntentCount) || t.snapshot.ackedIntentCount + 1,
          latestIntentReplacedCount:
            Number(r.latestIntentReplacedCount) || t.snapshot.latestIntentReplacedCount,
          lastAcceptedSequence: Number(r.sequence) || t.snapshot.lastAcceptedSequence,
          detail: "wave-starter-shadow-intent-acked"
        })
      );
      return;
    }
    if (r.type === "wave-starter-shadow-intent-rejected") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          rejectedIntentCount: Number(r.rejectedIntentCount) || t.snapshot.rejectedIntentCount + 1,
          lastRejectedReason: typeof r.reason == "string" ? r.reason : "unknown-rejection",
          detail: "wave-starter-shadow-intent-rejected"
        })
      );
      return;
    }
    if (r.type === "wave-starter-voice-spec-shadow-ack") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          voiceSpecMirrorAcceptedCount:
            Number(r.voiceSpecMirrorAcceptedCount) || t.snapshot.voiceSpecMirrorAcceptedCount + 1,
          lastVoiceSpecKind:
            r.lastVoiceSpecKind === "sample"
              ? "sample"
              : r.lastVoiceSpecKind === "synth"
                ? "synth"
                : t.snapshot.lastVoiceSpecKind,
          lastVoiceSpecId:
            typeof r.lastVoiceSpecId == "string" ? r.lastVoiceSpecId : t.snapshot.lastVoiceSpecId,
          lastVoiceSpecExactnessLevel:
            typeof r.lastVoiceSpecExactnessLevel == "string"
              ? r.lastVoiceSpecExactnessLevel
              : t.snapshot.lastVoiceSpecExactnessLevel,
          lastVoiceSpecMirrorAtMs: a,
          detail: "wave-starter-voice-spec-shadow-acked"
        })
      );
      return;
    }
    if (r.type === "wave-starter-voice-spec-shadow-rejected") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          voiceSpecMirrorRejectedCount:
            Number(r.voiceSpecMirrorRejectedCount) || t.snapshot.voiceSpecMirrorRejectedCount + 1,
          lastRejectedReason: typeof r.reason == "string" ? r.reason : "voice-spec-shadow-rejected",
          detail: "wave-starter-voice-spec-shadow-rejected"
        })
      );
      return;
    }
    if (r.type === "wave-starter-sample-buffer-token-shadow-ack") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          sampleBufferTokenShadowAcceptedCount:
            Number(r.sampleBufferTokenShadowAcceptedCount) ||
            t.snapshot.sampleBufferTokenShadowAcceptedCount + 1,
          sampleBufferTokenHydratedCount:
            Number(r.sampleBufferTokenHydratedCount) ||
            t.snapshot.sampleBufferTokenHydratedCount + 1,
          sampleBufferLastToken:
            typeof r.sampleBufferLastToken == "string"
              ? r.sampleBufferLastToken
              : t.snapshot.sampleBufferLastToken,
          sampleBufferLastFrameCount:
            Number(r.sampleBufferLastFrameCount) || t.snapshot.sampleBufferLastFrameCount,
          sampleBufferLastChannelCount:
            Number(r.sampleBufferLastChannelCount) || t.snapshot.sampleBufferLastChannelCount,
          sampleBufferLastRejectReason: null,
          detail: "wave-starter-sample-buffer-token-shadow-acked"
        })
      );
      return;
    }
    if (r.type === "wave-starter-sample-buffer-token-shadow-rejected") {
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          sampleBufferTokenShadowRejectedCount:
            Number(r.sampleBufferTokenShadowRejectedCount) ||
            t.snapshot.sampleBufferTokenShadowRejectedCount + 1,
          sampleBufferLastToken:
            typeof r.sampleBufferLastToken == "string"
              ? r.sampleBufferLastToken
              : t.snapshot.sampleBufferLastToken,
          sampleBufferLastRejectReason:
            typeof r.reason == "string" ? r.reason : "sample-buffer-token-shadow-rejected",
          detail: "wave-starter-sample-buffer-token-shadow-rejected"
        })
      );
      return;
    }
    if (r.type === "wave-starter-sample-failover-candidate-ack") {
      (a8({
        failoverKind: "sample",
        sequence: Number(r.sequence) || null,
        voiceSpecId:
          typeof r.sampleFailoverLastSpecId == "string"
            ? r.sampleFailoverLastSpecId
            : t.snapshot.sampleFailoverLastSpecId,
        bufferToken:
          typeof r.sampleFailoverLastToken == "string"
            ? r.sampleFailoverLastToken
            : t.snapshot.sampleFailoverLastToken,
        workletTimeSec: Number(r.workletTimeSec) || null
      }),
        (t.snapshot = On(
          Nn({
            ...t.snapshot,
            lastMessageAtMs: a,
            sampleFailoverCandidateAcceptedCount:
              Number(r.sampleFailoverCandidateAcceptedCount) ||
              t.snapshot.sampleFailoverCandidateAcceptedCount + 1,
            sampleFailoverLastSpecId:
              typeof r.sampleFailoverLastSpecId == "string"
                ? r.sampleFailoverLastSpecId
                : t.snapshot.sampleFailoverLastSpecId,
            sampleFailoverLastToken:
              typeof r.sampleFailoverLastToken == "string"
                ? r.sampleFailoverLastToken
                : t.snapshot.sampleFailoverLastToken,
            sampleFailoverLastRejectReason: null,
            sampleBufferTokenHydratedCount:
              Number(r.sampleBufferTokenHydratedCount) || t.snapshot.sampleBufferTokenHydratedCount,
            sampleBufferLastFrameCount:
              Number(r.sampleBufferLastFrameCount) || t.snapshot.sampleBufferLastFrameCount,
            sampleBufferLastChannelCount:
              Number(r.sampleBufferLastChannelCount) || t.snapshot.sampleBufferLastChannelCount,
            sampleFailoverLastQueuedVoiceCount:
              Number(r.sampleFailoverLastQueuedVoiceCount) ||
              t.snapshot.sampleFailoverLastQueuedVoiceCount,
            processorRuntimeSampleVoiceAcceptedCount:
              Number(r.processorRuntimeSampleVoiceAcceptedCount) ||
              t.snapshot.processorRuntimeSampleVoiceAcceptedCount,
            processorRuntimeSegmentClockPulseAcceptedCount:
              Number(r.processorRuntimeSegmentClockPulseAcceptedCount) ||
              t.snapshot.processorRuntimeSegmentClockPulseAcceptedCount,
            processorRuntimeApostropheSafeExtendAcceptedCount:
              Number(r.processorRuntimeApostropheSafeExtendAcceptedCount) ||
              t.snapshot.processorRuntimeApostropheSafeExtendAcceptedCount,
            processorRuntimeLastSourceIntent:
              typeof r.processorRuntimeLastSourceIntent == "string"
                ? r.processorRuntimeLastSourceIntent
                : t.snapshot.processorRuntimeLastSourceIntent,
            processorRuntimeLastLane:
              typeof r.processorRuntimeLastLane == "string"
                ? r.processorRuntimeLastLane
                : t.snapshot.processorRuntimeLastLane,
            processorRuntimeLastExtendPolicy:
              typeof r.processorRuntimeLastExtendPolicy == "string"
                ? r.processorRuntimeLastExtendPolicy
                : t.snapshot.processorRuntimeLastExtendPolicy,
            detail: "wave-starter-processor-runtime-sample-voice-acked-renderer-queued"
          })
        )));
      return;
    }
    if (r.type === "wave-starter-sample-failover-candidate-rejected") {
      (o8({
        failoverKind: "sample",
        sequence: Number(r.sequence) || null,
        voiceSpecId:
          typeof r.sampleFailoverLastSpecId == "string"
            ? r.sampleFailoverLastSpecId
            : t.snapshot.sampleFailoverLastSpecId,
        bufferToken:
          typeof r.sampleFailoverLastToken == "string"
            ? r.sampleFailoverLastToken
            : t.snapshot.sampleFailoverLastToken,
        reason: typeof r.reason == "string" ? r.reason : "sample-failover-candidate-rejected",
        workletTimeSec: Number(r.workletTimeSec) || null
      }),
        (t.snapshot = On(
          Nn({
            ...t.snapshot,
            lastMessageAtMs: a,
            sampleFailoverCandidateRejectedCount:
              Number(r.sampleFailoverCandidateRejectedCount) ||
              t.snapshot.sampleFailoverCandidateRejectedCount + 1,
            sampleFailoverLastSpecId:
              typeof r.sampleFailoverLastSpecId == "string"
                ? r.sampleFailoverLastSpecId
                : t.snapshot.sampleFailoverLastSpecId,
            sampleFailoverLastToken:
              typeof r.sampleFailoverLastToken == "string"
                ? r.sampleFailoverLastToken
                : t.snapshot.sampleFailoverLastToken,
            sampleFailoverLastRejectReason:
              typeof r.reason == "string" ? r.reason : "sample-failover-candidate-rejected",
            detail: "wave-starter-sample-failover-candidate-rejected"
          })
        )));
      return;
    }
    if (r.type === "wave-starter-synth-failover-candidate-ack") {
      (a8({
        failoverKind: "synth",
        sequence: Number(r.sequence) || null,
        voiceSpecId:
          typeof r.synthFailoverLastSpecId == "string"
            ? r.synthFailoverLastSpecId
            : t.snapshot.synthFailoverLastSpecId,
        workletTimeSec: Number(r.workletTimeSec) || null
      }),
        (t.snapshot = On(
          Nn({
            ...t.snapshot,
            lastMessageAtMs: a,
            synthFailoverCandidateAcceptedCount:
              Number(r.synthFailoverCandidateAcceptedCount) ||
              t.snapshot.synthFailoverCandidateAcceptedCount + 1,
            synthFailoverLastSpecId:
              typeof r.synthFailoverLastSpecId == "string"
                ? r.synthFailoverLastSpecId
                : t.snapshot.synthFailoverLastSpecId,
            synthFailoverCandidateGainScale:
              Number(r.synthFailoverCandidateGainScale) ||
              t.snapshot.synthFailoverCandidateGainScale ||
              1,
            synthFailoverLastQueuedVoiceCount:
              Number(r.synthFailoverLastQueuedVoiceCount) ||
              t.snapshot.synthFailoverLastQueuedVoiceCount,
            synthFailoverVoicePoolDisplacedCount:
              Number(r.synthFailoverVoicePoolDisplacedCount) ||
              t.snapshot.synthFailoverVoicePoolDisplacedCount,
            processorRuntimeSynthVoiceAcceptedCount:
              Number(r.processorRuntimeSynthVoiceAcceptedCount) ||
              t.snapshot.processorRuntimeSynthVoiceAcceptedCount,
            processorRuntimeSegmentClockPulseAcceptedCount:
              Number(r.processorRuntimeSegmentClockPulseAcceptedCount) ||
              t.snapshot.processorRuntimeSegmentClockPulseAcceptedCount,
            processorRuntimeApostropheSafeExtendAcceptedCount:
              Number(r.processorRuntimeApostropheSafeExtendAcceptedCount) ||
              t.snapshot.processorRuntimeApostropheSafeExtendAcceptedCount,
            processorRuntimeLastSourceIntent:
              typeof r.processorRuntimeLastSourceIntent == "string"
                ? r.processorRuntimeLastSourceIntent
                : t.snapshot.processorRuntimeLastSourceIntent,
            processorRuntimeLastLane:
              typeof r.processorRuntimeLastLane == "string"
                ? r.processorRuntimeLastLane
                : t.snapshot.processorRuntimeLastLane,
            processorRuntimeLastExtendPolicy:
              typeof r.processorRuntimeLastExtendPolicy == "string"
                ? r.processorRuntimeLastExtendPolicy
                : t.snapshot.processorRuntimeLastExtendPolicy,
            detail: "wave-starter-processor-runtime-synth-voice-acked"
          })
        )));
      return;
    }
    if (r.type === "wave-starter-synth-failover-candidate-rejected") {
      (o8({
        failoverKind: "synth",
        sequence: Number(r.sequence) || null,
        voiceSpecId:
          typeof r.synthFailoverLastSpecId == "string"
            ? r.synthFailoverLastSpecId
            : t.snapshot.synthFailoverLastSpecId,
        reason: typeof r.reason == "string" ? r.reason : "synth-failover-candidate-rejected",
        workletTimeSec: Number(r.workletTimeSec) || null
      }),
        (t.snapshot = On(
          Nn({
            ...t.snapshot,
            lastMessageAtMs: a,
            synthFailoverCandidateRejectedCount:
              Number(r.synthFailoverCandidateRejectedCount) ||
              t.snapshot.synthFailoverCandidateRejectedCount + 1,
            synthFailoverLastRejectReason:
              typeof r.reason == "string" ? r.reason : "synth-failover-candidate-rejected",
            detail: "wave-starter-synth-failover-candidate-rejected"
          })
        )));
      return;
    }
    if (
      r.type === "wave-starter-processor-hold-gesture-start-ack" ||
      r.type === "wave-starter-processor-hold-gesture-update-ack" ||
      r.type === "wave-starter-processor-hold-gesture-release-ack" ||
      r.type === "wave-starter-processor-hold-gesture-rejected"
    ) {
      const o = r.type === "wave-starter-processor-hold-gesture-rejected";
      t.snapshot = On(
        Nn({
          ...t.snapshot,
          lastMessageAtMs: a,
          processorOwnedHoldGestureStartAcceptedCount:
            Number(r.processorOwnedHoldGestureStartAcceptedCount) ||
            t.snapshot.processorOwnedHoldGestureStartAcceptedCount,
          processorOwnedHoldGestureUpdateAcceptedCount:
            Number(r.processorOwnedHoldGestureUpdateAcceptedCount) ||
            t.snapshot.processorOwnedHoldGestureUpdateAcceptedCount,
          processorOwnedHoldGestureReleaseAcceptedCount:
            Number(r.processorOwnedHoldGestureReleaseAcceptedCount) ||
            t.snapshot.processorOwnedHoldGestureReleaseAcceptedCount,
          processorOwnedHoldGestureRejectedCount:
            Number(r.processorOwnedHoldGestureRejectedCount) ||
            t.snapshot.processorOwnedHoldGestureRejectedCount,
          processorOwnedHoldGestureActiveCount: Number(r.processorOwnedHoldGestureActiveCount) || 0,
          processorOwnedHoldSchedulerActive:
            (Number(r.processorOwnedHoldGestureActiveCount) || 0) > 0,
          processorOwnedHoldLastGestureId:
            typeof r.processorOwnedHoldLastGestureId == "string"
              ? r.processorOwnedHoldLastGestureId
              : t.snapshot.processorOwnedHoldLastGestureId,
          processorOwnedHoldLastLane:
            typeof r.processorOwnedHoldLastLane == "string"
              ? r.processorOwnedHoldLastLane
              : t.snapshot.processorOwnedHoldLastLane,
          processorOwnedHoldLastSegmentsPerBar:
            typeof r.processorOwnedHoldLastSegmentsPerBar == "number"
              ? r.processorOwnedHoldLastSegmentsPerBar
              : t.snapshot.processorOwnedHoldLastSegmentsPerBar,
          processorOwnedHoldLastPitchHz:
            typeof r.processorOwnedHoldLastPitchHz == "number"
              ? r.processorOwnedHoldLastPitchHz
              : t.snapshot.processorOwnedHoldLastPitchHz,
          processorOwnedHoldLastRejectReason:
            o && typeof r.reason == "string"
              ? r.reason
              : t.snapshot.processorOwnedHoldLastRejectReason,
          detail: o
            ? "wave-starter-processor-owned-hold-gesture-rejected"
            : "wave-starter-processor-owned-hold-gesture-ack"
        })
      );
      return;
    }
    if (r.type === "wave-starter-shadow-throughput") {
      const o = Number(r.renderedFrameCount) || 0,
        i = Math.max(0, o - i8);
      i > 0 && ((s8 = i), (i8 = o));
      const s = Number(r.audioShapeProbeFrameCount) || 0,
        l = Math.max(0, s - l8);
      l > 0 && ((c8 = l), (l8 = s));
      const c = Number(r.parallelPilotRenderFrameCount) || 0,
        d = Math.max(0, c - u8);
      d > 0 && ((d8 = d), (u8 = c));
      const p = Number(r.parallelPilotRampGuardFrameCount) || 0,
        f = Math.max(0, p - m8);
      f > 0 && (m8 = p);
      const b = Number(r.synthFailoverRenderFrameCount) || 0,
        g = Math.max(0, b - p8);
      g > 0 && ((h8 = g), (p8 = b));
      const y = Number(r.sampleFailoverRenderFrameCount) || 0,
        x = Math.max(0, y - f8);
      x > 0 && ((g8 = x), (f8 = y));
      const A = Number(r.processorRuntimeRenderFrameCount) || 0,
        M = Math.max(0, A - b8);
      (M > 0 && ((y8 = M), (b8 = A)),
        (t.snapshot = On(
          Nn({
            ...t.snapshot,
            lastMessageAtMs: a,
            processQuantumCount: Number(r.processQuantumCount) || t.snapshot.processQuantumCount,
            renderedFrameCount: o,
            renderedFrameDelta: s8,
            activeRenderQuantumCount:
              Number(r.activeRenderQuantumCount) || t.snapshot.activeRenderQuantumCount,
            audioShapeProbeFrameCount: s,
            audioShapeProbeFrameDelta: c8,
            audioShapeProbeQuantumCount:
              Number(r.audioShapeProbeQuantumCount) || t.snapshot.audioShapeProbeQuantumCount,
            audioShapeProbePeakAbs:
              Number(r.audioShapeProbePeakAbs) || t.snapshot.audioShapeProbePeakAbs,
            audioShapeProbeCompletedCount:
              Number(r.audioShapeProbeCompletedCount) || t.snapshot.audioShapeProbeCompletedCount,
            audioShapeProbeLastFrequencyHz:
              Number(r.audioShapeProbeLastFrequencyHz) || t.snapshot.audioShapeProbeLastFrequencyHz,
            audioShapeProbeLastWorkletFrame:
              Number(r.audioShapeProbeLastWorkletFrame) ||
              t.snapshot.audioShapeProbeLastWorkletFrame,
            audioShapeProbeLastRenderAtMs: l > 0 ? a : t.snapshot.audioShapeProbeLastRenderAtMs,
            parallelPilotMutedFrameCount:
              Number(r.parallelPilotMutedFrameCount) || t.snapshot.parallelPilotMutedFrameCount,
            parallelPilotRenderFrameCount: c,
            parallelPilotRenderFrameDelta: d8,
            parallelPilotRenderQuantumCount:
              Number(r.parallelPilotRenderQuantumCount) ||
              t.snapshot.parallelPilotRenderQuantumCount,
            parallelPilotPeakAbs: Number(r.parallelPilotPeakAbs) || t.snapshot.parallelPilotPeakAbs,
            parallelPilotLastRenderAtMs: d > 0 ? a : t.snapshot.parallelPilotLastRenderAtMs,
            parallelPilotLastWorkletFrame:
              Number(r.parallelPilotLastWorkletFrame) || t.snapshot.parallelPilotLastWorkletFrame,
            parallelPilotAutoMuteReason:
              typeof r.parallelPilotAutoMuteReason == "string"
                ? r.parallelPilotAutoMuteReason
                : null,
            parallelPilotRampGuardAttackFrames:
              Number(r.parallelPilotRampGuardAttackFrames) ||
              t.snapshot.parallelPilotRampGuardAttackFrames,
            parallelPilotRampGuardReleaseFrames:
              Number(r.parallelPilotRampGuardReleaseFrames) ||
              t.snapshot.parallelPilotRampGuardReleaseFrames,
            parallelPilotRampGuardFrameCount: p,
            parallelPilotRampGuardQuantumCount:
              Number(r.parallelPilotRampGuardQuantumCount) ||
              t.snapshot.parallelPilotRampGuardQuantumCount,
            parallelPilotRampGuardPeakGain:
              Number(r.parallelPilotRampGuardPeakGain) || t.snapshot.parallelPilotRampGuardPeakGain,
            parallelPilotRampGuardLastRenderAtMs:
              f > 0 ? a : t.snapshot.parallelPilotRampGuardLastRenderAtMs,
            parallelPilotRampGuardLastWorkletFrame:
              Number(r.parallelPilotRampGuardLastWorkletFrame) ||
              t.snapshot.parallelPilotRampGuardLastWorkletFrame,
            pendingIntentCount: Number(r.pendingIntentCount) || 0,
            lastAcceptedSequence: Number(r.lastAcceptedSequence) || t.snapshot.lastAcceptedSequence,
            latestIntentReplacedCount:
              Number(r.latestIntentReplacedCount) || t.snapshot.latestIntentReplacedCount,
            voiceSpecMirrorAcceptedCount:
              Number(r.voiceSpecMirrorAcceptedCount) || t.snapshot.voiceSpecMirrorAcceptedCount,
            voiceSpecMirrorRejectedCount:
              Number(r.voiceSpecMirrorRejectedCount) || t.snapshot.voiceSpecMirrorRejectedCount,
            lastVoiceSpecKind:
              r.lastVoiceSpecKind === "sample"
                ? "sample"
                : r.lastVoiceSpecKind === "synth"
                  ? "synth"
                  : t.snapshot.lastVoiceSpecKind,
            lastVoiceSpecId:
              typeof r.lastVoiceSpecId == "string" ? r.lastVoiceSpecId : t.snapshot.lastVoiceSpecId,
            lastVoiceSpecExactnessLevel:
              typeof r.lastVoiceSpecExactnessLevel == "string"
                ? r.lastVoiceSpecExactnessLevel
                : t.snapshot.lastVoiceSpecExactnessLevel,
            synthFailoverCandidateAcceptedCount:
              Number(r.synthFailoverCandidateAcceptedCount) ||
              t.snapshot.synthFailoverCandidateAcceptedCount,
            synthFailoverCandidateRejectedCount:
              Number(r.synthFailoverCandidateRejectedCount) ||
              t.snapshot.synthFailoverCandidateRejectedCount,
            synthFailoverRenderFrameCount: b,
            synthFailoverRenderFrameDelta: h8,
            synthFailoverRenderQuantumCount:
              Number(r.synthFailoverRenderQuantumCount) ||
              t.snapshot.synthFailoverRenderQuantumCount,
            synthFailoverPeakAbs: Number(r.synthFailoverPeakAbs) || t.snapshot.synthFailoverPeakAbs,
            synthFailoverLastRenderAtMs: g > 0 ? a : t.snapshot.synthFailoverLastRenderAtMs,
            synthFailoverLastWorkletFrame:
              Number(r.synthFailoverLastWorkletFrame) || t.snapshot.synthFailoverLastWorkletFrame,
            synthFailoverLastSpecId:
              typeof r.synthFailoverLastSpecId == "string"
                ? r.synthFailoverLastSpecId
                : t.snapshot.synthFailoverLastSpecId,
            synthFailoverLastRejectReason:
              typeof r.synthFailoverLastRejectReason == "string"
                ? r.synthFailoverLastRejectReason
                : t.snapshot.synthFailoverLastRejectReason,
            synthFailoverCandidateGainScale:
              Number(r.synthFailoverCandidateGainScale) ||
              t.snapshot.synthFailoverCandidateGainScale,
            synthFailoverLastQueuedVoiceCount:
              Number(r.synthFailoverLastQueuedVoiceCount) ||
              t.snapshot.synthFailoverLastQueuedVoiceCount,
            synthFailoverVoicePoolMaxVoices:
              Number(r.synthFailoverVoicePoolMaxVoices) ||
              t.snapshot.synthFailoverVoicePoolMaxVoices,
            synthFailoverVoicePoolAllocatedCount:
              Number(r.synthFailoverVoicePoolAllocatedCount) ||
              t.snapshot.synthFailoverVoicePoolAllocatedCount,
            synthFailoverVoicePoolReusedCount:
              Number(r.synthFailoverVoicePoolReusedCount) ||
              t.snapshot.synthFailoverVoicePoolReusedCount,
            synthFailoverVoicePoolRecycledCount:
              Number(r.synthFailoverVoicePoolRecycledCount) ||
              t.snapshot.synthFailoverVoicePoolRecycledCount,
            synthFailoverVoicePoolDisplacedCount:
              Number(r.synthFailoverVoicePoolDisplacedCount) ||
              t.snapshot.synthFailoverVoicePoolDisplacedCount,
            synthFailoverVoicePoolPriorityDisplacedCount:
              Number(r.synthFailoverVoicePoolPriorityDisplacedCount) ||
              t.snapshot.synthFailoverVoicePoolPriorityDisplacedCount,
            synthFailoverVoicePoolLastDisplacedScore:
              typeof r.synthFailoverVoicePoolLastDisplacedScore == "number"
                ? r.synthFailoverVoicePoolLastDisplacedScore
                : t.snapshot.synthFailoverVoicePoolLastDisplacedScore,
            synthFailoverVoicePoolFreeCount:
              Number(r.synthFailoverVoicePoolFreeCount) ||
              t.snapshot.synthFailoverVoicePoolFreeCount,
            sampleBufferTokenShadowAcceptedCount:
              Number(r.sampleBufferTokenShadowAcceptedCount) ||
              t.snapshot.sampleBufferTokenShadowAcceptedCount,
            sampleBufferTokenShadowRejectedCount:
              Number(r.sampleBufferTokenShadowRejectedCount) ||
              t.snapshot.sampleBufferTokenShadowRejectedCount,
            sampleBufferTokenHydratedCount:
              Number(r.sampleBufferTokenHydratedCount) || t.snapshot.sampleBufferTokenHydratedCount,
            sampleBufferLastToken:
              typeof r.sampleBufferLastToken == "string"
                ? r.sampleBufferLastToken
                : t.snapshot.sampleBufferLastToken,
            sampleBufferLastRejectReason:
              typeof r.sampleBufferLastRejectReason == "string"
                ? r.sampleBufferLastRejectReason
                : t.snapshot.sampleBufferLastRejectReason,
            sampleBufferLastFrameCount:
              Number(r.sampleBufferLastFrameCount) || t.snapshot.sampleBufferLastFrameCount,
            sampleBufferLastChannelCount:
              Number(r.sampleBufferLastChannelCount) || t.snapshot.sampleBufferLastChannelCount,
            sampleFailoverCandidateAcceptedCount:
              Number(r.sampleFailoverCandidateAcceptedCount) ||
              t.snapshot.sampleFailoverCandidateAcceptedCount,
            sampleFailoverCandidateRejectedCount:
              Number(r.sampleFailoverCandidateRejectedCount) ||
              t.snapshot.sampleFailoverCandidateRejectedCount,
            sampleFailoverLastSpecId:
              typeof r.sampleFailoverLastSpecId == "string"
                ? r.sampleFailoverLastSpecId
                : t.snapshot.sampleFailoverLastSpecId,
            sampleFailoverLastToken:
              typeof r.sampleFailoverLastToken == "string"
                ? r.sampleFailoverLastToken
                : t.snapshot.sampleFailoverLastToken,
            sampleFailoverLastRejectReason:
              typeof r.sampleFailoverLastRejectReason == "string"
                ? r.sampleFailoverLastRejectReason
                : t.snapshot.sampleFailoverLastRejectReason,
            sampleFailoverRenderFrameCount: y,
            sampleFailoverRenderFrameDelta: g8,
            sampleFailoverRenderQuantumCount:
              Number(r.sampleFailoverRenderQuantumCount) ||
              t.snapshot.sampleFailoverRenderQuantumCount,
            sampleFailoverPeakAbs:
              Number(r.sampleFailoverPeakAbs) || t.snapshot.sampleFailoverPeakAbs,
            sampleFailoverLastRenderAtMs: x > 0 ? a : t.snapshot.sampleFailoverLastRenderAtMs,
            sampleFailoverLastWorkletFrame:
              Number(r.sampleFailoverLastWorkletFrame) || t.snapshot.sampleFailoverLastWorkletFrame,
            sampleFailoverLastQueuedVoiceCount:
              Number(r.sampleFailoverLastQueuedVoiceCount) ||
              t.snapshot.sampleFailoverLastQueuedVoiceCount,
            sampleFailoverVoicePoolMaxVoices:
              Number(r.sampleFailoverVoicePoolMaxVoices) ||
              t.snapshot.sampleFailoverVoicePoolMaxVoices,
            sampleFailoverVoicePoolAllocatedCount:
              Number(r.sampleFailoverVoicePoolAllocatedCount) ||
              t.snapshot.sampleFailoverVoicePoolAllocatedCount,
            sampleFailoverVoicePoolReusedCount:
              Number(r.sampleFailoverVoicePoolReusedCount) ||
              t.snapshot.sampleFailoverVoicePoolReusedCount,
            sampleFailoverVoicePoolRecycledCount:
              Number(r.sampleFailoverVoicePoolRecycledCount) ||
              t.snapshot.sampleFailoverVoicePoolRecycledCount,
            sampleFailoverVoicePoolDisplacedCount:
              Number(r.sampleFailoverVoicePoolDisplacedCount) ||
              t.snapshot.sampleFailoverVoicePoolDisplacedCount,
            sampleFailoverVoicePoolPriorityDisplacedCount:
              Number(r.sampleFailoverVoicePoolPriorityDisplacedCount) ||
              t.snapshot.sampleFailoverVoicePoolPriorityDisplacedCount,
            sampleFailoverVoicePoolLastDisplacedScore:
              typeof r.sampleFailoverVoicePoolLastDisplacedScore == "number"
                ? r.sampleFailoverVoicePoolLastDisplacedScore
                : t.snapshot.sampleFailoverVoicePoolLastDisplacedScore,
            sampleFailoverVoicePoolFreeCount:
              Number(r.sampleFailoverVoicePoolFreeCount) ||
              t.snapshot.sampleFailoverVoicePoolFreeCount,
            processorRuntimeSynthVoicePostedCount:
              Number(r.processorRuntimeSynthVoicePostedCount) ||
              t.snapshot.processorRuntimeSynthVoicePostedCount,
            processorRuntimeSampleVoicePostedCount:
              Number(r.processorRuntimeSampleVoicePostedCount) ||
              t.snapshot.processorRuntimeSampleVoicePostedCount,
            processorRuntimeSynthVoiceAcceptedCount:
              Number(r.processorRuntimeSynthVoiceAcceptedCount) ||
              t.snapshot.processorRuntimeSynthVoiceAcceptedCount,
            processorRuntimeSampleVoiceAcceptedCount:
              Number(r.processorRuntimeSampleVoiceAcceptedCount) ||
              t.snapshot.processorRuntimeSampleVoiceAcceptedCount,
            processorRuntimeSynthVoiceRejectedCount:
              Number(r.processorRuntimeSynthVoiceRejectedCount) ||
              t.snapshot.processorRuntimeSynthVoiceRejectedCount,
            processorRuntimeSampleVoiceRejectedCount:
              Number(r.processorRuntimeSampleVoiceRejectedCount) ||
              t.snapshot.processorRuntimeSampleVoiceRejectedCount,
            processorRuntimeSegmentClockPulseAcceptedCount:
              Number(r.processorRuntimeSegmentClockPulseAcceptedCount) ||
              t.snapshot.processorRuntimeSegmentClockPulseAcceptedCount,
            processorRuntimeApostropheSafeExtendAcceptedCount:
              Number(r.processorRuntimeApostropheSafeExtendAcceptedCount) ||
              t.snapshot.processorRuntimeApostropheSafeExtendAcceptedCount,
            processorRuntimeRenderFrameCount: A,
            processorRuntimeRenderFrameDelta: y8,
            processorRuntimeLastSourceIntent:
              typeof r.processorRuntimeLastSourceIntent == "string"
                ? r.processorRuntimeLastSourceIntent
                : t.snapshot.processorRuntimeLastSourceIntent,
            processorRuntimeLastLane:
              typeof r.processorRuntimeLastLane == "string"
                ? r.processorRuntimeLastLane
                : t.snapshot.processorRuntimeLastLane,
            processorRuntimeLastExtendPolicy:
              typeof r.processorRuntimeLastExtendPolicy == "string"
                ? r.processorRuntimeLastExtendPolicy
                : t.snapshot.processorRuntimeLastExtendPolicy,
            processorRuntimeLastVoiceSpecId:
              typeof r.processorRuntimeLastVoiceSpecId == "string"
                ? r.processorRuntimeLastVoiceSpecId
                : t.snapshot.processorRuntimeLastVoiceSpecId,
            processorRuntimeLastRejectReason:
              typeof r.processorRuntimeLastRejectReason == "string"
                ? r.processorRuntimeLastRejectReason
                : t.snapshot.processorRuntimeLastRejectReason,
            processorRuntimeActiveSynthVoices: Number(r.processorRuntimeActiveSynthVoices) || 0,
            processorRuntimeActiveSampleVoices: Number(r.processorRuntimeActiveSampleVoices) || 0,
            processorRuntimeQueuePressureApprox:
              typeof r.processorRuntimeQueuePressureApprox == "number"
                ? r.processorRuntimeQueuePressureApprox
                : t.snapshot.processorRuntimeQueuePressureApprox,
            processorRuntimePressureState:
              typeof r.processorRuntimePressureState == "string"
                ? r.processorRuntimePressureState
                : t.snapshot.processorRuntimePressureState,
            processorRuntimeStolenVoiceCount:
              Number(r.processorRuntimeStolenVoiceCount) ||
              t.snapshot.processorRuntimeStolenVoiceCount,
            processorRuntimeStealFadeTailPressure:
              typeof r.processorRuntimeStealFadeTailPressure == "number"
                ? r.processorRuntimeStealFadeTailPressure
                : t.snapshot.processorRuntimeStealFadeTailPressure,
            processorOwnedHoldGestureStartPostedCount:
              Number(r.processorOwnedHoldGestureStartPostedCount) ||
              t.snapshot.processorOwnedHoldGestureStartPostedCount,
            processorOwnedHoldGestureUpdatePostedCount:
              Number(r.processorOwnedHoldGestureUpdatePostedCount) ||
              t.snapshot.processorOwnedHoldGestureUpdatePostedCount,
            processorOwnedHoldGestureReleasePostedCount:
              Number(r.processorOwnedHoldGestureReleasePostedCount) ||
              t.snapshot.processorOwnedHoldGestureReleasePostedCount,
            processorOwnedHoldGestureStartAcceptedCount:
              Number(r.processorOwnedHoldGestureStartAcceptedCount) ||
              t.snapshot.processorOwnedHoldGestureStartAcceptedCount,
            processorOwnedHoldGestureUpdateAcceptedCount:
              Number(r.processorOwnedHoldGestureUpdateAcceptedCount) ||
              t.snapshot.processorOwnedHoldGestureUpdateAcceptedCount,
            processorOwnedHoldGestureReleaseAcceptedCount:
              Number(r.processorOwnedHoldGestureReleaseAcceptedCount) ||
              t.snapshot.processorOwnedHoldGestureReleaseAcceptedCount,
            processorOwnedHoldGestureRejectedCount:
              Number(r.processorOwnedHoldGestureRejectedCount) ||
              t.snapshot.processorOwnedHoldGestureRejectedCount,
            processorOwnedHoldGestureActiveCount:
              Number(r.processorOwnedHoldGestureActiveCount) || 0,
            processorOwnedHoldSegmentPulseCount:
              Number(r.processorOwnedHoldSegmentPulseCount) ||
              t.snapshot.processorOwnedHoldSegmentPulseCount,
            processorOwnedHoldSynthVoiceCreatedCount:
              Number(r.processorOwnedHoldSynthVoiceCreatedCount) ||
              t.snapshot.processorOwnedHoldSynthVoiceCreatedCount,
            processorOwnedHoldSchedulerActive:
              (Number(r.processorOwnedHoldGestureActiveCount) || 0) > 0,
            processorOwnedHoldLastGestureId:
              typeof r.processorOwnedHoldLastGestureId == "string"
                ? r.processorOwnedHoldLastGestureId
                : t.snapshot.processorOwnedHoldLastGestureId,
            processorOwnedHoldLastLane:
              typeof r.processorOwnedHoldLastLane == "string"
                ? r.processorOwnedHoldLastLane
                : t.snapshot.processorOwnedHoldLastLane,
            processorOwnedHoldLastSegmentsPerBar:
              typeof r.processorOwnedHoldLastSegmentsPerBar == "number"
                ? r.processorOwnedHoldLastSegmentsPerBar
                : t.snapshot.processorOwnedHoldLastSegmentsPerBar,
            processorOwnedHoldLastPitchHz:
              typeof r.processorOwnedHoldLastPitchHz == "number"
                ? r.processorOwnedHoldLastPitchHz
                : t.snapshot.processorOwnedHoldLastPitchHz,
            processorOwnedHoldLastRejectReason:
              typeof r.processorOwnedHoldLastRejectReason == "string"
                ? r.processorOwnedHoldLastRejectReason
                : t.snapshot.processorOwnedHoldLastRejectReason,
            lastFrameAdvanceAtMs: i > 0 ? a : t.snapshot.lastFrameAdvanceAtMs,
            detail:
              x > 0
                ? "wave-starter-sample-failover-candidate-rendered"
                : g > 0
                  ? "wave-starter-synth-failover-candidate-rendered"
                  : d > 0
                    ? "wave-starter-parallel-pilot-mix-rendered"
                    : l > 0
                      ? "wave-starter-shadow-audio-shape-rendered"
                      : "wave-starter-shadow-throughput"
          })
        )));
    }
  };
}
const _1e = mL;
let Y2 = null,
  Rn = null,
  xg = 0;
function wy() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function z1e(e, t) {
  return {
    ctx: null,
    node: null,
    outputGain: null,
    keepAliveSource: null,
    keepAliveGain: null,
    snapshot: On(
      Nn({
        status: "unsupported",
        requestedAtMs: t,
        completedAtMs: wy(),
        detail: e,
        fileOriginLikelyBlocked: e.includes("file-origin")
      })
    )
  };
}
async function j1e(e) {
  const t = wy();
  On(Nn({ status: "loading", requestedAtMs: t, detail: "wave-starter-shadow-pilot-requested" }));
  const n = aW(e);
  if (n !== "supported") return z1e(n, t);
  try {
    await oW(e, T1e);
    const r = new AudioWorkletNode(e, _1e, {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2]
      }),
      a = e.createGain();
    a.gain.value = 1;
    const o = e.createConstantSource(),
      i = e.createGain();
    ((o.offset.value = 1),
      (i.gain.value = 1),
      o.connect(i),
      i.connect(r),
      r.connect(a),
      a.connect(e.destination));
    try {
      o.start();
    } catch {}
    const s = {
      ctx: e,
      node: r,
      outputGain: a,
      keepAliveSource: o,
      keepAliveGain: i,
      snapshot: On(
        Nn({
          status: "loaded",
          requestedAtMs: t,
          completedAtMs: wy(),
          keepAliveConnected: !0,
          outputConnected: !0,
          detail: "wave-starter-shadow-pilot-loaded-parallel-mix-gated-after-shape-proof"
        })
      )
    };
    return (
      O1e(r, s),
      (r.onprocessorerror = () => {
        s.snapshot = On(
          Nn({
            ...s.snapshot,
            status: "failed",
            processorErrorCount: s.snapshot.processorErrorCount + 1,
            detail: "wave-starter-worklet-processor-error-silent-fallback",
            errorMessage:
              "AudioWorklet processorerror fired; Wave Starter remains on the legacy/main-thread audible path."
          })
        );
      }),
      r.port.postMessage({ type: "wave-starter-shadow-ping" }),
      s
    );
  } catch (r) {
    return {
      ctx: e,
      node: null,
      outputGain: null,
      keepAliveSource: null,
      keepAliveGain: null,
      snapshot: On(
        Nn({
          status: "failed",
          requestedAtMs: t,
          completedAtMs: wy(),
          detail: "wave-starter-shadow-pilot-load-failed",
          errorMessage: r instanceof Error ? r.message : String(r)
        })
      )
    };
  }
}
function xu() {
  return Rn ? On(Nn(Rn.snapshot)) : (D1e() ?? On(Nn()));
}
async function Mg(e) {
  if (!e) return On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
  if (Rn?.ctx === e) return On(Nn(Rn.snapshot));
  Y2 || (Y2 = j1e(e).then((n) => ((Rn = n), n)));
  const t = await Y2;
  return On(Nn(t.snapshot));
}
function G1e(e, t) {
  return e
    ? (Mg(e).then((n) => {
        if (!Rn?.node || n.status !== "loaded") return;
        const r = (xg += 1);
        ((Rn.snapshot = On(
          Nn({
            ...Rn.snapshot,
            lastPostedSequence: r,
            detail: "wave-starter-voice-spec-shadow-posted"
          })
        )),
          Rn.node.port.postMessage({
            type: "wave-starter-voice-spec-shadow",
            sequence: r,
            voiceSpecId: t.voiceId,
            voiceSpecKind: t.kind,
            exactnessLevel: t.exactnessLevel,
            sourceIntent: t.sourceIntent,
            gain: t.gain,
            playbackFreqHz: t.playbackFreqHz
          }));
      }),
      xu())
    : On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
}
function H1e(e, t) {
  return e
    ? (Mg(e).then((n) => {
        if (!Rn?.node || n.status !== "loaded") return;
        const r = (xg += 1);
        ((Rn.snapshot = On(
          Nn({
            ...Rn.snapshot,
            sampleBufferTokenShadowPostedCount: Rn.snapshot.sampleBufferTokenShadowPostedCount + 1,
            sampleBufferLastToken: t.descriptor.bufferToken,
            sampleBufferLastFrameCount: t.descriptor.copiedFrameCount,
            sampleBufferLastChannelCount: t.descriptor.copiedChannelCount,
            lastPostedSequence: r,
            detail: "wave-starter-sample-buffer-token-shadow-posted"
          })
        )),
          Rn.node.port.postMessage(
            {
              type: "wave-starter-sample-buffer-token-shadow",
              sequence: r,
              descriptor: t.descriptor,
              channelData: t.channelData
            },
            t.transfer
          ));
      }),
      xu())
    : On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
}
function V1e(e, t) {
  return e
    ? (Mg(e).then((n) => {
        if (!Rn?.node || n.status !== "loaded") return;
        const r = (xg += 1);
        (bM({
          failoverKind: "sample",
          sequence: r,
          voiceSpecId: t.voiceSpecId,
          bufferToken: t.bufferToken
        }),
          (Rn.snapshot = On(
            Nn({
              ...Rn.snapshot,
              sampleFailoverCandidatePostedCount:
                Rn.snapshot.sampleFailoverCandidatePostedCount + 1,
              lastPostedSequence: r,
              sampleFailoverLastSpecId: t.voiceSpecId,
              sampleFailoverLastToken: t.bufferToken,
              detail: "wave-starter-sample-failover-candidate-posted"
            })
          )),
          Rn.node.port.postMessage({
            type: "wave-starter-sample-failover-candidate",
            sequence: r,
            candidate: t
          }));
      }),
      xu())
    : On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
}
function W1e(e, t) {
  return e
    ? (Mg(e).then((n) => {
        if (!Rn?.node || n.status !== "loaded") return;
        const r = (xg += 1);
        (bM({ failoverKind: "synth", sequence: r, voiceSpecId: t.voiceSpecId }),
          (Rn.snapshot = On(
            Nn({
              ...Rn.snapshot,
              synthFailoverCandidatePostedCount: Rn.snapshot.synthFailoverCandidatePostedCount + 1,
              lastPostedSequence: r,
              synthFailoverLastSpecId: t.voiceSpecId,
              synthFailoverCandidateGainScale: t.candidateGainScale,
              detail: "wave-starter-synth-failover-candidate-posted"
            })
          )),
          Rn.node.port.postMessage({
            type: "wave-starter-synth-failover-candidate",
            sequence: r,
            candidate: t
          }));
      }),
      xu())
    : On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
}
function jW(e) {
  return e.ctx
    ? (Mg(e.ctx).then((t) => {
        if (!Rn?.node || t.status !== "loaded") return;
        const n = (xg += 1),
          r = e.messageType === "wave-starter-sample-processor-runtime-voice";
        (bM(
          r
            ? {
                failoverKind: "sample",
                sequence: n,
                voiceSpecId: e.candidate.voiceSpecId,
                bufferToken: "bufferToken" in e.candidate ? e.candidate.bufferToken : null
              }
            : { failoverKind: "synth", sequence: n, voiceSpecId: e.candidate.voiceSpecId }
        ),
          (Rn.snapshot = On(
            Nn({
              ...Rn.snapshot,
              processorRuntimeSynthVoicePostedCount:
                Rn.snapshot.processorRuntimeSynthVoicePostedCount + (r ? 0 : 1),
              processorRuntimeSampleVoicePostedCount:
                Rn.snapshot.processorRuntimeSampleVoicePostedCount + (r ? 1 : 0),
              lastPostedSequence: n,
              processorRuntimeLastSourceIntent: e.ownership.sourceIntent,
              processorRuntimeLastLane: e.ownership.lane,
              processorRuntimeLastExtendPolicy: e.ownership.extendPolicy,
              processorRuntimeLastVoiceSpecId: e.candidate.voiceSpecId,
              sampleFailoverLastToken:
                r && "bufferToken" in e.candidate
                  ? e.candidate.bufferToken
                  : Rn.snapshot.sampleFailoverLastToken,
              synthFailoverLastSpecId: r
                ? Rn.snapshot.synthFailoverLastSpecId
                : e.candidate.voiceSpecId,
              sampleFailoverLastSpecId: r
                ? e.candidate.voiceSpecId
                : Rn.snapshot.sampleFailoverLastSpecId,
              detail: r
                ? "wave-starter-processor-runtime-sample-voice-posted"
                : "wave-starter-processor-runtime-synth-voice-posted"
            })
          )),
          Rn.node.port.postMessage({
            type: e.messageType,
            sequence: n,
            candidate: e.candidate,
            runtimeOwnership: e.ownership
          }));
      }),
      xu())
    : On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
}
function q1e(e, t, n) {
  return jW({
    ctx: e,
    messageType: "wave-starter-synth-processor-runtime-voice",
    candidate: t,
    ownership: n
  });
}
function Q1e(e, t, n) {
  return jW({
    ctx: e,
    messageType: "wave-starter-sample-processor-runtime-voice",
    candidate: t,
    ownership: n
  });
}
function U1e(e, t) {
  return e
    ? (Mg(e).then((n) => {
        if (!Rn?.node || n.status !== "loaded") return;
        const r = (xg += 1),
          a = wy();
        ((Rn.snapshot = On(
          Nn({
            ...Rn.snapshot,
            lastIntentPostedAtMs: a,
            postedIntentCount: Rn.snapshot.postedIntentCount + 1,
            pendingIntentCount: 1,
            lastPostedSequence: r,
            detail: "wave-starter-shadow-intent-posted"
          })
        )),
          Rn.node.port.postMessage({
            type: "wave-starter-shadow-intent",
            sequence: r,
            frequencyHz: t.baseFreq,
            isSector: t.isSector,
            requestedAtMs: t.requestedAtMs,
            pressureBias: t.pressureBias,
            activeScheduledToneCount: t.activeScheduledToneCount,
            admissionKind: t.admissionKind,
            admissionReason: t.admissionReason,
            source: t.source
          }));
      }),
      xu())
    : On(Nn({ status: "unsupported", detail: "missing-audio-context" }));
}
const K1e = "__XENSONAR_WAVE_STARTER_VOICE_POOL_LIVE_REPORT__";
function jI(e) {
  return typeof e == "number" && Number.isFinite(e) ? e : null;
}
function np(e, t) {
  const n = jI(t);
  return n === null || !Number.isFinite(e) ? null : Math.max(0, Math.round(e - n));
}
function $1e(e) {
  return Number.isFinite(e) ? Number(e.toFixed(3)) : 0;
}
function X1e(e) {
  const t = np(e.nowMs, e.pendingRequestedAtMs),
    n = np(e.nowMs, e.lastRequestAtMs),
    r = np(e.nowMs, e.lastDeferredAtMs),
    a = np(e.nowMs, e.lastFlushAtMs),
    o = np(e.nowMs, e.lastEmitAtMs),
    i = np(e.nowMs, e.lastMicroReleaseAtMs),
    s = np(e.nowMs, e.lastStaleDropAtMs),
    l = e.pendingSlotCount > 0 || e.timerActive,
    c = [];
  (e.disposed && c.push("wave-starter-runtime-disposed"),
    e.counters.requestTotal <= 0 && c.push("no-wave-intents-observed"),
    e.counters.deferredTotal > 0 &&
      e.counters.microReleasedTotal <= 0 &&
      e.counters.staleDroppedTotal <= 0 &&
      !l &&
      c.push("deferred-slot-without-release-or-drop"),
    e.counters.latestIntentReplacedTotal > 0 &&
      e.counters.staleDroppedTotal <= 0 &&
      e.counters.microReleasedTotal <= 0 &&
      c.push("latest-intent-replacements-unresolved"));
  let d = "no-wave-intents-observed";
  return (
    e.disposed
      ? (d = "disposed")
      : e.counters.microReleasedTotal > 0
        ? (d = "micro-release-observed")
        : e.counters.staleDroppedTotal > 0
          ? (d = "stale-drop-protected")
          : e.counters.retrySlotTotal > 0
            ? (d = "pressure-retry-slot")
            : l
              ? (d = "latest-intent-slot-active")
              : e.counters.admittedTotal > 0
                ? (d = "live-delivery-observed")
                : (e.counters.deferredTotal > 0 || e.counters.overloadSlotTotal > 0) &&
                  (d = "admission-blocked"),
    {
      version: 1,
      reportKind: "xensonar-wave-starter-voice-pool-live-report",
      generatedAtIso: new Date().toISOString(),
      decision: d,
      pendingSlotCount: Math.max(0, e.pendingSlotCount),
      pendingSlotAgeMs: t,
      timerActive: e.timerActive,
      latestIntentSlotActive: l,
      pressureBias: $1e(e.pressureBias),
      activeScheduledToneCount: Math.max(0, Math.round(e.activeScheduledToneCount)),
      lastAdmissionKind: e.lastAdmissionKind,
      lastAdmissionReason: e.lastAdmissionReason,
      lastMicroDecisionKind: e.lastMicroDecisionKind,
      lastMicroDecisionReason: e.lastMicroDecisionReason,
      lastMicroGainScale: jI(e.lastMicroGainScale),
      lastMicroVoiceDemandMul: jI(e.lastMicroVoiceDemandMul),
      lastRequestAgeMs: n,
      lastDeferredAgeMs: r,
      lastFlushAgeMs: a,
      lastEmitAgeMs: o,
      lastMicroReleaseAgeMs: i,
      lastStaleDropAgeMs: s,
      counters: { ...e.counters },
      blockers: c,
      note: "Wave Starter voice-pool live report: inspects the audible main-thread fallback pool with latest-intent slot, strict stale drop, and micro-release without activating a Wave Starter Worklet."
    }
  );
}
function Y1e(e) {
  const t = X1e(e);
  return (typeof window < "u" && (window[K1e] = t), t);
}
const J1e = 900;
function Z1e(e) {
  let t = !1,
    n = null,
    r = !1,
    a = null,
    o = null,
    i = null,
    s = null,
    l = null;
  const c = () => e.nowMs?.() ?? performance.now(),
    d = e.setTimeoutFn ?? ((M, v) => window.setTimeout(M, v)),
    p = e.clearTimeoutFn ?? ((M) => window.clearTimeout(M)),
    f = () => $pe(e.getPolicy()),
    b = {
      requestTotal: 0,
      admittedTotal: 0,
      deferredTotal: 0,
      latestIntentReplacedTotal: 0,
      flushAttemptTotal: 0,
      retrySlotTotal: 0,
      microReleasedTotal: 0,
      staleDroppedTotal: 0,
      overloadSlotTotal: 0,
      emittedFromDeferredTotal: 0
    },
    g = () =>
      Y1e({
        nowMs: c(),
        pressureBias: e.getPressureBias(),
        activeScheduledToneCount: e.getActiveScheduledToneCount(),
        pendingSlotCount: 0,
        pendingRequestedAtMs: null,
        timerActive: !1,
        lastAdmissionKind: a,
        lastAdmissionReason: o,
        lastRequestAtMs: i,
        lastEmitAtMs: s,
        lastStaleDropAtMs: l,
        lastMicroDecisionKind: null,
        lastMicroDecisionReason: null,
        lastMicroGainScale: null,
        lastMicroVoiceDemandMul: null,
        lastDeferredAtMs: null,
        lastFlushAtMs: null,
        lastMicroReleaseAtMs: null,
        disposed: t,
        counters: b
      }),
    y = () => {
      n !== null && (p(n), (n = null));
    },
    x = () => {
      f().liveReports &&
        ((r = !0),
        n === null &&
          (n = d(() => {
            ((n = null), r && f().liveReports && g(), (r = !1));
          }, J1e)));
    },
    A = DW({
      diagnosticName: "special-input",
      nowMs: c,
      getPressureBias: e.getPressureBias,
      getActiveScheduledToneCount: e.getActiveScheduledToneCount,
      getAudioFrame: () => {
        const M = e.getAudioContext?.();
        return M
          ? M.state === "running"
            ? Math.round(M.currentTime * M.sampleRate)
            : NaN
          : c() * 48;
      },
      emitDirectAttack(M, v, w) {
        const R = f();
        (b.admittedTotal++,
          (s = c()),
          (a = "admit-full"),
          (o = "immediate-live-attack"),
          R.workletShadowMirroring &&
            U1e(e.getAudioContext?.() ?? null, {
              baseFreq: M,
              isSector: v,
              requestedAtMs: w?.requestedAtMs ?? s,
              pressureBias: e.getPressureBias(),
              activeScheduledToneCount: e.getActiveScheduledToneCount(),
              admissionKind: a,
              admissionReason: o,
              source: "request"
            }),
          e.recordAdaptiveAction("wave-starter-lane-admitted"),
          e.emitAttack(
            M,
            v,
            w?.waveStarterGestureLoopWorkletBridge || w?.keyboardGlissandoWorkletDirect
              ? {
                  ...w,
                  microOrchestrated: !0,
                  waveStarterGestureLoopWorkletOnly:
                    w.waveStarterGestureLoopWorkletBridge && !R.holdGestureLegacyFallback
                      ? !0
                      : w.waveStarterGestureLoopWorkletOnly
                }
              : w
          ));
      }
    });
  return {
    state: A.state,
    request(M, v = !1, w) {
      if (t) return;
      const R = w?.requestedAtMs ?? c();
      ((i = R), b.requestTotal++);
      const k = f();
      if (
        w?.waveStarterSpecialPathDisabled ||
        w?.fromDeferredSlot ||
        (w?.waveStarterGestureLoopWorkletBridge && !k.holdGestureLoopWorkletBridge) ||
        ((w?.synthWorkletFailoverCandidate || w?.sampleWorkletFailoverCandidate) &&
          !k.staleFailoverCandidates)
      ) {
        ((a = "special-path-disabled"), (o = "no-deferred-or-disabled-route"), x());
        return;
      }
      const I = b.admittedTotal;
      (A.request(M, v, { ...w, requestedAtMs: R }),
        b.admittedTotal === I &&
          ((a = "drop-overload"),
          (o = "live-budget-or-deadline"),
          c() - R > 20 &&
            (b.staleDroppedTotal++,
            (l = c()),
            e.recordAdaptiveAction("wave-starter-lane-stale-dropped"))),
        x());
    },
    flushDeferred() {},
    clearDeferredTimer() {},
    getLiveReport() {
      return ((r = !1), y(), g());
    },
    dispose() {
      ((t = !0), y(), (r = !1), A.dispose(), g());
    }
  };
}
const eAe = ({ runtimeRef: e, ...t }) => (e.current || (e.current = Z1e(t)), e.current),
  tAe = (e, t, n = !1, r) => {
    eAe(e).request(t, n, r);
  },
  nAe = (e) => {
    (e.current?.dispose(), (e.current = null));
  },
  S8 = "tape_halo",
  rAe = new Set(bS.map((e) => e.value));
function $w(e) {
  if (typeof e === "string" && e.startsWith("entrophon:"))
    return {
      kind: "preset",
      presetId: S8,
      entrophonPreset: e,
      entrophonDefinition: entrophonLiveDefinition(e)
    };
  if (e === "entrophon") return { kind: "preset", presetId: S8, entrophonPreset: "entrophon" };
  if (typeof e === "string" && e.startsWith("nodal:")) return { kind: "nodal", id: e };
  return e
    ? e.startsWith("sample:")
      ? { kind: "sample", sampleId: e.slice(7) }
      : rAe.has(e)
        ? { kind: "preset", presetId: e }
        : { kind: "preset", presetId: LF(e)?.waveStarterPresetId ?? S8 }
    : { kind: "preset", presetId: S8 };
}
function aAe(e) {
  switch (e) {
    case "fm_bell":
    case "steel_pan":
    case "velvet_bloom":
    case "shimmer_pad":
    case "dust_chime":
    case "granular_spark":
    case "gong":
    case "chime":
    case "shimmer":
      return 3;
    case "glass_ping":
    case "marimba":
    case "pizzicato":
    case "crystal_bowl":
    case "rubber_click":
    case "reed_pop":
    case "woodblock":
    case "kalimba":
    case "tine":
    case "reed_tap":
    case "dust":
      return 2;
    case "blip":
      return 1;
    default:
      return 1;
  }
}
function pL(e) {
  const launchX = Number.isFinite(e.options?.waveLaunchX) ? e.options.waveLaunchX : e.cursorX;
  let t = oZ(
    __XenAvalanche.timbreX(e.options, launchX),
    e.waveTimbreGradientEnabled,
    e.waveTimbreGradientX
  );
  const tb = e.options?.touchBright;
  if (typeof tb === "number" && tb > 0 && tb !== 1)
    t = {
      ...t,
      coreCutoffMul: t.coreCutoffMul * tb
    }; /* TOUCH-01: touch of a hardware key opens/closes the voice's existing tone filter (copy: the gradient object may be shared) */
  if (e.options?.holdSession && !e.options.holdSession.count) {
    e.options.holdSession.gradientEnabled = e.waveTimbreGradientEnabled;
    e.options.holdSession.gradientMode = e.waveTimbreGradientX;
    e.options.holdSession.initialGradientAmount = t.amount;
  }
  const { playbackFreq: n } = zhe({
      baseFreq: e.baseFreq,
      isSector: e.isSector,
      octaveHeld: e.octaveHeld,
      sourceLane: uxe(e.options) === "klaviatur" ? "keyboard" : "wave",
      openKeyboardPitch:
        Number.isFinite(e.options?.keyboardExactPitchHz) && e.options.keyboardExactPitchHz > 0
    }),
    r = Math.max(0.12, Math.min(3.35, 1 + e.swell * 2.35)),
    a = iZ(launchX, e.waveVolumeGradientEnabled, e.waveVolumeGradientX),
    o = e.options?.microOrchestrated ? Me(e.options.microGainScale ?? 0.84, 0.32, 1) : 1,
    i = e.options?.microOrchestrated ? Me(e.options.microVoiceDemandMul ?? 0.82, 0.28, 1) : 1,
    s =
      e.runtimeVolume *
      r *
      a *
      o *
      __xenHoldCaptureGain(e.options) *
      __xenHoldSlotGain(
        [e.options?.touchGain],
        0
      ); /* HWKB-02: touch of a hardware key, 1 when absent (computer keys, mouse, Enter) */
  return {
    playbackFreq: n,
    volume: s,
    swellScalar: r,
    waveVolumeGradientMul: a,
    microGainScale: o,
    microVoiceDemandMul: i,
    waveGradient: t
  };
}
const oAe = 32;
const B1 = [];
function v8(e) {
  const t = B1.find((r) => Object.is(r.amount, e));
  if (t) return t.curve;
  const n = aZ(e);
  return (B1.length >= oAe && B1.shift(), B1.push({ amount: e, curve: n }), n);
}
function iAe(e) {
  const {
      ctx: t,
      toneFreq: n,
      waveform: r,
      shapedCutoff: a,
      shapedResonance: o,
      waveGradient: i,
      renderPlan: s,
      mainOutput: l,
      auxTargets: c
    } = e,
    {
      actualDur: d,
      corePeakAt: p,
      colorDelay: f,
      colorPeakAt: b,
      dryDuckAt: g,
      jawariStart: y,
      jawariEnd: x,
      jawariPeak: A,
      vowel1Start: M,
      vowel1End: v,
      vowel1Peak: w,
      vowel2Start: R,
      vowel2End: k,
      vowel2Peak: I,
      shineHpStart: E,
      shineHpEnd: F,
      coreLevel: L,
      colorLevel: B
    } = s,
    O = s.startAt,
    T = t.createOscillator(),
    _ = t.createBiquadFilter(),
    G = t.createGain(),
    j = t.createGain(),
    N = t.createWaveShaper(),
    W = t.createWaveShaper(),
    V = t.createBiquadFilter(),
    U = t.createGain(),
    H = t.createBiquadFilter(),
    q = t.createGain(),
    K = t.createBiquadFilter(),
    Y = t.createGain(),
    J = t.createBiquadFilter(),
    Z = t.createGain(),
    X = t.createGain(),
    ne = t.createGain();
  return (
    (T.type = r),
    T.frequency.setValueAtTime(n, O),
    (_.type = "lowpass"),
    _.frequency.setValueAtTime(a, O),
    _.frequency.exponentialRampToValueAtTime(Math.max(280, a * (0.88 + i.shine * 0.05)), O + d),
    _.Q.setValueAtTime(o, O),
    G.gain.setValueAtTime(1e-4, O),
    G.gain.linearRampToValueAtTime(L, p),
    G.gain.exponentialRampToValueAtTime(Math.max(1e-4, L * i.dryLateMul), g),
    G.gain.exponentialRampToValueAtTime(1e-4, O + d),
    j.gain.setValueAtTime(i.exciterPreGain, O),
    (N.curve = v8(i.exciterDrive)),
    (W.curve = v8(i.jawariDrive)),
    (V.type = "bandpass"),
    V.frequency.setValueAtTime(y, O),
    V.frequency.exponentialRampToValueAtTime(A, b),
    V.frequency.exponentialRampToValueAtTime(x, O + d),
    V.Q.setValueAtTime(i.jawariQ, O),
    U.gain.setValueAtTime(i.jawariGain, O),
    (H.type = "bandpass"),
    H.frequency.setValueAtTime(M, O),
    H.frequency.exponentialRampToValueAtTime(w, b),
    H.frequency.exponentialRampToValueAtTime(v, O + d),
    H.Q.setValueAtTime(i.vowel1Q, O),
    q.gain.setValueAtTime(i.vowel1Gain, O),
    (K.type = "bandpass"),
    K.frequency.setValueAtTime(R, O),
    K.frequency.exponentialRampToValueAtTime(I, b),
    K.frequency.exponentialRampToValueAtTime(k, O + d),
    K.Q.setValueAtTime(i.vowel2Q, O),
    Y.gain.setValueAtTime(i.vowel2Gain, O),
    (J.type = "highpass"),
    J.frequency.setValueAtTime(E, O),
    J.frequency.exponentialRampToValueAtTime(F, O + d),
    Z.gain.setValueAtTime(i.shineGain, O),
    X.gain.setValueAtTime(1e-4, O),
    X.gain.setValueAtTime(1e-4, O + f),
    X.gain.linearRampToValueAtTime(B, b),
    X.gain.exponentialRampToValueAtTime(Math.max(1e-4, B * 0.46), O + Math.min(d * 0.52, 0.19)),
    X.gain.exponentialRampToValueAtTime(1e-4, O + d),
    ne.gain.setValueAtTime(0.92, O),
    T.connect(_),
    _.connect(G),
    G.connect(ne),
    T.connect(j),
    j.connect(N),
    N.connect(W),
    W.connect(V),
    V.connect(U),
    U.connect(X),
    N.connect(H),
    H.connect(q),
    q.connect(X),
    N.connect(K),
    K.connect(Y),
    Y.connect(X),
    N.connect(J),
    J.connect(Z),
    Z.connect(X),
    X.connect(ne),
    ne.connect(l),
    c.forEach((ee) => {
      ee && ee !== l && ne.connect(ee);
    }),
    {
      osc: T,
      finalOut: ne,
      dryFilter: _,
      nodesToDisconnect: [T, _, G, j, N, W, V, U, H, q, K, Y, J, Z, X, ne]
    }
  );
}
function sAe(e) {
  e.nodesToDisconnect.forEach((t) => {
    try {
      t.disconnect();
    } catch {}
  });
}
function HW(e) {
  const t = Math.max(0.04, e.duration * e.waveGradient.durationMul),
    n = e.gain * e.waveGradient.coreVolumeMul,
    r = Math.max(0.6, e.resonance + e.waveGradient.coreResonanceAdd),
    a = Me(e.cutoffHz * e.waveGradient.coreCutoffMul + e.waveGradient.coreCutoffAdd, 260, 7600);
  return {
    gradientDuration: t,
    shapedVolume: n,
    shapedResonance: r,
    shapedCutoff: a,
    useScheduledTonePath: e.waveGradient.amount <= 0.018
  };
}
function lAe(e) {
  const { waveGradient: t } = e,
    n = e.heldLong ? e.gradientDuration * 6 : e.gradientDuration,
    r = Me(e.attackSoftening ?? 1, 1, 4),
    a = Math.min(0.014, Math.max(0.001, n * 0.024 * Math.min(e.overloadSoftening, 1.22) * r)),
    o = e.now + a,
    i = t.colorDelay + (e.activeCount >= 80 ? 8e-4 : 0),
    s = e.now + i + t.colorAttack,
    l = Math.min(e.now + Math.min(0.016, n * 0.16), e.now + n * 0.42),
    c = e.now + n + 0.08,
    d = Math.pow(Me(e.toneFreq / 220, 0.5, 4), 0.08),
    p = Me(t.jawariFreqStart * d, 620, 3600),
    f = Me(t.jawariFreqEnd * d, 780, 4600),
    b = Me(t.vowel1Start * d, 360, 2300),
    g = Me(t.vowel1End * d, 480, 3100),
    y = Me(t.vowel2Start * d, 1200, 5200),
    x = Me(t.vowel2End * d, 1600, 7200),
    A = Me(t.shineHighpassStart * d, 1300, 6200),
    M = Me(t.shineHighpassEnd * d, 2e3, 9200),
    v = Math.max(2e-4, e.shapedVolume * e.gainScale),
    w = 1 / Math.sqrt(r),
    R = v * os(0.98, 0.78, t.amount) * w,
    k = (v * t.colorMix) / Math.max(1, e.overloadSoftening * 0.9 * Math.sqrt(r));
  return {
    startAt: e.now,
    actualDur: n,
    coreAttack: a,
    corePeakAt: o,
    colorDelay: i,
    colorPeakAt: s,
    dryDuckAt: l,
    stopAt: c,
    jawariStart: p,
    jawariEnd: f,
    jawariPeak: Math.max(p * 1.02, os(p, f, 0.58)),
    vowel1Start: b,
    vowel1End: g,
    vowel1Peak: Math.max(b * 1.02, os(b, g, 0.52)),
    vowel2Start: y,
    vowel2End: x,
    vowel2Peak: Math.max(y * 1.03, os(y, x, 0.62)),
    shineHpStart: A,
    shineHpEnd: M,
    masterLevel: v,
    coreLevel: R,
    colorLevel: k
  };
}
function cAe() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function uAe(e) {
  const t = Number.isFinite(e.delaySec) ? Number(e.delaySec) : 0;
  if (Number.isFinite(e.audioStartSec)) return e.audioStartSec + t;
  if (
    e.audioClockRunning === !1 ||
    e.requestedAtMs === void 0 ||
    !Number.isFinite(e.requestedAtMs) ||
    !Number.isFinite(e.requestNowMs)
  )
    return e.audioNowSec + t;
  const n = Math.max(0, (e.requestNowMs - e.requestedAtMs) / 1e3);
  return e.audioNowSec - n + t;
}
function VW(e) {
  const t = e.silentHotPath ? () => {} : ea,
    n = HW({
      waveGradient: e.waveGradient,
      duration: e.duration,
      gain: e.gain,
      resonance: e.resonance,
      cutoffHz: e.cutoffHz
    }),
    { gradientDuration: r, shapedVolume: a, shapedResonance: o, shapedCutoff: i } = n,
    s = e.requestedAtMs !== void 0 && Number.isFinite(e.requestedAtMs),
    l = uAe({
      audioNowSec: e.ctx.currentTime,
      requestNowMs: cAe(),
      requestedAtMs: e.requestedAtMs,
      delaySec: e.delay,
      audioClockRunning: e.ctx.state === "running",
      audioStartSec: e.entrophonWaveActive === true ? e.directAudioTimeSec : void 0
    });
  const c = e.entrophonWaveActive === true,
    c11Timing = c && rg.get(e.ctx)?.owned,
    firstHit = e.firstHit === true;
  if (
    s &&
    !(firstHit
      ? Jp(e.ctx, l, __xenKeyAttackStaleMs / 1e3)
      : c11Timing
        ? __entTargetIsCurrent(e.ctx, l)
        : Jp(e.ctx, l, 0.02))
  )
    return (t("scheduled-tone-oscillator", "voice-rejected", 1), !1);
  const lSafe = firstHit && s ? Math.max(l, e.ctx.currentTime) : l;
  if (!c && __wave39Owned(e.ctx)) return __wave39PlayTone(e, n, lSafe);
  if (n.useScheduledTonePath || c)
    return e.playScheduledTone(e.toneFreq, e.delay, r, e.waveform, a, o, i, e.waveTargets, {
      source: "wave",
      lane: e.lane,
      holdSession: e.holdSession,
      admissionResult: true,
      plan: e.wavePlan,
      prominence: e.prominence,
      intendedStartTimeSec: s ? lSafe : void 0,
      heldLong: e.heldLong,
      waveGradient: e.waveGradient,
      entrophonWaveActive: c,
      entrophonDefinition: e.entrophonDefinition
    });
  const d = e.activeScheduledTonesRef.current.length,
    p = Math.max(l, e.ctx.currentTime + 0.005);
  let f = null,
    b = 1,
    g = 1,
    y = e.waveTargets;
  if (e.wavePlan) {
    if (((f = e.transientRuntime.admitVoice(e.wavePlan, e.prominence)), !f))
      return (t("scheduled-tone-oscillator", "voice-rejected", 1), !1);
    ((b = f.plan.envelopeScale),
      (g = f.plan.gainScale),
      (y =
        e.waveTargetPrefixes && e.transientRuntime.pickPreparedTargets
          ? e.transientRuntime.pickPreparedTargets(e.waveTargetPrefixes, f)
          : e.transientRuntime.pickTargets(y, f)));
  } else {
    if (((b = d >= 72 ? 1.35 : 1), d >= 120))
      return (t("scheduled-tone-oscillator", "voice-rejected", 1), !1);
    d >= 92
      ? (y = e.waveTargetPrefixes?.[1] ?? y.slice(0, 1))
      : d >= 72 && (y = e.waveTargetPrefixes?.[2] ?? y.slice(0, 2));
  }
  const x = lAe({
      waveGradient: e.waveGradient,
      toneFreq: e.toneFreq,
      now: p,
      gradientDuration: r,
      shapedVolume: a,
      activeCount: d,
      heldLong: e.heldLong,
      gainScale: g,
      overloadSoftening: b,
      attackSoftening: e.attackSoftening ?? 1
    }),
    { stopAt: A } = x,
    M = iAe({
      ctx: e.ctx,
      toneFreq: e.toneFreq,
      waveform: e.waveform,
      shapedCutoff: i,
      shapedResonance: o,
      waveGradient: e.waveGradient,
      renderPlan: x,
      mainOutput: e.mainOutput,
      auxTargets: y
    }),
    { osc: v, finalOut: w, dryFilter: R } = M,
    k = {
      osc: v,
      gain: w,
      filter: R,
      ticket: f,
      holdOwner: e.heldLong ? "wave-sustain" : void 0,
      liveLengthOwner: "wave"
    };
  return (
    (v.onended = Xx({
      activeScheduledTonesRef: e.activeScheduledTonesRef,
      transientRuntime: e.transientRuntime,
      activeTone: k,
      disconnect: () => sAe(M)
    })),
    v.start(p),
    v.stop(A),
    !0
  );
}

