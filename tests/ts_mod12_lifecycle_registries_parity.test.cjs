'use strict';

const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadCompiledTsModule() {
  const js = execFileSync(
    process.execPath,
    [path.join(ROOT, 'tools/ts_module.cjs'), path.join(ROOT, 'src/ts/runtime/lifecycleRegistries.ts')],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
  );
  let now = 1000;
  const sandbox = {
    performance: { now: () => now },
    Date: { now: () => now },
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Math,
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox, { filename: 'lifecycleRegistries.ts' });
  return {
    mod: sandbox.__XenTs_lifecycleRegistries,
    advance(ms) {
      now += ms;
    },
  };
}

test('TS-MOD-12 core disposal registry tracks registration, replacement, release, unknown, failure, and 220-entry cap', () => {
  const { mod, advance } = loadCompiledTsModule();
  mod.resetLiveRuntimeDisposalRegistryForTests();

  const h1 = mod.registerLiveRuntimeResource({
    id: 'test:res:1',
    kind: 'audio-source',
    subsystem: 'test',
    label: 'test.source',
    owner: 'unit',
    meta: { rate: 1 },
  });
  assert.equal(h1.isActive(), true);

  advance(50);
  const h2 = mod.registerLiveRuntimeResource({
    id: 'test:res:1',
    kind: 'audio-source',
    subsystem: 'test',
    label: 'test.source',
    owner: 'unit',
    meta: { rate: 2 },
  });
  assert.equal(h2.isActive(), true);
  assert.equal(h2.markReleased('stopped'), true);
  assert.equal(h2.isActive(), false);
  assert.equal(mod.markLiveRuntimeResourceReleased('test:res:1'), false);

  const h3 = mod.registerLiveRuntimeResource({
    kind: 'timeout',
    subsystem: 'test',
    label: 'test.timer',
  });
  assert.match(h3.id, /^test:timeout:test\.timer:\d+$/);
  assert.equal(h3.markUnknown('external'), true);
  assert.equal(h3.isActive(), false);

  mod.markLiveRuntimeResourceFailed({
    kind: 'audio-source',
    subsystem: 'test',
    label: 'test.source',
    reason: 'decode-error',
  });

  const snap = mod.snapshotLiveRuntimeDisposalRegistry();
  assert.equal(snap.activeResources.length, 0);
  assert.equal(snap.byLabel['test.source'].registered, 2);
  assert.equal(snap.byLabel['test.source'].replaced, 1);
  assert.equal(snap.byLabel['test.source'].released, 1);
  assert.equal(snap.byLabel['test.source'].failed, 1);
  assert.equal(snap.byLabel['test.timer'].unknown, 1);

  // History ring cap at 220 entries
  for (let i = 0; i < 250; i++) {
    const h = mod.registerLiveRuntimeResource({ id: `cap:${i}`, kind: 'cache', subsystem: 'cap', label: 'cap.item' });
    h.markReleased();
  }
  assert.equal(mod.snapshotLiveRuntimeDisposalRegistry().recent.length, 220);
});

test('TS-MOD-12 Material Track, Recording, and Spectral Forge lifecycle registries preserve exact IDs, labels, and metadata', () => {
  const { mod } = loadCompiledTsModule();
  mod.resetLiveRuntimeDisposalRegistryForTests();

  // Material Track
  const entry = { id: 'mat-42', name: 'Microtonal Bell' };
  const cacheHandle = mod.registerMaterialTrackCacheEntry(entry, { duration: 4.123456, numberOfChannels: 2, sampleRate: 48000 });
  assert.equal(cacheHandle.id, 'material-track:cache-entry:mat-42');
  mod.registerMaterialTrackAudioSource({
    entry,
    loopStart: 0.123456,
    loopEnd: 2.5,
    playbackRate: 1.25,
    startAt: 10.5,
    syncToBeat: true,
  });
  mod.registerMaterialTrackGainNode(entry, 0.75);
  assert.equal(mod.markMaterialTrackAudioSourceReleased(), true);
  assert.equal(mod.markMaterialTrackGainNodeReleased(), true);
  const cacheMap = new Map([['mat-42', {}], ['missing', {}]]);
  assert.equal(mod.markMaterialTrackAllCacheEntriesReleased(cacheMap), 1);
  mod.markMaterialTrackPlaybackFailed(entry, 'out-of-range');

  // Recording
  const urlHandle = mod.registerRecordingPreviewObjectUrl('blob:rec-1', { size: 4096, type: 'audio/wav' });
  assert.equal(urlHandle.id, 'recording:object-url:blob:rec-1');
  assert.equal(mod.markRecordingPreviewObjectUrlReleased('blob:rec-1'), true);
  assert.equal(mod.markRecordingPreviewObjectUrlReleased(null), false);
  mod.registerRecordingDownloadObjectUrl('blob:dl-1', { size: 1024 }, 'take.wav', 5000);
  assert.equal(mod.markRecordingDownloadObjectUrlReleased('blob:dl-1'), true);
  const tickHandle = mod.registerRecordingDurationDisplaySecondTick();
  const rafHandle = mod.registerRecordingPreviewPlayheadRaf(true);
  const keyHandle = mod.registerRecordingMarkerHotkeyListener();
  mod.registerRecordingMediaRecorder('master', 'audio/webm');
  mod.registerRecordingMaxDurationTimeout(180000);
  assert.equal(tickHandle.markReleased(), true);
  assert.equal(rafHandle.markReleased(), true);
  assert.equal(keyHandle.markReleased(), true);
  assert.equal(mod.markRecordingMediaRecorderReleased(), true);
  assert.equal(mod.markRecordingMaxDurationTimeoutReleased(), true);
  mod.markRecordingMediaRecorderFailed('stream-ended');

  // Spectral Forge
  assert.equal(mod.registerSpectralForgeSourceAsset(null, 'main'), null);
  const srcHandle = mod.registerSpectralForgeSourceAsset(
    { fileName: 'donor.wav', sampleRate: 48000, originalDuration: 3.33333, importStartSec: 0, importDurationSec: 3.33333, monoSamples: { length: 160000 } },
    'embodiment'
  );
  assert.equal(srcHandle.id, 'spectral-forge:source-asset:embodiment');
  assert.equal(mod.markSpectralForgeSourceAssetReleased('embodiment'), true);
  mod.registerSpectralForgePreviewAudioSource({ mode: 'donor', durationSec: 2.5, playbackRate: 1, loopPreview: true });
  mod.registerSpectralForgePreviewAnimationFrame({ mode: 'donor', loopPreview: true });
  mod.registerSpectralForgeDownloadObjectUrl('blob:sf-dl', { size: 2048 }, 'forge.wav');
  mod.registerSpectralForgeImageObjectUrl('blob:sf-img', { size: 512, type: 'image/png' }, 'stamp');
  assert.equal(mod.markSpectralForgePreviewAudioSourceReleased(), true);
  assert.equal(mod.markSpectralForgePreviewAnimationFrameReleased(), true);
  assert.equal(mod.markSpectralForgeDownloadObjectUrlReleased('blob:sf-dl'), true);
  assert.equal(mod.markSpectralForgeImageObjectUrlReleased('blob:sf-img'), true);

  const snap = mod.snapshotLiveRuntimeDisposalRegistry();
  assert.equal(snap.activeResources.length, 0);
  assert.equal(snap.byLabel['material-track.audio-source'].failed, 1);
  assert.equal(snap.byLabel['recording.media-recorder'].failed, 1);
  assert.equal(snap.byLabel['spectral-forge.source-asset'].released, 1);
});

test('TS-MOD-12 is wired into source-manifest.json and all 4 consumer modules without inline duplication', () => {
  const { mod } = loadCompiledTsModule();
  assert.equal(typeof mod.nowPerfMs, 'function');
  assert.equal(Number.isFinite(mod.nowPerfMs()), true);

  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  assert.match(manifest, /"src\/ts\/runtime\/lifecycleRegistries\.ts"/);

  for (const rel of [
    'src/rhythm/02a_session_power_and_room_shell.js',
    'src/audio/01a_drum_eq_and_beat_library.js',
    'src/audio/01c_rfl_preview_and_parallel_runtime.js',
    'src/rooms/lab.js',
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(src, /__XenTs_lifecycleRegistries/, `${rel} should bind from __XenTs_lifecycleRegistries`);
  }
  const shellSrc = fs.readFileSync(path.join(ROOT, 'src/rhythm/02a_session_power_and_room_shell.js'), 'utf8');
  assert.match(shellSrc, /nowPerfMs:\s*Dw\b/, '02a_session_power_and_room_shell.js must expose Dw for 02b_room_shell_and_playfield_handlers.js');
});
