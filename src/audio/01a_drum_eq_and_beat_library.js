/* TS-MOD-40: Drum Lane EQ normalization & RBJ coefficients delegated to src/ts/runtime/drumEqAndBeatLibrary.ts */
const __f52EQNeutralCurve = __XenTs_drumEqAndBeatLibrary.DRUM_EQ_NEUTRAL_CURVE;
function __f52EQNormalize(/** @type {unknown} */ value) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumLaneEq(value);
}
function __f52EQActive(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqV1 | import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqV2 | import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqConfig | undefined} */ value) {
  return __XenTs_drumEqAndBeatLibrary.isDrumLaneEqActive(value);
}
function __f52EQRead(lane) {
  const m = __mlSharedDrumMachine,
    s = m.snapshot,
    e = m.liveEdit;
  if (__f52SampleLanes.includes(lane)) {
    const grid = __f52EnsureDrumGrid(e?.grid || __mlGridFromSelection(s));
    return __f52EQNormalize(grid.sampleSlots[lane]?.eq);
  }
  const settings = e?.laneSettings || s?.exported?.laneSettings || s?.laneSettings || {};
  return __f52EQNormalize(settings[lane]?.eq);
}
function __f52EQSet(lane, change) {
  if (!Object.hasOwn(__f52DrumLaneNames, lane)) return;
  const m = __mlSharedDrumMachine,
    s = m.snapshot,
    edit = m.liveEdit;
  const before = __f52EQRead(lane),
    next = __f52EQNormalize({ ...before, ...change });
  if (JSON.stringify(before) === JSON.stringify(next)) return;
  if (!__f52SampleLanes.includes(lane)) __XenDrumSessionWorkspace.rememberEQ(lane, next);
  if (__f52SampleLanes.includes(lane)) {
    const grid = __f52EnsureDrumGrid(edit?.grid || __mlGridFromSelection(s));
    grid.sampleSlots[lane] = { ...grid.sampleSlots[lane], eq: next };
    __f52CommitSharedDrumGrid(grid);
  } else {
    const settings = {
      ...(edit?.laneSettings || s?.exported?.laneSettings || s?.laneSettings || {})
    };
    settings[lane] = { ...Z0[lane], ...settings[lane], eq: next };
    const grid = __f52EnsureDrumGrid(edit?.grid || __mlGridFromSelection(s));
    grid.useCustom = true;
    m.setLiveEdit({
      grid,
      kit: edit?.kit || s?.kit || "standard",
      laneKitOverrides:
        edit?.laneKitOverrides || s?.exported?.laneKitOverrides || s?.laneKitOverrides || {},
      laneSettings: settings
    });
  }
  // Original coalesced preview controller. No eager PCM render per pointer sample.
  __xenDrumVolumeCommit.touch();
}
/* Original right-side EQ planner, not a parallel filter design. One source
 * curve, no per-lane B curve, and never an EQ device/Worker per lane. A plan is
 * memoized by normalized lane-config identity and sample rate. */
const __f52EQStaticPlans = new WeakMap();
function __f52EQStaticPlan(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqV2} */ rawEq, /** @type {number} */ rate) {
  const eq = __f52EQNormalize(rawEq);
  if (eq.schema !== "drum-lane-eq-v2") return null;
  let rates = __f52EQStaticPlans.get(eq);
  if (!rates) {
    rates = new Map();
    __f52EQStaticPlans.set(eq, rates);
  }
  const sampleRate = __XenTs_drumEqFilterAndBeatMath.clampDrumEqSampleRate(rate);
  if (rates.has(sampleRate)) return rates.get(sampleRate);
  const cfg = __XenEQ.clean(__XenTs_drumEqFilterAndBeatMath.buildStaticDrumEqCleanerConfig(eq));
  const plan = __XenEQ.peekPlan(cfg, sampleRate, "drum-lane-static-preview");
  const result = { cfg, plan, filters: plan.filters.slice(0, eq.bands) };
  rates.set(sampleRate, result);
  return result;
}
function __f52EQStaticFilters(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqV2} */ eq, /** @type {number} */ rate) {
  const info = __f52EQStaticPlan(eq, rate);
  return info && __f52EQActive(eq) ? info.filters : [];
}
/* Live / OfflineAudioContext Biquad bus uses the SAME filter frequencies,
 * gains and Q as the canonical raster planner. No preview-only EQ. When band
 * count changes, the previous bus is retired outside the audio render thread. */
const __f52DrumEQContexts = new WeakMap();
function __f52DrumEQBus(/** @type {BaseAudioContext} */ ctx, /** @type {import('../ts/live/drumBodies').DrumBus} */ master, /** @type {string} */ lane, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqV1 | import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqV2 | undefined} */ rawEq, at = 0) {
  const eq = __f52EQNormalize(rawEq);
  if (!__f52EQActive(eq)) return master;
  if (!ctx || typeof ctx.createBiquadFilter !== "function")
    throw Error("Drum lane EQ requires native BiquadFilter");
  let buses = __f52DrumEQContexts.get(ctx);
  if (!buses) {
    buses = new WeakMap();
    __f52DrumEQContexts.set(ctx, buses);
  }
  let lanes = buses.get(master);
  if (!lanes) {
    lanes = new Map();
    buses.set(master, lanes);
  }
  let bus = lanes.get(lane);
  const sampleRate = ctx.sampleRate || 48000;
  const { topology, filters } = __XenTs_drumEqFilterAndBeatMath.buildDrumEqBusFilterChain(
    eq,
    eq.schema === "drum-lane-eq-v2" ? __f52EQStaticFilters(eq, sampleRate) : []
  );
  if (!bus || bus.topology !== topology) {
    const nodes = filters.map((f) => {
      const node = ctx.createBiquadFilter();
      node.type = f.type;
      return node;
    });
    nodes.forEach((node, index) => node.connect(nodes[index + 1] || master));
    const old = bus;
    bus = { topology, nodes, retiring: old?.retiring || [] };
    lanes.set(lane, bus);
    if (old) {
      bus.retiring.push(old.nodes);
      // Preserve existing voices while their outgoing PCM completes. Bound
      // obsolete paths independently of the current filter chain.
      if (bus.retiring.length > 2) {
        for (const node of bus.retiring.shift())
          try {
            node.disconnect();
          } catch {}
      }
      setTimeout(() => {
        const index = bus.retiring.indexOf(old.nodes);
        if (index >= 0) bus.retiring.splice(index, 1);
        for (const node of old.nodes)
          try {
            node.disconnect();
          } catch {}
      }, 30000);
    }
  }
  const time = Math.max(ctx.currentTime || 0, Number.isFinite(at) ? at : 0);
  filters.forEach((f, index) => {
    const node = bus.nodes[index];
    const target = __XenTs_drumEqFilterAndBeatMath.clampDrumEqFilterTarget(f, sampleRate);
    node.frequency.setValueAtTime(target.hz, time);
    if (target.q !== null) node.Q.setValueAtTime(target.q, time);
    node.gain.setValueAtTime(target.gain, time);
  });
  return bus.nodes[0] || master;
}
/* Original RBJ coefficient family extended only to accept the existing
 * canonical plan's peaking Q. With Q=1 the v1 coefficients are unchanged. */
function __f52EQCoefficients(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').RbjEqFilterKind} */ type, /** @type {number} */ freq, /** @type {number} */ db, /** @type {number} */ rate, q = 1) {
  return __XenTs_drumEqAndBeatLibrary.computeRbjEqCoefficients(type, freq, db, rate, q);
}
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
function* __f52DrumBiquadKernel(/** @type {Float32Array[]} */ channels, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').BiquadCoefficients[]} */ banks) {
  for (const samples of channels) {
    for (const [b0, b1, b2, a1, a2] of banks) {
      let z1 = 0,
        z2 = 0;
      for (let pass = 0; pass < 2; pass++) {
        for (let start = 0; start < samples.length; start += 4096) {
          const end = Math.min(samples.length, start + 4096);
          for (let i = start; i < end; i++) {
            const x = samples[i],
              y = b0 * x + z1;
            z1 = b1 * x - a1 * y + z2;
            z2 = b2 * x - a2 * y;
            if (pass === 1) samples[i] = Number.isFinite(y) ? y : 0;
          }
          yield;
        }
      }
    }
  }
  return channels;
}
function __f52DrumEQCoefficientsFor(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqConfig} */ rawEq, /** @type {number} */ rate) {
  return __XenTs_drumEqAndBeatLibrary.computeDrumLaneEqCoefficients(
    rawEq,
    rate,
    __f52EQStaticFilters
  );
}
function __f52FilterRawLanePCM(/** @type {Float32Array[]} */ channels, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneEqConfig} */ rawEq, /** @type {number} */ rate) {
  const banks = __f52DrumEQCoefficientsFor(rawEq, rate);
  const job = __f52DrumBiquadKernel(channels, banks);
  for (let current = job.next(); !current.done; current = job.next()) {}
  return channels;
}
/* DRUM-LANE-EQ-03 Budget gate: the new STATIC multi-band Raw PCM is filtered
 * on a separate worker, never inside the immediate drum-stem scheduling turn.
 * A single Worker per offline render, 3ms CPU slices with cooperative rests;
 * if Blob Workers are unavailable, same kernel yields on the main thread.
 * A v1 EQ is intentionally never sent through this new path. */
function __f52DrumEQAbort() {
  return new DOMException("Drum EQ render superseded", "AbortError");
}
async function __f52DrumEQFallback(tasks, /** @type {AbortSignal | undefined} */ signal) {
  for (const task of tasks) {
    const run = __f52DrumBiquadKernel(task.channels, task.banks);
    let state = run.next();
    while (!state.done) {
      if (signal?.aborted) throw __f52DrumEQAbort();
      await new Promise((resolve) => setTimeout(resolve, 0));
      state = run.next();
    }
  }
  return tasks;
}
async function __f52DrumEQWorker(tasks, /** @type {AbortSignal | undefined} */ signal) {
  if (
    typeof Worker !== "function" ||
    typeof Blob !== "function" ||
    typeof URL?.createObjectURL !== "function"
  )
    throw Error("Static Drum EQ Worker unavailable");
  const workerCode = /* @xen-minify-worklet */ `'use strict';\nconst __f52DrumBiquadKernel=${__f52DrumBiquadKernel.toString()};
self.onmessage=async event=>{
 try{
  const tasks=event.data.tasks;
  let start=performance.now();
  for(const task of tasks){
   const job=__f52DrumBiquadKernel(task.channels,task.banks);let step=job.next();
   while(!step.done){
    if(performance.now()-start>3){await new Promise(resolve=>setTimeout(resolve,6));start=performance.now()}
    step=job.next();
   }
  }
  self.postMessage({ok:true,tasks},tasks.flatMap(t=>t.channels.map(c=>c.buffer)));
 }catch(error){self.postMessage({ok:false,error:String(error?.message||error)})}
};`;
  const spawned = globalThis.__XenWorker.spawn(workerCode);
  const worker = spawned.worker;
  try {
    return await new Promise((resolve, reject) => {
      let done = false;
      const complete = (/** @type {DOMException | Error | null} */ error, result) => {
        if (done) return;
        done = true;
        signal?.removeEventListener?.("abort", onAbort);
        if (error) reject(error);
        else resolve(result);
      };
      const onAbort = () => complete(__f52DrumEQAbort());
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener?.("abort", onAbort, { once: true });
      worker.onerror = (/** @type {Xen.FieldInput} */ event) => {
        event.preventDefault();
        complete(Error("Static Drum EQ Worker crashed"));
      };
      worker.onmessage = (event) => {
        if (event.data?.ok) complete(null, event.data.tasks);
        else complete(Error(event.data?.error || "Static Drum EQ Worker failed"));
      };
      // Transfer COPIES, never the only unfiltered source. Failures can recover.
      const copies = tasks.map((t) => ({
        lane: t.lane,
        banks: t.banks,
        channels: t.channels.map((c) => new Float32Array(c))
      }));
      worker.postMessage(
        { tasks: copies },
        copies.flatMap((t) => t.channels.map((c) => c.buffer))
      );
    });
  } finally {
    spawned.dispose();
  }
}
let __f52StaticDrumEQTail = Promise.resolve();
async function __f52FinishStaticDrumEQ(/** @type {AudioBuffer} */ buffer, /** @type {import('../ts/melodic/melodicRender').PendingLaneEq[]} */ tasks, /** @type {AbortSignal | undefined} */ signal) {
  // One non-realtime EQ render at a time across preview/export/recording.
  // This prevents competing PCM-filter workers from saturating the CPU.
  const previous = __f52StaticDrumEQTail;
  let release = /** @type {(value?: any) => void} */ (() => {});
  __f52StaticDrumEQTail = new Promise((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    if (!tasks.length) return buffer;
    if (signal?.aborted) throw __f52DrumEQAbort();
    const all = [];
    for (const task of tasks) {
      if (signal?.aborted) throw __f52DrumEQAbort();
      all.push({
        lane: task.lane,
        channels: task.channels,
        banks: __f52DrumEQCoefficientsFor(task.eq, buffer.sampleRate)
      });
      // One band plan per task, yield before calculating the next lane's plan.
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    let filtered;
    try {
      filtered = await __f52DrumEQWorker(all, signal);
    } catch (error) {
      if (signal?.aborted || error?.name === "AbortError") throw error;
      console.warn("[xensonar][drum-static-eq] Worker fallback:", error?.message || error);
      filtered = await __f52DrumEQFallback(all, signal);
    }
    const output = [
      buffer.getChannelData(0),
      buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1))
    ];
    for (const task of filtered) {
      if (signal?.aborted) throw __f52DrumEQAbort();
      for (let channel = 0; channel < 2; channel++) {
        const src = task.channels[channel],
          dst = output[channel];
        if (src.length > dst.length) throw Error("Static Drum EQ stem exceeds destination");
        for (let start = 0; start < src.length; start += 8192) {
          for (let i = start, end = Math.min(src.length, start + 8192); i < end; i++)
            dst[i] += src[i];
          if (start + 8192 < src.length) await new Promise((resolve) => setTimeout(resolve, 0));
        }
      }
    }
    return buffer;
  } finally {
    release();
  }
}

/* TS-MOD-40: Drum lane settings, segment markers, beat style & step programs delegated to src/ts/runtime/drumEqAndBeatLibrary.ts */
const Z0 = __XenTs_drumEqAndBeatLibrary.DEFAULT_DRUM_LANE_SETTINGS,
  VH = __XenTs_drumEqAndBeatLibrary.DRUM_LANE_IDS;
function tm(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSettingsMap | Readonly<Record<string, Readonly<import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSetting>>>} */ e) {
  return __XenTs_drumEqAndBeatLibrary.cloneDrumLaneSettings(e);
}
function yg(e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumLaneSettings(e);
}
function OT(e) {
  return __XenTs_drumEqAndBeatLibrary.resolveDrumLaneSetting(e);
}
const $he = __XenTs_drumEqAndBeatLibrary.MIN_SEGMENTS_PER_BAR,
  Xhe = __XenTs_drumEqAndBeatLibrary.MAX_SEGMENTS_PER_BAR;
function No(/** @type {number} */ e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeSegmentsPerBar(e);
}
function Yhe(e) {
  return __XenTs_drumEqAndBeatLibrary.computeMinSegmentGap(e);
}
function _S(/** @type {number} */ e) {
  return __XenTs_drumEqAndBeatLibrary.createDefaultSegmentMarkers(e);
}
function sl(/** @type {number[]} */ e, /** @type {number} */ t) {
  return __XenTs_drumEqAndBeatLibrary.normalizeSegmentMarkers(e, t);
}
function _T(/** @type {number} */ e, /** @type {number[]} */ t) {
  return __XenTs_drumEqAndBeatLibrary.buildSegmentBoundaries(e, t);
}
function WA(/** @type {number} */ e, /** @type {number} */ t) {
  return __XenTs_drumEqAndBeatLibrary.mapStep16ToSegmentIndex(e, t);
}
/** @param {"start" | "end" | "center"} [a] */
function Td(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number[]} */ r, a = "center") {
  return __XenTs_drumEqAndBeatLibrary.computeStepTimelineRatio(e, t, n, r, a);
}
/* xen-lazy:canonical */
function __xenBeatDrumStyleSafe(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle | undefined | null} */ value) {
  return __XenTs_drumEqAndBeatLibrary.sanitizeBeatDrumStyle(value, Q9({}));
}
const zT = __XenTs_drumEqAndBeatLibrary.CANONICAL_DRUM_LANES;
function Zhe(e, t) {
  return __XenTs_drumEqAndBeatLibrary.normalizeStepLayer(e, t);
}
function PI(e) {
  return __XenTs_drumEqAndBeatLibrary.createDefaultStepProgram(e);
}
function WH(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumStepProgram | null | undefined} */ e, /** @type {string} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  return __XenTs_drumEqAndBeatLibrary.normalizeStepProgram(e, t, n, r);
}
function Sg(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumStepProgramsMap} */ e, t = {}) {
  return __XenTs_drumEqAndBeatLibrary.normalizeStepProgramsMap(e, t);
}
function efe(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumStepProgramsMap} */ e) {
  return __XenTs_drumEqAndBeatLibrary.cloneStepProgramsMap(e);
}
function tfe(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumStepProgramsMap} */ e, t) {
  return __XenTs_drumEqAndBeatLibrary.sliceStepProgramsMap(e, t);
}
function jT(e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumPatternState(e, bc);
}
function nfe(e, t, n) {
  return __XenTs_drumEqAndBeatLibrary.resolveStepProgram(e, t, n);
}
function GT(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumPatternState} */ e, t) {
  return __XenTs_drumEqAndBeatLibrary.forEachActiveDrumStep(e, t);
}
const II = {
  registered: "xensonar:drum-config-registered",
  updated: "xensonar:drum-config-updated",
  deleted: "xensonar:drum-config-deleted"
};
function HT(/** @type {string} */ e, t) {
  return typeof window > "u" || typeof window.dispatchEvent != "function"
    ? !1
    : (window.dispatchEvent(new CustomEvent(II[e], { detail: t })), !0);
}
function o3(/** @type {string} */ e, t) {
  if (typeof window > "u") return () => {};
  const n = (r) => {
    const a = r;
    t(a.detail, a);
  };
  return (window.addEventListener(II[e], n), () => window.removeEventListener(II[e], n));
}
const afe = "xensonar-drum-config-library",
  ofe = "drumConfigs",
  ife = 64,
  jw = { dbName: afe, storeName: ofe, openErrorMessage: "Failed to open IndexedDB" };
/** @type {import('../ts/live/materialLibrary').LibrarySnapshot<import('../ts/live/materialLibrary').BeatEntry>} */
/** @type {{ entries: any[] }} */
let lc = { entries: [] };
const EI = new Set();
let i3 = !1;
const zS = new Set();
function sfe() {
  EI.forEach((e) => e());
}
function qH() {
  return typeof crypto < "u" && typeof crypto.randomUUID == "function"
    ? crypto.randomUUID()
    : `drumcfg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function VT(e) {
  return __XenTs_drumEqAndBeatLibrary.cloneLaneStepsMap(e);
}
function nm(e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumConfigRecord(e, {
    normalizeDrumKit: fg,
    normalizeLaneKitOverrides: bc,
    normalizeSampleSlots: __f52NormalizeSampleSlots,
    baseStyleDefaults: () => Q9({})
  });
}
function QH(e) {
  return __XenTs_drumEqAndBeatLibrary.sortAndCapDrumConfigs(e, ife);
}
function jS(e) {
  ((lc = { entries: QH(e) }), sfe());
}
async function lfe() {
  if (typeof indexedDB > "u") return;
  const t = (await em(jw, "Failed to load drum configs")).filter((r) => !zS.has(r.id)).map(nm),
    n = new Map();
  for (const r of t) n.set(r.id, r);
  for (const r of lc.entries) n.set(r.id, r);
  jS([...n.values()]);
}
function ch() {
  i3 ||
    ((i3 = !0),
    lfe().catch((e) => {
      console.warn("[xensonar][drum-config-library][hydrate]", e);
    }));
}
async function UH(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumConfigRecordLike} */ e) {
  typeof indexedDB > "u" || (await bg(jw, e, "Failed to persist drum config"));
}
async function cfe(e) {
  typeof indexedDB > "u" || (await OS(jw, e, "Failed to delete drum config"));
}
function ufe(e) {
  const t = Date.now();
  return nm({
    id: qH(),
    name: e.name,
    presetSource: e.matrix.pattern,
    drumKit: fg(e.drumKit),
    bars: e.matrix.bars,
    segmentsPerBar: e.matrix.segmentsPerBar,
    segmentMarkers: [...e.matrix.segmentMarkers],
    stepCount: e.matrix.stepCount,
    laneOrder: [...e.matrix.laneOrder],
    laneSteps: VT(e.matrix.laneSteps),
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    drumStyle: __xenBeatDrumStyleSafe(e.drumStyle),
    stepPrograms: Sg(e.stepPrograms, {
      laneOrder: e.matrix.laneOrder,
      laneSteps: e.matrix.laneSteps,
      stepCount: e.matrix.stepCount
    }),
    sampleSlots: __f52NormalizeSampleSlots(e.sampleSlots || e.matrix.sampleSlots),
    createdAt: t,
    updatedAt: t,
    sourceWorkspace: e.sourceWorkspace
  });
}
async function KH(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumConfigRecordLike} */ e) {
  ch();
  const t = nm(e);
  return (
    zS.delete(t.id),
    jS([t, ...lc.entries.filter((n) => n.id !== t.id)]),
    await UH(t),
    HT("registered", { id: t.id, name: t.name, presetSource: t.presetSource }),
    t
  );
}
async function dfe(e) {
  const t = ufe(e);
  return KH(t);
}
async function mfe(e, t) {
  ch();
  const n = lc.entries.find((a) => a.id === e);
  if ((zS.delete(e), !n)) throw new Error("Drum configuration not found");
  const r = nm({
    ...n,
    name: (t.name !== void 0 && t.name.trim()) || n.name,
    updatedAt: Date.now()
  });
  return (
    jS([r, ...lc.entries.filter((a) => a.id !== e)]),
    await UH(r),
    HT("updated", { id: r.id, name: r.name }),
    r
  );
}
async function $H(e) {
  (ch(),
    zS.add(e),
    jS(lc.entries.filter((t) => t.id !== e)),
    await cfe(e),
    HT("deleted", { id: e }));
}
function tS() {
  return (ch(), lc);
}
function XH(e) {
  return (ch(), EI.add(e), () => EI.delete(e));
}
/* xen-lazy:canonical */
function YH(e) {
  return nm({
    ...e,
    laneOrder: [...e.laneOrder],
    laneSteps: VT(e.laneSteps),
    segmentMarkers: [...e.segmentMarkers],
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    stepPrograms: Sg(e.stepPrograms, {
      laneOrder: e.laneOrder,
      laneSteps: e.laneSteps,
      stepCount: e.stepCount
    })
  });
}
async function hfe() {
  return typeof indexedDB > "u"
    ? []
    : (await em(jw, "Failed to read drum configs")).filter((t) => !zS.has(t.id)).map(nm);
}
async function JH() {
  ch();
  const e = new Map();
  try {
    for (const n of await hfe()) e.set(n.id, n);
  } catch (n) {
    console.warn("[xensonar][drum-config-library][archive-read]", n);
  }
  for (const n of lc.entries) e.set(n.id, nm(n));
  const t = QH([...e.values()]);
  return (jS(t), t.map(YH));
}
/* TS-MOD-40: Drum playlist & import package normalization delegated to src/ts/runtime/drumEqAndBeatLibrary.ts */
function ffe(e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumPlaylist(e);
}
function gfe(e, /** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumPlaylistState} */ t, n) {
  return __XenTs_drumEqAndBeatLibrary.mergeDrumPlaylists(e, t, n);
}
function ZH(e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumConfigImportPackage(e, {
    normalizeDrumKit: fg,
    normalizeLaneKitOverrides: bc,
    normalizeSampleSlots: __f52NormalizeSampleSlots,
    baseStyleDefaults: () => Q9({}),
    createId: qH
  });
}
function bfe(e) {
  return ZH(e);
}
async function yfe() {
  return { entries: await JH(), playlist: Yl() };
}
function _2(/** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumConfigRecordLike} */ e) {
  return __XenTs_drumEqAndBeatLibrary.normalizeDrumConfigMatchName(e);
} /* P3.8: Prepare one complete drum-library mutation before touching storage.
 * One IDB readwrite transaction owns all item deletions and writes. Cache,
 * event notifications and playlist changes happen ONLY after tx.oncomplete.
 * Playlist/localStorage is still outside IDB and cannot be claimed atomic. */
async function Sfe(e) {
  const payload = ZH(e.payload);
  if (!payload)
    return {
      importedCount: 0,
      skippedCount: 0,
      replacedCount: 0,
      dedupedCount: 0,
      playlistImported: false
    };
  const existing = await JH();
  const plan =
    typeof __XenTs_drumEqFilterAndBeatMath !== "undefined"
      ? __XenTs_drumEqFilterAndBeatMath.planDrumConfigImportBatch({
          mode: e.mode,
          payloadEntries: payload.entries,
          existingEntries: existing,
          normalizeMatchName: _2,
          cloneEntry: YH
        })
      : (() => {
          const records = e.mode === "replace" ? [] : existing,
            byId = new Map(records.map((x) => [x.id, x])),
            byName = new Map(records.map((x) => [_2(x), x])),
            deletes = e.mode === "replace" ? existing.map((x) => x.id) : [],
            puts = [];
          let importedCount = 0,
            skippedCount = 0,
            replacedCount = 0;
          for (const item of payload.entries) {
            const byIdentity = byId.get(item.id) ?? null;
            if (e.mode === "merge" && byIdentity) {
              skippedCount++;
              continue;
            }
            const matched =
              e.mode === "differential" ? (byIdentity ?? byName.get(_2(item)) ?? null) : null;
            const row = YH({
              ...item,
              id: matched?.id ?? item.id,
              sourceWorkspace: item.sourceWorkspace ?? "workspace-package"
            });
            if (matched) replacedCount++;
            puts.push(row);
            byId.set(row.id, row);
            byName.set(_2(row), row);
            importedCount++;
          }
          return {
            deletes,
            puts,
            nextEntries: [...byId.values()],
            importedCount,
            skippedCount,
            replacedCount,
            dedupedCount: 0
          };
        })();
  if (plan.deletes.length || plan.puts.length) {
    await __xenIDBTransaction(
      jw,
      "readwrite",
      (store) => {
        for (const id of plan.deletes) store.delete(id);
        for (const row of plan.puts) store.put(row);
      },
      "Failed to commit drum configuration package atomically"
    );
    // No mutation of in-memory cache before transaction completion.
    for (const id of plan.deletes) zS.add(id);
    for (const row of plan.puts) zS.delete(row.id);
    jS(plan.nextEntries);
    for (const id of plan.deletes) HT("deleted", { id });
    for (const row of plan.puts)
      HT("registered", { id: row.id, name: row.name, presetSource: row.presetSource });
  }
  let playlistImported = false;
  if (payload.playlist) {
    $y(gfe(Yl(), payload.playlist, e.mode));
    playlistImported = true;
  } else if (e.mode === "replace") {
    $y({ orderedIds: [], hiddenIds: [], aliases: {} });
    playlistImported = true;
  }
  return {
    importedCount: plan.importedCount,
    skippedCount: plan.skippedCount,
    replacedCount: plan.replacedCount,
    dedupedCount: plan.dedupedCount,
    playlistImported
  };
}
async function vfe(e) {
  const { selectedExportedDrumConfig: t } = e;
  if (!t) return !1;
  const n = window.prompt("Rename Drum Configuration", t.name);
  return n == null ? !1 : (await mfe(t.id, { name: n }), !0);
}
async function Afe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const { selectedExportedDrumConfig: t, currentDrumConfigId: n, updateNParams: r } = e;
  return t
    ? (await $H(t.id), n() === t.id && r({ drumConfigMode: "preset", drumConfigId: "" }), !0)
    : !1;
}
function xfe() {
  const [, e] = P.useState(0);
  P.useEffect(() => {
    if (typeof window > "u") return;
    const t = () => e((r) => r + 1),
      n = QG(t);
    return (
      window.addEventListener("storage", t),
      () => {
        (n(), window.removeEventListener("storage", t));
      }
    );
  }, []);
}
function Gw(e) {
  return __XenTs_drumEqAndBeatLibrary.buildExportedDrumConfigParams(e, xT, Q9({}));
}
function Mfe(e, t) {
  return __XenTs_drumEqAndBeatLibrary.findDrumConfigById(e, t);
}
function wfe(e) {
  return __XenTs_drumEqAndBeatLibrary.resolveMissingExportedDrumConfigFallback(e, xT, Q9({}));
}
function Rfe(e) {
  return __XenTs_drumEqAndBeatLibrary.resolveDeletedDrumConfigFallback(e, xT, Q9({}));
}
function Cfe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return (t) => {
    const n = t.detail;
    if (n?.id && e.currentDrumConfigMode() === "exported" && !e.currentDrumConfigId()) {
      const r = tS().entries.find((a) => a.id === n.id);
      e.updateNParams(r ? Gw(r) : { drumConfigId: n.id });
    }
  };
}
function kfe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return (t) => {
    const n = t.detail;
    if (!n?.id) return;
    const r = Rfe({
      deletedId: n.id,
      currentDrumConfigId: e.currentDrumConfigId(),
      entries: tS().entries
    });
    r && e.updateNParams(r);
  };
}
function Pfe(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return (t) => {
    const n = t.detail;
    if (!n?.id) return;
    const r = tS().entries.find((a) => a.id === n.id);
    e.updateNParams({
      ...(r ? Gw(r) : { drumConfigMode: "exported", drumConfigId: n.id }),
      drumActive: !0
    });
  };
}
function Ife(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const t = wfe({
    drumConfigMode: e.drumConfigMode,
    drumConfigId: e.drumConfigId,
    selectedExportedDrumConfig: e.selectedExportedDrumConfig,
    exportedDrumConfigs: e.exportedDrumConfigs
  });
  t && e.updateNParams(t);
}
function Efe(e) {
  const [t, n] = P.useState(() => tS());
  P.useEffect(() => {
    const o = XH(() => n(tS()));
    return () => {
      o();
    };
  }, []);
  const r = P.useMemo(() => t.entries, [t.entries]),
    a = P.useMemo(() => Mfe(r, e), [r, e]);
  return { drumConfigLibraryState: t, exportedDrumConfigs: r, selectedExportedDrumConfig: a };
}
function Ffe(/** @type {Xen.Props<'nexusParamsRef' | 'updateNParams'>} */ { drumConfigId: e, drumConfigMode: t, nexusParamsRef: n, updateNParams: r }) {
  const {
    drumConfigLibraryState: a,
    exportedDrumConfigs: o,
    selectedExportedDrumConfig: i
  } = Efe(e);
  return (
    P.useEffect(() => {
      Ife({
        drumConfigMode: t,
        drumConfigId: e,
        selectedExportedDrumConfig: i,
        exportedDrumConfigs: o,
        updateNParams: r
      });
    }, [t, e, i, o, r]),
    P.useEffect(() => {
      const s = Cfe({
          currentDrumConfigMode: () => n.current.drumConfigMode,
          currentDrumConfigId: () => n.current.drumConfigId,
          updateNParams: r
        }),
        l = kfe({ currentDrumConfigId: () => n.current.drumConfigId, updateNParams: r }),
        c = o3("registered", (p, f) => s(f)),
        d = o3("deleted", (p, f) => l(f));
      return () => {
        (c(), d());
      };
    }, [n, r]),
    P.useEffect(() => {
      const s = Pfe({ updateNParams: r });
      return Xd("drumConfigSendRequest", (l, c) => s(c));
    }, [r]),
    { drumConfigLibraryState: a, exportedDrumConfigs: o, selectedExportedDrumConfig: i }
  );
}
/** @returns {any} */
function Tfe(e) {
  const t = Ffe(e);
  return (xfe(), t);
}
/* TS-MOD-40: Material loop timing helpers delegated to src/ts/runtime/drumEqAndBeatLibrary.ts */
const eV = __XenTs_drumEqAndBeatLibrary.DEFAULT_MATERIAL_BPM;
function tV(/** @type {string | undefined} */ e) {
  return __XenTs_drumEqAndBeatLibrary.resolveTimeModeMultiplier(e);
}
function Hw(/** @type {Xen.MaterialEntry} */ e, /** @type {string | undefined} */ t) {
  return __XenTs_drumEqAndBeatLibrary.computeInterpretedMaterialBars(e, t);
}
function nV(e) {
  return __XenTs_drumEqAndBeatLibrary.computeBarDurationSecFromBpm(e);
}
function Lfe(e, t, n) {
  return __XenTs_drumEqAndBeatLibrary.computeMaterialLoopDurationSec(e, t, n);
}
function Bfe() {
  return eV;
}
function Dfe(e) {
  return __XenTs_drumEqAndBeatLibrary.formatCompactNumber(e);
}
const Nfe = 0,
  s3 = 16;
function _fe(e) {
  return __XenTs_drumEqAndBeatLibrary.clampMaterialBpm(e);
}
function __xenMaterialLoopPhaseSec(/** @type {import('../ts/live/materialPlayer').MaterialPlan} */ plan, attBeats, /** @type {number} */ bpm, elapsedSourceSec = 0) {
  // ATT is a per-voice cyclic onset shift, not latency on the entire mix.
  // All source loops keep their original loop boundaries, bar count, and playbackRate.
  const span = plan.sourceDurationSec,
    shift =
      -(Number.isFinite(attBeats) ? attBeats : 0) * (60 / Math.max(40, bpm)) * plan.playbackRate;
  return plan.loopStartSec + ((((shift + elapsedSourceSec) % span) + span) % span);
}
/** @returns {import('../ts/live/materialPlayer').MaterialPlan} */
function zfe(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const t = _fe(e.bpm),
    n = readGridClock({ nowSec: Ii(e.audioCtx), bpm: t, grid: s3, anchorSec: Nfe });
  /* LIVE-TEMPO-01: the bar line of the tempo map (classic formula without a ramp) */
  return /** @type {import('../ts/live/materialPlayer').MaterialPlan} */ (
    __XenTs_drumEqFilterAndBeatMath.computeMaterialLoopPlaybackPlan({
      sharedTime: n,
      entry: e.entry,
      bufferDurationSec: e.bufferDurationSec,
      bpm: t,
      timeMode: e.timeMode,
      volume: e.volume,
      syncToBeat: e.syncToBeat,
      stepsPerBar: s3,
      alignBar: (at, step, bpm) => __XenLiveTempo.alignBar(at, step, bpm),
      formatBars: __xenFormatAudioMaterialBars
    })
  );
}
/* TS-MOD-12: materialTrackLifecycleRegistry -> src/ts/runtime/lifecycleRegistries.ts */
const {
  registerMaterialTrackCacheEntry: Hfe,
  registerMaterialTrackAudioSource: qfe,
  registerMaterialTrackGainNode: Qfe,
  markMaterialTrackAudioSourceReleased: sV,
  markMaterialTrackGainNodeReleased: lV,
  markMaterialTrackPlaybackFailed: Ufe
} = __XenTs_lifecycleRegistries;
/* MIX-PHASE-01: Passive, zero-allocation live WebAudio phase observer for Material Track voices.
   Reads only VSync-smoothed audible audio time + each running voice's exact audio timeline; adds zero AudioNodes. */
const __XenMaterialLivePhase = (() => {
  const active = /** @type {Map<string, import('../ts/live/materialPlayer').SoundingMaterial>} */ (new Map());
  let headroom = 1;
  return Object.freeze({
    /* DJ-CLOCK-01: the Mixing Desk schedules crossfades on the audio clock directly on a voice's level gain.
     Level = headroom × volume (primary: materialLoopVolume, layers: VoiceMix volume). */
    handle(id) {
      const row = id ? active.get(id) : null;
      return row && row.gain && row.ctx && row.ctx.state !== "closed"
        ? { gain: row.gain, ctx: row.ctx }
        : null;
    },
    setHeadroom(/** @type {number} */ h) {
      if (Number.isFinite(h) && h > 0) headroom = h;
    },
    headroom: () => headroom,
    register(/** @type {string} */ id, /** @type {import('../ts/live/materialPlayer').MaterialGainNode | GainNode} */ gain, info) {
      if (id && gain) active.set(id, { ...info, gain });
    },
    release(/** @type {import('../ts/live/materialPlayer').MaterialGainNode | GainNode | null} */ gain) {
      if (!gain) return;
      for (const [id, row] of active) if (row.gain === gain) active.delete(id);
    },
    read(/** @type {string} */ id, attBeats = 0, muted = false, /** @type {number=} */ rafMs) {
      const row = id ? active.get(id) : null;
      const running = Boolean(row && row.ctx && row.ctx.state === "running");
      if (!row || !running)
        return { state: "idle", progress01: 0, bars: row?.bars || 1 };
      const vc = globalThis.__XenVisualClock;
      const now =
        vc && typeof vc.smoothTime === "function"
          ? vc.smoothTime(row.ctx, rafMs, { audible: true })
          : row.ctx.currentTime;
      const bpm = Math.max(40, row.bpm || 120);
      const warpedElapsedSec =
        typeof __XenLiveTempo !== "undefined" && typeof __XenLiveTempo.warpElapsed === "function"
          ? __XenLiveTempo.warpElapsed(now, row.originSec, bpm)
          : null;
      return __XenTs_drumEqFilterAndBeatMath.computeMaterialLivePhaseSnapshot({
        running,
        muted,
        nowSec: now,
        startAtSec: row.startAtSec,
        originSec: row.originSec,
        durationSec: row.duration,
        bars: row.bars,
        bpm,
        attBeats,
        warpedElapsedSec
      });
    },
    anyRunning() {
      for (const row of active.values()) if (row.ctx && row.ctx.state === "running") return true;
      return false;
    }
  });
})();
/* MIX-PHASE-02: Passive, zero-allocation live WebAudio phase observer for Root Follow Loop (RFL).
   Mirrors __XenMaterialLivePhase: reads only VSync-smoothed audible audio time + RFL's real transportAnchor & cycle duration. */
const __XenRflLivePhase = (() => {
  let cur = /** @type {import('../ts/live/materialPlayer').SoundingRootFollow | null} */ (null);
  return Object.freeze({
    update(info) {
      if (!info || !info.ctx || !(info.durationSec > 0)) {
        cur = null;
        return;
      }
      cur = { ...info };
    },
    clear(/** @type {number} */ token) {
      if (!cur) return;
      if (token === undefined || cur.token === token) cur = null;
    },
    snapshot: () => cur,
    read(/** @type {number} */ rafMs) {
      const running = Boolean(cur && cur.ctx && cur.ctx.state === "running");
      if (!cur || !running || !Number.isFinite(cur.anchorSec) || !(cur.durationSec > 0)) {
        return {
          state: "idle",
          progress01: 0,
          bars: cur?.bars || 1,
          rawBars: cur?.rawBars || null
        };
      }
      const vc = globalThis.__XenVisualClock;
      const now =
        vc && typeof vc.smoothTime === "function"
          ? vc.smoothTime(cur.ctx, rafMs, { audible: true })
          : cur.ctx.currentTime;
      const bpm = Math.max(40, cur.bpm || 108);
      const warpedElapsedSec =
        typeof __XenLiveTempo !== "undefined" && typeof __XenLiveTempo.warpElapsed === "function"
          ? __XenLiveTempo.warpElapsed(now, cur.anchorSec, bpm)
          : null;
      return __XenTs_drumEqFilterAndBeatMath.computeRflLivePhaseSnapshot({
        running,
        nowSec: now,
        anchorSec: cur.anchorSec,
        durationSec: cur.durationSec,
        bars: cur.bars,
        rawBars: cur.rawBars,
        bpm,
        entryId: cur.entryId,
        warpedElapsedSec
      });
    }
  });
})();
/* P9-C1: detach ownership immediately, release the complete captured graph after its fade.
   A replacement voice may already own these refs when the old callback runs. */
function cV(/** @type {import('../ts/live/materialPlayer').MaterialPlayerRefs} */ refs) {
  const source = refs.sourceRef.current,
    gain = refs.gainRef.current,
    pitch = refs.pitchRef?.current,
    pan = refs.panRef?.current;
  __XenMaterialLivePhase.release(gain);
  pan?.__xenMaterialPanOff?.();
  if (pan) pan.__xenMaterialPanOff = null;
  refs.sourceRef.current = null;
  refs.gainRef.current = null;
  if (refs.pitchRef) refs.pitchRef.current = null;
  if (refs.panRef) refs.panRef.current = null;
  source?.__xenMaterialTransportOff?.();
  if (source) source.__xenMaterialTransportOff = null;
  if (pitch) {
    pitch.__xenMaterialPitchOff?.();
    pitch.__xenMaterialPitchOff = null;
  }
  if (source) sV("material-track-source-stopped");
  if (gain) lV("material-track-gain-disconnected");
  __f49FadeAndRelease(gain, 0.012, () => {
    try {
      source?.__xenLRF5PhaseDispose?.();
    } catch {}
    try {
      source?.stop();
    } catch {}
    try {
      source?.disconnect();
    } catch {}
    try {
      pitch?.disconnect();
    } catch {}
    try {
      pan?.disconnect();
    } catch {}
    try {
      gain?.disconnect();
    } catch {}
    gain?.__xenEQDevice?.dispose();
  });
} /* LRF5: detached candidate graph. The published refs remain the audible owner until
 * the candidate has an actual scheduled source, and a source-buffer onset has been
 * estimated. No extra Master destination edges or permanent audio processors. */
/** @returns {import('../ts/live/materialPlayer').MaterialPlayerRefs} */
function __xenLRF5MaterialShadow(/** @type {import('../ts/live/materialPlayer').MaterialPlayerRefs} */ refs, copy = false) {
  const wrap = (/** @type {string} */ key) => ({ current: copy ? (refs[key]?.current ?? null) : null });
  return {
    ...refs,
    sourceRef: wrap("sourceRef"),
    gainRef: wrap("gainRef"),
    pitchRef: refs.pitchRef ? wrap("pitchRef") : null,
    panRef: refs.panRef ? wrap("panRef") : null
  };
}
/* LRF5.3: compact C1 smoothstep amplitude pair; both curves add to unity.
 * A and B stay on the AudioContext timeline, not the polling / event-loop clock. */
const __xenLRF53CurveUp = __XenTs_drumEqFilterAndBeatMath.LRF53_CURVE_UP;
const __xenLRF53CurveDown = __XenTs_drumEqFilterAndBeatMath.LRF53_CURVE_DOWN;
function __xenLRF53Fade(/** @type {AudioParam} */ param, /** @type {BaseAudioContext | AudioContext} */ ctx, /** @type {number} */ at, /** @type {number} */ seconds, /** @type {number} */ level, /** @type {boolean} */ descending) {
  if (ctx.state !== "running" || !(seconds > 0)) return false;
  const now = ctx.currentTime;
  if (at < now + 0.002) return false;
  const start = descending ? level : 0,
    end = descending ? 0 : level;
  try {
    /* LOOP-EDIT-SMOOTH-01: a fade-IN belongs to a freshly built candidate. Holding its "current" value would hold the GainNode default 1
     (the 0 scheduled a moment ago is not rendered yet): the candidate sounded at full level from its pre-roll until `at` and then
     jumped to 0 = two clicks and a doubled loop at every live bar edit / material handoff. A fade-in holds silence until `at`. */
    if (descending) __f49HoldParam(param, now);
    else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(0, now);
    }
    // Keep the old level until the intended musical instant.
    // AF01: Firefox (Bug 1752775) retains an in-progress value curve even
    // after cancelScheduledValues/cancelAndHoldAtTime. Material handoffs are
    // interruptible: schedule a C1 smoothstep using cancellable short ramps.
    const shape = descending ? __xenLRF53CurveDown : __xenLRF53CurveUp;
    param.setValueAtTime(start, at);
    for (let i = 1; i < shape.length; i++) {
      param.linearRampToValueAtTime(shape[i] * level, at + (seconds * i) / (shape.length - 1));
    }
    param.setValueAtTime(end, at + seconds + 0.0001);
    return true;
  } catch {
    return false;
  }
}
/* LRF5.5: a normal material selection changes on the NEXT schedulable
 * LIVE-ROOM BAR boundary, regardless of the selected material's bar count.
 * Material duration determines its own playback structure, never its handoff
 * deadline. Silence within A or B is intentional composition, not a trigger.
 * A stays audible until the scheduled boundary; B begins at its own bar 1.
 * A boundary that has already entered the 80 ms preparation safety window
 * cannot be reached retroactively: choose the next room bar instead. */
function __xenLRF55NextRoomBar(/** @type {import('../ts/live/materialPlayer').MaterialPlan} */ plan, /** @type {number} */ now, minLeadSec = 0.08) {
  const mappedBpm = plan?.sharedTime?.bpm;
  return __XenTs_drumEqFilterAndBeatMath.computeNextRoomBarBoundary({
    barDurationSec: plan?.barDurationSec,
    anchorSec: plan?.sharedTime?.anchorSec ?? 0,
    nowSec: now,
    minLeadSec,
    mappedAlignBar:
      typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mappedFor(mappedBpm)
        ? (earliest, step) => __XenLiveTempo.alignBar(earliest, step, mappedBpm)
        : null
  });
}
function __xenLRF5MaterialFadeOld(/** @type {import('../ts/live/materialPlayer').MaterialPlayerRefs} */ refs, /** @type {number} */ at, /** @type {number} */ seconds) {
  const gain = refs.gainRef.current,
    ctx = gain?.context;
  if (!gain || !ctx || ctx.state !== "running") return null;
  const prior = Math.max(0, Number(refs.__f35639MaterialVolume ?? gain.gain.value) || 0);
  if (!__xenLRF53Fade(gain.gain, ctx, at, seconds, prior, true)) return null;
  return () => {
    if (refs.gainRef.current === gain && ctx.state === "running") {
      __f49HoldParam(gain.gain, ctx.currentTime);
      gain.gain.setTargetAtTime(prior, ctx.currentTime, 0.008);
    }
  };
}
function __xenLRF5MaterialCancelPending(/** @type {import('../ts/live/materialPlayer').MaterialPlayerRefs} */ refs) {
  const p = refs.__xenLRF5Pending;
  refs.__xenLRF5Pending = null;
  if (p?.restoreOld) p.restoreOld();
  if (p) {
    p.cancelled = true;
    if (p.timer !== null) clearTimeout(p.timer);
    p.releaseProbe?.();
    if (p.refs) cV(p.refs);
  }
}
function __xenLRF5MaterialStop(refs) {
  if (refs.__xenLRF5DisposeTimer !== undefined) {
    clearTimeout(refs.__xenLRF5DisposeTimer);
    delete refs.__xenLRF5DisposeTimer;
  }
  __xenLRF5MaterialCancelPending(refs);
  cV(refs);
}
/* R1 (MT-CHAIN-01): shared Material lane chain, timing-free.
   source -> [pitch] -> gain -> [pan] -> EQ -> route(output). Order and start values
   are exactly those of the Live Material Track ($fe); Room IV clips reuse it with
   their own EQ key, pan binding and output route. */
function __xenMaterialLaneChain(
  /** @type {BaseAudioContext} */ ctx,
  /** @type {import('../ts/live/laneChain').LaneChainParts} */ { source, pitchNode = /** @type {AudioWorkletNode | null} */ (null), gain, panValue = 0, onPan, eqKey, route }
) {
  source.connect(pitchNode ?? gain);
  if (pitchNode) pitchNode.connect(gain);
  /** @type {Xen.PannerStage | null} */
  const pan =
    typeof __xenCreateBalancePanner === "function"
      ? __xenCreateBalancePanner(ctx, panValue)
      : typeof ctx.createStereoPanner === "function"
        ? ctx.createStereoPanner()
        : null;
  if (pan) {
    if (!pan.input) pan.pan.value = panValue;
    gain.connect(pan.input ?? pan);
    onPan?.(pan);
  }
  const eq = __XenEQ.create(ctx, eqKey);
  (pan?.output ?? pan ?? gain).connect(eq.input);
  gain.__xenEQDevice = eq;
  route(eq.output);
  return { pan, eq, output: eq.output };
}
function __xenBoundAudioBufferCache(
  /** @type {Map<string, AudioBuffer>} */ cache,
  /** @type {string} */ key,
  buffer,
  maxCount = 16,
  maxBytes = 128 * 1024 * 1024
) {
  return __XenTs_materialLibraryAndRflMath.enforceAudioBufferCacheBudget(
    cache,
    key,
    buffer,
    maxCount,
    maxBytes
  );
}
/* LOOP-TRIM-LIVE-01: the take's own loop region (the same clamping as zfe) and a whole-bar trim of it. One source bar = the region / its bars,
   so the playback rate of a trimmed loop is exactly the rate of the whole take (a running player can keep it). */
function __xenMaterialNaturalRegion(/** @type {Xen.MaterialEntry} */ entry, duration) {
  return __XenTs_materialLibraryAndRflMath.computeMaterialNaturalRegion(entry, duration);
}
function __xenMaterialTrimEntry(/** @type {Xen.MaterialEntry} */ entry, trim, natural) {
  return __XenTs_materialLibraryAndRflMath.applyWholeBarMaterialTrim(entry, trim, natural);
}
/* LOOP-TRIM-LIVE-01: a pure trim of the material that is playing, on the same running phase player: its loop bounds move at the next bar (the
   bar the old handoff would have used, same phase mapping), the playhead goes on. No new graph, no PCM transfer, no crossfade between two players.
   Anything else changed (tempo, time mode, ATT applied, pitch variant, edited PCM, a pending handoff) → false: the regular handoff runs. */
function __xenMaterialLiveCrop(/** @type {{ refs: import('../ts/live/materialPlayer').MaterialPlayerRefs; entry: Xen.MaterialEntry; ctx: AudioContext; [own: string]: any }} */ {
  ctx: t,
  refs: published,
  entry: n,
  buffer: c,
  natural,
  edit,
  bpm: r,
  timeMode: a,
  syncToBeat: i,
  volume: o
}) {
  const gain = published.gainRef.current,
    rec = gain?.__xenMaterialCrop,
    timeline = gain?.__xenMaterialTimeline ?? published.__xenMaterialTimeline;
  if (
    !rec ||
    !natural ||
    published.__xenLRF5Pending ||
    rec.player.ended ||
    published.sourceRef.current !== rec.player.node ||
    rec.ctx !== t ||
    t.state !== "running" ||
    rec.entryId !== n.id ||
    rec.buffer !== c ||
    rec.bpm !== r ||
    rec.timeMode !== a ||
    rec.syncToBeat !== i ||
    timeline?.entryId !== n.id
  )
    return false;
  const voice = __XenMaterialVoiceMix.get(n.id);
  if (rec.attApplied !== voice.attApplied) return false;
  const d = zfe({
    audioCtx: t,
    entry: n,
    bufferDurationSec: c.duration,
    bpm: r,
    timeMode: a,
    volume: o,
    syncToBeat: i
  });
  if (d.supported === false || Math.abs(d.playbackRate - rec.playbackRate) > 1e-9) return false;
  if (
    Math.abs(d.loopStartSec - rec.loopStartSec) < 1e-9 &&
    Math.abs(d.loopEndSec - rec.loopEndSec) < 1e-9
  )
    return true;
  const barSec = d.barDurationSec,
    scale = tV(a);
  const old = {
    beatsPerBar: (barSec * r) / 60,
    bpm: r,
    origin: d.sharedTime.anchorSec,
    bars: Number(timeline.bars) || Math.max(0.25, timeline.duration / barSec),
    front: timeline.front ?? 0,
    back: timeline.back ?? 0,
    startAt: timeline.startAtSec ?? timeline.originSec,
    offset: timeline.offsetSec ?? 0
  };
  const target = {
    bars: d.interpretedBars,
    front: (edit?.front ?? 0) * scale,
    back: (edit?.back ?? 0) * scale
  };
  const h = __xenRackPhaseHandoff(old, target, t.currentTime + 0.08);
  if (!Number.isFinite(h.at) || !(h.at > t.currentTime + 0.06)) return false;
  const offset = __xenMaterialLoopPhaseSec(d, voice.att, r, h.offset * d.playbackRate);
  if (
    !rec.player.crop(
      {
        loopStartSec: d.loopStartSec,
        loopEndSec: d.loopEndSec,
        naturalStartSec: natural.start,
        naturalEndSec: natural.end
      },
      h.at,
      offset
    )
  )
    return false;
  rec.loopStartSec = d.loopStartSec;
  rec.loopEndSec = d.loopEndSec;
  const originSec = h.at - h.offset,
    next = {
      entryId: n.id,
      ctx: t,
      bpm: r,
      playbackRate: d.playbackRate,
      duration: d.desiredLoopDurationSec,
      originSec,
      bars: d.interpretedBars,
      front: target.front,
      back: target.back,
      startAtSec: h.at,
      offsetSec: h.offset
    };
  gain.__xenMaterialTimeline = next;
  published.__xenMaterialTimeline = next;
  __XenMaterialLivePhase.register(n.id, gain, {
    ctx: t,
    originSec,
    startAtSec: h.at,
    duration: d.desiredLoopDurationSec,
    bars: d.interpretedBars,
    bpm: r
  });
  qfe({
    entry: n,
    loopStart: d.loopStartSec,
    loopEnd: d.loopEndSec,
    playbackRate: d.playbackRate,
    startAt: h.at,
    syncToBeat: d.syncToBeat
  });
  try {
    globalThis.__XenRenderMonitor?.mark("material-live-crop", { id: n.id, at: h.at }, t);
  } catch {}
  (globalThis.__XEN_LOOP_TRIM_LIVE__ ??= []).push({
    id: n.id,
    at: h.at,
    loopStartSec: d.loopStartSec,
    loopEndSec: d.loopEndSec
  });
  return true;
}
function Kfe(e) {
  return __XenTs_materialLibraryAndRflMath.reconcileMaterialLoopSelection(e);
}
async function $fe(/** @type {import('../ts/live/materialPlayer').MaterialStart} */ e) {
  const {
      ctx: t,
      entry: original,
      quantizeBpm: r,
      timeMode: a,
      volume: o,
      syncToBeat: i,
      refs: published
    } = e,
    l = published.tokenRef.current;
  let s = published;
  // Defer this voice until the Session-specific edited PCM is ready.
  const restoring = __XenRackLiveBarEdits.pendingFor(original.id);
  if (restoring) {
    await restoring;
    if (published.tokenRef.current !== l || t.state === "closed") return false;
  }
  let edit = __XenRackLiveBarEdits.get(original.id);
  /* LOOP-TRIM-LIVE-01: a pure trim (no added silent bar) plays the ORIGINAL take with narrower loop bounds, like the Wave Editor's Loop Mask:
    no edited PCM, and a running phase player just moves its bounds at the next bar (__xenMaterialLiveCrop). Silent bars still need the edited PCM. */
  const trim = edit && edit.front <= 0 && edit.back <= 0 ? edit : null,
    pcmEdit = trim ? null : edit;
  let n = pcmEdit
    ? { ...original, bars: pcmEdit.bars, loopStartSec: 0, loopEndSec: pcmEdit.duration }
    : original;
  // Prepared PCM is copied to the live AudioContext on the control thread.
  // The durable/original decoded-buffer cache is never replaced by an edit.
  let c = pcmEdit ? __XenRackLiveBarEdits.bufferFor(t, pcmEdit) : s.cacheRef.current.get(n.id);
  if (c && !pcmEdit) {
    s.cacheRef.current.delete(n.id);
    s.cacheRef.current.set(n.id, c);
  }
  if (!c)
    try {
      const blob = __materialAudioBlob(n, "material-decode");
      if (s.tokenRef.current !== l || t.state === "closed") return false;
      c = globalThis.__XenAudioDecode?.decode
        ? await globalThis.__XenAudioDecode.decode(blob, {
            ctx: t,
            name: n.name || "",
            type: blob.type || ""
          })
        : await t.decodeAudioData(await blob.arrayBuffer());
      if (s.tokenRef.current !== l || /** @type {string} */ (t.state) === "closed") return false;
      (__xenBoundAudioBufferCache(s.cacheRef.current, n.id, c), Hfe(n, c));
    } catch (g) {
      if (s.tokenRef.current !== l || t.state === "closed") return false;
      throw (Ufe(n, g instanceof Error ? g.message : "decode-or-cache-failed"), g);
    }
  if (s.tokenRef.current !== l) return !1;
  // PITCH-HQ-01: a resting pitch plays its pre-rendered loop variant; the lane
  // shifter then only covers the difference (zero at rest = exact bypass).
  const natural = pcmEdit ? null : __xenMaterialNaturalRegion(original, c.duration);
  if (trim) n = __xenMaterialTrimEntry(original, trim, natural);
  const pitchVariant = __XenMaterialPitchVariants.resolve(
    t,
    c,
    n,
    n.id,
    __XenMaterialVoiceMix.get(n.id).pitch
  );
  const pitchBase = pitchVariant ? pitchVariant.cents : 0;
  if (
    !pitchVariant &&
    e.liveBarEdit &&
    !pcmEdit &&
    __xenMaterialLiveCrop({
      ctx: t,
      refs: published,
      entry: n,
      buffer: c,
      natural,
      edit,
      bpm: r,
      timeMode: a,
      syncToBeat: i,
      volume: s.__f35639MaterialVolume ?? o
    })
  )
    return true;
  if (pitchVariant) {
    c = pitchVariant.buffer;
    n = /** @type {Xen.MaterialEntry} */ (pitchVariant.entry);
  }
  // Load processor only at source activation. The native zero-pitch bypass is exact.
  const pitchReady = await __XenTimeStablePitch.ensure(t);
  if (s.tokenRef.current !== l) return !1;
  const phasePlayer =
    !e.forceNativePhase && pitchReady
      ? await __XenMaterialPhase.create(
          t,
          c,
          () => published.tokenRef.current === l && t.state !== "closed"
        )
      : null;
  if (s.tokenRef.current !== l || t.state === "closed") {
    phasePlayer?.dispose();
    return false;
  }
  const previousTimeline =
    published.gainRef.current?.__xenMaterialTimeline ?? published.__xenMaterialTimeline;
  s = __xenLRF5MaterialShadow(published);
  const d = zfe({
    audioCtx: t,
    entry: n,
    bufferDurationSec: c.duration,
    bpm: r,
    timeMode: a,
    volume: s.__f35639MaterialVolume ?? o,
    syncToBeat: i
  });
  if (d.supported === false) {
    phasePlayer?.dispose();
    Ufe(n, d.unsupportedReason);
    console.warn("[xensonar][fractional-material]", d.unsupportedReason);
    return false;
  }
  const p = /** @type {any} */ (phasePlayer?.node ?? t.createBufferSource()),
    f = t.createGain();
  const hasOld = !!published.gainRef.current && published.gainRef.current.context === t;
  // Switch at the next room BAR, not after the previous material's multi-bar
  // cycle. PreviousTimeline is kept solely for same-material phase preservation.
  if (hasOld && d.syncToBeat) {
    const nextBar = __xenLRF55NextRoomBar(d, t.currentTime, 0.08);
    if (nextBar !== null) d.startAtSec = nextBar;
  }
  const currentVoice = __XenMaterialVoiceMix.get(n.id);
  // A change to ATT rephases ONLY this source. Use its original time origin
  // so the 4/5/7-bar timeline stays intact; no new wait for a global bar.
  const preservePhase = __XenTs_drumEqFilterAndBeatMath.shouldPreserveMaterialPhase(
    previousTimeline,
    {
      entryId: n.id,
      sameContext: previousTimeline?.ctx === t,
      playbackRate: d.playbackRate,
      duration: d.desiredLoopDurationSec,
      bpm: r
    }
  );
  const liveOrigin = typeof __XenLoopRec !== "undefined" ? __XenLoopRec.origin(n.id, t) : null;
  if (preservePhase || (liveOrigin !== null && !hasOld))
    d.startAtSec = t.currentTime + (hasOld ? 0.08 : 0.012);
  // The preview's phase mapping now targets the already owned live source.
  // Only a real edit of the same currently sounding material requests this handoff.
  let liveHandoff = null;
  if (e.liveBarEdit && hasOld && previousTimeline?.entryId === n.id) {
    const barSec = d.barDurationSec,
      scale = tV(a);
    const previousBars =
      Number(previousTimeline.bars) || Math.max(0.25, previousTimeline.duration / barSec);
    const old = {
      beatsPerBar: (barSec * r) / 60,
      bpm: r,
      origin: d.sharedTime.anchorSec,
      bars: previousBars,
      front: previousTimeline.front ?? 0,
      back: previousTimeline.back ?? 0,
      startAt: previousTimeline.startAtSec ?? previousTimeline.originSec,
      offset: previousTimeline.offsetSec ?? 0
    };
    const target = {
      bars: d.interpretedBars,
      front: (edit?.front ?? 0) * scale,
      back: (edit?.back ?? 0) * scale
    };
    liveHandoff = __xenRackPhaseHandoff(old, target, t.currentTime + 0.08);
    if (Number.isFinite(liveHandoff.at) && liveHandoff.at > t.currentTime + 0.06)
      d.startAtSec = liveHandoff.at;
    else liveHandoff = null;
  }
  const transportOrigin = liveHandoff
    ? d.startAtSec - liveHandoff.offset
    : preservePhase
      ? previousTimeline.originSec
      : (liveOrigin ?? d.startAtSec);
  const attackPhase = liveHandoff
    ? liveHandoff.offset * d.playbackRate
    : preservePhase || liveOrigin !== null
      ? (d.startAtSec - transportOrigin) * d.playbackRate
      : 0;
  const pitchNode = pitchReady
    ? __XenTimeStablePitch.createMaterial(t, currentVoice.pitch - pitchBase, d.startAtSec)
    : null;
  if (pitchNode) {
    pitchNode.__xenPitchBaseCents = pitchBase;
    __xenBindMaterialPitch(pitchNode, n.id);
  }
  if (
    typeof globalThis !== "undefined" &&
    globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__
  ) {
    globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__.material[n.id] = {
      state: pitchNode ? "connected" : "dry-fallback",
      pitchCents: currentVoice.pitch - pitchBase,
      renderedCents: pitchBase,
      reason: pitchNode
        ? ""
        : globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__.reason || "worklet node creation failed",
      at: Date.now()
    };
    if (!pitchNode)
      console.warn(
        "[xensonar][material-pitch] DRY FALLBACK, Pitch has no audible effect for material",
        n.id
      );
    else if (typeof pitchNode.addEventListener === "function")
      pitchNode.addEventListener(
        "processorerror",
        () => {
          const item = globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[n.id];
          if (item) {
            item.state = "processor-error";
            item.reason = "AudioWorkletProcessor crashed";
            item.at = Date.now();
          }
          console.error("[xensonar][material-pitch] processorerror for material", n.id);
        },
        { once: true }
      );
  }
  if (s.pitchRef) s.pitchRef.current = pitchNode;
  if (!phasePlayer) {
    p.buffer = globalThis.__xenLoopSeam?.(c, d.loopStartSec, d.loopEndSec) ?? c;
    p.loop = true;
    p.loopStart = d.loopStartSec;
    p.loopEnd = d.loopEndSec;
    p.playbackRate.setValueAtTime(d.playbackRate, d.sharedTime.audioNowSec);
    /* LIVE-TEMPO-01: the native loop glides with the tempo map: the rate follows bpm(t)/its own tempo, which is exponential in time during a glide
    (bpm(t)=f*e^(k(t-t0)/60)), so one exponential ramp per glide segment is exact. Lives as long as the source. */
    const rate0 = d.playbackRate,
      key = r,
      glide = () => {
        const w = __XenLiveTempo.clockWarp(t.sampleRate);
        if (!w || w.key !== key) return;
        const g = w.segs[w.segs.length - 1],
          now = t.currentTime;
        if (!g || g.t1 <= now) return;
        try {
          const at = Math.max(now, g.t0);
          p.playbackRate.cancelScheduledValues(at);
          p.playbackRate.setValueAtTime((rate0 * __XenLiveTempo.bpmAt(at)) / key, at);
          if (g.t1 > at) p.playbackRate.exponentialRampToValueAtTime((rate0 * g.to) / key, g.t1);
        } catch {}
      };
    glide();
    const offTempo = __XenLiveTempo.subscribe(glide);
    p.addEventListener?.("ended", () => offTempo(), { once: true });
  }
  const initialAttack =
    phasePlayer || e.forceNativePhase ? currentVoice.att : currentVoice.attApplied;
  const offset = __xenMaterialLoopPhaseSec(d, initialAttack, r, attackPhase);
  const { preflightAt, preflightOffset } =
    __XenTs_drumEqFilterAndBeatMath.computePreflightLoopOffset({
      hasOld,
      nowSec: t.currentTime,
      startAtSec: d.startAtSec,
      offsetSec: offset,
      loopStartSec: d.loopStartSec,
      sourceDurationSec: d.sourceDurationSec,
      playbackRate: d.playbackRate
    });
  // Audio clock owns this boundary; a rest at the beginning of B is VALID.
  const xfadeAt = d.startAtSec;
  const releaseProbe = () => {};
  f.__f49StartAt = d.startAtSec;
  f.gain.setValueAtTime(0, d.sharedTime.audioNowSec);
  // First start is a separate case; it MUST accept figures that begin in silence.
  if (!hasOld) {
    f.gain.setValueAtTime(0, xfadeAt);
    f.gain.linearRampToValueAtTime(d.gainValue, xfadeAt + 0.008);
  }
  const voice = __XenMaterialVoiceMix.get(s.__xenMaterialVoiceId);
  const initialMaterialPan =
    s.__xenMaterialPrimary === true ? __XenPan.snapshot().material : voice.pan;
  const {
    pan: localPan,
    eq: eqDevice,
    output: localOutput
  } = __xenMaterialLaneChain(t, {
    source: p,
    pitchNode,
    gain: f,
    panValue: initialMaterialPan,
    onPan: (pan) => {
      /** @type {{ current: any }} */ (s.panRef).current = pan;
      __xenBindMaterialPan(pan, s.__xenMaterialVoiceId, s.__xenMaterialPrimary === true);
    },
    eqKey: __XenEQ.keyFor("material", n.id),
    route: (out) => {
      (out.connect(e.getRhythmBus(t)), e.ensureMyzelPostFxRouter(t));
      const b = e.getForgeSend();
      b && out.connect(b);
    }
  });
  ((s.sourceRef.current = p),
    (s.gainRef.current = f),
    qfe({
      entry: n,
      loopStart: d.loopStartSec,
      loopEnd: d.loopEndSec,
      playbackRate: d.playbackRate,
      startAt: preflightAt,
      syncToBeat: d.syncToBeat
    }),
    Qfe(n, o),
    (p.onended = () => {
      __XenMaterialLivePhase.release(f);
      p.__xenMaterialTransportOff?.();
      p.__xenMaterialTransportOff = null;
      if (pitchNode) {
        pitchNode.__xenMaterialPitchOff?.();
        pitchNode.__xenMaterialPitchOff = null;
      }
      if (s.panRef?.current === localPan) {
        localPan?.__xenMaterialPanOff?.();
        if (localPan) localPan.__xenMaterialPanOff = null;
        s.panRef.current = null;
        if (published.panRef?.current === localPan) published.panRef.current = null;
        try {
          localPan?.disconnect();
        } catch {}
      }
      if (s.sourceRef.current === p) {
        try {
          p.disconnect();
        } catch {}
        s.sourceRef.current = null;
        if (published.sourceRef.current === p) published.sourceRef.current = null;
        sV("material-track-source-ended");
      }
      f.__xenEQDevice?.dispose();
      if (s.gainRef.current === f) {
        try {
          f.disconnect();
        } catch {}
        s.gainRef.current = null;
        if (published.gainRef.current === f) published.gainRef.current = null;
        lV("material-track-gain-ended");
      }
    }));
  if (phasePlayer) {
    p.__xenLRF5PhaseDispose = () => phasePlayer.dispose();
    phasePlayer.onFault = () => {
      if (s.tokenRef.current !== l || s.sourceRef.current !== p) return;
      s.tokenRef.current++;
      qA(s);
      $fe({ ...e, forceNativePhase: true }).catch((error) =>
        console.error("[xensonar][material-phase] fallback", error)
      );
    };
    phasePlayer.start(
      {
        ...d,
        bpm: r,
        startAtSec: preflightAt,
        naturalStartSec: natural && !pitchVariant ? natural.start : undefined,
        naturalEndSec: natural && !pitchVariant ? natural.end : undefined
      },
      preflightOffset,
      initialAttack,
      currentVoice.nudgeMode,
      n.id,
      currentVoice.nudgeFeel
    );
    // LOOP-TRIM-LIVE-01: what a later pure trim may change on this running player without a new one.
    if (!pitchVariant && !pcmEdit)
      f.__xenMaterialCrop = {
        player: phasePlayer,
        ctx: t,
        entryId: n.id,
        buffer: c,
        bpm: r,
        timeMode: a,
        syncToBeat: i,
        attApplied: currentVoice.attApplied,
        playbackRate: d.playbackRate,
        loopStartSec: d.loopStartSec,
        loopEndSec: d.loopEndSec
      };
    p.__xenMaterialTransportOff = __XenMaterialVoiceMix.registerTransport(n.id, phasePlayer);
  } else p.start(preflightAt, preflightOffset);
  // Passive L9-DIAG1 playback witness: report effective playback plan for the
  // recorded Session Take (NOT proof that the user heard the same melody).
  if (n.sessionTake) {
    globalThis.__XenLoopRecWitness?.recordPlayback?.({
      ctx: t,
      source: localOutput,
      id: n.id,
      entryId: n.id,
      recordedBpm: n.bpm ?? /** @type {any} */ (n).timing?.bpm ?? null,
      bpm: r,
      materialTimeMode: a,
      playbackRate: d.playbackRate,
      startAtSec: d.startAtSec,
      offsetSec: offset,
      attackPhaseSec: attackPhase,
      phaseEngine: phasePlayer ? "worklet" : "native",
      pitchCents: currentVoice.pitch,
      att: initialAttack,
      nudgeMode: currentVoice.nudgeMode
    });
  }
  const candidateTimeline = {
    entryId: n.id,
    ctx: t,
    bpm: r,
    playbackRate: d.playbackRate,
    duration: d.desiredLoopDurationSec,
    originSec: transportOrigin,
    bars: d.interpretedBars,
    front: (edit?.front ?? 0) * tV(a),
    back: (edit?.back ?? 0) * tV(a),
    startAtSec: liveHandoff
      ? d.startAtSec
      : preservePhase
        ? (previousTimeline.startAtSec ?? previousTimeline.originSec)
        : transportOrigin,
    offsetSec: liveHandoff
      ? liveHandoff.offset
      : preservePhase
        ? (previousTimeline.offsetSec ?? 0)
        : 0
  };
  // The AudioNode outlives React wrappers; it owns its exact musical timeline.
  f.__xenMaterialTimeline = candidateTimeline;
  __XenMaterialLivePhase.register(n.id, f, {
    ctx: t,
    originSec: transportOrigin,
    startAtSec: d.startAtSec,
    duration: d.desiredLoopDurationSec,
    bars: d.interpretedBars,
    bpm: r
  });
  // A newer selection may already have superseded this candidate. Never retire its owner.
  if (published.tokenRef.current !== l || /** @type {string} */ (t.state) === "closed") {
    releaseProbe();
    cV(s);
    return false;
  }
  __xenLRF5MaterialCancelPending(published);
  /** @type {import('../ts/live/materialPlayer').MaterialHandoff} */
  const job = {
    refs: s,
    timer: null,
    cancelled: false,
    entryId: n.id,
    restoreOld: null,
    releaseProbe
  };
  published.__xenLRF5Pending = job;
  const promote = () => {
    if (job.cancelled || published.__xenLRF5Pending !== job) return;
    if (published.tokenRef.current !== l || t.state !== "running") {
      __xenLRF5MaterialCancelPending(published);
      return;
    }
    const old = __xenLRF5MaterialShadow(published, true);
    published.sourceRef.current = s.sourceRef.current;
    published.gainRef.current = s.gainRef.current;
    if (published.pitchRef) published.pitchRef.current = s.pitchRef?.current ?? null;
    if (published.panRef) published.panRef.current = s.panRef?.current ?? null;
    published.__xenMaterialTimeline = candidateTimeline;
    published.__xenLRF5ActiveId = n.id;
    __XenMaterialLivePhase.register(n.id, f, {
      ctx: t,
      originSec: transportOrigin,
      startAtSec: d.startAtSec,
      duration: d.desiredLoopDurationSec,
      bars: d.interpretedBars,
      bpm: r
    });
    job.restoreOld = null;
    published.__xenLRF5Pending = null;
    job.releaseProbe();
    // NEVER dispose the old phase worklet while its contribution is still fading.
    if (old.sourceRef.current || old.gainRef.current) cV(old);
  };
  // Commit on the next live-room bar boundary, never on A/B loop length or loudness.
  // Finish the 24 ms crossfade at B's bar 1; the tiny overlap preserves click safety.
  if (!hasOld) {
    job.timer = setTimeout(
      promote,
      Math.max(0, Math.ceil((d.startAtSec + 0.035 - t.currentTime) * 1000))
    );
  } else {
    const fadeStart = d.syncToBeat ? d.startAtSec - 0.024 : d.startAtSec;
    if (!__xenLRF53Fade(f.gain, t, fadeStart, 0.024, d.gainValue, false)) {
      __xenLRF5MaterialCancelPending(published);
      return false;
    }
    job.restoreOld = __xenLRF5MaterialFadeOld(published, fadeStart, 0.024);
    if (!job.restoreOld) {
      __xenLRF5MaterialCancelPending(published);
      return false;
    }
    // The timer only retires A AFTER the audio-timeline transition is complete.
    job.timer = setTimeout(
      promote,
      Math.max(0, Math.ceil((fadeStart + 0.04 - t.currentTime) * 1000))
    );
  }
  return true;
}
function Xfe() {
  const e = P.useRef(new Map()),
    t = P.useRef(null),
    n = P.useRef(null),
    r = P.useRef(0),
    p = P.useRef(null),
    pitch = P.useRef(null);
  return { cacheRef: e, sourceRef: t, gainRef: n, panRef: p, pitchRef: pitch, tokenRef: r };
}
function qA(e) {
  __xenLRF5MaterialStop(e);
}
 /* Material Pitch P1: each live graph follows its stable material ID directly.
   A knob gesture changes only the processor, never the source/clock/ATT. */
function __xenBindMaterialPitch(/** @type {AudioWorkletNode} */ node, /** @type {string} */ id, mix = __XenMaterialVoiceMix) {
  node.__xenMaterialPitchOff?.();
  let applied = NaN;
  const apply = () => {
    const cents = mix.get(id).pitch - (node.__xenPitchBaseCents || 0);
    if (cents === applied && node.__xenPitchCents === cents) return;
    __XenTimeStablePitch.tune(node, cents);
    if (node.__xenPitchCents === cents) applied = cents;
    const record = globalThis.__XEN_LANE_PITCH_DIAGNOSTICS__?.material?.[id];
    if (record && record.state === "connected") {
      if (node.__xenPitchCents === cents) {
        record.pitchCents = cents;
        record.commandCount = (record.commandCount || 0) + 1;
      } else {
        record.state = "command-failed";
        record.reason = "pitch message was not accepted";
        console.warn("[xensonar][material-pitch] pitch command failed", id);
      }
    }
  };
  node.__xenMaterialPitchOff = mix.subscribe(apply);
  apply();
}
function __xenMaterialSetVoicePitch(/** @type {import('../ts/live/materialPlayer').MaterialPlayerRefs} */ refs, value) {
  const node = refs.pitchRef?.current;
  __XenTimeStablePitch.tune(node, value - (node?.__xenPitchBaseCents || 0));
}
function __xenMaterialSetVoicePan(refs, ctx, /** @type {number} */ value) {
  const node = refs.panRef?.current;
  if (!node || node.context !== ctx || ctx?.state === "closed") return;
  const pan = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0)),
    now = ctx.currentTime;
  __xenSmoothMixParam(node.pan, pan, ctx);
}
/* N3.5: connect each existing material StereoPanner to its own stable voice ID.
   Direct AudioParam automation does not depend on a deferred React repaint and
   does not restart, merge or re-route one of the three independent sources. */
function __xenBindMaterialPan(node, /** @type {string | undefined} */ id, isPrimary = false, mix = __XenMaterialVoiceMix) {
  node.__xenMaterialPanOff?.();
  // Primary Material is controlled by the original menu's Pan owner;
  // auxiliary Material voices use their own existing VoiceMix owners.
  const apply = () =>
    __xenMaterialSetVoicePan(
      { panRef: { current: node } },
      node.context,
      isPrimary ? __XenPan.snapshot().material : mix.get(id).pan
    );
  node.__xenMaterialPanOff = isPrimary ? __XenPan.subscribeLive(apply) : mix.subscribe(apply);
  apply();
}
/* LRF5.2: one published Material Track owner per AudioContext.
   React may remount the primary lane when selection changes. Ownership must
   follow the running source, not the ephemeral component ref. */
const __xenLRF52PrimaryOwners = new WeakMap();
function __xenLRF52AdoptPrimary(ctx, target) {
  const old = __xenLRF52PrimaryOwners.get(ctx);
  if (old && old !== target) {
    if (old.__xenLRF5DisposeTimer !== undefined) {
      clearTimeout(old.__xenLRF5DisposeTimer);
      delete old.__xenLRF5DisposeTimer;
    }
    // The primary's per-render wrappers can point to the EXACT SAME React refs.
    // In that case do not dispose, invalidate or transfer their shared source.
    const shared =
      old.sourceRef.current &&
      old.sourceRef.current === target.sourceRef.current &&
      old.gainRef.current === target.gainRef.current;
    if (shared) {
      __xenLRF52PrimaryOwners.set(ctx, target);
      return;
    }
    old.tokenRef.current += 1;
    __xenLRF5MaterialCancelPending(old);
    // Transfer the ACTIVE audio graph as a single owner. Do not disconnect it.
    if (old.sourceRef.current || old.gainRef.current) {
      if (target.sourceRef.current || target.gainRef.current) cV(target);
      for (const key of ["sourceRef", "gainRef", "pitchRef", "panRef"]) {
        if (old[key] && target[key]) {
          target[key].current = old[key].current;
          old[key].current = null;
        }
      }
      for (const key of ["__xenLRF5ActiveId", "__xenMaterialTimeline"]) {
        target[key] = old[key];
        old[key] = null;
      }
    }
  }
  __xenLRF52PrimaryOwners.set(ctx, target);
}
function Jfe({
  audioCtx: e,
  nexusActive: t,
  materialLoopActive: n,
  selectedLoopMaterial: r,
  quantizeBpm: a,
  materialLoopTimeMode: o,
  materialLoopVolume: i,
  materialLoopSyncToBeat: s,
  refs: l,
  getRhythmBus: c,
  ensureMyzelPostFxRouter: d,
  getForgeSend: p,
  parallelHeadroom: headroom = 1,
  primaryMuted: muted = false,
  voiceMix = null
}) {
  /* LIVE-TEMPO-01: the loop keeps the tempo it started with while a glide runs and when it lands (it glides with the map); a jump restarts it */
  a = __XenLiveTempo.followKey(a);
  // Ordinary mixing controls must not own the loop source or its beat phase.
  // Update synchronously so an asynchronous decoder takes the newest target.
  const voice = __XenMaterialVoiceMix.get(r?.id, /** @type {any} */ (voiceMix));
  const editVersion = __XenRackLiveBarEdits.version(r?.id);
  const pitchVersion = __XenMaterialPitchVariants.version(r?.id);
  const value = muted ? 0 : i * headroom;
  l.__xenMaterialPrimary = true;
  l.__xenMaterialVoiceId = r?.id;
  l.__f35639MaterialVolume = value;
  P.useEffect(() => {
    const gain = l.gainRef.current,
      ctx = e;
    if (!gain || !ctx) return;
    __f49MaterialLevel(gain, ctx, value);
  }, [e, value]);
  P.useEffect(() => __xenMaterialSetVoicePan(l, e, __XenPan.snapshot().material), [e, r?.id]);
  P.useEffect(() => {
    if (l.__xenLRF5ActiveId === r?.id) __xenMaterialSetVoicePitch(l, voice.pitch);
  }, [e, r?.id, voice.pitch]);
  P.useEffect(() => {
    const entry = r,
      ctx = e;
    if (l.__xenLRF5DisposeTimer !== undefined) {
      clearTimeout(l.__xenLRF5DisposeTimer);
      delete l.__xenLRF5DisposeTimer;
    }
    if (!ctx || !t || !n || !entry) {
      const owner = ctx ? __xenLRF52PrimaryOwners.get(ctx) : null;
      if (owner && owner !== l) {
        owner.tokenRef.current++;
        qA(owner);
      }
      if (ctx) __xenLRF52PrimaryOwners.delete(ctx);
      qA(l);
      l.__xenMaterialTimeline = null;
      return;
    }
    __xenLRF52AdoptPrimary(ctx, l);
    let stopped = false;
    l.tokenRef.current += 1;
    __xenLRF5MaterialCancelPending(l);
    const token = l.tokenRef.current;
    $fe({
      ctx,
      entry,
      quantizeBpm: a,
      timeMode: o,
      volume: i,
      syncToBeat: s,
      refs: l,
      liveBarEdit: editVersion > 0,
      getRhythmBus: c,
      ensureMyzelPostFxRouter: d,
      getForgeSend: p
    }).catch((error) => {
      if (!stopped && l.tokenRef.current === token) {
        console.error("[xensonar][material-loop]", error); /* keep previous audible owner */
      }
    });
    return () => {
      stopped = true;
      l.tokenRef.current += 1;
      __xenLRF5MaterialCancelPending(l);
      // React executes the next setup after cleanup during a selection switch;
      // unmount/Power OFF without a successor still retires on the next task.
      l.__xenLRF5DisposeTimer = setTimeout(() => {
        delete l.__xenLRF5DisposeTimer;
        qA(l);
      }, 0);
    };
  }, [e, t, n, r, a, o, s, voice.attApplied, editVersion, pitchVersion]);
}
const __XenMaterialStandalonePreview = (() => {
  let active = null,
    generation = 0;
  const listeners = new Set();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  function stop() {
    generation++;
    const old = active;
    active = null;
    if (!old) return;
    try {
      old.audio?.pause();
      if (old.audio) {
        old.audio.onended = null;
        old.audio.onerror = null;
        old.audio.removeAttribute?.("src");
        old.audio.load?.();
      }
    } catch {}
    if (old.url)
      try {
        URL.revokeObjectURL(old.url);
      } catch {}
    emit();
  }
  async function toggleById(/** @type {string} */ id) {
    if (active?.id === id) {
      stop();
      return "stopped";
    }
    stop();
    if (typeof __XenMetaAudition !== "undefined") __XenMetaAudition.stopExternal();
    const ticket = ++generation,
      /** @type {{ id: string; url: string | null; audio: HTMLAudioElement | null }} */ session = { id, url: null, audio: null };
    active = session;
    emit();
    const current = () => active === session && ticket === generation;
    try {
      await __XenStarterMaterial.ensure({ kind: "material", id });
      if (!current()) return "stopped";
      const blob = bs().entries.find((item) => item.id === id)?.blob;
      if (!blob || typeof blob.size !== "number" || blob.size <= 0) {
        stop();
        return "unavailable";
      }
      const audio = new Audio();
      session.url = URL.createObjectURL(blob);
      session.audio = audio;
      audio.preload = "auto";
      audio.src = session.url;
      audio.loop = false;
      audio.volume = 0.72;
      audio.onended = () => {
        if (current()) stop();
      };
      audio.onerror = () => {
        if (current()) stop();
      };
      await audio.play();
      if (current()) emit();
      return current() ? "playing" : "stopped";
    } catch (error) {
      if (current()) stop();
      throw error;
    }
  }
  return Object.freeze({
    toggleById,
    stop,
    activeId: () => active?.id ?? null,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    canPreview: (/** @type {string} */ id) =>
      !!bs().entries.find((item) => item.id === id)?.blob?.size ||
      __XenStarterMaterial.requested({ kind: "material", id })
  });
})();
