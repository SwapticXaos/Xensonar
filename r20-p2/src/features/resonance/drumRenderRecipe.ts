import type { DrumKit } from '../xensonar/domain/instrumentData';
import type { DrumStyle } from './drumMachine';
import type { DrumVoice } from './drumMachineTypes';

/**
 * B-DRUM B0/B1: pure, renderer-neutral description of the current DrumMachine
 * one-shot body at the `DrumMachine.trigger(...)` seam.
 *
 * It deliberately owns no clock, AudioContext, scheduler, output bus, Worklet,
 * native host, or product ownership.  Its job is only to make every scalar that
 * currently determines the audible drum body explicit.
 */

export const DRUM_RENDER_RECIPE_CONTRACT_VERSION = 1 as const;

export type DrumOscWave = 'sine' | 'square' | 'sawtooth' | 'triangle';

export interface DrumKitRenderProfile {
  readonly kickPitchStart: number;
  readonly kickPitchEnd: number;
  readonly kickDecay: number;
  readonly kickDrive: number;
  readonly kickOsc: DrumOscWave;
  readonly kickClickHz: number;
  readonly snareToneHz: number;
  readonly snareNoiseHz: number;
  readonly snareOsc: DrumOscWave;
  readonly hatHz: number;
  readonly hatDecay: number;
  readonly hatOscA: DrumOscWave;
  readonly hatOscB: DrumOscWave;
  readonly hatMetalMix: number;
  readonly hatNoiseMix: number;
  readonly noiseColor: number;
  readonly clapBursts: number;
  readonly clapSpacing: number;
  readonly percRatio: number;
  readonly percOsc: DrumOscWave;
  readonly percDecay: number;
}

export const DRUM_KIT_RENDER_PROFILE: Readonly<Record<DrumKit, DrumKitRenderProfile>> = Object.freeze({
  dusty_tape: Object.freeze({ kickPitchStart:128,kickPitchEnd:38,kickDecay:0.18,kickDrive:1.7,kickOsc:'sine',kickClickHz:1580,snareToneHz:180,snareNoiseHz:2400,snareOsc:'triangle',hatHz:7600,hatDecay:0.075,hatOscA:'square',hatOscB:'triangle',hatMetalMix:1,hatNoiseMix:1,noiseColor:0.85,clapBursts:3,clapSpacing:0.012,percRatio:1.33,percOsc:'sine',percDecay:0.1 }),
  membrane_box: Object.freeze({ kickPitchStart:112,kickPitchEnd:30,kickDecay:0.22,kickDrive:1.4,kickOsc:'sine',kickClickHz:1440,snareToneHz:208,snareNoiseHz:2100,snareOsc:'sine',hatHz:6900,hatDecay:0.09,hatOscA:'square',hatOscB:'triangle',hatMetalMix:0.86,hatNoiseMix:1.04,noiseColor:0.72,clapBursts:3,clapSpacing:0.013,percRatio:1.18,percOsc:'sine',percDecay:0.11 }),
  glass_metal: Object.freeze({ kickPitchStart:142,kickPitchEnd:48,kickDecay:0.14,kickDrive:2.1,kickOsc:'triangle',kickClickHz:1920,snareToneHz:250,snareNoiseHz:3600,snareOsc:'triangle',hatHz:9800,hatDecay:0.055,hatOscA:'triangle',hatOscB:'triangle',hatMetalMix:1.18,hatNoiseMix:0.86,noiseColor:1,clapBursts:3,clapSpacing:0.011,percRatio:1.72,percOsc:'triangle',percDecay:0.085 }),
  asphalt_punch: Object.freeze({ kickPitchStart:154,kickPitchEnd:41,kickDecay:0.16,kickDrive:2.45,kickOsc:'sine',kickClickHz:1980,snareToneHz:196,snareNoiseHz:2820,snareOsc:'triangle',hatHz:8400,hatDecay:0.06,hatOscA:'square',hatOscB:'sawtooth',hatMetalMix:1.2,hatNoiseMix:0.82,noiseColor:0.78,clapBursts:4,clapSpacing:0.009,percRatio:1.26,percOsc:'triangle',percDecay:0.08 }),
  velvet_breaks: Object.freeze({ kickPitchStart:102,kickPitchEnd:28,kickDecay:0.24,kickDrive:1.18,kickOsc:'sine',kickClickHz:1260,snareToneHz:164,snareNoiseHz:1820,snareOsc:'sine',hatHz:6000,hatDecay:0.11,hatOscA:'triangle',hatOscB:'sine',hatMetalMix:0.52,hatNoiseMix:1.08,noiseColor:0.6,clapBursts:3,clapSpacing:0.014,percRatio:1.08,percOsc:'sine',percDecay:0.14 }),
  neon_arc: Object.freeze({ kickPitchStart:136,kickPitchEnd:52,kickDecay:0.13,kickDrive:1.95,kickOsc:'triangle',kickClickHz:2380,snareToneHz:282,snareNoiseHz:4220,snareOsc:'square',hatHz:11000,hatDecay:0.05,hatOscA:'sawtooth',hatOscB:'triangle',hatMetalMix:1.42,hatNoiseMix:0.74,noiseColor:1.05,clapBursts:5,clapSpacing:0.007,percRatio:1.88,percOsc:'triangle',percDecay:0.068 }),
  bronze_static: Object.freeze({ kickPitchStart:118,kickPitchEnd:34,kickDecay:0.21,kickDrive:1.62,kickOsc:'triangle',kickClickHz:1710,snareToneHz:228,snareNoiseHz:3040,snareOsc:'triangle',hatHz:8800,hatDecay:0.08,hatOscA:'triangle',hatOscB:'square',hatMetalMix:1.26,hatNoiseMix:0.92,noiseColor:0.92,clapBursts:4,clapSpacing:0.011,percRatio:1.62,percOsc:'triangle',percDecay:0.11 }),
  resin_tom: Object.freeze({ kickPitchStart:96,kickPitchEnd:26,kickDecay:0.26,kickDrive:1.34,kickOsc:'sine',kickClickHz:1180,snareToneHz:146,snareNoiseHz:1620,snareOsc:'sine',hatHz:5200,hatDecay:0.12,hatOscA:'square',hatOscB:'triangle',hatMetalMix:0.4,hatNoiseMix:1.16,noiseColor:0.56,clapBursts:2,clapSpacing:0.016,percRatio:0.94,percOsc:'sine',percDecay:0.16 }),
  paper_spark: Object.freeze({ kickPitchStart:126,kickPitchEnd:44,kickDecay:0.15,kickDrive:1.52,kickOsc:'triangle',kickClickHz:2120,snareToneHz:214,snareNoiseHz:3380,snareOsc:'square',hatHz:9700,hatDecay:0.045,hatOscA:'square',hatOscB:'triangle',hatMetalMix:0.98,hatNoiseMix:1.22,noiseColor:1,clapBursts:4,clapSpacing:0.008,percRatio:1.44,percOsc:'triangle',percDecay:0.072 }),
});

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function resolveDrumStyleForRendering(style: DrumStyle): DrumStyle {
  return {
    edge: clamp(style.edge, 0, 1),
    softness: clamp(style.softness, 0, 1),
    air: clamp(style.air, 0, 1),
    snap: clamp(style.snap, 0, 1),
    swing: clamp(style.swing, 0, 1),
    pan: clamp(style.pan, -1, 1),
    decayScale: clamp(style.decayScale, 0.25, 2),
    chokeGroup: style.chokeGroup === 'hat' ? 'hat' : 'none',
  };
}

export type DrumSoftTransientRecipe = {
  readonly initialGain: 0.0001;
  readonly peakGain: number;
  readonly attackSec: number;
  readonly targetGain: 0.0001;
  readonly targetTimeConstantSec: number;
};

export type DrumRecipeCommon = {
  readonly contractVersion: typeof DRUM_RENDER_RECIPE_CONTRACT_VERSION;
  readonly voice: DrumVoice;
  readonly kit: DrumKit;
  readonly level: number;
  readonly style: DrumStyle;
  readonly pan: number;
  readonly bodyChannelLayout: 'mono-pre-pan';
  readonly sourceNoise: 'none' | 'machine-shared-noise-table-v1';
  readonly noiseStartsAtOffsetZero: boolean;
  readonly runtimeInteraction: 'none' | 'register-open-hat' | 'choke-current-open-hat';
  readonly runtimeChokeReleaseSec: number | null;
  /** Stable cache key for the mono one-shot body; excludes pan/swing/choke state. */
  readonly pcmBodyKey: string;
  readonly pcmBodyFinite: true;
  readonly exactPcmCacheRequiresSampleRate: true;
  readonly exactPcmCacheRequiresNoiseTableIdentity: boolean;
  readonly notes: readonly string[];
};

export type KickDrumRenderRecipe = DrumRecipeCommon & {
  readonly kind: 'kick';
  readonly bodyOsc: {
    readonly wave: DrumOscWave;
    readonly frequencyStartHz: number;
    readonly frequencyEndHz: number;
    readonly gainStart: number;
    readonly gainEnd: 0.0001;
    readonly decaySec: number;
    readonly stopSec: number;
  };
  readonly click: {
    readonly highpassHz: number;
    readonly gainStart: number;
    readonly gainEnd: 0.0001;
    readonly decaySec: number;
    readonly stopSec: 0.02;
  };
  readonly driveAmount: number;
  readonly lowpass: { readonly startHz: number; readonly endHz: number; readonly sweepSec: number };
};

export type SnareDrumRenderRecipe = DrumRecipeCommon & {
  readonly kind: 'snare';
  readonly bodyOsc: {
    readonly wave: DrumOscWave;
    readonly frequencyStartHz: number;
    readonly frequencyEndHz: number;
    readonly frequencyDecaySec: number;
    readonly gainStart: number;
    readonly gainEnd: 0.0001;
    readonly gainDecaySec: number;
    readonly stopSec: 0.16;
  };
  readonly noise: {
    readonly bandpassHz: number;
    readonly bandpassQ: number;
    readonly highpassHz: number;
    readonly gainStart: number;
    readonly gainEnd: 0.0001;
    readonly gainDecaySec: number;
    readonly stopSec: 0.2;
  };
  readonly driveAmount: number;
  readonly outputGain: { readonly start: 1; readonly end: 0.0001; readonly decaySec: number };
};

export type HatDrumRenderRecipe = DrumRecipeCommon & {
  readonly kind: 'hat';
  readonly open: boolean;
  readonly filters: {
    readonly highpassHz: number;
    readonly bandpassHz: number;
    readonly bandpassQ: number;
    readonly lowpassHz: number;
    readonly lowpassQ: number;
  };
  readonly noiseGain: number;
  readonly metallic: {
    readonly waveA: DrumOscWave;
    readonly waveB: DrumOscWave;
    readonly frequencyAHz: number;
    readonly frequencyBHz: number;
    readonly envelope: DrumSoftTransientRecipe;
  };
  readonly driveAmount: number;
  readonly outputEnvelope: DrumSoftTransientRecipe;
  readonly sourceStopSec: number;
};

export type ClapDrumRenderRecipe = DrumRecipeCommon & {
  readonly kind: 'clap';
  readonly bursts: readonly {
    readonly offsetSec: number;
    readonly highpassHz: number;
    readonly envelope: DrumSoftTransientRecipe;
    readonly sourceStopSec: number;
  }[];
};

export type PercDrumRenderRecipe = DrumRecipeCommon & {
  readonly kind: 'perc';
  readonly oscillator: {
    readonly wave: DrumOscWave;
    readonly frequencyStartHz: number;
    readonly frequencyEndHz: number;
    readonly sweepSec: number;
    readonly stopSec: number;
  };
  readonly bandpass: { readonly frequencyHz: number; readonly q: number };
  readonly gain: { readonly start: number; readonly end: 0.0001; readonly decaySec: number };
};

export type DrumRenderRecipe =
  | KickDrumRenderRecipe
  | SnareDrumRenderRecipe
  | HatDrumRenderRecipe
  | ClapDrumRenderRecipe
  | PercDrumRenderRecipe;

export type ResolveDrumRenderRecipeArgs = {
  readonly voice: DrumVoice;
  readonly level: number;
  readonly kit: DrumKit;
  readonly style: DrumStyle;
};

const keyNumber = (value: number) => Number(value.toFixed(12));
const bodyKeyFor = (voice: DrumVoice, kit: DrumKit, level: number, style: DrumStyle) => JSON.stringify([
  DRUM_RENDER_RECIPE_CONTRACT_VERSION,
  voice,
  kit,
  keyNumber(level),
  keyNumber(style.edge),
  keyNumber(style.softness),
  keyNumber(style.air),
  keyNumber(style.snap),
  keyNumber(style.decayScale),
]);

const softTransient = (peakGain: number, attack: number, release: number): DrumSoftTransientRecipe => ({
  initialGain: 0.0001,
  peakGain: Math.max(0.0002, peakGain),
  attackSec: Math.max(0.0012, attack),
  targetGain: 0.0001,
  targetTimeConstantSec: Math.max(0.004, release),
});

const commonFor = (voice: DrumVoice, kit: DrumKit, level: number, style: DrumStyle): DrumRecipeCommon => {
  const usesNoise = voice !== 'perc';
  const runtimeInteraction = style.chokeGroup !== 'hat'
    ? 'none'
    : voice === 'hat_open'
      ? 'register-open-hat'
      : voice === 'hat_closed'
        ? 'choke-current-open-hat'
        : 'none';
  return {
    contractVersion: DRUM_RENDER_RECIPE_CONTRACT_VERSION,
    voice,
    kit,
    level,
    style,
    pan: style.pan,
    bodyChannelLayout: 'mono-pre-pan',
    sourceNoise: usesNoise ? 'machine-shared-noise-table-v1' : 'none',
    noiseStartsAtOffsetZero: usesNoise,
    runtimeInteraction,
    runtimeChokeReleaseSec: runtimeInteraction === 'choke-current-open-hat' ? 0.01 : null,
    pcmBodyKey: bodyKeyFor(voice, kit, level, style),
    pcmBodyFinite: true,
    exactPcmCacheRequiresSampleRate: true,
    exactPcmCacheRequiresNoiseTableIdentity: usesNoise,
    notes: Object.freeze([
      'pan is post-body and intentionally excluded from pcmBodyKey',
      'swing is already timing semantics and does not affect DrumMachine.trigger body rendering',
      'hat choke is cross-event runtime state and intentionally excluded from pcmBodyKey',
      'level remains in pcmBodyKey because current nonlinear voices can change timbre with input level',
    ]),
  };
};

export function resolveDrumRenderRecipe(args: ResolveDrumRenderRecipeArgs): DrumRenderRecipe | null {
  const style = resolveDrumStyleForRendering(args.style);
  const level = clamp(args.level, 0, 1.5);
  if (level <= 0.0001) return null;
  const profile = DRUM_KIT_RENDER_PROFILE[args.kit];
  const common = commonFor(args.voice, args.kit, level, style);

  if (args.voice === 'kick') {
    const driveAmount = profile.kickDrive * lerp(0.78, 1.22, style.edge);
    const decaySec = profile.kickDecay * style.decayScale * lerp(1.18, 0.84, style.snap) * lerp(1.16, 0.9, 1 - style.softness);
    return {
      ...common,
      kind: 'kick',
      bodyOsc: { wave: profile.kickOsc, frequencyStartHz: profile.kickPitchStart, frequencyEndHz: profile.kickPitchEnd, gainStart: level, gainEnd: 0.0001, decaySec, stopSec: decaySec + 0.02 },
      click: {
        highpassHz: profile.kickClickHz + driveAmount * 180 + style.air * 720,
        gainStart: level * lerp(0.08, 0.22, style.snap),
        gainEnd: 0.0001,
        decaySec: lerp(0.024, 0.012, style.snap),
        stopSec: 0.02,
      },
      driveAmount,
      lowpass: {
        startHz: profile.kickPitchStart * lerp(5.4, 6.8, style.air),
        endHz: Math.max(140, profile.kickPitchEnd * lerp(6.2, 7.6, style.air)),
        sweepSec: decaySec,
      },
    };
  }

  if (args.voice === 'snare') {
    const bodyFrequencyDecaySec = lerp(0.08, 0.13, style.softness) * style.decayScale;
    const bodyGainDecaySec = lerp(0.08, 0.14, style.softness) * style.decayScale;
    const noiseDecaySec = lerp(0.21, 0.12, style.snap) * style.decayScale;
    const outputDecaySec = lerp(0.28, 0.18, style.snap) * style.decayScale;
    return {
      ...common,
      kind: 'snare',
      bodyOsc: {
        wave: profile.snareOsc,
        frequencyStartHz: profile.snareToneHz * lerp(0.92, 1.12, style.snap),
        frequencyEndHz: profile.snareToneHz * lerp(0.5, 0.72, style.softness),
        frequencyDecaySec: bodyFrequencyDecaySec,
        gainStart: level * lerp(0.18, 0.34, style.snap),
        gainEnd: 0.0001,
        gainDecaySec: bodyGainDecaySec,
        stopSec: 0.16,
      },
      noise: {
        bandpassHz: profile.snareNoiseHz * lerp(0.82, 1.18, style.air),
        bandpassQ: 0.7 + profile.noiseColor * 0.75 + style.snap * 0.3,
        highpassHz: 1100 + profile.noiseColor * 700 + style.air * 1200,
        gainStart: level * lerp(0.42, 0.78, style.edge),
        gainEnd: 0.0001,
        gainDecaySec: noiseDecaySec,
        stopSec: 0.2,
      },
      driveAmount: lerp(1.05, 2.1, (style.edge + style.snap) * 0.5),
      outputGain: { start: 1, end: 0.0001, decaySec: outputDecaySec },
    };
  }

  if (args.voice === 'hat_closed' || args.voice === 'hat_open') {
    const open = args.voice === 'hat_open';
    const bodyHz = profile.hatHz * lerp(0.78, 1.14, style.air) * (open ? 0.92 : 0.84);
    const sourceStopSec = open ? 0.14 : 0.065;
    return {
      ...common,
      kind: 'hat',
      open,
      filters: {
        highpassHz: bodyHz * lerp(0.5, 0.7, style.air),
        bandpassHz: bodyHz,
        bandpassQ: lerp(0.55, 0.95, style.edge) * (open ? 0.9 : 1),
        lowpassHz: Math.min(12000, bodyHz * lerp(0.95, 1.32, style.air) * (open ? 1.12 : 1)),
        lowpassQ: 0.25 + style.edge * 0.12,
      },
      noiseGain: profile.hatNoiseMix,
      metallic: {
        waveA: profile.hatOscA,
        waveB: profile.hatOscB,
        frequencyAHz: bodyHz * 0.43,
        frequencyBHz: bodyHz * 0.57,
        envelope: softTransient(
          level * lerp(0.04, 0.12, style.edge) * profile.hatMetalMix,
          lerp(0.0032, 0.0012, style.snap),
          (open ? lerp(0.042, 0.02, style.snap) : lerp(0.026, 0.012, style.snap)) * style.decayScale,
        ),
      },
      driveAmount: lerp(0.72, 1.8, style.edge),
      outputEnvelope: softTransient(
        level * (open ? 0.2 : 0.15) * lerp(0.85, 1.12, style.air),
        lerp(0.0034, 0.0012, 1 - style.softness),
        (open ? profile.hatDecay * lerp(1.18, 0.76, style.snap) : profile.hatDecay * lerp(0.92, 0.55, style.snap)) * style.decayScale,
      ),
      sourceStopSec,
    };
  }

  if (args.voice === 'clap') {
    const bursts = Array.from({ length: profile.clapBursts }, (_, idx) => {
      const offsetSec = idx * profile.clapSpacing;
      return Object.freeze({
        offsetSec,
        highpassHz: profile.snareNoiseHz * 0.75 + idx * 120 + style.air * 300,
        envelope: softTransient(
          level * Math.max(0.04, 0.12 - idx * 0.024) * lerp(0.9, 1.15, style.snap),
          lerp(0.0022, 0.0012, style.snap),
          lerp(0.034, 0.018, style.snap) * style.decayScale,
        ),
        sourceStopSec: offsetSec + 0.08,
      });
    });
    return { ...common, kind: 'clap', bursts };
  }

  const sweepSec = lerp(profile.percDecay, profile.percDecay * 0.7, style.snap) * style.decayScale;
  return {
    ...common,
    kind: 'perc',
    oscillator: {
      wave: profile.percOsc,
      frequencyStartHz: 280 * profile.percRatio,
      frequencyEndHz: 180 * profile.percRatio,
      sweepSec,
      stopSec: profile.percDecay * style.decayScale + 0.02,
    },
    bandpass: {
      frequencyHz: 520 * profile.percRatio * lerp(0.88, 1.2, style.air),
      q: 3.8 + style.edge * 1.4,
    },
    gain: {
      start: level * lerp(0.18, 0.28, style.snap),
      end: 0.0001,
      decaySec: lerp(profile.percDecay * 1.2, profile.percDecay * 0.82, style.snap) * style.decayScale,
    },
  };
}

/** Pure clone of the current machine-shared random noise table generation. */
export function createDrumNoiseTableData(sampleRate: number, random: () => number = Math.random): Float32Array {
  const length = Math.max(1, Math.floor(sampleRate));
  const data = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const white = random() * 2 - 1;
    data[i] = white * (0.6 + random() * 0.4);
  }
  return data;
}

export function resolveDrumPcmBankDecision(recipe: DrumRenderRecipe) {
  return Object.freeze({
    eligibleAsFiniteMonoBody: true,
    bodyKey: recipe.pcmBodyKey,
    panCanRemainRuntime: true,
    swingAlreadyOutsideBody: true,
    chokeMustRemainRuntimeState: recipe.voice === 'hat_open' || recipe.voice === 'hat_closed',
    requiresNoiseTableIdentity: recipe.exactPcmCacheRequiresNoiseTableIdentity,
    levelMustRemainInExactBodyKey: true,
    reason: 'Current DrumMachine voices are finite one-shots before stereo pan; only hat choke is cross-event state. Nonlinear shapers make level part of an exact body key.',
  });
}

export function resolveDrumRecipeBodyDurationSec(recipe: DrumRenderRecipe): number {
  switch (recipe.kind) {
    case 'kick': return Math.max(recipe.bodyOsc.stopSec, recipe.click.stopSec);
    case 'snare': return Math.max(recipe.bodyOsc.stopSec, recipe.noise.stopSec);
    case 'hat': return recipe.sourceStopSec;
    case 'clap': return recipe.bursts.reduce((max, burst) => Math.max(max, burst.sourceStopSec), 0);
    case 'perc': return recipe.oscillator.stopSec;
  }
}

export function estimateExactDrumPcmBodyBytes(recipe: DrumRenderRecipe, sampleRate: number): number {
  return Math.ceil(resolveDrumRecipeBodyDurationSec(recipe) * Math.max(1, sampleRate)) * Float32Array.BYTES_PER_ELEMENT;
}
