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
/* Built-in Melodic Loop Compositions:
   1. 31 EDO Mikrotonale Jazz-Komposition (multi-root / multi-scale modulations directly on 31-EDO steps)
   2. 12 EDO Jazz-Komposition (Bb major standard with swung rhythm, walking bass, rootless voicings, reed lead)
   3. Barocke Fuge (Just Intonation) (4-voice Bach-style D-minor fugue using pure 5-limit RW ratios) */
const __XEN_BUILTIN_COMPOSITIONS = [
  {
    id: "builtin-31edo-microtonal-jazz",
    name: "31 EDO Mikrotonale Jazz-Komposition",
    presetId: "jazz31",
    bars: 8
  },
  { id: "builtin-12edo-jazz", name: "12 EDO Jazz-Komposition", presetId: "jazz12", bars: 8 },
  {
    id: "builtin-ji-baroque-fugue",
    name: "Barocke Fuge (Just Intonation)",
    presetId: "baroqueJi",
    bars: 8
  }
];
function __xenFindLineIndexByCents(lines, targetCents) {
  if (!lines || !lines.length) return 0;
  let best = 0,
    bestDiff = Infinity;
  for (let i = 0; i < lines.length; i += 1) {
    const diff = Math.abs((lines[i].cents ?? 0) - targetCents);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  }
  return best;
}
function __xenHasBuiltinCompositionScore(presetId) {
  return presetId === "jazz31" || presetId === "jazz12" || presetId === "baroqueJi";
}
function __xenScoreEventsToNotes(composer, trackId, events, centsOf, cycleBars, fadeProfile) {
  const totalUnits = Xa(composer),
    spb = Math.max(1, composer.stepsPerBar || 16),
    scale = spb / 16,
    lines = composer.pitchLines;
  const notes = [],
    repeats = Math.max(1, Math.ceil(composer.bars / cycleBars));
  for (let rep = 0; rep < repeats; rep += 1) {
    const barOffset = rep * cycleBars;
    for (const ev of events) {
      const bar = barOffset + ev[0];
      if (bar >= composer.bars) continue;
      const start = (bar * 16 + ev[1]) * scale;
      if (start >= totalUnits - 0.01) continue;
      const dur = nl(Math.min(ev[2] * scale, totalUnits - start));
      const pitches =
        Array.isArray(ev[3]) &&
        !(typeof ev[3][0] === "number" && ev[3].length === 2 && fadeProfile.pairPitch)
          ? ev[3]
          : [ev[3]];
      const vel = ev[4] ?? 0.76;
      const fi = Math.min(dur * 0.35, fadeProfile.fadeIn);
      const fo = Math.min(
        dur * 0.45,
        Math.max(fadeProfile.fadeOutMin, dur * fadeProfile.fadeOutRatio)
      );
      for (const p of pitches) {
        const ch = __xenFindLineIndexByCents(lines, centsOf(p));
        notes.push(
          Fi(composer, {
            trackId,
            channelIndex: ch,
            startUnit: start,
            durationUnits: dur,
            velocity: vel,
            fadeInUnits: fi,
            fadeOutUnits: fo
          })
        );
      }
    }
  }
  return notes.sort((a, b) => cn(composer, a) - cn(composer, b));
}
const __XEN_JAZZ31_SCORES = (() => {
  // 31-EDO steps relative to E3 (0 = E3, -31 = E2, +31 = E4; 1 step = 1200/31 cents).
  // Pattern A modulates across 4 roots & 4 scales:
  //   Bars 0-1: Root 0  (E)          - E Dorian [0,5,8,13,18,23,26]
  //   Bars 2-3: Root 14 (A-half-#)   - Neutral Jazz Mode 14+[0,5,9,14,18,22,27] -> [14,19,23,28,1,5,10]
  //   Bars 4-5: Root 10 (G# = 5/4)   - Lydian 7/4 Mode 10+[0,5,10,15,18,23,25] -> [10,15,20,25,28,2,4]
  //   Bars 6-7: Root 18 (B = 3/2)    - Bar 6 Septimal Subminor 7/6 (25) -> Bar 7 Harmonic Dominant 4:5:6:7 (28)
  const bassA = [
    // Bars 0-1: E Dorian walking bass
    [0, 0, 3.6, -31, 0.92],
    [0, 4, 3.6, -26, 0.82],
    [0, 8, 3.6, -23, 0.86],
    [0, 12, 3.4, -18, 0.8],
    [1, 0, 3.6, -13, 0.88],
    [1, 4, 3.6, -18, 0.82],
    [1, 8, 3.6, -23, 0.84],
    [1, 12, 2.4, -19, 0.8],
    [1, 14.65, 1.2, -18, 0.7],
    // Bars 2-3: Root 14 (-17) Neutral Jazz Mode
    [2, 0, 3.6, -17, 0.92],
    [2, 4, 3.6, -12, 0.82],
    [2, 8, 3.6, -8, 0.86],
    [2, 12, 3.6, -3, 0.82],
    [3, 0, 3.6, -17, 0.9],
    [3, 4, 3.6, -8, 0.84],
    [3, 8, 3.6, -12, 0.8],
    [3, 12, 2.4, -19, 0.84],
    [3, 14.65, 1.2, -20, 0.72],
    // Bars 4-5: Root 10 (-21) Lydian Harmonic-7th Mode
    [4, 0, 3.6, -21, 0.92],
    [4, 4, 3.6, -16, 0.82],
    [4, 8, 3.6, -11, 0.86],
    [4, 12, 3.6, -6, 0.84],
    [5, 0, 3.6, -21, 0.9],
    [5, 4, 3.6, -11, 0.84],
    [5, 8, 3.6, -3, 0.86],
    [5, 12, 2.4, -16, 0.8],
    [5, 14.65, 1.2, -15, 0.72],
    // Bars 6-7: Root 18 (-13) Subminor -> Harmonic Dominant -> diesis turnaround to -31
    [6, 0, 3.6, -13, 0.92],
    [6, 4, 3.6, -8, 0.82],
    [6, 8, 3.6, -6, 0.88],
    [6, 12, 3.6, 0, 0.84],
    [7, 0, 3.6, -13, 0.92],
    [7, 4, 3.6, -3, 0.86],
    [7, 8, 3.6, -18, 0.82],
    [7, 12, 2.4, -28, 0.86],
    [7, 14.65, 1.2, -29, 0.76]
  ];
  const compA = [
    // Bars 0-1: Em9 & Em13 Dorian voicings (swing comping)
    [0, 0, 2.8, [8, 18, 26, 36], 0.74],
    [0, 6.65, 2.2, [8, 18, 26, 36], 0.66],
    [0, 12, 2.4, [8, 23, 26, 36], 0.7],
    [1, 2.65, 2.4, [8, 23, 26, 36], 0.68],
    [1, 8, 3.2, [8, 18, 23, 26], 0.72],
    [1, 14.65, 1.3, [14, 23, 32], 0.62],
    // Bars 2-3: Root 14 Neutral-7/9 voicings
    [2, 0, 3.0, [14, 23, 32, 41], 0.76],
    [2, 6.65, 2.6, [19, 23, 32, 41], 0.68],
    [2, 12, 2.4, [14, 23, 36, 41], 0.7],
    [3, 2.65, 2.4, [19, 28, 36, 41], 0.7],
    [3, 8, 3.2, [14, 23, 32, 36], 0.72],
    [3, 14.65, 1.3, [15, 20, 28], 0.64],
    // Bars 4-5: Root 10 Lydian 4:5:6:7 voicings
    [4, 0, 3.0, [15, 20, 28, 35], 0.76],
    [4, 6.65, 2.4, [20, 25, 28, 35], 0.7],
    [4, 12, 2.4, [15, 20, 25, 35], 0.68],
    [5, 2.65, 2.6, [20, 28, 33, 35], 0.72],
    [5, 8, 3.0, [15, 20, 25, 28], 0.7],
    [5, 14.65, 1.3, [18, 25, 36], 0.64],
    // Bars 6-7: Root 18 Subminor (25) -> Harmonic Dominant (28)
    [6, 0, 3.2, [18, 25, 36, 43], 0.76],
    [6, 6.65, 2.4, [23, 25, 36, 43], 0.7],
    [6, 12, 2.6, [18, 25, 31, 43], 0.7],
    [7, 0, 3.0, [18, 28, 36, 43], 0.78],
    [7, 6.65, 2.4, [23, 28, 36, 43], 0.74],
    [7, 12, 2.8, [28, 34, 43], 0.72]
  ];
  const leadA = [
    // Bars 0-1: Singing E Dorian melody, pivoting on 54 (C#5 = 23+31)
    [0, 2.65, 1.3, 39, 0.78],
    [0, 4, 2.5, 44, 0.84],
    [0, 6.65, 3.2, 49, 0.9],
    [0, 10.65, 1.3, 54, 0.82],
    [0, 12, 2.4, 49, 0.86],
    [0, 14.65, 1.3, 44, 0.78],
    [1, 0, 2.5, 39, 0.84],
    [1, 2.65, 1.3, 36, 0.74],
    [1, 4, 2.4, 39, 0.82],
    [1, 6.65, 1.3, 44, 0.8],
    [1, 8, 3.6, 54, 0.9],
    [1, 12, 2.4, 57, 0.88],
    [1, 14.65, 1.3, 54, 0.84],
    // Bars 2-3: Neutral Mode on Root 14 (45 = root, 54 = neutral 3rd, 59 = neutral 4th)
    [2, 0, 3.4, 54, 0.9],
    [2, 4, 2.4, 50, 0.84],
    [2, 6.65, 1.3, 45, 0.8],
    [2, 8, 3.4, 59, 0.92],
    [2, 12, 2.4, 54, 0.86],
    [2, 14.65, 1.3, 50, 0.78],
    [3, 0, 2.4, 45, 0.84],
    [3, 2.65, 1.3, 41, 0.76],
    [3, 4, 2.4, 45, 0.84],
    [3, 6.65, 1.3, 50, 0.82],
    [3, 8, 3.6, 54, 0.88],
    [3, 12, 3.4, 51, 0.84],
    // Bars 4-5: Lydian 7/4 on Root 10 (41 = root, 51 = 5/4 M3, 56 = #4, 59 = P5)
    [4, 0, 2.5, 51, 0.88],
    [4, 2.65, 1.3, 56, 0.86],
    [4, 4, 3.4, 59, 0.92],
    [4, 8, 2.4, 56, 0.86],
    [4, 10.65, 1.3, 51, 0.8],
    [4, 12, 3.4, 46, 0.84],
    [5, 0, 2.4, 41, 0.82],
    [5, 2.65, 1.3, 46, 0.8],
    [5, 4, 2.4, 51, 0.86],
    [5, 6.65, 1.3, 56, 0.84],
    [5, 8, 3.4, 59, 0.92],
    [5, 12, 3.6, 56, 0.88],
    // Bars 6-7: Subminor (56) -> Neutral (58) -> Pure Major 3rd (59) diesis resolution!
    [6, 0, 3.2, 56, 0.9],
    [6, 4, 2.4, 54, 0.84],
    [6, 6.65, 1.3, 49, 0.8],
    [6, 8, 3.2, 43, 0.84],
    [6, 12, 2.4, 49, 0.84],
    [6, 14.65, 1.3, 54, 0.82],
    [7, 0, 2.5, 56, 0.86],
    [7, 2.65, 1.3, 58, 0.88],
    [7, 4, 3.4, 59, 0.94],
    [7, 8, 2.4, 54, 0.86],
    [7, 10.65, 1.3, 49, 0.82],
    [7, 12, 2.4, 43, 0.84],
    [7, 14.65, 1.3, 39, 0.82]
  ];
  const padA = [
    [0, 0, 15.5, [8, 26], 0.56],
    [1, 0, 15.5, [8, 23], 0.54],
    [2, 0, 15.5, [23, 41], 0.58],
    [3, 0, 15.5, [19, 36], 0.56],
    [4, 0, 15.5, [20, 35], 0.58],
    [5, 0, 15.5, [20, 33], 0.56],
    [6, 0, 15.5, [25, 43], 0.58],
    [7, 0, 15.5, [28, 43], 0.62]
  ];
  // Pattern B: Modulating Interlude (A Dorian-7/4 [13] -> C# Neutral-Lydian [23] -> F-half-# Subminor [7] -> B7/4 [18])
  const bassB = [
    [0, 0, 3.6, -18, 0.9],
    [0, 4, 3.6, -13, 0.82],
    [0, 8, 3.6, -10, 0.84],
    [0, 12, 3.6, -5, 0.82],
    [1, 0, 3.6, -18, 0.88],
    [1, 4, 3.6, -5, 0.82],
    [1, 8, 3.6, -10, 0.84],
    [1, 12, 3.6, -9, 0.8],
    [2, 0, 3.6, -8, 0.9],
    [2, 4, 3.6, -3, 0.82],
    [2, 8, 3.6, 1, 0.86],
    [2, 12, 3.6, -3, 0.82],
    [3, 0, 3.6, -8, 0.88],
    [3, 4, 3.6, 1, 0.84],
    [3, 8, 3.6, -3, 0.82],
    [3, 12, 3.6, -22, 0.82],
    [4, 0, 3.6, -24, 0.92],
    [4, 4, 3.6, -19, 0.82],
    [4, 8, 3.6, -17, 0.86],
    [4, 12, 3.6, -11, 0.84],
    [5, 0, 3.6, -24, 0.9],
    [5, 4, 3.6, -17, 0.84],
    [5, 8, 3.6, -11, 0.84],
    [5, 12, 3.6, -14, 0.82],
    [6, 0, 3.6, -13, 0.92],
    [6, 4, 3.6, -8, 0.84],
    [6, 8, 3.6, -3, 0.88],
    [6, 12, 3.6, 5, 0.84],
    [7, 0, 3.6, -13, 0.92],
    [7, 4, 3.6, -18, 0.84],
    [7, 8, 3.6, -21, 0.84],
    [7, 12, 3.6, -28, 0.86]
  ];
  const compB = [
    [0, 0, 2.8, [21, 31, 38], 0.72],
    [0, 6.65, 2.6, [18, 21, 31, 38], 0.68],
    [0, 12, 2.6, [21, 26, 38], 0.68],
    [1, 2.65, 2.4, [18, 21, 31, 38], 0.7],
    [1, 8, 3.0, [21, 31, 36, 38], 0.72],
    [2, 0, 3.0, [23, 32, 41, 50], 0.74],
    [2, 6.65, 2.6, [28, 32, 41, 50], 0.68],
    [2, 12, 2.6, [23, 32, 45, 50], 0.7],
    [3, 2.65, 2.4, [28, 37, 41, 50], 0.7],
    [3, 8, 3.2, [23, 32, 41, 45], 0.72],
    [4, 0, 3.0, [14, 25, 32, 38], 0.74],
    [4, 6.65, 2.4, [12, 14, 25, 32], 0.68],
    [4, 12, 2.6, [14, 20, 25, 32], 0.7],
    [5, 2.65, 2.4, [12, 14, 25, 32], 0.7],
    [5, 8, 3.0, [14, 25, 32, 38], 0.72],
    [6, 0, 2.8, [18, 28, 36, 43], 0.76],
    [6, 6.65, 2.6, [23, 28, 36, 43], 0.72],
    [6, 12, 2.6, [28, 33, 43], 0.72],
    [7, 0, 3.0, [18, 28, 36, 43], 0.78],
    [7, 8, 3.4, [23, 28, 34, 43], 0.76]
  ];
  const leadB = [
    [0, 0, 2.5, 52, 0.86],
    [0, 2.65, 1.3, 57, 0.84],
    [0, 4, 3.4, 49, 0.88],
    [0, 8, 2.4, 44, 0.82],
    [0, 10.65, 1.3, 49, 0.8],
    [0, 12, 3.4, 52, 0.86],
    [1, 0, 2.4, 57, 0.88],
    [1, 2.65, 1.3, 54, 0.84],
    [1, 4, 3.4, 52, 0.86],
    [1, 8, 3.6, 49, 0.84],
    [1, 12, 3.4, 54, 0.86],
    [2, 0, 3.2, 54, 0.88],
    [2, 4, 2.4, 59, 0.92],
    [2, 6.65, 1.3, 54, 0.84],
    [2, 8, 3.4, 50, 0.86],
    [2, 12, 3.4, 45, 0.82],
    [3, 0, 2.4, 50, 0.84],
    [3, 2.65, 1.3, 54, 0.86],
    [3, 4, 3.4, 59, 0.92],
    [3, 8, 3.6, 55, 0.88],
    [3, 12, 3.4, 50, 0.84],
    [4, 0, 2.5, 45, 0.86],
    [4, 2.65, 1.3, 43, 0.84],
    [4, 4, 3.4, 38, 0.86],
    [4, 8, 2.4, 43, 0.84],
    [4, 10.65, 1.3, 45, 0.84],
    [4, 12, 3.4, 51, 0.88],
    [5, 0, 2.4, 56, 0.9],
    [5, 2.65, 1.3, 51, 0.84],
    [5, 4, 3.4, 45, 0.86],
    [5, 8, 3.6, 43, 0.84],
    [5, 12, 3.4, 49, 0.86],
    [6, 0, 2.5, 54, 0.88],
    [6, 2.65, 1.3, 59, 0.92],
    [6, 4, 3.4, 56, 0.88],
    [6, 8, 2.4, 54, 0.86],
    [6, 10.65, 1.3, 49, 0.82],
    [6, 12, 3.4, 43, 0.86],
    [7, 0, 2.4, 49, 0.86],
    [7, 2.65, 1.3, 54, 0.88],
    [7, 4, 2.4, 58, 0.9],
    [7, 6.65, 1.3, 59, 0.92],
    [7, 8, 3.6, 54, 0.88],
    [7, 12, 3.4, 49, 0.84]
  ];
  const padB = [
    [0, 0, 15.5, [21, 38], 0.54],
    [1, 0, 15.5, [18, 38], 0.52],
    [2, 0, 15.5, [32, 50], 0.56],
    [3, 0, 15.5, [28, 45], 0.54],
    [4, 0, 15.5, [14, 32], 0.56],
    [5, 0, 15.5, [12, 32], 0.54],
    [6, 0, 15.5, [28, 43], 0.58],
    [7, 0, 15.5, [23, 43], 0.6]
  ];
  // Pattern C: Energetic Microtonal Solo Chorus with diesis enclosures over the 4-root journey
  const bassC = [
    [0, 0, 2.6, -31, 0.94],
    [0, 2.65, 1.2, -26, 0.78],
    [0, 4, 3.6, -23, 0.88],
    [0, 8, 2.6, -18, 0.86],
    [0, 10.65, 1.2, -13, 0.8],
    [0, 12, 3.6, -8, 0.84],
    [1, 0, 3.6, -5, 0.88],
    [1, 4, 3.6, -8, 0.84],
    [1, 8, 3.6, -13, 0.86],
    [1, 12, 2.4, -18, 0.82],
    [1, 14.65, 1.2, -16, 0.76],
    [2, 0, 2.6, -17, 0.94],
    [2, 2.65, 1.2, -12, 0.78],
    [2, 4, 3.6, -8, 0.88],
    [2, 8, 3.6, -3, 0.86],
    [2, 12, 3.6, 1, 0.84],
    [3, 0, 3.6, -3, 0.86],
    [3, 4, 3.6, -8, 0.84],
    [3, 8, 3.6, -12, 0.82],
    [3, 12, 2.4, -19, 0.84],
    [3, 14.65, 1.2, -20, 0.76],
    [4, 0, 2.6, -21, 0.94],
    [4, 2.65, 1.2, -16, 0.78],
    [4, 4, 3.6, -11, 0.88],
    [4, 8, 3.6, -6, 0.88],
    [4, 12, 3.6, -3, 0.86],
    [5, 0, 3.6, -6, 0.88],
    [5, 4, 3.6, -11, 0.84],
    [5, 8, 3.6, -16, 0.84],
    [5, 12, 2.4, -14, 0.84],
    [5, 14.65, 1.2, -12, 0.76],
    [6, 0, 2.6, -13, 0.94],
    [6, 2.65, 1.2, -8, 0.78],
    [6, 4, 3.6, -6, 0.88],
    [6, 8, 3.6, 0, 0.86],
    [6, 12, 3.6, -6, 0.84],
    [7, 0, 2.6, -13, 0.94],
    [7, 2.65, 1.2, -3, 0.84],
    [7, 4, 3.6, -8, 0.86],
    [7, 8, 3.6, -18, 0.84],
    [7, 12, 2.4, -28, 0.88],
    [7, 14.65, 1.2, -30, 0.78]
  ];
  const compC = [
    [0, 0, 1.8, [8, 18, 26, 36], 0.78],
    [0, 4, 1.6, [8, 23, 26, 36], 0.72],
    [0, 6.65, 2.2, [8, 18, 26, 36], 0.74],
    [0, 10.65, 1.8, [13, 23, 31], 0.7],
    [0, 14.65, 1.3, [8, 18, 26, 36], 0.72],
    [1, 2.65, 1.8, [8, 23, 26, 36], 0.74],
    [1, 8, 2.2, [8, 18, 23, 31], 0.76],
    [1, 12, 2.2, [13, 23, 26, 36], 0.72],
    [2, 0, 1.8, [14, 23, 32, 41], 0.78],
    [2, 4, 1.6, [19, 28, 36, 41], 0.72],
    [2, 6.65, 2.2, [14, 23, 32, 41], 0.74],
    [2, 12, 2.0, [19, 23, 36, 41], 0.72],
    [3, 2.65, 1.8, [14, 23, 32, 41], 0.74],
    [3, 8, 2.4, [19, 28, 36, 41], 0.76],
    [3, 14.65, 1.3, [15, 20, 28, 35], 0.7],
    [4, 0, 1.8, [15, 20, 28, 35], 0.78],
    [4, 4, 1.6, [20, 25, 28, 35], 0.74],
    [4, 6.65, 2.2, [15, 20, 25, 35], 0.74],
    [4, 12, 2.0, [20, 28, 33, 35], 0.74],
    [5, 2.65, 1.8, [15, 20, 28, 35], 0.74],
    [5, 8, 2.4, [20, 25, 28, 35], 0.76],
    [5, 14.65, 1.3, [18, 25, 36, 43], 0.72],
    [6, 0, 1.8, [18, 25, 36, 43], 0.78],
    [6, 6.65, 2.2, [23, 25, 36, 43], 0.74],
    [6, 10.65, 1.8, [18, 25, 31, 43], 0.74],
    [6, 14.65, 1.3, [18, 28, 36, 43], 0.76],
    [7, 2.65, 1.8, [23, 28, 36, 43], 0.78],
    [7, 6.65, 2.2, [18, 28, 36, 43], 0.8],
    [7, 12, 2.6, [28, 34, 43], 0.78]
  ];
  const leadC = [
    [0, 0, 1.8, 49, 0.88],
    [0, 2.65, 1.2, 54, 0.84],
    [0, 4, 1.8, 57, 0.9],
    [0, 6.65, 1.2, 54, 0.82],
    [0, 8, 1.8, 49, 0.86],
    [0, 10.65, 1.2, 44, 0.8],
    [0, 12, 1.8, 39, 0.84],
    [0, 14.65, 1.2, 44, 0.82],
    [1, 0, 1.8, 49, 0.88],
    [1, 2.65, 1.2, 51, 0.84],
    [1, 4, 1.8, 54, 0.9],
    [1, 6.65, 1.2, 57, 0.88],
    [1, 8, 2.4, 60, 0.94],
    [1, 10.65, 1.2, 57, 0.86],
    [1, 12, 2.4, 54, 0.88],
    [1, 14.65, 1.2, 50, 0.82],
    [2, 0, 1.8, 54, 0.9],
    [2, 2.65, 1.2, 59, 0.92],
    [2, 4, 1.8, 54, 0.86],
    [2, 6.65, 1.2, 50, 0.82],
    [2, 8, 1.8, 45, 0.86],
    [2, 10.65, 1.2, 50, 0.84],
    [2, 12, 1.8, 54, 0.88],
    [2, 14.65, 1.2, 59, 0.9],
    [3, 0, 2.4, 59, 0.92],
    [3, 2.65, 1.2, 57, 0.84],
    [3, 4, 1.8, 54, 0.88],
    [3, 6.65, 1.2, 50, 0.82],
    [3, 8, 2.4, 45, 0.86],
    [3, 10.65, 1.2, 48, 0.82],
    [3, 12, 2.4, 51, 0.88],
    [3, 14.65, 1.2, 54, 0.84],
    [4, 0, 1.8, 56, 0.9],
    [4, 2.65, 1.2, 59, 0.92],
    [4, 4, 1.8, 56, 0.88],
    [4, 6.65, 1.2, 51, 0.84],
    [4, 8, 1.8, 46, 0.84],
    [4, 10.65, 1.2, 41, 0.8],
    [4, 12, 1.8, 46, 0.84],
    [4, 14.65, 1.2, 51, 0.86],
    [5, 0, 1.8, 56, 0.9],
    [5, 2.65, 1.2, 59, 0.92],
    [5, 4, 2.4, 61, 0.94],
    [5, 6.65, 1.2, 59, 0.88],
    [5, 8, 1.8, 56, 0.9],
    [5, 10.65, 1.2, 51, 0.84],
    [5, 12, 2.4, 56, 0.88],
    [5, 14.65, 1.2, 54, 0.84],
    [6, 0, 1.8, 56, 0.9],
    [6, 2.65, 1.2, 54, 0.84],
    [6, 4, 1.8, 49, 0.86],
    [6, 6.65, 1.2, 43, 0.82],
    [6, 8, 1.8, 49, 0.86],
    [6, 10.65, 1.2, 54, 0.86],
    [6, 12, 1.8, 56, 0.88],
    [6, 14.65, 1.2, 58, 0.9],
    [7, 0, 1.8, 59, 0.94],
    [7, 2.65, 1.2, 58, 0.86],
    [7, 4, 1.8, 56, 0.88],
    [7, 6.65, 1.2, 54, 0.84],
    [7, 8, 1.8, 49, 0.88],
    [7, 10.65, 1.2, 43, 0.84],
    [7, 12, 2.4, 39, 0.86],
    [7, 14.65, 1.2, 44, 0.84]
  ];
  const padC = [
    [0, 0, 7.5, [8, 26, 36], 0.56],
    [0, 8, 7.5, [8, 23, 36], 0.54],
    [1, 0, 15.5, [8, 18, 26], 0.56],
    [2, 0, 7.5, [14, 23, 41], 0.58],
    [2, 8, 7.5, [19, 28, 41], 0.56],
    [3, 0, 15.5, [14, 23, 36], 0.56],
    [4, 0, 7.5, [15, 20, 35], 0.58],
    [4, 8, 7.5, [20, 25, 35], 0.58],
    [5, 0, 15.5, [15, 20, 28], 0.56],
    [6, 0, 15.5, [18, 25, 43], 0.58],
    [7, 0, 15.5, [18, 28, 43], 0.62]
  ];
  return {
    bass: { patternA: bassA, patternB: bassB, patternC: bassC },
    companion: { patternA: compA, patternB: compB, patternC: compC },
    aux: { patternA: leadA, patternB: leadB, patternC: leadC },
    texture: { patternA: padA, patternB: padB, patternC: padC }
  };
})();
const __XEN_JAZZ12_SCORES = (() => {
  // 12-EDO semitones relative to Bb3 (0=Bb3, 2=C4, 4=D4, 5=Eb4, 7=F4, 9=G4, 11=A4, 12=Bb4).
  // Pattern A: 8-bar modern jazz standard in Bb:
  //   Cm9 | F13 -> F7b9 | Bbmaj9 | G7#9 -> G7b9 | Cm9 -> Fm9 | Bb13 -> Ebmaj9 | Dm7 -> G7b13 | Cm9 -> F7alt
  const bassA = [
    [0, 0, 3.5, -10, 0.92],
    [0, 4, 3.5, -12, 0.84],
    [0, 8, 3.5, -13, 0.86],
    [0, 12, 3.5, -15, 0.84],
    [1, 0, 3.5, -17, 0.94],
    [1, 4, 3.5, -15, 0.84],
    [1, 8, 3.5, -13, 0.86],
    [1, 12, 2.4, -10, 0.86],
    [1, 14.65, 1.2, -11, 0.74],
    [2, 0, 3.5, -12, 0.94],
    [2, 4, 3.5, -13, 0.84],
    [2, 8, 3.5, -15, 0.86],
    [2, 12, 3.5, -14, 0.84],
    [3, 0, 3.5, -15, 0.92],
    [3, 4, 3.5, -11, 0.84],
    [3, 8, 3.5, -8, 0.86],
    [3, 12, 2.4, -9, 0.84],
    [3, 14.65, 1.2, -11, 0.74],
    [4, 0, 3.5, -10, 0.92],
    [4, 4, 3.5, -15, 0.84],
    [4, 8, 3.5, -17, 0.92],
    [4, 12, 3.5, -14, 0.86],
    [5, 0, 3.5, -12, 0.92],
    [5, 4, 3.5, -10, 0.84],
    [5, 8, 3.5, -7, 0.9],
    [5, 12, 3.5, -9, 0.84],
    [6, 0, 3.5, -8, 0.9],
    [6, 4, 3.5, -13, 0.84],
    [6, 8, 3.5, -15, 0.9],
    [6, 12, 3.5, -11, 0.84],
    [7, 0, 3.5, -10, 0.92],
    [7, 4, 3.5, -15, 0.84],
    [7, 8, 3.5, -17, 0.92],
    [7, 12, 2.4, -11, 0.88],
    [7, 14.65, 1.2, -9, 0.76]
  ];
  const compA = [
    [0, 0, 2.8, [-7, -3, 0, 4], 0.74],
    [0, 6.65, 2.4, [-7, -3, 0, 4], 0.68],
    [0, 14.65, 1.3, [-7, -3, -1, 4], 0.64],
    [1, 4, 2.8, [-7, -3, -1, 4], 0.74],
    [1, 10.65, 2.4, [-7, -4, -1, 2], 0.72],
    [2, 0, 3.0, [-8, -5, -1, 2], 0.76],
    [2, 6.65, 2.4, [-8, -5, -1, 2], 0.68],
    [2, 14.65, 1.3, [-5, -1, 1, 5], 0.66],
    [3, 4, 2.8, [-5, -1, 1, 5], 0.74],
    [3, 10.65, 2.4, [-5, -2, 1, 3], 0.72],
    [4, 0, 2.8, [-7, -3, 0, 4], 0.74],
    [4, 8, 2.8, [-2, 2, 5, 9], 0.76],
    [4, 14.65, 1.3, [-8, -2, 2, 9], 0.66],
    [5, 4, 2.4, [-8, -2, 2, 7], 0.72],
    [5, 8, 3.2, [-3, 0, 4, 7], 0.76],
    [5, 14.65, 1.3, [-5, -1, 2, 6], 0.64],
    [6, 0, 2.8, [-5, -1, 2, 6], 0.74],
    [6, 8, 2.8, [-5, 1, 5, 9], 0.76],
    [6, 14.65, 1.3, [-7, -3, 0, 4], 0.66],
    [7, 2.65, 2.4, [-7, -3, 0, 4], 0.72],
    [7, 8, 2.6, [-7, -1, 3, 8], 0.76],
    [7, 12, 2.6, [-7, -1, 2, 8], 0.74]
  ];
  const leadA = [
    [0, 2.65, 1.3, 16, 0.84],
    [0, 4, 2.4, 14, 0.86],
    [0, 6.65, 1.3, 12, 0.82],
    [0, 8, 3.2, 9, 0.88],
    [0, 12, 2.4, 5, 0.8],
    [0, 14.65, 1.3, 7, 0.78],
    [1, 0, 2.4, 9, 0.84],
    [1, 2.65, 1.3, 11, 0.84],
    [1, 4, 2.4, 14, 0.88],
    [1, 6.65, 1.3, 16, 0.86],
    [1, 8, 2.4, 17, 0.92],
    [1, 10.65, 1.3, 14, 0.84],
    [1, 12, 2.4, 11, 0.86],
    [1, 14.65, 1.3, 8, 0.82],
    [2, 0, 3.6, 7, 0.86],
    [2, 4, 2.4, 11, 0.86],
    [2, 6.65, 1.3, 14, 0.88],
    [2, 8, 3.8, 16, 0.92],
    [2, 12, 2.4, 14, 0.86],
    [2, 14.65, 1.3, 12, 0.82],
    [3, 0, 2.4, 12, 0.86],
    [3, 2.65, 1.3, 11, 0.82],
    [3, 4, 2.4, 9, 0.84],
    [3, 6.65, 1.3, 7, 0.8],
    [3, 8, 2.4, 5, 0.84],
    [3, 10.65, 1.3, 4, 0.8],
    [3, 12, 2.4, 1, 0.82],
    [3, 14.65, 1.3, 2, 0.8],
    [4, 0, 2.4, 5, 0.84],
    [4, 2.65, 1.3, 9, 0.84],
    [4, 4, 3.2, 12, 0.88],
    [4, 8, 2.4, 14, 0.88],
    [4, 10.65, 1.3, 17, 0.92],
    [4, 12, 2.4, 14, 0.86],
    [4, 14.65, 1.3, 10, 0.82],
    [5, 0, 2.4, 9, 0.84],
    [5, 2.65, 1.3, 10, 0.84],
    [5, 4, 3.2, 12, 0.88],
    [5, 8, 2.4, 16, 0.9],
    [5, 10.65, 1.3, 19, 0.94],
    [5, 12, 2.4, 16, 0.88],
    [5, 14.65, 1.3, 14, 0.84],
    [6, 0, 2.4, 11, 0.86],
    [6, 2.65, 1.3, 14, 0.88],
    [6, 4, 3.2, 16, 0.9],
    [6, 8, 2.4, 12, 0.86],
    [6, 10.65, 1.3, 11, 0.84],
    [6, 12, 2.4, 7, 0.82],
    [6, 14.65, 1.3, 5, 0.8],
    [7, 0, 2.4, 7, 0.84],
    [7, 2.65, 1.3, 9, 0.84],
    [7, 4, 2.4, 12, 0.88],
    [7, 6.65, 1.3, 15, 0.9],
    [7, 8, 2.4, 14, 0.88],
    [7, 10.65, 1.3, 11, 0.84],
    [7, 12, 2.4, 8, 0.84],
    [7, 14.65, 1.3, 7, 0.82]
  ];
  const padA = [
    [0, 0, 15.5, [-7, 0], 0.52],
    [1, 0, 15.5, [-7, -1], 0.54],
    [2, 0, 15.5, [-8, -1], 0.54],
    [3, 0, 15.5, [-5, 1], 0.54],
    [4, 0, 7.5, [-7, 0], 0.52],
    [4, 8, 7.5, [-2, 5], 0.54],
    [5, 0, 7.5, [-8, -2], 0.52],
    [5, 8, 7.5, [-3, 4], 0.54],
    [6, 0, 7.5, [-5, 2], 0.52],
    [6, 8, 7.5, [-5, 1], 0.54],
    [7, 0, 7.5, [-7, 0], 0.52],
    [7, 8, 7.5, [-7, -1], 0.56]
  ];
  // Pattern B: Bridge (Gm9 | C13 | Fm9 | Bb13 | Ebmaj9 | Ab13#11 | Dm7b5 | G7alt)
  const bassB = [
    [0, 0, 3.5, -15, 0.92],
    [0, 4, 3.5, -13, 0.84],
    [0, 8, 3.5, -12, 0.86],
    [0, 12, 3.5, -11, 0.84],
    [1, 0, 3.5, -10, 0.92],
    [1, 4, 3.5, -12, 0.84],
    [1, 8, 3.5, -13, 0.86],
    [1, 12, 3.5, -15, 0.84],
    [2, 0, 3.5, -17, 0.94],
    [2, 4, 3.5, -15, 0.84],
    [2, 8, 3.5, -14, 0.86],
    [2, 12, 3.5, -13, 0.84],
    [3, 0, 3.5, -12, 0.92],
    [3, 4, 3.5, -10, 0.84],
    [3, 8, 3.5, -8, 0.86],
    [3, 12, 3.5, -8, 0.84],
    [4, 0, 3.5, -7, 0.9],
    [4, 4, 3.5, -8, 0.84],
    [4, 8, 3.5, -10, 0.86],
    [4, 12, 3.5, -12, 0.84],
    [5, 0, 3.5, -14, 0.92],
    [5, 4, 3.5, -12, 0.84],
    [5, 8, 3.5, -10, 0.86],
    [5, 12, 3.5, -9, 0.84],
    [6, 0, 3.5, -8, 0.9],
    [6, 4, 3.5, -10, 0.84],
    [6, 8, 3.5, -14, 0.88],
    [6, 12, 3.5, -13, 0.84],
    [7, 0, 3.5, -15, 0.92],
    [7, 4, 3.5, -11, 0.84],
    [7, 8, 3.5, -8, 0.86],
    [7, 12, 3.5, -9, 0.86]
  ];
  const compB = [
    [0, 0, 2.8, [-3, 0, 4, 7], 0.74],
    [0, 6.65, 2.4, [-3, 0, 4, 7], 0.68],
    [0, 14.65, 1.3, [-6, -2, 4, 9], 0.66],
    [1, 4, 2.8, [-6, -2, 4, 9], 0.74],
    [1, 10.65, 2.4, [-6, -2, 2, 9], 0.7],
    [2, 0, 2.8, [-2, 2, 5, 9], 0.74],
    [2, 6.65, 2.4, [-2, 2, 5, 9], 0.68],
    [2, 14.65, 1.3, [-8, -2, 2, 9], 0.66],
    [3, 4, 2.8, [-8, -2, 2, 9], 0.74],
    [3, 10.65, 2.4, [-8, -2, 0, 7], 0.7],
    [4, 0, 3.0, [-3, 0, 4, 7], 0.76],
    [4, 6.65, 2.4, [-3, 0, 4, 7], 0.7],
    [4, 14.65, 1.3, [-4, 0, 4, 8], 0.68],
    [5, 4, 2.8, [-4, 0, 4, 8], 0.76],
    [5, 10.65, 2.4, [-4, 0, 2, 8], 0.72],
    [6, 0, 2.8, [-5, -2, 2, 5], 0.74],
    [6, 6.65, 2.4, [-5, -2, 2, 5], 0.7],
    [6, 14.65, 1.3, [-5, -2, 1, 5], 0.68],
    [7, 2.65, 2.6, [-5, -2, 1, 5], 0.76],
    [7, 8, 3.0, [-5, -2, 1, 3], 0.76]
  ];
  const leadB = [
    [0, 0, 3.2, 12, 0.88],
    [0, 4, 2.4, 14, 0.86],
    [0, 6.65, 1.3, 16, 0.88],
    [0, 8, 3.2, 19, 0.92],
    [0, 12, 2.4, 16, 0.86],
    [0, 14.65, 1.3, 14, 0.84],
    [1, 0, 2.4, 18, 0.9],
    [1, 2.65, 1.3, 16, 0.86],
    [1, 4, 3.2, 14, 0.88],
    [1, 8, 2.4, 12, 0.84],
    [1, 10.65, 1.3, 9, 0.82],
    [1, 12, 3.2, 10, 0.84],
    [2, 0, 3.2, 10, 0.88],
    [2, 4, 2.4, 12, 0.86],
    [2, 6.65, 1.3, 14, 0.88],
    [2, 8, 3.2, 17, 0.92],
    [2, 12, 2.4, 14, 0.86],
    [2, 14.65, 1.3, 12, 0.84],
    [3, 0, 2.4, 16, 0.9],
    [3, 2.65, 1.3, 14, 0.86],
    [3, 4, 3.2, 12, 0.88],
    [3, 8, 2.4, 10, 0.84],
    [3, 10.65, 1.3, 7, 0.82],
    [3, 12, 3.2, 9, 0.84],
    [4, 0, 3.6, 9, 0.88],
    [4, 4, 2.4, 12, 0.88],
    [4, 6.65, 1.3, 16, 0.9],
    [4, 8, 3.6, 19, 0.94],
    [4, 12, 3.4, 16, 0.88],
    [5, 0, 2.4, 14, 0.88],
    [5, 2.65, 1.3, 16, 0.9],
    [5, 4, 3.2, 18, 0.92],
    [5, 8, 2.4, 16, 0.88],
    [5, 10.65, 1.3, 12, 0.84],
    [5, 12, 3.2, 10, 0.86],
    [6, 0, 2.4, 10, 0.86],
    [6, 2.65, 1.3, 12, 0.86],
    [6, 4, 3.2, 14, 0.88],
    [6, 8, 2.4, 10, 0.86],
    [6, 10.65, 1.3, 9, 0.84],
    [6, 12, 3.2, 5, 0.84],
    [7, 0, 2.4, 5, 0.84],
    [7, 2.65, 1.3, 8, 0.86],
    [7, 4, 2.4, 10, 0.88],
    [7, 6.65, 1.3, 13, 0.9],
    [7, 8, 3.2, 12, 0.88],
    [7, 12, 3.2, 9, 0.84]
  ];
  const padB = [
    [0, 0, 15.5, [0, 7], 0.52],
    [1, 0, 15.5, [-6, 4], 0.54],
    [2, 0, 15.5, [-2, 5], 0.52],
    [3, 0, 15.5, [-8, -2], 0.54],
    [4, 0, 15.5, [-3, 4], 0.54],
    [5, 0, 15.5, [-4, 4], 0.56],
    [6, 0, 15.5, [-5, -2], 0.54],
    [7, 0, 15.5, [-5, 1], 0.56]
  ];
  // Pattern C: Swinging Bebop Solo Chorus over Bb changes
  const bassC = [
    [0, 0, 2.6, -10, 0.94],
    [0, 2.65, 1.2, -12, 0.78],
    [0, 4, 3.5, -13, 0.88],
    [0, 8, 3.5, -15, 0.86],
    [0, 12, 3.5, -16, 0.84],
    [1, 0, 3.5, -17, 0.94],
    [1, 4, 3.5, -15, 0.86],
    [1, 8, 3.5, -13, 0.88],
    [1, 12, 2.4, -10, 0.86],
    [1, 14.65, 1.2, -11, 0.76],
    [2, 0, 2.6, -12, 0.94],
    [2, 2.65, 1.2, -10, 0.8],
    [2, 4, 3.5, -13, 0.88],
    [2, 8, 3.5, -15, 0.86],
    [2, 12, 3.5, -14, 0.84],
    [3, 0, 3.5, -15, 0.94],
    [3, 4, 3.5, -11, 0.86],
    [3, 8, 3.5, -8, 0.88],
    [3, 12, 2.4, -9, 0.86],
    [3, 14.65, 1.2, -11, 0.76],
    [4, 0, 3.5, -10, 0.94],
    [4, 4, 3.5, -15, 0.86],
    [4, 8, 3.5, -17, 0.94],
    [4, 12, 3.5, -14, 0.86],
    [5, 0, 3.5, -12, 0.94],
    [5, 4, 3.5, -10, 0.86],
    [5, 8, 3.5, -7, 0.92],
    [5, 12, 3.5, -9, 0.86],
    [6, 0, 3.5, -8, 0.92],
    [6, 4, 3.5, -13, 0.86],
    [6, 8, 3.5, -15, 0.92],
    [6, 12, 3.5, -11, 0.86],
    [7, 0, 2.6, -10, 0.94],
    [7, 2.65, 1.2, -12, 0.8],
    [7, 4, 3.5, -17, 0.94],
    [7, 8, 3.5, -15, 0.88],
    [7, 12, 2.4, -11, 0.9],
    [7, 14.65, 1.2, -9, 0.78]
  ];
  const compC = [
    [0, 0, 1.8, [-7, -3, 0, 4], 0.78],
    [0, 6.65, 1.8, [-7, -3, 0, 4], 0.74],
    [0, 10.65, 1.8, [-7, -3, 2, 4], 0.72],
    [0, 14.65, 1.3, [-7, -3, -1, 4], 0.72],
    [1, 2.65, 1.8, [-7, -3, -1, 4], 0.76],
    [1, 8, 2.0, [-7, -4, -1, 2], 0.76],
    [1, 12, 2.0, [-7, -1, 3, 8], 0.74],
    [2, 0, 1.8, [-8, -5, -1, 2], 0.78],
    [2, 4, 1.8, [-8, -3, -1, 2], 0.72],
    [2, 6.65, 2.0, [-8, -5, -1, 2], 0.74],
    [2, 14.65, 1.3, [-5, -1, 1, 5], 0.72],
    [3, 2.65, 1.8, [-5, -1, 1, 5], 0.76],
    [3, 8, 2.2, [-5, -2, 1, 3], 0.76],
    [3, 12, 2.0, [-5, -2, 1, 5], 0.74],
    [4, 0, 1.8, [-7, -3, 0, 4], 0.76],
    [4, 4, 1.8, [-7, -3, 0, 4], 0.72],
    [4, 8, 2.0, [-2, 2, 5, 9], 0.78],
    [4, 14.65, 1.3, [-8, -2, 2, 9], 0.72],
    [5, 2.65, 1.8, [-8, -2, 2, 9], 0.74],
    [5, 8, 2.2, [-3, 0, 4, 7], 0.78],
    [5, 12, 2.0, [-3, 0, 4, 9], 0.74],
    [6, 0, 1.8, [-5, -1, 2, 6], 0.76],
    [6, 6.65, 1.8, [-5, -1, 2, 6], 0.72],
    [6, 8, 2.2, [-5, 1, 5, 9], 0.78],
    [6, 14.65, 1.3, [-7, -3, 0, 4], 0.72],
    [7, 2.65, 1.8, [-7, -3, 0, 4], 0.74],
    [7, 6.65, 2.0, [-7, -1, 3, 8], 0.78],
    [7, 12, 2.4, [-7, -1, 2, 8], 0.78]
  ];
  const leadC = [
    [0, 0, 1.8, 14, 0.88],
    [0, 2.65, 1.2, 16, 0.84],
    [0, 4, 1.8, 17, 0.9],
    [0, 6.65, 1.2, 19, 0.92],
    [0, 8, 1.8, 17, 0.86],
    [0, 10.65, 1.2, 16, 0.84],
    [0, 12, 1.8, 14, 0.86],
    [0, 14.65, 1.2, 12, 0.82],
    [1, 0, 1.8, 11, 0.88],
    [1, 2.65, 1.2, 14, 0.86],
    [1, 4, 1.8, 16, 0.9],
    [1, 6.65, 1.2, 17, 0.92],
    [1, 8, 1.8, 15, 0.88],
    [1, 10.65, 1.2, 14, 0.86],
    [1, 12, 1.8, 11, 0.86],
    [1, 14.65, 1.2, 8, 0.84],
    [2, 0, 1.8, 7, 0.86],
    [2, 2.65, 1.2, 9, 0.84],
    [2, 4, 1.8, 11, 0.88],
    [2, 6.65, 1.2, 12, 0.88],
    [2, 8, 1.8, 14, 0.9],
    [2, 10.65, 1.2, 16, 0.92],
    [2, 12, 2.4, 19, 0.94],
    [2, 14.65, 1.2, 16, 0.86],
    [3, 0, 1.8, 17, 0.9],
    [3, 2.65, 1.2, 15, 0.86],
    [3, 4, 1.8, 14, 0.88],
    [3, 6.65, 1.2, 12, 0.84],
    [3, 8, 1.8, 11, 0.86],
    [3, 10.65, 1.2, 9, 0.84],
    [3, 12, 1.8, 7, 0.84],
    [3, 14.65, 1.2, 5, 0.82],
    [4, 0, 1.8, 9, 0.86],
    [4, 2.65, 1.2, 12, 0.88],
    [4, 4, 1.8, 14, 0.9],
    [4, 6.65, 1.2, 16, 0.9],
    [4, 8, 1.8, 17, 0.92],
    [4, 10.65, 1.2, 19, 0.94],
    [4, 12, 1.8, 17, 0.88],
    [4, 14.65, 1.2, 14, 0.84],
    [5, 0, 1.8, 12, 0.88],
    [5, 2.65, 1.2, 14, 0.88],
    [5, 4, 1.8, 16, 0.9],
    [5, 6.65, 1.2, 17, 0.92],
    [5, 8, 1.8, 19, 0.94],
    [5, 10.65, 1.2, 21, 0.94],
    [5, 12, 2.4, 19, 0.9],
    [5, 14.65, 1.2, 16, 0.86],
    [6, 0, 1.8, 14, 0.88],
    [6, 2.65, 1.2, 16, 0.88],
    [6, 4, 1.8, 18, 0.9],
    [6, 6.65, 1.2, 16, 0.86],
    [6, 8, 1.8, 17, 0.9],
    [6, 10.65, 1.2, 15, 0.86],
    [6, 12, 1.8, 14, 0.88],
    [6, 14.65, 1.2, 12, 0.84],
    [7, 0, 1.8, 14, 0.88],
    [7, 2.65, 1.2, 12, 0.84],
    [7, 4, 1.8, 9, 0.86],
    [7, 6.65, 1.2, 11, 0.86],
    [7, 8, 1.8, 15, 0.9],
    [7, 10.65, 1.2, 14, 0.88],
    [7, 12, 2.4, 11, 0.88],
    [7, 14.65, 1.2, 8, 0.84]
  ];
  const padC = [
    [0, 0, 15.5, [-7, 0, 4], 0.52],
    [1, 0, 15.5, [-7, -1, 4], 0.54],
    [2, 0, 15.5, [-8, -1, 2], 0.54],
    [3, 0, 15.5, [-5, 1, 5], 0.54],
    [4, 0, 7.5, [-7, 0, 4], 0.52],
    [4, 8, 7.5, [-2, 5, 9], 0.54],
    [5, 0, 7.5, [-8, -2, 2], 0.52],
    [5, 8, 7.5, [-3, 4, 7], 0.54],
    [6, 0, 7.5, [-5, 2, 6], 0.52],
    [6, 8, 7.5, [-5, 1, 5], 0.54],
    [7, 0, 7.5, [-7, 0, 4], 0.52],
    [7, 8, 7.5, [-7, -1, 3], 0.56]
  ];
  return {
    bass: { patternA: bassA, patternB: bassB, patternC: bassC },
    companion: { patternA: compA, patternB: compB, patternC: compC },
    aux: { patternA: leadA, patternB: leadB, patternC: leadC },
    texture: { patternA: padA, patternB: padB, patternC: padC }
  };
})();
const __XEN_BAROQUE_JI_SCORES = (() => {
  // Pure 5-limit Just Intonation (RW degrees at D4 = 293.66 Hz):
  // 0:D(1/1), 1:E(9/8), 2:F(6/5), 3:F#(5/4), 4:G(4/3), 6:A(3/2), 7:Bb(8/5), 9:B(5/3), 11:C#(15/8)
  // Voices: texture = Soprano (bell_tone), aux = Alto (reedTone), companion = Tenor (clean_pluck), bass = Bass (haloStrings)
  // Subject in D minor (2 bars, shifted to octave `o`):
  const subj = (b0, o, v) => [
    [b0, 0, 3.8, [o, 0], v],
    [b0, 4, 3.8, [o, 6], v + 0.04],
    [b0, 8, 2.85, [o, 2], v],
    [b0, 11, 0.95, [o, 1], v - 0.06],
    [b0, 12, 1.9, [o, 0], v],
    [b0, 14, 1.9, [o, 2], v],
    [b0 + 1, 0, 1.9, [o, 1], v],
    [b0 + 1, 2, 1.9, [o - 1, 11], v - 0.04],
    [b0 + 1, 4, 1.9, [o, 0], v],
    [b0 + 1, 6, 1.9, [o, 1], v],
    [b0 + 1, 8, 0.95, [o, 2], v],
    [b0 + 1, 9, 0.95, [o, 4], v],
    [b0 + 1, 10, 0.95, [o, 6], v + 0.04],
    [b0 + 1, 11, 0.95, [o, 7], v + 0.04],
    [b0 + 1, 12, 1.9, [o, 6], v + 0.02],
    [b0 + 1, 14, 1.9, [o, 4], v - 0.02]
  ];
  // Tonal Answer at the Dominant A (pure 5-limit A-D-C#-B-A hexachord, shifted to octave `o` where root A is [o-1,6]):
  const answ = (b0, o, v) => [
    [b0, 0, 3.8, [o - 1, 6], v],
    [b0, 4, 3.8, [o, 0], v + 0.04],
    [b0, 8, 2.85, [o - 1, 11], v],
    [b0, 11, 0.95, [o - 1, 9], v - 0.06],
    [b0, 12, 1.9, [o - 1, 6], v],
    [b0, 14, 1.9, [o - 1, 11], v],
    [b0 + 1, 0, 1.9, [o - 1, 9], v],
    [b0 + 1, 2, 1.9, [o - 1, 6], v - 0.04],
    [b0 + 1, 4, 1.9, [o - 1, 9], v],
    [b0 + 1, 6, 1.9, [o - 1, 11], v],
    [b0 + 1, 8, 0.95, [o, 0], v],
    [b0 + 1, 9, 0.95, [o, 1], v],
    [b0 + 1, 10, 0.95, [o, 3], v + 0.04],
    [b0 + 1, 11, 0.95, [o, 1], v],
    [b0 + 1, 12, 1.9, [o, 0], v + 0.02],
    [b0 + 1, 14, 1.9, [o - 1, 11], v - 0.02]
  ];
  // Pattern A: Authentic 4-Voice Baroque Fugal Exposition (Soprano -> Alto -> Tenor -> Bass)
  const sopA = [
    ...subj(0, 0, 0.84),
    // Bars 2-3: Countersubject above Alto's Tonal Answer
    [2, 0, 1.9, [0, 2], 0.78],
    [2, 2, 1.9, [0, 1], 0.74],
    [2, 4, 1.9, [0, 2], 0.78],
    [2, 6, 1.9, [0, 6], 0.82],
    [2, 8, 1.9, [0, 6], 0.82],
    [2, 10, 1.9, [0, 4], 0.78],
    [2, 12, 1.9, [0, 3], 0.8],
    [2, 14, 1.9, [0, 1], 0.76],
    [3, 0, 1.9, [0, 4], 0.78],
    [3, 2, 1.9, [0, 3], 0.78],
    [3, 4, 1.9, [0, 4], 0.8],
    [3, 6, 1.9, [0, 1], 0.76],
    [3, 8, 1.9, [0, 3], 0.8],
    [3, 10, 1.9, [0, 6], 0.84],
    [3, 12, 1.9, [0, 6], 0.84],
    [3, 14, 1.9, [0, 6], 0.82],
    // Bars 4-5: Free sparkling counterpoint above Tenor Subject & Alto Countersubject
    [4, 0, 3.8, [0, 2], 0.8],
    [4, 4, 1.9, [0, 4], 0.78],
    [4, 6, 1.9, [0, 6], 0.82],
    [4, 8, 1.9, [0, 7], 0.84],
    [4, 10, 1.9, [0, 6], 0.8],
    [4, 12, 1.9, [0, 4], 0.78],
    [4, 14, 1.9, [0, 2], 0.76],
    [5, 0, 1.9, [0, 1], 0.78],
    [5, 2, 1.9, [0, 6], 0.82],
    [5, 4, 1.9, [0, 6], 0.82],
    [5, 6, 1.9, [0, 4], 0.78],
    [5, 8, 1.9, [0, 2], 0.8],
    [5, 10, 1.9, [0, 7], 0.84],
    [5, 12, 1.9, [0, 6], 0.84],
    [5, 14, 1.9, [0, 4], 0.8],
    // Bars 6-7: Four-voice climax & authentic cadence in D minor
    [6, 0, 1.9, [0, 2], 0.82],
    [6, 2, 1.9, [0, 6], 0.86],
    [6, 4, 3.8, [1, 0], 0.9],
    [6, 8, 1.9, [0, 7], 0.86],
    [6, 10, 1.9, [0, 6], 0.84],
    [6, 12, 1.9, [0, 4], 0.82],
    [6, 14, 1.9, [0, 2], 0.8],
    [7, 0, 1.9, [0, 4], 0.84],
    [7, 2, 1.9, [0, 7], 0.88],
    [7, 4, 1.9, [0, 6], 0.86],
    [7, 6, 1.9, [0, 1], 0.84],
    [7, 8, 2.8, [0, 1], 0.86],
    [7, 11, 0.95, [0, 0], 0.82],
    [7, 12, 3.8, [0, 0], 0.9]
  ];
  const altoA = [
    // Bars 0-1: Rest (Soprano alone)
    ...answ(2, 0, 0.82),
    // Bars 4-5: Countersubject above Tenor Subject
    [4, 0, 1.9, [0, 0], 0.78],
    [4, 2, 1.9, [-1, 11], 0.74],
    [4, 4, 1.9, [0, 0], 0.78],
    [4, 6, 1.9, [0, 2], 0.8],
    [4, 8, 1.9, [0, 0], 0.78],
    [4, 10, 1.9, [-1, 7], 0.76],
    [4, 12, 1.9, [-1, 6], 0.78],
    [4, 14, 1.9, [0, 0], 0.78],
    [5, 0, 1.9, [-1, 6], 0.76],
    [5, 2, 1.9, [-1, 11], 0.78],
    [5, 4, 1.9, [0, 0], 0.8],
    [5, 6, 1.9, [-1, 6], 0.76],
    [5, 8, 1.9, [0, 0], 0.78],
    [5, 10, 1.9, [0, 2], 0.8],
    [5, 12, 1.9, [0, 1], 0.8],
    [5, 14, 1.9, [-1, 11], 0.78],
    // Bars 6-7: Four-voice harmonic weaving to D-minor cadence
    [6, 0, 3.8, [0, 0], 0.8],
    [6, 4, 1.9, [0, 2], 0.82],
    [6, 6, 1.9, [0, 0], 0.8],
    [6, 8, 3.8, [0, 0], 0.8],
    [6, 12, 1.9, [-1, 7], 0.78],
    [6, 14, 1.9, [-1, 6], 0.78],
    [7, 0, 3.8, [-1, 7], 0.82],
    [7, 4, 1.9, [-1, 6], 0.8],
    [7, 6, 1.9, [-1, 11], 0.82],
    [7, 8, 3.8, [-1, 11], 0.84],
    [7, 12, 3.8, [0, 2], 0.86]
  ];
  const tenorA = [
    // Bars 0-3: Rest (Soprano & Alto)
    ...subj(4, -1, 0.82),
    // Bars 6-7: Harpsichord/lute Tenor counterpoint above Bass entry
    [6, 0, 1.9, [-1, 6], 0.78],
    [6, 2, 1.9, [-1, 4], 0.76],
    [6, 4, 1.9, [-1, 2], 0.78],
    [6, 6, 1.9, [-1, 6], 0.8],
    [6, 8, 1.9, [-1, 7], 0.82],
    [6, 10, 1.9, [-1, 4], 0.78],
    [6, 12, 1.9, [-1, 2], 0.8],
    [6, 14, 1.9, [-1, 0], 0.78],
    [7, 0, 1.9, [-1, 4], 0.8],
    [7, 2, 1.9, [-1, 2], 0.78],
    [7, 4, 1.9, [-1, 1], 0.82],
    [7, 6, 1.9, [-1, 6], 0.82],
    [7, 8, 1.9, [-1, 6], 0.84],
    [7, 10, 1.9, [-1, 4], 0.8],
    [7, 12, 3.8, [-1, 6], 0.86]
  ];
  const bassA = [
    // Bars 0-5: Rest until 4th-voice Bass Entry!
    ...answ(6, -1, 0.88).slice(0, 8),
    // Bar 7: Cadential Baroque Bass (iv -> V -> i: G2 -> A2 -> A1/D2)
    [7, 0, 3.8, [-2, 4], 0.88],
    [7, 4, 3.8, [-2, 6], 0.9],
    [7, 8, 3.8, [-2, 6], 0.92],
    [7, 12, 3.8, [-2, 0], 0.94]
  ];
  // Pattern B: Baroque Episode (Bars 0-3) & Tight 4-Voice Stretto (Bars 4-7)
  const sopB = [
    // Episode trading 16th-note subject tail
    [0, 0, 0.95, [0, 2], 0.8],
    [0, 1, 0.95, [0, 4], 0.8],
    [0, 2, 0.95, [0, 6], 0.84],
    [0, 3, 0.95, [0, 7], 0.84],
    [0, 4, 3.8, [0, 6], 0.86],
    [0, 8, 3.8, [0, 4], 0.8],
    [0, 12, 3.8, [0, 2], 0.8],
    [1, 0, 1.9, [0, 4], 0.8],
    [1, 2, 1.9, [0, 7], 0.84],
    [1, 4, 0.95, [0, 6], 0.82],
    [1, 5, 0.95, [0, 4], 0.8],
    [1, 6, 0.95, [0, 2], 0.8],
    [1, 7, 0.95, [0, 1], 0.78],
    [1, 8, 3.8, [0, 2], 0.82],
    [1, 12, 3.8, [0, 1], 0.8],
    [2, 0, 3.8, [0, 0], 0.82],
    [2, 4, 0.95, [0, 2], 0.8],
    [2, 5, 0.95, [0, 4], 0.82],
    [2, 6, 0.95, [0, 6], 0.84],
    [2, 7, 0.95, [0, 7], 0.86],
    [2, 8, 3.8, [1, 0], 0.88],
    [2, 12, 3.8, [0, 7], 0.84],
    [3, 0, 1.9, [0, 6], 0.84],
    [3, 2, 1.9, [0, 4], 0.8],
    [3, 4, 1.9, [0, 2], 0.82],
    [3, 6, 1.9, [0, 1], 0.8],
    [3, 8, 3.8, [0, 6], 0.86],
    [3, 12, 3.8, [0, 1], 0.84],
    // Stretto: Soprano leads at Bar 4.0!
    ...subj(4, 0, 0.88),
    [6, 0, 1.9, [0, 2], 0.84],
    [6, 2, 1.9, [0, 4], 0.84],
    [6, 4, 1.9, [0, 6], 0.88],
    [6, 6, 1.9, [0, 7], 0.88],
    [6, 8, 3.8, [1, 0], 0.92],
    [6, 12, 3.8, [0, 7], 0.86],
    [7, 0, 1.9, [0, 6], 0.88],
    [7, 2, 1.9, [0, 4], 0.84],
    [7, 4, 1.9, [0, 3], 0.86],
    [7, 6, 1.9, [0, 1], 0.84],
    [7, 8, 7.6, [0, 6], 0.9]
  ];
  const altoB = [
    [0, 0, 3.8, [0, 0], 0.78],
    [0, 4, 0.95, [-1, 11], 0.76],
    [0, 5, 0.95, [0, 0], 0.78],
    [0, 6, 0.95, [0, 1], 0.8],
    [0, 7, 0.95, [0, 2], 0.82],
    [0, 8, 3.8, [0, 0], 0.8],
    [0, 12, 3.8, [-1, 7], 0.78],
    [1, 0, 3.8, [-1, 7], 0.8],
    [1, 4, 3.8, [-1, 6], 0.78],
    [1, 8, 0.95, [-1, 7], 0.78],
    [1, 9, 0.95, [0, 0], 0.8],
    [1, 10, 0.95, [0, 1], 0.8],
    [1, 11, 0.95, [0, 2], 0.82],
    [1, 12, 3.8, [-1, 11], 0.8],
    [2, 0, 1.9, [0, 2], 0.8],
    [2, 2, 1.9, [0, 1], 0.78],
    [2, 4, 3.8, [0, 0], 0.8],
    [2, 8, 1.9, [0, 2], 0.82],
    [2, 10, 1.9, [0, 4], 0.82],
    [2, 12, 3.8, [0, 2], 0.8],
    [3, 0, 3.8, [0, 1], 0.8],
    [3, 4, 3.8, [-1, 11], 0.8],
    [3, 8, 3.8, [0, 1], 0.82],
    [3, 12, 3.8, [-1, 11], 0.82],
    // Stretto: Alto answers 2 beats after Soprano (Bar 4 beat 3)!
    [4, 8, 3.8, [-1, 6], 0.84],
    [4, 12, 3.8, [0, 0], 0.86],
    [5, 0, 2.85, [-1, 11], 0.84],
    [5, 3, 0.95, [-1, 9], 0.78],
    [5, 4, 1.9, [-1, 6], 0.82],
    [5, 6, 1.9, [-1, 11], 0.84],
    [5, 8, 1.9, [-1, 9], 0.8],
    [5, 10, 1.9, [-1, 6], 0.8],
    [5, 12, 1.9, [-1, 9], 0.82],
    [5, 14, 1.9, [-1, 11], 0.84],
    [6, 0, 1.9, [0, 0], 0.84],
    [6, 2, 1.9, [0, 2], 0.84],
    [6, 4, 3.8, [0, 4], 0.86],
    [6, 8, 1.9, [0, 2], 0.84],
    [6, 10, 1.9, [0, 0], 0.82],
    [6, 12, 3.8, [0, 2], 0.84],
    [7, 0, 3.8, [0, 1], 0.84],
    [7, 4, 3.8, [-1, 11], 0.84],
    [7, 8, 7.6, [0, 1], 0.88]
  ];
  const tenorB = [
    [0, 0, 3.8, [-1, 6], 0.78],
    [0, 4, 3.8, [-1, 2], 0.78],
    [0, 8, 0.95, [-1, 4], 0.78],
    [0, 9, 0.95, [-1, 6], 0.8],
    [0, 10, 0.95, [-1, 7], 0.82],
    [0, 11, 0.95, [0, 0], 0.82],
    [0, 12, 3.8, [-1, 6], 0.8],
    [1, 0, 3.8, [-1, 4], 0.8],
    [1, 4, 3.8, [-1, 2], 0.78],
    [1, 8, 3.8, [-1, 4], 0.8],
    [1, 12, 3.8, [-1, 6], 0.82],
    [2, 0, 0.95, [-1, 2], 0.78],
    [2, 1, 0.95, [-1, 4], 0.78],
    [2, 2, 0.95, [-1, 6], 0.8],
    [2, 3, 0.95, [-1, 7], 0.82],
    [2, 4, 3.8, [-1, 6], 0.82],
    [2, 8, 3.8, [-1, 7], 0.82],
    [2, 12, 3.8, [-1, 4], 0.8],
    [3, 0, 3.8, [-1, 6], 0.82],
    [3, 4, 3.8, [-1, 6], 0.82],
    [3, 8, 3.8, [-1, 11], 0.84],
    [3, 12, 3.8, [-1, 6], 0.82],
    // Stretto: Tenor enters with Subject at Bar 5.0!
    ...subj(5, -1, 0.86),
    [7, 0, 1.9, [-1, 6], 0.84],
    [7, 2, 1.9, [-1, 4], 0.82],
    [7, 4, 1.9, [-1, 6], 0.84],
    [7, 6, 1.9, [-1, 1], 0.82],
    [7, 8, 7.6, [-1, 11], 0.86]
  ];
  const bassB = [
    [0, 0, 3.8, [-2, 0], 0.88],
    [0, 4, 3.8, [-2, 2], 0.84],
    [0, 8, 3.8, [-2, 4], 0.86],
    [0, 12, 3.8, [-2, 2], 0.84],
    [1, 0, 3.8, [-2, 4], 0.86],
    [1, 4, 3.8, [-2, 0], 0.84],
    [1, 8, 3.8, [-2, 7], 0.86],
    [1, 12, 3.8, [-2, 6], 0.88],
    [2, 0, 3.8, [-2, 0], 0.88],
    [2, 4, 3.8, [-2, 6], 0.86],
    [2, 8, 3.8, [-2, 7], 0.88],
    [2, 12, 3.8, [-2, 4], 0.86],
    [3, 0, 3.8, [-2, 6], 0.88],
    [3, 4, 3.8, [-2, 6], 0.88],
    [3, 8, 3.8, [-2, 6], 0.9],
    [3, 12, 3.8, [-2, 6], 0.9],
    // Stretto: Bass enters with Subject head at Bar 5 beat 3!
    [5, 8, 3.8, [-2, 0], 0.9],
    [5, 12, 3.8, [-2, 6], 0.92],
    [6, 0, 2.85, [-2, 2], 0.88],
    [6, 3, 0.95, [-2, 1], 0.82],
    [6, 4, 1.9, [-2, 0], 0.88],
    [6, 6, 1.9, [-2, 2], 0.86],
    [6, 8, 3.8, [-2, 4], 0.9],
    [6, 12, 3.8, [-2, 7], 0.88],
    [7, 0, 3.8, [-2, 6], 0.9],
    [7, 4, 3.8, [-2, 6], 0.92],
    [7, 8, 7.6, [-2, 6], 0.94]
  ];
  // Pattern C: Grand Organ Pedal Point (Dominant A -> Tonic D) & Pure JI Picardy Third Finale (D-F#-A)
  const sopC = [
    [0, 0, 1.9, [0, 6], 0.86],
    [0, 2, 1.9, [0, 7], 0.84],
    [0, 4, 1.9, [0, 6], 0.86],
    [0, 6, 1.9, [0, 4], 0.82],
    [0, 8, 0.95, [0, 2], 0.82],
    [0, 9, 0.95, [0, 4], 0.82],
    [0, 10, 0.95, [0, 6], 0.86],
    [0, 11, 0.95, [0, 7], 0.88],
    [0, 12, 3.8, [1, 0], 0.9],
    [1, 0, 1.9, [0, 7], 0.86],
    [1, 2, 1.9, [0, 6], 0.84],
    [1, 4, 1.9, [0, 4], 0.84],
    [1, 6, 1.9, [0, 2], 0.82],
    [1, 8, 1.9, [0, 1], 0.84],
    [1, 10, 1.9, [0, 4], 0.84],
    [1, 12, 1.9, [0, 2], 0.84],
    [1, 14, 1.9, [0, 1], 0.82],
    [2, 0, 3.8, [0, 6], 0.88],
    [2, 4, 1.9, [0, 4], 0.84],
    [2, 6, 1.9, [0, 6], 0.86],
    [2, 8, 1.9, [0, 7], 0.88],
    [2, 10, 1.9, [1, 0], 0.92],
    [2, 12, 1.9, [0, 7], 0.88],
    [2, 14, 1.9, [0, 6], 0.86],
    [3, 0, 1.9, [0, 4], 0.86],
    [3, 2, 1.9, [0, 2], 0.84],
    [3, 4, 1.9, [0, 1], 0.86],
    [3, 6, 1.9, [0, 4], 0.86],
    [3, 8, 3.8, [0, 6], 0.9],
    [3, 12, 3.8, [0, 1], 0.88],
    [4, 0, 3.8, [0, 2], 0.88],
    [4, 4, 0.95, [0, 4], 0.84],
    [4, 5, 0.95, [0, 6], 0.86],
    [4, 6, 0.95, [0, 7], 0.88],
    [4, 7, 0.95, [0, 6], 0.86],
    [4, 8, 3.8, [0, 4], 0.86],
    [4, 12, 3.8, [0, 7], 0.88],
    [5, 0, 1.9, [0, 6], 0.88],
    [5, 2, 1.9, [0, 4], 0.84],
    [5, 4, 1.9, [0, 2], 0.84],
    [5, 6, 1.9, [0, 6], 0.88],
    [5, 8, 3.8, [1, 0], 0.92],
    [5, 12, 3.8, [0, 6], 0.88],
    [6, 0, 1.9, [0, 7], 0.88],
    [6, 2, 1.9, [0, 4], 0.86],
    [6, 4, 1.9, [0, 6], 0.88],
    [6, 6, 1.9, [0, 1], 0.86],
    [6, 8, 2.8, [0, 1], 0.88],
    [6, 11, 0.95, [0, 0], 0.84],
    [6, 12, 3.8, [0, 3], 0.9],
    [7, 0, 1.9, [0, 4], 0.88],
    [7, 2, 1.9, [0, 6], 0.9],
    [7, 4, 1.9, [0, 9], 0.9],
    [7, 6, 1.9, [0, 11], 0.92],
    [7, 8, 7.8, [1, 0], 0.94]
  ];
  const altoC = [
    [0, 0, 3.8, [0, 1], 0.8],
    [0, 4, 3.8, [0, 2], 0.82],
    [0, 8, 3.8, [0, 0], 0.82],
    [0, 12, 3.8, [0, 2], 0.82],
    [1, 0, 3.8, [0, 4], 0.82],
    [1, 4, 3.8, [0, 0], 0.8],
    [1, 8, 3.8, [-1, 11], 0.82],
    [1, 12, 3.8, [-1, 6], 0.8],
    [2, 0, 3.8, [0, 1], 0.82],
    [2, 4, 3.8, [0, 0], 0.82],
    [2, 8, 3.8, [0, 2], 0.84],
    [2, 12, 3.8, [0, 1], 0.82],
    [3, 0, 3.8, [0, 0], 0.82],
    [3, 4, 3.8, [-1, 11], 0.84],
    [3, 8, 3.8, [0, 1], 0.86],
    [3, 12, 3.8, [-1, 11], 0.84],
    [4, 0, 3.8, [0, 0], 0.84],
    [4, 4, 3.8, [0, 2], 0.84],
    [4, 8, 3.8, [0, 0], 0.84],
    [4, 12, 3.8, [0, 4], 0.84],
    [5, 0, 3.8, [0, 2], 0.84],
    [5, 4, 3.8, [0, 0], 0.82],
    [5, 8, 3.8, [0, 2], 0.86],
    [5, 12, 3.8, [0, 0], 0.84],
    [6, 0, 3.8, [0, 4], 0.86],
    [6, 4, 3.8, [0, 1], 0.86],
    [6, 8, 3.8, [-1, 11], 0.86],
    [6, 12, 3.8, [0, 0], 0.86],
    [7, 0, 3.8, [0, 4], 0.86],
    [7, 4, 3.8, [0, 1], 0.86],
    [7, 8, 7.8, [0, 3], 0.92]
  ];
  const tenorC = [
    [0, 0, 1.9, [-1, 11], 0.8],
    [0, 2, 1.9, [0, 0], 0.8],
    [0, 4, 1.9, [-1, 6], 0.8],
    [0, 6, 1.9, [-1, 7], 0.82],
    [0, 8, 1.9, [-1, 6], 0.8],
    [0, 10, 1.9, [-1, 4], 0.78],
    [0, 12, 1.9, [-1, 6], 0.82],
    [0, 14, 1.9, [-1, 7], 0.82],
    [1, 0, 1.9, [-1, 4], 0.8],
    [1, 2, 1.9, [-1, 7], 0.82],
    [1, 4, 1.9, [-1, 6], 0.82],
    [1, 6, 1.9, [-1, 4], 0.8],
    [1, 8, 1.9, [-1, 6], 0.82],
    [1, 10, 1.9, [-1, 11], 0.84],
    [1, 12, 1.9, [0, 0], 0.84],
    [1, 14, 1.9, [-1, 11], 0.82],
    [2, 0, 1.9, [-1, 6], 0.82],
    [2, 2, 1.9, [-1, 11], 0.84],
    [2, 4, 1.9, [0, 0], 0.84],
    [2, 6, 1.9, [-1, 7], 0.82],
    [2, 8, 1.9, [-1, 6], 0.82],
    [2, 10, 1.9, [-1, 4], 0.8],
    [2, 12, 1.9, [-1, 2], 0.82],
    [2, 14, 1.9, [-1, 4], 0.82],
    [3, 0, 1.9, [-1, 6], 0.84],
    [3, 2, 1.9, [-1, 4], 0.82],
    [3, 4, 1.9, [-1, 6], 0.84],
    [3, 6, 1.9, [-1, 11], 0.84],
    [3, 8, 3.8, [-1, 11], 0.86],
    [3, 12, 3.8, [-1, 6], 0.84],
    [4, 0, 1.9, [-1, 6], 0.84],
    [4, 2, 1.9, [-1, 4], 0.82],
    [4, 4, 1.9, [-1, 2], 0.84],
    [4, 6, 1.9, [-1, 6], 0.84],
    [4, 8, 1.9, [-1, 7], 0.86],
    [4, 10, 1.9, [-1, 4], 0.84],
    [4, 12, 1.9, [-1, 7], 0.86],
    [4, 14, 1.9, [-1, 6], 0.84],
    [5, 0, 1.9, [-1, 2], 0.84],
    [5, 2, 1.9, [-1, 6], 0.86],
    [5, 4, 1.9, [-1, 4], 0.84],
    [5, 6, 1.9, [-1, 2], 0.84],
    [5, 8, 1.9, [-1, 6], 0.86],
    [5, 10, 1.9, [-1, 7], 0.86],
    [5, 12, 1.9, [-1, 6], 0.86],
    [5, 14, 1.9, [-1, 4], 0.84],
    [6, 0, 1.9, [-1, 7], 0.86],
    [6, 2, 1.9, [-1, 4], 0.84],
    [6, 4, 1.9, [-1, 6], 0.86],
    [6, 6, 1.9, [-1, 4], 0.84],
    [6, 8, 3.8, [-1, 6], 0.88],
    [6, 12, 3.8, [-1, 6], 0.88],
    [7, 0, 1.9, [-1, 7], 0.86],
    [7, 2, 1.9, [-1, 4], 0.86],
    [7, 4, 1.9, [-1, 6], 0.88],
    [7, 6, 1.9, [-1, 11], 0.88],
    [7, 8, 7.8, [-1, 6], 0.92]
  ];
  const bassC = [
    // Bars 0-3: Dominant Pedal on A2 ([-2,6])
    [0, 0, 15.6, [-2, 6], 0.9],
    [1, 0, 15.6, [-2, 6], 0.9],
    [2, 0, 15.6, [-2, 6], 0.92],
    [3, 0, 15.6, [-2, 6], 0.92],
    // Bars 4-7: Tonic Pedal on D2 ([-2,0]) -> iv -> V -> Grand Picardy I (D2)
    [4, 0, 15.6, [-2, 0], 0.92],
    [5, 0, 15.6, [-2, 0], 0.92],
    [6, 0, 3.8, [-2, 4], 0.9],
    [6, 4, 3.8, [-2, 6], 0.92],
    [6, 8, 3.8, [-2, 6], 0.92],
    [6, 12, 3.8, [-2, 0], 0.94],
    [7, 0, 3.8, [-2, 4], 0.9],
    [7, 4, 3.8, [-2, 6], 0.92],
    [7, 8, 7.8, [-2, 0], 0.96]
  ];
  return {
    bass: { patternA: bassA, patternB: bassB, patternC: bassC },
    companion: { patternA: tenorA, patternB: tenorB, patternC: tenorC },
    aux: { patternA: altoA, patternB: altoB, patternC: altoC },
    texture: { patternA: sopA, patternB: sopB, patternC: sopC }
  };
})();
function __xenBuildBuiltinCompositionNotes(presetId, trackId, patternId, composer) {
  const pat = patternId === "patternB" || patternId === "patternC" ? patternId : "patternA";
  if (presetId === "jazz31") {
    const evs = __XEN_JAZZ31_SCORES[trackId]?.[pat] ?? [];
    const fp =
      trackId === "texture"
        ? { fadeIn: 0.4, fadeOutMin: 0.4, fadeOutRatio: 0.28 }
        : trackId === "aux"
          ? { fadeIn: 0.1, fadeOutMin: 0.14, fadeOutRatio: 0.2 }
          : { fadeIn: 0.06, fadeOutMin: 0.14, fadeOutRatio: 0.2 };
    return __xenScoreEventsToNotes(composer, trackId, evs, (s) => s * (1200 / 31), 8, fp);
  }
  if (presetId === "jazz12") {
    const evs = __XEN_JAZZ12_SCORES[trackId]?.[pat] ?? [];
    const fp =
      trackId === "texture"
        ? { fadeIn: 0.45, fadeOutMin: 0.45, fadeOutRatio: 0.3 }
        : trackId === "aux"
          ? { fadeIn: 0.08, fadeOutMin: 0.14, fadeOutRatio: 0.2 }
          : { fadeIn: 0.05, fadeOutMin: 0.12, fadeOutRatio: 0.18 };
    return __xenScoreEventsToNotes(composer, trackId, evs, (s) => s * 100, 8, fp);
  }
  if (presetId === "baroqueJi") {
    const evs = __XEN_BAROQUE_JI_SCORES[trackId]?.[pat] ?? [];
    const fp =
      trackId === "bass"
        ? { fadeIn: 0.12, fadeOutMin: 0.18, fadeOutRatio: 0.16 }
        : { fadeIn: 0.05, fadeOutMin: 0.1, fadeOutRatio: 0.14, pairPitch: !0 };
    if (trackId === "bass") fp.pairPitch = !0;
    return __xenScoreEventsToNotes(
      composer,
      trackId,
      evs,
      (pair) => pair[0] * 1200 + (RW[pair[1]]?.cents ?? 0),
      8,
      fp
    );
  }
  return [];
}
function __xenBuildBuiltinCompositionChoices() {
  return __XEN_BUILTIN_COMPOSITIONS.map((spec) => {
    const composer = B7(spec.bars, void 0, spec.presetId);
    const project = {
      id: spec.id,
      name: spec.name,
      composer,
      patternVariants: rB(composer),
      patternLinks: tB(composer.tracks.map((r) => r.id))
    };
    return { id: project.id, name: project.name, builtIn: !0, project };
  });
}
function $n(e) {
  const t = Number.isFinite(e.baseHz) ? e.baseHz : 220,
    n = e.beatsPerBar ?? 4,
    r = e.pitchLines?.length ? e.pitchLines.map((s) => ({ ...s })) : sR(e.tuning ?? "ji", t),
    a = e.pitchSteps?.length ? e.pitchSteps.map((s) => ({ ...s })) : WS(r, t),
    o = qS(e),
    i = { pitchSteps: a, pitchLines: r, stepsPerBar: e.stepsPerBar, beatsPerBar: n, bars: e.bars };
  return {
    pitchSteps: a,
    pitchLines: r,
    timeGuideMarkers: e.timeGuideMarkers?.length
      ? e.timeGuideMarkers.map((s) => ({ ...s }))
      : ll(e.bars, n, o),
    tracks: e.tracks.map((s, l) => uR(s, l)),
    notes: e.notes.map((s) => QS(i, { ...s })),
    selectedTrackId: e.selectedTrackId,
    selectedNoteId: e.selectedNoteId,
    compositionPresetId: e.compositionPresetId ?? "jazz",
    tuning: e.tuning ?? "12edo",
    repetitionModel: e.repetitionModel ?? am(e.tuning ?? "12edo"),
    baseHz: t,
    beatsPerBar: n,
    stepsPerBar: e.stepsPerBar,
    segmentCount: o,
    bars: e.bars,
    zoom: e.zoom,
    scrollX: e.scrollX,
    zoomY: e.zoomY ?? 1,
    scrollY: e.scrollY ?? 0,
    activeTrackIds: [...e.activeTrackIds],
    samplePlaybackSettings: __mlNormalizeSamplePlaybackSettings(e.samplePlaybackSettings),
    ...nodalComposerSourceFields(e)
  };
}
function Bo(e, t) {
  return e.tracks.find((n) => n.id === t) ?? e.tracks[0];
}
function XL(e, t, n, r, a) {
  return e.notes
    .filter((o) => wa(e, o) === t && n >= cn(e, o) && n < cn(e, o) + yr(e, o))
    .sort((o, i) => {
      if (a) {
        const s = o.id === a ? 1 : 0,
          l = i.id === a ? 1 : 0;
        if (s !== l) return l - s;
      }
      if (r) {
        const s = o.trackId === r ? 1 : 0,
          l = i.trackId === r ? 1 : 0;
        if (s !== l) return l - s;
      }
      return yr(e, o) !== yr(e, i) ? yr(e, o) - yr(e, i) : cn(e, o) - cn(e, i);
    });
}
function uE(e, t, n) {
  return XL(e, t, n).length;
}
function dE(e) {
  return {
    startUnit: Math.min(e.anchorUnit, e.headUnit),
    endUnit: Math.max(e.anchorUnit, e.headUnit),
    startChannelIndex: Math.min(e.anchorChannelIndex, e.headChannelIndex),
    endChannelIndex: Math.max(e.anchorChannelIndex, e.headChannelIndex)
  };
}
function T7(e, t, n) {
  const r = wa(e, t);
  if (r < n.startChannelIndex || r > n.endChannelIndex) return !1;
  const a = cn(e, t);
  return a + yr(e, t) >= n.startUnit && a <= n.endUnit;
}
function L7(e, t, n = e.bars) {
  const r = x7(t),
    a = $n({ ...e, bars: Da(n) });
  return (
    (a.compositionPresetId = t),
    (a.tuning = r.tuning),
    (a.repetitionModel = r.repetitionModel ?? am(r.tuning)),
    (a.baseHz = r.baseHz),
    (a.bars = Da(n)),
    (a.pitchLines = th(a).nextPitchLines),
    (a.pitchSteps = th(a).nextPitchSteps),
    (a.timeGuideMarkers = ll(a.bars, a.beatsPerBar, qS(a))),
    (a.tracks = a.tracks.map((o, i) => ({
      ...o,
      label: Lp(o.id, i),
      instrumentPreset: r.instrumentPresets[o.id] ?? o.instrumentPreset,
      volume: r.trackVolumes?.[o.id] ?? o.volume,
      pan: r.trackPans?.[o.id] ?? o.pan,
      patternPresetId: r.defaultTrackPatterns[o.id] ?? o.patternPresetId ?? "patternA",
      enabled: !0
    }))),
    (a.activeTrackIds = a.tracks.map((o) => o.id)),
    (a.notes = []),
    a.tracks.forEach((o) => {
      a.notes.push(...lR(o.id, o.patternPresetId ?? "patternA", a));
    }),
    (a.notes = a.notes.map((o) => pr(a, o)).sort((o, i) => cn(a, o) - cn(a, i))),
    (a.selectedTrackId = a.tracks[0]?.id ?? "bass"),
    (a.selectedNoteId = a.notes[0]?.id ?? null),
    $n(a)
  );
}
function YL(e, t, n) {
  e.compositionPresetId || (e.compositionPresetId = "jazz");
  const r = e.tracks.find((a) => a.id === t);
  (r && ((r.patternPresetId = n), (r.enabled = !0)),
    (e.notes = e.notes.filter((a) => a.trackId !== t)),
    e.notes.push(...lR(t, n, e)),
    (e.notes = e.notes.map((a) => pr(e, a)).sort((a, o) => cn(e, a) - cn(e, o))),
    e.activeTrackIds.includes(t) || e.activeTrackIds.push(t),
    (e.selectedTrackId = t),
    (e.selectedNoteId = e.notes.find((a) => a.trackId === t)?.id ?? null));
}
function VEe(e) {
  const t = $n(e);
  return (
    (t.notes = t.notes.filter((n) => !t.tracks.some((r) => r.id === n.trackId))),
    t.tracks.forEach((n) => {
      YL(t, n.id, n.patternPresetId ?? US(n.id));
    }),
    (t.activeTrackIds = t.tracks.map((n) => n.id)),
    (t.selectedTrackId = t.tracks[0]?.id ?? "bass"),
    (t.selectedNoteId =
      t.notes.find((n) => n.trackId === t.selectedTrackId)?.id ?? t.notes[0]?.id ?? null),
    $n(t)
  );
}
function WEe(e, t) {
  const n = $n(t);
  return (
    (n.notes = [...UL(e, n), ...R7(e, n)]),
    (n.selectedTrackId = "bass"),
    (n.selectedNoteId = n.notes[0]?.id ?? null),
    (n.activeTrackIds = ["bass", "companion"]),
    n
  );
}
function B7(e = il.barsInterpretation, t = il.bassPattern, n = "jazz") {
  const r = $n(cR(e));
  return L7(r, n, e);
}
const qEe = Object.freeze(
    Object.defineProperty(
      {
        __proto__: null,
        DEFAULT_GROOVE_MACHINE: il,
        DEFAULT_LOOP_TRACKS: Vp,
        DEFAULT_TOOL_SETTINGS: Cp,
        DRUM_LANE_COLORS: RM,
        DRUM_LANE_LABELS: wM,
        LOOP_COMPOSER_GUTTER_W: KL,
        LOOP_COMPOSER_HEADER_H: $L,
        LOOP_COMPOSER_MAX_VISIBLE_LINES: HL,
        LOOP_COMPOSITION_PRESETS: cE,
        MAX_HISTORY: E7,
        TUNING_DEFAULT_REPETITION: HEe,
        applyLoopCompositionPreset: L7,
        applyLoopTrackPatternPreset: YL,
        buildBassPatternNotes: UL,
        buildChordGhostNotes: M7,
        buildChordNotesFromStep: w7,
        buildCompanionPatternNotes: R7,
        buildLoopComposerDemoState: B7,
        buildLoopComposerFromMicrotoSeed: F7,
        buildLoopComposerFromPresets: WEe,
        buildLoopLineLayout: VL,
        buildTrackPatternNotes: lR,
        canonicalLoopNoteOctaveOffset: om,
        centeredRegisterOffsets: m7,
        chordIntervalsForVoicing: QL,
        clamp01: qL,
        clampComposerLength: nl,
        cloneDrumComputerState: im,
        cloneGrooveMachineConfig: v7,
        cloneLoopComposerState: $n,
        composerChannelCount: Ra,
        composerRepetitionRatio: DEe,
        composerTrackById: Bo,
        countActiveDrumSteps: GL,
        createDefaultLoopTimeGuides: ll,
        createEmptyDrumComputer: zL,
        createEmptyLoopComposer: cR,
        createLoopPitchLinesFromTuning: sR,
        cycleDrumCellValue: A7,
        defaultLoopTrackLabel: Lp,
        defaultLoopTrackPatternPreset: US,
        derivePitchStepsFromLines: WS,
        drumPatternMatrixToState: iR,
        durationUnitsForMicrotoMovement: I7,
        effectiveLoopLineHz: Su,
        getDefaultRepetitionModelForTuning: am,
        getLoopCompositionPresetMeta: x7,
        getLoopNoteLineRect: WL,
        getLoopNoteScreenRect: og,
        getLoopTimeGuides: ni,
        hydrateLoopNoteEvent: QS,
        hydrateLoopTrack: uR,
        inferLoopSegmentCount: qS,
        isLoopActiveFragmentCutMarker: S7,
        isLoopEditableFragmentCutMarker: eh,
        isLoopInternalBarTimeGuideMarker: y7,
        lineIndexFromMicrotoSemi: ox,
        loopLineBaseLabel: b7,
        loopLineDisplayLabel: CM,
        loopUnitToLabel: aS,
        loopUnitsPerBeat: Li,
        makeLoopNote: Fi,
        mapMicrotoTuningToCanonical: C7,
        normalizeLoopSelectionBox: dE,
        noteChannelIndex: wa,
        noteDurationUnits: yr,
        noteFadeInUnits: rR,
        noteFadeOutUnits: aR,
        noteIntersectsLoopSelection: T7,
        noteStartUnit: cn,
        notesAtGridCell: XL,
        overlapCountAtCell: uE,
        parseLoopLineIndex: OL,
        parseLoopPitchIndex: NL,
        rebuildLoopComposerPitchField: th,
        remapLoopNotesToPitchLines: g7,
        resetLoopComposerTracksToInstrumentPresets: VEe,
        resizeDrumComputerState: wg,
        resolveLoopNoteInstrumentPreset: _L,
        resolveLoopNoteSampleId: oR,
        sanitizeGrooveMachineConfig: jL,
        sortLoopPitchLinesDescending: p7,
        syncLoopNoteToState: pr,
        totalComposerSteps: Xa,
        totalLoopUnits: Mu,
        trackIdForMicrotoMovementKind: k7,
        velocityForMicrotoMovement: P7
      },
      Symbol.toStringTag,
      { value: "Module" }
    )
  ),
  D7 = "xensonar-melodic-loop-projects-v1",
  JL = "builtin-random-demo-preset",
  N7 = "Random Demo Preset",
  ZL = ["patternA", "patternB", "patternC"];
function Wd(e) {
  return e.map((t) => ({ ...t }));
}
function Bi(e) {
  return Object.fromEntries(
    Object.entries(e).map(([t, n]) => [t, Object.fromEntries(ZL.map((r) => [r, Wd(n[r] ?? [])]))])
  );
}
function Di(e) {
  return Object.fromEntries(
    Object.entries(e).map(([t, n]) => [
      t,
      {
        patternA: n.patternA ?? "patternA",
        patternB: n.patternB ?? "patternA",
        patternC: n.patternC ?? "patternA"
      }
    ])
  );
}
function dR(e, t) {
  return [...t].sort((n, r) => cn(e, n) - cn(e, r));
}
function eB() {
  return { patternA: "patternA", patternB: "patternB", patternC: "patternC" };
}
function mR() {
  return { patternA: "patternA", patternB: "patternA", patternC: "patternA" };
}
function tB(e) {
  return Object.fromEntries(e.map((t) => [t, eB()]));
}
function nB(e) {
  return Object.fromEntries(e.map((t) => [t, mR()]));
}
function rB(e) {
  return Object.fromEntries(
    e.tracks.map((t) => [t.id, Object.fromEntries(ZL.map((n) => [n, dR(e, lR(t.id, n, e))]))])
  );
}
function aB(e) {
  return Object.fromEntries(
    e.tracks.map((t) => {
      const n = dR(
        e,
        e.notes.filter((r) => r.trackId === t.id)
      );
      return [t.id, { patternA: Wd(n), patternB: Wd(n), patternC: Wd(n) }];
    })
  );
}
function O7(e, t, n) {
  return e[t]?.[n] ?? n;
}
function KS(e, t, n, r) {
  const a = O7(t, n, r);
  return Wd(e[n]?.[a] ?? e[n]?.[r] ?? []);
}
function _7(e, t, n) {
  const r = $n(e),
    a = r.tracks.flatMap((o) => KS(t, n, o.id, o.patternPresetId ?? "patternA"));
  return (
    (r.notes = dR(r, a)),
    (r.selectedNoteId =
      r.notes.find((o) => o.trackId === r.selectedTrackId)?.id ?? r.notes[0]?.id ?? null),
    (r.activeTrackIds = r.tracks.filter((o) => o.enabled).map((o) => o.id)),
    r
  );
}
function hO(e, t) {
  return JSON.stringify(dR(e, t));
}
function kM(e) {
  const { previousComposer: t, nextComposer: n, variants: r, links: a } = e,
    o = Bi(r),
    i = Di(a);
  return (
    n.tracks.forEach((s) => {
      const l = s.id,
        c = s.patternPresetId ?? "patternA",
        d = t.notes.filter((g) => g.trackId === l),
        p = n.notes.filter((g) => g.trackId === l),
        f = hO(t, d) !== hO(n, p);
      if (
        ((o[l] = o[l] ?? { patternA: [], patternB: [], patternC: [] }),
        (i[l] = i[l] ?? mR()),
        f && c !== "patternA" && i[l][c] !== c)
      ) {
        const g = Wd(o[l].patternA ?? []);
        (["patternB", "patternC"].forEach((y) => {
          y !== c && i[l][y] === "patternA" && ((i[l][y] = y), (o[l][y] = Wd(g)));
        }),
          (i[l][c] = c));
      }
      ZL.forEach((g) => {
        (i[l]?.[g] ?? g) === c && (o[l][g] = Wd(p));
      });
    }),
    { variants: o, links: i }
  );
}
function oB(e) {
  return B7(e, void 0, "oriental");
}
function z7(e) {
  const t = oB(e),
    n = {
      id: JL,
      name: N7,
      composer: t,
      patternVariants: rB(t),
      patternLinks: tB(t.tracks.map((r) => r.id))
    };
  return [
    { id: n.id, name: n.name, builtIn: !0, project: n },
    ...__xenBuildBuiltinCompositionChoices()
  ];
}
function iB(e) {
  const t = $n(e);
  return (
    (t.notes = []),
    (t.selectedNoteId = null),
    (t.compositionPresetId = "jazz"),
    (t.samplePlaybackSettings = __mlNormalizeSamplePlaybackSettings(null)),
    (t.tracks = t.tracks.map((n) => ({ ...n, patternPresetId: "patternA" }))),
    (t.selectedTrackId = t.tracks[0]?.id ?? t.selectedTrackId),
    (t.activeTrackIds = t.tracks.filter((n) => n.enabled).map((n) => n.id)),
    {
      id: "scratch",
      name: "Scratch",
      composer: t,
      patternVariants: aB(t),
      patternLinks: nB(t.tracks.map((n) => n.id))
    }
  );
}
function QEe(e) {
  const t = cR(e);
  return iB(t);
} // F4.3.8: A read error must never be auto-persisted as an empty project library.
// The raw, potentially recoverable browser value is retained until manually recovered.
let __mlLibraryStorageProtected = false;
let __mlLibraryStorageError = "";
function __mlSavedProjectsStorageStatus() {
  return { protected: __mlLibraryStorageProtected, error: __mlLibraryStorageError };
}

/* xen-lazy:canonical */

function __XMEM02CNormalizeProjects(entries) {
  if (!Array.isArray(entries)) throw new TypeError("XMEM-02C invalid project array");
  const ids = new Set(),
    loaded = [];
  for (const entry of entries) {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.id !== "string" ||
      !entry.id.trim() ||
      !entry.composer ||
      !Array.isArray(entry.composer.tracks) ||
      ids.has(entry.id)
    )
      throw new TypeError("XMEM-02C invalid or duplicate Melodic project");
    ids.add(entry.id);
    const composer = $n(entry.composer);
    loaded.push({
      id: entry.id,
      name: String(entry.name || "Projekt"),
      composer,
      patternVariants: Bi(entry.patternVariants ?? aB(composer)),
      patternLinks: Di(entry.patternLinks ?? nB(composer.tracks.map((track) => track.id))),
      origin: entry.origin ?? "browserLocal",
      sourcePackageId: entry.sourcePackageId ?? null,
      syncState: entry.syncState ?? "localOnly",
      contentHash: entry.contentHash ?? null
    });
  }
  return loaded;
}
window.__XMEM02CNormalizeProjects = __XMEM02CNormalizeProjects;
// XMEM-02C.2: a persisted selection fences sync j7/G7 first, then hydrates
// asynchronously. No top-level await or IDB open on the module's boot path.
if (window.XenSonarXMemMelodicCutoverTest)
  void window.XenSonarXMemMelodicCutoverTest.bootstrap().catch(() => {});
function __xmemMelodicLegacyFence() {
  // Even an invalid authority marker blocks sync legacy access; no auto-downgrade.
  try {
    return window.localStorage.getItem("xensonar-xmem-melodic-authority-test-v1") !== null;
  } catch (_) {
    return true;
  }
}
function j7() {
  if (typeof window === "undefined") return [];
  const cutover = window.XenSonarXMemMelodicCutoverTest;
  if (!cutover && __xmemMelodicLegacyFence()) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError =
      "Persistent IndexedDB authority detected; legacy Melodic storage cannot be used by this build.";
    return [];
  }
  if (cutover?.status().status === "inactive" && !cutover.legacyAllowed()) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError = "Another tab selected persistent IDB authority";
    return [];
  }
  if (cutover?.active()) {
    try {
      const result = __XMEM02CNormalizeProjects(cutover.snapshot());
      __mlLibraryStorageProtected = false;
      __mlLibraryStorageError = "";
      return result;
    } catch (error) {
      __mlLibraryStorageProtected = true;
      __mlLibraryStorageError = String(error);
      return [];
    }
  }
  if (cutover && ["blocked", "hydrating"].includes(cutover.status().status)) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError = "XMEM-02C hydration pending or blocked";
    return [];
  }
  try {
    const raw = window.localStorage.getItem(D7);
    if (raw === null) {
      __mlLibraryStorageProtected = false;
      __mlLibraryStorageError = "";
      return [];
    }
    const entries = JSON.parse(raw);
    if (!Array.isArray(entries)) throw new TypeError("Saved Melodic projects must be an array");
    const ids = new Set(),
      loaded = [];
    for (const entry of entries) {
      if (
        !entry ||
        typeof entry !== "object" ||
        typeof entry.id !== "string" ||
        !entry.id.trim() ||
        !entry.composer ||
        !Array.isArray(entry.composer.tracks) ||
        ids.has(entry.id)
      ) {
        throw new TypeError(
          "Invalid or duplicate Melodic project record. Original library protected."
        );
      }
      ids.add(entry.id);
      const composer = $n(entry.composer);
      const patternVariants = Bi(entry.patternVariants ?? aB(composer));
      const patternLinks = Di(entry.patternLinks ?? nB(composer.tracks.map((track) => track.id)));
      loaded.push({
        id: entry.id,
        name: String(entry.name || "Projekt"),
        composer,
        patternVariants,
        patternLinks,
        origin: entry.origin ?? "browserLocal",
        sourcePackageId: entry.sourcePackageId ?? null,
        syncState: entry.syncState ?? "localOnly",
        contentHash: entry.contentHash ?? null
      });
    }
    __mlLibraryStorageProtected = false;
    __mlLibraryStorageError = "";
    return loaded;
  } catch (error) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError = error instanceof Error ? error.message : String(error);
    console.warn("[xensonar][melodic-project-library][load-protected]", error);
    return [];
  }
}
function G7(projects) {
  if (typeof window === "undefined") return true;
  const cutover = window.XenSonarXMemMelodicCutoverTest;
  if (!cutover && __xmemMelodicLegacyFence()) {
    __mlLibraryStorageProtected = true;
    __mlLibraryStorageError =
      "Persistent IndexedDB authority detected; legacy Melodic storage cannot be used by this build.";
    return false;
  }
  if (cutover?.status().status === "inactive" && !cutover.legacyAllowed()) {
    __mlLibraryStorageError = "Another tab selected persistent IDB authority";
    return false;
  }
  if (cutover && cutover.status().status !== "inactive") {
    __mlLibraryStorageError = "XMEM-02C synchronous write refused; use verified async repository";
    return false;
  }
  if (__mlLibraryStorageProtected) {
    console.warn("[xensonar][melodic-project-library][write-blocked] Existing raw data retained.");
    return false;
  }
  try {
    window.localStorage.setItem(D7, JSON.stringify(projects));
    __mlLibraryStorageError = "";
    return true;
  } catch (error) {
    __mlLibraryStorageError = error instanceof Error ? error.message : String(error);
    console.warn("[xensonar][melodic-project-library][save-failed]", error);
    return false;
  }
}
function H7(e) {
  let t = 1;
  const n = new Set(e.map((r) => r.name));
  for (; n.has(`Projekt ${t}`);) t += 1;
  return `Projekt ${t}`;
}
const UEe = Object.freeze(
    Object.defineProperty(
      {
        __proto__: null,
        RANDOM_DEMO_MELODIC_PROJECT_ID: JL,
        RANDOM_DEMO_MELODIC_PROJECT_NAME: N7,
        applyPatternVariantsToComposer: _7,
        cloneMelodicPatternLinkMap: Di,
        cloneMelodicPatternVariantMap: Bi,
        createBuiltInMelodicProjects: z7,
        createDefaultScratchProject: QEe,
        createGeneratedPatternVariantsFromComposer: rB,
        createLinkedPatternLink: mR,
        createLinkedScratchPatternLinks: nB,
        createLinkedScratchVariantsFromComposer: aB,
        createRandomDemoMelodicComposer: oB,
        createScratchMelodicComposer: iB,
        createSelfPatternLink: eB,
        createSelfPatternLinksForTracks: tB,
        createUserMelodicProjectName: H7,
        loadSavedMelodicProjects: j7,
        persistSavedMelodicProjects: G7,
        resolvePatternSource: O7,
        resolveVariantNotes: KS,
        syncPatternStoresAfterComposerMutation: kM
      },
      Symbol.toStringTag,
      { value: "Module" }
    )
  ),
  V7 = "xensonar-melodic-workspace",
  W7 = 1,
  yt = {
    workspace: "melodic-workspace",
    savedProjects: "saved-projects",
    sampleLibrary: "sample-library",
    gridLibrary: "grid-library",
    customRasterPresetLibrary: "custom-raster-preset-library",
    customRasterPresets: "custom-raster-presets",
    materialLibrary: "material-library",
    rootFollowBank: "root-follow-bank",
    bassClipLibrary: "bass-clip-library",
    bassPatternLibrary: "bass-pattern-library",
    bassPatterns: "bass-patterns",
    drumConfigLibrary: "drum-config-library",
    spectralForgeProjectLibrary: "spectral-forge-project-library",
    spectralForgeCustomStampLibrary: "spectral-forge-custom-stamp-library",
    syntheticForgeSavedWorkspaceLibrary: "synthetic-forge-workspace-project-library",
    syntheticForgeCurrentWorkspace: "synthetic-forge-current-workspace",
    spectralForgeSavedWorkspaceLibraryLegacy: "spectral-forge-workspace-project-library",
    spectralForgeCurrentWorkspaceLegacy: "spectral-forge-current-workspace",
    residentConstellationLibrary: "resident-constellation-library",
    browserLocalStorage: "browser-local-storage"
  },
  Vb = {
    gridLibrary: [yt.gridLibrary, yt.customRasterPresetLibrary, yt.customRasterPresets],
    bassClipLibrary: [yt.bassClipLibrary, yt.bassPatternLibrary, yt.bassPatterns],
    syntheticForgeSavedWorkspaces: [
      yt.syntheticForgeSavedWorkspaceLibrary,
      yt.spectralForgeSavedWorkspaceLibraryLegacy
    ],
    syntheticForgeCurrentWorkspace: [
      yt.syntheticForgeCurrentWorkspace,
      yt.spectralForgeCurrentWorkspaceLegacy
    ],
    residentConstellations: [yt.residentConstellationLibrary]
  },
  Rk = {
    customRasterPresetLibrary: [
      "gridLibrary",
      "customRasterPresets",
      "customRasterPresetLibrary",
      "customRasterPresetLibraryV1"
    ],
    bassClipLibrary: [
      "bassClipLibrary",
      "bassPatternLibrary",
      "bassPatterns",
      "bassPatternLibraryV1"
    ],
    residentConstellations: ["residentConstellations", "room3ResidentConstellations"]
  },
  KEe = new Set([
    yt.gridLibrary,
    yt.customRasterPresetLibrary,
    yt.customRasterPresets,
    yt.materialLibrary,
    yt.rootFollowBank,
    yt.bassClipLibrary,
    yt.bassPatternLibrary,
    yt.bassPatterns,
    yt.drumConfigLibrary,
    yt.spectralForgeProjectLibrary,
    yt.spectralForgeCustomStampLibrary,
    yt.residentConstellationLibrary,
    yt.browserLocalStorage
  ]);
function $Ee(e) {
  return KEe.has(e);
}
function Xo(e, t) {
  for (const n of t) {
    const r = Bte(e, n);
    if (r != null) return r;
  }
  return null;
}
function Ck(e, t) {
  if (typeof e != "object" || e === null) return null;
  const n = e;
  for (const r of t) if (n[r] != null) return n[r];
  return null;
}
function Bn(e, t, n) {
  return { kind: e, payload: t, summary: n };
}
const sB = [
  { key: __f351DraftStorageKey, label: "Rhythm Working Drafts" },
  { key: __f350RhythmStorageKey, label: "Last Drum/Bass Setup" },
  { key: "xensonar:donor-workbench:presets:v1", label: "Donor Workshop recipes" },
  { key: "xensonar:forge:hybrid-session:v2", label: "Forge Hybrid Session" },
  { key: "xensonar:forge:combination-rack:v1", label: "Forge Kombination" },
  { key: "xensonar:forge:active-library-donor:v1", label: "Selected donor" },
  { key: dF, label: "Custom Grid Presets" },
  { key: mF, label: "Custom Grid Rack" },
  { key: MT, label: "Bass Patterns / Bass Lines" },
  { key: HS, label: "Root-Follow Bank" },
  { key: tR, label: "Root-Follow UI State" },
  { key: "xensonar-drum-pattern-playlist-v1", label: "Drum Pattern Playlist" },
  { key: EL, label: "Particle Sample Profiles" },
  { key: PT, label: "Room III Resident Constellations" },
  { key: "xensonar.entrophonUnifiedSoundConfig.v116", label: "Entrophon Klangkonfiguration" },
  { key: "xensonar.rootFollow.granular.customSlot.v1", label: "Root-Follow Granular Custom Slot" },
  {
    key: "xensonar:grid-tuning-library:derived-v1",
    since: 2,
    label: "Derived / Linked Bass Grids"
  },
  { key: "xensonar:refucktor-drone-workbench.v1", since: 2, label: "Drone Workbench" },
  { key: "xensonar:refucktor-drone-volume.v1", since: 2, label: "Drone Volume" },
  { key: "xensonar.mix-pan.v1", since: 2, label: "Mixer Panning" },
  { key: "xensonar.source-octaves.v1", since: 2, label: "Source Octaves" },
  { key: "xensonar.quick-menu.v1", since: 2, label: "Quick Access" },
  { key: "xensonar.meta-sessions.v1", since: 2, label: "Meta-Menu Sessions and Working Draft" },
  { key: "xensonar.song-projects.v1", since: 2, label: "Song Projects and Working Drafts" },
  { key: "xensonar.melodic.custom-instruments.v1", since: 2, label: "Custom Melodic Instruments" },
  { key: "xensonar.nodal.instruments.v1", since: 2, label: "Nodal Instruments" },
  { key: "xensonar.entrophon.instruments.v1", since: 2, label: "Entrophon Instruments" },
  { key: "xensonar.fractalia.f4", since: 2, label: "Active Fractalia Instrument" },
  { key: "xensonar.fractalia.instruments.v4", since: 2, label: "Fractalia Instruments" },
  { key: "xensonar.fractalia.compare.f433", since: 2, label: "Fractalia A/B Variants" },
  { key: "xensonar.forge.emilia-hx-reciprocal.v4", since: 2, label: "Active Emilia Instrument" }
];
function q7() {
  if (typeof window > "u") return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}
function Q7() {
  const e = q7(),
    t = [];
  if (!e) return { schemaVersion: 2, entries: t };
  for (const n of sB)
    try {
      const r = e.getItem(n.key);
      r != null && t.push({ key: n.key, value: r, label: n.label });
    } catch {}
  return { schemaVersion: 2, entries: t };
}
function U7(e) {
  return vt(e)
    ? {
        schemaVersion: e.schemaVersion === 2 ? 2 : 1,
        entries: Array.isArray(e.entries)
          ? e.entries
              .filter(vt)
              .map((n) => {
                const r = typeof n.key == "string" ? n.key : "",
                  a = typeof n.value == "string" ? n.value : "",
                  o = typeof n.label == "string" ? n.label : r;
                return r && sB.some((i) => i.key === r) ? { key: r, value: a, label: o } : null;
              })
              .filter((n) => n !== null)
          : []
      }
    : null;
}
function XEe(e) {
  const t = q7(),
    n = U7(e.payload),
    r = { present: !!n, importedCount: 0, skippedCount: 0, replacedCount: 0 };
  if (!t || !n) return r;
  const a = new Set(sB.map((o) => o.key));
  if (e.mode === "replace")
    for (const o of a)
      try {
        if (n.schemaVersion >= (sB.find((entry) => entry.key === o)?.since ?? 1)) t.removeItem(o);
      } catch {}
  for (const o of n.entries)
    if (a.has(o.key))
      try {
        const i = t.getItem(o.key) != null;
        if (e.mode === "merge" && i) {
          r.skippedCount += 1;
          continue;
        }
        (t.setItem(o.key, o.value), i && (r.replacedCount += 1), (r.importedCount += 1));
      } catch {}
  return r;
}
function YEe(e) {
  return __XenPackageExportStreamP315.hash({
    name: e.name,
    role: e.role,
    mimeType: e.mimeType,
    dataBase64: e.dataBase64,
    sizeBytes: e.sizeBytes,
    durationSec: e.durationSec,
    bpm: e.bpm,
    bars: e.bars,
    guideSegments: e.guideSegments,
    guideMarkers: e.guideMarkers,
    loopStartSec: e.loopStartSec,
    loopEndSec: e.loopEndSec,
    rootHz: e.rootHz,
    sourceVersion: e.sourceVersion,
    renderMode: e.renderMode,
    intendedLoopDurationSec: e.intendedLoopDurationSec ?? null,
    rootFollowPreferred: e.rootFollowPreferred ?? !1,
    rootFollowGranularProfile: e.rootFollowGranularProfile ?? null,
    spectralGranularBridge: e.spectralGranularBridge ?? null,
    audioPaintImportDetailJson: e.audioPaintImportDetailJson ?? null,
    audioIdentityKey: e.audioIdentityKey ?? null,
    audioIdentitySource: e.audioIdentitySource ?? null
  });
}
async function JEe(e) {
  const entries = [];
  for (const n of e) {
    // P3.16: one audio read/encoding at a time, never Promise.all over large Blobs.
    if (typeof __XenPackageExportTraceP315 !== "undefined")
      __XenPackageExportTraceP315.step("material-blob-read-start", { bytes: n.blob.size });
    const r = Sw(await n.blob.arrayBuffer()),
      a = YEe({
        name: n.name,
        role: n.role,
        mimeType: n.blob.type || "audio/wav",
        dataBase64: r,
        sizeBytes: n.blob.size,
        durationSec: n.durationSec,
        bpm: n.bpm,
        bars: n.bars,
        guideSegments: n.guideSegments,
        guideMarkers: n.guideMarkers,
        loopStartSec: n.loopStartSec,
        loopEndSec: n.loopEndSec,
        rootHz: n.rootHz,
        sourceVersion: n.sourceVersion,
        renderMode: n.renderMode,
        intendedLoopDurationSec: n.intendedLoopDurationSec,
        rootFollowPreferred: n.rootFollowPreferred ?? !1,
        rootFollowGranularProfile: n.rootFollowGranularProfile,
        spectralGranularBridge: n.spectralGranularBridge,
        audioPaintImportDetailJson: n.audioPaintImportDetailJson,
        audioIdentityKey: n.audioIdentityKey,
        audioIdentitySource: n.audioIdentitySource
      });
    entries.push({
      archivedId: n.id,
      name: n.name,
      role: n.role,
      mimeType: n.blob.type || "audio/wav",
      dataBase64: r,
      createdAt: n.createdAt,
      sizeBytes: n.blob.size,
      durationSec: n.durationSec,
      bpm: n.bpm,
      bars: n.bars,
      guideSegments: n.guideSegments,
      guideMarkers: n.guideMarkers.slice(),
      loopStartSec: n.loopStartSec,
      loopEndSec: n.loopEndSec,
      rootHz: n.rootHz,
      sourceVersion: n.sourceVersion,
      renderMode: n.renderMode,
      intendedLoopDurationSec: n.intendedLoopDurationSec,
      preferredMyzelGroup: n.preferredMyzelGroup,
      workspaceOrigin: n.workspaceOrigin,
      transitionGuard: n.transitionGuard,
      balanceCarrier: n.balanceCarrier,
      routeSummary: n.routeSummary,
      stabilizeBy: n.stabilizeBy,
      rootFollowPreferred: n.rootFollowPreferred ?? !1,
      rootFollowGranularProfile: n.rootFollowGranularProfile,
      spectralGranularBridge: n.spectralGranularBridge,
      audioPaintImportDetailJson: n.audioPaintImportDetailJson,
      audioIdentityKey: n.audioIdentityKey,
      audioIdentitySource: n.audioIdentitySource,
      contentHash: a
    });
    if (typeof __XenPackageExportTraceP315 !== "undefined")
      __XenPackageExportTraceP315.step("material-blob-encoded", { bytes: n.blob.size });
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { entries };
}
function ZEe(e) {
  return vt(e)
    ? {
        entries: (Array.isArray(e.entries) ? e.entries : [])
          .filter(vt)
          .map((n) => ({
            archivedId:
              typeof n.archivedId == "string"
                ? n.archivedId
                : `material-${Math.random().toString(36).slice(2, 8)}`,
            name: typeof n.name == "string" ? n.name : "Imported material",
            role:
              n.role === "loop" ||
              n.role === "waveMaterial" ||
              n.role === "particleExciter" ||
              n.role === "droneTexture"
                ? n.role
                : "loop",
            mimeType: typeof n.mimeType == "string" ? n.mimeType : "audio/wav",
            dataBase64: typeof n.dataBase64 == "string" ? n.dataBase64 : "",
            createdAt: typeof n.createdAt == "number" ? n.createdAt : Date.now(),
            sizeBytes:
              typeof n.sizeBytes == "number"
                ? n.sizeBytes
                : typeof n.dataBase64 == "string"
                  ? Math.max(0, Math.floor(n.dataBase64.length * 0.75))
                  : 0,
            durationSec: typeof n.durationSec == "number" ? n.durationSec : 0,
            bpm: typeof n.bpm == "number" ? n.bpm : 108,
            bars: typeof n.bars == "number" ? n.bars : 1,
            guideSegments: typeof n.guideSegments == "number" ? n.guideSegments : 1,
            guideMarkers: Array.isArray(n.guideMarkers)
              ? n.guideMarkers.filter((r) => typeof r == "number" && Number.isFinite(r))
              : [],
            loopStartSec: typeof n.loopStartSec == "number" ? n.loopStartSec : 0,
            loopEndSec: typeof n.loopEndSec == "number" ? n.loopEndSec : 0,
            rootHz: typeof n.rootHz == "number" ? n.rootHz : null,
            sourceVersion: typeof n.sourceVersion == "string" ? n.sourceVersion : "unknown",
            renderMode: typeof n.renderMode == "string" ? n.renderMode : "unknown",
            intendedLoopDurationSec:
              typeof n.intendedLoopDurationSec == "number" ? n.intendedLoopDurationSec : void 0,
            preferredMyzelGroup:
              typeof n.preferredMyzelGroup == "string" ? n.preferredMyzelGroup : void 0,
            workspaceOrigin: typeof n.workspaceOrigin == "string" ? n.workspaceOrigin : void 0,
            transitionGuard: typeof n.transitionGuard == "string" ? n.transitionGuard : void 0,
            balanceCarrier: typeof n.balanceCarrier == "string" ? n.balanceCarrier : void 0,
            routeSummary: typeof n.routeSummary == "string" ? n.routeSummary : void 0,
            stabilizeBy: typeof n.stabilizeBy == "string" ? n.stabilizeBy : void 0,
            rootFollowPreferred:
              typeof n.rootFollowPreferred == "boolean" ? n.rootFollowPreferred : !1,
            rootFollowGranularProfile:
              typeof n.rootFollowGranularProfile == "string" ? n.rootFollowGranularProfile : void 0,
            spectralGranularBridge:
              typeof n.spectralGranularBridge == "string" ? n.spectralGranularBridge : void 0,
            audioPaintImportDetailJson:
              typeof n.audioPaintImportDetailJson == "string"
                ? n.audioPaintImportDetailJson
                : void 0,
            audioIdentityKey: typeof n.audioIdentityKey == "string" ? n.audioIdentityKey : void 0,
            audioIdentitySource:
              typeof n.audioIdentitySource == "string" ? n.audioIdentitySource : void 0,
            contentHash: typeof n.contentHash == "string" ? n.contentHash : al(JSON.stringify(n))
          }))
      }
    : null;
}
function eFe() {
  return Yp();
}
function tFe(e) {
  return vt(e) ? Gp(e) : null;
}
function nFe(e) {
  return sge({ bank: e.payload, idMap: e.idMap, validIds: e.validIds });
}
function fO(e) {
  const t = Gp(e.current),
    n = Gp(e.imported);
  if (e.mode === "replace") return n;
  const r = [...t.memberIds];
  for (const s of n.memberIds) r.includes(s) || r.push(s);
  const a = [...t.orderedIds.filter((s) => r.includes(s))];
  for (const s of n.orderedIds) r.includes(s) && !a.includes(s) && a.push(s);
  const o = { ...t.aliases },
    i = { ...t.entryConfigs };
  for (const s of n.memberIds)
    ((e.mode === "differential" || !(s in o)) &&
      typeof n.aliases[s] == "string" &&
      (o[s] = n.aliases[s]),
      (e.mode === "differential" || !(s in i)) && (i[s] = tg(n.entryConfigs[s])));
  return Gp({ memberIds: r, orderedIds: a, aliases: o, entryConfigs: i });
}
function rFe(e) {
  return (e ?? "").trim().toLocaleLowerCase();
}
function aFe(e) {
  return `bass-clip-import-${Date.now().toString(36)}-${e}-${Math.random().toString(36).slice(2, 7)}`;
}
function b0(e) {
  const t = vt(e) ? e : {},
    r = (Array.isArray(t.clips) ? t.clips : [])
      .filter((s) => vt(s) && typeof s.id == "string")
      .map((s) => Pr(s)),
    a = new Set(r.map((s) => s.id)),
    o = Array.isArray(t.order) ? t.order : [],
    i = [
      ...o.filter((s) => typeof s == "string" && a.has(s)),
      ...r.map((s) => s.id).filter((s) => !o.includes(s))
    ];
  return { clips: r, order: i };
}
function W1(e) {
  const t = Pr(e),
    n = {
      name: t.name,
      stepCount: t.stepCount,
      bars: t.bars,
      stepsPerBar: t.stepsPerBar,
      segmentCount: t.segmentCount,
      segmentMarkers: t.segmentMarkers.map(({ step: r, kind: a, locked: o }) => ({
        step: Number(r.toFixed(4)),
        kind: a,
        locked: o === !0
      })),
      pitchSnapMode: t.pitchSnapMode ?? null,
      pitchGuideKind: t.pitchGuideKind ?? null,
      generatorMeta: t.generatorMeta,
      timbre: t.timbre ? __xenBassTimbreClean(t.timbre) : null,
      tuning: __xenBassTuningClean(t.tuning),
      events: t.events.map((r) => ({
        startStep: Number(r.startStep.toFixed(4)),
        durationSteps: Number(r.durationSteps.toFixed(4)),
        ratioFromRoot: Number(r.ratioFromRoot.toFixed(8)),
        centsFromRoot: r.centsFromRoot == null ? null : Number(r.centsFromRoot.toFixed(4)),
        octave: r.octave,
        velocity: Number(r.velocity.toFixed(4)),
        accent: Number(r.accent.toFixed(4)),
        ghost: r.ghost === !0,
        tie: r.tie === !0,
        glide: r.glide ?? null,
        source: r.source ?? null
      }))
    };
  return al(JSON.stringify(n));
}
function q1(e) {
  const t = Pr(e),
    n = t.generatorMeta;
  return [
    rFe(t.name),
    n.kind,
    n.presetId ?? "",
    n.style ?? "",
    n.flavor ?? "",
    n.rootBinding ?? "",
    n.timingKind ?? "",
    String(t.bars),
    String(t.stepsPerBar),
    String(t.segmentCount),
    t.pitchSnapMode ?? "",
    t.pitchGuideKind ?? "",
    JSON.stringify(t.timbre ? __xenBassTimbreClean(t.timbre) : null),
    JSON.stringify(__xenBassTuningClean(t.tuning))
  ].join("|");
}
function gO(e, t) {
  return Pr({ ...e, id: t });
}
function K7() {
  const e = b0(sc());
  return { schemaVersion: 1, clips: e.clips, order: e.order };
}
function oFe(e) {
  if (!vt(e)) return null;
  const t = b0(e);
  return { schemaVersion: 1, clips: t.clips, order: t.order };
}
function iFe(e) {
  const t = b0(e.current),
    n = b0(e.imported);
  if (e.mode === "replace") {
    const y = b0(n);
    return {
      state: y,
      importedCount: y.clips.length,
      skippedCount: 0,
      replacedCount: t.clips.length ? y.clips.length : 0,
      dedupedCount: 0
    };
  }
  const r = [...t.clips],
    a = [...t.order.filter((y) => r.some((x) => x.id === y))],
    o = new Map(r.map((y) => [y.id, y])),
    i = new Map(r.map((y) => [W1(y), y])),
    s = new Map(r.map((y) => [q1(y), y]));
  let l = 0,
    c = 0,
    d = 0,
    p = 0;
  for (const y of n.order) {
    const x = n.clips.find((E) => E.id === y);
    if (!x) continue;
    const A = Pr(x),
      M = W1(A),
      v = i.get(M) ?? null;
    if (v) {
      (a.includes(v.id) || a.push(v.id), (c += 1));
      continue;
    }
    const w = q1(A),
      R = e.mode === "differential" ? (s.get(w) ?? null) : null;
    if (R) {
      const E = r.findIndex((L) => L.id === R.id),
        F = gO(A, R.id);
      (E >= 0 && (r[E] = F),
        o.set(F.id, F),
        i.set(W1(F), F),
        s.set(q1(F), F),
        a.includes(F.id) || a.push(F.id),
        (d += 1),
        (l += 1));
      continue;
    }
    let k = A.id;
    (!k || o.has(k)) && (k = aFe(l.toString(36)));
    const I = gO(A, k);
    (r.push(I), o.set(I.id, I), i.set(W1(I), I), s.set(q1(I), I), a.push(I.id), (l += 1));
  }
  const f = new Set(),
    b = a.filter((y) =>
      r.some((x) => x.id === y) ? (f.has(y) ? ((p += 1), !1) : (f.add(y), !0)) : !1
    );
  return {
    state: b0({ clips: r, order: b }),
    importedCount: l,
    skippedCount: c,
    replacedCount: d,
    dedupedCount: p
  };
}
function sFe(e) {
  const t = iFe({ current: sc(), imported: e.payload, mode: e.mode });
  return (gg(t.state), t);
}
const lFe = "xensonar-spectral-forge-projects",
  cFe = "forgeProjects",
  pR = 64,
  mh = { dbName: lFe, storeName: cFe, openErrorMessage: "Failed to open forge project DB" };
let oS = { entries: [] };
const mE = new Set();
let bO = !1;
function uFe() {
  mE.forEach((e) => e());
}
function $S(e) {
  const t = e.carrierIntegralSelection;
  return !t?.machineId || !t?.bodySourceMode
    ? null
    : {
        machineId: t.machineId,
        bodySourceMode: t.bodySourceMode,
        presetId: t.presetId ?? null,
        updatedAt: typeof t.updatedAt == "number" ? t.updatedAt : null
      };
}
function lB(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    bpm: e.bpm,
    bars: e.bars,
    activeTool: e.activeTool,
    carrierIntegral: e.carrierIntegral ?? $S(e.snapshot)
  };
}
function hR(e) {
  ((oS = { entries: e }), uFe());
}
async function dFe() {
  if (typeof indexedDB > "u") return;
  const t = (await em(mh, "Failed to read forge projects"))
    .map(lB)
    .sort((n, r) => r.updatedAt - n.updatedAt)
    .slice(0, pR);
  hR(t);
}
function $7() {
  bO ||
    ((bO = !0),
    dFe().catch((e) => {
      console.warn("[xensonar][forge-project-library][hydrate]", e);
    }));
}
function mFe(e) {
  return ($7(), mE.add(e), () => mE.delete(e));
}
function cB(e) {
  $7();
  const t = e ?? ((n) => n);
  return P.useSyncExternalStore(
    mFe,
    () => t(oS),
    () => t(oS)
  );
}
async function X7(e) {
  const t = Date.now(),
    n = e.id ? await Y7(e.id).catch(() => null) : null,
    r = {
      id: e.id ?? crypto.randomUUID(),
      name: e.name.trim() || "spectral-forge-project",
      createdAt: n?.createdAt ?? t,
      updatedAt: t,
      bpm: e.snapshot.materialExport.bpm,
      bars: e.snapshot.materialExport.bars,
      activeTool: e.snapshot.activeTool,
      carrierIntegral: $S(e.snapshot),
      snapshot: e.snapshot
    };
  await bg(mh, r, "Failed to save forge project");
  const a = [lB(r), ...oS.entries.filter((o) => o.id !== r.id)]
    .sort((o, i) => i.updatedAt - o.updatedAt)
    .slice(0, pR);
  return (hR(a), a[0]);
}
async function Y7(e) {
  const t = await Uhe(mh, e, "Failed to load forge project");
  if (!t) throw new Error("Project not found");
  return t;
}
async function jd(e) {
  return (await Y7(e)).snapshot;
}
async function pFe(e) {
  (await OS(mh, e, "Failed to delete forge project"), hR(oS.entries.filter((t) => t.id !== e)));
}
function hFe() {
  return typeof crypto < "u" && typeof crypto.randomUUID == "function"
    ? crypto.randomUUID()
    : `forge-project-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
async function pE() {
  return typeof indexedDB > "u" ? [] : em(mh, "Failed to read forge projects");
}
function fFe(e) {
  return bg(mh, e, "Failed to write forge project");
}
function gFe() {
  return Khe(mh, "Failed to clear forge projects");
}
function bFe(e) {
  const t = e,
    {
      spectralSnapshot: n,
      spectralSnapshotFormat: r,
      spectralSnapshotBase64: a,
      spectralSnapshotBase64Parts: o,
      spectralSnapshotLength: i,
      spectralSnapshotByteLength: s,
      ...l
    } = t,
    c = n instanceof Float32Array ? n : new Float32Array(n ?? []),
    d = new Uint8Array(c.buffer, c.byteOffset, c.byteLength).slice();
  return {
    ...l,
    materialExport: { ...e.materialExport, guideMarkers: [...e.materialExport.guideMarkers] },
    viewPort: { ...e.viewPort },
    waveformMix: { ...e.waveformMix },
    stampTransform: { ...e.stampTransform },
    sourceMeta: e.sourceMeta ? { ...e.sourceMeta } : null,
    carrierIntegralSelection: e.carrierIntegralSelection
      ? {
          ...e.carrierIntegralSelection,
          paramsPatch: { ...e.carrierIntegralSelection.paramsPatch }
        }
      : null,
    carrierIntegralSynthLab: e.carrierIntegralSynthLab
      ? { ...e.carrierIntegralSynthLab, paramsPatch: { ...e.carrierIntegralSynthLab.paramsPatch } }
      : null,
    carrierIntegralHarmonicXplore: e.carrierIntegralHarmonicXplore
      ? { ...e.carrierIntegralHarmonicXplore }
      : null,
    spectralSnapshotFormat: "float32-base64-chunks",
    spectralSnapshotBase64Parts: OF(d.buffer),
    spectralSnapshotLength: c.length,
    spectralSnapshotByteLength: d.byteLength
  };
}
function yFe(e, t) {
  const n = [];
  let r = 0;
  for (const l of e) {
    if (typeof l != "string" || !l) continue;
    const c = window.atob(l),
      d = new Uint8Array(c.length);
    for (let p = 0; p < c.length; p += 1) d[p] = c.charCodeAt(p);
    (n.push(d), (r += d.byteLength));
  }
  const a = new Uint8Array(r);
  let o = 0;
  for (const l of n) (a.set(l, o), (o += l.byteLength));
  const i = a.byteLength - (a.byteLength % 4),
    s = new Float32Array(a.buffer.slice(0, i));
  return typeof t == "number" && t >= 0 && t < s.length ? s.slice(0, t) : s;
}
function SFe(e, t) {
  const n = window.atob(e),
    r = new Uint8Array(n.length);
  for (let o = 0; o < n.length; o += 1) r[o] = n.charCodeAt(o);
  const a = new Float32Array(r.buffer);
  return typeof t == "number" && t >= 0 && t < a.length ? a.slice(0, t) : a;
}
function vFe(e, t) {
  if (e instanceof Float32Array) return e;
  if (Array.isArray(e))
    return new Float32Array(e.filter((n) => typeof n == "number" && Number.isFinite(n)));
  if (vt(e)) {
    const n = Object.entries(e)
      .map(([r, a]) => [Number(r), a])
      .filter(
        ([r, a]) => Number.isInteger(r) && r >= 0 && typeof a == "number" && Number.isFinite(a)
      )
      .sort((r, a) => r[0] - a[0]);
    if (n.length) return new Float32Array(n.map(([, r]) => r));
  }
  return new Float32Array(Math.max(0, t ?? 0));
}
function J7(e) {
  if (!vt(e)) return null;
  const t = typeof e.spectralSnapshotLength == "number" ? e.spectralSnapshotLength : void 0,
    n =
      e.spectralSnapshotFormat === "float32-base64-chunks" &&
      Array.isArray(e.spectralSnapshotBase64Parts)
        ? yFe(
            e.spectralSnapshotBase64Parts.filter((r) => typeof r == "string"),
            t
          )
        : e.spectralSnapshotFormat === "float32-base64" &&
            typeof e.spectralSnapshotBase64 == "string"
          ? SFe(e.spectralSnapshotBase64, t)
          : vFe(e.spectralSnapshot, t);
  return { ...e, spectralSnapshot: n };
}
function AFe(e) {
  if (!vt(e) || !vt(e.snapshot)) return null;
  const t = J7(e.snapshot);
  if (!t) return null;
  const n = Date.now(),
    r = typeof e.id == "string" && e.id ? e.id : hFe(),
    a = typeof e.name == "string" && e.name.trim() ? e.name.trim() : "spectral-forge-project",
    o = {
      id: r,
      name: a,
      createdAt: typeof e.createdAt == "number" ? e.createdAt : n,
      updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : n,
      bpm: typeof e.bpm == "number" ? e.bpm : t.materialExport.bpm,
      bars: typeof e.bars == "number" ? e.bars : t.materialExport.bars,
      activeTool: typeof e.activeTool == "string" ? e.activeTool : t.activeTool,
      carrierIntegral: vt(e.carrierIntegral) ? e.carrierIntegral : $S(t),
      snapshot: t
    };
  return Z7(o);
}
function Z7(e) {
  const t = bFe(e.snapshot),
    n = al(
      JSON.stringify({
        name: e.name,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        bpm: e.bpm,
        bars: e.bars,
        activeTool: e.activeTool,
        carrierIntegral: e.carrierIntegral ?? null,
        spectralSnapshotFormat: t.spectralSnapshotFormat,
        spectralSnapshotLength: t.spectralSnapshotLength,
        spectralSnapshotByteLength: t.spectralSnapshotByteLength ?? null,
        spectralSnapshotBase64: t.spectralSnapshotBase64 ?? null,
        spectralSnapshotBase64Parts: t.spectralSnapshotBase64Parts
          ? t.spectralSnapshotBase64Parts.map((r) => r.length)
          : null
      })
    );
  return {
    ...e,
    carrierIntegral: e.carrierIntegral ?? $S(e.snapshot),
    snapshot: t,
    contentHash: n
  };
}
function yO(e) {
  const t = J7(e.snapshot);
  return t
    ? {
        id: e.id,
        name: e.name,
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        bpm: e.bpm,
        bars: e.bars,
        activeTool: e.activeTool,
        carrierIntegral: e.carrierIntegral ?? $S(t),
        snapshot: t
      }
    : null;
}
function kk(e) {
  return (e ?? "").trim().toLocaleLowerCase();
}
function eQ(e) {
  return vt(e)
    ? { projects: Array.isArray(e.projects) ? e.projects.map(AFe).filter((n) => n !== null) : [] }
    : null;
}
async function xFe() {
  const e = await pE().catch(
      (n) => (console.warn("[xensonar][forge-project-library][archive-read]", n), [])
    ),
    t = [];
  for (const n of e.sort((r, a) => a.updatedAt - r.updatedAt).slice(0, pR))
    try {
      t.push(Z7(n));
    } catch (r) {
      console.warn(
        "[xensonar][forge-project-library][archive-record-skip]",
        n?.id ?? n?.name ?? "unknown",
        r
      );
    }
  return { projects: t };
} /* P3.8: Forge project package imports commit as one IndexedDB transaction.
 * No project deletion, replacement or cache notification before tx.oncomplete. */
async function MFe(e) {
  const payload = eQ(e.payload);
  if (!payload) return { importedCount: 0, skippedCount: 0, replacedCount: 0, dedupedCount: 0 };
  // Unlike the ordinary UI view, import must not interpret a read failure as empty.
  const existing = await pE();
  const rows = e.mode === "replace" ? [] : existing;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const byName = new Map(rows.map((row) => [kk(row.name), row]));
  const puts = [];
  let imported = 0,
    skipped = 0,
    replaced = 0;
  for (const item of payload.projects) {
    const parsed = yO(item);
    if (!parsed) continue;
    const same = byId.get(parsed.id) ?? null;
    if (e.mode === "merge" && same) {
      skipped++;
      continue;
    }
    const previous =
      e.mode === "differential" ? (same ?? byName.get(kk(parsed.name)) ?? null) : null;
    const row = {
      ...parsed,
      id: previous?.id ?? parsed.id,
      createdAt: previous?.createdAt ?? parsed.createdAt,
      updatedAt: Date.now()
    };
    if (previous) replaced++;
    puts.push(row);
    byId.set(row.id, row);
    byName.set(kk(row.name), row);
    imported++;
  }
  if (e.mode === "replace" || puts.length) {
    await __xenIDBTransaction(
      mh,
      "readwrite",
      (store) => {
        if (e.mode === "replace") store.clear();
        for (const row of puts) store.put(row);
      },
      "Failed to atomically import Forge project library"
    );
    hR(
      [...byId.values()]
        .map(lB)
        .sort((left, right) => right.updatedAt - left.updatedAt)
        .slice(0, pR)
    );
  }
  return {
    importedCount: imported,
    skippedCount: skipped,
    replacedCount: replaced,
    dedupedCount: 0
  };
}
const wFe = "xensonar-spectral-forge-custom-stamps",
  RFe = "customStamps",
  tQ = 96,
  uB = { dbName: wFe, storeName: RFe, openErrorMessage: "Failed to open custom stamp DB" };
let nh = { entries: [] };
const hE = new Set();
let SO = !1;
function CFe() {
  hE.forEach((e) => e());
}
function PM(e) {
  return { width: e.width, height: e.height, data: e.data.slice(), grainData: e.grainData.slice() };
}
function nQ(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    width: e.width,
    height: e.height,
    stamp: {
      width: e.width,
      height: e.height,
      data: e.data.slice(),
      grainData: e.grainData.slice()
    }
  };
}
function kFe(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    width: e.width,
    height: e.height,
    data: e.stamp.data.slice(),
    grainData: e.stamp.grainData.slice()
  };
}
function fR(e) {
  ((nh = { entries: [...e].sort((t, n) => n.updatedAt - t.updatedAt).slice(0, tQ) }), CFe());
}
async function PFe(e) {
  await bg(uB, kFe(e), "Failed to persist custom stamp");
}
async function IFe(e) {
  await OS(uB, e, "Failed to delete custom stamp");
}
async function rQ() {
  return typeof indexedDB > "u" ? [] : em(uB, "Failed to read custom stamps");
}
async function EFe() {
  const e = await rQ();
  fR(e.map(nQ));
}
function XS() {
  SO ||
    ((SO = !0),
    EFe().catch((e) => {
      console.warn("[xensonar][forge-custom-stamp-library][hydrate]", e);
    }));
}
function FFe(e) {
  return (XS(), hE.add(e), () => hE.delete(e));
}
function dB(e) {
  XS();
  const t = e ?? ((n) => n);
  return P.useSyncExternalStore(
    FFe,
    () => t(nh),
    () => t(nh)
  );
}
async function fE(e) {
  XS();
  const t = Date.now(),
    n = e.id ? (nh.entries.find((a) => a.id === e.id) ?? null) : null,
    r = {
      id: n?.id ?? e.id ?? crypto.randomUUID(),
      name: e.name.trim() || "custom-stamp",
      createdAt: n?.createdAt ?? t,
      updatedAt: t,
      width: e.stamp.width,
      height: e.stamp.height,
      stamp: PM(e.stamp)
    };
  return (fR([r, ...nh.entries.filter((a) => a.id !== r.id)]), await PFe(r), r);
}
async function aQ(e) {
  (XS(), fR(nh.entries.filter((t) => t.id !== e)), await IFe(e));
}
function vO(e) {
  const t = new Uint8Array(e.buffer, e.byteOffset, e.byteLength).slice();
  return {
    format: "float32-base64-chunks",
    length: e.length,
    byteLength: t.byteLength,
    base64Parts: OF(t.buffer)
  };
}
function TFe(e, t) {
  const n = [];
  let r = 0;
  for (const l of e) {
    if (!l) continue;
    const c = window.atob(l),
      d = new Uint8Array(c.length);
    for (let p = 0; p < c.length; p += 1) d[p] = c.charCodeAt(p);
    (n.push(d), (r += d.byteLength));
  }
  const a = new Uint8Array(r);
  let o = 0;
  for (const l of n) (a.set(l, o), (o += l.byteLength));
  const i = a.byteLength - (a.byteLength % 4),
    s = new Float32Array(a.buffer.slice(0, i));
  return typeof t == "number" && t >= 0 && t < s.length ? s.slice(0, t) : s;
}
function IM(e, t) {
  return vt(e)
    ? e.format === "float32-base64-chunks" && Array.isArray(e.base64Parts)
      ? TFe(
          e.base64Parts.filter((n) => typeof n == "string"),
          typeof e.length == "number" ? e.length : t
        )
      : new Float32Array(Math.max(0, t))
    : new Float32Array(Math.max(0, t));
}
function Pk(e) {
  return (e ?? "").trim().toLocaleLowerCase();
}
function oQ(e) {
  const t = PM(e.stamp),
    n = vO(t.data),
    r = vO(t.grainData),
    a = al(
      JSON.stringify({
        name: e.name,
        width: e.width,
        height: e.height,
        dataLength: n.length,
        dataByteLength: n.byteLength,
        grainLength: r.length,
        grainByteLength: r.byteLength,
        dataParts: n.base64Parts.map((o) => o.length),
        grainParts: r.base64Parts.map((o) => o.length)
      })
    );
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    width: e.width,
    height: e.height,
    stamp: { width: t.width, height: t.height, data: n, grainData: r },
    contentHash: a
  };
}
function iQ(e) {
  if (!vt(e) || !vt(e.stamp)) return null;
  const t =
      typeof e.width == "number" ? e.width : typeof e.stamp.width == "number" ? e.stamp.width : 0,
    n =
      typeof e.height == "number"
        ? e.height
        : typeof e.stamp.height == "number"
          ? e.stamp.height
          : 0,
    r = Math.max(0, Math.round(t * n)),
    a = IM(e.stamp.data, r),
    o = IM(e.stamp.grainData, r),
    i = {
      id: typeof e.id == "string" && e.id ? e.id : crypto.randomUUID(),
      name: typeof e.name == "string" && e.name.trim() ? e.name.trim() : "custom-stamp",
      createdAt: typeof e.createdAt == "number" ? e.createdAt : Date.now(),
      updatedAt: typeof e.updatedAt == "number" ? e.updatedAt : Date.now(),
      width: t,
      height: n,
      stamp: { width: t, height: n, data: a, grainData: o }
    };
  return oQ(i);
}
function sQ(e) {
  return vt(e)
    ? { stamps: Array.isArray(e.stamps) ? e.stamps.map(iQ).filter((n) => n !== null) : [] }
    : null;
}
async function lQ() {
  XS();
  const e = new Map();
  try {
    for (const n of await rQ()) e.set(n.id, nQ(n));
  } catch (n) {
    console.warn("[xensonar][forge-custom-stamp-library][archive-read]", n);
  }
  for (const n of nh.entries) e.set(n.id, { ...n, stamp: PM(n.stamp) });
  const t = [...e.values()].sort((n, r) => r.updatedAt - n.updatedAt).slice(0, tQ);
  return (fR(t), t.map((n) => ({ ...n, stamp: PM(n.stamp) })));
}
async function LFe() {
  const e = [];
  for (const t of await lQ())
    try {
      e.push(oQ(t));
    } catch (n) {
      console.warn("[xensonar][forge-custom-stamp-library][archive-record-skip]", t.id, n);
    }
  return { stamps: e };
}
function BFe(e) {
  const t = iQ(e);
  return t
    ? {
        id: t.id,
        name: t.name,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        width: t.width,
        height: t.height,
        stamp: {
          width: t.stamp.width,
          height: t.stamp.height,
          data: IM(t.stamp.data, t.width * t.height),
          grainData: IM(t.stamp.grainData, t.width * t.height)
        }
      }
    : null;
} /* P3.8: Stamps persist in ONE store transaction before publishing UI state. */
async function DFe(e) {
  const payload = sQ(e.payload);
  if (!payload) return { importedCount: 0, skippedCount: 0, replacedCount: 0, dedupedCount: 0 };
  // Read persisted records rather than the optional, limited UI cache.
  const existing = (await rQ()).map(nQ);
  const rows = e.mode === "replace" ? [] : existing;
  const byId = new Map(rows.map((row) => [row.id, row]));
  const byName = new Map(rows.map((row) => [Pk(row.name), row]));
  const puts = [];
  let imported = 0,
    skipped = 0,
    replaced = 0;
  for (const item of payload.stamps) {
    const parsed = BFe(item);
    if (!parsed) continue;
    const same = byId.get(parsed.id) ?? null;
    if (e.mode === "merge" && same) {
      skipped++;
      continue;
    }
    const previous =
      e.mode === "differential" ? (same ?? byName.get(Pk(parsed.name)) ?? null) : null;
    const id = previous?.id ?? parsed.id;
    const now = Date.now();
    const row = {
      ...parsed,
      id,
      name: parsed.name.trim() || "custom-stamp",
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
      stamp: PM(parsed.stamp)
    };
    if (previous) replaced++;
    puts.push(row);
    byId.set(id, row);
    byName.set(Pk(row.name), row);
    imported++;
  }
  if (e.mode === "replace" || puts.length) {
    await __xenIDBTransaction(
      uB,
      "readwrite",
      (store) => {
        if (e.mode === "replace") store.clear();
        for (const row of puts) store.put(kFe(row));
      },
      "Failed to atomically import Forge stamps"
    );
    fR([...byId.values()]);
  }
  return {
    importedCount: imported,
    skippedCount: skipped,
    replacedCount: replaced,
    dedupedCount: 0
  };
}
class ph {
  width;
  height;
  data;
  grainData;
  constructor(t, n) {
    ((this.width = t),
      (this.height = n),
      (this.data = new Float32Array(t * n)),
      (this.grainData = new Float32Array(t * n)),
      this.grainData.fill(0.5));
  }
  sampleBilinear(t, n, r, a, o, i = 0) {
    if (a < 0 || a >= n || o < 0 || o >= r) return i;
    const s = Math.floor(a),
      l = Math.floor(o),
      c = Math.min(s + 1, n - 1),
      d = Math.min(l + 1, r - 1),
      p = a - s,
      f = o - l,
      b = t[l * n + s] ?? i,
      g = t[l * n + c] ?? i,
      y = t[d * n + s] ?? i,
      x = t[d * n + c] ?? i;
    return b * (1 - p) * (1 - f) + g * p * (1 - f) + y * (1 - p) * f + x * p * f;
  }
  get(t, n) {
    return t < 0 || t >= this.width || n < 0 || n >= this.height
      ? 0
      : this.data[n * this.width + t];
  }
  set(t, n, r) {
    t < 0 ||
      t >= this.width ||
      n < 0 ||
      n >= this.height ||
      (this.data[n * this.width + t] = Math.max(0, Math.min(1, r)));
  }
  getGrain(t, n) {
    return t < 0 || t >= this.width || n < 0 || n >= this.height
      ? 0.5
      : this.grainData[n * this.width + t];
  }
  setGrain(t, n, r) {
    t < 0 ||
      t >= this.width ||
      n < 0 ||
      n >= this.height ||
      (this.grainData[n * this.width + t] = Math.max(0, Math.min(1, r)));
  }
  add(t, n, r) {
    if (t < 0 || t >= this.width || n < 0 || n >= this.height) return;
    const a = n * this.width + t;
    this.data[a] = Math.max(0, Math.min(1, this.data[a] + r));
  }
  subtract(t, n, r) {
    if (t < 0 || t >= this.width || n < 0 || n >= this.height) return;
    const a = n * this.width + t;
    this.data[a] = Math.max(0, this.data[a] - r);
  }
  apply(t, n, r, a, o) {
    if (a) this.subtract(t, n, r);
    else {
      if (o !== void 0 && r > 0.001) {
        const i = n * this.width + t;
        if (t >= 0 && t < this.width && n >= 0 && n < this.height) {
          const s = this.data[i],
            l = this.grainData[i],
            c = s + r;
          c > 0.001 && (this.grainData[i] = (l * s + o * r) / c);
        }
      }
      this.add(t, n, r);
    }
  }
  getColumn(t, n = new Float32Array(this.height)) {
    if (t < 0 || t >= this.width) return n.fill(0);
    for (let r = 0; r < this.height; r++) n[r] = this.data[r * this.width + t];
    return n;
  }
  clear() {
    (this.data.fill(0), this.grainData.fill(0.5));
  }
  cloneData() {
    const t = new Float32Array(this.data.length * 2);
    return (t.set(this.data, 0), t.set(this.grainData, this.data.length), t);
  }
  restoreData(t) {
    t.length === this.data.length * 2
      ? (this.data.set(t.subarray(0, this.data.length)),
        this.grainData.set(t.subarray(this.data.length)))
      : (this.data.set(t), this.grainData.fill(0.5));
  }
  applyBrush(t, n, r, a, o = 0.5, i = !1, s = 0.5) {
    const l = Math.ceil(r);
    for (let c = -l; c <= l; c++)
      for (let d = -l; d <= l; d++) {
        const p = Math.sqrt(d * d + c * c);
        if (p > r) continue;
        const f = p / r,
          b = o >= 1 ? 1 : Math.exp(-((f * f) / (2 * (1 - o * 0.9) * 0.15))),
          g = a * b;
        this.apply(t + d, n + c, g, i, s);
      }
  }
  applySpray(t, n, r, a, o = 0.3, i = !1, s = 0.5) {
    const l = Math.ceil(r * r * o);
    for (let c = 0; c < l; c++) {
      const d = Math.random() * Math.PI * 2,
        p = Math.random() * r,
        f = Math.round(Math.cos(d) * p),
        b = Math.round(Math.sin(d) * p);
      this.apply(t + f, n + b, a * (0.5 + Math.random() * 0.5), i, s);
    }
  }
  drawLine(t, n, r, a, o, i, s, l = "brush", c = !1, d = 0.3, p = 0.5) {
    const f = Math.abs(r - t),
      b = Math.abs(a - n),
      g = t < r ? 1 : -1,
      y = n < a ? 1 : -1;
    let x = f - b,
      A = t,
      M = n;
    const v = Math.max(f, b, 1),
      w = Math.max(1, Math.floor(o * 0.3));
    let R = 0;
    for (
      ;
      R % w === 0 &&
        (l === "spray"
          ? this.applySpray(A, M, o, i, d, c, p)
          : this.applyBrush(A, M, o, i, s, c, p)),
        R++,
        !(A === r && M === a);
    ) {
      const k = 2 * x;
      if ((k > -b && ((x -= b), (A += g)), k < f && ((x += f), (M += y)), R > v + 1)) break;
    }
  }
  applyHarmonicBrush(t, n, r, a, o, i, s, l, c = !1, d = 0.5) {
    this.applyBrush(t, n, r, a, o, c, d);
    const p = hs(n, l);
    for (let f = 2; f <= i + 1; f++) {
      const b = p * f;
      if (b > 2e4) break;
      const g = Rt(b, l),
        y = a * Math.pow(s, f - 1),
        x = Math.max(0, d - (f - 1) * 0.05);
      this.applyBrush(t, Math.round(g), Math.max(1, r * 0.7), y, o, c, x);
    }
  }
  applyNoiseBrush(t, n, r, a, o = !1, i = 0.5) {
    const s = Math.ceil(r);
    for (let l = -s; l <= s; l++)
      for (let c = -s; c <= s; c++) {
        const d = Math.sqrt(c * c + l * l);
        if (d > r) continue;
        const p = 1 - d / r,
          f = Math.max(0, Math.min(1, i + (Math.random() - 0.5) * 0.4));
        this.apply(t + c, n + l, a * p * Math.random(), o, f);
      }
  }
  applyFormantStamp(t, n, r, a, o, i = 8, s = !1, l = 0.5) {
    const c = {
        a: [800, 1150, 2900, 3900, 4950],
        e: [400, 1600, 2700, 3300, 4950],
        i: [350, 2e3, 2800, 3600, 4950],
        o: [450, 800, 2830, 3800, 4950],
        u: [325, 700, 2530, 3500, 4950]
      },
      d = [80, 90, 120, 130, 140],
      p = [1, 0.5, 0.3, 0.2, 0.15],
      g = hs(n, o) / 1500,
      y = c[r];
    for (let x = 0; x < y.length; x++) {
      const A = y[x] * g;
      if (A > 2e4 || A < 20) continue;
      const M = Rt(A, o),
        v = d[x] * Math.max(0.5, g),
        w = Math.max(2, Math.round(v / 20));
      for (let R = -i; R <= i; R++)
        for (let k = -w * 2; k <= w * 2; k++) {
          const I = Math.exp(-(k * k) / (2 * w * w)),
            E = Math.exp(-(R * R) / (2 * i * i));
          this.apply(t + R, Math.round(M) + k, a * p[x] * I * E, s, l);
        }
    }
  }
  copyRegion(t, n, r, a) {
    const o = new Float32Array(r * a),
      i = new Float32Array(r * a);
    for (let s = 0; s < a; s++) {
      const l = n + s;
      if (l < 0 || l >= this.height) continue;
      const c = Math.max(0, t),
        d = Math.min(this.width, t + r),
        p = Math.max(0, d - c);
      if (p <= 0) continue;
      const f = s * r + (c - t),
        b = l * this.width + c;
      (o.set(this.data.subarray(b, b + p), f), i.set(this.grainData.subarray(b, b + p), f));
    }
    return { data: o, grainData: i, width: r, height: a };
  }
  cutRegion(t, n, r, a) {
    const o = this.copyRegion(t, n, r, a);
    for (let i = 0; i < a; i++) {
      const s = n + i;
      if (s < 0 || s >= this.height) continue;
      const l = Math.max(0, t),
        c = Math.min(this.width, t + r),
        d = Math.max(0, c - l);
      if (d <= 0) continue;
      const p = s * this.width + l;
      (this.data.fill(0, p, p + d), this.grainData.fill(0.5, p, p + d));
    }
    return o;
  }
  prepareStampTransform(t, n) {
    return {
      safeScaleX: Math.max(0.05, Math.abs(n.scaleX)),
      safeScaleY: Math.max(0.05, Math.abs(n.scaleY)),
      flipMulX: n.flipX ? -1 : 1,
      flipMulY: n.flipY ? -1 : 1,
      cosR: Math.cos(-n.rotation),
      sinR: Math.sin(-n.rotation),
      srcCenterX: t.width / 2,
      srcCenterY: t.height / 2
    };
  }
  getStampBounds(t, n = {}) {
    const r = {
        scaleX: n.scaleX ?? 1,
        scaleY: n.scaleY ?? 1,
        rotation: n.rotation ?? 0,
        flipX: n.flipX ?? !1,
        flipY: n.flipY ?? !1
      },
      a = Math.cos(r.rotation),
      o = Math.sin(r.rotation),
      i = (t.width * Math.abs(r.scaleX)) / 2,
      s = (t.height * Math.abs(r.scaleY)) / 2,
      l = Math.max(1, Math.ceil(Math.abs(i * a) + Math.abs(s * o))),
      c = Math.max(1, Math.ceil(Math.abs(i * o) + Math.abs(s * a)));
    return { halfW: l, halfH: c, outW: l * 2, outH: c * 2 };
  }
  sampleStampTransformed(t, n, r, a, o) {
    const i = o ?? this.prepareStampTransform(t, a),
      s = n / i.safeScaleX,
      l = r / i.safeScaleY,
      c = i.flipMulX * s,
      d = i.flipMulY * l,
      p = c * i.cosR - d * i.sinR,
      f = c * i.sinR + d * i.cosR,
      b = p + i.srcCenterX,
      g = f + i.srcCenterY,
      y = this.sampleBilinear(t.data, t.width, t.height, b, g, 0),
      x = this.sampleBilinear(t.grainData, t.width, t.height, b, g, 0.5);
    return { amp: y, grain: x };
  }
  pasteStamp(t, n, r, a = 1, o = !1, i = {}) {
    const s = {
        scaleX: i.scaleX ?? 1,
        scaleY: i.scaleY ?? 1,
        rotation: i.rotation ?? 0,
        flipX: i.flipX ?? !1,
        flipY: i.flipY ?? !1
      },
      l = Math.cos(s.rotation),
      c = Math.sin(s.rotation),
      d = (r.width * Math.abs(s.scaleX)) / 2,
      p = (r.height * Math.abs(s.scaleY)) / 2,
      f = Math.max(1, Math.ceil(Math.abs(d * l) + Math.abs(p * c))),
      b = Math.max(1, Math.ceil(Math.abs(d * c) + Math.abs(p * l))),
      g = f * 2,
      y = b * 2,
      x = Math.floor(g / 2),
      A = Math.floor(y / 2),
      M = this.prepareStampTransform(r, s);
    for (let v = 0; v < y; v++)
      for (let w = 0; w < g; w++) {
        const R = w - x,
          k = v - A,
          I = this.sampleStampTransformed(r, R, k, s, M),
          E = I.amp,
          F = I.grain;
        E > 0.001 && this.apply(t - x + w, n - A + v, E * a, o, F);
      }
  }
  applySmudge(t, n, r, a, o, i, s = 0.5) {
    const l = Math.max(2, Math.ceil(r)),
      c = Math.max(0, t - l - 2),
      d = Math.max(0, n - l - 2),
      p = Math.min(this.width - 1, t + l + 2),
      f = Math.min(this.height - 1, n + l + 2),
      b = p - c + 1,
      g = f - d + 1,
      y = new Float32Array(b * g),
      x = new Float32Array(b * g);
    for (let M = 0; M < g; M++)
      for (let v = 0; v < b; v++) {
        const w = c + v,
          R = d + M;
        ((y[M * b + v] = this.get(w, R)), (x[M * b + v] = this.getGrain(w, R)));
      }
    const A = Math.max(0, Math.min(1, a));
    for (let M = 0; M < g; M++)
      for (let v = 0; v < b; v++) {
        const w = c + v,
          R = d + M,
          k = w - t,
          I = R - n,
          E = Math.sqrt(k * k + I * I);
        if (E > r) continue;
        const F = Math.pow(1 - E / Math.max(1, r), 2),
          L = v - o * (0.45 + A * 1.65) * F,
          B = M - i * (0.45 + A * 1.65) * F,
          O = this.sampleBilinear(y, b, g, L, B, 0),
          T = this.sampleBilinear(x, b, g, L, B, 0.5),
          _ = y[M * b + v],
          G = x[M * b + v],
          j = A * (0.35 + 0.65 * F);
        (this.set(w, R, _ * (1 - j) + O * j),
          this.setGrain(w, R, G * (1 - j * 0.8) + (T + s) * 0.5 * j * 0.8));
      }
  }
  applyDodgeBurn(t, n, r, a, o, i, s = 0.5) {
    const l = Math.max(1, Math.ceil(r));
    for (let c = -l; c <= l; c++)
      for (let d = -l; d <= l; d++) {
        const p = Math.sqrt(d * d + c * c);
        if (p > r) continue;
        const f = p / Math.max(1, r),
          b = o >= 1 ? 1 : Math.exp(-((f * f) / (2 * (1 - o * 0.9) * 0.16))),
          g = t + d,
          y = n + c,
          x = this.get(g, y),
          A = this.getGrain(g, y),
          M = a * b * 0.75,
          v = i ? x * (1 - M) : x + (1 - x) * M;
        (this.set(g, y, v), this.setGrain(g, y, A * 0.8 + s * 0.2));
      }
  }
  applyBlurSharpen(t, n, r, a, o, i) {
    const s = Math.max(1, Math.ceil(r)),
      l = Math.max(0, t - s - 2),
      c = Math.max(0, n - s - 2),
      d = Math.min(this.width - 1, t + s + 2),
      p = Math.min(this.height - 1, n + s + 2),
      f = d - l + 1,
      b = p - c + 1,
      g = new Float32Array(f * b),
      y = new Float32Array(f * b);
    for (let A = 0; A < b; A++)
      for (let M = 0; M < f; M++) {
        const v = l + M,
          w = c + A;
        ((g[A * f + M] = this.get(v, w)), (y[A * f + M] = this.getGrain(v, w)));
      }
    const x = Math.max(1, Math.round(1 + r * 0.15));
    for (let A = 0; A < b; A++)
      for (let M = 0; M < f; M++) {
        const v = l + M,
          w = c + A,
          R = v - t,
          k = w - n,
          I = Math.sqrt(R * R + k * k);
        if (I > r) continue;
        let E = 0,
          F = 0,
          L = 0;
        for (let j = -x; j <= x; j++)
          for (let N = -x; N <= x; N++) {
            const W = M + N,
              V = A + j;
            W < 0 || W >= f || V < 0 || V >= b || ((E += g[V * f + W]), (F += y[V * f + W]), L++);
          }
        const B = g[A * f + M],
          O = L > 0 ? E / L : B,
          T = L > 0 ? F / L : y[A * f + M],
          _ = Math.pow(1 - I / Math.max(1, r), 2),
          G = a * (0.25 + 0.75 * _);
        if (i) {
          const j = B - O,
            N = 0.4 + o * 0.9;
          this.set(v, w, Math.max(0, Math.min(1, B + j * G * N * 1.8)));
        } else
          (this.set(v, w, B * (1 - G) + O * G),
            this.setGrain(v, w, y[A * f + M] * (1 - G * 0.7) + T * G * 0.7));
      }
  }
  applyDelaySmear(t, n, r, a, o, i = !1, s = 0.5) {
    const l = Math.max(1, Math.ceil(r)),
      c = Math.max(2, Math.min(6, Math.round(2 + o * 4))),
      d = Math.max(1, Math.round(r * (0.5 + (1 - o) * 0.7)));
    for (let p = -l; p <= l; p++)
      for (let f = -l; f <= l; f++) {
        const b = Math.sqrt(f * f + p * p);
        if (b > r) continue;
        const g = t + f,
          y = n + p,
          x = this.get(g, y);
        if (x < 0.015) continue;
        const A = Math.pow(1 - b / Math.max(1, r), 2);
        for (let M = 1; M <= c; M++) {
          const v = g + M * d,
            w = x * a * A * Math.pow(0.68 - o * 0.12, M - 1);
          w < 0.002 || (i ? this.subtract(v, y, w * 0.75) : this.apply(v, y, w, !1, s));
        }
      }
  }
  applyThresholdBrush(t, n, r, a, o, i = !1, s = 0.5) {
    const l = Math.max(1, Math.ceil(r)),
      c = Math.max(0.02, Math.min(0.95, a));
    for (let d = -l; d <= l; d++)
      for (let p = -l; p <= l; p++) {
        const f = Math.sqrt(p * p + d * d);
        if (f > r) continue;
        const b = Math.pow(1 - f / Math.max(1, r), 2),
          g = t + p,
          y = n + d,
          x = this.get(g, y);
        if (i) {
          if (x > 0 && x < c) {
            const A = x + (c - x) * o * b * 0.8;
            (this.set(g, y, A), this.setGrain(g, y, this.getGrain(g, y) * 0.8 + s * 0.2));
          }
        } else if (x < c) {
          const A = x * Math.max(0, 1 - (0.9 + o * 0.9) * b);
          this.set(g, y, A);
        } else this.set(g, y, Math.min(1, x + (x - c) * 0.08 * o * b));
      }
  }
  applySourceTrace(t, n, r, a, o, i, s, l, c, d = !1, p = 0.5) {
    if (!i.length || s <= 0 || l <= 0) return;
    const f = Math.max(1, Math.ceil(r)),
      b = (s - 1) / Math.max(1, this.width - 1),
      g = (l - 1) / Math.max(1, this.height - 1),
      y = (t / Math.max(1, this.width - 1)) * (s - 1);
    let x = 0,
      A = 0;
    const M = Math.max(1, Math.round(r * b * 1.8));
    for (let k = Math.max(0, Math.floor(y - M)); k <= Math.min(s - 1, Math.ceil(y + M)); k++) {
      const E = 0.7 + (c ? (c[k] ?? 0) : 0) * 0.9;
      for (let F = 0; F < l; F++) {
        const L = i[F * s + k] ?? 0;
        if (L <= 0.002) continue;
        const B = L * E;
        ((x += F * B), (A += B));
      }
    }
    const w = ((A > 1e-6 ? x / A : l * 0.5) / Math.max(1, l - 1)) * Math.max(1, this.height - 1),
      R = n - w;
    for (let k = -f; k <= f; k++)
      for (let I = -f; I <= f; I++) {
        const E = Math.sqrt(I * I + k * k);
        if (E > r) continue;
        const F = t + I,
          L = n + k,
          B = o >= 1 ? 1 : Math.exp(-((E / Math.max(1, r)) ** 2 / (2 * (1 - o * 0.88) * 0.18))),
          O = y + I * b * (0.75 + o * 0.7),
          T = (L - R) * g,
          _ = this.sampleBilinear(i, s, l, O, T, 0);
        if (_ <= 0.001) continue;
        const G = c ? (c[Math.max(0, Math.min(s - 1, Math.round(O)))] ?? 0) : 0,
          j = _ * a * (0.28 + 0.72 * B) * (0.82 + G * 0.65),
          N = 1 - Math.max(0, Math.min(1, T / Math.max(1, l - 1))),
          W = Math.max(0, Math.min(1, p * 0.45 + N * 0.35 + G * 0.18));
        d ? this.subtract(F, L, j * 0.9) : this.apply(F, L, j, !1, W);
      }
  }
  applyMorph(t, n, r, a, o, i, s) {
    const l = Math.max(2, Math.ceil(r)),
      c = Math.max(0, t - l - 2),
      d = Math.max(0, n - l - 2),
      p = Math.min(this.width - 1, t + l + 2),
      f = Math.min(this.height - 1, n + l + 2),
      b = p - c + 1,
      g = f - d + 1,
      sz = b * g;
    let sc = this._morphScratch;
    if (!sc || sc.cap < sz) {
      sc = { cap: sz, y: new Float32Array(sz), x: new Float32Array(sz) };
      this._morphScratch = sc;
    }
    const y = sc.y,
      x = sc.x,
      W = this.width,
      D = this.data,
      GD = this.grainData;
    for (let M = 0; M < g; M++) {
      const sr = (d + M) * W + c,
        dr = M * b;
      for (let v = 0; v < b; v++) {
        y[dr + v] = D[sr + v];
        x[dr + v] = GD[sr + v];
      }
    }
    const A = Math.max(0, Math.min(1, a)),
      r2 = r * r,
      invR = 1 / Math.max(1, r),
      bm1 = b - 1,
      gm1 = g - 1;
    for (let M = 0; M < g; M++) {
      const R = d + M,
        I = R - n,
        I2 = I * I,
        dstRow = R * W;
      for (let v = 0; v < b; v++) {
        const w = c + v,
          k = w - t,
          d2 = k * k + I2;
        if (d2 > r2) continue;
        const F = 1 - Math.sqrt(d2) * invR,
          L = F * F;
        let B = v,
          O = M;
        if (o === "push") ((B = v - i * A * L), (O = M - s * A * L));
        else if (o === "pinch" || o === "bloat") {
          const G = o === "pinch" ? 1 + A * L * 0.9 : 1 - A * L * 0.6,
            j = Math.max(0.15, G);
          ((B = k * j + t - c), (O = I * j + n - d));
        } else if (o === "twirlCW" || o === "twirlCCW") {
          const j = (o === "twirlCW" ? -1 : 1) * A * L * 1.5,
            N = Math.cos(-j),
            C = Math.sin(-j);
          ((B = k * N - I * C + t - c), (O = k * C + I * N + n - d));
        }
        let T = 0,
          _ = 0.5;
        if (B >= 0 && B < b && O >= 0 && O < g) {
          const sx = B | 0,
            sy = O | 0,
            sx1 = sx < bm1 ? sx + 1 : bm1,
            sy1 = sy < gm1 ? sy + 1 : gm1,
            fx = B - sx,
            fy = O - sy,
            w00 = (1 - fx) * (1 - fy),
            w10 = fx * (1 - fy),
            w01 = (1 - fx) * fy,
            w11 = fx * fy,
            r0 = sy * b,
            r1 = sy1 * b;
          T = y[r0 + sx] * w00 + y[r0 + sx1] * w10 + y[r1 + sx] * w01 + y[r1 + sx1] * w11;
          _ = x[r0 + sx] * w00 + x[r0 + sx1] * w10 + x[r1 + sx] * w01 + x[r1 + sx1] * w11;
        }
        const idx = dstRow + w;
        D[idx] = T < 0 ? 0 : T > 1 ? 1 : T;
        GD[idx] = _ < 0 ? 0 : _ > 1 ? 1 : _;
      }
    }
  }
}
// Melodic owns note construction, tuning and project persistence. Wheel asks for data.
function generateMelodicDiscovery(tuning = undefined, random = Math.random) {
  // The wheel is independent from the Main Room grid; all native Melodic tunings
  // (including BP's tritave) participate in discovery. An explicit request wins.
  const supported = Object.keys(HEe);
  const chosenTuning =
    typeof tuning === "string" && Object.prototype.hasOwnProperty.call(HEe, tuning)
      ? tuning
      : supported[Math.floor(random() * supported.length)];
  const composer = cR(4);
  composer.tuning = chosenTuning;
  composer.repetitionModel = am(chosenTuning);
  composer.pitchLines = sR(chosenTuning, composer.baseHz);
  composer.pitchSteps = WS(composer.pitchLines, composer.baseHz);
  composer.tracks = composer.tracks
    .slice(1, 2)
    .map((track) => ({ ...track, patternPresetId: "patternA" }));
  composer.selectedTrackId = composer.tracks[0].id;
  composer.activeTrackIds = [composer.selectedTrackId];
  composer.compositionPresetId = "discovery";
  let line = Math.floor(composer.pitchLines.length / 2);
  for (let step = 0; step < composer.bars * composer.stepsPerBar;) {
    const length = [1, 2, 3, 4][Math.floor(random() * 4)];
    line = Math.max(
      0,
      Math.min(composer.pitchLines.length - 1, line + Math.floor(random() * 7) - 3)
    );
    if (step === 0 || random() > 0.25)
      composer.notes.push(
        Fi(composer, {
          trackId: composer.selectedTrackId,
          channelIndex: line,
          startUnit: step,
          durationUnits: Math.min(length * 0.85, composer.bars * composer.stepsPerBar - step),
          velocity: 0.5 + random() * 0.35,
          fadeInUnits: 0.04,
          fadeOutUnits: 0.12
        })
      );
    step += length;
  }
  return {
    composer: $n(composer),
    patternVariants: aB(composer),
    patternLinks: nB(composer.activeTrackIds)
  };
}
