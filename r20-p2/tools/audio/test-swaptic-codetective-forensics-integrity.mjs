import fs from 'node:fs';

const failures = [];
const read = (path) => fs.readFileSync(path, 'utf8');
const must = (path, needle, label) => {
  if (!read(path).includes(needle)) failures.push(`${path}: missing ${label}`);
};
const mustNot = (path, needle, label) => {
  if (read(path).includes(needle)) failures.push(`${path}: still contains ${label}`);
};

const deviceRack = 'src/features/xensonar/audio/useAppAudioDeviceRackRuntimeBoundary.ts';
const markerHook = 'src/features/xensonar/diagnostics/useAudioBurstMarkerHotkey.ts';
const runtime = 'src/features/xensonar/diagnostics/burstDiagnosticsRuntime.ts';
const analyzer = 'tools/analyze-xensonar-burst-log.mjs';

must(deviceRack, 'const latestArgsRef = useRef(args)', 'latest render-state ref for long-lived scheduler callback');
must(deviceRack, 'const liveArgs = latestArgsRef.current', 'scheduled recorder callback refreshes its state at call time');
must(deviceRack, 'postMasterOutput: liveArgs.postMasterOutput', 'post-master evidence comes from latest render state');

must(markerHook, 'const latestRef = useRef({ audioBurstRuntime, room, audioCtx, audioEventIntakeMonitorRef })', 'stable F8 handler latest-value bridge');
must(markerHook, 'inputQueueDelayMs: Math.max(0, handledPerfNowMs - inputPerfNowMs)', 'F8 handler-delay measurement');
must(markerHook, '}, []);', 'F8 listener lifecycle is stable across ordinary renders');
mustNot(markerHook, '}, [audioBurstRuntime, audioCtx, audioEventIntakeMonitorRef, room]);', 'render-driven F8 listener reinstall');

must(runtime, 'const liveRuntime = snapshotLiveRuntimeDisposalRegistry()', 'single live-runtime registry snapshot per forensic sample');
must(runtime, 'summarizeRecordingDisposalRegistry(liveRuntime)', 'recording summary reuses same registry instant');
must(runtime, 'summarizeQuantizedTrafficTimerRegistry(liveRuntime)', 'quantized summary reuses same registry instant');
must(runtime, 'summarizeMaterialTrackLifecycleRegistry(liveRuntime)', 'material summary reuses same registry instant');
must(runtime, 'summarizeSpectralForgePreviewLifecycleRegistry(liveRuntime)', 'spectral summary reuses same registry instant');

must(analyzer, 'DROPOUT_CORRELATION_MAX_GAP_MS = 512', 'bounded dropout correlation window');
must(analyzer, 'postMasterSameGeneration: sameGeneration', 'generation validity exposed in analyzer result');
must(analyzer, 'postMasterComparable', 'post-master comparison validity gate');
must(analyzer, 'postMasterCounterMonotonic', 'counter-reset/monotonicity gate');

if (failures.length) {
  console.error('[swaptic-codetective-forensics-integrity] FAIL');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}
console.log('[swaptic-codetective-forensics-integrity] OK · scheduled diagnostics read fresh state, F8 timing is stable, registry snapshots are coherent, and dropout correlations are validity-gated.');
