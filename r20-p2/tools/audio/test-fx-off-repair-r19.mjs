import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const entries = ['audioControlSchedulerTasks', 'useAppAudioDeviceRackRuntimeBoundary',
  'useAppAudioControlSchedulerRuntimeBoundary', 'waveStarterFxRouting', 'particleFxRouting', 'fxRouteActivity'];
const source = "export * from './src/core/audio/paramWriteGate';\n" + entries.map(n => `export * from './src/features/xensonar/audio/${n}';`).join('\n') +
  ['transientDriveDevice', 'myzelPostFxRouter', 'psychedelicSpiralDevice', 'schwarmdeuter/audio']
    .map(n => `export * from './src/features/resonance/${n}';`).join('\n');
const plugins = [{ name: 'hook-host-and-master-bus', setup(b) {
  b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'host' }));
  b.onResolve({ filter: /liveMasterBusRuntimeBoundary$/ }, () => ({ path: 'master', namespace: 'host' }));
  b.onLoad({ filter: /.*/, namespace: 'host' }, ({ path: p }) => ({ contents: p === 'react'
    ? `export const useRef=v=>globalThis.__fxRef ??= {current:v}; export const useEffect=fn=>{globalThis.__fxCleanup=fn();};`
    : `export const ensureFinalMixBusRuntime=ctx=>ctx.destination; export const ensureDrumMixBusRuntime=ensureFinalMixBusRuntime;
       export const getLiveMasterBusRuntime=ensureFinalMixBusRuntime; export const getLiveMasterEffectBusRuntime=ensureFinalMixBusRuntime;
       export const ensureLiveMasterRecordingDestinationRuntime=()=>null; export const ensureExternalGameRecordingCaptureBusRuntime=ensureFinalMixBusRuntime;` }));
} }];
async function compile(frozen = false) {
  const result = await build({ stdin: { contents: frozen ? source.slice(source.indexOf("export * from './src/features/resonance/")) : source, resolveDir: process.cwd() }, bundle: true,
    write: false, format: 'esm', platform: 'browser', plugins: [...plugins, ...(frozen ? [{ name: 'frozen-r18', setup(b) {
      b.onLoad({ filter: /\/(transientDriveDevice|myzelPostFxRouter|psychedelicSpiralDevice|schwarmdeuter\/audio)\.ts$/ }, ({ path: p }) => ({
        contents: fs.readFileSync('tools/audio/fixtures/r18-fx/' + (p.endsWith('schwarmdeuter/audio.ts') ? 'schwarmdeuter-audio.ts' : path.basename(p)) + '.txt', 'utf8'),
        loader: 'ts', resolveDir: path.dirname(p),
      }));
    } }] : [])] });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const m = await compile(), frozen = await compile(true);
globalThis.requestAnimationFrame = fn => { globalThis.__fxFrame = fn; return 1; };
globalThis.cancelAnimationFrame = () => {};
function context() {
  const ctx = { nodes: [], writes: [], reads: 0, curves: 0, currentTime: 1, sampleRate: 48000, state: 'running' };
  function node(kind) {
    const n = { kind, context: ctx, connections: [], values: {}, automation: [], starts: [], stops: [],
      connect(to, ...ports) { n.connections.push([to, ports]); return to; }, disconnect() { n.disconnected = true; },
      start(...v) { n.starts.push(v); }, stop(...v) { n.stops.push(v); }, fftSize: 256,
      get frequencyBinCount() { return n.fftSize / 2; },
      getByteFrequencyData(a) { ctx.reads++; a.fill(12); }, getByteTimeDomainData(a) { ctx.reads++; a.fill(128); } };
    const index = ctx.nodes.length; ctx.nodes.push(n);
    for (const key of ['gain', 'frequency', 'Q', 'detune', 'delayTime', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release']) {
      n[key] = { value: key === 'gain' ? 1 : 0 };
      for (const method of ['cancelScheduledValues', 'setValueAtTime', 'setTargetAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'])
        n[key][method] = (...v) => { const record = [index, key, method, ...v]; ctx.writes.push(record); n.automation.push(record); };
    }
    Object.defineProperty(n, 'curve', { get: () => n.values.curve, set: value => { ctx.curves++; n.values.curve = value; } });
    return n;
  }
  for (const [method, kind] of Object.entries({ createGain: 'gain', createBiquadFilter: 'filter', createWaveShaper: 'shaper',
    createDelay: 'delay', createOscillator: 'oscillator', createStereoPanner: 'pan', createDynamicsCompressor: 'compressor',
    createAnalyser: 'analyser', createChannelSplitter: 'splitter', createChannelMerger: 'merger' })) ctx[method] = () => node(kind);
  ctx.destination = node('destination'); return ctx;
}
const ref = current => ({ current });
const routeUi = () => Object.fromEntries(['drone', 'particles', 'waves', 'myzel'].map(k => [k, { enabled: k === 'particles', send: .4, wet: .3 }]));
function fixture() {
  globalThis.__fxRef = undefined;
  const ctx = context(), callbacks = {};
  const args = { audioCtx: ctx, collectiveMemoryEnabled: false, psychedelicSpiralEnabled: false,
    enterHoldPsyFxEnabled: false, schwarmEnabled: false, myzelPostFxEnabled: false, myzelPostFxParallel: .5,
    collectiveMemoryUi: routeUi(), transientDriveUi: routeUi(),
    psychedelicSpiralUi: { ...routeUi(), drive: .4, color: .5, motion: .5, feedback: .3, bloom: .4, mix: .4, stereoWidth: .7, outputGain: .9 },
    enterHoldPsyFxUi: { depth: .4, color: .5, flicker: .4, mix: .4, bassMotion: .4, outputGain: .9, waveSend: .4, bassLink: true, bassSend: .3 },
    schwarmUi: { ...routeUi(), amount: .5, interpretiveBias: .5, sensitivity: .5, memorySeconds: 2, densityBias: .5, weave: .5, material: 'glass', updateMs: 100 },
    nParamsUI: { droneDriveOn: false, particleVolume: .3 },
    liveMasterBusRuntimeRefs: {}, collectiveFxRef: ref({}), finalMixProbeRef: ref(null), finalMixAnalyserRef: ref(null),
    psychedelicSpiralRef: ref(null), transientDriveFxRef: ref(null), enterHoldPsyFxRef: ref(null), schwarmdeuterRef: ref(null),
    myzelPostFxRouterRef: ref(null), myzelPostFxConnectionsRef: ref({}), nexusRefs: ref({ agents: [] }),
    nexusParamsRef: ref({ quantizeBpm: 120 }), gameRefs: ref({ particles: [] }),
    collectiveMemoryFramesRef: ref([]), collectiveMemorySummaryRef: ref(null), collectiveMemoryWindowRef: ref(4), collectiveMemoryWindow: 4,
    myceliumSnapshotRef: ref({}), room3TimbreStateRef: ref({}), psychedelicSpiralFollow: 0,
    myzelEnabled: false, room3BodyEnabled: false, myzelPostFxGroup: 'master', myzelPostFxDepth: .5,
    droneVolume: .3, waveSoundEnabled: false, liveMasterMonitor: { main: .2, drone: .2, rhythm: .2, space: .2 },
    liveMasteringRef: ref(null), finalOutputTrimRef: ref(null), liveMasteringEnabled: false,
    preFxTapAnalyserRef: ref(null), postFxTapAnalyserRef: ref(null), monitorTapAnalyserRef: ref(null),
  };
  for (const key of ['psychedelicSpiral', 'transientDrive', 'schwarmdeuter', 'myzelPostFx'])
    args[key + 'SendsRef'] = ref(Object.fromEntries(['drone', 'particles', 'waves', 'myzel', ...(key === 'myzelPostFx' ? ['forge'] : [])].map(k => [k, null])));
  args.enterHoldPsyFxSendsRef = ref({ waves: null, bass: null });
  for (const key of ['setCollectiveMemoryMonitor', 'setPsychedelicSpiralMonitor', 'setSchwarmMonitor', 'setMyzelPostFxMonitor', 'setLiveMasterMonitor', 'setControlPerfMonitor'])
    args[key] = () => { callbacks[key] = (callbacks[key] ?? 0) + 1; };
  const rack = m.useAppAudioDeviceRackRuntimeBoundary(args); Object.assign(args, rack);
  return { ctx, args, rack, callbacks };
}
const ensureNames = ['ensureCollectiveMemoryFx', 'ensurePsychedelicSpiralDevice', 'ensureTransientDriveDevice', 'ensureEnterHoldPsyFxDevice', 'ensureSchwarmdeuterDevice', 'ensureMyzelPostFxRouter'];
const enable = args => { for (const k of ['collectiveMemoryEnabled', 'psychedelicSpiralEnabled', 'enterHoldPsyFxEnabled', 'schwarmEnabled', 'myzelPostFxEnabled']) args[k] = true; args.nParamsUI.droneDriveOn = true; };
const disable = args => { for (const k of ['collectiveMemoryEnabled', 'psychedelicSpiralEnabled', 'enterHoldPsyFxEnabled', 'schwarmEnabled', 'myzelPostFxEnabled']) args[k] = false; args.nParamsUI.droneDriveOn = false; };
const tick = (tasks, n = 1) => { for (let i = 0; i < n; i++) for (const task of tasks) task.run({ audioNow: 1, perfNow: 1000 + i * 500, dtMs: 100 }); };
function snapshot(ctx) {
  return ctx.nodes.map(n => ({ kind: n.kind, type: n.type, oversample: n.oversample,
    curve: n.curve ? Array.from(n.curve) : null, starts: n.starts, stops: n.stops, automation: n.automation,
    params: Object.fromEntries(['gain', 'frequency', 'Q', 'delayTime', 'pan', 'threshold', 'knee', 'ratio', 'attack', 'release'].map(k => [k, n[k].value])),
    connections: n.connections.map(([to, ports]) => [ctx.nodes.indexOf(to), ports]) }));
}
let cases = 0;
function test(name, fn) { fn(); cases++; console.log('PASS', name); }
test('cold OFF creates no effect nodes, curves, LFOs or sends', () => {
  const { ctx, rack, args } = fixture(), before = ctx.nodes.length;
  for (let i = 0; i < 100; i++) for (const key of ensureNames) rack[key](ctx);
  assert.equal(ctx.nodes.length, before); assert.equal(ctx.curves, 0); assert.equal(ctx.writes.length, 0);
  tick(m.createAppAudioControlSchedulerTasks(args), 100); assert.equal(ctx.reads, 0); assert.equal(ctx.writes.length, 0);
});
test('scheduler starts and audio-tap/master tasks survive absent Spiral', () => {
  const { args, ctx } = fixture(); let taps = 0;
  args.recordAudioTapSnapshot = () => taps++; args.preFxTapAnalyserRef.current = {};
  m.useAppAudioControlSchedulerRuntimeBoundary(args); assert.equal(typeof globalThis.__fxFrame, 'function');
  globalThis.__fxFrame(1000); assert.equal(taps, 1); assert.equal(ctx.nodes.length, 1); globalThis.__fxCleanup();
});
test('retained ensure callbacks observe late enable; Collective creates only enabled source', () => {
  const { ctx, args, rack } = fixture(); enable(args); m.useAppAudioDeviceRackRuntimeBoundary({ ...args });
  for (const key of ensureNames) rack[key](ctx);
  assert.deepEqual(Object.keys(args.collectiveFxRef.current), ['particles']);
  assert.ok(args.psychedelicSpiralRef.current); assert.ok(args.schwarmdeuterRef.current); assert.ok(args.myzelPostFxRouterRef.current);
  const count = ctx.nodes.length; for (const key of ensureNames) rack[key](ctx); assert.equal(ctx.nodes.length, count);
});
test('warm OFF parks once and never reads modulation, analyses, regenerates curves or rewrites parameters', () => {
  const { ctx, args, rack, callbacks } = fixture(); enable(args); for (const key of ensureNames) rack[key](ctx);
  // Seed a genuine Schwarm lastState before OFF; this was the repeated-DSP defect.
  args.schwarmdeuterRef.current.update({ time: 1, dt: .1, bounds: { width: 100, height: 100 }, particles: [] });
  disable(args);
  for (const key of ['myceliumSnapshotRef', 'room3TimbreStateRef']) Object.defineProperty(args[key], 'current', { get() { throw new Error('OFF modulation access'); } });
  args.collectSchwarmSnapshots = () => { throw new Error('OFF particle analysis'); };
  tick(m.createAppAudioControlSchedulerTasks(args));
  const before = [ctx.writes.length, ctx.reads, ctx.curves, ctx.nodes.length, JSON.stringify(callbacks)];
  tick(m.createAppAudioControlSchedulerTasks(args), 300);
  assert.deepEqual([ctx.writes.length, ctx.reads, ctx.curves, ctx.nodes.length, JSON.stringify(callbacks)], before);
});
test('scheduler OFF/ON wakes existing graphs and resumes real control and analysis', () => {
  const { ctx, args, rack } = fixture(); enable(args); for (const key of ensureNames) rack[key](ctx);
  args.myceliumSnapshotRef.current = { maxEnergy: .4, constellationBrightness: .3, constellationFlux: .2, constellationTension: .3 };
  args.room3TimbreStateRef.current = { saturationPre: .2, air: .3, driftCoherence: .8, inharmonicity: .2,
    resonanceFocus: .5, bodyMix: .4, partialGroups: { shimmer: .2 } };
  const analyser = ctx.createAnalyser();
  args.finalMixProbeRef.current = { analyser, freqData: new Uint8Array(128), timeData: new Uint8Array(256), prevFreqData: new Float32Array(128) };
  tick(m.createAppAudioControlSchedulerTasks(args));
  assert.ok(ctx.reads > 0); const nodeCount = ctx.nodes.length;
  disable(args); m.useAppAudioDeviceRackRuntimeBoundary(args); tick(m.createAppAudioControlSchedulerTasks(args));
  const afterPark = [ctx.writes.length, ctx.reads, ctx.curves];
  tick(m.createAppAudioControlSchedulerTasks(args), 100); assert.deepEqual([ctx.writes.length, ctx.reads, ctx.curves], afterPark);
  enable(args); m.useAppAudioDeviceRackRuntimeBoundary(args); for (const key of ensureNames) rack[key](ctx);
  tick(m.createAppAudioControlSchedulerTasks(args)); assert.equal(ctx.nodes.length, nodeCount);
  assert.ok(ctx.writes.length > afterPark[0]); assert.ok(ctx.reads > afterPark[1]);
  assert.ok(ctx.writes.every(w => w[2] === 'cancelScheduledValues' || w.slice(3).every(Number.isFinite)), 'no invalid modulation targets');
});
test('same-node OFF/ON invalidates Wave catalog, stable topology reuses prefixes, external Particle target survives', () => {
  const { ctx, args, rack } = fixture(); enable(args); for (const key of ensureNames) rack[key](ctx);
  const node = args.psychedelicSpiralSendsRef.current.particles;
  const waveArgs = { ctx, essentialWaveOnly: false, psychedelicSpiralWaves: node, enterHoldPsyFxEnabled: false, enterHoldActive: false };
  const on = m.buildWaveStarterAuxRouteCatalog(waveArgs); assert.deepEqual(on.targets, [node]);
  assert.equal(m.buildWaveStarterAuxRouteCatalog(waveArgs), on);
  const external = ctx.createGain(); m.markFxRoute(node, false);
  const off = m.buildWaveStarterAuxRouteCatalog(waveArgs); assert.deepEqual(off.targets, []); assert.notEqual(off, on);
  assert.deepEqual(m.buildParticleAuxTargets({ targetDestination: external, psychedelicSpiralParticles: node }), [external]);
  assert.deepEqual(on.targets, [node]); // Already-admitted topology remains intact.
  m.markFxRoute(node, true); assert.deepEqual(m.buildWaveStarterAuxRouteCatalog(waveArgs).targets, [node]);
});
test('continuous drone/myzel feeds connect when a previously cold effect is enabled', () => {
  const { ctx, args, rack } = fixture(); args.nexusRefs.current = { droneVolumeBus: ctx.createGain(), myzelMasterGain: ctx.createGain(), droneRhythmGain: ctx.createGain() };
  enable(args); args.collectiveMemoryUi.drone.enabled = args.collectiveMemoryUi.myzel.enabled = true;
  for (const key of ensureNames) rack[key](ctx);
  const refs = args.nexusRefs.current;
  assert.ok(refs.droneVolumeBus.connections.some(([to]) => to === args.psychedelicSpiralSendsRef.current.drone));
  assert.ok(refs.myzelMasterGain.connections.some(([to]) => to === args.psychedelicSpiralSendsRef.current.myzel));
  assert.ok(refs.droneRhythmGain.connections.some(([to]) => to === args.collectiveFxRef.current.drone.input));
});
test('public Transient OFF returns before body getters and wake restores enabled automation', () => {
  const ctx = context(), device = m.createTransientDriveDevice(ctx, ctx.destination);
  const off = { enabled: false, get bodyCoupling() { throw new Error('OFF calculation'); } };
  m.updateTransientDriveDevice(device, 1, off); const before = ctx.writes.length;
  for (let i = 0; i < 100; i++) m.updateTransientDriveDevice(device, 1, off);
  assert.equal(ctx.writes.length, before); assert.equal(ctx.writes.at(-1)[3], 0);
});
test('Myzel park preserves tail parameters, is idempotent and wake restores input gains', () => {
  const ctx = context(), router = m.createMyzelPostFxRouter(ctx, ctx.destination);
  const params = { enabled: true, focusGroup: 'waves', depth: .6, parallel: .5,
    sourceLevels: { particles: .3, drone: .5, waves: .7, myzel: .6, forge: .8 }, liveMasterShares: { main: .2, drone: .2, rhythm: .2, space: .2 } };
  m.updateMyzelPostFxRouter(router, params, 1); const curveCount = ctx.curves;
  const tail = [router.delay.delayTime, router.feedback.gain, router.wet.gain, router.output.gain];
  const beforePark = ctx.writes.length;
  m.parkMyzelPostFxRouter(router, 1);
  assert.equal(ctx.writes.length - beforePark, 5); assert.equal(ctx.curves, curveCount);
  assert.ok(ctx.writes.slice(beforePark).every(w => w[1] === 'gain' && w[3] === 0));
  const before = ctx.writes.length; for (let i = 0; i < 100; i++) m.parkMyzelPostFxRouter(router, 1);
  assert.equal(ctx.writes.length, before); m.updateMyzelPostFxRouter(router, params, 1);
  assert.equal(ctx.writes.length - before, 5); assert.equal(ctx.curves, curveCount); assert.equal(tail.length, 4);
});
test('public Schwarm bypass with lastState emits only one ingress ramp; wake reuses engine', () => {
  const ctx = context(), device = new m.Schwarmdeuter(ctx);
  device.update({ time: 1, dt: .1, bounds: { width: 100, height: 100 }, particles: [] });
  const before = ctx.writes.length, nodes = ctx.nodes.length;
  for (let i = 0; i < 100; i++) device.setParams({ bypass: true });
  assert.equal(ctx.writes.length - before, 2); // ramp: cancel + target.
  device.setParams({ bypass: false }); assert.equal(ctx.nodes.length, nodes); assert.ok(ctx.writes.length > before + 2);
});
let enabledComparisons = 0;
test('enabled Transient/Myzel/Spiral/Schwarm behavior exactly matches frozen R18', () => {
  // Write-by-write identity with R18 is checked with the R20 param write gate switched off;
  // that gate only drops redundant repeats, and test-param-write-gate-r20 proves the effective
  // parameter timelines are identical with the gate on.
  m.setParamWriteGateEnabled(false);
  try { for (let i = 0; i < 12; i++) for (const kind of ['transient', 'myzel', 'spiral', 'schwarm']) {
    const a = context(), b = context();
    const run = (lib, ctx) => {
      if (kind === 'transient') {
        const device = lib.createTransientDriveDevice(ctx, ctx.destination);
        lib.updateTransientDriveDevice(device, 1, { enabled: true, amount: i / 12, tone: .5, mix: .4, output: .9, myzelGate: .3, shimmer: .2,
          bodyCoupling: .6, bodyFlux: .3, bodyTension: .7, bodyRoughness: .2, resonanceFocus: .5 });
      } else if (kind === 'myzel') {
        const device = lib.createMyzelPostFxRouter(ctx, ctx.destination);
        lib.updateMyzelPostFxRouter(device, { enabled: true, focusGroup: 'master', depth: i / 12, parallel: .5,
          sourceLevels: { particles: .3, drone: .5, waves: .7, myzel: .6, forge: .8 }, liveMasterShares: { main: .2, drone: .2, rhythm: .2, space: .2 } }, 1);
      } else if (kind === 'spiral') {
        const device = lib.createPsychedelicSpiralDevice(ctx, { enabled: true, drive: i / 12 }); device.setOptions({ color: .3, motion: .7 });
      } else {
        const device = new lib.Schwarmdeuter(ctx, { params: { amount: i / 12, bypass: false } });
        device.update({ time: 1, dt: .1, bounds: { width: 100, height: 100 }, particles: [] }); device.setParams({ weave: .7 });
      }
    };
    run(m, a); run(frozen, b); assert.deepEqual(snapshot(a), snapshot(b), kind + ':' + i); enabledComparisons++;
  } } finally { m.setParamWriteGateEnabled(true); }
});
console.log(JSON.stringify({ suite: 'R19 actual FX modules and scheduler with instrumented AudioNode host', cases, enabledComparisons, nativeBrowser: false }));
