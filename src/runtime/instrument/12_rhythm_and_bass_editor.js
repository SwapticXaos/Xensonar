/**
 * Live Room — Rhythm Pattern Editor & Sequencer UI
 *
 * Part of js-010-main-bundle. Owns interactive drum rhythm editors, bar/segment
 * step matrices, and live groove switching UI. Bass editor panels continue in
 * 12b_bass_editor_and_panels.js.
 */

const Xl = { every: 1, cycleDiv: 1, counterDiv: 1, clockMode: "fragment-compress", pattern: [1] },
  rle = 1e-6;
function Lo(e, t = 1) {
  return U0(e, t);
}
function hT(e) {
  return e === "mute-pattern" ? "mute-pattern" : Xl.clockMode;
}
function gI(e) {
  return e === "mute-pattern" ? "nur Mute-Pattern" : "verschachtelt stauchend";
}
function IG(e) {
  const t = fu(e);
  if (X0(t)) return "1 = 1: loop bar count, beat, and Root Follow bars are aligned";
  const n = t.pattern.reduce((a, o) => a + (o === 0 ? 0 : 1), 0),
    r = t.cycleDiv === t.counterDiv ? "kongruent" : "phasenwandernd";
  return `Beat divided by ${t.cycleDiv} · Root Follow ratio ${t.counterDiv} · ${n}/${t.counterDiv} segments active · ${r}`;
}
function ale(e, t) {
  return typeof e?.counterDiv == "number" && Number.isFinite(e.counterDiv)
    ? Lo(e.counterDiv, t)
    : Array.isArray(e?.pattern) && e.pattern.length > 0
      ? Lo(e.pattern.length, t)
      : typeof e?.every == "number" && Number.isFinite(e.every) && e.every > 1
        ? Lo(e.every, 1)
        : Xl.counterDiv;
}
function Wy(e, t, n = 1) {
  const r = t !== null && typeof t == "object" && "counterDiv" in t,
    a = r ? t.counterDiv : t,
    o = r ? (t.everyFallback ?? Xl.every) : n,
    i = Lo(a, Xl.counterDiv);
  return Array.isArray(e) ? kw(e, i) : hie(o, i);
}
function fu(e) {
  const t = Lo(e?.cycleDiv, Xl.cycleDiv),
    n = ale(e, t),
    r = Lo(e?.every ?? n, Xl.every);
  return {
    every: r,
    cycleDiv: t,
    counterDiv: n,
    clockMode: hT(e?.clockMode),
    pattern: Wy(e?.pattern, { counterDiv: n, everyFallback: r })
  };
}
function X0(e) {
  const t = fu(e);
  return t.cycleDiv <= 1 && t.counterDiv <= 1 && t.pattern.length === 1 && t.pattern[0] !== 0;
}
function EG(e) {
  const t = fu(e);
  return X0(t) ? !1 : t.pattern.length > 0 && t.pattern.every((n) => n === 0);
}
function ole(e) {
  const t = Math.max(0.001, Number(e.cycleDurationSec) || 0.001),
    n = Lo(e.policy.cycleDiv, 1);
  return Math.max(0.001, t / n);
}
function FG(e) {
  const t = fu(e.policy);
  return fie(t.pattern, t.counterDiv, e.globalSlot);
}
function ile(e) {
  const t = fu(e.policy),
    n = X0(t),
    r = ole({ cycleDurationSec: e.cycleDurationSec, policy: t }),
    a = Number.isFinite(e.transportAnchorSec) ? e.transportAnchorSec : 0,
    o = Number.isFinite(e.candidateStartSec) ? e.candidateStartSec : a,
    i = Math.max(0, Math.floor((o - a + rle) / r)),
    s = i + 1,
    l = a + i * r,
    c = l + r,
    d = (s - 1) % Math.max(1, t.cycleDiv),
    p = Math.max(1, t.counterDiv),
    f = (s - 1) % p,
    b = f,
    g = Math.max(0.001, r * p),
    y = a + Math.floor(i / p) * g,
    x = y + g;
  return {
    bypass: n,
    globalSlot: s,
    patternIndex: b,
    counterIndex: f,
    cycleSlotIndex: d,
    slotDurationSec: r,
    slotStartSec: l,
    slotEndSec: c,
    rootFollowWindowDurationSec: g,
    rootFollowWindowStartSec: y,
    rootFollowWindowEndSec: x,
    audible: n || FG({ globalSlot: s, policy: t })
  };
}
function sle(e) {
  const t = fu({
      every: e.every ?? e.counterDiv ?? 1,
      cycleDiv: e.cycleDiv,
      counterDiv: e.counterDiv ?? e.every,
      pattern: e.pattern ?? void 0
    }),
    n = Math.max(1, Math.min(16, Math.round(e.cycles ?? 3)));
  return Array.from({ length: n }, (r, a) => {
    const o = a * t.cycleDiv;
    return Array.from({ length: t.cycleDiv }, (i, s) =>
      FG({ globalSlot: o + s + 1, policy: t }) ? "X" : "."
    ).join("");
  });
}
function lle(e) {
  const t = fu(e.policy);
  return e.decision.bypass || !e.decision.audible
    ? null
    : {
        ...e.decision,
        policy: t,
        clockMode: t.clockMode,
        cycleDurationSec: Math.max(0.001, Number(e.cycleDurationSec) || e.decision.slotDurationSec)
      };
}
const cle = 16,
  ule = 32,
  TG = 4,
  LG = 16,
  bI = 4;
function dle(e) {
  const t = typeof e == "number" ? e : typeof e == "string" ? Number.parseFloat(e) : bI;
  return Number.isFinite(t) ? Math.max(TG, Math.min(LG, Math.round(t))) : bI;
}
function mle({
  cycleDiv: e,
  counterDiv: t,
  pattern: n,
  clockMode: r,
  onCycleDivChange: a,
  onCounterDivChange: o,
  onPatternChange: i,
  onClockModeChange: s
}) {
  const l = Lo(e),
    c = Lo(t),
    d = Wy(n, { counterDiv: c, everyFallback: c }),
    p = gie(d, c),
    f = { every: c, cycleDiv: l, counterDiv: c, clockMode: r, pattern: d },
    b = X0(f),
    g = EG(f),
    [y, x] = P.useState(!b),
    [A, M] = P.useState(bI);
  P.useEffect(() => {
    b || x(!0);
  }, [b]);
  const v = sle({ cycleDiv: l, counterDiv: c, pattern: d, cycles: A }),
    w = l > 1 && c > 1 && l !== c,
    R = gI(r),
    k = b ? "Durchgehend — Sync" : g ? `${l}:${c} · muted` : `${l}:${c} · ${p}/${c} active`,
    I = `${IG({ cycleDiv: l, counterDiv: c, pattern: d, clockMode: r })} · Mute pattern: the figure runs across the full Root Follow cycle while the segment pattern silences parts. Compressed: the figure is condensed into each active segment.`,
    E = (N) => {
      const W = Lo(N);
      a(W);
    },
    F = (N) => {
      const W = Lo(N);
      (o(W), i(x4(d, W)));
    },
    G = [
      ["All", () => i(Array.from({ length: c }, () => 1))],
      ["Mute", () => i(Array.from({ length: c }, () => 0))],
      ["1 Impulse", () => i(Array.from({ length: c }, (N, W) => (W === c - 1 ? 1 : 0)))],
      ["Alternating", () => i(Array.from({ length: c }, (N, W) => (W % 2 === 0 ? 1 : 0)))],
      [
        "Sync",
        () => {
          (o(l), i(x4(d, l)));
        }
      ]
    ],
    j = [
      ["fragment-compress", "Compressed", "Figure compressed into every slot"],
      ["mute-pattern", "Mute-Pattern", "Full figure, slots mask it"]
    ];
  return u.jsxs("div", {
    "data-xensonar-root-follow-impulsraster-near-takt-interpretation": "true",
    "data-xensonar-root-follow-impulsraster-segment-pattern": "true",
    "data-xensonar-root-follow-impulsraster-beat-ratio": "true",
    "data-xensonar-root-follow-impulsraster-compact-front-end": "true",
    "data-xensonar-root-follow-impulsraster-overview-contained": y ? "true" : "collapsed",
    title: I,
    className: `relative min-w-0 max-w-full rounded border p-2 text-[11px] text-violet-100/75 ${y ? "z-30 overflow-visible border-violet-600/70 bg-neutral-950/95 shadow-xl shadow-black/45" : "z-10 overflow-hidden border-violet-800/55 bg-violet-950/20"}`,
    children: [
      u.jsxs("div", {
        className: "flex items-start justify-between gap-2",
        children: [
          u.jsxs("div", {
            className: "min-w-0",
            children: [
              u.jsx("div", {
                className:
                  "text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200/70",
                children: "Pulse Grid"
              }),
              u.jsx("div", { className: "mt-0.5 text-[10px] text-violet-100/45", children: k })
            ]
          }),
          u.jsx("button", {
            type: "button",
            onClick: () => x((N) => !N),
            className:
              "shrink-0 rounded border border-violet-800/50 px-2 py-0.5 text-[10px] text-violet-300/70 transition hover:bg-violet-950/40",
            "aria-expanded": y,
            "data-xensonar-root-follow-impulsraster-expand-toggle": "true",
            children: y ? "Collapse" : "Edit"
          })
        ]
      }),
      y
        ? u.jsxs("div", {
            className: "mt-2 min-w-0 space-y-2",
            "data-xensonar-root-follow-impulsraster-expanded-overview": "true",
            children: [
              u.jsxs("div", {
                className:
                  "grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_minmax(2.5rem,auto)] items-end gap-2",
                "data-xensonar-root-follow-impulsraster-ratio-row": "true",
                title: I,
                children: [
                  u.jsxs("label", {
                    className:
                      "grid flex-1 gap-1 text-[10px] uppercase tracking-[0.12em] text-violet-100/55",
                    children: [
                      u.jsx("span", { children: "Beat every" }),
                      u.jsx("input", {
                        type: "number",
                        min: 1,
                        max: 64,
                        step: 1,
                        value: l,
                        onChange: (N) => E(N.target.value),
                        className:
                          "w-full rounded border border-violet-800/65 bg-black/35 px-2 py-1 text-center text-violet-50 outline-none focus:border-violet-400",
                        "aria-label": "Root Follow Impulse Grid Base-Bar Beat Every"
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "pb-1.5 text-sm text-violet-300/50 select-none",
                    children: ":"
                  }),
                  u.jsxs("label", {
                    className:
                      "grid flex-1 gap-1 text-[10px] uppercase tracking-[0.12em] text-violet-100/55",
                    children: [
                      u.jsx("span", { children: "Root-Follow" }),
                      u.jsx("input", {
                        type: "number",
                        min: 1,
                        max: 64,
                        step: 1,
                        value: c,
                        onChange: (N) => F(N.target.value),
                        className:
                          "w-full rounded border border-violet-800/65 bg-black/35 px-2 py-1 text-center text-violet-50 outline-none focus:border-violet-400",
                        "aria-label": "Root Follow Impulse Grid Root-Follow-to-Bar Ratio"
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className:
                      "min-w-[2.5rem] pb-1 text-right font-mono text-[11px] text-violet-200/60",
                    children: [l, "/", c]
                  })
                ]
              }),
              u.jsx("div", {
                className: "flex flex-wrap gap-1",
                "data-xensonar-root-follow-impulsraster-presets": "compact-flex",
                children: G.map(([N, W]) =>
                  u.jsx(
                    "button",
                    {
                      type: "button",
                      onClick: W,
                      className:
                        "rounded border border-violet-900/60 bg-black/25 px-2.5 py-0.5 text-[10px] text-violet-200/65 transition hover:bg-violet-950/40",
                      children: N
                    },
                    N
                  )
                )
              }),
              u.jsx(iT, {
                label: "Root Follow bar pattern",
                steps: d,
                tone: "violet",
                maxColumns: cle,
                onChange: (N) => i(Wy(N, { counterDiv: c, everyFallback: c }))
              }),
              u.jsxs("div", {
                className: "grid gap-1 rounded border border-violet-900/45 bg-black/15 p-2",
                "data-xensonar-root-follow-lesart-no-overlap": "true",
                children: [
                  u.jsx("span", {
                    className: "text-[10px] uppercase tracking-[0.14em] text-violet-100/55",
                    title: `${R}${w ? "· phase-drifts against beat" : " · kongruent"}`,
                    children: "Interpretation"
                  }),
                  u.jsx("div", {
                    className: "flex gap-1.5",
                    "data-xensonar-root-follow-impulsraster-clock-mode-toggle-group": "true",
                    children: j.map(([N, W, V]) =>
                      u.jsx(
                        "button",
                        {
                          type: "button",
                          title: V,
                          onClick: () => s(N),
                          "data-xensonar-root-follow-impulsraster-clock-mode-select": "true",
                          "data-xensonar-root-follow-impulsraster-clock-mode-toggle": "true",
                          className: `flex-1 rounded border py-1 text-xs transition ${r === N ? "border-violet-400 bg-violet-700/45 text-violet-50" : "border-violet-900/60 bg-black/20 text-violet-300/50 hover:bg-violet-900/30"}`,
                          children: W
                        },
                        N
                      )
                    )
                  }),
                  " "
                ]
              }),
              u.jsxs("div", {
                className:
                  "min-w-0 max-w-full space-y-1 overflow-hidden rounded border border-violet-900/55 bg-black/25 px-2 py-1",
                "data-xensonar-root-follow-impulsraster-pip-preview": "contained-grid",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center justify-between gap-2",
                    children: [
                      u.jsx("div", {
                        className: "text-[10px] text-violet-100/45",
                        title:
                          "Polyrhythmic preview: at least four beat bars so phase drift remains visible. More bars show longer patterns without changing the segment logic itself.",
                        children: "Preview · Beat Bars"
                      }),
                      u.jsxs("label", {
                        className:
                          "inline-flex shrink-0 items-center gap-1 text-[10px] text-violet-100/45",
                        title: "Number of beat bars in the visible preview. Minimum 4, maximum 16.",
                        children: [
                          u.jsx("span", { children: "Bars" }),
                          u.jsx("input", {
                            type: "number",
                            min: TG,
                            max: LG,
                            step: 1,
                            value: A,
                            onChange: (N) => M(dle(N.target.value)),
                            className:
                              "w-12 rounded border border-violet-900/60 bg-black/35 px-1 py-0.5 text-center text-[10px] text-violet-100 outline-none focus:border-violet-400",
                            "aria-label": "Root Follow Pulse Grid Preview Bar Count",
                            "data-xensonar-root-follow-impulsraster-preview-bars-input": "true"
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "grid min-w-0 gap-2",
                    children: v.map((N, W) => {
                      const V = Math.min(ule, Math.max(1, N.length));
                      return u.jsx(
                        "div",
                        {
                          className: "grid max-w-full gap-0.5",
                          style: { gridTemplateColumns: `repeat(${V}, minmax(0, 0.75rem))` },
                          "data-xensonar-root-follow-impulsraster-preview-group": "wrapped",
                          children: N.split("").map((U, H) =>
                            u.jsx(
                              "div",
                              {
                                className: `h-3 w-3 rounded-sm ${U === "X" ? "border border-violet-300/65 bg-violet-500/85" : "border border-violet-800/30 bg-violet-950/60"}`,
                                title: `Bar ${W + 1}, Slot ${H + 1}: ${U === "X" ? "audible" : "muted"}`
                              },
                              `${W}-${H}-${U}`
                            )
                          )
                        },
                        `${N}-${W}`
                      );
                    })
                  })
                ]
              })
            ]
          })
        : null
    ]
  });
}
function BG(e) {
  return e === "normal" ? "Normal" : e === "double" ? "Double Time" : "Half Time";
}
function ple(e) {
  const t = BG(e.materialLoopTimeMode);
  return u.jsxs("div", {
    className: "rounded border border-cyan-900/50 bg-cyan-950/10 p-3 space-y-3",
    children: [
      u.jsx("div", {
        className: "text-[10px] uppercase tracking-[0.25em] text-cyan-200/75",
        children: "Material Track Controls"
      }),
      u.jsxs("label", {
        className: "flex items-center gap-2 cursor-pointer text-sm text-neutral-300 font-semibold",
        children: [
          u.jsx("input", {
            type: "checkbox",
            checked: e.materialLoopActive,
            onChange: (n) => e.onMaterialLoopActiveChange(n.target.checked)
          }),
          "Material Track Active"
        ]
      }),
      u.jsx("button", {
        type: "button",
        disabled: !e.selectedLoopMaterial?.blob,
        onClick: () =>
          void __XenMaterialStandalonePreview
            .toggleById(e.selectedLoopMaterial.id)
            .catch(console.error),
        title:
          "Preview selected Material Track even while instrument Power is off; click again to stop",
        className:
          "rounded border border-cyan-700/60 bg-cyan-950/25 px-2.5 py-1 text-xs text-cyan-100 hover:bg-cyan-900/30 disabled:opacity-35",
        children: "▶ Preview Material Track"
      }),
      u.jsxs("label", {
        className: "flex items-center gap-2 cursor-pointer text-xs text-neutral-400",
        children: [
          u.jsx("input", {
            type: "checkbox",
            checked: e.materialLoopSyncToBeat,
            onChange: (n) => e.onMaterialLoopSyncToBeatChange(n.target.checked)
          }),
          "sync to beat at bar start"
        ]
      }),
      u.jsx(kG, {
        label: "Bar Interpretation",
        value: e.materialLoopTimeMode,
        onChange: e.onMaterialLoopTimeModeChange
      }),
      u.jsx(PG, {
        resonanceHotkeyMode: e.resonanceHotkeyMode,
        onResonanceHotkeyModeChange: e.onResonanceHotkeyModeChange
      }),
      u.jsxs("div", {
        className:
          "rounded border border-neutral-800 bg-neutral-950/70 p-2 text-[11px] leading-relaxed text-neutral-500",
        children: [
          u.jsxs("div", {
            children: [
              "Interpretation: ",
              u.jsx("span", { className: "text-cyan-300", children: t }),
              " · effective ",
              e.formatMaterialLoopBars(
                e.getEffectiveMaterialLoopBars(e.selectedLoopMaterial, e.materialLoopTimeMode)
              ),
              " bars at ",
              Math.round(e.quantizeBpm || e.referenceBpm),
              " BPM"
            ]
          }),
          u.jsxs("div", {
            className: "mt-1",
            children: [
              "Mycelium Group:",
              u.jsx("span", {
                className: "text-cyan-300",
                children: e.effectiveLoopMyzelGroupLabel
              })
            ]
          }),
          e.materialLoopUiStatus
            ? u.jsx("div", { className: "mt-1 text-cyan-200/80", children: e.materialLoopUiStatus })
            : null
        ]
      })
    ]
  });
}
function hle(e) {
  const t = pT(e.rootFollowGranularSettings);
  return u.jsxs("div", {
    className: "space-y-3",
    children: [
      u.jsxs("button", {
        type: "button",
        onClick: e.onOpenGranularManager,
        className:
          "flex w-full items-center justify-between gap-2 rounded border border-violet-700/70 bg-violet-950/25 px-3 py-2 text-left text-sm text-violet-50 hover:bg-violet-950/35",
        children: [
          u.jsxs("span", {
            className: "inline-flex items-center gap-2",
            children: [
              u.jsx("span", { "aria-hidden": "true", children: "🪭" }),
              u.jsx("span", { children: "Granular Manager" })
            ]
          }),
          u.jsxs("span", {
            className: "text-[11px] text-violet-100/65",
            children: [
              Jx(e.rootFollowGranularSettings),
              " · ",
              Zx(e.rootFollowGranularSettings.powerMode),
              " · Density ",
              t
            ]
          })
        ]
      }),
      u.jsx(PG, {
        resonanceHotkeyMode: e.resonanceHotkeyMode,
        onResonanceHotkeyModeChange: e.onResonanceHotkeyModeChange
      })
    ]
  });
}
function fle(e) {
  const t = BG(e.rootFollowLoopTimeMode),
    n = pT(e.rootFollowGranularSettings),
    r = `${Jx(e.rootFollowGranularSettings)} · ${Zx(e.rootFollowGranularSettings.powerMode)} · ${e.rootFollowGranularSettings.windowMs}/${e.rootFollowGranularSettings.stepMs} ms`,
    a = IG({
      cycleDiv: e.rootFollowImpulsRasterCycleDiv,
      counterDiv: e.rootFollowImpulsRasterEvery,
      pattern: e.rootFollowImpulsRasterPattern,
      clockMode: e.rootFollowImpulsRasterClockMode
    }),
    o = `Interpretation: ${t} · Impulse Grid: ${a} · Reading: ${gI(e.rootFollowImpulsRasterClockMode)} · Sound Character: ${r} · effective ${e.formatMaterialLoopBars(e.getEffectiveMaterialLoopBars(e.selectedRootFollowLoop, e.rootFollowLoopTimeMode))} bars at ${Math.round(e.quantizeBpm || e.referenceBpm)} BPM`;
  return u.jsxs("div", {
    className:
      "min-w-0 max-w-full rounded border border-violet-900/50 bg-violet-950/10 p-3 space-y-3",
    children: [
      u.jsxs("div", {
        className: "flex items-center justify-between gap-2",
        children: [
          u.jsx("div", {
            className: "text-[10px] uppercase tracking-[0.25em] text-violet-200/75",
            children: "Root Follow Control"
          }),
          u.jsx("button", {
            type: "button",
            onClick: e.onRootFollowPreviewToggle,
            disabled: !e.managedRootFollowLoopMaterial && !e.selectedRootFollowLoop,
            className: `rounded border px-2.5 py-1 text-xs transition ${e.rootFollowPreviewActive ? "border-amber-400/80 bg-amber-950/35 text-amber-100 hover:bg-amber-900/35" : "border-violet-600/80 bg-violet-900/30 text-violet-50 hover:bg-violet-800/35"} disabled:cursor-not-allowed disabled:border-violet-950/70 disabled:bg-black/20 disabled:text-violet-100/30`,
            "data-xensonar-root-follow-preview-button": "true",
            "aria-pressed": e.rootFollowPreviewActive,
            title: "Preview Root Follow window with current bar/impulse grid",
            children: e.rootFollowPreviewActive ? "Stop" : "Preview"
          })
        ]
      }),
      u.jsxs("label", {
        className: "flex items-center gap-2 cursor-pointer text-sm text-violet-100 font-semibold",
        children: [
          u.jsx("input", {
            type: "checkbox",
            checked: e.rootFollowLoopActive,
            onChange: (i) => e.onRootFollowLoopActiveChange(i.target.checked)
          }),
          "Root Follow Loop Active"
        ]
      }),
      u.jsxs("div", {
        className: "grid gap-2",
        children: [
          u.jsx(kG, {
            label: "Bar Interpretation",
            value: e.rootFollowLoopTimeMode,
            onChange: e.onRootFollowLoopTimeModeChange,
            tone: "violet"
          }),
          u.jsx(mle, {
            cycleDiv: e.rootFollowImpulsRasterCycleDiv,
            counterDiv: e.rootFollowImpulsRasterEvery,
            pattern: e.rootFollowImpulsRasterPattern,
            clockMode: e.rootFollowImpulsRasterClockMode,
            onCycleDivChange: e.onRootFollowImpulsRasterCycleDivChange,
            onCounterDivChange: e.onRootFollowImpulsRasterEveryChange,
            onPatternChange: e.onRootFollowImpulsRasterPatternChange,
            onClockModeChange: e.onRootFollowImpulsRasterClockModeChange
          })
        ]
      }),
      u.jsxs("div", {
        className:
          "rounded border border-violet-900/50 bg-black/25 p-2 text-[11px] leading-relaxed text-violet-100/70",
        title: o,
        "data-xensonar-rfl-detail-summary": "hover-compact",
        children: [
          u.jsxs("div", {
            className: "truncate",
            children: [
              "Status · ",
              u.jsx("span", { className: "text-violet-300", children: t }),
              " ·",
              u.jsxs("span", {
                className: "text-violet-300",
                children: [
                  " ",
                  e.rootFollowImpulsRasterCycleDiv,
                  ":",
                  e.rootFollowImpulsRasterEvery
                ]
              }),
              " ·",
              u.jsxs("span", {
                className: "text-violet-300",
                children: [" ", gI(e.rootFollowImpulsRasterClockMode)]
              }),
              " ·",
              u.jsxs("span", { className: "text-violet-300", children: [" Density ", n] })
            ]
          }),
          e.rootFollowLoopUiStatus
            ? u.jsx("div", {
                className: "mt-1 truncate text-violet-200/80",
                children: e.rootFollowLoopUiStatus
              })
            : null
        ]
      })
    ]
  });
}
function gle({
  onMaterialLoopIdChange: __quickMaterialId,
  onRootFollowLoopIdChange: __quickRootId,
  materialLoopActive: e,
  materialLoopId: t,
  materialLoopSyncToBeat: n,
  materialLoopTimeMode: r,
  materialLoopVolume: a,
  rootFollowLoopActive: o,
  rootFollowLoopId: i,
  rootFollowLoopTimeMode: s,
  rootFollowLoopVolume: l,
  rootFollowLoopGranulationMode: c,
  rootFollowGranularSettings: d,
  rootFollowImpulsRasterEvery: p,
  rootFollowImpulsRasterCycleDiv: f,
  rootFollowImpulsRasterClockMode: b,
  rootFollowImpulsRasterPattern: g,
  rootFollowPreviewActive: y,
  resonanceHotkeyMode: x,
  quantizeBpm: A,
  exportedLoopMaterials: M,
  rootFollowLoopEntries: v,
  materialLoopUiStatus: w,
  rootFollowLoopUiStatus: R,
  managedLoopMaterial: k,
  managedLoopIndex: I,
  managedRootFollowLoopMaterial: E,
  managedRootFollowLoopIndex: F,
  managedLoopInRootFollowBank: L,
  materialLoopRenameDraft: B,
  materialLoopDragId: O,
  materialLoopDropId: T,
  rootFollowLoopRenameDraft: _,
  rootFollowLoopDragId: G,
  rootFollowLoopDropId: j,
  selectedLoopMaterial: N,
  selectedRootFollowLoop: W,
  effectiveLoopMyzelGroupLabel: V,
  selectedLoopRouteSummary: U,
  selectedLoopStabilizeBy: H,
  hotkeyLabels: q,
  referenceBpm: K,
  onMaterialLoopActiveChange: Y,
  onOpenMaterialLoopManager: J,
  onMaterialLoopSyncToBeatChange: Z,
  onMaterialLoopTimeModeChange: te,
  onMaterialLoopVolumeChange: X,
  onRootFollowLoopActiveChange: Q,
  onOpenRootFollowLoopManager: ne,
  onRootFollowLoopTimeModeChange: ee,
  onRootFollowLoopVolumeChange: ie,
  onRootFollowLoopGranulationModeChange: de,
  onRootFollowGranularSettingsChange: oe,
  onRootFollowImpulsRasterEveryChange: ue,
  onRootFollowImpulsRasterCycleDivChange: fe,
  onRootFollowImpulsRasterClockModeChange: he,
  onRootFollowImpulsRasterPatternChange: re,
  onRootFollowPreviewToggle: le,
  onRootFollowPreviewStop: Ae,
  onRootFollowAuditionPitchHz: ce,
  onResonanceHotkeyModeChange: ge,
  onUploadMaterialLoopFile: Ce,
  onUploadRootFollowLoopFile: Re,
  onAudioUploadAndCutFile: se,
  onCloseMaterialLoopManager: xe,
  onActivateManagedMaterialLoop: Be,
  onBrowseManagedMaterialLoop: Ie,
  onMaterialLoopRenameDraftChange: Qe,
  onSaveMaterialLoopRename: Ne,
  onShiftMaterialLoopOrder: Ue,
  onDeleteManagedMaterialLoop: Ye,
  onMaterialLoopDragStart: Ve,
  onMaterialLoopDragOver: tt,
  onMaterialLoopDrop: dt,
  onMaterialLoopDragEnd: gt,
  onCloseRootFollowLoopManager: Ge,
  onActivateManagedRootFollowLoop: Te,
  onBrowseManagedRootFollowLoop: rt,
  onRootFollowLoopRenameDraftChange: lt,
  onSaveRootFollowLoopRename: ut,
  onShiftRootFollowLoopOrder: at,
  onDeleteManagedRootFollowLoop: qe,
  onRootFollowLoopDragStart: mt,
  onRootFollowLoopDragOver: It,
  onRootFollowLoopDrop: Ct,
  onRootFollowLoopDragEnd: St,
  onSendManagedMaterialLoopToRootFollow: At,
  onSetRootFollowLoopAnchor: Et,
  onStampCurrentRootFollowLoopAnchor: Se,
  formatMaterialLoopBars: be,
  getEffectiveMaterialLoopBars: ve
}) {
  const [Je, Oe] = P.useState(!1),
    [Xe, it] = P.useState(!1),
    [Ze, st] = P.useState(!1),
    ht = Jr(d, c),
    ft = P.useRef(null),
    Ot = P.useRef(null),
    un = P.useRef(null),
    Xt = P.useRef(!1),
    hn = P.useRef(null);
  (P.useEffect(() => {
    if (!!(k || E || Xe || Ze || Je)) {
      (Xt.current || (hn.current = { x: window.scrollX, y: window.scrollY }),
        (Xt.current = !0),
        window.requestAnimationFrame(() => {
          ft.current?.focus({ preventScroll: true });
        }));
      return;
    }
    if (!Xt.current) return;
    ((Xt.current = !1),
      document.activeElement?.blur?.(),
      window.requestAnimationFrame(() => {
        const Mt = bse(),
          Fe = hn.current;
        (!Mt && Fe && window.scrollTo(Fe.x, Fe.y), (hn.current = null));
      }));
  }, [Xe, Ze, Je, k, E]),
    P.useEffect(() => {
      const kt = () => {
          if (M.length === 0) {
            (st(!1), it(!0));
            return;
          }
          (it(!1), J(t || N?.id || void 0));
        },
        Ke = () => {
          if (v.length === 0) {
            (it(!1), st(!0));
            return;
          }
          (st(!1), ne(i || W?.id || void 0));
        };
      return (
        window.addEventListener(iI, kt),
        window.addEventListener(sI, Ke),
        () => {
          (window.removeEventListener(iI, kt), window.removeEventListener(sI, Ke));
        }
      );
    }, [M.length, t, J, ne, v.length, i, N?.id, W?.id]),
    P.useEffect(() => {
      !Xe || M.length === 0 || (it(!1), J(M[0]?.id));
    }, [Xe, M, J]),
    P.useEffect(() => {
      !Ze || v.length === 0 || (st(!1), ne(v[0]?.id));
    }, [Ze, ne, v]),
    P.useEffect(
      () => () => {
        Ae();
      },
      [Ae]
    ));
  __useQuickAdapter(
    "material",
    M.map((x) => ({ id: x.id, name: x.name, bars: __xenTimedBarsFromRecord(x) })),
    t,
    (id) => {
      __quickMaterialId(id);
      Y(true);
    }
  );
  __useQuickAdapter(
    "rootFollow",
    v.map((x) => ({ id: x.id, name: x.name, bars: __xenTimedBarsFromRecord(x) })),
    i,
    (id) => {
      __quickRootId(id);
      Q(true);
    }
  );
  const fn = (kt) =>
      u.jsx(Qse, {
        settings: ht,
        analysisEntry: E ?? W,
        sideBySideRight: kt,
        onPreset: (Ke) => {
          (de(Ke === "grainy" ? "grainy" : "flowing"), oe(ou[Ke]));
        },
        onChange: (Ke) => {
          (oe(Ke),
            Ke.preset === "grainy"
              ? de("grainy")
              : (Ke.preset === "flowing" || Ke.preset === "smooth") && de("flowing"));
        },
        onAuditionPitchHz: ce,
        rootFollowPreviewActive: y,
        onClose: () => Oe(!1)
      }),
    Ut = u.jsx(ple, {
      materialLoopActive: e,
      materialLoopSyncToBeat: n,
      materialLoopTimeMode: r,
      resonanceHotkeyMode: x,
      selectedLoopMaterial: N,
      effectiveLoopMyzelGroupLabel: V,
      materialLoopUiStatus: w,
      quantizeBpm: A,
      referenceBpm: K,
      formatMaterialLoopBars: be,
      getEffectiveMaterialLoopBars: ve,
      onMaterialLoopActiveChange: Y,
      onMaterialLoopSyncToBeatChange: Z,
      onMaterialLoopTimeModeChange: te,
      onResonanceHotkeyModeChange: ge
    }),
    He = u.jsx(hle, {
      rootFollowGranularSettings: ht,
      resonanceHotkeyMode: x,
      onOpenGranularManager: () => Oe(!0),
      onResonanceHotkeyModeChange: ge
    }),
    _e = u.jsx(fle, {
      rootFollowLoopActive: o,
      rootFollowLoopTimeMode: s,
      rootFollowImpulsRasterEvery: p,
      rootFollowImpulsRasterCycleDiv: f,
      rootFollowImpulsRasterClockMode: b,
      rootFollowImpulsRasterPattern: g,
      rootFollowPreviewActive: y,
      selectedRootFollowLoop: W,
      managedRootFollowLoopMaterial: E,
      rootFollowLoopUiStatus: R,
      rootFollowGranularSettings: ht,
      quantizeBpm: A,
      referenceBpm: K,
      formatMaterialLoopBars: be,
      getEffectiveMaterialLoopBars: ve,
      onRootFollowLoopActiveChange: Q,
      onRootFollowLoopTimeModeChange: ee,
      onRootFollowImpulsRasterCycleDivChange: fe,
      onRootFollowImpulsRasterEveryChange: ue,
      onRootFollowImpulsRasterPatternChange: re,
      onRootFollowImpulsRasterClockModeChange: he,
      onRootFollowPreviewToggle: le
    }),
    ot = u.jsx(Zse, { entry: E ?? W, onSetAnchor: Et, onStampCurrentAnchor: Se });
  return u.jsxs("div", {
    ref: ft,
    tabIndex: -1,
    className: "contents",
    children: [
      Je && !E && !Ze ? fn(!1) : null,
      Xe && !k
        ? u.jsx(L4, {
            windowLabel: "Material Track Window",
            windowIcon: "📀",
            description: "You can open the Material Track bank here even before the first loop.",
            headerControl: u.jsx(__PanVolume, {
              kind: "material",
              label: "Material Track",
              volume: u.jsx(P1, {
                label: "Material Track Volume",
                value: a,
                onChange: X,
                tone: "fuchsia"
              })
            }),
            detailControls: u.jsxs("div", {
              className: "space-y-3",
              children: [
                Ut,
                u.jsx(B4, { tone: "material", onLoopUploadFile: Ce, onAudioUploadAndCutFile: se })
              ]
            }),
            onClose: () => it(!1)
          })
        : null,
      Ze && !E
        ? u.jsx(L4, {
            windowLabel: "Root Follow Loop Window",
            windowIcon: "🎼",
            description: "You can open the Root Follow bank here even before the first loop.",
            headerControl: u.jsx(__PanVolume, {
              kind: "rootFollow",
              label: "Root Follow",
              volume: u.jsx(P1, {
                label: "Root Follow Volume",
                value: l,
                onChange: ie,
                tone: "violet"
              })
            }),
            detailControls: u.jsxs("div", {
              className: "space-y-3",
              children: [
                _e,
                u.jsx(B4, {
                  tone: "root-follow",
                  onLoopUploadFile: Re,
                  onAudioUploadAndCutFile: se
                }),
                He
              ]
            }),
            sideBySideLeft: Je,
            onClose: () => {
              (Ae(), st(!1));
            }
          })
        : null,
      Je && Ze && !E ? fn(!0) : null,
      k
        ? u.jsx(T4, {
            windowLabel: "Material Track Window",
            windowIcon: "📀",
            managedEntry: k,
            managedIndex: I,
            total: M.length,
            entries: M,
            hotkeyLabels: q,
            renameDraft: B,
            dragId: O,
            dropId: T,
            auxiliaryText: `Route Summary: ${U}${H ? ` · Stabilize By: ${H}` : ""}`,
            renameInputRef: Ot,
            headerControl: u.jsx(__PanVolume, {
              kind: "material",
              label: "Material Track",
              volume: u.jsx(P1, {
                label: "Material Track Volume",
                value: a,
                onChange: X,
                tone: "fuchsia"
              })
            }),
            detailControls: Ut,
            onClose: xe,
            onActivateEntry: Be,
            onBrowse: Ie,
            onRenameDraftChange: Qe,
            onSaveRename: Ne,
            onShiftOrder: Ue,
            onSendToRootFollow: At,
            onLoopUploadFile: Ce,
            onAudioUploadAndCutFile: se,
            uploadTone: "material",
            sendToRootFollowDisabled: L,
            sendToRootFollowLabel: L ? "Already in Root Follow Loop" : "an Root Follow Loop senden",
            onDeleteEntry: Ye,
            onDragStart: Ve,
            onDragOver: tt,
            onDrop: dt,
            onDragEnd: gt
          })
        : null,
      E
        ? u.jsx(T4, {
            windowLabel: "Root Follow Loop Window",
            windowIcon: "🎼",
            managedEntry: E,
            managedIndex: F,
            total: v.length,
            entries: v,
            hotkeyLabels: q,
            renameDraft: _,
            dragId: G,
            dropId: j,
            auxiliaryText:
              "This order belongs only to the Root Follow bank. Live binding, volume, and Granular Manager are now directly in this window.",
            renameInputRef: un,
            headerControl: u.jsx(__PanVolume, {
              kind: "rootFollow",
              label: "Root Follow",
              volume: u.jsx(P1, {
                label: "Root Follow Volume",
                value: l,
                onChange: ie,
                tone: "violet"
              })
            }),
            detailControls: _e,
            afterImportControls: He,
            editColumnLowerControls: ot,
            prioritizeDetailControls: !0,
            sideBySideLeft: Je,
            onClose: () => {
              (Ae(), Ge());
            },
            onActivateEntry: Te,
            onBrowse: rt,
            onRenameDraftChange: lt,
            onSaveRename: ut,
            onShiftOrder: at,
            onDeleteEntry: qe,
            onLoopUploadFile: Re,
            onAudioUploadAndCutFile: se,
            uploadTone: "root-follow",
            onDragStart: mt,
            onDragOver: It,
            onDrop: Ct,
            onDragEnd: St
          })
        : null,
      Je && E ? fn(!0) : null
    ]
  });
}
function ble(e) {
  let t = e >>> 0;
  return () => {
    t += 1831565813;
    let n = t;
    return (
      (n = Math.imul(n ^ (n >>> 15), n | 1)),
      (n ^= n + Math.imul(n ^ (n >>> 7), n | 61)),
      ((n ^ (n >>> 14)) >>> 0) / 4294967296
    );
  };
} /* F4.3.11 – PsyBass: legacy chromatic motifs remain 12-EDO unless Follow Grid is explicitly selected.
   Nearest-native-degree preserves the recognizable motif; it does not interpret semitone 7 as degree 7 of another tuning. */
function __f4311PsyRatioFromSemitones(
  semitone,
  octave,
  pitchMode = "classic-semitone",
  tuningId = "12edo"
) {
  const target = Number(semitone) + Number(octave) * 12;
  const legacy = Math.pow(2, target / 12);
  if (
    pitchMode !== "follow-grid" ||
    !(tuningId === "ji" || tuningId === "gamelan" || tuningId === "maqam" || hc(tuningId))
  )
    return legacy;
  const steps = Kp(tuningId),
    period = vF(tuningId);
  if (!Array.isArray(steps) || !steps.length || !Number.isFinite(period) || period <= 0)
    return legacy;
  const targetCents = target * 100,
    home = Math.floor(targetCents / period);
  let best = targetCents,
    distance = Infinity;
  for (let octaveShift = home - 1; octaveShift <= home + 1; octaveShift++)
    for (const stepCents of steps) {
      if (!Number.isFinite(stepCents)) continue;
      const candidate = octaveShift * period + stepCents,
        delta = Math.abs(candidate - targetCents);
      if (delta < distance) {
        best = candidate;
        distance = delta;
      }
    }
  return Math.pow(2, best / 1200);
}
const Lw = (e = {}) => ({ active: !1, semitone: 0, octave: -2, accent: 0.74, length: 0.56, ...e }),
  D4 = ["classicOffbeat", "rolling", "gallop", "tripletGhost", "darkForest"];
function yle(e, t, n) {
  const r = e,
    a = clampUnit(t);
  return a < 0.14
    ? "classicOffbeat"
    : r.fracture > 0.68 && r.turbulence > 0.58
      ? n() > 0.4
        ? "gallop"
        : "darkForest"
      : r.orbitality > 0.6 && r.recurrence < 0.55
        ? "tripletGhost"
        : r.cohesion > 0.62 && r.pressure > 0.55
          ? "rolling"
          : a > 0.82
            ? D4[Math.floor(n() * D4.length)]
            : a > 0.55
              ? n() > 0.5
                ? "rolling"
                : "gallop"
              : "classicOffbeat";
}
function NG(e) {
  return e === 32 ? [2, 6, 10, 14, 18, 22, 26, 30] : [2, 6, 10, 14];
}
function gu(e, t, n, r, a, o = {}) {
  e[t] = Lw({ active: !0, semitone: n, accent: r, length: a, ...o });
}
function fT(e, t, n) {
  const r = new Array(e).fill(null).map(() => Lw());
  return (
    NG(e).forEach((o, i) => {
      const s = i % 4 === 3 && t > 0.7 && n() > 0.55 ? 7 : 0;
      gu(r, o, s, i === 0 ? 1 : 0.8, lerpNum(0.5, 0.66, t));
    }),
    t > 0.72 && [e - 1].forEach((o) => gu(r, o, 0, 0.4, 0.18, { ghost: !0 })),
    r
  );
}
function Sle(e, t, n) {
  const r = fT(e, t, n);
  return (
    (e === 32 ? [3, 7, 11, 15, 19, 23, 27, 31] : [3, 7, 11, 15]).forEach((o, i) => {
      if (n() < lerpNum(0.42, 0.78, t)) {
        const s = i % 3 === 2 && n() > 0.62 ? 12 : 0;
        gu(r, o, s, 0.42 + t * 0.15, 0.22 + t * 0.1, { ghost: !0, glideToNext: n() > 0.84 });
      }
    }),
    r
  );
}
function vle(e, t, n) {
  const r = new Array(e).fill(null).map(() => Lw());
  return (
    (e === 32 ? [2, 5, 10, 13, 18, 21, 26, 29] : [2, 5, 10, 13]).forEach((i, s) => {
      gu(r, i, s % 2 === 0 ? 0 : 7, s % 2 === 0 ? 1 : 0.62, 0.42 + t * 0.12, {
        glideToNext: s % 2 === 1 && n() > 0.45
      });
    }),
    (e === 32 ? [7, 15, 23, 31] : [7, 15]).forEach((i) => {
      n() < 0.5 + t * 0.25 && gu(r, i, -5, 0.36, 0.18, { ghost: !0 });
    }),
    r
  );
}
function Ale(e, t, n) {
  const r = fT(e, t, n);
  return (
    (e === 32 ? [5, 13, 21, 29] : [5, 13]).forEach((i) => {
      gu(r, i, 0, 0.34 + t * 0.15, 0.16, { ghost: !0 });
    }),
    (e === 32 ? [14, 30] : [14]).forEach((i) => {
      ((r[i].glideToNext = !0),
        i + 1 < e && n() > 0.42 && gu(r, i + 1, 12, 0.52, 0.22, { ghost: !0 }));
    }),
    r
  );
}
function xle(e, t, n) {
  const r = new Array(e).fill(null).map(() => Lw());
  return (
    NG(e).forEach((o, i) => {
      const s = [0, -1, -5, 0, 7][i % 5] ?? 0;
      gu(r, o, s, i === 0 ? 1 : 0.72, 0.46 + t * 0.08, { glideToNext: i % 2 === 0 && n() > 0.52 });
    }),
    (e === 32 ? [9, 25] : [9]).forEach((o) => {
      n() < 0.66 && gu(r, o, -12, 0.34, 0.16, { ghost: !0 });
    }),
    r
  );
}
function Mle(e, t, n) {
  const r = clampUnit(t.fracture * 0.28 + t.turbulence * 0.16);
  for (let a = 0; a < e.length; a += 1)
    if (e[a].active && n() < r) {
      const o = [0, 7, 12, -5, 3];
      ((e[a].semitone = o[Math.floor(n() * o.length)] ?? 0),
        (e[a].accent = clampUnit(e[a].accent + 0.08)));
    }
}
function OG(e) {
  const t = ble(e.seed ^ (e.barIndex * 2246822519)),
    n = yle(e.descriptors, e.styleMorph, t),
    r = clampUnit(e.density * 0.7 + e.descriptors.pressure * 0.18 + e.descriptors.cohesion * 0.12),
    o = {
      classicOffbeat: () => fT(e.stepCount, r, t),
      rolling: () => Sle(e.stepCount, r, t),
      gallop: () => vle(e.stepCount, r, t),
      tripletGhost: () => Ale(e.stepCount, r, t),
      darkForest: () => xle(e.stepCount, r, t)
    }[n]();
  Mle(o, e.descriptors, t);
  const i = clampUnit(e.baseSwing + e.descriptors.orbitality * 0.05 - e.descriptors.fracture * 0.02);
  const pitchMode = e.pitchMode === "follow-grid" ? "follow-grid" : "classic-semitone",
    tuningId = e.tuningId || "12edo";
  for (const step of o)
    if (step.active)
      step.pitchRatio = __f4311PsyRatioFromSemitones(
        step.semitone,
        step.octave,
        pitchMode,
        tuningId
      );
  return {
    barIndex: e.barIndex,
    style: n,
    steps: o,
    stepCount: e.stepCount,
    rootHz: e.rootHz,
    swing: i,
    pitchMode,
    tuningId
  };
}
const wle = (e) => {
    let t = e >>> 0;
    return () => {
      t += 1831565813;
      let n = t;
      return (
        (n = Math.imul(n ^ (n >>> 15), n | 1)),
        (n ^= n + Math.imul(n ^ (n >>> 7), n | 61)),
        ((n ^ (n >>> 14)) >>> 0) / 4294967296
      );
    };
  },
  Qy = 16,
  I1 = {
    grounded: [1, 9 / 8, 6 / 5, 4 / 3, 3 / 2],
    bright: [1, 10 / 9, 5 / 4, 3 / 2, 5 / 3],
    dark: [1, 16 / 15, 6 / 5, 4 / 3, 8 / 5],
    unstable: [1, 7 / 6, 11 / 8, 3 / 2, 7 / 4]
  },
  Rle = (e, t) =>
    t === "fractured" || e.fracture > 0.62 || e.turbulence > 0.7
      ? I1.unstable
      : t === "braided" || (e.crystallization > 0.58 && e.cohesion > 0.54)
        ? I1.bright
        : e.pressure > 0.55 && e.crystallization < 0.35
          ? I1.dark
          : I1.grounded;
function k2(e, t, n) {
  return e.map((r, a) =>
    r.active
      ? t() < n * 0.12
        ? { active: !1, accent: 0 }
        : { active: !0, accent: clampUnit((r.accent ?? 0.6) + (t() - 0.5) * n * 0.35) }
      : t() < n * 0.16 && a % 2 === 1
        ? { active: !0, accent: 0.22 + n * 0.18 }
        : { active: !1, accent: r.accent ?? 0 }
  );
}
const Cle = (e, t) => {
    const n = e.pressure > 0.55 || e.turbulence > 0.62 || t === "braided",
      r = e.fracture > 0.52 || t === "fractured";
    return new Array(Qy)
      .fill(null)
      .map((a, o) => ({
        active: o === 0 || o === 8 || (n && (o === 4 || o === 12)) || (r && (o === 10 || o === 14)),
        accent: o === 0 ? 1 : o === 8 ? 0.9 : 0.6
      }));
  },
  kle = (e, t) => {
    const n = e.turbulence * 0.6 + e.fracture * 0.5 + (t === "fractured" ? 0.12 : 0);
    return new Array(Qy)
      .fill(null)
      .map((r, a) => ({
        active: a === 4 || a === 12 || (n > 0.45 && (a === 7 || a === 15)),
        accent: a === 4 || a === 12 ? 1 : 0.42 + n * 0.3
      }));
  },
  Ple = (e, t) => {
    const n = clampUnit(
      0.35 +
        e.pressure * 0.35 +
        e.orbitality * 0.2 +
        e.turbulence * 0.2 +
        (t === "braided" ? 0.12 : 0)
    );
    return new Array(Qy)
      .fill(null)
      .map((r, a) => ({
        active:
          a % 2 === 0 ||
          n > 0.58 ||
          (n > 0.42 && a % 4 === 3) ||
          (t === "fractured" && a % 4 === 1),
        accent: a % 4 === 0 ? 0.72 : a % 2 === 0 ? 0.52 : 0.34 + n * 0.18
      }));
  },
  Ile = (e, t, n) => {
    const r = Rle(e, n),
      a = clampUnit(
        0.24 +
          e.cohesion * 0.32 +
          e.pressure * 0.26 +
          e.crystallization * 0.18 +
          (n === "rooted" ? 0.08 : 0)
      ),
      o = clampUnit(
        e.fracture * 0.42 +
          e.turbulence * 0.34 +
          (1 - e.recurrence) * 0.18 +
          (n === "fractured" ? 0.18 : 0)
      ),
      i = new Array(Qy).fill(null).map(() => ({ active: !1, ratio: 1, octave: -1, accent: 0.6 }));
    (n === "braided" ? [0, 2, 4, 6, 8, 10, 12, 14] : [0, 3, 6, 8, 10, 12, 14]).forEach((l, c) => {
      const d = c === 0 ? 1 : a - (l % 4 === 2 ? 0.08 : 0);
      if (t() <= d) {
        const p = Math.min(r.length - 1, Math.floor(t() * r.length)),
          f = e.pressure > 0.58 && l % 8 === 0 ? -2 : -1;
        i[l] = {
          active: !0,
          ratio: r[p],
          octave: f,
          accent: l === 0 || l === 8 ? 1 : 0.58 + e.pressure * 0.22,
          glideToNext: (e.orbitality > 0.6 || n === "braided") && t() > 0.58
        };
      }
    });
    for (let l = 0; l < Qy - 1; l += 1) {
      if (!i[l].active) continue;
      l % 2 === 0 &&
        t() < 0.14 + e.cohesion * 0.4 + (n === "rooted" ? 0.06 : 0) &&
        !i[l + 1].active &&
        ((i[l].tie = !0),
        t() < o * 0.7 &&
          (i[l + 1] = { active: !0, ratio: i[l].ratio, octave: i[l].octave, accent: 0.34 }));
    }
    return (
      o > 0.42 &&
        [5, 7, 11, 15].forEach((l) => {
          if (!i[l].active && t() < o * 0.52) {
            const c = Math.floor(t() * r.length);
            i[l] = { active: !0, ratio: r[c], octave: -1, accent: 0.38 + e.fracture * 0.26 };
          }
        }),
      i.some((l) => l.active) ||
        ((i[0] = { active: !0, ratio: 1, octave: -1, accent: 1 }),
        (i[8] = { active: !0, ratio: r[Math.min(1, r.length - 1)], octave: -1, accent: 0.9 })),
      i
    );
  };
function gT(e) {
  const { barIndex: t, descriptors: n, flavor: r } = e,
    a = wle(e.seed ^ (t * 2654435761)),
    o = k2(Cle(n, r), a, n.turbulence * 0.4 + n.fracture * 0.3),
    i = k2(kle(n, r), a, n.fracture * 0.45),
    s = k2(Ple(n, r), a, n.turbulence * 0.5 + n.orbitality * 0.24),
    l = Ile(n, a, r),
    c = clampUnit(e.baseSwing + n.orbitality * 0.08 - n.fracture * 0.03 + (r === "braided" ? 0.04 : 0)),
    d = clampUnit(0.44 + n.cohesion * 0.18 - n.turbulence * 0.12 + n.recurrence * 0.08);
  return {
    barIndex: t,
    bass: l,
    kick: o,
    snare: i,
    hat: s,
    swing: c,
    noteLength: d,
    rootHz: e.rootHz
  };
}
const yI = 0.1,
  pu = 0.03125,
  SI = 16,
  ic = 4,
  Ele = 16,
  Fle = 96,
  Tle = 32;
function Bw(e, t = 16) {
  return clampFiniteHi(e, yI, Math.max(yI, t));
}
function _G(e) {
  return e === "bar-frozen" || e === "free" || e === "live-step-root" ? e : "live-step-root";
}
function zG(e) {
  return e === "free" || e === "locked" || e === "magnet" ? e : "magnet";
}
function jG(e) {
  return e === "grid" || e === "both" || e === "ji" ? e : "ji";
}
const Uy = (e) => 1200 * Math.log2(Math.max(pu, e)),
  tM = (e) => Math.pow(2, e / 1200),
  Do = (...e) => e.filter((t) => t !== void 0 && t !== "").join(":"),
  Lle = {
    cohesion: 0.62,
    turbulence: 0.34,
    crystallization: 0.48,
    pressure: 0.58,
    fracture: 0.26,
    orbitality: 0.42,
    recurrence: 0.62
  },
  N4 = [
    { label: "1/1", ratio: 1 },
    { label: "16/15", ratio: 16 / 15 },
    { label: "9/8", ratio: 9 / 8 },
    { label: "6/5", ratio: 6 / 5 },
    { label: "5/4", ratio: 5 / 4 },
    { label: "4/3", ratio: 4 / 3 },
    { label: "3/2", ratio: 3 / 2 },
    { label: "7/4", ratio: 7 / 4 },
    { label: "2/1", ratio: 2 },
    { label: "3/1", ratio: 3 },
    { label: "4/1", ratio: 4 }
  ],
  Ble = {
    offbeat: "Offbeat",
    walking: "Walking",
    stotter: "Stutter Sub",
    arpeggio: "Arpeggio",
    psy_classic: "PsyBass · Classic Offbeat",
    psy_rolling: "PsyBass · Rolling",
    psy_gallop: "PsyBass · Gallop",
    psy_triplet: "PsyBass · Triplet Ghost",
    psy_dark: "PsyBass · Dark Forest",
    forge_rooted: "RhythmForge · Rooted",
    forge_braided: "RhythmForge · Braided",
    forge_fractured: "RhythmForge · Fractured"
  };
function bT(e) {
  return Ble[e] ?? e;
}
function Dle(e) {
  return e.startsWith("psy_");
}
function Nle(e) {
  return e.startsWith("forge_");
}
function Ole(e) {
  return e === "psy_rolling"
    ? "rolling"
    : e === "psy_gallop"
      ? "gallop"
      : e === "psy_triplet"
        ? "tripletGhost"
        : e === "psy_dark"
          ? "darkForest"
          : "classicOffbeat";
}
function GG(e) {
  return e === "forge_braided" ? "braided" : e === "forge_fractured" ? "fractured" : "rooted";
}
function yT(e) {
  const t = e.octave ?? 0;
  return {
    id: e.id,
    startStep: e.startStep,
    durationSteps: Bw(e.durationSteps, 8),
    ratioFromRoot: clampFiniteHi(e.ratioFromRoot, pu, 32),
    centsFromRoot: Uy(clampFiniteHi(e.ratioFromRoot, pu, 32)) + t * 1200,
    octave: t,
    velocity: clampFiniteHi(e.velocity ?? 1, 0, 1.5),
    accent: clampFiniteHi(e.accent ?? e.velocity ?? 0.72, 0, 1.5),
    ghost: e.ghost || void 0,
    tie: e.tie || void 0,
    glide: e.glideMode && e.glideMode !== "none" ? { mode: e.glideMode } : void 0,
    source: e.source
  };
}
function _le(e) {
  const t = [],
    n = { generatorKind: "classic", presetId: e, originalPitchKind: "ratio" },
    r = (a, o, i, s) => {
      t.push(
        yT({
          id: Do("classic", e, a),
          startStep: a,
          durationSteps: i,
          ratioFromRoot: o,
          accent: s,
          velocity: 1,
          source: { ...n, originalStepIndex: a }
        })
      );
    };
  return (
    e === "offbeat"
      ? [2, 6, 10, 14].forEach((a) => r(a, 1, 1.5, 0.72))
      : e === "walking"
        ? [1, 1.189, 1.333, 1.498].forEach((a, o) => r(o * 4, a, 1.8, 0.68))
        : e === "stotter"
          ? [0, 1, 3, 4, 6, 8, 9, 11, 14].forEach((a) => r(a, a % 8 === 0 ? 1 : 1.5, 0.8, 0.78))
          : e === "arpeggio" &&
            [0, 2, 4, 6, 8, 10, 12, 14].forEach((a, o) => {
              const i = [1, 1.5, 2, 2.5];
              r(a, i[o % i.length] ?? 1, 1.5, 0.64);
            }),
    {
      id: Do("bass-clip", "classic", e),
      name: bT(e),
      stepCount: 16,
      bars: 1,
      stepsPerBar: 16,
      segmentCount: ic,
      segmentMarkers: BS(1, 16, ic),
      pitchSnapMode: "magnet",
      pitchGuideKind: "ji",
      events: t,
      generatorMeta: {
        kind: "classic",
        presetId: e,
        rootBinding: "live-step-root",
        timingKind: "straight"
      }
    }
  );
}
function zle(e, t = "psy_preview") {
  const n = e.steps.flatMap((r, a) => {
    if (!r.active) return [];
    const o = r.pitchRatio ?? Math.pow(2, (r.semitone + r.octave * 12) / 12);
    return yT({
      id: Do("psy", t, e.barIndex, a),
      startStep: a,
      durationSteps: clampFiniteHi(0.22 + r.length * 1.25, 0.12, 1.7),
      ratioFromRoot: o,
      octave: 0,
      accent: r.accent,
      velocity: r.ghost ? 0.64 : 1,
      ghost: r.ghost,
      glideMode: r.glideToNext ? "bend-up" : "none",
      source: {
        generatorKind: "psybass",
        presetId: t,
        style: e.style,
        originalStepIndex: a,
        originalPitchKind: "semitone",
        pitchMode: e.pitchMode || "classic-semitone",
        tuningId: e.tuningId || "12edo"
      }
    });
  });
  return {
    id: Do("bass-clip", "psybass", t, e.barIndex),
    name: bT(t),
    stepCount: e.steps.length,
    bars: 1,
    stepsPerBar: e.steps.length,
    segmentCount: ic,
    segmentMarkers: BS(1, e.steps.length, ic),
    pitchSnapMode: "magnet",
    pitchGuideKind: "ji",
    events: n,
    generatorMeta: {
      kind: "psybass",
      presetId: t,
      style: e.style,
      barIndex: e.barIndex,
      rootBinding: "bar-frozen",
      timingKind: "psybass",
      swing: e.swing,
      rootHz: e.rootHz,
      pitchMode: e.pitchMode || "classic-semitone",
      tuningId: e.tuningId || "12edo"
    }
  };
}
function jle(e, t = "forge_preview") {
  const n = 0.66 + e.noteLength,
    r = GG(t),
    a = e.bass.flatMap((o, i) =>
      o.active
        ? yT({
            id: Do("forge", t, e.barIndex, i),
            startStep: i,
            durationSteps: o.tie ? n * 1.55 : n,
            ratioFromRoot: o.ratio,
            octave: o.octave,
            accent: o.accent ?? 0.7,
            velocity: 1,
            ghost: (o.accent ?? 0.7) < 0.45,
            tie: o.tie,
            glideMode: o.glideToNext ? "bend-up" : "none",
            source: {
              generatorKind: "rhythmforge",
              presetId: t,
              style: r,
              originalStepIndex: i,
              originalPitchKind: "ratio"
            }
          })
        : []
    );
  return {
    id: Do("bass-clip", "rhythmforge", t, e.barIndex),
    name: bT(t),
    stepCount: e.bass.length,
    bars: 1,
    stepsPerBar: e.bass.length,
    segmentCount: ic,
    segmentMarkers: BS(1, e.bass.length, ic),
    pitchSnapMode: "magnet",
    pitchGuideKind: "ji",
    events: a,
    generatorMeta: {
      kind: "rhythmforge",
      presetId: t,
      flavor: r,
      barIndex: e.barIndex,
      rootBinding: "live-step-root",
      timingKind: "rhythmforge",
      swing: e.swing,
      noteLength: e.noteLength,
      rootHz: e.rootHz
    }
  };
}
function Gle(e) {
  const t = { ...Lle, ...(e.descriptors ?? {}) },
    n = e.barIndex ?? 0,
    r = e.seed ?? 20915,
    a = e.rootHz ?? 49,
    o = clampFiniteHi(e.swing ?? 0.06, 0, 1);
  if (Nle(e.pattern)) {
    const i = gT({
      barIndex: n,
      seed: r ^ 20915,
      rootHz: a,
      baseSwing: 0.04 + o * 0.1,
      descriptors: t,
      flavor: GG(e.pattern)
    });
    return jle(i, e.pattern);
  }
  if (Dle(e.pattern)) {
    const i = Ole(e.pattern),
      s = OG({
        barIndex: n,
        seed: r ^ 40241,
        rootHz: a,
        stepCount: 16,
        baseSwing: 0.02 + o * 0.08,
        styleMorph: {
          classicOffbeat: 0.04,
          rolling: 0.36,
          gallop: 0.62,
          tripletGhost: 0.72,
          darkForest: 0.9
        }[i],
        density: clampFiniteHi(0.68 + (e.bassGrit ?? 0.18) * 0.16 + t.pressure * 0.1, 0, 1),
        descriptors: t,
        pitchMode: e.pitchMode,
        tuningId: e.tuningId
      });
    return zle(s, e.pattern);
  }
  return _le(e.pattern);
}
function HG(e, t) {
  return t * e.ratioFromRoot * Math.pow(2, e.octave);
}
function FS(e) {
  return clampFiniteHi(Math.round(e), 1, Ele);
}
function TS(e) {
  return clampFiniteHi(Math.round(e), 1, Fle);
}
function LS(e) {
  return clampFiniteHi(Math.round(e), 1, Tle);
}
function VG(e, t) {
  const n = FS(e),
    r = TS(t);
  return Array.from({ length: n + 1 }, (a, o) => ({
    id: Do("bar", o, n, r),
    step: o * r,
    kind: "bar",
    locked: !0
  }));
}
function Hle(e, t) {
  const n = Math.max(1, t);
  return Math.abs(e / n - Math.round(e / n)) < 0.001;
}
function BS(e = 1, t = SI, n = ic) {
  const r = FS(e),
    a = TS(t),
    o = LS(n),
    i = [...VG(r, a)];
  if (o > 1)
    for (let s = 0; s < r; s += 1)
      for (let l = 1; l < o; l += 1) {
        const c = s * a + (l / o) * a;
        i.push({ id: Do("seg", s, l, r, a, o), step: c, kind: "segment", locked: !1 });
      }
  return i.sort((s, l) => s.step - l.step || s.id.localeCompare(l.id));
}
function Vle(e, t = 1) {
  const n = Array.isArray(e) ? e : [],
    r = Math.max(1, Math.round(t)),
    a = n.filter((i) => !!i && typeof i == "object" && i.kind === "segment").length,
    o = a > 0 ? Math.round(a / r) : 0;
  return LS(o + 1 || ic);
}
function Wle(e, t, n, r = ic) {
  const a = TS(n),
    o = FS(Math.max(1, Math.round(t / a))),
    i = o * a,
    s = LS(r),
    l = Array.isArray(e) ? e : [],
    c = VG(o, a),
    d = l
      .filter((g) => !!g && typeof g == "object" && g.kind === "segment")
      .map((g, y) => ({
        id: typeof g.id == "string" && g.id ? g.id : Do("seg", y, Math.round(Number(g.step) || 0)),
        step: clampFiniteHi(Number(g.step), 0.001, Math.max(0.001, i - 0.001)),
        kind: "segment",
        locked: !1
      }))
      .filter((g) => !Hle(g.step, a)),
    p = BS(o, a, s).filter((g) => g.kind === "segment"),
    f = d.length ? d : p,
    b = [];
  return (
    f
      .sort((g, y) => g.step - y.step || g.id.localeCompare(y.id))
      .forEach((g) => {
        b.some((y) => Math.abs(y.step - g.step) < 0.05) || b.push(g);
      }),
    [...c, ...b].sort(
      (g, y) => g.step - y.step || (g.kind === "bar" ? -1 : 1) || g.id.localeCompare(y.id)
    )
  );
}
function qle(e, t) {
  return (
    t === "grid"
      ? Array.from({ length: 25 }, (r, a) => ({
          label: `${a - 12 > 0 ? "+" : ""}${a - 12}`,
          ratio: tM((a - 12) * 100)
        }))
      : t === "both"
        ? [
            ...N4,
            ...Array.from({ length: 25 }, (r, a) => ({
              label: `${a - 12 > 0 ? "+" : ""}${a - 12}`,
              ratio: tM((a - 12) * 100)
            }))
          ]
        : N4
  ).reduce(
    (r, a) => {
      const o = Math.abs(Uy(e / a.ratio));
      return o < r.cents ? { label: a.label, ratio: a.ratio, cents: o } : r;
    },
    { label: "1/1", ratio: 1, cents: Number.POSITIVE_INFINITY }
  );
}
function Qle(e, t = "magnet", n = "ji") {
  const r = clampFiniteHi(e, pu, 32),
    a = qle(r, n);
  if (t === "locked")
    return {
      ratioFromRoot: clampFiniteHi(a.ratio, pu, 32),
      snapHint: { kind: n, label: a.label, ratio: a.ratio, strength: 1 }
    };
  if (t === "magnet" && a.cents <= 36) {
    const o = clampFiniteHi(1 - a.cents / 36, 0, 1),
      i = Uy(r) * (1 - o * 0.48) + Uy(a.ratio) * (o * 0.48);
    return {
      ratioFromRoot: clampFiniteHi(tM(i), pu, 32),
      snapHint: { kind: n, label: a.label, ratio: a.ratio, strength: o }
    };
  }
  return {
    ratioFromRoot: r,
    snapHint: a.cents <= 55 ? { kind: n, label: a.label, ratio: a.ratio, strength: 0 } : void 0
  };
}
function Ule(e) {
  const t = e.events.length,
    n = e.events.filter((i) => i.ghost).length,
    r = e.events.filter((i) => i.glide && i.glide.mode !== "none").length,
    a = e.events.reduce(
      (i, s) => Math.min(i, s.ratioFromRoot * Math.pow(2, s.octave)),
      Number.POSITIVE_INFINITY
    ),
    o = e.events.reduce((i, s) => Math.max(i, s.ratioFromRoot * Math.pow(2, s.octave)), 0);
  return {
    active: t,
    ghosts: n,
    glides: r,
    minRatio: Number.isFinite(a) ? a : 1,
    maxRatio: o || 1
  };
}
function ST(e, t, idx = 0) {
  const n = clampFiniteHi(e?.ratioFromRoot, pu, 32),
    r = clampFiniteHi(Math.round(e?.octave ?? 0), -5, 5);
  const id =
    typeof e?.id === "string" && e.id
      ? e.id
      : Do("ev", idx, Math.round(Number(e?.startStep || 0) * 100));
  const out = {
    ...(e || {}),
    id,
    startStep: clampFiniteHi(Number(e?.startStep), 0, Math.max(0, t - 0.001)),
    durationSteps: Bw(e?.durationSteps, t),
    ratioFromRoot: n,
    centsFromRoot: Uy(n) + r * 1200,
    octave: r,
    velocity: clampFiniteHi(e?.velocity ?? 0.78, 0, 1.5),
    accent: clampFiniteHi(e?.accent ?? 0.72, 0, 1.5)
  };
  if (typeof __XenTs_bassDawTools !== "undefined") {
    const cs = __XenTs_bassDawTools.cleanCutoffScale(out.cutoffScale);
    if (cs === undefined) delete out.cutoffScale;
    else out.cutoffScale = cs;
    const pr = __XenTs_bassDawTools.cleanProbability(out.probability);
    if (pr === undefined) delete out.probability;
    else out.probability = pr;
    const rt = __XenTs_bassDawTools.cleanRatchet(out.ratchet);
    if (rt === undefined) delete out.ratchet;
    else out.ratchet = rt;
  }
  if (out.glide && out.glide.mode !== "bend-up" && out.glide.mode !== "to-next") delete out.glide;
  return out;
}
function Pr(e) {
  const src = e && typeof e === "object" ? e : {};
  const t = Number(src.bars),
    n = FS(Number.isFinite(t) && t > 0 ? t : 1),
    r = Number(src.stepsPerBar),
    a = Math.max(1, Math.round(Number(src.stepCount) || SI)),
    o = TS(Number.isFinite(r) && r > 0 ? r : a / n || SI),
    i = Number(src.segmentCount),
    s = LS(Number.isFinite(i) && i > 0 ? i : Vle(src.segmentMarkers, n)),
    l = Math.max(1, n * o);
  const rawEv = Array.isArray(src.events) ? src.events : [];
  const seen = new Set();
  const events = rawEv
    .map((c, idx) => {
      const ev = ST(c, l, idx);
      if (seen.has(ev.id)) {
        let k = 1;
        while (seen.has(`${ev.id}_${k}`)) k++;
        ev.id = `${ev.id}_${k}`;
      }
      seen.add(ev.id);
      return ev;
    })
    .sort((c, d) => c.startStep - d.startStep || c.id.localeCompare(d.id));
  return {
    ...src,
    generatorMeta:
      src.generatorMeta && typeof src.generatorMeta === "object"
        ? src.generatorMeta
        : { kind: "manual", rootBinding: "live-step-root" },
    stepCount: l,
    bars: n,
    stepsPerBar: o,
    segmentCount: s,
    segmentMarkers: Wle(src.segmentMarkers, l, o, s),
    pitchSnapMode: zG(src.pitchSnapMode),
    pitchGuideKind: jG(src.pitchGuideKind),
    events
  };
}
function Kle(e, t, n = Date.now()) {
  const r = n.toString(36);
  return Pr({
    ...e,
    id: Do("bass-clip", "workcopy", r),
    name: `${e.name} Arbeitskopie`,
    events: e.events.map((a, o) => ({
      ...a,
      id: Do("workcopy", r, o),
      source: { ...a.source, generatorKind: "manual" }
    })),
    generatorMeta: {
      ...e.generatorMeta,
      kind: "manual",
      presetId: e.generatorMeta.presetId,
      style: e.generatorMeta.style,
      flavor: e.generatorMeta.flavor,
      rootBinding: _G(e.generatorMeta.rootBinding),
      timingKind: e.generatorMeta.timingKind,
      swing: e.generatorMeta.swing,
      noteLength: e.generatorMeta.noteLength,
      rootHz: e.generatorMeta.rootHz
    }
  });
}
function $le(e, t, n, r = e.segmentCount ?? ic) {
  const a = Pr(e),
    o = FS(t),
    i = TS(n),
    s = LS(r),
    l = o * i,
    c = l / Math.max(1, a.stepCount),
    d = s !== a.segmentCount;
  return Pr({
    ...a,
    bars: o,
    stepsPerBar: i,
    segmentCount: s,
    stepCount: l,
    segmentMarkers: d
      ? BS(o, i, s)
      : a.segmentMarkers
          .filter((p) => p.kind === "segment")
          .map((p) => ({ ...p, step: p.step * c })),
    events: a.events.map((p) => ({
      ...p,
      startStep: p.startStep * c,
      durationSteps: p.durationSteps * c
    })),
    generatorMeta: { ...a.generatorMeta, kind: "manual" }
  });
}
function Xle(e, t, n) {
  const r = Pr(e);
  return Pr({
    ...r,
    generatorMeta: { ...r.generatorMeta, kind: "manual" },
    segmentMarkers: r.segmentMarkers.map((a) => (a.id === t && !a.locked ? { ...a, step: n } : a))
  });
}
function Yle(e, t) {
  const n = Pr(e),
    r = {
      id: Do("seg", "manual", Date.now().toString(36), Math.round(t * 1e3)),
      step: clampFiniteHi(t, 0, Math.max(0, n.stepCount - 0.001)),
      kind: "segment"
    };
  return Pr({
    ...n,
    generatorMeta: { ...n.generatorMeta, kind: "manual" },
    segmentMarkers: [...n.segmentMarkers, r]
  });
}
function Jle(e, t) {
  const n = Pr(e),
    r = n.segmentMarkers.find((a) => a.id === t);
  return !r || r.locked
    ? n
    : Pr({
        ...n,
        generatorMeta: { ...n.generatorMeta, kind: "manual" },
        segmentMarkers: n.segmentMarkers.filter((a) => a.id !== t)
      });
}
function Zle(e, t, n) {
  return Pr({ ...e, pitchSnapMode: zG(t), pitchGuideKind: jG(n ?? e.pitchGuideKind) });
}
function ece(e) {
  let t = e >>> 0;
  return () => {
    t = (t + 1831565813) >>> 0;
    let n = t;
    return (
      (n = Math.imul(n ^ (n >>> 15), n | 1)),
      (n ^= n + Math.imul(n ^ (n >>> 7), n | 61)),
      ((n ^ (n >>> 14)) >>> 0) / 4294967296
    );
  };
}
function tce(e, t) {
  const n = t.reduce((a, o) => a + Math.max(0, o.weight), 0) || 1;
  let r = e() * n;
  for (const a of t) if (((r -= Math.max(0, a.weight)), r <= 0)) return a.value;
  return t[t.length - 1].value;
}
function nce(e, t = {}) {
  const n = Pr(e),
    r = Math.round(t.seed ?? Date.now() ^ Math.floor(Math.random() * 2147483647)),
    a = ece(r),
    o = t.character ?? "frei",
    i = n.segmentMarkers.map((x) => x.step).sort((x, A) => x - A),
    s = Array.from(new Set([0, ...i, n.stepCount].map((x) => Number(x.toFixed(3)))))
      .filter((x) => x >= 0 && x <= n.stepCount)
      .sort((x, A) => x - A),
    l = s
      .slice(0, -1)
      .map((x, A) => ({ start: x, end: s[A + 1] }))
      .filter((x) => x.end - x.start >= 0.25),
    c =
      o === "sparsam" ? 0.55 : o === "dicht" || o === "psy" ? 1.25 : o === "kick-nah" ? 0.85 : 0.95,
    d = clampFiniteHi(
      Math.round(Math.max(1, l.length * c + n.bars * (o === "dicht" ? 4 : 1.5))),
      1,
      Math.min(96, n.stepCount * 2)
    ),
    p =
      o === "psy"
        ? [1, 1, 1, 0.5, 1.5, 2]
        : o === "forge"
          ? [1, 16 / 15, 9 / 8, 6 / 5, 4 / 3, 3 / 2, 7 / 4, 2]
          : o === "kick-nah"
            ? [1, 1, 1, 0.5, 3 / 2, 2]
            : [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 3 / 2, 7 / 4, 2],
    f = o === "psy" ? 5 : o === "sparsam" ? 8 : o === "forge" ? 18 : 24,
    b = [],
    g = [],
    y = l.length ? l : [{ start: 0, end: n.stepCount }];
  for (let x = 0; x < d; x += 1) {
    const A = y[Math.floor(a() * y.length)] ?? y[0],
      M = tce(a, [
        { value: "anchor", weight: o === "kick-nah" ? 4 : 2 },
        { value: "answer", weight: o === "sparsam" ? 0.7 : 1.4 },
        { value: "ghost", weight: o === "dicht" || o === "psy" ? 2.2 : 0.9 },
        { value: "leap", weight: o === "forge" ? 1.5 : 0.8 }
      ]),
      v = M === "anchor" ? 0 : M === "answer" ? 0.42 : M === "ghost" ? 0.66 : a(),
      w = A.end - A.start;
    let R = A.start + w * (v * 0.65 + a() * 0.35);
    ((R = Math.round(R * 4) / 4),
      b.some((O) => Math.abs(O - R) < 0.24) && (R = clampFiniteHi(R + 0.5 + a() * 0.5, 0, n.stepCount - 0.1)),
      b.push(R));
    const k = p[Math.floor(a() * p.length)] ?? 1,
      I = M === "anchor" ? -0.3 : M === "answer" ? 0.2 : a() * 2 - 1,
      E = (a() * 2 - 1 + I) * f,
      F = clampFiniteHi(k * tM(E), pu, 32),
      L = M === "ghost" || (o === "psy" && a() > 0.72),
      B = clampFiniteHi(
        M === "anchor" ? 0.75 + a() * 1.5 : L ? 0.18 + a() * 0.55 : 0.35 + a() * 1.1,
        yI,
        Math.max(1, w)
      );
    g.push(
      ST(
        {
          id: Do("rand", r, x, Math.round(R * 100)),
          startStep: R,
          durationSteps: B,
          ratioFromRoot: F,
          octave: k < 0.75 ? -1 : 0,
          velocity: L ? 0.34 + a() * 0.26 : 0.62 + a() * 0.42,
          accent: L ? 0.32 + a() * 0.24 : 0.62 + a() * 0.46,
          ghost: L,
          glide: (o === "psy" || o === "forge") && a() > 0.76 ? { mode: "bend-up" } : void 0,
          source: {
            generatorKind: "manual",
            originalPitchKind: "ratio",
            presetId: "randomized",
            style: o
          }
        },
        n.stepCount
      )
    );
  }
  return Pr({
    ...n,
    id: Do("bass-clip", "workcopy", "random", r.toString(36)),
    name: `${n.name.replace(/ · Zufall \d+$/, "")} · Zufall ${String(r >>> 0).slice(-4)}`,
    events: g,
    generatorMeta: { ...n.generatorMeta, kind: "manual", seed: r, style: o, presetId: "randomized" }
  });
}
function rce(e, t, n) {
  return Pr({
    ...e,
    generatorMeta: {
      ...e.generatorMeta,
      kind: "manual",
      rootBinding: _G(t),
      rootHz: Number.isFinite(n ?? NaN) && (n ?? 0) > 0 ? n : e.generatorMeta.rootHz
    }
  });
}
function ace(e, t) {
  const n = t?.ratioFromRoot ?? e.events[0]?.ratioFromRoot ?? 1,
    r = ST(
      {
        id: Do("manual", Date.now().toString(36), Math.floor(Math.random() * 1e6).toString(36)),
        startStep: t?.startStep ?? 0,
        durationSteps: Bw(t?.durationSteps ?? 1, e.stepCount),
        ratioFromRoot: clampFiniteHi(n, pu, 32),
        octave: t?.octave ?? 0,
        velocity: t?.velocity ?? 0.78,
        accent: t?.accent ?? 0.72,
        ghost: t?.ghost,
        tie: t?.tie,
        glide: t?.glide,
        source: { generatorKind: "manual", originalPitchKind: "ratio" }
      },
      e.stepCount
    );
  return Pr({
    ...e,
    generatorMeta: { ...e.generatorMeta, kind: "manual" },
    events: [...e.events, r]
  });
}
function oce(e, t) {
  if (!t) return Pr(e);
  const n = e.events.filter((r) => r.id !== t);
  return Pr({ ...e, generatorMeta: { ...e.generatorMeta, kind: "manual" }, events: n });
}
function ice(e, t, n) {
  return Pr({ ...e, events: e.events.map((r) => (r.id === t ? { ...r, ...n } : r)) });
}
function sce(e, t, n) {
  const r = e.generatorMeta.timingKind ?? (e.generatorMeta.flavor ? "rhythmforge" : "straight");
  if (r === "rhythmforge") {
    const o = (clampFiniteHi(e.generatorMeta.swing ?? 0.5, 0, 1) - 0.5) * 0.032,
      s = Math.floor((t / Math.max(1, e.stepsPerBar)) * 16) % 2 === 1 ? o : -o * 0.3;
    return Math.max(0, n + s);
  }
  if (r === "psybass") {
    const o = clampFiniteHi(e.generatorMeta.swing ?? 0, 0, 1) * 0.028,
      s = Math.floor((t / Math.max(1, e.stepsPerBar)) * 16) % 2 === 1 ? o : -o * 0.18;
    return Math.max(0, n + s);
  }
  return n;
}
function lce(e) {
  const { clip: t, step: n, time: r, rootHz: a, bassLevel: o, quantizeBpm: i, playBassNote: s } = e,
    l = e.normalized ? t : Pr(t),
    d = Math.max(1, l.bars * 16),
    p = ((n % d) + d) % d,
    f = (p / d) * l.stepCount,
    b = ((p + 1) / d) * l.stepCount,
    g = Math.max(1e-4, b - f),
    y = 60 / Math.max(40, i) / 4;
  const round = Math.floor(n / d),
    root = Number.isFinite(a) && a > 0 ? a : (l.generatorMeta.rootHz ?? 49);
  const bd = typeof __XenTs_bassDawTools !== "undefined" ? __XenTs_bassDawTools : null;
  const voices = [];
  l.events.forEach((x) => {
    const A = ((x.startStep % l.stepCount) + l.stepCount) % l.stepCount;
    if (!(p === d - 1 ? A >= f && A < l.stepCount : A >= f && A < b)) return;
    if (bd && !bd.shouldTriggerBassEvent(x.probability, x.id, round)) return;
    const v = clampFiniteHi((A - f) / g, 0, 0.999) * y,
      w = sce(l, A, r + v),
      R = HG(x, root),
      k = y * (d / l.stepCount) * Bw(x.durationSteps, l.stepCount),
      I = o * clampFiniteHi(x.velocity ?? 1, 0, 1.5);
    const glideMode = x.glide?.mode || "none";
    const glideTargetHz =
      glideMode === "to-next" && bd
        ? bd.resolveBassGlideTargetHz(l.events, x, l.stepCount, root)
        : null;
    const hits =
      bd && x.ratchet > 1
        ? bd.expandBassEventRatchets(k, x.ratchet)
        : [{ offsetSec: 0, durationSec: k, velocityScale: 1, index: 0, count: 1 }];
    for (const hit of hits) {
      const last = hit.index === hits.length - 1;
      voices.push(
        s(w + hit.offsetSec, R, I * hit.velocityScale, hit.durationSec, x.accent, {
          glideToNext: glideMode !== "none" && last,
          ...(last && glideTargetHz ? { glideTargetHz } : {}),
          ...(Number.isFinite(x.cutoffScale) ? { cutoffScale: x.cutoffScale } : {}),
          ghost: x.ghost
        })
      );
    }
  });
  return voices;
}
/* BASS-DAW-01 / BASS-DAW-02: Pro-DAW Piano Roll with live playing note-block glow, beat ruler, multi-select, marquee lasso, switchable automation lanes & single-row DAW toolbar. */
function cce({
  clip: e,
  editable: t = !1,
  selectedEventId: n = "",
  selectedEventIds: selIds = null,
  onSelectEvent: r,
  onSelectEvents: setSelIds,
  onPatchEvent: a,
  onBatchPatchEvents: batchPatch,
  onBeginEventEdit: o,
  onCreateEvent: i,
  onPatchSegment: s,
  onBeginSegmentEdit: l,
  onDawTransform: dawTransform,
  bassActive: liveActive = !1,
  previewActive = !1,
  canUndo = !1,
  canRedo = !1,
  onUndo,
  onRedo
}) {
  const c = Ule(e),
    d = P.useRef(null),
    playheadRef = P.useRef(null),
    liveDotRef = P.useRef(null),
    dragRef = P.useRef(null),
    latestRef = P.useRef(null);
  const [laneMode, setLaneMode] = P.useState("velocity");
  const [qGrid, setQGrid] = P.useState("1/16");
  const [qStrength, setQStrength] = P.useState(1);
  const [marquee, setMarquee] = P.useState(null);
  const selectedSet = P.useMemo(() => {
    const out = new Set(selIds || []);
    if (n && !out.size) out.add(n);
    return out;
  }, [selIds, n]);
  const widthRef = P.useRef(0),
    domListsRef = P.useRef({ blocks: [], bars: [] });
  const refreshBassPlayheadDom = P.useCallback(() => {
    const cv = d.current;
    if (!cv) {
      domListsRef.current = { blocks: [], bars: [] };
      widthRef.current = 0;
      return;
    }
    widthRef.current = cv.clientWidth || cv.getBoundingClientRect().width || 0;
    const blocks = [],
      bars = [];
    for (const blk of cv.querySelectorAll("[data-bass-event-block]")) {
      blocks.push({
        el: blk,
        start: Number(blk.dataset.bassStart),
        end: Number(blk.dataset.bassEnd),
        id: blk.dataset.bassId || ""
      });
    }
    for (const bar of cv.querySelectorAll("[data-bass-velocity-bar]")) {
      bars.push({ el: bar, id: bar.dataset.bassVelocityBar || "" });
    }
    domListsRef.current = { blocks, bars };
  }, []);
  P.useEffect(() => {
    refreshBassPlayheadDom();
    const cv = d.current;
    if (!cv) return;
    const onResize = () => {
      widthRef.current = cv.clientWidth || cv.getBoundingClientRect().width || 0;
    };
    let ro = null;
    if (typeof ResizeObserver === "function" && cv instanceof Element) {
      ro = new ResizeObserver(onResize);
      ro.observe(cv);
    }
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [refreshBassPlayheadDom, e.events, laneMode]);
  P.useEffect(() => {
    const clearVisuals = () => {
      const phEl = playheadRef.current;
      if (phEl) {
        phEl.style.display = "none";
        phEl.dataset.active = "false";
      }
      const dot = liveDotRef.current;
      if (dot) dot.dataset.active = "false";
      for (const b of domListsRef.current.blocks)
        if (b.el.dataset.playing === "true") b.el.dataset.playing = "false";
      for (const b of domListsRef.current.bars)
        if (b.el.dataset.playing === "true") b.el.dataset.playing = "false";
    };
    if (!liveActive && !previewActive) {
      clearVisuals();
      return;
    }
    refreshBassPlayheadDom();
    let raf = 0;
    const playingIds = new Set();
    const tick = (rafTs) => {
      const phEl = playheadRef.current,
        dot = liveDotRef.current;
      const ph = globalThis.__XenBassPlayhead;
      const vc = globalThis.__XenVisualClock;
      const nowPerf = Number.isFinite(rafTs) ? rafTs : performance.now();
      const readTime = (ctx) =>
        vc && typeof vc.smoothTime === "function"
          ? vc.smoothTime(ctx, nowPerf, { audible: true })
          : ctx.currentTime;
      const totalSteps = Math.max(1, e.stepCount || 16);
      const total16 = Math.max(1, (e.bars || ph?.bars || 1) * 16);
      let posSteps = null,
        frac = null;
      if (ph && ph.source === "preview" && Number.isFinite(ph.perfStartMs)) {
        const stepSec = 60 / Math.max(40, ph.bpm || 120) / 4;
        const elapsedSec = (nowPerf - ph.perfStartMs) / 1000;
        const loopSec = Math.max(0.05, ph.loopSec || total16 * stepSec);
        if (elapsedSec >= 0 && elapsedSec <= loopSec + 0.2) {
          frac = (elapsedSec % loopSec) / loopSec;
          posSteps = frac * totalSteps;
        }
      } else if (liveActive) {
        const freshLive =
          ph &&
          ph.source === "live" &&
          ph.ctx &&
          ph.ctx.state === "running" &&
          Number.isFinite(ph.time) &&
          (!Number.isFinite(ph.updatedAt) || nowPerf - ph.updatedAt < 3500);
        if (freshLive) {
          const bpm = Math.max(40, ph.bpm || 120);
          const stepSec = 60 / bpm / 4;
          const attSec =
            typeof __XenAttackLanes !== "undefined" && __XenAttackLanes.seconds
              ? __XenAttackLanes.seconds("bass", bpm)
              : 0;
          const tNow = readTime(ph.ctx) - attSec;
          const elapsed =
            typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mapped?.()
              ? (__XenLiveTempo.beatAt(tNow) - __XenLiveTempo.beatAt(ph.time)) * 4
              : (tNow - ph.time) / stepSec;
          /* Scheduler pre-fills 6..25 steps ahead (lookahead + pressure protection + ATT), so elapsed is routinely negative. */
          if (Number.isFinite(elapsed) && elapsed >= -64 && elapsed <= total16 + 64) {
            const pos16 = (((ph.step + elapsed) % total16) + total16) % total16;
            frac = pos16 / total16;
            posSteps = frac * totalSteps;
          }
        } else if (
          typeof __mlSharedDrumMachine !== "undefined" &&
          __mlSharedDrumMachine.mainPowerOn &&
          typeof __f53ActiveLiveDrumMachine !== "undefined" &&
          __f53ActiveLiveDrumMachine?.__visualClock?.state === "running"
        ) {
          /* Same read-only live-room clock witness used by the Drum Machine (LIVE-GUARD-01). */
          const ctx = __f53ActiveLiveDrumMachine.__visualClock;
          const bpm = Math.max(40, Number(__mlSharedDrumMachine.snapshot?.bpm) || 120);
          const stepSec = 60 / bpm / 4;
          const attSec =
            typeof __XenAttackLanes !== "undefined" && __XenAttackLanes.seconds
              ? __XenAttackLanes.seconds("bass", bpm)
              : 0;
          const tNow = readTime(ctx) - attSec;
          const absStep =
            typeof __XenLiveTempo !== "undefined" && __XenLiveTempo.mapped?.()
              ? __XenLiveTempo.beatAt(tNow) * 4
              : (tNow - GPe) / stepSec;
          if (Number.isFinite(absStep) && absStep >= -1) {
            const pos16 = ((Math.max(0, absStep) % total16) + total16) % total16;
            frac = pos16 / total16;
            posSteps = frac * totalSteps;
          }
        }
      }
      if (posSteps !== null && frac !== null) {
        if (phEl) {
          if (phEl.style.display !== "block") phEl.style.display = "block";
          if (phEl.dataset.active !== "true") phEl.dataset.active = "true";
          const w =
            widthRef.current || (d.current ? (widthRef.current = d.current.clientWidth || 0) : 0);
          if (w > 0) {
            const px = vc && typeof vc.snapPx === "function" ? vc.snapPx(frac * w) : frac * w;
            phEl.style.transform = `translate3d(${px}px,0,0)`;
          } else {
            phEl.style.left = `${(frac * 100).toFixed(3)}%`;
          }
        }
        if (dot && dot.dataset.active !== "true") dot.dataset.active = "true";
        const { blocks, bars } = domListsRef.current;
        if (blocks.length || bars.length) {
          playingIds.clear();
          for (let i = 0; i < blocks.length; i++) {
            const blk = blocks[i];
            const hit =
              Number.isFinite(blk.start) &&
              Number.isFinite(blk.end) &&
              ((posSteps >= blk.start && posSteps < blk.end) ||
                (blk.end > totalSteps && posSteps < blk.end - totalSteps));
            const next = hit ? "true" : "false";
            if (blk.el.dataset.playing !== next) blk.el.dataset.playing = next;
            if (hit && blk.id) playingIds.add(blk.id);
          }
          for (let i = 0; i < bars.length; i++) {
            const bar = bars[i];
            const next = playingIds.has(bar.id) ? "true" : "false";
            if (bar.el.dataset.playing !== next) bar.el.dataset.playing = next;
          }
        }
      } else {
        clearVisuals();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearVisuals();
    };
  }, [liveActive, previewActive, e.bars, e.stepCount, refreshBassPlayheadDom]);
  const __LANE = 44 /* BASS-UI-01: velocity / automation lane (px) */,
    A = e.events
      .map((_) => _.ratioFromRoot * Math.pow(2, _.octave))
      .filter((_) => Number.isFinite(_) && _ > 0),
    M = Math.min(0.5, ...(A.length ? A : [1])),
    v = Math.max(2, ...(A.length ? A : [1])),
    w = Math.log2(Math.max(0.0625, M * 0.82)),
    R = Math.log2(Math.max(0.125, v * 1.18)),
    k = Math.max(0.2, R - w),
    I = [0.25, 0.5, 1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 3 / 2, 7 / 4, 2, 3, 4].filter(
      (_) => _ >= M * 0.74 && _ <= v * 1.34
    ),
    __labC = [null],
    __lab = () =>
      (__labC[0] ??= (() => {
        const keep = [];
        for (const q of [1, 2, 0.5, 1.5, 4 / 3, 1.25, 1.2, 1.75, 1.125, 16 / 15, 3, 4, 0.25]) {
          if (!I.includes(q)) continue;
          const pq = E(q);
          if (keep.every((z) => Math.abs(E(z) - pq) >= 6)) keep.push(q);
        }
        return new Set(keep);
      })()),
    __frac = (q) =>
      ({
        1: "Root",
        2: "2/1",
        0.5: "1/2",
        1.5: "3/2",
        1.25: "5/4",
        1.2: "6/5",
        1.75: "7/4",
        1.125: "9/8",
        3: "3/1",
        4: "4/1",
        0.25: "1/4"
      })[q] ??
      (Math.abs(q - 4 / 3) < 1e-9 ? "4/3" : Math.abs(q - 16 / 15) < 1e-9 ? "16/15" : q.toFixed(3)),
    E = (_) => 100 - ((Math.log2(Math.max(0.0625, _)) - w) / k) * 100,
    F = (_) => {
      const G = d.current?.getBoundingClientRect();
      if (!G) return 1;
      const j = Math.max(1, G.height - __LANE),
        W = 1 - Math.max(0, Math.min(j, _ - G.top)) / j;
      return Math.pow(2, w + W * k);
    },
    L = (_) => {
      const G = d.current?.getBoundingClientRect();
      return G
        ? (Math.max(0, Math.min(G.width, _ - G.left)) / Math.max(1, G.width)) * e.stepCount
        : 0;
    },
    B = (_) => Math.max(0, Math.min(e.stepCount - 0.1, Math.round((L(_) - 0.5) * 4) / 4));
  const laneRead = (ev) => {
    if (laneMode === "accent")
      return Math.max(0.05, Math.min(1, (Number.isFinite(ev.accent) ? ev.accent : 0.72) / 1.5));
    if (laneMode === "cutoff") {
      const cVal = Number.isFinite(ev.cutoffScale) ? ev.cutoffScale : 1;
      return Math.max(
        0.05,
        Math.min(1, (Math.log2(cVal) - Math.log2(0.35)) / (Math.log2(2.4) - Math.log2(0.35)))
      );
    }
    if (laneMode === "prob")
      return Math.max(0.05, Math.min(1, Number.isFinite(ev.probability) ? ev.probability : 1));
    if (laneMode === "ratchet")
      return Math.max(0.2, Math.min(1, (Number.isFinite(ev.ratchet) ? ev.ratchet : 1) / 4));
    return Math.max(0.05, Math.min(1, Number.isFinite(ev.velocity) ? ev.velocity : 0.78));
  };
  const lanePatch = (id, norm) => {
    if (laneMode === "accent") {
      a?.(
        id,
        { accent: Math.round(Math.max(0.05, Math.min(1.5, norm * 1.5)) * 100) / 100 },
        { history: !1 }
      );
      return;
    }
    if (laneMode === "cutoff") {
      const ratio = Math.pow(2, Math.log2(0.35) + norm * (Math.log2(2.4) - Math.log2(0.35)));
      a?.(id, { cutoffScale: Math.round(ratio * 100) / 100 }, { history: !1 });
      return;
    }
    if (laneMode === "prob") {
      const pr = norm >= 0.97 ? 1 : Math.round(Math.max(0.05, Math.min(0.99, norm)) * 100) / 100;
      a?.(id, { probability: pr }, { history: !1 });
      return;
    }
    if (laneMode === "ratchet") {
      const rt = Math.max(1, Math.min(4, Math.round(norm * 4)));
      a?.(id, { ratchet: rt }, { history: !1 });
      return;
    }
    a?.(
      id,
      { velocity: Math.round(Math.max(0.05, Math.min(1, norm)) * 100) / 100 },
      { history: !1 }
    );
  };
  const laneTitle = (ev) => {
    if (laneMode === "accent") return `Accent ${Math.round((ev.accent ?? 0.72) * 100)} %`;
    if (laneMode === "cutoff") return `Cutoff ${(ev.cutoffScale ?? 1).toFixed(2)}×`;
    if (laneMode === "prob") return `Probability ${Math.round((ev.probability ?? 1) * 100)} %`;
    if (laneMode === "ratchet") return `Ratchet ${ev.ratchet ?? 1}×`;
    return `Velocity ${Math.round((ev.velocity ?? 0.78) * 100)} %`;
  };
  latestRef.current = {
    e,
    t,
    n,
    r,
    setSelIds,
    a,
    batchPatch,
    o,
    s,
    l,
    selectedSet,
    E,
    L,
    __LANE,
    lanePatch
  };
  const captureCanvas = (pid) => {
    try {
      d.current?.setPointerCapture?.(pid);
    } catch {}
  };
  P.useEffect(() => {
    const endDrag = (ev) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (
        ev &&
        drag.pointerId !== void 0 &&
        ev.pointerId !== void 0 &&
        ev.pointerId !== drag.pointerId
      )
        return;
      dragRef.current = null;
      try {
        if (drag.pointerId !== void 0 && d.current?.hasPointerCapture?.(drag.pointerId))
          d.current.releasePointerCapture(drag.pointerId);
      } catch {}
      const cur = latestRef.current;
      if (drag.kind === "marquee") {
        if (!drag.active && !drag.additive) cur?.setSelIds?.(new Set(cur.n ? [cur.n] : []));
        setMarquee(null);
      } else if (drag.kind === "move" && drag.multi && !drag.moved) {
        cur?.setSelIds?.(new Set([drag.id]));
      }
    };
    const onMove = (ev) => {
      const drag = dragRef.current;
      if (!drag) return;
      if (drag.pointerId !== void 0 && ev.pointerId !== void 0 && ev.pointerId !== drag.pointerId)
        return;
      if (ev.pointerType === "mouse" && ev.buttons === 0) {
        endDrag(ev);
        return;
      }
      const cur = latestRef.current;
      if (!cur || !cur.t) return;
      if (drag.kind === "vel") {
        ev.preventDefault();
        const G = d.current?.getBoundingClientRect();
        if (G) {
          const top = G.bottom - cur.__LANE + 4,
            val = Math.max(0.05, Math.min(1, 1 - (ev.clientY - top) / (cur.__LANE - 8)));
          cur.lanePatch(drag.id, val);
        }
        return;
      }
      if (drag.kind === "seg") {
        ev.preventDefault();
        if (!drag.moved) {
          drag.moved = !0;
          cur.l?.();
        }
        cur.s?.(drag.id, cur.L(ev.clientX), { history: !1 });
        return;
      }
      if (drag.kind === "length") {
        ev.preventDefault();
        if (!drag.moved) {
          if (Math.hypot(ev.clientX - drag.downX, ev.clientY - drag.downY) < 2) return;
          drag.moved = !0;
          cur.o?.();
        }
        const dxSteps = ((ev.clientX - drag.downX) / drag.downWidth) * drag.downStepCount;
        const nextDur = Math.max(
          0.1,
          Math.min(cur.e.stepCount - drag.origStartStep, drag.origDuration + dxSteps)
        );
        cur.a?.(drag.id, { durationSteps: nextDur }, { history: !1 });
        return;
      }
      if (drag.kind === "move") {
        ev.preventDefault();
        if (!drag.moved) {
          if (Math.hypot(ev.clientX - drag.downX, ev.clientY - drag.downY) < 2) return;
          drag.moved = !0;
          cur.o?.();
        }
        const dxSteps = ((ev.clientX - drag.downX) / drag.downWidth) * drag.downStepCount;
        const dyLog2 = -((ev.clientY - drag.downY) / drag.pitchH) * drag.downK;
        const ratioMul = Math.pow(2, dyLog2);
        if (drag.multi && drag.items && drag.items.length > 1 && cur.batchPatch) {
          const patches = {};
          for (const item of drag.items) {
            const nextStep = Math.max(
              0,
              Math.min(cur.e.stepCount - 0.1, Math.round((item.startStep + dxSteps) * 4) / 4)
            );
            const snapped = Qle(
              Math.max(0.03125, Math.min(32, item.effRatio * ratioMul)),
              cur.e.pitchSnapMode ?? "magnet",
              cur.e.pitchGuideKind ?? "ji"
            );
            patches[item.id] = {
              startStep: nextStep,
              ratioFromRoot: snapped.ratioFromRoot,
              snapHint: snapped.snapHint,
              octave: 0
            };
          }
          cur.batchPatch(patches, { history: !1 });
          return;
        }
        const nextStep = Math.max(
          0,
          Math.min(cur.e.stepCount - 0.1, Math.round((drag.origStartStep + dxSteps) * 4) / 4)
        );
        const snapped = Qle(
          Math.max(0.03125, Math.min(32, drag.origEffRatio * ratioMul)),
          cur.e.pitchSnapMode ?? "magnet",
          cur.e.pitchGuideKind ?? "ji"
        );
        cur.a?.(
          drag.id,
          {
            startStep: nextStep,
            ratioFromRoot: snapped.ratioFromRoot,
            snapHint: snapped.snapHint,
            octave: 0
          },
          { history: !1 }
        );
        return;
      }
      if (drag.kind === "marquee") {
        const rect = d.current?.getBoundingClientRect();
        if (!rect) return;
        const mx = Math.max(0, Math.min(rect.width, ev.clientX - rect.left)),
          my = Math.max(0, Math.min(rect.height - cur.__LANE, ev.clientY - rect.top));
        drag.x = mx;
        drag.y = my;
        if (!drag.active && Math.hypot(mx - drag.startX, my - drag.startY) >= 6) drag.active = !0;
        if (drag.active) {
          ev.preventDefault();
          const left = Math.min(drag.startX, mx),
            right = Math.max(drag.startX, mx),
            top = Math.min(drag.startY, my),
            bottom = Math.max(drag.startY, my);
          setMarquee({ left, top, width: right - left, height: bottom - top });
          const pitchH = Math.max(1, rect.height - cur.__LANE);
          const hits = new Set(drag.additive ? drag.baseSel : []);
          for (const evItem of cur.e.events) {
            const ex = (evItem.startStep / cur.e.stepCount) * rect.width,
              ew = Math.max(6, (evItem.durationSteps / cur.e.stepCount) * rect.width);
            const eff = evItem.ratioFromRoot * Math.pow(2, evItem.octave),
              ey = (Math.max(2, Math.min(92, cur.E(eff) - 3)) / 100) * pitchH;
            if (ex + ew >= left && ex <= right && ey + 18 >= top && ey <= bottom)
              hits.add(evItem.id);
          }
          cur.setSelIds?.(hits);
          if (hits.size) cur.r?.([...hits][0]);
        }
      }
    };
    window.addEventListener("pointermove", onMove, { passive: !1 });
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    window.addEventListener("blur", endDrag);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
      window.removeEventListener("blur", endDrag);
    };
  }, []);
  const T =
    e.generatorMeta.kind === "rhythmforge"
      ? "RhythmForge"
      : e.generatorMeta.kind === "psybass"
        ? "PsyBass"
        : e.generatorMeta.kind === "classic"
          ? "Classic"
          : "Working Copy";
  const laneOptions = [
    ["velocity", "Vel"],
    ["accent", "Acc"],
    ["cutoff", "Cut"],
    ["prob", "Prob"],
    ["ratchet", "Ratch"]
  ];
  const beatDivs = Math.max(1, Math.min(64, e.bars * 4));
  const laneBarColor = (sel) => {
    if (sel) return "rgba(253,230,138,.92)";
    if (laneMode === "cutoff") return "rgba(56,189,248,.75)";
    if (laneMode === "prob") return "rgba(52,211,153,.75)";
    if (laneMode === "ratchet") return "rgba(251,146,60,.82)";
    if (laneMode === "accent") return "rgba(244,114,182,.78)";
    return "rgba(240,171,252,.65)";
  };
  return u.jsxs("div", {
    className: "rounded border border-cyan-900/45 bg-cyan-950/10 p-3",
    children: [
      u.jsxs("div", {
        className: "mb-2 flex flex-wrap items-center justify-between gap-2",
        children: [
          u.jsxs("div", {
            className: "flex min-w-0 items-center gap-2.5",
            children: [
              u.jsx("span", {
                ref: liveDotRef,
                className: "xen-bass-live-dot",
                "data-bass-live-dot": "true",
                "data-active": "false",
                title: "Bass playback activity"
              }),
              u.jsxs("div", {
                className: "min-w-0",
                children: [
                  u.jsxs("div", {
                    className: "flex items-center gap-2",
                    children: [
                      u.jsx("span", {
                        className: "text-[10px] uppercase tracking-[0.22em] text-cyan-200/70",
                        children: "Bass Body"
                      }),
                      u.jsx("span", {
                        className: "text-sm font-semibold text-cyan-50 truncate",
                        children: e.name
                      })
                    ]
                  }),
                  u.jsxs("div", {
                    className: "text-[10px] text-cyan-100/55",
                    children: [
                      c.active,
                      " Notes · ",
                      e.bars,
                      " Bar",
                      e.bars === 1 ? "" : "s",
                      " · ",
                      e.stepsPerBar,
                      "/Bar · ",
                      e.segmentCount,
                      " Seg"
                    ]
                  })
                ]
              })
            ]
          }),
          u.jsxs("div", {
            className: "flex shrink-0 items-center gap-1.5",
            children: [
              onUndo
                ? u.jsx("button", {
                    type: "button",
                    disabled: !canUndo,
                    onClick: onUndo,
                    title: "Undo (Ctrl+Z)",
                    className:
                      "rounded border border-cyan-900/60 bg-black/35 px-2 py-1 text-[10px] text-cyan-100/85 hover:bg-cyan-950/40 disabled:opacity-35",
                    children: "↶ Undo"
                  })
                : null,
              onRedo
                ? u.jsx("button", {
                    type: "button",
                    disabled: !canRedo,
                    onClick: onRedo,
                    title: "Redo (Ctrl+Y)",
                    className:
                      "rounded border border-cyan-900/60 bg-black/35 px-2 py-1 text-[10px] text-cyan-100/85 hover:bg-cyan-950/40 disabled:opacity-35",
                    children: "↷ Redo"
                  })
                : null,
              u.jsx("div", {
                className:
                  "rounded border border-cyan-900/60 bg-black/30 px-2 py-1 text-[10px] uppercase tracking-widest text-cyan-100/70",
                children: T
              })
            ]
          })
        ]
      }),
      u.jsxs("div", {
        ref: d,
        "data-bass-body-canvas": "true",
        draggable: !1,
        onDragStart: (ev) => ev.preventDefault(),
        className: `relative h-[clamp(260px,43dvh,560px)] select-none overflow-hidden rounded border border-cyan-900/45 bg-black/50 ${t ? "cursor-crosshair" : ""}`,
        style: { touchAction: "none" },
        onPointerDown: (_) => {
          if (
            !t ||
            (_.pointerType === "mouse" && _.button !== 0) ||
            _.target.closest("[data-bass-event-block]") ||
            _.target.closest("[data-bass-velocity-lane]") ||
            _.target.closest("button")
          )
            return;
          const rect = d.current?.getBoundingClientRect();
          if (!rect) return;
          const startX = _.clientX - rect.left,
            startY = _.clientY - rect.top;
          captureCanvas(_.pointerId);
          dragRef.current = {
            kind: "marquee",
            pointerId: _.pointerId,
            startX,
            startY,
            x: startX,
            y: startY,
            active: !1,
            additive: _.shiftKey,
            baseSel: [...selectedSet]
          };
        },
        onDoubleClick: (_) => {
          !t ||
            !i ||
            _.target.closest("[data-bass-event-block]") ||
            _.target.closest("[data-bass-velocity-lane]") ||
            (_.preventDefault(),
            i({
              startStep: B(_.clientX),
              ratioFromRoot: F(_.clientY),
              octave: 0,
              durationSteps: 0.9,
              velocity: 0.78,
              accent: 0.72
            }));
        },
        children: [
          Array.from({ length: beatDivs }).map((_, idx) =>
            u.jsx(
              "div",
              {
                className: "pointer-events-none absolute top-0",
                style: {
                  left: `${(idx / beatDivs) * 100}%`,
                  width: `${100 / beatDivs}%`,
                  bottom: __LANE,
                  background: idx % 2 === 1 ? "rgba(34,211,238,.028)" : "transparent"
                }
              },
              `beat-bg-${idx}`
            )
          ),
          Array.from({ length: e.stepCount + 1 }).map((_, G) =>
            u.jsx(
              "div",
              {
                className:
                  "pointer-events-none absolute bottom-0 top-0 border-l border-cyan-900/25",
                style: { left: `${(G / e.stepCount) * 100}%` }
              },
              `grid-${G}`
            )
          ),
          Array.from({ length: beatDivs }).map((_, idx) => {
            const show = beatDivs <= 16 || idx % 4 === 0;
            if (!show) return null;
            const barNum = Math.floor(idx / 4) + 1,
              beatNum = (idx % 4) + 1;
            const lbl =
              e.bars > 1
                ? beatNum === 1
                  ? `Bar ${barNum}`
                  : `${barNum}.${beatNum}`
                : `${beatNum}`;
            return u.jsx(
              "span",
              {
                className: "xen-bass-ruler-tick",
                style: { left: `calc(${(idx / beatDivs) * 100}% + 4px)` },
                children: lbl
              },
              `ruler-${idx}`
            );
          }),
          e.segmentMarkers.map((_) => {
            const G = `${(_.step / e.stepCount) * 100}%`;
            return _.kind === "bar"
              ? u.jsx(
                  "div",
                  {
                    className:
                      "pointer-events-none absolute bottom-0 top-0 border-l border-fuchsia-300/45",
                    style: { left: G },
                    title: "Bar boundary"
                  },
                  _.id
                )
              : u.jsx(
                  "div",
                  {
                    className:
                      "pointer-events-none absolute bottom-0 top-0 border-l border-amber-200/40",
                    style: { left: G },
                    children: u.jsx("button", {
                      type: "button",
                      disabled: !t,
                      title: `Bar segment ${_.step.toFixed(2)}`,
                      onPointerDown: (j) => {
                        if (!t || (j.pointerType === "mouse" && j.button !== 0)) return;
                        j.preventDefault();
                        j.stopPropagation();
                        captureCanvas(j.pointerId);
                        dragRef.current = {
                          kind: "seg",
                          pointerId: j.pointerId,
                          id: _.id,
                          moved: !1
                        };
                      },
                      className:
                        "pointer-events-auto absolute -top-0.5 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[5px] border-t-[8px] border-x-transparent border-t-amber-200/85 disabled:cursor-default disabled:opacity-35"
                    })
                  },
                  _.id
                );
          }),
          I.map((_) => {
            const G = Math.max(4, Math.min(96, E(_)));
            return u.jsx(
              "div",
              {
                className:
                  "pointer-events-none absolute left-0 right-0 border-t border-cyan-700/20",
                style: {
                  top: `calc((100% - ${__LANE}px) * ${G / 100})`,
                  ...(_ === 1 ? { borderTopColor: "rgba(34,211,238,.4)" } : {})
                },
                children: __lab().has(_)
                  ? u.jsx("span", {
                      "data-bass-ratio-label": __frac(_),
                      className:
                        "pointer-events-none absolute right-1 -translate-y-1/2 rounded bg-black/70 px-1 text-[9px] text-cyan-100/55",
                      children: __frac(_)
                    })
                  : null
              },
              `ratio-${_}`
            );
          }),
          u.jsx("div", {
            ref: playheadRef,
            className: "xen-bass-playhead",
            "data-bass-playhead": "true",
            "data-active": "false",
            style: { display: "none", left: "0%" }
          }),
          marquee
            ? u.jsx("div", {
                className: "xen-bass-marquee",
                "data-bass-marquee": "true",
                style: {
                  left: marquee.left,
                  top: marquee.top,
                  width: marquee.width,
                  height: marquee.height
                }
              })
            : null,
          u.jsxs("div", {
            "data-bass-velocity-lane": "true",
            "data-bass-lane-mode": laneMode,
            title: t ? "Automation lane: drag a bar up or down" : "Automation lane",
            className: "absolute bottom-0 left-0 right-0",
            style: {
              height: __LANE,
              borderTop: "1px solid rgba(112,26,117,.45)",
              background: "rgba(74,4,78,.18)"
            },
            children: [
              Array.from({ length: e.stepCount }).map((_, G) =>
                u.jsx(
                  "span",
                  {
                    className: "pointer-events-none absolute",
                    style: {
                      left: `${((G + 0.5) / e.stepCount) * 100}%`,
                      top: 3,
                      height: 5,
                      width: 1,
                      background: "rgba(240,171,252,.25)"
                    }
                  },
                  `tick-${G}`
                )
              ),
              u.jsx("span", {
                className: "pointer-events-none absolute",
                style: {
                  right: 6,
                  top: 2,
                  fontSize: 8,
                  letterSpacing: ".16em",
                  textTransform: "uppercase",
                  color: "rgba(245,208,254,.45)"
                },
                children: laneOptions.find(([m]) => m === laneMode)?.[1] || "Vel"
              }),
              ...e.events.map((_) => {
                const val = laneRead(_),
                  U = selectedSet.has(_.id) || _.id === n;
                return u.jsx(
                  "span",
                  {
                    "data-bass-velocity-bar": _.id,
                    "data-playing": "false",
                    title: laneTitle(_),
                    onPointerDown: (H) => {
                      if (!t || !a || (H.pointerType === "mouse" && H.button !== 0)) return;
                      H.preventDefault();
                      H.stopPropagation();
                      captureCanvas(H.pointerId);
                      r?.(_.id);
                      setSelIds?.(new Set([_.id]));
                      o?.();
                      dragRef.current = {
                        kind: "vel",
                        pointerId: H.pointerId,
                        id: _.id,
                        moved: !0
                      };
                      const G = d.current?.getBoundingClientRect();
                      if (G) {
                        const top = G.bottom - __LANE + 4,
                          vNorm = Math.max(0.05, Math.min(1, 1 - (H.clientY - top) / (__LANE - 8)));
                        lanePatch(_.id, vNorm);
                      }
                    },
                    className: "absolute",
                    style: {
                      left: `max(0px, calc(${(_.startStep / e.stepCount) * 100}% - 4px))`,
                      bottom: 4,
                      width: 9,
                      height: Math.max(2, val * (__LANE - 12)),
                      borderRadius: "3px 3px 0 0",
                      background: laneBarColor(U),
                      cursor: t ? "ns-resize" : "default",
                      touchAction: "none"
                    }
                  },
                  `vel-${_.id}`
                );
              })
            ]
          }),
          e.events.map((_) => {
            const G = _.ratioFromRoot * Math.pow(2, _.octave),
              j = (_.startStep / e.stepCount) * 100,
              N = Math.max(1.2, Math.min(100 - j, (_.durationSteps / e.stepCount) * 100)),
              W = Math.max(2, Math.min(92, E(G) - 3)),
              V = Math.max(0.42, Math.min(1, 0.44 + _.accent * 0.48)),
              U = selectedSet.has(_.id) || _.id === n;
            return u.jsxs(
              "div",
              {
                role: t ? "button" : void 0,
                tabIndex: t ? 0 : void 0,
                draggable: !1,
                onDragStart: (ev) => ev.preventDefault(),
                "data-bass-event-block": "true",
                "data-bass-id": _.id,
                "data-bass-start": String(_.startStep),
                "data-bass-end": String(_.startStep + Math.max(0.55, _.durationSteps)),
                "data-playing": "false",
                "data-selected": U ? "true" : "false",
                onPointerDown: (H) => {
                  if (!t || (H.pointerType === "mouse" && H.button !== 0)) return;
                  H.preventDefault();
                  H.stopPropagation();
                  if (H.shiftKey) {
                    const next = new Set(selectedSet);
                    if (next.has(_.id) && next.size > 1) next.delete(_.id);
                    else next.add(_.id);
                    setSelIds?.(next);
                    r?.(_.id);
                    return;
                  }
                  const rect = d.current?.getBoundingClientRect();
                  if (!rect) return;
                  const inMulti = selectedSet.has(_.id) && selectedSet.size > 1;
                  if (!inMulti) setSelIds?.(new Set([_.id]));
                  r?.(_.id);
                  captureCanvas(H.pointerId);
                  dragRef.current = {
                    kind: "move",
                    pointerId: H.pointerId,
                    id: _.id,
                    downX: H.clientX,
                    downY: H.clientY,
                    downWidth: Math.max(1, rect.width),
                    pitchH: Math.max(1, rect.height - __LANE),
                    downK: k,
                    downStepCount: e.stepCount,
                    origStartStep: _.startStep,
                    origEffRatio: G,
                    moved: !1,
                    multi: inMulti,
                    items: inMulti
                      ? e.events
                          .filter((ev) => selectedSet.has(ev.id))
                          .map((ev) => ({
                            id: ev.id,
                            startStep: ev.startStep,
                            effRatio: ev.ratioFromRoot * Math.pow(2, ev.octave)
                          }))
                      : null
                  };
                },
                onClick: (H) => {
                  t && (H.stopPropagation(), !H.shiftKey && r?.(_.id));
                },
                className: `xen-bass-note-block absolute select-none rounded-md border px-1 py-0.5 text-[9px] shadow-lg ${t ? "cursor-grab active:cursor-grabbing" : ""} ${U ? "ring-2 ring-amber-200" : ""} ${_.ghost ? "border-dashed border-cyan-300/60 bg-cyan-700/25 text-cyan-50/75" : "border-cyan-300/75 bg-cyan-500/30 text-cyan-50"}`,
                style: {
                  left: `${j}%`,
                  width: `${N}%`,
                  top: `calc((100% - ${__LANE}px) * ${W / 100})`,
                  opacity: V,
                  touchAction: "none"
                },
                title: `Step ${_.startStep + 1} · ${HG(_, 49).toFixed(1)} Hz at 49 Hz Root${_.cutoffScale ? ` · Cut ${_.cutoffScale.toFixed(2)}×` : ""}${_.probability < 1 ? ` · ${Math.round(_.probability * 100)}%` : ""}${_.ratchet > 1 ? ` · ${_.ratchet}×` : ""}`,
                children: [
                  u.jsxs("span", {
                    className: "pointer-events-none block truncate",
                    children: [
                      G.toFixed(G < 2 ? 2 : 1),
                      "×",
                      _.ratchet > 1
                        ? u.jsx("span", { className: "xen-bass-badge", children: `×${_.ratchet}` })
                        : null,
                      _.probability < 1
                        ? u.jsx("span", {
                            className: "xen-bass-badge",
                            children: `${Math.round(_.probability * 100)}%`
                          })
                        : null
                    ]
                  }),
                  _.glide
                    ? u.jsx("span", {
                        className:
                          "pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 text-cyan-100/80",
                        title:
                          _.glide.mode === "to-next"
                            ? "True Pitch Glide to next note"
                            : "Pitch Bend Up (+200¢)",
                        children: _.glide.mode === "to-next" ? "↝" : "↗"
                      })
                    : null,
                  t
                    ? u.jsx("span", {
                        "data-bass-resize-handle": "true",
                        className:
                          "absolute bottom-0 right-0 top-0 cursor-ew-resize rounded-r-md bg-amber-200/35",
                        "aria-hidden": "true",
                        style: { width: "clamp(3px, 24%, 8px)", touchAction: "none" },
                        onPointerDown: (H) => {
                          if (H.pointerType === "mouse" && H.button !== 0) return;
                          H.preventDefault();
                          H.stopPropagation();
                          const rect = d.current?.getBoundingClientRect();
                          if (!rect) return;
                          r?.(_.id);
                          setSelIds?.(new Set([_.id]));
                          captureCanvas(H.pointerId);
                          dragRef.current = {
                            kind: "length",
                            pointerId: H.pointerId,
                            id: _.id,
                            downX: H.clientX,
                            downY: H.clientY,
                            downWidth: Math.max(1, rect.width),
                            downStepCount: e.stepCount,
                            origStartStep: _.startStep,
                            origDuration: _.durationSteps,
                            moved: !1
                          };
                        }
                      })
                    : null
                ]
              },
              _.id
            );
          })
        ]
      }),
      u.jsxs("div", {
        className: "xen-bass-lane-strip",
        children: [
          u.jsx("span", { children: "Automation Lane" }),
          u.jsx("div", {
            className: "xen-bass-lane-tabs",
            "data-bass-lane-tabs": "true",
            children: laneOptions.map(([mode, lbl]) =>
              u.jsx(
                "button",
                {
                  type: "button",
                  "aria-pressed": laneMode === mode,
                  "data-bass-lane-tab": mode,
                  onClick: () => setLaneMode(mode),
                  children: lbl
                },
                mode
              )
            )
          })
        ]
      }),
      t && dawTransform
        ? u.jsxs("div", {
            className: "xen-bass-daw-bar",
            "data-bass-daw-toolbar": "true",
            children: [
              u.jsx("select", {
                "aria-label": "Quantize Grid",
                value: qGrid,
                onChange: (ev) => setQGrid(ev.target.value),
                children: ["1/4", "1/8", "1/16", "1/32", "1/8T", "1/16T"].map((gId) =>
                  u.jsx("option", { value: gId, children: gId }, gId)
                )
              }),
              u.jsx("select", {
                "aria-label": "Quantize Strength",
                value: String(qStrength),
                onChange: (ev) => setQStrength(Number(ev.target.value)),
                children: [
                  u.jsx("option", { value: "1", children: "100%" }, "1"),
                  u.jsx("option", { value: "0.5", children: "50%" }, "0.5")
                ]
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "quantize",
                title: "Quantize selected (or all) notes to grid",
                onClick: () => dawTransform("quantize", { grid: qGrid, strength: qStrength }),
                children: "Quantize"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "humanize",
                title: "Subtle timing & velocity humanize",
                onClick: () => dawTransform("humanize"),
                children: "Humanize"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "legato",
                title: "Extend each note smoothly to the next note",
                onClick: () => dawTransform("legato"),
                children: "Legato"
              }),
              u.jsx("span", { className: "xen-bass-daw-sep" }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "rotate-left",
                title: "Rotate pattern left by 1 step",
                onClick: () => dawTransform("rotate", { delta: -1 }),
                children: "◂"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "rotate-right",
                title: "Rotate pattern right by 1 step",
                onClick: () => dawTransform("rotate", { delta: 1 }),
                children: "▸"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "oct-down",
                title: "Transpose selection down 1 octave",
                onClick: () => dawTransform("transpose", { ratio: 0.5 }),
                children: "Oct−"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "oct-up",
                title: "Transpose selection up 1 octave",
                onClick: () => dawTransform("transpose", { ratio: 2 }),
                children: "Oct+"
              }),
              u.jsx("span", { className: "xen-bass-daw-sep" }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "double-bars",
                disabled: e.bars >= 16,
                title: "Double bar count and duplicate pattern into the second half",
                onClick: () => dawTransform("double-bars"),
                children: "×2 Bars"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "half-time",
                title: "Stretch pattern ×2 (half-time)",
                onClick: () => dawTransform("scale-time", { factor: 2 }),
                children: "½×"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "double-time",
                title: "Compress pattern ÷2 (double-time)",
                onClick: () => dawTransform("scale-time", { factor: 0.5 }),
                children: "2×"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "reverse",
                title: "Reverse note order",
                onClick: () => dawTransform("reverse"),
                children: "Rev"
              }),
              u.jsx("button", {
                type: "button",
                "data-bass-daw-action": "duplicate",
                disabled: !selectedSet.size,
                title: "Duplicate selected notes (Ctrl+D)",
                onClick: () => dawTransform("duplicate"),
                children: "Dup"
              }),
              selectedSet.size > 1
                ? u.jsxs("span", {
                    className: "xen-bass-daw-sel",
                    children: [
                      selectedSet.size,
                      " sel",
                      u.jsx("button", {
                        type: "button",
                        onClick: () => setSelIds?.(new Set(n ? [n] : [])),
                        children: "×"
                      })
                    ]
                  })
                : null
            ]
          })
        : null
    ]
  });
}
