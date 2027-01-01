/**
 * Multitrack Room — Pure DSP Curves, Timeline/Clip Math, Reverb IR, Mixdown
 * Verification, Store-Only ZIP Writer & Song-Parts Projection.
 *
 * Strictly typed, zero-DOM, zero-WebAudio mathematical core extracted from
 * `src/post-oct/032-xen-room-multitrack-dsp.js`.
 * Compiled into `js-020b-xen-room-multitrack` as `__XenTs_multitrackDspMath`.
 */

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const num = (v: unknown, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

// ---------------------------------------------------------------------------
// 1. Material & Clip Timing Math
// ---------------------------------------------------------------------------

export interface MultitrackMaterialEntryLike {
  readonly id?: string;
  readonly name?: string;
  readonly bars?: number;
  readonly beatsPerBar?: number;
  readonly loopStartSec?: number;
  readonly loopEndSec?: number;
  readonly durationSec?: number;
}

export interface MultitrackClipTimingLike {
  readonly id?: string;
  readonly materialId: string;
  readonly startBeat: number;
  readonly inBeat: number;
  readonly lenBeats?: number;
  readonly repeats?: number;
  readonly gain: number;
  readonly muted?: boolean;
  readonly fit?: string;
  readonly sourceBpm?: number;
  readonly stretch?: number;
  readonly warp?: string;
  readonly reverse?: boolean;
  readonly pitch?: number;
  readonly synth?: {
    readonly kind: 'drum' | 'bass';
    readonly id: string;
    readonly name?: string;
  };
}

export interface MultitrackTrackTimingLike<C extends MultitrackClipTimingLike = MultitrackClipTimingLike> {
  readonly id: string;
  readonly name?: string;
  readonly volume: number;
  readonly mute?: boolean;
  readonly solo?: boolean;
  readonly pitch?: number;
  readonly clips: readonly C[];
}

export interface MultitrackProjectTimingLike<
  C extends MultitrackClipTimingLike = MultitrackClipTimingLike,
  T extends MultitrackTrackTimingLike<C> = MultitrackTrackTimingLike<C>
> {
  readonly bpm: number;
  readonly tracks: readonly T[];
  readonly master?: {
    readonly reverbSize?: number;
    readonly spiral?: { readonly feedback?: number };
  };
}

export function computeMaterialBeats(entry: MultitrackMaterialEntryLike | null | undefined): number {
  const bars = num(entry?.bars, 1);
  const bpb = num(entry?.beatsPerBar, 4);
  return Math.max(1 / 16, (bars > 0 ? bars : 1) * (bpb > 0 ? bpb : 4));
}

export function computeNaturalDurationSec(entry: MultitrackMaterialEntryLike | null | undefined): number {
  const a = num(entry?.loopStartSec, 0);
  const b = num(entry?.loopEndSec, num(entry?.durationSec, 0));
  return Math.max(0.01, b - a > 0 ? b - a : num(entry?.durationSec, 1));
}

export function computeBaseCycleBeats(
  entry: MultitrackMaterialEntryLike | null | undefined,
  clip: Pick<MultitrackClipTimingLike, 'fit' | 'sourceBpm'> | null | undefined,
  bpm: number
): number {
  if (clip?.fit === 'natural') {
    return Math.max(1 / 64, (computeNaturalDurationSec(entry) * bpm) / 60);
  }
  if (clip?.fit === 'bpm' && (clip.sourceBpm ?? 0) > 0) {
    return Math.max(1 / 64, (computeNaturalDurationSec(entry) * (clip.sourceBpm as number)) / 60);
  }
  return computeMaterialBeats(entry);
}

export function computeCycleBeats(
  entry: MultitrackMaterialEntryLike | null | undefined,
  clip: Pick<MultitrackClipTimingLike, 'fit' | 'sourceBpm' | 'stretch'> | null | undefined,
  bpm: number
): number {
  const st = clip?.stretch && clip.stretch > 0 ? clip.stretch : 1;
  return Math.max(1 / 64, computeBaseCycleBeats(entry, clip, bpm) * st);
}

export function computeClipLengthBeats(
  clip: Pick<MultitrackClipTimingLike, 'materialId' | 'lenBeats' | 'repeats' | 'fit' | 'sourceBpm' | 'stretch'>,
  entry: MultitrackMaterialEntryLike | null | undefined,
  bpm: number
): number {
  return (clip.lenBeats ?? 0) > 0
    ? (clip.lenBeats as number)
    : computeCycleBeats(entry, clip, bpm) * (clip.repeats || 1);
}

/**
 * Keeps 'natural' (original speed) clips at their real duration and in-point
 * when the project tempo changes. Beat-bound clips remain unchanged.
 */
export function retempoMultitrackProject<
  C extends MultitrackClipTimingLike,
  T extends MultitrackTrackTimingLike<C>,
  P extends MultitrackProjectTimingLike<C, T>
>(project: P, bpm: number): P {
  const f = project.bpm / bpm;
  if (!(f > 0) || f === 1) return { ...project, bpm };
  const r = (v: number): number => Math.round(v * 1e9) / 1e9;
  const tracks = project.tracks.map((t) =>
    t.clips.some((c) => c.fit === 'natural')
      ? {
          ...t,
          clips: t.clips.map((c) =>
            c.fit !== 'natural'
              ? c
              : {
                  ...c,
                  ...((c.lenBeats ?? 0) > 0 ? { lenBeats: Math.max(1 / 64, r((c.lenBeats as number) / f)) } : {}),
                  inBeat: r(c.inBeat / f)
                }
          )
        }
      : t
  );
  return { ...project, bpm, tracks };
}

export interface AudioRegionBounds {
  readonly a: number;
  readonly b: number;
  readonly len: number;
}

export function computeAudioRegion(
  entry: Pick<MultitrackMaterialEntryLike, 'loopStartSec' | 'loopEndSec'> | null | undefined,
  durationSec: number
): AudioRegionBounds {
  const d = durationSec;
  const a = clamp(num(entry?.loopStartSec, 0), 0, Math.max(0, d - 0.01));
  const b = clamp(num(entry?.loopEndSec, d), a + 0.01, d);
  return { a, b, len: b - a };
}

// ---------------------------------------------------------------------------
// 2. Waveform Peaks & UI Formatting
// ---------------------------------------------------------------------------

export function computeStereoPeaks(channels: readonly Float32Array[], frames: number): Float32Array {
  const bins = Math.max(64, Math.min(8192, Math.floor(frames / 128)));
  const out = new Float32Array(bins);
  const count = Math.min(2, channels.length);
  for (let ch = 0; ch < count; ch++) {
    const d = channels[ch];
    if (!d) continue;
    for (let b = 0; b < bins; b++) {
      const a = Math.floor((b * frames) / bins);
      const z = Math.floor(((b + 1) * frames) / bins);
      let m = out[b];
      for (let i = a; i < z; i += 2) {
        const v = d[i] < 0 ? -d[i] : d[i];
        if (v > m) m = v;
      }
      out[b] = m;
    }
  }
  return out;
}

export function formatAudioSourceInfo(
  durationSec: number,
  sampleRate: number,
  numberOfChannels: number
): string {
  if (!(durationSec >= 0) || !(sampleRate > 0) || !(numberOfChannels >= 1)) {
    return 'decoding source …';
  }
  const m = Math.floor(durationSec / 60);
  const r = (durationSec - m * 60).toFixed(1).padStart(4, '0');
  const hz = sampleRate / 1000;
  const chLabel = numberOfChannels === 1 ? 'Mono' : numberOfChannels === 2 ? 'Stereo' : `${numberOfChannels} channels`;
  const hzLabel = Number.isInteger(hz) ? String(hz) : hz.toFixed(1).replace('.', ',');
  return `${chLabel} · ${hzLabel} kHz · ${String(m).padStart(2, '0')}:${r}`;
}

export function formatDbValue(v: number, unit: string): string {
  return Number.isFinite(v) ? `${v.toFixed(1)} ${unit}` : 'silent';
}

export function formatGainDb(v: number): string {
  return v > 0 ? `${v >= 1 ? '+' : ''}${(20 * Math.log10(v)).toFixed(1)} dB` : '−∞ dB';
}

export function formatBarBeatPosition(beat: number, beatsPerBar: number): string {
  const bar = Math.floor(beat / beatsPerBar + 1e-9) + 1;
  const b = beat - (bar - 1) * beatsPerBar;
  return `${bar}.${Math.round(b * 100) / 100 + 1}`;
}

// ---------------------------------------------------------------------------
// 3. Granular & Synth Variant Planning + Bounded LRU Cache
// ---------------------------------------------------------------------------

export interface LruAudioCacheRow {
  readonly status: string;
  readonly last: number;
  readonly buffer?: {
    readonly length: number;
    readonly numberOfChannels: number;
  } | null;
}

export function trimLruAudioCache<K, V extends LruAudioCacheRow>(
  map: Map<K, V>,
  maxCount: number,
  maxBytes: number,
  keepRow?: V | null
): void {
  const rowBytes = (v: V): number => (v?.buffer?.length ?? 0) * (v?.buffer?.numberOfChannels ?? 1) * 4;
  let bytes = 0;
  for (const v of map.values()) bytes += rowBytes(v);
  if (map.size <= maxCount && bytes <= maxBytes) return;
  const old = [...map.entries()]
    .filter(([, v]) => v.status !== 'loading' && v !== keepRow)
    .sort((x, y) => x[1].last - y[1].last);
  for (const [k, v] of old) {
    if (map.size <= maxCount && bytes <= maxBytes) break;
    map.delete(k);
    bytes -= rowBytes(v);
  }
}

export function computePitchCents(
  clip: { readonly pitch?: number } | null | undefined,
  track: { readonly pitch?: number } | null | undefined
): number {
  return num(clip?.pitch, 0) + num(track?.pitch, 0);
}

export interface AudioBufferMetaLike {
  readonly duration: number;
  readonly sampleRate: number;
  readonly length: number;
  readonly numberOfChannels: number;
}

export interface GranularVariantPlan {
  readonly key: string;
  readonly a: number;
  readonly b: number;
  readonly L: number;
  readonly out: number;
  readonly ch: number;
  readonly sr: number;
  readonly shift: number;
  readonly up: number;
  readonly rev: boolean;
  readonly error?: undefined;
}

export interface VariantPlanError {
  readonly error: string;
}

export type GranularVariantPlanResult = GranularVariantPlan | VariantPlanError | null;

export function planGranularVariant(
  clip: MultitrackClipTimingLike,
  track: { readonly pitch?: number } | null | undefined,
  entry: MultitrackMaterialEntryLike | null | undefined,
  buffer: AudioBufferMetaLike | null | undefined,
  bpm: number
): GranularVariantPlanResult {
  const cents = computePitchCents(clip, track);
  const grain = clip.warp === 'grain';
  const rev = !!clip.reverse;
  if (!grain && Math.abs(cents) < 0.5 && !rev) return null;
  if (!entry || !buffer) return null;
  const r = computeAudioRegion(entry, buffer.duration);
  const spb = 60 / bpm;
  const R = clamp(r.len / (computeCycleBeats(entry, clip, bpm) * spb), 0.0625, 16);
  const p = Math.pow(2, cents / 1200);
  const shift = grain ? p / R : p;
  const up = grain && R < 1 ? 1 / R : 1;
  if (Math.abs(shift - 1) < 1e-4 && Math.abs(up - 1) < 1e-4 && !rev) return null;
  if (shift < 0.25 || shift > 4) {
    return { error: 'outside the granular range (¼× to 4×): playing tape-style' };
  }
  const sr = buffer.sampleRate;
  const a = Math.max(0, Math.round(r.a * sr));
  const b = Math.min(buffer.length, Math.max(a + 1, Math.round(r.b * sr)));
  const L = b - a;
  const out = Math.round(L * up);
  const ch = Math.min(2, buffer.numberOfChannels);
  if (L < Math.round(0.03 * sr) && (Math.abs(shift - 1) >= 1e-4 || Math.abs(up - 1) >= 1e-4)) {
    return { error: 'too short for granular rendering: playing tape-style' };
  }
  if (2 * (2 * out * ch * 4) + 1048576 > 48 * 1024 * 1024) {
    return {
      error: `too long for granular rendering (about ${Math.floor(23.5e6 / (ch * 4 * 2) / sr)} s after stretching): playing tape-style`
    };
  }
  return {
    key: `${entry.id ?? ''}|${a}|${b}|${shift.toFixed(5)}|${up.toFixed(5)}${rev ? '|rev' : ''}`,
    a,
    b,
    L,
    out,
    ch,
    sr,
    shift,
    up,
    rev
  };
}

export interface SynthPatternPlan {
  readonly key: string;
  readonly kind: 'drum' | 'bass';
  readonly id: string;
  readonly bpm: number;
  readonly error?: undefined;
}

export type SynthPatternPlanResult = SynthPatternPlan | VariantPlanError | null;

export function planSynthPattern(
  clip: Pick<MultitrackClipTimingLike, 'warp' | 'synth' | 'stretch'> | null | undefined,
  bpm: number
): SynthPatternPlanResult {
  if (clip?.warp !== 'synth' || !clip.synth) return null;
  const st = (clip.stretch ?? 0) > 0 ? (clip.stretch as number) : 1;
  const bt = bpm / st;
  if (!(bt >= 20 && bt <= 400)) {
    return { error: `pattern tempo ${Math.round(bt)} BPM is outside 20 to 400: playing the recorded audio` };
  }
  return {
    key: `syn|${clip.synth.kind}|${clip.synth.id}|${bt.toFixed(3)}`,
    kind: clip.synth.kind,
    id: clip.synth.id,
    bpm: bt
  };
}

// ---------------------------------------------------------------------------
// 4. Waveshaper Curves, Deterministic Stereo Reverb IR & FX Tail Math
// ---------------------------------------------------------------------------

export function computeDriveMakeup(driveAmount: number): number {
  return 1 / Math.pow(1 + driveAmount * 8, 0.7);
}

export function buildFoldCurve(drive: number): Float32Array {
  const n = 4096;
  const c = new Float32Array(n);
  const k = 1 + drive * 5;
  const g = (k * Math.PI) / 2;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = (Math.sin(x * g) / g) * 1.4;
  }
  return c;
}

export function buildLimitCurve(ceilDb: number): Float32Array {
  const n = 4096;
  const c = new Float32Array(n);
  const lim = Math.pow(10, ceilDb / 20);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * 4;
    c[i] = (lim * Math.tanh(x / lim)) / 4;
  }
  return c;
}

export interface StereoImpulseResponse {
  readonly length: number;
  readonly channels: readonly [Float32Array, Float32Array];
}

/**
 * Deterministic stereo impulse response (seeded noise, exponential decay,
 * progressive darkening): bit-identical between live playback and offline mixdown.
 */
export function generateReverbImpulseChannels(
  sampleRate: number,
  sizeSec: number
): StereoImpulseResponse {
  const n = Math.max(64, Math.round(clamp(sizeSec, 0.2, 8) * sampleRate));
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const pair: [Float32Array, Float32Array] = [left, right];
  const pre = Math.round(0.012 * sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const d = pair[ch];
    let seed = (0x9e3779b9 ^ (ch * 0x85ebca6b) ^ n) >>> 0;
    let lp = 0;
    let energy = 0;
    for (let i = pre; i < n; i++) {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      const w = (((x ^ (x >>> 14)) >>> 0) / 4294967296) * 2 - 1;
      const u = (i - pre) / (n - pre);
      const k = 0.25 + 0.7 * u;
      lp += (w - lp) * (1 - k);
      const v = lp * Math.pow(1 - u, 2) * Math.exp(-3.2 * u);
      d[i] = v;
      energy += v * v;
    }
    const g = energy > 0 ? 0.5 / Math.sqrt(energy) : 0;
    for (let i = pre; i < n; i++) d[i] *= g;
  }
  return { length: n, channels: pair };
}

export function computeEchoDelaySec(echoBeats: number, spb: number): number {
  return clamp(echoBeats * spb, 0.005, 4);
}

export interface TrackFxTailInput {
  readonly echoBeats: number;
  readonly echoFb: number;
}

export function computeFxTailSec<T extends MultitrackTrackTimingLike>(
  project: MultitrackProjectTimingLike<MultitrackClipTimingLike, T>,
  resolveEffFx: (track: T) => TrackFxTailInput,
  fxShapeOf: (fx: TrackFxTailInput) => string,
  isTrackFrozen: (project: MultitrackProjectTimingLike<MultitrackClipTimingLike, T>, track: T) => boolean,
  resolveSpiralFeedback: (spiral: unknown) => number
): number {
  let tail = 0;
  const anySolo = project.tracks.some((t) => t.solo);
  const spb = 60 / project.bpm;
  for (const t of project.tracks) {
    if (t.mute || (anySolo && !t.solo) || !(t.volume > 0) || isTrackFrozen(project, t)) continue;
    const f = resolveEffFx(t);
    const sh = fxShapeOf(f);
    if (sh.includes('e')) {
      const fb = clamp(f.echoFb, 0, 0.92);
      const repeats = fb > 0 ? Math.min(40, Math.ceil(Math.log(0.001) / Math.log(fb))) : 1;
      tail = Math.max(tail, computeEchoDelaySec(f.echoBeats, spb) * repeats);
    }
    if (sh.includes('r')) {
      tail = Math.max(tail, clamp(num(project.master?.reverbSize, 2.2), 0.2, 8));
    }
    if (sh.includes('p')) {
      tail = Math.max(tail, 6);
    }
    if (sh.includes('s')) {
      const fb = resolveSpiralFeedback(project.master?.spiral);
      const repeats = fb > 0 ? Math.min(40, Math.ceil(Math.log(0.001) / Math.log(fb))) : 1;
      tail = Math.max(tail, 0.31 * repeats + 0.5);
    }
  }
  return Math.min(12, tail);
}

export function sliceCapturedChannels(
  channels: readonly Float32Array[],
  sampleRate: number,
  firstFrame: number,
  startTimeSec: number,
  latencyMs: number
): Float32Array[] {
  const start =
    Math.round(startTimeSec * sampleRate) +
    Math.round((Math.max(0, latencyMs || 0) / 1000) * sampleRate) -
    firstFrame;
  const n = channels[0]?.length ?? 0;
  return channels.map((c) => {
    if (start >= 0) return c.slice(start);
    const out = new Float32Array(Math.max(0, n - start));
    out.set(c, -start);
    return out;
  });
}

// ---------------------------------------------------------------------------
// 5. Mixdown Pre-Flight Check & Store-Only ZIP Builder
// ---------------------------------------------------------------------------

export interface AudioEntryStatusLike {
  readonly status?: string;
  readonly error?: string;
}

export interface MissingMixdownClip {
  readonly name: string;
  readonly track: string;
  readonly reason: string;
}

export function findMissingMixdownClips<
  C extends MultitrackClipTimingLike,
  T extends MultitrackTrackTimingLike<C>
>(
  project: MultitrackProjectTimingLike<C, T>,
  getEntry: (materialId: string) => MultitrackMaterialEntryLike | undefined,
  getAudioStatus: (entryId: string) => AudioEntryStatusLike | null | undefined,
  isTrackFrozen: (project: MultitrackProjectTimingLike<C, T>, track: T) => boolean,
  fromBeat: number,
  toBeat: number
): MissingMixdownClip[] {
  const out: MissingMixdownClip[] = [];
  const anySolo = project.tracks.some((t) => t.solo);
  for (const t of project.tracks) {
    if (t.mute || (anySolo && !t.solo) || !(t.volume > 0) || isTrackFrozen(project, t)) continue;
    for (const c of t.clips) {
      if (c.muted || !(c.gain > 0)) continue;
      const e = getEntry(c.materialId);
      const cs = c.startBeat;
      const ce = cs + computeClipLengthBeats(c, e, project.bpm);
      if (Math.min(ce, toBeat) <= Math.max(cs, fromBeat)) continue;
      const au = e && e.id ? getAudioStatus(e.id) : null;
      if (!e || !au || au.status !== 'ready') {
        out.push({
          name: String(e?.name || c.materialId).slice(0, 40),
          track: String(t.name || ''),
          reason: e ? au?.error || au?.status || '' : 'material not found in the library'
        });
      }
    }
  }
  return out;
}

let _crc32Table: Uint32Array | null = null;

function getCrc32Table(): Uint32Array {
  if (_crc32Table) return _crc32Table;
  const tbl = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tbl[i] = c >>> 0;
  }
  _crc32Table = tbl;
  return tbl;
}

export function crc32Bytes(data: Uint8Array): number {
  const tbl = getCrc32Table();
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = tbl[(c ^ data[i]) & 255] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipStoreFileInput {
  readonly name: string;
  readonly bytes: Uint8Array | ArrayBuffer;
}

/**
 * Builds store-only (method 0) ZIP binary parts (local headers, file payloads,
 * central directory, and EOCD record). Returns plain ArrayBuffer/Uint8Array parts
 * suitable for `new Blob(parts, { type: 'application/zip' })` or direct Node concat.
 */
export function buildStoreZipParts(
  files: readonly ZipStoreFileInput[],
  nowDate: Date = new Date()
): Array<ArrayBuffer | Uint8Array> {
  const enc = new TextEncoder();
  const dt = ((nowDate.getFullYear() - 1980) << 9) | ((nowDate.getMonth() + 1) << 5) | nowDate.getDate();
  const tm = (nowDate.getHours() << 11) | (nowDate.getMinutes() << 5) | (nowDate.getSeconds() >> 1);
  const parts: Array<ArrayBuffer | Uint8Array> = [];
  const central: Array<ArrayBuffer | Uint8Array> = [];
  let at = 0;

  for (const f of files) {
    const name = enc.encode(f.name);
    const data = f.bytes instanceof Uint8Array ? f.bytes : new Uint8Array(f.bytes);
    const crc = crc32Bytes(data);
    if (at + data.length + name.length + 30 > 0xfff00000) {
      throw new Error(
        'The stems are larger than 4 GB together: export fewer tracks or a shorter range.'
      );
    }
    const head = new DataView(new ArrayBuffer(30));
    head.setUint32(0, 0x04034b50, true);
    head.setUint16(4, 20, true);
    head.setUint16(6, 0x800, true);
    head.setUint16(8, 0, true);
    head.setUint16(10, tm, true);
    head.setUint16(12, dt, true);
    head.setUint32(14, crc, true);
    head.setUint32(18, data.length, true);
    head.setUint32(22, data.length, true);
    head.setUint16(26, name.length, true);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x800, true);
    cen.setUint16(12, tm, true);
    cen.setUint16(14, dt, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true);
    cen.setUint32(24, data.length, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(42, at, true);

    parts.push(head.buffer, name, data);
    central.push(cen.buffer, name);
    at += 30 + name.length + data.length;
  }

  let size = 0;
  for (const c of central) size += c.byteLength;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);

  return [...parts, ...central, end.buffer];
}

// ---------------------------------------------------------------------------
// 6. Song-Parts Projection onto Clips & Wave Editor Render Handoff
// ---------------------------------------------------------------------------

export interface SongPartItemLike {
  readonly s: number;
  readonly e: number;
  readonly l: string;
  readonly n?: string;
  readonly c: string;
  readonly subs?: readonly SongPartItemLike[];
}

export interface SongPartsPayloadLike {
  readonly v?: number;
  readonly durationSec?: number;
  readonly parts?: readonly SongPartItemLike[];
}

export interface ProjectedSongSection {
  readonly key: string;
  readonly x0: number;
  readonly x1: number;
  readonly l: string;
  readonly n?: string;
  readonly c: string;
  readonly k: number;
}

export interface ProjectedSongPart extends ProjectedSongSection {
  readonly subs: ProjectedSongSection[];
}

export interface SongPartsClipProjection {
  readonly parts: ProjectedSongPart[];
  readonly secs: ProjectedSongSection[];
}

export function projectSongPartsInClip(
  sp: SongPartsPayloadLike | null | undefined,
  inBeat: number,
  len: number,
  mb: number,
  a: number,
  nat: number,
  rev: boolean
): SongPartsClipProjection {
  const out: SongPartsClipProjection = { parts: [], secs: [] };
  if (!sp?.parts?.length || !(len > 0) || !(mb > 0) || !(nat > 0)) return out;
  const k0 = Math.floor(inBeat / mb);
  const k1 = Math.ceil((inBeat + len) / mb);

  const place = (
    q: SongPartItemLike,
    k: number
  ): Omit<ProjectedSongSection, 'key'> | null => {
    let fs = (q.s - a) / nat;
    let fe = (q.e - a) / nat;
    if (fe <= 0 || fs >= 1) return null;
    fs = Math.max(0, fs);
    fe = Math.min(1, fe);
    if (rev) {
      const x = 1 - fe;
      fe = 1 - fs;
      fs = x;
    }
    const x0 = Math.max(0, k * mb - inBeat + fs * mb);
    const x1 = Math.min(len, k * mb - inBeat + fe * mb);
    return x1 - x0 > Math.max(1e-6, mb * 1e-3) ? { x0, x1, l: q.l, n: q.n, c: q.c, k } : null;
  };

  for (let k = k0; k < k1 && k - k0 < 64; k++) {
    sp.parts.forEach((q, i) => {
      const p = place(q, k);
      if (!p) return;
      const subs: ProjectedSongSection[] = [];
      (q.subs || []).forEach((r, j) => {
        const placed = place(r, k);
        if (!placed) return;
        const sec: ProjectedSongSection = { ...placed, key: `s${i}.${j}:${k}` };
        subs.push(sec);
        out.secs.push(sec);
      });
      out.parts.push({ ...p, subs, key: `p${i}:${k}` });
    });
  }
  out.parts.sort((x, y) => x.x0 - y.x0);
  return out;
}

export interface RenderedSongPart {
  readonly s: number;
  readonly e: number;
  readonly l: string;
  readonly n?: string;
  readonly c: string;
  readonly subs?: ReadonlyArray<{
    readonly s: number;
    readonly e: number;
    readonly l: string;
    readonly n?: string;
    readonly c: string;
  }>;
}

export interface RenderedSongPartsPayload {
  readonly v: 1;
  readonly durationSec: number;
  readonly parts: RenderedSongPart[];
}

export function buildSongPartsForRender(
  sp: SongPartsPayloadLike | null | undefined,
  inBeat: number,
  len: number,
  mb: number,
  a: number,
  nat: number,
  rev: boolean,
  spb: number
): RenderedSongPartsPayload | null {
  const m = projectSongPartsInClip(sp, inBeat, len, mb, a, nat, rev);
  if (!m.parts.length) return null;
  const t = (x: number): number => Math.round(x * spb * 1000) / 1000;
  return {
    v: 1,
    durationSec: t(len),
    parts: m.parts.map((p) => ({
      s: t(p.x0),
      e: t(p.x1),
      l: p.l,
      ...(p.n ? { n: p.n } : {}),
      c: p.c,
      subs: p.subs.map((r) => ({
        s: t(r.x0),
        e: t(r.x1),
        l: r.l,
        ...(r.n ? { n: r.n } : {}),
        c: r.c
      }))
    }))
  };
}
