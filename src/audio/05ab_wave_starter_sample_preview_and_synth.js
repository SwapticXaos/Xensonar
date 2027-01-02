// Split from src/audio/05_live_voice_runtime.js: sample preview owner, granular clock, wave-starter sample buffer, and synth preset runtime.
const __XenP36SamplePreviewOwner = (() => {
  const active = new WeakMap();
  function stop(/** @type {AudioContext} */ ctx) {
    const previous = active.get(ctx);
    if (!previous) return false;
    active.delete(ctx);
    const now = Math.max(0, ctx.currentTime),
      end = now + 0.008;
    try {
      const /** @type {AudioParam} */ control = previous.gain.gain;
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
  function claim(/** @type {AudioContext} */ ctx, voice) {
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
    /** @type {{ promise: Promise<AudioBuffer | null> | null; bytes: number; buffer: AudioBuffer | null }} */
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
        const offset = clampNumLo((maxStart * i) / Math.max(1, count - 1) + jitter, 0, maxStart);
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
async function dAe(/** @type {import('../ts/live/waveStarterVoice').WaveSampleNote} */ e) {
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
  let /** @type {AudioBufferSourceNode | undefined} */ source,
    liveTone = null,
    grainCancel = null;
  const own = /** @template {AudioNode} Node @param {Node} node */ (node) => (nodes.push(node), node);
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
      ? baseFreq / ((loaded.baseHz ?? 0) > 24 ? /** @type {number} */ (loaded.baseHz) : 220)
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
      Number.isFinite(e.previewDurationSec) && /** @type {number} */ (e.previewDurationSec) > 0
        ? /** @type {number} */ (e.previewDurationSec)
        : previewNaturalSec;
    const liveCap = __XenP36SessionSampleLength.cap(e.sampleRole ?? "wave", e.sampleId);
    const liveDuration = clampNumLo(playback.targetDurationSec, 0.18, 2);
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
    low.frequency.setValueAtTime(clampNumLo(2400 + baseFreq * 6, 1800, 7600), start);
    low.Q.setValueAtTime(0.9, start);
    pan.pan.setValueAtTime(clampNumLo((Math.random() * 2 - 1) * 0.24, -0.3, 0.3), start);
    master.gain.setValueAtTime(1e-4, start);
    master.gain.linearRampToValueAtTime(peak, start + 0.005);
    master.gain.setValueAtTime(
      peak,
      Math.max(start + (liveTiming ? 0.006 : 0.025), start + duration - release)
    );
    master.gain.exponentialRampToValueAtTime(1e-4, start + duration);
    dry.gain.setValueAtTime(1, start);
    const holdBus = /** @type {GainNode} */ (fixedGranular ? own(ctx.createGain()) : null);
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
  /** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec | null} */ KW = null,
  /** @type {string | null} */ Fp = null,
  fAe = 0;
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
      createdAtMs: clockMs(),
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
      playbackRate: clampFinite(n.playbackRate, 0.25, 4),
      targetDurationSec: clampFinite(n.targetDurationSec, 0.18, 2),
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
function u0(/** @type {{ decision: string; detail: string; pilotReport?: import('../ts/runtime/waveStarterReport').WaveStarterReport | null }} */ e) {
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
function GI(/** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec} */ e, /** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null | undefined} */ t) {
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
function $W(/** @type {import('../ts/live/waveStarterVoice').SoundChoice} */ e) {
  return e.kind === "sample";
}
function XW(/** @type {import('../ts/live/waveStarterVoice').WaveSampleNote} */ e) {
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
  const own = __XenClassicSounds.wave(e);
  return own ? own.count : RAe[e];
}
function gL(/** @type {string} */ e, t) {
  // CLASSIC-SOUNDS-01: own and changed sounds come first
  return __XenClassicSounds.wave(e)?.voices ?? fL.presets[e] ?? __wave39Empty;
}
function CAe(/** @type {string} */ e) {
  const t = __XenClassicSounds.wave(e)?.strike ?? CH(e);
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
    profile: __XenClassicSounds.wave(e)?.strike ?? CH(e),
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
      .map((x) => ({ node: x, amount: clampNum(a[x.label] ?? 0, 0, 1) }))
      .filter((x) => x.amount > 0.001),
    c = [...l].sort((x, A) => A.amount - x.amount || x.node.ratio - A.node.ratio),
    d = i === "hybrid" ? c.slice(0, 2) : i === "direct" ? c : [],
    p = d.length > 0 ? 1 / Math.sqrt(d.length) : 1,
    f = i === "hybrid" ? 0.46 : 1,
    b = clampNum(s, 0, 2.5),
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
function tq(/** @type {import('../ts/live/waveStarterVoice').WaveRecipe} */ {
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
      toneFreq: t * A.freqMul + (A.beatHz ?? 0),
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
  function observe(expected, /** @type {number} */ admitted, /** @type {boolean} */ leadRejected, /** @type {boolean} */ residentInvalidated, detail) {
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
function nq(/** @type {import('../ts/live/waveStarterVoice').WaveComposite} */ e) {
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
    Number.isInteger(e.voiceCap) && /** @type {number} */ (e.voiceCap) > 0
      ? Math.min(t.tones.length, /** @type {number} */ (e.voiceCap))
      : t.tones.length;
  const incomplete = n < cap || (firstMissing >= 0 && firstMissing < cap);
  // A resident replay built from a partially admitted attack would repeat an
  // incomplete instrument indefinitely. Leave the fallback as owner instead.
  const arpRun =
    arpHold && n > 0 && !incomplete
      ? /** @type {any} */ (e.callbacks).playOvertoneArpNow(
          /** @type {any} */ (t.overtoneArp).baseFreq,
          /** @type {any} */ (t.overtoneArp).volume,
          [.../** @type {any} */ (t.overtoneArp).activeMix],
          /** @type {any} */ (t.overtoneArp).isSector,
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
function OAe(/** @type {Xen.WaveAttackOptions | null | undefined} */ e) {
  return e?.synthWorkletFailoverCandidate || e?.sampleWorkletFailoverCandidate
    ? "failover"
    : e?.fromDeferredSlot && e.microOrchestrated
      ? "microrelease"
      : e?.fromDeferredSlot
        ? "deferred"
        : "direct";
}
/** @returns {Xen.WaveVoiceSpec} */
function _Ae(/** @type {any} */ e) {
  const t = e.createdAtMs ?? clockMs(),
    n = {
      version: 1,
      specKind: "wave-starter-voice-spec",
      voiceId: `wave-${Math.round(t)}-${(DAe += 1)}`,
      createdAtMs: t,
      deadlineAtMs: t + BAe,
      staleAfterMs: t + LAe,
      sourceIntent: e.sourceIntent,
      baseFreqHz: clampFinite(e.baseFreqHz, 10, 24e3),
      playbackFreqHz: clampFinite(e.playbackFreqHz, 10, 24e3),
      gain: clampFinite(e.gain, 0, 2),
      runtimeVolume: clampFinite(e.runtimeVolume, 0, 2),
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
        gradientAmount: clampFinite(e.gradientAmount, 0, 1),
        overtonesEnabled: e.overtonesEnabled,
        overtoneWaveform: e.overtoneWaveform,
        overtoneMode: e.overtoneMode,
        overtoneGlobalLevel: clampFinite(e.overtoneGlobalLevel ?? 1, 0, 2),
        overtoneAmounts: { ...(e.overtoneAmounts ?? {}) },
        swellBlend: clampFinite(e.swellBlend ?? 0, 0, 1),
        bodyExciterExpected: !0,
        workletFailoverParity: "synth-parameter-spec-ready"
      };
}
function zAe(/** @type {{ spec: Xen.WaveVoiceSpec; workletSpecMirrorAcceptedCount?: number }} */ e) {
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
  /** @type {import('../ts/live/waveStarterVoice').SynthCandidate | null} */ JA = null,
  /** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec | null} */ bL = null;
function HAe(/** @type {string} */ e) {
  return e === "sine" || e === "square" || e === "sawtooth" || e === "triangle" ? e : "triangle";
}
function D1(/** @type {import('../ts/live/waveStarterVoice').CoreTone} */ e) {
  return {
    frequencyHz: clampFinite(e.frequencyHz, 10, 24e3),
    delaySec: clampFinite(e.delaySec, 0, 0.2),
    durationSec: clampFinite(e.durationSec, 0.035, 1.2),
    waveform: HAe(e.waveform),
    gain: clampFinite(e.gain, 0, 1.4),
    resonance: clampFinite(e.resonance, 0.2, 8),
    cutoffHz: clampFinite(e.cutoffHz, 120, 12e3),
    prominence: clampFinite(/** @type {number} */ (e.prominence), 0, 2),
    source: e.source
  };
}
function oq(/** @type {import('../ts/live/waveStarterVoice').SynthVoiceSpec} */ e) {
  const t = [];
  for (const o of gL(e.presetId, { isSector: e.isSector }))
    t.push(
      D1({
        frequencyHz: e.playbackFreqHz * o.freqMul + (o.beatHz ?? 0),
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
function iq(/** @type {{ decision: string; detail: string; pilotReport?: import('../ts/runtime/waveStarterReport').WaveStarterReport | null }} */ e) {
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
function lq(/** @type {import('../ts/live/waveStarterVoice').SynthCandidate} */ e, /** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport} */ t) {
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
function HI(/** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec} */ e, /** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null | undefined} */ t) {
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
  /** @type {import('../ts/live/waveStarterVoice').SampleCandidate | null} */ ZA = null,
  /** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec | null} */ yL = null;
function SL(/** @type {{ decision: string; detail: string; pilotReport?: import('../ts/runtime/waveStarterReport').WaveStarterReport | null }} */ e) {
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
function mq(/** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec} */ e) {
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
function pq(/** @type {import('../ts/live/waveStarterVoice').SampleCandidate} */ e, /** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport} */ t) {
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
function WAe(/** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec} */ e, /** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null | undefined} */ t) {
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
function VI(/** @type {import('../ts/live/waveStarterVoice').SampleVoiceSpec} */ e, /** @type {import('../ts/runtime/waveStarterReport').WaveStarterReport | null | undefined} */ t) {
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
function UAe(/** @type {number | undefined} */ e) {
  return typeof e == "number" && Number.isFinite(e) ? e : null;
}
function $Ae(/** @type {string} */ e) {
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
function YAe(/** @type {{ voiceSpec: Xen.WaveVoiceSpec; options: Xen.WaveAttackOptions | null | undefined; pilotSnapshot: import('../ts/runtime/waveStarterReport').WaveStarterReport | null; nowMs?: number; maxLateMs?: number }} */ e) {
  const t = e.voiceSpec,
    n = e.options,
    r = e.pilotSnapshot ?? null,
    a = n?.synthWorkletFailoverCandidate === !0,
    o = n?.sampleWorkletFailoverCandidate === !0,
    i = a || o,
    s = UAe(e.nowMs) ?? clockMs(),
    l = clampFinite(e.maxLateMs ?? QAe, 40, 120),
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
function JAe(/** @type {{ voiceSpec: Xen.WaveVoiceSpec; options: Xen.WaveAttackOptions | null | undefined; pilotSnapshot: import('../ts/runtime/waveStarterReport').WaveStarterReport | null; nowMs?: number; maxLateMs?: number }} */ e) {
  const t = YAe(e);
  $Ae(t.decision);
  const n = { ...t, generatedAtIso: new Date().toISOString(), counters: { ...Xc } };
  return (typeof window < "u" && (window[qAe] = n), n);
}
function AL(/** @type {import('../ts/live/waveStarterVoice').WaveSendDevices} */ e) {
  if (e.essentialWaveOnly) return;
  const mask = e.activeMask ?? 63;
  if (mask & 1) e.ensureCollectiveMemoryFx(e.ctx);
  if (mask & 2) e.ensurePsychedelicSpiralDevice(e.ctx);
  if (mask & 4) e.ensureTransientDriveDevice(e.ctx);
  if (mask & 8 && e.enterHoldPsyFxEnabled && e.enterHoldActive) e.ensureEnterHoldPsyFxDevice(e.ctx);
  if (mask & 16) e.ensureSchwarmdeuterDevice(e.ctx);
  if (mask & 32) e.ensureMyzelPostFxRouter(e.ctx);
}
const is = (/** @type {AudioNode | null} */ e) => (aw(e) ? e : null),
  M8 = /** @type {WeakMap<BaseAudioContext, any>} */ (new WeakMap());
function ZAe(/** @type {import('../ts/live/waveStarterVoice').WaveSendRequest} */ e, /** @type {import('../ts/live/waveStarterVoice').WaveSendRequest} */ t) {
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
function xL(/** @type {import('../ts/live/waveStarterVoice').WaveSendRequest} */ e) {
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
