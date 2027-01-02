/* The "Edit" window next to a sound (src/mix/01c_sound_panel.js, src/soundpanel). Zero runtime bytes.

   SoundStoreSpec → SoundStore   saved sounds of one family
   PanelModel                    what a family tells the window: its sounds, its regulators, its picture */

/** A sound: id without the prefix of its family, and named values. */
export interface PanelSound {
  id: string;
  name: string;
  hint?: string;
  params: any;
}

export interface SoundStoreSpec {
  /** Key in localStorage. */
  storage: string;
  format: string;
  /** For messages: "Classic". */
  label: string;
  /** Beginning of the sound ids in the Live Room, e.g. "holomorph:". */
  prefix: string;
  factory(): PanelSound[];
  /** Complete, safe values from whatever was stored. */
  clean(params: any): any;
}

export interface SoundConflict {
  id: string;
  fullId: string;
  name: string;
  draft: any;
  remote: any;
  reason: 'modified' | 'deleted';
}

/** All methods take an id with or without the prefix. */
export interface SoundStore {
  prefix: string;
  bare(id: any): string;
  list(): PanelSound[];
  own(): PanelSound[];
  find(id: any): PanelSound | null;
  isOwn(id: any): boolean;
  isEdited(id: any): boolean;
  /** Plays as the open song brought it, different from the library. */
  isFromSong(id: any): boolean;
  params(id: any): any;
  /** Keeps changes apart from the saved sound; `null` = back to it. False = the browser refused to store them. */
  edit(id: any, params: any): boolean;
  commit(id: any): boolean;
  /** Returns the whole id of the new sound; `null` = not stored. */
  saveAs(id: any, name: string): string | null;
  remove(id: any): boolean;
  exportText(id: any): string;
  importText(json: string): string[];
  /** Unresolved conflict draft for one sound, or `null`. */
  conflict(id: any): SoundConflict | null;
  /** All unresolved conflict drafts (including sounds deleted in another tab). */
  conflicts(): SoundConflict[];
  /** Saves a conflicted local draft as a new own sound and clears the conflict; `null` = not stored. */
  saveConflictAsCopy(id: any, name?: string): string | null;
  /** Drops a conflicted local draft without changing the remote/saved sound. */
  discardConflict(id: any): boolean;
  /** Human-readable storage error or conflict notice for `id` (or general store error when omitted). */
  problem(id?: any): string;
  /** True when local edits have not yet been confirmed in storage. */
  hasPending(id?: any): boolean;
  /** Immediately merges and persists pending edits. False = browser refused. */
  flush(): boolean;
  /** `listed`: the list of sounds changed, not only values. */
  subscribe(fn: (listed: boolean) => void): () => void;
}

export interface PanelRange {
  key: string;
  label: string;
  hint: string;
  min: number;
  max: number;
  /** `exp`: even steps in ratio; `cube`: fine near the minimum. */
  curve?: 'lin' | 'exp' | 'cube';
  step?: number;
  show(value: number): string;
  /** The value can be typed as well; NaN = not understood. */
  read?(text: string): number;
  /** What may be typed: "3/2, 702 ct". */
  readHint?: string;
  options?: undefined;
}
export interface PanelChoice {
  key: string;
  label: string;
  hint: string;
  options: readonly (readonly [value: any, text: string])[];
  /** Other regulators belong to this choice. */
  rebuild?: boolean;
}
export type PanelControl = PanelRange | PanelChoice;

export interface PanelSection {
  title: string;
  note?: string;
  /** Closed sections show their title only. */
  closed?: boolean;
  controls: PanelControl[];
  /** Line under the regulators that explains the values of now. */
  live?(params: any): string;
}

export interface PanelAction {
  label: string;
  hint: string;
  /** New values, or nothing. */
  run(params: any): any;
}

export interface PanelPicture {
  height: number;
  label: string;
  /** Drawn again and again while the window is open; otherwise only when something changes. */
  moving: boolean;
  draw(g: CanvasRenderingContext2D, width: number, height: number, params: any, seconds: number): void;
}

/** One family in the window, for one lane. Errors thrown by `edit`, `commit`, `saveAs` and `remove` are shown as text. Keys may be paths: "partials.2.gain". */
export interface PanelModel {
  title: string;
  /** How this family makes its sounds, in one or two sentences. */
  about: string;
  accent: string;
  /** Sounds in the list, whole ids. */
  sounds(lane: string): { id: string; name: string }[];
  name(id: string): string | null;
  isOwn(id: string): boolean;
  isEdited(id: string): boolean;
  params(id: string): any;
  saved(id: string): any;
  sections(params: any, id: string): PanelSection[];
  /** Heard at once. False = could not be stored. */
  edit(id: string, params: any): boolean;
  /** Missing: this family has nothing to save. A string = the sound has a new id now. */
  commit?(id: string): boolean | string;
  saveAs?(id: string, name: string): string | null;
  /** Instead of "Changed" / "Saved". */
  status?(id: string): string;
  /** Something that went wrong after `edit`. */
  problem?(id: string): string;
  /** Unresolved conflict draft for this sound (or family), if any. */
  conflict?(id: string): SoundConflict | null;
  /** Saves a conflicted local draft as a new own sound and returns its whole id; `null` = not stored. */
  saveConflictAsCopy?(id: string, name?: string): string | null;
  /** Drops a conflicted local draft. */
  discardConflict?(id: string): boolean;
  remove?(id: string): boolean;
  exportText?(id: string): string;
  importText?(json: string): string[];
  picture?: PanelPicture;
  actions?: PanelAction[];
  /** Opens the larger workshop of the family, if there is one. */
  workshop?: { label: string; hint: string; open(id: string): void };
  /** Sound to take after the last one was deleted. */
  fallback: string;
}

export interface SoundPanelChunk {
  toggle(lane: string, id: string, choose: (id: string) => void): void;
  laneChanged(lane: string, id: any, choose: (id: string) => void): void;
  close(): void;
  isOpen(): boolean;
  refresh(): void;
}
