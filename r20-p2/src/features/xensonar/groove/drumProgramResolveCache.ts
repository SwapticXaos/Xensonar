import type { DrumConfigEntry } from '../drumConfigLibraryTypes';
import type { DrumLaneId } from '../drumPatternMachineTypes';
import type { DrumLaneSettingsMap } from './drumLaneSettings';
import { createDrumProgram } from '../../l3lab/canonicalForge/drumProgram';

/**
 * ResolvedDrumProgram is a pure VALUE: everything the step scheduler needs to enumerate
 * events of an exported drum config, resolved once instead of once per 16th step.
 *
 * This is deliberately NOT an engine boundary. It moves no scheduling, owns no audio node and
 * no choke state, and changes no timing. It only removes the per-step `createDrumProgram`
 * rebuild from `scheduleExportedDrumConfigStep`.
 *
 * Contract (the whole safety argument, keep it explicit):
 *  1. `createDrumProgram` is a pure, deterministic function of its input.
 *  2. `DrumConfigEntry` objects are immutable once published (library updates replace the
 *     object via normalize/clone; no in-place mutation of an entry or its nested lane/step maps).
 *  3. The cache key is entry IDENTITY plus the identity of the fallback lane settings.
 * Violating (1) or (2) is detected by tests/drum-program-equivalence.mjs and by the static gate
 * in tests/check-drum-boundary-readiness.mjs; it is not detected at runtime on purpose.
 */
export type ResolvedDrumProgram = ReturnType<typeof createDrumProgram>;
type DrumProgramInput = Parameters<typeof createDrumProgram>[0];
type DrumProgramFactory = (input: DrumProgramInput) => ResolvedDrumProgram;

const DEFAULT_LANE_ORDER: readonly DrumLaneId[] = ['kick', 'snare', 'hatClosed', 'hatOpen', 'clap', 'perc'];

/** Exactly the arguments the per-step path used to pass to `createDrumProgram`. */
export function buildExportedDrumProgramInput(
  entry: DrumConfigEntry,
  fallbackLaneSettings?: DrumLaneSettingsMap,
): DrumProgramInput {
  const bars = Math.max(1, entry.bars || 1);
  return {
    presetSource: entry.presetSource,
    globalKit: entry.drumKit,
    bars,
    segmentsPerBar: entry.segmentsPerBar,
    segmentMarkers: entry.segmentMarkers,
    stepCount: entry.stepCount,
    laneOrder: (entry.laneOrder?.length ? entry.laneOrder : [...DEFAULT_LANE_ORDER]) as DrumLaneId[],
    laneSteps: entry.laneSteps as any,
    laneKitOverrides: entry.laneKitOverrides,
    laneSettings: entry.laneSettings ?? fallbackLaneSettings,
    stepPrograms: entry.stepPrograms,
  } as DrumProgramInput;
}

export type DrumProgramResolverStats = { readonly hits: number; readonly misses: number };

export function createDrumProgramResolver(factory: DrumProgramFactory = createDrumProgram) {
  const cache = new WeakMap<DrumConfigEntry, { laneSettings: DrumLaneSettingsMap | undefined; program: ResolvedDrumProgram }>();
  let hits = 0;
  let misses = 0;
  const resolve = (entry: DrumConfigEntry, fallbackLaneSettings?: DrumLaneSettingsMap): ResolvedDrumProgram => {
    const cached = cache.get(entry);
    if (cached && cached.laneSettings === fallbackLaneSettings) {
      hits += 1;
      return cached.program;
    }
    misses += 1;
    const program = factory(buildExportedDrumProgramInput(entry, fallbackLaneSettings));
    cache.set(entry, { laneSettings: fallbackLaneSettings, program });
    return program;
  };
  const stats = (): DrumProgramResolverStats => ({ hits, misses });
  return { resolve, stats };
}

/** Process-wide resolver used by the exported-config step path. */
export const exportedDrumProgramResolver = createDrumProgramResolver();
