'use strict';

const { ipcRenderer } = require('electron');
const vm = require('vm');

const bootstrap = ipcRenderer.sendSync('xen-bootstrap-sync') || {};
const token = String(bootstrap.token || '');
const rootUrl = String(bootstrap.rootUrl || '');

// Expose session token & Chromium runtime markers before index.html parses.
// Chromium uses its own native Web Audio + AudioWorklet + SharedArrayBuffer fast path
// (no WebKitGTK audio shim needed), while VST3/LV2/AU, C++20 multi-core DSP, libFLAC,
// and Hardware MIDI run natively via the JUCE Studio Engine sidecar.
window.__xenDesktopToken = token;
window.__xenDesktopRuntime = 'electron';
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
  'xenSelfTest'
]);

const eventListeners = new Map();

function dispatchLocalEvent(eventName, payload) {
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

async function invokeEngineRpc(name, params) {
  const endpoint = rootUrl ? (rootUrl.replace(/\/+$/, '') + '/__xen_rpc') : '/__xen_rpc';
  const resp = await fetch(endpoint, {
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
        const promise = SHELL_LOCAL_RPCS.has(name)
          ? ipcRenderer.invoke('xen-shell-call', { name, params })
          : invokeEngineRpc(name, params);
        promise.then(
          (result) => dispatchLocalEvent('__juce__complete', { promiseId: resultId, result }),
          () => dispatchLocalEvent('__juce__complete', { promiseId: resultId, result: undefined })
        );
      }
    }
  }
};

// Inject desktop_bridge.js (and optional self-test script) at document_start before page scripts run.
if (bootstrap.bridgeSource) {
  vm.runInThisContext(bootstrap.bridgeSource, { filename: 'desktop_bridge.js' });
}
if (bootstrap.selfTest && bootstrap.selfTestSource) {
  vm.runInThisContext(bootstrap.selfTestSource, { filename: 'desktop_selftest.js' });
}
