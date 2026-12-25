import { resolveDrumRenderRecipe, type DrumRenderRecipe } from '../../resonance/drumRenderRecipe';
import type { ResolvedDrumEvent } from './resolvedDrumProgram';

/**
 * B-DRUM B1 adapter: musical event -> renderer-neutral one-shot recipe.
 * No ownership change; no clock; no audio graph.
 */
export function resolveDrumEventRenderRecipe(event: ResolvedDrumEvent): DrumRenderRecipe {
  const recipe = resolveDrumRenderRecipe({
    voice: event.voice,
    level: event.level,
    kit: event.kit,
    style: event.style,
  });
  if (!recipe) throw new Error(`ResolvedDrumEvent ${event.eventId} unexpectedly resolved to silence`);
  return recipe;
}
