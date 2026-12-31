/**
 * Wave Starter Attack Integrity, Direct Synth & Gesture Loop Bridge
 *
 * Part 2 of the live voice runtime (continues 05_live_voice_runtime.js).
 * Manages P3C Wave FX preparation, attack congestion budgets, Direct Synth / PsyLab / Thunder lanes, and gesture loops.
 */
// P3C: control-lifecycle FX preparation with safe fallback on a stale snapshot.
/** @type {WeakMap<BaseAudioContext, { mask: number | undefined; live: import('../ts/live/waveStarterVoice').WaveSendRequest; catalog: import('../ts/live/waveStarterVoice').WaveSendCatalog }>} */
const __xenP3CWaveFX = new WeakMap();
function __XenP3CPrepareWaveFX(/** @type {import('../ts/live/waveStarterVoice').WaveSendRequest & import('../ts/live/waveStarterVoice').WaveSendDevices} */ e) {
  if (!e?.ctx || e.ctx.state !== "running") return null;
  const previous = __xenP3CWaveFX.get(e.ctx);
  const live = {
    ctx: e.ctx,
    essentialWaveOnly: false,
    enterHoldPsyFxEnabled: e.enterHoldPsyFxEnabled,
    enterHoldActive: e.enterHoldActive,
    transientDriveWaves: e.transientDriveWaves,
    psychedelicSpiralWaves: e.psychedelicSpiralWaves,
    collectiveMemoryWaves: e.collectiveMemoryWaves,
    enterHoldPsyFxWaves: e.enterHoldPsyFxWaves,
    schwarmdeuterWaves: e.schwarmdeuterWaves,
    myzelPostFxWaves: e.myzelPostFxWaves
  };
  if (previous && previous.mask === e.activeMask && ZAe(previous.live, live))
    return previous.catalog;
  AL({ ...e, essentialWaveOnly: false });
  // Ensuring an FX device may create its input node. Re-read live targets
  // AFTER preparation, otherwise the very first enabled send can disappear.
  const readyLive = {
    ...live,
    transientDriveWaves: e.transientDriveWaves,
    psychedelicSpiralWaves: e.psychedelicSpiralWaves,
    collectiveMemoryWaves: e.collectiveMemoryWaves,
    enterHoldPsyFxWaves: e.enterHoldPsyFxWaves,
    schwarmdeuterWaves: e.schwarmdeuterWaves,
    myzelPostFxWaves: e.myzelPostFxWaves
  };
  const catalog = xL(readyLive);
  __xenP3CWaveFX.set(e.ctx, { mask: e.activeMask, live: readyLive, catalog });
  return catalog;
}
function __XenP3CWaveFXFor(/** @type {import('../ts/live/waveStarterVoice').WaveSendRequest} */ e) {
  const previous = __xenP3CWaveFX.get(e.ctx);
  return previous &&
    previous.mask === e.activeMask &&
    ZAe(previous.live, { ...e, essentialWaveOnly: false })
    ? previous.catalog
    : null;
}
function exe(/** @type {import('../ts/live/waveStarterVoice').WaveSendRequest} */ e) {
  return xL(e).targets;
}
const txe = "__XENSONAR_WAVE_STARTER_ATTACK_INTEGRITY_CONGESTION__";
let ql = "clear",
  hq = null,
  m0 = null,
  fq = null,
  WI = null;
const Hp = {
  attackIntegrityPreserved: 0,
  congestionBrakeEntered: 0,
  congestionBrakeActiveMs: 0,
  congestionBrakeReleased: 0,
  criticalLaneProtectionEvents: 0,
  attackSofteningBlockedOutsideCongestion: 0
};
function bq(e, t) {
  return Math.max(clampFinite(e, 0, 1), Math.max(0, t) / 176);
}
/** @returns {import('../ts/live/waveStarterVoice').CongestionState} */
function nxe(/** @type {import('../ts/live/waveStarterVoice').CongestionInput} */ e) {
  const t = clampFinite(e.pressureBias, 0, 1),
    n = Math.max(
      0,
      Math.floor(Number.isFinite(e.activeScheduledToneCount) ? e.activeScheduledToneCount : 0)
    ),
    r = bq(t, n);
  return r >= 0.955 || n >= 172
    ? "critical"
    : r >= 0.78 || n >= 126
      ? "brake"
      : r >= 0.54 || n >= 86 || (e.isKeyboardGlissando && e.isRepeat && (r >= 0.38 || n >= 68))
        ? "watch"
        : "clear";
}
/** @returns {import('../ts/live/waveStarterVoice').CongestionDecision} */
function rxe(/** @type {import('../ts/live/waveStarterVoice').CongestionInput} */ e) {
  const t = clampFinite(e.pressureBias, 0, 1),
    n = Math.max(
      0,
      Math.floor(Number.isFinite(e.activeScheduledToneCount) ? e.activeScheduledToneCount : 0)
    ),
    r = bq(t, n),
    a = nxe({
      pressureBias: t,
      activeScheduledToneCount: n,
      isKeyboardGlissando: e.isKeyboardGlissando,
      isRepeat: e.isRepeat
    });
  return a === "critical"
    ? {
        version: 1,
        state: a,
        reason: "capacity-critical-lane-protection",
        pressureScore: round3(r),
        pressureBias: t,
        activeScheduledToneCount: n,
        isKeyboardGlissando: e.isKeyboardGlissando,
        isRepeat: e.isRepeat,
        attackSoftening: e.isKeyboardGlissando ? 1.28 : 1.16,
        gainScale: e.isKeyboardGlissando ? 0.62 : 0.76,
        voiceDemandMul: e.isKeyboardGlissando ? 0.5 : 0.7,
        rootFollowSegmentQuantizeHint: !0,
        workletDirect: e.isKeyboardGlissando,
        workletOnly: e.isKeyboardGlissando,
        previewWaveAllowed: e.audioReadyForPreview && r < 0.985 && n < 188,
        attackIntegrityPreserved: !0
      }
    : a === "brake"
      ? {
          version: 1,
          state: a,
          reason: "capacity-brake-temporary-wave-starter-window",
          pressureScore: round3(r),
          pressureBias: t,
          activeScheduledToneCount: n,
          isKeyboardGlissando: e.isKeyboardGlissando,
          isRepeat: e.isRepeat,
          attackSoftening: e.isKeyboardGlissando ? 1.12 : 1.08,
          gainScale: e.isKeyboardGlissando ? 0.86 : 0.9,
          voiceDemandMul: e.isKeyboardGlissando ? 0.78 : 0.84,
          rootFollowSegmentQuantizeHint: !0,
          workletDirect: e.isKeyboardGlissando,
          workletOnly: !1,
          previewWaveAllowed: e.audioReadyForPreview,
          attackIntegrityPreserved: !0
        }
      : a === "watch"
        ? {
            version: 1,
            state: a,
            reason: "capacity-watch-full-attack-prep",
            pressureScore: round3(r),
            pressureBias: t,
            activeScheduledToneCount: n,
            isKeyboardGlissando: e.isKeyboardGlissando,
            isRepeat: e.isRepeat,
            attackSoftening: 1,
            gainScale: 1,
            voiceDemandMul: 1,
            rootFollowSegmentQuantizeHint: !1,
            workletDirect: e.isKeyboardGlissando,
            workletOnly: !1,
            previewWaveAllowed: e.audioReadyForPreview,
            attackIntegrityPreserved: !0
          }
        : {
            version: 1,
            state: a,
            reason: "capacity-clear-full-attack",
            pressureScore: round3(r),
            pressureBias: t,
            activeScheduledToneCount: n,
            isKeyboardGlissando: e.isKeyboardGlissando,
            isRepeat: e.isRepeat,
            attackSoftening: 1,
            gainScale: 1,
            voiceDemandMul: 1,
            rootFollowSegmentQuantizeHint: !1,
            workletDirect: !1,
            workletOnly: !1,
            previewWaveAllowed: e.audioReadyForPreview,
            attackIntegrityPreserved: !0
          };
}
function axe(/** @type {import('../ts/live/waveStarterVoice').CongestionState} */ e, t) {
  e !== ql &&
    ((hq = ql),
    (e === "brake" || e === "critical") &&
      ql !== "brake" &&
      ql !== "critical" &&
      ((m0 = t), (Hp.congestionBrakeEntered += 1)),
    (ql === "brake" || ql === "critical") &&
      e !== "brake" &&
      e !== "critical" &&
      (m0 !== null && (Hp.congestionBrakeActiveMs += Math.max(0, Math.round(t - m0))),
      (m0 = null),
      (Hp.congestionBrakeReleased += 1)),
    (ql = e));
}
function oxe(/** @type {import('../ts/live/waveStarterVoice').CongestionDecision} */ e) {
  const t = clockMs();
  return (
    axe(e.state, t),
    (Hp.attackIntegrityPreserved += 1),
    e.state === "critical" && (Hp.criticalLaneProtectionEvents += 1),
    (fq = e),
    (WI = t),
    sxe()
  );
}
function ixe(/** @type {{ requestedSoftening?: number; congestionState?: import('../ts/live/waveStarterVoice').CongestionState }} */ e) {
  const t = clampFinite(e.requestedSoftening ?? 1, 1, 4);
  return t <= 1
    ? 1
    : e.congestionState === "brake" || e.congestionState === "critical"
      ? t
      : ((Hp.attackSofteningBlockedOutsideCongestion += 1), 1);
}
function sxe() {
  const e = clockMs(),
    t = { ...Hp };
  (ql === "brake" || ql === "critical") &&
    m0 !== null &&
    (t.congestionBrakeActiveMs += Math.max(0, Math.round(e - m0)));
  const n = {
    version: 1,
    reportKind: "xensonar-wave-starter-attack-integrity-congestion-brake",
    generatedAtIso: new Date().toISOString(),
    currentState: ql,
    previousState: hq,
    lastDecision: fq,
    lastDecisionAgeMs: WI === null ? null : Math.max(0, Math.round(e - WI)),
    counters: t,
    note: "Wave Starter attack integrity: clear/watch preserve the full attack; brake/critical may apply only a temporary light congestion brake and de-escalate back to full directness."
  };
  return (typeof window < "u" && (window[txe] = n), n);
}
const yq = "__XENSONAR_WAVE_STARTER_WORKLET_INSTRUMENT_ENGINE_SKELETON__";
let Sq = null,
  qI = null,
  vq = 0,
  Aq = 0,
  xq = 0,
  Mq = 0,
  wq = 0,
  Rq = 0,
  Cq = 0,
  kq = 0;
function cxe(/** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null} */ e) {
  return !!(e && e.keepAliveConnected && e.outputConnected && !e.errorMessage);
}
function uxe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return e?.waveStarterGestureLoopLane === "wellenstart"
    ? "wellenstart"
    : e?.waveStarterGestureLoopLane === "klaviatur" ||
        e?.keyboardGestureSource === "keyboard-direct" ||
        e?.keyboardGestureSource === "keyboard-glissando"
      ? "klaviatur"
      : "direct";
}
function dxe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return e?.waveStarterGestureLoopWorkletBridge
    ? "hold-gesture-loop"
    : e?.keyboardGlissandoWorkletDirect
      ? "keyboard-glissando"
      : "direct-wave-starter";
}
function mxe(/** @type {{ voiceSpec: Xen.WaveVoiceSpec; pilotSnapshot: import('../ts/runtime/waveStarterReport').WaveStarterReport }} */ e) {
  if (e.voiceSpec.kind !== "sample") return !1;
  const t = e.voiceSpec.bufferToken || null,
    n = e.pilotSnapshot;
  return !!(
    t &&
    n &&
    (n.sampleBufferTokenHydratedCount ?? 0) > 0 &&
    (!n.sampleBufferLastToken ||
      n.sampleBufferLastToken === t ||
      (n.sampleBufferTokenHydratedCount ?? 0) > 1)
  );
}
function pxe(/** @type {{ voiceSpec: Xen.WaveVoiceSpec; options?: Xen.WaveAttackOptions | null | undefined; pilotSnapshot: import('../ts/runtime/waveStarterReport').WaveStarterReport }} */ e) {
  const t = dxe(e.options);
  if (t === "direct-wave-starter") return null;
  const n = cxe(e.pilotSnapshot),
    r = mxe(e),
    a = e.voiceSpec;
  let o = "legacy-reference",
    i = "legacy-reference-preserved";
  n
    ? a.kind === "synth"
      ? ((o = "synth-voice-pool-candidate"),
        (i = "synth-voice-pool-candidate-owned-by-engine-skeleton"))
      : r
        ? ((o = "sample-voice-pool-candidate"),
          (i = "sample-voice-pool-candidate-owned-by-engine-skeleton"))
        : ((o = "sample-token-pending-legacy-reference"),
          (i = "sample-token-pending-legacy-reference-preserved"))
    : ((o = "pilot-unready-legacy-reference"), (i = "pilot-unready-legacy-reference-preserved"));
  const s = Number.isFinite(e.options?.waveStarterGestureLoopSegmentsPerBar ?? NaN)
      ? clampFinite(/** @type {number} */ (e.options?.waveStarterGestureLoopSegmentsPerBar), 1, 256)
      : null,
    l = Number.isFinite(e.options?.waveStarterGestureLoopPulseIndex ?? NaN)
      ? Math.max(0, Math.floor(/** @type {number} */ (e.options?.waveStarterGestureLoopPulseIndex)))
      : null,
    c =
      e.options?.waveStarterGestureLoopExtendPolicy === "apostrophe-safe-extend"
        ? "apostrophe-safe-extend"
        : "none";
  return {
    version: 1,
    engineKind: "wave-starter-worklet-instrument-engine-skeleton",
    generatedAtIso: new Date().toISOString(),
    voiceSpecId: a.voiceId,
    voiceKind: a.kind,
    lane: uxe(e.options),
    sourceIntent: t,
    submitMode: o,
    pilotReady: n,
    legacyFallbackPreserved:
      e.options?.waveStarterGestureLoopWorkletOnly !== !0 &&
      e.options?.keyboardGlissandoWorkletOnly !== !0,
    workletFirst: !0,
    segmentClockOwnedByEngine: e.options?.waveStarterGestureLoopWorkletBridge === !0,
    gestureQueueOwner: "worklet-instrument-engine-skeleton",
    articulationOwner: "worklet-instrument-engine-skeleton",
    voicePoolOwner:
      o === "synth-voice-pool-candidate"
        ? "synth"
        : o === "sample-voice-pool-candidate"
          ? "sample"
          : "pending",
    segmentsPerBar: s,
    pulseIndex: l,
    extendPolicy: c,
    forceSustainExtend: e.options?.forceSustainExtend === !0,
    baseFreqHz: a.baseFreqHz,
    playbackFreqHz: a.playbackFreqHz,
    gain: a.gain,
    sampleBufferToken: a.kind === "sample" ? a.bufferToken : null,
    sampleTokenHydrated: r,
    reason: i
  };
}
function hxe(/** @type {ReturnType<typeof pxe>} */ e) {
  return (
    e &&
      ((Sq = e),
      (qI = clockMs()),
      (vq += 1),
      e.sourceIntent === "hold-gesture-loop" && (Aq += 1),
      e.sourceIntent === "keyboard-glissando" && (xq += 1),
      e.submitMode === "synth-voice-pool-candidate" && (Mq += 1),
      e.submitMode === "sample-voice-pool-candidate" && (wq += 1),
      e.submitMode === "sample-token-pending-legacy-reference" && (Rq += 1),
      e.submitMode === "pilot-unready-legacy-reference" && (Cq += 1),
      e.forceSustainExtend && (kq += 1)),
    fxe()
  );
}
function fxe() {
  const e = qI === null ? null : Math.max(0, clockMs() - qI),
    t = {
      version: 1,
      reportKind: "xensonar-wave-starter-worklet-instrument-engine-skeleton",
      generatedAtIso: new Date().toISOString(),
      lastSubmission: Sq,
      lastSubmissionAgeMs: e,
      totalSubmissionCount: vq,
      holdGestureSubmissionCount: Aq,
      keyboardGlissandoSubmissionCount: xq,
      synthVoicePoolCandidateCount: Mq,
      sampleVoicePoolCandidateCount: wq,
      sampleTokenPendingLegacyReferenceCount: Rq,
      pilotUnreadyLegacyReferenceCount: Cq,
      apostropheSafeExtendSubmissionCount: kq,
      segmentClockOwnedByEngine: !0,
      legacyFallbackPreservedUntilEngineAudible: !0,
      synthAndSampleParityTracked: !0,
      detail:
        "Hold/keyboard gestures are classified after VoiceSpec construction as Worklet instrument-engine skeleton submissions: gesture queue, segment clock, articulation, and voice-pool ownership therefore live on one engine body, while Legacy remains intact until an audible Worklet body exists."
    };
  return (typeof window < "u" && (window[yq] = t), t);
}
function gxe() {
  if (typeof window > "u") return null;
  const e = window[yq];
  return e && typeof e == "object" ? e : null;
}
const Iq = "__XENSONAR_WAVE_STARTER_PROCESSOR_RUNTIME_PRESSURE_FEEDBACK__";
let QI = null;
const ko = (e) => (typeof e == "number" && Number.isFinite(e) ? e : 0);
function bxe(e) {
  return e >= 0.92 ? "critical" : e >= 0.72 ? "brake" : e >= 0.46 ? "watch" : "clear";
}
function yxe(/** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null} */ e) {
  const t = ko(e?.processorRuntimeActiveSynthVoices),
    n = ko(e?.processorRuntimeActiveSampleVoices),
    r =
      ko(e?.processorRuntimeSynthVoiceAcceptedCount) +
      ko(e?.processorRuntimeSampleVoiceAcceptedCount),
    a =
      ko(e?.processorRuntimeSynthVoiceRejectedCount) +
      ko(e?.processorRuntimeSampleVoiceRejectedCount),
    o = ko(e?.processorRuntimeStolenVoiceCount),
    i = clampUnit(ko(e?.processorRuntimeStealFadeTailPressure)),
    s = clampUnit(ko(e?.processorRuntimeQueuePressureApprox)),
    l =
      clampUnit(t / Math.max(1, ko(e?.synthFailoverVoicePoolMaxVoices) || 32)) * 0.58 +
      clampUnit(n / Math.max(1, ko(e?.sampleFailoverVoicePoolMaxVoices) || 16)) * 0.42,
    c = clampUnit(a / Math.max(1, r + a)),
    d = clampUnit(ko(e?.processorRuntimeRenderFrameDelta) / 4096),
    p = round3(Math.max(s, l, i, c * 0.65, d * 0.4));
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-processor-runtime-pressure-feedback",
    generatedAtIso: new Date().toISOString(),
    processorPressureState:
      typeof e?.processorRuntimePressureState == "string"
        ? e.processorRuntimePressureState
        : bxe(p),
    processorPressureScore: p,
    processorQueuePressureApprox: s,
    activeSynthVoices: t,
    activeSampleVoices: n,
    acceptedRuntimeVoices: r,
    rejectedRuntimeVoices: a,
    stolenRuntimeVoices: o,
    stealFadeTailPressure: round3(i),
    segmentClockPulseAcceptedCount: ko(e?.processorRuntimeSegmentClockPulseAcceptedCount),
    apostropheExtendAcceptedCount: ko(e?.processorRuntimeApostropheSafeExtendAcceptedCount),
    renderFrameDelta: ko(e?.processorRuntimeRenderFrameDelta),
    compactFeedback: !0,
    safeForCongestionBarometer: !0,
    detail:
      "Compact Worklet processor pressure feedback: active runtime voices, queue pressure, steal/tail pressure, and accepted/rejected runtime voices are condensed and may inform the congestion barometer without changing global attack defaults."
  };
}
function Sxe(/** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null} */ e) {
  const t = yxe(e);
  return ((QI = t), typeof window < "u" && (window[Iq] = t), t);
}
function vxe() {
  if (typeof window > "u") return QI;
  const e = window[Iq];
  return e && typeof e == "object" ? e : QI;
}
function Axe(e) {
  return e ? clampUnit(e.processorPressureScore) : 0;
}
const Eq = "__XENSONAR_WAVE_STARTER_WORKLET_PROCESSOR_RUNTIME_OWNERSHIP__";
let UI = null;
function io(e) {
  return typeof e == "number" && Number.isFinite(e) ? e : 0;
}
function xxe(/** @type {{ pilotSnapshot: import('../ts/runtime/waveStarterReport').WaveStarterReport | null; lastResult: any }} */ e) {
  const t = e.pilotSnapshot,
    n = !!(t && t.keepAliveConnected && t.outputConnected && !t.errorMessage),
    r = io(t?.processorRuntimeSynthVoicePostedCount),
    a = io(t?.processorRuntimeSampleVoicePostedCount),
    o = io(t?.processorRuntimeSynthVoiceAcceptedCount),
    i = io(t?.processorRuntimeSampleVoiceAcceptedCount),
    s = Sxe(t ?? null);
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-worklet-processor-runtime-ownership",
    generatedAtIso: new Date().toISOString(),
    lastResult: e.lastResult,
    pilotReady: n,
    processorRuntimeOwnershipEnabled: t?.processorRuntimeOwnershipEnabled === !0,
    processorRuntimeLegacyReferencePreserved: t?.processorRuntimeLegacyReferencePreserved === !0,
    processorRuntimeVoicePoolReusesExistingRenderer:
      t?.processorRuntimeVoicePoolReusesExistingRenderer === !0,
    processorOwnsGestureQueueContract: !0,
    processorOwnsSegmentClockContract: !0,
    processorOwnsVoicePoolRuntime: o + i > 0,
    synthProcessorRuntimePostedCount: r,
    sampleProcessorRuntimePostedCount: a,
    synthProcessorRuntimeAcceptedCount: o,
    sampleProcessorRuntimeAcceptedCount: i,
    synthProcessorRuntimeRejectedCount: io(t?.processorRuntimeSynthVoiceRejectedCount),
    sampleProcessorRuntimeRejectedCount: io(t?.processorRuntimeSampleVoiceRejectedCount),
    segmentClockPulseAcceptedCount: io(t?.processorRuntimeSegmentClockPulseAcceptedCount),
    apostropheSafeExtendAcceptedCount: io(t?.processorRuntimeApostropheSafeExtendAcceptedCount),
    processorRuntimeRenderFrameCount: io(t?.processorRuntimeRenderFrameCount),
    processorRuntimeRenderFrameDelta: io(t?.processorRuntimeRenderFrameDelta),
    lastSourceIntent: t?.processorRuntimeLastSourceIntent ?? null,
    lastLane: t?.processorRuntimeLastLane ?? null,
    lastExtendPolicy: t?.processorRuntimeLastExtendPolicy ?? null,
    lastVoiceSpecId: t?.processorRuntimeLastVoiceSpecId ?? null,
    lastRejectReason: t?.processorRuntimeLastRejectReason ?? null,
    processorRuntimePressure: s,
    processorOwnedHoldSchedulerEnabled: t?.processorOwnedHoldSchedulerEnabled === !0,
    processorOwnedHoldSchedulerActive: t?.processorOwnedHoldSchedulerActive === !0,
    processorOwnedHoldGestureActiveCount: io(t?.processorOwnedHoldGestureActiveCount),
    processorOwnedHoldSegmentPulseCount: io(t?.processorOwnedHoldSegmentPulseCount),
    processorOwnedHoldSynthVoiceCreatedCount: io(t?.processorOwnedHoldSynthVoiceCreatedCount),
    processorOwnedHoldGestureStartAcceptedCount: io(t?.processorOwnedHoldGestureStartAcceptedCount),
    processorOwnedHoldGestureUpdateAcceptedCount: io(
      t?.processorOwnedHoldGestureUpdateAcceptedCount
    ),
    processorOwnedHoldGestureReleaseAcceptedCount: io(
      t?.processorOwnedHoldGestureReleaseAcceptedCount
    ),
    processorOwnedHoldLastGestureId: t?.processorOwnedHoldLastGestureId ?? null,
    processorOwnedHoldLastLane: t?.processorOwnedHoldLastLane ?? null,
    processorOwnedHoldLastSegmentsPerBar: t?.processorOwnedHoldLastSegmentsPerBar ?? null,
    safeBecauseLegacyFallbackRemains: !0,
    detail:
      "Wave Starter Gesture-/Keyboard-VoiceSpecs use explicit processor-runtime voice messages. The processor owns the voice-pool runtime contract and segment-clock metadata while reusing the proven synth/sample renderer; Legacy remains fail-open until the processor path is confirmed by auditory forensics."
  };
}
function R8(e) {
  const t = xxe(e);
  return ((UI = t), typeof window < "u" && (window[Eq] = t), t);
}
function Mxe() {
  if (typeof window > "u") return UI;
  const e = window[Eq];
  return e && typeof e == "object" ? e : UI;
}
const wxe = "__XENSONAR_WAVE_STARTER_WORKLET_VOICE_POOL_RUNTIME__";
let Fq = null,
  KI = null,
  Tq = 0,
  Lq = 0,
  Bq = 0,
  Dq = 0,
  Nq = 0,
  Oq = 0,
  _q = 0,
  zq = 0,
  jq = 0,
  Gq = 0;
function C8(/** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null} */ e) {
  return !!(e && e.keepAliveConnected && e.outputConnected && !e.errorMessage);
}
function k8(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return !!(e?.keyboardGlissandoWorkletOnly || e?.waveStarterGestureLoopWorkletOnly);
}
function ex(/** @type {import('../ts/live/waveStarterVoice').EngineSubmission | null} */ e) {
  return !!(
    e &&
    (e.sourceIntent === "hold-gesture-loop" || e.sourceIntent === "keyboard-glissando")
  );
}
function P8(/** @type {{ submission: import('../ts/live/waveStarterVoice').EngineSubmission | null; pilotSnapshot: import('../ts/runtime/waveStarterReport').WaveStarterReport; voiceSpec: Xen.WaveVoiceSpec }} */ e) {
  if (e.voiceSpec.kind !== "sample") return !1;
  if (e.submission?.sampleTokenHydrated === !0) return !0;
  const t = e.voiceSpec.bufferToken || null,
    n = e.pilotSnapshot;
  return !!(
    t &&
    n &&
    (n.sampleBufferTokenHydratedCount ?? 0) > 0 &&
    (!n.sampleBufferLastToken ||
      n.sampleBufferLastToken === t ||
      (n.sampleBufferTokenHydratedCount ?? 0) > 1)
  );
}
function _b(/** @type {{ decision: string; reason: string; handledByWorklet: boolean; allowLegacyFallback: boolean; voiceSpec: Xen.WaveVoiceSpec | null; submission: import('../ts/live/waveStarterVoice').EngineSubmission | null; pilotReady?: boolean; sampleTokenHydrated?: boolean; workletOnlyRequested?: boolean }} */ e) {
  const t = e.submission ?? null;
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-worklet-voice-pool-runtime-result",
    generatedAtIso: new Date().toISOString(),
    decision: e.decision,
    handledByWorklet: e.handledByWorklet,
    allowLegacyFallback: e.allowLegacyFallback,
    voiceSpecId: e.voiceSpec?.voiceId ?? null,
    voiceKind: e.voiceSpec?.kind ?? null,
    lane: t?.lane ?? null,
    sourceIntent: t?.sourceIntent ?? null,
    runtimeOwnsQueue: ex(t),
    runtimeOwnsVoicePool: e.handledByWorklet,
    runtimeOwnsBoundedQueue: ex(t),
    runtimeOwnsStealFadeTail: e.handledByWorklet,
    runtimeOwnsSegmentClock: t?.segmentClockOwnedByEngine === !0,
    synthMaxVoices: Uw,
    sampleMaxVoices: Kw,
    stealFadeMaxTails: nS,
    pilotReady: e.pilotReady === !0,
    sampleTokenHydrated: e.sampleTokenHydrated === !0,
    legacyFallbackPreserved: e.allowLegacyFallback,
    workletOnlyRequested: e.workletOnlyRequested === !0,
    forceSustainExtend: t?.forceSustainExtend === !0,
    processorRuntimeOwnership: e.handledByWorklet && ex(t),
    processorRuntimeMessageType:
      e.handledByWorklet && e.voiceSpec?.kind === "sample"
        ? "wave-starter-sample-processor-runtime-voice"
        : e.handledByWorklet && e.voiceSpec?.kind === "synth"
          ? "wave-starter-synth-processor-runtime-voice"
          : null,
    processorRuntimeSegmentClockOwned: t?.segmentClockOwnedByEngine === !0 && e.handledByWorklet,
    processorRuntimeExtendPolicy: t?.extendPolicy ?? null,
    reason: e.reason
  };
}
function zb(/** @type {import('../ts/live/waveStarterVoice').PoolResult} */ e) {
  return (
    e.decision !== "not-runtime-submission" &&
      ((Tq += 1),
      e.sourceIntent === "hold-gesture-loop" && (jq += 1),
      e.sourceIntent === "keyboard-glissando" && (Gq += 1)),
    e.decision === "synth-voice-pool-runtime-posted" && (Lq += 1),
    e.decision === "sample-voice-pool-runtime-posted" && (Bq += 1),
    e.decision === "sample-token-pending-legacy-reference" && (Dq += 1),
    e.decision === "pilot-unready-legacy-reference" && (Nq += 1),
    e.decision === "legacy-reference" && (Oq += 1),
    e.decision === "worklet-only-suppressed-legacy" && (_q += 1),
    e.forceSustainExtend && (zq += 1),
    (Fq = e),
    (KI = clockMs()),
    Rxe()
  );
}
function Rxe() {
  const e = KI === null ? null : Math.max(0, clockMs() - KI),
    t = {
      version: 1,
      reportKind: "xensonar-wave-starter-worklet-voice-pool-runtime",
      generatedAtIso: new Date().toISOString(),
      lastResult: Fq,
      lastResultAgeMs: e,
      totalRuntimeSubmissionCount: Tq,
      synthVoicePoolRuntimePostedCount: Lq,
      sampleVoicePoolRuntimePostedCount: Bq,
      sampleTokenPendingLegacyReferenceCount: Dq,
      pilotUnreadyLegacyReferenceCount: Nq,
      legacyReferenceCount: Oq,
      workletOnlySuppressedLegacyCount: _q,
      apostropheSafeExtendRuntimeCount: zq,
      holdGestureRuntimeSubmissionCount: jq,
      keyboardGlissandoRuntimeSubmissionCount: Gq,
      runtimeOwnsBoundedQueue: !0,
      runtimeOwnsVoicePoolReuse: !0,
      runtimeOwnsPriorityDisplacement: !0,
      runtimeOwnsStealFadeTail: !0,
      legacyFallbackPreservedUntilRuntimeAudible: !0,
      synthAndSampleRuntimeParityTracked: !0,
      synthMaxVoices: Uw,
      sampleMaxVoices: Kw,
      stealFadeMaxTails: nS,
      detail:
        "Wave Starter hold/keyboard gestures enter the Worklet Voice-Pool Runtime before legacy fallback. The runtime owns bounded queue, voice reuse, priority displacement, and steal-fade-tail decisions for posted synth/sample candidates; legacy remains the fail-open reference for an unready pilot or missing sample tokens."
    };
  return (typeof window < "u" && (window[wxe] = t), t);
}
function I8(/** @type {import('../ts/live/waveStarterVoice').EngineSubmission} */ e) {
  return {
    sourceIntent: e.sourceIntent,
    lane: e.lane,
    extendPolicy: e.extendPolicy,
    segmentClockOwnedByProcessor: e.segmentClockOwnedByEngine === !0,
    forceSustainExtend: e.forceSustainExtend === !0
  };
}
function Cxe(/** @type {import('../ts/live/waveStarterVoice').PoolRequest} */ e) {
  const t = e.submission;
  if (!ex(t)) {
    const s = _b({
      decision: "not-runtime-submission",
      handledByWorklet: !1,
      allowLegacyFallback: !0,
      voiceSpec: e.voiceSpec,
      submission: t,
      pilotReady: C8(e.pilotSnapshot),
      sampleTokenHydrated: P8({
        submission: t,
        pilotSnapshot: e.pilotSnapshot,
        voiceSpec: e.voiceSpec
      }),
      workletOnlyRequested: k8(e.options),
      reason: "voice-spec-did-not-enter-worklet-instrument-runtime"
    });
    return (zb(s), s);
  }
  const n = /** @type {import('../ts/live/waveStarterVoice').EngineSubmission} */ (t),
    r = k8(e.options),
    a = C8(e.pilotSnapshot),
    o = P8({ submission: t, pilotSnapshot: e.pilotSnapshot, voiceSpec: e.voiceSpec });
  if (!a) {
    const s = _b({
      decision: r ? "worklet-only-suppressed-legacy" : "pilot-unready-legacy-reference",
      handledByWorklet: !1,
      allowLegacyFallback: !r,
      voiceSpec: e.voiceSpec,
      submission: t,
      pilotReady: a,
      sampleTokenHydrated: o,
      workletOnlyRequested: r,
      reason: r
        ? "pilot-unready-worklet-only-suppresses-legacy-node-burst"
        : "pilot-unready-legacy-reference-preserved"
    });
    return (zb(s), s);
  }
  if (e.voiceSpec.kind === "synth") {
    const s = oq(e.voiceSpec),
      l = q1e(e.ctx, s, I8(n));
    lq(s, l);
    const c = _b({
      decision: "synth-voice-pool-runtime-posted",
      handledByWorklet: !0,
      allowLegacyFallback: !1,
      voiceSpec: e.voiceSpec,
      submission: t,
      pilotReady: a,
      sampleTokenHydrated: !1,
      workletOnlyRequested: r,
      reason:
        "synth-voice-spec-posted-to-worklet-voice-pool-runtime-with-legacy-reference-not-repeated"
    });
    return (zb(c), R8({ pilotSnapshot: l, lastResult: c }), c);
  }
  if (e.voiceSpec.kind === "sample" && o) {
    const s = mq(e.voiceSpec),
      l = Q1e(e.ctx, s, I8(n));
    pq(s, l);
    const c = _b({
      decision: "sample-voice-pool-runtime-posted",
      handledByWorklet: !0,
      allowLegacyFallback: !1,
      voiceSpec: e.voiceSpec,
      submission: t,
      pilotReady: a,
      sampleTokenHydrated: !0,
      workletOnlyRequested: r,
      reason:
        "hydrated-sample-voice-spec-posted-to-worklet-voice-pool-runtime-with-synth-substitution-forbidden"
    });
    return (zb(c), R8({ pilotSnapshot: l, lastResult: c }), c);
  }
  e.voiceSpec.kind === "sample" &&
    (HI(e.voiceSpec, e.pilotSnapshot),
    GI(e.voiceSpec, e.pilotSnapshot),
    VI(e.voiceSpec, e.pilotSnapshot));
  const i = _b({
    decision: r ? "worklet-only-suppressed-legacy" : "sample-token-pending-legacy-reference",
    handledByWorklet: !1,
    allowLegacyFallback: !r,
    voiceSpec: e.voiceSpec,
    submission: t,
    pilotReady: a,
    sampleTokenHydrated: !1,
    workletOnlyRequested: r,
    reason: r
      ? "sample-token-pending-worklet-only-suppresses-legacy-node-burst"
      : "sample-token-pending-legacy-reference-preserved"
  });
  return (zb(i), i);
}
function kxe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return (
    e?.keyboardGlissandoWorkletDirect === !0 ||
    e?.keyboardGlissandoWorkletOnly === !0 ||
    e?.waveStarterGestureLoopWorkletBridge === !0 ||
    e?.waveStarterGestureLoopWorkletOnly === !0 ||
    e?.waveStarterInstrumentEngineSkeleton === !0 ||
    e?.synthWorkletFailoverCandidate === !0 ||
    e?.sampleWorkletFailoverCandidate === !0
  );
}
function Pxe(/** @type {Xen.WaveAttack} */ e, t, n, when) {
  const allocate = () => {
    const r = e.beginTransientEvent("wave", 1, t);
    return r ? NF(e.transientRuntime, r, 1, n) : null;
  };
  return when?.clockToken
    ? __XenSampleClock04.admitShared(when.clockToken, when.start, when.end, allocate)
    : allocate();
} // LIVEPERF02: request every intended component before the unchanged pressure gates.
// Swell and Direct overtones are voices of this attack, not optional bookkeeping.
function __xenWaveCompositeDemand(preset, /** @type {import('../ts/live/waveStarterVoice').WaveSound} */ sound, swellBlend) {
  let overtones = 0;
  if (
    sound.waveOvertonesEnabled &&
    (sound.waveOvertoneMode === "direct" || sound.waveOvertoneMode === "hybrid")
  ) {
    for (const node of oc)
      if (clampNum(sound.waveOvertones?.[node.label] ?? 0, 0, 1) > 0.001) overtones++;
    if (sound.waveOvertoneMode === "hybrid") overtones = Math.min(2, overtones);
  }
  return gL(preset).length + overtones + (swellBlend > 0.02 ? 1 : 0);
}
function Ixe(/** @type {Xen.WaveAttack} */ e) {
  const t = e.runtime;
  if (
    !t.enabled ||
    (!e.options?.nodalHoldKeyId &&
      !e.options?.nodalExpressiveHoldOneShot &&
      !e.options?.sampleClock04Token &&
      !e.transientRuntime.canAdmitVoice("wave"))
  )
    return;
  const n = e.resolvedDirect?.selection ?? $w(e.options?.waveStarterPresetOverride ?? t.preset),
    r =
      e.resolvedDirect?.emitState ??
      pL({
        baseFreq: e.baseFreq,
        isSector: e.isSector,
        cursorX: e.cursor.cursorX,
        octaveHeld: e.octaveHeld,
        swell: e.swellBlend,
        runtimeVolume: t.volume,
        waveTimbreGradientEnabled: e.nexusSound.waveTimbreGradientEnabled,
        waveTimbreGradientX: e.nexusSound.waveTimbreGradientX,
        waveVolumeGradientEnabled: e.nexusSound.waveVolumeGradientEnabled,
        waveVolumeGradientX: e.nexusSound.waveVolumeGradientX,
        options: e.options
      }),
    { playbackFreq: a, volume: o, waveGradient: i } = r;
  const keyboard =
      e.options?.keyboardGestureSource === "keyboard-direct" ||
      e.options?.keyboardGestureSource === "keyboard-glissando" ||
      e.options?.waveStarterGestureLoopLane === "klaviatur",
    entrophonActive =
      n.kind === "preset" && (!!n.entrophonPreset || !!e.options?.entrophonWaveActive);
  if (n.entrophonPreset && n.entrophonPreset !== "entrophon" && !n.entrophonDefinition) return;
  e.primeMyzelFromY(e.cursor.cursorY, "wave");
  const c = __XenAvalanche.route(e.ctx, __XenAvalanche.lane(e.options), e.getWaveOutput(e.ctx));
  __XenClassicSynth.emitWaveAttack(e, {
    selection: n,
    playbackFreq: a,
    volume: o,
    waveGradient: i,
    keyboard,
    entrophonActive,
    mainOutput: c,
    attackSoftening: 1,
    microVoiceDemandMul: 1,
    silentHotPath: !0,
    primeTokenShadow: !1,
    activeMask: e.fxTargets.activeMask,
    includeBodyInDemand: !1,
    useSharedBodyPlan: !1
  });
}

function Exe(/** @type {Xen.WaveAttack} */ e) {
  const t = e.runtime;
  if (!t.enabled) return;
  if (e.options?.legacy9061DirectGate === !0) {
    Ixe(e);
    return;
  }
  e.primeMyzelFromY(e.cursor.cursorY, "wave");
  const r = __XenAvalanche.route(e.ctx, __XenAvalanche.lane(e.options), e.getWaveOutput(e.ctx));
  fr("wave-starter-lane-space-routed");
  const a = $w(e.options?.waveStarterPresetOverride ?? t.preset),
    {
      playbackFreq: o,
      volume: i,
      microVoiceDemandMul: s,
      waveGradient: l
    } = pL({
      baseFreq: e.baseFreq,
      isSector: e.isSector,
      cursorX: e.cursor.cursorX,
      octaveHeld: e.octaveHeld,
      swell: e.swellBlend,
      runtimeVolume: t.volume,
      waveTimbreGradientEnabled: e.nexusSound.waveTimbreGradientEnabled,
      waveTimbreGradientX: e.nexusSound.waveTimbreGradientX,
      waveVolumeGradientEnabled: e.nexusSound.waveVolumeGradientEnabled,
      waveVolumeGradientX: e.nexusSound.waveVolumeGradientX,
      options: e.options
    }),
    c = e.options?.microOrchestrated
      ? ixe({
          requestedSoftening: e.options.microAttackSoftening,
          congestionState: e.options.congestionBrakeState
        })
      : 1;
  const keyboard =
      e.options?.keyboardGestureSource === "keyboard-direct" ||
      e.options?.keyboardGestureSource === "keyboard-glissando" ||
      e.options?.waveStarterGestureLoopLane === "klaviatur",
    entrophonActive =
      a.kind === "preset" && (!!a.entrophonPreset || !!e.options?.entrophonWaveActive);
  if (a.entrophonPreset && a.entrophonPreset !== "entrophon" && !a.entrophonDefinition) return;
  // The older synth/sample gesture bridge cannot render Entrophon or Nodal.
  if (kxe(e.options) && !entrophonActive && a.kind !== "nodal") {
    const M = _Ae({
      selection: a,
      runtimePresetId: e.options?.waveStarterPresetOverride ?? t.preset,
      runtimeVolume: t.volume,
      baseFreqHz: e.baseFreq,
      playbackFreqHz: o,
      gain: i,
      isSector: e.isSector,
      createdAtMs: e.options?.requestedAtMs,
      sourceIntent: OAe(e.options),
      microGainScale: e.options?.microGainScale ?? null,
      microVoiceDemandMul: e.options?.microVoiceDemandMul ?? s,
      timbreGradientEnabled: e.nexusSound.waveTimbreGradientEnabled,
      timbreGradientX: e.nexusSound.waveTimbreGradientX,
      volumeGradientEnabled: e.nexusSound.waveVolumeGradientEnabled,
      volumeGradientX: e.nexusSound.waveVolumeGradientX,
      gradientAmount: l.amount,
      overtonesEnabled: e.nexusSound.waveOvertonesEnabled,
      overtoneWaveform: e.nexusSound.waveOvertoneWaveform,
      overtoneMode: e.nexusSound.waveOvertoneMode,
      overtoneGlobalLevel: e.nexusSound.waveOvertoneGlobalLevel ?? 1,
      overtoneAmounts: e.nexusSound.waveOvertones,
      swellBlend: e.swellBlend
    });
    G1e(e.ctx, M);
    const v = xu();
    zAe({
      spec: M,
      workletSpecMirrorAcceptedCount: v.voiceSpecMirrorAcceptedCount
    });
    const w = JAe({
      voiceSpec: M,
      options: e.options,
      pilotSnapshot: v
    });
    b1e(w);
    const R = pxe({
      voiceSpec: M,
      options: e.options,
      pilotSnapshot: v
    });
    R && hxe(R);
    const k = Cxe({
      ctx: e.ctx,
      voiceSpec: M,
      options: e.options,
      pilotSnapshot: v,
      submission: R
    });
    if (k.handledByWorklet || !k.allowLegacyFallback) return;
    if (e.options?.sampleWorkletFailoverCandidate && M.kind === "sample") {
      if (w.decision !== "sample-failover") {
        (HI(M, v), GI(M, v), w.decision === "drop-token-missing" ? WAe(M, v) : VI(M, v));
        return;
      }
      const I = mq(M),
        E = V1e(e.ctx, I);
      pq(I, E);
      return;
    }
    if (e.options?.synthWorkletFailoverCandidate) {
      if (w.decision !== "synth-failover" || M.kind !== "synth") {
        M.kind === "sample" && (HI(M, v), GI(M, v), VI(M, v));
        return;
      }
      const I = oq(M),
        E = W1e(e.ctx, I);
      lq(I, E);
      return;
    }
  }
  __XenClassicSynth.emitWaveAttack(e, {
    selection: a,
    playbackFreq: o,
    volume: i,
    waveGradient: l,
    keyboard,
    entrophonActive,
    mainOutput: r,
    attackSoftening: c,
    microVoiceDemandMul: s,
    silentHotPath: !1,
    primeTokenShadow: !0,
    includeBodyInDemand: !0,
    useSharedBodyPlan: !0
  });
}

function Fxe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return (
    e?.fromDeferredSlot === !0 ||
    e?.waveStarterGestureLoopWorkletBridge === !0 ||
    e?.waveStarterGestureLoopWorkletOnly === !0 ||
    e?.synthWorkletFailoverCandidate === !0 ||
    e?.sampleWorkletFailoverCandidate === !0
  );
}
function Txe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return (
    e?.keyboardGestureSource === "keyboard-direct" ||
    e?.keyboardGestureSource === "keyboard-glissando"
  );
}
function Lxe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return {
    legacy9061DirectGate: !0,
    touchGain: e?.touchGain /* HWKB-02 */,
    touchBright: e?.touchBright /* TOUCH-01 */,
    holdSession: e?.holdSession,
    holdTimbreLane: e?.holdTimbreLane,
    waveLaunchX: e?.waveLaunchX,
    requestedAtMs: e?.requestedAtMs,
    traceId: e?.traceId,
    entrophonWaveActive: e?.entrophonWaveActive,
    waveStarterGestureLoopLane: e?.waveStarterGestureLoopLane,
    forceSustainExtend: e?.forceSustainExtend,
    waveStarterPresetOverride: e?.waveStarterPresetOverride,
    keyboardGestureSource: e?.keyboardGestureSource,
    nodalHoldKeyId: e?.nodalHoldKeyId,
    nodalExpressiveHoldOneShot: e?.nodalExpressiveHoldOneShot,
    nodalHoldGestureEpochMs: e?.nodalHoldGestureEpochMs,
    nodalHoldIntervalMs: e?.nodalHoldIntervalMs,
    nodalHoldStartAtMs: e?.nodalHoldStartAtMs,
    nodalHoldClock: e?.nodalHoldClock
  };
}
const Vq = "__XENSONAR_WAVE_STARTER_GESTURE_LOOP_WORKLET_BRIDGE__",
  Wq = { wellenstart: 0, klaviatur: 0 };
let qq = 0,
  Qq = 0,
  tx = null,
  $I = null;
function Dxe(/** @type {import('../ts/live/holdGesture').HoldLane} */ e) {
  return e === "klaviatur" ? "keyboard-hold-gesture-loop" : "enter-hold-gesture-loop";
}
/** @returns {import('../ts/live/waveStarterVoice').GestureLoopDecision} */
function Oxe(/** @type {{ pulse: import('../ts/live/holdGesture').HoldPulse; pressureBias: number; activeScheduledToneCount: number; audioReadyForPreview?: boolean }} */ e) {
  const n = e.pulse.extendPolicy === "apostrophe-safe-extend" || e.pulse.sustainExtendActive === !0,
    r = Dxe(e.pulse.lane);
  const o = vxe(),
    i = clampFinite(Math.max(e.pressureBias, Axe(o)), 0, 1),
    s = Math.max(
      0,
      Math.floor(Number.isFinite(e.activeScheduledToneCount) ? e.activeScheduledToneCount : 0)
    ),
    l = rxe({
      pressureBias: i,
      activeScheduledToneCount: s,
      isKeyboardGlissando: e.pulse.lane === "klaviatur",
      isRepeat: !0,
      audioReadyForPreview: e.audioReadyForPreview !== !1
    });
  if ((oxe(l), !n)) {
    const p = `hold-gesture-loop-9061-direct-pulse:${r}`,
      f = {
        legacy9061DirectGate: !0,
        microReason: p,
        forceSustainExtend: !1,
        keyboardGestureSource: e.pulse.lane === "klaviatur" ? "keyboard-direct" : void 0,
        waveStarterGestureLoopLane: e.pulse.lane,
        waveStarterGestureLoopPulseIndex: e.pulse.pulseIndex,
        waveStarterGestureLoopSegmentsPerBar: e.pulse.segmentsPerBar,
        waveStarterGestureLoopExtendPolicy: e.pulse.extendPolicy
      };
    return {
      version: 1,
      reportKind: "xensonar-wave-starter-gesture-loop-worklet-bridge",
      generatedAtIso: new Date().toISOString(),
      lane: e.pulse.lane,
      keyId: e.pulse.keyId,
      pulseIndex: e.pulse.pulseIndex,
      segmentsPerBar: e.pulse.segmentsPerBar,
      intervalMs: e.pulse.intervalMs,
      targetHz: e.pulse.targetHz,
      congestionState: l.state,
      congestionBrakeReason: l.reason,
      pressureBias: i,
      activeScheduledToneCount: s,
      workletBridge: !1,
      workletFirst: !1,
      legacyFallbackPreserved: !0,
      specialPathAllowed: !0,
      isolatedOffReason: null,
      forceSustainExtend: !1,
      extendPolicy: e.pulse.extendPolicy,
      sourceIntent: r,
      microReason: p,
      options: f
    };
  }
  const c = `hold-gesture-loop-worklet-bridge:${r}:apostrophe-safe-extend`,
    d = {
      microOrchestrated: !0,
      microReason: c,
      microGainScale: l.gainScale,
      microVoiceDemandMul: l.voiceDemandMul,
      microAttackSoftening: l.attackSoftening,
      congestionBrakeState: l.state,
      congestionBrakeReason: l.reason,
      attackIntegrityPreserved: !0,
      forceSustainExtend: n,
      keyboardGestureSource: "apostrophe-hold",
      waveStarterGestureLoopWorkletBridge: !0,
      waveStarterGestureLoopWorkletOnly: !1,
      waveStarterInstrumentEngineSkeleton: !0,
      waveStarterInstrumentEngineSource: "hold-gesture-loop",
      waveStarterInstrumentEngineSegmentClock: !0,
      waveStarterGestureLoopLane: e.pulse.lane,
      waveStarterGestureLoopPulseIndex: e.pulse.pulseIndex,
      waveStarterGestureLoopSegmentsPerBar: e.pulse.segmentsPerBar,
      waveStarterGestureLoopExtendPolicy: e.pulse.extendPolicy
    };
  return {
    version: 1,
    reportKind: "xensonar-wave-starter-gesture-loop-worklet-bridge",
    generatedAtIso: new Date().toISOString(),
    lane: e.pulse.lane,
    keyId: e.pulse.keyId,
    pulseIndex: e.pulse.pulseIndex,
    segmentsPerBar: e.pulse.segmentsPerBar,
    intervalMs: e.pulse.intervalMs,
    targetHz: e.pulse.targetHz,
    congestionState: l.state,
    congestionBrakeReason: l.reason,
    pressureBias: i,
    activeScheduledToneCount: s,
    workletBridge: !0,
    workletFirst: !0,
    legacyFallbackPreserved: !0,
    specialPathAllowed: !0,
    isolatedOffReason: null,
    forceSustainExtend: n,
    extendPolicy: e.pulse.extendPolicy,
    sourceIntent: r,
    microReason: c,
    options: d
  };
}
function _xe(/** @type {import('../ts/live/waveStarterVoice').GestureLoopDecision} */ e) {
  return (
    e.specialPathAllowed && ((Wq[e.lane] += 1), (qq += 1), e.forceSustainExtend && (Qq += 1)),
    (tx = e),
    ($I = clockMs()),
    zxe()
  );
}
function zxe() {
  const e = $I === null ? null : Math.max(0, clockMs() - $I),
    t = {
      version: 1,
      reportKind: "xensonar-wave-starter-gesture-loop-worklet-bridge-report",
      generatedAtIso: new Date().toISOString(),
      lastDecision: tx,
      lastDecisionAgeMs: e,
      totalBridgePulseCount: qq,
      byLane: { ...Wq },
      apostropheSafeExtendCount: Qq,
      legacyFallbackPreserved: tx?.legacyFallbackPreserved ?? !1,
      workletFirst: tx?.workletFirst ?? !1,
      detail:
        "Hold gesture pulses are marked as a loop-like Wave Starter track only when the special path is active; if the path is off in the crisis manager, it remains isolated and triggers neither legacy fallback nor Worklet Bridge afterwards."
    };
  return (typeof window < "u" && (window[Vq] = t), t);
}
function jxe() {
  if (typeof window > "u") return null;
  const e = window[Vq];
  return e && typeof e == "object" ? e : null;
}
const Gxe = "__XENSONAR_WAVE_STARTER_HOLD_PATH_FORENSICS__",
  Hxe = "__xensonarReadWaveStarterHoldPathForensics",
  O1 = (e, t = 0) => (Number.isFinite(e) ? e : t);
function Vxe(e) {
  const t = e.toLowerCase();
  return t.includes("firefox")
    ? "firefox"
    : t.includes("opr/") || t.includes("opera")
      ? "opera"
      : t.includes("edg/") || t.includes("chrome") || t.includes("chromium")
        ? "chromium"
        : t.includes("safari")
          ? "safari"
          : "unknown";
}
function Wxe(/** @type {Xen.HoldGesture} */ e, t) {
  return {
    lane: e.lane,
    keyId: e.keyId,
    active: e.active,
    targetHz: Number.isFinite(e.targetHz ?? NaN) ? e.targetHz : null,
    segmentsPerBar: O1(e.segmentsPerBar),
    intervalMs: O1(e.intervalMs),
    pulseCount: O1(e.pulseCount),
    repeatUpdateCount: O1(e.repeatUpdateCount),
    nextPulseInMs: Number.isFinite(e.nextPulseAtMs) ? Math.max(0, e.nextPulseAtMs - t) : null,
    articulation: e.articulation,
    extendPolicy: e.extendPolicy,
    sustainExtendActive: e.sustainExtendActive,
    sustainExtendLatched: e.sustainExtendLatched
  };
}
function qxe(/** @type {import('../ts/live/holdGesture').HoldGestures} */ e, t = clockMs()) {
  const n = ["wellenstart", "klaviatur"].flatMap((a) =>
      Object.values(e.gestures[a]).map((o) => Wxe(o, t))
    ),
    r = n.filter((a) => a.active);
  return {
    immediateHitCount: e.immediateHitCount,
    loopPulseCount: e.loopPulseCount,
    repeatAbsorbedCount: e.repeatAbsorbedCount,
    releaseCount: e.releaseCount,
    skippedCatchupCount: e.skippedCatchupCount,
    patternMutedPulseCount: e.patternMutedPulseCount,
    activeGestureCount: r.length,
    activeByLane: {
      wellenstart: r.filter((a) => a.lane === "wellenstart").length,
      klaviatur: r.filter((a) => a.lane === "klaviatur").length
    },
    gestures: n
  };
}
function Qxe(e) {
  return e.specialPathAllowed
    ? !e.bridgeDecision && e.phase !== "segment-pulse"
      ? "not-yet-observed"
      : e.bridgeDecision && !e.bridgeDecision.workletBridge
        ? "legacy-or-direct-hold-reference"
        : (e.processorOwnershipReport?.processorOwnedHoldGestureActiveCount ?? 0) > 0 ||
            (e.processorOwnershipReport?.processorOwnedHoldSegmentPulseCount ?? 0) > 0 ||
            (e.processorOwnershipReport?.processorOwnedHoldSynthVoiceCreatedCount ?? 0) > 0
          ? "worklet-processor-owned-hold"
          : e.instrumentEngineReport?.lastSubmission?.sourceIntent === "hold-gesture-loop"
            ? "worklet-instrument-engine-submission"
            : e.bridgeDecision?.workletBridge
              ? e.bridgeDecision.legacyFallbackPreserved
                ? "gesture-loop-bridge-with-legacy-fallback"
                : "gesture-loop-bridge-worklet-only"
              : "legacy-or-direct-hold-reference"
    : "hold-special-path-disabled";
}
function Uxe(e) {
  const t = e.lastPulse?.lane ?? e.lastFrame?.lane ?? e.lastBridgeDecision?.lane ?? "none",
    n =
      e.lastPulse?.extendPolicy ??
      e.lastFrame?.extendPolicy ??
      e.lastBridgeDecision?.extendPolicy ??
      "none";
  return `${e.browserFamily} · ${e.phase} · ${e.inferredHoldPath} · lane ${t} · extend ${n}`;
}
function E8(/** @type {import('../ts/live/waveStarterVoice').HoldForensics} */ e) {
  const t = clockMs(),
    n =
      typeof navigator < "u" && typeof navigator.userAgent == "string"
        ? navigator.userAgent
        : "unknown",
    a = jxe(),
    o = gxe(),
    i = Mxe(),
    s = xu(),
    l = e.bridgeDecision ?? a?.lastDecision ?? null,
    c = Vxe(n),
    d = Qxe({
      phase: e.phase,
      specialPathAllowed: !0,
      bridgeDecision: l,
      instrumentEngineReport: o,
      processorOwnershipReport: i
    }),
    p = {
      version: 1,
      reportKind: "xensonar-wave-starter-hold-path-forensics",
      generatedAtIso: new Date().toISOString(),
      generatedAtMs: t,
      phase: e.phase,
      browserUserAgent: n,
      browserFamily: c,
      laneState: qxe(e.state, t),
      residentHold: __XenHoldResident.diagnostics(),
      holdComposite: __XenHoldCompositeIntegrity.snapshot(),
      lastFrame: e.frame ?? null,
      lastPulse: e.pulse ?? null,
      lastBridgeDecision: l,
      bridgeReport: a,
      instrumentEngineReport: o,
      processorOwnershipReport: i,
      pilotReport: s,
      inferredHoldPath: d,
      detail: ""
    };
  return ((p.detail = Uxe(p)), p);
}
function op(/** @type {import('../ts/live/waveStarterVoice').HoldForensics} */ e) {
  const t = E8(e);
  if (typeof window < "u") {
    const n = window;
    ((n[Gxe] = t),
      (n[Hxe] = () =>
        E8({
          state: e.state,
          phase: e.phase,
          frame: e.frame ?? null,
          pulse: e.pulse ?? null,
          bridgeDecision: e.bridgeDecision ?? null
        })));
  }
  return t;
}
const $q = (e) => Qp(e.target) || ng(e.target) || kSe(e.target),
  Kxe = (e, t) => $q(e) || !!t,
  XI = (e, t, n) =>
    t === "ArrowLeft"
      ? ((e.left = n), !0)
      : t === "ArrowRight"
        ? ((e.right = n), !0)
        : t === "ArrowUp"
          ? ((e.up = n), !0)
          : t === "ArrowDown"
            ? ((e.down = n), !0)
            : !1,
  $xe = ({
    event: e,
    key: t,
    ensureAudioReady: n,
    command: r,
    reportFailure: a,
    failureContext: o = {}
  }) => {
    (e.preventDefault(),
      n()
        .then(r)
        .catch((i) => a(i, { key: t, ...o })));
  },
  Yw = (/** @type {Xen.KeyInput} */ e) =>
    e.code !== "Backquote" &&
    (e.code === "Equal" || e.key === "`" || e.key === "´" || e.key === "'"),
  Xxe = (/** @type {Xen.KeyInput} */ e, t) =>
    Yw(e)
      ? (e.preventDefault(), t.setSustainHoldActive(!0), !0)
      : e.code === "Space"
        ? (e.preventDefault(), t.setKeyboardFoundationDetached(!0), !0)
        : e.code === "KeyB" && !e.ctrlKey && !e.metaKey
          ? (e.preventDefault(), t.setSwellHoldActive(!0), !0)
          : e.code === "AltLeft" && !e.ctrlKey && !e.metaKey
            ? (e.preventDefault(), t.setDampHoldActive(!0), !0)
            : e.code === "Backspace"
              ? (e.preventDefault(), t.setOctaveHoldActive(!0), !0)
              : !1,
  Yxe = (/** @type {Xen.KeyInput} */ e, t) => {
    if (Yw(e)) {
      const wasHeld = t.setSustainHoldActive(!1);
      t.releaseHeldScheduledTones?.(wasHeld === true ? { shorten: true } : undefined);
      return true;
    }
    return e.code === "Space"
      ? (t.setKeyboardFoundationDetached(!1), !0)
      : e.code === "KeyB"
        ? (t.setSwellHoldActive(!1), !0)
        : e.code === "AltLeft"
          ? (e.preventDefault(), t.setDampHoldActive(!1), !0)
          : e.code === "Backspace"
            ? (t.setOctaveHoldActive(!1), !0)
            : e.key === "Enter"
              ? (t.setEnterHoldActive?.(!1), !0)
              : !1;
  }; /* ROOM5-07: Thunder Mode is switchable per input: Enter / Wave Starter (thunderModeEnabled, as before) and Keyboard (thunderKeyboardEnabled; absent = follows thunderModeEnabled, so every saved state behaves as before). */
/* MOD-SYNTH-01: Thunder Mode & Hold-Pattern-Plan availability comes from __XenSynthRegistry (now enabled for Psy Lab via rhythmic gate-chopping, Desktop VST3/MPE, and custom synths). */
const __xenDirectSynthKeyCtx = { code: /** @type {string | null} */ (null), seq: 0, pointer: false };
const __xenPsyLabKeyCtx = __xenDirectSynthKeyCtx;
const __XEN_PSYLAB_GATE_MS = 600;
function __xenDirectSynthNote(keyboard, hz, sound, volume, /** @type {{ x: number; width: number; tOn: boolean; tMode: any; vOn: boolean; vMode: any } | null | undefined} */ shape, /** @type {(Xen.WaveAttackOptions & { isPreview?: boolean }) | null | undefined} */ opts) {
  const lane = keyboard ? "keyboard" : "wave";
  const isPreview = opts?.isPreview === true;
  const gv = shape && !isPreview ? iZ(shape.x, shape.vOn, shape.vMode) : 1;
  const macro =
    shape && !isPreview && typeof __XenPsyLab !== "undefined"
      ? __XenPsyLab.law(shape.tOn, shape.tMode, shape.x / Math.max(1, shape.width))
      : null;
  const tint = shape && !isPreview ? oZ(shape.x, shape.tOn, shape.tMode) : null;
  const slotGain = /** @type {number} */ (Number.isFinite(opts?.holdSlotGain) ? /** @type {any} */ (opts).holdSlotGain : 1);
  const touchGain = Number.isFinite(opts?.touchGain)
    ? /** @type {any} */ (opts).touchGain
    : keyboard && !isPreview
      ? __XenHwKeyboard.gainFor(opts?.holdKeyId || __xenDirectSynthKeyCtx.code || "")
      : 1;
  const rawVel = Math.max(0.03, Math.min(1.2, 0.8 * gv * slotGain * touchGain));
  const vel = Math.max(
    0.03,
    Math.min(
      1.2,
      rawVel * ((Number.isFinite(volume) ? volume : 0.3) / 0.3)
    )
  );
  const isHoldPulse =
    !isPreview && (opts?.isHoldPulse === true || Number.isFinite(opts?.holdIntervalMs));
  const isEnterCode =
    !keyboard &&
    !isPreview &&
    !__xenDirectSynthKeyCtx.pointer &&
    (__xenDirectSynthKeyCtx.code === "Enter" || __xenDirectSynthKeyCtx.code === "NumpadEnter");
  const keyId =
    opts?.holdKeyId ||
    (isPreview
      ? "prev"
      : keyboard
        ? __xenDirectSynthKeyCtx.code || "hz" + Math.round(hz * 100)
        : __xenDirectSynthKeyCtx.pointer && !isHoldPulse
          ? "mouse"
          : isEnterCode
            ? "Enter"
            : "w" + ++__xenDirectSynthKeyCtx.seq);
  const gateMs = Number.isFinite(opts?.gateMs)
    ? /** @type {any} */ (opts).gateMs
    : isPreview
      ? 520
      : isHoldPulse
        ? Math.max(40, Math.min((/** @type {any} */ (opts).holdIntervalMs || 240) * 0.72, 420))
        : undefined;
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(sound, lane)
  ) {
    return __XenSynthRegistry.trigger({
      lane,
      keyId,
      id: sound,
      hz,
      velocity: vel,
      rawVelocity: rawVel,
      macro,
      tint,
      pointer: !keyboard && !isPreview && !isHoldPulse && __xenDirectSynthKeyCtx.pointer,
      isPreview,
      isHoldPulse,
      holdIntervalMs: opts?.holdIntervalMs,
      gateMs,
      shape,
      opts
    });
  }
  if (keyboard) {
    const ok = __XenPsyLab.start("keyboard", keyId, sound, hz, vel, macro);
    if (ok) __XenPsyLab.glide("keyboard", keyId, hz, "wheel");
    return ok;
  }
  if (__xenDirectSynthKeyCtx.pointer) {
    const ok = __XenPsyLab.start("wave", "mouse", sound, hz, vel, macro);
    if (ok) {
      __XenPsyLab.glide("wave", "mouse", hz, "cursor");
      const end = (event) => {
        window.removeEventListener("mouseup", end, true);
        window.removeEventListener("blur", end);
        __XenPsyLab.stop("wave", "mouse", false, event.type === "mouseup");
      };
      window.addEventListener("mouseup", end, true);
      window.addEventListener("blur", end);
    }
    return ok;
  }
  const ok = __XenPsyLab.start("wave", keyId, sound, hz, vel, macro);
  if (ok) setTimeout(() => __XenPsyLab.stop("wave", keyId), __XEN_PSYLAB_GATE_MS);
  return ok;
}
function __xenThunderLane(/** @type {Xen.LiveParams} */ p, lane) {
  const snd = lane === "klaviatur" ? p?.keyboardHoldSoundPreset : p?.waveStarterHoldSoundPreset;
  if (typeof __XenSynthRegistry !== "undefined" && !__XenSynthRegistry.supportsHold(snd))
    return false;
  return lane === "klaviatur"
    ? (p?.thunderKeyboardEnabled ?? p?.thunderModeEnabled) !== false
    : p?.thunderModeEnabled !== false;
}
function Jxe(/** @type {Xen.Props<'nexusParamsRef' | 'nexusRefs'>} */ {
  resonanceInputActive: e,
  thunderModeEnabled: __thunderEnabled,
  audioCtx: t,
  audioCtxRef: n,
  activeScheduledTonesRef: r,
  longToneHoldRef: a,
  nexusParamsRef: o,
  nexusRefs: i,
  gridTempoBpm: s,
  waveSoundPreset: l,
  freqFromY: c,
  playWaveStartSound: d,
  recordAudioPressureAdaptiveAction: p
}) {
  const f = P.useRef(Bie());
  i.__f35640HoldState = f;
  const thunderOn = (lane) =>
    lane
      ? __xenThunderLane(o.current, lane)
      : __xenThunderLane(o.current, "wellenstart") || __xenThunderLane(o.current, "klaviatur");
  const b = P.useRef(/** @type {number | null} */ (null)),
    g = P.useRef(!1),
    y = P.useRef(() => {}),
    x = () => {
      !thunderOn() ||
        !g.current ||
        b.current !== null ||
        (C2({ state: f.current }) &&
          (b.current = requestAnimationFrame(() => {
            ((b.current = null), y.current());
          })));
    },
    A = () => {
      C2({ state: f.current }) ||
        (b.current !== null && cancelAnimationFrame(b.current), (b.current = null));
    },
    M = () =>
      Math.max(
        40,
        __XenLiveTempo.followKey(o.current.quantizeBpm) || s || 108
      ) /* LIVE-TEMPO-01: the hold keeps its tempo when a glide lands (the map moves it) */,
    v = () => M4(o.current.waveStarterHoldSegments, o.current.waveStarterHoldCustomSegments, 24),
    w = (g) =>
      g?.hpp
        ? g.hpp.slots
        : M4(o.current.keyboardHoldSegments, o.current.keyboardHoldCustomSegments, 24),
    R = (T, _ = 1) => {
      const G = typeof T == "number" ? T : Number(T);
      return Math.max(0.125, Math.min(16, Number.isFinite(G) ? G : _));
    },
    k = () => R(o.current.waveStarterHoldReferenceBars, 1),
    I = (g) => (g?.hpp ? g.hpp.bars : R(o.current.keyboardHoldReferenceBars, 1)),
    E = (T, g) => {
      if (g?.hpp) return g.hpp.steps;
      const _ = T === "klaviatur" ? w() : v();
      return l0(
        T === "klaviatur"
          ? o.current.keyboardHoldPatternSteps
          : o.current.waveStarterHoldPatternSteps,
        _
      );
    },
    H = (T, g) =>
      g?.hpp
        ? g.hpp.pitchState
        : __xenHoldPitchState(
            T === "klaviatur"
              ? o.current.keyboardHoldPitchCents
              : o.current.waveStarterHoldPitchCents
          ),
    V = (T, g) =>
      g?.hpp
        ? g.hpp.volumes
        : T === "klaviatur"
          ? o.current.keyboardHoldSlotVolumes
          : o.current.waveStarterHoldSlotVolumes,
    U = (T, g) =>
      g?.hpp
        ? g.hpp.micro
        : T === "klaviatur"
          ? o.current.keyboardHoldMicrotiming
          : o.current.waveStarterHoldMicrotiming,
    X = (T, g) => __xenHoldExpressive(V(T, g), U(T, g)) && !String(F(T)).startsWith("nodal:"),
    nativeX = (T, g) => __xenHoldExpressive(V(T, g), U(T, g)) && String(F(T)).startsWith("nodal:"),
    F = (T) => {
      const _ =
        T === "klaviatur"
          ? o.current.keyboardHoldSoundPreset
          : o.current.waveStarterHoldSoundPreset;
      return typeof _ == "string" && _ ? _ : l;
    },
    primeMutedNodal = (lane, key, gesture, hz) => {
      const ctx = n.current ?? t;
      if (
        !ctx ||
        !gesture ||
        gesture.hpm02Expressive ||
        gesture.sustainExtendActive ||
        !Number.isFinite(hz) ||
        !String(F(lane) || "").startsWith("nodal:")
      )
        return;
      d(hz, false, {
        legacy9061DirectGate: true,
        waveStarterPresetOverride: F(lane),
        waveStarterGestureLoopLane: lane,
        keyboardGestureSource: lane === "klaviatur" ? "keyboard-direct" : undefined,
        nodalHoldKeyId: key,
        nodalHoldGestureEpochMs: gesture.startedAtMs,
        nodalHoldIntervalMs: gesture.intervalMs,
        nodalHoldClock: {
          warp: __XenLiveTempo.clockWarp(ctx.sampleRate),
          startSec: ctx.currentTime + (gesture.startedAtMs - performance.now()) / 1000 + 0.008,
          intervalMs: gesture.intervalMs,
          pattern: E(lane, gesture),
          slotVolumes: __xenHoldVolumeVector(
            V(lane, gesture),
            lane === "klaviatur" ? w(gesture) : v()
          ),
          slotMicrotiming: __xenHoldMicroVector(
            U(lane, gesture),
            lane === "klaviatur" ? w(gesture) : v()
          ),
          ...(H(lane, gesture)
            ? { pitchRatios: H(lane, gesture).ratios, pitchSignature: H(lane, gesture).signature }
            : {})
        }
      });
    },
    /** Does this Enter press sound? Repeats of a held key go through the hold rhythm.
     * @type {(isRepeat: boolean, targetHz?: number) => boolean} */
    L = (T, _) => {
      if (!thunderOn("wellenstart")) return !T;
      const G = w4({
        state: f.current,
        lane: "wellenstart",
        keyId: "Enter",
        isRepeat: T,
        nowMs: performance.now(),
        bpm: M(),
        segmentsPerBar: v(),
        referenceBars: k(),
        targetHz: _,
        sustainExtendActive: a.current,
        activeSteps: E("wellenstart"),
        deferFirstPulse: __xenHoldMicroRatio(U("wellenstart"), 0) > 0,
        quantizedAttackAtMs: __xenThunderQ01AttackAtMs({
          enabled: o.current.thunderQuantizeGestureAttack === true,
          nowMs: performance.now(),
          ctx: n.current ?? t,
          bpm: M(),
          segmentsPerBar: v(),
          referenceBars: k()
        })
      });
      const gs = f.current.gestures.wellenstart.Enter;
      if (gs) {
        gs.hpm02Expressive = X("wellenstart");
        gs.hpm02NativeNodalDynamics = nativeX("wellenstart");
      }
      if (gs)
        __XenHoldResident.session(
          "wellenstart:Enter",
          gs,
          n.current ?? t,
          E("wellenstart"),
          F("wellenstart"),
          _ ?? c(i.current.cursorY),
          H("wellenstart"),
          o.current,
          V("wellenstart"),
          U("wellenstart")
        );
      if (!G.allowImmediateAudio && !T)
        primeMutedNodal("wellenstart", "Enter", gs, _ ?? c(i.current.cursorY));
      return (
        op({
          state: f.current,
          phase: G.allowImmediateAudio
            ? "initial-frame"
            : G.reason === "gesture-loop-owned-repeat"
              ? "repeat-absorbed"
              : "segment-idle",
          frame: G
        }),
        G.allowImmediateAudio || p("keyboard-input-hold-repeat-coalesced"),
        x(),
        G.allowImmediateAudio
      );
    },
    /** The same question for a key of the keyboard lane.
     * @type {(key: Xen.KeyInput, note?: { targetHz?: number }) => boolean} */
    B = (T, _) => {
      if (!thunderOn("klaviatur")) return !T.repeat;
      const hp = { hpp: __XenHoldPlanRuntime.forHz(o.current, _?.targetHz) };
      const G = w4({
        state: f.current,
        lane: "klaviatur",
        keyId: T.code || T.key,
        isRepeat: T.repeat,
        nowMs: performance.now(),
        bpm: M(),
        segmentsPerBar: w(hp),
        referenceBars: I(hp),
        targetHz: _?.targetHz,
        sustainExtendActive: a.current,
        activeSteps: E("klaviatur", hp),
        deferFirstPulse: __xenHoldMicroRatio(U("klaviatur", hp), 0) > 0,
        quantizedAttackAtMs: __xenThunderQ01AttackAtMs({
          enabled: o.current.thunderQuantizeGestureAttack === true,
          nowMs: performance.now(),
          ctx: n.current ?? t,
          bpm: M(),
          segmentsPerBar: w(hp),
          referenceBars: I(hp)
        })
      });
      const gs = f.current.gestures.klaviatur[T.code || T.key];
      if (gs) {
        gs.hpp = hp.hpp;
        gs.hpm02Expressive = X("klaviatur", gs);
        gs.hpm02NativeNodalDynamics = nativeX("klaviatur", gs);
      }
      if (gs)
        __XenHoldResident.session(
          "klaviatur:" + (T.code || T.key),
          gs,
          n.current ?? t,
          E("klaviatur", gs),
          F("klaviatur"),
          _?.targetHz ?? c(i.current.cursorY),
          H("klaviatur", gs),
          o.current,
          V("klaviatur", gs),
          U("klaviatur", gs)
        );
      if (!G.allowImmediateAudio && !T.repeat)
        primeMutedNodal("klaviatur", T.code || T.key, gs, _?.targetHz ?? c(i.current.cursorY));
      return (
        op({
          state: f.current,
          phase: G.allowImmediateAudio
            ? "initial-frame"
            : G.reason === "gesture-loop-owned-repeat"
              ? "repeat-absorbed"
              : "segment-idle",
          frame: G
        }),
        G.allowImmediateAudio || p("keyboard-input-hold-repeat-coalesced"),
        x(),
        G.allowImmediateAudio
      );
    },
    O = (/** @type {Xen.KeyInput} */ T) => {
      {
        if (T.key === "Enter") {
          const wasActive = !!f.current.gestures.wellenstart.Enter?.active;
          (__XenHoldResident.stopKey("wellenstart:Enter"),
            k1({ state: f.current, lane: "wellenstart", keyId: "Enter" }),
            wasActive &&
              typeof __XenSynthRegistry !== "undefined" &&
              __XenSynthRegistry.stop("wave", "Enter"),
            __XenAvalanche.release("wellenstart:Enter"),
            __XenAvalanche.sync(),
            op({ state: f.current, phase: "release" }),
            A());
          return;
        }
        (__XenHoldResident.stopKey("klaviatur:" + (T.code || T.key)),
          k1({ state: f.current, lane: "klaviatur", keyId: T.code || T.key }),
          __XenAvalanche.release("klaviatur:" + (T.code || T.key)),
          __XenAvalanche.sync(),
          op({ state: f.current, phase: "release" }),
          A());
      }
    };
  P.useEffect(() => {
    const stop = () => {
      __XenAvalanche.cancel();
      __XenHoldResident.clear();
      k1({ state: f.current });
      A();
    };
    const hidden = () => {
      if (document.hidden) stop();
    };
    const escape = (event) => {
      if (event.key === "Escape") stop();
    };
    window.addEventListener("blur", stop);
    window.addEventListener("keydown", escape);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.removeEventListener("blur", stop);
      window.removeEventListener("keydown", escape);
      document.removeEventListener("visibilitychange", hidden);
      stop();
    };
  }, []);
  return (
    P.useEffect(() => {
      if (!e || __thunderEnabled === false) {
        __XenAvalanche.cancel();
        ((g.current = !1),
          b.current !== null && cancelAnimationFrame(b.current),
          (b.current = null),
          __XenHoldResident.clear(),
          k1({ state: f.current }),
          op({ state: f.current, phase: "cleanup" }));
        return;
      }
      return (
        (g.current = !0),
        (y.current = () => {
          __XenAvalanche.sync();
          if (!g.current) return;
          if (!C2({ state: f.current })) {
            __XenHoldResident.clear();
            b.current = null;
            return;
          }
            for (const lane of ["wellenstart", "klaviatur"])
              for (const gesture of Object.values(f.current.gestures[lane])) {
                if (gesture.active && o.current.thunderTiming !== "loose") {
                  gesture.hpm02Expressive = X(lane, gesture);
                  gesture.hpm02NativeNodalDynamics = nativeX(lane, gesture);
                  __XenHoldResident.session(
                    lane + ":" + gesture.keyId,
                    gesture,
                    n.current ?? t,
                    E(lane, gesture),
                    F(lane),
                    gesture.targetHz ?? c(i.current.cursorY),
                    H(lane, gesture),
                    o.current,
                    V(lane, gesture),
                    U(lane, gesture)
                  );
                }
              }
          const _ = Nie({
                state: f.current,
                nowMs: performance.now(),
                bpm: M(),
                segmentsByLane: { wellenstart: v(), klaviatur: w() },
                referenceBarsByLane: { wellenstart: k(), klaviatur: I() },
                maxPulses: 6,
                sustainExtendActive: a.current,
                activeStepsByLane: { wellenstart: E("wellenstart"), klaviatur: E("klaviatur") },
                sampleAudioCtx: n.current ?? t,
                sampleLanes: {
                  wellenstart:
                    String(F("wellenstart")).startsWith("sample:") &&
                    (__XenLiveSampleProfiles.active("waveStarter")?.pitchMode !== "granular" ||
                      __XenGranularClock06.available()),
                  klaviatur:
                    String(F("klaviatur")).startsWith("sample:") &&
                    (__XenLiveSampleProfiles.active("keyboard")?.pitchMode !== "granular" ||
                      __XenGranularClock06.available())
                },
                sampleLookaheadMs: 550,
                microByLane: { wellenstart: U("wellenstart"), klaviatur: U("klaviatur") },
                volumesByLane: { wellenstart: V("wellenstart"), klaviatur: V("klaviatur") },
                expressiveByLane: { wellenstart: X("wellenstart"), klaviatur: X("klaviatur") },
                sampleSignatures: {
                  wellenstart: [
                    F("wellenstart"),
                    M(),
                    v(),
                    k(),
                    E("wellenstart").join(""),
                    H("wellenstart")?.signature,
                    __xenHoldVolumeVector(V("wellenstart"), v()).join(","),
                    __xenHoldMicroVector(U("wellenstart"), v()).join(",")
                  ].join("|"),
                  klaviatur: [
                    F("klaviatur"),
                    M(),
                    w(),
                    I(),
                    E("klaviatur").join(""),
                    H("klaviatur")?.signature,
                    __xenHoldVolumeVector(V("klaviatur"), w()).join(","),
                    __xenHoldMicroVector(U("klaviatur"), w()).join(",")
                  ].join("|")
                }
              });
          for (const G of _) {
            const original = f.current.gestures[G.lane]?.[G.keyId],
              epoch = original?.startedAtMs;
            const deliver = () => {
              if (
                !original?.active ||
                f.current.gestures[G.lane]?.[G.keyId] !== original ||
                original.startedAtMs !== epoch ||
                (G.expressive && !X(G.lane, original))
              )
                return;
              const j = G.targetHz ?? c(i.current.cursorY);
              /* THUNDER-ONE: Thunder timing "Loose" = the old mechanism, kept on purpose as a playable feature bug: every pulse is started by the main thread, no audio-clock hold (not for Nodal, not for C11 synths) */
              const gesture = f.current.gestures[G.lane][G.keyId],
                ctx = n.current ?? t,
                loose = o.current.thunderTiming === "loose";
              if (gesture) {
                gesture.hpm02Expressive = X(G.lane, gesture);
                gesture.hpm02NativeNodalDynamics = nativeX(G.lane, gesture);
              }
              const hs =
                gesture && !loose
                  ? __XenHoldResident.session(
                      G.lane + ":" + G.keyId,
                      gesture,
                      ctx,
                      E(G.lane, gesture),
                      F(G.lane),
                      j,
                      H(G.lane, gesture),
                      o.current,
                      V(G.lane, gesture),
                      U(G.lane, gesture)
                    )
                  : null;
              /* HOLD-PLAYHEAD: which slot of the figure plays now (the panel gives that card a golden border) */ {
                const __st = E(G.lane, gesture),
                  __n = Math.max(1, __st.length | 0),
                  __ph = __XenHoldPlayhead;
                __ph.lane = G.lane;
                __ph.slots = __n;
                __ph.slot = ((G.pulseIndex % __n) + __n) % __n;
                __ph.plan = !!gesture?.hpp;
                __ph.gap = Math.max(250, G.intervalMs * 2.5);
                __ph.at = performance.now();
                __ph.serial++;
                __ph.notify?.();
              }
              if (hs) {
                hs.mainIndex = Math.max(hs.mainIndex ?? 0, G.pulseIndex + 1);
                if (hs.armed && G.pulseIndex >= /** @type {number} */ (hs.handoffIndex)) return;
              }
              if (Number.isFinite(j)) {
                const isNodalClock =
                  gesture &&
                  !loose &&
                  !gesture.hpm02Expressive &&
                  !gesture.sustainExtendActive &&
                  String(F(G.lane)).startsWith("nodal:");
                const pitch = isNodalClock
                  ? j
                  : __xenHoldPitchStateHz(j, H(G.lane, gesture), G.pulseIndex);
                const N = Oxe({
                  pulse: G,
                  pressureBias: O0(Gd(750)).pressureBias,
                  activeScheduledToneCount: r.current.length,
                  audioReadyForPreview: !!n.current || !!t
                });
                const sampleCtx = n.current ?? t,
                  sampleAt = G.sampleClock04
                    ? sampleCtx.currentTime + (/** @type {number} */ (G.dueAtMs) - performance.now()) / 1000
                    : null;
                const sampleToken = G.sampleClock04
                  ? __XenSampleClock04.reserve(
                      sampleCtx,
                      G.lane,
                      G.keyId,
                      gesture.startedAtMs,
                      sampleAt
                    )
                  : null;
                (_xe(N),
                  op({ state: f.current, phase: "segment-pulse", pulse: G, bridgeDecision: N }),
                  d(pitch, !1, {
                    ...N.options,
                    isHoldPulse: !0,
                    holdIntervalMs: G.intervalMs,
                    holdKeyId: G.keyId,
                    holdPulseIndex: G.pulseIndex,
                    holdSlotGain: G.slotGain ?? __xenHoldSlotGain(V(G.lane, gesture), G.pulseIndex),
                    touchGain: __XenHwKeyboard.gainFor(
                      G.keyId
                    ) /* HWKB-02: every pulse of a held hardware key keeps the touch of its key-down */,
                    touchBright: __XenHwKeyboard.brightFor?.(G.keyId) ?? 1,
                    ...(sampleToken
                      ? {
                          sampleClock04Token: sampleToken,
                          sampleClock04AtSec: sampleAt,
                          legacy9061DirectGate: true
                        }
                      : {}),
                    ...(G.lane === "klaviatur" ? { keyboardExactPitchHz: pitch } : {}),
                    nodalHoldKeyId: G.expressive || loose ? undefined : G.keyId,
                    nodalExpressiveHoldOneShot:
                      (G.expressive || loose) && String(F(G.lane)).startsWith("nodal:"),
                    nodalHoldIntervalMs: G.expressive || loose ? undefined : G.intervalMs,
                    nodalHoldStartAtMs: gesture?.startedAtMs + G.pulseIndex * G.intervalMs,
                    nodalHoldGestureEpochMs: gesture?.startedAtMs,
                    nodalHoldClock:
                      gesture && !loose && !gesture.hpm02Expressive && !gesture.sustainExtendActive
                        ? {
                            warp: __XenLiveTempo.clockWarp(ctx.sampleRate),
                            startSec: hs
                              ? hs.startFrame / ctx.sampleRate + 0.008
                              : ctx.currentTime +
                                (gesture.startedAtMs - performance.now()) / 1000 +
                                0.008,
                            intervalMs: G.intervalMs,
                            pattern: E(G.lane, gesture),
                            slotVolumes: __xenHoldVolumeVector(
                              V(G.lane, gesture),
                              G.lane === "klaviatur" ? w(gesture) : v()
                            ),
                            slotMicrotiming: __xenHoldMicroVector(
                              U(G.lane, gesture),
                              G.lane === "klaviatur" ? w(gesture) : v()
                            ),
                            ...(H(G.lane, gesture)
                              ? {
                                  pitchRatios: H(G.lane, gesture).ratios,
                                  pitchSignature: H(G.lane, gesture).signature
                                }
                              : {})
                          }
                        : null,
                    holdSession: hs,
                    holdTimbreLane: G.lane,
                    waveStarterPresetOverride: F(G.lane),
                    ...(G.lane === "klaviatur"
                      ? {
                          entrophonWaveActive:
                            F(G.lane) === "entrophon" ||
                            (typeof F(G.lane) === "string" && F(G.lane).startsWith("entrophon:"))
                        }
                      : {})
                  }));
              }
            };
            if (G.expressive && !G.sampleClock04) {
              const wait = /** @type {number} */ (G.dueAtMs) - performance.now();
              if (wait > 6) setTimeout(deliver, Math.max(0, wait - 2));
              else deliver();
            } else deliver();
          }
          x();
        }),
        () => {
          __XenAvalanche.cancel();
          ((g.current = !1),
            b.current !== null && cancelAnimationFrame(b.current),
            (b.current = null),
            (y.current = () => {}),
            __XenHoldResident.clear(),
            k1({ state: f.current }),
            op({ state: f.current, phase: "cleanup" }));
        }
      );
    }, [e, t, __thunderEnabled]),
    {
      shouldEmitWellenstartHoldAudio: L,
      shouldEmitKeyboardHoldWavePreview: B,
      releaseWaveStarterHoldGestureForKey: O,
      resolveKeyboardWaveStarterSoundPreset: () => F("klaviatur"),
      resolveNodalInitialHoldIdentity: (lane, key) => {
        if (!thunderOn(lane)) return {};
        const gesture = f.current.gestures[lane]?.[key];
        if (gesture?.hpm02Expressive || o.current.thunderTiming === "loose")
          return { nodalExpressiveHoldOneShot: String(F(lane)).startsWith("nodal:") };
        const g = gesture;
        return gesture?.active && Number.isFinite(gesture.startedAtMs)
          ? {
              nodalHoldKeyId: key,
              nodalHoldGestureEpochMs: gesture.startedAtMs,
              nodalHoldIntervalMs: gesture.intervalMs,
              nodalHoldStartAtMs: gesture.startedAtMs,
              nodalHoldClock: !gesture.sustainExtendActive
                ? {
                    warp: __XenLiveTempo.clockWarp((n.current ?? t).sampleRate),
                    startSec:
                      (n.current ?? t).currentTime +
                      (gesture.startedAtMs - performance.now()) / 1000 +
                      0.008,
                    intervalMs: gesture.intervalMs,
                    pattern: E(lane, g),
                    slotVolumes: __xenHoldVolumeVector(
                      V(lane, g),
                      lane === "klaviatur" ? w(g) : v()
                    ),
                    slotMicrotiming: __xenHoldMicroVector(
                      U(lane, g),
                      lane === "klaviatur" ? w(g) : v()
                    ),
                    ...(H(lane, g)
                      ? { pitchRatios: H(lane, g).ratios, pitchSignature: H(lane, g).signature }
                      : {})
                  }
                : null
            }
          : {};
      }
    }
  );
}
/** @type {WeakMap<BaseAudioContext, import('../ts/live/scheduledTone').EntrophonWaveStarts>} */
const F8 = new WeakMap();
function Zxe(e) {
  let t = F8.get(e);
  return (
    t || ((t = { activeEntrophonWaveVoiceCost: 0, recentEntrophonWaveStarts: [] }), F8.set(e, t)),
    t
  );
}
const eMe = 22,
  tMe = 18,
  nMe = 4,
  Xq = 58,
  Yq = 22;
function Zq(/** @type {import('../ts/live/scheduledTone').EntrophonWaveStarts} */ e, t) {
  const n = e.recentEntrophonWaveStarts,
    r = t - Xq;
  let a = 0;
  for (; a < n.length && n[a].atMs < r;) a++;
  a && n.splice(0, a);
}
function aMe(/** @type {import('../ts/live/scheduledTone').EntrophonWaveStarts} */ e, t, n) {
  const r = t - n;
  return e.recentEntrophonWaveStarts.reduce((a, o) => (o.atMs >= r ? a + o.cost : a), 0);
}
function e9(/** @type {import('../ts/live/scheduledTone').EntrophonWaveStarts} */ e, t, n) {
  const r = t - n;
  return e.recentEntrophonWaveStarts.reduce((a, o) => (o.atMs >= r ? a + 1 : a), 0);
}
function oMe(/** @type {import('../ts/live/scheduledTone').EntrophonWaveStarts} */ e, t) {
  Zq(e, t);
  const n = e.activeEntrophonWaveVoiceCost / eMe,
    r = aMe(e, t, Xq) / tMe,
    a = e9(e, t, Yq) / nMe;
  return clampNumLo(Math.max(n, r, a), 0, 1.75);
}
function iMe(/** @type {{ state: import('../ts/live/scheduledTone').EntrophonWaveStarts; cost: number; nowMs?: number }} */ e) {
  const t = e.nowMs ?? clockMs();
  (Zq(e.state, t), e.state.recentEntrophonWaveStarts.push({ atMs: t, cost: Math.max(0, e.cost) }));
}
function sMe(/** @type {{ state: import('../ts/live/scheduledTone').EntrophonWaveStarts; pressure: number; prominence: number; offsetSec: number; nowMs: number }} */ e) {
  const t = e9(e.state, e.nowMs, Yq);
  return (
    (e.pressure >= 1.08 && e.prominence < 0.92) ||
    (e.pressure >= 0.82 && e.prominence < 0.62) ||
    (t >= 2 && e.offsetSec > 0.002 && e.prominence < 0.78) ||
    (t >= 4 && e.offsetSec > 0 && e.prominence < 0.96)
  );
}
function lMe(e) {
  return e >= 0.82 ? 0.46 : e >= 0.58 ? 0.58 : e >= 0.36 ? 0.72 : e >= 0.18 ? 0.86 : 1;
}
function cMe(/** @type {import('../ts/live/scheduledTone').EntrophonSound} */ e, t) {
  const n =
      t >= 0.5
        ? 1
        : t >= 0.32
          ? 2
          : t >= 0.18
            ? Math.min(3, e.oscillatorFreqs.length)
            : e.oscillatorFreqs.length,
    r = t >= 0.22 ? 0 : t >= 0.1 ? 1 : e.colorFreqs.length,
    a = t >= 0.2 ? 0 : t >= 0.12 ? 0.25 : t >= 0.06 ? 0.62 : 1;
  return {
    baseFreqs:
      n >= e.oscillatorFreqs.length
        ? e.oscillatorFreqs
        : n === 1
          ? [e.tunedFreq]
          : Array.from({ length: n }, (o, i) => {
              const s = e.oscillatorFreqs[0],
                l = e.oscillatorFreqs[e.oscillatorFreqs.length - 1];
              return s * Math.pow(l / s, i / (n - 1));
            }),
    colorFreqs: e.colorFreqs.slice(0, Math.max(0, r)),
    delayScale: a,
    pressure: t
  };
}
function uMe(e) {
  return e.oscillatorCount + (e.delayActive ? 1.35 : 0);
}
const dMe = 1,
  mMe = 1,
  Jw = 64,
  yM = Jw * 4,
  SM = 8,
  $s = {
    META: 0,
    TOKEN: 1,
    EPOCH: 2,
    FRAME_LO: 3,
    FRAME_HI: 4,
    TONE_COUNT: 5,
    EVENT_ID: 6,
    TONES: 8
  },
  pMe = 7,
  ip = {
    FREQ_HZ: 0,
    GAIN: 1,
    CUTOFF_HZ: 2,
    RESONANCE: 3,
    DELAY_FRAMES: 4,
    DURATION_FRAMES: 5,
    WAVEFORM: 6
  };
function hMe(e = 0) {
  return ((mMe & 255) | ((dMe & 255) << 8) | ((e & 65535) << 16)) >>> 0;
}
function fMe(e) {
  const t = typeof e == "bigint" ? e : BigInt(Math.trunc(e));
  if (t < 0n || t > 0xffffffffffffffffn) throw new RangeError("u64 out of range");
  return [Number(t & 0xffffffffn) >>> 0, Number((t >> 32n) & 0xffffffffn) >>> 0];
}
class t9 {
  buffer = new ArrayBuffer(yM);
  u32 = new Uint32Array(this.buffer);
  f32 = new Float32Array(this.buffer);
  beginRecord(t, n, r, a, o = t) {
    if (!Number.isInteger(a) || a < 1 || a > SM)
      throw new RangeError(`tone count must be 1..${SM}`);
    let i, s;
    if (typeof r == "bigint") {
      if (r < 0n || r > 0xffffffffffffffffn) throw new RangeError("u64 out of range");
      ((i = Number(r & 0xffffffffn) >>> 0), (s = Number((r >> 32n) & 0xffffffffn) >>> 0));
    } else {
      const c = Math.trunc(r);
      if (!Number.isFinite(c) || c < 0 || c > Number(0xffffffffffffffffn))
        throw new RangeError("u64 out of range");
      ((i = c >>> 0), (s = Math.floor(c / 4294967296) >>> 0));
    }
    const l = this.u32;
    (l.fill(0),
      (l[$s.META] = hMe()),
      (l[$s.TOKEN] = t >>> 0),
      (l[$s.EPOCH] = n >>> 0),
      (l[$s.FRAME_LO] = i),
      (l[$s.FRAME_HI] = s),
      (l[$s.TONE_COUNT] = a >>> 0),
      (l[$s.EVENT_ID] = o >>> 0));
  }
  writeTone(t, n, r, a, o, i, s, l) {
    const c = this.u32[$s.TONE_COUNT] >>> 0;
    if (!Number.isInteger(t) || t < 0 || t >= c) throw new RangeError("tone index");
    const d = $s.TONES + t * pMe,
      p = this.u32,
      f = this.f32;
    ((f[d + ip.FREQ_HZ] = n),
      (f[d + ip.GAIN] = r),
      (f[d + ip.CUTOFF_HZ] = a),
      (f[d + ip.RESONANCE] = o),
      (p[d + ip.DELAY_FRAMES] = i >>> 0),
      (p[d + ip.DURATION_FRAMES] = s >>> 0),
      (p[d + ip.WAVEFORM] = l >>> 0));
  }
  finishRecord() {
    return this.u32;
  }
  encode(t) {
    this.beginRecord(t.token, t.epoch, t.frame, t.tones.length, t.eventId ?? t.token);
    for (let n = 0; n < t.tones.length; n++) {
      const r = t.tones[n];
      this.writeTone(
        n,
        r.frequencyHz,
        r.gain,
        r.cutoffHz,
        r.resonance,
        r.delayFrames,
        r.durationFrames,
        r.waveform
      );
    }
    return this.finishRecord();
  }
}
const gMe = 1,
  bMe = 2,
  yMe = yM,
  SMe = 6,
  vMe = 3,
  tk = 6,
  AMe = 16384,
  gn = {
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
    EVENT_ID: 45
  };
function vi(e, t) {
  if (!Number.isInteger(e) || e < 0 || e > 4294967295) throw new RangeError(t);
  return e >>> 0;
}
function sp(e, t) {
  if (!Number.isFinite(e)) throw new RangeError(t);
  return e;
}
function Vs(e, t) {
  if (!Number.isFinite(e) || e <= 0) throw new RangeError(t);
  return e;
}
class xMe {
  buffer = new ArrayBuffer(yMe);
  u32 = new Uint32Array(this.buffer);
  f32 = new Float32Array(this.buffer);
  encode(/** @type {import('../ts/live/scheduledTone').EntrophonRecord} */ t) {
    if (t.baseFreqs.length < 1 || t.baseFreqs.length > SMe) throw new RangeError("baseFreqs");
    if (t.colorFreqs.length > vMe || t.colorGains.length < t.colorFreqs.length)
      throw new RangeError("colorFreqs");
    if (!Number.isInteger(t.waveform) || t.waveform < 0 || t.waveform > 3)
      throw new RangeError("waveform");
    if (!Number.isInteger(t.filterType) || t.filterType < 0 || t.filterType > 3)
      throw new RangeError("filterType");
    const n = vi(t.auxRouteMask, "auxRouteMask");
    if (n & -64) throw new RangeError("auxRouteMask");
    if (t.delayFrames < 0 || t.delayFrames >= AMe) throw new RangeError("delayFrames");
    (this.u32.fill(0),
      (this.u32[gn.META] = ((bMe & 255) | ((gMe & 255) << 8)) >>> 0),
      (this.u32[gn.TOKEN] = vi(t.token, "token")),
      (this.u32[gn.EPOCH] = vi(t.epoch, "epoch")));
    const [r, a] = fMe(t.frame);
    ((this.u32[gn.FRAME_LO] = r),
      (this.u32[gn.FRAME_HI] = a),
      (this.u32[gn.BASE_COUNT] = t.baseFreqs.length),
      (this.u32[gn.COLOR_COUNT] = t.colorFreqs.length),
      (this.u32[gn.FLAGS] =
        ((t.waveform & 255) | ((t.filterType & 255) << 8) | (t.held ? 65536 : 0)) >>> 0));
    for (let o = 0; o < t.baseFreqs.length; o++)
      this.f32[gn.BASE_FREQS + o] = Vs(t.baseFreqs[o], `baseFreqs[${o}]`);
    for (let o = 0; o < t.colorFreqs.length; o++)
      ((this.f32[gn.COLOR_FREQS + o] = Vs(t.colorFreqs[o], `colorFreqs[${o}]`)),
        (this.f32[gn.COLOR_GAINS + o] = sp(t.colorGains[o], `colorGains[${o}]`)));
    return (
      (this.f32[gn.PEAK_GAIN] = Vs(t.peakGain, "peakGain")),
      (this.f32[gn.SUSTAIN_GAIN] = sp(t.sustainGain, "sustainGain")),
      (this.u32[gn.ATTACK_FRAMES] = vi(t.attackFrames, "attackFrames")),
      (this.u32[gn.DECAY_FRAMES] = vi(t.decayFrames, "decayFrames")),
      (this.u32[gn.RELEASE_START_FRAMES] = vi(t.releaseStartFrames, "releaseStartFrames")),
      (this.u32[gn.RELEASE_FRAMES] = vi(t.releaseFrames, "releaseFrames")),
      (this.u32[gn.STOP_AFTER_FRAMES] = vi(t.stopAfterFrames, "stopAfterFrames")),
      (this.f32[gn.PITCH_BEND_MUL] = Vs(t.pitchBendMul, "pitchBendMul")),
      (this.u32[gn.PITCH_BEND_FRAMES] = vi(t.pitchBendFrames, "pitchBendFrames")),
      (this.f32[gn.FILTER_START_HZ] = Vs(t.filterStartHz, "filterStartHz")),
      (this.f32[gn.FILTER_PEAK_HZ] = Vs(t.filterPeakHz, "filterPeakHz")),
      (this.f32[gn.FILTER_END_HZ] = Vs(t.filterEndHz, "filterEndHz")),
      (this.u32[gn.FILTER_ATTACK_FRAMES] = vi(t.filterAttackFrames, "filterAttackFrames")),
      (this.u32[gn.FILTER_DECAY_FRAMES] = vi(t.filterDecayFrames, "filterDecayFrames")),
      (this.f32[gn.FILTER_Q] = Vs(t.filterQ, "filterQ")),
      (this.f32[gn.PRE_DRIVE_GAIN] = sp(t.preDriveGain, "preDriveGain")),
      (this.f32[gn.DRIVE_AMOUNT] = sp(t.driveAmount, "driveAmount")),
      (this.f32[gn.BODY_FREQ_HZ] = Vs(t.bodyFreqHz, "bodyFreqHz")),
      (this.f32[gn.BODY_Q] = Vs(t.bodyQ, "bodyQ")),
      (this.f32[gn.BODY_GAIN] = sp(t.bodyGain, "bodyGain")),
      (this.u32[gn.DELAY_FRAMES] = vi(t.delayFrames, "delayFrames")),
      (this.f32[gn.DELAY_WET_GAIN] = sp(t.delayWetGain, "delayWetGain")),
      (this.f32[gn.DELAY_FEEDBACK] = sp(t.delayFeedback, "delayFeedback")),
      (this.f32[gn.NORMALIZATION_GAIN] = Vs(t.normalizationGain, "normalizationGain")),
      (this.u32[gn.AUX_ROUTE_MASK] = n),
      (this.u32[gn.EVENT_ID] = vi(t.eventId ?? 0, "eventId")),
      this.u32
    );
  }
}
function MMe(e) {
  const t = typeof SharedArrayBuffer < "u",
    n = globalThis.crossOriginIsolated === !0,
    r = !!(
      e?.__xenNative ||
      (globalThis.__xenNativeAudioShim &&
        e instanceof globalThis.__xenNativeAudioShim.NativeAudioContext)
    );
  return {
    audioWorklet: !!e.audioWorklet && typeof AudioWorkletNode < "u",
    webAssembly: typeof WebAssembly < "u",
    sharedArrayBuffer: t,
    crossOriginIsolated: n,
    sabFastPath: t && n && !r
  };
}
class wMe {
  constructor(/** @type {MessagePort} */ t, n = 32) {
    if (((this.port = t), !Number.isInteger(n) || n < 1)) throw new RangeError("capacity");
    ((this.capacityRecords = n), (this.lowWaterAvailable = n));
    for (let r = 0; r < n; r++) this.free.push(new ArrayBuffer(yM));
  }
  kind = "message-port-pool";
  free = [];
  live = !0;
  capacityRecords;
  lowWaterAvailable;
  reclaim(t) {
    !this.live || t.byteLength !== yM || this.free.push(t);
  }
  trySend(t) {
    if (!this.live || t.length !== Jw) return !1;
    const n = this.free.pop();
    return n
      ? ((this.lowWaterAvailable = Math.min(this.lowWaterAvailable, this.free.length)),
        new Uint32Array(n).set(t),
        this.port.postMessage({ type: "HOT_TONE_PLAN", buffer: n }, [n]),
        !0)
      : !1;
  }
  get availableBuffers() {
    return this.free.length;
  }
  get availableRecords() {
    return this.live ? this.free.length : 0;
  }
  get peakInFlightRecords() {
    return this.capacityRecords - this.lowWaterAvailable;
  }
  destroy() {
    ((this.live = !1), (this.free.length = 0));
  }
}
class n9 {
  static getStorageForCapacity(t, /** @type {Uint32ArrayConstructor} */ n) {
    if (!n.BYTES_PER_ELEMENT) throw TypeError("Pass in an ArrayBuffer subclass");
    const r = 8 + (t + 1) * n.BYTES_PER_ELEMENT;
    return new SharedArrayBuffer(r);
  }
  _type;
  _capacity;
  buf;
  write_ptr;
  read_ptr;
  storage;
  constructor(/** @type {SharedArrayBuffer} */ t, /** @type {Uint32ArrayConstructor} */ n) {
    if (n.BYTES_PER_ELEMENT === void 0)
      throw TypeError("Pass a concrete typed array class as second argument");
    ((this._type = n),
      (this._capacity = (t.byteLength - 8) / n.BYTES_PER_ELEMENT),
      (this.buf = t),
      (this.write_ptr = new Uint32Array(this.buf, 0, 1)),
      (this.read_ptr = new Uint32Array(this.buf, 4, 1)),
      (this.storage = new n(this.buf, 8, this._capacity)));
  }
  type() {
    return this._type.name;
  }
  push(t, n, r = 0) {
    const a = Atomics.load(this.read_ptr, 0),
      o = Atomics.load(this.write_ptr, 0);
    if ((o + 1) % this._storage_capacity() === a) return 0;
    const i = n !== void 0 ? n : t.length,
      s = Math.min(this._available_write(a, o), i),
      l = Math.min(this._storage_capacity() - o, s),
      c = s - l;
    return (
      this._copy(t, r, this.storage, o, l),
      this._copy(t, r + l, this.storage, 0, c),
      Atomics.store(this.write_ptr, 0, (o + s) % this._storage_capacity()),
      s
    );
  }
  writeCallback(t, n) {
    const r = Atomics.load(this.read_ptr, 0),
      a = Atomics.load(this.write_ptr, 0);
    if ((a + 1) % this._storage_capacity() === r) return 0;
    const o = Math.min(this._available_write(r, a), t),
      i = Math.min(this._storage_capacity() - a, o),
      s = o - i,
      l = new this._type(this.storage.buffer, 8 + a * this.storage.BYTES_PER_ELEMENT, i),
      c = new this._type(this.storage.buffer, 8, s),
      d = n(l, c) || o;
    return (Atomics.store(this.write_ptr, 0, (a + d) % this._storage_capacity()), d);
  }
  writeCallbackWithOffset(t, n) {
    const r = Atomics.load(this.read_ptr, 0),
      a = Atomics.load(this.write_ptr, 0);
    if ((a + 1) % this._storage_capacity() === r) return 0;
    const o = Math.min(this._available_write(r, a), t),
      i = Math.min(this._storage_capacity() - a, o),
      s = o - i,
      l = n(this.storage, a, i, 0, s) || o;
    return (Atomics.store(this.write_ptr, 0, (a + l) % this._storage_capacity()), l);
  }
  pop(t, n, r = 0) {
    const a = Atomics.load(this.read_ptr, 0),
      o = Atomics.load(this.write_ptr, 0);
    if (o === a) return 0;
    const i = n !== void 0 ? n : t.length,
      s = Math.min(this._available_read(a, o), i),
      l = Math.min(this._storage_capacity() - a, s),
      c = s - l;
    return (
      this._copy(this.storage, a, t, r, l),
      this._copy(this.storage, 0, t, r + l, c),
      Atomics.store(this.read_ptr, 0, (a + s) % this._storage_capacity()),
      s
    );
  }
  empty() {
    const t = Atomics.load(this.read_ptr, 0);
    return Atomics.load(this.write_ptr, 0) === t;
  }
  full() {
    const t = Atomics.load(this.read_ptr, 0);
    return (Atomics.load(this.write_ptr, 0) + 1) % this._storage_capacity() === t;
  }
  capacity() {
    return this._capacity - 1;
  }
  availableRead() {
    const t = Atomics.load(this.read_ptr, 0),
      n = Atomics.load(this.write_ptr, 0);
    return this._available_read(t, n);
  }
  available_read() {
    return this.availableRead();
  }
  availableWrite() {
    const t = Atomics.load(this.read_ptr, 0),
      n = Atomics.load(this.write_ptr, 0);
    return this._available_write(t, n);
  }
  available_write() {
    return this.availableWrite();
  }
  _available_read(t, n) {
    return (n + this._storage_capacity() - t) % this._storage_capacity();
  }
  _available_write(t, n) {
    return this.capacity() - this._available_read(t, n);
  }
  _storage_capacity() {
    return this._capacity;
  }
  _copy(t, n, /** @type {Uint32Array} */ r, a, o) {
    if (!o) return;
    if (n === 0 && a + t.length <= this._storage_capacity() && t.length === o) {
      r.set(t, a);
      return;
    }
    let i = 0;
    const s = 16;
    for (; i <= o - s; i += s)
      ((r[a + i] = t[n + i]),
        (r[a + i + 1] = t[n + i + 1]),
        (r[a + i + 2] = t[n + i + 2]),
        (r[a + i + 3] = t[n + i + 3]),
        (r[a + i + 4] = t[n + i + 4]),
        (r[a + i + 5] = t[n + i + 5]),
        (r[a + i + 6] = t[n + i + 6]),
        (r[a + i + 7] = t[n + i + 7]),
        (r[a + i + 8] = t[n + i + 8]),
        (r[a + i + 9] = t[n + i + 9]),
        (r[a + i + 10] = t[n + i + 10]),
        (r[a + i + 11] = t[n + i + 11]),
        (r[a + i + 12] = t[n + i + 12]),
        (r[a + i + 13] = t[n + i + 13]),
        (r[a + i + 14] = t[n + i + 14]),
        (r[a + i + 15] = t[n + i + 15]));
    for (; i < o; i++) r[a + i] = t[n + i];
  }
}
class RMe {
  constructor(t, n) {
    if (((this.ring = t), (this.wordsPerRecord = n), t.type() !== "Uint32Array"))
      throw new TypeError("Uint32Array ring required");
  }
  tryPush(t) {
    if (t.length !== this.wordsPerRecord) throw new RangeError("wrong record size");
    return this.ring.availableWrite() < this.wordsPerRecord
      ? !1
      : this.ring.push(t, this.wordsPerRecord) === this.wordsPerRecord;
  }
  get availableRecords() {
    return Math.floor(this.ring.availableWrite() / this.wordsPerRecord);
  }
  get capacityRecords() {
    return Math.floor(this.ring.capacity() / this.wordsPerRecord);
  }
}
function CMe(e = 256) {
  if (!Number.isInteger(e) || e < 1) throw new RangeError("recordCapacity");
  return n9.getStorageForCapacity(e * Jw, Uint32Array);
}
class kMe {
  kind = "ringbuf-sab";
  writer;
  capacityRecords;
  lowWaterAvailable;
  constructor(/** @type {SharedArrayBuffer} */ t) {
    ((this.writer = new RMe(new n9(t, Uint32Array), Jw)),
      (this.capacityRecords = this.writer.capacityRecords),
      (this.lowWaterAvailable = this.capacityRecords));
  }
  trySend(t) {
    const n = this.writer.tryPush(t);
    return (
      n &&
        (this.lowWaterAvailable = Math.min(this.lowWaterAvailable, this.writer.availableRecords)),
      n
    );
  }
  get availableRecords() {
    return this.writer.availableRecords;
  }
  get peakInFlightRecords() {
    return this.capacityRecords - this.lowWaterAvailable;
  }
  destroy() {}
}
const PMe = 256,
  IMe = 384,
  nk = 28,
  EMe = 32;
function TMe(e, t) {
  return Math.max(1, Math.floor(((e === 1 ? IMe : PMe) * 48e3) / t));
}
function LMe(e) {
  if (typeof __XenClassicSynth !== "undefined") return __XenClassicSynth.recordUnits(e);
  if ((e[0] & 255) === 3) return e[5] === 1 ? 4 : 2;
  return (e[0] & 255) === 1
    ? e[$s.TONE_COUNT] * 2
    : 6 + 2 * (e[gn.BASE_COUNT] + e[gn.COLOR_COUNT]) + (e[gn.DELAY_FRAMES] ? 4 : 0);
}
function BMe(e) {
  return (e[0] & 255) === 1 ? e[$s.TONE_COUNT] : 1;
} // Shared by host and processor; 64 fixed slots, two occupancy words.
// Physical slot IDs and lowest-free-slot allocation remain unchanged.
class DMe {
  constructor(unitLimit, voiceLimit) {
    this.unitLimit = unitLimit;
    this.voiceLimit = voiceLimit;
    this.tokens = new Uint32Array(64);
    this.units = new Uint32Array(64);
    this.voices = new Uint32Array(64);
    this.frames = new Float64Array(64);
    this.ends = new Float64Array(64);
    this.states = new Uint8Array(64);
    this.usedUnits = 0;
    this.usedVoices = 0;
    this.count = 0;
    this.activeLo = 0;
    this.activeHi = 0;
  }
  find(token) {
    for (let word = 0; word < 2; word++) {
      let mask = word === 0 ? this.activeLo : this.activeHi;
      while (mask) {
        const slot = word * 32 + 31 - Math.clz32(mask & -mask);
        if (this.tokens[slot] === token) return slot;
        mask = (mask & (mask - 1)) >>> 0;
      }
    }
    return -1;
  }
  fits(units, voices) {
    return (
      Number.isInteger(units) &&
      units > 0 &&
      Number.isInteger(voices) &&
      voices > 0 &&
      this.count < 64 &&
      this.usedUnits + units <= this.unitLimit &&
      this.usedVoices + voices <= this.voiceLimit
    );
  }
  reserve(token, units, voices, frame, end = Infinity) {
    if (!token || this.find(token) >= 0 || !this.fits(units, voices)) return -1;
    const freeLo = ~this.activeLo >>> 0;
    const free = freeLo || ~this.activeHi >>> 0;
    if (!free) return -1;
    const slot = (freeLo ? 0 : 32) + 31 - Math.clz32(free & -free);
    this.states[slot] = 1;
    this.tokens[slot] = token;
    this.units[slot] = units;
    this.voices[slot] = voices;
    this.frames[slot] = frame;
    this.ends[slot] = end;
    if (slot < 32) this.activeLo = (this.activeLo | (1 << slot)) >>> 0;
    else this.activeHi = (this.activeHi | (1 << (slot - 32))) >>> 0;
    this.usedUnits += units;
    this.usedVoices += voices;
    this.count++;
    return slot;
  }
  reduce(slot, units, voices) {
    if (!this.states[slot] || units > this.units[slot] || voices > this.voices[slot]) return false;
    this.usedUnits -= this.units[slot] - units;
    this.usedVoices -= this.voices[slot] - voices;
    this.units[slot] = units;
    this.voices[slot] = voices;
    return true;
  }
  release(slot) {
    if (slot < 0 || !this.states[slot]) return;
    this.usedUnits -= this.units[slot];
    this.usedVoices -= this.voices[slot];
    this.count--;
    this.states[slot] = 0;
    if (slot < 32) this.activeLo = (this.activeLo & ~(1 << slot)) >>> 0;
    else this.activeHi = (this.activeHi & ~(1 << (slot - 32))) >>> 0;
  }
  clear() {
    this.states.fill(0);
    this.usedUnits = 0;
    this.usedVoices = 0;
    this.count = 0;
    this.activeLo = 0;
    this.activeHi = 0;
  }
}

/** @type {WeakMap<BaseAudioContext, Xen.CoreHost>} */
const __XenManualCoreHosts = new WeakMap();
/** @implements {Xen.CoreHost} */
class r9 {
  constructor(/** @type {AudioContext} */ t, /** @type {AudioNode} */ n, r = 0) {
    ((this.context = t),
      (this.destination = n),
      (this.profile = r),
      (this.caps = MMe(t)),
      (this.reservations = new DMe(TMe(r, t.sampleRate), r === 1 ? 64 : 512)),
      bn("host", "constructed", {
        profile: r,
        capabilities: this.caps,
        contextState: t.state,
        sampleRate: t.sampleRate
      }));
  }
  /** @type {AudioWorkletNode} */
  node = /** @type {any} */ (null);
  /** Name of the owner in the diagnostics. @type {string | undefined} */
  diagnosticOwner = undefined;
  /** @type {import('../ts/live/soundCore').CoreTransport | null} */
  writer = null;
  /** @type {wMe | null} */
  messagePool = null;
  epochValue = 0;
  sessionActive = !1;
  submitted = 0;
  kernelAccepted = 0;
  kernelRejected = 0;
  renderWindowsStarted = 0;
  ended = 0;
  admissionRejected = 0;
  reservations;
  admissionQuantum = -1;
  quantumBuilds = 0;
  building = 0;
  /** @type {((() => void) | null)[]} */
  finishCallbacks = Array(64).fill(null);
  finishCallbackFailures = 0;
  sessionTransitionSeq = 0;
  producerReasons = new $2(l1e);
  submitReasons = new $2(c1e);
  releases = new $2(u1e);
  inputAge = new XA(LW);
  targetSlack = new XA(n8);
  acceptedSlack = new XA(n8);
  sessionStateMessages = 0;
  sessionStateChanges = 0;
  recordResultIgnoredEpochMismatch = 0;
  startedIgnoredEpochMismatch = 0;
  endedIgnoredEpochMismatch = 0;
  allResultAccepted = 0;
  allResultRejected = 0;
  diagnosticSequence = 0;
  /** @type {{ id: number; resolve: (value: any) => void; timer: ReturnType<typeof setTimeout>; } | null} */
  pendingDiagnostic = null;
  /** @type {(() => void) | null} */
  unregisterDiagnostic = null;
  caps;
  /** Output number per send. @type {Map<AudioNode, number>} */
  auxRoutes = new Map();
  /** @type {Set<AudioNode>} */
  directMirrorTargets = new Set();
  /** @type {((error: any) => void) | null} */
  onFault = null;
  get epoch() {
    return this.epochValue;
  }
  get transportKind() {
    return this.writer?.kind ?? null;
  }
  get capabilities() {
    return this.caps;
  }
  diagnosticSnapshot() {
    return {
      nodePresent: !!this.node,
      writerKind: this.writer?.kind ?? null,
      messagePoolPresent: !!this.messagePool,
      epoch: this.epochValue,
      sessionActive: this.sessionActive,
      submitted: this.submitted,
      kernelAccepted: this.kernelAccepted,
      kernelRejected: this.kernelRejected,
      renderWindowsStarted: this.renderWindowsStarted,
      ended: this.ended,
      admissionRejected: this.admissionRejected,
      producerRejectReasons: this.producerReasons.snapshot(),
      submitRejectReasons: this.submitReasons.snapshot(),
      reservationReleases: this.releases.snapshot(),
      finishCallbackFailures: this.finishCallbackFailures,
      inputAgeBasis:
        this.profile === 1 ? "context-minus-intended-start" : "performance-minus-requestedAtMs",
      inputAgeMs: this.inputAge.snapshot(),
      reservationTargetSlackFrames: this.targetSlack.snapshot(),
      acceptedTargetSlackFrames: this.acceptedSlack.snapshot(),
      sessionStateMessages: this.sessionStateMessages,
      sessionStateChanges: this.sessionStateChanges,
      recordResultIgnoredEpochMismatch: this.recordResultIgnoredEpochMismatch,
      startedIgnoredEpochMismatch: this.startedIgnoredEpochMismatch,
      endedIgnoredEpochMismatch: this.endedIgnoredEpochMismatch,
      allEpochResultAccepted: this.allResultAccepted,
      allEpochResultRejected: this.allResultRejected,
      reservedRenderUnits: this.reservations.usedUnits,
      renderUnitLimit: this.reservations.unitLimit,
      reservedVoices: this.reservations.usedVoices,
      reservations: this.reservations.count,
      transportAvailableRecords: this.writer?.availableRecords ?? 0,
      transportCapacityRecords: this.writer?.capacityRecords ?? 0,
      transportPeakInFlightRecords: this.writer?.peakInFlightRecords ?? 0,
      profile: this.profile,
      auxRouteCount: this.auxRoutes.size,
      directMirrorTargetCount: this.directMirrorTargets.size,
      contextState: this.context.state,
      sampleRate: this.context.sampleRate,
      capabilities: this.caps
    };
  }
  currentContextFrame() {
    return Math.round(this.context.currentTime * this.context.sampleRate);
  }
  get canSubmit() {
    return this.sessionActive && this.context.state === "running";
  }
  stealOldestSubmittedVoice() {
    if (this.profile !== 1 || !this.reservations.count) return !1;
    const res = this.reservations;
    let victim = -1,
      oldest = Infinity;
    for (let word = 0; word < 2; word++) {
      let mask = word === 0 ? res.activeLo : res.activeHi;
      while (mask) {
        const slot = word * 32 + 31 - Math.clz32(mask & -mask);
        if (res.states[slot] === 2 && res.frames[slot] < oldest) {
          oldest = res.frames[slot];
          victim = slot;
        }
        mask = (mask & (mask - 1)) >>> 0;
      }
    }
    if (victim < 0) return !1;
    const tok = res.tokens[victim];
    try {
      this.node?.port.postMessage({
        type: "ENTROPHON_CONTROL",
        token: tok,
        epoch: this.epochValue,
        op: 2,
        pitch: 1,
        gain: 1,
        ramp: 0,
        releaseFrames: Math.max(32, Math.round(this.context.sampleRate * 0.008)),
        stealImmediate: !0
      });
    } catch {}
    this.releaseReservation(victim, sy.End);
    return !0;
  }
  tryReserveAttack(t, n, r, a) {
    const o = this.currentContextFrame(),
      i = Math.floor(o / 128);
    (i !== this.admissionQuantum && ((this.admissionQuantum = i), (this.quantumBuilds = 0)),
      this.targetSlack.observe(n - o));
    if (
      this.profile === 1 &&
      this.canSubmit &&
      Number.isSafeInteger(n) &&
      n >= o &&
      this.writer &&
      this.writer.availableRecords > this.building &&
      this.quantumBuilds < EMe &&
      t &&
      Number.isInteger(r) &&
      r > 0 &&
      Number.isInteger(a) &&
      a > 0 &&
      this.reservations.find(t) < 0
    ) {
      for (
        let k = 0;
        k < 6 && (!this.reservations.fits(r, a) || !__XenAvalanche.admit(this, r, a));
        k++
      ) {
        if (!this.stealOldestSubmittedVoice()) break;
      }
    }
    if (!__XenAvalanche.admit(this, r, a)) return false;
    let s = null;
    return (
      this.canSubmit
        ? Number.isSafeInteger(n)
          ? n < o
            ? (s = Us.TargetPast)
            : !this.writer || this.writer.availableRecords <= this.building
              ? (s = Us.Transport)
              : this.quantumBuilds >= EMe
                ? (s = Us.QuantumCap)
                : !t || !Number.isInteger(r) || r <= 0 || !Number.isInteger(a) || a <= 0
                  ? (s = Us.InvalidDemand)
                  : this.reservations.find(t) >= 0
                    ? (s = Us.DuplicateToken)
                    : this.reservations.usedUnits + r > this.reservations.unitLimit
                      ? (s = Us.Units)
                      : this.reservations.usedVoices + a > this.reservations.voiceLimit
                        ? (s = Us.Voices)
                        : this.reservations.reserve(t, r, a, n) < 0 && (s = Us.Capacity)
          : (s = Us.InvalidTarget)
        : (s = Us.Inactive),
      s !== null
        ? (this.producerReasons.add(s), this.admissionRejected++, !1)
        : (this.acceptedSlack.observe(n - o), this.building++, this.quantumBuilds++, !0)
    );
  }
  observeInputAge(t) {
    this.inputAge.observe(t);
  }
  reservedFrame(t) {
    const n = this.reservations.find(t);
    return n < 0 ? NaN : this.reservations.frames[n];
  }
  cancelUnsubmitted(t) {
    const n = this.reservations.find(t);
    n >= 0 &&
      this.reservations.states[n] === 1 &&
      (this.building--, this.releaseReservation(n, sy.Cancel));
  } // Ω1-F: callbacks are external renderer cleanup; one failure must never
  // block the remaining C11 reservations or session retirement.
  onFinished(t, /** @type {() => void} */ n) {
    const r = this.reservations.find(t);
    if (r < 0) {
      try {
        n();
      } catch {
        this.finishCallbackFailures++;
      }
      return;
    }
    this.finishCallbacks[r] = n;
  }
  releaseReservation(t, n) {
    if (t < 0 || !this.reservations.states[t]) return;
    this.releases.add(n);
    const r = this.finishCallbacks[t];
    this.finishCallbacks[t] = null;
    this.reservations.release(t);
    try {
      r?.();
    } catch {
      this.finishCallbackFailures++;
    }
  }
  acceptSession(t, n) {
    const revision = ++this.sessionTransitionSeq;
    if (
      (this.sessionStateMessages++,
      (t !== this.epochValue || n !== this.sessionActive) && this.sessionStateChanges++,
      t !== this.epochValue || !n)
    ) {
      // Fence admission BEFORE synchronous finish callbacks. No new reservation can
      // slip into a generation that is being drained, even via re-entrant cleanup.
      this.sessionActive = !1;
      for (let r = 0; r < this.reservations.states.length; r++)
        this.releaseReservation(r, sy.Fence);
      if (this.sessionTransitionSeq !== revision) return;
      this.building = 0;
    }
    if (this.sessionTransitionSeq === revision) ((this.epochValue = t), (this.sessionActive = n));
  }
  syncDirectMirrorTargets(/** @type {Iterable<AudioNode | null | undefined>} */ t) {
    if (!(this.profile !== 0 || !this.node)) {
      for (const n of this.directMirrorTargets) {
        let r = !1;
        for (const a of t)
          if (a === n) {
            r = !0;
            break;
          }
        if (!r) {
          try {
            this.node.disconnect(n);
          } catch {}
          this.directMirrorTargets.delete(n);
        }
      }
      for (const n of t)
        !n ||
          n === this.destination ||
          this.directMirrorTargets.has(n) ||
          (this.node.connect(n, 0, 0), this.directMirrorTargets.add(n));
    }
  }
  resolveAuxRouteMask(/** @type {Iterable<AudioNode | null | undefined>} */ t) {
    if (this.profile !== 1 || !this.node) {
      for (const r of t) if (r && r !== this.destination) return -1;
      return 0;
    }
    let n = 0;
    for (const r of t) {
      if (!r || r === this.destination) continue;
      let a = this.auxRoutes.get(r);
      if (a === void 0) {
        if (((a = this.auxRoutes.size), a >= tk)) return -1;
        (this.node.connect(r, a + 1, 0),
          this.auxRoutes.set(r, a),
          bn("host", "aux-route-connected", {
            profile: this.profile,
            route: a,
            target: r.constructor?.name ?? "AudioNode"
          }));
      }
      n |= 1 << a;
    }
    return n >>> 0;
  }
  observeConsumerTotals(t) {
    t?.epoch === this.epochValue &&
      (Number.isFinite(t.kernelAcceptedTotal) &&
        (this.kernelAccepted = Math.max(this.kernelAccepted, Number(t.kernelAcceptedTotal))),
      Number.isFinite(t.startedTotal) &&
        (this.renderWindowsStarted = Math.max(this.renderWindowsStarted, Number(t.startedTotal))));
  }
  observeRecordResult(t) {
    if (Number.isFinite(t?.result)) {
      if (
        (t.result === 0 ? this.allResultAccepted++ : this.allResultRejected++,
        t.epoch !== this.epochValue)
      ) {
        this.recordResultIgnoredEpochMismatch++;
        return;
      }
      (this.observeConsumerTotals(t),
        t.result === 0
          ? Number.isFinite(t.kernelAcceptedTotal) || this.kernelAccepted++
          : (this.kernelRejected++,
            this.releaseReservation(this.reservations.find(t.token), sy.Rejection)));
    }
  }
  observeRecordEnd(token, epoch, kernelAcceptedTotal, startedTotal) {
    if (epoch !== this.epochValue) {
      this.endedIgnoredEpochMismatch++;
      return;
    }
    if (Number.isFinite(kernelAcceptedTotal))
      this.kernelAccepted = Math.max(this.kernelAccepted, Number(kernelAcceptedTotal));
    if (Number.isFinite(startedTotal))
      this.renderWindowsStarted = Math.max(this.renderWindowsStarted, Number(startedTotal));
    this.ended++;
    this.releaseReservation(this.reservations.find(token), sy.End);
  }
  observeRecordEnds(message) {
    const records = message.records;
    if (
      message.version !== 1 ||
      !(records instanceof Float64Array) ||
      records.length < 6 ||
      records.length > 192 ||
      records.length % 3 !== 0
    )
      return;
    let callbackFailed = false,
      firstError;
    for (let offset = 0; offset < records.length; offset += 3) {
      // Each event checks the epoch again because a finish callback can fence
      // the session. Same callback/totals order as the original single messages.
      try {
        this.observeRecordEnd(
          records[offset],
          message.epoch,
          message.kernelAcceptedTotal,
          records[offset + 1]
        );
      } catch (error) {
        // Independent old message tasks survived a preceding callback failure.
        // Preserve that release guarantee, then surface the original exception.
        if (!callbackFailed) firstError = error;
        callbackFailed = true;
      }
    }
    if (callbackFailed) throw firstError;
  }

  async createNode(/** @type {import('../ts/live/soundCore').CoreInit} */ t) {
    if (!this.caps.audioWorklet || !this.caps.webAssembly) return !1;
    const n = this.caps.sabFastPath ? CMe() : void 0,
      r = this.profile === 1 ? 3 + tk : 1,
      a = this.profile === 1 ? [2, ...Array.from({ length: tk + 2 }, () => 1)] : [2],
      o = new AudioWorkletNode(this.context, "xensonar-c11-host", {
        numberOfInputs: 0,
        numberOfOutputs: r,
        outputChannelCount: a,
        processorOptions: n ? { tonePlanSAB: n } : {}
      });
    ((this.node = o),
      (this.unregisterDiagnostic = b6(
        this.diagnosticOwner ?? (this.profile === 1 ? "entrophon" : "direct"),
        () => this.requestDiagnosticSnapshot()
      )),
      o.connect(this.destination, 0, 0));
    let i = !1;
    const s = new Promise((c) => {
      let d = !1;
      const p = (b) => {
          d || ((d = !0), clearTimeout(f), c(b));
        },
        f = window.setTimeout(() => {
          (bn("host", "ready-timeout", { gotInitAck: i, snapshot: this.diagnosticSnapshot() }),
            p(!1));
        }, 5e3);
      ((o.onprocessorerror = () => {
        (this.acceptSession(this.epochValue, !1),
          this.onFault?.("AudioWorklet processor error"),
          p(!1));
      }),
        (o.port.onmessage = (b) => {
          const g = b.data;
          if (g?.type === "INIT_ACK") i = !0;
          else if (g?.type === "READY")
            ((this.epochValue = g.epoch >>> 0),
              (this.waveReady = !!g.waveReady),
              (this.waveNoiseReady = !!g.waveNoiseReady),
              p(!0));
          else if (g?.type === "WAVE_NOISE_ACK") this.waveNoiseReady = !!g.ready;
          else if (g?.type === "SESSION_STATE") this.acceptSession(g.epoch >>> 0, !!g.active);
          else if (g?.type === "HOT_BUFFER_RETURN")
            (this.messagePool && this.messagePool.reclaim(g.buffer),
              this.observeConsumerTotals(g),
              Number.isFinite(g.result) && this.observeRecordResult(g));
          else if (
            g?.type === "DIAGNOSTIC_SNAPSHOT" &&
            this.pendingDiagnostic &&
            this.pendingDiagnostic.id === g.requestId
          ) {
            const y = this.pendingDiagnostic;
            ((this.pendingDiagnostic = null),
              clearTimeout(y.timer),
              y.resolve({
                host: this.diagnosticSnapshot(),
                consumer: g.snapshot,
                consumerSnapshotStatus: "received"
              }));
          } else
            g?.type === "RECORD_RESULT"
              ? this.observeRecordResult(g)
              : g?.type === "RENDER_STARTED"
                ? g.epoch === this.epochValue
                  ? this.renderWindowsStarted++
                  : this.startedIgnoredEpochMismatch++
                : g?.type === "RECORDS_ENDED"
                  ? this.observeRecordEnds(g)
                  : g?.type === "RECORD_ENDED"
                    ? this.observeRecordEnd(g.token, g.epoch, g.kernelAcceptedTotal, g.startedTotal)
                    : g?.type === "PANIC_DONE"
                      ? this.acceptSession(g.epoch >>> 0, !!g.active)
                      : g?.type === "FAULT" &&
                        (this.acceptSession(this.epochValue, !1),
                        this.onFault?.(String(g.reason ?? "AudioWorklet fault")),
                        p(!1));
        }));
      try {
        o.port.start();
      } catch {}
    });
    n
      ? (this.writer = new kMe(n))
      : ((this.messagePool = new wMe(o.port, 128)), (this.writer = this.messagePool));
    const l = t.wasmBytes;
    if (l instanceof ArrayBuffer)
      o.port.postMessage({
        type: "INIT",
        attemptId: 1,
        completionBatchVersion: 1,
        wasmBytes: l,
        profile: this.profile,
        waveBank: t.waveBank,
        waveTanh: t.waveTanh,
        waveNoise: t.waveNoise
      });
    else if (t.compiledModule instanceof WebAssembly.Module)
      o.port.postMessage({
        type: "INIT",
        attemptId: 1,
        completionBatchVersion: 1,
        compiledModule: t.compiledModule,
        profile: this.profile,
        waveBank: t.waveBank,
        waveTanh: t.waveTanh,
        waveNoise: t.waveNoise
      });
    else throw new Error("C11 browser host requires wasmBytes or compiledModule");
    return await s;
  }
  requestDiagnosticSnapshot() {
    return !this.node || this.pendingDiagnostic
      ? Promise.resolve({
          host: this.diagnosticSnapshot(),
          consumer: null,
          consumerSnapshotStatus: this.node ? "request-in-flight" : "no-node"
        })
      : new Promise((t) => {
          const n = ++this.diagnosticSequence,
            r = setTimeout(() => {
              ((this.pendingDiagnostic = null),
                t({
                  host: this.diagnosticSnapshot(),
                  consumer: null,
                  consumerSnapshotStatus: "timeout"
                }));
            }, 750);
          ((this.pendingDiagnostic = { id: n, resolve: t, timer: r }),
            /** @type {AudioWorkletNode} */ (this.node).port.postMessage({ type: "DIAGNOSTIC_REQUEST", requestId: n }));
        });
  }
  trySubmitRecord(/** @type {Uint32Array} */ t) {
    const n = t[1],
      r = this.reservations.find(n);
    if (r < 0 || this.reservations.states[r] !== 1)
      return (this.submitReasons.add($c.MissingReservation), !1);
    const pastTol =
      (t[0] & 65536) !== 0 || (this.profile === 1 && (t[0] & 255) === 3)
        ? typeof __XenClassicSynth !== "undefined"
          ? __XenClassicSynth.LIVE_PAST_TOLERANCE_FRAMES
          : 512
        : 0;
    let a = null;
    if (
      (this.canSubmit
        ? t[2] !== this.epochValue
          ? (a = $c.Epoch)
          : t[3] + t[4] * 4294967296 !== this.reservations.frames[r]
            ? (a = $c.TargetMismatch)
            : this.reservations.frames[r] + pastTol < this.currentContextFrame()
              ? (a = $c.TargetPast)
              : this.reservations.reduce(r, LMe(t), BMe(t)) || (a = $c.Underestimated)
        : (a = $c.Inactive),
      a !== null)
    )
      return (this.submitReasons.add(a), this.cancelUnsubmitted(n), !1);
    let o = !1;
    try {
      o = this.writer?.trySend(t) ?? !1;
    } catch {
      return (this.submitReasons.add($c.TransportException), this.cancelUnsubmitted(n), !1);
    }
    return o
      ? ((this.reservations.states[r] = 2), this.building--, this.submitted++, !0)
      : (this.submitReasons.add($c.Transport), this.cancelUnsubmitted(n), !1);
  }
  trySubmitTonePlan(t) {
    return this.trySubmitRecord(t);
  }
  unmute() {
    this.node?.port.postMessage({ type: "SET_MUTED", muted: !1 });
  }
  mute() {
    ((this.sessionActive = !1), this.node?.port.postMessage({ type: "SET_MUTED", muted: !0 }));
  }
  cutLiveNotes() {
    if (this.profile !== 0 || !this.sessionActive || !this.reservations.count) return false;
    this.sessionActive = false;
    this.node?.port.postMessage({ type: "LIVE_LENGTH_CUT", epoch: this.epochValue });
    return true;
  }
  panic() {
    ((this.sessionActive = !1), this.node?.port.postMessage({ type: "PANIC" }));
  }
  destroy() {
    // Ω1-F: terminal fencing and independent teardown stages.
    this.sessionActive = !1;
    try {
      this.unregisterDiagnostic?.();
    } catch {}
    this.unregisterDiagnostic = null;
    const pending = this.pendingDiagnostic;
    this.pendingDiagnostic = null;
    if (pending) {
      clearTimeout(pending.timer);
      try {
        pending.resolve({
          host: this.diagnosticSnapshot(),
          consumer: null,
          consumerSnapshotStatus: "destroyed"
        });
      } catch {}
    }
    const node = this.node;
    this.node = /** @type {any} */ (null);
    try {
      node?.port.postMessage({ type: "STOP" });
    } catch {}
    try {
      node?.disconnect();
    } catch {}
    this.acceptSession(this.epochValue, !1);
    const writer = this.writer;
    this.writer = null;
    try {
      writer?.destroy();
    } catch {}
    this.messagePool = null;
    this.auxRoutes.clear();
    this.directMirrorTargets.clear();
  }
}
function a9(e) {
  const t = gL(e.presetId, { isSector: e.isSector }).map((n) => ({
    frequencyHz: e.playbackFreqHz * n.freqMul,
    gain: e.peak * n.gainMul,
    delaySec: n.delay,
    durationSec: n.duration,
    waveform: n.waveform,
    resonance: n.resonance,
    cutoffHz: n.cutoffHz,
    prominence: n.prominence
  }));
  return {
    version: 1,
    kind: "xensonar-wave-starter-core-tone-plan",
    semanticSource: "wave-starter-synth-preset-v1",
    manifestVersion: wAe,
    parity: "parameter-plan-parity-core-v1",
    presetId: e.presetId,
    playbackFreqHz: e.playbackFreqHz,
    peak: e.peak,
    tones: t,
    excludedFromParity: [
      "gradient-modulation",
      "extra-overtone-layer",
      "body-exciter",
      "swell-reinforcement",
      "sample-presets",
      "entrophon",
      "hold-worklet-special-path"
    ]
  };
}
function o9(e) {
  if (e.waveGradient.amount > 0.018)
    return { ok: !1, reason: "custom-gradient-graph", toneCount: 0 };
  let t = 0;
  if (e.overtonesEnabled)
    for (const i of oc) {
      const s = Number(e.overtoneAmounts[i.label] ?? 0);
      Number.isFinite(s) && s > 0.001 && (t += 1);
    }
  if (t > 0 && e.overtoneMode !== "direct") return { ok: !1, reason: "overtone-arp", toneCount: 0 };
  const n = JW(e.presetId)?.voices ?? 0,
    r = e.overtoneMode === "direct" ? t : 0,
    a = e.swellBlend > 0.02 ? 1 : 0,
    o = n + r + a;
  return o < 1 || o > SM
    ? { ok: !1, reason: "tone-capacity", toneCount: o }
    : { ok: !0, toneCount: o };
}
function NMe(e, t) {
  const n = HW({
    waveGradient: t,
    duration: e.duration,
    gain: e.gain,
    resonance: e.resonance,
    cutoffHz: e.cutoffHz
  });
  return {
    frequencyHz: e.toneFreq,
    gain: n.shapedVolume,
    delaySec: e.delay,
    durationSec: n.gradientDuration,
    waveform: e.waveform,
    resonance: n.shapedResonance,
    cutoffHz: n.shapedCutoff,
    prominence: e.prominence
  };
}
function OMe(e) {
  const t = o9(e);
  if (!t.ok) return { ok: !1, reason: t.reason };
  const n = tq({
    preset: e.presetId,
    freq: e.playbackFreqHz,
    volume: e.productVolume,
    runtimeVolume: e.runtimeVolume,
    isSector: e.isSector,
    transientBodyScale: 1,
    gradientAmount: e.waveGradient.amount,
    swellBlend: e.swellBlend,
    overtonesEnabled: e.overtonesEnabled,
    overtoneAmounts: e.overtoneAmounts,
    overtoneWaveform: e.overtoneWaveform,
    overtoneMode: e.overtoneMode,
    overtoneGlobalLevel: e.overtoneGlobalLevel
  });
  if (n.overtoneArp) return { ok: !1, reason: "overtone-arp" };
  const r = n.tones.map((a) => NMe(a, e.waveGradient));
  return r.length < 1 || r.length > SM
    ? { ok: !1, reason: "tone-capacity" }
    : {
        ok: !0,
        plan: {
          presetId: e.presetId,
          playbackFreqHz: e.playbackFreqHz,
          productVolume: e.productVolume,
          tones: r
        }
      };
}
const _Me = { sine: 0, triangle: 1, sawtooth: 2, square: 3 };
function zMe(e) {
  const t = e.sampleRate;
  if (!Number.isFinite(t) || t < 8e3 || t > 384e3) throw new RangeError("sampleRate");
  const n = e.gainScale ?? 1;
  if (!Number.isFinite(n)) throw new RangeError("gainScale");
  const r = e.plan.tones,
    a = e.encoder ?? new t9();
  a.beginRecord(e.token, e.epoch, e.frame, r.length, e.eventId ?? e.token);
  for (let o = 0; o < r.length; o++) {
    const i = r[o],
      s = _Me[i.waveform];
    if (s === void 0) throw new RangeError(`unsupported core waveform: ${i.waveform}`);
    a.writeTone(
      o,
      i.frequencyHz,
      i.gain * n,
      i.cutoffHz,
      i.resonance,
      Math.max(0, Math.round(i.delaySec * t)),
      Math.max(2, Math.round(i.durationSec * t)),
      s
    );
  }
  return a.finishRecord();
}
