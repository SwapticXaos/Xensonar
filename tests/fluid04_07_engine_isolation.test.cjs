'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const TRANSPORT_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_transport.js'), 'utf8');
const SHIM_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_shim.js'), 'utf8');

function loadShimSandbox(fetchMap, { worklets = true } = {}) {
  const emitted = [];
  const listeners = new Map();
  let previewExecutions = 0;

  const sandbox = {
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    Promise,
    Error,
    TypeError,
    SyntaxError,
    RangeError,
    DOMException: global.DOMException || class DOMException extends Error { constructor(m, n) { super(m); this.name = n || 'Error'; } },
    EventTarget: global.EventTarget,
    Event: global.Event,
    MessageEvent: global.MessageEvent,
    Float32Array,
    Float64Array,
    Uint8Array,
    Uint16Array,
    Int16Array,
    Int32Array,
    Uint32Array,
    ArrayBuffer,
    DataView,
    AudioBuffer: function FakeAudioBuffer() {},
    AudioContext: function FakeWebAudioContext() {},
    OfflineAudioContext: function FakeOfflineAudioContext() {},
    AudioWorkletNode: function FakeWebWorkletNode() {},
    AudioNode: function FakeNode() {},
    AudioParam: function FakeParam() {},
    AudioScheduledSourceNode: function FakeScheduled() {},
    BaseAudioContext: function FakeBase() {},
    setTimeout,
    clearTimeout,
    queueMicrotask,
    performance: { now: () => 1000, timeOrigin: 1_700_000_000_000 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    localStorage: { getItem: () => null, setItem: () => {} },
    __bumpPreviewCount: () => { previewExecutions += 1; },
    fetch: (url) => {
      const key = String(url);
      if (!Object.prototype.hasOwnProperty.call(fetchMap, key)) {
        return Promise.resolve({ ok: false, status: 404, text: () => Promise.resolve('') });
      }
      return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve(fetchMap[key]) });
    },
    __xenDesktopToken: 'test-token',
    __xenNativeAudioInfo: { sampleRate: 48000, defaultOn: true, worklets, asyncLargePcm: true },
    __JUCE__: {
      backend: {
        addEventListener(name, fn) { listeners.set(name, fn); },
        emitEvent(name, msg) { emitted.push({ name, msg }); },
      },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(TRANSPORT_SRC, sandbox, { filename: 'native_audio_transport.js' });
  vm.runInContext(SHIM_SRC, sandbox, { filename: 'native_audio_shim.js' });
  return { sandbox, emitted, getPreviewExecutions: () => previewExecutions };
}

test('FLUID-07: NativeAudioWorklet.addModule caches parsed preview across distinct blob URLs and skips module IPC for native worklets', async () => {
  const nativeSource = `
    globalThis.__bumpPreviewCount();
    class EqProc extends AudioWorkletProcessor {
      static get parameterDescriptors() {
        return [{ name: 'gain', defaultValue: 1, minValue: 0, maxValue: 2, automationRate: 'a-rate' }];
      }
      process() { return true; }
    }
    registerProcessor('xensonar-eq-live-v2', EqProc);
  `;
  const customSource = `
    globalThis.__bumpPreviewCount();
    class CustomProc extends AudioWorkletProcessor {
      static get parameterDescriptors() {
        return [{ name: 'mix', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' }];
      }
      process() { return true; }
    }
    registerProcessor('custom-user-proc', CustomProc);
  `;

  const { sandbox, emitted, getPreviewExecutions } = loadShimSandbox({
    'blob:https://xensonar.local/native-1': nativeSource,
    'blob:https://xensonar.local/native-2': nativeSource,
    'blob:https://xensonar.local/custom-1': customSource,
    'blob:https://xensonar.local/custom-2': customSource,
  });

  const ctx1 = new sandbox.AudioContext();
  const ctx2 = new sandbox.AudioContext();

  // First load of native worklet compiles preview once, sends zero ['module', ...] IPC.
  await ctx1.audioWorklet.addModule('blob:https://xensonar.local/native-1');
  assert.equal(getPreviewExecutions(), 1, 'first native addModule executes preview once');
  assert.equal(ctx1.audioWorklet._processors.get('xensonar-eq-live-v2').length, 1);

  // Second load on a new AudioContext with a brand-new blob URL hits source preview cache (zero recompilation!).
  await ctx2.audioWorklet.addModule('blob:https://xensonar.local/native-2');
  assert.equal(getPreviewExecutions(), 1, 'second native addModule with new blob URL hits preview cache');
  assert.equal(ctx2.audioWorklet._processors.get('xensonar-eq-live-v2').length, 1);

  const postedBatches = () => emitted
    .filter((e) => e.name === 'xenNativeAudio' && e.msg && e.msg.t === 'post')
    .map((e) => ({ cid: e.msg.c, cmds: JSON.parse(e.msg.j) }));

  const moduleCmdsAfterNative = postedBatches().flatMap((b) => b.cmds).filter((c) => c[0] === 'module');
  assert.equal(moduleCmdsAfterNative.length, 0, 'native C++ worklets send zero JSC module IPC');

  // Non-native worklet caches preview compilation across contexts, while still sending ['module'] to each context's ScriptHost.
  await ctx1.audioWorklet.addModule('blob:https://xensonar.local/custom-1');
  await ctx2.audioWorklet.addModule('blob:https://xensonar.local/custom-2');
  assert.equal(getPreviewExecutions(), 2, 'custom worklet preview compiled once across two contexts');

  const moduleCmdsByCtx = postedBatches()
    .filter((b) => b.cmds.some((c) => c[0] === 'module'))
    .map((b) => b.cid);
  assert.deepEqual(moduleCmdsByCtx, [ctx1._cid, ctx2._cid], 'each context receives module code for non-native worklets');
});

test('FLUID-04/05/06/07: NativeAudioHost enables live isolation, async convolvers, and raw analyser coalescing before Base64', () => {
  const hostH = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/NativeAudioHost.h'), 'utf8');
  const hostCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/NativeAudioHost.cpp'), 'utf8');
  const graphCmake = fs.readFileSync(path.join(ROOT, 'native/graph/CMakeLists.txt'), 'utf8');

  assert.match(hostH, /engine\.setLiveMode\s*\(\s*true\s*\)/, 'NativeAudioHost enables live quantum budgeting');
  assert.match(hostH, /engine\.setAsyncConvolverPrepare\s*\(\s*true\s*\)/, 'NativeAudioHost enables off-message-thread convolver prepare');
  assert.match(hostH, /std::vector<PendingAnalyser>\s+pendingAnalysers;/, 'NativeAudioHost declares raw PendingAnalyser coalescing buffer');

  assert.match(hostCpp, /pendingAnalysers\.erase\s*\(/, 'NativeAudioHost purges pendingAnalysers on session/context teardown');
  assert.match(hostCpp, /pendingAnalysers\.clear\s*\(\);/, 'NativeAudioHost clears pendingAnalysers on closeAll and flush');
  assert.match(graphCmake, /fluid_p1_isolation/, 'CMakeLists.txt registers C++ fluid_p1_isolation test suite');
});
