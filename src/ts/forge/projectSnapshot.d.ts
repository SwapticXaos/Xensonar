/* A figure of the Spectral Forge as a saved project, and as a step of its undo. Zero runtime bytes.

   SnapshotCodec       src/storage/05_project_snapshots.js   project ↔ text; its arrays survive as base64
   HistorySnapshots    src/storage/07_history_snapshots.js   undo step ↔ canvas; unchanged pages are shared
   HistoryBudget       src/storage/06_history_budget.js      how many undo steps are kept

   A project is saved, exported and embedded in PNG files. An undo step lives in memory only.
     unknown → prepare() → PreparedProject
   `prepare` throws before anything of the open figure has changed; after it, applying the project cannot fail halfway. */

import type { ForgeWorkspace, ForgeWorkspaceState, SpectralGrid } from './forgeWorkspace';

/** The eight layers of the body: where each cell of the picture comes from and how it leans. One value per cell. */
export type BodyLayer =
  | 'bodyMass'
  | 'sourceTime'
  | 'sourceBand'
  | 'sourceWeight'
  | 'bodyBias'
  | 'airBias'
  | 'impactBias'
  | 'traceBias';

/** The eight layers of a rectangle of cells. */
export type BodyPiece = Record<BodyLayer, Float32Array> & { width: number; height: number };

/** Body of the whole figure as it is saved. */
export type BodySnapshot = BodyPiece & {
  /** Filled at least once since the last clear. */
  initialized: boolean;
  /** File and window of the carrier the body was made from. */
  sourceSignature: string;
  /** The piece last cut out as a stamp. */
  stampMeta: BodyPiece | null;
};

/* --- Project ↔ text --- */

/** A typed array as base64. */
export interface EncodedArray {
  encoding: 'xensonar-project-array-v1';
  /** Name of the constructor. */
  type: string;
  length: number;
  dataBase64: string;
}
/** An ordinary list with more than 8192 entries, cut into pieces of that size. */
export interface EncodedList {
  encoding: 'xensonar-project-list-v1';
  length: number;
  chunks: any[][];
}
/** What packages of older versions wrote instead of an array. Readable only when the preview happens to be complete. */
export interface OmittedArray {
  xensonarArchiveOmittedTypedArray?: boolean;
  xensonarArchiveOmittedBinary?: boolean;
  xensonarArchiveTruncatedNumberArray?: boolean;
  type?: string;
  length?: number;
  preview?: number[];
}

/** A saved figure (`createProjectSnapshot`, src/app/forge/04_profiles_and_body_models.js). */
export interface ProjectSnapshot {
  version: 'spectral-forge-project-v1';
  /** Always 1; written, never read. */
  routingContractVersion?: number;
  /** The picture: intensities, or intensities followed by grain (then twice the cells). */
  spectralSnapshot: Float32Array;
  bodySnapshot?: BodySnapshot | null;
  carrierDetune?: number;
  melodicCarrier?: any;
  activeTool: string;
  toolProfiles: ForgeWorkspaceState['toolProfiles'];
  materialExport: ForgeWorkspaceState['materialExport'];
  viewPort: ForgeWorkspaceState['viewPort'];
  waveformMix: ForgeWorkspaceState['waveformMix'];
  synthMode: string;
  colorMapName: string;
  showGrainLayer: boolean;
  logScale: boolean;
  stampTransform?: { scaleX: number; scaleY: number; rotation: number; flipX: boolean; flipY: boolean };
  /** Which recording was loaded. Only a note: the sound itself is not part of the project. */
  sourceMeta?: any;
  carrierIntegralSelection?: ForgeWorkspaceState['carrierIntegralSelection'] | null;
  carrierIntegralSynthLab?: ForgeWorkspaceState['carrierIntegralSynthLab'] | null;
  carrierIntegralHarmonicXplore?: ForgeWorkspaceState['carrierIntegralHarmonicXplore'] | null;
  /* State of the other parts of the Forge, each with a format of its own */
  fractaliaInstrument?: any;
  emiliaInstrument?: any;
  forgeVoices?: any;
  richTransfer?: any;
  donorWorkbench?: any;
}

/** A project that was checked against the open workspace and only has to be applied. */
export interface PreparedProject {
  snapshot: ProjectSnapshot;
  /** An empty body when the project has none. */
  body: BodySnapshot;
  /** The part that goes into the store as it is. */
  fields: Partial<ForgeWorkspaceState>;
}

export interface SnapshotCodec {
  encode(value: any): any;
  /** Turns arrays back; everything else stays unchecked. Throws above 256 MiB. */
  decode(value: unknown): any;
  prepare(input: unknown, state: ForgeWorkspace): PreparedProject;
}

/* --- Undo --- */

/** A layer in pages of 4096 values. A page that did not change is the same object as in the step before. */
export interface PagedLayer {
  readonly length: number;
  readonly pages: readonly Float32Array[];
}
export type PagedBody = Readonly<Record<BodyLayer, PagedLayer>> & {
  readonly width: number;
  readonly height: number;
  /* Of the whole body; a piece has none of these. */
  readonly initialized?: boolean;
  readonly sourceSignature?: string;
  readonly stampMeta?: PagedBody | null;
};
/** Picture and body at one moment. */
export interface HistoryPicture {
  readonly kind: 'forge-history-pages-v1';
  readonly width: number;
  readonly height: number;
  readonly data: PagedLayer;
  readonly grain: PagedLayer;
  readonly body: PagedBody | null;
  readonly metrics: Readonly<{ copiedBytes: number; sharedBytes: number; copiedPages: number; sharedPages: number }>;
}

/** One undo step: the picture and what else a change of the figure may have replaced. */
export interface HistoryStep
  extends Pick<
    ForgeWorkspaceState,
    | 'sourceAsset'
    | 'sourceAssetContext'
    | 'sourcePreviewMode'
    | 'lastCommitDomain'
    | 'activeMediatedBody'
    | 'melodicCarrier'
    | 'materialExport'
    | 'carrierIntegralSelection'
    | 'forge3EditTarget'
  > {
  carrierDetune?: number;
  historyData?: HistoryPicture;
  /* Before there were pages a step carried whole copies. No step is made this way any more. */
  spectralSnapshot?: any;
  bodySnapshot?: BodySnapshot;
}

export interface HistoryStacks {
  undoStack: HistoryStep[];
  redoStack: HistoryStep[];
}
/** What the undo steps occupy. A buffer that several steps share counts once. */
export interface HistoryUsage {
  bytes: number;
  maxBytes: number;
  maxEntries: number;
  undoEntries: number;
  redoEntries: number;
}
export interface HistoryBudget {
  /** Drops the oldest steps until both limits hold; `preferred` names the stack that is spared. */
  limit(undo: HistoryStep[], redo: HistoryStep[], preferred?: 'undo' | 'redo'): HistoryStacks;
  diagnostics(state: HistoryStacks): HistoryUsage;
  measure(value: unknown): number;
}

export type HistoryGrid = Pick<SpectralGrid, 'width' | 'height' | 'data' | 'grainData'>;
