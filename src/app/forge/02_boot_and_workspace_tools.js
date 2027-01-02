/**
 * Spectral Forge — Boot State, Brush/Tool Definitions & Workspace Helpers
 *
 * Part of js-010-main-bundle. Initializes Forge brush/tool catalogs, canvas grid
 * geometry helpers, and workspace serialization defaults shared across Forge rooms.
 */

function CEe(/** @type {string} */ e) {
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
// TS-MOD-19: Bar/segment/guide math, material track classifiers, pitch-line/note
// coordinate geometry, viewport layout, movement mapping, and ML-SAMPLE-REV01 helpers
// live in src/ts/runtime/melodicLoopDomain.ts (__XenTs_melodicLoopDomain).
const Da = (/** @type {number} */ e) => __XenTs_melodicLoopDomain.clampPatternBars(e, __xenMaxPatternBars),
  {
    clampSegmentCount: cc,
    buildUniformSegmentMarkers: yu,
    normalizeSegmentMarkers: nR,
    computeLoopDurationSeconds: _mldLoopDur,
    stepsPerBeatOf: s7,
    totalLoopStepsOf: PEe,
    buildTimeGuideMarkers: IEe,
    inferSegmentCount: EEe,
    formatStepPositionLabel: FEe,
    MELODIC_TRACK_IDS: ag,
    isMaterialBaseTrackId: l7
  } = __XenTs_melodicLoopDomain,
  Zp = (/** @type {number} */ e, /** @type {number} */ t, beatsPerBar = 4) => _mldLoopDur(e, t, beatsPerBar, __xenMaxPatternBars);
/* xen-lazy:canonical */

/* xen-lazy:canonical */
const { isMaterialNote: fs, isMaterialFragmentNote: u7 } = __XenTs_melodicLoopDomain;
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
function am(/** @type {string} */ e) {
  return hc(e)?.periodFamily === "tritave" ? "tritave" : "octave";
}
const {
    buildCenteredPeriodOffsets: m7,
    parseStepIdIndex: NL,
    parseLineIdIndex: OL,
    buildPitchStepsFromLines: WS,
    effectivePitchLineHz: Su,
    sortPitchLinesDescending: p7,
    resolveNoteChannelIndex: wa,
    resolveNoteStartUnit: cn,
    resolveNoteDurationUnits: yr,
    resolveNoteFadeInUnits: rR,
    resolveNoteFadeOutUnits: aR,
    resolveNoteSampleId: oR,
    resolveNoteRenderSourceKind: f7,
    resolvePitchLineCount: Ra,
    isSnappableTimeGuide: eh,
    isActiveTimeGuide: S7,
    resolveTimeGuideMarkers: ni,
    clampUnit01: qL,
    resolveTrackDisplayLabel: Lp,
    clampMinDurationUnits: nl
  } = __XenTs_melodicLoopDomain,
  Li = s7,
  Mu = PEe,
  Xa = PEe,
  ll = IEe,
  qS = EEe,
  aS = FEe,
  OEe = 0;
function om(/** @type {Xen.ComposerNote=} */ e) {
  return OEe;
}
const QS = (e, t) => __XenTs_melodicLoopDomain.normalizeMelodicNote(e, t, ai);
function pr(/** @type {Xen.LoopComposer} */ e, t) {
  const n = QS(e, t);
  return (Object.assign(t, n), t);
}
function g7(/** @type {Xen.ComposerNote[]} */ e, t, /** @type {Xen.LoopComposer} */ n) {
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
  return e.map((/** @type {Xen.ComposerNote} */ i) => {
    const s = OL(i.lineId),
      l = Number.isFinite(i.channelIndex) ? /** @type {number} */ (i.channelIndex) : NL(i.stepId),
      c = Math.max(0, Math.min(r, s >= 0 ? s : l >= 0 ? l : 0));
    return QS(o, { ...i, channelIndex: c, lineId: t[c]?.id ?? `line-${c}` });
  });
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
function iR(/** @type {string} */ e, t, /** @type {boolean} */ n) {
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
/** An empty pattern. @returns {Xen.DrumGrid} */
function zL(e = il.barsInterpretation, t = 16, /** @type {number[]=} */ n) {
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
/** A copy with every field in order. @returns {Xen.DrumGrid} */
function im(/** @type {Xen.DrumGrid} */ e) {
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
/** The same pattern at another length or resolution. */
function wg(/** @type {Xen.DrumGrid} */ e, /** @type {number} */ t, n = e.segmentsPerBar, r = e.segmentMarkers) {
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
const {
  cycleDrumVelocity: A7,
  countActiveDrumSteps: GL,
  formatPitchLineLabel: CM,
  computePitchLineBandRect: WL,
  computeMelodicNoteRect: og
} = __XenTs_melodicLoopDomain;
const HL = 96;
/* UNKNOWN-GRID-01: a composer may carry a grid this library does not know (deleted, or never named).
   Its stored pitch lines are then the only truth: a new base transposes them, 12-EDO never replaces them. */
function __mlTransposeStoredLines(/** @type {Xen.LoopComposer} */ e) {
  const base = Math.max(30, Math.min(1200, Number.isFinite(e.baseHz) ? e.baseHz : 220));
  return e.pitchLines.map((line, index) => {
    const ratio = line.ratio ?? e.pitchSteps?.[index]?.ratio;
    return ratio > 0 ? { ...line, ratio, hz: base * ratio } : { ...line };
  });
}
/* Names the grid the stored lines really lie on, or "unknown" when none in the library fits. */
function __mlTuningOfLines(/** @type {import('../../ts/runtime/melodicLoopDomain').PitchLineLike[]} */ lines, /** @type {number} */ baseHz) {
  const fits = (/** @type {string} */ id) => {
    const known = sR(id, baseHz);
    return (
      known.length === lines.length &&
      known.every((line, i) => Math.abs(1200 * Math.log2(line.hz / lines[i].hz)) < 0.5)
    );
  };
  return sj().find((grid) => fits(grid.id))?.id ?? "unknown";
}
function th(/** @type {Xen.LoopComposer} */ e) {
  const t = !hc(e.tuning) && e.pitchLines?.length ? __mlTransposeStoredLines(e) : sR(e.tuning, e.baseHz),
    n = new Map((e.pitchLines ?? []).map((s, l) => [l, s.offsetCents])),
    r = t.map((s, l) => ({ ...s, offsetCents: n.get(l) ?? 0 })),
    a = WS(r, e.baseHz),
    o = g7(e.notes, r, e),
    i = o.some((s) => s.id === e.selectedNoteId) ? e.selectedNoteId : (o[0]?.id ?? null);
  return { nextPitchLines: r, nextPitchSteps: a, nextNotes: o, validSelectedNoteId: i };
}
const VL = __XenTs_melodicLoopDomain.computePitchLaneViewportLayout;
function sR(/** @type {string} */ e, /** @type {number} */ t) {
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
const cE = {
  jazz: {
    id: "jazz",
    label: "Pulse Arc",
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
    label: "31 EDO Microtonal Jazz Composition",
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
    label: "Baroque Fugue (Just Intonation)",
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
function x7(/** @type {string} */ e) {
  return cE[e ?? "jazz"] ?? cE.jazz;
}
/** The tracks every new loop starts with.
 * @type {Xen.ComposerTrack[]} */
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
].map((track, index) => /** @type {Xen.ComposerTrack} */ ({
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

const {
  createLoopNote: Fi,
  buildChordNotes: w7,
  buildBassPatternNotes: UL,
  buildTrackPatternNotes
} = __XenTs_melodicPhraseBuilders;
const M7 = __XenTs_melodicLoopDomain.buildChordPreviewSlots;
function US(e) {
  return Vp.find((t) => t.id === e)?.patternPresetId ?? "patternA";
}
// Built-in scores (02a) come first; every other composition preset uses the typed phrase motifs.
/** Notes of a pattern preset for one track.
 * @returns {Xen.ComposerNote[]} */
function lR(/** @type {string} */ trackId, /** @type {import('../../ts/runtime/melodicWorkspaceArchive').PatternPresetId} */ patternPresetId, /** @type {Xen.LoopComposer} */ composer) {
  return /** @type {any[]} */ (__xenHasBuiltinCompositionScore(composer.compositionPresetId)
    ? __xenBuildBuiltinCompositionNotes(composer.compositionPresetId, trackId, patternPresetId, composer)
    : buildTrackPatternNotes(trackId, patternPresetId, composer));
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
/** An empty composer.
 * @returns {Xen.LoopComposer} */
function cR(e = il.barsInterpretation) {
  const r = sR("ji", 220);
  return {
    pitchSteps: WS(r, 220),
    pitchLines: r,
    timeGuideMarkers: ll(e, 4, 4),
    tracks: Vp.map((a) => ({ ...a })),
    notes: /** @type {any[]} */ ([]),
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
/** A clean copy of a track; missing settings get their defaults.
 * @returns {Xen.ComposerTrack} */
function uR(/** @type {Partial<Xen.ComposerTrack> & { id: string }} */ e, /** @type {number} */ t) {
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
  return __XenTs_melodicLoopDomain.normalizeSpeedPitchAnchor(raw);
}
function __xenAnchorSliderToRate(pos) {
  return __XenTs_melodicLoopDomain.anchorSliderToRate(pos);
}
function __xenAnchorRateToSlider(rate) {
  return __XenTs_melodicLoopDomain.anchorRateToSlider(rate);
}
/* ML-SAMPLE-REV01: composer-wide interpretation of Sample Database instruments. */
function __mlNormalizeSamplePlaybackSettings(/** @type {import('../../ts/runtime/melodicLoopDomain').SamplePlaybackSettings | null | undefined} */ value) {
  return __XenTs_melodicLoopDomain.normalizeSamplePlaybackSettings(value);
}
function __xenSampleTailFadeSec(/** @type {number} */ durationSec, /** @type {number} */ hardness) {
  return __XenTs_melodicLoopDomain.computeSampleTailFadeSec(durationSec, hardness);
}
function __xenSampleLengthSliderToSec(position) {
  return __XenTs_melodicLoopDomain.sampleLengthSliderToSec(position);
}
function __xenSampleSecToLengthSlider(seconds) {
  return __XenTs_melodicLoopDomain.sampleSecToLengthSlider(seconds);
}
function __mlSampleAudibleBudget(input) {
  return __XenTs_melodicLoopDomain.computeSampleAudibleBudget(input);
}
function __mlApplyTapeRateEnvelope(/** @type {AudioParam} */ param, /** @type {number} */ baseRate, fields, /** @type {number} */ noteStart, /** @type {number} */ nominalDur) {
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
