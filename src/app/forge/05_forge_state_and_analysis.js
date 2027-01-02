/**
 * Spectral Forge — Core Workspace State & Donor Body Spectral Analyzer
 *
 * Part of js-010-main-bundle. Owns Forge state reducers, pitch/envelope tracking
 * (ah / TNe donor body analysis), and spectral descriptor normalization.
 */

const MDe = new xDe();
function ys() {
  return MDe;
}
function wDe(/** @type {Xen.ForgeWorkspace} */ e, /** @type {boolean=} */ keepStamp) {
  e.spectralData.clear();
  e.spectralData.melodicCarrier = null;
  ys().clear();
  return {
    ...__f333Idle(),
    viewPort: { ...e.viewPort, offsetY: 0, zoomY: 1, autoFitY: true },
    sourceAssetContext: e.sourceAsset ? "forge3_reference" : "none",
    sourcePreviewMode: "forge",
    lastCommitDomain: "none",
    melodicCarrier: null,
    stampData: keepStamp ? e.stampData : null,
    stampPhase: keepStamp && e.stampData ? e.stampPhase : "idle",
    stampSelStart: null,
    lineStart: null,
    renderVersion: e.renderVersion + 1,
    audioBufferDirty: true
  };
}
function RDe(/** @type {Xen.ForgeWorkspace} */ e) {
  return { ...wDe(e), sourceAsset: null, sourceAssetContext: "none" };
}
function CDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ e, /** @type {() => Xen.ForgeWorkspace} */ t) {
  const clear = (/** @type {boolean} */ reset) => {
    t().pushUndo();
    ++__f333RestoreBarrier;
    __f333Stop();
    e((n) => (reset ? RDe(n) : wDe(n, true)));
    __f333PersistNow();
  };
  return { clearCanvas: () => clear(false), resetForgeMainPath: () => clear(true) };
}
/** One undo step of the figure as it is now. @returns {import('../../ts/forge/projectSnapshot').HistoryStep} */
function Dk(/** @type {Xen.ForgeWorkspace} */ e, /** @type {import('../../ts/forge/projectSnapshot').HistoryStep | undefined} */ previous) {
  return {
    carrierDetune: __forgeDetuneAmount(e.spectralData.carrierDetune),
    historyData: __ForgeHistorySnapshots.capture(e.spectralData, ys(), previous?.historyData),
    sourceAsset: e.sourceAsset,
    sourceAssetContext: e.sourceAssetContext,
    sourcePreviewMode: e.sourcePreviewMode,
    lastCommitDomain: e.lastCommitDomain,
    activeMediatedBody: e.activeMediatedBody,
    melodicCarrier: __f333ReadCarrier(e.spectralData),
    materialExport: { ...e.materialExport, guideMarkers: [...e.materialExport.guideMarkers] },
    carrierIntegralSelection: e.carrierIntegralSelection,
    forge3EditTarget: e.forge3EditTarget
  };
}
/** Puts an undo step back into the canvas and answers with the rest of the store. */
function LO(/** @type {import('../../ts/forge/projectSnapshot').HistoryStep} */ e, /** @type {Xen.ForgeWorkspace} */ t) {
  ++__f333RestoreBarrier;
  __f333Stop();
  if (e.historyData) __ForgeHistorySnapshots.restore(e.historyData, t.spectralData, ys());
  else {
    t.spectralData.restoreData(e.spectralSnapshot);
    ys().restoreSnapshot(/** @type {import('../../ts/forge/projectSnapshot').BodySnapshot} */ (e.bodySnapshot));
  }
  t.spectralData.melodicCarrier = e.melodicCarrier ?? null;
  t.spectralData.carrierDetune = __forgeDetuneAmount(e.carrierDetune);
  return {
    ...__f333Idle(),
    sourceAsset: e.sourceAsset,
    sourceAssetContext: e.sourceAssetContext,
    sourcePreviewMode: e.sourcePreviewMode,
    lastCommitDomain: e.lastCommitDomain,
    activeMediatedBody: e.activeMediatedBody,
    melodicCarrier: e.melodicCarrier ?? null,
    materialExport: e.materialExport ?? t.materialExport,
    carrierIntegralSelection: e.carrierIntegralSelection ?? t.carrierIntegralSelection,
    forge3EditTarget: e.forge3EditTarget ?? t.forge3EditTarget,
    renderVersion: t.renderVersion + 1,
    audioBufferDirty: true
  };
}
function PDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ set, /** @type {() => Xen.ForgeWorkspace} */ get) {
  const move = (/** @type {'undoStack' | 'redoStack'} */ from, /** @type {'undoStack' | 'redoStack'} */ to) => {
    const state = get();
    if (!state[from].length) return;
    const source = [...state[from]],
      target = /** @type {import('../../ts/forge/projectSnapshot').HistoryStep} */ (source.pop()),
      current = Dk(state, target);
    const stacks = {
      undoStack: state.undoStack,
      redoStack: state.redoStack,
      [from]: source,
      [to]: [...state[to], current]
    };
    const history = __ForgeHistoryBudget.limit(
      stacks.undoStack,
      stacks.redoStack,
      to === "undoStack" ? "undo" : "redo"
    );
    set({ ...LO(target, state), ...history });
    __f333PersistNow();
  };
  return {
    pushUndo: () => {
      const state = get();
      set(
        __ForgeHistoryBudget.limit(
          [...state.undoStack, Dk(state, state.undoStack.at(-1) ?? state.redoStack.at(-1))],
          [],
          "undo"
        )
      );
    },
    undo: () => move("undoStack", "redoStack"),
    redo: () => move("redoStack", "undoStack"),
    getHistoryUsage: () => __ForgeHistoryBudget.diagnostics(get())
  };
}
// TS-MOD-47: Pure Forge workspace state slice reducers live in
// src/ts/forge/forgeStateReducers.ts (__XenTs_forgeStateReducers).
const __forgeMaterialExportNormalizers = {
  normalizeBars: (bars) => __xenAudioMaterialBars(bars),
  normalizeSegments: (segments) => cc(segments),
  createDefaultMarkers: (segments) => yu(segments),
  sanitizeMarkers: (markers, segments) => nR(markers, segments)
};
/** @returns {Xen.MaterialExport} */
function IDe(/** @type {Xen.MaterialExport} */ current, /** @type {Partial<Xen.MaterialExport>} */ patch) {
  return __XenTs_forgeStateReducers.updateMaterialExportState(
    current,
    patch,
    __forgeMaterialExportNormalizers
  );
}
function FDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ set) {
  return {
    updateMaterialExport: (patch) => set((state) => ({ materialExport: IDe(state.materialExport, patch) })),
    setGuideMarker: (index, value) =>
      set((state) => ({
        materialExport: __XenTs_forgeStateReducers.setMaterialGuideMarkerAt(
          state.materialExport,
          index,
          value,
          nR
        )
      }))
  };
}
function jDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ set) {
  const R = __XenTs_forgeStateReducers;
  return {
    setStampData: (stampData) => set(R.createStampDataPatch(stampData)),
    setStampScale: (scaleX, scaleY) => set((state) => R.setStampScalePatch(state, scaleX, scaleY)),
    adjustStampScale: (dx, dy) => set((state) => R.adjustStampScalePatch(state, dx, dy)),
    rotateStamp: (deltaRad) => set((state) => R.rotateStampPatch(state, deltaRad)),
    setStampRotation: (radians) => set(R.setStampRotationPatch(radians)),
    toggleStampFlipX: () => set((state) => ({ stampFlipX: !state.stampFlipX })),
    toggleStampFlipY: () => set((state) => ({ stampFlipY: !state.stampFlipY })),
    resetStampTransform: () => set(R.createStampResetPatch()),
    setStampPhase: (stampPhase) => set({ stampPhase }),
    setStampSelStart: (stampSelStart) => set({ stampSelStart })
  };
}
function VDe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ set) {
  const R = __XenTs_forgeStateReducers;
  return {
    setActiveTool: (toolId) => set((state) => R.selectForgeToolPatch(state, toolId, qr)),
    updateToolSettings: (patch) => set((state) => R.updateForgeToolSettingsPatch(state, patch, qr)),
    toggleEraseMode: () => set((state) => R.toggleForgeEraseModePatch(state, qr))
  };
}
function WDe() {
  return __XenTs_forgeStateReducers.createInitialSourceAssetState();
}
function $De(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ set) {
  return {
    setSourceAsset: (sourceAsset, context) =>
      set(() => {
        __f333Stop();
        return {
          ...__f333Idle(),
          sourceAsset,
          sourceAssetContext: sourceAsset ? (context ?? "forge3_main") : "none",
          sourcePreviewMode: "forge"
        };
      }),
    setSourcePreviewMode: (mode) =>
      set((state) => {
        __f333Stop();
        return { ...__f333Idle(), sourcePreviewMode: state.sourceAsset ? mode : "forge" };
      }),
    setLastCommitDomain: (lastCommitDomain) => set({ lastCommitDomain }),
    setForge3EditTarget: (forge3EditTarget) => set({ forge3EditTarget })
  };
}
const __XEN_FORGE_VIEW_KEY = "xensonar.forge.view-prefs.v1";
function __xenLoadForgeViewPrefs() {
  try {
    const s = JSON.parse(globalThis.localStorage?.getItem(__XEN_FORGE_VIEW_KEY) || "null");
    return s && typeof s == "object" ? s : {};
  } catch {
    return {};
  }
}
function __xenSaveForgeViewPrefs(patch) {
  try {
    const cur = __xenLoadForgeViewPrefs();
    globalThis.localStorage?.setItem(__XEN_FORGE_VIEW_KEY, JSON.stringify({ ...cur, ...patch }));
  } catch {}
}
function XDe() {
  return __XenTs_forgeStateReducers.createInitialForgeViewState(__xenLoadForgeViewPrefs());
}
let __xenForgeCanvasRef = null,
  __xenForgeCanvasWidth = 0;
function __xenSetForgeCanvasViewport(canvas, /** @type {number} */ width) {
  if (!canvas) {
    __xenForgeCanvasRef = null;
    __xenForgeCanvasWidth = 0;
    return;
  }
  __xenForgeCanvasRef = canvas;
  __xenForgeCanvasWidth =
    Number.isFinite(width) && width > 0
      ? width
      : Number.isFinite(canvas.width) && canvas.width > 0
        ? canvas.width
        : 0;
}
function __xenClearForgeCanvasViewport(canvas) {
  if (!canvas || __xenForgeCanvasRef === canvas) {
    __xenForgeCanvasRef = null;
    __xenForgeCanvasWidth = 0;
  }
}
function __xenReadForgeCanvasWidth(explicitWidth) {
  if (Number.isFinite(explicitWidth) && explicitWidth > 0) return explicitWidth;
  if (__xenForgeCanvasRef) {
    const w = __xenForgeCanvasRef.width;
    if (Number.isFinite(w) && w > 0) return w;
    if (__xenForgeCanvasWidth > 0) return __xenForgeCanvasWidth;
  } else if (__xenForgeCanvasWidth > 0) return __xenForgeCanvasWidth;
  if (typeof document !== "undefined" && typeof document.querySelector === "function") {
    const c = /** @type {HTMLCanvasElement} */ (document.querySelector("[data-forge-carrier-canvas]"));
    if (c && Number.isFinite(c.width) && c.width > 0) return c.width;
  }
  return 0;
}
function YDe(/** @type {Xen.ForgeWorkspace} */ e, t) {
  const explicitWidth = Object.hasOwn(t, "canvasWidth") ? t.canvasWidth : undefined;
  const patch = explicitWidth !== undefined ? (({ canvasWidth: _cw, ...rest }) => rest)(t) : t;
  const next = { ...e.viewPort, ...patch };
  if (
    (Object.hasOwn(patch, "zoomX") || Object.hasOwn(patch, "offsetX")) &&
    !Object.hasOwn(patch, "spanX") &&
    !Object.hasOwn(patch, "autoFitX")
  ) {
    const width =
      __xenReadForgeCanvasWidth(explicitWidth) ||
      e.spectralData.width * e.viewPort.zoomX * (e.viewPort.spanX || 1);
    const span = Math.min(
      1,
      Math.max(0.005, width / (Math.max(0.001, next.zoomX) * e.spectralData.width))
    );
    next.spanX = span;
    next.startX = Math.max(0, Math.min(1 - span, (next.offsetX || 0) / e.spectralData.width));
    next.autoFitX = span >= 0.999999;
  }
  return { viewPort: next };
}
function JDe(/** @type {Xen.ForgeWorkspace} */ state, patch) {
  return __XenTs_forgeStateReducers.createWaveformMixPatch(state, patch);
}
function nNe(/** @type {Xen.ForgeWorkspace} */ state) {
  ++__f333RestoreBarrier;
  __f333Stop();
  if (
    !state.isPlaying &&
    !state.showPlayheadMarker &&
    state.activeMediatedBody === null &&
    state.sourcePreviewMode === "forge" &&
    state.basisHearingTransportBridge?.phase === "idle" &&
    state.basisHearingTransportBridge?.requestKey === null
  )
    return { renderVersion: state.renderVersion + 1, audioBufferDirty: true };
  return {
    ...__f333Idle(),
    sourcePreviewMode: "forge",
    renderVersion: state.renderVersion + 1,
    audioBufferDirty: true
  };
}
function rNe(/** @type {import('../../ts/forge/forgeWorkspace').StoreSet<Xen.ForgeWorkspace>} */ set) {
  return {
    setViewPort: (patch) => set((state) => YDe(state, patch)),
    setIsPlaying: (isPlaying) => set({ isPlaying }),
    setPlayheadPosition: (playheadPosition) => set({ playheadPosition }),
    setShowPlayheadMarker: (showPlayheadMarker) => set({ showPlayheadMarker }),
    setSynthMode: (synthMode) => set({ synthMode }),
    setWaveformMix: (patch) => set((state) => JDe(state, patch)),
    setColorMapName: (colorMapName) =>
      set((state) => {
        __xenSaveForgeViewPrefs({ colorMapName });
        return { colorMapName, renderVersion: state.renderVersion + 1 };
      }),
    setShowGrainLayer: (showGrainLayer) =>
      set((state) => {
        __xenSaveForgeViewPrefs({ showGrainLayer: !!showGrainLayer });
        return { showGrainLayer, renderVersion: state.renderVersion + 1 };
      }),
    setLogScale: (logScale) =>
      set((state) => {
        __xenSaveForgeViewPrefs({ logScale: !!logScale });
        return { logScale, renderVersion: state.renderVersion + 1 };
      }),
    triggerRender: (brushEdit) =>
      set((state) => {
        const next = nNe(state);
        if (brushEdit?.grid === state.spectralData)
          __forgeRememberBrushDisplayRegion(
            state.spectralData,
            next.renderVersion,
            brushEdit.dirty
          );
        return next;
      }),
    setLineStart: (lineStart) => set({ lineStart }),
    setAudioBufferDirty: (audioBufferDirty) => set({ audioBufferDirty })
  };
}
const ns = 2048,
  sS = 512,
  Ar = 10;
/** The Forge when it opens: an empty picture, nothing selected.
 * @returns {import('../../ts/forge/forgeWorkspace').ForgeWorkspaceState} */
function aNe() {
  return {
    spectralData: new ph(ns, sS),
    activeMediatedBody: null,
    spectralEmbodimentSourceAsset: null,
    carrierDonorV2: VQ(),
    carrierIntegralSelection: aU(),
    carrierIntegralSynthLab: oU(),
    carrierIntegralHarmonicXplore: iU(),
    embodimentField: null,
    embodimentStatus: "missing",
    embodimentMessage: "No embodiment space has been built yet.",
    embodimentLayersVisibility: wE(),
    embodimentPipelineState: RE(),
    undoStack: [],
    redoStack: [],
    activeTool: "brush",
    toolProfiles: AB(),
    toolSettings: qa("brush"),
    ...XDe(),
    basisHearingTransportBridge: {
      requestKey: null,
      optionId: null,
      machineId: null,
      phase: "idle",
      progress: 0,
      loopPreview: !0,
      updatedAt: 0
    },
    materialExport: {
      name: "spectral-material",
      role: "loop",
      bpm: 108,
      bars: 4,
      beatsPerBar: 4,
      guideSegments: 4,
      guideMarkers: yu(4),
      beatGuideAudible: !1,
      beatGuideVolume: 0.35,
      loopPreview: !0
    },
    ...WDe(),
    melodicCarrier: null,
    stampData: null,
    stampScaleX: 1,
    stampScaleY: 1,
    stampRotation: 0,
    stampFlipX: !1,
    stampFlipY: !1,
    stampPhase: "idle",
    stampSelStart: null
  };
}
/** @type {Xen.ForgeStore} */
const pe = KLe((e, t) => ({
  ...aNe(),
  ...hDe(e),
  ...zBe(e),
  ...OBe(e),
  ...PDe(e, t),
  ...VDe(e),
  ...SDe(e, t),
  ...rNe(e),
  ...FDe(e),
  ...$De(e),
  ...CDe(e, t),
  ...jDe(e),
  ...ADe(e, t),
  setBasisHearingTransportBridge: (n) =>
    e((r) => ({
      basisHearingTransportBridge: {
        ...r.basisHearingTransportBridge,
        ...(typeof n == "function" ? n(r.basisHearingTransportBridge) : n)
      }
    }))
}));
function oNe() {
  /** @type {import('../../ts/forge/forgeState').ForgeStoreState} */
  let e = {
    phase: "missing",
    source: null,
    model: null,
    selected: !1,
    generation: 0,
    modelRevision: 0,
    sourceRevision: 0,
    renderProgress: 0,
    preparedFigureKey: null,
    preparedFigureRenderVersion: null,
    preparedFigureCacheHit: null,
    error: null
  };
  const t = new Set();
  let n = 0,
    r = 0,
    a = null,
    pending = null;
  const o = () => {
      const l = a;
      a = null;
      pending = null;
      l?.();
    },
    i = (l) => {
      if (!pending && !Object.prototype.hasOwnProperty.call(l, "candidateSource"))
        l = { ...l, candidateSource: null };
      e = { ...e, ...l };
      for (const c of [...t]) c();
    },
    s = (/** @type {Xen.SourceAsset | null | undefined} */ l, c = l?.importStartSec, d = l?.importDurationSec) =>
      !!l &&
      !!e.source &&
      l.monoSamples === e.source.monoSamples &&
      l.leftSamples === e.source.leftSamples &&
      l.rightSamples === e.source.rightSamples &&
      l.sampleRate === e.source.sampleRate &&
      c === n &&
      d === r;
  return {
    getSnapshot: () => e,
    setPlaybackStopHandler(l) {
      a = l;
    },
    subscribe: (l) => (
      t.add(l),
      () => {
        t.delete(l);
      }
    ),
    beginReplacement(l) {
      o();
      pending = { source: l, ticket: e.generation + 1 };
      i({ phase: "analyzing", candidateSource: l, error: null, generation: pending.ticket });
      return pending.ticket;
    },
    beginExtraction(l) {
      pending = null;
      return (
        o(),
        (n = l.importStartSec),
        (r = l.importDurationSec),
        i({
          source: l,
          model: null,
          candidateSource: null,
          phase: "analyzing",
          error: null,
          generation: e.generation + 1,
          modelRevision: e.modelRevision + 1,
          sourceRevision: e.sourceRevision + 1,
          renderProgress: 0,
          preparedFigureKey: null,
          preparedFigureRenderVersion: null,
          preparedFigureCacheHit: null
        }),
        e.generation
      );
    },
    commitExtraction(/** @type {number} */ l, c, d) {
      if (pending) {
        if (l !== e.generation || l !== pending.ticket || c !== pending.source) return false;
        pending = null;
        n = c.importStartSec;
        r = c.importDurationSec;
        i({
          source: c,
          model: { ...d, renderMethod: "hybrid" },
          candidateSource: null,
          phase: "ready",
          error: null,
          modelRevision: e.modelRevision + 1,
          sourceRevision: e.sourceRevision + 1,
          renderProgress: 0,
          preparedFigureKey: null,
          preparedFigureRenderVersion: null,
          preparedFigureCacheHit: null
        });
        return true;
      }
      return l !== e.generation || !s(c)
        ? !1
        : (i({ source: c, model: { ...d, renderMethod: "hybrid" }, phase: "ready", error: null }),
          !0);
    },
    failExtraction(/** @type {number} */ l, c) {
      if (l !== e.generation) return;
      if (pending && l === pending.ticket) {
        pending = null;
        i({
          candidateSource: null,
          phase: e.model ? "ready" : "error",
          error: c instanceof Error ? c.message : String(c)
        });
        return;
      }
      i({ phase: "error", model: null, error: c instanceof Error ? c.message : String(c) });
    },
    invalidateInput(/** @type {Xen.SourceAsset | null} */ l, /** @type {number=} */ c, /** @type {number=} */ d) {
      s(l, c ?? l?.importStartSec, d ?? l?.importDurationSec) ||
        (!e.source && e.phase === "missing") ||
        (o(),
        i({
          source: null,
          model: null,
          candidateSource: null,
          phase: "missing",
          error: null,
          generation: e.generation + 1,
          modelRevision: e.modelRevision + 1,
          sourceRevision: e.sourceRevision + 1,
          renderProgress: 0,
          preparedFigureKey: null,
          preparedFigureRenderVersion: null,
          preparedFigureCacheHit: null
        }));
    },
    selectDonor() {
      if (!e.model || !e.source) return false;
      if (!e.model.hybrid) {
        i({
          selected: true,
          phase: "error",
          error:
            "This donor is not ready. Select a sound body up to 8 seconds long and extract the timbre again."
        });
        return false;
      }
      i({ selected: true });
      return true;
    },
    setRenderMethod(/** @type {string} */ l) {
      l = "hybrid";
      if (!e.model?.bodyV3 || !e.model.hybrid) return !1;
      if (e.model.renderMethod === l) return !0;
      o();
      const c = {
        ...e.model.bodyV3,
        reconstructionSimilarity: void 0,
        reconstructionLogErrorDb: void 0
      };
      return (
        i({
          model: { ...e.model, bodyV3: c, renderMethod: l },
          phase: "ready",
          error: null,
          generation: e.generation + 1,
          modelRevision: e.modelRevision + 1,
          renderProgress: 0,
          preparedFigureKey: null,
          preparedFigureRenderVersion: null,
          preparedFigureCacheHit: null
        }),
        !0
      );
    },
    setRegisterPolicy(/** @type {string} */ l) {
      if (!e.model?.bodyV3 || (l !== "resonance" && l !== "partials")) return !1;
      if ((e.model.bodyV3.registerPolicy ?? "resonance") === l) return !0;
      o();
      const c = {
        ...e.model.bodyV3,
        registerPolicy: l,
        reconstructionSimilarity: void 0,
        reconstructionLogErrorDb: void 0
      };
      return (
        i({
          model: { ...e.model, bodyV3: c },
          phase: "ready",
          error: null,
          generation: e.generation + 1,
          modelRevision: e.modelRevision + 1,
          renderProgress: 0,
          preparedFigureKey: null,
          preparedFigureRenderVersion: null,
          preparedFigureCacheHit: null
        }),
        !0
      );
    },
    selectCarrier() {
      const candidate = !!pending;
      pending = null;
      o();
      i({
        selected: false,
        candidateSource: null,
        phase: e.model ? "ready" : e.phase,
        generation: e.phase === "analyzing" && !candidate ? e.generation : e.generation + 1
      });
    },
    beginRender(kind = "carrier", hasExplicitPassage = false) {
      if (!hasExplicitPassage && (!e.model || !e.source))
        throw new Error("Please extract timbre first.");
      if (!hasExplicitPassage && !/** @type {NonNullable<typeof e.model>} */ (e.model).hybrid)
        throw new Error("Please reanalyze a donor sound body of up to 8 seconds.");
      return (
        o(),
        i({
          phase: "rendering",
          auditionKind: kind,
          generation: e.generation + 1,
          renderProgress: 0.02,
          error: null
        }),
        e.generation
      );
    },
    reportRenderProgress(/** @type {number} */ l, c) {
      l === e.generation &&
        i({
          renderProgress: Math.max(
            e.renderProgress,
            Math.max(0, Math.min(1, Number.isFinite(c) ? c : 0))
          )
        });
    },
    markFigurePrepared(/** @type {number} */ l, /** @type {number} */ c, /** @type {string} */ d, p) {
      l === e.generation &&
        i({
          renderProgress: 1,
          preparedFigureKey: d,
          preparedFigureRenderVersion: c,
          preparedFigureCacheHit: p
        });
    },
    markPlaying(/** @type {number} */ l) {
      l === e.generation && i({ phase: "playing", renderProgress: 1 });
    },
    finish(/** @type {number} */ l) {
      l === e.generation &&
        ((a = null), i({ phase: e.model ? "ready" : "missing", renderProgress: 1 }));
    },
    failPlayback(/** @type {number} */ l, c) {
      l === e.generation &&
        (o(),
        i({
          phase: "error",
          renderProgress: 0,
          error: c instanceof Error ? c.message : String(c)
        }));
    },
    stop() {
      const idlePhase = e.model ? "ready" : "missing",
        idleProg = e.preparedFigureKey ? 1 : 0;
      if (
        !pending &&
        !a &&
        e.candidateSource === null &&
        e.phase === idlePhase &&
        e.auditionKind === null &&
        e.error === null &&
        e.renderProgress === idleProg
      )
        return;
      pending = null;
      o();
      i({
        candidateSource: null,
        phase: idlePhase,
        auditionKind: null,
        error: null,
        renderProgress: idleProg,
        generation: e.generation + 1
      });
    }
  };
}
const Vt = oNe(),
  cU = () => P.useSyncExternalStore(Vt.subscribe, Vt.getSnapshot, Vt.getSnapshot),
  /** @param {number} e @param {number} t */ BO = (e, t) => Math.imul((e ^ t) >>> 0, 16777619) >>> 0;
function rh(/** @type {Xen.SpectralGrid} */ e) {
  const { width: t, height: n } = e,
    r = new Uint32Array(Math.max(0, t)),
    a = new Uint32Array(e.data.buffer, e.data.byteOffset, Math.floor(e.data.byteLength / 4)),
    o = new Uint32Array(
      e.grainData.buffer,
      e.grainData.byteOffset,
      Math.floor(e.grainData.byteLength / 4)
    );
  for (let i = 0; i < t; i += 1) {
    let s = (2166136261 ^ i ^ (n << 12)) >>> 0;
    for (let l = 0; l < n; l += 1) {
      const c = l * t + i;
      ((s = BO(s, a[c] ?? 0)), (s = BO(s, o[c] ?? 0)));
    }
    r[i] = s >>> 0;
  }
  return { width: t, height: n, hashes: r };
}
function iNe(e, t, currentSnapshot) {
  if (!e || e.width !== t.width || e.height !== t.height)
    return {
      changedColumns: Math.max(1, t.width),
      x0: t.width > 0 ? 0 : null,
      x1: t.width > 0 ? t.width - 1 : null
    };
  const n =
    currentSnapshot &&
    currentSnapshot.width === t.width &&
    currentSnapshot.height === t.height &&
    currentSnapshot.hashes
      ? currentSnapshot
      : rh(t);
  let /** @type {number | null} */ r = null,
    /** @type {number | null} */ a = null,
    o = 0;
  for (let i = 0; i < t.width; i += 1)
    e.hashes[i] !== n.hashes[i] && (r === null && (r = i), (a = i), (o += 1));
  return { changedColumns: o, x0: r, x1: a };
}
function sNe(e) {
  const t = Math.max(1, e.current.width),
    n = Math.max(0.001, Number.isFinite(e.durationSec) ? e.durationSec : 0.001),
    r = iNe(e.previous, e.current, e.currentSnapshot);
  if (r.changedColumns === 0 || r.x0 === null || r.x1 === null)
    return {
      mode: "unchanged",
      dirtyX0: null,
      dirtyX1: null,
      renderX0: 0,
      renderX1: t - 1,
      renderFraction: 0,
      durationSec: n,
      segmentDurationSec: 0
    };
  const a = Math.max(0, Number.isFinite(e.guardSec) ? e.guardSec : 0.24),
    o = Math.max(2, Math.ceil((a / n) * t)),
    i = Math.max(0, r.x0 - o),
    s = Math.min(t - 1, r.x1 + o),
    c = (s - i + 1) / t,
    d = Math.max(0.05, Math.min(1, e.maxRenderFraction ?? 0.58)),
    f = r.changedColumns / t >= d || c >= d ? "full" : "partial";
  return {
    mode: f,
    dirtyX0: r.x0,
    dirtyX1: r.x1,
    renderX0: f === "full" ? 0 : i,
    renderX1: f === "full" ? t - 1 : s,
    renderFraction: f === "full" ? 1 : c,
    durationSec: n,
    segmentDurationSec: n * (f === "full" ? 1 : c)
  };
}
function lNe(/** @type {Xen.SpectralGrid} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = Math.max(0, Math.min(e.width - 1, Math.floor(Math.min(t, n)))),
    o = Math.max(r, Math.min(e.width - 1, Math.floor(Math.max(t, n)))) - r + 1,
    i = new ph(o, e.height);
  for (let s = 0; s < e.height; s += 1) {
    const l = s * e.width + r,
      c = s * o;
    (i.data.set(e.data.subarray(l, l + o), c), i.grainData.set(e.grainData.subarray(l, l + o), c));
  }
  return i;
}
function uU(/** @type {AudioBuffer} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = Math.max(0, Math.min(e.length, Math.floor(t))),
    a = Math.max(r, Math.min(e.length, Math.ceil(n)));
  if (a <= r) return 0;
  let o = 0,
    i = 0;
  for (let s = 0; s < e.numberOfChannels; s += 1) {
    const l = e.getChannelData(s);
    for (let c = r; c < a; c += 1) {
      const d = l[c] ?? 0;
      ((o += d * d), (i += 1));
    }
  }
  return Math.sqrt(o / Math.max(1, i));
}
function cNe(e) {
  if (e.plan.dirtyX0 === null || e.plan.dirtyX1 === null) return [];
  const t = Math.max(1, e.plan.renderX1 - e.plan.renderX0 + 1),
    n = (e.plan.dirtyX0 - e.plan.renderX0) / t,
    r = (e.plan.dirtyX1 + 1 - e.plan.renderX0) / t,
    a = [];
  return (
    n > 0.04 && a.push({ start: 0, end: n }),
    r < 0.96 && a.push({ start: r, end: 1 }),
    a.map((o) => ({
      start: o.start,
      end: o.end,
      rms: uU(e.replacement, o.start * e.replacement.length, o.end * e.replacement.length)
    }))
  );
}
function uNe(e) {
  if (e.plan.mode !== "partial" || e.plan.dirtyX0 === null || e.plan.dirtyX1 === null) return 1;
  const t = e.plan.renderX0 / Math.max(1, e.fullWidth),
    n = (e.plan.renderX1 + 1) / Math.max(1, e.fullWidth),
    r = Math.max(1e-9, n - t),
    a = cNe(e);
  let o = 0,
    i = 0;
  for (const s of a) {
    if (s.rms <= 1e-7 || s.end <= s.start) continue;
    const l = t + r * s.start,
      c = t + r * s.end,
      d = uU(e.previous, l * e.previous.length, c * e.previous.length);
    if (d <= 1e-7) continue;
    const p = s.end - s.start;
    ((o += (d / s.rms) * p), (i += p));
  }
  return i <= 0 ? 1 : Math.max(0.35, Math.min(2.8, o / i));
}
function kR(e) {
  if (e.plan.mode !== "partial") return e.replacement;
  const /** @type {AudioBuffer} */ t = e.previous,
    n = t.sampleRate,
    r = new AudioBuffer({ numberOfChannels: t.numberOfChannels, length: t.length, sampleRate: n });
  for (let c = 0; c < t.numberOfChannels; c += 1) r.copyToChannel(t.getChannelData(c), c);
  const a = Math.max(
      0,
      Math.min(t.length, Math.round((e.plan.renderX0 / Math.max(1, e.fullWidth)) * t.length))
    ),
    i =
      Math.max(
        a + 1,
        Math.min(
          t.length,
          Math.round(((e.plan.renderX1 + 1) / Math.max(1, e.fullWidth)) * t.length)
        )
      ) - a,
    s = Math.max(1, Math.min(Math.round((e.crossfadeSec ?? 0.012) * n), Math.floor(i / 3))),
    l = uNe(e);
  for (let c = 0; c < t.numberOfChannels; c += 1) {
    const d = r.getChannelData(c),
      p = t.getChannelData(c),
      f = e.replacement.getChannelData(Math.min(c, e.replacement.numberOfChannels - 1));
    for (let b = 0; b < i; b += 1) {
      const g = i <= 1 ? 0 : (b / (i - 1)) * Math.max(0, f.length - 1),
        y = Math.floor(g),
        x = Math.min(f.length - 1, y + 1),
        A = g - y,
        M = ((f[y] ?? 0) * (1 - A) + (f[x] ?? 0) * A) * l,
        v = b < s ? b / s : b >= i - s ? (i - 1 - b) / s : 1,
        w = Math.max(0, Math.min(1, v)),
        R = a + b;
      d[R] = (p[R] ?? 0) * (1 - w) + M * w;
    }
  }
  return r;
}
function PR(/** @type {Xen.Props<'spectralData'>} */ e) {
  const t =
      e.currentSnapshot &&
      e.currentSnapshot.width === e.spectralData.width &&
      e.currentSnapshot.height === e.spectralData.height &&
      e.currentSnapshot.hashes
        ? e.currentSnapshot
        : rh(e.spectralData),
    n = sNe({
      previous: e.previousSnapshot,
      current: e.spectralData,
      currentSnapshot: t,
      durationSec: e.durationSec,
      guardSec: e.guardSec,
      maxRenderFraction: e.maxRenderFraction
    });
  return {
    plan: n,
    cropped: n.mode === "partial" ? lNe(e.spectralData, n.renderX0, n.renderX1) : null,
    snapshot: t
  };
}
const xB = "spectral-forge-donor-preview-f3-5-selective-x-v10",
  dU = 20,
  qd = new Map(),
  T0 = new Map(),
  Gf = new Map();
function CE() {
  for (; qd.size > dU;) {
    const e = qd.keys().next().value;
    if (!e) break;
    qd.delete(e);
  }
}
function pU(e) {
  return [
    xB,
    "figure",
    __F341Workbench.fingerprint(),
    Math.max(0, Math.floor(e.sourceRevision)),
    e.renderMethod || "spectral",
    e.registerPolicy || "resonance",
    e.spectralSignature || "empty",
    Math.round(Math.max(0, e.durationSec) * 1e3)
  ].join("|");
}
function hU(e) {
  return [
    xB,
    "figure-lineage",
    __F341Workbench.fingerprint(),
    Math.max(0, Math.floor(e.sourceRevision)),
    e.renderMethod || "spectral",
    e.registerPolicy || "resonance",
    Math.round(Math.max(0, e.durationSec) * 1e3)
  ].join("|");
}
/* xen-lazy:lab */
async function DO(e, t, n) {
  const r = qd.get(e);
  if (r) return (n?.(1), { buffer: r, cacheHit: !0, sharedInFlight: !1 });
  const a = T0.get(e);
  if (a) {
    n && a.progressListeners.add(n);
    try {
      const c = await a.promise;
      return (n?.(1), { buffer: c, cacheHit: !1, sharedInFlight: !0 });
    } finally {
      n && a.progressListeners.delete(n);
    }
  }
  const o = new Set();
  n && o.add(n);
  let i = 0;
  const /** @param {number} c */ s = c => {
      const d = Math.max(i, clampUnit(c));
      if (!(d === i && d !== 1)) {
        i = d;
        for (const p of [...o]) p(d);
      }
    },
    l = (async () => {
      s(0.02);
      const c = await t(s);
      return (qd.set(e, c), CE(), s(1), c);
    })();
  T0.set(e, { promise: l, progressListeners: o });
  try {
    return { buffer: await l, cacheHit: !1, sharedInFlight: !1 };
  } finally {
    T0.delete(e);
  }
}
async function __F33BaseCache(e) {
  const t = qd.get(e.key);
  if (t) {
    const prev = Gf.get(e.lineageKey),
      snap =
        prev &&
        prev.key === e.key &&
        prev.snapshot &&
        prev.snapshot.width === e.spectralData.width &&
        prev.snapshot.height === e.spectralData.height
          ? prev.snapshot
          : rh(e.spectralData);
    return (
      Gf.set(e.lineageKey, { key: e.key, snapshot: snap, buffer: t }),
      e.onProgress?.(1),
      { buffer: t, cacheHit: !0, sharedInFlight: !1, partialRender: !1, reusedFraction: 1 }
    );
  }
  const n = Gf.get(e.lineageKey),
    r = PR({
      spectralData: e.spectralData,
      previousSnapshot: n?.snapshot,
      durationSec: e.durationSec,
      guardSec: e.guardSec ?? 0.2,
      maxRenderFraction: e.maxRenderFraction
    });
  if (n && r.plan.mode === "unchanged")
    return (
      qd.set(e.key, n.buffer),
      Gf.set(e.lineageKey, { key: e.key, snapshot: r.snapshot, buffer: n.buffer }),
      CE(),
      e.onProgress?.(1),
      { buffer: n.buffer, cacheHit: !0, sharedInFlight: !1, partialRender: !1, reusedFraction: 1 }
    );
  const a = T0.get(e.key);
  if (a) {
    e.onProgress && a.progressListeners.add(e.onProgress);
    try {
      const p = await a.promise;
      return (e.onProgress?.(1), { buffer: p, cacheHit: !1, sharedInFlight: !0 });
    } finally {
      e.onProgress && a.progressListeners.delete(e.onProgress);
    }
  }
  const o = new Set();
  e.onProgress && o.add(e.onProgress);
  let i = 0;
  /** @param {number} p */ const s = p => {
    const f = Math.max(i, clampUnit(p));
    if (!(f === i && f !== 1)) {
      i = f;
      for (const b of [...o]) b(f);
    }
  };
  let l = !1,
    c = 0;
  const d = (async () => {
    s(0.02);
    let p;
    if (n && r.plan.mode === "partial" && r.cropped && e.renderWindow) {
      const f = await e.renderWindow(r.cropped, r.plan.segmentDurationSec, s);
      ((p = kR({
        previous: n.buffer,
        replacement: f,
        plan: r.plan,
        fullWidth: e.spectralData.width
      })),
        (l = !0),
        (c = Math.max(0, 1 - r.plan.renderFraction)));
    } else p = await e.renderFull(s);
    for (
      qd.set(e.key, p), Gf.set(e.lineageKey, { key: e.key, snapshot: r.snapshot, buffer: p }), CE();
      Gf.size > dU;
    ) {
      const f = Gf.keys().next().value;
      if (!f) break;
      Gf.delete(f);
    }
    return (s(1), p);
  })();
  T0.set(e.key, { promise: d, progressListeners: o });
  try {
    return {
      buffer: await d,
      cacheHit: !1,
      sharedInFlight: !1,
      partialRender: l,
      reusedFraction: c
    };
  } finally {
    T0.delete(e.key);
  }
}
async function fU(args) {
  const keyed = {
    ...args,
    guardSec: Math.max(args.guardSec ?? 0.2, 0.22 + 2048 / xt.getContext().sampleRate + 0.02),
    renderFull: args.renderFull
      ? (progress) => args.renderFull(__ForgeF33.bindRenderProgressKey(progress, args.key))
      : args.renderFull,
    renderWindow: args.renderWindow
      ? (...renderArgs) => {
          const i = renderArgs.length - 1;
          renderArgs[i] = __ForgeF33.bindRenderProgressKey(renderArgs[i], args.key);
          return args.renderWindow(...renderArgs);
        }
      : args.renderWindow
  };
  if (__F341Workbench.getConfig().params.materialPilot) keyed.renderWindow = null;
  const result = await __F33BaseCache(keyed);
  void __ForgeF33.capturePreparedDonorOutput(args.key, result.buffer, result).catch(console.error);
  return result;
}
function mNe(/** @type {number} */ e) {
  return 2 * ((e % (2 * Math.PI)) / (2 * Math.PI)) - 1;
}
function sx(/** @type {number} */ e) {
  return Math.sin(e) >= 0 ? 1 : -1;
}
function lx(/** @type {number} */ e) {
  const t = ((e % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return 2 * Math.abs(2 * (t / (2 * Math.PI)) - 1) - 1;
}
function L0(/** @type {number} */ e, t) {
  const n = t.sine + t.sawtooth + t.square + t.triangle;
  if (n < 0.001) return 0;
  const r = 1 / n;
  let a = 0;
  return (
    t.sine > 0 && (a += t.sine * r * Math.sin(e)),
    t.sawtooth > 0 && (a += t.sawtooth * r * mNe(e)),
    t.square > 0 && (a += t.square * r * sx(e)),
    t.triangle > 0 && (a += t.triangle * r * lx(e)),
    a
  );
}
function pNe(/** @type {BaseAudioContext} */ e, /** @type {number} */ t, /** @type {number} */ n, r, a, o, /** @type {number} */ i, /** @type {boolean} */ s, /** @type {number} */ l) {
  const c = [],
    d = Da(r),
    p = cc(a),
    f = nR(o, p),
    b = Math.max(0.05, i),
    g = Math.max(0, Math.min(b, (n / Ar) * b)),
    y = 0.004,
    x = b / d,
    A = [];
  for (let w = 0; w < d; w++) {
    const R = w * x;
    A.push({ whenInCycle: R, isBarStart: !0 });
    for (const k of f) A.push({ whenInCycle: R + k * x, isBarStart: !1 });
  }
  A.sort((w, R) => w.whenInCycle - R.whenInCycle);
  const M = s ? Math.min(120, Math.max(b * 4, 20)) : b,
    v = s ? Math.max(2, Math.ceil((M + g) / b)) : 1;
  for (let w = 0; w < v; w++)
    for (const R of A) {
      const k = w * b + R.whenInCycle;
      if (k + 0.001 < g) continue;
      const I = t + Math.max(0, k - g),
        E = e.createOscillator(),
        F = e.createGain(),
        L = R.isBarStart ? 1320 : 920,
        B = (R.isBarStart ? 0.075 : 0.04) * l;
      ((E.type = "triangle"),
        E.frequency.setValueAtTime(L, I),
        F.gain.setValueAtTime(1e-4, I),
        F.gain.exponentialRampToValueAtTime(Math.max(1e-4, B), I + 0.001),
        F.gain.exponentialRampToValueAtTime(1e-4, I + y + 0.018),
        E.connect(F),
        F.connect(e.destination),
        E.start(I),
        E.stop(I + y + 0.03),
        c.push(E, F));
    }
  return c;
}
function hNe(/** @type {Float32Array} */ e, /** @type {number} */ t) {
  return gU([e], t);
}
function gU(e, /** @type {number} */ t) {
  if (!e.length || !Number.isFinite(t) || t <= 0)
    throw new Error("Invalid audio channels or sample rate");
  return globalThis.__XenWav.encodePcm16Blob(e, t);
}
function e0(/** @type {AudioBuffer} */ e, t = 0.9) {
  const n = e.getChannelData(0);
  let r = 0;
  for (let a = 0; a < n.length; a += 1) r = Math.max(r, Math.abs(n[a]));
  if (r > 1e-4) {
    const a = t / r;
    for (let o = 0; o < n.length; o += 1) n[o] *= a;
  }
  return e;
}
function fNe(/** @type {AudioContext} */ e, /** @type {AudioBuffer} */ t, /** @type {number} */ n) {
  const r = Math.max(1, n);
  if (t.length === r) return t;
  const a = e.createBuffer(1, r, t.sampleRate),
    o = a.getChannelData(0),
    i = t.getChannelData(0),
    s = Math.max(0, i.length - 1);
  for (let l = 0; l < r; l += 1) {
    const c = r <= 1 ? 0 : (l / Math.max(1, r - 1)) * s,
      d = Math.floor(c),
      p = Math.min(s, d + 1),
      f = c - d,
      b = i[d] ?? 0,
      g = i[p] ?? 0;
    o[l] = b + (g - b) * f;
  }
  return a;
}
function gNe(/** @type {BaseAudioContext} */ e, t, n = 0.92) {
  const r = t.filter((l) => l.gain > 0 && l.buffer.length > 0);
  if (!r.length) return e.createBuffer(1, 1, e.sampleRate);
  const a = r[0].buffer.sampleRate,
    o = r.reduce((l, c) => Math.max(l, c.buffer.length), 1),
    i = e.createBuffer(1, o, a),
    s = i.getChannelData(0);
  for (const l of r) {
    const c = l.buffer.getChannelData(0),
      d = l.gain;
    for (let p = 0; p < Math.min(o, c.length); p += 1) s[p] += c[p] * d;
  }
  return e0(i, n);
}
function B0(/** @type {number} */ e, /** @type {number} */ t) {
  return hs(e, t);
}
const bNe = {
  maxAnchorsPerFrame: 6,
  minPeakAmplitude: 0.08,
  verticalSmoothingRadius: 2,
  minPeakDistanceBins: 4
};
function yNe(/** @type {Float32Array} */ e, t) {
  if (t <= 0) return e.slice();
  const n = new Float32Array(e.length);
  for (let r = 0; r < e.length; r++) {
    let a = 0,
      o = 0;
    for (let i = -t; i <= t; i++) {
      const s = r + i;
      if (s < 0 || s >= e.length) continue;
      const l = t + 1 - Math.abs(i);
      ((a += e[s] * l), (o += l));
    }
    n[r] = o > 0 ? a / o : e[r];
  }
  return n;
}
function SNe(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = Math.max(n * 0.45, 0.025);
  let a = t;
  for (; a > 0 && e[a - 1] >= r;) a--;
  let o = t;
  for (; o < e.length - 1 && e[o + 1] >= r;) o++;
  return Math.max(1, o - a + 1);
}
function vNe(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  let r = 0,
    a = 0;
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const s = t + i;
    s < 0 || s >= e.length || ((r += e[s]), (a += 1));
  }
  const o = a > 0 ? r / a : 0;
  return Math.max(0, n - o);
}
function ANe(/** @type {Float32Array | null} */ e, /** @type {Float32Array | null} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  const a = e ? (e[n] ?? 0) : 0,
    o = t ? (t[n] ?? 0) : 0;
  return Math.max(0, r - Math.max(a, o));
}
/** @returns {import('../../ts/forge/donorTimbreAtlas').AnchorRegime} */
function xNe(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  return r > 0.16 && e > 0.18
    ? "transient"
    : n >= 12 || (n >= 7 && e > 0.14)
      ? "cluster"
      : t < 0.03 || e < 0.11
        ? "noise"
        : "tonal";
}
function MNe(/** @type {Float32Array} */ e, /** @type {Float32Array} */ t, n) {
  const r = [];
  for (let o = 0; o < e.length;) {
    const i = o,
      s = e[o];
    for (; o + 1 < e.length && Math.abs(e[o + 1] - s) <= 1e-7;) o++;
    const l = o++;
    if (!(s > 0) || (i > 0 && e[i - 1] > s) || (l + 1 < e.length && e[l + 1] > s)) continue;
    const c = Math.floor((i + l) / 2);
    let d = 0;
    for (
      let p = Math.max(0, i - n.verticalSmoothingRadius);
      p <= Math.min(t.length - 1, l + n.verticalSmoothingRadius);
      p++
    )
      d = Math.max(d, t[p]);
    d < n.minPeakAmplitude || r.push({ y: c, value: d });
  }
  r.sort((o, i) => i.value - o.value || o.y - i.y);
  const a = [];
  for (const o of r)
    if (
      !a.some((i) => Math.abs(i - o.y) < n.minPeakDistanceBins) &&
      (a.push(o.y), a.length >= n.maxAnchorsPerFrame)
    )
      break;
  return a.sort((o, i) => o - i);
}
function IR(/** @type {Xen.SpectralGrid} */ e, t = Ar, n) {
  const document = __f333ReadCarrier(e);
  if (document) return __f333CarrierSkeleton(document, e, t);
  const r = { ...bNe, ...(n ?? {}) },
    a = e.width,
    o = e.height,
    i = [];
  for (let c = 0; c < a; c++) i.push(yNe(e.getColumn(c), r.verticalSmoothingRadius));
  /** @type {any[][]} */
  const s = Array.from({ length: a }, () => []);
  let l = [];
  for (let c = 0; c < a; c++) {
    const d = i[c],
      p = c > 0 ? i[c - 1] : null,
      f = c < a - 1 ? i[c + 1] : null,
      b = e.getColumn(c),
      y = MNe(d, b, r).map((x, A) => {
        const M = d[x] ?? 0,
          v = SNe(d, x, M),
          w = vNe(d, x, M),
          R = ANe(p, f, x, M),
          k = l.length ? Math.min(...l.map((F) => Math.abs(F - x))) : 0,
          I = l.length ? Math.max(0, 1 - k / 18) : 1,
          E = xNe(M, w, v, R);
        return {
          id: `carrier-anchor-${c}-${A}-${x}`,
          timeIndex: c,
          centerBin: x,
          centerHz: B0(x, o),
          bandwidthBins: v,
          bandwidthHz: Math.abs(
            B0(Math.min(o - 1, x + Math.ceil(v / 2)), o) - B0(Math.max(0, x - Math.ceil(v / 2)), o)
          ),
          energy: Math.max(
            M,
            ...b.subarray(
              Math.max(0, x - r.verticalSmoothingRadius),
              Math.min(o, x + r.verticalSmoothingRadius + 1)
            )
          ),
          ridgeness: w,
          continuity: I,
          regime: E,
          clusterId: E === "cluster" ? `cluster-${c}-${A}` : null
        };
      });
    ((s[c] = y), (l = y.map((x) => x.centerBin)));
  }
  return { width: a, height: o, durationSec: t, anchorsByTime: s };
}
function ah(/** @type {Float32Array} */ e) {
  return globalThis.__XenFFT.fftMagnitudesReal(e);
}
function cx(/** @type {Float32Array} */ e, /** @type {number} */ t) {
  const n = Math.max(1, Math.floor(t / 12e3)),
    r = Math.floor(e.length / n),
    a = new Float64Array(r);
  let o = 0;
  for (let g = 0; g < r; g++) {
    for (let y = 0; y < n; y++) a[g] += e[g * n + y] / n;
    o += a[g];
  }
  o /= Math.max(1, r);
  for (let g = 0; g < r; g++) a[g] -= o;
  const i = t / n,
    s = Math.max(2, Math.floor(i / 2200)),
    l = Math.min(Math.floor(r / 2), Math.ceil(i / 45)),
    c = new Float64Array(l + 2);
  for (let g = s - 1; g <= l + 1; g++) {
    let y = 0,
      x = 0;
    for (let A = 0; A < r - g; A++) ((y += a[A] * a[A + g]), (x += a[A] ** 2 + a[A + g] ** 2));
    c[g] = x > 1e-12 ? (2 * y) / x : 0;
  }
  const d = [];
  for (let g = s; g <= l; g++) c[g] > c[g - 1] && c[g] >= c[g + 1] && d.push(g);
  const p = d.reduce((g, y) => Math.max(g, c[y]), 0);
  if (p < 0.72) return { hz: 0, confidence: p };
  const f = /** @type {number} */ (d.find((g) => c[g] >= Math.max(0.72, p * 0.96))),
    b = Math.max(
      -0.5,
      Math.min(0.5, (0.5 * (c[f - 1] - c[f + 1])) / (c[f - 1] - 2 * c[f] + c[f + 1] || 1))
    );
  return { hz: i / (f + b), confidence: c[f] };
}
const __xenDeskTimbre = () => !!(typeof globalThis < "u" && globalThis.__XenDesktop?.isDesktop);
let __xenNativeTimbreUnavailable = false;
async function __xenTryNativeTimbre(/** @type {Float32Array[]} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r, /** @type {boolean} */ hiRes) {
  if (
    !hiRes ||
    typeof globalThis > "u" ||
    !globalThis.__XenDesktop?.isDesktop ||
    typeof globalThis.fetch != "function" ||
    __xenNativeTimbreUnavailable
  )
    return null;
  const C = Math.min(2, e.length);
  if (!C || r < 128) return null;
  const hdr = 32,
    buf = new ArrayBuffer(hdr + C * r * 4),
    dv = new DataView(buf),
    u8 = new Uint8Array(buf);
  ((u8[0] = 88),
    (u8[1] = 84),
    (u8[2] = 77),
    (u8[3] = 66),
    dv.setUint32(4, 1, !0),
    dv.setUint32(8, hiRes ? 1 : 0, !0),
    dv.setUint32(12, C, !0),
    dv.setFloat64(16, t, !0),
    dv.setInt32(24, 0, !0),
    dv.setInt32(28, r, !0));
  let off = hdr;
  for (let c = 0; c < C; c++) {
    const ch = e[c],
      dst = new Float32Array(buf, off, r),
      end = Math.min(ch.length, n + r);
    (end > n && dst.set(ch.subarray(n, end)), (off += r * 4));
  }
  const tok = String(globalThis.__XenDesktop?.token || globalThis.__xenDesktopToken || "");
  try {
    const resp = await globalThis.fetch("/__xen_dsp_timbre", {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "x-xen-token": tok },
      body: buf
    });
    if (!resp.ok) return (resp.status === 404 && (__xenNativeTimbreUnavailable = !0), null);
    const m = await resp.json();
    if (!m || m.version !== "donor-body-v3" || !Array.isArray(m.frames) || !m.frames.length)
      return null;
    const ci = Math.max(0, Math.min(e.length - 1, m.sourceChannelIndex || 0)),
      src = e[ci],
      ss = n + Math.max(0, m.selectedStartSample || 0),
      sl = Math.max(128, Math.min(src.length - ss, m.selectedLengthSamples || r)),
      oe = __F347OnsetEvidence(src, t, ss, sl),
      ae = oe.kind === "transient" ? oe.endSec : 0,
      ai = Math.min(
        m.frames.length - 1,
        Math.max(0, Math.ceil(ae / Math.max(1e-4, m.frameHopSec || 0.006)))
      ),
      st = m.frames
        .map((fr, idx) => ({ frame: fr, index: idx }))
        .filter(
          ({ frame: fr, index: idx }) => idx >= ai && fr.f0Hz > 0 && fr.relativeLevel >= 0.55
        ),
      s0 = st[0]?.index ?? ai,
      s1 = st[st.length - 1]?.index ?? m.frames.length - 1;
    return (
      (m.onsetEvidence = oe),
      (m.attackEndSec = ae),
      (m.sustainStartSec = m.frames[s0]?.timeSec ?? 0),
      (m.sustainEndSec = m.frames[s1]?.timeSec ?? sl / t),
      m
    );
  } catch {
    return null;
  }
}
function RNe(/** @type {Float32Array} */ e, /** @type {number} */ t) {
  const hi = __xenDeskTimbre();
  let n = 1;
  for (; n < e.length;) n *= 2;
  n = Math.min(hi ? 131072 : 65536, n * (hi ? 8 : 4));
  const r = new Float32Array(n);
  r.set(e);
  const a = ah(r),
    o = t / n,
    i = [],
    mxH = hi ? Math.min(2e4, t * 0.47) : Math.min(16e3, t * 0.46);
  let s = 0;
  for (let p = 2; p < a.length - 2; p++) {
    if (a[p] <= a[p - 1] || a[p] < a[p + 1]) continue;
    const f = Math.log(a[p - 1] + 1e-20),
      b = Math.log(a[p] + 1e-20),
      g = Math.log(a[p + 1] + 1e-20),
      y = Math.max(-0.5, Math.min(0.5, (0.5 * (f - g)) / (f - 2 * b + g || 1))),
      x = (p + y) * o;
    x < 35 || x > mxH || ((s = Math.max(s, a[p])), i.push({ hz: x, amplitude: a[p] }));
  }
  const l = [],
    c = (t / e.length) * (hi ? 0.65 : 0.8),
    mP = hi ? 96 : 40,
    mR = hi ? 0.02 : 0.035;
  for (const p of i.filter((f) => f.amplitude >= s * mR).sort((f, b) => b.amplitude - f.amplitude))
    if (!l.some((f) => Math.abs(f.hz - p.hz) < c) && (l.push(p), l.length >= mP)) break;
  const d = l[0]?.amplitude || 1;
  return l.map((p) => ({ hz: p.hz, amplitude: p.amplitude / d }));
}
function CNe(/** @type {number} */ e, t, /** @type {number} */ n) {
  if (!(e > 0) || !t.length) return e;
  const mH = __xenDeskTimbre() ? 256 : 128,
    r = [e];
  for (const s of t) {
    const l = Math.max(1, Math.ceil(s.hz / (e * 1.03))),
      c = Math.min(mH, Math.floor(s.hz / (e * 0.97)));
    for (let d = l; d <= c; d++) r.push(s.hz / d);
  }
  /** @param {number} s */ const a = s => {
    let l = 0,
      c = 0;
    for (const d of t) {
      const p = Math.round(d.hz / s);
      if (p < 1 || p > mH) continue;
      const f = Math.max(1.2, n * 0.08, d.hz * 0.001),
        b = (d.hz - p * s) / f,
        g = Math.sqrt(d.amplitude);
      ((l += g * Math.exp(-0.5 * b * b)), (c += g));
    }
    return l / Math.max(1e-12, c);
  };
  let o = e,
    i = a(o);
  for (const s of r) {
    const l = a(s);
    l > i && ((o = s), (i = l));
  }
  return o;
}
function kNe(e, /** @type {number} */ t, n = __xenDeskTimbre() ? 192 : 96) {
  const r = new Float64Array(n),
    a = new Float64Array(n),
    o = t * 0.48,
    i = t / ((e.length - 1) * 2);
  for (let c = 1; c < e.length; c++) {
    const d = c * i;
    if (d > o) break;
    const p = Math.max(
        0,
        Math.min(n - 1, (Math.log(Math.max(40, d) / 40) / Math.log(o / 40)) * n - 0.5)
      ),
      f = Math.floor(p),
      b = p - f,
      g = Math.min(n - 1, f + 1);
    ((r[f] += e[c] ** 2 * (1 - b)), (a[f] += 1 - b), (r[g] += e[c] ** 2 * b), (a[g] += b));
  }
  const s = Array.from(r, (c, d) => Math.sqrt(c / Math.max(1e-12, a[d])));
  for (let c = 0; c < n; c++)
    if (a[c] < 1e-6) {
      let d = c - 1,
        p = c + 1;
      for (; d >= 0 && a[d] < 1e-6;) d--;
      for (; p < n && a[p] < 1e-6;) p++;
      s[c] = d < 0 ? (s[p] ?? 0) : p >= n ? s[d] : s[d] + ((s[p] - s[d]) * (c - d)) / (p - d);
    }
  const l = Math.max(...s) || 1;
  return s.map((c) => c / l);
}
const $1 = 128,
  Ok = 8,
  ux = 96,
  Py = 70,
  uu = (/** @type {number} */ e) => (Number.isFinite(e) ? e : 0),
  Hl = (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) => Math.max(t, Math.min(n, uu(e)));
function MB(e) {
  const t = (n) => (n ?? []).map((r) => uu(r).toFixed(6)).join(",");
  return `${t(e.partials)}|${t(e.attackPartials)}|${t(e.spectralEnvelope)}|${uu(e.noiseAmount).toFixed(6)}|${uu(e.modalAmount ?? 0).toFixed(6)}`;
}
function INe(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  const a = Math.max(32, Math.round(t * 0.01)),
    o = Math.max(1, Math.ceil(r / a)),
    i = new Float64Array(o);
  let s = 0;
  for (let p = 0; p < o; p++) {
    let f = 0,
      b = 0;
    const g = n + p * a,
      y = Math.min(n + r, g + a);
    for (let x = g; x < y; x++) {
      const A = uu(e[x]);
      ((f += A * A), b++);
    }
    ((i[p] = Math.sqrt(f / Math.max(1, b))), (s = Math.max(s, i[p])));
  }
  if (s < 1e-7) throw new Error("The donor selection contains no usable audio signal.");
  const l = Array.from(i, (p) => p >= s * 0.035);
  for (let p = 1; p < o - 1; p++) {
    if (l[p]) continue;
    let f = p - 1,
      b = p + 1;
    for (; f >= 0 && !l[f] && p - f <= 4;) f--;
    for (; b < o && !l[b] && b - p <= 4;) b++;
    f >= 0 && b < o && l[f] && l[b] && b - f <= 5 && (l[p] = !0);
  }
  const c = [];
  for (let p = 0; p < o;) {
    if (!l[p]) {
      p++;
      continue;
    }
    const f = p;
    let b = 0;
    for (; p < o && l[p];) ((b += i[p] * i[p] * Math.min(a, r - p * a)), p++);
    c.push({ start: f * a, end: Math.min(r, p * a), energy: b });
  }
  const d = c.reduce((/** @type {any} */ p, f) => (!p || f.energy > p.energy ? f : p), null);
  if (!d) throw new Error("The donor selection contains no continuous sound body.");
  return { start: n + d.start, length: d.end - d.start, count: c.length };
}
function ENe(/** @type {number[]} */ e, /** @type {number} */ t, /** @type {number} */ n, bc = ux) {
  const r = new Array(bc).fill(0);
  if (!(t > 0) || !(n > Py)) return r;
  const a = Math.max(1e-9, Math.max(...e) * 0.012),
    o = (/** @type {number} */ s) => {
      const l = Hl(s / t - 1, 0, e.length - 1),
        c = Math.floor(l),
        d = l - c,
        p = Math.max(a, e[c] ?? 0),
        f = Math.max(a, e[Math.min(e.length - 1, c + 1)] ?? 0);
      return Math.exp(Math.log(p) + (Math.log(f) - Math.log(p)) * d);
    };
  let i = 0;
  for (let s = 0; s < bc; s++) {
    const l = Py * (n / Py) ** ((s + 0.5) / bc),
      c = o(l) * 0.6 + o(l - t * 0.2) * 0.2 + o(l + t * 0.2) * 0.2;
    ((r[s] = c), (i = Math.max(i, c)));
  }
  if (i > 1e-9) for (let s = 0; s < r.length; s++) r[s] = Math.max(i * 0.012, r[s]) / i;
  return r;
}
function FNe(e) {
  let t = 0,
    n = 0,
    r = 0;
  for (let a = 1; a < e.length; a++) {
    const o = e[a] * e[a];
    ((t += o), (n += Math.log(o + 1e-20)), r++);
  }
  return r && t > 1e-20 ? Math.exp(n / r) / (t / r) : 1;
}
/** @param {Float32Array[]} e
 * @param {number} t @param {number} n @param {number} r */ async function TNe(e, t, n, r, isCancelled = () => false) {
  if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
  const hi = __xenDeskTimbre(),
    nat = await __xenTryNativeTimbre(e, t, n, r, hi);
  if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
  if (nat) return nat;
  const pCnt = hi ? 256 : $1,
    nCnt = hi ? 16 : Ok,
    fCnt = hi ? 192 : ux,
    rCnt = hi ? 192 : 96,
    pBins = hi ? 32 : 16;
  let a = 0,
    o = -1;
  for (let H = 0; H < Math.min(2, e.length); H++) {
    let q = 0;
    const K = e[H];
    for (let Y = n; Y < Math.min(K.length, n + r); Y++) q += uu(K[Y]) ** 2;
    q > o && ((o = q), (a = H));
  }
  const i = e[a];
  if (!i || t < 8e3 || r < 128) throw new Error("Donor selection is too short.");
  if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
  const s = INe(i, t, n, r);
  let l = 0;
  for (let H = s.start; H < s.start + s.length; H++) l += uu(i[H]) ** 2;
  const c = Math.sqrt(l / Math.max(1, s.length)),
    d = Math.min(s.length, Math.max(256, Math.round(t * 0.05))),
    p = Math.max(1, Math.round(t * (hi ? 0.008 : 0.0125))),
    f = Math.max(1, Math.min(hi ? 320 : 160, Math.ceil(s.length / p) + 1)),
    b = f > 1 ? (s.length - 1) / (f - 1) : 0,
    g = [],
    y = Math.max(Py * 2, Math.min(hi ? 16e3 : 1e4, t * (hi ? 0.46 : 0.45)));
  let x = 0,
    A = 0,
    M = 0,
    v = 0,
    __hannSize = 0,
    /** @type {Float64Array | null} */ __hannVals = null,
    __hannSum = 0;
  const w = new Float64Array(pBins),
    R = new Float64Array(pBins);
  for (let H = 0; H < f; H++) {
    if (isCancelled()) throw new DOMException("Donor analysis cancelled.", "AbortError");
    const q = s.start + Math.round(H * b),
      K = Hl(q - Math.floor(d / 2), s.start, s.start + s.length - d),
      Y = i.subarray(K, K + d);
    let J = cx(Y, t),
      __coarseFiltered = !1;
    if (!(J.hz > 0)) {
      __coarseFiltered = !0;
      const Ge = new Float32Array(Y.length),
        Te = 1 - Math.exp((-2 * Math.PI * 1500) / t);
      let rt = 0,
        lt = 0;
      for (let ut = 0; ut < Ge.length; ut++)
        ((rt += Te * (Y[ut] - rt)), (lt += Te * (rt - lt)), (Ge[ut] = lt));
      J = cx(Ge, t);
    }
    const Z = Math.min(
        s.length,
        Math.max(128, Math.round(t * (J.hz > 0 ? Hl(5 / J.hz, 0.018, 0.09) : 0.035)))
      ),
      te = Hl(q - Math.floor(Z / 2), s.start, s.start + s.length - Z),
      X = new Float32Array(Z);
    if (Z !== __hannSize) {
      __hannVals = new Float64Array(Z);
      let __s = 0;
      const __inv = 1 / Math.max(1, Z - 1);
      for (let Ge = 0; Ge < Z; Ge++) {
        const __w = 0.5 - 0.5 * Math.cos(2 * Math.PI * Ge * __inv);
        ((__hannVals[Ge] = __w), (__s += __w));
      }
      ((__hannSize = Z), (__hannSum = __s));
    }
    const Q = /** @type {Float64Array} */ (__hannVals),
      ne = __hannSum;
    let ee = 0;
    for (let Ge = 0; Ge < Z; Ge++) ee += uu(i[te + Ge]);
    ee /= Z;
    let ie = 0;
    const __w64 = new Float64Array(Z);
    for (let Ge = 0; Ge < Z; Ge++) {
      const Te = uu(i[te + Ge]) - ee;
      ((X[Ge] = Te), (ie += Te * Te), (__w64[Ge] = X[Ge] * Q[Ge]));
    }
    const de = Math.sqrt(ie / Z);
    ((x = Math.max(x, de)), (M += ie));
    const oe = !__coarseFiltered && J.hz > 0 && Z === d && te === K ? J : cx(X, t),
      ue = oe.hz > 0 ? oe : J,
      fe = new Float32Array(Z);
    for (let Ge = 0; Ge < Z; Ge++) fe[Ge] = __w64[Ge];
    const he = RNe(fe, t),
      re = CNe(ue.hz > 0 ? ue.hz : 0, he, t / Z),
      le = new Array(pCnt).fill(0),
      Ae = new Array(pCnt).fill(0),
      ce = X.slice();
    let ge = 0,
      Ce = 0;
    if (re > 0)
      for (let Ge = 1; Ge <= pCnt && Ge * re < t * 0.47; Ge++) {
        let Te = 0,
          rt = 0;
        const lt = (2 * Math.PI * re * Ge) / t,
          ut = Math.cos(lt),
          at = Math.sin(lt);
        let qe = 1,
          mt = 0;
        for (let Et = 0; Et < Z; Et++) {
          const Se = __w64[Et];
          ((Te += Se * mt), (rt += Se * qe));
          const be = qe * ut - mt * at;
          ((mt = mt * ut + qe * at), (qe = be));
        }
        const It = (2 * Math.hypot(Te, rt)) / Math.max(1e-12, ne),
          Ct = Math.atan2(rt, Te);
        (Ge === 1 && (Ce = Ct),
          (le[Ge - 1] = It),
          (Ae[Ge - 1] = Ct - Ge * Ce),
          (ge += 0.5 * It * It * Z));
        let St = Math.cos(Ct),
          At = Math.sin(Ct);
        for (let Et = 0; Et < Z; Et++) {
          ce[Et] -= It * At;
          const Se = St * ut - At * at;
          ((At = At * ut + St * at), (St = Se));
        }
      }
    const Re = ah(fe),
      se = ah(Float32Array.from(ce, (Ge, Te) => Ge * Q[Te])),
      xe = t / ((Re.length - 1) * 2);
    let Be = 0,
      Ie = 0;
    const Qe = Math.max(...le) * 0.08;
    for (let Ge = 1; Ge <= le.length; Ge++) {
      const Te = le[Ge - 1];
      if (!(Te > Qe)) continue;
      Be += Te * Te;
      const rt = Ge * re,
        lt = Math.round(rt / xe),
        ut = Math.max(2, Math.ceil(t / Z / xe));
      let at = Math.max(1, lt - ut);
      for (let St = at + 1; St <= Math.min(Re.length - 2, lt + ut); St++)
        Re[St] > Re[at] && (at = St);
      if (at < 1 || at >= Re.length - 1) continue;
      const qe = Math.log(Re[at - 1] + 1e-20),
        mt = Math.log(Re[at] + 1e-20),
        It = Math.log(Re[at + 1] + 1e-20),
        Ct = Hl((0.5 * (qe - It)) / (qe - 2 * mt + It || 1), -0.5, 0.5);
      Math.abs((at + Ct) * xe - rt) < Math.max(re * 0.025, (t / Z) * 0.15) && (Ie += Te * Te);
    }
    v += ie * (Be > 1e-12 ? Ie / Be : 0);
    const Ne = FNe(Re),
      Ue = Hl(1 - ge / Math.max(1e-12, ie), 0, 1),
      Ye = re > 0 ? Math.min(Ue, Hl((1 - ue.confidence) * 0.7 + Math.sqrt(Ne) * 0.7, 0, 1)) : 1;
    A += Ue * ie;
    const Ve = new Array(nCnt).fill(0);
    for (let Ge = 1; Ge < se.length; Ge++) {
      const Te = (Ge * t) / ((se.length - 1) * 2),
        rt = Math.max(
          0,
          Math.min(
            nCnt - 1,
            Math.floor((Math.log(Math.max(40, Te) / 40) / Math.log(t / 80)) * nCnt)
          )
        );
      Ve[rt] += se[Ge] * se[Ge];
    }
    if (re > 0 && ue.confidence >= 0.8 && Ye > 0.015)
      for (let Ge = 0; Ge < Z; Ge++) {
        const Te = ((((re * Ge) / t + Ce / (2 * Math.PI)) % 1) + 1) % 1,
          rt = Math.min(pBins - 1, Math.floor(Te * pBins)),
          lt = Q[Ge];
        ((w[rt] += ce[Ge] ** 2 * lt), (R[rt] += lt));
      }
    const tt = Math.sqrt(le.reduce((Ge, Te) => Ge + Te * Te, 0)) || 1,
      dt = le.map((Ge) => Ge / tt),
      gt = Math.sqrt(Ve.reduce((Ge, Te) => Ge + Te, 0)) || 1;
    (g.push({
      timeSec: (q - s.start) / t,
      f0Hz: re,
      pitchConfidence: ue.confidence,
      relativeLevel: de,
      harmonicAmplitudes: dt,
      harmonicPhases: Ae,
      aperiodicity: Ye,
      noiseBands: Ve.map((Ge) => Math.sqrt(Ge) / gt),
      formantEnvelope: ENe(dt, re, y, fCnt),
      residualSpectrum: kNe(se, t, rCnt),
      spectralPeaks: he
    }),
      H % 4 === 3 && (await yieldTask()));
  }
  for (const H of g) H.relativeLevel /= Math.max(1e-9, x);
  const k = g.filter((H) => H.f0Hz > 0 && H.pitchConfidence >= 0.72),
    I = k.length ? Math.exp(k.reduce((H, q) => H + Math.log(q.f0Hz), 0) / k.length) : 0,
    E = k.length ? k.reduce((H, q) => H + q.pitchConfidence, 0) / k.length : 0,
    F = A / Math.max(1e-12, M),
    L = Hl(1 - F, 0, 1),
    B = Hl((k.length / Math.max(1, g.length)) * 0.5 + E * 0.35 + L * 0.15, 0, 1),
    __entry = __F347OnsetEvidence(i, t, s.start, s.length),
    __attackSec = __entry.kind === "transient" ? __entry.endSec : 0,
    T = Math.min(g.length - 1, Math.max(0, Math.ceil(__attackSec / Math.max(1e-4, b / t)))),
    _ = g
      .map((H, q) => ({ frame: H, index: q }))
      .filter(({ frame: H, index: q }) => q >= T && H.f0Hz > 0 && H.relativeLevel >= 0.55),
    G = _[0]?.index ?? T,
    j = _[_.length - 1]?.index ?? g.length - 1,
    N = Array.from(w, (H, q) => Math.sqrt(H / Math.max(1e-12, R[q]))),
    W = Math.sqrt(N.reduce((H, q) => H + q * q, 0) / N.length) || 1,
    V = N.map((H) => Hl(H / W, 0.45, 1.8)),
    U = Math.sqrt(V.reduce((H, q) => H + q * q, 0) / V.length) || 1;
  for (let H = 0; H < V.length; H++) V[H] /= U;
  return {
    version: "donor-body-v3",
    eventStartSec: (s.start - n) / t,
    eventDurationSec: s.length / t,
    frameHopSec: b / t,
    referenceHz: I,
    attackEndSec: __attackSec,
    onsetEvidence: __entry,
    sustainStartSec: g[G]?.timeSec ?? 0,
    sustainEndSec: g[j]?.timeSec ?? s.length / t,
    voicedFrameRatio: k.length / g.length,
    detectedEventCount: s.count,
    sourceChannelIndex: a,
    sourceRms: c,
    unexplainedEnergyRatio: F,
    formantMinHz: Py,
    formantMaxHz: y,
    formantBandCount: fCnt,
    meanPitchConfidence: E,
    voiceIdentityConfidence: B,
    meanHarmonicAlignment: v / Math.max(1e-12, M),
    frames: g,
    analysisRevision: hi ? "donor-f347-observed-entry-hires" : "donor-f347-observed-entry",
    partialCapacity: pCnt,
    residualPulse: V,
    registerPolicy: "resonance",
    hiResDesktop: hi
  };
}
