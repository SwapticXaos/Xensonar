// Split from src/rooms/03_canonical_melodic_samples_and_export.js: loop/source preview audition lifecycle, WAV/stem export, and persistence helpers.
/** @param {{ audioPreviewRef: Xen.Ref<HTMLAudioElement | null> }} e */
function t9e(e) {
  e.audioPreviewRef.current &&
    (e.audioPreviewRef.current.pause(), (e.audioPreviewRef.current = null));
}
/**
 * Ends the source audition and makes one that is still being prepared void (the epoch).
 * @param {{ refs: import('../ts/melodic/melodicRoom').SourceAuditionRefs, setPlayheadPosition: (position: number) => void, resetPlayhead?: boolean }} e
 */
function n9e(e) {
  const { refs: t, setPlayheadPosition: n, resetPlayhead: r = !0 } = e;
  t.sourceAuditionSourceRef.__xenPreviewEpoch =
    (t.sourceAuditionSourceRef.__xenPreviewEpoch || 0) + 1;
  if (
    (t.sourceAuditionAnimationRef.current != null &&
      (cancelAnimationFrame(t.sourceAuditionAnimationRef.current),
      (t.sourceAuditionAnimationRef.current = null)),
    t.sourceAuditionSourceRef.current)
  ) {
    try {
      t.sourceAuditionSourceRef.current.stop();
    } catch {}
    try {
      t.sourceAuditionSourceRef.current.disconnect();
    } catch {}
    t.sourceAuditionSourceRef.current = null;
  }
  if (t.sourceAuditionGainRef.current) {
    try {
      t.sourceAuditionGainRef.current.disconnect();
    } catch {}
    t.sourceAuditionGainRef.current = null;
  }
  ((t.sourceAuditionModeRef.current = null), r && n(0));
}
/**
 * The same for the loop preview.
 * @param {{ refs: import('../ts/melodic/melodicRoom').LoopPreviewRefs } & import('../ts/melodic/melodicRoom').LoopPreviewDisplay} e
 */
function JE(e) {
  const { refs: t, setSelectionLoopPreviewPlaying: n, setSelectionLoopPreviewPlayheadSec: r } = e;
  t.selectionLoopPreviewSourceRef.__xenPreviewEpoch =
    (t.selectionLoopPreviewSourceRef.__xenPreviewEpoch || 0) + 1;
  if (
    (t.selectionLoopPreviewAnimationRef.current != null &&
      (cancelAnimationFrame(t.selectionLoopPreviewAnimationRef.current),
      (t.selectionLoopPreviewAnimationRef.current = null)),
    t.selectionLoopPreviewSourceRef.current)
  ) {
    try {
      t.selectionLoopPreviewSourceRef.current.stop();
    } catch {}
    try {
      t.selectionLoopPreviewSourceRef.current.disconnect();
    } catch {}
    t.selectionLoopPreviewSourceRef.current = null;
  }
  if (t.selectionLoopPreviewGainRef.current) {
    try {
      t.selectionLoopPreviewGainRef.current.disconnect();
    } catch {}
    t.selectionLoopPreviewGainRef.current = null;
  }
  (n(!1), r(null));
}
/**
 * One context per kind of preview, at the rate of the recording, so that nothing has to be resampled.
 * @param {Xen.Ref<AudioContext | null>} ctxRef
 * @param {number | null | undefined} targetSampleRate
 * @returns {AudioContext}
 */
function __xenAcquirePreviewAudioContext(ctxRef, targetSampleRate) {
  const wantedRate =
    Number.isFinite(targetSampleRate) && /** @type {number} */ (targetSampleRate) > 0 ? targetSampleRate : null;
  let ctx = ctxRef.current;
  if (ctx && (ctx.state === "closed" || (wantedRate && ctx.sampleRate !== wantedRate))) {
    try {
      if (ctx.state !== "closed") ctx.close().catch(() => {});
    } catch {}
    ctx = null;
    ctxRef.current = null;
  }
  if (!ctx) {
    try {
      ctx = wantedRate ? new AudioContext({ sampleRate: wantedRate }) : new AudioContext();
    } catch {
      ctx = new AudioContext();
    }
    ctxRef.current = ctx;
  }
  return ctx;
}
/** Plays the selected part of the source as a loop. @param {Xen.Props<'rawSourceAsset' | 'waveformMix' | 'destructiveAudioProfile' | 'warpAudioProfile' | 'setStatus'> & import('../ts/melodic/melodicRoom').LoopPreviewRequest & { refs: import('../ts/melodic/melodicRoom').LoopPreviewRefs }} e */
async function r9e(e) {
  const {
    rawSourceAsset: t,
    effectiveLoopPreviewSelection: n,
    stopAllForge2Preview: r,
    refs: a,
    bundle: o,
    auditionView: i,
    audioEngine: s,
    synthMode: l,
    waveformMix: c,
    auditionBlendAmount: d,
    destructiveAudioProfile: p,
    warpAudioProfile: f,
    selectionSeamScore: b,
    setSelectionLoopPreviewPlayheadSec: g,
    setSelectionLoopPreviewPlaying: y,
    setStatus: x,
    sourceViewOptions: A
  } = e;
  if (!t) {
    x("No raw source loaded for loop preview.");
    return;
  }
  let __f35633Alive = () => !0;
  try {
    const M = n;
    r("Starting loop preview …");
    const __f35633Src = a.selectionLoopPreviewSourceRef,
      __f35633Ticket = __f35633Src.__xenPreviewEpoch || 0;
    __f35633Alive = () => (__f35633Src.__xenPreviewEpoch || 0) === __f35633Ticket;
    const /** @type {AudioContext} */ v = __xenAcquirePreviewAudioContext(a.selectionLoopPreviewCtxRef, t.sampleRate);
    v.state === "suspended" && (await v.resume());
    if (!__f35633Alive()) return;
    const w =
        o && i !== "none"
          ? {
              audioEngine: s,
              spectralData: iS(o, i, "none", 0),
              synthMode: l,
              waveformMix: c,
              amount: d
            }
          : null,
      R = await Kze(v, t, M.startSec, M.durationSec, w, p, f);
    if (!__f35633Alive()) return;
    const k = v.createBufferSource(),
      I = v.createGain();
    ((k.buffer = R),
      (k.loop = !0),
      k.connect(I),
      I.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(v) || v.destination),
      I.gain.setValueAtTime(1e-4, v.currentTime),
      I.gain.exponentialRampToValueAtTime(0.9, v.currentTime + 0.02),
      k.start(),
      (a.selectionLoopPreviewSourceRef.current = k),
      (a.selectionLoopPreviewGainRef.current = I),
      (a.selectionLoopPreviewStartTimeRef.current = v.currentTime),
      (a.selectionLoopPreviewDurationRef.current = Math.max(0.05, M.durationSec)));
    const __vc = globalThis.__XenVisualClock,
      __vSt = __vc?.create?.(v, a.selectionLoopPreviewStartTimeRef.current);
    const E = (/** @type {number} */ rafMs) => {
      if (
        !__f35633Alive() ||
        !a.selectionLoopPreviewSourceRef.current ||
        !a.selectionLoopPreviewCtxRef.current
      )
        return;
      const F = Math.max(0.05, a.selectionLoopPreviewDurationRef.current),
        L =
          __vc && __vSt
            ? __vc.stepAudible(
                __vSt,
                a.selectionLoopPreviewCtxRef.current,
                a.selectionLoopPreviewStartTimeRef.current,
                rafMs
              )
            : Math.max(
                0,
                a.selectionLoopPreviewCtxRef.current.currentTime -
                  a.selectionLoopPreviewStartTimeRef.current
              ),
        B = F > 0 ? (L % F) / F : 0;
      (g(M.startSec + B * F),
        (a.selectionLoopPreviewAnimationRef.current = requestAnimationFrame(E)));
    };
    (a.selectionLoopPreviewAnimationRef.current != null &&
      cancelAnimationFrame(a.selectionLoopPreviewAnimationRef.current),
      (a.selectionLoopPreviewAnimationRef.current = requestAnimationFrame(E)),
      (k.onended = () => {
        a.selectionLoopPreviewSourceRef.current === k &&
          JE({ refs: a, setSelectionLoopPreviewPlaying: y, setSelectionLoopPreviewPlayheadSec: g });
      }),
      y(!0),
      x(
        `Loop preview running${M.isDetail ? " on fine selection" : ""} · seam ${(b * 100).toFixed(0)}%${p ? " · destructive level mask active" : ""}${f ? " · morph warp follows the source" : ""}${i !== "none" && d > 0 ? ` · ${A.find((F) => F.id === i)?.label ?? i} ${(d * 100).toFixed(0)}%` : ""} · crossfade 24ms.`
      ));
  } catch (M) {
    if (!__f35633Alive()) return;
    (console.error("[xensonar][forge2][selection-loop-preview]", M),
      JE({ refs: a, setSelectionLoopPreviewPlaying: y, setSelectionLoopPreviewPlayheadSec: g }),
      x(`Loop preview failed: ${M instanceof Error ? M.message : String(M)}`));
  }
}
async function a9e(/** @type {Xen.Props<'setStatus'>} */ e) {
  const {
    selectionLoopPreviewPlaying: t,
    stopSelectionLoopPreview: n,
    startSelectionLoopPreview: r,
    setStatus: a
  } = e;
  if (t) {
    (n(), a("Loop preview stopped."));
    return;
  }
  await r();
}
/** Plays the source once, from `fromPosition` (0…1). @param {Xen.Props<'rawSourceAsset' | 'waveformMix' | 'destructiveAudioProfile' | 'warpAudioProfile'> & import('../ts/melodic/melodicRoom').SourceAuditionRequest & Pick<import('../ts/melodic/melodicRoom').PlaybackControls, 'stopPreviewAudio' | 'stopSelectionLoopPreview'> & { refs: import('../ts/melodic/melodicRoom').SourceAuditionRefs, previewMode: import('../ts/melodic/melodicRoom').SourceAuditionMode, stopSourceAuditionPreview: (resetPlayhead?: boolean) => void }} e */
async function o9e(e) {
  const {
    previewMode: t,
    fromPosition: n = 0,
    rawSourceAsset: r,
    refs: a,
    stopPreviewAudio: o,
    stopSelectionLoopPreview: i,
    stopSourceAuditionPreview: s,
    bundle: l,
    auditionView: c,
    audioEngine: d,
    synthMode: p,
    waveformMix: f,
    auditionBlendAmount: b,
    selectionStartSec: g,
    selectionDurationSec: y,
    destructiveAudioProfile: x,
    warpAudioProfile: A,
    setPlayheadPosition: M,
    setIsPlaying: v
  } = e;
  if (!r) return !1;
  const /** @type {AudioContext} */ w = __xenAcquirePreviewAudioContext(a.sourceAuditionCtxRef, r.sampleRate);
  (o(), i(), s(!1));
  const __f35633Src = a.sourceAuditionSourceRef,
    __f35633Ticket = __f35633Src.__xenPreviewEpoch || 0,
    __f35633Alive = () => (__f35633Src.__xenPreviewEpoch || 0) === __f35633Ticket;
  if (w.state === "suspended") await w.resume();
  if (!__f35633Alive()) return !1;
  const k =
      t === "sourceWindow" && l && c !== "none" && b > 0 && l
        ? {
            audioEngine: d,
            spectralData: iS(l, c, "none", 0),
            synthMode: p,
            waveformMix: f,
            amount: b
          }
        : null,
    I = t === "sourceFull" ? VB(w, r, 0, r.originalDuration) : await $ze(w, r, g, y, k, x, A);
  if (!__f35633Alive()) return !1;
  const E = w.createBufferSource(),
    F = w.createGain();
  ((E.buffer = I),
    E.connect(F),
    F.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(w) || w.destination),
    F.gain.setValueAtTime(1e-4, w.currentTime),
    F.gain.exponentialRampToValueAtTime(0.92, w.currentTime + 0.02));
  const L = Math.max(0.05, I.duration),
    B = Math.max(0, Math.min(L - 0.001, n * L));
  (E.start(0, B),
    (a.sourceAuditionSourceRef.current = E),
    (a.sourceAuditionGainRef.current = F),
    (a.sourceAuditionModeRef.current = t),
    (a.sourceAuditionStartTimeRef.current = w.currentTime - B),
    (a.sourceAuditionDurationRef.current = L));
  const __vc = globalThis.__XenVisualClock,
    __vSt = __vc?.create?.(w, a.sourceAuditionStartTimeRef.current);
  const O = (/** @type {number} */ rafMs) => {
    if (!__f35633Alive() || !a.sourceAuditionSourceRef.current || !a.sourceAuditionCtxRef.current)
      return;
    const T =
      __vc && __vSt
        ? __vc.stepAudible(
            __vSt,
            a.sourceAuditionCtxRef.current,
            a.sourceAuditionStartTimeRef.current,
            rafMs
          )
        : Math.max(
            0,
            a.sourceAuditionCtxRef.current.currentTime - a.sourceAuditionStartTimeRef.current
          );
    (M(Math.max(0, Math.min(1, T / Math.max(0.05, a.sourceAuditionDurationRef.current)))),
      (a.sourceAuditionAnimationRef.current = requestAnimationFrame(O)));
  };
  return (
    (a.sourceAuditionAnimationRef.current = requestAnimationFrame(O)),
    (E.onended = () => {
      a.sourceAuditionSourceRef.current === E && (s(), v(!1));
    }),
    !0
  );
}
/**
 * The previews of the source as actions without arguments, bound to the state of this drawing.
 * @param {Xen.Props<'rawSourceAsset' | 'waveformMix' | 'setStatus'> & import('../ts/melodic/melodicRoom').PreviewSetup} e
 */
function i9e(e) {
  const t = () => t9e({ audioPreviewRef: e.previewAudioRef }),
    n = (s = !0) =>
      n9e({
        refs: {
          sourceAuditionCtxRef: e.sourceAuditionCtxRef,
          sourceAuditionSourceRef: e.sourceAuditionSourceRef,
          sourceAuditionGainRef: e.sourceAuditionGainRef,
          sourceAuditionStartTimeRef: e.sourceAuditionStartTimeRef,
          sourceAuditionDurationRef: e.sourceAuditionDurationRef,
          sourceAuditionAnimationRef: e.sourceAuditionAnimationRef,
          sourceAuditionModeRef: e.sourceAuditionModeRef
        },
        setPlayheadPosition: e.setPlayheadPosition,
        resetPlayhead: s
      }),
    r = () =>
      JE({
        refs: {
          selectionLoopPreviewCtxRef: e.selectionLoopPreviewCtxRef,
          selectionLoopPreviewSourceRef: e.selectionLoopPreviewSourceRef,
          selectionLoopPreviewGainRef: e.selectionLoopPreviewGainRef,
          selectionLoopPreviewStartTimeRef: e.selectionLoopPreviewStartTimeRef,
          selectionLoopPreviewDurationRef: e.selectionLoopPreviewDurationRef,
          selectionLoopPreviewAnimationRef: e.selectionLoopPreviewAnimationRef
        },
        setSelectionLoopPreviewPlaying: e.setSelectionLoopPreviewPlaying,
        setSelectionLoopPreviewPlayheadSec: e.setSelectionLoopPreviewPlayheadSec
      }),
    a = async () => {
      await r9e({
        rawSourceAsset: e.rawSourceAsset,
        effectiveLoopPreviewSelection: e.effectiveLoopPreviewSelection,
        stopAllForge2Preview: e.stopAllForge2Preview,
        refs: {
          selectionLoopPreviewCtxRef: e.selectionLoopPreviewCtxRef,
          selectionLoopPreviewSourceRef: e.selectionLoopPreviewSourceRef,
          selectionLoopPreviewGainRef: e.selectionLoopPreviewGainRef,
          selectionLoopPreviewStartTimeRef: e.selectionLoopPreviewStartTimeRef,
          selectionLoopPreviewDurationRef: e.selectionLoopPreviewDurationRef,
          selectionLoopPreviewAnimationRef: e.selectionLoopPreviewAnimationRef
        },
        bundle: e.bundle,
        auditionView: e.auditionView,
        audioEngine: e.audioEngine,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        auditionBlendAmount: e.auditionBlendAmount,
        destructiveAudioProfile: e.destructiveAudioProfile,
        warpAudioProfile: e.warpAudioProfile,
        selectionSeamScore: e.selectionSeamScore,
        setSelectionLoopPreviewPlayheadSec: e.setSelectionLoopPreviewPlayheadSec,
        setSelectionLoopPreviewPlaying: e.setSelectionLoopPreviewPlaying,
        setStatus: e.setStatus,
        sourceViewOptions: e.sourceViewOptions
      });
    };
  return {
    stopPreviewAudio: t,
    stopSourceAuditionPreview: n,
    stopSelectionLoopPreview: r,
    startSelectionLoopPreview: a,
    toggleSelectionLoopPreview: async () => {
      await a9e({
        selectionLoopPreviewPlaying: e.selectionLoopPreviewPlaying,
        stopSelectionLoopPreview: r,
        startSelectionLoopPreview: a,
        setStatus: e.setStatus
      });
    },
    startSourceAuditionPreview: async (/** @type {string} */ s, l = 0) =>
      o9e({
        previewMode: s,
        fromPosition: l,
        rawSourceAsset: e.rawSourceAsset,
        refs: {
          sourceAuditionCtxRef: e.sourceAuditionCtxRef,
          sourceAuditionSourceRef: e.sourceAuditionSourceRef,
          sourceAuditionGainRef: e.sourceAuditionGainRef,
          sourceAuditionStartTimeRef: e.sourceAuditionStartTimeRef,
          sourceAuditionDurationRef: e.sourceAuditionDurationRef,
          sourceAuditionAnimationRef: e.sourceAuditionAnimationRef,
          sourceAuditionModeRef: e.sourceAuditionModeRef
        },
        stopPreviewAudio: t,
        stopSelectionLoopPreview: r,
        stopSourceAuditionPreview: n,
        bundle: e.bundle,
        auditionView: e.auditionView,
        audioEngine: e.audioEngine,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        auditionBlendAmount: e.auditionBlendAmount,
        selectionStartSec: e.selectionStartSec,
        selectionDurationSec: e.selectionDurationSec,
        destructiveAudioProfile: e.destructiveAudioProfile,
        warpAudioProfile: e.warpAudioProfile,
        setPlayheadPosition: e.setPlayheadPosition,
        setIsPlaying: e.setIsPlaying
      })
  };
}
function s9e(/** @type {Xen.Props<'setStatus'>} */ e) {
  const t = (s) => e.setStampData(s ? yR(s) : null),
    n = () => {
      (e.setStampScaleX(1),
        e.setStampScaleY(1),
        e.setStampRotation(0),
        e.setStampFlipX(!1),
        e.setStampFlipY(!1),
        e.setStatus("Stamp transformation reset."));
    };
  return {
    resetStampTransforms: n,
    clearStampAndRestoreWorkflow: (s = "Stamp cleared.") => {
      ((e.isStampSelectingRef.current = !1),
        e.setStampSelStart(null),
        (e.stampSelEndRef.current = null),
        t(null),
        e.setStampPhase("idle"),
        e.setEraseMode(e.stampLoadedModeRef.current === "erase"),
        (e.stampArrowHoldRef.current = {}),
        e.setStatus(s));
    },
    loadStampForPlacement: (s, l) => {
      (t(s),
        e.setStampPhase("stamping"),
        n(),
        (e.stampLoadedModeRef.current = l?.loadedFromMode ?? (e.eraseMode ? "erase" : "positive")),
        l?.autoReturnToPositive && e.setEraseMode(!1),
        l?.status && e.setStatus(l.status));
    },
    getStampArrowDelta: (s, l) => {
      const c = typeof performance < "u" ? performance.now() : Date.now();
      if (!s.repeat || !(l in e.stampArrowHoldRef.current))
        return ((e.stampArrowHoldRef.current[l] = c), 0.004);
      const d = c - e.stampArrowHoldRef.current[l];
      return d >= 6e3 ? 0.06 : d >= 4e3 ? 0.03 : d >= 2e3 ? 0.015 : 0.004;
    },
    getEffectiveStampIntensity: () =>
      e.eraseMode || e.stampLoadedModeRef.current === "erase" ? 1 : 0.25
  };
}
/** Gain of a track bus for its volume; 1 = the sound as it was rendered. */
function __mlTrackFaderValue(/** @type {Xen.LoopPlayback | null} */ playing, /** @type {string} */ trackId) {
  const volume = (/** @type {Map<string, number> | undefined} */ volumes) => {
    const raw = volumes?.get(trackId);
    return Number.isFinite(raw) ? Math.max(0, Math.min(1, /** @type {number} */ (raw))) : 0.8;
  };
  // Stems are rendered at 0.8. Live Nodal voices bring the volume they started with; a voice started at 0 stays silent.
  const rendered = playing?.voicedTrackVolumes ? volume(playing.voicedTrackVolumes) : 0.8;
  return rendered > 0 ? volume(playing?.liveTrackVolumes) / rendered : 1;
}
function __mlApplyLiveSolo(/** @type {string | null} */ id, enabledIds = /** @type {string[] | null} */ (null)) {
  const playing = b9e();
  if (!playing?.stemGains) return false;
  const enabled = enabledIds ? new Set(enabledIds) : playing.liveEnabledIds;
  if (enabledIds) playing.liveEnabledIds = enabled;
  const now = playing.ctx.currentTime;
  for (const [trackId, gain] of playing.stemGains) {
    const isActive =
      id !== null
        ? trackId === id
        : trackId === "__drums__"
          ? playing.drumMonitorExplicit || __mlDrumsAudible
          : enabled.has(trackId);
    const target = isActive
      ? trackId === "__drums__"
        ? 1
        : __mlTrackFaderValue(playing, trackId)
      : 0;
    if (typeof gain.gain.cancelAndHoldAtTime === "function") gain.gain.cancelAndHoldAtTime(now);
    else {
      const current = Math.max(0, Math.min(1.25, gain.gain.value));
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(current, now);
    }
    gain.gain.linearRampToValueAtTime(target, now + 0.014);
  }
  return true;
}
function __mlSetLiveTrackVolume(/** @type {string} */ trackId, /** @type {number} */ value) {
  const playing = b9e();
  if (!playing?.stemGains?.has(trackId)) return false;
  if (!(typeof value === "number" && Number.isFinite(value))) return false;
  playing.liveTrackVolumes.set(trackId, Math.max(0, Math.min(1, value)));
  // Include the current solo state; avoid recalculating any stem buffer.
  return __mlApplyLiveSolo(__mlSoloTrackId);
}
function __mlToggleDrums(/** @type {boolean} */ enabled) {
  __mlDrumsAudible = !!enabled;
  const playing = b9e();
  if (!playing?.stemGains) return false;
  __mlFadeGain(
    playing.stemGains.get("__drums__"),
    (playing.drumMonitorExplicit || __mlDrumsAudible) && __mlSoloTrackId === null ? 1 : 0,
    playing.ctx.currentTime
  );
  return true;
}
function __mlSubscribe(/** @type {import('../ts/runtime/react').SetState<string>} */ e) {
  __mlPhaseListeners.add(e);
  e(__mlPhase);
  return () => __mlPhaseListeners.delete(e);
}
function L$(/** @type {BaseAudioContext} */ e, t, n, r) {
  const a = e.createBufferSource();
  return (
    (a.buffer =
      globalThis.__xenLoopSeam?.(t.renderedBuffer, 0, Math.max(0.05, t.totalDurationSec)) ??
      t.renderedBuffer),
    (a.loop = !0),
    (a.loopStart = 0),
    (a.loopEnd = Math.max(0.05, t.totalDurationSec)),
    a.connect(t.master),
    a.start(r, n),
    Mx(a),
    a
  );
}
function S9e() {
  return iv !== null;
}
/** Jumps to a unit of the sounding loop. @param {number} e */
function v9e(e) {
  const t = iv;
  if (!t) return !1;
  if (t.nodalTransport) return t.nodalTransport.seek(e);
  const n = Math.max(1, t.totalSteps),
    r = ((e % n) + n) % n,
    a = t.totalDurationSec > 0 ? (r / n) * t.totalDurationSec : 0,
    o = t.ctx.currentTime,
    s = o + 0.012;
  (t.stemSources ?? [t.source]).filter(Boolean).forEach((source) => {
    try {
      source.stop(o);
    } catch {}
    try {
      source.disconnect();
    } catch {}
    h9e(source);
  });
  t.master.gain.cancelScheduledValues(o);
  t.master.gain.setValueAtTime(Math.max(1e-4, t.master.gain.value || 0.82), o);
  t.master.gain.linearRampToValueAtTime(1e-4, o + 0.005);
  t.master.gain.linearRampToValueAtTime(0.82, s + 0.012);
  if (t.stemBuffers) __mlLaunchStemSources(t, a, s);
  else t.source = L$(t.ctx, t, a, s);
  return (
    (t.startTime = s),
    (t.loopOffsetSec = a),
    t.playheadCallback?.(r),
    t.globalPlayheadCallback?.(Math.max(0, Math.min(1, a / Math.max(0.001, t.totalDurationSec)))),
    !0
  );
}
function E9e(e) {
  const { materialName: t, rendered: n } = e;
  return {
    nextMaterialName: t || n.safeName,
    nextRole: "loop",
    nextBars: n.bars,
    nextSourceView: "synesthetic",
    nextSecondaryView: "harmonic",
    nextViewBlend: 0.26
  };
}
async function B9e(/** @type {Xen.Props<'materialExport' | 'loopComposer'>} */ e) {
  ULe("legacy");
  const t = await VR(e),
    n = I9e({
      material: {
        name: e.materialExport.name,
        role: e.materialExport.role,
        bpm: e.materialExport.bpm
      },
      loopComposer: e.loopComposer,
      rendered: t,
      handoff: e.activeHandoffProfile,
      referenceBpm: e.referenceBpm
    }),
    r = $M(e.materialExport.adapterId, Ly(n, t.blob, e.canonicalProducer));
  let /** @type {Xen.MaterialEntry} */ a;
  try {
    // An editable Melodic project is NOT the exported snapshot. The actual WAV blob must be durable
    // before its Root Follow membership (a localStorage reference) can be published.
    a = await __registerDurableMaterial(r);
  } catch (error) {
    e.setStatus(
      "Melodic Loop snapshot NOT saved [" +
        (error?.stage ?? "export") +
        "/" +
        (error?.name ?? "Error") +
        "]: " +
        String(error?.message ?? error) +
        " · Root Follow assignment cancelled."
    );
    throw error;
  }
  (e.materialExport.rootFollowPreferred &&
    ri("rootFollowBankMembership", {
      entryId: a.id,
      enabled: !0,
      config: __mlNodalRflConfig(e.loopComposer)
    }),
    e.setStatus(
      e.materialExport.rootFollowPreferred
        ? `Melodic Loop sent to Xensonar via ${e.selectedAdapterName} · ${__mlRflRouteLabel(e.loopComposer)}.`
        : `Melodic Loop sent to Xensonar via ${e.selectedAdapterName}.`
    ));
  /* ROOM4-03: the same durable material, laid on a new Multitrack track at the render tempo. */ if (
    e.materialExport.toMultitrack
  ) {
    const bpm = Number(e.materialExport.bpm) || null;
    await globalThis.__XenMultitrackInbox.add({
      materialId: a.id,
      name: a.name || e.materialExport.name,
      origin: "melodic-loop",
      sourceBpm: bpm,
      tempoSource: bpm ? "known" : "none",
      tempoConfidence: 1,
      offsetSec: 0
    });
    e.setStatus(
      "Melodic Loop sent to Multitrack · new track" +
        (bpm ? " · " + bpm + " BPM" : "") +
        " · open Room IV."
    );
  }
}
async function D9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'>} */ e) {
  const transfer = __f334CreateTransfer(e.loopComposer, e.materialExport);
  QLe(transfer);
  e.onRequestModeChange?.("experimental");
  e.setStatus(
    "Carrier figure ready for Spectral Forge · " +
      transfer.bars +
      " bars · " +
      transfer.beatsPerBar +
      "/4 · " +
      transfer.bpm +
      " BPM"
  );
}
async function N9e(/** @type {Xen.Props<'setStatus' | 'materialExport'>} */ e) {
  const t = await VR(/** @type {any} */ (e));
  e.stopAllForge2Preview("Transferring Melodic Loop to the Wave/Material canvas …");
  const n = new File([t.blob], t.fileName, { type: t.blob.type || "audio/wav" }),
    r = await Cg(n, (i) => e.setStatus(`Decoding source ${(i * 100).toFixed(0)}%`)),
    a = Math.min(Math.max(1, r.importDurationSec), r.originalDuration);
  (e.setPendingImageImport(null),
    e.setRawSourceAsset(r),
    e.setSelectionStartSec(0),
    e.setSelectionDurationSec(a));
  const o = E9e({ materialName: e.materialExport.name, rendered: t });
  (e.setMaterialExport((i) => ({
    ...i,
    name: o.nextMaterialName,
    role: o.nextRole,
    bars: __xenAudioMaterialBars(o.nextBars)
  })),
    e.setLastAutoCorrect(null),
    e.setSourceView(o.nextSourceView),
    e.setSecondaryView(o.nextSecondaryView),
    e.setViewBlend(o.nextViewBlend),
    await e.applySelection(r, 0, a),
    e.setActiveWorkspace("wave-material"),
    e.setStatus("Melodic Loop is now ready in SyntheticForge."));
}
/**
 * Silence before the next preview: everything stops, the playheads go back.
 * @param {{ actions: import('../ts/melodic/melodicRoom').PlaybackControls, statusMessage?: string }} e
 */
function Jd(e) {
  const { actions: t, statusMessage: n = "Preview stopped." } = e;
  (xt.stop(),
    t.stopPreviewAudio(),
    hS(),
    t.stopSelectionLoopPreview(),
    t.stopSourceAuditionPreview?.(!1),
    t.setIsPlaying(!1),
    t.setPlayheadPosition(0),
    t.setClipPreviewStep(null),
    t.setStatus(n));
}
/** The picture of the Forge together with drums and tracks. @param {Xen.Props<'spectralData' | 'materialExport' | 'loopComposer' | 'drumComputer'> & { actions: import('../ts/melodic/melodicRoom').PlaybackControls, grooveMachine: import('../ts/melodic/melodicRoom').GrooveSettings, withDrums: boolean, trackMode?: import('../ts/melodic/melodicRoom').TracksAlong, loopDurationSec: number }} e */
async function O9e(e) {
  const {
    withDrums: t,
    trackMode: n = "visible",
    spectralData: r,
    synthMode: a,
    waveformMix: o,
    loopDurationSec: i,
    materialExport: s,
    loopComposer: l,
    grooveMachine: c,
    drumComputer: d,
    actions: p
  } = e;
  try {
    Jd({ actions: p, statusMessage: "Starting Material Track with Groove ..." });
    const f = (
      n === "visible" ? l.activeTrackIds : l.tracks.filter((y) => y.enabled).map((y) => y.id)
    ).filter((y) => Bo(l, y)?.enabled);
    p.setIsPlaying(!0);
    const b = () => {
        (p.setIsPlaying(!1),
          p.setPlayheadPosition(0),
          hS(),
          p.setClipPreviewStep(null),
          p.setStatus(
            t ? "Material Track + Groove stopped." : "Material Track + Clip Tracks stopped."
          ));
      },
      g = 10 / Math.max(0.05, i);
    (await xt.play(r, a, o, 0, p.setPlayheadPosition, b, void 0, {
      beatGuideAudible: s.beatGuideAudible,
      beatGuideVolume: s.beatGuideVolume,
      bars: s.bars,
      guideSegments: s.guideSegments,
      guideMarkers: s.guideMarkers,
      loopPreview: s.loopPreview,
      loopDurationSec: i,
      playbackRate: g
    }),
      await hh({
        composer: l,
        bpm: s.bpm,
        bars: l.bars,
        trackIds: f,
        drumPattern: t && !d.useCustom ? c.drumPattern : void 0,
        drumKit: t ? c.drumKit : void 0,
        drumLevel: t ? 0.9 : void 0,
        customDrumPattern: t && d.useCustom ? d : null,
        drumLaneKitOverrides: t ? c.drumLaneKitOverrides : void 0,
        drumLaneSettings: t ? c.drumLaneSettings : void 0,
        onPlayhead: (y) => p.setClipPreviewStep(y),
        onEnded: () => {
          p.setClipPreviewStep(null);
        }
      }),
      p.setStatus(
        t
          ? "Previewed Material Track with drums + Clip Tracks."
          : "Previewed Material Track with Clip Tracks."
      ));
  } catch (f) {
    (console.error("[xensonar][forge2][material-groove-preview]", f),
      Jd({
        actions: p,
        statusMessage: `Material/Groove preview failed: ${f instanceof Error ? f.message : String(f)}`
      }));
  }
}
async function _9e(/** @type {Xen.Props<'loopComposer' | 'materialExport' | 'drumComputer'> & { actions: import('../ts/melodic/melodicRoom').PlaybackControls, grooveMachine: import('../ts/melodic/melodicRoom').GrooveSettings, withTracks?: import('../ts/melodic/melodicRoom').TracksAlong }} */ e) {
  const {
    withTracks: t = "none",
    loopComposer: n,
    materialExport: r,
    grooveMachine: a,
    drumComputer: o,
    actions: i
  } = e;
  let /** @type {number | null} */ token = null;
  try {
    Jd({ actions: i, statusMessage: "Starting drum preview ..." });
    const s =
      t === "visible"
        ? n.activeTrackIds.filter((l) => Bo(n, l)?.enabled)
        : t === "enabled"
          ? n.tracks.filter((l) => l.enabled).map((l) => l.id)
          : [];
    const started = await hh({
      composer: t === "none" ? { ...n, notes: [], tracks: [], activeTrackIds: [] } : n,
      drumPreviewOnly: t === "none",
      onToken: (value) => {
        token = value;
      },
      bpm: r.bpm,
      bars: n.bars,
      trackIds: s,
      drumPattern: o.useCustom ? void 0 : a.drumPattern,
      drumKit: a.drumKit,
      drumLevel: 0.92,
      drumMonitorEnabled: !0,
      customDrumPattern: o.useCustom ? o : null,
      drumLaneKitOverrides: a.drumLaneKitOverrides,
      drumLaneSettings: a.drumLaneSettings,
      loop: !0,
      onPlayhead: (l) => i.setClipPreviewStep(l),
      onEnded: () => {
        (i.setClipPreviewStep(null),
          i.setStatus(t === "none" ? "Drum preview stopped." : "Groove preview stopped."));
      }
    });
    if (!started || token === null || !uP(token)) return false;
    i.setStatus(
      t === "none"
        ? "Drum Pattern is running in the preview loop."
        : "Drums with Clip Tracks are running in the preview loop."
    );
  } catch (s) {
    if (token !== null && !uP(token)) return false;
    (console.error("[xensonar][forge2][drum-preview]", s),
      i.setClipPreviewStep(null),
      i.setStatus(`Drum preview failed: ${s instanceof Error ? s.message : String(s)}`));
  }
}
async function z9e(/** @type {Xen.Props<'loopComposer' | 'materialExport' | 'drumComputer'> & { actions: import('../ts/melodic/melodicRoom').PlaybackControls, grooveMachine: import('../ts/melodic/melodicRoom').GrooveSettings, startStep?: number }} */ e) {
  const { loopComposer: t, materialExport: n, actions: r } = e;
  let /** @type {number | null} */ a = null;
  try {
    Jd({ actions: r, statusMessage: "Starting loop preview of active instruments ..." });
    const o = t.tracks.filter((i) => i.enabled).map((i) => i.id),
      i = await hh({
        composer: t,
        bpm: n.bpm,
        bars: t.bars,
        trackIds: o,
        ...__mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, e.grooveMachine, e.drumComputer),
        loop: !0,
        startStep: e.startStep,
        onPlayhead: (l) => r.setClipPreviewStep(l),
        onToken: (l) => {
          a = l;
        },
        onPhase: __mlSetPhase
      });
    i &&
      a !== null &&
      uP(a) &&
      (void __mlRefreshLiveDrumStem({
        composer: t,
        bpm: n.bpm,
        bars: t.bars,
        trackIds: o,
        loop: true,
        ...__mlCanonicalDrumSpec(__mlSharedDrumMachine.snapshot, e.grooveMachine, e.drumComputer)
      }).catch((err) => console.error("[ml drum ready reconciliation]", err)),
      r.setStatus(
        Number.isFinite(e.startStep)
          ? `Playing from step ${/** @type {number} */ (e.startStep).toFixed(2)}.`
          : "Active instruments are running in the preview loop."
      ));
  } catch (o) {
    if (a === null || uP(a)) {
      (__mlSetPhase("idle"),
        r.setClipPreviewStep(null),
        r.setStatus(
          `Preview of active instruments failed: ${o instanceof Error ? o.message : String(o)}`
        ));
    }
    console.error("[xensonar][forge2][enabled-track-preview]", o);
  }
}
async function j9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'> & { actions: import('../ts/melodic/melodicRoom').PlaybackControls, trackId: string, presetId: string }} */ e) {
  const { trackId: t, presetId: n, loopComposer: r, materialExport: a, actions: o } = e;
  try {
    Jd({ actions: o, statusMessage: "Previewing instrument selection ..." });
    const i = $n(r),
      s = i.tracks.find((d) => d.id === t);
    if (!s) throw new Error("Track not found");
    ((s.instrumentPreset = n),
      (s.enabled = !0),
      __mlSelectScatteredTrackVoice(i, t),
      (i.selectedTrackId = t),
      (i.activeTrackIds = Array.from(new Set([...i.activeTrackIds, t]))));
    const l = i.notes.find((d) => d.trackId === t),
      c = pr(
        i,
        l
          ? { ...l, id: `audition-${t}` }
          : {
              id: `audition-${t}`,
              trackId: t,
              channelIndex: Math.max(
                0,
                Math.min(i.pitchSteps.length - 1, Math.floor(i.pitchSteps.length * 0.45))
              ),
              lineId:
                i.pitchLines[
                  Math.max(
                    0,
                    Math.min(i.pitchLines.length - 1, Math.floor(i.pitchLines.length * 0.45))
                  )
                ]?.id,
              octaveOffset: 0,
              startUnit: 0,
              durationUnits: Math.max(1.5, i.stepsPerBar / 2),
              fadeInUnits: 0,
              fadeOutUnits: Math.max(0.5, i.stepsPerBar / 6),
              velocity: 0.92
            }
      );
    ((i.notes = [c]),
      (i.selectedNoteId = c.id),
      await hh({
        composer: i,
        bpm: a.bpm,
        bars: i.bars,
        trackIds: [t],
        noteId: c.id,
        onPlayhead: (d) => o.setClipPreviewStep(d),
        onEnded: () => {
          (o.setClipPreviewStep(null), o.setStatus("Instrument selection previewed."));
        }
      }),
      o.setStatus("Instrument selection is playing."));
  } catch (i) {
    (console.error("[xensonar][forge2][instrument-audition]", i),
      o.setClipPreviewStep(null),
      o.setStatus(`Instrument preview failed: ${i instanceof Error ? i.message : String(i)}`));
  }
}
async function G9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'> & { actions: import('../ts/melodic/melodicRoom').PlaybackControls, trackId: string }} */ e) {
  const { trackId: t, loopComposer: n, materialExport: r, actions: a } = e;
  try {
    (Jd({ actions: a, statusMessage: "Starting track preview ..." }),
      await hh({
        composer: n,
        bpm: r.bpm,
        bars: n.bars,
        trackIds: [t],
        onPlayhead: (o) => a.setClipPreviewStep(o),
        onEnded: () => {
          (a.setClipPreviewStep(null), a.setStatus("Track preview ended."));
        }
      }),
      a.setStatus("Track previewed."));
  } catch (o) {
    (console.error("[xensonar][forge2][track-preview]", o),
      a.setClipPreviewStep(null),
      a.setStatus(`Track preview failed: ${o instanceof Error ? o.message : String(o)}`));
  }
}
function H9e(/** @type {import('../ts/melodic/melodicRoom').PlaybackControls} */ e, t = "Preview stopped.") {
  Jd({ actions: e, statusMessage: t });
}
async function V9e(e) {
  return O9e(e);
}
async function W9e(e) {
  return _9e(e);
}
async function q9e(e) {
  return G9e(e);
}
async function Q9e(e) {
  return j9e(e);
}
async function U9e(e) {
  return z9e(e);
}
async function K9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'>} */ e) {
  (e.setBusy(!0), e.setStatus("Rendering Melodic Loop for Xensonar ..."));
  try {
    await B9e({
      loopComposer: e.loopComposer,
      materialExport: e.materialExport,
      activeHandoffProfile: e.activeHandoffProfile,
      referenceBpm: e.referenceBpm,
      selectedAdapterName: e.selectedAdapterName,
      canonicalProducer: e.canonicalProducer,
      setStatus: e.setStatus
    });
  } catch (t) {
    (console.error("[xensonar][melodic-loop][export]", t),
      e.setStatus(`Melodic Loop export failed: ${t instanceof Error ? t.message : String(t)}`));
  } finally {
    e.setBusy(!1);
  }
}
async function $9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'>} */ e) {
  (e.setBusy(!0), e.setStatus("Preparing Melodic carrier figure for Spectral Forge …"));
  try {
    await D9e({
      loopComposer: e.loopComposer,
      materialExport: e.materialExport,
      onRequestModeChange: e.onRequestModeChange,
      setStatus: e.setStatus
    });
  } catch (t) {
    (console.error("[xensonar][melodic-loop][forge1-export]", t),
      e.setStatus(
        `Melodic Loop handoff to SpectralForge failed: ${t instanceof Error ? t.message : String(t)}`
      ));
  } finally {
    e.setBusy(!1);
  }
}
async function X9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'>} */ e) {
  (e.setBusy(!0), e.setStatus("Rendering Melodic Loop inside SyntheticForge ..."));
  try {
    if (e.destination === "spectral") {
      await __mlSendRenderedAudioToSpectral(e);
      return;
    }
    if (e.destination === "audio-import") {
      await __mlSendRawToAudioImport(e);
      return;
    }
    (await N9e({
      loopComposer: e.loopComposer,
      materialExport: e.materialExport,
      stopAllForge2Preview: e.stopAllForge2Preview,
      setPendingImageImport: e.setPendingImageImport,
      setRawSourceAsset: e.setRawSourceAsset,
      setSelectionStartSec: e.setSelectionStartSec,
      setSelectionDurationSec: e.setSelectionDurationSec,
      setMaterialExport: e.setMaterialExport,
      setLastAutoCorrect: e.setLastAutoCorrect,
      setSourceView: e.setSourceView,
      setSecondaryView: e.setSecondaryView,
      setViewBlend: e.setViewBlend,
      applySelection: e.applySelection,
      setActiveWorkspace: e.setActiveWorkspace,
      setStatus: e.setStatus
    }),
      e.setSourcePreviewMode("sourceWindow"));
  } catch (t) {
    (console.error("[xensonar][melodic-loop][forge2-export]", t),
      e.setStatus(
        `Melodic Loop handoff inside SyntheticForge failed: ${t instanceof Error ? t.message : String(t)}`
      ));
  } finally {
    e.setBusy(!1);
  }
}
async function Y9e(/** @type {Xen.Props<'loopComposer' | 'materialExport'>} */ e) {
  try {
    e.stopAllForge2Preview("Starting clip preview ...");
    const t =
        e.mode === "selected-note" && e.noteOverride
          ? {
              ...e.loopComposer,
              selectedNoteId: e.noteOverride.id,
              selectedTrackId: e.noteOverride.trackId,
              notes: e.loopComposer.notes.map((o) =>
                o.id === e.noteOverride?.id ? { ...e.noteOverride } : o
              )
            }
          : e.loopComposer,
      r = (
        e.mode === "selected-track"
          ? [t.selectedTrackId]
          : e.mode === "visible-tracks"
            ? t.activeTrackIds
            : t.tracks.filter((o) => o.enabled).map((o) => o.id)
      ).filter((o) => Bo(t, o)?.enabled),
      a = e.mode === "selected-note" ? t.selectedNoteId : null;
    if (e.mode === "selected-note" && !a) {
      e.setStatus("No note selected.");
      return;
    }
    if (e.mode !== "selected-note" && r.length === 0) {
      e.setStatus("No active track for preview.");
      return;
    }
    (e.setClipPreviewStep(null),
      await hh({
        composer: t,
        bpm: e.materialExport.bpm,
        bars: t.bars,
        trackIds: r,
        noteId: a,
        onPlayhead: (o) => e.setClipPreviewStep(o),
        onEnded: () => {
          (e.setClipPreviewStep(null), e.setStatus("Clip preview stopped."));
        }
      }),
      e.setStatus(
        e.mode === "selected-note"
          ? "Selected note previewed."
          : e.mode === "selected-track"
            ? "Active track previewed."
            : e.mode === "visible-tracks"
              ? "Visible tracks previewed."
              : "All active tracks previewed."
      ));
  } catch (t) {
    (console.error("[xensonar][forge2][clip-preview]", t),
      e.setClipPreviewStep(null),
      e.setStatus(`Clip preview failed: ${t instanceof Error ? t.message : String(t)}`));
  }
}
/** @param {Xen.Props<'loopComposer' | 'materialExport' | 'spectralData'>} e */
/**
 * All playing and sending of the loop as actions of the room.
 * @param {Xen.Props<'spectralData' | 'waveformMix' | 'loopComposer' | 'materialExport' | 'drumComputer' | 'setStatus'> & { forge2PreviewActions: import('../ts/melodic/melodicRoom').PlaybackControls, grooveMachine: import('../ts/melodic/melodicRoom').GrooveSettings }} e
 */
function J9e(e) {
  const t = (f = "Preview stopped.") => H9e(e.forge2PreviewActions, f),
    audioHandoff = (destination = "canonical") =>
      X9e({
        destination,
        onRequestModeChange: e.onRequestModeChange,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        stopAllForge2Preview: t,
        setPendingImageImport: e.setPendingImageImport,
        setRawSourceAsset: e.setRawSourceAsset,
        setSelectionStartSec: e.setSelectionStartSec,
        setSelectionDurationSec: e.setSelectionDurationSec,
        setMaterialExport: e.setMaterialExport,
        setLastAutoCorrect: e.setLastAutoCorrect,
        setSourceView: e.setSourceView,
        setSecondaryView: e.setSecondaryView,
        setViewBlend: e.setViewBlend,
        applySelection: e.applySelection,
        setActiveWorkspace: e.setActiveWorkspace,
        setSourcePreviewMode: e.setSourcePreviewMode,
        setBusy: e.setBusy,
        setStatus: e.setStatus
      });
  return {
    stopAllForge2Preview: t,
    startMaterialGroovePreview: async (/** @type {boolean} */ f, /** @type {import('../ts/melodic/melodicRoom').TracksAlong} */ b = "visible") =>
      V9e({
        withDrums: f,
        trackMode: b,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        loopDurationSec: e.loopDurationSec,
        materialExport: e.materialExport,
        loopComposer: e.loopComposer,
        grooveMachine: e.grooveMachine,
        drumComputer: e.drumComputer,
        actions: e.forge2PreviewActions
      }),
    startDrumPreview: async (/** @type {import('../ts/melodic/melodicRoom').TracksAlong} */ f = "none") =>
      W9e({
        withTracks: f,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        grooveMachine: e.grooveMachine,
        drumComputer: e.drumComputer,
        actions: e.forge2PreviewActions
      }),
    startSpecificTrackPreview: async (/** @type {string} */ f) =>
      q9e({
        trackId: f,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        actions: e.forge2PreviewActions
      }),
    previewTrackInstrumentSelection: async (/** @type {string} */ f, /** @type {string} */ b) =>
      Q9e({
        trackId: f,
        presetId: b,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        actions: e.forge2PreviewActions
      }),
    startEnabledTracksPreview: async (/** @type {{ startStep?: number } | undefined} */ opts) =>
      U9e({
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        grooveMachine: e.grooveMachine,
        drumComputer: e.drumComputer,
        actions: e.forge2PreviewActions,
        startStep: opts?.startStep
      }),
    getMelodicLoopRenderPayload: async () =>
      VR({ loopComposer: e.loopComposer, materialExport: e.materialExport }),
    handleLoopComposerExport: async (preferRoot) =>
      K9e({
        loopComposer: e.loopComposer,
        materialExport: {
          ...e.materialExport,
          rootFollowPreferred: preferRoot === true,
          toMultitrack: preferRoot === "multitrack"
        },
        activeHandoffProfile: e.activeHandoffProfile,
        referenceBpm: e.referenceBpm,
        selectedAdapterName: e.selectedAdapterName,
        canonicalProducer: e.canonicalProducer,
        setBusy: e.setBusy,
        setStatus: e.setStatus
      }),
    handleLoopComposerExportToForge1: async () =>
      __mlContainsNodalTracks(e.loopComposer)
        ? audioHandoff("spectral")
        : $9e({
            loopComposer: e.loopComposer,
            materialExport: e.materialExport,
            onRequestModeChange: e.onRequestModeChange,
            setBusy: e.setBusy,
            setStatus: e.setStatus
          }),
    handleLoopComposerSendRawToAudioImport: () => audioHandoff("audio-import"),
    handleLoopComposerExportToForge2: audioHandoff,
    startComposerPreviewMode: async (f, b) =>
      Y9e({
        mode: f,
        noteOverride: b?.noteOverride,
        loopComposer: e.loopComposer,
        materialExport: e.materialExport,
        stopAllForge2Preview: t,
        setClipPreviewStep: e.forge2PreviewActions.setClipPreviewStep,
        setStatus: e.setStatus
      })
  };
}
/* ML-SAVE-01: project titles belong to project records, independently of material/composition names. */
/**
 * Names are unique, whatever their case. Nothing is saved here.
 * @param {import('../ts/melodic/melodicRoom').ProjectSaveWish | null | undefined} request
 * @param {import('../ts/melodic/melodicRoom').MelodicProject[]} projects
 * @param {string} selectedId
 * @returns {import('../ts/melodic/melodicRoom').ProjectSaveChoice}
 */
function __mlProjectSaveRequest(request, projects, selectedId) {
  if (request?.mode !== "new" && request?.mode !== "update")
    return { ok: false, reason: "Choose how to save this project." };
  const name = typeof request?.name === "string" ? request.name.trim().slice(0, 100) : "";
  if (!name) return { ok: false, reason: "Enter a project name." };
  const current =
    request.mode === "update" ? projects.find((project) => project.id === selectedId) : null;
  if (request.mode === "update" && !current)
    return { ok: false, reason: "Choose a saved project to update, or save as a new project." };
  if (
    projects.some(
      (project) =>
        project.id !== current?.id &&
        project.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase()
    )
  )
    return {
      ok: false,
      reason:
        "A project with this name already exists. Choose another name, or load that project to update it."
    };
  return { ok: true, name, current };
}
function Z9e(/** @type {Xen.Props<'loopComposer' | 'setStatus'> & import('../ts/melodic/melodicRoom').ProjectDesk} */ e) {
  function t(/** @type {string} */ l) {
    if (!l) {
      e.setSelectedMelodicProjectId("");
      return;
    }
    const c = e.melodicProjectChoices.find((b) => b.id === l);
    if (!c) return;
    const d = XM({
      patternVariantsRef: e.loopPatternVariantsRef,
      patternLinksRef: e.loopPatternLinksRef
    });
    e.pushLoopComposerUndo(
      mS({
        composer: e.loopComposer,
        patternVariants: d.variants,
        patternLinks: d.links,
        selectedMelodicProjectId: e.selectedMelodicProjectId
      })
    );
    const p = _7(c.project.composer, c.project.patternVariants, c.project.patternLinks),
      f = pqe({ variants: c.project.patternVariants, links: c.project.patternLinks });
    (e.setLoopComposer(p),
      hu({
        stores: f,
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      }),
      e.setSelectedMelodicProjectId(c.id),
      e.setSelectedLoopNoteIds(p.selectedNoteId ? [p.selectedNoteId] : []),
      e.setStatus(`${c.name} loaded.`));
  }
  function n() {
    const l = XM({
      patternVariantsRef: e.loopPatternVariantsRef,
      patternLinksRef: e.loopPatternLinksRef
    });
    e.pushLoopComposerUndo(
      mS({
        composer: e.loopComposer,
        patternVariants: l.variants,
        patternLinks: l.links,
        selectedMelodicProjectId: e.selectedMelodicProjectId
      })
    );
    const c = iB(e.loopComposer);
    (e.setLoopComposer(c.composer),
      hu({
        stores: { variants: c.patternVariants, links: c.patternLinks },
        patternVariantsRef: e.loopPatternVariantsRef,
        patternLinksRef: e.loopPatternLinksRef,
        setLoopPatternVariants: e.setLoopPatternVariants,
        setLoopPatternLinks: e.setLoopPatternLinks
      }),
      e.setSelectedMelodicProjectId(""),
      e.setSelectedLoopNoteIds([]),
      e.setStatus(
        "Melodic Forge cleared. Patterns A, B, and C now start from the same state and diverge only when edited."
      ));
  }
  async function r(/** @type {import('../ts/melodic/melodicRoom').ProjectSaveWish} */ request) {
    if (__mlSavedProjectsStorageStatus().protected) {
      const reason =
        "Melodic save blocked: unreadable library preserved. Export your workspace to protect it before recovery.";
      e.setStatus(reason);
      return { ok: false, reason };
    }
    const choice = __mlProjectSaveRequest(
      request,
      e.savedMelodicProjects,
      e.selectedMelodicProjectId
    );
    if (!choice.ok) {
      e.setStatus(choice.reason);
      return choice;
    }
    const l = e.syncVisiblePatternStores(),
      c = choice.current,
      d = c?.id ?? `melodic-project-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      p = choice.name,
      f = {
        id: d,
        name: p,
        composer: $n(e.loopComposer),
        patternVariants: Bi(l.variants),
        patternLinks: Di(l.links),
        origin: c?.origin ?? "browserLocal",
        sourcePackageId: c?.sourcePackageId ?? null,
        syncState: c?.origin === "importedPackage" ? "modifiedSinceImport" : "localOnly",
        contentHash: YS({
          composer: e.loopComposer,
          patternVariants: l.variants,
          patternLinks: l.links
        })
      };
    const next = [...e.savedMelodicProjects.filter((y) => y.id !== d), f].sort((y, x) =>
      y.name.localeCompare(x.name)
    );
    const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
    if (__xmem02c?.active()) {
      try {
        await __xmem02c.commit({
          projects: next,
          expectedProjects: e.savedMelodicProjects,
          description: "Melodic UI Save"
        });
      } catch (err) {
        const reason = "IDB save not confirmed: " + String(err?.message || err);
        e.setStatus(reason);
        return { ok: false, reason };
      }
    } else if (!G7(next)) {
      const reason =
        "Project could not be saved to browser storage. Existing projects remain selected.";
      e.setStatus(reason);
      return { ok: false, reason };
    }
    (e.setSavedMelodicProjects(next),
      e.setSelectedMelodicProjectId(d),
      e.setStatus(`${p} saved to Presets & Projects.`));
    return { ok: true, id: d, name: p };
  }
  async function a() {
    const l = e.savedMelodicProjects.find((c) => c.id === e.selectedMelodicProjectId);
    if (!l) return;
    const next = e.savedMelodicProjects.filter((d) => d.id !== l.id);
    const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
    if (__xmem02c && __xmem02c.status().status !== "inactive" && !__xmem02c.active()) {
      e.setStatus("IDB deletion blocked: adapter is not ready; existing project kept.");
      return;
    }
    if (__xmem02c?.active()) {
      try {
        await __xmem02c.commit({
          projects: next,
          expectedProjects: e.savedMelodicProjects,
          description: "Melodic UI Delete"
        });
      } catch (err) {
        e.setStatus("IDB deletion not confirmed: " + String(err?.message || err));
        return;
      }
    }
    e.setSavedMelodicProjects(next);
    e.setSelectedMelodicProjectId("");
    e.setStatus(`${l.name} removed from Presets & Projects.`);
  }
  async function o() {
    const l = e.syncVisiblePatternStores(),
      c =
        e.melodicProjectChoices.find((p) => p.id === e.selectedMelodicProjectId)?.name ??
        "Current working copy",
      { statusMessage: d } = await OQ({
        selectedProjectName: c,
        loopComposer: e.loopComposer,
        patternVariants: l.variants,
        patternLinks: l.links,
        savedMelodicProjects: e.savedMelodicProjects,
        melodicSampleEntries: e.melodicSampleEntries
      });
    e.setStatus(d);
  }
  async function i(/** @type {{ packageLabel?: string } | undefined} */ l) {
    const c = e.syncVisiblePatternStores(),
      d =
        e.melodicProjectChoices.find((f) => f.id === e.selectedMelodicProjectId)?.name ??
        "Current working copy";
    e.setStatus("Preparing workspace package …");
    const p = await NQ({
      selectedProjectName: d,
      packageLabel: l?.packageLabel,
      loopComposer: e.loopComposer,
      patternVariants: c.variants,
      patternLinks: c.links,
      savedMelodicProjects: e.savedMelodicProjects,
      melodicSampleEntries: e.melodicSampleEntries
    });
    return (e.setStatus(`${p.statusMessage} Save link is ready.`), p);
  }
  async function s(/** @type {File} */ l, /** @type {import('../ts/runtime/packageStation').ImportMode} */ c) {
    try {
      await __XenProjectCommitP37.runExclusive(async () => {
        if (__mlSavedProjectsStorageStatus().protected)
          throw new Error(
            "Melodic project library is protected; export and recover the original browser data before import."
          );
        // P3.7: capture the project library BEFORE the asynchronous repository import.
        const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
        const __xenP37RawBefore = window.localStorage.getItem(D7);
        if (__xmem02c?.active()) {
          const persisted = __xmem02c.snapshot();
          if (JSON.stringify(persisted) !== JSON.stringify(e.savedMelodicProjects))
            throw Error("P3.7 stale IDB/React project contents; import refused");
        } else __XenProjectCommitP37.assertBaseline(__xenP37RawBefore, e.savedMelodicProjects);
        const d = await _Q({
          file: l,
          mode: c,
          loopComposer: e.loopComposer,
          savedMelodicProjects: e.savedMelodicProjects
        });
        // P3.7: commit and read back project data BEFORE announcing success or
        // requesting React to apply it. The later useEffect may persist it again.
        /** The library as it was read back after writing. @type {{ projects: any[] }} */
        const __p37Commit = __xmem02c?.active()
          ? await (async () => {
              const next = __XenProjectCommitP37.plan({
                mode: d.mode,
                existing: e.savedMelodicProjects,
                incoming: /** @type {any[]} */ (d.importedProjects),
                reserved: !!d.projectReservationP36,
                mergeReserved: __XenMelodicProjectReservationsP36.applyMerge
              });
              await __xmem02c.commit({
                projects: next,
                expectedProjects: e.savedMelodicProjects,
                description: "P3.7 package project import"
              });
              return { projects: next, stored: true, count: next.length };
            })()
          : __XenProjectCommitP37.commit({
              mode: d.mode,
              existing: e.savedMelodicProjects,
              incoming: /** @type {any[]} */ (d.importedProjects),
              expectedRaw: __xenP37RawBefore,
              readRaw: () => window.localStorage.getItem(D7),
              write: (projects) => G7(projects),
              reserved: !!d.projectReservationP36,
              mergeReserved: __XenMelodicProjectReservationsP36.applyMerge
            });
        e.setSavedMelodicProjects(__p37Commit.projects);
        e.setMelodicSampleEntries(d.refreshedSamples);
        if (d.mode === "replace" || d.mode === "differential") {
          e.setLoopComposer(d.workspaceComposer);
          hu({
            stores: { variants: d.workspaceVariants, links: d.workspaceLinks },
            patternVariantsRef: e.loopPatternVariantsRef,
            patternLinksRef: e.loopPatternLinksRef,
            setLoopPatternVariants: e.setLoopPatternVariants,
            setLoopPatternLinks: e.setLoopPatternLinks
          });
          e.setSelectedMelodicProjectId("");
          e.setSelectedLoopNoteIds(
            d.workspaceComposer.selectedNoteId ? [d.workspaceComposer.selectedNoteId] : []
          );
          e.setActiveWorkspace("microtonal-logic");
          e.applyLogicView("melodic");
        }
        e.setStatus(d.statusMessage);
      }, /** @type {any} */ (window.navigator?.locks));
    } catch (d) {
      (console.error("[xensonar][workspace-archive][import]", d),
        e.setStatus(
          d instanceof Error
            ? `Workspace Package could not be loaded: ${d.message}`
            : "Workspace Package could not be loaded."
        ));
    }
  }
  return {
    loadMelodicProject: t,
    composeMelodicFromScratch: n,
    saveMelodicProject: r,
    deleteMelodicProject: a,
    exportMelodicWorkspaceArchive: o,
    prepareMelodicWorkspaceArchiveDownload: i,
    importMelodicWorkspaceArchive: s
  };
}
async function cg(/** @type {(rows: import('../ts/melodic/melodicRoom').MelodicSample[]) => void} */ e) {
  const t = await gs();
  return (e(t), t);
}
/**
 * Changes one sample of the list on screen, before the database has it.
 * @param {import('../ts/runtime/react').SetState<import('../ts/melodic/melodicRoom').MelodicSample[]>} e
 * @param {string} t
 * @param {(sample: import('../ts/melodic/melodicRoom').MelodicSample) => import('../ts/melodic/melodicRoom').MelodicSample} n
 */
function ZE(e, t, n) {
  e((r) => r.map((a) => (a.id === t ? n(a) : a)));
}
function e7e(/** @type {Xen.Props<'setStatus'> & Pick<import('../ts/melodic/melodicRoom').SampleDesk, 'setMelodicSampleEntries'> & { files: File[] }} */ e) {
  Aee(e.files)
    .then(async () => {
      (await cg(e.setMelodicSampleEntries),
        e.setStatus(
          `${e.files.length} sample${e.files.length === 1 ? "" : "s"} added to the sample database.`
        ));
    })
    .catch((t) => {
      (hr("samples", "upload-melodic-samples", t, { fileCount: e.files.length }),
        e.setStatus("Sample upload failed."));
    });
}
/** @param {Xen.Props<'rawSourceAsset' | 'materialExport' | 'spectralData' | 'waveformMix' | 'warpAudioProfile' | 'setStatus'>} e */
function t7e(e) {
  (async () => {
    const t =
        e.rawSourceAsset && bR(e.rawSourceAsset) ? "source-direct" : e.materialExport.transferMode,
      n = await cS({
        transferMode: t,
        spectralData: e.spectralData,
        synthMode: e.synthMode,
        waveformMix: e.waveformMix,
        rawSourceAsset: e.rawSourceAsset,
        selectionStartSec: e.selectionStartSec,
        selectionDurationSec: e.selectionDurationSec,
        sourceView: e.sourceView,
        activeWorkspace: e.activeWorkspace,
        destructiveProfile: e.destructivePreviewProfile,
        warpProfile: e.warpAudioProfile
      }),
      r =
        (e.rawSourceAsset?.fileName || e.materialExport.name || "spectralforge-sample")
          .replace(/\.[a-z0-9]+$/i, "")
          .replace(/[^a-z0-9äöüß _-]+/gi, "-")
          .trim() || "spectralforge-sample",
      a = Math.max(0, e.selectionStartSec).toFixed(2).replace(".", "-"),
      o = Math.max(e.selectionStartSec + e.selectionDurationSec, 0)
        .toFixed(2)
        .replace(".", "-"),
      i = `${r} ${a}-${o}.wav`;
    await e.registerMelodicSampleFromBlob(n.blob, i, {
      successStatus: `${i} transferred from SpectralForge into the sample database.`,
      failureStatus: "Transfer from SpectralForge failed."
    });
  })().catch((t) => {
    (hr("spectralforge", "import-spectral-selection-as-melodic-sample", t),
      e.setStatus("Transfer from SpectralForge failed."));
  });
}
function n7e(/** @type {Xen.Props<'setStatus'> & import('../ts/melodic/melodicRoom').SampleDesk & { sampleId: string }} */ e) {
  const sample = e.melodicSampleEntries.find((row) => row.id === e.sampleId);
  DP(e.sampleId)
    .then(async (removed) => {
      if (!removed) throw new Error("Sample was not found; no deletion committed");
      const rows = await __xenP23SampleListStrict();
      if (rows.some((row) => row.id === e.sampleId))
        throw new Error("Deleted sample still present in readback");
      e.setMelodicSampleEntries(rows);
      e.setStatus(sample ? `${sample.name} removed from the Sample Database.` : "Sample removed.");
    })
    .catch((error) => {
      hr("samples", "delete-melodic-sample", error, { sampleId: e.sampleId });
      e.setStatus(
        sample
          ? `${sample.name} could not be removed or verified.`
          : "Sample could not be removed or verified."
      );
    });
}
/* No optimistic rename; persistence and strict IDB readback precede success. */
function r7e(/** @type {Xen.Props<'setStatus'> & import('../ts/melodic/melodicRoom').SampleDesk & { sampleId: string, name: string }} */ e) {
  const title = e.name.trim();
  if (!title) {
    e.setStatus("Sample name unchanged: the new title is empty.");
    return;
  }
  const previous = e.melodicSampleEntries.find((row) => row.id === e.sampleId);
  mg(e.sampleId, { name: title })
    .then(async (saved) => {
      if (!saved || saved.id !== e.sampleId || saved.name !== title)
        throw new Error("Rename owner did not confirm the requested update");
      const rows = await __xenP23SampleListStrict();
      if (!rows.some((row) => row.id === e.sampleId && row.name === title))
        throw new Error("Sample rename failed strict readback");
      e.setMelodicSampleEntries(rows);
      e.setStatus(previous ? `${previous.name} renamed to ${title}.` : `${title} saved.`);
    })
    .catch((error) => {
      hr("samples", "rename-melodic-sample", error, { sampleId: e.sampleId });
      e.setStatus(
        previous
          ? `${previous.name}: rename failed or could not be confirmed.`
          : "Sample rename failed or could not be confirmed."
      );
    });
}
function a7e(/** @type {Xen.Props<'setStatus'> & import('../ts/melodic/melodicRoom').SampleDesk & { sampleId: string, baseHz: number }} */ e) {
  const t = e.melodicSampleEntries.find((n) => n.id === e.sampleId);
  mg(e.sampleId, { baseHz: e.baseHz })
    .then(async (result) => {
      if (!result) throw new Error("Sample original pitch not committed");
      await cg(e.setMelodicSampleEntries);
      e.setStatus(
        t ? `${t.name}: assumed original pitch updated.` : "Sample assumed original pitch updated."
      );
    })
    .catch((n) => {
      (hr("samples", "update-melodic-sample-base-hz", n, {
        sampleId: e.sampleId,
        baseHz: e.baseHz
      }),
        e.setStatus(
          t
            ? `${t.name}: original pitch could not be saved.`
            : "Sample original pitch could not be saved."
        ));
    });
}
function o7e(/** @type {Xen.Props<'setStatus'> & import('../ts/melodic/melodicRoom').SampleDesk & { sampleId: string, target: 'pitchEnvelope' | 'volumeEnvelope', field: any }} */ e) {
  const t = e.melodicSampleEntries.find((s) => s.id === e.sampleId),
    n = e.target === "pitchEnvelope" ? "Pitch Envelope" : "Volume Envelope",
    r = e.field
      ? Zr({
          ...e.field,
          interpreterKind: e.target === "pitchEnvelope" ? "pitch-elastic" : "dynamic-fade"
        })
      : null;
  ZE(e.setMelodicSampleEntries, e.sampleId, (s) => ({
    ...s,
    [e.target]: r,
    syncState: s.origin === "importedPackage" ? "modifiedSinceImport" : (s.syncState ?? "localOnly")
  }));
  const a = `${e.sampleId}:${e.target}`,
    o = dP.get(a);
  o != null && window.clearTimeout(o);
  const i = window.setTimeout(() => {
    (dP.delete(a),
      mg(e.sampleId, { [e.target]: r })
        .then((s) => {
          if (!s) {
            e.setStatus(t ? `${t.name}: ${n} could not be saved.` : `${n} could not be saved.`);
            return;
          }
          (ZE(e.setMelodicSampleEntries, e.sampleId, (l) => ({
            ...l,
            volumeEnvelope: s.volumeEnvelope ?? l.volumeEnvelope ?? null,
            pitchEnvelope: s.pitchEnvelope ?? l.pitchEnvelope ?? null,
            syncState: s.syncState ?? l.syncState
          })),
            e.setStatus(t ? `${t.name}: ${n} saved.` : `${n} saved.`));
        })
        .catch((s) => {
          (hr("samples", "save-melodic-sample-envelope", s, {
            sampleId: e.sampleId,
            target: e.target
          }),
            e.setStatus(t ? `${t.name}: ${n} could not be saved.` : `${n} could not be saved.`));
        }));
  }, 180);
  dP.set(a, i);
}
/** @param {Xen.Props<'setStatus'>} e */
async function i7e(e) {
  const t = e.melodicSampleEntries.find((a) => a.id === e.sampleId),
    n = window.AudioContext || window.webkitAudioContext;
  if (!n) {
    e.setStatus("AudioContext unavailable for sample preview.");
    return;
  }
  let /** @type {AudioContext | undefined} */ r,
    scheduledClose = !1;
  try {
    r = new n();
    const a = await pg(e.sampleId, r);
    if (!a?.buffer) {
      e.setStatus("Sample preview failed.");
      return;
    }
    const o = {
        ...a,
        baseHz:
          typeof e.overrideBaseHz == "number" &&
          Number.isFinite(e.overrideBaseHz) &&
          e.overrideBaseHz > 0
            ? e.overrideBaseHz
            : a.baseHz
      },
      i = r.currentTime + 0.02,
      s = vg({ loaded: o, targetHz: 220, minRate: 0.125, maxRate: 8 }),
      l = Math.max(0.18, Math.min(1.4, s.targetDurationSec)),
      c = r.createBufferSource(),
      d = r.createBiquadFilter(),
      p = r.createGain();
    ((c.buffer = a.buffer),
      c.playbackRate.setValueAtTime(s.playbackRate, i),
      (c.loop = s.shouldLoop),
      (d.type = "lowpass"),
      d.frequency.setValueAtTime(5800, i),
      p.gain.setValueAtTime(1e-4, i),
      p.gain.linearRampToValueAtTime(0.2, i + 0.01),
      p.gain.setValueAtTime(0.2, Math.max(i + 0.04, i + l - 0.06)),
      p.gain.exponentialRampToValueAtTime(1e-4, i + l),
      c.connect(d),
      d.connect(p),
      p.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(r) || r.destination),
      c.start(
        i,
        0,
        s.shouldLoop ? void 0 : Math.min(a.buffer.duration, l * Math.max(s.playbackRate, 1e-4))
      ),
      c.stop(i + l + 0.02),
      e.setStatus(
        t ? `${t.name}: centered original-pitch preview started.` : "Sample preview started."
      ),
      window.setTimeout(
        () => {
          /** @type {AudioContext} */ (r).close().catch(() => {});
        },
        Math.ceil((l + 0.3) * 1e3)
      ));
    scheduledClose = !0;
  } catch (a) {
    (console.warn("[xensonar][melodic-samples][basehz-preview]", a),
      e.setStatus("Sample preview failed."));
  } finally {
    if (r && !scheduledClose) await r.close().catch(() => {});
  }
}
function s7e(/** @type {Xen.Props<'setStatus'> & import('../ts/melodic/melodicRoom').SampleDesk & { sampleId: string, options: any }} */ e) {
  const t = e.melodicSampleEntries.find((n) => n.id === e.sampleId);
  mg(e.sampleId, e.options)
    .then(async () => {
      (await cg(e.setMelodicSampleEntries),
        e.setStatus(t ? `${t.name}: tempo/pitch profile updated.` : "Sample profile updated."));
    })
    .catch((n) => {
      (hr("samples", "update-melodic-sample-tempo-profile", n, { sampleId: e.sampleId }),
        e.setStatus(
          t
            ? `${t.name}: tempo/pitch profile could not be saved.`
            : "Sample profile could not be saved."
        ));
    });
}
/** @param {Xen.Props<'setStatus'>} e */
async function l7e(e) {
  const t = e.melodicSampleEntries.find((a) => a.id === e.sampleId),
    n = window.AudioContext || window.webkitAudioContext;
  if (!n) {
    e.setStatus("AudioContext unavailable for sample preview.");
    return;
  }
  let /** @type {AudioContext | undefined} */ r,
    scheduledClose = !1;
  try {
    r = new n();
    const a = await pg(e.sampleId, r);
    if (!a?.buffer) {
      e.setStatus("Sample preview failed.");
      return;
    }
    const o = Math.max(30, a.baseHz ?? 220),
      i = Math.max(0.02, e.playbackDurationSec),
      s = [o, o * 2, o * 0.5];
    let l = r.currentTime + 0.02;
    const dest = globalThis.__XenAudioSafety?.getSafeDestination?.(r) || r.destination;
    (s.forEach((c) => {
      const d = /** @type {AudioContext} */ (r).createBufferSource(),
        p = /** @type {AudioContext} */ (r).createGain(),
        f = Math.max(0.125, Math.min(8, c / o));
      ((d.buffer = a.buffer),
        d.playbackRate.setValueAtTime(f, l),
        (d.loop = !0),
        p.gain.setValueAtTime(1e-4, l),
        p.gain.linearRampToValueAtTime(0.18, l + 0.01),
        p.gain.setValueAtTime(0.18, Math.max(l + 0.02, l + i - 0.04)),
        p.gain.exponentialRampToValueAtTime(1e-4, l + i),
        d.connect(p),
        p.connect(dest),
        d.start(l),
        d.stop(l + i + 0.01),
        (l += i + 0.06));
    }),
      e.setStatus(
        t ? `${t.name}: tempo preview started in three registers.` : "Tempo preview started."
      ),
      window.setTimeout(
        () => {
          /** @type {AudioContext} */ (r).close().catch(() => {});
        },
        Math.ceil((l - r.currentTime + 0.2) * 1e3)
      ));
    scheduledClose = !0;
  } catch (a) {
    (console.warn("[xensonar][melodic-samples][tempo-preview]", a),
      e.setStatus("Tempo preview failed."));
  } finally {
    if (r && !scheduledClose) await r.close().catch(() => {});
  }
}
async function c7e(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'> & { materialEntries: Xen.MaterialEntry[], materialId: string, anchorHz: number }} */ e) {
  const t = e.materialEntries.find((b) => b.id === e.materialId);
  if (!t) {
    e.setStatus("Material Track entry not found.");
    return;
  }
  const {
      anchorIndex: n,
      roundedAnchorHz: r,
      roundedAnchorLabel: a
    } = WB(e.loopComposer, e.anchorHz),
    o = GE(t) || WM(t) || jR(t),
    i = o && Number.isFinite(e.anchorHz) && e.anchorHz > 0 ? e.anchorHz : r,
    s = GK(t, e.loopComposer.beatsPerBar || 4),
    l = Zze(t, s, e.loopComposer.beatsPerBar || 4),
    c = `${t.name} [${Math.round(s)} BPM] [${Math.max(1, /** @type {number} */ (t.bars))} bars]`,
    d = await xS(c, t.blob);
  await mg(d.id, { baseHz: i });
  const p = await gs();
  (e.setMelodicSampleEntries(p),
    e.setMaterialExport((b) => ({ ...b, bpm: s })),
    e.setMaterialFragmentGuideSnapshot(null));
  const f = o
    ? `Raw/Carrier material "${t.name}" inserted as separate import track · source reference ${i.toFixed(2)} Hz · starting position ${a} · first drag/click selects the raw anchor grip step; regular dragging remains active afterwards · ${Math.max(1, /** @type {number} */ (t.bars))} bars · reference ${Math.round(s)} BPM.`
    : `Material Track "${t.name}" inserted as separate import track · starting position ${a} (${r.toFixed(2)} Hz) · first drag/click selects the raw anchor grip step; regular dragging remains active afterwards · ${Math.max(1, /** @type {number} */ (t.bars))} bars · reference ${Math.round(s)} BPM.`;
  e.mutateLoopComposer((b) => {
    eje(b, {
      sampleId: d.id,
      entry: t,
      anchorIndex: n,
      roundedAnchorHz: i,
      sourceBpm: s,
      sourceLoopDurationSec: l,
      materialPitchMode: o ? "source-granular" : "grid-elastic",
      lanePlacement: e.lanePlacement ?? null
    });
  }, f);
}
function u7e(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'>} */ e) {
  if (
    (e.loopComposer.notes.find((o) => o.id === e.loopComposer.selectedNoteId) ?? null)
      ?.pendingPitchAnchor
  ) {
    e.setStatus(
      "This import track is not yet anchored to a grid step. Click or drag vertically first, then slice it."
    );
    return;
  }
  const n = tje(e.loopComposer);
  if (!n) {
    e.setStatus("First select the exact import body you want to slice.");
    return;
  }
  if (!e.materialFragmentGuideSnapshot) {
    (e.setMaterialFragmentGuideSnapshot(e.loopComposer.timeGuideMarkers.map((o) => ({ ...o }))),
      e.mutateLoopComposer(
        (o) => {
          nje(o, n);
        },
        `Segment marker for ${uc(n)} decoupled. Align it freely; the next click fragments it and restores periodic coupling.`,
        { history: !1 }
      ),
      e.setSelectedLoopNoteIds([n.id]));
    return;
  }
  const r = e.materialFragmentGuideSnapshot.map((o) => ({ ...o }));
  /** @type {Record<string, any>} */
  let a = { selectedIds: [], spanCount: 0, bodyLabel: uc(n), restoredOnly: !0 };
  if (
    (e.mutateLoopComposer((o) => {
      a = rje(o, n.id, r);
    }),
    e.setMaterialFragmentGuideSnapshot(null),
    e.setSelectedLoopNoteIds(a.selectedIds.length ? a.selectedIds : [n.id]),
    a.restoredOnly)
  ) {
    e.setStatus(
      a.spanCount <= 1
        ? "The current segment markers do not create additional fragments inside this block yet; periodic marker coupling has been restored."
        : "Import body no longer found; periodic marker coupling has been restored."
    );
    return;
  }
  e.setStatus(`${a.bodyLabel} split into ${a.spanCount} fragments along the current bar segments.`);
}
async function d7e(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'>} */ e) {
  try {
    const t = await xS(e.name, e.blob),
      n = await gs();
    if ((e.setMelodicSampleEntries(n), e.assignToSelectedTrack !== !1)) {
      const r = e.loopComposer.selectedTrackId || e.loopComposer.tracks[0]?.id;
      r &&
        e.mutateLoopComposer(
          (a) => {
            const o = a.tracks.find((i) => i.id === r);
            o && (o.instrumentPreset = `sample:${t.id}`);
          },
          void 0,
          { history: !1 }
        );
    }
    return (e.setStatus(e.successStatus ?? `${e.name} stored as a sample in Melodic Loop.`), t);
  } catch (t) {
    throw (
      console.warn("[xensonar][melodic-samples][register-blob]", t),
      e.setStatus(e.failureStatus ?? "Sample transfer to Melodic Loop failed."),
      t
    );
  }
}
/** @param {Xen.Props<'loopComposer' | 'mutateLoopComposer' | 'materialExport' | 'spectralData'>} e */
function m7e(e) {
  async function t(/** @type {Blob} */ g, /** @type {string} */ y, /** @type {import('../ts/melodic/melodicRoom').SampleArrival | undefined} */ x) {
    return d7e({
      blob: g,
      name: y,
      loopComposer: e.loopComposer,
      assignToSelectedTrack: x?.assignToSelectedTrack,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      mutateLoopComposer: e.mutateLoopComposer,
      setStatus: e.setStatus,
      successStatus: x?.successStatus,
      failureStatus: x?.failureStatus
    });
  }
  async function n(g, y, x) {
    await c7e({
      materialEntries: e.materialEntries,
      materialId: g,
      anchorHz: y,
      lanePlacement: x,
      loopComposer: e.loopComposer,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setMaterialExport: e.setMaterialExport,
      setMaterialFragmentGuideSnapshot: e.setMaterialFragmentGuideSnapshot,
      mutateLoopComposer: e.mutateLoopComposer,
      setStatus: e.setStatus
    });
  }
  function r() {
    u7e({
      loopComposer: e.loopComposer,
      materialFragmentGuideSnapshot: e.materialFragmentGuideSnapshot,
      setMaterialFragmentGuideSnapshot: e.setMaterialFragmentGuideSnapshot,
      setSelectedLoopNoteIds: e.setSelectedLoopNoteIds,
      mutateLoopComposer: e.mutateLoopComposer,
      setStatus: e.setStatus
    });
  }
  function a(g) {
    e7e({ files: g, setMelodicSampleEntries: e.setMelodicSampleEntries, setStatus: e.setStatus });
  }
  function o() {
    t7e({
      rawSourceAsset: e.rawSourceAsset,
      materialExport: e.materialExport,
      spectralData: e.spectralData,
      synthMode: e.synthMode,
      waveformMix: e.waveformMix,
      selectionStartSec: e.selectionStartSec,
      selectionDurationSec: e.selectionDurationSec,
      sourceView: e.sourceView,
      activeWorkspace: e.activeWorkspace,
      destructivePreviewProfile: e.destructivePreviewProfile,
      warpAudioProfile: e.warpAudioProfile,
      registerMelodicSampleFromBlob: t,
      setStatus: e.setStatus
    });
  }
  function i(g) {
    n7e({
      sampleId: g,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  function s(g, y) {
    r7e({
      sampleId: g,
      name: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  function l(g, y) {
    a7e({
      sampleId: g,
      baseHz: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  async function c(g, y) {
    await i7e({
      sampleId: g,
      melodicSampleEntries: e.melodicSampleEntries,
      overrideBaseHz: y,
      setStatus: e.setStatus
    });
  }
  function d(g, y) {
    s7e({
      sampleId: g,
      options: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  async function p(g, y) {
    await l7e({
      sampleId: g,
      playbackDurationSec: y,
      melodicSampleEntries: e.melodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  function f(g, y, x) {
    o7e({
      sampleId: g,
      target: y,
      field: x,
      melodicSampleEntries: e.melodicSampleEntries,
      setMelodicSampleEntries: e.setMelodicSampleEntries,
      setStatus: e.setStatus
    });
  }
  async function b() {
    const g = e.loopComposer.selectedNoteId;
    if (!g) {
      e.setStatus("No note block selected.");
      return;
    }
    const y = e.loopComposer.notes.find((F) => F.id === g);
    if (!y) {
      e.setStatus("The selected note block was not found.");
      return;
    }
    const x = e.loopComposer.tracks.find((F) => F.id === y.trackId);
    if (!x) {
      e.setStatus("The track of the selected note block was not found.");
      return;
    }
    const A =
      typeof y.instrumentPresetOverride == "string" && y.instrumentPresetOverride.trim()
        ? y.instrumentPresetOverride
        : x.instrumentPreset;
    if (!A) {
      e.setStatus("This block has no rendered instrument.");
      return;
    }
    const M = A.startsWith("sample:"),
      v = $n(e.loopComposer),
      w = v.tracks.find((F) => F.id === x.id),
      R = v.notes.find((F) => F.id === y.id);
    if (!w || !R) {
      e.setStatus("Render preparation for the selected block failed.");
      return;
    }
    const k = yr(v, R),
      I = Math.max(1, Math.ceil(k / Math.max(1, v.stepsPerBar)));
    ((v.bars = I),
      (w.instrumentPreset = A),
      (R.instrumentPresetOverride = null),
      M ||
        ((R.localField = null), (R.sampleOffsetSec = null), (R.samplePlaybackDurationSec = null)),
      (R.startUnit = 0),
      (R.startStep = 0),
      (R.startBeat = 0),
      (R.endBeat = k / Math.max(0.25, Li(v))),
      (v.notes = [pr(v, { ...R })]),
      (v.selectedNoteId = R.id),
      (v.selectedTrackId = w.id));
    const E = uL(A, e.melodicSampleEntries);
    e.setStatus(`Rendering ${E} as a custom sample …`);
    try {
      const F = await j$(
          { composer: v, bpm: e.materialExport.bpm, bars: v.bars, trackIds: [w.id], noteId: R.id },
          { tailSec: 0.24 }
        ),
        L = wa(e.loopComposer, y),
        B = e.loopComposer.pitchLines?.[L],
        O = e.loopComposer.pitchSteps[L] ?? e.loopComposer.pitchSteps[0],
        T = Math.max(
          30,
          Math.min(1200, Number.isFinite(e.loopComposer.baseHz) ? e.loopComposer.baseHz : 220)
        ),
        _ = B?.hz ?? T * (O?.ratio ?? 1),
        G = (B?.offsetCents ?? O?.offsetCents ?? 0) / 1200,
        j = e.loopComposer.repetitionModel === "tritave" ? 3 : 2,
        N = M ? null : dL(A, new Map()),
        W = N?.kind === "synth" ? (N.voice.octaveBias ?? 0) : 0,
        V = Math.max(20, Math.min(12e3, _ * Math.pow(j, om(y) + W) * Math.pow(2, G))),
        U = await xS(M ? `${E} Block Copy` : `${E} Block`, F);
      await mg(U.id, { baseHz: V });
      const H = await gs();
      (e.setMelodicSampleEntries(H),
        e.mutateLoopComposer(
          (q) => {
            const K = q.notes.find((Y) => Y.id === g);
            K &&
              ((K.instrumentPresetOverride = `sample:${U.id}`),
              (K.renderSourceKind = "synth-frozen-sample"),
              (K.sampleOffsetSec = 0),
              (K.samplePlaybackDurationSec = null),
              (K.localField = null),
              (K.anchorHz = V));
          },
          M
            ? `${E} baked as a new sample block.`
            : `${E} saved as a separate sample block · pitch anchor ${V.toFixed(1)} Hz.`
        ));
    } catch (F) {
      (console.warn("[xensonar][melodic-loop][freeze-note-to-sample]", F),
        e.setStatus(
          F instanceof Error
            ? `Block sample could not be created: ${F.message}`
            : "Block sample could not be created."
        ));
    }
  }
  return {
    registerMelodicSampleFromBlob: t,
    importMaterialEntryIntoMelodicLoop: n,
    fragmentSelectedMaterialBaseNote: r,
    uploadMelodicSamples: a,
    importSpectralSelectionAsMelodicSample: o,
    deleteMelodicSample: i,
    renameMelodicSample: s,
    updateMelodicSampleBaseHz: l,
    previewMelodicSampleReferencePitch: c,
    setMelodicSampleTempoProfile: d,
    previewMelodicSampleTempoProfile: p,
    updateMelodicSampleEnvelope: f,
    freezeSelectedLoopNoteToSample: b
  };
}
