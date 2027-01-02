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

const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function readSection(sectionId, separator = '\n') {
  return getSectionFiles(sectionId)
    .map((rel) => {
      const abs = path.join(ROOT, rel);
      return rel.endsWith('.ts') ? compileOne(abs) : fs.readFileSync(abs, 'utf8');
    })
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
    (rel) =>
      rel.endsWith('.ts') ||
      /015d-xen-wave-spaint-(w01|ui-controls-w01|donor-and-partials-w01|stamps-and-render-w01|strokes-and-overlay-w01|layers-ui-w01|cursor-and-layers-w01)\.js$/.test(rel)
  );
}

function readSpaintMain(separator = '\n') {
  return getSpaintMainFiles()
    .map((rel) => {
      const abs = path.join(ROOT, rel);
      return rel.endsWith('.ts') ? compileOne(abs) : fs.readFileSync(abs, 'utf8');
    })
    .join(separator);
}

function getWaveUiMainFiles() {
  return getSectionFiles('js-015d-xen-chunk-wave-editor-ui').filter(
    (rel) =>
      rel.endsWith('.ts') ||
      /015d-xen-wave-ui-(w01|overlays-and-edits-w01|fx-and-transport-w01|transfer-and-analysis-w01|structure-and-project-w01)\.js$/.test(rel)
  );
}

function readWaveUiMain(separator = '\n') {
  return getWaveUiMainFiles()
    .map((rel) => {
      const abs = path.join(ROOT, rel);
      return rel.endsWith('.ts') ? compileOne(abs) : fs.readFileSync(abs, 'utf8');
    })
    .join(separator);
}

function readVoiceAndRfl(separator = '\n') {
  return [
    'src/audio/01_voice_and_rfl_ownership.js',
    'src/audio/01a_drum_eq_and_beat_library.js',
    'src/audio/01b_material_library_and_rfl_bank.js',
    'src/audio/01c_rfl_preview_and_parallel_runtime.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readDjMixStage(separator = '\n') {
  return [
    'src/ui/07_dj_mix_stage.js',
    'src/ui/07b_dj_mix_stage_deck_and_api.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readLiveDrumBodies(separator = '\n') {
  return [
    'src/rhythm/03_live_drum_bodies.js',
    'src/rhythm/03b_drum_agents_and_canvas_ui.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readDrumScheduler(separator = '\n') {
  return [
    'src/rhythm/04b_drum_step_probability_and_scheduler.js',
    'src/rhythm/04c_drum_scheduler_and_transport.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readBassAndRack(separator = '\n') {
  return [
    'src/rhythm/02_bass_and_rack.js',
    'src/rhythm/02a_session_power_and_room_shell.js',
    'src/rhythm/02b_room_shell_and_playfield_handlers.js',
    'src/rhythm/02c_room_persistence_and_stage_shell.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readEntrophonBackend(separator = '\n') {
  return [
    'src/audio/entrophon/02_worklet_and_voice_backend.js',
    'src/audio/entrophon/02b_particle_fx_and_async_samples.js',
    'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readRflTransport(separator = '\n') {
  return [
    'src/audio/03_rfl_transport_legacy.js',
    'src/audio/03b_rfl_pattern_and_sample_playback.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readForgeBootTools(separator = '\n') {
  return [
    'src/app/forge/02_boot_and_workspace_tools.js',
    'src/app/forge/02a_builtin_composition_scores.js',
    'src/app/forge/02b_workspace_pattern_and_bass_tools.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readLiveVoiceRuntime(separator = '\n') {
  return [
    'src/audio/05_live_voice_runtime.js',
    'src/audio/05ab_wave_starter_sample_preview_and_synth.js',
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

function readQuickDockAndRack(separator = '\n') {
  return [
    'src/mix/03_quick_menu__after_eq-core__after_eq-ui.js',
    'src/mix/03c_quick_dock_and_mute_controls.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readMonitoringAndMasterRack(separator = '\n') {
  return [
    'src/runtime/instrument/09_monitoring_and_manual_patterns.js',
    'src/runtime/instrument/09a_drone_controls_and_master_recorder_rack.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readTimingAndAdmission(separator = '\n') {
  return [
    'src/runtime/instrument/05_timing_and_admission.js',
    'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js',
    'src/runtime/instrument/05b_recipe_zip_and_export_runtime.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readMyzel(separator = '\n') {
  return [
    'src/myzel/01_effect_mapping.js',
    'src/myzel/01b_resonance_hud_and_loop_bridge.js',
    'src/myzel/01c_scala_tuning_and_workbench.js',
  ]
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join(separator);
}

function readNodalAudioRuntime(separator = '\n') {
  return [
    'src/nodal/04_audio_runtime.js',
    'src/nodal/04b_live_player_and_admission.js',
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

/** With the song sounds of the main bundle, which the live host asks. */
function readPsyLabRoom() {
  return require('./direct_synth_adapter.cjs').SONG_SOUNDS + '\n' + readSection('js-020c-xen-room-psylab');
}

function readSpaintChunk() {
  return readSection('js-015d2-xen-chunk-wave-spaint');
}

function readForgeHearingUi() {
  return readSection('js-019f-xen-chunk-forge-hearing-ui');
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
  readRflTransport,
  readForgeBootTools,
  readLiveVoiceRuntime,
  readQuickMenuCore,
  readQuickDockAndRack,
  readMonitoringAndMasterRack,
  readTimingAndAdmission,
  readMyzel,
  readNodalAudioRuntime,
  readMultitrackRoom,
  readPsyLabRoom,
  readSpaintChunk,
  readForgeHearingUi,
  readDjMixStage,
  readLiveDrumBodies,
  readDrumScheduler,
};
