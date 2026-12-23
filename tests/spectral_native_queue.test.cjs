'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function desktop() {
  const calls = [], cancels = [], frames = [];
  let now = 100;
  const sandbox = {
    __XenDesktop: { isDesktop: true },
    AbortController,
    performance: { now: () => now },
    requestAnimationFrame: fn => frames.push(fn),
    fetch: (url, opts) => {
      if (String(url).startsWith('/__xen_dsp_cancel')) {
        cancels.push({
          url: String(url),
          session: opts?.headers?.['X-Xen-Session'] || '',
          jobId: opts?.headers?.['X-Xen-Job-Id'] || '',
        });
        return Promise.resolve({ ok: true, json: async () => ({ ok: true, matched: true }) });
      }
      return new Promise((resolve, reject) => {
        const header = new DataView(opts.body);
        const entry = {
          start: header.getInt32(36, true),
          width: header.getUint32(44, true),
          headers: opts.headers || {},
          signal: opts.signal || null,
          aborted: false,
          async reply(bytes = header.getUint32(44, true) * header.getUint32(48, true), fill = 17) {
            resolve({ ok: true, arrayBuffer: () => new Uint8Array(bytes).fill(fill).buffer });
            await new Promise(done => setImmediate(done));
          },
          async fail(err = new Error('network down')) {
            reject(err);
            await new Promise(done => setImmediate(done));
          },
        };
        if (opts.signal) {
          opts.signal.addEventListener('abort', () => { entry.aborted = true; });
        }
        calls.push(entry);
      });
    },
  };
  sandbox.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/post-oct/015d-xen-wave-spectral-w01.js'), 'utf8'), sandbox);
  const spec = sandbox.__XenWaveSpectral;
  const asset = { sampleRate: 48000, monoSamples: new Float32Array(48000) };
  function view(start, source = asset, width = 64, height = 8, durationSec = 0.1, opts = {}) {
    return spec.levels(source, [source.monoSamples], { startSec: start / 48000, durationSec }, width, height, opts);
  }
  return { calls, cancels, spec, asset, view, step: () => frames.shift()?.(), frames, advance: ms => { now += ms; } };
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

test('P08a: adoptState resets nativeFailed/nativeCancelled and removeOwner unsubscribes dormant WeakMap assets', async () => {
  const { calls, asset, spec, view, step } = desktop();
  // 1) Error -> adoption: failed native entry must not poison adopted committed asset
  const failed = view(0);
  await calls[0].fail(new Error('transient 500'));
  assert.equal(failed.nativeFailed, true);
  const committed = { sampleRate: 48000, monoSamples: asset.monoSamples.slice() };
  assert.ok(spec.adoptState(asset, committed));
  const adopted = view(0, committed);
  assert.equal(adopted.nativeFailed, false, 'adoptState resets nativeFailed');
  assert.equal(adopted.nativeCancelled, false, 'adoptState resets nativeCancelled');
  assert.equal(calls.length, 2, 'adopted entry is eligible for native fetch again');
  await calls[1].reply();
  assert.equal(adopted.complete, true);

  // 2) Dormant WeakMap asset (no stateKey): removeOwner must detach before reactivation
  const dormant = { sampleRate: 48000, monoSamples: new Float32Array(48000) };
  let ownerCalls = 0;
  const owner = () => { ownerCalls++; };
  spec.setPaused(true);
  spec.levels(dormant, [dormant.monoSamples], { startSec: 0, durationSec: 0.1 }, 32, 8, { onProgress: owner });
  // Expire from queue while dormant in WeakMap cache
  spec.setPaused(false);
  // Immediately detach owner before entry finishes
  spec.removeOwner(owner);
  for (let i = 0; i < 8; i++) step();
  // Reactivate same dormant asset without re-registering owner
  spec.levels(dormant, [dormant.monoSamples], { startSec: 0, durationSec: 0.1 }, 32, 8);
  for (let i = 0; i < 8; i++) step();
  assert.equal(ownerCalls, 0, 'detached owner must never be called after dormant WeakMap asset reactivation');
});

test('P08b: small missing strip (60 of 1200 cols) finishes in JS without full native resend and matches fresh full build', async () => {
  const { calls, spec, step } = desktop();
  const sr = 48000;
  const pcm = new Float32Array(sr);
  for (let i = 0; i < sr; i++) pcm[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / sr);
  const baseAsset = { sampleRate: sr, monoSamples: pcm };
  const editedAsset = { sampleRate: sr, monoSamples: pcm.slice() };

  // Build initial 1200x8 entry in JS (pause native by letting non-desktop or seedFrom)
  // First seed baseAsset via JS fallback after a single native failure, then seedFrom into editedAsset with 60 dirty cols
  const base = spec.levels(baseAsset, [pcm], { startSec: 0, durationSec: 1.0 }, 1200, 8);
  assert.equal(calls.length, 1);
  await calls[0].fail(new Error('force js baseline'));
  let guard = 0;
  while (!base.complete && guard++ < 400) step();
  assert.equal(base.complete, true);

  // Dirty only 5% (60 columns of 1200): 1140 exact columns preserved, 60 missing (>= 48 threshold)
  const seeded = spec.seedFrom(baseAsset, editedAsset, 0, Math.round(sr * 0.04));
  assert.equal(seeded, 1);
  const callsBefore = calls.length;
  const partial = spec.levels(editedAsset, [editedAsset.monoSamples], { startSec: 0, durationSec: 1.0 }, 1200, 8);
  assert.equal(calls.length, callsBefore, 'small remaining strip (<=5% of 1200 cols) uses bounded JS instead of full-width native IPC');
  assert.ok(partial.done >= 1100 && partial.width - partial.done >= 48, 'seeded view had >=48 missing columns with >1100 exact preserved');
  guard = 0;
  while (!partial.complete && guard++ < 400) step();
  assert.equal(partial.complete, true);
  assert.deepEqual(Array.from(partial.levels), Array.from(base.levels), 'final image matches fresh full JS build bit-for-bit');
});

test('P08c: idempotent abort fires AbortController, notifies /__xen_dsp_cancel, ignores late response, and never restarts JS fallback or pumps while paused', async () => {
  const { calls, cancels, spec, view, frames, step } = desktop();
  const pooled = new Float32Array(48000);
  const asset = { sampleRate: 48000, monoSamples: pooled };
  const entry = view(0, asset);
  assert.equal(calls.length, 1);
  assert.equal(spec.stats().nativeInFlight, 1);
  assert.equal(spec.stats().nativeRunning, 1);
  assert.ok(calls[0].headers['X-Xen-Session'], 'session header attached');
  assert.ok(calls[0].headers['X-Xen-Job-Id'], 'job-id header attached');

  // Pause, then retire twice (idempotent) while native request is still in-flight
  spec.setPaused(true);
  const r1 = spec.retire([pooled]);
  const r2 = spec.retire([pooled]);
  assert.equal(r1, 1);
  assert.equal(r2, 0, 'second retire is an idempotent no-op');
  assert.equal(calls[0].aborted, true, 'AbortController signal fired on retire');
  assert.equal(cancels.length, 1, 'server cancel sent once for aborted job');
  assert.equal(cancels[0].session, calls[0].headers['X-Xen-Session'], 'cancel carries matching session');
  assert.equal(cancels[0].jobId, calls[0].headers['X-Xen-Job-Id'], 'cancel carries matching job-id');
  assert.equal(frames.length, 0, 'cancel during pause schedules no frames');

  // Late response arrives after retire -> must be ignored and must not mark complete or re-queue
  await calls[0].reply(64 * 8, 99);
  assert.equal(entry.complete, false, 'late response after abort is ignored');
  assert.equal(entry.levels.every(x => x === 0), true, 'aborted entry levels untouched by late response');
  assert.equal(entry.nativeFailed, false, 'intentional abort does not set nativeFailed');
  assert.equal(spec.stats().nativeInFlight, 0, 'finally releases exact request handle');
  assert.equal(spec.stats().nativeRunning, 0, 'nativeRunning drops to 0 after request finishes');
  assert.equal(spec.stats().queued, 0, 'intentional abort never restarts JS fallback');
  assert.equal(frames.length, 0, 'still paused: no frames scheduled');

  // Also test AbortError rejection does not trigger JS fallback
  spec.setPaused(false);
  const pooled2 = new Float32Array(48000);
  const asset2 = { sampleRate: 48000, monoSamples: pooled2 };
  const entry2 = view(0, asset2);
  assert.equal(calls.length, 2);
  spec.retire([pooled2]);
  assert.equal(cancels.length, 2, 'second job cancel notified to server');
  const abortErr = new Error('aborted');
  abortErr.name = 'AbortError';
  await calls[1].fail(abortErr);
  step();
  assert.equal(entry2.complete, false);
  assert.equal(entry2.nativeFailed, false);
  assert.equal(spec.isBusy(), false);
  assert.equal(spec.stats().nativeRunning, 0);
});
