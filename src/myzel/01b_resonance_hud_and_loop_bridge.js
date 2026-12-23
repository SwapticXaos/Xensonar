/**
 * Myzel Resonance Cursor HUD & Material Loop Bridge
 * (split from 01_effect_mapping.js within js-010-main-bundle)
 *
 * Owns resonance playfield cursor frequency HUD, material loop manager events,
 * and downstream effect-mapping UI panels.
 */

const oI = "xensonar:resonance-cursor-hud-hz";
function Toe(e) {
  typeof window > "u" ||
    !Number.isFinite(e) ||
    window.dispatchEvent(new CustomEvent(oI, { detail: { hz: e } }));
}
function D6({ variant: e = "status" }) {
  const t =
    e === "window"
      ? "relative inline-flex h-4 w-4 shrink-0 items-center justify-center text-[13px] leading-none text-neutral-950"
      : "xen-header-unicode-icon relative inline-flex shrink-0 items-center justify-center text-neutral-950";
  return u.jsxs("span", {
    className: t,
    "data-xensonar-root-follow-icon-bg": "white-circle-behind-icon",
    "data-xensonar-root-follow-icon-slot": e,
    "aria-hidden": "true",
    children: [
      u.jsx("span", {
        className:
          e === "window"
            ? "absolute h-3.5 w-3.5 rounded-full bg-white shadow-sm shadow-black/40"
            : "absolute h-[17px] w-[17px] rounded-full bg-white shadow-sm shadow-black/40"
      }),
      u.jsx("span", { className: "relative z-10", children: "🎼" })
    ]
  });
}
const iI = "xensonar:open-material-loop-manager",
  sI = "xensonar:open-root-follow-loop-manager",
  lI = "xensonar:open-drum-pattern-manager",
  cI = "xensonar:open-bass-pattern-manager",
  uI = "xensonar:open-grid-tuning-rack",
  kb = ({ kind: e, active: t, title: n, onClick: o }) => {
    const r = {
        octave: "text-sky-100 border-sky-400/70 bg-sky-950/35",
        sustain: "text-amber-100 border-amber-400/70 bg-amber-950/35",
        swell: "text-fuchsia-100 border-fuchsia-400/70 bg-fuchsia-950/35",
        damp: "text-sky-100 border-sky-400/70 bg-sky-950/35",
        decouple: "text-fuchsia-100 border-fuchsia-400/70 bg-fuchsia-950/35",
        echo: "text-emerald-100 border-emerald-400/70 bg-emerald-950/35",
        drive: "text-rose-100 border-rose-400/70 bg-rose-950/35"
      },
      a = (() => {
        switch (e) {
          case "octave":
            return u.jsxs("svg", {
              viewBox: "0 0 24 24",
              className: "h-[1.35rem] w-[1.35rem]",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.9",
              strokeLinecap: "round",
              strokeLinejoin: "round",
              "aria-hidden": "true",
              children: [
                u.jsx("path", { d: "M12 19V5" }),
                u.jsx("path", { d: "M8.2 8.8 12 5l3.8 3.8" }),
                u.jsx("path", { d: "M6.5 19h11" }),
                u.jsx("path", { d: "M8.8 14.8h6.4" })
              ]
            });
          case "sustain":
            return u.jsxs("svg", {
              viewBox: "0 0 24 24",
              className: "h-[1.35rem] w-[1.35rem]",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.9",
              strokeLinecap: "round",
              strokeLinejoin: "round",
              "aria-hidden": "true",
              children: [
                u.jsx("path", { d: "M4.5 12h15" }),
                u.jsx("path", { d: "M7 8.5v7" }),
                u.jsx("path", { d: "M17 8.5v7" }),
                u.jsx("path", { d: "M10 9.3h4" }),
                u.jsx("path", { d: "M10 14.7h4" })
              ]
            });
          case "swell":
          case "damp":
          case "decouple":
            return u.jsxs("svg", {
              viewBox: "0 0 24 24",
              className: "h-[1.35rem] w-[1.35rem]",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.9",
              strokeLinecap: "round",
              strokeLinejoin: "round",
              "aria-hidden": "true",
              children: [
                u.jsx("circle", {
                  cx: "12",
                  cy: "12",
                  r: "2.5",
                  fill: "currentColor",
                  stroke: "none"
                }),
                u.jsx("circle", { cx: "12", cy: "12", r: "6" }),
                u.jsx("path", { d: "M12 3.2v2.4" }),
                u.jsx("path", { d: "M12 18.4v2.4" }),
                u.jsx("path", { d: "M3.2 12h2.4" }),
                u.jsx("path", { d: "M18.4 12h2.4" })
              ]
            });
          case "echo":
            return u.jsxs("svg", {
              viewBox: "0 0 24 24",
              className: "h-[1.35rem] w-[1.35rem]",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.9",
              strokeLinecap: "round",
              strokeLinejoin: "round",
              "aria-hidden": "true",
              children: [
                u.jsx("path", { d: "M5.7 14.6c1.2-2.3 3-3.5 5.3-3.5s4 1.1 5.2 3.5" }),
                u.jsx("path", { d: "M8.8 18c1-.9 2.1-1.3 3.2-1.3 1.1 0 2.2.4 3.2 1.3" }),
                u.jsx("path", { d: "M4.1 10.4c1.7-3.2 4.2-4.9 6.9-4.9 3 0 5.6 1.8 7.4 5.4" })
              ]
            });
          case "drive":
            return u.jsxs("svg", {
              viewBox: "0 0 24 24",
              className: "h-[1.35rem] w-[1.35rem]",
              fill: "none",
              stroke: "currentColor",
              strokeWidth: "1.9",
              strokeLinecap: "round",
              strokeLinejoin: "round",
              "aria-hidden": "true",
              children: [
                u.jsx("path", {
                  d: "M3.8 13.9c2.2 0 2.6-5.4 5.2-5.4s1.9 7.4 4.5 7.4 2.3-7.4 4.7-7.4 2.4 3.3 3.2 3.3"
                }),
                u.jsx("path", { d: "M4.5 6.6h15" }),
                u.jsx("path", { d: "M4.5 17.4h15" })
              ]
            });
        }
      })();
    const c = `group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border transition-all ${t ? `${r[e]} shadow-[0_0_14px_rgba(255,255,255,0.08)] opacity-100` : "border-neutral-800 bg-neutral-950/60 text-neutral-600 opacity-60"}${o ? " cursor-pointer hover:opacity-100 hover:border-emerald-400/80 hover:text-emerald-200" : ""}`;
    const body = u.jsxs(u.Fragment, {
      children: [
        a,
        u.jsx("span", {
          role: "tooltip",
          className:
            "pointer-events-none absolute bottom-full right-0 z-[600] mb-2 hidden w-max max-w-[260px] rounded border border-neutral-600 bg-neutral-950 px-2 py-1 text-left text-[11px] leading-snug text-neutral-100 shadow-xl group-hover:block group-focus-within:block",
          children: n
        })
      ]
    });
    return o
      ? u.jsx("button", {
          type: "button",
          onClick: o,
          "aria-pressed": !!t,
          "data-xen-status-toggle": e,
          className: c,
          title: n,
          "aria-label": n,
          children: body
        })
      : u.jsx("div", { className: c, title: n, "aria-label": n, children: body });
  },
  Loe = 58,
  v2 = 7;
function Boe(e, t) {
  const n = e.trim();
  if (n.length <= t) return n;
  if (t <= 1) return "…";
  if (t <= 4) return `${n.slice(0, Math.max(1, t - 1))}…`;
  const r = Math.max(2, Math.ceil((t - 1) * 0.62)),
    a = Math.max(1, t - 1 - r);
  return `${n.slice(0, r)}…${n.slice(n.length - a)}`;
}
function Doe(e) {
  const t = [
      { key: "material", label: e.material },
      { key: "rootFollow", label: e.rootFollow },
      { key: "drum", label: e.drum },
      { key: "bass", label: e.bass }
    ],
    n = t.map((r) => Math.max(0, r.label.trim().length));
  for (; n.reduce((r, a) => r + a, 0) > Loe;) {
    let r = -1,
      a = -1 / 0;
    for (let o = 0; o < n.length; o += 1) {
      const i = n[o] ?? 0;
      i > v2 && i > a && ((a = i), (r = o));
    }
    if (r < 0) break;
    n[r] = Math.max(v2, (n[r] ?? v2) - 1);
  }
  return t.reduce((r, a, o) => ((r[a.key] = Boe(a.label, n[o] ?? a.label.length)), r), {});
}
function Pb(e) {
  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent(e));
  }, 0);
}
function Noe({
  particleSystemLabel: e,
  particleDisplayModeLabel: t,
  cursorHudHzLabel: n,
  gridTuningLabel: r,
  gridModeLabel: a,
  gridBaseHzLabel: o,
  hotkeyModeLabel: i,
  materialLoopNameLabel: s,
  rootFollowLoopNameLabel: l,
  drumPatternNameLabel: c,
  bassPatternNameLabel: d,
  onOpenMaterialLoopManager: p,
  onOpenRootFollowLoopManager: f,
  onOpenDrumPatternManager: b,
  onOpenBassPatternManager: g,
  onOpenGridTuningRack: y,
  materialLoopActive: x,
  rootFollowLoopActive: A,
  materialLoopHotkeysActive: M,
  rootFollowLoopHotkeysActive: v,
  octaveActive: w,
  sustainActive: R,
  swellActive: k,
  dampActive: __dampActive,
  expressionMode: __expressionMode,
  echoActive: I,
  onToggleEcho: __onToggleEcho,
  driveActive: E,
  drumActive: __drumOn,
  bassActive: __bassOn,
  gridActive: __gridOn
}) {
  const [F, L] = P.useState(n);
  P.useEffect(() => {
    const N = (W) => {
      const V = W.detail?.hz;
      Number.isFinite(V) && L(wP(V));
    };
    return (window.addEventListener(oI, N), () => window.removeEventListener(oI, N));
  }, []);
  const B = () => {
      (p?.(), Pb(iI));
    },
    O = () => {
      (f?.(), Pb(sI));
    },
    T = () => {
      (b?.(), Pb(lI));
    },
    _ = () => {
      (g?.(), Pb(cI));
    },
    G = () => {
      (y?.(), Pb(uI));
    },
    j = Doe({ material: s, rootFollow: l, drum: c, bass: d });
  return u.jsx("div", {
    "data-xensonar-performance-strip": true,
    className: "mb-2 border border-neutral-800 bg-neutral-950/70 px-3 py-1.5 text-[10px]",
    children: u.jsxs("div", {
      "data-xen-status-row": true,
      className: "flex min-w-0 items-center gap-2 overflow-hidden whitespace-nowrap leading-none",
      children: [
        u.jsxs("div", {
          "data-xen-status-particles": true,
          className: "shrink-0 text-neutral-300",
          title: `Particle system: ${e} · ${t}\nSystem: - previous, Shift+- next\nParticle modes: M previous, N next\nMute Pattern: open the particle rhythm controls`,
          children: [
            u.jsx("span", {
              className: "mr-2 uppercase tracking-widest text-[10px] text-neutral-500",
              children: "Particles"
            }),
            u.jsx("span", { className: "text-amber-200", children: e }),
            u.jsx("span", { className: "text-neutral-500", children: " · " }),
            u.jsx("span", { className: "text-neutral-200", children: t }),
            u.jsx("span", { className: "text-neutral-500", children: " · " }),
            u.jsx("span", { className: "text-cyan-200", children: F })
          ]
        }),
        u.jsx("span", { className: "h-4 w-px shrink-0 bg-neutral-800", "aria-hidden": "true" }),
        u.jsxs("button", {
          "data-xen-status-fretboard": true,
          "data-xen-active": __gridOn ? "true" : "false",
          type: "button",
          onClick: G,
          className:
            "shrink-0 rounded-sm border border-transparent px-1 py-0.5 text-neutral-300 transition hover:border-violet-900/60 hover:bg-violet-950/20",
          title: `${__gridOn ? "Fretboard on · " : "Fretboard off (Show Tuning Grid) · "}Click: Open Grid Workbench\nTuning: , / ; previous · . / : next\nMode: Right Ctrl previous · AltGr next\nCurrent: ${r} · ${a} · Root ${o}`,
          children: [
            u.jsx("span", {
              className: "xen-header-unicode-icon mr-1 text-neutral-300",
              "aria-hidden": "true",
              children: "🪜"
            }),
            u.jsx("span", {
              className: "mr-2 uppercase tracking-widest text-[10px] text-neutral-500",
              children: "Fretboard"
            }),
            u.jsx("span", { className: "text-violet-200", children: r }),
            u.jsx("span", { className: "text-neutral-500", children: " · " }),
            u.jsx("span", { className: "text-neutral-200", children: a }),
            u.jsx("span", { className: "text-neutral-500", children: " · " }),
            u.jsxs("span", { className: "text-cyan-200", children: ["Root ", o] })
          ]
        }),
        u.jsx("span", { className: "h-4 w-px shrink-0 bg-neutral-800", "aria-hidden": "true" }),
        u.jsxs("div", {
          "data-xen-status-menus": true,
          className: "xen-h1-menu-strip min-w-0 shrink text-neutral-300",
          title: `Hotkey mode: ${i} · Backquote toggles Material / Root-Follow\nA–L: select quick slot · #: toggle selected loop`,
          children: [
            u.jsxs("button", {
              type: "button",
              onClick: B,
              className: `inline-flex h-6 max-w-[8.4rem] min-w-0 items-center gap-1 overflow-hidden rounded-sm border px-1.5 py-0.5 align-middle transition hover:bg-cyan-950/25 ${x ? "bg-emerald-950/35 text-emerald-100" : "bg-neutral-950/50 text-neutral-400"} ${M ? "border-amber-400/90 shadow-[0_0_0_1px_rgba(251,191,36,0.25)]" : "border-neutral-800"}`,
              title: `Click: open Material Track manager · ${s}${M ? " · quick-slot hotkeys active" : ""}${x ? " · playing" : ""}\nBackquote: toggle Material / RFL hotkey target\nA–L: direct quick slots · #: toggle selected loop`,
              children: [
                u.jsx("span", {
                  className: "xen-header-unicode-icon shrink-0 text-neutral-300",
                  "aria-hidden": "true",
                  children: "📀"
                }),
                u.jsx("span", { className: "truncate", children: j.material })
              ]
            }),
            u.jsx("span", { className: "mx-1 text-neutral-700", children: "/" }),
            u.jsxs("button", {
              type: "button",
              onClick: O,
              className: `inline-flex h-6 max-w-[8.4rem] min-w-0 items-center gap-1 overflow-hidden rounded-sm border px-1.5 py-0.5 align-middle transition hover:bg-violet-950/25 ${A ? "bg-emerald-950/35 text-emerald-100" : "bg-neutral-950/50 text-neutral-400"} ${v ? "border-amber-400/90 shadow-[0_0_0_1px_rgba(251,191,36,0.25)]" : "border-neutral-800"}`,
              title: `Click: open Root Follow Loop manager · ${l}${v ? " · quick-slot hotkeys active" : ""}${A ? " · playing" : ""}\nBackquote: toggle Material / RFL hotkey target\nA–L: direct quick slots · #: toggle selected loop\n${__XenSpaceDecouplingHelp}`,
              children: [
                u.jsx(D6, { variant: "status" }),
                u.jsx("span", { className: "truncate", children: j.rootFollow })
              ]
            }),
            u.jsx("span", { className: "mx-1 text-neutral-700", children: "/" }),
            u.jsxs("button", {
              type: "button",
              onClick: T,
              "data-xen-active": __drumOn ? "true" : "false",
              className: `inline-flex h-6 max-w-[8.4rem] min-w-0 items-center gap-1 overflow-hidden rounded-sm border border-neutral-800 px-1.5 py-0.5 align-middle transition hover:bg-fuchsia-950/25 ${__drumOn ? "bg-emerald-950/35 text-emerald-100" : "bg-neutral-950/50 text-neutral-400"}`,
              title: `Click: open Drum Pattern manager · ${c}${__drumOn ? " · on" : " · off"}\nCaps Lock: next pattern · Left Shift: previous`,
              children: [
                u.jsx("span", {
                  className: "xen-header-unicode-icon shrink-0 text-neutral-300",
                  "aria-hidden": "true",
                  children: "🥁"
                }),
                u.jsx("span", { className: "truncate", children: j.drum })
              ]
            }),
            u.jsx("span", { className: "mx-1 text-neutral-700", children: "/" }),
            u.jsxs("button", {
              type: "button",
              onClick: _,
              "data-xen-active": __bassOn ? "true" : "false",
              className: `inline-flex h-6 max-w-[8.4rem] min-w-0 items-center gap-1 overflow-hidden rounded-sm border border-neutral-800 px-1.5 py-0.5 align-middle transition hover:bg-fuchsia-950/25 ${__bassOn ? "bg-emerald-950/35 text-emerald-100" : "bg-neutral-950/50 text-neutral-400"}`,
              title: `Click: open Bass Pattern manager · ${d}${__bassOn ? " · on" : " · off"}\nPitch Grid: Main / Bass Grid in Bass Pattern editor\n${__XenSpaceDecouplingHelp}`,
              children: [
                u.jsx("span", {
                  className: "xen-header-unicode-icon shrink-0 text-neutral-300",
                  "aria-hidden": "true",
                  children: "🎸"
                }),
                u.jsx("span", { className: "truncate", children: j.bass })
              ]
            }),
            u.jsx(__XenMetaRack, {})
          ]
        }),
        u.jsx("span", { className: "ml-auto" }),
        u.jsxs("div", {
          "data-xen-status-controls": true,
          className: "flex items-center gap-2 pl-1",
          children: [
            u.jsx(kb, {
              kind: "octave",
              active: w,
              title: "Octave · transpose live performance by one octave"
            }),
            u.jsx(kb, {
              kind: "sustain",
              active: R,
              title: "Sustain · hold or extend currently played live notes"
            }),
            u.jsx(__XenKeyboardDetachBadge, {}),
            u.jsx("span", {
              className: "rounded border border-neutral-700 px-1 text-[10px] text-neutral-400",
              title: "B + Left Alt: toggle expression mode (Pedal / Knob)",
              children: __expressionMode === "knob" ? "KNOB" : "PEDAL"
            }),
            u.jsx(kb, {
              kind: "swell",
              active: k,
              title: `Keyboard B · raise expression while held; ${__expressionMode === "knob" ? "release to keep level" : "release to return to normal"}. B + Left Alt toggles Pedal / Knob.`
            }),
            u.jsx(kb, {
              kind: "damp",
              active: __dampActive,
              title: `Keyboard Left Alt · lower expression while held (not AltGr); ${__expressionMode === "knob" ? "release to keep level" : "release to return to normal"}. B + Left Alt toggles Pedal / Knob.`
            }),
            u.jsx(kb, {
              kind: "echo",
              active: I,
              onClick: __onToggleEcho,
              title: "Echo · click to toggle delayed repeats"
            })
          ]
        })
      ]
    })
  });
}
const Ooe = 0.32;
let Ib = null;
function Hy(e, t) {
  return `${e}:${t}`;
}
function PS(e) {
  const t = e.indexOf(":");
  if (t <= 0) return null;
  const n = e.slice(0, t),
    r = e.slice(t + 1);
  return (n === "swap" || n === "insert-before" || n === "insert-after") && r
    ? { operation: n, entryId: r }
    : null;
}
function _oe(e, t) {
  return e && t ? `${e.title} 🔽 ${t.title}` : t ? `🔽 ${t.title}` : e ? `${e.title} 🔽` : "🔽";
}
function Mw(e, t, n) {
  const r = PS(e);
  if (!r) return null;
  if (r.operation === "swap") {
    if (n && r.entryId === n) return null;
    const c = t.find((d) => d.id === r.entryId);
    return c
      ? {
          operation: "swap",
          label: "TAUSCHEN",
          targetLine: `🔄 ${c.title}`,
          highlightedEntryIds: [c.id]
        }
      : null;
  }
  const a = n ? t.filter((c) => c.id !== n) : [...t],
    o = a.findIndex((c) => c.id === r.entryId);
  if (o < 0) return null;
  const i = r.operation === "insert-before" ? (a[o - 1] ?? null) : (a[o] ?? null),
    s = r.operation === "insert-before" ? (a[o] ?? null) : (a[o + 1] ?? null),
    l = [i?.id, s?.id].filter((c) => !!c);
  return {
    operation: r.operation,
    label: "REINSCHIEBEN",
    targetLine: _oe(i, s),
    highlightedEntryIds: l
  };
}
function zoe(e) {
  const t = [...e.rows]
    .filter((l) => l.id && Number.isFinite(l.top) && Number.isFinite(l.bottom) && l.bottom > l.top)
    .sort((l, c) => l.top - c.top);
  if (!t.length) return null;
  const n = t[0],
    r = t[t.length - 1];
  if (e.pointerY < n.top) return { operation: "insert-before", entryId: n.id };
  if (e.pointerY > r.bottom) return { operation: "insert-after", entryId: r.id };
  const a =
      t.find((l) => e.pointerY >= l.top && e.pointerY <= l.bottom) ??
      t.reduce((l, c) => {
        const d = (l.top + l.bottom) / 2,
          p = (c.top + c.bottom) / 2;
        return Math.abs(p - e.pointerY) < Math.abs(d - e.pointerY) ? c : l;
      }, t[0]),
    o = Math.max(1, a.bottom - a.top),
    i = (e.pointerY - a.top) / o,
    s = Math.max(0.2, Math.min(0.45, e.insertBandRatio ?? Ooe));
  return i <= s
    ? { operation: "insert-before", entryId: a.id }
    : i >= 1 - s
      ? { operation: "insert-after", entryId: a.id }
      : { operation: "swap", entryId: a.id };
}
function ww(e) {
  const t = e.ids.filter((l, c, d) => l && d.indexOf(l) === c),
    n = t.indexOf(e.draggedId),
    r = t.indexOf(e.targetId);
  if (n < 0 || r < 0 || e.draggedId === e.targetId) return t;
  if (e.operation === "swap") {
    const l = [...t];
    return ((l[n] = e.targetId), (l[r] = e.draggedId), l);
  }
  const a = t.filter((l) => l !== e.draggedId),
    o = a.indexOf(e.targetId);
  if (o < 0) return t;
  const i = e.operation === "insert-before" ? o : o + 1,
    s = [...a];
  return (s.splice(Math.max(0, Math.min(s.length, i)), 0, e.draggedId), s);
}
function nT(e, t) {
  return e.length === t.length && e.every((n, r) => n === t[r]);
}
function Q0(e) {
  !e ||
    typeof document > "u" ||
    (Ib || ((Ib = document.createElement("canvas")), (Ib.width = 1), (Ib.height = 1)),
    e.setDragImage(Ib, 0, 0));
}
function Rw({
  state: e,
  label: t,
  title: n,
  sourceTitle: r,
  sourceSubtitle: a,
  tone: o = "fuchsia"
}) {
  if (!e || !t || !r) return null;
  const i =
      o === "cyan"
        ? "border-cyan-500/80 bg-cyan-950/95 text-cyan-50"
        : o === "violet"
          ? "border-violet-500/80 bg-violet-950/95 text-violet-50"
          : "border-fuchsia-500/80 bg-fuchsia-950/95 text-fuchsia-50",
    s =
      o === "cyan"
        ? "border-cyan-400/70 bg-cyan-900/50 text-cyan-50"
        : o === "violet"
          ? "border-violet-400/70 bg-violet-900/50 text-violet-50"
          : "border-fuchsia-400/70 bg-fuchsia-900/50 text-fuchsia-50",
    l =
      typeof window > "u"
        ? e.x
        : Math.min(Math.max(12, e.x + 14), Math.max(12, window.innerWidth - 590)),
    c =
      typeof window > "u"
        ? e.y
        : Math.min(Math.max(38, e.y), Math.max(38, window.innerHeight - 38));
  return u.jsx("div", {
    "data-xen-sort-preview": true,
    className: `pointer-events-none fixed z-[240] min-w-[22rem] max-w-[36rem] rounded-xl border px-3 py-2 text-[11px] shadow-2xl shadow-black/70 ${i}`,
    style: { left: l, top: c, transform: "translateY(-50%)" },
    children: u.jsxs("div", {
      className: "flex items-center justify-between gap-3",
      children: [
        u.jsxs("div", {
          className: "min-w-0 flex-1",
          children: [
            u.jsx("div", { className: "truncate font-semibold", children: r }),
            a
              ? u.jsx("div", { className: "mt-0.5 truncate text-[10px] opacity-60", children: a })
              : null
          ]
        }),
        u.jsxs("div", {
          className: `shrink-0 rounded-lg border px-3 py-1.5 text-right ${s}`,
          children: [
            u.jsx("div", {
              className: "text-[9px] uppercase tracking-[0.24em] opacity-75",
              children: t
            }),
            n
              ? u.jsx("div", {
                  className: "mt-1 max-w-[17rem] truncate font-semibold",
                  children: n
                })
              : null
          ]
        })
      ]
    })
  });
}
const N6 = 420,
  Eb = 16,
  A2 = 16,
  dI = { octave: 1200, tritave: 1200 * Math.log2(3) };
function Vl(e, t, n) {
  return Math.min(n, Math.max(t, e));
}
function Pi(e) {
  return Math.round(e * 10) / 10;
}
const __xenGridStepLimit = 256;
function rT(e, t) {
  return Array.from({ length: Math.max(1, e) }, (n, r) => Pi((r / Math.max(1, e)) * t));
}
const aT = fc.filter((e) => e.label !== "Root"),
  _A = 0.15,
  O6 = 0.25;
function joe(e) {
  const t = {};
  for (const n of aT) {
    const r = e.find((a) => Math.abs(a - n.cents) <= _A);
    typeof r == "number" && (t[n.label] = Pi(r));
  }
  return t;
}
function _6(e) {
  return Object.keys(e).length;
}
function Goe(e, t, n, r) {
  const a = z6(e, t, n, r).label,
    o = _6(r);
  return o > 0 && (a.includes("CDO") || a.includes("CDT")) ? `${a} +${o}` : a;
}
function y4(e, t, n) {
  const r = e[n];
  if (n <= 0 || typeof r != "number") return null;
  for (const [a, o] of Object.entries(t)) if (Math.abs(o - r) <= O6) return a;
  return null;
}
function oT(e) {
  return e.startsWith("custom:");
}
function z6(e, t, n, jt) {
  const r = dI[e],
    a = rT(n.length, t),
    o = n.length === a.length && n.every((s, l) => Math.abs(s - a[l]) <= 0.1),
    i = Math.abs(t - r) <= 0.1;
  return o && i
    ? {
        family: e === "tritave" ? "edt" : "edo",
        divisionKind: "equal",
        label: `${n.length} ${e === "tritave" ? "EDT" : "EDO"}`
      }
    : n.length > 1 && Object.keys(__xenStepRatios(n, jt)).length === n.length - 1
      ? { family: "cji", divisionKind: "ratio", label: `${n.length} CJI` }
      : {
          family: e === "tritave" ? "cdt" : "cdo",
          divisionKind: "custom",
          label: `${n.length} ${e === "tritave" ? "CDT" : "CDO"}`
        };
}
function qx(e, t, n, r = {}) {
  return Goe(e, t, n, r);
}
function x2(e) {
  const t = hc(e),
    n = t?.periodFamily === "tritave" ? "tritave" : "octave",
    r = Math.max(1, t?.steps ?? Kp(e).length ?? 12),
    a = Pi(vF(e)),
    o = Kp(e).slice(0, r),
    i = o.length > 0 ? o.map(Pi) : rT(r, a),
    s = { ...joe(i), ...__xenStoredRatios(t) };
  return {
    periodFamily: n,
    steps: r,
    periodCents: a,
    stepCents: i,
    name: t?.label ?? qx(n, a, i, s),
    nameTouched: !1,
    editingCustomId: oT(e) ? e : null,
    jiTrackedCents: s
  };
}
function Hoe(e) {
  return `${Pi(e).toFixed(1)}c`;
}
function Voe() {
  return `custom:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
} /* GRID-RATIO-01: a typed ratio (a/b, a:b, integer or decimal) becomes a step in cents above the root, folded into the period.
   With an octave (2/1) or tritave (3/1) period the ratio itself is folded (9/4 -> 9/8), so a step keeps an exact fraction.
   The Period Workbench owner stores steps at 0.1 c; Pi/_A are that owner's own rounding and "same step" tolerance. */
function __xenRatioStep(text, periodCents) {
  const t = String(text == null ? "" : text)
    .trim()
    .replace(/,/g, ".")
    .replace(/\s+/g, "");
  if (!t) throw Error("Type a ratio such as 81/64.");
  const m = /^(\d+(?:\.\d+)?|\.\d+)(?:[\/:](\d+(?:\.\d+)?|\.\d+))?$/.exec(t);
  if (!m) throw Error('"' + t + '" is not a ratio. Use a/b, for example 81/64 or 11/8.');
  const dec = (x) => ((x && x.split(".")[1]) || "").length,
    d = Math.max(dec(m[1]), dec(m[2]));
  if (d > 9) throw Error("Use at most 9 decimals, or type the fraction.");
  let num = Math.round(Number(m[1]) * 10 ** d),
    den = Math.round(Number(m[2] === undefined ? "1" : m[2]) * 10 ** d);
  if (!(Number.isSafeInteger(num) && Number.isSafeInteger(den) && num > 0 && den > 0))
    throw Error(
      "Numerator and denominator must be positive whole numbers below 9\u00d710^15 (or short decimals)."
    );
  const gcd = (x, y) => (y ? gcd(y, x % y) : x),
    red = () => {
      const g = gcd(num, den);
      num /= g;
      den /= g;
    },
    per = Number(periodCents) || 1200;
  red();
  const raw = 1200 * (Math.log2(num) - Math.log2(den)),
    P = Math.abs(per - 1200) <= _A ? 2 : Math.abs(per - 1200 * Math.log2(3)) <= 0.5 ? 3 : 0;
  let cents,
    folded = false;
  if (P) {
    while (num >= P * den) {
      den *= P;
      folded = true;
      if (!Number.isSafeInteger(den))
        throw Error("That ratio is too large to fold into the period.");
    }
    while (num < den) {
      num *= P;
      folded = true;
      if (!Number.isSafeInteger(num))
        throw Error("That ratio is too small to fold into the period.");
    }
    red();
    cents = Pi(1200 * (Math.log2(num) - Math.log2(den)));
  } else {
    if (!(raw > 0 && raw < per))
      throw Error(
        t +
          " lies outside the period. With a custom period, type a ratio between 1/1 and the period."
      );
    cents = Pi(raw);
  }
  if (cents <= _A || cents >= per - _A)
    throw Error(
      t + " is the root or a whole number of periods. The period itself is set with Total Cents."
    );
  return { label: num + "/" + den, cents, raw, folded, input: t };
}
function Woe(e) {
  const { open: t, currentTuning: n, onMessage: r } = e,
    [a, o] = P.useState(() => x2(n)),
    [i, s] = P.useState(1),
    [l, c] = P.useState(null),
    [d, p] = P.useState(""),
    [f, b] = P.useState(!1),
    g = P.useRef(null),
    [__xrt, __xsrt] = P.useState("");
  (P.useEffect(() => {
    if (!t) return;
    const I = x2(n),
      E = Math.min(1, Math.max(1, I.stepCents.length - 1));
    (o(I), s(E), p(I.stepCents[E]?.toFixed(1) ?? "0.0"), b(!1));
  }, [t, n]),
    P.useEffect(() => {
      a.nameTouched ||
        o((I) => ({
          ...I,
          name: qx(I.periodFamily, I.periodCents, I.stepCents, I.jiTrackedCents)
        }));
    }, [a.periodFamily, a.periodCents, a.stepCents, a.jiTrackedCents, a.nameTouched]),
    P.useEffect(() => {
      s((I) => Vl(I, 1, Math.max(1, a.stepCents.length - 1)));
    }, [a.stepCents.length]),
    P.useEffect(() => {
      const I = a.stepCents[i] ?? a.stepCents[1] ?? 0;
      p(Pi(I).toFixed(1));
    }, [i, a.stepCents]),
    P.useEffect(() => {
      if (l === null) return;
      const I = (F) => {
          const L = g.current;
          if (!L) return;
          const B = L.getBoundingClientRect(),
            O = Math.max(1, B.height - Eb - A2),
            _ = 1 - (Vl(F.clientY - B.top, Eb, B.height - A2) - Eb) / O,
            G = Pi(_ * a.periodCents);
          (o((j) => {
            const N = [...j.stepCents],
              W = l <= 0 ? 0 : N[l - 1] + 1,
              V = l >= N.length - 1 ? j.periodCents - 1 : N[l + 1] - 1,
              U = Pi(Vl(G, W, V)),
              H = y4(j.stepCents, j.jiTrackedCents, l);
            return (
              (N[l] = U),
              {
                ...j,
                stepCents: N,
                jiTrackedCents: H ? { ...j.jiTrackedCents, [H]: U } : j.jiTrackedCents
              }
            );
          }),
            s(l));
        },
        E = () => c(null);
      return (
        window.addEventListener("pointermove", I),
        window.addEventListener("pointerup", E),
        () => {
          (window.removeEventListener("pointermove", I),
            window.removeEventListener("pointerup", E));
        }
      );
    }, [l, a.periodCents]));
  const y = P.useMemo(
      () => z6(a.periodFamily, a.periodCents, a.stepCents, a.jiTrackedCents),
      [a.periodFamily, a.periodCents, a.stepCents, a.jiTrackedCents]
    ),
    x = P.useMemo(() => {
      const I = N6 - Eb - A2,
        sr = __xenStepRatios(a.stepCents, a.jiTrackedCents),
        any = Object.keys(sr).length > 0;
      return a.stepCents.map((E, F) => {
        const L = Eb + (1 - E / Math.max(1, a.periodCents)) * I;
        return {
          id: `draft-${F}`,
          index: F,
          y: L,
          cents: E,
          ratio: F === 0 ? (any ? "1/1" : void 0) : sr[(Math.round(E * 10) / 10).toFixed(1)]
        };
      });
    }, [a.periodCents, a.stepCents, a.jiTrackedCents]),
    A = P.useMemo(
      () =>
        Object.fromEntries(
          aT.map((I) => {
            const E = a.jiTrackedCents[I.label],
              F = typeof E != "number" ? "idle" : Math.abs(E - I.cents) <= _A ? "exact" : "shifted";
            return [I.label, F];
          })
        ),
      [a.jiTrackedCents]
    ),
    M = (I, E, F, L = !1) => {
      const B = Vl(Math.round(E), 2, __xenGridStepLimit),
        O = Pi(Vl(F, 400, 4e3)),
        T = rT(B, O);
      (o((_) => ({
        periodFamily: I,
        steps: B,
        periodCents: O,
        stepCents: T,
        name: L && _.nameTouched ? _.name : qx(I, O, T),
        nameTouched: L ? _.nameTouched : !1,
        editingCustomId: L ? _.editingCustomId : null,
        jiTrackedCents: {}
      })),
        s(Math.min(1, B - 1)));
    },
    v = (I) => {
      i <= 0 ||
        o((E) => {
          const F = [...E.stepCents],
            L = i <= 0 ? 0 : F[i - 1] + 1,
            B = i >= F.length - 1 ? E.periodCents - 1 : F[i + 1] - 1,
            O = Pi(Vl(I, L, B)),
            T = y4(E.stepCents, E.jiTrackedCents, i);
          return (
            (F[i] = O),
            {
              ...E,
              stepCents: F,
              jiTrackedCents: T ? { ...E.jiTrackedCents, [T]: O } : E.jiTrackedCents
            }
          );
        });
    },
    w = (I, E) => {
      o((F) => {
        const L = F.jiTrackedCents[I],
          B = { ...F.jiTrackedCents };
        if (typeof L == "number") {
          const j = F.stepCents.findIndex((N, W) => W > 0 && Math.abs(N - L) <= O6);
          if (j > 0) {
            const N = F.stepCents.filter((V, U) => U !== j);
            delete B[I];
            const W = Vl(i > j ? i - 1 : i, 1, Math.max(1, N.length - 1));
            return (
              s(W),
              r(`${I} removed from the current grid.`),
              { ...F, steps: N.length, stepCents: N, jiTrackedCents: B }
            );
          }
        }
        const O = Pi(Vl(E, 1, F.periodCents - 1)),
          T = F.stepCents.findIndex((j, N) => N > 0 && Math.abs(j - O) <= _A);
        if (T > 0)
          return (
            (B[I] = F.stepCents[T] ?? O),
            s(T),
            r(`${I} is already present in the current grid.`),
            { ...F, jiTrackedCents: B }
          );
        const _ = [...F.stepCents, O].sort((j, N) => j - N),
          G = _.findIndex((j) => Math.abs(j - O) <= _A);
        return (
          (B[I] = O),
          s(Math.max(1, G)),
          r(`${I} added to the current grid.`),
          { ...F, steps: _.length, stepCents: _, jiTrackedCents: B }
        );
      });
    },
    R = (I, E) => {
      o((F) => ({ ...F, editingCustomId: I, name: E, nameTouched: !0 }));
    },
    __xenAddRatio = (I) => {
      let q;
      try {
        q = __xenRatioStep(I, a.periodCents);
      } catch (E) {
        r(E.message);
        return !1;
      }
      const O = q.cents,
        T = a.stepCents.findIndex((j, N) => N > 0 && Math.abs(j - O) <= _A);
      if (T > 0) {
        (s(T),
          r(`${q.label} (${Hoe(O)}) is already in the current grid as marker ${T}.`),
          __xsrt(""));
        return !0;
      }
      if (a.stepCents.length >= __xenGridStepLimit) {
        r(`The grid already has the maximum of ${__xenGridStepLimit} steps.`);
        return !1;
      }
      const G = [...a.stepCents, O].sort((j, N) => j - N),
        H = Math.max(
          1,
          G.findIndex((j) => Math.abs(j - O) <= _A)
        );
      (o((F) => ({
        ...F,
        steps: G.length,
        stepCents: G,
        jiTrackedCents: { ...F.jiTrackedCents, [q.label]: O }
      })),
        s(H),
        __xsrt(""),
        r(
          `${q.label} = ${Hoe(O)} added as marker ${H}` +
            (q.folded ? ` (${q.input} folded into the period from ${Hoe(q.raw)})` : "") +
            ". Save to keep it in the library."
        ));
      return !0;
    },
    k = (I) => {
      const E = x2(I);
      (o(E), s(1), b(!1));
    };
  return {
    editor: a,
    setEditor: o,
    selectedMarkerIndex: i,
    setSelectedMarkerIndex: s,
    centInput: d,
    setCentInput: p,
    jiMenuOpen: f,
    setJiMenuOpen: b,
    workbenchRef: g,
    draftClassification: y,
    workbenchMarkers: x,
    jiMenuStates: A,
    trackedJiCount: _6(a.jiTrackedCents),
    rebuildEqualDraft: M,
    updateSelectedMarker: v,
    toggleJiInterval: w,
    ratioText: __xrt,
    setRatioText: __xsrt,
    addRatioInterval: __xenAddRatio,
    beginMarkerDrag: c,
    markSaved: R,
    loadTuning: k
  };
}
function j6(e) {
  return {
    ...e,
    stepCents: [...e.stepCents].sort((t, n) => t - n),
    contentHash: e.contentHash ?? Qx(e)
  };
}
function Qx(e) {
  return al(
    JSON.stringify({
      label: e.label,
      family: e.family,
      periodFamily: e.periodFamily,
      divisionKind: e.divisionKind,
      steps: e.steps,
      defaultModePolicy: e.defaultModePolicy,
      hotkeyCycleEligible: e.hotkeyCycleEligible,
      description: e.description,
      periodCents: e.periodCents,
      stepCents: [...e.stepCents].sort((t, n) => t - n),
      ...(e.stepRatios ? { stepRatios: e.stepRatios } : {})
    })
  );
}
function G6() {
  return wS("grid");
}
function H6(e) {
  return {
    selectedTuning: e.selectedTuning ?? null,
    activeRack: oh(e.activeRack),
    customTunings: e.customTunings.map((t) =>
      j6({
        archivedId: t.id,
        label: t.label,
        family: t.family,
        periodFamily: t.periodFamily,
        divisionKind: t.divisionKind,
        steps: t.steps,
        defaultModePolicy: t.defaultModePolicy,
        hotkeyCycleEligible: t.hotkeyCycleEligible !== !1,
        description: t.description,
        periodCents: t.periodCents,
        stepCents: t.stepCents,
        ...(t.stepRatios ? { stepRatios: t.stepRatios } : {}),
        updatedAt: t.updatedAt,
        contentHash: Qx(t)
      })
    ),
    bassGridExtensions: __XenBassGrid.exportAll()
  };
}
function V6(e) {
  if (!vt(e)) return null;
  const t = typeof e.selectedTuning == "string" ? e.selectedTuning : null,
    n = Array.isArray(e.activeRack) ? oh(e.activeRack) : [];
  return {
    selectedTuning: t,
    activeRack: n,
    customTunings: (Array.isArray(e.customTunings) ? e.customTunings : [])
      .filter(vt)
      .map((r) =>
        j6({
          archivedId: String(r.archivedId ?? r.id ?? ""),
          label: typeof r.label == "string" ? r.label : "Imported Grid",
          family: ["edo", "edt", "cdo", "cdt", "cji", "ji"].includes(String(r.family))
            ? r.family
            : "edo",
          periodFamily: r.periodFamily === "tritave" ? "tritave" : "octave",
          divisionKind:
            r.divisionKind === "custom" ? "custom" : r.divisionKind === "ratio" ? "ratio" : "equal",
          steps: Math.max(1, Number(r.steps) || 1),
          defaultModePolicy:
            r.defaultModePolicy === "bp_native" ? "bp_native" : "church_projection",
          hotkeyCycleEligible: r.hotkeyCycleEligible !== !1,
          description: typeof r.description == "string" ? r.description : "Imported grid.",
          periodCents: Number(r.periodCents) || 1200,
          stepCents: Array.isArray(r.stepCents)
            ? r.stepCents.map(Number).filter((a) => Number.isFinite(a))
            : [0],
          ...(vt(r.stepRatios) ? { stepRatios: r.stepRatios } : {}),
          updatedAt: Number(r.updatedAt) || Date.now(),
          contentHash: typeof r.contentHash == "string" ? r.contentHash : null
        })
      )
      .filter((r) => r.archivedId.startsWith("custom:")),
    bassGridExtensions: e.bassGridExtensions ?? null
  };
}
function qoe(e) {
  return {
    format: "xensonar-grid-library",
    version: 1,
    packageId: e.packageId ?? G6(),
    exportedAt: Date.now(),
    label: e.label,
    ...H6(e),
    warnings: e.warnings ?? []
  };
}
function Qoe(e) {
  return Dte(e);
}
function Uoe(e) {
  const t = JSON.parse(e),
    n = Wj({
      parsed: t,
      expectedFormat: "xensonar-grid-library",
      expectedVersion: 1,
      fallbackLabel: "Xensonar Grid Library",
      fallbackPackageId: G6()
    }),
    r = V6(t);
  if (!r) throw new Error("Grid library is missing from the package.");
  return { ...n, ...r };
}
function Koe(e, t) {
  zte(e, t, { prefix: "xensonar-grid" });
}
function IS() {
  return { activeRack: xp(), customTunings: FJ() };
}
function S4(e) {
  const t = TJ(e.customTunings),
    n = oh(e.activeRack);
  return (lj(n), { persistedCustomTunings: t, nextRack: n });
}
function W6(e, t, n = {}) {
  const r = n.fallbackLabel ?? "Imported item",
    a = n.importTag ?? "Import",
    o = e.trim() || r;
  if (!t.has(o)) return (t.add(o), o);
  let i = 2;
  for (; t.has(`${o} (${a} ${i})`);) i += 1;
  const s = `${o} (${a} ${i})`;
  return (t.add(s), s);
}
function $oe(e, t) {
  const n = new Map();
  for (const r of e) {
    const a = t(r);
    a && n.set(a, r);
  }
  return n;
}
function q6(e) {
  const { preferredId: t, usedIds: n, createId: r, isAcceptedId: a } = e;
  if ((a ? a(t) : !0) && !n.has(t)) return (n.add(t), t);
  const i = r();
  return (n.add(i), i);
}
function Xoe() {
  return `custom:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
function Yoe(e, t, n) {
  return {
    id: t,
    label: n,
    family: e.family,
    periodFamily: e.periodFamily,
    divisionKind: e.divisionKind === "ratio" && e.family !== "cji" ? "custom" : e.divisionKind,
    steps: e.steps,
    defaultModePolicy: e.defaultModePolicy,
    hotkeyCycleEligible: e.hotkeyCycleEligible !== !1,
    description: e.description,
    periodCents: e.periodCents,
    stepCents: [...e.stepCents].sort((r, a) => r - a),
    ...(e.stepRatios ? { stepRatios: e.stepRatios } : {}),
    builtIn: !1,
    updatedAt: e.updatedAt || Date.now()
  };
}
function v4(e, t) {
  return e ? (t.get(e) ?? e) : null;
}
async function Joe(e) {
  const t = IS(),
    n = e.activeRack ?? t.activeRack,
    r = qoe({
      label: e.label?.trim() || "Grid Library",
      selectedTuning: e.currentTuning,
      activeRack: n,
      customTunings: t.customTunings,
      warnings: []
    });
  return (
    Koe(Qoe(r), r.label),
    {
      archive: r,
      statusMessage: `Grid Package loaded: ${r.customTunings.length} custom grids · ${r.activeRack.length} rack slots.`
    }
  );
}
function Q6(e) {
  const t = IS(),
    r = [...(e.mode === "replace" ? [] : t.customTunings)],
    a = new Set(r.map((p) => p.id)),
    o = new Set(r.map((p) => p.label)),
    i = $oe(r, (p) =>
      Qx({
        label: p.label,
        family: p.family,
        periodFamily: p.periodFamily,
        divisionKind: p.divisionKind,
        steps: p.steps,
        defaultModePolicy: p.defaultModePolicy,
        hotkeyCycleEligible: p.hotkeyCycleEligible !== !1,
        description: p.description,
        periodCents: p.periodCents,
        stepCents: p.stepCents,
        ...(p.stepRatios ? { stepRatios: p.stepRatios } : {})
      })
    ),
    s = new Map();
  let l = 0,
    c = null;
  for (const p of e.payload.customTunings) {
    const f = p.contentHash ?? Qx(p),
      b = i.get(f);
    if (b) {
      s.set(p.archivedId, b.id);
      continue;
    }
    const g = q6({
        preferredId: p.archivedId,
        usedIds: a,
        createId: Xoe,
        isAcceptedId: (A) => A.startsWith("custom:")
      }),
      y = W6(p.label, o, { fallbackLabel: "Imported Grid" }),
      x = Yoe(p, g, y);
    (r.push(x), i.set(f, x), s.set(p.archivedId, g), (l += 1), c || (c = g));
  }
  if (e.mode === "replace") {
    const p = oh(e.payload.activeRack.map((g) => v4(g, s)).filter((g) => !!g)),
      f = S4({ activeRack: p, customTunings: r }),
      b = v4(e.payload.selectedTuning, s) ?? p[0] ?? e.fallbackCurrentTuning;
    return {
      mode: "replace",
      importedCount: l,
      persistedCustomTunings: f.persistedCustomTunings,
      nextRack: f.nextRack,
      nextSelectedTuning: b,
      idRemap: Object.fromEntries(s),
      statusMessage: `Grid Memory loaded as a working copy: ${e.payload.customTunings.length} custom grids · ${p.length} rack slots.`
    };
  }
  const d = S4({ activeRack: t.activeRack, customTunings: r });
  return {
    mode: e.mode === "differential" ? "differential" : "merge",
    importedCount: l,
    persistedCustomTunings: d.persistedCustomTunings,
    nextSelectedTuning: c,
    idRemap: Object.fromEntries(s),
    statusMessage:
      e.mode === "differential"
        ? `Grid Memory combined differentially: ${l} custom grids imported.`
        : `Grid Memory extended: ${l} custom grids imported.`
  };
} /* SCALA-01 (zone COLD): Scala .scl import/export as a thin adapter on the existing Grid library owner (LJ/hc/Kp/vF).
   Import: the .scl pitches become a custom grid (cents within the period, period = last pitch), saved like a grid built in the
   Period Workbench (0.1 c precision of that owner). Export: any grid (built-in or custom) as .scl; JI steps keep their ratios. */
function __xenScalaCents(token) {
  const t = String(token || "").trim();
  if (!t) throw Error("empty pitch");
  if (t.includes(".")) {
    const c = Number(t);
    if (!Number.isFinite(c)) throw Error('bad cents value "' + t + '"');
    return c;
  }
  const m = /^(\d+)(?:\/(\d+))?$/.exec(t);
  if (!m) throw Error('bad pitch "' + t + '"');
  const a = Number(m[1]),
    b = Number(m[2] || 1);
  if (!(a > 0 && b > 0)) throw Error('bad ratio "' + t + '"');
  return 1200 * Math.log2(a / b);
}
function __xenScalaParse(text, fileName) {
  const lines = String(text || "")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .filter((l) => !/^\s*!/.test(l));
  if (lines.length < 2) throw Error("Not a Scala file: description and note count are missing.");
  const description = lines[0].trim(),
    count = parseInt(lines[1].trim(), 10);
  if (!(count >= 1)) throw Error("Not a Scala file: the note count is missing.");
  const pitches = [],
    toks = [];
  for (let i = 2; i < lines.length && pitches.length < count; i++) {
    const tok = lines[i].trim().split(/\s+/)[0];
    if (!tok) continue;
    pitches.push(__xenScalaCents(tok));
    toks.push(tok);
  }
  if (pitches.length < count)
    throw Error("The file lists " + count + " notes but contains " + pitches.length + ".");
  const period = pitches[pitches.length - 1];
  if (!(period > 0)) throw Error("The last pitch (the period) must be above 1/1.");
  const steps = [0, ...pitches.slice(0, -1).filter((c) => c > 0 && c < period)].sort(
    (a, b) => a - b
  );
  const base = String(fileName || "")
    .replace(/\.scl$/i, "")
    .trim();
  const stepRatios = {};
  toks.forEach((tok, i) => {
    const m = /^(\d+)(?:\/(\d+))?$/.exec(tok);
    if (!m || i === toks.length - 1) return;
    const c = pitches[i];
    if (!(c > 0 && c < period)) return;
    let a = Number(m[1]),
      b = Number(m[2] || 1);
    const g = (x, y) => (y ? g(y, x % y) : x),
      d = g(a, b);
    a /= d;
    b /= d;
    if (a <= 9e15 && b <= 9e15) stepRatios[(Math.round(c * 10) / 10).toFixed(1)] = a + "/" + b;
  });
  return {
    label: (base || description || "Scala tuning").slice(0, 60),
    description,
    periodCents: period,
    stepCents: steps,
    stepRatios,
    ignored: count - 1 - (steps.length - 1)
  };
}
function __xenScalaImport(text, fileName) {
  const q = __xenScalaParse(text, fileName),
    tritave = Math.abs(q.periodCents - 1200 * Math.log2(3)) < 0.5;
  const allRatio =
    q.stepCents.length > 1 &&
    q.stepCents.slice(1).every((c) => q.stepRatios[(Math.round(c * 10) / 10).toFixed(1)]);
  const id = LJ({
    id: Voe(),
    label: q.label,
    family: allRatio ? "cji" : tritave ? "cdt" : "cdo",
    periodFamily: tritave ? "tritave" : "octave",
    divisionKind: allRatio ? "ratio" : "custom",
    steps: q.stepCents.length,
    defaultModePolicy: "church_projection",
    hotkeyCycleEligible: !0,
    description: "Scala · " + (q.description || q.label) + " · " + q.periodCents.toFixed(1) + "c",
    periodCents: q.periodCents,
    stepCents: q.stepCents,
    stepRatios: q.stepRatios,
    updatedAt: Date.now()
  });
  if (!id) throw Error("The Grid library refused this tuning.");
  return { id, ...q };
}
function __xenScalaWrite(id) {
  const def = hc(id);
  if (!def) throw Error("Unknown grid " + id);
  const period = vF(id),
    eps = 1e-4;
  const steps = Kp(id)
    .map(Number)
    .filter((c) => Number.isFinite(c) && c > eps && c < period - eps)
    .sort((a, b) => a - b);
  const ratio = (c) => {
    if (id !== "ji")
      return def.stepRatios ? def.stepRatios[(Math.round(c * 10) / 10).toFixed(1)] || null : null;
    const r = fc.find((x) => Math.abs(x.cents - c) < 0.05);
    return r && /^\d+\/\d+$/.test(r.label) ? r.label : null;
  };
  const per =
    Math.abs(period - 1200) < 1e-6
      ? "2/1"
      : Math.abs(period - 1200 * Math.log2(3)) < 0.05
        ? "3/1"
        : period.toFixed(5);
  const name =
    String(def.label || id)
      .replace(/[^\w.\- ]+/g, "_")
      .trim() || "grid";
  return {
    fileName: name + ".scl",
    text: [
      "! " + name + ".scl",
      "!",
      (def.label || id) + " · exported from XenSonar",
      " " + (steps.length + 1),
      "!",
      ...steps.map((c) => " " + (ratio(c) || c.toFixed(5))),
      " " + per,
      ""
    ].join("\n")
  };
}
function __xenScalaDownload(id) {
  const o = __xenScalaWrite(id),
    url = URL.createObjectURL(new Blob([o.text], { type: "text/plain" })),
    a = document.createElement("a");
  a.href = url;
  a.download = o.fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return o.fileName;
}
async function Zoe(e) {
  if (/\.scl$/i.test(e.file?.name || "")) {
    const q = __xenScalaImport(await e.file.text(), e.file.name);
    return {
      mode: "append",
      nextSelectedTuning: q.id,
      statusMessage:
        q.label +
        " imported from Scala: " +
        q.stepCents.length +
        " steps, period " +
        q.periodCents.toFixed(1) +
        " c" +
        (q.ignored > 0 ? " (" + q.ignored + " pitch(es) outside the period ignored)" : "") +
        ". It is in the library; drag it into the active rack to play it."
    };
  }
  const t = Uoe(await e.file.text()),
    n = Q6({
      payload: {
        selectedTuning: t.selectedTuning,
        activeRack: t.activeRack,
        customTunings: t.customTunings
      },
      mode: e.mode,
      fallbackCurrentTuning: e.fallbackCurrentTuning
    });
  __XenBassGrid.importExtensions(t.bassGridExtensions, n.idRemap, e.mode);
  return { archive: t, ...n };
}
function Cw(e = {}) {
  const t = P.useRef(new Map()),
    n = P.useRef(null),
    r = P.useCallback((p, f) => {
      f ? t.current.set(p, f) : t.current.delete(p);
    }, []),
    a = P.useCallback((p) => {
      n.current = {
        draggedId: p.draggedId,
        originVisibleIds: p.originVisibleIds.filter((f, b, g) => f && g.indexOf(f) === b),
        previewTarget: null,
        payload: p.payload
      };
    }, []),
    o = P.useCallback(() => {
      n.current = null;
    }, []),
    i = P.useCallback(() => n.current, []),
    s = P.useCallback(
      (p) => {
        const f = n.current;
        return !p ||
          !f ||
          !f.originVisibleIds.includes(p.entryId) ||
          (e.isSelfSwapTarget
            ? e.isSelfSwapTarget(p, f)
            : p.operation === "swap" && p.entryId === f.draggedId)
          ? null
          : p;
      },
      [e]
    ),
    l = P.useCallback(
      (p) => {
        const g = (n.current?.originVisibleIds ?? Array.from(t.current.keys()))
          .map((y) => {
            const x = t.current.get(y);
            if (!x) return null;
            const A = x.getBoundingClientRect();
            return { id: y, top: A.top, bottom: A.bottom };
          })
          .filter((y) => !!y);
        return s(zoe({ pointerY: p.clientY, rows: g }));
      },
      [s]
    ),
    c = P.useCallback(
      (p) => {
        const f = n.current;
        if (!f) return null;
        const b = l(p);
        return (b && (f.previewTarget = b), b);
      },
      [l]
    ),
    d = P.useCallback(() => {
      const p = n.current;
      return s(p?.previewTarget ?? null);
    }, [s]);
  return {
    beginDrag: a,
    clearDrag: o,
    getDropTarget: d,
    getSession: i,
    registerRow: r,
    updatePreviewFromDragEvent: c
  };
}
function eie(e) {
  const {
      open: t,
      currentTuning: n,
      activeRack: r,
      editor: a,
      draftClassification: o,
      onRackChange: i,
      onActivateTuning: s,
      onMessage: l,
      loadTuning: c,
      markSaved: d
    } = e,
    [p, f] = P.useState(n),
    [b, g] = P.useState(null),
    [y, x] = P.useState(""),
    [A, M] = P.useState(null),
    [v, w] = P.useState(0),
    R = P.useRef(null),
    k = P.useRef(null),
    I = P.useRef("merge"),
    E = Cw();
  P.useEffect(() => {
    t && (f(n), g(null), x(""));
  }, [t, n]);
  P.useEffect(() => {
    const onNativeOrder = () => w((v) => v + 1);
    window.addEventListener("xensonar:grid-tuning-library-updated", onNativeOrder);
    return () => window.removeEventListener("xensonar:grid-tuning-library-updated", onNativeOrder);
  }, []);
  const F = P.useMemo(() => cj(), [v]);
  P.useEffect(() => {
    t && R.current?.scrollIntoView({ block: "nearest" });
  }, [t, p, v]);
  const L = P.useMemo(() => Array.from({ length: wA }, (Q, ne) => r[ne] ?? null), [r]),
    B = Mw(
      y,
      L.map((Q, ne) => ({ id: String(ne), title: Q ? ti(F, Q) : `Slot ${ne + 1} empty` })),
      b?.source === "rack" ? String(b.fromIndex) : void 0
    ),
    O = new Set(B && B.operation !== "swap" ? B.highlightedEntryIds : []),
    T = (Q) => {
      i(Q.filter((ne) => !!ne));
    },
    _ = (Q, ne, ee = b) => {
      if (!ee) return;
      const ie = [...L],
        de = ie.findIndex((oe) => oe === ee.tuning);
      if (ee.source === "rack") {
        const oe = ie[ee.fromIndex] ?? null;
        if (!oe) return;
        if (ne === "swap") {
          const ue = ie[Q] ?? null;
          ((ie[ee.fromIndex] = ue), (ie[Q] = oe));
        } else {
          ie.splice(ee.fromIndex, 1);
          const ue = ne === "insert-before" ? Q : Q + 1,
            fe = ue > ee.fromIndex ? Math.max(0, ue - 1) : ue;
          ie.splice(Math.max(0, Math.min(ie.length, fe)), 0, oe);
        }
        (T(ie), l(`Active rack reordered: ${ti(F, oe)}.`));
        return;
      }
      if (de >= 0) {
        l(`${ti(F, ee.tuning)} is already in the active rack.`);
        return;
      }
      if (ne === "insert-before" || ne === "insert-after") {
        const oe = ne === "insert-before" ? Q : Q + 1;
        (ie.splice(Math.max(0, Math.min(ie.length, oe)), 0, ee.tuning), ie.splice(wA));
      } else ie[Q] = ee.tuning;
      (T(ie), l(`${ti(F, ee.tuning)} loaded into slot ${Q + 1} geladen.`));
    },
    G = (Q, showHud = true) => {
      const ne = E.updatePreviewFromDragEvent(Q);
      ne &&
        (Q.preventDefault(),
        showHud && M({ x: Q.clientX, y: Q.clientY }),
        x(Hy(ne.operation, ne.entryId)));
    },
    j = (Q) => {
      const ne = E.getSession();
      if (!ne) return;
      const ee = E.getDropTarget();
      (Q.preventDefault(),
        ee && _(Number(ee.entryId), ee.operation, ne.payload),
        E.clearDrag(),
        g(null),
        x(""),
        M(null));
    },
    N = () => {
      (E.clearDrag(), g(null), x(""), M(null));
    },
    W = (Q, ne, ee) => {
      Q0(Q.dataTransfer);
      const ie = { source: "rack", tuning: ne, fromIndex: ee };
      (E.beginDrag({
        draggedId: String(ee),
        originVisibleIds: L.map((de, oe) => String(oe)),
        payload: ie
      }),
        g(ie));
    },
    V = (Q, ne) => {
      Q0(Q.dataTransfer);
      const ee = { source: "library", tuning: ne };
      (E.beginDrag({
        draggedId: `library:${ne}`,
        originVisibleIds: L.map((ie, de) => String(de)),
        payload: ee
      }),
        g(ee));
    },
    U = (Q) => {
      const ne = L[Q];
      if (!ne) return;
      const ee = [...L];
      (ee.splice(Q, 1),
        ee.push(null),
        T(ee),
        l(`${ti(F, ne)} removed from the active rack. It remains available in the library.`));
    },
    H = (Q, ne) => {
      const ee = Q + ne;
      if (ee < 0 || ee >= wA) return;
      const ie = [...L],
        de = ie[Q];
      ((ie[Q] = ie[ee] ?? null), (ie[ee] = de ?? null), T(ie));
    },
    q = (Q) => {
      (f(Q), c(Q), s(Q));
    },
    K = (Q) => {
      (f(Q), c(Q));
    },
    Y = () => {
      const Q = a.editingCustomId ?? Voe(),
        ne = a.name.trim() || qx(a.periodFamily, a.periodCents, a.stepCents, a.jiTrackedCents),
        ee = LJ({
          id: Q,
          label: ne,
          family: o.family,
          periodFamily: a.periodFamily,
          divisionKind: o.divisionKind,
          steps: a.stepCents.length,
          defaultModePolicy: "church_projection",
          hotkeyCycleEligible: !0,
          description: `${o.label} · ${a.periodFamily === "tritave" ? "Tritave" : "Octave"} · ${a.periodCents.toFixed(1)}c`,
          periodCents: a.periodCents,
          stepCents: a.stepCents,
          stepRatios: __xenStepRatios(a.stepCents, a.jiTrackedCents),
          updatedAt: Date.now()
        });
      if (!ee) {
        l("Grid could not be saved.");
        return;
      }
      (w((ie) => ie + 1),
        f(ee),
        d(ee, ne),
        l(
          `${ne} saved. The grid is now in the library and is added to the active rack only via drag and drop.`
        ));
    },
    J = async (Q) => {
      if (!oT(Q)) return;
      try {
        if (!(await __xenDeleteLibraryEntry({ kind: "grid", id: Q, name: ti(F, Q) }, () => BJ(Q))))
          return;
      } catch (error) {
        l(error.message);
        return;
      }
      const ne = L.map((de) => (de === Q ? null : de)),
        ee = ne.find((de) => !!de) ?? "12edo";
      (r.includes(Q) && T(ne), w((de) => de + 1));
      const ie = n === Q ? ee : (r[0] ?? n);
      (f(ie), c(ie), n === Q && s(ie), l("Custom grid deleted from the library."));
    },
    Z = (Q) => {
      ((I.current = Q), k.current?.click());
    },
    te = async (Q) => {
      const ne = Q.target.files?.[0];
      if (((Q.target.value = ""), !!ne))
        try {
          const ee = await Zoe({ file: ne, mode: I.current, fallbackCurrentTuning: n });
          (w((ie) => ie + 1),
            ee.mode === "replace"
              ? (i(ee.nextRack),
                f(ee.nextSelectedTuning),
                c(ee.nextSelectedTuning),
                s(ee.nextSelectedTuning))
              : ee.nextSelectedTuning && (f(ee.nextSelectedTuning), c(ee.nextSelectedTuning)),
            l(ee.statusMessage));
        } catch (ee) {
          (console.error("[xensonar][grid-library][import]", ee),
            l(
              (/\.scl$/i.test(ne.name || "") ? "Scala file" : "Grid package") +
                " could not be loaded" +
                (ee instanceof Error ? ": " + ee.message : ".")
            ));
        }
    },
    X = async () => {
      const { statusMessage: Q } = await Joe({
        currentTuning: p,
        activeRack: r,
        label: "Grid Library"
      });
      l(Q);
    };
  return {
    selectedTuning: p,
    setSelectedTuning: f,
    dragPayload: b,
    rackDropTarget: y,
    dragHud: A,
    libraryOptions: F,
    activeRackSlots: L,
    selectedLibraryEntryRef: R,
    gridLibraryImportInputRef: k,
    rackDropPreview: B,
    rackInsertNeighborIds: O,
    registerRackRow: E.registerRow,
    handleRackDragOver: G,
    handleRackDrop: j,
    beginRackDrag: W,
    beginLibraryDrag: V,
    endDrag: N,
    handleRemoveFromRack: U,
    handleMoveRackEntry: H,
    selectRackTuning: q,
    selectLibraryTuning: K,
    handleSaveDraft: Y,
    handleDeleteCustom: J,
    requestGridLibraryImport: Z,
    handleGridLibraryImportInput: te,
    handleExportGridLibraryArchive: X
  };
}
function U6({
  open: e,
  currentTuning: t,
  currentMode: _cm,
  currentRootHz: _cr,
  activeRack: n,
  onClose: r,
  onRackChange: a,
  onActivateTuning: o,
  onResetRack: i,
  onUseInMelodicLoop: s
}) {
  /* GRID-MODES-01: tabs Tunings | Modes */ const [__wbTab, __setWbTab] = P.useState("tunings"),
    [__wbRev, __setWbRev] = P.useState(0);
  P.useEffect(() => {
    if (!e) return;
    const bump = () => __setWbRev((v) => v + 1),
      off =
        typeof __NodalBallGrid !== "undefined" && __NodalBallGrid.subscribe
          ? __NodalBallGrid.subscribe(bump)
          : null;
    if (typeof window !== "undefined") window.addEventListener("xensonar:grid-modes-changed", bump);
    return () => {
      off?.();
      if (typeof window !== "undefined")
        window.removeEventListener("xensonar:grid-modes-changed", bump);
    };
  }, [e]);
  const [l, c] = P.useState(""),
    d = Woe({ open: e, currentTuning: t, onMessage: c }),
    {
      editor: p,
      setEditor: f,
      selectedMarkerIndex: b,
      setSelectedMarkerIndex: g,
      centInput: y,
      setCentInput: x,
      jiMenuOpen: A,
      setJiMenuOpen: M,
      workbenchRef: v,
      draftClassification: w,
      workbenchMarkers: R,
      jiMenuStates: k,
      trackedJiCount: I,
      rebuildEqualDraft: E,
      updateSelectedMarker: F,
      toggleJiInterval: L,
      ratioText: __rt,
      setRatioText: __srt,
      addRatioInterval: __ar,
      beginMarkerDrag: B,
      markSaved: O,
      loadTuning: T
    } = d;
  (P.useEffect(() => {
    e && c("");
  }, [e, t]),
    P.useEffect(() => {
      if (!e) return;
      const se = document.body.style.overflow,
        xe = (Be) => {
          Be.key !== "Escape" &&
            [
              "ArrowUp",
              "ArrowDown",
              "ArrowLeft",
              "ArrowRight",
              "PageUp",
              "PageDown",
              "Home",
              "End",
              " "
            ].includes(Be.key) &&
            Be.preventDefault();
        };
      return (
        (document.body.style.overflow = "hidden"),
        window.addEventListener("keydown", xe, !0),
        () => {
          ((document.body.style.overflow = se), window.removeEventListener("keydown", xe, !0));
        }
      );
    }, [e]));
  const _ = eie({
      open: e,
      currentTuning: t,
      activeRack: n,
      editor: p,
      draftClassification: w,
      onRackChange: a,
      onActivateTuning: o,
      onMessage: c,
      loadTuning: T,
      markSaved: O
    }),
    {
      selectedTuning: G,
      setSelectedTuning: j,
      dragPayload: N,
      rackDropTarget: W,
      dragHud: V,
      libraryOptions: U,
      activeRackSlots: H,
      selectedLibraryEntryRef: q,
      gridLibraryImportInputRef: K,
      rackDropPreview: Y,
      rackInsertNeighborIds: J,
      registerRackRow: Z,
      handleRackDragOver: te,
      handleRackDrop: X,
      beginRackDrag: Q,
      beginLibraryDrag: ne,
      endDrag: ee,
      handleRemoveFromRack: ie,
      handleMoveRackEntry: de,
      selectRackTuning: oe,
      selectLibraryTuning: ue,
      handleSaveDraft: fe,
      handleDeleteCustom: he,
      requestGridLibraryImport: re,
      handleGridLibraryImportInput: le,
      handleExportGridLibraryArchive: Ae
    } = _;
  __useQuickActive("grid", t, ti(U, t), e, r);
  if (!e) return null;
  const ce = Y?.label ?? "",
    ge = Y?.targetLine ?? "",
    Ce = N ? ti(U, N.tuning) : "",
    Re = N?.source === "rack" ? `Slot ${N.fromIndex + 1}` : N ? "from Library" : "";
  const __liveSnap =
      typeof globalThis !== "undefined" && globalThis.__XenLiveGrid?.snapshot
        ? globalThis.__XenLiveGrid.snapshot()
        : null,
    __actTuningLabel = __liveSnap?.tuningLabel || ti(U, t) || String(t || ""),
    __actModeLabel =
      __liveSnap?.modeLabel ||
      (() => {
        try {
          return ti(Ka(t), _cm || "chromatic");
        } catch {
          return String(_cm || "Chromatic");
        }
      })(),
    __actStepsTxt =
      __liveSnap && __liveSnap.steps?.length
        ? ` (${__liveSnap.allowed.length}/${__liveSnap.steps.length})`
        : "",
    __actRootHz =
      Number.isFinite(__liveSnap?.rootHz) && __liveSnap.rootHz > 0
        ? __liveSnap.rootHz
        : Number.isFinite(_cr) && _cr > 0
          ? _cr
          : null,
    __actRootTxt = __actRootHz
      ? `${(Math.round(__actRootHz * 10) / 10).toFixed(1).replace(/\.0$/, "")} Hz`
      : "—";
  const __wbDialog = u.jsxs("div", {
    "data-xen-header-menu": "grid",
    tabIndex: -1,
    className:
      "fixed inset-0 z-[160] flex items-start justify-center overflow-hidden bg-black/70 px-4 pb-4 pt-4 sm:pt-6",
    style: { zIndex: 2000 },
    onClick: r,
    onKeyDownCapture: (se) => {
      if ((se.stopPropagation(), se.key === "Escape")) {
        (se.preventDefault(), r());
        return;
      }
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "PageUp",
        "PageDown",
        "Home",
        "End",
        " "
      ].includes(se.key) && se.preventDefault();
    },
    children: [
      u.jsx(Rw, {
        state: V,
        label: ce,
        title: ge,
        sourceTitle: Ce,
        sourceSubtitle: Re,
        tone: "fuchsia"
      }),
      u.jsxs("div", {
        className:
          "flex max-h-[calc(100vh-2rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-fuchsia-800/70 bg-neutral-950 p-4 text-[11px] shadow-2xl shadow-black/60",
        onClick: (se) => se.stopPropagation(),
        children: [
          u.jsxs("div", {
            className: "flex items-start justify-between gap-3",
            children: [
              u.jsxs("div", {
                children: [
                  u.jsxs("div", {
                    className: "flex flex-wrap items-center gap-2",
                    children: [
                      u.jsx("div", {
                        className: "text-[10px] uppercase tracking-[0.3em] text-fuchsia-300/80",
                        children: "🪜 Grid Workbench"
                      }),
                      u.jsxs("div", {
                        "data-xen-wb-active-summary": "true",
                        className:
                          "inline-flex flex-wrap items-center gap-2 rounded border border-fuchsia-500 bg-fuchsia-950/40 px-2.5 py-1 text-xs font-semibold text-fuchsia-50",
                        title: "Currently active Grid combination: Tuning · Mode · Root",
                        children: [
                          u.jsx("span", {
                            className: "text-[10px] uppercase tracking-[0.2em] text-fuchsia-300/80",
                            children: "Active"
                          }),
                          u.jsx("span", {
                            "data-xen-wb-active-tuning": "true",
                            className: "text-fuchsia-50",
                            children: __actTuningLabel
                          }),
                          u.jsx("span", { className: "text-fuchsia-300/60", children: "·" }),
                          u.jsx("span", {
                            "data-xen-wb-active-mode": "true",
                            className: "text-violet-200",
                            children: __actModeLabel + __actStepsTxt
                          }),
                          u.jsx("span", { className: "text-fuchsia-300/60", children: "·" }),
                          u.jsx("span", {
                            "data-xen-wb-active-root": "true",
                            className: "text-cyan-200",
                            children: "Root " + __actRootTxt
                          })
                        ]
                      })
                    ]
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-base font-semibold text-fuchsia-50",
                    children: "Active Cycling Rack, Tuning Library, and Period Workbench"
                  }),
                  u.jsx("div", {
                    className: "mt-1 text-fuchsia-100/75",
                    children:
                      "Compact management window. The library scrolls internally; rack and workbench remain fixed in the window."
                  })
                ]
              }),
              u.jsxs("div", {
                className: "relative flex flex-col items-end gap-1 flex-shrink-0",
                children: [
                  u.jsx("button", {
                    type: "button",
                    onClick: r,
                    className:
                      "rounded-full border border-fuchsia-800/70 px-3 py-1 text-base font-bold leading-none text-fuchsia-100 hover:bg-fuchsia-950/40",
                    children: "×"
                  }),
                  u.jsx(__XenBassGridEditor, { tuningId: G })
                ]
              })
            ]
          }),
          u.jsx("input", {
            ref: K,
            type: "file",
            accept: "application/json,.json,.scl",
            className: "hidden",
            onChange: (se) => {
              le(se);
            }
          }),
          u.jsx("div", {
            className: "mt-3 flex gap-2",
            role: "tablist",
            "aria-label": "Grid Workbench sections",
            children: [
              ["tunings", "Tunings"],
              ["modes", "Modes"]
            ].map(([k, l]) =>
              u.jsx(
                "button",
                {
                  type: "button",
                  role: "tab",
                  "aria-selected": __wbTab === k,
                  "data-xen-wb-tab": k,
                  onClick: () => __setWbTab(k),
                  className:
                    "rounded border px-3 py-1 text-[11px] uppercase tracking-[0.2em] " +
                    (__wbTab === k
                      ? "border-fuchsia-400/80 bg-fuchsia-900/40 text-fuchsia-50"
                      : "border-fuchsia-900/60 text-fuchsia-200/70 hover:bg-fuchsia-950/40"),
                  children: l
                },
                k
              )
            )
          }),
          __wbTab === "modes"
            ? u.jsx(XenModeWorkbench, { currentTuning: t })
            : u.jsxs("div", {
                className:
                  "mt-4 grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(17rem,0.9fr)_minmax(18rem,1fr)_minmax(23rem,1.05fr)]",
                children: [
                  u.jsx("div", {
                    className: "min-h-0 space-y-3 overflow-y-auto pr-1",
                    onWheelCapture: (se) => se.stopPropagation(),
                    children: u.jsxs("div", {
                      className: "rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                      children: [
                        u.jsxs("div", {
                          className: "mb-2 flex items-center justify-between gap-2",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className:
                                    "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                                  children: "Active Selection"
                                }),
                                u.jsx("div", {
                                  className: "text-[10px] leading-relaxed text-fuchsia-100/75",
                                  children:
                                    "Up to 11 slots. Nine are filled by default. Only this list is cycled."
                                })
                              ]
                            }),
                            u.jsxs("div", {
                              className: "flex items-center gap-2",
                              children: [
                                s
                                  ? u.jsx("button", {
                                      type: "button",
                                      onClick: () => {
                                        (s(G), c(`${ti(U, G)} is now used in Melodic Loop.`));
                                      },
                                      className:
                                        "rounded border border-violet-700/70 bg-violet-950/25 px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-violet-100 hover:bg-violet-900/30",
                                      children: "Use in Melodic Loop"
                                    })
                                  : null,
                                u.jsx("button", {
                                  type: "button",
                                  onClick: i,
                                  className:
                                    "rounded border border-fuchsia-800/70 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                  children: "Defaults"
                                })
                              ]
                            })
                          ]
                        }),
                        u.jsx("div", {
                          className: "grid grid-cols-1 gap-2",
                          "data-xen-sort-zone": "grid",
                          onDragOver: te,
                          onDrop: X,
                          children: H.map((se, xe) => {
                            const Be = se === t,
                              Ie = se === G,
                              Qe = PS(W),
                              Ne =
                                Qe?.operation === "swap" && Qe.entryId === String(xe) && N !== null,
                              Ue = J.has(String(xe)) && N !== null;
                            return u.jsx(
                              "div",
                              {
                                ref: (Ye) => {
                                  Z(String(xe), Ye);
                                },
                                className: "relative",
                                children: u.jsx("div", {
                                  className: `rounded-xl border px-3 py-2 ${se ? "bg-black/25" : "bg-black/10"} ${Ne ? "border-amber-400/80" : Ue ? "border-cyan-400/80" : N ? "border-fuchsia-700/70" : "border-neutral-800"}`,
                                  children: u.jsxs("div", {
                                    className: "flex items-start justify-between gap-3",
                                    children: [
                                      u.jsxs("button", {
                                        type: "button",
                                        ...__quickProps("grid", se ?? "", ti(U, se ?? ""), {
                                          zone: "grid",
                                          start: (Ye) => {
                                            if (se) Q(Ye, se, xe);
                                          },
                                          over: (Ye) => te(Ye, false),
                                          drop: X,
                                          end: ee,
                                          preview: () => (Y ? Y.label + " · " + Y.targetLine : "")
                                        }),
                                        onClick: () => {
                                          se && oe(se);
                                        },
                                        draggable: !!se,
                                        onDragStart: (Ye) => {
                                          se && Q(Ye, se, xe);
                                        },
                                        onDragEnd: ee,
                                        className: `min-w-0 flex-1 rounded-lg px-2 py-1 text-left ${se ? (Ie ? "bg-fuchsia-950/40 text-fuchsia-50" : "text-neutral-200 hover:bg-neutral-900/80") : "text-neutral-600"}`,
                                        children: [
                                          u.jsxs("div", {
                                            className:
                                              "text-[10px] uppercase tracking-[0.2em] text-neutral-500",
                                            children: ["Slot ", xe + 1]
                                          }),
                                          u.jsx("div", {
                                            className: `truncate font-semibold ${Be ? "text-cyan-200" : ""}`,
                                            children: se ? ti(U, se) : "empty"
                                          })
                                        ]
                                      }),
                                      se
                                        ? u.jsxs("div", {
                                            className: "flex shrink-0 items-center gap-1",
                                            children: [
                                              u.jsx("button", {
                                                type: "button",
                                                onClick: () => de(xe, -1),
                                                className:
                                                  "rounded border border-fuchsia-900/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                                children: "↑"
                                              }),
                                              u.jsx("button", {
                                                type: "button",
                                                onClick: () => de(xe, 1),
                                                className:
                                                  "rounded border border-fuchsia-900/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                                children: "↓"
                                              }),
                                              u.jsx("button", {
                                                type: "button",
                                                onClick: () => ie(xe),
                                                className:
                                                  "rounded border border-fuchsia-900/70 px-2 py-1 text-[10px] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                                children: "−"
                                              })
                                            ]
                                          })
                                        : u.jsx("div", {
                                            className:
                                              "shrink-0 rounded border border-dashed border-fuchsia-900/40 px-2 py-1 text-[10px] text-fuchsia-100/55",
                                            children: "Drop"
                                          })
                                    ]
                                  })
                                })
                              },
                              `slot-${xe}`
                            );
                          })
                        })
                      ]
                    })
                  }),
                  u.jsx("div", {
                    className: "flex min-h-0 flex-col",
                    children: u.jsxs("div", {
                      className:
                        "flex min-h-0 flex-1 flex-col rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                      children: [
                        u.jsxs("div", {
                          className: "mb-2 flex flex-wrap items-start justify-between gap-2",
                          children: [
                            u.jsxs("div", {
                              children: [
                                u.jsx("div", {
                                  className:
                                    "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                                  children: "Tuning Library"
                                }),
                                u.jsx("div", {
                                  className: "text-[10px] leading-relaxed text-fuchsia-100/75",
                                  children:
                                    "Custom grids are preserved here. Drag and drop them from here into the active rack."
                                })
                              ]
                            }),
                            u.jsx(Vj, {
                              compact: !0,
                              exportLabel: "Export Library Package",
                              replaceLabel: "Load Working Copy",
                              onExport: () => {
                                Ae();
                              },
                              onImport: re
                            }),
                            u.jsxs("div", {
                              className: "mt-1.5 flex flex-wrap justify-end gap-1.5",
                              "data-xen-scala": !0,
                              children: [
                                u.jsx("button", {
                                  type: "button",
                                  "data-xen-scala-import": !0,
                                  title:
                                    "Import a Scala .scl file as a custom grid (it lands in the library)",
                                  onClick: () => re("scala"),
                                  className:
                                    "rounded border border-fuchsia-700/70 px-2 py-1 text-[9px] uppercase tracking-[0.14em] text-fuchsia-100 hover:bg-fuchsia-950/30",
                                  children: "Import .scl"
                                }),
                                u.jsx("button", {
                                  type: "button",
                                  "data-xen-scala-export": !0,
                                  title: "Export the selected grid as a Scala .scl file",
                                  onClick: () => {
                                    try {
                                      c("Exported " + __xenScalaDownload(G) + ".");
                                    } catch (se) {
                                      c("Scala export failed: " + (se?.message || se));
                                    }
                                  },
                                  className:
                                    "rounded border border-fuchsia-700/70 px-2 py-1 text-[9px] uppercase tracking-[0.14em] text-fuchsia-100 hover:bg-fuchsia-950/30",
                                  children: "Export .scl"
                                })
                              ]
                            })
                          ]
                        }),
                        u.jsx("div", {
                          className: "min-h-0 flex-1 space-y-2 overflow-y-auto pr-1",
                          onWheelCapture: (se) => se.stopPropagation(),
                          children: U.map((se) => {
                            const xe = hc(se.value),
                              Be = G === se.value,
                              Ie = oT(se.value);
                            return u.jsx(
                              "div",
                              {
                                ref: Be ? q : null,
                                draggable: !0,
                                onDragStart: (Qe) => {
                                  ne(Qe, se.value);
                                },
                                onDragEnd: ee,
                                className: `rounded-xl border px-3 py-2 ${Be ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-neutral-800 bg-black/20 text-neutral-200 hover:bg-neutral-900/80"}`,
                                children: u.jsxs("div", {
                                  className: "flex items-start justify-between gap-3",
                                  children: [
                                    u.jsxs("button", {
                                      type: "button",
                                      draggable: true,
                                      ...__quickProps("grid", se.value, se.label, {
                                        zone: "grid",
                                        start: (Qe) => ne(Qe, se.value),
                                        over: (Ye) => te(Ye, false),
                                        drop: X,
                                        end: ee,
                                        preview: () => (Y ? Y.label + " · " + Y.targetLine : "")
                                      }),
                                      onClick: () => {
                                        ue(se.value);
                                      },
                                      className: "min-w-0 flex-1 text-left",
                                      children: [
                                        u.jsx("div", {
                                          className: "truncate font-semibold",
                                          children: [
                                            se.label,
                                            u.jsx(__QuickBadge, { kind: "grid", id: se.value })
                                          ]
                                        }),
                                        u.jsx("div", {
                                          className: "text-[10px] text-neutral-500",
                                          children: xe
                                            ? `${xe.family.toUpperCase()} · ${xe.periodFamily === "tritave" ? "Tritave" : "Octave"} · ${xe.steps} Schritte`
                                            : "Raster"
                                        })
                                      ]
                                    }),
                                    u.jsx("div", {
                                      className: "flex shrink-0 items-center gap-1",
                                      children: Ie
                                        ? u.jsx("button", {
                                            type: "button",
                                            onClick: () => he(se.value),
                                            className:
                                              "rounded border border-rose-900/70 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-rose-100 hover:bg-rose-950/40",
                                            children: "delete"
                                          })
                                        : null
                                    })
                                  ]
                                })
                              },
                              se.value
                            );
                          })
                        })
                      ]
                    })
                  }),
                  u.jsxs("div", {
                    className: "min-h-0 space-y-3 overflow-y-auto pr-1",
                    onWheelCapture: (se) => se.stopPropagation(),
                    children: [
                      u.jsxs("div", {
                        className: "rounded border border-fuchsia-900/50 bg-fuchsia-950/20 p-3",
                        children: [
                          u.jsxs("div", {
                            className: "flex items-start justify-between gap-3",
                            children: [
                              u.jsxs("div", {
                                children: [
                                  u.jsx("div", {
                                    className:
                                      "text-[10px] uppercase tracking-[0.25em] text-fuchsia-200/70",
                                    children: "Period Workbench"
                                  }),
                                  u.jsx("div", {
                                    className:
                                      "mt-1 text-[10px] leading-relaxed text-fuchsia-100/75",
                                    children:
                                      "Edit a period, drag markers, fine-tune in cents, then save it to the library."
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => {
                                  (T("12edo"), j("12edo"));
                                },
                                className:
                                  "rounded border border-fuchsia-800/70 px-3 py-2 text-[10px] uppercase tracking-[0.2em] text-fuchsia-100 hover:bg-fuchsia-950/40",
                                children: "Neu"
                              })
                            ]
                          }),
                          u.jsxs("div", {
                            className: "mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
                            children: [
                              u.jsx("div", {
                                className: "space-y-3",
                                children: u.jsxs("div", {
                                  className: "grid grid-cols-2 gap-3",
                                  children: [
                                    u.jsxs("label", {
                                      className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: "Period"
                                        }),
                                        u.jsx("button", {
                                          type: "button",
                                          onClick: () => E("octave", p.steps, dI.octave),
                                          className: `w-full rounded border px-3 py-2 ${p.periodFamily === "octave" ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/50 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                          children: "Octave"
                                        })
                                      ]
                                    }),
                                    u.jsxs("label", {
                                      className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: " "
                                        }),
                                        u.jsx("button", {
                                          type: "button",
                                          onClick: () => E("tritave", p.steps, dI.tritave),
                                          className: `w-full rounded border px-3 py-2 ${p.periodFamily === "tritave" ? "border-fuchsia-500 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/50 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                          children: "Tritave"
                                        })
                                      ]
                                    }),
                                    u.jsxs("label", {
                                      className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: "Total Cents"
                                        }),
                                        u.jsx("input", {
                                          type: "number",
                                          min: 400,
                                          max: 4e3,
                                          step: 0.1,
                                          value: p.periodCents,
                                          onChange: (se) =>
                                            f((xe) => ({
                                              ...xe,
                                              periodCents: Pi(
                                                Vl(
                                                  Number(se.target.value) || xe.periodCents,
                                                  400,
                                                  4e3
                                                )
                                              )
                                            })),
                                          onBlur: () =>
                                            f((se) => ({
                                              ...se,
                                              periodCents: Pi(Vl(se.periodCents, 400, 4e3))
                                            })),
                                          className:
                                            "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-1.5 text-sm text-fuchsia-50"
                                        })
                                      ]
                                    }),
                                    u.jsxs("div", {
                                      className:
                                        "relative space-y-1 text-[10px] text-fuchsia-100/80",
                                      children: [
                                        u.jsx("span", {
                                          className:
                                            "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                          children: " "
                                        }),
                                        u.jsx("button", {
                                          type: "button",
                                          onClick: () => M((se) => !se),
                                          className: `w-full rounded border px-3 py-1.5 ${A || I > 0 ? "border-emerald-500/60 bg-fuchsia-950/40 text-fuchsia-50" : "border-fuchsia-900/50 text-fuchsia-100 hover:bg-fuchsia-950/30"}`,
                                          children: "JI"
                                        }),
                                        A
                                          ? u.jsx("div", {
                                              className:
                                                "absolute left-0 top-full z-10 mt-1 w-[9.5rem] rounded border border-fuchsia-800/70 bg-[#12061f] p-2 shadow-xl shadow-black/50",
                                              children: u.jsx("div", {
                                                className:
                                                  "max-h-52 space-y-1 overflow-y-auto pr-1",
                                                children: aT.map((se) => {
                                                  const xe = k[se.label] ?? "idle";
                                                  return u.jsxs(
                                                    "button",
                                                    {
                                                      type: "button",
                                                      onClick: () => L(se.label, se.cents),
                                                      className: `block w-full rounded border px-2 py-1 text-left text-[10px] hover:bg-fuchsia-950/30 ${xe === "exact" ? "border-emerald-500/50 text-emerald-300" : xe === "shifted" ? "border-amber-500/50 text-amber-300" : "border-fuchsia-900/50 text-fuchsia-100"}`,
                                                      children: [
                                                        u.jsx("div", {
                                                          className: "font-medium",
                                                          children: [
                                                            se.label,
                                                            u.jsx(__QuickBadge, {
                                                              kind: "grid",
                                                              id: se.value
                                                            })
                                                          ]
                                                        }),
                                                        u.jsxs("div", {
                                                          className: "text-[9px] opacity-75",
                                                          children: [se.cents.toFixed(1), "c"]
                                                        })
                                                      ]
                                                    },
                                                    se.label
                                                  );
                                                })
                                              })
                                            })
                                          : null
                                      ]
                                    })
                                  ]
                                })
                              }),
                              u.jsxs("div", {
                                className: "space-y-3",
                                children: [
                                  u.jsxs("label", {
                                    className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                    children: [
                                      u.jsx("span", {
                                        className:
                                          "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                        children: "Pitch Steps"
                                      }),
                                      u.jsx("input", {
                                        type: "number",
                                        min: 2,
                                        max: __xenGridStepLimit,
                                        step: 1,
                                        value: p.steps,
                                        onChange: (se) =>
                                          E(
                                            p.periodFamily,
                                            Number(se.target.value) || 12,
                                            p.periodCents
                                          ),
                                        className:
                                          "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                      })
                                    ]
                                  }),
                                  u.jsxs("div", {
                                    className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                    children: [
                                      u.jsx("span", {
                                        className:
                                          "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                        children: "Basis"
                                      }),
                                      u.jsx("button", {
                                        type: "button",
                                        onClick: () =>
                                          E(p.periodFamily, p.steps, p.periodCents, !0),
                                        className:
                                          "w-full rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                        children: "Reset as Equal Tuning"
                                      })
                                    ]
                                  })
                                ]
                              })
                            ]
                          }),
                          u.jsx(__XenNativePeriodMarkerRack, {
                            editor: p,
                            markers: R,
                            selectedIndex: b,
                            onSelect: g,
                            onDrag: B,
                            containerRef: v,
                            classification: w
                          }),
                          u.jsxs("div", {
                            className: "mt-3 grid gap-3 md:grid-cols-[1fr_auto_auto]",
                            children: [
                              u.jsxs("label", {
                                className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                children: [
                                  u.jsxs("span", {
                                    className: "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                    children: ["Set Cents for Marker ", b]
                                  }),
                                  u.jsx("input", {
                                    type: "number",
                                    step: 0.1,
                                    value: y,
                                    onChange: (se) => x(se.target.value),
                                    onBlur: () => F(Number(y.replace(",", ".")) || 0),
                                    className:
                                      "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => F((p.stepCents[b] ?? 0) - 1),
                                className:
                                  "self-end rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                children: "− 1c"
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: () => F((p.stepCents[b] ?? 0) + 1),
                                className:
                                  "self-end rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                children: "+ 1c"
                              })
                            ]
                          }),
                          u.jsxs("form", {
                            className: "mt-3 grid gap-3 md:grid-cols-[1fr_auto]",
                            "data-xen-ratio-row": !0,
                            onSubmit: (se) => {
                              (se.preventDefault(), __ar(__rt));
                            },
                            children: [
                              u.jsxs("label", {
                                className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                children: [
                                  u.jsx("span", {
                                    className: "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                    children: "Add JI Ratio"
                                  }),
                                  u.jsx("input", {
                                    type: "text",
                                    "data-xen-ratio-input": !0,
                                    inputMode: "text",
                                    autoComplete: "off",
                                    spellCheck: !1,
                                    placeholder: "e.g. 81/64 or 11/8",
                                    value: __rt,
                                    onChange: (se) => __srt(se.target.value),
                                    className:
                                      "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "submit",
                                "data-xen-ratio-add": !0,
                                title:
                                  "Add the typed ratio as a new step: converted to cents above the root and inserted in order",
                                className:
                                  "self-end rounded border border-fuchsia-700/70 px-3 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-950/40",
                                children: "Add"
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className: "mt-1 text-[10px] leading-relaxed text-fuchsia-100/70",
                            "data-xen-ratio-preview": !0,
                            children: (() => {
                              try {
                                const q = __xenRatioStep(__rt, p.periodCents);
                                return (
                                  `${q.folded ? q.input + " → " : ""}${q.label} = ${Hoe(q.cents)} above the root` +
                                  (q.folded ? " (folded into the period)" : "")
                                );
                              } catch (q) {
                                return __rt.trim()
                                  ? q.message
                                  : "Any ratio a/b becomes cents above the root and joins this grid.";
                              }
                            })()
                          }),
                          u.jsxs("div", {
                            className: "mt-3 grid gap-3 md:grid-cols-[1fr_auto]",
                            children: [
                              u.jsxs("label", {
                                className: "space-y-1 text-[10px] text-fuchsia-100/80",
                                children: [
                                  u.jsx("span", {
                                    className: "uppercase tracking-[0.18em] text-fuchsia-200/70",
                                    children: "Speichertitel"
                                  }),
                                  u.jsx("input", {
                                    type: "text",
                                    value: p.name,
                                    onChange: (se) =>
                                      f((xe) => ({
                                        ...xe,
                                        name: se.target.value,
                                        nameTouched: !0
                                      })),
                                    className:
                                      "w-full rounded border border-fuchsia-900/50 bg-black/25 px-3 py-2 text-sm text-fuchsia-50"
                                  })
                                ]
                              }),
                              u.jsx("button", {
                                type: "button",
                                onClick: fe,
                                className:
                                  "self-end rounded border border-fuchsia-500 bg-fuchsia-950/35 px-4 py-2 text-sm font-semibold text-fuchsia-50 hover:bg-fuchsia-900/40",
                                children: "Save"
                              })
                            ]
                          }),
                          u.jsx("div", {
                            className:
                              "mt-2 rounded border border-fuchsia-900/40 bg-black/20 px-3 py-2 text-[10px] leading-relaxed text-fuchsia-100/75",
                            children: p.editingCustomId
                              ? "You are editing a saved custom grid. Saving updates only the library entry."
                              : "New grids start here from an EDO/EDT base and become available as library entries only after saving."
                          })
                        ]
                      }),
                      u.jsx("div", {
                        className: "min-h-[2.75rem]",
                        children: l
                          ? u.jsx("div", {
                              className:
                                "rounded border border-fuchsia-900/40 bg-black/20 px-3 py-2 text-[10px] text-fuchsia-100/80",
                              children: l
                            })
                          : null
                      })
                    ]
                  })
                ]
              })
        ]
      })
    ]
  });
  return typeof document !== "undefined" && typeof ao?.createPortal === "function"
    ? ao.createPortal(__wbDialog, document.body)
    : __wbDialog;
}
