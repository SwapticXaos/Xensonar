/**
 * Live Room — Core Instrument State Defaults, Scale Tables & Persistence
 *
 * Part of js-010-main-bundle. Declares default Live Room synthesis parameters,
 * microtonal tuning definitions, and state normalization/hydration helpers.
 */

function sY() {
  let e = -1 / 0,
    t = 0,
    n = 0;
  return {
    tryStart(/** @type {import('../ts/runtime/voiceAdmission').VoiceAdmissionSource} */ r, a, /** @type {number} */ o, /** @type {boolean} */ i, traceId) {
      // Same original limits: <=8 waves, <=2 secondary sources / 32ms;
      // trace is opt-in and entirely outside the audio rendering callback.
      let /** @type {string | null} */ why = null;
      if (!Number.isFinite(a)) why = "invalid-time";
      else if (!i) why = "external-capacity";
      else if (o >= 96) why = "scheduled-voices";
      else {
        if ((a < e || a - e >= 0.032) && ((e = a), (t = 0), (n = 0))) {
        }
        if (r === "wave") {
          if (t >= 8) why = "wave-rate32";
          else t += 1;
        } else {
          if (n >= 2) why = "secondary-rate32";
          else n += 1;
        }
      }
      if (typeof __XenAudioProbe !== "undefined" && __XenAudioProbe.enabled)
        __XenAudioProbe.record("gate32", r, why ?? "admitted", a, traceId);
      return why === null;
    }
  };
}
/* TS-MOD-11: Runtime issue reporter & audioPressureMap live in src/ts/runtime/audioPressureMap.ts. */
let {
  reportRuntimeError: hr,
  recordAudioPressureEvent: ea,
  recordAudioPressureAdaptiveAction: fr,
  readLivePressureBias750: __xenLivePressureBias750,
  readAudioPressureTimeline: Gz,
  readAudioPressureSnapshot: Gd,
  computeEffectivePressureBias: fY,
  calibrateAudioPressure: O0,
  installAudioPressureWindowHooks: AY
} = __XenTs_audioPressureMap;
AY();
/* Playback Clock, Master Bus EQ & Dynamics Helpers (Wave 4 formatted) */
function xY() {
  return performance.now() / 1e3;
}
function Ii(/** @type {AudioContext} */ e) {
  return e?.currentTime ?? xY();
}
function MY(/** @type {number} */ e, /** @type {number} */ t, n = 0) {
  const r = Math.max(1e-4, t);
  return Math.ceil((e + Math.max(0, n)) / r) * r;
}
function wY(e, t) {
  const n = Math.max(1e-4, e.playbackRate ?? 1);
  return (t - e.startTimeSec) * n + e.startOffsetSec;
}
function RY(e, t) {
  const n = Math.max(1e-4, e.durationSec),
    r = wY(e, t);
  return e.loop ? (((r % n) + n) % n) / n : Math.max(0, Math.min(1, r / n));
}
const EY = (/** @type {Record<string, any>} */ { getAudioNow: e, shouldRun: t, tasks: n, onMetrics: r, onTaskError: a }) => {
    let o = 0,
      i = false,
      s = 0,
      l = 0,
      c = 0,
      d = 0,
      p = 0,
      f = 0,
      b = 0;
    const g = /* @__PURE__ */ new Set(),
      y = /* @__PURE__ */ new Map(),
      x = () => {
        ((c = 0), (d = 0), (p = 0), (f = 0), (b = 0));
      },
      A = (/** @type {string} */ v, w) => {
        if (!g.has(v)) {
          g.add(v);
          try {
            a ? a(w, v) : console.error(`[controlScheduler] ${v}`, w);
          } catch {}
        }
      },
      M = (/** @type {number} */ v) => {
        if (!r || b === 0 || (c === 0 && (c = v), v - c < 480)) return;
        const w = {
          avgFrameMs: d / b,
          avgWorkMs: p / b,
          workRatio: Math.min(1, Math.max(0, p / Math.max(1, d))),
          taskRuns: f,
          taskCount: n.length
        };
        (x(), (c = v));
        try {
          (r(w), g.delete("scheduler:metrics"));
        } catch (R) {
          A("scheduler:metrics", R);
        }
      };
    return {
      start() {
        if (i) return;
        i = true;
        const v = ++s;
        ((l = 0), x());
        const w = () => i && s === v,
          R = (/** @type {number} */ k) => {
            if (!w()) return;
            o = 0;
            const I = l > 0 ? Math.max(0, k - l) : 16.7;
            l = k;
            let E = 0,
              F = 0;
            try {
              if (!t || t()) {
                const L = e();
                g.delete("scheduler:clock");
                for (const B of n) {
                  if (!w()) return;
                  const O = y.get(B.id) ?? Number.NEGATIVE_INFINITY,
                    T = Number.isFinite(B.intervalMs) ? Math.max(8, B.intervalMs) : 8;
                  if (k - O < T) continue;
                  y.set(B.id, k);
                  const _ = r ? performance.now() : 0;
                  try {
                    (B.run({ audioNow: L, perfNow: k, dtMs: I }), g.delete(B.id));
                  } catch (G) {
                    A(B.id, G);
                  }
                  (r && (E += Math.max(0, performance.now() - _)), F++);
                }
              }
            } catch (L) {
              A("scheduler:clock", L);
            } finally {
              w() &&
                (r && ((d += I), (p += E), (f += F), b++, M(k)),
                w() && (o = requestAnimationFrame(R)));
            }
          };
        o = requestAnimationFrame(R);
      },
      stop() {
        ((i = false),
          s++,
          o && cancelAnimationFrame(o),
          (o = 0),
          (l = 0),
          x(),
          y.clear(),
          g.clear());
      }
    };
  },
  _0 = /* @__PURE__ */ new WeakMap(),
  FY = 2,
  Hz = "__XENSONAR_PARAM_GATE_OFF__",
  TY = () => globalThis[Hz] === true,
  LY = (e) => {
    globalThis[Hz] = !e;
  },
  rl = { issued: 0, skipped: 0, refreshed: 0 },
  BY = () => ({ ...rl }),
  DY = () => {
    ((rl.issued = 0), (rl.skipped = 0), (rl.refreshed = 0));
  };
/** Was the same asked of it a moment ago? @param {import('../ts/live/masterGraph').ParamRequest | undefined} e @param {string} t @param {number} n @param {number} r @param {number} a */
function uF(e, t, n, r, a) {
  return TY() || !e || e.kind !== t || e.value !== n || e.timeConstant !== r || !(a >= e.at)
    ? false
    : a - e.at < FY
      ? true
      : ((rl.refreshed += 1), false);
}
/** @param {AudioParam} e @param {number} t target @param {number} n time @param {number} r time constant @param {boolean} [a] */
function Io(e, t, n, r, a = false) {
  const o = a ? "target-cancel" : "target";
  return uF(_0.get(e), o, t, r, n)
    ? ((rl.skipped += 1), false)
    : (a && e.cancelScheduledValues(n),
      e.setTargetAtTime(t, n, r),
      _0.set(e, { kind: o, value: t, timeConstant: r, at: n }),
      (rl.issued += 1),
      true);
}
/** @param {AudioParam} e @param {number} t @param {number} n time */
function wo(e, t, n) {
  const r = "assign";
  return uF(_0.get(e), r, t, 0, n)
    ? ((rl.skipped += 1), false)
    : ((e.value = t),
      _0.set(e, { kind: r, value: t, timeConstant: 0, at: n }),
      (rl.issued += 1),
      true);
}
function o2(/** @type {AudioParam} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  const r = "set-value-at-time";
  return uF(_0.get(e), r, t, 0, n)
    ? ((rl.skipped += 1), false)
    : (e.setValueAtTime(t, n),
      _0.set(e, { kind: r, value: t, timeConstant: 0, at: n }),
      (rl.issued += 1),
      true);
}
try {
  globalThis.__xensonarParamWriteGate = { stats: BY, reset: DY, enable: LY };
} catch {}
const NY = ["drone", "particles", "waves", "myzel"],
  Vz = /* @__PURE__ */ new WeakMap(),
  Ap = (/** @type {boolean} */ e, t) => !!e && !!t?.enabled && (t.send ?? 0) > 2e-3,
  Od = (/** @type {boolean} */ e, t) => !!e && NY.some((n) => Ap(true, t[n])),
  Xm = (/** @type {GainNode | null | undefined} */ e, /** @type {boolean} */ t) => {
    e && Vz.set(e, t);
  },
  aw = (/** @type {AudioNode | null | undefined} */ e) => !!e && Vz.get(e) !== false,
  bP = /* @__PURE__ */ new WeakSet();
/** Does it once until `Ym` is called. @param {object} e @param {() => void} t */
function gd(e, t) {
  bP.has(e) || (t(), bP.add(e));
}
const Ym = (/** @type {object} */ e) => {
  bP.delete(e);
};
/** Closes all lanes. @param {Record<string, GainNode | null>} e @param {number} t */
function g1(e, t) {
  for (const n of Object.values(e)) n && Io(n.gain, 0, t, 0.08);
}
function wb(/** @type {GainNode} */ e, /** @type {number} */ t, /** @type {number} */ n) {
  Io(e.gain, t, n, 0.08);
}
const jn = (/** @type {number} */ e) => clampNum(e, 0, 1),
  b1 = (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) => {
    if (!Number.isFinite(e)) return t;
    const r = t - e;
    return Math.abs(r) <= n ? t : e + Math.sign(r) * n;
  },
  OY = [1, 16 / 15, 9 / 8, 6 / 5, 5 / 4, 4 / 3, 11 / 8, 3 / 2, 8 / 5, 5 / 3, 7 / 4, 15 / 8, 2],
  Ld = (/** @type {number} */ e, /** @type {number} */ t, /** @type {number} */ n) => {
    let r = Math.max(1e-3, e);
    for (; r < t;) r *= 2;
    for (; r > n;) r *= 0.5;
    return clampNum(r, t, n);
  },
  Rx = (/** @type {number} */ e, /** @type {number} */ t) => Math.abs(Math.log2(Math.max(1e-6, e) / Math.max(1e-6, t))),
  _Y = (/** @type {number} */ e) => {
    let t = Math.max(1e-6, e);
    for (; t < 1;) t *= 2;
    for (; t >= 2;) t *= 0.5;
    let n = Number.POSITIVE_INFINITY;
    for (const r of OY) {
      const a = Math.abs(Math.log2(t / r));
      a < n && (n = a);
    }
    return n;
  },
  zY = (/** @type {import('../ts/live/masterGraph').SpectralPeak[]} */ e, /** @type {number} */ t) => {
    if (!e.length) return { rootHz: t, clarity: 0, tension: 0.5, spread: 0.5 };
    const n = /* @__PURE__ */ new Map();
    for (const c of e.slice(0, 10))
      for (let d = 1; d <= 6; d += 1) {
        const p = Ld(c.freq / d, 55, 440),
          f = p.toFixed(2);
        n.has(f) || n.set(f, p);
      }
    let r = t,
      a = -1,
      o = 0;
    for (const c of n.values()) {
      let d = 0,
        p = 0;
      for (const f of e) {
        let b = 0;
        for (const g of [1, 6 / 5, 5 / 4, 4 / 3, 3 / 2, 7 / 4, 2, 5 / 2, 3, 4, 5, 6]) {
          const y = Ld(c * g, f.freq * 0.5, f.freq * 2),
            x = Rx(y, f.freq),
            A = Math.exp(-(x * x) / 18e-4);
          A > b && (b = A);
        }
        ((d += f.amp * b), (p += f.amp));
      }
      d > a && ((a = d), (o = p), (r = c));
    }
    let i = 0,
      s = 0,
      l = 0;
    for (const c of e) {
      const d = c.freq / Math.max(1e-6, r),
        p = _Y(d);
      ((i += jn(p / 0.115) * c.amp), (s += jn(Rx(c.freq, r) / 2.75) * c.amp), (l += c.amp));
    }
    return {
      rootHz: r,
      clarity: jn(a / Math.max(1e-6, o)),
      tension: jn(i / Math.max(1e-6, l)),
      spread: jn(s / Math.max(1e-6, l))
    };
  },
  jY = (e = 1.6, t = 2048) => globalThis.__XenCurves.tanh(e, t, false),
  Wz = (/** @type {BaseAudioContext} */ e, /** @type {AnalyserNode | null | undefined} */ t, n = 2048) => {
    const r = t ?? e.createAnalyser();
    return (
      (r.fftSize = n),
      (r.smoothingTimeConstant = 0.72),
      {
        analyser: r,
        freqData: new Uint8Array(new ArrayBuffer(r.frequencyBinCount)),
        timeData: new Uint8Array(new ArrayBuffer(r.fftSize)),
        prevFreqData: new Float32Array(r.frequencyBinCount)
      }
    );
  },
  /** @type {(e: import('../ts/live/masterGraph').ListeningProbe, t: number) => import('../ts/live/masterGraph').ListeningFrame} */
  qz = (e, t) => {
    (e.analyser.getByteFrequencyData(e.freqData), e.analyser.getByteTimeDomainData(e.timeData));
    let n = 0,
      r = 0;
    for (let I = 0; I < e.timeData.length; I += 1) {
      const E = (e.timeData[I] - 128) / 128;
      if (((n += E * E), I > 0)) {
        const F = e.timeData[I - 1] - 128,
          L = e.timeData[I] - 128;
        ((F >= 0 && L < 0) || (F < 0 && L >= 0)) && (r += 1);
      }
    }
    n = Math.sqrt(n / Math.max(1, e.timeData.length));
    const a = Math.max(1, Math.floor(e.freqData.length * 0.14)),
      o = Math.max(a + 1, Math.floor(e.freqData.length * 0.52));
    let i = 0,
      s = 0,
      l = 0,
      c = 0,
      d = 0,
      p = 0,
      f = 0;
    const /** @type {import('../ts/live/masterGraph').SpectralPeak[]} */ b = [],
      g = e.analyser.context.sampleRate,
      y = e.analyser.fftSize;
    for (let I = 0; I < e.freqData.length; I += 1) {
      const E = e.freqData[I] / 255,
        F = E * E;
      (I < a ? (i += F) : I < o ? (s += F) : (l += F),
        (c += Math.abs(E - e.prevFreqData[I])),
        (e.prevFreqData[I] = E),
        E > 0.16 && (d += 1));
      const L = (I * g) / Math.max(1, y);
      L >= 40 && L <= 8e3 && ((p += L * F), (f += F));
    }
    for (let I = 2; I < e.freqData.length - 2; I += 1) {
      const E = e.freqData[I] / 255;
      if (!(E < 0.13) && E >= e.freqData[I - 1] / 255 && E >= e.freqData[I + 1] / 255) {
        const F = (I * g) / Math.max(1, y);
        F >= 45 && F <= 6e3 && b.push({ freq: F, amp: E });
      }
    }
    b.sort((I, E) => E.amp - I.amp);
    const x = b.slice(0, 14),
      A = Math.max(1e-6, i + s + l),
      M = jn((s * 0.42 + l * 1.18) / A),
      v = jn(
        (d / Math.max(1, e.freqData.length)) * 0.65 + (c / Math.max(1, e.freqData.length)) * 0.35
      ),
      w = jn(
        (c / Math.max(1, e.freqData.length)) * 1.6 + (r / Math.max(1, e.timeData.length)) * 1.2
      ),
      R = f > 1e-6 ? p / f : 900,
      k = zY(x, Ld(R * 0.5, 70, 330));
    return {
      time: t,
      energy: jn(n * 3.4),
      brightness: M,
      density: v,
      motion: w,
      low: jn(i / A),
      mid: jn(s / A),
      high: jn(l / A),
      spectralCentroidHz: clampNum(R, 60, 8e3),
      harmonicRootHz: clampNum(k.rootHz, 55, 440),
      harmonicClarity: k.clarity,
      intervalTension: k.tension,
      rootSpread: k.spread
    };
  },
  /** @type {(e: import('../ts/live/masterGraph').ListeningFrame[], t: import('../ts/live/masterGraph').ListeningFrame, n: number) => import('../ts/live/masterGraph').ListeningFrame[]} */
  GY = (e, t, n) => {
    e.push(t);
    const r = t.time - n;
    let a = 0;
    for (; a < e.length - 1 && e[a].time < r;) a++;
    return (a && e.splice(0, a), e);
  },
  /** @type {(e: import('../ts/live/masterGraph').ListeningFrame[], t: number) => import('../ts/live/masterGraph').ListeningMemory} */
  HY = (e, t) => {
    if (!e.length)
      return {
        time: 0,
        energy: 0,
        brightness: 0.5,
        density: 0,
        motion: 0,
        low: 0.33,
        mid: 0.34,
        high: 0.33,
        spectralCentroidHz: 900,
        harmonicRootHz: 220,
        harmonicClarity: 0,
        intervalTension: 0.5,
        rootSpread: 0.5,
        contrast: 0,
        windowSeconds: t
      };
    const n = e[e.length - 1].time;
    let r = 0,
      a = 0,
      o = 0,
      i = 0,
      s = 0,
      l = 0,
      c = 0,
      d = 0,
      p = 0,
      f = 0,
      b = 0,
      g = 0,
      y = 0,
      x = 0;
    for (const k of e) {
      const I = n - k.time,
        F = 0.35 + (1 - jn(I / Math.max(1e-3, t))) * 0.65;
      ((r += F),
        (a += k.energy * F),
        (o += k.brightness * F),
        (i += k.density * F),
        (s += k.motion * F),
        (l += k.low * F),
        (c += k.mid * F),
        (d += k.high * F),
        (p += k.spectralCentroidHz * F),
        (f += k.harmonicClarity * F),
        (b += k.intervalTension * F),
        (g += k.rootSpread * F),
        (y += Math.log2(Math.max(1e-6, k.harmonicRootHz)) * F));
    }
    const A = 1 / Math.max(1e-6, r),
      M = o * A,
      v = a * A,
      w = Math.pow(2, y * A),
      R = p * A;
    for (const k of e) {
      const I = n - k.time,
        F = 0.35 + (1 - jn(I / Math.max(1e-3, t))) * 0.65;
      x +=
        (Math.abs(k.brightness - M) +
          Math.abs(k.energy - v) * 0.75 +
          Rx(k.harmonicRootHz, w) * 0.55 +
          jn(Math.abs(k.spectralCentroidHz - R) / 2600) * 0.4) *
        F;
    }
    return {
      time: n,
      energy: jn(a * A),
      brightness: jn(M),
      density: jn(i * A),
      motion: jn(s * A),
      low: jn(l * A),
      mid: jn(c * A),
      high: jn(d * A),
      spectralCentroidHz: clampNum(R, 60, 8e3),
      harmonicRootHz: clampNum(w, 55, 440),
      harmonicClarity: jn(f * A),
      intervalTension: jn(b * A),
      rootSpread: jn(g * A),
      contrast: jn(x * A * 1.45),
      windowSeconds: t
    };
  },
  VY = (/** @type {BaseAudioContext} */ e, /** @type {import('../ts/live/masterGraph').MemoryEchoOptions} */ t) => {
    const n = e.createGain(),
      r = e.createGain(),
      a = e.createGain(),
      o = e.createGain(),
      i = e.createWaveShaper(),
      s = e.createBiquadFilter(),
      l = e.createBiquadFilter(),
      c = e.createBiquadFilter(),
      d = e.createBiquadFilter(),
      p = e.createBiquadFilter(),
      f = e.createBiquadFilter(),
      b = e.createBiquadFilter(),
      g = e.createGain(),
      y = e.createDelay(0.4),
      x = e.createGain(),
      A = e.createBiquadFilter(),
      M = e.createGain(),
      v = e.createDelay(0.03),
      w = e.createGain(),
      R = e.createBiquadFilter(),
      k = e.createGain(),
      I = e.createStereoPanner(),
      E = e.createOscillator(),
      F = e.createGain(),
      L = clampNum(t.sendLevel ?? 0.48, 0, 1.5),
      B = clampNum(t.baseWet ?? 0.34, 0, 1),
      O = clampNum(t.complementarity ?? 0.72, 0, 1);
    ((n.gain.value = L),
      (r.gain.value = 1),
      (o.gain.value = 1.15),
      (i.curve = jY(1.7)),
      (i.oversample = globalThis.__xenOS?.(i, "4x") ?? "4x"),
      (s.type = "highpass"),
      (s.frequency.value = 110),
      (s.Q.value = 0.5),
      (l.type = "bandpass"),
      (l.frequency.value = 1200),
      (l.Q.value = 1.8),
      (c.type = "lowpass"),
      (c.frequency.value = 3200),
      (c.Q.value = 0.7),
      (d.type = "lowshelf"),
      (d.frequency.value = 220),
      (d.gain.value = -2),
      (p.type = "highshelf"),
      (p.frequency.value = 2600),
      (p.gain.value = 1),
      (f.type = "peaking"),
      (f.frequency.value = 540),
      (f.Q.value = 1.8),
      (f.gain.value = 1.5),
      (b.type = "peaking"),
      (b.frequency.value = 960),
      (b.Q.value = 2.2),
      (b.gain.value = 2.1),
      (g.gain.value = B * 0.5),
      (y.delayTime.value = 0.08),
      (x.gain.value = 0.25),
      (A.type = "lowpass"),
      (A.frequency.value = 1800),
      (M.gain.value = B * 0.3),
      (v.delayTime.value = 6e-3),
      (w.gain.value = 0.16),
      (R.type = "bandpass"),
      (R.frequency.value = 1200),
      (R.Q.value = 0.7),
      (k.gain.value = B * 0.08),
      (I.pan.value = 0),
      (E.type = "sine"),
      (E.frequency.value = 0.17),
      (F.gain.value = 15e-4));
    let T = e.currentTime,
      _ = y.delayTime.value,
      G = v.delayTime.value,
      j = x.gain.value,
      N = w.gain.value;
    const W = Wz(e);
    return (
      n.connect(W.analyser),
      n.connect(a),
      a.connect(s),
      s.connect(l),
      l.connect(d),
      d.connect(p),
      p.connect(c),
      c.connect(o),
      o.connect(i),
      i.connect(f),
      f.connect(b),
      b.connect(g),
      g.connect(I),
      b.connect(y),
      y.connect(M),
      M.connect(I),
      y.connect(x),
      x.connect(A),
      A.connect(y),
      b.connect(v),
      v.connect(k),
      k.connect(I),
      v.connect(w),
      w.connect(R),
      R.connect(v),
      E.connect(F),
      F.connect(y.delayTime),
      I.connect(r),
      r.connect(t.destination),
      E.start(),
      {
        name: t.name,
        input: n,
        output: r,
        probe: W,
        setSendLevel(/** @type {number} */ V) {
          n.gain.setTargetAtTime(clampNum(V, 0, 1.5), e.currentTime, 0.08);
        },
        setWet(/** @type {number} */ V) {
          const U = clampNum(V, 0, 1);
          (g.gain.setTargetAtTime(U * 0.52, e.currentTime, 0.08),
            M.gain.setTargetAtTime(U * 0.38, e.currentTime, 0.08),
            k.gain.setTargetAtTime(U * 0.18, e.currentTime, 0.08));
        },
        updateFromMemory(/** @type {import('../ts/live/masterGraph').ListeningMemory} */ V, U = e.currentTime) {
          const H = clampNum(U - T, 0.05, 0.5);
          T = U;
          const q = qz(W, U),
            K = V.brightness - q.brightness,
            Y = V.low - q.low,
            J = jn(0.18 + (1 - V.density) * 0.34 + V.motion * 0.24 + (1 - q.energy) * 0.24),
            Z = jn(0.5 + K * 0.75 * O + (1 - q.brightness) * 0.18),
            te = jn(V.low * 0.7 + q.low * 0.55 - V.high * 0.32),
            X = jn(V.energy * 0.62 + q.energy * 0.38 + V.contrast * 0.15),
            Q = jn(V.high * 0.7 + Z * 0.5 + V.motion * 0.2 - te * 0.2),
            ne = Rx(V.harmonicRootHz, q.harmonicRootHz),
            ee = jn(1 - ne / 0.46),
            ie = jn(V.harmonicClarity * 0.72 + (1 - V.intervalTension) * 0.28),
            de = jn(
              V.intervalTension * 0.72 + q.intervalTension * 0.18 + ne * 0.95 + V.rootSpread * 0.15
            ),
            oe = Ld(
              Math.sqrt(Math.max(55, V.harmonicRootHz) * Math.max(55, q.harmonicRootHz)),
              80,
              880
            ),
            ue = de > 0.62 ? 6 / 5 : de > 0.42 ? 5 / 4 : 9 / 8,
            fe = ie > 0.58 ? 3 / 2 : 4 / 3,
            he = V.harmonicClarity > 0.56 ? 7 / 4 : 11 / 8,
            re = 55 + te * 220 + Math.max(0, Y) * 55,
            le = 360 + Z * 2300 + J * 900,
            Ae = 0.8 + (1 - J) * 4.8 + te * 0.6,
            ce = 900 + Z * 4200 + J * 1900,
            ge = -7 * te,
            Ce = -2 + Q * 9 - V.density * 2.6,
            Re = 1.08 + X * 1.4 + V.motion * 0.55 + ie * 0.2,
            se = clampNum(0.038 + (1 - V.density) * 0.12 + V.motion * 0.018 + Z * 0.01, 0.028, 0.24),
            xe = clampNum(0.1 + J * 0.4 - X * 0.14 + V.contrast * 0.05, 0.08, 0.58),
            Be = clampNum(B * (0.35 + Z * 0.4 + (1 - te) * 0.15 + ie * 0.08), 0.05, 0.9),
            Ie = clampNum(B * (0.12 + J * 0.42 + (1 - X) * 0.06), 0.02, 0.48),
            Qe = 900 + Q * 2100 + J * 500 + ie * 260,
            Ne = 0.06 + V.motion * 0.85 + V.contrast * 0.3,
            Ue = 7e-4 + J * 48e-4,
            Ye = clampNum((V.high - V.low) * 0.3 + (q.brightness - 0.5) * 0.2, -0.35, 0.35),
            Ve = Ld(oe * ue, 180, 3200),
            tt = Ld(V.harmonicRootHz * fe * (ee > 0.55 ? 1 : ue), 240, 4400),
            dt = clampNum(1.1 + ie * 4.6 + (1 - de) * 1.3, 0.7, 8.4),
            gt = clampNum(1 + ie * 5.4 - de * 1.1 + V.motion * 0.4, 0.7, 9.8),
            Ge = clampNum(-1.4 + ie * 6.2 + Z * 1.8 - te * 2.4, -10, 10),
            Te = clampNum(-2 + ie * 7.4 + Q * 2.1 - de * 2.9 + ee * 1.6, -10, 12),
            rt = Ld(V.harmonicRootHz * (ee > 0.52 ? fe : he), 90, 1100),
            lt = clampNum(1 / Math.max(90, rt), 25e-4, 0.016),
            ut = clampNum(0.05 + ie * 0.18 + (1 - de) * 0.08 - X * 0.04, 0.035, 0.28),
            at = clampNum(B * (0.02 + ie * 0.14 + J * 0.04 + ee * 0.03), 8e-3, 0.14),
            qe = Ld(V.spectralCentroidHz * (0.72 + ie * 0.4), 260, 3600),
            mt = clampNum(0.55 + ie * 1.6 + (1 - de) * 0.6, 0.4, 3.2),
            It = b1(_, se, 8e-3 + H * 0.03),
            Ct = b1(G, lt, 85e-5 + H * 32e-4),
            St = b1(j, xe, 0.028 + H * 0.06),
            At = b1(N, ut, 0.018 + H * 0.04);
          ((_ = It),
            (G = Ct),
            (j = St),
            (N = At),
            s.frequency.setTargetAtTime(re, U, 0.14),
            l.frequency.setTargetAtTime(le, U, 0.14),
            l.Q.setTargetAtTime(Ae, U, 0.14),
            c.frequency.setTargetAtTime(ce, U, 0.16),
            d.gain.setTargetAtTime(ge, U, 0.14),
            p.gain.setTargetAtTime(Ce, U, 0.14),
            o.gain.setTargetAtTime(Re, U, 0.12),
            y.delayTime.setTargetAtTime(It, U, 0.22),
            x.gain.setTargetAtTime(St, U, 0.2),
            A.frequency.setTargetAtTime(Qe, U, 0.2),
            g.gain.setTargetAtTime(Be, U, 0.12),
            M.gain.setTargetAtTime(Ie, U, 0.16),
            E.frequency.setTargetAtTime(Ne, U, 0.18),
            F.gain.setTargetAtTime(Ue, U, 0.18),
            I.pan.setTargetAtTime(Ye, U, 0.18),
            f.frequency.setTargetAtTime(Ve, U, 0.14),
            b.frequency.setTargetAtTime(tt, U, 0.14),
            f.Q.setTargetAtTime(dt, U, 0.14),
            b.Q.setTargetAtTime(gt, U, 0.14),
            f.gain.setTargetAtTime(Ge, U, 0.16),
            b.gain.setTargetAtTime(Te, U, 0.16),
            v.delayTime.setTargetAtTime(Ct, U, 0.2),
            w.gain.setTargetAtTime(At, U, 0.18),
            k.gain.setTargetAtTime(at, U, 0.18),
            R.frequency.setTargetAtTime(qe, U, 0.18),
            R.Q.setTargetAtTime(mt, U, 0.18));
        },
        disconnect() {
          try {
            E.stop();
          } catch {}
          try {
            n.disconnect();
          } catch {}
          try {
            a.disconnect();
          } catch {}
          try {
            s.disconnect();
          } catch {}
          try {
            l.disconnect();
          } catch {}
          try {
            c.disconnect();
          } catch {}
          try {
            d.disconnect();
          } catch {}
          try {
            p.disconnect();
          } catch {}
          try {
            o.disconnect();
          } catch {}
          try {
            i.disconnect();
          } catch {}
          try {
            f.disconnect();
          } catch {}
          try {
            b.disconnect();
          } catch {}
          try {
            g.disconnect();
          } catch {}
          try {
            y.disconnect();
          } catch {}
          try {
            x.disconnect();
          } catch {}
          try {
            A.disconnect();
          } catch {}
          try {
            M.disconnect();
          } catch {}
          try {
            v.disconnect();
          } catch {}
          try {
            w.disconnect();
          } catch {}
          try {
            R.disconnect();
          } catch {}
          try {
            k.disconnect();
          } catch {}
          try {
            I.disconnect();
          } catch {}
          try {
            r.disconnect();
          } catch {}
          try {
            E.disconnect();
          } catch {}
          try {
            F.disconnect();
          } catch {}
        }
      }
    );
  },
  /** @type {import('../ts/live/masterGraph').MasterRole[]} */
  Qz = ["main", "drone", "rhythm", "space"],
  WY = {
    main: { low: 180, mid: 1400, high: 4800, midFreq: 1400 },
    drone: { low: 120, mid: 260, high: 3200, midFreq: 260 },
    rhythm: { low: 90, mid: 1900, high: 6200, midFreq: 1900 },
    space: { low: 260, mid: 2400, high: 5600, midFreq: 2400 }
  };
/** @param {import('../ts/live/masterGraph').MasterRole} e */
function qY(e) {
  return e !== "rhythm";
}
const /** @type {Record<string, import('../ts/live/masterGraph').MasterRole>} */ QY = {
  collectiveMemory: "main",
  psychedelicSpiral: "space",
  transientDrive: "main",
  enterHoldPsyFx: "main",
  schwarmdeuter: "space",
  myzelPostFx: "space"
};
/** Bus an effect belongs to. @param {string} e */
function UY(e) {
  return QY[e];
}
const KY = (/** @type {AnalyserNode} */ e, /** @type {import('../ts/live/masterGraph').MasterBuses['scratch']['main']} */ t) => {
    e.getFloatTimeDomainData(t);
    let n = 0,
      r = 0;
    for (let a = 0; a < t.length; a += 1) {
      const o = Number.isFinite(t[a]) ? t[a] : 0;
      ((n += o * o), (r = Math.max(r, Math.abs(o))));
    }
    return { rms: Math.sqrt(n / Math.max(1, t.length)), peak: r };
  },
  $Y = (/** @type {BaseAudioContext} */ e) => {
    const t = e.createGain(),
      n = e.createGain(),
      r = e.createDynamicsCompressor();
    ((t.gain.value = 1), (n.gain.value = 1), n.connect(r));
    const a = /** @type {import('../ts/live/masterGraph').MasterBuses} */ (/** @type {any} */ ({
      eqParked: { main: true, drone: true, rhythm: true, space: true },
      eqParkTimer: 0,
      inputs: { main: null, drone: null, rhythm: null, space: null },
      splices: { main: null, drone: null, rhythm: null, space: null },
      analyzers: { main: null, drone: null, rhythm: null, space: null },
      lowShelves: { main: null, drone: null, rhythm: null, space: null },
      midPeaks: { main: null, drone: null, rhythm: null, space: null },
      highShelves: { main: null, drone: null, rhythm: null, space: null },
      roleGains: { main: null, drone: null, rhythm: null, space: null },
      glue: r,
      musicPremaster: t,
      premaster: n,
      telemetry: { main: 0, drone: 0, rhythm: 0, space: 0, density: 0, trim: 0.92 },
      scratch: { main: null, drone: null, rhythm: null, space: null }
    }));
    for (const o of Qz) {
      const i = e.createGain(),
        s = e.createGain(),
        l = e.createAnalyser(),
        c = e.createBiquadFilter(),
        d = e.createBiquadFilter(),
        p = e.createBiquadFilter(),
        f = e.createGain(),
        b = WY[o];
      ((l.fftSize = 512),
        (l.smoothingTimeConstant = 0.74),
        (a.scratch[o] = new Float32Array(l.fftSize)),
        (c.type = "lowshelf"),
        (c.frequency.value = b.low),
        (c.gain.value = 0),
        (d.type = "peaking"),
        (d.frequency.value = b.midFreq),
        (d.Q.value = o === "drone" ? 0.78 : o === "space" ? 0.92 : 0.85),
        (d.gain.value = 0),
        (p.type = "highshelf"),
        (p.frequency.value = b.high),
        (p.gain.value = 0),
        (f.gain.value = 1),
        (s.gain.value = 1),
        i.connect(s),
        s.connect(l),
        l.connect(f),
        c.connect(d),
        d.connect(p),
        f.connect(n),
        qY(o) && f.connect(t),
        (a.eqParked[o] = true),
        (a.inputs[o] = i),
        (a.splices[o] = s),
        (a.analyzers[o] = l),
        (a.lowShelves[o] = c),
        (a.midPeaks[o] = d),
        (a.highShelves[o] = p),
        (a.roleGains[o] = f));
    }
    return (
      r.threshold.setValueAtTime(0, e.currentTime),
      r.knee.setValueAtTime(0, e.currentTime),
      r.ratio.setValueAtTime(1, e.currentTime),
      r.attack.setValueAtTime(0.02, e.currentTime),
      r.release.setValueAtTime(0.12, e.currentTime),
      a
    );
  },
  /** @type {(e: import('../ts/live/masterGraph').MasterBuses, park: boolean) => void} */
  __xenMasterEqPark = (e, park) => {
    /* LIVE-GF-05: the 3 EQ biquads per bus are identity at 0 dB. While Live Mastering is off the analyser feeds the
     role gain directly and the chain is cut at both ends (RBJ shelf/peak at 0 dB equals the input to float rounding), so the 12 biquads are not rendered. */
    if (!e || !e.eqParked) return;
    if (!park) {
      if (e.eqParkTimer) {
        clearTimeout(e.eqParkTimer);
        e.eqParkTimer = 0;
      }
      for (const o of Qz) {
        if (!e.eqParked[o]) continue;
        try {
          e.highShelves[o].connect(e.roleGains[o]);
          e.analyzers[o].connect(e.lowShelves[o]);
          e.analyzers[o].disconnect(e.roleGains[o]);
        } catch {}
        e.eqParked[o] = !1;
      }
      return;
    }
    if (e.eqParkTimer) return;
    const attempt = () => {
      e.eqParkTimer = 0;
      for (const o of Qz) {
        if (e.eqParked[o]) continue;
        const quiet = [e.lowShelves[o], e.midPeaks[o], e.highShelves[o]].every(
          (n) => Math.abs(n.gain.value) < 0.02
        );
        if (!quiet) {
          e.eqParkTimer = setTimeout(attempt, 400);
          return;
        }
      }
      for (const o of Qz) {
        if (e.eqParked[o]) continue;
        try {
          e.analyzers[o].disconnect(e.lowShelves[o]);
          e.highShelves[o].disconnect(e.roleGains[o]);
          e.analyzers[o].connect(e.roleGains[o]);
        } catch {}
        e.eqParked[o] = !0;
      }
    };
    e.eqParkTimer = setTimeout(attempt, 900);
  },
  /** Mastering off. @type {(e: import('../ts/live/masterGraph').MasterBuses, t: number) => import('../ts/live/masterGraph').MasterBalance} */
  XY = (e, t) => {
    __xenMasterEqPark(e, true);
    for (const n of Qz)
      (e.roleGains[n]?.gain.setTargetAtTime(1, t, 0.08),
        e.lowShelves[n]?.gain.setTargetAtTime(0, t, 0.08),
        e.midPeaks[n]?.gain.setTargetAtTime(0, t, 0.08),
        e.highShelves[n]?.gain.setTargetAtTime(0, t, 0.08));
    return (
      e.glue &&
        (e.glue.threshold.setTargetAtTime(0, t, 0.08),
        e.glue.knee.setTargetAtTime(0, t, 0.08),
        e.glue.ratio.setTargetAtTime(1, t, 0.08),
        e.glue.attack.setTargetAtTime(0.02, t, 0.08),
        e.glue.release.setTargetAtTime(0.12, t, 0.08)),
      (e.telemetry = { main: 0, drone: 0, rhythm: 0, space: 0, density: 0, trim: 1 }),
      e.telemetry
    );
  },
  /** Mastering on: measures the roles and corrects them. @type {(e: import('../ts/live/masterGraph').MasterBuses, t: import('../ts/live/masterGraph').MasteringSettings, n: number) => import('../ts/live/masterGraph').MasterBalance} */
  YY = (e, t, n) => {
    __xenMasterEqPark(e, false);
    const r = (/** @type {import('../ts/live/masterGraph').MasterRole} */ G) => {
        const j = e.analyzers[G],
          N = e.scratch[G];
        return !j || !N ? 0 : KY(j, N).rms;
      },
      a = r("main"),
      o = r("drone"),
      i = r("rhythm"),
      s = r("space"),
      l = a + o + i + s + 1e-4,
      c = clampNum(l * 10.5, 0, 1),
      d = a / l,
      p = o / l,
      f = i / l,
      b = s / l,
      g = clampNum(t.strength, 0, 1),
      y = clampNum(t.glue, 0, 1),
      x = clampNum(t.air, 0, 1),
      A = {
        drone: clampNum(
          1 - Math.max(0, p - 0.42) * (0.3 + g * 0.48) + Math.max(0, 0.22 - p) * 0.12,
          0.72,
          1.06
        ),
        rhythm: clampNum(
          1 - Math.max(0, f - 0.34) * (0.26 + g * 0.42) + Math.max(0, p - 0.44) * 0.06,
          0.78,
          1.08
        ),
        space: clampNum(1 - Math.max(0, b - 0.18) * (0.4 + g * 0.56) - c * 0.08 + x * 0.04, 0.56, 1.02),
        main: clampNum(
          1 - Math.max(0, d - 0.34) * (0.18 + g * 0.32) + Math.max(0, 0.18 - d) * 0.08,
          0.82,
          1.08
        )
      };
    (e.roleGains.drone?.gain.setTargetAtTime(A.drone, n, 0.12),
      e.roleGains.rhythm?.gain.setTargetAtTime(A.rhythm, n, 0.12),
      e.roleGains.space?.gain.setTargetAtTime(A.space, n, 0.12),
      e.roleGains.main?.gain.setTargetAtTime(A.main, n, 0.12));
    const M = clampNum((0.26 - f) * 4.5 + (0.18 - b) * 3.2, -2.5, 2.4),
      v = -clampNum((f * 0.8 + d * 0.62 + b * 0.35 - 0.5) * (5.2 + g * 7.5), 0, 6.8),
      w = -clampNum((b + c * 0.38 - 0.44) * (2.8 + g * 3.6), 0, 4.2),
      R = -clampNum((p - 0.32) * (5.8 + g * 6.4), 0, 6.4),
      k = clampNum((p * 0.8 + d * 0.5 - 0.38) * (2.4 + g * 2.8), -1.5, 4.5),
      I = clampNum((x - c * 0.6) * 3.4, -2.2, 2.8),
      E = -clampNum((p * 0.75 + f * 0.4 - 0.34) * (7 + g * 8.2), 0, 8.5),
      F = clampNum((x * 0.9 - c * 0.78) * 4.2, -4.2, 2.8),
      L = clampNum((x - c * 0.82) * 6, -5.2, 3.2),
      B = -clampNum((p - 0.38) * (3.2 + g * 3.8), 0, 3.8),
      O = clampNum((f * 0.45 + p * 0.3 - 0.26) * (1.8 + g * 2.4), -1.2, 2.6),
      T = clampNum((x * 0.65 - c * 0.42) * 2.8, -2.2, 2.4);
    (e.lowShelves.drone?.gain.setTargetAtTime(M * g, n, 0.14),
      e.midPeaks.drone?.gain.setTargetAtTime(v * g, n, 0.14),
      e.highShelves.drone?.gain.setTargetAtTime(w * g, n, 0.14),
      e.lowShelves.rhythm?.gain.setTargetAtTime(R * g, n, 0.14),
      e.midPeaks.rhythm?.gain.setTargetAtTime(k * g, n, 0.14),
      e.highShelves.rhythm?.gain.setTargetAtTime(I * g, n, 0.14),
      e.lowShelves.space?.gain.setTargetAtTime(E * g, n, 0.14),
      e.midPeaks.space?.gain.setTargetAtTime(F * g, n, 0.14),
      e.highShelves.space?.gain.setTargetAtTime(L * g, n, 0.14),
      e.lowShelves.main?.gain.setTargetAtTime(B * g, n, 0.14),
      e.midPeaks.main?.gain.setTargetAtTime(O * g, n, 0.14),
      e.highShelves.main?.gain.setTargetAtTime(T * g, n, 0.14),
      e.glue &&
        (e.glue.threshold.setTargetAtTime(-12 - y * 8 + c * 2.2, n, 0.18),
        e.glue.knee.setTargetAtTime(8 + y * 8, n, 0.18),
        e.glue.ratio.setTargetAtTime(1.6 + y * 4.2, n, 0.18),
        e.glue.attack.setTargetAtTime(0.02 - y * 0.014, n, 0.18),
        e.glue.release.setTargetAtTime(0.12 + c * 0.18 + y * 0.08, n, 0.18)));
    const _ = clampNum(0.96 - c * 0.11 + x * 0.04, 0.82, 1.02);
    return (
      (e.telemetry = { main: d, drone: p, rhythm: f, space: b, density: c, trim: _ }),
      e.telemetry
    );
  },
  /** @type {import('../ts/live/masterGraph').MyzelSource[]} */
  z0 = ["particles", "drone", "waves", "myzel", "forge"],
  /** How much of each source goes to the effect. @type {Record<import('../ts/live/masterGraph').MyzelFocus, Record<import('../ts/live/masterGraph').MyzelSource, number>>} */
  M5 = {
    master: { particles: 0.78, drone: 0.78, waves: 0.72, myzel: 0.84, forge: 0.7 },
    particles: { particles: 1, drone: 0.18, waves: 0.34, myzel: 0.12, forge: 0.14 },
    drone: { particles: 0.16, drone: 1, waves: 0.18, myzel: 0.3, forge: 0.2 },
    waves: { particles: 0.22, drone: 0.14, waves: 1, myzel: 0.12, forge: 0.32 },
    forge: { particles: 0.14, drone: 0.22, waves: 0.28, myzel: 0.16, forge: 1 }
  },
  Uz = {
    master: "Master",
    particles: "Particles",
    drone: "Drone",
    waves: "Wave Starter",
    forge: "Forge Material"
  },
  /** @type {Record<import('../ts/live/masterGraph').MyzelSource, 'particlesSend' | 'droneSend' | 'wavesSend' | 'myzelSend' | 'forgeSend'>} */
  JY = {
    particles: "particlesSend",
    drone: "droneSend",
    waves: "wavesSend",
    myzel: "myzelSend",
    forge: "forgeSend"
  },
  /** @type {(e: import('../ts/live/masterGraph').MyzelFxSettings) => import('../ts/live/masterGraph').MyzelFxPlan} */
  ZY = (e) => {
    const t = e.enabled,
      n = clampNum(e.depth, 0, 1),
      r = clampNum(e.parallel, 0, 1),
      a = M5[e.focusGroup] ?? M5.master,
      o = clampNum(
        e.liveMasterShares.main +
          e.liveMasterShares.drone +
          e.liveMasterShares.rhythm +
          e.liveMasterShares.space,
        0,
        1
      ),
      i = t ? r * (0.18 + n * 0.82) : 0;
    let s = 0;
    const l = { particles: 0, drone: 0, waves: 0, myzel: 0, forge: 0 },
      c = {
        particlesSend: 0,
        droneSend: 0,
        wavesSend: 0,
        myzelSend: 0,
        forgeSend: 0,
        highpassHz: 0,
        lowpassHz: 0,
        colorHz: 0,
        colorGain: 0,
        delaySec: 0,
        feedbackGain: 0,
        wetGain: 0,
        outputGain: 0,
        curveAmount: 0.12 + n * 0.42,
        telemetry: {
          focusLabel: Uz[e.focusGroup],
          totalSend: 0,
          weights: l,
          colorHz: 0,
          spaceMs: 0
        }
      };
    z0.forEach((g) => {
      const y = clampNum(e.sourceLevels[g], 0, 1),
        x = a[g] ?? 0,
        A = e.focusGroup === "master" ? 0.76 + o * 0.24 : 1,
        M = clampNum(i * x * (0.28 + y * 0.72) * A, 0, 1.1);
      ((c[JY[g]] = M), (l[g] = clampNum(M, 0, 1)), (s += l[g]));
    });
    const d =
        e.focusGroup === "drone"
          ? 320 + n * 860
          : e.focusGroup === "particles"
            ? 2300 + n * 2600
            : e.focusGroup === "waves"
              ? 1600 + n * 2200
              : e.focusGroup === "forge"
                ? 820 + n * 1650
                : 1100 + n * 1900,
      p =
        e.focusGroup === "drone"
          ? 1800 + n * 2600
          : e.focusGroup === "particles"
            ? 3400 + n * 5400
            : e.focusGroup === "waves"
              ? 2800 + n * 4300
              : e.focusGroup === "forge"
                ? 2200 + n * 3200
                : 2600 + n * 4200,
      f =
        e.focusGroup === "drone"
          ? 40 + n * 80
          : e.focusGroup === "particles"
            ? 180 + n * 220
            : e.focusGroup === "waves"
              ? 120 + n * 180
              : e.focusGroup === "forge"
                ? 90 + n * 120
                : 70 + n * 120,
      b =
        e.focusGroup === "drone"
          ? 0.16 + n * 0.14
          : e.focusGroup === "particles"
            ? 0.045 + n * 0.08
            : e.focusGroup === "waves"
              ? 0.065 + n * 0.1
              : e.focusGroup === "forge"
                ? 0.095 + n * 0.12
                : 0.11 + n * 0.12;
    return (
      (c.highpassHz = f),
      (c.lowpassHz = p),
      (c.colorHz = d),
      (c.colorGain = t ? -1 + n * 6 : 0),
      (c.delaySec = b),
      (c.feedbackGain = t ? clampNum(0.08 + n * 0.34 + r * 0.12, 0, 0.52) : 0),
      (c.wetGain = t ? clampNum(0.1 + r * 0.58 + n * 0.2, 0, 0.95) : 0),
      (c.outputGain = t ? clampNum(0.18 + s * 0.22, 0.14, 0.68) : 0),
      (c.telemetry.totalSend = clampNum(s / z0.length, 0, 1)),
      (c.telemetry.colorHz = d),
      (c.telemetry.spaceMs = b * 1e3),
      c
    );
  },
  /** @type {WeakMap<import('../ts/live/masterGraph').MyzelFxNodes, BaseAudioContext>} */
  Kz = /* @__PURE__ */ new WeakMap(),
  $z = (e = 0.5) => globalThis.__XenCurves.tanh(1 + e * 10, 2048, true),
  /** @type {(e: BaseAudioContext, t: AudioNode, preparedInputs?: Record<import('../ts/live/masterGraph').MyzelSource, GainNode> | null) => import('../ts/live/masterGraph').MyzelFxNodes} */
  eJ = (e, t, preparedInputs = null) => {
    const n = e.createGain(),
      r = e.createBiquadFilter(),
      a = e.createBiquadFilter(),
      o = e.createBiquadFilter(),
      i = e.createWaveShaper(),
      s = e.createDelay(0.6),
      l = e.createGain(),
      c = e.createGain(),
      d = e.createGain();
    ((r.type = "highpass"),
      (r.frequency.value = 90),
      (a.type = "lowpass"),
      (a.frequency.value = 4200),
      (o.type = "peaking"),
      (o.frequency.value = 1700),
      (o.Q.value = 0.82),
      (o.gain.value = 0),
      (i.curve = $z(0.2)),
      (i.oversample = globalThis.__xenOS?.(i, "4x") ?? "4x"),
      (s.delayTime.value = 0.12),
      (l.gain.value = 0.18),
      (c.gain.value = 0),
      (d.gain.value = 0.4),
      n.connect(r),
      r.connect(a),
      a.connect(o),
      o.connect(i),
      i.connect(c),
      i.connect(s),
      s.connect(l),
      l.connect(s),
      s.connect(c),
      c.connect(d),
      d.connect(t));
    const f = {
      destination: t,
      parked: false,
      inputs:
        preparedInputs ??
        z0.reduce((/** @type {any} */ b, g) => {
          const y = e.createGain();
          return ((y.gain.value = 0), y.connect(n), (b[g] = y), b);
        }, {}),
      merge: n,
      highpass: r,
      lowpass: a,
      color: o,
      shaper: i,
      delay: s,
      feedback: l,
      wet: c,
      output: d,
      telemetry: {
        focusLabel: Uz.master,
        totalSend: 0,
        weights: { particles: 0, drone: 0, waves: 0, myzel: 0, forge: 0 },
        colorHz: o.frequency.value,
        spaceMs: s.delayTime.value * 1e3
      }
    };
    if (preparedInputs) for (const input of Object.values(preparedInputs)) input.connect(n);
    return (Kz.set(f, e), f);
  },
  /** Sends first. @type {Exclude<keyof import('../ts/live/masterGraph').MyzelFxPlan, 'curveAmount' | 'telemetry'>[]} */
  i2 = [
    "particlesSend",
    "droneSend",
    "wavesSend",
    "myzelSend",
    "forgeSend",
    "highpassHz",
    "lowpassHz",
    "colorHz",
    "colorGain",
    "delaySec",
    "feedbackGain",
    "wetGain",
    "outputGain"
  ],
  /** @type {WeakMap<import('../ts/live/masterGraph').MyzelFxNodes, import('../ts/live/masterGraph').MyzelFxWrites>} */
  yP = /* @__PURE__ */ new WeakMap(),
  /** @type {(e: import('../ts/live/masterGraph').MyzelFxNodes, t: import('../ts/live/masterGraph').MyzelFxPlan, n: number) => import('../ts/live/masterGraph').MyzelFxTelemetry} */
  tJ = (e, t, n) => {
    let r = yP.get(e);
    (r ||
      ((r = {
        context: Kz.get(e),
        params: [
          ...z0.map((o) => e.inputs[o].gain),
          e.highpass.frequency,
          e.lowpass.frequency,
          e.color.frequency,
          e.color.gain,
          e.delay.delayTime,
          e.feedback.gain,
          e.wet.gain,
          e.output.gain
        ],
        targets: new Float64Array(i2.length).fill(NaN),
        curveAmount: NaN,
        lastTime: -1 / 0,
        fullWrites: false
      }),
      yP.set(e, r)),
      (!r.context || n > r.context.currentTime || n < r.lastTime) && (r.fullWrites = true));
    const a = r.fullWrites || !Number.isFinite(n) || n < 0;
    try {
      for (let o = 0; o < i2.length; o++) {
        const i = t[i2[o]];
        (a || i !== r.targets[o]) &&
          (r.params[o].setTargetAtTime(i, n, o < 5 ? 0.08 : 0.12), (r.targets[o] = i));
      }
      (t.curveAmount !== r.curveAmount &&
        ((e.shaper.curve = $z(t.curveAmount)), (r.curveAmount = t.curveAmount)),
        (r.lastTime = n));
    } catch (o) {
      throw ((r.fullWrites = true), o);
    }
    return ((e.telemetry = t.telemetry), t.telemetry);
  },
  /** @type {WeakSet<import('../ts/live/masterGraph').MyzelFxNodes>} */
  SP = /* @__PURE__ */ new WeakSet(),
  /** Myzel Post-FX off. @type {(e: import('../ts/live/masterGraph').MyzelFxNodes, t: number) => import('../ts/live/masterGraph').MyzelFxTelemetry} */
  nJ = (e, t) => {
    __xenParkMyzelPostFx(e, t);
    if (SP.has(e)) return e.telemetry;
    for (const r of z0) e.inputs[r].gain.setTargetAtTime(0, t, 0.08);
    const n = yP.get(e);
    return (
      n &&
        (n.targets.fill(0, 0, z0.length),
        (!n.context || t > n.context.currentTime || t < n.lastTime) && (n.fullWrites = true),
        (n.lastTime = t)),
      (e.telemetry = {
        ...e.telemetry,
        totalSend: 0,
        weights: { particles: 0, drone: 0, waves: 0, myzel: 0, forge: 0 }
      }),
      SP.add(e),
      e.telemetry
    );
  },
  /** @type {(e: import('../ts/live/masterGraph').MyzelFxNodes, t: import('../ts/live/masterGraph').MyzelFxSettings, n: number) => import('../ts/live/masterGraph').MyzelFxTelemetry} */
  rJ = (e, t, n) => (__xenWakeMyzelPostFx(e), SP.delete(e), tJ(e, ZY(t), n)),
  ow = (e = 2.4, t = 0.12) => {
    const r = new Float32Array(8192),
      a = 1 + e * 1.45,
      o = t * 0.62;
    let i = 1e-4;
    for (let s = 0; s < 8192; s += 1) {
      const l = (s / 8191) * 2 - 1,
        c = l + o * (1 - Math.abs(l) * 0.58),
        d = Math.tanh(a * c),
        p = c - 0.18 * Math.pow(c, 3),
        f = Math.sin((c + o * 0.25) * Math.PI * 1.5) * 0.06 * (1 - Math.abs(l)),
        b = d * 0.84 + p * 0.16 + f;
      ((r[s] = b), (i = Math.max(i, Math.abs(b))));
    }
    for (let s = 0; s < 8192; s += 1) r[s] = clampNum(r[s] / i, -1, 1);
    return r;
  },
  aJ = (/** @type {BaseAudioContext} */ e, /** @type {GainNode} */ t, /** @type {GainNode} */ n, /** @type {DelayNode} */ r) => {
    const a = e.createGain(),
      o = e.createGain(),
      i = e.createGain(),
      s = e.createGain(),
      l = e.createBiquadFilter(),
      c = e.createGain(),
      d = e.createWaveShaper(),
      p = e.createBiquadFilter(),
      f = e.createBiquadFilter(),
      b = e.createBiquadFilter(),
      g = e.createGain();
    return (
      (i.gain.value = 1),
      (s.gain.value = 0),
      (l.type = "highpass"),
      (l.frequency.value = 48),
      (l.Q.value = 0.55),
      (c.gain.value = 1),
      (p.type = "highpass"),
      (p.frequency.value = 24),
      (p.Q.value = 0.18),
      (f.type = "lowpass"),
      (f.frequency.value = 2800),
      (f.Q.value = 0.52),
      (b.type = "peaking"),
      (b.frequency.value = 1800),
      (b.Q.value = 0.85),
      (b.gain.value = 0),
      (g.gain.value = 0.9),
      (d.curve = ow(2.2, 0.08)),
      (d.oversample = globalThis.__xenOS?.(d, "4x") ?? "4x"),
      t.connect(a),
      a.connect(i),
      i.connect(o),
      a.connect(l),
      l.connect(c),
      c.connect(d),
      d.connect(p),
      p.connect(f),
      f.connect(b),
      b.connect(s),
      s.connect(g),
      o.connect(n),
      o.connect(r),
      {
        driveIn: a,
        driveOut: o,
        driveDry: i,
        driveWet: s,
        driveTightHP: l,
        drivePreGain: c,
        driveShaper: d,
        driveDCBlock: p,
        driveTone: f,
        drivePresence: b,
        driveOutputGain: g,
        curveAmount: 2.2,
        curveAsymmetry: 0.08,
        /* LIVE-GF-04: wet chain (4x shaper, 4 filters) feeds the output only while its mix is above zero; an unconnected chain is not rendered */
        driveParked: true,
        driveParkTimer: 0
      }
    );
  },
  /** @type {(e: import('../ts/live/liveState').DroneDriveNodes, wet: number) => void} */
  __xenDriveWetPark = (e, wet) => {
    if (e.driveParked === undefined) return; // graphs built before LIVE-GF-04 stay permanently connected
    if (wet > 0) {
      if (e.driveParkTimer) {
        clearTimeout(e.driveParkTimer);
        e.driveParkTimer = 0;
      }
      if (e.driveParked) {
        try {
          e.driveOutputGain.connect(e.driveOut);
        } catch {}
        e.driveParked = !1;
      }
    } else if (!e.driveParked && !e.driveParkTimer) {
      const attempt = () => {
        e.driveParkTimer = 0;
        if (e.driveParked || /** @type {number} */ (e.driveWetTarget) > 0) return;
        // unhook only once the wet gain is inaudible; a suspended context keeps its old value: retry later
        if (e.driveWet.gain.value < 1e-4) {
          try {
            e.driveOutputGain.disconnect(e.driveOut);
          } catch {}
          e.driveParked = !0;
        } else e.driveParkTimer = setTimeout(attempt, 400);
      };
      e.driveParkTimer = setTimeout(attempt, 300);
    }
    e.driveWetTarget = wet;
  },
  oJ = (e, t, n) => {
    let cache = __xenDriveTargets.get(e);
    if (!cache) {
      cache = [];
      __xenDriveTargets.set(e, cache);
    }
    let changed = !cache.ready || cache.length !== __xenDriveFields.length;
    for (let i2 = 0; i2 < __xenDriveFields.length; i2++) {
      const value = n[__xenDriveFields[i2]];
      if (!Object.is(cache[i2], value)) changed = true;
      cache[i2] = value;
    }
    if (!changed) return;
    cache.ready = false;
    const r = !!n.enabled,
      a = clampNum(n.bodyCoupling, 0, 1),
      o = n.bodyFlux * 0.65 + n.bodyTension * 0.35,
      i = n.shimmer * 0.18 + n.myzelGate * 0.12,
      s = o * (0.08 + a * 0.12) + n.bodyRoughness * (0.06 + a * 0.08),
      l = r ? clampNum(n.amount + i + s, 0, 1) : 0,
      c = r ? clampNum(n.mix + a * n.bodyFlux * 0.08, 0, 1) : 0,
      d = clampNum(
        n.tone +
          n.shimmer * 0.08 +
          n.bodyRoughness * 0.07 +
          n.resonanceFocus * 0.05 -
          n.bodyTension * 0.03,
        0,
        1
      ),
      p = clampNum(n.output, 0.3, 1.2),
      f = 1.4 + l * 5.4 + a * n.bodyTension * 0.9,
      b = 0.04 + l * 0.24 + n.myzelGate * 0.04 + a * n.bodyRoughness * 0.07,
      g = Math.cos(c * Math.PI * 0.5),
      y = Math.sin(c * Math.PI * 0.5) * (0.88 + l * 0.28 + a * n.bodyFlux * 0.08),
      x = 28 + Math.pow(l, 1.35) * 160 + Math.pow(1 - d, 1.2) * 40 + n.bodyRoughness * 28,
      A = 760 + Math.pow(d, 1.7) * 7200 + n.resonanceFocus * 420,
      M = 1150 + d * 2400 + n.bodyFlux * 320,
      v = -1.2 + d * 4.2 + l * 3.4 + a * n.bodyTension * 1.8,
      w = 1 - l * 0.16 - c * 0.05 - a * n.bodyFlux * 0.03;
    (__xenDriveWetPark(e, y),
      e.driveDry.gain.setTargetAtTime(g, t, 0.03),
      e.driveWet.gain.setTargetAtTime(y, t, 0.03),
      e.driveTightHP.frequency.setTargetAtTime(x, t, 0.04),
      e.driveTightHP.Q.setTargetAtTime(0.45 + l * 0.9, t, 0.04),
      e.drivePreGain.gain.setTargetAtTime(1 + l * 8.6, t, 0.03),
      e.driveDCBlock.frequency.setTargetAtTime(22 + l * 18 + n.bodyTension * 8, t, 0.04),
      e.driveTone.frequency.setTargetAtTime(A, t, 0.04),
      e.driveTone.Q.setTargetAtTime(0.4 + l * 0.9 + n.resonanceFocus * 0.12, t, 0.04),
      e.drivePresence.frequency.setTargetAtTime(M, t, 0.04),
      e.drivePresence.Q.setTargetAtTime(0.65 + l * 0.8, t, 0.04),
      e.drivePresence.gain.setTargetAtTime(v, t, 0.04),
      e.driveOutputGain.gain.setTargetAtTime(p * w, t, 0.04),
      (Math.abs(e.curveAmount - f) > 0.08 || Math.abs(e.curveAsymmetry - b) > 0.015) &&
        ((e.driveShaper.curve = ow(f, b)), (e.curveAmount = f), (e.curveAsymmetry = b)));
    cache.ready = true;
  },
  /** @type {(e: BaseAudioContext, t: AudioNode) => import('../ts/live/masterGraph').TransientDriveNodes} */
  iJ = (e, t) => {
    const n = e.createGain(),
      r = e.createGain(),
      a = e.createBiquadFilter(),
      o = e.createGain(),
      i = e.createWaveShaper(),
      s = e.createBiquadFilter(),
      l = e.createBiquadFilter(),
      c = e.createBiquadFilter(),
      d = e.createGain();
    return (
      (a.type = "highpass"),
      (a.frequency.value = 58),
      (a.Q.value = 0.65),
      (o.gain.value = 1),
      (s.type = "highpass"),
      (s.frequency.value = 28),
      (s.Q.value = 0.22),
      (l.type = "lowpass"),
      (l.frequency.value = 3200),
      (l.Q.value = 0.44),
      (c.type = "peaking"),
      (c.frequency.value = 2100),
      (c.Q.value = 0.92),
      (c.gain.value = 0),
      (d.gain.value = 0),
      (i.curve = ow(2.1, 0.08)),
      (i.oversample = globalThis.__xenOS?.(i, "4x") ?? "4x"),
      n.connect(a),
      a.connect(o),
      o.connect(i),
      i.connect(s),
      s.connect(l),
      l.connect(c),
      c.connect(d),
      d.connect(r),
      r.connect(t),
      {
        input: n,
        output: r,
        tightHP: a,
        preGain: o,
        shaper: i,
        dcBlock: s,
        tone: l,
        presence: c,
        outputGain: d,
        curveAmount: 2.1,
        curveAsymmetry: 0.08
      }
    );
  },
  vP = /* @__PURE__ */ new WeakSet(),
  /** @type {(e: import('../ts/live/masterGraph').TransientDriveNodes, t: number) => void} */
  Xz = (e, t) => {
    vP.has(e) || (Io(e.outputGain.gain, 0, t, 0.04), vP.add(e));
  },
  /** @type {(e: import('../ts/live/masterGraph').TransientDriveNodes, t: number, n: import('../ts/live/masterGraph').DriveSettings) => void} */
  sJ = (e, t, n) => {
    if (!n.enabled) {
      Xz(e, t);
      return;
    }
    vP.delete(e);
    const r = !!n.enabled,
      a = clampNum(n.bodyCoupling, 0, 1),
      o = n.bodyFlux * 0.65 + n.bodyTension * 0.35,
      i = n.shimmer * 0.16 + n.myzelGate * 0.1,
      s = o * (0.06 + a * 0.1) + n.bodyRoughness * (0.08 + a * 0.1),
      l = r ? clampNum(n.amount + i + s, 0, 1) : 0,
      c = r ? clampNum(n.mix + a * n.bodyFlux * 0.06, 0, 1) : 0,
      d = clampNum(
        n.tone +
          n.shimmer * 0.06 +
          n.bodyRoughness * 0.08 +
          n.resonanceFocus * 0.04 -
          n.bodyTension * 0.03,
        0,
        1
      ),
      p = clampNum(n.output, 0.15, 1.4),
      f = 1.2 + l * 5.8 + a * n.bodyTension * 1,
      b = 0.03 + l * 0.22 + n.myzelGate * 0.03 + a * n.bodyRoughness * 0.08,
      g = c * (0.68 + l * 0.48 + a * n.bodyFlux * 0.12),
      y = 36 + Math.pow(l, 1.3) * 220 + Math.pow(1 - d, 1.15) * 55 + n.bodyRoughness * 44,
      x = 880 + Math.pow(d, 1.6) * 7600 + n.resonanceFocus * 360,
      A = 1250 + d * 2700 + n.bodyFlux * 360,
      M = -1.4 + d * 4.6 + l * 3.6 + a * n.bodyTension * 1.6,
      v = 1 - l * 0.12 - c * 0.04 - a * n.bodyFlux * 0.02;
    (Io(e.tightHP.frequency, y, t, 0.04),
      Io(e.tightHP.Q, 0.55 + l * 0.95, t, 0.04),
      Io(e.preGain.gain, 1 + l * 10.5, t, 0.03),
      Io(e.dcBlock.frequency, 24 + l * 20 + n.bodyTension * 10, t, 0.04),
      Io(e.tone.frequency, x, t, 0.04),
      Io(e.tone.Q, 0.36 + l * 0.92 + n.resonanceFocus * 0.14, t, 0.04),
      Io(e.presence.frequency, A, t, 0.04),
      Io(e.presence.Q, 0.7 + l * 0.82, t, 0.04),
      Io(e.presence.gain, M, t, 0.04),
      Io(e.outputGain.gain, r ? p * g * v : 1e-4, t, 0.04),
      (Math.abs(e.curveAmount - f) > 0.08 || Math.abs(e.curveAsymmetry - b) > 0.015) &&
        ((e.shaper.curve = ow(f, b)), (e.curveAmount = f), (e.curveAsymmetry = b)));
  },
  Cx = { down: "BracketLeft", up: "Minus" },
  lJ = [",", ";"],
  cJ = [".", ":"],
  w5 = (e, /** @type {string} */ t) => {
    const /** @type {HTMLElement} */ n = e;
    return !n || typeof n.closest != "function"
      ? false
      : !!n.closest(`[data-hotkey-scope~="${t}"]`);
  },
  Qp = (/** @type {(Element & { isContentEditable?: boolean; type?: string }) | null} */ e) => {
    const t = e;
    if (!t) return false;
    if (t.isContentEditable) return true;
    const n = t.tagName?.toLowerCase?.() ?? "";
    if (n === "textarea") return true;
    if (n === "input") {
      const a = (t.type || "text").toLowerCase();
      return !["range", "checkbox", "button", "submit", "reset", "radio"].includes(a);
    }
    return false;
  },
  Yz = (/** @type {string} */ e) => {
    const t = e.toLowerCase();
    return t === "y" || t === "x" || t === "c" || t === "v";
  },
  uJ = (/** @type {string} */ e) => {
    const t = e.toLowerCase();
    return t === "y" ? "left" : t === "x" ? "right" : t === "c" ? "up" : t === "v" ? "down" : null;
  },
  dJ = (/** @type {string} */ e) => e === Cx.down || e === Cx.up,
  mJ = (/** @type {string | undefined} */ e) => (e === Cx.down ? 1 : e === Cx.up ? -1 : null),
  __xenWindowShiftDir = (/** @type {Xen.KeyInput | null | undefined} */ e) => {
    const d = mJ(e?.code);
    if (d !== null) return d;
    const c = e?.code;
    if (c && c !== "Unidentified") return null;
    const k = e?.key;
    return k === "\xFC" || k === "\xDC" || k === "[" || k === "{"
      ? 1
      : k === "\xDF" || k === "?" || k === "-"
        ? -1
        : null;
  },
  pJ = (/** @type {string} */ e) => lJ.includes(e),
  hJ = (/** @type {string} */ e) => cJ.includes(e),
  fJ = (/** @type {Xen.KeyInput} */ e) => e.key === "AltGraph" || e.code === "ControlRight",
  gJ = (/** @type {{ code?: string }} */ e) => (e.code === "ControlRight" ? -1 : 1),
  Jz = (/** @type {string} */ e) => e.toLowerCase(),
  bJ = (/** @type {string[]} */ e) => new Map(e.map((t, n) => [Jz(t), n])),
  yJ = (/** @type {number} */ e, /** @type {number} */ t) => (e < 0 || t <= 0 ? e : t - 1 - e),
  SJ = (/** @type {string} */ e, /** @type {Map<string, number>} */ t) => t.get(Jz(e)) ?? -1,
  vJ = (/** @type {string[]} */ e) => new Map(e.map((t, n) => [t, n])),
  AJ = (/** @type {Xen.KeyInput} */ e, /** @type {Map<string, number>} */ t, /** @type {Map<string, number>} */ n) => n.get(e.code) ?? SJ(e.key, t),
  dF = "xensonar:grid-tuning-library:v2",
  AP = "xensonar:grid-tuning-library-updated",
  mF = "xensonar:grid-tuning-active-rack:v1",
  xP = "xensonar:grid-tuning-rack-updated";
let /** @type {import('../ts/live/gridTuning').GridTuning[] | null} */ wd = null;
/** The player's own tunings. @param {{ sanitize(raw: unknown): import('../ts/live/gridTuning').GridTuning | null }} e @returns {import('../ts/live/gridTuning').GridTuning[]} */
function xJ(e) {
  if (wd) return wd;
  if (typeof window > "u") return [];
  try {
    const t = window.localStorage.getItem(dF);
    if (!t) return ((wd = []), wd);
    const n = JSON.parse(t),
      r = /** @type {import('../ts/live/gridTuning').GridTuning[]} */ (Array.isArray(n) ? n.map(e.sanitize).filter((a) => !!a) : []);
    return ((wd = r), r);
  } catch {
    return ((wd = []), wd);
  }
}
/** @param {import('../ts/live/gridTuning').GridTuning[]} e */
function pF(e) {
  if (typeof window !== "undefined") window.localStorage.setItem(dF, JSON.stringify(e));
  wd = [...e];
  try {
    Ep.clear();
  } catch {}
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(AP, { detail: e }));
}
/** Tunings that the hotkeys step through. @param {{ defaultRack: string[]; sanitizeRack(raw: unknown): string[] }} e */
function MJ(e) {
  if (typeof window > "u") return [...e.defaultRack];
  try {
    const t = window.localStorage.getItem(mF);
    return t ? e.sanitizeRack(JSON.parse(t)) : [...e.defaultRack];
  } catch {
    return [...e.defaultRack];
  }
}
/** @param {{ rack: string[]; sanitizeRack(raw: unknown): string[] }} e */
function Zz(e) {
  if (typeof window > "u") return;
  const t = e.sanitizeRack(e.rack);
  (window.localStorage.setItem(mF, JSON.stringify(t)),
    window.dispatchEvent(new CustomEvent(xP, { detail: t })));
}
/** @param {{ defaultRack: string[]; sanitizeRack(raw: unknown): string[] }} e */
function wJ(e) {
  Zz({ rack: [...e.defaultRack], sanitizeRack: e.sanitizeRack });
}
/* XEN-HOTKEY-KBD-V1 START */
/* Personal physical keyboard preference, intentionally not a Song/Session property.
   German is the default; a layout change modifies labels and actual key routing. */
const __XenKeyboardLayout = (() => {
  const storageKey = "xensonar.keyboard.layout.v1";
  const read = () => {
    try {
      return window.localStorage.getItem(storageKey) === "en" ? "en" : "de";
    } catch {
      return "de";
    }
  };
  let selected = read();
  const listeners = new Set();
  const keys = {
    de: Object.freeze(["A", "S", "D", "F", "G", "H", "J", "K", "L", "Ö", "Ä", "#"]),
    en: Object.freeze(["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'", "/"])
  };
  return Object.freeze({
    getSnapshot: () => selected,
    subscribe: (callback) => {
      listeners.add(callback);
      return () => listeners.delete(callback);
    },
    keycaps: () => keys[selected],
    set: (/** @type {string} */ layout) => {
      if ((layout !== "de" && layout !== "en") || layout === selected) return;
      selected = layout;
      try {
        window.localStorage.setItem(storageKey, layout);
      } catch {}
      for (const notify of listeners) notify();
    }
  });
})();
/* The internal router uses canonical German semantic keys. In English layout
   punctuation is deliberately mapped to the same three functional positions. */
function __xenNormalizeResonanceKey(event) {
  const key = String(event?.key ?? "").toLowerCase();
  if (__XenKeyboardLayout.getSnapshot() !== "en") return key;
  return { ";": "ö", "'": "ä", "/": "#" }[key] ?? key;
}
/* XEN-HOTKEY-KBD-V1 END */
/* HKE1: third row maps to the existing melodic keyboard pitch path.
   Only selected in keyboard-extension mode. Physical positions match 12 DE/EN keys. */
function __xenThirdKeyboardRowIndex(/** @type {Xen.KeyInput} */ event) {
  const suffix = __XenKeyboardLayout.getSnapshot() === "en" ? "Slash" : "Backslash";
  const codes = [
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyF",
    "KeyG",
    "KeyH",
    "KeyJ",
    "KeyK",
    "KeyL",
    "Semicolon",
    "Quote",
    suffix
  ];
  const hit = codes.indexOf(event.code);
  if (hit >= 0) return hit;
  return __XenKeyboardLayout
    .keycaps()
    .findIndex((key) => key.toLowerCase() === String(event.key ?? "").toLowerCase());
}

const __xenMainKeyboardWindowSize = (/** @type {string} */ mode) =>
  mode === "keyboard-extension" ? iw.length + __XenKeyboardLayout.keycaps().length : iw.length;
/* GRID-CJI-01: exact JI ratios of grid steps. A custom grid keeps them next to stepCents as stepRatios {"407.8":"81/64"} (key = step in cents, 0.1 c, as the library stores it).
   A ratio is only kept while it still matches its step (±0.15 c); dragging a marker away drops it. */
/** "3/2" → cents; NaN if it is not a ratio. @param {string} r */
function __xenRatioCents(r) {
  const m = /^([1-9]\d*)\/([1-9]\d*)$/.exec(String(r));
  return m ? 1200 * (Math.log2(+m[1]) - Math.log2(+m[2])) : NaN;
}
/** @param {number[]} steps @param {Record<string, unknown> | null | undefined} tracked ratios by name @returns {Record<string, string>} */
function __xenStepRatios(steps, tracked) {
  const /** @type {Record<string, string>} */ out = {};
  if (!tracked || !Array.isArray(steps)) return out;
  const labels = Object.keys(tracked).filter((l) => /^[1-9]\d{0,14}\/[1-9]\d{0,14}$/.test(l));
  if (!labels.length) return out;
  for (const c of steps) {
    if (!(c > 0)) continue;
    let /** @type {string | null} */ best = null,
      bd = 0.15 + 1e-9;
    for (const l of labels) {
      const d = Math.abs(__xenRatioCents(l) - c);
      if (d < bd) {
        bd = d;
        best = l;
      }
    }
    if (best) out[(Math.round(c * 10) / 10).toFixed(1)] = best;
  }
  return out;
}
/** Keeps the ratios that still match their step. @param {any} map @param {number[]} steps @returns {{ stepRatios?: Record<string, string> }} */
function __xenRatioMap(map, steps) {
  const /** @type {Record<string, string>} */ out = {};
  if (map && typeof map === "object" && Array.isArray(steps))
    for (const c of steps) {
      if (!(c > 0)) continue;
      const k = c.toFixed(1),
        r = map[k];
      if (
        typeof r === "string" &&
        /^[1-9]\d{0,14}\/[1-9]\d{0,14}$/.test(r) &&
        Math.abs(__xenRatioCents(r) - c) <= 0.15 + 1e-9
      )
        out[k] = r;
    }
  return Object.keys(out).length ? { stepRatios: out } : {};
}
/** Ratio → cents. @param {{ stepRatios?: unknown } | null | undefined} def */
function __xenStoredRatios(def) {
  const /** @type {Record<string, number>} */ o = {};
  if (def && def.stepRatios && typeof def.stepRatios === "object")
    for (const [k, r] of Object.entries(def.stepRatios))
      if (typeof r === "string") o[r] = Number(k);
  return o;
}
/* Instrument Grid, Tuning Presets & Keyboard Layout Data (Wave 4 formatted)
 * Reference: origin/reference/ts-400.2:src/features/xensonar/domain/instrumentData.ts */
const mu = 1100,
  tc = 400,
  vr = 1100,
  ir = 580,
  kx = 55,
  Up = 440,
  hF = 0.35,
  ej = ["a", "s", "d", "f", "g", "h", "j", "k", "l", "\xF6", "\xE4", "#", "-"],
  iw = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "0",
    "q",
    "w",
    "e",
    "r",
    "t",
    "z",
    "u",
    "i",
    "o",
    "p"
  ],
  CJ = [
    "Digit1",
    "Digit2",
    "Digit3",
    "Digit4",
    "Digit5",
    "Digit6",
    "Digit7",
    "Digit8",
    "Digit9",
    "Digit0",
    "KeyQ",
    "KeyW",
    "KeyE",
    "KeyR",
    "KeyT",
    "KeyZ",
    "KeyU",
    "KeyI",
    "KeyO",
    "KeyP"
  ],
  tj = Array.from({ length: 13 }, (e, t) => Math.pow(3, t / 13)),
  nj = [0, 120, 270, 560, 690, 840, 1080],
  rj = [0, 200, 350, 500, 700, 900, 1050],
  sw = [
    { value: "forge_rooted", label: "RhythmForge \xB7 Rooted" },
    { value: "forge_braided", label: "RhythmForge \xB7 Braided" },
    { value: "forge_fractured", label: "RhythmForge \xB7 Fractured" },
    { value: "duststep", label: "Dust Step" },
    { value: "broken_lilt", label: "Broken Lilt" },
    { value: "trip_hop", label: "Trip Hop (Legacy)" },
    { value: "four_on_floor", label: "Four on the Floor" },
    { value: "breakbeat", label: "Breakbeat" },
    { value: "idm", label: "IDM / Jungle" },
    { value: "minimal_techno", label: "Minimal HiHat" }
  ],
  Ny = [
    { value: "dusty_tape", label: "Dusty Tape" },
    { value: "membrane_box", label: "Membrane Box" },
    { value: "glass_metal", label: "Glass Metal" },
    { value: "asphalt_punch", label: "Asphalt Punch" },
    { value: "velvet_breaks", label: "Velvet Breaks" },
    { value: "neon_arc", label: "Neon Arc" },
    { value: "bronze_static", label: "Bronze Static" },
    { value: "resin_tom", label: "Resin Tom" },
    { value: "paper_spark", label: "Paper Spark" },
    { value: "analog_pressure", label: "Analog Pressure" },
    { value: "electro_snap", label: "Electro Snap" },
    { value: "metal_ritual", label: "Metal Ritual" },
    { value: "wood_skin", label: "Wood & Skin" },
    { value: "dust_circuit", label: "Dust & Circuit" },
    { value: "tonal_percussion", label: "Tonal Percussion" },
    { value: "909_reactor", label: "909 Reactor" },
    { value: "808_sub_chamber", label: "808 Sub Chamber" },
    { value: "606_acid_circuit", label: "606 Acid Circuit" }
  ],
  fF = [
    { value: "psy_classic", label: "PsyBass \xB7 Classic Offbeat" },
    { value: "psy_rolling", label: "PsyBass \xB7 Rolling" },
    { value: "psy_gallop", label: "PsyBass \xB7 Gallop" },
    { value: "psy_triplet", label: "PsyBass \xB7 Triplet Ghost" },
    { value: "psy_dark", label: "PsyBass \xB7 Dark Forest" },
    { value: "forge_rooted", label: "RhythmForge \xB7 Rooted" },
    { value: "forge_braided", label: "RhythmForge \xB7 Braided" },
    { value: "forge_fractured", label: "RhythmForge \xB7 Fractured" },
    { value: "offbeat", label: "Offbeat Pump" },
    { value: "walking", label: "Walking Line" },
    { value: "stotter", label: "Stutter Sub" },
    { value: "arpeggio", label: "Arpeggio-Rise" }
  ],
  kJ = {
    breath: [1, 0, 0.16, 0, 0.72, 0, 0.24, 0, 1, 0, 0.14, 0, 0.68, 0, 0.22, 0],
    spiral: [0.9, 0.12, 0, 0.48, 0, 0.76, 0.18, 0, 0.86, 0.14, 0, 0.54, 0, 0.8, 0.2, 0],
    odd_bloom: [1, 0, 0, 0.52, 0, 0.84, 0, 0, 0.38, 0, 0.7, 0, 0.28, 0, 0.92, 0],
    choir: [0.82, 0.34, 0, 0.56, 0.2, 0.74, 0.12, 0.46, 0.88, 0.3, 0, 0.6, 0.16, 0.7, 0.1, 0.42]
  },
  PJ = (/** @type {string} */ e, /** @type {number} */ t) => kJ[e][t % 16] ?? 0,
  gF = [
    {
      id: "12edo",
      label: "12 EDO",
      family: "edo",
      periodFamily: "octave",
      divisionKind: "equal",
      steps: 12,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Equal divisions of the octave.",
      periodCents: 1200,
      builtIn: true
    },
    {
      id: "17edo",
      label: "17 EDO",
      family: "edo",
      periodFamily: "octave",
      divisionKind: "equal",
      steps: 17,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Equal divisions of the octave.",
      periodCents: 1200,
      builtIn: true
    },
    {
      id: "19edo",
      label: "19 EDO",
      family: "edo",
      periodFamily: "octave",
      divisionKind: "equal",
      steps: 19,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Equal divisions of the octave.",
      periodCents: 1200,
      builtIn: true
    },
    {
      id: "22edo",
      label: "22 EDO",
      family: "edo",
      periodFamily: "octave",
      divisionKind: "equal",
      steps: 22,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Equal divisions of the octave.",
      periodCents: 1200,
      builtIn: true
    },
    {
      id: "31edo",
      label: "31 EDO",
      family: "edo",
      periodFamily: "octave",
      divisionKind: "equal",
      steps: 31,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Equal divisions of the octave.",
      periodCents: 1200,
      builtIn: true
    },
    {
      id: "bp",
      label: "Bohlen-Pierce (13-EDT)",
      family: "edt",
      periodFamily: "tritave",
      divisionKind: "equal",
      steps: 13,
      defaultModePolicy: "bp_native",
      hotkeyCycleEligible: true,
      description: "Equal divisions of the tritave with native Bohlen-Pierce modes.",
      periodCents: 1200 * Math.log2(3),
      builtIn: true
    },
    {
      id: "ji",
      label: "Just Intonation",
      family: "ji",
      periodFamily: "octave",
      divisionKind: "ratio",
      steps: 12,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Ratio-based octave field using the existing JI pitch pool.",
      periodCents: 1200,
      builtIn: true
    },
    {
      id: "gamelan",
      label: "Gamelan (Pelog-ish)",
      family: "cdo",
      periodFamily: "octave",
      divisionKind: "custom",
      steps: 7,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Custom divisions of the octave using the current Pelog-like cents list.",
      periodCents: 1200,
      stepCents: [...nj],
      builtIn: true
    },
    {
      id: "maqam",
      label: "Maqam (Rast-ish)",
      family: "cdo",
      periodFamily: "octave",
      divisionKind: "custom",
      steps: 7,
      defaultModePolicy: "church_projection",
      hotkeyCycleEligible: true,
      description: "Custom divisions of the octave using the current Rast-like cents list.",
      periodCents: 1200,
      stepCents: [...rj],
      builtIn: true
    }
  ],
  j0 = gF.filter((e) => e.hotkeyCycleEligible).map((e) => ({ value: e.id, label: e.label })),
  IJ = (/** @type {string} */ e) => (e === "tritave" ? 1200 * Math.log2(3) : 1200),
  EJ = (/** @type {number[]} */ e) => [...e].sort((t, n) => t - n),
  /** Checks a stored tuning; null = not usable. @type {(e: any) => import('../ts/live/gridTuning').GridTuning | null} */
  bF = (e) => {
    if (!e || typeof e != "object") return null;
    const t = e;
    if (
      typeof t.id != "string" ||
      !t.id.startsWith("custom:") ||
      typeof t.label != "string" ||
      !t.label.trim() ||
      (t.periodFamily !== "octave" && t.periodFamily !== "tritave") ||
      !["edo", "edt", "cdo", "cdt", "cji"].includes(String(t.family)) ||
      (t.divisionKind !== "equal" && t.divisionKind !== "custom" && t.divisionKind !== "ratio")
    )
      return null;
    const n = Number(t.periodCents);
    if (!Number.isFinite(n) || n <= 0) return null;
    const /** @type {unknown[]} */ r = Array.isArray(t.stepCents) ? t.stepCents : [],
      a = EJ(r.map((l) => Number(l)).filter((l) => Number.isFinite(l) && l >= 0 && l < n)),
      /** @type {number[]} */ o = [];
    for (const l of a)
      (o.length === 0 || Math.abs(o[o.length - 1] - l) > 0.05) && o.push(Math.round(l * 10) / 10);
    const i = o.length > 0 && o[0] === 0 ? o : [0, ...o],
      s = Math.max(1, Number(t.steps) || i.length);
    return {
      id: t.id,
      label: t.label.trim(),
      family: t.family,
      periodFamily: t.periodFamily,
      divisionKind: t.divisionKind,
      steps: s,
      defaultModePolicy: t.defaultModePolicy === "bp_native" ? "bp_native" : "church_projection",
      hotkeyCycleEligible: t.hotkeyCycleEligible !== false,
      description: typeof t.description == "string" ? t.description : "Custom raster preset.",
      periodCents: Math.round(n * 10) / 10,
      stepCents: i.slice(0, s),
      ...__xenRatioMap(t.stepRatios, i.slice(0, s)),
      builtIn: false,
      updatedAt: Number(t.updatedAt) || Date.now()
    };
  },
  fS = () => xJ({ sanitize: bF }),
  FJ = () => [...fS()],
  /** @type {(e: unknown[]) => import('../ts/live/gridTuning').GridTuning[]} */
  TJ = (e) => {
    const t = /** @type {import('../ts/live/gridTuning').GridTuning[]} */ (e
      .map(bF)
      .filter((n) => !!n))
      .sort((n, r) => n.label.localeCompare(r.label));
    return (pF(t), t);
  },
  LJ = (/** @type {unknown} */ e) => {
    const t = bF(e);
    if (!t) return null;
    const n = fS().filter((r) => r.id !== t.id);
    return (
      n.push({ ...t, updatedAt: Date.now() }),
      pF(n.sort((r, a) => r.label.localeCompare(a.label))),
      t.id
    );
  },
  BJ = (/** @type {string} */ e) => {
    if (!String(e).startsWith("custom:")) return;
    const t = fS().filter((n) => n.id !== e);
    pF(t);
  },
  DJ = (/** @type {string} */ e) => fS().find((t) => t.id === e) ?? null,
  /** @type {() => import('../ts/live/gridTuning').GridTuning[]} */
  sj = () => __xenGridCanonicalOrder([...gF, ...fS()]),
  wA = 11,
  Px = j0.map((e) => e.value).slice(0, 9),
  NJ = (/** @type {string} */ e) => sj().some((t) => t.id === e),
  oh = (/** @type {unknown} */ e) => {
    if (!Array.isArray(e)) return [...Px];
    const /** @type {string[]} */ t = [];
    for (const n of e) if (NJ(n) && !t.includes(n) && (t.push(n), t.length >= wA)) break;
    return t.length > 0 ? t : [...Px];
  },
  xp = () => MJ({ defaultRack: Px, sanitizeRack: oh }),
  lj = (/** @type {string[]} */ e) => {
    Zz({ rack: e, sanitizeRack: oh });
  },
  OJ = () => wJ({ defaultRack: Px, sanitizeRack: oh }),
  cj = () => sj().map((e) => ({ value: e.id, label: e.label })),
  dg = [
    { value: "xenpolar_drone", label: "Xenpolar Drone" },
    { value: "warm_pad", label: "Warm Pad" },
    { value: "string_swell", label: "String Swell" },
    { value: "dark_sub", label: "Dark Sub" },
    { value: "metallic", label: "Metallic" },
    { value: "vocal_choir", label: "Vocal Choir" },
    { value: "ethereal_halo", label: "Ethereal Halo" },
    { value: "reed_drone", label: "Reed Drone" },
    { value: "pulse_matrix", label: "Pulse Matrix" },
    { value: "fjord_tape", label: "Fjord Tape" },
    { value: "resonant_fifths", label: "Resonant Fifths" },
    { value: "cello", label: "Cello" },
    { value: "saxophon", label: "Saxophone" },
    { value: "glass_pipe", label: "Glass Pipe" },
    { value: "membrane_bloom", label: "Membrane Bloom" },
    { value: "bronze_reed", label: "Bronze Reed" },
    { value: "dust_bow", label: "Dust Bow" }
  ],
  gS = [
    { value: "glass_ping", label: "Glass Ping" },
    { value: "marimba", label: "Marimba" },
    { value: "soft_pluck", label: "Soft Pluck" },
    { value: "fm_bell", label: "FM Bell" },
    { value: "pizzicato", label: "Pizzicato" },
    { value: "steel_pan", label: "Steel Pan" },
    { value: "crystal_bowl", label: "Crystal Bowl" },
    { value: "woodblock", label: "Woodblock" },
    { value: "velvet_bloom", label: "Velvet Bloom" },
    { value: "shimmer_pad", label: "Shimmer Pad" },
    { value: "dust_chime", label: "Dust Chime" },
    { value: "rubber_click", label: "Rubber Click" },
    { value: "reed_pop", label: "Reed Pop" },
    { value: "granular_spark", label: "Granular Spark" },
    { value: "kalimba", label: "Kalimba" },
    { value: "gong", label: "Gong" },
    { value: "chime", label: "Chime" },
    { value: "tine", label: "Tine" },
    { value: "reed_tap", label: "Reed Tap" },
    { value: "blip", label: "Blip" },
    { value: "shimmer", label: "Shimmer" },
    { value: "dust", label: "Dust" }
  ],
  MP = [
    { value: "none", label: "-" },
    { value: "bright_max", label: "Bright \u2192 Max" },
    { value: "bright_min", label: "Bright \u2192 Min" },
    { value: "warm_center", label: "Warm Center" },
    { value: "edge_spark", label: "Edge Spark" },
    { value: "metal_max", label: "Metal \u2192 Max" },
    { value: "wood_min", label: "Wood \u2192 Min" }
  ],
  uj = [
    { value: "none", label: "-" },
    { value: "sitar_rise", label: "Sitar \u2192 right" },
    { value: "psy_rise", label: "Psy \u2192 right" },
    { value: "wire_to_psy", label: "Left Sitar / Right Psy" },
    { value: "psy_to_wire", label: "Left Psy / Right Sitar" },
    { value: "center_shine", label: "Center Shine" },
    { value: "edge_tension", label: "Edge Tension" }
  ],
  dj = [
    { value: "none", label: "-" },
    { value: "left_quiet_right_loud", label: "Left quiet / Right loud" },
    { value: "left_loud_right_quiet", label: "Left loud / Right quiet" }
  ],
  bS = [
    { value: "glass_ping", label: "Glass Ping" },
    { value: "soft_pluck", label: "Soft Pluck" },
    { value: "bell_tone", label: "Bell Tone" },
    { value: "clean_pluck", label: "Clean Pluck" },
    { value: "deep_sub", label: "Deep Sub" },
    { value: "vibrato_glass", label: "Vibrato Glass" },
    { value: "tape_halo", label: "Tape Halo" },
    { value: "membrane_thump", label: "Membrane Thump" },
    { value: "reed_sigh", label: "Reed Sigh" },
    { value: "spark_chime", label: "Spark Chime" },
    { value: "bowed_glass", label: "Bowed Glass" },
    { value: "kalimba_tine", label: "Kalimba Tine" },
    { value: "gong_wash", label: "Gong Wash" },
    { value: "chime_spray", label: "Chime Spray" },
    { value: "dust_pulse", label: "Dust Pulse" }
  ],
  mj = [
    { value: "abrupt", label: "Abrupt" },
    { value: "linear", label: "Linear" },
    { value: "bellcurve", label: "Bellcurve" },
    { value: "exponential", label: "Exponential" },
    { value: "late_falloff", label: "Late Falloff" }
  ],
  /** @type {Record<string, import('../ts/live/droneWorkbench').DroneCharacter>} */
  Ix = {
    xenpolar_drone: {
      colourMorph: true,
      oscA: "triangle",
      oscB: "sine",
      filterType: "lowpass",
      cutoffBase: 420,
      cutoffSpan: 1800,
      timbreCutoffOctaves: 2.5,
      qBase: 0.55,
      qSpan: 0.7,
      gainA: 0.047,
      gainASpan: 0.012,
      gainBBase: 0.012,
      gainBProfile: 0.018,
      lfoBase: 0.07,
      lfoSpan: 0.16,
      overtoneRatio: 1.5,
      overtoneDriftCents: 4,
      vibratoRateHz: 0.18,
      vibratoCents: 8
    },
    warm_pad: {
      oscA: "sine",
      oscB: "triangle",
      filterType: "lowpass",
      cutoffBase: 620,
      cutoffSpan: 2200,
      qBase: 0.6,
      qSpan: 1.8,
      gainA: 0.03,
      gainASpan: 5e-3,
      gainBBase: 1e-3,
      gainBProfile: 0.012,
      lfoBase: 5,
      lfoSpan: 18,
      overtoneRatio: 2,
      overtoneDriftCents: 6
    },
    string_swell: {
      oscA: "triangle",
      oscB: "sawtooth",
      filterType: "lowpass",
      cutoffBase: 780,
      cutoffSpan: 3e3,
      qBase: 0.9,
      qSpan: 2.4,
      gainA: 0.026,
      gainASpan: 0.01,
      gainBBase: 1e-3,
      gainBProfile: 0.017,
      lfoBase: 8,
      lfoSpan: 28,
      overtoneRatio: 3 / 2,
      overtoneDriftCents: 9
    },
    dark_sub: {
      oscA: "sine",
      oscB: "sine",
      filterType: "lowpass",
      cutoffBase: 430,
      cutoffSpan: 1300,
      qBase: 0.5,
      qSpan: 1.1,
      gainA: 0.034,
      gainASpan: 3e-3,
      gainBBase: 8e-4,
      gainBProfile: 8e-3,
      lfoBase: 3,
      lfoSpan: 10,
      overtoneRatio: 4 / 3,
      overtoneDriftCents: 4
    },
    metallic: {
      oscA: "sawtooth",
      oscB: "triangle",
      filterType: "bandpass",
      cutoffBase: 980,
      cutoffSpan: 4200,
      qBase: 1.2,
      qSpan: 5.2,
      gainA: 0.018,
      gainASpan: 0.012,
      gainBBase: 1e-3,
      gainBProfile: 0.02,
      lfoBase: 12,
      lfoSpan: 38,
      overtoneRatio: 11 / 8,
      overtoneDriftCents: 16
    },
    vocal_choir: {
      oscA: "triangle",
      oscB: "triangle",
      filterType: "bandpass",
      cutoffBase: 900,
      cutoffSpan: 2600,
      qBase: 1.4,
      qSpan: 3.4,
      gainA: 0.022,
      gainASpan: 9e-3,
      gainBBase: 1e-3,
      gainBProfile: 0.015,
      lfoBase: 15,
      lfoSpan: 40,
      overtoneRatio: 5 / 4,
      overtoneDriftCents: 11
    },
    ethereal_halo: {
      oscA: "sine",
      oscB: "sine",
      filterType: "lowpass",
      cutoffBase: 1200,
      cutoffSpan: 3e3,
      qBase: 0.6,
      qSpan: 2.2,
      gainA: 0.019,
      gainASpan: 7e-3,
      gainBBase: 15e-4,
      gainBProfile: 0.016,
      lfoBase: 14,
      lfoSpan: 36,
      overtoneRatio: 9 / 4,
      overtoneDriftCents: 13
    },
    reed_drone: {
      oscA: "square",
      oscB: "sawtooth",
      filterType: "lowpass",
      cutoffBase: 700,
      cutoffSpan: 2400,
      qBase: 1.1,
      qSpan: 2.8,
      gainA: 0.023,
      gainASpan: 9e-3,
      gainBBase: 1e-3,
      gainBProfile: 0.014,
      lfoBase: 7,
      lfoSpan: 20,
      overtoneRatio: 7 / 4,
      overtoneDriftCents: 10
    },
    pulse_matrix: {
      oscA: "square",
      oscB: "triangle",
      filterType: "lowpass",
      cutoffBase: 840,
      cutoffSpan: 3600,
      qBase: 0.9,
      qSpan: 4.8,
      gainA: 0.02,
      gainASpan: 0.011,
      gainBBase: 1e-3,
      gainBProfile: 0.018,
      lfoBase: 16,
      lfoSpan: 48,
      overtoneRatio: 13 / 8,
      overtoneDriftCents: 15
    },
    fjord_tape: {
      oscA: "triangle",
      oscB: "sine",
      filterType: "lowpass",
      cutoffBase: 560,
      cutoffSpan: 1800,
      qBase: 0.7,
      qSpan: 2.1,
      gainA: 0.028,
      gainASpan: 6e-3,
      gainBBase: 1e-3,
      gainBProfile: 0.011,
      lfoBase: 9,
      lfoSpan: 16,
      overtoneRatio: 6 / 5,
      overtoneDriftCents: 7
    },
    resonant_fifths: {
      oscA: "triangle",
      oscB: "square",
      filterType: "lowpass",
      cutoffBase: 760,
      cutoffSpan: 3300,
      qBase: 1,
      qSpan: 4.1,
      gainA: 0.023,
      gainASpan: 9e-3,
      gainBBase: 1e-3,
      gainBProfile: 0.016,
      lfoBase: 11,
      lfoSpan: 34,
      overtoneRatio: 3 / 2,
      overtoneDriftCents: 12
    },
    cello: {
      oscA: "sawtooth",
      oscB: "triangle",
      filterType: "lowpass",
      cutoffBase: 320,
      cutoffSpan: 1800,
      qBase: 0.8,
      qSpan: 2.1,
      gainA: 0.035,
      gainASpan: 5e-3,
      gainBBase: 1e-3,
      gainBProfile: 0.02,
      lfoBase: 5,
      lfoSpan: 12,
      overtoneRatio: 3 / 2,
      overtoneDriftCents: 5
    },
    saxophon: {
      oscA: "sawtooth",
      oscB: "square",
      filterType: "bandpass",
      cutoffBase: 480,
      cutoffSpan: 2200,
      qBase: 1.8,
      qSpan: 4.5,
      gainA: 0.025,
      gainASpan: 0.01,
      gainBBase: 1e-3,
      gainBProfile: 0.015,
      lfoBase: 6,
      lfoSpan: 14,
      overtoneRatio: 5 / 3,
      overtoneDriftCents: 8
    },
    glass_pipe: {
      oscA: "sine",
      oscB: "triangle",
      filterType: "bandpass",
      cutoffBase: 1100,
      cutoffSpan: 3900,
      qBase: 1.8,
      qSpan: 5.4,
      gainA: 0.018,
      gainASpan: 8e-3,
      gainBBase: 14e-4,
      gainBProfile: 0.017,
      lfoBase: 12,
      lfoSpan: 30,
      overtoneRatio: 9 / 4,
      overtoneDriftCents: 14
    },
    membrane_bloom: {
      oscA: "triangle",
      oscB: "sine",
      filterType: "lowpass",
      cutoffBase: 260,
      cutoffSpan: 1500,
      qBase: 0.8,
      qSpan: 2.6,
      gainA: 0.038,
      gainASpan: 7e-3,
      gainBBase: 12e-4,
      gainBProfile: 0.018,
      lfoBase: 4,
      lfoSpan: 10,
      overtoneRatio: 4 / 3,
      overtoneDriftCents: 4
    },
    bronze_reed: {
      oscA: "square",
      oscB: "triangle",
      filterType: "bandpass",
      cutoffBase: 640,
      cutoffSpan: 2600,
      qBase: 1.4,
      qSpan: 4.2,
      gainA: 0.024,
      gainASpan: 9e-3,
      gainBBase: 12e-4,
      gainBProfile: 0.017,
      lfoBase: 8,
      lfoSpan: 18,
      overtoneRatio: 11 / 8,
      overtoneDriftCents: 10
    },
    dust_bow: {
      oscA: "triangle",
      oscB: "sawtooth",
      filterType: "lowpass",
      cutoffBase: 520,
      cutoffSpan: 2200,
      qBase: 0.9,
      qSpan: 3.2,
      gainA: 0.027,
      gainASpan: 8e-3,
      gainBBase: 11e-4,
      gainBProfile: 0.014,
      lfoBase: 7,
      lfoSpan: 24,
      overtoneRatio: 7 / 4,
      overtoneDriftCents: 11
    }
  },
  yF = [
    { value: "chromatic", label: "Chromatic", steps: Array.from({ length: 12 }, (e, t) => t) },
    /* GRID-MODES-01: the 12 semitones projected onto any grid (12 of 31 steps on 31-EDO), instead of every step */
    {
      value: "chromatic_12",
      label: "Chromatic 12 (projected)",
      steps: Array.from({ length: 12 }, (e, t) => t)
    },
    { value: "ionian", label: "Ionian (Major)", steps: [0, 2, 4, 5, 7, 9, 11] },
    { value: "dorian", label: "Dorian", steps: [0, 2, 3, 5, 7, 9, 10] },
    { value: "ukr_dorian", label: "Ukrainian Dorian", steps: [0, 2, 3, 6, 7, 9, 10] },
    { value: "phrygian", label: "Phrygian", steps: [0, 1, 3, 5, 7, 8, 10] },
    { value: "lydian", label: "Lydian", steps: [0, 2, 4, 6, 7, 9, 11] },
    { value: "mixolydian", label: "Mixolydian", steps: [0, 2, 4, 5, 7, 9, 10] },
    { value: "aeolian", label: "Aeolian (Minor)", steps: [0, 2, 3, 5, 7, 8, 10] },
    { value: "harmonic_minor", label: "Harmonic Minor", steps: [0, 2, 3, 5, 7, 8, 11] },
    { value: "locrian", label: "Locrian", steps: [0, 1, 3, 5, 6, 8, 10] },
    { value: "bp_lambda", label: "BP Lambda", steps: [0, 2, 3, 4, 6, 7, 9, 10, 12] },
    { value: "bp_major", label: "BP Dur", steps: [0, 2, 4, 5, 7, 8, 9, 11, 12] },
    { value: "bp_minor", label: "BP Moll", steps: [0, 1, 3, 5, 6, 8, 9, 11, 12] }
  ],
  _J = yF.filter((e) => !e.value.startsWith("bp_")),
  zJ = yF.filter((e) => e.value === "chromatic" || e.value.startsWith("bp_")),
  /** @type {(e: string) => import('../ts/live/gridTuning').GridTuning | undefined} */
  hc = (e) => DJ(e) ?? gF.find((t) => t.id === e),
  SF = (/** @type {string} */ e) => hc(e)?.defaultModePolicy ?? "church_projection",
  /** Period in cents. @type {(e: string) => number} */
  vF = (e) => {
    if (e === "ji" || e === "gamelan" || e === "maqam") return 1200;
    const t = hc(e);
    return t ? (t.periodCents ?? IJ(t.periodFamily)) : 1200;
  },
  AF = (/** @type {string} */ e) => Math.pow(2, vF(e) / 1200),
  /** Cents of the steps in one period. @type {(e: string) => number[]} */
  Kp = (e) => {
    if (e === "ji") return fc.map((r) => r.cents);
    if (e === "gamelan") return [...nj];
    if (e === "maqam") return [...rj];
    const t = hc(e);
    if (!t) return Array.from({ length: 12 }, (r, a) => a * 100);
    if (t.stepCents?.length) return t.stepCents.slice(0, t.steps);
    const n = vF(e);
    return Array.from({ length: t.steps }, (r, a) => (a / Math.max(1, t.steps)) * n);
  },
  /** Modes that fit a tuning. @type {(e: string) => import('../ts/live/gridTuning').GridMode[]} */
  Ka = (e) =>
    SF(e) === "bp_native"
      ? zJ
      : typeof __xenModeStore !== "undefined"
        ? [..._J, ...__xenModeStore.userModes()]
        : _J,
  R5 = (/** @type {string} */ e, t = "12edo") => {
    const n = Ka(t),
      r = yF,
      a = n.find((s) => s.value === e) ?? r.find((s) => s.value === e),
      o = SF(t) === "bp_native" ? 13 : 12,
      i = new Set(a?.steps ?? []);
    return Array.from({ length: o }, (s, l) => i.has(l));
  },
  /** Which steps of the tuning a mode uses. @type {(e: string, t: string) => boolean[]} */
  Au = (e, t) => {
    const n = Kp(t),
      r = n.length;
    if (e === "chromatic") return Array.from({ length: r }, () => true);
    if (typeof __xenModeStore !== "undefined" && String(e).startsWith("user:")) {
      const m = __xenModeStore.find(e);
      if (m) return __xenModeStore.project(m.cents, n, vF(t));
    }
    if (SF(t) === "bp_native") return R5(e, t);
    const a = R5(e, "12edo");
    if (t === "12edo") return a;
    const i = Array.from({ length: 12 }, (l, c) => c * 100).filter((l, c) => a[c]),
      s = Array(r).fill(false);
    for (const l of i) {
      let c = 0,
        d = 1 / 0;
      for (let p = 0; p < r; p++) {
        const f = Math.abs(l - n[p]),
          b = Math.min(f, Math.abs(f - 1200), Math.abs(f + 1200));
        b < d && ((d = b), (c = p));
      }
      s[c] = true;
    }
    return s;
  },
  /** Steps the mode leaves out. @type {(e: string, t: string) => number[]} */
  xF = (e, t) => {
    const n = Au(e, t),
      r = [];
    for (let a = 0; a < n.length; a += 1) n[a] || r.push(a);
    return r;
  },
  ti = (/** @type {{ value: string; label: string }[]} */ e, /** @type {any} */ t) => e.find((n) => n.value === t)?.label ?? hc(String(t))?.label ?? String(t),
  GJ = (/** @type {any[]} */ e, /** @type {any[]} */ t) => {
    if (e.length !== t.length) return false;
    for (let n = 0; n < e.length; n += 1) if (!!e[n] != !!t[n]) return false;
    return true;
  },
  wP = (/** @type {number} */ e, t = 1) => `${e.toFixed(t)}Hz`,
  C5 = (/** @type {string} */ e, /** @type {number} */ t) => {
    const n = typeof window < "u" ? xp() : j0.map((a) => a.value);
    if (n.length === 0) return e;
    const r = n.indexOf(e);
    return r === -1 ? (n[0] ?? e) : n[(r + t + n.length) % n.length];
  },
  Zd = (/** @type {string} */ e) => hc(e)?.steps ?? 12,
  fc = [
    { ratio: 1 / 1, cents: 0, label: "Root" },
    { ratio: 9 / 8, cents: 203.9, label: "9/8" },
    { ratio: 6 / 5, cents: 315.6, label: "6/5" },
    { ratio: 5 / 4, cents: 386.3, label: "5/4" },
    { ratio: 4 / 3, cents: 498, label: "4/3" },
    { ratio: 11 / 8, cents: 551.3, label: "11/8" },
    { ratio: 3 / 2, cents: 701.9, label: "3/2" },
    { ratio: 8 / 5, cents: 813.7, label: "8/5" },
    { ratio: 13 / 8, cents: 840.5, label: "13/8" },
    { ratio: 5 / 3, cents: 884.3, label: "5/3" },
    { ratio: 7 / 4, cents: 968.8, label: "7/4" },
    { ratio: 15 / 8, cents: 1088.3, label: "15/8" }
  ],
  oc = fc.filter((e) => e.label !== "Root"),
  HJ = bJ(iw),
  VJ = vJ(CJ),
  /** @type {Record<string, Record<string, number>>} */
  WJ = {
    warm_pad: { "5/4": 0.55, "3/2": 0.72, "4/3": 0.48, "6/5": 0.24, "15/8": 0.2 },
    string_swell: { "3/2": 0.68, "5/3": 0.46, "5/4": 0.42, "8/5": 0.3, "15/8": 0.28 },
    dark_sub: { "4/3": 0.52, "3/2": 0.35, "6/5": 0.22 },
    metallic: { "11/8": 0.62, "13/8": 0.58, "7/4": 0.4, "3/2": 0.24 },
    vocal_choir: { "5/4": 0.62, "3/2": 0.56, "15/8": 0.4, "9/8": 0.3 },
    ethereal_halo: { "15/8": 0.66, "13/8": 0.54, "11/8": 0.42, "3/2": 0.36 },
    reed_drone: { "6/5": 0.48, "4/3": 0.52, "3/2": 0.58, "7/4": 0.34 },
    pulse_matrix: { "9/8": 0.52, "5/4": 0.44, "11/8": 0.46, "13/8": 0.5 },
    fjord_tape: { "4/3": 0.44, "3/2": 0.52, "5/3": 0.36, "6/5": 0.3 },
    resonant_fifths: { "3/2": 0.78, "4/3": 0.66, "5/3": 0.44, "15/8": 0.32 },
    cello: { "6/5": 0.4, "5/4": 0.48, "3/2": 0.58, "8/5": 0.35 },
    saxophon: { "5/4": 0.52, "11/8": 0.38, "3/2": 0.5, "7/4": 0.34 },
    glass_pipe: { "11/8": 0.56, "13/8": 0.52, "15/8": 0.44, "3/2": 0.32 },
    membrane_bloom: { "4/3": 0.66, "3/2": 0.42, "6/5": 0.28, "5/4": 0.22 },
    bronze_reed: { "5/4": 0.46, "11/8": 0.44, "3/2": 0.52, "7/4": 0.38 },
    dust_bow: { "6/5": 0.42, "4/3": 0.46, "3/2": 0.4, "15/8": 0.28 }
  },
  Ud = () => Object.fromEntries(oc.map((e) => [e.label, 0])),
  qJ = () => {
    const /** @type {Record<string, import('../ts/live/liveState').OvertoneMix>} */ e = {};
    for (const t of dg) {
      const n = Ud(),
        r = WJ[t.value] ?? {};
      for (const [a, o] of Object.entries(r)) typeof o == "number" && (n[a] = o);
      e[t.value] = n;
    }
    return e;
  },
  /** Own copy of the overtone mix of every drone preset.
   * @returns {Record<string, import('../ts/live/liveState').OvertoneMix>} */
  pj = (/** @type {Record<string, import('../ts/live/liveState').OvertoneMix>} */ e) => {
    const t = /** @type {Record<string, any>} */ ({});
    for (const n of dg) t[n.value] = { ...e[n.value] };
    return t;
  },
  QJ = qJ(),
  lw = (/** @type {string} */ e) =>
    e === "12edo"
      ? Array.from({ length: 12 }, (t, n) => ({
          ratio: Math.pow(2, n / 12),
          label: n === 0 ? "Root" : `${n}`
        }))
      : e === "bp"
        ? Array.from({ length: 13 }, (t, n) => ({ ratio: tj[n], label: n === 0 ? "Root" : `${n}` }))
        : fc.map((t) => ({ ratio: t.ratio, label: t.label })),
  MF = (/** @type {string} */ e, /** @type {string} */ t) => Au(t, e),
  UJ = 168,
  ny = 2.5,
  Oy = 7200 * 1e3,
  hj = (/** @type {string} */ e) => e.startsWith("forge_"),
  $J = (/** @type {string} */ e) => e.startsWith("psy_"),
  XJ = (/** @type {string} */ e) =>
    e === "forge_braided" ? "braided" : e === "forge_fractured" ? "fractured" : "rooted",
  YJ = (/** @type {string} */ e) => {
    switch (e) {
      case "psy_rolling":
        return "rolling";
      case "psy_gallop":
        return "gallop";
      case "psy_triplet":
        return "tripletGhost";
      case "psy_dark":
        return "darkForest";
      default:
        return "classicOffbeat";
    }
  },
  JJ = () =>
    typeof MediaRecorder > "u"
      ? ""
      : (["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
          MediaRecorder.isTypeSupported(t)
        ) ?? ""),
  ZJ = (/** @type {number} */ e, /** @type {number} */ t) => yS(e, t),
  eZ = (e, /** @type {string} */ t, /** @type {number} */ n) => {
    const r = Math.max(1, Math.round(n));
    if (!e.length) return [];
    const a = [...e].sort((l, c) => l.node.ratio - c.node.ratio || c.amount - l.amount),
      o = [...a].reverse(),
      i = a.length > 1 ? [...a, ...o.slice(1, -1)] : a;
    if (t === "random") {
      const l = a.map((p) => ({ entry: p, weight: Math.max(0.05, p.amount * p.amount + 0.08) }));
      let c = "";
      const d = [];
      for (let p = 0; p < r; p += 1) {
        const f = l.filter(({ entry: x }) => l.length <= 1 || x.node.label !== c),
          b = f.reduce((x, A) => x + A.weight, 0);
        let g = Math.random() * Math.max(1e-4, b),
          y = f[f.length - 1]?.entry ?? a[0];
        for (const x of f)
          if (((g -= x.weight), g <= 0)) {
            y = x.entry;
            break;
          }
        (d.push(y), (c = y.node.label));
      }
      return d;
    }
    const s = t === "down" ? o : t === "updown" ? i : a;
    return Array.from({ length: r }, (l, c) => s[c % s.length]);
  },
  tZ = 3;
let fj = Up;
const nZ = (/** @type {number | import('../ts/core/units').FrequencyHz} */ e) => {
  fj = Number.isFinite(e) && e > 0 ? e : Up;
};
const cw = (/** @type {number | import('../ts/core/units').FrequencyHz} */ e) => {
  const t = Number.isFinite(e) && e > 0 ? e : Up;
  return { min: t / Math.pow(2, tZ), max: t };
};
const gj = () => cw(fj);
/* UI-LIQUID-01: grid spacing absolute (default) / logarithmic / guitar frets (Controls & Settings) */
const Qa = (/** @type {number} */ e) => {
  const { min: t, max: n } = gj(),
    r = 1 - clampNum(e, 0, ir) / ir;
  return __xenGridSpacingHz(r, t, n);
};
const Zs = (/** @type {number | null} */ e) => {
  const { min: t, max: n } = gj(),
    r = __xenGridSpacingR(e, t, n);
  return clampNum((1 - r) * ir, 0, ir);
};
const k5 = (e, /** @type {number} */ t) => {
  const n = clampNum(t, 0, 1),
    r = Math.abs(n - 0.5) * 2;
  switch (e) {
    case "bright_max":
      return n;
    case "bright_min":
      return 1 - n;
    case "warm_center":
      return 1 - r;
    case "edge_spark":
      return r;
    case "metal_max":
      return Math.pow(n, 0.7);
    case "wood_min":
      return Math.pow(1 - n, 0.7);
    case "none":
    default:
      return 0;
  }
};
const rZ = (/** @type {number} */ e, /** @type {number} */ t, n, r) => {
  const a = clampNum(e / vr, 0, 1),
    o = clampNum(1 - t / ir, 0, 1),
    i = k5(n, a),
    s = k5(r, o);
  return { brightness: clampNum(i, 0, 1), attackHardness: clampNum(s, 0, 1) };
};
const ry = (/** @type {number} */ e) => {
  const t = clampNum(e, 0, 1);
  return t * t * (3 - 2 * t);
};
const aZ = (e) => {
  const t = clampNum(e, 0.75, 8),
    n = 1024,
    r = new Float32Array(n);
  for (let a = 0; a < n; a += 1) {
    const o = (a / (n - 1)) * 2 - 1;
    r[a] = Math.tanh(o * t);
  }
  return r;
};
// One startup/preset contract for the main-room Drone controls.

/* P7.38.15: cold-browser Drone default. 16 syncopated curve slots: S=1 C=2 ↑=3 G=4; zero is neutral. */
const __XenDroneStart = Object.freeze({
  droneEnabled: false,
  dronePreset: "dark_sub",
  droneFixedHz: 55,
  droneSnapToGrid: false,
  droneTimbre: 0.5,
  droneVibrato: 0.5,
  droneFlanger: 0.5,
  droneRefucktorEcho: 0.24,
  droneRefucktorFeedback: 0.32,
  droneRhythm: "Synkope",
  droneRhythmCustomSteps: [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0],
  droneWobbleDepth: 0.85,
  droneWobbleShape: "Sine",
  droneWobbleRate: "1/8",
  droneDubDrive: 0.85,
  droneCursorFollow: true,
  droneCursorAmount: 0.5,
  droneStepWobbleShapes: [1, 0, 0, 2, 0, 0, 2, 0, 0, 1, 0, 4, 0, 0, 3, 0]
});
const __XenLegacyDroneStart = Object.freeze({
  dronePreset: "fjord_tape",
  droneTimbre: 0.01,
  droneVibrato: 0.8,
  droneFlanger: 0.6,
  droneRhythm: "Puls 1/4"
});
function __xenDronePresetStart(id) {
  return id === "dark_sub"
    ? {
        dronePreset: id,
        droneTimbre: 0.5,
        droneVibrato: 0.5,
        droneFlanger: 0,
        droneRefucktorEcho: 0.24,
        droneRefucktorFeedback: 0.32
      }
    : id === "ethereal_halo"
      ? {
          dronePreset: id,
          droneTimbre: 0.5,
          droneVibrato: 0.5,
          droneFlanger: 0,
          droneRefucktorEcho: 0.24,
          droneRefucktorFeedback: 0.32
        }
      : id === "xenpolar_drone"
        ? {
            dronePreset: id,
            droneTimbre: 0.35,
            droneVibrato: 0.2,
            droneFlanger: 0.12,
            droneRhythm: "Off"
          }
        : id === "fjord_tape"
          ? __XenLegacyDroneStart
          : undefined;
}
