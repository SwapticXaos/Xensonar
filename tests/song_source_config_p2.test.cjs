'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSongVmContext } = require('./helpers/song_vm_harness.cjs');

function attachMockMainRoomOwner(vm, initialParams, initialWave) {
  const state = {
    params: { ...initialParams },
    wave: { ...initialWave },
    droneVolume: 0.24,
    patches: [],
  };
  vm.sandbox.__testOwner = {
    get nParamsUI() {
      return state.params;
    },
    getSongParams: () => state.params,
    updateNParams(patch) {
      state.patches.push({ ...patch });
      Object.assign(state.params, patch);
    },
    getSongWave: () => ({ ...state.wave }),
    setWaveSoundPreset(preset) {
      state.wave.preset = preset;
    },
    setWaveSoundEnabled(enabled) {
      state.wave.enabled = enabled;
    },
    setWaveSoundVolume(volume) {
      state.wave.volume = volume;
    },
    getSongDroneVolume: () => state.droneVolume,
    setSongDroneVolume(volume) {
      state.droneVolume = volume;
    },
  };
  const detach = vm.eval('__XenMainRoomSessionBridge.attach(globalThis.__testOwner)');
  return { state, detach };
}

test('source capture includes detached Current Entrophon settings and all agent pans', () => {
  const vm = createSongVmContext({ loadBridge: true });
  try {
    const { state, detach } = attachMockMainRoomOwner(
      vm,
      {
        particlePreset: 'dust_chime',
        particleVolume: 0.72,
        agentCount: 6,
        keyboardHoldSoundPreset: 'nodal:factory:troodle',
        keyboardWindowOctaves: 2,
        bassVoice: 'acid',
        bassTone: 0.64,
        bassGrit: 0.33,
        bassResonance: 0.52,
        bassEnvelope: 1.25,
        bassDecay: 0.85,
        bassSub: 0.7,
        bassPatternMode: 'preset',
        bassPattern: 'offbeat',
        bassRootMode: 'fixed',
        bassRootHz: 55,
        dronePreset: 'obsidian',
        droneEnabled: true,
        droneTimbre: 0.61,
      },
      { preset: 'entrophon:factory:glasharfe@1', enabled: true, volume: 0.58 },
    );

    // Mutate Current Entrophon settings across all three surfaces
    vm.eval(`
      dG('wave', { waveform: 'triangle', filterFreqBase: 1480, detune: 9.5, colorSet: 'bell', enabled: true });
      dG('particle', { waveform: 'sine', filterFreqBase: 3120, foldAmount: 0.22, enabled: false });
      dG('spectral', { tuningId: '31edo', filterResonance: 5.5, reverbAmount: 0.44 });
    `);

    // Set lane pans and per-agent pans (0, 7, 31), octaves, and sample playback profiles
    vm.eval(`
      __XenPan.set('particle', -0.45);
      __XenPan.set('wave', 0.35);
      __XenPan.set('keyboard', -0.2);
      __XenPan.set('particle:0', -0.8);
      __XenPan.set('particle:7', 0.65);
      __XenPan.set('particle:31', -0.33);
      __XenOctaves.set('particle', 1);
      __XenOctaves.set('wave', -1);
      __XenOctaves.set('keyboard', 2);
      __XenLiveSampleProfiles.set('waveStarter', { pitchMode: 'granular', maxAudibleSec: 1.75, tailEdgeHardness: 72 });
    `);

    const captured = vm.eval('__xenSongSourcesSafe(__XenMainRoomSessionBridge.captureSongSources())');
    assert.ok(captured, 'captureSongSources must return a valid song source object');
    assert.equal(captured.entrophon.version, 1);
    assert.equal(captured.entrophon.configs.wave.waveform, 'triangle');
    assert.equal(captured.entrophon.configs.wave.filterFreqBase, 1480);
    assert.equal(captured.entrophon.configs.wave.colorSet, 'bell');
    assert.equal(captured.entrophon.configs.particle.enabled, false);
    assert.equal(captured.entrophon.configs.particle.filterFreqBase, 3120);
    assert.equal(captured.entrophon.configs.spectral.tuningId, '31edo');
    assert.equal(captured.entrophon.configs.spectral.reverbAmount, 0.44);

    // Every agent pan slot (particle:0..particle:31) plus main source pans must be captured
    assert.equal(captured.pan.particle, -0.45);
    assert.equal(captured.pan.wave, 0.35);
    assert.equal(captured.pan.keyboard, -0.2);
    assert.equal(captured.pan['particle:0'], -0.8);
    assert.equal(captured.pan['particle:7'], 0.65);
    assert.equal(captured.pan['particle:31'], -0.33);
    for (let i = 0; i < 32; i++) {
      assert.equal(
        Object.hasOwn(captured.pan, `particle:${i}`),
        true,
        `agent pan key particle:${i} must be present in captured song sources`,
      );
    }

    // Mutate live state to Song B values and prove captured Song A snapshot is fully detached
    vm.eval(`
      dG('wave', { waveform: 'square', filterFreqBase: 6200, colorSet: 'sub' });
      dG('particle', { enabled: true, filterFreqBase: 900 });
      dG('spectral', { tuningId: '12edo', reverbAmount: 0.05 });
      __XenPan.set('particle', 0.9);
      __XenPan.set('particle:0', 0.5);
      __XenPan.set('particle:7', -0.9);
      __XenPan.set('particle:31', 0.77);
      __XenOctaves.set('particle', -2);
      __XenOctaves.set('wave', 2);
      __XenOctaves.set('keyboard', -1);
      __XenLiveSampleProfiles.set('waveStarter', { pitchMode: 'vb-tape', maxAudibleSec: 0.4, tailEdgeHardness: 15 });
    `);
    state.params.particlePreset = 'bell_glass';
    state.params.bassVoice = 'sub';
    state.params.droneTimbre = 0.12;
    state.wave = { preset: 'psylab:factory:Barber Spiral', enabled: false, volume: 0.15 };
    state.droneVolume = 0.05;

    assert.equal(
      captured.entrophon.configs.wave.filterFreqBase,
      1480,
      'mutating live Entrophon must not mutate captured song snapshot',
    );
    assert.equal(
      captured.pan['particle:7'],
      0.65,
      'mutating live pan must not mutate captured song snapshot',
    );

    // Apply Song A back and verify complete restoration
    vm.sandbox.__songA = captured;
    const applied = vm.eval('__XenMainRoomSessionBridge.applySongSources(globalThis.__songA)');
    assert.equal(applied, true);

    const restoredEntrophon = vm.eval('__XenEntrophonSongConfig.capture()');
    assert.equal(restoredEntrophon.configs.wave.waveform, 'triangle');
    assert.equal(restoredEntrophon.configs.wave.filterFreqBase, 1480);
    assert.equal(restoredEntrophon.configs.wave.colorSet, 'bell');
    assert.equal(restoredEntrophon.configs.particle.enabled, false);
    assert.equal(restoredEntrophon.configs.particle.filterFreqBase, 3120);
    assert.equal(restoredEntrophon.configs.spectral.tuningId, '31edo');
    assert.equal(restoredEntrophon.configs.spectral.reverbAmount, 0.44);

    const restoredPan = vm.eval('__XenPan.snapshot()');
    assert.equal(restoredPan.particle, -0.45);
    assert.equal(restoredPan.wave, 0.35);
    assert.equal(restoredPan.keyboard, -0.2);
    assert.equal(restoredPan['particle:0'], -0.8);
    assert.equal(restoredPan['particle:7'], 0.65);
    assert.equal(restoredPan['particle:31'], -0.33);

    const restoredOctaves = vm.eval('__XenOctaves.snapshot()');
    assert.deepEqual({ ...restoredOctaves }, { particle: 1, wave: -1, keyboard: 2 });

    const restoredSampleProfile = vm.eval('__XenLiveSampleProfiles.get("waveStarter")');
    assert.equal(restoredSampleProfile.pitchMode, 'granular');
    assert.equal(restoredSampleProfile.maxAudibleSec, 1.75);
    assert.equal(restoredSampleProfile.tailEdgeHardness, 72);

    assert.equal(state.params.particlePreset, 'dust_chime');
    assert.equal(state.params.bassVoice, 'acid');
    assert.equal(state.params.droneTimbre, 0.61);
    assert.equal(state.droneVolume, 0.24);
    assert.deepEqual(state.wave, {
      preset: 'entrophon:factory:glasharfe@1',
      enabled: true,
      volume: 0.58,
    });

    detach();
  } finally {
    vm.cleanup();
  }
});

test('pending song sources applied before attach() are flushed once Main Room owner attaches, and null resets live sample profiles', () => {
  const vm = createSongVmContext({ loadBridge: true });
  try {
    vm.eval(`
      __XenPan.set('particle:12', 0.42);
      dG('wave', { filterFreqBase: 2150 });
    `);
    const queued = {
      particle: { particlePreset: 'sample:kick-1', samplePlaybackLengthSec: 1.25 },
      waveStarter: { preset: 'entrophon:factory:reiner-sinus@1', enabled: true, volume: 0.7 },
      keyboard: { keyboardHoldSoundPreset: 'nodal:factory:troodle' },
      pan: { particle: -0.25, 'particle:12': -0.6 },
      octaves: { particle: -1, wave: 1, keyboard: 0 },
      entrophon: vm.eval('__XenEntrophonSongConfig.capture()'),
      samplePlaybackProfiles: {
        particle: { pitchMode: 'granular', speedPitchAnchor: 1, maxAudibleSec: 2, tailEdgeHardness: 40 },
        waveStarter: { pitchMode: 'legacy', speedPitchAnchor: 1, maxAudibleSec: null, tailEdgeHardness: 50 },
        keyboard: { pitchMode: 'legacy', speedPitchAnchor: 1, maxAudibleSec: null, tailEdgeHardness: 50 },
      },
    };
    vm.sandbox.__queued = queued;
    assert.equal(
      vm.eval('__XenMainRoomSessionBridge.applySongSources(globalThis.__queued)'),
      false,
      'applySongSources before attach must queue and return false',
    );

    // Mutate wave Entrophon before attach so we prove queued restore runs on attach
    vm.eval("dG('wave', { filterFreqBase: 9900 })");

    const { state, detach } = attachMockMainRoomOwner(
      vm,
      { particlePreset: 'dust_chime' },
      { preset: 'classic', enabled: false, volume: 0.1 },
    );

    assert.equal(state.params.particlePreset, 'sample:kick-1');
    assert.equal(state.wave.preset, 'entrophon:factory:reiner-sinus@1');
    assert.equal(vm.eval('__XenPan.snapshot()["particle:12"]'), -0.6);
    assert.equal(vm.eval('__XenEntrophonSongConfig.capture().configs.wave.filterFreqBase'), 2150);
    assert.equal(vm.eval('__XenP36SessionSampleLength.cap("particle", "kick-1")'), 1.25);

    // Applying null clears session sample length cap and resets sample profiles to legacy
    assert.equal(vm.eval('__XenMainRoomSessionBridge.applySongSources(null)'), true);
    assert.equal(vm.eval('__XenP36SessionSampleLength.cap("particle", "kick-1")'), null);
    assert.equal(vm.eval('__XenLiveSampleProfiles.get("particle").pitchMode'), 'legacy');

    detach();
  } finally {
    vm.cleanup();
  }
});

test('__XenEntrophonSongConfig.normalize and __xenSongSourcesSafe reject malformed inputs', () => {
  const vm = createSongVmContext({ loadBridge: true });
  try {
    assert.throws(
      () => vm.eval('__XenEntrophonSongConfig.normalize({ version: 2, configs: {} })'),
      /Invalid song Entrophon settings/,
    );
    assert.throws(
      () => vm.eval('__XenEntrophonSongConfig.normalize({ version: 1, configs: { wave: [] } })'),
      /Invalid song Entrophon surface/,
    );
    assert.throws(
      () => vm.eval('__xenSongSourcesSafe({ unknownLane: {} })'),
      /Invalid song input configuration/,
    );
  } finally {
    vm.cleanup();
  }
});
