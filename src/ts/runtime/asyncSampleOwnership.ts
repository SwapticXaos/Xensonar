/* TS-MOD-43: Sample source change during an outstanding decode and async ownership fence.
     1. cache      generation-tracked LRU decoded-PCM cache (16 entries / 96 MiB) with in-flight deduplication and stale-decode drop
     2. anchor     octave-folded sample pitch anchor resolution (manual vs estimated vs wave-root vs particle-freq)
     3. ownership  Ω1-C / Ω1-D post-decode ownership guard rejecting suspended contexts, swapped contexts, preset changes, and A->B->A generations

   Production source:
     - `Mee`, `wee`, `q5`, `tl`, `NP`, `Ej`, `_y`, `OP`, `_P`, `Cee`, `kee`, `bw`, `Pee`, `TF`, `Eee`
       (`src/runtime/instrument/03_selection_and_recording_tools.js`)
     - `Ry`, `kwe`, `y9`, `__xenAsyncSampleOwned`
       (`src/audio/entrophon/02b_particle_fx_and_async_samples.js`)
   Zone: WARM (async decode coordination + per-voice ownership guard; no DOM, no audio nodes). */

import { clampNumLo } from '../core/numeric';

export const DEFAULT_SAMPLE_CACHE_MAX_ENTRIES = 16;
export const DEFAULT_SAMPLE_CACHE_MAX_BYTES = 96 * 1024 * 1024;
export const DEFAULT_MIN_PREPARATION_LEAD_SEC = 0.06;
export const MIN_SAMPLE_ANCHOR_HZ = 24;
export const MAX_SAMPLE_ANCHOR_HZ = 6000;
export const ESTIMATED_OCTAVE_MATCH_THRESHOLD = 0.35;

/* ============================================================================
 * 1. Generation-Fenced LRU Decoded-Sample Cache
 * ========================================================================== */

export interface AudioClockContextLike {
  readonly currentTime: number;
  readonly state?: string;
}

export interface DecodedSampleCacheOptions<TLoaded, TContext extends AudioClockContextLike> {
  decodeSample: (sampleId: string, ctx: TContext) => Promise<TLoaded | null>;
  estimateBytes: (loaded: TLoaded) => number;
  maxEntries?: number;
  maxBytes?: number;
  onInvalidate?: (sampleId?: string) => void;
}

export interface PrepareSampleStartInput<TContext extends AudioClockContextLike> {
  sampleId: string;
  ctx: TContext;
  scheduledStartTime?: number | null;
  minPreparationLeadSec?: number;
}

export interface DecodedSampleCacheStats {
  entryCount: number;
  totalBytes: number;
  globalGeneration: number;
}

export interface DecodedSampleCacheController<TLoaded, TContext extends AudioClockContextLike> {
  generationOf(sampleId: string): string;
  evict(sampleId: string): void;
  store(sampleId: string, generation: string, loaded: TLoaded): void;
  invalidate(sampleId?: string): void;
  touch(sampleId: string): TLoaded | null;
  decode(sampleId: string, ctx: TContext): Promise<TLoaded | null>;
  prepareForScheduledStart(input: PrepareSampleStartInput<TContext>): Promise<TLoaded | null>;
  preloadRefs<TRef>(
    ctx: TContext,
    refs: readonly TRef[],
    extractSampleId: (ref: TRef) => string | null | undefined,
  ): Promise<void>;
  stats(): DecodedSampleCacheStats;
}

interface CacheRecord<TLoaded> {
  generation: string;
  loaded: TLoaded;
  decodedBytes: number;
}

interface InFlightRecord<TLoaded> {
  generation: string;
  promise: Promise<TLoaded | null>;
}

/**
 * Creates a generation-fenced LRU cache for decoded audio samples.
 * Any `invalidate(sampleId?)` while a decode is in flight bumps the generation token so
 * the stale resolution is dropped instead of polluting the cache or returning obsolete PCM.
 */
export function createDecodedSampleCache<TLoaded, TContext extends AudioClockContextLike>(
  options: DecodedSampleCacheOptions<TLoaded, TContext>,
): DecodedSampleCacheController<TLoaded, TContext> {
  const maxEntries = options.maxEntries ?? DEFAULT_SAMPLE_CACHE_MAX_ENTRIES;
  const maxBytes = options.maxBytes ?? DEFAULT_SAMPLE_CACHE_MAX_BYTES;
  const inFlightByContext = new WeakMap<TContext, Map<string, InFlightRecord<TLoaded>>>();
  const decodedEntries = new Map<string, CacheRecord<TLoaded>>();
  const perSampleGen = new Map<string, number>();

  let globalGen = 0;
  let totalBytes = 0;

  const generationOf = (sampleId: string): string => `${globalGen}:${perSampleGen.get(sampleId) ?? 0}`;

  const evict = (sampleId: string): void => {
    const existing = decodedEntries.get(sampleId);
    if (!existing) return;
    totalBytes = Math.max(0, totalBytes - existing.decodedBytes);
    decodedEntries.delete(sampleId);
  };

  const store = (sampleId: string, generation: string, loaded: TLoaded): void => {
    evict(sampleId);
    const decodedBytes = options.estimateBytes(loaded);
    if (decodedBytes > maxBytes) return;
    decodedEntries.set(sampleId, { generation, loaded, decodedBytes });
    totalBytes += decodedBytes;
    while (decodedEntries.size > 1 && (decodedEntries.size > maxEntries || totalBytes > maxBytes)) {
      const oldestKey = decodedEntries.keys().next().value;
      if (oldestKey === undefined) break;
      evict(oldestKey);
    }
  };

  const invalidate = (sampleId?: string): void => {
    options.onInvalidate?.(sampleId);
    if (sampleId) {
      perSampleGen.set(sampleId, (perSampleGen.get(sampleId) ?? 0) + 1);
      evict(sampleId);
      return;
    }
    globalGen += 1;
    decodedEntries.clear();
    totalBytes = 0;
  };

  const touch = (sampleId: string): TLoaded | null => {
    const existing = decodedEntries.get(sampleId);
    if (!existing || existing.generation !== generationOf(sampleId)) return null;
    decodedEntries.delete(sampleId);
    decodedEntries.set(sampleId, existing);
    return existing.loaded;
  };

  const decode = (sampleId: string, ctx: TContext): Promise<TLoaded | null> => {
    const gen = generationOf(sampleId);
    const cached = decodedEntries.get(sampleId);
    if (cached?.generation === gen) return Promise.resolve(cached.loaded);

    let ctxMap = inFlightByContext.get(ctx);
    if (!ctxMap) {
      ctxMap = new Map<string, InFlightRecord<TLoaded>>();
      inFlightByContext.set(ctx, ctxMap);
    }
    const active = ctxMap.get(sampleId);
    if (active?.generation === gen) return active.promise;

    const promise = options
      .decodeSample(sampleId, ctx)
      .then((loaded) => (generationOf(sampleId) === gen ? loaded : null))
      .catch(() => null);

    const record: InFlightRecord<TLoaded> = { generation: gen, promise };
    ctxMap.set(sampleId, record);

    void promise.then((loaded) => {
      if (loaded && generationOf(sampleId) === gen) {
        store(sampleId, gen, loaded);
      }
      if (ctxMap?.get(sampleId) === record) {
        ctxMap.delete(sampleId);
      }
    });

    return promise;
  };

  const prepareForScheduledStart = (input: PrepareSampleStartInput<TContext>): Promise<TLoaded | null> => {
    const cached = touch(input.sampleId);
    if (cached) return Promise.resolve(cached);

    const pending = decode(input.sampleId, input.ctx);
    const scheduled = Number.isFinite(input.scheduledStartTime ?? NaN) ? Number(input.scheduledStartTime) : null;
    const minLeadSec = input.minPreparationLeadSec ?? DEFAULT_MIN_PREPARATION_LEAD_SEC;
    return scheduled !== null && scheduled - input.ctx.currentTime >= minLeadSec ? pending : Promise.resolve(null);
  };

  const preloadRefs = async <TRef>(
    ctx: TContext,
    refs: readonly TRef[],
    extractSampleId: (ref: TRef) => string | null | undefined,
  ): Promise<void> => {
    const uniqueIds = [...new Set(refs.map(extractSampleId).filter((id): id is string => Boolean(id)))];
    await Promise.all(uniqueIds.map((id) => decode(id, ctx)));
  };

  const stats = (): DecodedSampleCacheStats => ({
    entryCount: decodedEntries.size,
    totalBytes,
    globalGeneration: globalGen,
  });

  return {
    generationOf,
    evict,
    store,
    invalidate,
    touch,
    decode,
    prepareForScheduledStart,
    preloadRefs,
    stats,
  };
}

/* ============================================================================
 * 2. Sample Pitch Anchor Resolution
 * ========================================================================== */

export type SampleAnchorSource =
  | 'sample-manual-octaved'
  | 'sample-estimated-octaved'
  | 'wave-root'
  | 'sample-manual'
  | 'sample-estimated'
  | 'particle-freq';

export interface SampleAnchorInput {
  loadedBaseHz?: number | null;
  loadedBaseHzSource?: 'manual' | 'estimated' | string | null;
  rootFreq?: number | null;
  baseFreq?: number | null;
}

export interface SampleAnchorResult {
  anchorHz: number;
  source: SampleAnchorSource;
}

/** Clamps a finite positive sample pitch above 24 Hz into `[24..6000]` Hz, or returns `null`. */
export function clampSampleAnchorHz(hz: number | null | undefined): number | null {
  return hz && Number.isFinite(hz) && hz > MIN_SAMPLE_ANCHOR_HZ
    ? clampNumLo(hz, MIN_SAMPLE_ANCHOR_HZ, MAX_SAMPLE_ANCHOR_HZ)
    : null;
}

/** Shifts `loadedHz` by whole octaves to lie nearest `rootHz`, clamped to `[24..6000]` Hz. */
export function foldSampleAnchorToRoot(loadedHz: number | null | undefined, rootHz: number | null | undefined): number {
  const base = clampSampleAnchorHz(loadedHz) ?? 220;
  const target = clampSampleAnchorHz(rootHz) ?? base;
  const octaveDelta = Math.round(Math.log2(target / base));
  return clampNumLo(base * Math.pow(2, octaveDelta), MIN_SAMPLE_ANCHOR_HZ, MAX_SAMPLE_ANCHOR_HZ);
}

/** Resolves the effective playback pitch anchor from sample metadata, wave root, and particle base frequency. */
export function resolveSampleAnchor(input: SampleAnchorInput): SampleAnchorResult {
  const loadedHz = clampSampleAnchorHz(input.loadedBaseHz);
  const rootHz = clampSampleAnchorHz(input.rootFreq);
  const fallbackBaseHz = clampSampleAnchorHz(input.baseFreq) ?? 220;
  const metaSource = input.loadedBaseHzSource ?? (loadedHz ? 'estimated' : null);

  if (loadedHz && rootHz) {
    const octavedHz = foldSampleAnchorToRoot(loadedHz, rootHz);
    if (metaSource === 'manual') {
      return { anchorHz: octavedHz, source: 'sample-manual-octaved' };
    }
    return Math.abs(Math.log2(octavedHz / rootHz)) <= ESTIMATED_OCTAVE_MATCH_THRESHOLD
      ? { anchorHz: octavedHz, source: 'sample-estimated-octaved' }
      : { anchorHz: rootHz, source: 'wave-root' };
  }

  if (loadedHz) {
    return {
      anchorHz: loadedHz,
      source: metaSource === 'manual' ? 'sample-manual' : 'sample-estimated',
    };
  }

  if (rootHz) {
    return { anchorHz: rootHz, source: 'wave-root' };
  }

  return { anchorHz: fallbackBaseHz, source: 'particle-freq' };
}

/* ============================================================================
 * 3. Async Decode Ownership Fence (Ω1-C & Ω1-D)
 * ========================================================================== */

export type AsyncSampleOwnershipReason =
  | 'owned'
  | 'context-not-running'
  | 'context-replaced'
  | 'preset-changed'
  | 'generation-changed';

export interface AsyncSampleOwnershipInput<TContext extends { state?: string } = { state?: string }> {
  ctx?: TContext | null;
  getLiveContext?: () => TContext | null | undefined;
  sourceFenceId?: string | null;
  getLiveParticlePreset?: () => string | null | undefined;
  sourceFenceGeneration?: number | null;
  getLiveParticleSourceGeneration?: () => number | null | undefined;
}

export interface AsyncSampleOwnershipDecision {
  owned: boolean;
  reason: AsyncSampleOwnershipReason;
}

/**
 * Ω1-C / Ω1-D ownership guard evaluated when an async sample decode settles.
 * Rejects playback when the AudioContext is no longer running or was replaced, when the
 * active particle source preset changed, or when the source generation changed (including
 * an A -> B -> A preset round-trip that restores the original `sourceFenceId`).
 */
export function evaluateAsyncSampleOwnership<TContext extends { state?: string }>(
  input: AsyncSampleOwnershipInput<TContext>,
): AsyncSampleOwnershipDecision {
  if (input.ctx?.state !== 'running') {
    return { owned: false, reason: 'context-not-running' };
  }
  if (typeof input.getLiveContext === 'function' && input.getLiveContext() !== input.ctx) {
    return { owned: false, reason: 'context-replaced' };
  }
  if (
    input.sourceFenceId != null &&
    typeof input.getLiveParticlePreset === 'function' &&
    input.getLiveParticlePreset() !== input.sourceFenceId
  ) {
    return { owned: false, reason: 'preset-changed' };
  }
  if (input.sourceFenceGeneration != null) {
    if (
      typeof input.getLiveParticleSourceGeneration !== 'function' ||
      input.getLiveParticleSourceGeneration() !== input.sourceFenceGeneration
    ) {
      return { owned: false, reason: 'generation-changed' };
    }
  }
  return { owned: true, reason: 'owned' };
}

/** Boolean predicate wrapper around `evaluateAsyncSampleOwnership` (`__xenAsyncSampleOwned`). */
export function isAsyncSampleOwned<TContext extends { state?: string }>(
  input: AsyncSampleOwnershipInput<TContext>,
): boolean {
  return evaluateAsyncSampleOwnership(input).owned;
}
