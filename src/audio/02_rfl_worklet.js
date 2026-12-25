/**
 * Root-Follow Loop (RFL): what surrounds the playback.
 *   1. stop, 2. samples of synth loops, loaded before they are needed, 3. transport anchor and release of finished audio nodes,
 *   4. load limits and the start of the resident worklet.
 */

/* ============================================================================
 * 1. Stop
 * ========================================================================== */

function Sp(refs) {
  __f49StopRFL(refs);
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
 * 4. Load, loop windows and the resident worklet
 *    TS-MOD-13 -> src/ts/runtime/rootFollowCrisisPolicy.ts, TS-MOD-35 -> src/ts/runtime/rootFollowMaterial.ts
 * ========================================================================== */

const {
  holdPressure,
  densityUnderLoad,
  thinGranularSettings,
  thinDirectEvents,
  holdRootUnderPressure
} = __XenTs_rootFollowCrisisPolicy;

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

/** Lets the resident worklet decode the loop before the first window is due. */
function Eye(e) {
  const t = e.refs.cacheRef.current.get(e.entry.id);
  if (!t) return !1;
  const n = __f442RFLBaseSettings(
    e.refs,
    e.dynamicRefs.granularSettingsRef.current,
    e.dynamicRefs.granulationModeRef.current
  );
  const r = (n.qualityMode === "base" || n.qualityMode === "fragment") && !e.impulseRasterActive;
  return Bne({
    ctx: e.ctx,
    refs: e.refs,
    buffer: t,
    entryId: e.entry.id,
    eligible: r,
    mode: n.qualityMode,
  });
}