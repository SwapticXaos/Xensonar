/* CLASSIC-SYNTH-REFORM-01
 * Single authoritative Classic Synthesizer engine policy & unified dispatch:
 * - WASM-benchmarked C11 Profile 1 render unit costs (Model 0 clean: 0.002ms/voice = 2u;
 *   Model 1 gradient anchor: 4u; Model 2 body exciter: 2u).
 * - Tiered partial DSP routing: primary anchor partial preserves full Model 1 timbre gradient
 *   (jawari + dual formant + shine), while quiet upper shimmer partials use ultra-lightweight
 *   Model 0 while inheriting gradient-shaped filter/cutoff/resonance/duration.
 * - Live-immediate delivery for zero-delay attacks (matching Profile 0's proven architecture)
 *   and adaptive non-SAB browser lead for delayed shimmer partials so MessagePort IPC jitter
 *   never silently drops fundamentals.
 * - Unified Classic/Wave emission core shared by both direct-gate (Ixe) and orchestrated (Exe)
 *   paths, eliminating duplicate FX/sample/nodal/admission/body-exciter pipelines.
 */
const __XenClassicSynth = (() => {
  const COSTS = Object.freeze({
    CLEAN: 2,
    GRADIENT: 4,
    BODY: 2,
  });

  const QUANTUM_BUILD_CAP = 32;
  const LIVE_PAST_TOLERANCE_FRAMES = 512;

  function recordUnits(/** @type {Uint32Array} */ record) {
    const kind = record[0] & 255;
    if (kind === 3) {
      return record[5] === 1 ? COSTS.GRADIENT : COSTS.CLEAN;
    }
    if (kind === 1) {
      const toneIdx = typeof $s !== 'undefined' ? $s.TONE_COUNT : 5;
      return record[toneIdx] * 2;
    }
    const baseIdx = typeof gn !== 'undefined' ? gn.BASE_COUNT : 5;
    const colorIdx = typeof gn !== 'undefined' ? gn.COLOR_COUNT : 6;
    const delayIdx = typeof gn !== 'undefined' ? gn.DELAY_FRAMES : 40;
    return 6 + 2 * (record[baseIdx] + record[colorIdx]) + (record[delayIdx] ? 4 : 0);
  }

  function shouldUseGradientModel(/** @type {import('../ts/runtime/waveStarterGradientShape').WaveStarterGradientToneShape & { enabled?: boolean }} */ shape, partialIndex, prominence) {
    if (!shape || shape.enabled === false || shape.useScheduledTonePath) return false;
    if (partialIndex === undefined || partialIndex === null || partialIndex <= 0) return true;
    return Number.isFinite(prominence) && prominence >= 0.75;
  }

  function computeTiming(ctx, /** @type {number} */ intendedSec, delaySec) {
    const nowSec = Number.isFinite(ctx?.currentTime) ? ctx.currentTime : 0;
    const isNative = !!ctx?.__xenNative;
    const isSab = !isNative && globalThis.crossOriginIsolated === true && typeof SharedArrayBuffer === 'function';
    const delay = Number.isFinite(delaySec) && delaySec > 0 ? delaySec : 0;
    const target = Number.isFinite(intendedSec) ? intendedSec : nowSec + delay;
    const immediate = delay <= 0.0005 && target <= nowSec + 0.025;
    const leadSec = immediate
      ? (isNative ? 0.002 : 0.004)
      : (isNative ? 0.0027 : (isSab ? 0.004 : 0.008));
    const startSec = Math.max(target, nowSec + leadSec);
    return { startSec, immediate, leadSec };
  }

  function bodyVoiceBudget(transientBodyScale, /** @type {boolean} */ isDirectLive) {
    const s = Number.isFinite(transientBodyScale) ? transientBodyScale : 1;
    if (s <= 0) return 0;
    if (isDirectLive !== false) {
      return s >= 0.65 ? 2 : 1;
    }
    return s >= 0.84 ? 3 : s >= 0.56 ? 2 : 1;
  }

  function emitWaveAttack(/** @type {Xen.WaveAttack} */ e, /** @type {import('../ts/live/waveStarterVoice').WaveEmission} */ cfg) {
    const {
      selection,
      playbackFreq,
      volume,
      waveGradient,
      keyboard,
      entrophonActive,
      mainOutput,
      attackSoftening,
      microVoiceDemandMul,
      silentHotPath,
      primeTokenShadow,
      activeMask,
      includeBodyInDemand,
      useSharedBodyPlan,
    } = cfg;

    if (entrophonActive && !__entCanPrepare(e.ctx, e.heldLong, entrophonActive)) return;

    const fxTargetSpec = activeMask !== undefined
      ? { ctx: e.ctx, activeMask, essentialWaveOnly: false, enterHoldPsyFxEnabled: e.fxTargets.enterHoldPsyFxEnabled, enterHoldActive: e.fxTargets.enterHoldActive, ...e.fxRoutes }
      : { ctx: e.ctx, essentialWaveOnly: false, enterHoldPsyFxEnabled: e.fxTargets.enterHoldPsyFxEnabled, enterHoldActive: e.fxTargets.enterHoldActive, ...e.fxRoutes };

    const fxBundle = (typeof __XenP3CWaveFXFor === 'function' ? __XenP3CWaveFXFor({ ctx: e.ctx, ...e.fxTargets }) : null) ?? (() => {
      AL(fxTargetSpec);
      return xL({ ctx: e.ctx, essentialWaveOnly: false, ...e.fxTargets });
    })();
    const laneName = __XenAvalanche.lane(e.options);
    const auxTargets = __XenAvalanche.targets(e.ctx, laneName, fxBundle.targets);

    if ($W(selection)) {
      const samplePayload = {
        ctx: e.ctx,
        previewFullSample: e.options?.waveStarterPreview === true,
        previewDurationSec: e.options?.waveStarterPreviewDurationSec,
        sampleRole: keyboard ? 'keyboard' : 'wave',
        heldLong: e.heldLong,
        activeScheduledTonesRef: e.activeScheduledTonesRef,
        selection,
        requestedAtMs: e.options?.requestedAtMs,
        baseFreq: playbackFreq,
        volume,
        isSector: e.isSector,
        output: mainOutput,
        auxTargets,
        acquireVoice: when => Pxe(e, volume * (e.isSector ? 1.25 : 1), auxTargets, when),
        sampleClock04AtSec: e.options?.sampleClock04AtSec,
        sampleClock04Token: e.options?.sampleClock04Token,
      };
      if (primeTokenShadow === false) samplePayload.primeTokenShadow = false;
      XW(samplePayload);
      return;
    }

    if (selection.kind === 'nodal') {
      __XenNodalSurfaces.note(keyboard ? 'keyboard' : 'wave', selection.id, {
        frequency: playbackFreq,
        gain: volume,
        requestedAtMs: e.options?.requestedAtMs,
        traceId: e.options?.traceId,
        held: e.heldLong,
        output: mainOutput,
        auxTargets,
        nodalHoldKeyId: e.options?.nodalHoldKeyId,
        nodalExpressiveHoldOneShot: e.options?.nodalExpressiveHoldOneShot,
        nodalHoldIntervalMs: e.options?.nodalHoldIntervalMs,
        nodalHoldStartAtMs: e.options?.nodalHoldStartAtMs,
        nodalHoldGestureEpochMs: e.options?.nodalHoldGestureEpochMs,
        nodalHoldClock: e.options?.nodalHoldClock,
        nodalTimbreEnabled: !!e.nexusSound?.waveTimbreGradientEnabled && !!(e.options?.nodalHoldKeyId || e.options?.nodalExpressiveHoldOneShot),
        nodalTimbreX:
          __XenAvalanche.value(keyboard ? 'klaviatur' : 'wellenstart') ??
          Math.max(0, Math.min(1, waveTimbreX(e.options, e.cursor.cursorX).timbreX / vr)),
      }, e.ctx);
      return;
    }

    const waveTargetPrefixes = fxBundle.prefixes?.map(arr => __XenAvalanche.targets(e.ctx, laneName, arr));
    const presetId = selection.presetId;
    const baseDemand = __xenWaveCompositeDemand(presetId, e.nexusSound, e.swellBlend);
    const scaledDemand = Number.isFinite(microVoiceDemandMul) && microVoiceDemandMul !== 1
      ? Math.ceil(baseDemand * microVoiceDemandMul)
      : baseDemand;
    const totalDemand = Math.max(1, scaledDemand + (includeBodyInDemand ? Math.min(2, CAe(presetId)) : 0));
    const wavePlan = e.beginTransientEvent('wave', totalDemand, volume * (e.isSector ? 1.25 : 1));

    const playTone = (/** @type {number} */ toneFreq, /** @type {number} */ delay, /** @type {number} */ duration, /** @type {string} */ waveform, /** @type {number} */ gain, /** @type {number} */ resonance, /** @type {number} */ cutoffHz, /** @type {number} */ prominence, /** @type {number} */ partialIndex) => VW({
      ctx: e.ctx,
      toneFreq,
      delay,
      duration,
      waveform,
      gain,
      resonance,
      cutoffHz,
      prominence,
      partialIndex,
      waveGradient,
      wavePlan,
      waveTargets: auxTargets,
      waveTargetPrefixes,
      mainOutput,
      lane: keyboard ? 'keyboard' : 'wave',
      heldLong: e.heldLong,
      activeScheduledTonesRef: e.activeScheduledTonesRef,
      transientRuntime: e.transientRuntime,
      playScheduledTone: e.playScheduledTone,
      entrophonWaveActive: entrophonActive,
      entrophonDefinition: selection.entrophonDefinition,
      attackSoftening: attackSoftening ?? 1,
      holdSession: e.options?.holdSession,
      requestedAtMs: e.options?.requestedAtMs,
      firstHit: !__xenIsLaterHoldPulse(e.options),
      directAudioTimeSec: e.options?.directAudioTimeSec,
      silentHotPath: silentHotPath === true,
    });

    const triggerBody = useSharedBodyPlan
      ? (profile, /** @type {number} */ freq, /** @type {number} */ gain, opts) => e.triggerBodyExciter(profile, freq, gain, {
          ...opts,
          holdSession: e.options?.holdSession,
          acquireVoice: () => {
            if (!wavePlan) return null;
            const ticket = NF(e.transientRuntime, wavePlan, 0.45);
            return ticket ? { gainScale: ticket.gainScale, release: ticket.release } : null;
          },
        })
      : (profile, freq, gain, opts) => e.triggerBodyExciter(profile, freq, gain, {
          ...__wave39Lease(e, profile, gain, opts),
          holdSession: e.options?.holdSession,
        });

    nq({
      holdSession: e.options?.holdSession,
      entrophonWaveActive: entrophonActive,
      preset: presetId,
      freq: playbackFreq,
      volume,
      runtimeVolume: e.runtime.volume,
      isSector: e.isSector,
      transientBodyScale: wavePlan?.bodyScale ?? 1,
      voiceCap: wavePlan?.maxVoices,
      gradientAmount: waveGradient.amount,
      swellBlend: e.swellBlend,
      overtonesEnabled: e.nexusSound.waveOvertonesEnabled,
      overtoneAmounts: e.nexusSound.waveOvertones,
      overtoneWaveform: e.nexusSound.waveOvertoneWaveform,
      overtoneMode: e.nexusSound.waveOvertoneMode,
      overtoneGlobalLevel: e.nexusSound.waveOvertoneGlobalLevel ?? 1,
      callbacks: {
        playGradientTone: (tone, idx) => playTone(
          tone.toneFreq, tone.delay, tone.duration, tone.waveform,
          tone.gain, tone.resonance, tone.cutoffHz, tone.prominence, idx
        ),
        triggerBodyExciter: triggerBody,
        enqueueOvertoneArp: e.enqueueOvertoneArp,
        playOvertoneArpNow: e.playOvertoneArpNow,
      },
    });
  }

  return Object.freeze({
    COSTS,
    QUANTUM_BUILD_CAP,
    LIVE_PAST_TOLERANCE_FRAMES,
    recordUnits,
    shouldUseGradientModel,
    computeTiming,
    bodyVoiceBudget,
    emitWaveAttack,
  });
})();
