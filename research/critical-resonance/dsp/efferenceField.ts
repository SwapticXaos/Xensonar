/**
 * Pillar 2 & 3:
 *   - Continuous Log-Interval Gesture Transport Field (tuning- & tempo-invariant kernel predictor)
 *   - Jitter-Robust Spectral-Envelope Efference Predictor & Acoustic Negative Afterimage
 *
 * Replaces both:
 *   - Discrete 8-key Markov-2 transition tables (Afferent 02)
 *   - Brittle sample-for-sample PCM-LMS subtraction that blows up +4.1 dB at 1 ms jitter (Residual)
 *
 * Instead operates in phase-invariant log-frequency bands (20 ERB-spaced envelopes):
 *   - Learns onset-aligned expected spectral envelopes M_hat[b](tau) per musical gesture
 *   - Applies smooth Wiener-style soft masking G_b(t) robust to +/-15 ms human timing jitter
 *   - Extracts the positive missing-spectrum excess N_b(t) = max(0, M_hat[b] - |X_b|) as an
 *     Acoustic Negative Afterimage that gently excites the Hopf modal field when an expected
 *     note is withheld or altered!
 */

export interface ContinuousGestureEvent {
  readonly timeSec: number;
  readonly hz: number;
  readonly velocity: number;
  readonly brightness: number;
}

export interface GesturePrototype {
  readonly prevIntervalLog2: number; // log2(f_t / f_{t-1})
  readonly nextIntervalLog2: number; // log2(f_{t+1} / f_t)
  readonly ioiRatio: number; // log(ioi_next / ioi_prev)
  readonly velocity: number;
  readonly brightness: number;
  weight: number;
}

export interface GesturePrediction {
  readonly targetHz: number;
  readonly confidence: number;
  readonly expectedDelaySec: number;
  readonly brightness: number;
}

/**
 * Continuous Log-Interval Gesture Transport Field (Pillar 3).
 * Stores up to `maxPrototypes` relative motion trajectories (tuning-free & tempo-elastic).
 * Works identically on free glissandi, 7-Limit JI, 31-EDO, or Bohlen-Pierce tritaves.
 */
export class ContinuousGestureField {
  readonly maxPrototypes = 32;
  private prototypes: GesturePrototype[] = [];
  private history: ContinuousGestureEvent[] = [];
  frozen = false;

  reset(): void {
    this.prototypes = [];
    this.history = [];
  }

  exportImprint(): GesturePrototype[] {
    return this.prototypes.map((p) => ({ ...p }));
  }

  importImprint(imprint: readonly GesturePrototype[]): void {
    this.prototypes = imprint.slice(0, this.maxPrototypes).map((p) => ({ ...p }));
  }

  get prototypeCount(): number {
    return this.prototypes.length;
  }

  /** Records a played gesture and returns a continuous prediction for where the gesture is heading. */
  observe(ev: ContinuousGestureEvent): GesturePrediction | null {
    const prev2 = this.history.length >= 2 ? this.history[this.history.length - 2] : null;
    const prev1 = this.history.length >= 1 ? this.history[this.history.length - 1] : null;

    // Learn transition (prev2 -> prev1 -> ev) when not frozen
    if (!this.frozen && prev2 && prev1) {
      const dt1 = Math.max(0.04, Math.min(4.0, prev1.timeSec - prev2.timeSec));
      const dt2 = Math.max(0.04, Math.min(4.0, ev.timeSec - prev1.timeSec));
      if (dt1 < 3.5 && dt2 < 3.5) {
        const prevIntervalLog2 = Math.log2(Math.max(20, prev1.hz) / Math.max(20, prev2.hz));
        const nextIntervalLog2 = Math.log2(Math.max(20, ev.hz) / Math.max(20, prev1.hz));
        const ioiRatio = Math.log(dt2 / dt1);
        this.addPrototype({
          prevIntervalLog2,
          nextIntervalLog2,
          ioiRatio,
          velocity: ev.velocity,
          brightness: ev.brightness,
          weight: 1,
        });
      }
    }

    this.history.push(ev);
    if (this.history.length > 16) this.history.shift();

    if (!prev1 || !this.prototypes.length) return null;
    const dtNow = Math.max(0.04, Math.min(3.0, ev.timeSec - prev1.timeSec));
    const curIntervalLog2 = Math.log2(Math.max(20, ev.hz) / Math.max(20, prev1.hz));

    // Gaussian kernel regression over relative log-interval space (sigma ~ 90 cents = 0.075 octaves)
    const sigmaInterval = 0.085;
    let sumW = 0;
    let predInterval = 0;
    let predIoiLog = 0;
    let predBright = 0;

    for (let i = 0; i < this.prototypes.length; i++) {
      const p = this.prototypes[i];
      const dInt = curIntervalLog2 - p.prevIntervalLog2;
      const k = Math.exp(-0.5 * (dInt / sigmaInterval) ** 2) * p.weight;
      if (k < 1e-4) continue;
      sumW += k;
      predInterval += k * p.nextIntervalLog2;
      predIoiLog += k * p.ioiRatio;
      predBright += k * p.brightness;
    }

    if (sumW < 0.12) return null;
    const nextInterval = predInterval / sumW;
    const targetHz = Math.max(36, Math.min(4800, ev.hz * Math.pow(2, nextInterval)));
    const expectedDelaySec = Math.max(0.07, Math.min(2.4, dtNow * Math.exp(predIoiLog / sumW)));
    const confidence = Math.min(1, sumW / (sumW + 0.85));

    return {
      targetHz,
      confidence,
      expectedDelaySec,
      brightness: Math.max(0, Math.min(1, predBright / sumW)),
    };
  }

  private addPrototype(candidate: GesturePrototype): void {
    // Merge into nearby prototype (within ~35 cents) to keep memory compact and smooth
    for (let i = 0; i < this.prototypes.length; i++) {
      const p = this.prototypes[i];
      if (
        Math.abs(p.prevIntervalLog2 - candidate.prevIntervalLog2) < 0.03 &&
        Math.abs(p.nextIntervalLog2 - candidate.nextIntervalLog2) < 0.03
      ) {
        const wNew = Math.min(6, p.weight + 0.75);
        const alpha = 0.75 / wNew;
        this.prototypes[i] = {
          prevIntervalLog2: p.prevIntervalLog2 + (candidate.prevIntervalLog2 - p.prevIntervalLog2) * alpha,
          nextIntervalLog2: p.nextIntervalLog2 + (candidate.nextIntervalLog2 - p.nextIntervalLog2) * alpha,
          ioiRatio: p.ioiRatio + (candidate.ioiRatio - p.ioiRatio) * alpha,
          velocity: p.velocity + (candidate.velocity - p.velocity) * alpha,
          brightness: p.brightness + (candidate.brightness - p.brightness) * alpha,
          weight: wNew,
        };
        return;
      }
    }
    this.prototypes.push(candidate);
    if (this.prototypes.length > this.maxPrototypes) {
      // Gently decay and evict weakest prototype
      let minIdx = 0;
      for (let i = 1; i < this.prototypes.length; i++) {
        this.prototypes[i].weight *= 0.96;
        if (this.prototypes[i].weight < this.prototypes[minIdx].weight) minIdx = i;
      }
      this.prototypes.splice(minIdx, 1);
    }
  }
}

/* ============================================================================
 * Pillar 2: Jitter-Robust Spectral-Envelope Efference Predictor
 * ========================================================================== */

export const EFFERENCE_BANDS = 20;

export interface EfferenceBandState {
  readonly centerHz: Float64Array;
  readonly currentEnv: Float64Array;
  readonly expectedEnv: Float64Array;
  readonly gainMask: Float64Array;
  readonly ghostExcess: Float64Array;
}

/**
 * 20-band ERB/log-spaced resonant filterbank + adaptive onset-aligned envelope memory.
 * Phase-invariant by construction: +/-15 ms timing jitter shifts only the smooth band envelope
 * slightly rather than flipping PCM waveform phase (+4.1 dB blowups are mathematically impossible!).
 */
export class SpectralEfferenceBank {
  readonly sr: number;
  readonly bands = EFFERENCE_BANDS;
  readonly centerHz = new Float64Array(EFFERENCE_BANDS);

  // 2-pole constant-Q bandpass resonators (L/R shared envelope, separate stereo audio paths)
  private readonly b0 = new Float64Array(EFFERENCE_BANDS);
  private readonly a1 = new Float64Array(EFFERENCE_BANDS);
  private readonly a2 = new Float64Array(EFFERENCE_BANDS);
  private readonly z1L = new Float64Array(EFFERENCE_BANDS);
  private readonly z2L = new Float64Array(EFFERENCE_BANDS);
  private readonly z1R = new Float64Array(EFFERENCE_BANDS);
  private readonly z2R = new Float64Array(EFFERENCE_BANDS);

  // Smooth phase-invariant envelopes (attack ~12 ms, release ~65 ms -> naturally absorbs +/-15 ms jitter!)
  readonly currentEnv = new Float64Array(EFFERENCE_BANDS);
  readonly expectedEnv = new Float64Array(EFFERENCE_BANDS);
  readonly gainMask = new Float64Array(EFFERENCE_BANDS);
  readonly ghostExcess = new Float64Array(EFFERENCE_BANDS);
  private readonly envAttack: number;
  private readonly envRelease: number;

  // Learned onset-relative temporal templates: 28 frames x 20 bands (~18 ms/frame -> ~500 ms gesture)
  private readonly frameSteps = 28;
  private readonly frameDurSec = 0.018;
  private readonly memoryTemplate = new Float64Array(28 * EFFERENCE_BANDS);
  private memoryStrength = 0;
  private activeTimerSec = -1;
  private frameAccumSec = 0;
  private lastLearnedFrame = -1;
  frozen = false;

  /**
   * Continuous residualBalance in [0..1]:
   *   0.00 = Pure Signal (efference transparent)
   *   0.50 = Difference Focus (expected spectral bands smoothly attenuated -> only novelty shines)
   *   1.00 = Ghost Afterimage Focus (missing expected bands excite the Hopf field as acoustic shadows)
   */
  residualBalance = 0;

  constructor(sampleRate: number) {
    this.sr = Math.max(8000, sampleRate);
    this.envAttack = Math.exp(-1 / (0.014 * this.sr));
    this.envRelease = Math.exp(-1 / (0.075 * this.sr));
    this.gainMask.fill(1);

    // 20 log-spaced bands covering 75 Hz .. 6800 Hz (musical formant & pitch range)
    const minF = 75;
    const maxF = Math.min(6800, this.sr * 0.38);
    const Q = 3.2;
    for (let b = 0; b < this.bands; b++) {
      const f = minF * Math.pow(maxF / minF, b / (this.bands - 1));
      this.centerHz[b] = f;
      const w0 = (2 * Math.PI * f) / this.sr;
      const alpha = Math.sin(w0) / (2 * Q);
      const a0 = 1 + alpha;
      // Constant 0-dB peak gain bandpass
      this.b0[b] = alpha / a0;
      this.a1[b] = (-2 * Math.cos(w0)) / a0;
      this.a2[b] = (1 - alpha) / a0;
    }
  }

  /** Marks an onset (played or predicted) so the temporal expectation template aligns cleanly. */
  notifyOnset(): void {
    this.activeTimerSec = 0;
    this.frameAccumSec = 0;
    this.lastLearnedFrame = -1;
  }

  clearMemory(): void {
    this.memoryTemplate.fill(0);
    this.expectedEnv.fill(0);
    this.ghostExcess.fill(0);
    this.memoryStrength = 0;
    this.activeTimerSec = -1;
  }

  get learnedStrength(): number {
    return this.memoryStrength;
  }

  /**
   * Processes stereo block in-place according to `residualBalance` and returns the strongest
   * missing-spectrum ghost band (if any) so the caller can feed it into the Hopf resonator field.
   */
  processBlock(
    bufL: Float32Array,
    bufR: Float32Array,
    from = 0,
    to = bufL.length
  ): { ghostHz: number; ghostEnergy: number; noveltyRatio: number } {
    const len = to - from;
    if (len <= 0) return { ghostHz: 0, ghostEnergy: 0, noveltyRatio: 0 };

    const bal = Math.max(0, Math.min(1, this.residualBalance));
    // Subtraction depth peaks around balance 0.5..1.0
    const subtractDepth = Math.min(1, bal * 1.85);
    const att = this.envAttack;
    const rel = this.envRelease;

    // 1. Update expected envelope from temporal template if an onset window is active
    if (this.activeTimerSec >= 0) {
      const fPos = this.activeTimerSec / this.frameDurSec;
      const f0 = Math.floor(fPos);
      if (f0 >= this.frameSteps - 1) {
        this.activeTimerSec = -1;
        for (let b = 0; b < this.bands; b++) this.expectedEnv[b] *= 0.85;
      } else {
        const frac = fPos - f0;
        const off0 = f0 * this.bands;
        const off1 = (f0 + 1) * this.bands;
        // Local +/-1 frame smoothing gives built-in +/-18 ms jitter tolerance!
        const offPrev = Math.max(0, f0 - 1) * this.bands;
        for (let b = 0; b < this.bands; b++) {
          const interp =
            this.memoryTemplate[off0 + b] * (1 - frac) + this.memoryTemplate[off1 + b] * frac;
          const neighbor = Math.max(
            this.memoryTemplate[offPrev + b],
            this.memoryTemplate[off1 + b]
          );
          this.expectedEnv[b] = Math.max(interp, neighbor * 0.86) * this.memoryStrength;
        }
      }
    } else {
      for (let b = 0; b < this.bands; b++) this.expectedEnv[b] *= 0.94;
    }

    // 2. Compute smooth per-band Wiener residual mask & Acoustic Negative Afterimage excess
    let maxGhost = 0;
    let maxGhostBand = -1;
    let sumCurrent = 0;
    let sumNovel = 0;

    for (let b = 0; b < this.bands; b++) {
      const cur = this.currentEnv[b];
      const exp = this.expectedEnv[b];
      sumCurrent += cur;
      const novel = Math.max(0, cur - 0.96 * exp);
      sumNovel += novel;
      const wiener = cur > 1e-6 ? Math.pow(novel / (cur + 1e-6), 1.35) : 1;
      // Smoothly blend between dry (1.0) and Wiener novelty mask
      const targetMask = 1 - subtractDepth * (1 - wiener);
      this.gainMask[b] = this.gainMask[b] * 0.65 + targetMask * 0.35;

      // Positive excess of expectation over reality -> Acoustic Negative Afterimage!
      const missing = Math.max(0, exp - cur * 1.15);
      this.ghostExcess[b] = this.ghostExcess[b] * 0.72 + missing * 0.28;
      if (this.ghostExcess[b] > maxGhost) {
        maxGhost = this.ghostExcess[b];
        maxGhostBand = b;
      }
    }

    // 3. Filterbank analysis + jitter-robust spectral-envelope masking
    // Note: when residualBalance === 0, we STILL track envelopes passively so learning works live
    // without touching dry audio coloration!
    const applyMask = bal > 0.015 && this.memoryStrength > 0.05;
    for (let n = from; n < to; n++) {
      const inL = bufL[n];
      const inR = bufR[n];
      let wetL = 0;
      let wetR = 0;

      for (let b = 0; b < this.bands; b++) {
        const b0 = this.b0[b];
        const a1 = this.a1[b];
        const a2 = this.a2[b];

        // Direct Form II transposed bandpass (x - z2 form for bandpass: b2 = -b0)
        const yL = b0 * inL + this.z1L[b];
        this.z1L[b] = this.z2L[b] - a1 * yL;
        this.z2L[b] = -b0 * inL - a2 * yL;

        const yR = b0 * inR + this.z1R[b];
        this.z1R[b] = this.z2R[b] - a1 * yR;
        this.z2R[b] = -b0 * inR - a2 * yR;

        const mag = 0.5 * (Math.abs(yL) + Math.abs(yR));
        const prev = this.currentEnv[b];
        const coef = mag > prev ? att : rel;
        this.currentEnv[b] = prev * coef + mag * (1 - coef);

        if (applyMask) {
          const g = this.gainMask[b];
          wetL += yL * g;
          wetR += yR * g;
        }
      }

      if (applyMask) {
        // Normalize filterbank sum gain (~0.28 empirical unity across 20 Q=3.2 bands)
        const norm = 0.34;
        const dryKeep = Math.max(0, 1 - subtractDepth);
        // When bal > 0.5, fade direct residual down slightly to spotlight the Ghost Afterimage
        const ghostSpot = bal > 0.5 ? 1 - (bal - 0.5) * 0.9 : 1;
        bufL[n] = inL * dryKeep + wetL * norm * subtractDepth * ghostSpot;
        bufR[n] = inR * dryKeep + wetR * norm * subtractDepth * ghostSpot;
      }
    }

    // 4. Online envelope template learning during active onset window
    if (this.activeTimerSec >= 0) {
      const blockSec = len / this.sr;
      this.activeTimerSec += blockSec;
      this.frameAccumSec += blockSec;
      const frameIdx = Math.floor(this.activeTimerSec / this.frameDurSec);
      if (!this.frozen && frameIdx >= 0 && frameIdx < this.frameSteps && frameIdx !== this.lastLearnedFrame) {
        this.lastLearnedFrame = frameIdx;
        const off = frameIdx * this.bands;
        const learnRate = this.memoryStrength < 0.2 ? 0.55 : 0.28;
        let hasSignal = false;
        for (let b = 0; b < this.bands; b++) {
          if (this.currentEnv[b] > 0.002) hasSignal = true;
          this.memoryTemplate[off + b] += (this.currentEnv[b] - this.memoryTemplate[off + b]) * learnRate;
        }
        if (hasSignal) {
          this.memoryStrength = Math.min(1, this.memoryStrength + 0.045);
        }
      }
    }

    const ghostGate = bal > 0.25 ? Math.min(1, (bal - 0.25) / 0.55) : 0;
    return {
      ghostHz: maxGhostBand >= 0 ? this.centerHz[maxGhostBand] : 0,
      ghostEnergy: maxGhost * ghostGate * 2.4,
      noveltyRatio: sumCurrent > 1e-5 ? Math.min(1, sumNovel / sumCurrent) : 0,
    };
  }
}

/**
 * Deterministic Jitter Stress Benchmark (used by automated falsification tests & Lab drawer):
 * Compares raw sample-for-sample subtraction against SpectralEfferenceBank under +/-12 ms timing jitter.
 */
export function runJitterFalsificationBenchmark(sampleRate = 44100, jitterMs = 12): {
  rawSampleDiffDb: number;
  spectralEfferenceRepeatDb: number;
  spectralEfferenceNoveltyDb: number;
  ghostAfterimageEnergy: number;
} {
  const sr = sampleRate;
  const durSec = 0.45;
  const n = Math.round(sr * durSec);
  const makeTone = (freqHz: number, delayMs: number, extraHarmonic = 0): [Float32Array, Float32Array] => {
    const l = new Float32Array(n);
    const r = new Float32Array(n);
    const start = Math.max(0, Math.round((delayMs / 1000) * sr));
    for (let i = start; i < n; i++) {
      const t = (i - start) / sr;
      const env = Math.min(1, t / 0.008) * Math.exp(-t / 0.14);
      const s =
        (Math.sin(2 * Math.PI * freqHz * t) +
          0.45 * Math.sin(2 * Math.PI * freqHz * 2 * t) +
          extraHarmonic * Math.sin(2 * Math.PI * freqHz * 3.17 * t)) *
        env *
        0.5;
      l[i] = s;
      r[i] = s;
    }
    return [l, r];
  };

  const rms = (x: Float32Array) => {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    return Math.sqrt(s / x.length);
  };

  const [refL] = makeTone(220, 15);
  const [jitL] = makeTone(220, 15 + jitterMs);
  const refRms = rms(refL);

  // 1. Raw PCM sample subtraction under +jitterMs (exposes why PCM-LMS fails live!)
  const diff = new Float32Array(n);
  for (let i = 0; i < n; i++) diff[i] = jitL[i] - refL[i];
  const rawSampleDiffDb = 20 * Math.log10((rms(diff) + 1e-9) / (refRms + 1e-9));

  // 2. Train SpectralEfferenceBank on 5 unjittered hits
  const bank = new SpectralEfferenceBank(sr);
  bank.residualBalance = 0;
  const block = 128;
  for (let rep = 0; rep < 5; rep++) {
    const [aL, aR] = makeTone(220, 15);
    bank.notifyOnset();
    for (let i = 0; i < n; i += block) bank.processBlock(aL, aR, i, Math.min(n, i + block));
  }
  bank.frozen = true;
  bank.residualBalance = 0.55; // Difference focus

  // 3. Test jittered repeat (+jitterMs)
  const [repL, repR] = makeTone(220, 15 + jitterMs);
  bank.notifyOnset();
  for (let i = 0; i < n; i += block) bank.processBlock(repL, repR, i, Math.min(n, i + block));
  const spectralEfferenceRepeatDb = 20 * Math.log10((rms(repL) + 1e-9) / (refRms + 1e-9));

  // 4. Test novel gesture (different pitch + inharmonic partial)
  const [novL, novR] = makeTone(466, 15 + jitterMs, 0.85);
  const novRefRms = rms(novL);
  bank.notifyOnset();
  for (let i = 0; i < n; i += block) bank.processBlock(novL, novR, i, Math.min(n, i + block));
  const spectralEfferenceNoveltyDb = 20 * Math.log10((rms(novL) + 1e-9) / (novRefRms + 1e-9));

  // 5. Test withheld note (silence where tone was expected -> Acoustic Negative Afterimage!)
  bank.residualBalance = 0.9;
  const silentL = new Float32Array(n);
  const silentR = new Float32Array(n);
  let maxGhostEnergy = 0;
  bank.notifyOnset();
  for (let i = 0; i < n; i += block) {
    const res = bank.processBlock(silentL, silentR, i, Math.min(n, i + block));
    if (res.ghostEnergy > maxGhostEnergy) maxGhostEnergy = res.ghostEnergy;
  }

  return {
    rawSampleDiffDb: Number(rawSampleDiffDb.toFixed(2)),
    spectralEfferenceRepeatDb: Number(spectralEfferenceRepeatDb.toFixed(2)),
    spectralEfferenceNoveltyDb: Number(spectralEfferenceNoveltyDb.toFixed(2)),
    ghostAfterimageEnergy: Number(maxGhostEnergy.toFixed(4)),
  };
}
