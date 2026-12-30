/**
 * Rhythm Drum Step Probability, Pattern Matrix & Scheduler
 * (split from 04_workspace_and_transport.js within js-010-main-bundle)
 *
 * Owns 6-lane drum step matrices, deterministic per-step probability gating
 * (__f53StepAllowed), and live rhythm transport scheduling helpers.
 */

const wPe = ["kick", "snare", "hatClosed", "hatOpen", "clap", "perc"];
/** @param {import('../ts/live/drumMachine').SavedBeat} e @param {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSettingsMap | undefined} t @returns {Record<string, unknown>} */
function RPe(e, t) {
  const n = Math.max(1, e.bars || 1);
  return {
    presetSource: e.presetSource,
    globalKit: e.drumKit,
    bars: n,
    segmentsPerBar: e.segmentsPerBar,
    segmentMarkers: e.segmentMarkers,
    stepCount: e.stepCount,
    laneOrder: e.laneOrder?.length ? e.laneOrder : [...wPe],
    laneSteps: e.laneSteps,
    laneKitOverrides: e.laneKitOverrides,
    laneSettings: e.laneSettings ?? t,
    stepPrograms: e.stepPrograms
  };
}
/** Saved beats, compiled once: per beat the program and the hits of every sixteenth. */
function CPe(e = jT) {
  const /** @type {WeakMap<object, import('../ts/live/rhythmScheduler').CompiledBeat>} */ t = new WeakMap();
  let n = 0,
    r = 0;
  /** @param {import('../ts/live/drumMachine').SavedBeat} i @param {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSettingsMap | undefined} s @returns {import('../ts/live/rhythmScheduler').CompiledBeat} */
  const getEntry = (i, s) => {
    const l = t.get(i);
    if (l && l.laneSettings === s) return ((n += 1), l);
    r += 1;
    const c = e(RPe(i, s)),
      entry = { laneSettings: s, program: c, bucketSteps: 0, buckets: null };
    return (t.set(i, entry), entry);
  };
  return {
    /** @param {import('../ts/live/drumMachine').SavedBeat} i @param {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSettingsMap} [s] */
    resolve: (i, s) => getEntry(i, s).program,
    /** @param {import('../ts/live/drumMachine').SavedBeat} i @param {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSettingsMap | undefined} s @param {number} totalSteps sixteenths of the beat
     * @returns {import('../ts/live/rhythmScheduler').CompiledBeat & { buckets: import('../ts/runtime/drumEqAndBeatLibrary').ActiveDrumStepEvent[][] }} */
    resolveBuckets: (i, s, totalSteps) => {
      const ent = getEntry(i, s),
        f = Math.max(1, totalSteps | 0);
      if (ent.buckets && ent.bucketSteps === f) return /** @type {typeof ent & { buckets: import('../ts/runtime/drumEqAndBeatLibrary').ActiveDrumStepEvent[][] }} */ (ent);
      /** @type {import('../ts/runtime/drumEqAndBeatLibrary').ActiveDrumStepEvent[][]} */
      const buckets = Array.from({ length: f }, () => []);
      GT(ent.program, (/** @type {import('../ts/runtime/drumEqAndBeatLibrary').ActiveDrumStepEvent} */ ev) => {
        const ratio = ((ev.startRatio % 1) + 1) % 1,
          idx = Math.min(f - 1, Math.max(0, Math.floor(ratio * f)));
        buckets[idx].push({ ...ev, startRatio: ratio });
      });
      ent.bucketSteps = f;
      ent.buckets = buckets;
      return /** @type {typeof ent & { buckets: typeof buckets }} */ (ent);
    },
    stats: () => ({ hits: n, misses: r })
  };
}
const kPe = CPe();
/** Style of one hit: the style of the beat, bent towards what this lane needs.
 * @param {{ laneId: string; drumStyle: import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle; laneSettings: import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSettingsMap | undefined; value?: number }} e
 * @returns {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */
function PPe(e) {
  const t = /** @type {import('../ts/runtime/drumEqAndBeatLibrary').DrumLaneSetting} */ (OT({ laneId: e.laneId, laneSettings: e.laneSettings }));
  return {
    ...e.drumStyle,
    edge:
      e.laneId === "hatClosed" || e.laneId === "hatOpen"
        ? Math.max(e.drumStyle.edge, 0.58)
        : e.drumStyle.edge,
    air:
      e.laneId === "hatOpen" || e.laneId === "clap"
        ? Math.max(e.drumStyle.air, 0.54)
        : e.drumStyle.air,
    snap: (e.value ?? 0) >= 0.95 ? Math.max(e.drumStyle.snap, 0.68) : e.drumStyle.snap,
    softness: e.laneId === "kick" ? Math.min(e.drumStyle.softness, 0.42) : e.drumStyle.softness,
    pan: t.pan,
    decayScale: t.decay * (e.drumStyle.decayScale ?? 1),
    chokeGroup: t.chokeGroup
  };
}
/** Root of the bass; a held key takes precedence over the cursor.
 * @param {{ bassRootMode: string; bassRootHz: number; cursorY: number; freqFromY: (y: number) => number }} e @returns {number} */
function IPe(e) {
  const heldRoot = __xenKeyboardFoundationDetach.rootHz();
  return __XenBassGrid.resolveBassRoot(
    e.bassRootMode,
    e.bassRootHz,
    heldRoot ?? e.freqFromY(e.cursorY)
  );
}
/** @param {import('../ts/live/rhythmScheduler').DrumStyleControls} e @returns {import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle} */
function Q9(e) {
  return {
    edge: clampNum(e.drumEdge ?? Kn.edge, 0, 1),
    softness: clampNum(e.drumSoftness ?? Kn.softness, 0, 1),
    air: clampNum(e.drumAir ?? Kn.air, 0, 1),
    snap: clampNum(e.drumSnap ?? Kn.snap, 0, 1),
    swing: clampNum(e.grooveSwing ?? Kn.swing, 0, 1),
    pan: Kn.pan,
    decayScale: __f48RackParams.drumDecay,
    chokeGroup: /** @type {'hat' | 'none'} */ (Kn.chokeGroup)
  };
}
/** Drums of one step from the Rhythm Forge.
 * @param {{ drumMachine: import('../ts/live/drumBodies').DrumMachine; pattern: import('../ts/live/rhythmScheduler').ForgeRhythmPattern; step: number; time: number; drumLevel: number; kit: string;
 *   drumStyle: import('../ts/runtime/drumEqAndBeatLibrary').BeatDrumStyle; laneKitOverrides: Record<string, string | undefined> }} e */
function EPe(e) {
  const {
      drumMachine: t,
      pattern: n,
      step: r,
      time: a,
      drumLevel: o,
      kit: i,
      drumStyle: s,
      laneKitOverrides: l
    } = e,
    c = (n.swing - 0.5) * 0.032,
    d = r % 2 === 1 ? c : -c * 0.3,
    p = Math.max(0, a + d),
    f = n.kick[r],
    b = n.snare[r],
    g = n.hat[r];
  if (
    (f?.active &&
      t.trigger(
        "kick",
        p,
        o * (0.72 + (f.accent ?? 0.6) * 0.55),
        C0({ laneId: "kick", globalKit: i, overrides: l }),
        s
      ),
    b?.active)
  ) {
    const y = (b.accent ?? 0.6) > 0.78 ? "snare" : "clap",
      x = y === "snare" ? "snare" : "clap";
    t.trigger(
      y,
      p,
      o * (0.42 + (b.accent ?? 0.6) * 0.5),
      C0({ laneId: x, globalKit: i, overrides: l }),
      s
    );
  }
  if (g?.active) {
    const y = (g.accent ?? 0.4) > 0.62 && r % 4 === 3 ? "hat_open" : "hat_closed";
    t.trigger(
      y,
      p,
      o * (0.2 + (g.accent ?? 0.4) * 0.34),
      C0({ laneId: y === "hat_open" ? "hatOpen" : "hatClosed", globalKit: i, overrides: l }),
      s
    );
  }
} /* F3.56.53: repeatable per-step chance, cheap on audio scheduler path.
   Live patterns may vary by musical round; exported offline preview renders round 0. */
/** @param {number} chance 0…1 @param {string} lane @param {number} index step in the pattern @param {number} [round] how often it has come round */
function __f53StepAllowed(chance, lane, index, round = 0) {
  if (chance >= 1) return true;
  if (chance <= 0) return false;
  let h = (Math.imul((index | 0) + 1, 2654435761) ^ Math.imul((round | 0) + 1, 2246822519)) >>> 0;
  for (let i = 0; i < lane.length; i++) h = Math.imul(h ^ lane.charCodeAt(i), 16777619) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296 < chance;
}
/** One sixteenth of a saved beat: chance, ratchet, flam, layers, recordings. @param {import('../ts/live/rhythmScheduler').BeatStepRequest} e */
function FPe(e) {
  const {
    drumMachine: t,
    entry: n,
    stepIndex: r,
    time: a,
    stepDurationSec: o,
    drumLevel: i,
    drumStyle: s,
    runtimeGlobalKit: l,
    laneKitOverrides: c,
    laneSettings: d
  } = e;
  if (!n) return;
  const p = Math.max(1, n.bars || 1),
    f = Math.max(1, p * 16),
    b = ((r % f) + f) % f,
    x = a - b * o,
    A = o * f,
    compiled = kPe.resolveBuckets(n, d, f),
    M = compiled.program,
    bucket = compiled.buckets[b];
  if (!bucket || !bucket.length) return;
  for (let bi = 0; bi < bucket.length; bi++) {
    const v = bucket[bi];
    if (
      !__f53StepAllowed(v.probability, v.laneId, v.stepIndex, Math.floor(r / f)) ||
      v.laneSettings?.muted
    )
      continue;
    const w = i * (v.laneSettings?.level ?? 1) * Math.max(0, Math.min(1.25, v.value)),
      R = x + v.startRatio * A;
    const ratch = Math.max(1, Math.min(4, Math.round(v.ratchet ?? 1))),
      flamAmt = Math.max(0, Math.min(1, v.flam ?? 0));
    const spanSec = Math.max(0.02, (v.stepSpanRatio ?? 1 / f) * A);
    /** @param {number} at @param {number} velMul @param {number} decMul */
    const fireAt = (at, velMul, decMul) => {
      if (__f52SampleLanes.includes(v.laneId)) {
        const slot = n.sampleSlots?.[v.laneId];
        if (!slot?.id || slot.muted) return;
        const layer = v.layers?.[0];
        t.triggerSample?.(
          slot.id,
          at,
          w * velMul * Math.max(0, Math.min(2, slot.volume ?? 1)) * 0.55 * (layer?.levelScale ?? 1),
          {
            pan: (slot.pan || 0) + (layer?.panOffset || 0),
            decayLock: v.decayLock * decMul,
            toneLock: v.toneLock,
            lane: v.laneId,
            eq: slot.eq
          }
        );
        return;
      }
      const k =
        v.laneId === "hatClosed" ? "hat_closed" : v.laneId === "hatOpen" ? "hat_open" : v.laneId;
      (v.layers.length
        ? v.layers
        : [{ id: "primary", active: !0, levelScale: 1, decayScale: 1, panOffset: 0, gradient: 0 }]
      ).forEach((E) => {
        if (!E.active) return;
        const F = PPe({
          laneId: v.laneId,
          drumStyle: s,
          laneSettings: M.laneSettings,
          value: v.value
        });
        t.trigger(
          k,
          at,
          w * velMul * E.levelScale,
          C0({ laneId: v.laneId, globalKit: l, overrides: c }),
          {
            ...F,
            pan: Math.max(-1, Math.min(1, F.pan + E.panOffset)),
            decayScale: F.decayScale * E.decayScale * v.decayLock * decMul,
            snap: Math.max(0, Math.min(1, (F.snap + E.gradient * 0.08) * v.toneLock)),
            air: Math.max(0, Math.min(1, (F.air + Math.max(0, E.gradient) * 0.06) * v.toneLock)),
            edge: Math.max(0, Math.min(1, (F.edge + Math.max(0, -E.gradient) * 0.06) * v.toneLock)),
            softness: Math.min(1, F.softness + (1 - v.toneLock) * 0.55)
          },
          { lane: v.laneId, config: v.laneSettings?.eq, hall: v.hall || 0 }
        );
      });
    };
    if (flamAmt > 0.01)
      fireAt(Math.max(0, R - (0.014 + flamAmt * 0.016)), 0.38 + flamAmt * 0.22, 0.72);
    if (ratch <= 1) {
      fireAt(R, 1, 1);
      continue;
    }
    const subDt = spanSec / ratch,
      subDec = Math.max(0.35, 1 / Math.sqrt(ratch));
    for (let j = 0; j < ratch; j++)
      fireAt(R + j * subDt, 0.74 + 0.26 * (j / (ratch - 1)), j === ratch - 1 ? 1 : subDec);
  }
}
/** Bass of one step from the Rhythm Forge.
 * @param {{ pattern: import('../ts/live/rhythmScheduler').ForgeRhythmPattern; step: number; time: number; bassLevel: number; quantizeBpm: number; rootHz: number; playBassNote: import('../ts/live/rhythmScheduler').PlayBassNote }} e */
function TPe(e) {
  const {
      pattern: t,
      step: n,
      time: r,
      bassLevel: a,
      quantizeBpm: o,
      rootHz: i,
      playBassNote: s
    } = e,
    l = (t.swing - 0.5) * 0.032,
    c = n % 2 === 1 ? l : -l * 0.3,
    d = Math.max(0, r + c),
    p = t.bass[n];
  if (p?.active) {
    const f = (60 / Math.max(40, o) / 4) * (0.66 + t.noteLength),
      b = p.tie ? f * 1.55 : f,
      g = i * p.ratio * Math.pow(2, p.octave);
    s(d, g, a, b, p.accent ?? 0.7, { glideToNext: p.glideToNext, ghost: (p.accent ?? 0.7) < 0.45 });
  }
}
/** Place of a PsyBass style on the morph axis 0…1. @param {string} e */
function LPe(e) {
  return /** @type {Record<string, number>} */ ({ classicOffbeat: 0.04, rolling: 0.36, gallop: 0.62, tripletGhost: 0.72, darkForest: 0.9 })[
    e
  ];
}
/** @param {import('../ts/live/rhythmScheduler').PsyBassRequest} e */
function BPe(e) {
  return {
    barIndex: e.barIndex,
    seed: e.seed,
    rootHz: e.rootHz,
    stepCount: 16,
    baseSwing: 0.02 + e.swing * 0.08,
    styleMorph: LPe(e.style),
    density: clampNum(0.68 + e.bassGrit * 0.16 + e.pressure * 0.1, 0, 1),
    descriptors: e.descriptors,
    pitchMode: e.pitchMode,
    tuningId: e.tuningId
  };
}
/** One step of a PsyBass pattern.
 * @param {{ pattern: import('../ts/live/rhythmScheduler').PsyBassPattern; step: number; time: number; bassLevel: number; quantizeBpm: number; playBassNote: import('../ts/live/rhythmScheduler').PlayBassNote }} e */
function DPe(e) {
  const { pattern: t, step: n, time: r, bassLevel: a, quantizeBpm: o, playBassNote: i } = e,
    s = t.swing * 0.028,
    l = n % 2 === 1 ? s : -s * 0.18,
    c = Math.max(0, r + l),
    d = t.steps[n % t.steps.length];
  if (!d?.active) return;
  const p = t.rootHz * (d.pitchRatio ?? Math.pow(2, (d.semitone + d.octave * 12) / 12)),
    b = (60 / Math.max(40, o) / 4) * clampNum(0.22 + d.length * 1.25, 0.12, 1.7);
  i(c, p, a * (d.ghost ? 0.64 : 1), b, d.accent, { glideToNext: d.glideToNext, ghost: d.ghost });
} /* BASS-V2-01 (zone HOT, built once per note on the main thread like the classic voice): one description of a modern bass note,
   played by the resident bass worklet (host.note(plan)) or, where the worklet is not there (offline renders, start-up), by the same
   timelines on native nodes, so a live note and an export sound alike. Timeline entries: [kind, time, value, tau] with kind
   0 set · 1 linear ramp · 2 exponential ramp · 3 set target (the AudioParam calls). The classic voices keep their own path. */
/** @param {{ voice: import('../ts/live/bassSound').BassRecipe; hz: number; at: number; length: number; level: number; accent: number; ghost: boolean;
 *   tone: number; grit: number; params: Partial<Xen.LiveParams>; glide: boolean; glideTargetHz?: number; cutoffScale?: number }} note */
function __xenBassV2Plan({
  voice,
  hz,
  at,
  length,
  level,
  accent,
  ghost,
  tone,
  grit,
  params,
  glide,
  glideTargetHz,
  cutoffScale
}) {
  /* a superset of the classic note: with none of the extra fields this yields exactly the classic voice's message (tests/e2e/bass_v2_voices.cjs) */
  const classic = voice.classicMode === true,
    n = Math.max(1, Math.min(3, /** @type {number} */ (voice.uni) | 0 || 1)),
    sp = voice.spread || 0,
    drop = /** @type {number} */ (voice.pdrop) > 1 ? /** @type {number} */ (voice.pdrop) : 1,
    pdec = voice.pdec || 0.04;
  const hasTrueGlide =
    Number.isFinite(glideTargetHz) && /** @type {number} */ (glideTargetHz) > 0 && Math.abs(/** @type {number} */ (glideTargetHz) - hz) > 0.05;
  const glideMul = hasTrueGlide ? Math.max(0.125, Math.min(8, /** @type {number} */ (glideTargetHz) / hz)) : 1.122;
  const glideMulB = hasTrueGlide ? glideMul : 1.118 / 1.004;
  const glideEnd =
    glide || hasTrueGlide
      ? Math.min(
          at + length * (hasTrueGlide ? 0.82 : 0.42),
          at + (Number.isFinite(voice.glide) ? /** @type {number} */ (voice.glide) : hasTrueGlide ? 0.12 : 0.08)
        )
      : 0;
  const fq = /** @returns {import('../ts/live/voiceHost').CurvePoint[]} */ (f, to) => {
    const /** @type {import('../ts/live/voiceHost').CurvePoint[]} */ l =
      drop > 1
        ? [
            [0, at, f * drop],
            [2, at + pdec, f]
          ]
        : [[0, at, f]];
    if (glideEnd) l.push([2, drop > 1 ? Math.max(glideEnd, at + pdec + 1e-3) : glideEnd, to]);
    return l;
  };
  const fm = Number.isFinite(voice.fm) && /** @type {number} */ (voice.fm) > 0 ? /** @type {number} */ (voice.fm) : 0;
  const osc = /** @type {import('../ts/live/voiceHost').BassOscillatorSpec[]} */ ([]),
    waveA = classic ? (grit > 0.56 ? "square" : "sawtooth") : voice.wave,
    w = Math.fround(1 / Math.sqrt(n));
  for (const r of n === 1 ? [1] : n === 2 ? [1 - sp / 2, 1 + sp / 2] : [1 - sp, 1, 1 + sp])
    osc.push({
      type: waveA,
      w: n === 1 ? 1 : w,
      freq: fq(hz * r, hz * r * glideMul),
      ...(fm > 0 ? { fmTarget: true } : {})
    });
  if (voice.second) {
    const hzB = hz * (classic && ghost ? 1.0015 : voice.detune);
    osc.push({
      type: ghost ? "sine" : voice.second,
      w: 1,
      freq: fq(hzB, hz * voice.detune * glideMulB)
    });
  }
  const sub = clampNum(params.bassSub ?? 1, 0, 1.5) * voice.sub;
  const subWave = __xenBassVoiceWaves.includes(/** @type {string} */ (voice.subWave)) ? /** @type {string} */ (voice.subWave) : "sine";
  if (sub > 0.001)
    osc.push({
      type: subWave,
      w: Math.fround(sub),
      freq: fq(hz / 2, hasTrueGlide ? (hz / 2) * glideMul : hz / 2)
    });
  const envelope =
    clampNum(params.bassEnvelope ?? 1, 0, 2) * (Number.isFinite(voice.fenv) ? /** @type {number} */ (voice.fenv) : 1);
  const ftrack = Number.isFinite(voice.ftrack) ? /** @type {number} */ (voice.ftrack) : 1;
  const refHz = ftrack === 1 ? hz : Math.pow(hz, ftrack) * Math.pow(65.406, 1 - ftrack);
  const cutMul = Number.isFinite(cutoffScale) && /** @type {number} */ (cutoffScale) > 0 ? clampNum(/** @type {number} */ (cutoffScale), 0.35, 2.4) : 1;
  const low = clampNum(
      refHz * (0.95 + tone * 1.4) * voice.color * cutMul,
      cutMul < 1 ? 60 : 80,
      cutMul > 1 ? 3200 : 2200
    ),
    high = clampNum(
      refHz * (1.8 + tone * 3.8) * (0.9 + accent * 0.25) * voice.color * cutMul,
      cutMul < 1 ? 100 : 120,
      cutMul > 1 ? 8000 : 4200
    );
  const poles = voice.poles === 4 ? 4 : 2,
    ftype = voice.ftype === "bandpass" || voice.ftype === "notch" ? voice.ftype : "lowpass";
  const q =
    ((ghost ? 0.35 : 0.55) +
      grit * 1.1 +
      accent * 0.22 +
      clampNum(params.bassResonance ?? 0, 0, 1) * 4 +
      (voice.res || 0) * 6) *
    (poles === 4 ? 0.6 : 1);
  const drive = clampNum(grit + (voice.drive || 0), 0, 1),
    att = Math.max(0, voice.att || 0),
    L = Math.max(1e-4, level * (ghost ? 0.42 : 0.72 + accent * 0.5));
  const hasAdsr = Number.isFinite(voice.sus) || Number.isFinite(voice.rel);
  const tau = Number.isFinite(voice.rel)
    ? Math.max(0.005, /** @type {number} */ (voice.rel))
    : (ghost ? 0.016 : 0.024) + (1 - tone) * 0.02;
  const sus = Number.isFinite(voice.sus) ? clampNum(/** @type {number} */ (voice.sus), 0.05, 1) : 1;
  let /** @type {import('../ts/live/voiceHost').CurvePoint[]} */ gain;
  if (hasAdsr && sus < 0.999) {
    const decEnd = Math.min(at + length * 0.72, at + att + Math.max(0.02, length * 0.32));
    gain =
      att > 0
        ? [
            [0, at, 1e-4],
            [1, at + att, L],
            [2, decEnd, Math.max(1e-4, L * sus)],
            [3, at + Math.max(att, length * 0.76), 1e-4, tau]
          ]
        : [
            [0, at, L],
            [2, decEnd, Math.max(1e-4, L * sus)],
            [3, at + length * 0.76, 1e-4, tau]
          ];
  } else {
    gain =
      att > 0
        ? [
            [0, at, 1e-4],
            [1, at + att, L],
            [3, at + Math.max(att, length * 0.76), 1e-4, tau]
          ]
        : [
            [0, at, L],
            [3, at + length * 0.76, 1e-4, tau]
          ];
  }
  const extraTail = Number.isFinite(voice.rel) ? Math.min(0.45, /** @type {number} */ (voice.rel) * 2.2) : 0;
  /** @type {Omit<import('../ts/live/voiceHost').BassNote, 'id'>} */
  const m = {
    at,
    stop: at + length + extraTail,
    osc,
    mix: Math.fround(((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain),
    grit: classic || drive > 0.001 ? drive : null,
    filterFreq: [
      [0, at, clampNum(low + (high - low) * envelope, cutMul < 1 ? 60 : 80, cutMul > 1 ? 9000 : 7000)],
      [2, at + length * (Number.isFinite(voice.fdec) ? /** @type {number} */ (voice.fdec) : 0.58), low]
    ],
    filterQ: [[0, at, q]],
    gain
  };
  if (poles === 4) m.poles = 4;
  if (ftype !== "lowpass") m.ftype = ftype;
  if (extraTail > 0) m.tailSec = Math.max(0.15, extraTail + 0.1);
  if (fm > 0) {
    const modRatio = voice.second ? voice.detune : 2;
    m.fm = fm;
    m.fmHz = Math.fround((osc[0]?.freq?.[0]?.[2] || hz) * fm * 2.5);
    m.fmOsc = {
      type: voice.second || "sine",
      w: 0,
      freq: fq(hz * modRatio, hz * modRatio * glideMul)
    };
  }
  return m;
}
/** The same note on nodes of its own.
 * @param {BaseAudioContext} ctx @param {Omit<import('../ts/live/voiceHost').BassNote, 'id'>} plan @param {AudioNode} dest
 * @param {AudioNode | null} send effect send @param {boolean} audition preview: the pitch slider does not move it */
function __xenBassV2Native(ctx, plan, dest, send, audition) {
  const /** @type {AudioNode[]} */ nodes = [],
    /** @type {OscillatorNode[]} */ sources = [],
    /** @type {(() => void)[]} */ disposers = [],
    own = /** @template {AudioNode} N @param {N} x @returns {N} */ (x) => (nodes.push(x), x);
  const apply = (/** @type {AudioParam} */ param, /** @type {import('../ts/live/voiceHost').CurvePoint[]} */ list) => {
    for (const [k, t, v, tau] of list) {
      if (k === 0) param.setValueAtTime(v, t);
      else if (k === 1) param.linearRampToValueAtTime(v, t);
      else if (k === 2) param.exponentialRampToValueAtTime(v, t);
      else param.setTargetAtTime(v, t, /** @type {number} */ (tau));
    }
  };
  const mix = own(ctx.createGain());
  mix.gain.value = plan.mix;
  let /** @type {AudioNode} */ into = mix;
  if (plan.grit !== null) {
    const sh = own(ctx.createWaveShaper());
    sh.curve = NPe.get(plan.grit);
    mix.connect(sh);
    into = sh;
  }
  const ftype = /** @type {BiquadFilterType} */ (plan.ftype || "lowpass");
  const f1 = own(ctx.createBiquadFilter());
  f1.type = ftype;
  apply(f1.frequency, plan.filterFreq);
  apply(f1.Q, plan.filterQ);
  into.connect(f1);
  let last = f1;
  if (plan.poles === 4) {
    const f2 = own(ctx.createBiquadFilter());
    f2.type = ftype;
    apply(f2.frequency, plan.filterFreq);
    apply(f2.Q, plan.filterQ);
    f1.connect(f2);
    last = f2;
  }
  const out = own(ctx.createGain());
  apply(out.gain, plan.gain);
  last.connect(out);
  out.connect(dest);
  if (send) out.connect(send);
  let fmSource = null,
    fmGain = null;
  if (/** @type {number} */ (plan.fm) > 0 && plan.fmOsc) {
    fmSource = own(ctx.createOscillator());
    sources.push(fmSource);
    fmSource.type = /** @type {OscillatorType} */ (plan.fmOsc.type);
    apply(fmSource.frequency, plan.fmOsc.freq);
    if (audition) fmSource.detune.setValueAtTime(__XenBassPitch.snapshot(), plan.at);
    else disposers.push(__XenBassPitch.register(ctx, fmSource.detune));
    fmGain = own(ctx.createGain());
    fmGain.gain.value = Number.isFinite(plan.fmHz)
      ? /** @type {number} */ (plan.fmHz)
      : (plan.osc[0]?.freq?.[0]?.[2] || 55) * /** @type {number} */ (plan.fm) * 2.5;
    fmSource.connect(fmGain);
  }
  for (const o of plan.osc) {
    const src = own(ctx.createOscillator());
    sources.push(src);
    src.type = /** @type {OscillatorType} */ (o.type);
    apply(src.frequency, o.freq);
    if (audition) src.detune.setValueAtTime(__XenBassPitch.snapshot(), plan.at);
    else disposers.push(__XenBassPitch.register(ctx, src.detune));
    if (fmGain && o.fmTarget) fmGain.connect(src.frequency);
    if (o.w === 1) src.connect(mix);
    else {
      const g = own(ctx.createGain());
      g.gain.value = o.w;
      src.connect(g);
      g.connect(mix);
    }
  }
  let ended = 0,
    released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const d of disposers) d();
    for (const x of nodes)
      try {
        x.disconnect();
      } catch {}
  };
  for (const src of sources) {
    src.onended = () => {
      if (++ended === sources.length) setTimeout(release, 120);
    };
    src.start(plan.at);
    src.stop(plan.stop);
  }
  return {
    cancel() {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setValueAtTime(0, ctx.currentTime);
      for (const x of sources)
        try {
          x.stop(ctx.currentTime);
        } catch {}
      release();
    },
    nodeCount: nodes.length
  };
}
const /** Saturation curves by drive. @type {{ get(drive: number): Float32Array }} */ NPe = new ML(64, (/** @type {number} */ e) => globalThis.__XenCurves.tanh(0.65 + e * 2.6, 1024, false)),
  OPe = (/** @type {import('../ts/live/rhythmScheduler').BassNoteAction} */ e) => {
    const ctx = e.audioCtx;
    return {
      /** @type {import('../ts/live/rhythmScheduler').PlayBassNote} */
      playBassNote: (time, hz, level, duration, accent = 0.72, options) => {
        if (
          !Number.isFinite(time) ||
          !Number.isFinite(hz) ||
          hz <= 0 ||
          !Number.isFinite(level) ||
          level <= 1e-5 ||
          ctx.state === "closed"
        )
          return null;
        // The root has already been snapped before Pattern expansion. Never quantize
        // individual notes here: cents, Makam intervals and Bass Workshop fretless edits survive.
        const params = e.nexusParamsRef.current,
          tone = clampNum(params.bassTone ?? 0.48, 0, 1),
          grit = clampNum(params.bassGrit ?? 0.18, 0, 1),
          ghost = !!options?.ghost;
        const voice = __xenBassVoiceResolve(params),
          classic = voice.classicMode === true;
        const length = clampNum(duration * (params.bassDecay ?? 1), 0.025, 8),
          at =
            time +
            (e.applyLiveAttack === false
              ? 0
              : __XenAttackLanes.seconds("bass", params.quantizeBpm));
        // P9-C1: never collapse missed ATT-shifted notes onto now. Gate before graph work.
        if (at < ctx.currentTime) return null;
        /* WAVE-1: share the primary Bass Pan->Duck->EQ chain for the Enter-Hold PsyFX send
         * via __XenPan.tap() instead of spawning a second EQ Worklet + Duck + 5-node panner.
         * enterHoldPsyFxSendsRef.current.bass is already a GainNode gated by Enter-Hold & bassLink. */
        /** @param {AudioNode | null} primary @param {BiquadFilterNode | null} [source] @returns {AudioNode | null} */
        const resolveBassPsySend = (primary, source = null) => {
          if (!primary) return null;
          if (!e.enterHoldPsyFxEnabled || !e.enterHoldRef.current) return null;
          e.ensureEnterHoldPsyFxDevice(/** @type {AudioContext} */ (ctx));
          const send = e.enterHoldPsyFxSendsRef.current.bass;
          if (!send) return null;
          if (!e.bassDestination && __XenPan.tap(ctx, "bass", primary, source, send)) return null;
          return __XenPan.route(ctx, "bass", send);
        };
        /* BASS-V2-01 / BASS-DAW-01: modern voices and per-note DAW locks (True Glide / Cutoff) share one note plan across worklet and native fallback */
        const hasDawLocks =
          (Number.isFinite(options?.cutoffScale) && Math.abs(/** @type {number} */ (/** @type {any} */ (options).cutoffScale) - 1) > 1e-4) ||
          (Number.isFinite(options?.glideTargetHz) && /** @type {number} */ (/** @type {any} */ (options).glideTargetHz) > 0);
        if (__xenBassVoiceV2(voice) || hasDawLocks) {
          const primary = __xenBassPrimaryBus(e, ctx),
            dest = e.bassDestination || __XenPan.route(ctx, "bass", primary);
          const plan = __xenBassV2Plan({
            voice,
            hz,
            at,
            length,
            level,
            accent,
            ghost,
            tone,
            grit,
            params,
            glide: !!options?.glideToNext,
            glideTargetHz: options?.glideTargetHz,
            cutoffScale: options?.cutoffScale
          });
          const sendTarget = resolveBassPsySend(primary);
          const host = __XenLiveVoiceHost.bass(ctx, dest),
            token =
              e.bassVoiceAudition === true
                ? 0
                : __XenBassGrid.recordPlayedBass(hz, at, length, ctx);
          if (host) {
            if (sendTarget) host.send(sendTarget);
            const id = host.note({
              ...plan,
              send: !!sendTarget,
              detuneFixed: e.bassVoiceAudition === true ? __XenBassPitch.snapshot() : null
            });
            return {
              startTime: at,
              cancel() {
                if (at < ctx.currentTime + 0.015) return false;
                __XenBassGrid.cancelPlayedBass(token);
                host.cancel(id, ctx.currentTime);
                return true;
              },
              nodeCount: 0
            };
          }
          const native = __xenBassV2Native(
            ctx,
            plan,
            dest,
            sendTarget,
            e.bassVoiceAudition === true
          );
          return {
            startTime: at,
            cancel() {
              if (at < ctx.currentTime + 0.015) return false;
              __XenBassGrid.cancelPlayedBass(token);
              native.cancel();
              return true;
            },
            nodeCount: native.nodeCount
          };
        }
        /* VOICE-HOST-01: the same synth voice, rendered by the resident bass worklet (one node for all notes, no graph change per note) */
        {
          const waveA = classic ? (grit > 0.56 ? "square" : "sawtooth") : voice.wave,
            waveB = voice.second ? (ghost ? "sine" : voice.second) : null;
          const primary = __xenBassPrimaryBus(e, ctx),
            dest = e.bassDestination || __XenPan.route(ctx, "bass", primary);
          const host =
            ["sine", "square", "sawtooth", "triangle"].includes(waveA) &&
            (!waveB || ["sine", "square", "sawtooth", "triangle"].includes(waveB))
              ? __XenLiveVoiceHost.bass(ctx, dest)
              : null;
          if (host) {
            const sendTarget = resolveBassPsySend(primary);
            const send = !!sendTarget;
            if (sendTarget) host.send(sendTarget);
            const glideEnd = options?.glideToNext ? Math.min(at + length * 0.42, at + 0.08) : 0,
              osc = /** @type {import('../ts/live/voiceHost').BassOscillatorSpec[]} */ ([]);
            osc.push({
              type: waveA,
              w: 1,
              freq: glideEnd
                ? [
                    [0, at, hz],
                    [2, glideEnd, hz * 1.122]
                  ]
                : [[0, at, hz]]
            });
            if (waveB) {
              const hzB = hz * (classic && ghost ? 1.0015 : voice.detune);
              osc.push({
                type: waveB,
                w: 1,
                freq: glideEnd
                  ? [
                      [0, at, hzB],
                      [2, glideEnd, (hz * voice.detune * 1.118) / 1.004]
                    ]
                  : [[0, at, hzB]]
              });
            }
            const sub = clampNum(params.bassSub ?? 1, 0, 1.5) * voice.sub;
            if (sub > 0.001)
              osc.push({ type: "sine", w: Math.fround(sub), freq: [[0, at, hz / 2]] });
            const envelope = clampNum(params.bassEnvelope ?? 1, 0, 2),
              low = clampNum(hz * (0.95 + tone * 1.4) * voice.color, 80, 2200),
              high = clampNum(hz * (1.8 + tone * 3.8) * (0.9 + accent * 0.25) * voice.color, 120, 4200);
            const id = host.note({
              at,
              stop: at + length,
              osc,
              mix: Math.fround(((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain),
              grit: classic || grit > 0.001 ? grit : null,
              send,
              detuneFixed: e.bassVoiceAudition === true ? __XenBassPitch.snapshot() : null,
              filterFreq: [
                [0, at, clampNum(low + (high - low) * envelope, 80, 7000)],
                [2, at + length * 0.58, low]
              ],
              filterQ: [
                [
                  0,
                  at,
                  (ghost ? 0.35 : 0.55) +
                    grit * 1.1 +
                    accent * 0.22 +
                    clampNum(params.bassResonance ?? 0, 0, 1) * 4
                ]
              ],
              gain: [
                [0, at, Math.max(1e-4, level * (ghost ? 0.42 : 0.72 + accent * 0.5))],
                [3, at + length * 0.76, 1e-4, (ghost ? 0.016 : 0.024) + (1 - tone) * 0.02]
              ]
            });
            const playedVisualToken =
              e.bassVoiceAudition === true
                ? 0
                : __XenBassGrid.recordPlayedBass(hz, at, length, ctx);
            return {
              startTime: at,
              cancel() {
                if (at < ctx.currentTime + 0.015) return false;
                __XenBassGrid.cancelPlayedBass(playedVisualToken);
                host.cancel(id, ctx.currentTime);
                return true;
              },
              nodeCount: 0
            };
          }
        }
        const /** @type {AudioNode[]} */ nodes = [],
          /** @type {OscillatorNode[]} */ sources = [],
          /** @type {(() => void)[]} */ pitchDisposers = [];
        const own = /** @template {AudioNode} N @param {N} node @returns {N} */ (node) => (nodes.push(node), node),
          mix = own(ctx.createGain()),
          filter = own(ctx.createBiquadFilter()),
          output = own(ctx.createGain());
        let shaper = null;
        if (classic || grit > 0.001) {
          shaper = own(ctx.createWaveShaper());
          shaper.curve = NPe.get(grit);
          mix.connect(shaper);
          shaper.connect(filter);
        } else mix.connect(filter);
        const primary = __xenBassPrimaryBus(e, ctx);
        filter.connect(output);
        output.connect(e.bassDestination || __XenPan.route(ctx, "bass", primary));
        const fallbackSend = resolveBassPsySend(primary);
        if (fallbackSend) output.connect(fallbackSend);
        /** @param {OscillatorType} type @param {number} frequency @param {number} [weight] */
        const oscillator = (type, frequency, weight = 1) => {
          const source = own(ctx.createOscillator());
          sources.push(source);
          source.type = type;
          source.frequency.setValueAtTime(frequency, at);
          if (e.bassVoiceAudition === true)
            source.detune.setValueAtTime(__XenBassPitch.snapshot(), at);
          else pitchDisposers.push(__XenBassPitch.register(ctx, source.detune));
          if (weight === 1) source.connect(mix);
          else {
            const gain = own(ctx.createGain());
            gain.gain.value = weight;
            source.connect(gain);
            gain.connect(mix);
          }
          return source;
        };
        const a = oscillator(classic ? (grit > 0.56 ? "square" : "sawtooth") : voice.wave, hz);
        const b = voice.second
          ? oscillator(
              ghost ? "sine" : voice.second,
              hz * (classic && ghost ? 1.0015 : voice.detune)
            )
          : null;
        const sub = clampNum(params.bassSub ?? 1, 0, 1.5) * voice.sub;
        if (sub > 0.001) oscillator("sine", hz / 2, sub);
        mix.gain.value = ((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain;
        filter.type = "lowpass";
        const envelope = clampNum(params.bassEnvelope ?? 1, 0, 2),
          low = clampNum(hz * (0.95 + tone * 1.4) * voice.color, 80, 2200),
          high = clampNum(hz * (1.8 + tone * 3.8) * (0.9 + accent * 0.25) * voice.color, 120, 4200);
        filter.frequency.setValueAtTime(clampNum(low + (high - low) * envelope, 80, 7000), at);
        filter.frequency.exponentialRampToValueAtTime(low, at + length * 0.58);
        filter.Q.setValueAtTime(
          (ghost ? 0.35 : 0.55) +
            grit * 1.1 +
            accent * 0.22 +
            clampNum(params.bassResonance ?? 0, 0, 1) * 4,
          at
        );
        if (options?.glideToNext) {
          const end = Math.min(at + length * 0.42, at + 0.08);
          a.frequency.exponentialRampToValueAtTime(hz * 1.122, end);
          b?.frequency.exponentialRampToValueAtTime((hz * voice.detune * 1.118) / 1.004, end);
        }
        output.gain.setValueAtTime(
          Math.max(1e-4, level * (ghost ? 0.42 : 0.72 + accent * 0.5)),
          at
        );
        output.gain.setTargetAtTime(
          1e-4,
          at + length * 0.76,
          (ghost ? 0.016 : 0.024) + (1 - tone) * 0.02
        );
        let ended = 0,
          released = false;
        const release = () => {
          if (released) return;
          released = true;
          for (const dispose of pitchDisposers) dispose();
          for (const node of nodes)
            try {
              node.disconnect();
            } catch {}
        };
        for (const source of sources) {
          source.onended = () => {
            if (++ended === sources.length) setTimeout(release, 120);
          };
          source.start(at);
          source.stop(at + length);
        }
        // P7.39.26: observe the exact note already admitted to the Bass synth, nothing else.
        const playedVisualToken =
          e.bassVoiceAudition === true ? 0 : __XenBassGrid.recordPlayedBass(hz, at, length, ctx);
        return {
          startTime: at,
          cancel() {
            if (at < ctx.currentTime + 0.015) return false;
            __XenBassGrid.cancelPlayedBass(playedVisualToken);
            output.gain.cancelScheduledValues(ctx.currentTime);
            output.gain.setValueAtTime(0, ctx.currentTime);
            for (const source of sources)
              try {
                source.stop(ctx.currentTime);
              } catch {}
            release();
            return true;
          },
          nodeCount: nodes.length
        };
      },
      stableRhythmLaneBassNoteActionExtractedFromAppTsx: true,
      audioBodyNowActionProbeOwned: true,
      finalMixBusStillAppSupplied: true,
      enterHoldFxDeviceStillAppSupplied: true,
      schedulerStillLoopProbeOwned: true,
      transportStillAppNexusRefOwned: true
    };
  },
  _Pe = (/** @type {import('../ts/live/rhythmScheduler').MyzelLayerStepAction} */ original) => ({
    /** @param {number} n seconds @param {number} r step in the bar */
    applyMyzelLayerStep: (n, r) => {
      const e = original.__xenLiveRhythmArgs?.current?.myzelLayerStepAction ?? original;
      const a = e.nexusRefs.current;
      if (!e.myzelEnabled || e.myzelTopologyModeRef.current === "installation") {
        a.myzelMasterGain && a.myzelMasterGain.gain.setTargetAtTime(1e-4, n, 0.05);
        return;
      }
      const o = original.__xenLiveRhythmArgs
        ? e.bassRootMode === "fixed"
          ? e.bassRootHz
          : e.readInterpreterMyzelBaseHz()
        : /** @type {import('../ts/live/rhythmScheduler').MyzelLayerStepAction} */ (e).resolveBaseHz();
      e.ensureMyzelSynth(original.audioCtx);
      const i = e.myceliumSnapshotRef.current,
        s = clampNum(i.constellationFlux ?? 0, 0, 1);
      (r % Math.max(1, e.myzelStep16ths) === 0 || s > 0.04) &&
        (e.myzelLayerModRef.current = ET(
          i,
          e.intensityGlobal,
          o,
          e.myzelBallMode,
          e.myzelNodeMode
        ));
      const c = e.myzelLayerModRef.current,
        d = PJ(e.myzelPattern, r),
        p = clampNum(e.myzelInterpreterMix.weaveBlend, 0, 1),
        f = clampNum(e.myzelInterpreterMix.constellationBlend, 0, 1),
        b = e.myceliumSnapshotRef.current,
        g = clampNum(
          ((b.constellationFlux ?? 0) * 0.55 + (b.constellationTension ?? 0) * 0.2) *
            (0.25 + f * 0.95),
          0,
          0.78
        ),
        y = Math.max(d, g);
      e.myzelGateRef.current = y;
      const x = xpe(e.readActiveDroneOvertoneMix()),
        A = c.overtoneRatios.map((v, w) => {
          const R = x[w]?.ratio,
            k = R ? (0.22 + y * 0.34) * p : 0;
          return R ? v + (R - v) * k : v;
        }),
        M = clampNum(
          c.lowpassHz *
            (0.94 +
              ((x[0]?.amount ?? 0) * 0.22 + c.shimmer * 0.8) * p +
              (b.constellationBrightness ?? 0.5) * 0.12 * f),
          220,
          3400
        );
      (a.myzelCarrierOsc?.frequency.setTargetAtTime(c.baseHz, n, 0.08),
        a.myzelSubOsc?.frequency.setTargetAtTime(c.baseHz / 2, n, 0.08),
        a.myzelCarrierGain?.gain.setTargetAtTime(
          c.carrierGain * (0.55 + y * 0.45 + p * 0.08),
          n,
          0.07
        ),
        a.myzelSubGain?.gain.setTargetAtTime(c.subGain * (0.45 + y * 0.55), n, 0.07),
        a.myzelBodyGain?.gain.setTargetAtTime(c.bodyGain * (0.68 + y * 0.28 + p * 0.12), n, 0.08),
        a.myzelLowpass?.frequency.setTargetAtTime(M, n, 0.12),
        a.myzelPan?.pan.setTargetAtTime(c.pan, n, 0.1),
        a.myzelMasterGain?.gain.setTargetAtTime(
          Math.max(1e-4, c.masterGain * y * (0.94 + p * 0.12 + f * 0.16)),
          n,
          0.09
        ),
        a.myzelFormantFilters.forEach((v, w) => {
          const R = 0.94 + (x[w]?.amount ?? 0) * 0.18 * p;
          (v.frequency.setTargetAtTime((c.formantCenters[w] ?? c.formantCenters[0]) * R, n, 0.11),
            v.Q.setTargetAtTime(c.formantQ, n, 0.12));
        }),
        a.myzelFormantGains.forEach((v, w) => {
          const R = 0.88 + (x[w]?.amount ?? 0) * 0.45 * p;
          v.gain.setTargetAtTime(Math.max(1e-4, (c.formantGains[w] ?? 1e-4) * R), n, 0.09);
        }),
        a.myzelOvertoneOscs.forEach((v, w) => {
          v.frequency.setTargetAtTime(c.baseHz * (A[w] ?? c.overtoneRatios[w] ?? 1.5), n, 0.1);
        }),
        a.myzelOvertoneGains.forEach((v, w) => {
          const R = 0.78 + (x[w]?.amount ?? 0) * 0.65 * p + y * 0.18;
          v.gain.setTargetAtTime(
            Math.max(1e-4, (c.overtoneGains[w] ?? 1e-4) * R * (0.6 + y * 0.4)),
            n,
            0.09
          );
        }));
    },
    stableRhythmLaneMyzelLayerStepActionExtractedFromAppTsx: !0,
    audioBodyNowActionProbeOwned: !0,
    myzelSynthStillAppSupplied: !0,
    schedulerStillLoopProbeOwned: !0,
    transportStillAppNexusRefOwned: !0,
    hotPathAddsNoPerStepBuilder: !0
  }),
  zPe = (/** @type {import('../ts/live/rhythmScheduler').RhythmCacheRefs & import('../ts/live/rhythmScheduler').RhythmReadPorts & import('../ts/live/rhythmScheduler').RhythmActionPorts} */ e) => ({
    cacheRefs: {
      rhythmForgeDrumPatternRef: e.rhythmForgeDrumPatternRef,
      rhythmForgeBassPatternRef: e.rhythmForgeBassPatternRef,
      rhythmForgeDrumBarIndexRef: e.rhythmForgeDrumBarIndexRef,
      rhythmForgeBassBarIndexRef: e.rhythmForgeBassBarIndexRef,
      rhythmForgeSeedRef: e.rhythmForgeSeedRef,
      psyBassPatternRef: e.psyBassPatternRef,
      psyBassBarIndexRef: e.psyBassBarIndexRef,
      bassClipPlaybackCacheRef: e.bassClipPlaybackCacheRef,
      bassClipBarRootRef: e.bassClipBarRootRef
    },
    readPorts: {
      readDrumStyle: e.readDrumStyle,
      resolveCurrentBassRootHz: e.resolveCurrentBassRootHz,
      resolveGrooveState: e.resolveGrooveState,
      readQuantizeBpm: e.readQuantizeBpm,
      readMetronomeAudioNowSec: e.readMetronomeAudioNowSec,
      readBassClipById: e.readBassClipById
    },
    actionPorts: {
      scheduleStableRhythmMetronomePulse: e.scheduleStableRhythmMetronomePulse,
      playBassNote: e.playBassNote,
      scheduleBassClipStep: e.scheduleBassClipStep,
      applyMyzelLayerStep: e.applyMyzelLayerStep
    },
    boundaryPortsOnly: !0,
    transportStillAppOwned: !0,
    schedulerLoopStillAppOwned: !0,
    stepPlanningStillAppOwned: !0,
    cacheWritesStillBoundaryOwned: !0,
    schedulingStillBoundaryOwned: !0,
    runtimeOwned: !1
  }),
  jPe = (/** @type {any} */ e) => {
    const t = OPe({
        ...e.bassNoteAction,
        stableRhythmLaneBassNoteActionExtractedFromAppTsx: !0,
        audioBodyNowActionProbeOwned: !0,
        finalMixBusStillAppSupplied: !0,
        enterHoldFxDeviceStillAppSupplied: !0
      }),
      n = _Pe({
        ...e.myzelLayerStepAction,
        stableRhythmLaneMyzelLayerStepActionExtractedFromAppTsx: !0,
        audioBodyNowActionProbeOwned: !0,
        myzelSynthStillAppSupplied: !0,
        hotPathAddsNoPerStepBuilder: !0
      }),
      r = zPe({
        ...e.boundaryPorts,
        playBassNote: t.playBassNote,
        applyMyzelLayerStep: n.applyMyzelLayerStep
      });
    return {
      bassNoteAction: t,
      myzelLayerStepAction: n,
      boundaryPorts: r,
      schedulerLoopArgs: {
        ...e.schedulerLoop,
        boundaryPorts: r,
        reactLifecycleStillAppEffectOwned: !0,
        schedulerLoopExtractedFromAppTsx: !0,
        timerResponsibilityNowInLoopProbe: !0,
        nextAbsoluteStepTimeTruthStillAppNexusRef: !0,
        browserFunctionalSanityRequiredAfterThisCut: !0
      },
      effectArgsContractExtractedFromAppTsx: !0,
      reactLifecycleStillAppEffectOwned: !0,
      schedulerLoopStillProbeOwned: !0,
      hotPathAddsNoPerStepBuilder: !0,
      liveAudioHotPathAddsNoObserver: !0
    };
  },
  GPe = 0;
/* LIVE-TEMPO-01: one scheduler tick while the tempo map is in charge. Same window sizes, stale rule, step builder and actions as the
   absolute path; only the time of a 16th comes from the map (and its duration is the distance to the next one). */
function __xenLiveTempoTick(/** @type {Xen.Props<'nexusRefs'>} */ e, /** @type {Xen.LiveParams} */ r, /** @type {import('../ts/live/rhythmScheduler').BeatPressure} */ pressure, /** @type {any} */ lt) {
  const ctx = e.audioCtx,
    now = ctx.currentTime,
    bpm = lt.bpmAt(now),
    stepAt = (n) => lt.timeAt(n / 4);
  const a = XPe({
      audioCtx: ctx,
      nexusActive: !0,
      bpm,
      nextStep: e.nexusRefs.current.nextAbsoluteStep,
      beatProtection: pressure
    }),
    o = qPe(a.timeWindowArgs);
  let l = /** @type {number} */ (e.nexusRefs.current.nextAbsoluteStep);
  if (!Number.isFinite(l) || stepAt(l) < now + o.minAheadSec - 1e-9)
    l = Math.max(0, Math.ceil(lt.beatAt(now + o.minAheadSec) * 4 - 1e-9));
  if (lt.hasPending()) {
    lt.begin(l);
  }
  const rp = r.quantizeBpm === bpm ? r : { ...r, quantizeBpm: bpm };
  __xenDrumEchoTempo(stepAt(l + 1) - stepAt(l));
  let c = 0;
  for (; stepAt(l) < o.scheduleUntilSec && c < o.maxStepsPerTick;) {
    const d = stepAt(l),
      dur = stepAt(l + 1) - d,
      p = QPe(
        KPe({
          absoluteStep: l,
          timeSec: d,
          stepDurationSec: dur,
          audioNowSec: ctx.currentTime,
          minAheadSec: o.minAheadSec
        })
      );
    if (p.stale) {
      (U9(p, {}), (l += 1), (c += 1));
      continue;
    }
    const f = JPe({
      stationaryPlan: p,
      params: rp,
      stepDurationSec: dur,
      selectedExportedDrumConfig: e.readSelectedExportedDrumConfig
        ? e.readSelectedExportedDrumConfig()
        : e.selectedExportedDrumConfig,
      drumMachine: e.drumMachine,
      boundaryPorts: e.boundaryPorts,
      suppressLegacyDrumWhenStableMusicLaneBeatRunning:
        e.readStableMusicLaneBeatWorkletOnly?.() === !0
    });
    vIe(f.args);
    if (
      rp.bassActive &&
      rp.bassPatternMode !== "clip" &&
      typeof __xenSetBassPlayhead === "function"
    )
      __xenSetBassPlayhead({
        ctx,
        step: p.absoluteStep,
        time: p.timeSec,
        bars: 1,
        bpm: rp.quantizeBpm || 120,
        source: "live"
      });
    ((l += 1), (c += 1));
  }
  stepAt(l) < o.scheduleUntilSec && fr("stable-rhythm-prefill-capped", 1);
  e.nexusRefs.current.nextAbsoluteStep = l;
  e.nexusRefs.__f35640RhythmStepSeconds = 60 / Math.max(40, r.quantizeBpm) / 4;
  return a.tickConfig.timerIntervalMs;
}
/** @param {string | undefined} e */
function HPe(e) {
  return e === "critical" ? 0.94 : e === "brake" ? 0.76 : e === "watch" ? 0.48 : 0;
}
/** @param {import('../ts/live/rhythmScheduler').BeatPressure} [e] @returns {import('../ts/live/rhythmScheduler').BeatProtection} */
function VPe(e = {}) {
  const t = clampFinite(
    Math.max(
      Number.isFinite(e.processorPressureScore ?? NaN) ? Number(e.processorPressureScore) : 0,
      HPe(e.processorPressureState),
      e.waveStarterHoldActive ? 0.52 : 0
    ),
    0,
    1
  );
  return t >= 0.9 || e.processorPressureState === "critical"
    ? {
        mode: "emergency",
        pressureScore: t,
        targetHorizonSec: 1.12,
        minAheadSec: 0.045,
        maxStepsPerTick: 26,
        reason: "wave-starter-critical-pressure-protects-beat"
      }
    : t >= 0.7 || e.processorPressureState === "brake"
      ? {
          mode: "protected",
          pressureScore: t,
          targetHorizonSec: 0.96,
          minAheadSec: 0.038,
          maxStepsPerTick: 22,
          reason: "wave-starter-brake-pressure-widens-beat-prefill"
        }
      : t >= 0.42 || e.waveStarterHoldActive || e.processorPressureState === "watch"
        ? {
            mode: "armed",
            pressureScore: t,
            targetHorizonSec: 0.78,
            minAheadSec: 0.028,
            maxStepsPerTick: 18,
            reason: "wave-starter-hold-arms-beat-prefill-before-stall"
          }
        : {
            mode: "normal",
            pressureScore: t,
            targetHorizonSec: null,
            minAheadSec: null,
            maxStepsPerTick: null,
            reason: "normal-stable-rhythm-prefill"
          };
} /* P9-C1: allow the existing -2 beat Bass ATT horizon down to 40 BPM (3.16s).
   Still bounded at 3.2s; stale-event dropping and maxStepsPerTick stay intact. */
/** @param {import('../ts/live/rhythmScheduler').PrefillRequest} e @returns {import('../ts/live/rhythmScheduler').PrefillWindow} */
function WPe(e) {
  const t = Math.max(0.001, e.stepDurationSec),
    n = Number.isFinite(e.audioNowSec) ? e.audioNowSec : 0,
    r = clampFinite(e.minAheadSec ?? 0.02, 0.008, 0.06),
    a = clampFinite(e.targetHorizonSec ?? Math.max(0.32, Math.min(0.72, t * 6)), 0.16, 3.2),
    o = Math.max(2, Math.min(28, Math.round(e.maxStepsPerTick ?? 12))),
    i = Math.max(0, Math.floor(Number.isFinite(e.nextStep) ? /** @type {number} */ (e.nextStep) : 0)),
    s = Math.max(0, Math.ceil((n + r) / t)),
    l = Math.max(0, s - i),
    c = l > 0;
  return (
    c && (fr("stable-rhythm-prefill-resynced", 1), fr("stationary-stale-dropped", l)),
    {
      audioNowSec: n,
      stepDurationSec: t,
      minAheadSec: r,
      scheduleUntilSec: n + a,
      maxStepsPerTick: o,
      nextStep: c ? s : i,
      safeStartStep: s,
      resynced: c,
      staleStepsDropped: l
    }
  );
} /* P9-C1: independent minimum requirements combine by maximum; an ATT request
   must never shorten the pressure-protection lookahead or start lead. */
/** @param {import('../ts/live/rhythmScheduler').TickWindowRequest} e @returns {import('../ts/live/rhythmScheduler').TickWindow} */
function qPe(e) {
  const t = readGridClock({ nowSec: Ii(e.audioCtx), bpm: e.bpm, grid: 16, anchorSec: GPe }),
    n = t.quantizeStepSec,
    r = Number.isFinite(e.nextStep ?? NaN) ? Number(e.nextStep) : Math.ceil(t.audioNowSec / n),
    a = r,
    o = VPe(e.beatProtection),
    i = WPe({
      nextStep: a,
      audioNowSec: t.audioNowSec,
      stepDurationSec: n,
      minAheadSec: Math.max(e.minAheadSec ?? 0.02, o.minAheadSec ?? 0),
      targetHorizonSec: Math.max(
        e.targetHorizonSec ?? 0,
        o.targetHorizonSec ?? 0,
        Math.max(0.36, Math.min(0.72, n * 6))
      ),
      maxStepsPerTick: e.maxStepsPerTick ?? o.maxStepsPerTick ?? void 0
    });
  return (
    o.mode !== "normal" &&
      (fr("stable-rhythm-beat-protection-armed", 1),
      fr("stable-rhythm-protected-prefill-window", 1)),
    { ...i, sharedTime: t, incomingStep: a, beatProtection: o }
  );
}
/** @param {import('../ts/live/rhythmScheduler').StepTime} e @returns {import('../ts/live/rhythmScheduler').StepPlan} */
function QPe(e) {
  const t = Math.max(0.006, Math.min(0.05, e.minAheadSec ?? 0.015)),
    n = Math.max(0, Math.floor(e.absoluteStep)),
    r = Number.isFinite(e.timeSec) ? e.timeSec : 0,
    a = Number.isFinite(e.audioNowSec) ? e.audioNowSec : r,
    o = a + t - r;
  return {
    absoluteStep: n,
    step16: ((n % 16) + 16) % 16,
    barIndex: Math.floor(n / 16),
    timeSec: r,
    stepDurationSec: Math.max(0.001, e.stepDurationSec),
    audioNowSec: a,
    minAheadSec: t,
    stale: o > 0,
    staleBySec: Math.max(0, o)
  };
}
/** Carries out a step. @param {import('../ts/live/rhythmScheduler').StepPlan} e @param {import('../ts/live/rhythmScheduler').StepActions} t */
function U9(e, t) {
  if ((fr("stable-rhythm-shadow-plan-built", 1), e.stale))
    return (fr("stationary-stale-dropped", 1), { executed: !1, staleDropped: !0, faults: 0 });
  const n = [
    t.scheduleMetronomePulse,
    t.scheduleDrumStep,
    t.scheduleBassStep,
    t.applyMyzelStep
  ].filter(Boolean);
  if (n.length === 0)
    return (
      fr("stable-rhythm-shadow-plan-empty", 1),
      { executed: !1, staleDropped: !1, faults: 0 }
    );
  let r = 0;
  for (const a of n)
    try {
      /** @type {(plan: import('../ts/live/rhythmScheduler').StepPlan) => void} */ (a)(e);
    } catch {
      ((r += 1), fr("stable-rhythm-shadow-plan-fault", 1));
    }
  return { executed: r < n.length, staleDropped: !1, faults: r };
}
const UPe = /** @template {{}} A @param {A} e */ (e) => ({
    probeKind: "app-stable-rhythm-lane-scheduler-callsite-source-probe",
    callsiteOwnerStillApp: !0,
    schedulerLoopStillInlineInApp: !0,
    timeoutOwnerStillAppEffect: !0,
    actionPortClosuresStillInlineInApp: !0,
    nextAbsoluteStepOwnerStillApp: !0,
    runtimeOwned: !1,
    audioOwned: !1,
    schedulingOwned: !1,
    ...e
  }),
  KPe = (/** @type {import('../ts/live/rhythmScheduler').StepTime} */ e) => e,
  $Pe = (/** @type {{ actionPort: import('../ts/live/rhythmScheduler').StepActions }} */ e) => e.actionPort,
  XPe = (/** @type {{ audioCtx: AudioContext; nexusActive: boolean; bpm: number; nextStep?: number | null; beatProtection: import('../ts/live/rhythmScheduler').BeatPressure }} */ e) =>
    UPe({
      effectGate: { audioCtx: e.audioCtx, nexusActive: e.nexusActive, sourceOwnerStillApp: !0 },
      timeWindowArgs: {
        audioCtx: e.audioCtx,
        bpm: e.bpm,
        nextStep: e.nextStep,
        minAheadSec: 0.02,
        beatProtection: e.beatProtection,
        targetHorizonSec: __XenAttackLanes.bassHorizon(e.bpm)
      },
      tickConfig: { timerIntervalMs: 25 },
      transportProvenance: {
        nextAbsoluteStepReadOwnerStillApp: !0,
        nextAbsoluteStepWriteOwnerStillApp: !0,
        prefillWindowOwnerStillApp: !0
      },
      actionPortProvenance: {
        actionPortOwnerStillApp: !0,
        drumSchedulingClosuresStillInlineInApp: !0,
        bassSchedulingClosuresStillInlineInApp: !0,
        myzelSchedulingClosureStillInlineInApp: !0,
        metronomeSchedulingClosureStillInlineInApp: !0
      }
    }),
  YPe = (/** @type {import('../ts/live/rhythmScheduler').StepActions} */ e) => $Pe({ actionPort: e }),
  JPe = (/** @type {import('../ts/live/rhythmScheduler').StepExecution & { boundaryPorts: import('../ts/live/rhythmScheduler').RhythmPorts }} */ e) => ({
    args: {
      stationaryPlan: e.stationaryPlan,
      params: e.params,
      stepDurationSec: e.stepDurationSec,
      selectedExportedDrumConfig: e.selectedExportedDrumConfig,
      drumMachine: e.drumMachine,
      readPorts: e.boundaryPorts.readPorts,
      actionPorts: e.boundaryPorts.actionPorts,
      cacheRefs: e.boundaryPorts.cacheRefs,
      transportStillAppOwned: !0,
      nextAbsoluteStepStillAppOwned: !0,
      staleGuardAlreadyPassed: !0,
      suppressLegacyDrumWhenStableMusicLaneBeatRunning:
        e.suppressLegacyDrumWhenStableMusicLaneBeatRunning === !0
    },
    boundaryArgsOnly: !0,
    transportStillAppOwned: !0,
    nextAbsoluteStepStillAppOwned: !0,
    schedulerLoopStillAppOwned: !0,
    stepPlanningStillAppOwned: !0,
    staleGuardAlreadyPassed: !0,
    cacheWritesStillBoundaryOwned: !0,
    soundSchedulingStillBoundaryOwned: !0,
    runtimeOwned: !1
  });
/** Built-in bass patterns.
 * @param {{ pattern: string; step: number; time: number; rootHz: number; bassLevel: number; stepMs: number; playBassNote: import('../ts/live/rhythmScheduler').PlayBassNote }} e
 *   `stepMs` holds seconds */
function ZPe(e) {
  const { pattern: t, step: n, time: r, rootHz: a, bassLevel: o, stepMs: i, playBassNote: s } = e;
  if (t === "offbeat") {
    n % 4 === 2 && s(r, a, o, i * 1.5, 0.72);
    return;
  }
  if (t === "walking") {
    n % 4 === 0 && s(r, a * [1, 1.189, 1.333, 1.498][(n / 4) % 4], o, i * 1.8, 0.68);
    return;
  }
  if (t === "stotter") {
    [0, 1, 3, 4, 6, 8, 9, 11, 14].includes(n) &&
      s(r, a * (n % 8 === 0 ? 1 : 1.5), o, i * 0.8, 0.78);
    return;
  }
  t === "arpeggio" && n % 2 === 0 && s(r, a * [1, 1.5, 2, 2.5][(n / 2) % 4], o, i * 1.5, 0.64);
}
const eIe = (
    /** @type {{ bassClipId: string; currentPlaybackCache: import('../ts/live/rhythmScheduler').ClipPlaybackCache; currentBarRoot: import('../ts/live/rhythmScheduler').ClipBarRoot; barIndex: number; rootHz: number;
        readBassClipById: import('../ts/live/rhythmScheduler').RhythmReadPorts['readBassClipById'] }} */ e
  ) => {
    const live = e.readBassClipById(e.bassClipId),
      t = e.currentPlaybackCache.id !== e.bassClipId || e.currentPlaybackCache.clip !== live,
      n = t ? { id: e.bassClipId, clip: live } : e.currentPlaybackCache,
      r = n.clip,
      a = r?.generatorMeta.rootBinding ?? "live-step-root";
    let o = e.currentBarRoot,
      i = !1,
      s = e.rootHz;
    return (
      r && a === "free"
        ? (s = /** @type {number} */ (r.generatorMeta.rootHz ?? e.rootHz))
        : r &&
          a === "bar-frozen" &&
          ((i =
            e.currentBarRoot.clipId !== e.bassClipId || e.currentBarRoot.barIndex !== e.barIndex),
          (o = i
            ? { clipId: e.bassClipId, barIndex: e.barIndex, rootHz: e.rootHz }
            : e.currentBarRoot),
          (s = o.rootHz)),
      {
        clip: r,
        clipRootHz: s,
        rootBinding: a,
        nextPlaybackCache: n,
        nextBarRoot: o,
        playbackCacheWriteRequired: t,
        barRootWriteRequired: i,
        writerStillAppOwned: !0,
        schedulingStillAppOwned: !0,
        runtimeOwned: !1
      }
    );
  },
  K9 = /** What the bass plays: a clip, a generated pattern or a built-in one. @returns {import('../ts/live/rhythmScheduler').Classified<import('../ts/live/rhythmScheduler').BassBranch>} */ (/** @type {Pick<Xen.LiveParams, 'bassActive' | 'bassPatternMode' | 'bassClipId' | 'bassPattern'>} */ e) =>
    e.bassActive
      ? e.bassPatternMode === "clip" && e.bassClipId
        ? {
            probeKind: "app-stable-rhythm-lane-scheduler-bass-step-branch-classifier-probe",
            branch: { kind: "clip", bassClipId: e.bassClipId },
            schedulingStillBoundaryOwned: !0,
            cacheWritesStillBoundaryOwned: !0,
            audioOwned: !1,
            runtimeOwned: !1
          }
        : hj(e.bassPattern)
          ? {
              probeKind: "app-stable-rhythm-lane-scheduler-bass-step-branch-classifier-probe",
              branch: { kind: "rhythmforge", pattern: e.bassPattern },
              schedulingStillBoundaryOwned: !0,
              cacheWritesStillBoundaryOwned: !0,
              audioOwned: !1,
              runtimeOwned: !1
            }
          : $J(e.bassPattern)
            ? {
                probeKind: "app-stable-rhythm-lane-scheduler-bass-step-branch-classifier-probe",
                branch: { kind: "psybass", pattern: e.bassPattern },
                schedulingStillBoundaryOwned: !0,
                cacheWritesStillBoundaryOwned: !0,
                audioOwned: !1,
                runtimeOwned: !1
              }
            : {
                probeKind: "app-stable-rhythm-lane-scheduler-bass-step-branch-classifier-probe",
                branch: { kind: "classic", pattern: e.bassPattern },
                schedulingStillBoundaryOwned: !0,
                cacheWritesStillBoundaryOwned: !0,
                audioOwned: !1,
                runtimeOwned: !1
              }
      : {
          probeKind: "app-stable-rhythm-lane-scheduler-bass-step-branch-classifier-probe",
          branch: { kind: "inactive" },
          schedulingStillBoundaryOwned: !0,
          cacheWritesStillBoundaryOwned: !0,
          audioOwned: !1,
          runtimeOwned: !1
        },
  tIe = (/** @type {{ candidate: ReturnType<typeof eIe>; playbackCacheRef: import('../ts/live/rhythmScheduler').RhythmCacheRefs['bassClipPlaybackCacheRef']; barRootRef: import('../ts/live/rhythmScheduler').RhythmCacheRefs['bassClipBarRootRef'] }} */ e) => (
    e.candidate.playbackCacheWriteRequired &&
      (e.playbackCacheRef.current = e.candidate.nextPlaybackCache),
    e.candidate.barRootWriteRequired && (e.barRootRef.current = e.candidate.nextBarRoot),
    {
      clip: e.candidate.clip,
      clipRootHz: e.candidate.clipRootHz,
      rootBinding: e.candidate.rootBinding,
      nextPlaybackCache: e.candidate.nextPlaybackCache,
      nextBarRoot: e.candidate.nextBarRoot,
      playbackCacheWritePerformed: e.candidate.playbackCacheWriteRequired,
      barRootWritePerformed: e.candidate.barRootWriteRequired,
      cacheMutationExplicitlyCommitted: !0,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1
    }
  ),
  lE = /** Keeps the pattern of this bar.
   * @template Pattern @param {{ kind: string; candidate: import('../ts/live/rhythmScheduler').PatternCandidate<Pattern>; patternRef: { current: Pattern | null }; barIndexRef: { current: number | null } }} e */ (e) => (
    e.candidate.cacheWriteRequired &&
      ((e.patternRef.current = e.candidate.nextPattern),
      (e.barIndexRef.current = e.candidate.nextBarIndex)),
    {
      kind: e.kind,
      pattern: e.candidate.pattern,
      cacheWritePerformed: e.candidate.cacheWriteRequired,
      nextBarIndex: e.candidate.nextBarIndex,
      cacheMutationExplicitlyCommitted: !0,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1
    }
  ),
  Sk = (/** @type {Pick<import('../ts/live/rhythmScheduler').StepPlan, 'absoluteStep' | 'step16' | 'timeSec'> & { bassLevel: number; rootHz: number; readQuantizeBpm: () => number }
    & Record<'schedulingStillBoundaryOwned' | 'playBassNoteStillActionPortOwned', true>} */ e) => ({
    probeKind: "app-stable-rhythm-lane-quantized-bass-step-values-probe",
    values: {
      absoluteStep: e.absoluteStep,
      step16: e.step16,
      timeSec: e.timeSec,
      bassLevel: e.bassLevel,
      rootHz: e.rootHz,
      quantizeBpm: e.readQuantizeBpm()
    },
    schedulingStillBoundaryOwned: !0,
    playBassNoteStillActionPortOwned: !0,
    runtimeOwned: !1
  }),
  nIe = /** @param {import('../ts/live/rhythmScheduler').PatternCache<import('../ts/live/rhythmScheduler').PsyBassPattern> & import('../ts/live/rhythmScheduler').PsyBassRequest} e */ (e) => {
    const t =
        e.currentBarIndex !== e.barIndex ||
        !e.currentPattern ||
        (e.currentPattern.pitchMode ?? "classic-semitone") !==
          (e.pitchMode === "follow-grid" ? "follow-grid" : "classic-semitone") ||
        (e.currentPattern.tuningId ?? "12edo") !== (e.tuningId || "12edo"),
      /** @type {import('../ts/live/rhythmScheduler').PsyBassPattern} */ n = t
        ? OG(
            BPe({
              style: e.style,
              barIndex: e.barIndex,
              seed: e.seed,
              rootHz: e.rootHz,
              swing: e.swing,
              bassGrit: e.bassGrit,
              pressure: e.pressure,
              descriptors: e.descriptors,
              pitchMode: e.pitchMode,
              tuningId: e.tuningId
            })
          )
        : /** @type {import('../ts/live/rhythmScheduler').PsyBassPattern} */ (e.currentPattern);
    return {
      pattern: n,
      nextPattern: n,
      nextBarIndex: e.barIndex,
      generated: t,
      cacheWriteRequired: t,
      writerStillAppOwned: !0,
      schedulingStillAppOwned: !0,
      runtimeOwned: !1
    };
  },
  rIe = (
    /** @type {import('../ts/live/rhythmScheduler').PatternCache<import('../ts/live/rhythmScheduler').PsyBassPattern> & Pick<import('../ts/live/rhythmScheduler').PsyBassRequest, 'barIndex' | 'rootHz' | 'swing' | 'bassGrit' | 'descriptors' | 'pitchMode' | 'tuningId'>
        & { pattern: string; seedBase: number; seedSalt: number }} */ e
  ) => {
    const t = e.seedBase ^ e.seedSalt,
      n = e.descriptors.pressure;
    return {
      request: {
        currentPattern: e.currentPattern,
        currentBarIndex: e.currentBarIndex,
        barIndex: e.barIndex,
        style: YJ(e.pattern),
        seed: t,
        rootHz: e.rootHz,
        swing: e.swing,
        bassGrit: e.bassGrit,
        pressure: n,
        descriptors: e.descriptors,
        pitchMode: e.pitchMode,
        tuningId: e.tuningId
      },
      seed: t,
      pressure: n,
      cacheWriteStillBoundaryOwned: !0,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1
    };
  },
  $9 = (
    /** @type {import('../ts/live/rhythmScheduler').PatternCache<import('../ts/live/rhythmScheduler').ForgeRhythmPattern> & import('../ts/live/rhythmScheduler').ForgePatternRequest} */ e
  ) => {
    const t = e.currentBarIndex !== e.barIndex || !e.currentPattern,
      n = t
        ? gT({
            barIndex: e.barIndex,
            seed: e.seed,
            rootHz: e.rootHz,
            baseSwing: e.baseSwing,
            descriptors: e.descriptors,
            flavor: e.flavor
          })
        : e.currentPattern;
    return {
      kind: e.kind,
      pattern: n,
      nextPattern: n,
      nextBarIndex: e.barIndex,
      generated: t,
      cacheWriteRequired: t,
      writerStillAppOwned: !0,
      schedulingStillAppOwned: !0,
      runtimeOwned: !1
    };
  },
  aIe = (/** @type {import('../ts/live/rhythmScheduler').PatternCache<import('../ts/live/rhythmScheduler').ForgeRhythmPattern> & import('../ts/live/rhythmScheduler').ForgePatternRequest} */ e) => $9({ kind: "bass", ...e }),
  X9 = (
    /** @type {import('../ts/live/rhythmScheduler').PatternCache<import('../ts/live/rhythmScheduler').ForgeRhythmPattern> & { kind: string; barIndex: number; seedBase: number; seedSalt: number; rootHz: number; baseSwing: number;
        descriptors: import('../ts/live/rhythmScheduler').GrooveDescriptors; pattern: string }} */ e
  ) => {
    const t = e.seedBase ^ e.seedSalt,
      n = /** @type {import('../ts/live/rhythmScheduler').ForgeFlavor} */ (XJ(e.pattern));
    return {
      request: {
        kind: e.kind,
        currentPattern: e.currentPattern,
        currentBarIndex: e.currentBarIndex,
        barIndex: e.barIndex,
        seed: t,
        rootHz: e.rootHz,
        baseSwing: e.baseSwing,
        descriptors: e.descriptors,
        flavor: n
      },
      seed: t,
      flavor: n,
      cacheWriteStillBoundaryOwned: !0,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1
    };
  },
  oIe = (/** @type {{ frame: import('../ts/live/rhythmScheduler').StepFrame }} */ e) => {
    const t = e.frame,
      n = t.params,
      {
        step: r,
        barIndex: a,
        root: o,
        grooveDescriptors: i,
        rhythmForgeBaseSwing: s,
        drumStyle: l
      } = t.stepLocals,
      c = t.bassStepVoiceValues,
      d = t.cacheRefs,
      p = K9({
        bassActive: n.bassActive,
        bassPatternMode: n.bassPatternMode,
        bassClipId: n.bassClipId,
        bassPattern: n.bassPattern
      }).branch,
      f = c.bassLevel;
    switch (p.kind) {
      case "inactive":
        return;
      case "clip": {
        const b = eIe({
            bassClipId: p.bassClipId,
            currentPlaybackCache: d.bassClipPlaybackCacheRef.current,
            currentBarRoot: d.bassClipBarRootRef.current,
            barIndex: a,
            rootHz: o,
            readBassClipById: t.readPorts.readBassClipById
          }),
          g = tIe({
            candidate: b,
            playbackCacheRef: d.bassClipPlaybackCacheRef,
            barRootRef: d.bassClipBarRootRef
          }),
          { clip: y, clipRootHz: x } = g;
        if (y) {
          const A = Sk({
            absoluteStep: t.plan.absoluteStep,
            step16: r,
            timeSec: t.plan.timeSec,
            bassLevel: f,
            rootHz: x,
            readQuantizeBpm: t.readPorts.readQuantizeBpm,
            schedulingStillBoundaryOwned: !0,
            playBassNoteStillActionPortOwned: !0
          }).values;
          t.actionPorts.scheduleBassClipStep({
            clip: y,
            step: A.absoluteStep,
            time: A.timeSec,
            rootHz: A.rootHz,
            bassLevel: A.bassLevel,
            quantizeBpm: A.quantizeBpm,
            playBassNote: t.actionPorts.playBassNote
          });
        }
        return;
      }
      case "rhythmforge": {
        const b = X9({
            kind: "bass",
            currentPattern: d.rhythmForgeBassPatternRef.current,
            currentBarIndex: d.rhythmForgeBassBarIndexRef.current,
            barIndex: a,
            seedBase: d.rhythmForgeSeedRef.current,
            seedSalt: 20915,
            rootHz: o,
            baseSwing: s,
            descriptors: i,
            pattern: p.pattern
          }),
          g = aIe(b.request),
          x = lE({
            kind: "rhythmforge-bass",
            candidate: g,
            patternRef: d.rhythmForgeBassPatternRef,
            barIndexRef: d.rhythmForgeBassBarIndexRef
          }).pattern;
        if (x) {
          const A = Sk({
            absoluteStep: t.plan.absoluteStep,
            step16: r,
            timeSec: t.plan.timeSec,
            bassLevel: f,
            rootHz: c.rootHz,
            readQuantizeBpm: t.readPorts.readQuantizeBpm,
            schedulingStillBoundaryOwned: !0,
            playBassNoteStillActionPortOwned: !0
          }).values;
          TPe({
            pattern: x,
            step: A.step16,
            time: A.timeSec,
            bassLevel: A.bassLevel,
            quantizeBpm: A.quantizeBpm,
            rootHz: A.rootHz,
            playBassNote: t.actionPorts.playBassNote
          });
        }
        return;
      }
      case "psybass": {
        const b = rIe({
            currentPattern: d.psyBassPatternRef.current,
            currentBarIndex: d.psyBassBarIndexRef.current,
            barIndex: a,
            pattern: p.pattern,
            seedBase: d.rhythmForgeSeedRef.current,
            seedSalt: 40241,
            rootHz: o,
            swing: l.swing,
            bassGrit: c.bassGrit,
            descriptors: i,
            pitchMode: c.psyBassPitchMode,
            tuningId: c.gridTuning
          }),
          g = nIe(b.request),
          x = lE({
            kind: "psybass",
            candidate: g,
            patternRef: d.psyBassPatternRef,
            barIndexRef: d.psyBassBarIndexRef
          }).pattern;
        if (x) {
          const A = Sk({
            absoluteStep: t.plan.absoluteStep,
            step16: r,
            timeSec: t.plan.timeSec,
            bassLevel: f,
            rootHz: c.rootHz,
            readQuantizeBpm: t.readPorts.readQuantizeBpm,
            schedulingStillBoundaryOwned: !0,
            playBassNoteStillActionPortOwned: !0
          }).values;
          DPe({
            pattern: x,
            step: A.step16,
            time: A.timeSec,
            bassLevel: A.bassLevel,
            quantizeBpm: A.quantizeBpm,
            playBassNote: t.actionPorts.playBassNote
          });
        }
        return;
      }
      case "classic":
        ZPe({
          pattern: p.pattern,
          step: r,
          time: t.plan.timeSec,
          rootHz: c.rootHz,
          bassLevel: f,
          stepMs: c.stepDurationSec,
          playBassNote: t.actionPorts.playBassNote
        });
        return;
      default:
        return p;
    }
  },
  Y9 = /** What the drums play when nobody edits the grid. @returns {import('../ts/live/rhythmScheduler').Classified<import('../ts/live/rhythmScheduler').DrumBranch>} */ (/** @type {Pick<Xen.LiveParams, 'drumActive' | 'drumConfigMode' | 'drumPattern'> & { selectedExportedDrumConfig: import('../ts/live/rhythmScheduler').StepExecution['selectedExportedDrumConfig'] }} */ e) =>
    e.drumActive
      ? e.drumConfigMode === "exported" && e.selectedExportedDrumConfig
        ? {
            probeKind: "app-stable-rhythm-lane-scheduler-drum-step-branch-classifier-probe",
            branch: { kind: "exported", entry: e.selectedExportedDrumConfig },
            schedulingStillBoundaryOwned: !0,
            cacheWritesStillBoundaryOwned: !0,
            audioOwned: !1,
            runtimeOwned: !1
          }
        : hj(e.drumPattern)
          ? {
              probeKind: "app-stable-rhythm-lane-scheduler-drum-step-branch-classifier-probe",
              branch: { kind: "rhythmforge", pattern: e.drumPattern },
              schedulingStillBoundaryOwned: !0,
              cacheWritesStillBoundaryOwned: !0,
              audioOwned: !1,
              runtimeOwned: !1
            }
          : {
              probeKind: "app-stable-rhythm-lane-scheduler-drum-step-branch-classifier-probe",
              branch: { kind: "classic", pattern: e.drumPattern },
              schedulingStillBoundaryOwned: !0,
              cacheWritesStillBoundaryOwned: !0,
              audioOwned: !1,
              runtimeOwned: !1
            }
      : {
          probeKind: "app-stable-rhythm-lane-scheduler-drum-step-branch-classifier-probe",
          branch: { kind: "inactive" },
          schedulingStillBoundaryOwned: !0,
          cacheWritesStillBoundaryOwned: !0,
          audioOwned: !1,
          runtimeOwned: !1
        },
  iIe = (/** @type {import('../ts/live/rhythmScheduler').PatternCache<import('../ts/live/rhythmScheduler').ForgeRhythmPattern> & import('../ts/live/rhythmScheduler').ForgePatternRequest} */ e) => $9({ kind: "drum", ...e }),
  sIe = (/** @type {Pick<import('../ts/live/rhythmScheduler').StepExecution, 'selectedExportedDrumConfig' | 'drumMachine'> & { frame: import('../ts/live/rhythmScheduler').StepFrame }} */ e) => {
    const t = e.frame,
      n = t.params,
      {
        step: r,
        barIndex: a,
        root: o,
        grooveDescriptors: i,
        rhythmForgeBaseSwing: s
      } = t.stepLocals,
      l = t.drumStepVoiceValues,
      c = t.cacheRefs,
      live = __mlSharedDrumMachine.liveEdit,
      /** @type {import('../ts/live/rhythmScheduler').DrumBranch} */ d =
        live?.grid && n.drumActive
          ? { kind: "live-grid", entry: live.grid }
          : Y9({
              drumActive: n.drumActive,
              drumConfigMode: n.drumConfigMode,
              selectedExportedDrumConfig: e.selectedExportedDrumConfig,
              drumPattern: n.drumPattern
            }).branch;
    if (e.drumMachine.mixLevel) l.drumLevel = e.drumMachine.mixLevel(l.drumLevel);
    // LIVE-GUARD-01: audio scheduler owns no visual cursor work.
    // The UI derives its marker independently from the running audio clock.
    switch (d.kind) {
      case "live-grid":
        FPe({
          drumMachine: e.drumMachine,
          entry: d.entry,
          stepIndex: t.plan.absoluteStep,
          time: t.plan.timeSec,
          stepDurationSec: l.stepDurationSec,
          drumLevel: l.drumLevel,
          drumStyle: l.drumStyle,
          runtimeGlobalKit: /** @type {NonNullable<typeof live>} */ (live).kit || l.drumKit,
          laneKitOverrides: /** @type {NonNullable<typeof live>} */ (live).laneKitOverrides || l.drumLaneKitOverrides,
          laneSettings: /** @type {NonNullable<typeof live>} */ (live).laneSettings || {}
        });
        return;
      case "inactive":
        return;
      case "exported":
        FPe({
          drumMachine: e.drumMachine,
          entry: d.entry,
          stepIndex: t.plan.absoluteStep,
          time: t.plan.timeSec,
          stepDurationSec: l.stepDurationSec,
          drumLevel: l.drumLevel,
          drumStyle: l.drumStyle,
          runtimeGlobalKit: l.drumKit,
          laneKitOverrides: l.drumLaneKitOverrides
        });
        return;
      case "rhythmforge": {
        const p = X9({
            kind: "drum",
            currentPattern: c.rhythmForgeDrumPatternRef.current,
            currentBarIndex: c.rhythmForgeDrumBarIndexRef.current,
            barIndex: a,
            seedBase: c.rhythmForgeSeedRef.current,
            seedSalt: 7959,
            rootHz: o,
            baseSwing: s,
            descriptors: i,
            pattern: d.pattern
          }),
          f = iIe(p.request),
          g = lE({
            kind: "rhythmforge-drum",
            candidate: f,
            patternRef: c.rhythmForgeDrumPatternRef,
            barIndexRef: c.rhythmForgeDrumBarIndexRef
          }).pattern;
        g &&
          EPe({
            drumMachine: e.drumMachine,
            pattern: g,
            step: r,
            time: t.plan.timeSec,
            drumLevel: l.drumLevel,
            kit: l.drumKit,
            drumStyle: l.drumStyle,
            laneKitOverrides: l.drumLaneKitOverrides
          });
        return;
      }
      case "classic":
        e.drumMachine.schedulePattern(
          d.pattern,
          r,
          t.plan.timeSec,
          l.drumLevel,
          l.drumKit,
          l.drumStyle,
          l.drumLaneKitOverrides
        );
        return;
      default:
        return d;
    }
  },
  lIe = (/** @type {{ frame: import('../ts/live/rhythmScheduler').StepFrame }} */ e) => {
    e.frame.actionPorts.applyMyzelLayerStep(e.frame.plan.timeSec, e.frame.plan.step16);
  },
  cIe = [
    {
      domain: "metronome",
      branchKind: "always",
      schedulerCall: "schedule-metronome-pulse",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "drum",
      branchKind: "inactive",
      schedulerCall: "none",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "drum",
      branchKind: "exported",
      schedulerCall: "schedule-exported-drum-config-step",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "drum",
      branchKind: "rhythmforge",
      schedulerCall: "schedule-rhythmforge-drum-step-if-pattern-available",
      cacheContract: "rhythmforge-drum-pattern-cache",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "drum",
      branchKind: "classic",
      schedulerCall: "schedule-classic-drum-pattern",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "bass",
      branchKind: "inactive",
      schedulerCall: "none",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "bass",
      branchKind: "clip",
      schedulerCall: "schedule-bass-clip-step-if-clip-resolved",
      cacheContract: "bass-clip-root-binding-cache",
      branchLocalQuantizeRead: !0,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "bass",
      branchKind: "rhythmforge",
      schedulerCall: "schedule-rhythmforge-bass-step-if-pattern-available",
      cacheContract: "rhythmforge-bass-pattern-cache",
      branchLocalQuantizeRead: !0,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "bass",
      branchKind: "psybass",
      schedulerCall: "schedule-psy-bass-step-if-pattern-available",
      cacheContract: "psybass-pattern-cache",
      branchLocalQuantizeRead: !0,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "bass",
      branchKind: "classic",
      schedulerCall: "schedule-classic-bass-pattern",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    },
    {
      domain: "myzel",
      branchKind: "always",
      schedulerCall: "apply-myzel-layer-step",
      cacheContract: "none",
      branchLocalQuantizeRead: !1,
      runnerSwitchStillRealExecutor: !0,
      callPlanStillShadowOnly: !0
    }
  ],
  uIe = (/** @type {string} */ e, /** @type {string} */ t) => cIe.find((n) => n.domain === e && n.branchKind === t) ?? null,
  V1 = (/** @type {string} */ e, /** @type {string} */ t) => {
    const n = uIe(e, t);
    if (!n) throw new Error(`Missing stable rhythm lane call-plan contract for ${e}:${t}`);
    return {
      domain: n.domain,
      branchKind: n.branchKind,
      schedulerCall: n.schedulerCall,
      cacheContract: n.cacheContract,
      branchLocalQuantizeRead: n.branchLocalQuantizeRead,
      scheduleCallStillRunnerOwned: !0
    };
  },
  dIe = (/** @type {Pick<import('../ts/live/rhythmScheduler').StepExecution, 'selectedExportedDrumConfig'> & { frame: import('../ts/live/rhythmScheduler').StepFrame }} */ e) => {
    const t = e.frame,
      n = t.params,
      r = Y9({
        drumActive: n.drumActive,
        drumConfigMode: n.drumConfigMode,
        selectedExportedDrumConfig: e.selectedExportedDrumConfig,
        drumPattern: n.drumPattern
      }).branch,
      a = K9({
        bassActive: n.bassActive,
        bassPatternMode: n.bassPatternMode,
        bassClipId: n.bassClipId,
        bassPattern: n.bassPattern
      }).branch;
    return {
      probeKind: "app-stable-rhythm-lane-runner-call-plan-probe",
      step16: t.stepLocals.step,
      barIndex: t.stepLocals.barIndex,
      calls: [
        V1("metronome", "always"),
        V1("drum", r.kind),
        V1("bass", a.kind),
        V1("myzel", "always")
      ],
      planBuiltWithoutScheduling: !0,
      noCacheMutation: !0,
      transportStillAppOwned: !0,
      nextAbsoluteStepStillAppOwned: !0,
      runtimeOwned: !1,
      audioOwned: !1
    };
  },
  mIe = (
    /** @type {Pick<import('../ts/live/rhythmScheduler').StepExecution, 'selectedExportedDrumConfig' | 'drumMachine' | 'suppressLegacyDrumWhenStableMusicLaneBeatRunning'>
        & { frame: import('../ts/live/rhythmScheduler').StepFrame; callPlanObserver?: (plan: ReturnType<typeof dIe>) => void } & Record<string, unknown>} */ e
  ) => {
    const t = e.frame;
    e.callPlanObserver &&
      e.callPlanObserver(
        dIe({ frame: t, selectedExportedDrumConfig: e.selectedExportedDrumConfig })
      );
    const n = YPe({
      scheduleMetronomePulse: (/** @type {import('../ts/live/rhythmScheduler').StepPlan} */ r) => {
        t.actionPorts.scheduleStableRhythmMetronomePulse(r, t.readPorts.readMetronomeAudioNowSec());
      },
      scheduleDrumStep: () => {
        e.suppressLegacyDrumWhenStableMusicLaneBeatRunning !== !0 &&
          sIe({
            frame: t,
            selectedExportedDrumConfig: e.selectedExportedDrumConfig,
            drumMachine: e.drumMachine
          });
      },
      scheduleBassStep: () => {
        oIe({ frame: t });
      },
      applyMyzelStep: () => {
        lIe({ frame: t });
      }
    });
    return U9(t.plan, n);
  },
  pIe = (/** @type {{ context: Pick<import('../ts/live/rhythmScheduler').StepLocals, 'step' | 'barIndex' | 'drumStyle' | 'drumLaneKitOverrides' | 'root' | 'groove'>; provenance: object } & Record<'schedulerLoopStillInlineInApp' | 'staleGuardAlreadyPassed' | 'actionPortClosuresStillInlineInApp', true>} */ e) => ({
    probeKind: "app-stable-rhythm-lane-scheduler-prestep-context-arg-builder-probe",
    context: e.context,
    schedulerLoopStillInlineInApp: e.schedulerLoopStillInlineInApp,
    prestepContextCallsiteStillInlineInApp: !0,
    staleGuardAlreadyPassed: e.staleGuardAlreadyPassed,
    actionPortClosuresStillInlineInApp: e.actionPortClosuresStillInlineInApp,
    nextAbsoluteStepOwnerStillApp: !0,
    runtimeOwned: !1,
    audioOwned: !1,
    schedulingOwned: !1,
    provenance: e.provenance
  }),
  hIe = (/** @type {Pick<import('../ts/live/rhythmScheduler').StepLocals, 'step' | 'barIndex' | 'drumStyle' | 'drumLaneKitOverrides' | 'root' | 'groove'>} */ e) =>
    pIe({
      staleGuardAlreadyPassed: !0,
      schedulerLoopStillInlineInApp: !0,
      actionPortClosuresStillInlineInApp: !0,
      context: e,
      provenance: {
        stationaryPlanOwnerStillApp: !0,
        stepAndBarIndexReadAfterStaleGuard: !0,
        drumStyleReadPerStep: !0,
        drumLaneKitOverridesSanitizedPerStep: !0,
        rootResolvedPerStep: !0,
        grooveResolvedWithNextNoteTime: !0
      }
    }),
  fIe = (/** @type {ReturnType<typeof pIe>} */ e) => {
    const {
      step: t,
      barIndex: n,
      drumStyle: r,
      drumLaneKitOverrides: a,
      root: o,
      groove: i
    } = e.context;
    return {
      probeKind: "app-stable-rhythm-lane-scheduler-step-locals-builder-probe",
      locals: {
        step: t,
        barIndex: n,
        drumStyle: r,
        drumLaneKitOverrides: a,
        root: o,
        groove: i,
        grooveDescriptors: i.descriptors,
        rhythmForgeBaseSwing: 0.04 + r.swing * 0.1
      },
      preStepContextStillBoundaryOwned: !0,
      cacheRequestsStillBoundaryOwned: !0,
      cacheWritesStillBoundaryOwned: !0,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1,
      audioOwned: !1
    };
  },
  gIe = (/** @type {import('../ts/live/rhythmScheduler').DrumStepValues} */ e) => ({
    probeKind: "app-stable-rhythm-lane-scheduler-drum-step-voice-values-builder-probe",
    values: {
      drumLevel: e.drumLevel,
      drumKit: e.drumKit ?? "dusty_tape",
      drumStyle: e.drumStyle,
      drumLaneKitOverrides: e.drumLaneKitOverrides,
      stepDurationSec: e.stepDurationSec
    },
    schedulingStillBoundaryOwned: !0,
    audioOwned: !1,
    runtimeOwned: !1
  }),
  bIe = (/** @type {import('../ts/live/rhythmScheduler').BassStepValues} */ e) => ({
    probeKind: "app-stable-rhythm-lane-scheduler-bass-step-voice-values-builder-probe",
    values: {
      bassLevel: e.bassLevel,
      bassGrit: e.bassGrit ?? 0.18,
      rootHz: e.rootHz,
      stepDurationSec: e.stepDurationSec,
      psyBassPitchMode: e.psyBassPitchMode,
      gridTuning: e.gridTuning
    },
    schedulingStillBoundaryOwned: !0,
    audioOwned: !1,
    runtimeOwned: !1
  }),
  yIe = (/** @type {import('../ts/live/rhythmScheduler').StepFrame} */ e) => ({
    probeKind: "app-stable-rhythm-lane-step-execution-frame-probe",
    frame: {
      plan: e.plan,
      params: e.params,
      cacheRefs: e.cacheRefs,
      readPorts: e.readPorts,
      actionPorts: e.actionPorts,
      stepLocals: e.stepLocals,
      drumStepVoiceValues: e.drumStepVoiceValues,
      bassStepVoiceValues: e.bassStepVoiceValues,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1
    },
    transportStillAppOwned: !0,
    nextAbsoluteStepStillAppOwned: !0,
    staleGuardAlreadyPassed: !0,
    schedulingStillBoundaryOwned: !0,
    runtimeOwned: !1
  }),
  SIe = (/** @type {Pick<import('../ts/live/rhythmScheduler').StepExecution, 'stationaryPlan' | 'params' | 'stepDurationSec'> & import('../ts/live/rhythmScheduler').RhythmPorts} */ e) => {
    const t = e.params,
      n = hIe({
        step: e.stationaryPlan.step16,
        barIndex: e.stationaryPlan.barIndex,
        drumStyle: e.readPorts.readDrumStyle(),
        drumLaneKitOverrides: bc(t.drumLaneKits),
        root: e.readPorts.resolveCurrentBassRootHz(),
        groove: e.readPorts.resolveGrooveState(e.stationaryPlan.timeSec)
      }),
      r = fIe(n),
      { drumStyle: a, drumLaneKitOverrides: o, root: i } = r.locals,
      s = gIe({
        drumLevel: t.drumVolume,
        drumKit: t.drumKit,
        drumStyle: a,
        drumLaneKitOverrides: o,
        stepDurationSec: e.stepDurationSec
      }).values,
      l = bIe({
        bassLevel: t.bassVolume,
        bassGrit: t.bassGrit,
        rootHz: i,
        stepDurationSec: e.stepDurationSec,
        psyBassPitchMode: t.psyBassPitchMode,
        gridTuning: t.gridTuning
      }).values;
    return {
      probeKind: "app-stable-rhythm-lane-step-execution-frame-builder-probe",
      frame: yIe({
        plan: e.stationaryPlan,
        params: t,
        cacheRefs: e.cacheRefs,
        readPorts: e.readPorts,
        actionPorts: e.actionPorts,
        stepLocals: r.locals,
        drumStepVoiceValues: s,
        bassStepVoiceValues: l
      }).frame,
      transportStillAppOwned: !0,
      nextAbsoluteStepStillAppOwned: !0,
      staleGuardAlreadyPassed: !0,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1
    };
  },
  vIe = (/** @type {import('../ts/live/rhythmScheduler').StepExecution & import('../ts/live/rhythmScheduler').RhythmPorts} */ e) => {
    const t = SIe({
      stationaryPlan: e.stationaryPlan,
      params: e.params,
      stepDurationSec: e.stepDurationSec,
      cacheRefs: e.cacheRefs,
      readPorts: e.readPorts,
      actionPorts: e.actionPorts
    }).frame;
    return mIe({
      frame: t,
      selectedExportedDrumConfig: e.selectedExportedDrumConfig,
      drumMachine: e.drumMachine,
      schedulingStillBoundaryOwned: !0,
      runtimeOwned: !1,
      suppressLegacyDrumWhenStableMusicLaneBeatRunning:
        e.suppressLegacyDrumWhenStableMusicLaneBeatRunning === !0
    });
  },
  AIe = (/** @type {import('../ts/live/rhythmScheduler').SchedulerLoop} */ e) => {
    let t = 0,
      stopped = false,
      lastFb = null,
      lastFbMs = NaN;
    const n = () => {
      if (stopped || e.audioCtx.state === "closed") return;
      const r = e.nexusParamsRef.current;
      const feedback = vxe();
      if (feedback !== lastFb) {
        lastFb = feedback;
        lastFbMs = feedback?.generatedAtIso ? Date.parse(feedback.generatedAtIso) : NaN;
      }
      const feedbackAge = Number.isFinite(lastFbMs) ? Date.now() - lastFbMs : NaN;
      const processor = feedbackAge >= -1000 && feedbackAge <= 2000 ? feedback : null,
        mainPressure = __xenLivePressureBias750();
      const hold = e.nexusRefs.__f35640HoldState;
      const pressure = {
        processorPressureScore: Math.max(mainPressure, processor?.processorPressureScore ?? 0),
        processorPressureState: processor?.processorPressureState,
        waveStarterHoldActive: !!hold && C2({ state: hold.current })
      };
      /* LIVE-TEMPO-01: a requested ramp starts the map at the first unscheduled step; while the map is in charge it plans the steps */
      if (
        __XenLiveTempo.sync(r.quantizeBpm, e.audioCtx) ||
        (__XenLiveTempo.hasPending() && Number.isFinite(e.nexusRefs.current.nextAbsoluteStep))
      ) {
        t = window.setTimeout(n, __xenLiveTempoTick(e, r, pressure, __XenLiveTempo));
        return;
      }
      const stepSeconds = 60 / Math.max(40, r.quantizeBpm) / 4;
      const previousSeconds = e.nexusRefs.__f35640RhythmStepSeconds;
      const tempoChanged =
        previousSeconds != null && Math.abs(previousSeconds - stepSeconds) > 1e-9;
      e.nexusRefs.__f35640RhythmStepSeconds = stepSeconds;
      const a = XPe({
          audioCtx: e.audioCtx,
          nexusActive: !0,
          bpm: r.quantizeBpm,
          nextStep: tempoChanged ? undefined : e.nexusRefs.current.nextAbsoluteStep,
          beatProtection: pressure
        }),
        o = qPe(a.timeWindowArgs),
        i = o.stepDurationSec,
        s = o.audioNowSec;
      __xenDrumEchoTempo(i);
      let l = o.nextStep,
        c = 0;
      for (; l * i < o.scheduleUntilSec && c < o.maxStepsPerTick;) {
        const d = l * i,
          p = QPe(
            KPe({
              absoluteStep: l,
              timeSec: d,
              stepDurationSec: i,
              audioNowSec: e.audioCtx.currentTime,
              minAheadSec: o.minAheadSec
            })
          );
        if (p.stale) {
          (U9(p, {}), (l += 1), (c += 1));
          continue;
        }
        const f = JPe({
          stationaryPlan: p,
          params: r,
          stepDurationSec: i,
          selectedExportedDrumConfig: e.readSelectedExportedDrumConfig
            ? e.readSelectedExportedDrumConfig()
            : e.selectedExportedDrumConfig,
          drumMachine: e.drumMachine,
          boundaryPorts: e.boundaryPorts,
          suppressLegacyDrumWhenStableMusicLaneBeatRunning:
            e.readStableMusicLaneBeatWorkletOnly?.() === !0
        });
        vIe(f.args);
        if (
          r.bassActive &&
          r.bassPatternMode !== "clip" &&
          typeof __xenSetBassPlayhead === "function"
        )
          __xenSetBassPlayhead({
            ctx: e.audioCtx,
            step: p.absoluteStep,
            time: p.timeSec,
            bars: 1,
            bpm: r.quantizeBpm || 120,
            source: "live"
          });
        ((l += 1), (c += 1));
      }
      (l * i < o.scheduleUntilSec && fr("stable-rhythm-prefill-capped", 1),
        (e.nexusRefs.current.nextAbsoluteStep = l),
        (t = window.setTimeout(n, a.tickConfig.timerIntervalMs)));
    };
    return (
      n(),
      () => {
        ((stopped = true),
          window.clearTimeout(t),
          __XenLiveTempo.halt(),
          e.clearStableRhythmMetronomeTimeouts());
      }
    );
  },
  xIe = (/** @type {import('../ts/live/rhythmScheduler').RhythmSchedulerInput} */ e) => {
    const live = P.useRef(e);
    live.current = e;
    P.useEffect(() => {
      if (!e.audioCtx || !e.nexusActive) return;
      const t = e.audioCtx,
        n = e.schedulerLoop.nexusParamsRef,
        r = e.schedulerLoop.nexusRefs,
        a = D9(t, e.ensureDrumMixBus(t)),
        o = jPe({
          bassNoteAction: { ...e.bassNoteAction, audioCtx: t },
          myzelLayerStepAction: {
            ...e.myzelLayerStepAction,
            audioCtx: t,
            __xenLiveRhythmArgs: live,
            resolveBaseHz: () =>
              e.myzelLayerStepAction.bassRootMode === "fixed"
                ? e.myzelLayerStepAction.bassRootHz
                : e.myzelLayerStepAction.readInterpreterMyzelBaseHz()
          },
          boundaryPorts: {
            ...e.boundaryPorts,
            scheduleStableRhythmMetronomePulse: (/** @type {Parameters<import('../ts/live/rhythmScheduler').RhythmActionPorts['scheduleStableRhythmMetronomePulse']>} */ ...args) =>
              live.current.boundaryPorts.scheduleStableRhythmMetronomePulse?.(...args),
            readDrumStyle: () =>
              Q9({
                drumEdge: n.current.drumEdge,
                drumSoftness: n.current.drumSoftness,
                drumAir: n.current.drumAir,
                drumSnap: n.current.drumSnap,
                grooveSwing: n.current.grooveSwing
              }),
            resolveCurrentBassRootHz: () =>
              IPe({
                bassRootMode: n.current.bassRootMode,
                bassRootHz: n.current.bassRootHz,
                cursorY: r.current.cursorY,
                freqFromY: e.freqFromY
              }),
            resolveGrooveState: (i) => vH(e.myceliumSnapshotRef.current, i),
            readQuantizeBpm: () => __XenLiveTempo.bpmNow(n.current.quantizeBpm),
            readMetronomeAudioNowSec: () => t.currentTime
          },
          schedulerLoop: {
            ...e.schedulerLoop,
            audioCtx: t,
            drumMachine: a,
            readSelectedExportedDrumConfig: () =>
              live.current.schedulerLoop.selectedExportedDrumConfig,
            clearStableRhythmMetronomeTimeouts: (/** @type {[]} */ ...args) =>
              live.current.schedulerLoop.clearStableRhythmMetronomeTimeouts?.(...args),
            readStableMusicLaneBeatWorkletOnly: () =>
              live.current.readStableMusicLaneBeatWorkletOnly?.()
          }
        });
      const clipPlayer = __f48BassClipPlayer(
        t,
        o.bassNoteAction.playBassNote,
        e.boundaryPorts.readBassClipById,
        () => n.current
      );
      o.boundaryPorts.actionPorts.scheduleBassClipStep = (args) => clipPlayer.schedule(args);
      const stop = AIe(o.schedulerLoopArgs);
      return () => {
        stop();
        clipPlayer.dispose();
      };
    }, [e.audioCtx, e.nexusActive]);
  };
