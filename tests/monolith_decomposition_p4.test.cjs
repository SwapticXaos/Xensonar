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
  readLabRoom,
  readCanonicalRoom,
  readEntrophonBackend,
  readRflTransport,
  readForgeBootTools,
  readLiveVoiceRuntime,
  readQuickDockAndRack,
  readMonitoringAndMasterRack,
  readMultitrackRoom,
  readPsyLabRoom,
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

test('Wave-2 decomposed Entrophon, Lab Canvas, Canonical Canvas, RFL Transport, and Forge Boot modules stay under 110 KB', () => {
  const maxBytes = 110 * 1024;
  const targets = [
    'src/audio/entrophon/02b_particle_fx_and_async_samples.js',
    'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js',
    'src/rooms/02b_lab_spectral_canvas_and_tools.js',
    'src/rooms/02b2_lab_canvas_viewport_and_renderer.js',
    'src/rooms/05_canonical_melodic_composer_and_canvas.js',
    'src/rooms/05b_canonical_melodic_canvas_and_editor.js',
    'src/audio/03_rfl_transport_legacy.js',
    'src/audio/03b_rfl_pattern_and_sample_playback.js',
    'src/app/forge/02_boot_and_workspace_tools.js',
    'src/app/forge/02a_builtin_composition_scores.js',
    'src/app/forge/02b_workspace_pattern_and_bass_tools.js',
    'src/rhythm/02b_room_shell_and_playfield_handlers.js',
    'src/rhythm/02c_room_persistence_and_stage_shell.js',
    'src/runtime/instrument/05_timing_and_admission.js',
    'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js',
  ];

  for (const rel of targets) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing Wave-2 split module: ${rel}`);
    const size = fs.statSync(abs).size;
    assert.ok(
      size <= maxBytes,
      `${rel} is ${(size / 1024).toFixed(1)} KB, expected <= ${(maxBytes / 1024).toFixed(0)} KB`
    );
  }
});

test('Wave-3 decomposed QuickDock, Monitoring/MasterRack, LiveVoice, and Canonical Preview/Export modules stay under 85 KB', () => {
  const maxBytes = 85 * 1024;
  const targets = [
    'src/mix/03_quick_menu__after_eq-core__after_eq-ui.js',
    'src/mix/03c_quick_dock_and_mute_controls.js',
    'src/runtime/instrument/09_monitoring_and_manual_patterns.js',
    'src/runtime/instrument/09a_drone_controls_and_master_recorder_rack.js',
    'src/audio/05_live_voice_runtime.js',
    'src/audio/05ab_wave_starter_sample_preview_and_synth.js',
    'src/rooms/03_canonical_melodic_samples_and_export.js',
    'src/rooms/03b_canonical_preview_audition_and_export.js',
    'src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js',
    'src/post-oct/015d-xen-wave-ui-structure-and-project-w01.js',
  ];

  for (const rel of targets) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing Wave-3 split module: ${rel}`);
    const size = fs.statSync(abs).size;
    assert.ok(
      size <= maxBytes,
      `${rel} is ${(size / 1024).toFixed(1)} KB, expected <= ${(maxBytes / 1024).toFixed(0)} KB`
    );
  }
});

test('Wave-4 decomposed Psy Lab and Multitrack room modules stay under 100 KB', () => {
  const maxBytes = 100 * 1024;
  const targets = [
    'src/post-oct/034-xen-room-psylab.js',
    'src/post-oct/034b-xen-room-psylab-ui.js',
    'src/post-oct/032-xen-room-multitrack-dsp.js',
    'src/post-oct/032b-xen-room-multitrack-ui-panels.js',
    'src/post-oct/032-xen-room-multitrack.js',
  ];

  for (const rel of targets) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing Wave-4 split module: ${rel}`);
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
    'js-019-xen-room-lab',
    'js-018-xen-room-canonical',
    'js-020b-xen-room-multitrack',
    'js-020c-xen-room-psylab',
  ];
  for (const id of sections) {
    const code = readSection(id);
    assert.doesNotThrow(() => new vm.Script(code, { filename: `${id}.js` }), `Invalid JS syntax in ${id}`);
  }

  const mainFiles = getSectionFiles('js-010-main-bundle');
  const assertSeq = (seq, label) => {
    const first = mainFiles.indexOf(seq[0]);
    assert.ok(first >= 0, `${label}: missing ${seq[0]}`);
    for (let i = 1; i < seq.length; i++) {
      assert.equal(mainFiles.indexOf(seq[i]), first + i, `${label}: ${seq[i]} must immediately follow ${seq[i - 1]}`);
    }
  };
  assertSeq(
    ['src/rhythm/02_bass_and_rack.js', 'src/rhythm/02a_session_power_and_room_shell.js', 'src/rhythm/02b_room_shell_and_playfield_handlers.js', 'src/rhythm/02c_room_persistence_and_stage_shell.js'],
    'Bass/Rack'
  );
  assertSeq(
    ['src/runtime/instrument/05_timing_and_admission.js', 'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js', 'src/runtime/instrument/05b_recipe_zip_and_export_runtime.js'],
    'Timing/Admission'
  );
  assertSeq(
    ['src/audio/entrophon/02b_particle_fx_and_async_samples.js', 'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js'],
    'Entrophon Backend'
  );
  assertSeq(
    ['src/audio/03_rfl_transport_legacy.js', 'src/audio/03b_rfl_pattern_and_sample_playback.js'],
    'RFL Transport'
  );
  assertSeq(
    ['src/app/forge/02_boot_and_workspace_tools.js', 'src/app/forge/02a_builtin_composition_scores.js', 'src/app/forge/02b_workspace_pattern_and_bass_tools.js'],
    'Forge Boot/Workspace Tools'
  );
  assertSeq(
    ['src/mix/03_quick_menu__after_eq-core__after_eq-ui.js', 'src/mix/03c_quick_dock_and_mute_controls.js'],
    'QuickDock & Loop Rack Bar Editor'
  );
  assertSeq(
    ['src/runtime/instrument/09_monitoring_and_manual_patterns.js', 'src/runtime/instrument/09a_drone_controls_and_master_recorder_rack.js'],
    'Monitoring & Master Recorder Rack'
  );
  assertSeq(
    ['src/audio/05_live_voice_runtime.js', 'src/audio/05ab_wave_starter_sample_preview_and_synth.js', 'src/audio/05b_wave_starter_attack_and_direct_synth.js'],
    'Live Voice Runtime'
  );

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

  assert.match(readLabRoom(), /\bfunction\s+__forgeResizeViewportProjection\b/);
  assert.match(readCanonicalRoom(), /\bfunction\s+xQe\b/);
  assert.match(readEntrophonBackend(), /\bconst\s+jb\s*=/);
  assert.match(readRflTransport(), /\bfunction\s+__xenLiveTempoWarpEvents\b/);
  const forgeBoot = readForgeBootTools();
  assert.match(forgeBoot, /\bconst\s+__XEN_JAZZ12_SCORES\b/);
  assert.match(forgeBoot, /\bclass\s+ph\b/);

  const quickDock = readQuickDockAndRack();
  assert.match(quickDock, /\bfunction\s+__XenLaneControls\b/);
  assert.match(quickDock, /\bfunction\s+__QuickDock\b/);

  const monRack = readMonitoringAndMasterRack();
  assert.match(monRack, /\bfunction\s+__XenTempoRampControl\b/);
  assert.match(monRack, /\bfunction\s+__XenMasterTakeTimeline\b/);

  const liveVoice = readLiveVoiceRuntime();
  assert.match(liveVoice, /\bconst\s+__XenP36SamplePreviewOwner\b/);
  assert.match(liveVoice, /\bconst\s+__XenGranularClock06\b/);

  const psylab = readPsyLabRoom();
  assert.match(psylab, /\b__XenPsyLabContracts\b/);
  assert.match(psylab, /\bclass\s+PsyEngine\b/);
  assert.match(psylab, /\bconst\s+LiveHost\b/);
  assert.match(psylab, /\bfunction\s+XenPsyLabRoom\b/);

  const multitrack = readMultitrackRoom();
  assert.match(multitrack, /\bfunction\s+XmtHeader\b/);
  assert.match(multitrack, /\bfunction\s+XmtTrackFxBar\b/);
  assert.match(multitrack, /\bfunction\s+XenMultitrackRoom\b/);
});
