function eF(/** @type {Xen.LoopComposer} */ e, t) {
  const n = wa(e, t),
    r = e.pitchLines?.[n],
    a = e.pitchSteps[n] ?? e.pitchSteps[0],
    o = Math.max(30, Math.min(1200, Number.isFinite(e.baseHz) ? e.baseHz : 220)),
    i = r?.hz ?? o * (a?.ratio ?? 1),
    s = (r?.offsetCents ?? a?.offsetCents ?? 0) / 1200,
    l = e.repetitionModel === "tritave" ? 3 : 2,
    c = om();
  return Math.max(1, i * Math.pow(l, c) * Math.pow(2, s));
}
function F7e(/** @type {Xen.LoopComposer} */ e, t) {
  if (!fs(t)) return null;
  const n = eF(e, t),
    r = t.materialPitchMode === "source-fixed",
    a = r ? n : Number.isFinite(t.anchorHz) ? Math.max(1, Number(t.anchorHz)) : n,
    o = n / Math.max(1, a),
    i = r ? Number.POSITIVE_INFINITY : Math.abs(1200 * Math.log2(Math.max(1e-6, o)));
  return {
    effectiveHz: n,
    sourceFixed: r,
    rawAnchorPosition: !r && t.pendingPitchAnchor !== !0 && i <= 6
  };
}
function T7e(/** @type {Xen.Props<'loopComposer' | 'onMutateLoopComposer'>} */ {
  transportProps: __mlTransportProps,
  quickAccessProps: __mlQuickAccessProps,
  loopComposer: e,
  activeLoopPitchStep: t,
  selectedLoopNote: n,
  selectedLoopTrackLabel: r,
  selectedLoopStepLabel: a,
  selectedLoopSample: o,
  melodicPreviewNotes: i,
  autoZoomOnDenseOverlap: s,
  lockTrackEditing: l,
  chordVoicing: c,
  chordStrumSteps: d,
  chordVelocitySlope: p,
  onMutateLoopComposer: f,
  onOpenSampleDetails: b,
  onPreviewSelectedNote: g,
  onStopEnabledTracksPreview: y,
  onActivePitchOffsetChange: x,
  onResetActivePitchOffset: A,
  onZoomXChange: M,
  onScrollXChange: v,
  onZoomYChange: w,
  onScrollYChange: R,
  onBeatsPerBarChange: k,
  onSegmentCountChange: I,
  onResetZoom: E,
  onAutoZoomChange: F,
  onLockTrackEditingChange: L,
  onChordVoicingChange: B,
  onChordStrumStepsChange: O,
  onChordVelocitySlopeChange: T,
  onFreezeSelectedNoteToSample: _,
  onScrollToWorkspace: G
}) {
  return u.jsxs("div", {
    className: "grid gap-3 xl:grid-cols-[minmax(15rem,22rem)_minmax(0,1fr)_minmax(18rem,24rem)]",
    children: [
      u.jsxs("div", {
        className:
          "space-y-2 rounded border border-neutral-800 bg-neutral-950/60 p-3 text-xs text-neutral-400",
        children: [
          u.jsx("div", {
            className: "uppercase tracking-[0.2em] text-neutral-500",
            children: "Active Pitch Line"
          }),
          u.jsxs("div", {
            children: [
              u.jsx("span", { className: "text-neutral-200", children: t?.label ?? "—" }),
              " · ",
              e.repetitionModel === "tritave" ? "Tritavisch" : "Oktavisch",
              " · ",
              e.tuning
            ]
          }),
          u.jsx("div", {
            className: "text-[11px] text-neutral-500",
            children: "Grab or select a pitch line, then detune it here."
          }),
          u.jsxs("label", {
            className: "block space-y-1",
            children: [
              u.jsxs("span", {
                children: ["Abweichung ", t?.offsetCents.toFixed(0) ?? "0", " ct"]
              }),
              u.jsx("input", {
                type: "range",
                min: -120,
                max: 120,
                step: 1,
                value: t?.offsetCents ?? 0,
                onChange: (j) => x(Number(j.target.value)),
                className: "w-full"
              })
            ]
          }),
          u.jsx("div", {
            className: "flex gap-2",
            children: u.jsx("button", {
              type: "button",
              onClick: A,
              className:
                "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900",
              children: "Offset reset"
            })
          })
        ]
      }),
      u.jsxs("div", {
        className: "space-y-3",
        children: [
          u.jsx(E7e, {
            transportProps: __mlTransportProps,
            loopComposer: e,
            selectedLoopNote: n,
            selectedLoopTrackLabel: r,
            selectedLoopStepLabel: a,
            selectedLoopSample: o,
            onMutateLoopComposer: f,
            onOpenSampleDetails: b,
            onPreviewSelectedNote: g,
            onStopPreview: y,
            onFreezeSelectedNoteToSample: _,
            onScrollToWorkspace: G
          }),
          u.jsxs("details", {
            "data-ml-events-details": "f326",
            className: "rounded border border-neutral-800 bg-neutral-950/60 p-3",
            children: [
              u.jsxs("summary", {
                className:
                  "cursor-pointer text-xs font-medium text-neutral-300 hover:text-neutral-100",
                children: ["Ereignisdetails · ", i.length, " entries (optional)"]
              }),
              u.jsxs("div", {
                className: "space-y-2 text-xs text-neutral-400",
                children: [
                  i.slice(0, 18).map((j) => {
                    const N = wa(e, j),
                      W = e.pitchSteps[N]?.label ?? `Channel ${N + 1}`,
                      V = aS(e, cn(e, j)),
                      U = F7e(e, j);
                    return u.jsxs(
                      "div",
                      {
                        className:
                          "rounded border border-neutral-800 bg-neutral-950/60 px-2 py-1.5",
                        children: [
                          u.jsx("span", {
                            className: "text-neutral-200",
                            children: `Position ${V}`
                          }),
                          " · ",
                          u.jsx("span", { className: "text-cyan-200", children: W }),
                          ` · duration ${yr(e, j).toFixed(2)} grid units`,
                          ps(j)
                            ? ` · Sample ${uc(j)}${j.fragmentCount ? ` (Abschnitt ${j.fragmentIndex ?? 1}/${j.fragmentCount})` : ""}`
                            : "",
                          U
                            ? ` · ${U.effectiveHz.toFixed(1)} Hz${U.rawAnchorPosition ? " · Rohanker" : ""}`
                            : ""
                        ]
                      },
                      j.id
                    );
                  }),
                  i.length === 0 &&
                    u.jsx("div", {
                      className:
                        "rounded border border-dashed border-neutral-800 px-2 py-2 text-neutral-500",
                      children: "No events visible in the active grid yet."
                    })
                ]
              })
            ]
          })
        ]
      }),
      u.jsx(vQe, { ...__mlQuickAccessProps, stacked: !0 }),
      u.jsxs("details", {
        "data-ml-raster-extras": "f331",
        className:
          "xl:col-span-3 rounded border border-neutral-800 bg-neutral-950/60 p-3 text-xs text-neutral-400",
        children: [
          u.jsx("summary", {
            className: "cursor-pointer list-none text-neutral-200",
            children: "Grid & Expression · Additional Settings"
          }),
          u.jsxs("div", {
            className: "mt-3 space-y-3",
            children: [
              u.jsx("p", {
                className: "text-[11px] text-neutral-500",
                children:
                  "Zoom and navigation use the bars in the editor; additional grid and expression options are available here."
              }),
              u.jsxs("label", {
                className: "block space-y-1",
                children: [
                  u.jsxs("span", { children: ["Beats / Bar: ", e.beatsPerBar] }),
                  u.jsx("input", {
                    type: "range",
                    min: 2,
                    max: 12,
                    step: 1,
                    value: e.beatsPerBar,
                    onChange: (j) => {
                      const N = Number(j.target.value);
                      k(N);
                    },
                    className: "w-full"
                  })
                ]
              }),
              u.jsxs("label", {
                className: "block space-y-2",
                children: [
                  u.jsxs("span", { children: ["Bar Segments (Guide Markers)", e.segmentCount] }),
                  u.jsxs("div", {
                    className: "flex items-center gap-2",
                    children: [
                      u.jsx("button", {
                        type: "button",
                        onClick: () => I(e.segmentCount - 1),
                        className:
                          "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900",
                        children: "−"
                      }),
                      u.jsx("input", {
                        type: "number",
                        min: 1,
                        max: 16,
                        step: 1,
                        value: e.segmentCount,
                        onChange: (j) => I(Number(j.target.value)),
                        className:
                          "w-20 border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100"
                      }),
                      u.jsx("button", {
                        type: "button",
                        onClick: () => I(e.segmentCount + 1),
                        className:
                          "rounded border border-neutral-700 px-2 py-1 text-neutral-200 hover:bg-neutral-900",
                        children: "+"
                      })
                    ]
                  }),
                  u.jsx("input", {
                    type: "range",
                    min: 1,
                    max: 16,
                    step: 1,
                    value: e.segmentCount,
                    onChange: (j) => I(Number(j.target.value)),
                    className: "w-full"
                  })
                ]
              }),
              u.jsxs("div", {
                className: "flex gap-2",
                children: [
                  u.jsxs("label", {
                    className: "inline-flex items-center gap-2",
                    children: [
                      u.jsx("input", {
                        type: "checkbox",
                        checked: s,
                        onChange: (j) => F(j.target.checked)
                      }),
                      " Auto-Zoom for Dense Overlap"
                    ]
                  })
                ]
              }),
              u.jsxs("label", {
                className: "inline-flex items-center gap-2",
                children: [
                  u.jsx("input", {
                    type: "checkbox",
                    checked: l,
                    onChange: (j) => L(j.target.checked)
                  }),
                  " Edit Active Track Only"
                ]
              }),
              u.jsxs("div", {
                className: "grid gap-2 sm:grid-cols-3",
                children: [
                  u.jsxs("label", {
                    className: "space-y-1",
                    children: [
                      u.jsx("span", { children: "Voicing" }),
                      u.jsxs("select", {
                        value: c,
                        onChange: (j) => B(j.target.value),
                        className:
                          "w-full border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100",
                        children: [
                          u.jsx("option", { value: "triad", children: "Triad" }),
                          u.jsx("option", { value: "quartal", children: "Quartal" }),
                          u.jsx("option", { value: "cluster", children: "Cluster" }),
                          u.jsx("option", { value: "open5", children: "Open5" })
                        ]
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    className: "space-y-1",
                    children: [
                      u.jsxs("span", { children: ["Strum ", d] }),
                      u.jsx("input", {
                        type: "range",
                        min: 0,
                        max: 3,
                        step: 1,
                        value: d,
                        onChange: (j) => O(Number(j.target.value)),
                        className: "w-full"
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    className: "space-y-1",
                    children: [
                      u.jsxs("span", { children: ["Vel-Slope ", p.toFixed(2)] }),
                      u.jsx("input", {
                        type: "range",
                        min: 0,
                        max: 0.2,
                        step: 0.01,
                        value: p,
                        onChange: (j) => T(Number(j.target.value)),
                        className: "w-full"
                      })
                    ]
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });
}
function L7e({
  materialFragmentPrepActive: e,
  materialBaseFragmentCount: t,
  selectedMaterialBaseNote: n,
  selectedImportTrackLabel: r,
  selectedImportTrackColor: a,
  fragmentTargetOptions: o,
  onSelectFragmentTarget: i,
  onFragmentMaterialBaseSelection: s,
  edgeHardness = 50,
  edgeEditEnabled = false,
  onEdgeHardnessChange = /** @type {(hardness: number) => void} */ (() => {})
}) {
  const l = n?.pendingPitchAnchor === !0,
    c = uc(n),
    d = n ? `${r || c} · ${c}` : null;
  return u.jsxs("div", {
    className:
      "rounded border border-fuchsia-900/40 bg-fuchsia-950/20 px-3 py-2 text-[11px] text-fuchsia-100/80 xl:min-w-[19rem]",
    children: [
      u.jsxs("div", {
        className: "flex items-center justify-between gap-3",
        children: [
          u.jsx("div", {
            className: "uppercase tracking-[0.16em] text-fuchsia-300/80",
            children: "Slice Import Body"
          }),
          u.jsx("div", { className: "text-[10px] text-neutral-500", children: t })
        ]
      }),
      o.length
        ? u.jsxs("label", {
            className:
              "mt-2 flex items-center gap-2 rounded border border-neutral-800 bg-black/25 px-2 py-1.5 text-neutral-200",
            children: [
              u.jsx("span", {
                className: "h-3 w-3 shrink-0 rounded-full border border-white/25",
                style: { backgroundColor: a ?? "#ec4899" }
              }),
              u.jsx("span", { className: "shrink-0 text-neutral-400", children: "Target:" }),
              u.jsxs("select", {
                "aria-label": "Cut Target",
                value: n?.id ?? "",
                onChange: (p) => i(p.target.value),
                className:
                  "min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-neutral-100 outline-none focus:border-fuchsia-500",
                children: [
                  u.jsx("option", { value: "", disabled: !0, children: "Choose Import Track …" }),
                  o.map((p) =>
                    u.jsxs(
                      "option",
                      {
                        value: p.noteId,
                        children: [p.label, p.pendingAnchor ? "· Raw Anchor missing" : ""]
                      },
                      p.noteId
                    )
                  )
                ]
              })
            ]
          })
        : u.jsx("div", {
            className: "mt-2 leading-relaxed text-neutral-400",
            children: "No sliceable import body is available yet."
          }),
      d
        ? u.jsxs("div", {
            className: "mt-1 text-[10px] text-neutral-500",
            children: ["Current:", d]
          })
        : o.length
          ? u.jsx("div", {
              className: "mt-1 text-[10px] text-neutral-500",
              children:
                "Select the slice target explicitly here. Grid clicks will not unintentionally switch a prepared target."
            })
          : null,
      u.jsx("div", {
        className: "mt-2 leading-relaxed",
        children: l
          ? "This import track does not have its Raw Anchor grip level yet. First click or drag vertically; this only sets the raw-audio reference. Normal dragging remains active afterwards, then the material can be sliced."
          : "Set the segment markers for the selected import body. The first click decouples their periodicity; the second click freezes the current positions as fragment boundaries."
      }),
      u.jsxs("div", {
        className: "mt-3 flex min-w-0 items-end gap-2",
        children: [
          u.jsx("button", {
            type: "button",
            disabled: !n || l,
            onClick: s,
            className: `flex min-w-0 flex-1 items-center justify-center gap-2 rounded border px-3 py-2 font-semibold transition disabled:opacity-40 ${e ? "border-pink-400 bg-pink-600/90 text-white shadow-[0_0_0_1px_rgba(251,113,133,0.35),0_8px_24px_rgba(190,24,93,0.28)] hover:bg-pink-500/95" : "border-fuchsia-700/80 bg-fuchsia-950/35 text-fuchsia-50 hover:bg-fuchsia-900/35"}`,
            children: e
              ? u.jsxs(u.Fragment, {
                  children: [
                    u.jsx("span", {
                      className:
                        "inline-flex h-2.5 w-2.5 rounded-full bg-white/95 shadow-[0_0_0_4px_rgba(255,255,255,0.14)]"
                    }),
                    "Cut like this? ·",
                    c
                  ]
                })
              : "Prepare Slice for Selection"
          }),
          u.jsxs("label", {
            className: "flex w-[42%] min-w-0 flex-col gap-1 text-[10px] text-fuchsia-200",
            title:
              "Edge hardness for all blocks. Hard uses a 1 ms anti-click fade on both boundaries; Soft uses 50 ms.",
            children: [
              u.jsxs("span", {
                className: "flex justify-between gap-1",
                children: [
                  u.jsx("span", { children: "Edges" }),
                  u.jsx("span", {
                    children:
                      edgeHardness >= 85 ? "Hard" : edgeHardness <= 15 ? "Soft" : "Soft ↔ Hard"
                  })
                ]
              }),
              u.jsx("input", {
                type: "range",
                min: 0,
                max: 100,
                step: 1,
                value: edgeHardness,
                disabled: !edgeEditEnabled,
                onChange: (event) => onEdgeHardnessChange(Number(event.currentTarget.value)),
                "aria-label": "All blocks edge hardness",
                className: "w-full accent-fuchsia-400 disabled:opacity-40"
              })
            ]
          })
        ]
      })
    ]
  });
}
function SA(e) {
  return Math.max(0, Math.min(1, e));
}
function B7e({ h: e, s: t, v: n }) {
  const r = ((e % 360) + 360) % 360,
    a = n * t,
    o = a * (1 - Math.abs(((r / 60) % 2) - 1)),
    i = n - a;
  let s = 0,
    l = 0,
    c = 0;
  r < 60
    ? ([s, l, c] = [a, o, 0])
    : r < 120
      ? ([s, l, c] = [o, a, 0])
      : r < 180
        ? ([s, l, c] = [0, a, o])
        : r < 240
          ? ([s, l, c] = [0, o, a])
          : r < 300
            ? ([s, l, c] = [o, 0, a])
            : ([s, l, c] = [a, 0, o]);
  const d = (p) =>
    Math.round((p + i) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${d(s)}${d(l)}${d(c)}`;
}
function Rz(e) {
  const t = /^#?([0-9a-f]{6})$/i.exec(e.trim());
  if (!t) return { h: 188, s: 0.85, v: 0.88 };
  const n = t[1],
    r = parseInt(n.slice(0, 2), 16) / 255,
    a = parseInt(n.slice(2, 4), 16) / 255,
    o = parseInt(n.slice(4, 6), 16) / 255,
    i = Math.max(r, a, o),
    s = Math.min(r, a, o),
    l = i - s;
  let c = 0;
  return (
    l > 1e-4 &&
      (i === r
        ? (c = 60 * (((a - o) / l) % 6))
        : i === a
          ? (c = 60 * ((o - r) / l + 2))
          : (c = 60 * ((r - a) / l + 4))),
    c < 0 && (c += 360),
    { h: c, s: i <= 0 ? 0 : l / i, v: i }
  );
}
function D7e(e) {
  const {
      open: t,
      importLabel: n,
      color: r,
      busy: a = !1,
      onColorChange: o,
      onConfirm: i,
      onCancel: s
    } = e,
    [l, c] = P.useState(() => Rz(r)),
    d = P.useRef(/** @type {HTMLDivElement | null} */ (null));
  P.useEffect(() => {
    t && c(Rz(r));
  }, [r, t]);
  const p = P.useCallback(
      (y) => {
        const x = { h: ((y.h % 360) + 360) % 360, s: SA(y.s), v: SA(y.v) };
        (c(x), o(B7e(x)));
      },
      [o]
    ),
    f = P.useCallback(
      (y, x) => {
        const A = d.current?.getBoundingClientRect();
        !A ||
          A.width <= 0 ||
          A.height <= 0 ||
          p({ ...l, s: SA((y - A.left) / A.width), v: SA(1 - (x - A.top) / A.height) });
      },
      [p, l]
    );
  if (!t) return null;
  const b = P$(r),
    g = `hsl(${Math.round(l.h)} 100% 50%)`;
  return u.jsx("div", {
    className: "fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Choose Color for Additional Import Track",
    children: u.jsxs("div", {
      className:
        "w-full max-w-xl rounded-lg border border-fuchsia-700/70 bg-neutral-950 p-4 shadow-2xl",
      children: [
        u.jsx("div", {
          className: "text-[10px] uppercase tracking-[0.24em] text-fuchsia-300/80",
          children: "Multi-Import"
        }),
        u.jsx("div", {
          className: "mt-1 text-base font-semibold text-white",
          children: "A pink track already exists in the Melodic Loop."
        }),
        u.jsxs("div", {
          className: "mt-2 text-xs leading-relaxed text-neutral-300",
          children: [
            u.jsx("span", { className: "font-medium text-neutral-100", children: n }),
            " will be created as a separate additional import track. Existing import tracks will not be replaced."
          ]
        }),
        u.jsxs("div", {
          className: "mt-4 rounded border border-neutral-800 bg-black/35 p-3",
          children: [
            u.jsxs("div", {
              className: "mb-2 flex items-center justify-between gap-3",
              children: [
                u.jsx("span", {
                  className: "text-xs font-semibold text-cyan-100",
                  children: "Choose Color"
                }),
                u.jsxs("span", {
                  className: "flex items-center gap-2 font-mono text-[11px] text-neutral-300",
                  children: [
                    u.jsx("span", {
                      className: "inline-block h-4 w-7 rounded border border-white/30",
                      style: { backgroundColor: r }
                    }),
                    r.toUpperCase()
                  ]
                })
              ]
            }),
            u.jsx("div", {
              ref: d,
              className:
                "relative h-44 w-full cursor-crosshair overflow-hidden rounded border border-neutral-700",
              style: {
                backgroundColor: g,
                backgroundImage:
                  "linear-gradient(to top, #000 0%, transparent 100%), linear-gradient(to right, #fff 0%, transparent 100%)"
              },
              onPointerDown: (y) => {
                (y.currentTarget.setPointerCapture(y.pointerId), f(y.clientX, y.clientY));
              },
              onPointerMove: (y) => {
                y.currentTarget.hasPointerCapture(y.pointerId) && f(y.clientX, y.clientY);
              },
              children: u.jsx("span", {
                className:
                  "pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.8)]",
                style: { left: `${l.s * 100}%`, top: `${(1 - l.v) * 100}%` }
              })
            }),
            u.jsx("input", {
              "aria-label": "Spektraler Farbton",
              type: "range",
              min: 0,
              max: 360,
              step: 1,
              value: Math.round(l.h),
              onChange: (y) => p({ ...l, h: Number(y.currentTarget.value) }),
              className: "mt-3 h-3 w-full cursor-pointer appearance-none rounded",
              style: {
                background:
                  "linear-gradient(90deg,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)"
              }
            }),
            u.jsxs("div", {
              className: "mt-1 flex justify-between text-[10px] text-neutral-500",
              children: [
                u.jsx("span", { children: "Rot" }),
                u.jsx("span", { children: "Green" }),
                u.jsx("span", { children: "Cyan" }),
                u.jsx("span", { children: "Blue" }),
                u.jsx("span", { children: "Magenta" })
              ]
            }),
            b
              ? u.jsx("div", {
                  className:
                    "mt-3 rounded border border-amber-700/60 bg-amber-950/25 px-3 py-2 text-[11px] text-amber-100",
                  children:
                    "Pink is reserved for the first import track. Choose another color for additional imports."
                })
              : null
          ]
        }),
        u.jsxs("div", {
          className: "mt-4 flex justify-end gap-2",
          children: [
            u.jsx("button", {
              type: "button",
              disabled: a,
              onClick: s,
              className:
                "rounded border border-neutral-700 px-3 py-2 text-xs text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
              children: "Cancel"
            }),
            u.jsx("button", {
              type: "button",
              disabled: a || b,
              onClick: i,
              className:
                "rounded border border-cyan-500/70 bg-cyan-950/35 px-4 py-2 text-xs font-semibold text-cyan-50 hover:bg-cyan-900/40 disabled:cursor-not-allowed disabled:opacity-40",
              children: "Import with This Color"
            })
          ]
        })
      ]
    })
  });
}
function N7e(e, t) {
  return t
    ? (e.find((n) => n.id === t) ?? (t.startsWith("carrier-integral-") ? null : tw(e)))
    : tw(e);
}
function V$(e) {
  switch (e) {
    case "raw-darkpsy-oscillator":
      return "Pure Dieter";
    case "branch-a-line-traffic":
      return "Antonia";
    case "branch-b573-synth-window":
      return "Bert";
    case "branch-c-interval-body":
      return "Cecilia";
    default:
      return e;
  }
}
function Cz(e) {
  const t = typeof e == "string" ? e : "";
  return O7e.has(t) ? t : null;
}
function W$(e) {
  return (
    String(e || "")
      .split("·")[0]
      ?.trim()
      .toLowerCase() ?? ""
  );
}
function q$(e, t) {
  const n = e.audioPaintRepairDetail ?? e.audioPaintDetail ?? null,
    r = n?.carrierProjectId ? t.find((s) => s.id === n.carrierProjectId) : null,
    a = W$(n?.materialName ?? e.name),
    o =
      r ??
      t
        .slice()
        .sort((s, l) => l.name.length - s.name.length)
        .find((s) => {
          const l = s.name.trim().toLowerCase();
          return l.length > 0 && (a === l || a.startsWith(l));
        }) ??
      null;
  if (!o) return null;
  const i = Cz(n?.machineId) ?? Cz(o.carrierIntegral?.machineId);
  return { project: o, machineId: i, detail: n };
}
async function _7e(e) {
  const t = q$(e.entry, e.projects);
  if (!t)
    return {
      ok: !1,
      reason:
        "No matching SpectralForge project state found. Use Edit and select the figure again in the Lab Library."
    };
  if (!t.machineId)
    return {
      ok: !1,
      projectName: t.project.name,
      reason:
        "No unambiguous lab listening mode is stored on the Audio Paint entry. Open Edit and deliberately send the listening mode again."
    };
  const n = await jd(t.project.id),
    r = PK({
      projectName: t.project.name,
      snapshot: n,
      machineId: t.machineId,
      maxPreviewDurationSec: 6,
      previewBpm: t.detail?.bpm ?? e.entry.bpm,
      valueSource: "stored-entry"
    }),
    a = t.detail?.bpm ?? e.entry.bpm ?? 108,
    o = t.detail?.bars ?? n.materialExport.bars ?? e.entry.bars,
    i = Math.max(0.25, r.durationSec || o * 4 * (60 / Math.max(1, a))),
    s = {
      ...(t.detail ?? {}),
      entryId: e.entry.id,
      materialName: t.detail?.materialName ?? e.entry.name,
      carrierProjectId: t.project.id,
      machineId: t.machineId,
      prism: t.detail?.prism ?? V$(t.machineId),
      bars: o,
      bpm: a,
      rootHz: r.baseHz,
      durationSec: i,
      config: r.config ?? null,
      carrierIntegralTimbre: r.config?.synthPatch?.carrierIntegralTimbre ?? null,
      projectionMode: e.variant,
      targetId: "melodic-pink-export",
      planReason: r.reason,
      noteCount: r.noteCount,
      trackCount: r.trackCount,
      branchALineTrafficCount: r.branchALineTrafficCount,
      b573WindowCount: r.b573WindowCount,
      intervalWindowCount: r.intervalWindowCount
    };
  return xje(s)
    ? { ok: !0, detail: s, projectName: t.project.name, reason: r.reason }
    : {
        ok: !1,
        projectName: t.project.name,
        reason: `Fretless pink-track plan still not ready · ${r.reason}`
      };
}
function z7e(e, t) {
  const n = q$(e, t),
    r = e.audioPaintRepairDetail ?? e.audioPaintDetail ?? null;
  return NHe({
    reason: "missing-pink-plan",
    materialEntryId: e.id,
    materialName: r?.materialName ?? e.name,
    carrierProjectId: n?.project.id ?? r?.carrierProjectId,
    carrierProjectName: n?.project.name ?? r?.materialName ?? W$(e.name),
    machineId: n?.machineId ?? r?.machineId,
    prism: r?.prism ?? (n?.machineId ? V$(n.machineId) : void 0),
    focusTarget: "melodic-pink-send"
  });
}
async function j7e(/** @type {Xen.Props<'loopComposer' | 'onMutateLoopComposer'>} */ e) {
  const t = e.entry ?? null;
  if (!t)
    return {
      ok: !1,
      kind: "none",
      message: "Select an import body first.",
      shouldCloseDialog: !1,
      shouldClearPendingHandoff: !1
    };
  if (!t.transferReady)
    return {
      ok: !1,
      kind: "none",
      message: t.disabledReason ?? "This import body is not transferable yet.",
      shouldCloseDialog: !1,
      shouldClearPendingHandoff: !1
    };
  const n = qp(t, e.mode);
  if (!n.ready)
    return {
      ok: !1,
      kind: n.kind,
      message:
        n.reason ?? "This pink-track mode is unavailable for the selected carrier/material body.",
      shouldCloseDialog: !1,
      shouldClearPendingHandoff: !1
    };
  if (n.kind === "structured-carrier") {
    const r = t.audioPaintDetail ?? null,
      a = $n(e.loopComposer),
      o = nw(a, r, e.mode, e.anchorHz, e.lanePlacement);
    return o.applied
      ? (e.onMutateLoopComposer(
          (i) => {
            nw(i, r, e.mode, e.anchorHz, e.lanePlacement);
          },
          `Carrier-Feld eingesetzt · ${r?.prism ?? t.name}`
        ),
        {
          ok: !0,
          kind: "structured-carrier",
          message: o.reason || "Carrier field inserted.",
          shouldCloseDialog: !0,
          shouldClearPendingHandoff: !0
        })
      : {
          ok: !1,
          kind: "structured-carrier",
          message: o.reason || "Carrier field could not be inserted.",
          shouldCloseDialog: !1,
          shouldClearPendingHandoff: !1
        };
  }
  return (
    await e.onImportMaterialToMelodicLoop(t.id, e.anchorHz, e.lanePlacement),
    {
      ok: !0,
      kind: "raw-audio",
      message: `Raw Audio eingesetzt · ${t.name}`,
      shouldCloseDialog: !0,
      shouldClearPendingHandoff: !0
    }
  );
}
async function G7e(/** @type {Xen.Props<'loopComposer'>} */ e) {
  if (!e.entry) return e.emitStatus("Select an import body first.");
  const n = qp(e.entry, e.variant).kind === "structured-carrier" ? "carrier-field" : "material";
  try {
    await e.requestImportLane({
      family: n,
      importLabel: e.entry.name,
      run: async (r) => {
        e.setBusy(!0);
        try {
          const a = await j7e({
            entry: e.entry,
            mode: e.variant,
            anchorHz: e.anchorHz,
            loopComposer: e.loopComposer,
            onMutateLoopComposer: e.mutate,
            onImportMaterialToMelodicLoop: e.importMaterial,
            lanePlacement: r
          });
          if (!a.ok) throw new Error(a.message);
          const ticket = __xenSfmlPendingP8(e.entry.id);
          if (ticket)
            __xenSfmlAckP8(
              ticket,
              a.kind === "structured-carrier"
                ? "composer-mutation-submitted"
                : "raw-material-import-submitted"
            );
          (a.shouldClearPendingHandoff && e.clearPendingHandoff(),
            a.shouldCloseDialog && e.closeDialog());
        } finally {
          e.setBusy(!1);
        }
      }
    });
  } catch (r) {
    e.emitStatus(r instanceof Error ? r.message : "Carrier melodic import could not be completed.");
  }
}
async function H7e(/** @type {Xen.Props<'loopComposer'>} */ e) {
  const t = e.materialEntries.find((n) => n.id === e.entryId) ?? null;
  if (!(!t || t.lane !== "audio-paint")) {
    (e.setBusy(!0), e.setActionMessage(`Calculating Fretless pink-track plan · ${t.name}`));
    try {
      const n = await _7e({ entry: t, projects: e.projects, variant: e.variant });
      if (!n.ok || !n.detail) return e.setActionMessage(n.reason);
      const r = n.detail;
      (UK(r),
        await e.requestImportLane({
          family: "carrier-field",
          importLabel: r.prism ?? t.name,
          run: (a) => {
            const o = $n(e.loopComposer),
              i = nw(o, r, e.variant, e.anchorHz, a);
            if (!i.applied) throw new Error(i.reason || "Carrier field could not be inserted.");
            (e.mutate(
              (s) => nw(s, r, e.variant, e.anchorHz, a),
              `Audio Paint rerendered · ${r.prism ?? t.name}`
            ),
              e.closeDialog(),
              e.setActionMessage(null));
          }
        }));
    } catch (n) {
      e.setActionMessage(
        `Fretless pink-track recalculation failed: ${n instanceof Error ? n.message : String(n)}`
      );
    } finally {
      e.setBusy(!1);
    }
  }
}
/* SFML-P8 receiver: distinct queue/verified-chooser/composer-submitted acknowledgements.
   A queued React state update is not a persisted composer commit or audible PCM. */
function __xenSfmlAckP8(ticket, stage, /** @type {string | null} */ reason = null) {
  if (!ticket?.transferId || !ticket.entryId) return;
  const ack = {
    schemaVersion: 1,
    transferId: ticket.transferId,
    entryId: ticket.entryId,
    stage,
    reason,
    at: Date.now()
  };
  try {
    window.sessionStorage.setItem("xensonar:sfml-carrier-ack:v1", JSON.stringify(ack));
  } catch {}
  window.dispatchEvent(
    new CustomEvent("xensonar:carrier-integral-melodic-pink-export-ack", { detail: ack })
  );
}
function __xenSfmlPendingP8(entryId) {
  try {
    const ticket = JSON.parse(window.sessionStorage.getItem(OR) || "null");
    return ticket?.schemaVersion === 1 &&
      ticket?.phase === "ready" &&
      ticket?.entryId === entryId &&
      ticket?.transferId
      ? ticket
      : null;
  } catch {
    return null;
  }
}
function V7e(e) {
  (P.useEffect(() => {
    const t = (n, r = "event") => {
      if (!n?.entryId) return;
      if (n.schemaVersion !== 1 || n.phase !== "ready")
        return e.setMaterialImportActionMessage(
          "Previous Carrier handoff was interrupted before durable commit; retry Send from Spectral Forge."
        );
      if (n.directMode) {
        e.queueDirectPinkImport(n, r);
        __xenSfmlAckP8(n, "receiver-queued");
        return;
      }
      e.queueCarrierPinkExportForImportDialog(n, r);
      __xenSfmlAckP8(n, "chooser-queued");
    };
    try {
      const n = window.sessionStorage.getItem(OR);
      n && t(JSON.parse(n), "session");
    } catch {}
    return Xd("carrierIntegralMelodicPinkExport", (n) => t(n, "event"));
  }, [e.queueCarrierPinkExportForImportDialog]),
    P.useEffect(() => {
      const t = KB;
      try {
        const n = window.sessionStorage.getItem(t);
        n && e.queueRawCarrierMaterialForDirectImport(JSON.parse(n), "session");
      } catch {}
      return Xd("carrierIntegralRawMaterialMelodicExport", (n) =>
        e.queueRawCarrierMaterialForDirectImport(n, "event")
      );
    }, [e.queueRawCarrierMaterialForDirectImport]),
    P.useEffect(() => {
      const t = e.pendingRawCarrierMaterialHandoff,
        n = t?.detail.entryId;
      if (!t || !n) return;
      const r = e.materialEntries.find((a) => a.id === n) ?? null;
      if (!r) {
        (e.setShowMaterialImportMenu(!0),
          e.setMaterialImportActionMessage(
            "Raw Audio carrier received · waiting for the material library; the import dialog will then remain open for selection."
          ));
        return;
      }
      if (!r.transferReady) {
        (e.setShowMaterialImportMenu(!0),
          e.setMaterialImportActionMessage(
            r.disabledReason ??
              "Raw Audio carrier received, but the material body is not transferable yet."
          ));
        return;
      }
      (e.setSelectedMaterialImportId(n),
        e.setCarrierPinkVariant("grained"),
        e.setShowMaterialImportMenu(!0),
        e.setMaterialImportActionMessage(
          t.detail.reason ??
            (t.source === "session"
              ? `Raw Audio carrier ready from buffer · ${r.name}`
              : `Raw Audio carrier ready · ${r.name}`)
        ));
    }, [
      e.materialEntries,
      e.pendingRawCarrierMaterialHandoff,
      e.setCarrierPinkVariant,
      e.setMaterialImportActionMessage,
      e.setSelectedMaterialImportId,
      e.setShowMaterialImportMenu
    ]));
}
function W7e(e) {
  P.useEffect(() => {
    if (
      e.melodicImportRackFocusNonce <= 0 ||
      !e.showMaterialImportMenu ||
      !e.importBodyRackRef.current
    )
      return;
    const n = e.melodicImportRackUserScrollCancelRef.current + 1;
    e.melodicImportRackUserScrollCancelRef.current = n;
    let r = !1;
    const a = () => {
      ((r = !0), (e.melodicImportRackUserScrollCancelRef.current = n + 1));
    };
    (window.addEventListener("wheel", a, { capture: !0, passive: !0 }),
      window.addEventListener("touchmove", a, { capture: !0, passive: !0 }),
      window.addEventListener("keydown", a, !0));
    const o = window.requestAnimationFrame(() => {
      r ||
        e.melodicImportRackUserScrollCancelRef.current !== n ||
        !e.showMaterialImportMenu ||
        e.importBodyRackRef.current?.scrollIntoView({
          block: "start",
          inline: "nearest",
          behavior: "smooth"
        });
    });
    return () => {
      ((r = !0),
        window.cancelAnimationFrame(o),
        window.removeEventListener("wheel", a, !0),
        window.removeEventListener("touchmove", a, !0),
        window.removeEventListener("keydown", a, !0));
    };
  }, [
    e.importBodyRackRef,
    e.melodicImportRackFocusNonce,
    e.melodicImportRackUserScrollCancelRef,
    e.showMaterialImportMenu
  ]);
}
function q7e(e) {
  const t = e?.entryId?.trim();
  if (!t) return null;
  const n = Number(e?.anchorHz);
  return {
    entryId: t,
    anchorHz: Number.isFinite(n) && n > 0 ? n : 55,
    source: e?.source ?? "spectral-forge-raw-audio"
  };
}
function Q7e(e) {
  const [t, n] = P.useState(null),
    r = P.useRef(null);
  (P.useEffect(() => {
    const a = (o) => {
      const i = q7e(o);
      i && n({ ...i, transferId: o?.transferId ?? null });
    };
    try {
      const o = window.sessionStorage.getItem(yx);
      o && a(JSON.parse(o));
    } catch {}
    return Xd("materialIntakeRawMelodicImport", (o) => a(o));
  }, []),
    P.useEffect(() => {
      if (!t?.entryId || r.current === t.entryId) return;
      const a = e.materialEntries.find((i) => i.id === t.entryId) ?? null;
      if (!a) return;
      if (!a.transferReady || !a.rawAudioReady) {
        e.emitStatus(
          a.disabledReason ??
            "Raw Audio was received but cannot yet be transferred as a pink Melodic Loop track."
        );
        return;
      }
      const o = t;
      ((r.current = o.entryId), n(null));
      try {
        window.sessionStorage.removeItem(yx);
      } catch {}
      Promise.resolve(e.onReadyToImport(a, o.anchorHz, o))
        .catch((i) => {
          ((r.current = null), n(o));
          try {
            window.sessionStorage.setItem(yx, JSON.stringify(o));
          } catch {}
          e.emitStatus(
            `Raw Audio could not be inserted directly as a pink track: ${i instanceof Error ? i.message : String(i)}`
          );
        })
        .finally(() => {
          r.current === o.entryId && (r.current = null);
        });
    }, [e.materialEntries, e.onReadyToImport, e.emitStatus, t]));
}
function U7e(/** @type {Xen.Props<'loopComposer'>} */ e) {
  const [t, n] = P.useState(null),
    [r, a] = P.useState("#22d3ee"),
    o = P.useCallback(
      async (l) =>
        Vqe(e.loopComposer)
          ? (a(qqe(e.loopComposer)),
            n(l),
            e.setActionMessage("A pink track already exists in the Melodic Loop. Choose a color."),
            !1)
          : (await l.run(Az(l.family, oD)), !0),
      [e.loopComposer, e.setActionMessage]
    ),
    i = P.useCallback(async () => {
      if (t) {
        e.setBusy(!0);
        try {
          (await t.run(Az(t.family, r)), n(null), e.setActionMessage(null));
        } catch (l) {
          e.setActionMessage(
            l instanceof Error ? l.message : "Multi-import could not be executed."
          );
        } finally {
          e.setBusy(!1);
        }
      }
    }, [e, r, t]),
    s = P.useCallback(() => {
      (n(null), e.setActionMessage("Multi-import cancelled."));
    }, [e.setActionMessage]);
  return {
    pendingColoredImport: t,
    importLaneColorDraft: r,
    setImportLaneColorDraft: a,
    requestImportLane: o,
    confirmColoredImport: i,
    cancelColoredImport: s
  };
}
function K7e(/** @type {Xen.Props<'onMutateLoopComposer' | 'loopComposer'>} */ e) {
  const t = P.useRef(null),
    [n, r] = P.useState(!1),
    [a, o] = P.useState(""),
    [i, s] = P.useState("55"),
    [l, c] = P.useState(!1),
    [d, p] = P.useState(null),
    [f, b] = P.useState(0),
    g = P.useRef(0),
    [y, x] = P.useState(null),
    [A, M] = P.useState("scattered"),
    v = cB((H) => H.entries),
    w = P.useCallback((H) => {
      const q = H.toLowerCase();
      return (
        q.startsWith("carrier-integral-") || q.includes("spectralforge-raw-oscillator-material")
      );
    }, []);
  P.useEffect(() => {
    if (!e.materialEntries.length) {
      w(a) || o("");
      return;
    }
    if (!a) {
      o(tw(e.materialEntries)?.id ?? "");
      return;
    }
    !e.materialEntries.some((H) => H.id === a) && !w(a) && o(tw(e.materialEntries)?.id ?? "");
  }, [e.materialEntries, w, a]);
  const R = P.useCallback(
      (H) => {
        e.onMutateLoopComposer(() => {}, H, { history: !1 });
      },
      [e.onMutateLoopComposer]
    ),
    [directTicket, setDirectTicket] = P.useState(null),
    [directVerify, setDirectVerify] = P.useState(null),
    directInFlight = P.useRef(null),
    directVerified = P.useRef(new Set()),
    queueDirectPinkImport = P.useCallback((ticket) => {
      if (ticket?.transferId && !directVerified.current.has(ticket.transferId))
        setDirectTicket(ticket);
    }, []),
    {
      pendingColoredImport: k,
      importLaneColorDraft: I,
      setImportLaneColorDraft: E,
      requestImportLane: F,
      confirmColoredImport: L,
      cancelColoredImport: B
    } = U7e({ loopComposer: e.loopComposer, setActionMessage: p, setBusy: c }),
    O = P.useMemo(() => N7e(e.materialEntries, a), [e.materialEntries, a]);
  (Q7e({
    materialEntries: e.materialEntries,
    onReadyToImport: async (H, q, source) => {
      /* PINK-STACK-01: the raw send has no pitch of its own (fixed 55 Hz): middle line, then one step lower per further pink track */
      if ((source?.source ?? "spectral-forge-raw-audio") === "spectral-forge-raw-audio") {
        const hz = __mlDefaultPinkAnchorHz(e.loopComposer);
        if (hz) q = hz;
      }
      /* PINK-COLOR-01: the direct send from the SpectralForge also asks for the colour once a pink track exists (the same chooser as
     every other import; the first pink track stays pink). SFML-003 had placed it with an automatic colour, without asking. */
      if (source?.source === "spectral-forge-direct") {
        await F({
          family: "material",
          importLabel: H.name,
          run: async (placement) => {
            await e.onImportMaterialToMelodicLoop(H.id, q, placement);
            e.onMutateLoopComposer(
              (c) => {
                __mlRevealTrack(c, placement.trackId);
              },
              void 0,
              { history: !1 }
            );
            setDirectVerify({
              ticket: { transferId: source.transferId, entryId: H.id },
              trackId: placement.trackId,
              label: H.name
            });
          }
        });
      } else
        await F({
          family: "material",
          importLabel: H.name,
          run: async (K) => {
            await e.onImportMaterialToMelodicLoop(H.id, q, K);
            e.onMutateLoopComposer(
              (c) => {
                __mlRevealTrack(c, K?.trackId);
              },
              void 0,
              { history: !1 }
            );
            R(`Raw Audio inserted as its own import track · ${H.name}`);
          }
        });
    },
    emitStatus: R
  }),
    void 0);
  const T = P.useMemo(() => {
      const H = Number(i.trim().replace(",", "."));
      return Number.isFinite(H) && H > 0 ? H : null;
    }, [i]),
    _ = P.useMemo(() => {
      if (!e.loopComposer.pitchLines.length) return null;
      const H = T ?? 55;
      let q = e.loopComposer.pitchLines[0],
        K = Number.POSITIVE_INFINITY;
      for (const Y of e.loopComposer.pitchLines) {
        const J = Y.hz * Math.pow(2, (Y.offsetCents ?? 0) / 1200),
          Z = Math.abs(J - H);
        Z < K && ((K = Z), (q = Y));
      }
      return { lineId: q.id, label: q.label, hz: q.hz * Math.pow(2, (q.offsetCents ?? 0) / 1200) };
    }, [e.loopComposer.pitchLines, T]),
    G = P.useCallback(() => {
      try {
        (window.sessionStorage.removeItem(OR), window.sessionStorage.removeItem(KB));
      } catch {}
      x(null);
    }, []),
    j = P.useCallback(
      () =>
        G7e({
          entry: O,
          variant: A,
          anchorHz: T ?? 55,
          loopComposer: e.loopComposer,
          mutate: e.onMutateLoopComposer,
          importMaterial: e.onImportMaterialToMelodicLoop,
          requestImportLane: F,
          setBusy: c,
          emitStatus: R,
          clearPendingHandoff: G,
          closeDialog: () => r(!1)
        }),
      [e.loopComposer, e.onImportMaterialToMelodicLoop, e.onMutateLoopComposer, A, G, R, T, F, O]
    ),
    N = P.useCallback(
      (H) =>
        H7e({
          entryId: H,
          materialEntries: e.materialEntries,
          projects: v,
          variant: A,
          anchorHz: T ?? 55,
          loopComposer: e.loopComposer,
          mutate: e.onMutateLoopComposer,
          requestImportLane: F,
          setBusy: c,
          setActionMessage: p,
          closeDialog: () => r(!1)
        }),
      [e.loopComposer, e.materialEntries, e.onMutateLoopComposer, A, v, T, F]
    ),
    W = P.useCallback(
      (H) => {
        const q = e.materialEntries.find((Y) => Y.id === H) ?? null;
        if (!q || q.lane !== "audio-paint") return;
        const K = z7e(q, v);
        (r(!1), p(null), zHe(K));
      },
      [e.materialEntries, v]
    );
  (P.useEffect(() => {
    const H = () => {
      (p(null), r(!0));
    };
    return (window.addEventListener(L_, H), () => window.removeEventListener(L_, H));
  }, []),
    P.useEffect(() => {
      e.materialImportRequestNonce <= 0 || (p(null), r(!0));
    }, [e.materialImportRequestNonce]));
  const V = P.useCallback((H, q) => {
      if (!H.entryId) return;
      const K = Number.isFinite(H.rootHz ?? NaN) ? Number(H.rootHz) : 55,
        Y = gje.includes(H.projectionMode) ? H.projectionMode : "scattered";
      (s(K.toFixed(2)),
        o(H.entryId),
        M(Y),
        r(!0),
        p(
          H.renderFallback
            ? "Basic Synth fallback · original machine audio unavailable. Raw Audio uses the Basic render; structured modes retain the painted voices."
            : H.fallback?.kind === "basic-synth"
              ? "Basic Synth fallback · painted voices preserved. Raw Audio retains the original rendered listening mode."
              : q === "session"
                ? "Carrier interpretation selected from buffer · choose Fretless Field, scattered, Raw Audio, or monotone."
                : "Carrier interpretation selected · choose Fretless Field, scattered, Raw Audio, or monotone."
        ),
        b((J) => J + 1));
    }, []),
    U = P.useCallback(
      (H, q = "event") => {
        const K = H?.entryId;
        if (!K) return;
        const Y = Number.isFinite(H?.rootHz ?? NaN) ? Number(H?.rootHz) : (T ?? 55),
          J = { ...H, entryId: K, rootHz: Y };
        (s(Y.toFixed(2)),
          o(K),
          M("grained"),
          r(!0),
          x({ detail: J, source: q }),
          p(
            H.reason ??
              (q === "session"
                ? "Raw Audio carrier selected from buffer · confirm Raw Audio or choose another pink-track mode."
                : "Raw Audio carrier selected · confirm Raw Audio or choose another pink-track mode.")
          ),
          b((Z) => Z + 1));
      },
      [T]
    ); /* SFML-003: Direct source-scoped import. Manual import-browser flows still use
   G7e/U7e, but no modal or color confirmation is interposed here. */
  P.useEffect(() => {
    const ticket = directTicket;
    if (
      !ticket?.entryId ||
      !ticket.transferId ||
      directVerified.current.has(ticket.transferId) ||
      directInFlight.current === ticket.transferId
    )
      return;
    const body = e.materialEntries.find((item) => item.id === ticket.entryId);
    if (!body) return; // Real async IndexedDB store has not published the entry yet.
    const mode = qp(body, ticket.directMode);
    const mismatched =
      ticket.sourceRevision != null &&
      body.audioPaintDetail?.carrierRevision !== ticket.sourceRevision;
    const invalid =
      body.id !== ticket.entryId ||
      (mode.kind === "structured-carrier" &&
        (body.audioPaintDetail?.entryId !== ticket.entryId || mismatched));
    if (invalid || !body.transferReady || !mode.ready) {
      const reason = invalid
        ? "Source identity or revision differs from persisted carrier"
        : mode.reason ||
          body.disabledReason ||
          "Material receiver cannot accept the requested mode";
      __xenSfmlAckP8(ticket, "rejected", reason);
      p("Direct import failed · " + reason);
      directVerified.current.add(ticket.transferId);
      setDirectTicket(null);
      return;
    }
    directInFlight.current = ticket.transferId;
    const family = mode.kind === "structured-carrier" ? "carrier-field" : "material";
    (async () => {
      try {
        // PINK-COLOR-01: colour chooser as for every import (asks only when a pink track exists); the import runs on confirm.
        const now = await F({
          family,
          importLabel: body.name,
          run: async (placement) => {
            const result = await j7e({
              entry: body,
              mode: ticket.directMode,
              anchorHz: ticket.rootHz ?? 55,
              loopComposer: e.loopComposer,
              onMutateLoopComposer: e.onMutateLoopComposer,
              onImportMaterialToMelodicLoop: e.onImportMaterialToMelodicLoop,
              lanePlacement: placement
            });
            if (!result.ok) throw Error(result.message);
            __xenSfmlAckP8(ticket, "composer-mutation-submitted");
            setDirectVerify({ ticket, trackId: placement.trackId, label: body.name });
          }
        });
        if (!now) __xenSfmlAckP8(ticket, "awaiting-color");
        setDirectTicket(null);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        __xenSfmlAckP8(ticket, "rejected", reason);
        p("Direct import failed · " + reason);
        directVerified.current.add(ticket.transferId);
        setDirectTicket(null);
      } finally {
        directInFlight.current = null;
      }
    })();
  }, [
    directTicket,
    e.materialEntries,
    e.loopComposer,
    e.onMutateLoopComposer,
    e.onImportMaterialToMelodicLoop,
    F
  ]);
  P.useEffect(() => {
    if (!directTicket?.transferId) return;
    const timer = setTimeout(() => {
      const reason = "Direct Carrier import timed out waiting for the verified Material entry.";
      __xenSfmlAckP8(directTicket, "rejected", reason);
      p(reason);
      directVerified.current.add(directTicket.transferId);
      setDirectTicket(null);
    }, 30000);
    return () => clearTimeout(timer);
  }, [directTicket]);
  P.useEffect(() => {
    if (!directVerify?.trackId) return;
    if (!e.loopComposer.notes.some((note) => note.trackId === directVerify.trackId)) return;
    __xenSfmlAckP8(directVerify.ticket, "import-verified");
    directVerify.ticket?.transferId && directVerified.current.add(directVerify.ticket.transferId);
    try {
      const pending = JSON.parse(window.sessionStorage.getItem(OR) || "null");
      if (pending?.transferId === directVerify.ticket?.transferId)
        window.sessionStorage.removeItem(OR);
    } catch {}
    p("Imported in Melodic Loop · " + directVerify.label);
    setDirectVerify(null);
  }, [directVerify, e.loopComposer]);
  P.useEffect(() => {
    if (!directVerify) return;
    const timer = setTimeout(() => {
      const reason = "Melodic Loop did not verify the imported track in composer state.";
      __xenSfmlAckP8(directVerify.ticket, "rejected", reason);
      p(reason);
      setDirectVerify(null);
    }, 10000);
    return () => clearTimeout(timer);
  }, [directVerify]);
  P.useEffect(() => {
    if (!n) return;
    const ticket = __xenSfmlPendingP8(a);
    if (!ticket) return;
    const body = e.materialEntries.find((item) => item.id === ticket.entryId);
    if (!body) {
      p("Carrier received · waiting for verified Material library entry; no substitute selected.");
      return;
    }
    const revisionMismatch =
      ticket.sourceRevision != null &&
      body.audioPaintDetail?.carrierRevision !== ticket.sourceRevision;
    if (
      body.audioPaintDetail?.entryId !== ticket.entryId ||
      revisionMismatch ||
      !body.transferReady ||
      !body.structuredCarrierModesReady
    ) {
      const reason = revisionMismatch
        ? "Carrier source revision differs from verified Material snapshot."
        : body.structuredCarrierModesReason ||
          body.disabledReason ||
          "matching structured Carrier contract unavailable";
      p(`Carrier received but verification failed · ${reason}`);
      __xenSfmlAckP8(ticket, "rejected", reason);
      return;
    }
    __xenSfmlAckP8(ticket, "chooser-ready");
  }, [a, e.materialEntries, n]);
  return (
    V7e({
      materialEntries: e.materialEntries,
      pendingRawCarrierMaterialHandoff: y,
      queueCarrierPinkExportForImportDialog: V,
      queueDirectPinkImport,
      queueRawCarrierMaterialForDirectImport: U,
      setSelectedMaterialImportId: o,
      setCarrierPinkVariant: M,
      setShowMaterialImportMenu: r,
      setMaterialImportActionMessage: p
    }),
    W7e({
      importBodyRackRef: t,
      melodicImportRackFocusNonce: f,
      melodicImportRackUserScrollCancelRef: g,
      showMaterialImportMenu: n
    }),
    {
      importBodyRackRef: t,
      showMaterialImportMenu: n,
      setShowMaterialImportMenu: r,
      selectedMaterialImportId: a,
      setSelectedMaterialImportId: o,
      materialAnchorHzDraft: i,
      setMaterialAnchorHzDraft: s,
      materialImportBusy: l,
      materialImportActionMessage: d,
      setMaterialImportActionMessage: p,
      carrierPinkVariant: A,
      setCarrierPinkVariant: M,
      roundedAnchorPreview: _,
      pendingColoredImport: k,
      importLaneColorDraft: I,
      setImportLaneColorDraft: E,
      confirmColoredImport: L,
      cancelColoredImport: B,
      commitMaterialImportSelection: j,
      rebuildAndImportAudioPaintEntry: N,
      editAudioPaintEntryInSpectralForge: W
    }
  );
}
/* SF-CARRIER-01: listing membership is separate from the material archive. */
/* __XenImportSlotListing, __XenSampleRackRays, __XenComposeWiring & __XenMelodicProjectSaveDialog live in src/rooms/02_canonical_import_and_compose_dialogs.js */
function hQe(e) {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(nF, { detail: { tuning: e } }));
}
function fQe(e) {
  return Math.max(0, Math.min(1, e));
}
function U$(/** @type {Xen.LoopComposer} */ e, t) {
  const n = Xa(e);
  return Math.max(0, Math.min(n, t));
}
function Ed(/** @type {Xen.LoopComposer} */ e, t, n) {
  const r = Xa(e),
    a = Li(e),
    i = ni({ ...e, segmentCount: e.timeGuideMarkers.length || e.beatsPerBar })
      .filter((c) => !c.muted)
      .map((c) => ({ unit: c.beat * a, kind: c.kind }));
  let s = t,
    l = 1 / 0;
  for (const c of i) {
    const d = c.kind === "bar" ? 14 / Math.max(1, n) : 10 / Math.max(1, n),
      p = Math.abs(t - c.unit);
    p <= d && p < l && ((s = c.unit), (l = p));
  }
  return Math.max(0, Math.min(r, s));
}
function gQe(/** @type {Xen.LoopComposer} */ e, t, n) {
  return U$(e, Ed(e, t, n));
}
function mD(/** @type {HTMLCanvasElement} */ e, /** @type {Xen.LoopComposer} */ t) {
  const n = Xa(t),
    r = Math.max(8, Math.min(n, Math.round(n / Math.max(1, t.zoom)))),
    a = Math.max(0, n - r),
    o = Math.round(fQe(t.scrollX) * a),
    i = KL,
    s = $L,
    l = (e.width - i) / Math.max(1, r),
    c = VL(t, e.height, s);
  return {
    canvas: e,
    totalSteps: n,
    visibleSteps: r,
    scrollStart: o,
    gutterW: i,
    headerH: s,
    cellW: l,
    lineLayout: c
  };
}
/**
 * What lies under the pointer; `t`, `n` are its place on the screen.
 * @param {HTMLCanvasElement} e
 * @param {number} t
 * @param {number} n
 * @param {Xen.LoopComposer} r
 * @param {{ lockTrackEditing?: boolean, materialFragmentPrepActive?: boolean }} [a]
 * @returns {import('../ts/melodic/composerGestures').GridPointer | null}
 */
function wx(e, t, n, r, a = {}) {
  const o = mD(e, r);
  if (!o) return null;
  const i = !!a.lockTrackEditing,
    s = !!a.materialFragmentPrepActive,
    l = o.canvas.getBoundingClientRect(),
    c = ((t - l.left) / Math.max(1, l.width)) * o.canvas.width,
    d = ((n - l.top) / Math.max(1, l.height)) * o.canvas.height,
    p = Math.max(0, Math.min(Ra(r) - 1, o.lineLayout.nearestLineIndex(d))),
    f = o.scrollStart + (c - o.gutterW) / Math.max(1, o.cellW),
    b = gQe(r, f, o.cellW),
    g = d < o.headerH,
    y = c >= o.gutterW && d >= o.headerH,
    x = c < o.gutterW && d >= o.headerH,
    A = WL(o.lineLayout, p),
    M = A.lineY,
    v = x && Math.abs(d - M) <= Math.max(12, A.noteH),
    w = Li(r),
    R = ni(r).filter((O) => O.kind === "guide" || (s && eh(r, O))),
    k = g
      ? (R.find((O) => {
          const T = O.beat * w,
            _ = o.gutterW + (T - o.scrollStart) * o.cellW;
          return Math.abs(c - _) <= 12 && d >= o.headerH - 14 && d <= o.headerH;
        }) ?? null)
      : null,
    I = y ? XL(r, p, b, r.selectedTrackId, r.selectedNoteId) : [],
    E = i ? I.filter((O) => O.trackId === r.selectedTrackId) : I,
    F = i ? E : I;
  let L = null,
    B = null;
  if (y) {
    const O = r.notes
      .filter((T) => r.activeTrackIds.includes(T.trackId))
      .filter((T) => !i || T.trackId === r.selectedTrackId)
      .filter((T) => {
        const _ = og(r, T, o.lineLayout, {
            gutterW: o.gutterW,
            cellW: o.cellW,
            scrollStart: o.scrollStart,
            visibleSteps: o.visibleSteps
          }),
          G =
            c >= _.x - 6 &&
            c <= _.x + _.w + 6 &&
            d >= _.y - _.hitPadY &&
            d <= _.y + _.noteH + _.hitPadY;
        return (G && !B && (B = _), G);
      });
    ((L = O.find((T) => T.id === r.selectedNoteId) ?? O[0] ?? F[0] ?? null),
      L &&
        !B &&
        (B = og(r, L, o.lineLayout, {
          gutterW: o.gutterW,
          cellW: o.cellW,
          scrollStart: o.scrollStart,
          visibleSteps: o.visibleSteps
        })));
  }
  return {
    x: c,
    y: d,
    channelIndex: p,
    rawUnit: f,
    gridUnit: b,
    inHeader: g,
    inGrid: y,
    inGutter: x,
    inLineGrab: v,
    lineY: M,
    headerGuide: k,
    note: L,
    noteRect: B,
    cellNotes: F,
    geometry: o
  };
}
function __mlExactHzText(hz) {
  return Number.isFinite(hz) && hz > 0 ? String(Number(hz.toPrecision(13))) : "";
}
