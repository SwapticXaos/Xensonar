import { createSampleLattice, writeSampleGrain, writeSampleGainCurve, type SampleLattice, type SampleGrain } from '../rootFollowSampleGrainMath';
import { samplePreparedRootFollowGain, type PreparedRootFollowGainField } from '../rootFollowLocalFieldAutomation';
import { snapRawFragment, type RawFragmentMap } from '../rawResident/rawFragmentPrepared';
import type { RootFollowGranularRenderTuning } from '../rootFollowGranularSettings';

export const SAMPLE_RESIDENT_NOTE_CAPACITY = 32;
export const SAMPLE_RESIDENT_GRAIN_CAPACITY = 1024;
export const SAMPLE_RESIDENT_POOL_BUDGET_BYTES = 1024 * 1024;
export const SAMPLE_RESIDENT_MAX_QUANTUM = 512;
export type SampleResidentControl = {
  effectiveSec: number; basePlaybackRate: number; peak: number; fadeInSec: number; fadeOutSec: number;
};
export type SampleResidentProgram = SampleResidentControl & {
  id: string; noteStart: number; noteDuration: number; firstIndex: number;
  safeOffsetSec: number; sliceDurationSec: number; trackPan: number;
  quality: 'base' | 'fragment'; mode: 'flowing' | 'grainy'; tuning: RootFollowGranularRenderTuning | null;
  pitchCurves: Float32Array[]; gainFields: PreparedRootFollowGainField[];
};
const finite = Number.isFinite;
export function validSampleControl(c: SampleResidentControl) {
  return !!c && finite(c.effectiveSec) && c.effectiveSec >= 0 && finite(c.basePlaybackRate) && c.basePlaybackRate >= .125 && c.basePlaybackRate <= 8 &&
    finite(c.peak) && c.peak >= 0 && c.peak <= 16 && finite(c.fadeInSec) && c.fadeInSec >= 0 && c.fadeInSec <= 120 &&
    finite(c.fadeOutSec) && c.fadeOutSec >= 0 && c.fadeOutSec <= 120;
}
export function validSampleProgram(p: SampleResidentProgram, duration: number) {
  if (!p || !validSampleControl(p) || typeof p.id !== 'string' || p.id.length < 1 || p.id.length > 256 ||
    !finite(p.noteStart) || p.noteStart < 0 || !finite(p.noteDuration) || p.noteDuration <= .006 || p.noteDuration > 120 ||
    !Number.isSafeInteger(p.firstIndex) || p.firstIndex < 0 || !finite(p.safeOffsetSec) || p.safeOffsetSec < 0 || p.safeOffsetSec >= duration ||
    !finite(p.sliceDurationSec) || p.sliceDurationSec <= .006 || p.sliceDurationSec > duration ||
    !finite(p.trackPan) || Math.abs(p.trackPan) > 1 || !['base','fragment'].includes(p.quality) || !['flowing','grainy'].includes(p.mode) ||
    !Array.isArray(p.pitchCurves) || p.pitchCurves.length > 2 || !Array.isArray(p.gainFields) || p.gainFields.length > 2) return false;
  for (const c of p.pitchCurves) if (!(c instanceof Float32Array) || c.length !== 96 || !c.every(finite)) return false;
  for (const f of p.gainFields) if (!f || !finite(f.start) || !finite(f.end) || f.start < 0 || f.start > 1 || f.end < 0 || f.end > 1 ||
    !Array.isArray(f.curve) || f.curve.length < 2 || f.curve.length > 192 || !f.curve.every(finite)) return false;
  const t = p.tuning;
  return t === null || (!!t && finite(t.maxGrains) && t.maxGrains >= 1 && t.maxGrains <= 64 &&
    finite(t.grainWindowScale) && t.grainWindowScale >= .48 && t.grainWindowScale <= 1.8 &&
    finite(t.grainSpacingScale) && t.grainSpacingScale >= .25 && t.grainSpacingScale <= 2.4 &&
    finite(t.jitterScale) && t.jitterScale >= 0 && t.jitterScale <= 3.5 && typeof t.microCutSafety === 'boolean' &&
    finite(t.microCutSearchRadiusMs) && t.microCutSearchRadiusMs >= 0 && t.microCutSearchRadiusMs <= 14);
}
export function sampleResidentLattice(p: SampleResidentProgram, bufferDuration: number) {
  return createSampleLattice({ ...p, bufferDuration });
}
/** Includes maximum supported render-quantum lookahead, not a guessed voice unit. */
export function sampleResidentReservation(p: SampleLattice, sampleRate: number) {
  return Math.ceil((p.grainDurOut + SAMPLE_RESIDENT_MAX_QUANTUM / sampleRate) / p.scheduleSpacing) + 2;
}
type Note = {
  p: SampleResidentProgram; lattice: SampleLattice; nextIndex: number; reserve: number; generating: boolean;
  controls: SampleResidentControl[]; sequence: number; grainCount: number;
  gainAt: (progress: number) => number;
  left: Float32Array; right: Float32Array;
};

export class SampleResidentCore {
  private channels: Float32Array[] | null = null;
  sourceSampleRate = 48000;
  private map: RawFragmentMap | null = null;
  readonly notes: (Note | null)[] = Array(SAMPLE_RESIDENT_NOTE_CAPACITY).fill(null);
  readonly curves = Array.from({ length: SAMPLE_RESIDENT_GRAIN_CAPACITY }, () => new Float32Array(160));
  private readonly noteLeft = Array.from({ length: SAMPLE_RESIDENT_NOTE_CAPACITY }, () => new Float32Array(SAMPLE_RESIDENT_MAX_QUANTUM));
  private readonly noteRight = Array.from({ length: SAMPLE_RESIDENT_NOTE_CAPACITY }, () => new Float32Array(SAMPLE_RESIDENT_MAX_QUANTUM));
  private readonly owner = new Int16Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly when = new Float64Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly source = new Float64Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly duration = new Float64Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly sourceDuration = new Float64Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly rate = new Float64Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly active = new Int16Array(SAMPLE_RESIDENT_GRAIN_CAPACITY);
  private readonly free = Int16Array.from({ length: SAMPLE_RESIDENT_GRAIN_CAPACITY }, (_, i) => i);
  private freeCount = SAMPLE_RESIDENT_GRAIN_CAPACITY;
  activeCount = 0;
  reserved = 0;
  startedGrains = 0;
  skippedGrains = 0;
  fault: string | null = null;
  private readonly grain: SampleGrain = { index: 0, when: 0, elasticRate: 0, srcStart: 0, actualGrainOut: 0, bufferDurationArg: 0 };
  private snap = (requested: number, min: number, max: number, radius: number) => snapRawFragment(this.map!, requested, min, max, radius);
  onGrain: ((id: string, grain: SampleGrain, curve: Float32Array) => void) | null = null;
  onNoteEnded: ((id: string, nextIndex: number) => void) | null = null;
  constructor(readonly sampleRate: number) {}
  load(channels: Float32Array[], sourceSampleRate: number, map: RawFragmentMap) {
    this.stop(); this.channels = channels; this.sourceSampleRate = sourceSampleRate; this.map = map;
  }
  get bankDuration() { return (this.channels?.[0].length ?? 0) / this.sourceSampleRate; }
  has(id: string) { return this.notes.some(n => n?.p.id === id); }
  arm(p: SampleResidentProgram, now: number, sequence: number): string | null {
    if (!this.channels || !Number.isSafeInteger(sequence) || sequence <= 0 || !validSampleProgram(p, this.bankDuration) || this.has(p.id)) return 'invalid-or-duplicate-note';
    const lattice = sampleResidentLattice(p, this.bankDuration);
    const first = p.noteStart + p.firstIndex * lattice.scheduleSpacing;
    if (first < now || first < p.effectiveSec - 1e-7 || first >= p.noteStart + p.noteDuration - .003) return 'late-or-empty-arm';
    const reserve = sampleResidentReservation(lattice, this.sampleRate), slot = this.notes.findIndex(n => n === null);
    if (slot < 0 || this.reserved + reserve > SAMPLE_RESIDENT_GRAIN_CAPACITY) return 'pool-capacity';
    this.notes[slot] = { p, lattice, nextIndex: p.firstIndex, reserve, generating: true, controls: [], sequence,
      grainCount: 0, gainAt: progress => samplePreparedRootFollowGain(p.gainFields, progress), left: this.noteLeft[slot], right: this.noteRight[slot] };
    this.reserved += reserve;
    return null;
  }
  update(id: string, control: SampleResidentControl, sequence: number) {
    const n = this.notes.find(n => n?.p.id === id);
    if (!n || !n.generating || !Number.isSafeInteger(sequence) || !validSampleControl(control) || sequence <= n.sequence) return false;
    const last = n.controls[n.controls.length - 1];
    if (control.effectiveSec < (last?.effectiveSec ?? n.p.effectiveSec)) return false;
    // Do not lose a future timestamp by silently coalescing it into an older value.
    if (n.controls.length >= 16 && last?.effectiveSec !== control.effectiveSec) return false;
    n.sequence = sequence;
    if (last?.effectiveSec === control.effectiveSec) n.controls[n.controls.length - 1] = control;
    else n.controls.push(control);
    return true;
  }
  drain(id: string) {
    const n = this.notes.find(n => n?.p.id === id);
    if (!n) return null;
    n.generating = false; n.controls.length = 0;
    return n.nextIndex;
  }
  stop() {
    this.notes.fill(null); this.channels = null; this.map = null; this.activeCount = 0;
    this.freeCount = SAMPLE_RESIDENT_GRAIN_CAPACITY; this.reserved = 0;
    for (let i = 0; i < this.free.length; i++) this.free[i] = i;
  }
  private expire(now: number) {
    for (let i = 0; i < this.activeCount;) {
      const g = this.active[i];
      if (this.when[g] + this.duration[g] > now) { i++; continue; }
      this.notes[this.owner[g]]!.grainCount--;
      this.free[this.freeCount++] = g; this.active[i] = this.active[--this.activeCount];
    }
  }
  private generate(n: Note, slot: number, now: number, horizon: number) {
    const p = n.lattice;
    const first = Math.max(n.nextIndex, Math.ceil((now - p.noteStart) / p.scheduleSpacing - 1e-9));
    this.skippedGrains += first - n.nextIndex; n.nextIndex = first;
    while (p.noteStart + n.nextIndex * p.scheduleSpacing < horizon) {
      const at = p.noteStart + n.nextIndex * p.scheduleSpacing;
      while (n.controls.length && n.controls[0].effectiveSec <= at + 1e-9) {
        const c = n.controls.shift()!;
        n.p.basePlaybackRate = c.basePlaybackRate; n.p.peak = c.peak;
        n.p.fadeInSec = c.fadeInSec; n.p.fadeOutSec = c.fadeOutSec; n.p.effectiveSec = c.effectiveSec;
        p.basePlaybackRate = c.basePlaybackRate;
      }
      if (!writeSampleGrain(p, n.nextIndex, this.grain, this.snap)) { n.generating = false; break; }
      if (n.grainCount >= n.reserve || this.freeCount === 0) { this.fault = 'pool-reservation-violation'; n.generating = false; break; }
      const g = this.free[--this.freeCount]; this.active[this.activeCount++] = g;
      const grain = this.grain;
      this.owner[g] = slot; this.when[g] = grain.when; this.source[g] = grain.srcStart;
      this.duration[g] = grain.actualGrainOut; this.sourceDuration[g] = grain.bufferDurationArg; this.rate[g] = Math.fround(grain.elasticRate);
      writeSampleGainCurve(this.curves[g], grain, p, n.p.peak, n.p.fadeInSec, n.p.fadeOutSec, n.gainAt);
      n.nextIndex++; n.grainCount++; this.startedGrains++;
      this.onGrain?.(n.p.id, grain, this.curves[g]);
    }
  }
  render(frame: number, outputs: Float32Array[]) {
    for (const output of outputs) output.fill(0);
    const length = outputs[0]?.length ?? 0;
    if (!length || !this.channels) return;
    if (length > SAMPLE_RESIDENT_MAX_QUANTUM) { this.fault = 'unsupported-quantum'; return; }
    const now = frame / this.sampleRate, horizon = (frame + length) / this.sampleRate;
    this.expire(now);
    for (let s = 0; s < this.notes.length; s++) {
      const n = this.notes[s]; if (!n) continue;
      n.left.fill(0, 0, length); n.right.fill(0, 0, length);
      if (n.generating) this.generate(n, s, now, horizon);
    }
    const left = this.channels[0], right = this.channels[1] ?? left;
    for (let i = 0; i < this.activeCount; i++) {
      const g = this.active[i], n = this.notes[this.owner[g]]!;
      const when = this.when[g], duration = this.duration[g], rate = this.rate[g];
      const first = Math.max(0, Math.ceil(when * this.sampleRate - frame));
      const last = Math.min(length, Math.ceil((when + duration) * this.sampleRate - frame));
      const source = rate === 1 ? Math.round(this.source[g] * this.sourceSampleRate) : this.source[g] * this.sourceSampleRate;
      const curve = this.curves[g];
      for (let f = first; f < last; f++) {
        const elapsed = (frame + f) / this.sampleRate - when;
        if (elapsed < 0 || elapsed * rate >= this.sourceDuration[g]) continue;
        const read = source + elapsed * rate * this.sourceSampleRate;
        if (read < 0 || read >= left.length) continue;
        const a = Math.floor(read), fraction = read - a, position = Math.min(159, elapsed / duration * 159), h = Math.floor(position);
        const gain = Math.fround(curve[h] + ((curve[h + 1] ?? curve[h]) - curve[h]) * (position - h));
        const l = left[a], l1 = left[a + 1] ?? (2 * l - (left[a - 1] ?? l));
        const r = right[a], r1 = right[a + 1] ?? (2 * r - (right[a - 1] ?? r));
        n.left[f] += Math.fround(Math.fround(l + (l1 - l) * fraction) * gain);
        n.right[f] += Math.fround(Math.fround(r + (r1 - r) * fraction) * gain);
      }
    }
    for (let s = 0; s < this.notes.length; s++) {
      const n = this.notes[s]; if (!n) continue;
      const pan = n.p.trackPan, mono = this.channels.length === 1;
      const x = mono ? (pan + 1) / 2 : pan <= 0 ? pan + 1 : pan;
      const gainL = Math.cos(x * Math.PI / 2), gainR = Math.sin(x * Math.PI / 2);
      for (let f = 0; f < length; f++) {
        const l = n.left[f], r = n.right[f];
        outputs[0][f] += mono ? l * gainL : pan <= 0 ? l + r * gainL : l * gainL;
        if (outputs[1]) outputs[1][f] += mono ? l * gainR : pan <= 0 ? r * gainR : r + l * gainR;
      }
      if (!n.generating && n.grainCount === 0) {
        this.notes[s] = null; this.reserved -= n.reserve;
        this.onNoteEnded?.(n.p.id, n.nextIndex);
      }
    }
  }
}
