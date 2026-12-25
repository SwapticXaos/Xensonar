import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';

const root = process.cwd();

async function loadBundled(entry, options = {}) {
  const out = await build({
    entryPoints: [path.resolve(root, entry)],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    ...options,
  });
  const module = { exports: {} };
  new Function('module', 'exports', out.outputFiles[0].text)(module, module.exports);
  return module.exports;
}

// Existing pressure calls must become more truthful without adding another
// instrumentation call at the grain site. The legacy aggregate remains intact
// because current pressure calibration consumes it.
let nowMs = 300;
const originalPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => nowMs } });
try {
  const pressure = await loadBundled('src/core/audio/audioPressureMap.ts');
  pressure.resetAudioPressureWitness();
  pressure.recordAudioPressureCount('root-follow-material-grain', 'buffer-source-start', 40);
  pressure.recordAudioPressureCount('root-follow-material-grain', 'gain-node-create', 40);
  pressure.recordAudioPressureCount('root-follow-material-grain', 'late-grain-dropped', 2);
  const timeline = pressure.snapshotAudioPressureCouplingTimeline(60_000);
  const point = timeline.points.find((p) => p.startMs === 250);
  assert(point, 'expected material pressure bucket');
  assert.equal(point.rootFollowMaterialGrainsPerSecond, 328, 'legacy aggregate must stay byte-for-byte semantically compatible with pressure calibration');
  assert.equal(point.rootFollowMaterialBufferSourcesStartedPerSecond, 160, 'true material grain starts should come from existing BufferSource events');
  assert.equal(point.rootFollowMaterialGainNodesCreatedPerSecond, 160, 'material GainNode creation should be separated from grain starts');
  assert.equal(point.rootFollowMaterialNodeOperationsPerSecond, 320, 'material node operations should be explicit rather than mislabeled as grains');
  assert.equal(point.rootFollowMaterialLateGrainsDroppedPerSecond, 8, 'late drops should remain separately visible');
  assert.equal(typeof pressure.resolveRootFollowMaterialPressureBiasFromSnapshot, 'function', 'missing RFL-specific self-pressure resolver');
  nowMs = 550;
  pressure.recordAudioPressureCount('root-follow-material-grain', 'buffer-source-start', 150);
  pressure.recordAudioPressureCount('root-follow-material-grain', 'gain-node-create', 150);
  const overloadPoint = pressure.snapshotAudioPressureCouplingTimeline(60_000).points.find((p) => p.startMs === 500);
  assert(overloadPoint, 'expected overload material pressure bucket');
  const rflBias = pressure.resolveRootFollowMaterialPressureBiasFromSnapshot(overloadPoint);
  assert(rflBias > pressure.resolveAudioPressureBiasFromSnapshot(overloadPoint).pressureBias, 'RFL must see its own high material spawn rate more strongly than unrelated transient consumers');
  assert(rflBias > 0.9, '600 real material grain starts/s must remain an emergency-level RFL self-pressure signal after keyboard pressure disappears');
} finally {
  if (originalPerformance) Object.defineProperty(globalThis, 'performance', originalPerformance);
  else delete globalThis.performance;
}

// Recovery hold: a real overload must not rebound to full material density the
// instant transient/keyboard pressure vanishes. This is scalar session state,
// not a queue and not a new timer.
const crisis = await loadBundled('src/features/xensonar/rootFollow/rootFollowCrisisRenderPolicy.ts');
assert.equal(typeof crisis.resolveRootFollowRecoveryPressure, 'function', 'missing bounded RFL recovery hold');
const recoveryState = { holdUntilSec: 0, heldPressure: 0 };
assert.equal(crisis.resolveRootFollowRecoveryPressure({ pressureBias: 1, currentTimeSec: 10, state: recoveryState }), 1);
const heldHalfSecondLater = crisis.resolveRootFollowRecoveryPressure({ pressureBias: 0.08, currentTimeSec: 10.5, state: recoveryState });
assert(heldHalfSecondLater > 0.54, 'RFL pressure must remain in the density-reduction region during immediate post-overload recovery');
const released = crisis.resolveRootFollowRecoveryPressure({ pressureBias: 0.08, currentTimeSec: 11.6, state: recoveryState });
assert.equal(released, 0.08, 'recovery hold must expire by itself; it is not a sticky degraded mode');

// Raw Resident diagnostics are event-driven: identical fallback state must not
// generate a per-window stream, while a changed reason must be retained.
const resident = await loadBundled('src/features/xensonar/rootFollow/rawResident/rawResidentBridge.ts', {
  define: { 'import.meta.env.VITE_XENSONAR_RAW_RESIDENT_DEFAULT': '"1"' },
});
assert.equal(typeof resident.readRawResidentDiagnosticSnapshot, 'function', 'missing cold Raw Resident diagnostic snapshot');
const refs = { tokenRef: { current: 1 } };
const buffer = { length: 48000, numberOfChannels: 1, sampleRate: 48000 };
const ctxNoWorklet = { sampleRate: 48000, audioWorklet: null };
const destination = {};
const program = {
  mode: 'base', transportAnchorSec: 0, desiredLoopDurationSec: 1, loopStartSec: 0, loopEndSec: 1,
  stepSec: 0.04, windowSec: 0.07, rawTargetHz: 220, entryRootHz: null, sessionAnchorHz: null,
  smoothedRootHz: null,
  tuning: { grainWindowScale: 1, grainSpacingScale: 1, jitterScale: 0, sourceDurationScale: 1, maxGrains: 8,
    microCutSafety: false, microCutSearchRadiusMs: 0, sourceStartGuardMs: 0, grainTimeDitherMs: 0, grainSourceDitherMs: 0 },
};
const baseArgs = { ctx: ctxNoWorklet, refs, buffer, entryId: 'test', destination, program, firstWindowSec: 1 };
await resident.tryRawResident({ ...baseArgs, eligible: false });
await resident.tryRawResident({ ...baseArgs, eligible: false });
let diag = resident.readRawResidentDiagnosticSnapshot();
assert.equal(diag.lastAttemptReason, 'not-eligible');
assert.equal(diag.events.filter((e) => e.kind === 'attempt').length, 1, 'same fallback reason must not create a polling-like event stream');
await resident.tryRawResident({ ...baseArgs, eligible: true });
diag = resident.readRawResidentDiagnosticSnapshot();
assert.equal(diag.lastAttemptReason, 'audio-worklet-unavailable');
assert.equal(diag.events.filter((e) => e.kind === 'attempt').length, 2, 'changed fallback reason should be retained once');
assert.equal(diag.bankBudget.bytes, 0);
assert.equal(diag.candidateEnabled, true);

console.log(JSON.stringify({ pass: true, scope: 'passive material-load truth + event-driven Raw Resident ownership/fallback evidence + bounded RFL post-overload recovery' }, null, 2));
