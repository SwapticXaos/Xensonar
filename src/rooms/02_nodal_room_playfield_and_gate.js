/**
 * Nodal Synth Room (Part 2/2) — Room Header, Playfield Shell, Ball Controls, Mycelium Gate & Legacy Layout
 * Sequential IIFE slice inside `js-020-xen-room-nodal` (`source-manifest.json`).
 */
  function NodalRoomHeader({
    mode,
    onModeChange,
    installationSoundEnabled = false,
    onToggleInstallationSound
  }) {
    const h = P.createElement;
    const humMuted = P.useSyncExternalStore(
      __XenInstallationHum.subscribe,
      __XenInstallationHum.get,
      __XenInstallationHum.get
    );
    const labels = {
      sounddesign: ["Nodal Sound Design", "Material · Resonance · Constellation"],
      installation: ["Art Installation", "Resident nodes · Ball · Sound field"]
    };
    const current = labels[mode] || labels.installation;
    return h(
      "header",
      { className: "nd-heading nd-shared-heading" },
      h(
        "div",
        { className: "nd-heading-copy" },
        h("div", { className: "nd-eyebrow" }, "ROOM III / NODAL CENTER"),
        /* HOLO-TITLE-01: the Art Installation title ignites like a hologram (styles/post-oct/holo-title-01.css); a new key replays it when the mode is entered. Nodal Sound Design keeps its plain title. */
        mode === "installation"
          ? h(
              "h2",
              { key: "holo-title", className: "xen-holo-title" },
              h(
                "span",
                { className: "xen-holo" },
                h("span", { className: "xen-holo-scan", "aria-hidden": "true" }),
                h("span", { className: "xen-holo-main", "data-text": current[0] }, current[0]),
                h("span", { className: "xen-holo-beam", "aria-hidden": "true" })
              )
            )
          : h(
              "h2",
              { key: "plain-title" },
              mode === "sounddesign" && window.__XenTitleArt
                ? h(window.__XenTitleArt.Title, {
                    react: P,
                    room: "sounddesign",
                    text: current[0],
                    height: 30,
                    smallHeight: 24
                  })
                : current[0]
            ),
        h("p", null, current[1])
      ),
      h(
        "nav",
        { className: "nd-modes", "aria-label": "Nodal modes" },
        ...[
          ["sounddesign", "Nodal Sound Design"],
          ["installation", "Art Installation"]
        ].map(([id, label]) =>
          h(
            "button",
            {
              key: id,
              type: "button",
              className: mode === id ? "is-active" : "",
              "aria-pressed": mode === id,
              onClick: () => {
                if (mode !== id) onModeChange(id);
              }
            },
            label
          )
        ),
        ...(mode === "installation"
          ? [
              h(
                "button",
                {
                  key: "installation-sound",
                  type: "button",
                  className:
                    "nd-sound-toggle " + (installationSoundEnabled ? "is-sounding" : "is-muted"),
                  "data-installation-sound-toggle": true,
                  "aria-label": installationSoundEnabled
                    ? "Gate open · close the gate (Mycelium off, audio released)"
                    : "Gate closed · open the gate (Mycelium on)",
                  "aria-pressed": installationSoundEnabled,
                  title:
                    "The gate is closed by default (Mycelium off). Opening it switches Mycelium on; closing it releases its private audio graph.",
                  onClick: onToggleInstallationSound
                },
                installationSoundEnabled ? "◖)) Gate Open" : "◖× Gate Closed"
              ),
              h(
                "button",
                {
                  key: "installation-hum",
                  type: "button",
                  className: "nd-sound-toggle " + (humMuted ? "is-muted" : "is-sounding"),
                  "data-installation-hum-toggle": true,
                  "aria-pressed": !humMuted,
                  "aria-label": humMuted
                    ? "Mycelium hum is muted · switch the hum on"
                    : "Mycelium hum is on · mute the hum",
                  title:
                    'The continuous Mycelium hum (root, ball and node tones). Muted: the visualisation and the Residents keep running, Residents still answer the ring waves. Switch the Residents off with "Residents on / off". Not saved.',
                  onClick: () => __XenInstallationHum.toggle()
                },
                humMuted ? "◖× Hum · muted" : "◖)) Hum · ON"
              )
            ]
          : [])
      )
    );
  }
  /**
   * Room III: the Sound Designer or the Installation, under one header.
   * @param {{ mode: string, onModeChange: (mode: string) => void, myzelEnabled: boolean, installationSoundEnabled: boolean, onToggleInstallationSound: () => void, [own: string]: any }} props
   */
  function koe(props) {
    // A project saved with the historic Enhancer view opens its living installation instead.
    P.useEffect(() => {
      if (props.mode === "enhancer") props.onModeChange("installation");
    }, [props.mode, props.onModeChange]);
    const activeMode = props.mode === "enhancer" ? "installation" : props.mode;
    // NODAL-GATE-02: switching an OPEN gate off (header switch, "Gate open" in the tools row) first plays the closing; Mycelium goes off at its end.
    const guard = (fn) =>
      typeof fn !== "function"
        ? fn
        : (...args) => {
            if (
              props.myzelEnabled &&
              __nodalGateCtl.close &&
              __nodalGateCtl.close(() => fn(...args))
            )
              return;
            return fn(...args);
          };
    return P.createElement(
      "section",
      { className: "nd-room nd-room-shell", "data-nodal-mode": activeMode },
      P.createElement(NodalRoomHeader, {
        mode: activeMode,
        onModeChange: props.onModeChange,
        installationSoundEnabled: props.installationSoundEnabled,
        onToggleInstallationSound: guard(props.onToggleInstallationSound)
      }),
      activeMode === "sounddesign"
        ? P.createElement(NodalSoundDesigner, props)
        : P.createElement(
            "div",
            { className: "nd-legacy-body nd-legacy-" + activeMode },
            P.createElement(koeLegacy, {
              ...props,
              mode: activeMode,
              onToggleMyzel: guard(props.onToggleMyzel)
            })
          )
    );
  }
  function __NodalBallControls({ mix, onMix }) {
    P.useSyncExternalStore(
      __NodalBallGrid.subscribe,
      __NodalBallGrid.snapshot,
      __NodalBallGrid.snapshot
    );
    const h = P.createElement,
      params = __NodalBallGrid.params();
    const mode = mix.ballToneMode === "grid" ? "grid" : "continuous";
    const label = (/** @type {string} */ text, child) =>
      h(
        "label",
        { style: { display: "flex", flexDirection: "column", gap: 4, minWidth: 120 } },
        h("span", null, text),
        child
      );
    return h(
      "section",
      {
        "data-nodal-ball-controls": true,
        style: {
          padding: "8px 10px",
          border: "1px solid #31575c",
          borderRadius: 5,
          fontSize: 12,
          color: "#bce6e9"
        }
      },
      h(
        "div",
        { style: { display: "flex", flexWrap: "wrap", alignItems: "end", gap: 12 } },
        label(
          "Ball · Y pitch " + Math.round((mix.ballToneLevel ?? 1) * 100) + " %",
          h("input", {
            type: "range",
            min: 0,
            max: 1,
            step: 0.01,
            value: mix.ballToneLevel ?? 1,
            "aria-label": "Ball Y tone volume",
            title:
              "Mute the ball’s continuous self-tone and reaction without changing node resonances or the Root Reference.",
            onChange: (event) => onMix("ballToneLevel", Number(event.currentTarget.value))
          })
        ),
        label(
          "Trigger",
          h(
            "select",
            {
              "aria-label": "Ball tone trigger mode",
              value: mode,
              onChange: (event) => onMix("ballToneMode", event.currentTarget.value)
            },
            h("option", { value: "continuous" }, "Continuous"),
            h("option", { value: "grid" }, "Cross grid lines")
          )
        ),
        mode === "grid" &&
          params &&
          h(__XenGridControls, { extra: h(__XenGridVisibleToggle, null) })
      ),
      h(
        "p",
        { style: { fontSize: 10, color: "#819fa4", marginTop: 5 } },
        mode === "grid"
          ? __xenGridMuted(params)
            ? "The shared grid is muted. Unmute it in the Main Room to hear lines and impulses."
            : "Shared presets, step count, offsets, and muted steps from the Main Room. Changes apply there as well."
          : "Ball self-tone and reaction; at 0, node resonances remain. Root Reference can be adjusted separately."
      )
    );
  }
  function I6({
    myzelCentralColorMixer: e,
    onMyzelCentralColorMixerChange: t,
    nodalDeviceMatrix: n,
    onNodalDeviceEnabledChange: r,
    onNodalDeviceAmountChange: a,
    onNodalDeviceTargetChange: o,
    compact: i = !1
  }) {
    const [s, l] = P.useState(toe),
      c = b2.find((f) => f.value === s) ?? b2[0],
      d = ZP.filter((f) => f.active),
      p = ZP.filter((f) => !f.active);
    return u.jsxs("div", {
      className: "mt-4 space-y-4",
      "data-xensonar-room3-synth-controls": "modular",
      children: [
        u.jsxs("div", {
          className: "rounded border border-neutral-800 bg-neutral-950/40 p-2",
          children: [
            u.jsxs("div", {
              className:
                "mb-2 flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.2em] text-neutral-500",
              children: [
                u.jsx("span", { children: "Room III Focus" }),
                u.jsx("span", { className: "text-neutral-600", children: c.hint })
              ]
            }),
            u.jsx("div", {
              className: "grid gap-2 sm:grid-cols-4",
              children: b2.map((f) =>
                u.jsx(
                  "button",
                  {
                    type: "button",
                    onClick: () => l(f.value),
                    className: `rounded border px-3 py-2 text-xs font-semibold tracking-[0.08em] transition-colors ${s === f.value ? "border-cyan-400/70 bg-cyan-950/30 text-cyan-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                    children: f.label
                  },
                  f.value
                )
              )
            })
          ]
        }),
        u.jsxs("div", {
          className: "rounded border border-violet-900/60 bg-violet-950/10 p-3",
          "data-xensonar-room3-synth-section": "central-color-voice",
          children: [
            u.jsxs("div", {
              className:
                "mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-violet-900/40 pb-2",
              children: [
                u.jsxs("div", {
                  children: [
                    u.jsx("div", {
                      className: "text-[10px] uppercase tracking-[0.24em] text-violet-300/80",
                      children: "Mycelium Color Voice"
                    }),
                    u.jsx("div", {
                      className: "mt-1 text-[11px] leading-relaxed text-neutral-500",
                      children: "modular Room III synth mixer, not the App.tsx AudioGraph"
                    })
                  ]
                }),
                u.jsx("button", {
                  type: "button",
                  onClick: () => t("enabled", !e.enabled),
                  className: `px-2.5 py-1 text-[10px] uppercase tracking-widest border transition-colors ${e.enabled ? "border-violet-400/70 text-violet-100 bg-violet-950/30 hover:bg-violet-900/40" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                  children: e.enabled ? "On" : "Off"
                })
              ]
            }),
            u.jsx("div", {
              className: "grid gap-4 md:grid-cols-4 xl:grid-cols-7",
              children: noe.map((f) => {
                const b = Number(e[f.field] ?? 0);
                return u.jsxs(
                  "label",
                  {
                    className: "block text-xs text-neutral-400",
                    children: [
                      u.jsxs("span", {
                        className: "mb-1 block text-neutral-500",
                        children: [f.label, " ", (b * 100).toFixed(0), "%"]
                      }),
                      u.jsx("input", {
                        type: "range",
                        min: "0",
                        max: String(f.max ?? 1),
                        step: "0.01",
                        value: b,
                        onChange: (g) => t(f.field, parseFloat(g.target.value)),
                        className: "w-full cursor-pointer",
                        disabled: !e.enabled && f.field !== "volume"
                      })
                    ]
                  },
                  f.field
                );
              })
            })
          ]
        }),
        u.jsxs("div", {
          className: "rounded border border-fuchsia-900/55 bg-fuchsia-950/10 p-3",
          "data-xensonar-room3-synth-section": "nodal-modulation-matrix",
          children: [
            u.jsxs("div", {
              className:
                "mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-fuchsia-900/40 pb-2",
              children: [
                u.jsx("div", {
                  className: "text-[10px] uppercase tracking-[0.24em] text-fuchsia-300/80",
                  children: "Nodal Modulation Matrix"
                }),
                u.jsx("div", {
                  className: "text-[11px] text-neutral-500",
                  children: "safe default routes"
                })
              ]
            }),
            u.jsx("div", {
              className: "grid gap-2 md:grid-cols-2",
              children: R0.map((f) =>
                u.jsxs(
                  "div",
                  {
                    className: "rounded border border-neutral-800 bg-neutral-950/45 px-3 py-2",
                    children: [
                      u.jsxs("div", {
                        className: "flex items-center justify-between gap-2",
                        children: [
                          u.jsx("div", {
                            className: "text-[11px] font-semibold text-fuchsia-100",
                            children: f.label
                          }),
                          u.jsxs("div", {
                            className: "text-[10px] text-neutral-500",
                            children: [Math.round(f.amount * 100), "%"]
                          })
                        ]
                      }),
                      u.jsxs("div", {
                        className: "mt-1 text-[10px] leading-relaxed text-neutral-500",
                        children: [
                          Kae[f.source],
                          " → ",
                          $ae[f.target],
                          " · ",
                          f.curve,
                          " · ",
                          f.smoothingMs,
                          "ms"
                        ]
                      })
                    ]
                  },
                  f.id
                )
              )
            })
          ]
        })
      ]
    });
  }
  /* WAVE-1: retired unreachable legacy Enhancer UI (roe); Room III routes enhancer -> installation. */
  function uoe(e) {
    return e ? "all_off" : "normal";
  }
  /**
   * The Installation: residents (standing nodes), their arrangement and what they listen to.
   * @param {{ installationFieldConfig: import('../ts/live/playfield').InstallationFieldConfig, savedResidentConstellations: import('../ts/live/playfield').ResidentConstellation[], [own: string]: any }} e
   */
  function Aoe(e) {
    const {
        installationFieldConfig: t,
        particleSoundsMuted: n,
        onToggleInstallNomadAttractor: r,
        onToggleInstallResidents: a,
        onSetInstallResidentVolume: o,
        onSetInstallResidentSystem: i,
        onSetInstallResidentMode: s,
        onToggleInstallResidentWaveExcitation: l,
        onToggleInstallResidentBallCoupling: c,
        onSetParticleSoundMode: d,
        onSetInstallationResidentSound: p,
        onSetInstallationResidentElasticPitch: f,
        customResidentSoundPreset: b,
        customResidentElasticPitch: g,
        onSetCustomResidentSound: y,
        onSetCustomResidentElasticPitch: x,
        onPreviewPendingCustomResident: A,
        selectedResidentLabel: M,
        selectedResidentFrequencyHz: v,
        residentRootHz: w,
        residentAddFrequencyHz: R,
        onResidentAddFrequencySliderChange: k,
        onAddResident: I,
        residentConstellationName: E,
        onResidentConstellationNameChange: F,
        savedResidentConstellations: L,
        onSaveResidentConstellation: B,
        onLoadResidentConstellation: O,
        onDeleteResidentConstellation: T,
        onOpenClassicField: _,
        onOpenRefactorField: G,
        installationMix: j,
        onInstallationMixChange: N,
        tParams: W,
        onTParamChange: V,
        myzelCentralColorMixer: U,
        onMyzelCentralColorMixerChange: H,
        nodalDeviceMatrix: q,
        onNodalDeviceEnabledChange: K,
        onNodalDeviceAmountChange: Y,
        onNodalDeviceTargetChange: J,
        residentSoundMenuGroups: Z,
        residentWorkbenchSendConfirmed: te,
        onMarkResidentWorkbenchSent: X
      } = e,
      Q = uoe(n),
      ne = rI(R);
    return u.jsxs(u.Fragment, {
      children: [
        u.jsxs("div", {
          className:
            "mt-4 rounded border border-amber-900/40 bg-amber-950/10 p-4 text-sm text-neutral-300",
          children: [
            u.jsx("div", {
              className: "text-[10px] uppercase tracking-[0.24em] text-amber-300",
              children: "Art Installation · Field Access"
            }),
            u.jsx("div", { className: "mt-2 text-neutral-400", children: loe }),
            u.jsxs("div", {
              className: "mt-4 grid gap-3 md:grid-cols-2",
              children: [
                u.jsx("button", {
                  type: "button",
                  onClick: _,
                  className:
                    "rounded border border-violet-700/60 bg-violet-950/20 px-4 py-3 text-sm font-semibold text-violet-100 hover:bg-violet-900/40",
                  children: "Xensonar Classic"
                }),
                u.jsx("button", {
                  type: "button",
                  onClick: G,
                  className:
                    "rounded border border-cyan-700/60 bg-cyan-950/20 px-4 py-3 text-sm font-semibold text-cyan-100 hover:bg-cyan-900/40",
                  children: aoe
                })
              ]
            }),
            u.jsxs("div", {
              "data-installation-resident-controls": "true",
              className: "mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3",
              children: [
                u.jsxs("label", {
                  className: "block text-xs text-neutral-400",
                  children: [
                    u.jsxs("span", {
                      className: "mb-1 block text-neutral-500",
                      children: ["Resident Volume", (t.residentVolume * 100).toFixed(0), "%"]
                    }),
                    u.jsx("input", {
                      type: "range",
                      min: "0",
                      max: "1",
                      step: "0.01",
                      value: t.residentVolume,
                      onChange: (ee) => o(parseFloat(ee.target.value)),
                      className: "w-full cursor-pointer"
                    })
                  ]
                }),
                u.jsxs("div", {
                  children: [
                    u.jsx("label", {
                      className: "mb-1 block text-xs text-neutral-500",
                      children: "Resident System"
                    }),
                    u.jsx("select", {
                      value: t.residentSystem,
                      onChange: (ee) => i(ee.target.value),
                      className:
                        "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-200",
                      children: j0.map((ee) =>
                        u.jsx("option", { value: ee.value, children: ee.label }, ee.value)
                      )
                    })
                  ]
                }),
                u.jsxs("div", {
                  children: [
                    u.jsx("label", {
                      className: "mb-1 block text-xs text-neutral-500",
                      children: "Resident Mode"
                    }),
                    u.jsx("select", {
                      value: t.residentMode,
                      onChange: (ee) => s(ee.target.value),
                      className:
                        "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-200",
                      children: Ka(t.residentSystem).map((ee) =>
                        u.jsx("option", { value: ee.value, children: ee.label }, ee.value)
                      )
                    })
                  ]
                })
              ]
            }),
            u.jsx("div", {
              className: "mt-4 flex flex-wrap gap-3",
              children: u.jsxs("label", {
                className:
                  "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                children: [
                  u.jsx("input", { type: "checkbox", checked: t.residentsEnabled, onChange: a }),
                  "Residents on / off"
                ]
              })
            }),
            u.jsx("div", {
              className: "mt-4 text-[10px] uppercase tracking-[0.22em] text-neutral-500",
              children: "Nomad Attractors"
            }),
            u.jsxs("div", {
              className: "mt-2 flex flex-wrap gap-3",
              children: [
                u.jsxs("label", {
                  className:
                    "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                  children: [
                    u.jsx("input", {
                      type: "checkbox",
                      checked: t.nomadAttractors.cursor,
                      onChange: () => r("cursor")
                    }),
                    "Cursor"
                  ]
                }),
                u.jsxs("label", {
                  className:
                    "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                  children: [
                    u.jsx("input", {
                      type: "checkbox",
                      checked: t.nomadAttractors.oscillatorBall,
                      onChange: () => r("oscillatorBall")
                    }),
                    "Oscillator Ball"
                  ]
                })
              ]
            }),
            u.jsx("div", {
              className: "mt-4 text-[10px] uppercase tracking-[0.22em] text-neutral-500",
              children: "Resident Reactions"
            }),
            u.jsx("div", {
              className: "mt-2 flex flex-wrap gap-3",
              children: u.jsxs("label", {
                className:
                  "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                children: [
                  u.jsx("input", {
                    type: "checkbox",
                    checked: t.residentWaveExcitation.sonarWaves,
                    onChange: () => l("sonarWaves")
                  }),
                  "Sonar Waves"
                ]
              })
            }),
            u.jsx("div", {
              className: "mt-4 text-[10px] uppercase tracking-[0.22em] text-neutral-500",
              children: "Resident Coupling"
            }),
            u.jsx("div", {
              className: "mt-2 flex flex-wrap gap-3",
              children: u.jsxs("label", {
                className:
                  "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                children: [
                  u.jsx("input", {
                    type: "checkbox",
                    checked: t.residentBallCoupling.oscillatorBall,
                    onChange: () => c("oscillatorBall")
                  }),
                  "Oscillator Ball"
                ]
              })
            }),
            u.jsx("div", {
              className: "mt-4 text-[10px] uppercase tracking-[0.22em] text-neutral-500",
              children: "Particle Mode"
            }),
            u.jsx("div", {
              className: "mt-2 flex flex-wrap gap-3",
              children: u.jsxs("label", {
                className:
                  "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                children: [
                  u.jsx("span", { className: "text-neutral-400", children: "Particles" }),
                  u.jsxs("select", {
                    value: Q,
                    onChange: (ee) => d(ee.target.value),
                    className:
                      "rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-200",
                    children: [
                      u.jsx("option", { value: "normal", children: "Normal" }),
                      u.jsx("option", { value: "all_off", children: "All Off" })
                    ]
                  })
                ]
              })
            }),
            u.jsx("div", {
              className: "mt-4 text-[10px] uppercase tracking-[0.22em] text-neutral-500",
              children: "Resident System Sound"
            }),
            u.jsxs("div", {
              className: "mt-2 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end",
              children: [
                u.jsxs("label", {
                  className:
                    "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                  children: [
                    u.jsx("span", { className: "text-neutral-400", children: "System-Residents" }),
                    u.jsx("select", {
                      value: t.residentSound,
                      onChange: (ee) => p(ee.target.value),
                      className:
                        "rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-200",
                      children: Z.map((ee) =>
                        u.jsx(
                          "optgroup",
                          {
                            label: ee.label,
                            children: ee.options.map((ie) =>
                              u.jsx("option", { value: ie.value, children: ie.label }, ie.value)
                            )
                          },
                          ee.id
                        )
                      )
                    })
                  ]
                }),
                u.jsxs("label", {
                  className:
                    "flex items-center gap-2 rounded border border-cyan-900/35 bg-cyan-950/10 px-3 py-2 text-xs text-cyan-100",
                  children: [
                    u.jsx("input", {
                      type: "checkbox",
                      checked: !!t.residentElasticPitch,
                      onChange: (ee) => f(ee.target.checked),
                      disabled: !String(t.residentSound).startsWith("sample:")
                    }),
                    "Pitch Stable / Tempo Free"
                  ]
                })
              ]
            }),
            u.jsx("div", {
              className: "mt-2 text-[11px] text-neutral-500",
              children:
                "The Resident System Sound immediately affects all systemic Residents in the current constellation. The Pitch Stable / Tempo Free option applies only to samples and uses elastic Resident playback there. Custom Residents can retain their own sound when created."
            }),
            u.jsxs("div", {
              className: "mt-5 rounded border border-neutral-800 bg-black/25 p-3",
              children: [
                u.jsx("div", {
                  className: "mb-3 text-[11px] text-neutral-500",
                  children:
                    "Right-click a Resident on the canvas to delete it. In the main room, right-click continues to toggle Echo on/off."
                }),
                u.jsxs("div", {
                  className: "grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end",
                  children: [
                    u.jsxs("div", {
                      children: [
                        u.jsx("div", {
                          className: "text-[10px] uppercase tracking-[0.22em] text-neutral-500",
                          children: "Custom Residents"
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-xs leading-relaxed text-neutral-400",
                          children:
                            "Use the Hz spectrum as the workbench basis: set frequency directly and send it with the button as a new resident sound body to the workbench row at the upper right."
                        })
                      ]
                    }),
                    u.jsxs("button", {
                      type: "button",
                      onClick: () => {
                        (I(), X());
                      },
                      className:
                        "rounded border border-emerald-700/60 bg-emerald-950/25 px-4 py-3 text-xs font-semibold text-emerald-100 hover:bg-emerald-900/40",
                      children: ["Send to Workbench", te ? " ⤴️✅" : ""]
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "mt-3 rounded border border-fuchsia-900/35 bg-fuchsia-950/10 p-4",
                  children: [
                    u.jsxs("div", {
                      className: "flex flex-wrap items-center justify-between gap-3",
                      children: [
                        u.jsxs("div", {
                          children: [
                            u.jsx("div", {
                              className: "text-[10px] uppercase tracking-[0.22em] text-fuchsia-300",
                              children: "Hz Workbench"
                            }),
                            u.jsxs("div", {
                              className: "mt-1 text-sm text-neutral-200",
                              children: ["New Custom Resident:", R.toFixed(1), " Hz"]
                            })
                          ]
                        }),
                        u.jsxs("label", {
                          className: "flex items-center gap-2 text-xs text-neutral-400",
                          children: [
                            u.jsx("span", { className: "text-neutral-500", children: "Hz" }),
                            u.jsx("input", {
                              type: "number",
                              min: $d,
                              max: Gy,
                              step: "0.1",
                              value: R.toFixed(1),
                              onChange: (ee) => {
                                const ie = parseFloat(ee.target.value);
                                Number.isFinite(ie) && k(rI(ie));
                              },
                              className:
                                "w-28 rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-100"
                            })
                          ]
                        })
                      ]
                    }),
                    u.jsxs("label", {
                      className: "mt-4 block text-xs text-neutral-300",
                      children: [
                        u.jsx("span", {
                          className: "mb-2 block text-neutral-500",
                          children: "Direct Hz spectrum for new resident sound bodies"
                        }),
                        u.jsx("input", {
                          type: "range",
                          min: "0",
                          max: "1",
                          step: "0.001",
                          value: ne,
                          onChange: (ee) => k(parseFloat(ee.target.value)),
                          className: "block w-full cursor-pointer accent-fuchsia-400",
                          style: { height: "2.5rem" }
                        }),
                        u.jsxs("span", {
                          className:
                            "mt-1 flex items-center justify-between text-[11px] text-neutral-500",
                          children: [
                            u.jsxs("span", { children: [$d.toFixed(0), " Hz"] }),
                            u.jsx("span", { children: "logarithmic resolution" }),
                            u.jsxs("span", { children: [Gy.toFixed(0), " Hz"] })
                          ]
                        })
                      ]
                    }),
                    u.jsx("div", {
                      className: "mt-4 text-[10px] uppercase tracking-[0.22em] text-neutral-500",
                      children: "Custom Resident Sound"
                    }),
                    u.jsxs("div", {
                      className: "mt-2 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end",
                      children: [
                        u.jsxs("div", {
                          className: "grid gap-3",
                          children: [
                            u.jsxs("label", {
                              className:
                                "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-3 py-2 text-sm text-neutral-300",
                              children: [
                                u.jsx("span", {
                                  className: "text-neutral-400",
                                  children: "New Custom Resident"
                                }),
                                u.jsx("select", {
                                  value: b,
                                  onChange: (ee) => y(ee.target.value),
                                  className:
                                    "rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-200",
                                  children: Z.map((ee) =>
                                    u.jsx(
                                      "optgroup",
                                      {
                                        label: ee.label,
                                        children: ee.options.map((ie) =>
                                          u.jsx(
                                            "option",
                                            { value: ie.value, children: ie.label },
                                            ie.value
                                          )
                                        )
                                      },
                                      ee.id
                                    )
                                  )
                                })
                              ]
                            }),
                            u.jsxs("label", {
                              className:
                                "flex items-center gap-2 rounded border border-cyan-900/35 bg-cyan-950/10 px-3 py-2 text-xs text-cyan-100",
                              children: [
                                u.jsx("input", {
                                  type: "checkbox",
                                  checked: !!g,
                                  onChange: (ee) => x(ee.target.checked),
                                  disabled: !String(b).startsWith("sample:")
                                }),
                                "Pitch Stable / Tempo Free"
                              ]
                            })
                          ]
                        }),
                        u.jsx("button", {
                          type: "button",
                          onClick: A,
                          className:
                            "rounded border border-fuchsia-700/60 bg-fuchsia-950/25 px-4 py-3 text-xs font-semibold text-fuchsia-100 hover:bg-fuchsia-900/40",
                          children: "Preview Resident"
                        })
                      ]
                    }),
                    u.jsx("div", {
                      className: "mt-2 text-[11px] text-neutral-500",
                      children:
                        "This menu applies only to the Custom Resident you are currently preparing in the Hz workbench. When added, it keeps this sound in the current session and in saved constellations. The pitch-stable option applies only to samples."
                    }),
                    u.jsxs("div", {
                      className: "mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start",
                      children: [
                        u.jsx("div", {
                          className: "text-xs leading-relaxed text-neutral-400",
                          children:
                            "Custom Residents refer directly to Hz. Root, System, and Mode interpret the systemic Residents above that layer. Preview here always targets the new Resident currently being prepared."
                        }),
                        u.jsx("div", {
                          className:
                            "rounded border border-neutral-800 bg-neutral-950/40 px-3 py-2 text-xs text-neutral-400",
                          children:
                            "New Custom Residents appear as a row at the upper right and can be dragged freely into the field or saved in constellations."
                        })
                      ]
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "mt-4 grid gap-4 md:grid-cols-3",
                  children: [
                    u.jsxs("div", {
                      className:
                        "rounded border border-neutral-800 bg-neutral-950/40 p-3 text-xs text-neutral-300",
                      children: [
                        u.jsx("div", {
                          className: "text-neutral-500",
                          children: "Workbench Status"
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-sm text-neutral-100",
                          children: M ?? "Nothing selected yet"
                        }),
                        u.jsxs("div", {
                          className: "mt-1 text-[11px] text-neutral-500",
                          children: ["Active Root: ", w.toFixed(1), " Hz"]
                        }),
                        u.jsx("div", {
                          className: "mt-1 text-[11px] text-neutral-500",
                          children: v
                            ? `Selected Resident ${v.toFixed(1)} Hz`
                            : "Click or drag a Resident on the canvas, or right-click to delete it."
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded border border-neutral-800 bg-neutral-950/40 p-3 text-xs text-neutral-400",
                      children: [
                        u.jsx("div", {
                          className: "text-neutral-500",
                          children: "Systemic Residents"
                        }),
                        u.jsx("div", {
                          className: "mt-1 leading-relaxed",
                          children:
                            "Resident System distributes the root plus pitch steps across the existing node system. Resident Mode adds only a mute pattern and slightly darkens muted nodes."
                        })
                      ]
                    }),
                    u.jsxs("div", {
                      className:
                        "rounded border border-neutral-800 bg-neutral-950/40 p-3 text-xs text-neutral-400",
                      children: [
                        u.jsx("div", {
                          className: "text-neutral-500",
                          children: "Custom Residents"
                        }),
                        u.jsx("div", {
                          className: "mt-1 leading-relaxed",
                          children:
                            "The canvas may then simply show Custom or the Hz value instead of Root, a number, or a ratio. Frequency remains the underlying ground truth."
                        })
                      ]
                    })
                  ]
                }),
                u.jsxs("div", {
                  className: "mt-4 grid gap-3 md:grid-cols-[1.2fr_auto]",
                  children: [
                    u.jsxs("label", {
                      className: "block text-xs text-neutral-400",
                      children: [
                        u.jsx("span", {
                          className: "mb-1 block text-neutral-500",
                          children: "Resident Constellation"
                        }),
                        u.jsx("input", {
                          value: E,
                          onChange: (ee) => F(ee.target.value),
                          className:
                            "w-full rounded border border-neutral-700 bg-neutral-950 px-2 py-1 text-sm text-neutral-200"
                        })
                      ]
                    }),
                    u.jsx("button", {
                      type: "button",
                      onClick: B,
                      className:
                        "self-end rounded border border-amber-700/60 bg-amber-950/25 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-900/40",
                      children: "Save Constellation"
                    })
                  ]
                }),
                u.jsx("div", {
                  className: "mt-4 grid gap-2",
                  children:
                    L.length === 0
                      ? u.jsx("div", {
                          className: "text-xs text-neutral-500",
                          children: "No saved Resident constellations yet."
                        })
                      : L.map((ee) =>
                          u.jsxs(
                            "div",
                            {
                              className:
                                "flex flex-wrap items-center justify-between gap-2 rounded border border-neutral-800 bg-neutral-950/35 px-3 py-2 text-xs",
                              children: [
                                u.jsxs("div", {
                                  children: [
                                    u.jsx("div", {
                                      className: "text-neutral-100",
                                      children: ee.name
                                    }),
                                    u.jsx("div", {
                                      className: "text-neutral-500",
                                      children: new Date(ee.createdAt).toLocaleString("de-DE")
                                    })
                                  ]
                                }),
                                u.jsxs("div", {
                                  className: "flex gap-2",
                                  children: [
                                    u.jsx("button", {
                                      type: "button",
                                      onClick: () => O(ee.id),
                                      className:
                                        "rounded border border-cyan-700/60 bg-cyan-950/20 px-2 py-1 text-cyan-100 hover:bg-cyan-900/35",
                                      children: "Load"
                                    }),
                                    u.jsx("button", {
                                      type: "button",
                                      onClick: () => T(ee.id),
                                      className:
                                        "rounded border border-neutral-700 px-2 py-1 text-neutral-300 hover:bg-neutral-900",
                                      children: "Remove"
                                    })
                                  ]
                                })
                              ]
                            },
                            ee.id
                          )
                        )
                })
              ]
            })
          ]
        }),
        u.jsxs("div", {
          className: "mt-6 grid gap-4 md:grid-cols-4",
          children: [
            u.jsxs("label", {
              className: "block text-xs text-neutral-400",
              children: [
                u.jsxs("span", {
                  className: "mb-1 block text-neutral-500",
                  children: ["Ball Loudness ", (j.ballLevel * 100).toFixed(0), "%"]
                }),
                u.jsx("input", {
                  type: "range",
                  min: "0",
                  max: "1",
                  step: "0.01",
                  value: j.ballLevel,
                  onChange: (ee) => N("ballLevel", parseFloat(ee.target.value)),
                  className: "w-full cursor-pointer"
                })
              ]
            }),
            u.jsxs("label", {
              className: "block text-xs text-neutral-400",
              children: [
                u.jsxs("span", {
                  className: "mb-1 block text-neutral-500",
                  children: ["Node Decay ", (j.decay * 100).toFixed(0), "%"]
                }),
                u.jsx("input", {
                  type: "range",
                  min: "0",
                  max: "1",
                  step: "0.01",
                  value: j.decay,
                  onChange: (ee) => N("decay", parseFloat(ee.target.value)),
                  className: "w-full cursor-pointer"
                })
              ]
            }),
            u.jsxs("label", {
              className: "block text-xs text-neutral-400",
              children: [
                u.jsxs("span", {
                  className: "mb-1 block text-neutral-500",
                  children: ["Layer-Slimness ", (W.slimLayers * 100).toFixed(0), "%"]
                }),
                u.jsx("input", {
                  type: "range",
                  min: "0",
                  max: "1",
                  step: "0.01",
                  value: W.slimLayers,
                  onChange: (ee) => V("slimLayers", parseFloat(ee.target.value)),
                  className: "w-full cursor-pointer"
                })
              ]
            }),
            u.jsxs("label", {
              className: "block text-xs text-neutral-400",
              children: [
                u.jsxs("span", {
                  className: "mb-1 block text-neutral-500",
                  children: ["Drift / Roughness ", (W.rawReality * 100).toFixed(0), "%"]
                }),
                u.jsx("input", {
                  type: "range",
                  min: "0",
                  max: "1",
                  step: "0.01",
                  value: W.rawReality,
                  onChange: (ee) => V("rawReality", parseFloat(ee.target.value)),
                  className: "w-full cursor-pointer"
                })
              ]
            })
          ]
        }),
        u.jsx(I6, {
          myzelCentralColorMixer: U,
          onMyzelCentralColorMixerChange: H,
          nodalDeviceMatrix: q,
          onNodalDeviceEnabledChange: K,
          onNodalDeviceAmountChange: Y,
          onNodalDeviceTargetChange: J,
          compact: !0
        })
      ]
    });
  }
  function xoe(e) {
    return {
      value: `sample:${e.id}`,
      label: L6(e.name, "Samples"),
      hint: `Sample storage · ${Xp(e)}`,
      originLabel: "Samples"
    };
  }
  function woe(e = []) {
    const t = [{ id: "resident_builtins", label: "Resident Timbres", options: Moe }];
    return (
      e.length > 0 &&
        t.push({
          id: "samples",
          label: "Sample storage",
          options: e.map(xoe).sort((n, r) => n.label.localeCompare(r.label))
        }),
      t
    );
  }
  function Roe() {
    const [e, t] = P.useState([]),
      [n, r] = P.useState(/** @type {number | null} */ (null));
    return (
      P.useEffect(() => {
        let o = !1;
        const i = () => {
          gs()
            .then((s) => {
              o || t(s);
            })
            .catch((s) => {
              (hr("samples", "myzel-sample-list-refresh", s), o || t([]));
            });
        };
        return (
          i(),
          window.addEventListener(Kd, i),
          () => {
            ((o = !0), window.removeEventListener(Kd, i));
          }
        );
      }, []),
      P.useEffect(() => {
        if (n === null) return;
        const o = window.setTimeout(() => r(null), 1800);
        return () => window.clearTimeout(o);
      }, [n]),
      {
        residentSoundMenuGroups: P.useMemo(() => woe(e), [e]),
        residentWorkbenchSendConfirmed: n !== null,
        markResidentWorkbenchSent: () => r(Date.now())
      }
    );
  }
  function MyzelG2EffectEditor({ getNodes, onChangeEffect, revision }) {
    const [open, setOpen] = P.useState(false);
    const [localRevision, refresh] = P.useState(0);
    if (typeof getNodes !== "function" || typeof onChangeEffect !== "function") return null;
    const originals = getNodes().filter((node) => !node.isCustomResident);
    return u.jsxs("section", {
      className: "rounded border border-neutral-800 bg-neutral-950/60 px-3 py-2",
      children: [
        u.jsx("button", {
          type: "button",
          onClick: () => setOpen((value) => !value),
          "aria-expanded": open,
          className:
            "w-full text-left text-xs font-semibold tracking-wide text-neutral-300 hover:text-cyan-200",
          children: open
            ? "▾ Advanced · JI / Organ Assignment"
            : "▸ Advanced · JI / Organ Assignment"
        }),
        open &&
          u.jsxs("div", {
            className: "mt-3 space-y-3",
            children: [
              u.jsx("p", {
                className: "text-xs text-neutral-500",
                children:
                  "Each Rebuild Layout shuffles the organ mapping as well as node positions, and with them the constellation cosmos. Intervals and tuning stay unchanged. Manual changes affect the live installation and can be saved with the constellation."
              }),
              originals.length === 0
                ? u.jsx("p", {
                    className: "text-xs text-neutral-500",
                    children: "Build a layout to assign its organ roles."
                  })
                : u.jsx("div", {
                    className: "grid gap-2 sm:grid-cols-2 lg:grid-cols-3",
                    children: originals.map((node, index) => {
                      const legacy =
                        MYZEL_JI_EFFECTS[
                          Math.abs(Math.round(node.residentStepIndex ?? index)) %
                            MYZEL_JI_EFFECTS.length
                        ];
                      const value = MYZEL_JI_EFFECTS.includes(node.myzelEffectModuleType)
                        ? node.myzelEffectModuleType
                        : legacy;
                      return u.jsxs(
                        "label",
                        {
                          className:
                            "flex items-center gap-2 rounded border border-neutral-800 bg-black/30 px-2 py-2 text-xs",
                          children: [
                            u.jsx("span", {
                              className: "min-w-[3rem] font-mono text-amber-200",
                              children: node.label
                            }),
                            u.jsx("select", {
                              value,
                              onChange: (event) => {
                                onChangeEffect(node.residentId ?? node.label, event.target.value);
                                refresh((v) => v + 1);
                              },
                              "aria-label": `${node.label} organ`,
                              className:
                                "min-w-0 flex-1 rounded border border-neutral-700 bg-neutral-900 px-2 py-1 text-neutral-100",
                              children: MYZEL_JI_EFFECTS.map((type) =>
                                u.jsx(
                                  "option",
                                  { value: type, children: MYZEL_JI_EFFECT_LABELS[type] },
                                  type
                                )
                              )
                            })
                          ]
                        },
                        node.residentId ?? index
                      );
                    })
                  })
            ]
          })
      ]
    });
  }
  /* NODAL-GATE-01: the Art Installation sits behind a closed temple gate. Turning the seal (click) opens it: the seal turns,
   the two halves slide apart and the sound opens from a muffled low-pass to full (myzelGGateSweep). Mycelium OFF closes it.
   WARM zone: CSS transitions only, one timer per phase, no per-frame work; the audio sweep is a single AudioParam ramp. */
  const NODAL_GATE_TURN_MS = 1800,
    NODAL_GATE_HOLE_MS = 900,
    NODAL_GATE_OPEN_MS = 2600,
    NODAL_GATE_SWEEP_S = 3.6;
  /* NODAL-GATE-02: closing is its own choreography (not the opening played backwards): the mandala grows from a point in the middle (point, circle, the mark inside), then the two halves
   slide in from the sides with their half-circle openings still open, then the centre closes (0 - 1.7 s build, 1.45 - 2.95 s halves, 2.95 - 3.75 s centre). The low-pass glides down at the same time
   (louder to muffled), and only at the end Mycelium is really switched off (audio released). The real switch-off waits for the end: that is what __nodalGateCtl.close(finish) does. */
  const NODAL_GATE_SEAL_MS = 3800,
    NODAL_GATE_GLITCH_MS = 2400;
  const __nodalGateCtl = { close: /** @type {((finish: any) => boolean) | null} */ (null) };
  const __nodalGateRunes = [
    "M0 -1a1 1 0 1 1-1 1a2 2 0 1 1 2 2a3 3 0 1 1-3-3M-0.9 5.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M-4 -3Q0 -7 4 -3M-2.9 1a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0M1.1 1a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0M-0.9 4.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M0 -5Q3 -2.5 0 0Q-3 2.5 0 5M-3.9 -3a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0M2.1 3a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M-1.5 -1L-3 -5M1.5 -1L3 -5M-2.5 2a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
    "M-4 -4Q0 0-4 4M4 -4Q0 0 4 4M-0.9 0a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M-3 5Q-3 -5 3 -5Q1 -2 3 0M-1.4 2a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M-4 3A4 4 0 0 1 4 3M-2 3A2 2 0 0 1 2 3M-0.9 5.5a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M-4 -4L0 -1L-3 2L3 5M2.1 -4a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0",
    "M-4 0Q0 -4 4 0Q0 4-4 0M-0.7 0a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0 -1.4 0",
    "M3 -3A4 4 0 1 0 3 3M3 0H5M-0.9 0a0.9 0.9 0 1 0 1.8 0a0.9 0.9 0 1 0 -1.8 0"
  ];
  // The XenSonar mark (same geometry as the logo in the header, 64-unit box centred), drawn so every part can be pulled outwards.
  function NodalGateSeal() {
    const h = P.createElement,
      k = 2.3,
      m = (/** @type {number} */ v) => ((v - 32) * k).toFixed(1),
      fly = (/** @type {number} */ dx, /** @type {number} */ dy) => ({ "--dx": dx.toFixed(1) + "px", "--dy": dy.toFixed(1) + "px" });
    const runes = Array.from({ length: 24 }, (_, i) =>
      h("path", {
        key: i,
        d: __nodalGateRunes[(i * 7) % 10],
        transform: `rotate(${i * 15}) translate(0 -80)`
      })
    );
    const ticks = Array.from({ length: 48 }, (_, i) =>
      h("line", {
        key: i,
        x1: 0,
        y1: -94,
        x2: 0,
        y2: i % 4 ? -90 : -86,
        transform: `rotate(${i * 7.5})`
      })
    );
    const out = (/** @type {number} */ x, /** @type {number} */ y, f = 150) => {
      const dx = x - 32,
        dy = y - 32,
        l = Math.hypot(dx, dy) || 1;
      return fly((dx / l) * f, (dy / l) * f);
    };
    // NODAL-GATE-02: while the gate closes every part grows out of the middle to its place, the inner ones first (--bx/--by: from the middle, --bd: delay by distance).
    const grow = (/** @type {number} */ x, /** @type {number} */ y) => ({
      "--bx": (-(x - 32) * k).toFixed(1) + "px",
      "--by": (-(y - 32) * k).toFixed(1) + "px",
      "--bd": (0.62 + Math.hypot(x - 32, y - 32) * 0.03).toFixed(2) + "s"
    });
    const tri = [
      ["32,4.4 38.0,10.5 26.0,10.5"],
      ["59.6,32 53.5,38.0 53.5,26.0"],
      ["32,59.6 26.0,53.5 38.0,53.5"],
      ["4.4,32 10.5,26.0 10.5,38.0"],
      ["13.1,13.1 21.1,13.1 13.1,21.1"],
      ["50.9,13.1 42.9,13.1 50.9,21.1"],
      ["13.1,50.9 21.1,50.9 13.1,42.9"],
      ["50.9,50.9 42.9,50.9 50.9,42.9"]
    ];
    const dots = [
      [32, 14],
      [44.7, 19.3],
      [50, 32],
      [44.7, 44.7],
      [32, 50],
      [19.3, 44.7],
      [14, 32],
      [19.3, 19.3]
    ];
    return h(
      "svg",
      { className: "nd-gate-seal", viewBox: "-100 -100 200 200", "aria-hidden": "true" },
      h("circle", { className: "nd-gate-seed", r: 5 }),
      h(
        "g",
        { className: "nd-gate-seal-ring" },
        h("circle", { className: "nd-gate-seal-disc", r: 98 }),
        h("circle", { r: 72 }),
        ticks,
        h("g", { className: "nd-gate-seal-runes" }, runes)
      ),
      h(
        "g",
        { className: "nd-gate-mark" },
        ...[0, 45, 90, 135].map((r) =>
          h(
            "g",
            { key: "e" + r, transform: `rotate(${r})` },
            h("ellipse", {
              className: "nd-gate-petal",
              rx: (3.4 * k).toFixed(1),
              ry: (12.2 * k).toFixed(1)
            })
          )
        ),
        ...[
          [32, 23],
          [41, 32],
          [32, 41],
          [23, 32]
        ].map(([x, y], i) =>
          h("circle", {
            key: "c" + i,
            className: "nd-gate-fly",
            style: { ...out(x, y), ...grow(x, y) },
            cx: m(x),
            cy: m(y),
            r: (9.2 * k).toFixed(1)
          })
        ),
        ...tri.map(([pts], i) => {
          const q = pts.split(" ").map((v) => v.split(",").map(Number)),
            cx = (q[0][0] + q[1][0] + q[2][0]) / 3,
            cy = (q[0][1] + q[1][1] + q[2][1]) / 3;
          return h("polygon", {
            key: "t" + i,
            className: "nd-gate-fly",
            style: { ...out(cx, cy, 170), ...grow(cx, cy) },
            points: q.map(([x, y]) => m(x) + "," + m(y)).join(" ")
          });
        }),
        ...dots.map(([x, y], i) =>
          h("circle", {
            key: "d" + i,
            className: "nd-gate-fly nd-gate-mark-dot",
            style: { ...out(x, y, 190), ...grow(x, y) },
            cx: m(x),
            cy: m(y),
            r: 3.4
          })
        )
      )
    );
  }
  function NodalGateDoor({ side }) {
    const h = P.createElement;
    return h(
      "div",
      { className: "nd-gate-door is-" + side },
      h(
        "svg",
        {
          className: "nd-gate-relief",
          viewBox: "0 0 600 400",
          preserveAspectRatio: "xMaxYMid slice",
          "aria-hidden": "true"
        },
        h("rect", { x: 12, y: 12, width: 600, height: 376, rx: 6 }),
        h("path", { d: "M600 34 H500 V56 H430 V78 H372 V322 H430 V344 H500 V366 H600" }),
        h("path", {
          className: "is-faint",
          d: "M600 58 H512 V80 H446 V102 H396 V298 H446 V320 H512 V342 H600"
        }),
        h("circle", { cx: 600, cy: 200, r: 118, className: "is-dash" }),
        h("circle", { cx: 600, cy: 200, r: 150, className: "is-faint" }),
        h("path", {
          className: "nd-gate-trace",
          d: "M372 120 H286 V86 H150 M372 280 H300 V318 H170 M372 200 H230 V160 H96 M396 150 H330 V236 H250"
        }),
        ...[
          [150, 86],
          [170, 318],
          [96, 160],
          [250, 236]
        ].map(([cx, cy], i) =>
          h("circle", { key: "n" + i, className: "nd-gate-node", cx, cy, r: 4 })
        ),
        h("path", {
          className: "is-faint",
          d: "M40 40 H80 V360 H40 Z M52 60 H68 M52 90 H68 M52 120 H68 M52 280 H68 M52 310 H68 M52 340 H68"
        }),
        ...__nodalGateRunes.map((d, i) =>
          h("path", {
            key: "r" + i,
            className: "nd-gate-glyph",
            d,
            transform: `translate(60 ${142 + i * 12}) scale(.85)`
          })
        )
      )
    );
  }
  function NodalGate({ on, onOpen }) {
    const h = P.createElement,
      [phase, setPhase] = P.useState(on ? "open" : "closed"),
      timer = P.useRef(0),
      phaseRef = P.useRef(phase),
      onRef = P.useRef(on);
    phaseRef.current = phase;
    onRef.current = on;
    const go = (/** @type {string} */ next, /** @type {number} */ ms, after) => {
      clearTimeout(timer.current);
      setPhase(next);
      if (after) timer.current = setTimeout(after, ms);
    };
    const open = () => go("opening", NODAL_GATE_OPEN_MS, () => setPhase("open"));
    P.useEffect(() => () => clearTimeout(timer.current), []);
    P.useEffect(() => {
      __nodalGateCtl.close = (finish) => {
        const p = phaseRef.current;
        if (p === "sealing") return true; // already closing: the click is swallowed
        if (p === "glitch") return true;
        const quick = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (p === "turning" || p === "opening") {
          // NODAL-GATE-03: shut again before it is fully open: the gate goes mad, then closes
          myzelGGateGlitch(quick ? 0.4 : NODAL_GATE_GLITCH_MS / 1000);
          go("glitch", quick ? 450 : NODAL_GATE_GLITCH_MS, () => {
            setPhase("closed");
            finish();
          });
          return true;
        }
        if (p !== "open") return false; // closed: the plain switch applies
        myzelGGateClose(quick ? 0.4 : 3.8);
        go("sealing", quick ? 450 : NODAL_GATE_SEAL_MS, () => {
          setPhase("closed");
          finish();
        });
        return true;
      };
      return () => {
        __nodalGateCtl.close = null;
      };
    }, []);
    P.useEffect(() => {
      const p = phaseRef.current;
      if (on && p === "closed") {
        myzelGGateSweep(NODAL_GATE_HOLE_MS / 1000, NODAL_GATE_SWEEP_S);
        go("turning", NODAL_GATE_TURN_MS, () => (onRef.current ? open() : setPhase("closed")));
      } else if (!on && p !== "closed" && p !== "turning" && p !== "sealing" && p !== "glitch")
        go("closing", 1000, () => setPhase("closed"));
    }, [on]);
    // Click: the mark turns; while it unfolds along its rays the centre already opens (sound starts muffled), then the halves part.
    const turn = () => {
      if (phaseRef.current !== "closed") return;
      go("turning", NODAL_GATE_HOLE_MS, () => {
        if (!onRef.current) {
          myzelGGateSweep(0, NODAL_GATE_SWEEP_S);
          onOpen?.();
        }
        timer.current = setTimeout(open, NODAL_GATE_TURN_MS - NODAL_GATE_HOLE_MS);
      });
    };
    if (phase === "open") return null;
    return h(
      "div",
      { className: "nd-gate", "data-nodal-gate": phase },
      h("div", { className: "nd-gate-light", "aria-hidden": "true" }),
      h(NodalGateDoor, { side: "left" }),
      h(NodalGateDoor, { side: "right" }),
      h("div", { className: "nd-gate-seal-slot" }, h(NodalGateSeal, null)),
      h("button", {
        type: "button",
        className: "nd-gate-seal-btn",
        "data-nodal-gate-seal": true,
        disabled: phase !== "closed",
        "aria-label": "Gate closed · turn the XenSonar seal to open the Art Installation",
        onClick: turn
      })
    );
  }
  /* VIEWSCREEN-CONSOLE-01: purely decorative console under the Art Installation field (static markup, styled in
   styles/post-oct/viewscreen-console-01.css; no state, no canvas access). */
  function NodalViewscreenConsole() {
    const win = (/** @type {string} */ cls) => u.jsx("i", { className: "nd-tng-win " + cls });
    return u.jsxs("div", {
      className: "nd-tng-console",
      "aria-hidden": "true",
      "data-nodal-console": true,
      children: [
        u.jsxs("div", {
          className: "nd-tng-g",
          children: [win("seg"), win("tab"), win("tab gold")]
        }),
        u.jsxs("div", {
          className: "nd-tng-slot",
          children: [u.jsx("i", { className: "l" }), u.jsx("i", { className: "r" })]
        }),
        u.jsxs("div", {
          className: "nd-tng-g",
          children: [win("tab gold"), win("tab"), win("seg rev")]
        })
      ]
    });
  }
  function koeLegacy({
    mode: e,
    onModeChange: t,
    myzelEnabled: n,
    onToggleMyzel: r,
    onResetLayout: a,
    getMyzelEffectNodes: __myzelGetNodes,
    onSetMyzelEffect: __myzelChangeEffect,
    systemState: o,
    rootHz: i,
    statusLine: s,
    canvasRef: l,
    onCanvasMouseDown: c,
    onCanvasMouseMove: d,
    onCanvasMouseUp: p,
    onCanvasMouseLeave: f,
    onCanvasContextMenu: b,
    tParams: g,
    onTParamChange: y,
    postFxGroup: x,
    onPostFxGroupChange: A,
    postFxEnabled: M,
    onTogglePostFxEnabled: v,
    followForgeHandoff: w,
    onFollowForgeHandoffChange: R,
    postFxDepth: k,
    onPostFxDepthChange: I,
    postFxParallel: E,
    onPostFxParallelChange: F,
    activeGroupSummary: L,
    activeGroupReceivesFrom: B,
    activeGroupKeepsStableBy: O,
    handoffSummary: T,
    handoffBalanceCarrier: _,
    myzelPattern: G,
    onMyzelPatternChange: j,
    myzelBallMode: N,
    onMyzelBallModeChange: W,
    myzelNodeMode: V,
    onMyzelNodeModeChange: U,
    myzelStep16ths: H,
    onMyzelStep16thsChange: q,
    myzelDriveEnabled: K,
    onToggleMyzelDriveEnabled: Y,
    room3BodyEnabled: J,
    onToggleRoom3BodyEnabled: Z,
    onResetEnhancerMix: te,
    myzelInterpreterMix: X,
    onMyzelInterpreterMixChange: Q,
    myzelCentralColorMixer: ne,
    onMyzelCentralColorMixerChange: ee,
    nodalDeviceMatrix: ie,
    onNodalDeviceEnabledChange: de,
    onNodalDeviceAmountChange: oe,
    onNodalDeviceTargetChange: ue,
    room3BodyControls: fe,
    onRoom3BodyControlsChange: he,
    installationMix: re,
    onInstallationMixChange: le,
    room3MaterialLabel: Ae,
    installationFieldConfig: ce,
    particleSoundsMuted: ge,
    onToggleInstallNomadAttractor: Ce,
    onToggleInstallResidents: Re,
    onSetInstallResidentVolume: se,
    onSetInstallResidentSystem: xe,
    onSetInstallResidentMode: Be,
    onToggleInstallResidentWaveExcitation: Ie,
    onToggleInstallResidentBallCoupling: Qe,
    onSetParticleSoundMode: Ne,
    onSetInstallationResidentSound: Ue,
    onSetInstallationResidentElasticPitch: Ye,
    customResidentSoundPreset: Ve,
    customResidentElasticPitch: tt,
    onSetCustomResidentSound: dt,
    onSetCustomResidentElasticPitch: gt,
    onPreviewPendingCustomResident: Ge,
    selectedResidentLabel: Te,
    selectedResidentFrequencyHz: rt,
    residentRootHz: lt,
    residentAddFrequencyHz: ut,
    onResidentAddFrequencySliderChange: at,
    onAddResident: qe,
    residentConstellationName: mt,
    onResidentConstellationNameChange: It,
    savedResidentConstellations: Ct,
    onSaveResidentConstellation: St,
    onLoadResidentConstellation: At,
    onDeleteResidentConstellation: Et,
    onOpenClassicField: Se,
    onOpenRefactorField: be
  }) {
    const [__myzelLayoutRevision, __setMyzelLayoutRevision] = P.useState(0);
    const ve = Coe[e] ?? Coe.installation,
      {
        residentSoundMenuGroups: Je,
        residentWorkbenchSendConfirmed: Oe,
        markResidentWorkbenchSent: Xe
      } = Roe();
    return u.jsx("div", {
      className: "nd-legacy-root max-w-6xl mx-auto space-y-6",
      children: u.jsxs("div", {
        className: "nd-legacy-card border border-neutral-800 bg-black p-6",
        children: [
          u.jsxs("div", {
            className: "nd-legacy-meta flex flex-col gap-4 border-b border-neutral-800 pb-4",
            children: [
              u.jsxs("div", {
                className: "nd-legacy-old-title space-y-2",
                children: [
                  u.jsx("div", {
                    className: "text-[10px] uppercase tracking-[0.28em] text-fuchsia-300",
                    children: ve.eyebrow
                  }),
                  u.jsx("h2", { className: "text-2xl text-white", children: "III. Nodal Center" }),
                  u.jsx("p", {
                    className: "max-w-4xl text-sm leading-relaxed text-neutral-400",
                    children: ve.description
                  })
                ]
              }),
              u.jsxs("div", {
                className:
                  "nd-legacy-info rounded border border-cyan-900/40 bg-cyan-950/10 px-3 py-3 text-xs text-cyan-100",
                children: [
                  u.jsx("div", {
                    className: "uppercase tracking-[0.2em] text-cyan-300",
                    children: soe
                  }),
                  u.jsxs("div", {
                    className: "mt-1 text-lg text-white",
                    children: [i.toFixed(1), " Hz"]
                  }),
                  u.jsx("div", {
                    className: "mt-1 leading-relaxed text-cyan-100/70",
                    children:
                      "No Room I automation, no beat coupling — only the calm reference root as support."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "nd-legacy-tools flex flex-wrap items-center justify-end gap-2",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: r,
                    className: `rounded border px-4 py-3 text-sm font-semibold tracking-[0.08em] transition-colors ${n ? "border-amber-500 bg-amber-950/30 text-amber-100" : "border-neutral-700 text-neutral-300 hover:bg-neutral-900"}`,
                    children: n ? "Gate open" : "Gate closed"
                  }),
                  u.jsx("button", {
                    type: "button",
                    onClick: () => {
                      a();
                      __setMyzelLayoutRevision((v) => v + 1);
                    },
                    className:
                      "rounded border border-neutral-700 px-4 py-3 text-sm font-semibold tracking-[0.08em] text-neutral-300 hover:bg-neutral-900",
                    children: "Rebuild Layout"
                  })
                ]
              }),
              u.jsxs("div", {
                className:
                  "flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400",
                children: [
                  u.jsx("div", { className: "text-sm tracking-wide text-amber-300", children: o }),
                  u.jsx("div", {
                    className: "max-w-4xl text-right leading-relaxed text-neutral-500",
                    children: s
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "mt-5 space-y-4",
            children: [
              e === "installation" && u.jsx(__NodalBallControls, { mix: re, onMix: le }),
              u.jsx("div", {
                className:
                  "nd-legacy-stage relative border border-neutral-800 bg-neutral-950 overflow-hidden",
                style: { height: tc },
                children: [
                  n &&
                    u.jsx(
                      "canvas",
                      {
                        ref: l,
                        width: mu,
                        height: tc,
                        className: "w-full h-full cursor-grab active:cursor-grabbing",
                        onMouseDown: c,
                        onMouseMove: d,
                        onMouseUp: p,
                        onMouseLeave: f,
                        onContextMenu: b
                      },
                      "stage"
                    ),
                  u.jsx(NodalGate, { on: n, onOpen: r }, "gate")
                ]
              }),
              e === "installation" && u.jsx(NodalViewscreenConsole, {}),
              e === "installation" &&
                u.jsx(MyzelCosmosReadout, { revision: __myzelLayoutRevision }),
              e === "installation" &&
                u.jsx(MyzelG2EffectEditor, {
                  getNodes: __myzelGetNodes,
                  onChangeEffect: __myzelChangeEffect,
                  revision: __myzelLayoutRevision
                }),
              u.jsxs("div", {
                className:
                  e === "installation" ? "grid gap-4 md:grid-cols-4" : "grid gap-4 md:grid-cols-3",
                children: [
                  u.jsxs("label", {
                    className: "block text-xs text-neutral-400",
                    children: [
                      u.jsxs("span", {
                        className: "mb-1 block text-neutral-500",
                        children: ["Sound tension ", (g.tension * 100).toFixed(0), "%"]
                      }),
                      u.jsx("input", {
                        type: "range",
                        min: "0",
                        max: "1",
                        step: "0.01",
                        value: g.tension,
                        onChange: (it) => y("tension", parseFloat(it.target.value)),
                        className: "w-full cursor-pointer"
                      })
                    ]
                  }),
                  e === "enhancer"
                    ? u.jsxs(u.Fragment, {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400",
                            children: [
                              u.jsxs("span", {
                                className: "mb-1 block text-neutral-500",
                                children: ["Layer-Slimness ", (g.slimLayers * 100).toFixed(0), "%"]
                              }),
                              u.jsx("input", {
                                type: "range",
                                min: "0",
                                max: "1",
                                step: "0.01",
                                value: g.slimLayers,
                                onChange: (it) => y("slimLayers", parseFloat(it.target.value)),
                                className: "w-full cursor-pointer"
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400",
                            children: [
                              u.jsxs("span", {
                                className: "mb-1 block text-neutral-500",
                                children: ["Raw Reality ", (g.rawReality * 100).toFixed(0), "%"]
                              }),
                              u.jsx("input", {
                                type: "range",
                                min: "0",
                                max: "1",
                                step: "0.01",
                                value: g.rawReality,
                                onChange: (it) => y("rawReality", parseFloat(it.target.value)),
                                className: "w-full cursor-pointer"
                              })
                            ]
                          })
                        ]
                      })
                    : u.jsxs(u.Fragment, {
                        children: [
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400",
                            children: [
                              u.jsxs("span", {
                                className: "mb-1 block text-neutral-500",
                                children: ["Root Reference", (re.rootLevel * 100).toFixed(0), "%"]
                              }),
                              u.jsx("input", {
                                type: "range",
                                min: "0",
                                max: "1",
                                step: "0.01",
                                value: re.rootLevel,
                                onChange: (it) => le("rootLevel", parseFloat(it.target.value)),
                                className: "w-full cursor-pointer"
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400",
                            children: [
                              u.jsxs("span", {
                                className: "mb-1 block text-neutral-500",
                                children: ["Node Presence", (re.nodeLevel * 100).toFixed(0), "%"]
                              }),
                              u.jsx("input", {
                                type: "range",
                                min: "0",
                                max: "1",
                                step: "0.01",
                                value: re.nodeLevel,
                                onChange: (it) => le("nodeLevel", parseFloat(it.target.value)),
                                className: "w-full cursor-pointer"
                              })
                            ]
                          }),
                          u.jsxs("label", {
                            className: "block text-xs text-neutral-400",
                            title:
                              "How strongly the nodes of this constellation answer the ball and each other: impulses travel along the constellation lines. Each Rebuild Layout makes a different web.",
                            "data-myzel-web-level": true,
                            children: [
                              u.jsxs("span", {
                                className: "mb-1 block text-neutral-500",
                                children: [
                                  "Constellation Web ",
                                  ((re.webLevel ?? 0.7) * 100).toFixed(0),
                                  "%"
                                ]
                              }),
                              u.jsx("input", {
                                type: "range",
                                min: "0",
                                max: "1",
                                step: "0.01",
                                value: re.webLevel ?? 0.7,
                                "aria-label": "Constellation Web",
                                onChange: (it) => le("webLevel", parseFloat(it.target.value)),
                                className: "w-full cursor-pointer"
                              })
                            ]
                          })
                        ]
                      })
                ]
              })
            ]
          }),
          e === "installation"
            ? u.jsx(Aoe, {
                installationFieldConfig: ce,
                particleSoundsMuted: ge,
                onToggleInstallNomadAttractor: Ce,
                onToggleInstallResidents: Re,
                onSetInstallResidentVolume: se,
                onSetInstallResidentSystem: xe,
                onSetInstallResidentMode: Be,
                onToggleInstallResidentWaveExcitation: Ie,
                onToggleInstallResidentBallCoupling: Qe,
                onSetParticleSoundMode: Ne,
                onSetInstallationResidentSound: Ue,
                onSetInstallationResidentElasticPitch: Ye,
                customResidentSoundPreset: Ve,
                customResidentElasticPitch: tt,
                onSetCustomResidentSound: dt,
                onSetCustomResidentElasticPitch: gt,
                onPreviewPendingCustomResident: Ge,
                selectedResidentLabel: Te,
                selectedResidentFrequencyHz: rt,
                residentRootHz: lt,
                residentAddFrequencyHz: ut,
                onResidentAddFrequencySliderChange: at,
                onAddResident: qe,
                residentConstellationName: mt,
                onResidentConstellationNameChange: It,
                savedResidentConstellations: Ct,
                onSaveResidentConstellation: St,
                onLoadResidentConstellation: At,
                onDeleteResidentConstellation: Et,
                onOpenClassicField: Se,
                onOpenRefactorField: be,
                installationMix: re,
                onInstallationMixChange: le,
                tParams: g,
                onTParamChange: y,
                myzelCentralColorMixer: ne,
                onMyzelCentralColorMixerChange: ee,
                nodalDeviceMatrix: ie,
                onNodalDeviceEnabledChange: de,
                onNodalDeviceAmountChange: oe,
                onNodalDeviceTargetChange: ue,
                residentSoundMenuGroups: Je,
                residentWorkbenchSendConfirmed: Oe,
                onMarkResidentWorkbenchSent: Xe
              })
            : null,
          u.jsx("div", {
            className:
              "mt-6 rounded border border-neutral-800 bg-neutral-950/50 px-4 py-3 text-sm leading-relaxed text-neutral-400",
            children:
              e === "enhancer"
                ? "Set up effect routing, processing, and the output mix."
                : "Place resident nodes and configure ball interactions. Use Nodal Sound Design to create instruments."
          })
        ]
      })
    });
  }
  return Object.freeze({ koe: koe });
})();
