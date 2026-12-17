'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const storeApi = require('../src/post-oct/015d-xen-wave-material-store-w01.js');
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-core-w01.js'), 'utf8'))();
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-layers-w01.js'), 'utf8'))();
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-material-graph-w01.js'), 'utf8'))();
const layersApi = globalThis.__XenSpectralLayers;
const graphApi = globalThis.__XenMaterialGraph;

const FIELD_DEFAULTS = globalThis.__XenSpectralPaintCore.FIELD_DEFAULTS;

function createMockLocalStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); },
  };
}

function makePaintedRecipeJson(frames = 24, C = 2, rows = 8) {
  const l1 = layersApi.createLayer({ id: 'ly_1', name: 'Air Lift', colorIndex: 0, frames, C, rows });
  const l2 = layersApi.createLayer({ id: 'ly_2', name: 'Sub Trim', colorIndex: 1, frames, C, rows });
  for (let ch = 0; ch < C; ch++) {
    l1.fields.gain[ch][3 * rows + 5] = 2.0;
    l1.fields.gain[ch][4 * rows + 5] = 1.75;
    l2.fields.gain[ch][10 * rows + 1] = 0.5;
  }
  l2.blendMode = 'add';
  l2.opacity = 0.85;
  const recipe = graphApi.exportMaterialRecipe({
    name: 'Air + Sub Polish',
    docMeta: { id: 'doc_1', name: 'Lead.wav', sampleRate: 48000 },
    sessionMeta: { docId: 'doc_1', sampleRate: 48000, a: 0, b: 96000, frames, C },
    layers: [l1, l2],
    activeLayerId: l2.id,
    renderParams: { engine: 'phase-warp', formantLock: true, stn: true, crossMode: 'penetrate' },
    fxChain: [],
    layersApi,
    fieldDefs: FIELD_DEFAULTS,
  });
  return JSON.stringify(recipe);
}

describe('MATERIAL-GRAPH-02: Material Store, Auto-Persistence, Cross-Room Links & Recipe Library', () => {
  it('computes deterministic, audio-content-sensitive clip keys', () => {
    const chA = [new Float32Array([0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8])];
    const chB = [new Float32Array([0.1, -0.2, 0.3, -0.4, 0.5, -0.6, 0.7, -0.8])];
    const chC = [new Float32Array([0.9, -0.8, 0.7, -0.6, 0.5, -0.4, 0.3, -0.2])];
    const k1 = storeApi.computeClipKey({ sourceAssetId: 'a1', docName: 'Clip.wav', sampleRate: 48000, frames: 8, C: 1, channels: chA });
    const k2 = storeApi.computeClipKey({ sourceAssetId: 'a1', docName: 'Clip.wav', sampleRate: 48000, frames: 8, C: 1, channels: chB });
    const k3 = storeApi.computeClipKey({ sourceAssetId: 'a1', docName: 'Clip.wav', sampleRate: 48000, frames: 8, C: 1, channels: chC });
    assert.equal(k1, k2);
    assert.notEqual(k1, k3, 'Different audio content must produce a distinct clip key');
  });

  it('auto-persists per-clip spectral drafts across fresh store instances via metadata index + storage adapter', async () => {
    const adapter = storeApi.createMemoryAdapter();
    const ls = createMockLocalStorage();
    const store1 = storeApi.createStore({ adapter, localStorage: ls });
    const recipeJson = makePaintedRecipeJson();
    const clipKey = storeApi.computeClipKey({ docName: 'Synth.wav', sampleRate: 48000, frames: 48000, C: 2, channels: [new Float32Array(64).fill(0.25)] });

    assert.equal(store1.hasClipDraftSync(clipKey), false);
    await store1.saveClipDraft({ clipKey, docName: 'Synth.wav', sampleRate: 48000, frames: 48000, C: 2, layerCount: 2, activeLayerCount: 2, recipeJson });
    assert.equal(store1.hasClipDraftSync(clipKey), true);

    // Simulate page reload: new store reading same persisted localStorage + IDB adapter
    const store2 = storeApi.createStore({ adapter, localStorage: ls });
    assert.equal(store2.hasClipDraftSync(clipKey), true);
    const loaded = await store2.loadClipDraft(clipKey);
    assert.ok(loaded);
    assert.equal(loaded.layerCount, 2);
    assert.equal(loaded.recipeJson, recipeJson);

    await store2.deleteClipDraft(clipKey);
    assert.equal(store2.hasClipDraftSync(clipKey), false);
    assert.equal(await store2.loadClipDraft(clipKey), null);
  });

  it('enforces LRU bounds on clip drafts so storage never grows unbounded', async () => {
    const store = storeApi.createStore({ adapter: storeApi.createMemoryAdapter(), localStorage: createMockLocalStorage() });
    const recipeJson = makePaintedRecipeJson(12, 1, 8);
    for (let i = 0; i < 30; i++) {
      await store.saveClipDraft({
        clipKey: `clip_${i}`,
        docName: `Clip ${i}`,
        layerCount: 1,
        activeLayerCount: 1,
        updatedAt: 1000 + i,
        recipeJson,
      });
    }
    assert.equal(store.hasClipDraftSync('clip_0'), false, 'oldest clip draft should be evicted');
    assert.equal(store.hasClipDraftSync('clip_5'), false, 'first 6 clip drafts should be evicted');
    assert.equal(store.hasClipDraftSync('clip_29'), true, 'newest clip draft must remain');
  });

  it('supports lossless repeated cross-room Material Links (sourceBlob + recipeJson re-attached on new materialId)', async () => {
    const adapter = storeApi.createMemoryAdapter();
    const ls = createMockLocalStorage();
    const store = storeApi.createStore({ adapter, localStorage: ls });
    const recipe1 = makePaintedRecipeJson(24, 2, 8);
    const fakeSourceBlob = { type: 'audio/wav', size: 12345, tag: 'original-unpainted-pcm' };

    await store.saveMaterialLink({
      materialId: 'mat_v1',
      name: 'Vocal Take 1',
      layerCount: 2,
      activeLayerCount: 2,
      sampleRate: 48000,
      frames: 96000,
      C: 2,
      recipeJson: recipe1,
      sourceBlob: fakeSourceBlob,
    });

    const syncMeta = store.getLinkMetaSync('mat_v1');
    assert.ok(syncMeta);
    assert.equal(syncMeta.layerCount, 2);
    assert.equal(syncMeta.hasSourceBlob, true);

    // Roundtrip open from Multitrack -> restores original sourceBlob + recipe1
    const linkV1 = await store.loadMaterialLink('mat_v1');
    assert.equal(linkV1.sourceBlob.tag, 'original-unpainted-pcm');
    assert.equal(linkV1.recipeJson, recipe1);

    // Roundtrip Apply & Return -> attaches updated recipe to new materialId mat_v2 while preserving original sourceBlob
    const recipe2 = makePaintedRecipeJson(24, 2, 8);
    await store.saveMaterialLink({
      materialId: 'mat_v2',
      name: 'Vocal Take 1',
      layerCount: 3,
      activeLayerCount: 3,
      sampleRate: 48000,
      frames: 96000,
      C: 2,
      recipeJson: recipe2,
      sourceBlob: linkV1.sourceBlob,
    });

    const metaV2 = store.getLinkMetaSync('mat_v2');
    assert.equal(metaV2.layerCount, 3);
    const linkV2 = await store.loadMaterialLink('mat_v2');
    assert.equal(linkV2.sourceBlob.tag, 'original-unpainted-pcm');
    assert.equal(store.listLinkMetasSync().length, 2);
  });

  it('saves, lists, recalls, adapts to another clip length, and deletes Material Recipes in the built-in Library', async () => {
    const events = [];
    const store = storeApi.createStore({ adapter: storeApi.createMemoryAdapter(), localStorage: createMockLocalStorage() });
    const unsub = store.subscribe(ev => events.push(ev));
    const recipeJson = makePaintedRecipeJson(24, 2, 8);

    const saved = await store.saveRecipe({ name: 'Warm Air Lift', recipeJson, layerCount: 2, summary: 'Gain · Blend' });
    assert.ok(saved.id);
    assert.equal(saved.name, 'Warm Air Lift');
    assert.equal(store.listRecipesSync().length, 1);
    assert.equal(events.some(e => e.kind === 'recipe' && e.key === saved.id), true);

    const loaded = await store.loadRecipe(saved.id);
    assert.ok(loaded);
    // Apply onto a clip with different frame count (40 instead of 24) and mono (1 instead of 2)
    const imported = graphApi.importMaterialRecipe(loaded.recipeJson, {
      frames: 40,
      C: 1,
      layersApi,
      fieldDefs: FIELD_DEFAULTS,
    });
    assert.equal(imported.layers.length, 2);
    assert.equal(imported.adapted, true);
    assert.equal(imported.layers[0].name, 'Air Lift');
    assert.equal(imported.layers[1].blendMode, 'add');

    await store.deleteRecipe(saved.id);
    assert.equal(store.listRecipesSync().length, 0);
    assert.equal(await store.loadRecipe(saved.id), null);
    unsub();
  });

  it('verifies source-manifest and cross-room wiring contracts stay intact', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'source-manifest.json'), 'utf8'));
    const allMain = JSON.stringify(manifest);
    assert.ok(allMain.includes('015d-xen-wave-material-store-w01.js'), 'Material Store must be registered in source-manifest.json');

    const spaintSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-w01.js'), 'utf8');
    assert.ok(spaintSrc.includes('scheduleAutoSaveDraft('), 'SpectralPaint must auto-save clip drafts');
    assert.ok(spaintSrc.includes('tryAutoRestoreClipDraft('), 'SpectralPaint must auto-restore clip drafts');
    assert.ok(spaintSrc.includes('data-xwe-recipe-lib-drawer'), 'SpectralPaint must render the built-in Recipe Library drawer');

    const waveUiSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-ui-w01.js'), 'utf8');
    assert.ok(waveUiSrc.includes('saveMaterialLink'), 'Wave Editor sendToMultitrack must save non-destructive Material Links');

    const mtSharedSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/033-xen-multitrack-shared.js'), 'utf8');
    assert.ok(mtSharedSrc.includes('materialRecipeJson'), 'Multitrack roundtrip must pass materialRecipeJson');
    assert.ok(mtSharedSrc.includes('saveMaterialLink'), 'Multitrack roundtrip apply must re-attach Material Links');

    const mtRoomSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/032-xen-room-multitrack.js'), 'utf8');
    assert.ok(mtRoomSrc.includes('loadMaterialLink'), 'Multitrack openClipInWave must restore linked lossless source + layers');
    assert.ok(mtRoomSrc.includes('getLinkMetaSync'), 'Multitrack clips/menu must show linked Spectral Layer counts');
  });
});
