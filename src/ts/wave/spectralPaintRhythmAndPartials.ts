/**
 * Wave Editor Spectral Paint — Pure Rhythm Grid/LFO/Envelope Follower,
 * Skeleton Voices, Attack Onsets, Donor Blending, Pitch Matching, Native XEXT v1
 * Payload Encoding & Spectral Partials Object Math.
 *
 * Strictly typed, zero-DOM, zero-WebAudio mathematical core extracted from
 * `src/post-oct/015d-xen-wave-spaint-donor-and-partials-w01.js`.
 * Compiled into `js-015d2-xen-chunk-wave-spaint` as `__XenTs_spectralPaintRhythmAndPartials`.
 */

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x));

// ---------------------------------------------------------------------------
// 1. Taktometer Rhythm Grid, LFO & Envelope Follower
// ---------------------------------------------------------------------------

export const STEP_BEATS_MAP: Readonly<Record<string, number>> = Object.freeze({
  '1': 0,
  '1/2': 2,
  '1/4': 1,
  '1/8': 0.5,
  '1/16': 0.25,
  '1/8T': 1 / 3,
  '1/16T': 1 / 6
});

export interface MeterInfoLike {
  readonly bars?: number | string | null;
  readonly beatsPerBar?: number | string | null;
  readonly bpm?: number | string | null;
}

export interface TaktometerMeter {
  readonly beat: number;
  readonly bpb: number;
  readonly anchor: number;
  readonly from: 'mask' | 'bpm' | 'default';
}

export function computeTaktometerMeter(
  sampleRate: number,
  selectionStart: number,
  selectionEnd: number,
  meterInfo: MeterInfoLike | null | undefined
): TaktometerMeter {
  const bars = Number(meterInfo?.bars) || 0;
  const bpb = Number(meterInfo?.beatsPerBar) || 4;
  const bpm = Number(meterInfo?.bpm) || 0;
  const len = selectionEnd - selectionStart;
  const useMask = bars > 0 && len > sampleRate * 0.2;
  const beat = useMask ? len / (bars * bpb) : bpm > 0 ? (sampleRate * 60) / bpm : sampleRate * 0.5;
  return {
    beat,
    bpb,
    anchor: len > 0 ? selectionStart : 0,
    from: useMask ? 'mask' : bpm > 0 ? 'bpm' : 'default'
  };
}

export function computeRhythmStepFrames(meter: TaktometerMeter, stepKey: string): number {
  const b = STEP_BEATS_MAP[stepKey];
  return Math.max(1, (b === 0 ? meter.bpb : b) * meter.beat);
}

export interface RhythmConfigLike {
  readonly mode: string;
  readonly step: string;
  readonly pattern: readonly (number | boolean)[];
  readonly len: number;
  readonly duty: number;
  readonly soft: number;
  readonly lfoSteps: number;
  readonly shape: string;
  readonly follow: string;
  readonly depth: number;
}

export interface RhythmColumnsParams {
  readonly rhythm: RhythmConfigLike;
  readonly meter: TaktometerMeter;
  readonly layFirst: number;
  readonly layFrames: number;
  readonly hop: number;
  readonly windowSize: number;
  readonly sampleRate: number;
  readonly docFrames: number;
  readonly channels: readonly Float32Array[];
}

export function computeRhythmColumns(params: RhythmColumnsParams): Float32Array {
  const { rhythm: R, meter: mt, layFirst, layFrames: M, hop, windowSize: N, sampleRate, docFrames, channels } = params;
  const v = new Float32Array(M);
  const depth = R.depth;
  const step = computeRhythmStepFrames(mt, R.step);
  const at = (c: number): number => layFirst + c * hop + N / 2;

  if (R.mode === 'grid') {
    const len = Math.max(1, R.len);
    const soft = Math.max(1e-3, R.soft);
    const duty = R.duty;
    for (let c = 0; c < M; c++) {
      const x = (at(c) - mt.anchor) / step;
      const i = Math.floor(x);
      const ph = x - i;
      const on = R.pattern[((i % len) + len) % len];
      let g = 0;
      if (on) {
        const e = (soft * duty) / 2;
        g = ph < duty ? Math.min(1, e > 0 ? Math.min(ph / e, (duty - ph) / e, 1) : 1) : 0;
        if (e > 0) g = g * g * (3 - 2 * g);
      }
      v[c] = 1 - depth * (1 - g);
    }
  } else if (R.mode === 'lfo') {
    const cyc = step * Math.max(1, R.lfoSteps);
    for (let c = 0; c < M; c++) {
      let ph = ((at(c) - mt.anchor) / cyc) % 1;
      if (ph < 0) ph += 1;
      const sh =
        R.shape === 'tri'
          ? 1 - Math.abs(2 * ph - 1)
          : R.shape === 'up'
            ? ph
            : R.shape === 'down'
              ? 1 - ph
              : R.shape === 'square'
                ? ph < 0.5
                  ? 1
                  : 0
                : 0.5 - 0.5 * Math.cos(2 * Math.PI * ph);
      v[c] = 1 - depth * (1 - sh);
    }
  } else if (R.mode === 'follow') {
    const lv = new Float64Array(M);
    for (let c = 0; c < M; c++) {
      const t0 = Math.max(0, Math.round(at(c) - N / 2));
      const t1 = Math.min(docFrames, t0 + N);
      let e = 0;
      for (const x of channels) {
        for (let i = t0; i < t1; i += 2) e += x[i] * x[i];
      }
      lv[c] = Math.log(1e-12 + e);
    }
    let mx = -Infinity;
    let mn = Infinity;
    const f = new Float64Array(M);
    if (R.follow === 'onset') {
      for (let c = 0; c < M; c++) {
        const d = c > 0 ? Math.max(0, lv[c] - Math.max(lv[c - 1], c > 1 ? lv[c - 2] : -1e9)) : 0;
        f[c] = d;
      }
    } else {
      for (let c = 0; c < M; c++) f[c] = lv[c];
    }
    for (let c = 0; c < M; c++) {
      mx = Math.max(mx, f[c]);
      mn = Math.min(mn, f[c]);
    }
    if (R.follow === 'onset') {
      let hold = 0;
      const dec = Math.exp(-hop / (sampleRate * 0.12));
      for (let c = 0; c < M; c++) {
        hold = Math.max(f[c] / (mx || 1), hold * dec);
        v[c] = 1 - depth * (1 - hold);
      }
    } else {
      for (let c = 0; c < M; c++) {
        const n = mx > mn ? Math.max(0, (f[c] - (mx - 9.2)) / Math.max(1e-9, 9.2)) : 1;
        v[c] = 1 - depth * (1 - Math.min(1, n));
      }
    }
  }
  return v;
}

// ---------------------------------------------------------------------------
// 2. Carrier Skeleton Voices, Brush Notes & Attack Onsets
// ---------------------------------------------------------------------------

export interface SkeletonDataLike {
  readonly f0: ArrayLike<number>;
  readonly vid: ArrayLike<number>;
  readonly maxNotes: number;
}

export interface SkeletonVoice {
  readonly id: number;
  readonly m0: number;
  m1: number;
  readonly ms: number[];
  readonly f0: number[];
}

export function groupSkeletonVoices(skel: SkeletonDataLike, frames: number): SkeletonVoice[] {
  const NN = skel.maxNotes;
  const byId = new Map<number, SkeletonVoice>();
  for (let m = 0; m < frames; m++) {
    for (let j = 0; j < NN; j++) {
      const idx = m * NN + j;
      const f = skel.f0[idx];
      const id = skel.vid[idx];
      if (!(f > 0) || !(id > 0)) continue;
      let v = byId.get(id);
      if (!v) {
        v = { id, m0: m, m1: m, ms: [], f0: [] };
        byId.set(id, v);
      }
      v.m1 = m;
      v.ms.push(m);
      v.f0.push(f);
    }
  }
  return [...byId.values()].filter((v) => v.f0.length >= 3);
}

export function findNotesInBrush(
  skel: Pick<SkeletonDataLike, 'f0' | 'maxNotes'>,
  frames: number,
  col: number,
  loHz: number,
  hiHz: number
): number[] {
  if (col < 0 || col >= frames) return [];
  const out: number[] = [];
  for (let j = 0; j < skel.maxNotes; j++) {
    const f = skel.f0[col * skel.maxNotes + j];
    if (!(f > 0)) continue;
    for (let h = 1; h <= 16; h++) {
      const p = h * f;
      if (p > hiHz * 1.03) break;
      if (p >= loHz * 0.97) {
        out.push(f);
        break;
      }
    }
  }
  return out;
}

export function detectSessionHitOnsets(
  channels: readonly Float32Array[],
  docFrames: number,
  layFirst: number,
  layFrames: number,
  hop: number,
  windowSize: number
): Int32Array {
  const lv = new Float64Array(layFrames);
  const out = new Int32Array(layFrames).fill(-1);
  for (let c = 0; c < layFrames; c++) {
    const t0 = Math.max(0, Math.round(layFirst + c * hop));
    const t1 = Math.min(docFrames, t0 + windowSize);
    let e = 0;
    for (const x of channels) {
      for (let i = t0; i < t1; i += 8) e += x[i] * x[i];
    }
    lv[c] = Math.log(1e-12 + e);
  }
  const fl = new Float64Array(layFrames);
  for (let c = 1; c < layFrames; c++) fl[c] = Math.max(0, lv[c] - lv[c - 1]);
  let mx = 0;
  for (let c = 0; c < layFrames; c++) mx = Math.max(mx, fl[c]);
  let last = -1;
  let lastHit = -99;
  for (let c = 0; c < layFrames; c++) {
    if (fl[c] > 0.35 * mx && fl[c] >= fl[c - 1] && fl[c] >= (fl[c + 1] || 0) && c - lastHit > 4) {
      last = c;
      lastHit = c;
    }
    out[c] = last;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3. Donor Resampling, Stroke Blending, Pitch Matching & Native XEXT v1 Codec
// ---------------------------------------------------------------------------

export function resampleDonorChannelsLinear(
  channels: readonly Float32Array[],
  srcRate: number,
  dstRate: number
): Float32Array[] {
  const r = srcRate / dstRate;
  const n = Math.floor((channels[0]?.length ?? 0) / r);
  return channels.map((c) => {
    const o = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * r;
      const j = x | 0;
      const f = x - j;
      o[i] = c[j] * (1 - f) + (c[j + 1] ?? c[j]) * f;
    }
    return o;
  });
}

export interface BlendDonorStrokeParams {
  readonly cols: readonly number[];
  readonly chans: readonly number[];
  readonly rows: number;
  readonly cStart: number;
  readonly cEnd: number;
  readonly fieldA: readonly Float32Array[];
  readonly fieldB: readonly Float32Array[];
  readonly getBase: (col: number) => {
    readonly a?: readonly (Float32Array | undefined)[];
    readonly b?: readonly (Float32Array | undefined)[];
  } | null;
}

export function blendDonorStrokeColumns(params: BlendDonorStrokeParams): void {
  const { cols, chans, rows: R, cStart, cEnd, fieldA, fieldB, getBase } = params;
  const span = cEnd - cStart || 1;
  for (const c of cols) {
    const t = clamp((c - cStart) / span, 0, 1);
    const base = getBase(c);
    const o = c * R;
    for (const ch of chans) {
      const a = fieldA[ch];
      const b = fieldB[ch];
      const ba = base?.a?.[ch];
      const bb = base?.b?.[ch];
      for (let r = 0; r < R; r++) {
        const baseA = ba ? ba[r] : 0;
        const add = a[o + r] - baseA;
        if (add <= 0) continue;
        a[o + r] = baseA + add * (1 - t);
        b[o + r] = Math.min(1, (bb ? bb[r] : 0) + add * t);
      }
    }
  }
}

export interface NativeExtractExcerptLike {
  readonly start?: number;
  readonly channels?: readonly Float32Array[];
}

export interface NativeExtractRegionLike {
  readonly kind?: string;
  readonly u0?: number;
  readonly u1?: number;
  readonly points?: ReadonlyArray<{ readonly frame: number; readonly u: number }>;
}

export interface NativeExtractOptionsLike {
  readonly mono?: boolean;
  readonly normalize?: boolean;
  readonly soft?: number;
}

/**
 * Encodes little-endian XEXT v1 binary payload for Desktop C++20 multi-core
 * 3-band spectral isolation.
 */
export function encodeNativeExtractPayloadBinary(
  excerpt: NativeExtractExcerptLike | null | undefined,
  sr: number,
  a: number,
  b: number,
  region: NativeExtractRegionLike | null | undefined,
  opts: NativeExtractOptionsLike = {}
): ArrayBuffer | null {
  const chans = excerpt?.channels || [];
  const C = Math.min(2, chans.length);
  const exLen = chans[0]?.length || 0;
  if (!C || !exLen) return null;
  const isLasso = region?.kind === 'lasso' && Array.isArray(region.points) && region.points.length >= 3;
  const pts = isLasso && region?.points ? region.points : [];
  const headerBytes = 56;
  const pcmBytes = C * exLen * 4;
  const ptBytes = pts.length * 8;
  const buf = new ArrayBuffer(headerBytes + pcmBytes + ptBytes);
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  u8[0] = 0x58;
  u8[1] = 0x45;
  u8[2] = 0x58;
  u8[3] = 0x54; /* "XEXT" */
  dv.setUint32(4, 1, true);
  let flags = 8; /* bit3: threeBand (8192/4096/512) */
  if (opts.mono !== false) flags |= 1;
  if (opts.normalize === true) flags |= 2;
  if (isLasso) flags |= 4;
  dv.setUint32(8, flags, true);
  dv.setUint32(12, C, true);
  dv.setFloat64(16, sr, true);
  dv.setInt32(24, Math.round(excerpt?.start || 0), true);
  dv.setInt32(28, exLen, true);
  dv.setInt32(32, Math.round(a), true);
  dv.setInt32(36, Math.round(b), true);
  dv.setFloat32(40, clamp(Number(opts.soft ?? 0.25), 0, 1), true);
  dv.setFloat32(44, clamp(Number(region?.u0 ?? 0), 0, 1), true);
  dv.setFloat32(48, clamp(Number(region?.u1 ?? 1), 0, 1), true);
  dv.setUint32(52, pts.length, true);
  let off = headerBytes;
  for (let c = 0; c < C; c++) {
    const f32 = new Float32Array(buf, off, exLen);
    f32.set(chans[c]);
    off += exLen * 4;
  }
  for (let i = 0; i < pts.length; i++) {
    dv.setFloat32(off, Number(pts[i].frame) || 0, true);
    dv.setFloat32(off + 4, clamp(Number(pts[i].u) || 0, 0, 1), true);
    off += 8;
  }
  return buf;
}

// ---------------------------------------------------------------------------
// 4. Spectral Partials Object Math & Pitch Estimation
// ---------------------------------------------------------------------------

export interface PartialTrackLike {
  readonly id: number;
  readonly m0: number;
  readonly med: number;
  readonly f: ArrayLike<number>;
  readonly a: ArrayLike<number>;
}

/**
 * Estimates the fundamental frequency `f0` whose harmonic multiples explain
 * the greatest partial amplitude weight minus a missing-harmonic penalty.
 */
export function estimateMainPitchHz(tracks: readonly PartialTrackLike[]): number {
  if (!tracks.length) return 0;
  const weightOf = (t: PartialTrackLike): number => {
    let sum = 0;
    for (let i = 0; i < t.a.length; i++) sum += t.a[i];
    return sum;
  };
  let mx = 0;
  const weights = new Map<PartialTrackLike, number>();
  for (const t of tracks) {
    const wt = weightOf(t);
    weights.set(t, wt);
    if (wt > mx) mx = wt;
  }
  const strong = tracks.filter((t) => (weights.get(t) ?? 0) >= 0.05 * mx);
  if (!strong.length) return 0;
  const present = tracks.filter((t) => (weights.get(t) ?? 0) >= 0.005 * mx);
  let top = 0;
  let totalW = 0;
  for (const t of strong) {
    if (t.med > top) top = t.med;
    totalW += weights.get(t) ?? 0;
  }
  const meanW = totalW / strong.length;
  const near = (f: number, f0: number, n: number): boolean =>
    Math.abs(1200 * Math.log2(f / (n * f0))) < 30;
  const score = (f0: number): number => {
    let s = 0;
    for (const t of strong) {
      const n = Math.round(t.med / f0);
      if (n >= 1 && n <= 60 && near(t.med, f0, n)) s += weights.get(t) ?? 0;
    }
    let miss = 0;
    for (let n = 1; n * f0 <= top * 1.02 && n <= 60; n++) {
      if (!present.some((t) => near(t.med, f0, n))) miss++;
    }
    return s - 0.5 * meanW * miss;
  };
  let best = -Infinity;
  let bf = 0;
  for (const t of strong) {
    if ((weights.get(t) ?? 0) < 0.3 * mx) continue;
    for (let n = 1; n <= 12; n++) {
      const f = t.med / n;
      if (f < 40) break;
      const v = score(f);
      if (v > best + 1e-9) {
        best = v;
        bf = f;
      }
    }
  }
  return bf;
}

export function computeOctaveMatchedCents(carrierHz: number, donorHz: number): number {
  let c = 1200 * Math.log2(carrierHz / donorHz);
  c -= 1200 * Math.round(c / 1200);
  return Math.round(c);
}

export function findSelectedRootHz(
  tracks: readonly PartialTrackLike[],
  selectedIds: ReadonlySet<number>
): number {
  if (!tracks.length || !selectedIds.size) return 0;
  let f0 = Infinity;
  for (const t of tracks) {
    if (selectedIds.has(t.id) && t.med < f0) f0 = t.med;
  }
  return Number.isFinite(f0) ? f0 : 0;
}

export function computePartialSnapCents(
  medianHz: number,
  edoMode: string,
  rootHz: number
): number {
  if (edoMode === 'harm') {
    const n = Math.max(1, Math.round(medianHz / rootHz));
    return 1200 * Math.log2((n * rootHz) / medianHz);
  }
  const step = 1200 / Number(edoMode);
  const c = 1200 * Math.log2(medianHz / 440);
  return Math.round(c / step) * step - c;
}

export function computePartialShiftCents(
  track: Pick<PartialTrackLike, 'id' | 'med'>,
  selectedIds: ReadonlySet<number>,
  pCents: number,
  pSnap: number,
  edoMode: string,
  rootHz: number
): number {
  if (!selectedIds.has(track.id)) return 0;
  return pCents + pSnap * computePartialSnapCents(track.med, edoMode, rootHz || track.med);
}

export interface PartialHitResult<T extends PartialTrackLike = PartialTrackLike> {
  readonly track: T;
  readonly isSel: boolean;
  readonly distPx: number;
  readonly u: number;
  readonly hz: number;
  readonly col: number;
  readonly shiftCt: number;
}

export interface PartialHitTestParams<T extends PartialTrackLike = PartialTrackLike> {
  readonly tracks: readonly T[];
  readonly selectedIds: ReadonlySet<number>;
  readonly col0: number;
  readonly uPtr: number;
  readonly uPerPx: number;
  readonly logFreqSpan: number;
  readonly rootHz: number;
  readonly pCents: number;
  readonly pSnap: number;
  readonly edoMode: string;
  readonly preferSelected: boolean;
  readonly maxPx: number;
  readonly maxSelPx: number;
  readonly getTrackU: (track: T) => Float32Array;
}

const HIT_DC_ORDER = [0, -1, 1, -2, 2] as const;

export function hitTestPartialTrack<T extends PartialTrackLike>(
  params: PartialHitTestParams<T>
): PartialHitResult<T> | null {
  const {
    tracks,
    selectedIds,
    col0,
    uPtr,
    uPerPx,
    logFreqSpan: L,
    rootHz,
    pCents,
    pSnap,
    edoMode,
    preferSelected,
    maxPx,
    maxSelPx,
    getTrackU
  } = params;
  if (!tracks.length) return null;
  const pxPerU = 1 / Math.max(1e-9, uPerPx);
  let best: PartialHitResult<T> | null = null;
  let bestScore = Infinity;

  for (const t of tracks) {
    const mEnd = t.m0 + t.f.length;
    if (col0 < t.m0 - 2 || col0 >= mEnd + 2) continue;
    const isSel = selectedIds.has(t.id);
    const shiftCt = isSel ? computePartialShiftCents(t, selectedIds, pCents, pSnap, edoMode, rootHz) : 0;
    const du = isSel ? ((shiftCt / 1200) * Math.LN2) / L : 0;
    const uArr = getTrackU(t);
    const limit = isSel ? maxSelPx : maxPx;
    let hitIdx = -1;
    let hitDc = 0;
    let hitDist = Infinity;
    let hitU = 0;
    for (let k = 0; k < HIT_DC_ORDER.length; k++) {
      const dc = HIT_DC_ORDER[k];
      const i = col0 + dc - t.m0;
      if (i < 0 || i >= t.f.length || !t.a[i]) continue;
      const uLine = uArr[i] + du;
      const dyPx = Math.abs(uLine - uPtr) * pxPerU;
      if (dyPx < hitDist) {
        hitDist = dyPx;
        hitIdx = i;
        hitDc = dc;
        hitU = uLine;
        if (dc === 0 && dyPx <= 3) break;
      }
    }
    if (hitIdx < 0 || hitDist > limit) continue;
    const score = hitDist + Math.abs(hitDc) * 1.25 - (preferSelected && isSel ? 3 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = {
        track: t,
        isSel,
        distPx: hitDist,
        u: hitU,
        hz: t.f[hitIdx] * Math.pow(2, shiftCt / 1200),
        col: t.m0 + hitIdx,
        shiftCt
      };
    }
  }
  return best;
}

/**
 * Finds the harmonic family of overlapping partial tracks forming `n * f0` (±32 cents),
 * auto-detecting a lower overlapping fundamental if it yields a richer harmonic series.
 */
export function findHarmonicFamilyIds(
  target: PartialTrackLike,
  allTracks: readonly PartialTrackLike[]
): Set<number> {
  const a0 = target.m0;
  const b0 = target.m0 + target.f.length;
  const overlap = allTracks.filter((t) => t.m0 < b0 && t.m0 + t.f.length > a0);

  const collect = (f0: number): Set<number> => {
    const out = new Set<number>();
    for (const t of overlap) {
      const n = Math.round(t.med / f0);
      if (n >= 1 && n <= 40 && Math.abs(1200 * Math.log2(t.med / (n * f0))) < 32) {
        out.add(t.id);
      }
    }
    return out;
  };

  let best = collect(target.med);
  best.add(target.id);
  let bestF0 = target.med;

  for (const cand of overlap) {
    if (cand.med >= target.med * 0.98) continue;
    const k = Math.round(target.med / cand.med);
    if (k < 2 || k > 12 || Math.abs(1200 * Math.log2(target.med / (k * cand.med))) >= 32) continue;
    const fam = collect(cand.med);
    if (!fam.has(target.id) || fam.size < 3) continue;
    if (fam.size > best.size || (fam.size === best.size && cand.med < bestF0)) {
      best = fam;
      bestF0 = cand.med;
    }
  }
  return best;
}

/**
 * Extracts a donor's harmonic level profile `[1..40]` relative to fundamental `f0`.
 */
export function extractDonorHarmonicProfile(
  tracks: readonly PartialTrackLike[],
  f0: number
): Float64Array {
  const h = new Float64Array(41);
  if (!(f0 > 0)) return h;
  for (const t of tracks) {
    const n = Math.round(t.med / f0);
    if (n < 1 || n > 40 || Math.abs(1200 * Math.log2(t.med / (n * f0))) > 35) continue;
    let a = 0;
    let k = 0;
    for (let i = 0; i < t.a.length; i++) {
      const v = t.a[i];
      if (v) {
        a += v;
        k++;
      }
    }
    if (k) h[n] = Math.max(h[n], a / k);
  }
  return h;
}

/**
 * Computes energy-neutral per-partial gain multipliers moving the grabbed
 * partials towards the donor's harmonic profile.
 */
export function computeDonorOvertoneGains(
  selectedTracks: readonly PartialTrackLike[],
  rootHz: number,
  donorProfile: ArrayLike<number>,
  blendAmount: number
): Map<number, number> {
  const dGain = new Map<number, number>();
  if (!(blendAmount > 0) || !selectedTracks.length || !(rootHz > 0)) return dGain;
  const meanAmp = (t: PartialTrackLike): number => {
    let a = 0;
    let n = 0;
    for (let i = 0; i < t.a.length; i++) {
      const v = t.a[i];
      if (v) {
        a += v;
        n++;
      }
    }
    return n ? a / n : 0;
  };
  let ec = 0;
  let ed = 0;
  const rows: Array<[PartialTrackLike, number, number]> = selectedTracks.map((t) => {
    const n = Math.max(1, Math.round(t.med / rootHz));
    const c = meanAmp(t);
    const d = donorProfile[n] || 0;
    ec += c * c;
    ed += d * d;
    return [t, c, d];
  });
  const k = ed > 0 ? Math.sqrt(ec / ed) : 0;
  for (const [t, c, d] of rows) {
    if (c > 0) {
      dGain.set(t.id, Math.pow(clamp(Math.max(d * k, 1e-4) / c, 1 / 16, 16), blendAmount));
    }
  }
  return dGain;
}
