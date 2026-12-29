/* One attack of the Wave Starter or the keyboard, from the request to the sound core. Zero runtime bytes.

     WaveAttackOptions + SoundChoice  (what was played, with which sound)
       → WaveAttack   (the same plus everything the Live Room provides)
       → WaveTone[]   (partials) → C11 core
     Hold and glissando bridge:
       → WaveVoiceSpec → EngineSubmission / FailoverVerdict → PoolResult */

import type { HoldClock, HoldGestures, HoldLane, HoldPulse, HoldSession, SampleStepToken } from './holdGesture';
import type { ActiveTone } from './scheduledTone';
import type { VoiceAdmissionController, VoiceEventPlan } from '../runtime/voiceAdmission';
import type { WaveStarterReport } from '../runtime/waveStarterReport';

/** The sound the player has chosen. */
export type SoundChoice =
  | { kind: 'sample'; sampleId: string; presetId?: undefined; entrophonPreset?: undefined; entrophonDefinition?: undefined }
  | { kind: 'nodal'; id: string; presetId?: undefined; entrophonPreset?: undefined; entrophonDefinition?: undefined }
  | { kind: 'preset'; presetId: string; entrophonPreset?: string; entrophonDefinition?: any };

/** What a request may say about its attack; everything is optional. */
export interface WaveAttackOptions {
  requestedAtMs?: number;
  /** Position on the audio timeline, when it is already known. */
  directAudioTimeSec?: number;
  traceId?: any;
  /** Sound for this attack only. */
  waveStarterPresetOverride?: string | null;
  waveStarterPreview?: boolean;
  waveStarterPreviewDurationSec?: number;
  waveStarterSpecialPathDisabled?: boolean;
  entrophonWaveActive?: boolean;
  /** Where the pointer was, in pixels of the playing field. */
  waveLaunchX?: number;

  keyboardGestureSource?: 'keyboard-direct' | 'keyboard-glissando' | 'apostrophe-hold' | string;
  keyboardExactPitchHz?: number;
  /* Touch of a hardware key: loudness and brightness. */
  touchGain?: number;
  touchBright?: number;

  /* Held in a pattern */
  isHoldPulse?: boolean;
  holdKeyId?: string;
  holdPulseIndex?: number;
  holdIntervalMs?: number;
  holdSlotGain?: number;
  holdSession?: HoldSession | null;
  holdTimbreLane?: HoldLane;
  holdTimbreX?: number;
  gateMs?: number;
  /** Step of a sample planned ahead. */
  sampleClock04Token?: SampleStepToken | null;
  sampleClock04AtSec?: number | null;
  nodalHoldKeyId?: string;
  nodalExpressiveHoldOneShot?: boolean;
  nodalHoldIntervalMs?: number;
  nodalHoldStartAtMs?: number;
  nodalHoldGestureEpochMs?: number;
  nodalHoldClock?: HoldClock | null;

  /* Reduced under load */
  microOrchestrated?: boolean;
  microReason?: string;
  microGainScale?: number;
  microVoiceDemandMul?: number;
  microAttackSoftening?: number;
  congestionBrakeState?: CongestionState;
  congestionBrakeReason?: string;
  attackIntegrityPreserved?: boolean;

  /* Path the attack takes */
  /** Straight to the classic synth. */
  legacy9061DirectGate?: boolean;
  fromDeferredSlot?: boolean;
  forceSustainExtend?: boolean;
  keyboardGlissandoWorkletDirect?: boolean;
  keyboardGlissandoWorkletOnly?: boolean;
  synthWorkletFailoverCandidate?: boolean;
  sampleWorkletFailoverCandidate?: boolean;
  waveStarterGestureLoopLane?: HoldLane;
  waveStarterGestureLoopPulseIndex?: number;
  waveStarterGestureLoopSegmentsPerBar?: number;
  waveStarterGestureLoopExtendPolicy?: string;
  waveStarterGestureLoopWorkletBridge?: boolean;
  waveStarterGestureLoopWorkletOnly?: boolean;
  waveStarterInstrumentEngineSkeleton?: boolean;
  waveStarterInstrumentEngineSource?: string;
  waveStarterInstrumentEngineSegmentClock?: boolean;
}

/** The gradient, overtones and swell the attack is played with. */
export interface WaveSound {
  waveTimbreGradientEnabled: boolean;
  waveTimbreGradientX: any;
  waveVolumeGradientEnabled: boolean;
  waveVolumeGradientX: any;
  waveOvertonesEnabled: boolean;
  waveOvertones: Record<string, number>;
  waveOvertoneWaveform: string;
  waveOvertoneMode: string;
  waveOvertoneGlobalLevel?: number;
  [own: string]: any;
}

/** Sends of the Wave Starter into the effect devices of the Live Room; `null` while a device does not exist. */
export interface WaveSends {
  transientDriveWaves: AudioNode | null;
  psychedelicSpiralWaves: AudioNode | null;
  collectiveMemoryWaves: AudioNode | null;
  enterHoldPsyFxWaves: AudioNode | null;
  schwarmdeuterWaves: AudioNode | null;
  myzelPostFxWaves: AudioNode | null;
}

export interface WaveSendRequest extends WaveSends {
  ctx: BaseAudioContext;
  essentialWaveOnly?: boolean;
  enterHoldPsyFxEnabled: boolean;
  enterHoldActive: boolean;
  /** Which devices are switched on, one bit each. */
  activeMask?: number;
}

/** `prefixes[n]` = the first n targets, for tones that may only use some of them. */
export interface WaveSendCatalog {
  targets: AudioNode[];
  prefixes: AudioNode[][];
}

/** Creates the effect devices an attack is about to use. */
export interface WaveSendDevices {
  ctx: BaseAudioContext;
  essentialWaveOnly?: boolean;
  activeMask?: number;
  enterHoldPsyFxEnabled: boolean;
  enterHoldActive: boolean;
  ensureCollectiveMemoryFx(ctx: BaseAudioContext): any;
  ensurePsychedelicSpiralDevice(ctx: BaseAudioContext): any;
  ensureTransientDriveDevice(ctx: BaseAudioContext): any;
  ensureEnterHoldPsyFxDevice(ctx: BaseAudioContext): any;
  ensureSchwarmdeuterDevice(ctx: BaseAudioContext): any;
  ensureMyzelPostFxRouter(ctx: BaseAudioContext): any;
}

/** Result of pitch, loudness and gradient for one attack (`pL`). */
export interface WaveLevels {
  playbackFreq: number;
  volume: number;
  swellScalar: number;
  waveVolumeGradientMul: number;
  microGainScale: number;
  microVoiceDemandMul: number;
  waveGradient: any;
}

/** An attack with everything the Live Room provides for it. */
export interface WaveAttack {
  ctx: AudioContext;
  runtime: { enabled: boolean; preset: string; volume: number; [own: string]: any };
  options?: WaveAttackOptions;
  baseFreq: number;
  isSector: boolean;
  octaveHeld: boolean;
  swellBlend: number;
  cursor: { cursorX: number; cursorY: number; [own: string]: any };
  /* Read for the timbre of held Nodal notes, but nobody sets them: the position is in `cursor.cursorX`.
     See docs/PRUEFFRAGEN_2026-12-28.md. */
  cursorX?: number;
  gameWidth?: number;
  nexusSound: WaveSound;
  heldLong: boolean;
  /** Worked out before, so that it is not done twice. */
  resolvedDirect?: { selection: SoundChoice; emitState: WaveLevels } | null;
  fxTargets: any;
  fxRoutes: any;
  transientRuntime: VoiceAdmissionController;
  activeScheduledTonesRef: { current: ActiveTone[] };
  getWaveOutput(ctx: AudioContext): GainNode;
  primeMyzelFromY(y: number, source: string): void;
  beginTransientEvent(source: string, voices: number, loudness: number): VoiceEventPlan | null;
  playScheduledTone: any;
  triggerBodyExciter(profile: any, freq: number, gain: number, options?: any): any;
  enqueueOvertoneArp: any;
  playOvertoneArpNow: any;
  [own: string]: any;
}

/** How the classic synth is to play an attack. */
export interface WaveEmission {
  selection: SoundChoice;
  playbackFreq: number;
  volume: number;
  waveGradient: any;
  keyboard: boolean;
  entrophonActive: boolean;
  mainOutput: AudioNode;
  attackSoftening?: number;
  microVoiceDemandMul: number;
  silentHotPath?: boolean;
  primeTokenShadow?: boolean;
  activeMask?: number;
  includeBodyInDemand?: boolean;
  useSharedBodyPlan?: boolean;
}

/** Everything that decides which partials an attack has. */
export interface WaveRecipe {
  preset: string;
  freq: number;
  volume: number;
  runtimeVolume: number;
  isSector: boolean;
  transientBodyScale: number;
  gradientAmount: number;
  swellBlend: number;
  overtonesEnabled: boolean;
  overtoneAmounts: Record<string, number>;
  overtoneWaveform: string;
  overtoneMode: string;
  overtoneGlobalLevel: number;
}

/** An attack as a whole: all its partials, the arpeggio and the body are admitted together or not at all. */
export interface WaveComposite extends WaveRecipe {
  holdSession?: HoldSession | null;
  entrophonWaveActive?: boolean;
  /** Voices the budget allows. */
  voiceCap?: number;
  callbacks: {
    playGradientTone(tone: WaveTone, index: number): any;
    triggerBodyExciter(profile: any, freq: number, gain: number, options?: any): any;
    enqueueOvertoneArp(freq: number, volume: number, mix: any[], isSector: boolean): any;
    /** `all`, `some` or `none` of the arpeggio was accepted. */
    playOvertoneArpNow?(freq: number, volume: number, mix: any[], isSector: boolean, session: HoldSession | null | undefined): string;
  };
}

/** One partial of an attack. */
export interface WaveTone {
  toneFreq: number;
  /** Seconds after the attack. */
  delay: number;
  duration: number;
  waveform: string;
  gain: number;
  resonance: number;
  cutoffHz: number;
  prominence: number;
}

/** A partial with its outputs and its budget, ready to be played (`VW`). */
export interface WaveToneNote extends WaveTone {
  ctx: AudioContext;
  /** Place of the partial in its attack; 0 carries the tone. */
  partialIndex?: number;
  waveGradient: any;
  wavePlan: VoiceEventPlan | null;
  waveTargets: (AudioNode | null | undefined)[];
  waveTargetPrefixes?: (AudioNode | null | undefined)[][];
  mainOutput: AudioNode;
  lane: 'keyboard' | 'wave';
  heldLong: boolean;
  activeScheduledTonesRef: { current: ActiveTone[] };
  transientRuntime: VoiceAdmissionController;
  playScheduledTone: any;
  entrophonWaveActive?: boolean;
  entrophonDefinition?: any;
  attackSoftening?: number;
  holdSession?: HoldSession | null;
  requestedAtMs?: number;
  firstHit?: boolean;
  directAudioTimeSec?: number;
  silentHotPath?: boolean;
  c11Arp?: boolean;
}

/** The same partial in the units of the worklets. */
export interface CoreTone {
  frequencyHz: number;
  gain: number;
  delaySec: number;
  durationSec: number;
  waveform: string;
  resonance: number;
  cutoffHz: number;
  prominence?: number;
  /** Where it comes from: preset, overtone, swell. */
  source?: string;
}

export interface CoreTonePlan {
  presetId: string;
  playbackFreqHz: number;
  tones: CoreTone[];
  [own: string]: any;
}

/** Sample note of the Wave Starter or the keyboard. */
export interface WaveSampleNote {
  ctx: AudioContext;
  sampleId?: string;
  selection?: any;
  baseFreq: number;
  volume: number;
  isSector: boolean;
  output: AudioNode;
  auxTargets?: (AudioNode | null | undefined)[];
  sampleRole?: 'keyboard' | 'wave' | string;
  heldLong?: boolean;
  requestedAtMs?: number;
  activeScheduledTonesRef?: { current: ActiveTone[] };
  previewFullSample?: boolean;
  previewDurationSec?: number;
  primeTokenShadow?: boolean;
  sampleClock04Token?: SampleStepToken | null;
  sampleClock04AtSec?: any;
  /** Asks the voice budget; `null` = not now. */
  acquireVoice?(when?: any): any;
}

interface VoiceSpec {
  version: number;
  specKind: string;
  voiceId: string;
  createdAtMs: number;
  deadlineAtMs: number;
  staleAfterMs: number;
  sourceIntent: string;
  baseFreqHz: number;
  playbackFreqHz: number;
  gain: number;
  runtimeVolume: number;
  isSector: boolean;
  microGainScale: number | null;
  microVoiceDemandMul: number | null;
  durationMs: number;
  attackMs: number;
  releaseMs: number;
  exactnessLevel: string;
  workletFailoverParity: string;
}

export interface SynthVoiceSpec extends VoiceSpec {
  kind: 'synth';
  presetId: string;
  waveformStrategy: string;
  timbreGradientEnabled: boolean;
  timbreGradientX: any;
  volumeGradientEnabled: boolean;
  volumeGradientX: any;
  gradientAmount: number;
  overtonesEnabled: boolean;
  overtoneWaveform: string;
  overtoneMode: string;
  overtoneGlobalLevel: number;
  overtoneAmounts: Record<string, number>;
  swellBlend: number;
  bodyExciterExpected: boolean;
}

export interface SampleVoiceSpec extends VoiceSpec {
  kind: 'sample';
  sampleId: string;
  /** Name under which the worklet knows the decoded sample. */
  bufferToken: string;
  playbackRate: number | null;
  detuneCents: number | null;
  startOffsetSec: number;
  cropStartSec: number;
  cropEndSec: number | null;
  loop: any;
}

/** An attack described without audio nodes, so that a worklet can play it. */
export type WaveVoiceSpec = SynthVoiceSpec | SampleVoiceSpec;

interface FailoverCandidate {
  version: number;
  candidateKind: string;
  voiceSpecId: string;
  sourceIntent: string;
  createdAtMs: number;
  deadlineAtMs: number;
  staleAfterMs: number;
  baseFreqHz: number;
  playbackFreqHz: number;
  gain: number;
  runtimeVolume: number;
  isSector: boolean;
  candidateGainScale: number;
  sampleBacked: boolean;
}

/** An attack as the Wave Starter worklet plays it. */
export interface SynthCandidate extends FailoverCandidate {
  presetId: string;
  tonePlans: CoreTone[];
  tonePlanCount: number;
  [detail: string]: any;
}

export interface SampleCandidate extends FailoverCandidate {
  sampleId: string;
  bufferToken: string;
  loop: boolean;
  [detail: string]: any;
}

/** Whom the worklet plays a voice for. */
export interface VoiceOwnership {
  sourceIntent: string;
  lane: string;
  extendPolicy: string;
  segmentClockOwnedByProcessor: boolean;
  forceSustainExtend: boolean;
}

export type CongestionState = 'clear' | 'watch' | 'brake' | 'critical';

/** Load just before an attack. */
export interface CongestionInput {
  pressureBias: number;
  activeScheduledToneCount: number;
  isKeyboardGlissando: boolean;
  isRepeat: boolean;
  audioReadyForPreview?: boolean;
}

/** What the attack may cost under that load. */
export interface CongestionDecision {
  version: number;
  state: CongestionState;
  reason: string;
  pressureScore: number;
  pressureBias: number;
  activeScheduledToneCount: number;
  isKeyboardGlissando: boolean;
  isRepeat: boolean;
  attackSoftening: number;
  gainScale: number;
  voiceDemandMul: number;
  rootFollowSegmentQuantizeHint: boolean;
  workletDirect: boolean;
  workletOnly: boolean;
  previewWaveAllowed?: boolean;
  attackIntegrityPreserved: boolean;
}

/** An attack as the instrument engine in the worklet would take it over. */
export interface EngineSubmission {
  voiceSpecId: string;
  voiceKind: WaveVoiceSpec['kind'];
  lane: string;
  sourceIntent: string;
  submitMode: string;
  pilotReady: boolean;
  segmentClockOwnedByEngine: boolean;
  segmentsPerBar: number | null;
  pulseIndex: number | null;
  extendPolicy: string;
  forceSustainExtend: boolean;
  sampleBufferToken: string | null;
  sampleTokenHydrated: boolean;
  reason: string;
  [detail: string]: any;
}

/** An attack on its way into the voice pool of the worklet. */
export interface PoolRequest {
  ctx: AudioContext;
  voiceSpec: WaveVoiceSpec;
  options?: WaveAttackOptions;
  pilotSnapshot: WaveStarterReport;
  submission: EngineSubmission | null;
}

/** What became of it. */
export interface PoolResult {
  decision: string;
  handledByWorklet: boolean;
  /** The main thread may play it instead. */
  allowLegacyFallback: boolean;
  sourceIntent: string | null;
  forceSustainExtend: boolean;
  reason: string;
  [detail: string]: any;
}

/** One step of a held pattern and the way it goes. */
export interface GestureLoopDecision {
  lane: HoldLane;
  keyId: string;
  pulseIndex: number;
  workletBridge: boolean;
  workletFirst: boolean;
  legacyFallbackPreserved: boolean;
  specialPathAllowed: boolean;
  forceSustainExtend: boolean;
  extendPolicy: string;
  /** Goes into the attack as it is. */
  options: WaveAttackOptions;
  [detail: string]: any;
}

/** Input of the hold diagnostics. */
export interface HoldForensics {
  state: HoldGestures;
  phase: string;
  frame?: any;
  pulse?: HoldPulse | null;
  bridgeDecision?: GestureLoopDecision | null;
}

/** Counters of the deferred attack slot (`X1e`). */
export interface AttackSlotState {
  nowMs: number;
  pressureBias: number;
  activeScheduledToneCount: number;
  pendingSlotCount: number;
  pendingRequestedAtMs: number | null;
  timerActive: boolean;
  disposed: boolean;
  lastAdmissionKind: string | null;
  lastAdmissionReason: string | null;
  lastMicroDecisionKind: string | null;
  lastMicroDecisionReason: string | null;
  lastMicroGainScale: number | null;
  lastMicroVoiceDemandMul: number | null;
  lastRequestAtMs: number | null;
  lastEmitAtMs: number | null;
  lastStaleDropAtMs: number | null;
  lastDeferredAtMs: number | null;
  lastFlushAtMs: number | null;
  lastMicroReleaseAtMs: number | null;
  counters: Record<string, number>;
}
