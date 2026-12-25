import { createDrumProgram, forEachDrumProgramEvent } from '../../l3lab/canonicalForge/drumProgram';
import { DEFAULT_DRUM_STYLE, type DrumStyle } from '../../resonance/drumMachine';
import type { DrumVoice } from '../../resonance/drumMachineTypes';
import type { GeneratedPattern } from '../../resonance/rhythmforge/types';
import type { DrumConfigEntry } from '../drumConfigLibraryTypes';
import { getStaticDrumStepTriggers, isRhythmForgeDrumPattern } from '../drumPatternMachine';
import type { DrumLaneId } from '../drumPatternMachineTypes';
import type { DrumKit, DrumPattern } from '../domain/instrumentData';
import type { DrumLaneKitOverrides } from './drumKitRoutingTypes';
import type { DrumLaneSettingsMap } from './drumLaneSettings';

/**
 * Renderer-neutral drum semantics at the existing DrumMachine.trigger seam.
 *
 * This module deliberately owns no clock, AudioContext, WebAudio graph, Worklet,
 * Native host, React state, or scheduler loop. It only resolves the three current
 * musical drum branches (classic, RhythmForge, exported) into immutable trigger
 * events that a renderer can consume later.
 *
 * The first migration rule is parity, not cleanup: fields that are currently
 * present in editor/program data but do not affect the audible scheduler are not
 * silently promoted into audible semantics here.
 */

export type ResolvedDrumSourceKind = 'classic' | 'rhythmforge' | 'exported';

export type ResolvedDrumEvent = {
  readonly eventId: string;
  readonly sourceKind: ResolvedDrumSourceKind;
  readonly sourceStepIndex: number;
  readonly laneId: DrumLaneId;
  readonly voice: DrumVoice;
  /** Seconds from program-cycle start. */
  readonly offsetSec: number;
  /** Canonical level as seen by the actual DrumMachine renderer. */
  readonly level: number;
  readonly kit: DrumKit;
  /** Fully resolved/clamped style as seen by the actual DrumMachine renderer. */
  readonly style: DrumStyle;
};

export type ResolvedDrumSourceIdentity =
  | { readonly kind: 'classic'; readonly pattern: DrumPattern }
  | { readonly kind: 'rhythmforge'; readonly barIndex: number; readonly rootHz: number; readonly swing: number; readonly noteLength: number }
  | { readonly kind: 'exported'; readonly entryId: string; readonly entryUpdatedAt: number; readonly presetSource: string; readonly bars: number; readonly segmentsPerBar: number; readonly sourceStepCount: number };

export type ResolvedDrumProgram = {
  readonly contractVersion: 1;
  readonly sourceKind: ResolvedDrumSourceKind;
  readonly sourceIdentity: ResolvedDrumSourceIdentity;
  readonly cycleStepCount: number;
  readonly stepDurationSec: number;
  readonly cycleDurationSec: number;
  readonly events: readonly ResolvedDrumEvent[];
  readonly semantics: {
    readonly clockOwnedHere: false;
    readonly audioOwnedHere: false;
    readonly rendererOwnedHere: false;
    readonly eventTimesRelativeToProgramStart: true;
    readonly parityTarget: 'current-drum-machine-trigger-seam';
    readonly notes: readonly string[];
  };
};

export type ResolveClassicDrumProgramArgs = {
  readonly pattern: DrumPattern;
  readonly stepDurationSec: number;
  readonly drumLevel: number;
  readonly kit: DrumKit;
  readonly drumStyle: DrumStyle;
  readonly laneKitOverrides?: DrumLaneKitOverrides;
};

export type ResolveRhythmForgeDrumProgramArgs = {
  readonly pattern: GeneratedPattern;
  readonly stepDurationSec: number;
  readonly drumLevel: number;
  readonly kit: DrumKit;
  readonly drumStyle: DrumStyle;
  readonly laneKitOverrides?: DrumLaneKitOverrides;
};

export type ResolveExportedDrumProgramArgs = {
  readonly entry: DrumConfigEntry;
  readonly stepDurationSec: number;
  readonly drumLevel: number;
  readonly drumStyle: DrumStyle;
  /** Current audible runtime semantics use this kit, not entry.drumKit directly. */
  readonly runtimeGlobalKit: DrumKit;
  readonly laneKitOverrides?: DrumLaneKitOverrides;
  readonly laneSettings?: DrumLaneSettingsMap;
};

const DRUM_LANE_ORDER: readonly DrumLaneId[] = ['kick', 'snare', 'hatClosed', 'hatOpen', 'clap', 'perc'];

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const resolveStyle = (style?: Partial<DrumStyle>): DrumStyle => ({
  edge: clamp(style?.edge ?? DEFAULT_DRUM_STYLE.edge, 0, 1),
  softness: clamp(style?.softness ?? DEFAULT_DRUM_STYLE.softness, 0, 1),
  air: clamp(style?.air ?? DEFAULT_DRUM_STYLE.air, 0, 1),
  snap: clamp(style?.snap ?? DEFAULT_DRUM_STYLE.snap, 0, 1),
  swing: clamp(style?.swing ?? DEFAULT_DRUM_STYLE.swing, 0, 1),
  pan: clamp(style?.pan ?? DEFAULT_DRUM_STYLE.pan, -1, 1),
  decayScale: clamp(style?.decayScale ?? DEFAULT_DRUM_STYLE.decayScale, 0.25, 2),
  chokeGroup: style?.chokeGroup === 'hat' ? 'hat' : 'none',
});

const resolveLaneKit = (laneId: DrumLaneId, globalKit: DrumKit, overrides?: DrumLaneKitOverrides): DrumKit =>
  overrides?.[laneId] ?? globalKit;

const laneToVoice = (laneId: DrumLaneId): DrumVoice =>
  laneId === 'hatClosed' ? 'hat_closed' : laneId === 'hatOpen' ? 'hat_open' : laneId;

const canonicalLevel = (level: number) => clamp(level, 0, 1.5);

const pushEvent = (
  events: ResolvedDrumEvent[],
  event: Omit<ResolvedDrumEvent, 'eventId' | 'level' | 'style'> & { level: number; style: Partial<DrumStyle> },
) => {
  const level = canonicalLevel(event.level);
  if (level <= 0.0001) return;
  events.push({
    ...event,
    eventId: `${event.sourceKind}:${event.sourceStepIndex}:${event.laneId}:${events.length}`,
    level,
    style: resolveStyle(event.style),
  });
};

const finalizeProgram = (args: {
  sourceKind: ResolvedDrumSourceKind;
  sourceIdentity: ResolvedDrumSourceIdentity;
  cycleStepCount: number;
  stepDurationSec: number;
  events: ResolvedDrumEvent[];
  notes: string[];
}): ResolvedDrumProgram => {
  const stepDurationSec = Math.max(0.000001, args.stepDurationSec);
  const cycleStepCount = Math.max(1, Math.round(args.cycleStepCount));
  return {
    contractVersion: 1,
    sourceKind: args.sourceKind,
    sourceIdentity: args.sourceIdentity,
    cycleStepCount,
    stepDurationSec,
    cycleDurationSec: cycleStepCount * stepDurationSec,
    events: [...args.events].sort((a, b) => a.offsetSec - b.offsetSec || a.sourceStepIndex - b.sourceStepIndex || a.eventId.localeCompare(b.eventId)),
    semantics: {
      clockOwnedHere: false,
      audioOwnedHere: false,
      rendererOwnedHere: false,
      eventTimesRelativeToProgramStart: true,
      parityTarget: 'current-drum-machine-trigger-seam',
      notes: args.notes,
    },
  };
};

export function resolveClassicDrumProgram(args: ResolveClassicDrumProgramArgs): ResolvedDrumProgram {
  if (isRhythmForgeDrumPattern(args.pattern)) {
    throw new Error(`resolveClassicDrumProgram received RhythmForge pattern ${args.pattern}`);
  }
  const events: ResolvedDrumEvent[] = [];
  const style = resolveStyle(args.drumStyle);
  const softSwing = 0.004 + style.swing * 0.018;
  for (let step = 0; step < 16; step += 1) {
    const stepTime = step * args.stepDurationSec;
    const late = stepTime + softSwing;
    const early = Math.max(0, stepTime - softSwing * 0.45);
    const triggers = getStaticDrumStepTriggers(args.pattern, step);
    triggers.forEach((trigger) => {
      const offsetSec = trigger.timing === 'late' ? late : trigger.timing === 'early' ? early : stepTime;
      pushEvent(events, {
        sourceKind: 'classic',
        sourceStepIndex: step,
        laneId: trigger.laneId,
        voice: laneToVoice(trigger.laneId),
        offsetSec,
        level: args.drumLevel * (trigger.levelMultiplier ?? 1),
        kit: resolveLaneKit(trigger.laneId, args.kit, args.laneKitOverrides),
        style,
      });
    });
  }
  return finalizeProgram({
    sourceKind: 'classic',
    sourceIdentity: { kind: 'classic', pattern: args.pattern },
    cycleStepCount: 16,
    stepDurationSec: args.stepDurationSec,
    events,
    notes: [
      'Classic trigger.intensity remains editor/matrix semantics; current audible schedulePattern gain uses levelMultiplier, not intensity.',
      'Classic early/late swing is preserved as the current fixed-seconds offset derived from DrumStyle.swing.',
    ],
  });
}

export function resolveRhythmForgeDrumProgram(args: ResolveRhythmForgeDrumProgramArgs): ResolvedDrumProgram {
  const events: ResolvedDrumEvent[] = [];
  const style = resolveStyle(args.drumStyle);
  const stepCount = Math.max(args.pattern.kick.length, args.pattern.snare.length, args.pattern.hat.length, 16);
  const softSwing = (args.pattern.swing - 0.5) * 0.032;
  for (let step = 0; step < stepCount; step += 1) {
    const stepTime = step * args.stepDurationSec;
    const push = step % 2 === 1 ? softSwing : -softSwing * 0.3;
    const offsetSec = Math.max(0, stepTime + push);
    const kick = args.pattern.kick[step];
    if (kick?.active) {
      pushEvent(events, {
        sourceKind: 'rhythmforge', sourceStepIndex: step, laneId: 'kick', voice: 'kick', offsetSec,
        level: args.drumLevel * (0.72 + (kick.accent ?? 0.6) * 0.55),
        kit: resolveLaneKit('kick', args.kit, args.laneKitOverrides), style,
      });
    }
    const snare = args.pattern.snare[step];
    if (snare?.active) {
      const voice: DrumVoice = (snare.accent ?? 0.6) > 0.78 ? 'snare' : 'clap';
      const laneId: DrumLaneId = voice === 'snare' ? 'snare' : 'clap';
      pushEvent(events, {
        sourceKind: 'rhythmforge', sourceStepIndex: step, laneId, voice, offsetSec,
        level: args.drumLevel * (0.42 + (snare.accent ?? 0.6) * 0.5),
        kit: resolveLaneKit(laneId, args.kit, args.laneKitOverrides), style,
      });
    }
    const hat = args.pattern.hat[step];
    if (hat?.active) {
      const voice: DrumVoice = (hat.accent ?? 0.4) > 0.62 && step % 4 === 3 ? 'hat_open' : 'hat_closed';
      const laneId: DrumLaneId = voice === 'hat_open' ? 'hatOpen' : 'hatClosed';
      pushEvent(events, {
        sourceKind: 'rhythmforge', sourceStepIndex: step, laneId, voice, offsetSec,
        level: args.drumLevel * (0.2 + (hat.accent ?? 0.4) * 0.34),
        kit: resolveLaneKit(laneId, args.kit, args.laneKitOverrides), style,
      });
    }
  }
  return finalizeProgram({
    sourceKind: 'rhythmforge',
    sourceIdentity: { kind: 'rhythmforge', barIndex: args.pattern.barIndex, rootHz: args.pattern.rootHz, swing: args.pattern.swing, noteLength: args.pattern.noteLength },
    cycleStepCount: stepCount,
    stepDurationSec: args.stepDurationSec,
    events,
    notes: [
      'This contract starts after deterministic RhythmForge generation; the generated bar is immutable input to the renderer-neutral program.',
      'Snare/clap and closed/open-hat voice selection from accent is preserved before rendering.',
    ],
  });
}

const buildExportedTriggerStyle = (args: {
  laneId: DrumLaneId;
  drumStyle: DrumStyle;
  laneSettings: DrumLaneSettingsMap;
  value: number;
}): DrumStyle => {
  const laneSettings = args.laneSettings[args.laneId];
  return resolveStyle({
    ...args.drumStyle,
    edge: args.laneId === 'hatClosed' || args.laneId === 'hatOpen' ? Math.max(args.drumStyle.edge, 0.58) : args.drumStyle.edge,
    air: args.laneId === 'hatOpen' || args.laneId === 'clap' ? Math.max(args.drumStyle.air, 0.54) : args.drumStyle.air,
    snap: args.value >= 0.95 ? Math.max(args.drumStyle.snap, 0.68) : args.drumStyle.snap,
    softness: args.laneId === 'kick' ? Math.min(args.drumStyle.softness, 0.42) : args.drumStyle.softness,
    pan: laneSettings.pan,
    decayScale: laneSettings.decay,
    chokeGroup: laneSettings.chokeGroup,
  });
};

export function resolveExportedDrumProgram(args: ResolveExportedDrumProgramArgs): ResolvedDrumProgram {
  const bars = Math.max(1, args.entry.bars || 1);
  // Current audible scheduler always advances exported programs through 16 host windows per bar.
  const cycleStepCount = bars * 16;
  const cycleDurationSec = cycleStepCount * args.stepDurationSec;
  const program = createDrumProgram({
    presetSource: args.entry.presetSource,
    globalKit: args.entry.drumKit,
    bars,
    segmentsPerBar: args.entry.segmentsPerBar,
    segmentMarkers: args.entry.segmentMarkers,
    stepCount: args.entry.stepCount,
    laneOrder: (args.entry.laneOrder?.length ? args.entry.laneOrder : DRUM_LANE_ORDER) as DrumLaneId[],
    laneSteps: args.entry.laneSteps,
    laneKitOverrides: args.entry.laneKitOverrides,
    laneSettings: args.entry.laneSettings ?? args.laneSettings,
    stepPrograms: args.entry.stepPrograms,
  });
  const events: ResolvedDrumEvent[] = [];
  forEachDrumProgramEvent(program, (event) => {
    const ratio = ((event.startRatio % 1) + 1) % 1;
    const baseGain = args.drumLevel * event.laneSettings.level * (event.value >= 0.95 ? 1 : event.value >= 0.8 ? 0.84 : 0.62);
    const voice = laneToVoice(event.laneId);
    const layers = event.layers.length ? event.layers : [{ id: 'primary', active: true, levelScale: 1, decayScale: 1, panOffset: 0, gradient: 0 }];
    layers.forEach((layer) => {
      if (!layer.active) return;
      const baseStyle = buildExportedTriggerStyle({ laneId: event.laneId, drumStyle: args.drumStyle, laneSettings: program.laneSettings, value: event.value });
      pushEvent(events, {
        sourceKind: 'exported',
        sourceStepIndex: event.stepIndex,
        laneId: event.laneId,
        voice,
        offsetSec: ratio * cycleDurationSec,
        level: baseGain * layer.levelScale,
        // Parity rule: current audible scheduler resolves from runtimeGlobalKit + runtime lane overrides.
        // event.kit / layer.kit are intentionally not promoted here because the existing scheduler ignores them.
        kit: resolveLaneKit(event.laneId, args.runtimeGlobalKit, args.laneKitOverrides),
        style: {
          ...baseStyle,
          pan: clamp(baseStyle.pan + layer.panOffset, -1, 1),
          decayScale: baseStyle.decayScale * layer.decayScale,
          snap: clamp(baseStyle.snap + layer.gradient * 0.08, 0, 1),
          air: clamp(baseStyle.air + Math.max(0, layer.gradient) * 0.06, 0, 1),
          edge: clamp(baseStyle.edge + Math.max(0, -layer.gradient) * 0.06, 0, 1),
        },
      });
    });
  });
  return finalizeProgram({
    sourceKind: 'exported',
    sourceIdentity: { kind: 'exported', entryId: args.entry.id, entryUpdatedAt: args.entry.updatedAt, presetSource: args.entry.presetSource, bars, segmentsPerBar: args.entry.segmentsPerBar, sourceStepCount: args.entry.stepCount },
    cycleStepCount,
    stepDurationSec: args.stepDurationSec,
    events,
    notes: [
      'Exported program timing preserves segment markers, microOffsetRatio and arbitrary source grid resolution while the current host advances 16 windows per bar.',
      'Parity preserves current audible kit routing: runtimeGlobalKit + runtime lane overrides win; entry.drumKit, event.kit and layer.kit are not silently made audible.',
      'Lane level/decay/pan/choke and layer level/decay/pan/gradient are fully resolved before the renderer seam.',
    ],
  });
}
