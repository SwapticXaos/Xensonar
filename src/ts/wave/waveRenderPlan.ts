/* N05: Pure TypeScript stage planner, exclusive buffer-ownership guards, and
   render metrics helper for Wave Editor offline DSP (__XenWaveDSPW01).
   Zero DOM / Web Audio / Worker dependencies. */

export type WaveTailMode = 'truncate' | 'overlay' | 'extend';

export interface WaveRenderNodeLike {
  readonly id?: string;
  readonly type: string;
  readonly enabled?: boolean;
  readonly bypass?: boolean;
  readonly [key: string]: unknown;
}

export interface WaveWorkerStage<TNode extends WaveRenderNodeLike = WaveRenderNodeLike> {
  readonly kind: 'worker';
  readonly nodes: readonly TNode[];
}

export interface WaveGraphStage<TNode extends WaveRenderNodeLike = WaveRenderNodeLike> {
  readonly kind: 'graph';
  readonly node: TNode;
}

export type WaveRenderStage<TNode extends WaveRenderNodeLike = WaveRenderNodeLike> =
  | WaveWorkerStage<TNode>
  | WaveGraphStage<TNode>;

export interface WaveRenderPlan<TNode extends WaveRenderNodeLike = WaveRenderNodeLike> {
  readonly stages: readonly WaveRenderStage<TNode>[];
  readonly hasGraph: boolean;
  readonly endsWithGraph: boolean;
  readonly totalNodes: number;
}

export interface WaveChannelMetric {
  readonly peak: number;
  readonly rms: number;
  readonly clippedCount: number;
}

export interface WaveRenderMetrics {
  readonly channels: readonly WaveChannelMetric[];
  readonly peak: number;
  readonly clippedCount: number;
  readonly originalFrames: number;
  readonly tailMode: WaveTailMode;
  readonly effects: readonly Record<string, unknown>[];
}

export interface WavePreparedChannels {
  readonly channels: Float32Array[];
  readonly copied: boolean;
}

/**
 * Group an effect chain into contiguous worker stages separated by graph stages.
 * Pure and order-preserving; never mutates input nodes.
 */
export function planWaveRenderStages<TNode extends WaveRenderNodeLike>(
  nodes: readonly TNode[],
  isGraphNode: (node: TNode) => boolean
): WaveRenderPlan<TNode> {
  const list = Array.isArray(nodes) ? nodes : [];
  const stages: WaveRenderStage<TNode>[] = [];
  let pending: TNode[] = [];
  let hasGraph = false;

  for (let i = 0; i < list.length; i++) {
    const node = list[i];
    if (isGraphNode(node)) {
      hasGraph = true;
      if (pending.length > 0) {
        stages.push({ kind: 'worker', nodes: pending });
        pending = [];
      }
      stages.push({ kind: 'graph', node });
    } else {
      pending.push(node);
    }
  }

  if (pending.length > 0 || stages.length === 0) {
    stages.push({ kind: 'worker', nodes: pending });
  }

  const last = stages[stages.length - 1];
  return {
    stages,
    hasGraph,
    endsWithGraph: hasGraph && last.kind === 'graph',
    totalNodes: list.length,
  };
}

/**
 * Returns true ONLY when every channel is a full-buffer, non-detached Float32Array
 * whose underlying ArrayBuffer is unique across channels and does not alias any
 * caller/document/undo source buffer. Guards against views on a shared ArrayBuffer,
 * overlapping subarrays, and accidental transfer of immutable document PCM.
 */
export function areExclusiveTransferChannels(
  channels: readonly Float32Array[],
  sourceBuffers?: ReadonlySet<ArrayBufferLike> | readonly ArrayBufferLike[] | null
): boolean {
  if (!Array.isArray(channels) || !channels.length) return false;
  const srcSet =
    sourceBuffers instanceof Set
      ? sourceBuffers
      : Array.isArray(sourceBuffers)
        ? new Set(sourceBuffers)
        : null;
  const seen = new Set<ArrayBufferLike>();

  for (let i = 0; i < channels.length; i++) {
    const ch = channels[i];
    if (!(ch instanceof Float32Array)) return false;
    const buf = ch.buffer as ArrayBufferLike & { detached?: boolean };
    if (
      !buf ||
      buf.detached === true ||
      (ch.length > 0 && !buf.byteLength) ||
      ch.byteOffset !== 0 ||
      ch.byteLength !== buf.byteLength
    ) {
      return false;
    }
    if (seen.has(buf) || (srcSet && srcSet.has(buf))) return false;
    seen.add(buf);
  }
  return true;
}

/**
 * Allocate an independent private Float32Array per channel.
 * Safely decouples shared ArrayBuffers and overlapping subarray views.
 */
export function materializePrivateChannels(channels: readonly Float32Array[]): Float32Array[] {
  return channels.map((ch) => new Float32Array(ch));
}

/**
 * Prepare channel buffers for transfer into a worker stage.
 * - First worker (owned === false): makes exactly ONE private copy.
 * - Later worker (owned === true): transfers directly without copying IFF buffers
 *   are proven exclusive; otherwise makes a safe private copy.
 */
export function prepareWorkerChannels(
  channels: readonly Float32Array[],
  owned: boolean,
  sourceBuffers?: ReadonlySet<ArrayBufferLike> | readonly ArrayBufferLike[] | null
): WavePreparedChannels {
  if (owned && areExclusiveTransferChannels(channels, sourceBuffers)) {
    return { channels: channels.slice(), copied: false };
  }
  return { channels: materializePrivateChannels(channels), copied: true };
}

/**
 * Compute channel peak/RMS/clipped metrics identically to the W01 worker engine.
 * Throws if any sample is non-finite.
 */
export function computeRenderMetrics(
  channels: readonly Float32Array[],
  originalFrames: number,
  tailMode: WaveTailMode,
  effects: readonly Record<string, unknown>[]
): WaveRenderMetrics {
  let maxPeak = 0;
  let totalClipped = 0;
  const channelMetrics: WaveChannelMetric[] = channels.map((channel) => {
    let peak = 0;
    let sum = 0;
    let clippedCount = 0;
    for (let i = 0; i < channel.length; i++) {
      const value = channel[i];
      if (value - value !== 0) {
        throw new Error('The DSP produced non-finite samples; the result is discarded.');
      }
      const abs = value < 0 ? -value : value;
      if (abs > peak) peak = abs;
      sum += value * value;
      if (abs > 1) clippedCount++;
    }
    if (peak > maxPeak) maxPeak = peak;
    totalClipped += clippedCount;
    return { peak, rms: channel.length ? Math.sqrt(sum / channel.length) : 0, clippedCount };
  });

  return {
    channels: channelMetrics,
    peak: maxPeak,
    clippedCount: totalClipped,
    originalFrames,
    tailMode,
    effects: effects.slice(),
  };
}
