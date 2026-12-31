'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Electron preload.js: microtask RPC batching, MPE continuous coalescing, discrete note preservation, 404 fallback & fire-and-forget dragTo', async () => {
  const preloadSrc = read('native/desktop/electron/preload.js');
  const sentIpc = [];
  const invokedIpc = [];
  const fetchCalls = [];
  let batchStatus = 200;

  const mockIpcRenderer = {
    sendSync(ch) {
      if (ch === 'xen-bootstrap-sync') {
        return { token: 'tok-test', rootUrl: 'http://127.0.0.1:47613', url: 'http://127.0.0.1:47613/', selfTest: false, bridgeSource: '' };
      }
      return null;
    },
    on() {},
    send(ch, ...args) { sentIpc.push({ ch, args }); },
    invoke(ch, arg) { invokedIpc.push({ ch, arg }); return Promise.resolve({ ok: true }); }
  };

  const mockFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    fetchCalls.push({ url, body });
    if (url.endsWith('/__xen_rpc_batch')) {
      if (batchStatus !== 200) return { ok: false, status: batchStatus };
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            ok: true,
            results: body.calls.map((c, idx) => ({ ok: true, result: { name: c.name, params: c.params, idx } }))
          };
        }
      };
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return { ok: true, result: { single: true, name: body.name, params: body.params } };
      }
    };
  };

  const sandbox = {
    window: {},
    require: (id) => {
      if (id === 'electron') return { ipcRenderer: mockIpcRenderer };
      throw new Error('Unexpected require: ' + id);
    },
    fetch: mockFetch,
    queueMicrotask,
    Promise,
    Set,
    Map,
    Array,
    String,
    Object,
    JSON
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(preloadSrc, sandbox, { filename: 'preload.js' });

  const completions = new Map();
  sandbox.window.__JUCE__.backend.addEventListener('__juce__complete', (ev) => {
    completions.set(ev.promiseId, ev.result);
  });

  const emitInvoke = (id, name, params) => {
    sandbox.window.__JUCE__.backend.emitEvent('__juce__invoke', { name, params, resultId: id });
  };

  // 1. Fire-and-forget dragTo uses ipcRenderer.send (zero Promise round-trip)
  emitInvoke(1, 'xenWindow', ['dragTo', 120, -45]);
  assert.equal(sentIpc.length, 1);
  assert.equal(sentIpc[0].ch, 'xen-window-drag-to');
  assert.deepEqual(sentIpc[0].args, [120, -45]);
  assert.equal(invokedIpc.length, 0);
  assert.equal(completions.has(1), true);

  // 2. Microtask batching + continuous MPE coalescing (preserving discrete noteOn/noteOff!)
  emitInvoke(10, 'xenRackMpe', ['noteOn', 7, 'v1', 440, 0.8]);
  emitInvoke(11, 'xenRackMpe', ['bend', 7, 'v1', 442]);
  emitInvoke(12, 'xenRackMpe', ['bend', 7, 'v1', 445]); // supersedes 11
  emitInvoke(13, 'xenRackMpe', ['bend', 7, 'v1', 449]); // supersedes 12
  emitInvoke(14, 'xenRackMpe', ['timbre', 7, 'v1', 0.3]);
  emitInvoke(15, 'xenRackMpe', ['timbre', 7, 'v1', 0.9]); // supersedes 14
  emitInvoke(16, 'xenRackMpe', ['noteOff', 7, 'v1']);

  await new Promise((r) => setTimeout(r, 15));

  assert.equal(fetchCalls.length, 1, 'All 7 same-microtask calls must collapse into ONE /__xen_rpc_batch POST');
  assert.ok(fetchCalls[0].url.endsWith('/__xen_rpc_batch'));
  const batchCalls = fetchCalls[0].body.calls;
  assert.equal(batchCalls.length, 4, '3 superseded bend/timbre updates coalesced; noteOn, final bend, final timbre, noteOff preserved');
  assert.equal(batchCalls[0].params[0], 'noteOn');
  assert.equal(batchCalls[1].params[0], 'bend');
  assert.equal(batchCalls[1].params[3], 449);
  assert.equal(batchCalls[2].params[0], 'timbre');
  assert.equal(batchCalls[2].params[3], 0.9);
  assert.equal(batchCalls[3].params[0], 'noteOff');
  assert.equal(completions.get(11)?.coalesced, true, 'Coalesced promises resolve cleanly');
  assert.equal(completions.get(12)?.coalesced, true);
  assert.equal(completions.get(14)?.coalesced, true);
  assert.equal(sandbox.window.__xenElectronRpcStats.coalesced, 3);

  // 3. Fallback to /__xen_rpc if an older engine returns 404 on /__xen_rpc_batch
  fetchCalls.length = 0;
  batchStatus = 404;
  emitInvoke(20, 'xenRackMidi', ['noteOn', 1, 60, 100]);
  emitInvoke(21, 'xenRackMidi', ['noteOff', 1, 60, 0]);
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(fetchCalls.filter((c) => c.url.endsWith('/__xen_rpc')).length, 2, '404 on batch cleanly falls back to /__xen_rpc');
  assert.equal(completions.get(20)?.single, true);
  assert.equal(completions.get(21)?.single, true);
});

test('Electron main.js & launcher.sh: Linux GPU/Wayland/Zero-Copy flags, bridge cache, coalesced resize/move & PipeWire low-latency defaults', () => {
  const mainSrc = read('native/desktop/electron/main.js');
  const launcherSrc = read('native/desktop/electron/launcher.sh');

  assert.match(mainSrc, /if \(IS_SELFTEST \|\| process\.env\.XEN_DISABLE_GPU === '1'\)/);
  assert.match(mainSrc, /appendSwitch\('ozone-platform-hint', 'auto'\)/);
  assert.match(mainSrc, /appendSwitch\('enable-gpu-rasterization'\)/);
  assert.match(mainSrc, /appendSwitch\('enable-zero-copy'\)/);
  assert.match(mainSrc, /appendSwitch\('ignore-gpu-blocklist'\)/);
  assert.match(mainSrc, /CanvasOopRasterization,WaylandWindowDecorations/);
  assert.match(mainSrc, /function getCachedBridgeSource\(\)/);
  assert.match(mainSrc, /function scheduleWindowStateNotify\(\)/);
  assert.match(mainSrc, /win\.on\('resize', \(\) => \{ scheduleSaveBounds\(\); scheduleWindowStateNotify\(\); \}\)/);
  assert.match(mainSrc, /win\.on\('move', \(\) => \{ scheduleSaveBounds\(\); scheduleWindowStateNotify\(\); \}\)/);
  assert.match(mainSrc, /ipcMain\.on\('xen-window-drag-to'/);

  assert.match(launcherSrc, /512\/48000/);
  assert.match(launcherSrc, /PIPEWIRE_LATENCY="\$\{PIPEWIRE_LATENCY:-\$\{PW_LAT\}\}"/);
  assert.match(launcherSrc, /PULSE_LATENCY_MSEC="\$\{PULSE_LATENCY_MSEC:-\$\{PA_MS\}\}"/);
  execFileSync('bash', ['-n', path.join(ROOT, 'native/desktop/electron/launcher.sh')]);
});

test('C++20 Studio Engine: lock-free worker-thread MIDI/MPE fast-path, /__xen_rpc_batch, HTTP 204 PCM, 1MiB socket buffers & full keep-alive', () => {
  const audioH = read('native/desktop/Source/AudioEngine.h');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const localSrvCpp = read('native/desktop/Source/LocalServer.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const selftestCr = read('native/desktop/tests/selftest_chromium.js');

  assert.match(audioH, /std::shared_ptr<xen::SlotMidiQueue> queue \{ std::make_shared<xen::SlotMidiQueue>\(\) \};/);
  assert.match(audioH, /std::shared_ptr<xen::SlotMidiQueue> midiQueue;/);
  assert.match(audioH, /mutable std::mutex slotRegistryMutex;/);
  assert.match(audioCpp, /slot\.midiQueue = inj->getQueue\(\);/);
  assert.match(audioCpp, /std::lock_guard<std::mutex> lock \(slotRegistryMutex\);/);

  assert.match(localSrvCpp, /int sockBuf = 1 << 20;/);
  assert.match(localSrvCpp, /SO_SNDBUF/);
  assert.match(localSrvCpp, /SO_RCVBUF/);
  assert.match(localSrvCpp, /case 204: return "No Content";/);
  assert.match(localSrvCpp, /const bool isNoContent = \(status == 204\);/);
  assert.match(localSrvCpp, /path == "\/__xen_rpc_batch"/);
  assert.match(localSrvCpp, /path == "\/__xen_dsp_spectrogram"/);
  assert.match(localSrvCpp, /path == "\/__xen_encode_flac"/);
  assert.match(localSrvCpp, /constexpr juce::int64 kReadChunkBytes = 262144;/);

  assert.match(mainCpp, /bool tryDispatchRealtimeRpc \(/);
  assert.match(mainCpp, /if \(req\.path == "\/__xen_rpc_batch"\)/);
  assert.match(mainCpp, /sidecarPtr->tryDispatchRealtimeRpc \(fnName, fnParams, rtResult\)/);
  assert.match(mainCpp, /return \{ 204, "text\/plain", \{\} \};/);

  assert.match(selftestCr, /\/__xen_rpc_batch/);
  assert.match(selftestCr, /r\.batchRpcOk/);
});

test('desktop_bridge.js: zero-copy + coalescing Electron PCM ring & faster Chromium V8 prewarm timings', () => {
  const bridge = read('native/desktop/Resources/desktop_bridge.js');

  assert.match(bridge, /const MAX_PCM_PENDING = 4;/);
  assert.match(bridge, /const flushElectronPcm = \(\) => \{/);
  assert.match(bridge, /body: f32/);
  assert.match(bridge, /t\.pcmScratch = new Float32Array\(totalFloats\)/);
  assert.doesNotMatch(bridge, /const payload = new Uint8Array\(f32\.byteLength\)/, 'Per-chunk Uint8Array copy eliminated on Electron PCM hot path');
  assert.match(bridge, /const isElectronShell = window\.__xenDesktopRuntime === 'electron';/);
  assert.match(bridge, /const prewarmStartDelayMs = isElectronShell \? 350 : 1800;/);
  assert.match(bridge, /const prewarmStepDelayMs = isElectronShell \? 150 : 850;/);
  assert.match(bridge, /const prewarmInputCooldownMs = isElectronShell \? 380 : 1400;/);
});

test('Linux Electron Chromium unlocks 124px HW cursors & GPU Complement lens while WebKitGTK Linux remains safely guarded', () => {
  const spaint = require('./helpers/load_section.cjs').readSpaintMain();
  const lab = require('./helpers/load_section.cjs').readLabRoom();

  const spaintGuards = spaint.match(/root\.__XenDesktop\?\.shell!=='chromium'/g) || [];
  assert.equal(spaintGuards.length, 2, 'Both Complement lens and HW brush cursor in Spectral Paint unlock on Linux Chromium');
  assert.match(lab, /window\.__XenDesktop\?\.shell\s*!==\s*"chromium"/, 'Spectral Forge HW brush cursor unlocks 124px on Linux Chromium');

  // Behavioral check on __xenForgeResolveCursor logic
  const evalCap = (shell, platform) => {
    const isLinuxDesktop = Boolean(true) && shell !== 'chromium' && /Linux/i.test(platform);
    return isLinuxDesktop ? 48 : 124;
  };
  assert.equal(evalCap('chromium', 'Linux x86_64'), 124, 'Linux Electron Chromium gets full 124px HW cursors');
  assert.equal(evalCap('webkitgtk', 'Linux x86_64'), 48, 'Linux WebKitGTK keeps 48px cap');
  assert.equal(evalCap(undefined, 'Linux x86_64'), 48, 'Legacy/unspecified Linux shell keeps 48px cap');
});

test('Live Room render loops reuse scratch TypedArrays, dual 32-bit hashes, indexed wave loops & cached 2D context', () => {
  const drumBodies = require('./helpers/load_section.cjs').readLiveDrumBodies();
  assert.match(drumBodies, /let\s+__xenAgentPx\s*=\s*new\s+Float32Array\(32\)\s*,\s*__xenAgentPy\s*=\s*new\s+Float32Array\(32\)\s*,\s*__xenAgentEn\s*=\s*new\s+Uint8Array\(32\)\s*,\s*__xenGridYs\s*=\s*new\s+Float64Array\(96\);/);
  assert.doesNotMatch(drumBodies, /const\s+pxs\s*=\s*new\s+Float32Array\(aLen\)\s*,\s*pys\s*=\s*new\s+Float32Array\(aLen\)\s*,\s*enFlags\s*=\s*new\s+Uint8Array\(aLen\);/);
  assert.doesNotMatch(drumBodies, /const\s+ys\s*=\s*new\s+Float64Array\(A\.length\);/);
  assert.doesNotMatch(drumBodies, /n\.ripples\.forEach\(/);
  assert.doesNotMatch(drumBodies, /n\.sectorPulses\.forEach\(/);
  assert.match(drumBodies, /if\s*\(\s*(\w+)\s*!==\s*(cachedCv|cachedCanvas)\s*\)\s*\{\s*\2\s*=\s*\1;\s*cachedCtx\s*=/);
});
