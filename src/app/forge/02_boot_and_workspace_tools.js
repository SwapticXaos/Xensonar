/**
 * Spectral Forge — Boot State, Brush/Tool Definitions & Workspace Helpers
 *
 * Part of js-010-main-bundle. Initializes Forge brush/tool catalogs, canvas grid
 * geometry helpers, and workspace serialization defaults shared across Forge rooms.
 */

function CEe(e) {
  const t = `#${e}`,
    n = Array.from(document.querySelectorAll(t));
  if (n.length === 1) return n[0];
  throw n.length === 0
    ? new Error(`Xensonar start failed: missing HTML mount node <div id="${e}"></div>.`)
    : new Error(`Xensonar start failed: expected exactly one ${t} element, found ${n.length}.`);
} /* WS-GUARD-01: last-resort React render fallback (not a promise rejection / browser-process watchdog). */
class __XenFatalBoundary extends P.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false, message: "" };
  }
  static getDerivedStateFromError(error) {
    return {
      failed: true,
      message: String(error?.message || error || "Unknown error").slice(0, 240)
    };
  }
  componentDidCatch(error, info) {
    console.error("[xensonar][root-guard]", error, info?.componentStack);
  }
  render() {
    return this.state.failed
      ? u.jsx("main", {
          role: "alert",
          "data-xen-root-recovery": "true",
          style: {
            minHeight: "100vh",
            background: "#0a0a0a",
            color: "#f5f5f5",
            fontFamily: "monospace",
            padding: "min(8vw,72px)"
          },
          children: u.jsxs("section", {
            style: { maxWidth: 640, border: "1px solid #b45309", padding: 24 },
            children: [
              u.jsx("h1", {
                style: { fontSize: 24, color: "#fde68a" },
                children: "XenSonar needs recovery"
              }),
              u.jsx("p", {
                children:
                  "An application rendering error was contained. The page was not automatically reloaded, to avoid discarding unsaved work."
              }),
              u.jsx("p", {
                style: { fontSize: 12, overflowWrap: "anywhere", opacity: 0.8 },
                children: this.state.message
              }),
              u.jsx("button", {
                type: "button",
                onClick: () => window.location.reload(),
                style: {
                  padding: "10px 18px",
                  marginTop: 16,
                  border: "1px solid #fde68a",
                  color: "#fde68a",
                  background: "transparent",
                  cursor: "pointer"
                },
                children: "Reload XenSonar"
              })
            ]
          })
        })
      : this.props.children;
  }
}
const kEe = CEe("root");
iY.createRoot(kEe).render(
  u.jsx(P.StrictMode, { children: u.jsx(__XenFatalBoundary, { children: u.jsx(REe, {}) }) })
);
window.__XenBoot?.mark("react-mount-requested");
function Da(e) {
  return Math.max(1, Math.min(__xenMaxPatternBars, Math.round(e || 1)));
}
function cc(e) {
  return Math.max(1, Math.min(16, Math.round(e || 1)));
}
function yu(e) {
  const t = cc(e);
  return t <= 1 ? [] : Array.from({ length: t - 1 }, (n, r) => (r + 1) / t);
}
function nR(e, t) {
  const n = cc(t);
  if (n <= 1) return [];
  const r = 1 / (n * 8),
    o = Array.from({ length: n - 1 }, (i, s) => {
      const l = (s + 1) / n;
      return Number.isFinite(e[s]) ? e[s] : l;
    })
      .sort((i, s) => i - s)
      .slice();
  for (let i = 0; i < o.length; i++) {
    const s = i == 0 ? r : o[i - 1] + r,
      l = i == o.length - 1 ? 1 - r : o[i + 1] - r;
    o[i] = Math.max(s, Math.min(l, o[i]));
  }
  return o;
}
function Zp(e, t, beatsPerBar = 4) {
  const n = Da(e),
    r = Math.max(1, Number.isFinite(t) ? t : 1),
    b = Math.max(1, Math.min(16, Math.round(beatsPerBar || 4)));
  return (n * b * 60) / r;
}
function i7(e, t) {
  if (!t) return -1;
  const n = e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    r = new RegExp(`${n}(\\d+)`).exec(t);
  return r ? Number(r[1]) : -1;
}
function s7(e) {
  return Math.max(0.25, Math.max(1, e.stepsPerBar) / Math.max(1, e.beatsPerBar || 4));
}
function PEe(e) {
  return Math.max(1, e.stepsPerBar * Math.max(1, e.bars));
}
function IEe(e, t = 4, n = 4) {
  const r = Math.max(1, Math.round(e)),
    a = Math.max(1, Math.round(t)),
    o = Math.max(1, Math.round(n)),
    i = [];
  for (let s = 0; s <= r; s += 1)
    i.push({ id: `bar-${s}`, beat: s * a, kind: "bar", repeatPerBar: !1, locked: !0, muted: !1 });
  if (o <= 1) return i;
  for (let s = 0; s < r; s += 1)
    for (let l = 1; l < o; l += 1) {
      const c = l / o;
      i.push({
        id: `guide-${s}-${l - 1}`,
        beat: (s + c) * a,
        kind: "guide",
        repeatPerBar: !0,
        locked: !1,
        muted: !1
      });
    }
  return i;
}
function EEe(e) {
  if (Number.isFinite(e.segmentCount))
    return Math.max(1, Math.min(16, Math.round(e.segmentCount ?? 4)));
  const t = Math.max(1, Math.round(e.bars ?? 1)),
    n = (e.timeGuideMarkers ?? []).filter((a) => a.kind === "guide").length,
    r = n > 0 ? Math.round(n / t) : 0;
  return Math.max(1, Math.min(16, r + 1 || 4));
}
function FEe(e, t) {
  const n = Math.max(0, t),
    r = s7(e),
    a = n / r,
    o = Math.max(1, e.beatsPerBar || 4),
    i = Math.floor(a / o) + 1,
    s = a - Math.floor(a / o) * o,
    l = Math.floor(s) + 1,
    c = Math.round((s - Math.floor(s)) * 100);
  return `${i}.${String(l).padStart(2, "0")}${c > 0 ? `+${c}` : ""}`;
}
const ag = { materialBase: "material-base", carrierPink: "carrier-integral-pink" };
function l7(e) {
  return typeof e == "string" && (e === ag.materialBase || e.startsWith(`${ag.materialBase}:`));
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */
function fs(e) {
  return (
    !!e && (l7(e.trackId) || e.noteClass === "material-base" || e.noteClass === "material-fragment")
  );
}
function u7(e) {
  return e?.noteClass === "material-fragment";
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function am(e) {
  return hc(e)?.periodFamily === "tritave" ? "tritave" : "octave";
}
function DEe(e) {
  return e === "tritave" ? 3 : 2;
}
function m7(e) {
  const t = Math.max(1, Math.round(e)),
    n = -Math.floor(t / 2);
  return Array.from({ length: t }, (r, a) => n + a);
}
function NL(e) {
  return i7("step-", e);
}
function OL(e) {
  return i7("line-", e);
}
function Li(e) {
  return s7(e);
}
function Mu(e) {
  return PEe(e);
}
function WS(e, t) {
  const n = Math.max(30, Math.min(1200, Number.isFinite(t) ? t : 220));
  return e.map((r, a) => ({
    id: `step-${a}`,
    label: r.label,
    ratio: r.hz / n,
    cents: r.cents,
    offsetCents: r.offsetCents,
    muted: r.muted
  }));
}
function Su(e) {
  return e.hz * Math.pow(2, (e.offsetCents ?? 0) / 1200);
}
function p7(e) {
  return [...e].sort((t, n) => Su(n) - Su(t)).map((t, n) => ({ ...t, id: `line-${n}` }));
}
function wa(e, t) {
  const n = OL(t.lineId),
    r = Number.isFinite(t.channelIndex) ? t.channelIndex : NL(t.stepId),
    a = n >= 0 ? n : r >= 0 ? r : 0,
    o = Math.max(0, Math.min(e.pitchLines.length || e.pitchSteps.length, e.pitchSteps.length) - 1);
  return Math.max(0, Math.min(o, a));
}
function cn(e, t) {
  const n = Li(e),
    r = Number.isFinite(t.startUnit) ? Number(t.startUnit) : null,
    a = Number.isFinite(t.startStep) ? Number(t.startStep) : null,
    o = Number.isFinite(t.startBeat) ? Number(t.startBeat) * n : null,
    i = r ?? a ?? o ?? 0;
  return Math.max(0, Math.min(Mu(e), i));
}
function yr(e, t) {
  const min = t.carrierGeometryVersion === 1 ? 1e-6 : 0.125,
    n = Li(e),
    r = Number.isFinite(t.durationUnits) ? Number(t.durationUnits) : null,
    a = Number.isFinite(t.lengthSteps) ? Number(t.lengthSteps) : null,
    o =
      Number.isFinite(t.startBeat) && Number.isFinite(t.endBeat)
        ? Math.max(min, (Number(t.endBeat) - Number(t.startBeat)) * n)
        : null,
    i = r ?? a ?? o ?? 1;
  return Math.max(min, Math.min(Mu(e), i));
}
function rR(e) {
  return Math.max(0, Number.isFinite(e.fadeInUnits) ? e.fadeInUnits : (e.fadeInSteps ?? 0));
}
function aR(e) {
  return Math.max(0, Number.isFinite(e.fadeOutUnits) ? e.fadeOutUnits : (e.fadeOutSteps ?? 0));
}
function _L(e, t) {
  if (!t) return;
  const n =
    typeof t.instrumentPresetOverride == "string" && t.instrumentPresetOverride.trim()
      ? t.instrumentPresetOverride
      : null;
  return n || e.tracks.find((r) => r.id === t.trackId)?.instrumentPreset;
}
function oR(e, t) {
  const n = _L(e, t);
  return typeof n != "string" || !n.startsWith("sample:") ? null : n.slice(7) || null;
}
const NEe = ["synth-live", "synth-frozen-sample", "material-import", "sample-block"];
function h7(e) {
  return typeof e == "string" && NEe.includes(e) ? e : null;
}
const OEe = 0;
function om(e) {
  return OEe;
}
function f7(e, t) {
  const n = h7(t?.renderSourceKind);
  if (n) return n;
  if (fs(t)) return "material-import";
  const r = _L(e, t);
  return typeof r == "string" && r.startsWith("sample:") ? "sample-block" : "synth-live";
}
function ll(e, t = 4, n = 4) {
  return IEe(e, t, n);
}
function qS(e) {
  return EEe(e);
}
function QS(e, t) {
  const n = wa(e, t),
    r = cn(e, t),
    a = yr(e, t),
    o = rR(t),
    i = aR(t),
    s = Li(e),
    l = r / s,
    c = (r + a) / s;
  return {
    ...t,
    channelIndex: n,
    octaveOffset: om(),
    lineId: e.pitchLines[n]?.id ?? `line-${n}`,
    stepId: e.pitchSteps[n]?.id ?? `step-${n}`,
    startUnit: r,
    startStep: Math.round(r),
    durationUnits: a,
    lengthSteps: Math.max(1, Math.round(a)),
    startBeat: l,
    endBeat: c,
    fadeInUnits: o,
    fadeInSteps: Math.round(o),
    fadeOutUnits: i,
    fadeOutSteps: Math.round(i),
    renderSourceKind: h7(t.renderSourceKind),
    localField: t.localField ? ai(t.localField) : null
  };
}
function pr(e, t) {
  const n = QS(e, t);
  return (Object.assign(t, n), t);
}
function g7(e, t, n) {
  if (t.length === 0) return [];
  const r = t.length - 1,
    a = WS(t, t[0]?.hz ?? 220),
    o = {
      pitchLines: t,
      pitchSteps: a,
      stepsPerBar: n?.stepsPerBar ?? 16,
      beatsPerBar: n?.beatsPerBar ?? 4,
      bars: n?.bars ?? 4
    };
  return e.map((i) => {
    const s = OL(i.lineId),
      l = Number.isFinite(i.channelIndex) ? i.channelIndex : NL(i.stepId),
      c = Math.max(0, Math.min(r, s >= 0 ? s : l >= 0 ? l : 0));
    return QS(o, { ...i, channelIndex: c, lineId: t[c]?.id ?? `line-${c}` });
  });
}
function aS(e, t) {
  return FEe(e, t);
}
function Ra(e) {
  return Math.max(1, e.pitchLines?.length || e.pitchSteps.length);
}
function b7(e) {
  return e.label.replace(/\s*\([^)]*Hz\)\s*$/i, "").trim();
}
function y7(e, t) {
  if (t.kind !== "bar") return !1;
  const n = Math.max(1, e.beatsPerBar || 4),
    r = Math.max(1, e.bars) * n;
  return t.beat > 0.001 && t.beat < r - 0.001;
}
function eh(e, t) {
  return t.kind === "guide" || y7(e, t);
}
function S7(e, t) {
  return t.muted !== !0 && eh(e, t);
}
function ni(e) {
  return e.timeGuideMarkers?.length ? e.timeGuideMarkers : ll(e.bars, e.beatsPerBar || 4, qS(e));
}
const il = {
    drumPattern: "broken_lilt",
    drumKit: "dusty_tape",
    bassPattern: "forge_fractured",
    barsInterpretation: 4,
    showGrid: !0,
    drumLaneKitOverrides: { ...Ky },
    drumLaneSettings: tm(Z0)
  },
  wM = {
    kick: "Kick",
    snare: "Snare",
    hatClosed: "Hat C",
    hatOpen: "Hat O",
    clap: "Clap",
    perc: "Perc"
  },
  RM = {
    kick: "#38bdf8",
    snare: "#f472b6",
    hatClosed: "#f59e0b",
    hatOpen: "#fbbf24",
    clap: "#c084fc",
    perc: "#34d399"
  };
function iR(e, t, n) {
  return {
    useCustom: n,
    presetSource: e,
    bars: t.bars,
    segmentsPerBar: t.segmentsPerBar,
    segmentMarkers: [...t.segmentMarkers],
    stepCount: t.stepCount,
    laneOrder: [...t.laneOrder],
    laneSteps: Object.fromEntries(t.laneOrder.map((r) => [r, [...(t.laneSteps[r] ?? [])]])),
    stepPrograms: {}
  };
}
function zL(e = il.barsInterpretation, t = 16, n) {
  const r = No(t),
    a = kL(il.drumPattern, e, r, n ?? _S(r));
  return iR(il.drumPattern, a, !1);
}
function jL(e) {
  return {
    ...il,
    ...(e ?? {}),
    drumLaneKitOverrides: bc(e?.drumLaneKitOverrides),
    drumLaneSettings: yg(e?.drumLaneSettings)
  };
}
function v7(e) {
  const t = jL(e);
  return {
    ...t,
    drumLaneKitOverrides: { ...t.drumLaneKitOverrides },
    drumLaneSettings: tm(t.drumLaneSettings)
  };
}
function im(e) {
  const t = Math.max(1, e.bars || 1),
    n = No(e.segmentsPerBar || Math.round((e.stepCount || 16) / t) || 16);
  return {
    useCustom: e.useCustom,
    presetSource: e.presetSource,
    bars: t,
    segmentsPerBar: n,
    segmentMarkers: sl(e.segmentMarkers, n),
    stepCount: Math.max(n, Math.round(e.stepCount || t * n)),
    laneOrder: [...e.laneOrder],
    laneSteps: Object.fromEntries(e.laneOrder.map((r) => [r, [...(e.laneSteps[r] ?? [])]])),
    stepPrograms: efe(e.stepPrograms),
    sampleSlots: __f52NormalizeSampleSlots(e.sampleSlots)
  };
}
function wg(e, t, n = e.segmentsPerBar, r = e.segmentMarkers) {
  const a = Math.max(1, Math.round(t || 1)),
    o = No(n || 16),
    i = a * o,
    s = im(e);
  return (
    (s.bars = a),
    (s.segmentsPerBar = o),
    (s.segmentMarkers = sl(r, o)),
    (s.stepCount = i),
    s.laneOrder.forEach((l) => {
      const c = s.laneSteps[l] ?? [];
      s.laneSteps[l] = Array.from({ length: i }, (d, p) => c[p] ?? 0);
    }),
    (s.stepPrograms = tfe(s.stepPrograms, { laneOrder: s.laneOrder, stepCount: i })),
    s
  );
}
function A7(e) {
  return e <= 0 ? 0.62 : e < 0.8 ? 0.86 : e < 0.97 ? 1 : 0;
}
function GL(e) {
  return e.laneOrder.reduce((t, n) => t + (e.laneSteps[n] ?? []).filter((r) => r > 0).length, 0);
}
const HL = 96;
function CM(e) {
  return `${b7(e)} (${Su(e).toFixed(1)}Hz)`;
}
function th(e) {
  const t = sR(e.tuning, e.baseHz),
    n = new Map((e.pitchLines ?? []).map((s, l) => [l, s.offsetCents])),
    r = t.map((s, l) => ({ ...s, offsetCents: n.get(l) ?? 0 })),
    a = WS(r, e.baseHz),
    o = g7(e.notes, r, e),
    i = o.some((s) => s.id === e.selectedNoteId) ? e.selectedNoteId : (o[0]?.id ?? null);
  return { nextPitchLines: r, nextPitchSteps: a, nextNotes: o, validSelectedNoteId: i };
}
function VL(e, t, n) {
  const r = e.pitchLines?.length
      ? e.pitchLines
      : (e.pitchSteps ?? []).map((x, A) => ({
          id: `line-${A}`,
          label: x.label,
          hz: 220 * Math.max(0.1, x.ratio || 1),
          ratio: x.ratio,
          cents: x.cents,
          offsetCents: x.offsetCents,
          muted: x.muted,
          presetIndex: A
        })),
    a = n + 18,
    o = Math.max(a + 40, t - 18),
    i = Math.max(40, o - a);
  if (!r.length)
    return {
      bodyTop: a,
      bodyBottom: o,
      lineYs: [],
      nearestLineIndex: (x) => -1,
      bandTop: (x) => a,
      bandBottom: (x) => o
    };
  const s = r.map((x) => Math.max(1, Su(x))),
    l = Math.log2(Math.min(...s)),
    c = Math.log2(Math.max(...s)),
    d = Math.max(1e-6, c - l),
    f = 1 / Math.max(1, Math.min(12, e.zoomY ?? 1)),
    b = Math.max(0, 1 - f),
    g = Math.max(0, Math.min(b, (e.scrollY ?? 0) * b)),
    y = s.map((x) => {
      const M = ((Math.log2(x) - l) / d - g) / Math.max(1e-6, f);
      return o - M * i;
    });
  return {
    bodyTop: a,
    bodyBottom: o,
    lineYs: y,
    nearestLineIndex: (x) => {
      let A = 0,
        M = 1 / 0;
      for (let v = 0; v < y.length; v += 1) {
        const w = Math.abs(y[v] - x);
        w < M && ((A = v), (M = w));
      }
      return A;
    },
    bandTop: (x) => {
      const A = Math.max(0, Math.min(y.length - 1, x)),
        M = y[A],
        v = A > 0 ? y[A - 1] : a;
      return A > 0 ? (v + M) * 0.5 : a;
    },
    bandBottom: (x) => {
      const A = Math.max(0, Math.min(y.length - 1, x)),
        M = y[A],
        v = A < y.length - 1 ? y[A + 1] : o;
      return A < y.length - 1 ? (M + v) * 0.5 : o;
    }
  };
}
function WL(e, t) {
  const n = e.lineYs[t] ?? e.bodyTop,
    r = t > 0 ? (e.lineYs[t - 1] + n) * 0.5 : e.bodyTop,
    a = t < e.lineYs.length - 1 ? (n + e.lineYs[t + 1]) * 0.5 : e.bodyBottom,
    o = Math.max(9, a - r),
    i = Math.max(6, Math.min(14, o * 0.42)),
    s = Math.max(4, Math.min(10, o * 0.42));
  return { lineY: n, top: r, bottom: a, noteH: i, hitPadY: s, y: n - i * 0.5 };
}
function og(e, t, n, r) {
  const a = wa(e, t),
    o = cn(e, t),
    i = o + yr(e, t),
    s = r.gutterW + (Math.max(o, r.scrollStart) - r.scrollStart) * r.cellW,
    l = Math.min(i, r.scrollStart + r.visibleSteps) - Math.max(o, r.scrollStart),
    c = Math.max(6, l * r.cellW),
    d = WL(n, a),
    p = c >= 12 ? Math.min(12, Math.max(6, c * 0.18)) : 0;
  return {
    lineIndex: a,
    x: s,
    w: c,
    y: d.y,
    noteH: d.noteH,
    hitPadY: d.hitPadY,
    lineRect: d,
    handleW: p
  };
}
function sR(e, t) {
  const n = Math.max(30, Math.min(1200, Number.isFinite(t) ? t : 220)),
    r = am(e),
    a = AF(e),
    o = 1200 * Math.log2(a),
    i = (() => {
      if (e === "ji")
        return RW.map((y, x) => ({
          label: y.label,
          ratio: y.ratio,
          cents: y.cents,
          presetIndex: x
        }));
      const b = hc(e),
        g = Kp(e),
        __sr = b?.stepRatios;
      return e === "bp"
        ? zSe.map((y, x) => ({
            label: `BP ${x + 1}`,
            ratio: y,
            cents: 1200 * Math.log2(y),
            presetIndex: x
          }))
        : g.map((y, x) => ({
            label:
              e === "gamelan"
                ? `Pelog ${x + 1}`
                : e === "maqam"
                  ? `Rast ${x + 1}`
                  : __sr
                    ? x === 0
                      ? "Root"
                      : (__sr[(Math.round(y * 10) / 10).toFixed(1)] ?? `${Math.round(y)}c`)
                    : `${b?.label ?? e} ${x + 1}`,
            ratio: Math.pow(2, y / 1200),
            cents: y,
            presetIndex: x
          }));
    })(),
    s = HL,
    l = Math.max(1, i.length),
    c = Math.max(2, Math.min(5, Math.floor(s / l) || 1)),
    d = m7(c),
    p = r === "tritave" ? "T" : "O",
    f = d.flatMap((b) =>
      i.map((g, y) => {
        const x = Math.pow(a, b),
          A = n * g.ratio * x;
        return {
          id: `line-${b}-${y}`,
          label: `${g.label} · ${p}${b}`,
          hz: A,
          ratio: g.ratio * x,
          cents: g.cents + b * o,
          offsetCents: 0,
          muted: !1,
          presetIndex: g.presetIndex + d.indexOf(b) * l
        };
      })
    );
  return p7(f);
}
function qL(e) {
  return Math.max(0, Math.min(1, e));
}
const cE = {
  jazz: {
    id: "jazz",
    label: "Pulsbogen",
    tuning: "12edo",
    baseHz: 220,
    rootLabel: "A",
    repetitionModel: "octave",
    instrumentPresets: {
      bass: "drone:dark_sub",
      companion: "wave:reed_sigh",
      aux: "particle:chime",
      texture: "drone:fjord_tape"
    },
    defaultTrackPatterns: {
      bass: "patternA",
      companion: "patternB",
      aux: "patternC",
      texture: "patternA"
    }
  },
  classical: {
    id: "classical",
    label: "Ji Halo",
    tuning: "ji",
    baseHz: 196,
    rootLabel: "G",
    repetitionModel: "octave",
    instrumentPresets: {
      bass: "drone:cello",
      companion: "resident:resonance_pipe",
      aux: "particle:kalimba",
      texture: "drone:vocal_choir"
    },
    defaultTrackPatterns: {
      bass: "patternA",
      companion: "patternC",
      aux: "patternB",
      texture: "patternA"
    }
  },
  oriental: {
    id: "oriental",
    label: "Orient",
    tuning: "maqam",
    baseHz: 293.66,
    rootLabel: "D",
    repetitionModel: "octave",
    instrumentPresets: {
      bass: "subPulse",
      companion: "airPluck",
      aux: "metalBloom",
      texture: "bowGlass"
    },
    defaultTrackPatterns: {
      bass: "patternA",
      companion: "patternC",
      aux: "patternB",
      texture: "patternA"
    }
  },
  jazz31: {
    id: "jazz31",
    label: "31 EDO Mikrotonale Jazz-Komposition",
    tuning: "31edo",
    baseHz: 164.81,
    rootLabel: "E",
    repetitionModel: "octave",
    bars: 8,
    instrumentPresets: {
      bass: "wave:deep_sub",
      companion: "particle:marimba",
      aux: "saxLead",
      texture: "amberPad"
    },
    trackVolumes: { bass: 0.86, companion: 0.68, aux: 0.78, texture: 0.48 },
    trackPans: { bass: 0, companion: -0.28, aux: 0.16, texture: 0.34 },
    defaultTrackPatterns: {
      bass: "patternA",
      companion: "patternA",
      aux: "patternA",
      texture: "patternA"
    }
  },
  jazz12: {
    id: "jazz12",
    label: "12 EDO Jazz-Komposition",
    tuning: "12edo",
    baseHz: 233.08,
    rootLabel: "Bb",
    repetitionModel: "octave",
    bars: 8,
    instrumentPresets: {
      bass: "wave:soft_pluck",
      companion: "wave:glass_ping",
      aux: "wave:reed_sigh",
      texture: "drone:warm_pad"
    },
    trackVolumes: { bass: 0.92, companion: 0.66, aux: 0.78, texture: 0.46 },
    trackPans: { bass: -0.08, companion: -0.32, aux: 0.22, texture: 0.36 },
    defaultTrackPatterns: {
      bass: "patternA",
      companion: "patternA",
      aux: "patternA",
      texture: "patternA"
    }
  },
  baroqueJi: {
    id: "baroqueJi",
    label: "Barocke Fuge (Just Intonation)",
    tuning: "ji",
    baseHz: 293.66,
    rootLabel: "D",
    repetitionModel: "octave",
    bars: 8,
    instrumentPresets: {
      bass: "haloStrings",
      companion: "wave:clean_pluck",
      aux: "reedTone",
      texture: "wave:bell_tone"
    },
    trackVolumes: { bass: 0.76, companion: 0.72, aux: 0.7, texture: 0.74 },
    trackPans: { bass: -0.22, companion: -0.12, aux: 0.18, texture: 0.3 },
    defaultTrackPatterns: {
      bass: "patternA",
      companion: "patternA",
      aux: "patternA",
      texture: "patternA"
    }
  }
};
function x7(e) {
  return cE[e ?? "jazz"] ?? cE.jazz;
}
function Lp(e, t = 0) {
  return e === "bass"
    ? "Instrument 1"
    : e === "companion"
      ? "Instrument 2"
      : e === "aux"
        ? "Instrument 3"
        : e === "texture"
          ? "Instrument 4"
          : `Instrument ${t + 1}`;
}
const Vp = [
  {
    id: "bass",
    label: Lp("bass", 0),
    color: "#38bdf8",
    volume: 0.9,
    instrumentRole: "bass",
    instrumentPreset: "subPulse",
    patternPresetId: "patternA",
    pan: 0,
    enabled: !0
  },
  {
    id: "companion",
    label: Lp("companion", 1),
    color: "#c084fc",
    volume: 0.72,
    instrumentRole: "companion",
    instrumentPreset: "reedTone",
    patternPresetId: "patternB",
    pan: 0,
    enabled: !0
  },
  {
    id: "aux",
    label: Lp("aux", 2),
    color: "#f59e0b",
    volume: 0.65,
    instrumentRole: "aux",
    instrumentPreset: "airPluck",
    patternPresetId: "patternC",
    pan: 0,
    enabled: !0
  },
  {
    id: "texture",
    label: Lp("texture", 3),
    color: "#34d399",
    volume: 0.62,
    instrumentRole: "texture",
    instrumentPreset: "glassPad",
    patternPresetId: "patternB",
    pan: 0,
    enabled: !0
  }
]; // Four initial instruments, expandable to eight; imported material lanes do not consume slots.
const MELODIC_INSTRUMENT_LIMIT = 8;
const MELODIC_EXTRA_TRACKS = [
  {
    id: "instrument5",
    color: "#fb7185",
    instrumentPreset: "reedTone",
    instrumentRole: "companion",
    pan: 0
  },
  {
    id: "instrument6",
    color: "#facc15",
    instrumentPreset: "airPluck",
    instrumentRole: "aux",
    pan: 0
  },
  {
    id: "instrument7",
    color: "#818cf8",
    instrumentPreset: "glassPad",
    instrumentRole: "texture",
    pan: 0
  },
  {
    id: "instrument8",
    color: "#f0abfc",
    instrumentPreset: "subPulse",
    instrumentRole: "bass",
    pan: 0
  }
].map((track, index) => ({
  ...track,
  label: Lp(track.id, index + 4),
  volume: 0.65,
  patternPresetId: "patternA",
  enabled: true
}));

/* xen-lazy:canonical */

// P4B-L4: reverse opt-in slot additions without touching the first four lanes.
// Called only after the UI confirms removal when the lane contains notes.

/* xen-lazy:canonical */

/* xen-lazy:canonical */

function Xa(e) {
  return Mu(e);
}
function QL(e) {
  return e === "quartal"
    ? [0, 3, 6]
    : e === "cluster"
      ? [0, 1, 2, 4]
      : e === "open5"
        ? [0, 4, 8]
        : [0, 2, 4];
}
function Fi(e, t) {
  return QS(e, {
    id: crypto.randomUUID(),
    trackId: t.trackId,
    channelIndex: Math.max(0, Math.min(Ra(e) - 1, t.channelIndex)),
    octaveOffset: om(),
    startUnit: t.startUnit,
    durationUnits: t.durationUnits,
    fadeInUnits: t.fadeInUnits ?? 0,
    fadeOutUnits: t.fadeOutUnits ?? 0,
    velocity: t.velocity ?? 0.72
  });
}
function M7(e, t) {
  const n = Math.max(0, Math.round(t.strumUnits ?? 0));
  return QL(t.voicing)
    .map((r, a) => {
      const o = Math.min(Ra(e) - 1, t.rootChannelIndex + r);
      return o < 0
        ? null
        : {
            trackId: t.trackId,
            channelIndex: o,
            startUnit: t.startUnit + a * n,
            durationUnits: t.durationUnits
          };
    })
    .filter((r) => !!r);
}
function w7(e, t) {
  const n = Math.max(0, Math.round(t.strumUnits ?? 0)),
    r = Math.max(0, Math.min(0.3, t.velocitySlope ?? 0.08)),
    a = Xa(e);
  return QL(t.voicing)
    .map((o, i) => {
      const s = Math.min(Ra(e) - 1, t.rootChannelIndex + o);
      if (s < 0) return null;
      const l = Math.min(a - 0.125, t.startUnit + i * n);
      return Fi(e, {
        trackId: t.trackId,
        channelIndex: s,
        startUnit: l,
        durationUnits: t.durationUnits,
        octaveOffset: t.octaveOffset,
        fadeInUnits: i === 0 ? 0 : 1,
        fadeOutUnits: 1,
        velocity: qL(t.velocity - i * r)
      });
    })
    .filter((o) => !!o);
}
function nl(e) {
  return Math.max(0.125, Number.isFinite(e) ? e : 0.125);
}
function UL(e, t) {
  const n = Xa(t),
    r = [],
    a = (c, d, p, f, b = -1, g = 0.88) => {
      d >= n ||
        r.push(
          Fi(t, {
            trackId: c,
            channelIndex: p,
            startUnit: d,
            durationUnits: nl(Math.min(f, n - d)),
            velocity: g,
            fadeOutUnits: 1
          })
        );
    },
    o = 0,
    i = Math.min(6, Ra(t) - 1),
    s = Math.min(3, Ra(t) - 1),
    l = Math.min(9, Ra(t) - 1);
  if (e === "forge_braided") {
    for (let c = 0; c < t.bars; c++) {
      const d = c * t.stepsPerBar;
      (a("bass", d + 0, o, 3),
        a("bass", d + 4, i, 2, -1, 0.8),
        a("bass", d + 8, s, 3, -1, 0.78),
        a("bass", d + 12, l, 2, -1, 0.76));
    }
    return r;
  }
  if (e === "forge_rooted" || e === "offbeat") {
    for (let c = 0; c < t.bars; c++) {
      const d = c * t.stepsPerBar;
      (a("bass", d + 0, o, 2),
        a("bass", d + 4, o, 2),
        a("bass", d + 8, i, 2, -1, 0.82),
        a("bass", d + 12, o, 2));
    }
    return r;
  }
  if (e === "walking") {
    for (let c = 0; c < n; c += 2) {
      const d = [o, s, i, l][Math.floor(c / 2) % 4] ?? o;
      a("bass", c, d, 2, -1, 0.74);
    }
    return r;
  }
  if (e === "arpeggio") {
    for (let c = 0; c < n; c += 1) {
      const d = [o, s, i, l][c % 4] ?? o;
      a("bass", c, d, 1, 0, 0.66);
    }
    return r;
  }
  for (let c = 0; c < t.bars; c++) {
    const d = c * t.stepsPerBar;
    (a("bass", d + 0, o, 2),
      a("bass", d + 3, o, 1, -1, 0.8),
      a("bass", d + 6, i, 1, -1, 0.76),
      a("bass", d + 8, o, 2),
      a("bass", d + 12, s, 2, -1, 0.7));
  }
  return r;
}
function R7(e, t) {
  const n = Xa(t),
    r = [],
    a = (c, d, p, f = 0, b = 0.62) => {
      c >= n ||
        r.push(
          Fi(t, {
            trackId: "companion",
            channelIndex: d,
            startUnit: c,
            durationUnits: nl(Math.min(p, n - c)),
            velocity: b,
            fadeOutUnits: Math.min(4, p)
          })
        );
    },
    o = 0,
    i = Math.min(3, Ra(t) - 1),
    s = Math.min(6, Ra(t) - 1),
    l = Math.min(8, Ra(t) - 1);
  if (e === "forge_braided") {
    for (let c = 0; c < t.bars; c++) {
      const d = c * t.stepsPerBar;
      (a(d + 0, o, 6, 0, 0.54),
        a(d + 4, i, 6, 0, 0.5),
        a(d + 8, s, 6, 0, 0.5),
        a(d + 12, l, 4, 0, 0.46));
    }
    return r;
  }
  if (e === "arpeggio") {
    for (let c = 0; c < n; c += 2) {
      const d = [o, i, s, l][Math.floor(c / 2) % 4] ?? o;
      a(c, d, 2, 1, 0.5);
    }
    return r;
  }
  for (let c = 0; c < t.bars; c++) {
    const d = c * t.stepsPerBar;
    (a(d + 0, o, 8, 0, 0.48), a(d + 8, s, 8, 0, 0.48));
  }
  return r;
}
function US(e) {
  return Vp.find((t) => t.id === e)?.patternPresetId ?? "patternA";
}
function _Ee(e, t, n) {
  const r = Math.max(0, Ra(e) - 1),
    a = (s) => Math.max(0, Math.min(r, Math.round(r * s))),
    o = {
      jazz: {
        bass: [0.7, 0.76, 0.81, 0.85, 0.89, 0.93, 0.97],
        companion: [0.42, 0.48, 0.54, 0.6, 0.66, 0.72, 0.78],
        aux: [0.26, 0.32, 0.38, 0.44, 0.5, 0.56, 0.62],
        texture: [0.08, 0.14, 0.2, 0.26, 0.32, 0.38, 0.44]
      },
      classical: {
        bass: [0.62, 0.68, 0.73, 0.78, 0.83, 0.88, 0.93],
        companion: [0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7],
        aux: [0.2, 0.26, 0.32, 0.38, 0.44, 0.5, 0.56],
        texture: [0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46]
      },
      oriental: {
        bass: [0.66, 0.72, 0.77, 0.82, 0.87, 0.92, 0.97],
        companion: [0.4, 0.45, 0.5, 0.56, 0.62, 0.68, 0.74],
        aux: [0.24, 0.29, 0.34, 0.4, 0.46, 0.52, 0.58],
        texture: [0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48]
      }
    };
  return (o[n][t] ?? o[n].companion).map(a);
}
function zEe(e) {
  return 0;
}
const mO = {
  jazz: {
    patternA: [
      [
        [0, 0, 0.24, 0.98],
        [0.36, 2, 0.12, 0.84],
        [0.62, 4, 0.16, 0.88]
      ],
      [
        [0, 1, 0.22, 0.96],
        [0.34, 3, 0.12, 0.84],
        [0.62, 5, 0.16, 0.88]
      ],
      [
        [0, 2, 0.22, 0.96],
        [0.32, 4, 0.12, 0.84],
        [0.58, 6, 0.16, 0.9],
        [0.84, 4, 0.08, 0.76]
      ],
      [
        [0, 1, 0.24, 0.98],
        [0.38, 3, 0.12, 0.84],
        [0.66, 0, 0.18, 0.82]
      ]
    ],
    patternB: [
      [
        [0, 0, 0.18, 0.94],
        [0.22, 1, 0.08, 0.78],
        [0.44, 3, 0.14, 0.88],
        [0.72, 2, 0.1, 0.8]
      ],
      [
        [0, 1, 0.18, 0.94],
        [0.22, 2, 0.08, 0.78],
        [0.44, 4, 0.14, 0.88],
        [0.72, 3, 0.1, 0.8]
      ],
      [
        [0, 2, 0.18, 0.94],
        [0.2, 3, 0.08, 0.78],
        [0.42, 5, 0.14, 0.88],
        [0.7, 4, 0.1, 0.8]
      ],
      [
        [0, 1, 0.18, 0.94],
        [0.24, 3, 0.08, 0.78],
        [0.5, 2, 0.12, 0.84],
        [0.76, 0, 0.14, 0.82]
      ]
    ],
    patternC: [
      [
        [0, 4, 0.16, 0.9],
        [0.26, 5, 0.12, 0.84],
        [0.56, 3, 0.18, 0.88]
      ],
      [
        [0, 5, 0.16, 0.9],
        [0.26, 6, 0.12, 0.84],
        [0.56, 4, 0.18, 0.88]
      ],
      [
        [0, 6, 0.16, 0.9],
        [0.28, 4, 0.12, 0.84],
        [0.58, 2, 0.18, 0.88]
      ],
      [
        [0, 4, 0.16, 0.9],
        [0.28, 2, 0.12, 0.84],
        [0.6, 0, 0.2, 0.9]
      ]
    ]
  },
  classical: {
    patternA: [
      [
        [0, 0, 0.2, 0.94],
        [0.3, 2, 0.16, 0.88],
        [0.62, 4, 0.18, 0.9]
      ],
      [
        [0, 1, 0.2, 0.94],
        [0.3, 3, 0.16, 0.88],
        [0.62, 5, 0.18, 0.9]
      ],
      [
        [0, 2, 0.2, 0.94],
        [0.3, 4, 0.16, 0.88],
        [0.62, 6, 0.18, 0.9]
      ],
      [
        [0, 1, 0.2, 0.94],
        [0.32, 3, 0.16, 0.88],
        [0.66, 0, 0.2, 0.9]
      ]
    ],
    patternB: [
      [
        [0, 0, 0.16, 0.92],
        [0.2, 2, 0.1, 0.84],
        [0.42, 4, 0.14, 0.88],
        [0.7, 2, 0.12, 0.82]
      ],
      [
        [0, 1, 0.16, 0.92],
        [0.2, 3, 0.1, 0.84],
        [0.42, 5, 0.14, 0.88],
        [0.7, 3, 0.12, 0.82]
      ],
      [
        [0, 2, 0.16, 0.92],
        [0.2, 4, 0.1, 0.84],
        [0.42, 6, 0.14, 0.88],
        [0.7, 4, 0.12, 0.82]
      ],
      [
        [0, 1, 0.16, 0.92],
        [0.22, 3, 0.1, 0.84],
        [0.48, 2, 0.14, 0.86],
        [0.74, 0, 0.12, 0.82]
      ]
    ],
    patternC: [
      [
        [0, 4, 0.16, 0.9],
        [0.24, 3, 0.12, 0.84],
        [0.5, 2, 0.14, 0.86],
        [0.78, 0, 0.18, 0.92]
      ],
      [
        [0, 5, 0.16, 0.9],
        [0.24, 4, 0.12, 0.84],
        [0.5, 3, 0.14, 0.86],
        [0.78, 1, 0.18, 0.92]
      ],
      [
        [0, 6, 0.16, 0.9],
        [0.24, 5, 0.12, 0.84],
        [0.5, 4, 0.14, 0.86],
        [0.78, 2, 0.18, 0.92]
      ],
      [
        [0, 4, 0.16, 0.9],
        [0.26, 2, 0.12, 0.84],
        [0.54, 1, 0.14, 0.86],
        [0.8, 0, 0.2, 0.94]
      ]
    ]
  },
  oriental: {
    patternA: [
      [
        [0, 0, 0.22, 1],
        [0.16, 1, 0.06, 0.78],
        [0.24, 2, 0.1, 0.82],
        [0.42, 3, 0.14, 0.88],
        [0.68, 2, 0.1, 0.82],
        [0.84, 0, 0.1, 0.76]
      ],
      [
        [0, 1, 0.2, 0.96],
        [0.14, 2, 0.06, 0.8],
        [0.24, 3, 0.1, 0.84],
        [0.44, 4, 0.14, 0.9],
        [0.7, 3, 0.1, 0.82],
        [0.86, 1, 0.08, 0.76]
      ],
      [
        [0, 2, 0.18, 0.94],
        [0.13, 3, 0.06, 0.8],
        [0.22, 4, 0.1, 0.84],
        [0.4, 5, 0.14, 0.9],
        [0.66, 4, 0.1, 0.82],
        [0.84, 2, 0.08, 0.76]
      ],
      [
        [0, 1, 0.2, 0.96],
        [0.18, 2, 0.06, 0.8],
        [0.3, 3, 0.1, 0.84],
        [0.5, 4, 0.14, 0.9],
        [0.74, 2, 0.1, 0.82],
        [0.88, 0, 0.08, 0.76]
      ]
    ],
    patternB: [
      [
        [0, 0, 0.16, 0.96],
        [0.12, 1, 0.06, 0.78],
        [0.2, 2, 0.1, 0.84],
        [0.36, 1, 0.08, 0.8],
        [0.5, 3, 0.14, 0.9],
        [0.72, 4, 0.12, 0.84],
        [0.88, 2, 0.08, 0.76]
      ],
      [
        [0, 1, 0.16, 0.96],
        [0.12, 2, 0.06, 0.78],
        [0.2, 3, 0.1, 0.84],
        [0.36, 2, 0.08, 0.8],
        [0.5, 4, 0.14, 0.9],
        [0.72, 5, 0.12, 0.84],
        [0.88, 3, 0.08, 0.76]
      ],
      [
        [0, 2, 0.16, 0.96],
        [0.12, 3, 0.06, 0.78],
        [0.2, 4, 0.1, 0.84],
        [0.36, 3, 0.08, 0.8],
        [0.5, 5, 0.14, 0.9],
        [0.72, 6, 0.12, 0.84],
        [0.88, 4, 0.08, 0.76]
      ],
      [
        [0, 1, 0.16, 0.96],
        [0.12, 2, 0.06, 0.78],
        [0.2, 3, 0.1, 0.84],
        [0.38, 4, 0.12, 0.86],
        [0.6, 2, 0.12, 0.82],
        [0.84, 0, 0.1, 0.76]
      ]
    ],
    patternC: [
      [
        [0, 3, 0.16, 0.94],
        [0.14, 2, 0.08, 0.82],
        [0.26, 1, 0.08, 0.78],
        [0.4, 0, 0.16, 0.86],
        [0.62, 2, 0.12, 0.84],
        [0.82, 0, 0.12, 0.8]
      ],
      [
        [0, 4, 0.16, 0.94],
        [0.14, 3, 0.08, 0.82],
        [0.26, 2, 0.08, 0.78],
        [0.4, 1, 0.16, 0.86],
        [0.62, 3, 0.12, 0.84],
        [0.82, 1, 0.12, 0.8]
      ],
      [
        [0, 5, 0.16, 0.94],
        [0.14, 4, 0.08, 0.82],
        [0.26, 3, 0.08, 0.78],
        [0.4, 2, 0.16, 0.86],
        [0.62, 4, 0.12, 0.84],
        [0.82, 2, 0.12, 0.8]
      ],
      [
        [0, 3, 0.16, 0.94],
        [0.16, 2, 0.08, 0.82],
        [0.3, 1, 0.1, 0.78],
        [0.5, 0, 0.18, 0.9],
        [0.78, 0, 0.12, 0.82]
      ]
    ]
  }
};
function jEe(e, t, n) {
  const r = mO[e]?.[t] ?? mO.jazz.patternA;
  return r[n % r.length] ?? r[0] ?? [];
}
function my(e, t) {
  return Math.max(0, Math.min(6, e + t));
}
function pO(e, t, n, r, a, o) {
  (e(t, n, Math.max(0.9, r * 0.34), a, o * 0.74),
    e(t + r * 0.03, my(n, 2), Math.max(0.75, r * 0.28), a, o * 0.58));
}
function lR(e, t, n) {
  if (__xenHasBuiltinCompositionScore(n.compositionPresetId))
    return __xenBuildBuiltinCompositionNotes(n.compositionPresetId, e, t, n);
  const r = Xa(n),
    a = Math.max(1, n.stepsPerBar),
    o = n.compositionPresetId ?? "jazz",
    i = _Ee(n, e, o),
    s = zEe(),
    l = e === "bass" ? 0.8 : e === "texture" ? 0.44 : e === "aux" ? 0.54 : 0.62,
    c = [],
    d = (p, f, b, g = s, y = l) => {
      p >= r ||
        c.push(
          Fi(n, {
            trackId: e,
            channelIndex: i[Math.max(0, Math.min(i.length - 1, Math.round(f)))] ?? i[0] ?? 0,
            startUnit: p,
            durationUnits: nl(Math.min(b, r - p)),
            velocity: y,
            fadeInUnits: Math.min(1.2, Math.max(0.06, b * 0.1)),
            fadeOutUnits: Math.min(2.5, Math.max(0.18, b * 0.2))
          })
        );
    };
  for (let p = 0; p < n.bars; p += 1) {
    const f = p * a,
      b = jEe(o, t, p);
    if (e === "bass") {
      (b.forEach(([x, A, M, v = 1], w) => {
        if (!(w === 0 || w === b.length - 1 || w % 2 === 0)) return;
        const R = f + a * x,
          k = Math.max(0.5, a * M * (w === 0 ? 1.6 : 1.22)),
          I = Math.max(0, Math.min(6, A - (o === "jazz" ? 1 : 0)));
        d(R, I, k, s, l * v * (w === 0 ? 1.06 : 0.96));
      }),
        t === "patternB" &&
          d(f + a * 0.5, my(b[0]?.[1] ?? 0, 1), Math.max(0.35, a * 0.12), s, l * 0.84));
      continue;
    }
    if (e === "companion") {
      b.forEach(([x, A, M, v = 1], w) => {
        const R = f + a * x,
          k = Math.max(0.28, a * M * 0.95),
          I = o === "classical" && t === "patternB" && w % 3 === 0 ? 1 : 0;
        d(R, my(A, I), k, s, l * v);
      });
      continue;
    }
    if (e === "aux") {
      b.forEach(([x, A, M, v = 1], w) => {
        if (w % 2 === 0 && t !== "patternC") return;
        const R = f + a * (x + 0.035),
          k = Math.max(0.18, a * M * 0.55),
          I = o === "oriental" ? (w % 3 === 0 ? -1 : 1) : w % 2 === 0 ? 1 : -1;
        (d(R, my(A, I), k, s, l * v * 0.92),
          (t === "patternC" || o === "oriental") &&
            d(R + a * 0.035, A, Math.max(0.12, k * 0.66), s, l * v * 0.74));
      });
      continue;
    }
    const g = b[0]?.[1] ?? 0;
    pO(d, f + a * 0.02, g, a, s, l);
    const y = b[b.length - 1]?.[1] ?? g;
    (pO(d, f + a * 0.56, y, a, s, l * 0.95),
      t === "patternC" && d(f + a * 0.32, my(g, 1), Math.max(0.5, a * 0.2), s, l * 0.52));
  }
  return c.sort((p, f) => cn(n, p) - cn(n, f));
}
function C7(e) {
  return e === "12edo" || e === "19edo" || e === "22edo" || e === "ji" || e === "bp" ? e : "ji";
}
function k7(e) {
  return e === "step" || e === "land" || e === "checkpoint" || e === "fall"
    ? "bass"
    : e === "jump" || e === "coin" || e === "motion" || e === "turn" || e === "mode_shift"
      ? "companion"
      : "aux";
}
function P7(e) {
  return Math.max(0.25, Math.min(1, 0.42 + e.energy * 0.5 + (e.airborne ? 0.08 : 0)));
}
function I7(e) {
  const t =
      e.kind === "checkpoint" ||
      e.kind === "gate_unlock" ||
      e.kind === "sync_gate" ||
      e.kind === "phase_gate" ||
      e.kind === "tuning_crystal",
    n = e.kind === "step" || e.kind === "turn" || e.kind === "coin",
    r = t ? 5 : e.airborne ? 3 : n ? 1.5 : 2.5;
  return Math.max(1, Math.min(8, r + e.energy * 2.5));
}
function ox(e, t) {
  if (e <= 1) return 0;
  const n = Math.max(0, Math.min(1, (t + 24) / 60));
  return Math.max(0, Math.min(e - 1, Math.round((1 - n) * (e - 1))));
}
function GEe(e, t) {
  const n = Da(e.bars || 4),
    r = C7(e.tuningMode),
    a = Math.max(30, Math.min(1200, Number.isFinite(e.rootHz) ? Number(e.rootHz) : 220)),
    o = e.fallbackPhrase.length ? e.fallbackPhrase : [0, 3, 7, 10],
    i = t.createEmptyLoopComposer(n);
  ((i.tuning = r), (i.repetitionModel = am(r)), (i.baseHz = a));
  const s = th(i);
  ((i.pitchLines = s.nextPitchLines),
    (i.pitchSteps = s.nextPitchSteps),
    (i.notes = []),
    (i.selectedNoteId = null),
    (i.selectedTrackId = "bass"),
    (i.compositionPresetId = r === "maqam" ? "oriental" : r === "ji" ? "classical" : "jazz"),
    (i.bars = n),
    (i.beatsPerBar = 4),
    (i.stepsPerBar = 16),
    (i.segmentCount = qS(i)),
    (i.timeGuideMarkers = ll(n, i.beatsPerBar, i.segmentCount)),
    (i.zoom = 1.08),
    (i.scrollX = 0),
    (i.zoomY = 1),
    (i.scrollY = 0),
    (i.activeTrackIds = ["bass", "companion", "aux"]),
    (i.tracks = i.tracks.map((M) =>
      M.id === "aux" ? { ...M, enabled: !0 } : { ...M, enabled: !0 }
    )));
  const l = Ra(i),
    c = Mu(i),
    d = i.stepsPerBar;
  for (let M = 0; M < n; M += 1) {
    const v = o[M % o.length] ?? 0;
    i.notes.push(
      Fi(i, {
        trackId: "bass",
        channelIndex: ox(l, v - 12),
        startUnit: M * d,
        durationUnits: 4,
        velocity: 0.68,
        fadeOutUnits: 0.4
      })
    );
    const w = M * d + Math.min(6, Math.max(2, Math.round(2 + e.evolutionDepth * 3)));
    w < c &&
      i.notes.push(
        Fi(i, {
          trackId: "companion",
          channelIndex: ox(l, v + 5 + (M % 2) * 2),
          startUnit: w,
          durationUnits: 2.5,
          velocity: 0.58,
          fadeOutUnits: 0.35
        })
      );
  }
  const p = [...e.movementEvents].sort((M, v) => M.t - v.t || (M.ordinal ?? 0) - (v.ordinal ?? 0)),
    f = Math.max(1, Math.ceil(p.length / Math.max(18, n * 8))),
    b = p.filter((M, v) => v % f === 0),
    g = b[0]?.t ?? 0,
    y = b[b.length - 1]?.t ?? g + 1,
    x = Math.max(0.001, y - g);
  b.forEach((M, v) => {
    const w = Math.max(0, Math.min(c - 1, Math.round(((M.t - g) / x) * Math.max(1, c - 1)))),
      R = o[v % o.length] ?? 0,
      k = M.semi * 0.75 + R * 0.45 + (M.lane - 1.5) * 2.2,
      I = Fi(i, {
        trackId: k7(M.kind),
        channelIndex: ox(l, k),
        startUnit: w,
        durationUnits: I7(M),
        velocity: P7(M),
        fadeOutUnits: M.airborne ? 0.7 : 0.3
      });
    i.notes.push(I);
  });
  const A = new Map();
  return (
    i.notes
      .sort(
        (M, v) =>
          M.startUnit - v.startUnit ||
          M.channelIndex - v.channelIndex ||
          M.trackId.localeCompare(v.trackId)
      )
      .forEach((M) => {
        const v = `${M.trackId}:${Math.round(M.startUnit)}:${M.channelIndex}`;
        A.has(v) || A.set(v, M);
      }),
    (i.notes = [...A.values()].slice(0, 96).map((M) => pr(i, M))),
    (i.selectedNoteId = i.notes[0]?.id ?? null),
    (i.selectedTrackId = i.notes[0]?.trackId ?? "bass"),
    t.cloneLoopComposerState(i)
  );
}
const E7 = 32,
  Cp = { brushSize: 20, intensity: 0.4, hardness: 0.42, eraseMode: !1, morphMode: "push" },
  KL = 152,
  $L = 58,
  HEe = {
    ji: "octave",
    gamelan: "octave",
    maqam: "octave",
    "12edo": "octave",
    "17edo": "octave",
    "19edo": "octave",
    "22edo": "octave",
    "31edo": "octave",
    bp: "tritave"
  };
function cR(e = il.barsInterpretation) {
  const r = sR("ji", 220);
  return {
    pitchSteps: WS(r, 220),
    pitchLines: r,
    timeGuideMarkers: ll(e, 4, 4),
    tracks: Vp.map((a) => ({ ...a })),
    notes: [],
    selectedTrackId: "bass",
    selectedNoteId: null,
    compositionPresetId: "jazz",
    tuning: "ji",
    repetitionModel: am("ji"),
    baseHz: 220,
    beatsPerBar: 4,
    stepsPerBar: 16,
    segmentCount: 4,
    bars: e,
    zoom: 1,
    scrollX: 0,
    zoomY: 1,
    scrollY: 0,
    activeTrackIds: Vp.map((a) => a.id)
  };
}
function F7(e) {
  return GEe(e, { createEmptyLoopComposer: cR, cloneLoopComposerState: $n });
}
function uR(e, t) {
  const n =
      Vp.find((a) => a.id === e.id) ??
      MELODIC_EXTRA_TRACKS.find((a) => a.id === e.id) ??
      Vp[t] ??
      Vp[0],
    r = e.label && !/^Lane [A-C]$/i.test(e.label) ? e.label : Lp(e.id, t);
  return {
    ...n,
    ...e,
    label: r,
    instrumentPreset: e.instrumentPreset ?? n.instrumentPreset,
    patternPresetId: e.patternPresetId ?? n.patternPresetId,
    pan: Number.isFinite(e.pan ?? n.pan) ? Math.max(-1, Math.min(1, e.pan ?? n.pan)) : 0
  };
} /* SAMPLE-ANCHOR-04: speed and pitch tied at reference; granular target pitch afterwards independent of time. */
function __xenNormalizeSpeedPitchAnchor(raw) {
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0.25 && raw <= 4 ? raw : 1;
}
function __xenAnchorSliderToRate(pos) {
  return Math.pow(2, (Math.max(0, Math.min(1000, Number(pos) || 0)) - 500) / 250);
}
function __xenAnchorRateToSlider(rate) {
  return Math.round(500 + 250 * Math.log2(__xenNormalizeSpeedPitchAnchor(rate)));
}
/* ML-SAMPLE-REV01: composer-wide interpretation of Sample Database instruments. */
function __mlNormalizeSamplePlaybackSettings(value) {
  const o = value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const numeric = o.maxAudibleSec;
  return {
    schemaVersion: 2,
    pitchMode:
      o.pitchMode === "granular" ? "granular" : o.pitchMode === "vb-tape" ? "vb-tape" : "legacy",
    speedPitchAnchor: __xenNormalizeSpeedPitchAnchor(o.speedPitchAnchor),
    maxAudibleSec:
      numeric === null || numeric === undefined
        ? null
        : typeof numeric === "number" && Number.isFinite(numeric) && numeric >= 0.05 && numeric <= 5
          ? numeric
          : 5,
    tailEdgeHardness: Number.isFinite(o.tailEdgeHardness)
      ? Math.round(Math.max(0, Math.min(100, o.tailEdgeHardness)))
      : 50
  };
}
function __xenSampleTailFadeSec(durationSec, hardness) {
  // Prepare Slice for Selection convention: Soft 50 ms, Hard 1 ms.
  const h = Number.isFinite(hardness) ? Math.max(0, Math.min(100, hardness)) : 50;
  return Math.min(
    Math.max(0.0005, durationSec * 0.45),
    Math.max(0.001, (50 - (49 * h) / 100) / 1000)
  );
}
function __xenSampleLengthSliderToSec(position) {
  // Logarithmic 50 ms .. 5 s, using the established Spectral Forge sample bound.
  const t = Math.max(0, Math.min(1000, Number(position) || 0)) / 1000;
  return Math.round(0.05 * Math.pow(100, t) * 1000) / 1000;
}
function __xenSampleSecToLengthSlider(seconds) {
  const s = Math.max(0.05, Math.min(5, Number(seconds) || 1));
  return Math.round((Math.log(s / 0.05) / Math.log(100)) * 1000);
}
function __mlSampleAudibleBudget({ nominalSec, fadeOutSec, extraSec, maxAudibleSec }) {
  const nominal = Math.max(0.001, nominalSec),
    fade = Math.max(0, fadeOutSec),
    extra = Math.max(0, extraSec);
  if (
    maxAudibleSec === null ||
    maxAudibleSec === undefined ||
    nominal + fade + extra <= maxAudibleSec
  )
    return {
      nominalSec: nominal,
      fadeOutSec: fade,
      endOffsetSec: nominal + fade + extra,
      capped: false
    };
  const limited = Math.max(0.001, Math.min(nominal, maxAudibleSec));
  return { nominalSec: limited, fadeOutSec: 0, endOffsetSec: limited, capped: true };
}
function __mlApplyTapeRateEnvelope(param, baseRate, fields, noteStart, nominalDur) {
  if (!fields?.length) {
    param.setValueAtTime(baseRate, noteStart);
    return;
  }
  const semitones = B$(fields, Math.max(64, Math.min(256, Math.ceil(nominalDur * 128))));
  if (!semitones?.length) {
    param.setValueAtTime(baseRate, noteStart);
    return;
  }
  const rates = Float32Array.from(semitones, (s) => {
    const rate = baseRate * Math.pow(2, s / 12);
    return Number.isFinite(rate) ? Math.max(1e-5, Math.min(1e5, rate)) : baseRate;
  });
  param.setValueAtTime(rates[0], noteStart);
  param.setValueCurveAtTime(rates, noteStart, Math.max(0.001, nominalDur));
}
