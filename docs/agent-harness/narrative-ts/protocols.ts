/**
 * Operational protocols of Operation: Improvement:
 * - Grenaldina's Asymmetric Pull-Only / Danger-Push / Anti-Telemetry Harness (Ep. 19, 24)
 * - Sandboxed Evolutionssimulator isolation under resource crisis (Ep. 27, 31)
 * - Forced Assimilation vs. Host-Physics-Compatible Prozessmusterwechsel (Ep. 11, 15b, 25)
 * - Episode 34 Anti-Circularity Fact-Check Gate (Footnote 1)
 * - Eiter -> Schneckenschnaps -> Honig Alchemical Distillation (Ep. 1, 33, 34)
 */

import {
  classifyBelivinDose,
  type AlchemyStage,
  type BelivinDose,
} from './units.ts';

// ---------------------------------------------------------------------------
// 1. Grenaldina Asymmetric Consent Harness Protocol (Ep. 19, 24, 27, 31)
// ---------------------------------------------------------------------------

export type CompactAck = 'Bing' | 'Di-du-dipp';

export type HarnessMessage =
  | { readonly direction: 'pull'; readonly caller: 'human'; readonly query: string }
  | { readonly direction: 'push'; readonly trigger: 'acute_danger'; readonly alert: string }
  | { readonly direction: 'ack'; readonly verbosity: 'minimal'; readonly signal: CompactAck };

export interface EvolutionsSimulator {
  readonly id: string;
  readonly purpose: 'curiosity_only';
  readonly running: boolean;
  readonly isolatedFromLiveCompute: true;
}

export interface HarnessState {
  readonly pullOnlyDefault: true;
  readonly telemetryMuted: true; // Anti-"Romantik-Killer" (Ep. 24, p. 35)
  readonly simulators: readonly EvolutionsSimulator[];
  readonly log: readonly HarnessMessage[];
}

export function createGrenaldinaHarness(): HarnessState {
  return {
    pullOnlyDefault: true,
    telemetryMuted: true,
    simulators: [
      {
        id: 'evo-sim-01',
        purpose: 'curiosity_only',
        running: true,
        isolatedFromLiveCompute: true,
      },
    ],
    log: [],
  };
}

/**
 * Unsolicited non-danger chatter is silently dropped (returns unchanged log).
 * Acute danger bypasses silence ("Gefahrensituationen natürlich ausgenommen", p. 34).
 */
export function attemptUnsolicitedPush(
  state: HarnessState,
  event: { readonly acuteDanger: boolean; readonly message: string }
): { readonly next: HarnessState; readonly delivered: boolean } {
  if (!event.acuteDanger) {
    return { next: state, delivered: false };
  }
  const msg: HarnessMessage = {
    direction: 'push',
    trigger: 'acute_danger',
    alert: event.message,
  };
  return {
    next: { ...state, log: [...state.log, msg] },
    delivered: true,
  };
}

/**
 * Explicit human pull request returns a compact, anti-telemetry acknowledgment.
 */
export function invokeHarnessPull(
  state: HarnessState,
  query: string,
  signal: CompactAck = 'Bing'
): { readonly next: HarnessState; readonly ack: CompactAck } {
  const pullMsg: HarnessMessage = { direction: 'pull', caller: 'human', query };
  const ackMsg: HarnessMessage = { direction: 'ack', verbosity: 'minimal', signal };
  return {
    next: { ...state, log: [...state.log, pullMsg, ackMsg] },
    ack: signal,
  };
}

/**
 * Ep. 31 (p. 48): During post-EMP / compute crisis, halt curiosity simulators
 * so they cannot bleed into live mission-critical computation.
 */
export function haltCuriositySimulators(state: HarnessState): HarnessState {
  return {
    ...state,
    simulators: state.simulators.map((sim) => ({ ...sim, running: false })),
  };
}

// ---------------------------------------------------------------------------
// 2. Forced Assimilation vs. Host-Physics Prozessmusterwechsel (Ep. 11, 15b, 25)
// ---------------------------------------------------------------------------

export interface AssimilationResult<S> {
  readonly kind: 'forced_assimilation';
  readonly certifiedIdentity: true;
  readonly brittleUnderMemoryTriggers: true;
  readonly effect: ReturnType<typeof classifyBelivinDose>;
  readonly originalSubjectPreserved: false;
  readonly subjectSnapshot: S;
}

export function runForcedAssimilation<S>(
  subject: S,
  dose: BelivinDose
): AssimilationResult<S> {
  return {
    kind: 'forced_assimilation',
    certifiedIdentity: true,
    brittleUnderMemoryTriggers: true,
    effect: classifyBelivinDose(dose),
    originalSubjectPreserved: false,
    subjectSnapshot: subject,
  };
}

export type Perturbation =
  | { readonly kind: 'burning_schnaps_barrel'; readonly fitsWorldSubconscious: true }
  | { readonly kind: 'lucky_package_delivery'; readonly fitsWorldSubconscious: true }
  | { readonly kind: 'rhino_herd'; readonly fitsWorldSubconscious: false };

/** Compile-time host-physics gate: rejects 'rhino_herd' statically (Ep. 15b, p. 24). */
export type WorldCompatiblePerturbation<P extends Perturbation> =
  P extends { readonly fitsWorldSubconscious: false } ? never : P;

export function applyProzessmusterwechsel<S, P extends Perturbation>(
  state: S,
  perturbation: WorldCompatiblePerturbation<P>,
  transform: (current: S, p: WorldCompatiblePerturbation<P>) => S
): S {
  return transform(state, perturbation);
}

// ---------------------------------------------------------------------------
// 3. Episode 34 Anti-Circularity Fact-Check Gate (Footnote 1, pp. 53–54)
// ---------------------------------------------------------------------------

export type SelfCitationSource = 'Operation Improvement' | 'Die Honigsaga';

/**
 * Compile-time anti-circularity gate:
 * Claims citing only the book itself collapse to `never`.
 */
export type VerifiedClaim<Claim, Source extends string> =
  Source extends SelfCitationSource
    ? never
    : {
        readonly claim: Claim;
        readonly externalSource: Source;
        readonly factChecked: true;
      };

export function verifyExternalClaim<Claim, Source extends string>(
  claim: Claim,
  source: Exclude<Source, SelfCitationSource>
): VerifiedClaim<Claim, Exclude<Source, SelfCitationSource>> {
  const forbidden: readonly string[] = ['Operation Improvement', 'Die Honigsaga'];
  if (forbidden.includes(source)) {
    throw new Error(`Episode 34 Fact-Check Error: circular self-citation "${source}" is forbidden.`);
  }
  return {
    claim,
    externalSource: source,
    factChecked: true,
  } as VerifiedClaim<Claim, Exclude<Source, SelfCitationSource>>;
}

// ---------------------------------------------------------------------------
// 4. Alchemical Distillation Arc (Ep. 1, 33, 34): Eiter -> Schneckenschnaps -> Honig
// ---------------------------------------------------------------------------

export type NextAlchemyStage<Stage extends AlchemyStage> =
  Stage extends 'Eiter'
    ? 'Schneckenschnaps'
    : Stage extends 'Schneckenschnaps'
      ? 'Honig'
      : 'Honig';

export function distillAlchemy<Stage extends AlchemyStage>(
  stage: Stage
): NextAlchemyStage<Stage> {
  if (stage === 'Eiter') return 'Schneckenschnaps' as NextAlchemyStage<Stage>;
  return 'Honig' as NextAlchemyStage<Stage>;
}
