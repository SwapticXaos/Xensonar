'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const TRANSPORT_SRC = fs.readFileSync(
  path.join(__dirname, '..', 'native', 'desktop', 'Resources', 'native_audio_transport.js'),
  'utf8'
);
const SHIM_SRC = fs.readFileSync(
  path.join(__dirname, '..', 'native', 'desktop', 'Resources', 'native_audio_shim.js'),
  'utf8'
);

function createDeferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function flushMicrotasks(n = 8) {
  let p = Promise.resolve();
  for (let i = 0; i < n; i++) p = p.then(() => {});
  return p;
}

function loadTransportHarness(opts = {}) {
  const emitted = [];
  const fetchCalls = [];
  const xhrCalls = [];
  const listeners = new Map();

  class FakeXHR {
    open(method, url, async) {
      this.method = method;
      this.url = url;
      this.async = async;
      this.headers = {};
      this.status = 0;
    }
    setRequestHeader(k, v) { this.headers[k] = v; }
    send(body) {
      const bytes = body instanceof ArrayBuffer ? new Uint8Array(body.slice(0)) : new Uint8Array(0);
      const entry = { method: this.method, url: this.url, async: this.async, headers: this.headers, bytes };
      xhrCalls.push(entry);
      if (typeof opts.onXhr === 'function') {
        this.status = opts.onXhr(entry);
      } else {
        this.status = 200;
      }
    }
  }

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    AbortController,
    Uint8Array,
    Uint32Array,
    Float32Array,
    ArrayBuffer,
    Map,
    Set,
    Promise,
    Math,
    Date,
    JSON,
    Number,
    String,
    Array,
    Object,
    RegExp,
    encodeURIComponent,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    localStorage: {
      _m: new Map(Object.entries(opts.storage || {})),
      getItem(k) { return this._m.has(k) ? this._m.get(k) : null; },
      setItem(k, v) { this._m.set(k, String(v)); },
    },
    XMLHttpRequest: FakeXHR,
    fetch: (url, init = {}) => {
      const bodyBytes = init.body instanceof ArrayBuffer ? new Uint8Array(init.body.slice(0)) : new Uint8Array(0);
      const def = createDeferred();
      const rec = { url, init, bodyBytes, aborted: false, deferred: def };
      if (init.signal) {
        init.signal.addEventListener('abort', () => {
          rec.aborted = true;
          def.reject(new Error('AbortError'));
        });
      }
      fetchCalls.push(rec);
      if (typeof opts.onFetch === 'function') {
        const result = opts.onFetch(rec);
        if (result !== undefined) return result;
      }
      return def.promise;
    },
    __xenDesktopToken: opts.token !== undefined ? opts.token : 'tok-p13',
    __xenNativeAudioInfo: Object.assign({
      sampleRate: 48000,
      defaultOn: true,
      worklets: true,
      force: true,
    }, opts.info || {}),
    __JUCE__: opts.delayBackend ? undefined : {
      backend: {
        addEventListener(name, fn) { listeners.set(name, fn); },
        emitEvent(name, msg) { emitted.push({ name, msg }); },
      },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  vm.runInNewContext(TRANSPORT_SRC, sandbox, { filename: 'native_audio_transport.js' });
  return {
    sandbox,
    transport: sandbox.__xenNativeAudioTransport,
    emitted,
    fetchCalls,
    xhrCalls,
    attachBackend() {
      sandbox.__JUCE__ = {
        backend: {
          addEventListener(name, fn) { listeners.set(name, fn); },
          emitEvent(name, msg) { emitted.push({ name, msg }); },
        },
      };
    },
  };
}

function installNativeShim(h) {
  Object.assign(h.sandbox, {
    queueMicrotask,
    performance: { now: () => 0, timeOrigin: 0 },
    DOMException: globalThis.DOMException,
    Event: globalThis.Event,
    EventTarget: globalThis.EventTarget,
    AudioBuffer: class AudioBuffer {
      constructor({ numberOfChannels = 1, length = 1, sampleRate = 48000 }) {
        this.numberOfChannels = numberOfChannels;
        this.length = length;
        this.sampleRate = sampleRate;
        this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      }
      getChannelData(i) { return this._ch[i]; }
    },
    AudioContext: function FakeNativeAC() {},
    __xenNativeAudioAutoInstall: true,
  });
  vm.runInNewContext(SHIM_SRC, h.sandbox, { filename: 'native_audio_shim.js' });
  return h.sandbox;
}

test('P13: slow opt-in async PCM upload holds dependent start/stop/run until confirmed and preserves immutable snapshot', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 16 },
  });
  const t = h.transport;

  t.open(1, { sampleRate: 48000 });
  t.post(1, JSON.stringify([['create', 10, 'buffersource', {}]]));

  const ch0 = new Float32Array(16).fill(0.75);
  t.upload(1, 100, 48000, 16, [ch0]);
  // Immediately mutate caller PCM after upload() call: in-flight snapshot must remain 0.75!
  ch0.fill(-0.5);

  // Enqueue dependent bind + start + suspend + resume while upload is still slow/in-flight.
  t.post(1, JSON.stringify([['prop', 10, 'buffer', 100], ['start', 10, 0, null, null]]));
  t.suspend(1);
  t.resume(1);

  // Earlier open + create must already be sent BEFORE the upload; dependent post/suspend/resume MUST wait!
  assert.deepEqual(
    h.emitted.map((e) => e.msg.t),
    ['open', 'post'],
    'earlier commands flush first; dependent start/suspend/resume wait behind slow upload'
  );
  assert.equal(h.fetchCalls.length, 1);
  assert.equal(t.getContextState(1).resources[100].state, 'uploading');
  assert.equal(t.getContextState(1).resources[100].version, 1);

  // Inspect uploaded snapshot bytes: must still contain 0.75, not mutated -0.5.
  const sentFloats = new Float32Array(
    h.fetchCalls[0].bodyBytes.buffer,
    h.fetchCalls[0].bodyBytes.byteOffset,
    h.fetchCalls[0].bodyBytes.byteLength / 4
  );
  assert.equal(sentFloats.length, 16);
  for (let i = 0; i < 16; i++) assert.equal(sentFloats[i], 0.75);

  // Confirm upload completion -> dependent post, suspend, resume flush in exact FIFO order.
  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  assert.deepEqual(
    h.emitted.map((e) => e.msg.t === 'run' ? (e.msg.on ? 'resume' : 'suspend') : e.msg.t),
    ['open', 'post', 'post', 'suspend', 'resume']
  );
  assert.equal(t.getContextState(1).resources[100].ready, true);
  assert.equal(t.stats().completedUploads, 1);
});

test('P13: failed async upload retries once without double-apply and falls back cleanly on repeated failure', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 16, asyncUploadRetries: 1, asyncUploadFallback: true },
  });
  const t = h.transport;

  t.open(1, { sampleRate: 48000 });
  const ch0 = new Float32Array(16).fill(0.25);
  t.upload(1, 200, 48000, 16, [ch0]);
  t.post(1, JSON.stringify([['prop', 10, 'buffer', 200], ['start', 10, 0, null, null]]));

  assert.equal(h.fetchCalls.length, 1);
  // First attempt fails with HTTP 503 -> triggers single retry while keeping dependent post blocked.
  h.fetchCalls[0].deferred.resolve({ status: 503 });
  await flushMicrotasks();

  assert.equal(h.fetchCalls.length, 2, 'retry dispatched once');
  assert.equal(t.stats().retries, 1);
  assert.equal(t.stats().bufferedPcmBytes, 64, 'retry reuses the same reservation');
  assert.deepEqual(h.emitted.map((e) => e.msg.t), ['open'], 'dependent post still blocked during retry');

  // Second attempt rejects -> falls back to legacy JSON upload once, then flushes dependent post.
  h.fetchCalls[1].deferred.reject(new Error('network down'));
  await flushMicrotasks();

  assert.deepEqual(h.emitted.map((e) => e.msg.t), ['open', 'upload', 'post']);
  assert.equal(t.stats().failedUploads, 1);
  assert.equal(t.stats().fallbacks, 1);
  assert.equal(t.stats().bufferedPcmBytes, 0);
  assert.equal(t.getContextState(1).resources[200].ready, true);

  // Stale extra resolve cannot double-apply or re-emit anything.
  const countBefore = h.emitted.length;
  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();
  assert.equal(h.emitted.length, countBefore);
});

test('P13: out-of-order upload versions, global job/byte limits, and close() abort discarding pending dependents', async () => {
  const errors = [];
  const h = loadTransportHarness({
    info: {
      asyncLargePcm: true,
      asyncPcmMinFloats: 16,
      maxInFlightUploads: 1,
      maxInFlightBytes: 128,
      asyncUploadRetries: 0,
      asyncUploadFallback: false,
      onUploadError: (e) => errors.push(e),
    },
  });
  const t = h.transport;

  // Context 1 and Context 2 both upload; maxInFlightUploads=1 holds ctx 2 behind ctx 1.
  t.open(1, { sampleRate: 48000 });
  t.open(2, { sampleRate: 48000 });
  t.upload(1, 300, 48000, 16, [new Float32Array(16).fill(0.1)]);
  t.post(1, JSON.stringify([['start', 1, 0, null, null]]));
  t.upload(2, 301, 48000, 16, [new Float32Array(16).fill(0.2)]);
  t.post(2, JSON.stringify([['start', 2, 0, null, null]]));

  assert.equal(h.fetchCalls.length, 1, 'maxInFlightUploads=1 bounds concurrent async uploads');
  assert.equal(t.stats().inFlightUploads, 1);
  assert.equal(t.stats().inFlightBytes, 64);

  // Close context 1 while its upload is in flight: must abort fetch, discard ctx 1's dependent start,
  // emit close for ctx 1, and immediately release the budget slot so ctx 2 starts!
  t.close(1);
  await flushMicrotasks();

  assert.equal(h.fetchCalls[0].aborted, true, 'in-flight upload aborted on close()');
  assert.equal(t.stats().discardedOnClose, 1, 'pending dependent post discarded cleanly on close()');
  assert.equal(t.getContextState(1), null, 'closed context cleaned up after emitting close');
  assert.equal(h.fetchCalls.length, 2, 'ctx 2 upload immediately acquired freed budget slot');

  const ctx1Events = h.emitted.filter((e) => e.msg.c === 1).map((e) => e.msg.t);
  assert.deepEqual(ctx1Events, ['open', 'close'], 'start never leaked after close()');

  // Now fail ctx 2 in fail-fast mode (no fallback): dependent start must be discarded, onUploadError fired.
  h.fetchCalls[1].deferred.resolve({ status: 500 });
  await flushMicrotasks();
  assert.equal(errors.length, 1);
  assert.equal(errors[0].cid, 2);
  assert.equal(errors[0].id, 301);
  assert.equal(t.stats().discardedOnError, 1);
  const ctx2Events = h.emitted.filter((e) => e.msg.c === 2).map((e) => e.msg.t);
  assert.deepEqual(ctx2Events, ['open'], 'dependent start discarded after unrecovered upload failure');
});

test('P13: buffered bytes include PCM waiting behind a slow upload', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 16, maxBufferedPcmBytes: 96 },
  });
  const t = h.transport;
  t.open(1, {});
  t.upload(1, 60, 48000, 16, [new Float32Array(16)]);
  const queuedSamples = new Float32Array(8).fill(0.75);
  t.upload(1, 61, 48000, 8, [queuedSamples]);
  queuedSamples.fill(0);

  assert.equal(t.stats().bufferedPcmBytes, 96);
  assert.equal(t.stats().inFlightBytes, 64);
  assert.throws(() => t.upload(1, 61, 48000, 8, [queuedSamples]), /PCM upload queue is full/);
  assert.equal(t.getContextState(1).resources[61].version, 1, 'rejection preserves the admitted revision');
  assert.equal(t.stats().bufferedPcmBytes, 96);
  assert.equal(t.stats().rejectedPcmUploads, 1);

  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();
  const queuedUpload = h.emitted.find(({ msg }) => msg.t === 'upload' && msg.id === 61);
  assert.ok(queuedUpload, 'small upload stays behind the older async upload');
  const snapshot = Buffer.from(queuedUpload.msg.ch[0], 'base64');
  assert.equal(snapshot.readFloatLE(0), 0.75);
  assert.equal(t.stats().bufferedPcmBytes, 0);
  t.upload(1, 61, 48000, 8, [queuedSamples]);
  assert.equal(t.getContextState(1).resources[61].version, 2, 'caller may retry after capacity returns');
});

test('P13: admission counts operations and releases them on failure and close', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 1, maxBufferedPcmUploads: 2,
      asyncUploadFallback: false, asyncUploadRetries: 0 },
  });
  const t = h.transport;
  t.open(1, {});
  t.open(2, {});
  const channels = [new Float32Array(16)];
  t.upload(1, 60, 48000, 16, channels);
  t.upload(1, 61, 48000, 16, channels);
  assert.throws(() => t.upload(2, 62, 48000, 16, channels), /PCM upload queue is full/);
  assert.equal(t.stats().bufferedPcmUploads, 2);

  h.fetchCalls[0].deferred.resolve({ status: 500 });
  await flushMicrotasks();
  assert.equal(t.getContextState(1).resources[61].state, 'aborted');
  assert.equal(t.stats().bufferedPcmBytes, 0);
  assert.equal(h.fetchCalls.length, 1, 'an operation discarded as dependent cannot begin later');

  t.upload(2, 62, 48000, 16, channels);
  t.upload(2, 63, 48000, 16, channels);
  t.close(2);
  await flushMicrotasks();
  assert.equal(h.fetchCalls[1].aborted, true);
  assert.equal(t.stats().bufferedPcmBytes, 0);
  assert.equal(t.stats().bufferedPcmUploads, 0);
  assert.equal(t.stats().inFlightBytes, 0);
  assert.equal(t.getContextState(2), null);
});

test('P13: a rejected buffer assignment or start can be retried', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 1, maxBufferedPcmUploads: 1 },
  });
  const { AudioContext } = installNativeShim(h);
  const ctx = new AudioContext({ sampleRate: 48000 });
  const convolver = ctx.createConvolver();
  const source = ctx.createBufferSource();
  const audio = ctx.createBuffer(1, 16, 48000);
  source.buffer = audio;

  h.transport.open(20, {});
  h.transport.upload(20, 1, 48000, 16, [new Float32Array(16)]);
  assert.throws(() => { convolver.buffer = audio; }, /PCM upload queue is full/);
  assert.equal(convolver.buffer, null);
  assert.throws(() => source.start(), /PCM upload queue is full/);

  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();
  convolver.buffer = audio;
  source.start();
  assert.equal(convolver.buffer, audio);
  assert.equal(h.fetchCalls.length, 2, 'both nodes share the admitted audio revision');
  h.fetchCalls[1].deferred.resolve({ status: 200 });
  await flushMicrotasks();
  const commands = h.emitted.filter(({ msg }) => msg.t === 'post').flatMap(({ msg }) => JSON.parse(msg.j));
  assert.equal(commands.filter(cmd => cmd[0] === 'start').length, 1);
});

test('P13: default mode keeps existing sync XHR / legacy JSON path and binary Float32 curves fall back cleanly when offline', async () => {
  // 1. Default transport (asyncLargePcm off) uses sync XHR for >65536 floats without invoking fetch.
  const h = loadTransportHarness({});
  const t = h.transport;
  t.open(1, { sampleRate: 48000 });
  t.upload(1, 50, 48000, 70000, [new Float32Array(70000)]);
  assert.equal(h.fetchCalls.length, 0, 'default mode never uses async fetch for PCM');
  assert.equal(h.xhrCalls.length, 1, 'default mode keeps existing sync XHR for large buffers');
  assert.equal(h.xhrCalls[0].async, false);

  // 2. Shim + transport binary Float32 curve transfer for >=256 floats vs inline JSON for <256 floats.
  const shimSandbox = installNativeShim(h);

  const ctx = new shimSandbox.AudioContext({ sampleRate: 48000 });
  const gain = ctx.createGain();
  const shaper = ctx.createWaveShaper();

  // Small curve (<256 floats) stays inline JSON array
  gain.gain.setValueCurveAtTime(new Float32Array([0, 0.5, 1]), 0, 0.1);
  // Large curve (>=256 floats) uses binary Float32 blob sideband + $f32blob reference
  const bigCurve = new Float32Array(512);
  for (let i = 0; i < 512; i++) bigCurve[i] = i / 511;
  gain.gain.setValueCurveAtTime(bigCurve, 0.2, 0.5);
  shaper.curve = bigCurve.subarray(16, 300); // 284 floats >= 256 with non-zero byteOffset

  ctx._flush();

  const blobXhrs = h.xhrCalls.filter((x) => x.url.startsWith('/__xen_blob'));
  assert.equal(blobXhrs.length, 2, 'large setValueCurve and WaveShaper curve uploaded via binary blob');
  assert.equal(blobXhrs[0].bytes.byteLength, 512 * 4);
  assert.equal(blobXhrs[1].bytes.byteLength, 284 * 4);
  const shaperSent = new Float32Array(
    blobXhrs[1].bytes.buffer,
    blobXhrs[1].bytes.byteOffset,
    blobXhrs[1].bytes.byteLength / 4
  );
  assert.ok(Math.abs(shaperSent[0] - (16 / 511)) < 1e-6, 'subarray byteOffset preserved accurately');
  assert.ok(Math.abs(shaperSent[283] - (299 / 511)) < 1e-6, 'subarray length preserved accurately');

  const postMsgs = h.emitted.filter((e) => e.msg.t === 'post').flatMap((e) => JSON.parse(e.msg.j));
  const curveCmds = postMsgs.filter((c) => c[0] === 'param' && c[3] === 'setValueCurve');
  assert.equal(Array.isArray(curveCmds[0][4]), true, 'small curve (<256) remains inline JSON array');
  assert.equal(typeof curveCmds[1][4].$f32blob, 'number', 'large curve (>=256) references $f32blob');
  assert.equal(curveCmds[1][4].length, 512);
  const shaperProp = postMsgs.find((c) => c[0] === 'prop' && c[2] === 'curve');
  assert.equal(typeof shaperProp[3].$f32blob, 'number', 'large WaveShaper curve references $f32blob');
  assert.equal(shaperProp[3].length, 284);

  // Offline / record transport without uploadBlob automatically stays inline JSON
  const rec = shimSandbox.__xenNativeAudioShim.createRecordTransport();
  const offCtx = new shimSandbox.__xenNativeAudioShim.NativeAudioContext({ sampleRate: 48000 }, rec);
  const offShaper = offCtx.createWaveShaper();
  offShaper.curve = bigCurve;
  offCtx._flush();
  const offProp = rec.log.find((c) => c[0] === 'prop' && c[2] === 'curve');
  assert.equal(Array.isArray(offProp[3]), true, 'offline recorder keeps inline JSON format');
  assert.equal(offProp[3].length, 512);
});

test('P13: published Wave preview releases native and transport resources in FIFO order on dispose', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 16, asyncUploadFallback: false, asyncUploadRetries: 0 },
  });
  const { AudioContext } = installNativeShim(h);
  const ctx = new AudioContext({ sampleRate: 48000 });
  const ch = [new Float32Array(16).fill(0.5)];

  const preview = ctx._prepareWavePreview(ch, 48000);
  assert.equal(h.transport.stats().trackedResources, 1);
  const src = preview.createSource();
  src.start(0);
  ctx._flush();

  // Dispose while async upload is still in flight: release command & resource cleanup stay queued in FIFO order behind start.
  preview.dispose();
  assert.equal(preview.released, true);
  assert.throws(() => preview.createSource(), /Preview expired/);
  assert.equal(h.fetchCalls.length, 1);

  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  const commands = h.emitted.filter(({ msg }) => msg.t === 'post').flatMap(({ msg }) => JSON.parse(msg.j));
  const propIdx = commands.findIndex((c) => c[0] === 'prop' && c[2] === 'buffer' && c[3] === preview.id);
  const startIdx = commands.findIndex((c) => c[0] === 'start');
  const releaseIdx = commands.findIndex((c) => c[0] === 'release' && c[1] === preview.id);
  assert.ok(propIdx >= 0 && startIdx > propIdx && releaseIdx > startIdx,
    'release must arrive strictly after buffer bind and start so active voice keeps its shared_ptr');
  assert.equal(h.transport.stats().trackedResources, 0, 'transport resource map must not leak after dispose');
  assert.equal(h.transport.stats().releasedResources, 1);
});

test('P13: late async upload failure invalidates Wave preview, invokes onError, clears AudioBuffer comparison copy, and allows clean retry', async () => {
  const h = loadTransportHarness({
    info: { asyncLargePcm: true, asyncPcmMinFloats: 16, asyncUploadFallback: false, asyncUploadRetries: 0 },
  });
  const { AudioContext } = installNativeShim(h);
  const ctx = new AudioContext({ sampleRate: 48000 });
  const ch = [new Float32Array(16).fill(0.35)];

  // 1. Wave preview late async failure -> onError fires, preview marked failed/released, cache can retry cleanly.
  const previewErrors = [];
  const preview1 = ctx._prepareWavePreview(ch, 48000, {
    onError: (err) => previewErrors.push(err),
  });
  const src1 = preview1.createSource();
  src1.start(0);
  ctx._flush();

  assert.equal(h.fetchCalls.length, 1);
  h.fetchCalls[0].deferred.resolve({ status: 500 });
  await flushMicrotasks();

  assert.equal(previewErrors.length, 1, 'late async upload failure must notify Wave preview onError');
  assert.equal(previewErrors[0].id, preview1.id);
  assert.equal(previewErrors[0].previewFailed, true);
  assert.equal(preview1.failed, true);
  assert.equal(preview1.released, true);
  assert.throws(() => preview1.createSource(), /Preview upload failed/);
  assert.equal(h.transport.stats().trackedResources, 0, 'failed preview resource cleaned up from transport');

  // Retrying preparation with the exact same PCM allocates a fresh revision and succeeds.
  const preview2 = ctx._prepareWavePreview(ch, 48000);
  assert.notEqual(preview2.id, preview1.id);
  const src2 = preview2.createSource();
  src2.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 2);
  h.fetchCalls[1].deferred.resolve({ status: 200 });
  await flushMicrotasks();
  assert.equal(preview2.failed, false);
  preview2.dispose();
  assert.equal(h.transport.stats().trackedResources, 0);

  // 2. Ordinary AudioBuffer late async failure clears comparison copy so a retry re-uploads the same unmodified buffer.
  const buf = ctx.createBuffer(1, 16, 48000);
  buf.getChannelData(0).fill(0.6);
  const bs1 = ctx.createBufferSource();
  bs1.buffer = buf;
  bs1.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 3);
  h.fetchCalls[2].deferred.resolve({ status: 503 });
  await flushMicrotasks();

  // Without mutating buf, starting a second BufferSource must trigger a fresh upload rather than hitting a stale comparison copy!
  const bs2 = ctx.createBufferSource();
  bs2.buffer = buf;
  bs2.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 4, 'failed AudioBuffer upload must clear comparison copy so retry re-uploads');
  h.fetchCalls[3].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  // 3. Wave Editor UI contract: late upload error invalidates preview cache & stops playhead; lifecycle releases published preview.
  const waveUiSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'post-oct', '015d-xen-wave-ui-w01.js'), 'utf8');
  assert.match(waveUiSrc, /function handleWavePreviewUploadError/);
  assert.match(waveUiSrc, /onError:\s*\(\)\s*=>\s*handleWavePreviewUploadError/);
  assert.match(waveUiSrc, /Native preview upload failed/);
  const releaseCalls = waveUiSrc.match(/releaseWavePreview\(this\)/g) || [];
  assert.ok(releaseCalls.length >= 6, 'Wave Editor must release published preview on commit, workspace switch, sleep, close, source change, and dispose');
});

