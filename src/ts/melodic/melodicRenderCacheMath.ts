/**
 * Melodic Render Cache, Partial Dirty-Region Solver, PCM Loop Seam Repair
 * (LOOP-SEAM-01 / LOOP-SEAM-02 / ML-CLICK-01 / ML-CLICK-02) & Drum Echo Lane Math.
 *
 * Strictly typed, zero-DOM, zero-WebAudio mathematical core extracted from
 * `src/forge_and_melodic/04_render_cache_and_stems.js`.
 * Compiled into `js-010-main-bundle` as `__XenTs_melodicRenderCacheMath`.
 */

// ---------------------------------------------------------------------------
// 1. Mix Cache Descriptor & Dirty-Region Solver
// ---------------------------------------------------------------------------

export interface MelodicComposerNoteLike {
  readonly id: string | number;
  readonly trackId: string;
  readonly [key: string]: unknown;
}

export interface MelodicComposerLike<N extends MelodicComposerNoteLike = MelodicComposerNoteLike> {
  readonly notes: readonly N[];
  readonly zoom?: unknown;
  readonly zoomY?: unknown;
  readonly scrollX?: unknown;
  readonly scrollY?: unknown;
  readonly selectedTrackId?: unknown;
  readonly selectedNoteId?: unknown;
  readonly timeGuideMarkers?: unknown;
  readonly segmentCount?: unknown;
  readonly [key: string]: unknown;
}

export interface MelodicCacheRequestLike<N extends MelodicComposerNoteLike = MelodicComposerNoteLike> {
  readonly composer: MelodicComposerLike<N>;
  readonly bpm: number;
  readonly bars?: number;
  readonly trackIds?: readonly string[];
  readonly customDrumPattern?: unknown;
  readonly drumPattern?: unknown;
  readonly drumKit?: unknown;
  readonly drumLaneSettings?: unknown;
  readonly drumLaneKitOverrides?: unknown;
  readonly drumLevel?: unknown;
  readonly noteId?: string | number | null;
}

export interface MelodicCacheOptionsLike {
  readonly sampleRate?: number;
  readonly tailSec?: number;
}

export interface MelodicMixDescriptor<N extends MelodicComposerNoteLike = MelodicComposerNoteLike> {
  readonly meta: string;
  readonly noteMap: Map<string, string>;
  readonly notes: N[];
  readonly key: string;
}

export function buildMelodicCacheDescriptor<N extends MelodicComposerNoteLike>(
  request: MelodicCacheRequestLike<N>,
  options: MelodicCacheOptionsLike = {},
  sampleEpoch = 0
): MelodicMixDescriptor<N> {
  const composer = request.composer;
  const {
    zoom: _zoom,
    zoomY: _zoomY,
    scrollX: _scrollX,
    scrollY: _scrollY,
    selectedTrackId: _selectedTrackId,
    selectedNoteId: _selectedNoteId,
    timeGuideMarkers: _timeGuideMarkers,
    segmentCount: _segmentCount,
    ...musical
  } = composer;
  const { notes, ...shared } = musical;
  const stableNotes = (notes as readonly N[]).map((note) => JSON.parse(JSON.stringify(note)) as N);
  const trackIds = [...(request.trackIds || [])].sort();
  const meta = JSON.stringify({
    shared,
    bpm: request.bpm,
    bars: request.bars,
    trackIds,
    sampleEpoch,
    customDrumPattern: request.customDrumPattern,
    drumPattern: request.drumPattern,
    drumKit: request.drumKit,
    drumLaneSettings: request.drumLaneSettings,
    drumLaneKitOverrides: request.drumLaneKitOverrides,
    drumLevel: request.drumLevel,
    noteId: request.noteId ?? null,
    sampleRate: options.sampleRate ?? 44100,
    tailSec: options.tailSec ?? 0.18
  });
  const noteMap = new Map<string, string>(
    stableNotes
      .filter((note) => (request.noteId ? note.id === request.noteId : trackIds.includes(note.trackId)))
      .map((note) => [String(note.id), JSON.stringify(note)])
  );
  const sortedEntries = [...noteMap].sort(([a], [b]) => a.localeCompare(b));
  return {
    meta,
    noteMap,
    notes: stableNotes,
    key: `${meta}|${JSON.stringify(sortedEntries)}`
  };
}

export interface MelodicNoteSpan {
  readonly start: number;
  readonly end: number;
}

export function computeMelodicNoteSpan(
  startStep: number,
  durationSteps: number,
  secPerStep: number
): MelodicNoteSpan {
  const start = startStep * secPerStep;
  const duration = Math.max(0.04, durationSteps * secPerStep);
  const release = Math.max(0.12, duration * 0.8) + 0.12;
  return { start, end: start + duration + release };
}

export interface MelodicRenderRegion {
  readonly startSec: number;
  readonly endSec: number;
}

export interface PartialSpanParams<N extends MelodicComposerNoteLike = MelodicComposerNoteLike> {
  readonly previous: MelodicMixDescriptor<N>;
  readonly next: MelodicMixDescriptor<N>;
  readonly trackIds: readonly string[];
  readonly noteId?: string | number | null;
  readonly totalDurationSec: number;
  readonly priorSampleRate?: number;
  readonly disallowPartial: boolean;
  readonly getNoteSpan: (note: N) => MelodicNoteSpan;
}

/**
 * Computes the minimal dirty render region after note edits by expanding the
 * changed-note bounds until no overlapping voices remain outside the window.
 * Returns `null` when a full re-render is required or more efficient (> 70% span).
 */
export function computeMelodicPartialSpan<N extends MelodicComposerNoteLike>(
  params: PartialSpanParams<N>
): MelodicRenderRegion | null {
  const {
    previous,
    next,
    trackIds,
    noteId,
    totalDurationSec,
    priorSampleRate,
    disallowPartial,
    getNoteSpan
  } = params;

  if (
    disallowPartial ||
    previous.meta !== next.meta ||
    noteId ||
    priorSampleRate !== 44100
  ) {
    return null;
  }

  const changed = new Set<string>();
  for (const [id, s] of previous.noteMap) if (next.noteMap.get(id) !== s) changed.add(id);
  for (const [id, s] of next.noteMap) if (previous.noteMap.get(id) !== s) changed.add(id);
  if (!changed.size) return null;

  const oldNotes = previous.notes;
  const newNotes = next.notes;
  const oldById = new Map<string, N>(oldNotes.map((n) => [String(n.id), n]));
  const newById = new Map<string, N>(newNotes.map((n) => [String(n.id), n]));

  let start = Infinity;
  let end = 0;
  for (const id of changed) {
    for (const note of [oldById.get(id), newById.get(id)]) {
      if (!note) continue;
      const span = getNoteSpan(note);
      start = Math.min(start, span.start);
      end = Math.max(end, span.end);
    }
  }
  if (!Number.isFinite(start)) return null;

  const selectedTracks = new Set(trackIds);
  const candidates: MelodicNoteSpan[] = [];
  for (const note of [...oldNotes, ...newNotes]) {
    if (noteId ? note.id !== noteId : !selectedTracks.has(note.trackId)) continue;
    candidates.push(getNoteSpan(note));
  }

  let updated = true;
  let iterations = 0;
  while (updated && iterations++ < 256) {
    updated = false;
    for (const span of candidates) {
      if (span.start < end + 0.025 && span.end > start - 0.025) {
        const ns = Math.max(0, Math.min(start, span.start));
        const ne = Math.max(end, span.end);
        if (ns < start - 1e-6 || ne > end + 1e-6) {
          start = ns;
          end = ne;
          updated = true;
        }
      }
    }
  }

  const lo = Math.max(0, start);
  const hi = Math.min(totalDurationSec + 0.02, end + 0.04);
  if (hi <= lo || hi - lo > totalDurationSec * 0.7) return null;
  return { startSec: lo, endSec: hi };
}

// ---------------------------------------------------------------------------
// 2. PCM Crossfade Splicing & Bounded Cache Eviction
// ---------------------------------------------------------------------------

export interface SpliceBounds {
  readonly begin: number;
  readonly end: number;
  readonly fade: number;
}

export function computeSpliceBounds(
  oldLength: number,
  fragmentLength: number,
  sampleRate: number,
  startSec: number
): SpliceBounds {
  const begin = Math.max(0, Math.round(startSec * sampleRate));
  const end = Math.min(oldLength, begin + fragmentLength);
  const fade = Math.min(Math.round(sampleRate * 0.009), Math.floor((end - begin) / 4));
  return { begin, end, fade };
}

export function spliceChannelWithCrossfade(
  oldChannel: Float32Array,
  patchChannel: Float32Array,
  begin: number,
  end: number,
  fade: number
): Float32Array {
  const dest = new Float32Array(oldChannel.length);
  dest.set(oldChannel);
  for (let i = begin; i < end; i++) {
    const k = i - begin;
    const alpha = Math.min(1, fade > 0 ? k / fade : 1, fade > 0 ? (end - 1 - i) / fade : 1);
    dest[i] = oldChannel[i] * (1 - alpha) + patchChannel[k] * alpha;
  }
  return dest;
}

export interface MelodicCacheEntryLike {
  readonly optionsKey: string;
}

export function pruneMelodicCacheEntries<T extends MelodicCacheEntryLike>(
  entries: readonly T[],
  nextEntry: T,
  getByteLength: (entry: T) => number,
  maxEntries = 3,
  maxBytes = 90 * 1024 * 1024
): T[] {
  const next = entries
    .filter((item) => item.optionsKey !== nextEntry.optionsKey)
    .concat(nextEntry)
    .slice(-maxEntries);
  while (
    next.length > 1 &&
    next.reduce((bytes, item) => bytes + getByteLength(item), 0) > maxBytes
  ) {
    next.shift();
  }
  return next;
}

export function evictMelodicStemCacheToBudget<K, V>(
  cache: Map<K, V>,
  currentBytes: number,
  limitBytes: number,
  getByteLength: (item: V) => number
): number {
  let bytes = currentBytes;
  while (bytes > limitBytes && cache.size > 1) {
    const firstKey = cache.keys().next().value as K;
    const evicted = cache.get(firstKey);
    cache.delete(firstKey);
    if (evicted !== undefined) bytes -= getByteLength(evicted);
  }
  return bytes;
}

export function computeMelodicStemPeriodSec(
  trackId: string,
  drumPeriodSec: number,
  melodicDurationSec: number,
  totalDurationSec: number
): number {
  if (trackId === '__drums__') return Math.max(0.05, drumPeriodSec || totalDurationSec);
  return Math.max(0.05, melodicDurationSec || totalDurationSec);
}

// ---------------------------------------------------------------------------
// 3. LOOP-SEAM-01, LOOP-SEAM-02, ML-CLICK-01 & ML-CLICK-02 PCM Repair
// ---------------------------------------------------------------------------

/**
 * ML-CLICK-01: Applies 2 ms linear edge ramps in-place so hard-looped stems
 * start and end smoothly at zero.
 */
export function declickLoopEdgesChannel(data: Float32Array, sampleRate: number): void {
  const n = Math.min(Math.round(sampleRate * 0.002), data.length >> 1);
  for (let i = 0; i < n; i++) {
    const g = i / n;
    data[i] *= g;
    data[data.length - 1 - i] *= g;
  }
}

export interface RaisedCosineSeamResult {
  readonly data: Float32Array;
  readonly changed: boolean;
}

/**
 * LOOP-SEAM-01: Glides away the slope-predicted wrap discontinuity over the
 * last ~15 ms of `[a, b)` using a raised-cosine offset.
 */
export function applyRaisedCosineLoopSeamChannel(
  src: Float32Array,
  a: number,
  b: number,
  sampleRate: number
): RaisedCosineSeamResult {
  const y = new Float32Array(src.length);
  y.set(src);
  const n = b - a;
  if (n < 64) return { data: y, changed: false };
  const M = Math.max(8, Math.min(Math.round(0.015 * sampleRate), n >> 2));
  const predicted = src[b - 1] + (src[b - 1] - src[b - 2]);
  const d = src[a] - predicted;
  if (!(Math.abs(d) > 1e-4)) return { data: y, changed: false };
  for (let i = 0; i < M; i++) {
    const w = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / M);
    y[b - M + i] = src[b - M + i] + d * w;
  }
  return { data: y, changed: true };
}

export interface SeamTestResult {
  readonly click: boolean;
  readonly jump?: number;
  readonly motion?: number;
  readonly levelRatio?: number;
}

/**
 * LOOP-SEAM-02: Measures wrap jump (slope-corrected) against local sample-to-sample
 * motion and RMS level step across the seam `[a, b)`.
 */
export function testLoopSeamClick(
  x: Float32Array,
  a: number,
  b: number,
  sr: number
): SeamTestResult {
  const n = b - a;
  if (n < 256) return { click: false };
  const w = Math.max(16, Math.min(Math.round(0.004 * sr), n >> 3));
  let d = 0;
  for (let k = a + 1; k < a + w; k++) d += Math.abs(x[k] - x[k - 1]);
  for (let k = b - w + 1; k < b; k++) d += Math.abs(x[k] - x[k - 1]);
  d /= Math.max(1, 2 * (w - 1));
  const jump = Math.abs(x[a] - (x[b - 1] + (x[b - 1] - x[b - 2])));
  let e1 = 0;
  let e2 = 0;
  for (let k = 0; k < w; k++) {
    e1 += x[b - w + k] * x[b - w + k];
    e2 += x[a + k] * x[a + k];
  }
  const r1 = Math.sqrt(e1 / w);
  const r2 = Math.sqrt(e2 / w);
  const lv = Math.max(r1, r2) / Math.max(1e-5, Math.min(r1, r2));
  return {
    click: jump > Math.max(0.004, 3 * d) || (lv > 2.5 && Math.max(r1, r2) > 0.01),
    jump,
    motion: d,
    levelRatio: lv
  };
}

export interface SeamRepairResult {
  readonly data: Float32Array;
  readonly test: SeamTestResult;
  readonly repaired: false | 'continuation' | 'glide';
}

/**
 * LOOP-SEAM-02: Repairs a cut loop region `[a, b)` via equal-power continuation
 * cross-blend when trailing audio follows `b`, or raised-cosine end-glide otherwise.
 */
export function repairLoopSeamRegion(
  x: Float32Array,
  a: number,
  b: number,
  sr: number,
  force: SeamTestResult | null = null
): SeamRepairResult {
  const n = b - a;
  const out = Float32Array.from(x.subarray(a, b));
  const t = force ?? testLoopSeamClick(x, a, b, sr);
  if (!t.click) return { data: out, test: t, repaired: false };
  const after = x.length - b;
  const M = Math.min(Math.round(0.03 * sr), n >> 2, after);
  if (M >= 32) {
    for (let i = 0; i < M; i++) {
      const g = (((i + 0.5) / M) * Math.PI) / 2;
      out[i] = x[a + i] * Math.sin(g) + x[b + i] * Math.cos(g);
    }
    return { data: out, test: t, repaired: 'continuation' };
  }
  const G = Math.max(8, Math.min(Math.round(0.015 * sr), n >> 2));
  const dd = out[0] - (out[n - 1] + (out[n - 1] - out[n - 2]));
  for (let i = 0; i < G; i++) {
    const w = 0.5 - 0.5 * Math.cos((Math.PI * (i + 1)) / G);
    out[n - G + i] += dd * w;
  }
  return { data: out, test: t, repaired: 'glide' };
}

export interface SeamChannelsRepairResult {
  readonly channels: Float32Array[];
  readonly test: SeamTestResult;
}

export function repairLoopSeamChannels(
  channels: readonly Float32Array[],
  mono: Float32Array | null | undefined,
  a: number,
  b: number,
  sr: number
): SeamChannelsRepairResult {
  const t = testLoopSeamClick(mono || channels[0], a, b, sr);
  return {
    channels: channels.map((c) => repairLoopSeamRegion(c, a, b, sr, t).data),
    test: t
  };
}

/**
 * ML-CLICK-02: Folds trailing release samples `[cycleFrames .. src.length)`
 * back onto the start of the cycle `[0 .. tail)` so looping tails wrap seamlessly.
 */
export function foldLoopTailIntoStartChannel(
  src: Float32Array,
  cycleFrames: number
): Float32Array {
  const dst = new Float32Array(cycleFrames);
  dst.set(src.subarray(0, cycleFrames));
  const tail = Math.min(src.length - cycleFrames, cycleFrames);
  for (let i = 0; i < tail; i++) dst[i] += src[cycleFrames + i];
  return dst;
}

// ---------------------------------------------------------------------------
// 4. Drum Echo Companion Lane Filtering (DRUM-ECHO-LANES-01)
// ---------------------------------------------------------------------------

export interface DrumEchoGridLike {
  useCustom?: boolean;
  laneSteps?: Record<string, number[]>;
  stepPrograms?: Record<string, Array<{ hall?: number; [key: string]: unknown } | null | undefined>>;
  [key: string]: unknown;
}

export function filterDrumEchoLaneGrid<G extends DrumEchoGridLike>(
  grid: G,
  mask: number,
  getLaneBit: (lane: string) => number
): G | null {
  if (!grid?.laneSteps) return null;
  const clone = JSON.parse(JSON.stringify(grid)) as G;
  clone.useCustom = true;
  if (clone.laneSteps) {
    for (const lane of Object.keys(clone.laneSteps)) {
      if (!(mask & getLaneBit(lane))) {
        clone.laneSteps[lane] = clone.laneSteps[lane].map(() => 0);
      }
    }
  }
  if (clone.stepPrograms) {
    for (const row of Object.values(clone.stepPrograms)) {
      if (Array.isArray(row)) {
        for (const prog of row) {
          if (prog && typeof prog === 'object') prog.hall = 0;
        }
      }
    }
  }
  return clone;
}
