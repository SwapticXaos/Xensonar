import type {
  RootFollowMaterialRenderArgs,
  RootFollowMaterialRenderResult,
  RootFollowPlaybackRefs,
} from "./rootFollowRendererTypes";
import {
  buildRootFollowMaterialWindowRenderPlan,
  executeRootFollowMaterialWindowRenderPlan,
  type RootFollowMaterialWindowRenderPlan,
} from "./rootFollowMaterialRenderPlan";
import { getEffectiveMaterialLoopBars } from "../material/materialLoopMath";
import { clamp } from "../rooms/resonanceRuntimeMath";
import { markAudioTrafficEvent } from "../audioTraffic/audioTrafficForensics";
import { recordAudioPressureAdaptiveAction } from "../../../core/audio/audioPressureMap";
import {
  buildRootFollowGranularRenderTuning,
  resolveRootFollowGranularSettings,
} from "./rootFollowGranularSettings";
import {
  firstRootFollowSliceOnGridAtOrAfter,
} from "./rootFollowMicroCutSafety";
import {
  makeRootFollowMaterialAudioNodeRegistrar,
  makeRootFollowMaterialGrainRegistrar,
} from "./rootFollowAudioNodeRegistry";
import {
  applyRootFollowCrisisDensityToGranularSettings,
  buildRootFollowCrisisRenderEnvelope,
  resolveRootFollowLateWindowStart,
  type RootFollowCrisisRenderEnvelope,
} from "./rootFollowCrisisRenderPolicy";
import {
  appendRootFollowGranularWorkletPlanWindow,
  createRootFollowGranularWorkletRenderPlan,
  type RootFollowGranularWorkletRenderPlan,
} from "./rootFollowGranularWorkletRenderPlan";
import {
  createRootFollowSampleBufferWorkletShadowTransfer,
  describeRootFollowSampleBufferTransferIdentity,
} from "./rootFollowSampleBufferWorkletShadowTransfer";
import {
  getRootFollowWorkletShadowBridgeSnapshot,
  publishRootFollowWorkletBufferShadowTransfer,
  publishRootFollowWorkletGranularPilotBufferAndPlan,
  publishRootFollowWorkletGranularRenderPlan,
  publishRootFollowWorkletStableLaneBufferAndPlan,
  summarizeRootFollowWorkletPilotHealth,
} from "./rootFollowWorkletShadowBridge";
import { resolveRootFollowLegacyReliefGate } from "./rootFollowLegacyReliefGateContract";
import {
  getDirtyRootFollowWalze,
  peekDirtyRootFollowWalze,
} from "./rootFollowDirtyMaschine";
import { resolveRootFollowMaterialImpulseRasterRuntime } from "./rootFollowMaterialImpulseRasterRuntime";
import {
  hasNativeRootFollowMaterialBridge,
  hasNativeRootFollowResidentStateBridge,
  tryNativeRootFollowMaterialWindows,
  tryNativeRootFollowResidentState,
  type NativeRootFollowMaterialWindowRequest,
} from './nativeRootFollowMaterialBridge';
import { executeNativeOwnedRootFollowForgeAux } from './nativeRootFollowMaterialForgeAux';
import {
  buildRootFollowStableLaneStatePlan,
  resolveRootFollowSafeVoiceEngineMode,
  rootFollowVoiceEngineLeavesMaterialOwnershipAvailable,
  resolveRootFollowStableLaneBlend,
  rootFollowVoiceEngineNeedsWorkletHealth,
  shouldRelieveLegacyRootFollowMaterialSlice,
  type RootFollowStableLaneWorkletPlan,
} from './rootFollowLaneOwnershipPolicy';
import { prepareRawResident, rawResidentCandidateEnabled, tryRawResident } from './rawResident/rawResidentBridge';

function wrapModulo(value: number, modulus: number) {
  if (!Number.isFinite(value) || !Number.isFinite(modulus) || modulus <= 0)
    return 0;
  const wrapped = value % modulus;
  return wrapped < 0 ? wrapped + modulus : wrapped;
}

const EMPTY_ROOT_FOLLOW_WORKLET_PILOT_HEALTH =
  summarizeRootFollowWorkletPilotHealth(null);
const LEGACY_ONLY_STABLE_LANE_BLEND = Object.freeze({
  legacyBlend: 1,
  stableLaneBlend: 0,
  stableLaneProven: false,
  stableLaneReliefReady: false,
  stableLaneWarmupReason: null,
  fallbackReason: null,
});

function markStableLaneLegacyRelief(args: {
  refs: RootFollowPlaybackRefs;
  ctx: AudioContext;
  mode: "flowing" | "fragment";
  reason: string;
  targetHz: number;
  anchorHz: number;
  playbackRate: number;
  windowStart: number;
  windowDur: number;
  stableLaneBlend: number;
  legacyBlend: number;
  stableLaneReliefReady: boolean;
  stableLaneRenderedFrameCount: number;
  stableLaneRenderedFrameDelta: number;
  stableLaneActiveRenderQuantumCount: number;
  activeRenderQuantumCount: number;
  lastStableLaneFrameAdvanceAtMs: number | null;
}) {
  markAudioTrafficEvent(args.refs.trafficRef?.current, {
    subsystem: "root-follow",
    kind: "worklet-stable-lane-relieves-legacy-slice",
    audioNowSec: args.ctx.currentTime,
    detail: {
      mode: args.mode,
      reason: args.reason,
      targetHz: args.targetHz,
      anchorHz: args.anchorHz,
      playbackRate: args.playbackRate,
      windowStart: args.windowStart,
      windowDur: args.windowDur,
      stableLaneBlend: args.stableLaneBlend,
      legacyBlend: args.legacyBlend,
      stableLaneReliefReady: args.stableLaneReliefReady,
      legacyReliefGate: "stable-lane-sustained-relief",
      stableLaneRenderedFrameCount: args.stableLaneRenderedFrameCount,
      stableLaneRenderedFrameDelta: args.stableLaneRenderedFrameDelta,
      stableLaneActiveRenderQuantumCount:
        args.stableLaneActiveRenderQuantumCount,
      activeRenderQuantumCount: args.activeRenderQuantumCount,
      lastStableLaneFrameAdvanceAtMs: args.lastStableLaneFrameAdvanceAtMs,
      expectedEffect:
        "less-main-thread-root-material-slice-spawning-after-sustained-worklet-proof",
    },
  });
}

function applyMaterialLateSliceResync(args: {
  ctx: AudioContext;
  refs: RootFollowPlaybackRefs;
  nextSliceStart: number;
  transportAnchor: number;
  sliceStepSec: number;
  minimumLeadInSec: number;
  mode: "flowing" | "fragment";
  envelope: RootFollowCrisisRenderEnvelope;
}) {
  const result = resolveRootFollowLateWindowStart({
    nextSliceStart: args.nextSliceStart,
    currentTime: args.ctx.currentTime,
    transportAnchor: args.transportAnchor,
    stepSec: args.sliceStepSec,
    minimumLeadInSec: args.minimumLeadInSec,
    envelope: args.envelope,
  });
  if (result.action !== "on-time") {
    markAudioTrafficEvent(args.refs.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "late-slice-resync",
      audioNowSec: args.ctx.currentTime,
      detail: {
        mode: args.mode,
        action: result.action,
        stale: result.stale,
        lateByMs: result.lateByMs,
        previousNextSliceStart: args.nextSliceStart,
        resyncedNextSliceStart: result.nextSliceStart,
        staleWindowMs: args.envelope.staleWindowMs,
        lateGrainStrategy: args.envelope.lateGrainStrategy,
        densityScale: args.envelope.densityScale,
      },
    });
    recordAudioPressureAdaptiveAction("root-follow-late-slice-resync");
  }
  return result.nextSliceStart;
}

export function prepareRootFollowMaterialResidentCandidate(args: {
  ctx: AudioContext;
  entry: RootFollowMaterialRenderArgs['entry'];
  refs: RootFollowPlaybackRefs;
  dynamicRefs: RootFollowMaterialRenderArgs['dynamicRefs'];
  rootFollowPolicy?: RootFollowMaterialRenderArgs['rootFollowPolicy'];
  impulseRasterActive: boolean;
}) {
  if (!rawResidentCandidateEnabled()) return false;
  const buffer = args.refs.cacheRef.current.get(args.entry.id);
  if (!buffer) return false;
  const granularSettings = resolveRootFollowGranularSettings(
    args.dynamicRefs.granularSettingsRef.current,
    args.dynamicRefs.granulationModeRef.current,
  );
  const eligible =
    !hasNativeRootFollowMaterialBridge() &&
    (granularSettings.qualityMode === 'base' || granularSettings.qualityMode === 'fragment') &&
    !args.impulseRasterActive &&
    rootFollowVoiceEngineLeavesMaterialOwnershipAvailable(args.rootFollowPolicy?.voiceEngineMode);
  return prepareRawResident({
    ctx: args.ctx,
    refs: args.refs,
    buffer,
    entryId: args.entry.id,
    eligible,
    mode: granularSettings.qualityMode,
  });
}

export async function scheduleRootFollowMaterialWindow(
  args: RootFollowMaterialRenderArgs,
): Promise<RootFollowMaterialRenderResult> {
  const {
    ctx,
    entry,
    quantizeBpm,
    rootFollowLoopTimeMode,
    refs,
    dynamicRefs,
    transportAnchor,
  } = args;
  const buffer = refs.cacheRef.current.get(entry.id);
  if (!buffer || !refs.gainRef.current) {
    return {
      nextSliceStart: args.nextSliceStart,
      sessionAnchorHz: args.sessionAnchorHz,
      materialSmoothedRootHz: args.materialSmoothedRootHz ?? null,
      delayMs: 16,
    };
  }

  let scheduledGainCleanupMs = 1200;
  const registerNode = makeRootFollowMaterialAudioNodeRegistrar({
    refs,
    getCleanupDelayMs: () => scheduledGainCleanupMs,
  });
  const registerGrain = makeRootFollowMaterialGrainRegistrar({
    refs,
    getCleanupDelayMs: () => scheduledGainCleanupMs,
  });
  const nativeMaterialBridgeActive = hasNativeRootFollowMaterialBridge();

  const barDur = (60 / Math.max(40, quantizeBpm || 108)) * 4;
  const interpretedBars = getEffectiveMaterialLoopBars(
    entry,
    rootFollowLoopTimeMode,
  );
  const baseDesiredLoopDur = Math.max(0.25, barDur * interpretedBars);
  const impulseRasterRuntime = resolveRootFollowMaterialImpulseRasterRuntime({
    baseDesiredLoopDur,
    transportAnchor,
    impulseRasterWindow: args.impulseRasterWindow ?? null,
  });
  const {
    impulseRasterWindow,
    desiredLoopDur,
    materialTransportAnchor,
    materialRenderHorizonEnd,
    impulseRasterSpeedFactor,
    clockInterpretation: impulseRasterClockInterpretation,
  } = impulseRasterRuntime;
  const loopStart = Math.max(
    0,
    Math.min(buffer.duration - 0.01, entry.loopStartSec ?? 0),
  );
  const loopEnd = Math.max(
    loopStart + 0.01,
    Math.min(buffer.duration, entry.loopEndSec ?? buffer.duration),
  );
  const sourceDuration = Math.max(0.01, loopEnd - loopStart);

  const granulationMode = dynamicRefs.granulationModeRef.current;
  const crisisEnvelope = buildRootFollowCrisisRenderEnvelope({
    policy: args.rootFollowPolicy,
    pressureBias: args.audioPressureBias ?? 0,
  });
  const granularSettings = applyRootFollowCrisisDensityToGranularSettings({
    settings: resolveRootFollowGranularSettings(
      dynamicRefs.granularSettingsRef.current,
      granulationMode,
    ),
    envelope: crisisEnvelope,
  });
  const granularTuning = buildRootFollowGranularRenderTuning(granularSettings);
  const dirtyDrosselDefaultEnabled = true;

  // The dedicated Raw owner bypasses Main grain/node construction. Existing native
  // and special audition owners retain priority; impulse remains legacy.
  if (rawResidentCandidateEnabled()) {
    const residentToken = refs.tokenRef.current;
    const eligible = !nativeMaterialBridgeActive && (granularSettings.qualityMode === 'base' || granularSettings.qualityMode === 'fragment') && !impulseRasterWindow &&
      rootFollowVoiceEngineLeavesMaterialOwnershipAvailable(args.rootFollowPolicy?.voiceEngineMode);
    // Do not construct the cached Dirty graph for another owner: special auditions
    // first choose their blend destination below, and native owns its own route.
    const dirty = eligible ? getDirtyRootFollowWalze(ctx, refs.gainRef.current) : null;
    if (dirty) {
      dirty.drosselnWalzeBedOnly();
      dirty.setElasticGain(Math.max(.0001, Math.min(.32, dynamicRefs.volumeRef.current * .92)), .038);
    }
    const stepSec = granularSettings.stepMs / 1000;
    const firstWindowSec = Math.max(args.nextSliceStart, firstRootFollowSliceOnGridAtOrAfter({
      transportAnchor:materialTransportAnchor, stepSec,
      earliestStart:Math.max(ctx.currentTime + granularSettings.startLeadMs / 1000, materialTransportAnchor),
    }));
    const resident = await tryRawResident({ctx, refs, buffer, entryId:entry.id, destination:dirty?.getElasticDestination() ?? refs.gainRef.current, eligible,
      firstWindowSec, program:{mode:granularSettings.qualityMode,transportAnchorSec:materialTransportAnchor, desiredLoopDurationSec:desiredLoopDur,
        loopStartSec:loopStart, loopEndSec:loopEnd, stepSec, windowSec:granularSettings.windowMs / 1000,
        rawTargetHz:clamp(dynamicRefs.getCurrentRootHzRef.current(),27.5,3520), entryRootHz:entry.rootHz ?? null,
        sessionAnchorHz:args.sessionAnchorHz, smoothedRootHz:args.materialSmoothedRootHz ?? null, tuning:granularTuning}});
    if (refs.tokenRef.current !== residentToken || !refs.gainRef.current) return {nextSliceStart:args.nextSliceStart,sessionAnchorHz:args.sessionAnchorHz,materialSmoothedRootHz:args.materialSmoothedRootHz ?? null,delayMs:20};
    if (resident.handled) return {nextSliceStart:firstWindowSec,sessionAnchorHz:args.sessionAnchorHz,
      materialSmoothedRootHz:args.materialSmoothedRootHz ?? null,delayMs:20};
    if (resident.resume) args = {...args,...resident.resume};
  }

  // Resident XNC-RFL already owns a continuous granular lattice. Once that owner is
  // confirmed, compile only the latest musical state here and leave before creating
  // Browser window/slice/grain plans, shadow transfers, blend nodes or diagnostic
  // worklet plans. The old window bridge remains the warm fallback while the resident
  // asset/program handoff is still pending.
  if (
    hasNativeRootFollowResidentStateBridge() &&
    granularSettings.qualityMode === 'base' &&
    !impulseRasterWindow
  ) {
    const residentStepSec = granularSettings.stepMs / 1000;
    const residentWindowSec = granularSettings.windowMs / 1000;
    const residentMinimumLeadSec = granularSettings.startLeadMs / 1000;
    const residentLeadSec = Math.max(0.012, Math.min(0.08, residentStepSec));
    const residentEarliestStart = Math.max(
      ctx.currentTime + residentMinimumLeadSec,
      materialTransportAnchor,
    );
    let residentNextSliceStart = Math.max(
      args.nextSliceStart,
      firstRootFollowSliceOnGridAtOrAfter({
        transportAnchor: materialTransportAnchor,
        stepSec: residentStepSec,
        earliestStart: residentEarliestStart,
      }),
    );
    if (residentNextSliceStart < ctx.currentTime - residentWindowSec) {
      residentNextSliceStart = firstRootFollowSliceOnGridAtOrAfter({
        transportAnchor: materialTransportAnchor,
        stepSec: residentStepSec,
        earliestStart: ctx.currentTime + residentMinimumLeadSec,
      });
    }
    residentNextSliceStart = applyMaterialLateSliceResync({
      ctx,
      refs,
      nextSliceStart: residentNextSliceStart,
      transportAnchor: materialTransportAnchor,
      sliceStepSec: residentStepSec,
      minimumLeadInSec: residentMinimumLeadSec,
      mode: 'flowing',
      envelope: crisisEnvelope,
    });

    const residentState = buildRootFollowStableLaneStatePlan({
      ctx,
      entryId: entry.id,
      loopStart,
      loopEnd,
      sourceDuration,
      desiredLoopDur,
      transportAnchor: materialTransportAnchor,
      planSequence: Math.max(1, Math.floor(ctx.currentTime * 1000)),
      sessionAnchorHz: args.sessionAnchorHz,
      previousSmoothedRootHz: args.materialSmoothedRootHz ?? null,
      rawLiveTargetHz: clamp(dynamicRefs.getCurrentRootHzRef.current(), 27.5, 3520),
      stepSec: residentStepSec,
      densityScale: crisisEnvelope.densityScale,
      gainBase: 1,
      stableLaneBlend: 1,
      legacyBlend: 0,
    });
    const residentResult = await tryNativeRootFollowResidentState({
      entryId: entry.id,
      buffer,
      loopStartSec: loopStart,
      loopEndSec: loopEnd,
      desiredLoopDurationSec: desiredLoopDur,
      sourceOffsetSec: residentState.plan.sourceOffsetSec,
      playbackRate: residentState.plan.playbackRate,
      volume: dynamicRefs.volumeRef.current,
      leadSec: residentLeadSec,
      requestedAtMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    });
    if (residentResult.owned) {
      markAudioTrafficEvent(refs.trafficRef?.current, {
        subsystem: 'root-follow',
        kind: 'grain-window',
        audioNowSec: ctx.currentTime,
        detail: {
          mode: 'flowing',
          entryId: entry.id,
          routing: 'xnc-resident-rfl-direct-state',
          reason: residentResult.reason ?? null,
          playbackRate: residentState.plan.playbackRate,
          targetHz: residentState.plan.targetHz,
          sourceOffsetSec: residentState.plan.sourceOffsetSec,
        },
      });
      const nextSliceStart = residentNextSliceStart + residentStepSec;
      const delayFloorMs = impulseRasterWindow ? 8 : 16;
      const delayMs = Math.max(
        delayFloorMs,
        Math.min(250, residentStepSec * 500),
      );
      return {
        nextSliceStart,
        sessionAnchorHz: residentState.sessionAnchorHz,
        materialSmoothedRootHz: residentState.materialSmoothedRootHz,
        delayMs,
      };
    }
  }

  const requestedRootFollowVoiceEngineMode =
    args.rootFollowPolicy?.voiceEngineMode ?? "legacy";
  const safeRootFollowVoiceEngineMode = resolveRootFollowSafeVoiceEngineMode(
    requestedRootFollowVoiceEngineMode,
  );
  const granularWorkletPrimaryCandidateEnabled =
    safeRootFollowVoiceEngineMode ===
    "worklet-granular-primary-candidate";
  const stableLanePrimaryAuditionEnabled =
    safeRootFollowVoiceEngineMode ===
    "worklet-stable-lane-primary-audition";
  const stableLaneWorkletPilotEnabled =
    safeRootFollowVoiceEngineMode === "worklet-stable-lane-pilot" ||
    stableLanePrimaryAuditionEnabled;
  const granularWorkletPilotEnabled =
    safeRootFollowVoiceEngineMode === "worklet-granular-pilot" ||
    stableLaneWorkletPilotEnabled ||
    granularWorkletPrimaryCandidateEnabled;
  const granularWorkletBufferShadowEnabled =
    safeRootFollowVoiceEngineMode === "worklet-buffer-shadow";
  const granularWorkletShadowEnabled =
    safeRootFollowVoiceEngineMode === "worklet-granular-shadow" ||
    granularWorkletBufferShadowEnabled ||
    granularWorkletPilotEnabled;
  if (requestedRootFollowVoiceEngineMode !== safeRootFollowVoiceEngineMode) {
    markAudioTrafficEvent(refs.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "worklet-material-engine-demoted",
      audioNowSec: ctx.currentTime,
      detail: {
        requestedRootFollowVoiceEngineMode,
        safeRootFollowVoiceEngineMode,
        reason: "electron-browser-reference-restore-keeps-worklet-auditions-out-of-default-material-path",
      },
    });
  }
  const granularWorkletPilotHealth = rootFollowVoiceEngineNeedsWorkletHealth(
    safeRootFollowVoiceEngineMode,
  )
    ? summarizeRootFollowWorkletPilotHealth(
        getRootFollowWorkletShadowBridgeSnapshot(ctx),
      )
    : EMPTY_ROOT_FOLLOW_WORKLET_PILOT_HEALTH;
  const stableLaneBlend = stableLaneWorkletPilotEnabled
    ? resolveRootFollowStableLaneBlend({
        enabled: true,
        stableLanePlanAcked: granularWorkletPilotHealth.stableLanePlanAcked,
        stableLaneBufferAcked: granularWorkletPilotHealth.stableLaneBufferAcked,
        stableLaneRenderedFrameCount:
          granularWorkletPilotHealth.stableLaneRenderedFrameCount,
        stableLaneRenderedFrameDelta:
          granularWorkletPilotHealth.stableLaneRenderedFrameDelta,
        stableLaneActiveRenderQuantumCount:
          granularWorkletPilotHealth.stableLaneActiveRenderQuantumCount,
        activeRenderQuantumCount:
          granularWorkletPilotHealth.activeRenderQuantumCount,
        lastStableLaneFrameAdvanceAtMs:
          granularWorkletPilotHealth.lastStableLaneFrameAdvanceAtMs,
        processLoopActive: granularWorkletPilotHealth.processLoopActive,
        processorErrorCount: granularWorkletPilotHealth.processorErrorCount,
        lastMessageAtMs: granularWorkletPilotHealth.lastMessageAtMs,
        lastStableLaneAckAtMs: granularWorkletPilotHealth.lastStableLaneAckAtMs,
        primaryAudition: stableLanePrimaryAuditionEnabled,
      })
    : LEGACY_ONLY_STABLE_LANE_BLEND;
  const granularWorkletPrimaryCanMuteLegacy =
    granularWorkletPrimaryCandidateEnabled &&
    granularWorkletPilotHealth.pilotHealth === "pilot-ready" &&
    granularWorkletPilotHealth.granularAccepted > 0 &&
    granularWorkletPilotHealth.granularBufferAvailable;
  const legacyReliefGate = resolveRootFollowLegacyReliefGate({
    stableLaneEnabled: stableLaneWorkletPilotEnabled,
    stableLaneProven: stableLaneBlend.stableLaneProven,
    stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
    stableLaneWarmupReason: stableLaneBlend.stableLaneWarmupReason,
    fallbackReason: stableLaneBlend.fallbackReason,
    primaryCandidateCanMuteLegacy: granularWorkletPrimaryCanMuteLegacy,
    stableLanePrimaryAuditionReady:
      stableLanePrimaryAuditionEnabled &&
      stableLaneBlend.stableLaneProven &&
      stableLaneBlend.legacyBlend <= 0.001,
  });
  const legacyBaseDestination =
    stableLaneWorkletPilotEnabled && stableLaneBlend.legacyBlend < 0.999
      ? (() => {
          const legacyBlendGain = ctx.createGain();
          legacyBlendGain.gain.value = 1;
          if (typeof legacyBlendGain.gain.setTargetAtTime === "function") {
            legacyBlendGain.gain.setTargetAtTime(
              stableLaneBlend.legacyBlend,
              ctx.currentTime,
              0.055,
            );
          } else {
            legacyBlendGain.gain.value = stableLaneBlend.legacyBlend;
          }
          legacyBlendGain.connect(refs.gainRef.current!);
          registerNode(legacyBlendGain);
          markAudioTrafficEvent(refs.trafficRef?.current, {
            subsystem: "root-follow",
            kind: "worklet-stable-lane-blend",
            audioNowSec: ctx.currentTime,
            detail: {
              legacyBlend: stableLaneBlend.legacyBlend,
              stableLaneBlend: stableLaneBlend.stableLaneBlend,
              stableLaneProven: stableLaneBlend.stableLaneProven,
              stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
              stableLaneWarmupReason: stableLaneBlend.stableLaneWarmupReason,
              stableLaneFallbackReason: stableLaneBlend.fallbackReason,
              stableLaneRenderedFrameCount:
                granularWorkletPilotHealth.stableLaneRenderedFrameCount,
              stableLaneRenderedFrameDelta:
                granularWorkletPilotHealth.stableLaneRenderedFrameDelta,
              stableLaneActiveRenderQuantumCount:
                granularWorkletPilotHealth.stableLaneActiveRenderQuantumCount,
              activeRenderQuantumCount:
                granularWorkletPilotHealth.activeRenderQuantumCount,
              lastStableLaneFrameAdvanceAtMs:
                granularWorkletPilotHealth.lastStableLaneFrameAdvanceAtMs,
              rootFollowVoiceEngineMode: safeRootFollowVoiceEngineMode,
              requestedRootFollowVoiceEngineMode,
              legacyReliefGate,
              legacyReliefGateSource:
                legacyReliefGate === "stable-lane-primary-audition"
                  ? "stable-lane-primary-audition"
                  : legacyReliefGate === "stable-lane-sustained-relief"
                    ? "stable-lane-sustained-relief"
                    : legacyReliefGate === "stable-lane-warmup"
                      ? "stable-lane-warmup"
                      : legacyReliefGate === "stable-lane-fallback"
                        ? "stable-lane-fallback"
                        : "no-relief",
              stableLanePlanAcked:
                granularWorkletPilotHealth.stableLanePlanAcked,
              stableLaneBufferAcked:
                granularWorkletPilotHealth.stableLaneBufferAcked,
            },
          });
          return legacyBlendGain;
        })()
      : refs.gainRef.current;
  const dirtyDrossel =
    dirtyDrosselDefaultEnabled && legacyBaseDestination
      ? getDirtyRootFollowWalze(ctx, legacyBaseDestination)
      : null;
  if (dirtyDrossel) {
    // Default path is the original Root-Follow granular renderer through a dirty
    // drossel bus. The Crazy Flutter walze bed stays muted unless a future variant
    // explicitly calls feuern(...).
    dirtyDrossel.drosselnWalzeBedOnly();
    dirtyDrossel.setElasticGain(
      Math.max(0.0001, Math.min(0.32, dynamicRefs.volumeRef.current * 0.92)),
      0.038,
    );
  } else {
    peekDirtyRootFollowWalze(ctx)?.drosseln();
  }
  const legacyDestination = dirtyDrossel
    ? dirtyDrossel.getElasticDestination()
    : legacyBaseDestination;
  let stableLanePlanSequence = Math.max(1, Math.floor(ctx.currentTime * 1000));
  let stableLanePlan: RootFollowStableLaneWorkletPlan | null = null;
  let granularWorkletPlan: RootFollowGranularWorkletRenderPlan | null =
    granularWorkletShadowEnabled && !stableLaneWorkletPilotEnabled
      ? createRootFollowGranularWorkletRenderPlan({
          mode:
            granularSettings.qualityMode === "fragment"
              ? "fragment"
              : "flowing",
          entryId: entry.id,
          audioNowSec: ctx.currentTime,
          transportAnchorSec: materialTransportAnchor,
          desiredLoopDurationSec: desiredLoopDur,
          sourceDurationSec: sourceDuration,
          loopStartSec: loopStart,
          loopEndSec: loopEnd,
          envelope: crisisEnvelope,
          settings: granularSettings,
          hasSampleBufferTransfer:
            granularWorkletBufferShadowEnabled || granularWorkletPilotEnabled,
          activeAudioPath: granularWorkletPilotEnabled,
        })
      : null;

  const granularWorkletBufferTransfer =
    granularWorkletBufferShadowEnabled ||
    (granularWorkletPilotEnabled && !stableLaneWorkletPilotEnabled)
      ? createRootFollowSampleBufferWorkletShadowTransfer({
          entryId: entry.id,
          audioNowSec: ctx.currentTime,
          buffer,
          loopStartSec: loopStart,
          loopEndSec: loopEnd,
        })
      : null;
  const stableLaneTransferIdentity = stableLaneWorkletPilotEnabled
    ? describeRootFollowSampleBufferTransferIdentity({
        entryId: entry.id,
        buffer,
        loopStartSec: loopStart,
        loopEndSec: loopEnd,
      })
    : null;
  const createStableLaneTransfer = stableLaneWorkletPilotEnabled
    ? () => {
        const loopFrameCount = Math.max(
          512,
          Math.ceil((loopEnd - loopStart) * Math.max(1, buffer.sampleRate || 44100)),
        );
        return createRootFollowSampleBufferWorkletShadowTransfer({
          entryId: entry.id,
          audioNowSec: ctx.currentTime,
          buffer,
          loopStartSec: loopStart,
          loopEndSec: loopEnd,
          maxTransferFrames: loopFrameCount,
          diagnosticStats: false,
        });
      }
    : null;

  if (granularWorkletBufferShadowEnabled && granularWorkletBufferTransfer) {
    publishRootFollowWorkletBufferShadowTransfer({
      ctx,
      audioNowSec: ctx.currentTime,
      transfer: granularWorkletBufferTransfer,
      trafficRef: refs.trafficRef,
    });
  }

  if (granularSettings.qualityMode !== "fragment") {
    const leadTimeSec = granularSettings.leadMs / 1000;
    // Flowing Root Follow is aligned with the earlier live-anchor renderer that did
    // not crackle: short, evenly admitted micro-slices, one continuous transport
    // phase, and a fresh root read for every admitted slice. The newer diagnostic
    // events stay intact, but the audio window geometry is deliberately reverted
    // from broad overlapping windows to the older stable 28/56 ms cadence.
    const sliceStepSec = granularSettings.stepMs / 1000;
    const sliceDurSec = granularSettings.windowMs / 1000;
    const minimumLeadInSec = granularSettings.startLeadMs / 1000;
    const minStart = Math.max(
      ctx.currentTime + minimumLeadInSec,
      materialTransportAnchor,
    );

    let nextSliceStart = Math.max(
      args.nextSliceStart,
      firstRootFollowSliceOnGridAtOrAfter({
        transportAnchor: materialTransportAnchor,
        stepSec: sliceStepSec,
        earliestStart: minStart,
      }),
    );
    if (nextSliceStart < ctx.currentTime - sliceDurSec) {
      nextSliceStart = firstRootFollowSliceOnGridAtOrAfter({
        transportAnchor: materialTransportAnchor,
        stepSec: sliceStepSec,
        earliestStart: ctx.currentTime + minimumLeadInSec,
      });
    }
    nextSliceStart = applyMaterialLateSliceResync({
      ctx,
      refs,
      nextSliceStart,
      transportAnchor: materialTransportAnchor,
      sliceStepSec,
      minimumLeadInSec,
      mode: "flowing",
      envelope: crisisEnvelope,
    });

    let sessionAnchorHz = args.sessionAnchorHz;
    let materialSmoothedRootHz = args.materialSmoothedRootHz ?? null;
    if (stableLaneWorkletPilotEnabled) {
      const statePlan = buildRootFollowStableLaneStatePlan({
        ctx,
        entryId: entry.id,
        loopStart,
        loopEnd,
        sourceDuration,
        desiredLoopDur,
        transportAnchor: materialTransportAnchor,
        planSequence: stableLanePlanSequence++,
        sessionAnchorHz,
        previousSmoothedRootHz: materialSmoothedRootHz,
        rawLiveTargetHz: clamp(
          dynamicRefs.getCurrentRootHzRef.current(),
          27.5,
          3520,
        ),
        stepSec: sliceStepSec,
        densityScale: crisisEnvelope.densityScale,
        gainBase: stableLaneBlend.stableLaneProven ? 0.058 : 0.042,
        stableLaneBlend: stableLaneBlend.stableLaneBlend,
        legacyBlend: stableLaneBlend.legacyBlend,
      });
      stableLanePlan = statePlan.plan;
      sessionAnchorHz = statePlan.sessionAnchorHz;
      materialSmoothedRootHz = statePlan.materialSmoothedRootHz;
      markAudioTrafficEvent(refs.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "worklet-shadow-bridge",
        audioNowSec: ctx.currentTime,
        detail: {
          mode: "flowing-state-plan",
          source: "root-follow-material-renderer",
          eventType: "worklet-stable-lane-state-plan",
          planSequence: stableLanePlan.planSequence,
          targetHz: stableLanePlan.targetHz,
          anchorHz: stableLanePlan.anchorHz,
          playbackRate: stableLanePlan.playbackRate,
          densityScale: stableLanePlan.densityScale,
          stableLaneBlend: stableLanePlan.stableLaneBlend,
          legacyBlend: stableLanePlan.legacyBlend,
          stableLaneProven: stableLaneBlend.stableLaneProven,
          stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
          stableLaneWarmupReason: stableLaneBlend.stableLaneWarmupReason,
          stableLaneFallbackReason: stableLaneBlend.fallbackReason,
          stableLaneRenderedFrameCount:
            granularWorkletPilotHealth.stableLaneRenderedFrameCount,
          stableLaneRenderedFrameDelta:
            granularWorkletPilotHealth.stableLaneRenderedFrameDelta,
          stableLaneActiveRenderQuantumCount:
            granularWorkletPilotHealth.stableLaneActiveRenderQuantumCount,
          activeRenderQuantumCount:
            granularWorkletPilotHealth.activeRenderQuantumCount,
          lastStableLaneFrameAdvanceAtMs:
            granularWorkletPilotHealth.lastStableLaneFrameAdvanceAtMs,
        },
      });
    }
    scheduledGainCleanupMs = 1200;
    const renderHorizon = Math.min(
      ctx.currentTime + leadTimeSec,
      materialRenderHorizonEnd,
    );
    const pendingNativeWindows: Array<{ plan: RootFollowMaterialWindowRenderPlan; request: NativeRootFollowMaterialWindowRequest }> = [];
    while (nextSliceStart < renderHorizon) {
      const loopPhase = wrapModulo(
        nextSliceStart - materialTransportAnchor,
        desiredLoopDur,
      );
      const remainingInCycleSec = Math.max(0.001, desiredLoopDur - loopPhase);
      const remainingInImpulseSlotSec = Math.max(
        0.001,
        materialRenderHorizonEnd - nextSliceStart,
      );
      const chunkDurSec = Math.min(
        sliceDurSec,
        remainingInCycleSec,
        remainingInImpulseSlotSec,
      );
      const rawLiveTargetHz = clamp(
        dynamicRefs.getCurrentRootHzRef.current(),
        27.5,
        3520,
      );
      const windowPlan = buildRootFollowMaterialWindowRenderPlan({
        buffer,
        currentTimeSec: ctx.currentTime,
        mode: "flowing",
        windowStartSec: nextSliceStart,
        windowDurationSec: chunkDurSec,
        transportAnchorSec: materialTransportAnchor,
        desiredLoopDurationSec: desiredLoopDur,
        loopStartSec: loopStart,
        loopEndSec: loopEnd,
        previousSmoothedRootHz: materialSmoothedRootHz,
        rawTargetHz: rawLiveTargetHz,
        entryRootHz: entry.rootHz ?? null,
        sessionAnchorHz,
        stepSec: sliceStepSec,
        tuning: granularTuning,
        minimumScheduleLeadSec: Math.min(
          0.018,
          Math.max(0.004, sliceStepSec * 0.5),
        ),
        crisis: {
          densityScale: crisisEnvelope.densityScale,
          densityReduction: crisisEnvelope.densityReduction,
          lateGrainStrategy: crisisEnvelope.lateGrainStrategy,
          staleWindowMs: crisisEnvelope.staleWindowMs,
        },
        impulse: impulseRasterWindow
          ? {
              globalSlot: impulseRasterWindow.globalSlot,
              cycleSlotIndex: impulseRasterWindow.cycleSlotIndex,
              counterIndex: impulseRasterWindow.counterIndex,
              counterDiv: impulseRasterWindow.policy.counterDiv,
              cycleDiv: impulseRasterWindow.policy.cycleDiv,
              slotStartSec: impulseRasterWindow.slotStartSec,
              slotEndSec: impulseRasterWindow.slotEndSec,
              rootFollowWindowStartSec: impulseRasterWindow.rootFollowWindowStartSec,
              rootFollowWindowEndSec: impulseRasterWindow.rootFollowWindowEndSec,
              rootFollowWindowDurSec: impulseRasterWindow.rootFollowWindowDurationSec,
              clockMode: impulseRasterWindow.clockMode,
              sourceCycleDurSec: baseDesiredLoopDur,
              renderLoopDurSec: desiredLoopDur,
              speedFactor: impulseRasterSpeedFactor,
              clockInterpretation: impulseRasterClockInterpretation,
            }
          : null,
      });
      if (!windowPlan) {
        nextSliceStart += sliceStepSec;
        continue;
      }
      materialSmoothedRootHz = windowPlan.nextSmoothedRootHz;
      sessionAnchorHz = windowPlan.nextSessionAnchorHz;
      const liveTargetHz = windowPlan.targetHz;
      const anchorHz = windowPlan.anchorHz;
      const pitchInfo = { elasticRate: windowPlan.playbackRate };
      const primarySlice = windowPlan.slices[0];
      const chunkOffsetSec = primarySlice?.sourceOffsetSec ?? loopStart;
      const chunkSourceDurSec = primarySlice?.sourceDurationSec ?? sourceDuration;

      markAudioTrafficEvent(refs.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "render-window",
        audioNowSec: ctx.currentTime,
        detail: {
          mode:
            granularSettings.preset === "custom"
              ? "custom-live-anchor-slice"
              : "flowing-live-anchor-slice",
          targetHz: liveTargetHz,
          anchorHz,
          playbackRate: pitchInfo.elasticRate,
          windowStart: nextSliceStart,
          windowDur: chunkDurSec,
          granular: {
            powerMode: granularSettings.powerMode,
            microDensity: granularSettings.microDensity,
            sourceSpread: granularSettings.sourceSpread,
            jitter: granularSettings.jitter,
            maxGrainsPerWindow: granularSettings.maxGrainsPerWindow,
            impulseRaster: impulseRasterWindow
              ? {
                  globalSlot: impulseRasterWindow.globalSlot,
                  cycleSlotIndex: impulseRasterWindow.cycleSlotIndex,
                  counterIndex: impulseRasterWindow.counterIndex,
                  counterDiv: impulseRasterWindow.policy.counterDiv,
                  cycleDiv: impulseRasterWindow.policy.cycleDiv,
                  slotStartSec: impulseRasterWindow.slotStartSec,
                  slotEndSec: impulseRasterWindow.slotEndSec,
                  rootFollowWindowStartSec:
                    impulseRasterWindow.rootFollowWindowStartSec,
                  rootFollowWindowEndSec:
                    impulseRasterWindow.rootFollowWindowEndSec,
                  rootFollowWindowDurSec:
                    impulseRasterWindow.rootFollowWindowDurationSec,
                  clockMode: impulseRasterWindow.clockMode,
                  sourceCycleDurSec: baseDesiredLoopDur,
                  renderLoopDurSec: desiredLoopDur,
                  renderFragmentDurSec: desiredLoopDur,
                  speedFactor: impulseRasterSpeedFactor,
                  clockInterpretation: impulseRasterClockInterpretation,
                }
              : null,
            crisis: {
              densityScale: crisisEnvelope.densityScale,
              densityReduction: crisisEnvelope.densityReduction,
              lateGrainStrategy: crisisEnvelope.lateGrainStrategy,
              staleWindowMs: crisisEnvelope.staleWindowMs,
            },
          },
        },
      });
      markAudioTrafficEvent(refs.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "retune-sample",
        audioNowSec: ctx.currentTime,
        detail: {
          targetHz: liveTargetHz,
          rawTargetHz: rawLiveTargetHz,
          anchorHz,
          playbackRate: pitchInfo.elasticRate,
        },
      });
      if (granularWorkletPlan) {
        appendRootFollowGranularWorkletPlanWindow(granularWorkletPlan, {
          mode: "flowing",
          quality: "base",
          windowStartSec: nextSliceStart,
          windowDurationSec: chunkDurSec,
          sourceOffsetSec: Math.max(
            loopStart,
            Math.min(loopEnd - 0.02, chunkOffsetSec),
          ),
          sourceDurationSec: Math.min(sourceDuration, chunkSourceDurSec),
          playbackRate: pitchInfo.elasticRate,
          targetHz: liveTargetHz,
          anchorHz,
          densityScale: crisisEnvelope.densityScale,
        });
      }
      if (stableLaneWorkletPilotEnabled) {
        stableLanePlan = {
          entryId: entry.id,
          planSequence: stableLanePlanSequence++,
          loopStartSec: loopStart,
          loopEndSec: loopEnd,
          sourceOffsetSec: Math.max(
            loopStart,
            Math.min(loopEnd - 0.02, chunkOffsetSec),
          ),
          playbackRate: pitchInfo.elasticRate,
          targetHz: liveTargetHz,
          anchorHz,
          gain:
            (stableLaneBlend.stableLaneProven ? 0.062 : 0.055) *
            Math.max(0.35, Math.min(1, crisisEnvelope.densityScale)),
          densityScale: crisisEnvelope.densityScale,
          stableLaneBlend: stableLaneBlend.stableLaneBlend,
          legacyBlend: stableLaneBlend.legacyBlend,
        };
      }
      if (granularWorkletPrimaryCanMuteLegacy) {
        markAudioTrafficEvent(refs.trafficRef?.current, {
          subsystem: "root-follow",
          kind: "worklet-primary-candidate-mutes-legacy-slice",
          audioNowSec: ctx.currentTime,
          detail: {
            mode: "flowing",
            reason: "pilot-health-ready",
            legacyReliefGate: "granular-primary-health",
            stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
            stableLaneWarmupReason: stableLaneBlend.stableLaneWarmupReason,
            stableLaneFallbackReason: stableLaneBlend.fallbackReason,
            targetHz: liveTargetHz,
            anchorHz,
            playbackRate: pitchInfo.elasticRate,
            windowStart: nextSliceStart,
            windowDur: chunkDurSec,
            pilotHealth: granularWorkletPilotHealth,
          },
        });
      } else if (
        shouldRelieveLegacyRootFollowMaterialSlice({
          stableLaneEnabled: stableLaneWorkletPilotEnabled,
          stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
          primaryCandidateCanMuteLegacy: granularWorkletPrimaryCanMuteLegacy,
        })
      ) {
        markStableLaneLegacyRelief({
          refs,
          ctx,
          mode: "flowing",
          reason: "stable-lane-sustained-replaces-legacy-material-slice",
          targetHz: liveTargetHz,
          anchorHz,
          playbackRate: pitchInfo.elasticRate,
          windowStart: nextSliceStart,
          windowDur: chunkDurSec,
          stableLaneBlend: stableLaneBlend.stableLaneBlend,
          legacyBlend: stableLaneBlend.legacyBlend,
          stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
          stableLaneRenderedFrameCount:
            granularWorkletPilotHealth.stableLaneRenderedFrameCount,
          stableLaneRenderedFrameDelta:
            granularWorkletPilotHealth.stableLaneRenderedFrameDelta,
          stableLaneActiveRenderQuantumCount:
            granularWorkletPilotHealth.stableLaneActiveRenderQuantumCount,
          activeRenderQuantumCount:
            granularWorkletPilotHealth.activeRenderQuantumCount,
          lastStableLaneFrameAdvanceAtMs:
            granularWorkletPilotHealth.lastStableLaneFrameAdvanceAtMs,
        });
      } else if (nativeMaterialBridgeActive) {
        pendingNativeWindows.push({
          plan: windowPlan,
          request: {
            entryId: entry.id,
            buffer,
            plan: windowPlan,
            audioNowSec: ctx.currentTime,
            requestedAtMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
            volume: dynamicRefs.volumeRef.current,
          },
        });
      } else {
        executeRootFollowMaterialWindowRenderPlan({
          ctx,
          destination: legacyDestination,
          buffer,
          plan: windowPlan,
          registerNode,
          registerGrain,
        });
      }

      nextSliceStart += sliceStepSec;
    }

    for (let batchStart = 0; batchStart < pendingNativeWindows.length; batchStart += 8) {
      const chunk = pendingNativeWindows.slice(batchStart, batchStart + 8);
      const nativeNowSec = ctx.currentTime;
    const nativeNowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const results = await tryNativeRootFollowMaterialWindows(chunk.map(item => ({
        ...item.request,
        audioNowSec: nativeNowSec,
        requestedAtMs: nativeNowMs,
      })));
      for (let i = 0; i < chunk.length; i++) {
        const item = chunk[i];
        const nativeResult = results[i] ?? { owned: false, reason: 'missing-native-result' };
        if (nativeResult.owned) {
          if (!String(nativeResult.reason ?? '').startsWith('xnc-resident-rfl-owned')) {
            executeNativeOwnedRootFollowForgeAux({ ctx, forgeSend: dynamicRefs.getForgeSendRef.current(), volume: dynamicRefs.volumeRef.current, buffer, plan: item.plan, registerNode });
          }
          markAudioTrafficEvent(refs.trafficRef?.current, { subsystem: 'root-follow', kind: 'grain-window', audioNowSec: ctx.currentTime, detail: { mode: 'flowing', entryId: entry.id, routing: String(nativeResult.reason ?? '').startsWith('xnc-resident-rfl-owned') ? 'xnc-resident-rfl' : 'native-rhythm+browser-forge-aux', reason: nativeResult.reason ?? null } });
        } else {
          executeRootFollowMaterialWindowRenderPlan({
            ctx,
            destination: legacyDestination,
            buffer,
            plan: item.plan,
            registerNode,
            registerGrain,
          });
        }
      }
    }

    if (
      stableLaneWorkletPilotEnabled &&
      stableLanePlan &&
      stableLaneTransferIdentity &&
      createStableLaneTransfer
    ) {
      publishRootFollowWorkletStableLaneBufferAndPlan({
        ctx,
        audioNowSec: ctx.currentTime,
        transferIdentity: stableLaneTransferIdentity,
        createTransfer: createStableLaneTransfer,
        lanePlan: stableLanePlan,
        trafficRef: refs.trafficRef,
      });
    } else if (granularWorkletPlan && granularWorkletPlan.windows.length > 0) {
      if (granularWorkletPilotEnabled && granularWorkletBufferTransfer) {
        publishRootFollowWorkletGranularPilotBufferAndPlan({
          ctx,
          audioNowSec: ctx.currentTime,
          transfer: granularWorkletBufferTransfer,
          plan: granularWorkletPlan,
          trafficRef: refs.trafficRef,
        });
      } else {
        publishRootFollowWorkletGranularRenderPlan({
          ctx,
          audioNowSec: ctx.currentTime,
          plan: granularWorkletPlan,
          trafficRef: refs.trafficRef,
        });
      }
    }
    const delayFloorMs = impulseRasterWindow ? 8 : 16;
    const leadGuardSec = impulseRasterWindow
      ? Math.min(leadTimeSec, 0.06)
      : leadTimeSec;
    const delayMs = Math.max(
      delayFloorMs,
      Math.min(
        250,
        (nextSliceStart - ctx.currentTime - leadGuardSec) * 1000,
      ),
    );
    return {
      nextSliceStart,
      sessionAnchorHz,
      materialSmoothedRootHz,
      delayMs,
    };
  }

  const leadTimeSec = granularSettings.leadMs / 1000;
  const sliceStepSec = granularSettings.stepMs / 1000;
  const sliceDurSec = granularSettings.windowMs / 1000;
  const minimumLeadInSec = granularSettings.startLeadMs / 1000;
  const minStart = Math.max(
    ctx.currentTime + minimumLeadInSec,
    materialTransportAnchor,
  );

  let nextSliceStart = Math.max(
    args.nextSliceStart,
    firstRootFollowSliceOnGridAtOrAfter({
      transportAnchor: materialTransportAnchor,
      stepSec: sliceStepSec,
      earliestStart: minStart,
    }),
  );
  if (nextSliceStart < ctx.currentTime - sliceDurSec) {
    nextSliceStart = firstRootFollowSliceOnGridAtOrAfter({
      transportAnchor: materialTransportAnchor,
      stepSec: sliceStepSec,
      earliestStart: ctx.currentTime + minimumLeadInSec,
    });
  }
  nextSliceStart = applyMaterialLateSliceResync({
    ctx,
    refs,
    nextSliceStart,
    transportAnchor: materialTransportAnchor,
    sliceStepSec,
    minimumLeadInSec,
    mode: "fragment",
    envelope: crisisEnvelope,
  });

  let sessionAnchorHz = args.sessionAnchorHz;
  let materialSmoothedRootHz = args.materialSmoothedRootHz ?? null;
  if (stableLaneWorkletPilotEnabled) {
    const statePlan = buildRootFollowStableLaneStatePlan({
      ctx,
      entryId: entry.id,
      loopStart,
      loopEnd,
      sourceDuration,
      desiredLoopDur,
      transportAnchor: materialTransportAnchor,
      planSequence: stableLanePlanSequence++,
      sessionAnchorHz,
      previousSmoothedRootHz: materialSmoothedRootHz,
      rawLiveTargetHz: clamp(
        dynamicRefs.getCurrentRootHzRef.current(),
        27.5,
        3520,
      ),
      stepSec: sliceStepSec,
      densityScale: crisisEnvelope.densityScale,
      gainBase: stableLaneBlend.stableLaneProven ? 0.052 : 0.038,
      stableLaneBlend: stableLaneBlend.stableLaneBlend,
      legacyBlend: stableLaneBlend.legacyBlend,
    });
    stableLanePlan = statePlan.plan;
    sessionAnchorHz = statePlan.sessionAnchorHz;
    materialSmoothedRootHz = statePlan.materialSmoothedRootHz;
    markAudioTrafficEvent(refs.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "worklet-shadow-bridge",
      audioNowSec: ctx.currentTime,
      detail: {
        mode: "fragment-state-plan",
        source: "root-follow-material-renderer",
        eventType: "worklet-stable-lane-state-plan",
        planSequence: stableLanePlan.planSequence,
        targetHz: stableLanePlan.targetHz,
        anchorHz: stableLanePlan.anchorHz,
        playbackRate: stableLanePlan.playbackRate,
        densityScale: stableLanePlan.densityScale,
        stableLaneBlend: stableLanePlan.stableLaneBlend,
        legacyBlend: stableLanePlan.legacyBlend,
      },
    });
  }
  scheduledGainCleanupMs = 1200;
  const renderHorizon = Math.min(
    ctx.currentTime + leadTimeSec,
    materialRenderHorizonEnd,
  );
  const pendingNativeWindows: Array<{ plan: RootFollowMaterialWindowRenderPlan; request: NativeRootFollowMaterialWindowRequest }> = [];
  while (nextSliceStart < renderHorizon) {
    const rawLiveTargetHz = clamp(
      dynamicRefs.getCurrentRootHzRef.current(),
      27.5,
      3520,
    );
    const fragmentWindowDurationSec = Math.min(
      sliceDurSec,
      desiredLoopDur,
      Math.max(0.001, materialRenderHorizonEnd - nextSliceStart),
    );
    const windowPlan = buildRootFollowMaterialWindowRenderPlan({
      buffer,
      currentTimeSec: ctx.currentTime,
      mode: "fragment",
      windowStartSec: nextSliceStart,
      windowDurationSec: fragmentWindowDurationSec,
      transportAnchorSec: materialTransportAnchor,
      desiredLoopDurationSec: desiredLoopDur,
      loopStartSec: loopStart,
      loopEndSec: loopEnd,
      previousSmoothedRootHz: materialSmoothedRootHz,
      rawTargetHz: rawLiveTargetHz,
      entryRootHz: entry.rootHz ?? null,
      sessionAnchorHz,
      stepSec: sliceStepSec,
      tuning: granularTuning,
      minimumScheduleLeadSec: 0.006,
      crisis: {
        densityScale: crisisEnvelope.densityScale,
        densityReduction: crisisEnvelope.densityReduction,
        lateGrainStrategy: crisisEnvelope.lateGrainStrategy,
        staleWindowMs: crisisEnvelope.staleWindowMs,
      },
      impulse: impulseRasterWindow
        ? {
            globalSlot: impulseRasterWindow.globalSlot,
            cycleSlotIndex: impulseRasterWindow.cycleSlotIndex,
            counterIndex: impulseRasterWindow.counterIndex,
            counterDiv: impulseRasterWindow.policy.counterDiv,
            cycleDiv: impulseRasterWindow.policy.cycleDiv,
            slotStartSec: impulseRasterWindow.slotStartSec,
            slotEndSec: impulseRasterWindow.slotEndSec,
            rootFollowWindowStartSec: impulseRasterWindow.rootFollowWindowStartSec,
            rootFollowWindowEndSec: impulseRasterWindow.rootFollowWindowEndSec,
            rootFollowWindowDurSec: impulseRasterWindow.rootFollowWindowDurationSec,
            clockMode: impulseRasterWindow.clockMode,
            sourceCycleDurSec: baseDesiredLoopDur,
            renderLoopDurSec: desiredLoopDur,
            speedFactor: impulseRasterSpeedFactor,
            clockInterpretation: impulseRasterClockInterpretation,
          }
        : null,
    });
    if (!windowPlan) {
      nextSliceStart += sliceStepSec;
      continue;
    }
    materialSmoothedRootHz = windowPlan.nextSmoothedRootHz;
    sessionAnchorHz = windowPlan.nextSessionAnchorHz;
    const liveTargetHz = windowPlan.targetHz;
    const anchorHz = windowPlan.anchorHz;
    const pitchInfo = { elasticRate: windowPlan.playbackRate };

    markAudioTrafficEvent(refs.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "grain-window",
      audioNowSec: ctx.currentTime,
      detail: {
        mode:
          granularSettings.preset === "custom" ? "custom-fragment" : "grainy",
        targetHz: liveTargetHz,
        rawTargetHz: rawLiveTargetHz,
        anchorHz,
        playbackRate: pitchInfo.elasticRate,
        windowStart: nextSliceStart,
        windowDur: Math.min(
          sliceDurSec,
          desiredLoopDur,
          Math.max(0.001, materialRenderHorizonEnd - nextSliceStart),
        ),
        granular: {
          powerMode: granularSettings.powerMode,
          microDensity: granularSettings.microDensity,
          sourceSpread: granularSettings.sourceSpread,
          jitter: granularSettings.jitter,
          maxGrainsPerWindow: granularSettings.maxGrainsPerWindow,
          impulseRaster: impulseRasterWindow
            ? {
                globalSlot: impulseRasterWindow.globalSlot,
                cycleSlotIndex: impulseRasterWindow.cycleSlotIndex,
                counterIndex: impulseRasterWindow.counterIndex,
                counterDiv: impulseRasterWindow.policy.counterDiv,
                cycleDiv: impulseRasterWindow.policy.cycleDiv,
                slotStartSec: impulseRasterWindow.slotStartSec,
                slotEndSec: impulseRasterWindow.slotEndSec,
                rootFollowWindowStartSec:
                  impulseRasterWindow.rootFollowWindowStartSec,
                rootFollowWindowEndSec:
                  impulseRasterWindow.rootFollowWindowEndSec,
                rootFollowWindowDurSec:
                  impulseRasterWindow.rootFollowWindowDurationSec,
                clockMode: impulseRasterWindow.clockMode,
                sourceCycleDurSec: baseDesiredLoopDur,
                renderLoopDurSec: desiredLoopDur,
                renderFragmentDurSec: desiredLoopDur,
                speedFactor: impulseRasterSpeedFactor,
                clockInterpretation: impulseRasterClockInterpretation,
              }
            : null,
          crisis: {
            densityScale: crisisEnvelope.densityScale,
            densityReduction: crisisEnvelope.densityReduction,
            lateGrainStrategy: crisisEnvelope.lateGrainStrategy,
            staleWindowMs: crisisEnvelope.staleWindowMs,
          },
        },
      },
    });
    markAudioTrafficEvent(refs.trafficRef?.current, {
      subsystem: "root-follow",
      kind: "retune-sample",
      audioNowSec: ctx.currentTime,
      detail: {
        targetHz: liveTargetHz,
        rawTargetHz: rawLiveTargetHz,
        anchorHz,
        playbackRate: pitchInfo.elasticRate,
      },
    });
    if (granularWorkletPlan) {
      appendRootFollowGranularWorkletPlanWindow(granularWorkletPlan, {
        mode: "fragment",
        quality: "fragment",
        windowStartSec: nextSliceStart,
        windowDurationSec: Math.min(
          sliceDurSec,
          desiredLoopDur,
          Math.max(0.001, materialRenderHorizonEnd - nextSliceStart),
        ),
        sourceOffsetSec: loopStart,
        sourceDurationSec: sourceDuration,
        playbackRate: pitchInfo.elasticRate,
        targetHz: liveTargetHz,
        anchorHz,
        densityScale: crisisEnvelope.densityScale,
      });
    }
    if (stableLaneWorkletPilotEnabled) {
      stableLanePlan = {
        entryId: entry.id,
        planSequence: stableLanePlanSequence++,
        loopStartSec: loopStart,
        loopEndSec: loopEnd,
        sourceOffsetSec: loopStart,
        playbackRate: pitchInfo.elasticRate,
        targetHz: liveTargetHz,
        anchorHz,
        gain:
          (stableLaneBlend.stableLaneProven ? 0.056 : 0.048) *
          Math.max(0.35, Math.min(1, crisisEnvelope.densityScale)),
        densityScale: crisisEnvelope.densityScale,
        stableLaneBlend: stableLaneBlend.stableLaneBlend,
        legacyBlend: stableLaneBlend.legacyBlend,
      };
    }
    if (granularWorkletPrimaryCanMuteLegacy) {
      markAudioTrafficEvent(refs.trafficRef?.current, {
        subsystem: "root-follow",
        kind: "worklet-primary-candidate-mutes-legacy-slice",
        audioNowSec: ctx.currentTime,
        detail: {
          mode: "fragment",
          reason: "pilot-health-ready",
          legacyReliefGate: "granular-primary-health",
          stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
          stableLaneWarmupReason: stableLaneBlend.stableLaneWarmupReason,
          stableLaneFallbackReason: stableLaneBlend.fallbackReason,
          targetHz: liveTargetHz,
          anchorHz,
          playbackRate: pitchInfo.elasticRate,
          windowStart: nextSliceStart,
          windowDur: Math.min(
            sliceDurSec,
            desiredLoopDur,
            Math.max(0.001, materialRenderHorizonEnd - nextSliceStart),
          ),
          pilotHealth: granularWorkletPilotHealth,
        },
      });
    } else if (
      shouldRelieveLegacyRootFollowMaterialSlice({
        stableLaneEnabled: stableLaneWorkletPilotEnabled,
        stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
        primaryCandidateCanMuteLegacy: granularWorkletPrimaryCanMuteLegacy,
      })
    ) {
      markStableLaneLegacyRelief({
        refs,
        ctx,
        mode: "fragment",
        reason: "stable-lane-sustained-replaces-legacy-material-slice",
        targetHz: liveTargetHz,
        anchorHz,
        playbackRate: pitchInfo.elasticRate,
        windowStart: nextSliceStart,
        windowDur: Math.min(
          sliceDurSec,
          desiredLoopDur,
          Math.max(0.001, materialRenderHorizonEnd - nextSliceStart),
        ),
        stableLaneBlend: stableLaneBlend.stableLaneBlend,
        legacyBlend: stableLaneBlend.legacyBlend,
        stableLaneReliefReady: stableLaneBlend.stableLaneReliefReady,
        stableLaneRenderedFrameCount:
          granularWorkletPilotHealth.stableLaneRenderedFrameCount,
        stableLaneRenderedFrameDelta:
          granularWorkletPilotHealth.stableLaneRenderedFrameDelta,
        stableLaneActiveRenderQuantumCount:
          granularWorkletPilotHealth.stableLaneActiveRenderQuantumCount,
        activeRenderQuantumCount:
          granularWorkletPilotHealth.activeRenderQuantumCount,
        lastStableLaneFrameAdvanceAtMs:
          granularWorkletPilotHealth.lastStableLaneFrameAdvanceAtMs,
      });
    } else if (nativeMaterialBridgeActive) {
      pendingNativeWindows.push({
        plan: windowPlan,
        request: {
          entryId: entry.id,
          buffer,
          plan: windowPlan,
          audioNowSec: ctx.currentTime,
          requestedAtMs: typeof performance !== 'undefined' ? performance.now() : Date.now(),
          volume: dynamicRefs.volumeRef.current,
        },
      });
    } else {
      executeRootFollowMaterialWindowRenderPlan({
        ctx,
        destination: legacyDestination,
        buffer,
        plan: windowPlan,
        registerNode,
        registerGrain,
      });
    }

    nextSliceStart += sliceStepSec;
  }

  for (let batchStart = 0; batchStart < pendingNativeWindows.length; batchStart += 8) {
    const chunk = pendingNativeWindows.slice(batchStart, batchStart + 8);
    const nativeNowSec = ctx.currentTime;
    const nativeNowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const results = await tryNativeRootFollowMaterialWindows(chunk.map(item => ({
        ...item.request,
        audioNowSec: nativeNowSec,
        requestedAtMs: nativeNowMs,
      })));
    for (let i = 0; i < chunk.length; i++) {
      const item = chunk[i];
      const nativeResult = results[i] ?? { owned: false, reason: 'missing-native-result' };
      if (nativeResult.owned) {
        // One-owner audition: when the resident XNC RFL owns the material, do not create a delayed
        // browser Forge tail beside it. Other native pilots keep their historical aux behaviour.
        if (!String(nativeResult.reason ?? '').startsWith('xnc-resident-rfl-owned')) {
          executeNativeOwnedRootFollowForgeAux({ ctx, forgeSend: dynamicRefs.getForgeSendRef.current(), volume: dynamicRefs.volumeRef.current, buffer, plan: item.plan, registerNode });
        }
        markAudioTrafficEvent(refs.trafficRef?.current, { subsystem: 'root-follow', kind: 'grain-window', audioNowSec: ctx.currentTime, detail: { mode: 'fragment', entryId: entry.id, routing: String(nativeResult.reason ?? '').startsWith('xnc-resident-rfl-owned') ? 'xnc-resident-rfl' : 'native-rhythm+browser-forge-aux', reason: nativeResult.reason ?? null } });
      } else {
        executeRootFollowMaterialWindowRenderPlan({
          ctx,
          destination: legacyDestination,
          buffer,
          plan: item.plan,
          registerNode,
          registerGrain,
        });
      }
    }
  }

  if (
    stableLaneWorkletPilotEnabled &&
    stableLanePlan &&
    stableLaneTransferIdentity &&
    createStableLaneTransfer
  ) {
    publishRootFollowWorkletStableLaneBufferAndPlan({
      ctx,
      audioNowSec: ctx.currentTime,
      transferIdentity: stableLaneTransferIdentity,
      createTransfer: createStableLaneTransfer,
      lanePlan: stableLanePlan,
      trafficRef: refs.trafficRef,
    });
  } else if (granularWorkletPlan && granularWorkletPlan.windows.length > 0) {
    if (granularWorkletPilotEnabled && granularWorkletBufferTransfer) {
      publishRootFollowWorkletGranularPilotBufferAndPlan({
        ctx,
        audioNowSec: ctx.currentTime,
        transfer: granularWorkletBufferTransfer,
        plan: granularWorkletPlan,
        trafficRef: refs.trafficRef,
      });
    } else {
      publishRootFollowWorkletGranularRenderPlan({
        ctx,
        audioNowSec: ctx.currentTime,
        plan: granularWorkletPlan,
        trafficRef: refs.trafficRef,
      });
    }
  }
  const delayFloorMs = impulseRasterWindow ? 8 : 16;
  const leadGuardSec = impulseRasterWindow
    ? Math.min(leadTimeSec, 0.06)
    : leadTimeSec;
  const delayMs = Math.max(
    delayFloorMs,
    Math.min(
      250,
      (nextSliceStart - ctx.currentTime - leadGuardSec) * 1000,
    ),
  );
  return {
    nextSliceStart,
    sessionAnchorHz,
    materialSmoothedRootHz,
    delayMs,
  };
}
