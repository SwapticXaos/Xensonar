'use strict';
// Exercise the shipped host and the exact code registered with the audio thread.
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { readSection } = require('./helpers/load_section.cjs');
const source = name => fs.readFileSync(path.resolve(__dirname, '../src', name), 'utf8');
const { compileOne } = require('../tools/ts_module.cjs');
const { DIRECT_SYNTH_ADAPTER } = require('./helpers/direct_synth_adapter.cjs');
const wasmModule = compileOne(path.resolve(__dirname, '../src/ts/core/wasmModule.ts'));
const preset = 'holomorph:factory:Glass Orbit';
function room() {
  const nodes = [], volumes = { wave: .3, keyboard: .3, particle: .165 };
  const ctx = {
    state: 'running', currentTime: 0,
    createGain: () => ({ connect() {}, disconnect() {}, gain: { value: 1, setTargetAtTime(v) { this.value = v; } } })
  };
  const box = {
    performance: { now: () => ctx.currentTime * 1000 }, console,
    setTimeout() {}, requestAnimationFrame: () => 1,
    __XenSynthRegistry: { register(p) { box.provider = { ...p, trigger: r => p.trigger(box.__XenTs_directSynthAdapter.normalizeTrigger(r)) }; } },
    __xenMultitrackBridge: { current: { ensureAudioReady: async () => ctx, getMasterInput: () => ({}) } },
    __XenLiveLane: { input: () => ({}) },
    __xenAddWorkletModule: async () => {},
    AudioWorkletNode: class {
      constructor() {
        this.events = [];
        this.port = {postMessage: m => this.events.push(m)};
        nodes.push(this);
      }
      connect(n) { this.out = n; }
      disconnect() {}
    }
  };
  vm.createContext(box);
  vm.runInContext(wasmModule, box);
  box.__xenLoadChunk = () => vm.runInContext(readSection('js-042-xen-chunk-holomorph'), box);
  vm.runInContext(DIRECT_SYNTH_ADAPTER, box);
  vm.runInContext(source('mix/01c_sound_panel.js') + '\n' + source('holomorph/00_provider.js') + '\nglobalThis.holo = __XenHolomorph;', box);
  box.provider.bindCursor({ laneVolume: lane => volumes[lane], expression: () => .2 });
  return { ctx, nodes, volumes, provider: box.provider, chunk: box.holo.load() };
}
const settle = () => new Promise(resolve => setImmediate(resolve));
test('lane volume controls sustained voices and tails independently of touch and expression', async () => {
  const { provider, nodes, volumes } = room();
  volumes.keyboard = 0;
  for (const lane of ['keyboard','wave','particle']) {
    provider.trigger({ lane, keyId:'a', id:preset, hz:330, rawVelocity:.8, velocity:.03 });
  }
  await settle();
  const levels = () => nodes.map(n => n.out.gain.value);
  assert.deepEqual(levels(), [0,1,1]);
  assert.equal(nodes[0].events.find(e => e.t === 'on').vel,.8);
  volumes.keyboard = .3; volumes.wave = .15; volumes.particle = 0;
  provider.syncVolumes();
  assert.deepEqual(levels(), [1.47,.5,0]);
  provider.stop('keyboard','a');
  volumes.keyboard = 0; provider.syncVolumes();
  assert.deepEqual(levels(), [0,.5,0]);
  assert.equal(nodes[0].events.filter(e => e.t === 'on').length,1);
});
test('a delayed module never replays released notes, cancelled groups or expired gates', async () => {
  const { ctx, nodes, chunk: {host} } = room();
  host.start('keyboard','a',preset,220,.8);
  host.stop('keyboard','a');
  host.start('wave','a',preset,220,.8);
  host.allOff('wave');
  host.start('particle','hit',preset,220,.8,0,{gateMs:50,lite:true});
  host.start('keyboard','b',preset,330,.8);
  host.bend('keyboard','b',440);
  ctx.currentTime = .1;
  await settle();
  const events = nodes.flatMap(n => n.events.filter(e => e.t === 'on'));
  assert.deepEqual(events.map(e => e.hz),[440]);
});
test('one silent rehearsal, scheduled hits in audio time, cancellation and disposal', () => {
  const { chunk } = room();
  const w = { sampleRate:48000, currentTime:0, AudioWorkletProcessor:class {port={};},
    registerProcessor(name, Processor) { w.Processor = Processor; } };
  vm.runInNewContext(chunk.moduleCode(),w);
  const a = new w.Processor(), b = new w.Processor();
  assert.ok(a.rehearsal); assert.equal(b.rehearsal,null);
  function block(p, frames = 128) {
    const out = [new Float32Array(frames),new Float32Array(frames)];
    assert.equal(p.process([], [out]), true);
    return out.some(channel => channel.some(v => v !== 0));
  }
  for (let i=0;i<8;i++) assert.equal(block(a,256),false);
  const post = data => b.port.onmessage({data});
  const hit = (id, when) => post({t:'on',id,when,hz:440,vel:.8,gate:.22,lite:1});
  hit(1,.02); hit(2,.01); hit(3,.005); post({t:'off',id:3});
  assert.equal(block(a),false); assert.equal(a.rehearsal,null);
  w.currentTime=.009; assert.equal(block(b),false);
  w.currentTime=.011; assert.equal(block(b),true); assert.equal(b.kernel.active(),1);
  post({t:'alloff'}); w.currentTime=.025; block(b); assert.equal(b.kernel.active(),1);
  post({t:'dispose'}); assert.equal(b.process([],[]),false);
});
