'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

test('preload.js isolates realtime MIDI/MPE RPCs from slow control RPCs (no head-of-line blocking)', async () => {
  const preloadSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/electron/preload.js'), 'utf8');
  const fetchCalls = [];
  let releaseSlowControl = null;

  const mockFetch = (url, init) => {
    const body = JSON.parse(String(init.body || '{}'));
    const isBatch = String(url).includes('/__xen_rpc_batch');
    const calls = isBatch
      ? (Array.isArray(body.calls) ? body.calls : [])
      : (body && body.name ? [{ name: body.name, params: body.params || [] }] : []);
    fetchCalls.push({ url, isBatch, names: calls.map((c) => c.name), calls });
    if (calls.some((c) => c.name === 'xenPluginScan')) {
      return new Promise((resolve) => {
        releaseSlowControl = () => resolve({
          ok: true,
          json: async () => isBatch
            ? { ok: true, results: calls.map(() => ({ ok: true, result: ['PluginA'] })) }
            : { ok: true, result: ['PluginA'] },
        });
      });
    }
    return Promise.resolve({
      ok: true,
      json: async () => isBatch
        ? { ok: true, results: calls.map(() => ({ ok: true, result: true })) }
        : { ok: true, result: true },
    });
  };

  const ipcMock = {
    sendSync(ch) {
      if (ch === 'xen-bootstrap-sync') {
        return {
          token: 'tok-test',
          rootUrl: 'http://127.0.0.1:4242',
          runtime: 'electron',
          edition: { kind: 'desktop', label: 'Desktop App', shortLabel: 'Desktop', managedUpdates: false },
          webAudio: { frames: 512, activeLatencySec: 0.15 },
          bridgeSource: '',
        };
      }
      return null;
    },
    on() {},
    invoke: async () => ({ ok: true }),
  };

  const win = {
    location: { origin: 'http://127.0.0.1:4242', protocol: 'http:' },
    fetch: mockFetch,
    queueMicrotask,
    setTimeout,
    clearTimeout,
  };
  win.window = win;

  const sandbox = {
    window: win,
    globalThis: win,
    fetch: mockFetch,
    queueMicrotask,
    setTimeout,
    clearTimeout,
    require(id) {
      if (id === 'electron') return { ipcRenderer: ipcMock };
      throw new Error('Unexpected require: ' + id);
    },
  };
  vm.runInNewContext(preloadSrc, sandbox);

  const backend = win.__JUCE__.backend;
  const completed = new Map();
  backend.addEventListener('__juce__complete', (ev) => {
    completed.set(ev.promiseId, ev.result);
  });

  // 1. Trigger a slow control RPC in the control lane
  backend.emitEvent('__juce__invoke', { name: 'xenPluginScan', params: ['VST3'], resultId: 1 });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(typeof releaseSlowControl, 'function', 'slow control RPC should be in flight');

  // 2. While control RPC is blocked, fire live MPE + MIDI notes in the realtime lane
  backend.emitEvent('__juce__invoke', { name: 'xenRackMpe', params: ['noteOn', 1, 'v1', 440, 0.9, 48], resultId: 2 });
  backend.emitEvent('__juce__invoke', { name: 'xenRackMidi', params: ['noteOn', 1, 60, 100], resultId: 3 });

  await new Promise((r) => setTimeout(r, 20));
  assert.equal(completed.has(2), true, 'xenRackMpe must complete while slow control RPC is blocked');
  assert.equal(completed.has(3), true, 'xenRackMidi must complete while slow control RPC is blocked');
  assert.equal(completed.has(1), false, 'slow control RPC should still be pending');

  // Realtime fetch batch must contain ONLY realtime RPCs so C++ stays on the lock-free fast path
  const rtBatch = fetchCalls.find((f) => f.names.includes('xenRackMpe'));
  assert.ok(rtBatch, 'realtime batch was dispatched');
  assert.equal(rtBatch.names.every((n) => n === 'xenRackMpe' || n === 'xenRackMidi'), true);
  assert.ok(win.__xenElectronRpcStats.realtimeBatches >= 1);

  releaseSlowControl();
  await new Promise((r) => setTimeout(r, 15));
  assert.deepEqual(completed.get(1), ['PluginA']);
});

test('desktop_bridge.js handles xenMidiPortsChanged hot-plug events and recycles queued PCM buffers on route off', async () => {
  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');

  const listeners = new Map();
  const mockBackend = {
    addEventListener(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
    },
    emitEvent(name, payload) {
      if (name === '__juce__invoke' && payload.name === 'xenMidiPorts') {
        const res = {
          inputs: [{ id: 'in-1', name: 'Keyboard A' }],
          outputs: [{ id: 'xen-native-rack', name: 'XenSonar Native Rack' }],
        };
        for (const fn of listeners.get('__juce__complete') || []) {
          fn({ promiseId: payload.resultId, result: res });
        }
      }
    },
  };

  class MockEventTarget extends EventTarget {}
  class MockAudioNode {}
  MockAudioNode.prototype.connect = function () {};
  MockAudioNode.prototype.disconnect = function () {};

  const win = {
    __JUCE__: { backend: mockBackend, postMessage() {} },
    __xenDesktopRuntime: 'electron',
    __xenDesktopToken: 'tok',
    location: { href: 'http://127.0.0.1:4242/', origin: 'http://127.0.0.1:4242' },
    addEventListener() {},
    removeEventListener() {},
    localStorage: { getItem: () => null, setItem() {} },
    navigator: { userAgent: 'Linux', platform: 'Linux x86_64' },
    document: {
      head: null,
      documentElement: null,
      addEventListener() {},
      getElementById: () => null,
      createElement: () => ({}),
    },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    Blob,
    Event,
    EventTarget: MockEventTarget,
    AudioNode: MockAudioNode,
    Uint8Array,
    Float32Array,
    Map,
    Set,
    WeakMap,
    WeakRef,
    FinalizationRegistry,
    Promise,
    console,
    setTimeout,
    clearTimeout,
  };
  win.window = win;

  vm.runInNewContext(bridgeSrc, {
    ...win,
    globalThis: win,
  });

  const access = await win.navigator.requestMIDIAccess();
  assert.equal(access.inputs.size, 1);
  assert.equal(access.inputs.get('in-1').name, 'Keyboard A');

  const events = [];
  access.onstatechange = (ev) => {
    events.push({ id: ev.port.id, name: ev.port.name, type: ev.port.type, state: ev.port.state });
  };

  // Hot-plug Keyboard B and unplug Keyboard A
  for (const fn of listeners.get('xenMidiPortsChanged') || []) {
    fn({
      inputs: [{ id: 'in-2', name: 'Lumatone USB' }],
      outputs: [{ id: 'xen-native-rack', name: 'XenSonar Native Rack' }],
    });
  }

  assert.equal(access.inputs.has('in-1'), false);
  assert.equal(access.inputs.has('in-2'), true);
  assert.equal(access.inputs.get('in-2').name, 'Lumatone USB');
  assert.deepEqual(events, [
    { id: 'in-1', name: 'Keyboard A', type: 'input', state: 'disconnected' },
    { id: 'in-2', name: 'Lumatone USB', type: 'input', state: 'connected' },
  ]);

  // Verify applyRoute recycles queued PCM buffers instead of leaking them
  assert.match(bridgeSrc, /t\.recycle = recycle;/);
  assert.match(bridgeSrc, /const queued = t\.pcmPending\.splice\(0\);[\s\S]*t\.recycle\(queued\[i\]\)/);
});

test('Electron main.js enforces strict renderer permission allowlist and atomic buffer/folder persistence', () => {
  const mainSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/electron/main.js'), 'utf8');

  // Extract isAllowedRendererPermission helper and verify allow/deny policy
  const fnMatch = mainSrc.match(/const ALLOWED_RENDERER_PERMISSIONS = new Set\([\s\S]*?\);\s*function isAllowedRendererPermission\([\s\S]*?\n\}/);
  assert.ok(fnMatch, 'main.js must define ALLOWED_RENDERER_PERMISSIONS and isAllowedRendererPermission');
  const ctx = {};
  vm.runInNewContext(fnMatch[0], ctx);
  const check = ctx.isAllowedRendererPermission;

  // Allowed audio/storage/MIDI studio permissions
  assert.equal(check('persistent-storage'), true);
  assert.equal(check('audioCapture'), true);
  assert.equal(check('media', { mediaTypes: ['audio'] }), true);
  assert.equal(check('midi'), true);
  assert.equal(check('midiSysex'), true);
  assert.equal(check('clipboard-sanitized-write'), true);
  assert.equal(check('fullscreen'), true);
  assert.equal(check('pointerLock'), true);

  // Denied dangerous / unneeded browser permissions
  assert.equal(check('media', { mediaTypes: ['video'] }), false);
  assert.equal(check('media', { mediaTypes: ['audio', 'video'] }), false);
  assert.equal(check('camera'), false);
  assert.equal(check('geolocation'), false);
  assert.equal(check('notifications'), false);
  assert.equal(check('usb'), false);
  assert.equal(check('hid'), false);
  assert.equal(check('serial'), false);
  assert.equal(check('unknown-future-perm'), false);

  // Verify folder-switch manifest reset & atomic saveBufferFrames
  assert.match(mainSrc, /libraryVault\.resetManifestForFolderSwitch\(/);
  assert.match(mainSrc, /\$\{audioBufferFile\}\.\$\{process\.pid\}\.tmp/);
});

test('CMakeLists.txt isolates XenSonarGstSink from XenSonarWeb and Main.cpp hardens MIDI/PCM', () => {
  const cmake = fs.readFileSync(path.join(ROOT, 'native/desktop/CMakeLists.txt'), 'utf8');
  const webAudioOut = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/WebAudioOutput.cpp'), 'utf8');
  const mainCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/Main.cpp'), 'utf8');

  assert.match(cmake, /juce_add_binary_data\(XenSonarGstSink/);
  assert.doesNotMatch(cmake, /XEN_EXTRA_BINARY_DATA/);
  assert.match(cmake, /target_link_libraries\(XenSonarDesktop PRIVATE XenSonarGstSink\)/);
  assert.doesNotMatch(cmake, /target_link_libraries\(XenSonarEngine[\s\S]*XenSonarGstSink/);
  assert.match(webAudioOut, /#include "GstSinkBinaryData\.h"/);
  assert.match(webAudioOut, /XenGstData::libgstxensonarsink_so/);

  assert.match(mainCpp, /#include <set>/);
  assert.match(mainCpp, /xenMidiPortsChanged/);
  assert.match(mainCpp, /refreshMidiDevices\s*\(\s*true\s*\)/);
  assert.match(mainCpp, /\(bodyBytes\s*%\s*kFrameBytes\)\s*!=\s*0/);
});

test('Linux launcher, postinst, Snap verification/cleanup, and server.js hardening pass syntax and contract checks', () => {
  const launcherPath = path.join(ROOT, 'native/desktop/electron/launcher.sh');
  const postinstPath = path.join(ROOT, 'native/desktop/packaging/linux/postinst');
  const verifySrcPath = path.join(ROOT, 'native/desktop/packaging/snap/verify-desktop-source.sh');
  const snapYamlPath = path.join(ROOT, 'snap/snapcraft.yaml');
  const serverPath = path.join(ROOT, 'server.js');

  // Shell syntax checks
  execFileSync('bash', ['-n', launcherPath]);
  execFileSync('sh', ['-n', postinstPath]);
  execFileSync('bash', ['-n', verifySrcPath]);

  const launcher = fs.readFileSync(launcherPath, 'utf8');
  const postinst = fs.readFileSync(postinstPath, 'utf8');
  const verifySrc = fs.readFileSync(verifySrcPath, 'utf8');
  const snapYaml = fs.readFileSync(snapYamlPath, 'utf8');
  const serverJs = fs.readFileSync(serverPath, 'utf8');

  // launcher.sh skips ldd inside Snap, handles SIGINT/SIGTERM cleanly, and restores web/engine/meta on shell rollback
  assert.match(launcher, /\[\s*-z\s*"\$\{SNAP:-\}"\s*\]\s*&&\s*command -v ldd/);
  assert.match(launcher, /is_crash_exit\(\)/);
  assert.match(launcher, /130.*143/);
  assert.match(launcher, /\$\{backup\}\/res\/web/);
  assert.match(launcher, /\$\{backup\}\/res\/engine\/XenSonar-Engine/);

  // postinst avoids hardcoded user:user group, guards symlinks, and uses flock
  assert.doesNotMatch(postinst, /chown -R "\$TARGET_USER:\$TARGET_USER"/);
  assert.match(postinst, /chown -R "\$TARGET_USER:"/);
  assert.match(postinst, /\[\s*!\s*-L\s*"\$LOCAL_ENTRY"\s*\]/);
  assert.match(postinst, /\[\s*!\s*-L\s*"\$LOCAL_APP"\s*\]/);
  assert.match(postinst, /flock -w 5/);

  // verify-desktop-source.sh has Node fallback when jq is absent
  assert.match(verifySrc, /elif command -v node/);

  // snapcraft.yaml prunes empty directories and checks broken symlinks
  assert.match(snapYaml, /find "\$CRAFT_PRIME" -type d -empty -delete/);
  assert.match(snapYaml, /find "\$CRAFT_PRIME\/opt\/xensonar" -xtype l/);

  // server.js returns 404 for missing static assets instead of HTTP 200 index.html
  assert.match(serverJs, /STATIC_ASSET_EXT_RE/);
  assert.match(serverJs, /res\.status\(404\)\.end\(\)/);
});
