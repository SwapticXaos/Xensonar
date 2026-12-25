'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Brake fix: live 1s recording timer publishes via __XenLiveRecClock without root App setRecordingState storm', () => {
  const recSrc = read('src/audio/03_recorder.js');
  const btnSrc = require('./helpers/load_section.cjs').readTimingAndAdmission();
  const nodalSrc = read('src/rooms/nodal.js');
  const quickSrc = read('src/mix/03_quick_menu__after_eq-core__after_eq-ui.js');

  assert.match(recSrc, /__XenLiveRecClock/);
  assert.match(recSrc, /function\s+Eve\s*\(\s*e\s*\)\s*\{\s*const\s*\{\s*isRecording:\s*t\s*,\s*recordingStartAtRef:\s*n\s*,\s*resolveRecordingDurationMs:\s*a\s*\}\s*=\s*e;[\s\S]{0,520}__XenLiveRecClock\.publish/);
  assert.doesNotMatch(recSrc, /function\s+Eve\s*\(\s*e\s*\)[\s\S]{0,420}setRecordingState/);
  assert.match(btnSrc, /function\s+__XenRecordEnoughButton[\s\S]{0,580}__XenLiveRecClock/);
  assert.match(nodalSrc, /setSummary\(\s*\(?prev\)?\s*=>\s*\(?prev\s*===\s*next\s*\?\s*prev\s*:\s*next\)?\s*\)/);
  assert.match(quickSrc, /audio\.copyToChannel\(\s*pcm\.right\s*,\s*1\s*\);\s*if\s*\(\s*typeof globalThis\.__xenSealAudioBuffer\s*===\s*["']function["']\s*\)\s*globalThis\.__xenSealAudioBuffer\(\s*audio\s*,\s*1\s*\)/);

  // Behavioral check: simulate __XenLiveRecClock & Eve in isolation -> 0 setRecordingState calls
  let setStateCalls = 0;
  let cleared = false;
  let intervalCb = null;
  let releasedTag = null;
  const startMatch = recSrc.match(/const\s+__XenLiveRecClock\s*=/);
  const startIdx = startMatch ? startMatch.index : -1;
  const endMatch = startIdx >= 0 ? recSrc.slice(startIdx).match(/function\s+Fve\s*\(\s*e\s*\)/) : null;
  const endIdx = endMatch ? startIdx + endMatch.index : -1;
  assert.ok(startIdx >= 0 && endIdx > startIdx, 'Expected __XenLiveRecClock + Eve definition');
  const clockSlice = recSrc.slice(startIdx, endIdx);

  const sandbox = {
    globalThis: {},
    performance: { now: () => 1000 },
    window: {
      setInterval(fn) { intervalCb = fn; return 42; },
      clearInterval() { cleared = true; }
    },
    My: (ms) => `00:${String(Math.floor(ms / 1000)).padStart(2, '0')}`,
    kge: () => ({ markReleased(tag) { releasedTag = tag; } })
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(clockSlice, sandbox);

  const ticks = [];
  const unsub = sandbox.__XenLiveRecClock.subscribe((act, ms, lbl) => ticks.push({ act, ms, lbl }));
  let elapsed = 0;
  const stop = sandbox.Eve({
    isRecording: true,
    recordingStartAtRef: { current: 1000 },
    setRecordingState() { setStateCalls++; },
    resolveRecordingDurationMs: () => elapsed
  });
  elapsed = 2350;
  intervalCb();
  assert.equal(setStateCalls, 0, 'Eve must NEVER call root setRecordingState on 1s ticks');
  assert.equal(ticks[ticks.length - 1].ms, 2000);
  assert.equal(ticks[ticks.length - 1].lbl, '00:02');
  stop();
  unsub();
  assert.equal(cleared, true);
  assert.equal(releasedTag, 'recording-duration-display-second-tick-cleared');
  assert.equal(sandbox.__XenLiveRecClock.active, false);
});

test('Brake fix: desktop_bridge.js removes universal html * scrollbar rules and supports Chromium Electron shell', async () => {
  const bridgeSrc = read('native/desktop/Resources/desktop_bridge.js');
  assert.doesNotMatch(bridgeSrc, /html \*\{scrollbar-color/, 'Must not apply universal html * scrollbar rule');
  assert.doesNotMatch(bridgeSrc, /html \*::-webkit-scrollbar/, 'Must not apply universal html *::-webkit-scrollbar rule');

  const headChildren = [];
  const savedCalls = [];
  const fakeHead = {
    appendChild(el) {
      const idx = headChildren.indexOf(el);
      if (idx >= 0) headChildren.splice(idx, 1);
      el.parentNode = fakeHead;
      headChildren.push(el);
    },
    get lastElementChild() { return headChildren[headChildren.length - 1] || null; }
  };
  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
    Promise,
    Uint8Array,
    Float32Array,
    Blob,
    Event,
    EventTarget,
    WeakMap,
    Set,
    Map,
    URL: { createObjectURL: () => 'blob:http://127.0.0.1:47613/tap' },
    AudioNode: { prototype: { connect() {}, disconnect() {} } },
    navigator: { platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/134.0.0.0' },
    localStorage: { getItem: () => null, setItem() {} },
    document: {
      readyState: 'complete',
      documentElement: { style: {}, classList: { contains: () => false, add() {}, remove() {} } },
      head: fakeHead,
      getElementById: (id) => headChildren.find((c) => c.id === id) || null,
      createElement: (tag) => ({ tag, id: '', textContent: '', style: {} }),
      addEventListener() {},
      removeEventListener() {}
    },
    __xenDesktopToken: 'tok-chromium',
    __xenDesktopRuntime: 'electron',
    __xenDesktopSelfTest: true,
    __xenElectronSaveFile: async (name, bytes, headers) => {
      savedCalls.push({ name, len: bytes.byteLength, headers });
      return { ok: true, name, bytes: bytes.byteLength };
    },
    __JUCE__: { backend: { addEventListener() {}, emitEvent() {} }, postMessage() {} },
    addEventListener() {},
    removeEventListener() {}
  };
  sandbox.window = sandbox;

  vm.runInNewContext(bridgeSrc, sandbox, { filename: 'desktop_bridge.js' });
  assert.equal(sandbox.__XenDesktop.isDesktop, true);
  assert.equal(sandbox.__XenDesktop.shell, 'chromium');

  const injectedCss = headChildren.map((c) => c.textContent || '').join('\n');
  assert.match(
    injectedCss,
    /\[data-xen-drag-zone\]\{-webkit-app-region:drag;app-region:drag\}/,
    'Desktop header drag zone must enable native compositor app-region drag (required on Linux Wayland)'
  );
  assert.match(
    injectedCss,
    /\[data-xen-drag-zone\] :is\(button,a,select,input,textarea,label,\[role=button\],\[role=menu\],\[role=dialog\],\[contenteditable=true\],\[data-xen-no-drag\]\)\{-webkit-app-region:no-drag;app-region:no-drag\}/,
    'Interactive controls inside the desktop drag zone must opt out with no-drag'
  );

  const saveRes = await sandbox.__XenDesktop.saveFile('test.wav', new Uint8Array([1, 2, 3, 4]), { 'X-Xen-Selftest': '1' });
  assert.equal(saveRes.ok, true);
  assert.equal(savedCalls.length, 1);
  assert.equal(savedCalls[0].name, 'test.wav');
  assert.equal(savedCalls[0].len, 4);
});

test('Chromium Desktop Shell & JUCE --engine-only C++ Studio Sidecar contracts', () => {
  const mainCpp = read('native/desktop/Source/Main.cpp');
  const localSrvCpp = read('native/desktop/Source/LocalServer.cpp');
  const elMain = read('native/desktop/electron/main.js');
  const elPreload = read('native/desktop/electron/preload.js');
  const launcher = read('native/desktop/electron/launcher.sh');
  const selfTest = read('native/desktop/tests/selftest_chromium.js');
  const workflow = read('.github/workflows/desktop.yml');
  const postinst = read('native/desktop/packaging/linux/postinst');
  const installSh = read('native/desktop/packaging/linux/install.sh');

  // C++ sidecar contracts
  assert.match(localSrvCpp, /path == "\/__xen_rpc"/);
  assert.match(localSrvCpp, /path == "\/__xen_pcm"/);
  assert.match(mainCpp, /class EngineSidecarBridge/);
  assert.match(mainCpp, /--engine-only/);
  assert.match(mainCpp, /XEN-ENGINE-READY /);
  assert.match(mainCpp, /XEN-ENGINE-EVENT /);
  assert.match(mainCpp, /req\.path == "\/__xen_rpc"/);
  assert.match(mainCpp, /req\.path == "\/__xen_pcm"/);
  assert.match(mainCpp, /startParentWatch\s*\(\)/);

  // Electron Pro-Audio Chromium shell contracts
  assert.match(elMain, /autoplay-policy.*no-user-gesture-required/);
  assert.match(elMain, /disable-background-timer-throttling/);
  assert.match(elMain, /disable-backgrounding-occluded-windows/);
  assert.match(elMain, /disable-renderer-backgrounding/);
  assert.match(elMain, /backgroundThrottling:\s*false/);
  assert.match(elMain, /--engine-only/);
  assert.match(elPreload, /__xenDesktopRuntime = 'electron'/);
  assert.match(elPreload, /forceOff:\s*true/);
  assert.match(elPreload, /\/__xen_rpc/);
  assert.match(launcher, /chrome-sandbox/);
  assert.match(launcher, /XenSonar-Engine/);

  // CI & Linux packaging contracts
  assert.match(selfTest, /crossOriginIsolated === true/);
  assert.match(selfTest, /__xenSelfTestReport\(r\)/);
  assert.match(workflow, /Chromium Electron shell \+ self-test \(Linux\)/);
  assert.match(workflow, /selftest_linux_chromium\.txt/);
  assert.match(workflow, /\/opt\/xensonar/);
  assert.match(postinst, /chmod 4755 \/opt\/xensonar\/chrome-sandbox/);
  assert.match(installSh, /SCRIPT_DIR\}\/runtime/);
});
