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
