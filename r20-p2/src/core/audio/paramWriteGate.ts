/**
 * Contract-bounded exact gate for repeated AudioParam writes.
 *
 * The effect devices re-issue their complete control set on every scheduler
 * tick (15 Hz and faster), even while every target is unchanged. Each write
 * inserts or cancels an automation event that the audio thread has to
 * reconcile under the same lock the render quantum needs.
 *
 * A `setTargetAtTime(v, t, tc)` toward a target that is already being approached
 * with the same time constant is a mathematical no-op: the exponential approach
 * is memoryless, so restarting it from the current value yields the identical
 * curve. That equivalence is valid only for parameters owned by this gated writer:
 * no foreign writer may mutate the same AudioParam and no independent future
 * automation may rely on a repeated `cancelScheduledValues(now)` side effect.
 * Within that ownership contract this gate skips exactly redundant writes:
 *
 *  - Equality is EXACT. There is no tolerance and no deadband, so no control
 *    value is ever rounded, quantised or delayed. Any real change, however
 *    small, is written immediately.
 *  - A changed time constant is always written.
 *  - Only the same Web Audio write operation can hit the cache. Switching
 *    between direct `.value`, `setValueAtTime`, and `setTargetAtTime` always
 *    issues the new operation even when the numeric value is unchanged.
 *  - Every writer of a gated param must go through this module, including park
 *    and wake paths, so the cache never disagrees with the audio graph. Gating an
 *    AudioParam with independent future automation is outside this module's
 *    exact-equivalence contract.
 *  - A safety refresh re-asserts an unchanged operation after
 *    PARAM_GATE_REFRESH_SECONDS of context time, bounding the damage of any
 *    accidental foreign write that bypassed the gate to that window.
 *  - The cache is committed only after the native call succeeded, so a throwing
 *    setter can never turn the next attempt into a false hit.
 */
type WriteKind = 'target' | 'target-cancel' | 'assign' | 'set-value-at-time';
interface LastWrite {
  kind: WriteKind;
  value: number;
  timeConstant: number;
  at: number;
}

const lastWrite = new WeakMap<AudioParam, LastWrite>();

export const PARAM_GATE_REFRESH_SECONDS = 2;

// A/B switch: with the gate disabled every write is issued exactly as before
// this module existed. The flag lives on globalThis so that every bundle copy of
// this module (tests, split chunks) obeys the same switch.
const OFF_FLAG = '__XENSONAR_PARAM_GATE_OFF__';
const gateOff = (): boolean => (globalThis as Record<string, unknown>)[OFF_FLAG] === true;
export const setParamWriteGateEnabled = (enabled: boolean): void => { (globalThis as Record<string, unknown>)[OFF_FLAG] = !enabled; };
export const isParamWriteGateEnabled = (): boolean => !gateOff();

const counters = { issued: 0, skipped: 0, refreshed: 0 };
export const getParamWriteGateStats = () => ({ ...counters });
export const resetParamWriteGateStats = () => { counters.issued = 0; counters.skipped = 0; counters.refreshed = 0; };

/** True when the immediately previous gated write is identical and still inside the refresh window. */
function redundant(
  prev: LastWrite | undefined,
  kind: WriteKind,
  value: number,
  timeConstant: number,
  now: number,
): boolean {
  if (
    gateOff()
    || !prev
    || prev.kind !== kind
    || prev.value !== value
    || prev.timeConstant !== timeConstant
    || !(now >= prev.at)
  ) return false;
  if (now - prev.at < PARAM_GATE_REFRESH_SECONDS) return true;
  counters.refreshed += 1;
  return false;
}

/**
 * Drop-in for `param.setTargetAtTime(value, now, timeConstant)` and, when
 * `cancelFirst` is true, the paired `cancelScheduledValues(now)` call.
 * Exact deduplication assumes this gated path owns the parameter's automation.
 */
export function setTargetGated(
  param: AudioParam, value: number, now: number, timeConstant: number, cancelFirst = false,
): boolean {
  const kind: WriteKind = cancelFirst ? 'target-cancel' : 'target';
  if (redundant(lastWrite.get(param), kind, value, timeConstant, now)) { counters.skipped += 1; return false; }
  if (cancelFirst) param.cancelScheduledValues(now);
  param.setTargetAtTime(value, now, timeConstant);
  lastWrite.set(param, { kind, value, timeConstant, at: now });
  counters.issued += 1;
  return true;
}

/** Drop-in for `param.value = value`; only consecutive identical assignments are deduplicated. */
export function assignValueGated(param: AudioParam, value: number, now: number): boolean {
  const kind: WriteKind = 'assign';
  if (redundant(lastWrite.get(param), kind, value, 0, now)) { counters.skipped += 1; return false; }
  param.value = value;
  lastWrite.set(param, { kind, value, timeConstant: 0, at: now });
  counters.issued += 1;
  return true;
}

/** Drop-in for `param.setValueAtTime(value, now)`; never shares cache state with `.value =`. */
export function setValueAtTimeGated(param: AudioParam, value: number, now: number): boolean {
  const kind: WriteKind = 'set-value-at-time';
  if (redundant(lastWrite.get(param), kind, value, 0, now)) { counters.skipped += 1; return false; }
  param.setValueAtTime(value, now);
  lastWrite.set(param, { kind, value, timeConstant: 0, at: now });
  counters.issued += 1;
  return true;
}

// Browser console: __xensonarParamWriteGate.stats() / .reset() / .enable(false) for A/B.
try {
  (globalThis as Record<string, unknown>).__xensonarParamWriteGate = {
    stats: getParamWriteGateStats, reset: resetParamWriteGateStats, enable: setParamWriteGateEnabled,
  };
} catch { /* non-browser host without a writable global */ }
