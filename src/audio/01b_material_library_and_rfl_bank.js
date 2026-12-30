/**
 * Material Library Persistence & Root-Follow-Loop (RFL) Bank
 *
 * Part 2 of the audio voice/RFL runtime (continues 01_voice_and_rfl_ownership.js).
 * Handles material library events/hydration, Starter Native runtime, and parallel RFL banks.
 */
const FI = {
  registered: "xensonar:material-registered",
  updated: "xensonar:material-updated",
  reordered: "xensonar:material-reordered",
  deleted: "xensonar:material-deleted"
};
/** @param {import('../ts/live/materialLibrary').MaterialEventKind} e @param {import('../ts/live/materialLibrary').MaterialEvent} t */
function Vw(e, t) {
  return typeof window > "u" || typeof window.dispatchEvent != "function"
    ? !1
    : (window.dispatchEvent(new CustomEvent(FI[e], { detail: t })), !0);
}
/** @param {import('../ts/live/materialLibrary').MaterialEventKind} e @param {(detail: import('../ts/live/materialLibrary').MaterialEvent, event: any) => void} t @returns {() => void} */
function l3(e, t) {
  if (typeof window > "u") return () => {};
  const n = (/** @type {any} */ r) => {
    const a = r;
    t(a.detail, a);
  };
  return (window.addEventListener(FI[e], n), () => window.removeEventListener(FI[e], n));
}
const qT =
  "xensonar-material-v1"; /* FMB01: audio-material span only. Never change the globally integral Da() pattern counter. */
/* LONG-BARS-01: ONE ceiling for the bar count of drum patterns, Melodic Loops and loop metadata (was 16 in many separate places) */
const __xenMaxPatternBars = 64;
/** Fractions of a bar are allowed, down to 1/64. @param {any} value */
function __xenAudioMaterialBars(value, max = __xenMaxPatternBars) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(1 / 64, n)) : 1;
}
/** "3/4" or a number. @param {any} value */
function __xenParseAudioMaterialBars(value, max = __xenMaxPatternBars) {
  const source = String(value ?? "").trim();
  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(source);
  const raw = fraction
    ? Number(fraction[1]) / Number(fraction[2])
    : source !== ""
      ? Number(source)
      : NaN;
  if (
    !Number.isFinite(raw) ||
    raw <= 0 ||
    raw < 1 / 64 ||
    raw > max ||
    (fraction && (!Number(fraction[2]) || Number(fraction[2]) > 64))
  )
    return { ok: false, reason: "Enter a positive bar span between 1/64 and " + max };
  return { ok: true, bars: raw };
}
/* FMB05: inverse fractional bar stepping, independent from structural pattern bars. */
/** @param {any} value @param {number} direction */
function __xenStepAudioMaterialBars(value, direction, max = __xenMaxPatternBars) {
  const n = __xenAudioMaterialBars(value, max);
  if (direction > 0) {
    if (n >= 1) return Math.min(max, Math.floor(n + 1e-10) + 1);
    const d = Math.max(2, Math.min(64, Math.round(1 / n)));
    return d <= 2 ? 1 : 1 / (d - 1);
  }
  if (direction < 0) {
    if (n > 1) return Math.max(1, Math.ceil(n - 1e-10) - 1);
    if (n === 1) return 0.5;
    const d = Math.max(2, Math.min(64, Math.round(1 / n)));
    return 1 / Math.min(64, d + 1);
  }
  return n;
}
/** @param {any} raw */
function __xenFormatAudioMaterialBars(raw) {
  const n = __xenAudioMaterialBars(raw);
  if (Number.isInteger(n)) return String(n);
  for (let denom = 2; denom <= 64; denom++) {
    const numer = Math.round(n * denom);
    if (numer > 0 && Math.abs(n - numer / denom) < 1e-11) {
      let a = numer,
        b = denom;
      while (b) {
        const r = a % b;
        a = b;
        b = r;
      }
      return `${numer / a}/${denom / a}`;
    }
  }
  return String(Number(n.toPrecision(12)));
}
const o0e = "xensonar-material-library",
  i0e = "materials",
  s0e = 48,
  u3 = 108,
  /** @type {import('../ts/live/materialLibrary').MaterialDatabase} */
  QT = { dbName: o0e, storeName: i0e, openErrorMessage: "Failed to open IndexedDB" };
/** What the app works with: the newest entries, and every one that is still needed. @type {{ entries: import('../ts/live/materialLibrary').MaterialEntry[] }} */
let Ei = { entries: [] };
/** @type {Set<() => void>} */
const TI = new Set();
let d3 = !1;
/** Deleted in this session: an answer that arrives late must not bring them back. @type {Set<string>} */
const Ww = new Set();
function l0e() {
  TI.forEach((e) => e());
}
/** Entries the Root Follow bank refers to. @returns {Set<string>} */
function __materialBankReferenceIds() {
  try {
    const bank = JSON.parse(localStorage.getItem(HS) ?? "null");
    return new Set(
      Array.isArray(bank?.memberIds) ? bank.memberIds.filter((/** @type {any} */ id) => typeof id === "string") : []
    );
  } catch {
    return new Set();
  }
}
/** @type {Set<string>} */
const __xenArchiveMaterialPins = new Set();
/** @param {import('../ts/live/materialLibrary').MaterialEntry[]} entries */
function c0e(entries) {
  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt),
    referenced = __materialBankReferenceIds();
  // The hot catalog limit must not hide the only saved audio of an RFL member.
  // Blob handles are retained; no PCM is decoded and no archived blob is deleted.
  return sorted.filter(
    (entry, index) =>
      entry.sessionTake ||
      index < s0e ||
      referenced.has(entry.id) ||
      __xenArchiveMaterialPins.has(entry.id)
  );
}
/** Publishes a new list and gives back the addresses nobody uses any more. @param {import('../ts/live/materialLibrary').MaterialEntry[]} e */
function GS(e) {
  const t = c0e(e),
    keptUrls = new Set();
  for (const r of t) if (r.blobUrl) keptUrls.add(r.blobUrl);
  for (const r of Ei.entries)
    if (r.blobUrl && !keptUrls.has(r.blobUrl))
      try {
        URL.revokeObjectURL(r.blobUrl);
      } catch {}
  for (const r of e)
    if (r.blobUrl && !keptUrls.has(r.blobUrl))
      try {
        URL.revokeObjectURL(r.blobUrl);
      } catch {}
  ((Ei = { entries: t }), l0e());
}
async function u0e() {
  if (typeof indexedDB > "u") return;
  const stored = await em(QT, "Failed to load persisted materials"),
    current = new Map(Ei.entries.map((entry) => [entry.id, entry]));
  // Resolve latest live edits/tombstones after the asynchronous read. Do not
  // allocate temporary object URLs for records already owned by live state or dropped by c0e().
  for (const row of stored)
    if (!Ww.has(row.id) && !current.has(row.id))
      current.set(row.id, {
        ...uV(row),
        id: row.id,
        blob: row.blob,
        blobUrl: null,
        createdAt: row.createdAt
      });
  const kept = c0e([...current.values()]).map((entry) =>
    !entry.blobUrl && entry.blob && typeof entry.blob.arrayBuffer === "function"
      ? { ...entry, blobUrl: URL.createObjectURL(entry.blob) }
      : entry
  );
  GS(kept);
}
/** @type {Promise<void> | null} */
let __materialHydrationTask = null;
function uh() {
  if (d3) return;
  d3 = true;
  const task = u0e();
  __materialHydrationTask = task;
  task.catch((error) => {
    if (__materialHydrationTask === task && error?.name !== "SecurityError") {
      d3 = false;
      __materialHydrationTask = null;
    }
    console.warn("[xensonar][material-library][hydrate]", error);
  });
}
function __ensureMaterialLibraryHydrated() {
  uh();
  return (__materialHydrationTask ?? Promise.resolve()).then(() => true);
} /* Serialize mutations of the same material so a delete cannot finish before
   an already-started export writes the record back into the database. */
const /** @type {Map<string, Promise<unknown>>} */ __materialWriteQueues = new Map(),
  /** @type {Map<string, number>} */ __materialWriteVersions = new Map();
let __xenMaterialImportBusy = false;
/** @param {string} id */
function __materialNextWrite(id) {
  const version = (__materialWriteVersions.get(id) ?? 0) + 1;
  __materialWriteVersions.set(id, version);
  return version;
}
/** @param {string} id @param {() => Promise<unknown>} operation */
function __materialQueueWrite(id, operation) {
  if (__xenMaterialImportBusy) return Promise.reject(new Error("Material import in progress"));
  const previous = __materialWriteQueues.get(id) ?? Promise.resolve();
  const task = previous.catch(() => {}).then(operation);
  __materialWriteQueues.set(id, task);
  task
    .finally(() => {
      if (__materialWriteQueues.get(id) === task) __materialWriteQueues.delete(id);
    })
    .catch(() => {});
  return task;
}
/** Stores an entry. @param {import('../ts/live/materialLibrary').MaterialEntry} e */
async function KT(e) {
  const record = { ...e, blobUrl: undefined, bpm: e.bpm, blob: e.blob, createdAt: e.createdAt };
  await __materialQueueWrite(e.id, () => bg(QT, record, "Failed to persist material"));
}
/** @param {any} error @param {string} stage @param {any} entry @returns {any} */
function __materialPersistenceError(error, stage, entry) {
  const /** @type {any} */ failure =
    error instanceof Error || (typeof DOMException === "function" && error instanceof DOMException)
      ? error
      : new Error(String(error));
  failure.stage = stage;
  failure.materialId = entry.id;
  if (typeof window !== "undefined")
    window.dispatchEvent(
      new CustomEvent("xensonar:material-persistence-error", {
        detail: {
          stage,
          materialId: entry.id,
          name: failure.name,
          message: failure.message,
          code: failure.code ?? null,
          sourceHash: entry.melodicSnapshot?.contentHash ?? null
        }
      })
    );
  return failure;
}
/** @param {import('../ts/live/materialLibrary').MaterialEntry | null | undefined} entry @returns {Blob} throws where the sound is missing */
function __materialAudioBlob(entry, stage = "audio-decode") {
  if (entry?.blob && typeof entry.blob.arrayBuffer === "function" && entry.blob.size > 0)
    return entry.blob;
  const /** @type {any} */ error = new Error(
    'Saved audio is missing for "' +
      (entry?.name ?? "material") +
      '" (' +
      (entry?.id ?? "unknown") +
      ")."
  );
  error.name = "MissingMaterialAudioError";
  error.code = "MATERIAL_AUDIO_MISSING";
  throw __materialPersistenceError(error, stage, entry ?? { id: "unknown" });
}
/* Immutable artifact publication has an explicit durable contract. Existing
   synchronous/best-effort bu callers retain their established API. */
/** Stores, reads back, and only then shows the entry.
 * @type {(packageEntry: import('../ts/live/materialLibrary').MaterialPackage, options?: { sessionTake?: boolean; loopRecIntent?: any; selectOnRegister?: boolean }) => Promise<import('../ts/live/materialLibrary').MaterialEntry>} */
async function __registerDurableMaterial(packageEntry) {
  if (__xenMaterialImportBusy) throw new Error("Material import in progress");
  uh();
  const errors = n0e(packageEntry);
  if (errors.length) throw new Error("Invalid Xensonar material package: " + errors.join(", "));
  const entry = UT(a0e(packageEntry));
  if (arguments.length > 1 && arguments[1]?.sessionTake) {
    entry.sessionTake = true;
    if (arguments[1].loopRecIntent) entry.loopRecIntent = { ...arguments[1].loopRecIntent };
  }
  const version = __materialNextWrite(entry.id);
  Ww.delete(entry.id);
  let stage = "commit";
  try {
    await KT(entry);
    stage = "verify";
    const stored = await Uhe(QT, entry.id, "Failed to verify exported material");
    if (!stored?.blob || stored.blob.size <= 44)
      throw new Error("Exported audio snapshot was not retained.");

    // SFML-P8.1: the audible WAV is not the painted figure. A successful IDB
    // transaction must also retain the exact serialized pitch curves, timing,
    // pauses and voice identities. This check runs only at Material commit time.
    const carrierShapeRequired =
      entry.workspaceOrigin === "spectralforge-carrier-integral" ||
      entry.renderMode === "carrier-integral-melodic-pink-export";
    if (
      carrierShapeRequired &&
      (!entry.audioPaintImportDetailJson || typeof entry.audioPaintImportDetailJson !== "string")
    )
      throw new Error("Carrier shape metadata missing from outgoing Material; no Pink handoff.");
    if (
      typeof entry.audioPaintImportDetailJson === "string" &&
      entry.audioPaintImportDetailJson.length > 0 &&
      (typeof stored?.audioPaintImportDetailJson !== "string" ||
        stored.audioPaintImportDetailJson !== entry.audioPaintImportDetailJson)
    )
      throw new Error(
        "Carrier shape metadata did not survive the durable Material commit unchanged; no Pink handoff."
      );
    if (entry.rawAudioUnavailable === true && stored.rawAudioUnavailable !== true)
      throw new Error("Raw Audio availability metadata lost on durable Material commit.");
    stage = "publish";
    if (__materialWriteVersions.get(entry.id) !== version || Ww.has(entry.id))
      throw new DOMException("Export was superseded or deleted before publication.", "AbortError");
    Ww.delete(entry.id);
    GS([entry, ...Ei.entries.filter((item) => item.id !== entry.id)]);
    Vw("registered", {
      id: entry.id,
      role: entry.role,
      name: entry.name,
      selectOnRegister: arguments[1]?.selectOnRegister !== false
    });
    return entry;
  } catch (error) {
    try {
      URL.revokeObjectURL(/** @type {string} */ (entry.blobUrl));
    } catch {}
    throw __materialPersistenceError(error, stage, entry);
  }
}
/** @param {string} e */
async function d0e(e) {
  await __materialQueueWrite(e, () => OS(QT, e, "Failed to delete material"));
}
/** @param {import('../ts/live/materialLibrary').MaterialImportPlan} plan */
async function __xenMaterialImportBatchP39(plan) {
  // One local IndexedDB transaction: no partial replace/differential writes.
  const deleteIds = new Set(plan.deletions ?? []);
  // Last write wins, as in the historical immediate-cache registration path.
  const lastById = new Map();
  for (const entry of plan.upserts ?? []) lastById.set(entry.id, entry);
  const upserts = [...lastById.values()].reverse();
  await __xenIDBTransaction(
    QT,
    "readwrite",
    (/** @type {IDBObjectStore} */ store) => {
      if (plan.mode === "replace") store.clear();
      else for (const id of deleteIds) store.delete(id);
      for (const entry of upserts) store.put({ ...entry, blobUrl: undefined });
    },
    "Failed to commit material import"
  );
  // Do not mutate the UI cache or emit events until transaction.oncomplete.
  const previous = Ei.entries;
  const removed = plan.mode === "replace" ? previous.map((entry) => entry.id) : [...deleteIds];
  for (const id of removed) {
    __materialNextWrite(id);
    Ww.add(id);
  }
  for (const entry of upserts) {
    __materialNextWrite(entry.id);
    Ww.delete(entry.id);
  }
  const changed = new Set([...deleteIds, ...upserts.map((entry) => entry.id)]);
  const published =
    plan.mode === "replace"
      ? upserts
      : [...upserts, ...previous.filter((row) => !changed.has(row.id))];
  // Subscriber failures after a durable commit must not masquerade as rollback.
  try {
    GS(published);
  } catch (error) {
    console.warn("[xensonar][material-import][publish]", error);
  }
  for (const id of removed) Vw("deleted", { id });
  for (const entry of upserts)
    Vw("registered", { id: entry.id, role: entry.role, name: entry.name });
}
/** @param {import('../ts/live/materialLibrary').MaterialRender} e @param {Blob} t */
function $T(e, t) {
  const n = Yd(e, t);
  return bu(n);
}
/** Changes name, role, pitch or bank of an entry.
 * @param {string} e @param {Partial<Pick<import('../ts/live/materialLibrary').MaterialEntry, 'name' | 'role' | 'rootFollowPreferred' | 'rootHz'>>} t @returns {Promise<import('../ts/live/materialLibrary').MaterialEntry>} */
async function QA(e, t) {
  if (__xenMaterialImportBusy) throw new Error("Material import in progress");
  await __ensureMaterialLibraryHydrated();
  const old =
    Ei.entries.find((a) => a.id === e) ?? (await Uhe(QT, e, "Could not resolve saved material"));
  if (!old) throw new Error("Material not found");
  const wantsName = Object.hasOwn(t, "name");
  const proposed = wantsName ? String(t.name ?? "").trim() : old.name;
  if (wantsName && (!proposed || proposed.length > 100))
    throw new Error("Material name must contain 1–100 characters.");
  const updated = UT({
    ...old,
    name: proposed,
    role: t.role ?? old.role,
    rootFollowPreferred: t.rootFollowPreferred ?? old.rootFollowPreferred,
    rootHz:
      t.rootHz === null
        ? null
        : typeof t.rootHz === "number" && Number.isFinite(t.rootHz)
          ? t.rootHz
          : old.rootHz
  });
  if (
    updated.name === old.name &&
    updated.role === old.role &&
    updated.rootFollowPreferred === old.rootFollowPreferred &&
    updated.rootHz === old.rootHz
  )
    return old;
  // The durable owner is written first. Publication and reference caches follow the same material ID.
  __materialNextWrite(e);
  Ww.delete(e);
  await KT(updated);
  // M5: Names are display properties of the native Material owner, never keys.
  // Do NOT rewrite a multi-megabyte Meta archive just to rename one source.
  // The Meta and Quick displays resolve the current owner label by stable ID.
  // Archived names remain harmless fallback captions for unavailable owners.
  GS([updated, ...Ei.entries.filter((a) => a.id !== e)]);
  Vw("updated", { id: updated.id, role: updated.role, name: updated.name });
  return updated;
}
/** Gives the entries the times of creation in this order. @param {string[]} e */
async function dV(e) {
  if (__xenMaterialImportBusy) throw new Error("Material import in progress");
  uh();
  const t = e.filter((o, i, s) => o && s.indexOf(o) === i),
    n = /** @type {import('../ts/live/materialLibrary').MaterialEntry[]} */ (t.map((o) => Ei.entries.find((i) => i.id === o) ?? null).filter((o) => !!o));
  if (n.length !== t.length || n.length < 2) {
    const o = n[0] ?? null;
    if (!o && t[0]) throw new Error("Material not found");
    return o;
  }
  const r = n.map((o) => o.createdAt).sort((o, i) => i - o),
    a = new Map();
  return (
    n.forEach((o, i) => {
      (__materialNextWrite(o.id), a.set(o.id, UT({ ...o, createdAt: r[i] ?? o.createdAt })));
    }),
    GS(Ei.entries.map((o) => a.get(o.id) ?? o)),
    await Promise.all([...a.values()].map((o) => KT(o))),
    Vw("reordered", { id: t[0], orderedIds: t }),
    Ei.entries.find((o) => o.id === t[0]) ?? null
  );
}
/** @param {string} e @param {import('../ts/live/sessionStore').AskBeforeDeletion} [ask] */
async function LI(e, ask) {
  if (__xenMaterialImportBusy) throw new Error("Material import in progress");
  uh();
  const entry =
    Ei.entries.find((t) => t.id === e) ??
    (await Uhe(QT, e, "Failed to load archived material for deletion"));
  if (!entry) return false;
  return __xenDeleteLibraryEntry(
    { kind: "material", relatedKinds: ["rootFollow"], id: e, name: entry.name },
    async () => {
      __materialNextWrite(e);
      await d0e(e);
      Ww.add(e);
      // Durable deletion owns the commit; a view listener cannot roll it back.
      try {
        GS(Ei.entries.filter((t) => t.id !== e));
      } catch (error) {
        console.warn("[xensonar][material-delete][publish]", error);
      }
      Vw("deleted", { id: e });
      return true;
    },
    ask
  );
}
function bs() {
  return (uh(), Ei);
}
/** @param {() => void} e */
function mV(e) {
  return (uh(), TI.add(e), () => TI.delete(e));
}
/* xen-lazy:canonical */
/* TS-MOD-41: Material origin & selection helpers delegated to src/ts/runtime/rflBankAndMaterialSelection.ts */
/** @param {any} e */
function p0e(e) {
  return __XenTs_rflBankAndMaterialSelection.isValidMaterialWorkspaceOrigin(e);
}
/** @param {any} e */
function h0e(e) {
  return __XenTs_rflBankAndMaterialSelection.inferMaterialWorkspaceOrigin(e);
}
/** @param {import('../ts/live/materialLibrary').MaterialEntry | null} e */
function f0e(e) {
  return e ? Nx({ role: e.role, workspaceOrigin: h0e(e) }) : null;
}
function g0e(/** @type {any} */ e, /** @type {import('../ts/runtime/performanceProfiles').MaterialRoutingPlan | null} */ t, /** @type {any} */ n) {
  return __XenTs_rflBankAndMaterialSelection.resolveMaterialPreferredMyzelGroup(e, t, n);
}
/** @param {import('../ts/live/materialLibrary').MaterialEntry[]} e @param {string} t */
function b0e(e, t) {
  return __XenTs_rflBankAndMaterialSelection.findMaterialEntryIndex(e, t);
}
/** @param {any} e */
function y0e(e) {
  return __XenTs_rflBankAndMaterialSelection.resolveInitialMaterialManageId(e);
}
/** @param {import('../ts/live/materialLibrary').MaterialEntry[]} e @param {number} t */
function S0e(e, t) {
  return __XenTs_rflBankAndMaterialSelection.selectFallbackMaterialEntry(e, t);
}
/** @param {any} e */
function pV(e) {
  return __XenTs_rflBankAndMaterialSelection.computeUmlautBrowseIndex(e);
}
/** @param {any} e */
function hV(e) {
  return __XenTs_rflBankAndMaterialSelection.isRootFollowDedicatedMaterial(e);
}
/** Belongs in the list of the Material Track. @param {any} e */
function eg(e) {
  return __XenTs_rflBankAndMaterialSelection.isMaterialTrackLoopEntry(e);
}
/** @param {{ materialLoopId: string; manageId: string; hotkeyCount: number; validGroups: any }} e */
function v0e(e) {
  const { materialLoopId: t, manageId: n, hotkeyCount: r, validGroups: a } = e,
    [o, i] = P.useState(() => bs());
  P.useEffect(() => {
    const y = mV(() => i(bs()));
    // The library may have finished loading between the first render and this subscription.
    i(bs());
    return () => {
      y();
    };
  }, []);
  /* M8.4.1: Session ownership is a reactive input to Material source resolution, not just a Quick Rack label. */ P.useSyncExternalStore(
    __XenMetaSessions.subscribe,
    __XenMetaSessions.snapshot,
    __XenMetaSessions.snapshot
  );
  const __sessionTakeIds = __XenMetaSessions.activeSessionTakeIds(),
    __sessionTakeKey = __sessionTakeIds.join("\0");
  const s = P.useMemo(
      () => o.entries.filter((y) => y.role === "loop" && !y.sessionTake),
      [o.entries]
    ),
    l = P.useMemo(
      () => [
        ...s.filter(eg),
        ...o.entries.filter(
          (y) => y.role === "loop" && y.sessionTake && __sessionTakeIds.includes(y.id)
        )
      ],
      [s, o.entries, __sessionTakeKey]
    ),
    c = P.useMemo(() => s.filter(eg).slice(0, r), [s, r]),
    d = P.useMemo(() => l.find((y) => y.id === t) ?? null, [l, t]),
    p = P.useMemo(() => l.find((y) => y.id === n) ?? null, [l, n]),
    f = P.useMemo(() => b0e(l, n), [l, n]),
    b = P.useMemo(() => f0e(d), [d]),
    g = P.useMemo(() => g0e(d, b, a), [d, b, a]);
  return {
    materialLibraryState: o,
    allLoopMaterials: s,
    exportedLoopMaterials: l,
    recentLoopHotkeyEntries: c,
    selectedLoopMaterial: d,
    managedLoopMaterial: p,
    managedLoopIndex: f,
    selectedLoopHandoffProfile: b,
    effectiveLoopMyzelGroup: g
  };
}
/** @param {string} e */
function A0e(e) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialSourceLabel(e);
}
/** @param {string} e @param {any} t @param {string} n */
function x0e(e, t, n) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialActiveStatus(e, t, n);
}
/** @param {boolean} e */
function M0e(e) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialHotkeyToggleStatus(e);
}
/** @param {string} e @param {number} t @param {number} n */
function fV(e, t, n) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialManageStatus(e, t, n);
}
/** @param {string} e */
function w0e(e) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialDeletedStatus(e);
}
/** @param {string} e */
function R0e(e) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialRenamedStatus(e);
}
/** @param {string} e @param {number} t @param {number} n */
function gV(e, t, n) {
  return __XenTs_rflBankAndMaterialSelection.formatMaterialPlaylistMovedStatus(e, t, n);
}
function C0e(/** @type {Xen.Props<'updateNParams'> & { entries: import('../ts/live/materialLibrary').MaterialEntry[]; entryId: string; source?: string }} */ e) {
  const {
      entries: t,
      entryId: n,
      updateNParams: r,
      setStatus: a,
      setBrowseArmed: o,
      source: i = "ui"
    } = e,
    s = t.find((l) => l.id === n);
  return s
    ? (i !== "browser" && o(!1),
      r({ materialLoopId: s.id, materialLoopActive: !0 }),
      a(x0e(s.name, s.bars, i)),
      !0)
    : !1;
}
function k0e(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const { currentActive: t, updateNParams: n, setStatus: r, setBrowseArmed: a } = e;
  a(!1);
  const o = !t;
  return (n({ materialLoopActive: o }), r(M0e(o)), o);
}
function P0e(/** @type {Xen.Props<'updateNParams'> & { entries: import('../ts/live/materialLibrary').MaterialEntry[]; currentId: string }} */ e) {
  const {
      entries: t,
      currentId: n,
      key: r,
      directCount: a,
      browseArmed: o,
      updateNParams: i,
      setStatus: s,
      setBrowseArmed: l
    } = e,
    c = pV({ entries: t, currentId: n, browseArmed: o, key: r, directCount: a });
  if (c < 0) return (s("No older Material Track loops to cycle through."), !1);
  const d = t[c];
  if (!d) return !1;
  (l(!0), i({ materialLoopId: d.id, materialLoopActive: !0 }));
  const p = c + 1;
  return (
    s(
      `Material Track browser ${r === "ö" ? "upward" : "downward"}: ${d.name} · position ${p} of ${t.length}.`
    ),
    !0
  );
}
/** @param {any} e @param {string} t @returns {{ entry: { id: string; name: string; [detail: string]: any }; index: number } | null} */
function bV(e, t) {
  return __XenTs_rflBankAndMaterialSelection.findMaterialEntryWithIndex(e, t);
}
/** @param {any} e @returns {{ entry: { id: string; name: string; [detail: string]: any }; index: number } | null} */
function I0e(e) {
  return __XenTs_rflBankAndMaterialSelection.stepMaterialManageCursor(e);
}
/** Closes the manager. @param {Omit<import('../ts/live/materialLibrary').LibraryManagerSetters, 'setStatus'>} e */
function yV(e) {
  (e.setManageId(""), e.setRenameDraft(""), e.setDragId(""), e.setDropId(""));
} /* MM-01: a session-owned Loop-Rec take may be the live material ID,
   but the legacy Material Track bank lists GLOBAL entries only.
   Never silently leave the menu closed when its requested ID is outside the bank.
   Keep bank ownership unchanged; Session-Take editing is a separate feature. */
/** Opens the manager at an entry, or at the one that plays.
 * @param {Pick<import('../ts/live/materialLibrary').LibraryManagerAction<'setManageId' | 'setRenameDraft'>, 'entries' | 'setters'> & { requestedId?: string; activeId?: string }} e */
function E0e(e) {
  const t = y0e({ entries: e.entries, requestedId: e.requestedId, activeId: e.activeId }),
    n =
      bV(e.entries, t ?? "") ??
      bV(e.entries, e.activeId ?? "") ??
      (e.entries.length ? { entry: e.entries[0], index: 0 } : null);
  return n ? (e.setters.setManageId(n.entry.id), e.setters.setRenameDraft(n.entry.name), !0) : !1;
}
/** @param {import('../ts/live/materialLibrary').LibraryManagerAction} e */
function F0e(e) {
  const t = bV(e.entries, e.entryId);
  return t
    ? (e.setters.setManageId(t.entry.id),
      e.setters.setRenameDraft(t.entry.name),
      e.onSelect(t.entry.id),
      e.setters.setStatus(fV(t.entry.name, t.index, e.entries.length)),
      !0)
    : !1;
}
/** @param {{ managedLoopMaterial: import('../ts/live/materialLibrary').MaterialEntry | null; renameDraft: string; setters: Pick<import('../ts/live/materialLibrary').LibraryManagerSetters, 'setRenameDraft' | 'setStatus'> }} e */
async function T0e(e) {
  if (!e.managedLoopMaterial) return null;
  const t = e.renameDraft.trim() || e.managedLoopMaterial.name,
    n = await QA(e.managedLoopMaterial.id, { name: t });
  return (e.setters.setRenameDraft(n.name), e.setters.setStatus(R0e(n.name)), n);
}
/** Shows the entry before or after, and plays it.
 * @param {Omit<import('../ts/live/materialLibrary').LibraryManagerAction, 'entryId'> & { managedIndex: number; activeId: string; direction: number }} e */
function L0e(e) {
  const t = I0e({
    entries: e.entries,
    managedIndex: e.managedIndex,
    activeId: e.activeId,
    direction: e.direction
  });
  return t
    ? (e.setters.setManageId(t.entry.id),
      e.setters.setRenameDraft(t.entry.name),
      e.onSelect(t.entry.id),
      e.setters.setStatus(fV(t.entry.name, t.index, e.entries.length)),
      !0)
    : !1;
}
/** Exchanges the entry with its neighbour.
 * @param {Pick<import('../ts/live/materialLibrary').LibraryManagerAction, 'setters' | 'onSelect'> & { managedLoopMaterial: import('../ts/live/materialLibrary').MaterialEntry | null; direction: number }} e */
async function B0e(e) {
  if (!e.managedLoopMaterial || e.managedLoopMaterial.sessionTake) return null;
  const n = bs()
      .entries.filter((d) => eg(d) && !d.sessionTake)
      .map((d) => d.id),
    r = n.indexOf(e.managedLoopMaterial.id);
  if (r < 0) return null;
  const a = r + e.direction;
  if (a < 0 || a >= n.length) return e.managedLoopMaterial;
  const o = n[a] ?? "";
  if (!o) return null;
  const i = ww({ ids: n, draggedId: e.managedLoopMaterial.id, targetId: o, operation: "swap" });
  if (nT(n, i)) return e.managedLoopMaterial;
  await dV(i);
  const s = bs().entries.filter(eg),
    l = s.find((d) => d.id === e.managedLoopMaterial?.id) ?? e.managedLoopMaterial;
  (e.setters.setManageId(l.id), e.setters.setRenameDraft(l.name), e.onSelect(l.id));
  const c = s.findIndex((d) => d.id === l.id) + 1;
  return (e.setters.setStatus(gV(l.name, c, s.length)), l);
}
/** Moves an entry within the list as it is shown (`visibleOrderIds`).
 * @param {Pick<import('../ts/live/materialLibrary').LibraryManagerAction, 'entryId' | 'setters' | 'onSelect'> & { targetIndex: number; operation: import('../ts/live/metaMenu').OrderOperation; visibleOrderIds?: string[]; clampIndex(value: number, lowest: number, highest: number): number }} e */
async function D0e(e) {
  if (
    bs().entries.some((f) => f.id === e.entryId && f.sessionTake) ||
    (e.visibleOrderIds?.length &&
      bs().entries.some((f) => f.id === /** @type {string[]} */ (e.visibleOrderIds)[e.targetIndex] && f.sessionTake))
  )
    return null;
  const n = bs()
      .entries.filter((f) => eg(f) && !f.sessionTake)
      .map((f) => f.id),
    r =
      e.visibleOrderIds && e.visibleOrderIds.length
        ? e.visibleOrderIds.filter((f, b, g) => f && g.indexOf(f) === b && n.includes(f))
        : n,
    a = r.length ? r : n;
  if (a.indexOf(e.entryId) < 0) return null;
  const i = e.clampIndex(e.targetIndex, 0, a.length - 1),
    s = a[i] ?? "";
  if (!s) return null;
  const l = ww({ ids: a, draggedId: e.entryId, targetId: s, operation: e.operation });
  if (nT(a, l)) return null;
  await dV(l);
  const c = bs().entries.filter(eg),
    d = c.find((f) => f.id === e.entryId);
  if (!d) return null;
  (e.setters.setManageId(d.id), e.setters.setRenameDraft(d.name), e.onSelect(d.id));
  const p = c.findIndex((f) => f.id === d.id) + 1;
  return (e.setters.setStatus(gV(d.name, p, c.length)), d);
}
/** Deletes an entry and shows its neighbour.
 * @param {import('../ts/live/materialLibrary').LibraryManagerAction<keyof import('../ts/live/materialLibrary').LibraryManagerSetters>} e */
async function N0e(e) {
  const t = e.entries.find((o) => o.id === e.entryId);
  if (!t) return null;
  const n = e.entries.findIndex((o) => o.id === e.entryId);
  if ((await LI(e.entryId)) === false) return null;
  const r = bs().entries.filter(eg),
    a = S0e(r, n);
  return (
    a
      ? (e.setters.setManageId(a.id), e.setters.setRenameDraft(a.name), e.onSelect(a.id))
      : yV(e.setters),
    e.setters.setStatus(w0e(t.name)),
    t
  );
}
/** @param {{ event: Xen.DragInput; entryId: string } & Pick<import('../ts/live/materialLibrary').LibraryManagerSetters, 'setDragId' | 'setDropId'>} e */
function O0e(e) {
  ((e.event.dataTransfer.effectAllowed = "move"),
    e.event.dataTransfer.setData("text/plain", e.entryId),
    Q0(e.event.dataTransfer),
    e.setDragId(e.entryId),
    e.setDropId(e.entryId));
}
/** @param {{ event: Xen.DragInput; entryId: string; operation: import('../ts/live/metaMenu').OrderOperation; dropId: string; setDropId(id: string): void }} e */
function _0e(e) {
  e.event.preventDefault();
  const t = Hy(e.operation, e.entryId);
  e.dropId !== t && e.setDropId(t);
}
/** @param {{ event: Xen.DragInput; targetId: string; operation: import('../ts/live/metaMenu').OrderOperation; dragId: string; sessionDraggedId?: string; visibleOrderIds?: string[]; onMoveToIndex(id: string, index: number, operation: import('../ts/live/metaMenu').OrderOperation, order: string[]): Promise<unknown> } & Pick<import('../ts/live/materialLibrary').LibraryManagerSetters, 'setDragId' | 'setDropId'>} e */
async function z0e(e) {
  e.event.preventDefault();
  const t = e.sessionDraggedId || e.event.dataTransfer.getData("text/plain") || e.dragId;
  if ((e.setDragId(""), e.setDropId(""), !t || t === e.targetId || !e.visibleOrderIds?.length))
    return !1;
  const n = /** @type {string[]} */ (e.visibleOrderIds).filter((a, o, i) => a && i.indexOf(a) === o);
  if (!n.includes(t)) return !1;
  const r = n.findIndex((a) => a === e.targetId);
  return r < 0 ? !1 : (await e.onMoveToIndex(t, r, e.operation, n), !0);
}
/** @param {Pick<import('../ts/live/materialLibrary').LibraryManagerSetters, 'setDragId' | 'setDropId'>} e */
function j0e(e) {
  (e.setDragId(""), e.setDropId(""));
}
function G0e(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return (/** @type {{ detail: import('../ts/live/materialLibrary').MaterialEvent }} */ t) => {
    const n = t.detail;
    if (n?.role === "loop" && n.id) {
      if (n.selectOnRegister === false) return;
      if (typeof __XenStarterDemoIds !== "undefined" && __XenStarterDemoIds.includes(n.id)) return;
      const r = bs().entries.find((a) => a.id === n.id);
      /* M8.4.1: Loop-Rec owns its activation AFTER the durable Session reference is committed. The global Material-import event must never preselect an unowned Session Take. */ if (
        r?.sessionTake
      )
        return;
      if (r && hV(r)) {
        e.setStatus(
          `Root Follow prepared: ${r.name} · Material Track selection remains unchanged.`
        );
        return;
      }
      ((e.pendingRegisteredLoopIdRef.current = n.id),
        e.updateNParams({ materialLoopId: n.id, materialLoopActive: !0 }),
        r && e.setStatus(`Newly imported: ${r.name} · ${r.bars} bars.`));
    }
  };
}
function H0e(/** @type {Xen.Props<'updateNParams'>} */ e) {
  return (/** @type {{ detail: import('../ts/live/materialLibrary').MaterialEvent }} */ t) => {
    const n = t.detail;
    if (
      n?.id &&
      (e.pendingRegisteredLoopIdRef.current === n.id && (e.pendingRegisteredLoopIdRef.current = ""),
      n.id === e.currentMaterialLoopId())
    ) {
      const r = bs().entries.find((a) => a.role === "loop" && a.id !== n.id)?.id ?? "";
      (e.updateNParams({
        materialLoopId: r,
        materialLoopActive: r ? e.currentMaterialLoopActive() : !1
      }),
        r || e.setStatus("No Material Track loop selected anymore."));
    }
  };
}
/** @param {import('../ts/live/materialLibrary').MaterialEntry | null | undefined} e */
function m3(e) {
  return __XenTs_rflBankAndMaterialSelection.getMaterialEntryName(e);
}
/** @param {any} e */
function V0e(e) {
  return __XenTs_rflBankAndMaterialSelection.resolveMaterialMyzelHandoffTarget(e);
}
/** @param {string} e */
function W0e(e) {
  return __XenTs_rflBankAndMaterialSelection.stripAudioFileExtensionForTitle(e);
}
/** @param {any} e */
function q0e(e) {
  return __xenAudioMaterialBars(e, 64);
}
/** @param {number} e */
function Q0e(e) {
  return __XenTs_rflBankAndMaterialSelection.clampLoopUploadMultiplier(e);
}
/** Length in seconds. @param {File} e */
async function U0e(e) {
  if (globalThis.__XenAudioDecode?.decode) {
    const a = await globalThis.__XenAudioDecode.decode(e, {
      name: e?.name || "",
      type: e?.type || ""
    });
    return Math.max(0.05, a.duration);
  }
  const t = window.AudioContext || window.webkitAudioContext;
  if (!t) throw new Error("AudioContext unavailable.");
  const n = new t();
  try {
    const r = await e.arrayBuffer(),
      a = await n.decodeAudioData(r);
    return Math.max(0.05, a.duration);
  } finally {
    try {
      await n.close();
    } catch {}
  }
}
/** @param {import('../ts/live/materialLibrary').LoopUpload} e */
async function SV(e) {
  const t = q0e(e.bars),
    n = await U0e(e.file),
    r = n,
    a = e.target === "root-follow",
    o = W0e(e.file.name);
  return $T(
    {
      name: o,
      role: "loop",
      bpm: 108,
      bars: t,
      guideSegments: Q0e(t),
      guideMarkers: [0.25, 0.5, 0.75],
      loopStartSec: 0,
      loopEndSec: n,
      rootHz: Number.isFinite(e.rootHz ?? NaN) ? (e.rootHz ?? null) : null,
      sourceVersion: "xensonar-direct-loop-upload-v1",
      renderMode: a ? "direct-root-follow-loop-upload" : "direct-material-loop-upload",
      durationSec: n,
      intendedLoopDurationSec: r,
      workspaceOrigin: "haupttraum-direct-upload",
      routeSummary: a
        ? "Direct loop upload from Root Follow Manager: the audio file remains loop material and is placed in the live-controllable Root Follow bank."
        : "Direct loop upload from Material Track Manager: the audio file is saved as a stable Material Track loop without a SpectralForge detour.",
      stabilizeBy:
        "Bars were set manually during upload; Xensonar interprets the audio duration against this bar count.",
      rootFollowPreferred: a
    },
    e.file
  );
} // User intent owns delayed native activation; the shared Starter preparation keeps its own lifetime.
const __xenStarterNativeEpoch = { material: 0, rootFollow: 0 },
  __xenStarterNativeWaiting = { material: false, rootFollow: false };
/** @param {'material' | 'rootFollow'} scope */
function __xenStarterNativeCancel(scope) {
  if (typeof __XenQuick !== "undefined") __XenQuick.cancelActivation?.();
  __xenStarterNativeEpoch[scope]++;
  __xenStarterNativeWaiting[scope] = false;
}
/** Is this list, or this entry, still being prepared? @param {any} value */
function __xenStarterNativePending(value = "material") {
  if (typeof __XenStarterMaterial === "undefined") return false;
  const ready = __XenStarterMaterial.snapshot().phase === "ready";
  if (__XenStarterMaterial.requested(value)) {
    const id = typeof value === "string" ? value : /** @type {any} */ (value).id;
    return (
      !ready ||
      !bs().entries.some((entry) => entry.id === id && entry.blob?.size > 44) ||
      !__xenStarterIsDirectSynth(id)
    );
  }
  return !ready && ["material", "rootFollow"].includes(value) && __XenStarterMaterial.pending();
}
/** @param {'material' | 'rootFollow'} scope @param {any[]} values */
function __xenStarterNativeWatch(scope, values) {
  const previous = P.useRef(values);
  P.useEffect(() => {
    if (values.some((value, index) => value !== previous.current[index]))
      __xenStarterNativeCancel(scope);
    previous.current = values;
  }, values);
  P.useEffect(() => () => __xenStarterNativeCancel(scope), []);
}
/** @param {'material' | 'rootFollow'} scope @returns {import('../ts/live/materialLibrary').MaterialEntry[]} */
function __xenStarterNativeEntries(scope) {
  const rows = bs().entries.filter((entry) => entry.role === "loop" && !entry.sessionTake);
  if (scope === "material")
    return [
      ...rows.filter(eg),
      ...bs().entries.filter(
        (entry) =>
          entry.role === "loop" &&
          entry.sessionTake &&
          __XenMetaSessions.activeSessionTakeIds().includes(entry.id)
      )
    ];
  const bank = Yp(),
    members = new Set([
      ...bank.memberIds,
      ...rows.filter((entry) => entry.rootFollowPreferred).map((entry) => entry.id)
    ]),
    ordered = [...bank.orderedIds, ...members];
  return [...new Set(ordered)]
    .filter((id) => members.has(id))
    .map((id) => /** @type {import('../ts/live/materialLibrary').MaterialEntry} */ (rows.find((entry) => entry.id === id)))
    .filter(Boolean)
    .map((entry) =>
      bank.aliases[entry.id]?.trim() ? { ...entry, name: bank.aliases[entry.id].trim() } : entry
    );
}
/** Waits for the saved loops, then does what the player asked for, unless he has decided otherwise meanwhile.
 * @param {'material' | 'rootFollow'} scope @param {(entries: import('../ts/live/materialLibrary').MaterialEntry[]) => void} action @param {((text: string) => void) | null} [status] @param {string} [request] */
function __xenStarterNativeRun(scope, action, status, request = scope, activation = true) {
  const epoch = ++__xenStarterNativeEpoch[scope];
  __xenStarterNativeWaiting[scope] = activation;
  status?.("Preparing saved loops …");
  void (async () => {
    try {
      await __ensureMaterialLibraryHydrated();
      if (__xenStarterNativePending(request)) await __XenStarterMaterial.ensure(request);
      if (epoch !== __xenStarterNativeEpoch[scope]) return;
      __xenStarterNativeWaiting[scope] = false;
      status?.("Saved loops ready.");
      action(__xenStarterNativeEntries(scope));
    } catch (/** @type {any} */ error) {
      if (epoch === __xenStarterNativeEpoch[scope]) {
        __xenStarterNativeWaiting[scope] = false;
        status?.(String(error?.message ?? error));
      }
    }
  })();
  return true;
}
function K0e(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const {
      materialLoopId: t,
      materialLoopActive: n,
      getCurrentMaterialLoopId: r,
      getCurrentMaterialLoopActive: a,
      updateNParams: o,
      clampIndex: i,
      hotkeyCount: s,
      validGroups: l
    } = e,
    [c, d] = P.useState(""),
    [p, f] = P.useState(""),
    [b, g] = P.useState(""),
    [y, x] = P.useState(""),
    [A, M] = P.useState(""),
    v = P.useRef(!1),
    w = P.useRef(""),
    {
      allLoopMaterials: R,
      exportedLoopMaterials: k,
      recentLoopHotkeyEntries: I,
      selectedLoopMaterial: E,
      managedLoopMaterial: F,
      managedLoopIndex: L,
      selectedLoopHandoffProfile: B,
      effectiveLoopMyzelGroup: O
    } = v0e({ materialLoopId: t, manageId: p, hotkeyCount: s, validGroups: l }),
    T = (/** @type {string} */ Q, ne = "ui") => {
      const sessionEntry = bs().entries.find(
        (x) =>
          x.id === Q && x.sessionTake && __XenMetaSessions.activeSessionTakeIds().includes(x.id)
      );
      if (sessionEntry) {
        o({ materialLoopId: Q, materialLoopActive: true, materialLoopSyncToBeat: true });
        d("Session take " + sessionEntry.name + " active.");
        return;
      }
      if (__xenStarterNativePending(Q)) {
        __xenStarterNativeRun(
          "material",
          (entries) => {
            if (
              C0e({
                entries,
                entryId: Q,
                source: ne,
                updateNParams: o,
                setStatus: d,
                setBrowseArmed: (value) => {
                  v.current = value;
                }
              }) &&
              p
            ) {
              const selected = entries.find((entry) => entry.id === Q);
              f(/** @type {import('../ts/live/materialLibrary').MaterialEntry} */ (selected).id);
              g(m3(selected));
            }
          },
          d,
          Q
        );
        return;
      }
      __xenStarterNativeCancel("material");
      if (
        !C0e({
          entries: k,
          entryId: Q,
          source: ne,
          updateNParams: o,
          setStatus: d,
          setBrowseArmed: (de) => {
            v.current = de;
          }
        }) ||
        !p
      )
        return;
      const ie = k.find((de) => de.id === Q);
      ie && (f(ie.id), g(m3(ie)));
    },
    _ = () => {
      if (__xenStarterNativeWaiting.material) {
        __xenStarterNativeCancel("material");
        o({ materialLoopActive: false });
        d("Material Track stopped.");
        return;
      }
      if (!a() && __xenStarterNativePending()) {
        __xenStarterNativeRun(
          "material",
          (entries) => {
            if (!entries.length) return;
            const selected = entries.find((entry) => entry.id === r()) ?? entries[0];
            const active = !a();
            o({ materialLoopId: selected.id, materialLoopActive: active });
            d(M0e(active));
          },
          d
        );
        return;
      }
      __xenStarterNativeCancel("material");
      k0e({
        currentActive: a(),
        updateNParams: o,
        setStatus: d,
        setBrowseArmed: (Q) => {
          v.current = Q;
        }
      });
    },
    G = () => {
      __xenStarterNativeCancel("material");
      yV({ setManageId: f, setRenameDraft: g, setDragId: x, setDropId: M });
    },
    j = (/** @type {string} */ Q) => {
      if (__xenStarterNativePending()) {
        __xenStarterNativeRun(
          "material",
          (entries) =>
            E0e({
              entries,
              requestedId: Q || r() || entries[0]?.id,
              activeId: r(),
              setters: { setManageId: f, setRenameDraft: g }
            }),
          d,
          "material",
          false
        );
        return;
      }
      __xenStarterNativeCancel("material");
      E0e({
        entries: k,
        requestedId: Q,
        activeId: r(),
        setters: { setManageId: f, setRenameDraft: g }
      });
    },
    N = (/** @type {string} */ Q) => {
      if (__xenStarterNativePending(Q)) {
        __xenStarterNativeRun(
          "material",
          (entries) =>
            F0e({
              entries,
              entryId: Q,
              setters: { setManageId: f, setRenameDraft: g, setStatus: d },
              onSelect: (/** @type {string} */ ne) => T(ne, "browser")
            }),
          d,
          Q
        );
        return;
      }
      __xenStarterNativeCancel("material");
      F0e({
        entries: k,
        entryId: Q,
        setters: { setManageId: f, setRenameDraft: g, setStatus: d },
        onSelect: (/** @type {string} */ ne) => T(ne, "browser")
      });
    },
    W = async () => {
      await T0e({
        managedLoopMaterial: F,
        renameDraft: b,
        setters: { setRenameDraft: g, setStatus: d }
      });
    },
    V = (/** @type {number} */ Q) => {
      L0e({
        entries: k,
        managedIndex: L,
        activeId: r(),
        direction: Q,
        setters: { setManageId: f, setRenameDraft: g, setStatus: d },
        onSelect: (/** @type {string} */ ne) => T(ne, "browser")
      });
    },
    U = async (/** @type {number} */ Q) => {
      await B0e({
        managedLoopMaterial: F,
        direction: Q,
        setters: { setManageId: f, setRenameDraft: g, setStatus: d },
        onSelect: (/** @type {string} */ ne) => T(ne, "browser")
      });
    },
    H = async (/** @type {string} */ Q, /** @type {number} */ ne, /** @type {import('../ts/live/metaMenu').OrderOperation} */ ee = "insert-before", /** @type {string[] | undefined} */ ie) => {
      await D0e({
        entryId: Q,
        targetIndex: ne,
        operation: ee,
        visibleOrderIds: ie,
        clampIndex: i,
        setters: { setManageId: f, setRenameDraft: g, setStatus: d },
        onSelect: (de) => T(de, "browser")
      });
    },
    q = async (/** @type {string} */ Q) => {
      await N0e({
        entries: k,
        entryId: Q,
        setters: { setManageId: f, setRenameDraft: g, setDragId: x, setDropId: M, setStatus: d },
        onSelect: (/** @type {string} */ ne) => T(ne, "browser")
      });
    },
    K = (/** @type {Xen.DragInput} */ Q, /** @type {string} */ ne) => {
      O0e({ event: Q, entryId: ne, setDragId: x, setDropId: M });
    },
    Y = (/** @type {Xen.DragInput} */ Q, /** @type {string} */ ne, /** @type {import('../ts/live/metaMenu').OrderOperation} */ ee = "swap") => {
      _0e({ event: Q, entryId: ne, operation: ee, dropId: A, setDropId: M });
    },
    J = async (/** @type {Xen.DragInput} */ Q, /** @type {string} */ ne, /** @type {import('../ts/live/metaMenu').OrderOperation} */ ee = "swap", /** @type {string[] | undefined} */ ie, /** @type {string | undefined} */ de) => {
      await z0e({
        event: Q,
        targetId: ne,
        operation: ee,
        dragId: y,
        sessionDraggedId: de,
        setDragId: x,
        setDropId: M,
        visibleOrderIds: ie,
        onMoveToIndex: H
      });
    },
    Z = () => {
      j0e({ setDragId: x, setDropId: M });
    },
    te = async (/** @type {File} */ Q, /** @type {number} */ ne) => {
      try {
        d("Loop upload is reading audio file …");
        const ee = await SV({ file: Q, bars: ne, target: "material" });
        (o({ materialLoopId: ee.id, materialLoopActive: !0 }),
          f(ee.id),
          g(ee.name),
          d(`Loop uploaded: ${ee.name} · ${ee.bars} bars.`));
      } catch (ee) {
        (console.error("[xensonar][material-loop-upload]", ee),
          d(ee instanceof Error ? ee.message : "Loop upload failed."));
      }
    },
    X = (/** @type {string} */ Q) => {
      if (__xenStarterNativePending()) {
        __xenStarterNativeRun(
          "material",
          (entries) =>
            P0e({
              entries,
              currentId: r(),
              key: Q,
              directCount: s,
              browseArmed: v.current,
              updateNParams: o,
              setStatus: d,
              setBrowseArmed: (value) => {
                v.current = value;
              }
            }),
          d
        );
        return;
      }
      __xenStarterNativeCancel("material");
      P0e({
        entries: k,
        currentId: r(),
        key: Q,
        directCount: s,
        browseArmed: v.current,
        updateNParams: o,
        setStatus: d,
        setBrowseArmed: (ne) => {
          v.current = ne;
        }
      });
    };
  __xenStarterNativeWatch("material", [t, n]);
  return (
    P.useEffect(() => {
      const Q = m3(F);
      Q && g(Q);
    }, [F]),
    P.useEffect(() => {
      if (__xenStarterNativeWaiting.material) return;
      const Q = Kfe({
        entries: k,
        currentId: r(),
        currentActive: a(),
        pendingRegisteredId: w.current,
        preserveCurrentId: __XenMetaSessions.hasWorkingSession()
      });
      (Q.clearPendingRegisteredId && (w.current = ""), Q.patch && o(Q.patch));
    }, [k, n, t, o]),
    P.useEffect(() => {
      const Q = G0e({ pendingRegisteredLoopIdRef: w, updateNParams: o, setStatus: d }),
        ne = H0e({
          pendingRegisteredLoopIdRef: w,
          currentMaterialLoopId: r,
          currentMaterialLoopActive: a,
          updateNParams: o,
          setStatus: d
        }),
        ee = l3("registered", (de, oe) => Q(oe)),
        ie = l3("deleted", (de, oe) => ne(oe));
      return () => {
        (ee(), ie());
      };
    }, [n, t, o]),
    {
      materialLoopUiStatus: c,
      materialLoopRenameDraft: b,
      materialLoopDragId: y,
      materialLoopDropId: A,
      allLoopMaterials: R,
      exportedLoopMaterials: k,
      recentLoopHotkeyEntries: I,
      selectedLoopMaterial: E,
      managedLoopMaterial: F,
      managedLoopIndex: L,
      selectedLoopHandoffProfile: B,
      effectiveLoopMyzelGroup: O,
      setMaterialLoopRenameDraft: g,
      selectMaterialLoopDirect: T,
      toggleMaterialLoopDirect: _,
      closeMaterialLoopManager: G,
      openMaterialLoopManager: j,
      activateManagedMaterialLoop: N,
      saveMaterialLoopRename: W,
      browseManagedMaterialLoop: V,
      shiftMaterialLoopOrder: U,
      deleteMaterialLoopDirect: q,
      uploadMaterialLoopFile: te,
      handleMaterialLoopDragStart: K,
      handleMaterialLoopDragOver: Y,
      handleMaterialLoopDrop: J,
      handleMaterialLoopDragEnd: Z,
      browseMaterialLoopWithUmlaut: X
    }
  );
}
/* TS-MOD-41: RFL synth pattern, carrier integral timbre & formant window plan delegated to src/ts/runtime/rflBankAndMaterialSelection.ts */
const $0e = __XenTs_rflBankAndMaterialSelection.RENDER_SOURCE_KINDS;
/** @param {any} e */
function X0e(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRenderSourceKind(e);
}
/** @param {any} e */
function XT(e) {
  return __XenTs_rflBankAndMaterialSelection.inferNoteRenderSourceKind(e);
}
function vV(/** @type {import('../ts/runtime/rflBankAndMaterialSelection').RenderSourceKind} */ e) {
  return __XenTs_rflBankAndMaterialSelection.isSampleBackedRenderSource(e);
}
const Y0e = __XenTs_rflBankAndMaterialSelection.RFL_BANK_SCHEMA_VERSION,
  Zf = __XenTs_rflBankAndMaterialSelection.DEFAULT_RFL_ENTRY_CONFIG;
/** @param {any} e @param {number} t */
function Wt(e, t, n = -1 / 0, r = 1 / 0) {
  return __XenTs_rflBankAndMaterialSelection.clampFiniteBounded(e, t, n, r);
}
/** @param {unknown} e */
function J0e(e) {
  return __XenTs_rflBankAndMaterialSelection.filterStringArray(e);
}
/** @param {any} e */
function Z0e(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRflSynthTrack(e);
}
/** @param {any} e @param {any} t */
function ege(e, t = null) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRflSynthNote(e, t);
}
/** @param {any} e */
function tge(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRflSynthPattern(e);
}
/* RFL-ML-DIRECT-01: Nodal/Entrophon instruments travel with the Root Follow entry (at most 48, plain JSON); normalized when played. */
/** @param {unknown} bank */
function __xenRflEntBankClean(bank) {
  return __XenTs_rflBankAndMaterialSelection.sanitizeRflPrefixedInstrumentBank(
    bank,
    "entrophon:",
    "entrophonInstruments"
  );
}
/** @param {unknown} bank */
function __xenRflNodalBankClean(bank) {
  return __XenTs_rflBankAndMaterialSelection.sanitizeRflPrefixedInstrumentBank(
    bank,
    "nodal:",
    "nodalInstruments"
  );
}
/** @param {any} e */
function nge(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRflTrackPatch(e);
}
/** @param {any} e */
function AV(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeCarrierIntegralTimbre(e);
}
/** @param {any} e */
function rge(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRflSynthPatch(e);
}
/** @param {any} e */
function Nd(e, t = 64, n = -1 / 0, r = 1 / 0) {
  return __XenTs_rflBankAndMaterialSelection.normalizeFormantCurve(e, t, n, r);
}
/** @param {any} e @param {any} t */
function age(e, t) {
  return __XenTs_rflBankAndMaterialSelection.normalizeFormantWindowBand(e, t);
}
/** @param {any} e */
function oge(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeFormantWindowPlan(e);
}
function __xenPitchIdentity(/** @type {import('../ts/runtime/rflBankAndMaterialSelection').RflPitchIdentity | undefined} */ value) {
  if (
    !value ||
    value.version !== 1 ||
    !["main", "nested", "free", "unknown"].includes(value.reference)
  )
    return null;
  if (
    value.reference === "nested" &&
    (typeof value.tuningId !== "string" || !value.tuningId || value.tuningId.length > 160)
  )
    return null;
  return {
    version: 1,
    reference: value.reference,
    tuningId: value.reference === "nested" ? value.tuningId : null,
    pitchConstraint: ["continuous", "discrete"].includes(value.pitchConstraint)
      ? value.pitchConstraint
      : "unknown"
  };
}
function __xenRflPitchLabel(/** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig} */ config) {
  const identity = __xenPitchIdentity(config?.pitchIdentity);
  if (!identity || identity.reference === "unknown") return "Unknown";
  const label =
    identity.reference === "main"
      ? "Main Grid"
      : identity.reference === "nested"
        ? "Nested Tuning · " + identity.tuningId
        : "Free / Fretless";
  return (
    label +
    (identity.pitchConstraint === "continuous"
      ? " · Continuous"
      : identity.pitchConstraint === "discrete"
        ? " · Discrete"
        : "")
  );
}
/** @param {any} e @returns {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig} */
function tg(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRootFollowEntryConfig(e);
}
function BI(/** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig} */ e, /** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig} */ t) {
  return __XenTs_rflBankAndMaterialSelection.areRootFollowEntryConfigsEqual(e, t);
}
function YT() {
  return __XenTs_rflBankAndMaterialSelection.createEmptyRootFollowBank();
}
const HS = __XenTs_rflBankAndMaterialSelection.RFL_BANK_STORAGE_KEY;
Vy.rootFollowBankSync;
const z2 = YT();
/** @param {unknown} e */
function p3(e) {
  return __XenTs_rflBankAndMaterialSelection.filterStringArray(e);
}
/** @param {unknown} e */
function Gp(e) {
  return __XenTs_rflBankAndMaterialSelection.normalizeRootFollowBank(e);
}
/** @param {any} e */
function xV(e) {
  return __XenTs_rflBankAndMaterialSelection.mergeRootFollowBankWithDefaults(e);
} /* XMEM-MR03A opt-in Root IDB authority. Flag must be set by disposable test harness BEFORE module boot. */
const __XMEM_MR03_ROOT_PILOT =
  typeof window !== "undefined" && window.__XMEM_MR03_ENABLE_ROOT__ === true;
function Yp() {
  if (__XMEM_MR03_ROOT_PILOT) return Gp(window.__XenRFLDirect01.readSync());
  if (typeof window > "u") return z2;
  try {
    const e = window.localStorage.getItem(HS);
    return e ? Gp(JSON.parse(e)) : z2;
  } catch {
    return z2;
  }
}
/** Stores the Root Follow bank and tells the others. @param {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowBankState} e */
function UA(e) {
  if (__XMEM_MR03_ROOT_PILOT) {
    const owner = window.__XenRFLDirect01;
    if (owner.status().state !== "active")
      return Promise.reject(Error("Root Follow IDB not yet hydrated or blocked"));
    const t = Gp(e);
    return owner.commit(t).then((result) => {
      if (result?.skipped) throw Error("Root Follow commit skipped during hydration");
      ri("rootFollowBankSync", t);
      return true;
    });
  }
  if (!(typeof window > "u"))
    try {
      const t = Gp(e);
      (window.localStorage.setItem(HS, JSON.stringify(t)), ri("rootFollowBankSync", t));
    } catch {}
}

if (__XMEM_MR03_ROOT_PILOT)
  void window.__XenRFLDirect01
    .start(Gp, (bank, status) => {
      ri("rootFollowBankSync", bank);
      if (status.state === "blocked")
        window.dispatchEvent(
          new CustomEvent("xensonar:root-follow-storage-error", { detail: status.reason })
        );
    })
    .catch((error) => console.error("[XMEM-MR03A] Root hydration blocked", error));
/** @param {any} e */
function sge(e) {
  return __XenTs_rflBankAndMaterialSelection.remapRootFollowBankIds(e);
}
function lge(/** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowBankState} */ e, /** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowBankState} */ t) {
  return __XenTs_rflBankAndMaterialSelection.areRootFollowBanksEqual(e, t);
}
/** @param {string[]} e @param {string} t @param {string} n @param {import('../ts/live/metaMenu').OrderOperation} r */
function h3(e, t, n, r) {
  return ww({ ids: e, draggedId: t, targetId: n, operation: r });
} /* Legacy rescue: older saved Root Follow banks can still contain a synth-event recipe
   with Nodal IDs. There is no Nodal synth-event player in Root Follow. If its independent
   WAV snapshot still exists, play that WAV without changing the persisted old recipe.
   Do not apply this to ordinary synth loops or to an entry with missing audio. */
function __mlRflLegacyNodalFallback(entry, /** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig} */ config) {
  return __XenTs_rflBankAndMaterialSelection.resolveLegacyNodalRflFallback(
    entry,
    config,
    __xenRflNodalInstrument,
    __xenRflEntInstrument
  );
}
function cge(/** @type {Xen.Props<'updateNParams'> & { exportedLoopMaterials: import('../ts/live/materialLibrary').MaterialEntry[]; rootFollowLoopId: string; hotkeyCount: number }} */ {
  exportedLoopMaterials: e,
  rootFollowLoopId: t,
  updateNParams: n,
  hotkeyCount: r,
  getCurrentRootFollowAnchorHz: a,
  getDefaultRootFollowAnchorHz: o
}) {
  const [i, s] = P.useState(() => Yp()),
    [l, c] = P.useState(""),
    [d, p] = P.useState(""),
    [f, b] = P.useState(""),
    [g, y] = P.useState(""),
    [x, A] = P.useState("");
  const __xmemRflHydration = P.useRef(false);
  (P.useEffect(() => {
    s((Z) => {
      const te = e.filter((oe) => oe.rootFollowPreferred).map((oe) => oe.id),
        X = Array.from(new Set([...Z.memberIds, ...te])),
        Q = Z.orderedIds.filter((oe) => X.includes(oe)),
        ne = X.filter((oe) => !Q.includes(oe)),
        ee = [...Q, ...ne],
        ie = Object.fromEntries(Object.entries(Z.aliases).filter(([oe]) => X.includes(oe))),
        de = Object.fromEntries(X.map((oe) => [oe, Z.entryConfigs[oe] ?? Zf]));
      return X.length === Z.memberIds.length &&
        X.every((oe, ue) => oe === Z.memberIds[ue]) &&
        ee.length === Z.orderedIds.length &&
        ee.every((oe, ue) => oe === Z.orderedIds[ue]) &&
        Object.keys(ie).length === Object.keys(Z.aliases).length &&
        Object.entries(ie).every(([oe, ue]) => Z.aliases[oe] === ue) &&
        Object.keys(de).length === Object.keys(Z.entryConfigs).length &&
        Object.entries(de).every(([oe, ue]) => {
          const fe = Z.entryConfigs[oe];
          return fe ? BI(fe, ue) : !1;
        })
        ? Z
        : { ...Z, memberIds: X, orderedIds: ee, aliases: ie, entryConfigs: de };
    });
  }, [e]),
    P.useEffect(() => {
      if (__XMEM_MR03_ROOT_PILOT) {
        if (window.__XenRFLDirect01.status().state !== "active") {
          const safe = Yp();
          if (!lge(i, safe)) s(safe);
          return;
        }
        const current = Yp();
        if (!__xmemRflHydration.current) {
          __xmemRflHydration.current = true;
          if (!lge(i, current)) {
            s(current);
            return;
          }
        }
        void UA(i).catch((error) => {
          console.error("[XMEM-MR03A] Root save failed", error);
          s(Yp());
        });
        return;
      }
      UA(i);
    }, [i]),
    P.useEffect(() => {
      const off = Xd("rootFollowBankSync", (/** @type {import('../ts/runtime/rflBankAndMaterialSelection').RootFollowBankState | undefined} */ Z) => {
        const te = Z || Yp();
        s((X) => (lge(X, te) ? X : te));
      });
      if (__XMEM_MR03_ROOT_PILOT && window.__XenRFLDirect01.status().state === "active") {
        const now = Yp();
        s((X) => (lge(X, now) ? X : now));
      }
      return off;
    }, []),
    P.useEffect(
      () =>
        Xd("rootFollowBankMembership", (/** @type {{ entryId: string; enabled?: boolean; activate?: boolean; config?: Partial<import('../ts/runtime/rflBankAndMaterialSelection').RootFollowEntryConfig> | null } | undefined} */ te) => {
          const X = te?.entryId,
            Q = te?.enabled !== !1,
            ne = te?.config ?? null;
          X &&
            (s((ee) => {
              const ie = ee.memberIds.includes(X),
                de = ee.entryConfigs[X] ?? Zf,
                oe = ne ? tg({ ...de, ...ne }) : de,
                ue = Q
                  ? ie
                    ? ee.memberIds
                    : [...ee.memberIds, X]
                  : ee.memberIds.filter((le) => le !== X),
                fe = Q
                  ? ie
                    ? ee.orderedIds
                    : [...ee.orderedIds.filter((le) => le !== X), X]
                  : ee.orderedIds.filter((le) => le !== X),
                he = Q
                  ? ee.aliases
                  : Object.fromEntries(Object.entries(ee.aliases).filter(([le]) => le !== X)),
                re = Q
                  ? { ...ee.entryConfigs, [X]: oe }
                  : Object.fromEntries(Object.entries(ee.entryConfigs).filter(([le]) => le !== X));
              return ue.length === ee.memberIds.length &&
                ue.every((le, Ae) => le === ee.memberIds[Ae]) &&
                fe.length === ee.orderedIds.length &&
                fe.every((le, Ae) => le === ee.orderedIds[Ae]) &&
                Object.keys(he).length === Object.keys(ee.aliases).length &&
                Object.entries(he).every(([le, Ae]) => ee.aliases[le] === Ae) &&
                Object.keys(re).length === Object.keys(ee.entryConfigs).length &&
                Object.entries(re).every(([le, Ae]) => {
                  const ce = ee.entryConfigs[le];
                  return ce ? BI(ce, Ae) : !1;
                })
                ? ee
                : { ...ee, memberIds: ue, orderedIds: fe, aliases: he, entryConfigs: re };
            }),
            Q && te?.activate && n({ rootFollowLoopId: X, rootFollowLoopActive: !0 }),
            c(
              Q
                ? ne?.sourceKind === "synth"
                  ? "Synth loop prepared for Root Follow."
                  : te?.activate
                    ? "Loop loaded as Root Follow."
                    : "Loop assigned to Root Follow."
                : "Loop removed from Root Follow."
            ));
        }),
      [n]
    ));
  const M = P.useMemo(() => new Map(e.map((Z) => [Z.id, Z])), [e]),
    v = P.useMemo(() => {
      if (i.memberIds.length === 0) return [];
      const Z = i.orderedIds.length
        ? i.orderedIds.filter((X) => i.memberIds.includes(X))
        : i.memberIds;
      return [...Z, ...i.memberIds.filter((X) => !Z.includes(X))]
        .map((X) => M.get(X))
        .filter((X) => !!X)
        .map((X) => {
          const Q = i.aliases[X.id]?.trim();
          return Q ? { ...X, name: Q } : X;
        });
    }, [i.aliases, i.memberIds, i.orderedIds, M]),
    w = P.useMemo(() => v.slice(0, r), [v, r]);
  P.useEffect(() => {
    __xenStarterNativeWaiting.rootFollow ||
      !v.length ||
      v.some((te) => te.id === t) ||
      n({ rootFollowLoopId: v[0]?.id ?? "" });
  }, [v, t, n]);
  const R = P.useMemo(() => v.find((Z) => Z.id === t) ?? null, [v, t]),
    k = P.useMemo(
      () => (R ? __mlRflLegacyNodalFallback(R, i.entryConfigs[R.id] ?? Zf) : null),
      [i.entryConfigs, R]
    ),
    I = P.useMemo(() => v.find((Z) => Z.id === d) ?? null, [v, d]),
    E = P.useMemo(() => v.findIndex((Z) => Z.id === d), [v, d]),
    F = () => {
      __xenStarterNativeCancel("rootFollow");
      (p(""), b(""), y(""), A(""));
    },
    L = (/** @type {string} */ Z) => {
      if (__xenStarterNativePending()) {
        __xenStarterNativeRun(
          "rootFollow",
          (entries) => {
            const row =
              entries.find((entry) => entry.id === Z) ??
              entries.find((entry) => entry.id === t) ??
              entries[0];
            if (row) {
              p(row.id);
              b(row.name);
            } else c("No Root Follow Loop entries yet.");
          },
          c,
          "rootFollow",
          false
        );
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      const te = v.find((X) => X.id === Z) ?? v.find((X) => X.id === t) ?? v[0] ?? null;
      if (!te) {
        c("No Root Follow Loop entries yet.");
        return;
      }
      (p(te.id), b(te.name));
    },
    B = (/** @type {string} */ Z) => {
      if (__xenStarterNativePending(Z)) {
        __xenStarterNativeRun(
          "rootFollow",
          (entries) => {
            const row = entries.find((entry) => entry.id === Z);
            if (row) {
              n({ rootFollowLoopId: row.id, rootFollowLoopActive: true });
              p(row.id);
              b(row.name);
              c(`Root Follow Loop loaded: ${row.name}`);
            }
          },
          c,
          Z
        );
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      const te = v.find((X) => X.id === Z);
      te &&
        (n({ rootFollowLoopId: te.id, rootFollowLoopActive: !0 }),
        p(te.id),
        b(te.name),
        c(`Root Follow Loop loaded: ${te.name}`));
    },
    O = () => {
      if (!I) return;
      const Z = f.trim(),
        X = M.get(I.id)?.name ?? I.name;
      s((ne) => {
        const ee = { ...ne.aliases };
        return (!Z || Z === X ? delete ee[I.id] : (ee[I.id] = Z), { ...ne, aliases: ee });
      });
      const Q = Z || X;
      (b(Q), c(`Root Follow Loop renamed: ${Q}`));
    },
    T = (/** @type {number} */ Z) => {
      if (!v.length) return;
      const te =
          E >= 0
            ? E
            : Math.max(
                0,
                v.findIndex((ne) => ne.id === t)
              ),
        X = Math.max(0, Math.min(v.length - 1, te + Z)),
        Q = v[X];
      Q &&
        (n({ rootFollowLoopId: Q.id, rootFollowLoopActive: !0 }),
        p(Q.id),
        b(Q.name),
        c(`Root Follow Loop loaded: ${Q.name}`));
    },
    _ = (/** @type {number} */ Z) => {
      if (!I) return;
      const te = E + Z;
      te < 0 ||
        te >= v.length ||
        (s((X) => ({
          ...X,
          orderedIds: h3(
            v.map((Q) => Q.id),
            I.id,
            v[te]?.id ?? I.id,
            "swap"
          )
        })),
        c(`Root Follow order changed: ${I.name}`));
    },
    G = async (/** @type {string} */ Z) => {
      try {
        if (
          !(await __xenDeleteLibraryEntry(
            { kind: "rootFollow", id: Z, name: /** @type {string} */ (v.find((x) => x.id === Z)?.name) },
            async () => {
              await QA(Z, { rootFollowPreferred: !1 });
              return true;
            }
          ))
        )
          return;
        const te = v.filter((Q) => Q.id !== Z);
        s((Q) => ({
          ...Q,
          memberIds: Q.memberIds.filter((ne) => ne !== Z),
          orderedIds: Q.orderedIds.filter((ne) => ne !== Z),
          aliases: Object.fromEntries(Object.entries(Q.aliases).filter(([ne]) => ne !== Z)),
          entryConfigs: Object.fromEntries(
            Object.entries(Q.entryConfigs).filter(([ne]) => ne !== Z)
          )
        }));
        const X = te[Math.max(0, E - 1)] ?? te[0] ?? null;
        (t === Z && n({ rootFollowLoopId: X?.id ?? "", rootFollowLoopActive: !!X }),
          X ? (p(X.id), b(X.name)) : F(),
          c(`Root Follow Loop removed: ${I?.name ?? Z}`));
      } catch (error) {
        c(error.message);
      }
    },
    j = (/** @type {Xen.DragInput} */ Z, /** @type {string} */ te) => {
      ((Z.dataTransfer.effectAllowed = "move"),
        Z.dataTransfer.setData("text/plain", te),
        Q0(Z.dataTransfer),
        y(te),
        A(te));
    },
    N = (/** @type {Xen.FieldInput} */ Z, /** @type {string} */ te, /** @type {import('../ts/live/metaMenu').OrderOperation} */ X = "swap") => {
      Z.preventDefault();
      const Q = Hy(X, te);
      x !== Q && A(Q);
    },
    W = (/** @type {Xen.DragInput} */ Z, /** @type {string} */ te, /** @type {import('../ts/live/metaMenu').OrderOperation} */ X = "swap", /** @type {string[] | undefined} */ Q, /** @type {string | undefined} */ ne) => {
      Z.preventDefault();
      const ee = ne || Z.dataTransfer.getData("text/plain") || g;
      if ((y(""), A(""), !ee || ee === te || !Q?.length)) return;
      const ie = new Set(v.map((fe) => fe.id)),
        de = /** @type {string[]} */ (Q).filter((fe, he, re) => fe && re.indexOf(fe) === he && ie.has(fe));
      if (de.indexOf(te) < 0 || !de.includes(ee)) return;
      s((fe) => ({
        ...fe,
        orderedIds: (() => {
          const he = de,
            re = h3(he, ee, te, X);
          return nT(he, re) ? fe.orderedIds : re;
        })()
      }));
      const ue = v.find((fe) => fe.id === ee);
      ue && c(`Root Follow order changed: ${ue.name}`);
    },
    V = () => {
      (y(""), A(""));
    },
    U = () => Math.max(1, o()),
    H = (/** @type {string} */ Z) => {
      const te = M.get(Z);
      if (!Z || !te) return;
      let X = !1;
      s((ee) =>
        ee.memberIds.includes(Z)
          ? ee
          : ((X = !0),
            {
              ...ee,
              memberIds: [...ee.memberIds, Z],
              orderedIds: [...ee.orderedIds.filter((ie) => ie !== Z), Z],
              entryConfigs: { ...ee.entryConfigs, [Z]: ee.entryConfigs[Z] ?? Zf }
            })
      );
      const Q = te.name ?? Z,
        ne = U();
      (n({ rootFollowLoopId: Z, rootFollowLoopActive: !0 }),
        QA(Z, {
          rootFollowPreferred: !0,
          rootHz: Number.isFinite(te.rootHz ?? NaN) ? (te.rootHz ?? null) : ne
        }).catch((ee) => hr("root-follow", "mark-root-follow-preferred", ee, { entryId: Z })),
        c(X ? `Loop sent to Root Follow: ${Q}` : `Loop already in Root Follow: ${Q}`));
    },
    q = (/** @type {string} */ Z, /** @type {number | null} */ te) => {
      if (!(M.get(Z) ?? v.find((ne) => ne.id === Z) ?? null)) return;
      const Q = Tw(te);
      QA(Z, { rootHz: Q })
        .then((ne) => {
          c(
            Q === null
              ? `Tonal Anchor flexible: ${ne.name}`
              : `Tonal Anchor set: ${ne.name} · ${Q.toFixed(1)} Hz`
          );
        })
        .catch((ne) => {
          (hr("root-follow", "set-root-follow-loop-anchor", ne, { entryId: Z, rootHz: Q }),
            c("Tonal anchor could not be changed."));
        });
    };
  return {
    rootFollowLoopEntries: v,
    recentRootFollowHotkeyEntries: w,
    selectedRootFollowLoop: R,
    selectedRootFollowLoopConfig: k,
    rootFollowLoopUiStatus: l,
    managedRootFollowLoopMaterial: I,
    managedRootFollowLoopIndex: E,
    rootFollowLoopRenameDraft: f,
    rootFollowLoopDragId: g,
    rootFollowLoopDropId: x,
    setRootFollowLoopRenameDraft: b,
    openRootFollowLoopManager: L,
    closeRootFollowLoopManager: F,
    activateManagedRootFollowLoop: B,
    saveRootFollowLoopRename: O,
    browseManagedRootFollowLoop: T,
    shiftRootFollowLoopOrder: _,
    deleteManagedRootFollowLoop: G,
    handleRootFollowLoopDragStart: j,
    handleRootFollowLoopDragOver: N,
    handleRootFollowLoopDrop: W,
    handleRootFollowLoopDragEnd: V,
    addToRootFollowLoopBank: H,
    uploadRootFollowLoopFile: async (/** @type {File} */ Z, /** @type {number} */ te) => {
      try {
        c("Root Follow Loop upload is reading audio file …");
        const X = U(),
          Q = await SV({ file: Z, bars: te, target: "root-follow", rootHz: X });
        (s((ne) => ({
          ...ne,
          memberIds: ne.memberIds.includes(Q.id) ? ne.memberIds : [...ne.memberIds, Q.id],
          orderedIds: [...ne.orderedIds.filter((ee) => ee !== Q.id), Q.id],
          entryConfigs: { ...ne.entryConfigs, [Q.id]: ne.entryConfigs[Q.id] ?? Zf }
        })),
          n({ rootFollowLoopId: Q.id, rootFollowLoopActive: !0 }),
          p(Q.id),
          b(Q.name),
          c(`Root Follow Loop uploaded: ${Q.name} · ${Q.bars} bars.`));
      } catch (X) {
        (console.error("[xensonar][root-follow-upload]", X),
          c(X instanceof Error ? X.message : "Root Follow loop upload failed."));
      }
    },
    setRootFollowLoopAnchor: q,
    stampCurrentRootFollowLoopAnchor: (/** @type {string} */ Z) => {
      const te = Math.max(1, a());
      q(Z, te);
    },
    isEntryInRootFollowLoopBank: (/** @type {string} */ Z) => i.memberIds.includes(Z)
  };
}
function uge(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ e) {
  return {
    rootFollowLoopActive: e.nParamsUI.rootFollowLoopActive,
    rootFollowLoopId: e.nParamsUI.rootFollowLoopId,
    rootFollowLoopTimeMode: e.nParamsUI.rootFollowLoopTimeMode,
    rootFollowLoopVolume: e.nParamsUI.rootFollowLoopVolume,
    rootFollowLoopGranulationMode: e.nParamsUI.rootFollowLoopGranulationMode,
    rootFollowGranularSettings: e.nParamsUI.rootFollowGranularSettings,
    rootFollowImpulsRasterEvery: e.nParamsUI.rootFollowImpulsRasterEvery,
    rootFollowImpulsRasterCycleDiv: e.nParamsUI.rootFollowImpulsRasterCycleDiv,
    rootFollowImpulsRasterClockMode: e.nParamsUI.rootFollowImpulsRasterClockMode,
    rootFollowImpulsRasterPattern: e.nParamsUI.rootFollowImpulsRasterPattern,
    rootFollowImpulsRasterMuted: e.nParamsUI.rootFollowImpulsRasterMuted,
    resonanceHotkeyMode: e.nParamsUI.resonanceHotkeyMode,
    rootFollowLoopEntries: e.controller.rootFollowLoopEntries,
    recentRootFollowHotkeyEntries: e.controller.recentRootFollowHotkeyEntries,
    rootFollowLoopUiStatus: e.controller.rootFollowLoopUiStatus,
    rootFollowPreviewActive: e.controller.rootFollowPreviewActive,
    managedRootFollowLoopMaterial: e.controller.managedRootFollowLoopMaterial,
    managedRootFollowLoopIndex: e.controller.managedRootFollowLoopIndex,
    rootFollowLoopRenameDraft: e.controller.rootFollowLoopRenameDraft,
    rootFollowLoopDragId: e.controller.rootFollowLoopDragId,
    rootFollowLoopDropId: e.controller.rootFollowLoopDropId,
    selectedRootFollowLoop: e.controller.selectedRootFollowLoop,
    onRootFollowLoopActiveChange: (t) => e.updateNParams({ rootFollowLoopActive: t }),
    onOpenRootFollowLoopManager: e.controller.openRootFollowLoopManager,
    onRootFollowLoopIdChange: (t) => e.updateNParams({ rootFollowLoopId: t }),
    onRootFollowLoopTimeModeChange: (t) => e.updateNParams({ rootFollowLoopTimeMode: t }),
    onRootFollowLoopVolumeChange: (t) => e.updateNParams({ rootFollowLoopVolume: t }),
    onRootFollowLoopGranulationModeChange: (t) =>
      e.updateNParams({ rootFollowLoopGranulationMode: t }),
    onRootFollowGranularSettingsChange: (t) => e.updateNParams({ rootFollowGranularSettings: t }),
    onRootFollowImpulsRasterEveryChange: (t) => e.updateNParams({ rootFollowImpulsRasterEvery: t }),
    onRootFollowImpulsRasterCycleDivChange: (t) =>
      e.updateNParams({ rootFollowImpulsRasterCycleDiv: t }),
    onRootFollowImpulsRasterClockModeChange: (t) =>
      e.updateNParams({ rootFollowImpulsRasterClockMode: t }),
    onRootFollowImpulsRasterPatternChange: (t) =>
      e.updateNParams({ rootFollowImpulsRasterPattern: t }),
    onRootFollowPreviewToggle: e.controller.toggleRootFollowPreview,
    onRootFollowPreviewStop: e.controller.stopRootFollowPreview,
    onRootFollowAuditionPitchHz: e.controller.setRootFollowAuditionPitchHz,
    onResonanceHotkeyModeChange: (t) => e.updateNParams({ resonanceHotkeyMode: t }),
    onCloseRootFollowLoopManager: e.controller.closeRootFollowLoopManager,
    onActivateManagedRootFollowLoop: e.controller.activateManagedRootFollowLoop,
    onBrowseManagedRootFollowLoop: e.controller.browseManagedRootFollowLoop,
    onRootFollowLoopRenameDraftChange: e.controller.setRootFollowLoopRenameDraft,
    onSaveRootFollowLoopRename: e.controller.saveRootFollowLoopRename,
    onShiftRootFollowLoopOrder: e.controller.shiftRootFollowLoopOrder,
    onDeleteManagedRootFollowLoop: e.controller.deleteManagedRootFollowLoop,
    onRootFollowLoopDragStart: e.controller.handleRootFollowLoopDragStart,
    onRootFollowLoopDragOver: e.controller.handleRootFollowLoopDragOver,
    onRootFollowLoopDrop: e.controller.handleRootFollowLoopDrop,
    onRootFollowLoopDragEnd: e.controller.handleRootFollowLoopDragEnd,
    onSendManagedMaterialLoopToRootFollow: e.controller.sendManagedMaterialLoopToRootFollow,
    onSetRootFollowLoopAnchor: e.controller.setRootFollowLoopAnchor,
    onStampCurrentRootFollowLoopAnchor: e.controller.stampCurrentRootFollowLoopAnchor
  };
}
function dge(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  nParamsUI: e,
  controller: t,
  myzelGroups: n,
  updateNParams: r,
  hotkeyLabels: a,
  referenceBpm: o,
  formatMaterialLoopBars: i,
  getEffectiveMaterialLoopBars: s
}) {
  return P.useMemo(() => {
    const l = t.effectiveLoopMyzelGroup
        ? (n.find((p) => p.id === t.effectiveLoopMyzelGroup)?.label ?? t.effectiveLoopMyzelGroup)
        : "—",
      c =
        t.selectedLoopMaterial?.routeSummary ??
        t.selectedLoopHandoffProfile?.routeSummary ??
        "No explicit handoff summary is available yet.",
      d = t.selectedLoopMaterial?.stabilizeBy ?? t.selectedLoopHandoffProfile?.stabilizeBy ?? "";
    return {
      materialLoopActive: e.materialLoopActive,
      materialLoopId: e.materialLoopId,
      materialLoopSyncToBeat: e.materialLoopSyncToBeat,
      materialLoopTimeMode: e.materialLoopTimeMode,
      materialLoopVolume: e.materialLoopVolume,
      ...uge({ nParamsUI: e, controller: t, updateNParams: r }),
      quantizeBpm: e.quantizeBpm,
      exportedLoopMaterials: t.exportedLoopMaterials,
      recentLoopHotkeyEntries: t.recentLoopHotkeyEntries,
      materialLoopUiStatus: t.materialLoopUiStatus,
      managedLoopMaterial: t.managedLoopMaterial,
      managedLoopIndex: t.managedLoopIndex,
      managedLoopInRootFollowBank: t.managedLoopInRootFollowBank,
      materialLoopRenameDraft: t.materialLoopRenameDraft,
      materialLoopDragId: t.materialLoopDragId,
      materialLoopDropId: t.materialLoopDropId,
      selectedLoopMaterial: t.selectedLoopMaterial,
      effectiveLoopMyzelGroupLabel: l,
      selectedLoopRouteSummary: c,
      selectedLoopStabilizeBy: d,
      hotkeyLabels: a,
      referenceBpm: o,
      onMaterialLoopActiveChange: (p) => r({ materialLoopActive: p }),
      onOpenMaterialLoopManager: t.openMaterialLoopManager,
      onMaterialLoopIdChange: (p) => r({ materialLoopId: p }),
      onMaterialLoopSyncToBeatChange: (p) => r({ materialLoopSyncToBeat: p }),
      onMaterialLoopTimeModeChange: (p) => r({ materialLoopTimeMode: p }),
      onMaterialLoopVolumeChange: (p) => r({ materialLoopVolume: p }),
      onSelectMaterialLoopDirect: t.selectMaterialLoopDirect,
      onUploadMaterialLoopFile: t.uploadMaterialLoopFile,
      onUploadRootFollowLoopFile: t.uploadRootFollowLoopFile,
      onAudioUploadAndCutFile: (p, f = $0.MATERIAL_TRACK_MANAGER) => {
        const b = wG(p, f);
        (fG(),
          t.closeMaterialLoopManager(),
          t.closeRootFollowLoopManager(),
          window.requestAnimationFrame(() => {
            RG(b);
          }));
      },
      onCloseMaterialLoopManager: t.closeMaterialLoopManager,
      onActivateManagedMaterialLoop: t.activateManagedMaterialLoop,
      onBrowseManagedMaterialLoop: t.browseManagedMaterialLoop,
      onMaterialLoopRenameDraftChange: t.setMaterialLoopRenameDraft,
      onSaveMaterialLoopRename: t.saveMaterialLoopRename,
      onShiftMaterialLoopOrder: t.shiftMaterialLoopOrder,
      onDeleteManagedMaterialLoop: t.deleteMaterialLoopDirect,
      onMaterialLoopDragStart: t.handleMaterialLoopDragStart,
      onMaterialLoopDragOver: t.handleMaterialLoopDragOver,
      onMaterialLoopDrop: t.handleMaterialLoopDrop,
      onMaterialLoopDragEnd: t.handleMaterialLoopDragEnd,
      formatMaterialLoopBars: i,
      getEffectiveMaterialLoopBars: s
    };
  }, [t, i, s, a, n, e, o, r]);
}
