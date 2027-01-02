/**
 * Live Room — Selection Tools, Quick Recording & Loop Capture Helpers
 *
 * Part of js-010-main-bundle. Handles playfield selection gestures, take capture
 * triggers, and material-bank save/export handoffs.
 */

// TS-MOD-16 + TS-MOD-22: Local-Field curve geometry, state normalization,
// brush deformation, interpreter switching & target-slot helpers live in
// src/ts/runtime/localFieldCurves.ts (__XenTs_localFieldCurves).
const To = __XenTs_localFieldCurves.clamp01,
  pn = __XenTs_localFieldCurves.clampSigned,
  see = __XenTs_localFieldCurves.normalizeDrawPoints,
  FP = __XenTs_localFieldCurves.projectY,
  PF = __XenTs_localFieldCurves.getLocalFieldCanvasMetrics;
const {
  setLocalFieldEdgeHandle: H5,
  createDefaultLocalField: Dx,
  cloneLocalField: lh,
  sanitizeLocalField: ai,
  switchLocalFieldInterpreter: Yf,
  resetLocalFieldTargetSlot: V5,
  resolveLocalFieldPlot: gc,
  resolveLocalFieldPlotForInterpreter: dee,
  paintLocalFieldSegment: W5,
  applyLocalFieldBrushDeformation: mee,
  localFieldVolumeGain: IF,
  localFieldPitchSemitones: vS,
} = __XenTs_localFieldCurves;
const Zr = ai,
  $p = Yf;
function A1(/** @type {CanvasRenderingContext2D} */ e, /** @type {number[]} */ t, /** @type {number[]} */ n) {
  if (!(!t.length || !n.length)) {
    (e.beginPath(), e.moveTo(t[0] ?? 0, n[0] ?? 0));
    for (let r = 1; r < Math.min(t.length, n.length); r += 1) e.lineTo(t[r] ?? 0, n[r] ?? 0);
  }
}
function pee(e) {
  const {
      canvas: t,
      field: n,
      brushPreview: r,
      drawPreview: a,
      volumeScale: __volumeScale = false,
      showGrid: __showGrid = true
    } = e,
    /** @type {CanvasRenderingContext2D} */ o = t.getContext("2d");
  if (!o) return;
  const i = t.width,
    s = t.height,
    { padX: l, padY: c, usableW: d, usableH: p, midY: f } = PF(t);
  (o.clearRect(0, 0, i, s), (o.fillStyle = "#020617"), o.fillRect(0, 0, i, s));
  const /** @type {CanvasGradient} */ b = o.createLinearGradient(0, 0, 0, s);
  (b.addColorStop(0, "rgba(217,70,239,0.08)"),
    b.addColorStop(1, "rgba(59,130,246,0.08)"),
    (o.fillStyle = b),
    o.fillRect(0, 0, i, s));
  for (let k = 0; k <= 6; k += 1) {
    if (!__showGrid && k !== 3) continue;
    const I = k / 6,
      E = c + I * p;
    ((o.strokeStyle = k === 3 ? "rgba(250,204,21,0.82)" : "rgba(148,163,184,0.14)"),
      (o.lineWidth = k === 3 ? 1.7 : 1),
      o.beginPath(),
      o.moveTo(l, E + 0.5),
      o.lineTo(i - l, E + 0.5),
      o.stroke());
  }
  for (let k = 0; k <= 12 && __showGrid; k += 1) {
    const I = k / 12,
      E = l + I * d;
    ((o.strokeStyle = "rgba(96,165,250,0.1)"),
      (o.lineWidth = 1),
      o.beginPath(),
      o.moveTo(E + 0.5, c),
      o.lineTo(E + 0.5, s - c),
      o.stroke());
  }
  const g = gc(n, n.deformation.resolution),
    /** @param {number | import('../../ts/core/units').NormalizedUnit} k */ y = k => l + k * d,
    x = (/** @type {number | import('../../ts/core/units').BipolarUnit} */ k) => c + FP(k, p),
    A = g.base.map((k, I) => y(I / Math.max(1, g.base.length - 1))),
    M = g.base.map((k) => x(k)),
    v = g.polylineX.map((k) => y(k)),
    w = g.polylineY.map((k) => x(k));
  if (a && a.points.length > 1) {
    const k = see(a.points),
      I = k.map((F) => y(F.ratio)),
      E = k.map((F) => x(F.value));
    (o.save(),
      (o.strokeStyle = a.pointerDown ? "rgba(250,204,21,0.98)" : "rgba(250,204,21,0.72)"),
      (o.lineWidth = a.pointerDown ? 2.4 : 1.8),
      (o.lineJoin = "round"),
      (o.lineCap = "round"),
      A1(o, I, E),
      o.stroke(),
      o.restore());
  }
  if (r) {
    const k = y(To(r.ratio)),
      I = x(r.value),
      E = Math.max(12, r.radiusPx);
    (o.save(),
      (o.strokeStyle = r.pointerDown ? "rgba(244,114,182,0.96)" : "rgba(244,114,182,0.52)"),
      (o.lineWidth = r.pointerDown ? 1.8 : 1.2),
      o.setLineDash([6, 5]),
      o.beginPath(),
      o.arc(k, I, E, 0, Math.PI * 2),
      o.stroke(),
      o.setLineDash([]),
      (o.strokeStyle = "rgba(244,114,182,0.28)"),
      o.beginPath(),
      o.moveTo(k + 0.5, c),
      o.lineTo(k + 0.5, s - c),
      o.stroke(),
      (o.fillStyle = "rgba(244,114,182,0.92)"),
      o.beginPath(),
      o.arc(k, I, r.pointerDown ? 4 : 3, 0, Math.PI * 2),
      o.fill(),
      o.restore());
  }
  (o.save(),
    (o.strokeStyle = "rgba(148,163,184,0.42)"),
    (o.lineWidth = 1.1),
    A1(o, A, M),
    o.stroke(),
    o.restore(),
    o.save(),
    (o.strokeStyle = "rgba(244,114,182,0.24)"),
    (o.lineWidth = 5.8),
    (o.lineJoin = "round"),
    (o.lineCap = "round"),
    A1(o, v, w),
    o.stroke(),
    o.restore(),
    o.save(),
    (o.strokeStyle = "rgba(244,114,182,0.98)"),
    (o.lineWidth = 2.2),
    (o.lineJoin = "round"),
    (o.lineCap = "round"),
    A1(o, v, w),
    o.stroke(),
    o.restore());
  const R = (/** @type {number} */ k, I, /** @type {string} */ E) => {
    const F = y(k),
      L = x(I),
      B = 9;
    ((o.fillStyle = "rgba(244,114,182,0.98)"),
      (o.strokeStyle = "rgba(255,255,255,0.92)"),
      (o.lineWidth = 1),
      o.beginPath(),
      E === "left"
        ? (o.moveTo(F + B, L), o.lineTo(F, L - B * 0.72), o.lineTo(F, L + B * 0.72))
        : (o.moveTo(F - B, L), o.lineTo(F, L - B * 0.72), o.lineTo(F, L + B * 0.72)),
      o.closePath(),
      o.fill(),
      o.stroke());
  };
  (R(0, n.edgeHandles.left, "left"),
    R(1, n.edgeHandles.right, "right"),
    (o.fillStyle = "rgba(248,250,252,0.78)"),
    (o.font = "11px sans-serif"),
    o.fillText(__volumeScale ? "1×" : "Null-Linie", l + 8, f - 6),
    __volumeScale && (o.fillText("0", l + 8, s - c - 4), o.fillText("1.95×", l + 8, c + 13)));
}
const hee = "xensonar-melodic-samples",
  by = "samples",
  fee = 3;
let /** @type {Promise<IDBDatabase> | null} */ Mf = null;
const BP = new Map();
function gee() {
  if (typeof window > "u" || !("indexedDB" in window))
    return Promise.reject(new Error("IndexedDB not available"));
  if (Mf) return Mf;
  Mf = globalThis.__XenIDB
    .open(hee, fee, {
      idb: window.indexedDB,
      onUpgrade: (/** @type {IDBDatabase} */ a, r, o) => {
        a.objectStoreNames.contains(by) || a.createObjectStore(by, { keyPath: "id" });
        if (o && r.oldVersion < 3) {
          const s = o.objectStore(by).openCursor();
          s.onsuccess = () => {
            const l = s.result;
            if (!l) return;
            const c = l.value;
            (typeof c.tempoPitchLinked != "boolean" && (c.tempoPitchLinked = !0),
              "playbackDurationSec" in c || (c.playbackDurationSec = null),
              "baseHzSource" in c || (c.baseHzSource = c.baseHz != null ? "estimated" : null),
              "volumeEnvelope" in c || (c.volumeEnvelope = null),
              "pitchEnvelope" in c || (c.pitchEnvelope = null),
              l.update(c),
              l.continue());
          };
        }
      },
      onBlocked: () => {
        oee({
          kind: "upgrade_blocked",
          message:
            "Sample database is waiting for an upgrade: please close older Xensonar tabs and try again shortly."
        });
        return false;
      },
      onVersionChange: () => {
        Mf = null;
      },
      unavailableMessage: "IndexedDB not available",
      openErrorMessage: "IndexedDB open failed"
    })
    .catch((err) => {
      Mf = null;
      throw err;
    });
  return Mf;
}
function AS(/** @type {IDBTransactionMode} */ e) {
  return gee().then((t) => t.transaction(by, e).objectStore(by));
}
// TS-MOD-22: Pure Melodic Sample pitch estimation, metadata projection, bytes, freshness & ref helpers
// live in src/ts/runtime/melodicSampleMath.ts (__XenTs_melodicSampleMath).
const {
  mixdownBufferToMonoSlice: kj,
  estimatePitchAutocorrelation: bee,
  estimatePitchDftFallback: yee,
  formatBaseHzLabel: Xp,
  normalizeEnvelopeForKind: ms,
  projectSampleMetadata: fw,
  createSampleId: Pj,
  estimateDecodedAudioBytes: Ree,
  readMonotonicClockMs: MS,
  evaluatePlaybackRequestFreshness: FF,
  extractSampleIdFromInstrumentRef: Iee,
} = __XenTs_melodicSampleMath; /* STORAGE04: request success is not transaction commit. Wait for complete or reject. */
async function EF(e) {
  __xenM6Invalidate();
  const store = await AS("readwrite"),
    tx = store.transaction;
  await /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Failed to commit melodic sample"));
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save melodic sample"));
    try {
      const request = store.put(e);
      request.onerror = () => reject(request.error ?? new Error("Failed to save melodic sample"));
    } catch (error) {
      reject(error);
    }
  }));
  __xenM6Invalidate(true);
}
async function Ij(/** @type {Blob} */ e, t) {
  const n = await vee(e),
    r = t.createdAt ?? Date.now(),
    a = {
      id: Pj(),
      name: t.name,
      baseHz: n.baseHz,
      baseHzSource: n.baseHz != null ? "estimated" : null,
      durationSec: n.durationSec,
      createdAt: r,
      sizeBytes: t.sizeBytes ?? e.size,
      tempoPitchLinked: !0,
      playbackDurationSec: null,
      volumeEnvelope: null,
      pitchEnvelope: null,
      origin: "browserLocal",
      sourcePackageId: null,
      syncState: "localOnly",
      contentHash: null,
      blob: e
    };
  return (await EF(a), pw({ reason: "save", sampleId: a.id, name: a.name }), fw(a));
}
async function See(/** @type {Blob & { name?: string }} */ e) {
  if (globalThis.__XenAudioDecode?.decode)
    return await globalThis.__XenAudioDecode.decode(e, {
      name: e?.name || "",
      type: e?.type || ""
    });
  const t = window.AudioContext || window.webkitAudioContext;
  if (!t) throw new Error("AudioContext not available");
  const n = new t();
  try {
    const r = await e.arrayBuffer();
    return await n.decodeAudioData(r);
  } finally {
    n.close().catch(() => {});
  }
}
async function vee(/** @type {Blob} */ e) {
  const t = await See(e),
    n = kj(t),
    r = bee(n, t.sampleRate),
    a = r ? null : yee(t);
  return { baseHz: r ?? a ?? null, durationSec: t.duration };
} /* P9/M6: non-authoritative metadata sidecar. Canonical sample database remains v3.
   The sidecar never stores PCM/Blobs and is not trusted across launches without
   re-reading canonical records, because older standalone HTMLs can still write v3. */
const __xenM6Meta = { epoch: 0, cache: /** @type {{ epoch: number; rows: any; } | null} */ (null), pending: null, saveTimer: 0, sidecarOpen: /** @type {Promise<any> | null} */ (null) };
function __xenM6Clone(rows) {
  return typeof structuredClone === "function"
    ? structuredClone(rows)
    : JSON.parse(JSON.stringify(rows));
}
function __xenM6Invalidate(notify = false) {
  __xenM6EnsureListeners();
  __xenM6Meta.epoch++;
  __xenM6Meta.cache = null;
  __xenM6Meta.pending = null;
  if (__xenM6Meta.saveTimer) {
    clearTimeout(__xenM6Meta.saveTimer);
    __xenM6Meta.saveTimer = 0;
  }
  if (notify && __xenM6Channel) {
    try {
      __xenM6Channel.postMessage("changed");
    } catch {}
  }
}
let /** @type {BroadcastChannel | null} */ __xenM6Channel = null,
  __xenM6ListenersReady = false;
function __xenM6EnsureListeners() {
  if (__xenM6ListenersReady) return;
  __xenM6ListenersReady = true;
  if (typeof BroadcastChannel === "function") {
    try {
      __xenM6Channel = new BroadcastChannel("xensonar-melodic-m6-change");
      __xenM6Channel.onmessage = () => __xenM6Invalidate();
    } catch {}
  }
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) __xenM6Invalidate();
    });
  if (typeof window !== "undefined") window.addEventListener("focus", () => __xenM6Invalidate());
}
function __xenM6OpenSidecar() {
  if (__xenM6Meta.sidecarOpen) return __xenM6Meta.sidecarOpen;
  const attempt = globalThis.__XenIDB.open("xensonar-melodic-metadata-m6", 1, {
    idb: typeof window !== "undefined" ? window.indexedDB : null,
    onUpgrade: (/** @type {IDBDatabase} */ db) => {
      if (!db.objectStoreNames.contains("entries"))
        db.createObjectStore("entries", { keyPath: "id" });
      if (!db.objectStoreNames.contains("control"))
        db.createObjectStore("control", { keyPath: "id" });
    },
    onVersionChange: () => {
      __xenM6Meta.sidecarOpen = null;
    },
    unavailableMessage: "metadata-sidecar unavailable",
    openErrorMessage: "metadata-sidecar unavailable",
    blockedMessage: "metadata-sidecar blocked"
  });
  __xenM6Meta.sidecarOpen = attempt.catch((err) => {
    __xenM6Meta.sidecarOpen = null;
    throw err;
  });
  return __xenM6Meta.sidecarOpen;
}
function __xenM6SidecarTransaction(db, /** @type {string[]} */ stores, apply) {
  return /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(stores, "readwrite");
      apply(tx);
    } catch (e) {
      reject(e);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("metadata-sidecar write failed"));
    tx.onabort = () => reject(tx.error ?? new Error("metadata-sidecar transaction aborted"));
  }));
}
async function __xenM6PersistMetadata(rows, /** @type {number} */ epoch) {
  if (epoch !== __xenM6Meta.epoch || (typeof document !== "undefined" && document.hidden)) return;
  try {
    const db = await __xenM6OpenSidecar();
    if (epoch !== __xenM6Meta.epoch) return;
    // A previous interrupted build never becomes authoritative: mark "building" first.
    await __xenM6SidecarTransaction(db, ["entries", "control"], (tx) => {
      tx.objectStore("control").put({ id: "snapshot", state: "building", count: 0 });
      tx.objectStore("entries").clear();
    });
    for (let i = 0; i < rows.length; i += 32) {
      if (epoch !== __xenM6Meta.epoch || (typeof document !== "undefined" && document.hidden))
        return;
      await __xenM6SidecarTransaction(db, ["entries"], (tx) => {
        const store = tx.objectStore("entries");
        for (const row of rows.slice(i, i + 32)) store.put(row);
      });
      // Yield between batches: never build a large library index in one main-thread task.
      if (i + 32 < rows.length) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (epoch !== __xenM6Meta.epoch) return;
    await __xenM6SidecarTransaction(db, ["control"], (tx) => {
      tx.objectStore("control").put({
        id: "snapshot",
        state: "complete",
        count: rows.length,
        schema: 1,
        createdAt: Date.now()
      });
    });
  } catch {
    // Sidecar is an optional optimization. Original samples are never changed.
  }
}
function __xenM6QueueMetadata(rows, /** @type {number} */ epoch) {
  if (__xenM6Meta.saveTimer) clearTimeout(__xenM6Meta.saveTimer);
  __xenM6Meta.saveTimer = setTimeout(() => {
    __xenM6Meta.saveTimer = 0;
    if (epoch === __xenM6Meta.epoch) void __xenM6PersistMetadata(rows, epoch);
  }, 1800);
}
async function __xenM6CanonicalList() {
  const store = await AS("readonly");
  return new Promise((resolve, reject) => {
    const items = [],
      req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) {
        items.sort((a, b) => a.name.localeCompare(b.name));
        resolve(items);
        return;
      }
      try {
        items.push(fw(cursor.value));
        cursor.continue();
      } catch (e) {
        reject(e);
      }
    };
    req.onerror = () => reject(req.error ?? new Error("Failed to list melodic samples"));
  });
}
/* Canonical first read per active browser tab. Within that tab, only metadata is cached.
   Do NOT use previous-run sidecar rows as an authoritative listing: v3-era HTMLs may
   have changed sample records without publishing index invalidations. */
async function gs() {
  __xenM6EnsureListeners();
  const epoch = __xenM6Meta.epoch;
  if (__xenM6Meta.cache?.epoch === epoch) return __xenM6Clone(__xenM6Meta.cache.rows);
  let pending = /** @type {any} */ (__xenM6Meta.pending);
  if (!pending || pending.epoch !== epoch) {
    pending = { epoch, promise: __xenM6CanonicalList() };
    __xenM6Meta.pending = pending;
  }
  try {
    const rows = await pending.promise;
    if (epoch === __xenM6Meta.epoch && __xenM6Meta.pending === pending) {
      __xenM6Meta.cache = { epoch, rows };
      __xenM6QueueMetadata(rows, epoch);
    }
    return __xenM6Clone(rows);
  } catch {
    return [];
  } finally {
    if (__xenM6Meta.pending === pending) __xenM6Meta.pending = null;
  }
}
/* xen-lazy:canonical */
async function xS(/** @type {string} */ e, /** @type {Blob} */ t) {
  return Ij(t, { name: e });
}
async function xee(/** @type {Blob} */ e, t) {
  const n = {
    id: t.replaceSampleId ?? Pj(),
    name: t.name,
    baseHz: Object.prototype.hasOwnProperty.call(t, "baseHz") ? (t.baseHz ?? null) : null,
    baseHzSource: Object.prototype.hasOwnProperty.call(t, "baseHzSource")
      ? (t.baseHzSource ?? null)
      : Object.prototype.hasOwnProperty.call(t, "baseHz") && t.baseHz != null
        ? "estimated"
        : null,
    durationSec: t.durationSec,
    createdAt: t.createdAt ?? Date.now(),
    sizeBytes: t.sizeBytes ?? e.size,
    tempoPitchLinked: t.tempoPitchLinked ?? !0,
    playbackDurationSec: t.playbackDurationSec ?? null,
    volumeEnvelope: ms(t.volumeEnvelope ?? null, "dynamic-fade"),
    pitchEnvelope: ms(t.pitchEnvelope ?? null, "pitch-elastic"),
    origin: "importedPackage",
    sourcePackageId: t.sourcePackageId ?? null,
    syncState: "imported",
    contentHash: t.contentHash ?? null,
    blob: e
  };
  return (await EF(n), pw({ reason: "save", sampleId: n.id, name: n.name }), fw(n));
} /* STORAGE04: use the existing strict, transaction-complete, donor-safe owner. */
async function DP(/** @type {string | undefined | null} */ e) {
  return __xenP24SampleDeleteStrict(e);
}
async function gw(/** @type {string | null} */ e) {
  try {
    const t = await AS("readonly");
    return await new Promise((n, r) => {
      const a = t.get(/** @type {string} */ (e));
      ((a.onsuccess = () => {
        const o = a.result;
        n(o?.blob ?? null);
      }),
        (a.onerror = () => r(a.error ?? new Error("Failed to load melodic sample blob"))));
    });
  } catch {
    return null;
  }
}
async function mg(/** @type {string} */ e, t) {
  __xenM6Invalidate();
  const store = await AS("readwrite");
  /** @type {any} */
  let updated;
  await /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
    const tx = store.transaction;
    if (!tx) {
      reject(new Error("Sample update transaction unavailable"));
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("Sample update transaction aborted"));
    tx.onerror = () => reject(tx.error ?? new Error("Sample update transaction failed"));
    try {
      const request = store.get(e);
      request.onerror = () => reject(request.error ?? new Error("Sample update read failed"));
      request.onsuccess = () => {
        try {
          const r = request.result;
          if (!r) {
            const missing = new Error("Sample update target does not exist");
            try {
              tx.abort();
            } catch {}
            reject(missing);
            return;
          }
          updated = {
            ...r,
            name: (Object.prototype.hasOwnProperty.call(t, "name") && t.name?.trim()) || r.name,
            baseHz: Object.prototype.hasOwnProperty.call(t, "baseHz")
              ? (t.baseHz ?? null)
              : r.baseHz,
            baseHzSource: Object.prototype.hasOwnProperty.call(t, "baseHzSource")
              ? (t.baseHzSource ?? null)
              : Object.prototype.hasOwnProperty.call(t, "baseHz")
                ? (t.baseHz ?? null) != null
                  ? "manual"
                  : null
                : (r.baseHzSource ?? (r.baseHz != null ? "estimated" : null)),
            tempoPitchLinked:
              typeof t.tempoPitchLinked === "boolean"
                ? t.tempoPitchLinked
                : (r.tempoPitchLinked ?? true),
            playbackDurationSec: Object.prototype.hasOwnProperty.call(t, "playbackDurationSec")
              ? (t.playbackDurationSec ?? null)
              : (r.playbackDurationSec ?? null),
            volumeEnvelope: Object.prototype.hasOwnProperty.call(t, "volumeEnvelope")
              ? ms(t.volumeEnvelope ?? null, "dynamic-fade")
              : ms(r.volumeEnvelope ?? null, "dynamic-fade"),
            pitchEnvelope: Object.prototype.hasOwnProperty.call(t, "pitchEnvelope")
              ? ms(t.pitchEnvelope ?? null, "pitch-elastic")
              : ms(r.pitchEnvelope ?? null, "pitch-elastic"),
            syncState:
              r.origin === "importedPackage" ? "modifiedSinceImport" : (r.syncState ?? "localOnly")
          };
          store.put(updated);
        } catch (error) {
          try {
            tx.abort();
          } catch {}
          reject(error);
        }
      };
    } catch (error) {
      try {
        tx.abort();
      } catch {}
      reject(error);
    }
  }));
  __xenM6Invalidate(true);
  pw({ reason: "update", sampleId: updated.id, name: updated.name });
  return fw(updated);
}
/* P2.3: crash-safe package-import read ports. Unlike legacy gs()/gw(),
   these MUST propagate IDB failures; treating a read error as an empty store
   could overwrite a deterministic sample ID during recovery. Cold path only. */
async function __xenP23SampleListStrict() {
  return __xenM6CanonicalList();
}
async function __xenP23SampleBlobStrict(/** @type {string} */ id) {
  const store = await AS("readonly");
  return new Promise((resolve, reject) => {
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result?.blob ?? null);
    request.onerror = () =>
      reject(request.error ?? new Error("Sample import recovery read failed"));
  });
}
/* P2.4: package-only delete port. Await transaction completion; never swallow errors. */
/** @param {string | undefined | null} id */ async function __xenP24SampleDeleteStrict(id) {
  if (typeof id !== "string" || !id) throw new TypeError("Missing Sample ID for strict deletion");
  const db = await gee();
  const row = await new Promise((resolve, reject) => {
    const tx = db.transaction(by, "readonly"),
      req = tx.objectStore(by).get(id);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error ?? new Error("P2.4 sample lookup failed"));
    tx.onabort = () => reject(tx.error ?? new Error("P2.4 sample lookup aborted"));
  });
  if (!row) return false;
  // Promotion is durable before removing the last sample-owned audio copy.
  await __F3569SampleDonor.detachBeforeSampleDelete(id);
  await /** @type {Promise<void>} */ (new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(by, "readwrite");
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error("P2.4 sample deletion aborted"));
      tx.onerror = () => reject(tx.error ?? new Error("P2.4 sample deletion failed"));
      tx.objectStore(by).delete(id);
    } catch (e) {
      reject(e);
    }
  }));
  __xenM6Invalidate(true);
  BP.delete(id);
  pw({ reason: "delete", sampleId: id });
  return true;
}
/* P9/M5: read exactly one canonical record (PCM + metadata) by key. */
async function __xenSampleReadRecord(/** @type {string | undefined} */ id) {
  try {
    const store = await AS("readonly");
    return await new Promise((resolve, reject) => {
      const request = store.get(/** @type {string} */ (id));
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error ?? new Error("Failed to read melodic sample"));
    });
  } catch {
    return null;
  }
}
async function pg(/** @type {string} */ id, /** @type {BaseAudioContext} */ ctx) {
  // The generation-aware outer cache is the single decoded-PCM owner.
  // Never consult or publish the legacy unbounded BP map.
  const record = await __xenSampleReadRecord(id);
  if (!record?.blob) return null;
  const bytes = await record.blob.arrayBuffer();
  const buffer = await ctx.decodeAudioData(bytes);
  const metadata = fw(record);
  return {
    buffer,
    baseHz: metadata?.baseHz ?? null,
    baseHzSource: metadata?.baseHzSource ?? (metadata?.baseHz != null ? "estimated" : null),
    tempoPitchLinked: metadata?.tempoPitchLinked ?? true,
    playbackDurationSec: metadata?.playbackDurationSec ?? null,
    volumeEnvelope: ms(metadata?.volumeEnvelope ?? null, "dynamic-fade"),
    pitchEnvelope: ms(metadata?.pitchEnvelope ?? null, "pitch-elastic")
  };
}
const Mee = __XenTs_asyncSampleOwnership.DEFAULT_SAMPLE_CACHE_MAX_ENTRIES,
  wee = __XenTs_asyncSampleOwnership.DEFAULT_SAMPLE_CACHE_MAX_BYTES,
  __xenDecodedSampleCache = __XenTs_asyncSampleOwnership.createDecodedSampleCache({
    decodeSample: pg,
    estimateBytes: Ree,
    maxEntries: Mee,
    maxBytes: wee,
    onInvalidate: () => {
      __mlSampleEpoch++;
    }
  });
function OP(e) {
  return __xenDecodedSampleCache.generationOf(e);
}
function _P(e) {
  __xenDecodedSampleCache.evict(e);
}
function Cee(e, t, n) {
  __xenDecodedSampleCache.store(e, t, n);
}
function kee(e) {
  __xenDecodedSampleCache.invalidate(e);
}
typeof window < "u" &&
  window.addEventListener(Kd, (/** @type {any} */ e) => {
    const t = e.detail;
    kee(t?.sampleId);
  });
function bw(/** @type {string} */ e, t) {
  return __xenDecodedSampleCache.decode(e, t);
}
function Pee(e) {
  return __xenDecodedSampleCache.touch(e);
}
function TF(e) {
  return __xenDecodedSampleCache.prepareForScheduledStart(e);
}
async function Eee(e, t) {
  return __xenDecodedSampleCache.preloadRefs(e, t, Iee);
}
function __f447UseAudioCommit(context) {
  const ref = P.useRef({ committed: null, waiters: new Map() });
  P.useEffect(() => {
    const state = ref.current;
    state.committed = context;
    for (const [requested, list] of state.waiters) {
      state.waiters.delete(requested);
      for (const item of list) {
        if (requested === context) item.resolve();
        else item.reject(new DOMException("Audio context superseded", "AbortError"));
      }
    }
  }, [context]);
  P.useEffect(
    () => () => {
      for (const list of ref.current.waiters.values())
        for (const item of list)
          item.reject(new DOMException("Audio owner unmounted", "AbortError"));
      ref.current.waiters.clear();
    },
    []
  );
  return (requested) => {
    if (ref.current.committed === requested) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const state = ref.current,
        list = state.waiters.get(requested) ?? [];
      list.push({ resolve, reject });
      state.waiters.set(requested, list);
    });
  };
}
/** LIVE-BUFFER-01: the chosen buffer, and the one the running sound was started with (null = no sound yet). */
const __xenLiveBuffer = (() => {
  const { createLiveBufferStore, latencyHint } = __XenTs_liveBuffer;
  const store = createLiveBufferStore();
  let chosen = store.read();
  let started = /** @type {import('../../ts/runtime/liveBuffer').LiveBuffer | null} */ (null);
  return {
    chosen: () => chosen,
    /** @param {import('../../ts/runtime/liveBuffer').LiveBuffer} ms @returns {boolean} false when the browser could not save it */
    choose(ms) {
      chosen = ms;
      return store.write(ms).ok;
    },
    needsReload: () => started !== null && started !== chosen,
    /** For a new AudioContext. */
    hint() {
      started = chosen;
      return latencyHint(chosen);
    }
  };
})();
function Fee(/** @type {Xen.Props<'audioCtx'>} */ e) {
  const t = async () => {
      // This ref is stable across React renders; a closure-local promise is not.
      const owner = e.audioCtxRef;
      if (owner.__f35639MainInitPromise) {
        // POWER D3 shared recovery: a pre-gesture resume can remain pending
        // under Opera file:// autoplay policy. A later trusted Power OR Mycelium
        // click must retry resume synchronously, before awaiting the old promise.
        const held = owner.__xenD3PendingContext;
        if (held && held.state === "suspended" && navigator.userActivation?.isActive === true) {
          try {
            Promise.resolve(held.resume()).catch((error) =>
              console.warn("[xensonar][audio][gesture-rescue]", error)
            );
          } catch (error) {
            console.warn("[xensonar][audio][gesture-rescue]", error);
          }
        }
        return owner.__f35639MainInitPromise;
      }
      const current =
        owner.current && owner.current.state !== "closed"
          ? owner.current
          : e.audioCtx && e.audioCtx.state !== "closed"
            ? e.audioCtx
            : null;
      if (current) {
        if (current.state !== "running") await current.resume();
        if (current.state !== "running") throw Error("AudioContext did not reach running");
        owner.current = current;
        if (e.audioCtx !== current) e.setAudioCtx(current);
        e.ensureFinalMixBus(current);
        return current;
      }
      const pending = (async () => {
        const bufCfg = window.__xenWebAudioBuffer;
        const liveHint =
          window.__xenDesktopRuntime === "electron" &&
          Number(bufCfg?.bufferFrames) >= 1024 &&
          Number(bufCfg?.activeLatencySec) > 0
            ? bufCfg.activeLatencySec
            : window.__XenDesktop?.isDesktop
              ? "interactive"
              : __xenLiveBuffer.hint();
        const ctx = new window.AudioContext({ latencyHint: liveHint });
        owner.__xenD3PendingContext = ctx;
        try {
          const guard = (() => {
            try {
              return new URLSearchParams(window.location.search).get("xrgGuard") === "enforce"
                ? "enforce"
                : "audit";
            } catch {
              return "audit";
            }
          })();
          ih.for(ctx, guard);
          try {
            globalThis.__XenRenderMonitor?.attach(ctx);
          } catch {}
          await ctx.resume();
          if (ctx.state !== "running") throw Error("New AudioContext did not reach running");
          // Keep the valid winner if another component installed it meanwhile.
          if (owner.current && owner.current !== ctx && owner.current.state !== "closed") {
            try {
              await ctx.close();
            } catch {}
            e.setAudioCtx(owner.current);
            return owner.current;
          }
          e.ensureFinalMixBus(ctx);
          try {
            globalThis.__XenRuntimeHygiene?.audioContextRegistry?.register?.(ctx, {
              owner: "live-room",
              kind: "live",
              sampleRate: ctx.sampleRate,
              sinkId: ctx.sinkId || "default"
            });
          } catch {}
          owner.current = ctx;
          e.setAudioCtx(ctx);
          return ctx;
        } catch (error) {
          window.__XenOperaPowerD3?.log("audio init failed", {
            error: String(error),
            context: ctx
          });
          try {
            await ctx.close();
          } catch {}
          throw error;
        } finally {
          if (owner.__xenD3PendingContext === ctx) owner.__xenD3PendingContext = null;
        }
      })();
      owner.__f35639MainInitPromise = pending;
      try {
        return await pending;
      } finally {
        if (owner.__f35639MainInitPromise === pending) owner.__f35639MainInitPromise = null;
      }
    },
    n = async (i) => {
      // Ownership follows the AudioContext, not a boolean left over from a
      // previous context. All selected preparation settles before POWER commits.
      const ref = e.audioWarmupPromiseRef;
      const jobs = ref.__f447Jobs ?? (ref.__f447Jobs = new WeakMap());
      if (jobs.has(i)) return jobs.get(i);
      const pending = (async () => {
        const prepared = e.audioWarmupDoneRef.__f447Context === i && e.audioWarmupDoneRef.current;
        let smoke = null;
        if (!prepared) {
          const l = e.ensureFinalMixBus(i),
            c = e.getLiveMasterBus(i, "drone"),
            d = e.getLiveMasterBus(i, "rhythm"),
            p = e.getLiveMasterBus(i, "space");
          const devices = [];
          for (const f of e.liveDeviceWarmups ?? [])
            try {
              devices.push(Promise.resolve(f.ensure(i)));
            } catch (error) {
              hr("audio", `live-device-warmup-${f.id}`, error);
              throw error;
            }
          aee(i, [l, l, c, d, p]);
          e.applyRealtimeDroneOvertones();
          if (!e.isMyzelRequired || e.isMyzelRequired()) e.ensureMyzelSynth(i);
          smoke = Promise.all([...devices, tee(i)]);
        }
        // A missing optional instrument must not hold the general POWER commit.
        // The essential context, output buses, and sample players remain mandatory.
        await Promise.all([
          smoke,
          Eee(i, e.getLiveSampleSelections?.() ?? []),
          e.waitForAudioCommit?.(i)
        ]);
        if (i.state !== "running") throw Error("Audio context stopped during preparation");
        e.audioWarmupDoneRef.__f447Context = i;
        e.audioWarmupDoneRef.current = true;
        if (e.prepareLiveSources)
          Promise.resolve()
            .then(() => e.prepareLiveSources(i))
            .catch((error) => hr("audio", "optional-instrument-preparation", error));
      })();
      jobs.set(i, pending);
      ref.current = pending;
      try {
        return await pending;
      } finally {
        if (jobs.get(i) === pending) jobs.delete(i);
        if (ref.current === pending) ref.current = null;
      }
    },
    r = async () => {
      const i = await t();
      if (i.state !== "running") await i.resume();
      if (i.state !== "running")
        throw Error("AudioContext did not reach running in ensureAudioReady");
      e.ensureFinalMixBus(i);
      n(i).catch((s) => hr("audio", "live-runtime-warmup", s));
      e.keyboardPitchAudioReadyLatchRef.current.ready = true;
      return i;
    };
  return {
    initAudio: t,
    prewarmAudioRuntime: n,
    ensureAudioReady: r,
    ensureKeyboardPitchAudioReadyOnce: () => {
      const i = e.keyboardPitchAudioReadyLatchRef.current;
      return (e.audioCtxRef.current ?? e.audioCtx)?.state === "running"
        ? ((i.ready = !0), !0)
        : i.ready
          ? !0
          : (i.pending ||
              ((i.pending = !0),
              fr("keyboard-input-audio-ready-latched"),
              r()
                .then(() => {
                  e.keyboardPitchAudioReadyLatchRef.current.ready = !0;
                })
                .catch((l) => hr("audio", "keyboard-pitch-audio-ready-latch", l))
                .finally(() => {
                  e.keyboardPitchAudioReadyLatchRef.current.pending = !1;
                })),
            !1);
    },
    warmMyzelAudioRuntime: () => {
      (async () => {
        const i = await r();
        await n(i);
        e.ensureMyzelSynth(i);
      })().catch((i) => hr("audio", "myzel-runtime-warmup", i));
    },
    audioReadinessRuntimeBoundaryExtractedFromAppTsx: !0,
    noWaveStarterBassRootFollowOrRoom3BodyHotPathMoved: !0,
    fullBrowserSanityRequiredAfterThisCut: !0
  };
}
function Tee(e) {
  const {
    audioCtxRef: t,
    ensureAudioReady: n,
    ensureExternalGameRecordingCaptureBus: r,
    getLiveMasterBus: a
  } = e;
  return (
    P.useEffect(() => {
      const o = new Map(),
        i = new Map();
      return () => {
        (o.forEach(({ source: s }) => {
          try {
            s.disconnect();
          } catch {}
        }),
          o.clear(),
          i.forEach((s) => {
            if (((s.disposed = !0), (s.queue = []), s.node)) {
              try {
                s.node.disconnect();
              } catch {}
              s.node.onaudioprocess = null;
            }
          }),
          i.clear());
      };
    }, [t, n, r, a]),
    {
      sharedAudioOutputBridgeExtractedFromAppTsx: !0,
      ownsExternalMediaStreamCaptureLifecycle: !0,
      ownsExternalPcmCaptureLifecycle: !0,
      noInstrumentSchedulingPolicyOwnedHere: !0
    }
  );
}
