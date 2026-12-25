/** A live record's frame is its expiry, NOT a future playback appointment.
 * The consumer starts it in the current render block while it is still fresh.
 * The deadline is calculated once from input age, never renewed at transport.
 * Scheduled records (flag absent) retain their exact-target contract.
 */
export const LIVE_ATTACK_FLAG = 0x00010000;
export const LIVE_ATTACK_MAX_AGE_MS = 20;

export function liveAttackDeadline(contextFrame: number, sampleRate: number, ageMs: number): number {
  return contextFrame + Math.floor((LIVE_ATTACK_MAX_AGE_MS - Math.max(0, ageMs)) * sampleRate / 1000);
}

export function isLiveAttack(words: Uint32Array): boolean {
  return (words[0] & LIVE_ATTACK_FLAG) !== 0;
}
