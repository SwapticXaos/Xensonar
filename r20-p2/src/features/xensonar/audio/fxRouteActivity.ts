import { setTargetGated } from '../../../core/audio/paramWriteGate';

type SendConfig = { enabled?: boolean; send?: number; wet?: number };
const keys = ['drone', 'particles', 'waves', 'myzel'] as const;
const activity = new WeakMap<AudioNode, boolean>();

export const fxSendActive = (enabled: boolean, config: SendConfig | undefined): boolean =>
  !!enabled && !!config?.enabled && (config.send ?? 0) > 0.002;
export const anyFxSendActive = (enabled: boolean, ui: Record<string, SendConfig>): boolean =>
  !!enabled && keys.some(key => fxSendActive(true, ui[key]));
export const markFxRoute = (node: AudioNode | null | undefined, active: boolean): void => {
  if (node) activity.set(node, active);
};
/** Unknown nodes (external targets and independent playback clients) retain their
 * original routing contract. Rack-owned OFF sends never enter new voice catalogs. */
export const usableFxRoute = (node: AudioNode | null | undefined): boolean =>
  !!node && activity.get(node) !== false;

// State follows the graph, across scheduler reconstruction and UI renders.
const parked = new WeakSet<object>();
export function parkFxOnce(owner: object, action: () => void): void {
  if (parked.has(owner)) return;
  action();
  parked.add(owner);
}
export const wakeFx = (owner: object): void => { parked.delete(owner); };
export function closeFxSends(sends: Record<string, GainNode | null>, now: number): void {
  for (const node of Object.values(sends)) if (node) setTargetGated(node.gain, 0, now, 0.08);
}
/** Level write for a rack send; shares the gate cache with closeFxSends. */
export function setFxSendLevel(node: GainNode, level: number, now: number): void {
  setTargetGated(node.gain, level, now, 0.08);
}
