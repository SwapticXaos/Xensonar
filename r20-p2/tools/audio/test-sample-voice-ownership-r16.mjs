import assert from 'node:assert/strict';
import fs from 'node:fs';
import { build } from 'esbuild';

const base = 'src/features/xensonar/rootFollow/';
async function load(oracle = false) {
  const result = await build({
    stdin: { contents: `export * from './${base}rootFollowSampleVoiceRuntime';\nexport * from './${base}rootFollowAudioNodeRegistry';\nexport { createDefaultLocalFieldState } from './src/features/l3lab/canonicalForge/localField';`, resolveDir: process.cwd() },
    bundle: true, write: false, format: 'esm', platform: 'browser',
    plugins: oracle ? [{ name: 'r15-oracle', setup(b) {
      b.onLoad({ filter: /rootFollowSampleVoiceRuntime\.ts$/ }, ({ path }) => ({
        contents: fs.readFileSync('tools/audio/fixtures/r15-sample-voice/rootFollowSampleVoiceRuntime.ts.txt', 'utf8'),
        loader: 'ts', resolveDir: path.slice(0, path.lastIndexOf('/')),
      }));
    } }] : [],
  });
  return import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
}
function context() {
  const nodes = [], registered = [], paired = [];
  function node(kind) {
    const n = { kind, automation: [], starts: [], stops: [], connections: [],
      connect(other) { this.connections.push(other); }, disconnect() {},
      start(...a) { this.starts.push(a); }, stop(...a) { this.stops.push(a); },
    };
    for (const key of ['gain', 'pan', 'playbackRate']) n[key] = {
      setValueAtTime(v, t) { n.automation.push([key, v, t]); },
      setValueCurveAtTime(c, t, d) { n.automation.push([key, [...c], t, d]); },
    };
    nodes.push(n); return n;
  }
  return { currentTime: 0, sampleRate: 48000, nodes, registered, paired,
    createGain: () => node('gain'), createStereoPanner: () => node('pan'), createBufferSource: () => node('source'),
  };
}
function fixture() {
  const ctx = context(), destination = ctx.createGain();
  const pcm = new Float32Array(48000);
  const buffer = { duration: 1, sampleRate: 48000, length: 48000, numberOfChannels: 1, getChannelData: () => pcm };
  const sampleOwner = { tokenRef: { current: 1 } };
  return { ctx, destination, sampleOwner,
    registerNode: ({ node }) => ctx.registered.push(node),
    resolved: { kind: 'sample', sampleId: 's', baseHz: 220, volumeEnvelope: null, pitchEnvelope: null, buffer },
    noteId: 'n', noteStart: .1, noteDuration: .8, baseFrequency: 220, targetFrequency: 220,
    peak: .8, fadeInSec: .02, fadeOutSec: .04, trackPan: .15, noteClass: 'material',
    sampleOffsetSec: 0, samplePlaybackDurationSec: .8, localField: null,
    granulationMode: 'flowing', granularQualityMode: 'base', granularTuning: null,
  };
}
const sources = f => f.ctx.nodes.filter(n => n.kind === 'source');
function trace(f) { return f.ctx.nodes.map(n => ({ kind: n.kind, automation: n.automation,
  starts: n.starts, stops: n.stops, connections: n.connections.map(x => f.ctx.nodes.indexOf(x)),
})); }
const m = await load(), oracle = await load(true);
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS', name); }

test('R15 reproduction: repeated windows duplicate sounding grains', () => {
  const f = fixture();
  oracle.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .32 });
  const first = sources(f).length;
  oracle.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .32 });
  assert.equal(sources(f).length, first * 2);
});
test('R16 repeated and overlapping windows admit each grain at most once', () => {
  const f = fixture();
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .32 });
  const first = sources(f).length, nodes = f.ctx.nodes.length;
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .32 });
  assert.equal(sources(f).length, first);
  assert.equal(f.ctx.nodes.length, nodes, 'duplicate must be rejected before node creation');
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .2, renderEnd: .5 });
  const times = sources(f).map(n => n.starts[0][0]);
  assert.equal(new Set(times).size, times.length);
  const expected = fixture();
  oracle.scheduleRootFollowSampleDirectBody({ ...expected, renderStart: .1, renderEnd: .5 });
  assert.deepEqual(trace(f), trace(expected), 'overlap must retain exactly the R15 lattice and envelopes');
});
test('late windows never catch up stale grains or change source phase', () => {
  const old = fixture(); old.ctx.currentTime = .35;
  oracle.scheduleRootFollowSampleDirectBody({ ...old, renderStart: .1, renderEnd: .6 });
  assert.ok(sources(old).some(n => n.starts[0][0] < .35));
  const f = fixture(); f.ctx.currentTime = .35;
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .6 });
  assert.ok(sources(f).length > 0);
  assert.ok(sources(f).every(n => n.starts[0][0] >= .35));
  const expected = fixture();
  oracle.scheduleRootFollowSampleDirectBody({ ...expected, renderStart: .35, renderEnd: .6 });
  assert.deepEqual(trace(f), trace(expected));
});
test('normal windows retain exact R15 graph and automation across modes and rates', () => {
  for (const granulationMode of ['flowing', 'grainy']) for (const targetFrequency of [35.2, 220, 1760]) {
    const f = fixture(), old = fixture();
    for (const [renderStart, renderEnd] of [[.1, .24], [.24, .38], [.38, .52], [.52, .66], [.66, .9]]) {
      const options = { renderStart, renderEnd, targetFrequency, granulationMode };
      m.scheduleRootFollowSampleDirectBody({ ...f, ...options });
      oracle.scheduleRootFollowSampleDirectBody({ ...old, ...options });
    }
    assert.deepEqual(trace(f), trace(old));
    assert.equal(f.ctx.registered.length, old.ctx.registered.length);
  }
});
test('note-local pitch and gain fields, cropping and tuning retain the R15 trace', () => {
  const field = m.createDefaultLocalFieldState();
  field.deformation.curve = field.deformation.curve.map((_, i, a) => .6 * Math.sin(i / (a.length - 1) * Math.PI * 2));
  const pitch = m.createDefaultLocalFieldState();
  pitch.interpreterKind = 'pitch-elastic';
  pitch.deformation.curve = pitch.deformation.curve.map((_, i, a) => i / (a.length - 1) * .8 - .4);
  for (const granulationMode of ['flowing', 'grainy']) {
    const f = fixture(), old = fixture();
    const options = { localField: field, sampleOffsetSec: .15, samplePlaybackDurationSec: .3,
      targetFrequency: 330, granulationMode, granularQualityMode: 'fragment',
      granularTuning: { grainWindowScale: .7, grainSpacingScale: .5, jitterScale: 1.2, maxGrains: 64, microCutSafety: true },
    };
    f.resolved = { ...f.resolved, pitchEnvelope: pitch, volumeEnvelope: field };
    old.resolved = { ...old.resolved, pitchEnvelope: pitch, volumeEnvelope: field };
    for (const [renderStart, renderEnd] of [[.1, .24], [.24, .38], [.38, .52]]) {
      m.scheduleRootFollowSampleDirectBody({ ...f, ...options, renderStart, renderEnd });
      oracle.scheduleRootFollowSampleDirectBody({ ...old, ...options, renderStart, renderEnd });
    }
    assert.deepEqual(trace(f), trace(old));
  }
});
test('new transport token starts a fresh note output without reusing retired panner', () => {
  const f = fixture();
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .24 });
  f.sampleOwner.tokenRef.current++;
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .24 });
  assert.equal(f.ctx.nodes.filter(n => n.kind === 'pan').length, 2);
});
test('fresh refs wrapper retains ownership when its token ref is unchanged', () => {
  const f = fixture();
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .24 });
  const count = sources(f).length;
  m.scheduleRootFollowSampleDirectBody({ ...f, sampleOwner: { tokenRef: f.sampleOwner.tokenRef }, renderStart: .1, renderEnd: .24 });
  assert.equal(sources(f).length, count);
});
test('sounding note keeps its duration and null tuning lattice until a new token', () => {
  const f = fixture(), expected = fixture();
  for (const target of [f, expected]) m.scheduleRootFollowSampleDirectBody({ ...target, renderStart: .1, renderEnd: .24 });
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .24, renderEnd: .9, noteDuration: 1.2,
    granularTuning: { grainWindowScale: .6, grainSpacingScale: .4, maxGrains: 64 },
  });
  m.scheduleRootFollowSampleDirectBody({ ...expected, renderStart: .24, renderEnd: .9 });
  assert.deepEqual(trace(f), trace(expected));
});
test('new destination and Context have independent grain ownership', () => {
  const f = fixture();
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .24 });
  const destination = f.ctx.createGain();
  m.scheduleRootFollowSampleDirectBody({ ...f, destination, renderStart: .1, renderEnd: .24 });
  assert.equal(f.ctx.nodes.filter(n => n.kind === 'pan').length, 2);
  const next = fixture(); next.sampleOwner = f.sampleOwner;
  m.scheduleRootFollowSampleDirectBody({ ...next, renderStart: .1, renderEnd: .24 });
  assert.ok(sources(next).length > 0);
});
test('paired registrar owns source and gain together, panner remains note-owned', () => {
  const f = fixture();
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .32,
    registerGrain: a => f.ctx.paired.push(a),
  });
  assert.equal(f.ctx.paired.length, sources(f).length);
  assert.equal(f.ctx.registered.length, 1);
  assert.equal(f.ctx.registered[0].kind, 'pan');
  for (const pair of f.ctx.paired) {
    assert.equal(pair.source.kind, 'source');
    assert.equal(pair.auxiliaries.length, 1);
    assert.equal(pair.auxiliaries[0].kind, 'gain');
    assert.ok(pair.cleanupDelayMs >= 300);
  }
});
test('stop retires cached envelopes and cursor even when token did not change', () => {
  const f = fixture();
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .24 });
  m.forgetRootFollowSampleSessions(f.sampleOwner);
  m.scheduleRootFollowSampleDirectBody({ ...f, renderStart: .1, renderEnd: .24 });
  assert.equal(f.ctx.nodes.filter(n => n.kind === 'pan').length, 2);
});
test('existing reaper cleans paired grains together and uses one fallback timer', () => {
  const priorWindow = globalThis.window;
  const timers = new Map(); let id = 0;
  globalThis.window = { setTimeout(fn, ms) { timers.set(++id, { fn, ms }); return id; }, clearTimeout(key) { timers.delete(key); } };
  try {
    const refs = { activeNodesRef: { current: new Set() } }, pairs = [];
    for (let i = 0; i < 12; i++) {
      const source = { disconnected: 0, disconnect() { this.disconnected++; } };
      const gain = { disconnected: 0, disconnect() { this.disconnected++; } };
      m.registerRootFollowScheduledGrain({ refs, source, auxiliaries: [gain], cleanupDelayMs: 10000 });
      pairs.push({ source, gain });
    }
    assert.equal(timers.size, 1, 'one reaper timer serves all sample grains');
    assert.equal(refs.activeNodesRef.current.size, 24);
    pairs[0].source.onended();
    assert.equal(pairs[0].gain.disconnected, 1);
    assert.equal(pairs[0].source.disconnected, 1);
    assert.equal(refs.activeNodesRef.current.size, 22);
    pairs[0].source.onended();
    assert.equal(pairs[0].gain.disconnected, 1, 'duplicate onended cannot clean twice');
    for (const { source } of pairs.slice(1)) source.onended();
    assert.equal(refs.activeNodesRef.current.size, 0);
    const queued = [...timers.values()][0]; timers.clear(); queued.fn();
    assert.equal(timers.size, 0, 'empty reaper does not reschedule');
  } finally { globalThis.window = priorWindow; }
});
const renderer = fs.readFileSync(base + 'rootFollowSynthRenderer.ts', 'utf8');
assert.match(renderer, /registerGrain:\s*makeRootFollowMaterialGrainRegistrar/);
assert.match(renderer, /sampleOwner:\s*refs/);
assert.match(fs.readFileSync(base + 'rootFollowRuntimeBoundary.ts', 'utf8'), /forgetRootFollowSampleSessions\(refs\)/);
console.log(JSON.stringify({ pass: true, cases: count, oracle: 'frozen R15', scope: 'note ownership and scheduling; no acoustic qualification' }));
