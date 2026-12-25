'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const OBS_SRC = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/02_observation_and_sample_storage.js'), 'utf8');
const SHIM_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_shim.js'), 'utf8');

function extractProbeSnippet() {
  const sm = OBS_SRC.match(/const\s+mw\s*=\s*["']xensonar-blob-worklet-smoke-probe["']/);
  const start = sm ? sm.index : -1;
  const em = start >= 0 ? OBS_SRC.slice(start).match(/const\s+nee\s*=\s*\[/) : null;
  const end = em ? start + em.index : -1;
  assert.ok(start >= 0 && end > start, 'blob worklet smoke probe snippet located');
  return OBS_SRC.slice(start, end) + '\n;globalThis.__testExports = { mw, JZ, tee, eee };';
}

function makeProbeEnv({ protocol = 'http:', nativeTransport = null } = {}) {
  const blobContents = new Map();
  let blobSeq = 0;
  let revoked = 0;
  let timers = new Map();
  let nextTimer = 1;
  let clearedTimers = 0;
  const createdNodes = [];

  class FakeBlob {
    constructor(parts, opts) { this.parts = parts; this.type = opts?.type || ''; }
    text() { return Promise.resolve(this.parts.join('')); }
  }
  const FakeURL = {
    createObjectURL(blob) {
      const u = `blob:probe/${++blobSeq}`;
      blobContents.set(u, blob);
      return u;
    },
    revokeObjectURL(u) {
      if (blobContents.delete(u)) revoked += 1;
    },
  };

  class FakeAudioWorkletNode {
    constructor(ctx, name, opts) {
      this.ctx = ctx;
      this.name = name;
      this.opts = opts;
      this.disconnected = false;
      this.portClosed = false;
      this.postedToProcessor = [];
      this.port = {
        onmessage: null,
        postMessage: (m) => { this.postedToProcessor.push(m); },
        close: () => { this.portClosed = true; },
      };
      createdNodes.push(this);
    }
    connect(dst) { this.connectedTo = dst; }
    disconnect() { this.disconnected = true; }
  }

  const sandbox = {
    // the clock helper must see this sandbox's fake `performance`
    clockMs: () => sandbox.performance.now(),
    Blob: FakeBlob,
    URL: FakeURL,
    AudioWorkletNode: FakeAudioWorkletNode,
    WeakMap,
    Promise,
    Error,
    String,
    performance: { now: () => 1234 },
    Date,
    ih: { existing: () => ({ authorizeSilent() {} }) },
    location: { protocol },
    __xenNativeAudioTransport: nativeTransport,
    setTimeout(fn, ms) {
      const id = nextTimer++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) {
      if (timers.delete(id)) clearedTimers += 1;
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(extractProbeSnippet(), sandbox);

  return {
    sandbox,
    exports: sandbox.__testExports,
    blobContents,
    createdNodes,
    timers,
    getRevoked: () => revoked,
    getClearedTimers: () => clearedTimers,
  };
}

async function testVerifiedNativeLiveSkipsProbeWithoutOpModule() {
  const posted = [];
  const transport = {
    stamps: true,
    open: () => ({ sampleRate: 48000, baseLatency: 0.002, outputLatency: 0.01, channels: 2, worklets: true }),
    post: (cid, json) => posted.push({ cid, cmds: JSON.parse(json) }),
    resume: () => Promise.resolve(),
    suspend: () => Promise.resolve(),
    close: () => Promise.resolve(),
    upload: () => {},
  };

  // Boot the real native_audio_shim.js against this transport
  const shimSandbox = {
    Event,
    EventTarget,
    DOMException,
    ErrorEvent: class extends Event { constructor(t, o) { super(t); this.message = o?.message || ''; } },
    Blob,
    URL,
    AudioContext: class RealAudioContext {},
    AudioWorkletNode: class RealAudioWorkletNode {},
    AudioBuffer: class {},
    Uint8Array, Uint32Array, Float32Array, Map, Set, WeakMap, WeakRef,
    Promise, Error, TypeError, Number, String, Array, Math, Object, JSON,
    queueMicrotask,
    performance: { now: () => 1000, timeOrigin: 1000 },
    console: { log() {}, warn() {}, error() {} },
    setTimeout, clearTimeout,
    addEventListener() {}, removeEventListener() {},
    __xenNativeAudioTransport: transport,
  };
  shimSandbox.window = shimSandbox;
  shimSandbox.globalThis = shimSandbox;
  vm.createContext(shimSandbox);
  vm.runInContext(SHIM_SRC, shimSandbox);

  const nativeCtx = new shimSandbox.AudioContext();
  let addModuleCalls = 0;
  const origAddModule = nativeCtx.audioWorklet.addModule.bind(nativeCtx.audioWorklet);
  nativeCtx.audioWorklet.addModule = (...args) => { addModuleCalls += 1; return origAddModule(...args); };

  // Also verify probe name is NOT in NATIVE_WORKLET_PROCESSORS
  assert.equal(SHIM_SRC.includes('xensonar-blob-worklet-smoke-probe'), false, 'smoke probe must not be added to native processor list');

  const env = makeProbeEnv({ protocol: 'http:', nativeTransport: transport });
  const res = await env.exports.tee(nativeCtx);
  assert.equal(res.status, 'skipped', 'verified native live context skips optional blob smoke probe');
  assert.equal(res.detail, 'skipped-on-verified-native-live-context');
  assert.equal(addModuleCalls, 0, 'addModule must not be called on verified native live context');
  await Promise.resolve();
  const moduleCmds = posted.flatMap(p => p.cmds).filter(c => c[0] === 'module');
  assert.equal(moduleCmds.length, 0, 'zero Op::Module commands emitted during native live power-on probe');

  // Unknown user worklet error message remains intact
  assert.throws(
    () => new shimSandbox.AudioWorkletNode(nativeCtx, 'unknown-user-worklet-xyz'),
    /The node name 'unknown-user-worklet-xyz' is not defined in AudioWorkletGlobalScope/
  );
  await nativeCtx.close();
}

async function testBrowserProbeRunsAndTerminatesAfterReadiness() {
  const env = makeProbeEnv({ protocol: 'http:' });
  let addedModuleUrl = null;
  let loadedCode = null;
  const browserCtx = {
    destination: { isDest: true },
    audioWorklet: {
      async addModule(u) {
        addedModuleUrl = u;
        const blob = env.blobContents.get(u);
        loadedCode = await blob.text();
      },
    },
    createGain() {
      return { gain: { value: 1 }, connected: false, disconnected: false, connect() { this.connected = true; }, disconnect() { this.disconnected = true; } };
    },
  };

  const res = await env.exports.tee(browserCtx);
  assert.equal(res.status, 'loaded', 'browser context runs real blob worklet smoke probe');
  assert.ok(addedModuleUrl, 'blob URL passed to addModule');
  assert.equal(env.getRevoked(), 1, 'blob URL revoked in finally');
  assert.equal(env.createdNodes.length, 1);

  // Execute the actual registered processor class to verify process() returns false (bounded)
  let registeredName = null;
  let ProcessorCtor = null;
  const postedFromProcessor = [];
  class FakeAudioWorkletProcessor {
    constructor() {
      this.port = {
        onmessage: null,
        postMessage: (m) => postedFromProcessor.push(m),
      };
    }
  }
  vm.runInNewContext(loadedCode, {
    AudioWorkletProcessor: FakeAudioWorkletProcessor,
    registerProcessor: (name, ctor) => { registeredName = name; ProcessorCtor = ctor; },
  });
  assert.equal(registeredName, 'xensonar-blob-worklet-smoke-probe');
  const proc = new ProcessorCtor();
  assert.equal(postedFromProcessor.length, 1);
  assert.equal(postedFromProcessor[0].type, 'xensonar-blob-worklet-smoke-ready');
  const outBuf = new Float32Array(128).fill(0.5);
  const keepAlive = proc.process([], [[outBuf]]);
  assert.equal(keepAlive, false, 'browser smoke probe processor must terminate (return false) instead of running forever');
  assert.equal(outBuf[0], 0, 'output zeroed');

  // Delivering ready message cleans up immediately and cancels the 90ms fallback timer
  const node = env.createdNodes[0];
  assert.equal(env.timers.size, 1);
  node.port.onmessage({ data: { type: 'xensonar-blob-worklet-smoke-ready' } });
  assert.equal(node.disconnected, true, 'node disconnected upon ready signal');
  assert.equal(node.portClosed, true, 'port closed upon ready signal');
  assert.equal(env.timers.size, 0, 'fallback timer cleared on early readiness cleanup');
  assert.equal(env.getClearedTimers(), 1);
}

async function testFileOriginStillReturnsUnsupported() {
  const env = makeProbeEnv({ protocol: 'file:' });
  let addModuleCalls = 0;
  const ctx = { audioWorklet: { addModule() { addModuleCalls += 1; } } };
  const res = await env.exports.tee(ctx);
  assert.equal(res.status, 'unsupported');
  assert.equal(res.detail, 'file-origin-blocks-blob-worklet');
  assert.equal(addModuleCalls, 0);
}

(async () => {
  await testVerifiedNativeLiveSkipsProbeWithoutOpModule();
  await testBrowserProbeRunsAndTerminatesAfterReadiness();
  await testFileOriginStillReturnsUnsupported();
  console.log('worklet_probe_p11a.test.cjs: PASS');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
