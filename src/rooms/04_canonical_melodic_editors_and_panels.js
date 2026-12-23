/**
 * Canonical Room — Overview Navigators, Drum Machine Panel & Inspector Editors
 *
 * Part of the js-018-xen-room-canonical IIFE. Owns:
 *   - Horizontal & vertical Melodic Loop overview navigators (p7e, h7e, f7e)
 *   - Drum Machine pattern & lane mixer panel (b7e)
 *   - Local Note Field Editor (H$), Sample/Track Inspector panels (I7e, E7e, T7e)
 *   - Material Import rack controller (W7e, K7e) and canvas hit-testing (wx)
 */
function p7e({ navigatorRef: e, hitRatios: t, viewport: n, onStartDrag: r, onReset: a }) {
  return u.jsxs("div", {
    ref: e,
    className: "relative h-12 rounded border border-neutral-800 bg-neutral-950/90 select-none",
    onMouseDown: (o) => {
      const i = o.target;
      (i.dataset.dragMode === "start" ||
        i.dataset.dragMode === "end" ||
        i.dataset.dragMode === "pan") &&
        (o.preventDefault(), r(i.dataset.dragMode, o.clientX));
    },
    onDoubleClick: a,
    title: "Drag inside = scroll · handles = zoom limits · double-click = full length",
    children: [
      u.jsx("div", {
        className: "absolute inset-0 overflow-hidden rounded",
        children: t.map((o, i) =>
          u.jsx(
            "span",
            {
              className: "absolute top-[7px] h-[26px] w-[2px] rounded bg-cyan-400/35",
              style: { left: `calc(${(o * 100).toFixed(4)}% - 1px)` }
            },
            `${o}-${i}`
          )
        )
      }),
      u.jsxs("div", {
        "data-drag-mode": "pan",
        className:
          "absolute top-1 bottom-1 rounded border border-cyan-500/70 bg-cyan-500/14 shadow-[0_0_0_1px_rgba(34,211,238,0.12)_inset] cursor-grab active:cursor-grabbing",
        style: {
          left: `${(n.startRatio * 100).toFixed(4)}%`,
          width: `${((n.endRatio - n.startRatio) * 100).toFixed(4)}%`
        },
        children: [
          u.jsx("div", {
            "data-drag-mode": "start",
            className: "absolute left-0 top-0 bottom-0 w-3 cursor-ew-resize bg-cyan-400/28"
          }),
          u.jsx("div", {
            "data-drag-mode": "end",
            className: "absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize bg-cyan-400/28"
          }),
          u.jsx("div", {
            className:
              "pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] text-cyan-100/80",
            children: "visible range"
          })
        ]
      })
    ]
  });
}
function h7e({ overviewRef: e, loopComposer: t, onJump: n, onStartDrag: r, onPlayAtStep: onPlay }) {
  const a = Math.max(1, Xa(t)),
    o = Math.max(1, Ra(t) - 1 || 1),
    i = Li(t),
    s = tD(t),
    clickRef = P.useRef(null),
    lastRightRef = P.useRef(0),
    canvasRef = P.useRef(null),
    [canvasTick, setCanvasTick] = P.useState(0),
    playAtClientX = (clientX) => {
      const el = e?.current;
      if (!el || typeof onPlay !== "function") return;
      const rect = el.getBoundingClientRect(),
        ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      onPlay(ratio * a);
    };
  P.useEffect(() => {
    const cv = canvasRef.current;
    if (!(cv instanceof Element) || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => setCanvasTick((v) => v + 1));
    ro.observe(cv);
    return () => ro.disconnect();
  }, []);
  P.useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect(),
      w = Math.max(1, Math.floor(rect.width)),
      h = Math.max(1, Math.floor(rect.height)),
      dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);
    const notes = Array.isArray(t.notes) ? t.notes : [];
    const trackColors = new Map();
    for (const tr of t.tracks || []) trackColors.set(tr.id, tr.color || "#67e8f9");
    const usableH = Math.max(12, h - 16);
    let selectedDraw = null;
    for (let idx = 0; idx < notes.length; idx += 1) {
      const l = notes[idx];
      const pitchRatio = Math.max(0, Math.min(1, wa(t, l) / o));
      const x = Math.max(0, Math.min(w - 1, (cn(t, l) / a) * w));
      const nw = Math.max(2, Math.min(w - x, (yr(t, l) / a) * w));
      const y = Math.round(8 + pitchRatio * usableH);
      const color = trackColors.get(l.trackId) ?? Bo(t, l.trackId)?.color ?? "#67e8f9";
      if (l.id === t.selectedNoteId) {
        selectedDraw = { x, y, nw, color };
        continue;
      }
      ctx.fillStyle = `${color}cc`;
      ctx.fillRect(x, y, nw, 4);
    }
    if (selectedDraw) {
      ctx.fillStyle = selectedDraw.color;
      ctx.fillRect(selectedDraw.x, selectedDraw.y, selectedDraw.nw, 4);
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1;
      ctx.strokeRect(
        selectedDraw.x + 0.5,
        selectedDraw.y + 0.5,
        Math.max(1, selectedDraw.nw - 1),
        3
      );
    }
    ctx.restore();
  }, [t, a, o, canvasTick]);
  return u.jsxs("div", {
    ref: e,
    className:
      "relative mt-3 h-16 touch-none overflow-hidden rounded-lg border border-neutral-800 bg-[#070b17]",
    onPointerDown: (l) => {
      if (l.button === 2) {
        l.preventDefault();
        lastRightRef.current = performance.now();
        playAtClientX(l.clientX);
        return;
      }
      if (l.button !== 0) return;
      const mode = l.target.closest?.("[data-ml-nav-mode]")?.getAttribute("data-ml-nav-mode");
      clickRef.current = { x: l.clientX, y: l.clientY, mode: mode || null, moved: !1 };
      try {
        l.currentTarget.setPointerCapture(l.pointerId);
      } catch {}
      if (mode) r(l, mode);
      else n(l);
    },
    onPointerMove: (l) => {
      const c = clickRef.current;
      if (c && !c.moved && Math.hypot(l.clientX - c.x, l.clientY - c.y) >= 4) c.moved = !0;
    },
    onPointerUp: (l) => {
      const c = clickRef.current;
      clickRef.current = null;
      document.dispatchEvent(new Event("xensonar:melodic-navigator-end"));
      if (l.button === 0 && c && !c.moved && c.mode !== "resize-start" && c.mode !== "resize-end")
        playAtClientX(l.clientX);
    },
    onPointerCancel: () => {
      clickRef.current = null;
      document.dispatchEvent(new Event("xensonar:melodic-navigator-end"));
    },
    onLostPointerCapture: () => {
      clickRef.current = null;
      document.dispatchEvent(new Event("xensonar:melodic-navigator-end"));
    },
    onContextMenu: (l) => {
      l.preventDefault();
      if (performance.now() - lastRightRef.current < 350) return;
      playAtClientX(l.clientX);
    },
    children: [
      u.jsx("div", {
        className:
          "absolute inset-0 bg-[linear-gradient(180deg,rgba(8,13,24,0.96),rgba(3,6,15,0.96))]"
      }),
      ni(t).map((l) => {
        const c = `${((l.beat * i) / a) * 100}%`,
          d = l.kind === "bar",
          p = l.kind === "guide" && l.muted;
        return u.jsx(
          "div",
          {
            className: "absolute top-0 bottom-0",
            style: {
              left: c,
              width: d ? "2px" : "1px",
              opacity: p ? 0.22 : d ? 0.9 : 0.55,
              background: d ? "rgba(34,211,238,0.75)" : "rgba(250,204,21,0.45)"
            }
          },
          `overview-${l.id}`
        );
      }),
      u.jsx("canvas", {
        ref: canvasRef,
        "data-ml-overview-notes": "true",
        className: "pointer-events-none absolute inset-0 block h-full w-full"
      }),
      u.jsxs("div", {
        className:
          "absolute top-1 bottom-1 rounded-md border border-cyan-300/80 bg-cyan-400/10 shadow-[0_0_0_1px_rgba(34,211,238,0.15)]",
        style: { left: `${s.startRatio * 100}%`, width: `${s.widthRatio * 100}%` },
        "data-ml-nav-mode": "move",
        children: [
          u.jsx("button", {
            type: "button",
            "aria-label": "Adjust Viewport Left",
            className:
              "absolute left-0 top-0 bottom-0 w-3 cursor-ew-resize rounded-l-md border-r border-cyan-200/60 bg-cyan-200/25",
            "data-ml-nav-mode": "resize-start"
          }),
          u.jsx("button", {
            type: "button",
            "aria-label": "Adjust Viewport Right",
            className:
              "absolute right-0 top-0 bottom-0 w-3 cursor-ew-resize rounded-r-md border-l border-cyan-200/60 bg-cyan-200/25",
            "data-ml-nav-mode": "resize-end"
          }),
          u.jsx("div", {
            className: "absolute inset-x-4 top-1/2 h-[2px] -translate-y-1/2 rounded bg-cyan-100/60"
          })
        ]
      })
    ]
  });
}
function f7e({
  overviewRef: e,
  loopComposer: t,
  activeLoopPitchIndex: n,
  onJump: r,
  onStartDrag: a,
  onReset: o
}) {
  const i = Math.max(1, Ra(t) - 1 || 1),
    s = rD(t);
  return u.jsxs("div", {
    ref: e,
    className:
      "relative h-[700px] overflow-hidden rounded-md border border-neutral-800 bg-[#070b17]",
    onMouseDown: r,
    title:
      "Grab inside = scroll vertically · Grab top/bottom = enlarge or shrink the vertical view · Double-click = full range",
    onDoubleClick: o,
    children: [
      u.jsx("div", {
        className:
          "absolute inset-0 bg-[linear-gradient(180deg,rgba(8,13,24,0.96),rgba(3,6,15,0.96))]"
      }),
      t.pitchLines.map((l, c) => {
        const d = `${(c / i) * 100}%`,
          p = c === n;
        return u.jsx(
          "div",
          {
            className: "absolute left-[6px] right-[6px] h-[1px]",
            style: {
              top: d,
              background: p
                ? "rgba(125,211,252,0.95)"
                : l.muted
                  ? "rgba(113,113,122,0.35)"
                  : "rgba(255,255,255,0.24)"
            }
          },
          `vertical-line-${l.id}`
        );
      }),
      u.jsxs("div", {
        className:
          "absolute left-1 right-1 rounded-md border border-cyan-300/80 bg-cyan-400/10 shadow-[0_0_0_1px_rgba(34,211,238,0.15)]",
        style: { top: `${s.startRatio * 100}%`, height: `${Math.max(8, s.heightRatio * 100)}%` },
        onMouseDown: (l) => a(l, "move"),
        children: [
          u.jsx("button", {
            type: "button",
            "aria-label": "Adjust Viewport Up (High Registers)",
            className:
              "absolute left-0 right-0 top-0 h-3 cursor-ns-resize rounded-t-md border-b border-cyan-200/60 bg-cyan-200/25",
            onMouseDown: (l) => a(l, "resize-start")
          }),
          u.jsx("button", {
            type: "button",
            "aria-label": "Adjust Viewport Down (Low Registers)",
            className:
              "absolute left-0 right-0 bottom-0 h-3 cursor-ns-resize rounded-b-md border-t border-cyan-200/60 bg-cyan-200/25",
            onMouseDown: (l) => a(l, "resize-end")
          }),
          u.jsx("div", {
            className: "absolute inset-y-4 left-1/2 w-[2px] -translate-x-1/2 rounded bg-cyan-100/60"
          })
        ]
      })
    ]
  });
}
function b7e({
  drumPatternOptions: e,
  drumKitOptions: t,
  drumPatternValue: n,
  drumKitValue: r,
  barsValue: a,
  segmentsPerBarValue: o,
  gridModeLabel: i,
  hitCount: s,
  stepCount: l,
  viewport: c,
  visiblePercent: d,
  drumCanvasWidth: p,
  drumViewportWrapperRef: f,
  drumCanvasRef: b,
  drumNavigatorRef: g,
  drumNavigatorHitRatios: y,
  selectedLaneId: x,
  laneKitOverrides: A,
  laneSettings: M,
  onDrumPatternChange: v,
  onSelectLane: w,
  onDrumKitChange: R,
  onLaneKitChange: k,
  onLaneLevelChange: I,
  onLaneDecayChange: E,
  onLanePanChange: F,
  onLaneChokeGroupChange: L,
  onBarsChange: B,
  onSegmentsPerBarChange: O,
  onResetToPreset: T,
  onRandomize: _,
  onClear: G,
  onPreview: j,
  onStopPreview: N,
  onSendToXensonar: W,
  onCanvasMouseDown: V,
  onStartNavigatorDrag: U,
  onResetViewport: H
}) {
  const q = M?.[x] ?? { level: 1, decay: 1, pan: 0, chokeGroup: "none" },
    K = A?.[x] ?? "";
  const [selectedHit, setSelectedHit] = P.useState(null);
  return u.jsx("div", {
    className: "space-y-4",
    children: u.jsxs("div", {
      className: "space-y-3 rounded border border-neutral-800 bg-black/40 p-3",
      children: [
        u.jsxs("div", {
          className: "n20-drum-header-grid grid gap-3",
          children: [
            u.jsxs("button", {
              type: "button",
              className: "n20-forge-nav-tile n20-forge-to-melodic",
              title: "To Melodic Loop",
              "aria-label": "Switch to Melodic Loop",
              onClick: () => window.dispatchEvent(new CustomEvent("xensonar:nodal-open-melodic")),
              children: [
                u.jsx("span", {
                  className: "n20-forge-nav-arrow",
                  "aria-hidden": "true",
                  children: "↪"
                }),
                u.jsx("span", {
                  className: "n20-forge-nav-icon",
                  "aria-hidden": "true",
                  children: globalThis.__xenSymMelodic?.(34, "drum") ?? "🎶"
                })
              ]
            }),
            u.jsxs("div", {
              className: "n20-drum-pattern-and-reset",
              children: [
                u.jsxs("label", {
                  className: "space-y-1 text-xs text-neutral-400",
                  children: [
                    u.jsx("span", {
                      className: "uppercase tracking-[0.18em] text-neutral-500",
                      children: "Drum Pattern"
                    }),
                    u.jsx("select", {
                      value: n,
                      onChange: (Y) => v(Y.target.value),
                      className:
                        "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                      children: e.map((Y) =>
                        u.jsx("option", { value: Y.value, children: Y.label }, Y.value)
                      )
                    })
                  ]
                }),
                u.jsx("button", {
                  type: "button",
                  onClick: T,
                  className:
                    "n20-drum-reset rounded border border-neutral-700 px-3 py-1 text-neutral-200 hover:bg-neutral-900",
                  children: "Back to Preset"
                })
              ]
            }),
            u.jsxs("label", {
              className: "space-y-1 text-xs text-neutral-400",
              children: [
                u.jsx("span", {
                  className: "uppercase tracking-[0.18em] text-neutral-500",
                  children: "Drum Base Kit"
                }),
                u.jsx("select", {
                  value: r,
                  onChange: (Y) => R(Y.target.value),
                  className:
                    "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                  children: t.map((Y) =>
                    u.jsx("option", { value: Y.value, children: Y.label }, Y.value)
                  )
                })
              ]
            }),
            u.jsxs("label", {
              className: "space-y-1 text-xs text-neutral-400",
              children: [
                u.jsx("span", {
                  className: "uppercase tracking-[0.18em] text-neutral-500",
                  children: "Bars"
                }),
                u.jsx("input", {
                  type: "number",
                  min: 1,
                  max: __xenMaxPatternBars,
                  value: a,
                  onChange: (Y) => B(Number(Y.target.value)),
                  className:
                    "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100"
                })
              ]
            }),
            u.jsxs("label", {
              className: "space-y-1 text-xs text-neutral-400",
              children: [
                u.jsx("span", {
                  className: "uppercase tracking-[0.18em] text-neutral-500",
                  children: "Segments/Bar"
                }),
                u.jsx("input", {
                  type: "number",
                  min: 1,
                  max: 32,
                  value: o,
                  onChange: (Y) => O(Number(Y.target.value)),
                  className:
                    "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100"
                })
              ]
            }),
            u.jsxs("div", {
              className:
                "rounded border border-neutral-800 bg-neutral-950/60 px-3 py-2 text-xs text-neutral-300",
              children: [
                u.jsx("div", { children: i }),
                u.jsxs("div", {
                  className: "text-[11px] text-neutral-500",
                  children: [s, " Hits · ", l, " Slots"]
                })
              ]
            })
          ]
        }),
        u.jsxs("div", {
          className: "flex flex-wrap gap-2 text-xs",
          children: [
            u.jsx("button", {
              type: "button",
              onClick: _,
              className:
                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
              children: "Random"
            }),
            u.jsx("button", {
              type: "button",
              onClick: G,
              className:
                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
              children: "Clear"
            }),
            u.jsx("button", {
              type: "button",
              onClick: () => __mlSharedDrumMachine.undo(),
              disabled: !__mlSharedDrumMachine.canUndo(),
              className:
                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
              children: "↶ Undo"
            }),
            u.jsx("button", {
              type: "button",
              onClick: () => __mlSharedDrumMachine.redo(),
              disabled: !__mlSharedDrumMachine.canRedo(),
              className:
                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900 disabled:opacity-40",
              children: "↷ Redo"
            }),
            u.jsx("button", {
              type: "button",
              onClick: j,
              className:
                "rounded border border-violet-700/70 px-3 py-2 text-violet-100 hover:bg-violet-950/30",
              children: "Preview (Loop)"
            }),
            u.jsx("button", {
              type: "button",
              onClick: N,
              className:
                "rounded border border-neutral-700 px-3 py-2 text-neutral-200 hover:bg-neutral-900",
              children: "Stop"
            }),
            u.jsx("button", {
              type: "button",
              onClick: W,
              className:
                "rounded border border-cyan-700/70 px-3 py-2 text-cyan-100 hover:bg-cyan-950/30",
              children: "Save As…"
            }),
            u.jsx("div", {
              className: "ml-auto self-center text-[11px] text-neutral-500",
              children:
                "Choose a track on the left; set sound body, level, decay, pan and choke per track on the right."
            })
          ]
        }),
        u.jsxs("div", {
          className: "grid gap-4 xl:grid-cols-[minmax(0,1.8fr)_22rem]",
          children: [
            u.jsxs("div", {
              className: "space-y-3",
              children: [
                u.jsxs("div", {
                  className: "rounded border border-neutral-800 bg-neutral-950/50 p-2",
                  children: [
                    u.jsx("div", {
                      className: "mb-2 text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                      children: "Tracks / Open Inspector"
                    }),
                    u.jsx("div", {
                      className: "grid gap-2 sm:grid-cols-3 xl:grid-cols-2",
                      children: [...g7e, ...__f52SampleLanes].map((Y) => {
                        const J = Y === x,
                          Z = RM[Y] || __f52DrumLaneColors[Y] || "#64748b",
                          te = __f52SampleLanes.includes(Y)
                            ? __mlSharedDrumMachine.liveEdit?.grid?.sampleSlots?.[Y]?.name ||
                              __mlSharedDrumMachine.snapshot?.exported?.sampleSlots?.[Y]?.name ||
                              "Raw Audio"
                            : (t.find((X) => X.value === A[Y])?.label ?? "use base kit");
                        return u.jsxs(
                          "button",
                          {
                            type: "button",
                            onClick: () => w(Y),
                            onContextMenu: (event) => __LanePan.open(event, Y),
                            className: `rounded border px-3 py-2 text-left transition ${J ? "border-neutral-200 bg-neutral-800 text-white shadow-[0_0_0_1px_rgba(255,255,255,0.06)]" : "border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-850"}`,
                            children: [
                              u.jsxs("div", {
                                className: "flex items-center gap-2 text-sm font-medium",
                                children: [
                                  u.jsx("span", {
                                    className: "inline-block h-2.5 w-2.5 rounded-full",
                                    style: { backgroundColor: Z }
                                  }),
                                  u.jsx("span", { children: __f52DrumLaneNames[Y] || wM[Y] || Y })
                                ]
                              }),
                              u.jsx("div", {
                                className: "mt-1 text-[11px] text-neutral-500",
                                children: te
                              })
                            ]
                          },
                          Y
                        );
                      })
                    })
                  ]
                }),
                u.jsxs("div", {
                  ref: f,
                  className: "space-y-3 rounded border border-neutral-800 bg-black p-2",
                  children: [
                    u.jsx("canvas", {
                      ref: b,
                      width: p,
                      height: 282,
                      onMouseDown: (Y) => {
                        if (b?.current) {
                          const current = __f52EnsureDrumGrid(
                            __mlSharedDrumMachine.liveEdit?.grid ||
                              __mlGridFromSelection(__mlSharedDrumMachine.snapshot)
                          );
                          const hit = k$(b.current, Y, current, c);
                          if (hit?.kind === "step")
                            setSelectedHit({ lane: hit.laneId, index: hit.step });
                        }
                        V(Y);
                      },
                      onContextMenu: (Y) => {
                        const current = __f52EnsureDrumGrid(
                          __mlSharedDrumMachine.liveEdit?.grid ||
                            __mlGridFromSelection(__mlSharedDrumMachine.snapshot)
                        );
                        const hit = k$(b.current, Y, current, c);
                        if (hit?.laneId) __LanePan.open(Y, hit.laneId);
                        else Y.preventDefault();
                      },
                      className: "block w-full bg-black",
                      style: { height: "282px" }
                    }),
                    u.jsxs("div", {
                      className: "space-y-1",
                      children: [
                        u.jsxs("div", {
                          className:
                            "flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                          children: [
                            u.jsx("span", { children: "Viewport / Zoom" }),
                            u.jsxs("span", { children: [d, "% visible"] })
                          ]
                        }),
                        u.jsx(p7e, {
                          navigatorRef: g,
                          hitRatios: y,
                          viewport: c,
                          onStartDrag: U,
                          onReset: H
                        }),
                        u.jsxs("div", {
                          className:
                            "flex items-center justify-between text-[11px] text-neutral-500",
                          children: [
                            u.jsx("span", {
                              children:
                                "Mouse wheel / two-finger zoom is active here. Shift+wheel scrolls horizontally."
                            }),
                            u.jsx("button", {
                              type: "button",
                              onClick: H,
                              className:
                                "rounded border border-neutral-700 px-2 py-1 text-neutral-300 hover:bg-neutral-900",
                              children: "Show All"
                            })
                          ]
                        })
                      ]
                    })
                  ]
                }),
                u.jsx(__f52FullDrumHitInspector, { selectedHit })
              ]
            }),
            __f52SampleLanes.includes(x)
              ? u.jsx(__f52FullDrumSampleInspector, { lane: x })
              : u.jsxs("div", {
                  className: "space-y-3 rounded border border-neutral-800 bg-neutral-950/70 p-3",
                  children: [
                    u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.18em] text-neutral-500",
                          children: "Lane Inspector"
                        }),
                        u.jsxs("div", {
                          className: "mt-1 flex items-center gap-2 text-sm text-neutral-100",
                          children: [
                            u.jsx("span", {
                              className: "inline-block h-2.5 w-2.5 rounded-full",
                              style: { backgroundColor: RM[x] }
                            }),
                            u.jsx("span", { children: wM[x] })
                          ]
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "space-y-1 text-xs text-neutral-400",
                      children: [
                        u.jsx("span", {
                          className: "uppercase tracking-[0.18em] text-neutral-500",
                          children: "Sound Source"
                        }),
                        u.jsxs("select", {
                          value: K,
                          onChange: (Y) => k(x, Y.target.value),
                          className:
                            "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                          children: [
                            u.jsx("option", { value: "", children: "use base kit" }),
                            t.map((Y) =>
                              u.jsx(
                                "option",
                                { value: Y.value, children: Y.label },
                                `${x}-${Y.value}`
                              )
                            )
                          ]
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "space-y-1 text-xs text-neutral-400",
                      children: [
                        u.jsxs("span", {
                          className:
                            "flex items-center justify-between uppercase tracking-[0.18em] text-neutral-500",
                          children: [
                            u.jsx("span", { children: "Level" }),
                            u.jsx("span", { children: q.level.toFixed(2) })
                          ]
                        }),
                        u.jsx("input", {
                          type: "range",
                          min: 0,
                          max: 2,
                          step: 0.01,
                          value: q.level,
                          onChange: (Y) => I(x, Number(Y.target.value)),
                          className: "w-full"
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "space-y-1 text-xs text-neutral-400",
                      children: [
                        u.jsxs("span", {
                          className:
                            "flex items-center justify-between uppercase tracking-[0.18em] text-neutral-500",
                          children: [
                            u.jsx("span", { children: "Decay" }),
                            u.jsxs("span", { children: [q.decay.toFixed(2), "×"] })
                          ]
                        }),
                        u.jsx("input", {
                          type: "range",
                          min: 0.25,
                          max: 2,
                          step: 0.01,
                          value: q.decay,
                          onChange: (Y) => E(x, Number(Y.target.value)),
                          className: "w-full"
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "space-y-1 text-xs text-neutral-400",
                      children: [
                        u.jsxs("span", {
                          className:
                            "flex items-center justify-between uppercase tracking-[0.18em] text-neutral-500",
                          children: [
                            u.jsx("span", { children: "Pan" }),
                            u.jsx("span", { children: q.pan.toFixed(2) })
                          ]
                        }),
                        u.jsx("input", {
                          type: "range",
                          min: -1,
                          max: 1,
                          step: 0.01,
                          value: q.pan,
                          onChange: (Y) => F(x, Number(Y.target.value)),
                          className: "w-full"
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "space-y-1 text-xs text-neutral-400",
                      children: [
                        u.jsx("span", {
                          className: "uppercase tracking-[0.18em] text-neutral-500",
                          children: "Choke"
                        }),
                        u.jsxs("select", {
                          value: q.chokeGroup,
                          onChange: (Y) => L(x, Y.target.value),
                          className:
                            "w-full border border-neutral-700 bg-neutral-900 px-2 py-2 text-neutral-100",
                          children: [
                            u.jsx("option", { value: "none", children: "no choke" }),
                            u.jsx("option", { value: "hat", children: "Hi-Hat Group" })
                          ]
                        })
                      ]
                    }),
                    u.jsx("div", {
                      className:
                        "rounded border border-neutral-800 bg-black/40 px-3 py-2 text-[11px] leading-relaxed text-neutral-500",
                      children:
                        "These values apply in the Forge preview and are saved with the export. The global kit remains the base sound body; each track can override it."
                    })
                  ]
                })
          ]
        })
      ]
    })
  });
}
function H$({
  selectedNote: e,
  onMutateLoopComposer: t,
  title: n = "Lokaler Editor",
  description:
    r = "Pitch and volume have separate curves in this block. In the editor you switch only the view, not the stored line itself.",
  statusDescription:
    a = "Pitch and volume each start on their own zero line. Paint and Morph / Warp always affect only the currently visible curve of this block."
}) {
  const o = P.useCallback(
    (i, s) => {
      t((l) => {
        const c = l.notes.find((d) => d.id === e.id);
        c && (c.localField = Zr(i));
      }, s);
    },
    [t, e.id]
  );
  return u.jsx(G$, {
    historyKey: e.id,
    fieldInput: e.localField,
    title: n,
    description: r,
    statusDescription: a,
    onCommit: o
  });
}
function zp(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function Dy(e, t = 0.05) {
  const n = zp(t),
    r = zp(e.startRatio),
    a = zp(e.endRatio);
  if (a - r >= n) return { startRatio: r, endRatio: a };
  const o = zp((r + a) * 0.5),
    i = n * 0.5;
  return o - i < 0
    ? { startRatio: 0, endRatio: Math.min(1, n) }
    : o + i > 1
      ? { startRatio: Math.max(0, 1 - n), endRatio: 1 }
      : { startRatio: o - i, endRatio: o + i };
}
function mP(e, t) {
  if (!e) return 0;
  const n = e.getBoundingClientRect();
  return zp((t - n.left) / Math.max(1, n.width));
}
function x7e(e, t, n, r = 0.05) {
  const a = Dy(e, r),
    o = zp(n);
  return Dy(
    t === "start"
      ? { startRatio: Math.min(o, a.endRatio - r), endRatio: a.endRatio }
      : { startRatio: a.startRatio, endRatio: Math.max(o, a.startRatio + r) },
    r
  );
}
function wz(e) {
  return `${Math.round(zp(e) * 100)}%`;
}
function M7e({
  value: e,
  onChange: t,
  onHandleDragStart: n,
  onMiddlePointerDown: r,
  minSpanRatio: a = 0.05,
  statusLabel: o = "Wirkbereich",
  className: i = "",
  children: s
}) {
  const l = P.useRef(null),
    c = Dy(e, a),
    d = Math.max(0, c.endRatio - c.startRatio) * 100,
    p = P.useCallback((g) => `${o}: ${g === "start" ? "Anfang" : "End"} verschoben.`, [o]),
    f = P.useCallback(
      (g) => {
        if (
          !r ||
          g.button !== 0 ||
          (g.target instanceof HTMLElement ? g.target : null)?.closest(
            "[data-xensonar-edge-drag-mask-handle]"
          )
        )
          return;
        const x = l.current;
        x && (g.preventDefault(), r(mP(x, g.clientX), g));
      },
      [r]
    ),
    b = P.useCallback(
      (g) => (y) => {
        if (y.button !== 0) return;
        const x = l.current;
        if (!x) return;
        (y.preventDefault(), y.stopPropagation());
        const A = mP(x, y.clientX);
        n?.(g, A, y);
        const M = (R) => {
          const k = x7e(c, g, mP(x, R), a);
          t(g === "start" ? { startRatio: k.startRatio } : { endRatio: k.endRatio }, p(g));
        };
        M(y.clientX);
        const v = (R) => M(R.clientX),
          w = () => {
            (window.removeEventListener("pointermove", v),
              window.removeEventListener("pointerup", w),
              window.removeEventListener("pointercancel", w));
          };
        (window.addEventListener("pointermove", v),
          window.addEventListener("pointerup", w, { once: !0 }),
          window.addEventListener("pointercancel", w, { once: !0 }));
      },
      [a, t, n, c, p]
    );
  return u.jsxs("div", {
    ref: l,
    onPointerDown: f,
    className: `relative cursor-pointer select-none ${i}`,
    "data-xensonar-edge-drag-mask-surface": "horizontal",
    "data-xensonar-edge-drag-mask-middle-scrub": r ? "enabled" : void 0,
    children: [
      s,
      u.jsx("div", {
        className:
          "pointer-events-none absolute inset-y-0 rounded border border-fuchsia-200/70 bg-fuchsia-500/12 shadow-[inset_0_0_18px_rgba(217,70,239,0.14)]",
        style: { left: `${c.startRatio * 100}%`, width: `${d}%` },
        "data-xensonar-edge-drag-mask-range": `${wz(c.startRatio)}-${wz(c.endRatio)}`
      }),
      u.jsx("button", {
        type: "button",
        "aria-label": `${o} Start`,
        title: "Drag Start",
        onPointerDown: b("start"),
        className:
          "absolute top-0 h-full w-7 -translate-x-1/2 cursor-ew-resize rounded border-l-2 border-r border-fuchsia-100/80 bg-fuchsia-200/12 hover:bg-fuchsia-200/24 focus:outline-none focus:ring-1 focus:ring-fuchsia-200/80",
        style: { left: `${c.startRatio * 100}%` },
        "data-xensonar-edge-drag-mask-handle": "start"
      }),
      u.jsx("button", {
        type: "button",
        "aria-label": `${o} End`,
        title: "Drag End",
        onPointerDown: b("end"),
        className:
          "absolute top-0 h-full w-7 -translate-x-1/2 cursor-ew-resize rounded border-l border-r-2 border-fuchsia-100/80 bg-fuchsia-200/12 hover:bg-fuchsia-200/24 focus:outline-none focus:ring-1 focus:ring-fuchsia-200/80",
        style: { left: `${c.endRatio * 100}%` },
        "data-xensonar-edge-drag-mask-handle": "end"
      })
    ]
  });
}
function w7e(e, t) {
  if (e.length === 0 || t <= 0) return new Float32Array(t);
  const n = new Float32Array(t);
  for (let r = 0; r < t; r += 1) {
    const a = Math.floor((r / t) * e.length),
      o = Math.max(a + 1, Math.floor(((r + 1) / t) * e.length));
    let i = 0;
    for (let s = a; s < o; s += 1) {
      const l = Math.abs(e[s] ?? 0);
      l > i && (i = l);
    }
    n[r] = i;
  }
  return n;
}
function R7e(e, t) {
  return Number.isFinite(e) ? Math.max(0, Math.min(t, e)) : 0;
}
async function C7e(e, t, n) {
  const r = await gw(e);
  if (!r) return null;
  let i = null;
  if (globalThis.__XenAudioDecode?.decode) {
    i = await globalThis.__XenAudioDecode.decode(r, { name: r.name || "", type: r.type || "" });
  } else {
    const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    if (Off) {
      i = await new Off(1, 1, 48e3).decodeAudioData(await r.arrayBuffer());
    } else {
      const a = window.AudioContext || window.webkitAudioContext;
      if (!a) return null;
      const o = new a();
      try {
        i = await o.decodeAudioData(await r.arrayBuffer());
      } finally {
        o.close().catch(() => {});
      }
    }
  }
  if (!i) return null;
  const s = i.duration || n || 0,
    l = R7e(t.sampleOffsetSec ?? 0, s),
    c = t.samplePlaybackDurationSec ?? Math.max(0.05, s - l),
    d = Math.max(0.01, Math.min(c, Math.max(0.01, s - l))),
    p = Math.max(0, Math.min(i.length - 1, Math.floor(l * i.sampleRate))),
    f = Math.max(p + 1, Math.min(i.length, Math.ceil((l + d) * i.sampleRate))),
    b = new Float32Array(f - p),
    g = Math.max(1, i.numberOfChannels);
  for (let y = 0; y < g; y += 1) {
    const x = i.getChannelData(y);
    for (let A = p; A < f; A += 1) b[A - p] += (x[A] ?? 0) / g;
  }
  return {
    peaks: w7e(b, 980),
    durationSec: d,
    segmentStartSec: l,
    segmentDurationSec: d,
    sourceDurationSec: s
  };
}
function k7e(e, t, n, r) {
  const a = e.getContext("2d");
  if (!a) return;
  const { width: o, height: i } = e;
  (a.clearRect(0, 0, o, i), (a.fillStyle = "#020617"), a.fillRect(0, 0, o, i));
  const s = a.createLinearGradient(0, 0, o, 0);
  (s.addColorStop(0, "rgba(34,211,238,0.24)"),
    s.addColorStop(1, "rgba(248,250,252,0.18)"),
    (a.fillStyle = s),
    a.fillRect(0, 0, o, i));
  const l = i * 0.5;
  if (
    ((a.strokeStyle = "rgba(226,232,240,0.78)"),
    (a.lineWidth = 1),
    a.beginPath(),
    a.moveTo(0, l + 0.5),
    a.lineTo(o, l + 0.5),
    a.stroke(),
    t?.peaks?.length)
  ) {
    ((a.strokeStyle = "rgba(186,230,253,0.95)"), (a.lineWidth = 1), a.beginPath());
    for (let f = 0; f < o; f += 1) {
      const b = Math.min(t.peaks.length - 1, Math.floor((f / Math.max(1, o - 1)) * t.peaks.length)),
        g = t.peaks[b] ?? 0,
        y = l - g * (i * 0.38),
        x = l + g * (i * 0.38);
      (a.moveTo(f + 0.5, y), a.lineTo(f + 0.5, x));
    }
    a.stroke();
  }
  for (let f = 0; f <= 8; f += 1) {
    const b = (f / 8) * o;
    ((a.strokeStyle = f === 0 ? "rgba(250,204,21,0.8)" : "rgba(168,85,247,0.34)"),
      (a.lineWidth = f === 0 ? 2 : 1),
      a.beginPath(),
      a.moveTo(b + 0.5, 0),
      a.lineTo(b + 0.5, i),
      a.stroke());
  }
  const c = Math.round(Math.max(0, Math.min(1, n)) * o),
    d = Math.round(Math.max(n, Math.min(1, r)) * o),
    p = Math.max(8, d - c);
  ((a.fillStyle = "rgba(168,85,247,0.18)"),
    a.fillRect(c, 0, p, i),
    (a.strokeStyle = "rgba(216,180,254,0.95)"),
    (a.lineWidth = 2),
    a.strokeRect(c + 0.5, 1.5, Math.max(1, p - 1), i - 3),
    (a.fillStyle = "rgba(233,213,255,0.9)"),
    (a.font = "11px sans-serif"),
    a.fillText("Wirkbereich", Math.min(o - 80, c + 8), 14));
}
function P7e(e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function I7e({
  transportProps: __mlTransportProps,
  composer: __mlComposer,
  sample: e,
  selectedNote: t,
  onOpenSampleDetails: n,
  onPreviewSelectedNote: r,
  onStopPreview: a,
  onFreezeSelectedNoteToSample: o,
  onMutateLoopComposer: i,
  onScrollToWorkspace: s
}) {
  const l = P.useRef(null),
    [c, d] = P.useState(null),
    p = P.useMemo(() => Zr(t.localField), [t.localField]),
    [f, b] = P.useState(p.range),
    g = P.useRef(p.range),
    y = P.useRef(0),
    x = P.useRef(null);
  (P.useEffect(
    () => () => {
      (x.current != null && typeof cancelAnimationFrame < "u" && cancelAnimationFrame(x.current),
        (x.current = null));
    },
    []
  ),
    P.useEffect(() => {
      y.current = 0;
    }, [t.id]),
    P.useEffect(() => {
      const L = p.range;
      ((g.current = L), b(L));
    }, [t.id, p.range.startRatio, p.range.endRatio]));
  const A = f.startRatio,
    M = f.endRatio;
  (P.useEffect(() => {
    let L = !1;
    return (
      d(null),
      C7e(e.id, t, e.durationSec)
        .then((B) => {
          L || d(B);
        })
        .catch((B) => {
          L ||
            (hr("samples", "selected-sample-waveform-preview", B, { sampleId: e.id, noteId: t.id }),
            d(null));
        }),
      () => {
        L = !0;
      }
    );
  }, [e.id, e.durationSec, t.id, t.sampleOffsetSec, t.samplePlaybackDurationSec]),
    P.useEffect(() => {
      l.current && k7e(l.current, c, A, M);
    }, [c, A, M]));
  const v = c?.durationSec ?? e.durationSec,
    w = P.useCallback(
      (L, B = g.current) => {
        const O = Zr({ ...p, range: B }),
          T = { ...t, localField: O };
        if (typeof L == "number") {
          const _ = c?.segmentStartSec ?? Math.max(0, t.sampleOffsetSec ?? 0),
            G = Math.max(
              0.01,
              c?.segmentDurationSec ?? t.samplePlaybackDurationSec ?? e.durationSec
            ),
            j = P7e(L),
            N = _ + G * j,
            W = _ + G;
          ((T.sampleOffsetSec = Math.max(0, N)),
            (T.samplePlaybackDurationSec = Math.max(0.01, W - N)));
        }
        return T;
      },
      [p, c?.segmentDurationSec, c?.segmentStartSec, e.durationSec, t]
    ),
    R = P.useCallback(() => {
      y.current = Date.now() + Math.max(2600, Math.min(12e3, v * 1e3 + 1400));
    }, [v]),
    k = P.useCallback(
      (L = "Mask preview is set to the current tip state ...") => {
        (x.current != null && typeof cancelAnimationFrame < "u" && cancelAnimationFrame(x.current),
          (x.current = null),
          a(L));
      },
      [a]
    ),
    I = P.useCallback(
      (L, B = g.current) => {
        (k(
          typeof L == "number"
            ? "Mask preview jumps to the clicked position …"
            : "Mask preview restarted ..."
        ),
          R(),
          r({ noteOverride: w(L, B) }));
      },
      [w, k, R, r]
    ),
    E = P.useCallback(
      (L) => {
        if (Date.now() > y.current) return;
        x.current != null && typeof cancelAnimationFrame < "u" && cancelAnimationFrame(x.current);
        const B = () => {
          ((x.current = null),
            !(Date.now() > y.current) &&
              (k("Mask preview discards the previous play snapshot ..."),
              R(),
              r({ noteOverride: w(void 0, L) })));
        };
        typeof requestAnimationFrame < "u" ? (x.current = requestAnimationFrame(B)) : B();
      },
      [w, k, R, r]
    ),
    F = (L, B) => {
      const O = g.current,
        T = Dy({ ...O, ...L });
      ((g.current = T),
        b(T),
        E(T),
        i((_) => {
          const G = _.notes.find((N) => N.id === t.id);
          if (!G) return;
          const j = Zr(G.localField);
          G.localField = Zr({ ...j, range: T });
        }, B));
    };
  return u.jsxs("div", {
    className:
      "mt-3 rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3 text-[11px] text-fuchsia-100/80",
    children: [
      u.jsxs("div", {
        className: "flex flex-wrap items-center justify-between gap-3",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("div", {
                className: "font-semibold text-fuchsia-100",
                children: "Sample-Block"
              }),
              u.jsx("div", { className: "mt-1 text-fuchsia-100/70", children: e.name })
            ]
          }),
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-fuchsia-700/70 px-2 py-1 text-xs text-fuchsia-100 hover:bg-fuchsia-950/30",
            onClick: () => n(e.id),
            children: "Open Sample Details"
          })
        ]
      }),
      u.jsx("div", {
        className: "mt-3 rounded border border-fuchsia-800/50 bg-black/50 p-2",
        children: u.jsx(M7e, {
          value: { startRatio: A, endRatio: M },
          onChange: F,
          onHandleDragStart: () => {
            (k("Mask preview discards the previous play snapshot ..."), R());
          },
          onMiddlePointerDown: (L) => I(L),
          statusLabel: "Wirkbereich",
          className: "rounded border border-fuchsia-900/30 bg-black",
          children: u.jsx("canvas", {
            ref: l,
            width: 980,
            height: 108,
            className: "block h-[108px] w-full cursor-pointer rounded bg-black",
            "data-xensonar-sample-mask-middle-preview": "click-scrub"
          })
        })
      }),
      u.jsxs("div", {
        className:
          "mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-fuchsia-100/60",
        children: [
          u.jsxs("span", {
            children: ["Wirkbereich ", (A * 100).toFixed(0), "–", (M * 100).toFixed(0), "%"]
          }),
          u.jsxs("span", { children: [v.toFixed(2), " s"] })
        ]
      }),
      u.jsx("div", {
        className: "mt-3",
        children: u.jsx(H$, {
          selectedNote: t,
          onMutateLoopComposer: i,
          title: "Curves",
          description: "",
          statusDescription: ""
        })
      }),
      u.jsxs("div", {
        className: "mt-3 flex flex-wrap gap-2 rounded border border-fuchsia-900/40 bg-black/20 p-2",
        children: [
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-cyan-700/70 bg-cyan-950/20 px-2 py-1 text-[11px] text-cyan-100 hover:bg-cyan-900/30",
            onClick: () => I(),
            "data-xensonar-sample-mask-preview-restarts-from-live-range": "true",
            children: "Preview"
          }),
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-emerald-700/70 bg-emerald-950/20 px-2 py-1 text-[11px] text-emerald-100 hover:bg-emerald-900/30",
            onClick: () => {
              (i((L) => L, "Sample block remains directly in the project."), s?.());
            },
            children: "Apply"
          }),
          u.jsx("button", {
            type: "button",
            className:
              "rounded border border-fuchsia-700/70 bg-fuchsia-950/20 px-2 py-1 text-[11px] text-fuchsia-100 hover:bg-fuchsia-900/30",
            onClick: () => {
              o();
            },
            title: "Renders the current sample block as a new sample branch.",
            children: "Save as Sample"
          }),
          u.jsx(__MelodicCustomSave, { composer: __mlComposer, note: t, mutate: i }),
          __mlTransportProps && u.jsx(__MelodicTransportControls, __mlTransportProps)
        ]
      })
    ]
  });
}
function E7e({
  transportProps: __mlTransportProps,
  loopComposer: e,
  selectedLoopNote: t,
  selectedLoopTrackLabel: n,
  selectedLoopStepLabel: r,
  selectedLoopSample: a,
  onMutateLoopComposer: o,
  onOpenSampleDetails: i,
  onPreviewSelectedNote: s,
  onStopPreview: l,
  onFreezeSelectedNoteToSample: c,
  onScrollToWorkspace: d
}) {
  const p = t ? f7(e, t) : null,
    isNodal =
      !!t &&
      !!nodalFindInstrument(
        yW(
          e.tracks.find((track) => track.id === t.trackId),
          t
        ),
        e
      ),
    f = isNodal
      ? "Nodal-Block"
      : t
        ? ps(t) || p === "material-import" || fs(t)
          ? uc(t)
          : p === "synth-frozen-sample"
            ? "Synth-Sample-Block"
            : p === "sample-block"
              ? "Sample-Block"
              : "Synth-Block"
        : null,
    [b, g] = P.useState(null),
    y = !!t && p === "synth-live" && b === t.id;
  return (
    P.useEffect(() => {
      (!t || p !== "synth-live") && g(null);
    }, [t?.id, p]),
    u.jsxs("div", {
      className: "rounded border border-neutral-800 bg-neutral-950/60 p-3 text-xs text-neutral-400",
      children: [
        u.jsxs("div", {
          className: "mb-2 flex items-center justify-between gap-2",
          children: [
            u.jsx("div", {
              className: "uppercase tracking-[0.2em] text-neutral-500",
              children: "Block Menu"
            }),
            t && f
              ? u.jsx("span", {
                  className:
                    "rounded border border-cyan-900/60 bg-cyan-950/30 px-2 py-0.5 text-[10px] text-cyan-100",
                  children: f
                })
              : null,
            u.jsx(NodalInstrumentEditButton, { composer: e })
          ]
        }),
        t
          ? u.jsxs(u.Fragment, {
              children: [
                u.jsxs("div", {
                  className: "grid gap-2 md:grid-cols-2",
                  children: [
                    u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.16em] text-neutral-500",
                          children: "Position"
                        }),
                        u.jsx("div", { className: "text-neutral-200", children: aS(e, cn(e, t)) })
                      ]
                    }),
                    u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.16em] text-neutral-500",
                          children: "Pitch / Grid"
                        }),
                        u.jsx("div", { className: "text-neutral-200", children: r })
                      ]
                    }),
                    u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.16em] text-neutral-500",
                          children: "Track"
                        }),
                        u.jsx("div", { className: "text-neutral-200", children: n })
                      ]
                    }),
                    u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.16em] text-neutral-500",
                          children: "Length"
                        }),
                        u.jsx("div", {
                          className: "text-neutral-200",
                          children: yr(e, t).toFixed(2)
                        })
                      ]
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: "mt-3 block space-y-1",
                  children: [
                    u.jsxs("div", {
                      className: "flex items-center justify-between gap-3",
                      children: [
                        u.jsx("span", {
                          className: "uppercase tracking-[0.16em] text-neutral-500",
                          children: "Per-Note Volume"
                        }),
                        u.jsxs("span", {
                          className: "text-cyan-100",
                          children: [Math.round(t.velocity * 100), "%"]
                        })
                      ]
                    }),
                    u.jsx("input", {
                      type: "range",
                      min: 0,
                      max: 1.2,
                      step: 0.01,
                      value: t.velocity,
                      onChange: (x) => {
                        const A = Math.max(0, Math.min(1.2, Number(x.target.value)));
                        o(
                          (M) => {
                            const v = M.notes.find((w) => w.id === t.id);
                            v && (v.velocity = A);
                          },
                          `Block volume ${Math.round(A * 100)}%.`
                        );
                      },
                      className: "w-full"
                    })
                  ]
                }),
                u.jsx("div", {
                  className: "mt-3 flex flex-wrap gap-2",
                  children: [0.5, 0.75, 1, 1.15].map((x) =>
                    u.jsxs(
                      "button",
                      {
                        type: "button",
                        className:
                          "rounded border border-neutral-700 px-2 py-1 text-[11px] text-neutral-200 hover:bg-neutral-900",
                        onClick: () =>
                          o(
                            (A) => {
                              const M = A.notes.find((v) => v.id === t.id);
                              M && (M.velocity = Math.max(0, Math.min(1.2, x)));
                            },
                            `Block volume ${Math.round(x * 100)}%.`
                          ),
                        children: [Math.round(x * 100), "%"]
                      },
                      x
                    )
                  )
                }),
                u.jsxs("div", {
                  className: "mt-3 rounded border border-cyan-900/45 bg-cyan-950/10 p-2 space-y-2",
                  children: [
                    u.jsx("div", {
                      className: "text-[11px] text-cyan-100",
                      children: "Schnittkanten · Anti-Knack (pro Block)"
                    }),
                    ...[
                      ["Anfang", "edgeFadeInMs"],
                      ["End", "edgeFadeOutMs"]
                    ].map(([label, key]) =>
                      u.jsxs(
                        "label",
                        {
                          className: "flex items-center justify-between gap-2 text-[11px]",
                          children: [
                            u.jsx("span", { children: label + " · Fade" }),
                            u.jsxs("select", {
                              value: Number.isFinite(t[key]) ? String(t[key]) : "auto",
                              onChange: (ev) => {
                                const val = ev.target.value;
                                o(
                                  (composer) => {
                                    const note = composer.notes.find((n) => n.id === t.id);
                                    if (note) {
                                      if (val === "auto") delete note[key];
                                      else note[key] = Number(val);
                                    }
                                  },
                                  "Schnittkante " +
                                    label +
                                    ": " +
                                    (val === "auto" ? "Automatisch" : val + " ms")
                                );
                              },
                              className:
                                "rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-cyan-50",
                              children: [
                                u.jsx("option", { value: "auto", children: "Auto (previous)" }),
                                ...[1, 3, 6, 12, 25, 50, 100].map((ms) =>
                                  u.jsx("option", { value: String(ms), children: ms + " ms" }, ms)
                                )
                              ]
                            })
                          ]
                        },
                        key
                      )
                    )
                  ]
                }),
                p === "synth-live"
                  ? u.jsxs("div", {
                      className:
                        "mt-3 rounded border border-fuchsia-900/45 bg-fuchsia-950/15 p-3 text-[11px] text-fuchsia-100/82",
                      children: [
                        u.jsxs("div", {
                          className: "flex flex-wrap items-center justify-between gap-2",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className: "font-semibold text-fuchsia-100",
                                  children: "Block-Editor"
                                }),
                                u.jsx("div", {
                                  className: "mt-1 text-fuchsia-100/74",
                                  children: isNodal
                                    ? "Edit this note block’s volume and pitch here. Edit the Nodal sound body separately using the button above."
                                    : "This synth block can be edited directly in the project. After editing, decide whether the same state remains in the block or is committed as a sample."
                                })
                              ]
                            }),
                            u.jsx("button", {
                              type: "button",
                              className: `rounded border px-2 py-1 text-xs ${y ? "border-fuchsia-700/60 bg-fuchsia-700/20 text-fuchsia-50" : "border-fuchsia-700/70 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                              onClick: () => g((x) => (x === t.id ? null : t.id)),
                              children: y ? "Close Editor" : "Load into Editor"
                            })
                          ]
                        }),
                        y
                          ? u.jsxs("div", {
                              className: "mt-3 space-y-3",
                              children: [
                                u.jsx(H$, {
                                  selectedNote: t,
                                  onMutateLoopComposer: o,
                                  title: "Block-Editor",
                                  description:
                                    "The curve initially belongs only to this synth block. Pitch and volume can be read directly here without treating the block as a sample yet.",
                                  statusDescription:
                                    "Paint writes directly into the existing line. Morph / Warp reshapes that same line locally up, down, left, and right. A separate material branch is created only when it is later saved as a sample."
                                }),
                                u.jsxs("div", {
                                  className:
                                    "flex flex-wrap gap-2 rounded border border-fuchsia-900/40 bg-black/20 p-2",
                                  children: [
                                    u.jsx("button", {
                                      type: "button",
                                      className:
                                        "rounded border border-cyan-700/70 bg-cyan-950/20 px-2 py-1 text-[11px] text-cyan-100 hover:bg-cyan-900/30",
                                      onClick: () => {
                                        s();
                                      },
                                      children: "Preview"
                                    }),
                                    u.jsx("button", {
                                      type: "button",
                                      className:
                                        "rounded border border-emerald-700/70 bg-emerald-950/20 px-2 py-1 text-[11px] text-emerald-100 hover:bg-emerald-900/30",
                                      onClick: () => {
                                        (o(
                                          (x) => x,
                                          "Block curve remains directly in the project."
                                        ),
                                          g(null),
                                          d?.());
                                      },
                                      children: "Apply"
                                    }),
                                    u.jsx("button", {
                                      type: "button",
                                      className:
                                        "rounded border border-fuchsia-700/70 bg-fuchsia-950/20 px-2 py-1 text-[11px] text-fuchsia-100 hover:bg-fuchsia-900/30",
                                      onClick: () => {
                                        c();
                                      },
                                      children: "Save as Sample"
                                    }),
                                    u.jsx(__MelodicCustomSave, { composer: e, note: t, mutate: o }),
                                    __mlTransportProps &&
                                      u.jsx(__MelodicTransportControls, __mlTransportProps)
                                  ]
                                })
                              ]
                            })
                          : null
                      ]
                    })
                  : null,
                a
                  ? u.jsx(I7e, {
                      transportProps: __mlTransportProps,
                      composer: e,
                      sample: a,
                      selectedNote: t,
                      onOpenSampleDetails: i,
                      onPreviewSelectedNote: s,
                      onStopPreview: l,
                      onFreezeSelectedNoteToSample: c,
                      onMutateLoopComposer: o,
                      onScrollToWorkspace: d
                    })
                  : null
              ]
            })
          : u.jsx("div", {
              className:
                "rounded border border-dashed border-neutral-800 px-2 py-3 text-neutral-500",
              children:
                "Left-click a note or sample block to open the compact block menu here. The editor will start directly from the selected block."
            })
      ]
    })
  );
}
function eF(e, t) {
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
function F7e(e, t) {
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
function T7e({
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
  onEdgeHardnessChange = () => {}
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
    d = P.useRef(null);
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
async function j7e(e) {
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
async function G7e(e) {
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
async function H7e(e) {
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
function __xenSfmlAckP8(ticket, stage, reason = null) {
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
function U7e(e) {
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
function K7e(e) {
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
function U$(e, t) {
  const n = Xa(e);
  return Math.max(0, Math.min(n, t));
}
function Ed(e, t, n) {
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
function gQe(e, t, n) {
  return U$(e, Ed(e, t, n));
}
function mD(e, t) {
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
