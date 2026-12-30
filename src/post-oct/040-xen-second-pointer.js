// @ts-check
/* SECOND-POINTER-01 (experiment, off by default, nothing is saved): a second, invisible pointer for the Root Follow Loop.
 *
 * Normally the loop plays only while the mouse is over the playing field and follows it. While the second pointer is on, the loop
 * plays and follows this position instead, and the mouse and the keys stay free for playing. Bass and drone keep following the hand.
 *
 * Who moves it is open: another person, a program, a sensor (e.g. an EEG headband through a small bridge).
 *   __XenSecondPointer.set(position)   0 = bottom of the playing field, 1 = top; jumps are smoothed (SMOOTH_SEC)
 *   __XenSecondPointer.drift(true)     a slow artificial curve in place of a sensor
 *   __XenSecondPointer.release()       off: the loop follows the mouse again
 *
 * No timer and no per-frame work: the position is a function of time, computed only when the loop asks for it.
 * To remove the experiment: delete this file, its line in source-manifest.json, its e2e test and the lines marked SECOND-POINTER-01. */
const __XenSecondPointer = (() => {
  const SMOOTH_SEC = 1.5;
  /* [period in seconds, share]: periods without a common beat, so that the curve does not repeat audibly */
  const WAVES = [
    [19, 0.2],
    [31, 0.35],
    [53, 0.45]
  ];
  const DRIFT_SPAN = 0.4; // the curve stays within 0.1 … 0.9
  /** @type {"off" | "set" | "drift"} */
  let mode = "off";
  let from = 0.5,
    target = 0.5,
    sinceSec = 0;
  /** @type {number[]} */
  let phases = [];
  /** @type {Set<() => void>} */
  const listeners = new Set();
  const nowSec = () => performance.now() / 1000;
  /** @param {"off" | "set" | "drift"} next */
  const enter = (next) => {
    if (mode === next) return;
    mode = next;
    for (const fn of listeners) fn();
  };
  /** Position 0 … 1, or null while the second pointer is off. */
  function position(atSec = nowSec()) {
    if (mode === "off") return null;
    const age = Math.max(0, atSec - sinceSec);
    if (mode === "set") return target + (from - target) * Math.exp(-age / SMOOTH_SEC);
    let sum = 0;
    WAVES.forEach(([period, share], i) => {
      sum += share * Math.sin(2 * Math.PI * (age / period + phases[i]));
    });
    return 0.5 + DRIFT_SPAN * sum;
  }
  /** @param {number} value */
  function set(value) {
    if (typeof value !== "number" || !Number.isFinite(value)) return false;
    const now = nowSec(),
      goal = Math.max(0, Math.min(1, value));
    from = position(now) ?? goal; // the first value applies at once
    target = goal;
    sinceSec = now;
    enter("set");
    return true;
  }
  /** @param {boolean} on */
  function drift(on) {
    if (!on) {
      if (mode === "drift") enter("off");
      return;
    }
    if (mode === "drift") return;
    sinceSec = nowSec();
    phases = WAVES.map(() => Math.random());
    enter("drift");
  }
  return Object.freeze({
    set,
    drift,
    release: () => enter("off"),
    position,
    isActive: () => mode !== "off",
    mode: () => mode,
    /** @param {() => void} fn */
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    }
  });
})();
/** @type {any} */ (globalThis).__XenSecondPointer = __XenSecondPointer;
