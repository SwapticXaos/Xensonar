import type { CompiledDrumPcmBody, DrumPcmBank } from '../../resonance/drumPcmCompiler';
import type { ResolvedDrumProgram } from './resolvedDrumProgram';
import { resolveDrumEventRenderRecipe } from './resolvedDrumRenderRecipe';
import { resolveDrumPcmCacheKey } from '../../resonance/drumPcmCompiler';
import type { ProtectedDrumBody, ProtectedDrumEvent, ProtectedDrumProgram } from './protectedDrumCore';

export interface PrepareProtectedDrumProgramOptions {
  readonly revision: number;
  readonly sampleRate: number;
  readonly noiseTable?: Float32Array;
}

const bodyDurationFrames = (body: ProtectedDrumBody) => body.samples.length;

/** Exact cyclic peak overlap. Preparation may allocate; realtime rendering may not. */
function resolveRequiredVoiceCapacity(events: readonly ProtectedDrumEvent[], bodies: readonly ProtectedDrumBody[], cycleFrames: number): number {
  const points: { frame: number; delta: number }[] = [];
  const maxDuration = events.reduce((max, event) => Math.max(max, bodyDurationFrames(bodies[event.bodyIndex])), 0);
  const historyCycles = Math.max(1, Math.ceil(maxDuration / cycleFrames));
  for (const event of events) {
    const duration = bodyDurationFrames(bodies[event.bodyIndex]);
    // Unroll enough previous cycles to count tails longer than one program cycle.
    for (let cycle = -historyCycles; cycle <= 1; cycle += 1) {
      const start = event.offsetFrame + cycle * cycleFrames;
      const end = start + duration;
      points.push({ frame: start, delta: 1 }, { frame: end, delta: -1 });
    }
  }
  points.sort((a, b) => a.frame - b.frame || a.delta - b.delta); // retire before start at same frame
  let active = 0; let peak = 0;
  for (const point of points) {
    active += point.delta;
    if (point.frame >= 0 && point.frame < cycleFrames) peak = Math.max(peak, active);
  }
  return peak;
}

export function prepareProtectedDrumProgram(
  source: ResolvedDrumProgram,
  bank: DrumPcmBank,
  options: PrepareProtectedDrumProgramOptions,
): ProtectedDrumProgram {
  const sampleRate = Math.max(8000, Math.round(options.sampleRate));
  if (bank.sampleRate !== sampleRate) throw new Error('PCM bank sample rate does not match ProtectedDrumProgram');
  const bodyList: CompiledDrumPcmBody[] = [...bank.bodies.values()];
  const bodyIndexByCacheKey = new Map(bodyList.map((body, index) => [body.cacheKey, index] as const));
  const bodies: ProtectedDrumBody[] = bodyList.map((body) => ({ cacheKey: body.cacheKey, samples: body.samples, sampleRate: body.sampleRate }));
  const cycleFrames = Math.max(1, Math.round(source.cycleDurationSec * sampleRate));
  const events: ProtectedDrumEvent[] = source.events.map((event) => {
    const recipe = resolveDrumEventRenderRecipe(event);
    const cacheKey = resolveDrumPcmCacheKey(recipe, sampleRate, options.noiseTable);
    const bodyIndex = bodyIndexByCacheKey.get(cacheKey);
    if (bodyIndex == null) throw new Error(`Missing compiled PCM body for ${event.eventId}`);
    const offsetFrame = Math.round(event.offsetSec * sampleRate);
    if (offsetFrame < 0 || offsetFrame >= cycleFrames) throw new Error(`Event ${event.eventId} falls outside its cycle after frame quantization`);
    return Object.freeze({
      eventId: event.eventId,
      offsetFrame,
      bodyIndex,
      pan: event.style.pan,
      interaction: recipe.runtimeInteraction,
      openHatEnvelope: recipe.kind === 'hat' && recipe.open ? recipe.outputEnvelope : undefined,
    });
  });
  const requiredVoiceCapacity = resolveRequiredVoiceCapacity(events, bodies, cycleFrames);
  return Object.freeze({
    contractVersion: 1,
    revision: options.revision,
    sampleRate,
    cycleFrames,
    events: Object.freeze(events),
    bodies: Object.freeze(bodies),
    requiredVoiceCapacity,
  });
}
