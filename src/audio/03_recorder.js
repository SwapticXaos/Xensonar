/**
 * Master Audio Recorder — Ring Buffer Capture, Crop & WAV Export Engine
 *
 * Part of js-010-main-bundle. Captures live stereo master/dry audio streams,
 * computes waveform peaks, applies non-destructive crop ranges, and encodes WAVs.
 */

/** @param {any} e a section was cut out @param {number} t bytes */
function xve(e, t) {
  return `${e ? "Crop" : "WAV"} download started (${(t / 1024 / 1024).toFixed(2)} MB).`;
}
/** Take or section as a WAV file. @param {import('../ts/runtime/recorderState').TakeExport} e */
async function Mve(e) {
  const { buffer: t, range: n = null, filenameBase: r, sourceMode: a, markers: o } = e;
  if (!t) throw new Error("No recording available.");
  const { left: i, right: s, effectiveDurationMs: l } = TW(t, n),
    c = await __xenRecorderFloatWav(i, s, t.sampleRate, e.cancelled);
  if (!c.size) throw new Error("WAV blob is empty.");
  const d = FW(r, a, l, n);
  return (
    Ave(c, d),
    {
      nextMarkers: n ? EW(o, n) : o,
      exportMessage: xve(n, c.size),
      debugLabel: n ? `crop start=${n.startMs} end=${n.endMs} duration=${l}` : `full duration=${l}`,
      wavBlob: c
    }
  );
}
/** The same as a file that another room takes. @param {import('../ts/runtime/recorderState').TakeExport} e */
async function wve(e) {
  const { buffer: t, range: n = null, filenameBase: r, sourceMode: a } = e,
    { left: o, right: i, effectiveDurationMs: s } = TW(t, n),
    l = await __xenRecorderFloatWav(o, i, t.sampleRate, e.cancelled);
  if (!l.size) throw new Error("WAV blob is empty.");
  const d = FW(r, a, s, n).replace(/\.wav$/i, "-materialschmiede.wav");
  return {
    file: new File([l], d, { type: l.type || "audio/wav", lastModified: Date.now() }),
    effectiveDurationMs: s,
    filename: d,
    isCrop: !!n
  };
}
/** Sends a take or section to another room. @param {import('../ts/runtime/recorderState').TakeSend} e */
async function Rve(e) {
  const {
    buffer: t,
    range: n = null,
    filenameBase: r,
    sourceMode: a,
    markers: o,
    meterMeta: mm = null
  } = e;
  if (!t) throw new Error("No recording available.");
  const i = await wve({
      buffer: t,
      range: n,
      filenameBase: r,
      sourceMode: a,
      markers: o,
      cancelled: e.cancelled
    }),
    /* SEND-WAVE: the take goes to the Wave Editor (default), Multitrack, or Material Track; the file keeps its clean Float32 PCM */
    clean = new File([i.file], i.file.name.replace(/-materialschmiede(\.wav)$/i, "$1"), {
      type: i.file.type || "audio/wav",
      lastModified: Date.now()
    }),
    toMultitrack = e.target === "multitrack",
    toMaterial = e.target === "material";
  let /** @type {string} */ exportMessage;
  /* STEMS-05: a take recorded with stems goes to the Multitrack as its separate stems (a cropped range falls back to the stereo file) */
  const stemRun =
    toMultitrack && !i.isCrop && globalThis.__XenStemRecorder?.hasKept?.()
      ? await __XenStemRecorder.sendKept({ name: clean.name.replace(/\.wav$/i, "") })
      : undefined;
  if (stemRun === null)
    throw new Error(__XenStemRecorder.snapshot().message || "Sending the stems failed.");
  if (stemRun) {
    exportMessage = stemRun.message;
  } else if (toMaterial) {
    const durSec = Math.max(0.05, i.effectiveDurationMs / 1000);
    let bpm = Number(mm?.bpm) > 0 ? Number(/** @type {NonNullable<typeof mm>} */ (mm).bpm) : null;
    if (!bpm) {
      try {
        const live = Number(__XenMainRoomSessionBridge.liveClock().bpm);
        bpm = live > 0 ? live : 108;
      } catch {
        bpm = 108;
      }
    }
    const counts = Math.max(1, Math.min(32, Math.round(Number(mm?.countsPerBar) || 4)));
    const bars = Math.max(0.25, Math.round(((durSec * bpm) / (60 * counts)) * 100) / 100);
    const label =
      String(e.labelOverride || clean.name)
        .replace(/\.wav$/i, "")
        .slice(0, 80) || "Master Crop";
    const pkg = Yd(
      {
        name: label,
        role: "loop",
        bpm,
        bars,
        beatsPerBar: counts,
        guideSegments: counts,
        loopStartSec: 0,
        loopEndSec: durSec,
        durationSec: durSec,
        intendedLoopDurationSec: durSec,
        sourceVersion: "xensonar-master-recorder-crop-v1",
        renderMode: i.isCrop ? "master-take-crop" : "master-take-full",
        workspaceOrigin: "live-room-recorder"
      },
      clean
    );
    if (typeof __registerDurableMaterial === "function")
      await __registerDurableMaterial(pkg, { selectOnRegister: true });
    else bu(pkg);
    exportMessage = `${i.isCrop ? "Crop" : "Take"} "${label}" added to Material Track (${bars} bars · ${Math.round(bpm)} BPM · ${(clean.size / 1024 / 1024).toFixed(2)} MB).`;
  } else if (toMultitrack) {
    const inbox = globalThis.__XenMultitrackInbox;
    if (!inbox) throw new Error("Multitrack is not available in this build.");
    let bpm = Number(mm?.bpm) > 0 ? Number(/** @type {NonNullable<typeof mm>} */ (mm).bpm) : null;
    if (!bpm) {
      try {
        const live = Number(__XenMainRoomSessionBridge.liveClock().bpm);
        bpm = live > 0 ? live : null;
      } catch {}
    }
    const sent = await inbox.sendBlob({
      blob: clean,
      name: e.labelOverride ? String(e.labelOverride).replace(/\.wav$/i, "") + ".wav" : clean.name,
      origin: "live-room",
      bpm
    });
    if (!e.skipNavigate)
      window.dispatchEvent(
        new CustomEvent("xensonar:multitrack:roundtrip-navigate", {
          detail: { room: "MULTITRACK" }
        })
      );
    exportMessage = `${i.isCrop ? "Crop" : "Take"} sent to Multitrack · new track${sent.sourceBpm ? ` · ${sent.sourceBpm} BPM` : ""} (${(clean.size / 1024 / 1024).toFixed(2)} MB).`;
  } else {
    const wave = globalThis.__XenSendToWaveEditor;
    if (!wave) throw new Error("Wave Editor is not available in this build.");
    await wave.send(clean);
    exportMessage = `${i.isCrop ? "Crop" : "Take"} sent to Wave Editor (${(clean.size / 1024 / 1024).toFixed(2)} MB).`;
  }
  return {
    nextMarkers: n ? EW(o, n) : o,
    exportMessage,
    debugLabel: i.isCrop
      ? `materialforge-send crop duration=${i.effectiveDurationMs} filename=${i.filename} target=${e.target || "editor"}`
      : `materialforge-send full duration=${i.effectiveDurationMs} filename=${i.filename} target=${e.target || "editor"}`
  };
}
/** @param {{ blob: Blob | null; setRecordingPreviewUrl: import('../ts/runtime/react').SetState<string | null> } & Xen.Props<'recordingPreviewUrlRef'>} e */
function Cve(e) {
  const { blob: t, recordingPreviewUrlRef: n, setRecordingPreviewUrl: r } = e,
    a = vve(n.current, t);
  ((n.current = a), r(a));
}
async function kve(/** @type {Xen.Props<'setRecordingState' | 'recordedBufferRef' | 'lastRecordingSourceModeRef' | 'recordingMarkersRef' | 'setRecordingMarkers'> & { range?: import('../ts/runtime/recorderState').TakeRange | null; filenameBase: string }} */ e) {
  const {
      range: t = null,
      recordedBufferRef: n,
      filenameBase: r,
      lastRecordingSourceModeRef: a,
      recordingMarkersRef: o,
      setRecordingMarkers: i,
      setRecordingState: s
    } = e,
    l = [],
    c = n.current;
  if (!c) {
    (l.push("export:missing-buffer"),
      console.error("[xensonar] wav export failed", { debugSteps: l }),
      s((d) => ({ ...d, exportStatus: "error", exportMessage: "No recording available." })));
    return;
  }
  try {
    const d = !!t;
    (s((f) => ({
      ...f,
      exportStatus: "encoding",
      exportMessage: d ? "Preparing crop..." : "Preparing WAV..."
    })),
      l.push(
        `export:buffer duration=${c.duration.toFixed(3)} channels=${c.numberOfChannels} sampleRate=${c.sampleRate}`
      ));
    const p = await Mve({
      buffer: c,
      range: t,
      filenameBase: r,
      sourceMode: a.current,
      markers: o.current,
      cancelled: () => n.current !== c
    });
    (l.push(`export:${p.debugLabel}`),
      l.push(`export:wavBlob type=${p.wavBlob.type} size=${p.wavBlob.size}`),
      t && ((o.current = p.nextMarkers), i(p.nextMarkers)),
      s((f) => ({ ...f, exportStatus: "ready", exportMessage: p.exportMessage })));
  } catch (d) {
    console.error("[xensonar] wav export failed", { error: d, debugSteps: l });
    const p = d instanceof Error ? d.message : "Unknown error";
    s((f) => ({ ...f, exportStatus: "error", exportMessage: `WAV export failed: ${p}` }));
  }
}
async function Pve(/** @type {Xen.Props<'setRecordingState' | 'recordedBufferRef' | 'lastRecordingSourceModeRef' | 'recordingMarkersRef' | 'setRecordingMarkers'> & Pick<import('../ts/runtime/recorderState').TakeSend, 'range' | 'filenameBase' | 'target' | 'meterMeta' | 'labelOverride' | 'skipNavigate'>} */ e) {
  const {
      range: t = null,
      recordedBufferRef: n,
      filenameBase: r,
      lastRecordingSourceModeRef: a,
      recordingMarkersRef: o,
      setRecordingMarkers: i,
      setRecordingState: s,
      target: __tg,
      meterMeta: mm = null,
      labelOverride = null,
      skipNavigate = false
    } = e,
    l = [],
    c = n.current,
    __where =
      __tg === "multitrack" ? "Multitrack" : __tg === "material" ? "Material Track" : "Wave Editor";
  if (!c) {
    (l.push("materialforge-send:missing-buffer"),
      console.error("[xensonar] send failed", { debugSteps: l }),
      s((d) => ({ ...d, exportStatus: "error", exportMessage: "No recording available." })));
    return;
  }
  try {
    const d = !!t;
    (s((f) => ({
      ...f,
      exportStatus: "encoding",
      exportMessage: d ? `Preparing crop for ${__where}...` : `Preparing take for ${__where}...`
    })),
      l.push(
        `materialforge-send:buffer duration=${c.duration.toFixed(3)} channels=${c.numberOfChannels} sampleRate=${c.sampleRate}`
      ));
    const p = await Rve({
      buffer: c,
      range: t,
      filenameBase: r,
      sourceMode: a.current,
      markers: o.current,
      cancelled: () => n.current !== c,
      target: __tg,
      meterMeta: mm,
      labelOverride,
      skipNavigate
    });
    (l.push(p.debugLabel),
      t && ((o.current = p.nextMarkers), i(p.nextMarkers)),
      s((f) => ({ ...f, exportStatus: "ready", exportMessage: p.exportMessage })));
  } catch (d) {
    console.error("[xensonar] send failed", { error: d, debugSteps: l });
    const p = d instanceof Error ? d.message : "Unknown error";
    s((f) => ({ ...f, exportStatus: "error", exportMessage: `Send to ${__where} failed: ${p}` }));
  }
}
/** @param {any} e */
function Ive(e) {
  Sve(e);
}
const __XenLiveRecClock =
  /** @type {any} */ (globalThis).__XenLiveRecClock ||
  (globalThis.__XenLiveRecClock = (() => {
    let active = !1,
      ms = 0,
      label = "";
    const /** @type {Set<(active: boolean, ms: number, label: string) => void>} */ subs = new Set();
    return {
      get active() {
        return active;
      },
      get ms() {
        return ms;
      },
      get label() {
        return label;
      },
      /** @param {boolean} nextActive @param {number} nextMs @param {string} nextLabel */
      publish(nextActive, nextMs, nextLabel) {
        if (active === nextActive && ms === nextMs && label === nextLabel) return;
        active = nextActive;
        ms = nextMs;
        label = nextLabel;
        for (const fn of subs)
          try {
            fn(active, ms, label);
          } catch {}
      },
      /** @param {(active: boolean, ms: number, label: string) => void} fn */
      subscribe(fn) {
        subs.add(fn);
        return () => {
          subs.delete(fn);
        };
      }
    };
  })());
/** The clock in the header while recording.
 * @param {Xen.Props<'recordingStartAtRef'> & { isRecording: boolean; resolveRecordingDurationMs(startedAt: number): number }} e */
function Eve(e) {
  const { isRecording: t, recordingStartAtRef: n, resolveRecordingDurationMs: a } = e;
  if (!t) {
    __XenLiveRecClock.publish(!1, 0, "");
    return () => {};
  }
  let /** @type {number | null} */ o = null;
  const i = kge(),
    s = () => {
      const l = n.current ?? performance.now(),
        c = a(l),
        d = Math.floor(c / 1e3) * 1e3;
      __XenLiveRecClock.publish(!0, d, typeof My === "function" ? My(d) : "");
    };
  return (
    s(),
    (o = window.setInterval(s, 1e3)),
    () => {
      (o !== null && window.clearInterval(o),
        __XenLiveRecClock.publish(!1, 0, ""),
        i.markReleased("recording-duration-display-second-tick-cleared"));
    }
  );
}
/** @param {{ addRecordingMarker(source: string): unknown; isEditableTarget(target: any): boolean; isForgeHotkeyTarget(target: any): boolean }} e */
function Fve(e) {
  const { addRecordingMarker: t, isEditableTarget: n, isForgeHotkeyTarget: r } = e;
  return (/** @type {Xen.KeyInput} */ a) => {
    n(a.target) ||
      r(a.target) ||
      !(a.code === "F9" || a.key === "F9") ||
      (a.preventDefault(), t("key"));
  };
}
/** Keeps the playhead on the player of a take in memory.
 * @param {Xen.Props<'recordingPreviewAudioRef' | 'recordedBufferRef'> & { recordingPreviewUrl: string | null; fallbackDurationMs: number;
 *   setRecordingPlayheadMs(ms: number): void; clampValue(value: number, lowest: number, highest: number): number; previewOffsetRef?: Xen.Ref<number> }} e */
function Tve(e) {
  const {
    recordingPreviewUrl: t,
    recordingPreviewAudioRef: n,
    recordedBufferRef: r,
    fallbackDurationMs: a,
    setRecordingPlayheadMs: o,
    clampValue: i,
    previewOffsetRef: offsetRef
  } = e;
  if (!t) return (o(0), () => {});
  let s = 0,
    /** @type {HTMLAudioElement | null} */ el = null,
    lastMs = -1;
  const l = Pge(!0);
  const sync = () => {
    const d = n.current;
    if (!d) return;
    const ms = i(Math.round(d.currentTime * 1e3) + (offsetRef?.current || 0), 0, IW(r.current, a));
    if (ms !== lastMs) {
      lastMs = ms;
      o(ms);
    }
  };
  const stopRaf = () => {
    if (s) {
      cancelAnimationFrame(s);
      s = 0;
    }
  };
  const tick = () => {
    s = 0;
    const d = n.current;
    if (!d || d.paused || d.ended) {
      sync();
      return;
    }
    sync();
    s = requestAnimationFrame(tick);
  };
  const onPlay = () => {
    stopRaf();
    sync();
    s = requestAnimationFrame(tick);
  };
  const onStop = () => {
    stopRaf();
    sync();
  };
  const bind = () => {
    const d = n.current;
    if (!d) return;
    el = d;
    d.addEventListener("play", onPlay);
    d.addEventListener("playing", onPlay);
    d.addEventListener("pause", onStop);
    d.addEventListener("ended", onStop);
    d.addEventListener("seeked", sync);
    d.addEventListener("timeupdate", sync);
    sync();
    if (!d.paused && !d.ended) onPlay();
  };
  bind();
  const retryId = !el ? window.setTimeout(bind, 60) : 0;
  return () => {
    if (retryId) window.clearTimeout(retryId);
    stopRaf();
    if (el) {
      el.removeEventListener("play", onPlay);
      el.removeEventListener("playing", onPlay);
      el.removeEventListener("pause", onStop);
      el.removeEventListener("ended", onStop);
      el.removeEventListener("seeked", sync);
      el.removeEventListener("timeupdate", sync);
    }
    l.markReleased("recording-preview-playhead-raf-cancelled");
  };
}
/** @param {Xen.Props<'recordingStopTimerRef' | 'recordingPreviewUrlRef'>} e */
function Lve(e) {
  const {
    recordingStopTimerRef: t,
    mediaRecorderRef: n,
    recordingPreviewUrlRef: r,
    revokeManagedObjectUrl: a
  } = e;
  (t.current !== null &&
    (window.clearTimeout(t.current), TV("recording-cleanup-cleared-timeout"), (t.current = null)),
    n.current && n.current.state !== "inactive" && n.current.stop(),
    eL("recording-cleanup-media-recorder-stopped-or-inactive"),
    r.current && (a(r.current), (r.current = null)));
}
function Bve(/** @type {Xen.Props<'setRecordingState' | 'recordingState' | 'recordingMarkers' | 'recordingMarkersRef' | 'recordingPreviewUrlRef' | 'recordingPreviewAudioRef' | 'recordingStartAtRef' | 'recordingStopTimerRef' | 'recordedBufferRef'>} */ e) {
  const {
    recordingMarkers: t,
    recordingMarkersRef: n,
    recordingPreviewUrlRef: r,
    recordingState: a,
    recordingStartAtRef: o,
    setRecordingState: i,
    addRecordingMarker: s,
    isEditableTarget: l,
    isForgeHotkeyTarget: c,
    recordingPreviewUrl: d,
    recordingPreviewAudioRef: p,
    recordedBufferRef: f,
    setRecordingPlayheadMs: b,
    recordingStopTimerRef: g,
    mediaRecorderRef: y,
    previewOffsetRef
  } = e;
  (P.useEffect(() => {
    n.current = t;
  }, [t]),
    P.useEffect(
      () => () => {
        (_I(r.current), (r.current = null));
      },
      []
    ),
    P.useEffect(
      () =>
        Eve({
          isRecording: a.isRecording,
          recordingStartAtRef: o,
          setRecordingState: i,
          resolveRecordingDurationMs: mve
        }),
      [a.isRecording]
    ),
    P.useEffect(() => {
      if (!a.isRecording) return;
      const x = Fve({ addRecordingMarker: s, isEditableTarget: l, isForgeHotkeyTarget: c }),
        A = Ige();
      return (
        window.addEventListener("keydown", x),
        () => {
          (window.removeEventListener("keydown", x),
            A.markReleased("recording-marker-hotkey-listener-removed"));
        }
      );
    }, [a.isRecording]),
    P.useEffect(
      () =>
        Tve({
          recordingPreviewUrl: d,
          recordingPreviewAudioRef: p,
          recordedBufferRef: f,
          fallbackDurationMs: a.durationMs,
          setRecordingPlayheadMs: b,
          clampValue: clampNum,
          previewOffsetRef
        }),
      [d, a.durationMs]
    ),
    P.useEffect(
      () => () =>
        Lve({
          recordingStopTimerRef: g,
          mediaRecorderRef: y,
          recordingPreviewUrlRef: r,
          revokeManagedObjectUrl: _I
        }),
      []
    ));
}
/** @param {import('../ts/runtime/recorderState').TakePlayerOptions} options */
function createLongPcmStreamPlayer({
  getAudioContext,
  readFrames,
  onStateChange,
  onPlayheadMs,
  onError,
  chunkSec = 4,
  lookaheadSec = 8,
  maxQueuedSources = 6
}) {
  let /** @type {import('../ts/runtime/longRecording').LongTake | null} */ meta = null,
    epoch = 0,
    playing = false,
    buffering = false,
    volume = 1,
    muted = false;
  let positionFrame = 0,
    rangeStartFrame = 0,
    rangeEndFrame = 0,
    looping = false,
    /** @type {import('../ts/runtime/recorderState').TakeRange | null} */ loopRangeMs = null;
  let /** @type {AudioContext | null} */ ctx = null,
    /** @type {GainNode | null} */ masterGain = null,
    /** Of one start; faded out when the player jumps. @type {GainNode | null} */ sessionGain = null;
  let /** @type {Set<AudioBufferSourceNode>} */ activeSources = new Set();
  let nextFrameToRead = 0,
    nextCtxTime = 0,
    anchorCtxTime = 0,
    anchorFrame = 0;
  let feeding = false,
    feedAgain = false,
    reachedEnd = false,
    firstChunkScheduled = false;
  let rafId = 0,
    /** @type {any} */ pumpTimer = 0,
    /** @type {any} */ vclk = null,
    lastEmittedMs = -1;
  const clamp = (/** @type {number} */ v, /** @type {number} */ lo, /** @type {number} */ hi) => Math.min(hi, Math.max(lo, v));
  const getDurationMs = () =>
    meta && meta.sampleRate > 0 ? Math.round((meta.frames / meta.sampleRate) * 1000) : 0;
  const getPositionMs = () =>
    meta && meta.sampleRate > 0
      ? Math.round((clamp(positionFrame, 0, meta.frames) / meta.sampleRate) * 1000)
      : 0;
  const emitPlayhead = (force = false) => {
    const ms = getPositionMs();
    if (!force && ms === lastEmittedMs) return;
    lastEmittedMs = ms;
    onPlayheadMs?.(ms);
  };
  const emitState = () => {
    onStateChange?.({
      playing,
      buffering,
      muted,
      volume,
      durationMs: getDurationMs(),
      positionMs: getPositionMs(),
      looping,
      loopRange: loopRangeMs
    });
  };
  /** Frame that is heard now, or will be when the picture appears (`rafTs`). @type {(rafTs?: any) => number} */
  const computeCurrentFrame = (rafTs) => {
    if (!meta || !ctx || !playing) return positionFrame;
    const sr = meta.sampleRate;
    const vc = globalThis.__XenVisualClock;
    let elapsedSec;
    if (Number.isFinite(rafTs) && vc) {
      if (!vclk) vclk = vc.create(ctx, anchorCtxTime);
      elapsedSec =
        typeof vc.stepAudible === "function"
          ? vc.stepAudible(vclk, ctx, anchorCtxTime, rafTs)
          : vc.step(vclk, ctx, anchorCtxTime, rafTs);
    } else {
      const nowSec = vc
        ? typeof vc.audibleNow === "function"
          ? vc.audibleNow(ctx)
          : vc.audioNow(ctx)
        : ctx.currentTime;
      if (nowSec <= anchorCtxTime) return anchorFrame;
      elapsedSec = Math.max(0, nowSec - anchorCtxTime);
    }
    const elapsed = Math.floor(elapsedSec * sr);
    if (looping) {
      const span = Math.max(1, rangeEndFrame - rangeStartFrame);
      const rel = (((anchorFrame - rangeStartFrame + elapsed) % span) + span) % span;
      return rangeStartFrame + rel;
    }
    return Math.min(rangeEndFrame, anchorFrame + elapsed);
  };
  const stopLoops = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (pumpTimer) {
      clearInterval(pumpTimer);
      pumpTimer = 0;
    }
    vclk = null;
  };
  const stopSources = (fadeMs = 6) => {
    stopLoops();
    const oldSources = activeSources;
    activeSources = new Set();
    const oldGain = sessionGain;
    sessionGain = null;
    const fadeSec = Math.max(0.002, fadeMs / 1000);
    if (ctx && oldGain) {
      try {
        const now = ctx.currentTime;
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + fadeSec);
      } catch {}
    }
    const stopAt = ctx ? ctx.currentTime + fadeSec + 0.002 : 0;
    for (const src of oldSources) {
      try {
        src.onended = null;
      } catch {}
      try {
        if (ctx) src.stop(stopAt);
        else src.stop();
      } catch {}
    }
    if (oldGain) {
      setTimeout(
        () => {
          for (const src of oldSources) {
            try {
              src.disconnect();
            } catch {}
          }
          try {
            oldGain.disconnect();
          } catch {}
        },
        Math.ceil(fadeMs + 30)
      );
    }
  };
  const finishPlayback = () => {
    stopLoops();
    playing = false;
    buffering = false;
    looping = false;
    loopRangeMs = null;
    positionFrame = rangeEndFrame;
    emitPlayhead(true);
    emitState();
  };
  const startTickers = (/** @type {number} */ myEpoch) => {
    stopLoops();
    const vc = globalThis.__XenVisualClock;
    vclk = vc && ctx ? vc.create(ctx, anchorCtxTime) : null;
    const tick = (/** @type {number} */ rafTs) => {
      if (myEpoch !== epoch || !playing) return;
      positionFrame = computeCurrentFrame(rafTs);
      emitPlayhead(false);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    pumpTimer = setInterval(() => {
      if (myEpoch !== epoch || !playing) {
        stopLoops();
        return;
      }
      void pump(myEpoch);
    }, 250);
  };
  /** Reads and lines up pieces until enough lie ahead. @type {(myEpoch: number) => Promise<void>} */
  const pump = async (myEpoch) => {
    if (myEpoch !== epoch || !playing || !meta || !ctx) return;
    if (feeding) {
      feedAgain = true;
      return;
    }
    feeding = true;
    try {
      const sr = meta.sampleRate;
      const maxChunkFrames = Math.max(1, Math.round(sr * chunkSec));
      while (myEpoch === epoch && playing && meta && ctx) {
        if (activeSources.size >= maxQueuedSources) break;
        if (nextCtxTime - ctx.currentTime >= lookaheadSec && activeSources.size > 0) break;
        if (nextFrameToRead >= rangeEndFrame) {
          if (looping) {
            nextFrameToRead = rangeStartFrame;
          } else {
            reachedEnd = true;
            break;
          }
        }
        const chunkStart = nextFrameToRead;
        const chunkEnd = Math.min(rangeEndFrame, chunkStart + maxChunkFrames);
        const frames = chunkEnd - chunkStart;
        if (frames <= 0) {
          reachedEnd = true;
          break;
        }
        const interleaved = await readFrames(meta, chunkStart, chunkEnd);
        if (myEpoch !== epoch || !playing || !ctx || !sessionGain) break;
        const /** @type {AudioBuffer} */ buf = ctx.createBuffer(2, frames, sr);
        const chL = buf.getChannelData(0),
          chR = buf.getChannelData(1);
        for (let idx = 0; idx < frames; idx++) {
          chL[idx] = interleaved[idx * 2];
          chR[idx] = interleaved[idx * 2 + 1];
        }
        if (typeof globalThis.__xenSealAudioBuffer === "function")
          globalThis.__xenSealAudioBuffer(buf, 1);
        if (nextCtxTime < ctx.currentTime + 0.015) {
          nextCtxTime = ctx.currentTime + 0.03;
          anchorCtxTime = nextCtxTime;
          anchorFrame = chunkStart;
          const vc = globalThis.__XenVisualClock;
          if (vc && vclk) vc.invalidateAnchor(vclk, ctx, anchorCtxTime);
        }
        const startTime = nextCtxTime;
        if (!firstChunkScheduled) {
          firstChunkScheduled = true;
          try {
            sessionGain.gain.cancelScheduledValues(ctx.currentTime);
            sessionGain.gain.setValueAtTime(0.0001, ctx.currentTime);
            sessionGain.gain.setValueAtTime(0.0001, startTime);
            sessionGain.gain.linearRampToValueAtTime(1, startTime + 0.005);
          } catch {}
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.connect(sessionGain);
        nextCtxTime += frames / sr;
        nextFrameToRead = chunkEnd;
        activeSources.add(src);
        if (buffering) {
          buffering = false;
          emitState();
        }
        src.onended = () => {
          activeSources.delete(src);
          try {
            src.disconnect();
          } catch {}
          if (myEpoch !== epoch) return;
          if (reachedEnd && !looping && activeSources.size === 0) {
            finishPlayback();
          } else if (playing) {
            void pump(myEpoch);
          }
        };
        src.start(startTime);
      }
    } catch (err) {
      if (myEpoch === epoch) {
        stopSources(4);
        playing = false;
        buffering = false;
        looping = false;
        loopRangeMs = null;
        emitState();
        onError?.(err);
      }
    } finally {
      feeding = false;
      if (feedAgain && myEpoch === epoch && playing) {
        feedAgain = false;
        void pump(myEpoch);
      }
    }
  };
  /** @type {(request?: import('../ts/runtime/recorderState').TakePlayRequest) => Promise<void>} */
  const startPlayback = async ({
    meta: nextMeta = null,
    startMs = /** @type {any} */ (null),
    rangeStartMs = /** @type {any} */ (null),
    endMs = /** @type {any} */ (null),
    loop = false
  } = {}) => {
    if (nextMeta) meta = nextMeta;
    if (!meta || !(meta.frames > 0) || !(meta.sampleRate > 0)) return;
    const sr = meta.sampleRate,
      total = meta.frames;
    const hasRange =
      Number.isFinite(endMs) &&
      endMs > (Number.isFinite(rangeStartMs) ? rangeStartMs : (startMs ?? 0));
    const rStartMs = hasRange ? (Number.isFinite(rangeStartMs) ? rangeStartMs : (startMs ?? 0)) : 0;
    rangeStartFrame = hasRange ? clamp(Math.round((rStartMs / 1000) * sr), 0, total - 1) : 0;
    rangeEndFrame = hasRange
      ? clamp(Math.round((endMs / 1000) * sr), rangeStartFrame + 1, total)
      : total;
    looping = !!(loop && hasRange);
    loopRangeMs = looping
      ? {
          startMs: Math.round((rangeStartFrame / sr) * 1000),
          endMs: Math.round((rangeEndFrame / sr) * 1000)
        }
      : null;
    let startFrame = Number.isFinite(startMs)
      ? clamp(Math.round((startMs / 1000) * sr), rangeStartFrame, rangeEndFrame)
      : clamp(positionFrame, rangeStartFrame, rangeEndFrame);
    if (!looping && startFrame >= rangeEndFrame - Math.round(sr * 0.1))
      startFrame = rangeStartFrame;
    const myEpoch = ++epoch;
    stopSources(6);
    playing = true;
    buffering = true;
    reachedEnd = false;
    firstChunkScheduled = false;
    positionFrame = startFrame;
    nextFrameToRead = startFrame;
    emitPlayhead(true);
    emitState();
    try {
      const nextCtx = await getAudioContext();
      if (myEpoch !== epoch) return;
      if (nextCtx.state === "suspended") await nextCtx.resume();
      if (myEpoch !== epoch) return;
      if (ctx !== nextCtx || !masterGain) {
        try {
          masterGain?.disconnect();
        } catch {}
        ctx = nextCtx;
        masterGain = /** @type {AudioContext} */ (ctx).createGain();
        masterGain.gain.value = muted ? 0 : volume;
        masterGain.connect(
          globalThis.__XenAudioSafety?.getSafeDestination?.(ctx) || /** @type {AudioContext} */ (ctx).destination
        );
      }
      sessionGain = /** @type {AudioContext} */ (ctx).createGain();
      sessionGain.connect(masterGain);
      const startAt = /** @type {AudioContext} */ (ctx).currentTime + 0.035;
      sessionGain.gain.setValueAtTime(0.0001, /** @type {AudioContext} */ (ctx).currentTime);
      nextCtxTime = startAt;
      anchorCtxTime = startAt;
      anchorFrame = startFrame;
      startTickers(myEpoch);
      await pump(myEpoch);
    } catch (err) {
      if (myEpoch === epoch) {
        stopSources(4);
        playing = false;
        buffering = false;
        looping = false;
        loopRangeMs = null;
        emitState();
        onError?.(err);
      }
    }
  };
  const pause = () => {
    if (playing) positionFrame = computeCurrentFrame();
    epoch++;
    stopSources(6);
    playing = false;
    buffering = false;
    looping = false;
    loopRangeMs = null;
    onPlayheadMs?.(getPositionMs());
    emitState();
  };
  const stop = () => {
    epoch++;
    stopSources(6);
    playing = false;
    buffering = false;
    looping = false;
    loopRangeMs = null;
    positionFrame = 0;
    onPlayheadMs?.(0);
    emitState();
  };
  const loadMeta = (/** @type {import('../ts/runtime/longRecording').LongTake | null} */ nextMeta) => {
    epoch++;
    stopSources(4);
    meta = nextMeta || null;
    playing = false;
    buffering = false;
    looping = false;
    loopRangeMs = null;
    positionFrame = 0;
    rangeStartFrame = 0;
    rangeEndFrame = meta ? meta.frames : 0;
    onPlayheadMs?.(0);
    emitState();
  };
  const seek = (/** @type {number} */ ms) => {
    if (!meta || !(meta.sampleRate > 0)) return;
    const dur = getDurationMs();
    const clamped = clamp(Math.round(Number(ms) || 0), 0, dur);
    positionFrame = clamp(Math.round((clamped / 1000) * meta.sampleRate), 0, meta.frames);
    onPlayheadMs?.(clamped);
    if (playing) {
      const keepLoop = !!(
        looping &&
        loopRangeMs &&
        clamped >= loopRangeMs.startMs &&
        clamped < loopRangeMs.endMs
      );
      void startPlayback({
        meta,
        startMs: clamped,
        rangeStartMs: keepLoop ? /** @type {import('../ts/runtime/recorderState').TakeRange} */ (loopRangeMs).startMs : null,
        endMs: keepLoop ? /** @type {import('../ts/runtime/recorderState').TakeRange} */ (loopRangeMs).endMs : null,
        loop: keepLoop
      });
    } else {
      emitState();
    }
  };
  const togglePlay = () => {
    if (!meta) return;
    if (playing) {
      pause();
      return;
    }
    void startPlayback({ meta, startMs: getPositionMs(), endMs: null, loop: false });
  };
  const setVolume = (/** @type {number} */ nextVol) => {
    volume = clamp(Number(nextVol), 0, 1);
    if (volume > 0 && muted) muted = false;
    if (masterGain && ctx) {
      try {
        masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.01);
      } catch {
        masterGain.gain.value = muted ? 0 : volume;
      }
    }
    emitState();
  };
  const toggleMute = () => {
    muted = !muted;
    if (masterGain && ctx) {
      try {
        masterGain.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.01);
      } catch {
        masterGain.gain.value = muted ? 0 : volume;
      }
    }
    emitState();
  };
  const dispose = () => {
    epoch++;
    stopSources(2);
    try {
      masterGain?.disconnect();
    } catch {}
    masterGain = null;
    ctx = null;
    meta = null;
    playing = false;
    buffering = false;
  };
  return {
    loadMeta,
    play: startPlayback,
    pause,
    stop,
    seek,
    togglePlay,
    setVolume,
    toggleMute,
    dispose,
    getState: () => ({
      playing,
      buffering,
      muted,
      volume,
      durationMs: getDurationMs(),
      positionMs: getPositionMs(),
      looping,
      loopRange: loopRangeMs
    })
  };
}
if (typeof globalThis !== "undefined")
  globalThis.__xenCreateLongPcmStreamPlayer = createLongPcmStreamPlayer;

/** The master recorder as the Live Room uses it.
 * @param {{ ensureAudioReady(): Promise<AudioContext>; ensureRecordingDestination(ctx: AudioContext, source: import('../ts/runtime/recorderState').TakeSource): any;
 *   isEditableTarget(target: any): boolean; isForgeHotkeyTarget(target: any): boolean }} e */
function Dve(e) {
  const {
      ensureAudioReady: t,
      ensureRecordingDestination: n,
      isEditableTarget: r,
      isForgeHotkeyTarget: a
    } = e,
    discardedRecordersRef = P.useRef(new WeakSet()),
    o = P.useRef(null),
    i = P.useRef(/** @type {Blob[]} */ ([])),
    s = P.useRef(/** @type {number | null} */ (null)),
    l = P.useRef(/** @type {number | null} */ (null)),
    c = P.useRef(/** @type {AudioBuffer | null} */ (null)),
    d = P.useRef(/** @type {HTMLAudioElement | null} */ (null)),
    p = P.useRef(/** @type {string | null} */ (null)),
    f = P.useRef(/** @type {import('../ts/runtime/recorderState').RecordingMarker[]} */ ([])),
    b = P.useRef(/** @type {HTMLElement | null} */ (null)),
    g = P.useRef(/** @type {import('../ts/runtime/recorderState').TakeSource} */ ("with_drums")),
    flacBusyRef = P.useRef(!1),
    [flacBusy, setFlacBusy] = P.useState(!1),
    [y, x] = P.useState(/** @type {import('../ts/runtime/recorderState').RecorderState} */ ({
      isRecording: !1,
      durationMs: 0,
      hasTake: !1,
      spilledToDisk: !1,
      filenameBase: "xensonar-take",
      exportStatus: "idle",
      exportMessage: "",
      liveBpm: null
    })),
    [A, M] = P.useState(/** @type {import('../ts/runtime/recorderState').RecordingMarker[]} */ ([])),
    [v, w] = P.useState(/** @type {number[]} */ ([])),
    [recordingStereoPeaks, setRecordingStereoPeaks] = P.useState(/** @type {import('../ts/runtime/longRecording').StereoPeaks | null} */ (null)),
    [R, k] = P.useState(/** @type {string | null} */ (null)),
    [I, E] = P.useState(0),
    [F, L] = P.useState(/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ (null)),
    [B, O] = P.useState(/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ (null)),
    [T, _] = P.useState("with_drums"),
    [longSessionMode, setLongSessionMode] = P.useState(false),
    longSinkRef = P.useRef(/** @type {{ id: string; meta: import('../ts/runtime/longRecording').LongTake } | null} */ (null)),
    previewOffsetRef = P.useRef(0),
    previewEpochRef = P.useRef(0),
    [longArchiveList, setLongArchiveList] = P.useState(/** @type {import('../ts/runtime/longRecording').LongTake[]} */ ([])),
    [longStreamState, setLongStreamState] = P.useState(/** @type {import('../ts/runtime/recorderState').TakePlayerState} */ ({
      playing: false,
      buffering: false,
      muted: false,
      volume: 1,
      durationMs: 0,
      positionMs: 0,
      looping: false,
      loopRange: null
    })),
    longStreamRef = P.useRef(/** @type {ReturnType<typeof createLongPcmStreamPlayer> | null} */ (null)),
    [G, j] = P.useState(/** @type {{ id: string }[]} */ ([])),
    [N, W] = P.useState(/** @type {{ id: string; side: 'left' | 'right' }[]} */ ([])),
    [savedCrops, setSavedCrops] = P.useState(/** @type {import('../ts/runtime/recorderState').SavedCrop[]} */ ([])),
    [gridBpm, setGridBpm] = P.useState(() => {
      try {
        const b0 = Number(__XenMainRoomSessionBridge.liveClock().bpm);
        return Number.isFinite(b0) && b0 > 0 ? b0 : 120;
      } catch {
        return 120;
      }
    }),
    [countsPerBar, setCountsPerBar] = P.useState(4),
    [gridOriginSec, setGridOriginSec] = P.useState(0),
    [takeAnalysis, setTakeAnalysis] = P.useState(/** @type {import('../ts/runtime/recorderState').TakeAnalysis | null} */ (null)),
    [snapMode, setSnapModeState] = P.useState(/** @type {import('../ts/runtime/recorderState').TakeSnap} */ ("off")),
    [analyzingGrid, setAnalyzingGrid] = P.useState(false),
    [cropLooping, setCropLooping] = P.useState(false);
  const getLongStreamPlayer = () => {
    if (!longStreamRef.current) {
      longStreamRef.current = createLongPcmStreamPlayer({
        getAudioContext: t,
        readFrames: (meta, first, last) => __xenLongMasterPCM.readFrames(meta, first, last),
        onStateChange: (st) => {
          setLongStreamState(st);
          if (!st.looping) setCropLooping(false);
        },
        onPlayheadMs: (ms) => {
          previewOffsetRef.current = ms;
          E(ms);
        },
        onError: (err) => {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: `Stream playback failed: ${err instanceof Error ? err.message : String(err)}`
          }));
        }
      });
    }
    return longStreamRef.current;
  };
  P.useEffect(
    () => () => {
      longStreamRef.current?.dispose();
      longStreamRef.current = null;
    },
    []
  );
  const setSnapMode = (/** @type {import('../ts/runtime/recorderState').TakeSnap} */ m) => {
    const allowed = !!(takeAnalysis?.analyzed && takeAnalysis?.rhythmic);
    if (!allowed) {
      setSnapModeState("off");
      return;
    }
    const norm = m === "bar" || m === "beat" || m === "count" || m === "off" ? m : "off";
    setSnapModeState(norm);
  };
  P.useEffect(() => {
    if (!takeAnalysis?.analyzed && Number(y.liveBpm) > 0)
      setGridBpm(Math.round(Number(y.liveBpm) * 100) / 100);
  }, [y.liveBpm, takeAnalysis?.analyzed]);
  const V = (/** @type {Blob | null} */ Q) => Cve({ blob: Q, recordingPreviewUrlRef: p, setRecordingPreviewUrl: k }),
    U = (/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ Q = null, /** @type {string | null} */ nameOverride = null) =>
      kve({
        range: Q,
        recordedBufferRef: c,
        filenameBase: nameOverride || y.filenameBase,
        lastRecordingSourceModeRef: g,
        recordingMarkersRef: f,
        setRecordingMarkers: M,
        setRecordingState: x
      }),
    H = (/** @type {Xen.PointerInput} */ Q) => {
      Ive({
        event: Q,
        hasTake: y.hasTake,
        timelineElement: b.current,
        previewAudio: d.current,
        recordedBuffer: c.current,
        fallbackDurationMs: y.durationMs,
        setRecordingCropDraft: O,
        setRecordingCrop: L,
        seekTo: y.longSessionTake ? (ms) => getLongStreamPlayer().seek(ms) : null
      });
    },
    q = () => {
      hve({ recordingStopTimerRef: l, mediaRecorderRef: o, setRecordingState: x });
    },
    discardRecording = () => {
      const rec = o.current;
      if (!rec || rec.state === "inactive") return false;
      discardedRecordersRef.current.add(rec);
      rec.onstop = null;
      rec.ondataavailable = null;
      rec.onerror = null;
      if (l.current !== null) {
        window.clearTimeout(l.current);
        TV("recording-discard-cleared-timeout");
        l.current = null;
      }
      try {
        rec.__xenLongSessionSink && rec.abort ? rec.abort() : rec.stop();
      } catch {}
      eL("recording-discarded");
      typeof __XenAcousticSync !== "undefined" && __XenAcousticSync.discard();
      longStreamRef.current?.loadMeta(null);
      o.current = null;
      i.current = [];
      c.current = null;
      s.current = null;
      f.current = [];
      M([]);
      w([]);
      setRecordingStereoPeaks(null);
      L(null);
      O(null);
      setSavedCrops([]);
      setTakeAnalysis(null);
      setSnapModeState("off");
      setCropLooping(false);
      E(0);
      V(null);
      x((st) => ({
        ...st,
        isRecording: false,
        hasTake: false,
        spilledToDisk: false,
        durationMs: 0,
        exportStatus: "idle",
        exportMessage: ""
      }));
      return true;
    },
    K = async () => {
      if (y.exportStatus === "encoding" || y.exportStatus === "saving") return;
      longStreamRef.current?.loadMeta(null);
      longSinkRef.current = null;
      previewOffsetRef.current = 0;
      previewEpochRef.current++;
      setSavedCrops([]);
      setTakeAnalysis(null);
      setSnapModeState("off");
      setRecordingStereoPeaks(null);
      setCropLooping(false);
      setGridOriginSec(0);
      await fve({
        ensureAudioReady: t,
        recordingSourceMode: T,
        lastRecordingSourceModeRef: g,
        ensureRecordingDestination: n,
        recordedBufferRef: c,
        recordingChunksRef: i,
        recordingStartAtRef: s,
        recordingMarkersRef: f,
        setRecordingMarkers: M,
        setRecordingWaveform: w,
        setRecordingCrop: L,
        setRecordingCropDraft: O,
        setRecordingPlayheadMs: E,
        updateRecordingPreviewUrl: V,
        getSupportedRecordingMimeType: JJ,
        mediaRecorderRef: o,
        setRecordingState: x,
        stopRecording: q,
        recordingStopTimerRef: l,
        maxRecordingMs: Oy,
        longSessionMode,
        longSinkRef,
        filenameBase: y.filenameBase,
        refreshLongArchives,
        onLongTakeReady: hydrateLongWave,
        discardedRecordersRef
      });
    };
  const addSavedCrop = (range = F, /** @type {string | null} */ customLabel = null) => {
    if (!range || !(range.endMs > range.startMs)) return null;
    const startMs = Math.round(range.startMs),
      endMs = Math.round(range.endMs);
    const id = "crop-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
    setSavedCrops((prev) => {
      if (
        prev.some(
          (item) => Math.abs(item.startMs - startMs) < 20 && Math.abs(item.endMs - endMs) < 20
        )
      )
        return prev;
      const idx = prev.length + 1;
      const label = (customLabel && String(customLabel).trim()) || `Crop ${idx}`;
      return [...prev, { id, label, startMs, endMs, checked: true }];
    });
    return id;
  };
  const addSongPartsAsCrops = () => {
    const parts = takeAnalysis?.parts;
    if (!Array.isArray(parts) || !parts.length) return 0;
    let added = 0;
    setSavedCrops((prev) => {
      const next = [...prev];
      for (let idx = 0; idx < parts.length; idx++) {
        const p = parts[idx];
        const startMs = Math.max(
          0,
          Math.round(/** @type {number} */ (Number.isFinite(p.loopStartSec) ? p.loopStartSec : p.startSec) * 1000)
        );
        const endMs = Math.round(/** @type {number} */ (Number.isFinite(p.loopEndSec) ? p.loopEndSec : p.endSec) * 1000);
        if (!(endMs - startMs >= 50)) continue;
        if (
          next.some(
            (item) => Math.abs(item.startMs - startMs) < 25 && Math.abs(item.endMs - endMs) < 25
          )
        )
          continue;
        const barsTxt = p.bars ? ` (${p.bars}b)` : "";
        const label = `Part ${p.label || String.fromCharCode(65 + (idx % 26))}${barsTxt}`;
        next.push({
          id:
            "part-" +
            Date.now().toString(36) +
            "-" +
            idx +
            "-" +
            Math.random().toString(36).slice(2, 5),
          label,
          startMs,
          endMs,
          checked: true
        });
        added++;
      }
      return next;
    });
    if (added > 0)
      x((st) => ({
        ...st,
        exportStatus: "ready",
        exportMessage: `Added ${added} analyzed song part${added === 1 ? "" : "s"} to Kept Crops for Download / Send.`
      }));
    return added;
  };
  const toggleSavedCrop = (/** @type {string} */ id) =>
    setSavedCrops((prev) =>
      prev.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  const renameSavedCrop = (/** @type {string} */ id, /** @type {string} */ label) =>
    setSavedCrops((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, label: String(label || "").slice(0, 48) } : item
      )
    );
  const removeSavedCrop = (/** @type {string} */ id) => setSavedCrops((prev) => prev.filter((item) => item.id !== id));
  const clearSavedCrops = () => setSavedCrops([]);
  const seekTake = (/** @type {number} */ ms) => {
    const dur = IW(c.current, y.durationMs);
    const clamped = clampNum(Math.round(ms), 0, dur);
    if (y.longSessionTake) {
      getLongStreamPlayer().seek(clamped);
    } else if (d.current) {
      try {
        d.current.currentTime = clamped / 1000;
      } catch {}
      E(clamped);
    }
  };
  const auditionRange = async (/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ range, loop = false) => {
    if (!range || !(range.endMs > range.startMs)) return;
    if (y.longSessionTake) {
      const meta = longSinkRef.current?.meta;
      if (!meta) return;
      setCropLooping(!!loop);
      await getLongStreamPlayer().play({
        meta,
        startMs: range.startMs,
        rangeStartMs: range.startMs,
        endMs: range.endMs,
        loop: !!loop
      });
      return;
    }
    if (d.current) {
      setCropLooping(!!loop);
      d.current.loop = false;
      try {
        d.current.currentTime = range.startMs / 1000;
        void d.current.play?.();
      } catch {}
    }
  };
  const stopCropLoop = () => {
    setCropLooping(false);
    if (y.longSessionTake) {
      longStreamRef.current?.pause();
      return;
    }
    if (d.current) {
      d.current.loop = false;
      try {
        d.current.pause();
      } catch {}
    }
  };
  P.useEffect(() => {
    if (!cropLooping || y.longSessionTake || !F || !d.current) return;
    let raf = 0;
    const step = () => {
      const el = d.current;
      if (el && !el.paused && F) {
        const ms = el.currentTime * 1000;
        if (ms >= F.endMs - 12 || ms < F.startMs - 50) {
          try {
            el.currentTime = F.startMs / 1000;
          } catch {}
        }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [cropLooping, y.longSessionTake, F?.startMs, F?.endMs]);
  /** Up to two minutes of the take, left and right mixed, for the analysis. */
  const extractMonoWindow = async (/** @type {number} */ startSec, /** @type {number} */ spanSec) => {
    if (y.longSessionTake) {
      const meta = longSinkRef.current?.meta;
      if (!meta) throw Error("No archived take loaded.");
      const sr = meta.sampleRate,
        totalSec = meta.frames / sr;
      const s0 = Math.max(0, Math.min(totalSec, startSec));
      const maxSpan = Math.min(120, Math.max(0.5, totalSec - s0));
      const dur = Math.min(maxSpan, Math.max(0.5, spanSec));
      const first = Math.max(0, Math.floor(s0 * sr)),
        last = Math.min(meta.frames, Math.ceil((s0 + dur) * sr));
      if (last - first < Math.floor(sr * 0.5))
        throw Error("Audio excerpt is too short for analysis.");
      const interleaved = await __xenLongMasterPCM.readFrames(meta, first, last);
      const samples = new Float32Array(last - first);
      for (let k = 0; k < samples.length; k++)
        samples[k] = (interleaved[k * 2] + interleaved[k * 2 + 1]) * 0.5;
      return {
        asset: { monoSamples: samples, sampleRate: sr, originalDuration: samples.length / sr },
        originOffsetSec: first / sr
      };
    }
    const buf = c.current;
    if (!buf) throw Error("No take buffer available.");
    const sr = buf.sampleRate,
      totalSec = buf.duration;
    const s0 = Math.max(0, Math.min(totalSec, startSec));
    const dur = Math.min(totalSec - s0, Math.max(0.5, spanSec));
    const first = Math.max(0, Math.floor(s0 * sr)),
      last = Math.min(buf.length, Math.ceil((s0 + dur) * sr));
    if (last - first < Math.floor(sr * 0.5))
      throw Error("Audio excerpt is too short for analysis.");
    const ch0 = buf.getChannelData(0),
      ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null;
    const samples = new Float32Array(last - first);
    for (let k = 0; k < samples.length; k++)
      samples[k] = ch1 ? (ch0[first + k] + ch1[first + k]) * 0.5 : ch0[first + k];
    return {
      asset: { monoSamples: samples, sampleRate: sr, originalDuration: samples.length / sr },
      originOffsetSec: first / sr
    };
  };
  const analyzeTakeGrid = async (/** @type {{ startMs: number; endMs: number } | null} */ range = null) => {
    if (analyzingGrid || !y.hasTake) return;
    setAnalyzingGrid(true);
    x((st) => ({
      ...st,
      exportStatus: "encoding",
      exportMessage: "Running Wave-Editor audio & song-structure analysis…"
    }));
    try {
      const labMod = typeof __xenLoadDeferred === "function" ? __xenLoadDeferred("lab") : null;
      const meter = globalThis.__xenMeterAnalysis || labMod?.meterAnalysis;
      const analyzeParts = globalThis.__xenAnalyzeSongParts || labMod?.analyzeSongParts;
      if (!meter || typeof meter.analyze !== "function")
        throw Error("Wave-Editor meter analysis engine unavailable.");
      const totalSec = Math.max(0.1, IW(c.current, y.durationMs) / 1000);
      const baseStart = y.longSessionTake
        ? range
          ? Math.max(0, range.startMs / 1000 - 4)
          : Math.max(0, previewOffsetRef.current / 1000)
        : 0;
      const baseSpan = y.longSessionTake ? Math.min(120, totalSec - baseStart) : totalSec;
      const { asset, originOffsetSec } = await extractMonoWindow(baseStart, baseSpan);
      const hasCustomRange = !!(range && range.endMs - range.startMs >= 600);
      const focusStart = hasCustomRange
        ? Math.max(
            0,
            Math.min(asset.originalDuration - 0.5, range.startMs / 1000 - originOffsetSec)
          )
        : 0;
      const focusDur = hasCustomRange
        ? Math.min(
            45,
            Math.min(asset.originalDuration - focusStart, (range.endMs - range.startMs) / 1000)
          )
        : Math.min(45, asset.originalDuration);
      let songRes = null;
      if (typeof analyzeParts === "function" && asset.originalDuration >= 3) {
        try {
          songRes = await analyzeParts(asset);
        } catch (eParts) {
          console.warn("[xensonar][recorder] song-parts analysis fallback", eParts);
        }
      }
      let meterRes = null;
      try {
        meterRes = meter.analyze(asset, focusStart, focusDur);
      } catch (eMeter) {
        console.warn("[xensonar][recorder] meter analysis fallback", eMeter);
      }
      const shiftTime = (/** @type {number} */ t) => Math.max(0, Math.min(totalSec, originOffsetSec + t));
      const shiftPart = (/** @type {any} */ p) => ({
        ...p,
        startSec: shiftTime(p.startSec),
        endSec: shiftTime(p.endSec),
        loopStartSec: shiftTime(Number.isFinite(p.loopStartSec) ? p.loopStartSec : p.startSec),
        loopEndSec: shiftTime(Number.isFinite(p.loopEndSec) ? p.loopEndSec : p.endSec),
        subParts: Array.isArray(p.subParts)
          ? p.subParts.map((/** @type {any} */ sp) => ({
              ...sp,
              startSec: shiftTime(sp.startSec),
              endSec: shiftTime(sp.endSec),
              loopStartSec: shiftTime(sp.loopStartSec),
              loopEndSec: shiftTime(sp.loopEndSec)
            }))
          : null
      });
      const shiftedParts = Array.isArray(songRes?.parts) ? songRes.parts.map(shiftPart) : [];
      const shiftedGrid = songRes?.grid
        ? {
            ...songRes.grid,
            bars: Array.isArray(songRes.grid.bars) ? songRes.grid.bars.map(shiftTime) : [],
            segments: Array.isArray(songRes.grid.segments)
              ? songRes.grid.segments.map(shiftTime)
              : []
          }
        : null;
      if (songRes?.ok && songRes.rhythmic && songRes.bpm > 0) {
        const detectedBpm =
          Math.round(
            (hasCustomRange && meterRes?.ok && meterRes.segmentBpm > 0
              ? meterRes.segmentBpm
              : songRes.bpm) * 100
          ) / 100;
        const detectedCounts = Math.max(
          1,
          Math.min(32, Math.round(songRes.segmentsPerBar || meterRes?.best?.segmentsPerBar || 4))
        );
        const originSec = shiftedGrid?.bars?.length
          ? shiftedGrid.bars[0]
          : Number.isFinite(meterRes?.startPreciseSec)
            ? shiftTime(meterRes.startPreciseSec)
            : originOffsetSec;
        setGridBpm(detectedBpm);
        setCountsPerBar(detectedCounts);
        setGridOriginSec(originSec);
        setTakeAnalysis({
          analyzed: true,
          rhythmic: true,
          bpm: detectedBpm,
          countsPerBar: detectedCounts,
          gridOriginSec: originSec,
          confidence: Number(meterRes?.confidence ?? songRes.tempo?.fit ?? 0.7),
          grid: shiftedGrid,
          parts: shiftedParts,
          barCount: songRes.barCount || shiftedGrid?.bars?.length || 0,
          reason: null
        });
        setSnapModeState("bar");
        x((st) => ({
          ...st,
          exportStatus: "ready",
          exportMessage: `Analyzed: ${detectedBpm.toFixed(2)} BPM · ${detectedCounts} counts/bar · ${shiftedParts.length} song part${shiftedParts.length === 1 ? "" : "s"} · Snap → Bar active.`
        }));
        return;
      }
      if (meterRes?.ok && meterRes.segmentBpm > 0) {
        const detectedBpm = Math.round(meterRes.segmentBpm * 100) / 100;
        const detectedCounts = Math.max(
          1,
          Math.min(32, Math.round(meterRes.best?.segmentsPerBar || countsPerBar || 4))
        );
        const originSec = Number.isFinite(meterRes.startPreciseSec)
          ? shiftTime(meterRes.startPreciseSec)
          : originOffsetSec;
        const barSec = (60 / detectedBpm) * detectedCounts;
        const nBars = Math.max(1, Math.round(asset.originalDuration / Math.max(0.25, barSec)));
        const fallbackParts = shiftedParts.length
          ? shiftedParts
          : [
              {
                index: 0,
                label: "A",
                colorIndex: 0,
                color: "#38bdf8",
                startSec: originOffsetSec,
                endSec: shiftTime(asset.originalDuration),
                loopStartSec: originSec,
                loopEndSec: Math.min(shiftTime(asset.originalDuration), originSec + nBars * barSec),
                bars: nBars,
                segments: nBars * detectedCounts,
                segmentsPerBar: detectedCounts,
                bpm: detectedBpm,
                subParts: null
              }
            ];
        setGridBpm(detectedBpm);
        setCountsPerBar(detectedCounts);
        setGridOriginSec(originSec);
        setTakeAnalysis({
          analyzed: true,
          rhythmic: true,
          bpm: detectedBpm,
          countsPerBar: detectedCounts,
          gridOriginSec: originSec,
          confidence: Number(meterRes.confidence ?? 0.5),
          grid: shiftedGrid,
          parts: fallbackParts,
          barCount: nBars,
          reason: null
        });
        setSnapModeState("bar");
        x((st) => ({
          ...st,
          exportStatus: "ready",
          exportMessage: `Analyzed: ${detectedBpm.toFixed(2)} BPM · ${detectedCounts} counts/bar (downbeat @ ${originSec.toFixed(2)} s) · Snap → Bar active.`
        }));
        return;
      }
      const reason = songRes?.reason || meterRes?.reason || "No clear rhythmic pulse detected.";
      setTakeAnalysis({
        analyzed: true,
        rhythmic: false,
        bpm: null,
        countsPerBar: null,
        gridOriginSec: 0,
        confidence: 0,
        grid: null,
        parts: shiftedParts,
        barCount: 0,
        reason
      });
      setSnapModeState("off");
      x((st) => ({
        ...st,
        exportStatus: "ready",
        exportMessage: `Analyzed: ${reason} Free crop active (Snap Off).`
      }));
    } catch (err) {
      x((st) => ({
        ...st,
        exportStatus: "error",
        exportMessage: `Analysis failed: ${err?.message || err}`
      }));
    } finally {
      setAnalyzingGrid(false);
    }
  };
  const microCorrectCrop = async (range = F) => {
    if (!y.hasTake || !range || !(range.endMs > range.startMs)) return;
    const labMod = typeof __xenLoadDeferred === "function" ? __xenLoadDeferred("lab") : null;
    const meter = globalThis.__xenMeterAnalysis || labMod?.meterAnalysis;
    if (!meter || typeof meter.microCorrect !== "function") {
      x((st) => ({
        ...st,
        exportStatus: "error",
        exportMessage: "Wave-Editor attack micro-correction engine unavailable."
      }));
      return;
    }
    try {
      const startSec = range.startMs / 1000,
        durSec = (range.endMs - range.startMs) / 1000;
      const pad = Math.min(6, Math.max(2, durSec * 0.75));
      const winStart = Math.max(0, startSec - pad);
      const { asset, originOffsetSec } = await extractMonoWindow(winStart, durSec + pad * 2);
      const localStart = Math.max(0, startSec - originOffsetSec);
      const res = meter.microCorrect(asset, localStart, durSec);
      if (!res?.ok || !res.corrected) {
        x((st) => ({
          ...st,
          exportStatus: "ready",
          exportMessage: res?.reason || "No attack boundary found to micro-correct."
        }));
        return;
      }
      const totalMs = IW(c.current, y.durationMs);
      const nextStartMs = clampNum(
        Math.round((originOffsetSec + res.corrected.startSec) * 1000),
        0,
        totalMs - 50
      );
      const nextEndMs = clampNum(
        Math.round((originOffsetSec + res.corrected.startSec + res.corrected.durationSec) * 1000),
        nextStartMs + 50,
        totalMs
      );
      L({ startMs: nextStartMs, endMs: nextEndMs });
      const nextBpm = Math.round(res.corrected.bpm * 100) / 100;
      if (nextBpm > 20 && nextBpm < 400) setGridBpm(nextBpm);
      const dS = Math.round((res.changeStartSec || 0) * 1000),
        dE = Math.round((res.changeEndSec || 0) * 1000);
      x((st) => ({
        ...st,
        exportStatus: "ready",
        exportMessage: `Fitted crop to attacks (${res.corrected.segments} counts · ${nextBpm.toFixed(2)} BPM · Δstart ${dS >= 0 ? "+" : ""}${dS} ms, Δend ${dE >= 0 ? "+" : ""}${dE} ms).`
      }));
    } catch (err) {
      x((st) => ({
        ...st,
        exportStatus: "error",
        exportMessage: `Fit attacks failed: ${err?.message || err}`
      }));
    }
  };
  const Y = (/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ customRange = null, /** @type {string | null} */ nameOverride = null) =>
      y.longSessionTake
        ? downloadLongSessionPart(customRange, nameOverride)
        : U(customRange, nameOverride),
    J = (/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ customRange = null, /** @type {string | null} */ nameOverride = null) => {
      const targetRange = customRange || F;
      return targetRange ? Y(targetRange, nameOverride) : Promise.resolve();
    },
    /** @type {(what?: string, options?: { syncTones?: boolean; bitDepth?: number; rangeOverride?: import('../ts/runtime/recorderState').TakeRange | null; nameOverride?: string | null }) => Promise<void>} */
    downloadFlac = async (
      Q = "full",
      { syncTones = false, bitDepth = 16, rangeOverride = null, nameOverride = null } = {}
    ) => {
      const range = rangeOverride || (Q === "crop" ? F : null);
      if ((Q === "crop" && !range) || flacBusyRef.current) return;
      const baseTitle = nameOverride || y.filenameBase;
      if (y.longSessionTake) {
        const meta = longSinkRef.current?.meta;
        if (!meta) {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: "No archived take for FLAC export."
          }));
          return;
        }
        if (Q === "crop" && !range) {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: "Select a region on the timeline first."
          }));
          return;
        }
        flacBusyRef.current = true;
        setFlacBusy(true);
        x((st) => ({
          ...st,
          exportStatus: "encoding",
          exportMessage: `Encoding single FLAC ${bitDepth}-bit from browser archive…`
        }));
        try {
          const frameRange = range
            ? {
                first: Math.max(0, Math.round((range.startMs / 1e3) * meta.sampleRate)),
                last: Math.min(meta.frames, Math.round((range.endMs / 1e3) * meta.sampleRate))
              }
            : null;
          const exported = /** @type {{ file: Blob; release(): Promise<any>; storage: string }} */ (await __xenLongSessionEncodeFlac(
            meta,
            bitDepth,
            (/** @type {number} */ progress) => {
              const percent = Math.round(progress * 100);
              x((st) =>
                st.exportMessage === `Encoding FLAC ${bitDepth}: ${percent}%`
                  ? st
                  : {
                      ...st,
                      exportStatus: "encoding",
                      exportMessage: `Encoding FLAC ${bitDepth}: ${percent}%`
                    }
              );
            },
            frameRange
          ));
          if (longSinkRef.current?.meta?.id !== meta.id) {
            await exported.release().catch(() => {});
            return;
          }
          const file = exported.file;
          const filename =
            (String(baseTitle || "xensonar-take")
              .replace(/[^a-z0-9_-]/gi, "_")
              .slice(0, 80) || "xensonar-take") + `${range ? "-crop" : ""}-${bitDepth}bit.flac`;
          Ave(file, filename, 3600000, exported.release);
          x((st) => ({
            ...st,
            exportStatus: "ready",
            exportMessage: `Single FLAC ${bitDepth} download started (${(file.size / 1048576).toFixed(1)} MiB, ${exported.storage === "idb" ? "IndexedDB fallback" : "OPFS"}). Original Float32 archive retained.`
          }));
        } catch (error) {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: `Long FLAC failed: ${error instanceof Error ? error.message : String(error)}. Original recording is safe.`
          }));
        } finally {
          flacBusyRef.current = false;
          setFlacBusy(false);
        }
        return;
      }
      const recorded = c.current;
      if (!recorded) {
        x((state) => ({
          ...state,
          exportStatus: "error",
          exportMessage: "No recording available."
        }));
        return;
      }
      flacBusyRef.current = !0;
      setFlacBusy(!0);
      x((state) => ({ ...state, exportStatus: "encoding", exportMessage: "Encoding FLAC …" }));
      try {
        const acousticPlan = f319AcousticPlan(recorded, range, syncTones ? f.current : []);
        acousticPlan.stamped = !!syncTones;
        const blob = await f319RecorderFlacEncode(
          recorded,
          range,
          (/** @type {number} */ progress) => {
            const percent = Math.max(0, Math.min(100, Math.round(progress * 100)));
            x((state) =>
              state.exportMessage === `Encoding FLAC: ${percent}%`
                ? state
                : { ...state, exportMessage: `Encoding FLAC: ${percent}%` }
            );
          },
          acousticPlan,
          bitDepth
        );
        const duration = range ? range.endMs - range.startMs : Math.round(recorded.duration * 1000);
        const filename = FW(baseTitle, g.current, duration, range).replace(
          /\.wav$/i,
          `-${bitDepth}bit${syncTones ? "-diagnostic-sync" : ""}.flac`
        );
        Ave(blob, filename);
        __XenAcousticSync.exported({ filename, plan: acousticPlan, format: "flac" });
        if (range) {
          const marks = EW(f.current, range);
          f.current = marks;
          M(marks);
        }
        x((state) => ({
          ...state,
          exportStatus: "ready",
          exportMessage: `FLAC download started (${(blob.size / 1048576).toFixed(2)} MB).`
        }));
      } catch (error) {
        x((state) => ({
          ...state,
          exportStatus: "error",
          exportMessage: `FLAC export failed: ${error instanceof Error ? error.message : String(error)}`
        }));
      } finally {
        flacBusyRef.current = !1;
        setFlacBusy(!1);
      }
    },
    Z = async (
      Q = "full",
      __target = /** @type {import('../ts/runtime/recorderState').TakeTarget} */ ("editor"),
      { rangeOverride = /** @type {import('../ts/runtime/recorderState').TakeRange | null} */ (null), labelOverride = /** @type {string | null} */ (null), skipNavigate = false } = {}
    ) => {
      const __where =
        __target === "multitrack"
          ? "Multitrack"
          : __target === "material"
            ? "Material Track"
            : "Wave Editor";
      const meterMeta = { bpm: gridBpm, countsPerBar };
      const chosenRange = rangeOverride || (Q === "crop" ? F : null);
      if (y.longSessionTake) {
        const meta = longSinkRef.current?.meta;
        if (!meta || !chosenRange) {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: `Choose an excerpt on the archive timeline before Send to ${__where}.`
          }));
          return;
        }
        const first = Math.max(0, Math.round((chosenRange.startMs / 1000) * meta.sampleRate));
        const last = Math.min(
          meta.frames,
          Math.round((chosenRange.endMs / 1000) * meta.sampleRate)
        );
        if (last <= first || last - first > 120 * meta.sampleRate) {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: "Choose a crop no longer than 120 seconds for direct Send."
          }));
          return;
        }
        x((st) => ({
          ...st,
          exportStatus: "encoding",
          exportMessage: `Preparing selected archived audio for ${__where}…`
        }));
        try {
          const interleaved = await __xenLongMasterPCM.readFrames(meta, first, last);
          if (longSinkRef.current?.meta?.id !== meta.id) return;
          const /** @type {AudioContext} */ ctx = await t();
          const /** @type {AudioBuffer} */ buf = ctx.createBuffer(2, last - first, meta.sampleRate),
            left = buf.getChannelData(0),
            right = buf.getChannelData(1);
          for (let idx = 0; idx < last - first; idx++) {
            left[idx] = interleaved[idx * 2];
            right[idx] = interleaved[idx * 2 + 1];
          }
          if (typeof globalThis.__xenSealAudioBuffer === "function")
            globalThis.__xenSealAudioBuffer(buf, 1);
          const result = await Rve({
            buffer: buf,
            filenameBase: labelOverride || y.filenameBase,
            sourceMode: g.current,
            markers: f.current,
            target: __target,
            meterMeta,
            labelOverride,
            skipNavigate
          });
          x((st) => ({ ...st, exportStatus: "ready", exportMessage: result.exportMessage }));
        } catch (error) {
          x((st) => ({
            ...st,
            exportStatus: "error",
            exportMessage: `Archive Send failed: ${error.message}`
          }));
        }
        return;
      }
      if (Q === "crop" && !chosenRange) return;
      await Pve({
        range: chosenRange,
        recordedBufferRef: c,
        filenameBase: labelOverride || y.filenameBase,
        lastRecordingSourceModeRef: g,
        recordingMarkersRef: f,
        setRecordingMarkers: M,
        setRecordingState: x,
        target: __target,
        meterMeta,
        labelOverride,
        skipNavigate
      });
    },
    te = (Q = "key", /** @type {'left' | 'right' | null} */ side = null) => {
      if (Q === "side") {
        const mark = (/** @type {import('../ts/runtime/recorderState').RecordingMarker | null} */ marker, /** @type {boolean} */ active) => {
          if (typeof __XenSoundTrace !== "undefined")
            __XenSoundTrace.sideMarker(side, marker, active);
        };
        const ne = t8({
          source: Q,
          side,
          isRecording: y.isRecording,
          recordingStartAtRef: s,
          recordingMarkersRef: f,
          setRecordingMarkers: M,
          setRecordingState: x,
          setLogoMarkerPulses: j,
          onMarker: (/** @type {{ marker: import('../ts/runtime/recorderState').RecordingMarker }} */ { marker }) => {
            mark(marker, !0);
            __XenAcousticSync.record(marker, Q);
          }
        });
        if (!ne && y.isRecording) return !1;
        if (!ne && !(typeof __XenSoundTrace !== "undefined" && __XenSoundTrace.enabled)) return !1;
        if (!ne) mark(null, !1);
        return !0;
      }
      return (
        t8({
          source: Q,
          isRecording: y.isRecording,
          recordingStartAtRef: s,
          recordingMarkersRef: f,
          setRecordingMarkers: M,
          setRecordingState: x,
          setLogoMarkerPulses: j,
          onMarker: (/** @type {{ marker: import('../ts/runtime/recorderState').RecordingMarker }} */ { marker }) => __XenAcousticSync.record(marker, Q)
        }) === !0
      );
    };
  P.useEffect(() => {
    const cb = () => {
      if (!y.isRecording) return null;
      const ok = te("runtime-diagnostic");
      if (!ok) return null;
      const marker = f.current[f.current.length - 1];
      return marker
        ? {
            id: marker.id,
            timeMs: marker.timeMs,
            perfMs: marker.perfMs,
            recordingId: __XenAcousticSync.activeRecordingId,
            source: "runtime-diagnostic"
          }
        : null;
    };
    window.__XenRecorderSyncMark = cb;
    return () => {
      if (window.__XenRecorderSyncMark === cb) delete window.__XenRecorderSyncMark;
    };
  }, [y.isRecording]);
  P.useEffect(() => {
    let alive = true;
    __xenLongMasterPCM
      .list()
      .then((archives) => {
        if (!alive) return;
        setLongArchiveList(archives);
        const meta = archives[0];
        if (!meta) return;
        x((state) => {
          if (state.isRecording || state.hasTake) return state;
          longSinkRef.current = { id: meta.id, meta };
          const marks = Array.isArray(meta.markers) ? meta.markers : [];
          f.current = marks;
          M(marks);
          g.current = meta.sourceMode || "with_drums";
          const parts = __xenLongMasterPCM.numberOfSegments(meta);
          return {
            ...state,
            hasTake: true,
            isRecording: false,
            longSessionTake: true,
            spilledToDisk: true,
            longSessionParts: parts,
            longSessionPartIndex: 0,
            filenameBase: meta.filenameBase || state.filenameBase,
            longTakeId: meta.id,
            liveBpm: meta.liveBpm ?? state.liveBpm,
            durationMs: Math.round((meta.frames / meta.sampleRate) * 1000),
            exportStatus: "ready",
            exportMessage: `Recovered ${meta.status === "partial" ? "partial" : "complete"} browser archive. Export as one continuous WAV/FLAC.`
          };
        });
        if (!y.isRecording && !y.hasTake) void hydrateLongWave(meta);
      })
      .catch((error) => console.warn("[xensonar] Long session recovery unavailable", error));
    return () => {
      alive = false;
    };
  }, []);
  Bve({
    recordingMarkers: A,
    recordingMarkersRef: f,
    recordingPreviewUrlRef: p,
    recordingState: y,
    recordingStartAtRef: s,
    setRecordingState: x,
    addRecordingMarker: te,
    isEditableTarget: r,
    isForgeHotkeyTarget: a,
    recordingPreviewUrl: R,
    recordingPreviewAudioRef: d,
    recordedBufferRef: c,
    setRecordingPlayheadMs: E,
    recordingStopTimerRef: l,
    mediaRecorderRef: o,
    previewOffsetRef
  });
  function onLongPreviewEnded() {}
  /** @param {import('../ts/runtime/longRecording').LongTake} meta */
  async function hydrateLongWave(meta) {
    const epoch = ++previewEpochRef.current;
    previewOffsetRef.current = 0;
    V(null);
    getLongStreamPlayer().loadMeta(meta);
    try {
      const stereo =
        typeof __xenLongMasterPCM.getStereoPeaks === "function"
          ? await __xenLongMasterPCM.getStereoPeaks(meta, 1024)
          : null;
      const peaks = stereo
        ? stereo.left.map((lv, idx) => Math.max(lv, stereo.right[idx] || 0))
        : await __xenLongMasterPCM.getPeaks(meta, 1024);
      if (longSinkRef.current?.meta?.id !== meta.id || epoch !== previewEpochRef.current) return;
      setRecordingStereoPeaks(stereo);
      w(peaks);
    } catch (error) {
      if (longSinkRef.current?.meta?.id === meta.id)
        x((st) => ({
          ...st,
          exportStatus: "error",
          exportMessage: `Archive waveform failed: ${error.message}`
        }));
    }
  }
  async function refreshLongArchives() {
    try {
      setLongArchiveList(await __xenLongMasterPCM.list());
    } catch (error) {
      console.warn("[xensonar] Archive list unavailable", error);
    }
  }
  /** @param {string} id */
  function selectLongArchive(id) {
    const meta = longArchiveList.find((x) => x.id === id);
    if (!meta || y.isRecording) return;
    if (
      y.hasTake &&
      !y.longSessionTake &&
      !window.confirm(
        "Switching to an archived long session will discard your current unsaved short take. Continue?"
      )
    )
      return;
    longSinkRef.current = { id: meta.id, meta };
    previewEpochRef.current++;
    previewOffsetRef.current = 0;
    const marks = Array.isArray(meta.markers) ? meta.markers : [];
    f.current = marks;
    M(marks);
    g.current = meta.sourceMode || "with_drums";
    c.current = null;
    V(null);
    w([]);
    setRecordingStereoPeaks(null);
    L(null);
    O(null);
    setSavedCrops([]);
    setTakeAnalysis(null);
    setSnapModeState("off");
    setCropLooping(false);
    E(0);
    void hydrateLongWave(meta);
    const parts = __xenLongMasterPCM.numberOfSegments(meta);
    x((st) => ({
      ...st,
      hasTake: true,
      isRecording: false,
      longSessionTake: true,
      spilledToDisk: true,
      longSessionParts: parts,
      longSessionPartIndex: 0,
      longTakeId: meta.id,
      liveBpm: meta.liveBpm ?? st.liveBpm,
      durationMs: Math.round((meta.frames / meta.sampleRate) * 1000),
      exportStatus: "ready",
      exportMessage: `Archived ${meta.status} session selected. Full-length streaming playback & continuous WAV/FLAC export ready.`
    }));
  }
  async function downloadLongSessionPart(/** @type {import('../ts/runtime/recorderState').TakeRange | null} */ range = null, /** @type {string | null} */ nameOverride = null) {
    const meta = longSinkRef.current?.meta;
    if (!meta) {
      x((st) => ({
        ...st,
        exportStatus: "error",
        exportMessage: "No archived session available."
      }));
      return;
    }
    x((st) => ({
      ...st,
      exportStatus: "encoding",
      exportMessage: "Preparing one continuous lossless WAV …"
    }));
    try {
      const first = range ? Math.max(0, Math.round((range.startMs / 1000) * meta.sampleRate)) : 0;
      const last = range
        ? Math.min(meta.frames, Math.round((range.endMs / 1000) * meta.sampleRate))
        : meta.frames;
      const wav = /** @type {any} */ (range
        ? await __xenLongMasterPCM.exportRange(meta, first, last)
        : await __xenLongMasterPCM.exportWhole(meta, {
            onProgress: (/** @type {number} */ p) => {
              const percent = Math.round(p * 100);
              x((st) => ({
                ...st,
                exportStatus: "encoding",
                exportMessage: `Preparing one continuous WAV: ${percent}%`
              }));
            }
          }));
      if (longSinkRef.current?.meta?.id !== meta.id) return;
      const base =
        String(nameOverride || y.filenameBase || "xensonar-take")
          .replace(/[^a-z0-9_-]/gi, "_")
          .slice(0, 80) || "xensonar-take";
      Ave(wav, `${base}${range ? "-crop" : ""}.wav`, wav.size > 104857600 ? 600000 : 4000);
      x((st) => ({
        ...st,
        exportStatus: "ready",
        exportMessage: `${range ? "Crop" : "Continuous"} WAV download started (${(wav.size / 1048576).toFixed(1)} MiB). Original retained in browser archive.`
      }));
    } catch (error) {
      x((st) => ({
        ...st,
        exportStatus: "error",
        exportMessage: `Continuous WAV export failed: ${error instanceof Error ? error.message : String(error)}`
      }));
    }
  }

  function downloadLongSessionMarkers() {
    const meta = longSinkRef.current?.meta;
    if (!meta) return;
    const markers = Array.isArray(meta.markers) ? meta.markers : [];
    const sidecar = {
      format: "XenSonar Continuous Master Recording Markers v2",
      recordingId: meta.id,
      sampleRate: meta.sampleRate,
      frames: meta.frames,
      sourceMode: meta.sourceMode || "with_drums",
      internalBlockBytes: __xenLongMasterPCM.BATCH_BYTES,
      markers
    };
    const filename =
      String(meta.filenameBase || "xensonar-take")
        .replace(/[^a-z0-9_-]/gi, "_")
        .slice(0, 80) || "xensonar-take";
    Ave(
      new Blob([JSON.stringify(sidecar, null, 2)], { type: "application/json" }),
      filename + "_markers.json"
    );
  }
  /* EYE-03: a take deleted in the Package Station inventory leaves this list and, if it is the loaded take, the recorder. */
  P.useEffect(() => {
    const changed = (/** @type {any} */ event) => {
      const id = event.detail?.id;
      void refreshLongArchives();
      if (!id || longSinkRef.current?.meta?.id !== id) return;
      longStreamRef.current?.loadMeta(null);
      longSinkRef.current = null;
      previewEpochRef.current++;
      setSavedCrops([]);
      setTakeAnalysis(null);
      setSnapModeState("off");
      setRecordingStereoPeaks(null);
      L(null);
      O(null);
      setCropLooping(false);
      x((st) =>
        st.isRecording
          ? st
          : {
              ...st,
              hasTake: false,
              longSessionTake: false,
              spilledToDisk: false,
              longSessionParts: 0,
              longSessionPartIndex: 0,
              longTakeId: null,
              durationMs: 0,
              exportStatus: "idle",
              exportMessage: "Long session deleted from browser storage."
            }
      );
    };
    window.addEventListener("xensonar:long-archives-changed", changed);
    return () => window.removeEventListener("xensonar:long-archives-changed", changed);
  }, []);
  async function deleteLongSessionTake() {
    const meta = longSinkRef.current?.meta;
    if (
      !meta ||
      !window.confirm("Delete this archived session permanently? Export the continuous WAV first.")
    )
      return;
    try {
      longStreamRef.current?.loadMeta(null);
      await __xenLongMasterPCM.remove(meta.id, meta.parts);
      await refreshLongArchives();
      previewEpochRef.current++;
      if (longSinkRef.current?.meta?.id === meta.id) {
        longSinkRef.current = null;
        setSavedCrops([]);
        setTakeAnalysis(null);
        setSnapModeState("off");
        setRecordingStereoPeaks(null);
        L(null);
        O(null);
        setCropLooping(false);
        x((st) => ({
          ...st,
          hasTake: false,
          longSessionTake: false,
          spilledToDisk: false,
          longSessionParts: 0,
          longSessionPartIndex: 0,
          longTakeId: null,
          durationMs: 0,
          exportStatus: "idle",
          exportMessage: "Long session deleted from browser storage."
        }));
      }
    } catch (error) {
      x((st) => ({
        ...st,
        exportStatus: "error",
        exportMessage: `Could not delete long session: ${error.message}`
      }));
    }
  }
  const longStreamPlayer = {
    ...longStreamState,
    togglePlay: () => getLongStreamPlayer().togglePlay(),
    pause: () => longStreamRef.current?.pause(),
    seek: (/** @type {number} */ ms) => getLongStreamPlayer().seek(ms),
    setVolume: (/** @type {number} */ vol) => getLongStreamPlayer().setVolume(vol),
    toggleMute: () => getLongStreamPlayer().toggleMute()
  };
  const X = (/** @type {'left' | 'right'} */ Q) => {
    e8(Q, W);
  };
  /* STEMS-05: the Rec / Enough! button also drives the stem recorder when "Rec also records stems" is on */ P.useEffect(() => {
    if (typeof __XenStemRecorder !== "undefined") __XenStemRecorder.followTake(!!y.isRecording);
  }, [y.isRecording]);
  return {
    recordingState: y,
    setRecordingState: x,
    recordingActive: y.isRecording,
    logoMarkerPulses: G,
    sideMarkerPulses: N,
    addRecordingMarker: te,
    triggerSideMarkerPulse: X,
    recordingTake: {
      recordingSourceMode: T,
      setRecordingSourceMode: _,
      recordingState: y,
      stopRecording: q,
      discardRecording,
      startRecording: K,
      formatDuration: My,
      addRecordingMarker: te,
      setRecordingState: x,
      recordingMarkers: A,
      maxRecordingMs: Oy,
      longSessionMode,
      setLongSessionMode,
      downloadLongSessionPart,
      downloadLongSessionMarkers,
      deleteLongSessionTake,
      longArchiveList,
      selectLongArchive,
      onLongPreviewEnded,
      longStreamPlayer,
      downloadRecordingWav: Y,
      downloadRecordingCropWav: J,
      downloadRecordingFlac: downloadFlac,
      flacBusy,
      sendRecordingToMaterialForge: Z,
      recordingCrop: F,
      setRecordingCrop: L,
      recordingCropDraft: B,
      setRecordingCropDraft: O,
      savedCrops,
      addSavedCrop,
      addSongPartsAsCrops,
      toggleSavedCrop,
      renameSavedCrop,
      removeSavedCrop,
      clearSavedCrops,
      snapMode,
      setSnapMode,
      gridBpm,
      setGridBpm,
      countsPerBar,
      setCountsPerBar,
      gridOriginSec,
      setGridOriginSec,
      analyzingGrid,
      analyzeTakeGrid,
      takeAnalysis,
      microCorrectCrop,
      seekTake,
      auditionRange,
      cropLooping,
      stopCropLoop,
      getRecordedBuffer: () => c.current,
      recordingPreviewUrl: R,
      recordingPreviewAudioRef: d,
      recordingTimelineRef: b,
      handleTimelinePointerDown: H,
      recordingWaveform: v,
      recordingStereoPeaks,
      recordingPlayheadMs: I
    }
  };
}
function Nve(/** @type {Xen.Props<'nexusParamsRef'>} */ { nexusParamsRef: e }) {
  return () =>
    VZ({
      dronePreset: e.current.dronePreset,
      droneJIOvertonesByPreset: e.current.droneJIOvertonesByPreset,
      droneJIOvertones: e.current.droneJIOvertones
    });
}
function Ove(/** @type {Xen.Props<'nexusRefs'>} */ e) {
  return {
    droneGraphRouting: {
      nexusRefs: e.nexusRefs,
      getDroneVolume: e.getDroneVolume,
      getLiveMasterBus: e.getLiveMasterBus,
      collectiveMemorySendsRef: e.collectiveMemorySendsRef,
      ensureCollectiveMemoryFx: e.ensureCollectiveMemoryFx,
      ensurePsychedelicSpiralDevice: e.ensurePsychedelicSpiralDevice,
      myzelPostFxSendsRef: e.myzelPostFxSendsRef,
      myzelPostFxConnectionsRef: e.myzelPostFxConnectionsRef,
      psychedelicSpiralSendsRef: e.psychedelicSpiralSendsRef,
      transientDriveSendsRef: e.transientDriveSendsRef,
      schwarmdeuterSendsRef: e.schwarmdeuterSendsRef,
      noWaveStarterPolicyOwnedHere: !0,
      noRootFollowPolicyOwnedHere: !0
    },
    myzelSynthGraph: {
      nexusRefs: e.nexusRefs,
      getLiveMasterBus: e.getLiveMasterBus,
      collectiveMemorySendsRef: e.collectiveMemorySendsRef,
      ensureCollectiveMemoryFx: e.ensureCollectiveMemoryFx,
      ensurePsychedelicSpiralDevice: e.ensurePsychedelicSpiralDevice,
      myzelPostFxSendsRef: e.myzelPostFxSendsRef,
      myzelPostFxConnectionsRef: e.myzelPostFxConnectionsRef,
      psychedelicSpiralSendsRef: e.psychedelicSpiralSendsRef,
      schwarmdeuterSendsRef: e.schwarmdeuterSendsRef,
      noWaveStarterPolicyOwnedHere: !0,
      noRootFollowPolicyOwnedHere: !0,
      doesNotCreateAudioNodesHere: !0,
      keepsEnsureMyzelSynthInAppTsx: !0
    },
    portMapOnlyNoAudioNodeFactoryMoved: !0
  };
}
function _ve(/** @type {BaseAudioContext} */ e) {
  const t = e.createOscillator(),
    n = e.createOscillator(),
    r = e.createGain(),
    a = e.createGain(),
    o = e.createBiquadFilter(),
    i = e.createGain(),
    s = e.createStereoPanner(),
    l = e.createGain(),
    c = e.createWaveShaper(),
    d = e.createGain(),
    p = e.createGain(),
    f = e.createGain(),
    b = e.createDelay(2.4),
    g = e.createGain(),
    y = e.createBiquadFilter(),
    x = e.createGain(),
    A = [],
    M = [];
  for (let E = 0; E < 3; E += 1) (A.push(e.createBiquadFilter()), M.push(e.createGain()));
  const v = [],
    w = [];
  for (let E = 0; E < 3; E += 1) (v.push(e.createOscillator()), w.push(e.createGain()));
  const R = e.createBiquadFilter(),
    k = [],
    I = [];
  for (let E = 0; E < 3; E += 1) (k.push(e.createOscillator()), I.push(e.createGain()));
  return {
    carrierOsc: t,
    subOsc: n,
    carrierGain: r,
    subGain: a,
    bodyGain: i,
    lowpass: o,
    pan: s,
    driveGain: l,
    driveShaper: c,
    colorPostGain: d,
    airSend: p,
    airWetGain: f,
    airDelay: b,
    airFeedback: g,
    airHighpass: y,
    master: x,
    formantFilters: A,
    formantGains: M,
    overtoneOscs: v,
    overtoneGains: w,
    constellationFilter: R,
    constellationOscs: k,
    constellationGains: I
  };
}
function zve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e, /** @type {any} */ t) {
  (Yve(e, t),
    e.formantFilters.forEach((n, r) => {
      Jve(r, n, e.formantGains[r]);
    }),
    e.overtoneOscs.forEach((n, r) => {
      Zve(r, n, e.overtoneGains[r]);
    }),
    e1e(e.constellationFilter),
    e.constellationOscs.forEach((n, r) => {
      t1e(r, n, e.constellationGains[r]);
    }));
}
function jve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  (e.carrierOsc.connect(e.carrierGain),
    e.subOsc.connect(e.subGain),
    e.carrierGain.connect(e.lowpass),
    e.subGain.connect(e.lowpass),
    e.lowpass.connect(e.bodyGain),
    e.bodyGain.connect(e.pan));
}
function Gve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  e.formantFilters.forEach((t, n) => {
    const r = e.formantGains[n];
    (e.lowpass.connect(t), t.connect(r), r.connect(e.pan));
  });
}
function Hve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  e.overtoneOscs.forEach((t, n) => {
    const r = e.overtoneGains[n];
    (t.connect(r), r.connect(e.pan));
  });
}
function Vve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  e.overtoneOscs.forEach((t) => t.start());
}
function Wve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  (e.constellationOscs.forEach((t, n) => {
    const r = e.constellationGains[n];
    (t.connect(r), r.connect(e.constellationFilter));
  }),
    e.constellationFilter.connect(e.pan));
}
function qve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  e.constellationOscs.forEach((t) => t.start());
}
function Qve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e, /** @type {AudioNode} */ t) {
  (e.pan.connect(e.driveGain),
    e.driveGain.connect(e.driveShaper),
    e.driveShaper.connect(e.colorPostGain),
    e.colorPostGain.connect(e.master),
    e.master.connect(t));
}
function Uve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e, /** @type {AudioNode} */ t) {
  (e.colorPostGain.connect(e.airSend),
    e.airSend.connect(e.airHighpass),
    e.airHighpass.connect(e.airDelay),
    e.airDelay.connect(e.airFeedback),
    e.airFeedback.connect(e.airHighpass),
    e.airDelay.connect(e.airWetGain),
    e.airWetGain.connect(t));
}
function Kve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e, /** @type {any} */ t, /** @type {BaseAudioContext} */ n) {
  const r = t.ensureCollectiveMemoryFx(n),
    a = t.ensurePsychedelicSpiralDevice(n);
  (r.myzel &&
    t.collectiveMemorySendsRef.current.myzel &&
    e.master.connect(t.collectiveMemorySendsRef.current.myzel),
    a &&
      t.psychedelicSpiralSendsRef.current.myzel &&
      e.master.connect(t.psychedelicSpiralSendsRef.current.myzel),
    t.schwarmdeuterSendsRef.current.myzel &&
      e.master.connect(t.schwarmdeuterSendsRef.current.myzel));
}
function $ve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e) {
  (e.carrierOsc.start(), e.subOsc.start());
}
function Xve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e, t) {
  t.myzelPostFxSendsRef.current.myzel &&
    !t.myzelPostFxConnectionsRef.current.myzel &&
    (e.master.connect(t.myzelPostFxSendsRef.current.myzel),
    (t.myzelPostFxConnectionsRef.current.myzel = !0));
}
function Yve(/** @type {import('../ts/live/tonePath').DroneNodes} */ e, t) {
  ((e.carrierOsc.type = "sawtooth"),
    (e.subOsc.type = "triangle"),
    (e.carrierGain.gain.value = 1e-4),
    (e.subGain.gain.value = 1e-4),
    (e.bodyGain.gain.value = 1e-4),
    (e.lowpass.type = "lowpass"),
    (e.lowpass.frequency.value = 900),
    (e.lowpass.Q.value = 0.85),
    (e.driveGain.gain.value = 1),
    (e.driveShaper.curve = t.driveEnabled ? t.createDriveCurve(t.driveAmount) : null),
    (e.driveShaper.oversample = t.driveEnabled
      ? (globalThis.__xenOS?.(e.driveShaper, "4x") ?? "4x")
      : "none"),
    (e.colorPostGain.gain.value = 1),
    (e.airSend.gain.value = 1e-4),
    (e.airWetGain.gain.value = 1e-4),
    (e.airDelay.delayTime.value = 0.34),
    (e.airFeedback.gain.value = 0.35),
    (e.airHighpass.type = "highpass"),
    (e.airHighpass.frequency.value = 1450),
    (e.master.gain.value = 1e-4));
}
/** @param {number} e @param {BiquadFilterNode} t @param {GainNode} n */
function Jve(e, t, n) {
  ((t.type = "bandpass"),
    (t.frequency.value = 420 + e * 320),
    (t.Q.value = 4),
    (n.gain.value = 1e-4));
}
/** @param {number} e @param {OscillatorNode} t @param {GainNode} n */
function Zve(e, t, n) {
  ((t.type = e === 0 ? "triangle" : "sine"), (n.gain.value = 1e-4));
}
/** @param {BiquadFilterNode} e */
function e1e(e) {
  ((e.type = "bandpass"), (e.frequency.value = 1100), (e.Q.value = 2.2));
}
/** @param {number} e @param {OscillatorNode} t @param {GainNode} n */
function t1e(e, t, n) {
  ((t.type = e === 0 ? "triangle" : e === 1 ? "sine" : "sawtooth"), (n.gain.value = 1e-4));
}
function n1e(/** @type {Xen.LiveGraph} */ e, /** @type {import('../ts/live/tonePath').DroneNodes} */ t) {
  ((e.myzelCarrierOsc = t.carrierOsc),
    (e.myzelSubOsc = t.subOsc),
    (e.myzelCarrierGain = t.carrierGain),
    (e.myzelSubGain = t.subGain),
    (e.myzelBodyGain = t.bodyGain),
    (e.myzelLowpass = t.lowpass),
    (e.myzelPan = t.pan),
    (e.myzelDriveGain = t.driveGain),
    (e.myzelDriveShaper = t.driveShaper),
    (e.myzelColorPostGain = t.colorPostGain),
    (e.myzelAirSend = t.airSend),
    (e.myzelAirWetGain = t.airWetGain),
    (e.myzelAirDelay = t.airDelay),
    (e.myzelAirFeedback = t.airFeedback),
    (e.myzelAirHighpass = t.airHighpass),
    (e.myzelMasterGain = t.master),
    (e.myzelFormantFilters = t.formantFilters),
    (e.myzelFormantGains = t.formantGains),
    (e.myzelOvertoneOscs = t.overtoneOscs),
    (e.myzelOvertoneGains = t.overtoneGains),
    (e.myzelConstellationFilter = t.constellationFilter),
    (e.myzelConstellationOscs = t.constellationOscs),
    (e.myzelConstellationGains = t.constellationGains));
}
function r1e({
  params: e,
  direction: t,
  keyboardWindowOffsetRef: n,
  setKeyboardWindowStamp: r,
  commitResonanceCursorY: a,
  silent: q
}) {
  e = __xenLiveGridParams(e);
  n.current = cZ(
    e.gridBase,
    e.gridTuning,
    n.current,
    t,
    e.manualGridMutedSteps,
    e.manualGridStepOffsets
  );
  const o = wF(
    e.gridBase,
    e.gridTuning,
    n.current,
    0,
    e.manualGridMutedSteps,
    e.manualGridStepOffsets
  );
  return (r((i) => i + 1), o !== null && a(Zs(o), q ? {} : { previewWave: !0 }), o);
}
/** @returns {import('../ts/live/tonePath').RootFollowControl} */
function a1e() {
  return {
    lastAppliedAtMs: -1 / 0,
    lastAppliedHz: null,
    freezeStartedAtMs: null,
    lastPressureMode: null,
    liveDirectCount: 0,
    watchDirectCount: 0,
    rateLimitedCount: 0,
    freezeHeldCount: 0,
    recoupleCount: 0
  };
}
/** @returns {import('../ts/live/tonePath').KeyRun} */
function o1e() {
  return {
    lastAtMs: -1 / 0,
    burstCount: 0,
    glissActiveUntilMs: -1 / 0,
    lastPitchIdx: null,
    directPreviewCooldownUntilMs: -1 / 0,
    chordClusterStartedAtMs: -1 / 0,
    chordClusterCount: 0,
    glissRunDirection: 0,
    glissRunLength: 0,
    rootFollowControl: a1e()
  };
}
function i1e(/** @type {{ state: import('../ts/live/tonePath').KeyRun; params: Xen.LiveParams; [own: string]: any }} */ {
  state: e,
  params: t,
  pitchIdx: n,
  keyboardWindowOffset: r,
  nowMs: a,
  isRepeat: o = !1
}) {
  t = __xenLiveGridParams(t);
  const i = wF(t.gridBase, t.gridTuning, r, n, t.manualGridMutedSteps, t.manualGridStepOffsets);
  if (i === null || !Number.isFinite(i))
    return (
      (e.lastPitchIdx = n),
      (e.lastAtMs = a),
      { kind: "muted-pitch", pitchIdx: n, reason: "muted-grid-step" }
    );
  const s = a - e.lastAtMs,
    l = e.lastPitchIdx === null ? 0 : n - e.lastPitchIdx,
    c = l > 0 ? 1 : l < 0 ? -1 : 0,
    d = e.lastPitchIdx === null ? !1 : Math.abs(l) <= 2,
    p = s >= 0 && s <= 72,
    f = s >= 0 && s <= 42,
    b = s >= 0 && s <= 58;
  (p ? (e.burstCount = Math.min(16, e.burstCount + 1)) : (e.burstCount = 0),
    b
      ? ((!Number.isFinite(e.chordClusterStartedAtMs) || a - e.chordClusterStartedAtMs > 72) &&
          ((e.chordClusterStartedAtMs = e.lastAtMs), (e.chordClusterCount = 1)),
        (e.chordClusterCount = Math.min(8, e.chordClusterCount + 1)))
      : ((e.chordClusterStartedAtMs = a), (e.chordClusterCount = 1)),
    f && d && c !== 0
      ? e.glissRunDirection === c
        ? (e.glissRunLength = Math.min(16, e.glissRunLength + 1))
        : ((e.glissRunDirection = c), (e.glissRunLength = 1))
      : f || ((e.glissRunDirection = 0), (e.glissRunLength = 0)));
  const g = b && e.chordClusterCount <= 3,
    y = e.glissRunLength >= 3,
    x = e.burstCount >= 4,
    A = o || a <= e.glissActiveUntilMs || y || x || (f && d && !g && e.burstCount >= 2);
  (A && (e.glissActiveUntilMs = a + 96), (e.lastPitchIdx = n), (e.lastAtMs = a));
  const M = i,
    v = Zs(M);
  if (A)
    return {
      kind: "continuous-gliss-target",
      pitchIdx: n,
      targetHz: M,
      targetY: v,
      suppressWavePreview: !0,
      reason: o || a <= e.glissActiveUntilMs ? "repeat-gliss-window" : "dense-keyboard-gliss"
    };
  const w = g && e.chordClusterCount <= 3,
    R = w || a >= e.directPreviewCooldownUntilMs;
  return (
    (e.directPreviewCooldownUntilMs = a + (w ? 6 : 22)),
    {
      kind: "direct-pitch-hit",
      pitchIdx: n,
      targetHz: M,
      targetY: v,
      allowWavePreview: R,
      reason: w ? "chord-cluster" : p ? "settled-hit" : "single-hit"
    }
  );
}
function s1e() {
  const e = P.useRef(!0),
    t = P.useRef(null),
    n = P.useRef(0),
    r = P.useRef(null),
    a = P.useRef(0),
    o = P.useRef(null),
    i = P.useRef(o1e()),
    s = P.useRef(0),
    l = P.useRef(null),
    c = P.useRef(null),
    d = P.useRef(0),
    p = P.useRef(!1);
  return {
    keyboardMirrorRef: e,
    activeGridLineFreqRef: t,
    activeGridLineSinceRef: n,
    previousGridLineFreqRef: r,
    previousGridLineAtRef: a,
    rootFollowInputTargetHzRef: o,
    resonanceKeyboardPitchLaneRef: i,
    keyboardWindowOffsetRef: s,
    activeGridDragStepRef: l,
    activeGridDragStartYRef: c,
    activeGridDragBaseOffsetRef: d,
    activeGridDragMovedRef: p
  };
}
class $2 {
  /** @param {string[]} t */
  constructor(t) {
    ((this.names = t), (this.values = new Float64Array(t.length)));
  }
  values;
  /** @param {number} t position in `names` @param {number} [n] */
  add(t, n = 1) {
    this.values[t] += n;
  }
  snapshot() {
    return Object.fromEntries(this.names.map((t, n) => [t, this.values[n]]));
  }
}
class XA {
  /** Counts values by size. @param {number[]} t upper edges of the bins */
  constructor(t) {
    ((this.upperInclusive = t), (this.values = new Float64Array(t.length + 1)));
  }
  values;
  count = 0;
  min = 1 / 0;
  max = -1 / 0;
  invalid = 0;
  /** @param {number} t */
  observe(t) {
    if (!Number.isFinite(t)) {
      this.invalid++;
      return;
    }
    (this.count++, (this.min = Math.min(this.min, t)), (this.max = Math.max(this.max, t)));
    let n = 0;
    for (; n < this.upperInclusive.length && t > this.upperInclusive[n];) n++;
    this.values[n]++;
  }
  snapshot() {
    return {
      upperInclusive: [...this.upperInclusive],
      counts: Array.from(this.values),
      count: this.count,
      min: this.count ? this.min : null,
      max: this.count ? this.max : null,
      invalid: this.invalid
    };
  }
}
const LW = [-0.001, 2, 5, 10, 20, 50, 100],
  n8 = [-1024, -256, -128, -1, 0, 128, 256, 512, 1024];
var Us = ((/** @type {any} */ e) => (
  (e[(e.Inactive = 0)] = "Inactive"),
  (e[(e.InvalidTarget = 1)] = "InvalidTarget"),
  (e[(e.TargetPast = 2)] = "TargetPast"),
  (e[(e.Transport = 3)] = "Transport"),
  (e[(e.QuantumCap = 4)] = "QuantumCap"),
  (e[(e.InvalidDemand = 5)] = "InvalidDemand"),
  (e[(e.DuplicateToken = 6)] = "DuplicateToken"),
  (e[(e.Units = 7)] = "Units"),
  (e[(e.Voices = 8)] = "Voices"),
  (e[(e.Capacity = 9)] = "Capacity"),
  e
))(Us || {});
const l1e = [
  "inactive",
  "invalidTarget",
  "targetPast",
  "transportCapacity",
  "quantumCap",
  "invalidDemand",
  "duplicateToken",
  "renderUnits",
  "voices",
  "reservationCapacity"
];
var $c = ((/** @type {any} */ e) => (
  (e[(e.MissingReservation = 0)] = "MissingReservation"),
  (e[(e.Inactive = 1)] = "Inactive"),
  (e[(e.Epoch = 2)] = "Epoch"),
  (e[(e.TargetMismatch = 3)] = "TargetMismatch"),
  (e[(e.TargetPast = 4)] = "TargetPast"),
  (e[(e.Underestimated = 5)] = "Underestimated"),
  (e[(e.Transport = 6)] = "Transport"),
  (e[(e.TransportException = 7)] = "TransportException"),
  e
))($c || {});
const c1e = [
  "missingReservation",
  "inactive",
  "oldEpoch",
  "targetMismatch",
  "targetPast",
  "underestimated",
  "transportCapacity",
  "transportException"
];
var sy = ((/** @type {any} */ e) => (
  (e[(e.End = 0)] = "End"),
  (e[(e.Rejection = 1)] = "Rejection"),
  (e[(e.Fence = 2)] = "Fence"),
  (e[(e.Cancel = 3)] = "Cancel"),
  e
))(sy || {});
const u1e = ["normalEnd", "rejection", "sessionFence", "producerCancel"],
  d1e = 65536,
  BW = 20;
/** @param {number} e @param {number} t frames per second @param {number} n age in ms */
function m1e(e, t, n, r = BW) {
  return e + Math.floor(((r - Math.max(0, n)) * t) / 1e3);
}
// C11 planning is driven by the ACTUAL tone demand after semantic selection.
// This only changes the deadline lead, not DSP cost, voice limits or drop policy.
// Mono remains as direct as P3B3; multitone programs have bounded headroom to
// encode/submit a larger plan without forcing a 20ms lead on cheap presets.
/** Milliseconds between the key and the sound. @param {boolean} keyboardDirect @param {number} toneCount @param {number} inputAgeMs */
function __c11LeadForDemand(keyboardDirect, toneCount, inputAgeMs) {
  const fastDesktop = Boolean(
    globalThis.__XenDesktop?.nativeEngineActive?.() ||
    (globalThis.__XenDesktop?.isDesktop &&
      globalThis.crossOriginIsolated === true &&
      typeof SharedArrayBuffer === "function")
  );
  if (fastDesktop) {
    const base = toneCount <= 1 ? 6 : toneCount <= 3 ? 7 : 9;
    return Math.min(14, Math.max(base, Math.max(0, inputAgeMs) + 4));
  }
  if (!keyboardDirect) return BW;
  const base =
    toneCount === 1 ? 12 : toneCount === 2 ? 14 : toneCount <= 5 && toneCount >= 3 ? 16 : BW;
  return Math.min(BW, Math.max(base, Math.max(0, inputAgeMs) + 8));
}
function p1e() {
  return {
    recentStartsMs: [],
    recentDefersMs: [],
    recentDropsMs: [],
    lastAdmittedAtMs: null,
    lastDeferredAtMs: null,
    lastDroppedAtMs: null
  };
}
const r8 = BW,
  h1e = 8;
/* KEY-ATTACK-01: the FIRST hit of a key or Wave Starter (not a later Hold pulse) is only dropped after a real freeze (250 ms).
   With BW (20 ms) a briefly busy page (one heavy frame, GC) lost the hit: no note at all, or with Hold the key came in a step late.
   A later Hold pulse keeps the 20 ms bound: there a late step sounds worse than a missing one. */
const __xenKeyAttackStaleMs = 250,
  __xenIsLaterHoldPulse = (o) =>
    Number.isFinite(o?.nodalHoldStartAtMs) &&
    Number.isFinite(o?.nodalHoldGestureEpochMs) &&
    o.nodalHoldStartAtMs > o.nodalHoldGestureEpochMs + 0.5;
function DW(e) {
  const t = p1e();
  let n = !1,
    r = -1,
    a = 0;
  const o = () => e.nowMs?.() ?? performance.now(),
    i = new XA(LW);
  let s = 0,
    l = 0,
    c = 0,
    d = 0,
    p = 0,
    f = 0,
    b = 0;
  const trace = (options, /** @type {string} */ reason) => {
      if (typeof __XenAudioProbe !== "undefined" && __XenAudioProbe.enabled)
        __XenAudioProbe.record("direct-input", "wave", reason, void 0, options?.traceId);
    },
    g = () => ({
      requests: s,
      admitted: l,
      invalid: c,
      inactive: d,
      stale: p,
      quantumCap: f,
      afterDispose: b,
      inputAgeMs: i.snapshot(),
      staleBoundMs: r8
    }),
    y = e.diagnosticName ? b6(e.diagnosticName, g) : null;
  return {
    state: t,
    diagnosticSnapshot: g,
    request(x, A = !1, M) {
      if ((s++, n)) {
        b++;
        trace(M, "disposed");
        return;
      }
      if (!Number.isFinite(x) || x <= 0) {
        c++;
        trace(M, "invalid");
        return;
      }
      const v = o(),
        w = Number.isFinite(M?.requestedAtMs) ? Number(M?.requestedAtMs) : v,
        R = e.getAudioFrame?.() ?? v * 48;
      if ((i.observe(v - w), !Number.isFinite(R))) {
        d++;
        trace(M, "inactive");
        return;
      }
      if (v - w > (__xenIsLaterHoldPulse(M) ? r8 : __xenKeyAttackStaleMs)) {
        p++;
        trace(M, "stale");
        return;
      }
      const k = Math.floor(R / 128);
      if ((k !== r && ((r = k), (a = 0)), a >= h1e)) {
        (f++, (t.lastDroppedAtMs = v));
        trace(M, "quantum-cap");
        return;
      }
      (a++,
        l++,
        (t.lastAdmittedAtMs = v),
        trace(M, "admitted"),
        e.emitDirectAttack(x, A, { ...M, requestedAtMs: w }));
    },
    flush() {},
    dispose() {
      ((n = !0), y?.());
    }
  };
}
const f1e = 80,
  X2 = [];
function Qw(e) {
  for (
    X2.push({
      version: 1,
      entryKind: "xensonar-wave-starter-failover-ledger-entry",
      atMs: e.atMs ?? clockMs(),
      sequence: e.sequence,
      stage: e.stage,
      failoverKind: e.failoverKind,
      voiceSpecId: e.voiceSpecId,
      bufferToken: e.bufferToken,
      gateDecision: e.gateDecision,
      gateReason: e.gateReason,
      ageMs: e.ageMs,
      workletTimeSec: e.workletTimeSec,
      rejectReason: e.rejectReason
    });
    X2.length > f1e;
  )
    X2.shift();
}
function b1e(e) {
  Qw({
    sequence: null,
    stage: "gate",
    failoverKind:
      e.voiceSpecKind === "synth" || e.voiceSpecKind === "sample" ? e.voiceSpecKind : null,
    voiceSpecId: e.voiceSpecId,
    bufferToken: e.bufferToken,
    gateDecision: e.decision,
    gateReason: e.reason,
    ageMs: e.ageMs,
    workletTimeSec: null,
    rejectReason: e.decision.startsWith("drop-") ? e.reason : null
  });
}
function bM(e) {
  Qw({
    sequence: e.sequence,
    stage: "posted",
    failoverKind: e.failoverKind,
    voiceSpecId: e.voiceSpecId,
    bufferToken: e.bufferToken ?? null,
    gateDecision: e.failoverKind === "sample" ? "sample-failover" : "synth-failover",
    gateReason: null,
    ageMs: null,
    workletTimeSec: null,
    rejectReason: null
  });
}
function a8(e) {
  Qw({
    sequence: e.sequence,
    stage: "accepted",
    failoverKind: e.failoverKind,
    voiceSpecId: e.voiceSpecId,
    bufferToken: e.bufferToken ?? null,
    gateDecision: e.failoverKind === "sample" ? "sample-failover" : "synth-failover",
    gateReason: null,
    ageMs: null,
    workletTimeSec: e.workletTimeSec ?? null,
    rejectReason: null
  });
}
function o8(e) {
  Qw({
    sequence: e.sequence,
    stage: "rejected",
    failoverKind: e.failoverKind,
    voiceSpecId: e.voiceSpecId,
    bufferToken: e.bufferToken ?? null,
    gateDecision: "rejected-after-post",
    gateReason: null,
    ageMs: null,
    workletTimeSec: e.workletTimeSec ?? null,
    rejectReason: e.reason
  });
}
