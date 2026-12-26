'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod41() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/runtime/rflBankAndMaterialSelection.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_rflBankAndMaterialSelection;`)();
  assert.ok(mod, 'must export __XenTs_rflBankAndMaterialSelection');
  return mod;
}

test('TS-MOD-41 Material track origin, selection, umlaut browser & status formatters', () => {
  const mod = loadTsMod41();

  // Origin validation & inference
  assert.equal(mod.isValidMaterialWorkspaceOrigin('wave-material'), true);
  assert.equal(mod.isValidMaterialWorkspaceOrigin('unknown'), false);
  assert.equal(mod.inferMaterialWorkspaceOrigin({ renderMode: 'foo-microtonal-logic' }), 'microtonal-logic');
  assert.equal(mod.inferMaterialWorkspaceOrigin({ renderMode: 'legacy-bar' }), 'legacy-forge');
  assert.equal(mod.inferMaterialWorkspaceOrigin({ workspaceOrigin: 'forge-workshop' }), 'forge-workshop');

  // RFL dedicated vs material track loop
  const rflEntry = {
    role: 'loop',
    rootFollowPreferred: true,
    workspaceOrigin: 'spectral-forge-cut-root-follow',
  };
  const normalLoop = { role: 'loop', rootFollowPreferred: false };
  assert.equal(mod.isRootFollowDedicatedMaterial(rflEntry), true);
  assert.equal(mod.isMaterialTrackLoopEntry(rflEntry), false);
  assert.equal(mod.isMaterialTrackLoopEntry(normalLoop), true);

  // Umlaut browser navigation (ö / ä)
  const entries = [{ id: 'e0' }, { id: 'e1' }, { id: 'e2' }, { id: 'e3' }, { id: 'e4' }];
  assert.equal(
    mod.computeUmlautBrowseIndex({ entries, currentId: 'e0', browseArmed: false, key: 'ö', directCount: 2 }),
    2
  );
  assert.equal(
    mod.computeUmlautBrowseIndex({ entries, currentId: 'e0', browseArmed: false, key: 'ä', directCount: 2 }),
    3
  );
  assert.equal(
    mod.computeUmlautBrowseIndex({ entries, currentId: 'e3', browseArmed: true, key: 'ö', directCount: 2 }),
    2
  );
  assert.equal(
    mod.computeUmlautBrowseIndex({ entries, currentId: 'e3', browseArmed: true, key: 'ä', directCount: 2 }),
    4
  );
  assert.equal(
    mod.computeUmlautBrowseIndex({ entries: [{ id: 'e0' }], currentId: 'e0', browseArmed: false, key: 'ö', directCount: 2 }),
    -1
  );

  // Cursor stepping, title stripping, handoff target
  assert.deepEqual(
    mod.stepMaterialManageCursor({ entries, managedIndex: -1, activeId: 'e2', direction: 1 }),
    { entry: { id: 'e3' }, index: 3 }
  );
  assert.equal(mod.stripAudioFileExtensionForTitle('my_loop.wav'), 'my_loop');
  assert.equal(mod.stripAudioFileExtensionForTitle('  .mp3'), 'Loop Upload');
  assert.equal(mod.clampLoopUploadMultiplier(0), 1);
  assert.equal(mod.clampLoopUploadMultiplier(99), 16);
  assert.equal(
    mod.resolveMaterialMyzelHandoffTarget({
      followForgeHandoff: true,
      materialLoopActive: true,
      effectiveLoopMyzelGroup: 'grp-b',
      currentGroup: 'grp-a',
    }),
    'grp-b'
  );
  assert.equal(
    mod.resolveMaterialMyzelHandoffTarget({
      followForgeHandoff: true,
      materialLoopActive: true,
      effectiveLoopMyzelGroup: 'grp-a',
      currentGroup: 'grp-a',
    }),
    null
  );
});

test('TS-MOD-41 RFL synth pattern, prefixed instrument banks, integral timbre & formant window plan', () => {
  const mod = loadTsMod41();

  // Render source kind inference
  assert.equal(mod.inferNoteRenderSourceKind({ noteClass: 'material-fragment' }), 'material-import');
  assert.equal(mod.inferNoteRenderSourceKind({ presetId: 'sample:kick-1' }), 'sample-block');
  assert.equal(mod.inferNoteRenderSourceKind({}), 'synth-live');
  assert.equal(mod.isSampleBackedRenderSource('sample-block'), true);
  assert.equal(mod.isSampleBackedRenderSource('synth-live'), false);

  // Prefixed instrument banks capped at 48 and isolated by prefix
  const rawNodal = { 'other:x': { a: 1 }, 'nodal:ok': { gain: 0.7 } };
  for (let i = 0; i < 60; i++) rawNodal[`nodal:k${i}`] = { idx: i };
  const cleanedNodal = mod.sanitizeRflPrefixedInstrumentBank(rawNodal, 'nodal:', 'nodalInstruments');
  assert.equal(Object.keys(cleanedNodal.nodalInstruments).length, 48);
  assert.equal('other:x' in cleanedNodal.nodalInstruments, false);

  // Synth pattern normalization
  const pat = mod.normalizeRflSynthPattern({
    bars: 4,
    baseHz: 110,
    activeTrackIds: ['t1', 't1', 99],
    tracks: [{ id: 't1', instrumentRole: 'bass', instrumentPreset: 'sample:sub', volume: 2 }],
    notes: [
      {
        id: 'n1',
        trackId: 't1',
        startBeat: -1,
        durationBeats: 0.001,
        carrierGeometryVersion: 1,
        fadeInBeats: 10,
        carrierTransfer: { version: 1, instrumentPolicy: 'track', mode: 'grained', geometryVersion: 1 },
      },
      { id: 'bad-note' },
    ],
    nodalInstruments: { 'nodal:1': { v: 1 } },
    entrophonInstruments: { 'entrophon:1': { v: 2 } },
  });
  assert.equal(pat.tracks.length, 1);
  assert.equal(pat.tracks[0].volume, 1);
  assert.deepEqual(pat.activeTrackIds, ['t1']);
  assert.equal(pat.notes.length, 1);
  assert.equal(pat.notes[0].renderSourceKind, 'sample-block');
  assert.equal(pat.notes[0].durationBeats, 0.001);
  assert.equal(pat.notes[0].fadeInBeats, 0.001);
  assert.equal(pat.notes[0].carrierTransfer.instrumentPolicy, 'track');
  assert.ok(pat.nodalInstruments['nodal:1']);
  assert.ok(pat.entrophonInstruments['entrophon:1']);

  // Integral timbre normalization
  const timbre = mod.normalizeCarrierIntegralTimbre({
    schemaVersion: 'carrier-integral-timbre-v1',
    oscillators: [
      { type: 'sawtooth', gain: 0.5, freqMul: 2, detune: 15 },
      { type: 'sine', gain: 0, freqMul: 1 }, // dropped because gain <= 1e-4
    ],
    filterType: 'lowpass',
    filterFrequency: 99999,
  });
  assert.equal(timbre.oscillators.length, 1);
  assert.equal(timbre.filterType, 'lowpass');
  assert.equal(timbre.filterFrequency, 7200);

  // Formant window plan normalization
  const fwp = mod.normalizeFormantWindowPlan({
    schemaVersion: 'root-follow-formant-window-plan-v1',
    curveResolution: 8,
    maxBands: 2,
    bands: [
      { role: 'body-band', centerRatioCurve: new Float32Array([1, 2]), gainCurve: [0.5, 2] },
      { role: 'surface-band' },
      { role: 'residual-band' },
    ],
  });
  assert.equal(fwp.bands.length, 2, 'maxBands cap respected');
  assert.deepEqual(fwp.bands[0].gainCurve, [0.5, 1]);
  assert.equal(fwp.summary.bandCount, 2);
});

test('TS-MOD-41 Root-Follow bank normalization, remapping, equality & legacy Nodal fallback', () => {
  const mod = loadTsMod41();

  const bank = mod.normalizeRootFollowBank({
    memberIds: ['a', 'b', 'a'],
    orderedIds: ['b', 'ghost', 'a'],
    aliases: { a: 'Alpha', bad: 123 },
    entryConfigs: {
      a: {
        sourceKind: 'synth',
        renderMode: 'grainy',
        pitchIdentity: { version: 1, reference: 'nested', tuningId: '19edo', pitchConstraint: 'continuous' },
        synthPattern: { tracks: [{ id: 't1', instrumentPreset: 'nodal:missing' }], notes: [] },
      },
    },
  });
  assert.equal(bank.schemaVersion, 3);
  assert.deepEqual(bank.memberIds, ['a', 'b']);
  assert.deepEqual(bank.orderedIds, ['b', 'a']);
  assert.deepEqual(bank.aliases, { a: 'Alpha' });
  assert.equal(bank.entryConfigs.a.renderMode, 'direct');
  assert.equal(bank.entryConfigs.a.pitchIdentity.tuningId, '19edo');
  assert.equal(bank.entryConfigs.b.sourceKind, 'material');
  assert.equal(mod.areRootFollowBanksEqual(bank, mod.normalizeRootFollowBank(bank)), true);

  // Remap IDs with validIds filter
  const remapped = mod.remapRootFollowBankIds({
    bank,
    idMap: new Map([['a', 'a-new']]),
    validIds: ['a-new'],
  });
  assert.deepEqual(remapped.memberIds, ['a-new']);
  assert.deepEqual(remapped.orderedIds, ['a-new']);
  assert.deepEqual(remapped.aliases, { 'a-new': 'Alpha' });

  // Legacy Nodal fallback triggers only when WAV blob exists and instrument is missing
  const rescued = mod.resolveLegacyNodalRflFallback(
    { blob: { size: 512 } },
    bank.entryConfigs.a,
    () => null,
    () => null
  );
  assert.equal(rescued.sourceKind, 'material');
  assert.equal(rescued.synthPattern, null);

  const preserved = mod.resolveLegacyNodalRflFallback(
    { blob: { size: 512 } },
    bank.entryConfigs.a,
    () => ({ ok: true }),
    () => null
  );
  assert.equal(preserved, bank.entryConfigs.a, 'supported nodal instrument keeps synth config');
});

test('TS-MOD-41 manifest, barrel export & 01b consumer wiring integrity', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const mainBundle = manifest.sources.find((s) => s.id === 'js-010-main-bundle');
  const modIdx = mainBundle.files.indexOf('src/ts/runtime/rflBankAndMaterialSelection.ts');
  const consumerIdx = mainBundle.files.indexOf('src/audio/01b_material_library_and_rfl_bank.js');
  assert.ok(modIdx >= 0, 'rflBankAndMaterialSelection.ts must be in js-010-main-bundle');
  assert.ok(modIdx < consumerIdx, 'rflBankAndMaterialSelection.ts must precede 01b_material_library_and_rfl_bank.js');

  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  assert.match(barrel, /export \* as rflBankAndMaterialSelection from '\.\/runtime\/rflBankAndMaterialSelection';/);

  const src01b = fs.readFileSync(path.join(ROOT, 'src/audio/01b_material_library_and_rfl_bank.js'), 'utf8');
  assert.match(src01b, /__XenTs_rflBankAndMaterialSelection\.normalizeRootFollowBank/);
  assert.match(src01b, /__XenTs_rflBankAndMaterialSelection\.normalizeRflSynthPattern/);
  assert.match(src01b, /__XenTs_rflBankAndMaterialSelection\.resolveLegacyNodalRflFallback/);
  // Keep __xenPitchIdentity & __xenRflPitchLabel standalone for rfl_pitch_identity.test.cjs
  assert.match(src01b, /function __xenPitchIdentity\(/);
  assert.match(src01b, /function __xenRflPitchLabel\(/);
});
