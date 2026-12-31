'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadForgeDisplayHarness() {
  const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const gridSrc = require('./helpers/load_section.cjs').readForgeBootTools();
  const painterSrc = read('src/app/forge/07_preview_cache_and_controls.js');
  const displaySrc = read('src/forge/editor/01_display_and_canvas.js');
  const editorSrc = require('./helpers/load_section.cjs').readLabRoom();

  let getImageDataCalls = 0;
  let canvasesCreated = 0;
  function makeCanvas() {
    canvasesCreated++;
    const node = { width: 0, height: 0, writes: [], pixels: null };
    const ctx = {
      createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
      getImageData: () => {
        getImageDataCalls++;
        throw new Error('getImageData GPU readback forbidden on drag path');
      },
      putImageData(image, x, y, left = 0, top = 0, width = image.width, height = image.height) {
        node.writes.push({ x, y, left, top, width, height });
        node.pixels ??= new Uint8ClampedArray(node.width * node.height * 4);
        for (let row = top; row < top + height; row++) {
          const start = (row * image.width + left) * 4;
          node.pixels.set(image.data.subarray(start, start + width * 4), ((y + row) * node.width + x + left) * 4);
        }
      },
    };
    node.getContext = () => ctx;
    return node;
  }

  const carrierStart = displaySrc.indexOf('function __forgeDisplayCarrierLayers(');
  const carrierEnd = displaySrc.indexOf('\nlet __forgeDonorDisplayCache', carrierStart);
  const phStart = gridSrc.search(/\bclass\s+ph\s*\{/);
  const kBStart = painterSrc.indexOf('function kB(');
  const kBEnd = painterSrc.indexOf('function __F33NativeFrame(', kBStart);
  const boundedStart = editorSrc.search(/const\s+__forgeBoundedDisplayBrushes\s*=/);
  const { compileOne } = require('../tools/ts_module.cjs');
  const canvasTs = compileOne(path.join(ROOT, 'src/ts/forge/spectralForgeCanvas.ts'));
  const context = vm.createContext({ document: { createElement: makeCanvas } });
  const api = vm.runInContext([
    canvasTs,
    gridSrc.slice(phStart, gridSrc.indexOf('// Melodic owns note construction')),
    painterSrc.slice(kBStart, kBEnd),
    painterSrc.slice(kBEnd),
    displaySrc.split('/* xen-lazy:lab */')[0],
    displaySrc.slice(carrierStart, carrierEnd),
    editorSrc.slice(boundedStart, editorSrc.indexOf('function I5e(')),
    '({Grid:ph, update:__forgeRememberBrushDisplayRegion, raster:__forgeDisplayLayers, carrier:__forgeDisplayCarrierLayers, overview:__forgeOverviewRaster})',
  ].join('\n'), context);

  return {
    ...api,
    makeCanvas,
    getCounts: () => ({ getImageDataCalls, canvasesCreated }),
  };
}

test('FLUID-08: NativeAudioHost retires live contexts non-blockingly via seq_cst callbackEpoch without spin-wait', () => {
  const header = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/NativeAudioHost.h'), 'utf8');
  const cpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/NativeAudioHost.cpp'), 'utf8');
  const engH = fs.readFileSync(path.join(ROOT, 'native/graph/xg_engine.h'), 'utf8');
  const engCpp = fs.readFileSync(path.join(ROOT, 'native/graph/xg_engine.cpp'), 'utf8');

  assert.match(engH, /void\s+beginAsyncShutdown\s*\(\s*\)/);
  assert.match(engCpp, /void\s+Engine::beginAsyncShutdown\s*\(\s*\)/);
  assert.match(header, /std::atomic<juce::uint64>\s+callbackEpoch\s*\{\s*0\s*\}/);
  assert.match(header, /std::vector<RetiringContext>\s+retiringContexts/);
  assert.match(header, /void\s+reapRetiringContexts\s*\(\s*bool\s+waitAll\s*=\s*false\s*\)/);

  // Live paths (close, closeSession, open replacement) must never request syncWait=true
  assert.match(cpp, /void\s+NativeAudioHost::close\b[\s\S]*?remove\s*\(\s*c\s*,\s*false\s*\)/);
  assert.match(cpp, /void\s+NativeAudioHost::closeSession\b[\s\S]*?remove\s*\(\s*v\s*,\s*false\s*\)/);
  assert.match(cpp, /if\s*\(\s*auto\*\s+old\s*=\s*find\s*\(\s*session,\s*cid\s*\)\s*\)\s*remove\s*\(\s*old\s*,\s*false\s*\)/);
  // Session reload must also retire non-blockingly via closeSession rather than spinning in closeAll
  assert.match(cpp, /if\s*\(\s*session\s*!=\s*currentSession\s*\)[\s\S]*?closeSession\s*\(\s*currentSession\s*\)/);
  // Shutdown (closeAll) still performs deterministic sync wait & full reap
  assert.match(cpp, /void\s+NativeAudioHost::closeAll\b[\s\S]*?remove\s*\(\s*owned\.back\(\)\.get\(\)\s*,\s*true\s*\)[\s\S]*?reapRetiringContexts\s*\(\s*true\s*\)/);
  // processBlock brackets callback with seq_cst callbackEpoch increments
  assert.match(cpp, /callbackEpoch\.fetch_add\s*\(\s*1\s*,\s*std::memory_order_seq_cst\s*\)/);
  // remove() calls beginAsyncShutdown() before moving victim to retiringContexts
  assert.match(cpp, /victim->engine\.beginAsyncShutdown\s*\(\s*\)/);
  assert.match(cpp, /retiringContexts\.push_back\s*\(\s*\{\s*std::move\s*\(\s*victim\s*\)\s*,\s*snap\s*\}\s*\)/);
  // timerCallback reaps retiring contexts AFTER flushing urgent events
  const timerBody = cpp.slice(cpp.indexOf('void NativeAudioHost::timerCallback()'));
  assert.ok(timerBody.indexOf('sendEvents (v);') < timerBody.indexOf('reapRetiringContexts (false);'),
    'timerCallback must flush urgent events before reaping retired contexts');
});

test('FLUID-09: Forge 48-step coalesced drags stay incremental and unbounded/lens rebuilds allocate zero extra canvases', () => {
  const { Grid, update, raster, carrier, makeCanvas, getCounts } = loadForgeDisplayHarness();
  const grid = new Grid(80, 60);
  for (let i = 0; i < grid.data.length; i++) {
    grid.data[i] = (i % 11 === 0) ? 0.55 : 0;
    grid.grainData[i] = 0.4;
  }
  const lut = Uint8Array.from({ length: 768 }, (_, i) => (i * 29) % 256);
  const field = {
    width: 80,
    height: 60,
    sourceWeight: new Float32Array(80 * 60).fill(0.5),
    sourceTime: new Float32Array(80 * 60).fill(0.3),
    sourceBand: new Float32Array(80 * 60).fill(0.6),
    bodyBias: new Float32Array(80 * 60).fill(0.8),
    airBias: new Float32Array(80 * 60).fill(0.2),
    impactBias: new Float32Array(80 * 60).fill(0.1),
    traceBias: new Float32Array(80 * 60).fill(0.1),
  };
  const visMask = new Float32Array(80 * 60).fill(0.4);
  const traceMask = new Float32Array(80 * 60).fill(0.1);

  const target = makeCanvas();
  const args = {
    canvas: target,
    spectralData: grid,
    renderVersion: 0,
    colorLut: lut,
    showGrain: false,
    variant: 'forge3',
    forge3Lens: 'hear',
    forge3Field: field,
    activeVisibilityMask: visMask,
    traceVisibilityMask: traceMask,
    showTraceLayer: true,
  };

  // Initial warm render creates backing canvases once.
  const first = carrier(args);
  const baselineCanvases = getCounts().canvasesCreated;

  // 1) Coalesce 48 bounded brush edits between frames (exceeds previous 32-entry history cap).
  for (let step = 0; step < 48; step++) {
    const x = 12 + (step % 12);
    const y = 18 + Math.floor(step / 12);
    grid.applyBrush(x, y, 2.5, 0.4, 0.5, false, 0.2);
    update(grid, ++args.renderVersion, { x, y, radius: 2.5 });
  }
  const after48 = carrier(args);
  assert.equal(getCounts().canvasesCreated, baselineCanvases, 'zero canvas allocations after 48-step coalesced drag');
  assert.equal(getCounts().getImageDataCalls, 0, 'zero getImageData readbacks');
  assert.ok(after48.raster.writes.at(-1).height < grid.height, '48-step coalesced burst stays incremental (history >= 64)');
  assert.ok(after48.protection.writes.at(-1).height < grid.height, 'protection mask stays incremental across 48 steps');

  const fresh1 = carrier({ ...args, canvas: makeCanvas() });
  assert.deepEqual(after48.protection.pixels, fresh1.protection.pixels, 'byte-exact protection parity after 48 coalesced steps');
  assert.deepEqual(after48.columnMask.pixels, fresh1.columnMask.pixels, 'byte-exact columnMask parity after 48 coalesced steps');

  // 2) Unbounded edit (e.g. harmonicBrush / undo) followed by bounded edit before carrier() runs:
  // must preserve full-rebuild requirement AND reuse existing protection/columnMask canvases (0 new allocations!).
  const beforeUnbounded = getCounts().canvasesCreated;
  grid.set(2, 2, 0.95);
  args.renderVersion++; // unreported unbounded edit
  raster(args); // display layer updated, carrier mask deferred
  grid.applyBrush(50, 30, 3, 0.7, 0.5, false, 0.2);
  update(grid, ++args.renderVersion, { x: 50, y: 30, radius: 3 });
  const afterMixed = carrier(args);

  assert.equal(getCounts().canvasesCreated, beforeUnbounded, 'unbounded + bounded carrier rebuild allocates ZERO new canvases');
  assert.equal(afterMixed.protection, first.protection, 'reuses exact protection canvas instance across full rebuild');
  assert.equal(afterMixed.columnMask, first.columnMask, 'reuses exact columnMask canvas instance across full rebuild');
  assert.equal(getCounts().getImageDataCalls, 0);

  const fresh2 = carrier({ ...args, canvas: makeCanvas() });
  assert.deepEqual(afterMixed.protection.pixels, fresh2.protection.pixels, 'unbounded->bounded interleaving matches full rebuild byte for byte');
  assert.deepEqual(afterMixed.columnMask.pixels, fresh2.columnMask.pixels);

  // 3) Switching to Forge 3 body lens and dragging reuses the exact same backing canvases with byte parity.
  const beforeLens = getCounts().canvasesCreated;
  args.forge3Lens = 'body';
  grid.applyBrush(30, 25, 4, 0.8, 0.5, false, 0.2);
  update(grid, ++args.renderVersion, { x: 30, y: 25, radius: 4 });
  const afterLens = carrier(args);
  assert.equal(getCounts().canvasesCreated, beforeLens, 'Forge 3 lens rebuild allocates ZERO new canvases');
  assert.equal(afterLens.protection, first.protection);
  const freshLens = carrier({ ...args, canvas: makeCanvas() });
  assert.deepEqual(afterLens.protection.pixels, freshLens.protection.pixels, 'Forge 3 body lens carrier parity');
});

test('FLUID-10/11: desktop_bridge hover-prefetch never stalls active drags or audio-pressure windows', () => {
  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
  const docListeners = new Map();
  const winListeners = new Map();
  const addMap = (m, type, fn) => {
    if (!m.has(type)) m.set(type, []);
    m.get(type).push(fn);
  };
  const rmMap = (m, type, fn) => {
    const arr = m.get(type);
    if (!arr) return;
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  };

  const loadedRooms = [];
  let isLoadedCalls = 0;
  const loader = {
    isLoaded: (kind, key) => {
      isLoadedCalls++;
      return loadedRooms.includes(`${kind}:${key}`);
    },
    loadRoom: key => {
      loadedRooms.push(`room:${key}`);
    },
    loadChunk: key => {
      loadedRooms.push(`chunk:${key}`);
    },
  };

  class FakeEventTarget {
    addEventListener() {}
    removeEventListener() {}
    dispatchEvent() {}
  }

  const sandbox = {
    console,
    setTimeout: () => 1,
    clearTimeout: () => {},
    performance: { now: () => 5000 },
    navigator: { platform: 'Linux x86_64', userAgent: 'WebKitGTK Linux' },
    location: { href: 'http://127.0.0.1:3000/', origin: 'http://127.0.0.1:3000' },
    localStorage: { getItem: () => null, setItem: () => {} },
    EventTarget: FakeEventTarget,
    Event: class { constructor(t) { this.type = t; } },
    AudioNode: { prototype: { connect() {}, disconnect() {} } },
    AudioDestinationNode: function AudioDestinationNode() {},
    Blob: class { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: () => 'blob:tap', revokeObjectURL: () => {} },
    document: {
      readyState: 'loading',
      hidden: false,
      documentElement: { classList: { contains: () => false, add() {}, remove() {} }, style: {}, appendChild() {} },
      head: { appendChild() {}, lastElementChild: null },
      getElementById: () => null,
      createElement: () => ({ id: '', textContent: '' }),
      addEventListener: (t, fn) => addMap(docListeners, t, fn),
      removeEventListener: (t, fn) => rmMap(docListeners, t, fn),
    },
  };
  sandbox.window = sandbox;
  sandbox.window.__XenLazyLoader = loader;
  sandbox.window.__xenNativeAudioPressure = 0;
  sandbox.window.addEventListener = (t, fn) => addMap(winListeners, t, fn);
  sandbox.window.removeEventListener = (t, fn) => rmMap(winListeners, t, fn);

  vm.runInNewContext(bridgeSrc, sandbox);
  const hoverHandlers = docListeners.get('pointerenter') || [];
  assert.ok(hoverHandlers.length >= 1, 'onHoverPrefetch registered on pointerenter');
  const fireHover = ev => { for (const fn of hoverHandlers) fn(ev); };

  const makeEl = (label, isBtn = true) => ({
    nodeType: 1,
    textContent: label,
    getAttribute: () => '',
    closest: sel => (isBtn && sel.includes('button') ? { getAttribute: () => '', textContent: label } : null),
  });

  // 1) Active drag (buttons: 1) over a room button MUST NOT trigger loadRoom()
  fireHover({ buttons: 1, target: makeEl('Spectral Forge', true) });
  assert.equal(loadedRooms.length, 0, 'dragging with mouse button down must never eval lazy room');

  // 2) Audio pressure spike (> 0.15) MUST NOT trigger loadRoom()
  sandbox.window.__xenNativeAudioPressure = 0.45;
  fireHover({ buttons: 0, target: makeEl('Spectral Forge', true) });
  assert.equal(loadedRooms.length, 0, 'high native audio pressure must defer hover room eval');
  sandbox.window.__xenNativeAudioPressure = 0.0;

  // 3) Hovering unrelated non-button canvas elements must NOT poll loader.isLoaded() repeatedly
  const callsBeforeUnrelated = isLoadedCalls;
  for (let i = 0; i < 20; i++) {
    fireHover({ buttons: 0, target: makeEl('canvas-cell-' + i, false) });
  }
  assert.equal(isLoadedCalls, callsBeforeUnrelated, 'hovering unrelated DOM nodes does zero loader.isLoaded polling');

  // 4) Idle hover over a room button DOES warm that room once
  fireHover({ buttons: 0, target: makeEl('Spectral Forge', true) });
  assert.deepEqual(loadedRooms, ['room:lab'], 'idle hover on room tab warms target room cleanly');
});

test('FLUID-12: unified desktop workflow timeline (async PCM + live note + worklet preview cache + clock continuity)', async () => {
  const transportSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_transport.js'), 'utf8');
  const shimSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/native_audio_shim.js'), 'utf8');

  let nowMs = 1000;
  const timeOrigin = 1700000000000;
  let clockSeq = 0;
  const emitted = [];
  const listeners = new Map();
  let resolveUpload = null;
  let uploadCalls = 0;
  let previewExecutions = 0;

  class FakeAudioContext {
    constructor() { this.sampleRate = 48000; this.state = 'running'; }
    close() { return Promise.resolve(); }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
  }

  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }

  class FakeDate extends Date {
    static now() { return timeOrigin + nowMs; }
  }

  const sandbox = {
    console,
    Date: FakeDate,
    performance: { timeOrigin, now: () => nowMs },
    setTimeout,
    clearTimeout,
    queueMicrotask,
    Promise,
    Math,
    JSON,
    Float32Array,
    Float64Array,
    Uint8Array,
    Uint8ClampedArray,
    Int8Array,
    Int16Array,
    Uint16Array,
    Int32Array,
    Uint32Array,
    ArrayBuffer,
    DataView,
    Map,
    Set,
    WeakMap,
    WeakSet,
    WeakRef,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Error,
    RangeError,
    TypeError,
    Event: class { constructor(t) { this.type = t; } },
    MessageEvent: class { constructor(t, init) { this.type = t; this.data = init?.data; } },
    EventTarget: FakeEventTarget,
    localStorage: { getItem: () => null, setItem: () => {} },
    AudioContext: FakeAudioContext,
    webkitAudioContext: FakeAudioContext,
    OfflineAudioContext: class {},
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
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    atob: s => Buffer.from(s, 'base64').toString('binary'),
    __bumpWorkflowPreview: () => { previewExecutions += 1; },
    addEventListener() {},
    removeEventListener() {},
    fetch: (url) => {
      if (String(url).startsWith('/__xen_buffer')) {
        uploadCalls++;
        return new Promise(res => {
          resolveUpload = () => res({ ok: true, status: 200 });
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        text: () => Promise.resolve(`
          globalThis.__bumpWorkflowPreview();
          class WorkflowProc extends AudioWorkletProcessor {
            static get parameterDescriptors() {
              return [{ name: 'gain', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'a-rate' }];
            }
            process() { return true; }
          }
          registerProcessor('workflow-proc', WorkflowProc);
        `),
      });
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.window.__xenDesktopToken = 'workflow-token';
  sandbox.window.__xenNativeAudioInfo = { defaultOn: true, worklets: true, asyncLargePcm: true, sampleRate: 48000, bufferSize: 128 };
  sandbox.window.__JUCE__ = {
    backend: {
      addEventListener: (name, fn) => {
        if (!listeners.has(name)) listeners.set(name, []);
        listeners.get(name).push(fn);
      },
      emitEvent: (name, msg) => {
        emitted.push({ name, msg, at: nowMs });
      },
    },
  };

  vm.createContext(sandbox);
  vm.runInContext(transportSrc, sandbox, { filename: 'native_audio_transport.js' });
  vm.runInContext(shimSrc, sandbox, { filename: 'native_audio_shim.js' });

  const ctx = new sandbox.window.AudioContext({ sampleRate: 48000 });
  const openEv = emitted.find(e => e.name === 'xenNativeAudio' && e.msg?.t === 'open');
  assert.ok(openEv && openEv.msg.s, 'native transport emitted open with session id');
  const session = openEv.msg.s;

  const pushClock = (frames, extra = {}) => {
    const batch = [{
      s: session,
      ctx: ctx._cid,
      type: 'clock',
      seq: ++clockSeq,
      frames,
      wall: timeOrigin + nowMs,
      running: true,
      ageMs: 0,
      ...extra,
    }];
    for (const fn of listeners.get('xenNativeAudio') || []) fn(batch);
  };

  // Start clock running
  await ctx.resume();
  pushClock(4800);
  await new Promise(r => setTimeout(r, 10));

  // 1) Start a large 4 MB PCM buffer upload (stays in-flight until resolveUpload)
  const bigBuf = ctx.createBuffer(1, 262144, 48000);
  bigBuf.getChannelData(0)[0] = 0.5;
  const bigSrc = ctx.createBufferSource();
  bigSrc.buffer = bigBuf;
  bigSrc.connect(ctx.destination);
  bigSrc.start(ctx.currentTime + 0.05);
  await new Promise(r => setTimeout(r, 5));

  // 2) While bigBuf upload is still in flight, schedule an independent live oscillator note!
  const osc = ctx.createOscillator();
  osc.frequency.value = 440;
  osc.connect(ctx.destination);
  osc.start(ctx.currentTime + 0.01);
  await new Promise(r => setTimeout(r, 15));

  assert.equal(uploadCalls, 1, 'large PCM buffer started async /__xen_buffer upload');
  const oscBatchBeforeUpload = emitted.find(
    e => e.name === 'xenNativeAudio' && typeof e.msg?.j === 'string' && e.msg.j.includes('"oscillator"')
  );
  assert.ok(oscBatchBeforeUpload, 'independent live oscillator shipped immediately while 4 MB PCM upload is still in-flight');

  const bigStartBeforeUpload = emitted.find(
    e => e.name === 'xenNativeAudio' && typeof e.msg?.j === 'string' && (e.msg.j.includes('"start",1') || e.msg.j.includes('"prop",1,"buffer"'))
  );
  assert.equal(bigStartBeforeUpload, undefined, 'dependent BufferSource buffer-attach & start wait cleanly for its own PCM upload');

  // Complete the async PCM upload -> dependent BufferSource buffer-attach & start ship immediately after
  resolveUpload();
  await new Promise(r => setTimeout(r, 15));
  const bigStartAfterUpload = emitted.find(
    e => e.name === 'xenNativeAudio' && typeof e.msg?.j === 'string' && e.msg.j.includes('"start",1')
  );
  assert.ok(bigStartAfterUpload, 'dependent BufferSource start ships right after its async PCM upload resolves');

  // 3) Defensive ctx.resume() when already running emits ZERO native IPC
  const emittedBeforeResume = emitted.length;
  await ctx.resume();
  assert.equal(emitted.length, emittedBeforeResume, 'redundant ctx.resume() on running context emits zero IPC');

  // 4) Worklet addModule across two distinct blob URLs with identical source hits preview cache
  await ctx.audioWorklet.addModule('blob:workflow-a');
  await ctx.audioWorklet.addModule('blob:workflow-b');
  assert.equal(previewExecutions, 1, 'identical worklet module across distinct blob URLs compiled once via preview cache');
  const workletNode = new sandbox.window.AudioWorkletNode(ctx, 'workflow-proc');
  assert.ok(workletNode.parameters.get('gain'), 'cached worklet preview descriptors preserved across blob URLs');

  // 5) Clock continuity across a 90 ms UI hitch vs explicit engine stall
  const tBeforeHitch = ctx.currentTime;
  nowMs += 90;
  const tDuringHitch = ctx.currentTime;
  assert.ok(tDuringHitch - tBeforeHitch > 0.06, 'clock extrapolates smoothly across 90 ms UI hitch without collapsing');

  pushClock(4800, { stalled: true });
  const tStall0 = ctx.currentTime;
  nowMs += 120;
  const tStall1 = ctx.currentTime;
  assert.ok(Math.abs(tStall1 - tStall0) < 0.002, 'clock freezes cleanly when native host reports genuine engine stall');
});
