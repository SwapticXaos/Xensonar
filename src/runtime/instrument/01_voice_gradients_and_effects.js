/**
 * Live Room — Playfield Timbre Gradients, Microtonal Pitch Grid, Control Scheduler & Spatial FX
 *
 * Part of js-010-main-bundle. Organizes six core musical & DSP engines:
 *   1. Playfield X-Axis Timbre & Velocity Gradients (`__wave39MakeGradient`, `oZ`, `iZ`, `Ex`, `bj`):
 *      Maps horizontal playfield coordinate `x` into sitar-bridge Jawari buzz, dual vowel
 *      formants, high-pass shine, dynamic stereo loudness curve, and voice decay falloff curves.
 *   2. Microtonal Scale Grid & Keyboard Pitch Resolver (`Fx`, `lZ`, `__xenKeyPairs`, `uw`, `wF`, `cZ`, `uZ`):
 *      Computes visible pitch frequencies for Just Intonation (`ji`), Bohlen-Pierce (`bp`), and
 *      general period/cent-step tunings (`Kp`, `AF`), honoring muted degrees & per-step cent offsets,
 *      with LRU caching (`y1`, `P5`), O(log N) binary-search snapping, and period extension beyond viewport.
 *   3. Saturation & Wavefolder Transfer Curves (`RP`, `Tx`):
 *      Normalized hyperbolic-tangent soft-clipper (`tanh(n*x)/tanh(n)`) and harmonic sine wavefolder.
 *   4. Control-Rate Audio FX Scheduler & Resource Lifecycle (`dZ`, `mZ`):
 *      Drives 8 periodic control tasks (collective-memory, psychedelic-spiral, transient-drive,
 *      enter-psyfx, schwarmdeuter, myzel-post-fx, live-mastering, audio-tap-monitor) and releases
 *      inactive FX subgraphs cleanly after a 400 ms idle hysteresis window.
 *   5. Tap Peak/RMS Forensics (`pZ`, `hZ`, `fZ`, `gZ`, `vj`) & Spatial FX Graphs:
 *      - `vZ` / `AZ`: PsychedelicSpiral stereo 4-stage all-pass phaser + cross-feedback delay +
 *        high-pass shimmer + stereo-width matrix + post-compressor/clipper.
 *      - `xZ`: EnterHoldPsyFx dual-lane wave/bass modulated all-pass phaser + AM tremolo.
 *   6. Schwarmdeuter Particle-Swarm Psychoacoustic Analyzers (`IZ`, `EZ`, `FZ`, `TZ`, `L5`):
 *      12-EDO & continuous microtonal pitch-class entropy, 12-ratio Just-Intonation consonance,
 *      6×6 spatial cluster density, and cosine-similarity memory recurrence.
 */

/* ============================================================================
 * 1. Playfield X-Axis Timbre Gradients, Loudness Curve & Decay Envelopes
 * ========================================================================== */

/**
 * Evaluates the playfield X-axis timbre morph profile (`sitar_rise`, `psy_rise`,
 * `wire_to_psy`, `psy_to_wire`, `center_shine`, `edge_tension`).
 * Splits normalized X into `wire` (Jawari buzz) and `shine` (dual-vowel formant + air) weights.
 */
const __wave39MakeGradient = (/** @type {number} */ e, /** @type {boolean | undefined} */ t, /** @type {string} */ n) => {
  if (!t || n === "none") {
    return {
      amount: 0,
      wire: 0,
      shine: 0,
      coreCutoffMul: 1,
      coreCutoffAdd: 0,
      coreResonanceAdd: 0,
      durationMul: 1,
      coreVolumeMul: 1,
      dryLateMul: 0.3,
      colorMix: 0,
      colorDelay: 0.001,
      colorAttack: 0.002,
      exciterPreGain: 1,
      exciterDrive: 1.3,
      jawariFreqStart: 1200,
      jawariFreqEnd: 1380,
      jawariQ: 4,
      jawariGain: 0,
      jawariDrive: 1.3,
      vowel1Start: 700,
      vowel1End: 820,
      vowel2Start: 2200,
      vowel2End: 2600,
      vowel1Q: 2.2,
      vowel2Q: 2,
      vowel1Gain: 0,
      vowel2Gain: 0,
      shineHighpassStart: 2400,
      shineHighpassEnd: 3200,
      shineGain: 0,
    };
  }

  const r = clampNum(e / vr, 0, 1);
  const a = ry(1 - r);
  const o = ry(r);
  const i = 1 - ry(Math.abs(r - 0.5) * 2);
  const s = ry(Math.abs(r - 0.5) * 2);

  let l = 0; // wire intensity
  let c = 0; // shine intensity
  switch (n) {
    case "sitar_rise":
      l = o;
      c = o * 0.08;
      break;
    case "psy_rise":
      c = o;
      l = o * 0.06;
      break;
    case "wire_to_psy":
      l = a;
      c = o;
      break;
    case "psy_to_wire":
      c = a;
      l = o;
      break;
    case "center_shine":
      c = i;
      l = i * 0.1;
      break;
    case "edge_tension":
      l = s * (0.52 + a * 0.34);
      c = s * (0.48 + o * 0.34);
      break;
  }

  l = clampNum(l, 0, 1);
  c = clampNum(c, 0, 1);
  const d = clampNum(Math.max(l, c), 0, 1);
  const p = clampNum(Math.abs(l - c), 0, 1);
  const f = clampNum(l * 0.96 + c * 0.12, 0, 1);
  const b = clampNum(c * 0.96 + l * 0.16, 0, 1);
  const g = clampNum(0.14 + l * 0.34 + c * 0.7, 0, 1);

  return {
    amount: d,
    wire: l,
    shine: c,
    coreCutoffMul: 0.96 + c * 0.18 + l * 0.06,
    coreCutoffAdd: c * 260 + l * 80,
    coreResonanceAdd: l * 0.24 + c * 0.2,
    durationMul: 1 + l * 0.05 - c * 0.02,
    coreVolumeMul: 1 + d * 0.02,
    dryLateMul: clampNum(0.42 - d * 0.16 - p * 0.1, 0.14, 0.42),
    colorMix: clampNum(0.34 + d * 0.34 + p * 0.16, 0.26, 0.82),
    colorDelay: 3e-4 + (1 - d) * 0.0012,
    colorAttack: 0.0014 + d * 0.0024,
    exciterPreGain: 1.45 + l * 1.35 + c * 1.8,
    exciterDrive: 2.1 + l * 4.6 + c * 5.8,
    jawariFreqStart: lerpNum(820, 1920, f),
    jawariFreqEnd: lerpNum(1180, 3240, clampNum(f * 0.82 + g * 0.5, 0, 1)),
    jawariQ: 4.2 + l * 8.1 + c * 0.9,
    jawariGain: 0.14 + l * 0.62 + c * 0.05,
    jawariDrive: 1.6 + l * 5.2 + c * 0.75,
    vowel1Start: lerpNum(560, 1320, b),
    vowel1End: lerpNum(920, 2480, clampNum(b * 0.78 + g * 0.42, 0, 1)),
    vowel2Start: lerpNum(1600, 3400, b),
    vowel2End: lerpNum(2500, 6400, clampNum(b * 0.92 + g * 0.64, 0, 1)),
    vowel1Q: 2.6 + l * 1.4 + c * 4.8,
    vowel2Q: 2.3 + l * 0.8 + c * 4.2,
    vowel1Gain: 0.1 + l * 0.16 + c * 0.26,
    vowel2Gain: 0.08 + l * 0.06 + c * 0.52,
    shineHighpassStart: 2100 + c * 2300 + l * 120,
    shineHighpassEnd: 3200 + c * 4200 + l * 240,
    shineGain: 0.05 + c * 0.48 + l * 0.02,
  };
};

/** 16-slot FIFO memo cache around `__wave39MakeGradient` for rapid playfield sweeps. */
function oZ(/** @type {number} */ e, /** @type {boolean | undefined} */ t, /** @type {string} */ n) {
  const x = __wave39GradientCache.find((v) => Object.is(v.x, e) && v.enabled === t && v.mode === n);
  if (x) return x.value;
  const value = __wave39MakeGradient(e, t, n);
  if (__wave39GradientCache.length === 16) __wave39GradientCache.shift();
  __wave39GradientCache.push({ x: e, enabled: t, mode: n, value });
  return value;
}

/** Playfield X-axis loudness multiplier (`left_quiet_right_loud` / `left_loud_right_quiet`). */
const iZ = (/** @type {number} */ e, /** @type {boolean} */ t, n) =>
  __XenTs_fxCurvesAndAudioTaps.computePlayfieldLoudnessMultiplier(e, t, n, vr, ry);

/** Evaluates normalized voice amplitude decay profile at progress `e` in [0..1]. */
const Ex = (/** @type {number} */ e, /** @type {string} */ t) => __XenTs_fxCurvesAndAudioTaps.evaluateVoiceDecayProfile(e, t);

/** Maps scale degree index `t` of `n` to hue angle [0..270°] (null for top tritave degree in `bp`). */
const bj = (/** @type {string} */ e, /** @type {number} */ t, /** @type {number} */ n) => __XenTs_fxCurvesAndAudioTaps.mapScaleDegreeToHue(e, t, n);

/* ============================================================================
 * 2. Microtonal Scale Grid & Keyboard Pitch Resolver (LRU-Cached)
 * ========================================================================== */

const {
  GRID_CACHE_MAX_ENTRIES: sZ,
  formatGridCacheSegment: I5,
  lruGet: Sj,
  buildVisibleGridFrequencies: __xenBuildVisibleGridFrequencies,
  buildUnshiftedAnchorKeyPairs: __xenBuildUnshiftedAnchorKeyPairs,
  buildKeyboardFrequenciesFromPairs: __xenBuildKeyboardFrequenciesFromPairs,
  resolveKeyboardNoteFrequency: __xenResolveKeyboardNoteFrequency,
  resolveKeyboardIndex: __xenResolveKeyboardIndex,
  findNearestGridFrequency: __xenFindNearestGridFrequency,
  stepGridFrequency: __xenStepGridFrequency
} = __XenTs_microtonalGridResolver;

const y1 = new Map(); // LRU cache: grid frequency list
const P5 = new Map(); // LRU cache: descending keyboard frequency list

const yj = (/** @type {number | import('../../ts/core/units').FrequencyHz} */ e, /** @type {string} */ t, n, r, /** @type {string} */ a) => __XenTs_microtonalGridResolver.buildGridCacheKey(a, t, e, n, r);
const RA = (e, /** @type {string} */ t, /** @type {number[]} */ n) => __XenTs_microtonalGridResolver.lruSet(e, t, n, sZ);

/** @returns {import('../../ts/runtime/microtonalGridResolver').GridTuningSpec} */
const __xenResolveGridSpec = (/** @type {string} */ t) =>
  t === "ji"
    ? { mode: "ji", ratios: fc.map((x) => x.ratio) }
    : { mode: "cents", stepCents: Kp(t), periodRatio: AF(t) };

/**
 * Generates sorted visible grid frequencies (Hz) for base `e`, tuning `t`, muted degree
 * indices `n`, and per-degree 10-cent shift offsets `r`.
 */
const Fx = (/** @type {number | import('../../ts/core/units').FrequencyHz} */ e, /** @type {string} */ t, /** @type {readonly number[]} */ n = [], /** @type {readonly number[]} */ r = []) => {
  const a = yj(e, t, n, r, "grid");
  const o = Sj(y1, a);
  if (o) return o;
  return RA(
    y1,
    a,
    __xenBuildVisibleGridFrequencies({
      baseFreq: e,
      spec: __xenResolveGridSpec(t),
      range: cw(e),
      mutedSteps: n,
      stepOffsets: r
    })
  );
};

/** Snaps playfield Y pixel `e` to the nearest active scale grid line via binary search. */
const lZ = (e, t, n, r = [], a = []) => {
  const o = Qa(e);
  const i = Fx(t, n, r, a);
  if (!i.length) return clampNum(e, 0, ir);
  return Zs(__xenFindNearestGridFrequency(o, i));
};

/* GRID-SHIFT-KBD-01: keys belong to scale steps. Offsets (Shift grid, dragged triangles)
   retune a key, they never re-cut the window. Range and anchor use the UNSHIFTED line. */
const __xenKeyPairs = (/** @type {number | import('../../ts/core/units').FrequencyHz} */ e, /** @type {string} */ t, n = [], r = []) =>
  __xenBuildUnshiftedAnchorKeyPairs({
    baseFreq: e,
    spec: __xenResolveGridSpec(t),
    range: cw(e),
    mutedSteps: n,
    stepOffsets: r
  });

/** Returns descending keyboard note frequencies starting from the root anchor downward. */
const uw = (/** @type {number | import('../../ts/core/units').FrequencyHz} */ e, /** @type {string} */ t, n = [], r = []) => {
  const a = yj(e, t, n, r, "keyboard");
  const o = Sj(P5, a);
  if (o) return o;
  return RA(P5, a, __xenBuildKeyboardFrequenciesFromPairs(e, __xenKeyPairs(e, t, n, r)));
};

/* Keyboard frequencies continue through the actual tuning when the viewport has fewer
   degrees than physical key positions. Never replay the final note for missing indices. */
const wF = (/** @type {number | import('../../ts/core/units').FrequencyHz} */ e, /** @type {string} */ t, /** @type {number} */ n, /** @type {number} */ r, a = [], o = []) =>
  __xenResolveKeyboardNoteFrequency({
    notes: uw(e, t, a, o),
    periodRatio: AF(t),
    windowOffset: n,
    keyIndex: r
  });

const cZ = (e, t, n, r, a = [], o = []) => __xenResolveKeyboardIndex(uw(e, t, a, o).length, n, r);

/** Steps playfield Y coordinate `e` by `t` scale degrees along the active grid `Fx`. */
const uZ = (/** @type {number} */ e, /** @type {number} */ t, n, r, /** @type {readonly number[]} */ a = [], o = []) => {
  const i = Qa(e);
  const s = Fx(n, r, a, o);
  if (!s.length) return e;
  return Zs(__xenStepGridFrequency(i, t, s));
};

/* ============================================================================
 * 3. Waveshaper Transfer Curves (`RP`, `Tx`)
 * ========================================================================== */

/** Normalized soft-clipper curve: `tanh(n * x) / tanh(n)` over 2048 samples. */
const RP = (e = 1.6) => __XenTs_fxCurvesAndAudioTaps.makeSoftClipperCurve(e);

/** Harmonic sine wavefolder curve over 4096 samples. */
const Tx = (e = 0.35) => __XenTs_fxCurvesAndAudioTaps.makeHarmonicWavefolderCurve(e);

/* ============================================================================
 * 4. Live Room Control-Rate Audio FX Scheduler (`dZ`) & Lifecycle Hook (`mZ`)
 * ========================================================================== */

/**
 * Builds the 8 periodic control-rate FX tasks driven by the unified scheduler (`EY`).
 * Each task cleanly zeroes sends when disabled (`gd`), wakes active sends (`Ym`), and
 * throttles React HUD monitor snapshots to ~3 Hz (320–360 ms).
 */
/** The effects of the Live Room, retuned a few times per second.
    @param {Xen.Ref<Xen.Props<'nParamsUI'> & import('../../ts/live/masterBus').RunningEffectRefs & import('../../ts/live/masterBus').CollectiveMemoryRefs>} eRef
    @returns {{ id: string; intervalMs: number; run(clock: { audioNow: number; perfNow: number }): void }[]} */
function dZ(eRef) {
  let t = 0; // collective-memory HUD throttle timestamp
  let n = 0; // psychedelic-spiral HUD throttle timestamp
  let r = 0; // schwarmdeuter HUD throttle timestamp
  let a = 0; // myzel-post-fx HUD throttle timestamp
  let o = 0; // live-mastering HUD throttle timestamp
  let i = null; // last bypassed live-mastering instance

  return [
    {
      id: "collective-memory",
      intervalMs: 180,
      run: ({ audioNow: s, perfNow: l }) => {
        const e = eRef.current;
        const c = e.collectiveFxRef.current;
        if (!Od(e.collectiveMemoryEnabled, e.collectiveMemoryUi)) {
          gd(c, () => {
            for (const y of Object.values(c)) {
              if (y) gd(y, () => y.setSendLevel(0));
            }
            e.collectiveMemorySummaryRef.current = null;
            e.setCollectiveMemoryMonitor(null);
          });
          return;
        }
        Ym(c);
        const p = [];
        for (const [y, x] of Object.entries(c)) {
          if (!x) continue;
          const A = e.collectiveMemoryUi[y];
          if (!Ap(e.collectiveMemoryEnabled, A)) {
            gd(x, () => x.setSendLevel(0));
            continue;
          }
          Ym(x);
          x.setSendLevel(A.send);
          x.setWet(A.wet);
          p.push(x);
        }
        const f = e.finalMixProbeRef.current;
        if (!f) return;
        const b = qz(f, s);
        GY(e.collectiveMemoryFramesRef.current, b, e.collectiveMemoryWindowRef.current);
        const g = HY(e.collectiveMemoryFramesRef.current, e.collectiveMemoryWindowRef.current);
        e.collectiveMemorySummaryRef.current = g;
        p.forEach((y) => y.updateFromMemory(g, s));
        if (l - t > 360) {
          t = l;
          e.setCollectiveMemoryMonitor(g);
        }
      },
    },
    {
      id: "psychedelic-spiral",
      intervalMs: 66,
      run: ({ audioNow: s, perfNow: l }) => {
        const e = eRef.current;
        const c = e.psychedelicSpiralRef.current;
        if (!c) return;
        if (!Od(e.psychedelicSpiralEnabled, e.psychedelicSpiralUi)) {
          gd(c, () => g1(e.psychedelicSpiralSendsRef.current, s));
          return;
        }
        Ym(c);
        const d = e.myceliumSnapshotRef.current;
        const p = e.room3TimbreStateRef.current;
        const f = clampNum(e.psychedelicSpiralFollow, 0, 1);
        const b = {
          enabled: e.psychedelicSpiralEnabled,
          drive: clampNum(e.psychedelicSpiralUi.drive + f * (p.saturationPre * 0.26 + d.maxEnergy * 0.18), 0, 1),
          color: clampNum(e.psychedelicSpiralUi.color + f * (p.air * 0.16 + d.constellationBrightness * 0.22), 0, 1),
          motion: clampNum(
            e.psychedelicSpiralUi.motion + f * (d.constellationFlux * 0.28 + (1 - p.driftCoherence) * 0.24),
            0,
            1
          ),
          feedback: clampNum(
            e.psychedelicSpiralUi.feedback + f * (d.constellationTension * 0.2 + p.inharmonicity * 0.18),
            0,
            1
          ),
          bloom: clampNum(e.psychedelicSpiralUi.bloom + f * (p.resonanceFocus * 0.22 + p.bodyMix * 0.18), 0, 1),
          mix: clampNum(e.psychedelicSpiralUi.mix, 0, 1),
          stereoWidth: clampNum(
            e.psychedelicSpiralUi.stereoWidth + f * (p.partialGroups.shimmer * 0.08 + d.constellationFlux * 0.08),
            0,
            1
          ),
          outputGain: clampNum(e.psychedelicSpiralUi.outputGain, 0, 1.5),
        };
        c.setOptions(b);
        const g = {
          drone: e.psychedelicSpiralUi.drone,
          particles: e.psychedelicSpiralUi.particles,
          waves: e.psychedelicSpiralUi.waves,
          myzel: e.psychedelicSpiralUi.myzel,
        };
        Object.keys(g).forEach((y) => {
          const x = e.psychedelicSpiralSendsRef.current[y];
          if (!x) return;
          const A = g[y];
          wb(x, e.psychedelicSpiralEnabled && A.enabled ? A.send : 0, s);
        });
        if (l - n > 320) {
          n = l;
          e.setPsychedelicSpiralMonitor({
            drive: b.drive,
            color: b.color,
            motion: b.motion,
            feedback: b.feedback,
            bloom: b.bloom,
            mix: b.mix,
            width: b.stereoWidth,
          });
        }
      },
    },
    {
      id: "transient-drive",
      intervalMs: 74,
      run: ({ audioNow: s }) => {
        const e = eRef.current;
        const l = e.transientDriveFxRef.current;
        if (!l) return;
        if (!Od(!!e.nParamsUI.droneDriveOn, e.transientDriveUi)) {
          gd(l, () => {
            g1(e.transientDriveSendsRef.current, s);
            Xz(l, s);
          });
          return;
        }
        Ym(l);
        const c = e.myceliumSnapshotRef.current;
        const d = e.room3TimbreStateRef.current;
        sJ(l, s, {
          enabled: !!e.nParamsUI.droneDriveOn,
          amount: e.nParamsUI.droneDriveAmount ?? 0.36,
          tone: e.nParamsUI.droneDriveTone ?? 0.56,
          mix: clampNum((e.nParamsUI.droneDriveMix ?? 0.48) * 0.9, 0, 1),
          output: e.nParamsUI.droneDriveOutput ?? 0.9,
          myzelGate: e.myzelEnabled ? e.myzelGateRef.current : 0,
          shimmer: e.myzelEnabled ? (e.myzelLayerModRef.current?.shimmer ?? 0) : 0,
          bodyCoupling: e.room3BodyEnabled ? e.room3BodyControlsRef.current.coupling : 0,
          bodyFlux: e.room3BodyEnabled ? c.constellationFlux : 0,
          bodyTension: e.room3BodyEnabled ? c.constellationTension : 0,
          bodyRoughness: e.room3BodyEnabled ? e.room3BodyControlsRef.current.roughness : 0,
          resonanceFocus: e.room3BodyEnabled ? d.resonanceFocus : 0.5,
        });
        const p = {
          drone: e.transientDriveUi.drone,
          particles: e.transientDriveUi.particles,
          waves: e.transientDriveUi.waves,
          myzel: e.transientDriveUi.myzel,
        };
        Object.keys(p).forEach((f) => {
          const b = e.transientDriveSendsRef.current[f];
          if (!b) return;
          const g = p[f];
          wb(b, e.nParamsUI.droneDriveOn && g.enabled ? g.send : 0, s);
        });
      },
    },
    {
      id: "enter-psyfx",
      intervalMs: 72,
      run: ({ audioNow: s }) => {
        const e = eRef.current;
        const l = e.enterHoldPsyFxRef.current;
        if (!l) return;
        if (!e.enterHoldPsyFxEnabled) {
          gd(l, () => {
            l.setOptions({ ...e.enterHoldPsyFxUi, enabled: !1, bpm: e.nexusParamsRef.current.quantizeBpm }, s);
            g1(e.enterHoldPsyFxSendsRef.current, s);
          });
          return;
        }
        Ym(l);
        l.setOptions(
          {
            enabled: e.enterHoldPsyFxEnabled,
            bpm: Math.max(40, __XenLiveTempo.bpmNow(e.nexusParamsRef.current.quantizeBpm)),
            depth: e.enterHoldPsyFxUi.depth,
            color: e.enterHoldPsyFxUi.color,
            flicker: e.enterHoldPsyFxUi.flicker,
            mix: e.enterHoldPsyFxUi.mix,
            bassMotion: e.enterHoldPsyFxUi.bassMotion,
            outputGain: e.enterHoldPsyFxUi.outputGain,
          },
          s
        );
        if (e.enterHoldPsyFxSendsRef.current.waves) {
          wb(e.enterHoldPsyFxSendsRef.current.waves, e.enterHoldPsyFxEnabled ? e.enterHoldPsyFxUi.waveSend : 0, s);
        }
        if (e.enterHoldPsyFxSendsRef.current.bass) {
          wb(
            e.enterHoldPsyFxSendsRef.current.bass,
            e.enterHoldPsyFxEnabled && e.enterHoldPsyFxUi.bassLink ? e.enterHoldPsyFxUi.bassSend : 0,
            s
          );
        }
      },
    },
    {
      id: "schwarmdeuter",
      get intervalMs() {
        return clampNum(eRef.current.schwarmUi.updateMs, 80, 260);
      },
      run: ({ audioNow: s, perfNow: l }) => {
        const e = eRef.current;
        const c = e.schwarmdeuterRef.current;
        if (!c) return;
        if (!Od(e.schwarmEnabled, e.schwarmUi)) {
          gd(c, () => {
            g1(e.schwarmdeuterSendsRef.current, s);
            c.setParams({ bypass: !0 });
            e.setSchwarmMonitor(null);
          });
          return;
        }
        Ym(c);
        const d = {
          drone: e.schwarmUi.drone,
          particles: e.schwarmUi.particles,
          waves: e.schwarmUi.waves,
          myzel: e.schwarmUi.myzel,
        };
        const p = e.schwarmEnabled && Object.values(d).some((g) => g.enabled && g.send > 0.002);
        Object.keys(d).forEach((g) => {
          const y = e.schwarmdeuterSendsRef.current[g];
          if (!y) return;
          const x = d[g];
          wb(y, p && x.enabled ? x.send : 0, s);
        });
        c.setParams({
          amount: e.schwarmUi.amount,
          interpretiveBias: e.schwarmUi.interpretiveBias,
          sensitivity: e.schwarmUi.sensitivity,
          memorySeconds: e.schwarmUi.memorySeconds,
          densityBias: e.schwarmUi.densityBias,
          weave: e.schwarmUi.weave,
          material: e.schwarmUi.material,
          pitchEntropyMode: e.schwarmUi.pitchEntropyMode ?? "chromatic12",
          bypass: !p,
        });
        const f = e.collectSchwarmSnapshots();
        const b = c.update({
          time: s,
          dt: Math.max(1 / 120, clampNum(e.schwarmUi.updateMs, 80, 260) / 1e3),
          bounds: { width: vr, height: ir },
          particles: f,
        });
        if (l - r > 320) {
          r = l;
          e.setSchwarmMonitor(b);
        }
      },
    },
    {
      id: "myzel-post-fx",
      intervalMs: 78,
      run: ({ audioNow: s, perfNow: l }) => {
        const e = eRef.current;
        const c = e.myzelPostFxRouterRef.current;
        if (!c) return;
        if (!e.myzelEnabled || !e.myzelPostFxEnabled || e.myzelPostFxParallel <= 0.002) {
          gd(c, () => e.setMyzelPostFxMonitor({ ...nJ(c, s) }));
          return;
        }
        Ym(c);
        const d = {
          particles: clampNum(e.nParamsUI.particleVolume / Math.max(0.001, hF), 0, 1),
          drone: clampNum(e.droneVolume, 0, 1),
          waves: e.waveSoundEnabled ? clampNum(e.waveSoundVolume * 2.4, 0, 1) : 0,
          myzel: e.myzelEnabled
            ? clampNum(
                e.myzelInterpreterMixRef.current.hybridBlend * 0.35 +
                  e.myzelInterpreterMixRef.current.weaveBlend * 0.25 +
                  e.myzelInterpreterMixRef.current.driveAmount * 0.25 +
                  (e.myzelLayerModRef.current?.shimmer ?? 0) * 0.15,
                0,
                1
              )
            : 0,
          forge: e.nParamsUI.materialLoopActive ? clampNum(e.nParamsUI.materialLoopVolume * 2.4, 0, 1) : 0,
        };
        const p = rJ(
          c,
          {
            enabled: e.myzelPostFxEnabled,
            focusGroup: e.myzelPostFxGroup,
            depth: e.myzelPostFxDepth,
            parallel: e.myzelPostFxParallel,
            sourceLevels: d,
            liveMasterShares: {
              main: e.liveMasterMonitor.main,
              drone: e.liveMasterMonitor.drone,
              rhythm: e.liveMasterMonitor.rhythm,
              space: e.liveMasterMonitor.space,
            },
          },
          s
        );
        if (l - a > 320) {
          a = l;
          e.setMyzelPostFxMonitor({ ...p });
        }
      },
    },
    {
      id: "live-mastering",
      intervalMs: 84,
      run: ({ audioNow: s, perfNow: l }) => {
        const e = eRef.current;
        const c = e.liveMasteringRef.current;
        if (!c) {
          i = null;
          return;
        }
        if (!e.liveMasteringEnabled) {
          if (i !== c) {
            const p = XY(c, s);
            e.finalOutputTrimRef.current?.gain.setTargetAtTime(1, s, 0.08);
            e.setLiveMasterMonitor({ ...p });
            i = c;
          }
          return;
        }
        i = null;
        const d = YY(
          c,
          {
            strength: e.liveMasteringStrength,
            glue: e.liveMasteringGlue,
            air: e.liveMasteringAir,
          },
          s
        );
        e.finalOutputTrimRef.current?.gain.setTargetAtTime(d.trim, s, 0.18);
        if (l - o > 320) {
          o = l;
          e.setLiveMasterMonitor({ ...d });
        }
      },
    },
    {
      id: "audio-tap-monitor",
      intervalMs: 128,
      run: ({ audioNow: s }) => {
        const e = eRef.current;
        if (
          e.preFxTapAnalyserRef.current ||
          e.postFxTapAnalyserRef.current ||
          e.monitorTapAnalyserRef.current
        ) {
          e.recordAudioTapSnapshot(s);
        }
      },
    },
  ];
}

/** React hook wiring FX subgraphs, idle release timers (400 ms), and the control scheduler.
    @param {Xen.Props<'nParamsUI'> & import('../../ts/live/masterBus').RunningEffectRefs & import('../../ts/live/masterBus').CollectiveMemoryRefs} e */
function mZ(e) {
  const liveE = P.useRef(e);
  liveE.current = e;
  const masterRoute = P.useRef(e.getLiveMasterBus);
  masterRoute.current = e.getLiveMasterBus;

  P.useEffect(
    () => __XenOneShotLivePort.attach(e.audioCtx, (ctx) => masterRoute.current(ctx, "main")),
    [e.audioCtx]
  );

  P.useEffect(() => {
    const { audioCtx: t } = e;
    if (!t) return;
    e.ensureFinalMixBus(t);
    e.ensureCollectiveMemoryFx(t);
    e.ensureTransientDriveDevice(t);
    if (e.enterHoldPsyFxEnabled) e.ensureEnterHoldPsyFxDevice(t);
    e.ensureSchwarmdeuterDevice(t);
    e.ensurePsychedelicSpiralDevice(t);
    e.ensureMyzelPostFxRouter(t);
    e.collectiveMemoryWindowRef.current = e.collectiveMemoryWindow;
  }, [
    e.audioCtx,
    e.collectiveMemoryEnabled,
    e.collectiveMemoryWindow,
    e.collectiveMemoryUi,
    e.psychedelicSpiralEnabled,
    e.psychedelicSpiralFollow,
    e.psychedelicSpiralUi,
    e.transientDriveUi,
    e.enterHoldPsyFxEnabled,
    e.enterHoldPsyFxUi,
    e.nParamsUI.droneDriveOn,
    e.nParamsUI.droneDriveAmount,
    e.nParamsUI.droneDriveTone,
    e.nParamsUI.droneDriveMix,
    e.nParamsUI.droneDriveOutput,
    e.myzelEnabled,
    e.room3BodyEnabled,
    e.myzelPostFxEnabled,
    e.myzelPostFxGroup,
    e.myzelPostFxDepth,
    e.myzelPostFxParallel,
    e.droneVolume,
    e.waveSoundEnabled,
    e.waveSoundVolume,
    e.nParamsUI.materialLoopActive,
    e.nParamsUI.materialLoopVolume,
    e.nParamsUI.particleVolume,
    e.liveMasteringEnabled,
    e.liveMasteringStrength,
    e.liveMasteringGlue,
    e.liveMasteringAir,
    e.schwarmEnabled,
    e.schwarmUi,
  ]);

  P.useEffect(
    () => () => {
      e.releaseCollectiveMemoryFx();
      e.releasePsychedelicSpiralDevice();
      e.releaseEnterHoldPsyFxDevice();
      e.releaseSchwarmdeuterDevice();
    },
    [e.audioCtx]
  );

  P.useEffect(() => {
    if (!e.audioCtx || Od(e.collectiveMemoryEnabled, e.collectiveMemoryUi)) return;
    const timer = setTimeout(() => e.releaseCollectiveMemoryFx(), 400);
    return () => clearTimeout(timer);
  }, [e.audioCtx, e.collectiveMemoryEnabled, e.collectiveMemoryUi]);

  P.useEffect(() => {
    if (!e.audioCtx || Od(e.psychedelicSpiralEnabled, e.psychedelicSpiralUi)) return;
    const timer = setTimeout(() => e.releasePsychedelicSpiralDevice(), 400);
    return () => clearTimeout(timer);
  }, [e.audioCtx, e.psychedelicSpiralEnabled, e.psychedelicSpiralUi]);

  P.useEffect(() => {
    if (!e.audioCtx || e.enterHoldPsyFxEnabled) return;
    const timer = setTimeout(() => e.releaseEnterHoldPsyFxDevice(), 400);
    return () => clearTimeout(timer);
  }, [e.audioCtx, e.enterHoldPsyFxEnabled]);

  P.useEffect(() => {
    if (!e.audioCtx || Od(e.schwarmEnabled, e.schwarmUi)) return;
    const timer = setTimeout(() => e.releaseSchwarmdeuterDevice(), 400);
    return () => clearTimeout(timer);
  }, [e.audioCtx, e.schwarmEnabled, e.schwarmUi]);

  P.useEffect(() => {
    const t = e.audioCtx;
    if (!t) return;
    const n = EY({
      getAudioNow: () => t.currentTime,
      shouldRun: () => t.state === "running",
      onMetrics: (r) => {
        liveE.current.setControlPerfMonitor(r);
      },
      tasks: dZ(liveE),
    });
    n.start();
    return () => {
      n.stop();
    };
  }, [e.audioCtx]);
}

/* ============================================================================
 * 5. Audio Tap Peak/RMS Forensics & Spatial FX Topologies (`vZ`, `xZ`)
 * ========================================================================== */

const pZ = (e, t) => __XenTs_fxCurvesAndAudioTaps.analyseTapMeter(e, t);

const hZ = (/** @type {import('../../ts/runtime/fxCurvesAndAudioTaps').AudioTapPoint} */ e, /** @type {AnalyserNode | null} */ t, n, /** @type {number} */ r, a) => __XenTs_fxCurvesAndAudioTaps.createAudioTapSnapshot(e, t, n, r, a);

const fZ = (e, /** @type {import('../../ts/runtime/fxCurvesAndAudioTaps').AudioTapSnapshot} */ t, n = 24) => __XenTs_fxCurvesAndAudioTaps.pushAudioTapSnapshot(e, t, n);

const gZ = (e) => __XenTs_fxCurvesAndAudioTaps.latestTapSnapshotsByPoint(e);

/** Compares pre-FX, post-FX, and monitor taps to localize headroom bottlenecks. */
const vj = (e) => __XenTs_fxCurvesAndAudioTaps.diagnoseAudioTapBottleneck(e);

const bZ = __XenTs_fxCurvesAndAudioTaps.DEFAULT_PSYCHEDELIC_SPIRAL_PARAMS;

const Mn = (/** @type {AudioParam} */ e, /** @type {number} */ t, /** @type {BaseAudioContext} */ n, r = 0.03) => {
  Io(e, t, n.currentTime, r, !0);
};

/** Asymmetric cubic-tanh + sine wavefolder transfer curve for PsychedelicSpiral (`vZ`). */
const yZ = (/** @type {number} */ e, /** @type {number} */ t, n = 4096) => __XenTs_fxCurvesAndAudioTaps.makePsychedelicSpiralCurve(e, t, n);

const SZ = (e = 2048) => __XenTs_fxCurvesAndAudioTaps.makeSpiralOutputClipperCurve(e);

/** Builds a cascaded chain of `t` all-pass BiquadFilters (`Q = 0.9`). */
const E5 = (/** @type {BaseAudioContext} */ e, /** @type {number} */ t) => {
  const n = Array.from({ length: t }, () => {
    const r = e.createBiquadFilter();
    r.type = "allpass";
    r.Q.value = 0.9;
    return r;
  });
  for (let r = 0; r < n.length - 1; r += 1) n[r].connect(n[r + 1]);
  return { input: n[0], output: n[n.length - 1], filters: n };
};

/**
 * PsychedelicSpiral Stereo FX Processor:
 *   Input -> Dry/Wet equal-power split (cos/sin)
 *   Wet -> HPF -> High-Shelf Tilt -> Drive -> 4× Oversampled Wavefolder -> DC Block
 *       -> Stereo Dual 4-Stage Modulated All-Pass Chains (L/R)
 *       -> Parallel Direct + Cross-Feedback Filtered Delay + Shimmer High-Pass Delay
 *       -> M/S Stereo Width Matrix -> DynamicsCompressor -> LPF -> Presence -> Soft Clipper -> Trim
 *   Modulated by 3 free-running LFOs (slow sine, fast triangle, ultra-slow drift sine).
 */
class vZ {
  context;
  input;
  output;
  dryGain;
  wetGain;
  wetInput;
  wetCore;
  preHighpass;
  preTilt;
  driveGain;
  wavefolder;
  dcBlock;
  leftChain;
  rightChain;
  leftDirectGain;
  rightDirectGain;
  leftDelayInput;
  rightDelayInput;
  leftDelay;
  rightDelay;
  leftDelayGain;
  rightDelayGain;
  leftFeedbackHP;
  rightFeedbackHP;
  leftFeedbackLP;
  rightFeedbackLP;
  leftCrossFeedback;
  rightCrossFeedback;
  leftSelfFeedback;
  rightSelfFeedback;
  leftShimmerHP;
  rightShimmerHP;
  leftShimmerDelay;
  rightShimmerDelay;
  leftShimmerGain;
  rightShimmerGain;
  leftBus;
  rightBus;
  leftToLeft;
  leftToRight;
  rightToLeft;
  rightToRight;
  stereoMerge;
  postCompressor;
  postLowpass;
  postPresence;
  postClipper;
  outputTrim;
  lfoSlow;
  lfoFast;
  lfoDrift;
  slowDepths;
  fastDepths;
  driftDepths;
  delayLfoDepthL;
  delayLfoDepthR;
  shimmerLfoDepthL;
  shimmerLfoDepthR;
  options;
  destroyed = !1;
  wavefolderDrive;
  wavefolderColor;

  constructor(/** @type {BaseAudioContext} */ t, n = {}) {
    this.context = t;
    this.options = { ...bZ, ...n };
    this.input = t.createGain();
    this.output = t.createGain();
    this.dryGain = t.createGain();
    this.wetGain = t.createGain();
    this.wetInput = t.createGain();
    this.wetCore = t.createGain();

    this.preHighpass = t.createBiquadFilter();
    this.preHighpass.type = "highpass";
    this.preTilt = t.createBiquadFilter();
    this.preTilt.type = "highshelf";
    this.driveGain = t.createGain();
    this.wavefolder = t.createWaveShaper();
    this.wavefolder.oversample = globalThis.__xenOS?.(this.wavefolder, "4x") ?? "4x";
    this.dcBlock = t.createBiquadFilter();
    this.dcBlock.type = "highpass";

    this.leftChain = E5(t, 4);
    this.rightChain = E5(t, 4);
    this.leftDirectGain = t.createGain();
    this.rightDirectGain = t.createGain();
    this.leftDelayInput = t.createGain();
    this.rightDelayInput = t.createGain();
    this.leftDelay = t.createDelay(1.5);
    this.rightDelay = t.createDelay(1.5);
    this.leftDelayGain = t.createGain();
    this.rightDelayGain = t.createGain();

    this.leftFeedbackHP = t.createBiquadFilter();
    this.leftFeedbackHP.type = "highpass";
    this.rightFeedbackHP = t.createBiquadFilter();
    this.rightFeedbackHP.type = "highpass";
    this.leftFeedbackLP = t.createBiquadFilter();
    this.leftFeedbackLP.type = "lowpass";
    this.rightFeedbackLP = t.createBiquadFilter();
    this.rightFeedbackLP.type = "lowpass";
    this.leftCrossFeedback = t.createGain();
    this.rightCrossFeedback = t.createGain();
    this.leftSelfFeedback = t.createGain();
    this.rightSelfFeedback = t.createGain();

    this.leftShimmerHP = t.createBiquadFilter();
    this.leftShimmerHP.type = "highpass";
    this.rightShimmerHP = t.createBiquadFilter();
    this.rightShimmerHP.type = "highpass";
    this.leftShimmerDelay = t.createDelay(0.3);
    this.rightShimmerDelay = t.createDelay(0.3);
    this.leftShimmerGain = t.createGain();
    this.rightShimmerGain = t.createGain();

    this.leftBus = t.createGain();
    this.rightBus = t.createGain();
    this.leftToLeft = t.createGain();
    this.leftToRight = t.createGain();
    this.rightToLeft = t.createGain();
    this.rightToRight = t.createGain();
    this.stereoMerge = t.createChannelMerger(2);

    this.postCompressor = t.createDynamicsCompressor();
    this.postLowpass = t.createBiquadFilter();
    this.postLowpass.type = "lowpass";
    this.postPresence = t.createBiquadFilter();
    this.postPresence.type = "peaking";
    this.postClipper = t.createWaveShaper();
    this.postClipper.curve = SZ();
    this.postClipper.oversample = globalThis.__xenOS?.(this.postClipper, "4x") ?? "4x";
    this.outputTrim = t.createGain();

    this.lfoSlow = t.createOscillator();
    this.lfoSlow.type = "sine";
    this.lfoFast = t.createOscillator();
    this.lfoFast.type = "triangle";
    this.lfoDrift = t.createOscillator();
    this.lfoDrift.type = "sine";

    this.slowDepths = Array.from({ length: 8 }, () => t.createGain());
    this.fastDepths = Array.from({ length: 8 }, () => t.createGain());
    this.driftDepths = Array.from({ length: 8 }, () => t.createGain());
    this.delayLfoDepthL = t.createGain();
    this.delayLfoDepthR = t.createGain();
    this.shimmerLfoDepthL = t.createGain();
    this.shimmerLfoDepthR = t.createGain();

    this.buildGraph();
    this.startLfos();
    this.applyAllOptions(!0);
  }

  buildGraph() {
    // Dry + Wet input saturation path
    this.input.connect(this.dryGain);
    this.dryGain.connect(this.output);
    this.input.connect(this.wetInput);
    this.wetInput.connect(this.preHighpass);
    this.preHighpass.connect(this.preTilt);
    this.preTilt.connect(this.driveGain);
    this.driveGain.connect(this.wavefolder);
    this.wavefolder.connect(this.dcBlock);
    this.dcBlock.connect(this.wetCore);

    // Dual 4-stage all-pass phaser chains + direct taps
    this.wetCore.connect(this.leftChain.input);
    this.wetCore.connect(this.rightChain.input);
    this.leftChain.output.connect(this.leftDirectGain);
    this.leftDirectGain.connect(this.leftBus);
    this.rightChain.output.connect(this.rightDirectGain);
    this.rightDirectGain.connect(this.rightBus);

    // Stereo cross-feedback delay network
    this.leftChain.output.connect(this.leftDelayInput);
    this.rightChain.output.connect(this.rightDelayInput);
    this.leftDelayInput.connect(this.leftDelay);
    this.rightDelayInput.connect(this.rightDelay);
    this.leftDelay.connect(this.leftDelayGain);
    this.leftDelayGain.connect(this.leftBus);
    this.rightDelay.connect(this.rightDelayGain);
    this.rightDelayGain.connect(this.rightBus);

    this.leftDelay.connect(this.leftFeedbackHP);
    this.leftFeedbackHP.connect(this.leftFeedbackLP);
    this.leftFeedbackLP.connect(this.leftCrossFeedback);
    this.leftFeedbackLP.connect(this.leftSelfFeedback);
    this.leftCrossFeedback.connect(this.rightDelayInput);
    this.leftSelfFeedback.connect(this.leftDelayInput);

    this.rightDelay.connect(this.rightFeedbackHP);
    this.rightFeedbackHP.connect(this.rightFeedbackLP);
    this.rightFeedbackLP.connect(this.rightCrossFeedback);
    this.rightFeedbackLP.connect(this.rightSelfFeedback);
    this.rightCrossFeedback.connect(this.leftDelayInput);
    this.rightSelfFeedback.connect(this.rightDelayInput);

    // High-pass shimmer side-taps
    this.leftChain.output.connect(this.leftShimmerHP);
    this.leftShimmerHP.connect(this.leftShimmerDelay);
    this.leftShimmerDelay.connect(this.leftShimmerGain);
    this.leftShimmerGain.connect(this.leftBus);
    this.rightChain.output.connect(this.rightShimmerHP);
    this.rightShimmerHP.connect(this.rightShimmerDelay);
    this.rightShimmerDelay.connect(this.rightShimmerGain);
    this.rightShimmerGain.connect(this.rightBus);

    // Stereo width matrix -> mastering chain -> output
    this.leftBus.connect(this.leftToLeft);
    this.leftBus.connect(this.leftToRight);
    this.rightBus.connect(this.rightToLeft);
    this.rightBus.connect(this.rightToRight);
    this.leftToLeft.connect(this.stereoMerge, 0, 0);
    this.rightToLeft.connect(this.stereoMerge, 0, 0);
    this.leftToRight.connect(this.stereoMerge, 0, 1);
    this.rightToRight.connect(this.stereoMerge, 0, 1);

    this.stereoMerge.connect(this.postCompressor);
    this.postCompressor.connect(this.postLowpass);
    this.postLowpass.connect(this.postPresence);
    this.postPresence.connect(this.postClipper);
    this.postClipper.connect(this.outputTrim);
    this.outputTrim.connect(this.wetGain);
    this.wetGain.connect(this.output);

    // LFO modulation matrix to all 8 all-pass frequencies + delay/shimmer times
    const t = this.leftChain.filters.map((a) => a.frequency);
    const n = this.rightChain.filters.map((a) => a.frequency);
    [...t, ...n].forEach((a, o) => {
      this.lfoSlow.connect(this.slowDepths[o]);
      this.slowDepths[o].connect(a);
      this.lfoFast.connect(this.fastDepths[o]);
      this.fastDepths[o].connect(a);
      this.lfoDrift.connect(this.driftDepths[o]);
      this.driftDepths[o].connect(a);
    });
    this.lfoSlow.connect(this.delayLfoDepthL);
    this.delayLfoDepthL.connect(this.leftDelay.delayTime);
    this.lfoFast.connect(this.delayLfoDepthR);
    this.delayLfoDepthR.connect(this.rightDelay.delayTime);
    this.lfoDrift.connect(this.shimmerLfoDepthL);
    this.shimmerLfoDepthL.connect(this.leftShimmerDelay.delayTime);
    this.lfoSlow.connect(this.shimmerLfoDepthR);
    this.shimmerLfoDepthR.connect(this.rightShimmerDelay.delayTime);
  }

  startLfos() {
    this.lfoSlow.start();
    this.lfoFast.start();
    this.lfoDrift.start();
  }

  applyAllOptions(t = !1) {
    const n = this.context;
    const r = this.options;
    if (t || this.wavefolderDrive !== r.drive || this.wavefolderColor !== r.color) {
      this.wavefolder.curve = yZ(r.drive, r.color);
      this.wavefolderDrive = r.drive;
      this.wavefolderColor = r.color;
    }

    const a = r.enabled ? Math.cos(r.mix * Math.PI * 0.5) : 1;
    const o = r.enabled ? Math.sin(r.mix * Math.PI * 0.5) : 0;
    Mn(this.dryGain.gain, a, n, t ? 0.001 : 0.03);
    Mn(this.wetGain.gain, o, n, t ? 0.001 : 0.03);
    Mn(this.preHighpass.frequency, lerpNum(40, 280, r.color * r.drive), n);
    Mn(this.preTilt.gain, lerpNum(-3, 9, r.color), n);
    Mn(this.driveGain.gain, lerpNum(1.2, 11.5, r.drive), n);
    Mn(this.dcBlock.frequency, 22, n, t ? 0.001 : 0.05);

    const i = [300, 540, 920, 1480].map((y, x) => y * (1 + r.color * 0.9 + x * 0.05));
    const s = [360, 620, 1020, 1640].map((y, x) => y * (1 + r.color * 0.82 + x * 0.04));
    this.leftChain.filters.forEach((y, x) => {
      Mn(y.frequency, i[x], n);
      Mn(y.Q, lerpNum(0.65, 1.45, r.color), n);
    });
    this.rightChain.filters.forEach((y, x) => {
      Mn(y.frequency, s[x], n);
      Mn(y.Q, lerpNum(0.7, 1.5, r.color), n);
    });

    const l = r.motion;
    o2(this.lfoSlow.frequency, lerpNum(0.05, 0.34, l), n.currentTime);
    o2(this.lfoFast.frequency, lerpNum(0.11, 1.35, l), n.currentTime);
    o2(this.lfoDrift.frequency, lerpNum(0.017, 0.12, l), n.currentTime);

    const c = [1, -1, 0.6, -0.45, -1, 1, -0.58, 0.42];
    this.slowDepths.forEach((y, x) => Mn(y.gain, lerpNum(18, 650, l) * c[x], n));
    this.fastDepths.forEach((y, x) => Mn(y.gain, lerpNum(6, 210, l) * -c[x] * 0.52, n));
    this.driftDepths.forEach((y, x) => Mn(y.gain, lerpNum(2, 85, l) * (x % 2 === 0 ? 1 : -1), n));

    const d = r.bloom;
    Mn(this.leftDirectGain.gain, lerpNum(0.95, 0.55, d), n);
    Mn(this.rightDirectGain.gain, lerpNum(0.95, 0.55, d), n);
    Mn(this.leftDelayInput.gain, lerpNum(0.22, 0.8, d), n);
    Mn(this.rightDelayInput.gain, lerpNum(0.22, 0.8, d), n);
    Mn(this.leftDelay.delayTime, lerpNum(0.09, 0.36, d), n);
    Mn(this.rightDelay.delayTime, lerpNum(0.12, 0.42, d), n);
    Mn(this.leftDelayGain.gain, lerpNum(0.18, 0.68, d), n);
    Mn(this.rightDelayGain.gain, lerpNum(0.18, 0.68, d), n);

    wo(this.leftFeedbackHP.frequency, lerpNum(220, 580, r.color), n.currentTime);
    wo(this.rightFeedbackHP.frequency, lerpNum(220, 580, r.color), n.currentTime);
    wo(this.leftFeedbackLP.frequency, lerpNum(2400, 9800, r.color), n.currentTime);
    wo(this.rightFeedbackLP.frequency, lerpNum(2400, 9800, r.color), n.currentTime);

    const p = r.feedback;
    Mn(this.leftCrossFeedback.gain, lerpNum(0.04, 0.58, p), n);
    Mn(this.rightCrossFeedback.gain, lerpNum(0.04, 0.58, p), n);
    Mn(this.leftSelfFeedback.gain, lerpNum(0.01, 0.24, p), n);
    Mn(this.rightSelfFeedback.gain, lerpNum(0.01, 0.24, p), n);

    wo(this.leftShimmerHP.frequency, lerpNum(1700, 5200, r.color), n.currentTime);
    wo(this.rightShimmerHP.frequency, lerpNum(1700, 5200, r.color), n.currentTime);
    Mn(this.leftShimmerDelay.delayTime, lerpNum(0.018, 0.09, d), n);
    Mn(this.rightShimmerDelay.delayTime, lerpNum(0.023, 0.11, d), n);
    Mn(this.leftShimmerGain.gain, lerpNum(0.02, 0.22, d * r.color), n);
    Mn(this.rightShimmerGain.gain, lerpNum(0.02, 0.22, d * r.color), n);
    Mn(this.delayLfoDepthL.gain, lerpNum(8e-4, 0.012, l * d), n);
    Mn(this.delayLfoDepthR.gain, lerpNum(-0.001, -0.014, l * d), n);
    Mn(this.shimmerLfoDepthL.gain, lerpNum(2e-4, 0.0032, l * r.color), n);
    Mn(this.shimmerLfoDepthR.gain, lerpNum(-3e-4, -0.0042, l * r.color), n);

    const b = (1 - clampNum(r.stereoWidth, 0, 1)) * 0.5;
    Mn(this.leftToLeft.gain, 1 - b, n);
    Mn(this.rightToRight.gain, 1 - b, n);
    Mn(this.leftToRight.gain, b, n);
    Mn(this.rightToLeft.gain, b, n);

    wo(this.postCompressor.threshold, lerpNum(-21, -13, r.drive * 0.65 + d * 0.35), n.currentTime);
    wo(this.postCompressor.knee, 18, n.currentTime);
    wo(this.postCompressor.ratio, lerpNum(1.8, 3.1, d), n.currentTime);
    wo(this.postCompressor.attack, lerpNum(0.01, 0.04, d), n.currentTime);
    wo(this.postCompressor.release, lerpNum(0.12, 0.28, l), n.currentTime);
    wo(this.postLowpass.frequency, lerpNum(3600, 15e3, r.color), n.currentTime);
    wo(this.postPresence.frequency, lerpNum(1100, 3600, r.color), n.currentTime);
    wo(this.postPresence.Q, 0.8, n.currentTime);
    wo(this.postPresence.gain, lerpNum(0.5, 5, r.color * (1 - r.drive * 0.35)), n.currentTime);

    const g = 1 / lerpNum(1, 1.95, r.drive);
    Mn(this.outputTrim.gain, clampNum(r.outputGain * g, 0.25, 1.5), n);
  }

  setOptions(t) {
    if (this.destroyed) return;
    this.options = { ...this.options, ...t };
    this.options.drive = clampNum(this.options.drive, 0, 1);
    this.options.color = clampNum(this.options.color, 0, 1);
    this.options.motion = clampNum(this.options.motion, 0, 1);
    this.options.feedback = clampNum(this.options.feedback, 0, 1);
    this.options.bloom = clampNum(this.options.bloom, 0, 1);
    this.options.mix = clampNum(this.options.mix, 0, 1);
    this.options.stereoWidth = clampNum(this.options.stereoWidth, 0, 1);
    this.options.outputGain = clampNum(this.options.outputGain, 0, 1.5);
    this.applyAllOptions(!1);
  }

  getOptions() {
    return { ...this.options };
  }

  connect(/** @type {GainNode} */ t) {
    this.output.connect(t);
  }

  disconnect() {
    this.output.disconnect();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = !0;
    const t = this.context.currentTime;
    try {
      this.lfoSlow.stop(t + 0.01);
      this.lfoFast.stop(t + 0.01);
      this.lfoDrift.stop(t + 0.01);
    } catch {}
    this.disconnect();
    this.input.disconnect();
  }
}

const AZ = (/** @type {BaseAudioContext} */ e, /** @type {Partial<import('../../ts/live/masterGraph').SpiralSettings>} */ t = {}) => new vZ(e, t);

/**
 * EnterHoldPsyFx Dual-Lane Tempo-Synced Phaser + AM Tremolo:
 *   - Wave lane: HPF(180 Hz) -> BPF -> 3-stage feedback all-pass phaser -> AM gain
 *   - Bass lane: LPF(980 Hz) -> tanh drive -> BPF -> 2-stage feedback all-pass phaser -> AM gain
 */
const xZ = (/** @type {BaseAudioContext} */ e, /** @type {import('../../ts/live/masterGraph').HoldPhaserSettings & { destination: AudioNode }} */ t) => {
  const n = e.createGain(); // waveInput
  const r = e.createGain(); // bassInput
  const a = e.createGain(); // output
  const o = e.createBiquadFilter();
  const i = e.createBiquadFilter();
  const s = e.createBiquadFilter();
  const l = e.createBiquadFilter();
  const c = e.createWaveShaper();
  const d = e.createBiquadFilter();
  const p = e.createBiquadFilter();
  const f = e.createBiquadFilter();
  const b = e.createBiquadFilter();
  const g = e.createBiquadFilter();
  const y = e.createGain();
  const x = e.createGain();
  const A = e.createGain();
  const M = e.createGain();
  const v = e.createOscillator();
  const w = e.createGain();
  const R = e.createGain();
  const k = e.createGain();
  const I = e.createGain();
  const E = e.createGain();
  const F = e.createOscillator();
  const L = e.createGain();
  const B = e.createGain();

  a.gain.value = 0.85;
  n.gain.value = 0;
  r.gain.value = 0;
  o.type = "highpass";
  o.frequency.value = 180;
  o.Q.value = 0.6;
  i.type = "bandpass";
  i.frequency.value = 1200;
  i.Q.value = 0.75;
  s.type = "lowpass";
  s.frequency.value = 980;
  s.Q.value = 0.7;
  l.type = "bandpass";
  l.frequency.value = 420;
  l.Q.value = 1.2;

  [d, p, f, b, g].forEach((_) => {
    _.type = "allpass";
    _.Q.value = 0.75;
  });
  d.frequency.value = 480;
  p.frequency.value = 860;
  f.frequency.value = 1420;
  b.frequency.value = 170;
  g.frequency.value = 320;
  y.gain.value = 1e-4;
  x.gain.value = 1e-4;
  A.gain.value = 0.14;
  M.gain.value = 0.08;

  const O = new Float32Array(1024);
  for (let _ = 0; _ < O.length; _ += 1) {
    const G = (_ / (O.length - 1)) * 2 - 1;
    O[_] = Math.tanh(G * 1.8);
  }
  c.curve = O;
  c.oversample = globalThis.__xenOS?.(c, "4x") ?? "4x";

  // Wave lane wiring
  n.connect(o);
  o.connect(i);
  i.connect(d);
  d.connect(p);
  p.connect(f);
  f.connect(y);
  y.connect(a);
  f.connect(A);
  A.connect(d);

  // Bass lane wiring
  r.connect(s);
  s.connect(c);
  c.connect(l);
  l.connect(b);
  b.connect(g);
  g.connect(x);
  x.connect(a);
  g.connect(M);
  M.connect(b);

  // Phaser & AM tremolo LFO wiring
  v.type = "triangle";
  F.type = "sine";
  v.connect(w);
  v.connect(R);
  v.connect(k);
  v.connect(I);
  v.connect(E);
  w.connect(d.frequency);
  R.connect(p.frequency);
  k.connect(f.frequency);
  I.connect(b.frequency);
  E.connect(g.frequency);
  F.connect(L);
  F.connect(B);
  L.connect(y.gain);
  B.connect(x.gain);

  a.connect(t.destination);
  v.start();
  F.start();

  const T = (/** @type {import('../../ts/live/masterGraph').HoldPhaserSettings} */ _, G = e.currentTime) => {
    const j = !!_.enabled;
    const N = clampNumLo(_.bpm, 60, 220);
    const W = clampNumLo(_.depth, 0, 1);
    const V = clampNumLo(_.color, 0, 1);
    const U = clampNumLo(_.flicker, 0, 1);
    const H = clampNumLo(_.mix, 0, 1);
    const q = clampNumLo(_.bassMotion, 0, 1);
    const K = clampNumLo(_.outputGain, 0, 1.5);
    const Y = (N / 60) * 4 * (0.9 + U * 0.3);

    v.frequency.setTargetAtTime(j ? Y * 0.5 : 0.001, G, 0.08);
    F.frequency.setTargetAtTime(j ? Y : 0.001, G, 0.08);
    i.frequency.setTargetAtTime(700 + V * 2100, G, 0.1);
    i.Q.setTargetAtTime(0.6 + W * 1.8, G, 0.1);
    s.frequency.setTargetAtTime(520 + q * 1200, G, 0.1);
    l.frequency.setTargetAtTime(180 + V * 680 + q * 120, G, 0.1);
    l.Q.setTargetAtTime(0.9 + q * 1.8, G, 0.1);

    w.gain.setTargetAtTime(j ? 160 + W * 420 : 0, G, 0.1);
    R.gain.setTargetAtTime(j ? 220 + W * 680 : 0, G, 0.1);
    k.gain.setTargetAtTime(j ? 340 + W * 920 : 0, G, 0.1);
    I.gain.setTargetAtTime(j ? 90 + q * 180 : 0, G, 0.1);
    E.gain.setTargetAtTime(j ? 120 + q * 240 : 0, G, 0.1);

    const J = j ? 0.18 + H * 0.34 : 1e-4;
    const Z = j ? 0.08 + H * 0.18 : 1e-4;
    y.gain.setTargetAtTime(J, G, 0.08);
    x.gain.setTargetAtTime(Z, G, 0.08);
    L.gain.setTargetAtTime(j ? J * (0.35 + U * 0.4) : 0, G, 0.08);
    B.gain.setTargetAtTime(j ? Z * (0.18 + q * 0.24) : 0, G, 0.08);
    A.gain.setTargetAtTime(j ? 0.08 + W * 0.2 : 0, G, 0.1);
    M.gain.setTargetAtTime(j ? 0.04 + q * 0.1 : 0, G, 0.1);
    a.gain.setTargetAtTime(K, G, 0.1);
  };

  T(t, e.currentTime);
  return {
    waveInput: n,
    bassInput: r,
    output: a,
    setOptions: T,
    disconnect() {
      try {
        v.stop();
      } catch {}
      try {
        F.stop();
      } catch {}
      [n, r, a, o, i, s, l, c, d, p, f, b, g, y, x, A, M, v, F, w, R, k, I, E, L, B].forEach((_) => {
        try {
          _.disconnect();
        } catch {}
      });
    },
  };
};

/* ============================================================================
 * 6. Schwarmdeuter Particle-Swarm Psychoacoustic Analyzers
 * ========================================================================== */

/** @type {import('../../ts/live/swarmTimbre').SwarmSettings} */
const MZ = {
  amount: 0.62,
  interpretiveBias: 0.72,
  sensitivity: 0.68,
  memorySeconds: 1.6,
  material: "fungus",
  densityBias: 0.5,
  weave: 0.55,
  pitchEntropyMode: "chromatic12",
  bypass: !1,
};

/** @type {Record<import('../../ts/live/swarmTimbre').SwarmMaterialId, import('../../ts/live/swarmTimbre').SwarmMaterial>} */
const wZ = {
  glass: { resonanceQ: 16, resonanceSpread: 1.45, shimmerDrive: 1.55, brightness: 1.18, feedback: 0.34, stereoSpread: 0.92, undercurrent: 0.24 },
  metal: { resonanceQ: 12, resonanceSpread: 1.7, shimmerDrive: 1.85, brightness: 1.08, feedback: 0.42, stereoSpread: 0.84, undercurrent: 0.28 },
  resin: { resonanceQ: 10, resonanceSpread: 1.18, shimmerDrive: 1.06, brightness: 0.92, feedback: 0.3, stereoSpread: 0.68, undercurrent: 0.44 },
  fungus: { resonanceQ: 8, resonanceSpread: 1.24, shimmerDrive: 0.92, brightness: 0.88, feedback: 0.38, stereoSpread: 0.78, undercurrent: 0.6 },
  dust: { resonanceQ: 6, resonanceSpread: 1.1, shimmerDrive: 0.74, brightness: 0.78, feedback: 0.22, stereoSpread: 0.56, undercurrent: 0.18 },
  plasma: { resonanceQ: 14, resonanceSpread: 1.86, shimmerDrive: 2.15, brightness: 1.32, feedback: 0.48, stereoSpread: 1, undercurrent: 0.38 },
};

const Xs = 1e-6;
const RZ = { width: 1, height: 1 };
/** 12 Just-Intonation consonance reference ratios within one octave [1..2]. */
const CZ = [1, 16 / 15, 10 / 9, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 3 / 2, 8 / 5, 5 / 3, 15 / 8, 2];

const kZ = (/** @type {number} */ e) => e * e * (3 - 2 * e);
const F5 = (/** @type {number} */ e, /** @type {number} */ t) => 1 - Math.exp(-e / Math.max(Xs, t));
const Rd = (/** @type {number} */ e, /** @type {number} */ t) => Math.hypot(e, t);
const T5 = (/** @type {import('../../ts/live/swarmTimbre').SwarmParticle} */ e) => (e.energy !== void 0 ? Math.max(0, e.energy) : e.life !== void 0 ? Math.max(0.1, e.life) : 1);
const PZ = (/** @type {import('../../ts/live/swarmTimbre').SwarmParticle} */ e) => (e.freq && e.freq > 0 ? e.freq : e.ratio && e.ratio > 0 ? 220 * e.ratio : null);

/* F4.3.10: octave-periodic interval-diversity. No 12-EDO pitch-class bins;
   no allocations; cap to 48 particle pitches, avoiding quadratic growth. */
const __swarmPitchPhases = new Float64Array(48);

const __swarmContinuousPitchDiversity = (/** @type {number[]} */ frequencies) => {
  const n = Math.min(48, frequencies.length);
  let count = 0;
  let pairs = 0;
  let diversity = 0;
  for (let i = 0; i < n; i++) {
    const f = frequencies[i];
    if (!Number.isFinite(f) || f <= 0) {
      __swarmPitchPhases[i] = NaN;
      continue;
    }
    const p = Math.log2(f / 440);
    const pitch = p - Math.floor(p);
    __swarmPitchPhases[i] = pitch;
    count++;
    for (let j = 0; j < i; j++) {
      const phase = __swarmPitchPhases[j];
      if (!Number.isFinite(phase)) continue;
      const gap = Math.abs(pitch - phase);
      diversity += Math.min(1, Math.min(gap, 1 - gap) / (30 / 1200));
      pairs++;
    }
  }
  return count < 2 || pairs === 0 ? 0 : clampUnit(diversity / pairs);
};

/** Pitch-class Shannon entropy (normalized 12-EDO or continuous microtonal interval diversity). */
const IZ = (/** @type {number[]} */ e, mode = "chromatic12") => {
  if (mode === "microtonal") return __swarmContinuousPitchDiversity(e);
  if (e.length < 2) return 0;
  const t = new Array(12).fill(0);
  e.forEach((a) => {
    const o = 69 + 12 * Math.log2(a / 440);
    const i = ((Math.round(o) % 12) + 12) % 12;
    t[i] += 1;
  });
  const n = e.length;
  let r = 0;
  t.forEach((a) => {
    if (a <= 0) return;
    const o = a / n;
    r -= o * Math.log2(o);
  });
  return clampUnit(r / Math.log2(12));
};

/** Pairwise Just-Intonation consonance score across up to 18 active particle frequencies. */
const EZ = (/** @type {number[]} */ e) => {
  if (e.length < 2) return 0;
  const t = e.slice(0, 18);
  let n = 0;
  let r = 0;
  for (let a = 0; a < t.length; a += 1) {
    for (let o = a + 1; o < t.length; o += 1) {
      const i = Math.max(t[a], t[o]);
      const s = Math.max(Xs, Math.min(t[a], t[o]));
      const l = i / s;
      const c = l > 2 ? l / Math.pow(2, Math.floor(Math.log2(l))) : l;
      let d = Number.POSITIVE_INFINITY;
      CZ.forEach((p) => {
        const f = Math.abs(Math.log2(c / p));
        if (f < d) d = f;
      });
      n += 1 - clampUnit(d / 0.1);
      r += 1;
    }
  }
  return r > 0 ? clampUnit(n / r) : 0;
};

/** Estimates 2D swarm clustering on a 6×6 grid and close-pair radius (9% of viewport diagonal). */
const FZ = (/** @type {import('../../ts/live/swarmTimbre').SwarmParticle[]} */ e, /** @type {{ width: number; height: number }} */ t) => {
  if (e.length < 2) return { closePairs: 0, densityPeak: 0, clusterCount: e.length };
  const n = e.slice(0, 72);
  const a = Math.max(1, Math.hypot(t.width, t.height)) * 0.09;
  let o = 0;
  let i = 0;
  const s = 6;
  const l = new Set();
  for (let d = 0; d < n.length; d += 1) {
    let p = 0;
    const f = n[d];
    const b = clampNumLo(Math.floor((f.x / Math.max(1, t.width)) * s), 0, s - 1);
    const g = clampNumLo(Math.floor((f.y / Math.max(1, t.height)) * s), 0, s - 1);
    l.add(`${b}:${g}`);
    for (let y = d + 1; y < n.length; y += 1) {
      const x = n[y];
      if (Rd(f.x - x.x, f.y - x.y) <= a) {
        o += 1;
        p += 1;
      }
    }
    if (p > i) i = p;
  }
  const c = clampUnit(i / Math.max(1, n.length / 2));
  return { closePairs: o, densityPeak: c, clusterCount: Math.max(1, l.size) };
};

/** Peak cosine similarity between current swarm feature vector `t` and 0.7–8 s memory history `e`. */
const TZ = (/** @type {{ time: number; vector: number[] }[]} */ e, /** @type {number[]} */ t, /** @type {number} */ n) => {
  if (e.length < 3) return 0;
  let r = 0;
  for (const a of e) {
    const o = n - a.time;
    if (o < 0.7 || o > 8) continue;
    let i = 0;
    let s = 0;
    let l = 0;
    for (let d = 0; d < t.length; d += 1) {
      i += t[d] * a.vector[d];
      s += t[d] * t[d];
      l += a.vector[d] * a.vector[d];
    }
    const c = i / Math.max(Xs, Math.sqrt(s * l));
    if (c > r) r = c;
  }
  return clampUnit((r - 0.55) / 0.45);
};

/** Mean L1 distance between two equal-length feature vectors. */
const L5 = (/** @type {number[]} */ e, /** @type {number[] | null} */ t) => {
  if (!t || e.length !== t.length) return 0;
  let n = 0;
  for (let r = 0; r < e.length; r += 1) n += Math.abs(e[r] - t[r]);
  return clampUnit(n / e.length);
};