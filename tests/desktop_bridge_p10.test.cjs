'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const BRIDGE_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
const SHIM_SRC = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_shim.js'), 'utf8');

function createBridgeHarness({ selfTest = false, initialRoomsLoaded = [] } = {}) {
  const docListeners = new Map();
  const winListeners = new Map();
  const backendListeners = new Map();
  const emittedEvents = [];
  const savedFiles = [];
  const loadedRooms = new Set(initialRoomsLoaded);
  const loadedChunks = new Set();
  const liveBlobUrls = new Map();
  let blobSeq = 0;

  const trackAdd = (map, type, fn) => {
    let s = map.get(type);
    if (!s) { s = new Set(); map.set(type, s); }
    s.add(fn);
  };
  const trackRemove = (map, type, fn) => {
    const s = map.get(type);
    if (s) s.delete(fn);
  };

  class FakeAudioDestinationNode {
    constructor(ctx) { this.context = ctx; }
  }
  class FakeAudioNode {
    constructor(ctx) {
      this.context = ctx;
      this.connected = new Set();
      this.disconnectedCount = 0;
    }
    connect(dest) {
      this.connected.add(dest);
      return dest;
    }
    disconnect(dest) {
      this.disconnectedCount += 1;
      if (dest) this.connected.delete(dest);
      else this.connected.clear();
    }
  }
  class FakeGainNode extends FakeAudioNode {
    constructor(ctx) {
      super(ctx);
      this.gain = {
        value: 1,
        cancelScheduledValues() {},
        setValueAtTime(v) { this.value = v; },
        linearRampToValueAtTime(v) { this.value = v; },
      };
    }
  }
  const activeWorkletNodes = new Set();
  class FakeAudioWorkletNode extends FakeAudioNode {
    constructor(ctx, name) {
      super(ctx);
      this.name = name;
      this.closed = false;
      this.posted = [];
      this.port = {
        onmessage: null,
        postMessage: (m) => { this.posted.push(m); },
        close: () => { this.closed = true; activeWorkletNodes.delete(this); },
      };
      activeWorkletNodes.add(this);
    }
  }
  class FakeAudioContext extends EventTarget {
    constructor() {
      super();
      this.sampleRate = 48000;
      this.currentTime = 0;
      this.state = 'running';
      this.destination = new FakeAudioDestinationNode(this);
      this.audioWorklet = {
        addModule: async () => {},
      };
      this._stateListeners = 0;
    }
    addEventListener(type, fn, opts) {
      if (type === 'statechange') this._stateListeners += 1;
      return super.addEventListener(type, fn, opts);
    }
    removeEventListener(type, fn, opts) {
      if (type === 'statechange') this._stateListeners -= 1;
      return super.removeEventListener(type, fn, opts);
    }
    createGain() { return new FakeGainNode(this); }
    suspend() {
      this.state = 'suspended';
      this.dispatchEvent(new Event('statechange'));
      return Promise.resolve();
    }
    resume() {
      this.state = 'running';
      this.dispatchEvent(new Event('statechange'));
      return Promise.resolve();
    }
    close() {
      this.state = 'closed';
      this.dispatchEvent(new Event('statechange'));
      return Promise.resolve();
    }
  }

  class FakeAnchor {
    constructor() { this._attrs = new Map(); this.href = ''; }
    setAttribute(k, v) { this._attrs.set(k, String(v)); if (k === 'href') this.href = String(v); }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null; }
    hasAttribute(k) { return this._attrs.has(k); }
    click() {}
  }

  const backend = {
    addEventListener(type, fn) {
      trackAdd(backendListeners, type, fn);
    },
    emitEvent(type, payload) {
      emittedEvents.push({ type, payload });
      if (type === '__juce__invoke') {
        const { name, resultId } = payload;
        let result = null;
        if (name === 'xenMidiPorts') {
          result = {
            inputs: [{ id: 'in-1', name: 'Keystep' }],
            outputs: [{ id: 'out-1', name: 'XenSonar Native Rack' }],
          };
        }
        const cbs = backendListeners.get('__juce__complete');
        if (cbs) {
          for (const cb of [...cbs]) cb({ promiseId: resultId, result });
        }
      }
    },
  };

  const FakeURL = class extends URL {
    static createObjectURL(blob) {
      const u = `blob:http://127.0.0.1/${++blobSeq}`;
      liveBlobUrls.set(u, blob);
      return u;
    }
    static revokeObjectURL(u) {
      liveBlobUrls.delete(u);
    }
  };

  const doc = {
    readyState: 'loading',
    hidden: false,
    head: { lastElementChild: null, appendChild() {} },
    documentElement: { style: {}, classList: { contains: () => false, add() {}, remove() {} } },
    getElementById: () => null,
    createElement: () => ({ id: '', textContent: '' }),
    addEventListener(type, fn) { trackAdd(docListeners, type, fn); },
    removeEventListener(type, fn) { trackRemove(docListeners, type, fn); },
  };

  const sandbox = {
    Event,
    EventTarget,
    Blob,
    File: typeof File !== 'undefined' ? File : class FakeFile extends Blob { constructor(p, n) { super(p); this.name = n; } },
    DOMException,
    URL: FakeURL,
    Uint8Array,
    Float32Array,
    Map,
    Set,
    WeakMap,
    WeakRef,
    FinalizationRegistry,
    Promise,
    Error,
    Number,
    String,
    Array,
    Math,
    Object,
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    performance: { now: () => 1000 },
    console: { log() {}, warn() {}, error() {} },
    setTimeout,
    clearTimeout,
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); } },
    location: { href: 'http://127.0.0.1/', origin: 'http://127.0.0.1' },
    navigator: { platform: 'Linux', userAgent: 'Linux' },
    document: doc,
    AudioNode: FakeAudioNode,
    AudioDestinationNode: FakeAudioDestinationNode,
    AudioContext: FakeAudioContext,
    AudioWorkletNode: FakeAudioWorkletNode,
    HTMLAnchorElement: FakeAnchor,
    fetch: async (url, opts = {}) => {
      if (String(url).startsWith('/__xen_save')) {
        const parsed = new URL(String(url), 'http://127.0.0.1');
        const bodyBuf = opts.body && typeof opts.body.arrayBuffer === 'function'
          ? Buffer.from(await opts.body.arrayBuffer())
          : Buffer.from(opts.body || '');
        savedFiles.push({
          name: parsed.searchParams.get('name') || '',
          bytes: bodyBuf,
        });
        return { ok: true, json: async () => ({ ok: true, name: parsed.searchParams.get('name') || 'saved.wav' }) };
      }
      if (String(url).startsWith('blob:')) {
        const blob = liveBlobUrls.get(url);
        if (!blob) throw new Error(`Blob URL already revoked: ${url}`);
        return { ok: true, blob: async () => blob };
      }
      throw new Error(`Unexpected fetch: ${url}`);
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.__JUCE__ = { backend };
  sandbox.__xenDesktopToken = 'test-token';
  sandbox.__xenDesktopSelfTest = selfTest;
  sandbox.__XenLazyLoader = {
    isLoaded: (kind, key) => kind === 'room' ? loadedRooms.has(key) : loadedChunks.has(key),
    loadRoom: (key) => { loadedRooms.add(key); },
    loadChunk: (key) => { loadedChunks.add(key); },
  };
  sandbox.addEventListener = (type, fn) => trackAdd(winListeners, type, fn);
  sandbox.removeEventListener = (type, fn) => trackRemove(winListeners, type, fn);

  vm.createContext(sandbox);
  vm.runInContext(BRIDGE_SRC, sandbox);

  return {
    sandbox,
    docListeners,
    backendListeners,
    emittedEvents,
    savedFiles,
    activeWorkletNodes,
    loadedRooms,
    emitMidi(msg) {
      const cbs = backendListeners.get('xenMidiIn');
      if (cbs) for (const cb of [...cbs]) cb(msg);
    },
  };
}

async function testBridgeTapCleanup50Cycles() {
  const h = createBridgeHarness({ selfTest: true });
  const { sandbox, activeWorkletNodes, emittedEvents } = h;
  sandbox.__XenDesktop.setRouteToNative(true);

  const contexts = [];
  for (let i = 0; i < 50; i += 1) {
    const ctx = new sandbox.AudioContext();
    const g = ctx.createGain();
    g.connect(ctx.destination);
    await new Promise(r => setTimeout(r, 0));
    assert.equal(activeWorkletNodes.size, 1, `cycle ${i}: 1 active tap worklet while open`);

    // Suspend/resume must NOT tear down tap
    await ctx.suspend();
    assert.equal(activeWorkletNodes.size, 1, `cycle ${i}: suspend preserves tap`);
    await ctx.resume();
    assert.equal(activeWorkletNodes.size, 1, `cycle ${i}: resume preserves tap`);

    const node = [...activeWorkletNodes][0];
    await ctx.close();
    assert.equal(activeWorkletNodes.size, 0, `cycle ${i}: close releases tap and closes port`);
    assert.equal(node.closed, true, `cycle ${i}: tap worklet port closed`);
    assert.equal(node.port.onmessage, null, `cycle ${i}: tap worklet onmessage cleared`);
    assert.equal(ctx._stateListeners, 0, `cycle ${i}: statechange listener removed`);
    contexts.push(ctx);
  }

  // Switching route after 50 closed contexts must not touch closed taps or throw
  sandbox.__XenDesktop.setRouteToNative(false);
  sandbox.__XenDesktop.setRouteToNative(true);
  const pcmCount = emittedEvents.filter(e => e.type === 'xenPcm').length;
  assert.equal(pcmCount, 0, 'no stale PCM emitted after close');
}

async function testBridgeMidiSingleSubscription50Cycles() {
  const h = createBridgeHarness({ selfTest: true });
  const { sandbox, backendListeners, emitMidi } = h;

  // 50 requestMIDIAccess cycles -> still exactly 1 native 'midi' subscription
  const kept = [];
  for (let i = 0; i < 50; i += 1) {
    const access = await sandbox.navigator.requestMIDIAccess();
    if (i < 2) kept.push(access);
    else {
      for (const p of access.inputs.values()) await p.close();
    }
  }
  assert.equal(backendListeners.get('xenMidiIn')?.size, 1, 'exactly 1 native MIDI subscription across 50 requests');

  // Independent clients have independent Input instances & onmidimessage handlers, and receive each event once
  const [a1, a2] = kept;
  const p1 = a1.inputs.get('in-1');
  const p2 = a2.inputs.get('in-1');
  assert.notEqual(p1, p2, 'separate clients must not share mutable Input port object');
  assert.equal(p1.id, p2.id);

  const recv1 = [], recv2 = [];
  p1.onmidimessage = ev => recv1.push(['prop', ev]);
  p1.addEventListener('midimessage', ev => recv1.push(['evt', ev]));
  p2.onmidimessage = ev => recv2.push(['prop', ev]);

  emitMidi({ id: 'in-1', data: [0x90, 60, 100] });
  assert.equal(recv1.length, 2, 'client 1 receives prop + event listener once');
  assert.equal(recv1[0][1], recv1[1][1], 'same Event object delivered to onmidimessage and addEventListener');
  assert.deepEqual(Array.from(recv1[0][1].data), [0x90, 60, 100]);
  assert.equal(recv2.length, 1, 'client 2 independently receives MIDI event once');
  assert.deepEqual(Array.from(recv2[0][1].data), [0x90, 60, 100]);

  // Closing p1 stops delivery to p1 while p2 keeps receiving
  await p1.close();
  emitMidi({ id: 'in-1', data: [0x80, 60, 0] });
  assert.equal(recv1.length, 2, 'closed port receives no further events');
  assert.equal(recv2.length, 2, 'still-open client keeps receiving');
}

async function testImmediateRevokeBlobDownload() {
  const h = createBridgeHarness({ selfTest: true });
  const { sandbox, savedFiles } = h;

  const payload = Buffer.from('RIFF-TEST-WAV-BYTES');
  const blob = new sandbox.Blob([payload], { type: 'audio/wav' });
  const url = sandbox.URL.createObjectURL(blob);
  const a = new sandbox.HTMLAnchorElement();
  a.setAttribute('href', url);
  a.setAttribute('download', 'immediate-revoke.wav');
  a.click();
  // Immediately revoke synchronously right after click!
  sandbox.URL.revokeObjectURL(url);

  await new Promise(r => setTimeout(r, 10));
  assert.equal(savedFiles.length, 1, 'immediately-revoked Blob URL save must succeed');
  assert.equal(savedFiles[0].name, 'immediate-revoke.wav');
  assert.deepEqual(savedFiles[0].bytes, payload);
}

function testPrefetchListenerCleanup() {
  const h = createBridgeHarness({ selfTest: false });
  const { sandbox, docListeners, loadedRooms } = h;

  assert.equal(docListeners.get('pointerenter')?.size, 1, 'pointerenter attached before all rooms loaded');
  assert.equal(docListeners.get('focusin')?.size, 1, 'focusin attached before all rooms loaded');

  const hoverFn = [...docListeners.get('pointerenter')][0];
  const makeBtn = (room) => ({
    closest: () => ({
      getAttribute: (k) => (k === 'data-room' ? room : null),
      textContent: room,
    }),
  });

  // Trigger keyboard focusin and pointerenter across all 6 rooms
  const rooms = ['canonical', 'lab', 'multitrack', 'psylab', 'xenpolar', 'nodal'];
  for (let i = 0; i < rooms.length - 1; i += 1) {
    hoverFn({ target: makeBtn(rooms[i]) });
    assert.equal(loadedRooms.has(rooms[i]), true);
    assert.equal(docListeners.get('pointerenter')?.size, 1, 'still attached while rooms remain unloaded');
    assert.equal(docListeners.get('focusin')?.size, 1);
  }
  // Last room loads via focusin
  const focusFn = [...docListeners.get('focusin')][0];
  focusFn({ target: makeBtn(rooms[rooms.length - 1]) });
  assert.equal(loadedRooms.has('nodal'), true);
  assert.equal(docListeners.get('pointerenter')?.size, 0, 'pointerenter detached once all rooms loaded');
  assert.equal(docListeners.get('focusin')?.size, 0, 'focusin detached once all rooms loaded');
}

function createShimHarness() {
  const rootListeners = new Map();
  const activeTimers = new Map();
  let nextTimerId = 1;
  let openBridgeContexts = 0;
  let totalBridgeContextsCreated = 0;
  let activePlayerWorklets = 0;
  const sentBatches = [];
  const transportCloseCalls = [];
  let closeResolver = null;
  let deferClose = false;

  const trackAdd = (type, fn) => {
    let s = rootListeners.get(type);
    if (!s) { s = new Set(); rootListeners.set(type, s); }
    s.add(fn);
  };
  const trackRemove = (type, fn) => {
    const s = rootListeners.get(type);
    if (s) s.delete(fn);
  };

  class RealAudioWorkletNode {
    constructor(ctx, name) {
      this.context = ctx;
      this.name = name;
      this.closed = false;
      this.messages = [];
      this.port = {
        onmessage: null,
        postMessage: (m) => { this.messages.push(m); },
        close: () => {
          if (!this.closed) {
            this.closed = true;
            if (name === 'xen-native-pcm-player') activePlayerWorklets -= 1;
          }
        },
      };
      if (name === 'xen-native-pcm-player') activePlayerWorklets += 1;
    }
    connect() {}
    disconnect() {}
  }

  class RealTrack extends EventTarget {
    constructor() { super(); this.readyState = 'live'; }
    stop() { this.readyState = 'ended'; }
  }

  class RealAudioContext {
    constructor() {
      this.sampleRate = 48000;
      this.state = 'running';
      this.destination = {};
      this.audioWorklet = { addModule: async () => {} };
      openBridgeContexts += 1;
      totalBridgeContextsCreated += 1;
    }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    createMediaStreamDestination() {
      const track = new RealTrack();
      return { stream: { getAudioTracks: () => [track], _track: track } };
    }
    resume() { this.state = 'running'; return Promise.resolve(); }
    close() {
      if (this.state !== 'closed') {
        this.state = 'closed';
        openBridgeContexts -= 1;
      }
      return Promise.resolve();
    }
  }

  const transport = {
    stamps: true,
    open(cid) { return { sampleRate: 48000, baseLatency: 0.005, outputLatency: 0.01, autoStart: false }; },
    post(cid, json) { sentBatches.push({ cid, batch: JSON.parse(json) }); },
    resume() { return Promise.resolve(); },
    suspend() { return Promise.resolve(); },
    close(cid) {
      transportCloseCalls.push(cid);
      if (deferClose) {
        return new Promise(resolve => { closeResolver = resolve; });
      }
      return Promise.resolve();
    },
    onEvent() {},
    upload() {},
  };

  const sandbox = {
    Event,
    EventTarget,
    DOMException,
    ErrorEvent: class FakeErrorEvent extends Event { constructor(t, o) { super(t); this.message = o?.message || ''; } },
    Blob,
    URL: { createObjectURL: () => 'blob:stream-worklet' },
    AudioContext: RealAudioContext,
    AudioWorkletNode: RealAudioWorkletNode,
    AudioBuffer: class FakeAudioBuffer {
      constructor({ numberOfChannels = 1, length = 1, sampleRate = 48000 }) {
        this.numberOfChannels = numberOfChannels;
        this.length = length;
        this.sampleRate = sampleRate;
        this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      }
      getChannelData(c) { return this._ch[c]; }
    },
    Uint8Array,
    Uint32Array,
    Float32Array,
    Map,
    Set,
    WeakMap,
    WeakRef,
    Promise,
    Error,
    TypeError,
    Number,
    String,
    Array,
    Math,
    Object,
    JSON,
    queueMicrotask,
    performance: { now: () => 1000, timeOrigin: 1000 },
    console: { log() {}, warn() {}, error() {} },
    setTimeout(fn, ms) {
      const id = nextTimerId++;
      activeTimers.set(id, { fn, ms });
      return id;
    },
    clearTimeout(id) {
      activeTimers.delete(id);
    },
    addEventListener: trackAdd,
    removeEventListener: trackRemove,
    __xenNativeAudioTransport: transport,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SHIM_SRC, sandbox);

  return {
    sandbox,
    rootListeners,
    activeTimers,
    sentBatches,
    transportCloseCalls,
    getOpenBridgeContexts: () => openBridgeContexts,
    getTotalBridgeContexts: () => totalBridgeContextsCreated,
    getActivePlayerWorklets: () => activePlayerWorklets,
    setDeferClose: (v) => { deferClose = v; },
    resolveClose: () => { if (closeResolver) { const r = closeResolver; closeResolver = null; r(); } },
  };
}

async function testShimRecorder50CyclesAndIdempotentClose() {
  const h = createShimHarness();
  const { sandbox, rootListeners, activeTimers, sentBatches, transportCloseCalls } = h;

  const ctx = new sandbox.AudioContext();
  await ctx.resume();

  // 50 recorder cycles on a long-lived AudioContext
  for (let i = 0; i < 50; i += 1) {
    const dest = ctx.createMediaStreamDestination();
    const stream = dest.stream;
    await new Promise(r => setTimeout(r, 0));
    assert.equal(h.getOpenBridgeContexts(), 1, `cycle ${i}: bridge open during active recording`);
    assert.equal(h.getActivePlayerWorklets(), 1, `cycle ${i}: player worklet active`);
    assert.equal(rootListeners.get('pointerdown')?.size, 1, `cycle ${i}: 1 pointerdown wake listener`);
    assert.equal(rootListeners.get('keydown')?.size, 1, `cycle ${i}: 1 keydown wake listener`);

    // Disconnect alone must NOT tear down recording destination
    dest.disconnect();
    assert.equal(h.getActivePlayerWorklets(), 1, `cycle ${i}: brief disconnect must not tear down destination`);

    // PCM delivered while active
    const chunk = new Float32Array(16);
    dest._onPcm(chunk);
    assert.equal(dest._pcmOutChunks, 1);

    // Stopping the last track (or calling _teardown) tears down player, sends active=0, closes bridge & wake listeners
    if (i % 2 === 0) stream.getAudioTracks()[0].stop();
    else dest._teardown();

    await Promise.resolve();
    assert.equal(h.getActivePlayerWorklets(), 0, `cycle ${i}: player worklet released`);
    assert.equal(h.getOpenBridgeContexts(), 0, `cycle ${i}: idle hidden bridge context closed`);
    assert.equal(rootListeners.get('pointerdown')?.size || 0, 0, `cycle ${i}: pointerdown wake listener removed`);
    assert.equal(rootListeners.get('keydown')?.size || 0, 0, `cycle ${i}: keydown wake listener removed`);

    // Late PCM after teardown must be ignored
    dest._onPcm(new Float32Array(16));
    assert.equal(dest._pcmOutChunks, 1, `cycle ${i}: no PCM forwarded after teardown`);
  }

  // Verify active=1 and active=0 were emitted for all 50 cycles
  const flatCmds = sentBatches.flatMap(b => Array.isArray(b.batch) ? b.batch : (b.batch.cmds || []));
  const active1 = flatCmds.filter(c => c[0] === 'prop' && c[2] === 'active' && c[3] === 1).length;
  const active0 = flatCmds.filter(c => c[0] === 'prop' && c[2] === 'active' && c[3] === 0).length;
  assert.equal(active1, 50, '50 active=1 commands emitted');
  assert.equal(active0, 50, '50 active=0 commands emitted');

  // Test late bridge.ready after teardown before ready resolves
  const destEarly = ctx.createMediaStreamDestination();
  const sEarly = destEarly.stream;
  destEarly._teardown();
  assert.ok(sEarly);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(h.getActivePlayerWorklets(), 0, 'late ready callback must not activate disposed destination');

  // Test idempotent close() while close is in-flight + coalesce timer cancellation
  const gain = ctx.createGain();
  await Promise.resolve(); // flush node creation first so setTargetAtTime is purely continuous
  gain.gain.setTargetAtTime(0.5, 0, 0.02); // schedules 6ms _coalesceTimer
  assert.equal(activeTimers.size, 1, 'coalesce timer scheduled before close');

  h.setDeferClose(true);
  const p1 = ctx.close();
  const p2 = ctx.close();
  assert.equal(p1, p2, 'repeated close() while in-flight must return identical Promise');
  assert.equal(transportCloseCalls.length, 1, 'transport.close called exactly once');
  assert.equal(activeTimers.size, 0, 'coalesce timer cleared immediately on close');

  h.resolveClose();
  await p1;
  assert.equal(ctx.state, 'closed');
  const p3 = ctx.close();
  assert.equal(p3, p1, 'close() after closed returns same resolved Promise');
  assert.equal(transportCloseCalls.length, 1, 'transport.close still called only once');

  // 50 full NativeAudioContext open/close cycles return everything to baseline
  h.setDeferClose(false);
  for (let i = 0; i < 50; i += 1) {
    const c = new sandbox.AudioContext();
    const g = c.createGain();
    g.gain.setTargetAtTime(0.25, 0, 0.01);
    const d = c.createMediaStreamDestination();
    void d.stream;
    await c.close();
  }
  assert.equal(activeTimers.size, 0, '0 lingering timers after 50 open/close cycles');
  assert.equal(h.getOpenBridgeContexts(), 0, '0 lingering bridge contexts after 50 open/close cycles');
  assert.equal(h.getActivePlayerWorklets(), 0, '0 lingering player worklets after 50 open/close cycles');
  assert.equal(rootListeners.get('pointerdown')?.size || 0, 0, '0 lingering pointerdown listeners');
  assert.equal(rootListeners.get('keydown')?.size || 0, 0, '0 lingering keydown listeners');
}

(async () => {
  await testBridgeTapCleanup50Cycles();
  await testBridgeMidiSingleSubscription50Cycles();
  await testImmediateRevokeBlobDownload();
  testPrefetchListenerCleanup();
  await testShimRecorder50CyclesAndIdempotentClose();
  console.log('desktop_bridge_p10.test.cjs: PASS');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
