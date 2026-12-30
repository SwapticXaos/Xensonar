function d$({
  auditionValueSource: e,
  activeDeviceLayer: t,
  setActiveDeviceLayer: n,
  selectedMachine: r,
  selectedProjectAvailable: a,
  auditionBusyKey: o,
  selection: i,
  setCarrierIntegralSelection: s,
  params: l,
  updateMachineParam: c,
  shownBodySourceModes: d,
  selectedPresets: p,
  showLesartLab: f,
  setShowLesartLab: b,
  synthLab: g,
  synthParams: y,
  setCarrierIntegralSynthLab: x,
  updateSynthParam: A,
  showSynthLab: M,
  setShowSynthLab: v,
  harmonicXplore: w,
  harmonicXploreSummary: R,
  harmonicXploreDescriptor: k,
  harmonicXploreProfileSummary: I,
  harmonicXploreConfig: E,
  updateHarmonicXplore: F,
  onPreviewSelectedMachine: L,
  compactLayout: B = !1
}) {
  const O = gB(r);
  return O
    ? u.jsx(yHe, {
        reader: O,
        synthLab: g,
        update: x,
        available: a,
        busy: !!o,
        preview: L,
        compact: B
      })
    : r === "raw-darkpsy-oscillator"
      ? u.jsxs("section", {
          className: "rounded border border-neutral-800 p-3 text-xs text-neutral-400",
          children: [
            u.jsx("div", {
              className: "mb-2 font-semibold text-fuchsia-100",
              children: "Synth-Labor · Pure Dieter"
            }),
            "Pure Dieter reads the raw synthesis mode and waveform mix from the saved project. These sound parameters are shaped in the Waveform and Direct Renderer sections before saving.",
            a
              ? u.jsx("button", {
                  type: "button",
                  disabled: !!o,
                  onClick: L,
                  className: "mt-2 block rounded border border-neutral-700 px-2 py-1",
                  children: "Listen to Pure Dieter"
                })
              : null
          ]
        })
      : u.jsx("div", {
          className: B
            ? "rounded border border-neutral-800/70 bg-neutral-950/60 p-0"
            : "rounded-xl border border-neutral-800 bg-neutral-950/75 p-4",
          "data-xensonar-carrier-integral-device-rack": "true",
          "data-xensonar-carrier-integral-value-source": e,
          "data-xensonar-carrier-integral-stored-entry-token": "stored-entry",
          children: u.jsxs("div", {
            className: B
              ? "rounded border border-fuchsia-800/55 bg-black/35"
              : "mt-3 rounded-xl border border-fuchsia-800/55 bg-black/45 shadow-[0_0_18px_rgba(217,70,239,0.06)]",
            "data-xensonar-carrier-integral-layer-switcher": "true",
            "data-xensonar-carrier-integral-lab-switcher-highlight": "true",
            children: [
              u.jsxs("div", {
                className: "grid grid-cols-2 border-b border-neutral-800 bg-neutral-950/80",
                children: [
                  u.jsxs("button", {
                    type: "button",
                    onClick: () => n("gestalt"),
                    className: `flex items-center justify-between border-t-2 ${B ? "px-2 py-2 text-[10px] tracking-[0.12em]" : "px-3 py-4 text-[11px] tracking-[0.2em]"} text-left font-semibold uppercase transition ${t === "gestalt" ? "border-t-cyan-300 bg-cyan-950/35 text-cyan-50 shadow-[inset_0_0_18px_rgba(34,211,238,0.08)]" : "border-t-transparent text-cyan-200/55 hover:bg-cyan-950/20 hover:text-cyan-100"}`,
                    "data-xensonar-carrier-integral-lesart-lab-toggle": "true",
                    children: [
                      u.jsxs("span", {
                        children: [
                          "∿ Figure Interpretation",
                          u.jsx("span", {
                            className: "sr-only",
                            children: " Interpretation Device"
                          })
                        ]
                      }),
                      u.jsx("span", { children: t === "gestalt" ? "▲" : "▼" })
                    ]
                  }),
                  u.jsxs("button", {
                    type: "button",
                    onClick: () => n("synth"),
                    className: `flex items-center justify-between border-l border-neutral-800 border-t-2 ${B ? "px-2 py-2 text-[10px] tracking-[0.12em]" : "px-3 py-4 text-[11px] tracking-[0.2em]"} text-left font-semibold uppercase transition ${t === "synth" ? "border-t-fuchsia-300 bg-fuchsia-950/35 text-fuchsia-50 shadow-[inset_0_0_18px_rgba(217,70,239,0.08)]" : "border-t-transparent text-fuchsia-200/55 hover:bg-fuchsia-950/20 hover:text-fuchsia-100"}`,
                    "data-xensonar-carrier-integral-synth-lab-toggle": "true",
                    children: [
                      u.jsx("span", { children: "⌁ Synth Lab" }),
                      u.jsx("span", { children: t === "synth" ? "▲" : "▼" })
                    ]
                  })
                ]
              }),
              u.jsx("div", {
                className: B ? "p-2" : "p-3",
                children:
                  t === "gestalt"
                    ? u.jsxs("div", {
                        className: B
                          ? "rounded border border-cyan-900/50 bg-cyan-950/10 p-2"
                          : "rounded-xl border border-cyan-900/50 bg-cyan-950/10 p-3",
                        "data-xensonar-carrier-integral-liquid-selection": "true",
                        children: [
                          u.jsxs("div", {
                            className: B
                              ? "flex items-center justify-end gap-2"
                              : "flex items-start justify-between gap-2",
                            children: [
                              B
                                ? null
                                : u.jsxs("div", {
                                    children: [
                                      u.jsx("div", {
                                        className:
                                          "text-[10px] uppercase tracking-[0.22em] text-cyan-300/80",
                                        children: "Figure Interpretation"
                                      }),
                                      u.jsx("div", {
                                        className: "mt-1 text-[11px] text-cyan-100/70",
                                        children: "direct · line · window · body."
                                      })
                                    ]
                                  }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => s({ paramsPatch: {}, source: "user" }),
                                className:
                                  "rounded border border-cyan-800/70 px-2 py-1 text-[10px] text-cyan-100 hover:bg-cyan-950/40",
                                children: "Reset Preset"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "mt-3 space-y-2",
                            children: [
                              u.jsx("div", {
                                className:
                                  "text-[10px] uppercase tracking-[0.22em] text-neutral-500",
                                children: FGe(r)
                              }),
                              u.jsx("div", {
                                className: "flex flex-wrap gap-1.5",
                                children: d.length
                                  ? d.map((T) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () => s({ bodySourceMode: T, source: "user" }),
                                          className: `rounded border px-2 py-1 ${i.bodySourceMode === T ? "border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                          children: IGe(T)
                                        },
                                        T
                                      )
                                    )
                                  : u.jsx("span", {
                                      className:
                                        "rounded border border-neutral-800 bg-neutral-950/55 px-2 py-1 text-[10px] text-neutral-500",
                                      children: "fixed · no donor-timbre switch"
                                    })
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "mt-3 space-y-2",
                            children: [
                              u.jsx("div", {
                                className:
                                  "text-[10px] uppercase tracking-[0.22em] text-neutral-500",
                                children: "Value Combination"
                              }),
                              u.jsx("div", {
                                className: "flex flex-wrap gap-1.5",
                                children: p.length
                                  ? p.map((T) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () =>
                                            s({ presetId: T.id, paramsPatch: {}, source: "user" }),
                                          className: `rounded border px-2 py-1 ${i.presetId === T.id ? "border-cyan-500 bg-cyan-500/10 text-cyan-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                          title: T.intendedCarrierUse,
                                          children: T.label
                                        },
                                        T.id
                                      )
                                    )
                                  : u.jsx("span", {
                                      className: "text-neutral-600",
                                      children: "no value combinations"
                                    })
                              })
                            ]
                          }),
                          u.jsx("button", {
                            type: "button",
                            onClick: () => b((T) => !T),
                            className:
                              "mt-3 w-full rounded border border-cyan-800/50 bg-cyan-950/20 px-3 py-1.5 text-left text-[10px] uppercase tracking-[0.18em] text-cyan-200 hover:bg-cyan-900/30",
                            children: f ? "Close Fine Tuning ▲" : "Open Fine Tuning / Lab ▼"
                          }),
                          f
                            ? u.jsxs("div", {
                                className: B
                                  ? "mt-2 grid gap-1.5 sm:grid-cols-2"
                                  : "mt-3 grid gap-2 sm:grid-cols-2",
                                "data-xensonar-carrier-integral-lesart-lab": "true",
                                children: [
                                  Hn({
                                    label: "Voice Limit",
                                    value: l.maxVoices,
                                    min: 1,
                                    max: 512,
                                    step: 1,
                                    warning: l.maxVoices > 180,
                                    onChange: (T) => c("maxVoices", T)
                                  }),
                                  Hn({
                                    label: "Line Limit",
                                    value: l.maxLines,
                                    min: 1,
                                    max: 512,
                                    step: 1,
                                    warning: l.maxLines > 180,
                                    onChange: (T) => c("maxLines", T)
                                  }),
                                  Hn({
                                    label: "Window Limit",
                                    value: l.maxWindows,
                                    min: 1,
                                    max: 256,
                                    step: 1,
                                    warning: l.maxWindows > 72,
                                    onChange: (T) => c("maxWindows", T)
                                  }),
                                  Hn({
                                    label: "Minimum duration",
                                    value: l.minVoiceDurationBeats,
                                    min: 0,
                                    max: 2,
                                    step: 0.005,
                                    format: (T) => T.toFixed(3),
                                    warning: l.minVoiceDurationBeats <= 0.025,
                                    onChange: (T) => c("minVoiceDurationBeats", T)
                                  }),
                                  Hn({
                                    label: "Density Protection",
                                    value: l.densityCompression,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning:
                                      l.densityCompression < 0.08 || l.densityCompression > 0.9,
                                    onChange: (T) => c("densityCompression", T)
                                  }),
                                  Hn({
                                    label: "Cluster-Merge",
                                    value: l.clusterMergeStrength,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.clusterMergeStrength > 0.88,
                                    onChange: (T) => c("clusterMergeStrength", T)
                                  }),
                                  Hn({
                                    label: "Micro Offset",
                                    value: l.microOffsetStrength,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.microOffsetStrength > 0.84,
                                    onChange: (T) => c("microOffsetStrength", T)
                                  }),
                                  Hn({
                                    label: "LocalField Depth",
                                    value: l.localFieldDepth,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.localFieldDepth > 0.9,
                                    onChange: (T) => c("localFieldDepth", T)
                                  }),
                                  Hn({
                                    label: "Stretch Elasticity",
                                    value: l.stretchElasticity,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: l.stretchElasticity > 0.9,
                                    onChange: (T) => c("stretchElasticity", T)
                                  }),
                                  Hn({
                                    label: "Headroom",
                                    value: l.headroomDb,
                                    min: -36,
                                    max: 3,
                                    step: 0.5,
                                    format: (T) => `${T.toFixed(1)} dB`,
                                    warning: l.headroomDb > -3,
                                    onChange: (T) => c("headroomDb", T)
                                  })
                                ]
                              })
                            : u.jsxs("div", {
                                className:
                                  "mt-3 rounded border border-neutral-800 bg-neutral-950/55 px-2 py-1.5 text-[10px] text-neutral-500",
                                children: [
                                  "lab collapsed · ",
                                  l.maxVoices,
                                  " Voices · Density",
                                  " ",
                                  la(l.densityCompression),
                                  " · Headroom",
                                  " ",
                                  l.headroomDb.toFixed(1),
                                  " dB"
                                ]
                              })
                        ]
                      })
                    : u.jsxs("div", {
                        className: B
                          ? "rounded border border-fuchsia-900/50 bg-fuchsia-950/10 p-2"
                          : "rounded-xl border border-fuchsia-900/50 bg-fuchsia-950/10 p-3",
                        "data-xensonar-carrier-integral-synth-lab": "true",
                        children: [
                          u.jsxs("div", {
                            className: B
                              ? "flex items-center justify-end gap-2"
                              : "flex items-start justify-between gap-2",
                            children: [
                              B
                                ? null
                                : u.jsxs("div", {
                                    children: [
                                      u.jsx("div", {
                                        className:
                                          "text-[10px] uppercase tracking-[0.22em] text-fuchsia-300/80",
                                        children: "Sound Body"
                                      }),
                                      u.jsx("div", {
                                        className: "mt-1 text-[11px] text-fuchsia-100/70",
                                        children:
                                          "Timbre Coloration · independent of HarmonicXplorE series"
                                      })
                                    ]
                                  }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () =>
                                  x({ presetId: "neutral-body", paramsPatch: {}, source: "user" }),
                                className:
                                  "rounded border border-fuchsia-800/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                children: "Base Body"
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className: B
                              ? "mt-2 flex flex-wrap items-center gap-1"
                              : "mt-3 flex flex-wrap items-center gap-1.5",
                            "data-xensonar-carrier-integral-timbre-presets": "true",
                            children: bB.map((T) =>
                              u.jsx(
                                "button",
                                {
                                  type: "button",
                                  onClick: () =>
                                    x({ presetId: T.id, paramsPatch: {}, source: "user" }),
                                  className: `rounded border px-2 py-1 ${g.presetId === T.id ? "border-fuchsia-500 bg-fuchsia-500/10 text-fuchsia-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                  title: T.summary,
                                  children: T.label
                                },
                                T.id
                              )
                            )
                          }),
                          r === "harmonic-xplore-direct-carrier"
                            ? u.jsxs("div", {
                                className:
                                  "mt-3 rounded-xl border border-lime-900/60 bg-lime-950/10 p-3",
                                "data-xensonar-carrier-integral-harmonic-xplore-truth-split":
                                  "true",
                                children: [
                                  u.jsxs("div", {
                                    className: "flex items-start justify-between gap-2",
                                    children: [
                                      u.jsxs("div", {
                                        children: [
                                          u.jsx("div", {
                                            className:
                                              "text-[10px] uppercase tracking-[0.22em] text-lime-300/80",
                                            children: "HarmonicXplorE Structure"
                                          }),
                                          u.jsxs("div", {
                                            className: "mt-1 text-[10px] text-lime-100/65",
                                            children: [
                                              R,
                                              " · ",
                                              E.partials.length,
                                              " Partials · Hash ",
                                              E.configHash
                                            ]
                                          })
                                        ]
                                      }),
                                      u.jsx("button", {
                                        type: "button",
                                        "data-xensonar-carrier-integral-synth-lab-inline-audition":
                                          "true",
                                        disabled: !a || o !== null,
                                        onClick: L,
                                        className:
                                          "rounded border border-emerald-800/70 bg-emerald-950/20 px-2 py-1 text-[10px] text-emerald-100 hover:bg-emerald-900/30 disabled:opacity-50",
                                        children: "Preview"
                                      })
                                    ]
                                  }),
                                  u.jsx("div", {
                                    className: "mt-3 flex flex-wrap gap-1.5",
                                    "data-xensonar-carrier-integral-harmonic-xplore-profiles":
                                      "true",
                                    children: SB.map((T) =>
                                      u.jsx(
                                        "button",
                                        {
                                          type: "button",
                                          onClick: () =>
                                            F({
                                              profileId: T.id,
                                              seriesType: T.seriesType,
                                              phase: T.phase
                                            }),
                                          className: `rounded border px-2 py-1 ${w.profileId === T.id ? "border-lime-500 bg-lime-500/10 text-lime-100" : "border-neutral-800 text-neutral-300 hover:bg-neutral-900"}`,
                                          title: T.summary,
                                          children: T.label
                                        },
                                        T.id
                                      )
                                    )
                                  }),
                                  u.jsxs("div", {
                                    className: "mt-3 grid gap-2 sm:grid-cols-4",
                                    children: [
                                      Hn({
                                        label: "Harmonic Count",
                                        value: w.count,
                                        min: 1,
                                        max: 32,
                                        step: 1,
                                        format: (T) => `${Math.round(T)}`,
                                        onChange: (T) => F({ count: T })
                                      }),
                                      Hn({
                                        label: "Damping",
                                        value: w.rolloff,
                                        min: 0.35,
                                        max: 2.25,
                                        step: 0.01,
                                        format: (T) => T.toFixed(2),
                                        onChange: (T) => F({ rolloff: T })
                                      }),
                                      Hn({
                                        label: "Detail Density",
                                        value: w.detailDensity,
                                        min: 0.2,
                                        max: 1,
                                        step: 0.01,
                                        format: (T) => T.toFixed(2),
                                        onChange: (T) => F({ detailDensity: T })
                                      }),
                                      u.jsxs("label", {
                                        className:
                                          "grid gap-1 text-[10px] uppercase tracking-[0.14em] text-lime-100/60",
                                        children: [
                                          u.jsx("span", { children: "Register" }),
                                          u.jsxs("select", {
                                            value: w.registerFold,
                                            onChange: (T) => F({ registerFold: T.target.value }),
                                            className:
                                              "rounded border border-lime-800/60 bg-black/35 px-2 py-1 text-lime-50 outline-none focus:border-lime-400",
                                            children: [
                                              u.jsx("option", {
                                                value: "compact",
                                                children: "kompakt"
                                              }),
                                              u.jsx("option", {
                                                value: "balanced",
                                                children: "ausgewogen"
                                              }),
                                              u.jsx("option", { value: "open", children: "open" })
                                            ]
                                          })
                                        ]
                                      })
                                    ]
                                  }),
                                  u.jsxs("div", {
                                    className: "mt-2 flex flex-wrap items-center gap-1.5",
                                    "data-xensonar-carrier-integral-harmonic-xplore-detail-density":
                                      "true",
                                    children: [
                                      u.jsx("span", {
                                        className:
                                          "mr-1 text-[10px] uppercase tracking-[0.14em] text-lime-100/55",
                                        children: "Detail Mode"
                                      }),
                                      [
                                        [
                                          "balanced",
                                          "ausgewogen",
                                          "calmer 5.69 reading with fewer small intermediate candidates"
                                        ],
                                        [
                                          "dense",
                                          "dense",
                                          "higher carrier resolution: smaller painted structures contribute more strongly"
                                        ]
                                      ].map(([T, _, G]) =>
                                        u.jsx(
                                          "button",
                                          {
                                            type: "button",
                                            title: G,
                                            onClick: () =>
                                              F({
                                                detailMode: T,
                                                detailDensity:
                                                  T === "dense"
                                                    ? Math.max(w.detailDensity, 0.86)
                                                    : w.detailDensity
                                              }),
                                            className: `rounded border px-2 py-1 text-[10px] ${w.detailMode === T ? "border-lime-400 bg-lime-600/20 text-lime-50" : "border-lime-900/60 bg-black/25 text-lime-200/60 hover:bg-lime-950/35"}`,
                                            children: _
                                          },
                                          T
                                        )
                                      )
                                    ]
                                  }),
                                  u.jsxs("div", {
                                    className:
                                      "mt-2 rounded border border-lime-900/55 bg-black/25 px-2 py-1.5 text-[10px] text-lime-100/65",
                                    title: k ?? I ?? "HarmonicXplorE",
                                    children: [
                                      "Raw ",
                                      E.rawSeries.slice(0, 12).join(" : "),
                                      " · Render ",
                                      E.renderSeries.slice(0, 12).join(" : "),
                                      " · Details ",
                                      E.detailMode === "dense"
                                        ? "dense"
                                        : E.detailDensity.toFixed(2)
                                    ]
                                  })
                                ]
                              })
                            : null,
                          u.jsxs("div", {
                            className:
                              "mt-3 rounded border border-neutral-800 bg-neutral-950/55 px-2 py-1.5 text-[10px] text-neutral-500",
                            children: [
                              "Filter ",
                              Math.round(y.filterFrequency),
                              " Hz · Drive ",
                              la(y.drive),
                              " · Output ",
                              " ",
                              la(y.outputGain)
                            ]
                          }),
                          B
                            ? null
                            : u.jsx("button", {
                                type: "button",
                                onClick: () => v((T) => !T),
                                className:
                                  "mt-3 w-full rounded border border-fuchsia-800/50 bg-fuchsia-950/20 px-3 py-1.5 text-left text-[10px] uppercase tracking-[0.18em] text-fuchsia-200 hover:bg-fuchsia-900/30",
                                children: M ? "Close Synth Lab ▲" : "Shape Synth Manually ▼"
                              }),
                          M || B
                            ? u.jsxs("div", {
                                className: B
                                  ? "mt-2 grid gap-1.5 sm:grid-cols-2"
                                  : "mt-3 grid gap-2 sm:grid-cols-2",
                                "data-xensonar-carrier-integral-synth-lab-advanced": "true",
                                children: [
                                  Hn({
                                    label: "Sine",
                                    value: y.sine,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("sine", y.sine),
                                    onChange: (T) => A("sine", T)
                                  }),
                                  Hn({
                                    label: "Triangle",
                                    value: y.triangle,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("triangle", y.triangle),
                                    onChange: (T) => A("triangle", T)
                                  }),
                                  Hn({
                                    label: "Sawtooth",
                                    value: y.sawtooth,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("sawtooth", y.sawtooth),
                                    onChange: (T) => A("sawtooth", T)
                                  }),
                                  Hn({
                                    label: "Square",
                                    value: y.square,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("square", y.square),
                                    onChange: (T) => A("square", T)
                                  }),
                                  Hn({
                                    label: "Sub",
                                    value: y.sub,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("sub", y.sub),
                                    onChange: (T) => A("sub", T)
                                  }),
                                  Hn({
                                    label: "Overtones",
                                    value: y.overtone,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("overtone", y.overtone),
                                    onChange: (T) => A("overtone", T)
                                  }),
                                  Hn({
                                    label: "Detune",
                                    value: y.detuneCents,
                                    min: -48,
                                    max: 48,
                                    step: 1,
                                    format: (T) => `${Math.round(T)} ct`,
                                    warning: lo("detuneCents", y.detuneCents),
                                    onChange: (T) => A("detuneCents", T)
                                  }),
                                  Hn({
                                    label: "Harmonic Spread",
                                    value: y.harmonicSpread,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("harmonicSpread", y.harmonicSpread),
                                    onChange: (T) => A("harmonicSpread", T)
                                  }),
                                  Hn({
                                    label: "Filter",
                                    value: y.filterFrequency,
                                    min: 160,
                                    max: 7200,
                                    step: 10,
                                    format: (T) => `${Math.round(T)} Hz`,
                                    warning: lo("filterFrequency", y.filterFrequency),
                                    onChange: (T) => A("filterFrequency", T)
                                  }),
                                  Hn({
                                    label: "Filter-Q",
                                    value: y.filterQ,
                                    min: 0.1,
                                    max: 8,
                                    step: 0.05,
                                    format: (T) => T.toFixed(2),
                                    warning: lo("filterQ", y.filterQ),
                                    onChange: (T) => A("filterQ", T)
                                  }),
                                  Hn({
                                    label: "Attack",
                                    value: y.attackScale,
                                    min: 0.005,
                                    max: 0.6,
                                    step: 0.005,
                                    format: (T) => T.toFixed(3),
                                    warning: lo("attackScale", y.attackScale),
                                    onChange: (T) => A("attackScale", T)
                                  }),
                                  Hn({
                                    label: "Release",
                                    value: y.releaseScale,
                                    min: 0.04,
                                    max: 1.4,
                                    step: 0.01,
                                    format: (T) => T.toFixed(2),
                                    warning: lo("releaseScale", y.releaseScale),
                                    onChange: (T) => A("releaseScale", T)
                                  }),
                                  Hn({
                                    label: "Transient",
                                    value: y.transientGain,
                                    min: 0,
                                    max: 0.45,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("transientGain", y.transientGain),
                                    onChange: (T) => A("transientGain", T)
                                  }),
                                  Hn({
                                    label: "Stereo Width",
                                    value: y.panSpread,
                                    min: 0,
                                    max: 0.65,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("panSpread", y.panSpread),
                                    onChange: (T) => A("panSpread", T)
                                  }),
                                  Hn({
                                    label: "Drive",
                                    value: y.drive,
                                    min: 0,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("drive", y.drive),
                                    onChange: (T) => A("drive", T)
                                  }),
                                  Hn({
                                    label: "Output",
                                    value: y.outputGain,
                                    min: 0.18,
                                    max: 1,
                                    step: 0.01,
                                    format: la,
                                    warning: lo("outputGain", y.outputGain),
                                    onChange: (T) => A("outputGain", T)
                                  })
                                ]
                              })
                            : null
                        ]
                      })
              })
            ]
          })
        });
}
