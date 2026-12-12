'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function desktop() {
  const calls = [], frames = [];
  let now = 100;
  const sandbox = {
    __XenDesktop: { isDesktop: true },
    performance: { now: () => now },
    requestAnimationFrame: fn => frames.push(fn),
    fetch: (url, opts) => new Promise(resolve => {
      const header = new DataView(opts.body);
      calls.push({
        start: header.getInt32(36, true),
        async reply(bytes = 64 * 8) {
          resolve({ ok: true, arrayBuffer: () => new Uint8Array(bytes).fill(17).buffer });
          await new Promise(done => setImmediate(done));
        },
      });
    }),
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/post-oct/015d-xen-wave-spectral-w01.js'), 'utf8'), sandbox);
  const spec = sandbox.__XenWaveSpectral;
  const asset = { sampleRate: 48000, monoSamples: new Float32Array(48000) };
  function view(start, source = asset) {
    return spec.levels(source, [source.monoSamples], { startSec: start / 48000, durationSec: 0.1 }, 64, 8);
  }
  return { calls, spec, asset, view, step: () => frames.shift()?.(), frames, advance: ms => { now += ms; } };
}

test('Desktop spectrogram bounds pan requests and prefers the newest viewport', async () => {
  const { calls, view, frames, step, advance, spec } = desktop();
  for (let i = 0; i < 8; ++i) view(i * 5000);
  assert.equal(calls.length, 2);
  step();
  assert.equal(frames.length, 0, 'no busy polling while both native workers are occupied');
  await calls[0].reply();
  step();
  assert.equal(calls[2].start, 35000);
  advance(5000);
  await calls[1].reply();
  await calls[2].reply();
  step();
  assert.equal(calls.length, 3, 'stale jobs discarded before sending any PCM');
  assert.equal(spec.isBusy(), false);
  assert.ok(view(35000).levels.every(x => x === 17));
});

test('Bad native response falls back to JS without releasing another job’s slot', async () => {
  const { calls, view, step, spec } = desktop();
  const first = view(0);
  view(5000);
  await calls[0].reply(0);
  step();
  assert.ok(first.complete && first.levels.every(x => x === 0));
  assert.equal(spec.isBusy(), true);
  await calls[1].reply();
  assert.equal(spec.isBusy(), false);
});

test('Applying an in-flight spectral preview does not leave the committed view pending', async () => {
  const { calls, asset, spec, view } = desktop();
  const preview = view(0);
  const committed = { ...asset, monoSamples: asset.monoSamples.slice() };
  assert.ok(spec.adoptState(asset, committed));
  const result = view(0, committed);
  assert.equal(calls.length, 2);
  await calls[1].reply();
  assert.ok(result.complete && !preview.complete);
  await calls[0].reply();
  assert.deepEqual(result.levels, preview.levels);
});
