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

test('CORE-ABI-01: CLAP 1.2 plugin exports clap_entry with external linkage and microtonal tuning', () => {
  const clapSrc = read('native/plugin/clap/xensonar_psylab_clap.cpp');
  assert.match(clapSrc, /CLAP_EXPORT\s+extern\s+const\s+clap_plugin_entry_t\s+clap_entry/, 'clap_entry exported with extern linkage');
  assert.match(clapSrc, /CLAP_NOTE_EXPRESSION_TUNING/, 'supports CLAP per-note microtonal tuning');
  assert.match(clapSrc, /CLAP_EXT_AUDIO_PORTS/, 'exposes audio-ports extension');
  assert.match(clapSrc, /CLAP_EXT_NOTE_PORTS/, 'exposes note-ports extension');
  assert.match(clapSrc, /CLAP_EXT_PARAMS/, 'exposes params extension');
  assert.match(clapSrc, /CLAP_EXT_STATE/, 'exposes state extension');
  assert.match(clapSrc, /xg_psylab_process_stereo/, 'routes audio through shared xg_c_api');

  const clapCmake = read('native/plugin/clap/CMakeLists.txt');
  assert.match(clapCmake, /XenSonarPsyLab_clap/, 'CLAP CMake target defined');
  assert.match(clapCmake, /SUFFIX "\.clap"/, 'outputs .clap module');

  const graphCmake = read('native/graph/CMakeLists.txt');
  assert.match(graphCmake, /xg_c_api\.cpp/, 'xg_c_api.cpp compiled into libxg');
  assert.match(graphCmake, /POSITION_INDEPENDENT_CODE ON/, 'libxg built with PIC for shared plugin linking');
  assert.match(graphCmake, /xg_core_abi_and_clap/, 'C++ verification test registered in CTest');
});

test('CORE-ABI-01: WASM bridge script exports all C ABI entrypoints', () => {
  const sh = read('tools/native/build_xg_wasm.sh');
  for (const sym of [
    '_xg_api_version',
    '_xg_psylab_create',
    '_xg_psylab_note_on_hz',
    '_xg_psylab_process_stereo',
    '_xg_psylab_save_state',
    '_xg_psylab_load_state',
    '_xg_dsp_morph_xmrp_v1',
    '_xg_dsp_spectrogram_xspc_v1',
    '_xg_wasm_stretch_flat'
  ]) {
    assert.ok(sh.includes(sym), `WASM build script exports ${sym}`);
  }
});
