'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const {
  ROOT,
  getSectionFiles,
  readSection,
  readWaveUiMain,
  readSpaintMain,
  readBassAndRack,
  readNodalRoom,
} = require('./helpers/load_section.cjs');

test('Decomposed Wave UI, Spectral Paint, Bass/Rack, and Nodal Room modules stay well under 140 KB', () => {
  const maxBytes = 140 * 1024;
  const targets = [
    'src/post-oct/015d-xen-wave-ui-w01.js',
    'src/post-oct/015d-xen-wave-ui-overlays-and-edits-w01.js',
    'src/post-oct/015d-xen-wave-spaint-strokes-and-overlay-w01.js',
    'src/post-oct/015d-xen-wave-spaint-cursor-and-layers-w01.js',
    'src/rhythm/02_bass_and_rack.js',
    'src/rhythm/02a_session_power_and_room_shell.js',
    'src/rooms/nodal.js',
    'src/rooms/02_nodal_room_playfield_and_gate.js',
  ];

  for (const rel of targets) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing split module: ${rel}`);
    const size = fs.statSync(abs).size;
    assert.ok(
      size <= maxBytes,
      `${rel} is ${(size / 1024).toFixed(1)} KB, expected <= ${(maxBytes / 1024).toFixed(0)} KB`
    );
  }
});

test('Manifest section ordering and complete JS syntax hold for all decomposed chunks', () => {
  const sections = [
    'js-015d-xen-chunk-wave-editor-ui',
    'js-015d2-xen-chunk-wave-spaint',
    'js-020-xen-room-nodal',
  ];
  for (const id of sections) {
    const code = readSection(id);
    assert.doesNotThrow(() => new vm.Script(code, { filename: `${id}.js` }), `Invalid JS syntax in ${id}`);
  }

  const mainFiles = getSectionFiles('js-010-main-bundle');
  const idx02 = mainFiles.indexOf('src/rhythm/02_bass_and_rack.js');
  const idx02a = mainFiles.indexOf('src/rhythm/02a_session_power_and_room_shell.js');
  const idx02b = mainFiles.indexOf('src/rhythm/02b_room_shell_and_playfield_handlers.js');
  assert.ok(idx02 >= 0 && idx02a === idx02 + 1 && idx02b === idx02 + 2, 'Bass/Rack sequential order must be preserved');

  // Verify load_section helpers assemble expected cross-slice symbols cleanly
  const waveUi = readWaveUiMain();
  assert.doesNotThrow(() => new vm.Script(waveUi, { filename: 'wave-ui-main.js' }));
  assert.match(waveUi, /\bclass\s+Editor\b/);
  assert.match(waveUi, /\bcachedCanvasRect\s*\(/);
  assert.match(waveUi, /\bopen\s*\(\s*\{/);

  const spaint = readSpaintMain();
  assert.doesNotThrow(() => new vm.Script(spaint, { filename: 'spaint-main.js' }));
  assert.match(spaint, /\bstartStroke\s*\(/);
  assert.match(spaint, /\busesFastSprite\s*\(/);
  assert.match(spaint, /\breopenAppliedLayers\s*\(/);

  const bassRack = readBassAndRack();
  assert.match(bassRack, /\bfunction\s+__f48GetDrumRack\b/);
  assert.match(bassRack, /\bfunction\s+__XenQuietCorePower\b/);
  assert.match(bassRack, /\b__XenRoomErrorBoundary\b/);

  const nodal = readNodalRoom();
  assert.match(nodal, /\bfunction\s+NodalSoundDesigner\b/);
  assert.match(nodal, /\bfunction\s+MyzelCosmosReadout\b/);
  assert.match(nodal, /\bfunction\s+NodalRoomHeader\b/);
  assert.match(nodal, /\bfunction\s+NodalGate\b/);
});
