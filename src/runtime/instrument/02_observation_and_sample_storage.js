/**
 * Runtime Storage — IndexedDB Sample Vault & Persistence Observation
 *
 * Part of js-010-main-bundle. Manages IndexedDB sample/project binary persistence,
 * quota-aware storage alerts, and cross-room library change broadcasts.
 */

class LZ {
  memory = {
    previousTime: null,
    previousCount: 0,
    previousCenter: null,
    previousEnergy: 0,
    shortVector: null,
    midVector: null,
    history: []
  };
  update(t, n) {
    const r = t.particles ?? [],
      a = t.bounds ?? RZ,
      o =
        t.dt ??
        (this.memory.previousTime === null
          ? 1 / 60
          : Math.max(1 / 240, t.time - this.memory.previousTime)),
      i = t.time,
      s = r.length,
      l = Math.max(1, Rd(a.width, a.height));
    let c = 0,
      d = 0,
      p = 0,
      f = 0,
      b = 0,
      g = 0,
      y = 0;
    const x = [];
    r.forEach((Re) => {
      const se = T5(Re),
        xe = Rd(Re.vx, Re.vy);
      ((c += se),
        (d += Re.x * se),
        (p += Re.y * se),
        (f += Re.vx * se),
        (b += Re.vy * se),
        (g += xe * se),
        (y += se));
      const Be = PZ(Re);
      Be !== null && x.push(Be);
    });
    const A = Math.max(Xs, c);
    ((f /= A), (b /= A), (g /= A));
    const M = s > 0 ? d / A : a.width * 0.5,
      v = s > 0 ? p / A : a.height * 0.5;
    let w = 0,
      R = 0,
      k = 0,
      I = 0;
    (r.forEach((Re) => {
      const se = T5(Re),
        xe = Rd(Re.vx, Re.vy);
      (xe > Xs && (w += ((Re.vx / xe) * f + (Re.vy / xe) * b) * se),
        (R += se * Math.pow(xe - g, 2)));
      const Be = Re.x - M,
        Ie = Re.y - v;
      k += se * Rd(Be, Ie);
      const Qe = Math.max(Xs, Rd(Be, Ie) * xe);
      I += se * Math.abs((Be * Re.vy - Ie * Re.vx) / Qe);
    }),
      (R /= A),
      (k = s > 0 ? k / A : 0));
    const E = s > 0 ? Vn(Rd(f, b) / Math.max(Xs, g + Math.sqrt(R))) : 0,
      F = Vn(k / (l * 0.42)),
      L = s > 0 ? Vn(I / A) : 0,
      B = this.memory.previousCenter
        ? Vn(
            Rd(M - this.memory.previousCenter.x, v - this.memory.previousCenter.y) /
              Math.max(Xs, o * l * 0.35)
          )
        : 0,
      { closePairs: O, densityPeak: T, clusterCount: _ } = FZ(r, a),
      G = r.reduce((Re, se) => Re + Math.max(0, se.collisionImpulse ?? 0), 0),
      j = Vn((O / Math.max(Xs, s * 6)) * 0.75 + G / Math.max(Xs, s * 6)),
      N = r.reduce((Re, se) => Re + (se.justSpawned ? 1 : 0), 0),
      W = Math.max(0, s - this.memory.previousCount),
      V = Vn((N > 0 ? N : W) / Math.max(1, s * o * 2.5)),
      U = IZ(x, n.pitchEntropyMode),
      H = EZ(x),
      q = x.length ? Lx(x.reduce((Re, se) => Re + se, 0) / x.length, 70, 4e3) : 220,
      K = s > 0 ? y / s : 0,
      Y = Lx((K - this.memory.previousEnergy) / Math.max(Xs, o), -1, 1),
      J = [
        Vn(s / 48),
        V,
        j,
        Vn(g / 520),
        Vn(R / (320 * 320)),
        E,
        F,
        T,
        Vn(_ / 16),
        U,
        H,
        Vn(Y * 0.5 + 0.5),
        L,
        B
      ],
      Z = TZ(this.memory.history, J, i),
      te = L5(J, this.memory.shortVector),
      X = L5(J, this.memory.midVector),
      Q = 1 - Vn(0.6 * te + 0.4 * X),
      ne = Vn((1 - F) * 0.45 + T * 0.35 + Vn(s / 48) * 0.2),
      ee = Vn(E * 0.36 + ne * 0.28 + H * 0.18 + (1 - Vn(_ / 16)) * 0.08 + Q * 0.1),
      ie = Vn(
        Vn(R / (260 * 260)) * 0.34 + (1 - E) * 0.22 + j * 0.18 + B * 0.14 + Vn(Y * 0.5 + 0.5) * 0.12
      ),
      de = Vn((1 - U) * 0.42 + H * 0.34 + ne * 0.14 + Q * 0.1),
      oe = Vn((Y + 0.15) / 0.55),
      ue = Vn(ne * 0.38 + j * 0.24 + V * 0.16 + oe * 0.22),
      fe = Cb(0.75, 1.55, n.sensitivity),
      he = Vn(kZ(Vn((te * 0.58 + X * 0.42) * fe)) * 0.82 + Z * 0.18),
      re = {
        cohesion: ee,
        turbulence: ie,
        crystallization: de,
        pressure: ue,
        fracture: he,
        orbitality: L,
        recurrence: Vn(Z * 0.7 + Q * 0.15 + (1 - he) * 0.15)
      },
      le = {
        activeCount: s,
        spawnRate: V,
        collisionRate: j,
        meanSpeed: g,
        speedVariance: R,
        directionCoherence: E,
        centerOfMassX: M,
        centerOfMassY: v,
        centerDrift: B,
        normalizedDispersion: F,
        localDensityPeak: T,
        clusterCount: _,
        pitchEntropy: U,
        intervalCohesion: H,
        topologyStability: Q,
        energySlope: Y,
        orbitality: L,
        recurrenceHint: Z,
        spectralCentroidHz: q
      },
      Ae = Cb(0.24, 0.9, Vn(n.memorySeconds / 3)),
      ce = Cb(0.9, 3.2, Vn(n.memorySeconds / 4)),
      ge = F5(o, Ae),
      Ce = F5(o, ce);
    return (
      (this.memory.shortVector = this.memory.shortVector
        ? this.memory.shortVector.map((Re, se) => Cb(Re, J[se], ge))
        : [...J]),
      (this.memory.midVector = this.memory.midVector
        ? this.memory.midVector.map((Re, se) => Cb(Re, J[se], Ce))
        : [...J]),
      this.memory.history.push({ time: i, vector: [...J] }),
      (this.memory.history = this.memory.history.filter((Re) => i - Re.time <= 10)),
      (this.memory.previousTime = i),
      (this.memory.previousCount = s),
      (this.memory.previousCenter = { x: M, y: v }),
      (this.memory.previousEnergy = K),
      { time: i, dt: o, raw: le, descriptors: re }
    );
  }
}
const CA = (e) => Math.max(0, Math.min(1, Number.isFinite(e) ? e : 0)),
  xf = (e, t, n) => Math.max(t, Math.min(n, e)),
  BZ = (e) => {
    const t = CA(e);
    return t * t * (3 - 2 * t);
  },
  DZ = (e, t = 2048) => {
    const n = new Float32Array(t),
      r = Math.max(0.01, e);
    for (let a = 0; a < t; a += 1) {
      const o = (a / (t - 1)) * 2 - 1;
      n[a] = Math.tanh(o * r);
    }
    return n;
  },
  sa = (e, t, n, r = 0.03) => {
    Io(e, t, n, r, !0);
  };
class NZ {
  constructor(t) {
    ((this.ctx = t),
      (this.input = t.createGain()),
      (this.output = t.createGain()),
      (this.dry = t.createGain()),
      (this.wet = t.createGain()),
      (this.makeup = t.createGain()),
      this.input.connect(this.dry),
      this.dry.connect(this.output),
      this.wet.connect(this.makeup),
      this.makeup.connect(this.output),
      (this.harzIn = t.createGain()),
      (this.harzOut = t.createGain()),
      (this.harzFilters = []),
      (this.harzGains = []),
      this.input.connect(this.harzIn));
    for (let n = 0; n < 4; n += 1) {
      const r = t.createBiquadFilter();
      ((r.type = "bandpass"), (r.frequency.value = 220 * (n + 1)), (r.Q.value = 10));
      const a = t.createGain();
      ((a.gain.value = 0),
        this.harzIn.connect(r),
        r.connect(a),
        a.connect(this.harzOut),
        this.harzFilters.push(r),
        this.harzGains.push(a));
    }
    (this.harzOut.connect(this.wet),
      (this.rissIn = t.createGain()),
      (this.rissHighpass = t.createBiquadFilter()),
      (this.rissHighpass.type = "highpass"),
      (this.rissDrive = t.createGain()),
      (this.rissShaper = t.createWaveShaper()),
      (this.rissShaper.curve = DZ(2.1)),
      (this.rissShaper.oversample = globalThis.__xenOS?.(this.rissShaper, "4x") ?? "4x"),
      (this.rissLowpass = t.createBiquadFilter()),
      (this.rissLowpass.type = "lowpass"),
      (this.rissGain = t.createGain()),
      (this.rissGain.gain.value = 0),
      this.input.connect(this.rissIn),
      this.rissIn.connect(this.rissHighpass),
      this.rissHighpass.connect(this.rissDrive),
      this.rissDrive.connect(this.rissShaper),
      this.rissShaper.connect(this.rissLowpass),
      this.rissLowpass.connect(this.rissGain),
      this.rissGain.connect(this.wet),
      (this.braidIn = t.createGain()),
      (this.braidDelayL = t.createDelay(1.5)),
      (this.braidDelayR = t.createDelay(1.5)),
      (this.braidFeedbackL = t.createGain()),
      (this.braidFeedbackR = t.createGain()),
      (this.braidToneL = t.createBiquadFilter()),
      (this.braidToneR = t.createBiquadFilter()),
      (this.braidToneL.type = "lowpass"),
      (this.braidToneR.type = "lowpass"),
      (this.braidMerger = t.createChannelMerger(2)),
      (this.braidGain = t.createGain()),
      (this.braidGain.gain.value = 0),
      this.input.connect(this.braidIn),
      this.braidIn.connect(this.braidDelayL),
      this.braidIn.connect(this.braidDelayR),
      this.braidDelayL.connect(this.braidToneL),
      this.braidDelayR.connect(this.braidToneR),
      this.braidToneL.connect(this.braidFeedbackL),
      this.braidToneR.connect(this.braidFeedbackR),
      this.braidFeedbackL.connect(this.braidDelayR),
      this.braidFeedbackR.connect(this.braidDelayL),
      this.braidDelayL.connect(this.braidMerger, 0, 0),
      this.braidDelayR.connect(this.braidMerger, 0, 1),
      this.braidMerger.connect(this.braidGain),
      this.braidGain.connect(this.wet),
      (this.underIn = t.createGain()),
      (this.underLowpass = t.createBiquadFilter()),
      (this.underLowpass.type = "lowpass"),
      (this.underGain = t.createGain()),
      (this.underGain.gain.value = 0),
      this.input.connect(this.underIn),
      this.underIn.connect(this.underLowpass),
      this.underLowpass.connect(this.underGain),
      this.underGain.connect(this.wet),
      (this.makeup.gain.value = 0.92),
      (this.dry.gain.value = 0.9),
      (this.wet.gain.value = 0.5),
      (this.rissHighpass.frequency.value = 900),
      (this.rissLowpass.frequency.value = 5400),
      (this.rissDrive.gain.value = 1.5),
      (this.braidDelayL.delayTime.value = 0.11),
      (this.braidDelayR.delayTime.value = 0.16),
      (this.braidFeedbackL.gain.value = 0.22),
      (this.braidFeedbackR.gain.value = 0.18),
      (this.braidToneL.frequency.value = 2400),
      (this.braidToneR.frequency.value = 2800),
      (this.underLowpass.frequency.value = 480));
  }
  input;
  output;
  dry;
  wet;
  makeup;
  harzIn;
  harzOut;
  harzFilters;
  harzGains;
  rissIn;
  rissHighpass;
  rissDrive;
  rissShaper;
  rissLowpass;
  rissGain;
  braidIn;
  braidDelayL;
  braidDelayR;
  braidFeedbackL;
  braidFeedbackR;
  braidToneL;
  braidToneR;
  braidMerger;
  braidGain;
  underIn;
  underLowpass;
  underGain;
  inputParked = !1;
  setInputParked(t) {
    t !== this.inputParked &&
      (sa(this.input.gain, t ? 0 : 1, this.ctx.currentTime, 0.04), (this.inputParked = t));
  }
  apply(t, n) {
    if (n.bypass) {
      this.setInputParked(!0);
      return;
    }
    this.setInputParked(!1);
    const r = wZ[n.material],
      a = this.ctx.currentTime,
      o = n.bypass ? 0 : CA(n.amount),
      i = CA(n.interpretiveBias),
      s = 1 - i,
      l = t.descriptors,
      c = xf(t.raw.spectralCentroidHz * r.brightness, 90, 3800),
      d = CA(n.weave);
    (sa(this.dry.gain, n.bypass ? 1 : 1 - o * 0.34, a, 0.04),
      sa(this.wet.gain, o * 0.92, a, 0.04),
      sa(this.makeup.gain, n.bypass ? 1 : 0.88 + o * 0.18, a, 0.04));
    const p = o * (l.cohesion * 0.42 + l.crystallization * 0.58) * (0.42 + i * 0.58);
    [1, 1.5, 2.05, 2.8].forEach((M, v) => {
      const w = 1 + (v - 1.5) * 0.04 * r.resonanceSpread;
      (sa(this.harzFilters[v].frequency, xf(c * M * w, 80, 8e3), a, 0.035),
        sa(
          this.harzFilters[v].Q,
          r.resonanceQ + l.crystallization * 9 - l.turbulence * 3,
          a,
          0.05
        ));
      const R = v === 0 ? 0.9 : v === 1 ? 1 : 0.72 - v * 0.08;
      sa(this.harzGains[v].gain, p * R * (0.4 + l.pressure * 0.35), a, 0.05);
    });
    const b = BZ(l.fracture),
      g = o * (b * 0.74 + l.pressure * 0.18) * (0.25 + i * 0.75);
    (sa(this.rissHighpass.frequency, 180 + b * 3200 + l.pressure * 700, a, 0.025),
      sa(this.rissLowpass.frequency, 2200 + (1 - l.fracture) * 3200 + l.turbulence * 1800, a, 0.05),
      sa(this.rissDrive.gain, 1 + g * 7 * r.shimmerDrive, a, 0.03),
      sa(this.rissGain.gain, g, a, 0.03));
    const y =
        o * (l.orbitality * 0.38 + l.turbulence * 0.22 + l.recurrence * 0.16) * (0.45 + d * 0.55),
      x = (l.orbitality - 0.5) * r.stereoSpread;
    (sa(
      this.braidDelayL.delayTime,
      xf(0.04 + l.orbitality * 0.12 + s * 0.02 - x * 0.02, 0.01, 0.45),
      a,
      0.04
    ),
      sa(
        this.braidDelayR.delayTime,
        xf(0.055 + l.turbulence * 0.14 + i * 0.03 + x * 0.02, 0.01, 0.45),
        a,
        0.04
      ),
      sa(
        this.braidFeedbackL.gain,
        xf(r.feedback * (0.5 + l.recurrence * 0.45 + d * 0.25), 0, 0.82),
        a,
        0.05
      ),
      sa(
        this.braidFeedbackR.gain,
        xf(r.feedback * (0.46 + l.orbitality * 0.5 + d * 0.22), 0, 0.82),
        a,
        0.05
      ),
      sa(this.braidToneL.frequency, 1200 + c * 0.7 + l.crystallization * 1400, a, 0.05),
      sa(this.braidToneR.frequency, 1e3 + c * 0.9 + l.turbulence * 1600, a, 0.05),
      sa(this.braidGain.gain, y, a, 0.05));
    const A =
      o *
      r.undercurrent *
      (l.recurrence * 0.48 + l.cohesion * 0.18 + l.pressure * 0.18) *
      (0.3 + i * 0.7);
    (sa(this.underLowpass.frequency, 120 + l.cohesion * 580 + l.recurrence * 220, a, 0.08),
      sa(this.underGain.gain, A, a, 0.08));
  }
  dispose() {
    (this.input.disconnect(),
      this.output.disconnect(),
      this.dry.disconnect(),
      this.wet.disconnect(),
      this.makeup.disconnect(),
      this.harzIn.disconnect(),
      this.harzOut.disconnect(),
      this.harzFilters.forEach((t) => t.disconnect()),
      this.harzGains.forEach((t) => t.disconnect()),
      this.rissIn.disconnect(),
      this.rissHighpass.disconnect(),
      this.rissDrive.disconnect(),
      this.rissShaper.disconnect(),
      this.rissLowpass.disconnect(),
      this.rissGain.disconnect(),
      this.braidIn.disconnect(),
      this.braidDelayL.disconnect(),
      this.braidDelayR.disconnect(),
      this.braidFeedbackL.disconnect(),
      this.braidFeedbackR.disconnect(),
      this.braidToneL.disconnect(),
      this.braidToneR.disconnect(),
      this.braidMerger.disconnect(),
      this.braidGain.disconnect(),
      this.underIn.disconnect(),
      this.underLowpass.disconnect(),
      this.underGain.disconnect());
  }
}
class OZ {
  input;
  output;
  analyser = new LZ();
  engine;
  params;
  lastState = null;
  constructor(t, n = {}) {
    ((this.params = { ...MZ, ...(n.params ?? {}) }),
      (this.engine = new NZ(t)),
      (this.input = this.engine.input),
      (this.output = this.engine.output));
  }
  setParams(t) {
    if (((this.params = { ...this.params, ...t }), this.params.bypass)) {
      this.engine.setInputParked(!0);
      return;
    }
    (this.engine.setInputParked(!1),
      this.lastState && this.engine.apply(this.lastState, this.params));
  }
  getParams() {
    return { ...this.params };
  }
  connect(t) {
    return (this.output.connect(t), this);
  }
  connectInput(t) {
    return (t.connect(this.input), this);
  }
  update(t) {
    const n = this.analyser.update(t, this.params);
    return ((this.lastState = n), this.engine.apply(n, this.params), n);
  }
  dispose() {
    this.engine.dispose();
  }
}
const Bx = new WeakMap(),
  B5 = new Set(),
  _d = new Map();
let D5 = 1,
  _Z = 0;
new Date().toISOString();
const N5 = new Map();
function Aj() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function O5(e) {
  const t = Bx.get(e);
  if (t) return t;
  const n = D5;
  return ((D5 += 1), Bx.set(e, n), n);
}
function xj(e) {
  const t = N5.get(e);
  if (t) return t;
  const n = {
    attempts: 0,
    connected: 0,
    failed: 0,
    repeatAttempts: 0,
    knownActive: 0,
    released: 0,
    lastPerfNowMs: 0
  };
  return (N5.set(e, n), n);
}
function zZ(e, t, n, r) {
  return `${e}->${t}:o${n ?? "default"}:i${r ?? "default"}`;
}
function jZ(e) {
  return {
    key: e.key,
    label: e.label,
    subsystem: e.subsystem,
    sourceId: e.sourceId,
    targetId: e.targetId,
    output: e.output,
    input: e.input,
    connectedAtPerfNowMs: e.connectedAtPerfNowMs,
    markReleased: (t) => Mj(e.key, t),
    isKnownActive: () => _d.has(e.key)
  };
}
function GZ(e, t, n, r) {
  r !== null ? e.connect(t, n ?? 0, r) : n !== null ? e.connect(t, n) : e.connect(t);
}
function HZ(e, t, n) {
  if (!e || !t)
    return {
      attempted: !1,
      connected: !1,
      repeatAttempt: !1,
      knownActive: !1,
      key: null,
      handle: null
    };
  const r = O5(e),
    a = O5(t),
    o = n.output ?? null,
    i = n.input ?? null,
    s = zZ(r, a, o, i),
    l = B5.has(s),
    c = _d.has(s);
  B5.add(s);
  const d = Aj(),
    p = xj(n.label);
  ((p.attempts += 1), (p.repeatAttempts += l ? 1 : 0), (p.lastPerfNowMs = d));
  try {
    GZ(e, t, o, i);
    const guard = kA.get(t);
    if (guard && guard.mode === "enforce" && !guard.live.has(e))
      throw Error("Audio destination route rejected by ownership guard");
    ((_Z += 1), (p.connected += 1));
    const f = _d.get(s),
      b = f
        ? { ...f, lastPerfNowMs: d, repeatAttempts: f.repeatAttempts + (l ? 1 : 0) }
        : {
            key: s,
            label: n.label,
            subsystem: n.subsystem ?? "unknown",
            sourceId: r,
            targetId: a,
            output: o,
            input: i,
            connectedAtPerfNowMs: d,
            lastPerfNowMs: d,
            repeatAttempts: l ? 1 : 0
          };
    return (
      _d.set(s, b),
      c || (p.knownActive += 1),
      n.label,
      n.subsystem,
      { attempted: !0, connected: !0, repeatAttempt: l, knownActive: !0, key: s, handle: jZ(b) }
    );
  } catch (f) {
    throw ((p.failed += 1), n.label, n.subsystem, _d.has(s), f instanceof Error && f.name, f);
  }
}
function La(e, t, n) {
  return HZ(e, t, n).handle;
}
function Mj(e, t = "caller-released") {
  if (!e) return !1;
  const n = _d.get(e);
  if (!n) return !1;
  _d.delete(e);
  const r = Aj(),
    a = xj(n.label);
  return (
    (a.released += 1),
    (a.lastPerfNowMs = r),
    n.label,
    n.subsystem,
    n.sourceId,
    n.targetId,
    n.output,
    n.input,
    !0
  );
}
function Rj(e, t, n, r) {
  ((t.curve = WZ(1.45)),
    (t.oversample = globalThis.__xenOS?.(t, "4x") ?? "4x"),
    n.threshold.setValueAtTime(-10, e.currentTime),
    n.knee.setValueAtTime(6, e.currentTime),
    n.ratio.setValueAtTime(18, e.currentTime),
    n.attack.setValueAtTime(0.003, e.currentTime),
    n.release.setValueAtTime(0.16, e.currentTime),
    (r.gain.value = 0.92));
}
function VZ(e) {
  return e.droneJIOvertonesByPreset?.[e.dronePreset] ?? e.droneJIOvertones;
}
function WZ(e) {
  return globalThis.__XenCurves.tanh(e, 2048, false);
}
const kA = new WeakMap(),
  CP = new WeakMap();
let l2 = null,
  _5 = null;
function qZ() {
  if (l2 || typeof AudioNode === "undefined") return;
  const proto = AudioNode.prototype;
  l2 = proto.connect;
  _5 = proto.disconnect;
  proto.connect = function (...args) {
    const destination = args[0],
      guard = destination ? kA.get(destination) : null;
    if (guard && !guard.admit(this, false)) return destination;
    const result = l2.apply(this, args);
    if (guard) guard.commit(this);
    return result;
  };
  proto.disconnect = function (...args) {
    const result = _5.apply(this, args),
      guard = CP.get(this);
    if (
      guard &&
      (args.length === 0 ||
        args[0] === guard.destination ||
        (typeof args[0] === "number" && args[0] === 0))
    )
      guard.dropEdge(this);
    return result;
  };
}
class ih {
  static for(t, n) {
    const r = kA.get(t.destination);
    if (r) return (n !== void 0 && (r.mode = n), r);
    qZ();
    const a = new ih(t.destination, n ?? "enforce");
    return (kA.set(t.destination, a), a);
  }
  static existing(t) {
    return kA.get(t.destination) ?? null;
  }
  destination;
  mode;
  attempts = 0;
  blocked = 0;
  owner = null;
  ownerLabel = null;
  silent = new WeakMap();
  live = new Map();
  events = [];
  constructor(t, n) {
    ((this.destination = t), (this.mode = n));
  }
  authorizeAudible(t, n) {
    if (this.owner && this.owner !== t)
      throw new Error(`xrg-guard: second audible owner "${n}" (owner: ${this.ownerLabel})`);
    ((this.owner = t), (this.ownerLabel = n));
  }
  authorizeSilent(t, n) {
    this.silent.set(t, n);
  }
  admit(t, commit = true) {
    this.attempts++;
    let n = "unauthorized",
      r = t.constructor?.name ?? "AudioNode";
    return (
      t === this.owner
        ? ((n = "owner"), (r = this.ownerLabel ?? r))
        : this.silent.has(t) &&
          t instanceof GainNode &&
          t.gain.value === 0 &&
          ((n = "silent"), (r = this.silent.get(t) ?? r)),
      n === "unauthorized" && this.mode === "enforce"
        ? (this.blocked++,
          this.record({ t: performance.now(), label: r, kind: n, action: "blocked" }),
          !1)
        : (commit && this.commit(t, { label: r, kind: n }), !0)
    );
  }
  commit(t, entry) {
    if (!entry) {
      let kind =
        t === this.owner
          ? "owner"
          : this.silent.has(t) && t instanceof GainNode && t.gain.value === 0
            ? "silent"
            : "unauthorized";
      entry = {
        label:
          kind === "owner"
            ? this.ownerLabel
            : kind === "silent"
              ? this.silent.get(t)
              : (t.constructor?.name ?? "AudioNode"),
        kind
      };
    }
    this.live.set(t, entry);
    CP.set(t, this);
    this.record({ t: performance.now(), label: entry.label, kind: entry.kind, action: "connect" });
  }
  dropEdge(t) {
    this.silent.delete(t);
    const n = this.live.get(t);
    n &&
      (this.live.delete(t),
      CP.delete(t),
      this.record({ t: performance.now(), label: n.label, kind: n.kind, action: "disconnect" }));
  }
  record(t) {
    (this.events.push(t), this.events.length > 24 && this.events.shift());
  }
  report() {
    let t = 0,
      n = 0,
      r = 0;
    for (const a of this.live.values()) a.kind === "owner" ? t++ : a.kind === "silent" ? n++ : r++;
    return {
      mode: this.mode,
      owner: this.ownerLabel,
      audibleEdges: t + r,
      silentEdges: n,
      unauthorizedLive: r,
      attempts: this.attempts,
      blocked: this.blocked,
      log: [...this.events]
    };
  }
}
function QZ(e) {
  return ih.for(e);
} /* LCR-1A-DIAGNOSTIC-BEGIN */
// Master / recording observability only. No audio graph changes, no worklet,
// no PCM stored. Existing taps are INSIDE the browser, not the OS output.
const __XenLCR1A = (() => {
  const capacity = 256,
    periodMs = 200;
  let refs = null,
    ctx = null,
    generation = 0,
    graphRevision = 0,
    prevGraph = null;
  let on = false,
    timer = null,
    sequence = 0,
    total = 0,
    failed = 0;
  const records = [];
  const windows = Object.create(null);
  const sharedTaps = Object.create(null);
  const ref = (name) => refs?.[name]?.current ?? null;
  const finite = (n) => (typeof n === "number" && Number.isFinite(n) ? n : null);
  function bind(nextRefs, nextCtx) {
    if (nextRefs) refs = nextRefs;
    if (nextCtx && nextCtx !== ctx) {
      ctx = nextCtx;
      generation++;
      graphRevision++;
      prevGraph = null;
      for (const k of Object.keys(sharedTaps)) delete sharedTaps[k];
    }
    if (on && ctx && refs) __xenEnsureTapAnalysers(ctx, refs);
    return true;
  }
  function publishTap(label, node, measurement, atMs) {
    if (!on || !node || !measurement || !Number.isFinite(atMs)) return false;
    const name =
      label === "pre_fx"
        ? "preFxTapAnalyserRef"
        : label === "post_fx"
          ? "postFxTapAnalyserRef"
          : label === "monitor"
            ? "monitorTapAnalyserRef"
            : null;
    if (
      !name ||
      ref(name) !== node ||
      node.context !== ctx ||
      !Number.isFinite(measurement.rms) ||
      !Number.isFinite(measurement.peak)
    )
      return false;
    const cached = sharedTaps[name] || (sharedTaps[name] = {});
    cached.node = node;
    cached.context = ctx;
    cached.atMs = atMs;
    cached.rms = measurement.rms;
    cached.peak = measurement.peak;
    return true;
  }
  function meter(name, perfMs) {
    const node = ref(name);
    if (!node || typeof node.getByteTimeDomainData !== "function")
      return { status: "unavailable", rms: null, peak: null };
    const recent = sharedTaps[name];
    if (
      recent &&
      recent.node === node &&
      recent.context === ctx &&
      perfMs >= recent.atMs &&
      perfMs - recent.atMs <= 160
    )
      return {
        status: "observed_browser_tap",
        rms: recent.rms,
        peak: recent.peak,
        reusedTapAgeMs: perfMs - recent.atMs
      };
    try {
      let buf = windows[name];
      if (!buf || buf.length !== node.fftSize) buf = windows[name] = new Uint8Array(node.fftSize);
      node.getByteTimeDomainData(buf);
      let sum = 0,
        peak = 0;
      for (let i = 0; i < buf.length; i++) {
        const x = (buf[i] - 128) / 128,
          abs = Math.abs(x);
        sum += x * x;
        if (abs > peak) peak = abs;
      }
      return { status: "observed_browser_tap", rms: Math.sqrt(sum / buf.length), peak };
    } catch (err) {
      failed++;
      return { status: "meter_error", rms: null, peak: null, error: String(err).slice(0, 140) };
    }
  }
  function registeredEdge(source, target) {
    // HZ()/La() registry is control-thread bookkeeping, not a physical PCM probe.
    if (
      !source ||
      !target ||
      typeof Bx === "undefined" ||
      typeof _d === "undefined" ||
      typeof zZ !== "function"
    )
      return null;
    const a = Bx.get(source),
      b = Bx.get(target);
    return a === undefined || b === undefined ? false : _d.has(zZ(a, b, null, null));
  }
  function sample() {
    if (!on) return null;
    const perfMs =
      typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    const main = ref("finalMixBusRef"),
      trim = ref("finalOutputTrimRef");
    const recordingWith = ref("recordingDestinationWithDrumsRef");
    const recordingWithout = ref("recordingDestinationWithoutDrumsRef");
    const external = ref("externalGameRecordingBusRef");
    const extTargets = ref("externalGameRecordingBusConnectionTargetsRef");
    const srcCtx = main?.context ?? trim?.context ?? null;
    if (srcCtx && srcCtx !== ctx) bind(refs, srcCtx);
    const state = ctx?.state ?? null;
    const guard =
      ctx && typeof ih !== "undefined" && typeof ih.existing === "function"
        ? ih.existing(ctx)
        : null;
    const ownerConnected =
      guard && trim ? guard.owner === trim && guard.live?.has(trim) === true : null;
    const ownerState = !guard
      ? "UNVERIFIED_NO_GUARD"
      : guard.owner !== trim
        ? "OWNER_MISMATCH"
        : ownerConnected
          ? "OWNER_CONNECTED"
          : "OWNER_NOT_CONNECTED";
    const extListed = !!external && !!extTargets?.has?.(recordingWith);
    const extWithoutListed = !!external && !!extTargets?.has?.(recordingWithout);
    const withDrumsEdge = registeredEdge(recordingWith?.__xenPcmTap, recordingWith);
    const withoutDrumsEdge = registeredEdge(recordingWithout?.__xenPcmTap, recordingWithout);
    const extWithEdge = registeredEdge(external, recordingWith);
    const extWithoutEdge = registeredEdge(external, recordingWithout);
    const extAttached = extListed && extWithEdge !== false;
    const extNoDrumsAttached = extWithoutListed && extWithoutEdge !== false;
    const currentGraph = [
      ctx,
      main,
      trim,
      guard?.owner ?? null,
      ownerState,
      recordingWith,
      recordingWithout,
      external,
      extAttached,
      extNoDrumsAttached,
      withDrumsEdge,
      withoutDrumsEdge,
      extWithEdge,
      extWithoutEdge
    ];
    if (!prevGraph || prevGraph.some((v, i) => v !== currentGraph[i])) {
      graphRevision++;
      prevGraph = currentGraph;
    }
    let outputContextSec = null,
      outputPerfMs = null;
    if (ctx && typeof ctx.getOutputTimestamp === "function")
      try {
        const stamp = ctx.getOutputTimestamp();
        outputContextSec = finite(stamp?.contextTime);
        outputPerfMs = finite(stamp?.performanceTime);
      } catch {
        /* Optional browser API: unknown is never zero. */
      }
    const pre = meter("preFxTapAnalyserRef", perfMs),
      post = meter("postFxTapAnalyserRef", perfMs),
      master = meter("monitorTapAnalyserRef", perfMs);
    const gainValue = finite(trim?.gain?.value);
    const zeroGain = gainValue === 0;
    let classification;
    if (!ctx || state !== "running") classification = "CONTEXT_NOT_RUNNING";
    else if (ownerState === "OWNER_NOT_CONNECTED" || ownerState === "OWNER_MISMATCH")
      classification = "MASTER_ROUTE_UNVERIFIED";
    else if (zeroGain)
      classification = extAttached ? "MASTER_GAIN_ZERO_RECORD_ROUTE_PRESENT" : "MASTER_GAIN_ZERO";
    else if (master.status !== "observed_browser_tap") classification = "MASTER_TAP_UNAVAILABLE";
    else classification = master.peak > 0 ? "MASTER_TAP_ACTIVE" : "MASTER_TAP_SILENT_UNKNOWN_CAUSE";
    const row = {
      seq: ++sequence,
      perfNowMs: perfMs,
      clocks: {
        contextTimeSec: finite(ctx?.currentTime),
        outputContextSec,
        outputPerfMs,
        clockDomain: "browser_control_thread"
      },
      context: {
        generation,
        state,
        sampleRate: finite(ctx?.sampleRate),
        baseLatencySec: finite(ctx?.baseLatency),
        outputLatencySec: finite(ctx?.outputLatency)
      },
      graph: {
        revision: graphRevision,
        masterOwnerState: ownerState,
        ownerReport: guard?.report?.() ?? null,
        masterTrimPresent: !!trim,
        masterInputPresent: !!main
      },
      preFxTap: pre,
      postFxTap: post,
      masterTap: master,
      masterTrimGainValue: gainValue,
      recording: {
        withDrumsRoutePresent: !!recordingWith,
        withoutDrumsRoutePresent: !!recordingWithout,
        withDrumsSourceIsMasterTrim: !!recordingWith && recordingWith.__xenPcmTap === trim,
        withDrumsEdgeRegistered: withDrumsEdge,
        withoutDrumsEdgeRegistered: withoutDrumsEdge,
        externalTargetListed: extListed,
        externalEdgeRegistered: extWithEdge,
        externalRoutePresent: extAttached,
        externalWithoutDrumsRoutePresent: extNoDrumsAttached,
        externalWithoutDrumsEdgeRegistered: extWithoutEdge,
        externalSignalActive: null,
        recorderPCMActive: null,
        routeDoesNotProveSignal: true
      },
      classification,
      physicalOutputStatus: "UNKNOWN_NOT_INSTRUMENTED"
    };
    if (records.length === capacity) records.shift();
    records.push(row);
    total++;
    return row;
  }
  function enable() {
    if (on) return true;
    on = true; // A user opt-in is required, never persisted.
    if (ctx && refs) __xenEnsureTapAnalysers(ctx, refs);
    timer = setInterval(() => {
      try {
        sample();
      } catch {
        failed++;
      }
    }, periodMs);
    return true;
  }
  function disable() {
    on = false;
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    records.length = 0;
    total = 0;
    failed = 0;
    return true;
  }
  function snapshot() {
    return on
      ? {
          schema: "xensonar-lcr1a-master-record-v1",
          enabled: true,
          periodMs,
          capacity,
          sampleCount: total,
          failedSamples: failed,
          hardwareOutputObserved: false,
          note: "Browser taps and graph owner only. An external recorder route does not prove its PCM. No PipeWire, speaker or Audacity measurement.",
          samples: records.slice()
        }
      : null;
  }
  function clear() {
    records.length = 0;
    total = 0;
    failed = 0;
    return true;
  }
  const api = Object.freeze({
    bind,
    enable,
    disable,
    enabled: () => on,
    publishTap,
    sample,
    snapshot,
    clear
  });
  if (typeof window !== "undefined") window.__XenLCR1A = api;
  return api;
})();
/* LCR-1A-DIAGNOSTIC-END */

/* WAVE-1: diagnostic master-bus tap analysers (pre_fx, post_fx, monitor) are attached
 * lazily on demand (when __XenLCR1A, a tap monitor subscriber, or burst recorder is active)
 * instead of running 3 extra FFT AnalyserNodes continuously on the live master bus. */
function __xenEnsureTapAnalysers(e, t) {
  if (!e || !t || !t.finalMixBusRef?.current || t.preFxTapAnalyserRef?.current) return;
  const i = e.createAnalyser(),
    s = e.createAnalyser(),
    l = e.createAnalyser();
  i.fftSize = 512;
  i.smoothingTimeConstant = 0.72;
  s.fftSize = 512;
  s.smoothingTimeConstant = 0.72;
  l.fftSize = 512;
  l.smoothingTimeConstant = 0.72;
  const c = t.liveMasteringRef?.current,
    r = t.finalLimiterRef?.current,
    a = t.finalOutputTrimRef?.current;
  c?.premaster &&
    La(c.premaster, i, { label: "master:preamplifier->pre-fx-tap", subsystem: "master" });
  r && La(r, s, { label: "master:limiter->post-fx-tap", subsystem: "master" });
  a && La(a, l, { label: "master:output-trim->monitor-tap", subsystem: "diagnostics" });
  if (t.audioTapScratchRef?.current) {
    t.audioTapScratchRef.current.pre_fx = new Uint8Array(i.fftSize);
    t.audioTapScratchRef.current.post_fx = new Uint8Array(s.fftSize);
    t.audioTapScratchRef.current.monitor = new Uint8Array(l.fftSize);
  }
  t.preFxTapAnalyserRef.current = i;
  t.postFxTapAnalyserRef.current = s;
  t.monitorTapAnalyserRef.current = l;
}

function sh(e, t) {
  const old = t.finalMixBusRef.current?.context;
  if (old && old !== e) {
    if (old.state !== "closed") throw Error("Main mix bus belongs to another active AudioContext.");
    const names = [
      "finalMixBusRef",
      "drumMixBusRef",
      "masterMixBusRef",
      "finalLimiterRef",
      "finalClipperRef",
      "finalOutputTrimRef",
      "finalMixAnalyserRef",
      "preFxTapAnalyserRef",
      "postFxTapAnalyserRef",
      "monitorTapAnalyserRef",
      "liveMasteringRef",
      "noDrumRecordClipperRef",
      "noDrumRecordLimiterRef",
      "noDrumRecordOutputRef",
      "recordingDestinationWithDrumsRef",
      "recordingDestinationWithoutDrumsRef",
      "externalGameRecordingBusRef"
    ];
    for (const name of names) {
      const ref = t[name];
      if (!ref) continue;
      try {
        ref.current?.disconnect?.();
      } catch {}
      ref.current = null;
    }
    t.externalGameRecordingBusConnectionTargetsRef?.current?.clear();
    if (t.audioTapScratchRef)
      t.audioTapScratchRef.current = { pre_fx: null, post_fx: null, monitor: null };
  }
  if (!t.finalMixBusRef.current) {
    const n = e.createWaveShaper(),
      r = e.createDynamicsCompressor(),
      a = e.createGain(),
      o = e.createAnalyser(),
      c = $Y(e);
    (Rj(e, n, r, a),
      (o.fftSize = 1024),
      (o.smoothingTimeConstant = 0.76),
      c.glue && La(c.glue, n, { label: "master:glue->clipper", subsystem: "master" }),
      La(n, r, { label: "master:clipper->limiter", subsystem: "master" }),
      La(r, a, { label: "master:limiter->output-trim", subsystem: "master" }),
      QZ(e).authorizeAudible(a, "master:output-trim->destination"),
      La(a, e.destination, { label: "master:output-trim->destination", subsystem: "master" }),
      La(a, o, { label: "master:output-trim->analyser", subsystem: "diagnostics" }),
      (t.finalMixBusRef.current = c.inputs.main),
      (t.drumMixBusRef.current = c.inputs.rhythm),
      (t.masterMixBusRef.current = c.premaster),
      (t.liveMasteringRef.current = c),
      (t.finalMixAnalyserRef.current = o),
      (t.finalClipperRef.current = n),
      (t.finalLimiterRef.current = r),
      (t.finalOutputTrimRef.current = a));
  }
  __XenLCR1A.bind(t, e);
  return __XenLoopRec.mark(t.finalMixBusRef.current);
}
function Cj(ctx, refs) {
  sh(ctx, refs);
  const rack = __f48GetDrumRack(ctx, refs.drumMixBusRef.current),
    input = __XenEQ.route(ctx, "drum", rack.input);
  input.__xenDrumMix = rack;
  return input;
}
function dw(e, t, n = "main") {
  const r = sh(e, t);
  return __XenLoopRec.mark(t.liveMasteringRef.current?.inputs[n] ?? r);
}
function UZ(e, t, n) {
  return dw(e, t, UY(n));
}
function kP(e) {
  const t = e.externalGameRecordingBusRef.current;
  if (!t) return;
  const n = e.externalGameRecordingBusConnectionTargetsRef.current,
    r = (a) => {
      !a ||
        n.has(a) ||
        (La(t, a, {
          label: "recording:external-game-capture->media-destination",
          subsystem: "recording"
        }),
        n.add(a));
    };
  (r(e.recordingDestinationWithDrumsRef.current), r(e.recordingDestinationWithoutDrumsRef.current));
}
function KZ(e, t) {
  if ((sh(e, t), !t.externalGameRecordingBusRef.current)) {
    const n = e.createGain();
    ((n.gain.value = 1), (t.externalGameRecordingBusRef.current = n));
  }
  return (kP(t), t.externalGameRecordingBusRef.current);
}
function $Z(e, t) {
  if ((sh(e, t), !t.noDrumRecordOutputRef.current)) {
    const n = e.createWaveShaper(),
      r = e.createDynamicsCompressor(),
      a = e.createGain();
    (Rj(e, n, r, a),
      La(t.liveMasteringRef.current?.musicPremaster ?? t.finalMixBusRef.current, n, {
        label: "recording:no-drum-premaster->clipper",
        subsystem: "recording"
      }),
      La(n, r, { label: "recording:no-drum-clipper->limiter", subsystem: "recording" }),
      La(r, a, { label: "recording:no-drum-limiter->output", subsystem: "recording" }),
      (t.noDrumRecordClipperRef.current = n),
      (t.noDrumRecordLimiterRef.current = r),
      (t.noDrumRecordOutputRef.current = a));
  }
  return t.noDrumRecordOutputRef.current;
}
function XZ(e, t, n) {
  if (n === "without_drums") {
    if (!t.recordingDestinationWithoutDrumsRef.current) {
      const r = e.createMediaStreamDestination();
      r.__xenPcmTap = $Z(e, t);
      (La(r.__xenPcmTap, r, {
        label: "recording:no-drum-tap->media-destination",
        subsystem: "recording"
      }),
        (t.recordingDestinationWithoutDrumsRef.current = r),
        kP(t));
    }
    return t.recordingDestinationWithoutDrumsRef.current;
  }
  if (!t.recordingDestinationWithDrumsRef.current) {
    const r = e.createMediaStreamDestination();
    r.__xenPcmTap = t.finalOutputTrimRef.current ?? sh(e, t);
    (La(r.__xenPcmTap, r, {
      label: "recording:main-output->media-destination",
      subsystem: "recording"
    }),
      (t.recordingDestinationWithDrumsRef.current = r),
      kP(t));
  }
  return t.recordingDestinationWithDrumsRef.current;
} // P3: disconnected stable ports let a running source enable a later effect
// without restarting its dry path. No filter, shaper or delay exists yet.
const __xenMyzelPostPortBanks = new WeakMap();
function __xenPrepareMyzelPostPorts(ctx, sends) {
  let bank = __xenMyzelPostPortBanks.get(sends);
  if (bank?.ctx === ctx) return bank.inputs;
  const inputs = {};
  for (const key of ["particles", "drone", "waves", "myzel", "forge"]) {
    const input = ctx.createGain();
    input.gain.value = 0;
    Xm(input, false);
    inputs[key] = input;
    sends[key] = input;
  }
  bank = { ctx, inputs };
  __xenMyzelPostPortBanks.set(sends, bank);
  return inputs;
}
function YZ(e) {
  const t = P.useRef(e);
  t.current = e;
  /* Cold-OFF: a live source lane is stable only within its AudioContext. Never connect
   an old-context GainNode to a newly allocated renderer. The optional renderer is
   disposable; the lane belongs to this rack and is reused only within ctx. */
  const __xenLocalSend = (ctx, ports, key, initial = 0) => {
    let port = ports[key];
    if (port && port.context && port.context !== ctx) {
      try {
        port.disconnect();
      } catch {}
      port = null;
    }
    if (!port) {
      port = ctx.createGain();
      port.gain.value = initial;
      ports[key] = port;
    } else port.disconnect();
    return port;
  };
  const __xenConnectLocal = (ctx, source, port) => {
    if (!source || (source.context && source.context !== ctx)) return;
    try {
      source.disconnect(port);
    } catch {}
    source.connect(port);
  };
  const n = () => {
    const M = t.current;
    for (const v of ["drone", "particles", "waves", "myzel"])
      (Xm(
        M.transientDriveSendsRef.current[v],
        Ap(!!M.nParamsUI.droneDriveOn, M.transientDriveUi[v])
      ),
        Xm(
          M.psychedelicSpiralSendsRef.current[v],
          Ap(M.psychedelicSpiralEnabled, M.psychedelicSpiralUi[v])
        ),
        Xm(
          M.collectiveMemorySendsRef.current[v],
          Ap(M.collectiveMemoryEnabled, M.collectiveMemoryUi[v])
        ),
        Xm(M.schwarmdeuterSendsRef.current[v], Ap(M.schwarmEnabled, M.schwarmUi[v])),
        Xm(
          M.myzelPostFxSendsRef.current[v],
          M.myzelEnabled && M.myzelPostFxEnabled && M.myzelPostFxParallel > 0.002
        ));
    (Xm(
      M.myzelPostFxSendsRef.current.forge,
      M.myzelEnabled && M.myzelPostFxEnabled && M.myzelPostFxParallel > 0.002
    ),
      Xm(
        M.enterHoldPsyFxSendsRef.current.waves,
        M.enterHoldPsyFxEnabled && M.enterHoldPsyFxUi.waveSend > 0.002
      ));
  };
  n();
  const r = (M) => sh(M, e.liveMasterBusRuntimeRefs),
    a = (M) => Cj(M, e.liveMasterBusRuntimeRefs),
    o = (M, v = "main") => dw(M, e.liveMasterBusRuntimeRefs, v),
    i = (M, v) => UZ(M, e.liveMasterBusRuntimeRefs, v);
  return {
    ensureFinalMixBus: r,
    ensureDrumMixBus: a,
    getLiveMasterBus: o,
    getLiveMasterEffectBus: i,
    ensureRecordingDestination: (M, v) => XZ(M, e.liveMasterBusRuntimeRefs, v),
    ensureExternalGameRecordingCaptureBus: (M) => KZ(M, e.liveMasterBusRuntimeRefs),
    recordAudioTapSnapshot: (M) => {
      const v = t.current;
      const lcrOn = __XenLCR1A.enabled();
      if (
        !lcrOn &&
        !v.audioTapMonitorChannel?.hasSubscribers?.() &&
        !v.audioEventIntakeMonitorChannel?.hasSubscribers?.() &&
        !v.audioBurstRuntime?.recorderRef?.current?.active
      )
        return;
      __xenEnsureTapAnalysers(
        v.liveMasterBusRuntimeRefs?.finalMixBusRef?.current?.context,
        v.liveMasterBusRuntimeRefs
      );
      let w = v.audioEventIntakeMonitorRef.current;
      const R =
          v.rootFollowRuntimeRefs.activeNodesRef.current.size +
          v.rootFollowRuntimeRefs.activeSynthVoicesRef.current.size,
        k =
          v.transientRuntimeRef.current.getSnapshot().activeVoices +
          (v.nParamsUI.materialLoopActive ? 1 : 0) +
          R;
      const shareTap = lcrOn ? __XenLCR1A.publishTap : null,
        shareTime = shareTap ? performance.now() : 0;
      (["pre_fx", "post_fx", "monitor"].forEach((E) => {
        const F =
            E === "pre_fx"
              ? v.preFxTapAnalyserRef.current
              : E === "post_fx"
                ? v.postFxTapAnalyserRef.current
                : v.monitorTapAnalyserRef.current,
          L = v.audioTapScratchRef.current[E],
          B = hZ(E, F, L, M, k);
        if (B) {
          w = fZ(w, B);
          if (shareTap) shareTap(E, F, B, shareTime);
        }
      }),
        (v.audioEventIntakeMonitorRef.current = w),
        v.setAudioEventIntakeMonitor(w));
      const I = vj(w);
      (v.setAudioTapMonitor(I),
        v.audioBurstRuntime.appendSnapshot({
          nextState: w,
          audioNowSec: M,
          activeVoices: k,
          room: v.room,
          materialLoopActive: v.nParamsUI.materialLoopActive,
          waveSoundEnabled: v.waveSoundEnabled,
          liveMasteringEnabled: v.liveMasteringEnabled,
          liveMasterMonitor: {
            main: v.liveMasterMonitor.main,
            drone: v.liveMasterMonitor.drone,
            rhythm: v.liveMasterMonitor.rhythm,
            space: v.liveMasterMonitor.space,
            trim: v.liveMasterMonitor.trim
          },
          postMasterOutput: v.postMasterOutput
        }));
    },
    beginTransientEvent: (M, v, w = 1) => e.transientRuntimeRef.current.beginEvent(M, v, w),
    ensureCollectiveMemoryFx: (M) => {
      const v = t.current;
      if (!Od(v.collectiveMemoryEnabled, v.collectiveMemoryUi)) return v.collectiveFxRef.current;
      const w = i(M, "collectiveMemory");
      !v.finalMixProbeRef.current &&
        v.finalMixAnalyserRef.current &&
        (v.finalMixProbeRef.current = Wz(M, v.finalMixAnalyserRef.current, 1024));
      const R = { drone: 0.72, particles: 0.66, waves: 0.58, myzel: 0.78 };
      for (const k of ["drone", "particles", "waves", "myzel"]) {
        if (!Ap(!0, v.collectiveMemoryUi[k]) || v.collectiveFxRef.current[k]) continue;
        const I = VY(M, {
          name: `${k}_memory`,
          destination: w,
          sendLevel: v.collectiveMemoryUi[k].send,
          baseWet: v.collectiveMemoryUi[k].wet,
          complementarity: R[k]
        });
        const lane = __xenLocalSend(M, v.collectiveMemorySendsRef.current, k, 1);
        lane.connect(I.input);
        v.collectiveFxRef.current[k] = I;
        const src =
          k === "drone"
            ? v.nexusRefs.current.droneRhythmGain
            : k === "myzel"
              ? v.nexusRefs.current.myzelMasterGain
              : null;
        __xenConnectLocal(M, src, lane);
      }
      return (n(), v.collectiveFxRef.current);
    },
    releaseCollectiveMemoryFx: () => {
      const v = t.current;
      let released = false;
      for (const k of ["drone", "particles", "waves", "myzel"]) {
        const fx = v.collectiveFxRef.current[k];
        if (!fx) continue;
        v.collectiveMemorySendsRef.current[k]?.disconnect();
        fx.disconnect();
        v.collectiveFxRef.current[k] = null;
        released = true;
      }
      if (released) {
        v.collectiveMemoryFramesRef.current.length = 0;
        v.collectiveMemorySummaryRef.current = null;
      }
      return released;
    },
    ensurePsychedelicSpiralDevice: (M) => {
      const v = t.current;
      if (!Od(v.psychedelicSpiralEnabled, v.psychedelicSpiralUi))
        return v.psychedelicSpiralRef.current;
      if ((r(M), !v.psychedelicSpiralRef.current)) {
        const w = AZ(M, {
          enabled: v.psychedelicSpiralEnabled,
          drive: v.psychedelicSpiralUi.drive,
          color: v.psychedelicSpiralUi.color,
          motion: v.psychedelicSpiralUi.motion,
          feedback: v.psychedelicSpiralUi.feedback,
          bloom: v.psychedelicSpiralUi.bloom,
          mix: v.psychedelicSpiralUi.mix,
          stereoWidth: v.psychedelicSpiralUi.stereoWidth,
          outputGain: v.psychedelicSpiralUi.outputGain
        });
        (w.connect(i(M, "psychedelicSpiral")),
          (v.psychedelicSpiralRef.current = w),
          Object.keys(v.psychedelicSpiralSendsRef.current).forEach((R) => {
            const k = __xenLocalSend(M, v.psychedelicSpiralSendsRef.current, R);
            k.connect(w.input);
          }),
          [
            [v.nexusRefs.current.droneVolumeBus, v.psychedelicSpiralSendsRef.current.drone],
            [v.nexusRefs.current.myzelMasterGain, v.psychedelicSpiralSendsRef.current.myzel]
          ].forEach(([src, lane]) => __xenConnectLocal(M, src, lane)));
      }
      return (n(), v.psychedelicSpiralRef.current);
    },
    releasePsychedelicSpiralDevice: () => {
      const v = t.current,
        fx = v.psychedelicSpiralRef.current;
      if (!fx) return false;
      for (const lane of Object.values(v.psychedelicSpiralSendsRef.current)) {
        if (!lane) continue;
        lane.gain.value = 0;
        lane.disconnect();
      }
      fx.destroy();
      v.psychedelicSpiralRef.current = null;
      return true;
    },
    ensureTransientDriveDevice: (M) => {
      const v = t.current;
      if (!Od(!!v.nParamsUI.droneDriveOn, v.transientDriveUi)) return v.transientDriveFxRef.current;
      if ((r(M), !v.transientDriveFxRef.current)) {
        const w = iJ(M, i(M, "transientDrive"));
        ((v.transientDriveFxRef.current = w),
          Object.keys(v.transientDriveSendsRef.current).forEach((R) => {
            const k = M.createGain();
            ((k.gain.value = 0), k.connect(w.input), (v.transientDriveSendsRef.current[R] = k));
          }),
          v.nexusRefs.current.droneVolumeBus &&
            v.transientDriveSendsRef.current.drone &&
            v.nexusRefs.current.droneVolumeBus.connect(v.transientDriveSendsRef.current.drone),
          v.nexusRefs.current.myzelMasterGain &&
            v.transientDriveSendsRef.current.myzel &&
            v.nexusRefs.current.myzelMasterGain.connect(v.transientDriveSendsRef.current.myzel));
      }
      return (n(), v.transientDriveFxRef.current);
    },
    ensureEnterHoldPsyFxDevice: (M) => {
      const v = t.current;
      if (!v.enterHoldPsyFxEnabled) return v.enterHoldPsyFxRef.current;
      if ((r(M), !v.enterHoldPsyFxRef.current)) {
        const w = xZ(M, {
          destination: i(M, "enterHoldPsyFx"),
          enabled: v.enterHoldPsyFxEnabled,
          bpm: v.nexusParamsRef.current.quantizeBpm,
          depth: v.enterHoldPsyFxUi.depth,
          color: v.enterHoldPsyFxUi.color,
          flicker: v.enterHoldPsyFxUi.flicker,
          mix: v.enterHoldPsyFxUi.mix,
          bassMotion: v.enterHoldPsyFxUi.bassMotion,
          outputGain: v.enterHoldPsyFxUi.outputGain
        });
        v.enterHoldPsyFxRef.current = w;
        const R = __xenLocalSend(M, v.enterHoldPsyFxSendsRef.current, "waves");
        R.connect(w.waveInput);
        const k = __xenLocalSend(M, v.enterHoldPsyFxSendsRef.current, "bass");
        k.connect(w.bassInput);
      }
      return (n(), v.enterHoldPsyFxRef.current);
    },
    releaseEnterHoldPsyFxDevice: () => {
      const v = t.current,
        fx = v.enterHoldPsyFxRef.current;
      if (!fx) return false;
      for (const lane of Object.values(v.enterHoldPsyFxSendsRef.current)) {
        if (!lane) continue;
        lane.gain.value = 0;
        lane.disconnect();
      }
      fx.disconnect();
      v.enterHoldPsyFxRef.current = null;
      return true;
    },
    ensureSchwarmdeuterDevice: (M) => {
      const v = t.current;
      if (!Od(v.schwarmEnabled, v.schwarmUi)) return v.schwarmdeuterRef.current;
      if ((r(M), !v.schwarmdeuterRef.current)) {
        const w = new OZ(M, {
          params: {
            amount: v.schwarmUi.amount,
            interpretiveBias: v.schwarmUi.interpretiveBias,
            sensitivity: v.schwarmUi.sensitivity,
            memorySeconds: v.schwarmUi.memorySeconds,
            densityBias: v.schwarmUi.densityBias,
            weave: v.schwarmUi.weave,
            material: v.schwarmUi.material,
            pitchEntropyMode: v.schwarmUi.pitchEntropyMode ?? "chromatic12",
            bypass: !v.schwarmEnabled
          }
        });
        (w.connect(i(M, "schwarmdeuter")),
          (v.schwarmdeuterRef.current = w),
          Object.keys(v.schwarmdeuterSendsRef.current).forEach((R) => {
            const k = __xenLocalSend(M, v.schwarmdeuterSendsRef.current, R);
            k.connect(w.input);
          }),
          [
            [v.nexusRefs.current.droneVolumeBus, v.schwarmdeuterSendsRef.current.drone],
            [v.nexusRefs.current.myzelMasterGain, v.schwarmdeuterSendsRef.current.myzel]
          ].forEach(([src, lane]) => __xenConnectLocal(M, src, lane)));
      }
      return (n(), v.schwarmdeuterRef.current);
    },
    releaseSchwarmdeuterDevice: () => {
      const v = t.current,
        fx = v.schwarmdeuterRef.current;
      if (!fx) return false;
      for (const lane of Object.values(v.schwarmdeuterSendsRef.current)) {
        if (!lane) continue;
        lane.gain.value = 0;
        lane.disconnect();
      }
      fx.dispose();
      v.schwarmdeuterRef.current = null;
      return true;
    },
    ensureMyzelPostFxRouter: (M) => {
      const v = t.current;
      if (!v.myzelEnabled || !v.myzelPostFxEnabled || v.myzelPostFxParallel <= 0.002)
        return v.myzelPostFxRouterRef.current;
      const inputs = __xenPrepareMyzelPostPorts(M, v.myzelPostFxSendsRef.current);
      if ((r(M), !v.myzelPostFxRouterRef.current)) {
        const w = eJ(M, i(M, "myzelPostFx"), inputs);
        ((v.myzelPostFxRouterRef.current = w),
          Object.keys(v.myzelPostFxSendsRef.current).forEach((R) => {
            v.myzelPostFxSendsRef.current[R] = w.inputs[R];
          }));
      }
      return (
        v.nexusRefs.current.droneVolumeBus &&
          v.myzelPostFxSendsRef.current.drone &&
          !v.myzelPostFxConnectionsRef.current.drone &&
          (v.nexusRefs.current.droneVolumeBus.connect(v.myzelPostFxSendsRef.current.drone),
          (v.myzelPostFxConnectionsRef.current.drone = !0)),
        v.nexusRefs.current.myzelMasterGain &&
          v.myzelPostFxSendsRef.current.myzel &&
          !v.myzelPostFxConnectionsRef.current.myzel &&
          (v.nexusRefs.current.myzelMasterGain.connect(v.myzelPostFxSendsRef.current.myzel),
          (v.myzelPostFxConnectionsRef.current.myzel = !0)),
        n(),
        v.myzelPostFxRouterRef.current
      );
    },
    collectSchwarmSnapshots: () => {
      const M = performance.now(),
        v = [];
      return (
        e.nexusRefs.current.agents.slice(0, 40).forEach((w, R) => {
          const k = Number.isFinite(w.lastHit) ? Math.max(0, 1 - (M - w.lastHit) / 420) : 0;
          v.push({
            id: `agent-${R}`,
            x: w.x,
            y: w.y,
            vx: w.vx,
            vy: w.vy,
            life: k,
            energy: Math.max(0.12, w.lastHitGain || k || 0.2),
            ratio: w.ratio,
            freq: 220 * Math.max(0.125, w.ratio),
            hue: (((w.ratio * 180) % 360) + 360) % 360,
            justSpawned: k > 0.75
          });
        }),
        e.gameRefs.current.particles.slice(0, 24).forEach((w, R) => {
          v.push({
            id: `game-${R}`,
            x: w.x,
            y: w.y,
            vx: w.vx,
            vy: w.vy,
            life: w.life,
            energy: Math.max(0.08, w.life),
            hue: w.hue,
            justSpawned: w.life > 0.82
          });
        }),
        v
      );
    },
    audioDeviceRackRuntimeBoundaryExtractedFromAppTsx: !0,
    noWaveStarterBassOrRootFollowHotPathMoved: !0,
    fullBrowserSanityRequiredAfterThisCut: !0
  };
}
const mw = "xensonar-blob-worklet-smoke-probe",
  JZ = `
class XensonarBlobWorkletSmokeProbe extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'silentGate', defaultValue: 0, minValue: 0, maxValue: 0, automationRate: 'k-rate' }
    ];
  }

  constructor() {
    super();
    this._stopped = false;
    this.port.onmessage = (ev) => {
      if (ev && ev.data === 'stop') this._stopped = true;
    };
    this.port.postMessage({ type: 'xensonar-blob-worklet-smoke-ready' });
  }

  process(_inputs, outputs) {
    const output = outputs[0];
    if (output) {
      for (let channel = 0; channel < output.length; channel += 1) {
        output[channel].fill(0);
      }
    }
    this._stopped = true;
    return false;
  }
}

registerProcessor('${mw}', XensonarBlobWorkletSmokeProbe);
`;
let S1 = {
  status: "unstarted",
  requestedAtMs: null,
  completedAtMs: null,
  processorName: mw,
  detail: null,
  errorMessage: null
};
const z5 = new WeakMap();
function PA() {
  return typeof performance < "u" && typeof performance.now == "function"
    ? performance.now()
    : Date.now();
}
function IA(e) {
  if (((S1 = { ...S1, ...e, processorName: mw }), typeof window < "u")) {
    const t = window;
    t.__XENSONAR_BLOB_WORKLET_SMOKE__ = { ...S1 };
  }
  return S1;
}
function ZZ() {
  if (typeof window > "u") return !1;
  try {
    return window.location?.protocol === "file:";
  } catch {
    return !1;
  }
}
function __xenIsVerifiedNativeLiveContext(e) {
  return !!(
    e &&
    e.__xenNative === !0 &&
    e._transport &&
    e._transport.stamps === !0 &&
    typeof window < "u" &&
    window.__xenNativeAudioTransport === e._transport
  );
}
function v1(e, t) {
  return IA({
    status: "unsupported",
    requestedAtMs: t,
    completedAtMs: PA(),
    detail: e,
    errorMessage: null
  });
}
function j5(e, t) {
  try {
    e?.port?.postMessage?.("stop");
  } catch {}
  try {
    if (e?.port) e.port.onmessage = null;
  } catch {}
  try {
    e?.port?.close?.();
  } catch {}
  try {
    e?.disconnect?.();
  } catch {}
  try {
    t?.disconnect?.();
  } catch {}
}
async function eee(e) {
  const t = PA();
  if (
    (IA({
      status: "unstarted",
      requestedAtMs: t,
      completedAtMs: null,
      detail: "blob-worklet-smoke-test-requested",
      errorMessage: null
    }),
    ZZ())
  )
    return v1("file-origin-blocks-blob-worklet", t);
  if (__xenIsVerifiedNativeLiveContext(e))
    return IA({
      status: "skipped",
      requestedAtMs: t,
      completedAtMs: PA(),
      detail: "skipped-on-verified-native-live-context",
      errorMessage: null
    });
  if (typeof Blob > "u" || typeof URL > "u" || typeof URL.createObjectURL != "function")
    return v1("blob-url-unavailable", t);
  if (!("audioWorklet" in e) || !e.audioWorklet || typeof e.audioWorklet.addModule != "function")
    return v1("audio-worklet-unavailable", t);
  if (typeof AudioWorkletNode > "u") return v1("audio-worklet-node-unavailable", t);
  let n = null,
    r = null,
    a = null,
    timer = 0,
    cleaned = !1;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = !0;
    if (timer) {
      try {
        window.clearTimeout(timer);
      } catch {}
      timer = 0;
    }
    j5(r, a);
  };
  try {
    const o = new Blob([JZ], { type: "application/javascript" });
    ((n = URL.createObjectURL(o)),
      await e.audioWorklet.addModule(n),
      (r = new AudioWorkletNode(e, mw, {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        parameterData: { silentGate: 0 }
      })),
      (r.port.onmessage = (ev) => {
        if (ev?.data?.type === "xensonar-blob-worklet-smoke-ready") cleanup();
      }),
      (a = e.createGain()),
      (a.gain.value = 0),
      r.connect(a),
      ih.existing(e)?.authorizeSilent(a, "blob-worklet-smoke:zero-gain"),
      a.connect(e.destination));
    const i = IA({
      status: "loaded",
      requestedAtMs: t,
      completedAtMs: PA(),
      detail: "blob-url-module-loaded-and-silent-node-instantiated",
      errorMessage: null
    });
    return ((timer = window.setTimeout(cleanup, 90)), i);
  } catch (o) {
    return (
      cleanup(),
      IA({
        status: "failed",
        requestedAtMs: t,
        completedAtMs: PA(),
        detail: "blob-worklet-smoke-test-failed",
        errorMessage: o instanceof Error ? o.message : String(o)
      })
    );
  } finally {
    if (n)
      try {
        URL.revokeObjectURL(n);
      } catch {}
  }
}
function tee(e) {
  const t = z5.get(e);
  if (t) return t;
  const n = eee(e);
  return (z5.set(e, n), n);
}
const nee = [
    { freq: 220, offsetSec: 0, cutoffHz: 1800 },
    { freq: 660, offsetSec: 0.03, cutoffHz: 2600 },
    { freq: 110, offsetSec: 0.06, cutoffHz: 900 },
    { freq: 1800, offsetSec: 0.09, cutoffHz: 5200 },
    { freq: 440, offsetSec: 0.12, cutoffHz: 2400 }
  ],
  G5 = { outputGain: 0 };
function ree(e, t, n) {
  const r = e.currentTime + Math.max(0, n.offsetSec),
    a = e.createOscillator(),
    o = e.createBiquadFilter(),
    i = e.createGain();
  ((a.type = n.freq > 1200 ? "triangle" : "sine"),
    a.frequency.setValueAtTime(n.freq, r),
    (o.type = "lowpass"),
    o.frequency.setValueAtTime(n.cutoffHz, r),
    o.Q.setValueAtTime(n.freq > 1e3 ? 1.2 : 0.8, r),
    i.gain.setValueAtTime(G5.outputGain, r),
    i.gain.setValueAtTime(G5.outputGain, r + 0.18),
    a.connect(o),
    o.connect(i),
    i.connect(t),
    (a.onended = () => {
      try {
        a.disconnect();
      } catch {}
      try {
        o.disconnect();
      } catch {}
      try {
        i.disconnect();
      } catch {}
    }),
    a.start(r),
    a.stop(r + 0.18));
}
function aee(e, t, n = nee) {
  t.length !== 0 &&
    n.forEach((r, a) => {
      const o = t[Math.min(a, t.length - 1)];
      o && ree(e, o, r);
    });
}
const Kd = "xensonar:melodic-sample-library-updated",
  PP = "xensonar:melodic-sample-library-status";
function pw(e) {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(Kd, { detail: e }));
}
function oee(e) {
  typeof window > "u" || window.dispatchEvent(new CustomEvent(PP, { detail: e }));
}
