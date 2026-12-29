/* Structures of the session store (src/sessions/v2-session-store.js). Zero runtime bytes.

   SessionWork     the state of the room: what sounds, in which colours, with which settings
   SessionPalette  the same under a name and an id, saved in the archive
   ActiveSession   the session that is sounding now
   SessionState    the open work, the active session and the archive */

/** One sound in the quick menu: a library sound, a synth or a one-shot. */
export interface SessionItem {
  id: string;
  kind: string;
  name: string;
  instanceId?: string;
  gridProfile?: any;
  [setting: string]: any;
}

export interface SessionTake {
  id: string;
  name: string;
  durationSec: number;
  bars: number;
  createdAt: string;
}

export interface LoopBarEdit {
  id: string;
  front: any;
  back: any;
}

export interface SessionWork {
  name: string;
  items: SessionItem[];
  colors: Record<string, any>;
  /** Settings of the Live Room; null = leave them as they are. */
  roomSettings: Record<string, any> | null;
  songPerformance: Record<string, any> | null;
  sessionTakes: SessionTake[];
  loopBarEdits: LoopBarEdit[];
  drumWorkspace: any;
  oneShotFills?: { melodic: any[]; drum: any[] };
  /** Loop-Rec writes a take only into the session that owned the recording. */
  loopRecOwnerKey?: string | null;
}

export interface SessionPalette extends SessionWork {
  id: string;
  legacyOrigin?: any;
  [detail: string]: any;
}

/** The session that is sounding now. Room, drums and mix are live, so they are not repeated here. */
export interface ActiveSession {
  /** null = played from the open work, not yet saved. */
  id: string | null;
  name: string;
  items: SessionItem[];
  colors: Record<string, any>;
  sessionTakes?: SessionTake[];
  loopBarEdits?: LoopBarEdit[];
  loopRecOwnerKey?: string | null;
  [detail: string]: any;
}

export interface SessionState extends SessionWork {
  /** Sessions in the archive, when a reader has counted them. */
  archiveCount?: number;
  version: 2;
  saved: SessionPalette[];
  loadedId: string | null;
  activePalette: ActiveSession | null;
  dirty: boolean;
  error: string;
  [detail: string]: any;
}

/** Points at one entry of the archive; which kind field is set depends on the reader. */
export interface SessionEntryRef {
  targetKind?: string;
  sessionKind?: string;
  entryId?: string;
}
