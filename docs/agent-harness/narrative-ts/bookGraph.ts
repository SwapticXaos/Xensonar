/**
 * Macro-architecture of Operation: Improvement (Episodes 1..47):
 * Directed narrative graph with optional Director's Cut (29æ),
 * Episode 34 Intermezzo Fact-Check Gate, and Episode 47's graceful "Sense" termination.
 */

import { episodeId, type EpisodeId, type NarrativePlane } from './units.ts';
import { EUGEN_SCRIPT_ZONE, MEGAN_IMPROV_ZONE, type ExecutionZone } from './zones.ts';

export type EpisodeNode =
  | {
      readonly kind: 'narrative';
      readonly id: EpisodeId;
      readonly title: string;
      readonly plane: NarrativePlane;
      readonly zone: ExecutionZone;
    }
  | {
      readonly kind: 'directors_cut';
      readonly id: EpisodeId;
      readonly title: string;
      readonly canonical: 'optional_bonus';
    }
  | {
      readonly kind: 'intermezzo_gate';
      readonly id: EpisodeId;
      readonly title: string;
      readonly breaksImmersion: true;
      readonly rejectsSelfCitation: true;
    }
  | {
      readonly kind: 'sense_termination';
      readonly id: EpisodeId;
      readonly title: string;
      readonly status: 'gracefully_released';
      readonly authorFreed: true;
    };

/**
 * Ep. 47 ("Sense" + Post-Epilog, p. 62):
 * Dignified anti-sunk-cost release of a finished/unfinished prototype.
 */
export interface Sense<UnfinishedArc extends string> {
  readonly terminatedWithDignity: true;
  readonly completedAsFullNovel: false;
  readonly meaningfulAnyway: true;
  readonly releasedArc: UnfinishedArc;
  readonly authorState: 'free_for_new_ideas';
}

export function applySense<Arc extends string>(arc: Arc): Sense<Arc> {
  return {
    terminatedWithDignity: true,
    completedAsFullNovel: false,
    meaningfulAnyway: true,
    releasedArc: arc,
    authorState: 'free_for_new_ideas',
  };
}

export interface OperationImprovementBook {
  readonly title: 'Operation: Improvement';
  readonly pageCount: 63;
  readonly part1KeyNodes: readonly EpisodeNode[];
  readonly optionalDirectorsCut: Extract<EpisodeNode, { readonly kind: 'directors_cut' }>;
  readonly factCheckGate: Extract<EpisodeNode, { readonly kind: 'intermezzo_gate' }>;
  readonly part2KeyNodes: readonly EpisodeNode[];
  readonly honigsagaOutcome: Sense<'Die Honigsaga'>;
  readonly postEpilog: Extract<EpisodeNode, { readonly kind: 'sense_termination' }>;
  /**
   * Deliberately typed as `unknown` (never `any`, never over-determined):
   * preserves interpretive openness ("Mach dir doch am Besten einfach deine eigenen Gedanken").
   */
  readonly unresolvedRemainder: unknown;
}

export function buildOperationImprovementBook(): OperationImprovementBook {
  return {
    title: 'Operation: Improvement',
    pageCount: 63,
    part1KeyNodes: [
      {
        kind: 'narrative',
        id: episodeId('1'),
        title: 'Burkhard & the Erased Pimple (Eiter)',
        plane: 'consensus_world',
        zone: EUGEN_SCRIPT_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('4'),
        title: 'Awakening of the Second Layer',
        plane: 'consensus_world',
        zone: EUGEN_SCRIPT_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('15b'),
        title: 'Burning Schnaps Barrel (Host-Physics Prozessmusterwechsel)',
        plane: 'consensus_world',
        zone: MEGAN_IMPROV_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('24'),
        title: 'Grenaldina Pull-Only & Anti-Telemetry Accord',
        plane: 'consensus_world',
        zone: {
          mode: 'liminal_gateway',
          bridges: ['consensus_world', 'pesco_draft'],
          anchorVisual: 'sinus_chip_voice_channel',
        },
      },
      {
        kind: 'narrative',
        id: episodeId('26'),
        title: 'Spezialkammern zwischen den Universen',
        plane: 'liminal_chamber',
        zone: {
          mode: 'liminal_gateway',
          bridges: ['pesco_draft', 'megan_manuscript'],
          anchorVisual: 'familiar_bedroom',
        },
      },
      {
        kind: 'narrative',
        id: episodeId('31'),
        title: 'Post-EMP Emergency Power, Wheelchair Fallback & Simulator Halt',
        plane: 'consensus_world',
        zone: EUGEN_SCRIPT_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('33'),
        title: 'Schneckenhaus-Taxi & Spacetime Right-of-Way',
        plane: 'liminal_chamber',
        zone: {
          mode: 'liminal_gateway',
          bridges: ['consensus_world', 'honigsaga'],
          anchorVisual: 'spiral_center_speaker',
        },
      },
    ],
    optionalDirectorsCut: {
      kind: 'directors_cut',
      id: episodeId('29æ'),
      title: "Director's Cut Bonuskapitel",
      canonical: 'optional_bonus',
    },
    factCheckGate: {
      kind: 'intermezzo_gate',
      id: episodeId('34'),
      title: 'Intermezzo (Anti-Circularity Footnote 1)',
      breaksImmersion: true,
      rejectsSelfCitation: true,
    },
    part2KeyNodes: [
      {
        kind: 'narrative',
        id: episodeId('35'),
        title: 'Die Honigsaga Begins (Honig)',
        plane: 'honigsaga',
        zone: MEGAN_IMPROV_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('40'),
        title: 'Eugen Platthauer Refuses Improv',
        plane: 'honigsaga',
        zone: EUGEN_SCRIPT_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('44'),
        title: 'Prof. Untermilch & Vater Paprikan Revealed as Identical Twins',
        plane: 'honigsaga',
        zone: MEGAN_IMPROV_ZONE,
      },
      {
        kind: 'narrative',
        id: episodeId('45'),
        title: '498 kHz Dissonance & Clean Rowing',
        plane: 'honigsaga',
        zone: EUGEN_SCRIPT_ZONE,
      },
    ],
    honigsagaOutcome: applySense('Die Honigsaga'),
    postEpilog: {
      kind: 'sense_termination',
      id: episodeId('47'),
      title: 'Post-Epilog (Sense)',
      status: 'gracefully_released',
      authorFreed: true,
    },
    unresolvedRemainder: {
      openQuestion: 'Was it Pesco, Megan, Jürgen the postman, or an Evolutionssimulator?',
      resolved: false,
    },
  };
}
