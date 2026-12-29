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
  muted: Record<string, true>;
  soloId: string | null;
  eqSnapshots: Record<string, DeckEqSnapshot>;
}
