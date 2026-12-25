import { useEffect, useMemo, useState } from 'react';
import {
  XENSONAR_AUDIBLE_DROPOUT_EVENT,
  type AudibleDropoutDiagnosticMarkerDetail,
} from '../diagnostics/audibleDropoutDiagnosticMarker';

export type BrowserImplantRuntimeDiagnosticPanelProps = {
  snapshot: {
    state: string;
    ownsLane: boolean;
    sampleRate: number;
    transport: string | null;
    submittedAttacks: number;
    failedSubmissions: number;
    legacyBypasses: number;
    lastBypassReason: string | null;
    lastSoundId: string | null;
    lastError: string | null;
  };
  entrophonSnapshot: {
    state: string;
    ownsRenderClass: boolean;
  };
  recorder: {
    isRecording: boolean;
    entries?: unknown[];
    markerCount?: number;
  } | null | undefined;
  onStartRecorder: () => void;
  onStopRecorder: () => void;
  onMarkAudibleDropout: () => void;
  onTestTone: () => void;
  onPanic: () => void;
  onDownloadDiagnostic: () => void;
};

export function BrowserImplantRuntimeDiagnosticPanel({
  snapshot,
  entrophonSnapshot,
  recorder,
  onStartRecorder,
  onStopRecorder,
  onMarkAudibleDropout,
  onTestTone,
  onPanic,
  onDownloadDiagnostic,
}: BrowserImplantRuntimeDiagnosticPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [lastMarker, setLastMarker] = useState<AudibleDropoutDiagnosticMarkerDetail | null>(null);
  const [sessionMarkerCount, setSessionMarkerCount] = useState(0);

  useEffect(() => {
    const handleMarker = (event: Event) => {
      const detail = (event as CustomEvent<AudibleDropoutDiagnosticMarkerDetail>).detail;
      if (!detail) return;
      setLastMarker(detail);
      setSessionMarkerCount((count) => count + 1);
    };
    window.addEventListener(XENSONAR_AUDIBLE_DROPOUT_EVENT, handleMarker);
    return () => window.removeEventListener(XENSONAR_AUDIBLE_DROPOUT_EVENT, handleMarker);
  }, []);

  const recorderMarkerCount = Number(recorder?.markerCount ?? 0);
  const markerCount = Math.max(recorderMarkerCount, sessionMarkerCount);
  const directRoute = snapshot.lastBypassReason === 'sample-preset'
    ? 'Legacy · Sample-Preset'
    : snapshot.ownsLane
      ? 'C11/WASM Direct-Synth-Core'
      : 'Legacy';
  const markerReadout = useMemo(() => {
    if (!lastMarker) return 'noch kein gehörter Ausfall markiert';
    const audio = typeof lastMarker.audioNowSec === 'number' ? `${lastMarker.audioNowSec.toFixed(3)} s Audio` : 'Audiozeit —';
    return `${lastMarker.source === 'f8' ? 'F8' : 'Panel'} · perf ${lastMarker.perfNowMs.toFixed(1)} ms · ${audio}`;
  }, [lastMarker]);

  const shellStyle = {
    position: 'fixed' as const,
    left: 10,
    bottom: 10,
    zIndex: 99999,
    border: '1px solid rgba(167,243,208,0.55)',
    background: 'rgba(4,18,14,0.94)',
    color: '#d1fae5',
    borderRadius: 8,
    fontSize: 11,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    boxShadow: '0 8px 28px rgba(0,0,0,0.35)',
  };

  if (!expanded) {
    return (
      <button
        type="button"
        data-xensonar-browser-wave-starter-implant
        data-runtime-diagnostic-collapsed="true"
        onClick={() => setExpanded(true)}
        style={{ ...shellStyle, padding: '6px 9px', maxWidth: 245, textAlign: 'left' }}
      >
        C11 {snapshot.state} · {snapshot.ownsLane ? 'owner' : 'legacy'} · Lastspur 60 s ▸
      </button>
    );
  }

  return (
    <div
      data-xensonar-browser-wave-starter-implant
      data-runtime-diagnostic-expanded="true"
      style={{
        ...shellStyle,
        width: 268,
        maxWidth: 'calc(100vw - 20px)',
        maxHeight: '72vh',
        overflowY: 'auto',
        padding: '9px 10px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <strong>C11 Runtime-Diagnose</strong>
        <button type="button" onClick={() => setExpanded(false)} style={{ fontSize: 11 }}>einklappen ◂</button>
      </div>

      <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid rgba(167,243,208,0.22)' }}>
        <div><strong>Primär: interne Lastkopplung über Zeit</strong></div>
        <div style={{ marginTop: 3, opacity: 0.78 }}>60 s Verlauf · 250-ms-Buckets · Glissando/Input → Audioarbeit → Admission/Erholung</div>
        <div style={{ marginTop: 3, opacity: 0.7 }}>Optionaler Hör-Anker: {markerReadout}</div>
        <div style={{ marginTop: 3 }}>Recorder: {recorder?.isRecording ? 'läuft' : 'bereit'} · Einträge {recorder?.entries?.length ?? 0} · Marker {markerCount}</div>
        <div style={{ display: 'grid', gap: 5, marginTop: 6 }}>
          <button type="button" onClick={recorder?.isRecording ? onStopRecorder : onStartRecorder}>
            {recorder?.isRecording ? 'Recorder stoppen' : 'Recorder starten'}
          </button>
          <button type="button" onClick={onMarkAudibleDropout} style={{ fontWeight: 800 }}>
            BURST JETZT markieren · F8
          </button>
        </div>
        <div style={{ marginTop: 5, opacity: 0.7 }}>
          Lastspur nutzt vorhandene Pressure-Buckets; keine zusätzliche Event-Telemetrie. Marker zieht optional einmalig einen kalten C11 Host-/Consumer-Snapshot.
        </div>
      </div>

      <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid rgba(167,243,208,0.22)' }}>
        <div><strong>Ausführung</strong></div>
        <div>state: {snapshot.state}</div>
        <div>owner: {snapshot.ownsLane ? 'c11-wasm/reserved' : 'legacy'}</div>
        <div>{snapshot.sampleRate || '-'} Hz · {snapshot.transport ?? '-'}</div>
        <div>Direct: {directRoute}</div>
        <div>submitted: {snapshot.submittedAttacks}</div>
        <div>ingress failed: {snapshot.failedSubmissions}</div>
        <div>legacy bypass: {snapshot.legacyBypasses} · {snapshot.lastBypassReason ?? '-'}</div>
        <div>last sound: {snapshot.lastSoundId ?? '-'}</div>
        {snapshot.lastError ? <div style={{ color: '#fecaca' }}>error: {snapshot.lastError}</div> : null}
      </div>

      <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid rgba(167,243,208,0.22)' }}>
        <div><strong>Entrophon</strong></div>
        <div>{entrophonSnapshot.state} · {entrophonSnapshot.ownsRenderClass ? 'C11/WASM normal · Hold Legacy' : 'Legacy bis C11 READY'}</div>
      </div>

      <div style={{ marginTop: 8, paddingTop: 7, borderTop: '1px solid rgba(167,243,208,0.22)' }}>
        <div><strong>ZIP enthält mehr als diese Anzeige</strong></div>
        <div style={{ opacity: 0.72, marginTop: 3 }}>
          60-s-Lastkopplung (250 ms), Host + Consumer, Context-Gaps, Admission/Rejects, Umgebung, Event-Zeitleiste, optionale Hör-Marker und – wenn verfügbar – den allgemeinen Xensonar-Burst-Recorder.
        </div>
        <div style={{ display: 'grid', gap: 5, marginTop: 6 }}>
          <button type="button" onClick={onTestTone} disabled={snapshot.state !== 'ready'} style={{ fontWeight: 700 }}>C11 Testton</button>
          <button type="button" onClick={onPanic} disabled={!snapshot.ownsLane || snapshot.state === 'panicked'}>Browser Panic</button>
          <button type="button" onClick={onDownloadDiagnostic} style={{ fontWeight: 800 }}>Runtime-Diagnose ZIP</button>
        </div>
      </div>
    </div>
  );
}
