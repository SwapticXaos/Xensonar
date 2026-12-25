import type { WaveStarterPlaybackSelection } from '../../soundLibrary/waveStarterSoundAdapter';
import type { WaveStarterEmitOptions } from '../audio/waveStarterLaneRuntimeBridge';
import type { WaveStarterEmitState } from '../audio/waveStarterEmitState';
import type { ResolvedWaveStarterDirectCorePlan, WaveStarterDirectCorePlanInput } from '../audio/waveStarterResolvedDirectCorePlan';
import { isImmediateKeyboardWaveStarterGesture } from '../audio/waveStarter9061DirectContract';
import { XRG_GESTURE } from '../implant/xrg/xrgAbi';
import { PLAYER_PRESET_IDS } from '../implant/xrg/xrgPresets';
import type { WaveStarterNormalDirectExecutor } from './waveStarterDirectExecutorSelection';

export type WaveStarterImmediateOwnerResult = 'owned' | 'fallthrough';

type PlayerAction = {
  preset: number;
  frequencyHz: number;
  peak: number;
  gesture: number;
  eventTimeStamp?: number;
};

type ActionOwner = {
  playerAction(action: PlayerAction): number;
};

type BrowserImplantPort = {
  /** False => the implant is asleep; the router must not call into this port. */
  enabled: boolean;
  noteLegacyBypass(reason: string, soundId?: string): void;
  tryAttack(args: {
    frequencyHz: number;
    volume: number;
    isSector: boolean;
    requestedAtMs?: number;
    soundId: string;
    corePlan?: ResolvedWaveStarterDirectCorePlan;
    corePlanInput?: WaveStarterDirectCorePlanInput;
    coreToneCount?: number;
    auxTargets?: Array<AudioNode | null | undefined>;
    prepareAuxTargets?: () => Array<AudioNode | null | undefined>;
  }): boolean;
};

type NativePilotPort = {
  /** False => the pilot is asleep; the router must not call into this port. */
  enabled: boolean;
  tryAttack(args: {
    frequencyHz: number;
    volume: number;
    isSector: boolean;
    requestedAtMs?: number;
    forceSustainExtend?: boolean;
    soundId: string;
    rootFollowActive: boolean;
  }): boolean;
};


export function routeWaveStarterImmediateOwner(args: {
  isSector: boolean;
  options?: WaveStarterEmitOptions;
  selection: WaveStarterPlaybackSelection;
  resolved: WaveStarterEmitState;
  entrophonActive: boolean;
  rootFollowActive: boolean;
  nativeOwner: ActionOwner | null;
  xrgOwner: (ActionOwner & { presets: { index(id: string): number } }) | null;
  browserImplant: BrowserImplantPort;
  nativePilot: NativePilotPort;
  c11CorePlan: ResolvedWaveStarterDirectCorePlan | null;
  c11CorePlanInput: WaveStarterDirectCorePlanInput | null;
  c11CoreToneCount: number | null;
  c11AuxTargets: Array<AudioNode | null | undefined>;
  c11PrepareAuxTargets?: (() => Array<AudioNode | null | undefined>) | null;
  c11Allowed: boolean;
  c11BypassReason?: string | null;
  executor: WaveStarterNormalDirectExecutor;
  coreOwnerAllowed: boolean;
  coreOwnerBypassReason?: string | null;
}): WaveStarterImmediateOwnerResult {
  const { options } = args;
  if (options?.legacy9061DirectGate !== true) return 'fallthrough';

  const { selection } = args;
  if (selection.kind === 'sample') {
    if (args.browserImplant.enabled) args.browserImplant.noteLegacyBypass('sample-preset', selection.sampleId);
    return 'fallthrough';
  }
  if (selection.kind !== 'preset' || args.entrophonActive) return 'fallthrough';

  const immediateKeyboardGesture = isImmediateKeyboardWaveStarterGesture(options);
  const { resolved } = args;
  const executor = args.executor;

  // P3: the normal Direct-synth renderer is resolved by lifecycle/control-plane
  // state before the hit. The hot path invokes at most that one executor. A
  // selected executor's local rejection is a local loss, never a same-hit replay
  // through another renderer. Legacy is entered only as an explicit semantic or
  // lifecycle selection, not as the end of an owner-probing chain.
  if (executor === 'legacy') return 'fallthrough';

  if (executor === 'browser-c11') {
    const hasC11PlanSource = !!args.c11CorePlan || (!!args.c11CorePlanInput && (args.c11CoreToneCount ?? 0) > 0);
    if (!args.c11Allowed || !hasC11PlanSource) {
      args.browserImplant.noteLegacyBypass(args.c11BypassReason || 'semantic-parity', selection.presetId);
      return 'fallthrough';
    }
    args.browserImplant.tryAttack({
      frequencyHz: resolved.playbackFreq,
      volume: resolved.volume,
      isSector: args.isSector,
      requestedAtMs: options.requestedAtMs,
      soundId: selection.presetId,
      corePlan: args.c11CorePlan ?? undefined,
      corePlanInput: args.c11CorePlanInput ?? undefined,
      coreToneCount: args.c11CoreToneCount ?? undefined,
      auxTargets: args.c11AuxTargets,
      prepareAuxTargets: args.c11PrepareAuxTargets ?? undefined,
    });
    return 'owned';
  }

  if (!immediateKeyboardGesture || !args.coreOwnerAllowed) return 'fallthrough';

  if (executor === 'native-pilot') {
    args.nativePilot.tryAttack({
      frequencyHz: resolved.playbackFreq,
      volume: resolved.volume,
      isSector: args.isSector,
      requestedAtMs: options.requestedAtMs,
      forceSustainExtend: options.forceSustainExtend,
      soundId: selection.presetId,
      rootFollowActive: args.rootFollowActive,
    });
    return 'owned';
  }

  const presetIndex = (PLAYER_PRESET_IDS as readonly string[]).indexOf(selection.presetId);
  const action: PlayerAction = {
    preset: presetIndex,
    frequencyHz: resolved.playbackFreq,
    peak: resolved.volume,
    gesture: options.keyboardGestureSource === 'keyboard-glissando' ? XRG_GESTURE.GLISS : XRG_GESTURE.DIRECT,
    eventTimeStamp: options.requestedAtMs,
  };

  if (executor === 'native-owner') {
    if (args.nativeOwner && presetIndex >= 0) args.nativeOwner.playerAction(action);
    return 'owned';
  }

  if (executor === 'xrg') {
    if (args.xrgOwner) args.xrgOwner.playerAction({ ...action, preset: args.xrgOwner.presets.index(selection.presetId) });
    return 'owned';
  }

  return 'fallthrough';
}
