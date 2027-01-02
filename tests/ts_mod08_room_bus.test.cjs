'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileTsFile } = require(path.join(ROOT, 'tools', 'ts_module.cjs'));

function loadRoomBus() {
  const code = compileTsFile(path.join(ROOT, 'src/ts/runtime/roomBus.ts'));
  const ctx = vm.createContext({
    console, Math, Number, String, Object, Array, Map, Set, Promise, Date, Error, TypeError,
    setTimeout, clearTimeout
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.runInContext(code, ctx, { filename: 'roomBus.ts' });
  return ctx.__XenTs_roomBus.createRoomBus();
}

function loadMultitrackShared({ withBus = true } = {}) {
  const bus = withBus ? loadRoomBus() : null;
  const domListeners = new Map();
  const dispatched = [];
  class FakeCustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }
  class FakeBlob {
    constructor(parts = [], opts = {}) {
      this._parts = parts;
      this.type = opts.type || '';
      this.size = parts.reduce((n, p) => n + (p?.byteLength ?? p?.length ?? String(p).length), 0);
    }
  }
  const sandbox = vm.createContext({
    console, Math, Number, String, Object, Array, Map, Set, WeakMap, WeakSet, Promise, Date, Error, TypeError,
    Float32Array, Uint8Array, ArrayBuffer, JSON, setTimeout, clearTimeout,
    AbortController,
    Blob: FakeBlob,
    CustomEvent: FakeCustomEvent,
    __XenRoomBus: bus,
    addEventListener(type, fn) {
      if (!domListeners.has(type)) domListeners.set(type, new Set());
      domListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      domListeners.get(type)?.delete(fn);
    },
    dispatchEvent(ev) {
      dispatched.push(ev);
      const set = domListeners.get(ev.type);
      if (set) for (const fn of [...set]) fn(ev);
      return true;
    }
  });
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  const src = fs.readFileSync(path.join(ROOT, 'src/post-oct/033-xen-multitrack-shared.js'), 'utf8');
  vm.runInContext(src, sandbox, { filename: '033-xen-multitrack-shared.js' });
  return { sandbox, bus, dispatched, FakeBlob, FakeCustomEvent };
}

test('TS-MOD-08: RoomBus publish delivers synchronously, isolates subscriber errors, and unsubscribes cleanly', () => {
  const bus = loadRoomBus();
  const seen = [];
  const off1 = bus.subscribe('room:navigate', d => { seen.push(['a', d.room]); });
  bus.subscribe('room:navigate', () => { throw new Error('boom'); });
  bus.subscribe('room:navigate', d => { seen.push(['c', d.room]); });

  const delivered = bus.publish('room:navigate', { room: 'L3LAB' });
  assert.equal(delivered, 3);
  assert.deepEqual(seen, [['a', 'L3LAB'], ['c', 'L3LAB']]);

  off1();
  bus.publish('room:navigate', { room: 'MULTITRACK' });
  assert.deepEqual(seen, [['a', 'L3LAB'], ['c', 'L3LAB'], ['c', 'MULTITRACK']]);
});

test('A03 RoomBus handoff: __XenSendToWaveEditor waits for accepted and prevents duplicate open on parallel DOM event', async () => {
  const { sandbox, bus, FakeBlob, FakeCustomEvent } = loadMultitrackShared({ withBus: true });
  let openCount = 0;
  let acceptHandle = null;

  // Mirror src/rooms/lab.js canonical single-claim handler wired to both DOM and RoomBus.
  const handleRequest = request => {
    if (!request?.file || request.claimed) return false;
    request.claimed = true;
    openCount++;
    acceptHandle = () => request.resolve?.();
    return true;
  };

  // Start handoff BEFORE Forge mounts (queued in sticky mailbox).
  const file = new FakeBlob([new Uint8Array(64)], { type: 'audio/wav' });
  let finished = false;
  const sendPromise = sandbox.__XenSendToWaveEditor.send(file).then(res => {
    finished = true;
    return res;
  });

  // Allow microtask queue to enqueue the handoff.
  await new Promise(r => setTimeout(r, 15));
  assert.equal(bus.pending('forge:send-to-editor-file'), 1);
  assert.equal(finished, false, 'send() must wait for accepted even before mount');

  // Mount Forge consumer -> claims queued request once.
  let capturedReq = null;
  const off = bus.consume('forge:send-to-editor-file', req => {
    capturedReq = req;
    return handleRequest(req);
  });
  sandbox.window.addEventListener('xensonar:forge:send-to-editor-file', ev => handleRequest(ev.detail));

  await new Promise(r => setTimeout(r, 15));
  assert.equal(openCount, 1);
  assert.equal(finished, false, 'send() must wait for accepted Promise after deliver() resolves true');

  // A duplicate parallel DOM event carrying the same request must NOT open a second time.
  sandbox.window.dispatchEvent(new FakeCustomEvent('xensonar:forge:send-to-editor-file', { detail: capturedReq }));
  assert.equal(openCount, 1, 'already-claimed document must never double-open via parallel DOM event');

  // Now Forge finishes decoding/opening and resolves accepted.
  acceptHandle();
  const ok = await sendPromise;
  assert.equal(ok, true);
  assert.equal(finished, true);
  off();
});

test('A03 RoomBus handoff: __XenMultitrackRoundTrip.cancel aborts queued deliver and navigates back cleanly', async () => {
  const { sandbox, bus, dispatched, FakeBlob } = loadMultitrackShared({ withBus: true });
  const file = new FakeBlob([new Uint8Array(32)], { type: 'audio/wav' });
  const openPromise = sandbox.__XenMultitrackRoundTrip.open(file, {
    clipId: 'c1', trackId: 't1', materialId: 'm1', name: 'Loop', bpm: 120, identity: 'id1'
  });

  await new Promise(r => setTimeout(r, 15));
  assert.equal(bus.pending('forge:send-to-editor-file'), 1);

  sandbox.__XenMultitrackRoundTrip.cancel('User cancelled');
  await assert.rejects(openPromise, /cancelled/i);
  assert.equal(bus.pending('forge:send-to-editor-file'), 0, 'aborted handoff must be purged from mailbox');
  const navRooms = dispatched.filter(e => e.type === 'xensonar:multitrack:roundtrip-navigate').map(e => e.detail.room);
  assert.deepEqual(navRooms, ['L3LAB', 'MULTITRACK']);
});

function createControlledTimers() {
  let nextId = 1;
  const active = new Map();
  const cleared = [];
  return {
    setTimer(fn, ms) {
      const id = nextId++;
      active.set(id, { fn, ms });
      return id;
    },
    clearTimer(id) {
      if (active.delete(id)) cleared.push(id);
    },
    fire(id) {
      const entry = active.get(id);
      if (!entry) return false;
      active.delete(id);
      entry.fn();
      return true;
    },
    fireAll() {
      for (const id of [...active.keys()]) this.fire(id);
    },
    activeCount() {
      return active.size;
    },
    cleared
  };
}

function createTrackedSignal() {
  const ac = new AbortController();
  let added = 0;
  let removed = 0;
  const origAdd = ac.signal.addEventListener.bind(ac.signal);
  const origRemove = ac.signal.removeEventListener.bind(ac.signal);
  const signal = {
    get aborted() { return ac.signal.aborted; },
    addEventListener(type, fn, opts) {
      if (type === 'abort') added++;
      return origAdd(type, fn, opts);
    },
    removeEventListener(type, fn, opts) {
      if (type === 'abort') removed++;
      return origRemove(type, fn, opts);
    }
  };
  return {
    abort: () => ac.abort(),
    signal,
    stats: () => ({ added, removed })
  };
}

function loadRoomBusModule() {
  const code = compileTsFile(path.join(ROOT, 'src/ts/runtime/roomBus.ts'));
  const ctx = vm.createContext({
    console, Math, Number, String, Object, Array, Map, Set, Promise, Date, Error, TypeError,
    setTimeout, clearTimeout
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.runInContext(code, ctx, { filename: 'roomBus.ts' });
  return ctx.__XenTs_roomBus;
}

test('A03 RoomBus fallback: __XenSendToWaveEditor still succeeds via DOM polling when __XenRoomBus is absent', async () => {
  const { sandbox, FakeBlob } = loadMultitrackShared({ withBus: false });
  let opens = 0;
  sandbox.window.addEventListener('xensonar:forge:send-to-editor-file', ev => {
    const req = ev.detail;
    if (!req || req.claimed) return;
    req.claimed = true;
    opens++;
    setTimeout(() => req.resolve?.(), 10);
  });
  const ok = await sandbox.__XenSendToWaveEditor.send(new FakeBlob([new Uint8Array(16)], { type: 'audio/wav' }));
  assert.equal(ok, true);
  assert.equal(opens, 1);
});

test('N02 RoomBus: already-aborted signal is dropped before offering and ttlMs: 0 still delivers to mounted consumer', async () => {
  const { createRoomBus } = loadRoomBusModule();
  const bus = createRoomBus();
  const seen = [];
  bus.consume('room:test', detail => {
    seen.push(detail.id);
    return true;
  });

  const ac = new AbortController();
  ac.abort();
  const dropped = await bus.deliver('room:test', { id: 'aborted' }, { signal: ac.signal, ttlMs: 0 });
  assert.equal(dropped, false);
  assert.deepEqual(seen, [], 'already-aborted handoff must never be offered');
  assert.equal(bus.pending('room:test'), 0);
  assert.equal(bus.history().at(-1).kind, 'drop');

  const immediate = await bus.deliver('room:test', { id: 'zero-ttl' }, { ttlMs: 0 });
  assert.equal(immediate, true);
  assert.deepEqual(seen, ['zero-ttl']);
  assert.equal(bus.pending('room:test'), 0);
  assert.equal(bus.history().at(-1).kind, 'consume');

  const expired = await bus.deliver('room:empty', { id: 'nobody' }, { ttlMs: 0 });
  assert.equal(expired, false);
  assert.equal(bus.pending('room:empty'), 0);
  assert.equal(bus.history().at(-1).kind, 'expire');
});

test('N02 RoomBus: re-entrant consume with one or two pending entries delivers each at most once', async () => {
  const { createRoomBus } = loadRoomBusModule();

  // Case 1: Single pending entry — re-entrant consumer must not see reserved entry.
  {
    const bus = createRoomBus();
    const acceptedBy = [];
    const p1 = bus.deliver('room:single', { id: 'A' }, { ttlMs: 5000 });
    bus.consume('room:single', detail => {
      acceptedBy.push(['c1', detail.id]);
      bus.consume('room:single', inner => {
        acceptedBy.push(['c2', inner.id]);
        return true;
      });
      return true;
    });
    assert.equal(await p1, true);
    assert.deepEqual(acceptedBy, [['c1', 'A']]);
    assert.equal(bus.pending('room:single'), 0);
  }

  // Case 2: Two pending entries [A, B] — c1 reserves A, registers c2 (takes B), c1 accepts A.
  {
    const bus = createRoomBus();
    const log = [];
    const pA = bus.deliver('room:two', { id: 'A' }, { ttlMs: 5000 });
    const pB = bus.deliver('room:two', { id: 'B' }, { ttlMs: 5000 });
    bus.consume('room:two', detail => {
      log.push(['c1', detail.id]);
      if (detail.id === 'A') {
        bus.consume('room:two', inner => {
          log.push(['c2', inner.id]);
          return true;
        });
      }
      return true;
    });
    assert.deepEqual(await Promise.all([pA, pB]), [true, true]);
    assert.deepEqual(log, [['c1', 'A'], ['c2', 'B']]);
    assert.equal(bus.pending('room:two'), 0);
  }

  // Case 3: Two pending entries [A, B] — c1 declines A after registering c2 (which declines B and A).
  // Both entries stay in original FIFO order [A, B], and c2 only sees each once.
  {
    const bus = createRoomBus();
    const seen = [];
    const pA = bus.deliver('room:order', { id: 'A' }, { ttlMs: 5000 });
    const pB = bus.deliver('room:order', { id: 'B' }, { ttlMs: 5000 });
    bus.consume('room:order', detail => {
      seen.push(['c1', detail.id]);
      if (detail.id === 'A') {
        bus.consume('room:order', inner => {
          seen.push(['c2', inner.id]);
          return false;
        });
      }
      return false;
    });
    assert.equal(bus.pending('room:order'), 2);
    assert.deepEqual(seen, [['c1', 'A'], ['c2', 'B'], ['c1', 'B'], ['c2', 'A']]);

    const finalOrder = [];
    bus.consume('room:order', detail => {
      finalOrder.push(detail.id);
      return true;
    });
    assert.deepEqual(await Promise.all([pA, pB]), [true, true]);
    assert.deepEqual(finalOrder, ['A', 'B']);
    assert.equal(bus.pending('room:order'), 0);
  }
});

test('N02 RoomBus: decline and consumer exception keep only still-valid entries in original FIFO order', async () => {
  const { createRoomBus } = loadRoomBusModule();
  const timers = createControlledTimers();
  const errors = [];
  const bus = createRoomBus({
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    onError: (err, topic) => errors.push([topic, err.message])
  });

  const acB = createTrackedSignal();
  const pA = bus.deliver('room:err', { id: 'A' }, { ttlMs: 5000 });
  const pB = bus.deliver('room:err', { id: 'B' }, { ttlMs: 5000, signal: acB.signal });
  const pC = bus.deliver('room:err', { id: 'C' }, { ttlMs: 5000 });

  const off1 = bus.consume('room:err', detail => {
    if (detail.id === 'A') throw new Error('boom-A');
    if (detail.id === 'B') {
      acB.abort();
      return false;
    }
    return false;
  });

  assert.equal(await pB, false);
  assert.deepEqual(errors, [['room:err', 'boom-A']]);
  assert.equal(bus.pending('room:err'), 2, 'only valid A and C remain queued');
  off1();

  const received = [];
  bus.consume('room:err', detail => {
    received.push(detail.id);
    return true;
  });
  assert.deepEqual(await Promise.all([pA, pC]), [true, true]);
  assert.deepEqual(received, ['A', 'C']);
  assert.equal(bus.pending('room:err'), 0);
  assert.equal(timers.activeCount(), 0);
});

test('N02 RoomBus: abort during callback settles exactly once and cleans up timer and abort listener', async () => {
  const { createRoomBus } = loadRoomBusModule();

  for (const mode of ['return-true', 'return-false', 'throw']) {
    const timers = createControlledTimers();
    const errors = [];
    const bus = createRoomBus({
      setTimer: timers.setTimer,
      clearTimer: timers.clearTimer,
      onError: err => errors.push(err.message)
    });
    const tracked = createTrackedSignal();
    const p = bus.deliver('room:abort-cb', { mode }, { ttlMs: 5000, signal: tracked.signal });

    bus.consume('room:abort-cb', () => {
      tracked.abort();
      if (mode === 'return-true') return true;
      if (mode === 'return-false') return false;
      throw new Error('cb-error');
    });

    const result = await p;
    const terminals = Array.from(bus.history().filter(ev => ev.kind === 'consume' || ev.kind === 'drop' || ev.kind === 'expire'), ev => ev.kind);
    assert.equal(result, false, `mode=${mode} must resolve false on abort`);
    assert.deepEqual(terminals, ['drop'], `mode=${mode} must record one drop`);
    assert.equal(bus.pending('room:abort-cb'), 0, `mode=${mode} pending must be 0`);
    assert.equal(timers.activeCount(), 0, `mode=${mode} must clear its timer`);
    assert.equal(tracked.stats().removed, 1, `mode=${mode} must remove abort listener`);
    if (mode === 'throw') assert.deepEqual(errors, ['cb-error']);
  }

  // Synchronous offer path: abort inside consumer callback settles drop/false and stops further consumers.
  const busSync = createRoomBus();
  const ac = new AbortController();
  const calls = [];
  busSync.consume('room:sync-abort', () => {
    calls.push('c1');
    ac.abort();
    return true;
  });
  busSync.consume('room:sync-abort', () => {
    calls.push('c2');
    return true;
  });
  const ok = await busSync.deliver('room:sync-abort', { id: 1 }, { signal: ac.signal, ttlMs: 5000 });
  assert.equal(ok, false);
  assert.deepEqual(calls, ['c1']);
  assert.equal(busSync.pending('room:sync-abort'), 0);
  assert.deepEqual(
    Array.from(busSync.history().filter(e => e.kind === 'consume' || e.kind === 'drop' || e.kind === 'expire'), e => e.kind),
    ['drop']
  );
});

test('N02 RoomBus: TTL expiration and queue overflow settle cleanly with zero leaked timers or listeners', async () => {
  const { createRoomBus } = loadRoomBusModule();
  const timers = createControlledTimers();
  const bus = createRoomBus({
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    maxPendingPerTopic: 2
  });

  const s1 = createTrackedSignal();
  const s2 = createTrackedSignal();
  const s3 = createTrackedSignal();

  const p1 = bus.deliver('room:cap', { id: 1 }, { ttlMs: 100, signal: s1.signal });
  const p2 = bus.deliver('room:cap', { id: 2 }, { ttlMs: 200, signal: s2.signal });
  // Third entry overflows maxPendingPerTopic=2 -> evicts entry 1 cleanly.
  const p3 = bus.deliver('room:cap', { id: 3 }, { ttlMs: 300, signal: s3.signal });

  assert.equal(await p1, false);
  assert.equal(bus.pending('room:cap'), 2);
  assert.equal(timers.activeCount(), 2);
  assert.equal(s1.stats().removed, 1, 'evicted entry must remove its abort listener');

  // Expire all remaining timers -> entries 2 and 3 expire cleanly.
  timers.fireAll();
  assert.deepEqual(await Promise.all([p2, p3]), [false, false]);
  assert.equal(bus.pending('room:cap'), 0);
  assert.equal(timers.activeCount(), 0);
  assert.equal(s2.stats().removed, 1);
  assert.equal(s3.stats().removed, 1);
  assert.deepEqual(
    Array.from(bus.history().filter(e => e.kind === 'drop' || e.kind === 'expire'), e => e.kind),
    ['drop', 'expire', 'expire']
  );
});

function extractEffectSlice(source, marker, endMarker) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Missing marker ${marker}`);
  const end = source.indexOf(endMarker, start);
  assert.notEqual(end, -1, `Missing end marker ${endMarker}`);
  return source.slice(start, end);
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function loadEditorHandoffIntegration({ withBus = true, confirmResult = true, initialUnsaved = false } = {}) {
  const { sandbox, bus, dispatched, FakeBlob, FakeCustomEvent } = loadMultitrackShared({ withBus });
  const intakeSrc = fs.readFileSync(path.join(ROOT, 'src/rooms/02c_lab_raw_audio_and_intake.js'), 'utf8');
  const workspaceSrc = fs.readFileSync(path.join(ROOT, 'src/rooms/02d_lab_workspace_and_hearing.js'), 'utf8');

  // Extract real production loadSourceFromFile (O) from 02c and real handoff useEffect from 02d.
  const loadFnSlice = extractEffectSlice(
    intakeSrc,
    'O = P.useCallback(',
    '    T = P.useCallback('
  ).replace(/,\s*$/, '');
  const handoffEffectSlice = extractEffectSlice(
    workspaceSrc,
    '  const __editorIntakeGen = P.useRef(0);',
    '  const __forgeInputSeenF323 = P.useRef('
  );

  // Track real editor state, decoded sources, and confirm prompts.
  const state = {
    source: { id: 'src-initial', label: 'initial.wav', durationSec: 1 },
    selection: { detailViewport: { startSec: 0, durationSec: 1 }, fineLoopRange: { startSec: 0, durationSec: 1 } },
    sourceAdapterId: 'mic',
    status: 'Initial',
    busy: false,
    unsaved: initialUnsaved,
    confirmPrompts: [],
    confirmResult,
    openedDocs: [],
    decodes: new Map(),
    autoResolveDecode: true
  };

  let currentDoc = {
    id: 'doc-initial',
    label: 'initial.wav',
    sampleRate: 48000,
    frames: 4800,
    channels: [new Float32Array(4800), new Float32Array(4800)],
    revision: 1
  };
  let nextDocNum = 1;
  const fakeCanvas = {};
  const fakeEditor = {
    get doc() { return currentDoc; },
    activeWorkspace: 'project',
    overlay: true,
    nodes: [],
    options: { overviewCanvas: { isConnected: false, getBoundingClientRect: () => ({ top: 0 }) } },
    hasUnsavedWork: () => state.unsaved,
    open() {
      state.openedDocs.push(currentDoc.id);
    },
    refreshRoundTripButton() {}
  };

  const pendingRafs = new Map();
  let nextRafId = 1;
  sandbox.requestAnimationFrame = fn => {
    const id = nextRafId++;
    const timer = setTimeout(() => {
      pendingRafs.delete(id);
      fn(Date.now());
    }, 0);
    pendingRafs.set(id, timer);
    return id;
  };
  sandbox.cancelAnimationFrame = id => {
    const timer = pendingRafs.get(id);
    if (timer) {
      clearTimeout(timer);
      pendingRafs.delete(id);
    }
  };
  sandbox.scrollBy = () => {};
  sandbox.confirm = msg => {
    state.confirmPrompts.push(msg);
    return state.confirmResult;
  };
  sandbox.__XenWaveUIW01 = {
    getEditor: node => (node === fakeCanvas ? fakeEditor : null),
    stopAllAudio: () => {}
  };
  sandbox.__XenWaveCoreW01 = {
    encodeWav: () => new Uint8Array(64)
  };
  sandbox.__ForgeDonorRoutingF317 = { cancel: () => {} };
  sandbox.__ForgeF33 = { resolveMaterialIntakeSelection: () => null };
  sandbox.Id = { stop: () => {}, isPlaying: () => false };
  sandbox.tGe = z => ({ detailViewport: { startSec: 0, durationSec: z.durationSec }, fineLoopRange: { startSec: 0, durationSec: z.durationSec } });
  sandbox.eGe = label => label;
  sandbox.rVe = {
    id: 'local-file',
    loadFromFile(file) {
      const name = file.name || 'unnamed.wav';
      if (state.autoResolveDecode) {
        return Promise.resolve({ id: `src-${name}`, label: name, durationSec: 2, sourceAsset: { name } });
      }
      const d = createDeferred();
      state.decodes.set(name, d);
      return d.promise;
    }
  };

  const cleanups = [];
  const P = {
    useRef: v => ({ current: v }),
    useCallback: fn => fn,
    useEffect: fn => {
      const clean = fn();
      if (typeof clean === 'function') cleanups.push(clean);
    }
  };
  sandbox.P = P;
  sandbox.__testHooks = {
    I: { current: { querySelectorAll: () => [fakeCanvas] } },
    setSource(next) {
      state.source = next;
      // Mirrors the Wave Editor mounting a new doc when Material Intake commits a new source.
      currentDoc = {
        id: `doc-${next.label}-${nextDocNum++}`,
        label: next.label,
        sampleRate: 48000,
        frames: 4800,
        channels: [new Float32Array(4800), new Float32Array(4800)],
        revision: 1
      };
    },
    setSelection(v) { state.selection = v; },
    setSourceAdapterId(v) { state.sourceAdapterId = v; },
    setRepair() {},
    setBefore() {},
    setPreview() {},
    setBusy(v) { state.busy = v; },
    setStatus(v) { state.status = v; },
    onMetaPatch() {}
  };

  const harnessCode = `
    (function () {
      const __fileLoadSerial = P.useRef(0);
      const __fileLoadPending = P.useRef(false);
      const o = 'spectral-forge3';
      const c = 'spectral-forge3';
      const F = rVe;
      const I = __testHooks.I;
      const l = __testHooks.setSource;
      const d = __testHooks.setSelection;
      const f = __testHooks.setSourceAdapterId;
      const x = __testHooks.setRepair;
      const M = __testHooks.setBefore;
      const E = __testHooks.setPreview;
      const w = __testHooks.setBusy;
      const k = __testHooks.setStatus;
      const r = __testHooks.onMetaPatch;
      const ${loadFnSlice};
      const U = O;
      ${handoffEffectSlice}
    })();
  `;
  vm.runInContext(harnessCode, sandbox, { filename: 'editor-handoff-integration.js' });

  const makeFile = name => {
    const f = new FakeBlob([new Uint8Array(64)], { type: 'audio/wav' });
    f.name = name;
    return f;
  };
  const unmount = () => { while (cleanups.length) cleanups.pop()(); };
  return { sandbox, bus, dispatched, state, fakeEditor, makeFile, unmount, FakeCustomEvent };
}

test('N02 Integration (RoomBus): Clip A -> cancel during decode -> Clip B -> late A never replaces B and apply returns to B', async () => {
  const { sandbox, bus, state, fakeEditor, makeFile, unmount } = loadEditorHandoffIntegration({ withBus: true });
  state.autoResolveDecode = false;

  const rt = sandbox.__XenMultitrackRoundTrip;
  const clipA = { id: 'clipA', materialId: 'matA', startBeat: 0, inBeat: 0, lenBeats: 4, fit: 'bpm', sourceBpm: 120 };
  const clipB = { id: 'clipB', materialId: 'matB', startBeat: 4, inBeat: 0, lenBeats: 4, fit: 'bpm', sourceBpm: 120 };

  const openA = rt.open(makeFile('clipA.wav'), {
    clipId: clipA.id, trackId: 't1', materialId: clipA.materialId, name: 'Clip A', bpm: 120,
    identity: rt.clipIdentity(clipA)
  });

  await new Promise(r => setTimeout(r, 10));
  assert.equal(state.decodes.has('clipA.wav'), true, 'Clip A must be mid-decode');
  assert.equal(bus.pending('forge:send-to-editor-file'), 0);

  // Cancel Clip A while its decode is still in flight -> openA must reject immediately (no hang).
  rt.cancel('Cancelled Clip A');
  await assert.rejects(openA, /cancelled/i);
  assert.equal(rt.status().active, false);

  // Start Clip B and let its decode finish quickly.
  const openB = rt.open(makeFile('clipB.wav'), {
    clipId: clipB.id, trackId: 't1', materialId: clipB.materialId, name: 'Clip B', bpm: 120,
    identity: rt.clipIdentity(clipB)
  });
  await new Promise(r => setTimeout(r, 10));
  assert.equal(state.decodes.has('clipB.wav'), true);
  state.decodes.get('clipB.wav').resolve({ id: 'src-B', label: 'clipB.wav', durationSec: 2, sourceAsset: { name: 'B' } });

  assert.equal(await openB, true);
  const docBId = fakeEditor.doc.id;
  assert.match(docBId, /clipB\.wav/);
  assert.equal(rt.bound(fakeEditor), true);
  assert.equal(rt.status().clipId, 'clipB');

  // Now the late decode for Clip A finally finishes -> MUST NOT overwrite Clip B!
  state.decodes.get('clipA.wav').resolve({ id: 'src-A', label: 'clipA.wav', durationSec: 2, sourceAsset: { name: 'A' } });
  await new Promise(r => setTimeout(r, 30));

  assert.equal(state.source.label, 'clipB.wav', 'late Clip A decode must not overwrite active source B');
  assert.equal(fakeEditor.doc.id, docBId, 'late Clip A must not replace Wave Editor document B');
  assert.deepEqual(state.openedDocs, [docBId], 'Wave Editor must have opened only Clip B');
  assert.equal(rt.status().clipId, 'clipB');
  assert.equal(rt.bound(fakeEditor), true);
  assert.equal(bus.pending(), 0);

  // Verify apply() returns the edit to Clip B (leaving Clip A untouched).
  const projectRecord = {
    format: 'xensonar.multitrack',
    id: 'current',
    bpm: 120,
    tracks: [{ id: 't1', clips: [{ ...clipA }, { ...clipB }] }]
  };
  let savedProject = null;
  sandbox.qT = 1;
  sandbox.__XenAudioDecode = {
    decode: async () => ({ duration: 2, numberOfChannels: 2, sampleRate: 48000, length: 96000, getChannelData: () => new Float32Array(96000) })
  };
  sandbox.__registerDurableMaterial = async pkg => ({ id: pkg.id });
  sandbox.__XenIDB = {
    open: async () => ({
      transaction: () => {
        const tx = {
          oncomplete: null,
          onabort: null,
          onerror: null,
          abort() { this.onabort?.(); },
          objectStore: () => ({
            get: () => {
              const req = { result: projectRecord, onsuccess: null, onerror: null };
              setTimeout(() => req.onsuccess?.(), 0);
              return req;
            },
            put: val => {
              savedProject = val;
              setTimeout(() => tx.oncomplete?.(), 0);
            }
          })
        };
        return tx;
      }
    })
  };

  const applied = await rt.apply(fakeEditor);
  assert.equal(applied.clipId, 'clipB');
  assert.ok(savedProject, 'apply() must persist updated arrangement');
  const updatedA = savedProject.tracks[0].clips.find(c => c.id === 'clipA');
  const updatedB = savedProject.tracks[0].clips.find(c => c.id === 'clipB');
  assert.equal(updatedA.materialId, 'matA', 'Clip A must remain untouched');
  assert.equal(updatedB.materialId, applied.materialId, 'Clip B must receive the edited material');
  assert.equal(rt.status().active, false);
  assert.equal(bus.pending(), 0);
  unmount();
});

test('N02 Integration (DOM fallback): late Clip A decode and late DOM event cannot replace Clip B', async () => {
  const { sandbox, state, fakeEditor, makeFile, unmount, FakeCustomEvent } = loadEditorHandoffIntegration({ withBus: false });
  state.autoResolveDecode = false;
  const rt = sandbox.__XenMultitrackRoundTrip;

  const openA = rt.open(makeFile('clipA.wav'), {
    clipId: 'clipA', trackId: 't1', materialId: 'matA', name: 'Clip A', bpm: 120, identity: 'idA'
  });
  await new Promise(r => setTimeout(r, 15));
  assert.equal(state.decodes.has('clipA.wav'), true);

  rt.cancel('Cancelled A fallback');
  await assert.rejects(openA, /cancelled/i);

  const openB = rt.open(makeFile('clipB.wav'), {
    clipId: 'clipB', trackId: 't1', materialId: 'matB', name: 'Clip B', bpm: 120, identity: 'idB'
  });
  await new Promise(r => setTimeout(r, 15));
  state.decodes.get('clipB.wav').resolve({ id: 'src-B', label: 'clipB.wav', durationSec: 2, sourceAsset: { name: 'B' } });
  assert.equal(await openB, true);
  const docBId = fakeEditor.doc.id;

  // Late decode of Clip A AND a stray stale DOM event for an aborted Clip A must both be ignored.
  state.decodes.get('clipA.wav').resolve({ id: 'src-A', label: 'clipA.wav', durationSec: 2, sourceAsset: { name: 'A' } });
  const staleAc = new AbortController();
  staleAc.abort();
  let staleRejected = false;
  sandbox.window.dispatchEvent(new FakeCustomEvent('xensonar:forge:send-to-editor-file', {
    detail: {
      file: makeFile('stale-dom-A.wav'),
      claimed: false,
      signal: staleAc.signal,
      reject: () => { staleRejected = true; }
    }
  }));
  await new Promise(r => setTimeout(r, 30));

  assert.equal(staleRejected, true);
  assert.equal(state.source.label, 'clipB.wav');
  assert.equal(fakeEditor.doc.id, docBId);
  assert.deepEqual(state.openedDocs, [docBId]);
  assert.equal(rt.bound(fakeEditor), true);
  unmount();
});

test('N02 Integration: unsaved-work dialog, decode rejection, and normal SendToWaveEditor handoff', async () => {
  const { sandbox, bus, state, fakeEditor, makeFile, unmount } = loadEditorHandoffIntegration({
    withBus: true,
    initialUnsaved: true,
    confirmResult: false
  });
  const initialDocId = fakeEditor.doc.id;

  // 1) User cancels unsaved-work dialog on __XenSendToWaveEditor.send -> existing doc preserved.
  await assert.rejects(
    sandbox.__XenSendToWaveEditor.send(makeFile('rec1.wav')),
    /unsaved Wave Editor edits were kept/i
  );
  assert.equal(state.confirmPrompts.length, 1);
  assert.equal(fakeEditor.doc.id, initialDocId);
  assert.equal(bus.pending(), 0);

  // 2) User cancels unsaved-work dialog on __XenMultitrackRoundTrip.open -> existing doc preserved.
  await assert.rejects(
    sandbox.__XenMultitrackRoundTrip.open(makeFile('clip1.wav'), {
      clipId: 'c1', trackId: 't1', materialId: 'm1', name: 'C1', bpm: 120, identity: 'id1'
    }),
    /unsaved Wave Editor work was kept/i
  );
  assert.equal(state.confirmPrompts.length, 2);
  assert.equal(fakeEditor.doc.id, initialDocId);
  assert.equal(bus.pending(), 0);

  // 3) User confirms OK, but decoder fails -> previous source preserved and promise rejects cleanly.
  state.confirmResult = true;
  state.autoResolveDecode = false;
  const failPromise = sandbox.__XenSendToWaveEditor.send(makeFile('bad.wav'));
  await new Promise(r => setTimeout(r, 10));
  state.decodes.get('bad.wav').reject(new Error('corrupt wav'));
  await assert.rejects(failPromise, /previous source was preserved/i);
  assert.equal(fakeEditor.doc.id, initialDocId);
  assert.equal(bus.pending(), 0);

  // 4) Normal handoff succeeds once user accepts dialog and decode succeeds.
  state.autoResolveDecode = true;
  const ok = await sandbox.__XenSendToWaveEditor.send(makeFile('good.wav'));
  assert.equal(ok, true);
  assert.match(fakeEditor.doc.id, /good\.wav/);
  assert.equal(state.source.label, 'good.wav');
  assert.equal(bus.pending(), 0);
  unmount();
});


