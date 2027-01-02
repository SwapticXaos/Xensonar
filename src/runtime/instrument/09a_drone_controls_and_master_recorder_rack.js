// Split from src/runtime/instrument/09_monitoring_and_manual_patterns.js: drone voice/anchor/wobble controls, grid workbench host, and master recorder rack.
const Sie = [
  { key: "drone", label: "Drone" },
  { key: "particles", label: "Particles" },
  { key: "waves", label: "Wave Starter" },
  { key: "myzel", label: "Mycelium" }
]; /* The main-room Drone uses the existing preset owner and all legacy sounds. */
const __DroneVoiceChoices = [
  { value: "dark_sub", label: "Dark Sub · Refucktor" },
  { value: "ethereal_halo", label: "Ethereal Halo · Refucktor" },
  ...dg.filter((item) => !["dark_sub", "ethereal_halo"].includes(item.value))
];
function __DroneVoiceChoice({ preset, onChange }) {
  const pilot = __DroneVoiceChoices.some((v) => v.value === preset);
  return u.jsxs("label", {
    "data-drone-voice": "true",
    className: "block text-xs text-violet-200",
    children: [
      u.jsx("span", { className: "mb-1 block", children: "Sound body" }),
      u.jsxs("select", {
        "aria-label": "Drone sound",
        value: preset,
        onChange: (event) => onChange(event.target.value),
        className: "w-full border border-violet-800 bg-neutral-950 p-2 text-sm text-violet-100",
        children: [
          ...__DroneVoiceChoices.map((item) =>
            u.jsx("option", { value: item.value, children: item.label }, item.value)
          ),
          !pilot
            ? u.jsx("option", { value: preset, children: "Existing Project · " + preset })
            : null
        ]
      })
    ]
  });
}
function __XenDroneAnchorControls(/** @type {Xen.LiveControls} */ { params, update }) {
  const hz = Math.max(
    27.5,
    Math.min(110, Number.isFinite(params.droneFixedHz) ? params.droneFixedHz : 55)
  );
  const snapped = __xenDroneTargetHz(params);
  const position = Math.log2(hz / 27.5) / 2;
  return u.jsxs("div", {
    className: "rounded border border-violet-900/70 bg-neutral-950/70 p-3",
    children: [
      u.jsxs("div", {
        className: "mb-2 flex items-center justify-between gap-2",
        children: [
          u.jsx("span", {
            className: "text-xs font-semibold text-violet-200",
            children: "Root frequency · 2 bass octaves"
          }),
          u.jsxs("output", {
            "aria-label": "Drone active frequency",
            className: "text-xs tabular-nums text-violet-100",
            children: [snapped.toFixed(2), " Hz"]
          })
        ]
      }),
      u.jsx(__XenRange, {
        type: "range",
        min: 0,
        max: 1,
        step: 0.001,
        value: position,
        "aria-label": "Drone root frequency",
        onChange: (event) =>
          update({ droneFixedHz: 27.5 * Math.pow(4, Number(event.target.value)) }),
        className: "w-full cursor-pointer",
        style: { accentColor: "#b69de8" }
      }),
      u.jsxs("div", {
        className: "mt-2 flex items-center justify-between gap-3",
        children: [
          u.jsx("span", {
            className: "text-[10px] text-neutral-500",
            children: "27,5 Hz                                  110 Hz"
          }),
          u.jsxs("label", {
            className: "flex cursor-pointer items-center gap-2 text-xs text-neutral-300",
            children: [
              u.jsx("input", {
                type: "checkbox",
                "aria-label": "Snap to Grid",
                checked: !!params.droneSnapToGrid,
                onChange: (event) => update({ droneSnapToGrid: event.target.checked }),
                style: { accentColor: "#b69de8" }
              }),
              u.jsx("span", { children: "Snap to Grid" })
            ]
          })
        ]
      }),
      u.jsx("p", {
        className: "mt-2 text-[10px] leading-snug text-neutral-500",
        children: params.droneSnapToGrid
          ? "Next note in the current grid · knob position stays independent"
          : "Free-floating · cursor follow only when enabled"
      })
    ]
  });
}

function __XenDroneStepWobbleEditor({ steps, update }) {
  const labels = ["·", "S", "C", "↑", "G"];
  const names = ["Neutral", "Smooth Dip", "Chop", "Riser", "Double Growl"];
  const values = Array.from({ length: 16 }, (_, i) =>
    Math.max(0, Math.min(4, Number(steps?.[i]) || 0))
  );
  return u.jsxs("div", {
    className: "rounded border border-violet-900/70 p-2",
    children: [
      u.jsx("p", {
        className: "mb-2 text-[10px] text-violet-200",
        children: "Wobble curves per step · click to cycle · independent of the mute grid"
      }),
      u.jsx("div", {
        className: "grid gap-1",
        style: { gridTemplateColumns: "repeat(8,minmax(0,1fr))" },
        children: values.map((v, i) =>
          u.jsxs(
            "button",
            {
              type: "button",
              "aria-label": `Wobble Step ${i + 1}: ${names[v]}`,
              title: `Step ${i + 1}: ${names[v]}`,
              onClick: () => update(values.map((x, j) => (j === i ? (x + 1) % 5 : x))),
              className: `min-w-0 rounded border py-1 text-xs ${v ? "border-violet-400 bg-violet-800/50 text-violet-100" : "border-neutral-800 bg-neutral-950 text-neutral-500"}`,
              children: [
                u.jsx("span", { className: "block text-[9px] opacity-60", children: i + 1 }),
                u.jsx("span", { className: "block font-semibold", children: labels[v] })
              ]
            },
            i
          )
        )
      }),
      u.jsx("p", {
        className: "mt-2 text-[9px] text-neutral-500",
        children: "· Neutral  · S Smooth Dip  · C Chop  · ↑ Riser  · G Double Growl"
      })
    ]
  });
}

function __XenLegacyDroneControls(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  onDronePresetChange: __chooseDrone,
  nParamsUI: e,
  droneVolume: t,
  setDroneVolume: n,
  onDroneTimbreChange: r,
  updateNParams: a,
  transientDriveUi: o,
  updateTransientDriveSource: i,
  myzelEnabled: s,
  myzelStep16ths: l,
  toggleMyzelEnabled: c,
  setMyzelStep16ths: d,
  droneEditorOpen: p,
  setDroneEditorOpen: f
}) {
  return u.jsxs("div", {
    className: "flex flex-col gap-3 border border-neutral-800 bg-neutral-900/50 p-4",
    children: [
      u.jsx("h3", {
        className:
          "mb-1 border-b border-neutral-800 pb-1 text-[10px] uppercase tracking-widest text-neutral-500",
        children: "Drone · Accompaniment · Drive"
      }),
      u.jsx(__DroneVoiceChoice, { preset: e.dronePreset, onChange: __chooseDrone }),
      u.jsxs("label", {
        className: "flex items-center gap-2 text-xs text-violet-200",
        children: [
          u.jsx("input", {
            type: "checkbox",
            "aria-label": "Drone On",
            checked: e.droneEnabled === true,
            onChange: (ev) => a({ droneEnabled: ev.target.checked })
          }),
          u.jsx("span", { children: e.droneEnabled === true ? "Drone On" : "Drone Off" })
        ]
      }),
      u.jsxs("div", {
        children: [
          u.jsxs("label", {
            className: "mb-1 block text-xs text-neutral-400",
            children: ["Master Volume:", (t * 100).toFixed(0), "%"]
          }),
          u.jsx(__XenRange, {
            type: "range",
            min: "0",
            max: "1",
            step: "0.01",
            value: t,
            onChange: (b) => n(parseFloat(b.target.value)),
            className: "w-full cursor-pointer"
          })
        ]
      }),
      u.jsxs("div", {
        children: [
          u.jsxs("label", {
            className: "mb-1 block text-xs text-neutral-400",
            children: ["Drone Timbre:", (e.droneTimbre * 100).toFixed(0), "%"]
          }),
          u.jsx(__XenRange, {
            type: "range",
            min: "0",
            max: "1",
            step: "0.01",
            value: e.droneTimbre,
            onChange: (b) => r(parseFloat(b.target.value)),
            className: "w-full cursor-pointer"
          })
        ]
      }),
      u.jsxs("div", {
        className: "grid grid-cols-2 gap-2",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Vibrato"
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.droneVibrato,
                onChange: (b) => a({ droneVibrato: parseFloat(b.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Flanger"
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.droneFlanger,
                onChange: (b) => a({ droneFlanger: parseFloat(b.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "grid grid-cols-2 gap-2",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Drive Insert"
              }),
              u.jsxs("label", {
                className: "mb-1 flex cursor-pointer items-center gap-2 text-sm text-neutral-300",
                children: [
                  u.jsx("input", {
                    type: "checkbox",
                    checked: !!e.droneDriveOn,
                    onChange: (b) => a({ droneDriveOn: b.target.checked })
                  }),
                  u.jsx("span", {
                    className: "text-xs text-neutral-400",
                    children: e.droneDriveOn ? "On" : "Off"
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsxs("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: ["Drive: ", ((e.droneDriveAmount ?? 0.36) * 100).toFixed(0), "%"]
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.droneDriveAmount ?? 0.36,
                onChange: (b) => a({ droneDriveAmount: parseFloat(b.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "grid grid-cols-3 gap-2",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Tone"
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.droneDriveTone ?? 0.56,
                onChange: (b) => a({ droneDriveTone: parseFloat(b.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("label", { className: "mb-1 block text-xs text-neutral-400", children: "Mix" }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0",
                max: "1",
                step: "0.01",
                value: e.droneDriveMix ?? 0.48,
                onChange: (b) => a({ droneDriveMix: parseFloat(b.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Output"
              }),
              u.jsx(__XenRange, {
                type: "range",
                min: "0.3",
                max: "1.2",
                step: "0.01",
                value: e.droneDriveOutput ?? 0.9,
                onChange: (b) => a({ droneDriveOutput: parseFloat(b.target.value) }),
                className: "w-full cursor-pointer"
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        className: "rounded border border-neutral-800 bg-neutral-950/40 p-2",
        children: [
          u.jsx("div", {
            className: "mb-2 text-[10px] uppercase tracking-widest text-neutral-500",
            children: "Drive Sources"
          }),
          u.jsx("div", {
            className: "grid grid-cols-2 gap-2",
            children: Sie.map(({ key: b, label: g }) => {
              const y = o[b];
              return u.jsxs(
                "div",
                {
                  className: "rounded border border-neutral-800 bg-neutral-950/50 p-2",
                  children: [
                    u.jsxs("label", {
                      className: "mb-1 flex items-center gap-2 text-xs text-neutral-300",
                      children: [
                        u.jsx("input", {
                          type: "checkbox",
                          checked: y.enabled,
                          onChange: (x) => i(b, { enabled: x.target.checked })
                        }),
                        u.jsx("span", { children: g }),
                        u.jsxs("span", {
                          className: "ml-auto text-[10px] text-neutral-500",
                          children: [(y.send * 100).toFixed(0), "%"]
                        })
                      ]
                    }),
                    u.jsx(__XenRange, {
                      type: "range",
                      min: "0",
                      max: "1",
                      step: "0.01",
                      value: y.send,
                      onChange: (x) => i(b, { send: parseFloat(x.target.value) }),
                      className: "w-full cursor-pointer"
                    })
                  ]
                },
                b
              );
            })
          })
        ]
      }),
      u.jsxs("div", {
        className: "flex flex-col gap-2",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Drone Rhythm (Gate)"
              }),
              u.jsxs("select", {
                value: e.droneRhythm,
                onChange: (b) => a({ droneRhythm: b.target.value }),
                className:
                  "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
                children: [
                  u.jsx("option", { value: "Off", children: "Off (continuous)" }),
                  u.jsx("option", { value: "Puls 1/4", children: "Slow Pulse (1/4)" }),
                  u.jsx("option", { value: "Puls 1/8", children: "Driving Pulse (1/8)" }),
                  u.jsx("option", { value: "Puls 1/16", children: "Stutter (1/16)" }),
                  u.jsx("option", { value: "Synkope", children: "Syncopation (Pattern)" }),
                  u.jsx("option", { value: "Custom", children: "Custom (16 Step)" })
                ]
              })
            ]
          }),
          u.jsx(yie, {
            currentMode: e.droneRhythm,
            currentCustomSteps: e.droneRhythmCustomSteps ?? [
              1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0
            ],
            open: p,
            onToggle: () => f((b) => !b),
            onSelectMode: (b) => a({ droneRhythm: b }),
            onChangeCustomSteps: (b) => a({ droneRhythmCustomSteps: b, droneRhythm: "Custom" })
          })
        ]
      }),
      u.jsxs("div", {
        className: "grid grid-cols-2 gap-2",
        children: [
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Mycelium / Living Room (shared)"
              }),
              u.jsx("button", {
                onClick: c,
                className: `w-full border px-3 py-2 text-sm ${s ? "border-amber-500 bg-amber-900 text-amber-100" : "border-neutral-700 text-neutral-200 hover:bg-neutral-900"}`,
                children: s ? "Disable Mycelium" : "Enable Mycelium"
              })
            ]
          }),
          u.jsxs("div", {
            children: [
              u.jsx("label", {
                className: "mb-1 block text-xs text-neutral-400",
                children: "Mycelium Beat"
              }),
              u.jsx("select", {
                value: String(l),
                onChange: (b) => d(parseInt(b.target.value, 10)),
                className:
                  "w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",
                children: Array.from({ length: 9 }, (b, g) => g + 1).map((b) =>
                  u.jsxs("option", { value: b, children: [b, " / 16"] }, b)
                )
              })
            ]
          })
        ]
      })
    ]
  });
}

function vie(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ {
  onDronePresetChange: __chooseDrone,
  nParamsUI: e,
  droneVolume: t,
  setDroneVolume: n,
  onDroneTimbreChange: r,
  updateNParams: a,
  transientDriveUi: o,
  updateTransientDriveSource: i,
  myzelEnabled: s,
  myzelStep16ths: l,
  toggleMyzelEnabled: c,
  setMyzelStep16ths: d
}) {
  const [workbenchOpen, setWorkbenchOpen] = P.useState(false);
  if (!__xenDroneIsPilot(e.dronePreset))
    return u.jsx(__XenLegacyDroneControls, {
      onDronePresetChange: __chooseDrone,
      nParamsUI: e,
      droneVolume: t,
      setDroneVolume: n,
      onDroneTimbreChange: r,
      updateNParams: a,
      transientDriveUi: o,
      updateTransientDriveSource: i,
      myzelEnabled: s,
      myzelStep16ths: l,
      toggleMyzelEnabled: c,
      setMyzelStep16ths: d,
      droneEditorOpen: workbenchOpen,
      setDroneEditorOpen: setWorkbenchOpen
    });
  const slider = (/** @type {string} */ label, /** @type {number} */ value, change) =>
    u.jsxs("label", {
      className: "block text-xs text-neutral-300",
      children: [
        u.jsxs("span", {
          className: "mb-1 flex justify-between gap-1",
          children: [
            label,
            u.jsxs("span", {
              className: "text-neutral-500 tabular-nums",
              children: [(value * 100).toFixed(0), "%"]
            })
          ]
        }),
        u.jsx(__XenRange, {
          type: "range",
          min: 0,
          max: 1,
          step: 0.01,
          value,
          onChange: (ev) => change(Number(ev.target.value)),
          className: "w-full cursor-pointer",
          style: { accentColor: "#ae95dd" }
        })
      ]
    });
  return u.jsxs("section", {
    "data-xen-drone-pilot": "refucktor",
    className: "flex flex-col gap-3 border border-violet-900/70 bg-neutral-900/60 p-4",
    children: [
      u.jsxs("div", {
        className: "border-b border-violet-900/70 pb-2",
        children: [
          u.jsx("h3", {
            className: "text-[11px] font-semibold uppercase tracking-widest text-violet-200",
            children: "◉ Drone · Dark Ambient"
          }),
          u.jsx("p", {
            className: "mt-1 text-[10px] text-neutral-500",
            children: "Original Refucktor · free root frequency · Cursor optional · Drone Workbench"
          })
        ]
      }),
      u.jsx(__DroneVoiceChoice, { preset: e.dronePreset, onChange: __chooseDrone }),
      u.jsxs("label", {
        className: "flex items-center gap-2 text-xs text-violet-200",
        children: [
          u.jsx("input", {
            type: "checkbox",
            "aria-label": "Drone On",
            checked: e.droneEnabled === true,
            onChange: (ev) => a({ droneEnabled: ev.target.checked })
          }),
          u.jsx("span", { children: e.droneEnabled === true ? "Drone On" : "Drone Off" })
        ]
      }),
      u.jsx(__XenDroneAnchorControls, { params: e, update: a }),
      slider("Volume", t, n),
      slider("Filter coloration", e.droneTimbre, r),
      slider("Refucktor Hover · 0.11 Hz", e.droneVibrato, (v) => a({ droneVibrato: v })),
      u.jsxs("div", {
        className: "grid grid-cols-2 gap-3",
        children: [
          slider("Original-Echo", e.droneRefucktorEcho ?? 0.24, (v) =>
            a({ droneRefucktorEcho: v })
          ),
          slider("Echo-Feedback", e.droneRefucktorFeedback ?? 0.32, (v) =>
            a({ droneRefucktorFeedback: v })
          )
        ]
      }),
      u.jsx(X6, {
        title: "Drone Workbench · Rhythm & Wobble",
        open: workbenchOpen,
        onToggle: () => setWorkbenchOpen((v) => !v),
        children: u.jsxs("div", {
          className: "mt-2 flex flex-col gap-3",
          children: [
            u.jsx("p", {
              className: "text-[10px] text-violet-300",
              children:
                "Independent mute pattern · 16 steps · separate from Root Follow, Beat, and Bass."
            }),
            u.jsx(yie, {
              currentMode: e.droneRhythm || "Off",
              currentCustomSteps: e.droneRhythmCustomSteps,
              open: true,
              onToggle: () => {},
              onSelectMode: (mode) => a({ droneRhythm: mode }),
              onChangeCustomSteps: (steps) => a({ droneRhythmCustomSteps: steps })
            }),
            u.jsx(__XenDroneStepWobbleEditor, {
              steps: e.droneStepWobbleShapes,
              update: (steps) => a({ droneStepWobbleShapes: steps })
            }),
            u.jsxs("label", {
              className: "flex items-center gap-2 text-xs text-violet-200",
              children: [
                u.jsx("input", {
                  type: "checkbox",
                  "aria-label": "Drone Cursor Follow",
                  checked: !!e.droneCursorFollow,
                  onChange: (ev) => a({ droneCursorFollow: ev.target.checked })
                }),
                u.jsx("span", { children: "Cursor Follow · optional" })
              ]
            }),
            e.droneCursorFollow
              ? slider("Cursor-Spanne", e.droneCursorAmount ?? 0.5, (value) =>
                  a({ droneCursorAmount: value })
                )
              : null,
            u.jsx("div", {
              className:
                "border-t border-violet-950 pt-2 text-[11px] font-semibold text-violet-200",
              children: "Dub / Wobble · filter-driven bass modulation"
            }),
            u.jsxs("div", {
              className: "grid grid-cols-2 gap-2",
              children: [
                u.jsxs("label", {
                  className: "text-xs text-neutral-300",
                  children: [
                    u.jsx("span", { children: "Wobble Curve" }),
                    u.jsx("select", {
                      "aria-label": "Drone Wobble Curve",
                      value: e.droneWobbleShape || "Sine",
                      onChange: (ev) => a({ droneWobbleShape: ev.target.value }),
                      className: "w-full mt-1 rounded border border-violet-900 bg-neutral-950 p-2",
                      children: ["Sine", "Triangle", "Square", "Saw Down", "Growl"].map((shape) =>
                        u.jsx("option", { value: shape, children: shape }, shape)
                      )
                    })
                  ]
                }),
                u.jsxs("label", {
                  className: "text-xs text-neutral-300",
                  children: [
                    u.jsx("span", { children: "Wobble-Rate" }),
                    u.jsx("select", {
                      "aria-label": "Drone Wobble Rate",
                      value: e.droneWobbleRate || "1/8",
                      onChange: (ev) => a({ droneWobbleRate: ev.target.value }),
                      className: "w-full mt-1 rounded border border-violet-900 bg-neutral-950 p-2",
                      children: ["1/4", "1/8", "1/8T", "1/16", "1/32"].map((rate) =>
                        u.jsx("option", { value: rate, children: rate }, rate)
                      )
                    })
                  ]
                })
              ]
            }),
            slider("Wobble Depth", e.droneWobbleDepth ?? 0, (value) =>
              a({ droneWobbleDepth: value })
            ),
            slider("Dub Drive · saturation", e.droneDubDrive ?? 0, (value) =>
              a({ droneDubDrive: value })
            ),
            slider("Space Flanger", e.droneFlanger ?? 0, (value) => a({ droneFlanger: value })),
            u.jsx("p", {
              className: "text-[10px] text-neutral-500",
              children:
                "Wobble modulates the original Refucktor filter through its own AudioNode LFO. Drive precedes the legacy echo; at 0%, the original sound is unchanged."
            })
          ]
        })
      }),
      u.jsx("p", {
        className: "text-[10px] text-neutral-600",
        children:
          "Original Refucktor sound generation → optional Dub Workbench → Refucktor echo → compressor → Drone bus. The legacy Drone stays isolated."
      })
    ]
  });
}
const Y6 = () => {
    const [e, t] = P.useState(() => xp()),
      [n, r] = P.useState(0),
      a = P.useCallback(() => {
        t(xp());
      }, []),
      o = P.useCallback(() => {
        (r((p) => p + 1), t(xp()));
      }, []);
    P.useEffect(() => {
      const p = () => {
        (a(), o());
      };
      return (
        window.addEventListener(xP, a),
        window.addEventListener(AP, o),
        window.addEventListener("storage", p),
        () => {
          (window.removeEventListener(xP, a),
            window.removeEventListener(AP, o),
            window.removeEventListener("storage", p));
        }
      );
    }, [o, a]);
    const i = P.useMemo(() => cj(), [n]),
      s = P.useCallback((p) => {
        (lj(p), t(xp()));
      }, []),
      l = P.useCallback(() => {
        (OJ(), t(xp()));
      }, []),
      c = P.useCallback((p) => ti(i, p), [i]),
      d = P.useCallback(
        (p) => (p && !e.includes(p) ? [...e, p] : e).map((b) => ({ value: b, label: ti(i, b) })),
        [e, i]
      );
    return {
      activeGridRack: e,
      libraryOptions: i,
      setStoredActiveGridRack: s,
      resetStoredActiveGridRack: l,
      getLabel: c,
      getActiveOptions: d
    };
  },
  xie = 400,
  Mie = 1760;
function wie(/** @type {Xen.Props<'updateNParams'>} */ e) {
  const { gridBase: t, gridTuning: n, updateNParams: r } = e,
    [a, o] = P.useState(() => t.toFixed(1)),
    [l, c] = P.useState(!1),
    {
      activeGridRack: d,
      libraryOptions: p,
      setStoredActiveGridRack: f,
      resetStoredActiveGridRack: b,
      getActiveOptions: g
    } = Y6();
  P.useEffect(() => {
    o(t.toFixed(1));
  }, [t]);
  const y = (x) => {
    const A = Number(x.replace(",", ".")),
      M = Number.isFinite(A) ? clampNum(A, xie, Mie) : t,
      v = Math.round(M * 10) / 10;
    (r({ gridBase: v }), o(v.toFixed(1)));
  };
  return {
    gridBaseInput: a,
    setGridBaseInput: o,
    droneEditorOpen: l,
    setDroneEditorOpen: c,
    activeGridRack: d,
    gridTuningLibraryOptions: p,
    activeGridTuningOptions: g(n),
    commitGridBase: y,
    handleActiveRackChange: (x) => f(x),
    handleResetActiveRack: () => b()
  };
}
function __XenGridWorkbenchHost(/** @type {Xen.Props<'nParamsUI'>} */ e) {
  const { nParamsUI: t, changeGridTuning: r } = e,
    [open, setOpen] = P.useState(!1),
    { activeGridRack: d, setStoredActiveGridRack: f, resetStoredActiveGridRack: b } = Y6();
  P.useEffect(() => {
    globalThis.__XenOpenGridWorkbench = () => setOpen(!0);
    const onEvt = () => setOpen(!0);
    if (typeof window !== "undefined") {
      window.addEventListener(uI, onEvt);
      window.addEventListener("xensonar:open-grid-workbench", onEvt);
    }
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener(uI, onEvt);
        window.removeEventListener("xensonar:open-grid-workbench", onEvt);
      }
    };
  }, []);
  return u.jsx(U6, {
    open,
    currentTuning: t.gridTuning,
    currentMode: t.gridMode,
    currentRootHz: t.gridBase,
    activeRack: d,
    onClose: () => setOpen(!1),
    onRackChange: (x) => f(x),
    onActivateTuning: r,
    onResetRack: () => b()
  });
}
function Rie(/** @type {Xen.Props<'nParamsUI' | 'updateNParams'>} */ e) {
  const { nParamsUI: t, updateNParams: n, changeGridTuning: r } = e,
    a = wie({ gridBase: t.gridBase, gridTuning: t.gridTuning, updateNParams: n });
  __useQuickAdapter(
    "grid",
    a.gridTuningLibraryOptions.map((x) => ({ id: x.value, name: x.label })),
    t.gridTuning,
    (id) => {
      __XenBassGrid.clearLiveOverride();
      __XenQuick.setSelected("grid", id);
      r(id);
    }
  );
  const openWb = () => {
    if (typeof globalThis.__XenOpenGridWorkbench === "function")
      globalThis.__XenOpenGridWorkbench();
    else if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(uI));
  };
  return u.jsxs(u.Fragment, {
    children: [
      u.jsxs("div", {
        className: "xen-mainroom-control-triptych",
        children: [
          u.jsx(nie, {
            ...e,
            gridBaseInput: a.gridBaseInput,
            setGridBaseInput: a.setGridBaseInput,
            commitGridBase: a.commitGridBase,
            activeGridRack: a.activeGridRack,
            activeGridTuningOptions: a.activeGridTuningOptions,
            gridTuningLibraryOptions: a.gridTuningLibraryOptions,
            openGridRack: openWb
          }),
          u.jsx(iie, { ...e }),
          u.jsx(vie, {
            ...e,
            droneEditorOpen: a.droneEditorOpen,
            setDroneEditorOpen: a.setDroneEditorOpen
          })
        ]
      })
    ]
  });
}
const J6 = "data-xensonar-master-recording-rack",
  Cie = `[${J6}="true"]`;
function kie(/** @type {ScrollBehavior} */ e = "smooth") {
  if (typeof document > "u") return !1;
  const t = document.querySelector(Cie);
  return t ? (t.scrollIntoView({ behavior: e, block: "start", inline: "nearest" }), !0) : !1;
}
function Pie(/** @type {ScrollBehavior} */ e = "smooth") {
  if (typeof window > "u") return;
  const t = () => kie(e);
  (window.requestAnimationFrame(() => {
    window.requestAnimationFrame(t);
  }),
    window.setTimeout(t, 180));
}

function __XenMasterTakeTimeline({
  durationMs,
  waveform,
  stereoPeaks,
  getRecordedBuffer,
  markers,
  playheadMs,
  crop,
  cropDraft,
  setCrop,
  setCropDraft,
  savedCrops,
  snapMode,
  setSnapMode,
  gridBpm,
  setGridBpm,
  countsPerBar,
  setCountsPerBar,
  gridOriginSec,
  analyzingGrid,
  analyzeTakeGrid,
  takeAnalysis,
  addSongPartsAsCrops,
  seekTake,
  auditionRange,
  cropLooping,
  stopCropLoop,
  formatDuration,
  focusRequest
}) {
  const totalSec = Math.max(0.05, (Number(durationMs) || 0) / 1000);
  const [view, setView] = P.useState({ start: 0, end: totalSec });
  const [cursorStyle, setCursorStyle] = P.useState("crosshair");
  const [hoverEdge, setHoverEdge] = P.useState(null);
  const [canvasTick, setCanvasTick] = P.useState(0);
  const overviewRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null));
  const detailRef = P.useRef(/** @type {HTMLCanvasElement | null} */ (null));
  const dragRef = P.useRef(null);
  const ovDragRef = P.useRef(/** @type {number | null} */ (null));
  const draftRef = P.useRef(/** @type {{ startMs: number; endMs: number; } | null} */ (null));
  const viewRef = P.useRef(view);
  viewRef.current = view;

  const hasRhythmicAnalysis = !!(takeAnalysis?.analyzed && takeAnalysis?.rhythmic);
  const effectiveSnapMode = hasRhythmicAnalysis ? snapMode : "off";
  const analyzedParts = Array.isArray(takeAnalysis?.parts) ? takeAnalysis.parts : [];

  // Reset viewport whenever take duration changes significantly
  P.useEffect(() => {
    setView({ start: 0, end: totalSec });
  }, [totalSec]);

  // Honor external focus requests (e.g., clicking "Focus" on a saved crop or a song part)
  P.useEffect(() => {
    if (!focusRequest || !(focusRequest.endMs > focusRequest.startMs)) return;
    const s = focusRequest.startMs / 1000,
      e = focusRequest.endMs / 1000,
      dur = Math.max(0.25, e - s);
    const pad = Math.max(dur * 0.2, 0.35);
    const ns = Math.max(0, s - pad),
      ne = Math.min(totalSec, e + pad);
    setView({ start: ns, end: Math.max(ns + 0.25, ne) });
  }, [focusRequest?.seq]);

  // Keep canvas sharp on resize
  P.useEffect(() => {
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => setCanvasTick((t) => t + 1));
    if (detailRef.current instanceof Element) ro.observe(detailRef.current);
    if (overviewRef.current instanceof Element) ro.observe(overviewRef.current);
    return () => ro.disconnect();
  }, []);

  const activeRange = cropDraft || crop || null;
  const activeMask = activeRange
    ? {
        startSec: activeRange.startMs / 1000,
        durationSec: Math.max(0.001, (activeRange.endMs - activeRange.startMs) / 1000)
      }
    : null;

  const snapApi = globalThis.__XenMaskSnap;
  const clampView = (/** @type {number} */ s, /** @type {number} */ e) => {
    const minSpan = Math.min(totalSec, 0.4);
    let span = Math.max(minSpan, Math.min(totalSec, e - s));
    let ns = Math.max(0, Math.min(totalSec - span, s));
    return { start: ns, end: ns + span };
  };
  const zoomBy = (/** @type {number} */ factor, centerRatio = 0.5) => {
    setView((cur) => {
      const span = Math.max(0.1, cur.end - cur.start);
      const center = cur.start + span * centerRatio;
      const nextSpan = Math.max(Math.min(totalSec, 0.4), Math.min(totalSec, span * factor));
      const ns = center - nextSpan * centerRatio;
      return clampView(ns, ns + nextSpan);
    });
  };
  const zoomToCrop = () => {
    if (!crop) return;
    const s = crop.startMs / 1000,
      e = crop.endMs / 1000,
      pad = Math.max((e - s) * 0.2, 0.3);
    setView(clampView(s - pad, e + pad));
  };
  const selectSongPart = (part) => {
    if (!part) return;
    const s = Math.max(0, Number.isFinite(part.loopStartSec) ? part.loopStartSec : part.startSec);
    const e = Math.min(totalSec, Number.isFinite(part.loopEndSec) ? part.loopEndSec : part.endSec);
    if (!(e - s >= 0.05)) return;
    const next = { startMs: Math.round(s * 1000), endMs: Math.round(e * 1000) };
    setCrop?.(next);
    const pad = Math.max((e - s) * 0.15, 0.3);
    setView(clampView(s - pad, e + pad));
  };

  // Snap helper using tracked beat/bar timestamps from Wave-Editor Song Structure Analysis when present
  const snapWithTrackedGrid = (raw, drag, mode) => {
    if (mode === "off") return raw;
    const g = takeAnalysis?.grid;
    const pts = mode === "bar" ? g?.bars : mode === "beat" || mode === "count" ? g?.segments : null;
    if (Array.isArray(pts) && pts.length >= 2) {
      const nearest = (t) => {
        let best = t,
          bestD = Infinity;
        for (let i = 0; i < pts.length; i++) {
          const d = Math.abs(pts[i] - t);
          if (d < bestD) {
            bestD = d;
            best = pts[i];
          }
        }
        return best;
      };
      if (drag.mode === "move") {
        const dur = raw.durationSec;
        const ns = Math.max(0, Math.min(totalSec - dur, nearest(raw.startSec)));
        return { startSec: ns, durationSec: dur };
      }
      if (drag.mode === "resize-start") {
        const end = raw.startSec + raw.durationSec;
        const ns = Math.max(0, Math.min(end - 0.05, nearest(raw.startSec)));
        return { startSec: ns, durationSec: Math.max(0.05, end - ns) };
      }
      if (drag.mode === "resize-end") {
        const ne = Math.max(
          raw.startSec + 0.05,
          Math.min(totalSec, nearest(raw.startSec + raw.durationSec))
        );
        return { startSec: raw.startSec, durationSec: Math.max(0.05, ne - raw.startSec) };
      }
      const ns = Math.max(0, Math.min(totalSec - 0.05, nearest(raw.startSec)));
      const ne = Math.max(ns + 0.05, Math.min(totalSec, nearest(raw.startSec + raw.durationSec)));
      return { startSec: ns, durationSec: Math.max(0.05, ne - ns) };
    }
    if (snapApi && typeof snapApi.snapRangeMusical === "function") {
      return snapApi.snapRangeMusical(raw, drag, {
        mode,
        bpm: gridBpm,
        countsPerBar,
        gridOriginSec,
        total: totalSec,
        minDur: 0.05
      });
    }
    return raw;
  };

  // Helper: draw a stereo L/R waveform into a canvas rectangle
  const drawStereoWave = (/** @type {CanvasRenderingContext2D} */ ctx, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ vStart, /** @type {number} */ vEnd, /** @type {AudioBuffer} */ buf, stPeaks, monoPeaks, /** @type {boolean} */ isOverview) => {
    const laneH = h / 2,
      midL = laneH * 0.5,
      midR = laneH * 1.5,
      ampScale = laneH * 0.44;
    // Center divider & zero lines (Wave Editor palette)
    ctx.strokeStyle = "rgba(51,64,90,0.85)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(laneH) + 0.5);
    ctx.lineTo(w, Math.round(laneH) + 0.5);
    ctx.stroke();
    ctx.strokeStyle = "rgba(148,163,184,0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, Math.round(midL) + 0.5);
    ctx.lineTo(w, Math.round(midL) + 0.5);
    ctx.moveTo(0, Math.round(midR) + 0.5);
    ctx.lineTo(w, Math.round(midR) + 0.5);
    ctx.stroke();

    const vSpan = Math.max(0.001, vEnd - vStart);
    if (buf && buf.length > 0 && buf.sampleRate > 0) {
      const ch0 = buf.getChannelData(0),
        ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch0;
      const sr = buf.sampleRate;
      const s0 = Math.max(0, Math.floor(vStart * sr)),
        s1 = Math.min(buf.length, Math.ceil(vEnd * sr));
      const spp = Math.max(1, (s1 - s0) / w);
      const stride = Math.max(1, Math.floor(spp / (isOverview ? 8 : 14)));
      // Left channel (cyan #7dd3fc)
      ctx.strokeStyle = isOverview ? "rgba(125,211,252,0.72)" : "rgba(125,211,252,0.92)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const a = Math.floor(s0 + x * spp),
          b = Math.min(buf.length, Math.ceil(s0 + (x + 1) * spp));
        let lo = 0,
          hi = 0;
        for (let i = a; i < b; i += stride) {
          const v = ch0[i];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        ctx.moveTo(x + 0.5, midL - Math.max(0.02, hi) * ampScale);
        ctx.lineTo(x + 0.5, midL - Math.min(-0.02, lo) * ampScale);
      }
      ctx.stroke();
      // Right channel (violet #c4a7ff)
      ctx.strokeStyle = isOverview ? "rgba(196,167,255,0.72)" : "rgba(196,167,255,0.92)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const a = Math.floor(s0 + x * spp),
          b = Math.min(buf.length, Math.ceil(s0 + (x + 1) * spp));
        let lo = 0,
          hi = 0;
        for (let i = a; i < b; i += stride) {
          const v = ch1[i];
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
        ctx.moveTo(x + 0.5, midR - Math.max(0.02, hi) * ampScale);
        ctx.lineTo(x + 0.5, midR - Math.min(-0.02, lo) * ampScale);
      }
      ctx.stroke();
    } else if (stPeaks && Array.isArray(stPeaks.left) && stPeaks.left.length) {
      const nP = stPeaks.left.length,
        pL = stPeaks.left,
        pR = Array.isArray(stPeaks.right) && stPeaks.right.length === nP ? stPeaks.right : pL;
      ctx.strokeStyle = isOverview ? "rgba(125,211,252,0.72)" : "rgba(125,211,252,0.92)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const t = vStart + (x / w) * vSpan;
        const idx = Math.max(0, Math.min(nP - 1, Math.floor((t / totalSec) * nP)));
        const a = Math.max(0.02, pL[idx] || 0) * ampScale;
        ctx.moveTo(x + 0.5, midL - a);
        ctx.lineTo(x + 0.5, midL + a);
      }
      ctx.stroke();
      ctx.strokeStyle = isOverview ? "rgba(196,167,255,0.72)" : "rgba(196,167,255,0.92)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const t = vStart + (x / w) * vSpan;
        const idx = Math.max(0, Math.min(nP - 1, Math.floor((t / totalSec) * nP)));
        const a = Math.max(0.02, pR[idx] || 0) * ampScale;
        ctx.moveTo(x + 0.5, midR - a);
        ctx.lineTo(x + 0.5, midR + a);
      }
      ctx.stroke();
    } else if (Array.isArray(monoPeaks) && monoPeaks.length) {
      const nP = monoPeaks.length;
      ctx.strokeStyle = "rgba(125,211,252,0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const t = vStart + (x / w) * vSpan;
        const idx = Math.max(0, Math.min(nP - 1, Math.floor((t / totalSec) * nP)));
        const a = Math.max(0.02, monoPeaks[idx] || 0) * ampScale;
        ctx.moveTo(x + 0.5, midL - a);
        ctx.lineTo(x + 0.5, midL + a);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(196,167,255,0.72)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x++) {
        const t = vStart + (x / w) * vSpan;
        const idx = Math.max(0, Math.min(nP - 1, Math.floor((t / totalSec) * nP)));
        const a = Math.max(0.02, monoPeaks[idx] || 0) * ampScale;
        ctx.moveTo(x + 0.5, midR - a);
        ctx.lineTo(x + 0.5, midR + a);
      }
      ctx.stroke();
    }
    if (!isOverview) {
      ctx.font = "bold 9px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle = "rgba(125,211,252,0.85)";
      ctx.fillText("L", 4, 11);
      ctx.fillStyle = "rgba(196,167,255,0.85)";
      ctx.fillText("R", 4, Math.round(laneH) + 11);
    }
  };
  const ovWaveCacheRef = P.useRef({
    cv: null,
    ctx: null,
    key: "",
    buf: null,
    stPeaks: null,
    mono: null
  });
  const detWaveCacheRef = P.useRef({
    cv: null,
    ctx: null,
    key: "",
    buf: null,
    stPeaks: null,
    mono: null
  });
  const blitStereoWave = (
    /** @type {Xen.Ref<any>} */ cacheRef,
    /** @type {CanvasRenderingContext2D} */ ctx,
    /** @type {number} */ w,
    /** @type {number} */ h,
    /** @type {number} */ dpr,
    /** @type {number} */ vStart,
    /** @type {number} */ vEnd,
    buf,
    stPeaks,
    monoPeaks,
    /** @type {boolean} */ isOverview
  ) => {
    const cache = cacheRef.current;
    const key = `${w}|${h}|${dpr}|${vStart.toFixed(4)}|${vEnd.toFixed(4)}|${totalSec.toFixed(4)}|${isOverview ? 1 : 0}`;
    if (
      !cache.cv ||
      cache.key !== key ||
      cache.buf !== buf ||
      cache.stPeaks !== stPeaks ||
      cache.mono !== monoPeaks
    ) {
      if (!cache.cv) {
        cache.cv = document.createElement("canvas");
        cache.ctx = cache.cv.getContext("2d");
      }
      const pw = Math.max(1, Math.round(w * dpr)),
        ph = Math.max(1, Math.round(h * dpr));
      if (cache.cv.width !== pw || cache.cv.height !== ph) {
        cache.cv.width = pw;
        cache.cv.height = ph;
      }
      const /** @type {CanvasRenderingContext2D} */ cctx = cache.ctx;
      if (cctx) {
        cctx.save();
        cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cctx.clearRect(0, 0, w, h);
        drawStereoWave(cctx, w, h, vStart, vEnd, buf, stPeaks, monoPeaks, isOverview);
        cctx.restore();
      }
      cache.key = key;
      cache.buf = buf;
      cache.stPeaks = stPeaks;
      cache.mono = monoPeaks;
    }
    if (cache.cv) ctx.drawImage(cache.cv, 0, 0, w, h);
  };

  // Draw Overview Canvas (compact Stereo L/R)
  P.useEffect(() => {
    const cv = overviewRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width)),
      h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#030817";
    ctx.fillRect(0, 0, w, h);
    const buf = typeof getRecordedBuffer === "function" ? getRecordedBuffer() : null;
    const t2x = (/** @type {number} */ t) => (t / totalSec) * w;
    // Analyzed song part subtle tinting on overview
    for (const part of analyzedParts) {
      const x0 = t2x(part.startSec),
        x1 = t2x(part.endSec);
      ctx.fillStyle = (part.color || "#38bdf8") + "18";
      ctx.fillRect(x0, 0, Math.max(1, x1 - x0), h);
    }
    blitStereoWave(ovWaveCacheRef, ctx, w, h, dpr, 0, totalSec, buf, stereoPeaks, waveform, true);
    // Saved crops
    for (const sc of savedCrops || []) {
      const x0 = t2x(sc.startMs / 1000),
        x1 = t2x(sc.endMs / 1000);
      ctx.fillStyle = sc.checked ? "rgba(16,185,129,0.28)" : "rgba(148,163,184,0.16)";
      ctx.fillRect(x0, 1, Math.max(2, x1 - x0), h - 2);
    }
    // Active green mask
    if (activeMask) {
      const x0 = t2x(activeMask.startSec),
        x1 = t2x(activeMask.startSec + activeMask.durationSec);
      ctx.fillStyle = "rgba(52,211,153,0.34)";
      ctx.fillRect(x0, 0, Math.max(2, x1 - x0), h);
      ctx.strokeStyle = "rgba(52,211,153,0.95)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 + 0.5, 0.5, Math.max(1, x1 - x0 - 1), h - 1);
    }
    // Markers
    for (const m of markers || []) {
      const mx = t2x((m.timeMs || 0) / 1000);
      ctx.strokeStyle = m.usedInCrop ? "rgba(96,165,250,0.85)" : "rgba(74,222,128,0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
    }
    // Viewport indicator (cyan window)
    const vx0 = t2x(view.start),
      vx1 = t2x(view.end);
    if (view.end - view.start < totalSec - 0.01) {
      ctx.fillStyle = "rgba(0,0,0,0.48)";
      if (vx0 > 0) ctx.fillRect(0, 0, vx0, h);
      if (vx1 < w) ctx.fillRect(vx1, 0, w - vx1, h);
      ctx.strokeStyle = "rgba(34,211,238,0.92)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vx0 + 0.5, 0.5, Math.max(4, vx1 - vx0 - 1), h - 1);
    }
    // Playhead
    const px = t2x((Number(playheadMs) || 0) / 1000);
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, h);
    ctx.stroke();
    ctx.restore();
  }, [
    waveform,
    stereoPeaks,
    getRecordedBuffer,
    totalSec,
    view,
    activeMask?.startSec,
    activeMask?.durationSec,
    savedCrops,
    markers,
    playheadMs,
    analyzedParts,
    canvasTick
  ]);

  // Draw Detail Canvas (compact Stereo L/R blocks + analyzed grid only when analyzed)
  P.useEffect(() => {
    const cv = detailRef.current;
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width)),
      h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr;
      cv.height = h * dpr;
    }
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#030817";
    ctx.fillRect(0, 0, w, h);
    const vStart = view.start,
      vEnd = Math.max(vStart + 0.05, view.end),
      vSpan = vEnd - vStart;
    const t2x = (/** @type {number} */ t) => ((t - vStart) / vSpan) * w;

    // Analyzed Song Parts subtle background bands
    for (const part of analyzedParts) {
      if (part.endSec < vStart || part.startSec > vEnd) continue;
      const x0 = Math.max(0, t2x(part.startSec)),
        x1 = Math.min(w, t2x(part.endSec));
      ctx.fillStyle = (part.color || "#38bdf8") + "12";
      ctx.fillRect(x0, 0, Math.max(1, x1 - x0), h);
    }

    // Musical grid lines ONLY after rhythmic analysis has run (never draw unanalyzed phantom lines!)
    if (hasRhythmicAnalysis) {
      const tg = takeAnalysis?.grid;
      if (tg && Array.isArray(tg.bars) && tg.bars.length >= 2) {
        if (Array.isArray(tg.segments) && tg.segments.length) {
          ctx.strokeStyle =
            effectiveSnapMode === "beat" || effectiveSnapMode === "count"
              ? "rgba(52,211,153,0.28)"
              : "rgba(148,163,184,0.14)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i < tg.segments.length; i++) {
            const st = tg.segments[i];
            if (st < vStart || st > vEnd) continue;
            const gx = Math.round(t2x(st)) + 0.5;
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
          }
          ctx.stroke();
        }
        ctx.strokeStyle =
          effectiveSnapMode === "bar" ? "rgba(52,211,153,0.44)" : "rgba(148,163,184,0.32)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i < tg.bars.length; i++) {
          const bt = tg.bars[i];
          if (bt < vStart || bt > vEnd) continue;
          const gx = Math.round(t2x(bt)) + 0.5;
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, h);
        }
        ctx.stroke();
        ctx.fillStyle = "rgba(148,163,184,0.72)";
        ctx.font = "9px ui-monospace, SFMono-Regular, monospace";
        let lastLabelX = -40;
        for (let i = 0; i < tg.bars.length; i++) {
          const bt = tg.bars[i];
          if (bt < vStart || bt > vEnd) continue;
          const gx = t2x(bt);
          if (gx - lastLabelX >= 28 && gx >= 14 && gx < w - 16) {
            ctx.fillText(String(i + 1), gx + 3, 10);
            lastLabelX = gx;
          }
        }
      } else if (snapApi && typeof snapApi.gridLines === "function") {
        const gl = snapApi.gridLines(vStart, vEnd, { bpm: gridBpm, countsPerBar, gridOriginSec });
        if (gl.counts.length && (effectiveSnapMode === "count" || gl.counts.length <= 160)) {
          ctx.strokeStyle =
            effectiveSnapMode === "count" ? "rgba(52,211,153,0.18)" : "rgba(148,163,184,0.08)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (const pt of gl.counts) {
            const gx = Math.round(t2x(pt.t)) + 0.5;
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
          }
          ctx.stroke();
        }
        if (gl.beats.length) {
          ctx.strokeStyle =
            effectiveSnapMode === "beat" ? "rgba(52,211,153,0.28)" : "rgba(148,163,184,0.16)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (const pt of gl.beats) {
            const gx = Math.round(t2x(pt.t)) + 0.5;
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
          }
          ctx.stroke();
        }
        if (gl.bars.length) {
          ctx.strokeStyle =
            effectiveSnapMode === "bar" ? "rgba(52,211,153,0.44)" : "rgba(148,163,184,0.32)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (const pt of gl.bars) {
            const gx = Math.round(t2x(pt.t)) + 0.5;
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
          }
          ctx.stroke();
          ctx.fillStyle = "rgba(148,163,184,0.72)";
          ctx.font = "9px ui-monospace, SFMono-Regular, monospace";
          let lastLabelX = -40;
          for (const pt of gl.bars) {
            const gx = t2x(pt.t);
            if (gx - lastLabelX >= 28 && gx >= 14 && gx < w - 16) {
              ctx.fillText(String(pt.index + 1), gx + 3, 10);
              lastLabelX = gx;
            }
          }
        }
      }
    }

    // Saved crops background bands
    for (const sc of savedCrops || []) {
      const s = sc.startMs / 1000,
        e = sc.endMs / 1000;
      if (e < vStart || s > vEnd) continue;
      const x0 = Math.max(0, t2x(s)),
        x1 = Math.min(w, t2x(e));
      ctx.fillStyle = sc.checked ? "rgba(16,185,129,0.15)" : "rgba(148,163,184,0.08)";
      ctx.fillRect(x0, 0, Math.max(2, x1 - x0), h);
      ctx.strokeStyle = sc.checked ? "rgba(16,185,129,0.55)" : "rgba(148,163,184,0.3)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(x0 + 0.5, 0.5, Math.max(1, x1 - x0 - 1), h - 1);
      ctx.setLineDash([]);
      if (x1 - x0 > 28) {
        ctx.fillStyle = sc.checked ? "rgba(110,231,183,0.92)" : "rgba(148,163,184,0.75)";
        ctx.font = "9px system-ui, sans-serif";
        ctx.fillText((sc.checked ? "✓ " : "") + sc.label, x0 + 4, h - 5);
      }
    }

    // True Stereo L/R Waveform (offscreen-cached per viewport/take so playhead ticks blit in O(1))
    const buf = typeof getRecordedBuffer === "function" ? getRecordedBuffer() : null;
    blitStereoWave(
      detWaveCacheRef,
      ctx,
      w,
      h,
      dpr,
      vStart,
      vEnd,
      buf,
      stereoPeaks,
      waveform,
      false
    );

    // Markers
    for (const m of markers || []) {
      const mt = (m.timeMs || 0) / 1000;
      if (mt < vStart || mt > vEnd) continue;
      const mx = t2x(mt);
      ctx.strokeStyle = m.usedInCrop ? "rgba(96,165,250,0.92)" : "rgba(74,222,128,0.92)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
    }

    // Active Green Selection Mask
    if (activeMask) {
      const ms = activeMask.startSec,
        me = ms + activeMask.durationSec;
      if (me >= vStart && ms <= vEnd) {
        const x0 = Math.max(0, t2x(ms)),
          x1 = Math.min(w, t2x(me)),
          mw = Math.max(2, x1 - x0);
        ctx.fillStyle = "rgba(16,185,129,0.22)";
        ctx.fillRect(x0, 0, mw, h);
        ctx.strokeStyle = "rgba(52,211,153,0.95)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x0 + 0.5, 0.5, Math.max(1, mw - 1), h - 1);
        if (ms >= vStart - 0.001) {
          const hl = hoverEdge === "resize-start" || dragRef.current?.mode === "resize-start";
          ctx.fillStyle = hl ? "rgba(110,231,183,0.95)" : "rgba(52,211,153,0.82)";
          ctx.fillRect(x0, 0, 4, h);
          ctx.fillStyle = "#022c22";
          ctx.fillRect(x0 + 1, h / 2 - 10, 2, 20);
        }
        if (me <= vEnd + 0.001) {
          const hr = hoverEdge === "resize-end" || dragRef.current?.mode === "resize-end";
          ctx.fillStyle = hr ? "rgba(110,231,183,0.95)" : "rgba(52,211,153,0.82)";
          ctx.fillRect(Math.max(0, x1 - 4), 0, 4, h);
          ctx.fillStyle = "#022c22";
          ctx.fillRect(Math.max(1, x1 - 3), h / 2 - 10, 2, 20);
        }
        if (mw > 48) {
          let pill = formatDuration(activeMask.durationSec * 1000);
          if (hasRhythmicAnalysis) {
            const uInfo = snapApi
              ? snapApi.musicalUnits({ bpm: gridBpm, countsPerBar })
              : { barSec: 2, countSec: 0.5 };
            const barsVal = (activeMask.durationSec / uInfo.barSec).toFixed(2);
            pill = `${pill} · ${barsVal} bars`;
          }
          ctx.font = "10px ui-monospace, SFMono-Regular, monospace";
          const tw = ctx.measureText(pill).width + 10;
          if (tw < mw - 10) {
            ctx.fillStyle = "rgba(6,78,59,0.9)";
            ctx.fillRect(x0 + 6, 3, tw, 14);
            ctx.fillStyle = "#a7f3d0";
            ctx.fillText(pill, x0 + 11, 13);
          }
        }
      }
    }

    // Playhead
    const pt = (Number(playheadMs) || 0) / 1000;
    if (pt >= vStart && pt <= vEnd) {
      const px = t2x(pt);
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(px - 3.5, 0);
      ctx.lineTo(px + 3.5, 0);
      ctx.lineTo(px, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }, [
    waveform,
    stereoPeaks,
    getRecordedBuffer,
    totalSec,
    view,
    activeMask?.startSec,
    activeMask?.durationSec,
    savedCrops,
    markers,
    playheadMs,
    effectiveSnapMode,
    hasRhythmicAnalysis,
    takeAnalysis,
    analyzedParts,
    gridBpm,
    countsPerBar,
    gridOriginSec,
    hoverEdge,
    canvasTick
  ]);

  // Escape-to-cancel active mask drag
  P.useEffect(() => {
    const onKey = (/** @type {Xen.KeyInput} */ ev) => {
      if (ev.key === "Escape" && dragRef.current) {
        ev.preventDefault();
        dragRef.current = null;
        draftRef.current = null;
        setCropDraft?.(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCropDraft]);

  const clientXToSec = (/** @type {number} */ clientX, /** @type {HTMLElement} */ el, /** @type {number} */ vStart, /** @type {number} */ vEnd) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return {
      sec: vStart + ratio * (vEnd - vStart),
      secPerPx: (vEnd - vStart) / Math.max(1, rect.width),
      ratio
    };
  };

  const onDetailPointerDown = (/** @type {Xen.PointerInput} */ ev) => {
    if (ev.button !== 0) return;
    const el = detailRef.current;
    if (!el) return;
    const v = viewRef.current;
    const { sec, secPerPx } = clientXToSec(ev.clientX, el, v.start, v.end);
    const cur = crop
      ? {
          startSec: crop.startMs / 1000,
          durationSec: Math.max(0.05, (crop.endMs - crop.startMs) / 1000)
        }
      : null;
    const mode = snapApi ? snapApi.hitTest(sec, cur, secPerPx) : "new";
    dragRef.current = {
      pointerId: ev.pointerId,
      mode,
      anchorTime: sec,
      startX: ev.clientX,
      moved: false,
      startSec: cur ? cur.startSec : sec,
      durationSec: cur ? cur.durationSec : 0,
      originalMask: cur ? { ...cur } : null
    };
    draftRef.current = null;
    try {
      el.setPointerCapture(ev.pointerId);
    } catch {}
  };

  const onDetailPointerMove = (/** @type {Xen.ClientPoint} */ ev) => {
    const el = detailRef.current;
    if (!el) return;
    const v = viewRef.current;
    const { sec, secPerPx } = clientXToSec(ev.clientX, el, v.start, v.end);
    const drag = dragRef.current;
    if (!drag) {
      const cur = crop
        ? {
            startSec: crop.startMs / 1000,
            durationSec: Math.max(0.05, (crop.endMs - crop.startMs) / 1000)
          }
        : null;
      const hit = snapApi ? snapApi.hitTest(sec, cur, secPerPx) : "new";
      setHoverEdge(hit === "resize-start" || hit === "resize-end" ? hit : null);
      setCursorStyle(
        hit === "resize-start" || hit === "resize-end"
          ? "ew-resize"
          : hit === "move"
            ? "grab"
            : "crosshair"
      );
      return;
    }
    if (!drag.moved && Math.abs(ev.clientX - drag.startX) < 4) return;
    drag.moved = true;
    setCursorStyle(
      drag.mode === "resize-start" || drag.mode === "resize-end"
        ? "ew-resize"
        : drag.mode === "move"
          ? "grabbing"
          : "crosshair"
    );
    const clampedSec = Math.max(0, Math.min(totalSec, sec));
    const raw = snapApi
      ? snapApi.rangeFromDrag(clampedSec, drag, totalSec, 0.05)
      : {
          startSec: Math.min(drag.anchorTime, clampedSec),
          durationSec: Math.max(0.05, Math.abs(clampedSec - drag.anchorTime))
        };
    const activeSnap = ev.altKey ? "off" : effectiveSnapMode;
    const snapped = snapWithTrackedGrid(raw, drag, activeSnap);
    const nextDraft = {
      startMs: Math.round(snapped.startSec * 1000),
      endMs: Math.round((snapped.startSec + snapped.durationSec) * 1000)
    };
    draftRef.current = nextDraft;
    setCropDraft?.(nextDraft);
  };

  const finishDetailDrag = (/** @type {import('../../ts/runtime/react').UiPointerEvent<HTMLCanvasElement>} */ ev, /** @type {boolean} */ cancelled) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    try {
      detailRef.current?.releasePointerCapture?.(ev.pointerId);
    } catch {}
    setCursorStyle("crosshair");
    const draft = draftRef.current;
    draftRef.current = null;
    setCropDraft?.(null);
    if (cancelled) return;
    if (!drag.moved) {
      seekTake?.(Math.round(drag.anchorTime * 1000));
      return;
    }
    if (draft && draft.endMs - draft.startMs >= 50) {
      setCrop?.(draft);
    }
  };

  const onDetailWheel = (/** @type {Xen.WheelInput} */ ev) => {
    if (Math.abs(ev.deltaY) < 1) return;
    ev.preventDefault();
    const el = detailRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
    zoomBy(ev.deltaY > 0 ? 1.25 : 0.8, ratio);
  };

  const panOverviewTo = (/** @type {number} */ clientX) => {
    const el = overviewRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const center = ratio * totalSec;
    const cur = viewRef.current;
    const span = cur.end - cur.start;
    if (span >= totalSec - 0.01) {
      seekTake?.(Math.round(center * 1000));
      return;
    }
    setView(clampView(center - span / 2, center + span / 2));
  };

  const onOverviewPointerDown = (/** @type {Xen.PointerInput} */ ev) => {
    if (ev.button !== 0) return;
    ovDragRef.current = ev.pointerId;
    try {
      overviewRef.current?.setPointerCapture?.(ev.pointerId);
    } catch {}
    panOverviewTo(ev.clientX);
  };
  const onOverviewPointerMove = (ev) => {
    if (ovDragRef.current == null) return;
    panOverviewTo(ev.clientX);
  };
  const onOverviewPointerUp = (ev) => {
    if (ovDragRef.current == null) return;
    ovDragRef.current = null;
    try {
      overviewRef.current?.releasePointerCapture?.(ev.pointerId);
    } catch {}
  };

  const zoomRatio = totalSec / Math.max(0.05, view.end - view.start);

  return u.jsxs("div", {
    className: "xen-mrec-timeline",
    "data-xen-master-timeline": "true",
    children: [
      // Analysis, Snap (gated on Analysis), BPM/Counts, Zoom & Loop Toolbar
      u.jsxs("div", {
        className: "xen-mrec-tl-bar",
        children: [
          u.jsxs("div", {
            className: "xen-mrec-tl-left",
            children: [
              u.jsx("button", {
                type: "button",
                "data-xen-master-analyze": "true",
                disabled: analyzingGrid,
                onClick: () => analyzeTakeGrid?.(crop),
                title:
                  "Run Wave-Editor audio & song-structure analysis to detect BPM, counts per bar, song parts (A/B/C…), and unlock Beat/Bar Snap",
                className: `xen-mrec-btn is-sm ${hasRhythmicAnalysis ? "is-mint" : "is-cyan"}`,
                children: analyzingGrid
                  ? "Analyzing…"
                  : takeAnalysis?.analyzed
                    ? "↻ Re-Analyze"
                    : "Analyze Audio & Parts"
              }),
              u.jsxs("label", {
                className: "xen-mrec-tl-field",
                title: hasRhythmicAnalysis
                  ? "Snap green selection edges to analyzed Bar, Beat, Count, or Off (hold Alt while dragging to bypass)"
                  : "Run Analyze first to detect tempo & bar grid before enabling Snap",
                children: [
                  u.jsx("span", { className: "xen-mrec-tl-label", children: "Snap" }),
                  u.jsxs("select", {
                    "data-xen-master-snap": "true",
                    "aria-label": "Master recording crop snap mode",
                    value: effectiveSnapMode,
                    disabled: !hasRhythmicAnalysis,
                    onChange: (ev) => setSnapMode?.(ev.target.value),
                    className: `xen-mrec-select ${hasRhythmicAnalysis ? "is-active" : ""}`,
                    children: hasRhythmicAnalysis
                      ? [
                          u.jsx("option", { value: "bar", children: "Bar" }),
                          u.jsx("option", { value: "beat", children: "Beat" }),
                          u.jsx("option", { value: "count", children: "Count" }),
                          u.jsx("option", { value: "off", children: "Off" })
                        ]
                      : [u.jsx("option", { value: "off", children: "Off (Analyze first)" })]
                  })
                ]
              }),
              hasRhythmicAnalysis &&
                u.jsxs("label", {
                  className: "xen-mrec-tl-field",
                  title: "Analyzed tempo in BPM (editable)",
                  children: [
                    u.jsx("span", { className: "xen-mrec-tl-label", children: "BPM" }),
                    u.jsx(globalThis.__XenDigitInput, {
                      value: Number.isFinite(Number(gridBpm)) ? Number(gridBpm) : 120,
                      min: 20,
                      max: 400,
                      digits: 3,
                      decimals: 1,
                      "aria-label": "Take grid BPM",
                      "data-xen-take-bpm-digits": "true",
                      style: { height: 22, padding: "0 4px" },
                      onChange: (v) => {
                        if (Number.isFinite(v) && v >= 20 && v <= 400) setGridBpm?.(v);
                      }
                    })
                  ]
                }),
              hasRhythmicAnalysis &&
                u.jsxs("label", {
                  className: "xen-mrec-tl-field",
                  title: "Analyzed counts per bar (editable)",
                  children: [
                    u.jsx("span", { className: "xen-mrec-tl-label", children: "Counts/Bar" }),
                    u.jsx("input", {
                      type: "number",
                      min: 1,
                      max: 32,
                      step: 1,
                      "aria-label": "Counts per bar",
                      value: countsPerBar,
                      onChange: (ev) => {
                        const v = parseInt(ev.target.value, 10);
                        if (Number.isFinite(v) && v >= 1 && v <= 32) setCountsPerBar?.(v);
                      },
                      className: "xen-mrec-num w-12 tabular-nums"
                    })
                  ]
                }),
              !hasRhythmicAnalysis &&
                u.jsx("span", {
                  className: "xen-mrec-tl-hint",
                  children: takeAnalysis?.analyzed
                    ? "Ambient / free crop"
                    : "Analyze for BPM, song parts & grid snap"
                })
            ]
          }),
          u.jsxs("div", {
            className: "xen-mrec-tl-right",
            role: "group",
            "aria-label": "Timeline zoom and preview",
            children: [
              u.jsx("button", {
                type: "button",
                onClick: () => zoomBy(1.5, 0.5),
                title: "Zoom out",
                className: "xen-mrec-btn is-sm is-icon",
                children: "−"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => zoomBy(0.65, 0.5),
                title: "Zoom in",
                className: "xen-mrec-btn is-sm is-icon",
                children: "+"
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => setView({ start: 0, end: totalSec }),
                disabled: zoomRatio <= 1.01,
                title: "Show entire take",
                className: "xen-mrec-btn is-sm",
                children: "Fit"
              }),
              u.jsx("button", {
                type: "button",
                onClick: zoomToCrop,
                disabled: !crop,
                title: "Zoom timeline to active green selection",
                className: "xen-mrec-btn is-sm is-mint",
                children: "Zoom Crop"
              }),
              u.jsx("button", {
                type: "button",
                disabled: !crop && !cropLooping,
                onClick: () => (cropLooping ? stopCropLoop?.() : auditionRange?.(crop, true)),
                title: cropLooping
                  ? "Stop looping preview"
                  : "Loop playback over the active green selection",
                className: `xen-mrec-btn is-sm ${cropLooping ? "is-mint-solid" : "is-mint"}`,
                children: cropLooping ? "■ Stop Loop" : "▶ Loop Crop"
              })
            ]
          })
        ]
      }),

      // Wave-Editor Song Structure Strip (shown once Analyze detects parts)
      analyzedParts.length > 0 &&
        u.jsxs("div", {
          className: "flex flex-col gap-1",
          "data-xen-master-song-parts": "true",
          children: [
            u.jsxs("div", {
              className:
                "flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400",
              children: [
                u.jsx("span", {
                  children: `Song Structure (${analyzedParts.length} part${analyzedParts.length === 1 ? "" : "s"}) — click a part to crop & send`
                }),
                u.jsx("button", {
                  type: "button",
                  onClick: () => addSongPartsAsCrops?.(),
                  title:
                    "Add all analyzed song parts to the checkable Kept Crops list below for batch Send / Download",
                  className: "xen-mrec-btn is-xs is-cyan",
                  children: "+ All Parts → Crops"
                })
              ]
            }),
            u.jsx("div", {
              className:
                "relative w-full overflow-hidden rounded border border-neutral-800 bg-[#030817]",
              style: { height: "24px" },
              children: analyzedParts.map((part, idx) => {
                const leftPct = Math.max(0, Math.min(100, (part.startSec / totalSec) * 100));
                const widthPct = Math.max(
                  1.5,
                  Math.min(100 - leftPct, ((part.endSec - part.startSec) / totalSec) * 100)
                );
                const col = part.color || "#38bdf8";
                const isSelected =
                  crop &&
                  Math.abs(
                    crop.startMs -
                      Math.round(
                        (Number.isFinite(part.loopStartSec) ? part.loopStartSec : part.startSec) *
                          1000
                      )
                  ) < 40 &&
                  Math.abs(
                    crop.endMs -
                      Math.round(
                        (Number.isFinite(part.loopEndSec) ? part.loopEndSec : part.endSec) * 1000
                      )
                  ) < 40;
                return u.jsx(
                  "button",
                  {
                    type: "button",
                    onClick: () => selectSongPart(part),
                    title: `Part ${part.label} · ${formatDuration((part.loopEndSec - part.loopStartSec) * 1000)}${part.bars ? ` · ${part.bars} bars` : ""}${part.bpm ? ` · ${Math.round(part.bpm)} BPM` : ""} — click to select as green crop`,
                    style: {
                      position: "absolute",
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      top: 0,
                      bottom: 0,
                      backgroundColor: isSelected ? `${col}55` : `${col}2e`,
                      borderRight: "1px solid rgba(3,8,23,0.9)",
                      borderBottom: isSelected ? `2px solid ${col}` : "2px solid transparent",
                      color: "#f8fafc",
                      fontSize: "10px",
                      fontWeight: 600,
                      lineHeight: "22px",
                      overflow: "hidden",
                      whiteSpace: "nowrap",
                      textOverflow: "ellipsis",
                      padding: "0 4px",
                      cursor: "pointer"
                    },
                    children: `${part.label}${part.bars ? ` · ${part.bars}b` : ""}`
                  },
                  `song-part-${idx}-${part.label}`
                );
              })
            })
          ]
        }),

      // Compact Balanced Stereo Overview Strip (38px explicit height)
      u.jsx("canvas", {
        ref: overviewRef,
        onPointerDown: onOverviewPointerDown,
        onPointerMove: onOverviewPointerMove,
        onPointerUp: onOverviewPointerUp,
        onPointerCancel: onOverviewPointerUp,
        style: { height: "38px", cursor: "pointer" },
        className: "block w-full rounded border border-neutral-800 select-none touch-none",
        title:
          "Stereo overview (L/R): click or drag to pan the zoomed view (or seek when zoomed out)."
      }),

      // Compact Stereo L/R Detail Waveform (84px total = 42px L + 42px R explicit height)
      u.jsx("canvas", {
        ref: detailRef,
        onPointerDown: onDetailPointerDown,
        onPointerMove: onDetailPointerMove,
        onPointerUp: (ev) => finishDetailDrag(ev, false),
        onPointerCancel: (ev) => finishDetailDrag(ev, true),
        onWheel: onDetailWheel,
        style: { height: "84px", cursor: cursorStyle },
        className: "block w-full rounded border border-neutral-800 select-none touch-none",
        title:
          "Stereo L/R crop view: drag to select green crop, drag edges to resize, drag inside to move, click to seek, wheel to zoom, Esc to cancel drag."
      })
    ]
  });
}
