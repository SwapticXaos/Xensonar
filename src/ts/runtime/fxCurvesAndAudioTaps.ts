/* TS-MOD-45b: Playfield Loudness/Decay/Hue Curves, Waveshaper Transfer Curves &
 *             Audio Tap Peak/RMS Forensics.
 *
 * Synthesized counterpart to `src/ts/runtime/microtonalGridResolver.ts` (TS-MOD-45a):
 *   - `microtonalGridResolver.ts` owns all microtonal scale grid & keyboard pitch resolution
 *     (`resolveGridStep`, `buildVisibleGridFrequencies`, `buildUnshiftedAnchorKeyPairs`,
 *     `resolveKeyboardNoteFrequency`, `stepGridFrequency`, LRU cache keys).
 *   - This module owns playfield loudness/decay/hue curves, waveshaper transfer curves
 *     (`RP`, `Tx`, `yZ`, `SZ`, `BZ`, `DZ`), PsychedelicSpiral defaults (`bZ`), and
 *     audio tap peak/RMS forensics (`pZ`, `hZ`, `fZ`, `gZ`, `vj`) in
 *     `src/runtime/instrument/01_voice_gradients_and_effects.js` and
 *     `src/runtime/instrument/02_observation_and_sample_storage.js`.
 *
 * Zone: PURE DSP math & forensics (zero DOM, zero WebAudio nodes, zero window.* writes). */

import { clampNum, clampUnit, lerpNum } from '../core/numeric';

/* ============================================================================
 * 1. Playfield Loudness, Voice Decay & Scale Degree Hue (legacy `iZ`, `Ex`, `bj`)
 * ========================================================================== */

export type PlayfieldLoudnessMode = 'none' | 'left_quiet_right_loud' | 'left_loud_right_quiet' | string;
export type VoiceDecayProfile = 'abrupt' | 'linear' | 'bellcurve' | 'exponential' | 'late_falloff' | string;

/** Legacy `iZ` */
export function computePlayfieldLoudnessMultiplier(
  x: number,
  enabled: boolean,
  mode: PlayfieldLoudnessMode,
  playfieldWidth: number,
  smoothstepFn: (t: number) => number
): number {
  if (!enabled || mode === 'none') return 1;
  const shaped = smoothstepFn(clampNum(x / playfieldWidth, 0, 1));
  if (mode === 'left_quiet_right_loud') return lerpNum(0.55, 1.35, shaped);
  if (mode === 'left_loud_right_quiet') return lerpNum(1.35, 0.55, shaped);
  return 1;
}

/** Legacy `Ex` */
export function evaluateVoiceDecayProfile(progress: number, profile: VoiceDecayProfile): number {
  const t = clampNum(progress, 0, 1);
  if (profile === 'abrupt') return 1;
  if (profile === 'linear') return Math.max(0.04, 1 - t);
  if (profile === 'bellcurve') return Math.max(0.02, Math.exp(-Math.pow(t * 3.6, 2)));
  if (profile === 'exponential') return Math.max(0.02, Math.exp(-t * 5.2));
  if (profile === 'late_falloff') {
    return t < 0.65 ? 1 - t * 0.18 : Math.max(0.02, 0.88 - Math.pow((t - 0.65) / 0.35, 1.35));
  }
  return 1;
}

/** Legacy `bj` */
export function mapScaleDegreeToHue(
  tuningId: string,
  degreeIndex: number,
  degreeCount: number
): number | null {
  if (degreeCount <= 0) return 0;
  if (tuningId === 'bp') {
    if (degreeIndex === degreeCount - 1) return null;
    const span = Math.max(1, degreeCount - 1);
    return clampNum(degreeIndex / Math.max(1, span - 1), 0, 1) * 270;
  }
  return clampNum(degreeIndex / Math.max(1, degreeCount - 1), 0, 1) * 270;
}


/* ============================================================================
 * 3. Waveshaper & Wavefolder Transfer Curves (legacy `RP`, `Tx`, `yZ`, `SZ`, `BZ`, `DZ`, `bZ`)
 * ========================================================================== */

/** Legacy `RP`: normalized soft-clipper `tanh(k * x) / tanh(k)` over 2048 samples */
export function makeSoftClipperCurve(drive = 1.6): Float32Array {
  const k = Math.max(1e-4, drive <= 1 ? 1 + drive * 12 : drive);
  const norm = Math.tanh(k);
  const curve = new Float32Array(2048);
  for (let i = 0; i < 2048; i += 1) {
    const x = (i / 2047) * 2 - 1;
    curve[i] = Math.tanh(k * x) / norm;
  }
  return curve;
}

/** Legacy `Tx`: harmonic sine wavefolder curve over 4096 samples */
export function makeHarmonicWavefolderCurve(amount = 0.35): Float32Array {
  const gain = 1.2 + amount * 18;
  const foldDepth = 0.08 + amount * 0.32;
  const foldFreq = 2.2 + amount * 3.8;
  const norm = Math.tanh(gain * (1 + foldDepth));
  const curve = new Float32Array(4096);
  for (let i = 0; i < 4096; i += 1) {
    const x = (i / 4095) * 2 - 1;
    const folded = x + Math.sin(x * Math.PI * foldFreq) * foldDepth;
    curve[i] = clampNum(Math.tanh(gain * folded) / norm, -1, 1);
  }
  return curve;
}

/** Legacy `yZ`: asymmetric cubic-tanh + sine wavefolder for PsychedelicSpiral (`vZ`) */
export function makePsychedelicSpiralCurve(
  drive: number,
  color: number,
  length = 4096
): Float32Array {
  const curve = new Float32Array(length);
  const gain = lerpNum(1.5, 10.5, drive);
  const asymBias = lerpNum(0.02, 0.22, drive);
  const foldMix = lerpNum(0, 0.12, color);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    const biased = x + asymBias * (1 - x * x);
    const sat = Math.tanh(biased * gain + 0.45 * drive * Math.pow(biased, 3));
    const folded = sat + foldMix * Math.sin(sat * Math.PI * (1.4 + drive * 3.8));
    curve[i] = clampNum(folded / (1 + drive * 0.55), -1, 1);
  }
  return curve;
}

/** Legacy `SZ`: gentle `tanh(x * 1.35)` output clipper curve */
export function makeSpiralOutputClipperCurve(length = 2048): Float32Array {
  const curve = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 1.35);
  }
  return curve;
}

/** Legacy `BZ`: clamped cubic smoothstep on [0..1] */
export function smoothstepUnit(value: number): number {
  const t = clampUnit(value);
  return t * t * (3 - 2 * t);
}

/** Legacy `DZ`: `tanh(x * max(0.01, drive))` curve */
export function makeTanhDriveCurve(drive: number, length = 2048): Float32Array {
  const curve = new Float32Array(length);
  const k = Math.max(0.01, drive);
  for (let i = 0; i < length; i += 1) {
    const x = (i / (length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * k);
  }
  return curve;
}

export interface PsychedelicSpiralParams {
  enabled: boolean;
  drive: number;
  color: number;
  motion: number;
  feedback: number;
  bloom: number;
  mix: number;
  stereoWidth: number;
  outputGain: number;
}

/** Legacy `bZ` */
export const DEFAULT_PSYCHEDELIC_SPIRAL_PARAMS: Readonly<PsychedelicSpiralParams> = {
  enabled: true,
  drive: 0.42,
  color: 0.55,
  motion: 0.58,
  feedback: 0.34,
  bloom: 0.48,
  mix: 0.42,
  stereoWidth: 0.78,
  outputGain: 0.92,
};

/* ============================================================================
 * 4. Audio Tap Peak/RMS Forensics (legacy `pZ`, `hZ`, `fZ`, `gZ`, `vj`)
 * ========================================================================== */

export type AudioTapPoint = 'pre_fx' | 'post_fx' | 'monitor';

export interface AudioTapSnapshot {
  tap: AudioTapPoint;
  activeVoices: number;
  timestampSec: number;
  rms: number;
  peak: number;
}

export interface AudioTapStateLike {
  latestTapSnapshots: readonly AudioTapSnapshot[];
  [key: string]: unknown;
}

export interface AudioTapMonitorSummary {
  taps: Record<AudioTapPoint, AudioTapSnapshot | null>;
  diagnosis: string;
  hottestTap: AudioTapPoint | null;
}

/** Legacy `pZ` */
export function analyseTapMeter(
  analyser: { getByteTimeDomainData: (buf: Uint8Array) => void },
  scratch: Uint8Array
): { rms: number; peak: number } {
  analyser.getByteTimeDomainData(scratch);
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < scratch.length; i += 1) {
    const sample = (scratch[i] - 128) / 128;
    sumSq += sample * sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  return { rms: Math.sqrt(sumSq / Math.max(1, scratch.length)), peak };
}

/** Legacy `hZ` */
export function createAudioTapSnapshot(
  tap: AudioTapPoint,
  analyser: { getByteTimeDomainData: (buf: Uint8Array) => void } | null | undefined,
  scratch: Uint8Array | null | undefined,
  timestampSec: number,
  activeVoices: number
): AudioTapSnapshot | null {
  if (!analyser || !scratch) return null;
  const { rms, peak } = analyseTapMeter(analyser, scratch);
  return { tap, activeVoices, timestampSec, rms, peak };
}

/** Legacy `fZ` */
export function pushAudioTapSnapshot<TState extends AudioTapStateLike>(
  state: TState,
  snapshot: AudioTapSnapshot,
  maxSnapshots = 24
): TState {
  return {
    ...state,
    latestTapSnapshots: [...state.latestTapSnapshots, snapshot].slice(-maxSnapshots),
  };
}

/** Legacy `gZ` */
export function latestTapSnapshotsByPoint(
  snapshots: readonly AudioTapSnapshot[]
): Record<AudioTapPoint, AudioTapSnapshot | null> {
  const reversed = [...snapshots].reverse();
  return {
    pre_fx: reversed.find((s) => s.tap === 'pre_fx') ?? null,
    post_fx: reversed.find((s) => s.tap === 'post_fx') ?? null,
    monitor: reversed.find((s) => s.tap === 'monitor') ?? null,
  };
}

/** Legacy `vj` */
export function diagnoseAudioTapBottleneck(state: AudioTapStateLike): AudioTapMonitorSummary {
  const taps = latestTapSnapshotsByPoint(state.latestTapSnapshots);
  const tapKeys: AudioTapPoint[] = ['pre_fx', 'post_fx', 'monitor'];
  const hottestTap =
    tapKeys
      .filter((key) => taps[key])
      .sort((a, b) => (taps[b]?.peak ?? 0) - (taps[a]?.peak ?? 0))[0] ?? null;

  const pre = taps.pre_fx;
  const post = taps.post_fx;
  const mon = taps.monitor;

  let diagnosis = 'No clear bottleneck visible.';
  if (pre && post && mon) {
    if (mon.peak > post.peak + 0.06 || mon.rms > post.rms + 0.04) {
      diagnosis = 'Monitor is less stable than Post-FX. This points to the output stage or monitoring.';
    } else if (post.peak > pre.peak + 0.06 || post.rms > pre.rms + 0.04) {
      diagnosis = 'Post-FX is less stable than Pre-FX. This points to the limiter, clipping, or master stage.';
    } else if (pre.peak > 0.92 || (pre.activeVoices >= 4 && pre.rms > 0.18)) {
      diagnosis =
        'Heavy load is already present before FX. Likely event bursts or voice churn rather than purely a final-stage problem.';
    }
  }
  return { taps, diagnosis, hottestTap };
}
