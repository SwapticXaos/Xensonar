/* TS-MOD-27: Spectral Synthesis (machine `spektral-synthese-body`).
   A painted surface is measured (density, contrast, edges, register …), the measurements choose a HarmonicXplorE profile,
   the HarmonicXplorE engine renders it, and three envelope passes put the picture's structure back into the sound.

   Originals (origin/reference/ts-400.2, src/features/l3lab/spectralForge/integral/):
     carrierIntegralSpektralSynthese{Descriptor,Profile,RenderModifiers,Stochastic,Engine}.ts
   Production source: src/forge/editor/03_synthetic_sound_engines.js (LB, D3e, z3e, j3e, G3e, H3e, V3e, oK, iK, jM, DB).

   Two options of the original were never used by any caller and are gone: the stochastic layer (always off) and body
   variants (always null). Their constant share of the identity stays, because caches and stored renders use these keys.
   Zone: WARM (offline render preparation; no DOM, no timers). */

import { clampFinite, clampUnit } from '../core/numeric';
import { djb31Hash36, roundIdentity3 } from '../core/stableIdentity';
import type {
  HarmonicXplorePhase,
  HarmonicXploreProfile,
  HarmonicXploreSeriesType,
  HarmonicXploreTimbreFlavor,
} from '../runtime/harmonicXploreLens';

export interface SpectralSurface {
  readonly width: number;
  readonly height: number;
  get(x: number, y: number): number;
  getGrain(x: number, y: number): number;
}

/** The part of AudioBuffer the envelope passes use. */
export interface PcmBuffer {
  readonly length: number;
  readonly numberOfChannels: number;
  readonly sampleRate: number;
  getChannelData(channel: number): Float32Array;
}

export interface SpektralSyntheseDescriptor {
  hasMaterial: boolean;
  density: number;
  contrast: number;
  vertCenter: number;
  /** 0 = mostly vertical strokes, 1 = mostly horizontal bands. */
  horizontality: number;
  edgeDensity: number;
  /** Histogram entropy of the cell energies, not mere occupancy. */
  entropy: number;
  grainTexture: number;
  registerSpan: number;
  transientPositions: readonly number[];
  spectralStructureKey: string;
  descriptorKey: string;
}

export interface SpektralSyntheseRenderModifiers {
  policyVersion: string;
  hasMaterial: boolean;
  voiceCountBias: number;
  gainSpread: number;
  gainExponent: number;
  columnContrastAmount: number;
  attackMs: number;
  releaseMs: number;
  accentAmount: number;
  accentWidthMs: number;
  densitySpreadStrength: number;
  densityShadowLayers: number;
  densityShadowGain: number;
  swarmExtra: number;
  registerTilt: number;
  modifierKey: string;
}

export interface SpektralSyntheseRender<TBuffer extends PcmBuffer = PcmBuffer> {
  buffer: TBuffer;
  summary: { directEngineKey: string; carrierReading: string; presetId?: string; [key: string]: unknown };
}

const LABEL = 'Spectral Synthesis';
const MODIFIER_POLICY = 'spektral-render-modifiers-v1-descriptor-body';
const MAX_VOICES = 16;
const ATTACK_MS = [4, 128] as const;
const RELEASE_MS = [48, 620] as const;
const HISTOGRAM_BINS = 16;
/** Key of the original's switched-off stochastic layer. */
const STOCHASTIC_OFF_KEY = djb31Hash36('spektral-stochastic-v1-seed-visible-contract|off|xensonar-spektral-off|0|phase');

const EMPTY_DESCRIPTOR: SpektralSyntheseDescriptor = {
  hasMaterial: false,
  density: 0,
  contrast: 0,
  vertCenter: 0.5,
  horizontality: 0.5,
  edgeDensity: 0,
  entropy: 0,
  grainTexture: 0,
  registerSpan: 0,
  transientPositions: [],
  spectralStructureKey: 'spektral-synthese-structure-empty',
  descriptorKey: 'spektral-synthese-descriptor-empty-v2',
};

const keyOf = (...parts: readonly unknown[]): string => djb31Hash36(parts.join('|'));
const round = (value: number): number => roundIdentity3(clampUnit(value));
const permille = (value: number): number => Math.round(clampUnit(value) * 1000);

/** Digest of 4..16 column groups: mean energy and centroid, both in 1/31 steps. */
function buildStructureKey(energies: Float32Array, centroids: Float32Array, active: Uint8Array): string {
  const width = energies.length;
  const binCount = Math.min(16, Math.max(4, width));
  const parts: (string | number)[] = ['spektral-synthese-structure-v2', width, binCount];
  for (let bin = 0; bin < binCount; bin += 1) {
    const lo = Math.floor((bin / binCount) * width);
    const hi = Math.max(lo + 1, Math.floor(((bin + 1) / binCount) * width));
    let energySum = 0;
    let centroidSum = 0;
    let activeCount = 0;
    for (let x = lo; x < Math.min(width, hi); x += 1) {
      energySum += energies[x];
      if (active[x]) {
        centroidSum += centroids[x];
        activeCount += 1;
      }
    }
    const centroid = activeCount > 0 ? centroidSum / activeCount : 0.5;
    parts.push(`${Math.round((energySum / Math.max(1, hi - lo)) * 31)}:${Math.round(centroid * 31)}`);
  }
  return keyOf(...parts);
}

export function computeSpektralSyntheseDescriptor(surface: SpectralSurface | null | undefined): SpektralSyntheseDescriptor {
  if (!surface || surface.width < 1 || surface.height < 1) return EMPTY_DESCRIPTOR;
  const { width, height } = surface;
  const heightDen = Math.max(1, height - 1);
  const cellCount = Math.max(1, width * height);

  let minValue = 1;
  let maxValue = 0;
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) {
      const raw = clampUnit(surface.get(x, y));
      minValue = Math.min(minValue, raw);
      maxValue = Math.max(maxValue, raw);
    }
  }
  const rawSpan = Math.max(0, maxValue - minValue);
  if (rawSpan <= 0.008 && maxValue <= 0.018) return EMPTY_DESCRIPTOR;

  // A dark canvas floor must not count as painted material.
  const floor = minValue > 0.002 ? minValue : 0;
  const threshold = Math.max(floor + 0.006, floor + rawSpan * 0.035, 0.01);
  const valueDen = Math.max(1e-6, 1 - floor);
  const energyNormalizer = Math.max(1, height * 0.12);
  const aboveFloor = (raw: number): number => clampUnit((raw - floor) / valueDen);

  const energies = new Float32Array(width);
  const rawEnergies = new Float32Array(width);
  const centroids = new Float32Array(width).fill(0.5);
  const spreads = new Float32Array(width);
  const grainWeighted = new Float32Array(width);
  const grainWeights = new Float32Array(width);
  const active = new Uint8Array(width);
  const histogram = new Float64Array(HISTOGRAM_BINS);

  let activeCells = 0;
  let activeEnergy = 0;
  let brightnessSum = 0;
  let brightnessSumSq = 0;
  let gradientX = 0;
  let gradientY = 0;
  let gradientMax = 0;

  for (let x = 0; x < width; x += 1) {
    let energy = 0;
    let weightedY = 0;
    let weightedY2 = 0;
    let grainNum = 0;
    let grainDen = 0;
    for (let y = 0; y < height; y += 1) {
      const raw = clampUnit(surface.get(x, y));
      brightnessSum += raw;
      brightnessSumSq += raw * raw;
      if (raw <= threshold) continue;
      const value = aboveFloor(raw);
      if (value <= 1e-6) continue;
      const yNorm = (height - 1 - y) / heightDen;
      energy += value;
      activeEnergy += value;
      activeCells += 1;
      weightedY += value * yNorm;
      weightedY2 += value * yNorm * yNorm;
      grainNum += clampUnit(surface.getGrain(x, y)) * value;
      grainDen += value;
      histogram[Math.min(HISTOGRAM_BINS - 1, Math.floor(value * HISTOGRAM_BINS))] += value;

      const right = x < width - 1 ? clampUnit(surface.get(x + 1, y)) : raw;
      const down = y < height - 1 ? clampUnit(surface.get(x, y + 1)) : raw;
      const dX = Math.abs(aboveFloor(right) - value);
      const dY = Math.abs(aboveFloor(down) - value);
      gradientX += dX;
      gradientY += dY;
      gradientMax += Math.max(dX, dY);
    }
    rawEnergies[x] = energy;
    if (energy > 1e-6) {
      const centroid = weightedY / energy;
      active[x] = 1;
      energies[x] = Math.min(1, energy / energyNormalizer);
      centroids[x] = centroid;
      spreads[x] = clampUnit(Math.sqrt(Math.max(0, weightedY2 / energy - centroid * centroid)) / 0.12);
      grainWeighted[x] = grainNum;
      grainWeights[x] = grainDen;
    }
  }

  if (activeCells < 1 || activeEnergy <= 1e-6) {
    const tail = [width, height, permille(floor), permille(maxValue)];
    return {
      ...EMPTY_DESCRIPTOR,
      spectralStructureKey: keyOf('spektral-synthese-structure-v2-empty', ...tail),
      descriptorKey: keyOf('spektral-synthese-descriptor-v2-empty', ...tail),
    };
  }

  let activeColumns = 0;
  let energySum = 0;
  let centroidSum = 0;
  let spreadSum = 0;
  let grainNumSum = 0;
  let grainDenSum = 0;
  let maxRawEnergy = 0;
  for (let x = 0; x < width; x += 1) {
    maxRawEnergy = Math.max(maxRawEnergy, rawEnergies[x]);
    if (!active[x]) continue;
    activeColumns += 1;
    energySum += energies[x];
    centroidSum += centroids[x];
    spreadSum += spreads[x];
    grainNumSum += grainWeighted[x];
    grainDenSum += grainWeights[x];
  }
  const divisor = Math.max(1, activeColumns);
  const energyMean = energySum / divisor;
  const rawMean = brightnessSum / cellCount;
  const rawVariance = Math.max(0, brightnessSumSq / cellCount - rawMean * rawMean);

  let energyVariance = 0;
  let edgeSum = 0;
  let minCentroid = 1;
  let maxCentroid = 0;
  let previous = 0;
  const jumps: { ratio: number; diff: number }[] = [];
  const minJump = Math.max(0.018, maxRawEnergy * 0.12);
  for (let x = 0; x < width; x += 1) {
    const current = active[x] ? energies[x] : 0;
    if (active[x]) {
      energyVariance += (current - energyMean) ** 2;
      minCentroid = Math.min(minCentroid, centroids[x]);
      maxCentroid = Math.max(maxCentroid, centroids[x]);
    }
    if (x > 0) {
      edgeSum += Math.abs(current - previous);
      const diff = Math.abs(rawEnergies[x] - rawEnergies[x - 1]);
      const relative = diff / Math.max(1e-6, Math.max(rawEnergies[x], rawEnergies[x - 1]));
      if (diff > minJump && relative > 0.22) jumps.push({ ratio: x / (width - 1), diff: diff * relative });
    }
    previous = current;
  }
  const transientPositions = jumps
    .sort((a, b) => b.diff - a.diff)
    .slice(0, 5)
    .map((jump) => round(jump.ratio))
    .sort((a, b) => a - b);

  let entropy = 0;
  for (const energy of histogram) {
    const probability = energy / activeEnergy;
    if (probability > 1e-12) entropy -= probability * Math.log2(probability);
  }
  entropy /= Math.log2(HISTOGRAM_BINS);

  const gradientTotal = gradientX + gradientY;
  const measured = {
    density: round(activeColumns / width),
    contrast: round(Math.max(Math.sqrt(energyVariance / divisor) * 2.4, Math.sqrt(rawVariance) * 3.2)),
    vertCenter: round(centroidSum / divisor),
    horizontality: round(gradientTotal > 1e-9 ? gradientY / gradientTotal : 0.5),
    edgeDensity: round(Math.max(width > 1 ? (edgeSum / (width - 1)) * 3.2 : 0, (gradientMax / activeCells) * 3)),
    entropy: round(Math.max(entropy * 0.82, (spreadSum / divisor) * 0.32)),
    grainTexture: round(grainDenSum > 1e-6 ? grainNumSum / grainDenSum : 0),
    registerSpan: round((maxCentroid - minCentroid) / 0.85),
  };
  const spectralStructureKey = buildStructureKey(energies, centroids, active);
  return {
    hasMaterial: true,
    ...measured,
    transientPositions,
    spectralStructureKey,
    descriptorKey: keyOf(
      'spektral-synthese-descriptor-v2',
      width,
      height,
      permille(floor),
      permille(maxValue),
      activeColumns,
      activeCells,
      ...Object.values(measured),
      transientPositions.join(','),
      spectralStructureKey
    ),
  };
}

function pickSeries(d: SpektralSyntheseDescriptor): HarmonicXploreSeriesType {
  if (d.density < 0.18 && d.entropy < 0.3) return 'octave';
  if (d.vertCenter < 0.28) return 'lower';
  if (d.vertCenter > 0.72) return 'upper';
  if (d.edgeDensity > 0.52 && d.horizontality < 0.42) return 'numPrime';
  if (d.density > 0.55 && d.horizontality > 0.62 && d.entropy < 0.42) return 'numEven';
  if (d.density < 0.26 && d.registerSpan > 0.44) return 'numFibo';
  if (d.entropy > 0.66 && d.density < 0.5) return 'inharmonic';
  return 'natural';
}

function pickFlavor(d: SpektralSyntheseDescriptor): HarmonicXploreTimbreFlavor {
  if (d.edgeDensity > 0.58) return 'bell';
  if (d.contrast > 0.64) return 'bright';
  if (d.entropy > 0.55 && d.edgeDensity > 0.34) return 'metallic';
  if (d.density > 0.52 && d.horizontality > 0.58 && d.entropy < 0.42) return 'warm';
  if (d.entropy > 0.46 && d.horizontality > 0.5) return 'chorus';
  if (d.entropy > 0.48) return 'scatter';
  return 'resonator';
}

function pickPhase(d: SpektralSyntheseDescriptor): HarmonicXplorePhase {
  if (d.horizontality > 0.58) return 'phaseUp';
  return d.vertCenter < 0.32 ? 'phaseDown' : 'phaseFull';
}

function pickCarrierReading(d: SpektralSyntheseDescriptor, series: HarmonicXploreSeriesType): HarmonicXploreProfile['carrierReading'] {
  if (series === 'numPrime') return 'prime-skeleton';
  if (series === 'numFibo') return 'fibonacci-shell';
  return d.vertCenter < 0.32 || series === 'lower' ? 'undertone-mirror' : 'overtone-ribbon';
}

export function deriveSpektralSyntheseProfile(d: SpektralSyntheseDescriptor): HarmonicXploreProfile {
  const seriesType = pickSeries(d);
  const timbreFlavor = pickFlavor(d);
  const count = Math.max(3, Math.min(MAX_VOICES, 3 + Math.round(d.density * 11 + d.registerSpan * 2)));
  return {
    id: `spektral-synthese-derived-${d.descriptorKey}`,
    label: LABEL,
    seriesType,
    phase: pickPhase(d),
    count,
    carrierReading: pickCarrierReading(d, seriesType),
    timbreFlavor,
    swarmDispersion: roundIdentity3(Math.max(0, Math.min(0.78, d.entropy * 0.5 + d.edgeDensity * 0.14 + d.density * 0.12))),
    formantFocus: roundIdentity3(Math.max(0, Math.min(1, 0.48 + (0.5 - d.vertCenter) * 0.62 + d.contrast * 0.16))),
    summary: [
      LABEL,
      `Density ${d.density.toFixed(2)}`,
      `Contrast ${d.contrast.toFixed(2)}`,
      `Edge ${d.edgeDensity.toFixed(2)}`,
      `Texture ${count} Partials`,
      `Series ${seriesType}`,
      `Flavor ${timbreFlavor}`,
    ].join(' · '),
  };
}

export function deriveSpektralSyntheseRenderModifiers(d: SpektralSyntheseDescriptor): SpektralSyntheseRenderModifiers {
  const { density, contrast, edgeDensity: edge, entropy, horizontality: horizontal, registerSpan, vertCenter } = d;
  const fit = (value: number, lo: number, hi: number): number => roundIdentity3(clampFinite(value, lo, hi));
  const spread = fit((density - 0.2) / 0.74, 0, 1);
  // The order of these fields is part of `modifierKey`.
  const m = d.hasMaterial
    ? {
        voiceCountBias: Math.round(clampFinite((density - 0.22) * 8 + registerSpan * 2, -2, 6)),
        // Contrast separates foreground from background inside the body; later passes keep the peak, so it adds no loudness.
        gainSpread: roundIdentity3(1 + contrast * 1.55),
        gainExponent: fit(0.82 + contrast * 1.88, 0.72, 2.7),
        columnContrastAmount: fit((contrast - 0.1) / 0.76, 0, 1),
        // Edges speak faster, horizontal structures breathe longer.
        attackMs: fit(ATTACK_MS[1] - edge * (ATTACK_MS[1] - ATTACK_MS[0]), ...ATTACK_MS),
        releaseMs: fit(RELEASE_MS[0] + horizontal * (RELEASE_MS[1] - RELEASE_MS[0]), ...RELEASE_MS),
        accentAmount: fit(edge * (0.12 + contrast * 0.34), 0, 0.36),
        accentWidthMs: fit(10 + (1 - edge) * 40 + horizontal * 18, 8, 68),
        densitySpreadStrength: spread,
        densityShadowLayers: spread > 0.78 ? 3 : spread > 0.42 ? 2 : spread > 0.08 ? 1 : 0,
        densityShadowGain: fit(0.018 + spread * 0.074 + entropy * 0.016, 0, 0.12),
        swarmExtra: fit(entropy * 0.28 + edge * 0.06 + density * 0.04, 0, 0.42),
        registerTilt: fit((vertCenter - 0.5) * 1.4, -0.7, 0.7),
      }
    : {
        voiceCountBias: 0,
        gainSpread: 1,
        gainExponent: 1,
        columnContrastAmount: 0,
        attackMs: ATTACK_MS[1],
        releaseMs: RELEASE_MS[0],
        accentAmount: 0,
        accentWidthMs: 0,
        densitySpreadStrength: 0,
        densityShadowLayers: 0,
        densityShadowGain: 0,
        swarmExtra: 0,
        registerTilt: 0,
      };
  return {
    policyVersion: MODIFIER_POLICY,
    hasMaterial: d.hasMaterial,
    ...m,
    modifierKey: keyOf(
      MODIFIER_POLICY,
      d.hasMaterial ? 'material' : 'silent',
      ...Object.values(m),
      STOCHASTIC_OFF_KEY,
      'stochastic-off',
      0,
      'phase'
    ),
  };
}

export function applyModifiersToProfile(
  profile: HarmonicXploreProfile,
  modifiers: SpektralSyntheseRenderModifiers
): HarmonicXploreProfile {
  if (!modifiers.hasMaterial) return profile;
  return {
    ...profile,
    count: Math.max(3, Math.min(MAX_VOICES, profile.count + modifiers.voiceCountBias)),
    swarmDispersion: clampFinite((profile.swarmDispersion ?? 0) + modifiers.swarmExtra * 0.38, 0, 0.92),
    formantFocus: clampFinite((profile.formantFocus ?? 0.5) + modifiers.registerTilt * 0.18, 0, 1),
    summary: `${profile.summary} · spread ${modifiers.gainSpread.toFixed(2)} · attack ${modifiers.attackMs.toFixed(0)}ms`,
  };
}

const channelsOf = (buffer: PcmBuffer): Float32Array[] =>
  Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));

function peakOf(channels: readonly Float32Array[]): number {
  let peak = 0;
  for (const channel of channels) for (let i = 0; i < channel.length; i += 1) peak = Math.max(peak, Math.abs(channel[i]));
  return peak;
}

/** Turns the body down if a pass made it louder than before. */
function keepPeak(channels: readonly Float32Array[], before: number): void {
  if (before <= 1e-6) return;
  const after = peakOf(channels);
  if (after <= before) return;
  const trim = before / after;
  for (const channel of channels) for (let i = 0; i < channel.length; i += 1) channel[i] *= trim;
}

/** Pass 1: the loudness over time follows the energy of the painted columns. */
export function applyContrastDynamicsPass(
  buffer: PcmBuffer,
  surface: SpectralSurface | null | undefined,
  modifiers: SpektralSyntheseRenderModifiers
): void {
  const strength = modifiers.columnContrastAmount;
  if (!surface || surface.width < 2 || surface.height < 1 || strength <= 0.02) return;
  const { width, height } = surface;
  const columns = new Float32Array(width);
  let maxEnergy = 0;
  let sumEnergy = 0;
  for (let x = 0; x < width; x += 1) {
    let energy = 0;
    for (let y = 0; y < height; y += 1) energy += Math.max(0, surface.get(x, y));
    columns[x] = energy;
    maxEnergy = Math.max(maxEnergy, energy);
    sumEnergy += energy;
  }
  if (maxEnergy <= 1e-9) return;
  const mean = sumEnergy / width / maxEnergy;
  for (let x = 0; x < width; x += 1) columns[x] = Math.max(0, Math.min(1, columns[x] / maxEnergy));

  const channels = channelsOf(buffer);
  const before = peakOf(channels);
  const spread = 0.12 + (modifiers.gainSpread - 1) * 0.42;
  const gamma = modifiers.gainExponent;
  const shapedMean = Math.pow(mean, gamma);
  const meanDen = Math.max(0.12, 1 - Math.min(0.92, mean));
  const last = Math.max(1, buffer.length - 1);
  for (let i = 0; i < buffer.length; i += 1) {
    const at = (i / last) * (width - 1);
    const x0 = Math.max(0, Math.min(width - 1, Math.floor(at)));
    const e0 = columns[x0];
    const local = e0 + (columns[Math.min(width - 1, x0 + 1)] - e0) * (at - x0);
    const centered = (Math.pow(local, gamma) - shapedMean) / meanDen;
    const envelope = Math.max(0.42, Math.min(1.42, 1 + centered * spread * strength));
    if (Math.abs(envelope - 1) < 0.003) continue;
    for (const channel of channels) channel[i] = Math.max(-1, Math.min(1, channel[i] * envelope));
  }
  keepPeak(channels, before);
}

/** Pass 2: dense pictures get 1..3 quiet delayed shadows ("more bodies in the room"); sparse ones stay dry. */
export function applyDensitySpreadPass(
  buffer: PcmBuffer,
  descriptor: SpektralSyntheseDescriptor,
  modifiers: SpektralSyntheseRenderModifiers
): void {
  const strength = modifiers.densitySpreadStrength;
  const layers = modifiers.densityShadowLayers;
  if (strength <= 0.035 || layers < 1 || buffer.length < 8 || buffer.numberOfChannels < 1) return;
  const channels = channelsOf(buffer);
  const before = peakOf(channels);
  if (before <= 1e-6) return;
  const source = channels.map((channel) => channel.slice());
  const { entropy, registerSpan, horizontality } = descriptor;
  const delayMs = 5.5 + strength * 10.5;
  const delaySpreadMs = 4 + entropy * 9 + registerSpan * 7.5;
  const crossGain = channels.length > 1 ? (0.012 + entropy * 0.026 + (1 - horizontality) * 0.018) * strength : 0;
  for (let layer = 0; layer < layers; layer += 1) {
    const delay = Math.max(1, Math.round(((delayMs + delaySpreadMs * ((layer + 1) / layers)) * buffer.sampleRate) / 1000));
    const gain = modifiers.densityShadowGain * (1 - layer * 0.23);
    const polarity = layer % 2 === 0 ? 1 : -1;
    for (let ch = 0; ch < channels.length; ch += 1) {
      const out = channels[ch];
      const own = source[ch];
      const other = source[(ch + 1) % source.length];
      for (let i = delay; i < out.length; i += 1) {
        const shadow = own[i - delay] * gain + other[i - delay] * crossGain * polarity;
        out[i] = Math.max(-1, Math.min(1, out[i] + shadow));
      }
    }
  }
  keepPeak(channels, before);
}

/** Pass 3: short gain bells at the strongest column jumps. */
export function applyAccentPass(
  buffer: PcmBuffer,
  descriptor: SpektralSyntheseDescriptor,
  modifiers: SpektralSyntheseRenderModifiers
): void {
  const gain = modifiers.accentAmount;
  if (gain <= 0.005 || descriptor.transientPositions.length < 1) return;
  const width = Math.max(48, Math.round((buffer.sampleRate * modifiers.accentWidthMs) / 1000));
  const channels = channelsOf(buffer);
  for (const position of descriptor.transientPositions) {
    const center = Math.round(position * Math.max(1, buffer.length - 1));
    const hi = Math.min(buffer.length - 1, center + width);
    for (let i = Math.max(0, center - width); i <= hi; i += 1) {
      const distance = Math.abs(i - center) / width;
      const lift = gain * (1 - distance) * (1 - distance);
      if (lift <= 0) continue;
      for (const channel of channels) channel[i] = Math.max(-1, Math.min(1, channel[i] * (1 + lift)));
    }
  }
}

function resolveRenderState(surface: SpectralSurface | null | undefined) {
  const descriptor = computeSpektralSyntheseDescriptor(surface);
  const modifiers = deriveSpektralSyntheseRenderModifiers(descriptor);
  const profile = applyModifiersToProfile(deriveSpektralSyntheseProfile(descriptor), modifiers);
  const identity = [
    'spektral-synthese-route-v6-shared-render-state',
    descriptor.descriptorKey,
    descriptor.spectralStructureKey,
    descriptor.hasMaterial ? 'material' : 'silent',
    STOCHASTIC_OFF_KEY,
    modifiers.policyVersion,
    modifiers.modifierKey,
    descriptor.density,
    descriptor.contrast,
    descriptor.vertCenter,
    descriptor.horizontality,
    descriptor.edgeDensity,
    descriptor.entropy,
    descriptor.grainTexture,
    descriptor.registerSpan,
    descriptor.transientPositions.join(','),
    profile.seriesType,
    profile.phase,
    profile.count,
    profile.timbreFlavor ?? 'plain',
    profile.swarmDispersion ?? 0,
    profile.formantFocus ?? 0,
    modifiers.voiceCountBias,
    modifiers.gainSpread,
    modifiers.gainExponent,
    modifiers.attackMs,
    modifiers.releaseMs,
    modifiers.accentAmount,
    modifiers.densitySpreadStrength,
    modifiers.swarmExtra,
    modifiers.registerTilt,
  ];
  return { descriptor, modifiers, profile, identity };
}

/** Cache key of a render: changes with every measured property of the picture. */
export function buildSpektralSyntheseParamsHash(surface: SpectralSurface | null | undefined): string {
  return keyOf(...resolveRenderState(surface).identity);
}

/** `renderBody` is the HarmonicXplorE engine; it receives all arguments plus the profile derived from the picture. */
export async function renderSpektralSynthese<
  TArgs extends { spectralData?: SpectralSurface | null },
  TBuffer extends PcmBuffer,
>(
  args: TArgs,
  renderBody: (args: TArgs & { derivedProfile: HarmonicXploreProfile }) => Promise<SpektralSyntheseRender<TBuffer>>
): Promise<SpektralSyntheseRender<TBuffer>> {
  const { descriptor, modifiers, profile, identity } = resolveRenderState(args.spectralData);
  const { buffer, summary } = await renderBody({ ...args, derivedProfile: profile });
  applyContrastDynamicsPass(buffer, args.spectralData, modifiers);
  applyDensitySpreadPass(buffer, descriptor, modifiers);
  applyAccentPass(buffer, descriptor, modifiers);
  return {
    buffer,
    summary: {
      ...summary,
      presetId: `spektral-synthese×${descriptor.descriptorKey}`,
      carrierReading: `${summary.carrierReading} · ${LABEL}`,
      directEngineKey: keyOf(
        summary.directEngineKey,
        'spektral-synthese-audio-identity-v7-shared-render-state',
        LABEL,
        '',
        ...identity,
        'stochastic-off',
        'phase',
        0
      ),
    },
  };
}
