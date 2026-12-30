/**
 * TS-MOD-29: Melodic phrase builders (bass patterns, chord strums, composition motifs)
 *
 * BDAR evolutionary recombination of:
 *   - Donor A (origin/reference/ts-400.2):
 *       src/features/l3lab/canonicalForge/loopCompositionDomain.ts
 *   - Functional carrier B (main):
 *       src/app/forge/02_boot_and_workspace_tools.js
 *         (`Fi`, `w7`, `UL`, `_Ee`, `mO`, `jEe`, `my`, `pO`, `lR`)
 *
 * The octave arguments of the donor are gone: every melodic note is stored with octave offset 0 (its pitch line carries the register).
 * Built-in scores stay in 02a_builtin_composition_scores.js; the JS wrapper `lR` asks them first.
 *
 * Zero DOM/window globals; compiled to `__XenTs_melodicPhraseBuilders`.
 */

import type { ComposerNote } from '../melodic/composer';
import {
  clampMinDurationUnits,
  clampUnit01,
  getChordVoicingIntervals,
  normalizeMelodicNote,
  resolveNoteStartUnit,
  resolvePitchLineCount,
  totalLoopStepsOf,
  type MelodicLoopGridLike,
  type MelodicNoteLike,
} from './melodicLoopDomain';

export const MELODIC_PHRASE_BUILDERS_VERSION = 'melodic-phrase-builders-ts-mod-29' as const;

export type CompositionPreset = 'jazz' | 'classical' | 'oriental';
export type TrackPatternPreset = 'patternA' | 'patternB' | 'patternC';

export interface PhraseComposerLike extends MelodicLoopGridLike {
  bars: number;
  compositionPresetId?: string | null;
}

export interface LoopNoteRequest {
  trackId: string;
  channelIndex: number;
  startUnit: number;
  durationUnits: number;
  fadeInUnits?: number;
  fadeOutUnits?: number;
  velocity?: number;
}

export interface ChordNotesRequest {
  trackId: string;
  rootChannelIndex: number;
  startUnit: number;
  durationUnits: number;
  velocity: number;
  /** Always 0 from the callers; chords place their notes by scale line. */
  octaveOffset?: number;
  voicing: string;
  strumUnits?: number;
  velocitySlope?: number;
}

/** [start within the bar, scale degree, length within the bar, velocity factor] */
type PhraseStep = readonly [number, number, number, number];

/** Register of each track as share of the pitch-line stack, one entry per scale degree 0..6. */
const TRACK_ANCHOR_RATIOS: Record<CompositionPreset, Record<string, readonly number[]> & { companion: readonly number[] }> = {
jazz: {
  bass: [0.7, 0.76, 0.81, 0.85, 0.89, 0.93, 0.97],
  companion: [0.42, 0.48, 0.54, 0.6, 0.66, 0.72, 0.78],
  aux: [0.26, 0.32, 0.38, 0.44, 0.5, 0.56, 0.62],
  texture: [0.08, 0.14, 0.2, 0.26, 0.32, 0.38, 0.44],
},
classical: {
  bass: [0.62, 0.68, 0.73, 0.78, 0.83, 0.88, 0.93],
  companion: [0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7],
  aux: [0.2, 0.26, 0.32, 0.38, 0.44, 0.5, 0.56],
  texture: [0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46],
},
oriental: {
  bass: [0.66, 0.72, 0.77, 0.82, 0.87, 0.92, 0.97],
  companion: [0.4, 0.45, 0.5, 0.56, 0.62, 0.68, 0.74],
  aux: [0.24, 0.29, 0.34, 0.4, 0.46, 0.52, 0.58],
  texture: [0.12, 0.18, 0.24, 0.3, 0.36, 0.42, 0.48],
},
};

const COMPOSITION_MOTIFS: Record<CompositionPreset, Record<TrackPatternPreset, readonly (readonly PhraseStep[])[]>> = {
  jazz: {
    patternA: [
      [[0.0, 0, 0.24, 0.98], [0.36, 2, 0.12, 0.84], [0.62, 4, 0.16, 0.88]],
      [[0.0, 1, 0.22, 0.96], [0.34, 3, 0.12, 0.84], [0.62, 5, 0.16, 0.88]],
      [[0.0, 2, 0.22, 0.96], [0.32, 4, 0.12, 0.84], [0.58, 6, 0.16, 0.9], [0.84, 4, 0.08, 0.76]],
      [[0.0, 1, 0.24, 0.98], [0.38, 3, 0.12, 0.84], [0.66, 0, 0.18, 0.82]],
    ],
    patternB: [
      [[0.0, 0, 0.18, 0.94], [0.22, 1, 0.08, 0.78], [0.44, 3, 0.14, 0.88], [0.72, 2, 0.1, 0.8]],
      [[0.0, 1, 0.18, 0.94], [0.22, 2, 0.08, 0.78], [0.44, 4, 0.14, 0.88], [0.72, 3, 0.1, 0.8]],
      [[0.0, 2, 0.18, 0.94], [0.2, 3, 0.08, 0.78], [0.42, 5, 0.14, 0.88], [0.7, 4, 0.1, 0.8]],
      [[0.0, 1, 0.18, 0.94], [0.24, 3, 0.08, 0.78], [0.5, 2, 0.12, 0.84], [0.76, 0, 0.14, 0.82]],
    ],
    patternC: [
      [[0.0, 4, 0.16, 0.9], [0.26, 5, 0.12, 0.84], [0.56, 3, 0.18, 0.88]],
      [[0.0, 5, 0.16, 0.9], [0.26, 6, 0.12, 0.84], [0.56, 4, 0.18, 0.88]],
      [[0.0, 6, 0.16, 0.9], [0.28, 4, 0.12, 0.84], [0.58, 2, 0.18, 0.88]],
      [[0.0, 4, 0.16, 0.9], [0.28, 2, 0.12, 0.84], [0.6, 0, 0.2, 0.9]],
    ],
  },
  classical: {
    patternA: [
      [[0.0, 0, 0.2, 0.94], [0.3, 2, 0.16, 0.88], [0.62, 4, 0.18, 0.9]],
      [[0.0, 1, 0.2, 0.94], [0.3, 3, 0.16, 0.88], [0.62, 5, 0.18, 0.9]],
      [[0.0, 2, 0.2, 0.94], [0.3, 4, 0.16, 0.88], [0.62, 6, 0.18, 0.9]],
      [[0.0, 1, 0.2, 0.94], [0.32, 3, 0.16, 0.88], [0.66, 0, 0.2, 0.9]],
    ],
    patternB: [
      [[0.0, 0, 0.16, 0.92], [0.2, 2, 0.1, 0.84], [0.42, 4, 0.14, 0.88], [0.7, 2, 0.12, 0.82]],
      [[0.0, 1, 0.16, 0.92], [0.2, 3, 0.1, 0.84], [0.42, 5, 0.14, 0.88], [0.7, 3, 0.12, 0.82]],
      [[0.0, 2, 0.16, 0.92], [0.2, 4, 0.1, 0.84], [0.42, 6, 0.14, 0.88], [0.7, 4, 0.12, 0.82]],
      [[0.0, 1, 0.16, 0.92], [0.22, 3, 0.1, 0.84], [0.48, 2, 0.14, 0.86], [0.74, 0, 0.12, 0.82]],
    ],
    patternC: [
      [[0.0, 4, 0.16, 0.9], [0.24, 3, 0.12, 0.84], [0.5, 2, 0.14, 0.86], [0.78, 0, 0.18, 0.92]],
      [[0.0, 5, 0.16, 0.9], [0.24, 4, 0.12, 0.84], [0.5, 3, 0.14, 0.86], [0.78, 1, 0.18, 0.92]],
      [[0.0, 6, 0.16, 0.9], [0.24, 5, 0.12, 0.84], [0.5, 4, 0.14, 0.86], [0.78, 2, 0.18, 0.92]],
      [[0.0, 4, 0.16, 0.9], [0.26, 2, 0.12, 0.84], [0.54, 1, 0.14, 0.86], [0.8, 0, 0.2, 0.94]],
    ],
  },
  oriental: {
    patternA: [
      [[0.0, 0, 0.22, 1.0], [0.16, 1, 0.06, 0.78], [0.24, 2, 0.1, 0.82], [0.42, 3, 0.14, 0.88], [0.68, 2, 0.1, 0.82], [0.84, 0, 0.1, 0.76]],
      [[0.0, 1, 0.2, 0.96], [0.14, 2, 0.06, 0.8], [0.24, 3, 0.1, 0.84], [0.44, 4, 0.14, 0.9], [0.7, 3, 0.1, 0.82], [0.86, 1, 0.08, 0.76]],
      [[0.0, 2, 0.18, 0.94], [0.13, 3, 0.06, 0.8], [0.22, 4, 0.1, 0.84], [0.4, 5, 0.14, 0.9], [0.66, 4, 0.1, 0.82], [0.84, 2, 0.08, 0.76]],
      [[0.0, 1, 0.2, 0.96], [0.18, 2, 0.06, 0.8], [0.3, 3, 0.1, 0.84], [0.5, 4, 0.14, 0.9], [0.74, 2, 0.1, 0.82], [0.88, 0, 0.08, 0.76]],
    ],
    patternB: [
      [[0.0, 0, 0.16, 0.96], [0.12, 1, 0.06, 0.78], [0.2, 2, 0.1, 0.84], [0.36, 1, 0.08, 0.8], [0.5, 3, 0.14, 0.9], [0.72, 4, 0.12, 0.84], [0.88, 2, 0.08, 0.76]],
      [[0.0, 1, 0.16, 0.96], [0.12, 2, 0.06, 0.78], [0.2, 3, 0.1, 0.84], [0.36, 2, 0.08, 0.8], [0.5, 4, 0.14, 0.9], [0.72, 5, 0.12, 0.84], [0.88, 3, 0.08, 0.76]],
      [[0.0, 2, 0.16, 0.96], [0.12, 3, 0.06, 0.78], [0.2, 4, 0.1, 0.84], [0.36, 3, 0.08, 0.8], [0.5, 5, 0.14, 0.9], [0.72, 6, 0.12, 0.84], [0.88, 4, 0.08, 0.76]],
      [[0.0, 1, 0.16, 0.96], [0.12, 2, 0.06, 0.78], [0.2, 3, 0.1, 0.84], [0.38, 4, 0.12, 0.86], [0.6, 2, 0.12, 0.82], [0.84, 0, 0.1, 0.76]],
    ],
    patternC: [
      [[0.0, 3, 0.16, 0.94], [0.14, 2, 0.08, 0.82], [0.26, 1, 0.08, 0.78], [0.4, 0, 0.16, 0.86], [0.62, 2, 0.12, 0.84], [0.82, 0, 0.12, 0.8]],
      [[0.0, 4, 0.16, 0.94], [0.14, 3, 0.08, 0.82], [0.26, 2, 0.08, 0.78], [0.4, 1, 0.16, 0.86], [0.62, 3, 0.12, 0.84], [0.82, 1, 0.12, 0.8]],
      [[0.0, 5, 0.16, 0.94], [0.14, 4, 0.08, 0.82], [0.26, 3, 0.08, 0.78], [0.4, 2, 0.16, 0.86], [0.62, 4, 0.12, 0.84], [0.82, 2, 0.12, 0.8]],
      [[0.0, 3, 0.16, 0.94], [0.16, 2, 0.08, 0.82], [0.3, 1, 0.1, 0.78], [0.5, 0, 0.18, 0.9], [0.78, 0, 0.12, 0.82]],
    ],
  },
};

/** Unknown presets (e.g. from an imported project) play the jazz phrases, like the preset lookup itself. */
function knownPreset(id: string | null | undefined): CompositionPreset {
  return id === 'classical' || id === 'oriental' ? id : 'jazz';
}

function neighborDegree(degree: number, delta: number): number {
  return Math.max(0, Math.min(6, degree + delta));
}

/** Legacy `Fi`: a new note with its own id, clamped to the pitch lines and normalized to the grid. */
export function createLoopNote(state: PhraseComposerLike, note: LoopNoteRequest): ComposerNote {
  return normalizeMelodicNote<ComposerNote>(state, {
    id: crypto.randomUUID(),
    trackId: note.trackId,
    channelIndex: Math.max(0, Math.min(resolvePitchLineCount(state) - 1, note.channelIndex)),
    startUnit: note.startUnit,
    durationUnits: note.durationUnits,
    fadeInUnits: note.fadeInUnits ?? 0,
    fadeOutUnits: note.fadeOutUnits ?? 0,
    velocity: note.velocity ?? 0.72,
  });
}

/** Legacy `w7`: the notes of one strummed chord. */
export function buildChordNotes(state: PhraseComposerLike, chord: ChordNotesRequest): MelodicNoteLike[] {
  const strum = Math.max(0, Math.round(chord.strumUnits ?? 0));
  const slope = Math.max(0, Math.min(0.3, chord.velocitySlope ?? 0.08));
  const lastStart = totalLoopStepsOf(state) - 0.125;
  const lastChannel = resolvePitchLineCount(state) - 1;
  const notes: MelodicNoteLike[] = [];
  getChordVoicingIntervals(chord.voicing).forEach((interval, index) => {
    const channelIndex = Math.min(lastChannel, chord.rootChannelIndex + interval);
    if (channelIndex < 0) return;
    notes.push(
      createLoopNote(state, {
        trackId: chord.trackId,
        channelIndex,
        startUnit: Math.min(lastStart, chord.startUnit + index * strum),
        durationUnits: chord.durationUnits,
        fadeInUnits: index === 0 ? 0 : 1,
        fadeOutUnits: 1,
        velocity: clampUnit01(chord.velocity - index * slope),
      })
    );
  });
  return notes;
}

type BassDegree = 'root' | 'third' | 'fifth' | 'seventh';
/** [step within the bar, degree, length in steps, velocity] */
type BassStep = readonly [number, BassDegree, number, number];

const BASS_WALK: readonly BassDegree[] = ['root', 'third', 'fifth', 'seventh'];
const BASS_BAR_BRAIDED: readonly BassStep[] = [
  [0, 'root', 3, 0.88],
  [4, 'fifth', 2, 0.8],
  [8, 'third', 3, 0.78],
  [12, 'seventh', 2, 0.76],
];
const BASS_BAR_ROOTED: readonly BassStep[] = [
  [0, 'root', 2, 0.88],
  [4, 'root', 2, 0.88],
  [8, 'fifth', 2, 0.82],
  [12, 'root', 2, 0.88],
];
const BASS_BAR_FRACTURED: readonly BassStep[] = [
  [0, 'root', 2, 0.88],
  [3, 'root', 1, 0.8],
  [6, 'fifth', 1, 0.76],
  [8, 'root', 2, 0.88],
  [12, 'third', 2, 0.7],
];

/** Legacy `UL`: the bass line of a groove pattern; unknown names play the fractured bar. */
export function buildBassPatternNotes(pattern: string, state: PhraseComposerLike): MelodicNoteLike[] {
  const total = totalLoopStepsOf(state);
  const lastChannel = resolvePitchLineCount(state) - 1;
  const channelOf: Record<BassDegree, number> = {
    root: 0,
    third: Math.min(3, lastChannel),
    fifth: Math.min(6, lastChannel),
    seventh: Math.min(9, lastChannel),
  };
  const notes: MelodicNoteLike[] = [];
  const push = (startUnit: number, degree: BassDegree, durationUnits: number, velocity: number): void => {
    if (startUnit >= total) return;
    notes.push(
      createLoopNote(state, {
        trackId: 'bass',
        channelIndex: channelOf[degree],
        startUnit,
        durationUnits: clampMinDurationUnits(Math.min(durationUnits, total - startUnit)),
        velocity,
        fadeOutUnits: 1,
      })
    );
  };
  if (pattern === 'walking' || pattern === 'arpeggio') {
    const stride = pattern === 'walking' ? 2 : 1;
    const velocity = pattern === 'walking' ? 0.74 : 0.66;
    for (let index = 0; index * stride < total; index += 1) {
      push(index * stride, BASS_WALK[index % 4] ?? 'root', stride, velocity);
    }
    return notes;
  }
  const bar =
    pattern === 'forge_braided'
      ? BASS_BAR_BRAIDED
      : pattern === 'forge_rooted' || pattern === 'offbeat'
        ? BASS_BAR_ROOTED
        : BASS_BAR_FRACTURED;
  for (let index = 0; index < state.bars; index += 1) {
    const base = index * state.stepsPerBar;
    for (const [step, degree, length, velocity] of bar) push(base + step, degree, length, velocity);
  }
  return notes;
}

/** Legacy `lR` (without the built-in scores): the notes of one track from the motifs of its composition preset. */
export function buildTrackPatternNotes(
  trackId: string,
  patternPresetId: string,
  state: PhraseComposerLike
): MelodicNoteLike[] {
  const total = totalLoopStepsOf(state);
  const perBar = Math.max(1, state.stepsPerBar);
  const preset = knownPreset(state.compositionPresetId);
  const lastChannel = Math.max(0, resolvePitchLineCount(state) - 1);
  const ratios = TRACK_ANCHOR_RATIOS[preset][trackId] ?? TRACK_ANCHOR_RATIOS[preset].companion;
  const anchors = ratios.map((ratio) => Math.max(0, Math.min(lastChannel, Math.round(lastChannel * ratio))));
  const family = COMPOSITION_MOTIFS[preset][patternPresetId as TrackPatternPreset] ?? COMPOSITION_MOTIFS.jazz.patternA;
  const baseVelocity = trackId === 'bass' ? 0.8 : trackId === 'texture' ? 0.44 : trackId === 'aux' ? 0.54 : 0.62;
  const notes: MelodicNoteLike[] = [];
  const push = (startUnit: number, degree: number, durationUnits: number, velocity: number): void => {
    if (startUnit >= total) return;
    notes.push(
      createLoopNote(state, {
        trackId,
        channelIndex: anchors[Math.max(0, Math.min(anchors.length - 1, Math.round(degree)))] ?? 0,
        startUnit,
        durationUnits: clampMinDurationUnits(Math.min(durationUnits, total - startUnit)),
        velocity,
        fadeInUnits: Math.min(1.2, Math.max(0.06, durationUnits * 0.1)),
        fadeOutUnits: Math.min(2.5, Math.max(0.18, durationUnits * 0.2)),
      })
    );
  };
  const pushTextureChord = (start: number, degree: number, velocity: number): void => {
    push(start, degree, Math.max(0.9, perBar * 0.34), velocity * 0.74);
    push(start + perBar * 0.03, neighborDegree(degree, 2), Math.max(0.75, perBar * 0.28), velocity * 0.58);
  };

  for (let bar = 0; bar < state.bars; bar += 1) {
    const base = bar * perBar;
    const motif = family[bar % family.length] ?? [];
    const firstDegree = motif[0]?.[1] ?? 0;
    if (trackId === 'bass') {
      motif.forEach(([start, degree, length, accent], index) => {
        if (index % 2 !== 0 && index !== motif.length - 1) return;
        push(
          base + perBar * start,
          neighborDegree(degree, preset === 'jazz' ? -1 : 0),
          Math.max(0.5, perBar * length * (index === 0 ? 1.6 : 1.22)),
          baseVelocity * accent * (index === 0 ? 1.06 : 0.96)
        );
      });
      if (patternPresetId === 'patternB') {
        push(base + perBar * 0.5, neighborDegree(firstDegree, 1), Math.max(0.35, perBar * 0.12), baseVelocity * 0.84);
      }
    } else if (trackId === 'companion') {
      const liftsEveryThird = preset === 'classical' && patternPresetId === 'patternB';
      motif.forEach(([start, degree, length, accent], index) => {
        push(
          base + perBar * start,
          neighborDegree(degree, liftsEveryThird && index % 3 === 0 ? 1 : 0),
          Math.max(0.28, perBar * length * 0.95),
          baseVelocity * accent
        );
      });
    } else if (trackId === 'aux') {
      motif.forEach(([start, degree, length, accent], index) => {
        if (index % 2 === 0 && patternPresetId !== 'patternC') return;
        const startUnit = base + perBar * (start + 0.035);
        const duration = Math.max(0.18, perBar * length * 0.55);
        const ornament = preset === 'oriental' ? (index % 3 === 0 ? -1 : 1) : index % 2 === 0 ? 1 : -1;
        push(startUnit, neighborDegree(degree, ornament), duration, baseVelocity * accent * 0.92);
        if (patternPresetId === 'patternC' || preset === 'oriental') {
          push(startUnit + perBar * 0.035, degree, Math.max(0.12, duration * 0.66), baseVelocity * accent * 0.74);
        }
      });
    } else {
      pushTextureChord(base + perBar * 0.02, firstDegree, baseVelocity);
      pushTextureChord(base + perBar * 0.56, motif[motif.length - 1]?.[1] ?? firstDegree, baseVelocity * 0.95);
      if (patternPresetId === 'patternC') {
        push(base + perBar * 0.32, neighborDegree(firstDegree, 1), Math.max(0.5, perBar * 0.2), baseVelocity * 0.52);
      }
    }
  }
  return notes.sort((a, b) => resolveNoteStartUnit(state, a) - resolveNoteStartUnit(state, b));
}
