/* Quick Rack: the tiles in reach while playing (`__XenQuick`, src/mix/03b_one_shot_assignments_and_worker.js).
   Zero runtime bytes. */

import type { BassGridConfig } from './bassSound';

export type LibraryKind = 'grid' | 'material' | 'rootFollow' | 'drum' | 'bass';

/** A pitch grid as it was set when it was put into the rack. */
export interface GridProfile {
  modeId: string;
  mainMutedDegrees: number[];
  /** One per degree of the tuning. */
  mainStepOffsets: number[];
  bassEnabled: boolean;
  bassConfig?: BassGridConfig;
}

/** Points at one entry of a library. */
export interface LibraryRef {
  kind: LibraryKind | string;
  id: string;
  name: string;
  /** Only for grids: several tiles may use the same tuning. */
  instanceId?: string;
  gridProfile?: GridProfile | null;
  /** The same recording is also in this library. */
  relatedKinds?: string[];
}

/** A library that is mounted: its entries, the chosen one and the way to choose another. */
export interface LibraryAdapter {
  entries: { id: string; name?: string; [detail: string]: any }[];
  selected: string | null | undefined;
  choose: (id: string) => void;
}

/** Pitch grid of a tile that is playing in place of the library's. */
export interface GridOverride {
  tuningId: string;
  instanceId?: string;
  profile: Pick<GridProfile, 'bassEnabled'> & Partial<GridProfile>;
}

export interface QuickSnapshot {
  items: LibraryRef[];
  /** Library that is open. */
  active: LibraryRef | null;
  /** Counts up; the rack lights up. */
  pulse: number;
  /** Ids on the number keys. */
  hotkeys: Record<'material' | 'rootFollow', string[]>;
  tilePulse: { kind: string; id: string; serial: number } | null;
  storageError: string;
  /** Tile that is lit per library; for a grid its `instanceId`. */
  selectedByKind: Record<string, string | null>;
}

/** What the session store needs of the Quick Rack. */
export interface QuickRack {
  getItems(): LibraryRef[];
  replaceItems(items: LibraryRef[]): LibraryRef[];
  /** Without saving, for a preview. */
  replaceItemsTransient(items: LibraryRef[]): LibraryRef[];
  snapshot(): QuickSnapshot;
  restoreSelection(selected: Record<string, string | null>, override: GridOverride | null): void;
  restoreGridSelection(tile: string | null | undefined, override: GridOverride | null): void;
  clearGridSelection(): void;
  cancelActivation(): void;
  activate(entry: LibraryRef): boolean;
  adapters: Map<string, LibraryAdapter>;
  subscribe(listener: () => void): () => void;
}
