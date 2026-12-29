/* Dual Donor: two recordings, A and B, become one new donor.
   Zero runtime bytes; owner of the rules: src/rooms/00_dual_aligned_dsp.js (sound), 04_lab_dual_donor_workbench.js (screen).

   Two recordings (DonorRecording)
     → rectangles on their spectrograms (DonorRegion), joined in pairs (DonorLink) = the blueprint (DualDonorPlan)
     → rendered with DualDonorSettings in a worker → HybridBody, a recording like any other
     → "Use in Forge": the donor of the painted figure.

   A hybrid is "current" as long as its `manifest.key` equals the key of blueprint, recordings and settings on screen.
   After any change it stays audible but can no longer be handed over. */

import type { DonorPair } from './labState';

export type DonorSlot = 'A' | 'B';

/** Mono sound of one donor, at most 60 seconds. */
export interface DonorRecording {
  samples: Float32Array;
  sampleRate: number;
  /** Seconds. */
  duration: number;
  /** Seconds before it was cut to 60. */
  originalDuration?: number;
  truncated?: boolean;
  /** Fingerprint of the samples. The marks of a blueprint belong to exactly this content. Missing until it is computed. */
  revision?: string;
}

/** What the player means by a mark: it decides which side leads resonance, fine structure and motion. */
export type RegionMeaning = 'all' | 'resonance' | 'texture' | 'motion';

/** A rectangle on a spectrogram, all edges 0…1. x = time; y = pitch on a log axis from 35 Hz, 0 = top = highest. */
export interface SpectrumBox {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  feature?: RegionMeaning;
}
export interface DonorRegion extends SpectrumBox {
  /** 'auto-A' / 'auto-B' = made by the automatic build, the whole recording. */
  id: string;
  slot: DonorSlot;
}

/** cross = one body with the resonances of both; imprint = one side shapes the other; interlock = each owns the bands where it is stronger. */
export type MeetingMode = 'cross' | 'imprint' | 'interlock';
export type ImprintDirection = 'A_to_B' | 'B_to_A';

/** Joins one region of A with one of B. */
export interface DonorLink {
  id: string;
  /** Ids of the two regions. */
  a: string;
  b: string;
  mode: MeetingMode;
  /** Only for 'imprint'. */
  direction: ImprintDirection | null;
}

/** Which sound stands in a slot. The samples are looked up from it, they are not part of the blueprint. */
export interface DonorChoice {
  /** active = the donor of the Forge right now, library = `id` in the Donor Library, file = `id` in this session. */
  kind: 'active' | 'library' | 'file';
  id: string | null;
  label: string;
  /** Content the marks were drawn on. Another recording has to be confirmed first ("Reinterpret old marks"). */
  revision: string | null;
}

/** The blueprint: everything the player decided, without audio. Saved in the browser after every change. */
export interface DualDonorPlan {
  schema: string;
  revision: string;
  name: string;
  sources: DonorPair<DonorChoice | null>;
  regions: DonorRegion[];
  /** Empty = the automatic build joins the whole of A with the whole of B. */
  links: DonorLink[];
  /** For the next link. */
  operation: MeetingMode;
  imprintDirection: ImprintDirection;
  /** Sound outside the links. 'undecided' cannot be rendered. */
  remainder: 'undecided' | 'linked_only' | 'keep_A' | 'keep_B';
  updatedAt: number;
}

export interface DualDonorSettings {
  /** Seconds, 0.1 … 8. */
  duration?: number;
  /** 0 = both sounds layered, 1 = full morph. */
  strength?: number;
  /** 0 = A, 1 = B; at the start and at the end. */
  balance?: number;
  balanceEnd?: number;
  /** events = attacks of A and B are laid on each other, linear = both simply stretched. */
  alignment?: 'events' | 'linear' | string;
}

/** A checked order for the renderer: ids of the links are resolved to their regions. */
export interface DualRenderJob {
  links: Array<{ id: string; mode: MeetingMode; direction: ImprintDirection | null; A: DonorRegion; B: DonorRegion }>;
  sampleRate: number;
  duration: number;
  strength: number;
  balance: number;
  balanceEnd: number;
  alignment: 'events' | 'linear';
  remainder: DualDonorPlan['remainder'];
}
export interface DualRenderOptions {
  isCancelled?(): boolean;
  /** 0…1 */
  onProgress?(progress: number): void;
}

/** What was heard in one region: `K` frames of `bins` values, frame by frame. */
export interface RegionAnalysis {
  /** Sample rate, window length, bins per frame, frames. */
  sr: number;
  n: number;
  bins: number;
  K: number;
  /** Natural logarithm of the magnitude, and its smooth envelope (the resonances). */
  logmag: Float32Array;
  env: Float32Array;
  /** True frequency (Hz) and phase of every bin. */
  ifreq: Float32Array;
  phase: Float32Array;
  /** Per frame: pitch in Hz (0 = none), confidence 0…1, log level, attack strength, log brightness. */
  f0: Float32Array;
  voicing: Float32Array;
  logE: Float32Array;
  onset: Float32Array;
  centroid: Float32Array;
  /** Has a steady pitch; `f0Median` is it. */
  voiced: boolean;
  f0Median: number;
  /** Loudest and mean log level. */
  topE: number;
  meanE: number;
  /** Frames where an attack begins. */
  onsets: number[];
  /** Band of the region in Hz. */
  low: number;
  high: number;
  /** Seconds between two frames. */
  spacing: number;
}
/** Which moment of A belongs to which moment of B: two rising curves 0…1 over the same steps. */
export interface DonorAlignment {
  pa: Float64Array;
  pb: Float64Array;
  /** Attacks of A that landed on one of B. */
  matched: number;
}
/** Reading place in an analysis: between frames `f` and `g`, `t` = 0…1. */
export interface AnalysisCursor {
  a: RegionAnalysis;
  f: number;
  g: number;
  t: number;
  nearest: number;
  logE: number;
  f0: number;
  frame: number;
}

/** What one link found; shown under the result. */
export interface LinkReport {
  mode: MeetingMode;
  A: { f0: number | null; onsets: number };
  B: { f0: number | null; onsets: number };
  alignment: 'events' | 'linear';
  matchedOnsets: number;
}
/** How a hybrid was made. */
export interface HybridManifest {
  /** Fingerprint of recordings, blueprint and settings; "last-render:…" = the recipe behind it is no longer known. */
  key: string;
  version: string;
  recipe: DualDonorPlan;
  settings: DualDonorSettings;
  analysis: LinkReport[];
  sourceRevisions: DonorPair<string>;
  [measurement: string]: any;
}
/** The rendered hybrid. */
export interface HybridBody extends DonorRecording {
  manifest: HybridManifest;
}

/** Everything of one experiment: autosave in the browser and content of an .xds file. */
export interface DualDonorSession {
  schema?: string;
  stateContractVersion?: number;
  plan: DualDonorPlan;
  sources: DonorPair<DonorRecording | null>;
  settings?: DualDonorSettings;
  result: HybridBody | null;
  /** The painted figure it was made for: a project snapshot of the Forge (`createProjectSnapshot`). */
  carrier: any;
  /** Recipe of the Donor Workshop and of the Cecilia combination at that time. */
  workbench?: WorkshopRecipe | null;
  combination?: Record<string, any> | null;
  renderContext?: { workbench: any; combination: any } | null;
}

/** Which recording is playing in the bench. */
export interface BenchAudition {
  slot: DonorSlot | 'result';
  /** Only the time of the chosen region. */
  selection: boolean;
}
/** Answer to a hand-over, shown as long as the recipe behind it (`key`) is on screen. */
export interface HandoverFeedback {
  key: string;
  kind: 'info' | 'success' | 'error' | string;
  text: string;
}
export interface HybridBuild {
  busy: boolean;
  /** 0…1 */
  progress: number;
  label: string;
}

// ---------------------------------------------------------------------------
// Donor Workshop: how a single donor lends its sound to the painted figure
// (state: src/forge/workbench/05_state_store.js, screen: src/rooms/03_lab… and 05_lab…)
// ---------------------------------------------------------------------------

/** A marked stretch of the donor, edges 0…1 of its selection. */
export interface WorkshopRegion {
  id: string;
  /** include / exclude = may (not) be used; texture = more noise; tonal = more pitch. */
  role: 'include' | 'exclude' | 'texture' | 'tonal';
  start: number;
  end: number;
}

/** The recipe on screen. Undo, A/B and presets keep whole recipes; they are never changed in place. */
export interface WorkshopRecipe {
  version: number;
  /** Id of the preset, 'custom' after the first change. */
  preset: string;
  params: WorkshopParams;
  regions: readonly WorkshopRegion[];
  /** The donor the regions were marked on. */
  sourceKey: string | null;
}

/** Settings of the recipe. Limits: src/forge/workbench/01_preset_catalog.js. */
export interface WorkshopParams {
  /** The recording itself sounds, tuned to the figure. false = the older spectral film. */
  materialPilot: boolean;
  /** `gestaltMode` decides how the figure walks through the recording; includes `materialPilot`. */
  gestaltPilot: boolean;
  gestaltMode:
    | 'phrase'
    | 'imprint'
    | 'motion'
    | 'weave'
    | 'articulation'
    | 'signature'
    | 'film'
    | 'air'
    | 'freeze'
    | 'wander';
  /** Older experiment, replaced by gestaltMode 'signature'. */
  signaturePilot: boolean;
  /** "1" or "2" in the names: the earlier or the revised calculation. */
  variantRevision: 'original' | 'revised';
  /** Which stretches of the donor may be used: chosen by similarity, all, or one (`windowId`). */
  windowMode: 'auto' | 'all' | 'pin';
  windowId: number;
  materialPolicy: 'similar' | 'evolving';
  selectionTolerance: number;
  /** Rule for the length of a reading window; `windowMs` only for 'duration'. */
  windowStrategy: 'capacity' | 'structure' | 'duration';
  windowMs: number;
  /** Walk through the material: speed 0…3 (0 = stands still), start 0…1. */
  motion: number;
  position: number;
  direction: 'pendulum' | 'forward' | 'reverse';
  materialTime: 'stretch' | 'loop' | 'hold';
  /** null = decided by the analysis. */
  mapping: number | null;
  resonance: number | null;
  /** Weights of the noisy and of the pitched part. */
  noise: number;
  tonal: number;
  [setting: string]: any;
}

/** The donor as the Workshop looks at it. */
export interface WorkshopSelection {
  samples: Float32Array;
  sampleRate: number;
  /** Seconds of the whole selection; the analysed part begins at `eventStart`. */
  duration: number;
  eventStart: number;
  eventDuration: number;
}
/** Spectrogram: row 0 = highest frequency. */
export interface SpectrumHeat {
  width: number;
  height: number;
  values: Float32Array;
  maximum: number;
}
/** The rows under the waveform. */
export type AnalysisLayer = 'material' | 'noise' | 'pitch' | 'resonance' | 'dynamics' | 'attack';

/** A continuous stretch of the figure and the place of the donor it reads. */
export interface MaterialRun {
  voice: number;
  /** Frames of the donor. */
  sourceStart?: number;
  sourceEnd?: number;
  /** Window that is read; missing when it was not computed. */
  workbenchRead?: { safeLo: number; safeHi: number; size: number; firstSourceCenter: number; [detail: string]: any };
  [detail: string]: any;
}
/** Which part of the donor sounds where, without computing the sound. */
export interface MaterialPlan {
  runs: MaterialRun[];
  sampleRate?: number;
  /** Shown instead of the plan. */
  error: string;
  [detail: string]: any;
}

/** Work the Workshop dialog is waiting for. A newer number makes older answers void. */
export interface WorkshopActivity {
  token: number;
  kind: 'preview' | 'original' | 'reanalyse' | string;
}

/** Minimum and maximum of every `step` samples: draws a long waveform quickly. */
export interface WaveformPeaks {
  step: number;
  min: Float32Array;
  max: Float32Array;
  peak: number;
}

/** A slider of the Workshop: writes `name` of WorkshopParams. */
export interface WorkshopControl {
  label: string;
  name: string;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  help: string;
}
/** A push button of the dialog. */
export type WorkshopButton = (text: string, click: () => any, disabled?: boolean, extra?: Record<string, any>) => any;
