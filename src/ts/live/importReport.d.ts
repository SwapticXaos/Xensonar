/* Report of a package import (src/audio/01c_rfl_preview_and_parallel_runtime.js). Zero runtime bytes. */

/** Result for one kind of content. */
export interface ImportCount {
  /** The package had this kind of content. */
  present: boolean;
  incoming: number;
  imported: number;
  reused: number;
  replaced: number;
  skipped: number;
  deduped: number;
}

export interface ImportReport {
  schemaVersion: 1;
  mode: 'merge' | 'replace' | 'differential';
  packageId: string;
  packageLabel: string;
  importedAt: number;
  samples: ImportCount & { remapped: number };
  projects: ImportCount;
  grid: ImportCount & { rackSlots: number };
  material: ImportCount & { remapped: number; touched: number };
  bassClips: ImportCount;
  drumConfigs: ImportCount & { playlistImported: boolean };
  spectralForgeProjects: ImportCount;
  spectralForgeCustomStamps: ImportCount;
  syntheticForgeSavedWorkspaces: ImportCount;
  syntheticForgeCurrentWorkspace: ImportCount;
  residentConstellations: ImportCount;
  rootFollow: ImportCount & {
    importedBankEntries: number;
    reconstructedLegacyEntries: number;
    activatedEntryId: string | null;
    unresolvedMaterialRefs: string[];
  };
  /** Forge projects and donors, added by the import itself. */
  forgeExperiment?: Partial<ImportCount> & { assets?: number };
  donorLibrary?: Partial<ImportCount> & { workspaces?: number; assets?: number };
  warnings: string[];
}
