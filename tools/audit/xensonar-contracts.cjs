#!/usr/bin/env node
'use strict';
/* XENSONAR-CONTRACTS · Diagnostic contract suite for packages N01 (SoundStore),
   N02 (RoomBus), and N03 (Wave DSP render job management).
   Usage:
     node tools/audit/xensonar-contracts.cjs          # print report, exit 0
     node tools/audit/xensonar-contracts.cjs --check  # exit 1 if any deviation remains
   Note: The waiting-worker check validates job lifecycle management only (no DSP execution). */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const esbuild = require(require.resolve('esbuild', {paths:[path.resolve(__dirname, '../slim'), __dirname]}));

const ROOT = path.resolve(__dirname, '../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createSharedSoundStoreHarness() {
  const disk = new Map();
  const tabs = [];
  let uuidSeq = 0;

  function makeTab() {
    const timers = new Map();
    const listeners = { storage: [], pagehide: [] };
    let nextTimer = 1;
    const box = {
      localStorage: {
        getItem: (k) => (disk.has(k) ? disk.get(k) : null),
        setItem: (k, v) => {
          const oldValue = disk.has(k) ? disk.get(k) : null;
          const newValue = String(v);
          disk.set(k, newValue);
          tab.lastWrite = { key: k, oldValue, newValue };
        },
        removeItem: (k) => {
          const oldValue = disk.has(k) ? disk.get(k) : null;
          disk.delete(k);
          tab.lastWrite = { key: k, oldValue, newValue: null };
        }
      },
      setTimeout: (fn) => {
        const id = nextTimer++;
        timers.set(id, fn);
        return id;
      },
      clearTimeout: (id) => {
        timers.delete(id);
      },
      addEventListener: (type, fn) => {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
      },
      crypto: {
        randomUUID: () => 'audit-' + ++uuidSeq
      }
    };
    box.window = box;
    vm.createContext(box);
    vm.runInContext(
      read('src/mix/01c_sound_panel.js') + ';globalThis.__makeStore=__xenSoundStore;',
      box
    );
    const spec = {
      storage: 'k',
      format: 'f',
      label: 'Test',
      prefix: 't:',
      factory: () => [{ id: 'factory:One', name: 'One', params: { a: 1 } }],
      clean: (q) => ({ a: Number.isFinite(q?.a) ? Math.max(0, Math.min(10, q.a)) : 0 })
    };
    const tab = {
      store: box.__makeStore(spec),
      timers,
      listeners,
      lastWrite: null,
      flushTimers() {
        for (const [id, fn] of [...timers.entries()]) {
          timers.delete(id);
          fn();
        }
      },
      emitStorage(event) {
        for (const fn of listeners.storage) fn(event);
      },
      emitPagehide() {
        for (const fn of listeners.pagehide) fn({});
      }
    };
    tabs.push(tab);
    return tab;
  }

  return { disk, tabs, makeTab };
}

async function checkN01ConcurrentFlushNoSyncReader() {
  const env = createSharedSoundStoreHarness();
  const tabA = env.makeTab();
  const tabB = env.makeTab();

  // Tab A reads initial state and edits factory:One to a=2 (debounced timer queued).
  tabA.store.list();
  tabA.store.edit('t:factory:One', { a: 2 });

  // Tab B saves a new own sound before Tab A's timer fires.
  const newId = tabB.store.saveAs('t:factory:One', 'New');
  if (!newId) return 'Tab B saveAs unexpectedly returned null.';

  // Tab A's debounce timer fires without any synchronous reader reload.
  tabA.flushTimers();

  // Reopen fresh instance from shared storage.
  const reopened = env.makeTab().store;
  const hasNew = reopened.own().some((s) => s.name === 'New');
  const level = reopened.params('t:factory:One')?.a;
  if (!hasNew || level !== 2) {
    return `Expected New sound and level 2 after reopen, got hasNew=${hasNew}, level=${level}`;
  }
  return null;
}

async function checkN01StorageEventWithSyncReader() {
  const env = createSharedSoundStoreHarness();
  const tabA = env.makeTab();
  const tabB = env.makeTab();

  // Attach synchronous reader mirroring src/holomorph/04_library.js & src/audio/05c_classic_sounds.js.
  tabA.store.subscribe(() => {
    tabA.store.list();
    tabA.store.params('t:factory:One');
  });

  // Tab A edits factory:One to a=2 (debounced timer queued).
  tabA.store.edit('t:factory:One', { a: 2 });

  // Tab B saves a new own sound and browser delivers storage event to Tab A.
  const newId = tabB.store.saveAs('t:factory:One', 'New');
  if (!newId) return 'Tab B saveAs unexpectedly returned null.';
  tabA.emitStorage({ key: 'k', newValue: env.disk.get('k') ?? null });

  // Tab A's timer fires (and pagehide if pending).
  tabA.flushTimers();
  tabA.emitPagehide();

  const reopened = env.makeTab().store;
  const hasNew = reopened.own().some((s) => s.name === 'New');
  const level = reopened.params('t:factory:One')?.a;
  if (!hasNew || level !== 2) {
    return `Expected New sound and level 2 after storage event + sync reader, got hasNew=${hasNew}, level=${level}`;
  }
  return null;
}

function loadRoomBus() {
  const compiled = esbuild.transformSync(read('src/ts/runtime/roomBus.ts'), {
    loader: 'ts',
    format: 'cjs',
    target: 'es2022'
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'module', compiled.code);
  fn(mod.exports, mod);
  return mod.exports;
}

async function checkN02AbortedSignalNotOffered() {
  const { createRoomBus } = loadRoomBus();
  const bus = createRoomBus();
  let calls = 0;
  bus.consume('room:test', () => {
    calls++;
    return true;
  });
  const ac = new AbortController();
  ac.abort();
  const accepted = await bus.deliver('room:test', { clip: 'A' }, { signal: ac.signal });
  if (calls !== 0 || accepted !== false) {
    return `Already-aborted signal must not be offered (calls=${calls}, accepted=${accepted})`;
  }
  return null;
}

async function checkN02ReentrantConsumeSingleDelivery() {
  const { createRoomBus } = loadRoomBus();
  const bus = createRoomBus();
  const acceptedBy = [];
  const pendingPromise = bus.deliver('room:test', { clip: 'A' }, { ttlMs: 5000 });
  bus.consume('room:test', () => {
    acceptedBy.push('first');
    bus.consume('room:test', () => {
      acceptedBy.push('second');
      return true;
    });
    return true;
  });
  const result = await pendingPromise;
  if (acceptedBy.length !== 1 || result !== true || bus.pending('room:test') !== 0) {
    return `Pending handoff must be accepted at most once on re-entrant consume (acceptedBy=${JSON.stringify(acceptedBy)}, result=${result}, pending=${bus.pending('room:test')})`;
  }
  return null;
}

async function checkN02AbortDuringConsumerCallback() {
  const { createRoomBus } = loadRoomBus();
  const bus = createRoomBus();
  const ac = new AbortController();
  const pendingPromise = bus.deliver('room:test', { clip: 'A' }, { ttlMs: 5000, signal: ac.signal });
  bus.consume('room:test', () => {
    ac.abort();
    return true;
  });
  const result = await pendingPromise;
  const terminal = bus
    .history()
    .filter((ev) => ev.kind === 'consume' || ev.kind === 'drop' || ev.kind === 'expire');
  if (terminal.length !== 1 || bus.pending('room:test') !== 0) {
    return `Expected exactly one terminal completion event and pending=0, got terminal=${JSON.stringify(terminal.map((e) => e.kind))}, result=${result}, pending=${bus.pending('room:test')}`;
  }
  const kind = terminal[0].kind;
  if ((kind === 'consume' && result !== true) || (kind !== 'consume' && result !== false)) {
    return `Terminal event '${kind}' disagreed with settled result=${result}`;
  }
  return null;
}

async function checkN03CancelPublicRenderIdWaitingWorker() {
  const workers = [];
  class WaitingMockWorker {
    constructor() {
      this.onmessage = null;
      this.onerror = null;
      this.terminated = false;
      this.posted = null;
      workers.push(this);
    }
    postMessage(data) {
      this.posted = data;
    }
    terminate() {
      this.terminated = true;
    }
  }
  const box = {
    Worker: WaitingMockWorker,
    Blob: class MockBlob {
      constructor(parts, opts) {
        this.parts = parts;
        this.opts = opts;
      }
    },
    URL: {
      createObjectURL: () => 'blob:mock-wave-worker',
      revokeObjectURL: () => {}
    },
    Float32Array,
    Math,
    Promise,
    Error,
    TypeError,
    RangeError,
    DOMException,
    Array,
    Object,
    Number,
    JSON,
    Map,
    Set,
    console
  };
  box.window = box;
  box.globalThis = box;
  vm.createContext(box);
  vm.runInContext(require('../../tests/helpers/wave_dsp_source.cjs').WAVE_DSP_SOURCE, box);
  const dsp = box.__XenWaveDSPW01;

  const renderPromise = dsp.render({
    jobId: 'mix',
    documentId: 'doc-1',
    revision: 1,
    sampleRate: 48000,
    range: { start: 0, end: 8 },
    tailMode: 'truncate',
    channels: [new Float32Array(8)],
    nodes: [
      { id: 'n1', type: 'gain', params: { gainDb: 0 } },
      { id: 'n2', type: 'spiralFx', params: { wet: 0.5 } }
    ]
  });

  // Give renderStaged a microtask turn to launch the waiting worker for stage 0.
  await Promise.resolve();
  await Promise.resolve();

  const cancelled = dsp.cancel('mix');
  const terminated = workers.filter((w) => w.terminated).length;

  let settled = false;
  let rejectedAsAbort = false;
  renderPromise.then(
    () => {
      settled = true;
    },
    (err) => {
      settled = true;
      rejectedAsAbort = err?.name === 'AbortError';
    }
  );
  await new Promise((r) => setTimeout(r, 15));

  // Clean up any orphaned worker/job so the diagnostic process exits cleanly.
  dsp.dispose();

  if (!cancelled || terminated !== 1 || !settled || !rejectedAsAbort) {
    return `cancel('mix') failed across staged waiting worker (cancelled=${cancelled}, terminated=${terminated}/${workers.length}, settled=${settled}, abortError=${rejectedAsAbort})`;
  }
  return null;
}

const CHECKS = [
  { id: 'N01-1', pkg: 'N01', title: 'SoundStore concurrent edit + saveAs without sync reader', run: checkN01ConcurrentFlushNoSyncReader },
  { id: 'N01-2', pkg: 'N01', title: 'SoundStore concurrent edit + saveAs with sync reader on storage event', run: checkN01StorageEventWithSyncReader },
  { id: 'N02-1', pkg: 'N02', title: 'RoomBus rejects already-aborted signal before offering', run: checkN02AbortedSignalNotOffered },
  { id: 'N02-2', pkg: 'N02', title: 'RoomBus reserves pending entry before re-entrant consume', run: checkN02ReentrantConsumeSingleDelivery },
  { id: 'N02-3', pkg: 'N02', title: 'RoomBus settles once when signal aborts inside consumer callback', run: checkN02AbortDuringConsumerCallback },
  { id: 'N03-1', pkg: 'N03', title: 'Wave DSP cancel(publicJobId) stops staged waiting worker', run: checkN03CancelPublicRenderIdWaitingWorker }
];

async function main() {
  const checkMode = process.argv.includes('--check');
  let deviations = 0;
  console.log('XenSonar Contracts Audit (N01–N03)');
  console.log('==================================');
  for (const check of CHECKS) {
    let reason = null;
    try {
      reason = await check.run();
    } catch (err) {
      reason = `Unexpected error: ${err?.message || err}`;
    }
    if (reason) {
      deviations++;
      console.log(`[FAIL] ${check.id} (${check.pkg}) · ${check.title}`);
      console.log(`       ${reason}`);
    } else {
      console.log(`[PASS] ${check.id} (${check.pkg}) · ${check.title}`);
    }
  }
  console.log('----------------------------------');
  console.log(`Deviations: ${deviations} / ${CHECKS.length}`);
  if (checkMode && deviations > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
