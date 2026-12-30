/**
 * Canonical Room — Sample Import, Variant Resolution & Compose Dialogs
 *
 * Part of js-018-xen-room-canonical. Owns sample/project import workflows,
 * canonical variant availability helpers (yje, Sje, qp, vje), and compose modals.
 */

/* Extracted from src/rooms/canonical.js: Import Slot Listing, Sample Rack Browser & Compose Dialogs */
function yje(e) {
  return e === bje;
}
function Sje(/** @type {import('../ts/melodic/melodicRoom').ImportChoice | null} */ e) {
  return !!(e?.audioPaintDetail || e?.audioPaintRepairDetail);
}
/**
 * Can this material be played in that way?
 * @param {import('../ts/melodic/melodicRoom').ImportChoice | null} e
 * @param {import('../ts/melodic/melodicRoom').ImportMode | string} t
 */
function qp(e, t) {
  if (yje(t)) {
    const r = !!e?.rawAudioReady;
    return {
      mode: t,
      kind: "raw-audio",
      ready: r,
      reason: r
        ? void 0
        : (e?.rawAudioReason ??
          "Raw Audio is unavailable for this entry because no rendered audio body is ready.")
    };
  }
  const n = !!(e?.structuredCarrierModesReady && e?.audioPaintDetail),
    field = t === "last-hearing";
  const ready = n && (!field || /** @type {import('../ts/melodic/melodicRoom').ImportChoice} */ (e).audioPaintDetail?.fieldAvailable !== false);
  return {
    mode: t,
    kind: "structured-carrier",
    ready,
    reason: ready
      ? void 0
      : field && n
        ? /** @type {import('../ts/melodic/melodicRoom').ImportChoice} */ (e).audioPaintDetail?.fieldReason || "No compatible Fretless Field machine is available."
        : (e?.structuredCarrierModesReason ??
          "Scattered and monotone require a valid carrier-field contract with pattern voices.")
  };
}
function vje(/** @type {import('../ts/melodic/melodicRoom').ImportChoice | null} */ e) {
  return Object.fromEntries(gje.map((t) => [t, qp(e, t)]));
}
const __XenImportSlotListing = (() => {
  const key = "xensonar:melodic-import-hidden:v1",
    listeners = new Set();
  let cache = null;
  function snapshot() {
    if (cache) return cache;
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      cache = Object.freeze(Array.isArray(value) ? value.filter((x) => typeof x === "string") : []);
    } catch {
      cache = Object.freeze([]);
    }
    return cache;
  }
  function publish(ids) {
    localStorage.setItem(key, JSON.stringify(ids));
    cache = Object.freeze(ids);
    for (const fn of listeners) fn();
  }
  window.addEventListener("xensonar:import-slots-restore", () => {
    cache = null;
    for (const fn of listeners) fn();
  });
  window.addEventListener("storage", (event) => {
    if (event.key === key) {
      cache = null;
      for (const fn of listeners) fn();
    }
  });
  return Object.freeze({
    snapshot,
    subscribe: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    remove: (ids) => publish([...new Set([...snapshot(), ...ids])]),
    restore: () => publish([])
  });
})();
function X7e({
  open: e,
  busy: t,
  entries: n,
  selectedId: r,
  anchorDraft: a,
  roundedAnchorPreview: o,
  audioPaintVariant: i,
  onAudioPaintVariantChange: s,
  onClose: l,
  onSelect: c,
  onAnchorDraftChange: d,
  onConfirm: p,
  onRepairAudioPaintEntry: f,
  onEditAudioPaintEntry: b,
  actionMessage: g
}) {
  const hidden = P.useSyncExternalStore(
      __XenImportSlotListing.subscribe,
      __XenImportSlotListing.snapshot,
      __XenImportSlotListing.snapshot
    ),
    [removeLane, setRemoveLane] = P.useState(null),
    [removeIds, setRemoveIds] = P.useState([]),
    [confirmRemove, setConfirmRemove] = P.useState(false),
    [removeError, setRemoveError] = P.useState(null);
  P.useEffect(() => {
    if (!e) {
      setRemoveLane(null);
      setRemoveIds([]);
      setConfirmRemove(false);
    }
  }, [e]);
  const toggleRemove = (id) => {
    setConfirmRemove(false);
    setRemoveIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };
  const commitRemove = () => {
    try {
      __XenImportSlotListing.remove(removeIds);
      if (removeIds.includes(__XenMaterialStandalonePreview.activeId()))
        __XenMaterialStandalonePreview.stop();
      if (removeIds.includes(r))
        c(n.find((item) => !hidden.includes(item.id) && !removeIds.includes(item.id))?.id ?? "");
      setRemoveIds([]);
      setConfirmRemove(false);
      setRemoveLane(null);
      setRemoveError(null);
    } catch (error) {
      setRemoveError(error.message);
    }
  };
  if (!e) return null;
  n = n.filter((item) => !hidden.includes(item.id));
  const y = n.find((E) => E.id === r) ?? null,
    x = Sje(y),
    A = vje(y),
    v = qp(y, x ? i : "grained"),
    w = v.kind === "raw-audio",
    R = v.ready,
    k = v.reason ?? null;
  return u.jsx("div", {
    className: "fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4",
    onClick: () => {
      t || l();
    },
    children: u.jsxs("div", {
      className:
        "w-full max-w-7xl rounded-2xl border border-fuchsia-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60",
      onClick: (E) => E.stopPropagation(),
      children: [
        u.jsxs("div", {
          className: "flex items-start justify-between gap-3",
          children: [
            u.jsxs("div", {
              children: [
                u.jsx("div", {
                  className: "text-[10px] uppercase tracking-[0.3em] text-fuchsia-300/80",
                  children: "Import Material Track"
                }),
                u.jsx("div", {
                  className: "mt-1 text-base font-semibold text-fuchsia-50",
                  children: "Choose Import Channel"
                }),
                u.jsx("div", {
                  className: "mt-1 text-fuchsia-100/75",
                  children:
                    "Choose the carrier/material body, then the pink-track mode: Fretless Field, Scattered, Raw Audio, or Monotone."
                })
              ]
            }),
            u.jsx("button", {
              type: "button",
              onClick: () => {
                t || l();
              },
              className:
                "rounded-full border border-fuchsia-800/70 px-3 py-1 text-base font-bold leading-none text-fuchsia-100 hover:bg-fuchsia-950/40",
              children: "×"
            })
          ]
        }),
        u.jsxs("div", {
          className: "mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,0.36fr)]",
          "data-xensonar-material-import-dialog-layout": "lanes-left-controls-right",
          "data-xensonar-material-import-selects-disabled": "true",
          children: [
            u.jsx("div", {
              className: "grid gap-4 lg:grid-cols-2",
              "data-xensonar-material-import-lanes": "side-by-side",
              children: $7e.map((E) => {
                const F = n.filter((B) => B.lane === E.lane),
                  L = E.lane === "raw-audio";
                return u.jsxs(
                  "div",
                  {
                    className: `rounded border p-3 ${L ? "border-emerald-800/50 bg-emerald-950/10" : "border-fuchsia-900/50 bg-fuchsia-950/20"}`,
                    "data-xensonar-material-import-lane": E.lane,
                    children: [
                      u.jsxs("div", {
                        className: "flex items-start justify-between gap-3",
                        children: [
                          u.jsxs("div", {
                            children: [
                              u.jsx("div", {
                                className: `mb-1 text-[10px] uppercase tracking-[0.25em] ${L ? "text-emerald-100/75" : "text-fuchsia-200/70"}`,
                                children: E.title
                              }),
                              u.jsx("div", {
                                className: "mb-2 text-[10px] leading-relaxed text-fuchsia-100/60",
                                children: E.hint
                              })
                            ]
                          }),
                          u.jsx("button", {
                            type: "button",
                            disabled: t,
                            onClick: () => {
                              setRemoveLane(removeLane === E.lane ? null : E.lane);
                              setRemoveIds([]);
                              setConfirmRemove(false);
                            },
                            className:
                              "shrink-0 rounded border border-red-700/60 px-2 py-1 text-[10px] text-red-200",
                            children: removeLane === E.lane ? "Cancel Remove" : "Remove"
                          }),
                          L
                            ? u.jsx("span", {
                                className:
                                  "shrink-0 rounded-full border border-emerald-700/50 px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-emerald-100/75",
                                children: "active"
                              })
                            : u.jsx("span", {
                                className:
                                  "shrink-0 rounded-full border border-fuchsia-800/50 px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-fuchsia-100/60",
                                children: "Lab"
                              })
                        ]
                      }),
                      u.jsx("div", {
                        className: "max-h-[24rem] space-y-2 overflow-y-auto pr-1",
                        children:
                          F.length === 0
                            ? u.jsx("div", {
                                className:
                                  "rounded border border-dashed border-fuchsia-900/50 px-3 py-3 text-[11px] text-fuchsia-100/70",
                                children: E.empty
                              })
                            : F.map((B, O) => {
                                const T = B.id === r,
                                  _ = B.lane === "audio-paint" && !B.transferReady;
                                return u.jsxs(
                                  "div",
                                  {
                                    className: `grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 rounded-xl border px-3 py-2 text-left transition ${B.transferReady ? "" : "opacity-90"} ${removeIds.includes(B.id) ? "border-red-500 bg-red-950/50 text-red-100" : T ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-neutral-800 bg-black/20 text-neutral-200 hover:bg-neutral-900/80"}`,
                                    "data-xensonar-material-import-audio-paint-repair": _
                                      ? "visible"
                                      : void 0,
                                    children: [
                                      u.jsx("button", {
                                        type: "button",
                                        "aria-disabled": !B.transferReady,
                                        disabled: t,
                                        onClick: () =>
                                          removeLane === E.lane ? toggleRemove(B.id) : c(B.id),
                                        className:
                                          "min-w-0 w-full text-left disabled:cursor-not-allowed",
                                        children: u.jsxs("div", {
                                          className: "min-w-0",
                                          children: [
                                            u.jsx("div", {
                                              className: "truncate font-semibold",
                                              children: B.name
                                            }),
                                            u.jsxs("div", {
                                              className:
                                                "truncate whitespace-nowrap text-[10px] text-neutral-500",
                                              children: [
                                                "Slot ",
                                                O + 1,
                                                " · ",
                                                B.bars,
                                                " bars · ",
                                                B.role,
                                                " · ",
                                                B.renderMode
                                              ]
                                            }),
                                            !B.transferReady && B.disabledReason
                                              ? u.jsx("div", {
                                                  className: "mt-1 text-[10px] text-amber-200/80",
                                                  children: B.disabledReason
                                                })
                                              : null
                                          ]
                                        })
                                      }),
                                      removeLane === E.lane
                                        ? u.jsx("button", {
                                            type: "button",
                                            disabled: t,
                                            onClick: () => toggleRemove(B.id),
                                            "aria-pressed": removeIds.includes(B.id),
                                            "aria-label":
                                              (removeIds.includes(B.id) ? "Deselect " : "Select ") +
                                              B.name +
                                              " for slot removal",
                                            className:
                                              "h-8 w-8 rounded border border-red-500/70 text-xl font-bold text-red-400",
                                            children: "×"
                                          })
                                        : u.jsx(__XenMaterialImportPreviewButton, {
                                            entry: B,
                                            disabled: t || !B.rawAudioReady
                                          }),
                                      _
                                        ? u.jsxs("div", {
                                            className:
                                              "mt-2 flex flex-wrap gap-2 border-t border-fuchsia-900/35 pt-2",
                                            children: [
                                              u.jsx("button", {
                                                type: "button",
                                                disabled: t || !B.canRebuildAudioPaint || !f,
                                                onClick: () => void f?.(B.id),
                                                className:
                                                  "rounded border border-pink-600/80 bg-pink-950/35 px-2.5 py-1 text-[10px] font-semibold text-pink-100 hover:bg-pink-900/35 disabled:cursor-not-allowed disabled:opacity-35",
                                                title:
                                                  "Recalculate the Fretless pink-track plan from the saved SpectralForge project and apply it without changing rooms.",
                                                children: "Import"
                                              }),
                                              u.jsx("button", {
                                                type: "button",
                                                disabled: t || !B.canEditAudioPaint || !b,
                                                onClick: () => void b?.(B.id),
                                                className:
                                                  "rounded border border-cyan-700/80 bg-cyan-950/25 px-2.5 py-1 text-[10px] font-semibold text-cyan-100 hover:bg-cyan-900/30 disabled:cursor-not-allowed disabled:opacity-35",
                                                title:
                                                  "Open the figure in SpectralForge and in the Lab Library.",
                                                children: "Edit"
                                              })
                                            ]
                                          })
                                        : null
                                    ]
                                  },
                                  B.id
                                );
                              })
                      }),
                      removeLane === E.lane
                        ? u.jsxs("div", {
                            className: "mt-2 flex flex-wrap items-center gap-2 text-red-100",
                            children: [
                              u.jsx("span", {
                                className: "text-[10px]",
                                children: confirmRemove
                                  ? "Remove these slots from this list? Originals and existing tracks remain in the archive."
                                  : "Select slots to remove from this list. Originals remain in the archive."
                              }),
                              u.jsx("button", {
                                type: "button",
                                disabled: t || !removeIds.length,
                                onClick: () =>
                                  confirmRemove ? commitRemove() : setConfirmRemove(true),
                                className: "rounded border border-red-500 px-2 py-1 text-[10px]",
                                children: confirmRemove
                                  ? "Confirm Remove"
                                  : "Delete Selected (" + removeIds.length + ")"
                              }),
                              removeError
                                ? u.jsx("span", { role: "alert", children: removeError })
                                : null
                            ]
                          })
                        : null
                    ]
                  },
                  E.lane
                );
              })
            }),
            u.jsxs("aside", {
              className: "flex flex-col gap-3",
              "data-xensonar-material-import-controls": "right-column",
              children: [
                u.jsxs("div", {
                  className: "rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                      children: "Initial Placement"
                    }),
                    u.jsx("div", {
                      className: "mt-1 text-[10px] leading-relaxed text-fuchsia-100/75",
                      children:
                        "Sets only where the new track initially appears. The first drag or click selects the anchor fret step. With Raw Audio, the unmodified raw audio is heard there without granular pitch modulation; normal dragging remains fully active afterward."
                    }),
                    u.jsxs("div", {
                      className: "mt-3 flex items-center gap-2",
                      children: [
                        u.jsx("input", {
                          type: "text",
                          value: a,
                          onChange: (E) => d(E.target.value),
                          placeholder: "z. B. 55",
                          className:
                            "w-full rounded border border-fuchsia-900/60 bg-black/30 px-2 py-2 text-fuchsia-50"
                        }),
                        u.jsx("span", { className: "text-xs text-fuchsia-100/75", children: "Hz" })
                      ]
                    }),
                    u.jsx("div", {
                      className:
                        "mt-2 rounded border border-fuchsia-900/40 bg-black/20 px-3 py-2 text-[10px] text-fuchsia-100/75",
                      children: o
                        ? `Start position in grid: ${o.label} · ${o.hz.toFixed(2)} Hz`
                        : "No active pitch grid yet."
                    })
                  ]
                }),
                x
                  ? u.jsxs("label", {
                      className: "block rounded border border-pink-900/50 bg-pink-950/20 p-3",
                      "data-xensonar-material-import-audio-paint-variant": "true",
                      children: [
                        u.jsx("span", {
                          className: "text-[10px] uppercase tracking-[0.25em] text-pink-200/70",
                          children: "Pink-Track Mode"
                        }),
                        u.jsx("select", {
                          value: i,
                          onChange: (E) => s(E.currentTarget.value),
                          className:
                            "mt-2 w-full rounded border border-pink-900/70 bg-black/40 px-2 py-2 text-pink-50",
                          children: VM.map((E) => {
                            const L = !A[E.id].ready;
                            return u.jsxs(
                              "option",
                              {
                                value: E.id,
                                disabled: !E.enabled || L,
                                children: [E.label, E.enabled && !L ? "" : "· unavailable"]
                              },
                              E.id
                            );
                          })
                        }),
                        u.jsx("span", {
                          className: "mt-1 block text-[10px] text-pink-100/60",
                          children: VM.find((E) => E.id === i)?.description ?? "Pink Track Mode"
                        })
                      ]
                    })
                  : u.jsxs("div", {
                      className: "rounded border border-emerald-900/45 bg-emerald-950/10 p-3",
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.25em] text-emerald-100/75",
                          children: "Raw Audio Path"
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-[10px] leading-relaxed text-emerald-50/65",
                          children: "This entry uses the Material Track import contract."
                        })
                      ]
                    }),
                u.jsxs("div", {
                  className:
                    "flex flex-col gap-2 rounded border border-fuchsia-900/40 bg-fuchsia-950/20 p-3",
                  children: [
                    g
                      ? u.jsx("div", {
                          className:
                            "rounded border border-amber-800/60 bg-amber-950/25 px-2 py-1.5 text-[10px] text-amber-100",
                          "data-xensonar-material-import-action-message": "true",
                          children: g
                        })
                      : null,
                    u.jsx("div", {
                      className: "text-[10px] leading-relaxed text-fuchsia-100/75",
                      children:
                        k ||
                        (x
                          ? w
                            ? "Raw Audio uses the rendered sound body as a pink sample/material track."
                            : "This mode writes a structured pink carrier figure into Melodic Loop."
                          : "Raw Audio is imported as the material base; longer material extends the bar count.")
                    }),
                    y
                      ? u.jsxs("div", {
                          className: "text-[10px] text-fuchsia-100/55",
                          children: [y.bpm.toFixed(1), " BPM · ", y.bars, " bars"]
                        })
                      : null,
                    u.jsx("button", {
                      type: "button",
                      disabled: !y || !R || t,
                      onClick: () => void p(),
                      className:
                        "mt-auto w-full rounded border border-fuchsia-700 bg-fuchsia-950/35 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-900/35 disabled:opacity-40",
                      children: "Send to Melodic Loop"
                    })
                  ]
                })
              ]
            })
          ]
        })
      ]
    })
  });
}
function vA(e, t, n) {
  return Math.max(t, Math.min(e, n));
}
function Y7e({
  anchorX: e,
  anchorY: t,
  menuWidth: n,
  menuHeight: r,
  viewportWidth: a,
  viewportHeight: o,
  margin: i = 16
}) {
  const s = Math.max(a, i * 2 + 1),
    l = Math.max(o, i * 2 + 1),
    c = Math.max(1, Math.min(n, s - i * 2)),
    d = Math.max(1, Math.min(r, l - i * 2)),
    p = vA(e, i, Math.max(i, s - c - i)),
    f = l - t - i,
    b = t - i;
  return d <= f
    ? { left: p, top: vA(t, i, Math.max(i, l - d - i)) }
    : d <= b
      ? { left: p, top: vA(t - d, i, Math.max(i, l - d - i)) }
      : { left: p, top: vA(t - d / 2, i, Math.max(i, l - d - i)) };
}
function J7e({ menuRef: e, anchorX: t, anchorY: n, fallbackMenuWidth: r, repositionKeys: a = /** @type {any[]} */ ([]) }) {
  const [o, i] = P.useState(() => ({ left: t, top: n }));
  return (
    P.useLayoutEffect(() => {
      if (typeof window > "u") {
        i({ left: t, top: n });
        return;
      }
      let s = 0;
      const l = () => {
        const /** @type {HTMLElement} */ c = e.current,
          d = c?.offsetWidth ?? r,
          p = c?.offsetHeight ?? 160;
        i(
          Y7e({
            anchorX: t,
            anchorY: n,
            menuWidth: d,
            menuHeight: p,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight
          })
        );
      };
      return (
        l(),
        (s = window.requestAnimationFrame(l)),
        window.addEventListener("resize", l),
        () => {
          (window.cancelAnimationFrame(s), window.removeEventListener("resize", l));
        }
      );
    }, [t, n, r, e, ...a]),
    o
  );
}
function Q$(e) {
  return e.trim().replace(",", ".");
}
function Z7e(e) {
  const t = Q$(e);
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n > 0 ? n : void 0;
}
function kz(e) {
  const t = Number(Q$(e));
  return Number.isFinite(t) && t > 0.01 ? t : null;
}
function eQe(e) {
  return e === "volume"
    ? {
        fixedTarget: "dynamic-fade",
        title: "Sample Envelope · Volume",
        description:
          "This curve is attached directly to the sample and therefore behaves the same in every project as long as this exact sample is used.",
        statusDescription:
          "The volume envelope multiplies with any block-specific volume fields. Outside the active regions, the sample remains unchanged."
      }
    : {
        fixedTarget: "pitch-elastic",
        title: "Sample Envelope · Pitch",
        description:
          "This pitch envelope is attached directly to the sample. It is useful for reusable glissandi, vibrato, or characteristic pitch movements of the sound body itself.",
        statusDescription:
          "The pitch envelope is added to any block-specific pitch fields. This keeps the sample's library character separate from project-specific added gestures."
      };
}
function dD(e) {
  return Math.max(0.02, e.playbackDurationSec ?? e.durationSec);
}
function tQe(e) {
  return e.tempoPitchLinked ? "Pitch/tempo linked" : `Free tempo · ${dD(e).toFixed(2)} s`;
}
function nQe(e) {
  const t = e.tempoPitchLinked ? "" : ` · tempo free ${dD(e).toFixed(2)} s`;
  return `${Xp(e)} · ${e.durationSec.toFixed(2)} s${t}`;
}
function rQe(e) {
  return dD(e).toFixed(2);
}
function aQe({
  /** @type {any} */ sample: e,
  menuRef: t,
  x: n,
  y: r,
  sampleBaseHzDraft: a,
  sampleDurationDraft: o,
  sampleTempoModeDraft: i,
  onClose: s,
  onSampleBaseHzDraftChange: l,
  onSampleDurationDraftChange: c,
  onSampleTempoModeDraftChange: d,
  onDeleteSample: p,
  onRenameSample: f,
  onUpdateMelodicSampleBaseHz: b,
  onUpdateMelodicSampleEnvelope: g,
  onPreviewMelodicSampleReferencePitch: y,
  onSetMelodicSampleTempoProfile: x,
  onPreviewMelodicSampleTempoProfile: A
}) {
  const [M, v] = P.useState("meta"),
    [w, R] = P.useState(e.name);
  P.useEffect(() => {
    R(e.name);
  }, [e.id, e.name]);
  const [k, I] = P.useState("volume");
  P.useEffect(() => {
    (v("meta"), I("volume"));
  }, [e.id]);
  const E = M === "edit" ? 860 : 740,
    F = eQe(k),
    L = J7e({
      menuRef: t,
      anchorX: n,
      anchorY: r,
      fallbackMenuWidth: E,
      repositionKeys: [M, e.id]
    });
  return u.jsxs("div", {
    ref: t,
    className: `fixed z-50 rounded border border-neutral-700 bg-neutral-950/95 p-3 shadow-2xl ${M === "edit" ? "min-w-[720px] max-w-[min(92vw,980px)]" : "min-w-[560px] max-w-[min(94vw,740px)]"}`,
    style: { left: L.left, top: L.top, maxHeight: "calc(100vh - 32px)", overflowY: "auto" },
    onClick: (B) => B.stopPropagation(),
    onContextMenu: (B) => B.stopPropagation(),
    children: [
      u.jsxs("div", {
        className: "flex items-start justify-between gap-3",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("div", {
                className: "text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                children: "Sample-Inspector"
              }),
              u.jsx("div", {
                className: "mt-1 text-sm font-semibold text-neutral-100",
                children: e.name
              }),
              u.jsx("div", {
                className: "mt-1 text-[11px] text-neutral-500",
                children:
                  "Library-level edits stay attached to the sample itself and therefore remain consistent across projects. Song-specific glissandi or variations intended for only one block are better kept in the Block Menu as a local field."
              })
            ]
          }),
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-neutral-700 px-2 py-1 text-[11px] text-neutral-300 hover:bg-neutral-900",
            onClick: s,
            children: "Close"
          })
        ]
      }),
      u.jsxs("div", {
        className: "mt-3 flex flex-wrap gap-2 text-[11px]",
        children: [
          u.jsx("button", {
            type: "button",
            className: `rounded border px-2 py-1 ${M === "meta" ? "border-cyan-600 bg-cyan-950/35 text-cyan-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
            onClick: () => v("meta"),
            children: "Metadata"
          }),
          u.jsx("button", {
            type: "button",
            className: `rounded border px-2 py-1 ${M === "edit" ? "border-fuchsia-600 bg-fuchsia-950/35 text-fuchsia-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
            onClick: () => v("edit"),
            children: "Edit"
          }),
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-emerald-700/70 px-2 py-1 text-emerald-100 hover:bg-emerald-950/30",
            onClick: () => void y(e.id, e.baseHz ?? null),
            children: "Preview"
          })
        ]
      }),
      M === "meta"
        ? u.jsxs("div", {
            className: "mt-3 grid gap-3 md:grid-cols-2",
            children: [
              u.jsxs("div", {
                className: "rounded border border-neutral-800 bg-black/20 p-2 md:col-span-2",
                children: [
                  u.jsx("div", {
                    className: "text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                    children: "Sample-Name"
                  }),
                  u.jsxs("div", {
                    className: "mt-2 flex flex-col gap-2 sm:flex-row",
                    children: [
                      u.jsx("input", {
                        type: "text",
                        value: w,
                        onChange: (B) => R(B.target.value),
                        className:
                          "min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100"
                      }),
                      u.jsx("button", {
                        type: "button",
                        className:
                          "rounded border border-cyan-700/70 px-3 py-2 text-xs text-cyan-100 hover:bg-cyan-950/30",
                        onClick: () => f(e.id, w),
                        children: "Rename"
                      })
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                className: "rounded border border-neutral-800 bg-black/20 p-2",
                children: [
                  u.jsx("div", {
                    className: "text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                    children: "Pitch Base / Pitch Anchor"
                  }),
                  u.jsx("div", { className: "mt-1 text-[11px] text-neutral-400", children: Xp(e) }),
                  u.jsxs("div", {
                    className: "mt-2 flex items-center gap-2",
                    children: [
                      u.jsx("input", {
                        type: "text",
                        value: a,
                        onChange: (B) => l(B.target.value),
                        placeholder: "z. B. 220.00",
                        className:
                          "w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100"
                      }),
                      u.jsx("span", { className: "text-xs text-neutral-500", children: "Hz" })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "mt-2 flex flex-wrap gap-2",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        className:
                          "rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-900",
                        onClick: () => {
                          const B = Z7e(a);
                          B !== void 0 && (b(e.id, B), y(e.id, B));
                        },
                        children:
                          e.baseHzSource === "manual"
                            ? "Apply Pitch Anchor & Preview"
                            : "Apply Pitch Base & Preview"
                      }),
                      u.jsx("button", {
                        type: "button",
                        className:
                          "rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-300 hover:bg-neutral-900",
                        onClick: () => {
                          (l(e.baseHz ? e.baseHz.toFixed(2) : ""), y(e.id, e.baseHz ?? null));
                        },
                        children: "Preview Current State"
                      })
                    ]
                  })
                ]
              }),
              u.jsxs("div", {
                className: "mt-3 rounded border border-neutral-800 bg-black/20 p-2",
                children: [
                  u.jsx("div", {
                    className: "text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                    children: "Playback Profile for This Sample"
                  }),
                  u.jsxs("div", {
                    className: "mt-2 flex flex-wrap gap-2",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        className: `rounded border px-2 py-1 text-xs ${i === "linked" ? "border-violet-600 bg-violet-950/35 text-violet-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                        onClick: () => d("linked"),
                        children: "Pitch and Tempo Coupled"
                      }),
                      u.jsx("button", {
                        type: "button",
                        className: `rounded border px-2 py-1 text-xs ${i === "decoupled" ? "border-cyan-600 bg-cyan-950/35 text-cyan-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                        onClick: () => d("decoupled"),
                        children: "Pitch Stable, Tempo Free"
                      })
                    ]
                  }),
                  i === "decoupled"
                    ? u.jsxs("div", {
                        className: "mt-3 space-y-2",
                        children: [
                          u.jsxs("label", {
                            className: "block text-[11px] text-neutral-400",
                            children: [
                              "Target Length in Seconds",
                              u.jsx("input", {
                                type: "text",
                                value: o,
                                onChange: (B) => c(B.target.value),
                                className:
                                  "mt-1 w-full rounded border border-neutral-700 bg-neutral-900 px-2 py-2 text-sm text-neutral-100"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "flex flex-wrap gap-2",
                            children: [
                              u.jsx("button", {
                                type: "button",
                                className:
                                  "rounded border border-cyan-700/70 px-2 py-1 text-xs text-cyan-100 hover:bg-cyan-950/30",
                                onClick: () => {
                                  const B = kz(o);
                                  B !== null && A(e.id, B);
                                },
                                children: "Tempo Preview (3 Layers)"
                              }),
                              u.jsx("button", {
                                type: "button",
                                className:
                                  "rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-900",
                                onClick: () => {
                                  const B = kz(o);
                                  B !== null &&
                                    x(e.id, { tempoPitchLinked: !1, playbackDurationSec: B });
                                },
                                children: "Apply Profile to This Sample"
                              })
                            ]
                          })
                        ]
                      })
                    : u.jsxs("div", {
                        className: "mt-3 flex flex-wrap gap-2",
                        children: [
                          u.jsx("button", {
                            type: "button",
                            className:
                              "rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-200 hover:bg-neutral-900",
                            onClick: () =>
                              x(e.id, { tempoPitchLinked: !0, playbackDurationSec: null }),
                            children: "Apply Coupled Mode to This Sample"
                          }),
                          u.jsx("button", {
                            type: "button",
                            className:
                              "rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-300 hover:bg-neutral-900",
                            onClick: () => void y(e.id, e.baseHz ?? null),
                            children: "Preview Coupled State"
                          })
                        ]
                      })
                ]
              })
            ]
          })
        : u.jsxs(u.Fragment, {
            children: [
              u.jsxs("div", {
                className:
                  "mt-3 rounded border border-fuchsia-900/40 bg-fuchsia-950/15 px-3 py-2 text-[11px] text-fuchsia-100/78",
                children: [
                  u.jsx("div", {
                    className: "uppercase tracking-[0.14em] text-fuchsia-300/80",
                    children: "Edit"
                  }),
                  u.jsx("div", {
                    className: "mt-1",
                    children:
                      "Here you edit the sample itself. Every project using this sample will then read the same envelope. For project- or block-specific special cases, the Block Menu remains the better place."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "mt-3 flex flex-wrap gap-2 text-[11px]",
                children: [
                  u.jsx("button", {
                    type: "button",
                    className: `rounded border px-2 py-1 ${k === "volume" ? "border-fuchsia-600 bg-fuchsia-950/35 text-fuchsia-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                    onClick: () => I("volume"),
                    children: "Volume Envelope"
                  }),
                  u.jsx("button", {
                    type: "button",
                    className: `rounded border px-2 py-1 ${k === "pitch" ? "border-cyan-600 bg-cyan-950/35 text-cyan-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                    onClick: () => I("pitch"),
                    children: "Pitch Envelope"
                  })
                ]
              }),
              u.jsx("div", {
                className: "mt-3",
                children: u.jsx(G$, {
                  historyKey: `${e.id}:${k}`,
                  fieldInput:
                    k === "volume" ? (e.volumeEnvelope ?? null) : (e.pitchEnvelope ?? null),
                  fixedTarget: F.fixedTarget,
                  title: F.title,
                  description: F.description,
                  statusDescription: F.statusDescription,
                  onCommit: (B) => g(e.id, k === "volume" ? "volumeEnvelope" : "pitchEnvelope", B)
                })
              })
            ]
          }),
      u.jsxs("div", {
        className: "mt-3 flex items-center justify-between gap-3",
        children: [
          u.jsxs("div", {
            className: "text-[11px] text-neutral-500",
            children: [Xp(e), " · ", tQe(e)]
          }),
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-rose-700/70 px-2 py-1 text-xs text-rose-100 hover:bg-rose-950/30",
            onClick: () => {
              (p(e.id), s());
            },
            children: "Delete"
          })
        ]
      })
    ]
  });
}
function oQe(/** @type {Xen.DragInput} */ e, t) {
  (e.dataTransfer.setData("application/xensonar-sample-id", t),
    e.dataTransfer.setData("text/x-xensonar-sample-id", t),
    e.dataTransfer.setData("text/plain", t),
    (e.dataTransfer.effectAllowed = "copy"));
}
function iQe({
  sample: e,
  deleteMode: t,
  onDelete: n,
  onOpenContextMenu: r,
  onDragStart: a,
  onDragEnd: o
}) {
  return u.jsxs("button", {
    type: "button",
    draggable: !t,
    onClick: (i) => {
      t && (i.preventDefault(), i.stopPropagation(), n(e.id));
    },
    onDragStart: (i) => {
      if (t) {
        i.preventDefault();
        return;
      }
      (a?.(e.id), oQe(i, e.id));
    },
    onDragEnd: () => o?.(),
    onContextMenu: (i) => {
      (i.preventDefault(), i.stopPropagation(), !t && r(e.id, i.clientX, i.clientY));
    },
    className: `rounded border px-2 py-1.5 text-left ${t ? "border-red-800 bg-red-950/20 text-red-100 hover:border-red-500" : "border-neutral-800 bg-black/30 hover:border-neutral-700"}`,
    title: t
      ? `${e.name} · Delete mode active · click removes this sample`
      : `${e.name} · ${nQe(e)} · Right-click for metadata or editing · drag & drop onto Instrument 1–4`,
    children: [
      u.jsx("div", { className: "font-medium text-neutral-200", children: e.name }),
      u.jsx("div", { className: "text-[10px] text-neutral-500", children: nQe(e) })
    ]
  });
}
function __XenSampleRackRays({ open }) {
  const [paths, setPaths] = P.useState([]);
  P.useEffect(() => {
    if (!open) {
      setPaths([]);
      return;
    }
    let frame = 0,
      alive = true;
    const measure = () => {
      frame = 0;
      if (!alive) return;
      const button = document.querySelector("[data-xen-sample-database-trigger]");
      const rack = document.getElementById("melodic-sample-database-panel");
      if (!button || !rack || window.innerWidth < 600) {
        setPaths([]);
        return;
      }
      const a = button.getBoundingClientRect(),
        b = rack.getBoundingClientRect();
      if (a.width < 2 || b.width < 2 || b.top <= a.bottom + 6) {
        setPaths([]);
        return;
      }
      const origin = a.left + a.width / 2;
      const target = Math.max(b.left + 32, Math.min(b.right - 32, origin));
      const y0 = a.bottom + 2,
        y1 = b.top + 1;
      // Seven rays, mirrored around the original center: 1 core, 2 original,
      // and 4 progressively quieter outer rays. Keep endpoints inside the rack.
      const fanStep = Math.min(31, Math.max(9, (b.width - 70) / 6));
      const originStep = Math.min(16, a.width / 8);
      const fans = [-3, -2, -1, 0, 1, 2, 3].map((i) => [i * originStep, i * fanStep]);
      setPaths((old) => {
        const next = fans.map(
          ([dx, spread]) =>
            `M ${(origin + dx).toFixed(1)} ${y0.toFixed(1)} L ${(target + spread).toFixed(1)} ${y1.toFixed(1)}`
        );
        return old.length === next.length && old.every((v, i) => v === next[i]) ? old : next;
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const button = document.querySelector("[data-xen-sample-database-trigger]");
    const rack = document.getElementById("melodic-sample-database-panel");
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    if (button instanceof Element) observer?.observe(button);
    if (rack instanceof Element) observer?.observe(rack);
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("scroll", schedule, { capture: true, passive: true });
    schedule();
    return () => {
      alive = false;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
    };
  }, [open]);
  if (!open || !paths.length) return null;
  return u.jsx("svg", {
    "aria-hidden": "true",
    "data-xen-sample-database-rays": "open",
    style: {
      position: "fixed",
      top: 0,
      left: 0,
      width: "100vw",
      height: "100vh",
      zIndex: 22,
      overflow: "visible",
      pointerEvents: "none"
    },
    children: paths.map((d, i) =>
      u.jsx(
        "path",
        {
          d,
          fill: "none",
          stroke: "#77b6c4",
          strokeWidth: [0.7, 0.8, 0.85, 1.15, 0.85, 0.8, 0.7][i],
          opacity: [0.14, 0.23, 0.34, 0.56, 0.34, 0.23, 0.14][i],
          strokeLinecap: "round"
        },
        i
      )
    )
  });
}

/* SAMPLE-BROWSE-03: derived read-only view. Does not mutate the Sample Database. */
const {
  letters: __xenSampleLetters,
  bucket: __xenSampleBucket,
  browse: __xenSampleLibraryBrowse
} = __DonorLibraryF36.sampleBrowse;
function lQe(/** @type {Xen.Props<'onMutateLoopComposer'>} */ {
  samplePlaybackSettings: __mlPlaybackSettings,
  onMutateLoopComposer: __mlMutateComposer,
  open: te,
  onOpenChange: X,
  deleteMode: J,
  onDeleteModeChange: Z,
  melodicSampleEntries: e,
  showSpectralSampleHelp: t,
  onToggleSpectralSampleHelp: n,
  spectralSamplePathAvailable: r,
  onUploadMelodicSamples: a,
  onDeleteMelodicSample: o,
  onRenameMelodicSample: i,
  onUpdateMelodicSampleBaseHz: s,
  onPreviewMelodicSampleReferencePitch: l,
  onSetMelodicSampleTempoProfile: c,
  onPreviewMelodicSampleTempoProfile: d,
  onUpdateMelodicSampleEnvelope: p,
  sampleContextMenuRef: f,
  sampleContextMenu: b,
  onOpenSampleContextMenu: g,
  onCloseSampleContextMenu: y,
  selectedContextSample: x,
  sampleBaseHzDraft: A,
  onSampleBaseHzDraftChange: M,
  sampleDurationDraft: v,
  onSampleDurationDraftChange: w,
  sampleTempoModeDraft: R,
  onSampleTempoModeDraftChange: k,
  showMaterialImportMenu: I,
  onOpenMaterialImportMenu: E,
  onCloseMaterialImportMenu: F,
  materialEntries: L,
  selectedMaterialImportId: B,
  onSelectMaterialImportId: O,
  materialAnchorHzDraft: T,
  onMaterialAnchorHzDraftChange: _,
  roundedAnchorPreview: G,
  materialImportBusy: j,
  audioPaintVariant: N,
  onAudioPaintVariantChange: W,
  onConfirmMaterialImport: V,
  onRepairAudioPaintEntry: U,
  onEditAudioPaintEntry: H,
  materialImportActionMessage: q,
  onSampleCardDragStart: K,
  onSampleCardDragEnd: Y
}) {
  const __mlState = __mlNormalizeSamplePlaybackSettings(__mlPlaybackSettings);
  const [__mlCurrentRole, __mlSetCurrentRole] = P.useState("melodic");
  const [__mlLiveSnapshot, __mlSetLiveSnapshot] = P.useState(() =>
    __XenLiveSampleProfiles.capture()
  );
  P.useEffect(
    () =>
      __XenLiveSampleProfiles.subscribe(() =>
        __mlSetLiveSnapshot(__XenLiveSampleProfiles.capture())
      ),
    []
  );
  const __mlDisplayState =
    __mlCurrentRole === "melodic" ? __mlState : __mlLiveSnapshot[__mlCurrentRole];
  const __mlSetPlayback = (delta, label) => {
    if (__mlCurrentRole !== "melodic") {
      __XenLiveSampleProfiles.set(__mlCurrentRole, delta);
      return;
    }
    __mlMutateComposer((composer) => {
      const previous = __mlNormalizeSamplePlaybackSettings(composer.samplePlaybackSettings);
      composer.samplePlaybackSettings = __mlNormalizeSamplePlaybackSettings({
        ...previous,
        ...delta,
        ...(previous.pitchMode === "legacy" &&
        !Object.prototype.hasOwnProperty.call(delta, "pitchMode")
          ? { pitchMode: "granular" }
          : {})
      });
    }, label);
  };
  const [sampleBrowsePrefix, setSampleBrowsePrefix] = P.useState(""),
    [sampleBrowseLetter, setSampleBrowseLetter] = P.useState("All");
  const sampleBrowseRows = __xenSampleLibraryBrowse(
    e,
    sampleBrowsePrefix,
    sampleBrowseLetter,
    "prefix"
  );
  const __mlMaterialImportChooser = u.jsx(X7e, {
    open: I,
    busy: j,
    entries: L,
    selectedId: B,
    anchorDraft: T,
    roundedAnchorPreview: G,
    audioPaintVariant: N,
    onAudioPaintVariantChange: W,
    onClose: F,
    onSelect: O,
    onAnchorDraftChange: _,
    onConfirm: V,
    onRepairAudioPaintEntry: U,
    onEditAudioPaintEntry: H,
    actionMessage: q
  });
  return !te
    ? __mlMaterialImportChooser
    : u.jsxs("div", {
        id: "melodic-sample-database-panel",
        className:
          "rounded border border-neutral-800 bg-neutral-950/60 px-3 py-3 text-xs text-neutral-300",
        children: [
          u.jsxs("div", {
            className: "flex flex-wrap items-center gap-2",
            children: [
              u.jsxs("span", {
                className: "xen-sample-import-tip-wrap relative inline-flex",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: E,
                    "aria-describedby": "xen-sample-import-tip",
                    className:
                      "rounded border border-fuchsia-700/70 bg-fuchsia-950/25 px-3 py-2 text-fuchsia-100 hover:bg-fuchsia-900/30",
                    children: "Import Material Track"
                  }),
                  u.jsxs("span", {
                    id: "xen-sample-import-tip",
                    role: "tooltip",
                    className: "xen-sample-import-tip",
                    children: [
                      u.jsx("strong", { children: "SpectralForge → Sample Database" }),
                      u.jsx("span", {
                        children:
                          "Audio import: Save as Sample (long selections trimmed to 5 s). One-Shot playback is a separate one-bar role. Stamp Library: Send Stamp as Sample to Melodic Loop."
                      })
                    ]
                  })
                ]
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => Z((v) => !v),
                className: J
                  ? "rounded border border-red-500 bg-red-950/35 px-3 py-2 text-red-100"
                  : "rounded border border-red-900/60 bg-red-950/10 px-3 py-2 text-red-200/80",
                children: J ? "Delete (on)" : "Delete"
              }),
              u.jsxs("div", {
                className: "xen-sample-controls-grid ml-auto min-w-0",
                "data-ml-sample-playback-controls": true,
                children: [
                  u.jsxs("div", {
                    className: "xen-sample-control xen-sample-role-control",
                    children: [
                      u.jsx("span", { className: "xen-sample-control-title", children: "Use" }),
                      u.jsxs("select", {
                        "aria-label": "Sample playback use",
                        value: __mlCurrentRole,
                        onChange: (ev) => __mlSetCurrentRole(ev.target.value),
                        className:
                          "rounded border border-cyan-800 bg-neutral-900 px-2 py-1 text-cyan-200",
                        children: [
                          u.jsx("option", { value: "melodic", children: "Melodic Loop" }),
                          u.jsx("option", { value: "particle", children: "Particles" }),
                          u.jsx("option", { value: "waveStarter", children: "Wave Starter" }),
                          u.jsx("option", { value: "keyboard", children: "Keyboard" })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-sample-control xen-sample-playback-control",
                    children: [
                      u.jsx("span", {
                        className: "xen-sample-control-title",
                        children: "Playback"
                      }),
                      u.jsxs("select", {
                        "aria-label": "Sample playback mode",
                        value: __mlDisplayState.pitchMode,
                        onChange: (evt) =>
                          __mlSetPlayback(
                            { pitchMode: evt.target.value },
                            "Sample playback mode changed"
                          ),
                        className:
                          "rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100",
                        children: [
                          u.jsx("option", { value: "legacy", children: "Off (original)" }),
                          u.jsx("option", { value: "granular", children: "Granular" }),
                          u.jsx("option", { value: "vb-tape", children: "VB Tape" })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-sample-control xen-sample-anchor-control",
                    children: [
                      u.jsx("span", {
                        className: "xen-sample-control-title",
                        children: "Speed-Pitch-Anchor"
                      }),
                      u.jsx("div", {
                        className: "xen-sample-anchor-row",
                        children: u.jsx("input", {
                          type: "range",
                          min: 0,
                          max: 1000,
                          step: 1,
                          "aria-label": "Sample Speed-Pitch-Anchor",
                          value: __xenAnchorRateToSlider(__mlDisplayState.speedPitchAnchor),
                          onChange: (evt) => {
                            const rate = __xenAnchorSliderToRate(evt.currentTarget.value);
                            __mlSetPlayback({ speedPitchAnchor: rate }, "Sample anchor changed");
                          },
                          title: `${__mlDisplayState.speedPitchAnchor.toFixed(2)}× · ${Math.round(12 * Math.log2(__mlDisplayState.speedPitchAnchor)) > 0 ? "+" : ""}${Math.round(12 * Math.log2(__mlDisplayState.speedPitchAnchor))} st · reference speed, pitch and duration`,
                          className: "accent-cyan-400"
                        })
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-sample-control xen-sample-max-control",
                    children: [
                      u.jsx("span", {
                        className: "xen-sample-control-title",
                        children: "Max Length"
                      }),
                      u.jsxs("div", {
                        className: "xen-sample-max-row",
                        children: [
                          u.jsxs("select", {
                            "aria-label": "Sample maximum length mode",
                            value: __mlDisplayState.maxAudibleSec === null ? "full" : "limited",
                            onChange: (evt) =>
                              __mlSetPlayback(
                                { maxAudibleSec: evt.target.value === "full" ? null : 1 },
                                "Sample max length mode changed"
                              ),
                            className:
                              "rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100",
                            children: [
                              u.jsx("option", { value: "full", children: "Full" }),
                              u.jsx("option", { value: "limited", children: "Limit" })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "xen-sample-length-track",
                            children: [
                              u.jsx("input", {
                                type: "range",
                                min: 0,
                                max: 1000,
                                step: 1,
                                disabled: __mlDisplayState.maxAudibleSec === null,
                                "aria-label": "Sample maximum length slider",
                                title:
                                  __mlDisplayState.maxAudibleSec === null
                                    ? "Full: the whole source sample is available"
                                    : `Limit sample source length: ${__mlDisplayState.maxAudibleSec.toFixed(2)} s · adjustable 0.05–5.00 s`,
                                value: __xenSampleSecToLengthSlider(
                                  __mlDisplayState.maxAudibleSec ?? 1
                                ),
                                onChange: (evt) => {
                                  const seconds = __xenSampleLengthSliderToSec(
                                    evt.currentTarget.value
                                  );
                                  __mlSetPlayback(
                                    { maxAudibleSec: seconds },
                                    "Sample max length · " + seconds + "s"
                                  );
                                },
                                className: "accent-cyan-400"
                              }),
                              __mlDisplayState.maxAudibleSec !== null &&
                                u.jsx("span", {
                                  className: "xen-sample-length-bubble",
                                  style: {
                                    left: `${Math.max(18, Math.min(82, 6.25 + (87.5 * Number(__xenSampleSecToLengthSlider(__mlDisplayState.maxAudibleSec))) / 1000))}%`
                                  },
                                  "aria-hidden": true,
                                  children: `${__mlDisplayState.maxAudibleSec.toFixed(2)} s`
                                })
                            ]
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "xen-sample-control xen-sample-tail-control",
                    title:
                      "Tail edge only · Soft 50 ms, Hard 1 ms. Same scale as Prepare Slice for Selection.",
                    children: [
                      u.jsx("span", {
                        className: "xen-sample-control-title",
                        children: "Tail Edge"
                      }),
                      u.jsxs("div", {
                        className: "xen-sample-tail-row",
                        children: [
                          u.jsx("span", { children: "Soft" }),
                          u.jsx("input", {
                            type: "range",
                            min: 0,
                            max: 100,
                            step: 1,
                            "aria-label": "Sample tail edge hardness",
                            value: __mlDisplayState.tailEdgeHardness,
                            onChange: (evt) =>
                              __mlSetPlayback(
                                { tailEdgeHardness: Number(evt.currentTarget.value) },
                                "Sample tail edge hardness"
                              ),
                            className: "accent-cyan-400"
                          }),
                          u.jsx("span", { children: "Hard" })
                        ]
                      })
                    ]
                  })
                ]
              })
            ]
          }),
          __mlMaterialImportChooser,
          te
            ? u.jsxs(u.Fragment, {
                children: [
                  u.jsxs("div", {
                    className: "mt-3 rounded border border-neutral-800/80 bg-black/25 p-2",
                    children: [
                      u.jsxs("div", {
                        className: "flex flex-wrap items-center gap-2",
                        children: [
                          u.jsx("input", {
                            "aria-label": "Search Sample Database",
                            placeholder: "Search samples by name prefix…",
                            type: "search",
                            value: sampleBrowsePrefix,
                            onChange: (ev) => {
                              setSampleBrowsePrefix(ev.target.value);
                              setSampleBrowseLetter("All");
                            },
                            className:
                              "min-w-[170px] flex-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-neutral-100"
                          }),
                          u.jsx("span", {
                            className: "text-[10px] text-neutral-500",
                            children: `${sampleBrowseRows.length} / ${e.length} samples · alphabetical`
                          })
                        ]
                      }),
                      u.jsx("div", {
                        "aria-label": "Browse samples by first character",
                        role: "group",
                        className: "mt-2 flex flex-wrap gap-1",
                        children: __xenSampleLetters.map((letter) =>
                          u.jsx(
                            "button",
                            {
                              type: "button",
                              "aria-pressed": sampleBrowseLetter === letter,
                              onClick: () => {
                                setSampleBrowseLetter(letter);
                                setSampleBrowsePrefix("");
                              },
                              disabled:
                                letter !== "All" &&
                                !e.some((row) => __xenSampleBucket(row.name) === letter),
                              className: `rounded border px-1.5 py-1 text-[10px] ${sampleBrowseLetter === letter ? "border-cyan-500 bg-cyan-950/50 text-cyan-100" : "border-neutral-800 text-neutral-400 hover:border-neutral-600"} disabled:opacity-25`,
                              children: letter
                            },
                            letter
                          )
                        )
                      })
                    ]
                  }),
                  J
                    ? u.jsx("div", {
                        className:
                          "mt-3 rounded border border-red-900/70 bg-red-950/20 px-3 py-2 text-[11px] text-red-100",
                        children:
                          "Delete mode active: clicking a sample removes it directly from the sample database. Click “Delete” again to turn the mode off."
                      })
                    : null,
                  u.jsxs("div", {
                    className:
                      "xen-ml-sample-grid-six relative mt-3 grid max-h-[350px] gap-1.5 overflow-y-auto overscroll-contain pr-1",
                    children: [
                      sampleBrowseRows.length
                        ? sampleBrowseRows.map((Q) =>
                            u.jsx(
                              iQe,
                              {
                                sample: Q,
                                deleteMode: J,
                                onDelete: o,
                                onOpenContextMenu: g,
                                onDragStart: K,
                                onDragEnd: Y
                              },
                              Q.id
                            )
                          )
                        : u.jsx("div", {
                            className: "text-[11px] text-neutral-500",
                            children: e.length
                              ? "No matching samples. Clear search or choose All."
                              : "No samples uploaded yet."
                          }),
                      b && x
                        ? u.jsx(aQe, {
                            sample: x,
                            menuRef: f,
                            x: b.x,
                            y: b.y,
                            sampleBaseHzDraft: A,
                            sampleDurationDraft: v,
                            sampleTempoModeDraft: R,
                            onClose: y,
                            onSampleBaseHzDraftChange: M,
                            onSampleDurationDraftChange: w,
                            onSampleTempoModeDraftChange: k,
                            onDeleteSample: o,
                            onRenameSample: i,
                            onUpdateMelodicSampleBaseHz: s,
                            onPreviewMelodicSampleReferencePitch: l,
                            onSetMelodicSampleTempoProfile: c,
                            onPreviewMelodicSampleTempoProfile: d,
                            onUpdateMelodicSampleEnvelope: p
                          })
                        : null
                    ]
                  })
                ]
              })
            : null
        ]
      });
}
function cQe() {
  return typeof window > "u"
    ? { x: 260, y: 120 }
    : {
        x: Math.max(80, Math.round(window.innerWidth * 0.5 - 180)),
        y: Math.max(80, Math.round(window.innerHeight * 0.18))
      };
}
function uQe(e) {
  const t = P.useRef(null),
    [n, r] = P.useState(null),
    [a, o] = P.useState(""),
    [i, s] = P.useState(""),
    [l, c] = P.useState("linked");
  P.useEffect(() => {
    if (!n) return;
    const g = (x) => {
        t.current?.contains(x.target) || r(null);
      },
      y = (x) => {
        x.key === "Escape" && r(null);
      };
    return (
      window.addEventListener("pointerdown", g),
      window.addEventListener("keydown", y),
      () => {
        (window.removeEventListener("pointerdown", g), window.removeEventListener("keydown", y));
      }
    );
  }, [n]);
  const d = P.useMemo(() => (n ? (e.find((g) => g.id === n.sampleId) ?? null) : null), [e, n]);
  P.useEffect(() => {
    d &&
      (o(d.baseHz ? d.baseHz.toFixed(2) : ""),
      s(rQe(d)),
      c(d.tempoPitchLinked ? "linked" : "decoupled"));
  }, [d]);
  const p = P.useCallback((g, y, x) => {
      r({ sampleId: g, x: y, y: x });
    }, []),
    f = P.useCallback((g) => {
      const y = cQe();
      r({ sampleId: g, ...y });
    }, []),
    b = P.useCallback(() => r(null), []);
  return {
    sampleContextMenuRef: t,
    sampleContextMenu: n,
    selectedContextSample: d,
    sampleBaseHzDraft: a,
    setSampleBaseHzDraft: o,
    sampleDurationDraft: i,
    setSampleDurationDraft: s,
    sampleTempoModeDraft: l,
    setSampleTempoModeDraft: c,
    openSampleContextMenu: p,
    openSampleContextMenuAtDefaultPosition: f,
    closeSampleContextMenu: b
  };
}
/* xen-compose-patchbay-v1: one shared source, diagonal cross and two horizontal destinations. */
function __XenComposeWiring() {
  const svgRef = P.useRef(/** @type {SVGSVGElement | null} */ (null));
  P.useEffect(() => {
    const svg = svgRef.current;
    const frame = svg?.parentElement;
    if (!svg || !frame) return;
    const query = (key) => frame.querySelector('[data-xen-compose-port="' + key + '"]');
    const upload = query("upload"),
      preset = query("presets"),
      compose = query("compose");
    const trunk = svg.querySelector('[data-xen-wire="trunk"]');
    const arm = svg.querySelector('[data-xen-wire="preset"]');
    const sockets = svg.querySelectorAll("circle");
    if (!upload || !preset || !compose || !trunk || !arm) return;
    let raf = 0;
    const draw = () => {
      raf = 0;
      const gr = frame.getBoundingClientRect(),
        ur = upload.getBoundingClientRect();
      const pr = preset.getBoundingClientRect(),
        cr = compose.getBoundingClientRect();
      const ux = ur.right - gr.left,
        uy = (ur.top + ur.bottom) / 2 - gr.top;
      const px = pr.left - gr.left,
        py = (pr.top + pr.bottom) / 2 - gr.top;
      const cx = cr.left - gr.left,
        cy = (cr.top + cr.bottom) / 2 - gr.top;
      const gap = Math.min(px, cx) - ux,
        half = (cy - py) / 2,
        jy = (py + cy) / 2;
      // No forced routing when stacked/wrapped: never draw across controls.
      const safe =
        gap >= 38 &&
        half >= 11 &&
        jy > uy + 5 &&
        uy >= py - 12 &&
        uy <= py + 14 &&
        ur.width > 15 &&
        pr.width > 15 &&
        cr.width > 15;
      if (!safe) {
        svg.style.visibility = "hidden";
        return;
      }
      const crossX = ux + gap * 0.6;
      const rightRun = gap * 0.28;
      const steepness = half / rightRun;
      const leftX = crossX - (jy - uy) / steepness;
      const topX = crossX + (jy - py) / steepness;
      const lowX = crossX + (cy - jy) / steepness;
      if (leftX < ux + 3 || Math.max(topX, lowX) > Math.min(px, cx) - 2) {
        svg.style.visibility = "hidden";
        return;
      }
      svg.setAttribute("viewBox", "0 0 " + gr.width + " " + gr.height);
      trunk.setAttribute("d", `M ${ux} ${uy} H ${leftX} L ${crossX} ${jy} L ${lowX} ${cy} H ${cx}`);
      arm.setAttribute("d", `M ${crossX} ${jy} L ${topX} ${py} H ${px}`);
      [
        [ux, uy],
        [px, py],
        [cx, cy]
      ].forEach(([x, y], i) => {
        if (sockets[i]) {
          sockets[i].setAttribute("cx", /** @type {any} */ (x));
          sockets[i].setAttribute("cy", /** @type {any} */ (y));
        }
      });
      svg.style.visibility = "visible";
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(draw);
    };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    for (const element of [frame, upload, preset, compose])
      if (element instanceof Element) observer?.observe(element);
    window.addEventListener("resize", schedule, { passive: true });
    schedule();
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);
  return u.jsxs("svg", {
    ref: svgRef,
    className: "xen-compose-patchbay-wires",
    "aria-hidden": "true",
    focusable: "false",
    style: { visibility: "hidden" },
    children: [
      u.jsx("path", { "data-xen-wire": "trunk" }),
      u.jsx("path", { "data-xen-wire": "preset" }),
      u.jsx("circle", { r: 2.2 }),
      u.jsx("circle", { r: 2.2 }),
      u.jsx("circle", { r: 2.2 })
    ]
  });
}
/* ML-SAVE-01: contextual project save, reusing the Meta-Menu save-dialog surface. */
function __XenMelodicProjectSaveDialog({ projects, selectedId, onSave, onClose }) {
  const current = projects.find((project) => project.id === selectedId),
    [name, setName] = P.useState(current?.name ?? H7(projects)),
    [message, setMessage] = P.useState("");
  const nameRef = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
    dialogRef = P.useRef(/** @type {HTMLElement | null} */ (null)),
    pendingRef = P.useRef(false);
  const [pending, setPending] = P.useState(false);
  P.useEffect(() => {
    const prior = /** @type {HTMLElement | null} */ (document.activeElement);
    nameRef.current?.focus({ preventScroll: true });
    nameRef.current?.select();
    return () => prior?.focus?.({ preventScroll: true });
  }, []);
  const close = (/** @type {Xen.FieldInput | null | undefined} */ event) => {
    event?.stopPropagation();
    if (!pendingRef.current) onClose();
  };
  const submit = async (mode) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    try {
      const result = await onSave({ name, mode });
      if (result?.ok) onClose();
      else setMessage(result?.reason ?? "Project could not be saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };
  const keydown = (/** @type {Xen.KeyInput} */ event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      if (!pendingRef.current) onClose();
      return;
    }
    if (event.key === "Tab") {
      const targets = Array.from(
          dialogRef.current?.querySelectorAll("button:not(:disabled),input:not(:disabled)") ?? []
        ),
        first = targets[0],
        last = targets[targets.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  };
  return ao.createPortal(
    u.jsx("div", {
      className: "xen-quick-save-overlay",
      onPointerDown: (event) => event.stopPropagation(),
      onMouseDown: (event) => event.stopPropagation(),
      onClick: (event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget && !pendingRef.current) onClose();
      },
      onKeyDown: keydown,
      children: u.jsxs("section", {
        ref: dialogRef,
        className: "xen-quick-save-dialog",
        role: "dialog",
        "aria-modal": true,
        "aria-label": "Save as Melodic Loop Project",
        children: [
          u.jsxs("header", {
            children: [
              u.jsx("strong", { children: "💾 Save as Melodic Loop Project" }),
              u.jsx("button", {
                type: "button",
                "aria-label": "Close project save dialog",
                onClick: close,
                children: "×"
              })
            ]
          }),
          u.jsx("p", { children: "Save this composition and its patterns as a named project." }),
          u.jsxs("label", {
            children: [
              u.jsx("span", { children: "Project name" }),
              u.jsx("input", {
                ref: nameRef,
                type: "text",
                maxLength: 100,
                "aria-label": "Melodic Loop project name",
                value: name,
                onChange: (event) => {
                  setName(event.target.value);
                  setMessage("");
                },
                onKeyDown: (event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    submit(current ? "update" : "new");
                  }
                }
              })
            ]
          }),
          current && u.jsx("p", { children: "Selected project: " + current.name }),
          u.jsxs("div", {
            className: "xen-quick-save-actions",
            children: [
              u.jsx("button", {
                type: "button",
                className: "is-new",
                disabled: pending || !name.trim(),
                onClick: () => submit("new"),
                children: pending ? "Saving…" : "Save as New Project"
              }),
              current &&
                u.jsx("button", {
                  type: "button",
                  className: "is-update",
                  disabled: pending || !name.trim(),
                  onClick: () => submit("update"),
                  children: pending ? "Saving…" : "Update Project"
                }),
              u.jsx("button", {
                type: "button",
                disabled: pending,
                onClick: close,
                children: "Cancel"
              })
            ]
          }),
          message &&
            u.jsx("p", { className: "xen-quick-save-error", role: "alert", children: message })
        ]
      })
    }),
    document.body
  );
}
/* ML-GRID-01: named modes use the existing tuning-specific mute masks.
   The pitch lines remain the owner, so manual triangle edits and saved projects
   need no second mode state or migration. */
function __mlGridModeOptions(/** @type {Xen.LoopComposer} */ composer) {
  const seen = new Set(),
    known = !!hc(composer.tuning);
  return Ka(composer.tuning).filter((mode) => {
    // UNKNOWN-GRID-01: a mode mask needs the degrees of its grid; without them only "all" is true.
    if (seen.has(mode.value) || (!known && mode.value !== "chromatic")) return false;
    seen.add(mode.value);
    return true;
  });
}
function __mlGridLineDegree(/** @type {Xen.LoopComposer} */ composer, /** @type {import('../ts/runtime/melodicLoopDomain').PitchLineLike} */ line, index) {
  const count = Math.max(1, Kp(composer.tuning).length),
    preset = Number.isFinite(line.presetIndex) ? line.presetIndex : index;
  return ((Math.round(preset) % count) + count) % count;
}
function __mlGridModeValue(/** @type {Xen.LoopComposer} */ composer) {
  for (const mode of __mlGridModeOptions(composer)) {
    const muted = new Set(xF(mode.value, composer.tuning));
    if (
      composer.pitchLines.every(
        (line, index) => !!line.muted === muted.has(__mlGridLineDegree(composer, line, index))
      )
    )
      return mode.value;
  }
  return "custom";
}
function __mlApplyGridMode(/** @type {Xen.LoopComposer} */ composer, modeId) {
  if (!__mlGridModeOptions(composer).some((mode) => mode.value === modeId)) return;
  const muted = new Set(xF(modeId, composer.tuning));
  composer.pitchLines = composer.pitchLines.map((line, index) => ({
    ...line,
    muted: muted.has(__mlGridLineDegree(composer, line, index))
  }));
  composer.pitchSteps = WS(composer.pitchLines, composer.baseHz);
}
function mQe(/** @type {Xen.Props<'loopComposer' | 'onMutateLoopComposer'>} */ {
  selectedMelodicProjectId: e,
  melodicProjectChoices: t,
  canDeleteMelodicProject: n,
  onLoadMelodicProject: r,
  onComposeFromScratch: a,
  onSaveMelodicProject: o,
  onDeleteMelodicProject: i,
  onExportWorkspaceArchive: s,
  onImportWorkspaceArchive: l,
  hasWorkspacePackageContent: c,
  loopComposer: d,
  onMutateLoopComposer: p,
  gridTuningOptions: y,
  sampleCount,
  openSampleDatabase,
  onToggleSampleDatabase,
  onUploadMelodicSamples,
  instrumentCount,
  onAddInstrument,
  onRemoveInstrument
}) {
  const uploadRef = P.useRef(/** @type {HTMLInputElement | null} */ (null)),
    [projectSaveOpen, setProjectSaveOpen] = P.useState(false);
  const melodicUpload = (/** @type {Xen.FieldInput} */ event) => {
    const files = Array.from(event.currentTarget.files ?? []);
    if (files.length) onUploadMelodicSamples(files);
    event.currentTarget.value = "";
  };
  return u.jsxs(u.Fragment, {
    children: [
      u.jsxs("div", {
        className: "melodic-compact-control-grid grid gap-3",
        children: [
          u.jsxs("button", {
            type: "button",
            className: "n20-forge-nav-tile n20-forge-to-drums",
            title: "To Drum Machine",
            "aria-label": "Switch to Drum Machine",
            onClick: () =>
              window.dispatchEvent(
                new CustomEvent(__mlOpenDrumMachineEvent, { detail: { view: "drums" } })
              ),
            children: [
              u.jsx("span", {
                className: "n20-forge-nav-arrow",
                "aria-hidden": "true",
                children: u.jsx("svg", {
                  viewBox: "0 0 30 24",
                  focusable: "false",
                  children: u.jsx("path", { d: "M1 12L14 1V8H29V16H14V23Z" })
                })
              }),
              u.jsx("span", {
                className: "n20-forge-nav-icon",
                "aria-hidden": "true",
                children: "🥁"
              })
            ]
          }),
          u.jsxs("div", {
            className: "xen-melodic-grid-preset space-y-1 text-xs text-neutral-400",
            children: [
              u.jsxs("label", {
                className: "block space-y-1",
                children: [
                  u.jsx("span", {
                    className: "uppercase tracking-[0.18em] text-neutral-500",
                    children: "Grid Preset"
                  }),
                  u.jsx("select", {
                    value: d.tuning,
                    onChange: (x) =>
                      p((/** @type {Xen.LoopComposer} */ A) => {
                        ((A.tuning = x.target.value), (A.repetitionModel = am(A.tuning)));
                        const M = th(A);
                        ((A.pitchLines = M.nextPitchLines),
                          (A.pitchSteps = M.nextPitchSteps),
                          (A.notes = M.nextNotes),
                          (A.selectedNoteId = M.validSelectedNoteId));
                      }),
                    className:
                      "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                    children: [
                      y.some((x) => x.value === d.tuning)
                        ? null
                        : u.jsx(
                            "option",
                            {
                              value: d.tuning,
                              children: hc(d.tuning)?.label ?? "Grid not in library · pitches kept"
                            },
                            d.tuning
                          ),
                      ...y.map((x) =>
                        u.jsx("option", { value: x.value, children: x.label }, x.value)
                      )
                    ]
                  })
                ]
              }),
              u.jsxs("label", {
                className: "xen-melodic-modes flex min-w-0 items-center gap-2",
                children: [
                  u.jsx("span", {
                    className: "uppercase tracking-[0.12em] text-neutral-500",
                    children: "Modes"
                  }),
                  u.jsxs("select", {
                    "aria-label": "Modes",
                    value: __mlGridModeValue(d),
                    onChange: (x) => p((A) => __mlApplyGridMode(A, x.target.value)),
                    className:
                      "min-w-0 flex-1 border border-neutral-700 bg-neutral-900 px-1 py-1 text-neutral-100",
                    children: [
                      __mlGridModeValue(d) === "custom"
                        ? u.jsx("option", { value: "custom", children: "Custom" })
                        : null,
                      __mlGridModeOptions(d).map((mode) =>
                        u.jsx("option", { value: mode.value, children: mode.label }, mode.value)
                      )
                    ]
                  })
                ]
              })
            ]
          }),
          u.jsxs("label", {
            className: "space-y-1 text-xs text-neutral-400",
            children: [
              u.jsx("span", {
                className: "uppercase tracking-[0.18em] text-neutral-500",
                children: "Hz Base Field"
              }),
              u.jsx("input", {
                type: "number",
                min: 30,
                max: 1200,
                step: 0.1,
                value: d.baseHz,
                onChange: (x) =>
                  p((/** @type {Xen.LoopComposer} */ A) => {
                    A.baseHz = Math.max(30, Math.min(1200, Number(x.target.value) || 220));
                    const M = th(A),
                      same = M.nextPitchLines.length === A.pitchLines.length;
                    // Same grid, new base: the chosen mode lives in the muted lines and must survive.
                    ((A.pitchLines = M.nextPitchLines.map((line, i) =>
                      same ? { ...line, muted: !!A.pitchLines[i].muted } : line
                    )),
                      (A.pitchSteps = WS(A.pitchLines, A.baseHz)),
                      (A.notes = M.nextNotes),
                      (A.selectedNoteId = M.validSelectedNoteId));
                  }),
                className:
                  "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100"
              }),
              u.jsx("div", {
                className: "text-[10px] leading-relaxed text-neutral-500",
                children:
                  "The Grid Preset and its steps use this Hz base field as the tonal anchor."
              })
            ]
          }),
          u.jsxs("div", {
            className: "space-y-1 text-xs text-neutral-400",
            children: [
              u.jsx("label", {
                htmlFor: "melodic-repetition-model",
                className: "block uppercase tracking-[0.18em] text-neutral-500",
                children: "Repeat"
              }),
              u.jsxs("select", {
                id: "melodic-repetition-model",
                value: d.repetitionModel,
                onChange: (x) =>
                  p((A) => {
                    A.repetitionModel = x.target.value;
                  }),
                className:
                  "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                children: [
                  u.jsx("option", { value: "octave", children: "Octave" }),
                  u.jsx("option", { value: "tritave", children: "Tritave" })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "melodic-sample-controls min-w-0 space-y-1 text-xs text-neutral-400",
            children: [
              u.jsx("span", {
                className: "block uppercase tracking-[0.18em] text-neutral-500",
                children: "Sample Database"
              }),
              u.jsxs("div", {
                className: "flex min-w-0 flex-wrap items-center gap-2",
                children: [
                  u.jsxs("button", {
                    type: "button",
                    "data-xen-sample-database-trigger": "true",
                    "aria-expanded": !!openSampleDatabase,
                    "aria-controls": "melodic-sample-database-panel",
                    onClick: onToggleSampleDatabase,
                    className:
                      "min-w-0 rounded border border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-200 hover:bg-neutral-800",
                    children: [sampleCount, " Samples ", openSampleDatabase ? "▴" : "▾"]
                  }),
                  u.jsx(__XenSampleRackRays, { open: !!openSampleDatabase }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => uploadRef.current?.click(),
                    "data-xen-compose-port": "upload",
                    className:
                      "rounded border border-cyan-700/70 bg-cyan-950/25 px-3 py-2 text-cyan-100 hover:bg-cyan-900/30",
                    children: "Upload Samples"
                  }),
                  u.jsx("input", {
                    ref: uploadRef,
                    type: "file",
                    accept: "audio/*,audio/mpeg,.mp3,.wav,.flac,.ogg,.m4a,.aac",
                    multiple: true,
                    className: "hidden",
                    onChange: melodicUpload
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "melodic-project-inline min-w-0 space-y-1 text-xs text-neutral-400",
            children: [
              u.jsx("span", {
                className: "block uppercase tracking-[0.18em] text-neutral-500",
                children: "Presets & Projects"
              }),
              u.jsxs("select", {
                value: e,
                onChange: (x) => r(x.target.value),
                "aria-label": "Presets & Projects",
                "data-xen-compose-port": "presets",
                className:
                  "w-full min-w-0 border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                children: [
                  u.jsx("option", { value: "", children: "Presets & Projects" }),
                  t.map((x) => u.jsx("option", { value: x.id, children: x.name }, x.id))
                ]
              }),
              u.jsxs("div", {
                className: "melodic-project-actions flex min-w-0 gap-1",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: a,
                    "data-xen-compose-port": "compose",
                    className: "xen-compose-from-scratch flex-1 min-w-0 rounded border px-1.5 py-1",
                    children: "Compose From Scratch"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => setProjectSaveOpen(true),
                    className:
                      "flex-1 min-w-0 rounded border border-cyan-700/70 bg-cyan-950/25 px-1.5 py-1 text-cyan-100 hover:bg-cyan-900/30",
                    children: "Save as Project File"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: i,
                    disabled: !n,
                    className:
                      "flex-1 min-w-0 rounded border border-neutral-700 px-1.5 py-1 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
                    children: "Delete Project"
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "melodic-import-sounds-stack",
            children: [
              u.jsx("span", {
                className: "melodic-import-sounds-heading",
                children: "Import Sounds"
              }),
              u.jsx(NodalLibraryManager, { composer: d, onMutateLoopComposer: p, compact: true }),
              u.jsx(EntrophonLibraryManager, {
                composer: d,
                onMutateLoopComposer: p,
                compact: true
              }),
              u.jsx("div", {
                className: "melodic-instrument-plus-column",
                children:
                  instrumentCount >= 8
                    ? u.jsxs("button", {
                        type: "button",
                        className: "melodic-instrument-max-remove",
                        onClick: onRemoveInstrument,
                        "aria-label": "Remove last additional instrument",
                        title: "Remove last additional instrument",
                        children: [
                          u.jsx("span", {
                            className: "melodic-instrument-max-minus",
                            children: "−"
                          }),
                          u.jsx("span", {
                            className: "melodic-instrument-violin",
                            "aria-hidden": "true",
                            children: "🎻"
                          })
                        ]
                      })
                    : instrumentCount > 4
                      ? u.jsxs("div", {
                          className: "melodic-instrument-dual",
                          role: "group",
                          "aria-label": "Instrument count controls",
                          children: [
                            u.jsx("button", {
                              type: "button",
                              className:
                                "melodic-instrument-triangle melodic-instrument-triangle-add",
                              onClick: onAddInstrument,
                              "aria-label": "Add Instrument",
                              title: "Add Instrument",
                              children: u.jsx("span", { children: "+" })
                            }),
                            u.jsx("button", {
                              type: "button",
                              className:
                                "melodic-instrument-triangle melodic-instrument-triangle-remove",
                              onClick: onRemoveInstrument,
                              "aria-label": "Remove last additional instrument",
                              title: "Remove last additional instrument",
                              children: u.jsx("span", { children: "−" })
                            }),
                            u.jsx("span", {
                              className: "melodic-instrument-violin",
                              "aria-hidden": "true",
                              children: "🎻"
                            })
                          ]
                        })
                      : u.jsxs("button", {
                          type: "button",
                          className: "melodic-instrument-plus",
                          onClick: onAddInstrument,
                          "aria-label": "Add Instrument",
                          title: "Add Instrument",
                          children: [
                            u.jsx("span", {
                              className: "melodic-instrument-plus-sign",
                              children: "+"
                            }),
                            u.jsx("span", {
                              className: "melodic-instrument-violin",
                              "aria-hidden": "true",
                              children: "🎻"
                            })
                          ]
                        })
              })
            ]
          }),
          u.jsx(__XenComposeWiring, {})
        ]
      }),
      projectSaveOpen &&
        u.jsx(__XenMelodicProjectSaveDialog, {
          projects: t.filter((project) => !project.builtIn),
          selectedId: n ? e : null,
          onSave: o,
          onClose: () => setProjectSaveOpen(false)
        })
    ]
  });
}
function __XenMaterialImportPreviewButton({ entry, disabled }) {
  const activeId = P.useSyncExternalStore(
    __XenMaterialStandalonePreview.subscribe,
    __XenMaterialStandalonePreview.activeId,
    __XenMaterialStandalonePreview.activeId
  );
  const playing = activeId === entry.id;
  return u.jsx("button", {
    type: "button",
    disabled,
    onClick: () => void __XenMaterialStandalonePreview.toggleById(entry.id).catch(console.error),
    title: disabled
      ? "No rendered audio body for this carrier mode"
      : playing
        ? "Stop material preview"
        : "Preview rendered material (independent of instrument Power)",
    "aria-label": (playing ? "Stop preview " : "Preview ") + entry.name,
    "aria-pressed": playing,
    className:
      "flex h-7 w-7 shrink-0 items-center justify-center self-center rounded border border-fuchsia-800/50 text-sm text-fuchsia-100 hover:bg-fuchsia-950/35 disabled:opacity-35",
    children: playing ? "■" : "▶"
  });
}
function pQe() {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(tF));
}
