/**
 * Branded narrative units, ontological planes, and Episode 4's "Second Layer" decoder.
 * Isolated cognitive skeleton of Operation: Improvement (Episodes 1..47).
 */

export type Brand<T, B extends string> = T & { readonly __brand: B };

export type EpisodeId = Brand<string, 'EpisodeId'>;
export type DissonanceKHz = Brand<number, 'DissonanceKHz'>;
export type BelivinDose = Brand<number, 'BelivinDose'>;
export type FeeEurPerMonth = Brand<number, 'FeeEurPerMonth'>;
export type FloorLevel = Brand<number, 'FloorLevel'>;

export const episodeId = (id: string): EpisodeId => id as EpisodeId;
export const dissonanceKHz = (khz: number): DissonanceKHz => khz as DissonanceKHz;
export const belivinDose = (mg: number): BelivinDose => mg as BelivinDose;
export const feeEurPerMonth = (eur: number): FeeEurPerMonth => eur as FeeEurPerMonth;
export const floorLevel = (floor: number): FloorLevel => floor as FloorLevel;

export type BrainwaveBand = 'theta' | 'alpha' | 'beta';

export type NarrativePlane =
  | 'consensus_world'     // Gentrico city / apparent baseline reality
  | 'pesco_draft'         // Pescetarius's planned dystopian novel
  | 'megan_manuscript'    // Surreal stapled pages ("geronnene Buchstabensuppe")
  | 'liminal_chamber'     // "Spezialkammern zwischen den Universen" (Ep. 26)
  | 'belivin_beach_trip'  // Beach campfire + role-card pile (Ep. 30)
  | 'honigsaga'           // Inner story from Ep. 35..46
  | 'meta_author_layer';  // Intermezzo (Ep. 34) & Post-Epilog (Ep. 47)

export type AlchemyStage = 'Eiter' | 'Schneckenschnaps' | 'Honig';

export type BelivinEffect = 'imagination_spark' | 'will_dissolution_and_dogma';

/**
 * Ep. 16a (p. 25) & Ep. 21 (p. 31): Low-dose snail liquor sparks imagination;
 * high-dose Belivin makes any arbitrary premise feel 100% self-evident.
 */
export function classifyBelivinDose(dose: BelivinDose): BelivinEffect {
  return dose < 0.35 ? 'imagination_spark' : 'will_dissolution_and_dogma';
}

/**
 * Ep. 4 (p. 9): Raw circuits hold "diffuse Wolken aus Potentialen" until
 * a perceiving, decoding "zweites Layer" collapses them into meaningful events.
 */
export interface PotentialCloud<Raw> {
  readonly raw: Raw;
  readonly collapsed: false;
}

export interface DecodedEvent<Meaning> {
  readonly meaning: Meaning;
  readonly collapsed: true;
  readonly layer: 'second_layer';
}

export function potentialCloud<Raw>(raw: Raw): PotentialCloud<Raw> {
  return { raw, collapsed: false };
}

export function decodeSecondLayer<Raw, Meaning>(
  cloud: PotentialCloud<Raw>,
  decoder: (raw: Raw) => Meaning
): DecodedEvent<Meaning> {
  return {
    meaning: decoder(cloud.raw),
    collapsed: true,
    layer: 'second_layer',
  };
}
