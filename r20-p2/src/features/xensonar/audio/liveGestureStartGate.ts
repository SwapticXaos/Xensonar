import type { TransientSource } from '../../resonance/transientRuntime';

/** Bounds new secondary event construction, not musical partials or DSP cost.
 * Eight wave attacks leave room for chords; particles have separate slots and
 * cannot exhaust those attacks. Backend owners still bound render lifetimes.
 * No retained event, timer, pressure report, or rejection-to-pressure feedback.
 */
export function createLiveGestureStartGate() {
  let windowStart = -Infinity;
  let waveStarts = 0;
  let particleStarts = 0;
  return {
    tryStart(source: 'wave' | 'particle', audioNowSec: number, activeScheduledTones: number, voiceAvailable: boolean): boolean {
      if (!Number.isFinite(audioNowSec) || !voiceAvailable || activeScheduledTones >= 96) return false;
      // Reset from the current clock, never accumulate missed-window credit.
      if (audioNowSec < windowStart || audioNowSec - windowStart >= 0.032) {
        windowStart = audioNowSec;
        waveStarts = 0;
        particleStarts = 0;
      }
      if (source === 'wave') {
        if (waveStarts >= 8) return false;
        waveStarts += 1;
      } else {
        if (particleStarts >= 2) return false;
        particleStarts += 1;
      }
      return true;
    },
  };
}

export type LiveGestureStartGate = ReturnType<typeof createLiveGestureStartGate>;
export type LiveGestureStartSource = Extract<TransientSource, 'wave' | 'particle'>;
