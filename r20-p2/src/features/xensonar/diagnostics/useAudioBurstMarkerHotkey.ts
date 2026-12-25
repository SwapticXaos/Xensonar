import { useEffect, useRef } from 'react';
import type { AudioBurstMarkerContext } from './burstDiagnosticsRuntime';
import type { AudioEventIntakeState } from '../../soundLibrary/audioEventIntake';
import type { Room } from '../domain/runtimeTypes';
import { emitAudibleDropoutDiagnosticMarker } from './audibleDropoutDiagnosticMarker';

type MutableRefLike<T> = { current: T };

type AudioBurstMarkerRuntime = {
  recordMarker: (context: AudioBurstMarkerContext) => void;
};

type AudioBurstMarkerHotkeyArgs = {
  audioBurstRuntime: AudioBurstMarkerRuntime;
  room: Room;
  audioCtx: AudioContext | null;
  audioEventIntakeMonitorRef: MutableRefLike<AudioEventIntakeState>;
};

function isTextEntryTarget(target: EventTarget | null) {
  const element = target instanceof HTMLElement ? target : document.activeElement;
  if (!(element instanceof HTMLElement)) return false;
  const tag = element.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || element.isContentEditable;
}

/**
 * F8 marker for user-heard signal-dropout forensics. F8 is deliberately outside
 * the current musical Xensonar keyspace so diagnosis cannot masquerade as playing.
 */
export function useAudioBurstMarkerHotkey({
  audioBurstRuntime,
  room,
  audioCtx,
  audioEventIntakeMonitorRef,
}: AudioBurstMarkerHotkeyArgs) {
  const latestRef = useRef({ audioBurstRuntime, room, audioCtx, audioEventIntakeMonitorRef });
  latestRef.current = { audioBurstRuntime, room, audioCtx, audioEventIntakeMonitorRef };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'F8' || event.repeat) return;
      if (isTextEntryTarget(event.target)) return;
      const handledPerfNowMs = performance.now();
      const eventTimeStamp = Number(event.timeStamp);
      // Modern browsers expose DOMHighResTimeStamp on the same time origin as
      // performance.now(). Reject epoch/foreign-origin timestamps instead of
      // manufacturing a large queue delay.
      const inputPerfNowMs = Number.isFinite(eventTimeStamp)
        && eventTimeStamp >= 0
        && Math.abs(eventTimeStamp - handledPerfNowMs) <= 60_000
        ? eventTimeStamp
        : handledPerfNowMs;
      const live = latestRef.current;
      live.audioBurstRuntime.recordMarker({
        room: live.room,
        audioNowSec: live.audioCtx?.currentTime ?? null,
        target: event.target,
        intakeState: live.audioEventIntakeMonitorRef.current,
        inputPerfNowMs,
        handledPerfNowMs,
        inputQueueDelayMs: Math.max(0, handledPerfNowMs - inputPerfNowMs),
        markerSource: 'f8',
      });
      emitAudibleDropoutDiagnosticMarker({
        source: 'f8',
        perfNowMs: inputPerfNowMs,
        handledPerfNowMs,
        inputQueueDelayMs: Math.max(0, handledPerfNowMs - inputPerfNowMs),
        audioNowSec: live.audioCtx?.currentTime ?? null,
        room: live.room,
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
