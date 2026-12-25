import { stableElasticPhaseNoise } from '../../../l3lab/canonicalForge/materialElasticGrainLattice';
import { snapRawFragment, type RawFragmentMap } from './rawFragmentPrepared';
import type { RootFollowGranularRenderTuning } from '../rootFollowGranularSettings';

export const RAW_RESIDENT_POOL_CAPACITY = 1024;
export const RAW_RESIDENT_MAX_WINDOWS_PER_QUANTUM = 8;
export const RAW_RESIDENT_LOOKAHEAD_SEC = 0.020;
export type RawResidentProgram = {
  mode?: 'base' | 'fragment';
  transportAnchorSec: number;
  desiredLoopDurationSec: number;
  loopStartSec: number;
  loopEndSec: number;
  stepSec: number;
  windowSec: number;
  rawTargetHz: number;
  entryRootHz: number | null;
  sessionAnchorHz: number | null;
  smoothedRootHz: number | null;
  tuning: RootFollowGranularRenderTuning;
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const wrap = (x: number, period: number) => { const phase = x % period; return phase < 0 ? phase + period : phase; };
const hann = new Float32Array(160);
for (let i = 1; i < 159; i++) hann[i] = Math.max(0, .5 - .5 * Math.cos(Math.PI * 2 * (i / 159)));

// A fixed dense pool: compact only expired slots, never allocate during rendering.
export class RawResidentPool {
  count = 0;
  readonly when = new Float64Array(RAW_RESIDENT_POOL_CAPACITY);
  readonly source = new Float64Array(RAW_RESIDENT_POOL_CAPACITY);
  readonly duration = new Float64Array(RAW_RESIDENT_POOL_CAPACITY);
  readonly sourceDuration = new Float64Array(RAW_RESIDENT_POOL_CAPACITY);
  readonly rate = new Float64Array(RAW_RESIDENT_POOL_CAPACITY);
  clear() { this.count = 0; }
  expire(now: number) {
    let kept = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.when[i] + this.duration[i] <= now) continue;
      if (kept !== i) {
        this.when[kept] = this.when[i]; this.source[kept] = this.source[i];
        this.duration[kept] = this.duration[i]; this.sourceDuration[kept] = this.sourceDuration[i];
        this.rate[kept] = this.rate[i];
      }
      kept++;
    }
    this.count = kept;
  }
}

export function validRawResidentProgram(p: RawResidentProgram) {
  if (!p || !p.tuning) return false;
  const t = p.tuning;
  // These are the normalized product bounds and base realtime grain ceiling.
  // Refuse arbitrary programs before ownership instead of assuming the pool fits.
  return (p.mode === undefined || p.mode === 'base' || p.mode === 'fragment') && Number.isFinite(p.transportAnchorSec) && Number.isFinite(p.desiredLoopDurationSec) && p.desiredLoopDurationSec >= .25 &&
    Number.isFinite(p.loopStartSec) && p.loopStartSec >= 0 && Number.isFinite(p.loopEndSec) && p.loopEndSec > p.loopStartSec &&
    Number.isFinite(p.stepSec) && p.stepSec >= .008 && p.stepSec <= .056 &&
    Number.isFinite(p.windowSec) && p.windowSec >= .024 && p.windowSec <= .12 &&
    Number.isFinite(p.rawTargetHz) && (p.entryRootHz === null || Number.isFinite(p.entryRootHz)) &&
    (p.sessionAnchorHz === null || Number.isFinite(p.sessionAnchorHz)) &&
    (p.smoothedRootHz === null || Number.isFinite(p.smoothedRootHz)) && (p.mode === 'fragment' || !t.microCutSafety) &&
    Number.isFinite(t.maxGrains) && t.maxGrains >= 1 && t.maxGrains <= Math.max(5, Math.round((p.mode === 'fragment' ? 480 : 400) * Math.max(.008, p.stepSec))) &&
    Number.isFinite(t.grainWindowScale) && t.grainWindowScale >= .72 && t.grainWindowScale <= 1.48 &&
    Number.isFinite(t.grainSpacingScale) && t.grainSpacingScale >= .52 && t.grainSpacingScale <= 2.2 &&
    Number.isFinite(t.jitterScale) && t.jitterScale >= 0 && t.jitterScale <= 3.5 &&
    Number.isFinite(t.sourceDurationScale) && t.sourceDurationScale >= .5 && t.sourceDurationScale <= 1.85 &&
    Number.isFinite(t.sourceStartGuardMs) && Number.isFinite(t.grainTimeDitherMs) &&
    Number.isFinite(t.grainSourceDitherMs) && Number.isFinite(t.microCutSearchRadiusMs);
}

export class RawResidentCore {
  readonly pool = new RawResidentPool();
  left: Float32Array | null = null;
  right: Float32Array | null = null;
  sourceSampleRate = 48000;
  cutMap: RawFragmentMap | null = null;
  program: RawResidentProgram | null = null;
  nextWindowSec = 0;
  private latticeOriginSec = 0;
  private ordinal = 0;
  generating = false;
  windows = 0;
  skippedWindows = 0;
  peakSlots = 0;
  fault: string | null = null;
  smoothedRootHz: number | null = null;
  sessionAnchorHz: number | null = null;
  constructor(readonly sampleRate: number) {}
  load(channels: Float32Array[], sourceSampleRate: number, cutMap: RawFragmentMap | null = null) {
    this.stop(); this.left = channels[0]; this.right = channels[1] ?? channels[0];
    this.sourceSampleRate = sourceSampleRate; this.cutMap = cutMap;
  }
  arm(program: RawResidentProgram, firstWindowSec: number) {
    this.program = program; this.nextWindowSec = firstWindowSec;
    this.latticeOriginSec = firstWindowSec; this.ordinal = 0;
    this.smoothedRootHz = program.smoothedRootHz; this.sessionAnchorHz = program.sessionAnchorHz;
    this.generating = true; this.fault = null;
  }
  update(program: RawResidentProgram) {
    // Never reschedule an already owned window. Parameter changes start at the next
    // unscheduled position; ideal seconds retain fractional sample-grid precision.
    const stepChanged = program.stepSec !== this.program?.stepSec || program.transportAnchorSec !== this.program?.transportAnchorSec;
    this.program = program;
    if (stepChanged) {
      this.ordinal = Math.max(0, Math.ceil((this.nextWindowSec - program.transportAnchorSec) / program.stepSec - 1e-9));
      this.latticeOriginSec = program.transportAnchorSec;
      this.nextWindowSec = this.latticeOriginSec + this.ordinal * program.stepSec;
    }
  }
  drain() { this.generating = false; return this.nextWindowSec; }
  stop() {
    this.generating = false; this.pool.clear(); this.left = null; this.right = null; this.program = null; this.cutMap = null;
  }
  planWindow(start: number): boolean {
    const p = this.program, pcm = this.left;
    if (!p || !pcm) return false;
    const phase = wrap(start - p.transportAnchorSec, p.desiredLoopDurationSec);
    const nominal = p.mode === 'fragment' ? Math.min(p.windowSec, p.desiredLoopDurationSec) : Math.min(p.windowSec, Math.max(.001, p.desiredLoopDurationSec - phase));
    if (nominal <= .006) return true;
    const raw = clamp(Number.isFinite(p.rawTargetHz) ? p.rawTargetHz : 110, 27.5, 3520);
    const previous = this.smoothedRootHz === null ? raw : clamp(this.smoothedRootHz, 27.5, 3520);
    const alpha = clamp(1 - Math.exp(-Math.max(.001, p.stepSec) / .032), .08, .82);
    const target = previous + (raw - previous) * alpha;
    const anchor = p.entryRootHz !== null ? Math.max(1, p.entryRootHz) : this.sessionAnchorHz !== null ? Math.max(1, this.sessionAnchorHz) : Math.max(1, target);
    const rate = clamp(clamp(target / anchor, .125, 8), .16, 9.5);
    const fragment = p.mode === 'fragment';
    if (fragment && !this.cutMap) { this.fault = 'missing-cut-map'; this.generating = false; return false; }
    const sourceDuration = Math.max(.01, p.loopEndSec - p.loopStartSec);
    if (fragment) {
      // Product bounds allow at most two segments, including the canonical forced
      // 6ms wrap slice. Reserve both before touching either the pool or Root state.
      const first = Math.min(nominal, Math.max(.006, p.desiredLoopDurationSec - phase));
      const segments = nominal - first > .006 ? 2 : 1;
      if (this.pool.count + segments * Math.max(1, Math.round(p.tuning.maxGrains)) > RAW_RESIDENT_POOL_CAPACITY) {
        this.fault = 'pool-capacity'; this.generating = false; return false;
      }
      let remaining = nominal, at = start, safePhase = phase;
      while (remaining > .006) {
        const duration = Math.min(remaining, Math.max(.006, p.desiredLoopDurationSec - safePhase));
        const progress = clamp(safePhase / p.desiredLoopDurationSec, 0, 1);
        const offset = p.loopStartSec + sourceDuration * progress;
        const slice = Math.max(.008, Math.min(Math.max(.008, sourceDuration - sourceDuration * progress), sourceDuration * (duration / p.desiredLoopDurationSec)));
        this.planSlice(at, duration, offset, slice, rate, true);
        remaining -= duration; at += duration; safePhase = 0;
      }
    } else {
      const offset = Math.max(p.loopStartSec, Math.min(p.loopEndSec - .02, p.loopStartSec + sourceDuration * clamp(phase / p.desiredLoopDurationSec, 0, 1)));
      const slice = Math.min(sourceDuration, Math.max(.018, sourceDuration * (nominal / p.desiredLoopDurationSec) + .012));
      if (!this.planSlice(start, nominal, offset, slice, rate, false)) return false;
    }
    this.smoothedRootHz = target; this.sessionAnchorHz = anchor; this.windows++;
    this.peakSlots = Math.max(this.peakSlots, this.pool.count);
    return true;
  }
  private planSlice(start: number, nominal: number, offset: number, sliceDuration: number, rate: number, fragment: boolean) {
    const p = this.program!, pcm = this.left!;
    const t = p.tuning, stretch = Math.abs(Math.log2(Math.max(.0001, rate)));
    const scale = clamp(t.grainWindowScale ?? 1, .48, 1.8);
    const grainDuration = clamp(((fragment ? .078 : .104) - stretch * (fragment ? .009 : .007) + (stretch > 1.25 ? (stretch - 1.25) * (fragment ? .006 : .004) : 0) + nominal * (fragment ? .092 : .104)) * scale,
      (fragment ? .05 : .07) * Math.min(1, scale), (fragment ? .165 : .19) * Math.max(1, scale));
    const spacing = Math.max(.003, grainDuration * (1 - (fragment ? .885 : .905)) * clamp(t.grainSpacingScale ?? 1, .25, 2.4));
    const rawCount = Math.max(1, Math.ceil(Math.max(.001, nominal) / spacing));
    const maxGrains = Math.max(1, Math.round(t.maxGrains ?? rawCount));
    const count = Math.min(rawCount, maxGrains);
    if (this.pool.count + count > RAW_RESIDENT_POOL_CAPACITY) {
      this.fault = 'pool-capacity'; this.generating = false; return false;
    }
    const scheduleSpacing = rawCount > maxGrains ? Math.max(.003, Math.max(.001, nominal) / Math.max(1, count)) : spacing;
    const bankDuration = pcm.length / this.sourceSampleRate;
    const usable = Math.max(.008, Math.min(sliceDuration * clamp(t.sourceDurationScale ?? 1, .45, 2.4), Math.max(.008, bankDuration - offset)));
    const sourceGrain = Math.max(.012, Math.min(usable, grainDuration * rate * 1.18));
    const maxSource = Math.max(offset, offset + usable - sourceGrain), travel = Math.max(0, maxSource - offset);
    const seed = start * 997.173 + offset * 733.971 + rate * 113.147 + (fragment ? 19.371 : 7.113);
    const timeRequested = clamp((t.grainTimeDitherMs ?? 0) / 1000, 0, .006);
    const timeLimit = Math.min(timeRequested, Math.max(0, scheduleSpacing * .24), Math.max(0, grainDuration * .035));
    const sourceRequested = clamp((t.grainSourceDitherMs ?? 0) / 1000, 0, .012);
    const radius = (t.microCutSearchRadiusMs ?? 6) / 1000;
    const sourceLimit = Math.min(sourceRequested, Number.isFinite(radius) ? Math.max(0, radius) * .72 : sourceRequested, Math.max(0, sourceGrain * .08));
    const jitterRatio = (fragment ? .008 : .003) * clamp(t.jitterScale ?? 1, 0, 3.5);
    const end = start + nominal;
    for (let i = 0; i < count; i++) {
      let when = start + Math.min(nominal, i * scheduleSpacing);
      const guard = clamp((t.sourceStartGuardMs ?? 0) / 1000, 0, .008);
      if (i === 0 && guard > .0002) when = Math.min(when + Math.min(guard, Math.max(0, scheduleSpacing * .45)), end - .004);
      const timeDither = timeRequested <= .00005 || timeLimit <= .00005 ? 0 :
        (stableElasticPhaseNoise(seed + i * 1.61803398875 + .211) * .68 + stableElasticPhaseNoise(seed + i * 2.41421356237 + 3.719) * .32) * timeLimit;
      if (Math.abs(timeDither) > .00005) when = clamp(when + timeDither, start, Math.max(start, end - .004));
      if (when >= end - .003) break;
      const dither = sourceRequested <= .00005 || sourceLimit <= .00005 ? 0 :
        (stableElasticPhaseNoise(seed + i * 1.32471795724 + 11.17) * .74 + stableElasticPhaseNoise(seed + i * 2.2360679775 + 5.03) * .26) * sourceLimit;
      const jitter = Math.sin((i + 1) * 1.618 + seed * .00037) * sourceGrain * jitterRatio;
      const requestedSource = clamp(offset + travel * (count <= 1 ? 0 : i / Math.max(1, count - 1)) + jitter + dither, offset, maxSource);
      const source = fragment && t.microCutSafety ? snapRawFragment(this.cutMap!, requestedSource, offset, maxSource, radius) : requestedSource;
      const duration = Math.max(.012, Math.min(grainDuration, end - when));
      const slot = this.pool.count++;
      this.pool.when[slot] = when; this.pool.source[slot] = source; this.pool.duration[slot] = duration;
      this.pool.sourceDuration[slot] = Math.max(.012, Math.min(bankDuration - source, duration * rate * 1.1));
      this.pool.rate[slot] = rate;
    }
    return true;
  }
  render(frame: number, channels: Float32Array[]) {
    for (let c = 0; c < channels.length; c++) channels[c].fill(0);
    const length = channels[0]?.length ?? 0;
    if (!length || !this.left || !this.right || !this.program) return;
    const now = frame / this.sampleRate, p = this.program;
    this.pool.expire(now);
    if (this.generating) {
      if (this.nextWindowSec < now) {
        const nextOrdinal = Math.max(this.ordinal, Math.ceil((now - this.latticeOriginSec) / p.stepSec - 1e-9));
        this.skippedWindows += nextOrdinal - this.ordinal; this.ordinal = nextOrdinal;
        this.nextWindowSec = this.latticeOriginSec + this.ordinal * p.stepSec;
      }
      const horizon = now + Math.max(RAW_RESIDENT_LOOKAHEAD_SEC, length / this.sampleRate);
      let admitted = 0;
      while (this.nextWindowSec < horizon && admitted < RAW_RESIDENT_MAX_WINDOWS_PER_QUANTUM) {
        if (!this.planWindow(this.nextWindowSec)) break;
        admitted++; this.ordinal++; this.nextWindowSec = this.latticeOriginSec + this.ordinal * p.stepSec;
      }
      // Never enumerate elapsed windows, even after a discontinuous frame clock.
    }
    const outputLeft = channels[0], outputRight = channels[1];
    for (let g = 0; g < this.pool.count; g++) {
      const when = this.pool.when[g], duration = this.pool.duration[g];
      const first = Math.max(0, Math.ceil(when * this.sampleRate - frame));
      const last = Math.min(length, Math.ceil((when + duration) * this.sampleRate - frame));
      const rate = Math.fround(this.pool.rate[g]);
      const sourceStart = rate === 1 ? Math.round(this.pool.source[g] * this.sourceSampleRate) : this.pool.source[g] * this.sourceSampleRate;
      for (let i = first; i < last; i++) {
        const elapsed = (frame + i) / this.sampleRate - when;
        if (elapsed < 0 || elapsed * rate >= this.pool.sourceDuration[g]) continue;
        const read = sourceStart + elapsed * rate * this.sourceSampleRate;
        if (read < 0 || read >= this.left.length) continue;
        const a = Math.floor(read), fraction = read - a;
        const curveIndex = clamp(elapsed / duration * 159, 0, 159), h = Math.floor(curveIndex);
        const gain = hann[h] + ((hann[h + 1] ?? 0) - hann[h]) * (curveIndex - h);
        const l0 = this.left[a], l1 = this.left[a + 1] ?? (2 * l0 - (this.left[a - 1] ?? l0));
        outputLeft[i] += Math.fround(l0 + (l1 - l0) * fraction) * gain;
        if (outputRight) {
          const r0 = this.right[a], r1 = this.right[a + 1] ?? (2 * r0 - (this.right[a - 1] ?? r0));
          outputRight[i] += Math.fround(r0 + (r1 - r0) * fraction) * gain;
        }
      }
    }
  }
}
