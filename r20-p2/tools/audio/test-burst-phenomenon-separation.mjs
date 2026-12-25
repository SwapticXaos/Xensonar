import fs from 'node:fs';

const failures = [];
const read = (path) => fs.readFileSync(path, 'utf8');
const must = (path, needle, label) => {
  if (!read(path).includes(needle)) failures.push(`${path}: missing ${label}`);
};
const mustNot = (path, needle, label) => {
  if (read(path).includes(needle)) failures.push(`${path}: still contains ${label}`);
};

must('src/features/soundLibrary/audioBurstRecorder.ts', "phenomenon: 'audible-signal-dropout'", 'machine-readable audible dropout marker');
must('src/features/xensonar/diagnostics/burstDiagnosticsRuntime.ts', "phenomenon: 'audible-signal-dropout'", 'runtime audible dropout marker');
must('src/features/xensonar/audioTraffic/audioTrafficForensics.ts', "evidenceScope: 'event-pressure-only'", 'event-pressure-only window scope');
must('src/features/xensonar/audioTraffic/audioTrafficForensics.ts', "evidenceScope: 'runtime-pressure-not-audible-dropout'", 'stress score evidence boundary');
must('src/features/xensonar/rooms/ResonanceBurstDiagnosticsPanel.tsx', 'Eventdruck 16 ms', 'event-pressure UI label');
must('src/features/xensonar/rooms/ResonanceBurstDiagnosticsPanel.tsx', 'Signalausfall hörst', 'manual dropout marker wording');
mustNot('src/features/xensonar/diagnostics/burstDiagnosticsRuntime.ts', 'Knacken oder Aussetzen', 'conflated crackle/dropout marker wording');
mustNot('src/features/xensonar/diagnostics/burstStressScenarioContracts.ts', 'harten Burst-Proxy', 'event-pressure metric mislabeled as audible burst proxy');
must('tools/burst-diagnostics-boundary-audit-contract.mjs', 'manual-f8-marker-aligns-user-heard-signal-dropout', 'audit contract follows audible dropout semantics');
must('src/features/xensonar/diagnostics/useAudioBurstMarkerHotkey.ts', "event.code !== 'F8'", 'dedicated non-musical dropout marker key');
mustNot('src/features/xensonar/input/resonanceKeyboardCommandActions.ts', "'F8'", 'F8 musical hold handling');
mustNot('src/features/xensonar/rooms/resonanceInputPolicy.ts', "'F8'", 'F8 resonance key capture');
must('src/App.tsx', 'useAudioBurstMarkerHotkey({ audioBurstRuntime, room, audioCtx, audioEventIntakeMonitorRef });', 'dropout marker hook mounted in App');
must('src/features/xensonar/audio/useAppAudioDeviceRackRuntimeBoundary.ts', 'const liveArgs = latestArgsRef.current', 'scheduled recorder callback reads latest render state');
must('src/features/xensonar/audio/useAppAudioDeviceRackRuntimeBoundary.ts', 'postMasterOutput: liveArgs.postMasterOutput', 'fresh post-master evidence included in recorder snapshots');
must('src/features/xensonar/diagnostics/stableLaneStressHarness.ts', 'weder Click- noch Signalausfall-Detektor', 'legacy pressure proxy evidence boundary');

if (failures.length) {
  console.error('[burst-phenomenon-separation] FAIL');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}

console.log('[burst-phenomenon-separation] OK · audible dropout markers and runtime event-pressure proxies are explicitly separated.');
