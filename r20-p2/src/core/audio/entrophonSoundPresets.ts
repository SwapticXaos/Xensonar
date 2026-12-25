import {
  ENTROPHON_DEFAULT_SOUND_CONFIG,
  getEntrophonSurfaceSoundConfig,
  setEntrophonSurfaceSoundConfig,
  type EntrophonSurfaceSoundConfig,
  type EntrophonUnifiedSoundConfig,
} from './xensonarMicrotonalSoundEngine';

/**
 * Voicing presets for the Entrophon wave voice.
 *
 * A preset only shapes the voice. It never touches the fields that decide pitch, level or whether the
 * engine is active (rootFreq, tuningId, tuningStrength, enabled, engineAmount, volume): pitch stays owned
 * by the Xensonar grid and loudness stays under the player's control.
 *
 * Every preset is a COMPLETE patch over ENTROPHON_PRESET_FIELDS, so switching never leaves residue of the
 * previous preset behind. Costs follow the live admission model (oscillators + 1.35 per delay tail) and
 * none exceeds the default voice, so presets do not reduce how many voices can sound together.
 */
export const ENTROPHON_PRESET_FIELDS = [
  'waveform', 'detune', 'unison', 'attack', 'decay', 'sustain', 'release', 'pitchBend', 'pitchBendTime',
  'filterType', 'filterFreqBase', 'filterResonance', 'filterEnvAmount', 'filterDecay',
  'delayAmount', 'reverbAmount', 'distortion', 'colorAmount', 'foldAmount',
  'filterKeytrack', 'unisonSpread', 'colorSet',
] as const satisfies ReadonlyArray<keyof EntrophonSurfaceSoundConfig>;

export type EntrophonPresetField = (typeof ENTROPHON_PRESET_FIELDS)[number];
export type EntrophonPresetPatch = Pick<EntrophonSurfaceSoundConfig, EntrophonPresetField>;

export type EntrophonSoundPreset = {
  id: string;
  label: string;
  hint: string;
  patch: EntrophonPresetPatch;
};

const BASE: EntrophonPresetPatch = Object.fromEntries(
  ENTROPHON_PRESET_FIELDS.map((field) => [field, ENTROPHON_DEFAULT_SOUND_CONFIG.wave[field]]),
) as EntrophonPresetPatch;

const preset = (id: string, label: string, hint: string, overrides: Partial<EntrophonPresetPatch>): EntrophonSoundPreset => ({
  id,
  label,
  hint,
  patch: Object.freeze({ ...BASE, ...overrides }) as EntrophonPresetPatch,
});

export const ENTROPHON_WAVE_SOUND_PRESETS: readonly EntrophonSoundPreset[] = Object.freeze([
  preset('standard', 'Standard', 'Die ursprüngliche Entrophon-Stimme, unverändert.', {}),
  preset('reiner-sinus', 'Reiner Sinus', 'Eine einzelne, saubere Stimme zum Hören und Prüfen von Stimmungen und Intervallen.', {
    waveform: 'sine', unison: 1, detune: 0, unisonSpread: 0, attack: 0.008, decay: 0.05, sustain: 1, release: 0.3,
    pitchBend: 0, pitchBendTime: 0.05, filterType: 'lowpass', filterFreqBase: 9000, filterResonance: 0.7,
    filterEnvAmount: 0, filterDecay: 0.1, filterKeytrack: 0, delayAmount: 0, reverbAmount: 0.08,
    distortion: 0, foldAmount: 0, colorAmount: 0, colorSet: 'default',
  }),
  preset('glasharfe', 'Glasharfe', 'Weich, glasig und ruhig; die Glocken-Partials tragen den Schimmer, die Stimmung bleibt klar lesbar.', {
    waveform: 'triangle', unison: 2, detune: 3, unisonSpread: 0, attack: 0.025, decay: 0.3, sustain: 0.7, release: 0.9,
    pitchBend: 0, pitchBendTime: 0.05, filterType: 'lowpass', filterFreqBase: 5200, filterResonance: 1.2,
    filterEnvAmount: 0.2, filterDecay: 0.4, filterKeytrack: 0.5, delayAmount: 0.12, reverbAmount: 0.38,
    distortion: 0.04, foldAmount: 0.03, colorAmount: 0.55, colorSet: 'bell',
  }),
  preset('marimba-holz', 'Marimba-Holz', 'Perkussiver Holzanschlag mit kurzem Klang; hohe Töne bleiben klar, tiefe werden nicht matt.', {
    waveform: 'triangle', unison: 1, detune: 0, unisonSpread: 0, attack: 0.0008, decay: 0.18, sustain: 0, release: 0.22,
    pitchBend: -0.08, pitchBendTime: 0.04, filterType: 'lowpass', filterFreqBase: 3200, filterResonance: 2.2,
    filterEnvAmount: 1.1, filterDecay: 0.09, filterKeytrack: 0.7, delayAmount: 0.08, reverbAmount: 0.18,
    distortion: 0.08, foldAmount: 0.02, colorAmount: 0.5, colorSet: 'bell',
  }),
  preset('orgelhauch', 'Orgelhauch', 'Tragender Orgelton mit Oktave, Quinte und Doppeloktave; weicher Einsatz, voller Sustain.', {
    waveform: 'triangle', unison: 1, detune: 0, unisonSpread: 0, attack: 0.012, decay: 0.02, sustain: 1, release: 0.12,
    pitchBend: 0, pitchBendTime: 0.05, filterType: 'lowpass', filterFreqBase: 4800, filterResonance: 0.9,
    filterEnvAmount: 0, filterDecay: 0.1, filterKeytrack: 0.3, delayAmount: 0, reverbAmount: 0.3,
    distortion: 0.1, foldAmount: 0, colorAmount: 0.8, colorSet: 'harmonic',
  }),
  preset('bohrsaege', 'Bohrsäge', 'Bissiger Lead: Sägezahn mit offenem Fächer und schnell öffnendem Filter, der der Tonhöhe folgt.', {
    waveform: 'sawtooth', unison: 3, detune: 9, unisonSpread: 0.35, attack: 0.002, decay: 0.12, sustain: 0.45, release: 0.22,
    pitchBend: 0.2, pitchBendTime: 0.06, filterType: 'lowpass', filterFreqBase: 3400, filterResonance: 7,
    filterEnvAmount: 0.9, filterDecay: 0.14, filterKeytrack: 0.6, delayAmount: 0.2, reverbAmount: 0.12,
    distortion: 0.4, foldAmount: 0.2, colorAmount: 0.35, colorSet: 'harmonic',
  }),
  preset('neutralterz-blaeser', 'Neutralterz-Bläser', 'Rohrblattartig mit neutraler Terz und Septime und einem kleinen Atem-Einschwung nach unten.', {
    waveform: 'square', unison: 2, detune: 5, unisonSpread: 0, attack: 0.022, decay: 0.15, sustain: 0.7, release: 0.25,
    pitchBend: -0.15, pitchBendTime: 0.08, filterType: 'lowpass', filterFreqBase: 2400, filterResonance: 3,
    filterEnvAmount: 0.5, filterDecay: 0.2, filterKeytrack: 0.5, delayAmount: 0.05, reverbAmount: 0.2,
    distortion: 0.22, foldAmount: 0.1, colorAmount: 0.7, colorSet: 'neutral',
  }),
  preset('sub-puls', 'Sub-Puls', 'Runder Bass mit Sub-Oktaven; der Filter bleibt tief und folgt der Tonhöhe kaum.', {
    waveform: 'sine', unison: 1, detune: 0, unisonSpread: 0, attack: 0.004, decay: 0.1, sustain: 0.8, release: 0.16,
    pitchBend: 0, pitchBendTime: 0.05, filterType: 'lowpass', filterFreqBase: 900, filterResonance: 1.4,
    filterEnvAmount: 0.5, filterDecay: 0.12, filterKeytrack: 0.2, delayAmount: 0, reverbAmount: 0,
    distortion: 0.25, foldAmount: 0.1, colorAmount: 0.9, colorSet: 'sub',
  }),
  preset('chorwolke', 'Chorwolke', 'Breiter Pad: vier Stimmen mit Fächer, langsames Atmen, neutrale Farbe und langer Schweif.', {
    waveform: 'sawtooth', unison: 4, detune: 16, unisonSpread: 0.6, attack: 0.18, decay: 0.5, sustain: 0.8, release: 1.6,
    pitchBend: 0, pitchBendTime: 0.05, filterType: 'lowpass', filterFreqBase: 2200, filterResonance: 1.6,
    filterEnvAmount: 0.35, filterDecay: 0.9, filterKeytrack: 0.55, delayAmount: 0.25, reverbAmount: 0.55,
    distortion: 0.1, foldAmount: 0.05, colorAmount: 0.5, colorSet: 'neutral',
  }),
  preset('glas-zerrbild', 'Glas-Zerrbild', 'Metallisch und gefaltet: Bandpass mit Glocken-Partials, aggressiv aber begrenzt.', {
    waveform: 'sawtooth', unison: 2, detune: 22, unisonSpread: 0.5, attack: 0.001, decay: 0.07, sustain: 0.25, release: 0.3,
    pitchBend: 0, pitchBendTime: 0.05, filterType: 'bandpass', filterFreqBase: 2800, filterResonance: 9,
    filterEnvAmount: 1, filterDecay: 0.1, filterKeytrack: 0.45, delayAmount: 0.3, reverbAmount: 0.28,
    distortion: 0.55, foldAmount: 1.1, colorAmount: 0.9, colorSet: 'bell',
  }),
]);

/** Live admission cost of one fully admitted voice, mirroring estimateEntrophonWaveRuntimeCost. */
export function estimateEntrophonPresetVoiceCost(patch: EntrophonPresetPatch): number {
  const colors = patch.colorAmount > 0.025 ? 3 : 0;
  return patch.unison + colors + (patch.delayAmount > 0.002 ? 1.35 : 0);
}

export function getEntrophonWavePreset(id: string): EntrophonSoundPreset | undefined {
  return ENTROPHON_WAVE_SOUND_PRESETS.find((entry) => entry.id === id);
}

export function applyEntrophonWavePreset(id: string): EntrophonUnifiedSoundConfig | null {
  const found = getEntrophonWavePreset(id);
  return found ? setEntrophonSurfaceSoundConfig('wave', { ...found.patch }) : null;
}

/** Id of the preset whose every voicing field equals the current wave config, or null when customised. */
export function matchEntrophonWavePreset(cfg: EntrophonSurfaceSoundConfig = getEntrophonSurfaceSoundConfig('wave')): string | null {
  for (const entry of ENTROPHON_WAVE_SOUND_PRESETS) {
    const same = ENTROPHON_PRESET_FIELDS.every((field) => {
      const a = cfg[field];
      const b = entry.patch[field];
      return typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : a === b;
    });
    if (same) return entry.id;
  }
  return null;
}
