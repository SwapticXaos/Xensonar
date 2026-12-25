import { getAudioNowSec } from '../../../core/time/unifiedTime';
import { usableFxRoute } from '../audio/fxRouteActivity';
import type { TransientEventPlan } from '../../resonance/transientRuntime';
import { markAudioTrafficEvent, updateWaveOvertoneArpTrafficState, type AudioTrafficForensicsState } from './audioTrafficForensics';

export type WaveOvertoneArpQueueEntry = {
  dueTime: number;
  freq: number;
  amp: number;
  duration: number;
  waveform: OscillatorType;
  cutoff: number;
  q: number;
  prominence: number;
};

export type WaveOvertoneArpRuntimeRefs = {
  waveOvertoneArpQueueRef: { current: WaveOvertoneArpQueueEntry[] };
  waveOvertoneArpTimerRef: { current: number | null };
  trafficRef?: { current: AudioTrafficForensicsState };
};

export type WaveOvertoneArpRuntimeArgs = {
  audioCtx: AudioContext | null;
  getAudioCtx?: () => AudioContext | null;
  room: string;
  /** Overtone feature on AND mode is arp/hybrid. While false no 20 ms clock is owned. */
  enabled: boolean;
  refs: WaveOvertoneArpRuntimeRefs;
  beginTransientEvent: (source: 'other', requestedVoices: number, intensity?: number) => TransientEventPlan;
  playScheduledTone: (
    freq: number,
    offset: number,
    dur: number,
    type: OscillatorType,
    volume: number,
    q?: number,
    cutoff?: number,
    targetDestinations?: AudioNode | Array<AudioNode | null | undefined> | null,
    options?: {
      source?: 'other';
      plan?: TransientEventPlan | null;
      prominence?: number;
      intendedStartTimeSec?: number;
    },
  ) => boolean;
  getTargets: () => Array<AudioNode | null | undefined>;
};

function getTrafficState(refs: WaveOvertoneArpRuntimeRefs) {
  return refs.trafficRef?.current;
}

export function markWaveOvertoneArpQueueClear(refs: WaveOvertoneArpRuntimeRefs, reason: string) {
  refs.waveOvertoneArpQueueRef.current = [];
  const traffic = getTrafficState(refs);
  updateWaveOvertoneArpTrafficState(traffic, {
    queueLength: 0,
    lastStage: reason,
  });
  markAudioTrafficEvent(traffic, {
    kind: 'stop-cleanup',
    subsystem: 'wave-overtone-arp',
    audioNowSec: null,
    detail: { reason },
  });
}

export function markWaveOvertoneArpEnqueue(args: {
  refs: WaveOvertoneArpRuntimeRefs;
  audioNowSec: number | null;
  enqueued: number;
  trimmed: number;
  stepSec: number;
  pattern: string;
  rate: number;
  steps: number;
  mode: string;
  enabled: boolean;
}) {
  const traffic = getTrafficState(args.refs);
  const previous = traffic?.waveOvertoneArp;
  updateWaveOvertoneArpTrafficState(traffic, {
    enabled: args.enabled,
    mode: args.mode,
    timerActive: args.refs.waveOvertoneArpTimerRef.current !== null,
    queueLength: args.refs.waveOvertoneArpQueueRef.current.length,
    enqueuedTotal: (previous?.enqueuedTotal ?? 0) + args.enqueued,
    trimmedTotal: (previous?.trimmedTotal ?? 0) + args.trimmed,
    lastEnqueueAtAudioSec: args.audioNowSec,
    lastStepSec: args.stepSec,
    lastPattern: args.pattern,
    lastRate: args.rate,
    lastSteps: args.steps,
    lastStage: args.trimmed > 0 ? 'enqueue-trimmed' : 'enqueue',
  });
  markAudioTrafficEvent(traffic, {
    kind: 'queue-enqueue',
    subsystem: 'wave-overtone-arp',
    audioNowSec: args.audioNowSec,
    detail: {
      enqueued: args.enqueued,
      queueLength: args.refs.waveOvertoneArpQueueRef.current.length,
      stepSec: args.stepSec,
      pattern: args.pattern,
      rate: args.rate,
      steps: args.steps,
      mode: args.mode,
    },
  });
  if (args.trimmed > 0) {
    markAudioTrafficEvent(traffic, {
      kind: 'queue-overflow-trim',
      subsystem: 'wave-overtone-arp',
      audioNowSec: args.audioNowSec,
      detail: { trimmed: args.trimmed, queueLength: args.refs.waveOvertoneArpQueueRef.current.length },
    });
  }
}

export function stopWaveOvertoneArpRuntime(refs: WaveOvertoneArpRuntimeRefs) {
  if (refs.waveOvertoneArpTimerRef.current !== null) {
    window.clearInterval(refs.waveOvertoneArpTimerRef.current);
    refs.waveOvertoneArpTimerRef.current = null;
  }
  markWaveOvertoneArpQueueClear(refs, 'runtime-stop');
  updateWaveOvertoneArpTrafficState(getTrafficState(refs), {
    timerActive: false,
    queueLength: 0,
    lastStage: 'runtime-stop',
  });
}

export function startWaveOvertoneArpRuntime(args: WaveOvertoneArpRuntimeArgs) {
  const { audioCtx, room, refs, enabled } = args;
  const resolveAudioCtx = () => args.getAudioCtx?.() ?? audioCtx;
  // Zero-Cost-OFF: overtone ARP disabled (feature off or direct mode) owns no
  // interval. The queue is cleared by the App's ui-mode-disabled transition and by
  // the previous run's stop handler, so there is nothing for a clock to drain.
  if (!enabled) return () => undefined;
  if (!resolveAudioCtx() || room !== 'RESONANCE') return () => undefined;

  if (refs.waveOvertoneArpTimerRef.current !== null) {
    window.clearInterval(refs.waveOvertoneArpTimerRef.current);
    refs.waveOvertoneArpTimerRef.current = null;
  }

  updateWaveOvertoneArpTrafficState(getTrafficState(refs), {
    timerActive: true,
    queueLength: refs.waveOvertoneArpQueueRef.current.length,
    lastStage: 'runtime-start',
  });

  const timer = window.setInterval(() => {
    if (refs.waveOvertoneArpTimerRef.current !== timer) return;
    const ctx = resolveAudioCtx();
    const queue = refs.waveOvertoneArpQueueRef.current;
    if (!ctx || queue.length === 0) return;

    const flushHorizon = getAudioNowSec(ctx) + 0.02;
    let dueItems: WaveOvertoneArpQueueEntry[] | null = null;
    let retainedCount = 0;
    const originalLength = queue.length;
    // Commit queue ownership before calling admission, routing or playback.
    // A callback failure must never replay an earlier successful note. Compact
    // in place; future-only ticks need no temporary array.
    for (let index = 0; index < originalLength; index += 1) {
      const item = queue[index];
      if (item.dueTime > flushHorizon) {
        queue[retainedCount++] = item;
      } else {
        (dueItems ??= []).push(item);
      }
    }
    queue.length = retainedCount;
    if (!dueItems) return;

    const stillOwned = () => refs.waveOvertoneArpTimerRef.current === timer
      && refs.waveOvertoneArpQueueRef.current === queue;
    const due = dueItems.length;
    let played = 0;
    let failed = 0;
    let callbackFailed = 0;
    let lastCallbackError: string | null = null;
    for (const item of dueItems) {
      if (!stillOwned()) return;
      const audioNow = getAudioNowSec(ctx);
      // source='other' can legitimately tolerate more lateness than the immediate
      // Wave/Particle paths. Only drop here once the event is guaranteed to be
      // outside the existing scheduled-tone validity ceiling (90 ms).
      if (audioNow - item.dueTime > 0.09) {
        failed += 1;
        continue;
      }

      let phase = 'admission';
      try {
        const plan = args.beginTransientEvent('other', 1, item.amp * 1.8);
        if (!stillOwned()) return;
        phase = 'targets';
        const targets = args.getTargets().filter(usableFxRoute);
        if (!stillOwned()) return;
        phase = 'playback';
        const admitted = args.playScheduledTone(
          item.freq,
          Math.max(0, item.dueTime - audioNow),
          item.duration,
          item.waveform,
          item.amp,
          item.q,
          item.cutoff,
          targets,
          { source: 'other', plan, prominence: item.prominence, intendedStartTimeSec: item.dueTime },
        );
        if (admitted) {
          played += 1;
        } else {
          failed += 1;
        }
      } catch (error) {
        // Secondary ARP work is consumed once, even when a callback throws.
        // Keep a bounded diagnostic instead of retrying a possibly started tone.
        failed += 1;
        callbackFailed += 1;
        lastCallbackError = `${phase}: ${error instanceof Error ? error.message : String(error)}`.substring(0, 300);
      }
    }
    // Stop/clear/restart wins over this flush; never resurrect its old queue or
    // overwrite stop diagnostics. Reentrant enqueues remain in the live queue.
    if (!stillOwned()) return;

    if (due > 0) {
      const traffic = getTrafficState(refs);
      const previous = traffic?.waveOvertoneArp;
      updateWaveOvertoneArpTrafficState(traffic, {
        timerActive: refs.waveOvertoneArpTimerRef.current !== null,
        queueLength: queue.length,
        playedTotal: (previous?.playedTotal ?? 0) + played,
        failedTotal: (previous?.failedTotal ?? 0) + failed,
        lastFlushDue: due,
        lastFlushPlayed: played,
        lastFlushFailed: failed,
        lastFlushAtAudioSec: flushHorizon,
        lastStage: failed > 0 ? 'flush-with-failures' : 'flush',
      });
      markAudioTrafficEvent(traffic, {
        kind: 'queue-flush',
        subsystem: 'wave-overtone-arp',
        audioNowSec: flushHorizon,
        detail: { due, played, failed, callbackFailed, lastCallbackError, queueLength: queue.length },
      });
      if (played > 0) {
        markAudioTrafficEvent(traffic, {
          kind: 'play-admitted',
          subsystem: 'wave-overtone-arp',
          audioNowSec: flushHorizon,
          detail: { played, queueLength: queue.length },
        });
      }
      if (failed > 0) {
        markAudioTrafficEvent(traffic, {
          kind: 'play-failed',
          subsystem: 'wave-overtone-arp',
          audioNowSec: flushHorizon,
          detail: { failed, callbackFailed, lastCallbackError, queueLength: queue.length },
        });
      }
    }
  }, 20);
  refs.waveOvertoneArpTimerRef.current = timer;

  return () => {
    if (refs.waveOvertoneArpTimerRef.current === timer) stopWaveOvertoneArpRuntime(refs);
  };
}
