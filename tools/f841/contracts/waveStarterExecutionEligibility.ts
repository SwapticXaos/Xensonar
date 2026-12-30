export type WaveStarterExecutionEligibility = {
  c11Allowed: boolean;
  coreOwnerAllowed: boolean;
  c11BypassReason: string | null;
  coreOwnerBypassReason: string | null;
};

/**
 * Backend capability gate. Musical meaning is resolved before this point;
 * this function only states which existing executor vocabulary can represent it.
 */
export function resolveWaveStarterExecutionEligibility(args: {
  heldLong: boolean;
  forceSustainExtend: boolean;
  bodyExciterExpected: boolean;
  activeWaveAux: boolean;
  waveGradientAmount: number;
  overtonesEnabled: boolean;
  overtoneMode: 'direct' | 'arp' | 'hybrid';
  swellBlend: number;
  c11CorePlanReady: boolean;
  c11CorePlanReason?: string | null;
}): WaveStarterExecutionEligibility {
  if (args.heldLong || args.forceSustainExtend) {
    return {
      c11Allowed: false,
      coreOwnerAllowed: false,
      c11BypassReason: 'hold-release-lifecycle',
      coreOwnerBypassReason: 'hold-release-lifecycle',
    };
  }
  if (args.bodyExciterExpected) {
    return {
      c11Allowed: false,
      coreOwnerAllowed: false,
      c11BypassReason: 'body-exciter-lifecycle',
      coreOwnerBypassReason: 'body-exciter-lifecycle',
    };
  }

  const c11Allowed = args.c11CorePlanReady;
  const c11BypassReason = c11Allowed ? null : (args.c11CorePlanReason || 'c11-core-plan');

  // XNC/XRG/old Native Pilot still consume only the older preset/frequency/peak
  // contract. They cannot represent product-side aux sends, direct overtones,
  // swell reinforcement, or even the small gradient-shape transform.
  let coreOwnerBypassReason: string | null = null;
  if (args.activeWaveAux) coreOwnerBypassReason = 'wave-aux-routing';
  else if (args.waveGradientAmount > 0.0001) coreOwnerBypassReason = 'gradient-modulation';
  else if (args.overtonesEnabled) coreOwnerBypassReason = 'extra-overtone-layer';
  else if (args.swellBlend > 0.02) coreOwnerBypassReason = 'swell-reinforcement';

  return {
    c11Allowed,
    coreOwnerAllowed: coreOwnerBypassReason === null,
    c11BypassReason,
    coreOwnerBypassReason,
  };
}
