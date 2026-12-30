import { PARTIALS } from './engine';

export interface Particles {
  agents: readonly { x: number; y: number; lastHit?: number; lastAudioIntentHit?: number }[];
  enabled?: readonly boolean[];
  muted?: boolean;
  width: number;
  height: number;
}

/** A recent impact weights the live trajectory. Vertical position selects a
 * partial, X focuses the strip. Overlap is bounded even in a dense swarm. */
export function particleField(weights: Float32Array, scene: Particles | undefined, now: number) {
  weights.fill(0);
  if (!scene || scene.muted || !(scene.width > 0 && scene.height > 0)) return;
  const { agents, enabled, width, height } = scene;
  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    if (enabled?.[i] === false || !Number.isFinite(a.x + a.y)) continue;
    const hit = Math.max(a.lastAudioIntentHit || 0, a.lastHit || 0);
    const weight =
      hit > 0 && Number.isFinite(hit) ? 0.13 + 0.87 * Math.exp(-Math.max(0, now - hit) / 360) : 0.13;
    const centre = (PARTIALS - 1) * Math.max(0, Math.min(1, 1 - a.y / height));
    const radius = 1.1 + 3 * Math.max(0, Math.min(1, 1 - a.x / width));
    for (let p = 0; p < PARTIALS; p++) {
      const d = (p - centre) / radius;
      weights[p] = Math.max(weights[p], weight * Math.max(0, 1 - d * d) ** 2);
    }
  }
}
