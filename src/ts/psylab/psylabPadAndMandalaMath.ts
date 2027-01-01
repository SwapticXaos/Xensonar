/**
 * Psychedelic Lab — Pure Mandala, Pad Geometry, Pitch Readout & Patch Morph/Mutate Math
 *
 * Extracted from `src/post-oct/034b-xen-room-psylab-ui.js`.
 * Zero DOM, zero Canvas2D, zero WebAudio, zero `any`.
 */

import {
  psyParamFromUnit,
  psyParamToUnit,
  type PsyParamDef,
} from './psylabPatchAndParamMath';

export interface MandalaQualityLevel {
  readonly arms: number;
  readonly step: number;
  readonly petals: number;
  readonly every: number;
}

export interface MandalaWatchState {
  level: number;
  dt: number;
  changed: number;
  upAt: number;
  holdUp: number;
}

export interface PsyPadGeometry {
  readonly piano: boolean;
  readonly flip: boolean;
  readonly log: boolean;
  readonly ext: number;
  readonly len: number;
  readonly min: number;
  readonly max: number;
  yOf(freqHz: number): number;
  freqOf(y: number): number;
}

export interface PadPoint {
  readonly x: number;
  readonly y: number;
}

export interface PadRectLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface GridSnapRowLike {
  readonly freq: number;
  readonly manualMuted?: boolean;
  readonly modeMuted?: boolean;
}

export interface PadTargetResult {
  readonly y: number;
  readonly freq: number;
}

export interface KeyLabelLine {
  readonly y: number;
  readonly hz: number;
  readonly cap: string;
}

export interface JiRatioEntryLike {
  readonly cents: number;
  readonly label: string;
}

export interface MutatePatchResult {
  readonly params: number[];
  readonly moved: number;
}

export const MANDALA_QUALITY_LEVELS: readonly MandalaQualityLevel[] = Object.freeze([
  Object.freeze({ arms: 4, step: 16, petals: 24, every: 2 }),
  Object.freeze({ arms: 6, step: 8, petals: 48, every: 1 }),
  Object.freeze({ arms: 6, step: 4, petals: 72, every: 1 }),
  Object.freeze({ arms: 12, step: 4, petals: 96, every: 1 }),
]);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Updates smoothed mandala petal amplitudes in place from an FFT byte spectrum on a warped log-like axis.
 */
export function updateMandalaPetals(
  spec: Uint8Array,
  outPetals: Float32Array,
  petalCount: number
): void {
  const bins = spec.length;
  if (!bins || petalCount <= 0) return;
  const maxBin = bins - 1;
  for (let j = 0; j <= petalCount; j++) {
    const pos = 1 + Math.pow(j / petalCount, 1.7) * (bins * 0.62);
    const i0 = pos | 0;
    const fr = pos - i0;
    const s0 = i0 <= maxBin ? spec[i0] : spec[maxBin];
    const s1 = i0 + 1 <= maxBin ? spec[i0 + 1] : spec[maxBin];
    const v = (s0 * (1 - fr) + s1 * fr) / 255;
    outPetals[j] += (v - outPetals[j]) * 0.18;
  }
}

/**
 * Advances the mandala frame-rate hysteresis watchdog in place and returns whether the quality tier changed.
 */
export function stepMandalaQuality(
  state: MandalaWatchState,
  dtMs: number,
  nowMs: number,
  maxLevel = MANDALA_QUALITY_LEVELS.length - 1
): boolean {
  state.dt += (dtMs - state.dt) * 0.08;
  const since = nowMs - state.changed;
  if (state.dt > 27 && state.level > 0 && since > 1200) {
    state.level -= 1;
    state.changed = nowMs;
    if (nowMs - state.upAt < 8000) state.holdUp = nowMs + 30000;
    return true;
  }
  if (state.dt < 17.5 && state.level < maxLevel && since > 4000 && nowMs > state.holdUp) {
    state.level += 1;
    state.changed = nowMs;
    state.upAt = nowMs;
    return true;
  }
  return false;
}

/**
 * Builds the linear/logarithmic pitch-space coordinate mapper for Live (vertical) or Piano (horizontal) views.
 */
export function createPadGeometry(
  orient: string,
  flip: boolean,
  log: boolean,
  minHz: number,
  maxHz: number,
  padW = 1100,
  padH = 580
): PsyPadGeometry {
  const piano = orient === 'piano';
  const ext = piano ? padW : padH;
  const len = piano ? padH : padW;
  const span = maxHz - minHz;
  const lspan = Math.log(maxHz / minHz);
  const flipFlag = !!flip;
  const logFlag = !!log;
  return {
    piano,
    flip: flipFlag,
    log: logFlag,
    ext,
    len,
    min: minHz,
    max: maxHz,
    yOf(f: number): number {
      const t = logFlag ? Math.log(Math.max(f, minHz * 0.01) / minHz) / lspan : (f - minHz) / span;
      const y = (flipFlag ? t : 1 - t) * ext;
      return y < 0 ? 0 : y > ext ? ext : y;
    },
    freqOf(y: number): number {
      const c = y < 0 ? 0 : y > ext ? ext : y;
      const t = flipFlag ? c / ext : 1 - c / ext;
      return logFlag ? minHz * Math.pow(maxHz / minHz, t) : minHz + t * span;
    },
  };
}

/**
 * Transforms client pointer coordinates into pad layer coordinates (rotating 90° in Piano view).
 */
export function clientPointToPadLocal(
  clientX: number,
  clientY: number,
  rect: PadRectLike,
  piano: boolean,
  padW = 1100,
  padH = 580
): PadPoint {
  const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * padW;
  const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * padH;
  return piano ? { x: sy, y: padW - sx } : { x: sx, y: sy };
}

/**
 * Resolves the ball's target `(y, freq)` — snapping to the nearest eligible grid line when Snap is enabled.
 */
export function resolvePadTarget(
  lockCursorToGrid: boolean,
  cursorSnapAll: boolean,
  rows: readonly GridSnapRowLike[],
  y: number,
  geo: Pick<PsyPadGeometry, 'yOf' | 'freqOf'>
): PadTargetResult {
  if (lockCursorToGrid && rows.length) {
    let best: GridSnapRowLike | null = null;
    let bestDist = Infinity;
    for (const row of rows) {
      if (!Number.isFinite(row.freq) || (!cursorSnapAll && (row.manualMuted || row.modeMuted))) {
        continue;
      }
      const d = Math.abs(geo.yOf(row.freq) - y);
      if (d < bestDist) {
        bestDist = d;
        best = row;
      }
    }
    if (best) return { y: geo.yOf(best.freq), freq: best.freq };
  }
  return { y, freq: geo.freqOf(y) };
}

/**
 * Computes normalized 0..1 free-axis intensity (left→right in Live view, bottom→top in Piano view).
 */
export function computePadIntensity(piano: boolean, len: number, x: number): number {
  return clamp(piano ? 1 - x / len : x / len, 0, 1);
}

/**
 * Sorts keycap label rows top-to-bottom and drops overlapping entries closer than `minGapPx`.
 */
export function declutterKeyLabelLines(
  lines: readonly KeyLabelLine[],
  minGapPx = 9.5
): KeyLabelLine[] {
  const sorted = [...lines].sort((a, b) => a.y - b.y);
  const kept: KeyLabelLine[] = [];
  let lastY = -99;
  for (const entry of sorted) {
    if (entry.y - lastY < minGapPx) continue;
    kept.push(entry);
    lastY = entry.y;
  }
  return kept;
}

/**
 * Updates a rolling 6-tap tempo buffer (resetting after a 2000 ms pause) and returns rounded BPM or `null`.
 */
export function stepTapTempoWindow(tapTimes: number[], nowMs: number): number | null {
  if (tapTimes.length && nowMs - tapTimes[tapTimes.length - 1] > 2000) tapTimes.length = 0;
  tapTimes.push(nowMs);
  if (tapTimes.length > 6) tapTimes.shift();
  if (tapTimes.length < 2) return null;
  const avgMs = (tapTimes[tapTimes.length - 1] - tapTimes[0]) / (tapTimes.length - 1);
  if (!(avgMs > 0)) return null;
  return Math.round((60000 / avgMs) * 10) / 10;
}

/**
 * Formats the live pitch readout (`"<Hz> Hz [· <ratio>] · <±cents> ct<extra>"`) for any microtonal grid.
 */
export function formatPsyLabPitchReadout(
  hz: number,
  baseHz: number,
  periodCents: number | null | undefined,
  tuningId: string | null | undefined,
  jiEntries: readonly JiRatioEntryLike[] | null | undefined,
  stepRatios: Readonly<Record<string, string>> | null | undefined,
  extra = ''
): string {
  if (!(hz > 0)) return '';
  const ref = baseHz > 0 ? baseHz : 440;
  const ct = 1200 * Math.log2(hz / ref);
  let rTxt = '';
  if (tuningId) {
    const per = periodCents && periodCents > 0 ? periodCents : 1200;
    const f = ((ct % per) + per) % per;
    const near = f > per - 1.5 ? 0 : f;
    if (near < 1.5) {
      rTxt = ' \u00B7 1/1';
    } else if (tuningId === 'ji' && jiEntries) {
      const hit = jiEntries.find((x) => Math.abs(x.cents - near) <= 1.5);
      if (hit && hit.label !== 'Root') rTxt = ' \u00B7 ' + hit.label;
    } else if (stepRatios) {
      let best: string | null = null;
      let bd = 1.5;
      for (const [k, v] of Object.entries(stepRatios)) {
        const d = Math.abs(Number(k) - near);
        if (d <= bd) {
          bd = d;
          best = v;
        }
      }
      if (best) rTxt = ' \u00B7 ' + best;
    }
  }
  return hz.toFixed(2) + ' Hz' + rTxt + ' \u00B7 ' + (ct >= 0 ? '+' : '') + ct.toFixed(0) + ' ct' + extra;
}

/**
 * Computes the quantized backing-store supersampling scale (`1`, `1.25`, or `1.5`) for the PsyLab pad canvas.
 */
export function computePadBackingScale(
  cachedW: number,
  devicePixelRatio: number,
  padW = 1100
): number {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const raw = Math.round((((cachedW || padW) * dpr) / padW) * 4) / 4;
  return clamp(raw, 1, 1.5);
}

/**
 * Resolves the note frequencies rendered during an offline PsyLab bounce (up to 6 latched notes or base root).
 */
export function computePsyLabBounceNotes(
  latchedCentsKeys: Iterable<number>,
  fallbackBaseHz: number,
  octShift: number
): number[] {
  const out: number[] = [];
  for (const key of latchedCentsKeys) {
    out.push(Math.pow(2, key / 1200));
    if (out.length >= 6) return out;
  }
  return [(fallbackBaseHz > 0 ? fallbackBaseHz : 220) * Math.pow(2, octShift - 1)];
}

/**
 * Mutates unlocked, non-hidden, non-level PsyLab parameters in perceptual unit space and caps delay feedback at 0.95.
 */
export function computeMutatedPatchParams(
  currentParams: readonly number[],
  paramSpecs: readonly PsyParamDef[],
  lockedGroups: Readonly<Record<string, boolean>>,
  mutateAmount: number,
  delayFbIndex: number,
  rng: () => number = Math.random
): MutatePatchResult {
  const params = currentParams.slice();
  let moved = 0;
  for (const p of paramSpecs) {
    if (p[8] === 'hidden' || p[1] === 'level' || lockedGroups[p[8]]) continue;
    if (rng() < 0.55) {
      const t = clamp(psyParamToUnit(p, params[p[0]]) + (rng() - 0.5) * 2 * mutateAmount * 0.6, 0, 1);
      params[p[0]] = psyParamFromUnit(p, t);
      moved += 1;
    }
  }
  if (moved > 0 && delayFbIndex >= 0 && delayFbIndex < params.length) {
    params[delayFbIndex] = Math.min(params[delayFbIndex], 0.95);
  }
  return { params, moved };
}

/**
 * Morphs two patches in perceptual unit space (`amount` in `0..1`), preserving locked module groups.
 */
export function computeMorphedPatchParams(
  currentParams: readonly number[],
  paramsA: readonly number[],
  paramsB: readonly number[],
  defaults: readonly number[],
  paramSpecs: readonly PsyParamDef[],
  lockedGroups: Readonly<Record<string, boolean>>,
  amount: number
): number[] {
  const t = clamp(amount, 0, 1);
  const out = defaults.slice();
  for (const p of paramSpecs) {
    if (p[8] === 'hidden') continue;
    const idx = p[0];
    if (lockedGroups[p[8]]) {
      out[idx] = currentParams[idx];
      continue;
    }
    const uA = psyParamToUnit(p, paramsA[idx]);
    const uB = psyParamToUnit(p, paramsB[idx]);
    out[idx] = psyParamFromUnit(p, uA + (uB - uA) * t);
  }
  return out;
}
