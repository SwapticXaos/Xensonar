const __f52EQNormalizeCache = new WeakMap();
const __f52EQNeutralCurve = Object.freeze(Array(360).fill(0));
function __f52EQNormalize(value) {
  const row = value && typeof value === "object" ? value : {};
  if (__f52EQNormalizeCache.has(row)) return __f52EQNormalizeCache.get(row);
  const clamp = (v, lo, hi, f = 0) =>
    Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : f;
  let normalized;
  if (row.schema === "drum-lane-eq-v2") {
    const source =
      Array.isArray(row.curve) && row.curve.length > 1 ? row.curve : __f52EQNeutralCurve;
    const curve = Array.from({ length: 360 }, (_, i) =>
      clamp(source[Math.round((i * (source.length - 1)) / 359)], -1, 1)
    );
    normalized = {
      schema: "drum-lane-eq-v2",
      enabled: row.enabled === true,
      bands: Math.round(clamp(row.bands, 4, 24, 12)),
      curve
    };
  } else {
    normalized = {
      schema: "drum-lane-eq-v1",
      enabled: row.enabled === true,
      lowDb: clamp(row.lowDb, -12, 12),
      midDb: clamp(row.midDb, -12, 12),
      highDb: clamp(row.highDb, -12, 12)
    };
  }
  __f52EQNormalizeCache.set(row, normalized);
  __f52EQNormalizeCache.set(normalized, normalized);
  return normalized;
}
function __f52EQActive(value) {
  const eq = __f52EQNormalize(value);
  return (
    eq.enabled &&
    (eq.schema === "drum-lane-eq-v2"
      ? eq.curve.some((v) => Math.abs(v) > 1e-6)
      : Math.abs(eq.lowDb) > 1e-6 || Math.abs(eq.midDb) > 1e-6 || Math.abs(eq.highDb) > 1e-6)
  );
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
function __f52EQStaticPlan(rawEq, rate) {
  const eq = __f52EQNormalize(rawEq);
  if (eq.schema !== "drum-lane-eq-v2") return null;
  let rates = __f52EQStaticPlans.get(eq);
  if (!rates) {
    rates = new Map();
    __f52EQStaticPlans.set(eq, rates);
  }
  const sampleRate = Math.max(8000, Math.min(192000, Number(rate) || 48000));
  if (rates.has(sampleRate)) return rates.get(sampleRate);
  const cfg = __XenEQ.clean({
    a: eq.curve,
    b: eq.curve,
    morph: 0,
    enabled: eq.enabled,
    bands: eq.bands,
    mode: "raster",
    low: -36,
    high: 12,
    manualCenters: []
  });
  const plan = __XenEQ.peekPlan(cfg, sampleRate, "drum-lane-static-preview");
  const result = { cfg, plan, filters: plan.filters.slice(0, eq.bands) };
  rates.set(sampleRate, result);
  return result;
}
function __f52EQStaticFilters(eq, rate) {
  const info = __f52EQStaticPlan(eq, rate);
  return info && __f52EQActive(eq) ? info.filters : [];
}
/* Live / OfflineAudioContext Biquad bus uses the SAME filter frequencies,
 * gains and Q as the canonical raster planner. No preview-only EQ. When band
 * count changes, the previous bus is retired outside the audio render thread. */
const __f52DrumEQContexts = new WeakMap();
function __f52DrumEQBus(ctx, master, lane, rawEq, at = 0) {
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
  const filters =
    eq.schema === "drum-lane-eq-v2"
      ? __f52EQStaticFilters(eq, sampleRate)
          .filter((f) => Math.abs(f.gain) > 1e-6)
          .map((f) => ({ type: "peaking", hz: f.frequency, gain: f.gain, q: f.q }))
      : [
          { type: "lowshelf", hz: 160, gain: eq.lowDb, q: null },
          { type: "peaking", hz: 1000, gain: eq.midDb, q: 1 },
          { type: "highshelf", hz: 5000, gain: eq.highDb, q: null }
        ];
  const topology = eq.schema + ":" + filters.length;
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
  const time = Math.max(ctx.currentTime || 0, Number.isFinite(at) ? at : 0),
    maxHz = sampleRate * 0.47;
  filters.forEach((f, index) => {
    const node = bus.nodes[index];
    node.frequency.setValueAtTime(Math.min(maxHz, f.hz), time);
    if (f.q !== null && f.q !== undefined)
      node.Q.setValueAtTime(Math.max(0.1, Math.min(40, f.q || 1)), time);
    node.gain.setValueAtTime(f.gain, time);
  });
  return bus.nodes[0] || master;
}
/* Original RBJ coefficient family extended only to accept the existing
 * canonical plan's peaking Q. With Q=1 the v1 coefficients are unchanged. */
function __f52EQCoefficients(type, freq, db, rate, q = 1) {
  const A = Math.pow(10, db / 40),
    w = (2 * Math.PI * Math.min(freq, rate * 0.47)) / rate,
    cs = Math.cos(w),
    sn = Math.sin(w);
  let b0, b1, b2, a0, a1, a2;
  if (type === "peak") {
    const alpha = sn / (2 * Math.max(0.1, Math.min(40, q)));
    b0 = 1 + alpha * A;
    b1 = -2 * cs;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cs;
    a2 = 1 - alpha / A;
  } else {
    const alpha = (sn / 2) * Math.sqrt(2),
      beta = 2 * Math.sqrt(A) * alpha;
    if (type === "low") {
      b0 = A * (A + 1 - (A - 1) * cs + beta);
      b1 = 2 * A * (A - 1 - (A + 1) * cs);
      b2 = A * (A + 1 - (A - 1) * cs - beta);
      a0 = A + 1 + (A - 1) * cs + beta;
      a1 = -2 * (A - 1 + (A + 1) * cs);
      a2 = A + 1 + (A - 1) * cs - beta;
    } else {
      b0 = A * (A + 1 + (A - 1) * cs + beta);
      b1 = -2 * A * (A - 1 + (A + 1) * cs);
      b2 = A * (A + 1 + (A - 1) * cs - beta);
      a0 = A + 1 - (A - 1) * cs + beta;
      a1 = 2 * (A - 1 - (A + 1) * cs);
      a2 = A + 1 - (A - 1) * cs - beta;
    }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
/* One numerical biquad kernel: synchronous legacy / test fallback AND
 * isolated Worker use the same function body. Chunk boundaries do not reset
 * filter state. Warm-up remains the historical two-pass cyclic contract. */
function* __f52DrumBiquadKernel(channels, banks) {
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
function __f52DrumEQCoefficientsFor(rawEq, rate) {
  const eq = __f52EQNormalize(rawEq);
  if (!__f52EQActive(eq)) return [];
  return eq.schema === "drum-lane-eq-v2"
    ? __f52EQStaticFilters(eq, rate)
        .filter((f) => Math.abs(f.gain) > 1e-6)
        .map((f) => __f52EQCoefficients("peak", f.frequency, f.gain, rate, f.q))
    : [
        ["low", 160, eq.lowDb],
        ["peak", 1000, eq.midDb],
        ["high", 5000, eq.highDb]
      ]
        .filter((row) => Math.abs(row[2]) > 1e-6)
        .map((row) => __f52EQCoefficients(...row, rate));
}
function __f52FilterRawLanePCM(channels, rawEq, rate) {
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
async function __f52DrumEQFallback(tasks, signal) {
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
async function __f52DrumEQWorker(tasks, signal) {
  if (
    typeof Worker !== "function" ||
    typeof Blob !== "function" ||
    typeof URL?.createObjectURL !== "function"
  )
    throw Error("Static Drum EQ Worker unavailable");
  const workerCode = `'use strict';\nconst __f52DrumBiquadKernel=${__f52DrumBiquadKernel.toString()};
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
      const complete = (error, result) => {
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
      worker.onerror = (event) => {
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
async function __f52FinishStaticDrumEQ(buffer, tasks, signal) {
  // One non-realtime EQ render at a time across preview/export/recording.
  // This prevents competing PCM-filter workers from saturating the CPU.
  const previous = __f52StaticDrumEQTail;
  let release;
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

const Z0 = {
    kick: { level: 1, decay: 1, pan: 0, chokeGroup: "none" },
    snare: { level: 1, decay: 1, pan: 0, chokeGroup: "none" },
    hatClosed: { level: 1, decay: 1, pan: -0.12, chokeGroup: "hat" },
    hatOpen: { level: 1, decay: 1, pan: 0.14, chokeGroup: "hat" },
    clap: { level: 1, decay: 1, pan: 0.08, chokeGroup: "none" },
    perc: { level: 1, decay: 1, pan: 0.18, chokeGroup: "none" }
  },
  VH = Object.keys(Z0),
  N2 = (e, t, n) => Math.min(n, Math.max(t, e)),
  O2 = (e, t) => (typeof e == "number" && Number.isFinite(e) ? e : t);
function tm(e) {
  const t = e ?? Z0;
  return Object.fromEntries(VH.map((n) => [n, { ...Z0[n], ...(t?.[n] ?? {}) }]));
}
function yg(e) {
  if (!e || typeof e != "object") return tm();
  const t = e;
  return Object.fromEntries(
    VH.map((n) => {
      const r = Z0[n],
        a = t[n];
      if (!a || typeof a != "object") return [n, { ...r }];
      const o = a,
        i = o.chokeGroup === "hat" ? "hat" : "none";
      return [
        n,
        {
          level: N2(O2(o.level, r.level), 0, 2),
          decay: N2(O2(o.decay, r.decay), 0.25, 2),
          pan: N2(O2(o.pan, r.pan), -1, 1),
          chokeGroup: i,
          muted: o.muted === true,
          eq: __f52EQNormalize(o.eq)
        }
      ];
    })
  );
}
function OT(e) {
  return e.laneSettings?.[e.laneId] ?? Z0[e.laneId];
}
const kI = (e, t, n) => Math.min(n, Math.max(t, e)),
  $he = 1,
  Xhe = 32;
function No(e) {
  return Number.isFinite(e) ? Math.max($he, Math.min(Xhe, Math.round(e))) : 16;
}
function Yhe(e) {
  return Math.max(0.008, Math.min(0.06, 0.36 / Math.max(2, No(e) * 2)));
}
function _S(e) {
  const t = No(e);
  return t <= 1 ? [] : Array.from({ length: t - 1 }, (n, r) => (r + 1) / t);
}
function sl(e, t) {
  const n = No(t);
  if (n <= 1) return [];
  const r = _S(n),
    a = Yhe(n),
    o = Array.isArray(e) ? e.slice(0, n - 1) : [];
  for (; o.length < n - 1;) o.push(r[o.length] ?? 0.5);
  const i = o.map((s, l) => {
    const c = l === 0 ? a : 0,
      d = l === n - 2 ? 1 - a : 1;
    return kI(Number.isFinite(s) ? s : r[l], c, d);
  });
  for (let s = 0; s < i.length; s += 1) {
    const l = s === 0 ? 0 : i[s - 1];
    i[s] = Math.max(i[s], l + a);
  }
  for (let s = i.length - 1; s >= 0; s -= 1) {
    const l = s === i.length - 1 ? 1 : i[s + 1];
    i[s] = Math.min(i[s], l - a);
  }
  return i.map((s, l) => {
    const c = l === 0 ? 0 : i[l - 1],
      d = l === i.length - 1 ? 1 : i[l + 1];
    return kI(s, c + a, d - a);
  });
}
function _T(e, t) {
  return [0, ...sl(t, e), 1];
}
function WA(e, t) {
  const n = No(t),
    r = Math.max(0, Math.min(15, Math.round(e || 0))) / 16;
  return Math.max(0, Math.min(n - 1, Math.floor(r * n + 1e-9)));
}
function Td(e, t, n, r, a = "center") {
  const o = Math.max(1, Math.round(t || 1)),
    i = No(n),
    s = o * i,
    l = Math.max(0, Math.min(s - 1, Math.floor(e || 0))),
    c = Math.max(0, Math.min(o - 1, Math.floor(l / i))),
    d = l % i,
    p = _T(i, r),
    f = p[d] ?? 0,
    b = p[d + 1] ?? 1,
    g = a === "start" ? f : a === "end" ? b : (f + b) * 0.5;
  return (c + g) / o;
}
/* xen-lazy:canonical */
/* Beat-owned sound snapshot: saved in the canonical Drum Config record.
 * No extra localStorage key or persistent DSP graph. Old rows without it stay valid. */
function __xenBeatDrumStyleSafe(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const base = Q9({}),
    number = (name, min, max) =>
      Number.isFinite(value[name]) ? Math.max(min, Math.min(max, value[name])) : base[name];
  if (!["edge", "softness", "air", "snap"].some((key) => Number.isFinite(value[key]))) return null;
  return {
    edge: number("edge", 0, 1),
    softness: number("softness", 0, 1),
    air: number("air", 0, 1),
    snap: number("snap", 0, 1),
    swing: number("swing", 0, 1),
    pan: number("pan", -1, 1),
    decayScale: number("decayScale", 0.2, 3),
    chokeGroup: value.chokeGroup === "hat" ? "hat" : "none"
  };
}
const zT = ["kick", "snare", "hatClosed", "hatOpen", "clap", "perc"],
  Pp = (e, t, n) => Math.min(n, Math.max(t, e)),
  Ip = (e, t) => (typeof e == "number" && Number.isFinite(e) ? e : t);
function Zhe(e, t) {
  if (!e || typeof e != "object") return null;
  const n = e,
    r = n.active !== !1;
  return {
    id: typeof n.id == "string" && n.id.trim() ? n.id : `layer-${t + 1}`,
    active: r,
    kit: typeof n.kit == "string" && n.kit.trim() ? n.kit : void 0,
    levelScale: Pp(Ip(n.levelScale, 1), 0, 2),
    decayScale: Pp(Ip(n.decayScale, 1), 0.2, 3),
    panOffset: Pp(Ip(n.panOffset, 0), -1, 1),
    gradient: Pp(Ip(n.gradient, 0), -1, 1)
  };
}
function PI(e) {
  return {
    laneId: e.laneId,
    stepIndex: e.stepIndex,
    value: Pp(Ip(e.value, 0), 0, 1.25),
    microOffsetRatio: 0,
    probability: 1,
    decayLock: 1,
    toneLock: 1,
    ratchet: 1,
    flam: 0,
    hall: 0,
    layers: [{ id: "primary", active: !0, levelScale: 1, decayScale: 1, panOffset: 0, gradient: 0 }]
  };
}
function WH(e, t, n, r) {
  if (!e || typeof e != "object") return PI({ laneId: t, stepIndex: n, value: r });
  const a = e,
    o = Array.isArray(a.layers) ? a.layers.map((i, s) => Zhe(i, s)).filter(Boolean) : [];
  return {
    laneId: t,
    stepIndex: n,
    value: Pp(Ip(a.value, r), 0, 1.25),
    microOffsetRatio: Pp(Ip(a.microOffsetRatio, 0), -0.45, 0.45),
    probability: Pp(Ip(a.probability, 1), 0, 1),
    decayLock: Pp(Ip(a.decayLock, 1), 0.2, 2),
    toneLock: Pp(Ip(a.toneLock, 1), 0, 1),
    ratchet: Math.round(Pp(Ip(a.ratchet, 1), 1, 4)),
    flam: Pp(Ip(a.flam, 0), 0, 1),
    hall: Pp(Ip(a.hall, 0), 0, 1),
    layers: o.length ? o : PI({ laneId: t, stepIndex: n, value: r }).layers
  };
}
function Sg(e, t = {}) {
  const n = t.laneOrder?.length ? t.laneOrder : zT,
    r = t.laneSteps ?? {},
    a = Math.max(1, Math.round(t.stepCount ?? Math.max(...n.map((s) => r[s]?.length ?? 0), 16)));
  if (!e || typeof e != "object") return {};
  const o = e,
    i = {};
  return (
    n.forEach((s) => {
      const l = o[s];
      if (!l || typeof l != "object") return;
      const c = l,
        d = {};
      (Object.entries(c).forEach(([p, f]) => {
        const b = Math.max(0, Math.min(a - 1, Math.round(Number(p))));
        if (!Number.isFinite(b)) return;
        const g = r[s]?.[b] ?? 0;
        d[b] = WH(f, s, b, g);
      }),
        Object.keys(d).length && (i[s] = d));
    }),
    i
  );
}
function efe(e) {
  if (!e) return {};
  const t = {};
  return (
    Object.keys(e).forEach((n) => {
      const r = e[n];
      r &&
        (t[n] = Object.fromEntries(
          Object.entries(r).map(([a, o]) => [
            Number(a),
            {
              ...o,
              laneId: n,
              stepIndex: Number(a),
              layers: (o.layers ?? []).map((i) => ({ ...i }))
            }
          ])
        ));
    }),
    t
  );
}
function tfe(e, t) {
  const n = Math.max(1, Math.round(t.stepCount || 1)),
    r = Sg(e, { laneOrder: t.laneOrder, stepCount: n }),
    a = {};
  return (
    t.laneOrder.forEach((o) => {
      const i = r[o];
      if (!i) return;
      const s = Object.fromEntries(
        Object.entries(i)
          .filter(([l]) => Number(l) >= 0 && Number(l) < n)
          .map(([l, c]) => [
            Number(l),
            {
              ...c,
              laneId: o,
              stepIndex: Number(l),
              layers: (c.layers ?? []).map((d) => ({ ...d }))
            }
          ])
      );
      Object.keys(s).length && (a[o] = s);
    }),
    a
  );
}
function jT(e) {
  const t = Math.max(1, Math.round(e.bars || 1)),
    n = No(e.segmentsPerBar || Math.round(e.stepCount / t) || 16),
    r = Math.max(n, Math.round(e.stepCount || t * n)),
    a = e.laneOrder?.length ? [...e.laneOrder] : [...zT],
    o = Object.fromEntries(
      a.map((i) => [i, Array.from({ length: r }, (s, l) => e.laneSteps?.[i]?.[l] ?? 0)])
    );
  return {
    presetSource: e.presetSource || "custom",
    globalKit: e.globalKit || "dusty_tape",
    bars: t,
    segmentsPerBar: n,
    segmentMarkers: sl(e.segmentMarkers, n),
    stepCount: r,
    laneOrder: a,
    laneSteps: o,
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    stepPrograms: Sg(e.stepPrograms, { laneOrder: a, laneSteps: o, stepCount: r })
  };
}
function nfe(e, t, n) {
  const r = e.laneSteps[t]?.[n] ?? 0;
  return WH(e.stepPrograms?.[t]?.[n], t, n, r);
}
function GT(e, t) {
  e.laneOrder.forEach((n) => {
    const r = OT({ laneId: n, laneSettings: e.laneSettings });
    (e.laneSteps[n] ?? []).forEach((o, i) => {
      if (o <= 0) return;
      const s = nfe(e, n, i),
        sr = Td(i, e.bars, e.segmentsPerBar, e.segmentMarkers, "start"),
        er = Td(i, e.bars, e.segmentsPerBar, e.segmentMarkers, "end");
      t({
        laneId: n,
        stepIndex: i,
        value: s.value,
        startRatio: sr + s.microOffsetRatio / Math.max(1, e.stepCount),
        stepSpanRatio: Math.max(1e-4, er - sr),
        probability: s.probability,
        decayLock: s.decayLock,
        toneLock: s.toneLock,
        ratchet: s.ratchet ?? 1,
        flam: s.flam ?? 0,
        hall: s.hall ?? 0,
        laneSettings: r,
        kit: e.laneKitOverrides[n],
        layers: s.layers.length ? s.layers : PI({ laneId: n, stepIndex: i, value: s.value }).layers
      });
    });
  });
}
function rfe(e, t, n) {
  const r = ((t.windowStartRatio % 1) + 1) % 1,
    a = ((t.windowEndRatio % 1) + 1) % 1,
    o = a < r || Math.abs(a - r) < 1e-9;
  GT(e, (i) => {
    const s = ((i.startRatio % 1) + 1) % 1;
    (o ? s >= r || s < a : s >= r && s < a) && n({ ...i, startRatio: s });
  });
}
const II = {
  registered: "xensonar:drum-config-registered",
  updated: "xensonar:drum-config-updated",
  deleted: "xensonar:drum-config-deleted"
};
function HT(e, t) {
  return typeof window > "u" || typeof window.dispatchEvent != "function"
    ? !1
    : (window.dispatchEvent(new CustomEvent(II[e], { detail: t })), !0);
}
function o3(e, t) {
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
  return Object.fromEntries(Object.entries(e).map(([t, n]) => [t, [...n]]));
}
function nm(e) {
  const t = Math.max(1, Math.round(e.bars || 1)),
    n = Math.max(
      1,
      Math.min(
        32,
        Math.round(e.segmentsPerBar || (e.stepCount ? Math.round(e.stepCount / t) : 16) || 16)
      )
    ),
    r = Math.max(n, Math.round(e.stepCount || t * n));
  return {
    ...e,
    name: e.name.trim() || "Drum Config",
    presetSource: e.presetSource || "custom",
    drumKit: fg(e.drumKit),
    bars: t,
    segmentsPerBar: n,
    segmentMarkers: Array.isArray(e.segmentMarkers) ? [...e.segmentMarkers] : [],
    stepCount: r,
    laneOrder: [...e.laneOrder],
    laneSteps: VT(e.laneSteps),
    laneKitOverrides: bc(e.laneKitOverrides),
    laneSettings: tm(yg(e.laneSettings)),
    drumStyle: __xenBeatDrumStyleSafe(e.drumStyle),
    stepPrograms: Sg(e.stepPrograms, {
      laneOrder: e.laneOrder,
      laneSteps: e.laneSteps,
      stepCount: r
    }),
    sampleSlots: __f52NormalizeSampleSlots(e.sampleSlots),
    createdAt: Number.isFinite(e.createdAt) ? e.createdAt : Date.now(),
    updatedAt: Number.isFinite(e.updatedAt) ? e.updatedAt : Date.now()
  };
}
function QH(e) {
  return [...e].sort((t, n) => n.updatedAt - t.updatedAt).slice(0, ife);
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
async function UH(e) {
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
async function KH(e) {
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
function ffe(e) {
  if (!vt(e)) return null;
  const t = vt(e.aliases)
    ? Object.fromEntries(
        Object.entries(e.aliases).filter((n) => typeof n[0] == "string" && typeof n[1] == "string")
      )
    : {};
  return {
    orderedIds: Array.isArray(e.orderedIds) ? e.orderedIds.filter((n) => typeof n == "string") : [],
    hiddenIds: Array.isArray(e.hiddenIds) ? e.hiddenIds.filter((n) => typeof n == "string") : [],
    aliases: t
  };
}
function gfe(e, t, n) {
  if (n === "replace" || n === "differential")
    return {
      orderedIds: [...t.orderedIds],
      hiddenIds: [...t.hiddenIds],
      aliases: { ...t.aliases }
    };
  const r = (a) => Array.from(new Set(a.filter(Boolean)));
  return {
    orderedIds: r([...e.orderedIds, ...t.orderedIds]),
    hiddenIds: r([...e.hiddenIds, ...t.hiddenIds]),
    aliases: { ...e.aliases, ...t.aliases }
  };
}
function ZH(e) {
  return vt(e)
    ? {
        entries: Array.isArray(e.entries)
          ? e.entries
              .filter(vt)
              .map((n) =>
                nm({
                  id: typeof n.id == "string" ? n.id : qH(),
                  name: typeof n.name == "string" ? n.name : "Drum Config",
                  presetSource: typeof n.presetSource == "string" ? n.presetSource : "custom",
                  drumKit: fg(n.drumKit),
                  bars: typeof n.bars == "number" ? n.bars : 1,
                  segmentsPerBar: typeof n.segmentsPerBar == "number" ? n.segmentsPerBar : 16,
                  segmentMarkers: Array.isArray(n.segmentMarkers)
                    ? n.segmentMarkers.filter((r) => typeof r == "number" && Number.isFinite(r))
                    : [],
                  stepCount: typeof n.stepCount == "number" ? n.stepCount : 16,
                  laneOrder: Array.isArray(n.laneOrder)
                    ? n.laneOrder.filter((r) => typeof r == "string")
                    : [],
                  laneSteps: vt(n.laneSteps)
                    ? Object.fromEntries(
                        Object.entries(n.laneSteps).map(([r, a]) => [
                          r,
                          Array.isArray(a)
                            ? a.filter((o) => typeof o == "number" && Number.isFinite(o))
                            : []
                        ])
                      )
                    : {},
                  laneKitOverrides: bc(n.laneKitOverrides),
                  laneSettings: tm(yg(n.laneSettings)),
                  stepPrograms: Sg(n.stepPrograms, {
                    laneOrder: Array.isArray(n.laneOrder)
                      ? n.laneOrder.filter((r) => typeof r == "string")
                      : [],
                    laneSteps: vt(n.laneSteps)
                      ? Object.fromEntries(
                          Object.entries(n.laneSteps).map(([r, a]) => [
                            r,
                            Array.isArray(a)
                              ? a.filter((o) => typeof o == "number" && Number.isFinite(o))
                              : []
                          ])
                        )
                      : {},
                    stepCount: typeof n.stepCount == "number" ? n.stepCount : 16
                  }),
                  sampleSlots: __f52NormalizeSampleSlots(n.sampleSlots),
                  createdAt: typeof n.createdAt == "number" ? n.createdAt : Date.now(),
                  updatedAt: typeof n.updatedAt == "number" ? n.updatedAt : Date.now(),
                  sourceWorkspace: typeof n.sourceWorkspace == "string" ? n.sourceWorkspace : void 0
                })
              )
          : [],
        playlist: ffe(e.playlist)
      }
    : null;
}
function bfe(e) {
  return ZH(e);
}
async function yfe() {
  return { entries: await JH(), playlist: Yl() };
}
function _2(e) {
  return (e.name ?? "").trim().toLocaleLowerCase();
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
  const records = e.mode === "replace" ? [] : existing;
  const byId = new Map(records.map((row) => [row.id, row]));
  const byName = new Map(records.map((row) => [_2(row), row]));
  const deletes = e.mode === "replace" ? existing.map((row) => row.id) : [];
  const puts = [];
  let imported = 0,
    skipped = 0,
    replaced = 0;
  for (const item of payload.entries) {
    const byIdentity = byId.get(item.id) ?? null;
    if (e.mode === "merge" && byIdentity) {
      skipped++;
      continue;
    }
    const matched = e.mode === "differential" ? (byIdentity ?? byName.get(_2(item)) ?? null) : null;
    const row = YH({
      ...item,
      id: matched?.id ?? item.id,
      sourceWorkspace: item.sourceWorkspace ?? "workspace-package"
    });
    if (matched) replaced++;
    puts.push(row);
    byId.set(row.id, row);
    byName.set(_2(row), row);
    imported++;
  }
  if (deletes.length || puts.length) {
    await __xenIDBTransaction(
      jw,
      "readwrite",
      (store) => {
        for (const id of deletes) store.delete(id);
        for (const row of puts) store.put(row);
      },
      "Failed to commit drum configuration package atomically"
    );
    // No mutation of in-memory cache before transaction completion.
    for (const id of deletes) zS.add(id);
    for (const row of puts) zS.delete(row.id);
    jS([...byId.values()]);
    for (const id of deletes) HT("deleted", { id });
    for (const row of puts)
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
    importedCount: imported,
    skippedCount: skipped,
    replacedCount: replaced,
    dedupedCount: 0,
    playlistImported
  };
}
async function vfe(e) {
  const { selectedExportedDrumConfig: t } = e;
  if (!t) return !1;
  const n = window.prompt("Rename Drum Configuration", t.name);
  return n == null ? !1 : (await mfe(t.id, { name: n }), !0);
}
async function Afe(e) {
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
  const style = __xenBeatDrumStyleSafe(e.drumStyle);
  return {
    drumConfigMode: "exported",
    drumConfigId: e.id,
    ...xT({ drumKit: e.drumKit, laneKitOverrides: e.laneKitOverrides }),
    ...(style
      ? {
          drumEdge: style.edge,
          drumSoftness: style.softness,
          drumAir: style.air,
          drumSnap: style.snap,
          grooveSwing: style.swing
        }
      : {})
  };
}
function Mfe(e, t) {
  return e.find((n) => n.id === t) ?? null;
}
function wfe(e) {
  const {
    drumConfigMode: t,
    drumConfigId: n,
    selectedExportedDrumConfig: r,
    exportedDrumConfigs: a
  } = e;
  if (t !== "exported" || r) return null;
  if (a.length > 0) {
    const o = a[0]?.id ?? "",
      i = a.find((s) => s.id === o) ?? null;
    return i && o !== n ? Gw(i) : null;
  }
  return { drumConfigMode: "preset", drumConfigId: "" };
}
function Rfe(e) {
  const { deletedId: t, currentDrumConfigId: n, entries: r } = e;
  if (t !== n) return null;
  const a = r.find((i) => i.id !== t)?.id ?? "",
    o = r.find((i) => i.id === a) ?? null;
  return o ? Gw(o) : { drumConfigId: "", drumConfigMode: "preset" };
}
function Cfe(e) {
  return (t) => {
    const n = t.detail;
    if (n?.id && e.currentDrumConfigMode() === "exported" && !e.currentDrumConfigId()) {
      const r = tS().entries.find((a) => a.id === n.id);
      e.updateNParams(r ? Gw(r) : { drumConfigId: n.id });
    }
  };
}
function kfe(e) {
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
function Pfe(e) {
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
function Ife(e) {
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
function Ffe({ drumConfigId: e, drumConfigMode: t, nexusParamsRef: n, updateNParams: r }) {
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
function Tfe(e) {
  const t = Ffe(e);
  return (xfe(), t);
}
const eV = 120;
function tV(e) {
  return e === "double" ? 0.5 : e === "half" ? 2 : 1;
}
function Hw(e, t) {
  const n = Math.max(1, Number(e?.bars) || 1);
  return Math.max(0.25, n * tV(t));
}
function nV(e) {
  return (60 / Math.max(40, e || eV)) * 4;
}
function Lfe(e, t, n) {
  const bars = Number(e?.bars);
  return Number.isFinite(bars) && bars > 0 && bars < 1
    ? nV(n) * bars * tV(t)
    : Math.max(0.25, nV(n) * Hw(e, t));
}
function Bfe() {
  return eV;
}
function Dfe(e) {
  const t = Math.max(0, Number(e) || 0),
    n = Math.round(t * 100) / 100;
  return Number.isInteger(n) ? `${n}` : n.toFixed(2).replace(/\.00$/, "").replace(/0$/, "");
}
const Nfe = 0,
  s3 = 16;
function Ofe(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function _fe(e) {
  return Math.max(40, Number.isFinite(e) && e > 0 ? e : 108);
}
function __xenMaterialLoopPhaseSec(plan, attBeats, bpm, elapsedSourceSec = 0) {
  // ATT is a per-voice cyclic onset shift, not latency on the entire mix.
  // All source loops keep their original loop boundaries, bar count, and playbackRate.
  const span = plan.sourceDurationSec,
    shift =
      -(Number.isFinite(attBeats) ? attBeats : 0) * (60 / Math.max(40, bpm)) * plan.playbackRate;
  return plan.loopStartSec + ((((shift + elapsedSourceSec) % span) + span) % span);
}
function zfe(e) {
  const t = _fe(e.bpm),
    n = sM({
      audioCtx: e.audioCtx,
      bpm: t,
      quantizeGrid: s3,
      currentAnchorSec: Nfe,
      laneId: Gj.MATERIAL_TRACK
    }),
    r = n.quantizeStepSec * s3,
    fractional = Number.isFinite(e.entry?.bars) && e.entry.bars > 0 && e.entry.bars < 1,
    // Fractional material is a musical span, not a new discrete bar count.
    // Preserve the pre-FMB whole-bar path byte-equivalent in plan arithmetic.
    a = fractional ? e.entry.bars * tV(e.timeMode) : Hw(e.entry, e.timeMode),
    o = fractional ? r * a : Math.max(0.25, r * a),
    i = Math.max(0.01, Number.isFinite(e.bufferDurationSec) ? e.bufferDurationSec : 0.01),
    s = Math.max(0, Math.min(i - 0.01, e.entry.loopStartSec ?? 0)),
    l = Math.max(s + 0.01, Math.min(i, e.entry.loopEndSec ?? i)),
    c = Math.max(0.01, l - s),
    requiredRate = c / o,
    supported =
      !fractional ||
      (Number.isFinite(requiredRate) && requiredRate >= 0.125 && requiredRate <= 8 && o >= 0.01),
    unsupportedReason = supported
      ? null
      : `Material Track: ${__xenFormatAudioMaterialBars(e.entry?.bars)} bars needs ${Number.isFinite(requiredRate) ? requiredRate.toFixed(3) : "invalid"}× playback at ${(o * 1e3).toFixed(2)} ms; safe native range is 0.125–8× and >=10 ms`,
    d = Ofe(requiredRate, 0.125, 8),
    p = Math.max(1e-4, e.volume),
    f = e.syncToBeat ? __XenLiveTempo.alignBar(n.audioNowSec + 1e-6, r, t) : n.audioNowSec + 0.01;
  /* LIVE-TEMPO-01: the bar line of the tempo map (classic formula without a ramp) */ return {
    sharedTime: n,
    barDurationSec: r,
    interpretedBars: a,
    desiredLoopDurationSec: o,
    loopStartSec: s,
    loopEndSec: l,
    sourceDurationSec: c,
    playbackRate: d,
    supported,
    unsupportedReason,
    requiredRate,
    gainValue: p,
    startAtSec: f,
    syncToBeat: e.syncToBeat
  };
}
/* TS-MOD-12: materialTrackLifecycleRegistry -> src/ts/runtime/lifecycleRegistries.ts */
const {
  MATERIAL_TRACK_AUDIO_SOURCE_RESOURCE_ID: rV,
  MATERIAL_TRACK_GAIN_NODE_RESOURCE_ID: aV,
  MATERIAL_TRACK_AUDIO_SOURCE_LABEL: oV,
  MATERIAL_TRACK_GAIN_NODE_LABEL: jfe,
  MATERIAL_TRACK_CACHE_ENTRY_LABEL: Gfe,
  safeMaterialEntryLabel: WT,
  materialTrackCacheEntryResourceId: iV,
  registerMaterialTrackCacheEntry: Hfe,
  markMaterialTrackCacheEntryReleased: Vfe,
  markMaterialTrackAllCacheEntriesReleased: Wfe,
  registerMaterialTrackAudioSource: qfe,
  registerMaterialTrackGainNode: Qfe,
  markMaterialTrackAudioSourceReleased: sV,
  markMaterialTrackGainNodeReleased: lV,
  markMaterialTrackPlaybackFailed: Ufe
} = __XenTs_lifecycleRegistries;
/* MIX-PHASE-01: Passive, zero-allocation live WebAudio phase observer for Material Track voices.
   Reads only VSync-smoothed audible audio time + each running voice's exact audio timeline; adds zero AudioNodes. */
const __XenMaterialLivePhase = (() => {
  const active = new Map();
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
    setHeadroom(h) {
      if (Number.isFinite(h) && h > 0) headroom = h;
    },
    headroom: () => headroom,
    register(id, gain, info) {
      if (id && gain) active.set(id, { ...info, gain });
    },
    release(gain) {
      if (!gain) return;
      for (const [id, row] of active) if (row.gain === gain) active.delete(id);
    },
    read(id, attBeats = 0, muted = false, rafMs) {
      const row = id ? active.get(id) : null;
      if (!row || muted || !row.ctx || row.ctx.state !== "running")
        return { state: "idle", progress01: 0, bars: row?.bars || 1 };
      const vc = globalThis.__XenVisualClock;
      const now =
        vc && typeof vc.smoothTime === "function"
          ? vc.smoothTime(row.ctx, rafMs, { audible: true })
          : row.ctx.currentTime;
      if (now < row.startAtSec)
        return { state: "armed", progress01: 0, bars: row.bars, waitSec: row.startAtSec - now };
      const dur = Math.max(1e-4, row.duration || 1);
      const bpm = Math.max(40, row.bpm || 120);
      const elapsed =
        typeof __XenLiveTempo !== "undefined" && typeof __XenLiveTempo.warpElapsed === "function"
          ? __XenLiveTempo.warpElapsed(now, row.originSec, bpm)
          : now - row.originSec;
      const shift = -(Number.isFinite(attBeats) ? attBeats : 0) * (60 / bpm);
      const raw = elapsed + shift;
      const pos = ((raw % dur) + dur) % dur;
      return {
        state: "playing",
        progress01: Math.max(0, Math.min(1, pos / dur)),
        bars: row.bars,
        loopBeats: (dur * bpm) / 60
      };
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
  let cur = null;
  return Object.freeze({
    update(info) {
      if (!info || !info.ctx || !(info.durationSec > 0)) {
        cur = null;
        return;
      }
      cur = { ...info };
    },
    clear(token) {
      if (!cur) return;
      if (token === undefined || cur.token === token) cur = null;
    },
    snapshot: () => cur,
    read(rafMs) {
      if (
        !cur ||
        !cur.ctx ||
        cur.ctx.state !== "running" ||
        !Number.isFinite(cur.anchorSec) ||
        !(cur.durationSec > 0)
      ) {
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
      if (now < cur.anchorSec)
        return {
          state: "armed",
          progress01: 0,
          bars: cur.bars || 1,
          rawBars: cur.rawBars || null,
          waitSec: cur.anchorSec - now
        };
      const dur = Math.max(1e-4, cur.durationSec);
      const bpm = Math.max(40, cur.bpm || 108);
      const elapsed =
        typeof __XenLiveTempo !== "undefined" && typeof __XenLiveTempo.warpElapsed === "function"
          ? __XenLiveTempo.warpElapsed(now, cur.anchorSec, bpm)
          : now - cur.anchorSec;
      const pos = ((elapsed % dur) + dur) % dur;
      return {
        state: "playing",
        progress01: Math.max(0, Math.min(1, pos / dur)),
        bars: cur.bars || 1,
        rawBars: cur.rawBars || null,
        durationSec: dur,
        entryId: cur.entryId || null
      };
    }
  });
})();
/* P9-C1: detach ownership immediately, release the complete captured graph after its fade.
   A replacement voice may already own these refs when the old callback runs. */
function cV(refs) {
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
function __xenLRF5MaterialShadow(refs, copy = false) {
  const wrap = (key) => ({ current: copy ? (refs[key]?.current ?? null) : null });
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
const __xenLRF53CurveUp = Float32Array.from({ length: 33 }, (_, i) => {
  const u = i / 32;
  return u * u * (3 - 2 * u);
});
const __xenLRF53CurveDown = Float32Array.from(__xenLRF53CurveUp, (x) => 1 - x);
function __xenLRF53Fade(param, ctx, at, seconds, level, descending) {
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
function __xenLRF55NextRoomBar(plan, now, minLeadSec = 0.08) {
  const step = plan?.barDurationSec,
    anchor = plan?.sharedTime?.anchorSec ?? 0;
  if (!Number.isFinite(step) || !(step > 0) || !Number.isFinite(anchor) || !Number.isFinite(now))
    return null;
  const earliest = now + Math.max(0.035, minLeadSec);
  if (typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mappedFor(plan?.sharedTime?.bpm))
    return __XenLiveTempo.alignBar(earliest, step, plan.sharedTime.bpm); /* LIVE-TEMPO-01 */
  const barIndex = Math.max(1, Math.ceil((earliest - anchor) / step - 1e-10));
  return anchor + barIndex * step;
}
function __xenLRF5MaterialFadeOld(refs, at, seconds) {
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
function __xenLRF5MaterialCancelPending(refs) {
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
  ctx,
  { source, pitchNode = null, gain, panValue = 0, onPan, eqKey, route }
) {
  source.connect(pitchNode ?? gain);
  if (pitchNode) pitchNode.connect(gain);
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
  cache,
  key,
  buffer,
  maxCount = 16,
  maxBytes = 128 * 1024 * 1024
) {
  if (!cache || !buffer) return buffer;
  cache.delete(key);
  cache.set(key, buffer);
  let bytes = 0;
  for (const b of cache.values()) bytes += (b?.length ?? 0) * (b?.numberOfChannels ?? 1) * 4;
  if (cache.size <= maxCount && bytes <= maxBytes) return buffer;
  for (const [oldKey, oldBuf] of cache) {
    if (oldKey === key) continue;
    if (cache.size <= maxCount && bytes <= maxBytes) break;
    cache.delete(oldKey);
    bytes -= (oldBuf?.length ?? 0) * (oldBuf?.numberOfChannels ?? 1) * 4;
  }
  return buffer;
}
/* LOOP-TRIM-LIVE-01: the take's own loop region (the same clamping as zfe) and a whole-bar trim of it. One source bar = the region / its bars,
   so the playback rate of a trimmed loop is exactly the rate of the whole take (a running player can keep it). */
function __xenMaterialNaturalRegion(entry, duration) {
  const dur = Math.max(0.01, Number.isFinite(duration) ? duration : 0.01),
    start = Math.max(0, Math.min(dur - 0.01, entry?.loopStartSec ?? 0)),
    end = Math.max(start + 0.01, Math.min(dur, entry?.loopEndSec ?? dur));
  return { start, end };
}
function __xenMaterialTrimEntry(entry, trim, natural) {
  const bars = Math.max(1, Math.round(Number(entry.bars) || 1)),
    bar = (natural.end - natural.start) / bars;
  return {
    ...entry,
    bars: trim.bars,
    loopStartSec: natural.start - trim.front * bar,
    loopEndSec: natural.end + trim.back * bar
  };
}
/* LOOP-TRIM-LIVE-01: a pure trim of the material that is playing, on the same running phase player: its loop bounds move at the next bar (the
   bar the old handoff would have used, same phase mapping), the playhead goes on. No new graph, no PCM transfer, no crossfade between two players.
   Anything else changed (tempo, time mode, ATT applied, pitch variant, edited PCM, a pending handoff) → false: the regular handoff runs. */
function __xenMaterialLiveCrop({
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
  const { entries: t, currentId: n, currentActive: r, pendingRegisteredId: a } = e;
  if (e.preserveCurrentId && !a) return { patch: null, clearPendingRegisteredId: !1 };
  if (!t.length)
    return n
      ? { patch: { materialLoopId: "", materialLoopActive: !1 }, clearPendingRegisteredId: !0 }
      : { patch: null, clearPendingRegisteredId: !0 };
  if (n && t.some((i) => i.id === n)) return { patch: null, clearPendingRegisteredId: !1 };
  const o = a ? (t.find((i) => i.id === a)?.id ?? "") : "";
  return {
    patch: { materialLoopId: o || t[0].id, materialLoopActive: r || !!o },
    clearPendingRegisteredId: !!o
  };
}
async function $fe(e) {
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
      if (s.tokenRef.current !== l || t.state === "closed") return false;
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
    n = pitchVariant.entry;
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
  const p = phasePlayer?.node ?? t.createBufferSource(),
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
  const preservePhase =
    previousTimeline?.entryId === n.id &&
    previousTimeline?.ctx === t &&
    Math.abs(previousTimeline.playbackRate - d.playbackRate) < 1e-6 &&
    Math.abs(previousTimeline.duration - d.desiredLoopDurationSec) < 1e-6 &&
    previousTimeline.bpm === r;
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
    __XenTimeStablePitch.ensure &&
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
  const preflightAt = hasOld ? Math.max(t.currentTime + 0.012, d.startAtSec - 0.25) : d.startAtSec;
  const preflightOffset =
    preflightAt < d.startAtSec
      ? d.loopStartSec +
        ((((offset - d.loopStartSec - (d.startAtSec - preflightAt) * d.playbackRate) %
          d.sourceDurationSec) +
          d.sourceDurationSec) %
          d.sourceDurationSec)
      : offset;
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
      s.panRef.current = pan;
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
      recordedBpm: n.bpm ?? n.timing?.bpm ?? null,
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
  if (published.tokenRef.current !== l || t.state === "closed") {
    releaseProbe();
    cV(s);
    return false;
  }
  __xenLRF5MaterialCancelPending(published);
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
function Yfe(e) {
  ((e.tokenRef.current += 1),
    qA(e),
    Wfe(e.cacheRef.current, "material-loop-runtime-boundary-cache-cleared"),
    e.cacheRef.current.clear());
} /* Material Pitch P1: each live graph follows its stable material ID directly.
   A knob gesture changes only the processor, never the source/clock/ATT. */
function __xenBindMaterialPitch(node, id, mix = __XenMaterialVoiceMix) {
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
function __xenMaterialSetVoicePitch(refs, value) {
  const node = refs.pitchRef?.current;
  __XenTimeStablePitch.tune(node, value - (node?.__xenPitchBaseCents || 0));
}
function __xenMaterialSetVoicePan(refs, ctx, value) {
  const node = refs.panRef?.current;
  if (!node || node.context !== ctx || ctx?.state === "closed") return;
  const pan = Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0)),
    now = ctx.currentTime;
  __xenSmoothMixParam(node.pan, pan, ctx);
}
/* N3.5: connect each existing material StereoPanner to its own stable voice ID.
   Direct AudioParam automation does not depend on a deferred React repaint and
   does not restart, merge or re-route one of the three independent sources. */
function __xenBindMaterialPan(node, id, isPrimary = false, mix = __XenMaterialVoiceMix) {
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
  const voice = __XenMaterialVoiceMix.get(r?.id, voiceMix);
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
  async function toggleById(id) {
    if (active?.id === id) {
      stop();
      return "stopped";
    }
    stop();
    if (typeof __XenMetaAudition !== "undefined") __XenMetaAudition.stopExternal();
    const ticket = ++generation,
      session = { id, url: null, audio: null };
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
    canPreview: (id) =>
      !!bs().entries.find((item) => item.id === id)?.blob?.size ||
      __XenStarterMaterial.requested({ kind: "material", id })
  });
})();
