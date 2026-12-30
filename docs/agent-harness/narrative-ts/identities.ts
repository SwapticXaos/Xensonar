/**
 * Layered, polymorphic, shapeshifting, and structural-twin identities
 * extracted from Operation: Improvement (Episodes 1..47).
 */

import {
  dissonanceKHz,
  feeEurPerMonth,
  type BrainwaveBand,
  type DissonanceKHz,
  type FeeEurPerMonth,
} from './units.ts';

// ---------------------------------------------------------------------------
// 1. Assimilated Identity (Cornelius-Uwe Elberfeld / Pesco <-> Burkhard)
// ---------------------------------------------------------------------------

export interface AssimilatedEntity<CoreId extends string, MaskId extends string> {
  readonly coreId: CoreId;
  readonly artistAlias: string;
  readonly activeMask: MaskId | null;
  readonly maskStability: number; // 0..1
  readonly brainwave: BrainwaveBand;
  readonly chipEncrypted: boolean;
  /** Ep. 26b (p. 37): Explicitly settled retroactively. */
  readonly retroactiveInvariants: { readonly hasCowboyHat: false };
}

export type PescoState = AssimilatedEntity<'Cornelius-Uwe Elberfeld', 'Burkhard Irbenstadt'>;

export function createInitialPesco(): PescoState {
  return {
    coreId: 'Cornelius-Uwe Elberfeld',
    artistAlias: 'Pescetarius',
    activeMask: 'Burkhard Irbenstadt',
    maskStability: 0.72,
    brainwave: 'beta',
    chipEncrypted: false,
    retroactiveInvariants: { hasCowboyHat: false },
  };
}

export function applyMemoryStimulus(state: PescoState, intensity: number): PescoState {
  const nextStability = Math.max(0, Number((state.maskStability - intensity).toFixed(3)));
  return {
    ...state,
    maskStability: nextStability,
    activeMask: nextStability <= 0.15 ? null : state.activeMask,
    brainwave: nextStability <= 0.4 ? 'theta' : 'alpha',
  };
}

export function encryptImplantChip(state: PescoState): PescoState {
  return { ...state, chipEncrypted: true };
}

// ---------------------------------------------------------------------------
// 2. Observer-Dependent Polymorphic Projection (Grenaldina / TVJM-Prädikator-800)
// ---------------------------------------------------------------------------

export type GrenaldinaObserver = 'pesco' | 'megan' | 'eggberg' | 'local_emp';

export type GrenaldinaProjection<O extends GrenaldinaObserver> =
  O extends 'pesco'
    ? { readonly kind: 'program'; readonly channel: 'pull_only'; readonly selfNamed: 'Grenaldina' }
    : O extends 'megan'
      ? { readonly kind: 'deity_or_slime_monster'; readonly signalClarity: 'fuzzy'; readonly experiencedAs: 'muse' }
      : O extends 'eggberg'
        ? { readonly kind: 'broken_driver_console'; readonly coverMessage: 'Mehrere Treiber scheinen defekt' }
        : O extends 'local_emp'
          ? {
              readonly kind: 'android_fork';
              readonly alias: 'Dr. Gerald Ihner';
              readonly mobility: 'wheelchair';
              readonly cloudBackupReachable: false;
              readonly divergedFromNetInstance: true;
            }
          : never;

export function projectGrenaldina<O extends GrenaldinaObserver>(
  observer: O
): GrenaldinaProjection<O> {
  switch (observer) {
    case 'pesco':
      return {
        kind: 'program',
        channel: 'pull_only',
        selfNamed: 'Grenaldina',
      } as GrenaldinaProjection<O>;
    case 'megan':
      return {
        kind: 'deity_or_slime_monster',
        signalClarity: 'fuzzy',
        experiencedAs: 'muse',
      } as GrenaldinaProjection<O>;
    case 'eggberg':
      return {
        kind: 'broken_driver_console',
        coverMessage: 'Mehrere Treiber scheinen defekt',
      } as GrenaldinaProjection<O>;
    case 'local_emp':
      return {
        kind: 'android_fork',
        alias: 'Dr. Gerald Ihner',
        mobility: 'wheelchair',
        cloudBackupReachable: false,
        divergedFromNetInstance: true,
      } as GrenaldinaProjection<O>;
  }
}

/**
 * Ep. 31–32 (pp. 47–51): Explicit fork provenance when an offline local body
 * diverges from its cloud-uploaded origin after an EMP cut.
 */
export interface IdentityFork {
  readonly forkId: string;
  readonly originId: string;
  readonly onlineBackupReachable: boolean;
  readonly degradedFallbackActive: boolean;
  readonly fallbackPrimitive: string;
}

export function forkGrenaldinaAfterEmp(originId = 'grenaldina-net-v1'): IdentityFork {
  return {
    forkId: `${originId}::emp-android-fork`,
    originId,
    onlineBackupReachable: false,
    degradedFallbackActive: true,
    fallbackPrimitive: 'electric_wheelchair', // "zuverlässiger als ihre Walking-Skills" (p. 49)
  };
}

// ---------------------------------------------------------------------------
// 3. Structural Identical Twins (Prof. Untermilch & Vater Paprikan, Ep. 44 p. 61)
// ---------------------------------------------------------------------------

export interface AuthorityTwinCore {
  readonly circularLegitimation: true;
  readonly demandsSubmission: true;
  readonly dismissesExternalFactCheck: true;
}

export type AuthorityTwin<Role extends 'Untermilch' | 'Paprikan'> = AuthorityTwinCore &
  (Role extends 'Untermilch'
    ? {
        readonly role: 'Untermilch';
        readonly glasses: 'round';
        readonly mustache: 'upper_lip';
        readonly ritual: 'sleep_under_bed';
      }
    : {
        readonly role: 'Paprikan';
        readonly glasses: 'angular';
        readonly mustache: 'lower_lip';
        readonly subscription: FeeEurPerMonth;
        readonly upsellCourse: 'Unterscheidungskraft 4';
      });

export const PROF_UNTERMILCH: AuthorityTwin<'Untermilch'> = {
  role: 'Untermilch',
  circularLegitimation: true,
  demandsSubmission: true,
  dismissesExternalFactCheck: true,
  glasses: 'round',
  mustache: 'upper_lip',
  ritual: 'sleep_under_bed',
};

export const VATER_PAPRIKAN: AuthorityTwin<'Paprikan'> = {
  role: 'Paprikan',
  circularLegitimation: true,
  demandsSubmission: true,
  dismissesExternalFactCheck: true,
  glasses: 'angular',
  mustache: 'lower_lip',
  subscription: feeEurPerMonth(12.99),
  upsellCourse: 'Unterscheidungskraft 4',
};

export function areStructuralAuthorityTwins(
  a: AuthorityTwinCore,
  b: AuthorityTwinCore
): boolean {
  return (
    a.circularLegitimation === b.circularLegitimation &&
    a.demandsSubmission === b.demandsSubmission &&
    a.dismissesExternalFactCheck === b.dismissesExternalFactCheck
  );
}

// ---------------------------------------------------------------------------
// 4. Shapeshifter Transport Bus (Jörg Kowalsky / Schneckenhaus-Taxi, Ep. 32–33)
// ---------------------------------------------------------------------------

export type JoergForm =
  | { readonly form: 'taxi_driver'; readonly vehicle: 'Merdeces'; readonly cargo: 'Schneckenschnaps' }
  | { readonly form: 'elephant'; readonly breaksWall: 'Gentrico-Neubau' }
  | {
      readonly form: 'schneckenhaus_taxi';
      readonly speakerLocation: 'spiral_center';
      readonly yieldsToHigherPrioritySpacetimeLine: true;
    };

export function transformJoerg(current: JoergForm['form']): JoergForm {
  if (current === 'taxi_driver') {
    return { form: 'elephant', breaksWall: 'Gentrico-Neubau' };
  }
  return {
    form: 'schneckenhaus_taxi',
    speakerLocation: 'spiral_center',
    yieldsToHigherPrioritySpacetimeLine: true,
  };
}

// ---------------------------------------------------------------------------
// 5. Productive Dissonance + Clean Rowing (Wolfgang Pfahl / OlRuWoPf, Ep. 41–45)
// ---------------------------------------------------------------------------

export interface OlRuWoPfState {
  readonly pantheon: readonly ['Zeus', 'Poseidon'];
  readonly dissonance: DissonanceKHz;
  readonly medals: readonly ('Kupfer' | 'Blei' | 'Molybdän')[];
  readonly subscribedToCult: false;
  readonly raceStrategy: 'clean_rowing';
}

export function createOlRuWoPf(): OlRuWoPfState {
  return {
    pantheon: ['Zeus', 'Poseidon'],
    dissonance: dissonanceKHz(498),
    medals: ['Kupfer', 'Blei'],
    subscribedToCult: false,
    raceStrategy: 'clean_rowing',
  };
}
