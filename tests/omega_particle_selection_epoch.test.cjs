'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { readEntrophonBackend } = require('./helpers/load_section.cjs');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const WORKSPACE_SRC = fs.readFileSync(
  path.join(ROOT, 'src/rhythm/04_workspace_and_transport.js'),
  'utf8',
);
const ROOM_SHELL_SRC = fs.readFileSync(
  path.join(ROOT, 'src/app/forge/01_room_shell.js'),
  'utf8',
);
const VOICE_LEASE_SRC = fs.readFileSync(
  path.join(ROOT, 'src/audio/lifecycle/00_voice_lease.js'),
  'utf8',
);
const BACKEND_SRC = readEntrophonBackend();
const GUARD_JS = compileOne(path.join(ROOT, 'src/ts/runtime/asyncSampleOwnership.ts'));

function sliceBetween(src, startRe, endRe, label) {
  const sm = src.match(startRe);
  assert(sm, `start marker not found for ${label}: ${startRe}`);
  const tail = src.slice(sm.index + sm[0].length);
  const em = tail.match(endRe);
  assert(em, `end marker not found for ${label}: ${endRe}`);
  return src.slice(sm.index, sm.index + sm[0].length + em.index);
}

function mountLiveParamsController(initialPreset = 'sample:A') {
  const controllerExpr = sliceBetween(
    WORKSPACE_SRC,
    /\$2e\s*=\s*\(\)\s*=>\s*\{/,
    /,\s*\n\s*ax\s*=/,
    '$2e controller in src/rhythm/04_workspace_and_transport.js',
  );
  const effects = [];
  let publishedState = null;
  let publishCount = 0;
  let rackPatches = 0;
  let bassNotifications = 0;
  const P = {
    useRef(init) {
      return { current: init };
    },
    useState(init) {
      publishedState = init;
      return [
        publishedState,
        (next) => {
          publishedState = typeof next === 'function' ? next(publishedState) : next;
        },
      ];
    },
    useEffect(fn) {
      effects.push(fn);
    },
    useCallback(fn) {
      return fn;
    },
  };
  const scope = {
    Object,
    Array,
    Number,
    String,
    Boolean,
    P,
    QJ: {},
    pj: () => ({}),
    u2e: () => ({
      particlePreset: initialPreset,
      particleVolume: 0.5,
      gridBase: 220,
      particleSampleProfileMode: 'current_db_v2',
    }),
    d2e: (_cur, patch) => ({ ...patch }),
    __xenDronePersist: { load: () => ({}) },
    __f350RestoreRhythm: (x) => x,
    __f350PersistRhythm: () => {},
    __f48RackDefaults: {},
    __f48PatchRack: () => {
      rackPatches += 1;
    },
    __xenBassParamsNotify: () => {
      bassNotifications += 1;
    },
    __xenNParamsPublish: (ref, setState) => {
      publishCount += 1;
      setState({ ...ref.current });
    },
    Q2e: () => ({}),
    K2e: () => {},
    nZ: () => {},
    EL: 'xensonar.test.profile',
    tR: 'xensonar.test.rfl',
    window: { localStorage: { setItem() {}, getItem: () => null } },
  };
  vm.createContext(scope);
  vm.runInContext(`const ${controllerExpr};\nthis.controller = $2e();`, scope);
  return {
    controller: scope.controller,
    getState: () => publishedState,
    getCounts: () => ({ publishCount, rackPatches, bassNotifications, effects: effects.length }),
    getGeneration: () => scope.controller.nexusParamsRef.current.__xenParticleSourceRevision ?? 0,
  };
}

function buildBackendRuntime({ disableGenerationGuard = false } = {}) {
  assert.match(BACKEND_SRC, /isAsyncSampleOwned:\s*__xenAsyncSampleOwned\b/);
  assert.match(
    ROOM_SHELL_SRC,
    /getParticleSourceGeneration:\s*\(\)\s*=>\s*Tt\.current\.__xenParticleSourceRevision\s*\?\?\s*0/,
    'room shell must expose __xenParticleSourceRevision via getParticleSourceGeneration',
  );

  const guardBinding = disableGenerationGuard
    ? `const __xenAsyncSampleOwned = (input) => __XenTs_asyncSampleOwnership.isAsyncSampleOwned({
         ...input,
         sourceFenceGeneration: undefined,
         getLiveParticleSourceGeneration: undefined,
       });`
    : 'const __xenAsyncSampleOwned = __XenTs_asyncSampleOwnership.isAsyncSampleOwned;';

  const code = [
    GUARD_JS,
    guardBinding,
    sliceBetween(BACKEND_SRC, /async\s+function\s+Pwe\s*\(/, /const\s+Iwe\s*=/, 'Pwe'),
    sliceBetween(BACKEND_SRC, /async\s+function\s+Gwe\s*\(/, /function\s+Hwe\s*\(/, 'Gwe'),
    sliceBetween(BACKEND_SRC, /function\s+Wwe\s*\(/, /function\s+qwe\s*\(/, 'Wwe'),
    sliceBetween(BACKEND_SRC, /function\s+qwe\s*\(/, /function\s+Qwe\s*\(/, 'qwe'),
    'this.runtime = { Pwe, Gwe, Wwe, qwe, __xenAsyncSampleOwned };',
  ].join('\n');

  const pendingDecodes = [];
  let acquireCount = 0;
  let lateCount = 0;
  const ctx = { state: 'running', currentTime: 4 };

  const scope = {
    Number,
    Math,
    Array,
    Map,
    Set,
    WeakMap,
    Object,
    Promise,
    Float32Array,
    PARTICLE_REFERENCE_VOLUME: 0.6,
    MS: () => 1000,
    TF: (req) =>
      new Promise((resolve) => {
        pendingDecodes.push({ req, resolve });
      }),
    FF: () => ({ fresh: true }),
    ea: () => {
      lateCount += 1;
    },
    Ws: (v, a, b) => Math.max(a, Math.min(b, v)),
    y9: () => ({ anchorHz: 220 }),
    vg: () => ({ targetDurationSec: 0.25 }),
    _1: (v, a, b) => Math.max(a, Math.min(b, v)),
    gwe() {},
    vwe: (_s, t) => ({ allowed: true, volume: t.volume }),
    Rwe() {},
    Cwe: () => [],
    xwe: (_state, evt) => ({
      synthPresetId: 'legacy',
      axes: {},
      synthTonePlan: { sitarBias: 0, psyBias: 0, mainTones: [] },
      playbackRoute: {
        kind: 'sample',
        sampleId: evt.sampleId || 's-A',
        elasticPitchStable: evt.elasticPitchStable === true,
      },
    }),
    cwe: (_state, req) => ({
      dispatchRequest: {
        sourceKind: req.sourceKind || 'particle',
        freq: req.freq,
        rootFreq: req.rootFreq ?? 220,
        volume: req.volume,
        when: req.when ?? 4,
        requestedAtMs: 1000,
        axes: {},
        transientPlan: {},
        synthTonePlan: req.tonePlanning.synthTonePlan,
        presetRoute: req.tonePlanning.playbackRoute,
      },
      bodyVoiceBudget: 1,
      transientPlan: { intensity: 0 },
      sampleProfileMode: req.sampleProfileMode,
    }),
    NF: () => {
      acquireCount += 1;
      return null;
    },
    bwe() {},
    wwe: (ports) => ({ ...ports }),
    sk() {},
    Swe: () => '',
    __XenAudioProbe: undefined,
    window: { clearTimeout() {}, setTimeout: () => 1 },
  };
  scope.__XenSynthRegistry = { getCapabilities: () => null, isDirectProvider: () => false };
  vm.createContext(scope);
  vm.runInContext(require('./helpers/direct_synth_adapter.cjs').DIRECT_SYNTH_ADAPTER, scope);
  vm.runInContext(VOICE_LEASE_SRC, scope);
  vm.runInContext(code, scope);

  return {
    ctx,
    runtime: scope.runtime,
    pendingDecodes,
    getStats: () => ({ acquireCount, lateCount }),
    resetAcquireCount: () => {
      acquireCount = 0;
    },
  };
}

async function runAbaStaleDecodeScenario({ disableGenerationGuard = false } = {}) {
  const { controller, getGeneration } = mountLiveParamsController('sample:A');
  const { ctx, runtime, pendingDecodes, getStats } = buildBackendRuntime({
    disableGenerationGuard,
  });

  const pcm = { buffer: { duration: 0.5 }, baseHz: 220, playbackDurationSec: 0.25 };
  const liveState = () => ({
    ctx,
    particlePreset: controller.nexusParamsRef.current.particlePreset,
    particleSourceGeneration: getGeneration(),
    guardState: {},
    fx: {},
    getAuxTargets: () => ({}),
    getMainOutput: () => ({}),
    getLiveContext: () => ctx,
    getLiveParticlePreset: () => controller.nexusParamsRef.current.particlePreset,
    getLiveParticleSourceGeneration: getGeneration,
    beginTransientEvent() {},
    transientRuntime: {},
    recordAudioPressureCount() {},
    playScheduledTone() {},
    playNoiseAccent() {},
    triggerBodyExciter() {},
  });

  // 1. Trigger a particle sample hit while preset A (generation 0) is active; decode stays pending.
  const dispatchA0 = runtime.qwe(liveState(), {
    sourceKind: 'particle',
    presetOverride: 'sample:A',
    sampleId: 'sample-A-pcm',
    freq: 220,
    volume: 0.5,
  });
  assert.equal(dispatchA0.dispatched, true);
  assert.equal(pendingDecodes.length, 1, 'first A hit must start an async decode');
  const staleDecodeA0 = pendingDecodes.shift();

  // 2. Switch A -> B -> A before the first decode finishes.
  controller.updateNParams({ particlePreset: 'sample:B' });
  assert.equal(getGeneration(), 1, 'A -> B must bump particle selection generation');
  controller.updateNParams({ particlePreset: 'sample:A' });
  assert.equal(getGeneration(), 2, 'B -> A must bump particle selection generation again');
  assert.equal(
    controller.nexusParamsRef.current.particlePreset,
    'sample:A',
    'live preset string matches original A again after A -> B -> A',
  );

  // 3. Resolve the stale generation-0 decode AFTER returning to A (generation 2).
  staleDecodeA0.resolve(pcm);
  await new Promise((r) => setImmediate(r));

  assert.equal(
    getStats().acquireCount,
    0,
    'stale generation-0 decode resolved after A -> B -> A must never acquire a voice',
  );
  assert.equal(
    getStats().lateCount,
    0,
    'superseded A -> B -> A decode must not be miscounted as a late underrun',
  );

  // 4. A fresh hit at generation 2 (current A) must still pass ownership and reach voice admission.
  const dispatchA2 = runtime.qwe(liveState(), {
    sourceKind: 'particle',
    presetOverride: 'sample:A',
    sampleId: 'sample-A-pcm',
    freq: 220,
    volume: 0.5,
  });
  assert.equal(dispatchA2.dispatched, true);
  assert.equal(pendingDecodes.length, 1, 'new A hit at generation 2 must start a fresh decode');
  pendingDecodes.shift().resolve(pcm);
  await new Promise((r) => setImmediate(r));

  assert.equal(
    getStats().acquireCount,
    1,
    'current generation-2 decode for A must reach ordinary voice admission',
  );
}

test('current $2e controller increments non-enumerable __xenParticleSourceRevision on A -> B -> A only when particlePreset changes', () => {
  const { controller, getGeneration } = mountLiveParamsController('sample:A');

  assert.equal(getGeneration(), 0);
  controller.updateNParams({ particleVolume: 0.8 });
  assert.equal(getGeneration(), 0, 'unrelated parameter edits must not bump selection epoch');

  controller.updateNParams({ particlePreset: 'sample:A' });
  assert.equal(getGeneration(), 0, 're-selecting the already active preset must not bump epoch');

  controller.updateNParams({ particlePreset: 'sample:B' });
  assert.equal(getGeneration(), 1, 'A -> B increments selection epoch');

  controller.updateNParams({ particlePreset: 'sample:A' });
  assert.equal(getGeneration(), 2, 'B -> A increments selection epoch again');

  assert.equal(
    Object.keys(controller.nexusParamsRef.current).includes('__xenParticleSourceRevision'),
    false,
    '__xenParticleSourceRevision must remain non-enumerable so serialized UI/rhythm state stays clean',
  );
});

test('real controller + backend + TS guard drop stale PCM decode resolved after A -> B -> A while admitting current generation', async () => {
  await runAbaStaleDecodeScenario({ disableGenerationGuard: false });
});

test('elastic async sample path (Gwe) also drops stale decode resolved after A -> B -> A', async () => {
  const { controller, getGeneration } = mountLiveParamsController('sample:A');
  const { ctx, runtime, pendingDecodes, getStats } = buildBackendRuntime();
  const pcm = { buffer: { duration: 0.5 }, baseHz: 220, playbackDurationSec: 0.25 };

  const pendingElastic = runtime.Gwe({
    ctx,
    sampleId: 'sample-A-elastic',
    targetHz: 220,
    rootFreq: 220,
    volume: 0.5,
    requestedAtMs: 1000,
    output: {},
    auxTargets: [],
    startTime: 4,
    elasticPitchStable: true,
    sourceFenceId: 'sample:A',
    sourceFenceGeneration: getGeneration(),
    getLiveContext: () => ctx,
    getLiveParticlePreset: () => controller.nexusParamsRef.current.particlePreset,
    getLiveParticleSourceGeneration: getGeneration,
    acquireVoice: () => {
      throw new Error('acquireVoice must never be called for stale A -> B -> A elastic decode');
    },
  });

  controller.updateNParams({ particlePreset: 'sample:B' });
  controller.updateNParams({ particlePreset: 'sample:A' });
  assert.equal(getGeneration(), 2);

  assert.equal(pendingDecodes.length, 1);
  pendingDecodes.shift().resolve(pcm);
  assert.equal(await pendingElastic, false, 'stale A -> B -> A elastic decode must return false');
  assert.equal(getStats().lateCount, 0);
});

test('negative control: intentionally disabling the generation check makes the A -> B -> A stale-decode test fail', async () => {
  await assert.rejects(
    () => runAbaStaleDecodeScenario({ disableGenerationGuard: true }),
    /stale generation-0 decode resolved after A -> B -> A must never acquire a voice/,
    'disabling the generation check must cause the A -> B -> A test to fail',
  );
});
