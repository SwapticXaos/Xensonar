/**
 * Execution Zones (Eugen Platthauer vs. Megan Heistercamp) and
 * Stabilized Liminal Gateway Chambers ("Spezialkammern zwischen den Universen").
 */

import type { NarrativePlane } from './units.ts';

export type ExecutionZone =
  | {
      readonly mode: 'eugen_script';
      readonly strictContract: true;
      readonly allowsRuntimeImprov: false;
    }
  | {
      readonly mode: 'megan_improv';
      readonly strictContract: false;
      readonly requiresHostPhysicsFit: true;
    }
  | {
      readonly mode: 'liminal_gateway';
      readonly bridges: readonly [NarrativePlane, NarrativePlane];
      readonly anchorVisual: string;
    };

export const EUGEN_SCRIPT_ZONE: ExecutionZone = {
  mode: 'eugen_script',
  strictContract: true,
  allowsRuntimeImprov: false,
};

export const MEGAN_IMPROV_ZONE: ExecutionZone = {
  mode: 'megan_improv',
  strictContract: false,
  requiresHostPhysicsFit: true,
};

/**
 * Ep. 26 (p. 36): A liminal chamber stabilized with familiar geometry (e.g., bedroom)
 * so one action coherently bridges two planes without prematurely collapsing either.
 */
export interface LiminalGatewayChamber<
  PlaneA extends NarrativePlane,
  PlaneB extends NarrativePlane,
  Payload,
> {
  readonly kind: 'liminal_gateway';
  readonly planes: readonly [PlaneA, PlaneB];
  readonly anchorVisual: string;
  readonly stabilized: boolean;
  readonly bridge: (input: Payload) => {
    readonly planeAEffect: { readonly plane: PlaneA; readonly payload: Payload };
    readonly planeBEffect: { readonly plane: PlaneB; readonly payload: Payload };
  };
}

export function createLiminalGateway<
  PlaneA extends NarrativePlane,
  PlaneB extends NarrativePlane,
  Payload,
>(
  planeA: PlaneA,
  planeB: PlaneB,
  anchorVisual: string
): LiminalGatewayChamber<PlaneA, PlaneB, Payload> {
  return {
    kind: 'liminal_gateway',
    planes: [planeA, planeB],
    anchorVisual,
    stabilized: true,
    bridge(payload: Payload) {
      return {
        planeAEffect: { plane: planeA, payload },
        planeBEffect: { plane: planeB, payload },
      };
    },
  };
}

/**
 * Ep. 29b (p. 44): Three mirroring architectural axes.
 */
export interface MirrorAxes<H, V, T> {
  readonly horizontal: H;
  readonly vertical: V;
  readonly thirdAxis: T;
}

export type ZoneAction =
  | { readonly kind: 'follow_script'; readonly step: string }
  | { readonly kind: 'ad_hoc_improv'; readonly idea: string; readonly fitsHostPhysics: boolean };

export type ZoneDecision =
  | { readonly accepted: true; readonly reason: string }
  | { readonly accepted: false; readonly reason: string };

/**
 * Ep. 40 (p. 58) & Ep. 15b (p. 24):
 * - Eugen Platthauer refuses runtime improvisation ("Ich kann nur nach Script").
 * - Megan's improv zone accepts spontaneous shifts only if they fit the host world's physics.
 */
export function enforceZonePolicy(zone: ExecutionZone, action: ZoneAction): ZoneDecision {
  if (zone.mode === 'eugen_script') {
    if (action.kind === 'ad_hoc_improv') {
      return {
        accepted: false,
        reason: 'Eugen Platthauer refusal: script-bound zone forbids runtime improvisation.',
      };
    }
    return { accepted: true, reason: `Executed scripted step: ${action.step}` };
  }

  if (zone.mode === 'megan_improv') {
    if (action.kind === 'ad_hoc_improv' && !action.fitsHostPhysics) {
      return {
        accepted: false,
        reason: 'Host-physics rejection: world subconscious rejects incompatible perturbation.',
      };
    }
    return { accepted: true, reason: 'Accepted world-compatible action.' };
  }

  return {
    accepted: true,
    reason: `Routed across liminal gateway (${zone.bridges[0]} <-> ${zone.bridges[1]}).`,
  };
}
