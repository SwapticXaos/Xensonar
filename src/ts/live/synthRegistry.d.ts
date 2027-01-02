/* All families of instruments behind one door (`__XenSynthRegistry`, src/mix/01b_synth_registry.js). Zero runtime bytes.

   SynthProviderSpec   what a family brings along when it registers; everything but `id` may be missing
   SynthProvider       the same, checked and completed; the registry only works with these
   DirectTrigger       a note for a family that plays by itself (`directDispatch`); all others are played by the Live Room

   Which family plays a sound is decided by its id: "nodal:…", "entrophon:…", "sample:…", "psylab:…", "vst:…"; whatever nobody
   claims is Classic. */

import type { MpePitchOutput, PitchSpec } from '../runtime/coreContracts';
import type { AudioSeconds, Milliseconds } from '../core/units';
import type { WaveAttackOptions } from './waveStarterVoice';
import type { DirectLane, GestureLevel, LaneLevel } from './directSynthAdapter';

export type { MpePitchOutput, PitchSpec };

export interface SynthCapabilities {
  /** `oneshot` ends by itself, `gated` after its time, `sustained` when it is stopped. */
  envelope: 'oneshot' | 'gated' | 'sustained';
  pitchMode: 'hz' | 'mpe';
  /** Lanes it can be chosen for: "wave", "keyboard", "particle". */
  targets: readonly string[];
  supportsHoldPattern: boolean;
  supportsGlide: boolean;
  /** A function where it depends on the lane or the sound. */
  supportsPan?: boolean | ((lane: string, soundId: string) => boolean);
  /** 0 = no limit of its own. */
  maxParticleVoices: number;
  /** `velocity`: the lane's Volume slider is part of the note velocity. `lane-gain`: the synth applies the slider on its own lane bus and reads `rawVelocity`. */
  gainMode?: 'velocity' | 'lane-gain';
}

/** A sound in the lists. */
export interface SynthEntry {
  value: string;
  label: string;
  hint?: string;
  originLabel?: string;
  groupId?: string;
  [detail: string]: any;
}

/** The two colours the Timbre Gradient mixes, each 0…1. */
export interface LaneTint {
  wire: number;
  shine: number;
}

/** A note for a direct synth. Built by src/ts/live/directSynthAdapter.ts; no field may be added without adding it here. */
export interface DirectTrigger {
  /** Id of the sound. */
  id: string;
  /** Older callers still say "klaviatur" and "wellenstart". */
  lane?: string;
  /** The same key again replaces its note. Without it the note gets a number. */
  keyId?: string;
  hz: number;
  /** Counts instead of `hz` for Classic. */
  pitchSpec?: PitchSpec;
  /** Gesture times Volume slider, 0…1.2. 0 = silent. */
  velocity?: LaneLevel;
  /** Gesture alone, for synths with `gainMode: 'lane-gain'`. */
  rawVelocity?: GestureLevel;
  /** Position between the two sounds of a gradient, 0…1. */
  macro?: number | null;
  tint?: LaneTint | null;
  /** Collision time on the audio clock; missing = now. */
  when?: AudioSeconds;
  /** Where a particle struck, as its two timbre gradients. */
  impact?: { brightness: number; attackHardness: number };
  /** Ends after this time. Otherwise a key sounds until it is released. */
  gateMs?: Milliseconds;
  isPreview?: boolean;
  isHoldPulse?: boolean;
  holdIntervalMs?: Milliseconds;
  /** Started with the mouse: sounds until the button is released and follows the pointer. */
  pointer?: boolean;
  /** Options of the Wave Starter attack, for Classic only. */
  opts?: WaveAttackOptions | null;
}

/** What a family receives: lane, levels and length are settled. */
export interface NormalizedTrigger extends DirectTrigger {
  lane: DirectLane;
  velocity: LaneLevel;
  rawVelocity: GestureLevel;
  /** How long it sounds; null = until it is released. Includes the default where the caller gave no `gateMs`. */
  lengthMs: Milliseconds | null;
}

/** What a family can do. The registry swallows an error in one of them, so that no family can silence another. */
export interface SynthOperations {
  entries(request: { lane: string }): SynthEntry[];
  /** Prepares a sound that was chosen. */
  warm(lane: string, soundId: string): unknown;
  /** Falsy = it does not play. */
  trigger(request: NormalizedTrigger): unknown;
  bend(lane: string, keyId: string, hz: number): void;
  macro(lane: string, value: number): void;
  sustain(on: boolean): void;
  stop(lane: string, keyId: string, options?: { fast?: boolean }): void;
  /** Without a lane: everywhere. */
  allOff(lane?: string): void;
  /** Another family was chosen for this lane. */
  drop(lane: string): void;
  panic(): void;
  bindCursor(cursor: SynthCursor | null): void;
  /** An arrow key was pressed: the pitch wheel. */
  arrowKey(): void;
  /** One and the same id for a sound that has several. */
  canonicalId(soundId: string): string;
  /** The sound as it plays now, for a song that keeps it. `text` is anything found in the settings of a lane; null = no sound of this family. */
  songSound(lane: string, text: string): { id: string; name: string; params: unknown } | null;
  /** Opens the synth's own sound editor over the Live Room. `choose` selects another sound for the lane. */
  edit(lane: string, soundId: string, choose: (soundId: string) => void): void;
  /** Notifies direct synths when a Live Room lane Volume slider changes. */
  syncVolumes(): void;
}

export interface SynthProviderSpec extends Partial<SynthOperations> {
  id: string;
  label?: string;
  /** Position in the lists. */
  order?: number;
  prefix?: string;
  /** Without it, the beginning of the id decides. */
  match?(soundId: string, item?: any): boolean;
  builtin?: boolean;
  directDispatch?: boolean;
  /** Its heading is shown even without sounds. */
  alwaysShowGroup?: boolean;
  capabilities?: Partial<SynthCapabilities>;
}

export type SynthProvider = Readonly<
  {
    id: string;
    label: string;
    order: number;
    prefix: string | null;
    builtin: boolean;
    directDispatch: boolean;
    alwaysShowGroup: boolean;
    capabilities: Readonly<SynthCapabilities>;
    match(soundId: string, item?: any): boolean;
  } & { [Operation in keyof SynthOperations]: SynthOperations[Operation] | null }
>;

/** Pointer and keys of the Live Room, for the glide of sounding notes. */
export interface SynthCursor {
  /** Pitch of the keyboard now; the arrow keys change it. */
  hz?(): number;
  /** Pitch under the pointer; 0 = none. */
  focusHz?(): number;
  arrows?(): { up?: boolean; down?: boolean } | null | undefined;
  /** The key that raises a sounding note is held. */
  octave?(): boolean;
  /** The pointer moves from step to step instead of gliding. */
  snap?(): boolean;
  /** Octave of the lane as a factor. */
  laneOct?(lane: string): number;
  /** Live Room lane Volume slider value (0 = silent). */
  laneVolume?(lane: string): number;
  expression?(): number | null | undefined;
  /** Where the pointer is, and how that chooses between the two sounds of a gradient. */
  grad?(): { x: number; width: number; tOn: any; tMode: any };
  /** The same position as the two colours the gradient mixes, each 0…1. */
  tint?(): { wire: number; shine: number };
}

/** Trial, switched off by default: Classic through this door too. */
export interface ClassicPilot {
  enabled: boolean;
  /** Only counts, plays nothing. */
  shadow: boolean;
  lane: string;
  dispatch: ((request: DirectTrigger) => any) | null;
  /** "lane:key" → its stop; `null` where the note ends by itself. */
  activeVoices: Map<string, ((options?: any) => void) | null>;
  stats: {
    directTriggers: number;
    shadowChecks: number;
    shadowMismatches: number;
    stops: number;
    allOffs: number;
    panics: number;
    doubleTriggerPrevented: number;
  };
}
export interface ClassicPilotSettings extends Partial<Pick<ClassicPilot, 'enabled' | 'shadow' | 'lane' | 'dispatch'>> {
  resetStats?: boolean;
}

/* --- Plug-ins of the desktop app --- */

/** An instrument that is loaded. Its sound id is "vst:slot:<uid>". */
export interface RackSlot {
  uid: number;
  /** Empty in older versions of the desktop app; then name and format decide. */
  pluginId: string;
  name: string;
  format: string;
  bypassed: boolean;
}
/** An instrument that is installed. Its sound id is "vst:plugin:<id>"; choosing it loads it. */
export interface KnownPlugin {
  id: string;
  name: string;
  vendor: string;
  format: string;
}

/** What the desktop app offers for plug-ins (part of window.__XenDesktop). Older versions lack some of it. */
export interface DesktopInstruments {
  rack?: {
    state?(): Promise<any>;
    plugins?(): Promise<any>;
    /** Resolves to the text of an error, or to nothing. */
    add?(kind: string, pluginId: string): Promise<unknown>;
    editor?(uid: number): Promise<unknown>;
  };
  /** Returns the way out. */
  onRackChanged?(listener: (state: any) => void): () => void;
  /** Every note on a channel of its own, so that any tuning is exact. Values are 0…1. */
  mpe?: {
    noteOn(uid: number, voiceKey: string, hz: number, velocity: number, bendRange: number): void;
    noteOff(uid: number, voiceKey: string): void;
    bend(uid: number, voiceKey: string, hz: number): void;
    timbre?(uid: number, voiceKey: string, value: number): void;
    pressure?(uid: number, voiceKey: string, value: number): void;
    expression?(uid: number, value: number): void;
    setBendRange?(uid: number, semitones: number): void;
    /** 0 = every instrument. */
    allNotesOff?(uid: number): void;
  };
  midi?(message: string, channel: number, a: number, b: number): void;
}

/** A sounding note. */
export interface PluginVoice {
  slotUid: number;
  /** New for each note, so that a late "off" never ends its successor. */
  voiceKey: string;
  lane: string;
  /** 0 = none. */
  timer: ReturnType<typeof setTimeout> | 0;
  startedAt: number;
}
/** A note whose instrument is still loading. */
export interface PendingPluginNote {
  /** Only the latest request for a key may still sound. */
  token: number;
  lane: string;
  pointer: boolean;
  startedAt: number;
  cleanup: (() => void) | null;
}
/** A sounding note that follows the pointer (`cursor`) or the arrow keys (`wheel`). */
export interface PluginFollower {
  slotUid: number;
  voiceKey: string;
  lane: string;
  /** Pitch at the start. */
  base: number;
  /** Octave of the lane at the start. */
  oct0: number;
  mode: 'cursor' | 'wheel';
  /** Pitch that was sent last. */
  last: number;
  /** Smoothed pitch, log2 of Hz. */
  pos: number;
  /** −1 = nothing sent yet. */
  macro: number;
  /** −1 = nothing sent yet. */
  pressure: number;
}
