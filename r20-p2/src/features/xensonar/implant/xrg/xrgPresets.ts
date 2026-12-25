/**
 * Resident preset table for the XRG voice core.
 *
 * Input format is compatible with the 401 `manifest.presets` tone records
 * ({ freqMul, gainMul, cutoffHz, resonance, delay, duration, waveform }) plus three
 * optional envelope fields (attack, sustain, release). Compilation happens once on the
 * main thread; the render thread only ever sees a flat Float32Array.
 *
 * NOTE: DEMO_MANIFEST below is a format-compatible placeholder authored for this lab.
 * In Xensonar, pass the real manifest — the implant does not change preset definitions.
 */
import { XRG } from './xrgAbi';

export type XrgWaveform = 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface XrgPresetTone {
  freqMul: number;
  gainMul: number;
  cutoffHz: number;
  resonance: number;
  delay: number;
  duration: number;
  waveform: XrgWaveform;
  attack?: number;
  sustain?: number;
  release?: number;
  panSpread?: number;
}

export interface XrgManifest {
  presets: Record<string, readonly XrgPresetTone[]>;
}

export interface NormalizedTone extends Required<XrgPresetTone> {
  rank: number;
}

export interface CompiledXrgPresets {
  ids: string[];
  count: number;
  table: Float32Array;
  toneCounts: Int32Array;
  tones: NormalizedTone[][];
  index(id: string): number;
}

const WAVE_CODE: Record<XrgWaveform, number> = { sine: 0, triangle: 1, sawtooth: 2, square: 3 };

/** The 15 WaveStarter ids named in the 401 protocol, plus one secondary (class C) voice. */
export const PLAYER_PRESET_IDS = [
  'glass_ping', 'soft_pluck', 'bell_tone', 'clean_pluck', 'deep_sub', 'vibrato_glass', 'tape_halo',
  'membrane_thump', 'reed_sigh', 'spark_chime', 'bowed_glass', 'kalimba_tine', 'gong_wash', 'chime_spray', 'dust_pulse',
] as const;
export const SECONDARY_PRESET_ID = 'x_resonance_halo';

const t = (
  waveform: XrgWaveform,
  freqMul: number,
  gainMul: number,
  duration: number,
  extra: Partial<XrgPresetTone> = {},
): XrgPresetTone => ({
  waveform,
  freqMul,
  gainMul,
  duration,
  cutoffHz: extra.cutoffHz ?? 12000,
  resonance: extra.resonance ?? 0.707,
  delay: extra.delay ?? 0,
  ...extra,
});

export const DEMO_MANIFEST: XrgManifest = {
  presets: {
    glass_ping: [t('sine', 1, 0.5, 1.4), t('sine', 2.76, 0.22, 0.8), t('sine', 5.4, 0.1, 0.4)],
    soft_pluck: [t('triangle', 1, 0.5, 0.9, { cutoffHz: 2400, resonance: 1.2 }), t('sawtooth', 1, 0.12, 0.35, { cutoffHz: 1800 })],
    bell_tone: [t('sine', 1, 0.45, 2.6), t('sine', 2, 0.25, 1.8), t('sine', 3.01, 0.14, 1.2), t('sine', 4.2, 0.08, 0.8), t('sine', 5.43, 0.05, 0.5)],
    clean_pluck: [t('sawtooth', 1, 0.35, 0.6, { cutoffHz: 3200, resonance: 2 }), t('triangle', 2, 0.12, 0.3)],
    deep_sub: [t('sine', 0.5, 0.55, 1.6), t('triangle', 1, 0.15, 1.0, { cutoffHz: 600 })],
    vibrato_glass: [t('sine', 1, 0.35, 1.8), t('sine', 1.004, 0.3, 1.8), t('sine', 2.01, 0.1, 1.0)],
    tape_halo: [
      t('triangle', 1, 0.28, 2.2, { cutoffHz: 1800, attack: 0.06 }),
      t('triangle', 1.5, 0.12, 2.0, { cutoffHz: 1500, attack: 0.08, delay: 0.02 }),
      t('sine', 2, 0.1, 1.6, { attack: 0.05 }),
    ],
    membrane_thump: [t('sine', 0.5, 0.6, 0.35, { cutoffHz: 400 }), t('triangle', 1, 0.2, 0.18, { cutoffHz: 800, resonance: 3 }), t('square', 1.5, 0.05, 0.08, { cutoffHz: 900 })],
    reed_sigh: [
      t('sawtooth', 1, 0.22, 1.8, { cutoffHz: 1400, resonance: 1.8, attack: 0.08, sustain: 0.7, release: 0.25 }),
      t('square', 2, 0.06, 1.6, { cutoffHz: 1600, attack: 0.1, sustain: 0.6, release: 0.25 }),
    ],
    spark_chime: [t('sine', 2, 0.25, 0.6), t('sine', 3, 0.18, 0.5, { delay: 0.03 }), t('sine', 4.5, 0.12, 0.4, { delay: 0.06 }), t('sine', 6, 0.08, 0.3, { delay: 0.09 })],
    bowed_glass: [
      t('sine', 1, 0.32, 4, { attack: 0.25, sustain: 0.8, release: 0.6 }),
      t('sine', 2, 0.12, 4, { attack: 0.3, sustain: 0.7, release: 0.6 }),
      t('triangle', 3, 0.05, 3.5, { cutoffHz: 4000, attack: 0.35, sustain: 0.6, release: 0.5 }),
    ],
    kalimba_tine: [t('sine', 1, 0.5, 1.1), t('sine', 5.9, 0.12, 0.15), t('triangle', 1, 0.1, 0.5, { cutoffHz: 2000 })],
    gong_wash: [
      t('sine', 0.5, 0.3, 4.5), t('sine', 1.13, 0.22, 3.8), t('sine', 1.6, 0.16, 3.2, { delay: 0.01 }), t('sine', 2.31, 0.12, 2.6, { delay: 0.02 }),
      t('triangle', 3.2, 0.06, 2, { cutoffHz: 3000, delay: 0.03 }), t('sine', 4.7, 0.05, 1.5, { delay: 0.04 }),
      t('sine', 6.1, 0.04, 1.2, { delay: 0.05 }), t('sine', 7.9, 0.03, 1.0, { delay: 0.06 }),
    ],
    chime_spray: [
      t('sine', 2, 0.16, 0.5), t('sine', 2.5, 0.14, 0.5, { delay: 0.015 }), t('sine', 3, 0.12, 0.5, { delay: 0.03 }),
      t('sine', 3.75, 0.1, 0.5, { delay: 0.045 }), t('sine', 4.5, 0.08, 0.5, { delay: 0.06 }), t('sine', 5.25, 0.07, 0.5, { delay: 0.075 }),
      t('sine', 6, 0.06, 0.5, { delay: 0.09 }),
    ],
    dust_pulse: [
      t('square', 1, 0.12, 0.12, { cutoffHz: 900, resonance: 4 }),
      t('square', 1.5, 0.08, 0.12, { cutoffHz: 1200, resonance: 4, delay: 0.06 }),
      t('square', 2, 0.06, 0.12, { cutoffHz: 1500, resonance: 4, delay: 0.12 }),
    ],
    [SECONDARY_PRESET_ID]: [t('sine', 1, 0.2, 2.2, { attack: 0.04, panSpread: 0.4 }), t('sine', 2.005, 0.1, 1.8, { attack: 0.06, panSpread: 0.4 })],
  },
};

function normalize(tone: XrgPresetTone, id: string): Required<XrgPresetTone> {
  if (!(tone.waveform in WAVE_CODE)) throw new Error(`xrg-preset:${id}: unknown waveform ${String(tone.waveform)}`);
  const duration = Math.max(0.02, Number(tone.duration) || 0.5);
  return {
    freqMul: Number(tone.freqMul) || 1,
    gainMul: Math.max(0, Number(tone.gainMul) || 0),
    cutoffHz: Math.max(20, Number(tone.cutoffHz) || 12000),
    resonance: Math.max(0.3, Number(tone.resonance) || 0.707),
    delay: Math.max(0, Number(tone.delay) || 0),
    duration,
    waveform: tone.waveform,
    attack: Math.max(0.0005, tone.attack ?? Math.min(0.004, duration * 0.1)),
    sustain: Math.min(1, Math.max(0, tone.sustain ?? 0)),
    release: Math.max(0.002, tone.release ?? 0.012),
    panSpread: Math.min(1, Math.max(0, tone.panSpread ?? 0.12)),
  };
}

/** Cold path: validate, importance-sort (gain desc, then lower partial first) and flatten. */
export function compileXrgPresets(manifest: XrgManifest, order?: readonly string[]): CompiledXrgPresets {
  const ids = [...(order ?? Object.keys(manifest.presets))];
  if (ids.length > XRG.MAX_PRESETS) throw new Error('xrg-preset: too many presets');
  const table = new Float32Array(XRG.MAX_PRESETS * XRG.MAX_TONES * XRG.TONE_STRIDE);
  const toneCounts = new Int32Array(XRG.MAX_PRESETS);
  const tones: NormalizedTone[][] = [];
  const index = new Map<string, number>();
  ids.forEach((id, p) => {
    const src = manifest.presets[id];
    if (!src || src.length === 0) throw new Error(`xrg-preset:${id}: missing`);
    const sorted = src
      .map((x) => normalize(x, id))
      .sort((a, b) => b.gainMul - a.gainMul || a.freqMul - b.freqMul)
      .slice(0, XRG.MAX_TONES)
      .map((x, rank) => ({ ...x, rank }));
    tones.push(sorted);
    toneCounts[p] = sorted.length;
    index.set(id, p);
    sorted.forEach((x, j) => {
      const b = (p * XRG.MAX_TONES + j) * XRG.TONE_STRIDE;
      table[b + XRG.P_FREQ_MUL] = x.freqMul;
      table[b + XRG.P_GAIN_MUL] = x.gainMul;
      table[b + XRG.P_CUTOFF] = x.cutoffHz;
      table[b + XRG.P_Q] = x.resonance;
      table[b + XRG.P_DELAY] = x.delay;
      table[b + XRG.P_DUR] = x.duration;
      table[b + XRG.P_WAVE] = WAVE_CODE[x.waveform];
      table[b + XRG.P_ATTACK] = x.attack;
      table[b + XRG.P_SUSTAIN] = x.sustain;
      table[b + XRG.P_RELEASE] = x.release;
      table[b + XRG.P_RANK] = j;
      table[b + XRG.P_PAN_SPREAD] = x.panSpread;
    });
  });
  return {
    ids,
    count: ids.length,
    table,
    toneCounts,
    tones,
    index: (id: string) => index.get(id) ?? -1,
  };
}
