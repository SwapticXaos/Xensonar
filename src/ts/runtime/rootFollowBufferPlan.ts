/* TS-MOD-14: Root-Follow Granular Worklet Render Plan & Bounded Buffer Shadow Transfer.
   BDAR recombination from:
   - Historical donor A (origin/reference/ts-400.2:
     src/features/xensonar/rootFollow/rootFollowGranularWorkletRenderPlan.ts):
     clean render-plan & window descriptor types + createRootFollowGranularWorkletRenderPlan /
     appendRootFollowGranularWorkletWindow.
   - Main carrier (src/audio/02_rfl_worklet.js Section 5: Gbe, F3, Vbe, Wbe, qbe, Qbe, B3, rL):
     bounded shadow PCM window extraction, WeakMap buffer identity keying, peak/RMS/512-stride
     checksum summaries, and transfer signature serialization.
   Built by tools/ts_module.cjs into __XenTs_rootFollowBufferPlan.
   Zone: WARM/COLD (descriptor & bounded buffer window preparation; zero DOM reads/writes). */

import type { RootFollowCrisisRenderEnvelope } from './rootFollowCrisisPolicy';

export type RootFollowGranularWorkletPlanMode = 'flowing' | 'fragment';

export interface RootFollowGranularPlanSettingsLike {
  readonly windowMs: number;
  readonly stepMs: number;
  readonly maxGrainsPerWindow: number;
  readonly microDensity: number;
  readonly jitter: number;
  readonly sourceSpread: number;
}

export interface RootFollowGranularWorkletPlanWindow {
  readonly id: string;
  readonly mode: RootFollowGranularWorkletPlanMode;
  readonly quality: 'base' | 'fragment';
  readonly windowStartSec: number;
  readonly windowDurationSec: number;
  readonly sourceOffsetSec: number;
  readonly sourceDurationSec: number;
  readonly playbackRate: number;
  readonly targetHz: number;
  readonly anchorHz: number;
  readonly densityScale: number;
}

export interface RootFollowGranularWorkletRenderPlan {
  readonly version: 1;
  readonly lane: 'root-follow-material-granular';
  readonly mode: RootFollowGranularWorkletPlanMode;
  readonly entryId: string;
  readonly audioNowSec: number;
  readonly transportAnchorSec: number;
  readonly desiredLoopDurationSec: number;
  readonly sourceDurationSec: number;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
  readonly crisis: Pick<
    RootFollowCrisisRenderEnvelope,
    'densityScale' | 'lateGrainStrategy' | 'staleWindowMs' | 'preventCatchUpStorm' | 'sourcePresetId'
  >;
  readonly tuning: {
    readonly grainWindowMs: number;
    readonly grainStepMs: number;
    readonly maxGrainsPerWindow: number;
    readonly microDensity: number;
    readonly jitter: number;
    readonly sourceSpread: number;
  };
  readonly windows: RootFollowGranularWorkletPlanWindow[];
  readonly preservesLegacyMaterialPath: true;
  readonly hasSampleBufferTransfer: boolean;
  readonly activeAudioPath: boolean;
}

export interface AudioBufferSliceLike {
  readonly sampleRate?: number;
  readonly length?: number;
  readonly duration?: number;
  readonly numberOfChannels?: number;
  copyFromChannel?(destination: Float32Array, channelNumber: number, bufferOffset?: number): void;
  getChannelData(channel: number): Float32Array;
}

export interface PcmSliceStats {
  readonly peak: number;
  readonly rms: number;
  readonly checksum: number;
}

export interface RootFollowShadowChannelWindow extends PcmSliceStats {
  readonly channelIndex: number;
  readonly frameCount: number;
  readonly data: Float32Array;
}

export interface RootFollowShadowChannelSummary extends PcmSliceStats {
  readonly channelIndex: number;
  readonly frameCount: number;
}

export interface RootFollowBufferShadowTransfer {
  readonly version: 1;
  readonly lane: 'root-follow-material-buffer-shadow';
  readonly entryId: string;
  readonly audioNowSec: number;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  readonly sourceFrameCount: number;
  readonly durationSec: number;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
  readonly transferStartFrame: number;
  readonly transferFrameCount: number;
  readonly transferDurationSec: number;
  readonly transferByteLength: number;
  readonly transferSignature: string;
  readonly transferKind: 'bounded-shadow-window';
  readonly channels: RootFollowShadowChannelWindow[];
  readonly preservesLegacyMaterialPath: true;
  readonly activeAudioPath: false;
  readonly hasSampleBufferTransfer: true;
  readonly transfersFullSourceBuffer: false;
}

export interface RootFollowBufferShadowSummary {
  readonly version: 1;
  readonly lane: 'root-follow-material-buffer-shadow';
  readonly entryId: string;
  readonly sampleRate: number;
  readonly numberOfChannels: number;
  readonly sourceFrameCount: number;
  readonly durationSec: number;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
  readonly transferStartFrame: number;
  readonly transferFrameCount: number;
  readonly transferDurationSec: number;
  readonly transferByteLength: number;
  readonly transferSignature: string;
  readonly channelSummaries: RootFollowShadowChannelSummary[];
  readonly preservesLegacyMaterialPath: true;
  readonly activeAudioPath: false;
  readonly hasSampleBufferTransfer: true;
  readonly transfersFullSourceBuffer: false;
}

export function clampBufferPlanNumber(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

export function createRootFollowGranularWorkletRenderPlan(args: {
  readonly mode: RootFollowGranularWorkletPlanMode;
  readonly entryId: string;
  readonly audioNowSec: number;
  readonly transportAnchorSec: number;
  readonly desiredLoopDurationSec: number;
  readonly sourceDurationSec: number;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
  readonly envelope: RootFollowCrisisRenderEnvelope;
  readonly settings: RootFollowGranularPlanSettingsLike;
  readonly hasSampleBufferTransfer?: boolean;
  readonly activeAudioPath?: boolean;
}): RootFollowGranularWorkletRenderPlan {
  return {
    version: 1,
    lane: 'root-follow-material-granular',
    mode: args.mode,
    entryId: args.entryId,
    audioNowSec: args.audioNowSec,
    transportAnchorSec: args.transportAnchorSec,
    desiredLoopDurationSec: args.desiredLoopDurationSec,
    sourceDurationSec: args.sourceDurationSec,
    loopStartSec: args.loopStartSec,
    loopEndSec: args.loopEndSec,
    crisis: {
      densityScale: args.envelope.densityScale,
      lateGrainStrategy: args.envelope.lateGrainStrategy,
      staleWindowMs: args.envelope.staleWindowMs,
      preventCatchUpStorm: args.envelope.preventCatchUpStorm,
      sourcePresetId: args.envelope.sourcePresetId,
    },
    tuning: {
      grainWindowMs: clampBufferPlanNumber(args.settings.windowMs, 4, 240),
      grainStepMs: clampBufferPlanNumber(args.settings.stepMs, 2, 240),
      maxGrainsPerWindow: Math.round(clampBufferPlanNumber(args.settings.maxGrainsPerWindow, 1, 256)),
      microDensity: clampBufferPlanNumber(args.settings.microDensity, 0, 8),
      jitter: clampBufferPlanNumber(args.settings.jitter, 0, 1),
      sourceSpread: clampBufferPlanNumber(args.settings.sourceSpread, 0, 1),
    },
    windows: [],
    preservesLegacyMaterialPath: true,
    hasSampleBufferTransfer: args.hasSampleBufferTransfer === true,
    activeAudioPath: args.activeAudioPath === true,
  };
}

export function appendRootFollowGranularWorkletWindow(
  plan: RootFollowGranularWorkletRenderPlan,
  windowArgs: {
    readonly id?: string;
    readonly mode: RootFollowGranularWorkletPlanMode;
    readonly quality: 'base' | 'fragment';
    readonly windowStartSec: number;
    readonly windowDurationSec: number;
    readonly sourceOffsetSec: number;
    readonly sourceDurationSec: number;
    readonly playbackRate: number;
    readonly targetHz: number;
    readonly anchorHz: number;
    readonly densityScale: number;
  }
): void {
  if (plan.windows.length >= 96) return;
  const windowStartSec = clampBufferPlanNumber(windowArgs.windowStartSec, 0, Number.MAX_SAFE_INTEGER);
  const windowDurationSec = clampBufferPlanNumber(windowArgs.windowDurationSec, 0.001, 8);
  const sourceOffsetSec = clampBufferPlanNumber(windowArgs.sourceOffsetSec, 0, Number.MAX_SAFE_INTEGER);
  const sourceDurationSec = clampBufferPlanNumber(windowArgs.sourceDurationSec, 0.001, 8);
  const playbackRate = clampBufferPlanNumber(windowArgs.playbackRate, 0.03125, 32);
  const targetHz = clampBufferPlanNumber(windowArgs.targetHz, 1, 20000);
  const anchorHz = clampBufferPlanNumber(windowArgs.anchorHz, 1, 20000);
  plan.windows.push({
    id: windowArgs.id || `${plan.entryId}:${plan.mode}:${Math.round(windowStartSec * 1000)}:${plan.windows.length}`,
    mode: windowArgs.mode,
    quality: windowArgs.quality,
    windowStartSec,
    windowDurationSec,
    sourceOffsetSec,
    sourceDurationSec,
    playbackRate,
    targetHz,
    anchorHz,
    densityScale: clampBufferPlanNumber(windowArgs.densityScale, 0, 1),
  });
}

const bufferIdentityIds = new WeakMap<object, number>();
let nextBufferIdentityId = 1;

export function getRootFollowBufferIdentityId(buffer: object): number {
  const existing = bufferIdentityIds.get(buffer);
  if (existing) return existing;
  const id = nextBufferIdentityId++;
  bufferIdentityIds.set(buffer, id);
  return id;
}

export function buildRootFollowBufferCacheKey(args: {
  readonly entryId: string;
  readonly buffer: AudioBufferSliceLike;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
}): string {
  return [
    args.entryId,
    getRootFollowBufferIdentityId(args.buffer),
    Math.max(1, Math.round(args.buffer.sampleRate || 44100)),
    Math.max(0, args.buffer.length || 0),
    Math.round(args.loopStartSec * 1e5),
    Math.round(args.loopEndSec * 1e5),
  ].join(':');
}

/** Computes peak, RMS, and 512-point stride checksum for a PCM channel slice. */
export function computePcmSliceStats(samples: Float32Array): PcmSliceStats {
  let peak = 0;
  let sumSq = 0;
  let checksum = 0;
  const stride = Math.max(1, Math.floor(samples.length / 512));
  for (let i = 0; i < samples.length; i += 1) {
    const sample = Number.isFinite(samples[i]) ? samples[i] : 0;
    const abs = Math.abs(sample);
    if (abs > peak) peak = abs;
    sumSq += sample * sample;
    if (i % stride === 0) {
      checksum = (checksum + Math.round((sample + 1) * 1000003) + i) % 2147483647;
    }
  }
  const rms = samples.length > 0 ? Math.sqrt(sumSq / samples.length) : 0;
  return {
    peak: Math.round(peak * 1e6) / 1e6,
    rms: Math.round(rms * 1e6) / 1e6,
    checksum,
  };
}

export function copyAudioBufferChannelSlice(
  buffer: AudioBufferSliceLike,
  channelIndex: number,
  startFrame: number,
  frameCount: number
): Float32Array {
  const out = new Float32Array(frameCount);
  if (typeof buffer.copyFromChannel === 'function') {
    buffer.copyFromChannel(out, channelIndex, startFrame);
    return out;
  }
  const src = buffer.getChannelData(channelIndex);
  out.set(src.subarray(startFrame, Math.min(src.length, startFrame + frameCount)));
  return out;
}

export function buildRootFollowBufferShadowTransfer(args: {
  readonly entryId: string;
  readonly audioNowSec: number;
  readonly buffer: AudioBufferSliceLike;
  readonly loopStartSec: number;
  readonly loopEndSec: number;
  readonly maxTransferFrames?: number;
  readonly maxChannels?: number;
  readonly diagnosticStats?: boolean;
}): RootFollowBufferShadowTransfer {
  const sampleRate = Math.max(1, Math.round(args.buffer.sampleRate || 44100));
  const sourceFrameCount = Math.max(0, args.buffer.length || 0);
  const durationSec = Math.max(0, args.buffer.duration || sourceFrameCount / sampleRate);
  const loopStartSec = clampBufferPlanNumber(args.loopStartSec, 0, Math.max(0, durationSec - 0.001));
  const loopEndSec = clampBufferPlanNumber(args.loopEndSec, loopStartSec + 0.001, Math.max(loopStartSec + 0.001, durationSec));
  const maxFrames = Math.max(512, Math.min(4194304, Math.round(args.maxTransferFrames ?? 8192)));
  const transferStartFrame = Math.max(0, Math.min(sourceFrameCount, Math.floor(loopStartSec * sampleRate)));
  const remainingFrames = Math.max(0, sourceFrameCount - transferStartFrame);
  const loopFrames = Math.max(1, Math.floor((loopEndSec - loopStartSec) * sampleRate));
  const transferFrameCount = Math.max(1, Math.min(maxFrames, remainingFrames || maxFrames, loopFrames || maxFrames));
  const numberOfChannels = Math.max(0, args.buffer.numberOfChannels || 0);
  const channelLimit = Math.max(1, Math.min(2, Math.round(args.maxChannels ?? 2)));
  const channels: RootFollowShadowChannelWindow[] = [];
  const collectStats = args.diagnosticStats !== false;

  for (let ch = 0; ch < Math.min(numberOfChannels, channelLimit); ch += 1) {
    const data = copyAudioBufferChannelSlice(args.buffer, ch, transferStartFrame, transferFrameCount);
    const stats = collectStats ? computePcmSliceStats(data) : { peak: 0, rms: 0, checksum: 0 };
    channels.push({ channelIndex: ch, frameCount: data.length, data, ...stats });
  }

  const transferByteLength = channels.reduce((acc, ch) => acc + ch.data.byteLength, 0);
  const combinedChecksum = channels.reduce((acc, ch) => (acc + ch.checksum + ch.channelIndex) % 2147483647, 0);
  const transferSignature = [
    args.entryId,
    sampleRate,
    numberOfChannels,
    sourceFrameCount,
    Math.round(loopStartSec * 1000),
    Math.round(loopEndSec * 1000),
    transferStartFrame,
    transferFrameCount,
    combinedChecksum,
  ].join(':');

  return {
    version: 1,
    lane: 'root-follow-material-buffer-shadow',
    entryId: args.entryId,
    audioNowSec: args.audioNowSec,
    sampleRate,
    numberOfChannels,
    sourceFrameCount,
    durationSec,
    loopStartSec,
    loopEndSec,
    transferStartFrame,
    transferFrameCount,
    transferDurationSec: transferFrameCount / sampleRate,
    transferByteLength,
    transferSignature,
    transferKind: 'bounded-shadow-window',
    channels,
    preservesLegacyMaterialPath: true,
    activeAudioPath: false,
    hasSampleBufferTransfer: true,
    transfersFullSourceBuffer: false,
  };
}

export function summarizeRootFollowBufferShadowTransfer(
  transfer: RootFollowBufferShadowTransfer
): RootFollowBufferShadowSummary {
  return {
    version: 1,
    lane: transfer.lane,
    entryId: transfer.entryId,
    sampleRate: transfer.sampleRate,
    numberOfChannels: transfer.numberOfChannels,
    sourceFrameCount: transfer.sourceFrameCount,
    durationSec: Math.round(transfer.durationSec * 1e4) / 1e4,
    loopStartSec: Math.round(transfer.loopStartSec * 1e4) / 1e4,
    loopEndSec: Math.round(transfer.loopEndSec * 1e4) / 1e4,
    transferStartFrame: transfer.transferStartFrame,
    transferFrameCount: transfer.transferFrameCount,
    transferDurationSec: Math.round(transfer.transferDurationSec * 1e4) / 1e4,
    transferByteLength: transfer.transferByteLength,
    transferSignature: transfer.transferSignature,
    channelSummaries: transfer.channels.map((ch) => ({
      channelIndex: ch.channelIndex,
      frameCount: ch.frameCount,
      peak: ch.peak,
      rms: ch.rms,
      checksum: ch.checksum,
    })),
    preservesLegacyMaterialPath: transfer.preservesLegacyMaterialPath,
    activeAudioPath: transfer.activeAudioPath,
    hasSampleBufferTransfer: transfer.hasSampleBufferTransfer,
    transfersFullSourceBuffer: transfer.transfersFullSourceBuffer,
  };
}
