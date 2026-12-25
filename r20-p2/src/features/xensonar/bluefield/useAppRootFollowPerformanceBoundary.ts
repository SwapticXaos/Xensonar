import { useEffect } from 'react';
import type { MaterialEntry } from '../../l3lab/materialLibrary';
import type { MaterialLoopTimeMode } from '../material/materialLoopMath';
import type { RootFollowBankEntryConfig } from '../rootFollow/rootFollowTypes';
import type { RootFollowGranularSettings } from '../rootFollow/rootFollowGranularSettings';
import type { RootFollowImpulseRasterClockMode } from '../rootFollow/rootFollowImpulseRasterPolicy';
import type { RootFollowRuntimeBoundaryRefs } from '../rootFollow/rootFollowRuntimeBoundary';
import type { RootFollowRuntimePolicy } from '../performanceCrisis/performanceCrisisRuntimePolicies';
import { useRootFollowPlaybackRuntimeBoundary } from '../rootFollow/useRootFollowRuntimeBoundary';
import { primeRootFollowWorkletLiveness } from '../rootFollow/rootFollowWorkletShadowBridge';

export function useAppRootFollowPerformanceBoundary(args: {
  audioCtx: AudioContext | null;
  nexusActive: boolean;
  rootFollowLoopActive: boolean;
  selectedRootFollowLoop: MaterialEntry | null;
  selectedRootFollowLoopConfig: RootFollowBankEntryConfig | null;
  quantizeBpm: number;
  rootFollowLoopTimeMode: MaterialLoopTimeMode;
  rootFollowLoopVolume: number;
  rootFollowLoopGranulationMode: 'flowing' | 'grainy';
  rootFollowGranularSettings: RootFollowGranularSettings;
  rootFollowImpulsRasterEvery: number;
  rootFollowImpulsRasterCycleDiv: number;
  rootFollowImpulsRasterClockMode: RootFollowImpulseRasterClockMode;
  rootFollowImpulsRasterPattern: number[];
  refs: RootFollowRuntimeBoundaryRefs;
  trafficRef: { current: unknown };
  getRhythmBus: (ctx: AudioContext) => AudioNode;
  ensureMyzelPostFxRouter: (ctx: AudioContext) => void;
  getForgeSend: () => GainNode | null;
  rootFollowPreviewActive: boolean;
  rootFollowPlayfieldInside: boolean;
  getCurrentRootHz: () => number;
  getAudioPressureBias?: () => number;
  rootFollowPolicy?: RootFollowRuntimePolicy;
  voiceEngineMode: string;
}) {
  useRootFollowPlaybackRuntimeBoundary({
    audioCtx: args.audioCtx,
    nexusActive: args.nexusActive,
    rootFollowLoopActive: args.rootFollowLoopActive,
    selectedRootFollowLoop: args.selectedRootFollowLoop,
    selectedRootFollowLoopConfig: args.selectedRootFollowLoopConfig,
    quantizeBpm: args.quantizeBpm,
    rootFollowLoopTimeMode: args.rootFollowLoopTimeMode,
    rootFollowLoopVolume: args.rootFollowLoopVolume,
    rootFollowLoopGranulationMode: args.rootFollowLoopGranulationMode,
    rootFollowGranularSettings: args.rootFollowGranularSettings,
    rootFollowImpulsRasterEvery: args.rootFollowImpulsRasterEvery,
    rootFollowImpulsRasterCycleDiv: args.rootFollowImpulsRasterCycleDiv,
    rootFollowImpulsRasterClockMode: args.rootFollowImpulsRasterClockMode,
    rootFollowImpulsRasterPattern: args.rootFollowImpulsRasterPattern,
    refs: args.refs,
    trafficRef: args.trafficRef,
    getRhythmBus: args.getRhythmBus,
    ensureMyzelPostFxRouter: args.ensureMyzelPostFxRouter,
    getForgeSend: args.getForgeSend,
    rootFollowPreviewActive: args.rootFollowPreviewActive,
    rootFollowPlayfieldInside: args.rootFollowPlayfieldInside,
    playfieldCursorInside: args.rootFollowPreviewActive || args.rootFollowPlayfieldInside,
    getCurrentRootHz: args.getCurrentRootHz,
    getAudioPressureBias: args.getAudioPressureBias,
    rootFollowPolicy: args.rootFollowPolicy,
  });

  useEffect(() => {
    const mode = args.voiceEngineMode;
    const shouldPrime =
      mode === 'worklet-stable-lane-pilot' ||
      mode === 'worklet-stable-lane-primary-audition' ||
      mode === 'worklet-granular-pilot' ||
      mode === 'worklet-granular-primary-candidate' ||
      mode === 'worklet-direct-pilot' ||
      mode === 'worklet-shadow' ||
      mode === 'worklet-granular-shadow' ||
      mode === 'worklet-buffer-shadow';
    if (!shouldPrime || !args.audioCtx) return;
    void primeRootFollowWorkletLiveness({
      ctx: args.audioCtx,
      trafficRef: args.trafficRef,
      reason: 'root-follow-worklet-liveness-prime',
    });
  }, [args.audioCtx, args.voiceEngineMode, args.trafficRef]);
}
