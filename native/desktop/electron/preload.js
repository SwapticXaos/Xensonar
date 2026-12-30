'use strict';

const { ipcRenderer } = require('electron');

const bootstrap = ipcRenderer.sendSync('xen-bootstrap-sync') || {};
const token = String(bootstrap.token || '');
const rootUrl = String(bootstrap.rootUrl || '');

// Expose session token & Chromium runtime markers before index.html parses.
// Chromium uses its own native Web Audio + AudioWorklet + SharedArrayBuffer fast path
// (no WebKitGTK audio shim needed), while VST3/LV2/AU, C++20 multi-core DSP, libFLAC,
// and Hardware MIDI run natively via the JUCE Studio Engine sidecar.
window.__xenDesktopToken = token;
window.__xenDesktopRuntime = 'electron';
window.__xenWebAudioBuffer = bootstrap.webAudio || null;
window.__xenUpdateBootOutcome = bootstrap.updateBootOutcome || null;
window.__xenDesktopEdition = bootstrap.edition || null;
window.__xenNativeAudioInfo = {
  sampleRate: 48000,
  outputLatency: 0,
  force: false,
  forceOff: true,
  defaultOn: false,
  asyncLargePcm: false,
  worklets: false,
  engine: 'chromium-webaudio'
};
if (bootstrap.selfTest) {
  window.__xenDesktopSelfTest = true;
}

const SHELL_LOCAL_RPCS = new Set([
  'xenWindow',
  'xenClipboardWrite',
  'xenClipboardRead',
  'xenOpenExternal',
  'xenRestart',
  'xenSelfTest',
  'xenWebAudio',
  'xenUpdateCheck',
  'xenUpdateApply',
  'xenLibraryInfo',
  'xenLibraryOpen',
  'xenLibraryChooseDir',
  'xenLibraryPlanSync',
  'xenLibraryWriteItem',
  'xenLibraryWriteChunk',
  'xenLibraryRemoveItems',
  'xenLibraryCommitSync'
]);

const eventListeners = new Map();

function dispatchLocalEvent(eventName, payload) {
  if (eventName === 'xenWebAudioChanged' && payload && typeof payload === 'object') {
    window.__xenWebAudioBuffer = payload;
  } else if (eventName === 'xenUpdateApplied' && payload && typeof payload === 'object') {
    window.__xenUpdateBootOutcome = Object.assign({ upgraded: true }, payload);
  } else if (eventName === 'xenUpdateRolledBack' && payload && typeof payload === 'object') {
    window.__xenUpdateBootOutcome = Object.assign({ rolledBack: true }, payload);
  }
  const set = eventListeners.get(eventName);
  if (!set) return;
  for (const fn of [...set]) {
    try { fn(payload); } catch (_) {}
  }
}

ipcRenderer.on('xen-engine-event', (_ev, msg) => {
  if (msg && msg.event) {
    dispatchLocalEvent(msg.event, msg.payload);
  }
});

const baseUrl = rootUrl ? rootUrl.replace(/\/+$/, '') : '';
const rpcSingleEndpoint = baseUrl + '/__xen_rpc';
const rpcBatchEndpoint = baseUrl + '/__xen_rpc_batch';
const REALTIME_RPC_NAMES = new Set(['xenRackMidi', 'xenRackMpe']);
const MPE_COALESCE_ACTIONS = new Set(['bend', 'timbre', 'pressure', 'expression', 'aftertouch', 'cc']);
const rpcStats = { batches: 0, realtimeBatches: 0, singleCalls: 0, batchedCalls: 0, coalesced: 0 };
window.__xenElectronRpcStats = rpcStats;

let batchSupported = true;
const MAX_RPC_BATCH_SIZE = 1024;

function getCoalesceKey(name, params) {
  if (name !== 'xenRackMpe' || !Array.isArray(params) || params.length < 2) return '';
  // Positional format emitted by desktop_bridge.js: [action, slotUid, voiceKeyOrValue, ...]
  if (typeof params[0] === 'string') {
    const action = params[0].trim();
    if (!MPE_COALESCE_ACTIONS.has(action)) return '';
    const slotUid = params[1] != null ? String(params[1]) : '0';
    const voiceKey = action === 'expression'
      ? 'all'
      : (params.length >= 3 && params[2] != null ? String(params[2]) : 'all');
    return `${slotUid}|${action}|${voiceKey}`;
  }
  // Object payload format: [slotUid, { action, voiceId/note/channel, ... }]
  const slotUid = params[0];
  const payload = params[1];
  if (!payload || typeof payload !== 'object') return '';
  const action = String(payload.action || payload.type || '').trim();
  if (!MPE_COALESCE_ACTIONS.has(action)) return '';
  const voiceKey = payload.voiceId != null
    ? String(payload.voiceId)
    : (payload.note != null ? 'n' + String(payload.note) : (payload.channel != null ? 'c' + String(payload.channel) : 'all'));
  const ccPart = action === 'cc' && payload.cc != null ? ':' + String(payload.cc) : '';
  return `${String(slotUid)}|${action}${ccPart}|${voiceKey}`;
}

async function invokeSingleRpc(name, params) {
  rpcStats.singleCalls++;
  const resp = await fetch(rpcSingleEndpoint, {
    method: 'POST',
    headers: {
      'X-Xen-Token': token,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ name, params: Array.isArray(params) ? params : [] })
  });
  if (!resp.ok) return undefined;
  const data = await resp.json();
  return data && data.ok ? data.result : undefined;
}

async function sendRpcSlice(active, isRealtime) {
  if (!active.length) return;
  if (active.length === 1 || !batchSupported) {
    for (let i = 0; i < active.length; i++) {
      const item = active[i];
      try {
        const res = await invokeSingleRpc(item.name, item.params);
        item.resolve(res);
      } catch (_) {
        item.resolve(undefined);
      }
    }
    return;
  }

  rpcStats.batches++;
  if (isRealtime) rpcStats.realtimeBatches++;
  rpcStats.batchedCalls += active.length;
  try {
    const resp = await fetch(rpcBatchEndpoint, {
      method: 'POST',
      headers: {
        'X-Xen-Token': token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        calls: active.map((it) => ({ name: it.name, params: it.params }))
      })
    });
    if (resp.status === 404 || resp.status === 405) {
      batchSupported = false;
      for (let i = 0; i < active.length; i++) {
        const item = active[i];
        try {
          const res = await invokeSingleRpc(item.name, item.params);
          item.resolve(res);
        } catch (_) {
          item.resolve(undefined);
        }
      }
      return;
    }
    if (!resp.ok) {
      for (let i = 0; i < active.length; i++) active[i].resolve(undefined);
      return;
    }
    const data = await resp.json();
    const results = data && Array.isArray(data.results) ? data.results : [];
    for (let i = 0; i < active.length; i++) {
      const entry = results[i];
      active[i].resolve(entry && entry.ok ? entry.result : undefined);
    }
  } catch (_) {
    for (let i = 0; i < active.length; i++) active[i].resolve(undefined);
  }
}

function compactRpcBatch(rawBatch) {
  // Coalesce continuous MPE modulation updates (bend/timbre/pressure/cc) per (slot, action, voice)
  // within a contiguous segment, clearing the coalescing map at any discrete note/state barrier
  // so expression/bend updates never reorder across noteOn/noteOff/allNotesOff/setBendRange.
  const latestByKey = new Map();
  const compacted = [];
  for (let i = 0; i < rawBatch.length; i++) {
    const item = rawBatch[i];
    if (item.coalesceKey) {
      const prevIdx = latestByKey.get(item.coalesceKey);
      if (prevIdx !== undefined) {
        const prev = compacted[prevIdx];
        if (prev) {
          rpcStats.coalesced++;
          prev.resolve({ ok: true, coalesced: true });
          compacted[prevIdx] = null;
        }
      }
      latestByKey.set(item.coalesceKey, compacted.length);
    } else {
      latestByKey.clear();
    }
    compacted.push(item);
  }
  const active = [];
  for (let i = 0; i < compacted.length; i++) {
    if (compacted[i]) active.push(compacted[i]);
  }
  return active;
}

function createRpcLane(isRealtime) {
  const lane = {
    queue: [],
    scheduled: false,
    inFlight: false
  };
  async function flush() {
    lane.scheduled = false;
    if (lane.inFlight) return;
    lane.inFlight = true;
    try {
      while (lane.queue.length > 0) {
        const rawBatch = lane.queue;
        lane.queue = [];
        const active = isRealtime ? compactRpcBatch(rawBatch) : rawBatch;
        if (!active.length) continue;
        for (let off = 0; off < active.length; off += MAX_RPC_BATCH_SIZE) {
          const slice = active.length > MAX_RPC_BATCH_SIZE
            ? active.slice(off, off + MAX_RPC_BATCH_SIZE)
            : active;
          await sendRpcSlice(slice, isRealtime);
        }
      }
    } finally {
      lane.inFlight = false;
      if (lane.queue.length > 0 && !lane.scheduled) {
        lane.scheduled = true;
        queueMicrotask(flush);
      }
    }
  }
  return {
    enqueue(name, params, coalesceKey) {
      return new Promise((resolve) => {
        lane.queue.push({ name, params, coalesceKey, resolve });
        if (!lane.scheduled && !lane.inFlight) {
          lane.scheduled = true;
          queueMicrotask(flush);
        }
      });
    }
  };
}

// Separate realtime MIDI/MPE lane from control/plugin RPCs so slow operations (xenPluginScan,
// xenRackAdd, xenWavePluginOpen) never head-of-line block live notes or mix into /__xen_rpc_batch
// and demote allRealtime packets off the C++ lock-free audio queue fast path.
const realtimeRpcLane = createRpcLane(true);
const controlRpcLane = createRpcLane(false);

function invokeEngineRpc(name, params) {
  const safeParams = Array.isArray(params) ? params : [];
  if (REALTIME_RPC_NAMES.has(name)) {
    return realtimeRpcLane.enqueue(name, safeParams, getCoalesceKey(name, safeParams));
  }
  return controlRpcLane.enqueue(name, safeParams, '');
}

window.__xenElectronSaveFile = (name, bytes, headers) =>
  ipcRenderer.invoke('xen-save-file', { name, bytes, headers });

// Drop-in window.__JUCE__ backend facade so desktop_bridge.js works identically in Electron Chromium.
window.__JUCE__ = {
  postMessage() {},
  backend: {
    addEventListener(eventName, fn) {
      if (!eventListeners.has(eventName)) eventListeners.set(eventName, new Set());
      eventListeners.get(eventName).add(fn);
    },
    emitEvent(eventName, payload) {
      if (eventName === '__juce__invoke' && payload && typeof payload.name === 'string') {
        const { name, params, resultId } = payload;
        if (name === 'xenWindow' && Array.isArray(params) && params[0] === 'dragTo' && params.length >= 3) {
          ipcRenderer.send('xen-window-drag-to', params[1], params[2]);
          dispatchLocalEvent('__juce__complete', { promiseId: resultId, result: undefined });
          return;
        }
        const promise = SHELL_LOCAL_RPCS.has(name)
          ? ipcRenderer.invoke('xen-shell-call', { name, params })
          : invokeEngineRpc(name, params);
        promise.then(
          (result) => dispatchLocalEvent('__juce__complete', { promiseId: resultId, result }),
          (err) => {
            const msg = (err && err.message) ? String(err.message) : 'Desktop IPC error';
            const fallback = name === 'xenUpdateCheck'
              ? { status: 'error', ok: false, error: msg }
              : (name === 'xenUpdateApply' ? { ok: false, error: msg } : undefined);
            dispatchLocalEvent('__juce__complete', { promiseId: resultId, result: fallback });
          }
        );
      }
    }
  }
};

// Inject desktop_bridge.js (and optional self-test script) at document_start before page scripts run.
if (bootstrap.bridgeSource) {
  (0, eval)(bootstrap.bridgeSource + '\n//# sourceURL=desktop_bridge.js');
}
if (bootstrap.selfTest && bootstrap.selfTestSource) {
  (0, eval)(bootstrap.selfTestSource + '\n//# sourceURL=desktop_selftest.js');
}
