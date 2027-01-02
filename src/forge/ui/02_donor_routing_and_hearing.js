/** Cold Forge audition ownership. Selection is explicit; no raw/canvas import. */
function __createDonorRoutingF317(runtime, /** @type {SeamlessLoopPlayer} */ rawPlayer, /** @type {g5e} */ engine) {
  let serial = 0,
    invoking = 0,
    state = { phase: "idle", activeId: null, sourceRevision: -1, draftId: "", message: "" };
  const listeners = new Set(),
    publish = (patch) => {
      state = { ...state, ...patch };
      for (const fn of [...listeners]) fn();
    };
  const key = "xensonar:forge:active-library-donor:v1";
  let remembered = null;
  try {
    remembered = JSON.parse(localStorage.getItem(key) || "null");
  } catch {}
  const sourceKey = () => __F341Workbench.sourceKey(runtime.getSnapshot().source);
  const originalStop = runtime.stop.bind(runtime),
    originalCarrier = runtime.selectCarrier.bind(runtime);
  runtime.selectCarrier = () => {
    rawPlayer.stop();
    if (state.phase !== "idle") {
      serial++;
      originalStop();
      publish({ phase: "idle", message: "Donor activation cancelled." });
    }
    return originalCarrier();
  };
  const stopAudio = () => {
    rawPlayer.stop();
    originalStop();
    engine.stop();
    globalThis.__XenWaveUIW01?.stopAllAudio?.();
  };
  runtime.stop = () => {
    rawPlayer.stop();
    if (!invoking && state.phase !== "idle") {
      serial++;
      publish({ phase: "idle", message: "Donor activation cancelled." });
    }
    originalStop();
  };
  runtime.subscribe(() => {
    const s = runtime.getSnapshot();
    if (state.phase !== "idle") return;
    if (
      s.model &&
      s.source &&
      remembered?.sourceKey === sourceKey() &&
      (state.activeId !== remembered.id || state.sourceRevision !== s.sourceRevision)
    )
      publish({
        activeId: remembered.id,
        draftId: remembered.id,
        sourceRevision: s.sourceRevision,
        message: ""
      });
    else if (state.activeId && s.sourceRevision !== state.sourceRevision)
      publish({ activeId: null, draftId: "", sourceRevision: -1, message: "" });
  });
  return {
    version: "donor-routing-f3.17",
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    getSnapshot: () => state,
    activeId() {
      const s = runtime.getSnapshot();
      return s.source && s.model && s.sourceRevision === state.sourceRevision
        ? state.activeId
        : null;
    },
    lastId() {
      return remembered?.id ?? null;
    },
    setDraft(id) {
      publish({ draftId: id, message: "" });
    },
    beginRead(phase) {
      stopAudio();
      const ticket = ++serial;
      publish({
        phase,
        message:
          phase === "preview-loading" ? "Loading saved donor sample …" : "Loading donor source …"
      });
      return ticket;
    },
    finishRead(ticket) {
      if (ticket === serial) {
        const s = runtime.getSnapshot();
        publish({
          phase: "idle",
          message: "",
          ...(s.sourceRevision !== state.sourceRevision
            ? { activeId: null, draftId: "", sourceRevision: -1 }
            : {})
        });
      }
    },
    begin(id) {
      stopAudio();
      const ticket = ++serial;
      publish({ phase: "applying", draftId: id, message: "Preparing donor timbre …" });
      return ticket;
    },
    current: (ticket) => ticket === serial,
    async invoke(ticket, fn) {
      if (ticket !== serial) throw new DOMException("Donor selection superseded.", "AbortError");
      invoking++;
      try {
        return await fn();
      } finally {
        invoking--;
      }
    },
    applied(ticket, id) {
      if (ticket !== serial) return false;
      const s = runtime.getSnapshot();
      if (!s.source || !s.model) return false;
      remembered = { id, sourceKey: sourceKey() };
      try {
        localStorage.setItem(key, JSON.stringify(remembered));
      } catch {}
      publish({
        phase: "idle",
        activeId: id,
        sourceRevision: s.sourceRevision,
        draftId: id,
        message: "Donor timbre activated."
      });
      return true;
    },
    failed(ticket, error) {
      if (ticket === serial)
        publish({
          phase: "idle",
          message:
            error?.name === "AbortError"
              ? "Donor activation cancelled."
              : "Error: " + String(error?.message ?? error)
        });
    },
    cancel() {
      serial++;
      publish({ phase: "idle", message: "Preview stopped." });
      stopAudio();
    },
    async guardExport(render) {
      if (state.phase !== "idle" || runtime.getSnapshot().phase === "analyzing")
        throw Error("Donor selection is still being prepared.");
      const before = runtime.getSnapshot(),
        s = pe.getState();
      const stamp = [
        before.selected,
        before.sourceRevision,
        before.modelRevision,
        s.renderVersion,
        s.materialExport.bars,
        s.materialExport.bpm,
        s.materialExport.rootHz,
        s.sourceAsset,
        s.sourcePreviewMode,
        s.carrierIntegralSelection,
        s.carrierIntegralSynthLab,
        s.carrierIntegralHarmonicXplore,
        s.waveformMix,
        s.synthMode
      ];
      const blob = await render();
      const after = runtime.getSnapshot(),
        t = pe.getState();
      const current = [
        after.selected,
        after.sourceRevision,
        after.modelRevision,
        t.renderVersion,
        t.materialExport.bars,
        t.materialExport.bpm,
        t.materialExport.rootHz,
        t.sourceAsset,
        t.sourcePreviewMode,
        t.carrierIntegralSelection,
        t.carrierIntegralSynthLab,
        t.carrierIntegralHarmonicXplore,
        t.waveformMix,
        t.synthMode
      ];
      if (state.phase !== "idle" || stamp.some((v, i) => v !== current[i]))
        throw Error(
          "Listening mode or figure changed during rendering. Please send the current listening mode again."
        );
      return blob;
    }
  };
}

function __donorSampleBufferF317(/** @type {AudioContext} */ context, /** @type {Xen.SourceAsset} */ source, isCancelled = () => false) {
  if (isCancelled()) throw new DOMException("Donor preview cancelled.", "AbortError");
  const sr = source.sampleRate,
    start = Math.floor(source.importStartSec * sr),
    length = Math.min(source.monoSamples.length - start, Math.round(source.importDurationSec * sr));
  if (!(Number.isFinite(sr) && Number.isInteger(start) && start >= 0 && length > 0))
    throw Error("The active donor mask is invalid.");
  const stereo =
    source.leftSamples && source.rightSamples && source.leftSamples !== source.rightSamples;
  const buffer = context.createBuffer(stereo ? 2 : 1, length, sr);
  buffer.copyToChannel(
    /** @type {Float32Array} */ (stereo ? source.leftSamples : source.monoSamples).subarray(start, start + length),
    0
  );
  if (stereo) buffer.copyToChannel(/** @type {Float32Array} */ (source.rightSamples).subarray(start, start + length), 1);
  return buffer;
}
const __ForgeDonorRoutingF317 = __createDonorRoutingF317(Vt, Id, xt);
/* DONOR-PAINT-01: canonical bridge to the Donor Library and active Forge Donor (Use as Donor / Extract Timbre / Dual Donor hybrids) — single source of truth, no duplicate state */
const __xenActiveDonorSnapshot = () => {
  const snap = Vt.getSnapshot(),
    src = snap?.source,
    activeId = __ForgeDonorRoutingF317.activeId();
  const hasPcm = !!(
    src &&
    Number(src.sampleRate) > 0 &&
    (src.monoSamples?.length || src.leftSamples?.length)
  );
  if (!hasPcm)
    return activeId
      ? {
          id: activeId,
          key: "lib:" + activeId,
          sourceRevision: snap?.sourceRevision ?? -1,
          name: null,
          startSec: 0,
          durationSec: 0,
          source: null
        }
      : null;
  const startSec = Math.max(0, Number(src.importStartSec) || 0);
  const durationSec =
    Number(src.importDurationSec) > 0
      ? Number(src.importDurationSec)
      : Number(src.originalDuration) || 0;
  const name = String(src.fileName || "Active Forge Donor").replace(/\.[^.]+$/, "");
  const key = activeId ? "lib:" + activeId : "forge:" + __F341Workbench.sourceKey(src);
  return {
    id: activeId || null,
    key,
    sourceRevision: snap.sourceRevision,
    name,
    startSec,
    durationSec,
    source: src
  };
};
globalThis.__XenDonorAccess = Object.freeze({
  list: () => __DonorLibraryF36.donorLibrary.list(),
  load: (id) => __DonorLibraryF36.donorLibrary.load(id),
  lastId: () => __ForgeDonorRoutingF317.activeId() || __ForgeDonorRoutingF317.lastId(),
  active: __xenActiveDonorSnapshot,
  subscribe(fn) {
    if (typeof fn !== "function") return () => {};
    let lastSig = "";
    const emit = () => {
      const cur = __xenActiveDonorSnapshot();
      const sig = cur ? `${cur.key}|${cur.sourceRevision}|${cur.source ? 1 : 0}` : "";
      if (sig === lastSig) return;
      lastSig = sig;
      fn(cur);
    };
    const a = Vt.subscribe(emit),
      b = __ForgeDonorRoutingF317.subscribe(emit);
    return () => {
      a();
      b();
    };
  },
  openLibrary() {
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("xensonar:forge:donor-library-toggle"));
  },
  /* DONOR-PAINT-04: the way back — a place of a song (PCM) becomes a new Donor Library entry (whole buffer = the donor mask) */
  async save(name, { channels, sampleRate, label }) {
    const L = channels[0],
      R = channels[1] || null,
      n = L.length,
      dur = n / sampleRate;
    const asset = {
      channelCount: R ? 2 : 1,
      leftSamples: L,
      rightSamples: R || undefined,
      monoSamples: R ? Float32Array.from(L, (v, i) => (v + R[i]) / 2) : L,
      sampleRate,
      durationSec: dur,
      originalDuration: dur,
      fileName: String(label || name || "Song capture") + ".wav"
    };
    const entry = await __DonorLibraryF36.donorLibrary.save(name, "song capture", {
      source: {
        label: asset.fileName,
        durationSec: dur,
        sampleRate,
        channelCount: asset.channelCount,
        sourceAsset: asset
      },
      selection: {
        fineLoopRange: { startSec: 0, durationSec: dur },
        detailViewport: { startSec: 0, durationSec: dur }
      },
      readMode: "hybrid",
      sourceAdapterId: "local-file"
    });
    if (typeof window !== "undefined")
      try {
        window.dispatchEvent(new Event("xensonar:donor-library-changed"));
      } catch {}
    return entry;
  },
  /* DONOR-EXTRACT-01: directly activates a spectrally isolated PCM clip as the live Forge Carrier Donor without leaving the Wave Editor */
  async activate(name, { channels, sampleRate, label }) {
    const L = channels[0],
      R = channels[1] || null,
      n = L.length,
      dur = n / sampleRate;
    const fileName = String(label || name || "Spectral Extract").replace(/\.wav$/i, "") + ".wav";
    const mono = R ? Float32Array.from(L, (v, i) => (v + R[i]) / 2) : L;
    const asset = {
      channelCount: R ? 2 : 1,
      leftSamples: L,
      rightSamples: R || undefined,
      monoSamples: mono,
      sampleRate,
      durationSec: dur,
      originalDuration: dur,
      importStartSec: 0,
      importDurationSec: dur,
      fileName
    };
    const ticket = Vt.beginReplacement(asset);
    try {
      const model = await kE(asset, () => Vt.getSnapshot().generation !== ticket);
      if (Vt.getSnapshot().generation !== ticket) return false;
      if (!Vt.commitExtraction(ticket, asset, model)) return false;
      pe.getState().setSpectralEmbodimentSourceAsset(asset);
      try {
        __F341Workbench?.sourceChanged?.(asset);
      } catch {}
      try {
        pe.getState().setCarrierDonorV2DonorUseMode?.("timbre_projection");
      } catch {}
      try {
        Vt.selectDonor();
      } catch {}
      return true;
    } catch (err) {
      if (Vt.getSnapshot().generation === ticket) Vt.failExtraction(ticket, err);
      throw err;
    }
  }
});
const __rawStopF317 = Id.stop.bind(Id),
  __rawPlayF317 = Id.playLoop.bind(Id),
  __rawPlayOnceF317 = Id.playOnceFrom.bind(Id);
Id.stop = () => {
  __rawStopF317();
  window.dispatchEvent(new Event("xensonar:forge:raw-preview-state"));
};
Id.playLoop = async (...args) => {
  Vt.stop();
  xt.stop();
  globalThis.__XenWaveUIW01?.stopAllAudio?.();
  const ok = await __rawPlayF317(...args);
  window.dispatchEvent(new Event("xensonar:forge:raw-preview-state"));
  return ok;
};
Id.playOnceFrom = async (...args) => {
  Vt.stop();
  xt.stop();
  globalThis.__XenWaveUIW01?.stopAllAudio?.();
  const ok = await __rawPlayOnceF317(...args);
  window.dispatchEvent(new Event("xensonar:forge:raw-preview-state"));
  return ok;
};
const __proofBufferF317 = xt.renderDonorProofToBuffer.bind(xt);
xt.renderDonorProofToBuffer = async (source, model, kind, isCancelled, progress) =>
  kind === "sample"
    ? __donorSampleBufferF317(xt.getContext(), source, isCancelled)
    : __proofBufferF317(source, model, kind, isCancelled, progress);

/* xen-lazy:lab */

/* xen-lazy:lab */
function T6e(/** @type {Float64Array} */ e, /** @type {Float64Array} */ t) {
  const fft = globalThis.__XenFFT;
  if (!fft || typeof fft.fft !== "function") {
    throw new Error("Canonical __XenFFT primitive is not available.");
  }
  fft.fft(e, t, false, false);
}
function L6e(/** @type {number} */ e) {
  if (globalThis.__XenFFT && typeof globalThis.__XenFFT.nextPowerOfTwo === "function") {
    return globalThis.__XenFFT.nextPowerOfTwo(e);
  }
  let t = 1;
  for (; t < e;) t <<= 1;
  return t;
}
function B6e(/** @type {number} */ e) {
  const t = new Float64Array(e);
  for (let n = 0; n < e; n++) t[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (e - 1)));
  return t;
}
function D6e(/** @type {Float32Array} */ e, /** @type {number} */ t, n = 2048, r = 512) {
  const a = L6e(n),
    o = Math.floor((e.length - n) / r) + 1,
    i = B6e(n),
    s = [],
    l = new Float64Array(a),
    c = new Float64Array(a);
  for (let d = 0; d < o; d++) {
    const p = d * r;
    (l.fill(0), c.fill(0));
    for (let b = 0; b < n; b++) l[b] = e[p + b] * i[b];
    T6e(l, c);
    const f = new Float64Array(a / 2 + 1);
    for (let b = 0; b <= a / 2; b++) f[b] = Math.sqrt(l[b] * l[b] + c[b] * c[b]);
    s.push(f);
  }
  return { magnitudes: s, fftSize: a, hopSize: r, numFrames: o, sampleRate: t };
}
function z_(e, /** @type {number} */ t) {
  const n = Math.floor(t / 2),
    r = new Array(e.length),
    a = [];
  for (let o = 0; o < e.length; o++) {
    a.length = 0;
    for (let i = o - n; i <= o + n; i++) {
      const s = Math.max(0, Math.min(e.length - 1, i));
      a.push(e[s]);
    }
    (a.sort((i, s) => i - s), (r[o] = a[Math.floor(a.length / 2)]));
  }
  return r;
}
function N6e(e, t = 17, n = 17) {
  const { magnitudes: r, numFrames: a } = e;
  if (a < 4) return r;
  const o = r[0].length,
    i = [];
  for (let d = 0; d < a; d++) i.push(new Array(o).fill(0));
  for (let d = 0; d < o; d++) {
    const p = [];
    for (let b = 0; b < a; b++) p.push(r[b][d]);
    const f = z_(p, t);
    for (let b = 0; b < a; b++) i[b][d] = f[b];
  }
  const s = [];
  for (let d = 0; d < a; d++) {
    const p = [];
    for (let f = 0; f < o; f++) p.push(r[d][f]);
    s.push(z_(p, n));
  }
  const l = [],
    c = 1e-10;
  for (let d = 0; d < a; d++) {
    const p = new Float64Array(o);
    for (let f = 0; f < o; f++) {
      const b = i[d][f],
        g = s[d][f],
        y = (g * g) / (b * b + g * g + c);
      p[f] = r[d][f] * y;
    }
    l.push(p);
  }
  return l;
}
function O6e(e, t = !0) {
  const { fftSize: n, hopSize: r, numFrames: a, sampleRate: o } = e;
  if (a < 4)
    return { onsetTimes: [], onsetStrengths: [], odf: new Float64Array(0), odfRate: o / r };
  const i = t ? N6e(e) : e.magnitudes,
    s = o / n,
    l = Math.min(Math.floor(300 / s), n / 2),
    c = Math.min(Math.floor(3e3 / s), n / 2),
    d = Math.min(Math.floor(16e3 / s), n / 2),
    g = [
      { start: Math.max(1, Math.floor(20 / s)), end: l, weight: 2 },
      { start: l, end: c, weight: 1 },
      { start: c, end: d, weight: 0.5 }
    ],
    y = g.length,
    x = new Float64Array(a);
  for (let w = 1; w < a; w++)
    for (let R = 0; R < y; R++) {
      const k = g[R];
      let I = 0,
        E = 0;
      const F = k.end - k.start;
      if (F <= 0) continue;
      for (let B = k.start; B < k.end; B++) {
        const O = i[w][B],
          T = i[w - 1][B],
          _ = Math.log1p(O * 100),
          G = Math.log1p(T * 100),
          j = _ - G;
        (j > 0 && (I += j), (E += O));
      }
      const L = E > 0 ? F / (E + 1e-10) : 1;
      x[w] += I * L * k.weight;
    }
  const A = o / r,
    { times: M, strengths: v } = _6e(x, A, 0.06);
  return { onsetTimes: M, onsetStrengths: v, odf: x, odfRate: A };
}
function _6e(/** @type {Float64Array} */ e, /** @type {number} */ t, n = 0.06) {
  const r = [],
    a = [],
    o = Math.max(4, Math.round(t * 0.12)),
    i = Math.round(n * t);
  let s = 0,
    l = 0;
  for (let b = 0; b < e.length; b++) ((s += e[b]), e[b] > l && (l = e[b]));
  s /= e.length;
  const c = s + (l - s) * 0.08;
  let d = -1 / 0;
  for (let b = o; b < e.length - o; b++) {
    const g = [];
    for (let M = b - o; M <= b + o; M++) g.push(e[M]);
    g.sort((M, v) => M - v);
    const y = g[Math.floor(g.length / 2)];
    let x = 0;
    for (const M of g) x += M;
    x /= g.length;
    const A = Math.max(y * 1.8 + x * 0.5, c);
    e[b] > A &&
      e[b] >= e[b - 1] &&
      e[b] >= e[b + 1] &&
      e[b] >= e[b - 2] &&
      b - d >= i &&
      (r.push(b / t), a.push(e[b]), (d = b));
  }
  const p = a.length > 0 ? Math.max(...a) : 1,
    f = a.map((b) => b / (p + 1e-10));
  return { times: r, strengths: f };
}
function z6e(/** @type {number[]} */ e, /** @type {number[]} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  const o = Math.floor((r - n) / 0.25) + 1,
    i = new Float64Array(o);
  if (e.length < 3) return { bpm: 120, score: 0 };
  const s = Math.min(e.length, 16);
  for (let b = 0; b < e.length; b++)
    for (let g = b + 1; g < Math.min(b + s, e.length); g++) {
      const y = e[g] - e[b];
      if (y <= 0) continue;
      const x = (t[b] + t[g]) / 2;
      for (let A = 1; A <= 8; A++) {
        const M = (60 * A) / y;
        if (M >= n && M <= r) {
          const v = Math.round((M - n) / 0.25);
          if (v >= 0 && v < o)
            for (let R = -6; R <= 6; R++) {
              const k = v + R;
              if (k >= 0 && k < o) {
                const I = Math.exp(-(R * R) / 8) / A;
                i[k] += I * x;
              }
            }
        }
      }
    }
  let l = 0,
    c = 0;
  for (let b = 0; b < o; b++) i[b] > l && ((l = i[b]), (c = b));
  const d = t$(i, c, 0.25) + n;
  let p = 0;
  for (let b = 0; b < o; b++) p += i[b];
  p /= o;
  const f = p > 0 ? Math.min(1, (l - p) / (l + 0.001)) : 0;
  return { bpm: d, score: f };
}
function e$(/** @type {Float64Array} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  if (e.length < 32) return { bpm: 120, score: 0 };
  const a = Math.floor((60 / r) * t),
    o = Math.ceil((60 / n) * t),
    i = Math.min(o, Math.floor(e.length / 2));
  if (a >= i) return { bpm: 120, score: 0 };
  let s = 0;
  for (let x = 0; x < e.length; x++) s += e[x];
  s /= e.length;
  const l = new Float64Array(e.length);
  for (let x = 0; x < e.length; x++) l[x] = e[x] - s;
  const c = new Float64Array(i + 1);
  for (let x = a; x <= i; x++) {
    let A = 0,
      M = 0;
    for (let v = 0; v < l.length - x; v++) ((A += l[v] * l[v + x]), M++);
    c[x] = M > 0 ? A / M : 0;
  }
  let d = -1 / 0,
    p = a;
  for (let x = a; x <= i; x++) {
    let A = 1;
    for (const w of [2, 3]) {
      const R = x * w;
      R <= i && c[R] > 0 && c[x] > 0 && (A += 0.2 * (c[R] / c[x]));
    }
    const M = Math.round(x / 2);
    M >= a && c[M] > 0 && c[x] > 0 && (A += 0.15 * (c[M] / c[x]));
    const v = c[x] * A;
    v > d && ((d = v), (p = x));
  }
  let f = p;
  if (p > a && p < i) {
    const x = c[p - 1],
      A = c[p],
      M = c[p + 1],
      v = 2 * (2 * A - x - M);
    Math.abs(v) > 1e-10 && (f = p + (x - M) / v);
  }
  const b = (60 * t) / f;
  let g = 0;
  for (let x = a; x <= i; x++) g += c[x];
  g /= i - a + 1;
  const y = g > 0 ? Math.min(1, (c[p] - g) / (c[p] + 0.001)) : 0;
  return { bpm: b, score: y };
}
function j6e(/** @type {Float64Array} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  if (e.length < 32) return { bpm: 120, score: 0 };
  const a = 0.5,
    o = Math.floor((r - n) / a) + 1,
    i = new Float64Array(o);
  for (let f = 0; f < o; f++) {
    const g = (60 / (n + f * a)) * t;
    let y = 0;
    for (let x = 1; x <= 4; x++) {
      const A = g * x;
      if (A >= e.length / 2) break;
      let M = 0,
        v = 0;
      for (let w = 0; w < e.length; w++) {
        const R = (w % A) / A,
          k = Math.cos(2 * Math.PI * R);
        k > 0 && ((M += e[w] * k), v++);
      }
      v > 0 && (y += M / v / x);
    }
    i[f] = y;
  }
  let s = -1 / 0,
    l = 0;
  for (let f = 0; f < o; f++) i[f] > s && ((s = i[f]), (l = f));
  const c = t$(i, l, a) + n;
  let d = 0;
  for (let f = 0; f < o; f++) d += i[f];
  d /= o;
  const p = d > 0 ? Math.min(1, (s - d) / (s + 0.001)) : 0;
  return { bpm: Math.max(n, Math.min(r, c)), score: p };
}
function G6e(/** @type {Float32Array} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number} */ r) {
  const a = Math.round(t * 0.02),
    o = Math.round(t * 0.04),
    i = Math.floor((e.length - o) / a);
  if (i < 32) return { bpm: 120, score: 0 };
  const s = new Float64Array(i);
  for (let g = 0; g < i; g++) {
    const y = g * a;
    let x = 0;
    for (let A = 0; A < o && y + A < e.length; A++) x += e[y + A] * e[y + A];
    s[g] = Math.sqrt(x / o);
  }
  const l = Math.max(1, Math.round((0.1 * t) / a)),
    c = new Float64Array(i);
  let d = 0;
  for (let g = 0; g < i; g++)
    ((d += s[g]), g >= l && (d -= s[g - l]), (c[g] = d / Math.min(g + 1, l)));
  const p = new Float64Array(i);
  for (let g = 1; g < i; g++) p[g] = Math.max(0, c[g] - c[g - 1]);
  const f = t / a,
    b = e$(p, f, n, r);
  return { bpm: b.bpm, score: b.score * 0.85 };
}
function t$(/** @type {Float64Array} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  if (t <= 0 || t >= e.length - 1) return t * n;
  const r = e[t - 1],
    a = e[t],
    o = e[t + 1],
    i = 2 * (2 * a - r - o);
  if (Math.abs(i) < 1e-10) return t * n;
  const s = (r - o) / i;
  return (t + s) * n;
}
function H6e(/** @type {number} */ e, /** @type {number[]} */ t, /** @type {number[]} */ n, r = 80, a = 160) {
  let o = e;
  for (; o < r && o * 2 <= 300;) o *= 2;
  for (; o > a && o / 2 >= 30;) o /= 2;
  if (t.length > 4) {
    const i = [e, e * 2, e / 2, (e * 3) / 2, (e * 2) / 3].filter((c) => c >= 40 && c <= 300);
    let s = -1,
      l = o;
    for (const c of i) {
      const d = 60 / c;
      let p = 0;
      for (let f = 1; f < t.length; f++) {
        const g = (t[f] - t[f - 1]) / d,
          y = Math.round(g);
        if (y > 0 && y <= 8) {
          const x = Math.abs(g - y),
            A = (n[f] + n[f - 1]) / 2;
          p += Math.exp(-x * x * 50) * A;
        }
      }
      (c >= r && c <= a && (p *= 1.2), p > s && ((s = p), (l = c)));
    }
    o = l;
  }
  return o;
}
function V6e(/** @type {Float64Array} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number[]} */ r, /** @type {number[]} */ a) {
  const o = (60 / n) * t,
    i = o * 4;
  if (i <= 0 || e.length < i) return 0;
  const s = Math.min(128, Math.floor(i));
  let l = 0,
    c = -1 / 0;
  for (let d = 0; d < s; d++) {
    const p = (d / s) * i;
    let f = 0;
    for (let b = p; b < e.length; b += o) {
      const g = Math.round(b);
      if (g >= 0 && g < e.length)
        for (let y = -3; y <= 3; y++) {
          const x = g + y;
          x >= 0 && x < e.length && (f += e[x] * Math.exp(-y * y * 0.5));
        }
    }
    for (let b = p; b < e.length; b += i) {
      const g = Math.round(b);
      g >= 0 && g < e.length && (f += e[g] * 0.5);
    }
    for (let b = 0; b < r.length; b++) {
      const y = r[b] * t - p;
      if (y < 0) continue;
      const x = Math.round(y / o) * o;
      Math.abs(y - x) / o < 0.15 && (f += a[b] * 2);
    }
    f > c && ((c = f), (l = d));
  }
  return (l / s) * (i / t);
}
function W6e(/** @type {number[]} */ e, /** @type {number} */ t) {
  if (e.length < 4) return 0;
  const n = 60 / t,
    r = [];
  for (let o = 1; o < e.length; o++) {
    const s = (e[o] - e[o - 1]) / n,
      l = Math.round(s);
    if (l > 0 && l <= 4) {
      const c = Math.abs(s - l);
      r.push(c);
    }
  }
  if (r.length < 2) return 0;
  const a = r.reduce((o, i) => o + i, 0) / r.length;
  return Math.max(0, Math.min(1, 1 - a * 5));
}
function n$(/** @type {AudioBuffer} */ e, t = 0, n, r = 55, a = 210) {
  const o = e.sampleRate,
    i = Math.floor(t * o),
    l = (n ? Math.min(Math.floor(n * o), e.length) : e.length) - i,
    c = new Float32Array(l),
    d = e.numberOfChannels;
  for (let j = 0; j < d; j++) {
    const N = e.getChannelData(j);
    for (let W = 0; W < l; W++) c[W] += N[i + W] / d;
  }
  const b = D6e(c, o, 2048, 512),
    { onsetTimes: g, onsetStrengths: y, odf: x, odfRate: A } = O6e(b, !0),
    M = z6e(g, y, r, a),
    v = e$(x, A, r, a),
    w = j6e(x, A, r, a),
    R = G6e(c, o, r, a),
    k = [
      { bpm: M.bpm, score: M.score, source: "IOI Histogram" },
      { bpm: v.bpm, score: v.score, source: "Autocorrelation" },
      { bpm: w.bpm, score: w.score, source: "Comb Filter" },
      { bpm: R.bpm, score: R.score, source: "Energy Envelope" }
    ];
  k.sort((j, N) => N.score - j.score);
  let /** @type {number} */ I, /** @type {number} */ E;
  const F = k[0],
    L = k.filter((j) => {
      const N = Math.abs(j.bpm - F.bpm),
        W = j.bpm / F.bpm;
      return (
        N < 4 ||
        Math.abs(W - 1) < 0.04 ||
        Math.abs(W - 2) * F.bpm < 4 ||
        Math.abs(W - 0.5) * F.bpm < 4
      );
    });
  if (L.length >= 2) {
    let j = 0,
      N = 0;
    for (const W of L) {
      let V = W.bpm;
      (Math.abs(V / F.bpm - 2) < 0.1 && (V /= 2),
        Math.abs(V / F.bpm - 0.5) < 0.1 && (V *= 2),
        (j += V * W.score),
        (N += W.score));
    }
    ((I = j / N), (E = Math.min(1, L.reduce((W, V) => W + V.score, 0) / (k.length * 0.6))));
  } else ((I = F.bpm), (E = F.score * 0.6));
  ((I = H6e(I, g, y)), (I = Math.round(I * 10) / 10));
  const B = V6e(x, A, I, g, y),
    O = W6e(g, I);
  E = Math.min(1, E * (0.7 + 0.3 * O));
  const T = g.map((j) => j + t),
    _ = [...y],
    G = k
      .map((j) => ({ bpm: Math.round(j.bpm * 10) / 10, score: j.score, source: j.source }))
      .sort((j, N) => N.score - j.score);
  return {
    bpm: I,
    confidence: E,
    onsets: T,
    onsetStrengths: _,
    downbeatOffset: B + t,
    allCandidates: G,
    tempoStability: O
  };
}
/* xen-lazy:canonical */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function Q6e(/** @type {Xen.SourceAsset} */ e) {
  return {
    sampleRate: e.sampleRate,
    length: e.monoSamples.length,
    numberOfChannels: 1,
    getChannelData: (t) => e.monoSamples
  };
}
function U6e(e, t, n) {
  const r = Math.max(1, t - n),
    a = Math.min(e.length - 2, t + n);
  let o = Math.max(1, Math.min(e.length - 2, t)),
    i = Number.POSITIVE_INFINITY;
  for (let s = r; s <= a; s += 1) {
    const l = e[s - 1] ?? 0,
      c = e[s] ?? 0;
    if (!((l <= 0 && c >= 0) || (l >= 0 && c <= 0))) continue;
    const p = Math.abs(s - t) + (Math.abs(l) + Math.abs(c)) * 180;
    p < i && ((i = p), (o = s));
  }
  return o;
}
/* xen-lazy:lab */
function H_(e, t, n) {
  const r = Math.max(0.08, Math.min(n, e.originalDuration));
  return { startSec: Math.max(0, Math.min(e.originalDuration - r, t)), durationSec: r };
}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const J6e = 16,
  Z6e = 8;
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const cGe = 1200;
/* xen-lazy:lab */
const dGe = '[data-cut-upload-entry-target="true"], [data-material-intake-gateway="true"]',
  qE = '[data-spectralforge-scroll-root="true"]',
  q_ = 80,
  mGe =
    '[data-spectralforge-scroll-root="true"], [data-wheel-allow-scroll="true"], .overflow-y-auto, .overflow-auto, .overflow-y-scroll, .overflow-scroll';
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function bx(e) {
  if (!e.element) return "window";
  const t =
    e.element.getAttribute("data-spectralforge-scroll-root") === "true"
      ? "[data-spectralforge-scroll-root]"
      : "";
  return `${e.element.tagName.toLowerCase()}${t}`;
}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const vGe = [120, 260, 520, 880, 1320, 1880],
  AGe = 6,
  tP = 8;
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/* F3.56.2: Resolving donors follows explicit lower-mask > last used library order.
   Same PCM/range reuses the existing analysis; no duplicate extraction. */

/* xen-lazy:lab */

/* Extraction changes the listener only when another ordinary mode was active.
   Never collapse the Fractalia or Donor workshop state to the generic Donor path. */

/* xen-lazy:lab */

// The editing owner must never autosave an unloaded workspace as an empty one.

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function IGe(e) {
  switch (e) {
    case "raw_oscillator":
      return "Raw Oscillator";
    case "harmonic_xplore":
      return "HarmonicXplorE Direct";
    case "spektral_synthese":
      return "Spectral Synthesis";
    case "neutral_pigment":
      return "Neutral Pigment";
    case "audio_donor":
      return "Audio-Donor";
    case "legacy_direct":
      return "5.69 Legacy";
    default:
      return "Archive Source";
  }
}
const EGe = {
  "raw-darkpsy-oscillator": {
    glyph: "◉",
    pulse: "Dieter",
    chip: "border-rose-600/55 text-rose-100 bg-rose-950/18",
    active: "border-rose-400 bg-rose-500/14 shadow-[0_0_18px_rgba(244,63,94,0.08)]",
    label: "Raw Oscillator"
  },
  "harmonic-xplore-direct-carrier": {
    glyph: "✶",
    pulse: "HarmonicXplorE",
    chip: "border-lime-600/55 text-lime-100 bg-lime-950/18",
    active: "border-lime-400 bg-lime-500/14 shadow-[0_0_18px_rgba(163,230,53,0.08)]",
    label: "Ratio-Engine"
  },
  "spektral-synthese-body": {
    glyph: "✦",
    pulse: "Spectral Synthesis",
    chip: "border-indigo-600/55 text-indigo-100 bg-indigo-950/18",
    active: "border-indigo-400 bg-indigo-500/14 shadow-[0_0_18px_rgba(129,140,248,0.08)]",
    label: "Image Body"
  },
  "legacy-supernote-5.69": {
    glyph: "5·69",
    pulse: "Legacy",
    chip: "border-amber-600/55 text-amber-100 bg-amber-950/18",
    active: "border-amber-400 bg-amber-500/14 shadow-[0_0_18px_rgba(245,158,11,0.08)]",
    label: "5.69 Legacy"
  },
  "branch-a-line-traffic": {
    glyph: "A",
    pulse: "Antonia",
    chip: "border-cyan-600/55 text-cyan-100 bg-cyan-950/18",
    active: "border-cyan-400 bg-cyan-500/14 shadow-[0_0_18px_rgba(34,211,238,0.08)]",
    label: "Antonia"
  },
  "branch-b573-synth-window": {
    glyph: "▥",
    pulse: "Bert",
    chip: "border-violet-600/55 text-violet-100 bg-violet-950/18",
    active: "border-violet-400 bg-violet-500/14 shadow-[0_0_18px_rgba(167,139,250,0.08)]",
    label: "Window / Prism"
  },
  "fractalia-self-carrier": {
    glyph: "❧",
    pulse: "Fractalia",
    chip: "border-teal-600/55 text-teal-100 bg-teal-950/18",
    active: "border-teal-400 bg-teal-500/14",
    label: "Relational Instruments"
  },
  "rich-transfer-carrier": {
    glyph: "◈",
    pulse: "Passage Implant",
    chip: "border-cyan-600/55 text-cyan-100 bg-cyan-950/18",
    active: "border-cyan-400 bg-cyan-500/14 shadow-[0_0_18px_rgba(34,211,238,0.10)]",
    label: "Stereo Passage × Carrier"
  },
  "gaia-terrain-carrier": {
    glyph: "◍",
    pulse: "Gahjer",
    chip: "border-emerald-600/55 text-emerald-100 bg-emerald-950/18",
    active: "border-emerald-400 bg-emerald-500/14",
    label: "Terrain Orbit"
  },
  "hildegard-mirror-carrier": {
    glyph: "♁",
    pulse: "Holgriot",
    chip: "border-amber-600/55 text-amber-100 bg-amber-950/18",
    active: "border-amber-400 bg-amber-500/14",
    label: "Mirror Spectrum"
  },
  "isolde-spiral-carrier": {
    glyph: "꩜",
    pulse: "Ingor",
    chip: "border-sky-600/55 text-sky-100 bg-sky-950/18",
    active: "border-sky-400 bg-sky-500/14",
    label: "Endless Spiral"
  },
  "emilia-nodal-carrier": {
    glyph: "⬡",
    pulse: "Emilia",
    chip: "border-teal-600/55 text-teal-100 bg-teal-950/18",
    active: "border-teal-400 bg-teal-500/14 shadow-[0_0_18px_rgba(45,212,191,0.10)]",
    label: "Nodal Timbre"
  },
  "branch-c-interval-body": {
    glyph: "◒",
    pulse: "Cecilia",
    chip: "border-emerald-600/55 text-emerald-100 bg-emerald-950/18",
    active: "border-emerald-400 bg-emerald-500/14 shadow-[0_0_18px_rgba(16,185,129,0.08)]",
    label: "Vocal / Polytrace"
  }
};
function l$(/** @type {string} */ e) {
  return (
    EGe[e] ?? {
      glyph: "◇",
      pulse: "Device",
      chip: "border-neutral-700 text-neutral-200 bg-neutral-950/40",
      active: "border-neutral-500 bg-neutral-800/60",
      label: "Integral Device"
    }
  );
}
function X_(/** @type {string} */ e) {
  switch (e) {
    case "raw-darkpsy-oscillator":
      return "Pure Dieter";
    case "harmonic-xplore-direct-carrier":
      return "HarmonicXplorE";
    case "spektral-synthese-body":
      return "Spectral Synthesis";
    case "legacy-supernote-5.69":
      return "5.69 Legacy";
    case "branch-a-line-traffic":
      return "Antonia";
    case "branch-b573-synth-window":
      return "Bert";
    case "branch-c-interval-body":
      return "Cecilia";
    default:
      return mo(e).shortLabel;
  }
}
function c$(/** @type {string} */ e, t) {
  return t;
}
function FGe(e) {
  return e === "harmonic-xplore-direct-carrier"
    ? "HarmonicXplorE · direct ratio engine"
    : e === "spektral-synthese-body"
      ? "Spectral Synthesis · Descriptor Body"
      : e === "branch-a-line-traffic" ||
          e === "branch-b573-synth-window" ||
          e === "branch-c-interval-body"
        ? "Core listening mode: do not expose timbre selection"
        : "Body Source";
}
function TGe(/** @type {string} */ e, /** @type {number} */ t) {
  return Math.max(
    0.04,
    Math.min(
      1,
      t *
        (e === "raw-darkpsy-oscillator"
          ? 0.16
          : e === "harmonic-xplore-direct-carrier"
            ? 0.64
            : e === "spektral-synthese-body"
              ? 0.72
              : 0.92)
    )
  );
}
const LGe = [
    { id: "pure-dieter", label: "Pure Dieter", machineId: "raw-darkpsy-oscillator" },
    {
      id: "harmonic-xplore",
      label: "HarmonicXplorE",
      machineId: "harmonic-xplore-direct-carrier",
      summary: "HX Profile from the Structure Rack"
    },
    {
      id: "spektral-synthese",
      label: "Spectral Synthesis",
      machineId: "spektral-synthese-body",
      summary: "Descriptor-Modulated HX Body"
    },
    {
      id: "rich-transfer",
      label: "Rich Transfer · Spectral",
      machineId: "rich-transfer-carrier",
      summary: "Stereo Passage × Carrier Skeleton · Live Grid"
    },
    {
      id: "antonia",
      label: "Antonia",
      machineId: "branch-a-line-traffic",
      summary: "Line-Body Reading"
    },
    { id: "bert", label: "Bert", machineId: "branch-b573-synth-window", summary: "Window Prism" },
    {
      id: "cecilia",
      label: "Cecilia",
      machineId: "branch-c-interval-body",
      summary: "Vocal-Polytrace"
    },
    {
      id: "emilia",
      label: "Emilia",
      machineId: "emilia-nodal-carrier",
      summary: "Nodal Timbre for Carrier"
    },
    {
      id: "fractalia",
      label: "Fractalia",
      machineId: "fractalia-self-carrier",
      summary: "Drawn Relational Instrument · F4"
    },
    {
      id: "gaia",
      label: "Gahjer",
      machineId: "gaia-terrain-carrier",
      summary: "Terrain Orbit · the drawing as landscape"
    },
    {
      id: "hildegard",
      label: "Holgriot",
      machineId: "hildegard-mirror-carrier",
      summary: "Mirror Spectrum · overtones from the figure's intervals"
    },
    {
      id: "isolde",
      label: "Ingor",
      machineId: "isolde-spiral-carrier",
      summary: "Endless Spiral · self-similar tone and pulse"
    }
  ],
  BGe =
    "Direct renderer as a quick reference: immediate spectrogram preview/WAV without listening-mode orchestration. Intentionally retained, but not the same Play interpretation as the modes above.",
  DGe = [
    { id: "additive", label: "Additive", desc: "Sine direct" },
    { id: "ifft", label: "IFFT", desc: "Spectrum direct" },
    { id: "granular", label: "Granular", desc: "Direct Granularity" },
    { id: "glyph", label: "Glyph", desc: "Event direct" }
  ];
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const WGe = (/** @type {Xen.FieldInput} */ e) => {
    e.currentTarget.blur();
  },
  gA = { onPointerUp: WGe, onMouseUp: (/** @type {Xen.FieldInput} */ e) => e.currentTarget.blur() },
  qGe = [
    { label: "∿ Sine", mix: { sine: 1, sawtooth: 0, square: 0, triangle: 0 } },
    { label: "⩘ Sawtooth", mix: { sine: 0, sawtooth: 1, square: 0, triangle: 0 } },
    { label: "⊓ Rectangle", mix: { sine: 0, sawtooth: 0, square: 1, triangle: 0 } },
    { label: "△ Triangle", mix: { sine: 0, sawtooth: 0, square: 0, triangle: 1 } },
    { label: "🎛️ Warm", mix: { sine: 0.6, sawtooth: 0.3, square: 0, triangle: 0.1 } },
    { label: "🔔 Full", mix: { sine: 0.25, sawtooth: 0.25, square: 0.25, triangle: 0.25 } }
  ];
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function J_(e, t, n, r) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, Math.round(e))) : r;
}
function Z_({ label: e, value: t, min: n, max: r, onChange: a }) {
  const Digit = globalThis.__XenDigitInput;
  return u.jsxs("div", {
    className:
      "flex items-center gap-1 rounded border border-neutral-700 bg-neutral-950/80 px-2 py-1 text-[10px] text-neutral-300",
    children: [
      u.jsx("span", { className: "uppercase tracking-[0.14em] text-neutral-500", children: e }),
      Digit
        ? u.jsx(Digit, {
            value: t,
            min: n,
            max: r,
            onChange: a,
            "aria-label": e,
            className: "h-6 min-w-[42px] text-[11px] text-emerald-100"
          })
        : u.jsx("input", {
            type: "number",
            min: n,
            max: r,
            step: 1,
            value: t,
            onChange: (o) => {
              const i = o.currentTarget.value.trim();
              if (i === "") return;
              const s = Number(i);
              Number.isFinite(s) && a(s);
            },
            className:
              "h-6 w-12 rounded border border-neutral-700 bg-black px-1.5 text-right font-mono text-[11px] text-emerald-100"
          })
    ]
  });
}
/* xen-lazy:lab */

/* xen-lazy:lab */
async function u$(e) {
  return xS(e.name, e.blob);
}
/* xen-lazy:lab */
function QM(/** @type {number} */ e) {
  return Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
}
function UM(e) {
  const t = QM(Math.min(e.start, e.end)),
    n = QM(Math.max(e.start, e.end));
  return { start: Math.min(0.995, t), end: Math.max(t + 0.005, n) };
}
function tHe(e, t) {
  ((e.width = 640), (e.height = 112));
  const /** @type {CanvasRenderingContext2D} */ a = e.getContext("2d");
  if (!a) return;
  const o = a.createImageData(640, 112);
  for (let i = 0; i < 112; i += 1) {
    const s = Math.max(0, Math.min(sS - 1, Math.floor((i / Math.max(1, 111)) * (sS - 1))));
    for (let l = 0; l < 640; l += 1) {
      const c = Math.max(0, Math.min(ns - 1, Math.floor((l / Math.max(1, 639)) * (ns - 1)))),
        d = Math.max(0, Math.min(1, Number(t[s * ns + c] ?? 0))),
        p = Math.sqrt(d),
        f = (i * 640 + l) * 4;
      ((o.data[f] = Math.round(18 + p * 150)),
        (o.data[f + 1] = Math.round(10 + p * 62)),
        (o.data[f + 2] = Math.round(32 + p * 210)),
        (o.data[f + 3] = 255));
    }
  }
  a.putImageData(o, 0, 0);
}
function nHe(e, t) {
  const n = UM(t),
    r = new ph(ns, sS),
    a = Math.floor(n.start * ns),
    o = Math.max(1, Math.floor((n.end - n.start) * ns));
  for (let i = 0; i < ns; i += 1) {
    const s = Math.max(0, Math.min(ns - 1, a + Math.floor((i / Math.max(1, ns - 1)) * o)));
    for (let l = 0; l < sS; l += 1) r.data[l * ns + i] = e.spectralSnapshot[l * ns + s] ?? 0;
  }
  return r;
}
function rHe(e) {
  const t = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    [n, r] = P.useState(/** @type {number | null} */ (null)),
    a = UM(e.selection);
  (P.useEffect(() => {
    const s = t.current;
    !s || !e.snapshot || tHe(s, e.snapshot.spectralSnapshot);
  }, [e.snapshot]),
    P.useEffect(() => {
      if (n == null) return;
      const s = () => r(null);
      return (
        window.addEventListener("pointerup", s),
        window.addEventListener("pointercancel", s),
        () => {
          (window.removeEventListener("pointerup", s),
            window.removeEventListener("pointercancel", s));
        }
      );
    }, [n]));
  const o = (/** @type {Xen.MouseInput} */ s) => {
      const l = s.currentTarget.getBoundingClientRect();
      return QM((s.clientX - l.left) / Math.max(1, l.width));
    },
    i = (/** @type {import('../../ts/runtime/react').UiPointerEvent<HTMLDivElement>} */ s, l = n) => {
      const c = o(s);
      e.onSelectionChange(
        UM(
          l == null
            ? { start: c - 0.08, end: c + 0.08 }
            : { start: Math.min(l, c), end: Math.max(l, c) }
        )
      );
    };
  return u.jsx("div", {
    className:
      "relative mt-2 h-24 cursor-crosshair overflow-hidden rounded border border-violet-900/60 bg-neutral-950",
    "data-xensonar-carrier-integral-gesture-navigator": "true",
    onPointerDown: (s) => {
      s.currentTarget.setPointerCapture?.(s.pointerId);
      const l = o(s);
      (r(l), i(s, l));
    },
    onPointerMove: (s) => {
      n != null && s.buttons && i(s);
    },
    children: e.snapshot
      ? u.jsxs(u.Fragment, {
          children: [
            u.jsx("canvas", { ref: t, className: "h-full w-full", "aria-hidden": "true" }),
            u.jsx("div", {
              className:
                "absolute top-0 h-full border-x border-fuchsia-200/95 bg-fuchsia-500/18 shadow-[0_0_18px_rgba(217,70,239,0.25)]",
              "data-xensonar-carrier-integral-gesture-selection": "true",
              style: {
                left: `${a.start * 100}%`,
                width: `${Math.max(0.5, (a.end - a.start) * 100)}%`
              }
            }),
            e.playheadRatio != null
              ? u.jsx("div", {
                  className:
                    "absolute top-0 h-full w-px bg-white/90 shadow-[0_0_10px_rgba(255,255,255,0.7)]",
                  "data-xensonar-carrier-integral-gesture-playhead": "true",
                  style: { left: `${QM(e.playheadRatio) * 100}%` }
                })
              : null
          ]
        })
      : u.jsx("div", {
          className: "flex h-full items-center justify-center text-[11px] text-neutral-600",
          children: "no figure loaded"
        })
  });
}
function ez(e) {
  return e === "swap"
    ? "Swap"
    : e === "insert-before" || e === "insert-after"
      ? "Shove in"
      : "";
}
function tz(/** @type {Xen.MouseInput} */ e) {
  const t = e.currentTarget.getBoundingClientRect(),
    n = e.clientY - t.top;
  return n < t.height * 0.28 ? "insert-before" : n > t.height * 0.72 ? "insert-after" : "swap";
}
function aHe(e) {
  try {
    return new Date(e).toLocaleString();
  } catch {
    return String(e);
  }
}
function la(e) {
  return Math.round(e * 100) + "%";
}
function oHe(e) {
  return (
    String(e || "")
      .split("·")[0]
      ?.trim()
      .toLowerCase() ?? ""
  );
}
function iHe(/** @type {import('../../ts/forge/hearingWorkbenchMath').HearingLibraryEntryLike[]} */ e, t) {
  if (t.carrierProjectId) {
    const r = e.find((a) => a.id === t.carrierProjectId);
    if (r) return r;
  }
  const n = oHe(t.carrierProjectName ?? t.materialName);
  return n
    ? (e
        .slice()
        .sort((r, a) => a.name.length - r.name.length)
        .find((r) => {
          const a = r.name.trim().toLowerCase();
          return a.length > 0 && (n === a || n.startsWith(a));
        }) ?? null)
    : null;
}
function sHe({
  projectName: e,
  onProjectNameChange: t,
  libraryBusy: n,
  selectedProjectId: r,
  librarySortMode: a,
  onLibrarySortModeChange: o,
  libraryMessage: i,
  libraryError: s,
  sortedLibraryEntries: l,
  libraryDrag: c,
  onSaveAsNewProject: d,
  onDeleteSelectedProject: p,
  onSelectLibraryEntry: f,
  onBeginLibraryDrag: b,
  onUpdateLibraryDragOver: g,
  onFinishLibraryDrop: y,
  onClearLibraryDrag: x
}) {
  return u.jsxs("div", {
    className: "min-h-0 overflow-y-auto border-r border-neutral-800 bg-neutral-950/70 p-4",
    "data-xensonar-carrier-integral-quiet-library": "true",
    "data-xensonar-carrier-integral-library-section": "true",
    children: [
      u.jsxs("div", {
        className: "mb-3",
        children: [
          u.jsx("div", {
            className: "text-[10px] uppercase tracking-[0.25em] text-cyan-200/80",
            children: "1 · ◇ Choose Figure"
          }),
          u.jsx("div", { className: "mt-1 text-xs text-cyan-50", children: "Library" }),
          u.jsx("div", { className: "text-[10px] text-cyan-100/55", children: "Click · Apply" })
        ]
      }),
      u.jsxs("label", {
        className: "block space-y-1",
        children: [
          u.jsx("span", {
            className: "text-[10px] uppercase tracking-[0.2em] text-neutral-500",
            children: "Name for Save"
          }),
          u.jsx("input", {
            value: e,
            onChange: (A) => t(A.currentTarget.value),
            className:
              "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100"
          })
        ]
      }),
      u.jsxs("div", {
        className: "mt-2 grid grid-cols-2 gap-2",
        children: [
          u.jsx("button", {
            type: "button",
            disabled: n,
            onClick: d,
            className:
              "rounded border border-cyan-700/70 bg-cyan-950/30 px-2 py-1 text-cyan-100 hover:bg-cyan-900/30 disabled:opacity-50",
            children: "Save New"
          }),
          u.jsx("button", {
            type: "button",
            disabled: n || !r,
            onClick: p,
            className:
              "rounded border border-rose-800/80 px-2 py-1 text-rose-100 hover:bg-rose-950/35 disabled:opacity-50",
            children: "Delete Selection"
          })
        ]
      }),
      u.jsxs("label", {
        className: "mt-3 flex items-center justify-between gap-2",
        children: [
          u.jsx("span", {
            className: "text-[10px] uppercase tracking-[0.2em] text-neutral-500",
            children: "Sort Order"
          }),
          u.jsxs("select", {
            value: a,
            onChange: (A) => o(A.currentTarget.value),
            className:
              "rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100",
            children: [
              u.jsx("option", { value: "updated-desc", children: "last modified" }),
              u.jsx("option", { value: "created-desc", children: "last created" }),
              u.jsx("option", { value: "name-asc", children: "Name A–Z" }),
              u.jsx("option", { value: "manual", children: "custom order" })
            ]
          })
        ]
      }),
      i
        ? u.jsx("div", {
            className:
              "mt-3 rounded border border-emerald-900/60 bg-emerald-950/20 px-2 py-1 text-[10px] text-emerald-200",
            children: i
          })
        : null,
      s
        ? u.jsx("div", {
            className:
              "mt-3 rounded border border-red-900/70 bg-red-950/40 px-2 py-1 text-[10px] text-red-200",
            children: s
          })
        : null,
      u.jsxs("div", {
        className: "mt-3 space-y-2 pr-1",
        children: [
          l.length === 0
            ? u.jsx("div", {
                className:
                  "rounded border border-dashed border-neutral-800 px-3 py-3 text-[11px] text-neutral-500",
                children: "No Forge states saved yet."
              })
            : null,
          l.map((A) => {
            const M = A.id === r,
              v = c?.dragId === A.id,
              w = c?.overId === A.id,
              R = w ? (c?.operation ?? null) : null;
            return u.jsxs(
              "button",
              {
                type: "button",
                draggable: !0,
                onDragStart: (k) => b(A.id, k),
                onDragOver: (k) => g(A.id, k),
                onDrop: (k) => y(A.id, k),
                onDragEnd: x,
                onClick: () => f(A),
                className: `relative w-full rounded border p-3 text-left transition ${M ? "border-cyan-500 bg-cyan-500/10 shadow-[0_0_12px_rgba(6,182,212,0.08)]" : "border-neutral-800 bg-black/30 hover:border-neutral-700 hover:bg-neutral-900/70"} ${v ? "opacity-60" : ""} ${w && R === "swap" ? "ring-1 ring-fuchsia-400/70" : ""} ${w && R !== "swap" ? "ring-1 ring-blue-400/70" : ""}`,
                "data-xensonar-carrier-integral-audition-entry": "true",
                "data-xensonar-carrier-integral-drag-contract": w ? ez(R) : void 0,
                title: "Choose figure · drag to swap/insert",
                children: [
                  w && R
                    ? u.jsx("span", {
                        className: `absolute right-2 top-2 rounded border px-2 py-0.5 text-[10px] ${R === "swap" ? "border-fuchsia-500 bg-fuchsia-950/60 text-fuchsia-100" : "border-blue-500 bg-blue-950/60 text-blue-100"}`,
                        children: ez(R)
                      })
                    : null,
                  u.jsxs("div", {
                    className: "flex items-start justify-between gap-2 pr-14",
                    children: [
                      u.jsx("span", {
                        className: `text-xs font-semibold ${M ? "text-cyan-100" : "text-neutral-100"}`,
                        children: A.name
                      }),
                      u.jsxs("span", {
                        className:
                          "shrink-0 rounded border border-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-500",
                        children: [A.bars, "T"]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className:
                      "mt-2 flex items-center justify-between gap-2 text-[10px] text-neutral-600",
                    children: [
                      u.jsxs("span", { children: ["modified ", aHe(A.updatedAt)] }),
                      u.jsx("span", { children: M ? "on Workbench" : "select" })
                    ]
                  })
                ]
              },
              A.id
            );
          })
        ]
      })
    ]
  });
}
function Hn(e) {
  return u.jsxs("label", {
    className: `block rounded border px-2 py-1 ${e.warning ? "border-amber-700/70 bg-amber-950/20" : "border-neutral-800 bg-neutral-950/55"}`,
    children: [
      u.jsxs("div", {
        className: "flex items-center justify-between gap-2 text-[10px]",
        children: [
          u.jsx("span", {
            className: e.warning ? "text-amber-100" : "text-neutral-400",
            children: e.label
          }),
          u.jsx("span", {
            className: e.warning ? "font-mono text-amber-100" : "font-mono text-cyan-200",
            children: e.format ? e.format(e.value) : String(e.value)
          })
        ]
      }),
      u.jsx(__XenRange, {
        type: "range",
        "aria-label": e.label,
        min: e.min,
        max: e.max,
        step: e.step,
        value: e.value,
        onChange: (/** @type {Xen.FieldInput} */ t) => e.onChange(Number(t.currentTarget.value)),
        className: "mt-1 w-full accent-cyan-400"
      }),
      e.warning
        ? u.jsx("div", { className: "mt-1 text-[9px] text-amber-200/80", children: "Borderline Range" })
        : null
    ]
  });
}
function lHe(/** @type {string[]} */ e) {
  const t = new Set(e);
  return (n) => (typeof n == "string" && t.has(n) ? n : null);
}
function cHe(e) {
  const t = e.snapshot.carrierIntegralSelection,
    n = e.resolveMachine(e.intent.machineId),
    r = e.resolveMachine(t?.machineId),
    a = e.resolveMachine(e.entry.carrierIntegral?.machineId),
    o = n ?? r ?? a;
  return {
    machineId: o,
    requestedMachine: n,
    storedMachine: r,
    metaMachine: a,
    selectionPatch: o ? { ...(t ?? {}), machineId: o, source: "project" } : null,
    synthLabPatch: e.snapshot.carrierIntegralSynthLab
      ? {
          ...e.snapshot.carrierIntegralSynthLab,
          readerSettings: e.snapshot.carrierIntegralSynthLab.readerSettings ?? {},
          source: "project"
        }
      : null,
    harmonicXplorePatch: e.snapshot.carrierIntegralHarmonicXplore
      ? { ...e.snapshot.carrierIntegralHarmonicXplore, source: "project" }
      : null,
    auditionValueSource: "stored-entry",
    activeDeviceLayer: "gestalt",
    showLesartLab: !0,
    showSynthLab: !0,
    scrollToMelodicPinkSend: !0
  };
}
function uHe(e) {
  const t =
      e.resolveMachine(e.storedSelection?.machineId) ?? e.resolveMachine(e.entryMeta?.machineId),
    n = e.valueSource === "stored-entry" && !!t;
  return {
    storedMachine: t,
    effectiveMachine: n ? t : e.currentMachine,
    effectiveValueSource: n ? "stored-entry" : "right-override"
  };
}
function dHe(e) {
  return {
    selectionPatch: e.storedSelection
      ? {
          machineId: e.storedSelection.machineId,
          bodySourceMode: e.storedSelection.bodySourceMode,
          presetId: e.storedSelection.presetId,
          paramsPatch: { ...e.storedSelection.paramsPatch },
          source: "project"
        }
      : null,
    synthLabPatch: e.storedSynthLab
      ? {
          presetId: e.storedSynthLab.presetId,
          paramsPatch: { ...e.storedSynthLab.paramsPatch },
          readerSettings: e.storedSynthLab.readerSettings ?? {},
          source: "project"
        }
      : null,
    harmonicXplorePatch: e.storedHarmonicXplore
      ? { ...e.storedHarmonicXplore, source: "project" }
      : null
  };
}
function mHe(e) {
  const t =
      e.targetId === "melodic-pink-export"
        ? (e.lastPreviewMachine ?? e.currentMachine)
        : e.currentMachine,
    n = uHe({
      valueSource: e.valueSource,
      currentMachine: t,
      storedSelection: e.storedSelection,
      entryMeta: e.entryMeta,
      resolveMachine: e.resolveMachine
    }),
    { effectiveMachine: r, effectiveValueSource: a } = n;
  return {
    effectiveMachine: r,
    effectiveValueSource: a,
    storedMachine: n.storedMachine,
    targetId: e.targetId,
    blocked: !1,
    blockReason: null,
    selectionOverride:
      a === "right-override" ? { ...e.currentSelection, machineId: r, source: "user" } : null,
    synthLabOverride: a === "right-override" ? e.currentSynthLab : null,
    harmonicXploreOverride: a === "right-override" ? e.currentHarmonicXplore : null,
    storedSynthLab: e.storedSynthLab,
    storedHarmonicXplore: e.storedHarmonicXplore,
    currentSynthLab: e.currentSynthLab,
    currentHarmonicXplore: e.currentHarmonicXplore,
    previewBpm: e.previewBpm,
    previewVolume: e.previewVolume,
    previewPitchSemitones: e.previewPitchSemitones
  };
}
const pHe = "When sending, the saved interpretation of the library entry is checked.";
function hHe(e) {
  return e.targetId === "melodic-pink-export" ? GB(e.selectedMachine) : null;
}
function fHe(e) {
  const t = hHe({ selectedMachine: e.selectedMachine, targetId: e.targetId }),
    n = !!t;
  return {
    disabled: !e.selectedProjectAvailable || e.libraryBusy,
    rawMelodicMaterial: n,
    rawMelodicMaterialSpec: t,
    title: t
      ? "Opens the Melodic Loop import dialog; Raw Audio is available there as a selectable pink-track mode."
      : (e.contractSummary ?? pHe),
    label: e.label,
    rawMaterialDataFlag: n ? "true" : void 0,
    rawMaterialMachineId: t?.machineId
  };
}
const gHe = [
    {
      targetId: "root-follow-export",
      label: "Send to Root Follow",
      className: "border-violet-700/70 bg-violet-950/35 text-violet-100 hover:bg-violet-900/45"
    },
    {
      targetId: "materialspur-export",
      label: "Send to Material Track",
      className: "border-cyan-700/70 bg-cyan-950/35 text-cyan-100 hover:bg-cyan-900/45"
    },
    {
      targetId: "melodic-pink-export",
      label: "Send to Melodic Loop",
      className: "border-pink-600/80 bg-pink-950/40 text-pink-100 hover:bg-pink-900/45"
    }
  ],
  bHe = P.forwardRef(function (
    {
      selectedMachine: t,
      selectedTargets: n,
      selectedProjectAvailable: r,
      libraryBusy: a,
      onSend: o
    },
    i
  ) {
    const s = GB(t),
      l = P.useMemo(() => new Map(n.map((d) => [d.targetId, d.contract])), [n]),
      c = (d) => {
        const p = l.get(d.targetId),
          f = fHe({
            selectedMachine: t,
            targetId: d.targetId,
            selectedProjectAvailable: r,
            libraryBusy: a,
            label: d.label,
            contractSummary: p?.summary
          });
        return u.jsx(
          "button",
          {
            type: "button",
            disabled: f.disabled,
            onClick: () => o({ targetId: d.targetId, label: d.label }),
            className: `rounded border px-4 py-2 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-35 ${d.className}`,
            title: f.title,
            "data-xensonar-carrier-integral-raw-melodic-material": f.rawMaterialDataFlag,
            "data-xensonar-carrier-integral-raw-melodic-material-machine": f.rawMaterialMachineId,
            children: f.label
          },
          d.targetId
        );
      };
    return u.jsx("div", {
      ref: i,
      className:
        "rounded-xl border border-pink-800/70 bg-pink-950/20 p-4 shadow-[0_0_18px_rgba(236,72,153,0.08)]",
      "data-xensonar-carrier-integral-signal-send-section": "true",
      "data-xensonar-carrier-integral-session-commit": "true",
      "data-xensonar-carrier-integral-melodic-pink-send-focus": "true",
      children: u.jsxs("div", {
        className: "flex flex-wrap items-center justify-between gap-3",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("div", {
                className: "text-[10px] uppercase tracking-[0.25em] text-pink-300/80",
                children: "Pink Track · ⇢ Send to Melodic Loop"
              }),
              u.jsx("div", {
                className: "mt-1 text-xs text-pink-100/80",
                children: "Melodic Loop opens the shared import dialog."
              }),
              u.jsx("div", {
                className:
                  "mt-2 rounded border border-pink-800/70 bg-pink-950/25 px-2 py-1 text-[10px] text-pink-100",
                "data-xensonar-carrier-integral-raw-melodic-material-panel": "true",
                "data-xensonar-carrier-integral-raw-melodic-material-machine": s?.machineId,
                "data-xensonar-carrier-integral-melodic-import-unified": "true",
                children:
                  "Send to Melodic Loop always opens the import menu: Fretless Field, Scattered, Raw Audio, or Monotone."
              })
            ]
          }),
          u.jsx("div", { className: "flex flex-wrap gap-2", children: gHe.map(c) })
        ]
      })
    });
  });
function yHe({
  reader: e,
  synthLab: t,
  update: n,
  available: r,
  busy: a,
  preview: o,
  compact: i = !1
}) {
  const s = xR(e, t.readerSettings),
    l = e === "vocal" ? "Cecilia" : e === "fm" ? "Antonia" : "Bert",
    c = (/** @type {string} */ p, f) =>
      n({
        source: "user",
        readerSettings: { ...t.readerSettings, [e]: { ...t.readerSettings?.[e], [p]: f } }
      }),
    d = (/** @type {string} */ p, /** @type {string} */ f, /** @type {number} */ b, /** @type {number} */ g, /** @type {number} */ y, x) =>
      u.jsx(
        "div",
        {
          children: Hn({
            label: f,
            value: s[p],
            min: b,
            max: g,
            step: y,
            format:
              e !== "vocal" &&
              ["attackMs", "releaseMs", "glideMs"].includes(p) &&
              t.readerSettings?.[e]?.[p] === void 0
                ? () => "Figure · Auto"
                : x,
            onChange: (A) => c(p, A)
          })
        },
        p
      );
  return u.jsxs("details", {
    open: !i,
    className: "rounded-xl border border-fuchsia-800/60 bg-neutral-950/75 p-3 text-neutral-200",
    "data-cecilia-reader-lab": e,
    children: [
      u.jsxs("summary", {
        className: "cursor-pointer text-sm font-semibold text-fuchsia-100",
        children: ["Synth Lab · ", l]
      }),
      u.jsx("div", {
        className: "mt-2 flex justify-end",
        children: u.jsxs("button", {
          type: "button",
          onClick: () => n({ source: "user", readerSettings: { ...t.readerSettings, [e]: {} } }),
          className: "rounded border border-neutral-700 px-2 py-1 text-xs",
          children: [l, " reset"]
        })
      }),
      u.jsx("p", {
        className: "my-2 text-xs text-neutral-400",
        children:
          e === "vocal"
            ? "Fixed vocal body from the P1.2 vibrato reference. The figure controls notes; vocal tract and voice motion shape the sound."
            : e === "fm"
              ? "FM body with its own modulation. The figure controls simultaneously drawn voices."
              : "Prismatic saw/fold body. Timbre controls the body's sharpness."
      }),
      e === "vocal" &&
        u.jsx("div", {
          className: "mb-3 flex flex-wrap gap-1",
          children: $Be.map((p) =>
            u.jsx(
              "button",
              {
                type: "button",
                className:
                  "rounded border border-fuchsia-800 px-2 py-1 text-xs hover:bg-fuchsia-950",
                onClick: () =>
                  n({
                    source: "user",
                    readerSettings: { ...t.readerSettings, vocal: { ...p.params } }
                  }),
                children: p.label
              },
              p.label
            )
          )
        }),
      u.jsx("div", {
        className: "mb-2 text-[10px] uppercase tracking-wider text-cyan-300",
        children: "Figure & Performance"
      }),
      u.jsxs("div", {
        className: "grid grid-cols-2 gap-2",
        children: [
          d("maxVoices", "Voices", 1, 20, 1),
          d("glideMs", "Pitch Transition", 0, 180, 1, (p) => `${p} ms`),
          d("attackMs", "Attack", 2, 240, 1, (p) => `${p} ms`),
          d("releaseMs", "Release", 8, 300, 1, (p) => `${p} ms`),
          d("outputGain", "Body Level", 0, 1.5, 0.01, (p) => `${Math.round(p * 100)} %`)
        ]
      }),
      u.jsx("div", {
        className: "mb-2 mt-3 text-[10px] uppercase tracking-wider text-fuchsia-300",
        children:
          e === "vocal" ? "Voice & Vocal Tract" : e === "fm" ? "FM Modulation" : "Prismatic Body"
      }),
      u.jsx("div", {
        className: "grid grid-cols-2 gap-2",
        children:
          e === "vocal"
            ? u.jsxs(u.Fragment, {
                children: [
                  d("vowel", "Vowel · A–E–I–O–U", 0, 4, 0.01, (p) => {
                    const f = ["A", "E", "I", "O", "U"],
                      b = Math.floor(p);
                    return p === b
                      ? f[b]
                      : `${f[b]} → ${f[b + 1]} · ${Math.round((p - b) * 100)} %`;
                  }),
                  d(
                    "formantShift",
                    "Vocal Tract Shift",
                    -10,
                    10,
                    0.1,
                    (p) => `${p > 0 ? "+" : ""}${p.toFixed(1)} HT`
                  ),
                  d("breath", "Breath", 0, 1, 0.01, (p) => `${Math.round(p * 100)} %`),
                  d("presence", "Presence", 0, 1, 0.01, (p) => `${Math.round(p * 100)} %`),
                  d("vibratoCents", "Vibrato Depth", 0, 120, 1, (p) => `${p} ct`),
                  d("vibratoHz", "Vibrato Rate", 2, 8, 0.1, (p) => `${p.toFixed(1)} Hz`),
                  d("humanize", "Humanization", 0, 1, 0.01, (p) => `${Math.round(p * 100)} %`)
                ]
              })
            : e === "fm"
              ? d("fmDepth", "FM Depth", 0, 4, 0.01, (p) => p.toFixed(2))
              : d("acidColor", "Fold Color", 0, 2, 0.01, (p) => p.toFixed(2))
      }),
      u.jsxs("p", {
        className: "my-2 text-[10px] text-neutral-500",
        children: [
          "Controls affect this listening path. ",
          e !== "vocal" &&
            "“Figure · Auto” preserves the existing performance behavior; moving the control sets a fixed value.",
          " Running previews update after a short delay. When saved, control values are stored per listening path in the project. Release acts within the figure; empty regions remain rests."
        ]
      }),
      u.jsx("button", {
        type: "button",
        disabled: !r || a,
        onClick: o,
        className: "rounded border border-fuchsia-600 px-3 py-1 text-xs disabled:opacity-40",
        children: a ? "Rendering sound …" : `${l} listen with these values`
      })
    ]
  });
}
