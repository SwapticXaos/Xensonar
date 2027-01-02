/**
 * Instrument Timing, Admission Control & Grain Alignment
 *
 * Part 1 of the instrument timing runtime (split with 05b_recipe_zip_and_export_runtime.js).
 * Owns voice admission limits, tempo-warp alignment, particle bank templates, and grain source synchronization.
 */
/** Name of the package, or the default. */
function vw(/** @type {unknown} */ e) {
  return (typeof e == "string" ? e.trim() : "") || GP;
}
/* Who can import the older JSON package, and a file that waits until somebody can. */
const /** @type {{ importWorkspacePackageFile(file: File, mode: import('../../ts/runtime/packageStation').ImportMode): void }[]} */ Bd = [],
  /** @type {any[]} */ x0 = [];
let /** @type {{ file: File; mode: import('../../ts/runtime/packageStation').ImportMode } | null} */ HP = null;
function V0() {
  return Bd.length ? Bd[Bd.length - 1] : null;
}
/** @param {{ packageLabel?: string; selection?: import('../../ts/runtime/packageStation').ArchiveSelection }} e */
async function Ute(e) {
  const station = __xenPackageStation4();
  station.configure({
    trace: __XenPackageExportTraceP315,
    flush: __xenFlushWorkspace4,
    capture: __xenCaptureWorkspace4
  });
  return station.prepare({ packageLabel: vw(e?.packageLabel), selection: e?.selection });
}
/** false: nobody can import it yet, it waits. @param {File} e @param {import('../../ts/runtime/packageStation').ImportMode} t */
function Kte(e, t) {
  const n = V0();
  return n ? (n.importWorkspacePackageFile(e, t), !0) : ((HP = { file: e, mode: t }), !1);
}
const n4 = "replace";
function r4({ side: e }) {
  return u.jsxs("svg", {
    width: "20",
    height: "28",
    viewBox: "0 0 20 28",
    fill: "none",
    "aria-hidden": "true",
    className: "text-sky-300",
    style: { transform: e === "left" ? "scaleX(-1)" : void 0 },
    children: [
      u.jsx("path", {
        d: "M5 4 C8.5 8.5, 8.5 19.5, 5 24",
        stroke: "currentColor",
        strokeWidth: "2.2",
        strokeLinecap: "round"
      }),
      u.jsx("path", {
        d: "M9.5 2.5 C14.5 8, 14.5 20, 9.5 25.5",
        stroke: "currentColor",
        strokeWidth: "2.2",
        strokeLinecap: "round"
      })
    ]
  });
}
function Xte() {
  return u.jsxs("svg", {
    width: "30",
    height: "30",
    viewBox: "0 0 32 32",
    fill: "none",
    "aria-hidden": "true",
    className: "drop-shadow-sm",
    children: [
      u.jsx("path", {
        d: "M7 23.5h18",
        stroke: "currentColor",
        strokeWidth: "2.4",
        strokeLinecap: "round"
      }),
      u.jsx("path", {
        d: "M9.5 20.5v4.2c0 1.2.9 2.1 2.1 2.1h8.8c1.2 0 2.1-.9 2.1-2.1v-4.2",
        stroke: "currentColor",
        strokeWidth: "2.2",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }),
      u.jsx("path", {
        d: "M16 20.5V5.8",
        stroke: "currentColor",
        strokeWidth: "2.6",
        strokeLinecap: "round"
      }),
      u.jsx("path", {
        d: "M10.9 10.9 16 5.8l5.1 5.1",
        stroke: "currentColor",
        strokeWidth: "2.6",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }),
      u.jsx("circle", {
        cx: "16",
        cy: "16",
        r: "11.6",
        stroke: "currentColor",
        strokeWidth: "1.2",
        opacity: "0.22"
      })
    ]
  });
}
function Yte() {
  return u.jsxs("svg", {
    width: "30",
    height: "30",
    viewBox: "0 0 32 32",
    fill: "none",
    "aria-hidden": "true",
    className: "drop-shadow-sm",
    children: [
      u.jsx("path", {
        d: "M7 23.5h18",
        stroke: "currentColor",
        strokeWidth: "2.4",
        strokeLinecap: "round"
      }),
      u.jsx("path", {
        d: "M9.5 20.5v4.2c0 1.2.9 2.1 2.1 2.1h8.8c1.2 0 2.1-.9 2.1-2.1v-4.2",
        stroke: "currentColor",
        strokeWidth: "2.2",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }),
      u.jsx("path", {
        d: "M16 5.8v14.7",
        stroke: "currentColor",
        strokeWidth: "2.6",
        strokeLinecap: "round"
      }),
      u.jsx("path", {
        d: "M21.1 15.4 16 20.5l-5.1-5.1",
        stroke: "currentColor",
        strokeWidth: "2.6",
        strokeLinecap: "round",
        strokeLinejoin: "round"
      }),
      u.jsx("circle", {
        cx: "16",
        cy: "16",
        r: "11.6",
        stroke: "currentColor",
        strokeWidth: "1.2",
        opacity: "0.22"
      })
    ]
  });
}
/** Bytes in words. */
function Jte(/** @type {any} */ e) {
  return !Number.isFinite(e) || e <= 0
    ? "0 B"
    : e < 1024
      ? `${e} B`
      : e < 1024 * 1024
        ? `${(e / 1024).toFixed(1)} KB`
        : e < 1024 * 1024 * 1024
          ? `${(e / (1024 * 1024)).toFixed(2)} MB`
          : `${(e / (1024 * 1024 * 1024)).toFixed(2)} GB`;
} /* ARCHIVE-01: the Package Station inventory uses the same category scope as export. */
/* Archive actions always call the library owner. Embedded composition copies
   are neither rewritten nor pruned when their library origin is removed. */
function __xenConfirmArchiveOwnerRemoval(/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) {
  if (typeof document === "undefined" || typeof HTMLDialogElement === "undefined")
    return Promise.resolve(false);
  return new Promise((resolve) => {
    const trigger = /** @type {HTMLElement | null} */ (document.activeElement),
      dialog = document.createElement("dialog");
    dialog.className = "xen-library-delete-dialog";
    const heading = document.createElement("h2");
    heading.textContent = "Delete saved " + row.name + " from its library?";
    heading.id = "xen-archive-owner-confirm";
    dialog.setAttribute("aria-labelledby", heading.id);
    const body = document.createElement("p");
    body.textContent =
      row.owner === "melodicProject"
        ? "The saved project will be removed. Its current working copy and exported audio remain. Links to this saved source project will no longer reopen it."
        : "The saved instrument will be removed from its library. Existing instrument copies inside compositions remain available.";
    const actions = document.createElement("footer");
    actions.className = "xen-library-delete-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "xen-library-delete-cancel";
    cancel.textContent = "Cancel";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "xen-library-delete-approve";
    remove.textContent = "Delete saved entry";
    actions.append(cancel, remove);
    dialog.append(heading, body, actions);
    let settled = false;
    const finish = (/** @type {boolean} */ answer) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      trigger?.isConnected && trigger.focus?.({ preventScroll: true });
      resolve(answer);
    };
    cancel.onclick = () => finish(false);
    remove.onclick = () => finish(true);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(false);
    });
    try {
      document.body.append(dialog);
      dialog.showModal();
      cancel.focus();
    } catch {
      dialog.remove();
      resolve(false);
    }
  });
}
/* EYE-03: one confirmation for a selection in the inventory (names, total size, what happens). */
/** @param {import('../../ts/runtime/packageStation').CatalogueRow[]} rows @param {number} bytes */
function __xenConfirmArchiveBatchRemoval(rows, bytes) {
  if (typeof document === "undefined" || typeof HTMLDialogElement === "undefined")
    return Promise.resolve(false);
  return new Promise((resolve) => {
    const trigger = /** @type {HTMLElement | null} */ (document.activeElement),
      dialog = document.createElement("dialog");
    dialog.className = "xen-library-delete-dialog xen-eye-confirm";
    const heading = document.createElement("h2");
    heading.id = "xen-eye-confirm-title";
    heading.textContent =
      "Delete " +
      rows.length +
      (rows.length === 1 ? " saved entry" : " saved entries") +
      " (" +
      Jte(bytes) +
      ")?";
    dialog.setAttribute("aria-labelledby", heading.id);
    const list = document.createElement("ul");
    for (const row of rows.slice(0, 12)) {
      const li = document.createElement("li");
      li.textContent = row.name + (row.bytes ? " · " + Jte(row.bytes) : "");
      list.append(li);
    }
    if (rows.length > 12) {
      const li = document.createElement("li");
      li.textContent = "… and " + (rows.length - 12) + " more";
      list.append(li);
    }
    const body = document.createElement("p");
    body.textContent =
      "They are removed from this browser for good. Copies already placed inside compositions, packages you exported and WAV files you downloaded stay. If you might need them again, export a Workspace Package first.";
    const actions = document.createElement("footer");
    actions.className = "xen-library-delete-actions";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "xen-library-delete-cancel";
    cancel.textContent = "Cancel";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "xen-library-delete-approve";
    remove.textContent = "Delete";
    actions.append(cancel, remove);
    dialog.append(heading, list, body, actions);
    let settled = false;
    const finish = (/** @type {boolean} */ answer) => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      trigger?.isConnected && trigger.focus?.({ preventScroll: true });
      resolve(answer);
    };
    cancel.onclick = () => finish(false);
    remove.onclick = () => finish(true);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(false);
    });
    try {
      document.body.append(dialog);
      dialog.showModal();
      cancel.focus();
    } catch {
      dialog.remove();
      resolve(false);
    }
  });
}
/* EYE02: only orphaned saved resources may be removed here.
 * This is a conservative, read-only preflight. Session deletion stays in Meta.
 * The source owner still controls the actual deletion and its own reference rules. */
function __xenEye02AssertOrphan(/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row, storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function")
    throw Error("Cannot verify session references; no deletion.");
  const ids = [row?.itemId, row?.materialId].filter((id) => typeof id === "string" && id.trim());
  if (!ids.length) throw Error("Entry has no verified persistent identity; no deletion.");
  const refs = new Set(
    ids.flatMap((id) => [id, "sample:" + id, "melodic-sample:" + id, "asset:" + id])
  );
  const keys = [
    "xensonar.meta-sessions.v2",
    "xensonar.working-session.v1",
    "xensonar.nodal.melodic-session.v1",
    "xensonar.quick-menu.v2"
  ];
  // V1 is not the current authority, but cannot safely be ignored if V2 is absent.
  const v2 = storage.getItem(keys[0]);
  if (v2 === null && storage.getItem("xensonar.meta-sessions.v1") !== null)
    throw Error(
      "Unverified legacy sessions exist. Manage sessions in Meta before deleting library entries."
    );
  const inputs = [];
  for (const key of keys) {
    const raw = key === keys[0] ? v2 : storage.getItem(key);
    if (raw === null) continue;
    if (raw.length > 12 * 1024 * 1024)
      throw Error("Session reference inventory exceeds the safe limit; no deletion.");
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw Error("Cannot read session references (" + key + "); no deletion.");
    }
    if (
      key === keys[0] &&
      (!parsed || !Array.isArray(parsed.saved) || !Array.isArray(parsed.items))
    )
      throw Error("Malformed Meta session archive; no deletion.");
    inputs.push([key, parsed]);
  }
  const visit = (value, /** @type {string} */ source) => {
    const stack = [value],
      seen = new WeakSet();
    let inspected = 0;
    while (stack.length) {
      const next = stack.pop();
      if (typeof next === "string") {
        if (refs.has(next))
          throw Error(
            /working-session/.test(source)
              ? "Still used in the current main room. Remove it there first."
              : /melodic-session/.test(source)
                ? "Still used in the current Melodic session. Remove it there first."
                : /quick-menu/.test(source)
                  ? "Still used in the Quick Rack."
                  : "Still used in a saved session (" +
                    source +
                    "). Delete that session in Meta first."
          );
      } else if (next && typeof next === "object") {
        if (seen.has(next)) continue;
        seen.add(next);
        if (++inspected > 250000) throw Error("Session inventory too complex; no deletion.");
        if (Array.isArray(next)) for (const item of next) stack.push(item);
        else
          for (const [key, item] of Object.entries(next)) {
            stack.push(key, item);
          }
      }
    }
  };
  for (const [key, value] of inputs) {
    // The V2 archive contains both editor items and saved sessions.
    if (key === "xensonar.meta-sessions.v2") {
      visit(value.saved, key + " saved sessions");
      visit(value.items, key + " active session");
      if (value.songPerformance) visit(value.songPerformance, key + " active performance");
    } else visit(value, key);
  }
  window.__XenMelodicCompact.assertOrphan(row);
  return true;
}
const __XenArchiveOwnerActions = Object.freeze({
  available(/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) {
    if (row.owner === "nodal")
      return (
        typeof nodalPreviewLibraryEntry === "function" && !!__XenNodalInstallation.current?.preview
      );
    if (row.owner === "entrophon")
      return (
        typeof previewEntrophonSavedSound === "function" &&
        !!__XenNodalInstallation.current?.ensureAudio
      );
    if (row.owner === "melodicProject")
      return typeof hh === "function" && typeof hS === "function" && typeof uP === "function";
    return false;
  },
  async preview(/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row, /** @type {AbortSignal} */ signal) {
    const current = () => {
      if (signal?.aborted) throw Object.assign(Error("Preview cancelled"), { name: "AbortError" });
    };
    current();
    if (row.owner === "melodicProject") {
      const project = j7().find((item) => item.id === row.itemId);
      if (!project) throw Error("Saved project is no longer available. Refresh the archive.");
      const composer = /** @type {any} */ ($n(project.composer));
      let token = null;
      const stop = () => {
        if (token !== null && uP(token)) hS();
      };
      signal?.addEventListener("abort", stop, { once: true });
      try {
        await hh({
          composer,
          bpm: composer.bpm ?? 120,
          bars: composer.bars,
          onToken: (value) => {
            token = value;
          },
          trackIds: composer.tracks
            .filter((track) => track.enabled !== false)
            .map((track) => track.id)
        });
        current();
        return {
          noteOff: stop,
          durationMs: Math.max(
            500,
            (60000 / (composer.bpm ?? 120)) * (composer.beatsPerBar ?? 4) * composer.bars + 500
          )
        };
      } catch (error) {
        stop();
        throw error;
      }
    }
    const library = row.owner === "nodal" ? __XenNodalLibrary : __XenEntrophonLibrary,
      entry = library.list().find((item) => item.id === row.itemId);
    if (!entry || entry.revision !== row.revision)
      throw Error("Saved instrument changed. Refresh the archive.");
    const handle =
      row.owner === "nodal"
        ? await nodalPreviewLibraryEntry(entry)
        : await previewEntrophonSavedSound(entry, { signal });
    if (signal?.aborted) {
      handle.noteOff?.();
      current();
    }
    signal?.addEventListener("abort", () => handle.noteOff?.(), { once: true });
    await handle.started;
    current();
    return {
      ...handle,
      durationMs:
        row.owner === "entrophon"
          ? 2500
          : (Math.min(2, entry.instrument.articulation.durationSec) +
              entry.instrument.articulation.releaseSec +
              0.2) *
            1000
    };
  },
  /** @param {import('../../ts/runtime/packageStation').CatalogueRow} row @param {(row: import('../../ts/runtime/packageStation').CatalogueRow) => Promise<any>} [ask] @returns {Promise<any>} false = not deleted */
  async remove(row, ask = __xenConfirmArchiveOwnerRemoval) {
    /* EYE-03: master recordings are owned by the recorder store (the same remove() its own Delete button uses);
     samples by the Sample Database (the same strict delete Melodic Loop uses, after the shared reference check). */
    if (row.owner === "recording") {
      if (typeof row.itemId !== "string" || !row.itemId)
        throw Error("Recording has no verified identity; no deletion.");
      if (__xenLongMasterPCM.isRecording(row.itemId))
        throw Error("This recording is still running; stop it first.");
      if (!(await ask(row))) return false;
      if (__xenLongMasterPCM.isRecording(row.itemId))
        throw Error("This recording is still running; stop it first.");
      await __xenLongMasterPCM.remove(row.itemId, row.parts || 0);
      window.dispatchEvent(
        new CustomEvent("xensonar:long-archives-changed", { detail: { id: row.itemId } })
      );
      return true;
    }
    __xenEye02AssertOrphan(row);
    if (row.owner === "sample") {
      if (!(await ask(row))) return false;
      __xenEye02AssertOrphan(row);
      return DP(row.itemId);
    }
    if (row.owner === "bass") return Fce(row.itemId);
    if (row.materialId) return LI(row.materialId);
    if (!["nodal", "entrophon", "melodicProject"].includes(/** @type {string} */ (row.owner)))
      throw Error("Manage this entry in its source library.");
    if (!(await ask(row))) return false;
    __xenEye02AssertOrphan(row); // Confirmations may take time; recheck the current session state.
    if (row.owner === "melodicProject") {
      const perform = async () => {
        __xenEye02AssertOrphan(row);
        const projects = j7();
        if (__mlSavedProjectsStorageStatus().protected)
          throw Error("Saved project library is protected. Original data was preserved.");
        if (!projects.some((item) => item.id === row.itemId)) return false;
        const next = projects.filter((item) => item.id !== row.itemId);
        const __xmem02c = window.XenSonarXMemMelodicCutoverTest;
        if (__xmem02c?.active())
          await __xmem02c.commit({
            projects: next,
            expectedProjects: projects,
            description: "Meta Archive Remove"
          });
        else if (!G7(next)) throw Error("Saved project could not be removed.");
        window.dispatchEvent(
          new CustomEvent("xensonar:melodic-project-library-changed", {
            detail: { projects: next }
          })
        );
        return true;
      };
      return typeof __XenProjectCommitP37 !== "undefined"
        ? __XenProjectCommitP37.runExclusive(perform, /** @type {any} */ (window.navigator?.locks))
        : perform();
    }
    const library = row.owner === "nodal" ? __XenNodalLibrary : __XenEntrophonLibrary;
    const removed = library.remove(/** @type {string} */ (row.itemId), /** @type {number} */ (row.revision));
    if (
      removed &&
      row.owner === "entrophon" &&
      typeof __XenEntrophonEditState !== "undefined" &&
      __XenEntrophonEditState.id === row.itemId
    )
      entrophonSetLibraryEditEntry(null);
    return removed;
  }
});
/* STORAGE-PERSIST-01: one line in the inventory header, tells whether the browser may delete this data on its own */
/** @param {{ safety: Awaited<ReturnType<typeof __xenStoragePersistence.ask>> | null; retry(): void; desktopLib: import('../../ts/runtime/desktopLibrary').LibrarySyncState | null }} p */
function __XenStorageSafetyLine({ safety, retry, desktopLib }) {
  const mb = (/** @type {number | null | undefined} */ n) =>
    n == null
      ? null
      : n < 1024 * 1024 * 1024
        ? (n / 1048576).toFixed(0) + " MB"
        : (n / 1073741824).toFixed(1) + " GB";
  if (desktopLib?.available && desktopLib.info) {
    const info = desktopLib.info;
    const free = info.diskFreeBytes != null ? " · " + mb(info.diskFreeBytes) + " free on disk" : "";
    const tracked = info.trackedCount
      ? " · " +
        info.trackedCount +
        " file" +
        (info.trackedCount === 1 ? "" : "s") +
        " (" +
        mb(info.trackedBytes || 0) +
        ")"
      : "";
    return u.jsx("p", {
      className: "mt-1 text-xs text-emerald-300/90",
      "data-xen-storage-safety": "desktop-folder",
      children: "Desktop library folder: " + info.path + tracked + free + "."
    });
  }
  if (!safety) return null;
  const used =
    safety.usage != null && safety.quota != null
      ? " · " + mb(safety.usage) + " of " + mb(safety.quota) + " used"
      : "";
  if (safety.persisted)
    return u.jsx("p", {
      className: "mt-1 text-xs text-emerald-300/90",
      "data-xen-storage-safety": "persistent",
      children:
        "Browser storage is protected: the browser will not delete it on its own" + used + "."
    });
  if (!safety.supported)
    return u.jsx("p", {
      className: "mt-1 text-xs text-amber-300/90",
      "data-xen-storage-safety": "unsupported",
      children:
        "This browser cannot protect storage. Export a Workspace Package now and then to keep a copy" +
        used +
        "."
    });
  return u.jsxs("p", {
    className: "mt-1 text-xs text-amber-300/90",
    "data-xen-storage-safety": "temporary",
    children: [
      "Browser storage is not protected: the browser may delete it when disk space runs low. Export a Workspace Package to keep a copy" +
        used +
        ". ",
      u.jsx("button", {
        type: "button",
        onClick: retry,
        className: "underline hover:text-amber-100",
        children: "Ask the browser to protect it"
      })
    ]
  });
}
/** The inventory: everything that is stored, one line each. @param {{ open: boolean; onClose(): void; selection: import('../../ts/runtime/packageStation').ArchiveSelection }} p */
function __XenArchiveInventory({ open, onClose, selection }) {
  const ref = P.useRef(null),
    player = P.useRef(/** @type {HTMLAudioElement | null} */ (null)),
    url = P.useRef(/** @type {string | null} */ (null)),
    generation = P.useRef(0),
    ownerPreview = P.useRef(null),
    ownerAbort = P.useRef(/** @type {AbortController | null} */ (null)),
    ownerTimer = P.useRef(/** @type {number | null} */ (null)),
    nativeOwner = P.useRef(/** @type {string | null} */ (null));
  const libSync = globalThis.__XenDesktopLibrarySync?.available
    ? globalThis.__XenDesktopLibrarySync
    : null;
  const [deskLib, setDeskLib] = P.useState(() => (libSync ? libSync.snapshot() : null));
  const [rows, setRows] = P.useState(/** @type {import('../../ts/runtime/packageStation').CatalogueRow[]} */ ([])),
    [loading, setLoading] = P.useState(false),
    [error, setError] = P.useState(/** @type {string | null} */ (null)),
    [notice, setNotice] = P.useState(/** @type {string | null} */ (null)),
    [selected, setSelected] = P.useState(/** @type {string[]} */ ([])),
    [query, setQuery] = P.useState(""),
    [sortBySize, setSortBySize] = P.useState(true),
    /* The line that plays, and the line whose details are open. */
    [playing, setPlaying] = P.useState(/** @type {string | null} */ (null)),
    [details, setDetails] = P.useState(/** @type {{ id: string; pending?: boolean; error?: string; data?: any } | null} */ (null)),
    [safety, setSafety] = P.useState(/** @type {Awaited<ReturnType<typeof __xenStoragePersistence.ask>> | null} */ (null)),
    inspectGeneration = P.useRef(0);
  P.useEffect(() => {
    if (!libSync) return;
    setDeskLib(libSync.snapshot());
    return libSync.subscribe((s) => setDeskLib(s));
  }, [libSync]);
  const stop = () => {
    generation.current++;
    ownerAbort.current?.abort();
    ownerAbort.current = null;
    ownerPreview.current?.noteOff?.();
    ownerPreview.current = null;
    if (ownerTimer.current !== null) clearTimeout(ownerTimer.current);
    ownerTimer.current = null;
    if (nativeOwner.current && __XenMetaAudition.snapshot() === nativeOwner.current)
      __XenMetaAudition.stop();
    nativeOwner.current = null;
    if (player.current) {
      player.current.pause();
      player.current.src = "";
      player.current = null;
    }
    if (url.current) {
      URL.revokeObjectURL(url.current);
      url.current = null;
    }
    setPlaying(null);
  };
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const station = __xenPackageStation4();
      station.configure({
        trace: __XenPackageExportTraceP315,
        flush: __xenFlushWorkspace4,
        capture: __xenCaptureWorkspace4
      });
      setRows(await station.catalogue(selection));
      setSelected([]);
      inspectGeneration.current++;
      setDetails(null);
    } catch (reason) {
      setError(reason.message ?? String(reason));
    } finally {
      setLoading(false);
    }
  };
  const syncFolder = async (reason = "eye-manual") => {
    if (!libSync) return;
    stop();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await libSync.syncNow({ reason, reconcileExternal: true });
      await load();
      if (res?.rootMissing) setNotice("Library folder not found — in-app data was kept safe.");
      else if (res) {
        const parts = [];
        if (res.written) parts.push(res.written + " written");
        if (res.externalRemoved)
          parts.push(res.externalRemoved + " cleaned up (deleted in folder)");
        if (res.externalRestored) parts.push(res.externalRestored + " restored (still in use)");
        if (res.removed) parts.push(res.removed + " removed");
        setNotice(
          parts.length ? "Folder synced: " + parts.join(" · ") + "." : "Folder is up to date."
        );
      }
    } catch (reasonErr) {
      setError(reasonErr?.message ?? String(reasonErr));
    } finally {
      setLoading(false);
    }
  };
  const optimize = async () => {
    stop();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await __xenPackageStation4().optimizeStorage();
      await load();
      setNotice(
        res.savedBytes > 0 || res.trimmedDonors || res.compactedAssets || res.prunedOrphans
          ? `Storage optimized: ${Jte(res.beforeBytes)} → ${Jte(res.afterBytes)} (${Jte(res.savedBytes)} freed · ${res.trimmedDonors} donor(s) trimmed, ${res.compactedAssets} asset(s) compacted, ${res.prunedOrphans} orphan(s) removed).`
          : "Storage is already compact — no redundant audio found."
      );
    } catch (reason) {
      setError(reason?.message ?? String(reason));
    } finally {
      setLoading(false);
    }
  };
  P.useEffect(() => {
    if (!open) return;
    ref.current?.showModal();
    let alive = true;
    if (libSync) {
      void (async () => {
        setLoading(true);
        try {
          const res = await libSync.syncNow({ reason: "eye-open", reconcileExternal: true });
          if (!alive) return;
          if (res?.externalRemoved || res?.externalRestored) {
            setNotice(
              [
                res.externalRemoved
                  ? res.externalRemoved + " deleted in folder removed from app"
                  : null,
                res.externalRestored
                  ? res.externalRestored + " referenced item(s) restored to folder"
                  : null
              ]
                .filter(Boolean)
                .join(" · ") + "."
            );
          }
        } catch {}
        if (alive) await load();
      })();
    } else {
      void load();
    }
    __xenStoragePersistence.ask().then((s) => {
      if (alive) setSafety(s);
    });
    return () => {
      alive = false;
      inspectGeneration.current++;
      stop();
      ref.current?.close();
    };
  }, [open]);
  const inspect = async (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) => {
    if (details?.id === row.id) {
      inspectGeneration.current++;
      setDetails(null);
      return;
    }
    const ticket = ++inspectGeneration.current;
    setDetails({ id: row.id, pending: true });
    try {
      const data = await __xenPackageStation4().catalogueInspect(row);
      if (ticket === inspectGeneration.current) setDetails({ id: row.id, data });
    } catch (reason) {
      if (ticket === inspectGeneration.current)
        setDetails({ id: row.id, error: reason?.message ?? String(reason) });
    }
  };
  const preview = async (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) => {
    if (playing === row.id) {
      stop();
      return;
    }
    stop();
    const token = generation.current;
    setError(null);
    try {
      if (__XenArchiveOwnerActions.available(row)) {
        const controller = new AbortController();
        ownerAbort.current = controller;
        const handle = await __XenArchiveOwnerActions.preview(row, controller.signal);
        if (token !== generation.current) {
          handle.noteOff?.();
          return;
        }
        ownerPreview.current = handle;
        ownerTimer.current = setTimeout(() => {
          if (token === generation.current) stop();
        }, handle.durationMs ?? 2500);
        setPlaying(row.id);
        return;
      }
      if (row.native && __XenMetaAudition.available(row.native)) {
        nativeOwner.current = __xenGridKey(row.native);
        await __XenMetaAudition.toggle(row.native);
        if (token === generation.current) setPlaying(row.id);
        return;
      }
      const blob = await __xenPackageStation4().catalogueAudio(row);
      if (token !== generation.current) return;
      url.current = URL.createObjectURL(blob);
      const audio = new Audio(url.current);
      player.current = audio;
      audio.onended = () => {
        if (token === generation.current) stop();
      };
      audio.onerror = () => {
        if (token === generation.current) {
          stop();
          setError("This saved audio could not be previewed.");
        }
      };
      await audio.play();
      if (token === generation.current) setPlaying(row.id);
    } catch (reason) {
      if (token === generation.current) {
        stop();
        setError(reason.message ?? String(reason));
      }
    }
  };
  /* EYE-03: one confirmation for the whole selection, then every row through its owner; one refused row does not stop the others. */
  const [area, setArea] = P.useState("all"),
    [folded, setFolded] = P.useState(() => ({ preferences: true, internal: true }));
  const removable = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) =>
    !!row.managed && !(row.owner === "recording" && __xenLongMasterPCM.isRecording(/** @type {string} */ (row.itemId)));
  const remove = async () => {
    const chosen = rows.filter((item) => selected.includes(item.id) && removable(item));
    if (!chosen.length) return;
    const bytes = chosen.reduce((sum, row) => sum + (row.bytes || 0), 0);
    if (!(await __xenConfirmArchiveBatchRemoval(chosen, bytes))) return;
    stop();
    setLoading(true);
    setError(null);
    setNotice(null);
    const /** @type {string[]} */ failed = [];
    let done = 0,
      freed = 0;
    try {
      for (const row of chosen) {
        try {
          if (await __XenArchiveOwnerActions.remove(row, () => Promise.resolve(true))) {
            done++;
            freed += row.bytes || 0;
          } else failed.push(row.name + ": not found");
        } catch (reason) {
          failed.push(row.name + ": " + (reason?.message ?? String(reason)));
        }
      }
      await load();
      if (libSync && done) void libSync.syncNow({ reason: "eye-delete", reconcileExternal: false });
      setNotice(
        done
          ? "Deleted " +
              done +
              (done === 1 ? " entry" : " entries") +
              " · " +
              Jte(freed) +
              " freed."
          : null
      );
      if (failed.length)
        setError(
          "Not deleted: " +
            failed.slice(0, 4).join(" · ") +
            (failed.length > 4 ? " · +" + (failed.length - 4) + " more" : "")
        );
    } finally {
      setLoading(false);
    }
  };
  const choose = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row, /** @type {boolean} */ checked) => {
    if (!checked) {
      setSelected((ids) => ids.filter((id) => id !== row.id));
      return;
    }
    try {
      if (row.owner !== "recording") __xenEye02AssertOrphan(row);
      setError(null);
      setSelected((ids) => (ids.includes(row.id) ? ids : [...ids, row.id]));
    } catch (reason) {
      setError(row.name + ": " + (reason.message ?? String(reason)));
    }
  };
  if (!open) return null;
  const groups = __XenPackageSelection41.groups,
    labels = Object.fromEntries(groups.flatMap((group) => group.items));
  const areaOf = Object.fromEntries(
    groups.flatMap((group) => group.items.map(([id]) => [id, group.id]))
  );
  const areaShort = {
    projects: "Projects",
    audio: "Audio & material",
    music: "Instruments & templates",
    preferences: "Settings",
    internal: "Backups & internals"
  };
  const size = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow[]} */ list) => list.reduce((sum, r) => sum + (r.bytes || 0), 0);
  const totalBytes = size(rows),
    selectedBytes = rows.reduce((sum, r) => sum + (r.inPackage ? r.bytes || 0 : 0), 0);
  /** Why it cannot be deleted here: badge and explanation. */
  const why = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) =>
    row.source === "runtime"
      ? ["Live", "The current working state of an open room; it is saved with the room."]
      : row.recording?.stem
        ? ["Stems", "Stem archive of the stem recorder; it removes leftovers on its own."]
        : row.owner === "recording"
          ? ["Recording", "This recording is still running. Stop it first."]
          : row.category === "sessions"
            ? ["Meta", "Sessions are managed (and deleted) in the Meta menu."]
            : row.category === "unusedAssets"
              ? ["Optimize", "Unused Forge audio is removed with Optimize Storage."]
              : areaOf[row.category] === "internal"
                ? ["Auto", "Automatic backup or mirror; XenSonar keeps and trims it itself."]
                : areaOf[row.category] === "preferences"
                  ? ["Setting", "A setting, not a saved item. It is changed in its room."]
                  : ["Room", "This kind of entry is managed in its own room or editor."];
  const term = query.trim().toLowerCase();
  const matches = rows.filter(
    (row) =>
      !term ||
      (row.name + " " + (labels[row.category] ?? row.category) + " " + (row.db ?? row.key ?? ""))
        .toLowerCase()
        .includes(term)
  );
  const order = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow[]} */ list) =>
    sortBySize ? [...list].sort((a, b) => (b.bytes || 0) - (a.bytes || 0)) : list;
  const sections = groups
    .map((group) => ({
      group,
      list: order(matches.filter((row) => areaOf[row.category] === group.id))
    }))
    .filter((s) => s.list.length);
  if (sortBySize) sections.sort((a, b) => size(b.list) - size(a.list)); // cleanup starts where the space is
  const shown = area === "all" ? sections : sections.filter((s) => s.group.id === area);
  const chosen = rows.filter((row) => selected.includes(row.id)),
    chosenBytes = size(chosen);
  const where = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) =>
    row.source === "database"
      ? "IndexedDB · " + row.db
      : row.source === "local"
        ? "localStorage"
        : row.source === "session"
          ? "sessionStorage"
          : "Live state";
  const rowView = (/** @type {import('../../ts/runtime/packageStation').CatalogueRow} */ row) => {
    const can = removable(row),
      [tag, tip] = can ? [null, null] : why(row);
    const playable =
      row.previewable ||
      __XenArchiveOwnerActions.available(row) ||
      (row.native && __XenMetaAudition.available(row.native));
    const relPath = libSync ? libSync.relPathForRow(row) : null;
    return u.jsxs(
      "article",
      {
        className: "xen-eye-row" + (selected.includes(row.id) ? " is-chosen" : ""),
        "data-xen-eye-row": row.owner ?? row.category,
        children: [
          can
            ? u.jsx("input", {
                type: "checkbox",
                className: "xen-eye-check",
                disabled: loading,
                checked: selected.includes(row.id),
                "aria-label": "Select " + row.name + " for deletion",
                onChange: (event) => choose(row, event.target.checked)
              })
            : u.jsx("span", {
                className: "xen-eye-lock",
                title: tip,
                "aria-label": "Not deletable here: " + tip,
                children: tag
              }),
          u.jsxs("div", {
            className: "xen-eye-name",
            children: [
              u.jsx("strong", { children: row.name }),
              u.jsx("span", {
                children: [
                  labels[row.category] ?? row.category,
                  row.bytes ? Jte(row.bytes) : null,
                  where(row),
                  row.usedIn ? "Used in: " + row.usedIn : null
                ]
                  .filter(Boolean)
                  .join(" · ")
              })
            ]
          }),
          playable
            ? u.jsx("button", {
                type: "button",
                className: "xen-eye-btn",
                disabled: loading,
                onClick: () => void preview(row),
                "aria-label": (playing === row.id ? "Stop " : "Preview ") + row.name,
                children: playing === row.id ? "■" : "▶"
              })
            : null,
          u.jsx("button", {
            type: "button",
            className: "xen-eye-btn",
            disabled: loading,
            onClick: () => void inspect(row),
            "aria-label": "Details " + row.name,
            "aria-expanded": details?.id === row.id,
            children: "Details"
          }),
          details?.id === row.id
            ? u.jsx("section", {
                className: "xen-eye-details",
                "aria-label": "Entry details",
                children: details.pending
                  ? "Reading entry (read-only) …"
                  : details.error
                    ? "Cannot inspect: " + details.error
                    : u.jsxs("div", {
                        children: [
                          u.jsx("div", { children: "Stored in: " + details.data.location }),
                          relPath
                            ? u.jsxs("div", {
                                "data-xen-eye-desktop-file": relPath,
                                children: [
                                  "Desktop file: " + relPath + " ",
                                  u.jsx("button", {
                                    type: "button",
                                    className: "xen-eye-btn",
                                    onClick: () => void /** @type {NonNullable<typeof libSync>} */ (libSync).openFolder(relPath),
                                    children: "Reveal in Folder"
                                  })
                                ]
                              })
                            : null,
                          u.jsx("div", {
                            children: "Key: " + String(details.data.key).slice(0, 200)
                          }),
                          u.jsx("div", {
                            children:
                              "Type: " +
                              details.data.summary.kind +
                              " · " +
                              (labels[details.data.category] ?? details.data.category) +
                              " · owner: " +
                              details.data.owner
                          }),
                          u.jsx("div", {
                            children:
                              "Fields: " + (details.data.summary.fields.join(" · ") || "none")
                          }),
                          u.jsx("div", {
                            children:
                              "Binary: " +
                              details.data.summary.blobCount +
                              " blob(s) · " +
                              Jte(details.data.summary.blobBytes) +
                              "; " +
                              details.data.summary.binaryCount +
                              " PCM/binary block(s) · " +
                              Jte(details.data.summary.binaryBytes) +
                              (details.data.summary.truncated ? " · partly inspected" : "")
                          }),
                          u.jsx("div", {
                            children: can
                              ? "Can be deleted here (after a reference check)."
                              : "Not deletable here: " + tip
                          }),
                          u.jsx("div", {
                            children: row.inPackage
                              ? "Included in the package selection."
                              : "Not in the current package selection."
                          })
                        ]
                      })
              })
            : null
        ]
      },
      row.id
    );
  };
  return u.jsxs("dialog", {
    ref,
    className: "xen-archive-inventory",
    onCancel: (/** @type {Xen.FieldInput} */ event) => {
      event.preventDefault();
      stop();
      onClose();
    },
    onKeyDown: (event) => event.stopPropagation(),
    "aria-labelledby": "xen-archive-title",
    children: [
      u.jsxs("header", {
        className: "xen-eye-head",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("h2", { id: "xen-archive-title", children: "Saved content" }),
              u.jsx("p", {
                children:
                  rows.length +
                  " entries · " +
                  Jte(totalBytes) +
                  " stored · " +
                  Jte(selectedBytes) +
                  " in the package selection"
              })
            ]
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => {
              stop();
              onClose();
            },
            "aria-label": "Close archive inventory",
            className: "xen-eye-close",
            children: "×"
          })
        ]
      }),
      libSync
        ? u.jsxs("details", {
            className: "xen-eye-where",
            children: [
              u.jsx("summary", {
                children:
                  "Where is this stored? In your local XenSonar folder (" +
                  (deskLib?.info?.path || "~/XenSonar") +
                  ") — accessible even when closed."
              }),
              u.jsx("p", {
                children:
                  "On Desktop, XenSonar mirrors your saved content into normal folders that follow the exact same categories as this view: Projects/, Audio-Material/, Instruments-Templates/, Settings/, and Exports/. You can browse, back up, or delete files directly in Ubuntu Files while XenSonar is closed."
              }),
              u.jsx("p", {
                children:
                  "When you reopen XenSonar (or this inventory), externally deleted managed entries are removed automatically unless they are still referenced by a session or Multitrack clip (those are protected and restored). Deleting the entire root folder never deletes your in-app data."
              })
            ]
          })
        : u.jsxs("details", {
            className: "xen-eye-where",
            children: [
              u.jsx("summary", {
                children:
                  "Where is this stored? On this computer, in this browser — not in a cloud."
              }),
              u.jsx("p", {
                children:
                  "Everything listed here lives in the site data of this page inside your browser profile on this computer (IndexedDB for audio and libraries, localStorage for settings and small lists). Nothing is uploaded. Another browser, another browser profile or a private window does not see it. If you clear this site’s data in the browser (or the browser frees space on its own while storage is not protected), all of it is gone — a Workspace Package (download button) is your copy."
              }),
              u.jsx("p", {
                children:
                  "The browser keeps it in its own database files in the profile folder; they are not meant to be opened by hand. Clean up here instead: tick entries and delete them, or use Optimize Storage for unused Forge audio."
              })
            ]
          }),
      u.jsx(__XenStorageSafetyLine, {
        safety,
        desktopLib: deskLib,
        retry: () => {
          setSafety(null);
          __xenStoragePersistence.ask(true).then(setSafety);
        }
      }),
      u.jsxs("div", {
        className: "xen-eye-tools",
        children: [
          u.jsx("input", {
            type: "search",
            value: query,
            onChange: (event) => setQuery(event.target.value),
            placeholder: "Find a name or content type",
            "aria-label": "Search archive"
          }),
          libSync
            ? u.jsx("button", {
                type: "button",
                disabled: loading,
                "data-xen-eye-open-folder": "true",
                onClick: () => void libSync.openFolder(),
                title: "Open the Desktop library folder in your file manager",
                children: "Open Folder"
              })
            : null,
          libSync
            ? u.jsx("button", {
                type: "button",
                disabled: loading || deskLib?.syncing,
                "data-xen-eye-sync-folder": "true",
                onClick: () => void syncFolder("eye-manual"),
                title:
                  "Synchronize in-app storage and Desktop folder (including external deletions)",
                children: deskLib?.syncing ? "Syncing …" : "Sync Folder"
              })
            : null,
          libSync
            ? u.jsx("button", {
                type: "button",
                disabled: loading || deskLib?.syncing,
                "data-xen-eye-change-folder": "true",
                onClick: () => void libSync.chooseFolder(),
                title: "Choose a different folder for your Desktop library",
                children: "Change Folder…"
              })
            : null,
          u.jsx("button", {
            type: "button",
            disabled: loading,
            onClick: () => setSortBySize((v) => !v),
            title: "Toggle sorting by largest entries first",
            children: sortBySize ? "Largest first" : "Stored order"
          }),
          u.jsx("button", {
            type: "button",
            disabled: loading,
            onClick: () => void optimize(),
            title:
              "Compact legacy 5-channel PCM, trim full-song donor assets to their saved loop mask, and remove unreferenced orphan assets",
            className: "is-good",
            children: "Optimize Storage"
          }),
          u.jsx("button", {
            type: "button",
            disabled: loading,
            onClick: () => void load(),
            children: "Refresh"
          }),
          u.jsx("button", {
            type: "button",
            disabled: loading,
            title: "Show import slots again that were removed from the Melodic list",
            onClick: () => {
              localStorage.removeItem("xensonar:melodic-import-hidden:v1");
              window.dispatchEvent(new CustomEvent("xensonar:import-slots-restore"));
              setNotice("Removed import slots are visible again.");
            },
            children: "Restore import slots"
          })
        ]
      }),
      u.jsxs("nav", {
        className: "xen-eye-areas",
        "aria-label": "Storage areas",
        children: [
          u.jsxs("button", {
            type: "button",
            "aria-pressed": area === "all",
            onClick: () => setArea("all"),
            children: [
              u.jsx("b", { children: "All" }),
              u.jsx("span", { children: Jte(totalBytes) })
            ]
          }),
          ...groups.map((group) => {
            const list = rows.filter((row) => areaOf[row.category] === group.id);
            return u.jsxs(
              "button",
              {
                type: "button",
                "aria-pressed": area === group.id,
                disabled: !list.length,
                onClick: () => setArea(group.id),
                title: group.label,
                children: [
                  u.jsx("b", { children: areaShort[group.id] ?? group.label }),
                  u.jsx("span", {
                    children: list.length ? Jte(size(list)) + " · " + list.length : "empty"
                  })
                ]
              },
              group.id
            );
          })
        ]
      }),
      loading
        ? u.jsx("p", { role: "status", className: "xen-eye-status", children: "Reading archive …" })
        : null,
      notice
        ? u.jsx("p", { role: "status", className: "xen-eye-status is-good", children: notice })
        : null,
      error
        ? u.jsx("p", { role: "status", className: "xen-eye-status is-warn", children: error })
        : null,
      ...shown.map(({ group, list }) => {
        const isFolded = !term && area === "all" && folded[group.id],
          deletable = list.filter(removable).length;
        return u.jsxs(
          "section",
          {
            className: "xen-eye-area",
            "data-xen-eye-area": group.id,
            children: [
              u.jsxs("button", {
                type: "button",
                className: "xen-eye-area-head",
                "aria-expanded": !isFolded,
                onClick: () => setFolded((f) => ({ ...f, [group.id]: !isFolded })),
                children: [
                  u.jsx("span", { "aria-hidden": true, children: isFolded ? "▸" : "▾" }),
                  u.jsx("strong", { children: group.label }),
                  u.jsx("span", {
                    children:
                      list.length +
                      " · " +
                      Jte(size(list)) +
                      (deletable ? " · " + deletable + " deletable" : " · nothing to delete here")
                  })
                ]
              }),
              isFolded
                ? null
                : u.jsx("div", { className: "xen-eye-rows", children: list.map(rowView) })
            ]
          },
          group.id
        );
      }),
      !loading && !shown.length
        ? u.jsx("p", {
            className: "xen-eye-status",
            children: term ? "Nothing matches the search." : "Nothing stored yet."
          })
        : null,
      u.jsxs("footer", {
        className: "xen-eye-foot" + (chosen.length ? " is-active" : ""),
        children: [
          u.jsx("span", {
            children: chosen.length
              ? chosen.length + " selected · " + Jte(chosenBytes)
              : "Tick entries to delete them. Only entries with a box can be deleted here."
          }),
          chosen.length
            ? u.jsx("button", {
                type: "button",
                disabled: loading,
                onClick: () => setSelected([]),
                children: "Clear"
              })
            : null,
          u.jsx("button", {
            type: "button",
            className: "is-danger",
            disabled: loading || !chosen.length,
            onClick: () => void remove(),
            children: "Delete selected (" + chosen.length + ")"
          })
        ]
      })
    ]
  });
}
function Zte({ open, onToggleOpen, onOpenMaterialschmiede }) {
  const fileRef = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
    modeRef = P.useRef(/** @type {import('../../ts/runtime/packageStation').ImportMode} */ (n4)),
    popupRef = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    triggerRef = P.useRef(/** @type {HTMLButtonElement | null} */ (null));
  const [chooseMode, setChooseMode] = P.useState(false),
    [download, setDownload] = P.useState(/** @type {any} */ (null)),
    [alias, setAlias] = P.useState(GP),
    [busy, setBusy] = P.useState(false),
    [error, setError] = P.useState(null);
  const catalogue = __XenPackageSelection41,
    [selection, setSelection] = P.useState(() => catalogue.all());
  const [inventoryOpen, setInventoryOpen] = P.useState(false);
  /* EYE-03: the content picker is closed until its satellite (docked to the download button) is clicked; closing the
    station closes it too. The selection itself is kept for the page session. */
  const [contentsOpen, setContentsOpen] = P.useState(false);
  P.useEffect(() => {
    if (!open) setContentsOpen(false);
  }, [open]);
  P.useEffect(() => () => Ox(download), [download]);
  P.useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      const popup = popupRef.current,
        trigger = triggerRef.current;
      if (!popup || !trigger) return;
      if (window.innerWidth <= 650) {
        const box = trigger.getBoundingClientRect();
        Object.assign(popup.style, {
          position: "fixed",
          right: "12px",
          left: "auto",
          top: Math.max(12, box.bottom + 8) + "px"
        });
      } else {
        for (const key of ["position", "right", "left", "top"]) popup.style[key] = "";
      }
      popup.style.setProperty(
        "--xen-package-selection-top",
        Math.round(popup.getBoundingClientRect().bottom + 10) + "px"
      );
    };
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [open, download, busy, error]);
  const clearDownload = () => setDownload((value) => (Ox(value), null));
  const change = (updater) => {
    clearDownload();
    setError(null);
    setSelection((previous) => (typeof updater === "function" ? updater(previous) : updater));
  };
  const only = (/** @type {string[]} */ ids) =>
    change(Object.fromEntries(catalogue.ids.map((id) => [id, ids.includes(id)])));
  const except = (/** @type {string[]} */ ids) =>
    change(Object.fromEntries(catalogue.ids.map((id) => [id, !ids.includes(id)])));
  const selectedCount = catalogue.ids.filter((id) => selection[id]).length;
  const requestFile = (mode) => {
    modeRef.current = mode;
    Lte(fileRef.current);
  };
  const requestImport = () => {
    setChooseMode(true);
  };
  const importFile = async (/** @type {any} */ event) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setError(null);
    try {
      const station = __xenPackageStation4();
      if ((await station.isPackage(files[0])) || files.length > 1) {
        station.configure({
          trace: __XenPackageExportTraceP315,
          flush: __xenFlushWorkspace4,
          capture: __xenCaptureWorkspace4
        });
        await station.importFiles(files, modeRef.current);
      } else {
        Kte(files[0], modeRef.current) || onOpenMaterialschmiede?.();
      }
    } catch (reason) {
      setError(reason?.message ?? String(reason));
    }
  };
  const prepare = async () => {
    clearDownload();
    setError(null);
    setBusy(true);
    try {
      const result = await Ute({ packageLabel: alias, selection: { ...selection } });
      if (result?.cancelled) return;
      if (result?.saved) {
        setDownload({
          completed: true,
          byteLength: result.byteLength ?? 0,
          summary: result.summary ?? null
        });
        return;
      }
      if (!result?.download) throw Error("Package could not be prepared.");
      setDownload(result.download);
    } catch (reason) {
      console.error("[xensonar][package-station][prepare-download]", reason);
      setError(reason?.message ?? String(reason));
    } finally {
      setBusy(false);
    }
  };
  const downloadName = (/** @type {any} */ item) =>
    item.extension === ".xenpack"
      ? vw(alias).replace(/[^\p{L}\p{N}._-]+/gu, "_") + ".xenpack"
      : Ote(item, vw(alias));
  const shortcut = (/** @type {string} */ label, /** @type {string} */ title, action) =>
    u.jsx("button", {
      type: "button",
      className: "xen-package-shortcut",
      disabled: busy,
      onClick: action,
      title,
      "aria-label": title,
      children: label
    });
  const choices =
    open && !chooseMode && contentsOpen
      ? u.jsxs("aside", {
          id: "xen-package-contents",
          "aria-label": "Package Contents",
          "data-xen-package-selection": true,
          className:
            "xen-package-selection-panel rounded-2xl border border-cyan-800/70 bg-neutral-950/95 p-2 shadow-2xl shadow-black/60 backdrop-blur",
          children: [
            u.jsxs("div", {
              className: "xen-package-selection-heading",
              children: [
                u.jsx("strong", { children: "Package Contents" }),
                u.jsx("span", { children: selectedCount + " / " + catalogue.ids.length })
              ]
            }),
            u.jsxs("div", {
              className: "xen-package-selection-tools",
              children: [
                shortcut("All", "Select all categories", () => change(catalogue.all())),
                shortcut("None", "Deselect all categories", () => change(catalogue.none())),
                shortcut("Invert", "Invert the whole selection", () =>
                  change((previous) =>
                    Object.fromEntries(catalogue.ids.map((id) => [id, !previous[id]]))
                  )
                )
              ]
            }),
            ...catalogue.groups.map((group) => {
              const ids = group.items.map((item) => item[0]),
                count = ids.filter((id) => selection[id]).length;
              return u.jsxs(
                "section",
                {
                  className: "xen-package-selection-group",
                  "aria-label": group.label,
                  children: [
                    u.jsxs("div", {
                      className: "xen-package-selection-row xen-package-selection-group-title",
                      children: [
                        u.jsxs("label", {
                          children: [
                            u.jsx("input", {
                              type: "checkbox",
                              checked: count === ids.length,
                              ref: (el) => {
                                if (el) el.indeterminate = count > 0 && count < ids.length;
                              },
                              disabled: busy,
                              "aria-label": "Select " + group.label,
                              onChange: (event) => {
                                const checked = event.target.checked;
                                change((previous) => ({
                                  ...previous,
                                  ...Object.fromEntries(ids.map((id) => [id, checked]))
                                }));
                              }
                            }),
                            u.jsx("span", { children: group.label })
                          ]
                        }),
                        shortcut("Only", "Only " + group.label, () => only(ids)),
                        shortcut("Except", "Everything except " + group.label, () => except(ids))
                      ]
                    }),
                    ...group.items.map(([id, label]) =>
                      u.jsxs(
                        "div",
                        {
                          className: "xen-package-selection-row",
                          "data-xen-package-category": id,
                          children: [
                            u.jsxs("label", {
                              children: [
                                u.jsx("input", {
                                  type: "checkbox",
                                  checked: selection[id],
                                  disabled: busy,
                                  onChange: (event) => {
                                    const checked = event.target.checked;
                                    change((previous) => ({ ...previous, [id]: checked }));
                                  }
                                }),
                                u.jsx("span", { children: label })
                              ]
                            }),
                            shortcut("Only", "Only " + label, () => only([id])),
                            shortcut("Except", "Everything except " + label, () => except([id]))
                          ]
                        },
                        id
                      )
                    )
                  ]
                },
                group.id
              );
            }),
            u.jsx("div", {
              className: "xen-package-selection-note",
              children: "Only explicitly linked audio data and instruments are included."
            }),
            selection.unusedAssets
              ? u.jsx("div", {
                  className: "xen-package-selection-note",
                  children: "Unused Forge audio can make the package much larger."
                })
              : null
          ]
        })
      : null;
  return u.jsxs("div", {
    className: "flex items-center gap-1 pl-1",
    "aria-label": "Package Station area",
    children: [
      u.jsx("input", {
        ref: fileRef,
        type: "file",
        multiple: true,
        className: Tte,
        onChange: importFile
      }),
      u.jsx(Hj, {
        open: chooseMode,
        onClose: () => setChooseMode(false),
        onChoose: (mode) => {
          setChooseMode(false);
          requestFile(mode);
        }
      }),
      u.jsx(__XenArchiveInventory, {
        open: inventoryOpen,
        onClose: () => setInventoryOpen(false),
        selection
      }),
      u.jsx(r4, { side: "left" }),
      u.jsxs("div", {
        className: "relative",
        children: [
          u.jsx("button", {
            ref: triggerRef,
            type: "button",
            onClick: onToggleOpen,
            className:
              "rounded-full border border-cyan-700/70 bg-cyan-950/25 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-cyan-100 hover:bg-cyan-900/35",
            "aria-expanded": open,
            "aria-label": "Open Package Station",
            "data-xen-header-package": true,
            children: "Package Station"
          }),
          open
            ? u.jsxs("div", {
                ref: popupRef,
                "data-xen-package-popup": true,
                className:
                  "xen-package-popup absolute top-[calc(100%+0.5rem)] z-[1100] rounded-2xl border border-cyan-800/70 bg-neutral-950/95 p-2 shadow-2xl shadow-black/60 backdrop-blur",
                children: [
                  u.jsxs("div", {
                    className: "flex justify-center gap-2",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        onClick: requestImport,
                        disabled: busy,
                        className:
                          "flex h-14 w-14 items-center justify-center rounded-xl border border-amber-600/80 bg-amber-950/25 text-amber-100 hover:bg-amber-900/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70",
                        title:
                          "Load Workspace Package: Restore a .xenpack or JSON package in Replace, Additive, or Differential mode.",
                        "aria-label": "Load Workspace Package",
                        children: u.jsx(Xte, {})
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: () => setInventoryOpen(true),
                        disabled: busy,
                        className:
                          "flex h-14 w-14 items-center justify-center rounded-xl border border-cyan-600/80 bg-cyan-950/30 text-cyan-100 hover:bg-cyan-900/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70",
                        title: "Inspect the archive and selected package contents",
                        "aria-label": "Open Archive Inventory",
                        children: u.jsxs("svg", {
                          width: 30,
                          height: 30,
                          viewBox: "0 0 32 32",
                          fill: "none",
                          "aria-hidden": true,
                          children: [
                            u.jsx("path", {
                              d: "M3 16 Q16 1 29 16 Q16 31 3 16 Z",
                              stroke: "currentColor",
                              strokeWidth: 2
                            }),
                            u.jsx("circle", {
                              cx: 16,
                              cy: 16,
                              r: 5,
                              stroke: "currentColor",
                              strokeWidth: 2
                            })
                          ]
                        })
                      }),
                      u.jsxs("div", {
                        className: "xen-package-download-dock",
                        children: [
                          u.jsx("button", {
                            type: "button",
                            onClick: () => void prepare(),
                            disabled: busy || selectedCount === 0,
                            className:
                              "flex h-14 w-14 items-center justify-center rounded-xl border border-cyan-600/80 bg-cyan-950/30 text-cyan-100 hover:bg-cyan-900/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70 disabled:cursor-wait disabled:opacity-60",
                            title: selectedCount
                              ? "Download the selected workspace content."
                              : "Select at least one category.",
                            "aria-label": "Prepare Workspace Package",
                            children: u.jsx(Yte, {})
                          }),
                          u.jsx("button", {
                            type: "button",
                            className: "xen-package-contents-satellite",
                            "data-partial":
                              selectedCount < catalogue.ids.length ? "true" : undefined,
                            onClick: () => setContentsOpen((v) => !v),
                            "aria-expanded": contentsOpen,
                            "aria-controls": "xen-package-contents",
                            "aria-label": "Choose package contents",
                            title:
                              "Choose package contents (" +
                              selectedCount +
                              " of " +
                              catalogue.ids.length +
                              " categories)",
                            children: u.jsx("svg", {
                              width: 8,
                              height: 12,
                              viewBox: "0 0 8 12",
                              "aria-hidden": true,
                              children: u.jsx("path", {
                                d: contentsOpen ? "M6 1 1.5 6 6 11" : "M2 1 6.5 6 2 11",
                                fill: "none",
                                stroke: "currentColor",
                                strokeWidth: 1.8,
                                strokeLinecap: "round",
                                strokeLinejoin: "round"
                              })
                            })
                          })
                        ]
                      })
                    ]
                  }),
                  busy
                    ? u.jsx("div", {
                        className:
                          "mt-2 rounded-lg border border-cyan-800/50 bg-cyan-950/20 px-2 py-1.5 text-center text-[10px] uppercase tracking-[0.16em] text-cyan-100/80",
                        children: "Preparing package …"
                      })
                    : null,
                  download?.completed
                    ? u.jsx("div", {
                        className: "mt-2 p-2 text-emerald-100",
                        children:
                          "Workspace package saved · " +
                          Jte(download.byteLength) +
                          (download.summary ? ` (${download.summary.records} records)` : "")
                      })
                    : download
                      ? u.jsxs("div", {
                          className:
                            "mt-2 rounded-xl border border-emerald-700/70 bg-emerald-950/20 p-2 text-[11px] text-emerald-100",
                          children: [
                            u.jsx("div", {
                              className:
                                "text-[10px] uppercase tracking-[0.15em] text-emerald-200/80",
                              children: "Package ready · " + Jte(download.byteLength)
                            }),
                            download.summary
                              ? u.jsx("div", {
                                  className: "mt-0.5 text-[10px] text-emerald-100/60",
                                  children:
                                    `${download.summary.records} ${download.summary.records === 1 ? "record" : "records"}` +
                                    (download.summary.complete ? " · Complete" : " · Selection")
                                })
                              : null,
                            u.jsxs("label", {
                              className:
                                "mt-1 block text-[10px] uppercase tracking-[0.14em] text-emerald-100/60",
                              children: [
                                "Download-Alias",
                                u.jsx("input", {
                                  type: "text",
                                  value: alias,
                                  onChange: (event) => setAlias(event.target.value),
                                  placeholder: GP,
                                  className:
                                    "mt-1 w-full rounded border border-emerald-600/50 bg-neutral-950/70 px-2 py-1 text-[11px] normal-case tracking-normal text-emerald-50 outline-none focus:border-emerald-300"
                                })
                              ]
                            }),
                            u.jsx("a", {
                              href: download.url,
                              download: downloadName(download),
                              onClick: () => {
                                const saved = download;
                                window.setTimeout(
                                  () =>
                                    setDownload((current) =>
                                      current === saved ? (Ox(current), null) : current
                                    ),
                                  4000
                                );
                              },
                              className:
                                "mt-1 block rounded border border-emerald-500/70 bg-emerald-900/35 px-2 py-1.5 text-center font-semibold text-emerald-50 hover:bg-emerald-800/45",
                              children: "Save Now"
                            }),
                            u.jsx("div", {
                              className: "mt-1 truncate text-[10px] text-emerald-100/60",
                              children: downloadName(download)
                            })
                          ]
                        })
                      : null,
                  error
                    ? u.jsx("div", {
                        className:
                          "mt-2 rounded-lg border border-rose-800/70 bg-rose-950/25 px-2 py-1.5 text-[10px] leading-relaxed text-rose-100/85",
                        children: error
                      })
                    : null,
                  choices
                ]
              })
            : null
        ]
      }),
      u.jsx(r4, { side: "right" })
    ]
  });
}
/* Same visual grammar and lifecycle for the always-visible header and the local Master Recording rack.
   The two buttons present ONE recorder state and never create independent recording owners. */
function __XenRecordEnoughButton({
  recordingActive,
  recordingDurationLabel,
  onActivate,
  placement = "header"
}) {
  const isRack = placement === "rack";
  const [liveLabel, setLiveLabel] = P.useState(() =>
    recordingActive && globalThis.__XenLiveRecClock?.active
      ? globalThis.__XenLiveRecClock.label
      : ""
  );
  P.useEffect(() => {
    if (!recordingActive) {
      setLiveLabel("");
      return;
    }
    const clk = globalThis.__XenLiveRecClock;
    if (!clk?.subscribe) return;
    if (clk.active && clk.label) setLiveLabel(clk.label);
    return clk.subscribe((act, _ms, lbl) => {
      setLiveLabel(act && lbl ? lbl : "");
    });
  }, [recordingActive]);
  const shownDuration = recordingActive && liveLabel ? liveLabel : recordingDurationLabel;
  return u.jsx("button", {
    type: "button",
    onClick: onActivate,
    "data-xen-header-record": isRack ? undefined : true,
    "data-xen-rack-record": isRack ? true : undefined,
    "data-xen-record-visual": true,
    "data-xen-record-active": recordingActive ? "true" : "false",
    "data-xen-header-recording": isRack ? undefined : recordingActive ? "true" : "false",
    "data-xen-rack-recording": isRack ? (recordingActive ? "true" : "false") : undefined,
    className: `rounded border px-3 py-1.5 text-xs font-semibold tracking-[0.08em] ${isRack ? "xen-master-rec-trigger " : ""}${recordingActive ? "xen-enough-finish border-red-500 bg-red-950/55 text-red-100 shadow-[0_0_18px_rgba(248,113,113,0.18)]" : "border-fuchsia-500/80 bg-fuchsia-950/35 text-fuchsia-100 hover:bg-fuchsia-900/35"}`,
    title: recordingActive
      ? isRack
        ? "Finish recording"
        : "Finish recording and jump to Master Recording"
      : "Start Master Recording",
    "aria-label": recordingActive ? "Enough! Finish recording" : "Rec · Start Master Recording",
    children: recordingActive
      ? u.jsxs("span", {
          className: "xen-enough-layers",
          children: [
            u.jsx("span", {
              className: "xen-enough-veil xen-enough-veil--left",
              "aria-hidden": "true"
            }),
            u.jsx("span", {
              className: "xen-enough-veil xen-enough-veil--right",
              "aria-hidden": "true"
            }),
            u.jsx("span", { className: "xen-enough-ripples", "aria-hidden": "true" }),
            u.jsx("span", { className: "xen-enough-filaments", "aria-hidden": "true" }),
            u.jsx("span", { className: "xen-enough-legend", children: `Enough! ${shownDuration}` })
          ]
        })
      : "Rec"
  });
}
function ene({ recordingActive: e, recordingDurationLabel: t, onToggleRecordingFromHeader: n }) {
  return u.jsx(__XenRecordEnoughButton, {
    recordingActive: e,
    recordingDurationLabel: t,
    onActivate: n,
    placement: "header"
  });
}
const _x = "xensonar:audible-dropout-marker";
function $j(e) {
  typeof window > "u" ||
    typeof CustomEvent > "u" ||
    window.dispatchEvent(new CustomEvent(_x, { detail: e }));
}
async function jF(/** @type {BaseAudioContext} */ e, /** @type {string} */ t, /** @type {string} */ n, /** @type {(...args: any[]) => any} */ r = () => {}) {
  if (!e.audioWorklet || typeof e.audioWorklet.addModule != "function")
    throw (r("audio-worklet-unavailable", {}), new Error(`${n}: AudioWorklet unavailable`));
  const a = typeof window > "u" ? "" : (window.location?.protocol ?? ""),
    o = [],
    i = async (/** @type {string} */ s, l = !1) => {
      const c = `${s}-module${l ? "-fallback" : ""}`;
      let /** @type {string | undefined} */ d;
      try {
        return (
          (d =
            s === "data"
              ? `data:application/javascript;charset=utf-8,${encodeURIComponent(t)}`
              : URL.createObjectURL(new Blob([t], { type: "application/javascript" }))),
          r(`${c}-attempt`, { protocol: a }),
          await e.audioWorklet.addModule(d),
          r(`${c}-loaded`, {}),
          !0
        );
      } catch (p) {
        return (
          r(`${c}-failed`, { error: p }),
          o.push(`${s}:${p instanceof Error ? p.message : String(p)}`),
          !1
        );
      } finally {
        s === "blob" && d && URL.revokeObjectURL(d);
      }
    };
  if (
    !(a === "file:" && (await i("data"))) &&
    !(
      typeof Blob < "u" &&
      typeof URL < "u" &&
      typeof URL.createObjectURL == "function" &&
      (await i("blob"))
    ) &&
    !(a !== "file:" && (await i("data", !0)))
  )
    throw (
      r("register-failed", { errors: o }),
      new Error(`Unable to load ${n} AudioWorklet module (${o.join(" | ")})`)
    );
}
const mne = 1,
  GF = 1048576,
  HF = 32 * 1024 * 1024;
/** Bytes of samples and LoopSampleMap. @param {number} e samples @param {number} t channels @param {number} n sample rate */
function pne(e, t, n) {
  const r = Math.max(24, Math.min(128, Math.round(n * 0.0012)));
  return e * (t * 4 + 9) + 16 * Math.ceil(e / r);
}
/** Does it own its memory, so that it can be handed over? */
function TA(/** @type {Float32Array | Float64Array | Uint8Array} */ e) {
  return (
    e.buffer instanceof ArrayBuffer && e.byteOffset === 0 && e.byteLength === e.buffer.byteLength
  );
}
/** Is the map from the worker the right one? @param {import('../../ts/live/residentVoices').LoopSampleMap | null | undefined} e @param {number} t sample rate @param {number} n samples @param {number} r sourceId @param {boolean} [a] look at every value */
function hne(e, t, n, r, a = !1) {
  if (
    !e ||
    e.version !== mne ||
    e.sourceId !== r ||
    !Number.isInteger(r) ||
    r < 1 ||
    n < 2 ||
    n > GF ||
    t < 8e3 ||
    t > 192e3 ||
    !Number.isFinite(t) ||
    e.sr !== t ||
    e.n !== n ||
    e.duration !== n / t ||
    e.hop !== Math.max(24, Math.min(128, Math.round(t * 0.0012))) ||
    !(e.base instanceof Float64Array) ||
    e.base.length !== n ||
    !(e.cross instanceof Uint8Array) ||
    e.cross.length !== n ||
    !TA(e.base) ||
    !TA(e.cross)
  )
    return !1;
  const o = Math.ceil(n / e.hop),
    i = [e.amp, e.slope, e.energy, e.peak];
  for (const s of i) if (!(s instanceof Float32Array) || s.length !== o || !TA(s)) return !1;
  if (a) {
    for (let s = 0; s < n; s++) if (!Number.isFinite(e.base[s]) || e.cross[s] > 1) return !1;
    for (const s of i) for (let l = 0; l < s.length; l++) if (!Number.isFinite(s[l])) return !1;
  }
  return !0;
}
/* TS-MOD-39: Deterministic grain dither & 160-sample Hann window delegated to src/ts/runtime/grainSyncAndDiagnostics.ts */
function zx(e) {
  return __XenTs_grainSyncAndDiagnostics.pseudoRandomSigned(e);
}
function gne(e) {
  return __XenTs_grainSyncAndDiagnostics.computeGrainJitterSeed(e);
}
function bne(e) {
  return __XenTs_grainSyncAndDiagnostics.computeGrainTimeDitherSec(e);
}
function yne(e) {
  return __XenTs_grainSyncAndDiagnostics.computeGrainSourceDitherSec(e);
}
function Sne(e) {
  return __XenTs_grainSyncAndDiagnostics.applyGrainTimeDither(e);
}
const vne = __XenTs_grainSyncAndDiagnostics.GRAIN_HANN_WINDOW_160;
/** Can the worklet play it? @param {import('../../ts/live/residentVoices').LoopGrainProgram | null | undefined} e */
function Ane(e) {
  if (!e || !e.tuning) return !1;
  const t = e.tuning;
  return (
    (e.mode === void 0 || e.mode === "base" || e.mode === "fragment") &&
    Number.isFinite(e.transportAnchorSec) &&
    Number.isFinite(e.desiredLoopDurationSec) &&
    e.desiredLoopDurationSec >= 0.25 &&
    Number.isFinite(e.loopStartSec) &&
    e.loopStartSec >= 0 &&
    Number.isFinite(e.loopEndSec) &&
    e.loopEndSec > e.loopStartSec &&
    Number.isFinite(e.stepSec) &&
    e.stepSec >= 0.008 &&
    e.stepSec <= 0.056 &&
    Number.isFinite(e.windowSec) &&
    e.windowSec >= 0.024 &&
    e.windowSec <= 0.12 &&
    Number.isFinite(e.rawTargetHz) &&
    (e.entryRootHz === null || Number.isFinite(e.entryRootHz)) &&
    (e.sessionAnchorHz === null || Number.isFinite(e.sessionAnchorHz)) &&
    (e.smoothedRootHz === null || Number.isFinite(e.smoothedRootHz)) &&
    (e.mode === "fragment" || !t.microCutSafety) &&
    Number.isFinite(t.maxGrains) &&
    t.maxGrains >= 1 &&
    t.maxGrains <=
      Math.max(5, Math.round((e.mode === "fragment" ? 480 : 400) * Math.max(0.008, e.stepSec))) &&
    Number.isFinite(t.grainWindowScale) &&
    t.grainWindowScale >= 0.72 &&
    t.grainWindowScale <= 1.48 &&
    Number.isFinite(t.grainSpacingScale) &&
    t.grainSpacingScale >= 0.52 &&
    t.grainSpacingScale <= 2.2 &&
    Number.isFinite(t.jitterScale) &&
    t.jitterScale >= 0 &&
    t.jitterScale <= 3.5 &&
    Number.isFinite(t.sourceDurationScale) &&
    t.sourceDurationScale >= 0.5 &&
    t.sourceDurationScale <= 1.85 &&
    Number.isFinite(t.sourceStartGuardMs) &&
    Number.isFinite(t.grainTimeDitherMs) &&
    Number.isFinite(t.grainSourceDitherMs) &&
    Number.isFinite(t.microCutSearchRadiusMs)
  );
}
