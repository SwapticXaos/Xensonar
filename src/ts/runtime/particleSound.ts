/* TS-MOD-36: which sound a particle or a wave plays, and at which pitch.
     1. sound    a stored selection is a built-in preset, a sample, or an entry of the shared sound catalog
     2. pitch    waves sound one octave below the playfield line; particles sound at the root times their ratio

   Originals (origin/reference/ts-400.2): src/features/soundLibrary/{particleSoundSelection,particlePitchRouting}.ts
   Production source: `BT`, `jH`, `GH`, `zhe`, `NT`, `Ghe` (src/audio/01_voice_and_rfl_ownership.js).
   Correction to the production code: a particle outside the range was set to the edge of the range, which is out of tune. The lower
     edge was 40 Hz with Quantize on and 80 Hz with Quantize off, so the same particle could change pitch with that switch. The range is
     40 to 2400 Hz now, and a pitch outside it moves by whole octaves.
   Zone: HOT-safe (per hit; no DOM, no audio nodes). */

import { clampNumLo, finiteOr, foldIntoRange } from '../core/numeric';

/* ============================================================================
 * 1. Sound
 * ========================================================================== */

export type ParticleSound =
  | { kind: 'preset'; presetId: string; selectionId: string }
  | { kind: 'sample'; sampleId: string; fallbackPresetId: string; selectionId: string; elasticPitchStable: boolean };

export interface ParticleSoundCatalog {
  isPreset(id: string): boolean;
  /** The particle preset of a catalog entry, if it has one. */
  presetOf(id: string): string | null | undefined;
}

const DEFAULT_PRESET = 'dust_chime';
const RESIDENT_FALLBACK_PRESET = 'fm_bell';

const SAMPLE_PREFIXES = [
  { prefix: 'resident-elastic-sample:', fallbackPresetId: RESIDENT_FALLBACK_PRESET, elasticPitchStable: true },
  { prefix: 'resident-sample:', fallbackPresetId: RESIDENT_FALLBACK_PRESET, elasticPitchStable: false },
  { prefix: 'sample:', fallbackPresetId: DEFAULT_PRESET, elasticPitchStable: false },
] as const;

export function readParticleSound(selectionId: string | null | undefined, catalog: ParticleSoundCatalog): ParticleSound {
  if (selectionId) {
    for (const { prefix, fallbackPresetId, elasticPitchStable } of SAMPLE_PREFIXES)
      if (selectionId.startsWith(prefix))
        return { kind: 'sample', sampleId: selectionId.slice(prefix.length), fallbackPresetId, selectionId, elasticPitchStable };
    const presetId = catalog.isPreset(selectionId) ? selectionId : catalog.presetOf(selectionId);
    if (presetId) return { kind: 'preset', presetId, selectionId };
  }
  return { kind: 'preset', presetId: DEFAULT_PRESET, selectionId: DEFAULT_PRESET };
}

/** The synth preset to use, also in place of a sample that is not loaded. */
export const synthPresetOf = (sound: ParticleSound): string => (sound.kind === 'preset' ? sound.presetId : sound.fallbackPresetId);

/* ============================================================================
 * 2. Pitch
 * ========================================================================== */

const LOWEST_TONE_HZ = 24;
const HIGHEST_TONE_HZ = 6000;
const LOWEST_PARTICLE_HZ = 40;
const HIGHEST_PARTICLE_HZ = 2400;
const FIFTH = 1.5;

const audibleHz = (hz: number): number => (hz ? clampNumLo(finiteOr(hz, 220), LOWEST_TONE_HZ, HIGHEST_TONE_HZ) : 220);

export function waveToneHz(input: {
  /** The playfield line, one octave above the sound. */
  lineHz: number;
  /** Octave switches of the lane, times a held interval. */
  factor: number;
  /** Sector waves sound a fifth higher. */
  sector?: boolean;
  /** A key names the exact pitch; it is not limited. */
  exact?: boolean;
}): number {
  const hz = (input.lineHz / 2) * input.factor;
  const sector = input.sector ? FIFTH : 1;
  if (input.exact && Number.isFinite(input.lineHz) && input.lineHz > 0) return hz * sector;
  const tone = audibleHz(hz);
  return input.sector && !input.exact ? clampNumLo(tone * FIFTH, LOWEST_TONE_HZ, HIGHEST_TONE_HZ) : tone * sector;
}

export function particlePitch(rootHz: number, ratio: number, factor: number): { rootFreq: number; playbackFreq: number } {
  const rootFreq = audibleHz(rootHz);
  return { rootFreq, playbackFreq: foldIntoRange(rootFreq * ratio * factor, LOWEST_PARTICLE_HZ, HIGHEST_PARTICLE_HZ) };
}
