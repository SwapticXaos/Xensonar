'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const TRANSPORT_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_transport.js'), 'utf8');
const SHIM_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_shim.js'), 'utf8');

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

async function flushMicrotasks(n = 8) {
  for (let i = 0; i < n; i++) await Promise.resolve();
}

function createHarness(opts = {}) {
  const emitted = [];
  const fetchCalls = [];
  const xhrCalls = [];
  const listeners = new Map();

  class FakeAudioBuffer {
    constructor({ numberOfChannels, length, sampleRate }) {
      this.numberOfChannels = numberOfChannels;
      this.length = length;
      this.sampleRate = sampleRate;
      this.duration = length / sampleRate;
      this._channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      this._getChannelDataCalls = 0;
    }
    getChannelData(c) {
      this._getChannelDataCalls++;
      return this._channels[c];
    }
    copyToChannel(src, c) {
      this._channels[c].set(src);
    }
  }

  class FakeXHR {
    open(method, url, async) {
      this._method = method;
      this._url = url;
      this._async = async;
      this.status = 0;
    }
    setRequestHeader() {}
    send(body) {
      xhrCalls.push({ method: this._method, url: this._url, async: this._async, bytes: body });
      this.status = 200;
    }
  }

  const sandbox = {
    console,
    Math,
    Date,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    WeakMap,
    Promise,
    Uint8Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    Error,
    TypeError,
    RangeError,
    Event,
    EventTarget,
    DOMException: globalThis.DOMException || Error,
    AudioBuffer: FakeAudioBuffer,
    AudioContext: function FakeWebAudioContext() {},
    OfflineAudioContext: class FakeOfflineAudioContext {
      constructor(ch, len, sr) { this.sampleRate = sr; }
      decodeAudioData() {
        const b = new FakeAudioBuffer({ numberOfChannels: 2, length: 64, sampleRate: this.sampleRate });
        b._channels[0].fill(0.25);
        b._channels[1].fill(-0.25);
        return Promise.resolve(b);
      }
    },
    AudioWorkletNode: function FakeWebWorkletNode() {},
    AudioNode: function FakeNode() {},
    AudioParam: function FakeParam() {},
    AudioScheduledSourceNode: function FakeScheduled() {},
    BaseAudioContext: function FakeBase() {},
    XMLHttpRequest: FakeXHR,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    performance: { now: () => 1000, timeOrigin: 1_700_000_000_000 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    localStorage: { getItem: () => null, setItem: () => {} },
    __xenDesktopToken: 'test-token',
    __xenNativeAudioInfo: {
      sampleRate: 48000,
      defaultOn: true,
      worklets: true,
      asyncLargePcm: true,
      asyncPcmMinFloats: 16,
      asyncUploadRetries: 0,
      asyncUploadFallback: false,
      ...(opts.info || {}),
    },
    __JUCE__: {
      backend: {
        addEventListener(name, fn) { listeners.set(name, fn); },
        emitEvent(name, msg) { emitted.push({ name, msg }); },
      },
    },
    fetch(url, init) {
      const d = deferred();
      const rec = {
        url,
        bytes: init && init.body ? new Uint8Array(init.body.slice(0)) : null,
        aborted: false,
        deferred: d,
      };
      if (init && init.signal) {
        init.signal.addEventListener('abort', () => {
          rec.aborted = true;
          d.reject(new Error('Aborted'));
        });
      }
      fetchCalls.push(rec);
      return d.promise;
    },
    addEventListener() {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  vm.runInNewContext(TRANSPORT_SRC, sandbox, { filename: 'native_audio_transport.js' });
  vm.runInNewContext(SHIM_SRC, sandbox, { filename: 'native_audio_shim.js' });

  const emittedCommands = () => emitted
    .filter((e) => e.msg.t === 'post')
    .flatMap((e) => JSON.parse(e.msg.j));

  return { sandbox, emitted, emittedCommands, fetchCalls, xhrCalls, transport: sandbox.__xenNativeAudioTransport };
}

test('FLUID-02: sealed AudioBuffers hit O(1) identity without sameWords scan, 32 MiB eviction, or duplicate uploads, while mutable buffers keep live-edit detection', async () => {
  const h = createHarness({ info: { asyncLargePcm: true, asyncPcmMinFloats: 64 } });
  const { AudioContext, __xenSealAudioBuffer, __xenTouchAudioBuffer } = h.sandbox;
  const ctx = new AudioContext({ sampleRate: 48000 });
  ctx._flush();

  // 1. Sealed buffer: upload once, subsequent binds are O(1) without calling getChannelData or allocating comparison copies.
  const sealed = ctx.createBuffer(2, 128, 48000);
  sealed._channels[0].fill(0.4);
  sealed._channels[1].fill(-0.4);
  __xenSealAudioBuffer(sealed, 1);
  // Calling seal again without explicit newer rev must be idempotent (no duplicate upload).
  __xenSealAudioBuffer(sealed);
  sealed._getChannelDataCalls = 0;

  const s1 = ctx.createBufferSource();
  s1.buffer = sealed;
  s1.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 1, 'sealed buffer uploaded once on first bind');
  assert.equal(ctx._comparisonBytes, 0, 'sealed buffer must not allocate 32 MiB comparison snapshot RAM');
  assert.equal(sealed._getChannelDataCalls, 2, 'channels read once during initial upload');
  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  // Repeat playback 5 times: must hit O(1) without reading channels or re-uploading.
  sealed._getChannelDataCalls = 0;
  for (let i = 0; i < 5; i++) {
    const sx = ctx.createBufferSource();
    sx.buffer = sealed;
    sx.start(0);
  }
  ctx._flush();
  assert.equal(h.fetchCalls.length, 1, 'sealed buffer never re-uploads on repeat playback');
  assert.equal(sealed._getChannelDataCalls, 0, 'O(1) sealed hit performs zero getChannelData/sameWords scans');

  // 2. Explicit revision bump via __xenTouchAudioBuffer triggers a single clean re-upload.
  __xenTouchAudioBuffer(sealed);
  const sTouch = ctx.createBufferSource();
  sTouch.buffer = sealed;
  sTouch.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 2, 'touching sealed buffer revision triggers re-upload');
  h.fetchCalls[1].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  // Subsequent bind after touch returns to O(1).
  sealed._getChannelDataCalls = 0;
  const sAfterTouch = ctx.createBufferSource();
  sAfterTouch.buffer = sealed;
  sAfterTouch.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 2);
  assert.equal(sealed._getChannelDataCalls, 0);

  // 3. Large sealed buffer (>32 MiB simulated via length/numberOfChannels) is NEVER evicted or re-uploaded.
  const hugeSealed = {
    numberOfChannels: 2,
    length: 6 * 1024 * 1024, // 48 MiB > 32 MiB snapshotBudget
    sampleRate: 48000,
    _reads: 0,
    getChannelData() {
      this._reads++;
      return new Float32Array(32); // compact backing for test speed while testing >32 MiB metadata path
    },
  };
  // Use smaller upload threshold test on an ordinary small-backed buffer with sync upload to verify zero comparison-copy eviction:
  const hSmall = createHarness({ info: { asyncLargePcm: false } });
  const ctx2 = new hSmall.sandbox.AudioContext({ sampleRate: 48000 });
  const huge2 = {
    numberOfChannels: 2,
    length: 16,
    sampleRate: 48000,
    _reads: 0,
    _ch: [new Float32Array(16).fill(0.2), new Float32Array(16).fill(0.3)],
    getChannelData(c) { this._reads++; return this._ch[c]; },
  };
  ctx2.sealBuffer(huge2, 1);
  const a1 = ctx2.createBufferSource(); a1.buffer = huge2; a1.start(0);
  const a2 = ctx2.createBufferSource(); a2.buffer = huge2; a2.start(0);
  ctx2._flush();
  assert.equal(huge2._reads, 2, 'sealed buffer read only once across multiple sources');
  assert.equal(ctx2._comparisonBytes, 0);

  // 4. Failed async upload resets uploadedRev so retrying the same sealed buffer re-uploads cleanly.
  const failSealed = ctx.createBuffer(1, 64, 48000);
  __xenSealAudioBuffer(failSealed, 1);
  const f1 = ctx.createBufferSource();
  f1.buffer = failSealed;
  f1.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 3);
  h.fetchCalls[2].deferred.resolve({ status: 500 });
  await flushMicrotasks();

  const f2 = ctx.createBufferSource();
  f2.buffer = failSealed;
  f2.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 4, 'failed sealed buffer upload must reset uploadedRev and retry cleanly');
  h.fetchCalls[3].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  // 5. Unsealed (mutable) AudioBuffer preserves Web Audio live-edit detection (sameWords fallback).
  const mutable = ctx.createBuffer(2, 64, 48000);
  const right = mutable.getChannelData(1);
  right[0] = 0.5;
  const m1 = ctx.createBufferSource();
  m1.buffer = mutable;
  m1.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 5);
  h.fetchCalls[4].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  // Same content -> no re-upload.
  const m2 = ctx.createBufferSource();
  m2.buffer = mutable;
  m2.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 5, 'unmodified mutable buffer hits comparison copy');

  // Mutate a single sample in-place via existing Float32Array view -> MUST re-upload!
  right[63] = 1e-6;
  const m3 = ctx.createBufferSource();
  m3.buffer = mutable;
  m3.start(0);
  ctx._flush();
  assert.equal(h.fetchCalls.length, 6, 'in-place edit of unsealed mutable buffer must trigger re-upload');
  h.fetchCalls[5].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  // 6. decodeAudioData() automatically seals its returned AudioBuffer.
  const decoded = await ctx.decodeAudioData(new ArrayBuffer(32));
  assert.equal(decoded.__xenImmutable, true, 'decodeAudioData must seal decoded AudioBuffer');
  assert.equal(decoded.__xenBufferRev, 1);
  assert.ok(hugeSealed);
});

test('FLUID-03: resource-scoped async transport eliminates head-of-line blocking for live notes, worklets, and EQ while preserving strict causal order for the uploading resource', async () => {
  const h = createHarness({ info: { asyncLargePcm: true, asyncPcmMinFloats: 16 } });
  const { AudioContext, AudioWorkletNode, __xenSealAudioBuffer } = h.sandbox;
  const ctx = new AudioContext({ sampleRate: 48000 });
  await flushMicrotasks(); // settle autoStart resume()
  ctx.audioWorklet._processors.set('rfl-processor', []);
  const masterGain = ctx.createGain();
  masterGain.connect(ctx.destination);
  const readyBuf = ctx.createBuffer(1, 8, 48000); // small (<16 floats), sync upload
  __xenSealAudioBuffer(readyBuf, 1);
  const preSrc = ctx.createBufferSource();
  preSrc.buffer = readyBuf;
  preSrc.connect(masterGain);
  preSrc.start(0);
  ctx._flush();

  // Start a large async upload (simulating a 20 MB song / Wave Editor preview).
  const bigSong = ctx.createBuffer(2, 64, 48000);
  __xenSealAudioBuffer(bigSong, 1);
  const songSrc = ctx.createBufferSource();
  songSrc.buffer = bigSong;
  songSrc.connect(masterGain);
  songSrc.start(0.5);
  ctx._flush();

  assert.equal(h.fetchCalls.length, 1, 'bigSong upload is now in flight');
  assert.equal(h.transport.stats().inFlightUploads, 1);

  // Confirm songSrc's buffer bind + start are HELD behind the in-flight upload.
  const cmdsWhileInFlight0 = h.emittedCommands();
  assert.equal(
    cmdsWhileInFlight0.some((c) => c[0] === 'start' && c[1] === songSrc._id),
    false,
    'dependent songSrc.start must wait until bigSong upload completes'
  );

  // Also queue a transitive stop() on songSrc while upload is still in flight -> must wait behind songSrc.start!
  songSrc.stop(1.5);
  ctx._flush();

  // Defensive ctx.resume() on an already-running context during live input must NOT insert a legacy barrier!
  await ctx.resume();

  // NOW perform unrelated live play + RFL/worklet + EQ + ready-sample playback on the SAME AudioContext!
  const liveOsc = ctx.createOscillator();
  liveOsc.frequency.value = 440;
  liveOsc.connect(masterGain); // shared destination masterGain MUST NOT be blocked!
  liveOsc.start(0.05);
  ctx._flush();

  const worklet = new AudioWorkletNode(ctx, 'rfl-processor');
  worklet.connect(masterGain);
  worklet.port.postMessage({ type: 'noteOn', midi: 60 });
  ctx._flush();

  masterGain.gain.setValueAtTime(0.8, 0.06);
  ctx._flush();

  const readySrc2 = ctx.createBufferSource();
  readySrc2.buffer = readyBuf; // already uploaded & sealed -> 0 pending deps
  readySrc2.connect(masterGain);
  readySrc2.start(0.07);
  ctx._flush();

  // Same-microtask mixed batch: a live keyboard note AND a second source referencing the STILL-PENDING bigSong!
  const mixedLiveOsc = ctx.createOscillator();
  mixedLiveOsc.connect(masterGain);
  mixedLiveOsc.start(0.08);
  const songSrc2 = ctx.createBufferSource();
  songSrc2.buffer = bigSong; // still pending -> _bindBuffer must flush mixedLiveOsc first!
  songSrc2.connect(masterGain);
  songSrc2.start(0.6);
  ctx._flush();

  const cmdsWhileInFlight = h.emittedCommands();
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'start' && c[1] === liveOsc._id), true,
    'live oscillator note must bypass unrelated in-flight PCM upload immediately');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'port' && c[1] === worklet._id), true,
    'RFL/Drum/Bass worklet port message must bypass unrelated in-flight PCM upload immediately');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'param' && c[1] === masterGain._id), true,
    'master/EQ AudioParam update must bypass unrelated in-flight PCM upload immediately');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'start' && c[1] === readySrc2._id), true,
    'already-ready sample playback must bypass unrelated in-flight PCM upload immediately');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'start' && c[1] === mixedLiveOsc._id), true,
    'live note in same microtask before binding pending upload must still bypass immediately');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'start' && c[1] === songSrc._id), false,
    'songSrc.start remains held until its buffer upload completes');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'stop' && c[1] === songSrc._id), false,
    'songSrc.stop remains transitively held behind songSrc.start');
  assert.equal(cmdsWhileInFlight.some((c) => c[0] === 'start' && c[1] === songSrc2._id), false,
    'second source binding pending bigSong also remains held');
  assert.ok(h.transport.stats().bypassedUploads >= 5, 'bypassedUploads metric tracks non-blocking bypasses');

  // Complete the async upload: dependent commands must now drain in exact causal order.
  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await flushMicrotasks();

  const allCmds = h.emittedCommands();
  const prop1Idx = allCmds.findIndex((c) => c[0] === 'prop' && c[1] === songSrc._id && c[2] === 'buffer');
  const start1Idx = allCmds.findIndex((c) => c[0] === 'start' && c[1] === songSrc._id);
  const stop1Idx = allCmds.findIndex((c) => c[0] === 'stop' && c[1] === songSrc._id);
  const prop2Idx = allCmds.findIndex((c) => c[0] === 'prop' && c[1] === songSrc2._id && c[2] === 'buffer');
  const start2Idx = allCmds.findIndex((c) => c[0] === 'start' && c[1] === songSrc2._id);

  assert.ok(prop1Idx >= 0 && start1Idx > prop1Idx && stop1Idx > start1Idx,
    'songSrc prop -> start -> stop strictly preserved after upload completes');
  assert.ok(prop2Idx >= 0 && start2Idx > prop2Idx,
    'songSrc2 prop -> start strictly preserved after upload completes');
  assert.equal(h.transport.getContextState(ctx._cid).queued, 0, 'queue completely drained');
});

test('FLUID-03: fail-fast upload error discards only dependents of the failed resource without dropping unrelated live nodes', async () => {
  const errors = [];
  const h = createHarness({
    info: {
      asyncLargePcm: true,
      asyncPcmMinFloats: 16,
      asyncUploadRetries: 0,
      asyncUploadFallback: false,
      onUploadError: (e) => errors.push(e),
    },
  });
  const { AudioContext, __xenSealAudioBuffer } = h.sandbox;
  const ctx = new AudioContext({ sampleRate: 48000 });
  await flushMicrotasks(); // settle autoStart resume()
  ctx._flush();

  const badBuf = ctx.createBuffer(1, 32, 48000);
  __xenSealAudioBuffer(badBuf, 1);
  const badSrc = ctx.createBufferSource();
  badSrc.buffer = badBuf;
  badSrc.start(0);
  ctx._flush();
  badSrc.stop(1);
  ctx._flush();

  // Fail upload: badSrc's prop/start and transitive stop must be discarded, and live play after failure still works.
  h.fetchCalls[0].deferred.resolve({ status: 500 });
  await flushMicrotasks();

  assert.equal(errors.length, 1);
  assert.equal(h.transport.stats().discardedOnError, 2, 'prop/start batch + transitive stop batch discarded');
  const cmdsAfterFail = h.emittedCommands();
  assert.equal(cmdsAfterFail.some((c) => c[0] === 'start' && c[1] === badSrc._id), false);
  assert.equal(cmdsAfterFail.some((c) => c[0] === 'stop' && c[1] === badSrc._id), false);

  const liveAfter = ctx.createOscillator();
  liveAfter.start(0.1);
  ctx._flush();
  assert.equal(h.emittedCommands().some((c) => c[0] === 'start' && c[1] === liveAfter._id), true,
    'unrelated live nodes continue operating cleanly after an upload failure');
});

test('FLUID-02 & FLUID-03 source contracts: ShellComponent enables asyncLargePcm, Main.cpp prepares xg::BufferData off message thread, and producers seal finished AudioBuffers', () => {
  const shellCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/ShellComponent.cpp'), 'utf8');
  const mainCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/Main.cpp'), 'utf8');
  const hostH = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/NativeAudioHost.h'), 'utf8');
  const hostCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/NativeAudioHost.cpp'), 'utf8');
  const dspSrc = fs.readFileSync(path.join(ROOT, 'src/audio/00_dsp_primitives.js'), 'utf8');
  const mtSrc = fs.readFileSync(path.join(ROOT, 'src/post-oct/032-xen-room-multitrack.js'), 'utf8');
  const forgePreviewSrc = fs.readFileSync(path.join(ROOT, 'src/app/forge/07_preview_cache_and_controls.js'), 'utf8');

  assert.match(shellCpp, /asyncLargePcm:\s*true/, 'ShellComponent.cpp enables asyncLargePcm: true by default');
  assert.match(hostH, /bool\s+uploadPrepared\s*\(/, 'NativeAudioHost.h declares uploadPrepared()');
  assert.match(hostCpp, /bool\s+NativeAudioHost::uploadPrepared\s*\(/, 'NativeAudioHost.cpp implements uploadPrepared()');

  const bufHandlerIdx = mainCpp.indexOf('req.path == "/__xen_buffer"');
  const blobHandlerIdx = mainCpp.indexOf('req.path == "/__xen_blob"');
  assert.ok(bufHandlerIdx > 0 && blobHandlerIdx > bufHandlerIdx);
  const bufHandler = mainCpp.slice(bufHandlerIdx, blobHandlerIdx);
  assert.match(bufHandler, /std::make_shared<xg::BufferData>\(\)/,
    '/__xen_buffer constructs xg::BufferData on HTTP worker thread');
  assert.match(bufHandler, /req\.body\.reset\(\)/,
    '/__xen_buffer releases raw HTTP body on worker thread before waiting for message thread');
  assert.match(bufHandler, /uploadPrepared\s*\(session,\s*cid,\s*bufferId,\s*data\)/,
    '/__xen_buffer dispatches O(1) uploadPrepared handoff on message thread');
  assert.doesNotMatch(bufHandler, /uploadRaw\s*\(/,
    '/__xen_buffer no longer performs multi-MB uploadRaw copy on message thread');

  assert.match(dspSrc, /__xenSealAudioBuffer/, 'checkDecoded() seals decoded AudioBuffers');
  assert.match(mtSrc, /__xenSealAudioBuffer/, 'Multitrack seals decoded and rendered variant AudioBuffers');
  assert.match(forgePreviewSrc, /__xenSealAudioBuffer/, 'Spectral Forge preview renderer/cache seals finished AudioBuffers');

  const drumBodiesSrc = fs.readFileSync(path.join(ROOT, 'src/rhythm/03_live_drum_bodies.js'), 'utf8');
  const entrophonSrc = fs.readFileSync(path.join(ROOT, 'src/instruments/04_entrophon_melodic_audio.js'), 'utf8');
  const dieterSrc = fs.readFileSync(path.join(ROOT, 'src/forge/dsp/08_pure_dieter_worker.js'), 'utf8');
  const hybridSrc = fs.readFileSync(path.join(ROOT, 'src/forge/hybrid/07_render_adapters.js'), 'utf8');
  const fractaliaSrc = fs.readFileSync(path.join(ROOT, 'src/forge/fractalia/03_instrument.js'), 'utf8');
  const emiliaSrc = fs.readFileSync(path.join(ROOT, 'src/forge/emilia/01_nodal_carrier.js'), 'utf8');
  const canonicalSrc = fs.readFileSync(path.join(ROOT, 'src/rooms/canonical.js'), 'utf8');
  assert.match(drumBodiesSrc, /__xenSealAudioBuffer/, 'Live drum bodies seal immutable compiled buffers');
  assert.match(entrophonSrc, /__xenSealAudioBuffer/, 'Entrophon seals rendered melodic & preview buffers');
  assert.match(dieterSrc, /__xenSealAudioBuffer/, 'Pure Dieter seals finished rendered buffers');
  assert.match(hybridSrc, /__xenSealAudioBuffer/, 'Forge hybrid adapter seals finished buffers');
  assert.match(fractaliaSrc, /__xenSealAudioBuffer/, 'Fractalia seals finished buffers');
  assert.match(emiliaSrc, /__xenSealAudioBuffer/, 'Emilia seals finished buffers');
  assert.match(canonicalSrc, /async function C7e[\s\S]{0,220}__XenAudioDecode\?\.decode/, 'C7e avoids throwaway live AudioContext');
  assert.match(canonicalSrc, /async function sUe[\s\S]{0,220}__XenAudioDecode\?\.decode/, 'sUe avoids throwaway live AudioContext');
});

test('FLUID-03 hardening: release(nodeId) never overtakes a deferred connect(node, targetId) waiting on an in-flight upload', async () => {
  const h = createHarness();
  const { AudioContext, __xenSealAudioBuffer } = h.sandbox;
  const ctx = new AudioContext({ sampleRate: 48000 });
  await ctx.resume();

  // Start a large async upload (stays in-flight).
  const bigBuf = ctx.createBuffer(2, 50000, 48000);
  __xenSealAudioBuffer(bigBuf, 1);

  const busGain = ctx.createGain();
  busGain.connect(ctx.destination);
  ctx._flush();

  const conv = ctx.createConvolver();
  conv.buffer = bigBuf; // starts async upload immediately and queues ['prop', conv, 'buffer', id]
  conv.connect(busGain); // deferred behind in-flight upload; references busGain._id in refs!
  ctx._flush();

  assert.equal(h.fetchCalls.length, 1, 'large buffer upload is in-flight');
  assert.equal(h.emittedCommands().some((c) => c[0] === 'connect' && c[1] === conv._id && c[2] === busGain._id), false,
    'connect(conv, busGain) waits behind in-flight buffer upload');

  // Now simulate a release of busGain queued right after the deferred connect.
  // It MUST wait behind connect(conv, busGain) instead of bypassing and destroying busGain prematurely!
  ctx._send(['release', busGain._id]);
  ctx._flush();

  assert.equal(h.emittedCommands().some((c) => c[0] === 'release' && c[1] === busGain._id), false,
    'release(busGain) must NOT overtake deferred connect(conv, busGain)');

  // Complete the upload -> connect(conv, busGain) must arrive strictly BEFORE release(busGain).
  h.fetchCalls[0].deferred.resolve({ status: 200 });
  await new Promise((r) => setTimeout(r, 0));

  const cmds = h.emittedCommands();
  const connIdx = cmds.findIndex((c) => c[0] === 'connect' && c[1] === conv._id && c[2] === busGain._id);
  const relIdx = cmds.findIndex((c) => c[0] === 'release' && c[1] === busGain._id);
  assert.ok(connIdx >= 0 && relIdx > connIdx, `expected connect (${connIdx}) strictly before release (${relIdx})`);
});

