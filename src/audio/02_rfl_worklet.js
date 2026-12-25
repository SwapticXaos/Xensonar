/**
 * Root-Follow Loop (RFL) Runtime Utilities, Node Janitor, Load Envelope & Worklet Bridge Shims
 *
 * Part of js-010-main-bundle. Organizes the non-UI runtime machinery around Root-Follow Loop:
 *   1. Lifecycle & Health Diagnostics (`Sp`, `UV`, `xbe`, `Mbe`, `Db`, `wbe`, `Rbe`, `Cbe`, `kbe`):
 *      Stop/invalidate runtime refs, report storage/IDB state, reset or reactivate from package data.
 *   2. Generation-Guarded Sample Preparation Cache (`Pbe`, `P3`, `KV`, `Ibe`, `Ebe`, `$V`):
 *      Concurrently decodes up to 4 `sample:*` presets per synth pattern and commits atomically.
 *   3. Audio-Time Node Janitor (`Fbe`, `T1`, `nL`, `Tbe`, `XV`, `Lbe`, `ZV`, `Bbe`, `Dbe`, `Nbe`, `eW`, `E3`):
 *      Tracks active scheduled sources/aux nodes and disconnects them once `ctx.currentTime >= deadline`,
 *      pausing janitor polling while the AudioContext is suspended/interrupted.
 *   4. Pressure-Adaptive Load Envelope & Late-Slice Resync (`_be`, `tW`, `nW`, `zbe`, `jbe`, `W2`):
 *      Smoothstep density shedding under CPU pressure (`[0.54..0.98]`) and catch-up storm protection.
 *   5. Granular Window & Bounded Buffer Shadow Transfer (`Gbe`, `F3`, `Wbe`, `qbe`, `Qbe`, `B3`, `rL`, `aW`, `oW`):
 *      Serializes bounded loop-window descriptors and checksummed channel windows.
 *   6. Retired Shadow Bridge Shims & Impulse-Raster Clock (`Sye`, `V2`, `Cye`, `Q3`, `U3`, `Eye`):
 *      Minimal shims for WAVE-1 retired shadow bridge plus active impulse-raster timing/elastic-rate math.
 */

/* ============================================================================
 * 1. RFL Lifecycle, Storage Inspection, and Health Diagnostics
 * ========================================================================== */

function Sp(refs) {
  __f49StopRFL(refs);
}

function UV(e) {
  e.tokenRef.current += 1;
  Sp(e);
  e.cacheRef.current.clear();
  P3.get(e.tokenRef)?.samples.invalidate();
}

/** Summarizes persisted Root-Follow UI and bank state in localStorage / IndexedDB. */
function xbe(e) {
  if (typeof window > "u") return "unavailable";
  let t = "UI empty";
  let n = "Bank empty";
  try {
    t = window.localStorage.getItem(e) ? "UI saved" : "UI empty";
  } catch {
    t = "UI unreadable";
  }
  try {
    n = __XMEM_MR03_ROOT_PILOT
      ? window.__XenRFLDirect01.status().state === "active"
        ? "Bank IDB active"
        : "Bank IDB not ready"
      : window.localStorage.getItem(HS)
        ? "Bank saved"
        : "Bank empty";
  } catch {
    n = "Bank unreadable";
  }
  return t + " · " + n;
}

function Mbe(e) {
  const t = JT();
  const n = t.latest;
  return {
    audioContextState: e.audioContextState,
    selectedLoopName: e.selectedRootFollowLoop?.name ?? null,
    selectedLoopId: e.selectedRootFollowLoop?.id ?? e.fallbackSelectedLoopId ?? null,
    rootFollowLoopActive: !!e.rootFollowLoopActive,
    rootFollowPreviewActive: !!e.rootFollowPreviewActive,
    rootFollowPlayfieldInside: !!e.rootFollowPlayfieldInside,
    effectivePlaybackGate: !!(e.rootFollowPreviewActive || e.rootFollowPlayfieldInside),
    selectedEntryExists: !!e.selectedRootFollowLoop,
    rootFollowEntries: e.rootFollowEntries,
    packagePreferredEntries: e.packagePreferredEntries,
    materialLoopEntries: e.materialLoopEntries,
    runtimeNodes: e.refs.activeNodesRef.current.size,
    synthVoices: e.refs.activeSynthVoicesRef.current.size,
    cacheSize: e.refs.cacheRef.current.size,
    timerActive: e.refs.timerRef.current !== null,
    gainConnected: e.refs.gainRef.current !== null,
    browserState: xbe(e.rootFollowUiStorageKey),
    lastPlaybackStage: n?.stage ?? null,
    lastStopReason: t.latestStopReason,
    latestColdStartRisk: t.latestColdStartRisk,
    latestColdStartLeadMs: n?.coldStartLeadMs ?? null,
  };
}

function Db(e) {
  const t = e.refs.trafficRef?.current;
  if (!t) return;
  ute(t, {
    activeRequested: e.activeRequested,
    gateOpen: e.gateOpen,
    selectedLoopId: e.selectedRootFollowLoop?.id ?? null,
    selectedLoopName: e.selectedRootFollowLoop?.name ?? null,
    sourceKind: e.selectedRootFollowLoopConfig?.sourceKind ?? null,
    renderMode: e.selectedRootFollowLoopConfig?.renderMode ?? null,
    granulationMode: e.granulationMode,
    volume: e.volume,
    currentRootHz: e.currentRootHz,
    timerActive: e.refs.timerRef.current !== null,
    gainConnected: e.refs.gainRef.current !== null,
    activeNodes: e.refs.activeNodesRef.current.size,
    activeSynthVoices: e.refs.activeSynthVoicesRef.current.size,
    cacheSize: e.refs.cacheRef.current.size,
    token: e.refs.tokenRef.current,
    lastStage: e.stage,
  });
}

function wbe(e) {
  UV(e.refs);
  ige();
  try {
    window.localStorage.removeItem(e.rootFollowUiStorageKey);
  } catch {}
  try {
    window.sessionStorage.removeItem(e.rootFollowUiStorageKey);
  } catch {}
  e.updateNParams({ rootFollowLoopActive: !1, rootFollowLoopId: "" });
  e.setStatus(
    "Root Follow browser state cleared: bank, selection, runtime, and cache are empty. Material Track/samples were not deleted."
  );
}

function Rbe(e) {
  const t = e.materialEntries.filter((a) => a.rootFollowPreferred);
  const n = t.length
    ? t
    : e.selectedLoopMaterial
      ? [e.selectedLoopMaterial]
      : e.materialEntries.filter((a) => a.role === "loop").slice(0, 1);

  if (!n.length) {
    e.setStatus("No loaded Material Track entries found from which Root Follow can be reactivated.");
    return;
  }

  n.forEach((a) => {
    ri("rootFollowBankMembership", { entryId: a.id, enabled: !0 });
  });
  const r = n[0];
  e.updateNParams({
    rootFollowLoopId: r.id,
    rootFollowLoopActive: !0,
    resonanceHotkeyMode: "root-follow",
  });
  e.setStatus(
    t.length
      ? `Root Follow reactivated from package data: ${n.length} marked entries; active is ${r.name}.`
      : `No Root Follow marker found in the package; as a fallback ${r.name} was assigned from Material Track to Root Follow.`
  );
}

function Cbe(e) {
  const t = e.materialEntries.filter((a) => a.rootFollowPreferred);
  const n = Mbe({
    audioContextState: e.audioContextState,
    selectedRootFollowLoop: e.selectedRootFollowLoop,
    fallbackSelectedLoopId: e.fallbackSelectedLoopId,
    rootFollowLoopActive: e.rootFollowLoopActive,
    rootFollowPreviewActive: e.rootFollowPreviewActive,
    rootFollowPlayfieldInside: e.rootFollowPlayfieldInside,
    rootFollowEntries: e.rootFollowEntries,
    packagePreferredEntries: t.length,
    materialLoopEntries: e.materialEntries.length,
    rootFollowUiStorageKey: e.rootFollowUiStorageKey,
    refs: e.refs,
  });
  const r = obe({
    materialEntries: e.materialEntries,
    selectedRootFollowLoop: e.selectedRootFollowLoop,
    fallbackSelectedLoopId: e.fallbackSelectedLoopId,
    rootFollowLoopActive: e.rootFollowLoopActive,
    packagePreferredEntries: t.length,
  });
  return {
    rootFollowHealth: n,
    activationReport: r,
    clearRootFollowBrowserState: () =>
      wbe({
        refs: e.refs,
        rootFollowUiStorageKey: e.rootFollowUiStorageKey,
        updateNParams: e.updateNParams,
        setStatus: e.setStatus,
      }),
    reactivateRootFollowFromLoadedPackage: () =>
      Rbe({
        materialEntries: e.materialEntries,
        selectedLoopMaterial: e.selectedLoopMaterial,
        updateNParams: e.updateNParams,
        setStatus: e.setStatus,
      }),
  };
}

function kbe({
  audioContextState: e,
  selectedRootFollowLoop: t,
  fallbackSelectedLoopId: n,
  rootFollowLoopActive: r,
  rootFollowPreviewActive: a,
  rootFollowPlayfieldInside: o,
  rootFollowEntries: i,
  materialEntries: s,
  selectedLoopMaterial: l,
  rootFollowUiStorageKey: c,
  rootFollowRuntimeRefs: d,
  materialLoopRuntimeRefs: p,
  updateNParams: f,
  setAudioPairTherapistStatus: b,
  resetResonanceTransientState: g,
  audioTrafficForensicsRef: y,
  ensureAudioReady: x,
  prewarmAudioRuntime: A,
}) {
  const M = () => {
    UV(d);
  };
  const v = () => {
    Yfe(p);
  };
  const w = () => {
    Xge({
      stopRootFollowRuntimeOnly: M,
      stopMaterialLoopRuntimeOnly: v,
      resetResonanceTransientState: g,
      trafficRef: y,
      updateNParams: f,
      setStatus: b,
      ensureAudioReady: x,
      prewarmAudioRuntime: A,
    });
  };
  const R = Cbe({
    audioContextState: e,
    selectedRootFollowLoop: t,
    fallbackSelectedLoopId: n,
    rootFollowLoopActive: r,
    rootFollowPreviewActive: a,
    rootFollowPlayfieldInside: o,
    rootFollowEntries: i,
    materialEntries: s,
    selectedLoopMaterial: l,
    rootFollowUiStorageKey: c,
    refs: d,
    updateNParams: f,
    setStatus: b,
  });
  return {
    stopRootFollowRuntimeOnly: M,
    stopMaterialLoopRuntimeOnly: v,
    resetAudioPairTherapistRuntime: w,
    rootFollowHealth: R.rootFollowHealth,
    workspacePackageActivationReport: R.activationReport,
    clearRootFollowBrowserState: R.clearRootFollowBrowserState,
    reactivateRootFollowFromLoadedPackage: R.reactivateRootFollowFromLoadedPackage,
  };
}

/* ============================================================================
 * 2. Generation-Guarded Sample Preparation Cache
 * ========================================================================== */

/**
 * Concurrency-bounded (<= 4 workers) async sample loader with generation fencing so
 * invalidated prepares never overwrite a newer cache state.
 */
function Pbe(e) {
  let t = 0;
  let n = new Map();
  return {
    get(r) {
      return n.get(r) ?? null;
    },
    invalidate() {
      t++;
      n.clear();
    },
    async prepare(r) {
      const a = ++t;
      const o = [
        ...new Set(
          r
            .filter((d) => !!d?.startsWith("sample:"))
            .map((d) => d.slice(7).trim())
            .filter(Boolean)
        ),
      ];
      const i = new Map();
      const s = [];
      let l = 0;
      await Promise.all(
        Array.from({ length: Math.min(4, o.length) }, async () => {
          while (l < o.length && a === t) {
            const d = o[l++];
            try {
              const p = await e(d);
              if (p) i.set(d, p);
              else s.push(d);
            } catch {
              s.push(d);
            }
          }
        })
      );
      const c = a === t;
      if (c) n = i;
      return { committed: c, missing: s, generation: a };
    },
  };
}

const P3 = new WeakMap();

function KV(e, t = e) {
  const n = "tokenRef" in t ? t.tokenRef : t;
  let r = P3.get(n);
  if (!r || r.ctx !== e) {
    r?.samples.invalidate();
    const a = Pbe(async (o) => {
      const i = await pg(o, e);
      return i ? { ...i, kind: "sample", sampleId: o } : null;
    });
    r = { ctx: e, samples: a };
    P3.set(n, r);
  }
  return r.samples;
}

function Ibe(e, t, n) {
  return KV(e, n).get(t);
}

async function Ebe(e, t, n) {
  const r = KV(e, n);
  const a = n && "tokenRef" in n ? n : null;
  const o = a?.tokenRef.current;
  const i = await r.prepare(t);
  if (i.committed && a?.tokenRef.current === o && a) {
    for (const s of new Set(t)) {
      if (!s?.startsWith("sample:")) continue;
      const l = r.get(s.slice(7).trim());
      if (l) rre(e, a, l.buffer);
    }
  }
  if (i.committed && i.missing.length) {
    console.warn("[root-follow] Samples unavailable; affected notes remain silent:", i.missing);
  }
  return i;
}

function $V(e, t, n) {
  const r = t.synthPattern;
  if (!r) return Promise.resolve({ committed: !0, missing: [], generation: 0 });
  const a = new Map(r.tracks.map((s) => [s.id, s]));
  const o = new Set(r.activeTrackIds);
  const i = r.notes
    .filter((s) => o.has(s.trackId) && a.get(s.trackId)?.enabled !== !1)
    .map((s) => s.instrumentPresetOverride ?? a.get(s.trackId)?.instrumentPreset ?? null);
  return Ebe(e, i, n);
}

/* ============================================================================
 * 3. Transport Anchor State & Audio-Time Node Janitor
 * ========================================================================== */

function Fbe() {
  return {
    transportAnchor: null,
    nextSliceStart: null,
    sessionAnchorHz: null,
    materialSmoothedRootHz: null,
    quantizedRootHz: null,
    quantizedRootAcceptSec: null,
    globalSlotCounter: 0,
  };
}

function T1(e) {
  e.transportAnchor = null;
  e.nextSliceStart = null;
  e.sessionAnchorHz = null;
  e.materialSmoothedRootHz = null;
  e.quantizedRootHz = null;
  e.quantizedRootAcceptSec = null;
  e.globalSlotCounter = 0;
}

function nL(e) {
  const { refs: t, node: n, fallbackCleanupRef: r } = e;
  t.activeNodesRef.current.delete(n);
  try {
    n.disconnect();
  } catch {}
  if (r && r.current !== null) {
    window.clearTimeout(r.current);
    r.current = null;
  }
}

function Tbe(e) {
  const { refs: t, node: n } = e;
  t.activeNodesRef.current.add(n);
  n.onended = () => {
    nL({ refs: t, node: n });
  };
}

function XV(e) {
  __f49RegisterRFLNode({
    refs: e.refs,
    node: e.node,
    cleanupDelayMs: Math.max(
      Number.isFinite(e.minCleanupDelayMs) ? e.minCleanupDelayMs : 250,
      Number.isFinite(e.cleanupDelayMs)
        ? e.cleanupDelayMs
        : Number.isFinite(e.defaultCleanupDelayMs)
          ? e.defaultCleanupDelayMs
          : 2000
    ),
  });
}

function Lbe(e) {
  __f49RegisterRFLNode(e);
}

const I3 = new WeakMap();

function __xenRFLJanitorCancel(janitor) {
  if (janitor.timer !== null) clearTimeout(janitor.timer);
  janitor.timer = null;
  if (janitor.waitingContexts) {
    for (const [ctx, wake] of janitor.waitingContexts) {
      ctx.removeEventListener("statechange", wake);
    }
    janitor.waitingContexts.clear();
  }
}

function JV(janitor, record) {
  __f49ReleaseJanitorRecord(janitor, record);
  if (janitor.records.size === 0) __xenRFLJanitorCancel(janitor);
}

/**
 * Schedules a 220 ms sweep timer to disconnect nodes past their audio-time deadline.
 * Automatically parks without polling if all tracked AudioContexts are suspended/interrupted.
 */
function ZV(janitor) {
  if (janitor.timer !== null || janitor.records.size === 0) return;
  let canAdvance = false;
  for (const record of janitor.records.values()) {
    const ctx = record.context ?? record.source.context;
    const paused = ctx.state === "suspended" || ctx.state === "interrupted";
    if (paused && typeof ctx.addEventListener === "function" && typeof ctx.removeEventListener === "function") {
      const waiters = janitor.waitingContexts ?? (janitor.waitingContexts = new Map());
      if (!waiters.has(ctx)) {
        const wake = () => {
          if (ctx.state === "suspended" || ctx.state === "interrupted") return;
          ctx.removeEventListener("statechange", wake);
          waiters.delete(ctx);
          ZV(janitor);
        };
        waiters.set(ctx, wake);
        ctx.addEventListener("statechange", wake);
      }
    } else {
      canAdvance = true;
      break;
    }
  }
  if (!canAdvance) return;
  janitor.timer = window.setTimeout(() => {
    janitor.timer = null;
    for (const record of janitor.records.values()) {
      const ctx = record.context ?? record.source.context;
      if (ctx.state === "closed" || ctx.currentTime >= record.deadlineAudioSec) {
        JV(janitor, record);
      }
    }
    if (janitor.records.size) ZV(janitor);
  }, 220);
}

function Bbe(e) {
  const { refs: t, source: n, auxiliaries: r, cleanupDelayMs: a } = e;
  const o = [n, ...r];
  for (const c of o) t.activeNodesRef.current.add(c);
  const i = t.activeNodesRef.current;
  let s = I3.get(i);
  if (!s) {
    s = { records: new Map(), timer: null };
    I3.set(i, s);
  }
  const l = {
    refs: t,
    owner: i,
    source: n,
    nodes: o,
    context: n.context,
    deadlineAudioSec: n.context.currentTime + Math.max(0, a) / 1000,
    cleaned: !1,
  };
  s.records.set(n, l);
  n.onended = () => JV(s, l);
  ZV(s);
}

function Dbe(e) {
  const { refs: t, node: n } = e;
  if (n instanceof AudioScheduledSourceNode) {
    Tbe({ refs: t, node: n });
    return;
  }
  if (n instanceof GainNode || n instanceof StereoPannerNode || n instanceof BiquadFilterNode) {
    XV({
      refs: t,
      node: n,
      cleanupDelayMs: e.cleanupDelayMs,
      defaultCleanupDelayMs: 2e3,
      minCleanupDelayMs: 250,
    });
    return;
  }
  t.activeNodesRef.current.add(n);
}

function Nbe(e) {
  const { refs: t, getCleanupDelayMs: n } = e;
  return (r) => {
    const a = n();
    if (r instanceof AudioScheduledSourceNode) {
      Lbe({ refs: t, node: r, cleanupDelayMs: a });
      return;
    }
    XV({ refs: t, node: r, cleanupDelayMs: a, defaultCleanupDelayMs: a, minCleanupDelayMs: 0 });
  };
}

function eW(e) {
  const { refs: t, getCleanupDelayMs: n } = e;
  return ({ source: r, auxiliaries: a, cleanupDelayMs: o }) => {
    Bbe({
      refs: t,
      source: r,
      auxiliaries: a,
      cleanupDelayMs: Number.isFinite(o ?? NaN) ? Number(o) : n(),
    });
  };
}

function E3(e) {
  return (t) => Dbe({ refs: e, ...t });
}

/* ============================================================================
 * 4. Pressure-Adaptive Load Shedding & Late-Slice Resynchronization
 *    TS-MOD-13 -> src/ts/runtime/rootFollowCrisisPolicy.ts
 * ========================================================================== */

const lu = __XenTs_rootFollowCrisisPolicy.clampCrisisNumber;
const Obe = __XenTs_rootFollowCrisisPolicy.crisisSmoothstep;
function _be(e) {
  return __XenTs_rootFollowCrisisPolicy.applyPressureBiasHysteresisHold(e);
}
function tW(e) {
  return __XenTs_rootFollowCrisisPolicy.buildRootFollowCrisisRenderEnvelope(e);
}
function nW(e) {
  return __XenTs_rootFollowCrisisPolicy.applyRootFollowCrisisDensityToGranularSettings(e, Jr);
}
function zbe(e) {
  return __XenTs_rootFollowCrisisPolicy.resolveRootFollowLateWindowStart(e, rs);
}
function jbe(e) {
  return __XenTs_rootFollowCrisisPolicy.limitRootFollowDirectEventsUnderCrisis(e);
}

/* ============================================================================
 * 5. Granular Window & Bounded Buffer Shadow Transfer Utilities
 *    TS-MOD-14 -> src/ts/runtime/rootFollowBufferPlan.ts
 * ========================================================================== */

const ei = __XenTs_rootFollowBufferPlan.clampBufferPlanNumber;
const T3 = __XenTs_rootFollowBufferPlan.clampBufferPlanNumber;
function Gbe(e) {
  return __XenTs_rootFollowBufferPlan.createRootFollowGranularWorkletRenderPlan(e);
}
function F3(e, t) {
  return __XenTs_rootFollowBufferPlan.appendRootFollowGranularWorkletWindow(e, t);
}
function Vbe(e) {
  return __XenTs_rootFollowBufferPlan.getRootFollowBufferIdentityId(e);
}
function Wbe(e) {
  return __XenTs_rootFollowBufferPlan.buildRootFollowBufferCacheKey(e);
}
function qbe(e) {
  return __XenTs_rootFollowBufferPlan.computePcmSliceStats(e);
}
function Qbe(e, t, n, r) {
  return __XenTs_rootFollowBufferPlan.copyAudioBufferChannelSlice(e, t, n, r);
}
function B3(e) {
  return __XenTs_rootFollowBufferPlan.buildRootFollowBufferShadowTransfer(e);
}
function rL(e) {
  return __XenTs_rootFollowBufferPlan.summarizeRootFollowBufferShadowTransfer(e);
}

function aW(e) {
  if (typeof Blob > "u" || typeof URL > "u" || typeof URL.createObjectURL !== "function") {
    return "blob-url-unavailable";
  }
  if (!("audioWorklet" in e) || !e.audioWorklet || typeof e.audioWorklet.addModule !== "function") {
    return "audio-worklet-unavailable";
  }
  if (typeof AudioWorkletNode > "u") return "audio-worklet-node-unavailable";
  return "supported";
}

function Ube(e) {
  const t = new Blob([e], { type: "application/javascript" });
  return URL.createObjectURL(t);
}

async function oW(e, t) {
  if (typeof __xenAddWorkletModule === "function") return __xenAddWorkletModule(e, t);
  const n = Ube(t);
  try {
    await e.audioWorklet.addModule(n);
  } finally {
    try {
      URL.revokeObjectURL(n);
    } catch {}
  }
}

/* ============================================================================
 * 6. WAVE-1 Retired Shadow Bridge Shims & Impulse-Raster Clock Resolver
 * ========================================================================== */

/* WAVE-1: retired dead XensonarRootFollowWorkletShadowBridge (~77 KB); active RFL runs
   via 01_resident_worklet.js and voiceEngineMode is permanently "legacy". Retain minimal
   no-op shims for unreachable legacy branches in 03_rfl_transport_legacy.js / 07_governor_and_drums.js. */
function dW(e) {
  return {
    status: e?.status ?? "unstarted",
    pilotHealth: "unknown",
    directAccepted: 0,
    granularAccepted: 0,
    granularBufferAvailable: !1,
    copiedByteLength: 0,
    workletNodeCreated: !1,
    workletNodeConnected: !1,
    processorReady: !1,
    processorAlive: !1,
    processLoopActive: !1,
    bridgeSessionId: 0,
    processorGeneration: 0,
    stableLaneBufferAcked: !1,
    stableLaneBufferRejectedReason: null,
    stableLanePlanAcked: !1,
    stableLanePlanRejectedReason: null,
    processorErrorCount: 0,
    processQuantumCount: 0,
    activeRenderQuantumCount: 0,
    renderedFrameCount: 0,
    directRenderedFrameCount: 0,
    granularRenderedFrameCount: 0,
    stableLaneRenderedFrameCount: 0,
    stableLaneRenderedFrameDelta: 0,
    stableLaneActiveRenderQuantumCount: 0,
    lastStableLaneFrameAdvanceAtMs: null,
    lastMessageAtMs: null,
    lastStableLaneAckAtMs: null,
    preservesMainThreadReferencePath: !0,
  };
}
function bye() {
  return null;
}
async function uye() {
  return dW(null);
}
function mye() {}
async function pye() {
  return {
    status: "unstarted",
    handledEventIds: new Set(),
    postedEventCount: 0,
    fallbackReason: "retired-shadow-bridge",
  };
}
function G3() {}
function hye() {}
function H3() {}
function W3() {}

const yye = 0.025;

function H2(e, t) {
  return Math.max(yye, Number.isFinite(e) ? e : t);
}

function q3(e, t) {
  return Number.isFinite(e) ? e : t;
}

/**
 * Resolves the active material cycle duration and transport anchor when Impulse Raster
 * gating (`mute-pattern` vs. `fragment-compressed`) is enabled.
 */
function Sye(e) {
  const t = H2(e.baseDesiredLoopDur, 0.25);
  const n = Number.isFinite(e.transportAnchor) ? e.transportAnchor : 0;
  const r = e.impulseRasterWindow && !e.impulseRasterWindow.bypass ? e.impulseRasterWindow : null;

  if (!r) {
    return {
      impulseRasterWindow: null,
      desiredLoopDur: t,
      materialTransportAnchor: n,
      materialRenderHorizonEnd: Number.POSITIVE_INFINITY,
      impulseRasterSpeedFactor: 1,
      clockInterpretation: "normal-material-cycle",
    };
  }

  if (r.clockMode === "mute-pattern") {
    const o = H2(r.rootFollowWindowDurationSec, t);
    return {
      impulseRasterWindow: r,
      desiredLoopDur: o,
      materialTransportAnchor: Number.isFinite(r.rootFollowWindowStartSec) ? r.rootFollowWindowStartSec : n,
      materialRenderHorizonEnd: q3(r.slotEndSec, n + o),
      impulseRasterSpeedFactor: t / Math.max(0.001, o),
      clockInterpretation: "whole-root-follow-window-muted-by-segments",
    };
  }

  const a = H2(Math.min(t, r.slotDurationSec), t);
  return {
    impulseRasterWindow: r,
    desiredLoopDur: a,
    materialTransportAnchor: Number.isFinite(r.slotStartSec) ? r.slotStartSec : n,
    materialRenderHorizonEnd: q3(r.slotEndSec, n + a),
    impulseRasterSpeedFactor: t / Math.max(0.001, a),
    clockInterpretation: "fragment-compressed-into-active-segment",
  };
}

const Aye = 8192;
const xye = 8;
const Mye = 450;

function wye(e) {
  return e === "worklet-granular-primary-candidate" || e === "worklet-granular-pilot"
    ? "shadow-plan"
    : (e ?? "legacy");
}

function hW(e) {
  const t = e ?? "legacy";
  return (
    t !== "worklet-granular-shadow" &&
    t !== "worklet-buffer-shadow" &&
    t !== "worklet-granular-pilot" &&
    t !== "worklet-stable-lane-pilot" &&
    t !== "worklet-stable-lane-primary-audition" &&
    t !== "worklet-granular-primary-candidate"
  );
}

function Rye(e) {
  return (
    e === "worklet-stable-lane-pilot" ||
    e === "worklet-stable-lane-primary-audition" ||
    e === "worklet-granular-primary-candidate"
  );
}

/** Computes the next tempo-warped playback offset and elastic pitch-follow playback rate. */
function V2(e) {
  const t = QV({
    previousHz: e.previousSmoothedRootHz,
    rawHz: e.rawLiveTargetHz,
    stepSec: e.stepSec,
  });
  const n = Number.isFinite(e.sessionAnchorHz ?? NaN)
    ? Math.max(1, Number(e.sessionAnchorHz))
    : Math.max(1, t);
  const r = UF({ targetHz: t, anchorHz: n });
  const a = e.ctx.currentTime + Math.max(0.012, Math.min(0.08, e.stepSec));
  const o = w3(__XenLiveTempo.warpElapsed(a, e.transportAnchor, e.liveTempoBpm), e.desiredLoopDur);
  const i = Me(o / Math.max(0.001, e.desiredLoopDur), 0, 1);
  const s = e.loopStart + e.sourceDuration * i;

  return {
    plan: {
      entryId: e.entryId,
      planSequence: e.planSequence,
      loopStartSec: e.loopStart,
      loopEndSec: e.loopEnd,
      sourceOffsetSec: Math.max(e.loopStart, Math.min(e.loopEnd - 0.02, s)),
      playbackRate: r.elasticRate,
      targetHz: t,
      anchorHz: n,
      gain: e.gainBase * Math.max(0.35, Math.min(1, e.densityScale)),
      densityScale: e.densityScale,
      stableLaneBlend: e.stableLaneBlend,
      legacyBlend: e.legacyBlend,
    },
    sessionAnchorHz: n,
    materialSmoothedRootHz: t,
  };
}

function Cye(e) {
  const t =
    typeof performance < "u" && typeof performance.now === "function"
      ? performance.now()
      : Date.now();
  const n = typeof e.lastMessageAtMs === "number" && t - e.lastMessageAtMs <= 900;
  const r = typeof e.lastStableLaneAckAtMs === "number" && t - e.lastStableLaneAckAtMs <= 2200;

  let a = null;
  if (e.processorErrorCount > 0) a = "processor-error";
  else if (!e.processLoopActive) a = "process-loop-inactive";
  else if (!n) a = "throughput-stale";
  else if (!e.stableLaneBufferAcked) a = "buffer-ack-missing";
  else if (!e.stableLanePlanAcked) a = "plan-ack-missing";
  else if (!r) a = "plan-ack-stale";
  else if (e.stableLaneRenderedFrameCount <= 0) a = "rendered-frames-missing";

  const o = a === null;
  if (!o) {
    return {
      legacyBlend: 1,
      stableLaneBlend: 0.42,
      stableLaneProven: o,
      stableLaneReliefReady: !1,
      stableLaneWarmupReason: null,
      fallbackReason: a,
    };
  }
  if (e.primaryAudition) {
    return {
      legacyBlend: 0,
      stableLaneBlend: 0.86,
      stableLaneProven: o,
      stableLaneReliefReady: !0,
      stableLaneWarmupReason: null,
      fallbackReason: null,
    };
  }

  const i =
    typeof e.lastStableLaneFrameAdvanceAtMs === "number" &&
    t - e.lastStableLaneFrameAdvanceAtMs <= Mye;
  let s = null;
  if (e.stableLaneRenderedFrameCount < Aye) s = "stable-lane-rendered-frames-warmup";
  else if (e.stableLaneActiveRenderQuantumCount < xye) s = "stable-lane-active-quanta-warmup";
  else if (e.stableLaneRenderedFrameDelta <= 0 || !i) s = "stable-lane-frame-advance-window-stale";

  const l = s === null;
  return l
    ? {
        legacyBlend: 0,
        stableLaneBlend: 0.72,
        stableLaneProven: o,
        stableLaneReliefReady: l,
        stableLaneWarmupReason: null,
        fallbackReason: null,
      }
    : {
        legacyBlend: 0.68,
        stableLaneBlend: 0.56,
        stableLaneProven: o,
        stableLaneReliefReady: !1,
        stableLaneWarmupReason: s,
        fallbackReason: null,
      };
}

function Q3(e) {
  return e.stableLaneEnabled && e.stableLaneReliefReady && !e.primaryCandidateCanMuteLegacy;
}

const Pye = dW(null);
const Iye = Object.freeze({
  legacyBlend: 1,
  stableLaneBlend: 0,
  stableLaneProven: !1,
  stableLaneReliefReady: !1,
  stableLaneWarmupReason: null,
  fallbackReason: null,
});

function U3(e) {
  Fn(e.refs.trafficRef?.current, {
    subsystem: "root-follow",
    kind: "worklet-stable-lane-relieves-legacy-slice",
    audioNowSec: e.ctx.currentTime,
    detail: {
      mode: e.mode,
      reason: e.reason,
      targetHz: e.targetHz,
      anchorHz: e.anchorHz,
      playbackRate: e.playbackRate,
      windowStart: e.windowStart,
      windowDur: e.windowDur,
      stableLaneBlend: e.stableLaneBlend,
      legacyBlend: e.legacyBlend,
      stableLaneReliefReady: e.stableLaneReliefReady,
      legacyReliefGate: "stable-lane-sustained-relief",
      stableLaneRenderedFrameCount: e.stableLaneRenderedFrameCount,
      stableLaneRenderedFrameDelta: e.stableLaneRenderedFrameDelta,
      stableLaneActiveRenderQuantumCount: e.stableLaneActiveRenderQuantumCount,
      activeRenderQuantumCount: e.activeRenderQuantumCount,
      lastStableLaneFrameAdvanceAtMs: e.lastStableLaneFrameAdvanceAtMs,
      expectedEffect: "less-main-thread-root-material-slice-spawning-after-sustained-worklet-proof",
    },
  });
}

function W2(e) {
  const t = zbe({
    nextSliceStart: e.nextSliceStart,
    currentTime: e.ctx.currentTime,
    transportAnchor: e.transportAnchor,
    stepSec: e.sliceStepSec,
    minimumLeadInSec: e.minimumLeadInSec,
    envelope: e.envelope,
  });
  if (t.action !== "on-time") {
    Fn(e.refs.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "late-slice-resync",
      audioNowSec: e.ctx.currentTime,
      detail: {
        mode: e.mode,
        action: t.action,
        stale: t.stale,
        lateByMs: t.lateByMs,
        previousNextSliceStart: e.nextSliceStart,
        resyncedNextSliceStart: t.nextSliceStart,
        staleWindowMs: e.envelope.staleWindowMs,
        lateGrainStrategy: e.envelope.lateGrainStrategy,
        densityScale: e.envelope.densityScale,
      },
    });
    fr("root-follow-late-slice-resync");
  }
  return t.nextSliceStart;
}

function Eye(e) {
  const t = e.refs.cacheRef.current.get(e.entry.id);
  if (!t) return !1;
  const n = __f442RFLBaseSettings(
    e.refs,
    e.dynamicRefs.granularSettingsRef.current,
    e.dynamicRefs.granulationModeRef.current
  );
  const r =
    !qV() &&
    (n.qualityMode === "base" || n.qualityMode === "fragment") &&
    !e.impulseRasterActive &&
    hW(e.rootFollowPolicy?.voiceEngineMode);
  return Bne({
    ctx: e.ctx,
    refs: e.refs,
    buffer: t,
    entryId: e.entry.id,
    eligible: r,
    mode: n.qualityMode,
  });
}