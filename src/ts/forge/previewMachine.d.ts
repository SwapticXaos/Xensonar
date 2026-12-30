/* Preparing and playing the figure in the Forge (src/forge/editor/07_composition_and_preview_ui.js, `n6e`). Zero runtime bytes.

   idle → dirty → scheduled → prewarming → ready ⇄ playing
   A result that belongs to an older `requestKey` ends as `stale` and is never played. */

export type PreviewMachineState =
  | { kind: 'idle' }
  | { kind: 'dirty'; reason: string; routeKind: string }
  | { kind: 'scheduled'; requestKey: string; routeKind: string; reason: string }
  | { kind: 'prewarming'; requestKey: string; routeKind: string; /** 0…1 */ progress: number }
  | { kind: 'ready'; requestKey: string; routeKind: string; cacheHit: boolean }
  | { kind: 'playing'; requestKey: string; routeKind: string; loop: boolean }
  | { kind: 'stale'; previousKey: string; currentKey: string; routeKind: string }
  | { kind: 'error'; requestKey: string; routeKind: string; message: string };
