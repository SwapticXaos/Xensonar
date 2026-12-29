/* "Edit" on a tile of a session (src/mix/03_meta_menu__after_v2-session-store.js): from a sound to the room that can edit it.
   Zero runtime bytes.

   1. OriginReport   Was the sound made from a project that is still saved?
   2. EditRoute      Which room can open it, and from which library?
   3. EditSent       The room was opened, and the source is waiting there under a token …
   4. EditIntent     … until the room collects it. It is valid for 30 seconds and only while the source has not changed.

   Nothing of this changes the source. Every step returns an answer instead of throwing: `status` says which. */

import type { CarrierTransfer } from '../forge/carrierField';
import type { RflSynthNote, RflSynthPattern, RootFollowBankState } from '../runtime/rflBankAndMaterialSelection';
import type { MaterialEntry } from './materialLibrary';
import type { SessionEntryRef } from './sessionStore';

type Answer<Value> = Value | Promise<Value>;

/* --- 1. Where a sound comes from --- */

/** Rooms that save projects of their own. */
export type ProjectEditor = 'melodic-loop' | 'spectral-forge';

/** Link from a material to the project it was made from. */
export interface OriginLink {
  schemaVersion: 1 | number;
  editor: ProjectEditor;
  projectId: string;
  contentHash?: string;
}

/** A saved project of either room: `composer` in the Melodic Loop, `snapshot` in the Spectral Forge. */
export interface SavedProject {
  id: string;
  name?: string;
  updatedAt?: number;
  contentHash?: string;
  composer?: any;
  snapshot?: any;
}

export interface OriginReport {
  status:
    /** The project is there and it is the right one. */
    | 'verified-project'
    /** No project is linked; the material holds a figure, or only audio. */
    | 'synthetic-structure-only'
    | 'audio-only'
    /** Something is linked, but it cannot be read or does not fit. */
    | 'unavailable'
    | 'incompatible';
  originKind: ProjectEditor | null;
  editor?: ProjectEditor;
  sourceId?: string;
  reason: string;
}

/* --- 2. Which room can open it --- */

export type EditSourceKind =
  | 'synthetic-pattern'
  | 'carrier-integral-field'
  | 'melodic-project'
  /** A project that also contains recordings. */
  | 'hybrid-project'
  | 'spectral-forge-project'
  | 'raw-audio'
  | 'unknown';

export type EditSourceOwner =
  | 'root-follow-bank'
  | 'material-library'
  | 'melodic-project-library'
  | 'spectral-forge-project-library';

export interface EditRoute {
  /** 'ready' = the fields below are set; otherwise `reason` says why not. */
  status: 'ready' | 'unsupported' | 'unavailable';
  sourceKind: EditSourceKind;
  sourceOwner: EditSourceOwner | null;
  sourceId: string | null;
  editor: ProjectEditor | 'audio-import' | null;
  /** What comes back: the project itself, a copy computed from the sound, or only its audio. */
  roundtrip: 'verified-native' | 'derived-projection' | 'audio-only' | 'none';
  capability: {
    editDiscreteNotes: boolean;
    editContinuousField: boolean;
    editRawAudio: boolean;
    preserveSourceSemantics: boolean;
  };
  canNavigate: false;
  requiresLoadPreflight: true;
  diagnosticsCode: string;
  reason: string;
}

/* --- 3. The answers of an adapter --- */

export interface EditRefusal {
  status:
    | 'unsupported'
    | 'unavailable'
    | 'incompatible'
    /** Another adapter is responsible. */
    | 'not-applicable'
    /** The player has chosen something else in the meantime. */
    | 'superseded';
  code: string;
  reason: string;
  canNavigate?: false;
}

export interface EditSent {
  status: 'dispatched';
  code: string;
  reason?: string;
  editor?: EditRoute['editor'];
  entryId?: string;
  sourceId?: string;
  projectId?: string;
  canNavigate?: true;
}

export type EditOutcome = EditRefusal | EditSent;

/** Notes of a Root Follow figure as a working copy for the Melodic Loop. */
export interface MelodicDraft
  extends Pick<
    RflSynthPattern,
    'bars' | 'beatsPerBar' | 'stepsPerBar' | 'segmentCount' | 'baseHz' | 'tuning' | 'repetitionModel' | 'activeTrackIds'
  > {
  compositionPresetId: string;
  tracks: RflSynthPattern['tracks'];
  notes: (RflSynthNote & {
    stepId: string;
    startUnit: number;
    durationUnits: number;
    fadeInUnits: number;
    fadeOutUnits: number;
    endBeat: number;
  })[];
  selectedTrackId: string;
  selectedNoteId: string;
  /** Only the lines on which there are notes. */
  pitchLines: { index: number; hz: number }[];
  origin: 'derived-root-follow-pattern';
  sourceAnchorGridStep: number | null;
}

export type MelodicConversion = EditRefusal | { status: 'ready'; code: string; reason?: undefined; draft: MelodicDraft };
export type CarrierConversion = EditRefusal | { status: 'ready'; code: string; transfer: CarrierTransfer };

/* --- 4. What waits for the room --- */

interface Waiting {
  token: number;
  /** ms, `Date.now()` */
  expiresAt: number;
}

export interface MelodicProjectIntent extends Waiting {
  projectId: string;
  sourceMaterialId: string;
}

export interface MelodicDraftIntent extends Waiting {
  entryId: string;
  sessionKind: string;
  draft: MelodicDraft;
}

export interface CarrierIntent extends Waiting {
  entryId: string;
  sessionKind: string | undefined;
  owner: EditSourceOwner | null;
  /** The source as JSON; if it reads differently on collection, the source has changed. */
  fingerprint: string;
  transfer: CarrierTransfer;
}

export interface ForgeProjectIntent extends Waiting {
  query: SessionEntryRef;
  projectId: string;
  revision: Pick<SavedProject, 'id' | 'updatedAt' | 'contentHash'>;
}

/** The source has changed or disappeared, or the 30 seconds are over. */
export interface EditStale {
  status: 'stale';
  reason: string;
}

export type CollectedCarrier = EditStale | { status: 'ready'; transfer: CarrierTransfer; entryId: string };
export type CollectedForgeProject = EditStale | { status: 'ready'; projectId: string; snapshot: any };

/* --- What an adapter needs: the libraries and the page. Tests put their own in place. --- */

interface InspectsSource {
  inspectSource(query: SessionEntryRef): Answer<EditRoute | null | undefined>;
}

interface ReadsMaterial {
  readMaterial(id: string): Answer<MaterialEntry | null | undefined>;
}

interface ReadsBank {
  readBank(): Answer<RootFollowBankState | null | undefined>;
}

export interface OriginOwners extends ReadsMaterial {
  readProject(editor: ProjectEditor, id: string): Answer<SavedProject | null | undefined>;
}

export interface ResolverOwners extends OriginOwners {
  readRootBank(): Answer<RootFollowBankState | null | undefined>;
  inspectOrigin?(query: SessionEntryRef): Answer<OriginReport>;
}

export interface CarrierOwners extends ReadsMaterial, ReadsBank {}

/** Everything together; each adapter asks for its part of it. */
export interface EditOwners extends InspectsSource, CarrierOwners {
  readProject(id: string): Answer<SavedProject | null | undefined>;
  /** Sends an event to the page; true = sent. */
  dispatch(event: string, detail: Record<string, any>): boolean;
}

export interface ForgeIntakeOwners extends InspectsSource {
  openAudio(query: SessionEntryRef): Answer<EditOutcome>;
  openField(query: SessionEntryRef): Answer<EditOutcome>;
  openProject?(query: SessionEntryRef): Answer<EditOutcome>;
}

/** What a route is built from; the rest follows from it. */
export interface RouteFacts extends Pick<EditRoute, 'sourceKind' | 'editor' | 'roundtrip' | 'reason'> {
  entryId: string;
  sourceOwner: EditSourceOwner;
  sourceId?: string;
  diagnosticsCode?: string;
  continuous?: boolean;
}
