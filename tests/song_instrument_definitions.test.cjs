'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSongVmContext } = require('./helpers/song_vm_harness.cjs');

function attachSimpleOwner(vm, params, wave) {
  const state = { params: { ...params }, wave: { ...wave } };
  vm.sandbox.__defOwner = {
    get nParamsUI() {
      return state.params;
    },
    getSongParams: () => state.params,
    updateNParams(patch) {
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
  };
  const detach = vm.eval('__XenMainRoomSessionBridge.attach(globalThis.__defOwner)');
  return { state, detach };
}

async function roundTripComposerViaRealExport(vm, composer) {
  vm.sandbox.__exportInput = composer;
  // 1. Normalize/serialize via real $n (calls nodalComposerSourceFields -> entrophonComposerSourceFields)
  // 2. Pack via real Melodic compact IDB exporter (packDocument) + JSON roundtrip
  const packedJson = await vm.eval(`(async () => {
    const normalized = $n(globalThis.__exportInput);
    const packed = await window.__XenMelodicCompact.packDocument({
      id: 'proj-export-test',
      name: 'Export Roundtrip',
      composer: normalized,
    });
    return JSON.stringify(packed);
  })()`);
  return packedJson;
}

function reloadComposerFromRealExport(vm, packedJson) {
  vm.sandbox.__packedJson = packedJson;
  return vm.eval(`(() => {
    const parsed = JSON.parse(globalThis.__packedJson);
    const bank = new Map(parsed.instruments.map(row => [row.id, row]));
    const doc = window.__XenMelodicCompact.unpackDocument(parsed.row, bank);
    return $n(doc.composer);
  })()`);
}

test('song-owned Nodal & Entrophon definitions survive library deletion and resolve through real surface/factory APIs', () => {
  const vm = createSongVmContext({ loadBridge: true });
  try {
    // Verify real factory dependencies & __XenNodalHoldPCM loaded cleanly
    assert.equal(vm.eval('typeof __XenNodalHoldPCM.play'), 'function');
    assert.ok(vm.eval('__xenNodalFactoryInstrument("nodal:factory:prism")'), 'real Nodal factory prism must resolve');
    assert.ok(
      vm.eval('__xenEntrophonFactoryDefinition("entrophon:factory:glasharfe@1")'),
      'real Entrophon factory Glass Harp must resolve',
    );

    // Save real user Nodal and Entrophon sounds into the real libraries
    const saved = vm.eval(`(() => {
      const nodalInst = __XenNodalModel.normalize({
        ...nodalOpenStarter('ember'),
        name: 'Song Ember Bell',
        coupling: 0.17,
      });
      const nodalEntry = __XenNodalLibrary.save(nodalInst);
      dG('wave', { waveform: 'triangle', filterFreqBase: 1730, colorSet: 'bell', detune: 11.5 });
      const entInst = captureEntrophonInstrument('Song Glass Drift', 'wave');
      const entEntry = __XenEntrophonLibrary.save(entInst);
      return {
        nodalEntry,
        nodalId: 'nodal:' + nodalEntry.id + '@' + nodalEntry.revision,
        entEntry,
        entId: 'entrophon:' + entEntry.id + '@' + entEntry.revision,
      };
    })()`);

    const { detach } = attachSimpleOwner(
      vm,
      {
        particlePreset: 'entrophon:factory:glasharfe@1',
        keyboardHoldSoundPreset: saved.nodalId,
      },
      { preset: saved.entId, enabled: true, volume: 0.65 },
    );

    const captured = vm.eval('__XenMainRoomSessionBridge.captureSongSources()');
    assert.deepEqual(Object.keys(captured.definitions.nodal), [saved.nodalId]);
    assert.deepEqual(Object.keys(captured.definitions.entrophon), [saved.entId]);
    assert.equal(
      Object.hasOwn(captured.definitions.entrophon, 'entrophon:factory:glasharfe@1'),
      false,
      'factory Entrophon sounds must not be stored in song definitions',
    );

    // Delete BOTH entries from local libraries to simulate loading on another machine or after deletion
    vm.sandbox.__saved = saved;
    vm.eval(`
      __XenNodalLibrary.remove(globalThis.__saved.nodalEntry.id, globalThis.__saved.nodalEntry.revision);
      __XenEntrophonLibrary.remove(globalThis.__saved.entEntry.id, globalThis.__saved.entEntry.revision);
    `);
    assert.equal(vm.eval('__XenNodalLibrary.list().length'), 0);
    assert.equal(vm.eval('__XenEntrophonLibrary.list().length'), 0);

    // Restore song sources: definitions must now be owned by the song and visible in real surfaces & options
    vm.sandbox.__captured = captured;
    vm.eval('__XenMainRoomSessionBridge.applySongSources(globalThis.__captured)');

    const restoredNodal = vm.eval('__XenNodalSurfaces.saved(globalThis.__saved.nodalId)');
    assert.ok(restoredNodal, 'song-owned Nodal instrument must resolve via __XenNodalSurfaces.saved after library deletion');
    assert.equal(restoredNodal.name, 'Song Ember Bell');
    assert.equal(restoredNodal.coupling, 0.17);

    const nodalOptions = vm.eval('__XenNodalSurfaces.options()');
    assert.equal(
      nodalOptions.filter((o) => o.value === saved.nodalId).length,
      1,
      'song-owned Nodal sound must appear once in __XenNodalSurfaces.options()',
    );

    const restoredEnt = vm.eval('entrophonLiveDefinition(globalThis.__saved.entId)');
    assert.ok(restoredEnt, 'song-owned Entrophon instrument must resolve via entrophonLiveDefinition after library deletion');
    assert.equal(restoredEnt.name, 'Song Glass Drift');
    assert.equal(restoredEnt.config.filterFreqBase, 1730);
    assert.equal(restoredEnt.config.colorSet, 'bell');

    const entOptions = vm.eval('entrophonSoundOptions()');
    assert.equal(
      entOptions.filter((o) => o.value === saved.entId).length,
      1,
      'song-owned Entrophon sound must appear once in entrophonSoundOptions()',
    );

    // Validation errors remain intact
    assert.throws(
      () => vm.eval('__XenSongInstrumentDefinitions.capture(["nodal:unversioned"])'),
      /Invalid song instrument source/,
    );
    assert.throws(
      () => vm.eval('__XenSongInstrumentDefinitions.capture(["entrophon:missing@1"])'),
      /Missing song instrument/,
    );

    detach();
  } finally {
    vm.cleanup();
  }
});

test('real composer export and reload preserves Entrophon sound WITH own entrophonInstruments bank', async () => {
  const vm = createSongVmContext({ loadCompactPacker: true });
  try {
    const presetId = 'entrophon:own-bank-pad@1';
    const ownDef = vm.eval(`(() => {
      dG('wave', { waveform: 'sawtooth', filterFreqBase: 1920, detune: 14, colorSet: 'harmonic' });
      return captureEntrophonInstrument('Own Bank Pad', 'wave');
    })()`);

    const composer = {
      bars: 2,
      beatsPerBar: 4,
      stepsPerBar: 16,
      segmentCount: 16,
      baseHz: 220,
      zoom: 1,
      scrollX: 0,
      selectedTrackId: 'track-1',
      selectedNoteId: 'note-1',
      activeTrackIds: ['track-1'],
      tracks: [{ id: 'track-1', label: 'Lead', enabled: true, instrumentPreset: presetId }],
      notes: [{ id: 'note-1', trackId: 'track-1', startStep: 0, lengthSteps: 4 }],
      entrophonInstruments: { [presetId]: ownDef },
    };

    const packedJson = await roundTripComposerViaRealExport(vm, composer);

    // Clear all external stores (simulate fresh session / different song)
    vm.eval('__XenSongInstrumentDefinitions.restore(null); localStorage.clear();');
    const reloaded = reloadComposerFromRealExport(vm, packedJson);

    vm.sandbox.__reloaded = reloaded;
    const resolved = vm.eval(`entrophonFindInstrument(${JSON.stringify(presetId)}, globalThis.__reloaded)`);
    assert.ok(resolved, 'reloaded composer with own bank must resolve its Entrophon instrument');
    assert.equal(resolved.name, 'Own Bank Pad');
    assert.equal(resolved.config.filterFreqBase, 1920);
    assert.equal(resolved.config.colorSet, 'harmonic');
  } finally {
    vm.cleanup();
  }
});

test('real composer export and reload preserves referenced song-owned Entrophon definitions WITHOUT an own bank (track + note override)', async () => {
  const vm = createSongVmContext({ loadCompactPacker: true });
  try {
    const trackPresetId = 'entrophon:song-owned-track@2';
    const notePresetId = 'entrophon:song-owned-note@1';
    const factoryPresetId = 'entrophon:factory:glasharfe@1';

    // Install two song-owned definitions into __XenSongInstrumentDefinitions ONLY (library stays empty)
    vm.eval(`(() => {
      dG('wave', { waveform: 'triangle', filterFreqBase: 1340, detune: 6.5, colorSet: 'bell' });
      const trackDef = captureEntrophonInstrument('Song Track Glass', 'wave');
      dG('wave', { waveform: 'square', filterFreqBase: 2890, detune: 17, colorSet: 'sub' });
      const noteDef = captureEntrophonInstrument('Song Note Brass', 'wave');
      __XenSongInstrumentDefinitions.restore({
        version: 1,
        nodal: {},
        entrophon: {
          ${JSON.stringify(trackPresetId)}: trackDef,
          ${JSON.stringify(notePresetId)}: noteDef,
        },
      });
    })()`);

    assert.equal(vm.eval('__XenEntrophonLibrary.list().length'), 0, 'library must be empty');

    // Composer references song-owned Entrophon IDs on track & note override, PLUS a factory ID, with NO own entrophonInstruments bank
    const composerWithoutOwnBank = {
      bars: 2,
      beatsPerBar: 4,
      stepsPerBar: 16,
      segmentCount: 16,
      baseHz: 220,
      zoom: 1,
      scrollX: 0,
      selectedTrackId: 'track-1',
      selectedNoteId: 'note-1',
      activeTrackIds: ['track-1', 'track-2'],
      tracks: [
        { id: 'track-1', label: 'Track Ref', enabled: true, instrumentPreset: trackPresetId },
        { id: 'track-2', label: 'Factory Ref', enabled: true, instrumentPreset: factoryPresetId },
      ],
      notes: [
        { id: 'note-1', trackId: 'track-1', startStep: 0, lengthSteps: 4 },
        { id: 'note-2', trackId: 'track-1', startStep: 4, lengthSteps: 4, instrumentPresetOverride: notePresetId },
        { id: 'note-3', trackId: 'track-2', startStep: 0, lengthSteps: 4 },
      ],
    };

    // Sanity check: while the song is loaded, both referenced sounds resolve before export
    vm.sandbox.__beforeExport = composerWithoutOwnBank;
    assert.equal(
      vm.eval(`entrophonFindInstrument(${JSON.stringify(trackPresetId)}, globalThis.__beforeExport)?.name`),
      'Song Track Glass',
    );
    assert.equal(
      vm.eval(`entrophonFindInstrument(${JSON.stringify(notePresetId)}, globalThis.__beforeExport)?.name`),
      'Song Note Brass',
    );

    // Export through the REAL pipeline ($n -> packDocument -> JSON)
    const packedJson = await roundTripComposerViaRealExport(vm, composerWithoutOwnBank);

    // Switch away to a different song (clear song definitions and localStorage)
    vm.eval('__XenSongInstrumentDefinitions.restore(null); localStorage.clear();');

    // Reload from the exported document and verify ZERO audible loss
    const reloaded = reloadComposerFromRealExport(vm, packedJson);
    vm.sandbox.__reloadedNoBank = reloaded;

    const reloadedTrack = vm.eval(
      `entrophonFindInstrument(${JSON.stringify(trackPresetId)}, globalThis.__reloadedNoBank)`,
    );
    const reloadedNote = vm.eval(
      `entrophonFindInstrument(${JSON.stringify(notePresetId)}, globalThis.__reloadedNoBank)`,
    );
    const reloadedFactory = vm.eval(
      `entrophonFindInstrument(${JSON.stringify(factoryPresetId)}, globalThis.__reloadedNoBank)`,
    );

    assert.ok(
      reloadedTrack,
      'referenced song-owned Entrophon sound on track must survive export/reload even without an initial own bank',
    );
    assert.equal(reloadedTrack.name, 'Song Track Glass');
    assert.equal(reloadedTrack.config.filterFreqBase, 1340);
    assert.equal(reloadedTrack.config.colorSet, 'bell');

    assert.ok(
      reloadedNote,
      'referenced song-owned Entrophon sound on note override must survive export/reload even without an initial own bank',
    );
    assert.equal(reloadedNote.name, 'Song Note Brass');
    assert.equal(reloadedNote.config.filterFreqBase, 2890);
    assert.equal(reloadedNote.config.colorSet, 'sub');

    assert.ok(reloadedFactory, 'factory Entrophon sound must still resolve via factory catalog');
    assert.equal(
      Object.hasOwn(reloaded.entrophonInstruments ?? {}, factoryPresetId),
      false,
      'factory Entrophon preset must not be redundantly embedded into entrophonInstruments',
    );
  } finally {
    vm.cleanup();
  }
});

test('own entrophonInstruments snapshot takes precedence over a song-owned definition with the same ID on export', async () => {
  const vm = createSongVmContext({ loadCompactPacker: true });
  try {
    const sharedId = 'entrophon:shared-id@1';
    const defs = vm.eval(`(() => {
      dG('wave', { waveform: 'sine', filterFreqBase: 1110 });
      const songVersion = captureEntrophonInstrument('Song Version', 'wave');
      dG('wave', { waveform: 'sawtooth', filterFreqBase: 4440 });
      const ownVersion = captureEntrophonInstrument('Project Own Version', 'wave');
      __XenSongInstrumentDefinitions.restore({
        version: 1,
        nodal: {},
        entrophon: { ${JSON.stringify(sharedId)}: songVersion },
      });
      return { ownVersion };
    })()`);

    const composer = {
      bars: 1,
      beatsPerBar: 4,
      stepsPerBar: 16,
      segmentCount: 16,
      baseHz: 220,
      zoom: 1,
      scrollX: 0,
      selectedTrackId: 'track-1',
      selectedNoteId: null,
      activeTrackIds: ['track-1'],
      tracks: [{ id: 'track-1', label: 'Lead', enabled: true, instrumentPreset: sharedId }],
      notes: [],
      entrophonInstruments: { [sharedId]: defs.ownVersion },
    };

    const packedJson = await roundTripComposerViaRealExport(vm, composer);
    vm.eval('__XenSongInstrumentDefinitions.restore(null);');
    const reloaded = reloadComposerFromRealExport(vm, packedJson);

    assert.equal(reloaded.entrophonInstruments[sharedId].name, 'Project Own Version');
    assert.equal(reloaded.entrophonInstruments[sharedId].config.filterFreqBase, 4440);
  } finally {
    vm.cleanup();
  }
});
