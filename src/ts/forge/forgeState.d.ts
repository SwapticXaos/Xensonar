/* Structures of the Spectral Forge (src/app/forge, src/forge, src/forge_and_melodic). Zero runtime bytes.

   ForgeSource → ForgeFigure (`model`) → preview or export
   The store publishes both together with counters: a render started for an older revision is dropped. */

/** The carrier material: a sound and the window that is used of it. */
export interface ForgeSource {
  sourceAsset?: any;
  fileName?: string;
  name?: string;
  durationSec: number;
  originalDuration?: number;
  importStartSec?: number;
  importDurationSec?: number;
  sampleRate: number;
  monoSamples?: Float32Array;
  leftSamples?: Float32Array;
  rightSamples?: Float32Array;
  stamp?: any;
  [detail: string]: any;
}

/** The analysed figure: PCM plus what was measured in it. */
export interface ForgeFigure {
  kind?: string;
  sampleRate: number;
  samples: Float32Array;
  sourceIndex?: number;
  marks?: Float64Array;
  referenceHz?: number;
  bodyStart?: number;
  bodyEnd?: number;
  atlas?: any;
  levels?: any;
  frames?: any;
  [measurement: string]: any;
}

export interface ForgeStoreState {
  phase: 'missing' | string;
  source: ForgeSource | null;
  candidateSource?: ForgeSource | null;
  model: ForgeFigure | null;
  selected: boolean;
  generation: number;
  modelRevision: number;
  sourceRevision: number;
  renderProgress: number;
  preparedFigureKey: string | null;
  /** `renderVersion` of the picture the figure was made from. */
  preparedFigureRenderVersion: number | null;
  preparedFigureCacheHit: boolean | null;
  /** What is sounding or being rendered to be heard. */
  auditionKind?: string | null;
  error: any;
}

/** The preview that is sounding; kept so that a seek can restart it. */
export interface ForgePreviewSession {
  buffer: AudioBuffer;
  duration: number;
  onPosition: ((seconds: number) => void) | null;
  onEnd: (() => void) | null;
  options: any;
}

/** What a drawn stamp remembers of its origin, one value per cell of `width` × `height`. */
export interface StampMeta {
  width: number;
  height: number;
  power?: Float32Array;
  ratio?: Float32Array;
  hz?: Float32Array;
  amplitude?: Float32Array;
  clips?: any;
  bodyMass?: Float32Array;
  sourceTime?: Float32Array;
  sourceBand?: Float32Array;
  sourceWeight?: Float32Array;
  bodyBias?: Float32Array;
  airBias?: Float32Array;
  impactBias?: Float32Array;
  traceBias?: Float32Array;
  [layer: string]: any;
}

/** The stretch of the carrier picked in the Navigator, as fractions 0…1. It belongs to one source and one render. */
export interface NavigatorSelection {
  start: number;
  end: number;
  source: any;
  revision: any;
  route: string;
}

/** A draft next to the project, not part of its undo history. */
export interface NavigatorSampleState {
  selection: NavigatorSelection | null;
  busy: boolean;
  message: string;
  previewing?: boolean;
  previewBusy?: boolean;
  /** Length of the part that is playing. */
  previewDurationSec?: number;
  nameDraft?: string | null;
  barsDraft?: any;
}
