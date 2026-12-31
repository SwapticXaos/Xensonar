'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function runDesktopBridgeSandbox(opts = {}) {
  const invoked = [];
  const emitted = [];
  const backendListeners = new Map();
  const docListeners = [];
  const fetchCalls = [];
  let clipboardStore = '';

  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }
  class FakeAudioDestinationNode { constructor(ctx) { this.context = ctx; } }
  const nativeConnectCalls = [];
  class FakeAudioNode {
    constructor(ctx) { this.context = ctx; }
    connect(dest) { nativeConnectCalls.push({ src: this, dest }); return dest; }
    disconnect(dest) { return dest; }
  }
  class FakeAnchor {
    constructor(attrs = {}) { this._attrs = { ...attrs }; this.href = attrs.href || ''; this.target = attrs.target || ''; }
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
    getAttribute(k) { return this._attrs[k] ?? null; }
    click() { this._nativeClicked = true; }
  }

  const backend = {
    addEventListener(ev, fn) {
      if (!backendListeners.has(ev)) backendListeners.set(ev, new Set());
      backendListeners.get(ev).add(fn);
    },
    emitEvent(ev, payload) {
      emitted.push({ ev, payload });
      if (ev === '__juce__invoke') {
        invoked.push(payload);
        let result = true;
        if (payload.name === 'xenClipboardWrite') { clipboardStore = String(payload.params[0] ?? ''); result = true; }
        else if (payload.name === 'xenClipboardRead') { result = clipboardStore; }
        else if (payload.name === 'xenOpenExternal') { result = true; }
        else if (payload.name === 'xenWindow') { result = { fullscreen: payload.params[0] === 'enterFullscreen', resizable: payload.params[0] !== 'enterFullscreen' }; }
        else if (payload.name === 'xenMidiPorts') { result = { inputs: [], outputs: [{ id: 'xen-native-rack', name: 'XenSonar Native Rack' }] }; }
        for (const fn of backendListeners.get('__juce__complete') || []) {
          fn({ promiseId: payload.resultId, result });
        }
      }
    }
  };

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    URL,
    Blob,
    File,
    DOMException,
    Uint8Array,
    Float32Array,
    EventTarget: FakeEventTarget,
    Event: class FakeEvent { constructor(type) { this.type = type; } },
    AudioNode: FakeAudioNode,
    AudioDestinationNode: FakeAudioDestinationNode,
    HTMLAnchorElement: FakeAnchor,
    location: { href: 'http://127.0.0.1:47613/', origin: 'http://127.0.0.1:47613', reload() {} },
    localStorage: { _m: new Map(), getItem(k) { return this._m.get(k) ?? null; }, setItem(k, v) { this._m.set(k, String(v)); } },
    performance: { now: () => 0 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    navigator: {},
    document: {
      documentElement: { appendChild() {} },
      head: { appendChild() {} },
      getElementById: () => null,
      createElement: () => ({ style: {} }),
      addEventListener(t, fn, cap) { docListeners.push({ t, fn, cap }); }
    },
    fetch: async (url, init = {}) => {
      fetchCalls.push({ url, init });
      if (String(url).startsWith('blob:')) {
        return { ok: true, blob: async () => new Blob([new Uint8Array([1, 2, 3, 4])]) };
      }
      if (opts.cancelSave) {
        return { ok: true, json: async () => ({ ok: false, cancelled: true, name: '' }) };
      }
      const nameParam = new URL(url, 'http://127.0.0.1:47613').searchParams.get('name') || 'out.bin';
      const bytes = init.body ? (await init.body.arrayBuffer()).byteLength : 0;
      return { ok: true, json: async () => ({ ok: true, cancelled: false, name: 'saved-' + nameParam, bytes }) };
    },
    __xenDesktopToken: 'deadbeef0123456789abcdef01234567',
    __JUCE__: { backend, postMessage: (m) => m },
    addEventListener() {},
    removeEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.URL.createObjectURL = () => 'blob:http://127.0.0.1:47613/tap-id';
  sandbox.open = () => 'native-open-used';

  const code = read('native/desktop/Resources/desktop_bridge.js');
  vm.runInNewContext(code, sandbox, { filename: 'desktop_bridge.js' });

  return { sandbox, invoked, emitted, backendListeners, docListeners, fetchCalls, nativeConnectCalls, FakeAnchor, FakeAudioNode, FakeAudioDestinationNode };
}

test('desktop_bridge: windowState event, clipboard parity, external links, and <a download> native save', async () => {
  const env = runDesktopBridgeSandbox();
  const D = env.sandbox.__XenDesktop;
  assert.equal(D.isDesktop, true);

  // 1. Live window state sync
  const states = [];
  const off = D.onWindowState((s) => states.push(s));
  for (const fn of env.backendListeners.get('xenWindowState') || []) {
    fn({ fullscreen: false, resizable: true, width: 1400, height: 900 });
  }
  assert.equal(states.length, 1);
  assert.equal(states[0].fullscreen, false);
  assert.equal(states[0].resizable, true);
  off();

  // 2. Native clipboard round-trip
  await env.sandbox.navigator.clipboard.writeText('XenSonar-19EDO');
  const readBack = await env.sandbox.navigator.clipboard.readText();
  assert.equal(readBack, 'XenSonar-19EDO');

  // 3. <a download="take.wav" href="blob:..."> streams to /__xen_save with X-Xen-Token
  const a = new env.FakeAnchor({ download: 'take.wav', href: 'blob:http://127.0.0.1:47613/abc' });
  a.click();
  await new Promise((r) => setTimeout(r, 20));
  const saveCall = env.fetchCalls.find((c) => String(c.url).startsWith('/__xen_save?name=take.wav'));
  assert.ok(saveCall, 'expected POST /__xen_save for blob download');
  assert.equal(saveCall.init.method, 'POST');
  assert.equal(saveCall.init.headers['X-Xen-Token'], env.sandbox.__xenDesktopToken);
  assert.notEqual(a._nativeClicked, true, 'native anchor click should be intercepted for blob download');

  // 4. External links & window.open route to xenOpenExternal
  const clickListener = env.docListeners.find((l) => l.t === 'click');
  assert.ok(clickListener);
  let prevented = false;
  const extAnchor = new env.FakeAnchor({ href: 'https://github.com/example/xensonar', target: '_blank' });
  extAnchor.closest = () => extAnchor;
  clickListener.fn({ target: extAnchor, preventDefault() { prevented = true; }, stopPropagation() {} });
  assert.equal(prevented, true);
  assert.ok(env.invoked.some((i) => i.name === 'xenOpenExternal' && i.params[0] === 'https://github.com/example/xensonar'));

  const openRes = env.sandbox.open('https://example.org/docs');
  assert.equal(openRes, null);
  assert.ok(env.invoked.some((i) => i.name === 'xenOpenExternal' && i.params[0] === 'https://example.org/docs'));
});

test('desktop_bridge: showSaveFilePicker polyfill supports Package Station write + getFile verification and AbortError on cancel', async () => {
  const env = runDesktopBridgeSandbox();
  assert.equal(typeof env.sandbox.showSaveFilePicker, 'function');

  const handle = await env.sandbox.showSaveFilePicker({ suggestedName: 'studio.xenpack' });
  const w = await handle.createWritable();
  await w.write(new Uint8Array([10, 20, 30]));
  await w.write({ type: 'write', data: new Uint8Array([40, 50]) });
  await w.close();
  assert.equal(handle.name, 'saved-studio.xenpack');
  const file = await handle.getFile();
  assert.equal(file.name, 'saved-studio.xenpack');
  const buf = new Uint8Array(await file.arrayBuffer());
  assert.deepEqual([...buf], [10, 20, 30, 40, 50]);

  const cancelEnv = runDesktopBridgeSandbox({ cancelSave: true });
  const h2 = await cancelEnv.sandbox.showSaveFilePicker({ suggestedName: 'cancel.xenpack' });
  const w2 = await h2.createWritable();
  await w2.write(new Uint8Array([1, 2]));
  await assert.rejects(() => w2.close(), (err) => err && err.name === 'AbortError');
});

test('desktop_bridge: skips xen-desktop-tap for hidden __xenSkipDesktopTap bridge contexts', () => {
  const env = runDesktopBridgeSandbox();
  const skipCtx = {
    __xenSkipDesktopTap: true,
    sampleRate: 48000,
    currentTime: 0,
    createGain() { throw new Error('should not tap hidden bridge context'); },
    audioWorklet: { addModule() { throw new Error('should not load tap worklet'); } }
  };
  const dest = new env.FakeAudioDestinationNode(skipCtx);
  skipCtx.destination = dest;
  const node = new env.FakeAudioNode(skipCtx);
  node.connect(dest);
  assert.equal(env.nativeConnectCalls.length, 1);
  assert.equal(env.nativeConnectCalls[0].dest, dest);
});

test('native_audio_transport: uses raw binary POST /__xen_buffer for large buffers and falls back to IPC on 409', () => {
  const emitted = [];
  const xhrRequests = [];
  let xhrStatus = 200;

  class FakeXHR {
    open(method, url, asyncFlag) { this.method = method; this.url = url; this.async = asyncFlag; this.headers = {}; }
    setRequestHeader(k, v) { this.headers[k] = v; }
    send(body) { this.status = xhrStatus; xhrRequests.push({ method: this.method, url: this.url, async: this.async, headers: this.headers, byteLength: body.byteLength }); }
  }

  const sandbox = {
    Math, Date, Float32Array, Uint8Array, setTimeout, clearTimeout,
    encodeURIComponent,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    XMLHttpRequest: FakeXHR,
    localStorage: { getItem: () => '1' },
    __xenNativeAudioInfo: { sampleRate: 48000, force: true, worklets: true },
    __xenDesktopToken: 'tok123',
    __JUCE__: { backend: { addEventListener() {}, emitEvent(ev, msg) { emitted.push({ ev, msg }); } } }
  };
  sandbox.window = sandbox;

  vm.runInNewContext(read('native/desktop/Resources/native_audio_transport.js'), sandbox, { filename: 'native_audio_transport.js' });
  const tr = sandbox.__xenNativeAudioTransport;
  assert.ok(tr);

  // Small buffer -> Base64 IPC
  tr.upload(1, 10, 48000, 1024, [new Float32Array(1024), new Float32Array(1024)]);
  assert.equal(xhrRequests.length, 0);
  assert.equal(emitted.filter((e) => e.msg.t === 'upload').length, 1);

  // Large stereo buffer (100000 frames = 200000 floats > 65536) -> binary POST /__xen_buffer
  const bigL = new Float32Array(100000);
  const bigR = new Float32Array(100000);
  tr.upload(1, 11, 48000, 100000, [bigL, bigR]);
  assert.equal(xhrRequests.length, 1);
  assert.equal(xhrRequests[0].method, 'POST');
  assert.equal(xhrRequests[0].async, false);
  assert.equal(xhrRequests[0].headers['X-Xen-Token'], 'tok123');
  assert.equal(xhrRequests[0].byteLength, 200000 * 4);
  assert.match(xhrRequests[0].url, /^\/__xen_buffer\?.*len=100000&ch=2/);

  // 409 fallback -> falls back cleanly to IPC upload
  xhrStatus = 409;
  tr.upload(1, 12, 48000, 100000, [bigL, bigR]);
  assert.equal(xhrRequests.length, 2);
  assert.equal(emitted.filter((e) => e.msg.t === 'upload').length, 2);
});

test('C++ shell and JS UI contracts enforce Linux fullscreen-to-resizable-window restore and cleanup', () => {
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const serverCpp = read('native/desktop/Source/LocalServer.cpp');
  const shimJs = read('native/desktop/Resources/native_audio_shim.js');
  const uiJs = require('./helpers/load_section.cjs').readTimingAndAdmission();
  const selftestJs = read('native/desktop/tests/selftest_basic.js');

  // Fullscreen -> resizable window (Linux X11 / Mutter / KWin)
  assert.match(mainCpp, /getBorderThickness\(\) const override/);
  assert.match(mainCpp, /fullscreenActive \? juce::BorderSize<int> \(0\) : juce::BorderSize<int> \(6\)/);
  assert.match(mainCpp, /setKioskModeComponent \(nullptr, false\)/);
  assert.match(mainCpp, /setFullScreen \(false\)/);
  assert.match(mainCpp, /for \(const int delayMs : \{ 60, 180, 360 \}\)/);
  assert.match(mainCpp, /Timer::callAfterDelay \(delayMs,/);
  assert.match(mainCpp, /windowW/);

  // Authenticated POST endpoints + cross-mount file copy
  assert.match(serverCpp, /x-xen-token/);
  assert.match(serverCpp, /\/__xen_save/);
  assert.match(serverCpp, /\/__xen_buffer/);
  assert.match(shellCpp, /tempFile\.copyFileTo \(target\)/);
  assert.match(shellCpp, /xenOpenExternal/);
  assert.match(shellCpp, /xenClipboardWrite/);
  assert.match(shellCpp, /xenWindowState/);

  // The recorder lifecycle test in desktop_bridge_p10.test.cjs checks the
  // actual removal of both wake listeners.
  assert.match(shimJs, /rc\.__xenSkipDesktopTap = true/);

  // Header controls: F11 + dblclick + live state sync
  assert.match(uiJs, /D\.onWindowState\?\.\(apply\)/);
  assert.match(uiJs, /ev\.key\s*===\s*"F11"/);
  assert.match(uiJs, /addEventListener\(\s*"dblclick"\s*,\s*dbl\s*\)/);

  // CI self-test verifies fullscreen round-trip & native save
  assert.match(selftestJs, /window\('enterFullscreen'\)/);
  assert.match(selftestJs, /window\('leaveFullscreen'\)/);
  assert.match(selftestJs, /saveFile\('selftest\.wav'/);

  // Linux WebKitGTK patches: GPU drawing (DESKTOP-GFX-01) + Web Audio autoplay (DESKTOP-AUTOPLAY-01)
  const patchCmake = read('native/desktop/cmake/patch_juce_webview.cmake');
  assert.match(patchCmake, /XEN_WEBVIEW_GPU/);
  assert.match(patchCmake, /XEN_WEBVIEW_AUTOPLAY/);
  assert.match(patchCmake, /webkit_settings_set_media_playback_requires_user_gesture/);
  assert.match(patchCmake, /webkit_website_policies_new_with_policies/);
});

test('native worklet binary blob sideband: /__xen_blob offloads large port payloads and __xenTakeBlob restores TypedArrays zero-copy', () => {
  const xhrRequests = [];
  let xhrStatus = 200;
  class FakeXHR {
    open(method, url, asyncFlag) { this.method = method; this.url = url; this.async = asyncFlag; this.headers = {}; }
    setRequestHeader(k, v) { this.headers[k] = v; }
    send(body) { this.status = xhrStatus; xhrRequests.push({ method: this.method, url: this.url, async: this.async, headers: this.headers, bytes: new Uint8Array(body) }); }
  }
  const sandbox = {
    Math, Date, Float32Array, Uint8Array, setTimeout, clearTimeout,
    encodeURIComponent,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    XMLHttpRequest: FakeXHR,
    localStorage: { getItem: () => '1' },
    __xenNativeAudioInfo: { sampleRate: 48000, force: true, worklets: true },
    __xenDesktopToken: 'tok-blob',
    __JUCE__: { backend: { addEventListener() {}, emitEvent() {} } }
  };
  sandbox.window = sandbox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_transport.js'), sandbox, { filename: 'native_audio_transport.js' });
  const tr = sandbox.__xenNativeAudioTransport;
  assert.equal(typeof tr.uploadBlob, 'function');

  // Upload a 64KB Float32Array via /__xen_blob
  const pcm = new Float32Array(16384);
  pcm[0] = 0.25; pcm[16383] = -0.75;
  const u8 = new Uint8Array(pcm.buffer);
  assert.equal(tr.uploadBlob(1, 7, u8), true);
  assert.equal(xhrRequests.length, 1);
  assert.match(xhrRequests[0].url, /^\/__xen_blob\?.*c=1&bid=7$/);
  assert.equal(xhrRequests[0].headers['X-Xen-Token'], 'tok-blob');
  assert.equal(xhrRequests[0].bytes.byteLength, 65536);

  // Verify xg_jsc_prelude decodes {ref: 7} via __xenTakeBlob into an identical Float32Array
  const blobStore = new Map([[7, xhrRequests[0].bytes]]);
  let delivered = null;
  const jscBox = {
    Float32Array, Float64Array, Uint8Array, Int32Array, ArrayBuffer, DataView, Map, Set, Date, JSON, Math, Object, Array, Number, String, Error, TypeError,
    __xenState: new Float64Array([0, 48000]),
    __xenPost() {},
    __xenLog() {},
    __xenTakeBlob: (id) => { const b = blobStore.get(id); blobStore.delete(id); return b || new Uint8Array(0); }
  };
  jscBox.globalThis = jscBox;
  vm.runInNewContext(read('native/graph/xg_jsc_prelude.js'), jscBox, { filename: 'xg_jsc_prelude.js' });
  assert.equal(jscBox.__xenTakeBlob, undefined, '__xenTakeBlob must be removed from global scope');
  vm.runInNewContext(`
    class P extends AudioWorkletProcessor {
      constructor() { super(); this.port.onmessage = (e) => { globalThis.__got = e.data; }; }
      process() { return true; }
    }
    registerProcessor('blob-test', P);
  `, jscBox);
  const proc = jscBox.__xenConstruct(1, 'blob-test', '{}');
  jscBox.__xenMessage(proc, JSON.stringify({ type: 'pcm-hold-install', left: { '\u0001t': 'Float32Array', ref: 7 } }));
  delivered = jscBox.__got;
  assert.ok(delivered && delivered.left instanceof Float32Array);
  assert.equal(delivered.left.length, 16384);
  assert.equal(delivered.left[0], 0.25);
  assert.equal(delivered.left[16383], -0.75);

  // 409 fallback returns false so enc() falls back cleanly to Base64
  xhrStatus = 409;
  assert.equal(tr.uploadBlob(1, 8, u8), false);

  // C++ zero-copy & Op::Stamp contracts
  const jscCpp = read('native/graph/xg_jsc.cpp');
  const engCpp = read('native/graph/xg_engine.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  assert.match(jscCpp, /nativeTakeBlob/);
  assert.match(jscCpp, /JSObjectMakeTypedArrayWithBytesNoCopy[\s\S]*freeByteArray/);
  assert.match(engCpp, /hasModule && c\.op == Command::Op::Stamp/);
  assert.match(mainCpp, /req\.path == "\/__xen_blob"/);
});

test('Linux default Native Engine, sanitized KeyboardEvent.timeStamp, visible build badge, and clean Ubuntu upgrade contracts', () => {
  // 1. native_audio_transport respects defaultOn, explicit '0' opt-out, and forceOff
  const runTransport = (info, saved) => {
    const sandbox = {
      Math, Date, Float32Array, Uint8Array, setTimeout, clearTimeout, encodeURIComponent,
      btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
      atob: (s) => Buffer.from(s, 'base64').toString('binary'),
      localStorage: { getItem: () => saved },
      __xenNativeAudioInfo: info,
      __JUCE__: { backend: { addEventListener() {}, emitEvent() {} } }
    };
    sandbox.window = sandbox;
    vm.runInNewContext(read('native/desktop/Resources/native_audio_transport.js'), sandbox, { filename: 'native_audio_transport.js' });
    return !!sandbox.__xenNativeAudioTransport;
  };
  assert.equal(runTransport({ sampleRate: 48000, worklets: true, defaultOn: true }, null), true, 'Linux defaultOn=true activates native engine out of the box');
  assert.equal(runTransport({ sampleRate: 48000, worklets: true, defaultOn: true }, '0'), false, 'explicit saved "0" switches back to Web View');
  assert.equal(runTransport({ sampleRate: 48000, worklets: true, defaultOn: true, forceOff: true }, null), false, 'XEN_DESKTOP_NATIVE_ENGINE=0 forces Web View');
  assert.equal(runTransport({ sampleRate: 48000, worklets: false, defaultOn: true }, null), false, 'requires worklets:true');

  // 2. Sanitized KeyboardEvent.timeStamp (prevents >20ms X11/WebKitGTK event lag from causing late-request drops)
  const wsJs = read('src/rhythm/04_workspace_and_transport.js');
  const wsTs = read('src/ts/live/workspaceAndTransport.ts');
  assert.match(wsJs, /requestedAtMs:\s*__XenTs_workspaceAndTransport\.resolveEventTimestampMs\(\s*event\.timeStamp,\s*performance\.now\(\),\s*20\s*\)/);
  assert.match(wsTs, /Math\.abs\(nowMs - ts\) <= maxSkewMs \? ts : nowMs/);

  // 3. Always-visible build badge in header + versioned OS window title + versioned Linux CI filenames + postinst portable cleanup
  const uiJs = require('./helpers/load_section.cjs').readTimingAndAdmission();
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const postinst = read('native/desktop/packaging/linux/postinst');
  const linuxInt = read('native/desktop/Source/LinuxIntegration.cpp');
  const workflow = read('.github/workflows/desktop.yml');
  assert.match(uiJs, /data-xen-desktop-build-badge/);
  assert.match(mainCpp, /windowTitle << " \(" << buildTag << "\)"/);
  assert.match(postinst, /XenSonar\/app\/XenSonar/);
  assert.match(postinst, /upgraded-from-portable\.txt/);
  assert.match(linuxInt, /Replace old portable XenSonar in menu\?/);
  assert.match(linuxInt, /skip:" \+ currentBuild/);
  assert.match(workflow, /XenSonar-Desktop-\$\{TAG\}-Linux-amd64\.deb/);
  assert.match(workflow, /XenSonar-Desktop-\$\{TAG\}-Linux-x86_64\.tar\.gz/);
});

test('Linux EWMH fullscreen restore, clickable install.sh updater, and versioned download names', () => {
  const { execFileSync } = require('node:child_process');
  const os = require('node:os');

  // 1. Direct X11 EWMH fullscreen & geometry helper contracts (fixes JUCE 9 dead-code bug on GNOME Mutter)
  const lwsCpp = read('native/desktop/Source/LinuxWindowState.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const cmake = read('native/desktop/CMakeLists.txt');
  assert.match(lwsCpp, /_NET_WM_STATE_FULLSCREEN/);
  assert.match(lwsCpp, /_NET_WM_STATE_MAXIMIZED_HORZ/);
  assert.match(lwsCpp, /XMoveResizeWindow/);
  assert.match(lwsCpp, /XGetGeometry/);
  assert.match(mainCpp, /LinuxWindowState::setFullscreen\s*\(/);
  assert.match(mainCpp, /LinuxWindowState::isFullscreen\s*\(/);
  assert.match(mainCpp, /applyNativeWindowedBounds\s*\(/);
  assert.match(cmake, /Source\/LinuxWindowState\.cpp/);

  // 2. Versioned Actions artifact, versioned folder inside .tar.gz, and Download modal asset matcher
  const workflow = read('.github/workflows/desktop.yml');
  const uiJs = require('./helpers/load_section.cjs').readTimingAndAdmission();
  assert.match(workflow, /name:\s*desktop-linux-\$\{\{\s*steps\.pkg\.outputs\.tag\s*\}\}/);
  assert.match(workflow, /FOLDER="XenSonar-\$\{TAG\}"/);
  assert.match(workflow, /install\.sh/);
  assert.match(workflow, /VERSION\.txt/);
  assert.match(uiJs, /match:\s*\/\^XenSonar-Desktop-\.\+-Linux-x86_64\\\.tar\\\.gz\$\//);
  assert.match(uiJs, /match:\s*\/\^XenSonar-Desktop-\.\+-Linux-amd64\\\.deb\$\//);
  assert.match(uiJs, /const\s+pickFile\s*=/);

  // 3. install.sh syntax check + real isolated HOME install & update smoke test
  const installSh = path.join(ROOT, 'native/desktop/packaging/linux/install.sh');
  const st = fs.statSync(installSh);
  assert.ok((st.mode & 0o111) !== 0, 'install.sh must be executable');
  execFileSync('bash', ['-n', installSh], { stdio: 'pipe' });

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-install-test-'));
  try {
    const pkgDir = path.join(tmpRoot, 'XenSonar-0.2.1-20261209.1000');
    const fakeHome = path.join(tmpRoot, 'home');
    fs.mkdirSync(pkgDir, { recursive: true });
    fs.mkdirSync(fakeHome, { recursive: true });
    fs.copyFileSync(installSh, path.join(pkgDir, 'install.sh'));
    fs.chmodSync(path.join(pkgDir, 'install.sh'), 0o755);
    fs.writeFileSync(path.join(pkgDir, 'XenSonar'), '#!/bin/sh\necho ok\n', { mode: 0o755 });
    fs.writeFileSync(path.join(pkgDir, 'xensonar.png'), 'PNGDATA');
    fs.writeFileSync(path.join(pkgDir, 'VERSION.txt'), 'VERSION=0.2.1\nBUILD_ID=20261209.1000\n');

    execFileSync('bash', [path.join(pkgDir, 'install.sh'), '--yes', '--no-launch'], {
      env: { PATH: process.env.PATH, HOME: fakeHome, XDG_DATA_HOME: path.join(fakeHome, '.local/share'), XDG_CONFIG_HOME: path.join(fakeHome, '.config') },
      stdio: 'pipe'
    });
    const appDir = path.join(fakeHome, '.local/share/XenSonar/app');
    const desktopFile = path.join(fakeHome, '.local/share/applications/xensonar.desktop');
    assert.ok(fs.existsSync(path.join(appDir, 'XenSonar')), 'install.sh installs XenSonar binary');
    assert.equal(fs.readFileSync(path.join(appDir, 'version.txt'), 'utf8').trim(), '0.2.1');
    assert.equal(fs.readFileSync(path.join(appDir, 'build.txt'), 'utf8').trim(), '20261209.1000');
    const entry = fs.readFileSync(desktopFile, 'utf8');
    assert.match(entry, /Exec=".*XenSonar\/app\/XenSonar"/);
    assert.match(entry, /StartupWMClass=XenSonar/);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('Linux GPU ALWAYS policy, persistent visible WebKitGTK scrollbars, Room 3 Gate GPU compositing, and Three Minor Worlds Melodic Loop starter presets', () => {
  // 1. WebKitGTK GPU policy ALWAYS (1) + non-overlay scrollbars on Linux
  const patchCmake = read('native/desktop/cmake/patch_juce_webview.cmake');
  const drawingCpp = read('native/desktop/Source/WebViewDrawing.cpp');
  const bridgeJs = read('native/desktop/Resources/desktop_bridge.js');
  assert.match(patchCmake, /== \\"1\\" \? 1 : 2/, 'Linux GPU mode must use WEBKIT_HARDWARE_ACCELERATION_POLICY_ALWAYS (1)');
  assert.match(drawingCpp, /setenv \("GTK_OVERLAY_SCROLLING", "0", 1\)/, 'Linux must force-disable auto-hiding GTK overlay scrollbars (overwrite=1)');
  assert.match(bridgeJs, /::-webkit-scrollbar\{width:11px !important;height:11px !important;/, 'Linux desktop bridge must set explicit high-priority WebKitGTK scrollbar width/height');

  // 2. Room 3 Gate GPU compositor promotion (translate3d + will-change + containment)
  const nodalCss = read('styles/areas/026_nodal-sound-designer-style.css');
  assert.match(nodalCss, /\.nd-gate-door\{[^}]*will-change:transform;contain:layout style paint;backface-visibility:hidden;transform:translate3d\(0,0,0\)/);
  assert.match(nodalCss, /@keyframes nd-gate-left\{0%\{transform:translate3d\(0,0,0\)\}/);
  assert.match(nodalCss, /@keyframes nd-gate-left-in\{from\{transform:translate3d\(-101%,0,0\)\}/);

  // 3. "01 · Three Minor Worlds" starter Material + Root Follow presets (Browser + Desktop) + one-time migration
  const metaBefore = read('src/mix/03_meta_menu__before_v2-session-store.js');
  const dualDonor = read('src/05_dual_donor.js');
  const v2Store = read('src/sessions/v2-session-store.js');
  assert.match(metaBefore, /'xensonar-starter-random-demo-a-v1'/);
  assert.match(metaBefore, /'xensonar-starter-31edo-jazz-v1'/);
  assert.match(metaBefore, /'xensonar-starter-ji-baroque-v1'/);
  assert.match(metaBefore, /31 EDO Microtonal Jazz Composition/);
  assert.match(metaBefore, /Baroque Fugue \(Just Intonation\)/);
  assert.match(dualDonor, /spec\.projectId/);
  assert.match(v2Store, /function __xenUpgradeStarterDemosV2\(\)/);
  assert.match(v2Store, /xensonar\.starter-demos\.v2/);

  // 4. Automated desktop release on every green main push + stale asset cleanup + newest-asset Download App picker
  const workflow = read('.github/workflows/desktop.yml');
  const timingUi = require('./helpers/load_section.cjs').readTimingAndAdmission();
  assert.match(workflow, /github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /gh release view "\$TAG"/);
  assert.match(workflow, /\[ -f "\$f" \] && RELEASE_FILES\+=\("\$f"\)/);
  assert.match(workflow, /gh release upload "\$TAG" "\$\{RELEASE_FILES\[@\]\}" --clobber/);
  assert.doesNotMatch(workflow, /SHOULD_PUBLISH=false/, 'green main pushes must auto-update the desktop release instead of silently skipping publish');
  assert.match(workflow, /gh release delete-asset "\$TAG"/, 'updating an existing release must prune superseded versioned Linux assets');
  assert.match(timingUi, /updatedAt:\s*a\.updated_at\s*\|\|\s*""/);
  assert.match(timingUi, /hits\.sort\(\s*\(\s*a\s*,\s*b\s*\)\s*=>/, 'Download App must select the newest matching release asset rather than the first/oldest');
});

test('Desktop shell polish: persistent Linux scrollbars during scroll, adaptive X11/WebKitGTK resize, studio chrome, and native hygiene', async () => {
  // 1. Static C++ & CMake shell contracts
  const patchCmake = read('native/desktop/cmake/patch_juce_webview.cmake');
  const lwsH = read('native/desktop/Source/LinuxWindowState.h');
  const lwsCpp = read('native/desktop/Source/LinuxWindowState.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const shellH = read('native/desktop/Source/ShellComponent.h');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const gaugeJs = read('src/ui/04_header_scrollbar_gauge_sb2.js');
  const uiJs = require('./helpers/load_section.cjs').readTimingAndAdmission();

  assert.match(patchCmake, /XEN_WEBVIEW_SHELL_POLISH/);
  assert.match(patchCmake, /gtk-overlay-scrolling/);
  assert.match(patchCmake, /webkit_settings_set_enable_smooth_scrolling/);
  assert.match(patchCmake, /webkit_web_view_set_background_color/);

  assert.match(lwsH, /configureSmoothResize/);
  assert.match(lwsCpp, /struct SharedDisplay/);
  assert.match(lwsCpp, /NorthWestGravity/);
  assert.match(lwsCpp, /CWBitGravity/);
  assert.match(lwsCpp, /CWBackPixel/);

  assert.match(mainCpp, /setOpaque \(true\)/);
  assert.match(mainCpp, /configureSmoothNativeSurface\s*\(/);
  assert.match(mainCpp, /activeWindowStatusChanged\s*\(/);
  assert.match(mainCpp, /scheduleWindowBoundsSettle\s*\(/);
  // captureNormalBoundsIfWindowed must NOT call LinuxWindowState::isFullscreen / isFullscreenMode on every resize pixel
  const capFn = mainCpp.match(/void captureNormalBoundsIfWindowed\(\)[\s\S]*?\n    \}/);
  assert.ok(capFn, 'captureNormalBoundsIfWindowed() must exist in Main.cpp');
  assert.doesNotMatch(capFn[0], /isFullscreenMode|LinuxWindowState::isFullscreen/, 'captureNormalBoundsIfWindowed must stay local and never do sync X11 round-trips per pixel');

  assert.match(shellH, /struct ResizePacer/);
  assert.match(shellCpp, /paceMs = WebViewDrawing::inUse\(\) \? 8u : 16u/);
  assert.match(shellCpp, /resizePacer\.startTimer \(\(int\) paceMs\)/);
  assert.match(shellCpp, /setOpaque \(true\)/);
  assert.match(shellCpp, /userArea/);
  assert.match(shellCpp, /"focused"/);

  assert.match(gaugeJs, /requestAnimationFrame/);
  assert.match(uiJs, /lostpointercapture/);
  assert.match(uiJs, /userSelect\s*=\s*"none"/);

  // 2. Runtime sandbox verification of desktop_bridge.js on Linux
  const headChildren = [];
  const winListeners = [];
  const docListeners = [];
  const classes = new Set();
  const fakeHead = {
    appendChild(el) {
      const i = headChildren.indexOf(el);
      if (i !== -1) headChildren.splice(i, 1);
      headChildren.push(el);
      el.parentNode = fakeHead;
      return el;
    },
    get lastElementChild() { return headChildren[headChildren.length - 1] || null; }
  };
  const sandbox = {
    console, setTimeout, clearTimeout, URL, Blob, File, DOMException, Uint8Array, Float32Array,
    EventTarget: class { addEventListener() {} removeEventListener() {} dispatchEvent() { return true; } },
    Event: class { constructor(t) { this.type = t; } },
    AudioNode: class { connect(d) { return d; } disconnect(d) { return d; } },
    AudioDestinationNode: class {},
    location: { href: 'http://127.0.0.1:47613/', origin: 'http://127.0.0.1:47613', reload() {} },
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => 0 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    navigator: { platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15' },
    getSelection: () => '',
    document: {
      documentElement: {
        classList: {
          add: (c) => classes.add(c),
          remove: (c) => classes.delete(c),
          contains: (c) => classes.has(c)
        },
        appendChild: (el) => fakeHead.appendChild(el)
      },
      head: fakeHead,
      getElementById: (id) => headChildren.find((c) => c.id === id) || null,
      createElement: (tag) => ({ tag, id: '', textContent: '', style: {} }),
      addEventListener(t, fn, cap) { docListeners.push({ t, fn, cap }); }
    },
    __xenDesktopToken: 'tok',
    __JUCE__: { backend: { addEventListener() {}, emitEvent() {} }, postMessage: (m) => m },
    addEventListener(t, fn, cap) { winListeners.push({ t, fn, cap }); },
    removeEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.URL.createObjectURL = () => 'blob:http://127.0.0.1:47613/tap';

  vm.runInNewContext(read('native/desktop/Resources/desktop_bridge.js'), sandbox, { filename: 'desktop_bridge.js' });

  const styleEl = headChildren.find((c) => c.id === 'xen-desktop-dark-controls');
  assert.ok(styleEl, 'Linux desktop bridge must inject xen-desktop-dark-controls style');
  assert.match(styleEl.textContent, /scrollbar-color:auto !important;scrollbar-width:auto !important/);
  assert.match(styleEl.textContent, /display:block !important;visibility:visible !important;opacity:1 !important/);
  assert.match(styleEl.textContent, /::-webkit-scrollbar-button\{display:none !important/);

  // Simulate app stylesheet appended after document_start; DOMContentLoaded must re-pin desktop overrides LAST
  const appStyle = { id: 'xen-scrollbars-v3-unified', parentNode: null };
  fakeHead.appendChild(appStyle);
  assert.equal(fakeHead.lastElementChild, appStyle);
  const dcl = docListeners.find((l) => l.t === 'DOMContentLoaded');
  assert.ok(dcl);
  dcl.fn();
  assert.equal(fakeHead.lastElementChild, styleEl, 'desktop scrollbar override must stay last in <head> after DOMContentLoaded');

  // Resize class dampening lifecycle
  const onResize = winListeners.find((l) => l.t === 'resize');
  assert.ok(onResize);
  onResize.fn();
  assert.equal(classes.has('xen-desktop-resizing'), true);
  await new Promise((r) => setTimeout(r, 180));
  assert.equal(classes.has('xen-desktop-resizing'), false);

  // Desktop hygiene: contextmenu suppressed on chrome, preserved on inputs; drop/dragover prevented; mouse back/fwd prevented
  const ctxMenu = docListeners.find((l) => l.t === 'contextmenu');
  assert.ok(ctxMenu);
  let blockedChrome = false;
  ctxMenu.fn({ defaultPrevented: false, target: { closest: () => null }, preventDefault() { blockedChrome = true; } });
  assert.equal(blockedChrome, true);
  let blockedInput = false;
  ctxMenu.fn({ defaultPrevented: false, target: { closest: (sel) => (sel.includes('input') ? {} : null) }, preventDefault() { blockedInput = true; } });
  assert.equal(blockedInput, false);

  const dropHandler = winListeners.find((l) => l.t === 'drop');
  let dropPrevented = false;
  dropHandler.fn({ defaultPrevented: false, preventDefault() { dropPrevented = true; } });
  assert.equal(dropPrevented, true);

  const mouseUpHandler = winListeners.find((l) => l.t === 'mouseup');
  let backPrevented = false;
  mouseUpHandler.fn({ button: 3, preventDefault() { backPrevented = true; } });
  assert.equal(backPrevented, true);
});

test('Linux desktop update/startup hardening: shared .update.lock, off-thread integration, mandala-gated prewarm & install.sh lock exclusivity', async () => {
  const { execFileSync, spawn } = require('node:child_process');
  const os = require('node:os');

  // 1. C++ contracts: off-thread LinuxIntegration + shared .update.lock + ShellComponent boot-mandala gate + restart lock wait
  const linuxInt = read('native/desktop/Source/LinuxIntegration.cpp');
  const shellH = read('native/desktop/Source/ShellComponent.h');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const webAudioOut = read('native/desktop/Source/WebAudioOutput.cpp');
  const installShSrc = read('native/desktop/packaging/linux/install.sh');

  assert.match(linuxInt, /struct ScopedUpdateLock/);
  assert.match(linuxInt, /\.update\.lock/);
  assert.match(linuxInt, /O_CLOEXEC/);
  assert.match(linuxInt, /::flock \(fd, LOCK_EX \| LOCK_NB\)/);
  assert.match(linuxInt, /updateFlowActive\.exchange/);
  assert.match(linuxInt, /XenSonar\.new\./);
  assert.match(shellH, /setOnBootSettled/);
  assert.match(shellCpp, /window\.__XenBoot\.isBooting\(\)/);
  assert.match(shellCpp, /fireBootSettled\(\)/);
  assert.match(mainCpp, /setOnBootSettled\s*\(triggerLinuxIntegration\)/);
  assert.doesNotMatch(mainCpp, /callAfterDelay\s*\(\s*2500\s*,[\s\S]*offerIfUseful/, 'must not fire LinuxIntegration blindly at 2.5s mid-mandala');
  assert.match(webAudioOut, /\.update\.lock/);
  assert.match(installShSrc, /LOCK_FILE="\$\{XEN_DATA_DIR\}\/\.update\.lock"/);
  assert.match(installShSrc, /flock -n 9/);
  assert.match(installShSrc, /STILL_RUNNING=1/);
  assert.match(installShSrc, /exec 9>&-/);

  // 2. Runtime install.sh lock exclusivity test (when .update.lock is held, concurrent install.sh fails cleanly without touching files)
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-lock-test-'));
  try {
    const pkgDir = path.join(tmpRoot, 'XenSonar-0.2.2-test');
    const fakeHome = path.join(tmpRoot, 'home');
    const dataDir = path.join(fakeHome, '.local/share/XenSonar');
    fs.mkdirSync(pkgDir, { recursive: true });
    fs.mkdirSync(dataDir, { recursive: true });
    const installSh = path.join(ROOT, 'native/desktop/packaging/linux/install.sh');
    fs.copyFileSync(installSh, path.join(pkgDir, 'install.sh'));
    fs.chmodSync(path.join(pkgDir, 'install.sh'), 0o755);
    fs.writeFileSync(path.join(pkgDir, 'XenSonar'), '#!/bin/sh\necho v2\n', { mode: 0o755 });
    fs.writeFileSync(path.join(pkgDir, 'xensonar.png'), 'PNGDATA2');
    fs.writeFileSync(path.join(pkgDir, 'VERSION.txt'), 'VERSION=0.2.2\nBUILD_ID=test-lock\n');

    const lockFile = path.join(dataDir, '.update.lock');
    const env = {
      PATH: process.env.PATH,
      HOME: fakeHome,
      XDG_DATA_HOME: path.join(fakeHome, '.local/share'),
      XDG_CONFIG_HOME: path.join(fakeHome, '.config'),
    };

    // Hold lock in a short-lived flock subprocess if flock is available
    let hasFlock = false;
    try { execFileSync('sh', ['-c', 'command -v flock >/dev/null 2>&1']); hasFlock = true; } catch (_) {}
    if (hasFlock) {
      const holder = spawn('flock', ['-x', lockFile, 'sh', '-c', 'echo READY; sleep 8'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      try {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('flock holder did not start')), 3000);
          holder.stdout.on('data', (chunk) => {
            if (String(chunk).includes('READY')) { clearTimeout(timer); resolve(); }
          });
          holder.on('error', (err) => { clearTimeout(timer); reject(err); });
        });

        let failedWhileLocked = false;
        let errOut = '';
        try {
          execFileSync('bash', [path.join(pkgDir, 'install.sh'), '--yes', '--no-launch'], { env, stdio: 'pipe' });
        } catch (err) {
          failedWhileLocked = true;
          errOut = String(err.stderr || err.message || '');
        }
        assert.equal(failedWhileLocked, true, 'concurrent install.sh must refuse to run while .update.lock is held');
        assert.match(errOut, /already in progress/i);
        assert.equal(fs.existsSync(path.join(dataDir, 'app/XenSonar')), false, 'locked run must not partially write app binary');
      } finally {
        holder.kill('SIGTERM');
        await new Promise((r) => holder.once('close', r));
      }
    }

    // After lock release, install.sh succeeds cleanly and leaves no staging temp files
    execFileSync('bash', [path.join(pkgDir, 'install.sh'), '--yes', '--no-launch'], { env, stdio: 'pipe' });
    assert.ok(fs.existsSync(path.join(dataDir, 'app/XenSonar')));
    const leftovers = fs.readdirSync(path.join(dataDir, 'app')).filter((n) => n.includes('.new.'));
    assert.deepEqual(leftovers, [], 'no temporary XenSonar.new.* staging files left behind');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  // 3. Runtime desktop_bridge.js DESKTOP-PREWARM-01 mandala gate: never prewarm or hover-prefetch while __XenBoot is booting
  let booting = true;
  let resolveReady;
  const whenReady = new Promise((res) => { resolveReady = res; });
  const loaded = [];
  const docListeners = [];
  const winListeners = [];
  const sandbox = {
    console, setTimeout, clearTimeout, URL, Blob, File, DOMException, Uint8Array, Float32Array, Promise,
    EventTarget: class { addEventListener() {} removeEventListener() {} dispatchEvent() { return true; } },
    Event: class { constructor(t) { this.type = t; } },
    AudioNode: class { connect(d) { return d; } disconnect(d) { return d; } },
    AudioDestinationNode: class {},
    location: { href: 'http://127.0.0.1:47613/', origin: 'http://127.0.0.1:47613', reload() {} },
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => 5000 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    navigator: { platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15' },
    getSelection: () => '',
    document: {
      readyState: 'complete',
      hidden: false,
      documentElement: { appendChild() {}, style: {}, classList: { add() {}, remove() {}, contains: () => false } },
      head: { appendChild() {}, lastElementChild: null },
      getElementById: () => null,
      createElement: () => ({ style: {} }),
      addEventListener(t, fn, cap) { docListeners.push({ t, fn, cap }); },
      removeEventListener() {},
    },
    __XenBoot: {
      isBooting: () => booting,
      isHolding: () => false,
      whenReady,
    },
    __XenLazyLoader: {
      isLoaded: () => false,
      loadRoom: (k) => { loaded.push(['room', k]); },
      loadChunk: (k) => { loaded.push(['chunk', k]); },
    },
    __xenDesktopToken: 'tok',
    __JUCE__: { backend: { addEventListener() {}, emitEvent() {} }, postMessage: (m) => m },
    addEventListener(t, fn, cap) { winListeners.push({ t, fn, cap }); },
    removeEventListener() {},
  };
  sandbox.window = sandbox;
  sandbox.URL.createObjectURL = () => 'blob:http://127.0.0.1:47613/tap';

  vm.runInNewContext(read('native/desktop/Resources/desktop_bridge.js'), sandbox, { filename: 'desktop_bridge.js' });

  // Hovering a room tab while the mandala is still booting must NOT trigger synchronous room eval
  const hoverListener = docListeners.find((l) => l.t === 'pointerenter');
  assert.ok(hoverListener);
  const fakeBtn = {
    closest: () => fakeBtn,
    getAttribute: (k) => (k === 'data-room' ? 'lab' : null),
    textContent: 'Spectral Forge',
  };
  hoverListener.fn({ target: fakeBtn });
  assert.deepEqual(loaded, [], 'hover prefetch must stay paused while boot mandala is active');

  // Once the loading mandala settles, hover prefetch is immediately allowed
  booting = false;
  resolveReady();
  await Promise.resolve();
  hoverListener.fn({ target: fakeBtn });
  assert.deepEqual(loaded, [['room', 'lab']], 'hover prefetch resumes once boot mandala settles');
});

test('desktop CI self-tests start from the document script and pace LV2 scans', async () => {
  const shellH = read('native/desktop/Source/ShellComponent.h');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const basicJs = read('native/desktop/tests/selftest_basic.js');
  const audioJs = read('native/desktop/tests/selftest_audio.js');
  const workflow = read('.github/workflows/desktop.yml');

  // 1. ShellComponent: document script registration, relative paths and native diagnostics
  assert.match(shellH, /probeInFlight = false/);
  assert.match(shellH, /lastSelfTestStage/);
  assert.match(shellCpp, /File::getCurrentWorkingDirectory\(\)\.getChildFile \(scriptEnv\)/);
  assert.match(shellCpp, /withUserScript \(bridge \+ \(selfTest \? makeSelfTestScript\(\)/);
  const launcher = shellCpp.slice(shellCpp.indexOf('juce::String ShellComponent::makeSelfTestScript'), shellCpp.indexOf('ShellComponent::~ShellComponent'));
  assert.doesNotMatch(launcher, /evaluateJavascript/);
  assert.match(shellCpp, /withEventListener \("xenSelfTestStage"/);
  assert.doesNotMatch(shellCpp, /withNativeFunction \("xenSelfTestStage"/);
  assert.match(shellCpp, /xenLog \("self-test stage: " \+ lastSelfTestStage\)/);
  assert.match(shellCpp, /if \(probeInFlight\)[\s\S]*?page probe stalled/);
  assert.match(shellCpp, /self-test plugin scan: /);
  assert.match(shellCpp, /self-test window: /);

  // 2. Main.cpp: Linux EWMH fullscreen timers guarded to JUCE_LINUX; PULSE_AUTOSPAWN=0 in Linux self-test mode
  assert.match(mainCpp, /#if JUCE_LINUX[\s\S]*?for \(const int delayMs : \{ 60, 180, 360 \}\)[\s\S]*?#endif/);
  assert.match(mainCpp, /XEN_DESKTOP_SELFTEST[\s\S]*?setenv \("PULSE_AUTOSPAWN", "0", 0\)/);

  // 3. AudioEngine.cpp: ScanJob paces at 15 ms, yields after 1 bundle load, and logs start/done
  assert.match(audioCpp, /xenLog \("plugin scan start: " \+ formatName\)/);
  assert.match(audioCpp, /startTimer \(15\)/);
  assert.match(audioCpp, /if \(! duplicate \|\| skippedThisTick >= 64\)\s*return;/);
  assert.match(audioCpp, /xenLog \("plugin scan done: " \+ formatName/);

  // 4. Both probes parse as the async callback passed to the document runner.
  for (const [name, src] of [['selftest_basic.js', basicJs], ['selftest_audio.js', audioJs]]) {
    assert.match(src, /__xenSelfTestStageLog/, `${name} must forward stage transitions natively`);
    const wrapped = `startDesktopSelfTest('http://127.0.0.1/', 3000, async () => {\n${src}\n});`;
    assert.doesNotThrow(() => new vm.Script(wrapped, { filename: name }));
  }
  assert.match(basicJs, /audioContextCloseWarning/, 'headless macOS AudioContext.close() timeout must not abort basic self-test');
  assert.match(audioJs, /stage\('report'\)/, 'selftest_audio.js must report final stage');

  // 5. desktop_bridge.js: navigator.clipboard.writeText must resolve after native xenClipboardWrite even if webClip.writeText hangs
  let clipWritten = null;
  let completeListener = null;
  const clipSandbox = {
    console, setTimeout, clearTimeout, URL, Blob, File, DOMException, Uint8Array, Float32Array, Promise,
    EventTarget: class { addEventListener() {} removeEventListener() {} dispatchEvent() { return true; } },
    Event: class { constructor(t) { this.type = t; } },
    AudioNode: class { connect(d) { return d; } disconnect(d) { return d; } },
    AudioDestinationNode: class {},
    location: { href: 'http://127.0.0.1:47613/', origin: 'http://127.0.0.1:47613', reload() {} },
    localStorage: { getItem: () => null, setItem() {} },
    performance: { now: () => 1000 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    navigator: {
      platform: 'MacIntel',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15',
      clipboard: {
        writeText: () => new Promise(() => {}), // simulates WKWebView hanging without user gesture
        readText: () => Promise.resolve('fallback'),
      },
    },
    getSelection: () => '',
    document: {
      readyState: 'complete',
      hidden: false,
      documentElement: { appendChild() {}, style: {}, classList: { add() {}, remove() {}, contains: () => false } },
      head: { appendChild() {}, lastElementChild: null },
      getElementById: () => null,
      createElement: () => ({ style: {} }),
      addEventListener() {},
      removeEventListener() {},
    },
    __xenDesktopToken: 'tok',
    __xenDesktopSelfTest: true,
    __JUCE__: {
      backend: {
        addEventListener(name, fn) { if (name === '__juce__complete') completeListener = fn; },
        emitEvent(ev, payload) {
          if (ev === '__juce__invoke' && payload.name === 'xenClipboardWrite') {
            clipWritten = payload.params[0];
            setTimeout(() => completeListener && completeListener({ promiseId: payload.resultId, result: true }), 0);
          }
        },
      },
      postMessage: (m) => m,
    },
    addEventListener() {},
    removeEventListener() {},
  };
  clipSandbox.window = clipSandbox;
  clipSandbox.URL.createObjectURL = () => 'blob:http://127.0.0.1:47613/tap';
  vm.runInNewContext(read('native/desktop/Resources/desktop_bridge.js'), clipSandbox, { filename: 'desktop_bridge.js' });

  await Promise.race([
    clipSandbox.navigator.clipboard.writeText('macos-selftest'),
    new Promise((_, rej) => setTimeout(() => rej(new Error('clipboard.writeText hung on webClip')), 500)),
  ]);
  assert.equal(clipWritten, 'macos-selftest');

  // 6. check_desktop_selftest.cjs extracts self-test stage, plugin scan, and page probe stalled lines
  const os = require('node:os');
  const { execFileSync } = require('node:child_process');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-selftest-check-'));
  try {
    const reportPath = path.join(tmpDir, 'report.txt');
    const logPath = path.join(tmpDir, 'shell.log');
    fs.writeFileSync(reportPath, 'no report line here\n');
    fs.writeFileSync(logPath, [
      '100 ms  start 0.1.3 on Linux',
      '200 ms  audio engine ready',
      '300 ms  page and bridge ready',
      '3300 ms  self-test script starts (selftest_audio.js, 4200 bytes)',
      '3320 ms  self-test script evaluated',
      '3330 ms  self-test stage: scan-LV2',
      '3340 ms  plugin scan start: LV2',
      '8340 ms  page probe stalled (5000 ms, stage=scan-LV2)',
    ].join('\n') + '\n');
    let stderr = '';
    try {
      execFileSync(process.execPath, [path.join(ROOT, 'tools/check_desktop_selftest.cjs'), 'linux/audio', reportPath, '124', logPath], { encoding: 'utf8', stdio: 'pipe' });
      assert.fail('expected check_desktop_selftest.cjs to exit non-zero on timeout');
    } catch (err) {
      stderr = String(err.stderr || '');
    }
    assert.match(stderr, /self-test stage: scan-LV2/);
    assert.match(stderr, /plugin scan start: LV2/);
    assert.match(stderr, /page probe stalled \(5000 ms, stage=scan-LV2\)/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 7. desktop.yml prints start_linux_<name>.log tail immediately on Linux probe failure
  assert.match(workflow, /tail -n 40 "start_linux_\$\{name\}\.log"/);
});

test('desktop self-test can run without a native page evaluation and waits for the mounted bridge', async () => {
  const runner = read('native/desktop/Resources/desktop_selftest_runner.js');
  const timers = [];
  const messages = [];
  const url = 'http://127.0.0.1:47613/?v=build';
  const root = { children: [] };
  const document = { readyState: 'loading', querySelector: () => root };
  const window = {};
  const location = { href: 'about:blank' };
  const sandbox = { document, window, location, url, setTimeout: (callback, delay) => timers.push({ callback, delay }) };
  window.top = window;
  vm.createContext(sandbox);
  vm.runInContext(runner, sandbox);
  const launch = () => vm.runInContext('startDesktopSelfTest(url, 3000, async () => { throw Error("probe error"); })', sandbox);
  launch();
  assert.equal(timers.length, 0, 'about:blank must not start a probe');
  location.href = url + '#room';
  launch();
  assert.equal(timers[0].delay, 100);
  document.readyState = 'complete';
  root.children.push({});
  timers.shift().callback();
  assert.equal(timers[0].delay, 100, 'mount alone is not enough');
  window.__JUCE__ = { backend: { emitEvent: (event, payload) => messages.push([event, payload]) } };
  window.__XenDesktop = {};
  timers.shift().callback();
  assert.equal(messages[0][0], 'xenSelfTestStage');
  assert.equal(messages[0][1].stage, 'app-mounted');
  assert.equal(timers[0].delay, 3000);
  await timers.shift().callback();
  assert.equal(messages[1][0], 'xenSelfTestStage');
  assert.equal(messages[1][1].stage, 'started');
  assert.equal(messages[2][1].name, 'xenSelfTest');
  assert.equal(messages[2][1].params[0].pass, false);
  assert.match(messages[2][1].params[0].fatal, /probe error/);
  assert.equal(timers.length, 0);
});

test('Linux WebKitGTK headless hardening: CPU-only DMA-BUF guard, web-process-terminated log, and non-truncating selftest diagnostics', () => {
  const drawingCpp = read('native/desktop/Source/WebViewDrawing.cpp');
  const patchCmake = read('native/desktop/cmake/patch_juce_webview.cmake');
  const workflow = read('.github/workflows/desktop.yml');
  assert.match(drawingCpp, /if \(! gpuInUse\)\s*setenv \("WEBKIT_DISABLE_DMABUF_RENDERER", "1", 0\);/);
  assert.match(patchCmake, /XEN_WEBVIEW_TERM_LOG/);
  assert.match(patchCmake, /web-process-terminated/);
  assert.match(workflow, /export WEBKIT_DISABLE_DMABUF_RENDERER=1/);

  const os = require('node:os');
  const { execFileSync } = require('node:child_process');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-selftest-milestones-'));
  try {
    const reportPath = path.join(tmpDir, 'report.txt');
    const logPath = path.join(tmpDir, 'shell.log');
    fs.writeFileSync(reportPath, 'libEGL warning: DRI3 error\nXEN-WEBVIEW web-process-terminated reason=0\n');
    const logLines = [
      '100 ms  start 0.2.14 on Linux',
      '120 ms  web view drawing: CPU (saved=auto, renderNode=no, dmabufDisabled=1)',
      '200 ms  audio engine ready',
      '300 ms  page and bridge ready',
      '3300 ms  self-test script registered (selftest_audio.js, 4200 bytes)',
      '3400 ms  self-test stage: app-mounted',
    ];
    for (let i = 1; i <= 25; i++) {
      logLines.push(`${3400 + i * 5000} ms  page probe stalled (${i * 5000} ms, stage=app-mounted)`);
    }
    fs.writeFileSync(logPath, logLines.join('\n') + '\n');
    let stderr = '';
    try {
      execFileSync(process.execPath, [path.join(ROOT, 'tools/check_desktop_selftest.cjs'), 'linux/audio', reportPath, '124', logPath], { encoding: 'utf8', stdio: 'pipe' });
      assert.fail('expected non-zero exit');
    } catch (err) {
      stderr = String(err.stderr || '');
    }
    assert.match(stderr, /web view drawing: CPU/);
    assert.match(stderr, /self-test stage: app-mounted/);
    assert.match(stderr, /XEN-WEBVIEW web-process-terminated reason=0/);
    assert.match(stderr, /omitted/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});







test('desktop self-test progress transport exceptions do not prevent the probe or its report', async () => {
  const runner = read('native/desktop/Resources/desktop_selftest_runner.js');
  for (const failedStage of ['app-mounted', 'started']) {
    const timers = [], reports = [], warnings = [];
    let ran = 0;
    const url = 'http://127.0.0.1:47613/';
    const window = { __XenDesktop: {}, __JUCE__: { backend: {
      emitEvent(event, payload) {
        const stage = event === 'xenSelfTestStage' ? payload.stage
          : payload.name === 'xenSelfTestStage' ? payload.params[0] : null;
        if (stage === failedStage) throw Error('injected progress transport failure');
        if (payload.name === 'xenSelfTest') reports.push(payload.params[0]);
      }
    } } };
    window.top = window;
    const sandbox = { window, location: { href: url }, url,
      document: { readyState: 'complete', querySelector: () => ({ children: [{}] }) },
      console: { warn: (...args) => warnings.push(args) },
      setTimeout: (callback, delay) => timers.push({ callback, delay }),
      run: async () => { ran++; window.__xenSelfTestReport({ pass: true }); } };
    vm.createContext(sandbox);
    vm.runInContext(runner, sandbox);
    vm.runInContext('startDesktopSelfTest(url, 3000, run)', sandbox);
    assert.equal(timers.length, 1, failedStage + ': timer remains armed');
    await timers.shift().callback();
    assert.equal(ran, 1, failedStage + ': run exactly once');
    assert.equal(reports.length, 1);
    assert.equal(reports[0].pass, true);
    assert.equal(warnings.length, 1);
  }
});

test('opt-in self-test trace is independent of bridge, and its own failure cannot block the test', async () => {
  const runner = read('native/desktop/Resources/desktop_selftest_runner.js');
  const url = 'http://127.0.0.1:47613/';
  for (const enabled of [false, true]) {
    const timers = [], intervals = new Map(), traces = [], reports = [];
    let id = 0, ran = 0;
    const window = { __XenDesktop: {}, __xenSelfTestDiagnostics: enabled, __xenDesktopToken: 'test-token',
      __JUCE__: { backend: { emitEvent(event, payload) {
        if (event === 'xenSelfTestStage') throw Error('bridge unavailable');
        if (payload.name === 'xenSelfTest') reports.push(payload.params[0]);
      } } } };
    window.top = window;
    const sandbox = { window, url, location: { href: url },
      document: { readyState: 'complete', querySelector: () => ({children:[{}]}) },
      console: { warn() {} },
      setTimeout: (callback, delay) => timers.push({callback, delay}),
      setInterval: callback => { intervals.set(++id, callback); return id; },
      clearInterval: timer => intervals.delete(timer),
      fetch: (path, opts) => { traces.push([path, opts]); return Promise.reject(Error('offline')); },
      run: async () => { ran++; window.__xenSelfTestReport({pass:true}); } };
    vm.createContext(sandbox);
    vm.runInContext(runner, sandbox);
    vm.runInContext('startDesktopSelfTest(url, 3000, run)', sandbox);
    assert.equal(timers.length, 1);
    if (enabled) {
      assert.equal(intervals.size, 1);
      [...intervals.values()][0]();
      [...intervals.values()][0](); // no second outstanding heartbeat
    }
    await timers.shift().callback();
    assert.equal(ran, 1);
    assert.equal(reports[0].pass, true);
    assert.equal(intervals.size, 0);
    if (!enabled) assert.equal(traces.length, 0);
    else {
      assert.ok(traces.every(([path, opts]) => path === '/__xen_selftest_trace' && opts.headers['X-Xen-Token'] === 'test-token'));
      const phases = traces.map(([, opts]) => opts.headers['X-Xen-Diagnostic'].split(':')[1]);
      for (const phase of ['runner-enter','timer-armed','stage-app-mounted','heartbeat','timer-fired','stage-started','run-enter','report-send','run-return'])
        assert.ok(phases.includes(phase), phase);
      assert.equal(phases.filter(phase => phase === 'heartbeat').length, 1);
    }
  }
});

test('native self-test diagnostics require explicit opt-in and a token, without message-thread dispatch', () => {
  const source = read('native/desktop/Source/LocalServer.cpp');
  const from = source.indexOf('if (path == "/__xen_selftest_trace")');
  const to = source.indexOf('const auto lenStr', from);
  assert.ok(from > source.indexOf('headers.getValue ("x-xen-token", {}) != token'));
  const route = source.slice(from, to);
  assert.match(route, /XEN_DESKTOP_SELFTEST/);
  assert.match(route, /XEN_DESKTOP_SELFTEST_DIAGNOSTICS/);
  assert.match(route, /phase\.length\(\) > 160/);
  assert.doesNotMatch(route, /dispatchAndWait|callAsync|postHandler/);
  const shell = read('native/desktop/Source/ShellComponent.cpp');
  assert.match(shell, /self-test diagnostic JUCE heartbeat/);
  assert.match(shell, /self-test diagnostic AUDIO deviceSamples=/);
  assert.match(shell, /selfTestHeartbeat\.reset\(\)/);
});

test('Linux WebKit worklet URL boundary converts only actual AudioWorklet blob loads; keeps original code, receiver and options', async () => {
  const script = read('native/desktop/Resources/desktop_worklet_url_policy.js');
  const source = 'class P extends AudioWorkletProcessor { process(){return true;} } // ä 🎵\nregisterProcessor("probe", P);';
  for (const mode of ['data', 'blob', null]) {
    const calls = [], fetched = [], traces = [];
    class Worklet {
      addModule(url, options) { calls.push({ owner: this, url, options }); return Promise.resolve('loaded'); }
    }
    class AudioWorklet extends Worklet {}
    const original = Worklet.prototype.addModule;
    const url = 'http://127.0.0.1:47613/?v=build';
    const window = { AudioWorklet, location:{href:url}, __xenDesktopToken:'test-token', __xenSelfTestDiagnostics:true,
      __xenDesktopWorkletUrlPolicyConfig:mode ? {mode,url} : undefined,
      fetch:(url,opts) => {
        if (url === '/__xen_selftest_trace') { traces.push(opts.headers['X-Xen-Diagnostic']); return Promise.resolve({ok:true}); }
        fetched.push(url);
        return Promise.resolve({ok:true,text:async()=>source});
      }
    };
    window.top=window;
    vm.runInNewContext(script,{window,console});
    vm.runInNewContext(script,{window,console}); // idempotent
    const aw = new AudioWorklet(), other = new Worklet(), opts = {credentials:'omit'};
    assert.equal(await aw.addModule('blob:http://127.0.0.1:47613/worklet', opts), 'loaded');
    assert.equal(calls[0].owner, aw);
    assert.equal(calls[0].options, opts);
    if (mode === 'data') {
      assert.match(calls[0].url, /^data:application\/javascript/);
      assert.equal(decodeURIComponent(calls[0].url.split(',')[1]),source);
      assert.equal(fetched.length,1);
      assert.ok(traces.some(t=>t.endsWith(':load-data')));
      assert.ok(!traces.some(t=>t.endsWith(':load-blob')));
    } else {
      assert.match(calls[0].url,/^blob:/);
      assert.equal(fetched.length,0);
    }
    await aw.addModule('data:text/javascript,abc',opts);
    await aw.addModule('/module.js',opts);
    await other.addModule('blob:unrelated',opts);
    assert.equal(calls[1].url,'data:text/javascript,abc');
    assert.equal(calls[2].url,'/module.js');
    assert.equal(calls[3].url,'blob:unrelated');
    assert.equal(Worklet.prototype.addModule, original);
    assert.equal(traces.filter(t=>t.includes('installed')).length, mode ? 1 : 0);
  }
});

test('WebKit data policy rejects read or module failures without reentering the unsafe blob loader', async () => {
  const script = read('native/desktop/Resources/desktop_worklet_url_policy.js');
  for (const failRead of [true,false]) {
    const urls=[];
    class AudioWorklet { addModule(url) { urls.push(url); return Promise.reject(Error('module rejected')); } }
    const url='http://127.0.0.1:47613/';
    const window={AudioWorklet,location:{href:url},__xenDesktopWorkletUrlPolicyConfig:{mode:'data',url},
      fetch:async()=>({ok:!failRead,text:async()=>'x'})};
    window.top=window;
    vm.runInNewContext(script,{window,console});
    await assert.rejects(new AudioWorklet().addModule('blob:source'), failRead ? /could not be read/ : /module rejected/);
    assert.equal(urls.length,failRead?0:1);
    assert.ok(urls.every(u=>u.startsWith('data:')));
  }
});

test('WebKit URL policy does not install in an unexpected document or iframe', () => {
  const script=read('native/desktop/Resources/desktop_worklet_url_policy.js');
  for (const iframe of [true,false]) {
    class AudioWorklet { addModule() {} }
    const original=AudioWorklet.prototype.addModule;
    const url='http://127.0.0.1:47613/';
    const window={AudioWorklet,location:{href:iframe?url:'https://example.org/'},
      __xenDesktopWorkletUrlPolicyConfig:{mode:'data',url}};
    window.top=iframe?{}:window;
    vm.runInNewContext(script,{window,console});
    assert.equal(AudioWorklet.prototype.addModule,original);
  }
});

test('desktop parity v0.2.15: macOS App Nap opt-out, cross-platform restartApp, full prewarm queue, and consistent CI build IDs', () => {
  const cmake = read('native/desktop/CMakeLists.txt');
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const macH = read('native/desktop/Source/MacOSActivity.h');
  const macMm = read('native/desktop/Source/MacOSActivity.mm');
  const webOutCpp = read('native/desktop/Source/WebAudioOutput.cpp');
  const bridgeJs = read('native/desktop/Resources/desktop_bridge.js');
  const workflow = read('.github/workflows/desktop.yml');

  // 1. macOS App Nap prevention (Info.plist + NSProcessInfo latency-critical activity token)
  assert.match(cmake, /enable_language\(OBJCXX\)/);
  assert.match(cmake, /PLIST_TO_MERGE\s+"<plist><dict><key>NSAppSleepDisabled<\/key><true\/><\/dict><\/plist>"/);
  assert.match(cmake, /Source\/MacOSActivity\.mm/);
  assert.match(macH, /class MacOSActivity/);
  assert.match(macMm, /NSActivityUserInitiatedAllowingIdleSystemSleep/);
  assert.match(macMm, /NSActivityLatencyCritical/);
  assert.match(macMm, /beginActivityWithOptions:/);
  assert.match(macMm, /endActivity:/);
  assert.match(mainCpp, /#include "MacOSActivity\.h"/);
  assert.match(mainCpp, /macActivity = std::make_unique<MacOSActivity>\(\);/);
  assert.match(mainCpp, /macActivity\.reset\(\);/);

  // 2. Cross-platform restartApp() (Linux with or without GST sink, macOS, Windows)
  assert.match(webOutCpp, /void WebAudioOutput::restartApp\(\)[\s\S]*?#if JUCE_LINUX\b/);
  assert.match(webOutCpp, /#elif JUCE_MAC[\s\S]*?open -n/);
  assert.match(webOutCpp, /#elif JUCE_WINDOWS[\s\S]*?_getpid\(\)/);

  // 3. Complete Desktop idle prewarm queue includes wave-analysis, forge-emilia, forge-workflow, package-station, sound-recipe-export
  for (const chunk of ['wave-analysis', 'forge-emilia', 'forge-workflow', 'package-station', 'sound-recipe-export']) {
    assert.match(bridgeJs, new RegExp(`\\['chunk',\\s*'${chunk}'\\]`));
  }

  // 4. All three desktop CI jobs pass -DXEN_BUILD_ID
  const buildIdMatches = workflow.match(/-DXEN_BUILD_ID=/g) || [];
  assert.equal(buildIdMatches.length, 3, 'Linux, Windows, and macOS CI builds must all receive -DXEN_BUILD_ID');
});

test('PsyEngine flushes pending rAF-batched parameter changes immediately before noteOn without duplicate sends', () => {
  const src = read('src/post-oct/034-xen-room-psylab.js');
  const start = src.indexOf('class PsyEngine{');
  const end = src.indexOf('/* Offline render of the same processor:', start);
  assert.ok(start > 0 && end > start, 'PsyEngine class definition must be present');

  const posted = [];
  let nextRaf = 1;
  const rafs = new Map();
  const sandbox = {
    Map,
    Array,
    Number,
    Error,
    defaultParams: () => new Array(56).fill(0),
    requestAnimationFrame: (cb) => { const id = nextRaf++; rafs.set(id, cb); return id; },
    cancelAnimationFrame: (id) => { rafs.delete(id); },
    setTimeout: () => 0,
  };
  vm.runInNewContext(`${src.slice(start, end)}; globalThis.PsyEngine = PsyEngine;`, sandbox, { filename: 'psy_engine_extract.js' });

  const engine = new sandbox.PsyEngine({ visual: false });
  engine.node = { port: { postMessage: (m) => posted.push(m) } };

  // Set macro 37 and another param, then immediately trigger noteOn before rAF fires
  engine.setParam(37, 0.82);
  engine.setParam(12, 0.35);
  assert.equal(posted.length, 0, 'setParam stays rAF-batched until frame or noteOn');
  assert.equal(rafs.size, 1, 'rAF scheduled');

  engine.noteOn(1, 440, 0.9);
  assert.equal(rafs.size, 0, 'noteOn cancels pending rAF after flushing');
  assert.deepEqual(JSON.parse(JSON.stringify(posted)), [
    { t: 'p', i: 37, v: 0.82 },
    { t: 'p', i: 12, v: 0.35 },
    { t: 'on', id: 1, hz: 440, vel: 0.9 },
  ]);

  // setAll cancels any pending rAF so stale queued params never arrive after a patch switch
  posted.length = 0;
  engine.setParam(37, 0.11);
  assert.equal(rafs.size, 1);
  engine.setAll(new Array(56).fill(0.5));
  assert.equal(rafs.size, 0, 'setAll cancels pending rAF');
  assert.equal(posted.length, 1);
  assert.equal(posted[0].t, 'all');
});

test('NativeAudioHost + transport + shim: isolates sessions across page reloads and self-heals poisoned clock latches', async () => {
  // 1. C++ contracts: outgoing per-context events carry session ID "s", closeSession tears down only its session, rtLoad resets on empty/closeAll
  const hostH = read('native/desktop/Source/NativeAudioHost.h');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  assert.match(hostH, /void closeSession \(const juce::String& session\);/);
  assert.match(hostCpp, /void NativeAudioHost::closeSession \(const juce::String& session\)/);
  const sStampMatches = hostCpp.match(/o->setProperty \("s", c->session\);/g) || [];
  assert.ok(sStampMatches.length >= 2, 'both raw node events and clock events must stamp session ID "s"');
  assert.match(hostCpp, /deferredLowPri\[i\]\["s"\]\.toString\(\) == c->session/);
  assert.match(hostCpp, /void NativeAudioHost::closeAll\(\)[\s\S]*?deferredLowPri\.clearQuick\(\);[\s\S]*?rtLoad\.store \(0\.0f/);
  assert.match(shellCpp, /else if \(t == "closeSession"\)\s+host\.closeSession \(s\);/);

  // 2. Runtime reload test: transport + shim together reject stale sessionA events reusing cid=1 while forwarding global latency and sessionB events
  let perfNow = 1000;
  const emitted = [];
  const backendListeners = new Map();
  const winListeners = new Map();
  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    Math, Date, Number, String, Array, Object, Map, Set, WeakMap, WeakRef, Promise,
    Error, RangeError, TypeError,
    Uint8Array, Int32Array, Uint32Array, Float32Array, Float64Array, ArrayBuffer, DataView,
    JSON, URL, Blob, DOMException, encodeURIComponent,
    EventTarget: FakeEventTarget,
    Event: class FakeEvent { constructor(type) { this.type = type; } },
    MessageEvent: class FakeMessageEvent { constructor(type, init) { this.type = type; this.data = init?.data; } },
    AudioBuffer: class FakeAudioBuffer {
      constructor({ numberOfChannels = 1, length = 1, sampleRate = 44100 } = {}) {
        this.numberOfChannels = numberOfChannels; this.length = length; this.sampleRate = sampleRate;
        this.duration = length / sampleRate;
        this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      }
      getChannelData(c) { return this._ch[c]; }
    },
    setTimeout, clearTimeout, queueMicrotask,
    performance: { now: () => perfNow, timeOrigin: 1700000000000 },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    localStorage: { getItem: () => '1' },
    __xenNativeAudioInfo: { sampleRate: 44100, outputLatency: 0.01, force: true, worklets: true },
    __JUCE__: {
      backend: {
        addEventListener(ev, fn) { backendListeners.set(ev, fn); },
        emitEvent(ev, msg) { emitted.push({ ev, msg }); },
      },
    },
    addEventListener(t, fn) { if (!winListeners.has(t)) winListeners.set(t, new Set()); winListeners.get(t).add(fn); },
    removeEventListener(t, fn) { winListeners.get(t)?.delete(fn); },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  vm.runInNewContext(read('native/desktop/Resources/native_audio_transport.js'), sandbox, { filename: 'native_audio_transport.js' });
  vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), sandbox, { filename: 'native_audio_shim.js' });

  const sessionB = sandbox.__xenNativeAudioTransport.session;
  assert.ok(typeof sessionB === 'string' && sessionB.length > 0);
  const ctx = new sandbox.AudioContext({ sampleRate: 44100 });
  await ctx.resume();
  assert.equal(ctx._cid, 1);

  const deliver = backendListeners.get('xenNativeAudio');
  assert.equal(typeof deliver, 'function');

  // Inject stale events from a prior 4.5-minute page session (sessionA) with the same cid=1 (exact repro of 274.77043083900224s bug)
  deliver([
    { s: 'stale-session-A', ctx: 1, type: 'clock', frames: 12117376, ageMs: 0, running: true, pressure: 1.0 },
    { ctx: 1, type: 'clock', frames: 12117376, ageMs: 0, running: true, pressure: 1.0 }, // untagged legacy event also dropped by transport
    { type: 'latency', outputLatency: 0.023, baseLatency: 128 / 44100 }, // global event passes through
  ]);
  assert.equal(ctx.currentTime, 0, 'stale sessionA clock must never poison new sessionB context');
  assert.equal(sandbox.__xenNativeAudioPressure || 0, 0, 'stale sessionA pressure must never leak into sessionB');
  assert.ok(Math.abs(ctx.outputLatency - 0.023) < 1e-6, 'global latency event without ctx/s must still apply');

  // Defense-in-depth: direct shim.dispatch with mismatched e.s also ignores stale events
  sandbox.__xenNativeAudioShim.dispatch([
    { s: 'stale-session-A', ctx: 1, type: 'clock', frames: 12117376, ageMs: 0, running: true, pressure: 1.0 },
  ]);
  assert.equal(ctx.currentTime, 0, 'shim.dispatch must reject mismatched session IDs');

  // Legitimate sessionB clock ticks advance currentTime cleanly
  deliver([{ s: sessionB, ctx: 1, type: 'clock', frames: 4096, ageMs: 0, running: true, pressure: 0.4 }]);
  assert.equal(Math.round(ctx.currentTime * 44100), 4096);
  assert.equal(sandbox.__xenNativeAudioPressure, 0.4);

  // 3. Monotonicity self-healing guard: even if _lastTimeFrame is artificially poisoned far ahead (274.77s),
  //    3 consecutive advancing live engine ticks automatically resync currentTime and getOutputTimestamp()
  ctx._lastTimeFrame = 12117376;
  ctx._lastSmoothFrame = 12117376;
  assert.ok(Math.abs(ctx.currentTime - 12117376 / 44100) < 1e-9, 'sanity: poisoned latch initially pins currentTime');

  // 1st and 2nd advancing ticks do not resync prematurely (protects against transient jitter)
  perfNow += 32;
  deliver([{ s: sessionB, ctx: 1, type: 'clock', frames: 5504, ageMs: 0, running: true, pressure: 0 }]);
  perfNow += 32;
  deliver([{ s: sessionB, ctx: 1, type: 'clock', frames: 6912, ageMs: 0, running: true, pressure: 0 }]);
  assert.ok(ctx.currentTime > 200, '2 ticks still wait for 3-tick confirmation');

  // 3rd consecutive advancing tick triggers self-healing resync
  perfNow += 32;
  deliver([{ s: sessionB, ctx: 1, type: 'clock', frames: 8320, ageMs: 0, running: true, pressure: 0 }]);
  const healedSec = ctx.currentTime;
  assert.ok(healedSec >= 8192 / 44100 && healedSec < 1.0, `expected self-healed currentTime near 8320 frames, got ${healedSec}`);
  const healedOut = ctx.getOutputTimestamp().contextTime;
  assert.ok(healedOut < 1.0, `expected self-healed getOutputTimestamp().contextTime < 1s, got ${healedOut}`);

  // Subsequent live ticks continue advancing monotonically
  perfNow += 32;
  deliver([{ s: sessionB, ctx: 1, type: 'clock', frames: 9728, ageMs: 0, running: true, pressure: 0.8 }]);
  assert.ok(ctx.currentTime > healedSec, 'clock continues advancing after resync');
  assert.equal(sandbox.__xenNativeAudioPressure, 0.8);

  // Closing the last running native context resets __xenNativeAudioPressure to 0
  await ctx.close();
  assert.equal(sandbox.__xenNativeAudioPressure, 0, 'closing last native context clears __xenNativeAudioPressure');

  // Page unload sends closeSession for sessionB once (and ignores persisted bfcache pagehide)
  const pagehideFns = [...(winListeners.get('pagehide') || [])];
  assert.ok(pagehideFns.length >= 1, 'transport registers pagehide cleanup');
  pagehideFns.forEach((fn) => fn({ persisted: true }));
  assert.equal(emitted.filter((e) => e.msg.t === 'closeSession').length, 0, 'persisted pagehide does not close session');
  pagehideFns.forEach((fn) => fn({ persisted: false }));
  pagehideFns.forEach((fn) => fn({ persisted: false }));
  const closeSessions = emitted.filter((e) => e.msg.t === 'closeSession');
  assert.equal(closeSessions.length, 1, 'non-persisted unload emits exactly one closeSession');
  assert.equal(closeSessions[0].msg.s, sessionB);
});


