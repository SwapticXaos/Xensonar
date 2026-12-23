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
function Vw(e, t) {
  return typeof window > "u" || typeof window.dispatchEvent != "function"
    ? !1
    : (window.dispatchEvent(new CustomEvent(FI[e], { detail: t })), !0);
}
function l3(e, t) {
  if (typeof window > "u") return () => {};
  const n = (r) => {
    const a = r;
    t(a.detail, a);
  };
  return (window.addEventListener(FI[e], n), () => window.removeEventListener(FI[e], n));
}
const qT =
  "xensonar-material-v1"; /* FMB01: audio-material span only. Never change the globally integral Da() pattern counter. */
/* LONG-BARS-01: ONE ceiling for the bar count of drum patterns, Melodic Loops and loop metadata (was 16 in many separate places) */
const __xenMaxPatternBars = 64;
function __xenAudioMaterialBars(value, max = __xenMaxPatternBars) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(max, Math.max(1 / 64, n)) : 1;
}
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
  QT = { dbName: o0e, storeName: i0e, openErrorMessage: "Failed to open IndexedDB" };
let Ei = { entries: [] };
const TI = new Set();
let d3 = !1;
const Ww = new Set();
function l0e() {
  TI.forEach((e) => e());
}
function __materialBankReferenceIds() {
  try {
    const bank = JSON.parse(localStorage.getItem(HS) ?? "null");
    return new Set(
      Array.isArray(bank?.memberIds) ? bank.memberIds.filter((id) => typeof id === "string") : []
    );
  } catch {
    return new Set();
  }
}
const __xenArchiveMaterialPins = new Set();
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
const __materialWriteQueues = new Map(),
  __materialWriteVersions = new Map();
let __xenMaterialImportBusy = false;
function __materialNextWrite(id) {
  const version = (__materialWriteVersions.get(id) ?? 0) + 1;
  __materialWriteVersions.set(id, version);
  return version;
}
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
async function KT(e) {
  const record = { ...e, blobUrl: undefined, bpm: e.bpm, blob: e.blob, createdAt: e.createdAt };
  await __materialQueueWrite(e.id, () => bg(QT, record, "Failed to persist material"));
}
function __materialPersistenceError(error, stage, entry) {
  const failure =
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
function __materialAudioBlob(entry, stage = "audio-decode") {
  if (entry?.blob && typeof entry.blob.arrayBuffer === "function" && entry.blob.size > 0)
    return entry.blob;
  const error = new Error(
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
      URL.revokeObjectURL(entry.blobUrl);
    } catch {}
    throw __materialPersistenceError(error, stage, entry);
  }
}
async function d0e(e) {
  await __materialQueueWrite(e, () => OS(QT, e, "Failed to delete material"));
}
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
    (store) => {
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
function $T(e, t) {
  const n = Yd(e, t);
  return bu(n);
}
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
async function dV(e) {
  if (__xenMaterialImportBusy) throw new Error("Material import in progress");
  uh();
  const t = e.filter((o, i, s) => o && s.indexOf(o) === i),
    n = t.map((o) => Ei.entries.find((i) => i.id === o) ?? null).filter((o) => !!o);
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
function mV(e) {
  return (uh(), TI.add(e), () => TI.delete(e));
}
/* xen-lazy:canonical */
function p0e(e) {
  return (
    e === "wave-material" ||
    e === "microtonal-logic" ||
    e === "legacy-forge" ||
    e === "external" ||
    e === "forge-workshop"
  );
}
function h0e(e) {
  if (e) {
    if (p0e(e.workspaceOrigin)) return e.workspaceOrigin;
    if (e.renderMode?.includes("microtonal-logic")) return "microtonal-logic";
    if (e.renderMode?.includes("wave-material")) return "wave-material";
    if (e.renderMode?.includes("legacy")) return "legacy-forge";
  }
}
function f0e(e) {
  return e ? Nx({ role: e.role, workspaceOrigin: h0e(e) }) : null;
}
function g0e(e, t, n) {
  return e?.preferredMyzelGroup && n.some((r) => r.id === e.preferredMyzelGroup)
    ? e.preferredMyzelGroup
    : (t?.preferredMyzelGroup ?? null);
}
function b0e(e, t) {
  return t ? e.findIndex((n) => n.id === t) : -1;
}
function y0e(e) {
  return e.requestedId ?? e.activeId ?? e.entries[0]?.id ?? "";
}
function S0e(e, t) {
  return e[Math.min(Math.max(t, 0), Math.max(0, e.length - 1))] ?? e[t - 1] ?? null;
}
function pV(e) {
  const { entries: t, currentId: n, browseArmed: r, key: a, directCount: o } = e,
    i = t.findIndex((l) => l.id === n),
    s = t.length - 1;
  return s < o
    ? -1
    : !r || i < 0 || i < o
      ? Math.min(a === "ö" ? o : o + 1, s)
      : a === "ö"
        ? Math.max(0, i - 1)
        : Math.min(s, i + 1);
}
function hV(e) {
  return e.role !== "loop" || !e.rootFollowPreferred
    ? !1
    : e.workspaceOrigin === "spectral-forge-cut-root-follow" ||
        e.renderMode === "raw-root-follow-loop-selection" ||
        e.renderMode === "direct-root-follow-loop-upload";
}
function eg(e) {
  return e.role === "loop" && !hV(e);
}
function v0e(e) {
  const { materialLoopId: t, manageId: n, hotkeyCount: r, validGroups: a } = e,
    [o, i] = P.useState(() => bs());
  P.useEffect(() => {
    const y = mV(() => i(bs()));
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
function A0e(e) {
  return e === "hotkey" ? "Hotkey" : e === "browser" ? "Materialspur-Browser" : "Material Track";
}
function x0e(e, t, n) {
  return `${A0e(n)}: ${e} · ${t} bars active.`;
}
function M0e(e) {
  return e ? "Material Track activated by hotkey." : "Materialspur per Hotkey deaktiviert.";
}
function fV(e, t, n) {
  return `Verwalten: ${e} · position ${t + 1} of ${n}.`;
}
function w0e(e) {
  return `Material Track deleted: ${e}`;
}
function R0e(e) {
  return `Materialspur umbenannt: ${e}`;
}
function gV(e, t, n) {
  return `Playlist verschoben: ${e} · position ${t} of ${n}.`;
}
function C0e(e) {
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
function k0e(e) {
  const { currentActive: t, updateNParams: n, setStatus: r, setBrowseArmed: a } = e;
  a(!1);
  const o = !t;
  return (n({ materialLoopActive: o }), r(M0e(o)), o);
}
function P0e(e) {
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
function bV(e, t) {
  if (!t) return null;
  const n = e.find((a) => a.id === t) ?? null;
  if (!n) return null;
  const r = e.findIndex((a) => a.id === n.id);
  return r >= 0 ? { entry: n, index: r } : null;
}
function I0e(e) {
  const { entries: t, managedIndex: n, activeId: r, direction: a } = e;
  if (t.length === 0) return null;
  const o = n >= 0 ? n : t.findIndex((c) => c.id === r),
    i = o >= 0 ? o : 0,
    s = Math.min(t.length - 1, Math.max(0, i + a)),
    l = t[s];
  return l ? { entry: l, index: s } : null;
}
function yV(e) {
  (e.setManageId(""), e.setRenameDraft(""), e.setDragId(""), e.setDropId(""));
} /* MM-01: a session-owned Loop-Rec take may be the live material ID,
   but the legacy Material Track bank lists GLOBAL entries only.
   Never silently leave the menu closed when its requested ID is outside the bank.
   Keep bank ownership unchanged; Session-Take editing is a separate feature. */
function E0e(e) {
  const t = y0e({ entries: e.entries, requestedId: e.requestedId, activeId: e.activeId }),
    n =
      bV(e.entries, t ?? "") ??
      bV(e.entries, e.activeId ?? "") ??
      (e.entries.length ? { entry: e.entries[0], index: 0 } : null);
  return n ? (e.setters.setManageId(n.entry.id), e.setters.setRenameDraft(n.entry.name), !0) : !1;
}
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
async function T0e(e) {
  if (!e.managedLoopMaterial) return null;
  const t = e.renameDraft.trim() || e.managedLoopMaterial.name,
    n = await QA(e.managedLoopMaterial.id, { name: t });
  return (e.setters.setRenameDraft(n.name), e.setters.setStatus(R0e(n.name)), n);
}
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
async function D0e(e) {
  if (
    bs().entries.some((f) => f.id === e.entryId && f.sessionTake) ||
    (e.visibleOrderIds?.length &&
      bs().entries.some((f) => f.id === e.visibleOrderIds[e.targetIndex] && f.sessionTake))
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
function O0e(e) {
  ((e.event.dataTransfer.effectAllowed = "move"),
    e.event.dataTransfer.setData("text/plain", e.entryId),
    Q0(e.event.dataTransfer),
    e.setDragId(e.entryId),
    e.setDropId(e.entryId));
}
function _0e(e) {
  e.event.preventDefault();
  const t = Hy(e.operation, e.entryId);
  e.dropId !== t && e.setDropId(t);
}
async function z0e(e) {
  e.event.preventDefault();
  const t = e.sessionDraggedId || e.event.dataTransfer.getData("text/plain") || e.dragId;
  if ((e.setDragId(""), e.setDropId(""), !t || t === e.targetId || !e.visibleOrderIds?.length))
    return !1;
  const n = e.visibleOrderIds.filter((a, o, i) => a && i.indexOf(a) === o);
  if (!n.includes(t)) return !1;
  const r = n.findIndex((a) => a === e.targetId);
  return r < 0 ? !1 : (await e.onMoveToIndex(t, r, e.operation, n), !0);
}
function j0e(e) {
  (e.setDragId(""), e.setDropId(""));
}
function G0e(e) {
  return (t) => {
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
function H0e(e) {
  return (t) => {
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
function m3(e) {
  return e?.name ?? "";
}
function V0e(e) {
  const {
    followForgeHandoff: t,
    materialLoopActive: n,
    effectiveLoopMyzelGroup: r,
    currentGroup: a
  } = e;
  return !t || !n || !r || a === r ? null : r;
}
function W0e(e) {
  return e.replace(/\.[^.]+$/, "").trim() || "Loop Upload";
}
function q0e(e) {
  return __xenAudioMaterialBars(e, 64);
}
function Q0e(e) {
  return Math.max(1, Math.min(16, Math.round(e) || 1));
}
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
function __xenStarterNativeCancel(scope) {
  if (typeof __XenQuick !== "undefined") __XenQuick.cancelActivation?.();
  __xenStarterNativeEpoch[scope]++;
  __xenStarterNativeWaiting[scope] = false;
}
function __xenStarterNativePending(value = "material") {
  if (typeof __XenStarterMaterial === "undefined") return false;
  const ready = __XenStarterMaterial.snapshot().phase === "ready";
  if (__XenStarterMaterial.requested(value)) {
    const id = typeof value === "string" ? value : value.id;
    return (
      !ready ||
      !bs().entries.some((entry) => entry.id === id && entry.blob?.size > 44) ||
      !__xenStarterIsDirectSynth(id)
    );
  }
  return !ready && ["material", "rootFollow"].includes(value) && __XenStarterMaterial.pending();
}
function __xenStarterNativeWatch(scope, values) {
  const previous = P.useRef(values);
  P.useEffect(() => {
    if (values.some((value, index) => value !== previous.current[index]))
      __xenStarterNativeCancel(scope);
    previous.current = values;
  }, values);
  P.useEffect(() => () => __xenStarterNativeCancel(scope), []);
}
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
    .map((id) => rows.find((entry) => entry.id === id))
    .filter(Boolean)
    .map((entry) =>
      bank.aliases[entry.id]?.trim() ? { ...entry, name: bank.aliases[entry.id].trim() } : entry
    );
}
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
    } catch (error) {
      if (epoch === __xenStarterNativeEpoch[scope]) {
        __xenStarterNativeWaiting[scope] = false;
        status?.(String(error?.message ?? error));
      }
    }
  })();
  return true;
}
function K0e(e) {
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
    T = (Q, ne = "ui") => {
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
              f(selected.id);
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
    j = (Q) => {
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
    N = (Q) => {
      if (__xenStarterNativePending(Q)) {
        __xenStarterNativeRun(
          "material",
          (entries) =>
            F0e({
              entries,
              entryId: Q,
              setters: { setManageId: f, setRenameDraft: g, setStatus: d },
              onSelect: (ne) => T(ne, "browser")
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
        onSelect: (ne) => T(ne, "browser")
      });
    },
    W = async () => {
      await T0e({
        managedLoopMaterial: F,
        renameDraft: b,
        setters: { setRenameDraft: g, setStatus: d }
      });
    },
    V = (Q) => {
      L0e({
        entries: k,
        managedIndex: L,
        activeId: r(),
        direction: Q,
        setters: { setManageId: f, setRenameDraft: g, setStatus: d },
        onSelect: (ne) => T(ne, "browser")
      });
    },
    U = async (Q) => {
      await B0e({
        managedLoopMaterial: F,
        direction: Q,
        setters: { setManageId: f, setRenameDraft: g, setStatus: d },
        onSelect: (ne) => T(ne, "browser")
      });
    },
    H = async (Q, ne, ee = "insert-before", ie) => {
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
    q = async (Q) => {
      await N0e({
        entries: k,
        entryId: Q,
        setters: { setManageId: f, setRenameDraft: g, setDragId: x, setDropId: M, setStatus: d },
        onSelect: (ne) => T(ne, "browser")
      });
    },
    K = (Q, ne) => {
      O0e({ event: Q, entryId: ne, setDragId: x, setDropId: M });
    },
    Y = (Q, ne, ee = "swap") => {
      _0e({ event: Q, entryId: ne, operation: ee, dropId: A, setDropId: M });
    },
    J = async (Q, ne, ee = "swap", ie, de) => {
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
    te = async (Q, ne) => {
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
    X = (Q) => {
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
const $0e = ["synth-live", "synth-frozen-sample", "material-import", "sample-block"];
function X0e(e) {
  return typeof e == "string" && $0e.includes(e) ? e : null;
}
function XT(e) {
  const t = X0e(e.renderSourceKind);
  return (
    t ||
    (e.noteClass === "material-base" || e.noteClass === "material-fragment"
      ? "material-import"
      : typeof e.presetId == "string" && e.presetId.startsWith("sample:")
        ? "sample-block"
        : "synth-live")
  );
}
function vV(e) {
  return e === "material-import" || e === "sample-block" || e === "synth-frozen-sample";
}
const Y0e = 3,
  Zf = {
    sourceKind: "material",
    renderMode: "flowing",
    anchorGridStep: null,
    synthPattern: null,
    synthPatch: null,
    formantWindowPlan: null
  };
function Wt(e, t, n = -1 / 0, r = 1 / 0) {
  return Number.isFinite(e ?? NaN) ? Math.max(n, Math.min(r, Number(e))) : t;
}
function J0e(e) {
  return Array.isArray(e) ? e.filter((t) => typeof t == "string") : [];
}
function Z0e(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  return typeof t.id != "string"
    ? null
    : {
        id: t.id,
        label: typeof t.label == "string" ? t.label : t.id,
        color: typeof t.color == "string" ? t.color : "#c084fc",
        instrumentRole:
          t.instrumentRole === "bass" ||
          t.instrumentRole === "companion" ||
          t.instrumentRole === "aux" ||
          t.instrumentRole === "texture"
            ? t.instrumentRole
            : "aux",
        instrumentPreset: typeof t.instrumentPreset == "string" ? t.instrumentPreset : null,
        patternPresetId: typeof t.patternPresetId == "string" ? t.patternPresetId : null,
        enabled: t.enabled !== !1,
        volume: Wt(t.volume, 0.8, 0, 1),
        pan: Wt(t.pan, 0, -1, 1)
      };
}
function ege(e, t = null) {
  if (!e || typeof e != "object") return null;
  const n = e;
  if (typeof n.id != "string" || typeof n.trackId != "string") return null;
  const r =
      n.noteClass === "material-base" ||
      n.noteClass === "material-fragment" ||
      n.noteClass === "carrier-field" ||
      n.noteClass === "carrier-fragment"
        ? n.noteClass
        : "standard",
    a = typeof n.instrumentPresetOverride == "string" ? n.instrumentPresetOverride : null,
    o = Wt(n.durationBeats, 0.25, n.carrierGeometryVersion === 1 ? 1e-9 : 0.0625);
  return {
    id: n.id,
    carrierGeometryVersion: n.carrierGeometryVersion === 1 ? 1 : null,
    trackId: n.trackId,
    startBeat: Wt(n.startBeat, 0, 0),
    durationBeats: o,
    gridStepOffset: Math.round(Wt(n.gridStepOffset, 0)),
    channelIndex: Math.round(Wt(n.channelIndex, 0, 0)),
    octaveOffset: Math.round(Wt(n.octaveOffset, 0)),
    velocity: Wt(n.velocity, 0.8, 0, 1),
    gate: Wt(n.gate, 1, 0, 1.5),
    lineId: typeof n.lineId == "string" ? n.lineId : null,
    lineHz: Number.isFinite(n.lineHz ?? NaN) ? Math.max(1, Number(n.lineHz)) : null,
    instrumentPresetOverride: a,
    compiledGainCurve: Array.isArray(n.compiledGainCurve)
      ? n.compiledGainCurve.slice(0, 512).map((i) => Wt(i, 1, 0, 4))
      : null,
    compiledPitchSemitones: Array.isArray(n.compiledPitchSemitones)
      ? n.compiledPitchSemitones.slice(0, 512).map((i) => Wt(i, 0, -48, 48))
      : null,
    panOverride: Number.isFinite(n.panOverride) ? Wt(n.panOverride, 0, -1, 1) : null,
    carrierIntegralTimbre: AV(n.carrierIntegralTimbre),
    materialPitchMode: typeof n.materialPitchMode == "string" ? n.materialPitchMode : null,
    noteClass: r,
    renderSourceKind: XT({ renderSourceKind: n.renderSourceKind, noteClass: r, presetId: a ?? t }),
    sourceMaterialId: typeof n.sourceMaterialId == "string" ? n.sourceMaterialId : null,
    carrierTransfer:
      n.carrierTransfer && n.carrierTransfer.version === 1
        ? {
            version: 1,
            ...(n.carrierTransfer.instrumentPolicy === "track"
              ? { instrumentPolicy: "track" }
              : {}),
            mode: ["last-hearing", "scattered", "monotone", "grained"].includes(
              n.carrierTransfer.mode
            )
              ? n.carrierTransfer.mode
              : null,
            materialId:
              typeof n.carrierTransfer.materialId === "string"
                ? n.carrierTransfer.materialId
                : null,
            projectId:
              typeof n.carrierTransfer.projectId === "string" ? n.carrierTransfer.projectId : null,
            revision: Number.isFinite(n.carrierTransfer.revision)
              ? n.carrierTransfer.revision
              : null,
            sourceVoiceId:
              typeof n.carrierTransfer.sourceVoiceId === "string"
                ? n.carrierTransfer.sourceVoiceId
                : null,
            geometryVersion: n.carrierTransfer.geometryVersion === 1 ? 1 : null,
            fallbackKind: ["basic-synth", "native-compatible"].includes(
              n.carrierTransfer.fallbackKind
            )
              ? n.carrierTransfer.fallbackKind
              : null
          }
        : null,
    anchorHz: Number.isFinite(n.anchorHz ?? NaN) ? Math.max(1, Number(n.anchorHz)) : null,
    sourceTempoBpm: Number.isFinite(n.sourceTempoBpm ?? NaN)
      ? Math.max(1, Number(n.sourceTempoBpm))
      : null,
    sourceLoopDurationSec: Number.isFinite(n.sourceLoopDurationSec ?? NaN)
      ? Math.max(0.005, Number(n.sourceLoopDurationSec))
      : null,
    sampleOffsetSec: Number.isFinite(n.sampleOffsetSec ?? NaN)
      ? Math.max(0, Number(n.sampleOffsetSec))
      : null,
    samplePlaybackDurationSec: Number.isFinite(n.samplePlaybackDurationSec ?? NaN)
      ? Math.max(0.005, Number(n.samplePlaybackDurationSec))
      : null,
    fadeInBeats: Wt(n.fadeInBeats, 0, 0, o),
    fadeOutBeats: Wt(n.fadeOutBeats, 0, 0, o),
    localField: n.localField && typeof n.localField == "object" ? n.localField : null,
    spectralWindowMeta:
      n.spectralWindowMeta && typeof n.spectralWindowMeta == "object" ? n.spectralWindowMeta : null
  };
}
function tge(e) {
  if (!e || typeof e != "object") return null;
  const t = e,
    n = Array.isArray(t.tracks) ? t.tracks.map(Z0e).filter((a) => !!a) : [],
    r = new Map(n.map((a) => [a.id, a.instrumentPreset]));
  return {
    bars: Math.max(1, Math.round(Wt(t.bars, 1, 1))),
    beatsPerBar: Math.max(1, Wt(t.beatsPerBar, 4, 1)),
    stepsPerBar: Math.max(1, Math.round(Wt(t.stepsPerBar, 16, 1))),
    segmentCount: Math.max(1, Math.round(Wt(t.segmentCount, 4, 1))),
    baseHz: Math.max(1, Wt(t.baseHz, 220, 1)),
    tuning: typeof t.tuning == "string" ? t.tuning : "12edo",
    repetitionModel: typeof t.repetitionModel == "string" ? t.repetitionModel : "octave",
    activeTrackIds: Array.from(new Set(J0e(t.activeTrackIds))),
    tracks: n,
    notes: Array.isArray(t.notes)
      ? t.notes
          .map((a) => {
            const o = a && typeof a == "object" ? a : null,
              i = typeof o?.trackId == "string" ? (r.get(o.trackId) ?? null) : null;
            return ege(a, i);
          })
          .filter((a) => !!a)
      : [],
    ...__xenRflNodalBankClean(t.nodalInstruments),
    ...__xenRflEntBankClean(t.entrophonInstruments)
  };
}
/* RFL-ML-DIRECT-01: Nodal instruments travel with the Root Follow entry (keys `nodal:…`, at most 48, plain JSON); normalized when played. */
function __xenRflEntBankClean(bank) {
  if (!bank || typeof bank !== "object" || Array.isArray(bank)) return {};
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(bank)) {
    if (
      typeof k !== "string" ||
      !k.startsWith("entrophon:") ||
      k.length > 220 ||
      !v ||
      typeof v !== "object"
    )
      continue;
    if (++n > 48) break;
    out[k] = JSON.parse(JSON.stringify(v));
  }
  return n ? { entrophonInstruments: out } : {};
}
function __xenRflNodalBankClean(bank) {
  if (!bank || typeof bank !== "object" || Array.isArray(bank)) return {};
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(bank)) {
    if (
      typeof k !== "string" ||
      !k.startsWith("nodal:") ||
      k.length > 220 ||
      !v ||
      typeof v !== "object"
    )
      continue;
    if (++n > 48) break;
    out[k] = JSON.parse(JSON.stringify(v));
  }
  return n ? { nodalInstruments: out } : {};
}
function nge(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  return typeof t.id != "string"
    ? null
    : {
        id: t.id,
        instrumentPreset: typeof t.instrumentPreset == "string" ? t.instrumentPreset : null,
        patternPresetId: typeof t.patternPresetId == "string" ? t.patternPresetId : null,
        enabled: t.enabled !== !1,
        volume: Wt(t.volume, 0.8, 0, 1),
        pan: Wt(t.pan, 0, -1, 1)
      };
}
function AV(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  if (t.schemaVersion !== "carrier-integral-timbre-v1") return null;
  const n = [];
  if (Array.isArray(t.oscillators))
    for (const a of t.oscillators) {
      if (!a || typeof a != "object") continue;
      const o = a,
        i =
          o.type === "sine" || o.type === "square" || o.type === "sawtooth" || o.type === "triangle"
            ? o.type
            : "sine",
        s = Wt(o.gain, 0.1, 0, 1);
      if (
        !(s <= 1e-4) &&
        (n.push({
          type: i,
          gain: s,
          freqMul: Wt(o.freqMul, 1, 0.125, 8),
          detune: Wt(o.detune, 0, -1200, 1200)
        }),
        n.length >= 6)
      )
        break;
    }
  const r =
    t.filterType === "lowpass" || t.filterType === "highpass" || t.filterType === "bandpass"
      ? t.filterType
      : "bandpass";
  return {
    schemaVersion: "carrier-integral-timbre-v1",
    presetId: typeof t.presetId == "string" ? t.presetId : "neutral-body",
    paramsHash: typeof t.paramsHash == "string" ? t.paramsHash : "unknown",
    oscillators: n,
    filterType: r,
    filterFrequency: Wt(t.filterFrequency, 1650, 160, 7200),
    filterQ: Wt(t.filterQ, 0.9, 0.1, 8),
    attackScale: Wt(t.attackScale, 0.08, 0.005, 0.6),
    releaseScale: Wt(t.releaseScale, 0.42, 0.04, 1.4),
    transientGain: Wt(t.transientGain, 0.1, 0, 0.45),
    panSpread: Wt(t.panSpread, 0.14, 0, 0.65),
    drive: Wt(t.drive, 0.18, 0, 1),
    outputGain: Wt(t.outputGain, 0.82, 0.18, 1)
  };
}
function rge(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  return {
    compositionPresetId: typeof t.compositionPresetId == "string" ? t.compositionPresetId : "jazz",
    baseHz: Math.max(1, Wt(t.baseHz, 220, 1)),
    tuning: typeof t.tuning == "string" ? t.tuning : "12edo",
    repetitionModel: typeof t.repetitionModel == "string" ? t.repetitionModel : "octave",
    trackPatches: Array.isArray(t.trackPatches) ? t.trackPatches.map(nge).filter((n) => !!n) : [],
    carrierIntegralTimbre: AV(t.carrierIntegralTimbre ?? null)
  };
}
function Nd(e, t = 64, n = -1 / 0, r = 1 / 0) {
  const o = (Array.isArray(e) ? e : ArrayBuffer.isView(e) ? Array.from(e) : [])
    .map((i) => Wt(i, 0, n, r))
    .filter((i) => Number.isFinite(i));
  return o.length
    ? o.slice(0, 512)
    : new Array(Math.max(2, Math.min(512, Math.round(t || 64)))).fill(0);
}
function age(e, t) {
  if (!e || typeof e != "object") return null;
  const n = e,
    r =
      n.role === "body-band" ||
      n.role === "surface-band" ||
      n.role === "residual-band" ||
      n.role === "transient-dust"
        ? n.role
        : "core-line";
  return {
    id: typeof n.id == "string" && n.id.trim() ? n.id : `root-follow-formant-band-${r}`,
    role: r,
    centerRatioCurve: Nd(n.centerRatioCurve, t, 0.03125, 96),
    bandwidthRatioCurve: Nd(n.bandwidthRatioCurve, t, 0.001, 16),
    gainCurve: Nd(n.gainCurve, t, 0, 1),
    confidenceCurve:
      Array.isArray(n.confidenceCurve) || ArrayBuffer.isView(n.confidenceCurve)
        ? Nd(n.confidenceCurve, t, 0, 1)
        : void 0,
    roughnessCurve:
      Array.isArray(n.roughnessCurve) || ArrayBuffer.isView(n.roughnessCurve)
        ? Nd(n.roughnessCurve, t, 0, 1)
        : void 0
  };
}
function oge(e) {
  if (!e || typeof e != "object") return null;
  const t = e;
  if (t.schemaVersion !== "root-follow-formant-window-plan-v1") return null;
  const n = Math.max(2, Math.min(512, Math.round(Wt(t.curveResolution, 64, 2, 512)))),
    r = Math.max(1, Math.min(32, Math.round(Wt(t.maxBands, 8, 1, 32)))),
    a = Array.isArray(t.bands)
      ? t.bands
          .map((i) => age(i, n))
          .filter((i) => !!i)
          .slice(0, r)
      : [],
    o = t.summary ?? {};
  return {
    schemaVersion: "root-follow-formant-window-plan-v1",
    sourceMachineId:
      typeof t.sourceMachineId == "string" ? t.sourceMachineId : "unknown-formant-machine",
    sourceSchemaVersion:
      typeof t.sourceSchemaVersion == "string" ? t.sourceSchemaVersion : "unknown-source-schema",
    curveResolution: n,
    maxBands: r,
    rootReferenceHz: Wt(t.rootReferenceHz, 110, 1, 48e3),
    durationBeats: Wt(t.durationBeats, 4, 0.0625, 512),
    bands: a,
    roughnessCurve: Nd(t.roughnessCurve, n, 0, 1),
    transientDustCurve: Nd(t.transientDustCurve, n, 0, 1),
    residualEnergyCurve: Nd(t.residualEnergyCurve, n, 0, 1),
    summary: {
      inputEnergy: Wt(o.inputEnergy, 0, 0),
      retainedLineEnergy: Wt(o.retainedLineEnergy, 0, 0),
      textureEnergy: Wt(o.textureEnergy, 0, 0),
      transientEnergy: Wt(o.transientEnergy, 0, 0),
      rawMaxSliceGain: Wt(o.rawMaxSliceGain, 0, 0),
      maxSliceGain: Wt(o.maxSliceGain, 0, 0),
      safeGainCeiling: Wt(o.safeGainCeiling, 0.86, 0, 4),
      gainCeilingScaleCount: Math.round(Wt(o.gainCeilingScaleCount, 0, 0)),
      bandCount: Math.round(Wt(o.bandCount, a.length, 0)),
      curveResolution: Math.round(Wt(o.curveResolution, n, 2, 512)),
      estimatedAutomationCurves: Math.round(Wt(o.estimatedAutomationCurves, a.length * 3 + 3, 0)),
      emptySliceCount: Math.round(Wt(o.emptySliceCount, 0, 0)),
      opposingTrackPairCount: Math.round(Wt(o.opposingTrackPairCount, 0, 0)),
      maxResidualSlice: Wt(o.maxResidualSlice, 0, 0),
      maxRoughnessSlice: Wt(o.maxRoughnessSlice, 0, 0),
      maxTransientDustSlice: Wt(o.maxTransientDustSlice, 0, 0)
    }
  };
}
function __xenPitchIdentity(value) {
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
function __xenRflPitchLabel(config) {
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
function tg(e) {
  const t = e && typeof e == "object" ? e : {},
    n = t.sourceKind === "synth" ? "synth" : "material",
    r = t.renderMode === "grainy" ? "grainy" : t.renderMode === "direct" ? "direct" : "flowing",
    a = tge(t.synthPattern ?? null),
    o = rge(t.synthPatch ?? null),
    i = oge(t.formantWindowPlan ?? null);
  return {
    sourceKind: n,
    ...(t.carrierGeometryVersion === 1 ? { carrierGeometryVersion: 1 } : {}),
    ...(__xenPitchIdentity(t.pitchIdentity)
      ? { pitchIdentity: __xenPitchIdentity(t.pitchIdentity) }
      : {}),
    renderMode: n === "synth" ? "direct" : r === "direct" ? "flowing" : r,
    anchorGridStep: Number.isFinite(t.anchorGridStep ?? NaN)
      ? Math.round(Number(t.anchorGridStep))
      : null,
    synthPattern: n === "synth" ? a : null,
    synthPatch: n === "synth" ? o : null,
    formantWindowPlan: i
  };
}
function BI(e, t) {
  return JSON.stringify(tg(e)) === JSON.stringify(tg(t));
}
function YT() {
  return { schemaVersion: Y0e, memberIds: [], orderedIds: [], aliases: {}, entryConfigs: {} };
}
const HS = "xensonar-root-follow-loop-bank-v1";
Vy.rootFollowBankSync;
const z2 = YT();
function p3(e) {
  return Array.isArray(e) ? e.filter((t) => typeof t == "string") : [];
}
function Gp(e) {
  const t = e && typeof e == "object" ? e : {},
    n = p3(t.orderedIds),
    r = p3(t.memberIds),
    a = r.length ? r : n,
    o = Array.from(new Set(n.filter((d) => a.includes(d)))),
    i = Array.from(new Set(a)),
    s =
      t.aliases && typeof t.aliases == "object"
        ? Object.fromEntries(
            Object.entries(t.aliases).filter(
              ([d, p]) => typeof d == "string" && typeof p == "string"
            )
          )
        : {},
    l = t.entryConfigs && typeof t.entryConfigs == "object" ? t.entryConfigs : {},
    c = Object.fromEntries(i.map((d) => [d, tg(l[d] ?? Zf)]));
  return { schemaVersion: 3, memberIds: i, orderedIds: o, aliases: s, entryConfigs: c };
}
function xV(e) {
  return Gp({ ...YT(), ...e });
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
function ige() {
  if (__XMEM_MR03_ROOT_PILOT)
    return window.__XenRFLDirect01.clear().then(() => {
      ri("rootFollowBankSync", YT());
      return true;
    });
  if (typeof window > "u") return;
  const e = YT();
  try {
    window.localStorage.removeItem(HS);
  } catch {}
  try {
    ri("rootFollowBankSync", e);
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
function sge(e) {
  const t = e.validIds ? new Set(e.validIds) : null,
    n = (s) => e.idMap.get(s) ?? s,
    r = Array.from(new Set(e.bank.memberIds.map(n).filter((s) => !t || t.has(s)))),
    a = Array.from(
      new Set(e.bank.orderedIds.map(n).filter((s) => r.includes(s) && (!t || t.has(s))))
    ),
    o = Object.fromEntries(
      Object.entries(e.bank.aliases)
        .map(([s, l]) => [n(s), l])
        .filter(
          ([s, l]) =>
            typeof s == "string" && typeof l == "string" && r.includes(s) && (!t || t.has(s))
        )
    ),
    i = Object.fromEntries(
      Object.entries(e.bank.entryConfigs)
        .map(([s, l]) => [n(s), tg(l)])
        .filter(([s]) => r.includes(s) && (!t || t.has(s)))
    );
  return { schemaVersion: 3, memberIds: r, orderedIds: a, aliases: o, entryConfigs: i };
}
function lge(e, t) {
  return (
    e.memberIds.length === t.memberIds.length &&
    e.memberIds.every((n, r) => n === t.memberIds[r]) &&
    e.orderedIds.length === t.orderedIds.length &&
    e.orderedIds.every((n, r) => n === t.orderedIds[r]) &&
    Object.keys(e.aliases).length === Object.keys(t.aliases).length &&
    Object.entries(e.aliases).every(([n, r]) => t.aliases[n] === r) &&
    Object.keys(e.entryConfigs).length === Object.keys(t.entryConfigs).length &&
    Object.entries(e.entryConfigs).every(([n, r]) => {
      const a = t.entryConfigs[n];
      return a ? BI(a, r) : !1;
    })
  );
}
function h3(e, t, n, r) {
  return ww({ ids: e, draggedId: t, targetId: n, operation: r });
} /* Legacy rescue: older saved Root Follow banks can still contain a synth-event recipe
   with Nodal IDs. There is no Nodal synth-event player in Root Follow. If its independent
   WAV snapshot still exists, play that WAV without changing the persisted old recipe.
   Do not apply this to ordinary synth loops or to an entry with missing audio. */
function __mlRflLegacyNodalFallback(entry, config) {
  if (config?.sourceKind !== "synth" || !entry?.blob || !(entry.blob.size > 44)) return config;
  const pattern = config.synthPattern;
  // RFL-ML-DIRECT-01/02: Nodal and Entrophon notes are synthesized by the direct path. The rendered audio is used only when an instrument
  // can be found neither in the entry (synthPattern.nodalInstruments / entrophonInstruments) nor in factory/library (older entries of
  // project-only instruments).
  const unsupported = (id) =>
    typeof id === "string" &&
    ((id.startsWith("nodal:") && !__xenRflNodalInstrument(id, pattern?.nodalInstruments)) ||
      (id.startsWith("entrophon:") && !__xenRflEntInstrument(id, pattern?.entrophonInstruments)));
  if (
    !pattern?.tracks?.some((track) => unsupported(track.instrumentPreset)) &&
    !pattern?.notes?.some((note) => unsupported(note.instrumentPresetOverride))
  )
    return config;
  return {
    ...config,
    sourceKind: "material",
    renderMode: "flowing",
    anchorGridStep: null,
    synthPattern: null,
    synthPatch: null,
    formantWindowPlan: null
  };
}
function cge({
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
      const off = Xd("rootFollowBankSync", (Z) => {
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
        Xd("rootFollowBankMembership", (te) => {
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
    L = (Z) => {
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
    B = (Z) => {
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
    T = (Z) => {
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
    _ = (Z) => {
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
    G = async (Z) => {
      try {
        if (
          !(await __xenDeleteLibraryEntry(
            { kind: "rootFollow", id: Z, name: v.find((x) => x.id === Z)?.name },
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
    j = (Z, te) => {
      ((Z.dataTransfer.effectAllowed = "move"),
        Z.dataTransfer.setData("text/plain", te),
        Q0(Z.dataTransfer),
        y(te),
        A(te));
    },
    N = (Z, te, X = "swap") => {
      Z.preventDefault();
      const Q = Hy(X, te);
      x !== Q && A(Q);
    },
    W = (Z, te, X = "swap", Q, ne) => {
      Z.preventDefault();
      const ee = ne || Z.dataTransfer.getData("text/plain") || g;
      if ((y(""), A(""), !ee || ee === te || !Q?.length)) return;
      const ie = new Set(v.map((fe) => fe.id)),
        de = Q.filter((fe, he, re) => fe && re.indexOf(fe) === he && ie.has(fe));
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
    H = (Z) => {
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
    q = (Z, te) => {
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
    uploadRootFollowLoopFile: async (Z, te) => {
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
    stampCurrentRootFollowLoopAnchor: (Z) => {
      const te = Math.max(1, a());
      q(Z, te);
    },
    isEntryInRootFollowLoopBank: (Z) => i.memberIds.includes(Z)
  };
}
function uge(e) {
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
function dge({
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
const mge = 32,
  pge = 18,
  k0 = [];
let MV = 0,
  wV = null,
  RV = null,
  CV = null,
  kV = !1;
function hge() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function fge(e) {
  return e?.name ?? null;
}
function gge(e) {
  return e.audioCtx
    ? e.nexusActive
      ? e.rootFollowLoopActive
        ? e.effectivePlaybackGate
          ? e.selectedEntryExists
            ? "unknown"
            : "missing-selected-entry"
          : "playback-gate-closed"
        : "root-follow-inactive"
      : "nexus-inactive"
    : "no-audio-context";
}
const __XenRFLPreviewEvents = new Set();
function Ys(e) {
  const t =
      typeof e.coldStartLeadMs == "number" && Number.isFinite(e.coldStartLeadMs)
        ? e.coldStartLeadMs
        : null,
    n = t !== null && t < pge,
    r = {
      stage: e.stage,
      perfNowMs: hge(),
      generatedAtIso: new Date().toISOString(),
      audioNowSec: e.audioNowSec ?? null,
      token: e.token ?? null,
      loopId: e.entry?.id ?? null,
      loopName: fge(e.entry),
      sourceKind: e.entryConfig?.sourceKind ?? null,
      renderMode: e.entryConfig?.renderMode ?? null,
      rootFollowLoopActive: e.rootFollowLoopActive ?? null,
      rootFollowPreviewActive: e.rootFollowPreviewActive ?? null,
      rootFollowPlayfieldInside: e.rootFollowPlayfieldInside ?? null,
      effectivePlaybackGate: e.effectivePlaybackGate ?? null,
      selectedEntryExists: e.selectedEntryExists ?? null,
      timerActive: e.timerActive ?? null,
      gainConnected: e.gainConnected ?? null,
      activeNodes: e.activeNodes ?? null,
      activeSynthVoices: e.activeSynthVoices ?? null,
      cacheSize: e.cacheSize ?? null,
      stopReason: e.stopReason ?? null,
      coldStartLeadMs: t,
      coldStartRisk: n,
      ...(e.detail ? { detail: e.detail } : null)
    };
  MV += 1;
  for (const listener of __XenRFLPreviewEvents)
    try {
      listener(r);
    } catch (error) {
      console.warn("[root-follow-preview]", error);
    }
  (k0.push(r),
    k0.length > mge && k0.shift(),
    r.stage === "gate-open" && (wV = r),
    r.stage === "gate-close" && (RV = r),
    r.stopReason && (CV = r.stopReason),
    r.coldStartRisk && (kV = !0));
  const a = JT();
  return (
    typeof window < "u" && ((window.__xensonarRootFollowPlaybackTruthProbeReport = a), PV()),
    r
  );
}
function JT() {
  return {
    version: 1,
    reportKind: "xensonar-root-follow-playback-truth-probe",
    generatedAtIso: new Date().toISOString(),
    latest: k0[k0.length - 1] ?? null,
    recent: [...k0],
    eventCount: MV,
    latestGateOpen: wV,
    latestGateClose: RV,
    latestStopReason: CV,
    latestColdStartRisk: kV,
    note: "Low-overhead probe: records Root-Follow lifecycle/gate/restart edges only, not per-grain or per-window continuous telemetry."
  };
}
function PV() {
  typeof window > "u" || (window.__xensonarReadRootFollowPlaybackTruthProbe = JT);
}
function bge({
  nParamsUI: e,
  getCurrentMaterialLoopId: t,
  getCurrentMaterialLoopActive: n,
  updateNParams: r,
  clampIndex: a,
  hotkeyCount: o,
  validGroups: i,
  myzelFollowForgeHandoff: s,
  setMyzelPostFxGroup: l,
  hotkeyLabels: c,
  getCurrentRootFollowAnchorHz: d,
  getDefaultRootFollowAnchorHz: p,
  setRootFollowAuditionPitchHz: f,
  ensurePreviewAudioReady: __ensurePreviewAudioReady
}) {
  const b = K0e({
      materialLoopId: e.materialLoopId,
      materialLoopActive: e.materialLoopActive,
      getCurrentMaterialLoopId: t,
      getCurrentMaterialLoopActive: n,
      updateNParams: r,
      clampIndex: a,
      hotkeyCount: o,
      validGroups: i
    }),
    g = cge({
      exportedLoopMaterials: b.allLoopMaterials,
      rootFollowLoopId: e.rootFollowLoopId,
      updateNParams: r,
      hotkeyCount: o,
      getCurrentRootFollowAnchorHz: d,
      getDefaultRootFollowAnchorHz: p
    }),
    [y, x] = P.useState(!1),
    A = P.useRef(null),
    M = P.useRef(e),
    v = P.useRef(!1);
  M.current = e;
  const w = P.useCallback(
    (expectedOwner = null) => {
      const L = A.current;
      if (expectedOwner && typeof expectedOwner === "object" && L?.owner !== expectedOwner) return;
      __xenStarterNativeCancel("rootFollow");
      if (!L) return;
      A.current = null;
      x(!1);
      const now = M.current,
        ownedSelection =
          now.rootFollowLoopId === L.previewId ||
          (!L.seenTarget && now.rootFollowLoopId === L.rootFollowLoopId);
      const restore = {};
      if (ownedSelection && !L.pending) {
        if (L.previewId !== L.rootFollowLoopId) restore.rootFollowLoopId = L.rootFollowLoopId;
        if (now.rootFollowLoopActive === true)
          restore.rootFollowLoopActive = L.rootFollowLoopActive;
        if (now.resonanceHotkeyMode === "root-follow")
          restore.resonanceHotkeyMode = L.resonanceHotkeyMode;
      }
      if (Object.keys(restore).length) {
        M.current = { ...now, ...restore };
        r(restore);
      }
      Ys({
        stage: "preview-gate-change",
        rootFollowPreviewActive: !1,
        effectivePlaybackGate: !1,
        detail: { source: "stopRootFollowPreview" }
      });
      L.onStop?.();
    },
    [r]
  );
  const R = P.useCallback(
    async (entryId = null, options = null) => {
      const requested = typeof entryId === "string" ? entryId : null,
        inherited = A.current;
      if (inherited) {
        w();
        if (!requested) return false;
      }
      const L = inherited
        ? {
            ...M.current,
            rootFollowLoopId: inherited.rootFollowLoopId,
            rootFollowLoopActive: inherited.rootFollowLoopActive,
            resonanceHotkeyMode: inherited.resonanceHotkeyMode
          }
        : M.current;
      const snapshot = {
        rootFollowLoopId: L.rootFollowLoopId,
        rootFollowLoopActive: L.rootFollowLoopActive,
        resonanceHotkeyMode: L.resonanceHotkeyMode,
        previewId: requested ?? L.rootFollowLoopId,
        owner: options?.owner ?? null,
        onStop: options?.onStop,
        pending: true
      };
      A.current = snapshot;
      const request = requested ?? "rootFollow";
      try {
        await __ensureMaterialLibraryHydrated();
        if (__xenStarterNativePending(request)) await __XenStarterMaterial.ensure(request);
      } catch (error) {
        if (A.current === snapshot) {
          A.current = null;
          Ys({ stage: "preview-error", detail: { reason: String(error?.message ?? error) } });
        }
        return false;
      }
      if (A.current !== snapshot) return false;
      if (options?.signal?.aborted) {
        w(options?.owner ?? null);
        return false;
      }
      const entries = __xenStarterNativeEntries("rootFollow"),
        entry =
          entries.find((item) => item.id === (requested ?? M.current.rootFollowLoopId)) ??
          (!requested ? entries[0] : null);
      if (!entry) {
        A.current = null;
        Ys({ stage: "preview-error", detail: { reason: "no-selected-root-follow-loop" } });
        return false;
      }
      snapshot.previewId = entry.id;
      try {
        if (__ensurePreviewAudioReady) {
          const context = await __ensurePreviewAudioReady();
          options?.onReady?.(context);
        }
      } catch (error) {
        if (A.current === snapshot) {
          A.current = null;
          Ys({ stage: "preview-error", detail: { reason: String(error?.message ?? error) } });
        }
        return false;
      }
      if (A.current !== snapshot) return false;
      if (options?.signal?.aborted) {
        w(options?.owner ?? null);
        return false;
      }
      // Both native and Sessions Play use this one preview gate and the existing RFL
      // render owner. The requested entry is temporary; no Quick/session data changes.
      const previewPatch = {
        rootFollowLoopId: entry.id,
        rootFollowLoopActive: !0,
        resonanceHotkeyMode: "root-follow"
      };
      snapshot.pending = false;
      M.current = { ...M.current, ...previewPatch };
      x(!0);
      r(previewPatch);
      Ys({
        stage: "preview-gate-change",
        rootFollowPreviewActive: !0,
        effectivePlaybackGate: !0,
        rootFollowLoopActive: !0,
        selectedEntryExists: !0,
        detail: { source: "toggleRootFollowPreview", loopId: entry.id }
      });
      return true;
    },
    [w, r, __ensurePreviewAudioReady, g.selectedRootFollowLoop, g.rootFollowLoopEntries]
  );
  __useSessionRFLAudition({ entries: g.rootFollowLoopEntries, toggle: R, stop: w });
  __xenStarterNativeWatch("rootFollow", [
    e.rootFollowLoopId,
    e.rootFollowLoopActive,
    e.resonanceHotkeyMode
  ]);
  __xenStarterNativeWatch("material", [e.resonanceHotkeyMode]);
  P.useEffect(() => {
    const pending = A.current;
    if (!pending) return;
    if (
      pending.pending &&
      (e.rootFollowLoopId !== pending.rootFollowLoopId ||
        e.rootFollowLoopActive !== pending.rootFollowLoopActive ||
        e.resonanceHotkeyMode !== pending.resonanceHotkeyMode)
    ) {
      w();
      return;
    }
    if (!pending.owner) return;
    if (e.rootFollowLoopId === pending.previewId) pending.seenTarget = true;
    else if (pending.seenTarget || e.rootFollowLoopId !== pending.rootFollowLoopId)
      w(pending.owner);
  }, [e.rootFollowLoopId, e.rootFollowLoopActive, e.resonanceHotkeyMode, w]);
  (P.useEffect(
    () => () => {
      w();
    },
    [w]
  ),
    P.useEffect(() => {
      l(
        (L) =>
          V0e({
            followForgeHandoff: s,
            materialLoopActive: e.materialLoopActive,
            effectiveLoopMyzelGroup: b.effectiveLoopMyzelGroup,
            currentGroup: L
          }) ?? L
      );
    }, [b.effectiveLoopMyzelGroup, s, e.materialLoopActive, l]));
  const k = (L) => {
      if (__xenStarterNativePending(L)) {
        __xenStarterNativeRun(
          "rootFollow",
          (entries) => {
            const row = entries.find((entry) => entry.id === L);
            if (row) {
              v.current = false;
              r({ rootFollowLoopId: row.id, rootFollowLoopActive: true });
            }
          },
          null,
          L
        );
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      const B = g.rootFollowLoopEntries.find((O) => O.id === L);
      B && ((v.current = !1), r({ rootFollowLoopId: B.id, rootFollowLoopActive: !0 }));
    },
    I = () => {
      if (A.current?.pending) {
        w();
        r({ rootFollowLoopActive: false });
        return;
      }
      if (__xenStarterNativeWaiting.rootFollow) {
        __xenStarterNativeCancel("rootFollow");
        w();
        r({ rootFollowLoopActive: false });
        return;
      }
      if (!M.current.rootFollowLoopActive && __xenStarterNativePending()) {
        __xenStarterNativeRun("rootFollow", (entries) => {
          const row =
            entries.find((entry) => entry.id === M.current.rootFollowLoopId) ?? entries[0];
          if (row) {
            v.current = false;
            r({ rootFollowLoopId: row.id, rootFollowLoopActive: !M.current.rootFollowLoopActive });
          }
        });
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      ((v.current = !1), r({ rootFollowLoopActive: !e.rootFollowLoopActive }));
    },
    E = (L) => {
      if (__xenStarterNativePending()) {
        __xenStarterNativeRun(
          "rootFollow",
          (entries) => {
            const index = pV({
                entries,
                currentId: M.current.rootFollowLoopId,
                browseArmed: v.current,
                key: L,
                directCount: o
              }),
              row = entries[index];
            if (row) {
              v.current = true;
              r({ rootFollowLoopId: row.id, rootFollowLoopActive: true });
            }
          },
          null,
          L
        );
        return;
      }
      __xenStarterNativeCancel("rootFollow");
      const B = g.rootFollowLoopEntries;
      if (!B.length) return;
      const O = pV({
        entries: B,
        currentId: e.rootFollowLoopId,
        browseArmed: v.current,
        key: L,
        directCount: o
      });
      if (O < 0) return;
      const T = B[O];
      T && ((v.current = !0), r({ rootFollowLoopId: T.id, rootFollowLoopActive: !0 }));
    },
    F = dge({
      nParamsUI: e,
      controller: {
        exportedLoopMaterials: b.exportedLoopMaterials,
        recentLoopHotkeyEntries: b.recentLoopHotkeyEntries,
        rootFollowLoopEntries: g.rootFollowLoopEntries,
        recentRootFollowHotkeyEntries: g.recentRootFollowHotkeyEntries,
        selectedLoopMaterial: b.selectedLoopMaterial,
        selectedRootFollowLoop: g.selectedRootFollowLoop,
        managedLoopMaterial: b.managedLoopMaterial,
        managedLoopIndex: b.managedLoopIndex,
        managedRootFollowLoopMaterial: g.managedRootFollowLoopMaterial,
        managedRootFollowLoopIndex: g.managedRootFollowLoopIndex,
        managedLoopInRootFollowBank: b.managedLoopMaterial
          ? g.isEntryInRootFollowLoopBank(b.managedLoopMaterial.id)
          : !1,
        selectedLoopHandoffProfile: b.selectedLoopHandoffProfile,
        effectiveLoopMyzelGroup: b.effectiveLoopMyzelGroup,
        materialLoopUiStatus: b.materialLoopUiStatus,
        rootFollowLoopUiStatus: g.rootFollowLoopUiStatus,
        rootFollowPreviewActive: y,
        toggleRootFollowPreview: R,
        stopRootFollowPreview: w,
        setRootFollowAuditionPitchHz: f,
        materialLoopRenameDraft: b.materialLoopRenameDraft,
        materialLoopDragId: b.materialLoopDragId,
        materialLoopDropId: b.materialLoopDropId,
        rootFollowLoopRenameDraft: g.rootFollowLoopRenameDraft,
        rootFollowLoopDragId: g.rootFollowLoopDragId,
        rootFollowLoopDropId: g.rootFollowLoopDropId,
        setMaterialLoopRenameDraft: b.setMaterialLoopRenameDraft,
        setRootFollowLoopRenameDraft: g.setRootFollowLoopRenameDraft,
        selectMaterialLoopDirect: b.selectMaterialLoopDirect,
        closeMaterialLoopManager: b.closeMaterialLoopManager,
        openMaterialLoopManager: b.openMaterialLoopManager,
        activateManagedMaterialLoop: b.activateManagedMaterialLoop,
        saveMaterialLoopRename: () => {
          b.saveMaterialLoopRename();
        },
        browseManagedMaterialLoop: b.browseManagedMaterialLoop,
        shiftMaterialLoopOrder: (L) => {
          b.shiftMaterialLoopOrder(L);
        },
        deleteMaterialLoopDirect: (L) => {
          b.deleteMaterialLoopDirect(L);
        },
        handleMaterialLoopDragStart: b.handleMaterialLoopDragStart,
        handleMaterialLoopDragOver: b.handleMaterialLoopDragOver,
        handleMaterialLoopDrop: (L, B, O, T, _) => {
          b.handleMaterialLoopDrop(L, B, O, T, _);
        },
        handleMaterialLoopDragEnd: b.handleMaterialLoopDragEnd,
        uploadMaterialLoopFile: b.uploadMaterialLoopFile,
        uploadRootFollowLoopFile: g.uploadRootFollowLoopFile,
        setRootFollowLoopAnchor: g.setRootFollowLoopAnchor,
        stampCurrentRootFollowLoopAnchor: g.stampCurrentRootFollowLoopAnchor,
        closeRootFollowLoopManager: g.closeRootFollowLoopManager,
        openRootFollowLoopManager: g.openRootFollowLoopManager,
        activateManagedRootFollowLoop: g.activateManagedRootFollowLoop,
        saveRootFollowLoopRename: g.saveRootFollowLoopRename,
        browseManagedRootFollowLoop: g.browseManagedRootFollowLoop,
        shiftRootFollowLoopOrder: g.shiftRootFollowLoopOrder,
        deleteManagedRootFollowLoop: g.deleteManagedRootFollowLoop,
        handleRootFollowLoopDragStart: g.handleRootFollowLoopDragStart,
        handleRootFollowLoopDragOver: g.handleRootFollowLoopDragOver,
        handleRootFollowLoopDrop: g.handleRootFollowLoopDrop,
        handleRootFollowLoopDragEnd: g.handleRootFollowLoopDragEnd,
        sendManagedMaterialLoopToRootFollow: (L) => g.addToRootFollowLoopBank(L)
      },
      myzelGroups: i,
      updateNParams: r,
      hotkeyLabels: c,
      referenceBpm: Bfe(),
      formatMaterialLoopBars: Dfe,
      getEffectiveMaterialLoopBars: Hw
    });
  return {
    recentLoopHotkeyEntries: b.recentLoopHotkeyEntries,
    recentRootFollowHotkeyEntries: g.recentRootFollowHotkeyEntries,
    selectedLoopMaterial: b.selectedLoopMaterial,
    selectedRootFollowLoop: g.selectedRootFollowLoop,
    selectedRootFollowLoopConfig: g.selectedRootFollowLoopConfig,
    managedLoopMaterial: b.managedLoopMaterial,
    selectedLoopHandoffProfile: b.selectedLoopHandoffProfile,
    rootFollowPreviewActive: y,
    materialLoopPanelProps: F,
    selectMaterialLoopDirect: b.selectMaterialLoopDirect,
    toggleMaterialLoopDirect: b.toggleMaterialLoopDirect,
    browseMaterialLoopWithUmlaut: b.browseMaterialLoopWithUmlaut,
    selectRootFollowLoopDirect: k,
    toggleRootFollowLoopDirect: I,
    browseRootFollowLoopWithUmlaut: E
  };
}
function yge(e) {
  return bge(e);
} /* Material Track polyphony: independent sources, independent interpretedBars.
   Reconcile by material ID: adding/removing one layer never restarts other layers.
   The existing primary lane retains its original owner and timing. */
function __xenParallelMaterialRuntime(
  {
    audioCtx,
    active,
    masterEnabled,
    primaryEntry,
    bpm,
    timeMode,
    volume,
    syncToBeat,
    getRhythmBus,
    ensureMyzelPostFxRouter,
    getForgeSend,
    voiceMix,
    editRevision,
    pitchRevision
  },
  secondaryIds
) {
  const voices = P.useRef(new Map());
  const list = secondaryIds.length
    ? __xenMaterialPolyPlan(bs().entries, primaryEntry?.id, secondaryIds)
    : [];
  const keyed = list.map((row) => row.id).join("\0");
  const headroom = 1 / Math.sqrt(Math.max(1, 1 + list.length));
  const preservedTimelines = new Map();
  const teardown = () => {
    for (const record of voices.current.values()) {
      record.refs.tokenRef.current++;
      qA(record.refs);
    }
    voices.current.clear();
  };
  P.useEffect(() => () => teardown(), [audioCtx]);
  P.useEffect(() => {
    const ctx = audioCtx;
    if (!ctx || ctx.state === "closed" || !active || !masterEnabled) {
      teardown();
      return;
    }
    const wanted = new Map(
      secondaryIds.length
        ? __xenMaterialPolyPlan(bs().entries, primaryEntry?.id, secondaryIds).map((row) => [
            row.id,
            row
          ])
        : []
    );
    for (const [id, record] of voices.current) {
      const revision = __XenRackLiveBarEdits.version(id);
      // Keep the current graph alive while the revised PCM is admitted.
      if (
        wanted.has(id) &&
        record.ctx === ctx &&
        record.bpm === bpm &&
        record.timeMode === timeMode &&
        record.syncToBeat === syncToBeat &&
        record.att === __XenMaterialVoiceMix.get(id, voiceMix).attApplied &&
        record.editRevision !== revision
      ) {
        record.editRevision = revision;
        record.refs.tokenRef.current++;
        __xenLRF5MaterialCancelPending(record.refs);
        $fe({
          ctx,
          entry: wanted.get(id).entry,
          quantizeBpm: bpm,
          timeMode,
          volume: headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume,
          syncToBeat,
          refs: record.refs,
          liveBarEdit: true,
          getRhythmBus,
          ensureMyzelPostFxRouter,
          getForgeSend
        }).catch((err) =>
          console.warn("[xensonar][parallel-material] live edit deferred", id, err)
        );
      }
      // PITCH-HQ-01: a newly rendered (or released) pitch variant swaps in with phase preserved.
      const pitchVersion = __XenMaterialPitchVariants.version(id);
      if (
        wanted.has(id) &&
        record.ctx === ctx &&
        record.bpm === bpm &&
        record.timeMode === timeMode &&
        record.syncToBeat === syncToBeat &&
        record.att === __XenMaterialVoiceMix.get(id, voiceMix).attApplied &&
        record.editRevision === revision &&
        record.pitchVersion !== pitchVersion
      ) {
        record.pitchVersion = pitchVersion;
        record.refs.tokenRef.current++;
        __xenLRF5MaterialCancelPending(record.refs);
        $fe({
          ctx,
          entry: wanted.get(id).entry,
          quantizeBpm: bpm,
          timeMode,
          volume: headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume,
          syncToBeat,
          refs: record.refs,
          getRhythmBus,
          ensureMyzelPostFxRouter,
          getForgeSend
        }).catch((err) =>
          console.warn("[xensonar][parallel-material] pitch variant deferred", id, err)
        );
      }
      if (
        !wanted.has(id) ||
        record.ctx !== ctx ||
        record.bpm !== bpm ||
        record.timeMode !== timeMode ||
        record.syncToBeat !== syncToBeat ||
        record.att !== __XenMaterialVoiceMix.get(id, voiceMix).attApplied
      ) {
        if (
          record.att !== __XenMaterialVoiceMix.get(id, voiceMix).attApplied &&
          record.ctx === ctx &&
          record.bpm === bpm &&
          record.timeMode === timeMode &&
          record.syncToBeat === syncToBeat
        ) {
          preservedTimelines.set(id, record.refs.__xenMaterialTimeline);
        }
        record.refs.tokenRef.current++;
        qA(record.refs);
        voices.current.delete(id);
      }
    }
    for (const [id, row] of wanted) {
      if (voices.current.has(id)) continue;
      const refs = {
        cacheRef: { current: new Map() },
        sourceRef: { current: null },
        gainRef: { current: null },
        panRef: { current: null },
        pitchRef: { current: null },
        tokenRef: { current: 1 },
        __xenMaterialVoiceId: id,
        __xenMaterialTimeline: preservedTimelines.get(id) ?? null
      };
      preservedTimelines.delete(id);
      refs.__f35639MaterialVolume = headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume;
      const record = {
        ctx,
        bpm,
        timeMode,
        syncToBeat,
        att: __XenMaterialVoiceMix.get(id, voiceMix).attApplied,
        editRevision: __XenRackLiveBarEdits.version(id),
        pitchVersion: __XenMaterialPitchVariants.version(id),
        refs
      };
      voices.current.set(id, record);
      $fe({
        ctx,
        entry: row.entry,
        quantizeBpm: bpm,
        timeMode,
        volume: headroom * __XenMaterialVoiceMix.get(id, voiceMix).volume,
        syncToBeat,
        refs,
        getRhythmBus,
        ensureMyzelPostFxRouter,
        getForgeSend
      }).catch((err) => {
        if (voices.current.get(id) !== record) return;
        console.warn("[xensonar][parallel-material] dropped", id, err);
        refs.tokenRef.current++;
        qA(refs);
        voices.current.delete(id);
      });
    }
    // Equal-power shared headroom. Each source retains its separate sample loop length.
    for (const record of voices.current.values()) {
      const voice = __XenMaterialVoiceMix.get(record.refs.__xenMaterialVoiceId, voiceMix);
      record.refs.__f35639MaterialVolume = headroom * voice.volume;
      if (record.refs.gainRef.current)
        __f49MaterialLevel(record.refs.gainRef.current, ctx, record.refs.__f35639MaterialVolume);
      __xenMaterialSetVoicePan(record.refs, ctx, voice.pan);
      __xenMaterialSetVoicePitch(record.refs, voice.pitch);
    }
  }, [
    audioCtx,
    active,
    masterEnabled,
    primaryEntry?.id,
    bpm,
    timeMode,
    syncToBeat,
    keyed,
    volume,
    voiceMix,
    editRevision,
    pitchRevision
  ]);
}
function Sge(e) {
  const editRevision = P.useSyncExternalStore(
    __XenRackLiveBarEdits.subscribe,
    __XenRackLiveBarEdits.revision,
    __XenRackLiveBarEdits.revision
  );
  const pitchRevision = P.useSyncExternalStore(
    __XenMaterialPitchVariants.subscribe,
    __XenMaterialPitchVariants.revision,
    __XenMaterialPitchVariants.revision
  );
  const voiceMix = P.useSyncExternalStore(
    __XenMaterialVoiceMix.subscribe,
    __XenMaterialVoiceMix.snapshot,
    __XenMaterialVoiceMix.snapshot
  );
  const primaryOff = P.useSyncExternalStore(
    __XenMaterialPrimarySwitch.subscribe,
    __XenMaterialPrimarySwitch.snapshot,
    __XenMaterialPrimarySwitch.snapshot
  );
  const extras = P.useSyncExternalStore(
    __XenMaterialLayers.subscribe,
    __XenMaterialLayers.snapshot,
    __XenMaterialLayers.snapshot
  );
  const valid = extras.length
    ? __xenMaterialPolyPlan(bs().entries, e.selectedLoopMaterial?.id, extras)
    : [];
  const headroom = 1 / Math.sqrt(1 + valid.length);
  __XenMaterialLivePhase.setHeadroom(headroom);
  Jfe({ ...e, parallelHeadroom: headroom, primaryMuted: primaryOff, voiceMix });
  __xenParallelMaterialRuntime(
    {
      audioCtx: e.audioCtx,
      active: e.nexusActive,
      masterEnabled: e.materialLoopActive,
      primaryEntry: e.selectedLoopMaterial,
      bpm: __XenLiveTempo.followKey(e.quantizeBpm),
      timeMode: e.materialLoopTimeMode,
      volume: e.materialLoopVolume,
      syncToBeat: e.materialLoopSyncToBeat,
      getRhythmBus: e.getRhythmBus,
      ensureMyzelPostFxRouter: e.ensureMyzelPostFxRouter,
      getForgeSend: e.getForgeSend,
      voiceMix,
      editRevision,
      pitchRevision
    },
    extras
  );
}
const ZT = "recording:media-recorder",
  IV = "recording:max-duration-timeout",
  vge = "recording:duration-display-second-tick",
  Age = "recording:preview-playhead-raf",
  xge = "recording:marker-hotkey-listener";
function EV(e) {
  return `recording:object-url:${e}`;
}
function FV(e) {
  return `recording:download-object-url:${e}`;
}
function Mge(e, t) {
  return Ya({
    id: EV(e),
    kind: "object-url",
    subsystem: "recording",
    label: "recording.preview.object-url",
    owner: "recording/recordingDisposalRegistry.registerRecordingPreviewObjectUrl",
    meta: { size: t.size, type: t.type || "unknown" }
  });
}
function wge(e, t = "recording-preview-object-url-revoked") {
  return e ? si(EV(e), t) : !1;
}
function Rge(e, t, n, r) {
  return Ya({
    id: FV(e),
    kind: "object-url",
    subsystem: "recording",
    label: "recording.download.object-url",
    owner: "recording/recordingDisposalRegistry.registerRecordingDownloadObjectUrl",
    meta: { filename: n, size: t.size, type: t.type || "unknown", revokeDelayMs: r }
  });
}
function Cge(e, t = "recording-download-object-url-revoked") {
  return e ? si(FV(e), t) : !1;
}
function kge() {
  return Ya({
    id: vge,
    kind: "interval",
    subsystem: "recording",
    label: "recording.duration.display-second-tick",
    owner: "recording/recordingDisposalRegistry.registerRecordingDurationDisplaySecondTick",
    meta: { visibleResolutionMs: 1e3, pollIntervalMs: 1e3 }
  });
}
function Pge(e) {
  return Ya({
    id: Age,
    kind: "animation-frame",
    subsystem: "recording",
    label: "recording.preview.playhead-raf",
    owner: "recording/recordingDisposalRegistry.registerRecordingPreviewPlayheadRaf",
    meta: { hasPreviewUrl: e }
  });
}
function Ige() {
  return Ya({
    id: xge,
    kind: "event-listener",
    subsystem: "recording",
    label: "recording.marker.hotkey-listener",
    owner: "recording/recordingDisposalRegistry.registerRecordingMarkerHotkeyListener",
    meta: { event: "keydown" }
  });
}
function Ege(e, t) {
  return Ya({
    id: ZT,
    kind: "media-recorder",
    subsystem: "recording",
    label: "recording.media-recorder",
    owner: "recording/recordingDisposalRegistry.registerRecordingMediaRecorder",
    meta: { sourceMode: e, mimeType: t }
  });
}
function eL(e = "recording-media-recorder-released") {
  return si(ZT, e);
}
function f3(e = "recording-media-recorder-failed") {
  tH({
    id: `${ZT}:failed`,
    kind: "media-recorder",
    subsystem: "recording",
    label: "recording.media-recorder",
    owner: "recording/recordingDisposalRegistry.markRecordingMediaRecorderFailed",
    reason: e
  });
}
function Fge(e) {
  return Ya({
    id: IV,
    kind: "timeout",
    subsystem: "recording",
    label: "recording.max-duration-timeout",
    owner: "recording/recordingDisposalRegistry.registerRecordingMaxDurationTimeout",
    meta: { maxRecordingMs: e }
  });
}
function TV(e = "recording-max-duration-timeout-released") {
  return si(IV, e);
}
const Tge = 8,
  Lge = 0.35,
  Bge = 0.0015;
function Dge() {
  return {
    active: !1,
    continuity: "idle",
    currentSessionId: null,
    currentToken: null,
    currentLoopId: null,
    currentLoopName: null,
    sessionStarts: 0,
    sessionStops: 0,
    schedulerTicks: 0,
    retuneSamples: 0,
    retuneSamplesWithoutRestart: 0,
    rootHzChangesWithinSession: 0,
    sameLoopRestartSuspicions: 0,
    tokenMismatchWarnings: 0,
    transportAnchorWarnings: 0,
    lastRootHz: null,
    lastRootDeltaCents: null,
    lastTransportAnchorSec: null,
    lastNextSliceStartSec: null,
    lastStage: null,
    warnings: [],
    currentSession: null,
    sequence: 0
  };
}
const Zt = Dge();
function vy(e) {
  ((Zt.warnings = [e, ...Zt.warnings.filter((t) => t !== e)].slice(0, Tge)),
    (Zt.continuity = "suspect"));
}
function Nge(e, t) {
  return !Number.isFinite(e ?? NaN) || !Number.isFinite(t ?? NaN) || !e || !t || e <= 0 || t <= 0
    ? null
    : 1200 * Math.log2(t / e);
}
function Oge(e, t) {
  return ((Zt.sequence += 1), `root-follow:${t ?? "unknown"}:${e}:${Zt.sequence}`);
}
function tL(e) {
  ((Zt.active = !!e && e.closedAtAudioSec === null),
    (Zt.currentSessionId = e?.id ?? null),
    (Zt.currentToken = e?.token ?? null),
    (Zt.currentLoopId = e?.loopId ?? null),
    (Zt.currentLoopName = e?.loopName ?? null),
    (Zt.lastRootHz = e?.lastRootHz ?? Zt.lastRootHz),
    (Zt.lastTransportAnchorSec = e?.lastTransportAnchorSec ?? Zt.lastTransportAnchorSec),
    (Zt.lastNextSliceStartSec = e?.lastNextSliceStartSec ?? Zt.lastNextSliceStartSec),
    Zt.continuity !== "suspect" && (Zt.continuity = Zt.active ? "open" : "idle"));
}
function _ge(e) {
  Zt.currentSession &&
    Zt.currentSession.closedAtAudioSec === null &&
    Zt.currentSession.loopId === e.loopId &&
    Zt.currentSession.token !== e.token &&
    ((Zt.sameLoopRestartSuspicions += 1),
    vy(
      "Root Follow session was reopened for the same loop before the previous session was visibly closed."
    ));
  const t = {
    id: Oge(e.token, e.loopId),
    token: e.token,
    loopId: e.loopId,
    loopName: e.loopName,
    sourceKind: e.sourceKind,
    renderMode: e.renderMode,
    openedAtAudioSec: e.audioNowSec,
    closedAtAudioSec: null,
    lastAudioSec: e.audioNowSec,
    lastRootHz: e.rootHz,
    lastTransportAnchorSec: null,
    lastNextSliceStartSec: null,
    retuneSamples: 0,
    rootHzChanges: 0,
    schedulerTicks: 0
  };
  ((Zt.sessionStarts += 1),
    (Zt.currentSession = t),
    (Zt.lastStage = "gate-open"),
    Zt.continuity !== "suspect" && (Zt.continuity = "open"),
    tL(t));
}
function j2(e) {
  const t = Zt.currentSession;
  (t &&
    t.closedAtAudioSec === null &&
    (e.token !== null &&
      t.token !== e.token &&
      ((Zt.tokenMismatchWarnings += 1),
      vy("Root Follow cleanup reported a token different from the active session.")),
    (t.closedAtAudioSec = e.audioNowSec),
    (t.lastAudioSec = e.audioNowSec),
    (Zt.sessionStops += 1)),
    (Zt.lastStage = e.stage),
    Zt.continuity !== "suspect" && (Zt.continuity = "idle"),
    tL(t ?? null));
}
function zge(e) {
  Zt.schedulerTicks += 1;
  const t = Zt.currentSession;
  if (!t || t.closedAtAudioSec !== null) {
    ((Zt.tokenMismatchWarnings += 1),
      vy("Root Follow scheduler ticked without an open lifecycle session."),
      (Zt.lastStage = e.stage));
    return;
  }
  (t.token !== e.token &&
    ((Zt.tokenMismatchWarnings += 1),
    vy("Root Follow scheduler ticked with a token different from the active session.")),
    (t.schedulerTicks += 1),
    (t.lastAudioSec = e.audioNowSec));
  const n = Nge(t.lastRootHz, e.rootHz);
  ((Zt.lastRootDeltaCents = n),
    n !== null &&
      Math.abs(n) > Lge &&
      ((t.rootHzChanges += 1),
      (Zt.rootHzChangesWithinSession += 1),
      (Zt.retuneSamples += 1),
      (Zt.retuneSamplesWithoutRestart += 1),
      (t.retuneSamples += 1),
      Zt.continuity !== "suspect" && (Zt.continuity = "intact")),
    Number.isFinite(e.rootHz ?? NaN) && e.rootHz !== null && (t.lastRootHz = e.rootHz),
    Number.isFinite(e.transportAnchorSec ?? NaN) &&
      e.transportAnchorSec !== null &&
      (t.lastTransportAnchorSec !== null &&
        Math.abs(
          t.lastTransportAnchorSec -
            e.transportAnchorSec +
            (e.attackAppliedSec ?? 0) -
            (t.lastAttackAppliedSec ?? 0)
        ) > Bge &&
        ((Zt.transportAnchorWarnings += 1),
        vy("Root-Follow-Transportanker driftete innerhalb derselben Session.")),
      (t.lastTransportAnchorSec = e.transportAnchorSec),
      (t.lastAttackAppliedSec = e.attackAppliedSec ?? 0)),
    Number.isFinite(e.nextSliceStartSec ?? NaN) &&
      e.nextSliceStartSec !== null &&
      (t.lastNextSliceStartSec = e.nextSliceStartSec),
    (Zt.lastStage = e.stage),
    tL(t));
}
function Bb() {
  const { currentSession: e, sequence: t, ...n } = Zt;
  return { ...n, warnings: [...n.warnings] };
}
const jge = "spectral-forge:source-asset:main",
  Gge = "spectral-forge:source-asset:embodiment",
  LV = "spectral-forge:preview-audio-source",
  BV = "spectral-forge:preview-position-raf",
  Hge = "spectral-forge.source-asset",
  Vge = "spectral-forge.preview.audio-source",
  Wge = "spectral-forge.preview.position-raf",
  qge = "spectral-forge.download.object-url",
  Qge = "spectral-forge.image.object-url";
function Ay(e, t = 4) {
  return Number.isFinite(e) ? Number(e.toFixed(t)) : null;
}
/* xen-lazy:lab */

/* xen-lazy:lab */

/* xen-lazy:lab */
function b3(e) {
  return Ya({
    id: LV,
    kind: "audio-source",
    subsystem: "spectral-forge",
    label: Vge,
    owner: "spectralForge/lifecycle.registerSpectralForgePreviewAudioSource",
    meta: {
      mode: e.mode,
      durationSec: Ay(e.durationSec),
      playbackRate: Ay(e.playbackRate),
      loopPreview: e.loopPreview
    }
  });
}
function G2(e = "spectral-forge-preview-source-released") {
  return si(LV, e);
}
function y3(e) {
  return Ya({
    id: BV,
    kind: "animation-frame",
    subsystem: "spectral-forge",
    label: Wge,
    owner: "spectralForge/lifecycle.registerSpectralForgePreviewAnimationFrame",
    meta: { mode: e.mode, loopPreview: e.loopPreview }
  });
}
function S3(e = "spectral-forge-preview-raf-released") {
  return si(BV, e);
}
function qw(e, t) {
  return `spectral-forge:${e}:${t}`;
}
function DV(e, t, n, r = "spectral-forge-download") {
  return Ya({
    id: qw("download-object-url", e),
    kind: "object-url",
    subsystem: "spectral-forge",
    label: qge,
    owner: r,
    meta: { fileName: n, size: t.size, type: t.type || "unknown" }
  });
}
function NV(e, t = "spectral-forge-download-object-url-revoked") {
  return e ? si(qw("download-object-url", e), t) : !1;
}
function OV(e, t, n, r = "spectral-forge-image-import") {
  return Ya({
    id: qw("image-object-url", e),
    kind: "object-url",
    subsystem: "spectral-forge",
    label: Qge,
    owner: r,
    meta: { purpose: n, size: t.size, type: t.type || "unknown" }
  });
}
function _V(e, t = "spectral-forge-image-object-url-revoked") {
  return e ? si(qw("image-object-url", e), t) : !1;
}
function $ge(e) {
  e.current = BF();
}
function Xge(e) {
  (e.stopRootFollowRuntimeOnly(),
    e.stopMaterialLoopRuntimeOnly(),
    e.resetResonanceTransientState(),
    $ge(e.trafficRef),
    e.updateNParams({ rootFollowLoopActive: !1, materialLoopActive: !1 }),
    e.setStatus(
      "Runtime cleaned: Root Follow, Material Track, transients, and traffic counters were stopped/cleared. Package data and samples are preserved."
    ),
    e
      .ensureAudioReady()
      .then((t) => e.prewarmAudioRuntime(t))
      .catch((t) =>
        e.setStatus(
          t instanceof Error
            ? "Audio Reset: AudioContext could not be reactivated:" + t.message
            : "Audio Reset: AudioContext could not be reactivated."
        )
      ));
}
const DI = "xensonar-last-workspace-package-import-ledger-v1",
  Yge = "xensonar:workspace-package-import-ledger";
function Xi(e = !1) {
  return { present: e, incoming: 0, imported: 0, reused: 0, replaced: 0, skipped: 0, deduped: 0 };
}
function Yi(e) {
  return Math.max(0, Math.floor(Number.isFinite(Number(e)) ? Number(e) : 0));
}
function Jge(e) {
  return Array.from(new Set(e.map((t) => (t ?? "").trim()).filter(Boolean)));
}
function zV(e) {
  return {
    schemaVersion: 1,
    mode: e.mode,
    packageId: e.packageId,
    packageLabel: e.packageLabel,
    importedAt: Date.now(),
    samples: { ...Xi(!1), remapped: 0 },
    projects: Xi(!1),
    grid: { ...Xi(!1), rackSlots: 0 },
    material: { ...Xi(!1), remapped: 0, touched: 0 },
    bassClips: Xi(!1),
    drumConfigs: { ...Xi(!1), playlistImported: !1 },
    spectralForgeProjects: Xi(!1),
    spectralForgeCustomStamps: Xi(!1),
    syntheticForgeSavedWorkspaces: Xi(!1),
    syntheticForgeCurrentWorkspace: Xi(!1),
    residentConstellations: Xi(!1),
    rootFollow: {
      ...Xi(!1),
      importedBankEntries: 0,
      reconstructedLegacyEntries: 0,
      activatedEntryId: null,
      unresolvedMaterialRefs: []
    },
    warnings: Jge(e.warnings ?? [])
  };
}
function jV(e) {
  if (!vt(e)) return null;
  const t = e.mode === "replace" || e.mode === "differential" ? e.mode : "merge",
    n = zV({
      mode: t,
      packageId: typeof e.packageId == "string" ? e.packageId : "unknown-package",
      packageLabel: typeof e.packageLabel == "string" ? e.packageLabel : "Workspace Package",
      warnings: Array.isArray(e.warnings) ? e.warnings.filter((a) => typeof a == "string") : []
    });
  n.importedAt = typeof e.importedAt == "number" ? e.importedAt : Date.now();
  const r = (a, o) => {
    vt(o) &&
      ((a.present = o.present === !0),
      (a.incoming = Yi(o.incoming)),
      (a.imported = Yi(o.imported)),
      (a.reused = Yi(o.reused)),
      (a.replaced = Yi(o.replaced)),
      (a.skipped = Yi(o.skipped)),
      (a.deduped = Yi(o.deduped)));
  };
  return (
    r(n.samples, e.samples),
    r(n.projects, e.projects),
    r(n.grid, e.grid),
    r(n.material, e.material),
    r(n.bassClips, e.bassClips),
    r(n.drumConfigs, e.drumConfigs),
    r(n.spectralForgeProjects, e.spectralForgeProjects),
    r(n.spectralForgeCustomStamps, e.spectralForgeCustomStamps),
    r(
      n.syntheticForgeSavedWorkspaces,
      e.syntheticForgeSavedWorkspaces ?? e.spectralForgeSavedWorkspaces
    ),
    r(
      n.syntheticForgeCurrentWorkspace,
      e.syntheticForgeCurrentWorkspace ?? e.spectralForgeCurrentWorkspace
    ),
    r(n.residentConstellations, e.residentConstellations),
    r(n.rootFollow, e.rootFollow),
    vt(e.samples) && (n.samples.remapped = Yi(e.samples.remapped)),
    vt(e.grid) && (n.grid.rackSlots = Yi(e.grid.rackSlots)),
    vt(e.material) &&
      ((n.material.remapped = Yi(e.material.remapped)),
      (n.material.touched = Yi(e.material.touched))),
    vt(e.drumConfigs) && (n.drumConfigs.playlistImported = e.drumConfigs.playlistImported === !0),
    vt(e.rootFollow) &&
      ((n.rootFollow.importedBankEntries = Yi(e.rootFollow.importedBankEntries)),
      (n.rootFollow.reconstructedLegacyEntries = Yi(e.rootFollow.reconstructedLegacyEntries)),
      (n.rootFollow.activatedEntryId =
        typeof e.rootFollow.activatedEntryId == "string" ? e.rootFollow.activatedEntryId : null),
      (n.rootFollow.unresolvedMaterialRefs = Array.isArray(e.rootFollow.unresolvedMaterialRefs)
        ? e.rootFollow.unresolvedMaterialRefs.filter((a) => typeof a == "string")
        : [])),
    n
  );
}
function Zge(e) {
  const t = jV(e) ?? e;
  try {
    window.localStorage.setItem(DI, JSON.stringify(t));
  } catch {}
  try {
    window.sessionStorage.setItem(DI, JSON.stringify(t));
  } catch {}
  try {
    window.dispatchEvent(new CustomEvent(Yge, { detail: t }));
  } catch {}
}
function ebe() {
  const e = (t) => {
    try {
      return jV(JSON.parse(t.getItem(DI) || "null"));
    } catch {
      return null;
    }
  };
  return typeof window > "u" ? null : (e(window.localStorage) ?? e(window.sessionStorage));
}
function Hs(e, t) {
  if (!t.present) return `${e}: —`;
  const n = [`${e}: ${t.imported}/${t.incoming}`];
  return (
    t.reused && n.push(`${t.reused} wiederverwendet`),
    t.replaced && n.push(`${t.replaced} ersetzt`),
    t.skipped && n.push(`${t.skipped} skipped`),
    t.deduped && n.push(`${t.deduped} duplicates removed`),
    n.join(" · ")
  );
}
function GV(e) {
  const t = [
    `Root Follow: ${e.rootFollow.importedBankEntries + e.rootFollow.reconstructedLegacyEntries}`
  ];
  (e.rootFollow.reconstructedLegacyEntries &&
    t.push(`${e.rootFollow.reconstructedLegacyEntries} Legacy rekonstruiert`),
    e.rootFollow.unresolvedMaterialRefs.length &&
      t.push(`${e.rootFollow.unresolvedMaterialRefs.length} unresolved material references`));
  const n = [
    Hs("Samples", e.samples),
    Hs("Projects", e.projects),
    Hs("Raster", e.grid),
    Hs("Material Track", e.material),
    Hs("Bass Patterns / Bass Lines", e.bassClips),
    Hs("Drum-Patterns", e.drumConfigs),
    Hs("SpectralForge Projects", e.spectralForgeProjects),
    Hs("SpectralForge-Stempel", e.spectralForgeCustomStamps),
    Hs("saved SyntheticForge workspaces", e.syntheticForgeSavedWorkspaces),
    Hs("open SyntheticForge workspace", e.syntheticForgeCurrentWorkspace),
    Hs("Room III constellations", e.residentConstellations),
    t.join(" · ")
  ];
  return `Import-Ledger (${e.mode}): ${n.join(" | ")}`;
}
function tbe(e) {
  return Array.from(new Set(e.map((t) => (t ?? "").trim()).filter(Boolean)));
}
function nbe(e) {
  return e === "replace"
    ? "ersetzend"
    : e === "differential"
      ? "differenzial"
      : e === "merge"
        ? "additiv"
        : "—";
}
function rbe(e) {
  return e === "no-ledger"
    ? "kein Ledger"
    : e === "import-only"
      ? "nur Import"
      : e === "imported-available"
        ? "available"
        : e === "active-from-package"
          ? "aktiviert"
          : e === "active-mismatch"
            ? "Selection unresolved"
            : "Material refs unresolved";
}
function abe(e) {
  if (!e.hasLedger) return "No package-import ledger has been loaded yet.";
  const t = [
      `${e.importedRootFollowEntries} Root-Follow-Bank`,
      e.reconstructedLegacyEntries ? `${e.reconstructedLegacyEntries} Legacy rekonstruiert` : null,
      e.unresolvedMaterialRefs.length
        ? `${e.unresolvedMaterialRefs.length} unresolved material references`
        : null
    ]
      .filter(Boolean)
      .join(" · "),
    n =
      e.state === "active-from-package"
        ? "aktiviert"
        : e.state === "imported-available"
          ? "imported, not yet active"
          : e.state === "active-mismatch"
            ? "active selection does not match the loaded Material Track"
            : e.state === "unresolved-material-refs"
              ? "Import with unresolved material refs"
              : "Import contains no activatable Root Follow bank";
  return `Last package: ${e.packageLabel ?? "Workspace Package"} · ${nbe(e.mode)} · ${t || "0 Root Follow bank"} · ${n}.`;
}
function obe(e) {
  const t = e.ledger === void 0 ? ebe() : e.ledger,
    n = Yp(),
    r = new Set(e.materialEntries.map((b) => b.id)),
    a = n.memberIds.filter((b) => r.has(b)),
    o = e.selectedRootFollowLoop?.id ?? e.fallbackSelectedLoopId ?? null,
    i = t?.rootFollow.activatedEntryId ?? null,
    s = (t?.rootFollow.importedBankEntries ?? 0) + (t?.rootFollow.reconstructedLegacyEntries ?? 0),
    l = t?.rootFollow.reconstructedLegacyEntries ?? 0,
    c = t?.rootFollow.unresolvedMaterialRefs ?? [];
  let d = "no-ledger";
  t &&
    (c.length
      ? (d = "unresolved-material-refs")
      : e.rootFollowLoopActive && o && !r.has(o)
        ? (d = "active-mismatch")
        : e.rootFollowLoopActive && o && (a.includes(o) || i === o)
          ? (d = "active-from-package")
          : s || a.length || e.packagePreferredEntries
            ? (d = "imported-available")
            : (d = "import-only"));
  const p = tbe([
      ...(t?.warnings ?? []),
      c.length ? `${c.length} Root Follow material references remain unresolved.` : null,
      d === "active-mismatch"
        ? "The active Root Follow selection does not reference a currently loaded Material Track entry."
        : null,
      t && s && !a.length
        ? "Root Follow bank imported, but no matching valid Material Track is currently available."
        : null
    ]),
    f = {
      state: d,
      hasLedger: !!t,
      stateLabel: rbe(d),
      packageLabel: t?.packageLabel ?? null,
      mode: t?.mode ?? null,
      importedAt: t?.importedAt ?? null,
      ledgerSummary: t ? GV(t) : null,
      selectedLoopId: o,
      activatedEntryId: i,
      materialEntries: e.materialEntries.length,
      rootFollowBankEntries: n.memberIds.length,
      validRootFollowBankEntries: a.length,
      packagePreferredEntries: e.packagePreferredEntries,
      importedRootFollowEntries: s,
      reconstructedLegacyEntries: l,
      unresolvedMaterialRefs: c,
      warnings: p
    };
  return { ...f, activationSummary: abe(f) };
}
function ibe(e) {
  const t = Math.max(0.024, e.buffer.duration || 0.024),
    n = Me(e.loopStartSec, 0, Math.max(0, t - 0.024)),
    r = Math.max(n + 0.024, Math.min(e.loopEndSec, t)),
    a = Me(e.sourceOffsetSec, n, Math.max(n, r - 0.002));
  if (e.mode === "flowing")
    return {
      loopStartSec: n,
      loopEndSec: r,
      sourceOffsetSec: a,
      recenterThresholdSec: Math.max(0.12, (r - n) * 0.18)
    };
  const o = Me(e.sourceWindowSec, 0.038, Math.max(0.04, Math.min(0.34, r - n))),
    i = o * 0.5,
    s = Me(a - i, n, Math.max(n, r - o)),
    l = Math.max(s + 0.024, Math.min(r, s + o));
  return {
    loopStartSec: s,
    loopEndSec: l,
    sourceOffsetSec: Me(a, s, Math.max(s, l - 0.002)),
    recenterThresholdSec: Math.max(0.022, Math.min(0.12, o * 0.42))
  };
}
function sbe(e, t) {
  return !e.source ||
    e.currentBufferId !== t.bufferId ||
    e.currentMode !== t.mode ||
    e.currentSourceOffsetSec === null ||
    e.currentLoopStartSec === null ||
    e.currentLoopEndSec === null ||
    Math.abs(e.currentLoopStartSec - t.loopStartSec) > t.recenterThresholdSec ||
    Math.abs(e.currentLoopEndSec - t.loopEndSec) > t.recenterThresholdSec
    ? !0
    : t.mode === "flowing"
      ? !1
      : Math.abs(e.currentSourceOffsetSec - t.sourceOffsetSec) > t.recenterThresholdSec;
}
class HV {
  ctx;
  outputBus;
  elasticInput;
  compressor;
  cylinders = [];
  lastElasticGainTarget = null;
  lastElasticGainTimeConstant = null;
  disposed = !1;
  constructor(t, n) {
    ((this.ctx = t),
      (this.outputBus = t.createGain()),
      (this.outputBus.gain.value = 0.72),
      (this.elasticInput = t.createGain()),
      (this.elasticInput.gain.value = 1e-4),
      this.elasticInput.connect(this.outputBus),
      (this.compressor = t.createDynamicsCompressor()),
      (this.compressor.threshold.value = -14),
      (this.compressor.knee.value = 6),
      (this.compressor.ratio.value = 6),
      (this.compressor.attack.value = 0.004),
      (this.compressor.release.value = 0.09),
      this.outputBus.connect(this.compressor),
      this.compressor.connect(n));
  }
  ensureWalzeBed() {
    if (this.cylinders.length > 0) return;
    const t = this.ctx;
    for (let n = 0; n < 4; n += 1) {
      const r = t.createGain(),
        a = t.createStereoPanner(),
        o = t.createOscillator(),
        i = t.createGain();
      ((r.gain.value = 1e-4),
        (a.pan.value = (n % 2 === 0 ? -0.12 : 0.12) * (1 + n * 0.15)),
        (o.type = "sine"),
        (o.frequency.value = 16),
        (i.gain.value = 0),
        o.connect(i),
        i.connect(r.gain),
        r.connect(a),
        a.connect(this.outputBus),
        o.start(),
        this.cylinders.push({
          source: null,
          vca: r,
          panner: a,
          lfo: o,
          lfoGain: i,
          inUse: !1,
          currentBufferId: null,
          currentLoopStartSec: null,
          currentLoopEndSec: null,
          currentSourceOffsetSec: null,
          currentMode: null,
          lastUsedAtSec: 0
        }));
    }
  }
  feuern(t) {
    if (this.disposed) return;
    this.ensureWalzeBed();
    const n = this.ctx.currentTime,
      r = Me(t.targetGain, 0, 0.22),
      a = Me(t.transportRate, 0.125, 8),
      o = Me(t.pitchRate, 0.125, 8),
      i = t.mode,
      s = ibe({
        buffer: t.buffer,
        loopStartSec: t.loopStartSec,
        loopEndSec: t.loopEndSec,
        sourceOffsetSec: t.sourceOffsetSec,
        sourceWindowSec: t.sourceWindowSec,
        mode: i
      }),
      l = i === "grainy" ? o : a;
    let c = this.cylinders.find((f) => f.currentBufferId === t.bufferId && f.currentMode === i);
    (c ||
      (c =
        this.cylinders.find((f) => !f.inUse) ??
        this.cylinders.reduce((f, b) => (b.lastUsedAtSec < f.lastUsedAtSec ? b : f))),
      sbe(c, {
        bufferId: t.bufferId,
        mode: i,
        sourceOffsetSec: s.sourceOffsetSec,
        loopStartSec: s.loopStartSec,
        loopEndSec: s.loopEndSec,
        recenterThresholdSec: s.recenterThresholdSec
      })
        ? this.replaceBand(c, {
            buffer: t.buffer,
            bufferId: t.bufferId,
            loopStartSec: s.loopStartSec,
            loopEndSec: s.loopEndSec,
            sourceOffsetSec: s.sourceOffsetSec,
            playbackRate: l,
            mode: i,
            startAtSec: t.startAtSec
          })
        : c.source &&
          ((c.source.loopStart = s.loopStartSec),
          (c.source.loopEnd = s.loopEndSec),
          (c.currentLoopStartSec = s.loopStartSec),
          (c.currentLoopEndSec = s.loopEndSec),
          (c.currentSourceOffsetSec = s.sourceOffsetSec)),
      (c.inUse = !0),
      (c.lastUsedAtSec = n),
      c.source &&
        (c.source.playbackRate.cancelScheduledValues(n),
        c.source.playbackRate.setTargetAtTime(l, n, i === "grainy" ? 0.018 : 0.045)));
    const d = i === "grainy" && !!t.grainFrequencyHz && t.grainFrequencyHz > 0,
      p = Me(t.lfoModulationDepth ?? 0.85, 0, 1);
    if (
      (c.vca.gain.cancelScheduledValues(n),
      c.lfoGain.gain.cancelScheduledValues(n),
      c.lfo.frequency.cancelScheduledValues(n),
      d)
    ) {
      const f = Math.max(1e-4, r * (1 - p * 0.5)),
        b = r * p * 0.5;
      (c.vca.gain.setTargetAtTime(f, n, 0.022),
        c.lfo.frequency.setTargetAtTime(Me(t.grainFrequencyHz ?? 18, 0.5, 80), n, 0.02),
        c.lfoGain.gain.setTargetAtTime(b, n, 0.02));
    } else
      (c.vca.gain.setTargetAtTime(Math.max(1e-4, r), n, 0.055),
        c.lfoGain.gain.setTargetAtTime(0, n, 0.055));
  }
  drosselnWalzeBedOnly() {
    if (this.disposed) return;
    let t = -1;
    for (const n of this.cylinders) {
      if (!n.inUse) continue;
      if (t < 0) t = this.ctx.currentTime;
      (n.vca.gain.cancelScheduledValues(t),
        n.lfoGain.gain.cancelScheduledValues(t),
        n.vca.gain.setTargetAtTime(1e-4, t, 0.06),
        n.lfoGain.gain.setTargetAtTime(0, t, 0.06),
        (n.inUse = !1),
        (n.lastUsedAtSec = t));
    }
  }
  getElasticDestination() {
    return this.elasticInput;
  }
  setElasticGain(t, n = 0.035) {
    if (this.disposed) return;
    const r = Me(t, 0, 0.22),
      a = Math.max(0.008, n);
    if (this.lastElasticGainTarget === r && this.lastElasticGainTimeConstant === a) return;
    const o = this.ctx.currentTime;
    (this.elasticInput.gain.cancelScheduledValues(o),
      this.elasticInput.gain.setTargetAtTime(r, o, a),
      (this.lastElasticGainTarget = r),
      (this.lastElasticGainTimeConstant = a));
  }
  drosseln() {
    if (this.disposed) return;
    const t = this.ctx.currentTime;
    (this.elasticInput.gain.cancelScheduledValues(t),
      this.elasticInput.gain.setTargetAtTime(1e-4, t, 0.08),
      (this.lastElasticGainTarget = null),
      (this.lastElasticGainTimeConstant = null));
    for (const n of this.cylinders)
      (n.vca.gain.cancelScheduledValues(t),
        n.lfoGain.gain.cancelScheduledValues(t),
        n.vca.gain.setTargetAtTime(1e-4, t, 0.08),
        n.lfoGain.gain.setTargetAtTime(0, t, 0.08),
        (n.inUse = !1),
        (n.lastUsedAtSec = t));
  }
  dispose() {
    if (!this.disposed) {
      (this.drosseln(), (this.disposed = !0));
      for (const t of this.cylinders) {
        try {
          t.source?.stop(this.ctx.currentTime + 0.03);
        } catch {}
        try {
          t.source?.disconnect();
        } catch {}
        try {
          t.lfo.stop(this.ctx.currentTime + 0.03);
        } catch {}
        try {
          t.lfo.disconnect();
        } catch {}
        try {
          t.lfoGain.disconnect();
        } catch {}
        try {
          t.vca.disconnect();
        } catch {}
        try {
          t.panner.disconnect();
        } catch {}
        ((t.source = null),
          (t.currentBufferId = null),
          (t.currentLoopStartSec = null),
          (t.currentLoopEndSec = null),
          (t.currentSourceOffsetSec = null),
          (t.currentMode = null),
          (t.inUse = !1));
      }
      try {
        this.elasticInput.disconnect();
      } catch {}
      try {
        this.outputBus.disconnect();
      } catch {}
      try {
        this.compressor.disconnect();
      } catch {}
    }
  }
  replaceBand(t, n) {
    const r = this.ctx.currentTime;
    if (t.source) {
      const i = t.source;
      try {
        i.stop(r + 0.055);
      } catch {}
      i.onended = () => {
        try {
          i.disconnect();
        } catch {}
      };
    }
    const a = this.ctx.createBufferSource();
    ((a.buffer = n.buffer),
      (a.loop = !0),
      (a.loopStart = n.loopStartSec),
      (a.loopEnd = n.loopEndSec),
      (a.playbackRate.value = n.playbackRate),
      a.connect(t.vca));
    const o = Math.max(r + 0.008, n.startAtSec);
    (a.start(o, n.sourceOffsetSec),
      (t.source = a),
      (t.currentBufferId = n.bufferId),
      (t.currentLoopStartSec = n.loopStartSec),
      (t.currentLoopEndSec = n.loopEndSec),
      (t.currentSourceOffsetSec = n.sourceOffsetSec),
      (t.currentMode = n.mode));
  }
}
const xy = new Map(),
  lM = new Set();
function v3(e, t) {
  const n = xy.get(e);
  if (n && !n.disposed) return n;
  n?.disposed && (xy.delete(e), lM.delete(n));
  const r = new HV(e, t);
  return (xy.set(e, r), lM.add(r), r);
}
function lbe(e) {
  return xy.get(e) ?? null;
}
let cM = null,
  uM = null,
  VV = null,
  dM = null,
  WV = null;
function qV() {
  return cM !== null || uM !== null;
}
function ube() {
  return dM !== null;
}
function x3(e, t = null) {
  ((dM = e), (WV = t));
}
async function dbe(e) {
  return dM ? dM(e) : { owned: !1, reason: "native-resident-state-disabled" };
}
async function M3(e) {
  if (e.length === 0) return [];
  if (uM) return uM(e);
  if (!cM) return e.map(() => ({ owned: !1, reason: "native-material-disabled" }));
  const t = [];
  for (const n of e) t.push(await cM(n));
  return t;
}
function mbe() {
  (WV?.(), VV?.());
}
function rs(e) {
  const t = Math.max(0.001, Number.isFinite(e.stepSec) ? e.stepSec : 0.024),
    n = Number.isFinite(e.transportAnchor) ? e.transportAnchor : 0,
    r = Number.isFinite(e.earliestStart) ? e.earliestStart : n;
  if (r <= n) return n;
  const a = Math.ceil((r - n) / t - 1e-9);
  return n + Math.max(0, a) * t;
}
function QV(e) {
  const t = Me(Number.isFinite(e.rawHz) ? e.rawHz : 110, 27.5, 3520),
    n = Number.isFinite(e.previousHz ?? NaN) ? Me(Number(e.previousHz), 27.5, 3520) : null;
  if (n === null) return t;
  const r = Math.max(0.001, Number.isFinite(e.stepSec) ? e.stepSec : 0.024),
    a = Math.max(
      0.006,
      Number.isFinite(e.timeConstantSec ?? NaN) ? Number(e.timeConstantSec) : 0.032
    ),
    o = Me(1 - Math.exp(-r / a), 0.08, 0.82);
  return Me(n + (t - n) * o, 27.5, 3520);
}
const pbe = 1;
function w3(e, t) {
  if (!Number.isFinite(e) || !Number.isFinite(t) || t <= 0) return 0;
  const n = e % t;
  return n < 0 ? n + t : n;
}
function R3(e) {
  const t = Math.max(0.01, e.loopEndSec - e.loopStartSec),
    n = Math.max(0.001, e.desiredLoopDurationSec),
    r = Math.max(0, Math.min(e.windowDurationSec, n > 0 ? Math.max(e.windowDurationSec, 0) : 0));
  if (r <= 0.006 || t <= 0.008) return null;
  const a = Me(Number.isFinite(e.rawTargetHz) ? e.rawTargetHz : 110, 27.5, 3520),
    o = QV({ previousHz: e.previousSmoothedRootHz, rawHz: a, stepSec: e.stepSec }),
    i = Number.isFinite(e.entryRootHz ?? NaN)
      ? Math.max(1, Number(e.entryRootHz))
      : Number.isFinite(e.sessionAnchorHz ?? NaN)
        ? Math.max(1, Number(e.sessionAnchorHz))
        : Math.max(1, o),
    s = UF({ targetHz: o, anchorHz: i }),
    l = e.mode === "fragment" ? "fragment" : "base",
    c = [];
  if (e.mode === "flowing") {
    const d = w3(
        __XenLiveTempo.warpElapsed(e.windowStartSec, e.transportAnchorSec, e.liveTempoBpm),
        n
      ),
      p = Me(d / n, 0, 1),
      f = e.loopStartSec + t * p,
      b = Math.max(0.018, t * (r / n) + 0.012),
      g = Math.max(e.loopStartSec, Math.min(e.loopEndSec - 0.02, f)),
      y = Math.min(t, b),
      x = XP({
        buffer: e.buffer,
        sourceEndSec: e.loopEndSec,
        currentTime: e.currentTimeSec,
        noteStart: e.windowStartSec,
        noteEnd: e.windowStartSec + r,
        nominalDur: r,
        safeOffsetSec: g,
        sliceDurationSec: y,
        playbackRate: s.elasticRate,
        quality: l,
        tuning: e.tuning,
        minimumScheduleLeadSec: e.minimumScheduleLeadSec
      });
    c.push({
      noteStartSec: e.windowStartSec,
      noteEndSec: e.windowStartSec + r,
      sourceOffsetSec: g,
      sourceDurationSec: y,
      elastic: x
    });
  } else {
    let d = r,
      p = e.windowStartSec,
      f = w3(__XenLiveTempo.warpElapsed(e.windowStartSec, e.transportAnchorSec, e.liveTempoBpm), n),
      b = 0;
    for (; d > 0.006 && b < 32;) {
      b += 1;
      const g = Me(f, 0, n),
        y = Math.max(0.006, n - g),
        x = Math.min(d, y),
        A = Me(g / n, 0, 1),
        M = e.loopStartSec + t * A,
        v = Math.max(0.008, t - t * A),
        w = Math.max(0.008, Math.min(v, t * (x / n))),
        R = XP({
          buffer: e.buffer,
          sourceEndSec: e.loopEndSec,
          currentTime: e.currentTimeSec,
          noteStart: p,
          noteEnd: p + x,
          nominalDur: x,
          safeOffsetSec: M,
          sliceDurationSec: w,
          playbackRate: s.elasticRate,
          quality: l,
          tuning: e.tuning,
          minimumScheduleLeadSec: 0.006
        });
      (c.push({
        noteStartSec: p,
        noteEndSec: p + x,
        sourceOffsetSec: M,
        sourceDurationSec: w,
        elastic: R
      }),
        (d -= x),
        (p += x),
        (f = 0));
    }
    if (d > 0.006) return null;
  }
  return {
    version: pbe,
    mode: e.mode,
    quality: l,
    windowStartSec: e.windowStartSec,
    windowDurationSec: r,
    transportAnchorSec: e.transportAnchorSec,
    desiredLoopDurationSec: n,
    loopStartSec: e.loopStartSec,
    loopEndSec: e.loopEndSec,
    targetHz: o,
    rawTargetHz: a,
    anchorHz: i,
    playbackRate: s.elasticRate,
    nextSmoothedRootHz: o,
    nextSessionAnchorHz: i,
    stepSec: e.stepSec,
    minimumScheduleLeadSec: e.minimumScheduleLeadSec,
    crisis: e.crisis,
    impulse: e.impulse,
    routing: { masterRole: "rhythm", auxDomains: ["forge"] },
    slices: c
  };
}
function oy(e) {
  for (const t of e.plan.slices)
    c6({
      ctx: e.ctx,
      destination: e.destination,
      buffer: e.buffer,
      plan: t.elastic,
      noteEnd: t.noteEndSec,
      registerNode: e.registerNode,
      registerGrain: e.registerGrain,
      pressureSource: "root-follow-material-grain"
    });
}
const C3 = new WeakMap(),
  mM = new Set();
function hbe(e, t, n) {
  let r = C3.get(e);
  if (!r || r.forgeSend !== t || r.walze.disposed) {
    if (r) {
      r.walze.dispose();
      try {
        r.gain.disconnect();
      } catch {}
      mM.delete(r);
    }
    const a = e.createGain();
    ((a.gain.value = Math.max(1e-4, n)), a.connect(t));
    const o = new HV(e, a);
    ((r = { ctx: e, forgeSend: t, gain: a, walze: o }), C3.set(e, r), mM.add(r));
  }
  return (
    r.gain.gain.cancelScheduledValues(e.currentTime),
    r.gain.gain.setTargetAtTime(Math.max(1e-4, n), e.currentTime, 0.018),
    r.walze.drosselnWalzeBedOnly(),
    r.walze.setElasticGain(Math.max(1e-4, Math.min(0.32, n * 0.92)), 0.038),
    r
  );
}
function k3(e) {
  if (!e.forgeSend) return;
  const t = hbe(e.ctx, e.forgeSend, e.volume);
  oy({
    ctx: e.ctx,
    destination: t.walze.getElasticDestination(),
    buffer: e.buffer,
    plan: e.plan,
    registerNode: e.registerNode
  });
}
function gbe(e, t, n) {
  return Math.max(t, Math.min(n, e));
}
function vg(e) {
  const t =
      e.loaded.baseHz && e.loaded.baseHz > 24
        ? e.loaded.baseHz
        : e.openMusicalPitch
          ? 220
          : (e.fallbackHz ?? null),
    n = t
      ? e.openMusicalPitch
        ? e.targetHz / t
        : gbe(e.targetHz / t, e.minRate ?? 0.125, e.maxRate ?? 8)
      : 1,
    r = e.loaded.tempoPitchLinked !== !1,
    a =
      !r && (e.loaded.playbackDurationSec ?? null) != null
        ? Math.max(0.02, e.loaded.playbackDurationSec)
        : (e.requestedDurationSec ?? e.loaded.buffer.duration / n),
    o = r ? e.loaded.buffer.duration / n : Math.max(0.02, a);
  return {
    playbackRate: n,
    naturalDurationSec: o,
    targetDurationSec: Math.max(0.02, a),
    shouldLoop: !r
  };
}
function bbe(e) {
  const {
      buffer: t,
      noteStart: n,
      noteDuration: r,
      segmentStart: a,
      segmentEnd: o,
      safeOffsetSec: i,
      sliceDurationSec: s,
      basePlaybackRate: l,
      localField: c,
      quality: d,
      mode: p,
      tuning: f = null
    } = e,
    b = Math.max(0, o - a);
  if (b <= 1e-4 || r <= 0.006 || s <= 0.006) return null;
  const g = e.pitchCurves ?? [c, e.pitchEnvelope].map((B) => XF(B)).filter((B) => B !== null),
    y = i6({
      bufferDuration: t.duration,
      noteStart: n,
      noteDuration: r,
      safeOffsetSec: i,
      sliceDurationSec: s,
      basePlaybackRate: l,
      pitchCurves: g,
      quality: d,
      mode: p,
      tuning: f
    }),
    {
      grainDurOut: x,
      grainSpacing: A,
      jitterRatio: M,
      maxGrains: v,
      scheduleSpacing: w,
      sourceStart: R,
      sourceEnd: k
    } = y,
    I = k - R,
    E = Math.max(0, e.nextGrainIndex ?? 0, Math.ceil((a - n - 1e-7) / w)),
    F = (B, O, T, _) =>
      KF({ buffer: t, requestedSec: B, minSec: O, maxSec: T, searchRadiusSec: _ }),
    L = [];
  for (let B = E; L.length < v + 1; B++) {
    const O = n + B * w;
    if (O >= o - 1e-7 || O >= n + r - 0.003) break;
    const T = {
      index: 0,
      when: 0,
      elasticRate: 0,
      srcStart: 0,
      actualGrainOut: 0,
      bufferDurationArg: 0
    };
    if (!_ne(y, B, T, F)) break;
    L.push(T);
  }
  return {
    segmentDuration: b,
    grainDurOut: x,
    grainSpacing: A,
    jitterRatio: M,
    rawGrainCount: Math.ceil(b / w),
    maxGrains: v,
    grainCount: L.length,
    scheduleSpacing: w,
    sourceStart: R,
    sourceEnd: k,
    usableSlice: I,
    grains: L
  };
}
const NI = new WeakMap();
function Sbe(e) {
  const {
      ctx: t,
      destination: n,
      registerNode: r,
      buffer: a,
      noteStart: o,
      noteDuration: i,
      segmentStart: s,
      segmentEnd: l,
      safeOffsetSec: c,
      sliceDurationSec: d,
      basePlaybackRate: p,
      localField: f,
      trackPan: b,
      quality: g,
      mode: y,
      tuning: x = null
    } = e,
    A = e.sampleOwner?.tokenRef ?? n,
    M = e.sampleOwner?.tokenRef.current ?? null;
  let v = NI.get(A);
  (!v || v.ctx !== t || v.destination !== n || v.token !== M) &&
    ((v = { ctx: t, destination: n, token: M, sessions: new Map() }), NI.set(A, v));
  const w = v.sessions;
  for (const [T, _] of w) _.end < t.currentTime && w.delete(T);
  const R = `${e.noteId ?? "sample"}@${o}`;
  let k = w.get(R);
  const I = k?.noteDuration ?? i;
  if (!k) {
    const T = Yne([e.volumeEnvelope, f]);
    ((k = {
      output: null,
      end: o + i + 0.05,
      tuning: x,
      quality: g,
      mode: y,
      pitchCurves: [f, e.pitchEnvelope].map((_) => XF(_)).filter((_) => _ !== null),
      gainFields: T,
      gainAt: (_) => Jne(T, _),
      gainCurve: new Float32Array($P.length),
      nextGrainIndex: 0,
      noteDuration: i,
      buffer: a,
      pan: Me(b, -1, 1)
    }),
      w.set(R, k));
  }
  const E = i6({
      noteStart: o,
      noteDuration: I,
      safeOffsetSec: c,
      sliceDurationSec: d,
      bufferDuration: a.duration,
      basePlaybackRate: p,
      pitchCurves: k.pitchCurves,
      quality: k.quality,
      mode: k.mode,
      tuning: k.tuning
    }),
    F = bbe({
      buffer: a,
      noteStart: o,
      noteDuration: I,
      segmentStart: s,
      segmentEnd: l,
      safeOffsetSec: c,
      sliceDurationSec: d,
      basePlaybackRate: p,
      localField: f,
      pitchEnvelope: e.pitchEnvelope,
      pitchCurves: k.pitchCurves,
      nextGrainIndex: k.nextGrainIndex,
      quality: k.quality,
      mode: k.mode,
      tuning: k.tuning
    });
  if (!F || F.grains.length === 0) return;
  if (!k.output) {
    const T = t.createStereoPanner();
    (T.pan.setValueAtTime(k.pan, s),
      T.connect(n),
      (k.output = T),
      r({ node: T, cleanupDelayMs: Math.max(300, (k.end - t.currentTime + 0.1) * 1e3) }));
  }
  const L = k.gainAt,
    B = k.gainCurve;
  let O = 0;
  for (const T of F.grains) {
    if (T.index < k.nextGrainIndex) continue;
    k.nextGrainIndex = T.index + 1;
    if (T.when < t.currentTime + 0.006) {
      fr("rfl-sample-late-grain-dropped", 1);
      continue;
    }
    const _ = t.createBufferSource();
    ((_.buffer = a), _.playbackRate.setValueAtTime(T.elasticRate, T.when));
    const G = t.createGain();
    (zne(B, T, E, e.peak, e.fadeInSec, e.fadeOutSec, L),
      G.gain.setValueCurveAtTime(B, T.when, T.actualGrainOut),
      _.connect(G),
      G.connect(k.output),
      _.start(T.when, T.srcStart, T.bufferDurationArg),
      _.stop(T.when + T.actualGrainOut + 0.002));
    const j = Math.max(300, (T.when + T.actualGrainOut - t.currentTime + 0.1) * 1e3);
    (e.registerGrain
      ? e.registerGrain({ source: _, auxiliaries: [G], cleanupDelayMs: j })
      : (r({ node: _ }), r({ node: G, cleanupDelayMs: j })),
      (O += 1));
  }
  O > 0 &&
    (ea("root-follow-sample-grain", "buffer-source-start", O),
    ea("root-follow-sample-grain", "gain-node-create", O));
}
function vbe(e) {
  const {
      ctx: t,
      destination: n,
      registerNode: r,
      resolved: a,
      noteStart: o,
      noteDuration: i,
      baseFrequency: s,
      targetFrequency: l,
      trackPan: c,
      noteClass: d,
      materialAnchorHz: p = null,
      sampleOffsetSec: f = null,
      samplePlaybackDurationSec: b = null,
      localField: g = null,
      renderStart: y = null,
      renderEnd: x = null,
      granulationMode: A,
      granularQualityMode: M,
      granularTuning: v = null
    } = e,
    w = Math.max(o, t.currentTime, Number.isFinite(y ?? NaN) ? Number(y) : o),
    R = Math.min(o + i, Number.isFinite(x ?? NaN) ? Number(x) : o + i);
  if (R <= w + 0.004) return;
  const k = Math.max(1, p ?? a.baseHz ?? s),
    I = Number.isFinite(f ?? NaN) ? Math.max(0, Number(f)) : 0,
    E = Me(I, 0, Math.max(0, a.buffer.duration - 0.012)),
    F = Math.max(0.006, a.buffer.duration - E),
    L = Number.isFinite(b ?? NaN) ? Math.max(0.006, Number(b)) : null,
    B = Math.max(0.006, Math.min(F, L ?? a.playbackDurationSec ?? F)),
    O = vg({
      loaded: a,
      targetHz: l,
      minRate: 0.125,
      maxRate: 8,
      fallbackHz: k,
      requestedDurationSec: i
    }),
    T = Me(l / k, 0.125, 8) || O.playbackRate,
    _ = d === "material-fragment" ? "fragment" : M;
  Sbe({
    ctx: t,
    destination: n,
    registerNode: r,
    registerGrain: e.registerGrain,
    sampleOwner: e.sampleOwner,
    buffer: a.buffer,
    noteId: e.noteId,
    noteStart: o,
    noteDuration: i,
    segmentStart: w,
    segmentEnd: R,
    safeOffsetSec: E,
    sliceDurationSec: B,
    basePlaybackRate: e.materialPitchMode === "source-fixed" ? 1 : T,
    peak: Math.max(0, e.peak ?? 1),
    fadeInSec: e.fadeInSec ?? 0,
    fadeOutSec: e.fadeOutSec ?? 0,
    volumeEnvelope: a.volumeEnvelope,
    pitchEnvelope: a.pitchEnvelope,
    localField: g,
    trackPan: c,
    quality: _,
    mode: A,
    tuning: v
  });
}
function Abe() {
  const e = P.useRef(new Map()),
    t = P.useRef(null),
    n = P.useRef(0),
    r = P.useRef(null),
    a = P.useRef(new Set()),
    o = P.useRef(new Map());
  return {
    cacheRef: e,
    gainRef: t,
    tokenRef: n,
    timerRef: r,
    activeNodesRef: a,
    activeSynthVoicesRef: o
  };
} // F3.56.49 WORK: RFL owns its retiring graph; a new gate never reuses the old bus.
function __f49HoldParam(param, time) {
  /* RFL-SOFT: cancelAndHoldAtTime(ctx.currentTime) used to be called here. currentTime is BEHIND the audio thread's render position, so a running ramp was rewound by that difference: an audible
    gain step, measured as the click that appears exactly when the Root-Follow gate closes (8-10 clicks in 16 exits; none with this value-based hold; PCM measurement in docs/RFL_MESSUNG_2026-11-13.md).
    Reading the current value and holding it from `time` has no rewind (and is what Firefox, without cancelAndHoldAtTime, always did). */
  const value = param.value;
  param.cancelScheduledValues(time);
  param.setValueAtTime(value, time);
}
function __f49SetRFLVolume(refs, ctx, value) {
  const bus = refs.gainRef.current;
  if (!bus || bus.context !== ctx || ctx.state === "closed") return;
  const target = Number.isFinite(value) ? Math.max(0, value) : 0,
    at = ctx.currentTime;
  if (bus.__f49VolumeTarget === target) return;
  bus.__f49VolumeTarget = target;
  // Until the first audible window is planned, retain only the requested level.
  // An eager fade would already be partway open when the first sample/voice starts.
  if (bus.__f49BoundaryPending) return;
  __f49HoldParam(bus.gain, at);
  bus.gain.setTargetAtTime(target, at, 0.018);
}
// Root Follow: start the gate attack at the FIRST scheduled sound, not at graph construction.
// All subsequent slice/window scheduling and the independently retiring graph stay unchanged.
function __f49ArmRFLBoundaryAttack(refs, ctx, firstWindowStartSec) {
  const bus = refs.gainRef.current;
  if (!bus || !bus.__f49BoundaryPending || bus.context !== ctx || ctx.state === "closed")
    return false;
  bus.__f49BoundaryPending = false;
  const now = ctx.currentTime;
  const start = Math.max(now, Number.isFinite(firstWindowStartSec) ? firstWindowStartSec : now);
  const target = Math.max(0, Number(bus.__f49VolumeTarget) || 0);
  bus.gain.cancelScheduledValues(now);
  bus.gain.setValueAtTime(0, now);
  if (start > now) bus.gain.setValueAtTime(0, start);
  bus.gain.linearRampToValueAtTime(target, start + 0.045);
  return true;
}
function __f49AllowRFLProbe(refs, ctx, kind) {
  const now = ctx.currentTime,
    slots = refs.__f49ProbeTimes ?? (refs.__f49ProbeTimes = Object.create(null));
  const last = slots[kind];
  if (last !== undefined && now >= last && now - last < 0.25) return false;
  slots[kind] = now;
  return true;
}
/* RFL-SOFT: tunables of the soft stop (functions, so that probe builds can override them): grace before the gate closes, fade length, and whether the parallel paths (beds, Forge send) fade with the bus */
function __xenRflLeaveGraceMs() {
  return 150;
}
function __xenRflStopFadeSec() {
  return 0.06;
}
function __xenRflFadeParallel() {
  return true;
}
function __f49FadeAndRelease(bus, seconds, release, lead = 0) {
  const ctx = bus?.context;
  if (!bus || ctx.state !== "running") {
    release();
    return;
  }
  /* ML-DRAG-CLICK-01 (lead): ctx.currentTime is BEHIND the audio thread's render position; a ramp that starts "now" has already run for that difference when it is rendered = a gain step (click).
    Callers that fade a bus that is sounding loudly pass a lead so that the ramp starts in the future. Default 0 = unchanged for every other caller. */
  const at = ctx.currentTime + lead;
  try {
    __f49HoldParam(bus.gain, at);
    bus.gain.linearRampToValueAtTime(0, at + seconds);
  } catch {
    release();
    return;
  }
  const wallDeadline = Date.now() + 300;
  const afterFade = () => {
    if (ctx.state === "running" && ctx.currentTime < at + seconds && Date.now() < wallDeadline) {
      setTimeout(afterFade, 12);
      return;
    }
    release();
  };
  setTimeout(afterFade, Math.ceil((seconds + lead + 0.012) * 1000));
}
function __f49MaterialLevel(gain, ctx, value) {
  if (gain.context !== ctx || ctx.state === "closed") return;
  const target = Number.isFinite(value) ? Math.max(0, value) : 0,
    now = ctx.currentTime;
  if (gain.__f49StartAt > now) {
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.setValueAtTime(0, gain.__f49StartAt);
    gain.gain.linearRampToValueAtTime(target, gain.__f49StartAt + 0.006);
    return;
  }
  __xenSmoothMixParam(gain.gain, target, ctx);
}
function __f49StopRFL(refs) {
  // Invalidate async renders before detaching anything. Stop the clock now, fade audio next.
  refs.tokenRef.current += 1;
  if (refs.timerRef.current !== null) {
    window.clearTimeout(refs.timerRef.current);
    refs.timerRef.current = null;
  }
  const bus = refs.gainRef.current,
    ctx = bus?.context;
  const nodes = refs.activeNodesRef.current,
    voices = refs.activeSynthVoicesRef.current;
  refs.gainRef.current = null;
  refs.activeNodesRef.current = new Set();
  refs.activeSynthVoicesRef.current = new Map();
  delete refs.__f49ProbeTimes;
  const janitor = I3.get(nodes);
  if (janitor) {
    __xenRFLJanitorCancel(janitor);
    for (const record of janitor.records.values()) record.cleaned = true;
    janitor.records.clear();
    I3.delete(nodes);
  }
  NI.delete(refs.tokenRef);
  const banks = s4.get(refs.tokenRef);
  s4.delete(refs.tokenRef);
  const residents = [];
  for (const job of WP)
    if (job.refs === refs) {
      if (su.get(refs) === job) su.delete(refs);
      residents.push(job);
    }
  const beds = [];
  if (ctx)
    for (const bed of lM)
      if (bed.ctx === ctx) {
        beds.push(bed);
        lM.delete(bed);
        if (xy.get(ctx) === bed) xy.delete(ctx);
      }
  const sends = [];
  if (ctx)
    for (const send of mM)
      if (send.ctx === ctx) {
        sends.push(send);
        mM.delete(send);
        if (C3.get(ctx) === send) C3.delete(ctx);
      }
  // Native owners have their own generation protocol and must receive stop immediately.
  mbe();
  const retire = () => {
    for (const node of nodes) {
      try {
        if (typeof node.stop === "function") node.stop();
      } catch {}
      try {
        node.disconnect();
      } catch {}
    }
    nodes.clear();
    voices.clear();
    for (const job of residents) job.dispose();
    if (banks) for (const bank of banks.banks.values()) bank.dispose();
    for (const bed of beds) bed.dispose();
    for (const send of sends) {
      send.walze.dispose();
      try {
        send.gain.disconnect();
      } catch {}
    }
    try {
      bus?.__f49DCGuard?.disconnect();
    } catch {}
    try {
      bus?.disconnect();
    } catch {}
  };
  // A timer delay is a resource-release deadline, not an audio fade. Web Audio owns the ramp.
  const fadeSec = __xenRflStopFadeSec();
  /* RFL-SOFT: beds and the Forge send are parallel to the bus; they used to be cut by disconnect() when the 22 ms bus fade had ended. They now fade over the same time. */
  if (ctx && bus && __xenRflFadeParallel()) {
    const at = ctx.currentTime,
      gains = [];
    for (const bed of beds) gains.push(bed.outputBus.gain);
    for (const send of sends) {
      gains.push(send.gain.gain);
      gains.push(send.walze.outputBus.gain);
    }
    for (const g of gains) {
      try {
        __f49HoldParam(g, at);
        g.linearRampToValueAtTime(0, at + fadeSec);
      } catch {}
    }
  }
  __f49FadeAndRelease(bus, fadeSec, retire);
}
function __f49RegisterRFLNode({ refs, node, cleanupDelayMs = 2000 }) {
  const owner = refs.activeNodesRef.current;
  owner.add(node);
  let janitor = I3.get(owner);
  if (!janitor) {
    janitor = { records: new Map(), timer: null };
    I3.set(owner, janitor);
  }
  const ctx = node.context,
    delay = Number.isFinite(cleanupDelayMs) ? Math.max(0, cleanupDelayMs) : 2000;
  const record = {
    refs,
    owner,
    source: node,
    nodes: [node],
    context: ctx,
    deadlineAudioSec: ctx.currentTime + delay / 1000,
    cleaned: false
  };
  janitor.records.set(node, record);
  if (typeof node.start === "function") node.onended = () => JV(janitor, record);
  ZV(janitor);
}
function __f49ReleaseJanitorRecord(janitor, record) {
  if (record.cleaned) return;
  record.cleaned = true;
  janitor.records.delete(record.source);
  const owner = record.owner ?? record.refs.activeNodesRef.current;
  for (const node of record.nodes) {
    owner.delete(node);
    try {
      node.disconnect();
    } catch {}
  }
}
