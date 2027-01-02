/**
 * Live Room Monitoring, Grid Workbench Host & Master Take Timeline
 *
 * Part of js-010-main-bundle. Owns live audio/visual monitoring cards, the grid
 * workbench host (__XenGridWorkbenchHost), and the master take timeline scrubber
 * (__XenMasterTakeTimeline). Manual pattern controls continue in 09c_manual_patterns_and_presets.js.
 */

const M2 = 400,
  w2 = 1760,
  A4 = 0.1;
function nie(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  nParamsUI: e,
  updateNParams: t,
  setParticleSystem: n,
  setChurchMode: r,
  changeGridTuning: a,
  setGridMode: o,
  onResetGrid: i,
  residentEnabled: s,
  residentVolume: l,
  residentSystem: c,
  residentMode: d,
  onToggleResidentEnabled: p,
  onResidentVolumeChange: f,
  onResidentSystemChange: b,
  onResidentModeChange: g,
  onOpenInstallationRoom: y,
  gridBaseInput: x,
  setGridBaseInput: A,
  commitGridBase: M,
  activeGridRack: v,
  activeGridTuningOptions: w,
  gridTuningLibraryOptions: R,
  openGridRack: k
}) {
  return u.jsxs("div", {
    className: "flex flex-col gap-3 border border-neutral-800 bg-neutral-900/50 p-4",
    children: [
      u.jsx("h3", {
        className:
          "mb-1 border-b border-neutral-800 pb-1 text-[10px] uppercase tracking-widest text-neutral-500",
        children: "Harmonic System"
      }),
      u.jsxs("div", {
        children: [
          u.jsxs("label", {
            className: "mb-1 block text-xs text-neutral-400",
            children: ["Reference Pitch / Root:", e.gridBase.toFixed(1), " Hz"]
          }),
          u.jsxs("div", {
            className: "flex items-center gap-3",
            children: [
              u.jsx(__XenRange, {
                type: "range",
                min: M2,
                max: w2,
                step: A4,
                value: e.gridBase,
                onChange: (I) => {
                  const E = clampNum(parseFloat(I.target.value), M2, w2),
                    F = Math.round(E * 10) / 10;
                  (t({ gridBase: F }), A(F.toFixed(1)));
                },
                className: "w-full cursor-pointer"
              }),
              u.jsx(globalThis.__XenDigitInput, {
                value: e.gridBase,
                min: M2,
                max: w2,
                digits: 4,
                decimals: 1,
                suffix: "Hz",
                "aria-label": "Reference Pitch Hz",
                "data-xen-grid-base-digits": "true",
                onChange: (v) => {
                  const F = Math.round(clampNum(v, M2, w2) * 10) / 10;
                  (t({ gridBase: F }), A(F.toFixed(1)));
                },
                style: { height: 28, padding: "0 6px" }
              })
            ]
          }),
          u.jsx("div", {
            className: "mt-1 text-[11px] leading-relaxed text-neutral-500",
            children:
              "Grid System and Grid Mode use this reference pitch as the root and period anchor. The upper line of the playfield marks this value. Range: 400.0 to 1760.0 Hz."
          })
        ]
      }),
      /* PARTICLE-HEAD-01: Particle System and Particle Mode moved to the header of the Particles band (fse) */ u.jsxs(
        "div",
        {
          children: [
            u.jsxs("label", {
              className: "mb-1 flex items-center justify-between text-xs text-neutral-400",
              children: [
                u.jsx("span", { children: "Grid System" }),
                u.jsx("span", { className: "text-emerald-400", children: "(; , / : .)" })
              ]
            }),
            u.jsx("select", {
              value: e.gridTuning,
              onChange: (I) => a(I.target.value),
              className:
                "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
              children: w.map((I) =>
                u.jsx("option", { value: I.value, children: I.label }, I.value)
              )
            }),
            u.jsxs("div", {
              className:
                "mt-2 flex items-center justify-between gap-2 text-[10px] text-neutral-500",
              children: [
                u.jsxs("span", { children: ["Active Rack:", v.length, " / 11 Slots"] }),
                u.jsx("button", {
                  type: "button",
                  onClick: k,
                  className:
                    "rounded border border-fuchsia-800/70 px-2 py-1 text-fuchsia-200 hover:bg-fuchsia-950/30",
                  children: "Open Grid Workbench"
                })
              ]
            })
          ]
        }
      ),
      u.jsxs("div", {
        className: "mt-2",
        children: [
          u.jsxs("label", {
            className: "mb-1 flex items-center justify-between text-xs text-neutral-400",
            children: [
              u.jsx("span", { children: "Grid Mode" }),
              u.jsx("span", { className: "text-emerald-400", children: "(AltGr / Ctrl)" })
            ]
          }),
          u.jsx("select", {
            value: e.gridMode,
            onChange: (I) => o(I.target.value),
            className:
              "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
            children: Ka(e.gridTuning).map((I) =>
              u.jsx("option", { value: I.value, children: I.label }, I.value)
            )
          })
        ]
      }),
      u.jsxs("div", {
        children: [
          u.jsxs("div", {
            className: "mb-1 flex items-center justify-between text-xs text-neutral-400",
            children: [
              u.jsx("span", { children: "Resident System" }),
              u.jsx("button", {
                type: "button",
                onClick: y,
                title: "Open the Nodal Center: more Resident systems and controls",
                className: "text-emerald-400 underline underline-offset-4 hover:text-emerald-300",
                children: "(More choices here)"
              })
            ]
          }),
          u.jsx("select", {
            value: c,
            onChange: (I) => b(I.target.value),
            className:
              "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
            children: R.map((I) => u.jsx("option", { value: I.value, children: I.label }, I.value))
          })
        ]
      }),
      u.jsxs("div", {
        children: [
          u.jsxs("label", {
            className: "mb-1 flex items-center justify-between text-xs text-neutral-400",
            children: [
              u.jsx("span", { children: "Resident Mode" }),
              u.jsx("span", { className: "text-emerald-400", children: "(Room III)" })
            ]
          }),
          u.jsx("select", {
            value: d,
            onChange: (I) => g(I.target.value),
            className:
              "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
            children: Ka(c).map((I) =>
              u.jsx("option", { value: I.value, children: I.label }, I.value)
            )
          })
        ]
      }),
      u.jsxs("label", {
        className: "flex cursor-pointer items-center gap-2 text-sm text-neutral-300",
        children: [
          u.jsx("input", { type: "checkbox", checked: s, onChange: p }),
          "Residents on / off"
        ]
      }),
      u.jsxs("div", {
        children: [
          u.jsxs("label", {
            className: "mb-1 block text-xs text-neutral-400",
            children: ["Resident Volume:", (l * 100).toFixed(0), "%"]
          }),
          u.jsx(__XenRange, {
            type: "range",
            min: "0",
            max: "1",
            step: "0.01",
            value: l,
            onChange: (I) => f(parseFloat(I.target.value)),
            className: "w-full cursor-pointer"
          })
        ]
      }),
      u.jsxs("div", {
        className: "mt-auto flex items-center gap-2 pt-2",
        children: [
          u.jsxs("label", {
            className: "flex cursor-pointer items-center gap-2 text-xs text-neutral-300",
            children: [
              u.jsx("input", {
                type: "checkbox",
                checked: e.rememberGrid,
                onChange: (I) => t({ rememberGrid: I.target.checked })
              }),
              "Save Grid"
            ]
          }),
          u.jsx("button", {
            onClick: i,
            className:
              "ml-auto border border-neutral-700 bg-neutral-900 px-2 py-0.5 text-xs text-neutral-400 hover:bg-neutral-800",
            children: "Grid Reset"
          })
        ]
      })
    ]
  });
}
const s0 = [16, 24, 27, 32, 64];
function rie(e) {
  const t = Number.isFinite(e) ? Math.round(e) : 16,
    n = s0.findIndex((r) => r === t);
  return s0[(n + 1 + s0.length) % s0.length];
}
function aie(e) {
  return s0.includes(Math.round(e));
}
function R2(/** @type {number} */ e, t = 16) {
  const n = Number.isFinite(e) ? Math.round(e) : Math.round(t);
  return Math.max(1, Math.min(256, n));
}
/* HKE1: Native hotkey panel, kept alongside Controls & Space.
   Uses the EXISTING main-room hotkey mode owner and the shared layout store. */
function __XenHotkeysPanel({ mode, onChange }) {
  P.useSyncExternalStore(
    __XenKeyboardLayout.subscribe,
    __XenKeyboardLayout.getSnapshot,
    __XenKeyboardLayout.getSnapshot
  );
  const keycaps = __XenKeyboardLayout.keycaps();
  const descriptions = {
    "particle-classic": "A–# toggles individual particles.",
    material: "A–L selects Material Track slots · Ö/Ä browse · # toggles.",
    "root-follow": "A–L selects Root Follow Loop slots · Ö/Ä browse · # toggles.",
    "keyboard-extension": "Three pitch rows: 1–0 · Q–P · " + keycaps.join(" ") + " · 32 positions."
  };
  return u.jsxs("section", {
    className: "xen-hotkeys-new-panel",
    role: "group",
    "aria-label": "Hotkeys A to hash",
    children: [
      u.jsx("h3", { children: "Hotkeys A–#" }),
      u.jsx("div", {
        className: "xen-hotkeys-new-targets",
        role: "group",
        "aria-label": "Hotkey target",
        children: [
          ["particle-classic", "Particles"],
          ["material", "Material Track"],
          ["root-follow", "Root Follow Loop"],
          ["keyboard-extension", "Keyboard Extension"]
        ].map(([value, label]) =>
          u.jsx(
            "button",
            {
              type: "button",
              "aria-pressed": mode === value,
              className: "xen-hotkeys-new-option",
              onClick: () => onChange(value),
              children: label
            },
            value
          )
        )
      }),
      u.jsxs("div", {
        className: "xen-hotkeys-new-layout",
        role: "group",
        "aria-label": "Physical keyboard layout",
        children: [
          u.jsx("span", { children: "Keyboard" }),
          ...[
            ["de", "German"],
            ["en", "English"]
          ].map(([value, label]) =>
            u.jsx(
              "button",
              {
                type: "button",
                onClick: () => __XenKeyboardLayout.set(value),
                "aria-pressed": __XenKeyboardLayout.getSnapshot() === value,
                children: label
              },
              value
            )
          )
        ]
      }),
      u.jsx(__XenKeyboardWindowControls, {}),
      u.jsx("p", {
        className: "xen-hotkeys-new-hint",
        role: "status",
        children: descriptions[mode] ?? descriptions.material
      })
    ]
  });
}
/* KBD-WINDOW: the Keyboard Window (which part of the Grid the keys play) with buttons next to its keys, so it can always be moved back whatever the browser or keyboard does with the keys.
   The same owner as the keys (__NodalBallGrid.shiftWindow / resetWindow); the row number is read on a slow timer while this panel is mounted. */
function __XenKeyboardWindowControls() {
  const layout = P.useSyncExternalStore(
    __XenKeyboardLayout.subscribe,
    __XenKeyboardLayout.getSnapshot,
    __XenKeyboardLayout.getSnapshot
  );
  const [pos, setPos] = P.useState(() => ({
    at: __NodalBallGrid.windowOffset(),
    of: __NodalBallGrid.rows().length
  }));
  P.useEffect(() => {
    const t = setInterval(() => {
      const at = __NodalBallGrid.windowOffset(),
        of = __NodalBallGrid.rows().length;
      setPos((p) => (p.at === at && p.of === of ? p : { at, of }));
    }, 300);
    return () => clearInterval(t);
  }, []);
  const keys = layout === "en" ? { down: "[", up: "-" } : { down: "Ü", up: "ß / ?" };
  const move = (/** @type {number} */ d) => {
    __NodalBallGrid.shiftWindow(d);
    setPos({ at: __NodalBallGrid.windowOffset(), of: __NodalBallGrid.rows().length });
  };
  return u.jsxs("div", {
    className: "xen-hotkeys-new-layout",
    "data-xen-keyboard-window": "",
    role: "group",
    "aria-label": "Keyboard window",
    children: [
      u.jsx("span", {
        title: "Which part of the Grid the keys play. Start = the lowest Grid step.",
        children: "Keyboard window · row " + (pos.at + 1) + " of " + pos.of
      }),
      u.jsx("button", {
        type: "button",
        "aria-label": "Keyboard window up",
        title: "Keyboard window up (key " + keys.up + ")",
        disabled: pos.at <= 0,
        onClick: () => move(-1),
        children: "▲"
      }),
      u.jsx("button", {
        type: "button",
        "aria-label": "Keyboard window down",
        title: "Keyboard window down (key " + keys.down + ")",
        onClick: () => move(1),
        children: "▼"
      }),
      u.jsx("button", {
        type: "button",
        "aria-label": "Keyboard window to the start",
        title: "Back to the lowest Grid step",
        disabled: pos.at <= 0,
        onClick: () => {
          __NodalBallGrid.resetWindow();
          setPos({ at: __NodalBallGrid.windowOffset(), of: __NodalBallGrid.rows().length });
        },
        children: "⟲ start"
      })
    ]
  });
}
/* LIVE-TEMPO-01 UI (zone WARM): "Tempo → X BPM in Y bars · Go". Hands a request to the Live Room tempo map (__XenLiveTempo, owner
   of musical time); the rhythm clock starts it at its next unscheduled 16th and glides evenly per beat; the tempo state is written once
   at the end. 1 bar = 4 beats (the Live Room bar, as Loop-Rec); fractional bars allowed. Moving the tempo slider takes over at once. */
function __XenTempoRampControl({ bpm, commit }) {
  const tick = P.useSyncExternalStore(
    __XenLiveTempo.subscribe,
    () => {
      const q = __XenLiveTempo.snapshot();
      return q ? q.state + "|" + q.to : "";
    },
    () => ""
  );
  const run = tick ? __XenLiveTempo.snapshot() : null,
    [, force] = P.useState(0);
  P.useEffect(() => {
    if (!run) return;
    const id = setInterval(() => force((x) => x + 1), 150);
    return () => clearInterval(id);
  }, [!!run]);
  const [to, setTo] = P.useState(String(bpm)),
    [bars, setBars] = P.useState("8"),
    [unit, setUnit] = P.useState("bars");
  const num = (/** @type {string} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ d) => {
    const x = parseFloat(v);
    return Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d;
  };
  /* LIVE-TEMPO-01: the length in Live Room bars (16 sixteenths, the bar of the drum grid and Loop-Rec) or in beats (any count, e.g. 7) */
  const go = () =>
    __XenLiveTempo.request(
      num(to, 40, 240, bpm),
      unit === "beats" ? num(bars, 0.25, 2048, 8) : num(bars, 0.25, 512, 8) * 4,
      commit
    );
  const field =
    "w-14 border border-neutral-800 bg-neutral-950 px-1 py-0.5 text-xs text-neutral-300";
  const live = run?.bpm;
  return u.jsxs("div", {
    "data-xen-tempo-ramp": run ? "running" : "idle",
    className: "flex flex-wrap items-center gap-1.5 text-xs text-neutral-400",
    title:
      "Glide the Live Room tempo: from the current tempo to the target over the given length, in Live Room bars (16 sixteenths = 4 beats, the bar of the drum grid and Loop-Rec) or in beats (any number, e.g. 7). Drums, bass, particles, Root Follow and Material loops and held Thunder patterns follow beat by beat. The tempo slider takes over at once.",
    children: [
      u.jsx("span", { children: "Tempo → " }),
      u.jsx(globalThis.__XenDigitInput, {
        value: num(to, 40, 240, bpm),
        min: 40,
        max: 240,
        digits: 3,
        disabled: !!run,
        "aria-label": "Target tempo (BPM)",
        "data-xen-tempo-ramp-to": !0,
        style: { height: 22, padding: "0 4px" },
        onChange: (v) => setTo(String(v)),
        onEnter: (v) =>
          __XenLiveTempo.request(
            num(v, 40, 240, bpm),
            unit === "beats" ? num(bars, 0.25, 2048, 8) : num(bars, 0.25, 512, 8) * 4,
            commit
          )
      }),
      u.jsx("span", { children: "BPM in" }),
      u.jsx("input", {
        type: "number",
        min: 0.25,
        max: unit === "beats" ? 2048 : 512,
        step: unit === "beats" ? 1 : 0.25,
        value: bars,
        disabled: !!run,
        onChange: (ev) => setBars(ev.target.value),
        onKeyDown: (ev) => {
          if (ev.key === "Enter") go();
        },
        className: field,
        "aria-label": unit === "beats" ? "Glide length (beats)" : "Glide length (bars)",
        "data-xen-tempo-ramp-bars": !0
      }),
      u.jsxs("select", {
        value: unit,
        disabled: !!run,
        onChange: (ev) => setUnit(ev.target.value),
        "aria-label": "Glide length unit",
        "data-xen-tempo-ramp-unit": !0,
        className:
          "border border-neutral-800 bg-neutral-950 px-0.5 py-0.5 text-xs text-neutral-300",
        children: [
          u.jsx("option", { value: "bars", children: "bars" }),
          u.jsx("option", { value: "beats", children: "beats" })
        ]
      }),
      run
        ? u.jsx("button", {
            type: "button",
            onClick: () => __XenLiveTempo.stop(commit),
            "data-xen-tempo-ramp-stop": !0,
            className:
              "rounded border border-amber-700/70 px-2 py-0.5 text-amber-100 hover:bg-amber-950/30",
            children: "Stop · " + (Number.isFinite(live) ? /** @type {number} */ (live).toFixed(1) : "…") + " → " + run.to
          })
        : u.jsx("button", {
            type: "button",
            onClick: go,
            "data-xen-tempo-ramp-go": !0,
            className:
              "rounded border border-cyan-700/70 px-2 py-0.5 text-cyan-100 hover:bg-cyan-950/30",
            children: "Go"
          })
    ]
  });
}
function iie(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  nParamsUI: e,
  updateNParams: t,
  onLockCursorToGridChange: n,
  onCursorSnapModeChange: snapModeFn,
  onQuantizeToggle: r,
  onQuantizeBpmChange: a,
  quantizeGrid: o,
  particleQuantizeReferenceBars: i,
  quantizeStepMs: s,
  onQuantizeGridChange: c,
  onQuantizeReferenceBarsChange: d
}) {
  const rcMode = __xenRightClickGridRootMode(e);
  return u.jsxs(u.Fragment, {
    children: [
      u.jsxs("section", {
        className: "xen-hotkeys-controls-pair xen-controls-settings-block",
        "data-xen-controls-settings": "true",
        "aria-label": "Controls and Settings",
        children: [
          u.jsx("h3", {
            className: "xen-controls-settings-heading",
            children: "Controls & Settings"
          }),
          u.jsxs("div", {
            className: "xen-controls-settings-grid",
            children: [
              u.jsxs("div", {
                className: "xen-controls-settings-col flex flex-col gap-2.5",
                children: [
                  u.jsx("div", {
                    className: "xen-controls-settings-subhead",
                    children: "Pointer & Grid"
                  }),
                  u.jsxs("div", {
                    children: [
                      u.jsxs("label", {
                        className: "mb-1 block text-xs text-neutral-400",
                        children: ["Cursor Speed (Arrows): ", e.cursorSpeed.toFixed(1)]
                      }),
                      u.jsx(__XenRange, {
                        type: "range",
                        min: "1",
                        max: "14",
                        step: "0.5",
                        value: e.cursorSpeed,
                        onChange: (f) => t({ cursorSpeed: parseFloat(f.target.value) }),
                        className: "w-full cursor-pointer"
                      })
                    ]
                  }),
                  u.jsxs("label", {
                    className: "flex cursor-pointer items-center gap-2 text-xs text-neutral-300",
                    children: [
                      u.jsx("input", {
                        type: "checkbox",
                        checked: e.gridOn,
                        onChange: (f) => t({ gridOn: f.target.checked })
                      }),
                      "Show Tuning Grid"
                    ]
                  }),
                  u.jsx(__XenGridSpacingControl, {}),
                  /* PSY-SNAP-02: three levels for the lead voice (mouse, Wave Starter, arrows); the Keyboard always plays the open tones */ u.jsxs(
                    "div",
                    {
                      role: "radiogroup",
                      "aria-label": "Cursor snap",
                      className: "flex flex-col gap-1",
                      children: [
                        u.jsx("span", {
                          className: "text-xs text-neutral-400",
                          children: "Snap Cursor to Grid"
                        }),
                        u.jsx("div", {
                          className: "flex gap-1",
                          children: [
                            [
                              "scale",
                              "Scale",
                              "Mouse and arrow keys land on the open Grid tones; the muted steps of the scale are skipped."
                            ],
                            [
                              "grid",
                              "Grid",
                              "Mouse and arrow keys land on every Grid line, muted steps included (chromatic): e.g. an exact micro-tonal third on the mouse above chords on the keys."
                            ],
                            ["free", "Free", "The mouse glides freely, no Snap."]
                          ].map(([m, l, tt]) =>
                            u.jsx(
                              "button",
                              {
                                type: "button",
                                role: "radio",
                                "aria-checked":
                                  (!e.lockCursorToGrid
                                    ? "free"
                                    : e.cursorSnapAll === !0
                                      ? "grid"
                                      : "scale") === m,
                                title: tt,
                                onClick: () =>
                                  typeof snapModeFn === "function"
                                    ? snapModeFn(m)
                                    : n(m !== "free"),
                                className:
                                  "flex-1 border px-2 py-1 text-xs " +
                                  ((!e.lockCursorToGrid
                                    ? "free"
                                    : e.cursorSnapAll === !0
                                      ? "grid"
                                      : "scale") === m
                                    ? "border-emerald-500/70 bg-emerald-950/40 text-emerald-200"
                                    : "border-neutral-700 bg-neutral-900 text-neutral-400 hover:text-neutral-200"),
                                children: l
                              },
                              m
                            )
                          )
                        })
                      ]
                    }
                  ),
                  /* UI-HOLD-INTERVAL-01: right-click = Grid Root | Echo | Interval; the root aiming below only for Grid Root */ u.jsx(
                    __XenRightClickActionControl,
                    { params: e, update: t }
                  ),
                  __xenRightClickAction(e) === "root" &&
                    u.jsxs("div", {
                      role: "radiogroup",
                      "aria-label": "Right-click grid root",
                      "data-xen-rclick-root-mode": rcMode,
                      className: "flex flex-col gap-1",
                      children: [
                        u.jsx("span", {
                          className: "text-xs text-neutral-400",
                          children: "Right-click Grid Root"
                        }),
                        u.jsx("div", {
                          className: "flex gap-1",
                          children: [
                            [
                              "active",
                              "Active",
                              "Right-click in the playfield snaps to active (open) scale steps only."
                            ],
                            [
                              "all",
                              "All Steps",
                              "Right-click in the playfield snaps to any grid step, including muted steps."
                            ],
                            [
                              "free",
                              "Free",
                              "Right-click in the playfield sets the grid root to the exact cursor pitch."
                            ]
                          ].map(([m, l, tt]) =>
                            u.jsx(
                              "button",
                              {
                                type: "button",
                                role: "radio",
                                "aria-checked": rcMode === m,
                                "data-xen-rclick-root-option": m,
                                title: tt,
                                onClick: () => t({ rightClickGridRootMode: m }),
                                className:
                                  "flex-1 border px-2 py-1 text-xs " +
                                  (rcMode === m
                                    ? "border-amber-500/80 bg-amber-950/40 text-amber-100"
                                    : "border-neutral-700 bg-neutral-900 text-neutral-400 hover:text-neutral-200"),
                                children: l
                              },
                              m
                            )
                          )
                        }),
                        u.jsx("p", {
                          className: "text-[10px] leading-snug text-neutral-500",
                          children:
                            "Playfield right-click root aiming (Active = open steps, All = incl. muted, Free = exact pitch). Left-edge triangles always include muted steps."
                        })
                      ]
                    }),
                  u.jsx(__XenHoldIntervalCards, {
                    interval: __xenRightClickAction(e) === "interval"
                  }),
                  u.jsx("p", {
                    className: "text-[10px] leading-snug text-neutral-500",
                    children:
                      "Keyboard always plays open Grid tones (pink lines); green line = mouse tone."
                  })
                ]
              }),
              u.jsx(__XenHotkeysPanel, {
                mode: e.resonanceHotkeyMode,
                onChange: (mode) => t({ resonanceHotkeyMode: mode })
              }),
              u.jsx(__XenTouchpadDock, {})
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className:
          "xen-time-echo-with-touchpad flex flex-col gap-3 border border-neutral-800 bg-neutral-900/50 p-4",
        children: [
          u.jsx("h3", {
            className:
              "mb-1 border-b border-neutral-800 pb-1 text-[10px] uppercase tracking-widest text-neutral-500",
            children: "Time & Echo"
          }),
          u.jsxs("label", {
            className: "flex cursor-pointer items-center gap-2 text-sm text-neutral-300",
            children: [
              u.jsx("input", {
                type: "checkbox",
                checked: e.quantizeOn,
                onChange: (f) => r(f.target.checked)
              }),
              "Particle Quantization"
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsxs("div", {
                className: "mb-1 flex items-center justify-between gap-2 text-xs text-neutral-400",
                children: [
                  u.jsx("label", { children: "Live Room Tempo" }),
                  u.jsx(globalThis.__XenDigitInput, {
                    value: e.quantizeBpm,
                    min: 40,
                    max: 240,
                    digits: 3,
                    suffix: "BPM",
                    "aria-label": "Live Room Tempo BPM",
                    "data-xen-live-tempo-digits": "true",
                    onChange: (v) => a(Math.round(v)),
                    style: { height: 24, padding: "0 5px" }
                  })
                ]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "40",
                max: "240",
                step: "1",
                value: e.quantizeBpm,
                onChange: (f) => a(parseInt(f.target.value, 10)),
                "aria-label": "Live Room Tempo",
                "data-xen-main-room-tempo": "true",
                title:
                  "Shared BPM for the main room; particle grid and loop lengths remain independent.",
                className: "w-full cursor-pointer"
              }),
              u.jsx(__XenTempoRampControl, {
                bpm: e.quantizeBpm,
                commit: (v) => t({ quantizeBpm: v })
              })
            ]
          }),
          u.jsxs("div", {
            className: "grid grid-cols-2 gap-2",
            "data-particle-quantization-in-time-echo": "true",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsxs("label", {
                    className: "mb-1 flex items-center justify-between text-xs text-neutral-400",
                    children: [
                      u.jsx("span", { children: "Particle Grid" }),
                      u.jsx("span", { className: "text-emerald-300", children: "(Tab)" })
                    ]
                  }),
                  u.jsxs("select", {
                    value: aie(o) ? String(R2(o)) : "other",
                    onChange: (f) => {
                      f.target.value !== "other" && c(parseInt(f.target.value, 10));
                    },
                    className:
                      "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
                    children: [
                      s0.map((f) => u.jsxs("option", { value: f, children: [f, "tel"] }, f)),
                      u.jsx("option", { value: "other", children: "other" })
                    ]
                  }),
                  u.jsx("input", {
                    type: "number",
                    min: 1,
                    max: 256,
                    step: 1,
                    value: R2(o),
                    onChange: (f) => c(R2(parseInt(f.target.value || "16", 10))),
                    className:
                      "mt-2 w-full border border-neutral-800 bg-neutral-950 p-1 text-xs text-neutral-300",
                    "aria-label": "Particle Grid other segments"
                  })
                ]
              }),
              u.jsxs("div", {
                children: [
                  u.jsxs("label", {
                    className: "mb-1 block text-xs text-neutral-400",
                    children: ["Particle Reference: ", i, " bars"]
                  }),
                  u.jsx("input", {
                    type: "number",
                    min: 0.125,
                    max: 16,
                    step: 0.125,
                    value: i,
                    onChange: (f) =>
                      d(Math.max(0.125, Math.min(16, parseFloat(f.target.value || "1")))),
                    className:
                      "w-full border border-neutral-800 bg-neutral-950 p-1 text-xs text-neutral-300",
                    title: "Reference span: slots are distributed across this number of bars"
                  }),
                  u.jsxs("div", {
                    className:
                      "mt-2 rounded border border-neutral-800 bg-neutral-950/50 px-2 py-1 text-xs text-neutral-500",
                    children: [
                      "Step: ",
                      s,
                      "ms · Collisions select the active slots; without quantization, movement rhythm may still remain ordered."
                    ]
                  })
                ]
              })
            ]
          }),
          u.jsx("hr", { className: "my-1 border-neutral-800" }),
          u.jsxs("label", {
            className: "flex cursor-pointer items-center gap-2 text-sm text-neutral-300",
            children: [
              u.jsx("input", {
                type: "checkbox",
                checked: e.echoOn,
                onChange: (f) => t({ echoOn: f.target.checked })
              }),
              "Particle Echo Enabled"
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsxs("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Echo Tempo: ", e.echoTempo, "ms"]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "100",
                max: "1000",
                step: "10",
                value: e.echoTempo,
                onChange: (f) => t({ echoTempo: parseInt(f.target.value, 10) }),
                className: "w-full cursor-pointer"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsxs("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: [
                  "Echo Decay: ",
                  (clampNum(e.echoDecay ?? 0.6, 0, 0.96) * 100).toFixed(0),
                  "%"
                ]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "0.96",
                step: "0.01",
                value: e.echoDecay ?? 0.6,
                onChange: (f) => t({ echoDecay: parseFloat(f.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          })
        ]
      })
    ]
  });
}
const sie = 40,
  lie = 240,
  cie = [
    { mode: "Off", label: "Off", description: "Continuously Open" },
    { mode: "Puls 1/4", label: "Slow Pulse", description: "One Impulse per Beat" },
    { mode: "Puls 1/8", label: "Driving Pulse", description: "Two Pulses per Beat" },
    { mode: "Puls 1/16", label: "Stutter", description: "Four Pulses per Beat" },
    { mode: "Synkope", label: "Syncopation", description: "Offset 1/16 pattern" },
    { mode: "Custom", label: "Custom", description: "Custom 16th-Note Pattern" }
  ],
  K6 = [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0];
function Sy(/** @type {number[] | undefined} */ e) {
  const t = Array.from({ length: 16 }, (n, r) => (e?.[r] ? 1 : 0));
  return t.some(Boolean) ? t : [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
}
function $6(/** @type {string} */ e, /** @type {number[]=} */ t) {
  return e === "Off"
    ? Array.from({ length: 16 }, () => 1)
    : e === "Puls 1/4"
      ? [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
      : e === "Puls 1/8"
        ? [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]
        : e === "Puls 1/16"
          ? Array.from({ length: 16 }, () => 1)
          : e === "Synkope"
            ? Array.from(K6)
            : e === "Custom"
              ? Sy(t)
              : Array.from({ length: 16 }, () => 1);
}
function uie(e) {
  return e === "Puls 1/4"
    ? "1/4"
    : e === "Puls 1/8"
      ? "1/8"
      : e === "Puls 1/16" || e === "Synkope" || e === "Custom"
        ? "1/16"
        : "continuous";
}
function mie(/** @type {string} */ e, /** @type {number} */ t, /** @type {number} */ n, /** @type {number[]} */ r) {
  if (e === "Off") return 1;
  const o = 60 / clampNum(t, sie, lie),
    i = o / 4;
  if (e === "Puls 1/4") return Math.max(0, 1 - Math.pow((n % o) / o, 1.5));
  if (e === "Puls 1/8") {
    const s = o / 2;
    return Math.max(0, 1 - Math.pow((n % s) / s, 1.2));
  }
  if (e === "Puls 1/16") return Math.max(0, 1 - (n % i) / i);
  if (e === "Synkope" || e === "Custom") {
    const s = e === "Custom" ? Sy(r) : Array.from(K6),
      c = Math.floor(n / i) % 16,
      d = (n % i) / i;
    return (s[c] ?? 0) * Math.max(0, 1 - Math.pow(d, 0.7));
  }
  return 1;
}
function pie(e, /** @type {number[]} */ t) {
  return { mode: e, steps: $6(e, t), subdivisionLabel: uie(e) };
}
function X6({ title: e, open: t, onToggle: n, children: r, tabMode: i = false }) {
  return u.jsxs("div", {
    className: "rounded border border-violet-800/70 bg-violet-950/20 p-2",
    children: [
      u.jsxs("button", {
        type: "button",
        onClick: n,
        role: i ? "tab" : void 0,
        "aria-selected": i ? t : void 0,
        className:
          "flex w-full items-center justify-between rounded border border-violet-700 bg-violet-900/40 px-3 py-2 text-left text-sm text-violet-100 transition hover:bg-violet-900/60",
        children: [
          u.jsx("span", { children: e }),
          u.jsx("span", { className: "text-xs text-violet-300", children: t ? "−" : "+" })
        ]
      }),
      t ? u.jsx("div", { className: "mt-2", role: i ? "tabpanel" : void 0, children: r }) : null
    ]
  });
}
const bie = {
  neutral: {
    on: "border-emerald-500 bg-emerald-800/60 text-emerald-100",
    off: "border-neutral-800 bg-neutral-900 text-neutral-500 hover:bg-neutral-800"
  },
  violet: {
    on: "border-violet-400 bg-violet-700/55 text-violet-50",
    off: "border-violet-900/70 bg-violet-950/35 text-violet-300/45 hover:bg-violet-900/45"
  }
}; /* THUNDER_PITCH01: optional per-slot shift; neutral path retains original PCM and scheduler. */
/* THUNDER-HPM02-DYNAMICS01-BEGIN */
/* Neutral defaults preserve HPM01/legacy patterns. Slot microtiming is a
   fraction of this gesture's slot duration, NOT a global/grid rephase. */
/* STEMS-01: "Record stems → Multitrack" in the Master Recording panel. State lives in __XenStemRecorder; this control only starts / stops it and shows its message. */
function __XenStemRecorderControls({ masterRecording, name }) {
  /* REC-UI-02: one card. Head = what it does + the record button; then the setup as recognisable controls (segmented "Split" and
    "Tap", a switch for "also on Rec"), then the stems as coloured chips. Same state owner (__XenStemRecorder), same data-attributes. */
  const st = P.useSyncExternalStore(
    __XenStemRecorder.subscribe,
    __XenStemRecorder.snapshot,
    __XenStemRecorder.snapshot
  );
  const inst = st.setup.mode === "instruments",
    rec = st.phase === "recording",
    busy = st.phase === "starting" || st.phase === "finalizing" || st.phase === "sending",
    locked = rec || busy;
  P.useEffect(() => {
    if (st.phase !== "done" && st.phase !== "error") return;
    const t = setTimeout(() => __XenStemRecorder.reset(), 20000);
    return () => clearTimeout(t);
  }, [st.phase, st.message]);
  const fmt = (/** @type {number} */ ms) => {
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  };
  const go = () => {
    void __XenStemRecorder.start({ name }).catch(() => {});
  };
  const list = inst ? st.setup.parts : st.setup.roles,
    items = inst ? __XenStemRecorder.parts : __XenStemRecorder.roles;
  const seg = (/** @type {string} */ a, /** @type {string} */ b, /** @type {boolean} */ second) => [
    u.jsx("span", { className: "xen-seg-opt" + (second ? "" : " is-on"), children: a }, "a"),
    u.jsx("span", { className: "xen-seg-opt" + (second ? " is-on" : ""), children: b }, "b")
  ];
  return u.jsxs("div", {
    className: "xen-stems xen-rec-card" + (rec ? " is-recording" : ""),
    role: "group",
    "aria-label": "Record stems for the Multitrack",
    children: [
      u.jsxs("div", {
        className: "xen-rec-card-head",
        children: [
          u.jsxs("div", {
            className: "xen-rec-card-title",
            title:
              "Rec / Enough! records the stereo take. Stems are separate tracks in the Multitrack.",
            children: [
              u.jsx("b", { children: "Stems" }),
              u.jsx("span", { children: "separate tracks → Multitrack · up to 5 min" })
            ]
          }),
          u.jsx("button", {
            type: "button",
            "data-xen-stems-rec": "true",
            "aria-pressed": rec,
            disabled: busy || (masterRecording && !rec),
            onClick: () => (rec ? void __XenStemRecorder.stop() : go()),
            className: "xen-stems-rec" + (rec ? " is-recording" : ""),
            title:
              "Record the Live Room as separate stems for up to 5 minutes and send them to the Multitrack as new tracks. The stems are taken before the master chain; the stereo take is not affected.",
            children: rec
              ? "■ Stop stems · " + fmt(st.ms) + " / " + fmt(st.maxMs)
              : busy
                ? "Stems…"
                : "● Record stems → Multitrack"
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-stems-setup",
        "data-xen-stems-setup": "true",
        role: "group",
        "aria-label": "Stems to record",
        children: [
          u.jsxs("div", {
            className: "xen-stems-options",
            children: [
              u.jsxs("div", {
                className: "xen-rec-field",
                children: [
                  u.jsx("span", { className: "xen-rec-field-label", children: "Split" }),
                  u.jsx("button", {
                    type: "button",
                    className: "xen-seg",
                    "data-xen-stem-mode": st.setup.mode,
                    "aria-pressed": inst,
                    disabled: locked,
                    onClick: () =>
                      __XenStemRecorder.configure({ mode: inst ? "roles" : "instruments" }),
                    title: inst
                      ? "By instrument: the sound engines (particle, wave, keyboard lane, Psy Lab), Drone, Rhythm and the rest, as raw signals before the role EQ and level. Click for the four mixer roles."
                      : "By role: the four mixer roles (Instruments, Drone, Rhythm, Space). Click to split the instruments into their sound engines.",
                    children: seg("By role", "By instrument", inst)
                  })
                ]
              }),
              inst
                ? null
                : u.jsxs("div", {
                    className: "xen-rec-field",
                    children: [
                      u.jsx("span", { className: "xen-rec-field-label", children: "Tap" }),
                      u.jsx("button", {
                        type: "button",
                        className: "xen-seg",
                        "data-xen-stem-tap": st.setup.tap,
                        "aria-pressed": st.setup.tap === "before-eq",
                        disabled: locked,
                        onClick: () =>
                          __XenStemRecorder.configure({
                            tap: st.setup.tap === "before-eq" ? "after-eq" : "before-eq"
                          }),
                        title:
                          "Where the stems are taken: after the role EQ and level (default, the sum equals what enters the master chain) or before them (the raw role signal; EQ and automatic level are not in the stems).",
                        children: seg("After EQ", "Before EQ", st.setup.tap === "before-eq")
                      })
                    ]
                  }),
              u.jsxs("button", {
                type: "button",
                className: "xen-switch" + (st.setup.withTake ? " is-on" : ""),
                "data-xen-stems-withtake": st.setup.withTake ? "on" : "off",
                "aria-pressed": !!st.setup.withTake,
                disabled: locked || masterRecording,
                onClick: () => __XenStemRecorder.configure({ withTake: !st.setup.withTake }),
                title:
                  'On: the Rec / Enough! button also records the stems chosen here (up to 5 minutes); "Send to Multitrack" of that take then sends them as separate tracks. Off: Rec records only the stereo take and Send to Multitrack sends it as ONE track.',
                children: [
                  u.jsx("span", {
                    className: "xen-switch-track",
                    "aria-hidden": true,
                    children: u.jsx("i", {})
                  }),
                  u.jsx("span", {
                    children: "Rec also records stems: " + (st.setup.withTake ? "on" : "off")
                  })
                ]
              })
            ]
          }),
          u.jsx("div", {
            className: "xen-stem-chips",
            children: items.map((r) => {
              const on = list.includes(r.id);
              return u.jsxs(
                "button",
                {
                  type: "button",
                  className: "xen-stem-chip" + (on ? " is-on" : ""),
                  "data-xen-stem-role": r.id,
                  "aria-pressed": on,
                  disabled: locked,
                  title: r.hint + (on ? " - recorded" : " - not recorded"),
                  onClick: () =>
                    __XenStemRecorder.configure(
                      inst
                        ? { parts: on ? list.filter((x) => x !== r.id) : [...list, r.id] }
                        : { roles: on ? list.filter((x) => x !== r.id) : [...list, r.id] }
                    ),
                  children: [u.jsx("i", { className: "xen-stem-dot", "aria-hidden": true }), r.name]
                },
                r.id
              );
            })
          })
        ]
      }),
      inst && !locked
        ? u.jsx("div", {
            "data-xen-stems-synths": "true",
            className: "xen-stems-note",
            children: __XenStemRecorder.describe()
          })
        : null,
      st.message
        ? u.jsx("div", {
            role: "status",
            className: "xen-stems-note" + (st.phase === "error" ? " is-error" : " is-status"),
            children: st.message
          })
        : null
    ]
  });
}
function __xenHoldSlotGain(values, /** @type {number} */ index) {
  const value =
    Array.isArray(values) && values.length
      ? values[((Math.round(index) % values.length) + values.length) % values.length]
      : undefined;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(1.5, value))
    : 1;
}
function __xenHoldMicroRatio(values, /** @type {number} */ index) {
  const value =
    Array.isArray(values) && values.length
      ? values[((Math.round(index) % values.length) + values.length) % values.length]
      : undefined;
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(-0.45, Math.min(0.45, value))
    : 0;
}
function __xenHoldVolumeVector(/** @type {number[]} */ values, /** @type {number} */ count) {
  const n = Math.max(1, Math.min(256, Math.round(Number(count) || 1)));
  return Array.from({ length: n }, (_, index) => __xenHoldSlotGain(values, index));
}
function __xenHoldMicroVector(values, /** @type {number} */ count) {
  const n = Math.max(1, Math.min(256, Math.round(Number(count) || 1)));
  return Array.from({ length: n }, (_, index) => __xenHoldMicroRatio(values, index));
}
function __xenHoldSlotDueMs(/** @type {number} */ start, /** @type {number} */ index, /** @type {number} */ interval, /** @type {number[] | undefined} */ ratios) {
  const i = Math.max(0, Math.round(index));
  const delta = __xenHoldMicroRatio(ratios, i);
  return start + (i + Math.max(i === 0 ? 0 : -0.45, delta)) * interval;
}
function __xenHoldExpressive(/** @type {number[]} */ volumes, micro) {
  return (
    (Array.isArray(volumes) &&
      volumes.some((_, i) => Math.abs(__xenHoldSlotGain(volumes, i) - 1) > 1e-6)) ||
    (Array.isArray(micro) && micro.some((_, i) => Math.abs(__xenHoldMicroRatio(micro, i)) > 1e-6))
  );
}
/* THUNDER-HPM02-DYNAMICS01-END */
const __xenHoldPitchCache = new WeakMap();
function __xenHoldPitchValue(/** @type {number[]} */ values, /** @type {number} */ index) {
  if (!Array.isArray(values) || index < 0 || index >= values.length) return 0;
  const raw = values[index];
  return typeof raw === "number" && Number.isFinite(raw)
    ? Math.max(-1200, Math.min(1200, Math.round(raw * 1000) / 1000))
    : 0;
}
function __xenHoldPitchVector(values, /** @type {number} */ count) {
  const n = Math.max(1, Math.min(256, Math.round(Number(count) || 1)));
  return Array.from({ length: n }, (_, index) => __xenHoldPitchValue(values, index));
}
function __xenHoldPitchState(/** @type {number[] | undefined} */ values) {
  if (!Array.isArray(values) || !values.length) return null;
  if (__xenHoldPitchCache.has(values)) return __xenHoldPitchCache.get(values);
  let active = false;
  const ratios = values.map((_, index) => {
    const cents = __xenHoldPitchValue(values, index);
    if (cents === 0) return 1;
    active = true;
    return Math.pow(2, cents / 1200);
  });
  const first = ratios[0] ?? 1;
  const captureRatios = first === 1 ? ratios : ratios.map((r) => r / first);
  const state = active
    ? {
        ratios,
        captureRatios,
        signature: values.map((_, i) => __xenHoldPitchValue(values, i)).join(",")
      }
    : null;
  __xenHoldPitchCache.set(values, state);
  return state;
}
function __xenHoldPitchHz(hz, /** @type {number[] | undefined} */ values, /** @type {number} */ index) {
  if (!Number.isFinite(hz) || !Array.isArray(values) || !values.length) return hz;
  const cents = __xenHoldPitchValue(values, index % values.length);
  return cents === 0 ? hz : hz * (__xenHoldPitchState(values)?.ratios[index % values.length] ?? 1);
}
function __xenHoldPitchStateHz(hz, state, /** @type {number} */ index) {
  return state ? hz * (state.ratios[index % state.ratios.length] ?? 1) : hz;
}
/* THUNDER_PITCH02: fretless JI references and slot-native pitch witness. */
/* PITCH04: only in-app context menus are meaningful; never expose browser-native actions
   such as Print, Save As, Reload or Inspect on the XenSonar application surface.
   Use preventDefault only: existing app-specific right-click handlers must still run. */
if (typeof document !== "undefined" && !window.__xenNativeContextMenuGuardV4) {
  window.__xenNativeContextMenuGuardV4 = true;
  document.addEventListener(
    "contextmenu",
    (event) => {
      if (event.target?.closest?.("#root,[data-xen-hold-pitch-popup]")) event.preventDefault();
    },
    true
  );
}
/* PITCH03: named reference marks, but the names are visible only while hovering a mark. */
/** @type {readonly [ratio: string, value: number, name: string][]} */
const __xenHoldPitchJIRatios = Object.freeze([
  ["16/15", 16 / 15, "Minor second"],
  ["9/8", 9 / 8, "Major second"],
  ["6/5", 6 / 5, "Minor third"],
  ["5/4", 5 / 4, "Major third"],
  ["4/3", 4 / 3, "Perfect fourth"],
  ["45/32", 45 / 32, "Augmented fourth (tritone)"],
  ["3/2", 3 / 2, "Perfect fifth"],
  ["8/5", 8 / 5, "Minor sixth"],
  ["5/3", 5 / 3, "Major sixth"],
  ["9/5", 9 / 5, "Minor seventh"],
  ["15/8", 15 / 8, "Major seventh"],
  ["2/1", 2 / 1, "Octave"]
]);
const __xenHoldPitchJITicks = Object.freeze([
  { cents: 0, ratio: "1/1", name: "Unison (root)" },
  ...__xenHoldPitchJIRatios.flatMap(([ratio, value, name]) => {
    const cents = 1200 * Math.log2(value);
    const [numerator, denominator] = ratio.split("/");
    return [
      { cents, ratio, name },
      { cents: -cents, ratio: denominator + "/" + numerator, name: name + " descending" }
    ];
  })
]);
/* HOLD-PLAYHEAD: the slot of the figure that was played last (set once per delivered pulse by the Hold scheduler: plain assignments). The Hold panel reads it to give the slot card a golden border and sleeps its rAF between pulses. */
const __xenHoldPlayheadListeners = new Set();
const __XenHoldPlayhead = {
  lane: "",
  slot: -1,
  slots: 0,
  plan: false,
  at: 0,
  gap: 450,
  serial: 0,
  subscribe(fn) {
    __xenHoldPlayheadListeners.add(fn);
    return () => __xenHoldPlayheadListeners.delete(fn);
  },
  notify() {
    if (!__xenHoldPlayheadListeners.size) return;
    for (const fn of __xenHoldPlayheadListeners)
      try {
        fn();
      } catch {}
  }
};
function __xenHoldPitchTickText(tick) {
  return (
    tick.ratio +
    " · " +
    tick.name +
    " · " +
    (tick.cents > 0 ? "+" : "") +
    Math.round(tick.cents) +
    " cents"
  );
}
function __xenHoldPitchVisualPct(/** @type {number} */ cents) {
  const safe = Number.isFinite(cents) ? Math.max(-1200, Math.min(1200, cents)) : 0;
  return 50 - safe / 24;
}
function __xenHoldPitchPointerCents(rect, /** @type {number} */ y) {
  if (!rect || !Number.isFinite(rect.height) || rect.height <= 0 || !Number.isFinite(y)) return 0;
  return Math.round(
    Math.max(-1200, Math.min(1200, (1200 * (rect.top + rect.height / 2 - y)) / (rect.height / 2)))
  );
}
/* One slot face for the Main Room cards and the Hold Pattern Studio: slot number over a red pitch line.
   The line sits at the slot's pitch inside the card (+1 period-octave = top edge, -1 = bottom edge, 0 = middle). */
function __xenHoldPitchSlotFace(/** @type {number} */ index, /** @type {number} */ cents) {
  return u.jsxs(P.Fragment, {
    children: [
      u.jsx("span", {
        className: "xen-hold-pitch-preview",
        "aria-hidden": "true",
        style: { top: __xenHoldPitchVisualPct(cents) + "%" }
      }),
      u.jsx("span", { className: "xen-hold-slot-number", children: index + 1 })
    ]
  });
}
function iT({
  label: e,
  steps: t,
  tone: n = "neutral",
  maxColumns: r = 16,
  onChange: a,
  pitches: Q,
  onPitchChange: W
}) {
  const o = __XenTs_rootFollowRaster.readSteps(t, t.length || 1),
    i = bie[n],
    s = Math.min(r, Math.max(1, o.length)),
    l = o.length <= 4 ? "h-8" : o.length <= 8 ? "h-7" : "h-6";
  const [popup, setPopup] = P.useState(null);
  const [hoveredTick, setHoveredTick] = P.useState(null);
  const dragPointer = P.useRef(/** @type {number | null} */ (null));
  const gridRef =
    P.useRef(
      null
    ); /* PITCH05: quick tuning - a left click on ANOTHER slot of this ruler while one is open opens that slot's ruler at once */
  const skipSlotClick = P.useRef(false);
  const pitchesRef = P.useRef(Q);
  pitchesRef.current = Q;
  P.useEffect(() => {
    if (!popup) return;
    const close = (ev) => {
      if (
        ev.button === 0 &&
        !ev.target.closest?.("[data-xen-hold-pitch-popup]") &&
        !gridRef.current?.contains(ev.target)
      )
        setPopup(null);
    };
    const key = (/** @type {KeyboardEvent} */ ev) => {
      if (ev.key === "Escape") setPopup(null);
    };
    const hide = () => {
      setPopup(null);
      setHoveredTick(null);
    };
    // PITCH04: while this ruler is open, any in-app right click resets this active slot.
    // Capture prevents other context-menu handlers from changing a different slot.
    const resetOnContextMenu = (/** @type {Xen.FieldInput} */ ev) => {
      if (!ev.target.closest?.("#root,[data-xen-hold-pitch-popup]")) return;
      /* PITCH05: a right click on ANOTHER slot of this row opens that slot's ruler (its own handler) and leaves the tuning of this one alone;
      on the open slot itself, on its ruler or anywhere else it still resets this slot to 0 */
      const hit =
        gridRef.current && !ev.target.closest?.("[data-xen-hold-pitch-popup]")
          ? ev.target.closest?.("button")
          : null;
      if (hit && gridRef.current.contains(hit)) {
        const at = [...gridRef.current.children].indexOf(hit);
        if (at >= 0 && at !== popup.index) return;
      }
      ev.preventDefault();
      ev.stopImmediatePropagation();
      setCents(popup.index, 0);
      setHoveredTick(null);
    };
    window.addEventListener("contextmenu", resetOnContextMenu, true);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("contextmenu", resetOnContextMenu, true);
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
      dragPointer.current = null;
    };
  }, [popup]);
  const setCents = (/** @type {number} */ index, /** @type {number} */ value) => {
    if (!W) return;
    const cents = Math.max(-1200, Math.min(1200, Math.round(value)));
    const old = __xenHoldPitchValue(pitchesRef.current, index);
    if (old === cents) return;
    const next = __xenHoldPitchVector(pitchesRef.current, o.length);
    next[index] = cents;
    pitchesRef.current = next;
    W(next);
  };
  const showPitch = (/** @type {Xen.FieldInput} */ event, /** @type {number} */ index) => {
    if (!W) return;
    event.preventDefault();
    event.stopPropagation();
    const zone = event.currentTarget.closest(".xen-mainroom-hold-zone")?.getBoundingClientRect();
    const button = event.currentTarget.getBoundingClientRect();
    const vh = window.innerHeight,
      vw = window.innerWidth;
    const centerY = button.top + button.height / 2;
    const possibleArm = Math.min(centerY - 8, vh - centerY - 8);
    const arm = Math.max(14, Math.min(Math.max(100, zone?.height ?? 200), possibleArm));
    const left = Math.max(4, Math.min(vw - button.width - 4, button.left));
    dragPointer.current = null;
    setHoveredTick(null);
    setPopup({
      index,
      centerY,
      left,
      top: centerY - arm,
      height: arm * 2,
      width: button.width,
      slotHeight: button.height,
      tooltipSide: left + button.width + 240 < vw ? "right" : "left"
    });
  };
  const current = popup ? __xenHoldPitchValue(Q, popup.index) : 0;
  const move = (/** @type {Xen.MouseInput} */ ev) =>
    setCents(
      popup.index,
      __xenHoldPitchPointerCents(ev.currentTarget.getBoundingClientRect(), ev.clientY)
    );
  return u.jsxs(P.Fragment, {
    children: [
      u.jsx("div", {
        ref: gridRef,
        "data-xensonar-shared-segment-pattern-grid": "true",
        className:
          "grid min-w-0 max-w-full gap-1 rounded border border-neutral-800 bg-neutral-950/60 p-2",
        style: { gridTemplateColumns: `repeat(${s}, minmax(0, 1fr))` },
        children: o.map((c, d) =>
          u.jsx(
            "button",
            {
              type: "button",
              onPointerDown: (ev) => {
                if (popup && ev.button === 0) {
                  skipSlotClick.current = true;
                  if (W && popup.index !== d)
                    showPitch(
                      ev,
                      d
                    ); /* the value of the slot just tuned stays; the next slot's ruler opens */
                  else {
                    setPopup(null);
                    setHoveredTick(null);
                  }
                  window.setTimeout(() => {
                    skipSlotClick.current = false;
                  }, 350);
                }
              },
              onClick: () => {
                if (skipSlotClick.current) {
                  skipSlotClick.current = false;
                  return;
                }
                if (popup) {
                  setPopup(null);
                  setHoveredTick(null);
                  return;
                }
                const p = o.map((f, b) => (b === d ? (f === 0 ? 1 : 0) : f));
                a(p);
              },
              onContextMenu: W
                ? (event) => {
                    if (popup?.index === d) {
                      event.preventDefault();
                      event.stopPropagation();
                      setCents(d, 0);
                      setHoveredTick(null);
                    } else showPitch(event, d);
                  }
                : undefined,
              className: `${l} rounded border text-center text-[10px] leading-none transition flex items-center justify-center ${c !== 0 ? i.on : i.off} ${W ? "xen-hold-pitch-slot" : ""}`,
              "aria-label": `${e} segment ${d + 1}: ${c !== 0 ? "on" : "off"}`,
              title: `Segment ${d + 1} ${c !== 0 ? "deactivate" : "activate"}${W ? " · Right-click: fretless ±1 octave" : ""}`,
              children: W ? __xenHoldPitchSlotFace(d, __xenHoldPitchValue(Q, d)) : d + 1
            },
            `${e}-${o.length}-${d}`
          )
        )
      }),
      popup &&
        W &&
        typeof document !== "undefined" &&
        ao.createPortal(
          u.jsxs("div", {
            "data-xen-hold-pitch-popup": "true",
            className: "xen-thunder-pitch-slider",
            role: "slider",
            tabIndex: 0,
            "aria-orientation": "vertical",
            "aria-valuemin": -1200,
            "aria-valuemax": 1200,
            "aria-valuenow": current,
            "aria-valuetext": `${current === 0 ? "Original pitch" : (current > 0 ? "+" : "") + current + " cents"}`,
            "aria-label": `${e} Slot ${popup.index + 1} fretless pitch ±1 octave`,
            style: {
              position: "fixed",
              zIndex: 20000,
              left: popup.left,
              top: popup.top,
              height: popup.height,
              width: popup.width
            },
            onContextMenu: (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              setCents(popup.index, 0);
              setHoveredTick(null);
            },
            onPointerDown: (ev) => {
              if (ev.button !== 0) return;
              ev.preventDefault();
              ev.stopPropagation();
              setHoveredTick(null);
              dragPointer.current = ev.pointerId;
              ev.currentTarget.setPointerCapture?.(ev.pointerId);
              move(ev);
            },
            onPointerMove: (ev) => {
              if (dragPointer.current === ev.pointerId) move(ev);
            },
            onPointerUp: (ev) => {
              if (dragPointer.current !== ev.pointerId) return;
              move(ev);
              dragPointer.current = null;
              if (ev.currentTarget.hasPointerCapture?.(ev.pointerId))
                ev.currentTarget.releasePointerCapture(ev.pointerId);
            },
            onPointerCancel: (ev) => {
              if (dragPointer.current === ev.pointerId) dragPointer.current = null;
            },
            onKeyDown: (ev) => {
              const step = ev.shiftKey ? 1 : 5;
              const delta = {
                ArrowUp: step,
                ArrowRight: step,
                ArrowDown: -step,
                ArrowLeft: -step,
                PageUp: 100,
                PageDown: -100
              };
              if (Object.hasOwn(delta, ev.key)) {
                ev.preventDefault();
                ev.stopPropagation();
                setCents(popup.index, current + delta[ev.key]);
              } else if (ev.key === "Home" || ev.key === "End") {
                ev.preventDefault();
                ev.stopPropagation();
                setCents(popup.index, ev.key === "Home" ? -1200 : 1200);
              }
            },
            children: [
              u.jsx("div", { className: "xen-hold-pitch-rail", "aria-hidden": "true" }),
              ...__xenHoldPitchJITicks.map((tick, index) =>
                u.jsx(
                  "span",
                  {
                    "data-xen-ji-tick": tick.ratio,
                    className: "xen-hold-pitch-tick" + (tick.cents === 0 ? " is-root" : ""),
                    style: { top: __xenHoldPitchVisualPct(tick.cents) + "%" },
                    onPointerEnter: (ev) => {
                      if (ev.pointerType === "mouse" && dragPointer.current === null)
                        setHoveredTick(index);
                    },
                    onPointerLeave: () =>
                      setHoveredTick((previous) => (previous === index ? null : previous)),
                    "aria-hidden": "true"
                  },
                  "ji-" + index
                )
              ),
              u.jsx("span", {
                className: "xen-hold-pitch-center " + (o[popup.index] !== 0 ? "is-on" : "is-off"),
                style: { height: popup.slotHeight },
                children: __xenHoldPitchSlotFace(popup.index, current)
              }),
              u.jsx("span", {
                className: "xen-hold-pitch-thumb",
                style: { top: __xenHoldPitchVisualPct(current) + "%" },
                "aria-hidden": "true"
              }),
              hoveredTick !== null &&
                dragPointer.current === null &&
                u.jsx("span", {
                  "data-xen-ji-tooltip": "true",
                  className: "xen-hold-pitch-tooltip",
                  role: "tooltip",
                  style: {
                    top:
                      Math.max(
                        5,
                        Math.min(
                          95,
                          __xenHoldPitchVisualPct(__xenHoldPitchJITicks[hoveredTick].cents)
                        )
                      ) + "%",
                    [popup.tooltipSide === "left" ? "right" : "left"]: "calc(100% + 10px)"
                  },
                  children: __xenHoldPitchTickText(__xenHoldPitchJITicks[hoveredTick])
                })
            ]
          }),
          document.body
        )
    ]
  });
}
function yie({
  currentMode: e,
  currentCustomSteps: t,
  open: n,
  onToggle: r,
  onSelectMode: a,
  onChangeCustomSteps: o
}) {
  const [i, s] = P.useState(e),
    [l, c] = P.useState(Sy(t));
  (P.useEffect(() => {
    s(e);
  }, [e]),
    P.useEffect(() => {
      c(Sy(t));
    }, [t]));
  const d = P.useMemo(() => pie(i, l), [i, l]);
  return u.jsx(X6, {
    title: "Mute Pattern · 16 Steps",
    open: n,
    onToggle: r,
    children: u.jsxs("div", {
      className: "flex flex-col gap-2",
      children: [
        u.jsx("div", {
          className: "grid grid-cols-2 gap-2 sm:grid-cols-3",
          children: cie.map((p) => {
            const f = d.mode === p.mode;
            return u.jsx(
              "button",
              {
                type: "button",
                onClick: () => {
                  (s(p.mode), p.mode !== "Custom" && c($6(p.mode)), a(p.mode));
                },
                className: `rounded border px-2 py-2 text-xs transition ${f ? "border-violet-400 bg-violet-700/40 text-violet-100" : "border-neutral-700 bg-neutral-950 text-neutral-300 hover:bg-neutral-900"}`,
                title: p.description,
                children: p.label
              },
              p.mode
            );
          })
        }),
        u.jsxs("div", {
          className: "flex items-center justify-between text-[11px] text-neutral-400",
          children: [
            u.jsx("span", { children: "16-Step Grid" }),
            u.jsx("span", { children: d.subdivisionLabel })
          ]
        }),
        u.jsx(iT, {
          label: "Drone Rhythm",
          steps: d.steps,
          tone: "neutral",
          maxColumns: 8,
          onChange: (p) => {
            const f = Sy(p);
            (s("Custom"), c(f), o(f), a("Custom"));
          }
        })
      ]
    })
  });
}
