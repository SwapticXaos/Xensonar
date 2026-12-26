/* TS-MOD-30: from picture columns to sustained voices.
   Cecilia and Bert do not play one note per painted line. They look for stretches in which the picture is dense, treat each
   stretch as one window, and give it a few voices whose LocalField follows the picture's energy and centre of gravity.
   Cecilia merges generously and bends far; Bert splits at jumps and valleys and stays closer to the measured values.

   Originals (origin/reference/ts-400.2, src/features/l3lab/spectralForge/rootFollow/):
     buildV2IntervalWindowBodyPlan.ts (Cecilia), buildBranchB573SynthWindowBodyPlan.ts (Bert)
   Zone: COLD (on demand; no DOM, no timers). */

import { clampFinite, meanOf } from '../core/numeric';
import type { LocalFieldState } from '../runtime/localFieldCurves';
import {
  CARRIER_LAYERS,
  LAYER_OF_MATERIAL,
  LAYER_OF_REGIME,
  addReading,
  columnCharacter,
  curveField,
  layerOfAnchor,
  noScores,
  relativeToPeak,
  resampleCurve,
  sumOf,
  weightedMean,
  type CarrierLayer,
  type CarrierScene,
  type LayerScores,
  type MaterialReading,
  type PaintedAnchor,
} from './carrierReading';

export interface WindowVoice {
  id: string;
  windowId: string;
  layer: CarrierLayer;
  startBeat: number;
  durationBeats: number;
  hz: number;
  velocity: number;
  gate: number;
  localField: LocalFieldState | null;
  spectralWindowMeta: SpectralWindowMeta | null;
}

export interface WindowPlan {
  windowCount: number;
  voices: WindowVoice[];
}

type CeciliaRole = 'body' | 'surface' | 'skin' | 'articulation';
type BertRole = 'body-core' | 'spectral-surface' | 'residual-skin' | 'transient-articulation';

/** Stored with Cecilia's notes; the Root Follow bank keeps it when a project is saved. */
export interface SpectralWindowMeta {
  schemaVersion: 1;
  windowId: string;
  windowRole: CeciliaRole;
  layer: CarrierLayer | 'mixed';
  anchorCount: number;
  bindingCount: number;
  allocationCount: number;
  startTimeIndex: number;
  endTimeIndex: number;
  yMinBin: number;
  yMaxBin: number;
  yCentroidBin: number;
  ySpread: number;
  energyGraph: number[];
  densityGraph: number[];
  centroidGraph: number[];
  spreadGraph: number[];
  continuity: number;
  roughness: number;
  transientness: number;
}

const CURVE_POINTS = 96;
const MIN_VOICE_BEATS = 0.0625;

const clampHz = (hz: number): number => clampFinite(hz, 20, 12000);
const clampSigned = (value: number): number => clampFinite(value, -1, 1);
const ascending = (values: number[]): number[] => values.sort((a, b) => a - b);

function addScores(target: LayerScores, source: LayerScores): void {
  for (const layer of CARRIER_LAYERS) target[layer] += source[layer];
}

const strongestFirst = (scores: LayerScores): CarrierLayer[] => [...CARRIER_LAYERS].sort((a, b) => scores[b] - scores[a]);

/* ============================================================================
 * Cecilia
 * ========================================================================== */

type CeciliaColumn = ReturnType<typeof measureCeciliaColumn>;
type CeciliaWindow = ReturnType<typeof buildCeciliaWindow>;

/** `anchors` must not be empty. */
function measureCeciliaColumn(scene: CarrierScene, timeIndex: number, anchors: readonly PaintedAnchor[]) {
  const scores = noScores();
  let residual = 0;
  let transient = 0;
  let pigmentWeight = 0;
  for (const anchor of anchors) {
    const presence = Math.max(0.001, anchor.energy * (0.55 + anchor.continuity * 0.45));
    scores[LAYER_OF_REGIME[anchor.regime]] += presence;
    for (const { cell, weight: share } of scene.donorsOf(anchor)) {
      const weight = share * presence;
      if (weight <= 0.001) continue;
      scores[LAYER_OF_REGIME[cell.regime]] += weight * 0.42;
      residual += (cell.residualModel?.meanResidualStrength ?? 0) * weight;
      transient += (cell.transientModel?.meanTransientStrength ?? 0) * weight;
      pigmentWeight += weight;
    }
  }
  const material = scene.materialAt(timeIndex).cells;
  for (const { cell, weight } of material) {
    scores[LAYER_OF_MATERIAL[cell.kind]] += weight * 0.64;
    residual += (cell.residualStrength ?? 0) * weight;
    transient += (cell.transientStrength ?? 0) * weight;
    pigmentWeight += weight;
  }
  addReading(scores, scene.reading, 0.1, 0.6);

  const { meanEnergy, continuity, roughness, transientness } = columnCharacter(anchors);
  const byEnergy = (anchor: PaintedAnchor) => anchor.energy;
  const centroid = weightedMean(anchors, byEnergy, (anchor) => anchor.centerBin);
  const spread = Math.sqrt(weightedMean(anchors, byEnergy, (anchor) => (anchor.centerBin - centroid) ** 2));
  const bin = (value: number) => clampFinite(value, 0, scene.height);
  return {
    timeIndex,
    anchorCount: anchors.length,
    bindingCount: anchors.filter(scene.isBound).length,
    allocationCount: material.length,
    energy: clampFinite(meanEnergy, 0, 1),
    density:
      anchors.length *
      Math.max(0.02, meanEnergy) *
      (0.45 + continuity * 0.55) *
      (1 + Math.min(0.4, (spread / scene.height) * 3.2)),
    centroidBin: bin(centroid),
    spreadBins: bin(spread),
    minBin: bin(Math.min(...anchors.map((anchor) => anchor.centerBin - anchor.bandwidthBins * 0.5))),
    maxBin: bin(Math.max(...anchors.map((anchor) => anchor.centerBin + anchor.bandwidthBins * 0.5))),
    centroidHz: clampHz(weightedMean(anchors, byEnergy, (anchor) => anchor.centerHz)),
    continuity: clampFinite(continuity, 0, 1),
    roughness: clampFinite(roughness, 0, 1),
    transientness: clampFinite(transientness, 0, 1),
    scores,
    pigment: pigmentWeight > 0 ? { residual: clampFinite(residual / pigmentWeight, 0, 1), transient: clampFinite(transient / pigmentWeight, 0, 1) } : null,
  };
}

/** Below the upper quartile on purpose: a picture that is dense almost everywhere should become one long body. */
function ceciliaThreshold(columns: readonly CeciliaColumn[]): number {
  const densities = ascending(columns.map((column) => column.density));
  const quantile = (q: number) => densities[Math.floor((densities.length - 1) * q)];
  return Math.max(0.006, Math.min(quantile(0.38), quantile(0.74) * 0.72));
}

function isCeciliaDense(column: CeciliaColumn, threshold: number): boolean {
  const moves = column.energy > 0.018 || column.continuity > 0.16 || column.roughness > 0.18 || column.transientness > 0.12;
  return moves && column.density * (0.78 + column.continuity * 0.34) >= threshold;
}

function aroundMean(values: readonly number[]): number[] {
  const mean = meanOf(values);
  const reach = Math.max(1e-4, ...values.map((value) => Math.abs(value - mean)));
  return values.map((value) => clampSigned((value - mean) / reach));
}

function buildCeciliaWindow(scene: CarrierScene, columns: readonly CeciliaColumn[], index: number, totalBeats: number) {
  const scores = noScores();
  for (const column of columns) addScores(scores, column.scores);
  const [first, second] = strongestFirst(scores);
  const startTimeIndex = columns[0].timeIndex;
  const endTimeIndex = columns[columns.length - 1].timeIndex;
  const startBeat = clampFinite((startTimeIndex / scene.width) * totalBeats, 0, totalBeats);
  const byEnergy = (column: CeciliaColumn) => Math.max(0.001, column.energy * column.anchorCount);
  const byAnchors = (column: CeciliaColumn) => column.anchorCount;
  const curve = (values: readonly number[]) => resampleCurve(values, CURVE_POINTS);
  const pigments = columns.flatMap((column) => column.pigment ?? []);
  return {
    id: `sf-v2-interval-window-${index}`,
    startTimeIndex,
    endTimeIndex,
    startBeat,
    endBeat: clampFinite(((endTimeIndex + 1) / scene.width) * totalBeats, startBeat + totalBeats / scene.width, totalBeats),
    layer: (scores[second] > scores[first] * 0.72 ? 'mixed' : first) as CarrierLayer | 'mixed',
    anchorCount: sumOf(columns, byAnchors),
    bindingCount: sumOf(columns, (column) => column.bindingCount),
    allocationCount: sumOf(columns, (column) => column.allocationCount),
    yMinBin: Math.round(Math.min(...columns.map((column) => column.minBin))),
    yMaxBin: Math.round(Math.max(...columns.map((column) => column.maxBin))),
    yCentroidBin: Math.round(weightedMean(columns, byEnergy, (column) => column.centroidBin)),
    ySpread: clampFinite(weightedMean(columns, byEnergy, (column) => column.spreadBins), 0, scene.height),
    energyGraph: curve(relativeToPeak(columns.map((column) => column.energy))),
    densityGraph: curve(relativeToPeak(columns.map((column) => column.density))),
    centroidGraph: curve(aroundMean(columns.map((column) => column.centroidBin))),
    spreadGraph: curve(relativeToPeak(columns.map((column) => column.spreadBins)).map((value) => value * 2 - 1)),
    centroidHz: clampHz(weightedMean(columns, byEnergy, (column) => column.centroidHz)),
    continuity: clampFinite(weightedMean(columns, byAnchors, (column) => column.continuity), 0, 1),
    roughness: clampFinite(weightedMean(columns, byAnchors, (column) => column.roughness), 0, 1),
    transientness: clampFinite(weightedMean(columns, byAnchors, (column) => column.transientness), 0, 1),
    residualTint: meanOf(pigments.map((pigment) => pigment.residual)),
    transientTint: meanOf(pigments.map((pigment) => pigment.transient)),
  };
}

/** Joins dense columns; short, still painted gaps stay inside the window. */
function splitCeciliaWindows(scene: CarrierScene, totalBeats: number): CeciliaWindow[] {
  const measured = scene.columns.map((anchors, timeIndex) =>
    anchors.length ? measureCeciliaColumn(scene, timeIndex, anchors) : null
  );
  const painted = measured.filter((column): column is CeciliaColumn => column !== null);
  if (!painted.length) return [];
  const threshold = ceciliaThreshold(painted);
  const maxGap = Math.max(1, Math.round(scene.width / Math.max(12, totalBeats * 3)));
  const windows: CeciliaWindow[] = [];
  let current: CeciliaColumn[] = [];
  let gap: CeciliaColumn[] = [];
  const flush = () => {
    if (current.length) windows.push(buildCeciliaWindow(scene, current, windows.length, totalBeats));
    current = [];
    gap = [];
  };
  for (const column of measured) {
    if (column && isCeciliaDense(column, threshold)) {
      current.push(...gap, column);
      gap = [];
    } else if (current.length && column && gap.length < maxGap) gap.push(column);
    else flush();
  }
  flush();
  return windows;
}

function ceciliaRoles(window: CeciliaWindow): CeciliaRole[] {
  const { layer, roughness, energyGraph } = window;
  const roles: CeciliaRole[] = ['body'];
  if (window.ySpread > 1.2 || roughness > 0.14 || layer === 'mixed' || layer === 'ordered' || window.anchorCount >= 2)
    roles.push('surface');
  if (window.residualTint > 0.05 || roughness > 0.22 || layer === 'residual' || window.densityGraph.some((value) => value > 0.48))
    roles.push('skin');
  const jumps = energyGraph.some((value, index) => index > 0 && Math.abs(value - energyGraph[index - 1]) > 0.34);
  if (window.transientness > 0.11 || window.transientTint > 0.1 || layer === 'transient' || jumps) roles.push('articulation');
  return roles;
}

const CECILIA_BEND: Record<CeciliaRole, { level: number; centroid: number; spread: number }> = {
  body: { level: -0.04, centroid: 0.11, spread: 0.012 },
  surface: { level: -0.08, centroid: 0.18, spread: 0.035 },
  skin: { level: -0.12, centroid: 0.08, spread: 0.012 },
  articulation: { level: -0.18, centroid: 0.04, spread: 0.012 },
};

function ceciliaField(window: CeciliaWindow, role: CeciliaRole): LocalFieldState {
  const bend = CECILIA_BEND[role];
  return curveField(
    `sf-v2-window-field-${window.id}-${role}`,
    window.energyGraph.map((energy, index) =>
      clampFinite((energy * 0.72 + window.densityGraph[index] * 0.28 - 0.5) * 0.55 + bend.level, -0.42, 0.42)
    ),
    window.centroidGraph.map((centroid, index) =>
      clampFinite(centroid * bend.centroid + window.spreadGraph[index] * bend.spread, -0.22, 0.22)
    ),
    0.48
  );
}

function ceciliaVelocity(window: CeciliaWindow, role: CeciliaRole, roles: MaterialReading['roleWeights']): number {
  const base = 0.22 + Math.min(0.26, Math.log1p(window.anchorCount) * 0.045) + window.continuity * 0.14;
  switch (role) {
    case 'body':
      return clampFinite(base + (roles?.body ?? 0.5) * 0.18, 0.16, 0.9);
    case 'surface':
      return clampFinite(base * 0.74 + (roles?.ordered ?? 0.45) * 0.18 + window.ySpread * 0.008, 0.1, 0.72);
    case 'skin':
      return clampFinite(base * 0.56 + (roles?.residual ?? 0.35) * 0.2 + window.roughness * 0.14, 0.07, 0.56);
    case 'articulation':
      return clampFinite(base * 0.46 + (roles?.transient ?? 0.25) * 0.24 + window.transientness * 0.22, 0.06, 0.5);
  }
}

function ceciliaVoice(window: CeciliaWindow, role: CeciliaRole, roles: MaterialReading['roleWeights']): WindowVoice {
  const main: CarrierLayer = window.layer === 'ordered' ? 'ordered' : 'body';
  const ratio = { body: 1, surface: window.layer === 'ordered' ? 1.5 : 1.25, skin: 0.72, articulation: 2 }[role];
  return {
    id: `${window.id}-${role}`,
    windowId: window.id,
    layer: role === 'skin' ? 'residual' : role === 'articulation' ? 'transient' : main,
    startBeat: window.startBeat,
    durationBeats: Math.max(MIN_VOICE_BEATS, window.endBeat - window.startBeat),
    hz: clampHz(window.centroidHz * ratio),
    velocity: ceciliaVelocity(window, role, roles),
    gate: role === 'articulation' ? clampFinite(0.38 + window.transientness * 0.4, 0.28, 0.74) : 1,
    localField: ceciliaField(window, role),
    spectralWindowMeta: {
      schemaVersion: 1,
      windowId: window.id,
      windowRole: role,
      layer: window.layer,
      anchorCount: window.anchorCount,
      bindingCount: window.bindingCount,
      allocationCount: window.allocationCount,
      startTimeIndex: window.startTimeIndex,
      endTimeIndex: window.endTimeIndex,
      yMinBin: window.yMinBin,
      yMaxBin: window.yMaxBin,
      yCentroidBin: window.yCentroidBin,
      ySpread: window.ySpread,
      energyGraph: [...window.energyGraph],
      densityGraph: [...window.densityGraph],
      centroidGraph: [...window.centroidGraph],
      spreadGraph: [...window.spreadGraph],
      continuity: window.continuity,
      roughness: window.roughness,
      transientness: window.transientness,
    },
  };
}

export function planCeciliaWindows(scene: CarrierScene, totalBeats: number): WindowPlan {
  const windows = splitCeciliaWindows(scene, totalBeats);
  const roles = scene.reading?.roleWeights;
  return {
    windowCount: windows.length,
    voices: windows.flatMap((window) => ceciliaRoles(window).map((role) => ceciliaVoice(window, role, roles))),
  };
}

/* ============================================================================
 * Bert
 * ========================================================================== */

type BertColumn = ReturnType<typeof measureBertColumn>;
type BertWindow = ReturnType<typeof buildBertWindow>;

/** `anchors` must not be empty. */
function measureBertColumn(scene: CarrierScene, timeIndex: number, anchors: readonly PaintedAnchor[]) {
  const scores = noScores();
  const samples = anchors.map((anchor) => {
    const { layer, weight } = layerOfAnchor(scene, anchor);
    const share = anchor.energy * weight;
    scores[layer] += Math.max(0.001, share);
    return { anchor, share };
  });
  const centroid = weightedMean(samples, (sample) => Math.max(0.001, sample.share), (sample) => sample.anchor.centerBin);
  const { meanEnergy, continuity, roughness, transientness } = columnCharacter(anchors);
  return {
    timeIndex,
    anchorCount: anchors.length,
    totalEnergy: sumOf(anchors, (anchor) => anchor.energy),
    meanEnergy,
    density:
      Math.log1p(anchors.length) *
      Math.max(0.001, meanEnergy) *
      (0.56 + continuity * 0.44) *
      (anchors.some(scene.isBound) ? 1.08 : 0.82) *
      (scene.materialAt(timeIndex).allocated > 0 ? 1.08 : 0.94),
    centroidBin: centroid,
    spreadBins: Math.sqrt(weightedMean(anchors, (anchor) => anchor.energy, (anchor) => (anchor.centerBin - centroid) ** 2)),
    continuity,
    roughness,
    transientness,
    scores,
    dominantLayer: strongestFirst(scores)[0],
    samples,
  };
}

function bertThreshold(columns: readonly BertColumn[]): number {
  const densities = ascending(columns.map((column) => column.density));
  const at = (q: number) => densities[Math.floor(densities.length * q)];
  return Math.max(0.018, Math.min(at(0.5) * 0.72, at(0.35) * 0.95));
}

/** How far two neighbouring columns differ in place, width, energy and kind. */
function columnDistance(a: BertColumn, b: BertColumn, height: number): number {
  const onset = Math.max(a.transientness, b.transientness) > 0.42 && Math.abs(a.transientness - b.transientness) > 0.22;
  return (
    (Math.abs(a.centroidBin - b.centroidBin) / height) * 1.9 +
    (Math.abs(a.spreadBins - b.spreadBins) / height) * 1.25 +
    Math.abs(a.meanEnergy - b.meanEnergy) * 0.8 +
    (a.dominantLayer === b.dominantLayer ? 0 : 0.18) +
    (onset ? 0.18 : 0)
  );
}

function splitBertRuns(scene: CarrierScene, totalBeats: number): BertColumn[][] {
  const measured = scene.columns.map((anchors, timeIndex) =>
    anchors.length ? measureBertColumn(scene, timeIndex, anchors) : null
  );
  const painted = measured.filter((column): column is BertColumn => column !== null);
  if (!painted.length) return [];
  const threshold = bertThreshold(painted);
  const minColumns = Math.max(2, Math.round(scene.width / Math.max(24, totalBeats * 12)));
  const maxGap = Math.max(1, Math.round(scene.width / Math.max(64, totalBeats * 24)));

  const regions: BertColumn[][] = [];
  let region: BertColumn[] = [];
  let gap = 0;
  const flush = () => {
    if (region.length >= minColumns) regions.push(region);
    region = [];
    gap = 0;
  };
  for (const column of measured) {
    if (column && column.density >= threshold) {
      region.push(column);
      gap = 0;
    } else if (region.length && column && gap < maxGap) {
      region.push(column);
      gap += 1;
    } else flush();
  }
  flush();

  const runs: BertColumn[][] = [];
  for (const columns of regions) {
    let run = [columns[0]];
    for (const column of columns.slice(1)) {
      const last = run[run.length - 1];
      const splits = () =>
        columnDistance(last, column, scene.height) > 0.28 ||
        column.density < Math.max(0.016, meanOf(run.slice(-4).map((entry) => entry.density)) * 0.42) ||
        (last.dominantLayer !== column.dominantLayer && column.transientness > 0.35);
      if (run.length >= minColumns && splits()) {
        runs.push(run);
        run = [];
      }
      run.push(column);
    }
    if (run.length >= minColumns) runs.push(run);
  }
  return runs;
}

function buildBertWindow(scene: CarrierScene, columns: readonly BertColumn[], index: number, totalBeats: number) {
  const scores = noScores();
  for (const column of columns) addScores(scores, column.scores);
  const [first, second] = strongestFirst(scores);
  const total = Math.max(0.001, scores.ordered + scores.body + scores.residual + scores.transient);
  const layer: CarrierLayer | 'mixed' = scores[first] / total < 0.54 && scores[second] / total > 0.22 ? 'mixed' : first;

  const startTimeIndex = columns[0].timeIndex;
  const endTimeIndex = columns[columns.length - 1].timeIndex;
  const beatAt = (timeIndex: number) => clampFinite(timeIndex * (totalBeats / scene.width), 0, totalBeats);
  const mean = (value: (column: BertColumn) => number) =>
    weightedMean(columns, (column) => Math.max(0.001, column.totalEnergy), value);
  const centroid = mean((column) => column.centroidBin);
  const points = Math.max(16, Math.min(CURVE_POINTS, Math.round(columns.length / 2)));
  const curve = (value: (column: BertColumn) => number) => resampleCurve(columns.map(value), points);
  const peakCurve = (value: (column: BertColumn) => number) => resampleCurve(relativeToPeak(columns.map(value)), points);
  const centroidReach = Math.max(4, scene.height * 0.16);
  const spreadReach = Math.max(2, scene.height * 0.22);
  return {
    id: `sf-v2-window-${index}-${startTimeIndex}-${endTimeIndex}`,
    startBeat: beatAt(startTimeIndex),
    endBeat: beatAt(endTimeIndex + 1),
    layer,
    anchorCount: sumOf(columns, (column) => column.anchorCount),
    spreadBins: mean((column) => column.spreadBins),
    energyGraph: peakCurve((column) => column.totalEnergy),
    densityGraph: peakCurve((column) => column.density),
    centroidGraph: curve((column) => clampSigned((column.centroidBin - centroid) / centroidReach)),
    spreadGraph: curve((column) => clampFinite(column.spreadBins / spreadReach, 0, 1)),
    centroidHz: clampHz(
      weightedMean(
        columns.flatMap((column) => column.samples),
        (sample) => sample.share,
        (sample) => clampHz(sample.anchor.centerHz)
      )
    ),
    continuity: clampFinite(mean((column) => column.continuity), 0, 1),
    roughness: clampFinite(mean((column) => column.roughness), 0, 1),
    transientness: clampFinite(mean((column) => column.transientness), 0, 1),
  };
}

const BERT_VOICE: Record<BertRole, { loudness: number; maxVelocity: number; gate: number; level: number }> = {
  'body-core': { loudness: 1, maxVelocity: 0.88, gate: 1, level: 0 },
  'spectral-surface': { loudness: 0.58, maxVelocity: 0.56, gate: 1, level: -0.08 },
  'residual-skin': { loudness: 0.42, maxVelocity: 0.56, gate: 0.86, level: -0.18 },
  'transient-articulation': { loudness: 0.34, maxVelocity: 0.56, gate: 0.54, level: 0 },
};

function bertLayer(window: BertWindow, role: BertRole): CarrierLayer {
  if (role === 'residual-skin') return 'residual';
  if (role === 'transient-articulation') return 'transient';
  const base =
    window.layer !== 'mixed' ? window.layer : window.transientness > 0.44 ? 'transient' : window.roughness > 0.54 ? 'residual' : 'body';
  // A sustained voice cannot sit on the transient track.
  if (base === 'transient') return role === 'spectral-surface' ? 'ordered' : 'body';
  return base;
}

function bertField(window: BertWindow, role: BertRole): LocalFieldState {
  const [energy, density, centroid, spread] = [window.energyGraph, window.densityGraph, window.centroidGraph, window.spreadGraph].map(
    (graph) => resampleCurve(graph, CURVE_POINTS)
  );
  return curveField(
    `sf-v2-local-field-${window.id}-${role}`,
    energy.map((value, index) =>
      clampSigned(((value * 0.62 + density[index] * 0.28 + spread[index] * 0.1) * 2 - 1) * 0.38 + BERT_VOICE[role].level)
    ),
    centroid.map((value, index) => clampSigned(value * 0.13 + clampSigned(spread[index] - 0.5) * 0.025)),
    0.5
  );
}

function bertVoice(window: BertWindow, role: BertRole, index: number, durationBeats: number): WindowVoice {
  const voice = BERT_VOICE[role];
  const loudness =
    0.18 +
    meanOf(window.energyGraph) * 0.34 +
    meanOf(window.densityGraph) * 0.18 +
    window.continuity * 0.12 +
    Math.min(0.14, Math.log1p(window.anchorCount) * 0.028);
  return {
    id: `sf-v2-window-voice-${window.id}-${role}-${index}`,
    windowId: window.id,
    layer: bertLayer(window, role),
    startBeat: window.startBeat,
    durationBeats,
    hz: window.centroidHz,
    velocity: clampFinite(loudness * voice.loudness, 0.05, voice.maxVelocity),
    gate: voice.gate,
    localField: role === 'transient-articulation' ? null : bertField(window, role),
    spectralWindowMeta: null,
  };
}

const MAX_BERT_ARTICULATIONS = 12;

export function planBertWindows(scene: CarrierScene, totalBeats: number): WindowPlan {
  const windows = splitBertRuns(scene, totalBeats).map((columns, index) => buildBertWindow(scene, columns, index, totalBeats));
  const voices: WindowVoice[] = [];
  let articulations = 0;
  for (const window of windows) {
    const beats = window.endBeat - window.startBeat;
    if (beats <= 0.001) continue;
    const add = (role: BertRole, durationBeats = Math.max(MIN_VOICE_BEATS, beats)) => {
      if (role === 'transient-articulation') articulations += 1;
      voices.push(bertVoice(window, role, voices.length, durationBeats));
    };
    if (window.transientness > 0.58 && beats < 0.35) {
      add('transient-articulation');
      continue;
    }
    add('body-core');
    if (window.spreadBins >= 9 && window.continuity >= 0.35 && beats >= 0.25) add('spectral-surface');
    if ((window.roughness >= 0.48 || window.layer === 'residual' || window.layer === 'mixed') && beats >= 0.4) add('residual-skin');
    if (window.transientness > 0.36 && articulations < MAX_BERT_ARTICULATIONS)
      add('transient-articulation', clampFinite(Math.min(0.18, beats * 0.35), MIN_VOICE_BEATS, beats));
  }
  return { windowCount: windows.length, voices };
}
