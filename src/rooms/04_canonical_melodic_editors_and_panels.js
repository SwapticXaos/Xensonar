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
    onMouseDown: (/** @type {Xen.MouseInput} */ o) => {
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
function h7e(/** @type {Xen.Props<'loopComposer'>} */ { overviewRef: e, loopComposer: t, onJump: n, onStartDrag: r, onPlayAtStep: onPlay }) {
  const a = Math.max(1, Xa(t)),
    o = Math.max(1, Ra(t) - 1 || 1),
    i = Li(t),
    s = tD(t),
    clickRef = P.useRef(null),
    lastRightRef = P.useRef(0),
    canvasRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    [canvasTick, setCanvasTick] = P.useState(0),
    playAtClientX = (/** @type {number} */ clientX) => {
      const /** @type {HTMLElement} */ el = e?.current;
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
function f7e(/** @type {Xen.Props<'loopComposer'>} */ {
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
function H$(/** @type {Xen.Props<'onMutateLoopComposer'>} */ {
  selectedNote: e,
  onMutateLoopComposer: t,
  title: n = "Local Editor",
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
function zp(/** @type {number} */ e) {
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
function mP(/** @type {HTMLElement} */ e, /** @type {number} */ t) {
  if (!e) return 0;
  const n = e.getBoundingClientRect();
  return zp((t - n.left) / Math.max(1, n.width));
}
function x7e(e, /** @type {string} */ t, /** @type {number} */ n, r = 0.05) {
  const a = Dy(e, r),
    o = zp(n);
  return Dy(
    t === "start"
      ? { startRatio: Math.min(o, a.endRatio - r), endRatio: a.endRatio }
      : { startRatio: a.startRatio, endRatio: Math.max(o, a.startRatio + r) },
    r
  );
}
function wz(/** @type {number} */ e) {
  return `${Math.round(zp(e) * 100)}%`;
}
function M7e({
  value: e,
  onChange: t,
  onHandleDragStart: n,
  onMiddlePointerDown: r,
  minSpanRatio: a = 0.05,
  statusLabel: o = "Range of Effect",
  className: i = "",
  children: s
}) {
  const l = P.useRef(/** @type {HTMLDivElement | null} */ (null)),
    c = Dy(e, a),
    d = Math.max(0, c.endRatio - c.startRatio) * 100,
    p = P.useCallback((/** @type {string} */ g) => `${o}: ${g === "start" ? "Start" : "End"} moved.`, [o]),
    f = P.useCallback(
      (/** @type {Xen.MouseInput} */ g) => {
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
      (/** @type {string} */ g) => (/** @type {Xen.MouseInput} */ y) => {
        if (y.button !== 0) return;
        const x = l.current;
        if (!x) return;
        (y.preventDefault(), y.stopPropagation());
        const A = mP(x, y.clientX);
        n?.(g, A, y);
        const M = (/** @type {number} */ R) => {
          const k = x7e(c, g, mP(x, R), a);
          t(g === "start" ? { startRatio: k.startRatio } : { endRatio: k.endRatio }, p(g));
        };
        M(y.clientX);
        const v = (/** @type {PointerEvent} */ R) => M(R.clientX),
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
function w7e(/** @type {Float32Array} */ e, /** @type {number} */ t) {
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
  let /** @type {AudioBuffer | null} */ i = null;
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
function k7e(e, t, /** @type {number | import('../ts/core/units').NormalizedUnit} */ n, /** @type {number | import('../ts/core/units').NormalizedUnit} */ r) {
  const /** @type {CanvasRenderingContext2D} */ a = e.getContext("2d");
  if (!a) return;
  const { width: o, height: i } = e;
  (a.clearRect(0, 0, o, i), (a.fillStyle = "#020617"), a.fillRect(0, 0, o, i));
  const /** @type {CanvasGradient} */ s = a.createLinearGradient(0, 0, o, 0);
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
    a.fillText("Range of Effect", Math.min(o - 80, c + 8), 14));
}
function P7e(/** @type {number} */ e) {
  return Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0;
}
function I7e(/** @type {Xen.Props<'onMutateLoopComposer'>} */ {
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
  const l = P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),
    [c, d] = P.useState(null),
    p = P.useMemo(() => Zr(t.localField), [t.localField]),
    [f, b] = P.useState(p.range),
    g = P.useRef(p.range),
    y = P.useRef(0),
    x = P.useRef(/** @type {number | null} */ (null));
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
          statusLabel: "Range of Effect",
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
            children: ["Range of Effect ", (A * 100).toFixed(0), "–", (M * 100).toFixed(0), "%"]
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
function E7e(/** @type {Xen.Props<'loopComposer' | 'onMutateLoopComposer'>} */ {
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
            /** @type {Xen.ComposerTrack} */ (e.tracks.find((track) => track.id === t.trackId)),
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
                      children: "Cut edges · Anti-click (per block)"
                    }),
                    ...[
                      ["Start", "edgeFadeInMs"],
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
                                  "Cut edge " +
                                    label +
                                    ": " +
                                    (val === "auto" ? "Automatic" : val + " ms")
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
