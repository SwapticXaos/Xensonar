#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const inputPaths = process.argv.slice(2);
const DROPOUT_CORRELATION_MAX_GAP_MS = 512;

function readJson(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(text);
}

function number(value, fallback = 0) {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function string(value, fallback = null) {
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function collectStressRows(payload, sourceFile) {
  const rows = [];
  const root = payload?.metadata?.audioTraffic?.stressComparison;
  if (root) rows.push({ sourceFile, source: 'metadata', stress: root, sourceMetadata: payload?.metadata });
  const entries = Array.isArray(payload?.entries) ? payload.entries : [];
  for (const [index, entry] of entries.entries()) {
    const stress = entry?.audioTraffic?.stressComparison;
    if (stress) rows.push({ sourceFile, source: `entry:${index}:${entry.kind ?? 'unknown'}`, stress, sourceMetadata: payload?.metadata });
  }
  return rows;
}

function collectDropoutMarkerRows(payload, sourceFile) {
  const entries = Array.isArray(payload?.entries) ? payload.entries : [];
  const snapshots = entries
    .map((entry, index) => ({ entry, index, perfNowMs: number(entry?.perfNowMs, Number.NaN) }))
    .filter((item) => item.entry?.kind === 'snapshot' && Number.isFinite(item.perfNowMs))
    .sort((a, b) => a.perfNowMs - b.perfNowMs);
  const markers = entries
    .map((entry, index) => ({ entry, index, perfNowMs: number(entry?.perfNowMs, Number.NaN) }))
    .filter((item) => item.entry?.kind === 'marker' && item.entry?.phenomenon === 'audible-signal-dropout' && Number.isFinite(item.perfNowMs));

  return markers.map((marker) => {
    let before = null;
    let after = null;
    for (const snapshot of snapshots) {
      if (snapshot.perfNowMs <= marker.perfNowMs) before = snapshot;
      if (snapshot.perfNowMs >= marker.perfNowMs) { after = snapshot; break; }
    }

    const beforeGapMs = before ? marker.perfNowMs - before.perfNowMs : null;
    const afterGapMs = after ? after.perfNowMs - marker.perfNowMs : null;
    const correlationWindowValid = beforeGapMs !== null && afterGapMs !== null
      && beforeGapMs <= DROPOUT_CORRELATION_MAX_GAP_MS
      && afterGapMs <= DROPOUT_CORRELATION_MAX_GAP_MS;

    const beforePost = before?.entry?.postMasterOutput ?? null;
    const afterPost = after?.entry?.postMasterOutput ?? null;
    const beforeDrop = beforePost ? number(beforePost?.droppedFrames, Number.NaN) : Number.NaN;
    const afterDrop = afterPost ? number(afterPost?.droppedFrames, Number.NaN) : Number.NaN;
    const beforeGeneration = beforePost ? number(beforePost?.generation, Number.NaN) : Number.NaN;
    const afterGeneration = afterPost ? number(afterPost?.generation, Number.NaN) : Number.NaN;
    const sameGeneration = Number.isFinite(beforeGeneration)
      && beforeGeneration > 0
      && beforeGeneration === afterGeneration;
    const nativeOwnedAtBothSnapshots = beforePost?.enabled === true
      && afterPost?.enabled === true
      && beforePost?.state === 'native-owned'
      && afterPost?.state === 'native-owned';
    const postMasterCounterMonotonic = Number.isFinite(beforeDrop)
      && Number.isFinite(afterDrop)
      && afterDrop >= beforeDrop;
    const postMasterComparable = correlationWindowValid
      && sameGeneration
      && nativeOwnedAtBothSnapshots
      && postMasterCounterMonotonic;
    const dropDelta = postMasterComparable ? afterDrop - beforeDrop : null;

    const beforeStress = before?.entry?.audioTraffic?.stressComparison ?? null;
    const afterStress = after?.entry?.audioTraffic?.stressComparison ?? null;
    const max16 = correlationWindowValid
      ? Math.max(number(beforeStress?.maxEventsPer16Ms), number(afterStress?.maxEventsPer16Ms))
      : null;
    const max50 = correlationWindowValid
      ? Math.max(number(beforeStress?.maxEventsPer50Ms), number(afterStress?.maxEventsPer50Ms))
      : null;

    return {
      sourceFile,
      markerIndex: marker.index,
      wallClockIso: string(marker.entry?.wallClockIso),
      perfNowMs: marker.perfNowMs,
      handledPerfNowMs: Number.isFinite(number(marker.entry?.handledPerfNowMs, Number.NaN))
        ? number(marker.entry?.handledPerfNowMs, Number.NaN) : null,
      inputQueueDelayMs: Number.isFinite(number(marker.entry?.inputQueueDelayMs, Number.NaN))
        ? number(marker.entry?.inputQueueDelayMs, Number.NaN) : null,
      phenomenon: marker.entry.phenomenon,
      beforeSnapshotIndex: before?.index ?? null,
      afterSnapshotIndex: after?.index ?? null,
      beforeGapMs: beforeGapMs === null ? null : Math.round(beforeGapMs),
      afterGapMs: afterGapMs === null ? null : Math.round(afterGapMs),
      correlationMaxGapMs: DROPOUT_CORRELATION_MAX_GAP_MS,
      correlationWindowValid,
      postMasterStateBefore: string(beforePost?.state),
      postMasterStateAfter: string(afterPost?.state),
      postMasterGenerationBefore: Number.isFinite(beforeGeneration) ? beforeGeneration : null,
      postMasterGenerationAfter: Number.isFinite(afterGeneration) ? afterGeneration : null,
      postMasterSameGeneration: sameGeneration,
      postMasterNativeOwnedAtBothSnapshots: nativeOwnedAtBothSnapshots,
      postMasterCounterMonotonic,
      postMasterComparable,
      postMasterDroppedFramesBefore: Number.isFinite(beforeDrop) ? beforeDrop : null,
      postMasterDroppedFramesAfter: Number.isFinite(afterDrop) ? afterDrop : null,
      postMasterDroppedFrameDelta: dropDelta,
      eventPressureMax16AroundMarker: max16,
      eventPressureMax50AroundMarker: max50,
      eventPressureEvidenceScope: correlationWindowValid
        ? string(before?.entry?.audioTraffic?.burstWindows?.evidenceScope, string(after?.entry?.audioTraffic?.burstWindows?.evidenceScope))
        : null,
      stressEvidenceScope: correlationWindowValid
        ? string(beforeStress?.evidenceScope, string(afterStress?.evidenceScope))
        : null,
      note: 'Zeitliche Korrelation um einen expliziten Signalausfall-Marker; keine Ursachenbehauptung. Post-Master-Deltas gelten nur innerhalb des Zeitfensters, bei gleicher Generation, nativem Output-Owner und monotonem Zaehler.',
    };
  });
}

function summarizeRows(rows) {
  const byEngine = new Map();
  for (const row of rows) {
    const engine = string(row.stress.rootFollowVoiceEngineMode, 'unknown-engine');
    const scenario = string(row.stress.scenarioId, string(row?.sourceMetadata?.burstStressScenarioId, 'manual-unlabeled'));
    const browser = string(row.stress?.browserProfile?.browserId, string(row?.sourceMetadata?.burstStressBrowserProfile?.browserId, 'unknown-browser'));
    const groupKey = `${browser}::${scenario}::${engine}`;
    const item = byEngine.get(groupKey) ?? {
      groupKey,
      browser,
      scenario,
      engine,
      samples: 0,
      maxRisk: 0,
      maxEvents16: 0,
      maxEvents50: 0,
      maxRootFollow16: 0,
      maxParticle16: 0,
      maxWaveStarter16: 0,
      primaryMuteEvents: 0,
      directPilotPostedEvents: 0,
      granularAcceptedWindows: 0,
      maxBufferCopiedBytes: 0,
      maxRobustnessScore: 0,
      minRobustnessScore: null,
      maxMusicalPreservationScore: 0,
      minRestrictionCostScore: null,
      maxRestrictionCostScore: 0,
      rejectsPerSecondProxyMax: 0,
      smoothingBeforeDropProxyMax: 0,
      browserOptimizedReadout: {},
      pilotHealth: {},
      dominantSubsystem: {},
    };
    item.samples += 1;
    item.maxRisk = Math.max(item.maxRisk, number(row.stress.burstRiskScore));
    item.maxEvents16 = Math.max(item.maxEvents16, number(row.stress.maxEventsPer16Ms));
    item.maxEvents50 = Math.max(item.maxEvents50, number(row.stress.maxEventsPer50Ms));
    item.maxRootFollow16 = Math.max(item.maxRootFollow16, number(row.stress.maxRootFollowEventsPer16Ms));
    item.maxParticle16 = Math.max(item.maxParticle16, number(row.stress.maxParticleEventsPer16Ms));
    item.maxWaveStarter16 = Math.max(item.maxWaveStarter16, number(row.stress.maxWaveStarterEventsPer16Ms));
    item.primaryMuteEvents += number(row.stress.primaryCandidateMuteEvents);
    item.directPilotPostedEvents += number(row.stress.directPilotPostedEvents);
    item.granularAcceptedWindows += number(row.stress.granularAcceptedWindows);
    item.maxBufferCopiedBytes = Math.max(item.maxBufferCopiedBytes, number(row.stress.bufferCopiedBytes));
    item.maxRobustnessScore = Math.max(item.maxRobustnessScore, number(row.stress.robustnessScore));
    const robustness = number(row.stress.robustnessScore, 0);
    item.minRobustnessScore = item.minRobustnessScore === null ? robustness : Math.min(item.minRobustnessScore, robustness);
    item.maxMusicalPreservationScore = Math.max(item.maxMusicalPreservationScore, number(row.stress.musicalPreservationScore));
    const restrictionCost = number(row.stress.restrictionCostScore, 0);
    item.minRestrictionCostScore = item.minRestrictionCostScore === null ? restrictionCost : Math.min(item.minRestrictionCostScore, restrictionCost);
    item.maxRestrictionCostScore = Math.max(item.maxRestrictionCostScore, restrictionCost);
    item.rejectsPerSecondProxyMax = Math.max(item.rejectsPerSecondProxyMax, number(row.stress.rejectsPerSecondProxy));
    item.smoothingBeforeDropProxyMax = Math.max(item.smoothingBeforeDropProxyMax, number(row.stress.smoothingBeforeDropProxy));
    const readout = string(row.stress.browserOptimizedReadout, 'unknown');
    item.browserOptimizedReadout[readout] = (item.browserOptimizedReadout[readout] ?? 0) + 1;
    const health = string(row.stress.workletPilotHealth, string(row.stress.workletStatus, 'unknown'));
    item.pilotHealth[health] = (item.pilotHealth[health] ?? 0) + 1;
    const subsystem = string(row.stress.dominantSubsystem, 'none');
    item.dominantSubsystem[subsystem] = (item.dominantSubsystem[subsystem] ?? 0) + 1;
    byEngine.set(groupKey, item);
  }
  return [...byEngine.values()].sort((a, b) => b.maxRisk - a.maxRisk || b.maxMusicalPreservationScore - a.maxMusicalPreservationScore || b.samples - a.samples);
}

if (!inputPaths.length) {
  console.log(JSON.stringify({
    tool: 'analyze-xensonar-burst-log',
    usage: 'npm run xensonar:analyze-burst-log -- xensonar-burst-log-*.json',
    note: 'Analysiert exportierte Xensonar-Forensik-Logs: Runtime-Druck wird nach Browser/Szenario/Engine gruppiert; explizite Signalausfall-Marker werden separat mit nahen Snapshots korreliert. Post-Master-Deltas erfordern gleiche Generation und ein gueltiges Zeitfenster; Korrelation ist keine Ursache.',
  }, null, 2));
  process.exit(0);
}

const rows = [];
const dropoutMarkers = [];
for (const inputPath of inputPaths) {
  const resolved = path.resolve(inputPath);
  const payload = readJson(resolved);
  const sourceFile = path.basename(inputPath);
  rows.push(...collectStressRows(payload, sourceFile));
  dropoutMarkers.push(...collectDropoutMarkerRows(payload, sourceFile));
}

const output = {
  tool: 'analyze-xensonar-burst-log',
  analyzedAtIso: new Date().toISOString(),
  fileCount: inputPaths.length,
  stressRowCount: rows.length,
  explicitDropoutMarkerCount: dropoutMarkers.length,
  dropoutMarkers: dropoutMarkers.slice(-80),
  byEngine: summarizeRows(rows),
  rows: rows.slice(-80).map((row) => ({
    sourceFile: row.sourceFile,
    source: row.source,
    browser: string(row.stress?.browserProfile?.browserId, string(row?.sourceMetadata?.burstStressBrowserProfile?.browserId, 'unknown-browser')),
    scenario: string(row.stress.scenarioId, string(row?.sourceMetadata?.burstStressScenarioId, 'manual-unlabeled')),
    engine: string(row.stress.rootFollowVoiceEngineMode, 'unknown-engine'),
    risk: number(row.stress.burstRiskScore),
    robustness: number(row.stress.robustnessScore),
    preservation: number(row.stress.musicalPreservationScore),
    restriction: number(row.stress.restrictionCostScore),
    browserReadout: string(row.stress.browserOptimizedReadout, 'unknown'),
    max16: number(row.stress.maxEventsPer16Ms),
    root16: number(row.stress.maxRootFollowEventsPer16Ms),
    particle16: number(row.stress.maxParticleEventsPer16Ms),
    wave16: number(row.stress.maxWaveStarterEventsPer16Ms),
    pilotHealth: string(row.stress.workletPilotHealth, string(row.stress.workletStatus, 'unknown')),
    primaryMuteEvents: number(row.stress.primaryCandidateMuteEvents),
    bufferCopiedBytes: number(row.stress.bufferCopiedBytes),
  })),
};

console.log(JSON.stringify(output, null, 2));
