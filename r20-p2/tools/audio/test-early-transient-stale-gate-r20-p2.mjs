import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import { installAudioClock } from './c11-host-test-harness.mjs';

// Execute the production boundary and policy. Observers exist only in these
// test bundles; no production hotpath counters, callbacks or allocation hooks.
const baseline = 'ef7443a1eba66ab5c8cd4faaf8c8023629320182';
async function load(revision) {
  const bundle = await build({ stdin: { contents: `
    export { playScheduledToneWithLifecycle } from './src/features/xensonar/audio/scheduledTonePlaybackBoundary';
    export { createTransientRuntime } from './src/features/resonance/transientRuntime';
    export { setEntrophonSurfaceSoundConfig, resetEntrophonSoundConfig } from './src/core/audio/xensonarMicrotonalSoundEngine';
    export { useBrowserEntrophonImplant } from './src/features/xensonar/browserImplant/useBrowserEntrophonImplant';
  `, resolveDir: process.cwd() }, bundle: true, write: false, platform: 'browser', format: 'esm',
    define: { 'import.meta.env.VITE_XENSONAR_BROWSER_IMPLANT_DEFAULT': '"1"', 'import.meta.env.VITE_XENSONAR_PARTICLE_RESIDENT_PILOT': '"1"' },
    plugins: [{ name: 'controlled-host-and-observers', setup(b) {
      b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'hooks' }));
      b.onLoad({ filter: /.*/, namespace: 'hooks' }, () => ({ contents: `
        export const useRef=v=>({current:v}); export const useCallback=f=>f;
        export const useState=v=>[typeof v==='function'?v():v,()=>{}];
        export const useEffect=f=>globalThis.__mounts.push(f); export const useMemo=f=>f();`, loader: 'js' }));
      b.onLoad({ filter: /liveMasterBusRuntimeBoundary\.ts$/ }, () => ({ contents: 'export const getLiveMasterBusRuntime=ctx=>ctx.destination;', loader: 'ts' }));
      b.onLoad({ filter: /(scheduledTonePlaybackBoundary|particleResidentBridge|useBrowserEntrophonImplant|browserC11Host)\.ts$/ }, args => {
        const relative = path.relative(process.cwd(), args.path);
        let contents = revision && relative.endsWith('scheduledTonePlaybackBoundary.ts')
          ? execFileSync('git', ['show', revision + ':' + relative], { encoding: 'utf8' })
          : fs.readFileSync(args.path, 'utf8');
        const edits = [
          ['const microVoice = resolveXensonarMicrotonalVoice({', 'globalThis.__p2.plans++; const microVoice = resolveXensonarMicrotonalVoice({'],
          ['export function reserveParticleResident(ctx:AudioContext,type:OscillatorType,frequency:number,cost:number):ParticleResidentReservation|null|undefined {', 'export function reserveParticleResident(ctx:AudioContext,type:OscillatorType,frequency:number,cost:number):ParticleResidentReservation|null|undefined { globalThis.__p2.particleReservations++;'],
          ['export function reserveBrowserEntrophonVoice(ctx: AudioContext, intendedStartTimeSec: number, requestedUnits = ENTROPHON_MAX_UNITS_PER_BODY): number {', 'export function reserveBrowserEntrophonVoice(ctx: AudioContext, intendedStartTimeSec: number, requestedUnits = ENTROPHON_MAX_UNITS_PER_BODY): number { globalThis.__p2.c11Reservations++;'],
          ['export function reserveBrowserEntrophonVoice(ctx: AudioContext, intendedStartTimeSec: number): number {', 'export function reserveBrowserEntrophonVoice(ctx: AudioContext, intendedStartTimeSec: number): number { globalThis.__p2.c11Reservations++;'],
          ['this.caps = detectBrowserAudioCapabilities(context);', 'globalThis.__p2Host=this; this.caps = detectBrowserAudioCapabilities(context);'],
        ];
        const edit = edits.find(([needle]) => contents.includes(needle));
        assert.ok(edit, 'test observer still reaches ' + relative);
        contents = contents.replace(...edit);
        return { contents, loader: 'ts', resolveDir: path.dirname(args.path) };
      });
    } }] });
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
}
const current = await load(), frozen = await load(baseline);
const resetCounts = () => (globalThis.__p2 = { plans: 0, particleReservations: 0, c11Reservations: 0 });
let cases = 0;
const rows = [];
function test(name, fn) { fn(); cases++; console.log('PASS', name); }

function nativeContext(now = 1, sr = 48000) {
  const trace = [], nodes = [];
  const ctx = { state: 'running', currentTime: now, sampleRate: sr, destination: { id: -1 }, trace, nodes };
  function node(kind) {
    const id = nodes.length;
    const param = key => {
      let value = 0;
      const p = {};
      Object.defineProperty(p, 'value', { get: () => value, set: v => { value = v; trace.push([id, key, 'value', v]); } });
      for (const method of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues'])
        p[method] = (...args) => { trace.push([id, key, method, ...args]); return p; };
      return p;
    };
    const n = { id, kind, context: ctx, connect: target => trace.push([id, 'connect', target.id]), disconnect: () => trace.push([id, 'disconnect']),
      start: t => trace.push([id, 'start', t]), stop: t => trace.push([id, 'stop', t]),
      frequency: param('frequency'), gain: param('gain'), Q: param('Q'), delayTime: param('delayTime') };
    nodes.push(n); trace.push([id, 'create', kind]); return n;
  }
  for (const kind of ['Oscillator', 'Gain', 'BiquadFilter', 'WaveShaper', 'Delay']) ctx['create' + kind] = () => node(kind);
  return ctx;
}
function setup(m, { ctx = nativeContext(), entrophon = false, runtimeOptions = {} } = {}) {
  resetCounts(); m.resetEntrophonSoundConfig();
  m.setEntrophonSurfaceSoundConfig('wave', { enabled: entrophon, engineAmount: 1, unison: 4, colorAmount: .4, delayAmount: .2 });
  const rt = m.createTransientRuntime({ silentHotPathSources: { wave: true, particle: true, drum: true, other: true }, ...runtimeOptions });
  let admissions = 0, releases = 0, retentions = 0;
  const active = { current: [] }, telemetry = [];
  const deps = { ctx, activeScheduledTonesRef: active, getMainOutput: () => ctx.destination,
    transientRuntime: { ...rt, admitVoice(...args) { admissions++; return rt.admitVoice(...args); },
      releaseVoice(h) { releases++; rt.releaseVoice(h); }, retainRejectedAdmission(h) { retentions++; rt.retainRejectedAdmission(h); } },
    recordCount: (...args) => telemetry.push(['count', ...args]), recordAdaptiveAction: (...args) => telemetry.push(['action', ...args]) };
  return { ctx, rt, active, deps, telemetry, counts: () => ({ ...globalThis.__p2, admissions, releases, retentions }) };
}
function request(f, source = 'wave', overrides = {}) {
  return { freq: 440, offset: 0, dur: .2, type: 'sine', volume: .3,
    ...overrides, options: { source, plan: f.rt.beginEvent(source ?? 'other', 1, .8), intendedStartTimeSec: f.ctx.currentTime, ...overrides.options } };
}
function finish(f) { for (const tone of [...f.active.current]) tone.osc?.onended?.(); f.rt.reset(); }

for (const source of ['wave', 'particle']) for (const entrophon of source === 'wave' ? [false, true] : [false]) {
  test(source + ' known-stale skips reservations, admission, planning, targets and nodes' + (entrophon ? ' Entrophon' : ''), () => {
    const f = setup(current, { entrophon }), r = request(f, source, { options: { intendedStartTimeSec: .979 } });
    Object.defineProperty(r, 'targetDestinations', { get() { throw Error('stale target resolution'); } });
    assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), false);
    assert.deepEqual(f.counts(), { plans: 0, particleReservations: 0, c11Reservations: 0, admissions: 0, releases: 0, retentions: 0 });
    assert.equal(r.options.plan.admitted, 0); assert.equal(f.ctx.nodes.length, 0);
    assert.equal(f.rt.getSnapshot().activeVoices, 0); assert.equal(f.rt.getSnapshot().releaseTimers, 0);
    assert.deepEqual(f.telemetry, [['count', 'scheduled-tone-oscillator', 'voice-rejected', 1], ['action', 'safe-envelope-stale-dropped', 1]]);
    finish(f);
  });
  test(source + ' stale storm leaves the same plan available for a fresh note' + (entrophon ? ' Entrophon' : ''), () => {
    const f = setup(current, { entrophon, runtimeOptions: { hardLimit: 1, perSourceHard: { [source]: 1 } } });
    const r = request(f, source, { options: { intendedStartTimeSec: .9 } });
    for (let i = 0; i < 10000; i++) assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), false);
    assert.equal(r.options.plan.admitted, 0); assert.equal(f.rt.getSnapshot().activeVoices, 0);
    assert.equal(f.counts().admissions + f.counts().plans + f.counts().c11Reservations + f.counts().particleReservations, 0);
    r.options.intendedStartTimeSec = f.ctx.currentTime;
    assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), true);
    assert.equal(r.options.plan.admitted, 1); assert.equal(f.rt.getSnapshot().executionHandles, 1);
    finish(f);
  });
}

// This is the deliberate policy difference: dead secondary input used to hold
// the last credit or consume a shared plan's allowance until its callback ran.
for (const source of ['wave', 'particle']) test(source + ' stale work cannot starve the following drum/bass-class voices', () => {
  const outcomes = [];
  for (const m of [frozen, current]) {
    const f = setup(m, { runtimeOptions: { hardLimit: 3, sourceMinOccupancyMs: { wave: 1000, particle: 1000 } } });
    const seed = f.rt.admitVoice(f.rt.beginEvent('other', 1, 1)); assert.ok(seed);
    assert.equal(m.playScheduledToneWithLifecycle(f.deps, request(f, source, { options: { intendedStartTimeSec: .9 } })), false);
    const afterStale = f.rt.getSnapshot();
    const drum = m.playScheduledToneWithLifecycle(f.deps, request(f, 'drum'));
    const bassClass = m.playScheduledToneWithLifecycle(f.deps, request(f, 'other'));
    assert.equal(m.playScheduledToneWithLifecycle(f.deps, request(f, source)), false, 'real full global cap is still enforced');
    outcomes.push({ afterStale: { occupancy: afterStale.activeVoices, execution: afterStale.executionHandles, timers: afterStale.releaseTimers }, drum, bassClass });
    finish(f);
  }
  assert.deepEqual(outcomes[0], { afterStale: { occupancy: 2, execution: 1, timers: 1 }, drum: true, bassClass: false });
  assert.deepEqual(outcomes[1], { afterStale: { occupancy: 1, execution: 1, timers: 0 }, drum: true, bassClass: true });
  rows.push({ source, before: outcomes[0], after: outcomes[1] });
});

for (const entrophon of [false, true]) test('an event expiring during admission keeps the post-admission release contract' + (entrophon ? ' Entrophon' : ''), () => {
  const f = setup(current, { entrophon, runtimeOptions: { hardLimit: 1, sourceMinOccupancyMs: { wave: 1000 } } });
  const r = request(f), admit = f.deps.transientRuntime.admitVoice;
  f.deps.transientRuntime.admitVoice = (...args) => { const h = admit(...args); f.ctx.currentTime += .03; return h; };
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), false);
  const s = f.rt.getSnapshot();
  assert.equal(s.activeVoices, 1); assert.equal(s.executionHandles, 0); assert.equal(s.releaseTimers, 1);
  assert.equal(s.policyReservations, entrophon ? 1 : 0); assert.equal(r.options.plan.admitted, 1);
  assert.equal(f.ctx.nodes.length, 0); assert.equal(f.counts().retentions, entrophon ? 1 : 0);
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, request(f)), false, 'retained policy occupancy still gates the next fresh voice');
  finish(f);
});

const controls = [
  { source: 'wave' }, { source: 'wave', entrophon: true }, { source: 'particle' },
  { source: 'wave', now: .02, intent: 0 }, { source: 'particle', now: .02, intent: 0 },
  { source: 'wave', intent: 1.06, offset: .06 }, { source: 'particle', intent: 1.06, offset: .06 },
  { source: 'wave', intent: undefined }, { source: 'wave', intent: undefined, entrophon: true }, { source: 'particle', intent: undefined },
  { source: 'wave', intent: undefined, offset: -.05 }, { source: 'particle', intent: undefined, offset: -.05 },
  { source: 'other', intent: .915 }, { source: 'drum', intent: .915 }, { source: undefined, intent: .915 },
  { source: 'wave', heldLong: true }, { source: 'wave', heldLong: true, entrophon: true },
  { source: 'wave', now: .019, intent: 0, dur: .001 }, // later validity may be stricter than 20ms
];
for (const sr of [32000, 44100, 48000, 96000]) for (const [index, c] of controls.entries()) test('fresh/compatible timeline parity ' + index + ' sr=' + sr, () => {
  const traces = [];
  for (const m of [frozen, current]) {
    const f = setup(m, { ctx: nativeContext(c.now ?? 1, sr), entrophon: c.entrophon });
    const intent = Object.hasOwn(c, 'intent') ? c.intent : f.ctx.currentTime;
    const r = request(f, c.source, { offset: c.offset ?? 0, dur: c.dur ?? .2, options: { source: c.source, intendedStartTimeSec: intent, heldLong: c.heldLong } });
    const played = m.playScheduledToneWithLifecycle(f.deps, r);
    traces.push({ played, trace: f.ctx.trace, telemetry: f.telemetry, counts: f.counts(), admitted: r.options.plan.admitted });
    finish(f);
  }
  assert.deepEqual(traces[1], traces[0], 'the same input keeps original attack, gain/filter writes, starts/stops and lease behavior');
});

for (const source of ['wave', 'particle']) test(source + ' invalid original time never reaches an owner', () => {
  for (const intent of [NaN, Infinity, -Infinity]) {
    const f = setup(current, { entrophon: true });
    assert.equal(current.playScheduledToneWithLifecycle(f.deps, request(f, source, { options: { intendedStartTimeSec: intent } })), false);
    assert.equal(f.counts().admissions + f.counts().plans + f.counts().c11Reservations + f.counts().particleReservations, 0); finish(f);
  }
});

for (const source of ['wave', 'particle']) test(source + ' precise threshold and held stale input stay outside admission', () => {
  for (const heldLong of [false, true]) {
    const f = setup(current, { ctx: nativeContext(.02000001), entrophon: true });
    const r = request(f, source, { options: { intendedStartTimeSec: 0, heldLong } });
    assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), false);
    assert.equal(r.options.plan.admitted, 0); assert.equal(f.counts().admissions, 0); finish(f);
  }
});
for (const source of ['wave', 'particle']) test(source + ' existing occupied source cap is preserved', () => {
  const f = setup(current, { runtimeOptions: { hardLimit: 3, perSourceHard: { [source]: 1 } } });
  const seed = f.rt.admitVoice(f.rt.beginEvent(source, 1, 1)); assert.ok(seed);
  const stale = request(f, source, { options: { intendedStartTimeSec: .9 } });
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, stale), false);
  assert.equal(stale.options.plan.admitted, 0); assert.equal(f.rt.getSnapshot().activeVoices, 1);
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, request(f, source)), false);
  assert.equal(f.rt.getSnapshot().bySource[source], 1); finish(f);
});

test('silent particle rejection keeps telemetry disabled', () => {
  const f = setup(current); f.deps.silentHotPathSources = { particle: true };
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, request(f, 'particle', { options: { intendedStartTimeSec: .9 } })), false);
  assert.deepEqual(f.telemetry, []); finish(f);
});

// Real C11 host, transports, processor and WASM; only React/browser ports and
// the audio clock are controlled. Physical/audio-device evidence is separate.
for (const sab of [false, true]) {
  const rig = installAudioClock({ sab }); resetCounts(); globalThis.__mounts = [];
  const f = setup(current, { ctx: rig.ctx, entrophon: true, runtimeOptions: { hardLimit: 1, sourceMinOccupancyMs: { wave: 1000 } } });
  current.useBrowserEntrophonImplant({ audioCtx: rig.ctx, liveMasterBusRuntimeRefs: {} });
  const cleanup = globalThis.__mounts.map(mount => mount()).filter(Boolean);
  for (let n = 0; n < 200 && !(rig.instances[0]?.processor.ready && !rig.instances[0].processor.muted); n++) await new Promise(resolve => setTimeout(resolve, 5));
  assert.ok(rig.instances[0]?.processor.ready && !rig.instances[0].processor.muted);
  const host = globalThis.__p2Host, before = host.diagnosticSnapshot();
  const r = request(f, 'wave', { options: { intendedStartTimeSec: rig.ctx.currentTime - .021 } });
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), false);
  assert.equal(f.counts().c11Reservations, 0); assert.equal(f.counts().plans, 0); assert.equal(r.options.plan.admitted, 0);
  assert.equal(host.diagnosticSnapshot().reservations, before.reservations);
  assert.equal(host.diagnosticSnapshot().inputAgeMs.count, before.inputAgeMs.count);
  r.options.intendedStartTimeSec = rig.ctx.currentTime;
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, r), true);
  assert.equal(f.counts().c11Reservations, 1); assert.equal(host.diagnosticSnapshot().submitted, 1);
  let energy = 0;
  for (let quantum = 0; quantum < 1200; quantum++) { await rig.render(); for (const v of rig.instances[0].outputs[0][0]) energy += v * v; }
  assert.ok(energy > 0); assert.equal(host.diagnosticSnapshot().reservations, 0); assert.equal(f.rt.getSnapshot().executionHandles, 0);
  // A fresh request that ages after its real reservation retains its policy
  // lease and cancels only execution credit, exactly as before this patch.
  f.rt.reset(); const late = request(f), admit = f.deps.transientRuntime.admitVoice;
  f.deps.transientRuntime.admitVoice = (...args) => { const h = admit(...args); rig.realm.currentFrame += 1440; return h; };
  assert.equal(current.playScheduledToneWithLifecycle(f.deps, late), false);
  assert.equal(host.diagnosticSnapshot().reservations, 0);
  assert.equal(f.rt.getSnapshot().policyReservations, 1); assert.equal(f.rt.getSnapshot().executionHandles, 0);
  for (const end of cleanup) end(); f.rt.reset(); await rig.pump();
  cases++; console.log('PASS real C11 stale/fresh and after-reserve deadline ' + (sab ? 'SAB' : 'MessagePort'));
}
console.log(JSON.stringify({ suite: 'R20 P2 early stale gate + unchanged later fences', pass: true, cases, baseline, policyDifference: rows, nativeBrowser: false, physicalAudio: false }, null, 2));
