'use strict';

/**
 * TS-MOD-49 Verification: Reversible Capability Registry, Runtime Environment Probe &
 *                         Empirical Architectural Binding Audit (`tools/binding_audit.cjs`).
 *
 * Principle: "Maximum functional coherence, minimum premature commitment."
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const { auditBindings } = require(path.join(ROOT, 'tools/binding_audit.cjs'));

function loadCapabilityBundle() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/roomBus.ts'),
    path.join(ROOT, 'src/ts/runtime/microtonalGridResolver.ts'),
    path.join(ROOT, 'src/ts/runtime/worldV1Storage.ts'),
    path.join(ROOT, 'src/ts/runtime/spectralGridRaster.ts'),
    path.join(ROOT, 'src/ts/runtime/spectralStampLibrary.ts'),
    path.join(ROOT, 'src/ts/runtime/capabilityRegistry.ts'),
  ]);
  return new Function(
    `${code}\nreturn { cap: __XenTs_capabilityRegistry, bus: __XenTs_roomBus, grid: __XenTs_microtonalGridResolver };`
  )();
}

test('TS-MOD-49: isolated capability registry is discoverable, error-contained, and reversible', () => {
  const { cap } = loadCapabilityBundle();
  const reg = cap.createCapabilityRegistry();

  assert.throws(() => reg.register({ id: 'Bad Id!', domain: 'test', summary: '', mode: 'pure', reversible: true, requirements: [], provenance: 'test', invoke: () => 1 }), /Invalid capability id/);

  const dispose = reg.register({
    id: 'experiment.double',
    domain: 'experiment',
    summary: 'Doubles a finite number.',
    mode: 'pure',
    reversible: true,
    requirements: [],
    provenance: 'test',
    invoke: (n) => {
      if (typeof n !== 'number') throw new Error('Expected number');
      return n * 2;
    },
  });

  assert.equal(reg.has('experiment.double'), true);
  assert.equal(reg.describe('experiment.double').mode, 'pure');
  assert.deepEqual(reg.invoke('experiment.double', 21), { ok: true, id: 'experiment.double', value: 42 });

  const errRes = reg.invoke('experiment.double', 'oops');
  assert.equal(errRes.ok, false);
  assert.equal(errRes.code, 'error');
  assert.match(errRes.error, /Expected number/);

  const missingRes = reg.invoke('experiment.missing');
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.code, 'not-found');

  // Reversibility: disposer cleanly unbinds without leaving residue
  dispose();
  assert.equal(reg.has('experiment.double'), false);
  assert.equal(reg.list().length, 0);
});

test('TS-MOD-49: probeRuntimeEnvironment accurately distinguishes Desktop, Sandboxed Sidepanel, and Headless hosts', () => {
  const { cap } = loadCapabilityBundle();

  // 1. Desktop host — all engines ready
  const desktop = cap.probeRuntimeEnvironment({
    isSecureContext: true,
    hasAudioContext: true,
    hasAudioWorklet: true,
    hasWorker: true,
    hasBlobUrl: true,
    hasOfflineAudio: true,
    hasIndexedDb: true,
    hasLocalStorage: true,
    hasDesktopBridge: true,
    workletLoadFailures: 0,
    workerLoadFailures: 0,
  });
  assert.equal(desktop.environment, 'desktop');
  assert.equal(desktop.engines.particles.status, 'ready');
  assert.equal(desktop.engines.drums.status, 'ready');
  assert.equal(desktop.engines.psyLab.status, 'ready');
  assert.equal(desktop.engines.nodal.status, 'ready');
  assert.equal(desktop.warnings.length, 0);

  // 2. Embedded Sandbox / Sidepanel where AudioWorklet API exists but addModule fails at runtime
  const sandbox = cap.probeRuntimeEnvironment({
    isSecureContext: true,
    hasAudioContext: true,
    hasAudioWorklet: true,
    hasWorker: true,
    hasBlobUrl: true,
    hasOfflineAudio: true,
    hasIndexedDb: false,
    hasLocalStorage: false,
    hasDesktopBridge: false,
    workletLoadFailures: 2,
    lastWorkletError: 'SecurityError: Failed to load worklet module',
    workerLoadFailures: 0,
  });
  assert.equal(sandbox.environment, 'sandboxed-browser');
  assert.equal(sandbox.engines.particles.status, 'ready');
  assert.equal(sandbox.engines.drums.status, 'fallback');
  assert.equal(sandbox.engines.classicSynth.status, 'fallback');
  assert.equal(sandbox.engines.psyLab.status, 'blocked');
  assert.equal(sandbox.engines.nodal.status, 'blocked');
  assert.ok(sandbox.warnings.length >= 1);
  assert.match(sandbox.warnings[0], /Barber Spiral/);
  assert.match(sandbox.warnings[0], /troodle/);

  // 3. Headless Node environment
  const headless = cap.probeRuntimeEnvironment({
    isSecureContext: null,
    hasAudioContext: false,
    hasAudioWorklet: false,
    hasWorker: false,
    hasBlobUrl: false,
    hasOfflineAudio: false,
    hasIndexedDb: false,
    hasLocalStorage: false,
    hasDesktopBridge: false,
  });
  assert.equal(headless.environment, 'headless');
  assert.equal(headless.engines.particles.status, 'blocked');
  assert.equal(headless.engines.songStructure.status, 'fallback');
});

test('TS-MOD-49: default capability registry invokes unbound tuning, worlds, forge stamps, and room handoff', () => {
  const { cap, bus, grid } = loadCapabilityBundle();
  const roomBus = bus.createRoomBus();
  const delivered = [];
  roomBus.consume('forge.open', (detail) => {
    delivered.push(detail);
    return true;
  });

  const reg = cap.createDefaultCapabilityRegistry({
    readRuntimeProbe: () => ({ hasAudioContext: true, hasAudioWorklet: true, hasWorker: true, hasBlobUrl: true, hasLocalStorage: true, isSecureContext: true }),
    getRoomBus: () => roomBus,
  });

  const snap = reg.snapshot();
  assert.equal(snap.count, 6);
  assert.deepEqual(snap.domains, ['forge', 'rooms', 'runtime', 'tuning', 'worlds']);

  // Tuning step (muted = explicit silence)
  const stepRes = reg.invoke('tuning.resolveStep', {
    baseFreq: 220,
    spec: { mode: 'ji', ratios: grid.CANONICAL_JI_RATIOS },
    degreeIndex: 6,
    periodIndex: -1,
    mutedSteps: [6],
    range: grid.computeGridFrequencyRange(220),
  });
  assert.equal(stepRes.ok, true);
  assert.equal(stepRes.value.audible, false);
  assert.equal(stepRes.value.reason, 'muted');

  // Tuning grid
  const gridRes = reg.invoke('tuning.buildGrid', {
    baseFreq: 220,
    spec: grid.buildEqualDivisionTuningSpec(12, 2),
  });
  assert.equal(gridRes.ok, true);
  assert.ok(gridRes.value.visibleHz.length >= 12);
  assert.ok(gridRes.value.keyboardHz.length >= 12);

  // Worlds export v1
  const worldRes = reg.invoke('worlds.buildExportV1', {
    world: {
      id: 'w-cap-test',
      label: 'Capability Test World',
      description: 'Pure unbound world export check.',
      baseFreq: 220,
      gridTuning: 'ji',
      quantizeOn: true,
      quantizeBpm: 96,
      quantizeSubdivision: '16',
      tags: ['test'],
      profile: { intensity: 'balanced' },
    },
    exportedAt: '2026-12-26T00:00:00.000Z',
  });
  assert.equal(worldRes.ok, true);
  assert.equal(worldRes.value.exportV1.version, 1);
  assert.match(worldRes.value.summary, /220\.00 Hz/);

  // Procedural Forge stamps (zero Float32Array allocation, zero UI)
  const stampsRes = reg.invoke('forge.listProceduralStamps');
  assert.equal(stampsRes.ok, true);
  assert.ok(stampsRes.value.length >= 20);
  assert.ok(typeof stampsRes.value[0].id === 'string' && typeof stampsRes.value[0].opCount === 'number');

  // Room handoff via RoomBus
  const handoffRes = reg.invoke('room.handoff', { topic: 'forge.open', detail: { source: 'harness' } });
  assert.equal(handoffRes.ok, true);
  assert.equal(handoffRes.value.delivered, true);
  assert.deepEqual(delivered, [{ source: 'harness' }]);
});

test('TS-MOD-49: empirical binding audit reports clean ownership and built-in capability surface', () => {
  const report = auditBindings();
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.globalBindings.multiOwnerCollisions.length, 0);
  assert.equal(report.tsPurity.tsWithGlobalWrites.length, 0);
  assert.equal(report.capabilitySurface.registryPresent, true);
  assert.equal(report.capabilitySurface.builtinCapabilities.length, 6);
  assert.ok(report.capabilitySurface.builtinCapabilities.includes('runtime.probeEnvironment'));
  assert.ok(report.capabilitySurface.builtinCapabilities.includes('tuning.resolveStep'));
  assert.ok(report.capabilitySurface.builtinCapabilities.includes('forge.listProceduralStamps'));

  const hygieneSrc = fs.readFileSync(path.join(ROOT, 'src/startup/02_runtime_hygiene.js'), 'utf8');
  assert.match(hygieneSrc, /capabilities:\s*__xenGetCapabilities/);
  assert.match(hygieneSrc, /environmentReport:/);
  assert.match(hygieneSrc, /workletLoadFailures\+=1/);
});
