import type { DrumRenderRecipe, DrumSoftTransientRecipe } from './drumRenderRecipe';
import { resolveDrumRecipeBodyDurationSec } from './drumRenderRecipe';

/**
 * B-DRUM B2: Ahead-of-time PCM compiler for DrumRenderRecipe/v1.
 *
 * This module deliberately does NOT simplify the drum synthesis. It builds the
 * same WebAudio primitives described by DrumRenderRecipe inside an
 * OfflineAudioContext, renders them before realtime playback, and returns the
 * resulting mono Float32 body. Pan and cross-event choke remain runtime state.
 *
 * Product ownership, beat clock, scheduling, LiveMaster and AudioWorklet are
 * intentionally outside this module.
 */

export const DRUM_PCM_COMPILER_VERSION = 1 as const;
export const DRUM_PCM_DEFAULT_TAIL_MARGIN_SEC = 0.5;

export interface DrumPcmCompilerOptions {
  readonly sampleRate: number;
  readonly noiseTable?: Float32Array;
  readonly tailMarginSec?: number;
  readonly offlineContextFactory?: (channels: number, length: number, sampleRate: number) => OfflineAudioContext;
}

export interface CompiledDrumPcmBody {
  readonly compilerVersion: typeof DRUM_PCM_COMPILER_VERSION;
  readonly bodyKey: string;
  readonly cacheKey: string;
  readonly sampleRate: number;
  readonly noiseTableIdentity: string;
  readonly sourceStopFrame: number;
  readonly frameLength: number;
  readonly renderedDurationSec: number;
  readonly samples: Float32Array;
  readonly peak: number;
  readonly rms: number;
  readonly tailPeak: number;
  readonly bodyChannelLayout: 'mono-pre-pan';
  readonly panOwnedHere: false;
  readonly chokeOwnedHere: false;
  readonly clockOwnedHere: false;
  readonly productOwnerChanged: false;
}

export interface DrumPcmBank {
  readonly compilerVersion: typeof DRUM_PCM_COMPILER_VERSION;
  readonly sampleRate: number;
  readonly noiseTableIdentity: string;
  readonly bodies: ReadonlyMap<string, CompiledDrumPcmBody>;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const makeDriveCurve = (amount: number) => {
  const k = clamp(amount, 0.5, 8);
  const samples = 1024;
  const curve = new Float32Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const x = (i / (samples - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * k);
  }
  return curve;
};

const applySoftTransient = (gain: GainNode, time: number, recipe: DrumSoftTransientRecipe) => {
  gain.gain.cancelScheduledValues(time);
  gain.gain.setValueAtTime(recipe.initialGain, time);
  gain.gain.linearRampToValueAtTime(recipe.peakGain, time + recipe.attackSec);
  gain.gain.setTargetAtTime(recipe.targetGain, time + recipe.attackSec, recipe.targetTimeConstantSec);
};

const createOfflineContext = (
  channels: number,
  length: number,
  sampleRate: number,
  factory?: DrumPcmCompilerOptions['offlineContextFactory'],
) => {
  if (factory) return factory(channels, length, sampleRate);
  const Constructor = globalThis.OfflineAudioContext;
  if (typeof Constructor !== 'function') {
    throw new Error('OfflineAudioContext unavailable: Drum PCM compilation must run in a WebAudio-capable host');
  }
  return new Constructor(channels, length, sampleRate);
};

const createNoiseBuffer = (ctx: OfflineAudioContext, noiseTable: Float32Array) => {
  const buffer = ctx.createBuffer(1, noiseTable.length, ctx.sampleRate);
  // TS 5.9 types copyToChannel as ArrayBuffer-backed only. The offline compiler
  // accepts ArrayBufferLike input, so materialize an ordinary ArrayBuffer view
  // here. This is cold-path preparation and preserves every Float32 sample.
  const copy = new Float32Array(noiseTable.length);
  copy.set(noiseTable);
  buffer.copyToChannel(copy, 0, 0);
  return buffer;
};

const connect = (source: AudioNode, destination: AudioNode) => {
  source.connect(destination);
  return destination;
};

function buildRecipeGraph(
  ctx: OfflineAudioContext,
  destination: AudioNode,
  recipe: DrumRenderRecipe,
  noiseTable: Float32Array | null,
) {
  const makeNoiseSource = () => {
    if (!noiseTable) throw new Error(`Recipe ${recipe.pcmBodyKey} requires machine-shared noise data`);
    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(ctx, noiseTable);
    return source;
  };

  if (recipe.kind === 'kick') {
    const osc = ctx.createOscillator();
    const body = ctx.createGain();
    const clickNoise = makeNoiseSource();
    const clickFilter = ctx.createBiquadFilter();
    const clickGain = ctx.createGain();
    const sum = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const tone = ctx.createBiquadFilter();

    osc.type = recipe.bodyOsc.wave;
    connect(osc, body);
    connect(body, sum);
    connect(clickNoise, clickFilter);
    connect(clickFilter, clickGain);
    connect(clickGain, sum);
    connect(sum, shaper);
    connect(shaper, tone);
    connect(tone, destination);

    shaper.curve = makeDriveCurve(recipe.driveAmount);
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(recipe.lowpass.startHz, 0);
    tone.frequency.exponentialRampToValueAtTime(recipe.lowpass.endHz, recipe.lowpass.sweepSec);
    osc.frequency.setValueAtTime(recipe.bodyOsc.frequencyStartHz, 0);
    osc.frequency.exponentialRampToValueAtTime(recipe.bodyOsc.frequencyEndHz, recipe.bodyOsc.decaySec);
    body.gain.setValueAtTime(recipe.bodyOsc.gainStart, 0);
    body.gain.exponentialRampToValueAtTime(recipe.bodyOsc.gainEnd, recipe.bodyOsc.decaySec);
    clickFilter.type = 'highpass';
    clickFilter.frequency.setValueAtTime(recipe.click.highpassHz, 0);
    clickGain.gain.setValueAtTime(recipe.click.gainStart, 0);
    clickGain.gain.exponentialRampToValueAtTime(recipe.click.gainEnd, recipe.click.decaySec);

    osc.start(0);
    osc.stop(recipe.bodyOsc.stopSec);
    clickNoise.start(0);
    clickNoise.stop(recipe.click.stopSec);
    return;
  }

  if (recipe.kind === 'snare') {
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    const noise = makeNoiseSource();
    const noiseBand = ctx.createBiquadFilter();
    const noiseHigh = ctx.createBiquadFilter();
    const noiseGain = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const outGain = ctx.createGain();

    bodyOsc.type = recipe.bodyOsc.wave;
    connect(bodyOsc, bodyGain);
    connect(bodyGain, shaper);
    connect(noise, noiseBand);
    connect(noiseBand, noiseHigh);
    connect(noiseHigh, noiseGain);
    connect(noiseGain, shaper);
    connect(shaper, outGain);
    connect(outGain, destination);

    shaper.curve = makeDriveCurve(recipe.driveAmount);
    bodyOsc.frequency.setValueAtTime(recipe.bodyOsc.frequencyStartHz, 0);
    bodyOsc.frequency.exponentialRampToValueAtTime(recipe.bodyOsc.frequencyEndHz, recipe.bodyOsc.frequencyDecaySec);
    bodyGain.gain.setValueAtTime(recipe.bodyOsc.gainStart, 0);
    bodyGain.gain.exponentialRampToValueAtTime(recipe.bodyOsc.gainEnd, recipe.bodyOsc.gainDecaySec);
    noiseBand.type = 'bandpass';
    noiseBand.frequency.setValueAtTime(recipe.noise.bandpassHz, 0);
    noiseBand.Q.setValueAtTime(recipe.noise.bandpassQ, 0);
    noiseHigh.type = 'highpass';
    noiseHigh.frequency.setValueAtTime(recipe.noise.highpassHz, 0);
    noiseGain.gain.setValueAtTime(recipe.noise.gainStart, 0);
    noiseGain.gain.exponentialRampToValueAtTime(recipe.noise.gainEnd, recipe.noise.gainDecaySec);
    outGain.gain.setValueAtTime(recipe.outputGain.start, 0);
    outGain.gain.exponentialRampToValueAtTime(recipe.outputGain.end, recipe.outputGain.decaySec);

    bodyOsc.start(0);
    bodyOsc.stop(recipe.bodyOsc.stopSec);
    noise.start(0);
    noise.stop(recipe.noise.stopSec);
    return;
  }

  if (recipe.kind === 'hat') {
    const noise = makeNoiseSource();
    const hp = ctx.createBiquadFilter();
    const bp = ctx.createBiquadFilter();
    const lp = ctx.createBiquadFilter();
    const metallicA = ctx.createOscillator();
    const metallicB = ctx.createOscillator();
    const metallicGain = ctx.createGain();
    const noiseGain = ctx.createGain();
    const sum = ctx.createGain();
    const shaper = ctx.createWaveShaper();
    const gain = ctx.createGain();

    connect(noise, hp);
    connect(hp, bp);
    connect(bp, lp);
    connect(lp, noiseGain);
    connect(noiseGain, sum);
    metallicA.type = recipe.metallic.waveA;
    metallicB.type = recipe.metallic.waveB;
    connect(metallicA, metallicGain);
    connect(metallicB, metallicGain);
    connect(metallicGain, sum);
    connect(sum, shaper);
    connect(shaper, gain);
    connect(gain, destination);

    hp.type = 'highpass';
    hp.frequency.setValueAtTime(recipe.filters.highpassHz, 0);
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(recipe.filters.bandpassHz, 0);
    bp.Q.setValueAtTime(recipe.filters.bandpassQ, 0);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(recipe.filters.lowpassHz, 0);
    lp.Q.setValueAtTime(recipe.filters.lowpassQ, 0);
    noiseGain.gain.setValueAtTime(recipe.noiseGain, 0);
    metallicA.frequency.setValueAtTime(recipe.metallic.frequencyAHz, 0);
    metallicB.frequency.setValueAtTime(recipe.metallic.frequencyBHz, 0);
    applySoftTransient(metallicGain, 0, recipe.metallic.envelope);
    shaper.curve = makeDriveCurve(recipe.driveAmount);
    applySoftTransient(gain, 0, recipe.outputEnvelope);

    noise.start(0);
    noise.stop(recipe.sourceStopSec);
    metallicA.start(0);
    metallicB.start(0);
    metallicA.stop(recipe.sourceStopSec);
    metallicB.stop(recipe.sourceStopSec);
    return;
  }

  if (recipe.kind === 'clap') {
    for (const burst of recipe.bursts) {
      const noise = makeNoiseSource();
      const hp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      connect(noise, hp);
      connect(hp, gain);
      connect(gain, destination);
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(burst.highpassHz, burst.offsetSec);
      applySoftTransient(gain, burst.offsetSec, burst.envelope);
      noise.start(burst.offsetSec);
      noise.stop(burst.sourceStopSec);
    }
    return;
  }

  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = recipe.oscillator.wave;
  connect(osc, filter);
  connect(filter, gain);
  connect(gain, destination);
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(recipe.bandpass.frequencyHz, 0);
  filter.Q.setValueAtTime(recipe.bandpass.q, 0);
  osc.frequency.setValueAtTime(recipe.oscillator.frequencyStartHz, 0);
  osc.frequency.exponentialRampToValueAtTime(recipe.oscillator.frequencyEndHz, recipe.oscillator.sweepSec);
  gain.gain.setValueAtTime(recipe.gain.start, 0);
  gain.gain.exponentialRampToValueAtTime(recipe.gain.end, recipe.gain.decaySec);
  osc.start(0);
  osc.stop(recipe.oscillator.stopSec);
}

const fnv1aFloat32 = (values: Float32Array) => {
  let hash = 0x811c9dc5;
  const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
};

export function resolveDrumNoiseTableIdentity(noiseTable?: Float32Array): string {
  return noiseTable ? `fnv1a32:${fnv1aFloat32(noiseTable)}:${noiseTable.length}` : 'none';
}

export function resolveDrumPcmCacheKey(recipe: DrumRenderRecipe, sampleRate: number, noiseTable?: Float32Array): string {
  const noiseIdentity = recipe.exactPcmCacheRequiresNoiseTableIdentity
    ? resolveDrumNoiseTableIdentity(noiseTable)
    : 'not-required';
  return `drum-pcm-v${DRUM_PCM_COMPILER_VERSION}:${sampleRate}:${noiseIdentity}:${recipe.pcmBodyKey}`;
}

export function resolveDrumPcmRenderDurationSec(recipe: DrumRenderRecipe, tailMarginSec = DRUM_PCM_DEFAULT_TAIL_MARGIN_SEC): number {
  return resolveDrumRecipeBodyDurationSec(recipe) + Math.max(0.1, tailMarginSec);
}

const measure = (samples: Float32Array, sourceStopFrame: number) => {
  let peak = 0;
  let sumSquares = 0;
  let tailPeak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const magnitude = Math.abs(samples[i]);
    if (magnitude > peak) peak = magnitude;
    if (i >= sourceStopFrame && magnitude > tailPeak) tailPeak = magnitude;
    sumSquares += samples[i] * samples[i];
  }
  return {
    peak,
    rms: Math.sqrt(sumSquares / Math.max(1, samples.length)),
    tailPeak,
  };
};

export async function compileDrumRenderRecipeToPcm(
  recipe: DrumRenderRecipe,
  options: DrumPcmCompilerOptions,
): Promise<CompiledDrumPcmBody> {
  const sampleRate = Math.max(8000, Math.round(options.sampleRate));
  const needsNoise = recipe.exactPcmCacheRequiresNoiseTableIdentity;
  const noiseTable = needsNoise ? options.noiseTable ?? null : null;
  if (needsNoise && (!noiseTable || noiseTable.length < sampleRate)) {
    throw new Error(`Recipe ${recipe.pcmBodyKey} requires an explicit shared noise table with at least one second of PCM`);
  }
  const durationSec = resolveDrumPcmRenderDurationSec(recipe, options.tailMarginSec);
  const frameLength = Math.max(1, Math.ceil(durationSec * sampleRate));
  const ctx = createOfflineContext(1, frameLength, sampleRate, options.offlineContextFactory);
  buildRecipeGraph(ctx, ctx.destination, recipe, noiseTable);
  const rendered = await ctx.startRendering();
  const samples = new Float32Array(rendered.getChannelData(0));
  const sourceStopFrame = Math.min(samples.length, Math.ceil(resolveDrumRecipeBodyDurationSec(recipe) * sampleRate));
  const metrics = measure(samples, sourceStopFrame);
  const noiseTableIdentity = needsNoise ? resolveDrumNoiseTableIdentity(noiseTable ?? undefined) : 'not-required';
  return Object.freeze({
    compilerVersion: DRUM_PCM_COMPILER_VERSION,
    bodyKey: recipe.pcmBodyKey,
    cacheKey: resolveDrumPcmCacheKey(recipe, sampleRate, noiseTable ?? undefined),
    sampleRate,
    noiseTableIdentity,
    sourceStopFrame,
    frameLength: samples.length,
    renderedDurationSec: samples.length / sampleRate,
    samples,
    ...metrics,
    bodyChannelLayout: 'mono-pre-pan',
    panOwnedHere: false,
    chokeOwnedHere: false,
    clockOwnedHere: false,
    productOwnerChanged: false,
  });
}

export async function compileDrumPcmBank(
  recipes: readonly DrumRenderRecipe[],
  options: DrumPcmCompilerOptions,
): Promise<DrumPcmBank> {
  const bodies = new Map<string, CompiledDrumPcmBody>();
  for (const recipe of recipes) {
    const cacheKey = resolveDrumPcmCacheKey(recipe, options.sampleRate, options.noiseTable);
    if (bodies.has(cacheKey)) continue;
    const body = await compileDrumRenderRecipeToPcm(recipe, options);
    bodies.set(cacheKey, body);
  }
  return Object.freeze({
    compilerVersion: DRUM_PCM_COMPILER_VERSION,
    sampleRate: Math.max(8000, Math.round(options.sampleRate)),
    noiseTableIdentity: resolveDrumNoiseTableIdentity(options.noiseTable),
    bodies,
  });
}
