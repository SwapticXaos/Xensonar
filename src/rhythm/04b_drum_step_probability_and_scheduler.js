/**
 * Rhythm Drum Step Probability, Pattern Matrix & Scheduler
 * (split from 04_workspace_and_transport.js within js-010-main-bundle)
 *
 * Owns 6-lane drum step matrices, deterministic per-step probability gating
 * (__f53StepAllowed), and live rhythm transport scheduling helpers.
 */

const wPe = ["kick", "snare", "hatClosed", "hatOpen", "clap", "perc"];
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
function CPe(e = jT) {
  const t = new WeakMap();
  let n = 0,
    r = 0;
  const getEntry = (i, s) => {
    const l = t.get(i);
    if (l && l.laneSettings === s) return ((n += 1), l);
    r += 1;
    const c = e(RPe(i, s)),
      entry = { laneSettings: s, program: c, bucketSteps: 0, buckets: null };
    return (t.set(i, entry), entry);
  };
  return {
    resolve: (i, s) => getEntry(i, s).program,
    resolveBuckets: (i, s, totalSteps) => {
      const ent = getEntry(i, s),
        f = Math.max(1, totalSteps | 0);
      if (ent.buckets && ent.bucketSteps === f) return ent;
      const buckets = Array.from({ length: f }, () => []);
      GT(ent.program, (ev) => {
        const ratio = ((ev.startRatio % 1) + 1) % 1,
          idx = Math.min(f - 1, Math.max(0, Math.floor(ratio * f)));
        buckets[idx].push({ ...ev, startRatio: ratio });
      });
      ent.bucketSteps = f;
      ent.buckets = buckets;
      return ent;
    },
    stats: () => ({ hits: n, misses: r })
  };
}
const kPe = CPe(),
  Rp = (e, t, n) => Math.min(n, Math.max(t, e));
function PPe(e) {
  const t = OT({ laneId: e.laneId, laneSettings: e.laneSettings });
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
function IPe(e) {
  const heldRoot = __xenKeyboardFoundationDetach.rootHz();
  return __XenBassGrid.resolveBassRoot(
    e.bassRootMode,
    e.bassRootHz,
    heldRoot ?? e.freqFromY(e.cursorY)
  );
}
function Q9(e) {
  return {
    edge: Rp(e.drumEdge ?? Kn.edge, 0, 1),
    softness: Rp(e.drumSoftness ?? Kn.softness, 0, 1),
    air: Rp(e.drumAir ?? Kn.air, 0, 1),
    snap: Rp(e.drumSnap ?? Kn.snap, 0, 1),
    swing: Rp(e.grooveSwing ?? Kn.swing, 0, 1),
    pan: Kn.pan,
    decayScale: __f48RackParams.drumDecay,
    chokeGroup: Kn.chokeGroup
  };
}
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
function LPe(e) {
  return { classicOffbeat: 0.04, rolling: 0.36, gallop: 0.62, tripletGhost: 0.72, darkForest: 0.9 }[
    e
  ];
}
function BPe(e) {
  return {
    barIndex: e.barIndex,
    seed: e.seed,
    rootHz: e.rootHz,
    stepCount: 16,
    baseSwing: 0.02 + e.swing * 0.08,
    styleMorph: LPe(e.style),
    density: Rp(0.68 + e.bassGrit * 0.16 + e.pressure * 0.1, 0, 1),
    descriptors: e.descriptors,
    pitchMode: e.pitchMode,
    tuningId: e.tuningId
  };
}
function DPe(e) {
  const { pattern: t, step: n, time: r, bassLevel: a, quantizeBpm: o, playBassNote: i } = e,
    s = t.swing * 0.028,
    l = n % 2 === 1 ? s : -s * 0.18,
    c = Math.max(0, r + l),
    d = t.steps[n % t.steps.length];
  if (!d?.active) return;
  const p = t.rootHz * (d.pitchRatio ?? Math.pow(2, (d.semitone + d.octave * 12) / 12)),
    b = (60 / Math.max(40, o) / 4) * Rp(0.22 + d.length * 1.25, 0.12, 1.7);
  i(c, p, a * (d.ghost ? 0.64 : 1), b, d.accent, { glideToNext: d.glideToNext, ghost: d.ghost });
} /* BASS-V2-01 (zone HOT, built once per note on the main thread like the classic voice): one description of a modern bass note,
   played by the resident bass worklet (host.note(plan)) or, where the worklet is not there (offline renders, start-up), by the same
   timelines on native nodes, so a live note and an export sound alike. Timeline entries: [kind, time, value, tau] with kind
   0 set · 1 linear ramp · 2 exponential ramp · 3 set target (the AudioParam calls). The classic voices keep their own path. */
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
    n = Math.max(1, Math.min(3, voice.uni | 0 || 1)),
    sp = voice.spread || 0,
    drop = voice.pdrop > 1 ? voice.pdrop : 1,
    pdec = voice.pdec || 0.04;
  const hasTrueGlide =
    Number.isFinite(glideTargetHz) && glideTargetHz > 0 && Math.abs(glideTargetHz - hz) > 0.05;
  const glideMul = hasTrueGlide ? Math.max(0.125, Math.min(8, glideTargetHz / hz)) : 1.122;
  const glideMulB = hasTrueGlide ? glideMul : 1.118 / 1.004;
  const glideEnd =
    glide || hasTrueGlide
      ? Math.min(
          at + length * (hasTrueGlide ? 0.82 : 0.42),
          at + (Number.isFinite(voice.glide) ? voice.glide : hasTrueGlide ? 0.12 : 0.08)
        )
      : 0;
  const fq = (f, to) => {
    const l =
      drop > 1
        ? [
            [0, at, f * drop],
            [2, at + pdec, f]
          ]
        : [[0, at, f]];
    if (glideEnd) l.push([2, drop > 1 ? Math.max(glideEnd, at + pdec + 1e-3) : glideEnd, to]);
    return l;
  };
  const fm = Number.isFinite(voice.fm) && voice.fm > 0 ? voice.fm : 0;
  const osc = [],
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
  const sub = Me(params.bassSub ?? 1, 0, 1.5) * voice.sub;
  const subWave = __xenBassVoiceWaves.includes(voice.subWave) ? voice.subWave : "sine";
  if (sub > 0.001)
    osc.push({
      type: subWave,
      w: Math.fround(sub),
      freq: fq(hz / 2, hasTrueGlide ? (hz / 2) * glideMul : hz / 2)
    });
  const envelope =
    Me(params.bassEnvelope ?? 1, 0, 2) * (Number.isFinite(voice.fenv) ? voice.fenv : 1);
  const ftrack = Number.isFinite(voice.ftrack) ? voice.ftrack : 1;
  const refHz = ftrack === 1 ? hz : Math.pow(hz, ftrack) * Math.pow(65.406, 1 - ftrack);
  const cutMul = Number.isFinite(cutoffScale) && cutoffScale > 0 ? Me(cutoffScale, 0.35, 2.4) : 1;
  const low = Me(
      refHz * (0.95 + tone * 1.4) * voice.color * cutMul,
      cutMul < 1 ? 60 : 80,
      cutMul > 1 ? 3200 : 2200
    ),
    high = Me(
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
      Me(params.bassResonance ?? 0, 0, 1) * 4 +
      (voice.res || 0) * 6) *
    (poles === 4 ? 0.6 : 1);
  const drive = Me(grit + (voice.drive || 0), 0, 1),
    att = Math.max(0, voice.att || 0),
    L = Math.max(1e-4, level * (ghost ? 0.42 : 0.72 + accent * 0.5));
  const hasAdsr = Number.isFinite(voice.sus) || Number.isFinite(voice.rel);
  const tau = Number.isFinite(voice.rel)
    ? Math.max(0.005, voice.rel)
    : (ghost ? 0.016 : 0.024) + (1 - tone) * 0.02;
  const sus = Number.isFinite(voice.sus) ? Me(voice.sus, 0.05, 1) : 1;
  let gain;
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
  const extraTail = Number.isFinite(voice.rel) ? Math.min(0.45, voice.rel * 2.2) : 0;
  const m = {
    at,
    stop: at + length + extraTail,
    osc,
    mix: Math.fround(((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain),
    grit: classic || drive > 0.001 ? drive : null,
    filterFreq: [
      [0, at, Me(low + (high - low) * envelope, cutMul < 1 ? 60 : 80, cutMul > 1 ? 9000 : 7000)],
      [2, at + length * (Number.isFinite(voice.fdec) ? voice.fdec : 0.58), low]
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
function __xenBassV2Native(ctx, plan, dest, send, audition) {
  const nodes = [],
    sources = [],
    disposers = [],
    own = (x) => (nodes.push(x), x);
  const apply = (param, list) => {
    for (const [k, t, v, tau] of list) {
      if (k === 0) param.setValueAtTime(v, t);
      else if (k === 1) param.linearRampToValueAtTime(v, t);
      else if (k === 2) param.exponentialRampToValueAtTime(v, t);
      else param.setTargetAtTime(v, t, tau);
    }
  };
  const mix = own(ctx.createGain());
  mix.gain.value = plan.mix;
  let into = mix;
  if (plan.grit !== null) {
    const sh = own(ctx.createWaveShaper());
    sh.curve = NPe.get(plan.grit);
    mix.connect(sh);
    into = sh;
  }
  const ftype = plan.ftype || "lowpass";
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
  if (plan.fm > 0 && plan.fmOsc) {
    fmSource = own(ctx.createOscillator());
    sources.push(fmSource);
    fmSource.type = plan.fmOsc.type;
    apply(fmSource.frequency, plan.fmOsc.freq);
    if (audition) fmSource.detune.setValueAtTime(__XenBassPitch.snapshot(), plan.at);
    else disposers.push(__XenBassPitch.register(ctx, fmSource.detune));
    fmGain = own(ctx.createGain());
    fmGain.gain.value = Number.isFinite(plan.fmHz)
      ? plan.fmHz
      : (plan.osc[0]?.freq?.[0]?.[2] || 55) * plan.fm * 2.5;
    fmSource.connect(fmGain);
  }
  for (const o of plan.osc) {
    const src = own(ctx.createOscillator());
    sources.push(src);
    src.type = o.type;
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
const NPe = new ML(64, (e) => globalThis.__XenCurves.tanh(0.65 + e * 2.6, 1024, false)),
  OPe = (e) => {
    const ctx = e.audioCtx;
    return {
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
          tone = Me(params.bassTone ?? 0.48, 0, 1),
          grit = Me(params.bassGrit ?? 0.18, 0, 1),
          ghost = !!options?.ghost;
        const voice = __xenBassVoiceResolve(params),
          classic = voice.classicMode === true;
        const length = Me(duration * (params.bassDecay ?? 1), 0.025, 8),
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
        const resolveBassPsySend = (primary, source = null) => {
          if (!primary) return null;
          if (!e.enterHoldPsyFxEnabled || !e.enterHoldRef.current) return null;
          e.ensureEnterHoldPsyFxDevice(ctx);
          const send = e.enterHoldPsyFxSendsRef.current.bass;
          if (!send) return null;
          if (!e.bassDestination && __XenPan.tap(ctx, "bass", primary, source, send)) return null;
          return __XenPan.route(ctx, "bass", send);
        };
        /* BASS-V2-01 / BASS-DAW-01: modern voices and per-note DAW locks (True Glide / Cutoff) share one note plan across worklet and native fallback */
        const hasDawLocks =
          (Number.isFinite(options?.cutoffScale) && Math.abs(options.cutoffScale - 1) > 1e-4) ||
          (Number.isFinite(options?.glideTargetHz) && options.glideTargetHz > 0);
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
              osc = [];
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
            const sub = Me(params.bassSub ?? 1, 0, 1.5) * voice.sub;
            if (sub > 0.001)
              osc.push({ type: "sine", w: Math.fround(sub), freq: [[0, at, hz / 2]] });
            const envelope = Me(params.bassEnvelope ?? 1, 0, 2),
              low = Me(hz * (0.95 + tone * 1.4) * voice.color, 80, 2200),
              high = Me(hz * (1.8 + tone * 3.8) * (0.9 + accent * 0.25) * voice.color, 120, 4200);
            const id = host.note({
              at,
              stop: at + length,
              osc,
              mix: Math.fround(((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain),
              grit: classic || grit > 0.001 ? grit : null,
              send,
              detuneFixed: e.bassVoiceAudition === true ? __XenBassPitch.snapshot() : null,
              filterFreq: [
                [0, at, Me(low + (high - low) * envelope, 80, 7000)],
                [2, at + length * 0.58, low]
              ],
              filterQ: [
                [
                  0,
                  at,
                  (ghost ? 0.35 : 0.55) +
                    grit * 1.1 +
                    accent * 0.22 +
                    Me(params.bassResonance ?? 0, 0, 1) * 4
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
        const nodes = [],
          sources = [],
          pitchDisposers = [];
        const own = (node) => (nodes.push(node), node),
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
        const sub = Me(params.bassSub ?? 1, 0, 1.5) * voice.sub;
        if (sub > 0.001) oscillator("sine", hz / 2, sub);
        mix.gain.value = ((ghost ? 0.46 : 0.7) + grit * 0.16) * voice.gain;
        filter.type = "lowpass";
        const envelope = Me(params.bassEnvelope ?? 1, 0, 2),
          low = Me(hz * (0.95 + tone * 1.4) * voice.color, 80, 2200),
          high = Me(hz * (1.8 + tone * 3.8) * (0.9 + accent * 0.25) * voice.color, 120, 4200);
        filter.frequency.setValueAtTime(Me(low + (high - low) * envelope, 80, 7000), at);
        filter.frequency.exponentialRampToValueAtTime(low, at + length * 0.58);
        filter.Q.setValueAtTime(
          (ghost ? 0.35 : 0.55) +
            grit * 1.1 +
            accent * 0.22 +
            Me(params.bassResonance ?? 0, 0, 1) * 4,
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
  _Pe = (original) => ({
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
        : e.resolveBaseHz();
      e.ensureMyzelSynth(original.audioCtx);
      const i = e.myceliumSnapshotRef.current,
        s = Me(i.constellationFlux ?? 0, 0, 1);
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
        p = Me(e.myzelInterpreterMix.weaveBlend, 0, 1),
        f = Me(e.myzelInterpreterMix.constellationBlend, 0, 1),
        b = e.myceliumSnapshotRef.current,
        g = Me(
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
        M = Me(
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
  zPe = (e) => ({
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
  jPe = (e) => {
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
function __xenLiveTempoTick(e, r, pressure, lt) {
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
  let l = e.nexusRefs.current.nextAbsoluteStep;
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
function sE(e, t, n) {
  return Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t;
}
function HPe(e) {
  return e === "critical" ? 0.94 : e === "brake" ? 0.76 : e === "watch" ? 0.48 : 0;
}
function VPe(e = {}) {
  const t = sE(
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
function WPe(e) {
  const t = Math.max(0.001, e.stepDurationSec),
    n = Number.isFinite(e.audioNowSec) ? e.audioNowSec : 0,
    r = sE(e.minAheadSec ?? 0.02, 0.008, 0.06),
    a = sE(e.targetHorizonSec ?? Math.max(0.32, Math.min(0.72, t * 6)), 0.16, 3.2),
    o = Math.max(2, Math.min(28, Math.round(e.maxStepsPerTick ?? 12))),
    i = Math.max(0, Math.floor(Number.isFinite(e.nextStep) ? e.nextStep : 0)),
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
function qPe(e) {
  const t = sM({
      audioCtx: e.audioCtx,
      bpm: e.bpm,
      quantizeGrid: 16,
      currentAnchorSec: GPe,
      laneId: Gj.RHYTHM_PATTERN
    }),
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
      a(e);
    } catch {
      ((r += 1), fr("stable-rhythm-shadow-plan-fault", 1));
    }
  return { executed: r < n.length, staleDropped: !1, faults: r };
}
const UPe = (e) => ({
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
  KPe = (e) => e,
  $Pe = (e) => e.actionPort,
  XPe = (e) =>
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
  YPe = (e) => $Pe({ actionPort: e }),
  JPe = (e) => ({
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
const eIe = (e) => {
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
        ? (s = r.generatorMeta.rootHz ?? e.rootHz)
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
  K9 = (e) =>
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
  tIe = (e) => (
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
  lE = (e) => (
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
  Sk = (e) => ({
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
  nIe = (e) => {
    const t =
        e.currentBarIndex !== e.barIndex ||
        !e.currentPattern ||
        (e.currentPattern.pitchMode ?? "classic-semitone") !==
          (e.pitchMode === "follow-grid" ? "follow-grid" : "classic-semitone") ||
        (e.currentPattern.tuningId ?? "12edo") !== (e.tuningId || "12edo"),
      n = t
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
        : e.currentPattern;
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
  rIe = (e) => {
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
  $9 = (e) => {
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
  aIe = (e) => $9({ kind: "bass", ...e }),
  X9 = (e) => {
    const t = e.seedBase ^ e.seedSalt,
      n = XJ(e.pattern);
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
  oIe = (e) => {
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
  Y9 = (e) =>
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
  iIe = (e) => $9({ kind: "drum", ...e }),
  sIe = (e) => {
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
      d =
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
          runtimeGlobalKit: live.kit || l.drumKit,
          laneKitOverrides: live.laneKitOverrides || l.drumLaneKitOverrides,
          laneSettings: live.laneSettings || {}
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
  lIe = (e) => {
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
  uIe = (e, t) => cIe.find((n) => n.domain === e && n.branchKind === t) ?? null,
  V1 = (e, t) => {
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
  dIe = (e) => {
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
  mIe = (e) => {
    const t = e.frame;
    e.callPlanObserver &&
      e.callPlanObserver(
        dIe({ frame: t, selectedExportedDrumConfig: e.selectedExportedDrumConfig })
      );
    const n = YPe({
      scheduleMetronomePulse: (r) => {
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
  pIe = (e) => ({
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
  hIe = (e) =>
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
  fIe = (e) => {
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
  gIe = (e) => ({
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
  bIe = (e) => ({
    probeKind: "app-stable-rhythm-lane-scheduler-bass-step-voice-values-builder-probe",
    values: {
      bassLevel: e.bassLevel,
      bassGrit: e.bassGrit ?? 0.18,
      rootHz: e.rootHz,
      stepDurationSec: e.stepDurationSec
    },
    schedulingStillBoundaryOwned: !0,
    audioOwned: !1,
    runtimeOwned: !1
  }),
  yIe = (e) => ({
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
  SIe = (e) => {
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
        stepDurationSec: e.stepDurationSec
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
  vIe = (e) => {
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
  AIe = (e) => {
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
  xIe = (e) => {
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
            scheduleStableRhythmMetronomePulse: (...args) =>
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
            clearStableRhythmMetronomeTimeouts: (...args) =>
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
function MIe() {
  const e = P.useRef(null),
    t = P.useRef(null),
    n = P.useRef(-1),
    r = P.useRef(-1),
    a = P.useRef(367127),
    o = P.useRef(null),
    i = P.useRef(-1),
    s = P.useRef({ id: "", clip: null }),
    l = P.useRef({ clipId: "", barIndex: -1, rootHz: 49 });
  return P.useMemo(
    () => ({
      rhythmForgeDrumPatternRef: e,
      rhythmForgeBassPatternRef: t,
      rhythmForgeDrumBarIndexRef: n,
      rhythmForgeBassBarIndexRef: r,
      rhythmForgeSeedRef: a,
      psyBassPatternRef: o,
      psyBassBarIndexRef: i,
      bassClipPlaybackCacheRef: s,
      bassClipBarRootRef: l
    }),
    []
  );
}
const J9 = 1,
  wIe = Object.freeze({
    dusty_tape: Object.freeze({
      kickPitchStart: 128,
      kickPitchEnd: 38,
      kickDecay: 0.18,
      kickDrive: 1.7,
      kickOsc: "sine",
      kickClickHz: 1580,
      snareToneHz: 180,
      snareNoiseHz: 2400,
      snareOsc: "triangle",
      hatHz: 7600,
      hatDecay: 0.075,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 1,
      hatNoiseMix: 1,
      noiseColor: 0.85,
      clapBursts: 3,
      clapSpacing: 0.012,
      percRatio: 1.33,
      percOsc: "sine",
      percDecay: 0.1
    }),
    membrane_box: Object.freeze({
      kickPitchStart: 112,
      kickPitchEnd: 30,
      kickDecay: 0.22,
      kickDrive: 1.4,
      kickOsc: "sine",
      kickClickHz: 1440,
      snareToneHz: 208,
      snareNoiseHz: 2100,
      snareOsc: "sine",
      hatHz: 6900,
      hatDecay: 0.09,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.86,
      hatNoiseMix: 1.04,
      noiseColor: 0.72,
      clapBursts: 3,
      clapSpacing: 0.013,
      percRatio: 1.18,
      percOsc: "sine",
      percDecay: 0.11
    }),
    glass_metal: Object.freeze({
      kickPitchStart: 142,
      kickPitchEnd: 48,
      kickDecay: 0.14,
      kickDrive: 2.1,
      kickOsc: "triangle",
      kickClickHz: 1920,
      snareToneHz: 250,
      snareNoiseHz: 3600,
      snareOsc: "triangle",
      hatHz: 9800,
      hatDecay: 0.055,
      hatOscA: "triangle",
      hatOscB: "triangle",
      hatMetalMix: 1.18,
      hatNoiseMix: 0.86,
      noiseColor: 1,
      clapBursts: 3,
      clapSpacing: 0.011,
      percRatio: 1.72,
      percOsc: "triangle",
      percDecay: 0.085
    }),
    asphalt_punch: Object.freeze({
      kickPitchStart: 154,
      kickPitchEnd: 41,
      kickDecay: 0.16,
      kickDrive: 2.45,
      kickOsc: "sine",
      kickClickHz: 1980,
      snareToneHz: 196,
      snareNoiseHz: 2820,
      snareOsc: "triangle",
      hatHz: 8400,
      hatDecay: 0.06,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.2,
      hatNoiseMix: 0.82,
      noiseColor: 0.78,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 1.26,
      percOsc: "triangle",
      percDecay: 0.08
    }),
    velvet_breaks: Object.freeze({
      kickPitchStart: 102,
      kickPitchEnd: 28,
      kickDecay: 0.24,
      kickDrive: 1.18,
      kickOsc: "sine",
      kickClickHz: 1260,
      snareToneHz: 164,
      snareNoiseHz: 1820,
      snareOsc: "sine",
      hatHz: 6e3,
      hatDecay: 0.11,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.52,
      hatNoiseMix: 1.08,
      noiseColor: 0.6,
      clapBursts: 3,
      clapSpacing: 0.014,
      percRatio: 1.08,
      percOsc: "sine",
      percDecay: 0.14
    }),
    neon_arc: Object.freeze({
      kickPitchStart: 136,
      kickPitchEnd: 52,
      kickDecay: 0.13,
      kickDrive: 1.95,
      kickOsc: "triangle",
      kickClickHz: 2380,
      snareToneHz: 282,
      snareNoiseHz: 4220,
      snareOsc: "square",
      hatHz: 11e3,
      hatDecay: 0.05,
      hatOscA: "sawtooth",
      hatOscB: "triangle",
      hatMetalMix: 1.42,
      hatNoiseMix: 0.74,
      noiseColor: 1.05,
      clapBursts: 5,
      clapSpacing: 0.007,
      percRatio: 1.88,
      percOsc: "triangle",
      percDecay: 0.068
    }),
    bronze_static: Object.freeze({
      kickPitchStart: 118,
      kickPitchEnd: 34,
      kickDecay: 0.21,
      kickDrive: 1.62,
      kickOsc: "triangle",
      kickClickHz: 1710,
      snareToneHz: 228,
      snareNoiseHz: 3040,
      snareOsc: "triangle",
      hatHz: 8800,
      hatDecay: 0.08,
      hatOscA: "triangle",
      hatOscB: "square",
      hatMetalMix: 1.26,
      hatNoiseMix: 0.92,
      noiseColor: 0.92,
      clapBursts: 4,
      clapSpacing: 0.011,
      percRatio: 1.62,
      percOsc: "triangle",
      percDecay: 0.11
    }),
    resin_tom: Object.freeze({
      kickPitchStart: 96,
      kickPitchEnd: 26,
      kickDecay: 0.26,
      kickDrive: 1.34,
      kickOsc: "sine",
      kickClickHz: 1180,
      snareToneHz: 146,
      snareNoiseHz: 1620,
      snareOsc: "sine",
      hatHz: 5200,
      hatDecay: 0.12,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.4,
      hatNoiseMix: 1.16,
      noiseColor: 0.56,
      clapBursts: 2,
      clapSpacing: 0.016,
      percRatio: 0.94,
      percOsc: "sine",
      percDecay: 0.16
    }),
    paper_spark: Object.freeze({
      kickPitchStart: 126,
      kickPitchEnd: 44,
      kickDecay: 0.15,
      kickDrive: 1.52,
      kickOsc: "triangle",
      kickClickHz: 2120,
      snareToneHz: 214,
      snareNoiseHz: 3380,
      snareOsc: "square",
      hatHz: 9700,
      hatDecay: 0.045,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 0.98,
      hatNoiseMix: 1.22,
      noiseColor: 1,
      clapBursts: 4,
      clapSpacing: 0.008,
      percRatio: 1.44,
      percOsc: "triangle",
      percDecay: 0.072
    }),
    analog_pressure: Object.freeze({
      kickPitchStart: 118,
      kickPitchEnd: 31,
      kickDecay: 0.3,
      kickDrive: 1.95,
      kickOsc: "sine",
      kickClickHz: 1020,
      snareToneHz: 156,
      snareNoiseHz: 2050,
      snareOsc: "triangle",
      hatHz: 5400,
      hatDecay: 0.115,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.42,
      hatNoiseMix: 0.84,
      noiseColor: 0.62,
      clapBursts: 2,
      clapSpacing: 0.018,
      percRatio: 1.02,
      percOsc: "sine",
      percDecay: 0.18
    }),
    electro_snap: Object.freeze({
      kickPitchStart: 165,
      kickPitchEnd: 53,
      kickDecay: 0.115,
      kickDrive: 2.18,
      kickOsc: "triangle",
      kickClickHz: 2740,
      snareToneHz: 264,
      snareNoiseHz: 4450,
      snareOsc: "square",
      hatHz: 10800,
      hatDecay: 0.039,
      hatOscA: "sawtooth",
      hatOscB: "square",
      hatMetalMix: 1.24,
      hatNoiseMix: 0.94,
      noiseColor: 1.1,
      clapBursts: 5,
      clapSpacing: 0.006,
      percRatio: 1.92,
      percOsc: "triangle",
      percDecay: 0.054
    }),
    metal_ritual: Object.freeze({
      kickPitchStart: 146,
      kickPitchEnd: 43,
      kickDecay: 0.23,
      kickDrive: 2.07,
      kickOsc: "triangle",
      kickClickHz: 1630,
      snareToneHz: 265,
      snareNoiseHz: 3560,
      snareOsc: "triangle",
      hatHz: 10200,
      hatDecay: 0.1,
      hatOscA: "sawtooth",
      hatOscB: "triangle",
      hatMetalMix: 1.32,
      hatNoiseMix: 0.85,
      noiseColor: 0.92,
      clapBursts: 3,
      clapSpacing: 0.017,
      percRatio: 1.7,
      percOsc: "triangle",
      percDecay: 0.32
    }),
    wood_skin: Object.freeze({
      kickPitchStart: 106,
      kickPitchEnd: 34,
      kickDecay: 0.29,
      kickDrive: 1.3,
      kickOsc: "sine",
      kickClickHz: 1090,
      snareToneHz: 187,
      snareNoiseHz: 1650,
      snareOsc: "sine",
      hatHz: 4750,
      hatDecay: 0.09,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.34,
      hatNoiseMix: 0.92,
      noiseColor: 0.62,
      clapBursts: 2,
      clapSpacing: 0.021,
      percRatio: 1.22,
      percOsc: "sine",
      percDecay: 0.22
    }),
    dust_circuit: Object.freeze({
      kickPitchStart: 178,
      kickPitchEnd: 51,
      kickDecay: 0.12,
      kickDrive: 2.65,
      kickOsc: "square",
      kickClickHz: 2910,
      snareToneHz: 243,
      snareNoiseHz: 4100,
      snareOsc: "square",
      hatHz: 11050,
      hatDecay: 0.051,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.22,
      hatNoiseMix: 0.94,
      noiseColor: 1.13,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 2.12,
      percOsc: "square",
      percDecay: 0.095
    }),
    tonal_percussion: Object.freeze({
      kickPitchStart: 130,
      kickPitchEnd: 49,
      kickDecay: 0.25,
      kickDrive: 1.57,
      kickOsc: "sine",
      kickClickHz: 1210,
      snareToneHz: 262,
      snareNoiseHz: 2600,
      snareOsc: "triangle",
      hatHz: 7700,
      hatDecay: 0.12,
      hatOscA: "triangle",
      hatOscB: "sine",
      hatMetalMix: 0.7,
      hatNoiseMix: 0.76,
      noiseColor: 0.73,
      clapBursts: 2,
      clapSpacing: 0.024,
      percRatio: 1.48,
      percOsc: "triangle",
      percDecay: 0.29
    }),
    "909_reactor": Object.freeze({
      kickPitchStart: 215,
      kickPitchEnd: 47,
      kickDecay: 0.29,
      kickDrive: 2.38,
      kickOsc: "sine",
      kickClickHz: 2300,
      snareToneHz: 191,
      snareNoiseHz: 3220,
      snareOsc: "triangle",
      hatHz: 10100,
      hatDecay: 0.105,
      hatOscA: "square",
      hatOscB: "sawtooth",
      hatMetalMix: 1.27,
      hatNoiseMix: 0.97,
      noiseColor: 1.07,
      clapBursts: 4,
      clapSpacing: 0.009,
      percRatio: 1.42,
      percOsc: "triangle",
      percDecay: 0.09
    }),
    "808_sub_chamber": Object.freeze({
      kickPitchStart: 132,
      kickPitchEnd: 42,
      kickDecay: 0.78,
      kickDrive: 1.13,
      kickOsc: "sine",
      kickClickHz: 1020,
      snareToneHz: 165,
      snareNoiseHz: 1820,
      snareOsc: "sine",
      hatHz: 6760,
      hatDecay: 0.092,
      hatOscA: "triangle",
      hatOscB: "square",
      hatMetalMix: 0.67,
      hatNoiseMix: 1.03,
      noiseColor: 0.7,
      clapBursts: 3,
      clapSpacing: 0.013,
      percRatio: 1.12,
      percOsc: "sine",
      percDecay: 0.19
    }),
    "606_acid_circuit": Object.freeze({
      kickPitchStart: 205,
      kickPitchEnd: 57,
      kickDecay: 0.19,
      kickDrive: 1.42,
      kickOsc: "sine",
      kickClickHz: 2820,
      snareToneHz: 221,
      snareNoiseHz: 3820,
      snareOsc: "triangle",
      hatHz: 11100,
      hatDecay: 0.047,
      hatOscA: "square",
      hatOscB: "triangle",
      hatMetalMix: 1.1,
      hatNoiseMix: 0.85,
      noiseColor: 1.14,
      clapBursts: 3,
      clapSpacing: 0.008,
      percRatio: 1.71,
      percOsc: "triangle",
      percDecay: 0.072
    })
  }),
  kd = (e, t, n) => Math.min(n, Math.max(t, e)),
  In = (e, t, n) => e + (t - e) * n;
function RIe(e) {
  return {
    edge: kd(e.edge, 0, 1),
    softness: kd(e.softness, 0, 1),
    air: kd(e.air, 0, 1),
    snap: kd(e.snap, 0, 1),
    swing: kd(e.swing, 0, 1),
    pan: kd(e.pan, -1, 1),
    decayScale: kd(e.decayScale, 0.25, 2),
    chokeGroup: e.chokeGroup === "hat" ? "hat" : "none"
  };
}
/* HOTPATH-CLEAN-01: static drum body notes are allocated once, pcmBodyKey (JSON + 6x toFixed) is computed only when read */ const __XEN_DRUM_BODY_NOTES =
  Object.freeze([
    "pan is post-body and intentionally excluded from pcmBodyKey",
    "swing is already timing semantics and does not affect DrumMachine.trigger body rendering",
    "hat choke is cross-event runtime state and intentionally excluded from pcmBodyKey",
    "level remains in pcmBodyKey because current nonlinear voices can change timbre with input level"
  ]);
const _f = (e) => Number(e.toFixed(12)),
  CIe = (e, t, n, r) =>
    JSON.stringify([
      J9,
      e,
      t,
      _f(n),
      _f(r.edge),
      _f(r.softness),
      _f(r.air),
      _f(r.snap),
      _f(r.decayScale)
    ]),
  vk = (e, t, n) => ({
    initialGain: 1e-4,
    peakGain: Math.max(2e-4, e),
    attackSec: Math.max(0.0012, t),
    targetGain: 1e-4,
    targetTimeConstantSec: Math.max(0.004, n)
  }),
  kIe = (e, t, n, r) => {
    const a = e !== "perc",
      o =
        r.chokeGroup !== "hat"
          ? "none"
          : e === "hat_open"
            ? "register-open-hat"
            : e === "hat_closed"
              ? "choke-current-open-hat"
              : "none";
    return {
      contractVersion: J9,
      voice: e,
      kit: t,
      level: n,
      style: r,
      pan: r.pan,
      bodyChannelLayout: "mono-pre-pan",
      sourceNoise: a ? "machine-shared-noise-table-v1" : "none",
      noiseStartsAtOffsetZero: a,
      runtimeInteraction: o,
      runtimeChokeReleaseSec: o === "choke-current-open-hat" ? 0.01 : null,
      get pcmBodyKey() {
        return CIe(e, t, n, r);
      },
      pcmBodyFinite: !0,
      exactPcmCacheRequiresSampleRate: !0,
      exactPcmCacheRequiresNoiseTableIdentity: a,
      notes: __XEN_DRUM_BODY_NOTES
    };
  };
function PIe(e) {
  const t = RIe(e.style),
    n = kd(e.level, 0, 1.5);
  if (n <= 1e-4) return null;
  const r = wIe[e.kit],
    a = kIe(e.voice, e.kit, n, t);
  const xen = __xenExtraRecipe(e.kit, e.voice, t, n);
  if (xen) return { ...a, kind: "extended", xenSpec: xen };
  if (e.voice === "kick") {
    const i = r.kickDrive * In(0.78, 1.22, t.edge),
      s = r.kickDecay * t.decayScale * In(1.18, 0.84, t.snap) * In(1.16, 0.9, 1 - t.softness);
    return {
      ...a,
      kind: "kick",
      bodyOsc: {
        wave: r.kickOsc,
        frequencyStartHz: r.kickPitchStart,
        frequencyEndHz: r.kickPitchEnd,
        gainStart: n,
        gainEnd: 1e-4,
        decaySec: s,
        stopSec: s + 0.02
      },
      click: {
        highpassHz: r.kickClickHz + i * 180 + t.air * 720,
        gainStart: n * In(0.08, 0.22, t.snap),
        gainEnd: 1e-4,
        decaySec: In(0.024, 0.012, t.snap),
        stopSec: 0.02
      },
      driveAmount: i,
      lowpass: {
        startHz: r.kickPitchStart * In(5.4, 6.8, t.air),
        endHz: Math.max(140, r.kickPitchEnd * In(6.2, 7.6, t.air)),
        sweepSec: s
      }
    };
  }
  if (e.voice === "snare") {
    const i = In(0.08, 0.13, t.softness) * t.decayScale,
      s = In(0.08, 0.14, t.softness) * t.decayScale,
      l = In(0.21, 0.12, t.snap) * t.decayScale,
      c = In(0.28, 0.18, t.snap) * t.decayScale;
    return {
      ...a,
      kind: "snare",
      bodyOsc: {
        wave: r.snareOsc,
        frequencyStartHz: r.snareToneHz * In(0.92, 1.12, t.snap),
        frequencyEndHz: r.snareToneHz * In(0.5, 0.72, t.softness),
        frequencyDecaySec: i,
        gainStart: n * In(0.18, 0.34, t.snap),
        gainEnd: 1e-4,
        gainDecaySec: s,
        stopSec: 0.16
      },
      noise: {
        bandpassHz: r.snareNoiseHz * In(0.82, 1.18, t.air),
        bandpassQ: 0.7 + r.noiseColor * 0.75 + t.snap * 0.3,
        highpassHz: 1100 + r.noiseColor * 700 + t.air * 1200,
        gainStart: n * In(0.42, 0.78, t.edge),
        gainEnd: 1e-4,
        gainDecaySec: l,
        stopSec: 0.2
      },
      driveAmount: In(1.05, 2.1, (t.edge + t.snap) * 0.5),
      outputGain: { start: 1, end: 1e-4, decaySec: c }
    };
  }
  if (e.voice === "hat_closed" || e.voice === "hat_open") {
    const i = e.voice === "hat_open",
      s = r.hatHz * In(0.78, 1.14, t.air) * (i ? 0.92 : 0.84),
      l = i ? 0.14 : 0.065;
    return {
      ...a,
      kind: "hat",
      open: i,
      filters: {
        highpassHz: s * In(0.5, 0.7, t.air),
        bandpassHz: s,
        bandpassQ: In(0.55, 0.95, t.edge) * (i ? 0.9 : 1),
        lowpassHz: Math.min(12e3, s * In(0.95, 1.32, t.air) * (i ? 1.12 : 1)),
        lowpassQ: 0.25 + t.edge * 0.12
      },
      noiseGain: r.hatNoiseMix,
      metallic: {
        waveA: r.hatOscA,
        waveB: r.hatOscB,
        frequencyAHz: s * 0.43,
        frequencyBHz: s * 0.57,
        envelope: vk(
          n * In(0.04, 0.12, t.edge) * r.hatMetalMix,
          In(0.0032, 0.0012, t.snap),
          (i ? In(0.042, 0.02, t.snap) : In(0.026, 0.012, t.snap)) * t.decayScale
        )
      },
      driveAmount: In(0.72, 1.8, t.edge),
      outputEnvelope: vk(
        n * (i ? 0.2 : 0.15) * In(0.85, 1.12, t.air),
        In(0.0034, 0.0012, 1 - t.softness),
        (i ? r.hatDecay * In(1.18, 0.76, t.snap) : r.hatDecay * In(0.92, 0.55, t.snap)) *
          t.decayScale
      ),
      sourceStopSec: l
    };
  }
  if (e.voice === "clap") {
    const i = Array.from({ length: r.clapBursts }, (s, l) => {
      const c = l * r.clapSpacing;
      return Object.freeze({
        offsetSec: c,
        highpassHz: r.snareNoiseHz * 0.75 + l * 120 + t.air * 300,
        envelope: vk(
          n * Math.max(0.04, 0.12 - l * 0.024) * In(0.9, 1.15, t.snap),
          In(0.0022, 0.0012, t.snap),
          In(0.034, 0.018, t.snap) * t.decayScale
        ),
        sourceStopSec: c + 0.08
      });
    });
    return { ...a, kind: "clap", bursts: i };
  }
  const o = In(r.percDecay, r.percDecay * 0.7, t.snap) * t.decayScale;
  return {
    ...a,
    kind: "perc",
    oscillator: {
      wave: r.percOsc,
      frequencyStartHz: 280 * r.percRatio,
      frequencyEndHz: 180 * r.percRatio,
      sweepSec: o,
      stopSec: r.percDecay * t.decayScale + 0.02
    },
    bandpass: { frequencyHz: 520 * r.percRatio * In(0.88, 1.2, t.air), q: 3.8 + t.edge * 1.4 },
    gain: {
      start: n * In(0.18, 0.28, t.snap),
      end: 1e-4,
      decaySec: In(r.percDecay * 1.2, r.percDecay * 0.82, t.snap) * t.decayScale
    }
  };
}
function Z9(e) {
  switch (e.kind) {
    case "kick":
      return Math.max(e.bodyOsc.stopSec, e.click.stopSec);
    case "snare":
      return Math.max(e.bodyOsc.stopSec, e.noise.stopSec);
    case "hat":
      return e.sourceStopSec;
    case "clap":
      return e.bursts.reduce((t, n) => Math.max(t, n.sourceStopSec), 0);
    case "perc":
      return e.oscillator.stopSec;
    case "extended":
      return e.xenSpec.durationSec;
  }
}
const as = (e, t, n) => Math.min(n, Math.max(t, e)),
  r7 = (e) => {
    const t = Math.max(1e-6, e.stepDurationSec),
      n = Math.max(1, Math.round(e.cycleStepCount));
    return {
      contractVersion: 1,
      sourceKind: e.sourceKind,
      sourceIdentity: e.sourceIdentity,
      cycleStepCount: n,
      stepDurationSec: t,
      cycleDurationSec: n * t,
      events: [...e.events].sort(
        (r, a) =>
          r.offsetSec - a.offsetSec ||
          r.sourceStepIndex - a.sourceStepIndex ||
          r.eventId.localeCompare(a.eventId)
      ),
      semantics: {
        clockOwnedHere: !1,
        audioOwnedHere: !1,
        rendererOwnedHere: !1,
        eventTimesRelativeToProgramStart: !0,
        parityTarget: "current-drum-machine-trigger-seam",
        notes: e.notes
      }
    };
  };
const LL = 1,
  DIe = 0.5,
  NIe = (e, t, n) => Math.min(n, Math.max(t, e)),
  Ak = (e) => {
    const t = NIe(e, 0.5, 8),
      n = 1024,
      r = new Float32Array(n);
    for (let a = 0; a < n; a += 1) {
      const o = (a / (n - 1)) * 2 - 1;
      r[a] = Math.tanh(o * t);
    }
    return r;
  },
  xk = (e, t, n) => {
    (e.gain.cancelScheduledValues(t),
      e.gain.setValueAtTime(n.initialGain, t),
      e.gain.linearRampToValueAtTime(n.peakGain, t + n.attackSec),
      e.gain.setTargetAtTime(n.targetGain, t + n.attackSec, n.targetTimeConstantSec));
  },
  OIe = (e, t, n, r) => {
    if (r) return r(e, t, n);
    const a = globalThis.OfflineAudioContext;
    if (typeof a != "function")
      throw new Error(
        "OfflineAudioContext unavailable: Drum PCM compilation must run in a WebAudio-capable host"
      );
    return new a(e, t, n);
  },
  _Ie = (e, t) => {
    const n = e.createBuffer(1, t.length, e.sampleRate),
      r = new Float32Array(t.length);
    return (r.set(t), n.copyToChannel(r, 0, 0), n);
  },
  Gn = (e, t) => (e.connect(t), t);
function zIe(e, t, n, r) {
  if (n.kind === "extended") {
    __xenRenderExtended(e, t, 0, n.xenSpec);
    return;
  }
  const a = () => {
    if (!r) throw new Error(`Recipe ${n.pcmBodyKey} requires machine-shared noise data`);
    const l = e.createBufferSource();
    return ((l.buffer = _Ie(e, r)), l);
  };
  if (n.kind === "kick") {
    const l = e.createOscillator(),
      c = e.createGain(),
      d = a(),
      p = e.createBiquadFilter(),
      f = e.createGain(),
      b = e.createGain(),
      g = e.createWaveShaper(),
      y = e.createBiquadFilter();
    ((l.type = n.bodyOsc.wave),
      Gn(l, c),
      Gn(c, b),
      Gn(d, p),
      Gn(p, f),
      Gn(f, b),
      Gn(b, g),
      Gn(g, y),
      Gn(y, t),
      (g.curve = Ak(n.driveAmount)),
      (y.type = "lowpass"),
      y.frequency.setValueAtTime(n.lowpass.startHz, 0),
      y.frequency.exponentialRampToValueAtTime(n.lowpass.endHz, n.lowpass.sweepSec),
      l.frequency.setValueAtTime(n.bodyOsc.frequencyStartHz, 0),
      l.frequency.exponentialRampToValueAtTime(n.bodyOsc.frequencyEndHz, n.bodyOsc.decaySec),
      c.gain.setValueAtTime(n.bodyOsc.gainStart, 0),
      c.gain.exponentialRampToValueAtTime(n.bodyOsc.gainEnd, n.bodyOsc.decaySec),
      (p.type = "highpass"),
      p.frequency.setValueAtTime(n.click.highpassHz, 0),
      f.gain.setValueAtTime(n.click.gainStart, 0),
      f.gain.exponentialRampToValueAtTime(n.click.gainEnd, n.click.decaySec),
      l.start(0),
      l.stop(n.bodyOsc.stopSec),
      d.start(0),
      d.stop(n.click.stopSec));
    return;
  }
  if (n.kind === "snare") {
    const l = e.createOscillator(),
      c = e.createGain(),
      d = a(),
      p = e.createBiquadFilter(),
      f = e.createBiquadFilter(),
      b = e.createGain(),
      g = e.createWaveShaper(),
      y = e.createGain();
    ((l.type = n.bodyOsc.wave),
      Gn(l, c),
      Gn(c, g),
      Gn(d, p),
      Gn(p, f),
      Gn(f, b),
      Gn(b, g),
      Gn(g, y),
      Gn(y, t),
      (g.curve = Ak(n.driveAmount)),
      l.frequency.setValueAtTime(n.bodyOsc.frequencyStartHz, 0),
      l.frequency.exponentialRampToValueAtTime(
        n.bodyOsc.frequencyEndHz,
        n.bodyOsc.frequencyDecaySec
      ),
      c.gain.setValueAtTime(n.bodyOsc.gainStart, 0),
      c.gain.exponentialRampToValueAtTime(n.bodyOsc.gainEnd, n.bodyOsc.gainDecaySec),
      (p.type = "bandpass"),
      p.frequency.setValueAtTime(n.noise.bandpassHz, 0),
      p.Q.setValueAtTime(n.noise.bandpassQ, 0),
      (f.type = "highpass"),
      f.frequency.setValueAtTime(n.noise.highpassHz, 0),
      b.gain.setValueAtTime(n.noise.gainStart, 0),
      b.gain.exponentialRampToValueAtTime(n.noise.gainEnd, n.noise.gainDecaySec),
      y.gain.setValueAtTime(n.outputGain.start, 0),
      y.gain.exponentialRampToValueAtTime(n.outputGain.end, n.outputGain.decaySec),
      l.start(0),
      l.stop(n.bodyOsc.stopSec),
      d.start(0),
      d.stop(n.noise.stopSec));
    return;
  }
  if (n.kind === "hat") {
    const l = a(),
      c = e.createBiquadFilter(),
      d = e.createBiquadFilter(),
      p = e.createBiquadFilter(),
      f = e.createOscillator(),
      b = e.createOscillator(),
      g = e.createGain(),
      y = e.createGain(),
      x = e.createGain(),
      A = e.createWaveShaper(),
      M = e.createGain();
    (Gn(l, c),
      Gn(c, d),
      Gn(d, p),
      Gn(p, y),
      Gn(y, x),
      (f.type = n.metallic.waveA),
      (b.type = n.metallic.waveB),
      Gn(f, g),
      Gn(b, g),
      Gn(g, x),
      Gn(x, A),
      Gn(A, M),
      Gn(M, t),
      (c.type = "highpass"),
      c.frequency.setValueAtTime(n.filters.highpassHz, 0),
      (d.type = "bandpass"),
      d.frequency.setValueAtTime(n.filters.bandpassHz, 0),
      d.Q.setValueAtTime(n.filters.bandpassQ, 0),
      (p.type = "lowpass"),
      p.frequency.setValueAtTime(n.filters.lowpassHz, 0),
      p.Q.setValueAtTime(n.filters.lowpassQ, 0),
      y.gain.setValueAtTime(n.noiseGain, 0),
      f.frequency.setValueAtTime(n.metallic.frequencyAHz, 0),
      b.frequency.setValueAtTime(n.metallic.frequencyBHz, 0),
      xk(g, 0, n.metallic.envelope),
      (A.curve = Ak(n.driveAmount)),
      n.liveOutputEnvelope ? M.gain.setValueAtTime(1, 0) : xk(M, 0, n.outputEnvelope),
      l.start(0),
      l.stop(n.sourceStopSec),
      f.start(0),
      b.start(0),
      f.stop(n.sourceStopSec),
      b.stop(n.sourceStopSec));
    return;
  }
  if (n.kind === "clap") {
    for (const l of n.bursts) {
      const c = a(),
        d = e.createBiquadFilter(),
        p = e.createGain();
      (Gn(c, d),
        Gn(d, p),
        Gn(p, t),
        (d.type = "highpass"),
        d.frequency.setValueAtTime(l.highpassHz, l.offsetSec),
        xk(p, l.offsetSec, l.envelope),
        c.start(l.offsetSec),
        c.stop(l.sourceStopSec));
    }
    return;
  }
  const o = e.createOscillator(),
    i = e.createBiquadFilter(),
    s = e.createGain();
  ((o.type = n.oscillator.wave),
    Gn(o, i),
    Gn(i, s),
    Gn(s, t),
    (i.type = "bandpass"),
    i.frequency.setValueAtTime(n.bandpass.frequencyHz, 0),
    i.Q.setValueAtTime(n.bandpass.q, 0),
    o.frequency.setValueAtTime(n.oscillator.frequencyStartHz, 0),
    o.frequency.exponentialRampToValueAtTime(n.oscillator.frequencyEndHz, n.oscillator.sweepSec),
    s.gain.setValueAtTime(n.gain.start, 0),
    s.gain.exponentialRampToValueAtTime(n.gain.end, n.gain.decaySec),
    o.start(0),
    o.stop(n.oscillator.stopSec));
}
const jIe = (e) => {
  let t = 2166136261;
  const n = new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
  for (let r = 0; r < n.length; r += 1) ((t ^= n[r]), (t = Math.imul(t, 16777619)));
  return (t >>> 0).toString(16).padStart(8, "0");
};
function BL(e) {
  return e ? `fnv1a32:${jIe(e)}:${e.length}` : "none";
}
function DL(e, t, n) {
  const r = e.exactPcmCacheRequiresNoiseTableIdentity ? BL(n) : "not-required";
  return `drum-pcm-v${LL}:${t}:${r}:${e.pcmBodyKey}`;
}
function GIe(e, t = DIe) {
  return Z9(e) + Math.max(0.1, t);
}
const HIe = (e, t) => {
  let n = 0,
    r = 0,
    a = 0;
  for (let o = 0; o < e.length; o += 1) {
    const i = Math.abs(e[o]);
    (i > n && (n = i), o >= t && i > a && (a = i), (r += e[o] * e[o]));
  }
  return { peak: n, rms: Math.sqrt(r / Math.max(1, e.length)), tailPeak: a };
};
async function VIe(e, t) {
  const n = Math.max(8e3, Math.round(t.sampleRate)),
    r = e.exactPcmCacheRequiresNoiseTableIdentity,
    a = r ? (t.noiseTable ?? null) : null;
  if (r && (!a || a.length < n))
    throw new Error(
      `Recipe ${e.pcmBodyKey} requires an explicit shared noise table with at least one second of PCM`
    );
  const o = GIe(e, t.tailMarginSec),
    i = Math.max(1, Math.ceil(o * n)),
    s = OIe(1, i, n, t.offlineContextFactory);
  zIe(s, s.destination, e, a);
  const l = await s.startRendering(),
    c = new Float32Array(l.getChannelData(0)),
    d = Math.min(c.length, Math.ceil(Z9(e) * n)),
    p = HIe(c, d),
    f = r ? BL(a ?? void 0) : "not-required";
  return Object.freeze({
    compilerVersion: LL,
    bodyKey: e.pcmBodyKey,
    cacheKey: DL(e, n, a ?? void 0),
    sampleRate: n,
    noiseTableIdentity: f,
    sourceStopFrame: d,
    frameLength: c.length,
    renderedDurationSec: c.length / n,
    samples: c,
    ...p,
    bodyChannelLayout: "mono-pre-pan",
    panOwnedHere: !1,
    chokeOwnedHere: !1,
    clockOwnedHere: !1,
    productOwnerChanged: !1
  });
}
function tEe() {
  const [e, t] = P.useState(0),
    n = P.useRef([]),
    r = P.useCallback((o, i) => {
      /* LIVEPATH-02: metronomePulse is passed on but read by no component; each pulse re-rendered the whole app once per beat with no visible change (verified by DOM mutation diff). Kept as API, no timer, no state. */ return;
      if (o.step16 % 4 !== 0) return;
      const s = Math.max(0, (o.timeSec - i) * 1e3),
        l = window.setTimeout(() => {
          t((c) => c + 1);
        }, s);
      n.current.push(l);
    }, []),
    a = P.useCallback(() => {
      (n.current.forEach((o) => window.clearTimeout(o)), (n.current = []));
    }, []);
  return P.useMemo(
    () => ({
      metronomePulse: e,
      metronomeTimeoutsRef: n,
      scheduleStableRhythmMetronomePulse: r,
      clearStableRhythmMetronomeTimeouts: a
    }),
    [a, e, r]
  );
}
function nEe(e) {
  const t = H9({
    refs: e.refs,
    waveRadius: e.params.waveRadius,
    waveDecay: e.params.waveDecay,
    baseWaveMaxRadius: e.baseWaveMaxRadius,
    clampValue: e.clampValue
  });
  e.markWaveLaunch();
  const n = e.freqFromY(t.cursorY);
  return (
    (e.resolvePlayAudio
      ? e.resolvePlayAudio({ cursorY: t.cursorY, freq: n })
      : e.playAudio !== !1) && e.playWaveStartSound(n, !1, { waveLaunchX: t.cursorX }),
    t
  );
}
const rEe = ({ gameWidth: e, gameHeight: t }) => ({
    cursorX: e / 2,
    cursorY: t / 2,
    wobble: 0,
    wobblePhase: 0,
    osc: null,
    oscB: null,
    filter: null,
    gain: null,
    gainB: null,
    lfo: null,
    lfoGain: null,
    delayNode: null,
    delayFeedback: null,
    droneGroupBus: null,
    droneRhythmGain: null,
    droneVolumeBus: null,
    droneDriveRefs: null,
    flangerDelay: null,
    flangerFeedback: null,
    flangerLfo: null,
    flangerLfoGain: null,
    flangerWet: null,
    myceliumFormantFilter: null,
    myceliumFormantGain: null,
    myzelCarrierOsc: null,
    myzelSubOsc: null,
    myzelCarrierGain: null,
    myzelSubGain: null,
    myzelBodyGain: null,
    myzelMasterGain: null,
    myzelPan: null,
    myzelDriveGain: null,
    myzelDriveShaper: null,
    myzelColorPostGain: null,
    myzelAirSend: null,
    myzelAirWetGain: null,
    myzelAirDelay: null,
    myzelAirFeedback: null,
    myzelAirHighpass: null,
    myzelLowpass: null,
    myzelFormantFilters: [],
    myzelFormantGains: [],
    myzelOvertoneOscs: [],
    myzelOvertoneGains: [],
    myzelConstellationFilter: null,
    myzelConstellationOscs: [],
    myzelConstellationGains: [],
    room3BodyNoiseSource: null,
    room3BodyNoiseGain: null,
    room3BodyPulseOsc: null,
    room3BodyPulseGain: null,
    room3BodyExciterGain: null,
    room3BodyPreDriveGain: null,
    room3BodyPreDriveShaper: null,
    room3BodyToneBus: null,
    room3BodyHighpass: null,
    room3BodyLowpass: null,
    room3BodyPostDriveShaper: null,
    room3BodyMaster: null,
    room3BodyModeFilters: [],
    room3BodyModeGains: [],
    overtoneMaster: null,
    manualJiMaster: null,
    manualJiOscs: {},
    manualJiGains: {},
    jiOscs: {},
    jiGains: {},
    ripples: [],
    impactRipples: [],
    agents: [],
    sectorPulses: [],
    directedPulses: [],
    nextAbsoluteStep: null,
    noiseBuffer: null,
    _semanticDevice: null,
    _topologicalResonator: null
  }),
  dO = (e) => ({
    cursorX: e.current.cursorX,
    cursorY: e.current.cursorY,
    wobble: e.current.wobble,
    wobblePhase: e.current.wobblePhase
  }),
  aEe = (e, t) => ((e.current.cursorY = t), t),
  oEe = (e) => {
    ((e.current.ripples = []),
      (e.current.sectorPulses = []),
      (e.current.directedPulses = []),
      (e.current.impactRipples = []),
      (e.current.nextAbsoluteStep = null));
  };
function iEe({ nexusParamsRef: e, updateNParams: t }) {
  return {
    setDronePreset: (i) => {
      const l = e.current.droneJIOvertonesByPreset[i] ?? Ud();
      t({ dronePreset: i, droneJIOvertones: { ...l }, ...__xenDronePresetStart(i) });
    },
    setDroneOvertone: (i, s) => {
      const l = e.current.dronePreset,
        c = e.current.droneJIOvertonesByPreset,
        d = { ...(c[l] ?? Ud()), [i]: s };
      t({ droneJIOvertones: d, droneJIOvertonesByPreset: { ...c, [l]: d } });
    },
    setWaveOvertone: (i, s) => {
      t({ waveOvertones: { ...e.current.waveOvertones, [i]: s } });
    },
    applyWaveOvertonePreset: (i) => {
      const s = mH.find((l) => l.value === i);
      s &&
        t({
          waveOvertonesEnabled: i === "empty" ? e.current.waveOvertonesEnabled : !0,
          waveOvertones: { ...s.mix },
          waveOvertoneGlobalLevel: s.globalLevel
        });
    }
  };
}
function sEe(e, t) {
  return t.includes(e) ? t.filter((n) => n !== e) : [...t, e];
}
function __xenGridOffsetValue(value) {
  return Me(value, -50, 50);
}
function __xenGridShiftCents(tuning, offsets) {
  const count = Zd(tuning);
  let total = 0;
  for (let i = 0; i < count; i++) total += offsets?.[i] ?? 0;
  return count ? (total / count) * 10 : 0;
}
function __xenShiftGridOffsets(tuning, offsets, targetCents) {
  const count = Zd(tuning),
    values = Array.from({ length: count }, (_, i) => __xenGridOffsetValue(offsets?.[i] ?? 0));
  if (!Number.isFinite(targetCents) || !count) return values;
  let low = -Infinity,
    high = Infinity;
  for (const value of values) {
    low = Math.max(low, -50 - value);
    high = Math.min(high, 50 - value);
  }
  const delta = Me((targetCents - __xenGridShiftCents(tuning, values)) / 10, low, high);
  return values.map((value) => __xenGridOffsetValue(value + delta));
}
function lEe(e, t, n, r) {
  const a = [...(t ?? Array.from({ length: e }, () => 0))];
  return ((a[n] = __xenGridOffsetValue(r)), a);
}
function cEe(e, t, n) {
  n({ manualGridMutedSteps: WSe(e, t) });
}
function uEe(e) {
  const { params: t, step: n, updateNParams: r, commitResonanceCursorY: a, currentCursorY: o } = e,
    i = CW(t.gridTuning, n),
    s = t.manualGridMutedSteps ?? [],
    l = sEe(i, s);
  (cEe(t.gridTuning, l, r), t.lockCursorToGrid && a(o, { syncHud: !1 }));
}
function dEe(e) {
  const {
      params: t,
      step: n,
      offsetValue: r,
      updateNParams: a,
      commitResonanceCursorY: o,
      currentCursorY: i
    } = e,
    s = Zd(t.gridTuning),
    l = CW(t.gridTuning, n),
    c = lEe(s, t.manualGridStepOffsets, l, r);
  (a({ manualGridStepOffsets: c }), t.lockCursorToGrid && o(i, { syncHud: !1 }));
}
function mEe(e) {
  const {
      params: t,
      nextTuning: n,
      updateNParams: r,
      keyboardWindowOffsetRef: a,
      commitResonanceCursorY: o,
      setKeyboardWindowStamp: i,
      currentCursorY: s
    } = e,
    {
      newGridStates: l,
      resolvedGridMode: c,
      nextMutes: d,
      nextOffsets: p
    } = qSe(
      {
        gridTuning: t.gridTuning,
        gridMode: t.gridMode,
        gridBase: t.gridBase,
        rememberGrid: t.rememberGrid,
        gridStates: t.gridStates,
        manualGridMutedSteps: t.manualGridMutedSteps ?? [],
        manualGridStepOffsets: t.manualGridStepOffsets ?? []
      },
      n
    );
  (r({
    gridTuning: n,
    gridMode: c,
    gridStates: l,
    manualGridMutedSteps: d,
    manualGridStepOffsets: p
  }),
    (a.current = 0),
    t.lockCursorToGrid ? o(s, { syncHud: !1, refreshKeyboardWindow: !0 }) : i((f) => f + 1));
}
function pEe(e) {
  return $Se({
    gridTuning: e.gridTuning,
    gridBase: e.gridBase,
    manualGridMutedSteps: e.manualGridMutedSteps ?? [],
    manualGridStepOffsets: e.manualGridStepOffsets ?? []
  });
}
function hEe({
  nexusParamsRef: e,
  nexusRefs: t,
  updateNParams: n,
  commitResonanceCursorY: r,
  keyboardWindowOffsetRef: a,
  setKeyboardWindowStamp: o
}) {
  return {
    shiftGridOffsets: (cents) => {
      const p = e.current;
      n({
        manualGridStepOffsets: __xenShiftGridOffsets(p.gridTuning, p.manualGridStepOffsets, cents)
      });
      p.lockCursorToGrid && r(t.current.cursorY, { syncHud: !1 });
    },
    toggleManualGridStepMute: (d) => {
      uEe({
        params: e.current,
        step: d,
        updateNParams: n,
        commitResonanceCursorY: r,
        currentCursorY: t.current.cursorY
      });
    },
    setManualGridStepOffset: (d, p) => {
      dEe({
        params: e.current,
        step: d,
        offsetValue: p,
        updateNParams: n,
        commitResonanceCursorY: r,
        currentCursorY: t.current.cursorY
      });
    },
    changeGridTuning: (d) => {
      mEe({
        params: e.current,
        nextTuning: d,
        updateNParams: n,
        keyboardWindowOffsetRef: a,
        commitResonanceCursorY: r,
        setKeyboardWindowStamp: o,
        currentCursorY: t.current.cursorY
      });
    },
    getVisibleGridLines: () =>
      __xenGridMuted(e.current)
        ? __xenEmptyGrid
        : pEe({
            gridTuning: e.current.gridTuning,
            gridBase: e.current.gridBase,
            manualGridMutedSteps: e.current.manualGridMutedSteps,
            manualGridStepOffsets: e.current.manualGridStepOffsets
          })
  };
}
function fEe({
  particleSystem: e,
  audioCtx: t,
  audioCtxRef: n,
  nexusParamsRef: r,
  nexusRefs: a,
  updateNParams: o,
  playNexusAgentTone: i
}) {
  const s = lw(e),
    l = (p) => {
      const f = a.current.agents[p],
        b = n.current ?? t;
      if (!f || !b) return;
      const g = r.current,
        y = Qa(a.current.cursorY),
        x = NT({ rootFreq: y, ratio: f.ratio, minHz: 80, maxHz: 2400 });
      i(
        x.playbackFreq,
        g.particleVolume * (g.agentVolumes[p] ?? 1) * 0.72,
        g.echoOn && a.current.delayNode ? a.current.delayNode : void 0,
        void 0,
        void 0,
        { x: f.x, y: f.y },
        "particle",
        y,
        { agentIndex: p }
      );
    };
  return {
    activeParticleNodes: s,
    toggleNexusAgent: (p, f) => {
      const b = [...r.current.agentEnabled],
        g = !!b[p];
      b[p] = !b[p];
      const y = a.current.agents[p];
      (y && ((y.lastHit = b[p] ? 0 : Number.POSITIVE_INFINITY), (y.lastHitAudioTimeSec = void 0)),
        o({ agentEnabled: b }),
        f?.pingOnEnable && !g && b[p] && l(p));
    },
    setAllNexusAgents: (enabled) => {
      const next = r.current.agentEnabled.map(() => !!enabled);
      a.current.agents.forEach((agent, index) => {
        if (index >= next.length) return;
        agent.lastHit = next[index] ? 0 : Number.POSITIVE_INFINITY;
        agent.lastHitAudioTimeSec = void 0;
      });
      o({ agentEnabled: next });
    },
    setNexusAgentVolume: (p, f) => {
      const b = [...r.current.agentVolumes];
      ((b[p] = f), o({ agentVolumes: b }));
    }
  };
}
function gEe({ nexusParamsRef: e, nexusRefs: t, updateNParams: n, commitResonanceCursorY: r }) {
  const a = (l) => {
    const { nodes: c, nexusPatch: d } = ike(l, e.current.churchMode),
      p = vr * 0.5,
      f = ir * 0.5;
    t.current.agents = c.map((g, y) => ({
      x: p + Math.cos((Math.PI * 2 * y) / c.length) * (120 + Math.random() * 90),
      y: f + Math.sin((Math.PI * 2 * y) / c.length) * (120 + Math.random() * 90),
      vx: (Math.random() - 0.5) * 50,
      vy: (Math.random() - 0.5) * 50,
      ratio: g.ratio,
      label: g.label,
      phase: Math.random() * Math.PI * 2,
      lastHit: 0,
      lastHitAudioTimeSec: 0,
      lastHitGain: 1,
      lastHitX: p,
      lastHitY: f,
      history: []
    }));
    const b = e.current;
    n({ ...d, quantizeOn: b.quantizeOn, quantizeBpm: b.quantizeBpm });
  };
  return {
    setParticleSystem: a,
    cycleParticleSystem: (l = 1) => {
      const c = ["ji", "12edo", "bp"],
        d = e.current.particleSystem,
        f = (c.indexOf(d) + l + c.length) % c.length;
      a(c[f]);
    },
    setChurchMode: (l) => {
      const { nextEnabled: c, nexusPatch: d } = ske(e.current.particleSystem, l);
      (t.current.agents.forEach((p, f) => {
        f >= c.length ||
          ((p.lastHit = c[f] ? 0 : Number.POSITIVE_INFINITY), (p.lastHitAudioTimeSec = void 0));
      }),
        n(d));
    },
    setGridMode: (l) => {
      const { nexusPatch: c } = lke(e.current.gridTuning, l);
      (n(c), e.current.lockCursorToGrid && r(t.current.cursorY, { syncHud: !1 }));
    }
  };
}
const bEe = new WeakMap(),
  yEe = new WeakMap();
function o7(e, t) {
  const n = (e.get(t) ?? 0) + 1;
  return (e.set(t, n), { generation: n, isCurrent: () => e.get(t) === n });
}
async function SEe(e) {
  const token = o7(bEe, e.waveSoundRuntimeRef),
    context = await e.initAudio();
  if (!context || !token.isCurrent()) return;
  __XenP36SamplePreviewOwner.stop(context);
  if (e.selectionId?.startsWith("nodal:")) {
    // Preview owns a note, NOT the live lane's instrument selection.
    try {
      await __XenNodalSurfaces.preview(
        "wave",
        e.selectionId,
        {
          frequency: 220,
          gain: Math.max(e.waveSoundRuntimeRef.current.volume, 0.22),
          isCurrent: token.isCurrent
        },
        context
      );
    } catch (error) {
      console.warn("Nodal wave preview unavailable", error);
    }
    return;
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(e.selectionId)
  ) {
    __XenSynthRegistry.warm("wave", e.selectionId);
  } else {
    const source = $w(e.selectionId);
    if (source.kind === "sample" && (!(await bw(source.sampleId, context)) || !token.isCurrent()))
      return;
  }
  // Wave preview provides a one-shot override. Never temporarily edit live
  // preset, enabled flag, overtone parameters, or ongoing arp queues.
  e.playWaveStartSound(220, false, {
    waveStarterPresetOverride: e.selectionId,
    waveStarterPreview: true,
    waveStarterPreviewDurationSec: e.previewDurationSec
  });
}
async function vEe(e) {
  const token = o7(yEe, e.nexusParamsRef),
    context = await e.initAudio();
  if (!context || !token.isCurrent()) return;
  __XenP36SamplePreviewOwner.stop(context);
  if (e.selectionId?.startsWith("nodal:")) {
    try {
      await __XenNodalSurfaces.preview(
        "particle",
        e.selectionId,
        { frequency: 330, gain: 0.16, isCurrent: token.isCurrent },
        context
      );
    } catch (error) {
      console.warn("Nodal particle preview unavailable", error);
    }
    return;
  }
  if (
    typeof __XenSynthRegistry !== "undefined" &&
    __XenSynthRegistry.isDirectProvider(e.selectionId)
  ) {
    __XenSynthRegistry.warm("particle", e.selectionId);
  } else {
    const source = BT(e.selectionId);
    if (source.kind === "sample" && (!(await bw(source.sampleId, context)) || !token.isCurrent()))
      return;
  }
  const gain = Math.min(
    0.24,
    Math.max(0.08, Math.max(e.nexusParamsRef.current.particleVolume, 0.12))
  );
  e.playNexusAgentTone(
    330,
    gain,
    void 0,
    void 0,
    e.selectionId,
    { x: e.gameWidth * 0.5, y: e.gameHeight * 0.45 },
    "preview",
    void 0,
    { previewDurationSec: e.previewDurationSec }
  );
}
function AEe({
  initAudio: e,
  waveSoundRuntimeRef: t,
  nexusParamsRef: n,
  waveOvertoneArpQueueRef: r,
  playWaveStartSound: a,
  playNexusAgentTone: o,
  gameWidth: i,
  gameHeight: s
}) {
  return {
    previewWavePresetSelection: async (d, opts) =>
      SEe({
        initAudio: e,
        waveSoundRuntimeRef: t,
        nexusParamsRef: n,
        waveOvertoneArpQueueRef: r,
        playWaveStartSound: a,
        selectionId: d,
        previewDurationSec: opts?.lengthSec
      }),
    previewParticlePresetSelectionAction: async (d, opts) =>
      vEe({
        initAudio: e,
        nexusParamsRef: n,
        playNexusAgentTone: o,
        selectionId: d,
        gameWidth: i,
        gameHeight: s,
        previewDurationSec: opts?.lengthSec
      })
  };
}
function xEe({
  ensureAudioReady: e,
  residentAddFrequencyHz: t,
  customResidentSoundPreset: n,
  customResidentElasticPitch: r,
  installationFieldConfigRef: a,
  playNexusAgentTone: o
}) {
  return {
    previewPendingCustomResident: async () => {
      if (!(await e())) return;
      const l = Tj(n, { elasticPitch: r });
      o(
        t * l.collision.freqMul,
        jP(a.current, 0.16, l.collision.ampMul),
        void 0,
        void 0,
        l.collision.preset,
        void 0,
        "resident"
      );
    }
  };
}
const MEe = [],
  wk = () => {
    const e = Gd(750);
    return O0(e).pressureBias;
  },
  wEe = () => fY(Gd(750));
// The rhythm owner suspends its scratchpad autosave while a session suggestion
// borrows its selectors. Saved Drum/Bass libraries are never captured or undone.
let __f351PreviewActive = false;
function __f351BeginPreview() {
  if (__f351PreviewActive) throw Error("A rhythm preview is already active.");
  const copy = (value) => (value == null ? null : JSON.parse(JSON.stringify(value))),
    machine = __mlSharedDrumMachine;
  const before = {
    bass: copy(__f351BassDraft),
    edit: copy(machine.liveEdit),
    past: machine.historyPast.map(copy),
    future: machine.historyFuture.map(copy)
  };
  __f351PreviewActive = true;
  return {
    restore() {
      __f351BassDraft = copy(before.bass);
      kce();
      machine.setLiveEdit(copy(before.edit), true, false);
      machine.historyPast = before.past.map(copy);
      machine.historyFuture = before.future.map(copy);
      machine.editGesture = null;
    },
    finish() {
      __f351PreviewActive = false;
      __f351SaveDraft("bass", __f351BassDraft);
      __f351SaveDraft(
        "drum",
        machine.liveEdit && machine.snapshot
          ? { source: __f351DrumSource(machine.snapshot), edit: copy(machine.liveEdit) }
          : null
      );
      const params = __XenMainRoomSessionBridge.capture().nParamsUI;
      __f350PersistRhythm(params);
      K2e(params);
    }
  };
}

/* BOUNCE-FIX-01: offline bass renders (Bounce, Multitrack, stems) pass their own bassDestination and have no live final mix bus.
   Tech-debt wave 1 made ensureFinalMixBus unconditional ("Bounce failed: e.ensureFinalMixBus is not a function"). */
function __xenBassPrimaryBus(e, ctx) {
  return typeof e.ensureFinalMixBus === "function" ? e.ensureFinalMixBus(ctx) : null;
}
