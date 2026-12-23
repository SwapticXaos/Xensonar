'use strict';

/**
 * Shared test helper for reading manifest-defined bundle sections (`source-manifest.json`).
 *
 * Allows unit and architecture tests to inspect a logical room or subsystem
 * (such as Material Forge `js-019-xen-room-lab`, Canonical `js-018-xen-room-canonical`,
 * or Wave Spectral Paint `js-015d2-xen-chunk-wave-spaint`) without coupling to
 * monolithic single-file layouts.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');

function loadManifest() {
  return JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
}

function getSectionFiles(sectionId) {
  const manifest = loadManifest();
  const sec = manifest.sources.find((s) => s.id === sectionId);
  if (!sec) throw new Error(`Section not found in source-manifest.json: ${sectionId}`);
  return sec.files.slice();
}

function readSection(sectionId, separator = '\n') {
  return getSectionFiles(sectionId)
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readLabRoom() {
  return readSection('js-019-xen-room-lab');
}

function readCanonicalRoom() {
  return readSection('js-018-xen-room-canonical');
}

function getSpaintMainFiles() {
  return getSectionFiles('js-015d2-xen-chunk-wave-spaint').filter(
    (rel) => /015d-xen-wave-spaint-(w01|ui-controls-w01|donor-and-partials-w01|stamps-and-render-w01|strokes-and-overlay-w01|cursor-and-layers-w01)\.js$/.test(rel)
  );
}

function readSpaintMain(separator = '\n') {
  return getSpaintMainFiles()
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function getWaveUiMainFiles() {
  return getSectionFiles('js-015d-xen-chunk-wave-editor-ui').filter(
    (rel) => /015d-xen-wave-ui-(w01|overlays-and-edits-w01|fx-and-transport-w01|transfer-and-analysis-w01)\.js$/.test(rel)
  );
}

function readWaveUiMain(separator = '\n') {
  return getWaveUiMainFiles()
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readVoiceAndRfl(separator = '\n') {
  return [
    'src/audio/01_voice_and_rfl_ownership.js',
    'src/audio/01b_material_library_and_rfl_bank.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readBassAndRack(separator = '\n') {
  return [
    'src/rhythm/02_bass_and_rack.js',
    'src/rhythm/02a_session_power_and_room_shell.js',
    'src/rhythm/02b_room_shell_and_playfield_handlers.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readEntrophonBackend(separator = '\n') {
  return [
    'src/audio/entrophon/02_worklet_and_voice_backend.js',
    'src/audio/entrophon/02b_particle_fx_and_async_samples.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readLiveVoiceRuntime(separator = '\n') {
  return [
    'src/audio/05_live_voice_runtime.js',
    'src/audio/05b_wave_starter_attack_and_direct_synth.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readQuickMenuCore(separator = '\n') {
  return [
    'src/mix/03_quick_menu__before_eq-core.js',
    'src/mix/03b_one_shot_assignments_and_worker.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readTimingAndAdmission(separator = '\n') {
  return [
    'src/runtime/instrument/05_timing_and_admission.js',
    'src/runtime/instrument/05b_recipe_zip_and_export_runtime.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readMyzel(separator = '\n') {
  return [
    'src/myzel/01_effect_mapping.js',
    'src/myzel/01b_resonance_hud_and_loop_bridge.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readNodalRoom() {
  return readSection('js-020-xen-room-nodal');
}

function readMultitrackRoom() {
  return readSection('js-020b-xen-room-multitrack');
}

function readSpaintChunk() {
  return readSection('js-015d2-xen-chunk-wave-spaint');
}

module.exports = {
  ROOT,
  loadManifest,
  getSectionFiles,
  readSection,
  readLabRoom,
  readCanonicalRoom,
  readNodalRoom,
  getSpaintMainFiles,
  readSpaintMain,
  getWaveUiMainFiles,
  readWaveUiMain,
  readVoiceAndRfl,
  readBassAndRack,
  readEntrophonBackend,
  readLiveVoiceRuntime,
  readQuickMenuCore,
  readTimingAndAdmission,
  readMyzel,
  readMultitrackRoom,
  readSpaintChunk,
};
