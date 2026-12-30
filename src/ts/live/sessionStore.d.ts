/* Structures of the session store (src/sessions/v2-session-store.js). Zero runtime bytes.

   SessionWork     the state of the room: what sounds, in which colours, with which settings
   SessionPalette  the same under a name and an id, saved in the archive
   ActiveSession   the session that is sounding now
   SessionState    the open work, the active session and the archive

   What a session is made of lies beside this file: songPerformance.d.ts (how it sounds), mainRoomBridge.d.ts (settings of
   the room), drumWorkspace.d.ts, oneShotFills.d.ts and quickRack.d.ts (the tiles). */

import type { DrumWorkspace } from './drumWorkspace';
import type { RoomSnapshot } from './mainRoomBridge';
import type { OneShotFills } from './oneShotFills';
import type { LibraryRef } from './quickRack';
import type { SongPerformance, SongSources } from './songPerformance';



/** One sound or pitch grid of a session: a tile in the editor, a reference into its library. */
export type SessionItem = LibraryRef;

/** Colours of the tiles, "#rrggbb"; the key is that of the item (`__xenMetaColorKey`). */
export type SessionColors = Record<string, { border?: string; background?: string }>;

/** A recording of the Loop Recorder that belongs to one session. */
export interface SessionTake {
  id: string;
  name: string;
  durationSec: number;
  bars: number;
  createdAt: string;
}

/** Whole bars that are added (+) or cut off (−) at the front and at the back of a loop. */
export interface LoopBarEdit {
  id: string;
  front: number;
  back: number;
}

export interface SessionWork {
  name: string;
  items: SessionItem[];
  colors: SessionColors;
  /** Settings of the Live Room; null = leave them as they are. */
  roomSettings: RoomSnapshot | null;
  songPerformance: SongPerformance | null;
  sessionTakes: SessionTake[];
  loopBarEdits: LoopBarEdit[];
  drumWorkspace: DrumWorkspace;
  oneShotFills?: OneShotFills;
  /** Loop-Rec writes a take only into the session that owned the recording. */
  loopRecOwnerKey?: string | null;
}

export interface SessionPalette extends SessionWork {
  id: string;
  /** Set when an older version of the app has saved it. */
  legacyOrigin?: any;
}

/** The working copy: the session that is sounding, written at most every 1.5 seconds. */
export interface WorkingSession extends SessionWork {
  /** null = not saved under a name. */
  id: string | null;
  legacyOrigin?: any;
}

/** The session that is sounding now. Room, drums and mix are live, so they are not repeated here. */
export interface ActiveSession extends Partial<Omit<SessionWork, 'name' | 'items' | 'colors'>> {
  /** null = played from the open work, not yet saved; then it may have no name either. */
  id: string | null;
  name: string | null;
  items: SessionItem[];
  colors: SessionColors;
  legacyOrigin?: any;
}

export interface SessionState extends SessionWork {
  /** Sessions in the archive and its longest list of tiles; known before the archive has been read. */
  archiveCount?: number;
  archiveRows?: number;
  version: 2;
  saved: SessionPalette[];
  /** Saved session that is open in the editor. */
  loadedId: string | null;
  activePalette: ActiveSession | null;
  dirty: boolean;
  error: string;
}

/** A session of the factory, before the store has completed it. */
export interface StarterSession extends Pick<SessionPalette, 'id' | 'name' | 'items' | 'colors' | 'roomSettings'> {
  songPerformance?: SongPerformance;
}

/** What the interface reads. */
export interface SessionSnapshot extends SessionState {
  canUndo: boolean;
  canRedo: boolean;
}

/** Small copy for a fast start: enough to draw and to sound, the archive is read when it is needed. */
export interface BootSeed {
  version: 1;
  archiveRows: number;
  activePalette: ActiveSession | null;
  name: string;
  count: number;
  songSources?: SongSources | null;
}

/** One undo step. The two last fields are set when the step also changed a saved session. */
export interface SessionCheckpoint extends Omit<SessionWork, 'oneShotFills'> {
  loadedId: string | null;
  dirty: boolean;
  /** `id: null` = the fills of the working session. */
  __oneShotUndo?: { id: string | null; slots: OneShotFills };
  __instrumentSettingsUndo?: { id: string; songPerformance: SongPerformance | null };
}

export interface SessionUpdateOptions {
  /** Make it an undo step. */
  record?: boolean;
  /** Forget all undo steps. */
  reset?: boolean;
  /** Saved session whose fills (null = working session) or instruments belong to the undo step. */
  recordFillId?: string | null;
  recordInstrumentId?: string;
  /** The only saved session that may disappear with this change. */
  allowSavedRemoval?: string;
  libraryDelete?: boolean;
}

export interface EngageOptions {
  /** On start: nothing is written, material may still be missing. */
  boot?: boolean;
  /** Only to listen: nothing is written. */
  transient?: boolean;
}

/* --- Deleting from a library --- */

/** How often an entry is used, before it is deleted. */
export interface LibraryImpact {
  supported: boolean;
  /** The archive could not be read. */
  unavailable?: boolean;
  savedProjectCount: number;
  savedProjectNames: readonly string[];
  savedReferenceCount: number;
  draftReferenceCount: number;
  liveReferenceCount: number;
  quickReferenceCount?: number;
  workingReferenceCount?: number;
  /** Clips in the Multitrack that would fall silent. */
  multitrackClipCount?: number;
}

export interface LibraryDeletion {
  status:
    | 'deleted'
    | 'cancelled'
    | 'busy'
    | 'unsupported'
    | 'stale'
    | 'failed'
    | 'confirmation-required'
    /** Not everything could be taken back. */
    | 'recovery-required';
  error?: string;
  impact?: LibraryImpact;
}

/** Asks the player; true = delete. */
export interface AskBeforeDeletion {
  (prompt: string, entry: SessionItem, impact: LibraryImpact): boolean | Promise<boolean>;
  /** Also ask when nothing uses the entry. */
  alwaysConfirm?: boolean;
}

/** Finds and removes references of a kind the store does not know. */
export interface LibraryReferenceCodec {
  inspect(
    state: SessionState,
    entry: SessionItem
  ): {
    savedProjectIds?: string[];
    savedReferenceCount?: number;
    draftReferenceCount?: number;
    liveReferenceCount?: number;
  } | null | undefined;
  prune(state: SessionState, entry: SessionItem): void;
}

/* --- Rescue of a damaged archive --- */

/** A sound in the mix of a session that the session itself does not contain. */
export interface ArchiveConflict {
  /** "saved[3]", "editor", "activePalette" or "workingCopy" */
  location: string;
  sessionId: string | null;
  sessionName: string | null;
  kind: string;
  id: string;
  reason: string;
}

export interface ArchiveInspection {
  version: number;
  archive: {
    present: boolean;
    bytes: number;
    savedCount: number | null;
    loadedId?: string | null;
    checkedRows?: number;
  };
  conflicts: ArchiveConflict[];
  errors: string[];
  readOnly: boolean;
}

export interface ArchiveRepair {
  repairedRaw: string;
  originalArchive: string;
  changes: { location: string; sessionId: string; sessionName: string; removed: { kind: string; id: string }[] }[];
  removedCount: number;
  remainingIssues: number;
}

/** Downloaded copy of everything the browser keeps of the sessions. */
export interface ArchiveBackup {
  rawKeys: Record<string, string | null>;
  [note: string]: any;
}

/** Points at one entry of the archive; which kind field is set depends on the reader. */
export interface SessionEntryRef {
  targetKind?: string;
  sessionKind?: string;
  entryId?: string;
}
