/* TS-MOD-31: from the painted carrier to Root Follow notes.
   Every listening machine reads the same picture in its own way. Antonia (and every machine without its own plan) follows
   the painted lines: anchors of one layer and one lane become a line, gaps cut it, the best lines become notes. Bert and
   Cecilia take their voices from carrierWindowPlans.ts. Nothing is quantized: notes carry the measured frequency.

   Original (origin/reference/ts-400.2): src/features/l3lab/spectralForge/rootFollow/buildV2RootFollowEvent.ts and
   integral/carrierIntegralRuntimeRoutes.ts. Not carried over: the CarrierLoopBody curve set, its shadow probe and its
   modulation plan. They were computed for every Cecilia preview, and nothing read them.
   Zone: COLD (on demand; no DOM, no timers). */

import { clampFinite } from '../core/numeric';
import type { CarrierMachineParams } from '../runtime/carrierBodyProfiles';
import type { LocalFieldState } from '../runtime/localFieldCurves';
import {
  layerOfAnchor,
  readScene,
  sumOf,
  weightedMean,
  type CarrierLayer,
  type CarrierScene,
  type CarrierSources,
  type MaterialReading,
  type PaintedAnchor,
} from './carrierReading';
import { planBertWindows, planCeciliaWindows, type SpectralWindowMeta, type WindowPlan } from './carrierWindowPlans';

const ANTONIA = 'branch-a-line-traffic';
const BERT = 'branch-b573-synth-window';
const CECILIA = 'branch-c-interval-body';

interface CarrierRoute {
  compositionPresetId: string;
  summary: string;
  /** Set when the machine has its own renderer and must not send synthetic notes. */
  noNotesBecause?: string;
}

const ROUTES: Record<string, CarrierRoute> = {
  'raw-darkpsy-oscillator': {
    compositionPresetId: 'spectralforge-v2-raw-darkpsy-oscillator',
    summary: 'Sending a listening mode without timbre extraction remains active as a raw synthetic direct body.',
  },
  'harmonic-xplore-direct-carrier': {
    compositionPresetId: 'spectralforge-v2-harmonic-xplore-direct-carrier',
    summary:
      'HarmonicXplorE Direct is active as its own ratio-carrier renderer: alien ratio geometry may substantially reshape the existing Synth Lab sound.',
  },
  'spektral-synthese-body': {
    compositionPresetId: 'spectralforge-v2-spektral-synthese-body',
    summary:
      'Spectral Synthesis is active as a descriptor-informed HarmonicXplorE reading: image metrics modulate series, flavor, spread, and accents.',
    noNotesBecause:
      'Not a Pure Dieter replacement and not a Root Follow parity claim; initially an interpretation/preview body.',
  },
  'legacy-supernote-5.69': {
    compositionPresetId: 'spectralforge-v2-legacy-supernote-5-69',
    summary:
      'The 5.69 direct reading remains resolvable as a legacy/compatibility route but is not the active Antonia.',
  },
  [ANTONIA]: {
    compositionPresetId: 'spectralforge-v2-branch-a-line-traffic',
    summary: 'Antonia is the Branch-A line-body reading and the only active Antonia listening mode.',
  },
  [BERT]: {
    compositionPresetId: 'spectralforge-v2-b573-synth-window-body',
    summary:
      'Bert is active as a stretchable synth-prism listening mode: dense carrier columns are translated into synthetic voices with LocalField curves.',
  },
  [CECILIA]: {
    compositionPresetId: 'spectralforge-v2-interval-window-body',
    summary: 'Cecilia reads dense time-frequency zones as synthetic vocal/polytrace voices with LocalField.',
  },
};

const TRACKS = [
  { id: 'ordered', label: 'V2 Ordered', color: '#a78bfa', role: 'companion', preset: 'bowGlass', volume: 0.66, pan: -0.14 },
  { id: 'body', label: 'V2 Body', color: '#38bdf8', role: 'bass', preset: 'amberPad', volume: 0.72, pan: 0.02 },
  { id: 'residual', label: 'V2 Residual', color: '#34d399', role: 'texture', preset: 'dustTexture', volume: 0.48, pan: 0.16 },
  { id: 'transient', label: 'V2 Transient', color: '#f59e0b', role: 'aux', preset: 'woodPulse', volume: 0.46, pan: -0.02 },
] as const satisfies readonly { id: CarrierLayer; [key: string]: unknown }[];

const BEATS_PER_BAR = 4;
const TUNING = { tuning: 'floating-frequency', repetitionModel: 'frequency-ratio' } as const;

export interface CarrierNotesRequest extends CarrierSources {
  bars: number;
  bpm: number;
  durationSec: number;
  carrierIntegralParams?: CarrierMachineParams | null;
  carrierIntegralRouteSignature?: { machineId?: string } | null;
  carrierIntegralTimbre?: unknown;
}

/** What the three readings decide about a note; `toNote` adds what is the same for all of them. */
interface NoteShape {
  id: string;
  trackId: CarrierLayer;
  lineId: string;
  startBeat: number;
  durationBeats: number;
  hz: number;
  velocity: number;
  gate: number;
  fadeInBeats: number;
  fadeOutBeats: number;
  localField: LocalFieldState | null;
  spectralWindowMeta: SpectralWindowMeta | null;
}

function toNote(shape: NoteShape, request: CarrierNotesRequest) {
  const { hz, ...note } = shape;
  return {
    ...note,
    lineHz: hz,
    anchorHz: hz,
    gridStepOffset: 0,
    channelIndex: 0,
    octaveOffset: 0,
    instrumentPresetOverride: null,
    noteClass: 'standard',
    renderSourceKind: 'synth-live',
    sourceMaterialId: null,
    sourceTempoBpm: Math.max(1, request.bpm),
    sourceLoopDurationSec: Math.max(0.005, request.durationSec),
    sampleOffsetSec: null,
    samplePlaybackDurationSec: null,
  };
}

const voiceLimit = (limit: number): number => Math.max(1, Math.min(512, Math.floor(limit)));

/** Mean pitch of the 24 strongest anchors, folded into 110..440 Hz. */
function baseFrequency(anchors: readonly PaintedAnchor[]): number {
  const strongest = anchors
    .filter((anchor) => Number.isFinite(anchor.centerHz) && anchor.centerHz > 20)
    .sort((a, b) => b.energy - a.energy)
    .slice(0, 24);
  if (!strongest.length) return 220;
  let hz = weightedMean(strongest, (anchor) => Math.max(0.001, anchor.energy), (anchor) => anchor.centerHz);
  while (hz > 440) hz /= 2;
  while (hz < 110) hz *= 2;
  return hz;
}

/* ---- what the analysed audio material changes ---- */

const layerVolume = (layer: CarrierLayer, reading: MaterialReading | null): number =>
  reading?.roleWeights ? clampFinite(0.82 + reading.roleWeights[layer] * 0.72, 0.74, 1.18) : 1;

function layerGate(layer: CarrierLayer, reading: MaterialReading | null): number {
  if (!reading) return layer === 'transient' ? 0.68 : 1;
  switch (layer) {
    case 'transient':
      return clampFinite(0.42 + reading.transientPulse * 0.32, 0.38, 0.82);
    case 'residual':
      return clampFinite(0.68 + reading.residualDust * 0.22 + reading.releaseBias * 0.12, 0.62, 1.05);
    case 'ordered':
      return clampFinite(0.78 + reading.carrierRespect * 0.26 + reading.releaseBias * 0.12, 0.72, 1.18);
    case 'body':
      return clampFinite(0.74 + reading.bodyContinuity * 0.32 + reading.releaseBias * 0.1, 0.68, 1.15);
  }
}

/* ---- painted lines ---- */

interface LineSample {
  anchor: PaintedAnchor;
  layerWeight: number;
}

type PaintedLine = ReturnType<typeof measureLine>;

/** Lanes follow the painted height only: no scale and no grid. Transients are split by half beats as well. */
function lineKey(scene: CarrierScene, anchor: PaintedAnchor, layer: CarrierLayer, totalBeats: number): string {
  const laneHeight = Math.max(1, Math.round(scene.height / 36));
  const place = anchor.clusterId ? `cluster:${anchor.clusterId}` : `lane:${Math.round(Math.max(0, anchor.centerBin) / laneHeight)}`;
  if (layer !== 'transient') return `${layer}:${place}`;
  const buckets = Math.max(1, Math.round(totalBeats * 2));
  return `${layer}:b${Math.floor(clampFinite(anchor.timeIndex / scene.width, 0, 0.999999) * buckets)}:${place}`;
}

function measureLine(id: string, layer: CarrierLayer, samples: readonly LineSample[]) {
  const mean = (value: (sample: LineSample) => number) =>
    weightedMean(samples, (sample) => Math.max(0.001, sample.anchor.energy * sample.layerWeight), value);
  return {
    id,
    layer,
    startTimeIndex: samples[0].anchor.timeIndex,
    endTimeIndex: samples[samples.length - 1].anchor.timeIndex,
    centerHz: clampFinite(mean((sample) => sample.anchor.centerHz), 20, 12000),
    energy: clampFinite(sumOf(samples, (sample) => sample.anchor.energy) / samples.length, 0, 1),
    continuity: clampFinite(mean((sample) => sample.anchor.continuity), 0, 1),
    ridgeness: clampFinite(mean((sample) => sample.anchor.ridgeness), 0, 1),
    layerWeight: clampFinite(mean((sample) => sample.layerWeight), 0, 1),
    sampleCount: samples.length,
  };
}

function traceLines(scene: CarrierScene, totalBeats: number): PaintedLine[] {
  const groups = new Map<string, { layer: CarrierLayer; samples: LineSample[] }>();
  for (const anchor of scene.columns.flat()) {
    const { layer, weight } = layerOfAnchor(scene, anchor);
    const key = lineKey(scene, anchor, layer, totalBeats);
    const group = groups.get(key) ?? { layer, samples: [] };
    group.samples.push({ anchor, layerWeight: weight });
    groups.set(key, group);
  }
  const maxGap = Math.max(1, Math.round(scene.width / Math.max(8, totalBeats * 2)));
  const lines: PaintedLine[] = [];
  for (const [key, { layer, samples }] of groups) {
    samples.sort((a, b) => a.anchor.timeIndex - b.anchor.timeIndex || a.anchor.centerHz - b.anchor.centerHz);
    let from = 0;
    for (let at = 1; at <= samples.length; at += 1) {
      if (at < samples.length && samples[at].anchor.timeIndex - samples[at - 1].anchor.timeIndex <= maxGap) continue;
      lines.push(measureLine(`sf-v2-line-${key.replace(/[^a-z0-9_-]+/gi, '-')}-${lines.length}`, layer, samples.slice(from, at)));
      from = at;
    }
  }
  return lines;
}

function lineScore(line: PaintedLine): number {
  return (
    line.energy * 0.5 +
    line.continuity * 0.18 +
    line.layerWeight * 0.18 +
    Math.min(0.18, Math.log1p(line.endTimeIndex - line.startTimeIndex + 1) * 0.04) +
    Math.min(0.16, line.sampleCount * 0.006)
  );
}

/** Up to two lines per half beat first, so that quiet passages are not dropped; then the best of the rest. */
function chooseLines(lines: readonly PaintedLine[], limit: number, width: number, totalBeats: number): PaintedLine[] {
  const byStart = (a: PaintedLine, b: PaintedLine) => a.startTimeIndex - b.startTimeIndex || a.centerHz - b.centerHz;
  if (lines.length <= limit) return [...lines].sort(byStart);
  const ranked = lines.map((line) => ({ line, score: lineScore(line) })).sort((a, b) => b.score - a.score);
  const bucketCount = Math.max(8, Math.min(64, Math.round(totalBeats * 2)));
  const buckets = Array.from({ length: bucketCount }, () => [] as PaintedLine[]);
  for (const { line } of ranked) {
    const middle = (line.startTimeIndex + line.endTimeIndex) / 2;
    buckets[Math.floor(clampFinite(middle / width, 0, 0.999999) * bucketCount)].push(line);
  }
  const wanted = [...buckets.flatMap((bucket) => bucket.slice(0, 2)), ...ranked.map((entry) => entry.line)];
  return [...new Set(wanted)].slice(0, limit).sort(byStart);
}

function lineVelocity(line: PaintedLine, params: CarrierMachineParams | null): number {
  const compression = clampFinite(params?.densityCompression ?? 0.35, 0, 1);
  const headroom = 10 ** (clampFinite(params?.headroomDb ?? 0, -36, 3) / 20);
  const loudness =
    0.16 +
    line.energy * (0.58 * (1 - compression * 0.42)) +
    line.ridgeness * 0.1 +
    line.continuity * 0.12 +
    line.layerWeight * 0.17 +
    Math.min(0.12, line.sampleCount * 0.008);
  return clampFinite(loudness * headroom, 0.04, 0.95);
}

/** Antonia's touch: small repeatable offsets, her own dynamics and gates. */
const LAYER_LEAN: Record<CarrierLayer, number> = { ordered: -0.45, body: 0.1, residual: 0.32, transient: -0.18 };

function antoniaOffset(line: PaintedLine, index: number, params: CarrierMachineParams | null): number {
  const strength = clampFinite(params?.microOffsetStrength ?? 0.34, 0, 1);
  if (strength <= 0.001) return 0;
  const tension = clampFinite(line.energy * 0.45 + line.ridgeness * 0.25 + Math.min(0.3, line.sampleCount * 0.012), 0, 1);
  const alternation = ((index % 5) - 2) / 2;
  return clampFinite((LAYER_LEAN[line.layer] * 0.45 + alternation * 0.55) * tension * strength * 0.12, -0.18, 0.18);
}

function antoniaLoudness(line: PaintedLine, params: CarrierMachineParams | null): number {
  const compression = clampFinite(params?.densityCompression ?? 0.46, 0, 1);
  const contour = clampFinite(0.82 + line.continuity * 0.22 + line.ridgeness * 0.12, 0.72, 1.12);
  const safety = params?.safetyMode === 'streng' ? 0.82 : params?.safetyMode === 'frei' ? 1.04 : 0.94;
  return clampFinite(contour * safety * (1 - compression * 0.18), 0.58, 1.1);
}

function antoniaGate(line: PaintedLine, params: CarrierMachineParams | null): number {
  const elasticity = clampFinite(params?.stretchElasticity ?? 0.5, 0, 1);
  if (line.layer === 'transient') return clampFinite(0.72 + elasticity * 0.18, 0.62, 0.96);
  if (line.layer === 'residual') return clampFinite(0.84 + elasticity * 0.3, 0.78, 1.18);
  return clampFinite(0.88 + elasticity * 0.24 + line.continuity * 0.12, 0.78, 1.22);
}

function lineNotes(scene: CarrierScene, params: CarrierMachineParams | null, totalBeats: number, antonia: boolean): NoteShape[] {
  const limit = params ? voiceLimit(Math.min(params.maxLines, params.maxVoices)) : 220;
  const beatsPerColumn = totalBeats / scene.width;
  return chooseLines(traceLines(scene, totalBeats), limit, scene.width, totalBeats).map((line, index) => {
    const isTransient = line.layer === 'transient';
    const offset = antonia ? antoniaOffset(line, index, params) : 0;
    const startBeat = clampFinite(line.startTimeIndex * beatsPerColumn + offset, 0, totalBeats - 0.03125);
    const endBeat = Math.min(totalBeats, (line.endTimeIndex + 1) * beatsPerColumn);
    const minBeats = params
      ? Math.max(isTransient ? 0.0625 : 0.12, params.minVoiceDurationBeats)
      : isTransient
        ? Math.max(0.0625, beatsPerColumn * 1.1)
        : Math.max(0.25, beatsPerColumn * 2.2);
    const durationBeats = clampFinite(
      Math.max(minBeats, endBeat - startBeat),
      0.0625,
      Math.max(0.0625, totalBeats - startBeat)
    );
    const fadeIn = params?.fadeInBeats ?? 0;
    const fadeOut = params?.fadeOutBeats ?? 0;
    return {
      id: `${antonia ? 'branch-a-traffic-' : ''}${line.id}-${index}`,
      trackId: line.layer,
      lineId: antonia ? `branch-a-traffic|${line.id}` : line.id,
      startBeat,
      durationBeats,
      hz: line.centerHz,
      velocity: clampFinite(
        lineVelocity(line, params) * layerVolume(line.layer, scene.reading) * (antonia ? antoniaLoudness(line, params) : 1),
        0.04,
        0.98
      ),
      gate: clampFinite(layerGate(line.layer, scene.reading) * (antonia ? antoniaGate(line, params) : 1), 0.08, 1.32),
      fadeInBeats: antonia ? clampFinite(fadeIn || 0.025, 0, durationBeats * 0.35) : fadeIn,
      fadeOutBeats: antonia ? clampFinite(fadeOut || 0.07, 0, durationBeats * 0.4) : fadeOut,
      localField: null,
      spectralWindowMeta: null,
    };
  });
}

/* ---- windows ---- */

function windowNotes(
  plan: WindowPlan,
  scene: CarrierScene,
  params: CarrierMachineParams | null,
  totalBeats: number,
  fades: { fadeInBeats: number; fadeOutBeats: number }
): NoteShape[] {
  const limit = params ? voiceLimit(Math.min(params.maxVoices, params.maxWindows * 4)) : 128;
  const { fadeInBeats, fadeOutBeats } = params ?? fades;
  return plan.voices.slice(0, limit).map((voice, index) => ({
    id: `${voice.id}-${index}`,
    trackId: voice.layer,
    lineId: voice.windowId,
    startBeat: clampFinite(voice.startBeat, 0, totalBeats - 0.03125),
    durationBeats: clampFinite(voice.durationBeats, 0.0625, totalBeats),
    hz: voice.hz,
    velocity: clampFinite(voice.velocity * layerVolume(voice.layer, scene.reading), 0.04, 0.92),
    gate: clampFinite(voice.gate * layerGate(voice.layer, scene.reading), 0.18, 1.25),
    fadeInBeats,
    fadeOutBeats,
    localField: voice.localField,
    spectralWindowMeta: voice.spectralWindowMeta,
  }));
}

/* ---- the plan ---- */

const counted = (count: number, noun: string): string => `${count} ${noun}${count === 1 ? '' : 's'}`;

const soundingBeats = (note: NoteShape): number => note.durationBeats * clampFinite(note.gate, 0.05, 2);

/** Beats in which at least one note sounds. */
function coveredBeats(notes: readonly NoteShape[], totalBeats: number): number {
  const spans = notes
    .map((note) => ({ start: note.startBeat, end: Math.min(totalBeats, note.startBeat + soundingBeats(note)) }))
    .sort((a, b) => a.start - b.start);
  let covered = 0;
  let reached = 0;
  for (const { start, end } of spans) {
    covered += Math.max(0, end - Math.max(reached, start));
    reached = Math.max(reached, end);
  }
  return covered;
}

const NO_NOTES: Record<string, string> = {
  [ANTONIA]: 'A line traffic is active, but no guided lines could be derived from this carrier.',
  [BERT]: 'B_5.73 Synth Window is active, but no dense column windows could be derived from this carrier.',
  [CECILIA]: 'C interval body is active, but no dense windows could be derived from this carrier.',
};

export function projectCarrierToNotes(request: CarrierNotesRequest) {
  const requested = request.carrierIntegralRouteSignature?.machineId ?? ANTONIA;
  const machineId = ROUTES[requested] ? requested : ANTONIA;
  const route = ROUTES[machineId];
  const params = request.carrierIntegralParams ?? null;
  const bars = Math.max(1, Math.round(Number.isFinite(request.bars) ? request.bars : 1));
  const totalBeats = bars * BEATS_PER_BAR;
  const scene = readScene(request);
  const baseHz = baseFrequency(request.skeleton.anchorsByTime.flat());

  const bert = machineId === BERT ? planBertWindows(scene, totalBeats) : null;
  const cecilia = machineId === CECILIA ? planCeciliaWindows(scene, totalBeats) : null;
  const shapes = bert
    ? windowNotes(bert, scene, params, totalBeats, { fadeInBeats: 0.055, fadeOutBeats: 0.14 })
    : cecilia
      ? windowNotes(cecilia, scene, params, totalBeats, { fadeInBeats: 0.075, fadeOutBeats: 0.18 })
      : lineNotes(scene, params, totalBeats, machineId === ANTONIA);
  const count = shapes.length;

  const usedLayers = new Set(shapes.map((shape) => shape.trackId));
  const tracks = TRACKS.map(({ role, preset, volume, ...track }) => ({
    ...track,
    instrumentRole: role,
    instrumentPreset: preset,
    patternPresetId: null,
    enabled: usedLayers.has(track.id),
    volume: clampFinite(volume * layerVolume(track.id, scene.reading), 0.05, 1),
  }));

  const coveredDurationBeats = coveredBeats(shapes, totalBeats);
  const activeDurationRatio = clampFinite(coveredDurationBeats / totalBeats, 0, 1);
  const describe = (): string => {
    if (route.noNotesBecause) return route.noNotesBecause;
    if (!count) return NO_NOTES[machineId] ?? 'No V2 lines could be derived for Root Follow.';
    if (machineId === ANTONIA) return `${route.summary} ${counted(count, 'line')}.`;
    const plan = bert ?? cecilia;
    if (plan) return `${route.summary} ${counted(plan.windowCount, 'window')}, ${counted(count, 'voice')}.`;
    if (activeDurationRatio < 0.55) return 'V2 was prepared synthetically, but does not yet cover the full painted bar span.';
    return route.summary;
  };

  return {
    config: {
      sourceKind: 'synth',
      renderMode: 'direct',
      anchorGridStep: null,
      synthPattern: {
        bars,
        beatsPerBar: BEATS_PER_BAR,
        stepsPerBar: 16,
        segmentCount: Math.max(1, Math.round(scene.width / bars)),
        baseHz,
        ...TUNING,
        activeTrackIds: tracks.filter((track) => track.enabled).map((track) => track.id),
        tracks,
        notes: shapes.map((shape) => toNote(shape, request)),
      },
      synthPatch: {
        compositionPresetId: route.compositionPresetId,
        baseHz,
        ...TUNING,
        trackPatches: tracks.map(({ id, instrumentPreset, patternPresetId, enabled, volume, pan }) => ({
          id,
          instrumentPreset,
          patternPresetId,
          enabled,
          volume,
          pan,
        })),
        carrierIntegralTimbre: request.carrierIntegralTimbre ?? null,
      },
      formantWindowPlan: null,
    },
    summary: {
      eligible: count > 0 && !route.noNotesBecause,
      mode: count > 0 ? 'spectralforge_v2_synthetic_event' : 'none',
      sourceKind: 'synth',
      renderMode: 'direct',
      totalBeats,
      coveredDurationBeats,
      activeDurationRatio,
      maxLineDurationBeats: shapes.reduce((max, shape) => Math.max(max, soundingBeats(shape)), 0),
      baseHz,
      trackCount: usedLayers.size,
      lineCount: count,
      noteCount: count,
      branchALineTrafficCount: machineId === ANTONIA ? count : 0,
      b573WindowCount: bert?.windowCount ?? 0,
      intervalWindowCount: cecilia?.windowCount ?? 0,
      usesAudioBuffer: false,
      usesGranularPlayback: false,
      usesSamplePresets: false,
      reason: describe(),
    },
  };
}
