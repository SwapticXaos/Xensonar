/* TS-MOD-07: how loud a resident is, and whether the oscillator ball drives the residents.
   Production source: src/runtime/instrument/04_performance_and_output_profiles.js.
   This module also held an event log for Root Follow and the overtone arp. Nothing read it, so it is gone (TS-MOD-35).
   Zone: HOT-safe (pure arithmetic). */

export interface ResidentCouplingSettings {
  readonly residentsEnabled?: boolean;
  readonly residentBallCoupling: { readonly oscillatorBall?: boolean };
  readonly residentVolume: number;
}

export const RESIDENT_DEFAULT_VOLUME = 0.32;
export const RESIDENT_OUTPUT_GAIN_SCALE = 0.72;

export function isOscillatorBallResidentCoupled<T>(
  active: T,
  settings: Pick<ResidentCouplingSettings, 'residentsEnabled' | 'residentBallCoupling'>,
): T | boolean | undefined {
  return active && settings.residentsEnabled && settings.residentBallCoupling.oscillatorBall;
}

export function computeResidentHitGain(
  settings: Pick<ResidentCouplingSettings, 'residentVolume'>,
  velocity: number,
  weight: number,
): number {
  return velocity * weight * settings.residentVolume * RESIDENT_OUTPUT_GAIN_SCALE;
}
