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

describe('MATERIAL-GRAPH-03: Unified Non-Destructive Post-FX Chain, Isolation & Cross-Room Links', () => {
  it('computes deterministic Post-FX signatures sensitive to params, enabled state, order, automation, and bypass', () => {
    const baseNodes = [
      { id: 'fx-1', type: 'gain', enabled: true, params: { gainDb: 3.5 }, automation: {}, targetRange: { start: 0, end: 48000 }, channels: 'all', version: 1 },
      { id: 'fx-2', type: 'reverb', enabled: true, params: { mix: 0.25, decay: 1.4 }, automation: {}, targetRange: { start: 0, end: 48000 }, channels: 'all', version: 1 },
    ];
    const sigA = graphApi.computeFxChainSignature(baseNodes, false);
    const sigB = graphApi.computeFxChainSignature(JSON.parse(JSON.stringify(baseNodes)), false);
    assert.equal(sigA, sigB);
    assert.notEqual(sigA, 'fx:none');

    const sigBypass = graphApi.computeFxChainSignature(baseNodes, true);
    assert.notEqual(sigA, sigBypass, 'Global bypass must change signature');

    const paramChanged = JSON.parse(JSON.stringify(baseNodes));
    paramChanged[0].params.gainDb = 4.0;
    assert.notEqual(sigA, graphApi.computeFxChainSignature(paramChanged, false));

    const reordered = [baseNodes[1], baseNodes[0]];
    assert.notEqual(sigA, graphApi.computeFxChainSignature(reordered, false));

    const mutedStage = JSON.parse(JSON.stringify(baseNodes));
    mutedStage[1].enabled = false;
    assert.notEqual(sigA, graphApi.computeFxChainSignature(mutedStage, false));

    assert.equal(graphApi.computeFxChainSignature([], false), 'fx:none');
  });

  it('serializes and deserializes Post-FX chains with normalized automation scaled onto clips of different lengths and skips non-portable stages', () => {
    const nodes = [
      {
        id: 'fx-10',
        type: 'gain',
        enabled: true,
        params: { gainDb: 6 },
        automation: {
          gainDb: {
            interpolation: 'linear',
            points: [
              { frame: 1000, value: 0 },
              { frame: 6000, value: 6 },
              { frame: 11000, value: -3 },
            ],
          },
        },
        targetRange: { start: 1000, end: 11000 },
        channels: 'all',
        version: 1,
      },
      { id: 'eq-1', type: 'liveRoomEQ', enabled: true, params: {}, automation: {}, targetRange: { start: 0, end: 48000 } },
      { id: 'vst-1', type: 'vstPlugin', enabled: true, params: {}, automation: {}, targetRange: { start: 0, end: 48000 } },
      {
        id: 'fx-11',
        type: 'delay',
        enabled: false,
        params: { timeMs: 240, feedback: 0.35, mix: 0.3 },
        automation: {},
        targetRange: { start: 0, end: 48000 },
        channels: [0, 1],
        version: 1,
      },
    ];

    const serialized = graphApi.serializeFxChain(nodes, { frames: 48000, bypass: true, tailMode: 'overlay' });
    assert.equal(serialized.bypass, true);
    assert.equal(serialized.tailMode, 'overlay');
    assert.equal(serialized.skippedNonPortable, 2);
    assert.equal(serialized.stages.length, 2);
    assert.equal(serialized.stages[0].type, 'gain');
    assert.equal(serialized.stages[0].automation.gainDb.points[0].t, 0);
    assert.equal(serialized.stages[0].automation.gainDb.points[1].t, 0.5);
    assert.equal(serialized.stages[0].automation.gainDb.points[2].t, 1);

    // Deserialize onto a 2x longer clip with a custom selection range [4000..24000]
    let seq = 100;
    const restored = graphApi.deserializeFxChain(serialized, {
      frames: 96000,
      selection: { start: 4000, end: 24000 },
      registryTypes: new Set(['gain', 'delay', 'reverb']),
      nextId: () => `rebuilt-${++seq}`,
    });
    assert.equal(restored.bypass, true);
    assert.equal(restored.tailMode, 'overlay');
    assert.equal(restored.nodes.length, 2);
    assert.equal(restored.nodes[0].id, 'rebuilt-101');
    assert.equal(restored.nodes[0].params.gainDb, 6);
    assert.deepEqual(restored.nodes[0].targetRange, { start: 4000, end: 24000 });
    const pts = restored.nodes[0].automation.gainDb.points;
    assert.equal(pts[0].frame, 4000);
    assert.ok(Math.abs(pts[1].frame - 14000) <= 1, `midpoint should scale near 14000, got ${pts[1].frame}`);
    assert.equal(pts[2].frame, 23999);
    assert.equal(restored.nodes[1].enabled, false);
    assert.deepEqual(restored.nodes[1].channels, [0, 1]);
  });

  it('isolates Post-FX updates from the STFT Spectral Render cache (0 ms cache hit preserved)', () => {
    const frames = 64, C = 2, rows = 8;
    const g = graphApi.createGraph({ docId: 'doc_fx_iso', docRevision: 1, sampleRate: 48000, a: 0, b: 48000, frames, C });
    const l1 = layersApi.createLayer({ id: 'ly_1', name: 'Presence', colorIndex: 0, frames, C, rows });
    l1.fields.gain[0][4 * rows + 3] = 1.8;
    const layers = [l1];
    const renderParams = { engine: 'phase-warp', ipdLock: true, stn: true, formantLock: false, crossMode: 'penetrate' };

    const plan1 = graphApi.planEvaluation(g, { layers, renderParams });
    assert.equal(plan1.mode, 'full');
    graphApi.recordResult(g, {
      cacheKey: plan1.cacheKey,
      compositeKey: plan1.compositeKey,
      renderParamsKey: plan1.renderParamsKey,
      layers,
      channels: [new Float32Array(48000), new Float32Array(48000)],
      mode: 'full',
      elapsedMs: 18,
    });
    assert.equal(g.stats.full, 1);

    // Mutate Post-FX chain multiple times (add stage, tweak param, toggle bypass)
    const fxNodes1 = [{ type: 'gain', enabled: true, params: { gainDb: 3 } }];
    const r1 = graphApi.setFxSignature(g, graphApi.computeFxChainSignature(fxNodes1, false), 1, false);
    assert.equal(r1.invalidatedRender, false);
    assert.equal(r1.fxChanged, true);

    const fxNodes2 = [
      { type: 'gain', enabled: true, params: { gainDb: 5.5 } },
      { type: 'reverb', enabled: true, params: { mix: 0.4 } },
    ];
    const r2 = graphApi.setFxSignature(g, graphApi.computeFxChainSignature(fxNodes2, true), 2, true);
    assert.equal(r2.invalidatedRender, false);
    assert.equal(r2.fxChanged, true);

    // Spectral render plan must STILL be an exact 0 ms cache hit!
    const plan2 = graphApi.planEvaluation(g, { layers, renderParams });
    assert.equal(plan2.mode, 'cache-hit');
    assert.equal(plan2.reusedFraction, 1);
    assert.equal(g.stats.full, 1, 'Full STFT render count must not increment when only Post-FX changes');

    const desc = graphApi.describeGraph(g, layers);
    assert.equal(desc.fxCount, 2);
    assert.equal(desc.fxBypassed, true);
    assert.equal(desc.modeLabel, 'Cached (0 ms)');
  });

  it('supports FX-only Material Recipes and rejects empty recipes with neither layers nor FX', () => {
    const fxPayload = graphApi.serializeFxChain([
      { type: 'gain', enabled: true, params: { gainDb: -2.5 }, automation: {}, targetRange: { start: 0, end: 24000 }, channels: 'all', version: 1 },
      { type: 'reverb', enabled: true, params: { mix: 0.22 }, automation: {}, targetRange: { start: 0, end: 24000 }, channels: 'all', version: 1 },
    ], { frames: 24000, bypass: false, tailMode: 'extend' });

    const recipe = graphApi.exportMaterialRecipe({
      name: 'Clean Room FX',
      docMeta: { id: 'd2', name: 'Piano.wav', sampleRate: 48000 },
      sessionMeta: { docId: 'd2', sampleRate: 48000, a: 0, b: 24000, frames: 0, C: 2 },
      layers: [],
      activeLayerId: null,
      fxChain: fxPayload,
      layersApi,
      fieldDefs: FIELD_DEFAULTS,
    });

    const imported = graphApi.importMaterialRecipe(JSON.stringify(recipe), { frames: 1, C: 2, layersApi, fieldDefs: FIELD_DEFAULTS });
    assert.equal(imported.layers.length, 0);
    assert.equal(imported.activeLayerId, null);
    assert.equal(imported.fxCount, 2);
    assert.equal(imported.adapted, false);

    const rebuilt = graphApi.deserializeFxChain(imported.fxChain, { frames: 48000 });
    assert.equal(rebuilt.nodes.length, 2);
    assert.equal(rebuilt.nodes[0].params.gainDb, -2.5);
    assert.equal(rebuilt.nodes[1].params.mix, 0.22);

    const emptyRecipe = graphApi.exportMaterialRecipe({
      name: 'Empty',
      sessionMeta: { frames: 0, C: 1 },
      layers: [],
      fxChain: { bypass: false, tailMode: 'extend', stages: [], skippedNonPortable: 0 },
    });
    assert.throws(() => graphApi.importMaterialRecipe(emptyRecipe, { frames: 1, C: 1 }), /no layers or FX/i);
  });

  it('persists combined Spectral Layer + Post-FX counts across Recipe Library, clip drafts, and cross-room Material Links', async () => {
    const adapter = storeApi.createMemoryAdapter();
    const ls = createMockLocalStorage();
    const store1 = storeApi.createStore({ adapter, localStorage: ls });

    const frames = 20, C = 2, rows = 8;
    const l1 = layersApi.createLayer({ id: 'ly_1', name: 'Air', colorIndex: 0, frames, C, rows });
    l1.fields.gain[0][2 * rows + 4] = 1.6;
    const fxPayload = graphApi.serializeFxChain([
      { type: 'gain', enabled: true, params: { gainDb: 2.0 }, automation: {}, targetRange: { start: 0, end: 48000 } },
      { type: 'reverb', enabled: true, params: { mix: 0.18 }, automation: {}, targetRange: { start: 0, end: 48000 } },
    ], { frames: 48000 });
    const recipeJson = JSON.stringify(graphApi.exportMaterialRecipe({
      name: 'Vocal Polish',
      docMeta: { id: 'd3', name: 'Vocal.wav', sampleRate: 48000 },
      sessionMeta: { docId: 'd3', sampleRate: 48000, a: 0, b: 48000, frames, C },
      layers: [l1],
      activeLayerId: l1.id,
      fxChain: fxPayload,
      layersApi,
      fieldDefs: FIELD_DEFAULTS,
    }));

    const rec = await store1.saveRecipe({ name: 'Vocal Polish', recipeJson });
    assert.equal(rec.layerCount, 1);
    assert.equal(rec.fxCount, 2, 'saveRecipe must auto-parse fxCount when omitted');

    await store1.saveMaterialLink({
      materialId: 'mat_combo_1',
      name: 'Vocal Take',
      layerCount: 1,
      activeLayerCount: 1,
      fxCount: 2,
      recipeJson,
      sourceBlob: { type: 'audio/wav', size: 8192 },
    });

    await store1.saveClipDraft({
      clipKey: 'clip_combo_1',
      docName: 'Vocal.wav',
      layerCount: 1,
      activeLayerCount: 1,
      fxCount: 2,
      recipeJson,
    });

    // Reload store from shared storage + localStorage index
    const store2 = storeApi.createStore({ adapter, localStorage: ls });
    const recipes = store2.listRecipesSync();
    assert.equal(recipes.length, 1);
    assert.equal(recipes[0].layerCount, 1);
    assert.equal(recipes[0].fxCount, 2);

    const linkMeta = store2.getLinkMetaSync('mat_combo_1');
    assert.equal(linkMeta.layerCount, 1);
    assert.equal(linkMeta.fxCount, 2);

    const draft = await store2.loadClipDraft('clip_combo_1');
    assert.equal(draft.layerCount, 1);
    assert.equal(draft.fxCount, 2);
  });

  it('verifies zero dead chain.stages references and end-to-end non-destructive FX wiring contracts', () => {
    const spaintSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-w01.js'), 'utf8');
    assert.equal(spaintSrc.includes('this.ed?.chain?.stages'), false, 'Dead this.ed?.chain?.stages reference must be removed');
    assert.ok(spaintSrc.includes('syncFxGraphNode('), 'SpectralPaint must sync Wave Editor nodes into Material Graph');

    const waveUiSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-ui-w01.js'), 'utf8');
    assert.ok(waveUiSrc.includes('serializeFxChainForRecipe('), 'WaveEditor must serialize portable FX chain for recipes');
    assert.ok(waveUiSrc.includes('restoreFxChainFromRecipe('), 'WaveEditor must restore portable FX chain from recipes');
    assert.ok(waveUiSrc.includes('renderNonDestructiveOutput('), 'WaveEditor must expose non-destructive Spectral -> Post-FX render pipeline');

    const mtSharedSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/033-xen-multitrack-shared.js'), 'utf8');
    assert.ok(mtSharedSrc.includes('renderNonDestructiveOutput'), 'Multitrack RoundTrip apply must use non-destructive Spectral -> Post-FX output');
    assert.ok(mtSharedSrc.includes('fxCount:out.fxCount'), 'Multitrack RoundTrip must persist fxCount in Material Link');

    const mtRoomSrc = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/032-xen-room-multitrack.js'), 'utf8');
    assert.ok(mtRoomSrc.includes('data-xmt-material-fx'), 'Multitrack clips must expose data-xmt-material-fx badge metadata');
  });
});
