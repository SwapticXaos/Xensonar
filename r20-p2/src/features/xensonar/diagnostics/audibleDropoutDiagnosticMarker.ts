export const XENSONAR_AUDIBLE_DROPOUT_EVENT = 'xensonar:audible-dropout-marker';

export type AudibleDropoutDiagnosticMarkerDetail = {
  source: 'f8' | 'runtime-panel';
  perfNowMs: number;
  handledPerfNowMs: number;
  inputQueueDelayMs: number;
  audioNowSec: number | null;
  room: string;
};

export function emitAudibleDropoutDiagnosticMarker(detail: AudibleDropoutDiagnosticMarkerDetail): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;
  window.dispatchEvent(new CustomEvent(XENSONAR_AUDIBLE_DROPOUT_EVENT, { detail }));
}
