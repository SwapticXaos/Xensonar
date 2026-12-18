'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function parseJsPsyLabParams() {
  const src = read('src/post-oct/034-xen-room-psylab.js');
  const start = src.indexOf('const PARAMS=[');
  assert.ok(start > 0, 'PARAMS block found in 034-xen-room-psylab.js');
  const end = src.indexOf('const NPAR=56', start);
  assert.ok(end > start, 'NPAR=56 marker found');
  const block = src.slice(start, end);
  const re = /\[\s*(\d+)\s*,\s*'([^']+)'\s*,\s*'([^']*)'\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*'([^']+)'\s*,\s*'([^']*)'\s*,\s*'([^']+)'\s*\]/g;
  const rows = [];
  let m;
  while ((m = re.exec(block)) !== null) {
    rows.push({
      index: Number(m[1]),
      key: m[2],
      min: Number(m[4]),
      max: Number(m[5]),
      def: Number(m[6]),
      curve: m[7]
    });
  }
  return rows;
}

function parseCAbiPsyLabParams() {
  const src = read('native/graph/xg_c_api.cpp');
  const start = src.indexOf('kPsyParams = {{');
  assert.ok(start > 0, 'kPsyParams table found in xg_c_api.cpp');
  const end = src.indexOf('}};', start);
  const block = src.slice(start, end);
  const re = /\{\s*(\d+)\s*,\s*"([^"]+)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*"([^"]*)"\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*(XG_CURVE_\w+)\s*\}/g;
  const rows = [];
  let m;
  while ((m = re.exec(block)) !== null) {
    rows.push({
      index: Number(m[1]),
      key: m[2],
      min: Number(m[6]),
      max: Number(m[7]),
      def: Number(m[8]),
      curve: m[9]
    });
  }
  return rows;
}

test('CORE-ABI-01: xg_c_api PsyLab 56-parameter table matches JS Room IV source of truth', () => {
  const jsRows = parseJsPsyLabParams();
  const cRows = parseCAbiPsyLabParams();
  assert.equal(jsRows.length, 56, 'JS PsyLab has 56 parameters');
  assert.equal(cRows.length, 56, 'C ABI PsyLab has 56 parameters');
  const curveMap = { lin: 'XG_CURVE_LINEAR', exp: 'XG_CURVE_EXP', cube: 'XG_CURVE_CUBE' };

  for (let i = 0; i < 56; i++) {
    assert.equal(cRows[i].index, i, `index ${i}`);
    assert.equal(cRows[i].key, jsRows[i].key, `key parity at ${i}`);
    assert.ok(Math.abs(cRows[i].min - jsRows[i].min) < 1e-9, `min parity at ${i}`);
    assert.ok(Math.abs(cRows[i].max - jsRows[i].max) < 1e-9, `max parity at ${i}`);
    assert.ok(Math.abs(cRows[i].def - jsRows[i].def) < 1e-9, `default parity at ${i}`);
    assert.equal(cRows[i].curve, curveMap[jsRows[i].curve], `curve parity at ${i}`);
  }
});

test('CORE-ABI-01: xg_c_api native worklet inventory matches xg_native_worklets.cpp', () => {
  const nwSrc = read('native/graph/xg_native_worklets.cpp');
  const fnStart = nwSrc.indexOf('bool isNativeWorkletName');
  const fnEnd = nwSrc.indexOf('}', fnStart);
  const nwNames = [...nwSrc.slice(fnStart, fnEnd).matchAll(/name == "([^"]+)"/g)].map(m => m[1]);

  const cSrc = read('native/graph/xg_c_api.cpp');
  const arrStart = cSrc.indexOf('kNativeWorkletNames[] = {');
  const arrEnd = cSrc.indexOf('};', arrStart);
  const cNames = [...cSrc.slice(arrStart, arrEnd).matchAll(/"([^"]+)"/g)].map(m => m[1]);

  assert.equal(nwNames.length, 13, '13 native worklets in xg_native_worklets.cpp');
  assert.deepEqual(cNames, nwNames, 'C ABI worklet inventory matches xg_native_worklets.cpp exactly');
});

test('CORE-ABI-01: xg_c_api Myzel-G 28-param & 11-organ-kind tables match xg_native_myzel.cpp', () => {
  const myzelSrc = read('native/graph/xg_native_myzel.cpp');
  const pStart = myzelSrc.indexOf('kParamNames[P_Count] = {');
  const pEnd = myzelSrc.indexOf('};', pStart);
  const myzelParams = [...myzelSrc.slice(pStart, pEnd).matchAll(/"([^"]+)"/g)].map(m => m[1]);

  const kStart = myzelSrc.indexOf('kKindNames[kKindCount] = {');
  const kEnd = myzelSrc.indexOf('};', kStart);
  const myzelKinds = [...myzelSrc.slice(kStart, kEnd).matchAll(/"([^"]+)"/g)].map(m => m[1]);

  const cSrc = read('native/graph/xg_c_api.cpp');
  const cpStart = cSrc.indexOf('kMyzelParams = {{');
  const cpEnd = cSrc.indexOf('}};', cpStart);
  const cpRe = /\{\s*(\d+)\s*,\s*"([^"]+)"\s*,/g;
  const cParams = [...cSrc.slice(cpStart, cpEnd).matchAll(cpRe)].map(m => ({ index: Number(m[1]), key: m[2] }));

  const ckStart = cSrc.indexOf('kMyzelOrganKinds[kMyzelOrganKindCount] = {');
  const ckEnd = cSrc.indexOf('};', ckStart);
  const cKinds = [...cSrc.slice(ckStart, ckEnd).matchAll(/"([^"]+)"/g)].map(m => m[1]);

  assert.equal(myzelParams.length, 28, 'NativeMyzelGProcessor has 28 params');
  assert.equal(cParams.length, 28, 'C ABI Myzel-G has 28 params');
  for (let i = 0; i < 28; i++) {
    assert.equal(cParams[i].index, i, `Myzel param index ${i}`);
    assert.equal(cParams[i].key, myzelParams[i], `Myzel param key parity at ${i}`);
  }
  assert.equal(myzelKinds.length, 11, 'NativeMyzelGProcessor has 11 organ kinds');
  assert.deepEqual(cKinds, myzelKinds, 'C ABI Myzel-G organ kinds match NativeMyzelGProcessor exactly');
});

test('CORE-ABI-01: Multi-plugin XenSonar.clap bundle exports PsyLab + Myzel-G and is wired in Desktop CI', () => {
  const bundleSrc = read('native/plugin/clap/xensonar_clap_bundle.cpp');
  assert.match(bundleSrc, /CLAP_EXPORT\s+extern\s+const\s+clap_plugin_entry_t\s+clap_entry/, 'bundle exports clap_entry with extern linkage');
  assert.match(bundleSrc, /return\s+2u?;/, 'bundle exports 2 plugins');
  assert.match(bundleSrc, /xensonar_clap::psyLabDescriptor/, 'bundle exposes PsyLab descriptor');
  assert.match(bundleSrc, /xensonar_clap::myzelGDescriptor/, 'bundle exposes Myzel-G descriptor');

  const psyClap = read('native/plugin/clap/xensonar_psylab_clap.cpp');
  assert.match(psyClap, /CLAP_NOTE_EXPRESSION_TUNING/, 'PsyLab CLAP supports per-note microtonal tuning');
  assert.match(psyClap, /CLAP_EXT_AUDIO_PORTS/, 'PsyLab CLAP exposes audio-ports');
  assert.match(psyClap, /CLAP_EXT_NOTE_PORTS/, 'PsyLab CLAP exposes note-ports');
  assert.match(psyClap, /CLAP_EXT_PARAMS/, 'PsyLab CLAP exposes params');
  assert.match(psyClap, /CLAP_EXT_STATE/, 'PsyLab CLAP exposes state');
  assert.match(psyClap, /xg_psylab_process_stereo/, 'PsyLab CLAP routes audio through shared xg_c_api');

  const myzelClap = read('native/plugin/clap/xensonar_myzel_clap.cpp');
  assert.match(myzelClap, /com\.xensonar\.myzelg/, 'Myzel-G CLAP plugin ID present');
  assert.match(myzelClap, /CLAP_NOTE_EXPRESSION_TUNING/, 'Myzel-G CLAP supports per-note microtonal tuning');
  assert.match(myzelClap, /CLAP_EXT_STATE/, 'Myzel-G CLAP exposes state');
  assert.match(myzelClap, /xg_myzel_process_stereo/, 'Myzel-G CLAP routes audio through shared xg_c_api');

  const clapCmake = read('native/plugin/clap/CMakeLists.txt');
  assert.match(clapCmake, /XenSonar_clap/, 'CLAP multi-plugin CMake target defined');
  assert.match(clapCmake, /XENSONAR_CLAP_BUNDLE=1/, 'enables multi-plugin bundle mode');
  assert.match(clapCmake, /SUFFIX "\.clap"/, 'outputs .clap module');

  const graphCmake = read('native/graph/CMakeLists.txt');
  assert.match(graphCmake, /xg_c_api\.cpp/, 'xg_c_api.cpp compiled into libxg');
  assert.match(graphCmake, /POSITION_INDEPENDENT_CODE ON/, 'libxg built with PIC for shared plugin linking');
  assert.match(graphCmake, /xg_core_abi_and_clap/, 'C++ verification test registered in CTest');

  const ci = read('.github/workflows/desktop.yml');
  assert.match(ci, /XenSonar-CLAP-Linux-x86_64\.tar\.gz/, 'Linux CI packages XenSonar.clap');
  assert.match(ci, /XenSonar-CLAP-Windows-x64\.zip/, 'Windows CI packages XenSonar.clap');
  assert.match(ci, /XenSonar-CLAP-macOS-universal\.zip/, 'macOS CI packages universal XenSonar.clap');
  assert.match(ci, /xg_core_abi_and_clap/, 'Linux CI runs native C++ ABI + CLAP host verification');
});

test('CORE-ABI-01: Windows native desktop unlocks all 13 C++20 worklets without JSC', () => {
  const hostH = read('native/desktop/Source/NativeAudioHost.h');
  assert.match(hostH, /static\s+bool\s+hasWorklets\s*\(\)\s*\{\s*return\s+true;\s*\}/, 'hasWorklets() unlocked for all platforms');
  assert.match(hostH, /static\s+bool\s+hasJscWorklets\s*\(\)/, 'hasJscWorklets() distinguishes JSC fallback');
  assert.match(hostH, /static\s+uint32_t\s+nativeWorkletCount\s*\(\)\s*\{\s*return\s+13u;\s*\}/, 'exposes 13 native C++20 worklets');

  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  assert.match(shellCpp, /nativeWorklets:/, 'ShellComponent reports nativeWorklets count');
  assert.match(shellCpp, /jscWorklets:/, 'ShellComponent reports jscWorklets availability');
});

test('CORE-ABI-01: WASM bridge script exports PsyLab, Myzel-G, and offline C ABI entrypoints', () => {
  const sh = read('tools/native/build_xg_wasm.sh');
  for (const sym of [
    '_xg_api_version',
    '_xg_psylab_create',
    '_xg_psylab_note_on_hz',
    '_xg_psylab_process_stereo',
    '_xg_psylab_save_state',
    '_xg_psylab_load_state',
    '_xg_myzel_create',
    '_xg_myzel_set_stage',
    '_xg_myzel_note_on_hz',
    '_xg_myzel_process_stereo',
    '_xg_myzel_save_state',
    '_xg_myzel_load_state',
    '_xg_dsp_morph_xmrp_v1',
    '_xg_dsp_spectrogram_xspc_v1',
    '_xg_wasm_stretch_flat'
  ]) {
    assert.ok(sh.includes(sym), `WASM build script exports ${sym}`);
  }
});

test('CORE-ABI-01 / WASM-01: __XenCoreWasm bridge handles cold fallback, stretchHybrid, PsyLab, Myzel-G, and zero memory leaks', () => {
  const vm = require('node:vm');
  const bridgeSrc = read('src/audio/00b_wasm_core_bridge.js');
  const manifest = JSON.parse(read('source-manifest.json'));
  const allManifestFiles = (manifest.sources || []).flatMap(entry => entry.files || []);
  assert.ok(allManifestFiles.includes('src/audio/00b_wasm_core_bridge.js'), '00b_wasm_core_bridge.js registered in source-manifest.json');

  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(bridgeSrc, sandbox);
  const bridge = sandbox.__XenCoreWasm;
  assert.ok(bridge, '__XenCoreWasm attached to globalThis');

  // Cold by default: safe fallback when detached
  assert.equal(bridge.isReady(), false);
  assert.deepEqual({ ...bridge.info() }, { ready: false, abiVersion: 0, capabilities: 0, nativeWorklets: 0 });
  assert.equal(bridge.stretchHybrid([new Float32Array([0.1, 0.2])], 48000), null);
  assert.equal(bridge.createPsyLab(48000), null);
  assert.equal(bridge.createMyzel(48000), null);

  // Rejects unsupported ABI version
  assert.throws(() => bridge.attachModule({
    _xg_api_version: () => 99,
    _xg_wasm_alloc: () => 16,
    _xg_wasm_free: () => {},
    HEAPU8: new Uint8Array(64)
  }), /Unsupported XenCoreWasm ABI version/);

  // Synthetic WASM linear-memory allocator with leak tracking
  const mem = new ArrayBuffer(65536);
  const heapU8 = new Uint8Array(mem);
  const activeAllocs = new Map();
  let bump = 16;
  let nextHandle = 1;
  const psyState = new Map();
  const myzelState = new Map();
  let failNextStretch = false;

  const mockWasm = {
    HEAPU8: heapU8,
    _xg_api_version: () => 1,
    _xg_engine_capabilities: () => 0xFF,
    _xg_native_worklet_count: () => 13,
    _xg_wasm_alloc(bytes) {
      const aligned = (bytes + 7) & ~7;
      const ptr = bump;
      bump += Math.max(8, aligned);
      activeAllocs.set(ptr, aligned);
      return ptr;
    },
    _xg_wasm_free(ptr) {
      assert.ok(activeAllocs.has(ptr), `freeing valid pointer ${ptr}`);
      activeAllocs.delete(ptr);
    },
    _xg_wasm_stretch_flat(inPtr, nCh, nFr, sr, time, pitch, sens, flags, outPtrSlot, outFramesSlot) {
      if (failNextStretch) return -2;
      const outFr = Math.max(1, Math.round(nFr * time));
      const outPtr = this._xg_wasm_alloc(nCh * outFr * 4);
      const src = new Float32Array(mem, inPtr, nCh * nFr);
      const dst = new Float32Array(mem, outPtr, nCh * outFr);
      for (let c = 0; c < nCh; c++) {
        for (let i = 0; i < outFr; i++) {
          dst[c * outFr + i] = src[c * nFr + Math.min(nFr - 1, i)] * 0.5 + (flags & 2 ? 0.01 : 0);
        }
      }
      const dv = new DataView(mem);
      dv.setUint32(outPtrSlot, outPtr, true);
      dv.setUint32(outFramesSlot, outFr, true);
      return 0;
    },
    _xg_psylab_create(sr, fxIn) {
      const h = nextHandle++;
      psyState.set(h, { sr, fxIn, params: new Map(), notes: new Map() });
      return h;
    },
    _xg_psylab_destroy(h) { psyState.delete(h); },
    _xg_psylab_set_param(h, idx, val) { psyState.get(h).params.set(idx, val); },
    _xg_psylab_get_param(h, idx) { return psyState.get(h).params.get(idx) ?? 0; },
    _xg_psylab_note_on_hz(h, id, hz, vel) { psyState.get(h).notes.set(id, { hz, vel }); },
    _xg_psylab_note_bend_hz(h, id, hz) { psyState.get(h).notes.get(id).hz = hz; },
    _xg_psylab_note_off(h, id) { psyState.get(h).notes.delete(id); },
    _xg_psylab_process_stereo(h, _inL, _inR, outL, outR, n) {
      const val = psyState.get(h).notes.size > 0 ? 0.25 : 0;
      new Float32Array(mem, outL, n).fill(val);
      if (outR) new Float32Array(mem, outR, n).fill(-val);
    },
    _xg_myzel_create(sr) {
      const h = nextHandle++;
      myzelState.set(h, { sr, params: new Map(), stages: new Map(), hz: 0 });
      return h;
    },
    _xg_myzel_destroy(h) { myzelState.delete(h); },
    _xg_myzel_set_param(h, idx, val) { myzelState.get(h).params.set(idx, val); },
    _xg_myzel_get_param(h, idx) { return myzelState.get(h).params.get(idx) ?? 0; },
    _xg_myzel_set_stage(h, slot, kind, str, x, y) { myzelState.get(h).stages.set(slot, { kind, str, x, y }); },
    _xg_myzel_note_on_hz(h, hz) { myzelState.get(h).hz = hz; },
    _xg_myzel_note_bend_hz(h, hz) { myzelState.get(h).hz = hz; },
    _xg_myzel_note_off(h) { myzelState.get(h).hz = 0; },
    _xg_myzel_process_stereo(h, outL, outR, n) {
      const val = myzelState.get(h).hz > 0 ? 0.125 : 0;
      new Float32Array(mem, outL, n).fill(val);
      if (outR) new Float32Array(mem, outR, n).fill(val);
    }
  };

  const info = bridge.attachModule(mockWasm);
  assert.deepEqual({ ...info }, { ready: true, abiVersion: 1, capabilities: 0xFF, nativeWorklets: 13 });
  assert.equal(bridge.isReady(), true);

  // stretchHybrid planar roundtrip + zero leaked allocations
  const ch0 = new Float32Array([0.2, 0.4, 0.6, 0.8]);
  const ch1 = new Float32Array([-0.2, -0.4, -0.6, -0.8]);
  const res = bridge.stretchHybrid([ch0, ch1], 48000, { time: 1.5, formant: true });
  assert.equal(res.engine, 'wasm-core');
  assert.equal(res.frames, 6);
  assert.equal(res.channels.length, 2);
  assert.ok(Math.abs(res.channels[0][0] - 0.11) < 1e-6);
  assert.ok(Math.abs(res.channels[1][0] - (-0.09)) < 1e-6);
  assert.equal(activeAllocs.size, 0, 'zero leaked WASM allocations after stretchHybrid');

  // Error path still frees all temporary buffers
  failNextStretch = true;
  assert.equal(bridge.stretchHybrid([ch0], 48000), null);
  assert.equal(activeAllocs.size, 0, 'zero leaked WASM allocations after failed stretchHybrid');
  failNextStretch = false;

  // PsyLab lifecycle & stereo processing
  const psy = bridge.createPsyLab(48000, false);
  psy.setParam(10, 0.75);
  assert.equal(psy.getParam(10), 0.75);
  psy.noteOnHz(1, 330, 0.9);
  psy.noteBendHz(1, 345);
  const outL = new Float32Array(16);
  const outR = new Float32Array(16);
  psy.processStereo(outL, outR);
  assert.equal(outL[0], 0.25);
  assert.equal(outR[0], -0.25);
  assert.equal(activeAllocs.size, 0, 'zero leaked allocations after PsyLab processStereo');
  psy.noteOff(1);
  psy.destroy();
  psy.destroy(); // idempotent
  assert.equal(psyState.size, 0, 'PsyLab handle destroyed cleanly');

  // Myzel-G lifecycle & stereo processing
  const myz = bridge.createMyzel(48000);
  myz.setParam(10, 0.6);
  assert.equal(myz.getParam(10), 0.6);
  myz.setStage(0, 1, 0.5, 0.4, 0.6);
  myz.noteOnHz(220, 0.8);
  myz.processStereo(outL, outR);
  assert.equal(outL[0], 0.125);
  assert.equal(outR[0], 0.125);
  assert.equal(activeAllocs.size, 0, 'zero leaked allocations after Myzel processStereo');
  myz.noteOff();
  myz.destroy();
  myz.destroy();
  assert.equal(myzelState.size, 0, 'Myzel handle destroyed cleanly');

  bridge.detachModule();
  assert.equal(bridge.isReady(), false);
});

