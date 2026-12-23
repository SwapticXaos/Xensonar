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

const __XenP36SamplePreviewOwner = (() => {
  const active = new WeakMap();
  function stop(ctx) {
    const previous = active.get(ctx);
    if (!previous) return false;
    active.delete(ctx);
    const now = Math.max(0, ctx.currentTime),
      end = now + 0.008;
    try {
      const control = previous.gain.gain;
      const level = Math.max(1e-5, control.value);
      control.cancelScheduledValues(now);
      control.setValueAtTime(level, now);
      control.linearRampToValueAtTime(0.00001, end);
    } catch {}
    try {
      previous.source.stop(end + 0.002);
    } catch {}
    return true;
  }
  function claim(ctx, voice) {
    stop(ctx);
    active.set(ctx, voice);
    return () => {
      if (active.get(ctx) === voice) active.delete(ctx);
    };
  }
  return Object.freeze({ claim, stop });
})();
const __XenGranularClock06 = (() => {
  const ids = new WeakMap(),
    cache = new Map();
  let idSeed = 0,
    cacheBytes = 0,
    prepared = 0,
    missed = 0;
  const maxBytes = 24 * 1024 * 1024,
    maxEntries = 18;
  function keyFor(e) {
    let id = ids.get(e.buffer);
    if (!id) {
      id = ++idSeed;
      ids.set(e.buffer, id);
    }
    return [
      id,
      e.ctx.sampleRate,
      e.rate.toPrecision(9),
      e.duration.toPrecision(9),
      e.sliceEndSec ?? "",
      e.phase
    ].join("|");
  }
  function trim() {
    while (cache.size > maxEntries || cacheBytes > maxBytes) {
      const k = cache.keys().next().value;
      if (k === undefined) break;
      const v = cache.get(k);
      cache.delete(k);
      if (v?.bytes) cacheBytes -= v.bytes;
    }
  }
  function available() {
    return typeof OfflineAudioContext === "function";
  }
  function prepare(e) {
    if (!available()) return Promise.resolve(null);
    const key = keyFor(e),
      hit = cache.get(key);
    if (hit) {
      cache.delete(key);
      cache.set(key, hit);
      return hit.promise;
    }
    const entry = { promise: null, bytes: 0, buffer: null };
    entry.promise = (async () => {
      // LIVEPERF01: cold preparation must leave the live note's call stack first.
      // Each later task builds at most 16 grains; audio timestamps stay offline.
      await new Promise((resolve) => setTimeout(resolve, 0));
      if (cache.get(key) !== entry || e.ctx.state === "closed") return null;
      const length = Math.ceil((e.duration + 0.05) * e.ctx.sampleRate),
        channels = Math.min(2, Math.max(1, e.buffer.numberOfChannels || 1));
      if (length < 128 || length > e.ctx.sampleRate * 5.1) return null;
      const o = new OfflineAudioContext(channels, length, e.ctx.sampleRate),
        shape = Dwe(e.rate, e.duration),
        safeRate = e.rate > 0 && Number.isFinite(e.rate) ? e.rate : shape.safeRate;
      const count = Math.max(10, Math.ceil(e.duration / shape.grainSpacing) + 1),
        slice = Math.max(0.001, Math.min(e.buffer.duration, e.sliceEndSec ?? e.buffer.duration));
      if (count > 900) return null;
      const grainSrc = Math.max(0.001, Math.min(slice, shape.grainDurOut * e.rate * 1.12)),
        maxStart = Math.max(0, slice - grainSrc);
      const overlap = Math.max(1, shape.grainDurOut / shape.grainSpacing);
      const gains = Float32Array.from(Iwe, (v) => v * Math.min(1, 2 / overlap));
      for (let i = 0; i < count; i++) {
        if (i > 0 && (i & 15) === 0) {
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (cache.get(key) !== entry || e.ctx.state === "closed") return null;
        }
        const at = i * shape.grainSpacing;
        if (at >= e.duration - 0.003) break;
        const phase = Math.sin((i + 1) * 1.618 + ((e.phase * 2.399963229728653) % (Math.PI * 2))),
          jitter = phase * shape.grainDurOut * safeRate * shape.jitterRatio;
        const offset = JI((maxStart * i) / Math.max(1, count - 1) + jitter, 0, maxStart);
        const seconds = Math.max(0.014, Math.min(shape.grainDurOut, e.duration - at)),
          sourceSeconds = Math.max(0, Math.min(slice - offset, seconds * safeRate * 1.12));
        if (sourceSeconds < 0.001) continue;
        const src = o.createBufferSource(),
          gain = o.createGain();
        src.buffer = e.buffer;
        src.playbackRate.setValueAtTime(safeRate, at);
        gain.gain.setValueCurveAtTime(gains, at, seconds);
        src.connect(gain);
        gain.connect(o.destination);
        src.start(at, offset, sourceSeconds);
        src.stop(Math.min(e.duration + 0.03, at + seconds + 0.02));
      }
      const result = await o.startRendering();
      prepared++;
      return result;
    })()
      .catch(() => null)
      .then((buf) => {
        // An evicted in-flight entry must never mutate a replacement of its key.
        if (cache.get(key) !== entry) return buf;
        if (!buf) {
          cache.delete(key);
          missed++;
          return null;
        }
        entry.buffer = buf;
        entry.bytes = buf.length * buf.numberOfChannels * 4;
        cacheBytes += entry.bytes;
        trim();
        return buf;
      });
    cache.set(key, entry);
    trim();
    return entry.promise;
  }
  function readyOrQueue(e) {
    if (!available()) return null;
    const key = keyFor(e),
      entry = cache.get(key);
    if (entry?.buffer) {
      cache.delete(key);
      cache.set(key, entry);
      return entry.buffer;
    }
    if (!entry) void prepare(e);
    return null;
  }
  function stats() {
    return { entries: cache.size, bytes: cacheBytes, prepared, missed };
  }
  return Object.freeze({ available, prepare, readyOrQueue, stats });
})();
function J2(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
async function dAe(e) {
  const lengthRevision = __xenLiveLengthRevision(e.ctx),
    voiceEpoch = __xenVoiceEpoch(e.ctx);
  const requested = Number.isFinite(e.requestedAtMs ?? NaN) ? Number(e.requestedAtMs) : MS();
  const requestedAudio = e.ctx.currentTime,
    clockToken = e.sampleClock04Token;
  const abandon = () => {
    if (clockToken) __XenSampleClock04.finish(clockToken);
    return false;
  };
  if (clockToken && !__XenSampleClock04.live(clockToken)) return abandon();
  const loaded = await TF({
    sampleId: e.sampleId,
    ctx: e.ctx,
    scheduledStartTime: e.sampleClock04AtSec
  });
  if (
    !loaded?.buffer ||
    e.ctx.state !== "running" ||
    voiceEpoch !== __xenVoiceEpoch(e.ctx) ||
    lengthRevision !== __xenLiveLengthRevision(e.ctx) ||
    (clockToken && !__XenSampleClock04.live(clockToken))
  )
    return abandon();
  const { ctx, baseFreq, volume, output, auxTargets = [], isSector = false } = e;
  if (clockToken && e.sampleClock04AtSec - ctx.currentTime < 0.006) return abandon();
  if (
    !FF({
      ctx,
      requestedAtMs: requested,
      requestedAudioTime: clockToken ? ctx.currentTime : requestedAudio,
      scheduledStartTime: e.sampleClock04AtSec,
      maxScheduledLatenessSec: 0.008
    }).fresh
  )
    return abandon();
  let ticket = null;
  const nodes = [];
  let source,
    liveTone = null,
    grainCancel = null;
  const own = (node) => (nodes.push(node), node);
  const lease = __xenCreateVoiceLease({
    context: ctx,
    renderer: "manual-pcm",
    releaseTicket: () => ticket?.release(),
    stop: () => {
      try {
        grainCancel?.();
      } catch {}
      if (liveTone) liveTone.dispose();
      else
        try {
          source?.stop();
        } catch {}
    },
    disconnect: () => {
      if (liveTone && e.activeScheduledTonesRef) {
        const list = e.activeScheduledTonesRef.current,
          index = list.indexOf(liveTone);
        if (index >= 0) list.splice(index, 1);
      }
      for (const node of nodes)
        try {
          node.disconnect();
        } catch {}
    }
  });
  let forgetPreview = null;
  const cleanup = () => {
    forgetPreview?.();
    lease.onEnded();
    if (clockToken) __XenSampleClock04.finish(clockToken);
  };
  try {
    const playback = vg({
      loaded,
      targetHz: baseFreq,
      minRate: 0.25,
      maxRate: 4,
      openMusicalPitch: e.sampleRole === "keyboard"
    });
    const liveProfile =
      e.previewFullSample === true
        ? null
        : __XenLiveSampleProfiles.active(e.sampleRole === "keyboard" ? "keyboard" : "waveStarter");
    const exactRate = liveProfile
      ? baseFreq / (loaded.baseHz > 24 ? loaded.baseHz : 220)
      : playback.playbackRate;
    const liveTiming = liveProfile
      ? __xenLiveSampleDuration({
          bufferDuration: loaded.buffer.duration,
          playbackRate: exactRate,
          profile: liveProfile
        })
      : null;
    const renderRate = liveTiming?.playbackRate ?? exactRate;
    // P36-2: Preview is an audition of the complete SOURCE file, not a live keyboard note.
    // Limit the preview by source duration at the actual playback rate; all LIVE
    // one-shot/loop policies and their shorter envelopes remain unchanged.
    const previewNaturalSec = loaded.buffer.duration / playback.playbackRate;
    const previewRequestedSec =
      Number.isFinite(e.previewDurationSec) && e.previewDurationSec > 0
        ? e.previewDurationSec
        : previewNaturalSec;
    const liveCap = __XenP36SessionSampleLength.cap(e.sampleRole ?? "wave", e.sampleId);
    const liveDuration = J2(playback.targetDurationSec, 0.18, 2);
    const duration = liveTiming
        ? liveTiming.duration
        : e.previewFullSample === true
          ? Math.max(0.02, Math.min(previewNaturalSec, previewRequestedSec))
          : liveCap !== null
            ? Math.min(liveDuration, liveCap)
            : liveDuration,
      release = liveTiming ? liveTiming.tailFade : Math.min(0.08, duration * 0.22);
    const start = clockToken ? e.sampleClock04AtSec : ctx.currentTime + 0.002;
    const fixedGranular = liveProfile?.pitchMode === "granular";
    const aheadGranular = !!clockToken && fixedGranular && __XenGranularClock06.available();
    if (
      clockToken &&
      (!__XenSampleClock04.live(clockToken) ||
        ctx.currentTime + 0.006 >= start ||
        voiceEpoch !== __xenVoiceEpoch(ctx) ||
        lengthRevision !== __xenLiveLengthRevision(ctx))
    ) {
      cleanup();
      return false;
    }
    ticket = e.acquireVoice?.({ start, end: start + duration + 0.02, clockToken });
    if (e.acquireVoice && !ticket) {
      cleanup();
      return false;
    }
    const granularPCM = aheadGranular
      ? __XenGranularClock06.readyOrQueue({
          ctx,
          buffer: loaded.buffer,
          rate: renderRate,
          duration,
          sliceEndSec: liveTiming?.sliceEndSec,
          phase: clockToken.id % 2
        })
      : null;
    if (
      clockToken &&
      (!__XenSampleClock04.live(clockToken) ||
        ctx.currentTime + 0.006 >= start ||
        voiceEpoch !== __xenVoiceEpoch(ctx) ||
        lengthRevision !== __xenLiveLengthRevision(ctx))
    ) {
      cleanup();
      return false;
    }
    const high = own(ctx.createBiquadFilter()),
      low = own(ctx.createBiquadFilter());
    const pan = own(ctx.createStereoPanner()),
      master = own(ctx.createGain()),
      dry = own(ctx.createGain());
    // If OfflineAudioContext is unavailable/unsupported for this duration, keep the original
    // granular timbre path. It remains a documented timing fallback, never an invented sample.
    source = own(ctx.createBufferSource());
    const peak = Math.max(2e-4, volume * (isSector ? 1.08 : 1) * (ticket?.gainScale ?? 1));
    source.buffer = granularPCM ?? loaded.buffer;
    source.playbackRate.setValueAtTime(
      granularPCM ? 1 : liveTiming ? renderRate : playback.playbackRate,
      start
    );
    source.loop = granularPCM
      ? false
      : fixedGranular
        ? true
        : liveProfile
          ? false
          : e.previewFullSample === true
            ? false
            : playback.shouldLoop;
    high.type = "highpass";
    high.frequency.setValueAtTime(42, start);
    low.type = "lowpass";
    low.frequency.setValueAtTime(J2(2400 + baseFreq * 6, 1800, 7600), start);
    low.Q.setValueAtTime(0.9, start);
    pan.pan.setValueAtTime(J2((Math.random() * 2 - 1) * 0.24, -0.3, 0.3), start);
    master.gain.setValueAtTime(1e-4, start);
    master.gain.linearRampToValueAtTime(peak, start + 0.005);
    master.gain.setValueAtTime(
      peak,
      Math.max(start + (liveTiming ? 0.006 : 0.025), start + duration - release)
    );
    master.gain.exponentialRampToValueAtTime(1e-4, start + duration);
    dry.gain.setValueAtTime(1, start);
    const holdBus = fixedGranular ? own(ctx.createGain()) : null;
    if (holdBus) {
      const shape = Dwe(renderRate, duration),
        overlap = Math.max(1, shape.grainDurOut / shape.grainSpacing);
      holdBus.gain.setValueAtTime(Math.min(1, 2 / overlap) * 1.1, start);
      holdBus.connect(high);
    }
    if (granularPCM) {
      source.connect(holdBus);
    } else if (fixedGranular) {
      const silent = own(ctx.createGain());
      silent.gain.setValueAtTime(0, start);
      source.connect(silent);
      silent.connect(high);
    } else {
      source.connect(dry);
      dry.connect(high);
    }
    if (fixedGranular && !granularPCM)
      grainCancel = jwe({
        ctx,
        destination: holdBus,
        buffer: loaded.buffer,
        noteStart: start,
        noteEnd: start + duration,
        nominalDur: duration,
        playbackRate: renderRate,
        unclampedPitch: true,
        normalizeGains: true,
        sliceEndSec: liveTiming?.sliceEndSec
      });
    high.connect(low);
    low.connect(pan);
    pan.connect(master);
    master.connect(output);
    (ticket?.auxTargets ?? auxTargets).forEach((target) => {
      if (target && target !== output) master.connect(target);
    });
    source.start(
      start,
      0,
      granularPCM
        ? duration
        : fixedGranular || (!liveProfile && playback.shouldLoop && e.previewFullSample !== true)
          ? undefined
          : Math.min(
              liveTiming?.sliceEndSec ?? loaded.buffer.duration,
              duration * (liveTiming ? renderRate : playback.playbackRate)
            )
    );
    source.stop(start + duration + 0.02);
    if (e.previewFullSample === true)
      forgetPreview = __XenP36SamplePreviewOwner.claim(ctx, { source, gain: master });
    liveTone = __xenAttachSampleHold({
      ctx,
      source,
      dry,
      master,
      input: holdBus ?? high,
      buffer: loaded.buffer,
      rate: liveTiming ? renderRate : playback.playbackRate,
      start,
      duration,
      peak,
      release,
      loop: source.loop,
      heldLong: e.heldLong,
      sliceEndSec: liveTiming?.sliceEndSec,
      elasticBaseGranular: fixedGranular,
      exactHoldPitch: !!liveProfile,
      tailFadeSec: liveTiming?.tailFade,
      stopBaseGranular: fixedGranular
        ? () => {
            grainCancel?.();
            grainCancel = null;
          }
        : null,
      cleanup
    });
    e.activeScheduledTonesRef?.current.push(liveTone);
    lease.commit();
    if (clockToken && !__XenSampleClock04.attach(clockToken, () => lease.cut())) return false;
    return true;
  } catch {
    try {
      source?.stop();
    } catch {}
    liveTone?.dispose();
    cleanup();
    return false;
  }
}
const mAe = "__XENSONAR_WAVE_STARTER_SAMPLE_BUFFER_TOKEN_SHADOW__",
  pAe = 2,
  hAe = 2.5;
let WW = 0,
  qW = 0,
  QW = 0,
  YA = 0,
  UW = null,
  KW = null,
  Fp = null,
  fAe = 0;
function gAe() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function A8(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function bAe(e) {
  return encodeURIComponent(e || "unknown-sample").slice(0, 160);
}
function hL(e) {
  return `wave-starter-sample-buffer:${bAe(e)}`;
}
function yAe(e) {
  const t = [],
    n = Math.min(e.maxChannels, Math.max(1, e.buffer.numberOfChannels)),
    r = Math.min(e.maxFrames, e.buffer.length);
  for (let a = 0; a < n; a += 1) {
    const o = e.buffer.getChannelData(a);
    t.push(o.slice(0, r));
  }
  return t;
}
async function SAe(e) {
  const t = await pg(e.sampleId, e.ctx);
  if (!t?.buffer) return null;
  const n = vg({
      loaded: t,
      targetHz: e.targetFreqHz,
      minRate: 0.25,
      maxRate: 4,
      openMusicalPitch: e.sampleRole === "keyboard"
    }),
    r = t.buffer,
    a = Math.max(1, Math.floor(r.sampleRate * hAe)),
    o = yAe({ buffer: r, maxChannels: pAe, maxFrames: a }),
    i = o[0]?.length ?? 0;
  return {
    descriptor: {
      version: 1,
      shadowKind: "wave-starter-sample-buffer-token-shadow",
      sampleId: e.sampleId,
      bufferToken: hL(e.sampleId),
      generation: (fAe += 1),
      createdAtMs: gAe(),
      audioBufferSampleRate: r.sampleRate,
      contextSampleRate: e.ctx.sampleRate,
      channelCount: r.numberOfChannels,
      copiedChannelCount: o.length,
      frameCount: r.length,
      copiedFrameCount: i,
      durationSec: r.duration,
      copiedDurationSec: i / Math.max(1, r.sampleRate),
      baseHz: t.baseHz ?? null,
      baseHzSource: t.baseHzSource ?? null,
      tempoPitchLinked: t.tempoPitchLinked,
      playbackDurationSec: t.playbackDurationSec ?? null,
      playbackRate: A8(n.playbackRate, 0.25, 4),
      targetDurationSec: A8(n.targetDurationSec, 0.18, 2),
      shouldLoop: n.shouldLoop,
      transferableChannelDataAvailable: o.length > 0 && i > 0,
      renderPilotOneShotEligible: !0,
      renderPilotLoopDisabled: !0,
      sampleFailoverEligibleOnlyWhenHydrated: !0,
      forbidsGenericSampleSubstitution: !0
    },
    channelData: o,
    transfer: o.map((l) => l.buffer)
  };
}
function u0(e) {
  const t = e.pilotReport ?? xu();
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-sample-buffer-token-shadow",
    generatedAtIso: new Date().toISOString(),
    decision: e.decision,
    lastDescriptor: UW,
    lastBlockedSampleSpec: KW,
    lastError: Fp,
    tokenCreatedCount: WW,
    hydrationPostedCount: qW,
    hydrationPreparedCount: QW,
    hydrationFailedCount: YA,
    workletAcceptedCount: t.sampleBufferTokenShadowAcceptedCount,
    workletRejectedCount: t.sampleBufferTokenShadowRejectedCount,
    workletHydratedTokenCount: t.sampleBufferTokenHydratedCount,
    lastWorkletToken: t.sampleBufferLastToken,
    lastRejectReason: t.sampleBufferLastRejectReason,
    sampleFailoverStillBlocked: t.sampleFailoverCandidateAcceptedCount <= 0,
    sampleFailoverEligibleOnlyWhenHydrated: !0,
    sampleRenderingDisabledUntilPilot: !1,
    sampleRendererPilotEnabled: !0,
    sampleRendererOneShotOnly: !0,
    synthFallbackForbiddenForSamples: !0,
    forbidsGenericSampleSubstitution: !0,
    detail: e.detail
  };
}
function d0(e) {
  return (typeof window < "u" && (window[mAe] = e), e);
}
function vAe(e) {
  return (
    (WW += 1),
    (Fp = null),
    d0(
      u0({
        decision: "sample-buffer-token-created",
        detail: `Sample-Wave Starter has a deterministic buffer token (${hL(e)}); Worklet one-shot rendering remains gated until a matching sample failover candidate is posted.`
      })
    )
  );
}
function GI(e, t) {
  return (
    (KW = e),
    (Fp = null),
    d0(
      u0({
        decision: "sample-failover-blocked-until-buffer-token-hydrated",
        pilotReport: t,
        detail:
          "Sample-Wave Starter failover is blocked: a token may exist, but sample rendering is forbidden until the Worklet has accepted a matching buffer shadow."
      })
    )
  );
}
async function AAe(e) {
  if ((vAe(e.sampleId), !e.ctx))
    return (
      (YA += 1),
      (Fp = "missing-audio-context"),
      d0(
        u0({
          decision: "sample-buffer-token-shadow-load-failed",
          detail:
            "Sample buffer token shadow could not be hydrated because no AudioContext was available."
        })
      )
    );
  try {
    const t = await SAe({
      ctx: e.ctx,
      sampleId: e.sampleId,
      targetFreqHz: e.targetFreqHz,
      sampleRole: e.sampleRole
    });
    if (!t)
      return (
        (YA += 1),
        (Fp = "sample-buffer-load-failed"),
        d0(
          u0({
            decision: "sample-buffer-token-shadow-load-failed",
            detail:
              "Sample buffer token shadow could not load a sample buffer. Legacy sample playback remains the only audible path."
          })
        )
      );
    ((QW += 1), (qW += 1), (UW = t.descriptor), (Fp = null));
    const n = H1e(e.ctx, t);
    return d0(
      u0({
        decision: "sample-buffer-token-hydration-posted",
        pilotReport: n,
        detail:
          "Sample buffer token shadow was posted to the Worklet bridge. Rendering is still disabled until an explicit sample failover pilot is introduced."
      })
    );
  } catch (t) {
    return (
      (YA += 1),
      (Fp = t instanceof Error ? t.message : String(t)),
      d0(
        u0({
          decision: "sample-buffer-token-shadow-load-failed",
          detail:
            "Sample buffer token shadow failed during async hydration. Legacy sample playback remains unchanged."
        })
      )
    );
  }
}
function $W(e) {
  return e.kind === "sample";
}
function XW(e) {
  return (
    !e.sampleClock04Token &&
      e.primeTokenShadow !== !1 &&
      AAe({
        ctx: e.ctx,
        sampleId: e.selection.sampleId,
        targetFreqHz: e.baseFreq,
        sampleRole: e.sampleRole
      }),
    dAe({
      ctx: e.ctx,
      activeScheduledTonesRef: e.activeScheduledTonesRef,
      acquireVoice: e.acquireVoice,
      requestedAtMs: e.requestedAtMs,
      sampleId: e.selection.sampleId,
      heldLong: e.heldLong,
      baseFreq: e.baseFreq,
      volume: e.volume,
      isSector: e.isSector,
      output: e.output,
      auxTargets: e.auxTargets,
      previewFullSample: e.previewFullSample,
      previewDurationSec: e.previewDurationSec,
      sampleRole: e.sampleRole,
      sampleClock04AtSec: e.sampleClock04AtSec,
      sampleClock04Token: e.sampleClock04Token
    })
  );
}
const xAe = "wave-starter-synth-preset-v1",
  MAe = {
    glass_ping: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.4,
        waveform: "triangle",
        gainMul: 1,
        resonance: 2,
        cutoffHz: 1800,
        prominence: 1
      }
    ],
    soft_pluck: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.3,
        waveform: "sine",
        gainMul: 1,
        resonance: 1,
        cutoffHz: 1200,
        prominence: 1
      }
    ],
    bell_tone: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.5,
        waveform: "sine",
        gainMul: 0.8,
        resonance: 1,
        cutoffHz: 2400,
        prominence: 1
      },
      {
        freqMul: 2,
        delay: 0.02,
        duration: 0.3,
        waveform: "triangle",
        gainMul: 0.4,
        resonance: 1,
        cutoffHz: 2400,
        prominence: 0.56
      }
    ],
    clean_pluck: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.25,
        waveform: "sawtooth",
        gainMul: 0.7,
        resonance: 3,
        cutoffHz: 800,
        prominence: 1
      }
    ],
    deep_sub: [
      {
        freqMul: 0.5,
        delay: 0,
        duration: 0.55,
        waveform: "sine",
        gainMul: 0.9,
        resonance: 1.4,
        cutoffHz: 620,
        prominence: 1
      },
      {
        freqMul: 0.75,
        delay: 0.03,
        duration: 0.45,
        waveform: "triangle",
        gainMul: 0.35,
        resonance: 1.2,
        cutoffHz: 900,
        prominence: 0.6
      }
    ],
    vibrato_glass: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.52,
        waveform: "triangle",
        gainMul: 0.78,
        resonance: 1.8,
        cutoffHz: 2100,
        prominence: 1
      },
      {
        freqMul: 2.01,
        delay: 0.018,
        duration: 0.46,
        waveform: "sine",
        gainMul: 0.34,
        resonance: 1.1,
        cutoffHz: 2600,
        prominence: 0.52
      },
      {
        freqMul: 0.998,
        delay: 0.028,
        duration: 0.62,
        waveform: "sine",
        gainMul: 0.22,
        resonance: 1,
        cutoffHz: 1700,
        prominence: 0.34
      }
    ],
    tape_halo: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.7,
        waveform: "triangle",
        gainMul: 0.72,
        resonance: 1.6,
        cutoffHz: 1400,
        prominence: 1
      },
      {
        freqMul: 1.5,
        delay: 0.03,
        duration: 0.56,
        waveform: "sine",
        gainMul: 0.32,
        resonance: 1,
        cutoffHz: 1800,
        prominence: 0.54
      },
      {
        freqMul: 0.5,
        delay: 0.05,
        duration: 0.64,
        waveform: "sine",
        gainMul: 0.24,
        resonance: 0.9,
        cutoffHz: 900,
        prominence: 0.3
      }
    ],
    membrane_thump: [
      {
        freqMul: 0.5,
        delay: 0,
        duration: 0.24,
        waveform: "triangle",
        gainMul: 0.95,
        resonance: 1.2,
        cutoffHz: 520,
        prominence: 1
      },
      {
        freqMul: 0.98,
        delay: 0.01,
        duration: 0.16,
        waveform: "sine",
        gainMul: 0.24,
        resonance: 1,
        cutoffHz: 760,
        prominence: 0.42
      }
    ],
    reed_sigh: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.28,
        waveform: "square",
        gainMul: 0.7,
        resonance: 2.4,
        cutoffHz: 1200,
        prominence: 1
      },
      {
        freqMul: 1.5,
        delay: 0.018,
        duration: 0.32,
        waveform: "triangle",
        gainMul: 0.24,
        resonance: 2.8,
        cutoffHz: 1700,
        prominence: 0.46
      }
    ],
    spark_chime: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.18,
        waveform: "sine",
        gainMul: 0.72,
        resonance: 3.6,
        cutoffHz: 3e3,
        prominence: 1
      },
      {
        freqMul: 2.48,
        delay: 0.01,
        duration: 0.12,
        waveform: "triangle",
        gainMul: 0.22,
        resonance: 2.2,
        cutoffHz: 4200,
        prominence: 0.34
      },
      {
        freqMul: 3.72,
        delay: 0.016,
        duration: 0.1,
        waveform: "sine",
        gainMul: 0.12,
        resonance: 1.6,
        cutoffHz: 5200,
        prominence: 0.18
      }
    ],
    bowed_glass: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.82,
        waveform: "triangle",
        gainMul: 0.66,
        resonance: 1.8,
        cutoffHz: 2e3,
        prominence: 1
      },
      {
        freqMul: 2.01,
        delay: 0.06,
        duration: 0.74,
        waveform: "sine",
        gainMul: 0.24,
        resonance: 1.1,
        cutoffHz: 2800,
        prominence: 0.42
      },
      {
        freqMul: 0.5,
        delay: 0.03,
        duration: 0.64,
        waveform: "sine",
        gainMul: 0.14,
        resonance: 0.9,
        cutoffHz: 1200,
        prominence: 0.24
      }
    ],
    kalimba_tine: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.24,
        waveform: "triangle",
        gainMul: 0.76,
        resonance: 2.2,
        cutoffHz: 2200,
        prominence: 1
      },
      {
        freqMul: 2.04,
        delay: 0.012,
        duration: 0.16,
        waveform: "sine",
        gainMul: 0.2,
        resonance: 1.2,
        cutoffHz: 3200,
        prominence: 0.34
      }
    ],
    gong_wash: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.64,
        waveform: "sine",
        gainMul: 0.72,
        resonance: 1.6,
        cutoffHz: 1600,
        prominence: 1
      },
      {
        freqMul: 1.5,
        delay: 0.02,
        duration: 0.52,
        waveform: "triangle",
        gainMul: 0.24,
        resonance: 1.1,
        cutoffHz: 2200,
        prominence: 0.46
      },
      {
        freqMul: 2.48,
        delay: 0.06,
        duration: 0.4,
        waveform: "sine",
        gainMul: 0.14,
        resonance: 1,
        cutoffHz: 2600,
        prominence: 0.24
      }
    ],
    chime_spray: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.2,
        waveform: "sine",
        gainMul: 0.68,
        resonance: 3.8,
        cutoffHz: 3400,
        prominence: 1
      },
      {
        freqMul: 2.62,
        delay: 0.01,
        duration: 0.12,
        waveform: "triangle",
        gainMul: 0.2,
        resonance: 2.2,
        cutoffHz: 4600,
        prominence: 0.34
      },
      {
        freqMul: 3.94,
        delay: 0.016,
        duration: 0.1,
        waveform: "sine",
        gainMul: 0.12,
        resonance: 1.8,
        cutoffHz: 5400,
        prominence: 0.18
      }
    ],
    dust_pulse: [
      {
        freqMul: 1,
        delay: 0,
        duration: 0.14,
        waveform: "triangle",
        gainMul: 0.56,
        resonance: 3.4,
        cutoffHz: 2600,
        prominence: 1
      },
      {
        freqMul: 2.2,
        delay: 0.004,
        duration: 0.09,
        waveform: "sine",
        gainMul: 0.14,
        resonance: 2.2,
        cutoffHz: 4200,
        prominence: 0.24
      },
      {
        freqMul: 3.36,
        delay: 0.012,
        duration: 0.08,
        waveform: "sine",
        gainMul: 0.08,
        resonance: 1.6,
        cutoffHz: 5200,
        prominence: 0.12
      }
    ]
  },
  YW = { version: xAe, presets: MAe },
  fL = YW,
  wAe = fL.version,
  RAe = Object.fromEntries(
    Object.entries(fL.presets).map(([e, t]) => [e, { voices: t.length, units: t.length * 2 }])
  );
function JW(e) {
  return RAe[e];
}
function gL(e, t) {
  return fL.presets[e] ?? __wave39Empty;
}
function CAe(e) {
  const t = CH(e);
  return Math.min(4, t.voices.length) + (t.noiseGain > 0 ? 1 : 0);
}
function kAe({
  preset: e,
  freq: t,
  volume: n,
  isSector: r,
  transientBodyScale: a,
  gradientAmount: o
}) {
  const vb =
    typeof __XenClassicSynth !== "undefined"
      ? __XenClassicSynth.bodyVoiceBudget(a, !0)
      : a >= 0.65
        ? 2
        : 1;
  return {
    profile: CH(e),
    freq: t,
    gain: n * (r ? 2.4 : 1.9),
    voiceBudget: vb,
    bodyScale: a * (o > 0.1 ? 0.9 : 1)
  };
}
function ZW({
  baseFreq: e,
  baseVolume: t,
  isSector: n,
  enabled: r,
  overtoneAmounts: a,
  waveform: o,
  mode: i,
  globalLevel: s
}) {
  if (!r) return { activeMix: [], directTones: [], enqueueArp: !1 };
  const l = oc
      .map((x) => ({ node: x, amount: Me(a[x.label] ?? 0, 0, 1) }))
      .filter((x) => x.amount > 0.001),
    c = [...l].sort((x, A) => A.amount - x.amount || x.node.ratio - A.node.ratio),
    d = i === "hybrid" ? c.slice(0, 2) : i === "direct" ? c : [],
    p = d.length > 0 ? 1 / Math.sqrt(d.length) : 1,
    f = i === "hybrid" ? 0.46 : 1,
    b = Me(s, 0, 2.5),
    g = n ? 0.46 : 0.38,
    y = d.map(({ node: x, amount: A }) => ({
      toneFreq: e * x.ratio,
      delay: 0,
      duration: g,
      waveform: o,
      gain: t * A * 0.34 * p * f * b,
      resonance: 1.6,
      cutoffHz: 2200,
      prominence: 0.18 + A * 0.42
    }));
  return { activeMix: l, directTones: y, enqueueArp: l.length > 0 };
}
function eq({ baseFreq: e, runtimeVolume: t, isSector: n, preset: r, swellBlend: a }) {
  if (a <= 0.02) return null;
  const o =
    r === "clean_pluck" || r === "reed_sigh" || r === "spark_chime" || r === "vibrato_glass"
      ? "triangle"
      : "sine";
  return {
    toneFreq: e * 2,
    delay: 0,
    duration: 0.2 + a * 0.14,
    waveform: o,
    gain: t * (0.12 + a * 0.3) * (n ? 1.08 : 1),
    resonance: 1.2 + a * 1.1,
    cutoffHz: 1600 + a * 1800,
    prominence: 0.44 + a * 0.18
  };
}
function tq({
  preset: e,
  freq: t,
  volume: n,
  runtimeVolume: r,
  isSector: a,
  transientBodyScale: o,
  gradientAmount: i,
  swellBlend: s,
  overtonesEnabled: l,
  overtoneAmounts: c,
  overtoneWaveform: d,
  overtoneMode: p,
  overtoneGlobalLevel: f
}) {
  const b = gL(e, { isSector: a }).map((A) => ({
      toneFreq: t * A.freqMul,
      delay: A.delay,
      duration: A.duration,
      waveform: A.waveform,
      gain: n * A.gainMul,
      resonance: A.resonance,
      cutoffHz: A.cutoffHz,
      prominence: A.prominence
    })),
    g = ZW({
      baseFreq: t,
      baseVolume: n,
      isSector: a,
      enabled: l,
      overtoneAmounts: c,
      waveform: d,
      mode: p,
      globalLevel: f
    });
  b.push(...g.directTones);
  const y = eq({ baseFreq: t, runtimeVolume: r, isSector: a, preset: e, swellBlend: s });
  y && b.push(y);
  const x = kAe({
    preset: e,
    freq: t,
    volume: n,
    isSector: a,
    transientBodyScale: o,
    gradientAmount: i
  });
  return {
    tones: b,
    overtoneArp:
      g.enqueueArp && p !== "direct" && g.activeMix.length > 0
        ? { baseFreq: t, volume: n, activeMix: g.activeMix, isSector: a }
        : null,
    bodyExciter: {
      profile: x.profile,
      freq: x.freq,
      gain: x.gain,
      options: { voiceBudget: x.voiceBudget, bodyScale: x.bodyScale }
    }
  };
} // A Hold attack is a musical composite, not an arbitrary set of independent voices.
// These main-thread counters report admission, not physical PCM output.
const __XenHoldCompositeIntegrity = (() => {
  const counters = {
    attacks: 0,
    expectedTones: 0,
    admittedTones: 0,
    leadRejected: 0,
    partialAttacks: 0,
    completeAttacks: 0,
    missingTones: 0,
    residentInvalidations: 0
  };
  // NH01 REV9: opt-in main/Fallback admission witness. No timers/AudioNodes or DSP edits.
  // Telemetry is admission evidence; it does not assert emitted PCM or physical sound.
  let enabled = false;
  try {
    enabled =
      new URLSearchParams(globalThis.location?.search ?? "").get("xenHoldCompositeTrace") === "1";
  } catch {}
  const MAX_PRESETS = 24,
    MAX_EVENTS = 96;
  const byPreset = new Map(),
    events = [];
  function observe(expected, admitted, leadRejected, residentInvalidated, detail) {
    counters.attacks++;
    counters.expectedTones += expected;
    counters.admittedTones += admitted;
    if (leadRejected) counters.leadRejected++;
    if (admitted < expected) {
      counters.partialAttacks++;
      counters.missingTones += expected - admitted;
    } else counters.completeAttacks++;
    if (residentInvalidated) counters.residentInvalidations++;
    if (!enabled || !detail) return;
    const preset = String(detail.preset ?? "unknown").slice(0, 96);
    let row = byPreset.get(preset);
    if (!row) {
      if (byPreset.size >= MAX_PRESETS) byPreset.delete(byPreset.keys().next().value);
      row = {
        preset,
        attacks: 0,
        complete: 0,
        partial: 0,
        expected: 0,
        admitted: 0,
        leadRejected: 0,
        firstRejectionPositions: Object.create(null),
        reasonCounts: Object.create(null)
      };
      byPreset.set(preset, row);
    }
    row.attacks++;
    row.expected += expected;
    row.admitted += admitted;
    if (admitted === expected) row.complete++;
    else row.partial++;
    if (leadRejected) row.leadRejected++;
    const first = Number.isInteger(detail.firstRejectedIndex) ? detail.firstRejectedIndex : -1;
    if (first >= 0) {
      const k = first >= 16 ? ">=16" : String(first);
      row.firstRejectionPositions[k] = (row.firstRejectionPositions[k] ?? 0) + 1;
      const reason = String(detail.reason ?? "unreported").slice(0, 60);
      const bucket =
        Object.hasOwn(row.reasonCounts, reason) || Object.keys(row.reasonCounts).length < 11
          ? reason
          : "other";
      row.reasonCounts[bucket] = (row.reasonCounts[bucket] ?? 0) + 1;
    }
    // Sample initial attempts and every 16th attempt per preset; always retain lead failures.
    if (row.attacks <= 4 || row.attacks % 16 === 0 || leadRejected) {
      if (events.length >= MAX_EVENTS) events.shift();
      events.push({
        atMs:
          typeof performance === "object" && typeof performance.now === "function"
            ? Math.round(performance.now())
            : null,
        preset,
        gesture: String(detail.gesture ?? "").slice(0, 96),
        expected,
        admitted,
        firstRejectedIndex: first,
        reason: first >= 0 ? String(detail.reason ?? "unreported").slice(0, 60) : null,
        leadRejected
      });
    }
  }
  function snapshot() {
    return {
      ...counters,
      compositeTrace: {
        enabled,
        byPreset: enabled
          ? [...byPreset.values()].map((row) => ({
              ...row,
              firstRejectionPositions: { ...row.firstRejectionPositions },
              reasonCounts: { ...row.reasonCounts }
            }))
          : [],
        sampledEvents: enabled ? events.slice() : [],
        maxPresets: MAX_PRESETS,
        maxEvents: MAX_EVENTS
      }
    };
  }
  return { enabled, observe, snapshot };
})();
function nq(e) {
  const t = tq(e),
    hs = e.holdSession;
  // ARP-HOLD-01: an overtone arpeggio no longer forces the main loop. At the first note of a held key its tones are played at once
  // inside the hold session (captured with the note, repeated by the hold clock); only when that is not possible the old rule holds.
  const arpHold = !!(
    t.overtoneArp &&
    hs &&
    !hs.sealed &&
    !hs.unsupported &&
    e.callbacks.playOvertoneArpNow
  );
  if (t.overtoneArp && !arpHold && !hs?.sealed) __XenHoldResident.reject(hs, "overtone-arp");
  let n = 0,
    leadRejected = false,
    firstRejectedIndex = -1,
    firstRejectionReason = "unreported",
    firstMissing = -1;
  for (let index = 0; index < t.tones.length; index++) {
    const result = e.callbacks.playGradientTone(t.tones[index], index);
    const admitted = __entWasAdmitted(result);
    if (admitted) {
      n++;
      continue;
    }
    if (firstMissing < 0) firstMissing = index;
    if (__XenHoldCompositeIntegrity.enabled && firstRejectedIndex < 0) {
      firstRejectedIndex = index;
      if (result && typeof result === "object" && typeof result.reason === "string")
        firstRejectionReason = result.reason;
    }
    // The first tone is the fundamental/body anchor for both Legacy and Entrophon.
    // Never emit upper partials on their own when the anchor was not admitted.
    if (index === 0 && (e.entrophonWaveActive || e.holdSession)) {
      leadRejected = true;
      break;
    }
  }
  // HOLD-QUIET-01: the voice plan of this attack may allow fewer voices than tones (quiet notes below intensity .42: 80 %; load:
  // fewer). The tones beyond that cap are left out by design, every time, on the main loop as well. An attack that got exactly its
  // first `cap` tones is complete for that plan, so the hold clock repeats the very note the main loop would play. Any other gap
  // (a tone inside the cap refused) stays incomplete and keeps the main loop as owner, as before.
  const cap =
    Number.isInteger(e.voiceCap) && e.voiceCap > 0
      ? Math.min(t.tones.length, e.voiceCap)
      : t.tones.length;
  const incomplete = n < cap || (firstMissing >= 0 && firstMissing < cap);
  // A resident replay built from a partially admitted attack would repeat an
  // incomplete instrument indefinitely. Leave the fallback as owner instead.
  const arpRun =
    arpHold && n > 0 && !incomplete
      ? e.callbacks.playOvertoneArpNow(
          t.overtoneArp.baseFreq,
          t.overtoneArp.volume,
          [...t.overtoneArp.activeMix],
          t.overtoneArp.isSector,
          hs
        )
      : "none";
  const residentInvalidated =
    !!(incomplete || (t.overtoneArp && arpRun !== "all" && !hs?.sealed)) && !hs?.sealed;
  if (residentInvalidated)
    __XenHoldResident.reject(e.holdSession, incomplete ? "incomplete" : "overtone-arp");
  if (e.holdSession)
    __XenHoldCompositeIntegrity.observe(
      t.tones.length,
      n,
      leadRejected,
      residentInvalidated,
      __XenHoldCompositeIntegrity.enabled
        ? {
            preset: e.preset,
            gesture: e.holdSession.key,
            firstRejectedIndex,
            reason: firstRejectionReason
          }
        : null
    );
  n <= 0 ||
    (t.overtoneArp &&
      arpRun === "none" &&
      e.callbacks.enqueueOvertoneArp(
        t.overtoneArp.baseFreq,
        t.overtoneArp.volume,
        [...t.overtoneArp.activeMix],
        t.overtoneArp.isSector
      ),
    e.callbacks.triggerBodyExciter(
      t.bodyExciter.profile,
      t.bodyExciter.freq,
      t.bodyExciter.gain,
      t.bodyExciter.options
    ));
}

const PAe = "__XENSONAR_WAVE_STARTER_VOICE_SPEC_FAILOVER_CONTRACT__",
  IAe = 220,
  EAe = 520,
  x8 = 5,
  FAe = 90,
  TAe = 80,
  LAe = 34,
  BAe = 18;
let Z2 = 0,
  ek = 0,
  DAe = 0;
function NAe() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function rp(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function OAe(e) {
  return e?.synthWorkletFailoverCandidate || e?.sampleWorkletFailoverCandidate
    ? "failover"
    : e?.fromDeferredSlot && e.microOrchestrated
      ? "microrelease"
      : e?.fromDeferredSlot
        ? "deferred"
        : "direct";
}
function _Ae(e) {
  const t = e.createdAtMs ?? NAe(),
    n = {
      version: 1,
      specKind: "wave-starter-voice-spec",
      voiceId: `wave-${Math.round(t)}-${(DAe += 1)}`,
      createdAtMs: t,
      deadlineAtMs: t + BAe,
      staleAfterMs: t + LAe,
      sourceIntent: e.sourceIntent,
      baseFreqHz: rp(e.baseFreqHz, 10, 24e3),
      playbackFreqHz: rp(e.playbackFreqHz, 10, 24e3),
      gain: rp(e.gain, 0, 2),
      runtimeVolume: rp(e.runtimeVolume, 0, 2),
      isSector: e.isSector,
      microGainScale: e.microGainScale ?? null,
      microVoiceDemandMul: e.microVoiceDemandMul ?? null
    };
  return e.selection.kind === "sample"
    ? {
        ...n,
        kind: "sample",
        durationMs: EAe,
        attackMs: x8,
        releaseMs: TAe,
        exactnessLevel: "sample-contract-only",
        sampleId: e.selection.sampleId,
        bufferToken: hL(e.selection.sampleId),
        playbackRate: null,
        detuneCents: null,
        startOffsetSec: 0,
        cropStartSec: 0,
        cropEndSec: null,
        loop: null,
        workletFailoverParity: "sample-buffer-transfer-required"
      }
    : {
        ...n,
        kind: "synth",
        durationMs: e.isSector ? 260 : IAe,
        attackMs: x8,
        releaseMs: FAe,
        exactnessLevel: "structural",
        presetId: e.selection.presetId,
        waveformStrategy: "harmonic-preset-graph",
        timbreGradientEnabled: e.timbreGradientEnabled,
        timbreGradientX: e.timbreGradientX,
        volumeGradientEnabled: e.volumeGradientEnabled,
        volumeGradientX: e.volumeGradientX,
        gradientAmount: rp(e.gradientAmount, 0, 1),
        overtonesEnabled: e.overtonesEnabled,
        overtoneWaveform: e.overtoneWaveform,
        overtoneMode: e.overtoneMode,
        overtoneGlobalLevel: rp(e.overtoneGlobalLevel ?? 1, 0, 2),
        overtoneAmounts: { ...(e.overtoneAmounts ?? {}) },
        swellBlend: rp(e.swellBlend ?? 0, 0, 1),
        bodyExciterExpected: !0,
        workletFailoverParity: "synth-parameter-spec-ready"
      };
}
function zAe(e) {
  e.spec.kind === "synth" ? (Z2 += 1) : (ek += 1);
  const t = Z2 > 0 && ek > 0,
    n = e.workletSpecMirrorAcceptedCount ?? 0,
    r = n > 0,
    a = e.spec.kind === "synth",
    o = e.spec.kind === "sample",
    i = t
      ? "mixed-synth-sample-contract-observed"
      : a
        ? "synth-spec-structural-parity-ready"
        : "sample-spec-contract-ready-buffer-missing",
    s = {
      version: 1,
      reportKind: "xensonar-wave-starter-voice-spec-failover-contract",
      generatedAtIso: new Date().toISOString(),
      decision: i,
      lastSpec: e.spec,
      lastSpecKind: e.spec.kind,
      observedSynthSpecCount: Z2,
      observedSampleSpecCount: ek,
      legacySpecObserved: !0,
      workletSpecObserved: r,
      workletSpecMirrorAcceptedCount: n,
      specParityReady: a,
      workletSynthParityPossible: a,
      workletSampleParityBlockedByBufferTransfer: o,
      failoverEligible: !1,
      doubleTriggerPrevented: !0,
      forbidsGenericSampleSubstitution: !0,
      primaryReplacementForbidden: !0,
      parallelMixIsProofOnly: !0,
      exactnessLevel: e.spec.exactnessLevel,
      recommendedNextStep: a
        ? "synth-failover-candidate"
        : o
          ? "sample-buffer-token-shadow"
          : "observe-voice-specs",
      detail: a
        ? "Synth-Wave Starter has a structural VoiceSpec; next step may build a failover candidate from the same synth spec, still without replacing normal legacy playback."
        : "Sample-Wave Starter VoiceSpec is observed, but Worklet failover is blocked until a real sample buffer/token transfer exists; no generic synth substitution is allowed."
    };
  return (typeof window < "u" && (window[PAe] = s), s);
}
const jAe = "__XENSONAR_WAVE_STARTER_SYNTH_FAILOVER_CANDIDATE__",
  GAe = 10;
let rq = 0,
  aq = 0,
  JA = null,
  bL = null;
function ap(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function HAe(e) {
  return e === "sine" || e === "square" || e === "sawtooth" || e === "triangle" ? e : "triangle";
}
function D1(e) {
  return {
    frequencyHz: ap(e.frequencyHz, 10, 24e3),
    delaySec: ap(e.delaySec, 0, 0.2),
    durationSec: ap(e.durationSec, 0.035, 1.2),
    waveform: HAe(e.waveform),
    gain: ap(e.gain, 0, 1.4),
    resonance: ap(e.resonance, 0.2, 8),
    cutoffHz: ap(e.cutoffHz, 120, 12e3),
    prominence: ap(e.prominence, 0, 2),
    source: e.source
  };
}
function oq(e) {
  const t = [];
  for (const o of gL(e.presetId, { isSector: e.isSector }))
    t.push(
      D1({
        frequencyHz: e.playbackFreqHz * o.freqMul,
        delaySec: o.delay,
        durationSec: o.duration,
        waveform: o.waveform,
        gain: e.gain * o.gainMul,
        resonance: o.resonance,
        cutoffHz: o.cutoffHz,
        prominence: o.prominence,
        source: "preset"
      })
    );
  const n = ZW({
    baseFreq: e.playbackFreqHz,
    baseVolume: e.gain,
    isSector: e.isSector,
    enabled: e.overtonesEnabled,
    overtoneAmounts: e.overtoneAmounts,
    waveform: e.overtoneWaveform,
    mode: e.overtoneMode,
    globalLevel: e.overtoneGlobalLevel
  });
  for (const o of n.directTones)
    t.push(
      D1({
        frequencyHz: o.toneFreq,
        delaySec: o.delay,
        durationSec: o.duration,
        waveform: o.waveform,
        gain: o.gain,
        resonance: o.resonance,
        cutoffHz: o.cutoffHz,
        prominence: o.prominence,
        source: "overtone"
      })
    );
  const r = eq({
    baseFreq: e.playbackFreqHz,
    runtimeVolume: e.runtimeVolume,
    isSector: e.isSector,
    preset: e.presetId,
    swellBlend: e.swellBlend
  });
  (r &&
    t.push(
      D1({
        frequencyHz: r.toneFreq,
        delaySec: r.delay,
        durationSec: r.duration,
        waveform: r.waveform,
        gain: r.gain,
        resonance: r.resonance,
        cutoffHz: r.cutoffHz,
        prominence: r.prominence,
        source: "swell"
      })
    ),
    t.length === 0 &&
      t.push(
        D1({
          frequencyHz: e.playbackFreqHz,
          delaySec: 0,
          durationSec: e.durationMs / 1e3,
          waveform: "triangle",
          gain: e.gain,
          resonance: 1,
          cutoffHz: 1800,
          prominence: 1,
          source: "fallback"
        })
      ));
  const a = t.slice(0, GAe);
  return {
    version: 1,
    candidateKind: "wave-starter-synth-failover-candidate",
    voiceSpecId: e.voiceId,
    sourceIntent: "failover",
    createdAtMs: e.createdAtMs,
    deadlineAtMs: e.deadlineAtMs,
    staleAfterMs: e.staleAfterMs,
    baseFreqHz: e.baseFreqHz,
    playbackFreqHz: e.playbackFreqHz,
    gain: e.gain,
    runtimeVolume: e.runtimeVolume,
    isSector: e.isSector,
    presetId: e.presetId,
    tonePlans: a,
    tonePlanCount: a.length,
    candidateGainScale: 1,
    candidateVolumeParity: "voice-spec-gain",
    renderParity: "synth-parameter-candidate",
    sampleBacked: !1,
    requiresSampleBuffer: !1,
    legacyPathSuppressedBecauseLaneWouldDrop: !0,
    mainThreadBodyExciterNotDuplicated: !0
  };
}
function iq(e) {
  const t = e.pilotReport ?? null;
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-synth-failover-candidate",
    generatedAtIso: new Date().toISOString(),
    decision: e.decision,
    lastCandidate: JA,
    lastBlockedSampleSpec: bL,
    postedCandidateCount: rq,
    blockedSampleCount: aq,
    workletAcceptedCount: t?.synthFailoverCandidateAcceptedCount ?? 0,
    workletRejectedCount: t?.synthFailoverCandidateRejectedCount ?? 0,
    workletRenderFrameCount: t?.synthFailoverRenderFrameCount ?? 0,
    workletRenderFrameDelta: t?.synthFailoverRenderFrameDelta ?? 0,
    workletRenderQuantumCount: t?.synthFailoverRenderQuantumCount ?? 0,
    workletPeakAbs: t?.synthFailoverPeakAbs ?? 0,
    failoverOnlyForDroppedLegacySlots: !0,
    preservesLegacyForAdmittedSlots: !0,
    sampleFailoverBlockedUntilBufferToken: !0,
    forbidsGenericSampleSubstitution: !0,
    primaryReplacementForbidden: !0,
    candidateGainScale: JA?.candidateGainScale ?? 0,
    tonePlanCount: JA?.tonePlanCount ?? 0,
    detail: e.detail
  };
}
function sq(e) {
  return (typeof window < "u" && (window[jAe] = e), e);
}
function lq(e, t) {
  return (
    (rq += 1),
    (JA = e),
    (bL = null),
    sq(
      iq({
        decision: "synth-failover-candidate-posted",
        pilotReport: t,
        detail:
          "Synth-Wave Starter was not emitted through the legacy lane; a full-gain synth parameter candidate was handed to the Worklet as a failover candidate."
      })
    )
  );
}
function HI(e, t) {
  return (
    (aq += 1),
    (bL = e),
    sq(
      iq({
        decision: "sample-failover-blocked-buffer-token-required",
        pilotReport: t,
        detail:
          "Sample-Wave Starter failover is deliberately blocked until a real buffer/token shadow exists; no generic synth substitution is allowed."
      })
    )
  );
}
const VAe = "__XENSONAR_WAVE_STARTER_SAMPLE_FAILOVER_CANDIDATE__";
let cq = 0,
  uq = 0,
  dq = 0,
  ZA = null,
  yL = null;
function SL(e) {
  const t = e.pilotReport;
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-sample-failover-candidate",
    generatedAtIso: new Date().toISOString(),
    decision: e.decision,
    lastCandidate: ZA,
    lastBlockedSpec: yL,
    candidatePostedCount: cq,
    candidateAcceptedCount: t?.sampleFailoverCandidateAcceptedCount ?? 0,
    candidateRejectedCount: t?.sampleFailoverCandidateRejectedCount ?? 0,
    blockedMissingTokenCount: uq,
    blockedUntilHydratedCount: dq,
    workletHydratedTokenCount: t?.sampleBufferTokenHydratedCount ?? 0,
    lastWorkletToken: t?.sampleBufferLastToken ?? null,
    lastCandidateToken: t?.sampleFailoverLastToken ?? ZA?.bufferToken ?? null,
    lastRejectReason: t?.sampleFailoverLastRejectReason ?? null,
    sampleFailoverCandidateContractReady: ZA !== null,
    sampleRenderingStillDisabled: !1,
    sampleRendererPilotEnabled: !0,
    sampleRendererOneShotOnly: !0,
    sampleRendererLoopDisabled: !0,
    sampleRenderFrameCount: t?.sampleFailoverRenderFrameCount ?? 0,
    sampleRenderQuantumCount: t?.sampleFailoverRenderQuantumCount ?? 0,
    sampleRenderPeakAbs: t?.sampleFailoverPeakAbs ?? 0,
    sampleFailoverEligibleOnlyWhenHydrated: !0,
    synthFallbackForbiddenForSamples: !0,
    forbidsGenericSampleSubstitution: !0,
    failoverOnlyForDroppedLegacySlots: !0,
    preservesLegacyForAdmittedSlots: !0,
    primaryReplacementForbidden: !0,
    detail: e.detail
  };
}
function vL(e) {
  return (typeof window < "u" && (window[VAe] = e), e);
}
function mq(e) {
  return {
    version: 1,
    candidateKind: "wave-starter-sample-failover-candidate",
    voiceSpecId: e.voiceId,
    sourceIntent: "failover",
    createdAtMs: e.createdAtMs,
    deadlineAtMs: e.deadlineAtMs,
    staleAfterMs: e.staleAfterMs,
    sampleId: e.sampleId,
    bufferToken: e.bufferToken,
    baseFreqHz: e.baseFreqHz,
    playbackFreqHz: e.playbackFreqHz,
    gain: e.gain,
    runtimeVolume: e.runtimeVolume,
    playbackRate: e.playbackRate,
    detuneCents: e.detuneCents,
    durationMs: e.durationMs,
    attackMs: e.attackMs,
    releaseMs: e.releaseMs,
    startOffsetSec: e.startOffsetSec,
    cropStartSec: e.cropStartSec,
    cropEndSec: e.cropEndSec,
    loop: !1,
    originalLoopRequested: e.loop,
    isSector: e.isSector,
    candidateGainScale: 1,
    candidateVolumeParity: "voice-spec-gain-bounded-in-pilot",
    renderParity: "sample-buffer-token-one-shot-pilot",
    sampleBacked: !0,
    requiresSampleBuffer: !0,
    requiresHydratedBufferToken: !0,
    forbidsGenericSampleSubstitution: !0,
    synthFallbackForbidden: !0,
    renderPilotOneShotEnabled: !0,
    loopDisabledInPilot: !0,
    renderPilotStillNotPrimaryPath: !0,
    legacyPathSuppressedBecauseLaneWouldDrop: !0
  };
}
function pq(e, t) {
  return (
    (cq += 1),
    (ZA = e),
    vL(
      SL({
        decision: "sample-failover-candidate-posted",
        pilotReport: t,
        detail:
          "Sample-Wave Starter failover candidate was posted as a hydrated sample-token candidate. The Worklet pilot may render a bounded one-shot only; no loop, no primary replacement, no synth substitution."
      })
    )
  );
}
function WAe(e, t) {
  return (
    (uq += 1),
    (yL = e),
    vL(
      SL({
        decision: "sample-failover-blocked-missing-buffer-token",
        pilotReport: t,
        detail:
          "Sample-Wave Starter failover was blocked because the VoiceSpec did not carry a usable buffer token. Legacy sample playback remains the audible reference."
      })
    )
  );
}
function VI(e, t) {
  return (
    (dq += 1),
    (yL = e),
    vL(
      SL({
        decision: "sample-failover-blocked-until-hydrated-token",
        pilotReport: t,
        detail:
          "Sample-Wave Starter failover candidate is blocked until the Worklet has hydrated at least one matching sample buffer token. No generic synth fallback is permitted."
      })
    )
  );
}
const qAe = "__XENSONAR_WAVE_STARTER_FAILOVER_DECISION_GATE__",
  QAe = 72,
  Xc = {
    legacyAdmitted: 0,
    synthFailover: 0,
    sampleFailover: 0,
    dropTooLate: 0,
    dropTokenMissing: 0,
    dropTokenNotHydrated: 0,
    dropWorkletNotReady: 0,
    dropInvalidKind: 0
  };
function UAe(e) {
  return typeof e == "number" && Number.isFinite(e) ? e : null;
}
function KAe(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function $Ae(e) {
  e === "legacy-admitted"
    ? (Xc.legacyAdmitted += 1)
    : e === "synth-failover"
      ? (Xc.synthFailover += 1)
      : e === "sample-failover"
        ? (Xc.sampleFailover += 1)
        : e === "drop-too-late"
          ? (Xc.dropTooLate += 1)
          : e === "drop-token-missing"
            ? (Xc.dropTokenMissing += 1)
            : e === "drop-token-not-hydrated"
              ? (Xc.dropTokenNotHydrated += 1)
              : e === "drop-worklet-not-ready"
                ? (Xc.dropWorkletNotReady += 1)
                : e === "drop-invalid-kind" && (Xc.dropInvalidKind += 1);
}
function XAe() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function YAe(e) {
  const t = e.voiceSpec,
    n = e.options,
    r = e.pilotSnapshot ?? null,
    a = n?.synthWorkletFailoverCandidate === !0,
    o = n?.sampleWorkletFailoverCandidate === !0,
    i = a || o,
    s = UAe(e.nowMs) ?? XAe(),
    l = KAe(e.maxLateMs ?? QAe, 40, 120),
    c = t ? Math.max(0, s - t.createdAtMs) : null,
    d = !!r && r.keepAliveConnected && r.outputConnected && !r.errorMessage,
    p = r?.sampleBufferTokenHydratedCount ?? 0,
    f =
      (r?.synthFailoverCandidateAcceptedCount ?? 0) +
      (r?.sampleFailoverCandidateAcceptedCount ?? 0),
    b = (t?.kind === "sample" && t.bufferToken) || null,
    g = !!b && p > 0 && (!r?.sampleBufferLastToken || r.sampleBufferLastToken === b || p > 1);
  return t
    ? i
      ? c !== null && c > l
        ? {
            version: 1,
            reportKind: "xensonar-wave-starter-failover-decision-gate",
            decision: "drop-too-late",
            reason: "failover-candidate-arrived-after-late-window",
            voiceSpecKind: t.kind,
            voiceSpecId: t.voiceId,
            bufferToken: b,
            sampleTokenHydrated: g,
            sampleHydratedTokenRequired: !0,
            synthFailoverCandidateRequested: a,
            sampleFailoverCandidateRequested: o,
            failoverOnlyForDroppedLegacySlots: !0,
            forbidsGenericSampleSubstitution: !0,
            primaryReplacementForbidden: !0,
            lateWindowStrict: !0,
            ageMs: c,
            maxLateMs: l,
            pilotReady: d,
            workletAcceptedCount: f,
            sampleHydratedCount: p,
            detail:
              "Failover candidate exceeded the strict late window; Xensonar drops it instead of replaying a rhythmically false Wave Starter impulse."
          }
        : d
          ? t.kind === "sample"
            ? o
              ? b
                ? g
                  ? {
                      version: 1,
                      reportKind: "xensonar-wave-starter-failover-decision-gate",
                      decision: "sample-failover",
                      reason: "dropped-legacy-slot-sample-worklet-candidate",
                      voiceSpecKind: t.kind,
                      voiceSpecId: t.voiceId,
                      bufferToken: b,
                      sampleTokenHydrated: !0,
                      sampleHydratedTokenRequired: !0,
                      synthFailoverCandidateRequested: a,
                      sampleFailoverCandidateRequested: o,
                      failoverOnlyForDroppedLegacySlots: !0,
                      forbidsGenericSampleSubstitution: !0,
                      primaryReplacementForbidden: !0,
                      lateWindowStrict: !0,
                      ageMs: c,
                      maxLateMs: l,
                      pilotReady: d,
                      workletAcceptedCount: f,
                      sampleHydratedCount: p,
                      detail:
                        "Hydrated sample-token candidate may enter the bounded Worklet one-shot failover path; no loop, FX parity, or primary replacement is claimed."
                    }
                  : {
                      version: 1,
                      reportKind: "xensonar-wave-starter-failover-decision-gate",
                      decision: "drop-token-not-hydrated",
                      reason: "sample-failover-token-not-hydrated",
                      voiceSpecKind: t.kind,
                      voiceSpecId: t.voiceId,
                      bufferToken: b,
                      sampleTokenHydrated: !1,
                      sampleHydratedTokenRequired: !0,
                      synthFailoverCandidateRequested: a,
                      sampleFailoverCandidateRequested: o,
                      failoverOnlyForDroppedLegacySlots: !0,
                      forbidsGenericSampleSubstitution: !0,
                      primaryReplacementForbidden: !0,
                      lateWindowStrict: !0,
                      ageMs: c,
                      maxLateMs: l,
                      pilotReady: d,
                      workletAcceptedCount: f,
                      sampleHydratedCount: p,
                      detail:
                        "Sample failover is blocked until the Worklet has hydrated the matching buffer token; Legacy remains the only truthful sample body path."
                    }
                : {
                    version: 1,
                    reportKind: "xensonar-wave-starter-failover-decision-gate",
                    decision: "drop-token-missing",
                    reason: "sample-failover-missing-buffer-token",
                    voiceSpecKind: t.kind,
                    voiceSpecId: t.voiceId,
                    bufferToken: null,
                    sampleTokenHydrated: !1,
                    sampleHydratedTokenRequired: !0,
                    synthFailoverCandidateRequested: a,
                    sampleFailoverCandidateRequested: o,
                    failoverOnlyForDroppedLegacySlots: !0,
                    forbidsGenericSampleSubstitution: !0,
                    primaryReplacementForbidden: !0,
                    lateWindowStrict: !0,
                    ageMs: c,
                    maxLateMs: l,
                    pilotReady: d,
                    workletAcceptedCount: f,
                    sampleHydratedCount: p,
                    detail:
                      "Sample failover is blocked because the VoiceSpec has no buffer token; no synth substitute is permitted."
                  }
              : {
                  version: 1,
                  reportKind: "xensonar-wave-starter-failover-decision-gate",
                  decision: "drop-invalid-kind",
                  reason: "sample-cannot-use-synth-failover",
                  voiceSpecKind: t.kind,
                  voiceSpecId: t.voiceId,
                  bufferToken: b,
                  sampleTokenHydrated: g,
                  sampleHydratedTokenRequired: !0,
                  synthFailoverCandidateRequested: a,
                  sampleFailoverCandidateRequested: o,
                  failoverOnlyForDroppedLegacySlots: !0,
                  forbidsGenericSampleSubstitution: !0,
                  primaryReplacementForbidden: !0,
                  lateWindowStrict: !0,
                  ageMs: c,
                  maxLateMs: l,
                  pilotReady: d,
                  workletAcceptedCount: f,
                  sampleHydratedCount: p,
                  detail:
                    "Sample-Wave Starter cannot use the synth failover branch; generic sample-to-synth substitution remains forbidden."
                }
            : o && !a
              ? {
                  version: 1,
                  reportKind: "xensonar-wave-starter-failover-decision-gate",
                  decision: "drop-invalid-kind",
                  reason: "synth-cannot-use-sample-failover",
                  voiceSpecKind: t.kind,
                  voiceSpecId: t.voiceId,
                  bufferToken: null,
                  sampleTokenHydrated: !1,
                  sampleHydratedTokenRequired: !0,
                  synthFailoverCandidateRequested: a,
                  sampleFailoverCandidateRequested: o,
                  failoverOnlyForDroppedLegacySlots: !0,
                  forbidsGenericSampleSubstitution: !0,
                  primaryReplacementForbidden: !0,
                  lateWindowStrict: !0,
                  ageMs: c,
                  maxLateMs: l,
                  pilotReady: d,
                  workletAcceptedCount: f,
                  sampleHydratedCount: p,
                  detail:
                    "Synth voice cannot use the sample failover branch; failover kinds remain explicitly separated."
                }
              : {
                  version: 1,
                  reportKind: "xensonar-wave-starter-failover-decision-gate",
                  decision: "synth-failover",
                  reason: "dropped-legacy-slot-synth-worklet-candidate",
                  voiceSpecKind: t.kind,
                  voiceSpecId: t.voiceId,
                  bufferToken: null,
                  sampleTokenHydrated: !1,
                  sampleHydratedTokenRequired: !0,
                  synthFailoverCandidateRequested: a,
                  sampleFailoverCandidateRequested: o,
                  failoverOnlyForDroppedLegacySlots: !0,
                  forbidsGenericSampleSubstitution: !0,
                  primaryReplacementForbidden: !0,
                  lateWindowStrict: !0,
                  ageMs: c,
                  maxLateMs: l,
                  pilotReady: d,
                  workletAcceptedCount: f,
                  sampleHydratedCount: p,
                  detail:
                    "Synth VoiceSpec may enter the Worklet synth failover path after a dropped/deferred legacy slot; normal legacy playback remains primary."
                }
          : {
              version: 1,
              reportKind: "xensonar-wave-starter-failover-decision-gate",
              decision: "drop-worklet-not-ready",
              reason: "worklet-pilot-not-ready",
              voiceSpecKind: t.kind,
              voiceSpecId: t.voiceId,
              bufferToken: b,
              sampleTokenHydrated: g,
              sampleHydratedTokenRequired: !0,
              synthFailoverCandidateRequested: a,
              sampleFailoverCandidateRequested: o,
              failoverOnlyForDroppedLegacySlots: !0,
              forbidsGenericSampleSubstitution: !0,
              primaryReplacementForbidden: !0,
              lateWindowStrict: !0,
              ageMs: c,
              maxLateMs: l,
              pilotReady: d,
              workletAcceptedCount: f,
              sampleHydratedCount: p,
              detail:
                "Worklet failover was requested, but the Wave Starter Worklet pilot is not ready; event remains an explicit drop rather than a hidden fallback."
            }
      : {
          version: 1,
          reportKind: "xensonar-wave-starter-failover-decision-gate",
          decision: "legacy-admitted",
          reason: "normal-legacy-path",
          voiceSpecKind: t.kind,
          voiceSpecId: t.voiceId,
          bufferToken: b,
          sampleTokenHydrated: g,
          sampleHydratedTokenRequired: !0,
          synthFailoverCandidateRequested: !1,
          sampleFailoverCandidateRequested: !1,
          failoverOnlyForDroppedLegacySlots: !0,
          forbidsGenericSampleSubstitution: !0,
          primaryReplacementForbidden: !0,
          lateWindowStrict: !0,
          ageMs: c,
          maxLateMs: l,
          pilotReady: d,
          workletAcceptedCount: f,
          sampleHydratedCount: p,
          detail:
            "WaveStarter event remains on the legacy path; Worklet failover is only for dropped/deferred legacy slots."
        }
    : {
        version: 1,
        reportKind: "xensonar-wave-starter-failover-decision-gate",
        decision: "drop-invalid-kind",
        reason: "missing-voice-spec",
        voiceSpecKind: null,
        voiceSpecId: null,
        bufferToken: null,
        sampleTokenHydrated: !1,
        sampleHydratedTokenRequired: !0,
        synthFailoverCandidateRequested: a,
        sampleFailoverCandidateRequested: o,
        failoverOnlyForDroppedLegacySlots: !0,
        forbidsGenericSampleSubstitution: !0,
        primaryReplacementForbidden: !0,
        lateWindowStrict: !0,
        ageMs: null,
        maxLateMs: l,
        pilotReady: d,
        workletAcceptedCount: f,
        sampleHydratedCount: p,
        detail:
          "Failover decision gate could not inspect a WaveStarter VoiceSpec; event is not eligible for Worklet failover."
      };
}
function JAe(e) {
  const t = YAe(e);
  $Ae(t.decision);
  const n = { ...t, generatedAtIso: new Date().toISOString(), counters: { ...Xc } };
  return (typeof window < "u" && (window[qAe] = n), n);
}
function AL(e) {
  if (e.essentialWaveOnly) return;
  const mask = e.activeMask ?? 63;
  if (mask & 1) e.ensureCollectiveMemoryFx(e.ctx);
  if (mask & 2) e.ensurePsychedelicSpiralDevice(e.ctx);
  if (mask & 4) e.ensureTransientDriveDevice(e.ctx);
  if (mask & 8 && e.enterHoldPsyFxEnabled && e.enterHoldActive) e.ensureEnterHoldPsyFxDevice(e.ctx);
  if (mask & 16) e.ensureSchwarmdeuterDevice(e.ctx);
  if (mask & 32) e.ensureMyzelPostFxRouter(e.ctx);
}
const is = (e) => (aw(e) ? e : null),
  M8 = new WeakMap();
function ZAe(e, t) {
  return (
    e.essentialWaveOnly === t.essentialWaveOnly &&
    e.enterHoldPsyFxEnabled === t.enterHoldPsyFxEnabled &&
    e.enterHoldActive === t.enterHoldActive &&
    e.transientDriveWaves === is(t.transientDriveWaves) &&
    e.psychedelicSpiralWaves === is(t.psychedelicSpiralWaves) &&
    e.collectiveMemoryWaves === is(t.collectiveMemoryWaves) &&
    e.enterHoldPsyFxWaves === is(t.enterHoldPsyFxWaves) &&
    e.schwarmdeuterWaves === is(t.schwarmdeuterWaves) &&
    e.myzelPostFxWaves === is(t.myzelPostFxWaves)
  );
}
function xL(e) {
  const t = M8.get(e.ctx);
  if (t && ZAe(t, e)) return t.catalog;
  const n = e.essentialWaveOnly
      ? []
      : [
          e.transientDriveWaves,
          e.psychedelicSpiralWaves,
          e.collectiveMemoryWaves,
          e.enterHoldPsyFxEnabled && e.enterHoldActive ? e.enterHoldPsyFxWaves : null,
          e.schwarmdeuterWaves,
          e.myzelPostFxWaves
        ].filter(aw),
    r = new Array(n.length + 1);
  r[0] = [];
  for (let o = 1; o <= n.length; o += 1) r[o] = n.slice(0, o);
  const a = { targets: n, prefixes: r };
  return (
    M8.set(e.ctx, {
      essentialWaveOnly: e.essentialWaveOnly,
      enterHoldPsyFxEnabled: e.enterHoldPsyFxEnabled,
      enterHoldActive: e.enterHoldActive,
      transientDriveWaves: is(e.transientDriveWaves),
      psychedelicSpiralWaves: is(e.psychedelicSpiralWaves),
      collectiveMemoryWaves: is(e.collectiveMemoryWaves),
      enterHoldPsyFxWaves: is(e.enterHoldPsyFxWaves),
      schwarmdeuterWaves: is(e.schwarmdeuterWaves),
      myzelPostFxWaves: is(e.myzelPostFxWaves),
      catalog: a
    }),
    a
  );
}
