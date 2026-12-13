'use strict';
// Diagnostic handoff for PATCHPLAN_NEON_2026-12-13. Uses the actual shim,
// command recorder, xg_render and Wave renderer, without a WebView or device.
// node tools/native-ab/neon_contracts.cjs path/to/xg_render [--check]
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '../..');
const renderer = process.argv[2];
const rate = 48000;
const results = [];
function check(name, actual, expected, details = {}) {
  results.push({ name, actual, expected, pass: JSON.stringify(actual) === JSON.stringify(expected), ...details });
}
function load(file, env) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), env, { filename: file });
  return env;
}
function setup() {
  let ms = 100;
  const { __xenNativeAudioShim: shim } = load('native/desktop/Resources/native_audio_shim.js', {
    performance: { now: () => ms }, EventTarget, Event, DOMException, btoa, atob, console,
    setTimeout, clearTimeout, queueMicrotask,
  });
  const tr = shim.createRecordTransport();
  const ctx = new shim.NativeAudioContext({ sampleRate: rate }, tr);
  return { shim, ctx, tr, advance: delta => { ms += delta; } };
}

function pcmCase(dir, name, index, mode, delay) {
  const { ctx, tr, advance } = setup();
  const pcm = new Float32Array(4096);
  const buffer = { length: pcm.length, sampleRate: rate, numberOfChannels: 1, getChannelData: () => pcm };
  const make = () => {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(ctx.destination);
    return node;
  };
  const first = make();
  if (mode === 'two') first.start(0, 0, 256 / rate);
  advance(delay);
  pcm[index] = 0.75;
  if (mode === 'two') make().start(256 / rate);
  else first.start();
  ctx._flush();
  const input = path.join(dir, 'input.json'), output = path.join(dir, 'output.f32');
  fs.writeFileSync(input, JSON.stringify({ sampleRate: rate, channels: 2, length: 512, commands: tr.log }));
  execFileSync(renderer, [input, output], { timeout: 10000 });
  const bytes = fs.readFileSync(output);
  assert.equal(bytes.length, 512 * 8);
  const sample = i => bytes.readFloatLE(i * 8);
  const actual = mode === 'two' ? [sample(index), sample(256 + index)] : [sample(index)];
  check(name, actual, mode === 'two' ? [0, 0.75] : [0.75], {
    uploads: tr.log.filter(c => c[0] === 'buffer').length,
    order: tr.log.filter(c => c[0] === 'buffer' || c[0] === 'start' || (c[0] === 'prop' && c[2] === 'buffer'))
      .map(c => c[0] === 'prop' ? 'bind' : c[0]),
  });
}

async function holdCase(name, scenario, expected) {
  const { shim, ctx, tr } = setup();
  const uploads = [];
  tr.uploadBlobAsync = () => new Promise(resolve => uploads.push(resolve));
  ctx.audioWorklet._processors.set('test', []);
  const { port } = new shim.NativeAudioWorkletNode(ctx, 'test');
  const post = (type, id, revision) => port.postMessage({
    type, id, epoch: 1, revision,
    ...(type === 'HOLD_TIMBRE' ? { tap: { ch: [{ buf: new Float32Array(4096) }] } } : {}),
  });
  const timbre = (id, rev) => post('HOLD_TIMBRE', id, rev);
  timbre(1, 1);
  assert.equal(uploads.length, 1, 'expected a delayed blob');
  scenario(post, timbre, port);
  for (let i = 0; uploads.length; ++i) {
    assert.ok(i < 12, 'upload queue failed to drain');
    uploads.shift()(true);
    await new Promise(resolve => setImmediate(resolve));
  }
  ctx._flush();
  const sent = tr.log.filter(c => c[0] === 'port').map(c => JSON.parse(c[2]));
  const keys = sent.filter(e => e.type === 'HOLD_TIMBRE').map(e => e.id + '/' + e.revision);
  check(name, keys.sort(), expected.slice().sort(), { sequence: sent.map(e => e.type + '/' + e.id) });
}

function spectrum() {
  const frames = [];
  const { __XenWaveSpectral: spec } = load('src/post-oct/015d-xen-wave-spectral-w01.js', {
    performance: { now: () => 10 }, requestAnimationFrame: cb => frames.push(cb),
  });
  const monoSamples = new Float32Array(rate);
  for (const i of [5000, 7700, 8100, 9300, 10200]) monoSamples[i] = 1;
  const asset = () => ({ monoSamples, sampleRate: rate });
  function view(source, start) {
    const e = spec.levels(source, [monoSamples], { startSec: start / rate, durationSec: 8192 / rate }, 64, 32);
    const reused = e.done;
    for (let i = 0; frames.length && i < 100; ++i) frames.shift()();
    assert.ok(e.complete && e.done === 64);
    return { reused, levels: e.levels.slice() };
  }
  for (const shift of [128, 32]) {
    const source = asset();
    view(source, 4096);
    const warm = view(source, 4096 + shift), cold = view(asset(), 4096 + shift);
    assert.equal(cold.reused, 0);
    const changed = warm.levels.reduce((n, value, i) => n + (value !== cold.levels[i]), 0);
    check('pan-' + shift, changed, 0, { reused: warm.reused, pixels: cold.levels.length });
  }
}

async function main() {
  if (!renderer || !fs.existsSync(renderer)) throw Error('Pass the xg_render executable as the first argument.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-neon-'));
  try {
    pcmCase(dir, 'different-source-control', 64, 'two', 5);
    pcmCase(dir, 'different-source-unsampled', 1, 'two', 5);
    pcmCase(dir, 'same-source-immediate', 64, 'same', 0);
    pcmCase(dir, 'same-source-delayed', 64, 'same', 5);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  await holdCase('stop-own', post => post('HOLD_STOP', 1), []);
  await holdCase('stop-other', post => post('HOLD_STOP', 2), ['1/1']);
  await holdCase('next-gesture', (post, timbre) => {
    post('HOLD_STOP', 1);
    post('HOLD_PLAN', 2);
    post('HOLD_COMMIT', 2);
    timbre(2, 1);
  }, ['2/1']);
  await holdCase('independent-gestures', (_, timbre) => {
    timbre(2, 1);
    timbre(3, 1);
  }, ['1/1', '2/1', '3/1']);
  await holdCase('closed', (_, timbre, port) => { timbre(1, 2); port.close(); }, []);
  spectrum();
  for (const result of results) console.log(JSON.stringify(result));
  if (process.argv.includes('--check') && results.some(r => !r.pass)) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 2; });
