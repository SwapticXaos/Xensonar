/** Cold Forge audition ownership. Selection is explicit; no raw/canvas import. */
function __createDonorRoutingF317(runtime, rawPlayer, engine) {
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

function __donorSampleBufferF317(context, source, isCancelled = () => false) {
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
    (stereo ? source.leftSamples : source.monoSamples).subarray(start, start + length),
    0
  );
  if (stereo) buffer.copyToChannel(source.rightSamples.subarray(start, start + length), 1);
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
function T6e(e, t) {
  const n = e.length;
  for (let r = 1, a = 0; r < n; r++) {
    let o = n >> 1;
    for (; a & o;) ((a ^= o), (o >>= 1));
    ((a ^= o), r < a && (([e[r], e[a]] = [e[a], e[r]]), ([t[r], t[a]] = [t[a], t[r]])));
  }
  for (let r = 2; r <= n; r <<= 1) {
    const a = r >> 1,
      o = (-2 * Math.PI) / r,
      i = Math.cos(o),
      s = Math.sin(o);
    for (let l = 0; l < n; l += r) {
      let c = 1,
        d = 0;
      for (let p = 0; p < a; p++) {
        const f = e[l + p],
          b = t[l + p],
          g = e[l + p + a] * c - t[l + p + a] * d,
          y = e[l + p + a] * d + t[l + p + a] * c;
        ((e[l + p] = f + g), (t[l + p] = b + y), (e[l + p + a] = f - g), (t[l + p + a] = b - y));
        const x = c * i - d * s;
        ((d = c * s + d * i), (c = x));
      }
    }
  }
}
function L6e(e) {
  let t = 1;
  for (; t < e;) t <<= 1;
  return t;
}
function B6e(e) {
  const t = new Float64Array(e);
  for (let n = 0; n < e; n++) t[n] = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (e - 1)));
  return t;
}
function D6e(e, t, n = 2048, r = 512) {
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
function z_(e, t) {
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
function _6e(e, t, n = 0.06) {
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
function z6e(e, t, n, r) {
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
function e$(e, t, n, r) {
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
function j6e(e, t, n, r) {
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
function G6e(e, t, n, r) {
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
function t$(e, t, n) {
  if (t <= 0 || t >= e.length - 1) return t * n;
  const r = e[t - 1],
    a = e[t],
    o = e[t + 1],
    i = 2 * (2 * a - r - o);
  if (Math.abs(i) < 1e-10) return t * n;
  const s = (r - o) / i;
  return (t + s) * n;
}
function H6e(e, t, n, r = 80, a = 160) {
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
function V6e(e, t, n, r, a) {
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
function W6e(e, t) {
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
function n$(e, t = 0, n, r = 55, a = 210) {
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
  let I, E;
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
function Q6e(e) {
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
      return "Neutral-Pigment";
    case "audio_donor":
      return "Audio-Donor";
    case "legacy_direct":
      return "5.69 Legacy";
    default:
      return "Archivquelle";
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
function l$(e) {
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
function X_(e) {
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
function c$(e, t) {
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
function TGe(e, t) {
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
    { id: "additive", label: "Additive", desc: "Sinus direkt" },
    { id: "ifft", label: "IFFT", desc: "Spektrum direkt" },
    { id: "granular", label: "Granular", desc: "Direct Granularity" },
    { id: "glyph", label: "Glyph", desc: "Ereignis direkt" }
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
const WGe = (e) => {
    e.currentTarget.blur();
  },
  gA = { onPointerUp: WGe, onMouseUp: (e) => e.currentTarget.blur() },
  qGe = [
    { label: "∿ Sinus", mix: { sine: 1, sawtooth: 0, square: 0, triangle: 0 } },
    { label: "⩘ Sawtooth", mix: { sine: 0, sawtooth: 1, square: 0, triangle: 0 } },
    { label: "⊓ Rectangle", mix: { sine: 0, sawtooth: 0, square: 1, triangle: 0 } },
    { label: "△ Triangle", mix: { sine: 0, sawtooth: 0, square: 0, triangle: 1 } },
    { label: "🎛️ Warm", mix: { sine: 0.6, sawtooth: 0.3, square: 0, triangle: 0.1 } },
    { label: "🔔 Voll", mix: { sine: 0.25, sawtooth: 0.25, square: 0.25, triangle: 0.25 } }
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
function QM(e) {
  return Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0));
}
function UM(e) {
  const t = QM(Math.min(e.start, e.end)),
    n = QM(Math.max(e.start, e.end));
  return { start: Math.min(0.995, t), end: Math.max(t + 0.005, n) };
}
function tHe(e, t) {
  ((e.width = 640), (e.height = 112));
  const a = e.getContext("2d");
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
  const t = P.useRef(null),
    [n, r] = P.useState(null),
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
  const o = (s) => {
      const l = s.currentTarget.getBoundingClientRect();
      return QM((s.clientX - l.left) / Math.max(1, l.width));
    },
    i = (s, l = n) => {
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
    ? "Tauschen"
    : e === "insert-before" || e === "insert-after"
      ? "Reinschieben"
      : "";
}
function tz(e) {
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
function iHe(e, t) {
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
            children: "Sortierung"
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
        onChange: (t) => e.onChange(Number(t.currentTarget.value)),
        className: "mt-1 w-full accent-cyan-400"
      }),
      e.warning
        ? u.jsx("div", { className: "mt-1 text-[9px] text-amber-200/80", children: "Grenzbereich" })
        : null
    ]
  });
}
function lHe(e) {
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
    c = (p, f) =>
      n({
        source: "user",
        readerSettings: { ...t.readerSettings, [e]: { ...t.readerSettings?.[e], [p]: f } }
      }),
    d = (p, f, b, g, y, x) =>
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
function d$({
  auditionValueSource: e,
  activeDeviceLayer: t,
  setActiveDeviceLayer: n,
  selectedMachine: r,
  selectedProjectAvailable: a,
  auditionBusyKey: o,
  selection: i,
  setCarrierIntegralSelection: s,
  params: l,
  updateMachineParam: c,
  shownBodySourceModes: d,
  selectedPresets: p,
  showLesartLab: f,
  setShowLesartLab: b,
  synthLab: g,
  synthParams: y,
  setCarrierIntegralSynthLab: x,
  updateSynthParam: A,
  showSynthLab: M,
  setShowSynthLab: v,
  harmonicXplore: w,
  harmonicXploreSummary: R,
  harmonicXploreDescriptor: k,
  harmonicXploreProfileSummary: I,
  harmonicXploreConfig: E,
  updateHarmonicXplore: F,
  onPreviewSelectedMachine: L,
  compactLayout: B = !1
}) {
  const O = gB(r);
  return O
    ? u.jsx(yHe, {
        reader: O,
        synthLab: g,
        update: x,
        available: a,
        busy: !!o,
        preview: L,
        compact: B
      })
    : r === "raw-darkpsy-oscillator"
      ? u.jsxs("section", {
          className: "rounded border border-neutral-800 p-3 text-xs text-neutral-400",
          children: [
            u.jsx("div", {
              className: "mb-2 font-semibold text-fuchsia-100",
              children: "Synth-Labor · Pure Dieter"
            }),
            "Pure Dieter reads the raw synthesis mode and waveform mix from the saved project. These sound parameters are shaped in the Waveform and Direct Renderer sections before saving.",
            a
              ? u.jsx("button", {
                  type: "button",
                  disabled: !!o,
                  onClick: L,
                  className: "mt-2 block rounded border border-neutral-700 px-2 py-1",
                  children: "Listen to Pure Dieter"
                })
              : null
          ]
        })
      : u.jsx("div", {
          className: B
            ? "rounded border border-neutral-800/70 bg-neutral-950/60 p-0"
            : "rounded-xl border border-neutral-800 bg-neutral-950/75 p-4",
          "data-xensonar-carrier-integral-device-rack": "true",
          "data-xensonar-carrier-integral-value-source": e,
          "data-xensonar-carrier-integral-stored-entry-token": "stored-entry",
          children: u.jsxs("div", {
            className: B
              ? "rounded border border-fuchsia-800/55 bg-black/35"
              : "mt-3 rounded-xl border border-fuchsia-800/55 bg-black/45 shadow-[0_0_18px_rgba(217,70,239,0.06)]",
            "data-xensonar-carrier-integral-layer-switcher": "true",
            "data-xensonar-carrier-integral-lab-switcher-highlight": "true",
            children: [
              u.jsxs("div", {
                className: "grid grid-cols-2 border-b border-neutral-800 bg-neutral-950/80",
                children: [
                  u.jsxs("button", {
                    type: "button",
                    onClick: () => n("gestalt"),
                    className: `flex items-center justify-between border-t-2 ${B ? "px-2 py-2 text-[10px] tracking-[0.12em]" : "px-3 py-4 text-[11px] tracking-[0.2em]"} text-left font-semibold uppercase transition ${t === "gestalt" ? "border-t-cyan-300 bg-cyan-950/35 text-cyan-50 shadow-[inset_0_0_18px_rgba(34,211,238,0.08)]" : "border-t-transparent text-cyan-200/55 hover:bg-cyan-950/20 hover:text-cyan-100"}`,
                    "data-xensonar-carrier-integral-lesart-lab-toggle": "true",
                    children: [
                      u.jsxs("span", {
                        children: [
                          "∿ Figure Interpretation",
                          u.jsx("span", {
                            className: "sr-only",
                            children: " Interpretation Device"
                          })
                        ]
                      }),
                      u.jsx("span", { children: t === "gestalt" ? "▲" : "▼" })
                    ]
                  }),
                  u.jsxs("button", {
                    type: "button",
                    onClick: () => n("synth"),
                    className: `flex items-center justify-between border-l border-neutral-800 border-t-2 ${B ? "px-2 py-2 text-[10px] tracking-[0.12em]" : "px-3 py-4 text-[11px] tracking-[0.2em]"} text-left font-semibold uppercase transition ${t === "synth" ? "border-t-fuchsia-300 bg-fuchsia-950/35 text-fuchsia-50 shadow-[inset_0_0_18px_rgba(217,70,239,0.08)]" : "border-t-transparent text-fuchsia-200/55 hover:bg-fuchsia-950/20 hover:text-fuchsia-100"}`,
                    "data-xensonar-carrier-integral-synth-lab-toggle": "true",
                    children: [
                      u.jsx("span", { children: "⌁ Synth Lab" }),
                      u.jsx("span", { children: t === "synth" ? "▲" : "▼" })
                    ]
                  })
                ]
              }),
              u.jsx("div", {
                className: B ? "p-2" : "p-3",
                children:
                  t === "gestalt"
                    ? u.jsxs("div", {
                        className: B
                          ? "rounded border border-cyan-900/50 bg-cyan-950/10 p-2"
                          : "rounded-xl border border-cyan-900/50 bg-cyan-950/10 p-3",
                        "data-xensonar-carrier-integral-liquid-selection": "true",
                        children: [
                          u.jsxs("div", {
                            className: B
                              ? "flex items-center justify-end gap-2"
                              : "flex items-start justify-between gap-2",
                            children: [
                              B
                                ? null
                                : u.jsxs("div", {
                                    children: [
                                      u.jsx("div", {
                                        className:
                                          "text-[10px] uppercase tracking-[0.22em] text-cyan-300/80",
                                        children: "Figure Interpretation"
                                      }),
                                      u.jsx("div", {
                                        className: "mt-1 text-[11px] text-cyan-100/70",
                                        children: "direct · line · window · body."
                                      })
                                    ]
                                  }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => s({ paramsPatch: {}, source: "user" }),
                                className:
                                  "rounded border border-cyan-800/70 px-2 py-1 text-[10px] text-cyan-100 hover:bg-cyan-950/40",
                                children: "Reset Preset"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "mt-3 space-y-2",
                            children: [
                              u.jsx("div", {
                                className:
                                  "text-[10px] uppercase tracking-[0.22em] text-neutral-500",
                                children: FGe(r)
                              }),
                              u.jsx("div", {
                                className: "flex flex-wrap gap-1.5",
                                children: d.length
                                  ? d.map((T) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () => s({ bodySourceMode: T, source: "user" }),
                                          className: `rounded border px-2 py-1 ${i.bodySourceMode === T ? "border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                          children: IGe(T)
                                        },
                                        T
                                      )
                                    )
                                  : u.jsx("span", {
                                      className:
                                        "rounded border border-neutral-800 bg-neutral-950/55 px-2 py-1 text-[10px] text-neutral-500",
                                      children: "fixed · no donor-timbre switch"
                                    })
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "mt-3 space-y-2",
                            children: [
                              u.jsx("div", {
                                className:
                                  "text-[10px] uppercase tracking-[0.22em] text-neutral-500",
                                children: "Wertekombination"
                              }),
                              u.jsx("div", {
                                className: "flex flex-wrap gap-1.5",
                                children: p.length
                                  ? p.map((T) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () =>
                                            s({ presetId: T.id, paramsPatch: {}, source: "user" }),
                                          className: `rounded border px-2 py-1 ${i.presetId === T.id ? "border-cyan-500 bg-cyan-500/10 text-cyan-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                          title: T.intendedCarrierUse,
                                          children: T.label
                                        },
                                        T.id
                                      )
                                    )
                                  : u.jsx("span", {
                                      className: "text-neutral-600",
                                      children: "no value combinations"
                                    })
                              })
                            ]
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: () => b((T) => !T),
                            className:
                              "mt-3 w-full rounded border border-cyan-800/50 bg-cyan-950/20 px-3 py-1.5 text-left text-[10px] uppercase tracking-[0.18em] text-cyan-200 hover:bg-cyan-900/30",
                            children: f ? "Close Fine Tuning ▲" : "Open Fine Tuning / Lab ▼"
                          }),
                          f
                            ? u.jsxs("div", {
                                className: B
                                  ? "mt-2 grid gap-1.5 sm:grid-cols-2"
                                  : "mt-3 grid gap-2 sm:grid-cols-2",
                                "data-xensonar-carrier-integral-lesart-lab": "true",
                                children: [
                                  Hn({
                                    label: "Stimmenlimit",
                                    value: l.maxVoices,
                                    min: 1,
                                    max: 512,
                                    step: 1,
                                    warning: l.maxVoices > 180,
                                    onChange: (T) => c("maxVoices", T)
                                  }),
                                  Hn({
                                    label: "Linienlimit",
                                    value: l.maxLines,
                                    min: 1,
                                    max: 512,
                                    step: 1,
                                    warning: l.maxLines > 180,
                                    onChange: (T) => c("maxLines", T)
                                  }),
                                  Hn({
                                    label: "Fensterlimit",
                                    value: l.maxWindows,
                                    min: 1,
                                    max: 256,
                                    step: 1,
                                    warning: l.maxWindows > 72,
                                    onChange: (T) => c("maxWindows", T)
                                  }),
                                  Hn({
                                    label: "Minimum duration",
                                    value: l.minVoiceDurationBeats,
                                    min: 0,
                                    max: 2,
                                    step: 0.005,
                                    format: (T) => T.toFixed(3),
                                    warning: l.minVoiceDurationBeats <= 0.025,
                                    onChange: (T) => c("minVoiceDurationBeats", T)
                                  }),
                                  Hn({
                                    label: "Density Protection",
                                    value: l.densityCompression,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning:
                                      l.densityCompression < 0.08 || l.densityCompression > 0.9,
                                    onChange: (T) => c("densityCompression", T)
                                  }),
                                  Hn({
                                    label: "Cluster-Merge",
                                    value: l.clusterMergeStrength,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.clusterMergeStrength > 0.88,
                                    onChange: (T) => c("clusterMergeStrength", T)
                                  }),
                                  Hn({
                                    label: "Mikroversatz",
                                    value: l.microOffsetStrength,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.microOffsetStrength > 0.84,
                                    onChange: (T) => c("microOffsetStrength", T)
                                  }),
                                  Hn({
                                    label: "LocalField Depth",
                                    value: l.localFieldDepth,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.localFieldDepth > 0.9,
                                    onChange: (T) => c("localFieldDepth", T)
                                  }),
                                  Hn({
                                    label: "Stretch Elasticity",
                                    value: l.stretchElasticity,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.stretchElasticity > 0.9,
                                    onChange: (T) => c("stretchElasticity", T)
                                  }),
                                  Hn({
                                    label: "Headroom",
                                    value: l.headroomDb,
                                    min: -36,
                                    max: 3,
                                    step: 0.5,
                                    format: (T) => `${T.toFixed(1)} dB`,
                                    warning: l.headroomDb > -3,
                                    onChange: (T) => c("headroomDb", T)
                                  })
                                ]
                              })
                            : u.jsxs("div", {
                                className:
                                  "mt-3 rounded border border-neutral-800 bg-neutral-950/55 px-2 py-1.5 text-[10px] text-neutral-500",
                                children: [
                                  "lab collapsed · ",
                                  l.maxVoices,
                                  " Voices · Density",
                                  " ",
                                  la(l.densityCompression),
                                  " · Headroom",
                                  " ",
                                  l.headroomDb.toFixed(1),
                                  " dB"
                                ]
                              })
                        ]
                      })
                    : u.jsxs("div", {
                        className: B
                          ? "rounded border border-fuchsia-900/50 bg-fuchsia-950/10 p-2"
                          : "rounded-xl border border-fuchsia-900/50 bg-fuchsia-950/10 p-3",
                        "data-xensonar-carrier-integral-synth-lab": "true",
                        children: [
                          u.jsxs("div", {
                            className: B
                              ? "flex items-center justify-end gap-2"
                              : "flex items-start justify-between gap-2",
                            children: [
                              B
                                ? null
                                : u.jsxs("div", {
                                    children: [
                                      u.jsx("div", {
                                        className:
                                          "text-[10px] uppercase tracking-[0.22em] text-fuchsia-300/80",
                                        children: "Sound Body"
                                      }),
                                      u.jsx("div", {
                                        className: "mt-1 text-[11px] text-fuchsia-100/70",
                                        children:
                                          "Timbre Coloration · independent of HarmonicXplorE series"
                                      })
                                    ]
                                  }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () =>
                                  x({ presetId: "neutral-body", paramsPatch: {}, source: "user" }),
                                className:
                                  "rounded border border-fuchsia-800/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                children: "Base Body"
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className: B
                              ? "mt-2 flex flex-wrap items-center gap-1"
                              : "mt-3 flex flex-wrap items-center gap-1.5",
                            "data-xensonar-carrier-integral-timbre-presets": "true",
                            children: bB.map((T) =>
                              u.jsx(
                                "button",
                                {
                                  type: "button",
                                  onClick: () =>
                                    x({ presetId: T.id, paramsPatch: {}, source: "user" }),
                                  className: `rounded border px-2 py-1 ${g.presetId === T.id ? "border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                  title: T.summary,
                                  children: T.label
                                },
                                T.id
                              )
                            )
                          }),
                          r === "harmonic-xplore-direct-carrier"
                            ? u.jsxs("div", {
                                className:
                                  "mt-3 rounded-xl border border-lime-900/60 bg-lime-950/10 p-3",
                                "data-xensonar-carrier-integral-harmonic-xplore-truth-split":
                                  "true",
                                children: [
                                  u.jsxs("div", {
                                    className: "flex items-start justify-between gap-2",
                                    children: [
                                      u.jsxs("div", {
                                        children: [
                                          u.jsx("div", {
                                            className:
                                              "text-[10px] uppercase tracking-[0.22em] text-lime-300/80",
                                            children: "HarmonicXplorE Structure"
                                          }),
                                          u.jsxs("div", {
                                            className: "mt-1 text-[10px] text-lime-100/65",
                                            children: [
                                              R,
                                              " · ",
                                              E.partials.length,
                                              " Partials · Hash ",
                                              E.configHash
                                            ]
                                          })
                                        ]
                                      }),
                                      u.jsx("button", {
                                        type: "button",
                                        "data-xensonar-carrier-integral-synth-lab-inline-audition":
                                          "true",
                                        disabled: !a || o !== null,
                                        onClick: L,
                                        className:
                                          "rounded border border-emerald-800/70 bg-emerald-950/20 px-2 py-1 text-[10px] text-emerald-100 hover:bg-emerald-900/30 disabled:opacity-50",
                                        children: "Preview"
                                      })
                                    ]
                                  }),
                                  u.jsx("div", {
                                    className: "mt-3 flex flex-wrap gap-1.5",
                                    "data-xensonar-carrier-integral-harmonic-xplore-profiles":
                                      "true",
                                    children: SB.map((T) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () =>
                                            F({
                                              profileId: T.id,
                                              seriesType: T.seriesType,
                                              phase: T.phase
                                            }),
                                          className: `rounded border px-2 py-1 ${w.profileId === T.id ? "border-lime-500 bg-lime-500/10 text-lime-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                          title: T.summary,
                                          children: T.label
                                        },
                                        T.id
                                      )
                                    )
                                  }),
                                  u.jsxs("div", {
                                    className: "mt-3 grid gap-2 sm:grid-cols-4",
                                    children: [
                                      Hn({
                                        label: "Harmonic Count",
                                        value: w.count,
                                        min: 1,
                                        max: 32,
                                        step: 1,
                                        format: (T) => `${Math.round(T)}`,
                                        onChange: (T) => F({ count: T })
                                      }),
                                      Hn({
                                        label: "Damping",
                                        value: w.rolloff,
                                        min: 0.35,
                                        max: 2.25,
                                        step: 0.01,
                                        format: (T) => T.toFixed(2),
                                        onChange: (T) => F({ rolloff: T })
                                      }),
                                      Hn({
                                        label: "Detaildichte",
                                        value: w.detailDensity,
                                        min: 0.2,
                                        max: 1,
                                        step: 0.01,
                                        format: (T) => T.toFixed(2),
                                        onChange: (T) => F({ detailDensity: T })
                                      }),
                                      u.jsxs("label", {
                                        className:
                                          "grid gap-1 text-[10px] uppercase tracking-[0.14em] text-lime-100/60",
                                        children: [
                                          u.jsx("span", { children: "Register" }),
                                          u.jsxs("select", {
                                            value: w.registerFold,
                                            onChange: (T) => F({ registerFold: T.target.value }),
                                            className:
                                              "rounded border border-lime-800/60 bg-black/35 px-2 py-1 text-lime-50 outline-none focus:border-lime-400",
                                            children: [
                                              u.jsx("option", {
                                                value: "compact",
                                                children: "kompakt"
                                              }),
                                              u.jsx("option", {
                                                value: "balanced",
                                                children: "ausgewogen"
                                              }),
                                              u.jsx("option", { value: "open", children: "open" })
                                            ]
                                          })
                                        ]
                                      })
                                    ]
                                  }),
                                  u.jsxs("div", {
                                    className: "mt-2 flex flex-wrap items-center gap-1.5",
                                    "data-xensonar-carrier-integral-harmonic-xplore-detail-density":
                                      "true",
                                    children: [
                                      u.jsx("span", {
                                        className:
                                          "mr-1 text-[10px] uppercase tracking-[0.14em] text-lime-100/55",
                                        children: "Detailmodus"
                                      }),
                                      [
                                        [
                                          "balanced",
                                          "ausgewogen",
                                          "calmer 5.69 reading with fewer small intermediate candidates"
                                        ],
                                        [
                                          "dense",
                                          "dense",
                                          "higher carrier resolution: smaller painted structures contribute more strongly"
                                        ]
                                      ].map(([T, _, G]) =>
                                        u.jsx(
                                          "button",
                                          {
                                            type: "button",
                                            title: G,
                                            onClick: () =>
                                              F({
                                                detailMode: T,
                                                detailDensity:
                                                  T === "dense"
                                                    ? Math.max(w.detailDensity, 0.86)
                                                    : w.detailDensity
                                              }),
                                            className: `rounded border px-2 py-1 text-[10px] ${w.detailMode === T ? "border-lime-400 bg-lime-600/20 text-lime-50" : "border-lime-900/60 bg-black/25 text-lime-200/60 hover:bg-lime-950/35"}`,
                                            children: _
                                          },
                                          T
                                        )
                                      )
                                    ]
                                  }),
                                  u.jsxs("div", {
                                    className:
                                      "mt-2 rounded border border-lime-900/55 bg-black/25 px-2 py-1.5 text-[10px] text-lime-100/65",
                                    title: k ?? I ?? "HarmonicXplorE",
                                    children: [
                                      "Raw ",
                                      E.rawSeries.slice(0, 12).join(" : "),
                                      " · Render ",
                                      E.renderSeries.slice(0, 12).join(" : "),
                                      " · Details ",
                                      E.detailMode === "dense"
                                        ? "dense"
                                        : E.detailDensity.toFixed(2)
                                    ]
                                  })
                                ]
                              })
                            : null,
                          u.jsxs("div", {
                            className:
                              "mt-3 rounded border border-neutral-800 bg-neutral-950/55 px-2 py-1.5 text-[10px] text-neutral-500",
                            children: [
                              "Filter ",
                              Math.round(y.filterFrequency),
                              " Hz · Drive ",
                              la(y.drive),
                              " · Output ",
                              " ",
                              la(y.outputGain)
                            ]
                          }),
                          B
                            ? null
                            : u.jsx("button", {
                                type: "button",
                                onClick: () => v((T) => !T),
                                className:
                                  "mt-3 w-full rounded border border-fuchsia-800/50 bg-fuchsia-950/20 px-3 py-1.5 text-left text-[10px] uppercase tracking-[0.18em] text-fuchsia-200 hover:bg-fuchsia-900/30",
                                children: M ? "Close Synth Lab ▲" : "Shape Synth Manually ▼"
                              }),
                          M || B
                            ? u.jsxs("div", {
                                className: B
                                  ? "mt-2 grid gap-1.5 sm:grid-cols-2"
                                  : "mt-3 grid gap-2 sm:grid-cols-2",
                                "data-xensonar-carrier-integral-synth-lab-advanced": "true",
                                children: [
                                  Hn({
                                    label: "Sine",
                                    value: y.sine,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("sine", y.sine),
                                    onChange: (T) => A("sine", T)
                                  }),
                                  Hn({
                                    label: "Triangle",
                                    value: y.triangle,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("triangle", y.triangle),
                                    onChange: (T) => A("triangle", T)
                                  }),
                                  Hn({
                                    label: "Sawtooth",
                                    value: y.sawtooth,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("sawtooth", y.sawtooth),
                                    onChange: (T) => A("sawtooth", T)
                                  }),
                                  Hn({
                                    label: "Square",
                                    value: y.square,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("square", y.square),
                                    onChange: (T) => A("square", T)
                                  }),
                                  Hn({
                                    label: "Sub",
                                    value: y.sub,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("sub", y.sub),
                                    onChange: (T) => A("sub", T)
                                  }),
                                  Hn({
                                    label: "Overtones",
                                    value: y.overtone,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("overtone", y.overtone),
                                    onChange: (T) => A("overtone", T)
                                  }),
                                  Hn({
                                    label: "Detune",
                                    value: y.detuneCents,
                                    min: -48,
                                    max: 48,
                                    step: 1,
                                    format: (T) => `${Math.round(T)} ct`,
                                    warning: lo("detuneCents", y.detuneCents),
                                    onChange: (T) => A("detuneCents", T)
                                  }),
                                  Hn({
                                    label: "Harmonic Spread",
                                    value: y.harmonicSpread,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("harmonicSpread", y.harmonicSpread),
                                    onChange: (T) => A("harmonicSpread", T)
                                  }),
                                  Hn({
                                    label: "Filter",
                                    value: y.filterFrequency,
                                    min: 160,
                                    max: 7200,
                                    step: 10,
                                    format: (T) => `${Math.round(T)} Hz`,
                                    warning: lo("filterFrequency", y.filterFrequency),
                                    onChange: (T) => A("filterFrequency", T)
                                  }),
                                  Hn({
                                    label: "Filter-Q",
                                    value: y.filterQ,
                                    min: 0.1,
                                    max: 8,
                                    step: 0.05,
                                    format: (T) => T.toFixed(2),
                                    warning: lo("filterQ", y.filterQ),
                                    onChange: (T) => A("filterQ", T)
                                  }),
                                  Hn({
                                    label: "Attack",
                                    value: y.attackScale,
                                    min: 0.005,
                                    max: 0.6,
                                    step: 0.005,
                                    format: (T) => T.toFixed(3),
                                    warning: lo("attackScale", y.attackScale),
                                    onChange: (T) => A("attackScale", T)
                                  }),
                                  Hn({
                                    label: "Release",
                                    value: y.releaseScale,
                                    min: 0.04,
                                    max: 1.4,
                                    step: 0.01,
                                    format: (T) => T.toFixed(2),
                                    warning: lo("releaseScale", y.releaseScale),
                                    onChange: (T) => A("releaseScale", T)
                                  }),
                                  Hn({
                                    label: "Transient",
                                    value: y.transientGain,
                                    min: 0,
                                    max: 0.45,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("transientGain", y.transientGain),
                                    onChange: (T) => A("transientGain", T)
                                  }),
                                  Hn({
                                    label: "Stereo Width",
                                    value: y.panSpread,
                                    min: 0,
                                    max: 0.65,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("panSpread", y.panSpread),
                                    onChange: (T) => A("panSpread", T)
                                  }),
                                  Hn({
                                    label: "Drive",
                                    value: y.drive,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("drive", y.drive),
                                    onChange: (T) => A("drive", T)
                                  }),
                                  Hn({
                                    label: "Output",
                                    value: y.outputGain,
                                    min: 0.18,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("outputGain", y.outputGain),
                                    onChange: (T) => A("outputGain", T)
                                  })
                                ]
                              })
                            : null
                        ]
                      })
              })
            ]
          })
        });
}
function nz(e) {
  return Math.round(e * 100)
    .toString()
    .padStart(2, "0");
}
function SHe(e) {
  if (!e.selectedProject || !e.gestureStrip) return null;
  const t = e.normalizeSelection(e.gestureSelection),
    n = nz(t.start),
    r = nz(t.end);
  return {
    projectId: e.selectedProject.id,
    projectName: e.selectedProject.name,
    spectralSelection: e.createSpectralSelection(e.gestureStrip, e.gestureSelection),
    normalizedSelection: t,
    startLabel: n,
    endLabel: r,
    sampleName: `${e.selectedProject.name} ${n}-${r}.wav`
  };
}
function vHe(e) {
  const t = e.dbVerified ? "DB confirmed" : "DB unconfirmed";
  return `Sample saved · ${e.renderMachineLabel} · ${e.sampleName} · ${t} · ${e.durationSec.toFixed(2)}s`;
}
function AHe(e) {
  return e instanceof Error ? e.message : "Could not save sample";
}
async function xHe(e) {
  const { sampleRequest: t, snapshot: n } = e;
  return {
    buffer: await xt.renderToBuffer(t.spectralSelection, n.synthMode, n.waveformMix),
    renderMachineId: "spectral-raw-fallback",
    renderMachineLabel: "Spectral Forge Rohbuffer",
    renderPath: "spectral-raw-fallback",
    sampleName: t.sampleName
  };
}
function MHe(e, t, n) {
  const r = [...e];
  switch (t) {
    case "manual": {
      const a = new Map(n.map((o, i) => [o, i]));
      r.sort((o, i) => {
        const s = a.get(o.id),
          l = a.get(i.id);
        return s !== void 0 && l !== void 0
          ? s - l
          : s !== void 0
            ? -1
            : l !== void 0
              ? 1
              : i.updatedAt - o.updatedAt;
      });
      break;
    }
    case "name-asc":
      r.sort((a, o) => a.name.localeCompare(o.name, "de", { sensitivity: "base" }));
      break;
    case "created-desc":
      r.sort((a, o) => o.createdAt - a.createdAt);
      break;
    case "updated-desc":
    default:
      r.sort((a, o) => o.updatedAt - a.updatedAt);
      break;
  }
  return r;
}
function wHe(e) {
  return e.map((t) => t.id);
}
function RHe(e) {
  const { entries: t, manualOrder: n, dragId: r, targetId: a, operation: o } = e;
  if (!r || r === a) return null;
  const i = new Set(t.map((f) => f.id)),
    s = (n.length ? n : t.map((f) => f.id)).filter((f) => i.has(f));
  (s.includes(r) || s.push(r), s.includes(a) || s.push(a));
  const l = s.filter((f) => f !== r),
    c = l.indexOf(a);
  if (c < 0) return null;
  if (o === "swap") {
    const f = s.indexOf(r),
      b = s.indexOf(a);
    if (f < 0 || b < 0) return null;
    const g = [...s];
    return ((g[f] = a), (g[b] = r), g);
  }
  const d = o === "insert-after" ? c + 1 : c,
    p = [...l];
  return (p.splice(d, 0, r), p);
}
function CHe(e) {
  return e instanceof Error ? e.message : "Bibliotheksaktion fehlgeschlagen";
}
function kHe(e) {
  return { selectedProjectId: e.id, projectName: e.name, libraryMessage: `gesichert · ${e.name}` };
}
function PHe(e, t) {
  return e.filter((n) => n !== t);
}
function IHe(e) {
  const t = e.selectedProjectName ?? e.projectName;
  return { selectedProjectId: null, deletedName: t, libraryMessage: `deleted · ${t}` };
}
function EHe(e) {
  return {
    selectedProjectId: e.id,
    projectName: e.name,
    auditionValueSource: "stored-entry",
    auditionError: null,
    libraryMessage: `loaded onto workbench · values active · ${e.name}`
  };
}
function FHe(e) {
  return { selectedProjectId: e.id, projectName: e.name, libraryMessage: `loaded · ${e.name}` };
}
function THe(e) {
  const t = cB((T) => T.entries),
    [n, r] = P.useState(e.materialExportName || "spectral-forge-project"),
    [a, o] = P.useState(null),
    [i, s] = P.useState("updated-desc"),
    [l, c] = P.useState(!1),
    [d, p] = P.useState(null),
    [f, b] = P.useState(null),
    [g, y] = P.useState([]),
    [x, A] = P.useState(null);
  P.useEffect(() => {
    !a && e.materialExportName && r(e.materialExportName);
  }, [e.materialExportName, a]);
  const M = P.useMemo(() => MHe(t, i, g), [t, i, g]),
    v = P.useMemo(() => M.find((T) => T.id === a) ?? null, [a, M]),
    w = (T, _) => {
      ((_.dataTransfer.effectAllowed = "move"),
        _.dataTransfer.setData("text/plain", T),
        g.length === 0 && y(wHe(M)),
        s("manual"),
        A({ dragId: T, overId: null, operation: null }));
    },
    R = (T, _) => {
      if (!x) return;
      _.preventDefault();
      const G = tz(_);
      ((_.dataTransfer.dropEffect = "move"),
        A((j) =>
          j ? { ...j, overId: T, operation: G } : { dragId: x.dragId, overId: T, operation: G }
        ));
    },
    k = (T, _) => {
      _.preventDefault();
      const G = x?.dragId ?? _.dataTransfer.getData("text/plain");
      if (!G || G === T) {
        A(null);
        return;
      }
      const j = x?.operation ?? tz(_),
        N = RHe({ entries: M, manualOrder: g, dragId: G, targetId: T, operation: j });
      (N && y(N), s("manual"), A(null));
    },
    I = async (T) => {
      (c(!0), b(null), p(null));
      try {
        return (await T(), !0);
      } catch (_) {
        return (b(CHe(_)), !1);
      } finally {
        c(!1);
      }
    },
    E = (T) => {
      const _ = dHe({
        storedSelection: T.carrierIntegralSelection,
        storedSynthLab: T.carrierIntegralSynthLab,
        storedHarmonicXplore: T.carrierIntegralHarmonicXplore
      });
      (_.selectionPatch && e.setCarrierIntegralSelection(_.selectionPatch),
        _.synthLabPatch && e.setCarrierIntegralSynthLab(_.synthLabPatch),
        _.harmonicXplorePatch && e.setCarrierIntegralHarmonicXplore(_.harmonicXplorePatch));
    };
  return {
    projectName: n,
    setProjectName: r,
    selectedProjectId: a,
    setSelectedProjectId: o,
    librarySortMode: i,
    setLibrarySortMode: s,
    libraryBusy: l,
    setLibraryBusy: c,
    libraryMessage: d,
    setLibraryMessage: p,
    libraryError: f,
    setLibraryError: b,
    manualLibraryOrder: g,
    libraryDrag: x,
    setLibraryDrag: A,
    sortedLibraryEntries: M,
    selectedProject: v,
    beginLibraryDrag: w,
    updateLibraryDragOver: R,
    finishLibraryDrop: k,
    runLibraryAction: I,
    applyStoredDeviceValuesFromSnapshot: E,
    saveAsNewProject: () =>
      I(async () => {
        const T = await X7({ name: n, snapshot: e.createProjectSnapshot() }),
          _ = kHe(T);
        (o(_.selectedProjectId), r(_.projectName), p(_.libraryMessage));
      }),
    deleteSelectedProject: () =>
      I(async () => {
        if (!a) return;
        const T = IHe({ selectedProjectId: a, selectedProjectName: v?.name, projectName: n });
        (await pFe(a), y((_) => PHe(_, a)), o(T.selectedProjectId), p(T.libraryMessage));
      }),
    selectLibraryEntry: (T) =>
      void I(async () => {
        const _ = await jd(T.id);
        E(_);
        const G = EHe(T);
        (o(G.selectedProjectId),
          r(G.projectName),
          e.setAuditionValueSource(G.auditionValueSource),
          e.setAuditionError(G.auditionError),
          p(G.libraryMessage));
      }),
    loadLibraryEntry: async (T) => {
      (await I(async () => {
        const G = await jd(T.id);
        (e.loadProjectSnapshot(G), E(G));
        const j = FHe(T);
        (o(j.selectedProjectId),
          r(j.projectName),
          e.setAuditionValueSource("stored-entry"),
          p(`opened in SpectralForge · ${T.name}`));
      })) && (e.onClose(), e.onOpenInSpectralForge?.());
    }
  };
}
function LHe(e) {
  const [t, n] = P.useState(null),
    [r, a] = P.useState(null),
    [o, i] = P.useState(0),
    [s, l] = P.useState(0.82),
    [c, d] = P.useState(108),
    [p, f] = P.useState(null),
    b = r ?? e.selectedMachine,
    g = async (v, w) => {
      (n(v), e.setAuditionError(null));
      try {
        await w();
      } catch (R) {
        e.setAuditionError(R instanceof Error ? R.message : "Preview could not be started");
      } finally {
        n(null);
      }
    },
    y = (v, w, R = "right-override") =>
      void g(v_e({ entryId: v.id, machineId: w, valueSource: R }), async () => {
        const k = await jd(v.id),
          I = await IK(
            OB({
              projectName: v.name,
              snapshot: k,
              machineId: w,
              valueSource: R,
              selection: e.selection,
              synthLab: e.synthLab,
              harmonicXplore: e.harmonicXplore,
              previewPitchSemitones: o,
              previewGain: TGe(w, s),
              previewBpm: c,
              onAudioPosition: (E) => f(Math.max(0, Math.min(1, E))),
              onAudioEnd: () => f(null)
            })
          );
        (e.setSelectedProjectId(v.id),
          e.setProjectName(v.name),
          e.setAuditionValueSource(R),
          I.played || e.setAuditionError(I.reason));
      }),
    x = (v, w) => {
      const R = x_e({ machineId: w });
      (e.setCarrierIntegralSelection(R.selectionPatch),
        a(R.lastPreviewMachineId),
        e.setAuditionValueSource(R.auditionValueSource),
        f(null),
        y(v, w, R.auditionValueSource));
    },
    A = P.useRef(t);
  A.current = t;
  const M = P.useRef(y);
  return (
    (M.current = y),
    P.useEffect(() => {
      const v = e.selectedProject;
      if (!v || !r) return;
      let w;
      const R = () => {
        if (A.current) {
          w = window.setTimeout(R, 40);
          return;
        }
        M_e({ lastPreviewMachineId: r, auditionBusyKey: null }) &&
          M.current(v, r, "right-override");
      };
      return ((w = window.setTimeout(R, S_e)), () => window.clearTimeout(w));
    }, [
      o,
      s,
      c,
      e.synthLab.presetId,
      e.synthLab.paramsPatch,
      e.synthLab.readerSettings,
      e.harmonicXplore.profileId,
      e.harmonicXplore.count,
      e.harmonicXplore.rolloff,
      e.harmonicXplore.registerFold,
      e.harmonicXplore.phase,
      e.harmonicXplore.detailDensity,
      e.harmonicXplore.detailMode
    ]),
    {
      auditionBusyKey: t,
      lastPreviewMachineId: r,
      activeSignalMachine: b,
      previewPitchSemitones: o,
      setPreviewPitchSemitones: i,
      previewVolume: s,
      setPreviewVolume: l,
      previewBpm: c,
      setPreviewBpm: d,
      gesturePlayheadRatio: p,
      setGesturePlayheadRatio: f,
      auditionLibraryEntry: y,
      previewThroughMachine: x
    }
  );
}
const BHe = [
  "raw-darkpsy-oscillator",
  "harmonic-xplore-direct-carrier",
  "spektral-synthese-body",
  "branch-a-line-traffic",
  "branch-b573-synth-window",
  "branch-c-interval-body"
];
function DHe({
  onClose: e,
  onOpenInSpectralForge: t,
  initialFocusIntent: n = null,
  onInitialFocusConsumed: r
}) {
  const a = P.useMemo(() => TK(), []),
    o = pe((Se) => Se.carrierIntegralSelection),
    i = pe((Se) => Se.carrierIntegralSynthLab),
    s = pe((Se) => Se.carrierIntegralHarmonicXplore),
    l = pe((Se) => Se.setCarrierIntegralSelection),
    c = pe((Se) => Se.setCarrierIntegralSynthLab),
    d = pe((Se) => Se.setCarrierIntegralHarmonicXplore),
    p = ZS(o),
    f = MR(i),
    b = mc(s.profileId),
    g = eU(s.profileId),
    y = RR({ synthLab: i, harmonicXplore: s }),
    x = rU(s),
    A = a.machineItems.find((Se) => Se.id === o.machineId) ?? a.machineItems[0],
    M = a.presetsByMachine[A.id] ?? [],
    v = A.id,
    w = c$(v, A.bodySourceModes),
    R = P.useMemo(() => lHe(a.machineItems.map((Se) => Se.id)), [a.machineItems]),
    k = pe((Se) => Se.createProjectSnapshot),
    I = pe((Se) => Se.loadProjectSnapshot),
    E = pe((Se) => Se.materialExport.name),
    [F, L] = P.useState(null),
    [B, O] = P.useState("right-override"),
    [T, _] = P.useState(!1),
    [G, j] = P.useState(!1),
    [N, W] = P.useState("synth"),
    [V, U] = P.useState(null),
    [H, q] = P.useState({ start: 0.12, end: 0.38 }),
    [K, Y] = P.useState(!1),
    J = P.useRef(null),
    Z = P.useRef(null),
    te = P.useRef(null);
  P.useEffect(() => {
    Qje();
  }, []);
  const {
      projectName: X,
      setProjectName: Q,
      selectedProjectId: ne,
      setSelectedProjectId: ee,
      librarySortMode: ie,
      setLibrarySortMode: de,
      libraryBusy: oe,
      setLibraryBusy: ue,
      libraryMessage: fe,
      setLibraryMessage: he,
      libraryError: re,
      setLibraryError: le,
      libraryDrag: Ae,
      setLibraryDrag: ce,
      sortedLibraryEntries: ge,
      selectedProject: Ce,
      beginLibraryDrag: Re,
      updateLibraryDragOver: se,
      finishLibraryDrop: xe,
      runLibraryAction: Be,
      saveAsNewProject: Ie,
      deleteSelectedProject: Qe,
      selectLibraryEntry: Ne,
      loadLibraryEntry: Ue
    } = THe({
      materialExportName: E,
      createProjectSnapshot: k,
      loadProjectSnapshot: I,
      setCarrierIntegralSelection: l,
      setCarrierIntegralSynthLab: c,
      setCarrierIntegralHarmonicXplore: d,
      setAuditionValueSource: O,
      setAuditionError: L,
      onClose: e,
      onOpenInSpectralForge: t
    }),
    {
      auditionBusyKey: Ye,
      lastPreviewMachineId: Ve,
      activeSignalMachine: tt,
      previewPitchSemitones: dt,
      setPreviewPitchSemitones: gt,
      previewVolume: Ge,
      setPreviewVolume: Te,
      previewBpm: rt,
      setPreviewBpm: lt,
      gesturePlayheadRatio: ut,
      setGesturePlayheadRatio: at,
      previewThroughMachine: qe
    } = LHe({
      selectedProject: Ce,
      selectedMachine: v,
      selection: o,
      synthLab: i,
      harmonicXplore: s,
      auditionValueSource: B,
      setAuditionValueSource: O,
      setAuditionError: L,
      setSelectedProjectId: ee,
      setProjectName: Q,
      setCarrierIntegralSelection: l
    }),
    mt = a.targetItemsByMachine[tt] ?? [];
  (P.useEffect(() => {
    if (!n || te.current === n.token || !ge.length) return;
    te.current = n.token;
    const Se = iHe(ge, n);
    if (!Se) {
      (le("No matching figure found in the Lab Library. Please select one manually on the left."),
        r?.(n.token));
      return;
    }
    (ue(!0),
      le(null),
      he(null),
      jd(Se.id)
        .then((be) => {
          (I(be), ee(Se.id), Q(Se.name));
          const ve = cHe({ entry: Se, snapshot: be, intent: n, resolveMachine: R });
          (ve.selectionPatch && l(ve.selectionPatch),
            ve.synthLabPatch && c(ve.synthLabPatch),
            ve.harmonicXplorePatch && d(ve.harmonicXplorePatch),
            O(ve.auditionValueSource),
            W(ve.activeDeviceLayer),
            _(ve.showLesartLab),
            j(ve.showSynthLab),
            he(`Edit opened · ${Se.name}${ve.machineId ? ` · ${X_(ve.machineId)}` : ""}`),
            window.setTimeout(() => {
              Z.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 160));
        })
        .catch((be) => {
          le(`Figure could not be loaded: ${be instanceof Error ? be.message : String(be)}`);
        })
        .finally(() => {
          (ue(!1), r?.(n.token));
        }));
  }, [n, I, r, R, l, c, d, ge]),
    P.useEffect(() => {
      if (!Ce) {
        (U(null), at(null));
        return;
      }
      let Se = !1;
      return (
        jd(Ce.id)
          .then((be) => {
            Se || U({ projectId: Ce.id, spectralSnapshot: new Float32Array(be.spectralSnapshot) });
          })
          .catch(() => {
            Se || U(null);
          }),
        () => {
          Se = !0;
        }
      );
    }, [Ce?.id]));
  const It = () => {
      const Se = SHe({
        selectedProject: Ce,
        gestureStrip: V,
        gestureSelection: H,
        createSpectralSelection: nHe,
        normalizeSelection: UM
      });
      Se &&
        (Y(!0),
        le(null),
        he(null),
        (async () => {
          const be = await jd(Se.projectId),
            ve = await xHe({ sampleRequest: Se, snapshot: be }),
            Je = lg(ve.buffer),
            Oe = await u$({ blob: Je, name: ve.sampleName }),
            Xe = await gs(),
            it = Xe.some((Ze) => Ze.id === Oe.id);
          if (
            (qje({
              source: "carrier-integral-verwalten-panel",
              projectId: Se.projectId,
              projectName: Se.projectName,
              sampleId: Oe.id,
              sampleName: Oe.name,
              sampleDurationSec: Oe.durationSec,
              sampleSizeBytes: Oe.sizeBytes,
              renderMachineId: ve.renderMachineId,
              renderMachineLabel: ve.renderMachineLabel,
              renderPath: ve.renderPath,
              dbVerified: it,
              libraryEntryCount: Xe.length
            }),
            !it)
          )
            throw new Error(
              "Sample was written but is not yet visible in the sample database list."
            );
          he(
            vHe({
              sampleName: Oe.name,
              renderMachineLabel: ve.renderMachineLabel,
              durationSec: Oe.durationSec,
              dbVerified: it
            })
          );
        })()
          .catch((be) => {
            le(AHe(be));
          })
          .finally(() => {
            Y(!1);
          }));
    },
    Ct = (Se) =>
      Be(async () => {
        const be = await jd(Se.entry.id),
          ve = be.carrierIntegralSelection,
          Je = be.carrierIntegralSynthLab,
          Oe = be.carrierIntegralHarmonicXplore,
          Xe = mHe({
            targetId: Se.targetId,
            valueSource: B,
            currentMachine: v,
            lastPreviewMachine: Ve,
            currentSelection: o,
            currentSynthLab: i,
            currentHarmonicXplore: s,
            storedSelection: ve,
            storedSynthLab: Je,
            storedHarmonicXplore: Oe,
            entryMeta: Se.entry.carrierIntegral,
            resolveMachine: R,
            previewBpm: rt,
            previewVolume: Ge,
            previewPitchSemitones: dt
          }),
          it = await Wje({
            entry: Se.entry,
            snapshot: be,
            machineId: Xe.effectiveMachine,
            targetId: Se.targetId,
            targetLabel: Se.label,
            valueSource: Xe.effectiveValueSource,
            selectionOverride: Xe.selectionOverride,
            synthLabOverride: Xe.synthLabOverride,
            storedSynthLab: Xe.storedSynthLab,
            harmonicXploreOverride: Xe.harmonicXploreOverride,
            storedHarmonicXplore: Xe.storedHarmonicXplore,
            currentSynthLab: Xe.currentSynthLab,
            currentHarmonicXplore: Xe.currentHarmonicXplore,
            previewBpm: Xe.previewBpm,
            previewVolume: Xe.previewVolume,
            previewPitchSemitones: Xe.previewPitchSemitones
          });
        he(it.uiMessage);
      }),
    St = (Se, be) => l({ paramsPatch: { ...o.paramsPatch, [Se]: be }, source: "user" }),
    At = (Se, be) => c({ paramsPatch: { ...i.paramsPatch, [Se]: be }, source: "user" }),
    Et = (Se) => d({ ...Se, source: "user" });
  return u.jsx("div", {
    "data-hotkey-scope": "carrier-integral-manager",
    "data-xensonar-carrier-integral-verwalten": "true",
    className:
      "fixed inset-0 z-[150] flex items-start justify-center overflow-hidden bg-black/65 px-4 pb-4 pt-4",
    onKeyDownCapture: (Se) => {
      (Se.stopPropagation(), Se.key === "Escape" && Se.preventDefault());
    },
    children: u.jsxs("div", {
      className:
        "flex max-h-[calc(100vh-2rem)] w-full max-w-[96rem] flex-col overflow-hidden rounded-2xl border border-violet-800/70 bg-neutral-950 text-[11px] text-neutral-300 shadow-2xl shadow-black/60",
      onMouseDown: (Se) => Se.stopPropagation(),
      children: [
        u.jsxs("div", {
          className:
            "flex items-start justify-between gap-3 border-b border-neutral-800 bg-neutral-900/40 px-4 py-3",
          children: [
            u.jsxs("div", {
              children: [
                u.jsxs("div", {
                  className:
                    "flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-violet-300/80",
                  children: [
                    u.jsx("span", {
                      className: "text-base leading-none",
                      "aria-hidden": "true",
                      children: "🌈"
                    }),
                    u.jsx("span", { children: "Carrier Integral Workbench" })
                  ]
                }),
                u.jsx("div", {
                  className: "mt-1 text-base font-semibold text-violet-50",
                  children: "Sound Prism for Carrier Figures"
                }),
                u.jsxs("div", {
                  className: "mt-1 flex flex-wrap gap-2 text-[10px] text-violet-100/70",
                  children: [
                    u.jsx("span", { children: "◇ Choose Figure" }),
                    u.jsx("span", { children: "∿ Listen to Prism" }),
                    u.jsx("span", { children: "⌁ Shape Body" }),
                    u.jsx("span", { children: "⇢ Apply" })
                  ]
                })
              ]
            }),
            u.jsx("button", {
              type: "button",
              onClick: e,
              "aria-label": "Close Window",
              className:
                "rounded-full border border-violet-800/70 px-3 py-1 text-base font-bold leading-none text-violet-100 hover:bg-violet-950/40",
              children: "×"
            })
          ]
        }),
        u.jsxs("div", {
          className:
            "grid min-h-0 flex-1 gap-0 overflow-hidden lg:grid-cols-[20rem_minmax(28rem,1fr)]",
          children: [
            u.jsx(sHe, {
              projectName: X,
              onProjectNameChange: Q,
              libraryBusy: oe,
              selectedProjectId: ne,
              librarySortMode: ie,
              onLibrarySortModeChange: de,
              libraryMessage: fe,
              libraryError: re,
              sortedLibraryEntries: ge,
              libraryDrag: Ae,
              onSaveAsNewProject: Ie,
              onDeleteSelectedProject: Qe,
              onSelectLibraryEntry: Ne,
              onBeginLibraryDrag: Re,
              onUpdateLibraryDragOver: se,
              onFinishLibraryDrop: xe,
              onClearLibraryDrag: () => ce(null)
            }),
            u.jsx("div", {
              ref: J,
              className: "min-h-0 overflow-y-auto bg-[#08080b] p-5",
              children: Ce
                ? u.jsxs("div", {
                    className: "mx-auto max-w-6xl space-y-5",
                    children: [
                      u.jsxs("div", {
                        className:
                          "relative overflow-hidden rounded-2xl border border-fuchsia-600/45 bg-fuchsia-950/10 p-5 shadow-lg",
                        "data-xensonar-carrier-integral-focus-deck": "true",
                        children: [
                          u.jsx("div", {
                            className: "absolute left-0 top-0 h-full w-1 bg-fuchsia-500"
                          }),
                          u.jsxs("div", {
                            className: "flex flex-wrap items-start justify-between gap-3",
                            children: [
                              u.jsxs("div", {
                                children: [
                                  u.jsx("div", {
                                    className:
                                      "text-[10px] uppercase tracking-[0.25em] text-fuchsia-300/80",
                                    children: "2 · ∿ Preview Deck"
                                  }),
                                  u.jsx("div", {
                                    className: "mt-1 text-xl font-bold text-white",
                                    children: Ce.name
                                  }),
                                  u.jsx("div", {
                                    className: "mt-1 text-xs text-neutral-400",
                                    children: "◇ Figure · ∿ Lens · ⌁ Sound Body"
                                  })
                                ]
                              }),
                              u.jsx("div", {
                                className: "flex flex-wrap gap-2",
                                children: u.jsx("button", {
                                  type: "button",
                                  disabled: oe || Ye !== null,
                                  onClick: () => void Ue(Ce),
                                  className:
                                    "rounded-xl border border-cyan-600/80 bg-cyan-950/35 px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-50 shadow-[0_0_18px_rgba(6,182,212,0.12)] hover:bg-cyan-900/35 disabled:opacity-50",
                                  title: "Open Project in SpectralForge",
                                  children: "Open in SpectralForge"
                                })
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className: "mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5",
                            children: BHe.map((Se) => {
                              const be = mo(Se),
                                ve = l$(Se),
                                Je = v === Se,
                                Oe = Ye === `${Ce.id}:${Se}:right-override`;
                              return u.jsxs(
                                "button",
                                {
                                  type: "button",
                                  disabled: Ye !== null,
                                  onClick: () => qe(Ce, Se),
                                  className: `rounded-xl border p-3 text-left transition ${Oe ? "border-emerald-400 bg-emerald-900/30 text-emerald-100" : Je ? ve.active : "border-neutral-700 bg-neutral-900/80 text-neutral-200 hover:border-fuchsia-400 hover:bg-fuchsia-900/20"}`,
                                  title: be.summary,
                                  children: [
                                    u.jsxs("div", {
                                      className: "flex items-center justify-between gap-2",
                                      children: [
                                        u.jsxs("span", {
                                          className: "flex items-center gap-2 font-semibold",
                                          children: [
                                            u.jsx("span", {
                                              className: `rounded border px-1.5 py-0.5 text-[11px] ${ve.chip}`,
                                              children: ve.glyph
                                            }),
                                            X_(Se)
                                          ]
                                        }),
                                        u.jsx("span", {
                                          className: Oe ? "text-emerald-300" : "text-neutral-500",
                                          children: Oe ? "■" : "▶"
                                        })
                                      ]
                                    }),
                                    u.jsx("div", {
                                      className:
                                        "mt-1 text-[10px] leading-relaxed text-neutral-500",
                                      children: ve.label
                                    })
                                  ]
                                },
                                Se
                              );
                            })
                          }),
                          u.jsxs("div", {
                            className:
                              "mt-4 rounded-xl border border-violet-900/55 bg-black/35 p-3",
                            "data-xensonar-carrier-integral-gesture-strip": "true",
                            children: [
                              u.jsxs("div", {
                                className:
                                  "flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-violet-200/80",
                                children: [
                                  u.jsx("span", { children: "◇ Shape Extract" }),
                                  u.jsx("button", {
                                    type: "button",
                                    disabled: !V || K,
                                    onClick: It,
                                    className:
                                      "rounded border border-violet-700/80 bg-violet-950/30 px-2 py-1 text-violet-100 hover:bg-violet-900/35 disabled:opacity-45",
                                    children: K ? "Saving …" : "Save Selection as Sample"
                                  })
                                ]
                              }),
                              u.jsx(rHe, {
                                snapshot: V,
                                selection: H,
                                playheadRatio: ut,
                                onSelectionChange: q
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className:
                              "mt-4 grid gap-2 border-t border-fuchsia-900/35 pt-3 sm:grid-cols-3",
                            "data-xensonar-carrier-integral-preview-controls": "true",
                            children: [
                              Hn({
                                label: "Pitch",
                                value: dt,
                                min: -24,
                                max: 24,
                                step: 1,
                                format: (Se) => `${Se > 0 ? "+" : ""}${Math.round(Se)} st`,
                                onChange: gt
                              }),
                              Hn({
                                label: "Volume",
                                value: Ge,
                                min: 0.1,
                                max: 1,
                                step: 0.01,
                                format: la,
                                onChange: Te
                              }),
                              Hn({
                                label: "BPM",
                                value: rt,
                                min: 45,
                                max: 180,
                                step: 1,
                                format: (Se) => `${Math.round(Se)}`,
                                onChange: lt
                              })
                            ]
                          }),
                          F
                            ? u.jsx("div", {
                                className:
                                  "mt-3 rounded border border-amber-900/70 bg-amber-950/30 px-3 py-2 text-[10px] text-amber-100",
                                children: F
                              })
                            : null
                        ]
                      }),
                      u.jsx(d$, {
                        auditionValueSource: B,
                        activeDeviceLayer: N,
                        setActiveDeviceLayer: W,
                        selectedMachine: v,
                        selectedProjectAvailable: !!Ce,
                        auditionBusyKey: Ye,
                        selection: o,
                        setCarrierIntegralSelection: l,
                        params: p,
                        updateMachineParam: St,
                        shownBodySourceModes: w,
                        selectedPresets: M,
                        showLesartLab: T,
                        setShowLesartLab: _,
                        synthLab: i,
                        synthParams: f,
                        setCarrierIntegralSynthLab: c,
                        updateSynthParam: At,
                        showSynthLab: G,
                        setShowSynthLab: j,
                        harmonicXplore: s,
                        harmonicXploreSummary: x,
                        harmonicXploreDescriptor: g,
                        harmonicXploreProfileSummary: b?.summary,
                        harmonicXploreConfig: y,
                        updateHarmonicXplore: Et,
                        onPreviewSelectedMachine: () => {
                          Ce && qe(Ce, v);
                        }
                      }),
                      u.jsx("div", {
                        className: "sr-only",
                        "data-xensonar-carrier-integral-signal-path": "true",
                        children: "Figure · Lens · Sound Body"
                      }),
                      u.jsx(bHe, {
                        ref: Z,
                        selectedMachine: tt,
                        selectedTargets: mt,
                        selectedProjectAvailable: !!Ce,
                        libraryBusy: oe,
                        onSend: ({ targetId: Se, label: be }) => {
                          Ce && Ct({ entry: Ce, targetId: Se, label: be });
                        }
                      })
                    ]
                  })
                : u.jsx("div", {
                    className:
                      "flex min-h-[24rem] items-center justify-center rounded-2xl border-2 border-dashed border-neutral-800 bg-neutral-950/45 p-6 text-center text-neutral-500",
                    children: u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-sm text-neutral-300",
                          children: "No figure loaded yet."
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-[11px]",
                          children: "choose on the left · then listen"
                        })
                      ]
                    })
                  })
            })
          ]
        })
      ]
    })
  });
}
const uS = "xensonar:open-carrier-integral-editor",
  KM = "xensonar:carrier-integral-editor-intent";
function bp(e) {
  return typeof e == "string" && e.trim().length > 0 ? e.trim() : void 0;
}
function XB(e) {
  if (!e || typeof e != "object") return null;
  const t = e,
    n = bp(t.token) ?? `carrier-editor:${Date.now().toString(36)}`,
    r = typeof t.createdAt == "number" && Number.isFinite(t.createdAt) ? t.createdAt : Date.now(),
    a =
      t.reason === "missing-pink-plan" || t.reason === "edit-audio-paint-entry"
        ? t.reason
        : "edit-audio-paint-entry",
    o = t.focusTarget === "library" ? "library" : "melodic-pink-send";
  return {
    token: n,
    createdAt: r,
    reason: a,
    materialEntryId: bp(t.materialEntryId),
    materialName: bp(t.materialName),
    carrierProjectId: bp(t.carrierProjectId),
    carrierProjectName: bp(t.carrierProjectName),
    machineId: bp(t.machineId),
    prism: bp(t.prism),
    focusTarget: o
  };
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */
function QE() {
  if (typeof window > "u") return null;
  try {
    const e = window.sessionStorage.getItem(KM);
    return e ? XB(JSON.parse(e)) : null;
  } catch {
    return null;
  }
}
function _He(e) {
  if (!(typeof window > "u"))
    try {
      if (!e) {
        window.sessionStorage.removeItem(KM);
        return;
      }
      const t = QE();
      (!t || t.token === e) && window.sessionStorage.removeItem(KM);
    } catch {}
}
/* xen-lazy:canonical */
/* F3.4: The rack library is selection + miniature view, not a second synthesis workbench.
   Keep DHe only for legacy external requests that explicitly need its advanced workflows. */
function __F34LibrarySmallView({ snapshot }) {
  const ref = P.useRef(null);
  P.useEffect(() => {
    if (ref.current && snapshot?.spectralSnapshot) tHe(ref.current, snapshot.spectralSnapshot);
  }, [snapshot]);
  return u.jsx("div", {
    className: "f34-library-mini-view",
    children: snapshot?.spectralSnapshot
      ? u.jsxs(P.Fragment, {
          children: [
            u.jsx("canvas", {
              ref,
              role: "img",
              "aria-label": "Small View of saved carrier drawing"
            }),
            u.jsx("span", {
              className: "f34-library-mini-upload-arrow",
              "aria-hidden": true,
              children: u.jsx("svg", {
                viewBox: "0 0 36 36",
                focusable: "false",
                children: u.jsx("path", { d: "M18 3L34 18H25V33H11V18H2Z" })
              })
            })
          ]
        })
      : u.jsx("div", { className: "f34-library-mini-empty", children: "No drawing available" })
  });
}
/* ML-FIGURE-SEND-P1 */
const __xenSavedFigureInFlight = new Map();
/* The saved Figure library is the source of truth. This adapter does not
   select or load the figure into the live Spectral Forge painting canvas. */
async function __xenSendSavedFigureProject(projectId, expectedUpdatedAt) {
  if (__xenSavedFigureInFlight.has(projectId)) return __xenSavedFigureInFlight.get(projectId);
  const operation = (async () => {
    const saved = await Y7(projectId);
    if (expectedUpdatedAt != null && saved.updatedAt !== expectedUpdatedAt)
      throw new Error("Saved figure was modified since selection. Re-select it before sending.");
    if (!saved.snapshot?.spectralSnapshot)
      throw new Error("Selected project has no stored Carrier geometry.");
    const snapshot = saved.snapshot,
      exportInfo = snapshot.materialExport;
    if (!exportInfo) throw new Error("Saved figure lacks its timing and material settings.");
    const state = {
      ...pe.getState(),
      ...snapshot,
      selectedProjectId: saved.id,
      renderVersion: saved.updatedAt,
      materialExport: exportInfo,
      createProjectSnapshot: () => snapshot,
      carrierIntegralSelection: snapshot.carrierIntegralSelection,
      carrierIntegralSynthLab: snapshot.carrierIntegralSynthLab,
      carrierIntegralHarmonicXplore: snapshot.carrierIntegralHarmonicXplore
    };
    const plan = __xenForgePinkPlan(state, null, { pitchSemis: 0, sourceName: saved.name });
    if (!plan.detail) throw new Error(plan.reason || "Stored Carrier could not be compiled.");
    const bpm = Math.max(1, Number(exportInfo.bpm) || 108),
      bars = Math.max(1, Number(exportInfo.bars) || 4),
      beatsPerBar = Math.max(1, Number(exportInfo.beatsPerBar) || 4),
      durationSec = (bars * beatsPerBar * 60) / bpm,
      entryId = "carrier-integral-saved-pink-" + crypto.randomUUID(),
      sourceName = saved.name;
    const detail = {
      ...plan.detail,
      entryId,
      materialName: sourceName,
      durationSec,
      carrierProjectId: saved.id,
      carrierRevision: saved.updatedAt,
      sourceFigureProjectId: saved.id,
      sourceFigureName: sourceName,
      projectionMode: "scattered",
      sourcePrism: sourceName,
      prism: sourceName
    };
    const metadata = {
      name: sourceName,
      role: "loop",
      stableId: entryId,
      bpm,
      bars,
      beatsPerBar,
      guideSegments: exportInfo.guideSegments,
      guideMarkers: exportInfo.guideMarkers,
      loopStartSec: 0,
      loopEndSec: durationSec,
      durationSec,
      intendedLoopDurationSec: durationSec,
      rootHz: detail.rootHz,
      sourceVersion: "xensonar-saved-figure-structured-v1",
      workspaceOrigin: "spectralforge-carrier-integral",
      renderMode: "carrier-integral-melodic-pink-export",
      audioPaintImportDetailJson: Aje(detail),
      rawAudioUnavailable: true,
      rawAudioReason:
        "Saved Figure Projects are sent as structured Carrier geometry, not Raw Audio.",
      routeSummary:
        "Structured saved Carrier figure · select Scattered, Fretless Field or Monotone in Melodic Loop"
    };
    const ticket = __XenSFMLP8.make(entryId, detail, state);
    __XenSFMLP8.store(ticket);
    let entry;
    try {
      entry = await __registerDurableMaterial(Yd(metadata, __xenSfmlNoRawPlaceholder()));
    } catch (error) {
      __XenSFMLP8.clear(ticket);
      throw new Error(
        "Material persistence failed: " + (error instanceof Error ? error.message : String(error))
      );
    }
    if (entry.id !== entryId) {
      __XenSFMLP8.clear(ticket);
      throw new Error("Saved figure Material ID differs from transfer pointer; aborting handoff.");
    }
    let current;
    try {
      current = await Y7(projectId);
    } catch {
      current = null;
    }
    if (!current || current.updatedAt !== saved.updatedAt || current.name !== saved.name) {
      __XenSFMLP8.clear(ticket);
      throw new Error(
        "Figure project changed during saving; no Pink import initiated. Material " +
          entryId +
          " remains archived."
      );
    }
    let ready;
    try {
      ready = __XenSFMLP8.finalize(ticket);
    } catch (error) {
      __XenSFMLP8.clear(ticket);
      throw new Error(
        "Transfer handoff could not be finalized: " +
          (error instanceof Error ? error.message : String(error))
      );
    }
    try {
      window.sessionStorage.removeItem(yx);
      window.sessionStorage.removeItem(KB);
    } catch {}
    if (!ri("carrierIntegralMelodicPinkExport", ready))
      throw new Error(
        "Melodic receiver could not accept pending figure; Material " +
          entryId +
          " remains archived."
      );
    if (
      !ri("openCanonicalMelodicLoop", {
        reason: "saved-figure-pink-interpretation",
        entryId,
        transferId: ready.transferId
      })
    )
      throw new Error("Melodic Loop could not open; pending figure " + entryId + " remains saved.");
    return { entryId, transferId: ready.transferId, name: sourceName };
  })();
  __xenSavedFigureInFlight.set(projectId, operation);
  try {
    return await operation;
  } finally {
    __xenSavedFigureInFlight.delete(projectId);
  }
}
/* END ML-FIGURE-SEND-P1 */
/* BEGIN SFPNG01 */
/* Spectral Forge PNG roundtrip: an ordinary viewable PNG with one ancillary
 * private, unsafe-to-copy xsNP chunk containing a validated, compressed Forge
 * project snapshot. The selected saved Figure is the source; never mutate it.
 */
const __XenSFPNG01 = (() => {
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    type = Uint8Array.of(120, 115, 78, 80); // xsNP
  const magic = Uint8Array.of(88, 83, 70, 80, 78, 71, 48, 49); // XSFPNG01
  const maxPNG = 128 * 1024 * 1024,
    maxJSON = 384 * 1024 * 1024;
  const table = Uint32Array.from({ length: 256 }, (_, i) => {
    let x = i;
    for (let k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1;
    return x >>> 0;
  });
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const u32 = (b, o) => (b[o] * 16777216 + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]) >>> 0;
  const put32 = (b, o, n) => {
    b[o] = (n >>> 24) & 255;
    b[o + 1] = (n >>> 16) & 255;
    b[o + 2] = (n >>> 8) & 255;
    b[o + 3] = n & 255;
  };
  const crc = (bytes) => {
    let x = 0xffffffff;
    for (const b of bytes) x = table[(x ^ b) & 255] ^ (x >>> 8);
    return (x ^ 0xffffffff) >>> 0;
  };
  function chunk(kind, data) {
    const bytes = new Uint8Array(12 + data.length);
    put32(bytes, 0, data.length);
    bytes.set(kind, 4);
    bytes.set(data, 8);
    put32(bytes, bytes.length - 4, crc(bytes.subarray(4, bytes.length - 4)));
    return bytes;
  }
  function findEnd(bytes) {
    if (bytes.length < 20 || !same([...bytes.subarray(0, 8)], [...signature]))
      throw Error("Not a PNG file.");
    let cursor = 8,
      found = null,
      last = null;
    while (cursor + 12 <= bytes.length) {
      const length = u32(bytes, cursor),
        end = cursor + 12 + length;
      if (length > maxPNG || end > bytes.length) throw Error("Invalid PNG chunk boundaries.");
      const name = bytes.subarray(cursor + 4, cursor + 8);
      if (same([...name], [...type])) {
        if (found) throw Error("Duplicate XenSonar PNG project chunk.");
        found = {
          data: bytes.subarray(cursor + 8, cursor + 8 + length),
          crcExpected: u32(bytes, end - 4),
          crcInput: bytes.subarray(cursor + 4, end - 4)
        };
      }
      if (name[0] === 73 && name[1] === 69 && name[2] === 78 && name[3] === 68) {
        last = cursor;
        break;
      }
      cursor = end;
    }
    if (last === null) throw Error("PNG has no IEND chunk.");
    return { last, found };
  }
  async function gzip(bytes) {
    if (typeof CompressionStream !== "function")
      throw Error("This browser does not support lossless PNG project compression.");
    return new Uint8Array(
      await new Response(
        new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))
      ).arrayBuffer()
    );
  }
  async function gunzip(bytes, expected) {
    if (typeof DecompressionStream !== "function")
      throw Error("This browser does not support lossless PNG project decompression.");
    const reader = new Blob([bytes])
        .stream()
        .pipeThrough(new DecompressionStream("gzip"))
        .getReader(),
      pieces = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > maxJSON || total > expected) {
          await reader.cancel();
          throw Error("XenSonar PNG project payload exceeds declared size.");
        }
        pieces.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (total !== expected) throw Error("XenSonar PNG project payload size mismatch.");
    const out = new Uint8Array(total);
    let at = 0;
    for (const piece of pieces) {
      out.set(piece, at);
      at += piece.length;
    }
    return out;
  }
  async function embedPNG(pngBlob, snapshot) {
    const raw = new TextEncoder().encode(
      JSON.stringify({
        format: "xensonar-spectral-png-v1",
        snapshot: __ForgeProjectSnapshot.encode(snapshot)
      })
    );
    if (raw.length > maxJSON) throw Error("Figure snapshot is too large for Spectral PNG.");
    const compressed = await gzip(raw),
      payload = new Uint8Array(13 + compressed.length);
    payload.set(magic);
    payload[8] = 1;
    put32(payload, 9, raw.length);
    payload.set(compressed, 13);
    const original = new Uint8Array(await pngBlob.arrayBuffer()),
      { last } = findEnd(original);
    const out = new Blob(
      [original.subarray(0, last), chunk(type, payload), original.subarray(last)],
      { type: "image/png" }
    );
    if (out.size > maxPNG) throw Error("Spectral PNG exceeds the 128 MiB export limit.");
    return out;
  }
  async function read(file) {
    if (!file || (!/\.png$/i.test(file.name || "") && file.type !== "image/png")) return null;
    if (file.size > maxPNG) throw Error("PNG exceeds the 128 MiB import limit.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!same([...bytes.subarray(0, 8)], [...signature])) return null;
    const { found } = findEnd(bytes);
    if (!found) return null;
    if (crc(found.crcInput) !== found.crcExpected)
      throw Error("XenSonar PNG project CRC invalid: file is corrupt.");
    const payload = found.data;
    if (payload.length < 14 || !same([...payload.subarray(0, 8)], [...magic]) || payload[8] !== 1)
      throw Error("Unsupported XenSonar PNG project format.");
    const expected = u32(payload, 9);
    if (expected < 1 || expected > maxJSON)
      throw Error("Invalid XenSonar PNG project payload length.");
    const decoded = await gunzip(payload.subarray(13), expected);
    let info;
    try {
      info = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decoded));
    } catch {
      throw Error("XenSonar PNG project metadata is corrupt.");
    }
    if (info?.format !== "xensonar-spectral-png-v1" || !info.snapshot)
      throw Error("Unsupported XenSonar PNG project version.");
    // Decode original float arrays, then perform existing all-or-nothing snapshot
    // validation before exposing the state to the importer.
    const snapshot = __ForgeProjectSnapshot.decode(info.snapshot);
    __ForgeProjectSnapshot.prepare(snapshot, pe.getState());
    return snapshot;
  }
  async function exportFigure(snapshot, name) {
    // Exactly the saved project's native 2048 x 512 raster, not a screenshot of
    // the mini preview. Its two spectral float planes remain in the PNG payload.
    __ForgeProjectSnapshot.prepare(snapshot, pe.getState());
    const width = 2048,
      height = 512,
      cells = width * height,
      values = snapshot?.spectralSnapshot;
    if (!values || ![cells, 2 * cells].includes(values.length))
      throw Error("Saved Figure does not contain a full-size raster.");
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("PNG canvas could not be created.");
    const pixels = ctx.createImageData(width, height);
    for (let i = 0; i < cells; i++) {
      const level = Math.sqrt(Math.max(0, Math.min(1, Number(values[i]) || 0))),
        j = i * 4;
      pixels.data[j] = Math.round(18 + level * 150);
      pixels.data[j + 1] = Math.round(10 + level * 62);
      pixels.data[j + 2] = Math.round(32 + level * 210);
      pixels.data[j + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    const image = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("PNG encoding failed."))),
        "image/png"
      )
    );
    const output = await embedPNG(image, snapshot);
    const safe =
      String(name || "Figure")
        .trim()
        .replace(/[\\/:*?"<>|\x00-\x1f]/g, "_")
        .slice(0, 120) || "Figure";
    const url = URL.createObjectURL(output),
      a = document.createElement("a");
    a.href = url;
    a.download = safe + "-SpectralForge.png";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 30000);
    return { name: a.download, size: output.size };
  }
  return Object.freeze({ embedPNG, read, export: exportFigure });
})();
/* END SFPNG01 */

function __F34CompactLibrary({ onClose }) {
  const entries = cB((s) => s.entries),
    loadProjectSnapshot = pe((s) => s.loadProjectSnapshot);
  const [selectedId, setSelectedId] = P.useState(null),
    [previewRecord, setPreviewRecord] = P.useState(null),
    [busy, setBusy] = P.useState(false),
    [message, setMessage] = P.useState("");
  const sorted = P.useMemo(
    () => [...entries].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [entries]
  );
  const selected = sorted.find((e) => e.id === selectedId) || null;
  const modified = (entry) => {
    if (!entry?.updatedAt) return "Date unavailable";
    const date = new Date(entry.updatedAt);
    return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
  };
  P.useEffect(() => {
    if (!selectedId && sorted.length) setSelectedId(sorted[0].id);
    else if (selectedId && !sorted.some((e) => e.id === selectedId))
      setSelectedId(sorted[0]?.id ?? null);
  }, [sorted, selectedId]);
  P.useEffect(() => {
    let active = true;
    setMessage("");
    setPreviewRecord(null);
    if (!selectedId) return;
    jd(selectedId)
      .then((s) => {
        if (active) setPreviewRecord({ id: selectedId, snapshot: s });
      })
      .catch((e) => {
        if (active) setMessage(e instanceof Error ? e.message : String(e));
      });
    return () => {
      active = false;
    };
  }, [selectedId]);
  const load = async (entry = selected) => {
    if (!entry || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const saved = await jd(entry.id);
      loadProjectSnapshot(saved);
      const patch = dHe({
        storedSelection: saved.carrierIntegralSelection,
        storedSynthLab: saved.carrierIntegralSynthLab,
        storedHarmonicXplore: saved.carrierIntegralHarmonicXplore
      });
      const state = pe.getState();
      if (patch.selectionPatch) state.setCarrierIntegralSelection(patch.selectionPatch);
      if (patch.synthLabPatch) state.setCarrierIntegralSynthLab(patch.synthLabPatch);
      if (patch.harmonicXplorePatch)
        state.setCarrierIntegralHarmonicXplore(patch.harmonicXplorePatch);
      onClose();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const [exportStatus, setExportStatus] = P.useState("");
  const exportPNG = async () => {
    if (!selected || busy) return;
    setBusy(true);
    setMessage("");
    setExportStatus("");
    try {
      const saved = await Y7(selected.id);
      if (saved.updatedAt !== selected.updatedAt)
        throw Error("Saved Figure changed since selection. Select it again before exporting.");
      if (!saved.snapshot?.spectralSnapshot) throw Error("Selected Figure has no saved raster.");
      const result = await __XenSFPNG01.export(saved.snapshot, saved.name);
      setExportStatus("Exported " + result.name);
    } catch (error) {
      setMessage("PNG export failed: " + (error instanceof Error ? error.message : String(error)));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!selected || busy) return;
    if (!window.confirm('Delete saved carrier "' + selected.name + '"? This cannot be undone.'))
      return;
    setBusy(true);
    setMessage("");
    try {
      await pFe(selected.id); // Authoritative IndexedDB delete + reactive library entry update.
      setPreviewRecord(null);
      setSelectedId(sorted.find((e) => e.id !== selected.id)?.id ?? null);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return u.jsxs("div", {
    "data-f34-library-popup": "true",
    role: "dialog",
    "aria-modal": "false",
    "aria-label": "Saved carrier figures",
    className: "f34-library-popover",
    onKeyDown: (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    },
    children: [
      u.jsxs("div", {
        className: "f34-library-head",
        children: [
          u.jsx("strong", { children: "Saved Carriers" }),
          u.jsx("button", {
            type: "button",
            onClick: onClose,
            "aria-label": "Close Lab Library",
            children: "×"
          })
        ]
      }),
      sorted.length
        ? u.jsxs("div", {
            className: "f34-library-grid",
            children: [
              u.jsx("div", {
                className: "f34-library-list",
                role: "listbox",
                "aria-label": "Saved Carrier Projects",
                children: sorted.map((entry) =>
                  u.jsxs(
                    "button",
                    {
                      type: "button",
                      role: "option",
                      "aria-selected": entry.id === selectedId,
                      "data-f34-library-entry": entry.id,
                      className:
                        entry.id === selectedId
                          ? "f34-library-entry selected"
                          : "f34-library-entry",
                      onClick: () => setSelectedId(entry.id),
                      onDoubleClick: () => void load(entry),
                      children: [
                        u.jsx("span", {
                          className: "f37-library-entry-name",
                          children: entry.name
                        }),
                        u.jsx("span", {
                          className: "f37-library-entry-modified",
                          children: "Modified " + modified(entry)
                        })
                      ]
                    },
                    entry.id
                  )
                )
              }),
              u.jsxs("div", {
                className: "f34-library-preview",
                children: [
                  u.jsx("div", {
                    className: "f34-library-current-name",
                    title: selected?.name || "",
                    children: selected?.name || ""
                  }),
                  u.jsx(__F34LibrarySmallView, {
                    snapshot: previewRecord?.id === selectedId ? previewRecord.snapshot : null
                  }),
                  u.jsx("div", {
                    className: "f37-library-modified",
                    children: selected ? "Modified: " + modified(selected) : ""
                  }),
                  u.jsxs("div", {
                    className: "f37-library-actions",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        className: "f34-library-load",
                        onClick: () => void load(),
                        disabled: busy || !selected,
                        "aria-label": busy ? "Loading carrier" : "Load Carrier",
                        children: u.jsxs(P.Fragment, {
                          children: [
                            u.jsx("span", {
                              "aria-hidden": true,
                              className: "f34-library-load-arrow",
                              children: u.jsx("svg", {
                                viewBox: "0 0 24 24",
                                focusable: "false",
                                children: u.jsx("path", { d: "M12 2L23 13H17V23H7V13H1Z" })
                              })
                            }),
                            u.jsx("span", {
                              className: "f34-library-load-label",
                              children: busy ? "Working…" : "Load Carrier"
                            }),
                            u.jsx("span", {
                              "aria-hidden": true,
                              className: "f34-library-load-arrow",
                              children: u.jsx("svg", {
                                viewBox: "0 0 24 24",
                                focusable: "false",
                                children: u.jsx("path", { d: "M12 2L23 13H17V23H7V13H1Z" })
                              })
                            })
                          ]
                        })
                      }),
                      u.jsx("button", {
                        type: "button",
                        "aria-label": "Delete selected carrier",
                        title: "Delete selected carrier",
                        className: "f37-library-delete",
                        onClick: () => void remove(),
                        disabled: busy || !selected,
                        children: "×"
                      })
                    ]
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-f34-export-png": "true",
                    "aria-label": "Export PNG",
                    title:
                      "Export selected saved Figure as a portable, lossless Spectral Forge PNG",
                    className: "f34-library-load f34-library-export-png",
                    disabled: busy || !selected,
                    onClick: () => void exportPNG(),
                    children: u.jsxs(P.Fragment, {
                      children: [
                        u.jsx("span", {
                          "aria-hidden": true,
                          className: "f34-library-load-arrow",
                          children: u.jsx("svg", {
                            viewBox: "0 0 24 24",
                            focusable: "false",
                            children: u.jsx("path", { d: "M12 22L1 11H7V1H17V11H23Z" })
                          })
                        }),
                        u.jsx("span", {
                          className: "f34-library-load-label",
                          children: busy ? "Working…" : "Export PNG"
                        }),
                        u.jsx("span", {
                          "aria-hidden": true,
                          className: "f34-library-load-arrow",
                          children: u.jsx("svg", {
                            viewBox: "0 0 24 24",
                            focusable: "false",
                            children: u.jsx("path", { d: "M12 22L1 11H7V1H17V11H23Z" })
                          })
                        })
                      ]
                    })
                  }),
                  u.jsx("button", {
                    type: "button",
                    "data-f34-send-to-melodic": "true",
                    disabled: busy || !selected,
                    "aria-label": "Send to Melodic Loop",
                    title: "Send selected saved Figure Project to Melodic Loop",
                    className: "f34-library-load f34-library-send-to-melodic",
                    style: {
                      marginTop: 8,
                      width: "100%",
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      gap: 5,
                      padding: "8px 6px",
                      fontSize: 11,
                      lineHeight: 1.35,
                      whiteSpace: "normal",
                      textAlign: "center"
                    },
                    onClick: () => {
                      if (!selected || busy) return;
                      setBusy(true);
                      setMessage("Preparing structured Figure Project transfer…");
                      void __xenSendSavedFigureProject(selected.id, selected.updatedAt)
                        .then(() => onClose())
                        .catch((error) =>
                          setMessage(
                            "Send to Melodic Loop failed: " +
                              (error instanceof Error ? error.message : String(error))
                          )
                        )
                        .finally(() => setBusy(false));
                    },
                    children: u.jsx("span", {
                      children: busy ? "Sending…" : "Send to Melodic Loop"
                    })
                  })
                ]
              })
            ]
          })
        : u.jsx("div", {
            className: "f34-library-empty",
            children: "No saved carriers yet. Enter a project name and use Save."
          }),
      exportStatus
        ? u.jsx("div", {
            role: "status",
            className: "f34-library-export-status",
            children: exportStatus
          })
        : null,
      message
        ? u.jsx("div", { role: "alert", className: "f34-library-error", children: message })
        : null
    ]
  });
}
function jHe({ onOpenInSpectralForge: e, compact = false }) {
  const [open, setOpen] = P.useState(false),
    [intent, setIntent] = P.useState(null),
    [externalEditor, setExternalEditor] = P.useState(false),
    wrapper = P.useRef(null);
  P.useEffect(() => {
    const receive = (event) => {
      const request = XB(event) ?? QE();
      if (request) {
        setIntent(request);
        setExternalEditor(true);
        setOpen(true);
      }
    };
    const initial = QE();
    if (initial) {
      setIntent(initial);
      setExternalEditor(true);
      setOpen(true);
    }
    const listener = (event) => receive(event.detail);
    window.addEventListener(uS, listener);
    return () => window.removeEventListener(uS, listener);
  }, []);
  P.useEffect(() => {
    if (!open || !compact || externalEditor) return;
    const outside = (event) => {
      if (wrapper.current && !wrapper.current.contains(event.target)) setOpen(false);
    };
    const esc = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [open, compact, externalEditor]);
  const close = () => {
    setOpen(false);
    setIntent(null);
    setExternalEditor(false);
  };
  return u.jsxs("div", {
    ref: wrapper,
    className: compact ? "f34-library-anchor" : "",
    children: [
      u.jsxs("button", {
        type: "button",
        onClick: () => {
          if (open) close();
          else {
            setIntent(null);
            setExternalEditor(false);
            setOpen(true);
          }
        },
        className: compact
          ? "f33-figure-projects group flex items-center gap-2 rounded border border-fuchsia-700/70 bg-fuchsia-950/20 px-2 py-1 text-left transition hover:border-fuchsia-400 hover:bg-fuchsia-900/25"
          : "group flex w-full items-center gap-3 rounded border border-fuchsia-700/70 bg-fuchsia-950/20 px-3 py-2 text-left transition hover:border-fuchsia-400 hover:bg-fuchsia-900/25",
        title: "Figure Projects · saved carrier drawings without specific timbre (Lab Library)",
        "data-xensonar-gesture-projects-button": "true",
        "data-xensonar-carrier-integral-panel": "true",
        "data-xensonar-gesture-projects-single-rainbow": "true",
        "aria-expanded": open,
        "aria-haspopup": "dialog",
        children: [
          /* SAVE-UNIT-01: the Spectral Forge symbol (carrier line with its overtones, as next to Undo in the Forge) instead of the rainbow emoji */ u.jsx(
            "svg",
            {
              width: 36,
              height: 25,
              viewBox: "0 0 32 22",
              "aria-hidden": "true",
              fill: "none",
              strokeLinecap: "round",
              className: "xen-figure-projects-mark",
              style: {
                display: "block",
                flex: "0 0 auto",
                filter: "drop-shadow(0 0 6px rgba(217,70,239,0.45))"
              },
              children: globalThis.__xenSymForgeLines(3)
            }
          ),
          u.jsxs("span", {
            className: "min-w-0",
            children: [
              u.jsx("span", {
                className:
                  "block text-[12px] font-black uppercase tracking-[0.16em] text-fuchsia-100 group-hover:text-white",
                children: "FIGURE PROJECTS"
              }),
              u.jsx("span", {
                className:
                  "mt-0.5 block text-[10px] uppercase tracking-[0.18em] text-fuchsia-300/70",
                children: "Lab Library"
              })
            ]
          })
        ]
      }),
      open
        ? compact && !externalEditor
          ? u.jsx(__F34CompactLibrary, { onClose: close })
          : u.jsx(DHe, {
              onClose: close,
              onOpenInSpectralForge: e,
              initialFocusIntent: intent,
              onInitialFocusConsumed: (token) => {
                _He(token);
                setIntent(null);
              }
            })
        : null
    ]
  });
}

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
const WHe =
  "No custom stamps saved yet. Use the stamp tool to capture an area or load a preset and save it here.";
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
/* __F35611DonorIntent declared in src/forge/00_forge_hearing_lazy_proxy.js */
