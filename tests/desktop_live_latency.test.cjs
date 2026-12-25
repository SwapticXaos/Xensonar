'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createShimSandbox(initialNow = 1000, overrides = {}) {
  let perfNow = initialNow;
  const posted = [];
  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }
  const transport = {
    open(cid, opts) {
      return { sampleRate: opts.sampleRate || 48000, baseLatency: 128 / 48000, outputLatency: 0.005333, channels: 2, worklets: true, autoStart: false };
    },
    post(cid, json) { posted.push({ cid, json }); },
    upload() {},
    resume() {},
    suspend() {},
    close() {}
  };
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakRef,
    Promise,
    Error,
    RangeError,
    TypeError,
    Uint8Array,
    Int32Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    JSON,
    URL,
    Blob,
    DOMException,
    AudioBuffer: class FakeAudioBuffer {
      constructor({ numberOfChannels = 1, length = 1, sampleRate = 48000 } = {}) {
        this.numberOfChannels = numberOfChannels;
        this.length = length;
        this.sampleRate = sampleRate;
        this.duration = length / sampleRate;
        this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      }
      getChannelData(c) { return this._ch[c]; }
    },
    EventTarget: FakeEventTarget,
    Event: class FakeEvent { constructor(type) { this.type = type; } },
    MessageEvent: class FakeMessageEvent { constructor(type, init) { this.type = type; this.data = init?.data; } },
    setTimeout,
    clearTimeout,
    queueMicrotask,
    performance: { now: () => perfNow },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    __xenNativeAudioTransport: transport,
    addEventListener() {},
    removeEventListener() {}
  };
  Object.assign(sandbox, overrides);
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), sandbox, { filename: 'native_audio_shim.js' });
  return {
    sandbox,
    posted,
    setNow(ms) { perfNow = ms; },
    advance(ms) { perfNow += ms; }
  };
}

test('NativeAudioContext: marks __xenNative, anchors clock with ageMs, caps extrapolation at 20ms, and enforces monotonic currentTime', async () => {
  const env = createShimSandbox(1000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  assert.equal(ctx.__xenNative, true);
  assert.ok(Math.abs(ctx.outputLatency - 0.005333) < 1e-6);

  await ctx.resume();
  assert.equal(ctx.state, 'running');

  // Clock arrives at t=1000ms with frames=4800 (0.100s) and ageMs=5.0 (audio callback ran 5ms ago -> +240 frames)
  env.sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 4800, ageMs: 5.0, running: true }]);
  const t0 = ctx.currentTime;
  // 4800 + 240 = 5040 -> quantized down to 128-frame boundary: Math.floor(5040/128)*128 = 4992 -> 0.104s
  assert.equal(Math.round(t0 * 48000), 4992);

  // Advance 100ms with no clock tick: forward extrapolation must cap at 20ms (960 frames)
  env.advance(100);
  const tCapped = ctx.currentTime;
  assert.equal(Math.round(tCapped * 48000), Math.floor((4800 + 960) / 128) * 128);

  // Subsequent clock arrives slightly behind extrapolated frame (e.g. frames=5120, ageMs=0):
  // currentTime must NOT step backwards (monotonic clamp prevents C11/Entrophon TargetPast drops)
  env.sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 5120, ageMs: 0, running: true }]);
  const tAfter = ctx.currentTime;
  assert.ok(tAfter >= tCapped, `expected monotonic currentTime (${tAfter} >= ${tCapped})`);

  await ctx.close();
});

test('MMe capability check: disables sabFastPath on NativeAudioContext even when crossOriginIsolated is non-configurable true', () => {
  const src = require('./helpers/load_section.cjs').readLiveVoiceRuntime();
  const m = src.match(/function\s+MMe\s*\(\s*e\s*\)\s*\{[\s\S]*?sabFastPath:[^}]+\}\s*;?\s*\}/);
  assert.ok(m, 'could not locate MMe() in src/audio/05_live_voice_runtime.js');

  class FakeNativeAudioContext {}
  const ctxSandbox = {
    SharedArrayBuffer,
    AudioWorkletNode: function AudioWorkletNode() {},
    WebAssembly,
    __xenNativeAudioShim: { NativeAudioContext: FakeNativeAudioContext }
  };
  Object.defineProperty(ctxSandbox, 'crossOriginIsolated', { value: true, configurable: false });
  ctxSandbox.globalThis = ctxSandbox;

  vm.runInNewContext(m[0] + '; globalThis.__MMe = MMe;', ctxSandbox);

  const browserCtx = { audioWorklet: {} };
  const nativeTagged = { audioWorklet: {}, __xenNative: true };
  const nativeInstance = Object.assign(new FakeNativeAudioContext(), { audioWorklet: {} });

  assert.equal(ctxSandbox.__MMe(browserCtx).sabFastPath, true, 'Browser AudioContext keeps SAB fast path');
  assert.equal(ctxSandbox.__MMe(nativeTagged).sabFastPath, false, 'Tagged NativeAudioContext must never use SAB fast path');
  assert.equal(ctxSandbox.__MMe(nativeInstance).sabFastPath, false, 'NativeAudioContext instance must never use SAB fast path');
});

test('Live Room trigger leads: Native Engine tightens Classic/Entrophon/WaveStarter/Nodal leads without changing Browser Web Audio', () => {
  // 1. Classic __c11LeadForDemand
  const recSrc = read('src/audio/03_recorder.js');
  const c11Match = recSrc.match(/function __c11LeadForDemand\([\s\S]*?\n\}/);
  assert.ok(c11Match, 'could not locate __c11LeadForDemand');

  const box = { BW: 20, Math, __XenDesktop: { nativeEngineActive: () => false } };
  box.globalThis = box;
  vm.runInNewContext(c11Match[0] + '; globalThis.__fn = __c11LeadForDemand;', box);

  // Browser Web Audio preserved verbatim
  assert.equal(box.__fn(false, 1, 0), 20);
  assert.equal(box.__fn(true, 1, 0), 12);
  assert.equal(box.__fn(true, 2, 0), 14);
  assert.equal(box.__fn(true, 4, 0), 16);

  // Native Engine active: both mouse/pointer (false) and keyboard (true) get low-latency leads
  box.__XenDesktop.nativeEngineActive = () => true;
  assert.equal(box.__fn(false, 1, 0), 6);
  assert.equal(box.__fn(true, 1, 0), 6);
  assert.equal(box.__fn(false, 3, 0), 7);
  assert.equal(box.__fn(false, 6, 0), 9);
  assert.equal(box.__fn(true, 1, 30), 14);

  // 2. Entrophon __entLeadFrames
  const appSrc = read('src/01_app_runtime.js');
  const entMatch = appSrc.match(/function __entLeadFrames\(ctx\)\s*\{[\s\S]*?\n\}/);
  assert.ok(entMatch, 'could not locate __entLeadFrames');
  const entBox = { Math };
  vm.runInNewContext(entMatch[0] + '; this.__ent = __entLeadFrames;', entBox);
  assert.equal(entBox.__ent({ sampleRate: 48000 }), 256);
  assert.equal(entBox.__ent({ sampleRate: 48000, __xenNative: true }), 192);

  // 3. Wave Starter & Nodal native lead branches
  assert.match(appSrc, /__XenClassicSynth\.computeTiming/);
  const classicSrc = read('src/audio/05a_classic_synth_engine.js');
  assert.match(classicSrc, /isNative \? 0\.0027 :/);
  const nodalSurf = read('src/nodal/12_surface_runtime.js');
  assert.match(nodalSurf, /context\?\.__xenNative \? 0\.003 : 0\.008/);
  assert.match(nodalSurf, /context\?\.__xenNative \? 0\.0027 : 0\.004/);
  const nodalBridge = read('src/nodal/05_installation_bridge.js');
  assert.match(nodalBridge, /playerContext\?\.__xenNative \? \.008 : \.06/);
});

test('xg_jsc_prelude: native __xenB64/__xenUnb64 hooks are captured, deleted from global, and match JS fallback bit-for-bit', () => {
  const prelude = read('native/graph/xg_jsc_prelude.js');
  const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255, 42, 99, 17, 200]);

  function runPrelude(withNativeHooks) {
    let encCalls = 0, decCalls = 0;
    const posted = [];
    const box = {
      Uint8Array, Uint32Array, Float32Array, Float64Array, Int16Array, Int32Array, Int8Array, Uint16Array, Uint8ClampedArray,
      ArrayBuffer, DataView, Map, WeakMap, Set, Math, JSON, Object, Array, Number, String, Error, TypeError,
      __xenState: new Float64Array([0, 48000]),
      __xenPost(id, text) { posted.push({ id, text }); },
      __xenLog() {}
    };
    if (withNativeHooks) {
      box.__xenB64 = (u8) => { encCalls++; return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64'); };
      box.__xenUnb64 = (str) => { decCalls++; return new Uint8Array(Buffer.from(str, 'base64')); };
    }
    box.globalThis = box;
    vm.runInNewContext(prelude, box, { filename: 'xg_jsc_prelude.js' });

    let received = null;
    class EchoProc extends box.AudioWorkletProcessor {
      constructor() { super(); this.port.onmessage = (ev) => { received = ev.data; }; }
    }
    box.registerProcessor('echo-test', EchoProc);
    const proc = box.__xenConstruct(7, 'echo-test', '{}');
    proc.port.postMessage({ payload: new box.Uint8Array(bytes) });
    assert.equal(posted.length, 1);
    box.__xenMessage(proc, posted[0].text);
    return { box, text: posted[0].text, received, encCalls, decCalls };
  }

  const jsRes = runPrelude(false);
  const natRes = runPrelude(true);

  assert.equal(natRes.box.__xenB64, undefined, 'native hook should be removed from global after capture');
  assert.equal(natRes.box.__xenUnb64, undefined, 'native hook should be removed from global after capture');
  assert.equal(natRes.text, jsRes.text, 'native and JS Base64 JSON encoding must match bit-for-bit');
  assert.deepEqual([...jsRes.received.payload], [...bytes]);
  assert.deepEqual([...natRes.received.payload], [...bytes]);
  assert.equal(natRes.encCalls, 1);
  assert.equal(natRes.decCalls, 1);
});

test('IPC fast-path ASCII escaping & nativeBuffer bridge work cleanly', async () => {
  const sent = [];
  const invoked = [];
  const listeners = new Map();
  const sandbox = {
    Math, Date, Float32Array, Uint8Array, setTimeout, clearTimeout, encodeURIComponent,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    localStorage: { getItem: () => '1' },
    __xenNativeAudioInfo: { sampleRate: 48000, outputLatency: 0.005333, force: true, worklets: true },
    __JUCE__: {
      backend: {
        addEventListener(ev, fn) { listeners.set(ev, fn); },
        emitEvent(ev, msg) { sent.push({ ev, msg }); }
      }
    }
  };
  sandbox.window = sandbox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_transport.js'), sandbox);

  const tr = sandbox.__xenNativeAudioTransport;
  const openInfo = tr.open(1, { sampleRate: 48000 });
  assert.equal(openInfo.outputLatency, 0.005333);

  tr.post(1, '[["param",1,"gain",0.5]]');
  tr.post(1, '[["msg",1,"Klang — Übung"]]');
  const posts = sent.filter((s) => s.msg.t === 'post');
  assert.equal(posts[0].msg.j, '[["param",1,"gain",0.5]]');
  assert.equal(posts[1].msg.j, '[["msg",1,"Klang \\u2014 \\u00dcbung"]]');

  // Verify desktop_bridge nativeBuffer wiring
  const bridgeSrc = read('native/desktop/Resources/desktop_bridge.js');
  assert.match(bridgeSrc, /nativeBuffer:\s*\(frames = 0\) => call\('xenNativeBuffer', frames \|\| 0\)/);
  assert.match(bridgeSrc, /\/\[\^\\x00-\\x7f\]\/\.test\(message\)/);
  assert.equal(invoked.length, 0);
});

test('C++ native audio engine contracts: 3ms clock + ageMs, burst guard, 128-frame first-run preference, live buffer switch, native JSC b64 & cached processFn', () => {
  const xgJsc = read('native/graph/xg_jsc.cpp');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const uiJs = require('./helpers/load_section.cjs').readTimingAndAdmission();
  const selfTest = read('native/desktop/tests/selftest_rooms_native.js');

  assert.match(xgJsc, /nativeUnb64/);
  assert.match(xgJsc, /nativeB64/);
  assert.match(xgJsc, /__xenUnb64/);
  assert.match(xgJsc, /__xenB64/);
  assert.match(xgJsc, /p->processFn/);
  assert.match(xgJsc, /lengthName/);

  assert.match(hostCpp, /startTimer \(3\)/);
  assert.match(hostCpp, /lastAudioTimeMs/);
  assert.match(hostCpp, /o->setProperty \("ageMs"/);
  assert.match(hostCpp, /std::isfinite \(v\)/);
  assert.match(hostCpp, /burstClamps\.fetch_add/);
  assert.match(hostCpp, /overruns\.fetch_add/);

  assert.match(audioCpp, /constexpr int kPreferredBuffer = 256;/);
  assert.match(audioCpp, /constexpr int kPreferredBuffer = 128;/);
  assert.match(audioCpp, /bufferMigratedLinux256/);
  assert.match(audioCpp, /bufferUserChosen/);
  assert.match(audioCpp, /raiseForOverruns/);
  assert.match(audioCpp, /AudioEngine::getOutputLatencySeconds/);
  assert.match(audioCpp, /AudioEngine::setNativeBufferSize/);
  assert.match(audioCpp, /"nativeOverruns"/);
  assert.match(audioCpp, /"nativeBurstClamps"/);

  assert.match(shellCpp, /outputLatency:/);
  assert.match(shellCpp, /"xenNativeBuffer"/);

  assert.match(uiJs, /"Native buffer"/);
  assert.match(uiJs, /D\.nativeBuffer\?\.\(/);
  assert.match(selfTest, /r\.nativeBurstClamps === 0/);
});

test('Deep real-time audit: O(1) graph adjacency, compact Bus, worklet silence propagation, zero-alloc filters, pre-warmed oscillator & JSC host', () => {
  const xgCore = read('native/graph/xg_core.h');
  const xgNode = read('native/graph/xg_node.h');
  const xgGraph = read('native/graph/xg_graph.cpp');
  const xgWorklet = read('native/graph/xg_worklet.cpp');
  const xgJsc = read('native/graph/xg_jsc.cpp');
  const xgSources = read('native/graph/xg_sources.cpp');
  const xgFilters = read('native/graph/xg_filters.cpp');
  const xgEngine = read('native/graph/xg_engine.cpp');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');

  // 1. Compact stereo-default Bus
  assert.match(xgCore, /kDefaultCapChannels = 2/);
  assert.match(xgCore, /if \(channels > capChannels\)/);

  // 2. O(1) outgoing adjacency lists (zero full-map scans in enable/disable/disconnect/detach)
  assert.match(xgNode, /std::vector<OutNodeEdge> outNodes/);
  assert.match(xgNode, /std::vector<OutParamEdge> outParams/);
  assert.match(xgGraph, /addOutNode \(s, d\)/);
  assert.match(xgGraph, /addOutParam \(s, d, it->second\)/);
  const disableBlock = xgGraph.slice(xgGraph.indexOf('void Context::disableOutputs (Node* first)'), xgGraph.indexOf('void Context::enableOutputs (Node* first)'));
  const enableBlock = xgGraph.slice(xgGraph.indexOf('void Context::enableOutputs (Node* first)'), xgGraph.indexOf('void Context::postRender()'));
  const detachBlock = xgGraph.slice(xgGraph.indexOf('void Context::detach (Node* n)'), xgGraph.indexOf('void Context::startedSource'));
  assert.doesNotMatch(disableBlock, /for \(auto& \[id, d\] : nodes\)/);
  assert.doesNotMatch(enableBlock, /for \(auto& \[id, d\] : nodes\)/);
  assert.doesNotMatch(detachBlock, /for \(auto& \[id, other\] : nodes\)/);

  // 3. Worklet silence propagation + pinned statePtr + zero-copy pre-bound TypedArray pointers
  assert.match(xgWorklet, /outputs\[i\]\.silent = true;/);
  assert.match(xgJsc, /statePtr = p;/);
  assert.match(xgJsc, /if \(frame == lastFrame\) return;/);
  assert.match(xgJsc, /JSObjectMakeTypedArrayWithBytesNoCopy/);
  assert.match(xgJsc, /io\.outputs\[i\]->silent = \(nonZero == 0\);/);

  // 4. Pre-warmed oscillator tables + message-thread type & waveshaper oversample preparation
  assert.match(xgSources, /void PeriodicWaveTables::prewarm/);
  assert.match(xgSources, /if \(v\.object\)/);
  assert.match(xgEngine, /PeriodicWaveTables::prewarm/);
  assert.match(xgEngine, /WaveShaperNode::prewarmKernels/);
  assert.match(xgEngine, /WaveShaperNode::prepareOversample \(2\)/);
  assert.match(xgFilters, /const std::vector<float>& upKernelRev\(\)/);
  assert.match(xgFilters, /const std::vector<float>& downKernelRev\(\)/);
  assert.match(xgFilters, /buffers\.assign \(2, std::vector<float> \(length, 0\.0f\)\)/);
  assert.match(xgFilters, /state\.reserve \(2\)/);

  // 5. Message-thread JSC ScriptHost initialization
  assert.match(hostCpp, /if \(hasWorklets\(\)\)\s+c->engine\.context\(\)\.script\(\);/);
});

test('Convolver amortized tail FDL math matches unamortized convolution across partition counts (P = 1, 2, 16, 71)', () => {
  const dynCpp = read('native/graph/xg_dynamics.cpp');
  assert.match(dynCpp, /twInv\[i\] = std::conj \(tw\[i\]\);/);
  assert.match(dynCpp, /finishTailBlock/);
  assert.match(dynCpp, /s\.nextTailP < targetP/);

  // Numerical equivalence simulation for tail FDL index arithmetic
  for (const P of [1, 2, 16, 71]) {
    const N = P;
    const quantaPerBlock = 16;
    const fdlRef = Array.from({ length: N }, (_, i) => (i + 1) * 0.13);
    const fdlAmort = fdlRef.slice();
    const H = Array.from({ length: P }, (_, p) => Math.sin(p * 0.7 + 0.3));

    let headRef = 0, headAmort = 0;
    for (let blk = 0; blk < 20; blk++) {
      const incoming = Math.cos(blk * 1.17 + 0.5);

      // Reference: all partitions at quantum 16
      headRef = (headRef + N - 1) % N;
      fdlRef[headRef] = incoming;
      let sumRef = 0;
      for (let p = 0; p < P; p++) sumRef += fdlRef[(headRef + p) % N] * H[p];

      // Amortized: partitions p=1..P-1 accumulated across quanta 1..16 before head decrements
      let nextAcc = 0, nextTailP = 1;
      for (let q = 1; q <= quantaPerBlock; q++) {
        if (P > 1) {
          const targetP = 1 + Math.floor(((P - 1) * q) / quantaPerBlock);
          for (; nextTailP < targetP; nextTailP++) {
            const p = nextTailP;
            nextAcc += fdlAmort[(headAmort + p - 1) % N] * H[p];
          }
        }
      }
      assert.equal(nextTailP, P, `P=${P}: all tail partitions must be processed by quantum 16`);
      headAmort = (headAmort + N - 1) % N;
      fdlAmort[headAmort] = incoming;
      const sumAmort = fdlAmort[headAmort] * H[0] + nextAcc;

      assert.ok(Math.abs(sumRef - sumAmort) < 1e-12, `P=${P} blk=${blk}: ${sumRef} vs ${sumAmort}`);
    }
  }
});

test('NativeAnalyserNode caches FFT/window buffers and NativeBufferSourceNode captures samples once at start', () => {
  const env = createShimSandbox(1000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  const out = new Float32Array(128);

  const snap = new Float32Array(256);
  for (let i = 0; i < 256; i++) snap[i] = Math.sin((2 * Math.PI * 8 * i) / 256);
  analyser._onSnapshot(snap);
  analyser.getFloatFrequencyData(out);
  const re1 = analyser._re, im1 = analyser._im, win1 = analyser._win;
  assert.ok(re1 && im1 && win1 && win1.length === 256);

  analyser._onSnapshot(snap);
  analyser.getFloatFrequencyData(out);
  assert.strictEqual(analyser._re, re1, 'FFT real buffer must be reused across frames');
  assert.strictEqual(analyser._im, im1, 'FFT imag buffer must be reused across frames');
  assert.strictEqual(analyser._win, win1, 'Blackman window must be reused across frames');

  const uploads = [];
  ctx._transport.upload = (cid, id, sr, length, channels) => uploads.push(channels.map(ch => ch.slice()));
  const buf = ctx.createBuffer(2, 4096, 48000);
  const right = buf.getChannelData(1);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  right[1] = 0.75;
  src.start(0);
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0][1][1], 0.75, 'same-tick edits must be visible at start');

  const src2 = ctx.createBufferSource();
  src2.buffer = buf;
  env.advance(5);
  src2.start(0);
  assert.equal(uploads.length, 1, 'unchanged content should not be reuploaded');
  const src3 = ctx.createBufferSource();
  src3.buffer = buf;
  right[4095] = 1e-8;
  src3.start(0);
  assert.equal(uploads.length, 2);
  assert.equal(uploads[1][1][4095], Math.fround(1e-8));
  assert.equal(uploads[0][1][4095], 0);

  const late = ctx.createBufferSource();
  late.start(1);
  late.buffer = buf;
  ctx._flush();
  const commands = env.posted.flatMap(p => JSON.parse(p.json));
  for (const source of [src, src2, src3, late]) {
    const relevant = commands.filter(c => c[1] === source._id &&
      (c[0] === 'start' || (c[0] === 'prop' && c[2] === 'buffer')));
    assert.deepEqual(relevant.map(c => c[0]), source === late ? ['start', 'prop'] : ['prop', 'start']);
  }
});

test('Linux clean-upgrade contracts: monotonic DEB version, executable postinst, binary diff portable updater, shadow cleanup, and cache-busted page URL', () => {
  const cmake = read('native/desktop/CMakeLists.txt');
  const workflow = read('.github/workflows/desktop.yml');
  const linuxCpp = read('native/desktop/Source/LinuxIntegration.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const postinstPath = path.join(ROOT, 'native/desktop/packaging/linux/postinst');
  const postinst = fs.readFileSync(postinstPath, 'utf8');

  assert.match(cmake, /set\(CPACK_PACKAGE_VERSION "\$\{PROJECT_VERSION\}\+\$\{XEN_BUILD_ID\}"\)/);
  assert.match(cmake, /CPACK_DEBIAN_PACKAGE_CONTROL_EXTRA.*packaging\/linux\/postinst/);
  assert.match(cmake, /XEN_BUILD_ID="\$\{XEN_BUILD_ID\}"/);
  assert.match(workflow, /-DXEN_BUILD_ID="\$BUILD_ID"/);
  assert.match(workflow, /chmod 0755 native\/desktop\/packaging\/linux\/postinst/);
  assert.match(postinst, /update-desktop-database/);
  assert.match(postinst, /gtk-update-icon-cache/);
  assert.ok((fs.statSync(postinstPath).mode & 0o111) !== 0, 'postinst must be executable');

  assert.match(linuxCpp, /bool filesEqual \(const juce::File& a, const juce::File& b\)/);
  assert.match(linuxCpp, /if \(present && filesEqual \(self, installedExe\(\)\)\)/);
  assert.match(linuxCpp, /removeShadowingPortableInstall\(\)/);
  assert.match(linuxCpp, /update-desktop-database/);
  assert.match(linuxCpp, /const auto currentBuild = buildId\(\)/);
  assert.match(linuxCpp, /install \(self, appVer, currentBuild, error\)/);
  assert.match(linuxCpp, /buildFile\(\)\.replaceWithText \(appBuild\)/);

  assert.match(mainCpp, /server->getRootUrl\(\) \+ "\?v=" \+ pageStamp/);
  assert.match(shellCpp, /o->setProperty \("build", XEN_BUILD_ID\)/);
});

test('Native shim runtime: live latency broadcast updates contexts, getOutputTimestamp subtracts outputLatency, and Analyser deduplicates in-flight requests', () => {
  const env = createShimSandbox(2000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  ctx._setState('running');
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', frames: 4800, running: true, ageMs: 0 },
    { type: 'latency', baseLatency: 128 / 48000, outputLatency: 0.008 },
  ]);
  assert.ok(Math.abs(ctx.outputLatency - 0.008) < 1e-9);
  const ts = ctx.getOutputTimestamp();
  assert.ok(Math.abs(ts.contextTime - (0.1 - 0.008)) < 1e-6, `expected 0.092, got ${ts.contextTime}`);

  // Analyser deduplicates multiple reads within the same frame before a snapshot returns
  const an = ctx.createAnalyser();
  ctx._flush();
  const countAnalyse = () => env.posted.reduce((s, p) => s + JSON.parse(p.json).filter((c) => c[0] === 'analyse').length, 0);
  const c0 = countAnalyse();
  const td = new Float32Array(256);
  const fd = new Float32Array(256);
  an.getFloatTimeDomainData(td);
  an.getFloatFrequencyData(fd);
  an.getByteTimeDomainData(new Uint8Array(256));
  ctx._flush();
  assert.equal(countAnalyse(), c0, 'in-flight analyser request must not be duplicated within the same frame');

  // Once a snapshot arrives, the next read requests a fresh snapshot
  an._onSnapshot(new Float32Array(2048));
  an.getFloatTimeDomainData(td);
  ctx._flush();
  assert.equal(countAnalyse(), c0 + 1, 'next read after snapshot arrival must request a new snapshot');
});

test('Browser-to-native migration invariants: zero-copy JSC buffers, idle FX short-circuit, suspended context isolation, legacy buffer migration, and 128-slot native C11 pool', () => {
  const jscCpp = read('native/graph/xg_jsc.cpp');
  const filtersCpp = read('native/graph/xg_filters.cpp');
  const dynamicsCpp = read('native/graph/xg_dynamics.cpp');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const liveVoice = require('./helpers/load_section.cjs').readLiveVoiceRuntime();

  assert.match(jscCpp, /JSObjectMakeTypedArrayWithBytesNoCopy/);
  assert.match(jscCpp, /std::vector<std::vector<float\*>> inPtrs, outPtrs/);
  assert.match(filtersCpp, /if \(in\.silent && silentFrames >= length && activeChannels == nch\)/);
  assert.match(filtersCpp, /if \(inputSilent && tail == 0\.0\)/);
  assert.match(dynamicsCpp, /if \(silentFrames >= tailFlush\) \{ out\.zero\(\); return; \}/);
  assert.match(dynamicsCpp, /if \(silentFrames > \(size_t\) kMaxPreDelay && detectorAverage >= 0\.999999f/);
  assert.match(hostCpp, /if \(! anyActive\)[\s\S]*c->engine\.applyPending\(\)/);
  assert.match(audioCpp, /bufferMigratedV1/);
  assert.match(shellCpp, /lat->setProperty \("type", "latency"\)/);
  assert.match(liveVoice, /new\s+wMe\(\s*o\.port\s*,\s*128\s*\)/);
});

test('Native shim instanceof isolation: OfflineAudioContext and AudioNode subclasses are NOT poisoned by BaseAudioContext/AudioNode Symbol.hasInstance', () => {
  // Simulate WebIDL inheritance: OfflineAudioContext extends BaseAudioContext; OscillatorNode extends AudioNode
  class FakeBaseAudioContext {}
  class FakeAudioContext extends FakeBaseAudioContext {}
  class FakeOfflineAudioContext extends FakeBaseAudioContext {}
  class FakeAudioNode {}
  class FakeOscillatorNode extends FakeAudioNode {}
  class FakeAudioScheduledSourceNode extends FakeAudioNode {}
  class FakeAudioParam {}
  class FakeAudioWorkletNode extends FakeAudioNode {}

  const env = createShimSandbox(1000);
  // Create a fresh sandbox WITH WebIDL base/subclass constructors so shim.install() patches them
  const posted = [];
  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }
  const sandbox = {
    console, Math, Number, String, Array, Object, Map, Set, WeakMap, WeakRef, Promise,
    Error, RangeError, TypeError, Uint8Array, Int32Array, Uint32Array, Float32Array, Float64Array,
    ArrayBuffer, DataView, JSON, URL, Blob, DOMException, setTimeout, clearTimeout, queueMicrotask,
    performance: { now: () => 1000 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    EventTarget: FakeEventTarget,
    Event: class { constructor(t) { this.type = t; } },
    MessageEvent: class { constructor(t, i) { this.type = t; this.data = i?.data; } },
    BaseAudioContext: FakeBaseAudioContext,
    AudioContext: FakeAudioContext,
    OfflineAudioContext: FakeOfflineAudioContext,
    AudioNode: FakeAudioNode,
    OscillatorNode: FakeOscillatorNode,
    AudioScheduledSourceNode: FakeAudioScheduledSourceNode,
    AudioParam: FakeAudioParam,
    AudioWorkletNode: FakeAudioWorkletNode,
    __xenNativeAudioTransport: {
      open: () => ({ sampleRate: 48000, baseLatency: 128 / 48000, outputLatency: 0.005, channels: 2, worklets: true, autoStart: false }),
      post: (cid, json) => posted.push({ cid, json }),
      upload() {}, resume() {}, suspend() {}, close() {}
    },
    addEventListener() {}, removeEventListener() {}
  };
  sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), sandbox, { filename: 'native_audio_shim.js' });

  const ctx = new sandbox.AudioContext({ sampleRate: 48000 });
  const off = new FakeOfflineAudioContext();
  assert.equal(ctx instanceof FakeBaseAudioContext, true, 'NativeAudioContext must satisfy instanceof BaseAudioContext');
  assert.equal(ctx instanceof FakeAudioContext, true, 'NativeAudioContext must satisfy instanceof Real.AudioContext');
  assert.equal(ctx instanceof FakeOfflineAudioContext, false, 'NativeAudioContext MUST NOT match instanceof OfflineAudioContext (would disable xen-drum-voices & xen-bass-voices!)');
  assert.equal(off instanceof FakeOfflineAudioContext, true);
  assert.equal(off instanceof FakeBaseAudioContext, true);

  const g = ctx.createGain();
  assert.equal(g instanceof FakeAudioNode, true);
  assert.equal(g instanceof FakeOscillatorNode, false, 'NativeGainNode must not match instanceof OscillatorNode');
  assert.ok(env.sandbox);
});

test('Native live attacks leave before synchronous UI work, with one early batch per burst and ordered controls', async () => {
  const env = createShimSandbox();
  const transport = env.sandbox.__xenNativeAudioTransport;
  transport.stamps = true;
  const ctx = new env.sandbox.AudioContext();
  await ctx.resume();
  const port = name => {
    ctx.audioWorklet._processors.set(name, []);
    return new env.sandbox.AudioWorkletNode(ctx, name).port;
  };
  const classic = port('xensonar-c11-host');
  const nodal = port('xensonar-nodal-instrument-v1');
  await Promise.resolve();
  env.posted.length = 0;
  const plan = live => {
    const words = new Uint32Array(64);
    words[0] = 2 | (live ? 65536 : 0);
    return { type: 'HOT_TONE_PLAN', buffer: words.buffer };
  };
  const messages = () => env.posted.flatMap(p => JSON.parse(p.json))
    .filter(c => c[0] === 'port').map(c => JSON.parse(c[2]));
  classic.postMessage(plan(false));
  nodal.postMessage({ type: 'note', firstHit: false });
  assert.equal(env.posted.length, 0);
  classic.postMessage(plan(true));
  assert.deepEqual(messages().map(m => m.type), ['HOT_TONE_PLAN', 'note', 'HOT_TONE_PLAN']);
  for (let i = 0; i < 12; i++) classic.postMessage(plan(true));
  assert.equal(env.posted.length, 1);
  await Promise.resolve();
  assert.equal(env.posted.length, 2);
  assert.equal(messages().length, 15);
  nodal.postMessage({ type: 'note', firstHit: true });
  assert.equal(env.posted.length, 3);
  await Promise.resolve();
  assert.equal(messages().length, 16);
  transport.stamps = false;
  classic.postMessage(plan(true));
  assert.equal(env.posted.length, 3);
  await Promise.resolve();
  assert.equal(messages().length, 17);
  await ctx.close();
});

test('NativeAudioWorklet: strips ES module exports (including real RawResidentProcessor), isolates module lexical scope, and coalesces RFL state port messages', async () => {
  const env = createShimSandbox(1000);
  // Extract the raw worklet source string from src/audio/rfl/01_resident_worklet.js
  const rflFile = read('src/audio/rfl/01_resident_worklet.js');
  const startIdx = rflFile.indexOf('String.raw`') + 'String.raw`'.length;
  const endIdx = rflFile.lastIndexOf('`');
  const rflWorkletCode = rflFile.slice(startIdx, endIdx);
  assert.match(rflWorkletCode, /export\s*\{/, 'RawResidentProcessor worklet must contain ES export syntax under test');

  const modules = new Map([
    ['blob:rfl', rflWorkletCode],
    ['blob:colliding-a', 'var w = class SharedClassA {}; registerProcessor("mod-a", class extends AudioWorkletProcessor { process(){ return true; } }); export default w;'],
    ['blob:colliding-b', 'var w = function notAConstructor() {}; registerProcessor("mod-b", class extends AudioWorkletProcessor { process(){ return true; } });'],
  ]);
  env.sandbox.fetch = async (url) => ({ ok: modules.has(url), text: async () => modules.get(url) });

  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.audioWorklet.addModule('blob:rfl');
  assert.equal(ctx.audioWorklet._processors.has('xensonar-raw-resident-v1'), true, 'RawResidentProcessor must register despite ES export syntax');

  await ctx.audioWorklet.addModule('blob:colliding-a');
  await ctx.audioWorklet.addModule('blob:colliding-b');
  assert.equal(ctx.audioWorklet._processors.has('mod-a'), true);
  assert.equal(ctx.audioWorklet._processors.has('mod-b'), true);

  // Verify every emitted ['module', code] is IIFE-isolated and evaluates cleanly together in a single classic-script global scope
  const sentModules = env.posted.flatMap((p) => JSON.parse(p.json)).filter((c) => c[0] === 'module').map((c) => c[1]);
  assert.equal(sentModules.length, 3);
  const registered = new Map();
  const sharedScope = {
    AudioWorkletProcessor: class {},
    sampleRate: 48000, currentFrame: 0, currentTime: 0,
    registered,
    registerProcessor(name, cls) { registered.set(name, cls); }
  };
  sharedScope.globalThis = sharedScope;
  for (const code of sentModules) {
    assert.match(code, /^\(function\(\)\{/, 'each module must be IIFE-isolated');
    vm.runInNewContext(code, sharedScope);
  }
  assert.equal(sharedScope.registered.has('xensonar-raw-resident-v1'), true);
  assert.equal(sharedScope.registered.has('mod-a'), true);
  assert.equal(sharedScope.registered.has('mod-b'), true);

  // Verify RFL state coalescing in NativeMessagePort.postMessage
  env.posted.length = 0;
  const node = new env.sandbox.AudioWorkletNode(ctx, 'xensonar-raw-resident-v1', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
  ctx._flush();
  env.posted.length = 0;
  for (let seq = 1; seq <= 5; seq++) {
    node.port.postMessage({ type: 'state', sequence: seq, program: { rawTargetHz: 110 * seq } });
  }
  ctx._flush();
  const portCmds = env.posted.flatMap((p) => JSON.parse(p.json)).filter((c) => c[0] === 'port');
  assert.equal(portCmds.length, 1, '5 RFL state messages in the same flush must coalesce to 1');
  assert.equal(JSON.parse(portCmds[0][2]).sequence, 5);
});

test('C++ engine protects future-scheduled musical beats from timeShift, coalesces RFL state on audio thread, and skips unused worklet outputs', () => {
  const xgEngine = read('native/graph/xg_engine.cpp');
  const xgEngineH = read('native/graph/xg_engine.h');
  const xgNodeH = read('native/graph/xg_node.h');
  const xgPrelude = read('native/graph/xg_jsc_prelude.js');
  const xgJsc = read('native/graph/xg_jsc.cpp');
  const xgWorklet = read('native/graph/xg_worklet.cpp');
  const rflLegacy = require('./helpers/load_section.cjs').readRflTransport();

  assert.match(xgNodeH, /double liveShift = 0\.0;/);
  assert.match(xgEngineH, /kShiftRelax = 0\.25, kShiftMax = 0\.15;/);
  assert.match(xgEngine, /isFutureScheduled/);
  assert.match(xgEngine, /return batchStampTime <= 0\.0 \|\| t >= now;/);
  assert.match(xgEngine, /const double overdue = std::min \(kShiftMax, now - t\);/);
  assert.match(xgEngine, /p\.cancelScheduledValues \(atFor \(n, c\.x, false\), now\)/);
  assert.match(xgEngine, /"\\"type\\":\\"state\\""/);
  assert.match(xgPrelude, /text\.indexOf\('\\\\u0001t'\) === -1/);
  assert.match(xgWorklet, /io\.outUsed\[i\] = outputFanout\[i\] > 0 \? 1 : 0;/);
  assert.match(xgJsc, /if \(i < io\.outUsed\.size\(\) && ! io\.outUsed\[i\]\)/);
  assert.match(rflLegacy, /Math\.max\(\s*O\.startLeadMs\s*,\s*t\._cid\s*\?\s*45\s*:\s*0\s*\)\s*\/\s*1e3/);
  assert.match(rflLegacy, /E\.current\.nextSliceStart\s*=\s*H\s*\?\s*Math\.max\(\s*G\.currentTime\s*\+\s*0?\.018\s*,\s*Q\s*\)\s*:\s*rs/);

  // If xg_render binary is present, verify empirically that lookahead RFL notes (including <60ms ahead of stamp
  // and <15ms ahead of audio) keep exact sample timing without lagging behind neighboring notes
  const xgRender = path.join(ROOT, 'build/desktop/graph/xg_render');
  if (fs.existsSync(xgRender)) {
    const os = require('node:os');
    const { execFileSync } = require('node:child_process');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xg-future-'));
    // Batch 1 at 0.200s (stamp=0.100s -> 100ms late) raises timeShift; Batch 2 at 0.290s (stamp=0.200s -> 90ms late)
    // schedules Note 1 at 0.300s (only 10ms ahead of audio) and Note 2 at 0.500s. Neither may drift.
    const scene = {
      sampleRate: 48000, channels: 1, length: 36000,
      batches: [
        [0, [['create', 1, 'oscillator', {}], ['connect', 1, 0, 0, 0], ['create', 2, 'oscillator', {}], ['connect', 2, 0, 0, 0]]],
        [9600, [['stamp', 4800], ['create', 99, 'gain', {}]]],
        [13920, [['stamp', 9600], ['start', 2, 0.3], ['stop', 2, 0.31], ['start', 1, 0.5], ['stop', 1, 0.52]]]
      ]
    };
    const i = path.join(dir, 's.json'), o = path.join(dir, 's.f32');
    fs.writeFileSync(i, JSON.stringify(scene));
    execFileSync(xgRender, [i, o], { stdio: ['ignore', 'ignore', 'pipe'], timeout: 30000 });
    const samples = new Float32Array(fs.readFileSync(o).buffer.slice(0));
    let firstNz = -1;
    for (let k = 0; k < samples.length; k++) if (Math.abs(samples[k]) > 1e-6) { firstNz = k; break; }
    let secondNz = -1;
    for (let k = 20000; k < samples.length; k++) if (Math.abs(samples[k]) > 1e-6) { secondNz = k; break; }
    fs.rmSync(dir, { recursive: true, force: true });
    assert.ok(firstNz >= 14400 && firstNz < 14410, `near-future RFL note at 0.300s must play at frame ~14400 without timeShift lag, got frame ${firstNz}`);
    assert.ok(secondNz >= 24000 && secondNz < 24010, `future beat at 0.500s must play at frame ~24000 without timeShift drift, got frame ${secondNz}`);
  }
});

test('NativeAudioParam._prune bounds continuous setTargetAtTime streams and preserves exponential decay values', async () => {
  const env = createShimSandbox(1000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(1.0, 0.0);

  // Simulate 500 continuous 60Hz mouse-wiggle setTargetAtTime updates over ~8.3 seconds
  let t = 0.0;
  for (let i = 0; i < 500; i++) {
    t += 1 / 60;
    env.setNow(1000 + t * 1000);
    env.sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: Math.round(t * 48000), ageMs: 0, running: true }]);
    gain.gain.setTargetAtTime(0.2 + 0.6 * ((i % 7) / 6), t, 0.015);
  }
  assert.ok(gain.gain._ev.length <= 65, `setTargetAtTime stream must prune cleanly instead of leaking unboundedly, got ${gain.gain._ev.length}`);
  const val = gain.gain.value;
  assert.ok(Number.isFinite(val) && val >= 0.15 && val <= 0.85, `pruned AudioParam value must remain accurate, got ${val}`);

  // Verify C++ native worklet fast path (RFL + Drums) and silent-node Param pruning contracts
  const nativeWorklets = read('native/graph/xg_native_worklets.cpp');
  const xgWorklet = read('native/graph/xg_worklet.cpp');
  const xgParam = read('native/graph/xg_param.cpp');
  assert.match(nativeWorklets, /name == "xensonar-raw-resident-v1"/);
  assert.match(nativeWorklets, /name == "xen-drum-voices"/);
  assert.match(nativeWorklets, /name == "xen-bass-voices"/);
  assert.match(nativeWorklets, /name == "xensonar-eq-live-v2"/);
  assert.match(xgWorklet, /createNativeWorkletProcessor/);
  assert.match(xgParam, /effectiveInsertFrame/);
});

test('Native buffer and wave IDs release once per context, even after buffer updates', async () => {
  const calls = [];
  let finalize;
  const env = createShimSandbox(1000, {
    FinalizationRegistry: class {
      constructor(fn) { finalize = fn; }
      register(target, held) { calls.push({ target, held }); }
    }
  });
  const a = new env.sandbox.AudioContext(), b = new env.sandbox.AudioContext();
  const buffer = a.createBuffer(1, 128, 48000);
  const wave = a.createPeriodicWave([0, 0], [0, 1]);
  const id = a._bufferId(buffer);
  buffer.getChannelData(0)[0] = 1;
  assert.equal(a._bufferId(buffer), id);
  b._bufferId(buffer);
  const resources = calls.filter(c => c.target === buffer || c.target === wave);
  assert.equal(resources.length, 3);
  assert.ok(resources.every(c => !('ctx' in c.held)), 'finalizer must not retain a closed context');
  await b.close();
  env.posted.length = 0;
  for (const c of resources) finalize(c.held);
  a._flush();
  b._flush();
  assert.deepEqual(env.posted.map(c => [c.cid, JSON.parse(c.json)]), [[a._cid, [['release', wave._id], ['release', id]]]]);
  await a.close();
});

test('Ending multitrack input releases the capture bridge, even before worklet initialization', async () => {
  class FakeInput {
    connect() {}
    disconnect() { this.detached = true; }
  }
  class BridgeContext {
    state = 'running';
    audioWorklet = { addModule: async () => {} };
    createGain() { return { gain: {}, connect() {} }; }
    createMediaStreamSource() { return new FakeInput(); }
    async close() { this.state = 'closed'; }
  }
  class Capture extends FakeInput {
    port = { postMessage: value => { this.last = value; } };
  }
  const env = createShimSandbox(1000, { AudioContext: BridgeContext, AudioWorkletNode: Capture });
  const ctx = new env.sandbox.AudioContext();
  const track = { readyState: 'live' };
  const stream = { getAudioTracks: () => [track] };
  const input = ctx.createMediaStreamSource(stream);
  await ctx._bridge.ready;
  const { src, cap } = input._capture;
  input.disconnect();
  assert.ok(ctx._active.has(input), 'live track may reconnect');
  const pending = ctx.createMediaStreamSource(stream);
  // finish() calls MediaStreamTrack.stop(), which does not emit an ended event.
  track.readyState = 'ended';
  input.disconnect();
  pending.disconnect();
  await ctx._bridge.ready;
  assert.equal(ctx._active.size, 0);
  assert.ok(!pending._capture, 'late module resolution must not reactivate stopped capture');
  assert.equal(cap.port.onmessage, null);
  assert.equal(cap.last, 'stop');
  assert.ok(src.detached && cap.detached);
  await ctx.close();
});

test('PCM bridge discards only unread frames on overrun and re-primes on time', () => {
  const src = read('native/desktop/Resources/native_audio_shim.js');
  const processors = {};
  vm.runInNewContext(src.match(/const STREAM_WORKLET = `([\s\S]*?)`;/)[1], {
    AudioWorkletProcessor: class { constructor() { this.port = {}; } },
    registerProcessor: (name, ctor) => { processors[name] = ctor; }
  });
  const player = new processors['xen-native-pcm-player']();
  const push = value => player.port.onmessage({ data: new Float32Array(2 * 2048).fill(value) });
  const out = [[new Float32Array(128), new Float32Array(128)]];
  const render = () => { out[0].forEach(ch => ch.fill(0)); player.process([], out); };
  for (let i = 1; i <= 16; ++i) push(i);
  render(); // 128 frames already consumed from chunk 1
  push(17); // drop the remainder of chunk 1
  assert.equal(player.fill, 32768);
  render();
  assert.equal(out[0][0][0], 2);
  for (let i = 1; i <= 256; ++i) render(); // drain and underrun
  assert.equal(player.fill, 0);
  push(18);
  push(19);
  render();
  assert.equal(out[0][0][0], 18, '4096 queued frames should resume playback');
});

test('Future setTarget events survive batching and are protected against IPC delay', async () => {
  for (const stamps of [false, true]) {
    const env = createShimSandbox();
    env.sandbox.__xenNativeAudioTransport.stamps = stamps;
    const ctx = new env.sandbox.AudioContext();
    await ctx.resume();
    const gain = ctx.createGain().gain;
    ctx._flush();
    env.posted.length = 0;
    gain.setTargetAtTime(0.6, 0.001, 0.01);
    gain.setTargetAtTime(1, 0.025, 0.01);
    gain.setTargetAtTime(0, 0.5, 0.1);
    gain.setTargetAtTime(0.4, 0, 0.01);
    await Promise.resolve();
    const events = env.posted.flatMap(p => JSON.parse(p.json)).filter(c => c[3] === 'setTarget');
    assert.deepEqual(events.map(c => [c[4], c[5], c[7]]), [
      [0.6, 0.001, true], [1, 0.025, true], [0, 0.5, true], [0.4, 0, stamps ? undefined : true]
    ]);
    await ctx.close();
  }
});

test('Mouse-drag bouncer in shim: coalesces continuous set/setTarget params, flushes notes immediately, and cleans _nodes WeakRef entries', async () => {
  const env = createShimSandbox(1000);
  env.sandbox.__xenNativeAudioTransport.stamps = true;
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  const g1 = ctx.createGain();
  const g2 = ctx.createGain();
  ctx._flush();
  env.posted.length = 0;

  // 20 rapid continuous setTargetAtTime updates on g1.gain should coalesce to 1 command in the queue
  for (let i = 1; i <= 20; i++) {
    g1.gain.setTargetAtTime(i * 0.04, ctx.currentTime, 0.015);
  }
  assert.equal(ctx._queue.filter((c) => c[0] === 'param').length, 1, 'repeated continuous setTarget updates must coalesce in _queue');
  assert.ok(Math.abs(ctx._queue.find((c) => c[0] === 'param')[4] - 0.8) < 1e-6);

  // An intervening linearRampToValueAtTime is a timeline breakpoint: must NOT be overwritten by a later setTarget
  g1.gain.linearRampToValueAtTime(0.2, 0.25);
  g1.gain.setTargetAtTime(0.5, 0.3, 0.015);
  const g1Params = ctx._queue.filter((c) => c[0] === 'param' && c[1] === g1._id);
  assert.equal(g1Params.length, 3, 'continuous param before/after a ramp breakpoint must remain distinct');
  assert.equal(g1Params[1][3], 'linearRamp');

  // Pure continuous updates in live mode use the 6ms coalescing timer (not yet posted synchronously)
  ctx._flush();
  env.posted.length = 0;
  g2.gain.setTargetAtTime(0.3, ctx.currentTime, 0.015);
  await Promise.resolve();
  assert.equal(env.posted.length, 0, 'pure continuous control batch should wait for 6ms coalescing window');

  // As soon as a structural/note command arrives (createOscillator + start), it cancels the coalesce timer and flushes on microtask
  const osc = ctx.createOscillator();
  osc.start(0.41);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(env.posted.length, 1, 'note/structural command must flush immediately on microtask without waiting 6ms');
  const cmds = JSON.parse(env.posted[0].json);
  assert.ok(cmds.some((c) => c[0] === 'start'), 'flushed batch must contain the note start');
  assert.ok(cmds.some((c) => c[0] === 'param' && c[1] === g2._id), 'pending continuous param must piggyback on the note flush');

  // Verify _nodes WeakRef cleanup contract inside FinalizationRegistry callback
  const shimSrc = read('native/desktop/Resources/native_audio_shim.js');
  assert.match(shimSrc, /ctx\._nodes\?\.delete\(id\)/);
  await ctx.close();
});

test('C++ & UI mouse-drag stability contracts: 15ms clock, bouncer high-water mark, freelist ParamEvents, incremental GC, off-audio JSON parse, lock-free blobs, zero-alloc analyser & cursor guard', () => {
  const hostH = read('native/desktop/Source/NativeAudioHost.h');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const engineH = read('native/graph/xg_engine.h');
  const engineCpp = read('native/graph/xg_engine.cpp');
  const coreH = read('native/graph/xg_core.h');
  const paramCpp = read('native/graph/xg_param.cpp');
  const nodeH = read('native/graph/xg_node.h');
  const graphCpp = read('native/graph/xg_graph.cpp');
  const nodesH = read('native/graph/xg_nodes.h');
  const dynCpp = read('native/graph/xg_dynamics.cpp');
  const workletCpp = read('native/graph/xg_worklet.cpp');
  const nativeWorkletsH = read('native/graph/xg_native_worklets.h');
  const rackJs = require('./helpers/load_section.cjs').readBassAndRack();

  // 1. 32ms PLL-fed standalone clock cadence + 12ms low-priority return-IPC coalescing + outgoing analyser dedup + stats
  assert.match(hostH, /clockIntervalMs = 32\.0/);
  assert.match(hostH, /lowPriorityBatchMs = 12\.0/);
  assert.match(hostCpp, /Bouncer on return IPC: keep only the latest Analyser snapshot per node/);
  assert.match(hostCpp, /"droppedControlBatches"/);

  // 2. Engine bouncer, eager collect(), cross-batch param coalescing, non-escalating droppable Stamp, and pendingEvents analyser coalescing
  assert.match(engineH, /kLiveDroppableHighWater = 12/);
  assert.match(engineH, /droppedControlBatches\(\)/);
  assert.match(engineCpp, /b->hasStamp && b->droppable && \(! backlog\.empty\(\) \|\| queued >= kLiveDroppableHighWater\)/);
  assert.match(engineCpp, /if \((?:! currentBatchDroppable|currentBatchRaisesShift)\)\s*s = std::min \(kShiftMax/);
  assert.match(engineCpp, /LatestParam seenParams\[64\]/);
  assert.match(engineCpp, /pe\.kind == OutEvent::Kind::Analyser && pe\.node == e\.node/);

  // 3. Zero-alloc ParamEvent freelist + in-place setTarget update
  assert.match(coreH, /freeEvents/);
  assert.match(paramCpp, /acquireEvent/);
  assert.match(paramCpp, /recycleEvent/);

  // 4. Bounded incremental Context::collect() + lock-free zero-alloc fixed audioBlobSlots handoff (P12.4)
  assert.match(nodeH, /releasedIds/);
  assert.match(nodeH, /audioBlobSlots/);
  assert.match(graphCpp, /kMaxInspectPerQuantum = 64/);
  assert.match(graphCpp, /kMaxDetachPerQuantum = 16/);
  assert.match(engineCpp, /addBlobAudioThread/);

  // 5. Off-audio-thread JSON pre-parsing & const-ref ownership (prevents audio-thread JVal destruction)
  assert.match(nativeWorkletsH, /parseWorkletJson/);
  assert.match(nativeWorkletsH, /portMessageParsed/);
  assert.match(workletCpp, /void WorkletNode::portMessage \(const std::string& json, const std::shared_ptr<const JVal>& parsed\)/);

  // 6. Zero-alloc AnalyserNode snapshot buffer + bouncer cap
  assert.match(nodesH, /pendingSnapshotBuf/);
  assert.match(dynCpp, /ctx\.events\.size\(\) < 64/);

  // 7. UI mousemove hot-path guard on rack canvas
  assert.match(rackJs, /n\s*>=\s*0\s*&&\s*n\s*<\s*30\s*&&\s*__XenGridHandles\.near\(\s*e\.getVisibleGridLines\(\)/);
  assert.match(rackJs, /t\.currentTarget\.style\.cursor\s*!==\s*nextCursor/);
});

test('Round 1 native worklets (Particle & Nodal Hold) and Linux overrun watch contracts + consumed ArrayBuffer wire decode', async () => {
  const nativeWorklets = read('native/graph/xg_native_worklets.cpp');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');

  // 1. Both worklets registered in isNativeWorkletName & createNativeWorkletProcessor
  assert.match(nativeWorklets, /class NativeParticleResidentProcessor final : public NativeWorkletProcessor/);
  assert.match(nativeWorklets, /class NativeNodalHoldProcessor final : public NativeWorkletProcessor/);
  assert.match(nativeWorklets, /name == "xensonar-particle-resident-v1"/);
  assert.match(nativeWorklets, /name == "xen-nodal-hold-pcm-nh01"/);
  assert.match(nativeWorklets, /decodeBase64Exact/);
  assert.match(nativeWorklets, /static_cast<float> \(M\); \/\/ exact Math\.fround\(M\)/);

  // 2. Tightened Linux DeviceWatch overrun threshold catches repeated mild crackle (>=2 overruns/500ms)
  assert.match(audioCpp, /overrunTicks = \(overrunDelta >= 2 && current < 512\) \? overrunTicks \+ 1 : 0;/);
  assert.match(audioCpp, /overrunTicks >= 3 \|\| \(overrunDelta >= 6 && overrunTicks >= 2\)/);

  // 3. Verify NativeParticleResidentProcessor's emitted consumed payload decodes to a 320-byte ArrayBuffer in native_audio_shim.js
  const env = createShimSandbox(1000);
  env.sandbox.fetch = async () => ({ ok: true, text: async () => 'registerProcessor("xensonar-particle-resident-v1", class extends AudioWorkletProcessor { process(){ return true; } });' });
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.audioWorklet.addModule('blob:particle');
  const node = new env.sandbox.AudioWorkletNode(ctx, 'xensonar-particle-resident-v1', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: { session: 7 } });
  let got = null;
  node.port.onmessage = (ev) => { got = ev.data; };

  const rec = new Float64Array(40);
  rec[0] = 1; rec[1] = 123;
  const b64Rec = Buffer.from(rec.buffer).toString('base64');
  const wireText = `{"k":"m","d":{"type":"consumed","id":123,"reason":null,"record":{"\\u0001t":"ArrayBuffer","b":"${b64Rec}"},"session":7}}`;
  env.sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, node: node._id, type: 'message', text: wireText }]);

  assert.ok(got && got.type === 'consumed' && got.id === 123 && got.reason === null && got.session === 7);
  assert.equal(got.record.byteLength, 320, 'decoded consumed record must be a 320-byte ArrayBuffer');
  assert.equal(new Float64Array(got.record)[1], 123);
  await ctx.close();
});

test('Round 2 native worklets (Lane Shift & Material Phase) and non-blocking HOLD_TIMBRE async blob upload + latest-wins bouncer', async () => {
  const nativeWorklets = read('native/graph/xg_native_worklets.cpp');
  const nodeH = read('native/graph/xg_node.h');
  const transportJs = read('native/desktop/Resources/native_audio_transport.js');

  // 1. Material Track worklets registered in C++ with per-Context RAII LRU bank
  assert.match(nativeWorklets, /class NativeLaneShiftProcessor final : public NativeWorkletProcessor/);
  assert.match(nativeWorklets, /class NativeMaterialPhaseProcessor final : public NativeWorkletProcessor/);
  assert.match(nativeWorklets, /name == "xen-lane-time-pitch-v1"/);
  assert.match(nativeWorklets, /name == "xen-material-phase-v1"/);
  assert.match(nodeH, /std::shared_ptr<void> materialPhaseBank;/);
  assert.match(transportJs, /uploadBlobAsync\(cid, bid, u8\)/);

  // 2. Runtime verification: HOLD_TIMBRE uses uploadBlobAsync (0 sync XHR), drops superseded
  // intermediate revisions while in flight, orders blob-before-port, clears pending on HOLD_STOP,
  // and falls back to inline base64 if uploadBlobAsync fails.
  const env = createShimSandbox(1000);
  let syncBlobCalls = 0;
  const asyncQueue = [];
  env.sandbox.__xenNativeAudioTransport.uploadBlob = () => { syncBlobCalls++; return true; };
  env.sandbox.__xenNativeAudioTransport.uploadBlobAsync = (cid, bid, u8) => new Promise((resolve) => {
    asyncQueue.push({ cid, bid, len: u8.byteLength, resolve });
  });
  env.sandbox.fetch = async () => ({
    ok: true,
    text: async () => 'registerProcessor("xensonar-c11-host", class extends AudioWorkletProcessor { process(){ return true; } });',
  });

  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.audioWorklet.addModule('blob:c11');
  const node = new env.sandbox.AudioWorkletNode(ctx, 'xensonar-c11-host', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
  ctx._flush();
  env.posted.length = 0;

  const mkHoldTimbre = (rev) => ({
    type: 'HOLD_TIMBRE',
    id: 1,
    epoch: 1,
    revision: rev,
    xNorm: rev * 0.1,
    tap: { len: 2048, ch: [{ idx: 0, buf: new Float32Array(2048) }] }, // 8192 bytes >= 4096 threshold
  });

  // Fire 3 rapid HOLD_TIMBRE swaps while rev 1 is still uploading
  node.port.postMessage(mkHoldTimbre(1));
  node.port.postMessage(mkHoldTimbre(2));
  node.port.postMessage(mkHoldTimbre(3));

  assert.equal(syncBlobCalls, 0, 'HOLD_TIMBRE must never invoke synchronous uploadBlob');
  assert.equal(asyncQueue.length, 1, 'only rev 1 should be uploading while in flight; rev 2 & 3 wait in single latest-wins slot');
  ctx._flush();
  assert.equal(env.posted.length, 0, 'port message must NOT be posted before async blob upload completes');

  // Complete rev 1 upload -> rev 1 posts with ref, and rev 3 (skipping dropped rev 2!) immediately starts uploading
  asyncQueue[0].resolve(true);
  await new Promise((r) => setTimeout(r, 0));
  ctx._flush();
  const postedRevs = () => env.posted.flatMap((p) => JSON.parse(p.json)
    .filter((c) => c[0] === 'port')
    .map((c) => JSON.parse(c[2])));
  let msgs = postedRevs();
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].revision, 1);
  assert.equal(typeof msgs[0].tap.ch[0].buf.ref, 'number', 'successful async upload must use blob ref');
  assert.equal(asyncQueue.length, 2, 'rev 3 must start uploading right after rev 1 finishes (rev 2 dropped)');

  // Simulate upload failure on rev 3 while still active -> must fall back cleanly to inline base64
  asyncQueue[1].resolve(false);
  await new Promise((r) => setTimeout(r, 0));
  ctx._flush();
  msgs = postedRevs();
  const rev3 = msgs.find((m) => m.type === 'HOLD_TIMBRE' && m.revision === 3);
  assert.ok(rev3, 'rev 3 must be delivered via base64 fallback on async upload failure');
  assert.equal(rev3.tap.ch[0].buf.ref, undefined);
  assert.equal(typeof rev3.tap.ch[0].buf.b, 'string');

  // Start rev 4 (in flight) and queue rev 5, then send HOLD_STOP -> BOTH in-flight rev 4 and queued rev 5 must be suppressed
  node.port.postMessage(mkHoldTimbre(4));
  node.port.postMessage(mkHoldTimbre(5));
  assert.equal(asyncQueue.length, 3, 'rev 4 should start uploading while rev 5 waits in pending slot');
  node.port.postMessage({ type: 'HOLD_STOP', id: 1, epoch: 1 });

  asyncQueue[2].resolve(true);
  await new Promise((r) => setTimeout(r, 0));
  ctx._flush();
  assert.equal(asyncQueue.length, 3, 'HOLD_STOP must clear queued rev 5 so it never uploads');
  msgs = postedRevs();
  assert.equal(
    msgs.some((m) => m.type === 'HOLD_TIMBRE' && (m.revision === 2 || m.revision === 4 || m.revision === 5)),
    false,
    'superseded rev 2, in-flight stale rev 4, and cancelled rev 5 must never be delivered after HOLD_STOP'
  );

  await ctx.close();
});

test('Round 3 zero-copy RFL/MaterialPhase blobs, off-audio-thread retirement, Myzel G2 native C++ worklet, and per-port FIFO async load upload', async () => {
  const nodeH = read('native/graph/xg_node.h');
  const scriptH = read('native/graph/xg_script.h');
  const workletCpp = read('native/graph/xg_worklet.cpp');
  const engineH = read('native/graph/xg_engine.h');
  const engineCpp = read('native/graph/xg_engine.cpp');
  const nativeWorklets = read('native/graph/xg_native_worklets.cpp');
  const myzelCpp = read('native/graph/xg_native_myzel.cpp');
  const graphCmake = read('native/graph/CMakeLists.txt');

  // 1. 8-byte-aligned BlobStorage + lock-free SPSC off-audio-thread retirement
  assert.match(nodeH, /struct BlobStorage/);
  assert.match(nodeH, /std::vector<std::shared_ptr<void>> retired;/);
  assert.match(scriptH, /std::shared_ptr<NativeWorkletProcessor> nativeProc;/);
  assert.match(workletCpp, /if \(nativeProc\) ctx\.retire \(std::move \(nativeProc\)\);/);
  assert.match(engineH, /std::shared_ptr<void> retiredRing\[4096\];/);
  assert.match(engineCpp, /retiredRing\[t\]\.reset\(\);/);

  // 2. Zero-copy BlobArray ownership in RFL & Material Phase + Myzel G2 native C++ registration
  assert.match(nativeWorklets, /struct BlobArray/);
  assert.match(nativeWorklets, /decodeTaggedBlobArray/);
  assert.match(nativeWorklets, /left\.retireTo \(ctx\);/);
  assert.match(nativeWorklets, /cutMap\.retireTo \(ctx\);/);
  assert.match(nativeWorklets, /name == "xensonar-myzel-g"/);
  assert.match(nativeWorklets, /createMyzelGProcessor \(ctx, nodeId, optionsJson\)/);
  assert.match(myzelCpp, /class NativeMyzelGProcessor final : public NativeWorkletProcessor/);
  assert.match(myzelCpp, /\\"type\\":\\"myzel-ready\\",\\"version\\":\\"G2\\"/);
  assert.match(myzelCpp, /\\"type\\":\\"myzel-audible\\"/);
  assert.match(graphCmake, /xg_native_myzel\.cpp/);

  // 3. Runtime verification: large RFL 'load' uses uploadBlobAsync (0 sync XHR), queues follow-up
  // messages on the same port in strict FIFO order (coalescing superseded RFL state updates),
  // and falls back to base64 if an async blob upload fails.
  const env = createShimSandbox(1000);
  let syncBlobCalls = 0;
  const asyncQueue = [];
  env.sandbox.__xenNativeAudioTransport.uploadBlob = () => { syncBlobCalls++; return true; };
  env.sandbox.__xenNativeAudioTransport.uploadBlobAsync = (cid, bid, u8) => new Promise((resolve) => {
    asyncQueue.push({ cid, bid, len: u8.byteLength, resolve });
  });
  env.sandbox.fetch = async () => ({
    ok: true,
    text: async () => 'registerProcessor("xensonar-raw-resident-v1", class extends AudioWorkletProcessor { process(){ return true; } });',
  });

  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.audioWorklet.addModule('blob:rfl');
  const node = new env.sandbox.AudioWorkletNode(ctx, 'xensonar-raw-resident-v1', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
  ctx._flush();
  env.posted.length = 0;

  // Submit large stereo PCM load (2 x 8192 bytes >= 4096 threshold) + follow-up arm + 2 RFL states
  node.port.postMessage({
    type: 'load',
    session: 1,
    sampleRate: 48000,
    channels: [new Float32Array(2048), new Float32Array(2048)],
  });
  node.port.postMessage({ type: 'arm', session: 1, firstWindowSec: 0.05, sequence: 1 });
  node.port.postMessage({ type: 'state', session: 1, sequence: 2, program: { rawTargetHz: 220 } });
  node.port.postMessage({ type: 'state', session: 1, sequence: 3, program: { rawTargetHz: 330 } });

  assert.equal(syncBlobCalls, 0, 'large RFL load must never invoke synchronous uploadBlob');
  assert.equal(asyncQueue.length, 2, 'stereo load must stage both channels via uploadBlobAsync');
  ctx._flush();
  assert.equal(env.posted.length, 0, 'follow-up arm/state messages must wait in FIFO order behind in-flight load');

  // Resolve ch0 ok, ch1 fail (base64 fallback) -> load + arm + coalesced state(seq=3) delivered in exact FIFO order
  asyncQueue[0].resolve(true);
  asyncQueue[1].resolve(false);
  await new Promise((r) => setTimeout(r, 0));
  ctx._flush();

  const portMsgs = env.posted.flatMap((p) => JSON.parse(p.json)
    .filter((c) => c[0] === 'port')
    .map((c) => JSON.parse(c[2])));

  assert.equal(portMsgs.length, 3, 'load, arm, and coalesced latest state must arrive in order');
  assert.equal(portMsgs[0].type, 'load');
  assert.equal(typeof portMsgs[0].channels[0].ref, 'number', 'ch0 succeeded via async blob ref');
  assert.equal(typeof portMsgs[0].channels[1].b, 'string', 'ch1 fell back to inline base64 on failure');
  assert.equal(portMsgs[1].type, 'arm');
  assert.equal(portMsgs[2].type, 'state');
  assert.equal(portMsgs[2].sequence, 3, 'superseded state seq=2 must be coalesced while load was in flight');

  await ctx.close();
});

test('Round 4: xen-psylab-v1 (PsyLab synth & FX) runs in native C++ with full protocol and mode parity', () => {
  const nativeWorklets = read('native/graph/xg_native_worklets.cpp');
  const nativeWorkletsH = read('native/graph/xg_native_worklets.h');
  const psylabCpp = read('native/graph/xg_native_psylab.cpp');
  const graphCmake = read('native/graph/CMakeLists.txt');

  assert.match(nativeWorkletsH, /createPsyLabProcessor/);
  assert.match(nativeWorklets, /name == "xen-psylab-v1"/);
  assert.match(nativeWorklets, /createPsyLabProcessor\s*\(ctx,\s*nodeId,\s*optionsJson\)/);
  assert.match(graphCmake, /xg_native_psylab\.cpp/);

  // Verify core DSP tables, 56 parameters, all 3 operating modes (live synth, fxIn, script bounce), and full MessagePort protocol
  assert.match(psylabCpp, /kNPar = 56/);
  assert.match(psylabCpp, /kNV = 6/);
  assert.match(psylabCpp, /field\s*\("fxIn"\)/);
  assert.match(psylabCpp, /field\s*\("script"\)/);
  assert.match(psylabCpp, /t == "p"/);
  assert.match(psylabCpp, /t == "all"/);
  assert.match(psylabCpp, /t == "on"/);
  assert.match(psylabCpp, /t == "off"/);
  assert.match(psylabCpp, /t == "bend"/);
  assert.match(psylabCpp, /t == "alloff"/);
  assert.match(psylabCpp, /t == "res"/);
  assert.match(psylabCpp, /t == "dispose"/);
  assert.match(psylabCpp, /u \^= u << 13/);
});

test('Review hardening: param set/setTarget preservation, RFL port barrier, zero-copy Particle/NodalHold, orphan blob cap, and DSP UB/OOB guards', async () => {
  const env = createShimSandbox(1000);
  env.sandbox.__xenNativeAudioTransport.stamps = true;
  env.sandbox.fetch = async () => ({
    ok: true,
    text: async () => 'registerProcessor("xensonar-raw-resident-v1", class extends AudioWorkletProcessor { process(){ return true; } });',
  });
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  await ctx.audioWorklet.addModule('blob:rfl');
  const gain = ctx.createGain();
  const node = new env.sandbox.AudioWorkletNode(ctx, 'xensonar-raw-resident-v1', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] });
  ctx._flush();
  env.posted.length = 0;

  // 1. param.value = 0 followed by setTargetAtTime(1, ...) MUST keep BOTH commands (classic attack/reset envelope)
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(1, 0.1, 0.02);
  gain.gain.setTargetAtTime(0.8, 0.12, 0.02); // distinct scheduled target
  gain.gain.value = 0.5;                      // different method after setTarget also preserved
  gain.gain.value = 0.6;                      // same-method set still coalesces
  const paramCmds = ctx._queue.filter((c) => c[0] === 'param' && c[1] === gain._id);
  assert.deepEqual(
    Array.from(paramCmds, (c) => `${c[3]}:${c[4]}`),
    ['set:0', 'setTarget:1', 'setTarget:0.8', 'set:0.6'],
    'param coalescer must preserve scheduled events and only overwrite live controls'
  );

  // 2. Non-RFL port message must act as an ordering barrier for RFL state coalescing
  ctx._flush();
  env.posted.length = 0;
  node.port.postMessage({ type: 'state', sequence: 1, program: { rawTargetHz: 110 } });
  node.port.postMessage({ type: 'state', sequence: 2, program: { rawTargetHz: 220 } });
  node.port.postMessage({ type: 'reset' });
  node.port.postMessage({ type: 'state', sequence: 3, program: { rawTargetHz: 330 } });
  node.port.postMessage({ type: 'state', sequence: 4, program: { rawTargetHz: 440 } });
  ctx._flush();
  const portMsgs = env.posted.flatMap((p) => JSON.parse(p.json))
    .filter((c) => c[0] === 'port')
    .map((c) => JSON.parse(c[2]));
  assert.deepEqual(
    portMsgs.map((m) => (m.type === 'state' ? `state:${m.sequence}` : m.type)),
    ['state:2', 'reset', 'state:4'],
    'non-state port message must prevent later RFL state from reordering before it'
  );
  await ctx.close();

  // 3. C++ engine & native worklet hardening contracts
  const engineCpp = read('native/graph/xg_engine.cpp');
  const nodeH = read('native/graph/xg_node.h');
  const nativeWorklets = read('native/graph/xg_native_worklets.cpp');
  const myzelCpp = read('native/graph/xg_native_myzel.cpp');
  const psylabCpp = read('native/graph/xg_native_psylab.cpp');

  assert.match(engineCpp, /seenParams\[i\]\.cmd->method == c\.method/);
  assert.match(engineCpp, /else if \(pendingEvents\.size\(\) < 4096\)/);
  assert.match(engineCpp, /ctx\.events\.resize \(keep\)/);
  assert.match(nodeH, /kMaxAudioBlobs = 64/);
  assert.match(nodeH, /audioBlobSlots\[oldestIdx\]\.blob\.storage/);
  assert.match(nativeWorklets, /BlobArray<float> bank;/);
  assert.match(nativeWorklets, /bank\.retireTo \(ctx\);/);
  assert.match(nativeWorklets, /void retireTemplate \(std::shared_ptr<const Template> p\)/);
  assert.match(nativeWorklets, /row->channels\[i\]\.size\(\) != row->channels\[0\]\.size\(\)/);
  assert.match(myzelCpp, /if \(! \(frac >= 0\.0 && frac < 1\.0\)\) frac = 0\.0;/);
  assert.match(psylabCpp, /if \(! std::isfinite \(x\)\) return 0\.0;\s*x -= std::floor \(x\);/);
  assert.match(psylabCpp, /if \(std::isfinite \(f\) && m && m->isObj\(\)\)/);
});

test('RFL 30s accumulation fix: concrete Web Audio instanceof parity, Dbe janitor cleanup, cancelAndHold coalescing, and native RT beat-protection pressure', async () => {
  // 1. Concrete Web Audio class constructors in a webview-like environment
  class AudioNode {}
  class AudioParam {}
  class AudioScheduledSourceNode extends AudioNode {}
  class AudioDestinationNode extends AudioNode {}
  class GainNode extends AudioNode {}
  class OscillatorNode extends AudioScheduledSourceNode {}
  class ConstantSourceNode extends AudioScheduledSourceNode {}
  class AudioBufferSourceNode extends AudioScheduledSourceNode {}
  class BiquadFilterNode extends AudioNode {}
  class DelayNode extends AudioNode {}
  class StereoPannerNode extends AudioNode {}
  class WaveShaperNode extends AudioNode {}
  class DynamicsCompressorNode extends AudioNode {}
  class ChannelSplitterNode extends AudioNode {}
  class ChannelMergerNode extends AudioNode {}
  class AnalyserNode extends AudioNode {}
  class ConvolverNode extends AudioNode {}
  class MediaStreamAudioDestinationNode extends AudioNode {}
  class MediaStreamAudioSourceNode extends AudioNode {}
  class PeriodicWave {}
  class BaseAudioContext {}
  class OfflineAudioContext extends BaseAudioContext {}
  class BrowserAudioContext extends BaseAudioContext {}

  const posted = [];
  let perfNow = 1000;
  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }
  const transport = {
    stamps: true,
    open(cid, opts) { return { sampleRate: opts.sampleRate || 48000, baseLatency: 128 / 48000, outputLatency: 0.005333, channels: 2, worklets: true, autoStart: false }; },
    post(cid, json) { posted.push({ cid, cmds: JSON.parse(json) }); },
    upload() {}, resume() {}, suspend() {}, close() {}
  };
  const sandbox = {
    console, Math, Number, String, Array, Object, Map, Set, WeakMap, WeakRef, Promise, Error, RangeError, TypeError,
    Uint8Array, Int32Array, Uint32Array, Float32Array, Float64Array, ArrayBuffer, DataView, JSON, URL, Blob, DOMException,
    AudioNode, AudioParam, AudioScheduledSourceNode, AudioDestinationNode, GainNode, OscillatorNode, ConstantSourceNode,
    AudioBufferSourceNode, BiquadFilterNode, DelayNode, StereoPannerNode, WaveShaperNode, DynamicsCompressorNode,
    ChannelSplitterNode, ChannelMergerNode, AnalyserNode, ConvolverNode, MediaStreamAudioDestinationNode,
    MediaStreamAudioSourceNode, PeriodicWave, BaseAudioContext, OfflineAudioContext, AudioContext: BrowserAudioContext,
    EventTarget: FakeEventTarget,
    Event: class FakeEvent { constructor(type) { this.type = type; } },
    MessageEvent: class FakeMessageEvent { constructor(type, init) { this.type = type; this.data = init?.data; } },
    setTimeout, clearTimeout, queueMicrotask,
    performance: { now: () => perfNow },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    __xenNativeAudioTransport: transport,
    addEventListener() {}, removeEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), sandbox, { filename: 'native_audio_shim.js' });

  const ctx = new sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 48000, ageMs: 0, running: true, pressure: 0 }]);

  // Verify instanceof for ALL concrete Web Audio node subclasses (no cross-class poisoning)
  const g = ctx.createGain();
  const pan = ctx.createStereoPanner();
  const flt = ctx.createBiquadFilter();
  const osc = ctx.createOscillator();
  const bufSrc = ctx.createBufferSource();
  const cSrc = ctx.createConstantSource();
  const dly = ctx.createDelay();
  const ws = ctx.createWaveShaper();
  const comp = ctx.createDynamicsCompressor();
  const split = ctx.createChannelSplitter(2);
  const merge = ctx.createChannelMerger(2);
  const an = ctx.createAnalyser();
  const conv = ctx.createConvolver();
  const pw = ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0]));

  assert.equal(ctx instanceof sandbox.BaseAudioContext, true);
  assert.equal(ctx instanceof sandbox.OfflineAudioContext, false);
  assert.equal(ctx.destination instanceof sandbox.AudioDestinationNode, true);
  assert.equal(g instanceof sandbox.GainNode, true);
  assert.equal(g instanceof sandbox.BiquadFilterNode, false);
  assert.equal(pan instanceof sandbox.StereoPannerNode, true);
  assert.equal(flt instanceof sandbox.BiquadFilterNode, true);
  assert.equal(osc instanceof sandbox.OscillatorNode, true);
  assert.equal(osc instanceof sandbox.AudioScheduledSourceNode, true);
  assert.equal(bufSrc instanceof sandbox.AudioBufferSourceNode, true);
  assert.equal(bufSrc instanceof sandbox.AudioScheduledSourceNode, true);
  assert.equal(cSrc instanceof sandbox.ConstantSourceNode, true);
  assert.equal(dly instanceof sandbox.DelayNode, true);
  assert.equal(ws instanceof sandbox.WaveShaperNode, true);
  assert.equal(comp instanceof sandbox.DynamicsCompressorNode, true);
  assert.equal(split instanceof sandbox.ChannelSplitterNode, true);
  assert.equal(merge instanceof sandbox.ChannelMergerNode, true);
  assert.equal(an instanceof sandbox.AnalyserNode, true);
  assert.equal(conv instanceof sandbox.ConvolverNode, true);
  assert.equal(pw instanceof sandbox.PeriodicWave, true);

  // 2. Simulate 30 seconds of stationary Melodic Loop RFL notes through the REAL Dbe() + __f49RegisterRFLNode() janitor
  const ownSrc = require('./helpers/load_section.cjs').readVoiceAndRfl();
  const rflSrc = read('src/audio/02_rfl_worklet.js');
  const regFn = ownSrc.slice(ownSrc.indexOf('function __f49RegisterRFLNode'), ownSrc.indexOf('function __f49ReleaseJanitorRecord'));
  const relIdx = ownSrc.indexOf('function __f49ReleaseJanitorRecord');
  const relFn = ownSrc.slice(relIdx, ownSrc.indexOf('\n}', relIdx) + 2);
  const dbeStart = rflSrc.indexOf('function nL(');
  const dbeEnd = rflSrc.indexOf('function Nbe(', dbeStart);
  const dbeBlock = rflSrc.slice(dbeStart, dbeEnd);

  // Intercept setTimeout inside the janitor so we can advance virtual time deterministically over 30s
  const timers = [];
  sandbox.window.setTimeout = (fn) => { const id = timers.length + 1; timers.push({ id, fn, cleared: false }); return id; };
  sandbox.window.clearTimeout = (id) => { const t = timers.find((x) => x.id === id); if (t) t.cleared = true; };
  vm.runInNewContext(regFn + '\n' + relFn + '\n' + dbeBlock + '\nglobalThis.__Dbe = Dbe;', sandbox);

  const refs = { activeNodesRef: { current: new Set() } };
  const rflBus = ctx.createGain();
  ctx._flush();
  posted.length = 0;

  let totalAuxCreated = 0;
  for (let step = 0; step < 300; step++) {
    const tSec = 1.0 + step * 0.1; // 10 notes/sec for 30 full seconds (300 notes, 1,800 auxiliary nodes!)
    perfNow = 1000 + step * 100;
    sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: Math.round(tSec * 48000), ageMs: 0, running: true, pressure: 0 }]);

    const envA = ctx.createGain();
    const envM = ctx.createGain();
    const panN = ctx.createStereoPanner();
    const fltN = ctx.createBiquadFilter();
    const oscG1 = ctx.createGain();
    const oscG2 = ctx.createGain();
    envA.connect(fltN); fltN.connect(envM); envM.connect(panN); panN.connect(rflBus);
    oscG1.connect(envA); oscG2.connect(envA);
    for (const node of [envA, envM, panN, fltN, oscG1, oscG2]) {
      sandbox.__Dbe({ refs, node, cleanupDelayMs: 300 });
      totalAuxCreated++;
    }
    // Fire janitor sweeps every ~200ms just like window.setTimeout(..., 220)
    if (step % 2 === 1) {
      const pending = timers.splice(0, timers.length);
      for (const t of pending) if (!t.cleared) t.fn();
    }
  }
  ctx._flush();
  const disconnects = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'disconnect').length;
  assert.equal(totalAuxCreated, 1800);
  assert.ok(refs.activeNodesRef.current.size <= 36, `activeNodesRef leaked zombie nodes over 30s: ${refs.activeNodesRef.current.size}`);
  assert.ok(disconnects >= 1750, `expected janitor to disconnect finished RFL nodes (got ${disconnects})`);

  // 3. Coalescing of rapid live EQ/Pan/RFL cancelAndHold + setTarget knob drags within the 6ms bouncer window
  ctx._flush();
  posted.length = 0;
  const knobGain = ctx.createGain();
  ctx._flush();
  posted.length = 0;
  const nowSec = ctx.currentTime;
  for (let i = 0; i < 40; i++) {
    knobGain.gain.cancelAndHoldAtTime(nowSec + i * 0.0001);
    knobGain.gain.setTargetAtTime(0.1 + i * 0.02, nowSec + i * 0.0001, 0.02);
  }
  ctx._flush();
  const knobCmds = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'param' && c[1] === knobGain._id);
  assert.equal(knobCmds.length, 2, `expected 40 live cancelAndHold+setTarget pairs to coalesce to 2 cmds, got ${knobCmds.length}`);
  assert.equal(knobCmds[0][3], 'cancelAndHold');
  assert.equal(knobCmds[1][3], 'setTarget');
  assert.ok(Math.abs(knobCmds[1][4] - (0.1 + 39 * 0.02)) < 1e-6);

  // Standalone cancelAndHold cancels superseded setTarget in the same pending batch
  posted.length = 0;
  knobGain.gain.cancelAndHoldAtTime(nowSec);
  knobGain.gain.setTargetAtTime(0.77, nowSec, 0.02);
  knobGain.gain.cancelAndHoldAtTime(nowSec + 0.001);
  ctx._flush();
  const soloCmds = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'param' && c[1] === knobGain._id);
  assert.equal(soloCmds.length, 1, 'standalone cancelAndHold must drop superseded setTarget in same batch');
  assert.equal(soloCmds[0][3], 'cancelAndHold');

  // 4. Native RT callback pressure feeds directly into O0() pressureBias so RFL sheds load before Drums/Bass/Material Track
  sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 1500000, ageMs: 0, running: true, pressure: 0.85 }]);
  assert.equal(sandbox.__xenNativeAudioPressure, 0.85);
  const repoRoot = path.join(__dirname, '..');
  const tsCompile = require(path.join(repoRoot, 'tools/ts_module.cjs')).compileOne;
  const o0Box = { Math, Number, Array, Object, String, Map, Error, JSON, Date, performance: { now: () => perfNow }, __xenNativeAudioPressure: sandbox.__xenNativeAudioPressure };
  o0Box.globalThis = o0Box;
  vm.runInNewContext(tsCompile(path.join(repoRoot, 'src/ts/runtime/audioPressureMap.ts')) + '; globalThis.__O0 = __XenTs_audioPressureMap.calibrateAudioPressure;', o0Box);
  const quietSnap = {
    rootFollowMaterialGrainsPerSecond: 0, rootFollowSampleGrainsPerSecond: 0, residentElasticGrainsPerSecond: 0,
    scheduledToneOscillatorsPerSecond: 0, noiseAccentBuffersPerSecond: 0, voiceDeferredPerSecond: 0,
    voiceRejectedPerSecond: 0, asyncSampleLateStartsPerSecond: 0, dominantSource: 'quiet'
  };
  const pressured = o0Box.__O0(quietSnap);
  assert.equal(pressured.pressureBias, 0.85, 'native RT audio pressure must elevate O0 pressureBias for RFL load-shedding');
  assert.equal(pressured.nativeAudioPressure, 0.85);
  sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 1500000, ageMs: 0, running: false, pressure: 0.85 }]);
  assert.equal(sandbox.__xenNativeAudioPressure, 0, 'stopping native audio resets native pressure to 0');

  await ctx.close();

  // 5. C++ graph & host hardening contracts
  const graphCpp = read('native/graph/xg_graph.cpp');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  assert.match(graphCpp, /if \(s->isSource\(\) && s->sourceFinished\(\)\) removeSource \(s\);/);
  assert.match(graphCpp, /bool Context::hasEnabledUpstream \(const Node\* n\)/);
  assert.match(hostCpp, /rtLoad\.store \(cur, std::memory_order_relaxed\);/);
  assert.match(hostCpp, /o->setProperty \("pressure",/);
  assert.match(ownSrc, /drosselnWalzeBedOnly\(\)\s*\{\s*if\s*\(\s*this\.disposed\s*\)\s*return;\s*let\s+t\s*=\s*-1;\s*for\s*\(\s*const\s+n\s+of\s+this\.cylinders\s*\)\s*\{\s*if\s*\(\s*!n\.inUse\s*\)\s*continue;/);
});

test('Desktop playhead smoothness & room-loading parity (v0.2.8): PLL clock, 33ms analyser pacing, native worklet skip, 2D canvas GPU, room prewarm & zero-layout playheads', async () => {
  // 1. Smooth PLL clock eliminates ±5ms PipeWire/ALSA stamp jitter & WebKitGTK 1ms coarsening stutter
  let fakeNow = 1000.0;
  const posted = [];
  const shimSrc = read('native/desktop/Resources/native_audio_shim.js');
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakRef,
    FinalizationRegistry,
    Float32Array,
    Float64Array,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    Int16Array,
    Int32Array,
    ArrayBuffer,
    DataView,
    Promise,
    Error,
    TypeError,
    RangeError,
    JSON,
    Date,
    isFinite,
    isNaN,
    setTimeout,
    clearTimeout,
    queueMicrotask,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    performance: { timeOrigin: 1700000000000, now: () => fakeNow },
    URL: {
      createObjectURL: (blob) => `blob:test/${blob.__id || 1}`,
      revokeObjectURL: () => {},
    },
    Blob: class FakeBlob {
      constructor(parts) { this._text = parts.join(''); this.__id = Math.random(); }
      async text() { return this._text; }
    },
    fetch: async () => ({ text: async () => '' }),
    DOMException: class FakeDOMException extends Error { constructor(m, n) { super(m); this.name = n; } },
    EventTarget: globalThis.EventTarget,
    Event: globalThis.Event,
    MessageChannel: globalThis.MessageChannel,
    addEventListener() {},
    removeEventListener() {},
    __xenNativeAudioTransport: {
      stamps: true,
      open(cid, opts) { return { sampleRate: opts.sampleRate || 48000, baseLatency: 128 / 48000, outputLatency: 0.005333, channels: 2, worklets: true, autoStart: false }; },
      post(cid, json) { posted.push({ cid, cmds: JSON.parse(json) }); },
      upload() {},
      resume() {},
      suspend() {},
      close() {},
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.runInNewContext(shimSrc, sandbox, { filename: 'native_audio_shim.js' });

  const ctx = new sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  // First clock snap establishes anchor at t=1000ms -> 48000 frames (1.000s)
  sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 48000, wall: 1700000000000 + fakeNow, ageMs: 0, running: true }]);
  assert.equal(ctx.currentTime, 1.0);

  // Advance wall clock in 16.667ms rAF steps while injecting noisy ±5ms jittery 32ms clock stamps
  const smoothDeltas = [];
  let prevCur = ctx.currentTime;
  let prevTs = ctx.getOutputTimestamp().contextTime;
  for (let frame = 1; frame <= 30; frame++) {
    fakeNow += 16.6667;
    if (frame % 2 === 0) {
      const trueFrames = Math.round(48000 + (fakeNow - 1000.0) * 48);
      const jitterFrames = (frame % 4 === 0 ? 240 : -240); // ±5ms PipeWire jitter!
      sandbox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: trueFrames + jitterFrames, wall: 1700000000000 + fakeNow, ageMs: 0, running: true }]);
    }
    const cur = ctx.currentTime;
    const ts = ctx.getOutputTimestamp();
    assert.ok(cur >= prevCur, `PLL currentTime must stay monotonic (${cur} >= ${prevCur})`);
    assert.ok(ts.contextTime >= prevTs, `PLL getOutputTimestamp().contextTime must stay monotonic (${ts.contextTime} >= ${prevTs})`);
    // getOutputTimestamp().contextTime is unquantized smooth PLL time; currentTime is 128-frame quantized within 1 quantum
    const diffSec = Math.abs((ts.contextTime + ctx.outputLatency) - cur);
    assert.ok(diffSec <= (128 / 48000) + 1e-6,
      `currentTime (${cur}) and getOutputTimestamp+outputLatency (${ts.contextTime + ctx.outputLatency}) should agree within 1 quantum, diff=${diffSec}`);
    smoothDeltas.push((ts.contextTime - prevTs) * 1000);
    prevCur = cur;
    prevTs = ts.contextTime;
  }
  const minDelta = Math.min(...smoothDeltas);
  const maxDelta = Math.max(...smoothDeltas);
  assert.ok(minDelta > 15.0 && maxDelta < 18.5,
    `PLL rAF frame steps should stay silky-smooth (~16.67ms) despite ±5ms stamp jitter, got [${minDelta.toFixed(2)}, ${maxDelta.toFixed(2)}]ms`);

  // 2. NativeAnalyserNode._request() paces live requests to >= 33ms (~30 Hz) even after snapshot arrives
  posted.length = 0;
  const analyser = ctx.createAnalyser();
  ctx._flush();
  const reqCount1 = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'analyse').length;
  assert.equal(reqCount1, 1, 'initial analyser creation sends first snapshot request');
  // Snapshot returns immediately so _reqPending clears, testing the 33ms cadence gate itself
  analyser._onSnapshot(new Float32Array(analyser.fftSize));
  const buf = new Float32Array(analyser.fftSize);
  // Calling again 16ms later should be throttled (no duplicate IPC)
  fakeNow += 16;
  posted.length = 0;
  analyser.getFloatTimeDomainData(buf);
  ctx._flush();
  const reqCount2 = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'analyse').length;
  assert.equal(reqCount2, 0, 'analyser read within 33ms live pacing window must not spam IPC');
  // Calling after >= 33ms sends fresh request
  fakeNow += 20;
  posted.length = 0;
  analyser.getFloatTimeDomainData(buf);
  ctx._flush();
  const reqCount3 = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'analyse').length;
  assert.equal(reqCount3, 1, 'analyser read after 33ms window sends next request');

  // 3. NativeAudioWorklet.addModule skips redundant ['module', code] IPC when all processors are native C++
  posted.length = 0;
  const nativeProcCode = `
    class P extends AudioWorkletProcessor { process() { return true; } }
    registerProcessor('xen-psylab-v1', P);
  `;
  sandbox.fetch = async () => ({ ok: true, text: async () => nativeProcCode });
  await ctx.audioWorklet.addModule('blob:native-psylab');
  ctx._flush();
  const nativeModCmds = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'module');
  assert.equal(nativeModCmds.length, 0, 'native C++ worklet processor must NOT send redundant [module, code] IPC to JSC');

  // Custom non-native JS worklet STILL sends ['module', code] IPC
  posted.length = 0;
  const jsProcCode = `
    class CustomP extends AudioWorkletProcessor { process() { return true; } }
    registerProcessor('custom-js-proc-v1', CustomP);
  `;
  sandbox.fetch = async () => ({ ok: true, text: async () => jsProcCode });
  await ctx.audioWorklet.addModule('blob:custom-js');
  ctx._flush();
  const jsModCmds = posted.flatMap((p) => p.cmds).filter((c) => c[0] === 'module');
  assert.equal(jsModCmds.length, 1, 'non-native JS worklet processor must still ship [module, code] IPC');

  await ctx.close();

  // 4. WebKitGTK 2D canvas GPU acceleration + Desktop idle/hover room pre-warming + zero-layout/zero-rerender playheads
  const cmakePatch = read('native/desktop/cmake/patch_juce_webview.cmake');
  const bridgeJs = read('native/desktop/Resources/desktop_bridge.js');
  const bassEditorJs = read('src/runtime/instrument/12_rhythm_and_bass_editor.js');
  const djStageJs = require('./helpers/load_section.cjs').readDjMixStage();
  const canonicalJs = require('./helpers/load_section.cjs').readCanonicalRoom();

  assert.match(cmakePatch, /webkit_settings_set_enable_2d_canvas_acceleration/);
  assert.match(cmakePatch, /webkit_settings_set_enable_webgl/);
  assert.match(bridgeJs, /DESKTOP-PREWARM-01/);
  assert.match(bridgeJs, /__xenNativeAudioPressure/);
  assert.match(bridgeJs, /pointerenter/);
  assert.match(bassEditorJs, /translate3d\(/);
  assert.match(bassEditorJs, /domListsRef/);
  assert.match(djStageJs, /scaleX\(/);
  assert.match(djStageJs, /translate3d\(/);
  assert.match(canonicalJs, /__xenPlayheadGeo/);
  assert.match(canonicalJs, /clipPreviewBus:\s*__phBus/);
});

test('Wave Editor playhead & global fluidity (v0.2.9): VSync visual clock crushes WebKitGTK 12..23ms rAF jitter, stale-wall resume fix, zero-filter/zero-layout layers & prewarm yield', async () => {
  // 1. Verify __XenVisualClock crushes real measured Ubuntu 24.04 WebKitGTK 4.1 rAF jitter (12..23ms -> ~16.67ms)
  const hygieneSrc = read('src/startup/02_runtime_hygiene.js');
  const vcStart = hygieneSrc.indexOf('const __xenVisualClock=');
  const vcEnd = hygieneSrc.indexOf('globalThis.__XenStorageAlerts=', vcStart);
  assert.ok(vcStart > 0 && vcEnd > vcStart, '__xenVisualClock must be defined in 02_runtime_hygiene.js');

  let fakeNowMs = 1000;
  const vcBox = {
    Math, Number, Object, Date,
    performance: { now: () => fakeNowMs },
    window: { devicePixelRatio: 2 },
  };
  vcBox.globalThis = vcBox;
  vm.runInNewContext(hygieneSrc.slice(vcStart, vcEnd) + '\nglobalThis.__VC = __xenVisualClock;', vcBox);
  const VC = vcBox.__VC;

  // Real measured WebKitGTK 4.1 frame deltas from wk_probe.c (12..23ms callback jitter!)
  const wkDeltas = [16, 15, 17, 15, 18, 17, 17, 16, 17, 16, 17, 16, 18, 16, 15, 19, 17, 16, 20, 14, 23, 12, 16, 15, 17, 18, 16];
  let trueAudioSec = 1.0;
  const mockCtx = {
    state: 'running',
    outputLatency: 0.005,
    get currentTime() { return Math.floor(trueAudioSec * 48000 / 128) * 128 / 48000; },
    getOutputTimestamp() { return { contextTime: Math.max(0, trueAudioSec - this.outputLatency), performanceTime: fakeNowMs }; }
  };
  const st = VC.create(mockCtx, 1.0);
  const stepMs = [];
  let prevVis = VC.step(st, mockCtx, 1.0, fakeNowMs);
  for (const d of wkDeltas) {
    fakeNowMs += d;
    trueAudioSec += d / 1000;
    const vis = VC.step(st, mockCtx, 1.0, fakeNowMs);
    stepMs.push((vis - prevVis) * 1000);
    assert.ok(vis >= prevVis, 'visual playhead must never step backwards');
    prevVis = vis;
  }
  const minStep = Math.min(...stepMs);
  const maxStep = Math.max(...stepMs);
  assert.ok(minStep >= 15.8 && maxStep <= 17.6,
    `VSync clock must crush 12..23ms WebKitGTK rAF jitter into steady ~16.67ms steps, got [${minStep.toFixed(2)}, ${maxStep.toFixed(2)}]ms`);
  assert.ok(Math.abs(prevVis - (trueAudioSec - 1.0)) < 0.025,
    `VSync clock must remain tightly phase-locked to audio, drift=${(prevVis - (trueAudioSec - 1.0)).toFixed(4)}s`);
  assert.equal(VC.isBusy(), true, '__XenVisualClock.isBusy() must report active playback for DESKTOP-PREWARM-01 yield');
  assert.equal(VC.snapPx(143.284), 143.5, 'snapPx must snap to DPR=2 half-pixels');

  // 2. Cold/resumed native AudioContext guard: holds cleanly at 0 during upload stall instead of racing ahead & snapping back
  let coldAudioSec = 0;
  const coldCtx = {
    __xenNative: true,
    state: 'running',
    get currentTime() { return coldAudioSec; },
    getOutputTimestamp() { return { contextTime: coldAudioSec, performanceTime: fakeNowMs }; }
  };
  const coldSt = VC.create(coldCtx, 0.025);
  fakeNowMs += 80; // 80ms upload stall before first audio block renders
  assert.equal(VC.step(coldSt, coldCtx, 0.025, fakeNowMs), 0, 'cold native context must hold at 0 until audio actually starts');
  coldAudioSec = 0.030; // audio starts!
  fakeNowMs += 16;
  const startedVis = VC.step(coldSt, coldCtx, 0.025, fakeNowMs);
  assert.ok(Math.abs(startedVis - 0.005) < 1e-4, `once native audio ticks, playhead locks cleanly at ${startedVis}`);

  // 3. Stale pre-suspend wall clock must NEVER jump currentTime forward or freeze on resume
  let shimNow = 2000;
  const timeOrigin = 1700000000000;
  const shimBox = {
    console, Math, Number, String, Array, Object, Map, Set, WeakMap, WeakRef, FinalizationRegistry,
    Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int16Array, Int32Array, ArrayBuffer, DataView,
    Promise, Error, TypeError, RangeError, JSON, Date, isFinite, isNaN, setTimeout, clearTimeout, queueMicrotask,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    performance: { timeOrigin, now: () => shimNow },
    URL: { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} },
    Blob: class FakeBlob { constructor(p) { this._t = p.join(''); } async text() { return this._t; } },
    DOMException: class FakeDOMException extends Error { constructor(m, n) { super(m); this.name = n; } },
    EventTarget: globalThis.EventTarget, Event: globalThis.Event, MessageChannel: globalThis.MessageChannel,
    addEventListener() {}, removeEventListener() {},
    __xenNativeAudioTransport: {
      stamps: true,
      open(cid, opts) { return { sampleRate: opts.sampleRate || 48000, baseLatency: 128 / 48000, outputLatency: 0.005, channels: 2, worklets: true, autoStart: false }; },
      post() {}, upload() {}, resume() {}, suspend() {}, close() {}
    }
  };
  shimBox.window = shimBox; shimBox.globalThis = shimBox; shimBox.self = shimBox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), shimBox, { filename: 'native_audio_shim.js' });
  const ctx = new shimBox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();
  const stopWall = timeOrigin + shimNow;
  shimBox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 48000, wall: stopWall, ageMs: 0, running: true }]);
  assert.equal(ctx.currentTime, 1.0);
  // Suspend for 800ms (like Wave Editor's 1.2s auto-suspend), then resume!
  await ctx.suspend();
  shimNow += 800;
  await ctx.resume();
  // Even if a stale pre-suspend wall timestamp arrives on resume, currentTime MUST NOT jump to 1.8s!
  shimBox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 48000, wall: stopWall, ageMs: 0, running: true }]);
  assert.ok(ctx.currentTime < 1.05, `resumed context must never catapult forward on stale wall clock, got ${ctx.currentTime}`);
  // Next live audio block advances cleanly instead of freezing
  shimNow += 16;
  shimBox.__xenNativeAudioShim.dispatch([{ ctx: ctx._cid, type: 'clock', frames: 48768, wall: timeOrigin + shimNow, ageMs: 0, running: true }]);
  assert.ok(ctx.currentTime >= 1.01, `live clock must advance cleanly immediately after resume, got ${ctx.currentTime}`);
  await ctx.close();

  // 4. App-wide v0.2.9 fluidity contracts
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const waveCss = read('styles/post-oct/071-xen-wave-editor-w01-css.css');
  const waveUi = require('./helpers/load_section.cjs').readWaveUiMain();
  const compUi = read('src/forge/editor/07_composition_and_preview_ui.js') + '\n' + read('src/forge/editor/07b_preview_controls_and_panels.js');
  const labJs = require('./helpers/load_section.cjs').readLabRoom();
  const mtJs = require('./helpers/load_section.cjs').readMultitrackRoom();
  const psyJs = require('./helpers/load_section.cjs').readPsyLabRoom();
  const stemsJs = read('src/forge_and_melodic/04_render_cache_and_stems.js');
  const bridgeJs = read('native/desktop/Resources/desktop_bridge.js');

  assert.match(hostCpp, /c->running\.exchange \(r\) != r/);
  assert.match(hostCpp, /freshWall = running && ! isStalled && sw > 0\.0 && wallAgeMs >= -25\.0 && wallAgeMs < 1000\.0/);
  assert.doesNotMatch(waveCss, /\.xwe-playhead::before\{[^}]*drop-shadow/);
  assert.match(waveCss, /\.xwe-playhead-time\{[^}]*min-width:54px/);
  assert.match(waveUi, /__XenVisualClock/);
  assert.match(waveUi, /firstChild\.nodeValue=label/);
  assert.match(compUi, /this\._vclk\s*=\s*vc\s*&&\s*this\.ctx\s*\?\s*vc\.create/);
  // Exercise the real compositing branch with and without an offscreen canvas.
  const overview = labJs.slice(labJs.indexOf('function e4e('), labJs.indexOf('const __liveState =', labJs.indexOf('function e4e(')));
  assert.match(overview, /__forgeOverviewRaster\(/);
  const markerM = overview.match(/A\.__fullOverview\s*=\s*cache;/);
  assert.ok(markerM);
  const paint = vm.runInNewContext('(M,cache)=>{' + overview.slice(markerM.index + markerM[0].length) + '}');
  const calls = [], canvas = {}, pixels = {};
  const target = { drawImage: (...args) => calls.push(['canvas', ...args]), putImageData: (...args) => calls.push(['pixels', ...args]) };
  paint(target, {canvas, pixels});
  paint(target, {canvas: null, pixels});
  assert.deepEqual(calls, [['canvas', canvas, 0, 0], ['pixels', pixels, 0, 0]]);
  assert.match(mtJs, /\.xmt \.meter\{[^}]*contain:strict/);
  assert.match(mtJs, /const b=engine\.position\(rafTs\)/);
  assert.match(psyJs, /cachedW=canvas\.clientWidth\|\|PAD_W/);
  assert.match(stemsJs, /function\s+xz\(\s*e\s*\)\s*\{\s*const\s+vc\s*=\s*globalThis\.__XenVisualClock;\s*return\s+vc\s*\?\s*vc\.audioNow\(\s*e\s*\)\s*:\s*e\.currentTime;?\s*\}/);
  assert.match(bridgeJs, /isPlaybackOrInputBusy/);
});

test('Desktop Pro-Audio & Shell fluidity (v0.2.12): native C++ stretch token fix, C++ audio decoder, TCP_NODELAY/8 workers, ScopedNoDenormals, JACK driver switcher + rack input, nativeMove & shell polish', async () => {
  // 1. Verify desktop_bridge.js exposes token, audioBackends, inputMonitor, decodeAudio, zoom,
  //    and blocks accidental plain Ctrl+R / F5 reloads while allowing Ctrl+Shift+R.
  const bridgeSrc = read('native/desktop/Resources/desktop_bridge.js');
  const keyListeners = [];
  const storageMap = new Map();
  const docElStyle = {};
  const nativeCalls = [];
  const juceListeners = new Map();
  const fakeWin = {
    location: { origin: 'http://127.0.0.1:41234' },
    __xenDesktopToken: 'tok-pro-audio-99',
    __JUCE__: {
      backend: {
        emitEvent(event, request) {
          if (event === '__juce__invoke' && request.name === 'xenMidiPorts') {
            juceListeners.get('__juce__complete')({
              promiseId: request.resultId,
              result: { inputs: [{ id: 'midi-1', name: 'Keys' }], outputs: [] }
            });
          }
        },
        addEventListener(name, fn) { juceListeners.set(name, fn); },
      },
    },
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
    },
    addEventListener(type, fn) {
      if (type === 'keydown') keyListeners.push(fn);
    },
    removeEventListener() {},
    document: {
      documentElement: { style: docElStyle, appendChild() {}, classList: { add() {}, remove() {} } },
      head: { appendChild() {}, lastElementChild: null },
      getElementById: () => null,
      createElement: () => ({ id: '', textContent: '', style: {} }),
      addEventListener() {},
      querySelectorAll: () => [],
    },
    navigator: { maxTouchPoints: 0, platform: 'Linux x86_64', userAgent: 'Linux' },
    EventTarget: globalThis.EventTarget,
    Event: globalThis.Event,
    Blob: globalThis.Blob,
    AudioNode: class AudioNode { connect() {} disconnect() {} },
    AudioDestinationNode: class AudioDestinationNode {},
    performance: { now: () => 1000 },
    Math, Number, String, Array, Object, Map, Set, WeakMap, Promise, Error, Uint8Array, Float32Array, DataView, ArrayBuffer, JSON,
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    fetch: async (url, init) => {
      nativeCalls.push({ url, headers: init?.headers, len: init?.body?.byteLength });
      // Return planar stereo 4-frame Float32 payload (32 bytes)
      const f32 = new Float32Array([0.1, 0.2, 0.3, 0.4, -0.1, -0.2, -0.3, -0.4]);
      const hdrs = new Map([
        ['x-xen-sample-rate', '48000'],
        ['x-xen-channels', '2'],
        ['x-xen-frames', '4'],
        ['x-xen-format', 'FLAC'],
      ]);
      return {
        ok: true,
        headers: { get: (k) => hdrs.get(String(k).toLowerCase()) || null },
        arrayBuffer: async () => f32.buffer.slice(0),
      };
    },
    setTimeout, clearTimeout,
  };
  fakeWin.window = fakeWin;
  fakeWin.globalThis = fakeWin;
  fakeWin.self = fakeWin;
  vm.runInNewContext(bridgeSrc, fakeWin, { filename: 'desktop_bridge.js' });

  const D = fakeWin.__XenDesktop;
  assert.ok(D && D.isDesktop === true, 'bridge must publish window.__XenDesktop');
  assert.equal(D.token, 'tok-pro-audio-99', 'bridge must expose token on __XenDesktop so native C++ stretch/decode routes activate');
  assert.equal(typeof D.audioBackends, 'function');
  assert.equal(typeof D.inputMonitor, 'function');
  assert.equal(typeof D.decodeAudio, 'function');
  assert.equal(typeof D.zoom, 'function');

  // Use real DOM-compatible Event semantics. timeStamp and target are read-only.
  const midi = await fakeWin.navigator.requestMIDIAccess();
  const input = midi.inputs.get('midi-1');
  const received = [];
  input.onmidimessage = e => received.push(e);
  input.addEventListener('midimessage', e => received.push(e));
  juceListeners.get('xenMidiIn')({ id: 'midi-1', data: [144, 60, 127] });
  assert.equal(received.length, 2);
  assert.equal(received[0], received[1]);
  assert.deepEqual(Array.from(received[0].data), [144, 60, 127]);
  assert.ok(Number.isFinite(received[0].timeStamp));

  // Verify decodeAudio posts raw bytes with token + filename and unpacks planar Float32 planes
  const decoded = await D.decodeAudio(new Uint8Array([0x66, 0x4c, 0x61, 0x43]), 'take.flac');
  assert.equal(nativeCalls.length, 1);
  assert.equal(nativeCalls[0].url, '/__xen_decode?name=take.flac');
  assert.equal(nativeCalls[0].headers['X-Xen-Token'], 'tok-pro-audio-99');
  assert.equal(nativeCalls[0].headers['Content-Type'], 'application/octet-stream');
  assert.equal(decoded.channels.length, 2);
  assert.equal(decoded.frames, 4);
  assert.equal(decoded.sampleRate, 48000);
  assert.equal(decoded.format, 'FLAC');
  assert.ok(Math.abs(decoded.channels[0][2] - 0.3) < 1e-6);
  assert.ok(Math.abs(decoded.channels[1][3] - (-0.4)) < 1e-6);

  // Verify accidental Ctrl+R / F5 reload guard blocks plain reload, allows Ctrl+Shift+R, and Ctrl+= zooms
  assert.ok(keyListeners.length >= 1, 'bridge must register keyboard guard listener');
  const fireKey = (ev) => {
    let prevented = false;
    const e = { preventDefault() { prevented = true; }, stopPropagation() {}, ...ev };
    for (const fn of keyListeners) fn(e);
    return prevented;
  };
  assert.equal(fireKey({ key: 'r', ctrlKey: true, shiftKey: false, altKey: false }), true, 'plain Ctrl+R must be blocked in Desktop shell');
  assert.equal(fireKey({ key: 'F5', ctrlKey: false, shiftKey: false, altKey: false }), true, 'plain F5 must be blocked in Desktop shell');
  assert.equal(fireKey({ key: 'r', ctrlKey: true, shiftKey: true, altKey: false }), false, 'Ctrl+Shift+R hard reload must remain allowed');
  assert.equal(fireKey({ key: '=', ctrlKey: true, shiftKey: false, altKey: false }), true, 'Ctrl+= must trigger UI zoom');
  assert.equal(docElStyle.zoom, '1.05');
  assert.equal(storageMap.get('xensonar.desktop.zoom.v1'), '1.05');
  assert.equal(fireKey({ key: '0', ctrlKey: true, shiftKey: false, altKey: false }), true, 'Ctrl+0 must reset UI zoom');
  assert.equal(docElStyle.zoom, '');
  assert.equal(D.zoom(), 1);

  // 2. Verify native C++20 time-stretcher token fix in 015c-xen-stretch-w01.js (actually hits /__xen_dsp_stretch!)
  const stretchSrc = read('src/post-oct/015c-xen-stretch-w01.js');
  assert.match(stretchSrc, /const deskToken=\(desk&&desk\.token\)\|\|root\.__xenDesktopToken\|\|'';/);
  assert.match(stretchSrc, /desk\?\.isDesktop&&deskToken/);
  const stretchCalls = [];
  const stretchBox = {
    Math, Number, String, Array, Object, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Promise, Error, URLSearchParams,
    __XenDesktop: { isDesktop: true, token: 'tok-stretch-1' },
    fetch: async (url, init) => {
      stretchCalls.push({ url, token: init?.headers?.['x-xen-token'], bytes: init?.body?.byteLength });
      const out = new Float32Array([0.5, 0.25, -0.5, -0.25]);
      return { ok: true, headers: { get: () => '0.01,0.02' }, arrayBuffer: async () => out.buffer.slice(0) };
    },
  };
  stretchBox.globalThis = stretchBox;
  vm.runInNewContext(stretchSrc, stretchBox, { filename: '015c-xen-stretch-w01.js' });
  const stretchRes = await stretchBox.__XenStretchAsync([new Float32Array([0.1, 0.2]), new Float32Array([0.3, 0.4])], 48000, { time: 1.5, pitch: 1 });
  assert.equal(stretchCalls.length, 1, '__XenStretchAsync must invoke native /__xen_dsp_stretch when Desktop token is present');
  assert.match(stretchCalls[0].url, /^\/__xen_dsp_stretch\?/);
  assert.equal(stretchCalls[0].token, 'tok-stretch-1');
  assert.equal(stretchRes.engine, 'native-cpp');
  assert.equal(stretchRes.channels.length, 2);
  assert.equal(stretchRes.onsets.length, 2);

  // 3. Verify C++ Pro-Audio & Desktop Shell contracts
  const localSrvH = read('native/desktop/Source/LocalServer.h');
  const localSrvCpp = read('native/desktop/Source/LocalServer.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const hostH = read('native/desktop/Source/NativeAudioHost.h');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const streamCpp = read('native/desktop/Source/WebStreamProcessor.cpp');
  const audioH = read('native/desktop/Source/AudioEngine.h');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const linuxWinH = read('native/desktop/Source/LinuxWindowState.h');
  const linuxWinCpp = read('native/desktop/Source/LinuxWindowState.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const webviewPatch = read('native/desktop/cmake/patch_juce_webview.cmake');
  const timingJs = require('./helpers/load_section.cjs').readTimingAndAdmission();
  const cmakeLists = read('native/desktop/CMakeLists.txt');

  // LocalServer: 8 workers, TCP_NODELAY, /__xen_decode
  assert.match(localSrvH, /juce::ThreadPool workers \{ (?:8|16) \};/);
  assert.match(localSrvCpp, /TCP_NODELAY/);
  assert.match(localSrvCpp, /path == "\/__xen_decode"/);

  // Main.cpp: native C++ juce::AudioFormatManager decoder endpoint
  assert.match(mainCpp, /req\.path == "\/__xen_decode"/);
  assert.match(mainCpp, /juce::AudioFormatManager/);
  assert.match(mainCpp, /x-xen-engine", "native-cpp"/);

  // RT Audio stability: ScopedNoDenormals + RT load telemetry
  assert.match(hostH, /float getRtLoad\(\) const/);
  assert.match(hostCpp, /juce::ScopedNoDenormals noDenormals;/);
  assert.match(streamCpp, /juce::ScopedNoDenormals noDenormals;/);

  // Pro-Audio JACK/ALSA/WASAPI/CoreAudio backend switcher + external/JACK rack input monitor (OFF by default)
  assert.match(audioH, /class InputMonitorProcessor : public juce::AudioProcessor/);
  assert.match(audioH, /juce::var describeBackends\(\)/);
  assert.match(audioH, /juce::var setAudioBackend \(const juce::String& typeName\)/);
  assert.match(audioH, /juce::var setInputMonitor \(bool enable\)/);
  assert.match(audioCpp, /AudioGraphIOProcessor::audioInputNode/);
  assert.match(audioCpp, /deviceManager\.setCurrentAudioDeviceType \(target->getTypeName\(\), true\)/);
  assert.match(audioCpp, /"rtLoadPct"/);
  assert.match(audioCpp, /"inputMonitor"/);

  // Linux compositor-native _NET_WM_MOVERESIZE + 120Hz GPU resize pacing + WebKitGTK swipe/cache polish
  assert.match(linuxWinH, /bool beginNativeMove \(void\* nativeWindowHandle, int rootX, int rootY\)/);
  assert.match(linuxWinCpp, /_NET_WM_MOVERESIZE/);
  assert.match(linuxWinCpp, /XUngrabPointer/);
  assert.match(shellCpp, /withNativeIntegrationEnabled/);
  assert.match(shellCpp, /xenAudioBackends/);
  assert.match(shellCpp, /xenInputMonitor/);
  assert.match(shellCpp, /what == "nativeMove"/);
  assert.match(shellCpp, /paceMs = WebViewDrawing::inUse\(\) \? 8u : 16u/);
  assert.match(webviewPatch, /XEN_WEBVIEW_PRO_POLISH/);
  assert.match(webviewPatch, /webkit_settings_set_enable_back_forward_navigation_gestures/);

  // Desktop UI menu + native compositor drag wiring + bumped version
  assert.match(timingJs, /D\.window\("nativeMove"/);
  assert.match(timingJs, /D\.audioBackends\?\.\(/);
  assert.match(timingJs, /D\.inputMonitor\?\.\(/);
  const version = cmakeLists.match(/project\(XenSonarDesktop VERSION (\d+)\.(\d+)\.(\d+)/);
  assert.ok(version, 'desktop version must be declared');
  const [, major, minor, patch] = version.map(Number);
  assert.ok(major > 0 || minor > 2 || (minor === 2 && patch >= 12), 'pro-audio features require desktop >= 0.2.12');
});

test('Chaos-Stern 2D Morph multi-core C++20 engine: xg_morph.h/.cpp, /__xen_dsp_morph endpoint, 3-band highBand Precise mode, and Desktop dispatch with JS fallback', () => {
  const morphH = read('native/graph/xg_morph.h');
  const morphCpp = read('native/graph/xg_morph.cpp');
  const graphCmake = read('native/graph/CMakeLists.txt');
  const localSrvCpp = read('native/desktop/Source/LocalServer.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const spaintJs = require('./helpers/load_section.cjs').readSpaintMain();
  const spaintCoreJs = read('src/post-oct/015d-xen-wave-spaint-core-w01.js');

  assert.match(morphH, /bool parseMorphPayload/);
  assert.match(morphH, /MorphResult renderMorph2D/);
  assert.match(morphCpp, /OfflinePool::global\(\)/);
  assert.doesNotMatch(morphCpp, /std::async\s*\(/);
  assert.match(morphCpp, /kBassFc\s*=\s*400\.0/);
  assert.match(morphCpp, /kHighFc\s*=\s*4500\.0/);
  assert.match(graphCmake, /xg_morph\.cpp/);
  assert.match(localSrvCpp, /path == "\/__xen_dsp_morph"/);
  assert.match(mainCpp, /#include "xg_morph\.h"/);
  assert.match(mainCpp, /req\.path == "\/__xen_dsp_morph"/);
  assert.match(mainCpp, /xg::renderMorph2D/);
  assert.match(spaintJs, /canUseNativeMorph\(/);
  assert.match(spaintJs, /encodeNativeMorphPayload\(/);
  assert.match(spaintJs, /root\.fetch\('\/__xen_dsp_morph'/);
  assert.match(spaintJs, /highBand:d\.highBand!==false/);
  assert.match(spaintJs, /runJsFallback\(\)/);
  assert.match(spaintCoreJs, /BASS_MAX_SEC=30/);
  assert.match(spaintCoreJs, /HIGH_MAX_SEC=30/);
  assert.match(spaintCoreJs, /VBUD=16/);
});

test('Desktop Hi-Res Extract Timbre contracts: C++20 xg_extract/xg_timbre, /__xen_dsp_extract & /__xen_dsp_timbre endpoints, Wave Editor & Forge dynamic Hi-Res pipelines', () => {
  const extractH = read('native/graph/xg_extract.h');
  const extractCpp = read('native/graph/xg_extract.cpp');
  const timbreH = read('native/graph/xg_timbre.h');
  const timbreCpp = read('native/graph/xg_timbre.cpp');
  const graphCmake = read('native/graph/CMakeLists.txt');
  const localSrvCpp = read('native/desktop/Source/LocalServer.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const forgeState = read('src/app/forge/05_forge_state_and_analysis.js');
  const forgeAudio = read('src/app/forge/06_donor_audio_and_audition.js');
  const bodyMod = read('src/forge/module_bundle/07_donorBodyModel.js');
  const evidenceMod = read('src/forge/module_bundle/10_donorSpectralEvidence.js');
  const hybridMod = read('src/forge/module_bundle/06_donorHybridModel.js');
  const windowsMod = read('src/forge/module_bundle/11_donorSourceWindows.js');
  const filmMod = read('src/forge/module_bundle/18_donorSpectralFilm.js');
  const appRuntime = read('src/01_app_runtime.js');

  // 1. C++20 multi-core 3-band spectral isolator (xg_extract) & Hi-Res Donor Timbre analyzer (xg_timbre)
  assert.match(extractH, /bool parseExtractPayload/);
  assert.match(extractH, /ExtractResult extractRegion3Band/);
  assert.match(extractCpp, /OfflinePool::global\(\)/);
  assert.doesNotMatch(extractCpp, /std::async\s*\(/);
  assert.match(extractCpp, /8192/);
  assert.match(extractCpp, /4096/);
  assert.match(extractCpp, /512/);

  assert.match(timbreH, /bool parseTimbrePayload/);
  assert.match(timbreH, /TimbreResult analyzeDonorBodyNative/);
  assert.match(timbreCpp, /OfflinePool::global\(\)/);
  assert.doesNotMatch(timbreCpp, /std::async\s*\(/);
  assert.match(timbreCpp, /donor-body-v3/);
  assert.match(timbreCpp, /131072/);

  assert.match(graphCmake, /xg_extract\.cpp/);
  assert.match(graphCmake, /xg_timbre\.cpp/);

  // 2. LocalServer & Main.cpp native endpoints
  assert.match(localSrvCpp, /path == "\/__xen_dsp_extract"/);
  assert.match(localSrvCpp, /path == "\/__xen_dsp_timbre"/);
  assert.match(mainCpp, /#include "xg_extract\.h"/);
  assert.match(mainCpp, /#include "xg_timbre\.h"/);
  assert.match(mainCpp, /req\.path == "\/__xen_dsp_extract"/);
  assert.match(mainCpp, /req\.path == "\/__xen_dsp_timbre"/);
  assert.match(mainCpp, /xg::extractRegion3Band/);
  assert.match(mainCpp, /xg::analyzeDonorBodyNative/);

  // 3. Forge live + bundled Hi-Res donor analysis & dynamic-capacity synthesis
  assert.match(forgeState, /__xenTryNativeTimbre/);
  assert.match(forgeState, /\/__xen_dsp_timbre/);
  assert.match(forgeState, /131072/);
  assert.match(forgeAudio, /hiResDesktop:\s*hiDesk/);
  assert.match(forgeAudio, /32768/);
  assert.match(forgeAudio, /hires/);
  assert.match(bodyMod, /\/__xen_dsp_timbre/);
  assert.match(evidenceMod, /131072/);
  assert.match(hybridMod, /const maxDurSec = hiRes \? 30 : 8;/);
  assert.match(windowsMod, /const stride = isDesktopHiRes\(\) \? 1 : 3;/);
  assert.match(filmMod, /isDesktopHiRes\(\) \? 8192 : 4096/);
  assert.match(appRuntime, /const maxDur=hiRes\?30\.01:8\.01;/);
});

test('Desktop-vs-Browser engine parity & breakthrough contracts: 3 C++20 capture worklets, multi-core spectrogram, native libFLAC, Hi-Res repair, and lifted Desktop budgets', () => {
  const capCpp = read('native/graph/xg_native_capture.cpp');
  const nwCpp = read('native/graph/xg_native_worklets.cpp');
  const specH = read('native/graph/xg_spectrogram.h');
  const specCpp = read('native/graph/xg_spectrogram.cpp');
  const graphCmake = read('native/graph/CMakeLists.txt');
  const localSrvCpp = read('native/desktop/Source/LocalServer.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const shimJs = read('native/desktop/Resources/native_audio_shim.js');
  const spectralJs = read('src/post-oct/015d-xen-wave-spectral-w01.js');
  const flacJs = read('src/audio/03_flac_encoder.js');
  const repairJs = read('src/post-oct/015c-xen-wave-repair-w01.js');
  const waveModJs = read('src/post-oct/015-xen-wave-editor-w01-modules.js');
  const waveAnaJs = read('src/post-oct/015b-xen-wave-analysis.js');
  const waveDspJs = read('src/post-oct/015c-xen-wave-dsp-w01.js');
  const stemRecJs = read('src/post-oct/036-xen-stem-recorder.js');

  // 1. Native C++20 capture worklets (zero JSC / zero GC, works on Windows too)
  assert.match(capCpp, /class NativeMasterPcmCaptureProcessor/);
  assert.match(capCpp, /class NativeStemsCaptureProcessor/);
  assert.match(capCpp, /class NativeMultitrackCaptureProcessor/);
  assert.match(nwCpp, /name == "xensonar-master-pcm-v2"/);
  assert.match(nwCpp, /name == "xensonar-stems-pcm-v1"/);
  assert.match(nwCpp, /name == "xen-mt-capture"/);
  assert.match(shimJs, /'xensonar-master-pcm-v2'/);
  assert.match(shimJs, /'xensonar-stems-pcm-v1'/);
  assert.match(shimJs, /'xen-mt-capture'/);
  assert.match(shimJs, /if \(!ctx\._worklets && !(?:entry\.)?allNative\)/);
  assert.match(shimJs, /data\.kind === 'recycle' && NATIVE_WORKLET_PROCESSORS\.has/);

  // 2. Multi-core C++20 spectrogram engine & Desktop expanded cache budgets
  assert.match(specH, /bool parseSpectrogramPayload/);
  assert.match(specH, /SpectrogramResult computeSpectrogramNative/);
  assert.match(specCpp, /OfflinePool::global\(\)/);
  assert.doesNotMatch(specCpp, /std::async\s*\(/);
  assert.match(graphCmake, /xg_native_capture\.cpp/);
  assert.match(graphCmake, /xg_spectrogram\.cpp/);
  assert.match(localSrvCpp, /path == "\/__xen_dsp_spectrogram"/);
  assert.match(mainCpp, /#include "xg_spectrogram\.h"/);
  assert.match(mainCpp, /req\.path == "\/__xen_dsp_spectrogram"/);
  assert.match(spectralJs, /\/__xen_dsp_spectrogram/);
  assert.match(spectralJs, /isDesktop\(\)\?512:160/);
  assert.match(spectralJs, /isDesktop\(\)\?10:3/);

  // 3. Native libFLAC export & native decodeAudioData fast path
  assert.match(localSrvCpp, /path == "\/__xen_encode_flac"/);
  assert.match(mainCpp, /req\.path == "\/__xen_encode_flac"/);
  assert.match(mainCpp, /juce::FlacAudioFormat/);
  assert.match(flacJs, /__xenTryNativeFlacEncode/);
  assert.match(flacJs, /\/__xen_encode_flac\?/);
  assert.match(shimJs, /desk\.decodeAudio\(data\)/);
  assert.match(shimJs, /resampleCubic/);

  // 4. Desktop Hi-Res Repair DSP & lifted Browser caps
  assert.match(repairJs, /isDesktopHiRes=\(\)=>!!\(globalThis\.__xenDesktopHiRes\|\|globalThis\.__XenDesktop\?\.isDesktop\)/);
  assert.match(repairJs, /sr>=88200\?8192:4096/);
  assert.match(repairJs, /const autoCap=isDesktopHiRes\(\)\?1800:600/);
  assert.match(repairJs, /stereoLinked:true/);
  assert.match(waveModJs, /DESKTOP_MAX_AUTO_HISTORY_BYTES = 1536 \* 1024 \* 1024/);
  assert.match(waveModJs, /defaultMaxSteps = isDesk \? 128 : 64/);
  assert.match(waveAnaJs, /__XEN_AUDIO_ANALYSIS_DESKTOP_MAX_SEC=1800/);
  assert.match(waveDspJs, /globalThis\.__xenDesktopHiRes \? 60 : 20/);
  assert.match(waveDspJs, /maxPcmMiB\s*=\s*global\.__XenDesktop\?\.isDesktop\s*\?\s*1024\s*:\s*512/);
  assert.match(stemRecJs, /DESKTOP_MAX_SECONDS=1800/);
});

test('NativeAudioContext runtime: decodeAudioData uses native decodeAudio with cubic resampling and falls back cleanly on null; capture recycle messages drop zero-IPC', async () => {
  const env = createShimSandbox(1000);
  let nativeCalls = 0, webFallbackCalls = 0;
  const FakeAudioBuffer = class {
    constructor({ numberOfChannels, length, sampleRate }) {
      this.numberOfChannels = numberOfChannels;
      this.length = length;
      this.sampleRate = sampleRate;
      this.duration = length / sampleRate;
      this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    }
    getChannelData(c) { return this._ch[c]; }
  };
  env.sandbox.AudioBuffer = FakeAudioBuffer;
  env.sandbox.__xenNativeAudioShim.Real.OfflineAudioContext = class {
    constructor(ch, len, sr) { this.sampleRate = sr; }
    decodeAudioData(ab) {
      webFallbackCalls++;
      const b = new FakeAudioBuffer({ numberOfChannels: 1, length: 64, sampleRate: this.sampleRate });
      b.getChannelData(0)[0] = ab.byteLength;
      return Promise.resolve(b);
    }
  };
  env.sandbox.__XenDesktop = {
    isDesktop: true,
    async decodeAudio(ab) {
      nativeCalls++;
      const tag = new Uint8Array(ab)[0];
      if (tag === 0xff) return null; // force fallback
      // Return a 24 kHz 2-ch ramp -> must resample to 48 kHz (2x length)
      const L = new Float32Array(100), R = new Float32Array(100);
      for (let i = 0; i < 100; i++) { L[i] = i / 100; R[i] = -i / 100; }
      return { channels: [L, R], sampleRate: 24000, frames: 100, format: 'FLAC', engine: 'native-cpp' };
    }
  };

  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  const rawFlac = new Uint8Array(32); rawFlac[0] = 0x66;
  const decoded = await ctx.decodeAudioData(rawFlac.buffer);
  assert.equal(nativeCalls, 1);
  assert.equal(webFallbackCalls, 0);
  assert.equal(decoded.sampleRate, 48000);
  assert.equal(decoded.numberOfChannels, 2);
  assert.equal(decoded.length, 200);
  assert.ok(Math.abs(decoded.getChannelData(0)[100] - 0.5) < 0.02);
  assert.ok(Math.abs(decoded.getChannelData(1)[100] + 0.5) < 0.02);

  // Unsupported format returns null from native -> clean fallback with intact copied bytes
  const rawExotic = new Uint8Array(40); rawExotic[0] = 0xff;
  const fallbackBuf = await ctx.decodeAudioData(rawExotic.buffer);
  assert.equal(nativeCalls, 2);
  assert.equal(webFallbackCalls, 1);
  assert.equal(fallbackBuf.getChannelData(0)[0], 40);

  // Native capture worklet drops recycle messages over IPC without posting or uploading blobs
  ctx.audioWorklet._processors.set('xensonar-master-pcm-v2', []);
  const capNode = new env.sandbox.AudioWorkletNode(ctx, 'xensonar-master-pcm-v2', { numberOfInputs: 1, numberOfOutputs: 1 });
  ctx._flush();
  const beforePosts = env.posted.length;
  capNode.port.postMessage({ kind: 'recycle', data: new ArrayBuffer(8192 * 8) });
  ctx._flush();
  assert.equal(env.posted.length, beforePosts, 'recycle messages to native C++ capture worklets must not serialize over IPC');
});

test('Desktop CI JUCE 9.0.7 compliance, socket headers, zero-clone native decode, and stem recorder snapshot stability', async () => {
  const mainCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/Main.cpp'), 'utf8');
  const cmakeTxt = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/CMakeLists.txt'), 'utf8');
  const localSrvCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/LocalServer.cpp'), 'utf8');
  const capCpp = fs.readFileSync(path.join(__dirname, '..', 'native/graph/xg_native_capture.cpp'), 'utf8');
  const shimJs = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Resources/native_audio_shim.js'), 'utf8');
  const stemRecJs = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/036-xen-stem-recorder.js'), 'utf8');

  // 1. JUCE 9.0.7 AudioFormatWriterOptions API (legacy 6-arg createWriterFor was removed in JUCE 9)
  assert.match(mainCpp, /std::unique_ptr<juce::OutputStream>\s+memOut\s*=\s*std::make_unique<juce::MemoryOutputStream>/);
  assert.match(mainCpp, /juce::AudioFormatWriterOptions\{\}/);
  assert.match(mainCpp, /\.withSampleRate\s*\(sr\)/);
  assert.match(mainCpp, /\.withNumChannels\s*\(numCh\)/);
  assert.match(mainCpp, /\.withBitsPerSample\s*\(bits\)/);
  assert.match(mainCpp, /\.withQualityOptionIndex\s*\(level\)/);
  assert.match(mainCpp, /flac\.createWriterFor\s*\(memOut,\s*writerOpts\)/);
  assert.match(mainCpp, /writer->writeFromAudioSampleBuffer\s*\(tmp,\s*0,\s*n\)/);
  assert.doesNotMatch(mainCpp, /flac\.createWriterFor\s*\([^)]*,[^)]*,[^)]*,/);
  assert.doesNotMatch(mainCpp, /juce::j(min|max)\s*<\s*juce::int64\s*>/,
    'juce::jmin/jmax<juce::int64> triggers juce::dsp::SIMDRegister<long long> incomplete-type compile error on Linux x86_64 GCC; use std::min/std::max');
  assert.match(mainCpp, /std::unique_ptr<juce::InputStream>\s+memStream\s*=\s*std::make_unique<juce::MemoryInputStream>/);
  assert.match(cmakeTxt, /JUCE_USE_FLAC=1/);
  assert.match(cmakeTxt, /JUCE_USE_OGGVORBIS=1/);

  // 2. Cross-platform headers for IPPROTO_TCP and std::ptrdiff_t
  assert.match(localSrvCpp, /#include <winsock2\.h>/);
  assert.match(localSrvCpp, /#include <netinet\/in\.h>/);
  assert.match(capCpp, /#include <cstddef>/);
  assert.doesNotMatch(capCpp, /\(ptrdiff_t\)/);

  // 3. Zero eager ArrayBuffer clone before native decodeAudio (avoids 2x peak RAM on large Desktop files)
  assert.doesNotMatch(shimJs, /const fallbackCopy = data instanceof ArrayBuffer/);

  // 4. Stem recorder snapshot() returns a referentially stable object (prevents React #185 useSyncExternalStore loop)
  const sandbox = {
    window: null,
    console,
    Math,
    Date,
    setTimeout,
    clearTimeout,
    URL,
    Blob,
    Float32Array,
    Uint8Array,
    Int16Array,
    DataView,
    ArrayBuffer,
    Promise,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(stemRecJs, sandbox, { filename: '036-xen-stem-recorder.js' });
  const api = sandbox.__XenStemRecorder;
  assert.ok(api && typeof api.snapshot === 'function');
  const sBrowser1 = api.snapshot();
  const sBrowser2 = api.snapshot();
  assert.strictEqual(sBrowser1, sBrowser2, 'Browser stem recorder snapshot must be referentially stable');
  assert.equal(sBrowser1.maxMs, 300 * 1000);

  sandbox.__XenDesktop = { isDesktop: true };
  const sDesk1 = api.snapshot();
  const sDesk2 = api.snapshot();
  assert.strictEqual(sDesk1, sDesk2, 'Desktop stem recorder snapshot must be referentially stable');
  assert.equal(sDesk1.maxMs, 1800 * 1000);
});

test('Wave Editor Desktop VST3/LV2/AU native session, offline render, browser isolation, and Spectral Paint integration', async () => {
  const audioH = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/AudioEngine.h'), 'utf8');
  const audioCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/AudioEngine.cpp'), 'utf8');
  const rackH = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/RackWindow.h'), 'utf8');
  const rackCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/RackWindow.cpp'), 'utf8');
  const shellCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/ShellComponent.cpp'), 'utf8');
  const localSrvCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/LocalServer.cpp'), 'utf8');
  const mainCpp = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Source/Main.cpp'), 'utf8');
  const bridgeJs = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
  const dspJs = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');
  const uiJs = require('./helpers/load_section.cjs').readWaveUiMain();
  const spaintJs = require('./helpers/load_section.cjs').readSpaintMain();

  // 1. Native C++ contracts & safety invariants
  assert.match(audioH, /struct WavePluginRenderResult/);
  assert.match(audioH, /openWavePluginSession\s*\(/);
  assert.match(audioH, /hasWavePluginSession\s*\(/);
  assert.match(audioH, /renderWavePluginOffline\s*\(/);
  assert.match(audioCpp, /setNonRealtime\s*\(true\)/);
  assert.match(audioCpp, /getLatencySamples\s*\(\)/);
  assert.match(audioCpp, /getTailLengthSeconds\s*\(\)/);
  assert.doesNotMatch(audioCpp, /juce::j(min|max)\s*<\s*juce::int64\s*>/);
  assert.match(rackH, /openWaveEditor\s*\(/);
  assert.match(rackH, /closeWaveEditor\s*\(/);
  assert.match(rackCpp, /notifyWavePluginWindowClosed\s*\(stageKey\)/);

  // Editor window must always be closed BEFORE replacing or destroying its AudioProcessor session
  assert.match(shellCpp, /xenWavePluginOpen/);
  assert.match(shellCpp, /if\s*\(!\s*engine\.hasWavePluginSession\s*\(stageKey,\s*pluginId\)\)\s*rack\.closeWaveEditor\s*\(stageKey\)/);
  assert.match(shellCpp, /xenWavePluginClose[\s\S]*rack\.closeWaveEditor\s*\(stageKey\)[\s\S]*engine\.closeWavePluginSession\s*\(stageKey\)/);
  assert.match(shellCpp, /emitEventIfBrowserIsVisible\s*\("xenWavePluginChanged"/);

  // LocalServer & Main.cpp binary offline VST render endpoint
  assert.match(localSrvCpp, /path == "\/__xen_vst_render"/);
  assert.match(mainCpp, /"\/__xen_vst_render"/);
  assert.match(mainCpp, /renderWavePluginOffline\s*\(/);
  assert.match(mainCpp, /x-xen-engine",\s*"native-vst"/);

  // Desktop bridge wavePlugin surface
  assert.match(bridgeJs, /xenWavePluginChanged/);
  assert.match(bridgeJs, /wavePlugin:\s*Object\.freeze\(\{/);
  assert.match(bridgeJs, /\/__xen_vst_render/);

  // 2. UI & Spectral Paint browser-isolation + integration contracts
  assert.match(uiJs, /const\s+hasVst\s*=\s*!!root\.__XenDesktop\?\.wavePlugin;[\s\S]*?!e\.desktopOnly\s*\|\|\s*hasVst/);
  assert.match(uiJs, /['"]data-xwe-add-vst['"]\s*:\s*['"]true['"]/);
  assert.match(uiJs, /VST3 \/ LV2 \/ AU Plug-ins/);
  assert.match(uiJs, /Open Plugin UI/);
  assert.match(uiJs, /wavePlugin\?\.onChanged/);
  assert.match(spaintJs, /node\.type\s*===\s*['"]vstPlugin['"]/);
  assert.match(spaintJs, /pid:\s*n\.pluginId/);

  // 3. Runtime DSP execution test: Browser isolation vs Desktop native render + Wet automation + Tail modes
  const makeDspSandbox = (desktopBridge) => {
    class MockWorker {
      constructor() {
        this.onmessage = null;
        this.onerror = null;
      }
      postMessage(msg) {
        const chs = msg.channels.map((c) => new Float32Array(c));
        queueMicrotask(() => {
          if (this.onmessage) {
            this.onmessage({
              data: {
                kind: 'result',
                result: {
                  channels: chs,
                  sampleRate: msg.sampleRate,
                  frames: chs[0].length,
                  metrics: { effects: [] },
                },
              },
            });
          }
        });
      }
      terminate() {}
    }
    const sb = {
      window: null,
      console,
      Math,
      Date,
      Float32Array,
      Int32Array,
      Uint8Array,
      Uint32Array,
      ArrayBuffer,
      DataView,
      Promise,
      Set,
      Map,
      Error,
      TypeError,
      RangeError,
      DOMException,
      URL: { createObjectURL: () => 'blob:mock-w01', revokeObjectURL: () => {} },
      Blob,
      Worker: MockWorker,
      setTimeout,
      clearTimeout,
      __XenDesktop: desktopBridge,
    };
    sb.window = sb;
    sb.globalThis = sb;
    vm.createContext(sb);
    vm.runInContext(dspJs, sb, { filename: '015c-xen-wave-dsp-w01.js' });
    return sb.__XenWaveDSPW01;
  };

  // Browser environment: capability must be false and effect marked desktopOnly
  const browserDsp = makeDspSandbox(undefined);
  assert.equal(browserDsp.capabilities.vstPlugin, false);
  assert.equal(browserDsp.registry.vstPlugin.desktopOnly, true);

  // Desktop environment: capability true, executes native renderOffline with wet mix, outputDb, and extend/truncate tail
  const nativeCalls = [];
  const desktopDsp = makeDspSandbox({
    isDesktop: true,
    wavePlugin: {
      async renderOffline(opts) {
        nativeCalls.push(opts);
        const inLen = opts.channels[0].length;
        const tailFrames = 16;
        const outLen = inLen + tailFrames;
        const out = opts.channels.map((ch) => {
          const dst = new Float32Array(outLen);
          for (let i = 0; i < inLen; i++) dst[i] = ch[i] * 2.0; // mock +6 dB plugin
          for (let i = inLen; i < outLen; i++) dst[i] = 0.25;  // mock reverb tail
          return dst;
        });
        return {
          channels: out,
          frames: outLen,
          tailFrames,
          latencySamples: 64,
          plugin: 'MockReverb (VST3)',
          engine: 'native-vst',
        };
      },
    },
  });
  assert.equal(desktopDsp.capabilities.vstPlugin, true);

  const srcL = new Float32Array(32).fill(0.2);
  const srcR = new Float32Array(32).fill(-0.1);

  // Case A: unset pluginId => neutral pass-through, no native call
  const passRes = await desktopDsp.render({
    channels: [srcL, srcR],
    sampleRate: 48000,
    range: { start: 0, end: 32 },
    tailMode: 'extend',
    nodes: [{ id: 's0', type: 'vstPlugin', enabled: true, params: { wet: 1, outputDb: 0, tailSec: 0 } }],
  });
  assert.equal(nativeCalls.length, 0);
  assert.equal(passRes.channels[0].length, 32);
  assert.ok(Math.abs(passRes.channels[0][5] - 0.2) < 1e-6);

  // Case B: active VST3 plugin with 50% wet, +0 dB, extend tail
  const extRes = await desktopDsp.render({
    channels: [srcL, srcR],
    sampleRate: 48000,
    range: { start: 0, end: 32 },
    tailMode: 'extend',
    nodes: [{
      id: 's1',
      type: 'vstPlugin',
      enabled: true,
      pluginId: 'mock-reverb-vst3',
      pluginName: 'MockReverb',
      pluginFormat: 'VST3',
      vstStageKey: 'stage-key-1',
      vstStateB64: 'AAAA',
      params: { wet: 0.5, outputDb: 0, tailSec: 1.5 },
    }],
  });
  assert.equal(nativeCalls.length, 1);
  assert.equal(nativeCalls[0].pluginId, 'mock-reverb-vst3');
  assert.equal(nativeCalls[0].stageKey, 'stage-key-1');
  assert.equal(nativeCalls[0].tailSec, 1.5);
  assert.equal(extRes.channels[0].length, 48, 'extend tailMode should preserve 16-sample native tail');
  // dry=0.2, wet=0.4 at 50% wet => 0.3
  assert.ok(Math.abs(extRes.channels[0][10] - 0.3) < 1e-5, `expected ~0.3, got ${extRes.channels[0][10]}`);
  // tail region at wet=0.5 should be non-zero (0.25 * 0.5 * fade)
  assert.ok(extRes.channels[0][35] > 0.01, `expected audible tail in extend mode, got ${extRes.channels[0][35]}`);

  // Case C: truncate tailMode with wet automation lane (0 -> 1)
  const truncRes = await desktopDsp.render({
    channels: [srcL, srcR],
    sampleRate: 48000,
    range: { start: 0, end: 32 },
    tailMode: 'truncate',
    nodes: [{
      id: 's2',
      type: 'vstPlugin',
      enabled: true,
      pluginId: 'mock-reverb-vst3',
      vstStageKey: 'stage-key-2',
      params: { wet: 1, outputDb: 0, tailSec: 0 },
      automation: {
        wet: {
          points: [
            { frame: 0, value: 0 },
            { frame: 31, value: 1 },
          ],
        },
      },
    }],
  });
  assert.equal(truncRes.channels[0].length, 32, 'truncate tailMode must keep original length');
  // frame 0 => wet=0 => dry 0.2; frame 31 => wet=1 => wet 0.4
  assert.ok(Math.abs(truncRes.channels[0][0] - 0.2) < 1e-4, `expected dry 0.2 at start, got ${truncRes.channels[0][0]}`);
  assert.ok(Math.abs(truncRes.channels[0][31] - 0.4) < 1e-4, `expected full wet 0.4 at end, got ${truncRes.channels[0][31]}`);
});



