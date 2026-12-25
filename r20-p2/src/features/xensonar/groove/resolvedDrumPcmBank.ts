import type { ResolvedDrumProgram } from './resolvedDrumProgram';
import { resolveDrumEventRenderRecipe } from './resolvedDrumRenderRecipe';
import {
  compileDrumPcmBank,
  type DrumPcmBank,
  type DrumPcmCompilerOptions,
} from '../../resonance/drumPcmCompiler';

/**
 * B-DRUM B2 adapter. Resolves a complete musical program to its unique mono
 * one-shot bodies, then compiles those bodies ahead of realtime playback.
 * No beat clock or product ownership is moved here.
 */
export async function compileResolvedDrumProgramPcmBank(
  program: ResolvedDrumProgram,
  options: DrumPcmCompilerOptions,
): Promise<DrumPcmBank> {
  const recipes = program.events.map(resolveDrumEventRenderRecipe);
  return compileDrumPcmBank(recipes, options);
}
