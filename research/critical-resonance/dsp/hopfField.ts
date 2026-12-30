/**
 * Pillar 1: Sethares-Roughness-Coupled Hopf Modal Field (`hopfField.ts`)
 *
 * Continuous Audiorate Stuart-Landau / Hopf modal oscillator bank:
 *   dz_k / dt = (mu_k + i*omega_k) * z_k - beta * |z_k|^2 * z_k
 *               + sum_{j != k} kappa_{kj} * Phi_ERB(omega_k, omega_j) * z_j + u_k(t)
 *
 * Properties:
 *   - 100% sample-rate invariant (uses exact exponential rotation exp(i*omega*dt) and
 *     analytic Landau amplitude integration — unconditionally stable at 44.1 / 48 / 96 kHz).
 *   - Single continuous Agency axis A in [0..1]:
 *       0.00..0.35 (Color / Subcritical): shapes damping/Q of existing energy only (zero autonomous notes).
 *       0.35..0.75 (Sympathy / Critical): active cochlea nonlinear amplification & consonant mode-locking.
 *       0.75..1.00 (Voice / Supercritical): predicted/coupled modes smoothly cross mu > 0 into self-limiting sustain.
 *   - Honest falsification toggle (`nonlinear: false`): reduces to an exact linear modal bank with
 *     matched soft-limiting so nonlinear mode-locking & roughness bifurcation can be verified A/B.
 */

import { signedPsychoacousticAffinity } from './tunings';

export const MODAL_VOICE_COUNT = 6;
export const MODES_PER_VOICE = 6;
export const TOTAL_MODES = MODAL_VOICE_COUNT * MODES_PER_VOICE; // 36 complex Hopf oscillators

export interface HopfFieldParams {
  /** Single continuous Agency parameter [0..1]: Color (0..0.35) -> Sympathy (0.35..0.75) -> Voice (0.75..1.0). */
  agency: number;
  /** Sethares psychoacoustic nonlinear coupling strength [0..1]. */
  coupling: number;
  /** Inharmonicity / string-plate stiffness B [0..1] (0 = pure harmonic, 1 = glassy/gong). */
  stiffness: number;
  /** Base decay time constant in seconds [0.25..6.0]. */
  decaySec: number;
  /** Material brightness / excitation tilt [0..1]. */
  brightness: number;
  /** Stereo spread [0..1]. */
  spread: number;
  /** Honest falsification switch: true = Hopf+Sethares nonlinear field, false = linear baseline. */
  nonlinear: boolean;
}

export const DEFAULT_HOPF_PARAMS: HopfFieldParams = {
  agency: 0.56,
  coupling: 0.62,
  stiffness: 0.14,
  decaySec: 2.4,
  brightness: 0.55,
  spread: 0.72,
  nonlinear: true,
};

export interface ModalVoiceTelemetry {
  readonly hz: number;
  readonly energy: number;
  readonly roughness: number;
  readonly lockScore: number;
  readonly mu: number;
  readonly ghostBias: number;
}

export interface HopfTelemetrySnapshot {
  readonly voices: readonly ModalVoiceTelemetry[];
  readonly totalEnergy: number;
  readonly globalRoughness: number;
  readonly globalLock: number;
  readonly maxMu: number;
  readonly agencyZone: 'color' | 'sympathy' | 'voice';
}

export class HopfModalField {
  readonly sr: number;
  readonly dt: number;

  // Per-voice pitch and pan state
  readonly voiceHz = new Float64Array(MODAL_VOICE_COUNT);
  readonly voicePanL = new Float64Array(MODAL_VOICE_COUNT);
  readonly voicePanR = new Float64Array(MODAL_VOICE_COUNT);
  readonly voiceGhostBias = new Float64Array(MODAL_VOICE_COUNT);
  readonly voiceAge = new Float64Array(MODAL_VOICE_COUNT);
  readonly voiceRoughness = new Float64Array(MODAL_VOICE_COUNT);
  readonly voiceLock = new Float64Array(MODAL_VOICE_COUNT);
  private nextVoiceCursor = 0;

  // Per-mode complex Hopf oscillator state (re + i*im)
  readonly re = new Float64Array(TOTAL_MODES);
  readonly im = new Float64Array(TOTAL_MODES);
  readonly freqHz = new Float64Array(TOTAL_MODES);
  readonly cosW = new Float64Array(TOTAL_MODES);
  readonly sinW = new Float64Array(TOTAL_MODES);
  readonly baseDamp = new Float64Array(TOTAL_MODES);
  readonly effectiveMu = new Float64Array(TOTAL_MODES);
  readonly modeGain = new Float64Array(TOTAL_MODES);

  // Pairwise psychoacoustic coupling weights between voices (recomputed on pitch/stiffness change)
  private readonly voicePairRough = new Float64Array(MODAL_VOICE_COUNT * MODAL_VOICE_COUNT);
  private readonly voicePairLock = new Float64Array(MODAL_VOICE_COUNT * MODAL_VOICE_COUNT);
  private couplingDirty = true;

  // Control-rate buffer for smooth parameter updates
  params: HopfFieldParams;
  private lastStiffness = -1;
  private lastDecay = -1;
  private controlCountdown = 0;
  private readonly controlBlock: number;

  // Gentle DC-blocker state per stereo channel
  private dcX1L = 0;
  private dcY1L = 0;
  private dcX1R = 0;
  private dcY1R = 0;

  constructor(sampleRate: number, initialParams: Partial<HopfFieldParams> = {}) {
    this.sr = Math.max(8000, sampleRate);
    this.dt = 1 / this.sr;
    this.controlBlock = Math.max(16, Math.round(this.sr / 750)); // ~1.33 ms control rate, sample-rate invariant
    this.params = { ...DEFAULT_HOPF_PARAMS, ...initialParams };

    // Default open resonant chord (7-limit harmonic partials of A2 = 110 Hz)
    const initHz = [110, 165, 220, 275, 330, 385];
    for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
      this.voiceHz[v] = initHz[v];
      const pan = ((v / (MODAL_VOICE_COUNT - 1)) * 2 - 1) * 0.72;
      this.voicePanL[v] = Math.cos(((pan + 1) * Math.PI) / 4);
      this.voicePanR[v] = Math.sin(((pan + 1) * Math.PI) / 4);
    }
    this.rebuildModalFrequencies();
    this.rebuildCouplingMatrix();
  }

  setParams(patch: Partial<HopfFieldParams>): void {
    this.params = { ...this.params, ...patch };
    if (
      Math.abs(this.params.stiffness - this.lastStiffness) > 1e-6 ||
      Math.abs(this.params.decaySec - this.lastDecay) > 1e-6
    ) {
      this.rebuildModalFrequencies();
      this.couplingDirty = true;
    }
  }

  /**
   * Excites or bows a pitch on the continuous log-frequency field.
   * Reuses a voice already close in pitch (within 18 cents) so legato glides & repeated notes
   * smoothly accumulate energy instead of cutting each other off.
   */
  excite(hz: number, force: number, brightness = this.params.brightness, pan = 0, bowed = false): number {
    if (!Number.isFinite(hz) || hz < 28 || hz > this.sr * 0.42) return -1;
    const clampedForce = Math.max(0.01, Math.min(1.5, force));

    // 1. Find existing voice within 18 cents, else lowest-energy / oldest voice
    let target = -1;
    const targetLog = Math.log2(hz);
    for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
      if (Math.abs(Math.log2(Math.max(20, this.voiceHz[v])) - targetLog) * 1200 < 18) {
        target = v;
        break;
      }
    }
    if (target < 0) {
      let lowestScore = Infinity;
      for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
        const e = this.getVoiceEnergy(v);
        const score = e + (v === this.nextVoiceCursor ? -0.02 : 0);
        if (score < lowestScore) {
          lowestScore = score;
          target = v;
        }
      }
      this.nextVoiceCursor = (target + 1) % MODAL_VOICE_COUNT;
    }

    const pitchChanged = Math.abs(this.voiceHz[target] - hz) > 0.15;
    this.voiceHz[target] = hz;
    this.voiceAge[target] = 0;
    const p = Math.max(-1, Math.min(1, pan)) * this.params.spread;
    this.voicePanL[target] = Math.cos(((p + 1) * Math.PI) / 4);
    this.voicePanR[target] = Math.sin(((p + 1) * Math.PI) / 4);

    if (pitchChanged) {
      this.rebuildVoiceModes(target);
      this.couplingDirty = true;
    }

    // Smooth excitation into each partial: bowed adds gentle continuous energy, plucked strikes crisp harmonics
    const base = target * MODES_PER_VOICE;
    const bright = Math.max(0, Math.min(1, brightness));
    const scale = bowed ? clampedForce * 0.085 : clampedForce * 0.36;
    for (let m = 0; m < MODES_PER_VOICE; m++) {
      const k = base + m;
      const tilt = Math.pow(m + 1, -(1.35 - bright * 0.95));
      const strikePos = Math.sin((Math.PI * (m + 1)) * (0.14 + bright * 0.32));
      const amp = scale * tilt * (0.35 + 0.65 * Math.abs(strikePos)) * this.modeGain[k];
      // Phase-coherent additive drive aligned with current quadrature when bowed (prevents destructive stroboscopy!)
      const mag = Math.hypot(this.re[k], this.im[k]);
      if (bowed && mag > 1e-5) {
        this.re[k] += (this.re[k] / mag) * amp;
        this.im[k] += (this.im[k] / mag) * amp;
      } else {
        this.re[k] += amp;
      }
    }
    return target;
  }

  /**
   * Injects a predicted / withheld Acoustic Ghost Afterimage bias onto a target frequency.
   * In Color mode, only nudges Q; in Sympathy/Voice mode, primes the Hopf threshold mu_k so
   * the ghost tone shimmers into audibility without harsh note-on transients!
   */
  applyGhostBias(targetHz: number, strength: number, exciteEnergy = 0): void {
    if (!Number.isFinite(targetHz) || targetHz < 30 || targetHz > this.sr * 0.4) return;
    const clamped = Math.max(0, Math.min(1, strength));
    let target = -1;
    let bestDist = Infinity;
    const targetLog = Math.log2(targetHz);
    for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
      const d = Math.abs(Math.log2(Math.max(20, this.voiceHz[v])) - targetLog);
      if (d < bestDist) {
        bestDist = d;
        target = v;
      }
    }
    // If no voice is within 60 cents, allocate the quietest voice to hold the ghost resonance
    if (bestDist * 1200 > 60) {
      let minE = Infinity;
      for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
        const e = this.getVoiceEnergy(v);
        if (e < minE) {
          minE = e;
          target = v;
        }
      }
      this.voiceHz[target] = targetHz;
      this.rebuildVoiceModes(target);
      this.couplingDirty = true;
    }

    this.voiceGhostBias[target] = Math.max(this.voiceGhostBias[target], clamped);
    if (exciteEnergy > 1e-4) {
      const base = target * MODES_PER_VOICE;
      for (let m = 0; m < MODES_PER_VOICE; m++) {
        const k = base + m;
        const weight = 1 / Math.pow(m + 1, 1.15);
        const mag = Math.hypot(this.re[k], this.im[k]);
        const delta = exciteEnergy * weight * 0.14 * this.modeGain[k];
        if (mag > 1e-5) {
          this.re[k] += (this.re[k] / mag) * delta;
          this.im[k] += (this.im[k] / mag) * delta;
        } else {
          // Soft quadrature seed avoids click
          this.im[k] += delta;
        }
      }
    }
  }

  /** Smoothly glides a specific voice to a new pitch (for expressive continuous bowing). */
  glideVoice(voiceIndex: number, hz: number): void {
    if (voiceIndex < 0 || voiceIndex >= MODAL_VOICE_COUNT) return;
    if (!Number.isFinite(hz) || hz < 28 || hz > this.sr * 0.42) return;
    this.voiceHz[voiceIndex] = this.voiceHz[voiceIndex] * 0.72 + hz * 0.28;
    this.rebuildVoiceModes(voiceIndex);
    this.couplingDirty = true;
  }

  clearAll(): void {
    this.re.fill(0);
    this.im.fill(0);
    this.voiceGhostBias.fill(0);
    this.dcX1L = this.dcY1L = this.dcX1R = this.dcY1R = 0;
  }

  getVoiceEnergy(v: number): number {
    const base = v * MODES_PER_VOICE;
    let sum = 0;
    for (let m = 0; m < MODES_PER_VOICE; m++) {
      const k = base + m;
      sum += this.re[k] * this.re[k] + this.im[k] * this.im[k];
    }
    return sum;
  }

  private rebuildModalFrequencies(): void {
    this.lastStiffness = this.params.stiffness;
    this.lastDecay = this.params.decaySec;
    for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
      this.rebuildVoiceModes(v);
    }
  }

  private rebuildVoiceModes(v: number): void {
    const f0 = Math.max(28, this.voiceHz[v]);
    // Stiffness B maps [0..1] -> [0..0.032] (realistic piano wire -> glassy/bell inharmonicity)
    const B = this.params.stiffness * this.params.stiffness * 0.034;
    const decay = Math.max(0.25, Math.min(8, this.params.decaySec));
    const base = v * MODES_PER_VOICE;
    for (let m = 0; m < MODES_PER_VOICE; m++) {
      const n = m + 1;
      const k = base + m;
      const f = f0 * n * Math.sqrt((1 + B * n * n) / (1 + B));
      this.freqHz[k] = f;
      const w = (2 * Math.PI * f) / this.sr;
      this.cosW[k] = Math.cos(w);
      this.sinW[k] = Math.sin(w);
      // Natural frequency-dependent acoustic damping (higher partials decay faster)
      const modeDecaySec = decay / (1 + 0.14 * m * m);
      // Exponential amplitude decay rate (negative mu baseline in rad/sec equivalent)
      this.baseDamp[k] = -Math.log(1000) / modeDecaySec;
      // Anti-alias taper near Nyquist
      const nyqRatio = f / this.sr;
      const aa = Math.max(0, Math.min(1, (0.44 - nyqRatio) / 0.06));
      this.modeGain[k] = aa / Math.pow(n, 0.45);
    }
  }

  private rebuildCouplingMatrix(): void {
    this.couplingDirty = false;
    this.voicePairRough.fill(0);
    this.voicePairLock.fill(0);
    for (let i = 0; i < MODAL_VOICE_COUNT; i++) {
      const bi = i * MODES_PER_VOICE;
      for (let j = i + 1; j < MODAL_VOICE_COUNT; j++) {
        const bj = j * MODES_PER_VOICE;
        let roughSum = 0;
        let lockSum = 0;
        let wSum = 0;
        for (let mi = 0; mi < 4; mi++) {
          const fi = this.freqHz[bi + mi];
          for (let mj = 0; mj < 4; mj++) {
            const fj = this.freqHz[bj + mj];
            const w = 1 / ((mi + 1) * (mj + 1));
            const { roughness, lockAffinity } = signedPsychoacousticAffinity(fi, fj);
            roughSum += w * roughness;
            lockSum += w * lockAffinity;
            wSum += w;
          }
        }
        const r = wSum > 0 ? Math.min(1, (roughSum / wSum) * 2.8) : 0;
        const l = wSum > 0 ? Math.min(1, (lockSum / wSum) * 2.4) : 0;
        this.voicePairRough[i * MODAL_VOICE_COUNT + j] = r;
        this.voicePairRough[j * MODAL_VOICE_COUNT + i] = r;
        this.voicePairLock[i * MODAL_VOICE_COUNT + j] = l;
        this.voicePairLock[j * MODAL_VOICE_COUNT + i] = l;
      }
    }
  }

  /** Updates control-rate Hopf bifurcation parameters mu_k from Agency, Sethares coupling & Ghost biases. */
  private updateControlState(blockDt: number): void {
    if (this.couplingDirty) this.rebuildCouplingMatrix();

    const { agency, coupling, nonlinear } = this.params;
    const voiceSens = new Float64Array(MODAL_VOICE_COUNT);
    for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
      const amp = Math.sqrt(this.getVoiceEnergy(v));
      // Compressive cochlear sensitivity: audible tails retain sympathetic Q-boost while silent voices drop to 0
      voiceSens[v] = amp > 3e-4 ? Math.tanh(amp * 7.5) : 0;
      this.voiceAge[v] += blockDt;
      // Smoothly decay ghost bias over ~1.4 s unless refreshed
      this.voiceGhostBias[v] *= Math.exp(-blockDt / 1.4);
    }

    for (let i = 0; i < MODAL_VOICE_COUNT; i++) {
      const si = voiceSens[i];
      let roughLoad = 0;
      let lockLoad = 0;
      for (let j = 0; j < MODAL_VOICE_COUNT; j++) {
        if (i === j) continue;
        const sj = voiceSens[j];
        if (sj < 1e-4) continue;
        // Acoustic roughness requires BOTH voices to be sounding (silent voices never leak roughness!)
        roughLoad += si * sj * this.voicePairRough[i * MODAL_VOICE_COUNT + j];
        // Sympathetic mode-locking can also prime a quiet consonant resonator from an active voice
        lockLoad += sj * this.voicePairLock[i * MODAL_VOICE_COUNT + j];
      }
      this.voiceRoughness[i] = Math.min(1, roughLoad);
      this.voiceLock[i] = Math.min(1, lockLoad * (0.25 + 0.75 * si));

      const base = i * MODES_PER_VOICE;
      const ghost = this.voiceGhostBias[i];
      for (let m = 0; m < MODES_PER_VOICE; m++) {
        const k = base + m;
        const damp = this.baseDamp[k]; // negative
        if (!nonlinear) {
          // Honest Linear Baseline: fixed natural damping, zero Hopf criticality or roughness feedback
          this.effectiveMu[k] = damp;
          continue;
        }

        // Agency A in [0..1] maps continuously from subcritical -> critical -> supercritical
        // Color (0..0.35): gentle timbral Q-shaping only (strictly subcritical -> always decays)
        // Sympathy (0.35..0.75): active cochlear Q-boost pulls consonant/ghost modes close to mu -> 0^-
        // Voice (0.75..1.0): strongly locked or ghost-biased lower modes smoothly cross mu > 0
        const colorFactor = Math.min(1, agency / 0.35);
        const sympathyFactor = Math.max(0, Math.min(1, (agency - 0.35) / 0.4));
        const voiceFactor = Math.max(0, Math.min(1, (agency - 0.75) / 0.25));

        const partialWeight = 1 / (1 + 0.5 * m);
        const lockLift =
          coupling * lockLoad * (0.18 * colorFactor + 0.74 * sympathyFactor) * partialWeight;
        const roughColor =
          coupling * roughLoad * (m === 0 ? -0.22 : 0.38 * (1 / (1 + 0.25 * m))) * (0.4 + 0.6 * agency);
        const ghostLift = ghost * (0.25 * colorFactor + 0.7 * sympathyFactor) * partialWeight;

        const minDecayFrac = 0.48 - 0.41 * sympathyFactor; // Color stays <= 0.48*damp; Sympathy reaches 0.07*damp!
        let mu = damp * Math.max(minDecayFrac, 1 - (lockLift + ghostLift + Math.max(0, roughColor)));
        if (roughColor < 0) mu += damp * Math.abs(roughColor);

        // Supercritical crossing ONLY when agency > 0.75 and mode has lock or ghost support
        if (voiceFactor > 0 && m < 3) {
          const support = Math.min(1, lockLoad * 0.8 + ghost * 1.15);
          const superDrive = voiceFactor * support * (1.85 / (1 + m)) * Math.max(0.15, coupling);
          mu += superDrive;
        }

        // Strict safety ceiling on mu (keeps supercritical amplitude musical, never harsh)
        this.effectiveMu[k] = Math.min(2.6, mu);
      }
    }
  }

  /**
   * Renders stereo audio samples into outL / outR.
   * Uses analytic Stuart-Landau radial update + exact rotation: 100% sample-rate invariant and NaN-free.
   */
  render(outL: Float32Array, outR: Float32Array, from = 0, to = outL.length): void {
    const { coupling, nonlinear } = this.params;
    const dt = this.dt;
    // Cubic Landau saturation coefficient beta (higher partials saturate tighter for velvety overtones)
    const betaBase = 11.5;

    for (let n = from; n < to; n++) {
      if (this.controlCountdown <= 0) {
        this.updateControlState(this.controlBlock * dt);
        this.controlCountdown = this.controlBlock;
      }
      this.controlCountdown--;

      let sumL = 0;
      let sumR = 0;

      // Pre-compute per-voice fundamental quadrature for cross-voice Sethares nonlinear coupling
      let v0Re0 = 0;
      let v0Im0 = 0;
      if (nonlinear && coupling > 0.005) {
        for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
          v0Re0 += this.re[v * MODES_PER_VOICE];
          v0Im0 += this.im[v * MODES_PER_VOICE];
        }
      }

      for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
        const base = v * MODES_PER_VOICE;
        const roughV = this.voiceRoughness[v];
        const lockV = this.voiceLock[v];
        let voiceSig = 0;

        for (let m = 0; m < MODES_PER_VOICE; m++) {
          const k = base + m;
          let x = this.re[k];
          let y = this.im[k];
          const r2 = x * x + y * y;
          if (r2 < 1e-18 && this.effectiveMu[k] <= 0) continue;

          // 1. Exact frequency rotation (plus audible nonlinear pitch-glide under Sethares roughness!)
          let c = this.cosW[k];
          let s = this.sinW[k];
          if (nonlinear && coupling > 0.01 && roughV > 0.05) {
            // Roughness-driven cubic frequency detuning (authentic acoustic gong / plate pitch bend!)
            const detuneRad = coupling * roughV * r2 * 95.0 * dt * (m % 2 === 0 ? 1 : -1);
            const nc = c - s * detuneRad;
            const ns = s + c * detuneRad;
            c = nc;
            s = ns;
          }

          let rx = x * c - y * s;
          let ry = x * s + y * c;

          // 2. Analytic Stuart-Landau radial dynamics: dr/dt = mu*r - beta*r^3
          const mu = this.effectiveMu[k];
          if (nonlinear) {
            const beta = betaBase * (1 + 0.45 * m);
            // Implicit Euler radial factor: unconditionally stable for all mu, beta > 0, dt > 0
            const growth = Math.exp(mu * dt);
            const sat = 1 / Math.sqrt(1 + 2 * beta * dt * r2 * growth * growth);
            const radial = growth * sat;
            rx *= radial;
            ry *= radial;

            // 3. Cross-voice roughness/consonance nonlinear energy exchange (Audiorate!)
            if (coupling > 0.01 && m < 3) {
              const otherRe = v0Re0 - this.re[base];
              const otherIm = v0Im0 - this.im[base];
              // Consonant lock transfers smooth sympathetic energy; roughness injects audible AM/FM shimmer
              const lockTransfer = (lockV * coupling * 2.8 * dt) / (1 + m);
              const roughMod = roughV * coupling * 18.0 * dt * (m === 0 ? 0.35 : 0.9);
              rx += otherRe * lockTransfer - ry * otherRe * roughMod;
              ry += otherIm * lockTransfer + rx * otherIm * roughMod;
            }
          } else {
            // Linear baseline: exact exponential decay only
            const decayFactor = Math.exp(mu * dt);
            rx *= decayFactor;
            ry *= decayFactor;
          }

          // Hard NaN / denormal safety
          if (!Number.isFinite(rx) || !Number.isFinite(ry)) {
            rx = 0;
            ry = 0;
          } else if (rx * rx + ry * ry < 1e-22 && mu <= 0) {
            rx = 0;
            ry = 0;
          }

          this.re[k] = rx;
          this.im[k] = ry;
          voiceSig += ry * this.modeGain[k];
        }

        sumL += voiceSig * this.voicePanL[v];
        sumR += voiceSig * this.voicePanR[v];
      }

      // DC blocker + velvety soft-clipper (identical headroom for nonlinear & linear A/B fairness)
      const dcL = sumL - this.dcX1L + 0.9965 * this.dcY1L;
      this.dcX1L = sumL;
      this.dcY1L = dcL;
      const dcR = sumR - this.dcX1R + 0.9965 * this.dcY1R;
      this.dcX1R = sumR;
      this.dcY1R = dcR;

      outL[n] = Math.tanh(dcL * 0.55) * 0.92;
      outR[n] = Math.tanh(dcR * 0.55) * 0.92;
    }
  }

  getTelemetry(): HopfTelemetrySnapshot {
    const voices: ModalVoiceTelemetry[] = [];
    let totalEnergy = 0;
    let globalRoughness = 0;
    let globalLock = 0;
    let maxMu = -Infinity;

    for (let v = 0; v < MODAL_VOICE_COUNT; v++) {
      const energy = this.getVoiceEnergy(v);
      const mu = this.effectiveMu[v * MODES_PER_VOICE];
      totalEnergy += energy;
      globalRoughness = Math.max(globalRoughness, this.voiceRoughness[v]);
      globalLock = Math.max(globalLock, this.voiceLock[v]);
      if (mu > maxMu) maxMu = mu;
      voices.push({
        hz: this.voiceHz[v],
        energy,
        roughness: this.voiceRoughness[v],
        lockScore: this.voiceLock[v],
        mu,
        ghostBias: this.voiceGhostBias[v],
      });
    }

    const agencyZone: HopfTelemetrySnapshot['agencyZone'] =
      this.params.agency < 0.35 ? 'color' : this.params.agency < 0.75 ? 'sympathy' : 'voice';

    return {
      voices,
      totalEnergy,
      globalRoughness,
      globalLock,
      maxMu: Number.isFinite(maxMu) ? maxMu : -1,
      agencyZone,
    };
  }
}
