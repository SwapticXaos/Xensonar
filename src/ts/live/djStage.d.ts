/* Structures of the DJ Mix Stage (src/ui/07_dj_mix_stage.js). Zero runtime bytes. */

export type DeckBus = 'A' | 'B' | 'THRU';

/** 24-band EQ of one deck: two curves of 360 points and the morph between them. */
export interface DeckEqSnapshot {
  a: number[];
  b: number[];
  morph: number;
  enabled: boolean;
}

/** One of the stored mixes S1 … S4. */
export interface DeskScene {
  crossfade: number;
  curve: 'smooth' | 'linear' | 'cut' | string;
  buses: Record<string, DeckBus>;
  baseVolumes: Record<string, number>;
  muted: Record<string, boolean>;
  soloId: string | null;
  eqSnapshots: Record<string, DeckEqSnapshot>;
}

/** Everything the stage shows. Maps are keyed by the id of a lane. */
export interface StageState {
  expanded: boolean;
  showTracks: boolean;
  showBuses: Record<string, boolean>;
  monitorMode: 'spectrum' | 'time' | string;
  crateOpen: boolean;
  crateTab: 'rack' | 'library' | string;
  crateQuery: string;
  libHydrated: boolean;
  /** 0 = deck A … 1 = deck B */
  crossfade: number;
  curve: DeskScene['curve'];
  fadeUnit: 'bars' | 'cycle' | 'sec' | string;
  /** An automatic fade waits for the next bar of the room. */
  quantizeFade: boolean;
  armedFadeDir: string | number | null;
  autoFadeDir: string | number | null;
  linkEqMorph: boolean;
  buses: Record<string, DeckBus>;
  baseVolumes: Record<string, number>;
  muted: Record<string, boolean>;
  soloId: string | null;
  scenes: (DeskScene | null)[];
  /** −1 = none */
  activeScene: number;
  openEqKey: string | null;
  openEqOwner: string;
  eqExpanded: boolean;
  eqCanvasHeight: number;
  /** Four hot cue positions per lane, in beats. */
  cues: Record<string, (number | null)[]>;
  statusMsg: string;
}

/** What the phase display reads at every frame; written by the last drawing, so the loop needs no new one. */
export interface DjPhaseMeta {
  deckIds: string[];
  visibleBuses: string[];
  busMetrics: Record<string, any>;
  primaryId: string | null;
  primaryMuted: boolean;
  active: boolean;
  params: any;
  bpm: number;
}
