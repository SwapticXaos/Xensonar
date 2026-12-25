import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'xensonar-dropout-correlation-'));
const fixture = path.join(tmp, 'fixture.json');
const snapshot = (perfNowMs, droppedFrames, max16, generation = 1, state = 'native-owned') => ({
  kind: 'snapshot',
  perfNowMs,
  wallClockIso: '2026-10-02T20:00:00.000Z',
  postMasterOutput: {
    enabled: true,
    state,
    generation,
    nativeFillFrames: 4096,
    browserRingFrames: 2048,
    droppedFrames,
    lastError: null,
  },
  audioTraffic: {
    burstWindows: { evidenceScope: 'event-pressure-only' },
    stressComparison: {
      evidenceScope: 'runtime-pressure-not-audible-dropout',
      scenarioId: 'wavestarter-firework',
      browserProfile: { browserId: 'firefox-gecko' },
      rootFollowVoiceEngineMode: 'browser',
      maxEventsPer16Ms: max16,
      maxEventsPer50Ms: max16 * 2,
      burstRiskScore: max16,
    },
  },
});
const marker = (perfNowMs) => ({
  kind: 'marker',
  marker: 'f8',
  phenomenon: 'audible-signal-dropout',
  perfNowMs,
  handledPerfNowMs: perfNowMs + 12,
  inputQueueDelayMs: 12,
  wallClockIso: '2026-10-02T20:00:00.050Z',
});

const payload = {
  metadata: {},
  entries: [
    // Valid comparison: same generation, close snapshots, monotonic counter.
    snapshot(1000, 10, 4, 1),
    marker(1050),
    snapshot(1100, 74, 7, 1),

    // Invalid post-master delta: transport generation changes across the marker.
    snapshot(2000, 100, 3, 1),
    marker(2050),
    snapshot(2100, 2, 5, 2),

    // Invalid correlation window: surrounding snapshots are too far away.
    snapshot(3000, 2, 2, 2),
    marker(4000),
    snapshot(5000, 8, 9, 2),
  ],
};
fs.writeFileSync(fixture, JSON.stringify(payload));
const raw = execFileSync(process.execPath, ['tools/analyze-xensonar-burst-log.mjs', fixture], { encoding: 'utf8' });
const result = JSON.parse(raw);
const [valid, generationReset, staleWindow] = result.dropoutMarkers ?? [];
const failures = [];

if (result.explicitDropoutMarkerCount !== 3) failures.push('expected three explicit dropout markers');
if (valid?.postMasterDroppedFrameDelta !== 64) failures.push(`expected valid post-master delta 64, got ${valid?.postMasterDroppedFrameDelta}`);
if (valid?.postMasterComparable !== true) failures.push('same-generation close native snapshots should be comparable');
if (valid?.eventPressureMax16AroundMarker !== 7) failures.push(`expected event pressure max16 7, got ${valid?.eventPressureMax16AroundMarker}`);
if (valid?.eventPressureEvidenceScope !== 'event-pressure-only') failures.push('missing event-pressure evidence scope');
if (valid?.stressEvidenceScope !== 'runtime-pressure-not-audible-dropout') failures.push('missing stress evidence scope');
if (valid?.inputQueueDelayMs !== 12) failures.push('marker input queue delay should be preserved');

if (generationReset?.postMasterSameGeneration !== false) failures.push('generation transition must be detected');
if (generationReset?.postMasterComparable !== false) failures.push('generation transition must invalidate post-master comparison');
if (generationReset?.postMasterDroppedFrameDelta !== null) failures.push('generation transition must not manufacture a zero post-master delta');
if (generationReset?.eventPressureMax16AroundMarker !== 5) failures.push('event-pressure correlation remains valid across a post-master generation transition');

if (staleWindow?.correlationWindowValid !== false) failures.push('distant snapshots must invalidate the correlation window');
if (staleWindow?.postMasterDroppedFrameDelta !== null) failures.push('distant snapshots must not produce a post-master delta');
if (staleWindow?.eventPressureMax16AroundMarker !== null) failures.push('distant snapshots must not be presented as event pressure around the marker');
if (!String(valid?.note ?? '').includes('keine Ursachenbehauptung')) failures.push('correlation note must reject causal promotion');

if (failures.length) {
  console.error('[burst-log-dropout-correlation] FAIL');
  for (const failure of failures) console.error(' - ' + failure);
  process.exit(1);
}
console.log('[burst-log-dropout-correlation] OK · dropout correlations require temporal validity; post-master deltas additionally require stable native generation and a monotonic counter.');
