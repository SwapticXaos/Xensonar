/* Import of a JSON package (src/contracts/03…16, put together in `_Q`, src/app/forge/03_spectral_grid_and_archives.js).
   JSON packages come from versions before .xenpack; the app still reads them. Zero runtime bytes.

   file text
     → `vLe`              checks format, version and sections → WorkspaceArchive.  What lies inside a row is still unchecked.
     → preflight          ImportJournal.assertCompatible, SampleReferenceReport, ReferenceGraph: nothing written so far.
                          A sample or sound that a donor, project or Forge state needs and nobody has stops the import here.
     → phases             samples → libraries → donors → Forge.  Each repository commits by itself; there is no common
                          transaction. The journal in localStorage notes which phases are done, so that choosing the SAME file
                          again after a crash repeats only the rest.
     → ProjectCommit      Melodic projects last, compared before and read back after writing.

   Every sample gets a new id on the way (`SampleIdMap`); whatever names a sample has to be translated with it. */

import type { ImportMode } from './packageStation';
import type { DonorArchive, ForgeStateArchive, DonorImportResult, ForgeImportResult, SampleInfo } from './recordStore';
import type { ImportReport } from '../live/importReport';
import type { LoopComposer } from '../melodic/composer';
import type { PatternLinksMap, PatternVariantsMap } from './melodicWorkspaceArchive';
import type { RootFollowBankState } from './rflBankAndMaterialSelection';

/* --- The package --- */

/** A sample with its sound as text. */
export interface ArchivedSample {
  /** Id in the browser the package comes from. */
  archivedId: string;
  name: string;
  mimeType?: string;
  dataBase64: string;
  createdAt?: number;
  sizeBytes?: number;
  durationSec?: number;
  baseHz?: number | null;
  baseHzSource?: string | null;
  volumeEnvelope?: any;
  pitchEnvelope?: any;
  contentHash?: string | null;
  origin?: string;
  sourcePackageId?: string | null;
  syncState?: string;
  /** Present only when a value differs from the default. */
  legacyMeta?: { tempoPitchLinked?: boolean; playbackDurationSec?: number | null };
}

/** A Melodic project: the loop, its patterns A/B/C per track, and which of them follow A. */
export interface MelodicProject {
  id: string;
  name: string;
  composer: LoopComposer;
  patternVariants: PatternVariantsMap;
  patternLinks: PatternLinksMap;
  /** 'browserLocal' or 'importedPackage'. */
  origin?: string;
  sourcePackageId?: string | null;
  syncState?: string;
  /** Fingerprint from the time of saving; a note, not a proof. */
  contentHash?: string | null;
  [detail: string]: any;
}

/** A package whose frame was checked by `vLe`: a missing list became an empty list, a missing library became null. */
export interface WorkspaceArchive {
  packageId: string;
  label: string;
  warnings: string[];
  /** The open Melodic loop at the time of the export. */
  workspace: MelodicProject;
  projects: MelodicProject[];
  samples: ArchivedSample[];
  gridLibrary?: { customTunings: any[]; activeRack: string[]; [detail: string]: any } | null;
  materialLibrary?: { entries: any[]; [detail: string]: any } | null;
  /** Ids of material tracks, as they were called in the package. */
  rootFollowBank?: { memberIds: string[]; orderedIds?: string[]; [detail: string]: any } | null;
  bassClipLibrary?: { clips: any[]; [detail: string]: any } | null;
  drumConfigLibrary?: { entries: any[]; playlist?: { orderedIds: string[]; hiddenIds: string[] } | null; [detail: string]: any } | null;
  spectralForgeProjects?: { projects: any[] } | null;
  spectralForgeCustomStamps?: { stamps: any[] } | null;
  syntheticForgeSavedWorkspaces?: { projects: any[] } | null;
  syntheticForgeCurrentWorkspace?: any;
  residentConstellations?: { entries: any[] } | null;
  browserLocalStorage?: { entries: any[] } | null;
  /* Checked by their own bridges, src/storage/02 and 03 */
  donorLibrary?: DonorArchive | null;
  forgeExperiment?: ForgeStateArchive | null;
  [section: string]: any;
}

/* --- Journal: what happens after a crash --- */

export type ImportPhase = 'samples' | 'donor' | 'forge';

/** `applying` = it is not known whether the repository has committed. Repeating the phase is harmless. */
export interface ImportPhaseEntry {
  state: 'pending' | 'applying' | 'committed';
  /** Answer of the phase; handed out again instead of running it twice. */
  result: any;
}
/** Kept in localStorage under `xensonar.package-import.journal.v1` while an import is under way. */
export interface ImportJournal {
  schemaVersion: 1;
  /** Of the whole file text. Guards against choosing another file, not against manipulation. */
  fingerprint: string;
  mode: ImportMode;
  /** Fingerprint of the SampleIdMap; 'pending:p2.3' while the samples themselves are a phase. */
  sampleMapSignature: string;
  /** Set once the samples are in; from then on the map must not change. */
  resolvedSampleMapSignature?: string;
  order: string[];
  phases: Record<string, ImportPhaseEntry>;
}
export interface ImportPlan {
  fingerprint: string;
  mode: ImportMode;
  phases: string[];
}
/** One import that is under way. */
export interface ImportRun {
  /** Runs a phase once: a committed phase answers with its stored result. */
  execute<Result>(phase: ImportPhase, apply: () => Promise<Result> | Result): Promise<Result>;
  sealSampleMap(signature: string): string;
  /** Deletes the journal. Throws while a phase is open. */
  finish(): void;
}

/** The part of localStorage these modules use; tests hand in their own. */
export interface JournalStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/* --- Samples --- */

/** Id in the package → id here. */
export type SampleIdMap = Map<string, string>;

export interface SampleImportPorts {
  samples: ArchivedSample[];
  existing: SampleInfo[];
  fingerprint: string;
  packageId?: string;
  /** Same answer = same sound with the same settings. */
  identityOf(sample: ArchivedSample | SampleInfo): string;
  makeBlob(sample: ArchivedSample): Blob;
  readBlob(id: string): Promise<Blob | null>;
  write(
    sample: ArchivedSample,
    target: { replaceSampleId: string; blob: Blob; sourcePackageId?: string }
  ): Promise<SampleInfo>;
}
export interface SampleImportResult {
  mapping: [archivedId: string, id: string][];
  imported: number;
  reused: number;
}
export interface SamplePreflight {
  readonly count: number;
  readonly approxDecodedBytes: number;
}

/* --- References: who needs what --- */

/** A track of the composer that plays a sample. */
export interface SampleReference {
  readonly sampleId: string;
  /** For the message: "Workspace", "Project …". */
  readonly source: string;
  readonly trackIndex: number;
}
/** Which samples the tracks need. Looks at `tracks[].instrumentPreset` only. */
export interface SampleReferenceReport {
  readonly schemaVersion: number;
  readonly mode: ImportMode;
  readonly sampleCount: number;
  readonly incomingReferenceCount: number;
  readonly incomingReferences: readonly SampleReference[];
  readonly localReferences: readonly SampleReference[];
  /** Neither in the package nor here: the import stops. */
  readonly missing: readonly SampleReference[];
  /** Local projects that lose a sample when everything is replaced. */
  readonly localAtRisk: readonly SampleReference[];
  readonly deletableCount: number;
  readonly coverage: string;
}

/** Where the target of a reference lives. The same "asset:" id means different sounds in the two Forge databases. */
export type ReferenceScope =
  | 'sample-db'
  | 'donor-db'
  | 'forge-db'
  | 'material-library'
  | 'drum-config-library'
  | 'nodal-instrument';

/** What is known about a target outside the package. Only a note for the console, never a reason to delete. */
export type ReferenceStatus =
  | 'packaged'
  | 'embedded'
  | 'external-possible'
  | 'inventory-unavailable'
  | 'absent-in-snapshot'
  | 'local-at-risk-on-replace'
  | 'local-present-now';

export interface ReferenceEdge {
  readonly kind: string;
  readonly source: string;
  readonly targetScope: ReferenceScope;
  readonly targetId: string;
  /** Field that holds the reference. */
  readonly path: string;
  readonly origin: 'import' | 'local';
  readonly status?: ReferenceStatus;
}
/** Samples and sounds that must be there. `missing` stops the import. */
export interface ReferenceGraph {
  readonly schemaVersion: number;
  readonly mode: ImportMode;
  readonly adapters: readonly string[];
  readonly edges: readonly ReferenceEdge[];
  readonly localEdges: readonly ReferenceEdge[];
  readonly missing: readonly ReferenceEdge[];
  readonly localAtRisk: readonly ReferenceEdge[];
  readonly counts: Readonly<{ imported: number; local: number; missing: number; localAtRisk: number }>;
  readonly coverage: string;
}
/** Material tracks, drum patterns and Nodal instruments; they may just as well exist here already. */
export interface OptionalReferenceGraph {
  readonly schemaVersion: number;
  readonly mode: ImportMode;
  readonly adapters: readonly string[];
  readonly edges: readonly ReferenceEdge[];
  readonly unresolved: readonly ReferenceEdge[];
  readonly counts: Readonly<{ edges: number; unresolved: number; definitivelyMissing: number }>;
  readonly coverage: string;
  readonly safety: string;
}
/** Reads the keys of the local libraries; each is asked only when a reference needs it. */
export interface InventoryPorts {
  material(): Promise<unknown> | unknown;
  drum(): Promise<unknown> | unknown;
  nodal(): Promise<unknown> | unknown;
}
export interface LibraryInventory {
  /** `unavailable` = unknown, never "empty". */
  readonly state: 'not-needed' | 'unavailable' | 'available';
  readonly count: number | null;
}
export interface InventoryReport {
  readonly schemaVersion: number;
  readonly mode: ImportMode;
  readonly source: string;
  readonly inventories: Readonly<Record<string, LibraryInventory>>;
  readonly edges: readonly ReferenceEdge[];
  readonly counts: Readonly<{
    edges: number;
    packagedOrEmbedded: number;
    localPresent: number;
    localAtRisk: number;
    absentInSnapshot: number;
    inventoryUnavailable: number;
  }>;
  readonly advisory: boolean;
  readonly safety: string;
}

/* --- Libraries --- */

export type LibraryPhase = 'material' | 'bass' | 'drums' | 'forgeProjects' | 'forgeStamps';

/** What a library answers after its import. */
export interface LibraryImportResult {
  importedCount: number;
  /** Was there already. */
  skippedCount: number;
  replacedCount: number;
  dedupedCount?: number;
  /* Material tracks only */
  importedIdMap?: Map<string, string>;
  touchedIds?: Set<string>;
  /* Drum patterns only */
  playlistImported?: boolean;
}
/** Writes one library; the port itself is responsible for its commit. Only the bass library lives in localStorage and answers at once. */
export type LibraryPort<Answer> = (request: { payload: any; mode: ImportMode }) => Answer;
export type LibraryPorts = Record<Exclude<LibraryPhase, 'bass'>, LibraryPort<Promise<LibraryImportResult>>> & {
  bass: LibraryPort<LibraryImportResult>;
};

/** One library in the report and in the sentence the player reads. */
export interface LibraryProjection {
  ledger: Record<string, number | boolean | undefined>;
  suffix: string;
}

/** Pieces of that sentence, in the order they appear. */
export interface StatusSegments {
  sample: string;
  grid: string;
  material: string;
  bass: string;
  drums: string;
  forgeProjects: string;
  forgeStamps: string;
  forgeWorkspaces: string;
  nodal: string;
  mirror: string;
  rootFollow: string;
}
/** Answer of the grid library (`Q6`, src/myzel/01b_resonance_hud_and_loop_bridge.js). */
export interface GridImportResult {
  mode: ImportMode;
  importedCount: number;
  persistedCustomTunings: any[];
  /** Only when everything was replaced. */
  nextRack?: string[];
  nextSelectedTuning: string;
  /** Tunings that had to take another id. */
  idRemap: Record<string, string>;
  statusMessage: string;
}

/** What each piece is made of. */
export interface StatusReports {
  sample: { replaced: number; reused: number; deduped: number };
  grid: GridImportResult | null;
  /** `saved`: the library of saved figures; `restoredCurrent`: the one that was open. */
  forgeWorkspaces: { saved: LibraryImportResult | null; restoredCurrent: boolean };
  /** Settings copied from localStorage. */
  mirror: { importedCount: number };
  nodal: { present: boolean; importedCount: number; skippedCount: number; replacedCount: number };
  rootFollow: { kind: ResolvedRootFollow['kind']; restored?: number; original?: number };
}
export interface StatusTail {
  settingsCount: number;
  summary: string;
  donor?: DonorImportResult | null;
  forge?: ForgeImportResult | null;
  forgeApplied?: boolean;
}

/* --- Root Follow bank --- */

/** Read from the package, nothing applied yet.
    `legacy`: an older package marked the loops at the material tracks instead of having a bank.
    `cleared`: replacing everything with a package without loops empties the bank. */
export type PreparedRootFollow =
  | {
      readonly kind: 'bank';
      readonly imported: RootFollowBankState;
      readonly originalCount: number;
      /** Ids whose material track is not here. */
      readonly unresolvedMaterialRefs: string[];
    }
  | { readonly kind: 'legacy'; readonly imported: RootFollowBankState }
  | { readonly kind: 'cleared' }
  | { readonly kind: 'none' };
/** The bank to be saved, with its lines for the report. */
export type ResolvedRootFollow =
  | {
      readonly kind: 'bank' | 'legacy' | 'cleared';
      readonly bank: RootFollowBankState;
      readonly ledger: Partial<ImportReport['rootFollow']>;
      readonly report: { kind: 'bank' | 'legacy' | 'cleared'; restored?: number; original?: number };
    }
  | { readonly kind: 'none' };

/* --- Melodic projects --- */

/** Id and name for a project that is about to be imported. Kept in localStorage, so that a repeated import gives the same ones. */
export interface ProjectAssignment {
  id: string;
  name: string;
}
export interface ProjectReservation {
  schemaVersion: number;
  fingerprint: string;
  mode: 'merge';
  packageId: string;
  /** Projects that existed at that moment: [id, name], by id. */
  base: [id: string, name: string][];
  assignments: ProjectAssignment[];
}

/** What `_Q` hands back; the Melodic room saves the projects and shows the rest. */
export type WorkspaceImportResult = {
  archive: WorkspaceArchive;
  refreshedSamples: SampleInfo[];
  importedProjects: MelodicProject[];
  ledger: ImportReport;
  statusMessage: string;
  projectReservationP36?: boolean;
} & (
  | { mode: 'merge' }
  | {
      mode: 'replace' | 'differential';
      /* The open loop is replaced as well. */
      workspaceComposer: LoopComposer;
      workspaceVariants: PatternVariantsMap;
      workspaceLinks: PatternLinksMap;
    }
);
