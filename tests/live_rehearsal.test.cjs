'use strict';
// LIVE-PERF-01: the faster Nodal and Schwebwerk kernels keep their sound, and the silent rehearsals reach what the Live Room plays.
// The reference numbers come from the kernels before this change (main 59e4242f); `node tests/live_rehearsal.test.cjs --print <root>` prints
// them for the sources under <root>.
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const SR = 48000;
function loadTs(file) {
  const code = require('../tools/slim/node_modules/esbuild').buildSync({ entryPoints: [path.join(__dirname, '..', file)], bundle: true, write: false, platform: 'node', format: 'cjs' }).outputFiles[0].text;
  const m = new Module(file); m._compile(code, path.join(__dirname, '..', file)); return m.exports;
}
function loadNodal(root) {
  const read = file => fs.readFileSync(path.join(root, 'src/nodal', file), 'utf8');
  const run = (code, name) => { const m = new Module(name); m._compile(code, path.join(root, name)); return m.exports; };
  const designer = read('07_sound_designer.js'), organs = designer.indexOf('const __NodalOrgans');
  const starters = designer.slice(designer.indexOf('function nodalStarter('), designer.indexOf('/* BUILTIN-SEED-01'));
  const player = read('04b_live_player_and_admission.js'), at = player.indexOf('function nodalRehearsalSteps('), end = player.indexOf('\n}\n', at) + 3;
  const kit = run('var window=globalThis;const resolveNodalArticulationFields=()=>({volumeCurve:null,pitchCurve:null});\n' + read('01_instrument_model.js') + '\n' + read('02_synthesis_kernel.js') + '\n' + read('04_audio_runtime.js') + '\n' +
    designer.slice(organs, designer.indexOf('\n', organs)) + '\n' + starters + '\n' + (at < 0 ? 'const nodalRehearsalSteps=null;' : player.slice(at, end)) +
    `\nmodule.exports={model:__XenNodalModel,factory:__xenNodalFactoryInstrument,starter:nodalStarter,kernel:createNodalSynthesisKernel,steps:nodalRehearsalSteps,
      source:'('+nodalWorkletProcessorFactory.toString()+')('+createNodalSynthesisKernel.toString()+',registerProcessor,AudioWorkletProcessor,sampleRate,()=>frameNow(),'+xenHoldClockSource()+');'};`, 'nodal-kit.cjs');
  kit.instrument = name => name.startsWith('v1:') ? kit.model.normalize(kit.starter(name.slice(3))) : kit.factory('nodal:factory:' + name);
  kit.processor = () => {
    let Processor, frame = 0; const sent = [];
    class Base { constructor() { this.port = { postMessage: m => sent.push(m), onmessage: null }; } }
    run('module.exports=(registerProcessor,AudioWorkletProcessor,sampleRate,frameNow)=>{' + kit.source + '}', 'nodal-worklet.cjs')((_, c) => { Processor = c; }, Base, SR, () => frame);
    const p = new Processor({ processorOptions: { maxCost: 1e3, maxVoices: 8, tailCostScale: .75, separateLanes: true, separateKeyboard: true } });
    const outs = [0, 1, 2].map(() => [new Float32Array(128), new Float32Array(128)]);
    return { p, sent, outs, send: data => p.port.onmessage({ data }), now: () => frame / SR, run: () => { p.process([], outs); frame += 128; } };
  };
  return kit;
}
const SOUNDS = ['prism', 'ember', 'hollow', 'filament', 'reed', 'obsidian', 'troodle', 'v1:glass', 'v1:ember', 'v1:breath'];
/** One second with a bend, a release and a tail. `blocks`: lengths of the stretches it is rendered in. */
function play(kit, name, blocks) {
  const plan = kit.model.compile(kit.instrument(name)), voice = kit.kernel().voice(plan, { frequency: 196, velocity: .8, gain: .6, held: true }, SR);
  const left = new Float32Array(SR), right = new Float32Array(SR);
  for (let at = 0, i = 0; at < SR;) {
    if (at === 12288) voice.setFrequency(311); if (at === 30720) voice.noteOff();
    const stop = at < 12288 ? 12288 : at < 30720 ? 30720 : SR, n = Math.min(blocks[i++ % blocks.length], stop - at);
    voice.process(left, right, at, n); at += n;
  }
  return { left, right };
}
const measure = ({ left, right }) => { let energy = 0, side = 0, slope = 0; for (let i = 1; i < SR; i++) { energy += left[i] ** 2 + right[i] ** 2; side += (left[i] - right[i]) ** 2; slope += Math.abs(left[i] - left[i - 1]); } return [energy, side, slope]; };
if (process.argv[2] === '--print') {
  const kit = loadNodal(path.resolve(process.argv[3]));
  for (const name of SOUNDS) console.log(`  '${name}': [${measure(play(kit, name, [128])).map(x => +x.toPrecision(10)).join(', ')}],`);
  process.exit(0);
}
const { test } = require('node:test'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), kit = loadNodal(root);
const REFERENCE = {
  'prism': [95.20373299, 9.863056197, 120.8501846],
  'ember': [596.2439865, 9.209032483, 139.0136439],
  'hollow': [19.84175092, 1.127065582, 40.70306068],
  'filament': [108.9601992, 8.360162798, 81.53708764],
  'reed': [40.51228365, 3.24275148, 71.82616837],
  'obsidian': [195.2558291, 23.41660993, 125.8571675],
  'troodle': [85.02335107, 2.910269042, 61.21542082],
  'v1:glass': [2073.604913, 0, 157.5682198],
  'v1:ember': [1972.747022, 0, 87.18560845],
  'v1:breath': [225.5622645, 0, 63.94220797],
};
test('Nodal sounds exactly as before the faster kernels', () => {
  for (const name of SOUNDS) measure(play(kit, name, [128])).forEach((value, i) => assert.ok(Math.abs(value - REFERENCE[name][i]) <= 1e-6 * Math.max(1e-3, REFERENCE[name][i]), `${name} [${i}] ${value} instead of ${REFERENCE[name][i]}`));
});
test('Nodal: the length of the rendered stretches does not change the sound', () => {
  for (const name of SOUNDS) {
    const whole = play(kit, name, [128]), pieces = play(kit, name, [1, 37, 128, 5, 64, 16, 99]); let worst = 0;
    for (let i = 0; i < SR; i++) worst = Math.max(worst, Math.abs(whole.left[i] - pieces.left[i]), Math.abs(whole.right[i] - pieces.right[i]));
    assert.ok(worst < 1e-6, `${name}: ${worst}`);
  }
});
test('Nodal rehearsal reaches live, stored and clocked notes without an error, and leaves nothing playing', () => {
  for (const name of ['hollow', 'troodle', 'v1:ember']) {
    const q = kit.processor(), plan = kit.model.compile(kit.instrument(name)), types = new Set();
    q.send({ type: 'plan', id: 'r', plan, share: 'x' });
    for (const step of kit.steps('r', 220)) {
      const now = q.now() + .006;
      for (const m of step) { types.add(m.type); q.send({ ...m, ...(m.startSec == null ? {} : { startSec: m.startSec + now }), ...(m.holdClock ? { holdClock: { ...m.holdClock, startSec: now } } : {}) }); }
      for (let i = 0; i < 33; i++) q.run();
    }
    assert.deepEqual(q.sent.filter(m => m.type === 'error' || /-error$/.test(m.type)), []);
    for (const type of ['note', 'release', 'cut', 'stop', 'frequency', 'placement', 'hold-retrigger', 'hold-clock-update', 'nodal-hold-x']) assert.ok(types.has(type), type);
    const { metrics } = q.p;
    assert.ok(metrics.accepted >= 15 && metrics.rejected === 0 && metrics.holdReaderSwaps > 0 && metrics.holdGatedFrames > 0 && q.p.g2PcmPlayed > 0 && q.p.pcmHoldPlayed > 0, JSON.stringify(metrics));
    q.send({ type: 'stop' }); q.send({ type: 'forget', id: 'r' }); for (let i = 0; i < 8; i++) q.run();
    assert.ok(q.p.slots.every(slot => slot === null) && q.p.plans.size === 0);
    // The rehearsal processor takes the plan of the real one under its name, once.
    q.send({ type: 'plan', id: 'twin', like: 'x', paced: true }); assert.equal(q.sent.at(-1).type, 'stage-needed');
    q.send({ type: 'plan', id: 'again', like: 'x', paced: true }); assert.equal(q.sent.at(-1).type, 'error');
  }
});
test('Nodal: options in any shape end in one form', () => {
  const q = kit.processor(), plan = kit.model.compile(kit.instrument('hollow')), shape = new Set();
  q.send({ type: 'plan', id: 'p', plan });
  const forms = [{ frequency: 220, velocity: .7, gain: .5 }, { gain: 1, held: true, frequency: 220.5, seed: 3 }, { velocity: 1, durationSec: .2, frequency: 110, pitchCurve: [0, 1], gain: .4 }];
  forms.forEach((options, i) => { const message = { type: 'note', id: 'n' + i, planId: 'p', startSec: 0, options }; q.send(message); shape.add(Object.keys(message.options).join()); assert.equal(message.options.frequency, options.frequency); });
  assert.equal(shape.size, 1); assert.equal(q.p.metrics.accepted, 3);
});
test('only the Live Room rehearses, silently', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8'), player = read('src/nodal/04b_live_player_and_admission.js');
  assert.match(read('src/nodal/12_surface_runtime.js'), /rehearse:true/); assert.doesNotMatch(read('src/nodal/09_melodic_session.js'), /rehearse:true/);
  assert.match(player, /silence\.gain\.value=0/); assert.match(read('src/audio/07b_live_voice_host.js'), /silence\.gain\.value=0/); assert.match(read('src/post-oct/034-xen-room-psylab.js'), /silence\.gain\.value=0/);
});
test('rehearsals run one after the other, only while nobody plays, and start again after a touch', async () => {
  const host = fs.readFileSync(path.join(root, 'src/audio/07b_live_voice_host.js'), 'utf8'), at = host.indexOf('const __XenRehearsal='), end = host.indexOf('\n})();\n', at) + 6;
  let clock = 1e4; const on = {}, log = [];
  class AudioContext { constructor() { this.state = 'running'; } }
  // Time passes only in the waits of the code under test.
  const api = new Function('window', 'performance', 'setTimeout', 'AudioContext', 'console', host.slice(at, end) + ';return __XenRehearsal;')(
    { addEventListener: (type, act) => { on[type] = act; } }, { now: () => clock }, (act, ms) => setImmediate(() => { clock += ms; act(); }), AudioContext, { warn: (...a) => log.push('warn') });
  const ctx = new AudioContext(); let tries = 0, busy = 0;
  const job = name => async (calm, tidy) => {
    assert.equal(busy++, 0); assert.ok(calm()); log.push(name);
    if (name === 'a' && ++tries === 1) { on.pointerdown({ pointerId: 1 }); assert.equal(calm(), false); const from = clock; setImmediate(() => { clock += 5000; on.pointerup({ pointerId: 1 }); }); tidy(() => { assert.ok(clock - from > 1500); log.push('tidy'); }); busy--; return false; }
    await api.wait(100); busy--; if (name === 'b') throw Error('broken'); return true;
  };
  void api.run(ctx, job('a')); void api.run(ctx, job('b')); await api.run(ctx, job('c'));
  assert.deepEqual(log, ['a', 'tidy', 'a', 'b', 'warn', 'c']);
  on.keydown(); assert.equal(api.calm(), false); clock += 1600; assert.equal(api.calm(), true); api.touch(); assert.equal(api.calm(), false);
  clock += 1600; ctx.state = 'closed'; await api.run(ctx, job('closed')); await api.run({ state: 'running' }, job('offline'));
  assert.equal(log.length, 6);
});
test('Particles: every rehearsed grain is accepted, sounds and ends', async () => {
  const file = fs.readFileSync(path.join(root, 'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js'), 'utf8'), from = file.indexOf('const ore = `') + 13;
  const source = file.slice(from, file.indexOf('`', from)).split('export{')[0].replace(/currentFrame/g, 'frameNow()');
  let Processor, frame = 0, peak = 0, complete; const sent = {};
  new Function('registerProcessor', 'AudioWorkletProcessor', 'sampleRate', 'frameNow', source)((_, c) => { Processor = c; },
    class { constructor() { this.port = { postMessage: m => { const key = m.type + ':' + (m.reason ?? 'ok'); sent[key] = (sent[key] ?? 0) + 1; } }; } }, SR, () => frame);
  const processor = new Processor({ processorOptions: { session: 'rehearsal' } }), outs = [[new Float32Array(128)], [new Float32Array(128)]], nodes = { connect() {}, disconnect() {} };
  const rehearsal = { run: async (_, job) => { complete = await job(() => true, () => {}); },
    wait: async () => { for (let i = 0; i < 38; i++) { processor.process([], outs); for (const x of outs[0][0]) peak = Math.max(peak, Math.abs(x)); frame += 128; } } };
  const begin = file.indexOf('  rehearse() {'), body = file.slice(begin, file.indexOf('\n  async prepare()', begin));
  const ctx = { sampleRate: SR, get currentTime() { return frame / SR; }, destination: {}, createGain: () => ({ gain: {}, ...nodes }) };
  new Function('__XenRehearsal', 'AudioWorkletNode', 'return {' + body + '}')(rehearsal, function () { return { ...nodes, port: { postMessage: data => processor.port.onmessage({ data }) } }; }).rehearse.call({ ctx });
  while (complete === undefined) await new Promise(setImmediate);
  assert.equal(complete, true); assert.ok(peak > .1); assert.equal(sent['consumed:ok'], 80); assert.ok(sent['ended:ended'] > 60 && sent['ended:key-up-cut'] > 3); assert.equal(sent['released:ok'], 1);
  assert.ok(!Object.keys(sent).some(key => key.startsWith('fault')));
});
test('Schwebwerk: the rehearsal ends, stays finite and does not touch the playing engine', () => {
  const { engineModule } = loadTs('src/ts/schwebwerk/engine.ts'), M = engineModule();
  const render = rehearse => {
    const engine = new M.Engine(SR), rehearsal = new M.Rehearsal(SR), outs = Array.from({ length: M.HANDS * 2 }, () => new Float32Array(M.BLOCK)), heard = [];
    engine.noteOn(1, 220, .8, 0); engine.noteOn(2, 331, .8, 0);
    for (let i = 0; i < 600; i++) { if (rehearse) rehearsal.step(); engine.renderHands(outs, 0, M.BLOCK, []); heard.push(...outs[0]); }
    return heard;
  };
  const alone = render(false); assert.ok(alone.some(x => Math.abs(x) > .01)); assert.deepEqual(render(true), alone);
  const rehearsal = new M.Rehearsal(SR); let steps = 0; while (!rehearsal.done && steps < 1e4) { rehearsal.step(); steps++; }
  assert.ok(rehearsal.done && steps > 500 && steps < 3000, String(steps));
  assert.ok(rehearsal.outs.every(out => out.every(Number.isFinite)));
});
test('Schwebwerk: settings keep one form, whatever a sound brings', () => {
  const { engineModule } = loadTs('src/ts/schwebwerk/engine.ts'), M = engineModule(), engine = new M.Engine(SR), hand = engine.hands[0], before = hand.params;
  const keys = Object.keys(before).join();
  engine.set({ decay: 2, pattern: [1, 1.5, 2], spectrum: [1, 2.7] }, 0); engine.set({ spectrum: [1, 2, 3, 4], listen: 'own', beat: 3 }, 0);
  assert.equal(hand.params, before); assert.equal(Object.keys(hand.params).join(), keys); assert.equal(hand.params.beat, 3); assert.equal(hand.params.decay, 2); assert.equal(hand.params.listen, 'own');
});
