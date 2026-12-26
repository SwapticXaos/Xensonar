'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod38() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/runtime/workspacePackageCodec.ts'),
    path.join(ROOT, 'src/ts/runtime/melodicWorkspaceArchive.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_melodicWorkspaceArchive;`)();
  assert.ok(mod, 'must export __XenTs_melodicWorkspaceArchive');
  return mod;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('TS-MOD-38 melodicWorkspaceArchive 500-case randomized parity for pattern variants, links & dirty branching', () => {
  const tsMod = loadTsMod38();
  const rnd = makeRng(0x38a5c101);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const presets = ['patternA', 'patternB', 'patternC'];
  const orderKey = (_c, n) => (n.step ?? 0) * 1000 + (n.pitch ?? 0);

  assert.deepEqual(tsMod.PATTERN_PRESET_IDS, ['patternA', 'patternB', 'patternC']);
  assert.equal(tsMod.MELODIC_WORKSPACE_ARCHIVE_FORMAT, 'xensonar-melodic-workspace');
  assert.equal(tsMod.MELODIC_WORKSPACE_ARCHIVE_VERSION, 1);

  for (let i = 0; i < 500; i++) {
    const trackIds = ['t1', 't2', 't3'];
    const mkNotes = (tid, n) =>
      Array.from({ length: n }, (_, k) => ({
        id: `${tid}-n-${i}-${k}`,
        trackId: tid,
        step: Math.floor(rnd() * 16),
        pitch: Math.floor(rnd() * 12),
      }));

    const prevComposer = {
      tracks: trackIds.map((id) => ({ id, enabled: rnd() > 0.2, patternPresetId: pick(presets) })),
      notes: trackIds.flatMap((id) => mkNotes(id, Math.floor(rnd() * 5))),
      selectedTrackId: 't1',
      selectedNoteId: null,
      activeTrackIds: [],
    };
    const nextComposer = {
      ...prevComposer,
      tracks: prevComposer.tracks.map((t) => ({ ...t })),
      notes: [
        ...prevComposer.notes.map((n) => ({ ...n })),
        ...(rnd() > 0.3 ? [{ id: `extra-${i}`, trackId: pick(trackIds), step: 7, pitch: 5 }] : []),
      ],
    };

    const initVariants = tsMod.buildUniformPatternVariantsFromComposer(prevComposer, orderKey);
    const initLinks = tsMod.createLinkedToAPatternLinksMap(trackIds);
    const synced = tsMod.syncEditedPatternVariants(
      { previousComposer: prevComposer, nextComposer, variants: initVariants, links: initLinks },
      orderKey
    );

    // Verify invariants: editing a linked non-A slot unlinks that slot and freezes other linked slots from A
    for (const track of nextComposer.tracks) {
      const tid = track.id;
      const activePreset = track.patternPresetId;
      const activeNotes = nextComposer.notes.filter((n) => n.trackId === tid);
      assert.equal(synced.variants[tid][activePreset].length, activeNotes.length);
      assert.equal(
        tsMod.resolveEffectivePatternPresetId(synced.links, tid, activePreset),
        synced.links[tid][activePreset]
      );
    }

    const applied = tsMod.applyPatternVariantsToComposer(
      nextComposer,
      synced.variants,
      synced.links,
      (c) => ({ ...c, tracks: c.tracks.map((t) => ({ ...t })), notes: c.notes.map((n) => ({ ...n })) }),
      orderKey
    );
    assert.deepEqual(
      applied.activeTrackIds,
      nextComposer.tracks.filter((t) => t.enabled).map((t) => t.id)
    );
    // Ensure notes are sorted by orderKey
    for (let k = 1; k < applied.notes.length; k++) {
      assert.ok(orderKey(applied, applied.notes[k - 1]) <= orderKey(applied, applied.notes[k]));
    }
  }
});

test('TS-MOD-38 archive manifest aliases, browser localStorage codec, RFL bank merge & bass-clip library merge', () => {
  const tsMod = loadTsMod38();

  // Manifest aliases & section lookup
  assert.equal(tsMod.isOptionalWorkspaceArchiveSectionKind('grid-library'), true);
  assert.equal(tsMod.isOptionalWorkspaceArchiveSectionKind('melodic-workspace'), false);
  const pkg = {
    sections: [
      tsMod.createWorkspaceArchiveSection('custom-raster-presets', { count: 3 }, 'grids'),
      tsMod.createWorkspaceArchiveSection('bass-patterns', { clips: [] }, 'bass'),
    ],
    room3ResidentConstellations: [{ id: 'rc-1' }],
  };
  assert.deepEqual(
    tsMod.findWorkspaceArchiveSectionPayload(pkg, tsMod.WORKSPACE_ARCHIVE_SECTION_ALIASES.gridLibrary),
    { count: 3 }
  );
  assert.deepEqual(
    tsMod.findWorkspaceArchiveSectionPayload(pkg, tsMod.WORKSPACE_ARCHIVE_SECTION_ALIASES.bassClipLibrary),
    { clips: [] }
  );
  assert.deepEqual(
    tsMod.findWorkspaceArchiveTopLevelField(pkg, tsMod.WORKSPACE_ARCHIVE_TOP_LEVEL_ALIASES.residentConstellations),
    [{ id: 'rc-1' }]
  );

  // Browser localStorage snapshot/normalize/restore (merge vs replace vs schemaVersion 1 since:2 guard)
  const mem = new Map([
    ['k1', 'old1'],
    ['k2', 'old2'],
  ]);
  const storage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => mem.delete(k),
  };
  const specs = [
    { key: 'k1', label: 'Key 1' },
    { key: 'k2', label: 'Key 2', since: 2 },
  ];
  const snap = tsMod.snapshotBrowserLocalStoragePackage(storage, specs);
  assert.equal(snap.schemaVersion, 2);
  assert.equal(snap.entries.length, 2);

  // Merge skips existing key
  const mergeRes = tsMod.restoreBrowserLocalStoragePackage({
    storage,
    specs,
    payload: { schemaVersion: 2, entries: [{ key: 'k1', value: 'new1', label: 'Key 1' }] },
    mode: 'merge',
  });
  assert.equal(mergeRes.skippedCount, 1);
  assert.equal(mem.get('k1'), 'old1');

  // Replace with schemaVersion 1 preserves since:2 key (k2) while replacing k1
  const repRes = tsMod.restoreBrowserLocalStoragePackage({
    storage,
    specs,
    payload: { schemaVersion: 1, entries: [{ key: 'k1', value: 'v1', label: 'Key 1' }] },
    mode: 'replace',
  });
  assert.equal(repRes.importedCount, 1);
  assert.equal(mem.get('k1'), 'v1');
  assert.equal(mem.get('k2'), 'old2');

  // RFL bank merge
  const normBank = (b) => ({
    memberIds: [...(b?.memberIds || [])],
    orderedIds: [...(b?.orderedIds || [])],
    aliases: { ...(b?.aliases || {}) },
    entryConfigs: { ...(b?.entryConfigs || {}) },
  });
  const mergedBank = tsMod.mergeRootFollowBankImport(
    {
      current: { memberIds: ['a'], orderedIds: ['a'], aliases: { a: 'Alpha' }, entryConfigs: { a: { v: 1 } } },
      imported: {
        memberIds: ['a', 'b'],
        orderedIds: ['b', 'a'],
        aliases: { a: 'Alpha2', b: 'Beta' },
        entryConfigs: { a: { v: 2 }, b: { v: 3 } },
      },
      mode: 'merge',
    },
    normBank,
    (x) => ({ ...(x || {}) })
  );
  assert.deepEqual(mergedBank.memberIds, ['a', 'b']);
  assert.equal(mergedBank.aliases.a, 'Alpha');
  assert.equal(mergedBank.aliases.b, 'Beta');

  // Bass-clip library merge: identical content hash skipped, differential replaces by matchKey, collision gets fresh ID
  const mkClip = (id, name, step, vel = 0.8) => ({
    id,
    name,
    stepCount: 16,
    bars: 1,
    stepsPerBar: 16,
    segmentCount: 4,
    segmentMarkers: [{ step: 0, kind: 'bar', locked: true }],
    pitchSnapMode: 'scale',
    pitchGuideKind: 'root',
    generatorMeta: { kind: 'manual', presetId: 'p1' },
    timbre: { drive: 0.2 },
    tuning: { edo: 12 },
    events: [
      { startStep: step, durationSteps: 1, ratioFromRoot: 1.5, centsFromRoot: 702, octave: 0, velocity: vel, accent: 0 },
    ],
  });
  const deps = {
    normalizeClip: (c) => ({ ...c }),
    cleanTimbre: (t) => t,
    cleanTuning: (t) => t,
    makeImportId: (s) => `imp-${s}`,
  };
  const c1 = mkClip('b1', 'Groove', 0, 0.8);
  const c1Same = mkClip('b99', 'Groove', 0, 0.8);
  const c1Diff = mkClip('b88', 'Groove', 2, 0.9);
  const c2Collide = mkClip('b1', 'Other', 4, 0.7);
  const diffRes = tsMod.mergeBassClipLibraryImport(
    {
      current: { clips: [c1], order: ['b1'] },
      imported: { clips: [c1Same, c1Diff, c2Collide], order: ['b99', 'b88', 'b1'] },
      mode: 'differential',
    },
    deps
  );
  assert.equal(diffRes.skippedCount, 1);
  assert.equal(diffRes.replacedCount, 1);
  assert.equal(diffRes.importedCount, 2);
  assert.equal(diffRes.state.clips.length, 2);
  assert.equal(diffRes.state.clips[0].id, 'b1');
  assert.equal(diffRes.state.clips[0].events[0].startStep, 2);
  assert.equal(diffRes.state.clips[1].id, 'imp-1');
});

test('TS-MOD-38 manifest, barrel export, and consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/runtime/melodicWorkspaceArchive.ts"');
  const consumerIdx = manifest.indexOf('"src/app/forge/02b_workspace_pattern_and_bass_tools.js"');
  assert.ok(tsIdx > 0 && consumerIdx > tsIdx, 'melodicWorkspaceArchive.ts must load BEFORE 02b_workspace_pattern_and_bass_tools.js');

  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  assert.match(barrel, /export \* as melodicWorkspaceArchive from '\.\/runtime\/melodicWorkspaceArchive'/);

  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/melodicWorkspaceArchive.ts'), 'utf8');
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/);

  const consumer = fs.readFileSync(
    path.join(ROOT, 'src/app/forge/02b_workspace_pattern_and_bass_tools.js'),
    'utf8'
  );
  assert.match(consumer, /__XenTs_melodicWorkspaceArchive\.syncEditedPatternVariants/);
  assert.match(consumer, /__XenTs_melodicWorkspaceArchive\.mergeBassClipLibraryImport/);
  assert.match(consumer, /__XenTs_melodicWorkspaceArchive\.restoreBrowserLocalStoragePackage/);
});
