/**
 * Material Forge Room Entry (js-019-xen-room-lab)
 *
 * Opens the lazy-loaded Material Forge / SpectralForge room IIFE and owns core
 * room navigation, visibility context, and top-level view wrappers.
 * Domain subsystems are modularized sequentially across:
 *   - 01b_lab_forge_voices.js           (Forge Voices offline DSP & Synth Lab)
 *   - 02b_lab_spectral_canvas_and_tools (PCM spectrum owner, paint canvas r4e, tool rail & stamps)
 *   - 02c_lab_raw_audio_and_intake      (Mic capture, raw loop editor lGe, trim/detail RGe)
 *   - 02d_lab_workspace_and_hearing     (Hydrated workspace __CGeHydrated, hearing & Donor selector)
 *   - 02e_lab_donor_v2_analysis         (Carrier/Donor V2 timbre tensor, atom/regime analysis)
 *   - 02f_lab_synthetic_forge_room      (SpectralForge workspace BWe, room shells OWe/jWe/WWe)
 *   - 03..05_lab_donor_workshop_*       (Donor Workshop panels, Dual Donor & 4-mode dialog)
 */
(()=>{"use strict";

/* P30 – upper-layer page navigation. Does not affect UP's Synth Lab target.
 * Scroll both the page and any actual scrollable Forge ancestor to the top;
 * never scroll the Stamp Library's independent thumbnail gallery. */
function __forgeScrollCompletelyUp(/** @type {HTMLButtonElement} */ target) {
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const options = /** @type {ScrollToOptions} */ ({ top: 0, behavior: reduce ? "auto" : "smooth" });
  let el = target?.parentElement;
  while (el && el !== document.documentElement) {
    const style = window.getComputedStyle?.(el);
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(style?.overflowY || "")) {
      if (typeof el.scrollTo === "function") el.scrollTo(options);
      else el.scrollTop = 0;
    }
    el = el.parentElement;
  }
  window.scrollTo(options);
}
function __forgeIsVisibleTarget(/** @type {Element | null | undefined} */ el) {
  if (!el) return false;
  if (typeof el.getClientRects === "function" && el.getClientRects().length === 0) return false;
  const st =
    typeof window !== "undefined" && window.getComputedStyle ? window.getComputedStyle(el) : null;
  if (st && (st.display === "none" || st.visibility === "hidden")) return false;
  return true;
}
function __forgeScrollUp(/** @type {HTMLButtonElement} */ trigger) {
  const gateway = trigger?.closest?.("[data-material-intake-gateway]") || document;
  const waveOpen = !!(
    globalThis.__XenWaveUIW01?.anyOpen?.() || gateway?.querySelector?.('[data-xwe-editor="open"]')
  );
  const snapTarget =
    gateway?.querySelector?.(".xwe-song-snap")?.closest?.(".xwe-song-caption") ||
    document.querySelector(".xwe-song-snap")?.closest?.(".xwe-song-caption");
  const candidates = waveOpen
    ? [
        snapTarget,
        gateway?.querySelector?.(".xwe-song-caption"),
        gateway?.querySelector?.(".xwe-song-parts"),
        document.querySelector(".xwe-song-caption"),
        document.querySelector(".xwe-song-parts")
      ]
    : [
        document.querySelector('[aria-label="Collapse Synth Lab"]'),
        document.querySelector('[aria-label="Expand Synth Lab"]'),
        document.querySelector('[data-forge-synth-lab-header="true"]'),
        document.querySelector("#spectralforge-station-draw")
      ];
  const target = candidates.find(__forgeIsVisibleTarget) || candidates.find(Boolean);
  if (!target) return false;
  target.scrollIntoView({
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
    inline: "nearest"
  });
  return true;
}

/* The return trip from the top right corner lands at the actual lower UP anchor. */
function __forgeScrollToForgeActionRack() {
  const target =
    document.querySelector(".xen-forge-action-rack>.xen-forge-up-triangle") ||
    document.querySelector(".xen-forge-action-rack");
  target?.scrollIntoView({
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth",
    block: "end",
    inline: "nearest"
  });
}
/* Gold is the full-page return, cyan is the original rack shortcut.
   Scroll only the click target's containing scroll chains, not inner galleries. */
function __forgeScrollCompletelyDown(/** @type {HTMLButtonElement} */ target) {
  const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
    ? "auto"
    : "smooth";
  let el = target?.parentElement;
  while (el && el !== document.documentElement) {
    const style = window.getComputedStyle?.(el);
    if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(style?.overflowY || "")) {
      if (typeof el.scrollTo === "function") el.scrollTo({ top: el.scrollHeight, behavior });
      else el.scrollTop = el.scrollHeight;
    }
    el = el.parentElement;
  }
  window.scrollTo({
    top: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0),
    behavior
  });
}
/* Details stay semantic and native; only the expensive panel leaves the
   horizontal rack's clipped overflow. Geometry updates only when open. */
function __forgePositionCarrierFilterPanel(/** @type {HTMLDetailsElement | null | undefined} */ details) {
  if (!details?.open) return;
  const trigger = details.querySelector("summary"),
    panel = details.querySelector(".xen-carrier-filter-panel");
  if (!trigger || !panel) return;
  const box = trigger.getBoundingClientRect(),
    width = Math.min(426, Math.max(240, innerWidth - 20));
  const left = Math.max(10, Math.min(innerWidth - width - 10, box.right - width));
  const below = box.bottom + 7;
  // The filter chevron points DOWN. Never silently flip the overlay above it.
  // If the button sits at the viewport foot, expose space by scrolling its
  // actual scrollable parent, at most once per opening (not on every scroll).
  const room = innerHeight - below - 8;
  if (room < Math.min(210, innerHeight * 0.42) && details.dataset?.forgeFilterAutoScroll !== "1") {
    if (details.dataset) details.dataset.forgeFilterAutoScroll = "1";
    trigger.scrollIntoView?.({ behavior: "auto", block: "start", inline: "nearest" });
    if (typeof requestAnimationFrame === "function")
      requestAnimationFrame(() => __forgePositionCarrierFilterPanel(details));
  }
  panel.style.left = Math.round(left) + "px";
  panel.style.top = Math.round(below) + "px";
  panel.style.width = width + "px";
  panel.style.maxHeight = Math.max(0, room) + "px";
}
/* FractaliaForgeLab & EmiliaForgeLab live in src/rooms/01_lab_sub_labs.js */
function __F347OnsetText(body) {
  const e = body?.onsetEvidence;
  if (!e) return "No onset estimate available.";
  if (e.kind === "transient")
    return (
      "Possible attack · " +
      (e.startSec * 1000).toFixed(0) +
      "–" +
      (e.endSec * 1000).toFixed(0) +
      " ms · " +
      (e.confidence * 100).toFixed(0) +
      " % evidence"
    );
  if (e.kind === "level-rise")
    return "Gradual Onset · " + (e.endSec * 1000).toFixed(0) + " ms · no sharp attack";
  return (
    (e.kind === "selection-boundary"
      ? "Sound Already Present at Selection Boundary"
      : "Onset Undetermined") + " · no attack claimed"
  );
}
function __f35622LibraryPagination(/** @type {import('../ts/forge/embodimentReport').SavedDonor[]} */ items, /** @type {string} */ filter, /** @type {number} */ page) {
  const matches = items.filter((x) =>
    (x.name + " " + x.sourceLabel + " " + (x.tags ?? []).join(" "))
      .toLocaleLowerCase()
      .includes(filter.toLocaleLowerCase().trim())
  );
  const pageSize = 8,
    pageCount = Math.max(1, Math.ceil(matches.length / pageSize)),
    safePage = Math.min(page, pageCount - 1),
    visible = matches.slice(safePage * pageSize, (safePage + 1) * pageSize);
  return { matches, pageCount, safePage, visible };
}
/**
 * The Donor Library as it is drawn; what happens is decided in `__F347Library`.
 * @param {{ runtime: any, route: any, items: import('../ts/forge/embodimentReport').SavedDonor[], loaded: boolean, filter: string, setFilter: (text: string) => void, name: string, setName: (text: string) => void, message: string, saving: boolean, busy: boolean, active: string | null | undefined, apply: (id: string) => Promise<void>, save: () => Promise<void>, favorite: (item: import('../ts/forge/embodimentReport').SavedDonor) => Promise<void>, matches: import('../ts/forge/embodimentReport').SavedDonor[], pageCount: number, safePage: number, visible: import('../ts/forge/embodimentReport').SavedDonor[], setPage: import('../ts/runtime/react').SetState<number> }} props
 */
function __f35622LibraryView({
  runtime,
  route,
  items,
  loaded,
  filter,
  setFilter,
  name,
  setName,
  message,
  saving,
  busy,
  active,
  apply,
  save,
  favorite,
  matches,
  pageCount,
  safePage,
  visible,
  setPage
}) {
  return u.jsxs("section", {
    className: "f347-library f348-library",
    "data-f347-donor-library": "true",
    "aria-label": "Donor Library",
    children: [
      u.jsxs("div", {
        className: "f347-library-heading",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("h3", { children: "01 · Donor Library" }),
              u.jsx("p", {
                children:
                  "Load saved audio selections. The carrier figure is preserved when switching donors."
              })
            ]
          }),
          u.jsx("span", {
            className: "f341-muted",
            children: loaded ? items.length + " saved selections" : "Loading library …"
          })
        ]
      }),
      u.jsxs("div", {
        className: "f347-library-tools",
        children: [
          u.jsx("input", {
            "aria-label": "Search Workshop Library",
            placeholder: "Search name, file or tag",
            value: filter,
            onChange: (e) => {
              setFilter(e.currentTarget.value);
              setPage(0);
            }
          }),
          u.jsx("input", {
            "aria-label": "Name Audio Selection",
            placeholder: "Name Audio Selection",
            value: name,
            maxLength: 100,
            onChange: (e) => setName(e.currentTarget.value)
          }),
          u.jsx("button", {
            type: "button",
            disabled: busy || !runtime.model || !name.trim(),
            onClick: () => void save(),
            children: saving ? "Saving …" : "Save Audio Selection"
          })
        ]
      }),
      loaded && !matches.length
        ? u.jsx("p", {
            className: "f341-muted",
            children: items.length
              ? "No matching entries."
              : "No saved audio selections for this browser origin yet. You can save a loaded selection here."
          })
        : null,
      u.jsx("div", {
        className: "f347-library-items",
        children: visible.map((item) =>
          u.jsxs(
            "div",
            {
              className: "f347-library-item f348-library-item",
              "aria-current": active === item.id,
              children: [
                u.jsxs("div", {
                  children: [
                    u.jsx("strong", { title: item.name, children: item.name }),
                    u.jsx("small", {
                      title: item.sourceLabel,
                      children:
                        item.sourceLabel +
                        " · " +
                        Number(item.selectionStartSec).toFixed(2) +
                        "–" +
                        Number(item.selectionStartSec + item.selectionDurationSec).toFixed(2) +
                        " s" +
                        (item.tags?.length ? " · " + item.tags.join(", ") : "")
                    })
                  ]
                }),
                u.jsx("button", {
                  type: "button",
                  "aria-label":
                    (item.favorite ? "Remove favorite: " : "Mark as favorite: ") + item.name,
                  disabled: busy,
                  onClick: () => void favorite(item),
                  children: item.favorite ? "★" : "☆"
                }),
                u.jsx("button", {
                  type: "button",
                  disabled: busy,
                  "aria-label": (active === item.id ? "Reload: " : "Load donor: ") + item.name,
                  onClick: () => void apply(item.id),
                  children: active === item.id ? "Reload" : "Load donor"
                })
              ]
            },
            item.id
          )
        )
      }),
      pageCount > 1
        ? u.jsxs("nav", {
            className: "f348-library-pages",
            "aria-label": "Bibliotheksseiten",
            children: [
              u.jsx("span", {
                children: safePage + 1 + " / " + pageCount + " · " + matches.length + " Treffer"
              }),
              u.jsx("button", {
                type: "button",
                "aria-label": "Vorherige Bibliotheksseite",
                disabled: safePage === 0,
                onClick: () => setPage((n) => Math.max(0, n - 1)),
                children: "‹ Back"
              }),
              u.jsx("button", {
                type: "button",
                "aria-label": "Next library page",
                disabled: safePage >= pageCount - 1,
                onClick: () => setPage((n) => Math.min(pageCount - 1, n + 1)),
                children: "Weiter ›"
              })
            ]
          })
        : null,
      busy && !saving
        ? u.jsxs("p", {
            role: "status",
            children: [
              route.message || "Analyzing donor …",
              " ",
              u.jsx("button", {
                type: "button",
                onClick: () => __ForgeDonorRoutingF317.cancel(),
                children: "Cancel"
              })
            ]
          })
        : null,
      message ? u.jsx("p", { role: "status", children: message }) : null,
      u.jsxs("details", {
        className: "f348-library-help",
        children: [
          u.jsx("summary", { children: "What data are stored here?" }),
          u.jsx("p", {
            className: "f341-muted",
            children:
              "Library = audio + selection. Recipe preset = transfer controls. Donor variant = controls + markings for this particular selection."
          })
        ]
      })
    ]
  });
}
function __f35622WorkbenchDock({ showLibrary, showRack, setShowLibrary, setShowRack, action }) {
  return showLibrary || showRack
    ? u.jsxs("aside", {
        className: "f349-library-dock f351-side-dock",
        "aria-label": "Donor Library & Combination Rack",
        children: [
          showLibrary
            ? u.jsxs("section", {
                id: "f351-library-panel",
                className: "f351-side-card f351-library-card",
                children: [
                  u.jsxs("div", {
                    className: "f351-card-bar",
                    children: [
                      u.jsx("span", { children: "01 / SOUND MATERIAL" }),
                      action("Collapse", () => setShowLibrary(false), false, {
                        "aria-label": "Collapse Donor Library"
                      })
                    ]
                  }),
                  u.jsx(__F347Library, {})
                ]
              })
            : null,
          showRack
            ? u.jsxs("section", {
                id: "f351-combination-panel",
                className: "f351-side-card f351-rack-card",
                children: [
                  u.jsxs("div", {
                    className: "f351-card-bar",
                    children: [
                      u.jsx("span", { children: "02 / KLANGKOMBINATION" }),
                      action("Collapse", () => setShowRack(false), false, {
                        "aria-label": "Collapse Combination Rack"
                      })
                    ]
                  }),
                  u.jsx(__F351CombinationRack, {})
                ]
              })
            : null
        ]
      })
    : null;
}
function __F347Library() {
  const runtime = cU(),
    route = P.useSyncExternalStore(
      __ForgeDonorRoutingF317.subscribe,
      __ForgeDonorRoutingF317.getSnapshot,
      __ForgeDonorRoutingF317.getSnapshot
    );
  const [items, setItems] = P.useState(/** @type {import('../ts/forge/embodimentReport').SavedDonor[]} */ ([])),
    [loaded, setLoaded] = P.useState(false),
    [filter, setFilter] = P.useState(""),
    [name, setName] = P.useState(""),
    [message, setMessage] = P.useState(""),
    [saving, setSaving] = P.useState(false),
    [page, setPage] = P.useState(0),
    alive = P.useRef(false);
  P.useEffect(() => {
    alive.current = true;
    let serial = 0;
    const refresh = async () => {
      const n = ++serial;
      try {
        const list = await __DonorLibraryF36.donorLibrary.list();
        if (alive.current && n === serial) {
          setItems(list);
          setLoaded(true);
        }
      } catch (e) {
        if (alive.current) {
          setLoaded(true);
          setMessage("Could not read library: " + (e.message ?? e));
        }
      }
    };
    void refresh();
    window.addEventListener("xensonar:donor-library-changed", refresh);
    return () => {
      alive.current = false;
      serial++;
      window.removeEventListener("xensonar:donor-library-changed", refresh);
    };
  }, []);
  P.useEffect(() => {
    setName((runtime.source?.fileName ?? "").replace(/\.[^.]+$/, ""));
  }, [runtime.source]);
  const busy = saving || route.phase !== "idle" || runtime.phase === "analyzing",
    active = __ForgeDonorRoutingF317.activeId();
  const apply = async (/** @type {string} */ id) => {
    setMessage("");
    __ForgeDonorRoutingF317.setDraft(id);
    try {
      await new Promise((resolve, reject) => {
        /** Answered by the intake (02d); `handled` stays false when nobody listens. */
        const req = { id, resolve, reject, handled: false };
        window.dispatchEvent(
          new CustomEvent("xensonar:forge:apply-library-donor", { detail: req })
        );
        if (!req.handled)
          reject(
            Error(
              "Please open the Forge Sound Material panel; the library interface is not ready yet."
            )
          );
      });
      if (alive.current)
        setMessage(
          "Donor loaded and activated for the figure. The sound material has been reanalyzed."
        );
    } catch (e) {
      if (alive.current && e.name !== "AbortError")
        setMessage("Could not load donor: " + (e.message ?? e));
    }
  };
  const save = async () => {
    if (busy || !runtime.source) return;
    setSaving(true);
    setMessage("");
    try {
      const s = runtime.source;
      await __DonorLibraryF36.donorLibrary.save(name, "", {
        source: {
          label: s.fileName,
          durationSec: s.originalDuration,
          sampleRate: s.sampleRate,
          channelCount: s.channelCount,
          sourceAsset: s
        },
        selection: {
          fineLoopRange: { startSec: s.importStartSec, durationSec: s.importDurationSec },
          detailViewport: { startSec: s.importStartSec, durationSec: s.importDurationSec }
        },
        readMode: s.projectionReadMode ?? "hybrid",
        sourceAdapterId: "local-file"
      });
      window.dispatchEvent(new Event("xensonar:donor-library-changed"));
      if (alive.current)
        setMessage(
          "Audio selection saved to the Donor Library. Transfer recipes are saved separately below."
        );
    } catch (e) {
      if (alive.current) setMessage("Save failed: " + (e.message ?? e));
    } finally {
      if (alive.current) setSaving(false);
    }
  };
  const favorite = async (/** @type {import('../ts/forge/embodimentReport').SavedDonor} */ item) => {
    try {
      await __DonorLibraryF36.donorLibrary.favorite(item.id, !item.favorite);
      window.dispatchEvent(new Event("xensonar:donor-library-changed"));
    } catch (e) {
      if (alive.current) setMessage(e.message ?? String(e));
    }
  };
  const { matches, pageCount, safePage, visible } = __f35622LibraryPagination(items, filter, page);
  return __f35622LibraryView({
    runtime,
    route,
    items,
    loaded,
    filter,
    setFilter,
    name,
    setName,
    message,
    saving,
    busy,
    active,
    apply,
    save,
    favorite,
    matches,
    pageCount,
    safePage,
    visible,
    setPage
  });
}
function __F347Memory() {
  const hostRef = P.useRef(/** @type {HTMLDivElement | null} */ (null));
  const [state, setState] = P.useState(() => __ForgeF33.experimentStatePersistenceStatus());
  P.useEffect(() => {
    const same = (a, b) =>
      a &&
      b &&
      a.restoring === b.restoring &&
      a.lastError === b.lastError &&
      a.protectingSavedState === b.protectingSavedState &&
      a.lastSavedAt === b.lastSavedAt &&
      a.lastRestoredAt === b.lastRestoredAt &&
      a.restoreComplete === b.restoreComplete;
    const refresh = () => {
      if (document.hidden || (hostRef.current && hostRef.current.offsetParent === null)) return;
      const next = __ForgeF33.experimentStatePersistenceStatus();
      setState((prev) => (same(prev, next) ? prev : next));
    };
    refresh();
    const timer = setInterval(refresh, 800);
    return () => clearInterval(timer);
  }, []);
  const time = state.lastSavedAt || state.lastRestoredAt;
  const text = state.restoring
    ? "Browser storage: loading saved state …"
    : state.lastError
      ? "Browser storage: " +
        state.lastError +
        (state.protectingSavedState ? " · existing state remains protected." : "")
      : state.lastSavedAt
        ? "Browser storage: state saved · " + new Date(time).toLocaleTimeString()
        : state.lastRestoredAt
          ? "Browser storage: state restored"
          : state.restoreComplete
            ? "Browser storage: autosave enabled"
            : "Checking browser storage …";
  return u.jsxs("div", {
    ref: hostRef,
    className: "f347-memory",
    role: "status",
    "data-f347-memory": "true",
    children: [
      u.jsx("span", { children: text }),
      u.jsx("button", {
        type: "button",
        disabled: state.restoring || !state.restoreComplete || state.protectingSavedState,
        onClick: async () => {
          await __f333Persistence?.saveNow();
          setState(__ForgeF33.experimentStatePersistenceStatus());
        },
        children: "Save Current State"
      }),
      state.protectingSavedState
        ? u.jsx("button", {
            type: "button",
            disabled: state.restoring,
            onClick: async () => {
              await __f333Persistence?.restore();
              setState(__ForgeF33.experimentStatePersistenceStatus());
            },
            children: "Reload Saved State"
          })
        : null
    ]
  });
}
function xse(e) {
  return bG(e.samples, e.sampleRate, e);
}
function Gse(e) {
  if (e)
    return JSON.stringify({
      durationSec: e.durationSec,
      rmsMean: e.rmsMean,
      rmsVariance: e.rmsVariance,
      transientScore: e.transientScore,
      brightnessScore: e.brightnessScore,
      sustainScore: e.sustainScore,
      fitRoute: e.fitRoute,
      bridgeProfile: e.bridgeProfile,
      materialProfile: e.materialProfile,
      recommendedSettings: e.recommendedSettings,
      summary: e.summary
    });
}
/* TS-MOD-12: registerSpectralForgeSourceAsset -> src/ts/runtime/lifecycleRegistries.ts */
const {
  safeSpectralForgeSourceAssetMeta: Uge,
  spectralForgeSourceAssetResourceId: Kge,
  registerSpectralForgeSourceAsset: g3
} = __XenTs_lifecycleRegistries;
/** Name of the nearest tempered note. */
function NFe(/** @type {number} */ e) {
  const t = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
    n = 12 * Math.log2(e / 440) + 69,
    r = Math.round(n),
    a = Math.floor(r / 12) - 1,
    o = ((r % 12) + 12) % 12;
  return `${t[o]}${a}`;
}
/**
 * Names what a build was made from; another key means it is out of date.
 * @param {number} e revision of the drawing
 * @param {number} t bars
 */
function rBe(e, t) {
  return { key: `carrier:${e}:${t}`, updatedAt: Date.now() };
}
function aBe(e) {
  if (!e) return null;
  const t = e.analysisCache
    ? `${e.analysisCache.width}:${e.analysisCache.height}:${e.sampleRate}:${e.importDurationSec}`
    : "raw";
  return { key: `donor:${e.fileName}:${t}`, updatedAt: Date.now() };
}
/**
 * Key of a proof render; the same key plays the same buffer again.
 * @param {{ sourceRevision: number, renderMethod?: string, registerPolicy?: string, kind: string }} e
 */
function dNe(e) {
  return [
    xB,
    "proof",
    __F341Workbench.fingerprint(),
    Math.max(0, Math.floor(e.sourceRevision)),
    e.renderMethod || "spectral",
    e.registerPolicy || "resonance",
    e.kind
  ].join("|");
}
/**
 * Plays the donor by itself, without the figure. Any newer action (`generation`) makes this one void.
 * @param {string} e which proof
 * @param {() => void} t when it ends
 * @returns {Promise<boolean>}
 */
async function S5e(e, t) {
  Vt.stop();
  const n = Vt.getSnapshot();
  if (!n.source || !n.model) throw new Error("Please extract timbre first.");
  const r = dNe({
      sourceRevision: n.sourceRevision,
      renderMethod: n.model.renderMethod ?? "spectral",
      registerPolicy: n.model.bodyV3?.registerPolicy ?? "resonance",
      kind: e
    }),
    a = Vt.beginRender(e);
  Vt.setPlaybackStopHandler(() => xt.stop());
  const o = () => Vt.getSnapshot().generation === a,
    i = () => {
      o() && (Vt.finish(a), t?.());
    };
  try {
    const s = await xt.playDonorProofPreview(n.source, n.model, e, i, () => !o(), {
      cacheKey: r,
      onRenderProgress: (l) => Vt.reportRenderProgress(a, l)
    });
    return (s && o() ? Vt.markPlaying(a) : i(), s && o());
  } catch (s) {
    throw (o() && Vt.failPlayback(a, s), s);
  }
}
function v5e() {
  const e = cU(),
    figPrepared = pe(
      (s) => !!e.preparedFigureKey && e.preparedFigureRenderVersion === s.renderVersion
    ),
    ready = !!e.source && !!e.model,
    phase = ["analyzing", "rendering", "playing", "error"].includes(e.phase) ? e.phase : "idle",
    generation = P.useRef(0),
    [active, setActive] = P.useState(/** @type {string | null} */ (null));
  const stop = () => {
    Vt.stop();
    setActive(null);
  };
  P.useEffect(
    () => () => {
      generation.current++;
      Vt.stop();
    },
    []
  );
  const input = P.useCallback((/** @type {Xen.SourceAsset | null} */ source, /** @type {number} */ start, /** @type {number} */ duration) => {
    const before = Vt.getSnapshot().generation;
    Vt.invalidateInput(source, start, duration);
    if (Vt.getSnapshot().generation !== before) generation.current++;
  }, []);
  const hear = async (/** @type {string} */ kind) => {
    const before = Vt.getSnapshot();
    if (before.phase === "playing" || before.phase === "rendering") {
      Vt.stop();
      setActive(null);
      if (before.auditionKind === kind) return false;
    }
    // Always reconcile with the selected purple mask: an older extracted model may be stale.
    try {
      await __f3562EnsureDonor();
    } catch (error) {
      console.warn("[F3.56.11] Donor Preview", error);
      return false;
    }
    if (!Vt.selectDonor()) return false;
    const s = pe.getState();
    s.setCarrierDonorV2DonorUseMode("timbre_projection");
    setActive(kind);
    try {
      const played =
        kind === "carrier"
          ? await LU(
              s.spectralData,
              Zp(s.materialExport.bars, s.materialExport.bpm, s.materialExport.beatsPerBar),
              {
                loopPreview: s.materialExport.loopPreview,
                onPosition: (/** @type {number} */ position) => pe.getState().setPlayheadPosition(position),
                onEnd: () => {
                  setActive(null);
                  pe.getState().setPlayheadPosition(0);
                }
              }
            )
          : await S5e(kind, () => setActive(null));
      if (!played) setActive(null);
      return played;
    } catch (error) {
      setActive(null);
      return false;
    }
  };
  return {
    donorState: e,
    donorReady: ready,
    donorPhase: phase,
    donorError: e.error,
    donorRenderProgress: e.renderProgress,
    donorFigurePrepared: figPrepared,
    extractionGeneration: generation,
    donorProofActive: e.phase === "playing" || e.phase === "rendering" ? e.auditionKind : null,
    stopDonorAudition: stop,
    handleDonorInputChange: input,
    handleDonorPreview: () => hear("carrier"),
    handleDonorProof: hear,
    selectOtherHearing: () => {
      setActive(null);
      __F35611DonorIntent = false;
      Vt.selectCarrier();
    },
    donorRegisterPolicy: e.model?.bodyV3?.registerPolicy ?? "resonance",
    donorRegisterAvailable:
      !!e.model &&
      (e.model.renderMethod === "hybrid" ? e.model.hybrid?.kind === "periodic" : wB(e.model)),
    handleDonorRegisterPolicy: (/** @type {string} */ policy) => {
      setActive(null);
      Vt.setRegisterPolicy(policy);
    },
    donorRenderMethod: "hybrid",
    donorHybridAvailable: !!e.model?.hybrid,
    handleDonorRenderMethod: (/** @type {string} */ method) => {
      setActive(null);
      Vt.setRenderMethod(method);
    }
  };
}
function A5e(/** @type {number} */ e, t = 0) {
  return Number.isFinite(e) ? e : t;
}
function Po(/** @type {number} */ e) {
  return A5e(e).toFixed(2);
}
/** @returns {import('../ts/forge/embodimentReport').AudioStats} */
function BU(/** @type {AudioBuffer} */ e) {
  const t = e.getChannelData(0);
  let n = 0,
    r = 0,
    a = 0,
    o = 0,
    i = 0;
  const s = Math.max(64, Math.floor(e.sampleRate * 0.018));
  let l = 0;
  for (let d = 0; d < t.length; d += 1) {
    const p = t[d] ?? 0,
      f = Math.abs(p);
    if (
      ((n = Math.max(n, f)),
      (r += p * p),
      (a += f),
      (l += f),
      d >= s && (l -= Math.abs(t[d - s] ?? 0)),
      (i = Math.max(i, l / Math.min(s, d + 1))),
      d > 0)
    ) {
      const b = t[d - 1] ?? 0;
      ((b < 0 && p >= 0) || (b > 0 && p <= 0)) && (o += 1);
    }
  }
  const c = Math.max(1, t.length);
  return {
    durationSec: e.length / Math.max(1, e.sampleRate),
    peak: n,
    rms: Math.sqrt(r / c),
    meanAbs: a / c,
    zeroCrossingRate: o / c,
    envelopePeak: i
  };
}
/**
 * @param {{ donorUseMode: string, bars: number, bpm: number, durationSec: number }} e
 * @returns {import('../ts/forge/embodimentReport').MaterialPassport}
 */
function DU(e) {
  const t = e.donorUseMode === "synthetic_pigment";
  return {
    renderMode: "carrier_donor_v2",
    bars: e.bars,
    bpm: e.bpm,
    beatsPerBar: 4,
    durationSec: e.durationSec,
    donorUseMode: e.donorUseMode,
    rootFollowEligibility: {
      canSend: t,
      mode: t ? "synthetic" : "granular_audio",
      reason: t
        ? "Synthetic pigment can later be connected to Root Follow as a modulatable V2 plan."
        : e.donorUseMode === "timbre_projection"
          ? "Donor Projection is exported as a finished audio body; not a replaceable synthesis plan."
          : "Raw Texture Layer is sample/granular in character and requires a separate Root Follow audio mode."
    },
    materialspurEligibility: {
      canSend: !0,
      mode: e.donorUseMode !== "raw_texture_overlay" ? "synthetic_render" : "raw_granular_render",
      reason: "Bar count, BPM, and render duration are included in the V2 metadata contract."
    }
  };
}
/**
 * The report on a finished sound: checks for the reader, `metrics` for the machine, `warnings` in words.
 * @param {import('../ts/forge/embodimentReport').ReportSources} e
 */
function NU(e) {
  const t = Math.abs(e.audioStats.durationSec - e.loopMetadata.durationSec),
    n = t <= 0.025,
    r = e.fieldCoverageContract.bindingActiveColumnRatio,
    a = e.fieldCoverageContract.skeletonActiveColumnRatio,
    o = e.fieldCoverageContract.presenceActiveColumnRatio,
    i = e.audioStats.rms > 5e-4 && e.audioStats.peak > 0.01,
    s = e.rootFollowPlan ?? null,
    l =
      !!s &&
      s.eligible &&
      s.sourceKind === "synth" &&
      s.renderMode === "direct" &&
      !s.usesAudioBuffer &&
      !s.usesGranularPlayback &&
      !s.usesSamplePresets &&
      s.lineCount > 0 &&
      (s.activeDurationRatio >= 0.55 || s.coveredDurationBeats >= Math.max(1, s.totalBeats * 0.55)),
    /** @type {string[]} */ c = [];
  (n || c.push(`V2-Zeitvertrag abweichend: Δ ${t.toFixed(3)}s.`),
    o > 0.02 &&
      a < o * 0.45 &&
      c.push(`Skeleton only weakly covers the presence field: ${Po(a)} of ${Po(o)}.`),
    a > 0.02 &&
      r < a * 0.5 &&
      c.push(`Binding verliert viele Skeleton-Zeitspalten: ${Po(r)} of ${Po(a)}.`),
    i || c.push("V2-Render hat kaum messbare Energie."),
    e.loopMetadata.rootFollowEligibility.mode === "synthetic" &&
      !l &&
      c.push(
        "The V2 Root Follow plan has not yet been prepared as a bar-length purely synthetic pattern."
      ));
  const /** @type {import('../ts/forge/embodimentReport').ReportCheck[]} */ d = [
      {
        id: "v2_time_master",
        label: "V2 follows bar and tempo time",
        passed: n,
        detail: `Render ${e.audioStats.durationSec.toFixed(2)} s · target ${e.loopMetadata.durationSec.toFixed(2)} s · Δ ${t.toFixed(3)}s.`,
        severity: n ? "info" : "fail"
      },
      {
        id: "v2_presence_field",
        label: "Painted presence exists as a field",
        passed: o > 0.002,
        detail: `Presence columns ${Po(o)} · field cells ${e.fieldCoverageContract.fieldCellCount}.`,
        severity: o > 0.002 ? "info" : "fail"
      },
      {
        id: "v2_skeleton_coverage",
        label: "Carrier skeleton reads the field sufficiently",
        passed: o <= 0.002 || a >= o * 0.45,
        detail: `Presence ${Po(o)} → Skeleton ${Po(a)} · Verlust ${Po(e.fieldCoverageContract.presenceToSkeletonLossRatio)}.`,
        severity: o <= 0.002 || a >= o * 0.45 ? "info" : "warn"
      },
      {
        id: "v2_binding_coverage",
        label: "Binding reaches the interpreted shape",
        passed: a <= 0.002 || r >= a * 0.5,
        detail: `Skeleton ${Po(a)} → Binding ${Po(r)} · Verlust ${Po(e.fieldCoverageContract.skeletonToBindingLossRatio)}.`,
        severity: a <= 0.002 || r >= a * 0.5 ? "info" : "warn"
      },
      {
        id: "v2_render_energy",
        label: "V2 render generates a measurable sound body",
        passed: i,
        detail: `RMS ${e.audioStats.rms.toFixed(4)} · Peak ${e.audioStats.peak.toFixed(3)} · ZCR ${e.audioStats.zeroCrossingRate.toFixed(3)}.`,
        severity: i ? "info" : "fail"
      },
      {
        id: "v2_material_metadata",
        label: "Material Track metadata is complete",
        passed:
          e.loopMetadata.materialspurEligibility.canSend &&
          e.loopMetadata.bars > 0 &&
          e.loopMetadata.bpm > 0,
        detail: `${e.loopMetadata.bars} bars · ${e.loopMetadata.bpm} BPM · ${e.loopMetadata.durationSec.toFixed(2)} s · ${e.loopMetadata.materialspurEligibility.mode}.`,
        severity: "info"
      },
      {
        id: "v2_root_follow_synthetic_event",
        label: "Root Follow receives a synthetic V2 multi-line plan",
        passed: l || e.loopMetadata.rootFollowEligibility.mode !== "synthetic",
        detail: s
          ? `${s.mode} · Linien ${s.lineCount} · tracks ${s.trackCount} · coverage ${s.coveredDurationBeats.toFixed(2)}/${s.totalBeats.toFixed(2)} beats (${Po(s.activeDurationRatio)}) · AudioBuffer ${s.usesAudioBuffer ? "ja" : "no"} · granular ${s.usesGranularPlayback ? "ja" : "no"} · samples ${s.usesSamplePresets ? "ja" : "no"}.`
          : "No Root Follow plan in the V2 report.",
        severity: l || e.loopMetadata.rootFollowEligibility.mode !== "synthetic" ? "info" : "warn"
      }
    ],
    p = {
      timeMasterPass: n,
      renderVsLoopDeltaSec: t,
      presenceActiveColumnRatio: o,
      skeletonActiveColumnRatio: a,
      bindingActiveColumnRatio: r,
      presenceToSkeletonLossRatio: e.fieldCoverageContract.presenceToSkeletonLossRatio,
      skeletonToBindingLossRatio: e.fieldCoverageContract.skeletonToBindingLossRatio,
      earlyLatePresenceSkew: e.fieldCoverageContract.earlyLatePresenceSkew,
      earlyLateSkeletonSkew: e.fieldCoverageContract.earlyLateSkeletonSkew,
      earlyLateBindingSkew: e.fieldCoverageContract.earlyLateBindingSkew,
      anchorCount: e.carrierSummary?.anchorCount ?? 0,
      donorAtlasCellCount: e.donorAtlasSummary?.cellCount ?? 0,
      bindingCount: e.bindingSummary?.bindingCount ?? 0,
      materialAllocationCount: e.materialAllocationSummary?.allocationCount ?? 0,
      meanBindingConfidence: e.bindingSummary?.meanConfidence ?? 0,
      meanMaterialLeakRisk: e.materialAllocationSummary?.meanLeakRisk ?? 0,
      renderRms: e.audioStats.rms,
      renderPeak: e.audioStats.peak,
      renderZeroCrossingRate: e.audioStats.zeroCrossingRate,
      rootFollowLineCount: s?.lineCount ?? 0,
      rootFollowTrackCount: s?.trackCount ?? 0,
      rootFollowCoveredDurationBeats: s?.coveredDurationBeats ?? 0,
      rootFollowActiveDurationRatio: s?.activeDurationRatio ?? 0,
      rootFollowMaxLineDurationBeats: s?.maxLineDurationBeats ?? 0,
      rootFollowUsesGranularPlayback: s?.usesGranularPlayback ?? !1,
      rootFollowUsesSamplePresets: s?.usesSamplePresets ?? !1
    },
    f = s
      ? s.lineCount +
        " Linien · " +
        s.coveredDurationBeats.toFixed(1) +
        "/" +
        s.totalBeats.toFixed(1) +
        " beats"
      : "—",
    b = `V2 · ${e.loopMetadata.bars} bars @ ${Math.round(e.loopMetadata.bpm)} BPM · ${e.loopMetadata.durationSec.toFixed(2)}s · Presence ${Po(o)} → Skeleton ${Po(a)} → Binding ${Po(r)} · RMS ${e.audioStats.rms.toFixed(3)} · ${e.loopMetadata.donorUseMode} · RootFollow ${f}`;
  return {
    createdAt: Date.now(),
    validationMode: "carrier_donor_v2",
    sourceSignature: e.sourceSignature,
    loopMetadata: e.loopMetadata,
    checks: d,
    metrics: p,
    rootFollowPlan: s,
    v2: {
      carrierSummary: e.carrierSummary,
      continuitySummary: e.continuitySummary,
      donorSummary: e.donorSummary,
      donorAtlasSummary: e.donorAtlasSummary,
      gestaltFieldSummary: e.gestaltFieldSummary,
      materialFieldSummary: e.materialFieldSummary,
      bindingSummary: e.bindingSummary,
      materialAllocationSummary: e.materialAllocationSummary,
      transferProfile: e.transferProfile,
      fieldCoverageContract: e.fieldCoverageContract
    },
    conditions: { v2_combined: e.audioStats },
    warnings: c,
    summaryLine: b
  };
}
/** @param {import('../ts/forge/carrierReading').PaintedSkeleton} e */
function x5e(e) {
  return e.anchorsByTime.flat();
}
/**
 * @param {import('../ts/forge/carrierReading').PaintedSkeleton} e
 * @returns {import('../ts/forge/embodimentReport').SkeletonSummary}
 */
function OU(e) {
  const t = x5e(e),
    n = t.length,
    r = e.anchorsByTime.reduce((l, c) => Math.max(l, c.length), 0),
    a = e.width > 0 ? n / e.width : 0,
    o = n > 0 ? t.reduce((l, c) => l + c.energy, 0) / n : 0,
    i = t.reduce((l, c) => (!l || c.energy > l.energy ? c : l), /** @type {import('../ts/forge/carrierReading').PaintedAnchor | null} */ (null)),
    s = { tonal: 0, cluster: 0, noise: 0, transient: 0 };
  for (const l of t) s[l.regime] += 1;
  return {
    anchorCount: n,
    peakPolyphony: r,
    meanAnchorsPerFrame: a,
    meanAnchorEnergy: o,
    strongestAnchorHz: i?.centerHz ?? null,
    regimeCounts: s
  };
}
/** @param {import('../ts/forge/embodimentReport').SkeletonLinks} e */
function M5e(e) {
  const t = e.links.length,
    n = t > 0 ? e.links.reduce((o, i) => o + i.continuityScore, 0) / t : 0,
    r = t > 0 ? e.links.reduce((o, i) => o + i.deltaBins, 0) / t : 0,
    a = t > 0 ? e.links.reduce((o, i) => Math.max(o, i.continuityScore), 0) : 0;
  return { linkCount: t, meanContinuityScore: n, meanDeltaBins: r, strongestContinuityScore: a };
}
function $O(/** @type {number} */ e, /** @type {number} */ t) {
  return t <= 1e-9 ? 0 : clampUnit(e / t);
}
function _U(/** @type {number} */ e, /** @type {number} */ t) {
  return (e - t) / Math.max(1e-6, e + t);
}
function zU(/** @type {boolean[]} */ e) {
  let /** @type {number | null} */ t = null,
    /** @type {number | null} */ n = null,
    r = 0;
  for (let a = 0; a < e.length; a += 1) e[a] && ((r += 1), t === null && (t = a), (n = a));
  return { first: t, last: n, count: r };
}
/**
 * Columns in which the skeleton has an anchor.
 * @param {import('../ts/forge/carrierReading').PaintedSkeleton | null | undefined} e
 * @returns {import('../ts/forge/embodimentReport').ColumnCoverage}
 */
function w5e(e) {
  const t = Math.max(0, e?.width ?? 0),
    n = Array.from({ length: t }, () => !1);
  let r = 0,
    a = 0;
  const o = Math.max(1, Math.floor(t / 2));
  if (e)
    for (let s = 0; s < t; s += 1) {
      const l = e.anchorsByTime[s] ?? [];
      l.length > 0 && (n[s] = !0);
      const c = l.reduce((d, p) => d + Math.max(0, p.energy), 0);
      s < o ? (r += c) : (a += c);
    }
  const i = zU(n);
  return { ...i, ratio: t > 0 ? i.count / t : 0, skew: i.count > 0 ? _U(r, a) : 0 };
}
/**
 * Columns whose anchors were given a donor cell.
 * @param {import('../ts/forge/carrierReading').PaintedSkeleton | null | undefined} e
 * @param {readonly import('../ts/forge/embodimentReport').BoundAnchor[] | null | undefined} t
 * @returns {import('../ts/forge/embodimentReport').ColumnCoverage}
 */
function R5e(e, t) {
  const n = Math.max(0, e?.width ?? 0),
    r = Array.from({ length: n }, () => !1);
  let a = 0,
    o = 0;
  const i = Math.max(1, Math.floor(n / 2)),
    s = /** @type {Map<string, import('../ts/forge/carrierReading').PaintedAnchor>} */ (new Map());
  if (e) for (const c of e.anchorsByTime) for (const d of c) s.set(d.id, d);
  for (const c of t ?? []) {
    const d = s.get(c.carrierAnchorId);
    if (!d) continue;
    const p = d.timeIndex;
    if (p < 0 || p >= n) continue;
    r[p] = !0;
    const f = Math.max(0, d.energy) * Math.max(0, c.confidence || 0);
    p < i ? (a += f) : (o += f);
  }
  const l = zU(r);
  return { ...l, ratio: n > 0 ? l.count / n : 0, skew: l.count > 0 ? _U(a, o) : 0 };
}
/**
 * @param {import('../ts/forge/embodimentReport').PresenceField} e
 * @param {import('../ts/forge/carrierReading').PaintedSkeleton | null | undefined} t
 * @param {readonly import('../ts/forge/embodimentReport').BoundAnchor[] | null | undefined} n
 * @returns {import('../ts/forge/embodimentReport').FieldCoverage}
 */
function jU(e, t, n) {
  const r = Math.max(1, e.width || t?.width || 1),
    a = w5e(t),
    o = R5e(t, n),
    i = clampUnit(e.stats.activeDurationRatio),
    s = clampUnit(a.ratio),
    l = clampUnit(o.ratio);
  return {
    width: r,
    presenceActiveColumnRatio: i,
    skeletonActiveColumnRatio: s,
    bindingActiveColumnRatio: l,
    presenceToSkeletonLossRatio: $O(Math.max(0, i - s), Math.max(1e-6, i)),
    skeletonToBindingLossRatio: $O(Math.max(0, s - l), Math.max(1e-6, s)),
    earlyLatePresenceSkew: e.stats.earlyLateEnergySkew,
    earlyLateSkeletonSkew: a.skew,
    earlyLateBindingSkew: o.skew,
    firstPresenceColumn: e.stats.firstActiveColumn,
    lastPresenceColumn: e.stats.lastActiveColumn,
    firstSkeletonColumn: a.first,
    lastSkeletonColumn: a.last,
    firstBindingColumn: o.first,
    lastBindingColumn: o.last,
    activePresenceColumnCount: e.stats.activeColumnCount,
    activeSkeletonColumnCount: a.count,
    activeBindingColumnCount: o.count,
    fieldCellCount: e.stats.activeCellCount,
    paintedEnergyDurationRatio: i,
    maxColumnEnergy: e.stats.maxColumnEnergy,
    meanActiveColumnEnergy: e.stats.meanActiveColumnEnergy
  };
}
function GU(/** @type {Xen.SpectralGrid} */ e, /** @type {number} */ t) {
  const n = e.data.slice(),
    r = new Float32Array(n.length);
  return {
    width: e.width,
    height: e.height,
    durationSec: t,
    carrierTrace: n,
    orderedField: r,
    bodyField: r,
    residualField: r,
    transientField: r,
    compositeField: n,
    builtFromSignature: "carrier-donor-v2:donor-projection:carrier-view"
  };
}
function C5e(/** @type {Xen.Props<'spectralData'>} */ e) {
  const t = IR(e.spectralData, e.meter.intendedLoopDurationSec, {
      maxAnchorsPerFrame: 8,
      minPeakAmplitude: 0.025,
      verticalSmoothingRadius: 1,
      minPeakDistanceBins: 2
    }),
    n = OU(t),
    r = DU({
      ...e.meter,
      durationSec: e.meter.intendedLoopDurationSec,
      donorUseMode: "timbre_projection"
    }),
    a = ev(e.spectralData),
    o = BU(e.renderedBuffer),
    i = NU({
      sourceSignature: e.sourceSignature,
      loopMetadata: r,
      audioStats: o,
      carrierSummary: n,
      continuitySummary: null,
      donorSummary: null,
      donorAtlasSummary: null,
      gestaltFieldSummary: null,
      materialFieldSummary: null,
      bindingSummary: null,
      materialAllocationSummary: null,
      transferProfile: e.current.transferProfile,
      fieldCoverageContract: jU(a.presence, t, []),
      rootFollowPlan: null
    }),
    s = [...Array(e.renderedBuffer.numberOfChannels).keys()].every((l) =>
      e.renderedBuffer.getChannelData(l).every(Number.isFinite)
    );
  return (
    (i.checks = [
      {
        id: "projection-finite",
        label: "Finite Audio Signal",
        passed: s,
        severity: s ? "info" : "fail",
        detail: "Computed PCM samples verified."
      },
      {
        id: "projection-duration",
        label: "Time Follows the Figure",
        passed: i.metrics.timeMasterPass,
        severity: i.metrics.timeMasterPass ? "info" : "fail",
        detail: `Duration ${o.durationSec.toFixed(3)} s.`
      },
      {
        id: "projection-headroom",
        label: "Output level",
        passed: o.peak <= 0.98,
        severity: o.peak <= 0.98 ? "info" : "warn",
        detail: `Peak ${o.peak.toFixed(3)}, RMS ${o.rms.toFixed(3)}.`
      }
    ]),
    (i.warnings = [
      "Atlas/binding metrics do not apply to this direct material projection. This report does not assess subjective sound quality."
    ]),
    (i.summaryLine = `Donor body · ${n.anchorCount} carrier anchors · ${o.durationSec.toFixed(2)} s · peak ${o.peak.toFixed(3)}`),
    {
      mode: "carrier_donor_v2",
      sourceSignature: e.sourceSignature,
      buffer: e.renderedBuffer,
      loopMetadata: r,
      report: i,
      rootFollowConfig: null,
      rootFollowPlan: null,
      rootFollowGranularProfile: null,
      donorMaterialProfile: null,
      syntheticRootFollow: !1
    }
  );
}
function eA(/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, Math.round(e))) : t;
}
function VU(/** @type {Xen.Props<'spectralData'>} */ e) {
  const t = Math.max(1, e.spectralData.width),
    n = Math.max(1, e.spectralData.height),
    r = eA(Math.min(e.x0, e.x1), 0, t - 1),
    a = eA(Math.max(e.x0, e.x1), 0, t - 1),
    o = eA(Math.min(e.y0, e.y1), 0, n - 1),
    i = eA(Math.max(e.y0, e.y1), 0, n - 1);
  return a < r || i < o
    ? null
    : { x0: r, x1: a, y0: o, y1: i, reason: e.reason || "spectral-forge-edit" };
}
function P5e(/** @type {Xen.Props<'spectralData'>} */ e) {
  const t = Math.max(1, Number.isFinite(e.radius) ? e.radius : 1);
  return VU({
    spectralData: e.spectralData,
    x0: e.x - t,
    x1: e.x + t,
    y0: e.y - t,
    y1: e.y + t,
    reason: e.reason
  });
}
// Harmonics, formants, delay, transformed stamps, and linked editing can
// change cells outside the edit metadata used for audio invalidation.
const __forgeBoundedDisplayBrushes = new Set([
  "brush",
  "hardBrush",
  "line",
  "noiseBrush",
  "spray",
  "morph",
  "smudge",
  "dodgeBurn",
  "blurSharpen",
  "threshold",
  "sourceTrace"
]);
function I5e(/** @type {Xen.Props<'spectralData'>} */ e) {
  (e.ports.invalidateAudioBuffer(), e.ports.setAudioBufferDirty(!0));
  const t = /** @type {import('../ts/forge/embodimentReport').DrawnRegion | null | undefined} */ (e.dirty);
  if (t) {
    const n = t.reason ?? `spectral-forge-${e.activeTool}-edit`;
    typeof t.x == "number" && typeof t.y == "number"
      ? P5e({
          spectralData: e.spectralData,
          x: t.x,
          y: t.y,
          radius: Math.max(1, t.radius ?? e.defaultBrushSize ?? 1),
          reason: n
        })
      : typeof t.x0 == "number" &&
        typeof t.x1 == "number" &&
        typeof t.y0 == "number" &&
        typeof t.y1 == "number" &&
        VU({ spectralData: e.spectralData, x0: t.x0, x1: t.x1, y0: t.y0, y1: t.y1, reason: n });
  }
  e.ports.triggerRender();
}
function E5e(/** @type {string} */ e) {
  switch (e) {
    case "workbench_plus_body":
      return "Workbench + Source";
    case "lab_only":
      return "Lab";
    case "workbench_only":
    default:
      return "Workbench";
  }
}
function F5e(/** @type {Xen.Props<'spectralData' | 'sourceAsset'>} */ e) {
  CB[e.activeTool];
  const {
      brushSize: t,
      intensity: n,
      hardness: r,
      numHarmonics: a,
      harmonicDecay: o,
      sprayDensity: i,
      eraseMode: s,
      grainSize: l
    } = e.settings,
    { spectralData: c, x: d, y: p } = e;
  switch (e.activeTool) {
    case "brush":
      (c.applyBrush(d, p, t, n, r, s, l), e.syncForge3Region(d, p, t));
      break;
    case "hardBrush":
      (e.forge3Mode && e.bodyLinkedMode
        ? e.forge3Field.applySteinmetz(c, d, p, t, n, s, l)
        : c.applyBrush(d, p, t, n, 1, s, l),
        e.syncForge3Region(d, p, t));
      break;
    case "harmonicBrush":
      (c.applyHarmonicBrush(d, p, t, n, r, a, o, c.height, s, l), e.syncForge3Region(d, p, t));
      break;
    case "noiseBrush":
      (c.applyNoiseBrush(d, p, t, n, s, l), e.syncForge3Region(d, p, t));
      break;
    case "spray":
      (c.applySpray(d, p, t, n, i, s, l), e.syncForge3Region(d, p, t));
      break;
    case "smudge":
      (c.applySmudge(d, p, t, n, 0, 0, l), e.syncForge3Region(d, p, t));
      break;
    case "dodgeBurn":
      (c.applyDodgeBurn(d, p, t, n, r, s, l), e.syncForge3Region(d, p, t));
      break;
    case "blurSharpen":
      (c.applyBlurSharpen(d, p, t, n, r, s), e.syncForge3Region(d, p, t));
      break;
    case "delaySmear":
      (c.applyDelaySmear(d, p, t, n, r, s, l), e.syncForge3Region(d, p, t));
      break;
    case "threshold":
      (c.applyThresholdBrush(d, p, t, n, r, s, l), e.syncForge3Region(d, p, t));
      break;
    case "sourceTrace": {
      const f = e.sourceAsset?.analysisCache;
      (f &&
        (c.applySourceTrace(d, p, t, n, r, f.data, f.width, f.height, f.transientEnvelope, s, l),
        e.forge3Mode &&
          e.bodyLinkedMode &&
          e.sourceAsset &&
          e.forge3Field.applySourceTraceMetadata(c, e.sourceAsset, d, p, t, n, r, s)),
        e.syncForge3Region(
          d,
          p,
          t,
          e.forge3Mode && e.bodyLinkedMode && e.sourceAsset ? "preserve" : "reseed"
        ));
      break;
    }
    case "formant":
      (c.applyFormantStamp(d, p, e.settings.formantVowel, n, c.height, t, s, l),
        e.syncForge3Region(d, p, t));
      break;
  }
}
/** Hz → row of the picture, `t` = its height. */
function WU(/** @type {number} */ e, /** @type {number} */ t) {
  return (1 - Math.log(e / 20) / Math.log(1e3)) * t;
}
function T5e(/** @type {Pick<import('../ts/forge/carrierReading').PaintedAnchor, 'regime'>} */ e) {
  switch (e.regime) {
    case "transient":
      return "rgba(251, 191, 36, 0.95)";
    case "cluster":
      return "rgba(236, 72, 153, 0.92)";
    case "noise":
      return "rgba(148, 163, 184, 0.88)";
    case "tonal":
    default:
      return "rgba(167, 139, 250, 0.95)";
  }
}
function L5e(/** @type {{ continuityScore: number }} */ e) {
  return `rgba(192, 132, 252, ${Math.max(0.18, Math.min(0.82, e.continuityScore * 0.88)).toFixed(3)})`;
}
function B5e(e) {
  if (!e) return null;
  switch (e.dominantRegister) {
    case "low":
      return "rgba(56, 189, 248, 0.92)";
    case "high":
      return "rgba(251, 191, 36, 0.92)";
    case "mid":
    default:
      return "rgba(74, 222, 128, 0.92)";
  }
}
function ForgePCMSpectrumView({ frame }) {
  const visible = P.useContext(__ForgeWorkspaceVisibility);
  return visible ? u.jsx(ForgePCMSpectrumOwner, { frame }) : null;
}
