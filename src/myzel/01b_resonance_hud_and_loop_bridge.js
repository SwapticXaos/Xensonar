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
function Boe(e, /** @type {number} */ t) {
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
function Pb(/** @type {string} */ e) {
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
    j = /** @type {any} */ (Doe({ material: s, rootFollow: l, drum: c, bass: d }));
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
              title: "Particle Echo · repeats the sounds of the particles (not Wave Starter or Keyboard). Click to switch it on or off."
            })
          ]
        })
      ]
    })
  });
}
const Ooe = 0.32;
let /** @type {HTMLCanvasElement | null} */ Ib = null;
function Hy(/** @type {import('../ts/live/metaMenu').OrderOperation} */ e, /** @type {string} */ t) {
  return `${e}:${t}`;
}
function PS(/** @type {string} */ e) {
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
function Mw(/** @type {string} */ e, t, /** @type {string | undefined} */ n) {
  const r = PS(e);
  if (!r) return null;
  if (r.operation === "swap") {
    if (n && r.entryId === n) return null;
    const c = t.find((d) => d.id === r.entryId);
    return c
      ? {
          operation: "swap",
          label: "SWAP",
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
    label: "SHOVE IN",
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
function nT(/** @type {string[]} */ e, t) {
  return e.length === t.length && e.every((n, r) => n === t[r]);
}
function Q0(/** @type {DataTransfer} */ e) {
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
function Pi(/** @type {number} */ e) {
  return Math.round(e * 10) / 10;
}
const __xenGridStepLimit = 256;
function rT(/** @type {number} */ e, /** @type {number} */ t) {
  return Array.from({ length: Math.max(1, e) }, (n, r) => Pi((r / Math.max(1, e)) * t));
}
const aT = fc.filter((e) => e.label !== "Root"),
  _A = 0.15,
  O6 = 0.25;
function joe(/** @type {number[]} */ e) {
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
function Goe(/** @type {string} */ e, /** @type {number} */ t, /** @type {number[]} */ n, r) {
  const a = z6(e, t, n, r).label,
    o = _6(r);
  return o > 0 && (a.includes("CDO") || a.includes("CDT")) ? `${a} +${o}` : a;
}
function y4(/** @type {number[]} */ e, t, /** @type {number} */ n) {
  const r = e[n];
  if (n <= 0 || typeof r != "number") return null;
  for (const [a, o] of Object.entries(t)) if (Math.abs(o - r) <= O6) return a;
  return null;
}
function oT(/** @type {string} */ e) {
  return e.startsWith("custom:");
}
function z6(/** @type {string} */ e, /** @type {number} */ t, /** @type {number[]} */ n, jt) {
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
function qx(/** @type {string} */ e, /** @type {number} */ t, /** @type {number[]} */ n, r = {}) {
  return Goe(e, t, n, r);
}
function x2(/** @type {string} */ e) {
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
function Hoe(/** @type {number} */ e) {
  return `${Pi(e).toFixed(1)}c`;
}
function Voe() {
  return `custom:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
} /* GRID-RATIO-01: a typed ratio (a/b, a:b, integer or decimal) becomes a step in cents above the root, folded into the period.
   With an octave (2/1) or tritave (3/1) period the ratio itself is folded (9/4 -> 9/8), so a step keeps an exact fraction.
   The Period Workbench owner stores steps at 0.1 c; Pi/_A are that owner's own rounding and "same step" tolerance. */
function __xenRatioStep(/** @type {string} */ text, /** @type {number} */ periodCents) {
  const t = String(text == null ? "" : text)
    .trim()
    .replace(/,/g, ".")
    .replace(/\s+/g, "");
  if (!t) throw Error("Type a ratio such as 81/64.");
  const m = /^(\d+(?:\.\d+)?|\.\d+)(?:[\/:](\d+(?:\.\d+)?|\.\d+))?$/.exec(t);
  if (!m) throw Error('"' + t + '" is not a ratio. Use a/b, for example 81/64 or 11/8.');
  const dec = (/** @type {string} */ x) => ((x && x.split(".")[1]) || "").length,
    d = Math.max(dec(m[1]), dec(m[2]));
  if (d > 9) throw Error("Use at most 9 decimals, or type the fraction.");
  let num = Math.round(Number(m[1]) * 10 ** d),
    den = Math.round(Number(m[2] === undefined ? "1" : m[2]) * 10 ** d);
  if (!(Number.isSafeInteger(num) && Number.isSafeInteger(den) && num > 0 && den > 0))
    throw Error(
      "Numerator and denominator must be positive whole numbers below 9\u00d710^15 (or short decimals)."
    );
  const gcd = (/** @type {number} */ x, /** @type {number} */ y) => (y ? gcd(y, x % y) : x),
    red = () => {
      const g = gcd(num, den);
      num /= g;
      den /= g;
    },
    per = Number(periodCents) || 1200;
  red();
  const raw = 1200 * (Math.log2(num) - Math.log2(den)),
    P = Math.abs(per - 1200) <= _A ? 2 : Math.abs(per - 1200 * Math.log2(3)) <= 0.5 ? 3 : 0;
  let /** @type {number} */ cents,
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
      s((I) => clampNum(I, 1, Math.max(1, a.stepCents.length - 1)));
    }, [a.stepCents.length]),
    P.useEffect(() => {
      const I = a.stepCents[i] ?? a.stepCents[1] ?? 0;
      p(Pi(I).toFixed(1));
    }, [i, a.stepCents]),
    P.useEffect(() => {
      if (l === null) return;
      const I = (/** @type {PointerEvent} */ F) => {
          const /** @type {HTMLElement} */ L = g.current;
          if (!L) return;
          const B = L.getBoundingClientRect(),
            O = Math.max(1, B.height - Eb - A2),
            _ = 1 - (clampNum(F.clientY - B.top, Eb, B.height - A2) - Eb) / O,
            G = Pi(_ * a.periodCents);
          (o((j) => {
            const N = [...j.stepCents],
              W = l <= 0 ? 0 : N[l - 1] + 1,
              V = l >= N.length - 1 ? j.periodCents - 1 : N[l + 1] - 1,
              U = Pi(clampNum(G, W, V)),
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
    M = (/** @type {string} */ I, /** @type {number} */ E, /** @type {number} */ F, L = !1) => {
      const B = clampNum(Math.round(E), 2, __xenGridStepLimit),
        O = Pi(clampNum(F, 400, 4e3)),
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
    v = (/** @type {number} */ I) => {
      i <= 0 ||
        o((E) => {
          const F = [...E.stepCents],
            L = i <= 0 ? 0 : F[i - 1] + 1,
            B = i >= F.length - 1 ? E.periodCents - 1 : F[i + 1] - 1,
            O = Pi(clampNum(I, L, B)),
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
    w = (/** @type {string} */ I, /** @type {number} */ E) => {
      o((F) => {
        const L = F.jiTrackedCents[I],
          B = { ...F.jiTrackedCents };
        if (typeof L == "number") {
          const j = F.stepCents.findIndex((N, W) => W > 0 && Math.abs(N - L) <= O6);
          if (j > 0) {
            const N = F.stepCents.filter((V, U) => U !== j);
            delete B[I];
            const W = clampNum(i > j ? i - 1 : i, 1, Math.max(1, N.length - 1));
            return (
              s(W),
              r(`${I} removed from the current grid.`),
              { ...F, steps: N.length, stepCents: N, jiTrackedCents: B }
            );
          }
        }
        const O = Pi(clampNum(E, 1, F.periodCents - 1)),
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
    __xenAddRatio = (/** @type {string} */ I) => {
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
    k = (/** @type {string} */ I) => {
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
function Koe(/** @type {string} */ e, t) {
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
function W6(/** @type {string} */ e, /** @type {Set<string>} */ t, n = {}) {
  const r = n.fallbackLabel ?? "Imported item",
    a = n.importTag ?? "Import",
    o = e.trim() || r;
  if (!t.has(o)) return (t.add(o), o);
  let i = 2;
  for (; t.has(`${o} (${a} ${i})`);) i += 1;
  const s = `${o} (${a} ${i})`;
  return (t.add(s), s);
}
function $oe(/** @type {import('../ts/live/gridTuning').GridTuning[]} */ e, t) {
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
/** @returns {import('../ts/runtime/workspaceImport').GridImportResult} */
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
