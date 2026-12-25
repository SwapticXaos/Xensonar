'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsModule() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/carrierBodyProfiles.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_carrierBodyProfiles;`)();
  assert.ok(mod, 'must export __XenTs_carrierBodyProfiles');
  return mod;
}

// Exact pre-TS-MOD-25 legacy JS reference implementations from src/app/forge/04_profiles_and_body_models.js
const LEGACY = (() => {
  const b4 = (e = '') => ({ status: 'missing', fingerprint: null, reason: e, lastError: null });
  const zBe = () => ({
    carrierInput: null,
    donorInput: null,
    skeletonMeta: b4('No carrier skeleton available yet.'),
    continuityMeta: b4('No continuity analysis available yet.'),
    donorAnalysisMeta: b4('No donor analysis available yet.'),
    donorAtlasMeta: b4('No donor atlas available yet.'),
    bindingMeta: b4('No binding preview available yet.'),
    gestaltFieldMeta: b4('No Gestalt field available yet.'),
    materialFieldMeta: b4('No material field available yet.'),
    materialAllocationMeta: b4('No material allocation available yet.'),
    renderEligibility: { canPreviewV2: false, reason: 'V2 preview not ready yet.' },
  });
  const GBe = (e, t) =>
    e.status === 'building'
      ? 'V2 derivations are currently being updated.'
      : e.status === 'dirty'
        ? 'V2 derivations are updated automatically.'
        : e.status === 'error'
          ? e.lastError || e.reason || 'V2 derivation failed.'
          : e.reason || t;
  const gR = (e) => {
    const t = e.freshness;
    const n = e.donorUseMode === 'raw_texture_overlay';
    const r =
      [
        t.skeletonMeta,
        t.continuityMeta,
        t.gestaltFieldMeta,
        t.donorAnalysisMeta,
        t.donorAtlasMeta,
        n ? t.materialFieldMeta : null,
        n ? t.materialAllocationMeta : null,
        t.bindingMeta,
      ].find((i) => i?.status === 'error') ?? null;
    if (r) return { canPreviewV2: false, reason: r.lastError || r.reason || 'V2 derivation failed.' };
    if (e.busy !== 'none') return { canPreviewV2: false, reason: 'v2 derivations are currently being updated.' };
    if (t.continuityMeta.status === 'dirty' || t.continuityMeta.status === 'building') {
      return { canPreviewV2: false, reason: GBe(t.continuityMeta, 'Continuity analysis is being updated.') };
    }
    const a = [
      { meta: t.skeletonMeta, fallback: 'Carrier analysis is not available yet.' },
      { meta: t.gestaltFieldMeta, fallback: 'Carrier analysis is not available yet.' },
      { meta: t.donorAnalysisMeta, fallback: 'Donor atlas is not available yet.' },
      { meta: t.donorAtlasMeta, fallback: 'Donor atlas is not available yet.' },
      { meta: t.bindingMeta, fallback: 'Synthetic mapping is not available yet.' },
    ];
    if (n) {
      a.push(
        { meta: t.materialFieldMeta, fallback: 'Raw Texture Layer also requires the donor material field.' },
        { meta: t.materialAllocationMeta, fallback: 'Raw Texture Layer also requires material allocation.' }
      );
    }
    const o = a.find(({ meta: i }) => i.status !== 'ready');
    return o
      ? { canPreviewV2: false, reason: GBe(o.meta, o.fallback) }
      : {
          canPreviewV2: true,
          reason: n
            ? 'V2 preview ready · Raw Texture Layer is explicitly active.'
            : e.donorUseMode === 'timbre_projection'
              ? 'Donor Projection ready.'
              : 'V2 preview ready · synthetic pigment without Raw Texture Layer.',
        };
  };
  const hTe = {
    skeleton: 'skeletonMeta',
    continuity: 'continuityMeta',
    donorAnalysis: 'donorAnalysisMeta',
    donorAtlas: 'donorAtlasMeta',
    binding: 'bindingMeta',
    gestaltField: 'gestaltFieldMeta',
    materialField: 'materialFieldMeta',
    materialAllocation: 'materialAllocationMeta',
  };
  const mTe = Object.freeze({
    carrierInput: ['skeleton', 'continuity'],
    donorInput: ['donorAnalysis'],
    transferProfile: ['materialAllocation'],
    skeleton: ['binding', 'gestaltField'],
    continuity: [],
    donorAnalysis: ['donorAtlas'],
    donorAtlas: ['binding', 'materialField'],
    binding: [],
    gestaltField: ['materialAllocation'],
    materialField: ['materialAllocation'],
    materialAllocation: [],
  });
  const gTe = (e) => {
    const t = [];
    const n = new Set();
    const r = [e];
    while (r.length) {
      const a = r.shift();
      for (const o of mTe[a]) {
        if (!n.has(o)) {
          n.add(o);
          t.push(o);
          r.push(o);
        }
      }
    }
    return t;
  };
  const yTe = (e, t) => {
    switch (t) {
      case 'skeleton': return !!e.skeleton;
      case 'continuity': return !!e.continuityGraph;
      case 'donorAnalysis': return !!e.donorTensor;
      case 'donorAtlas': return !!e.donorAtlas;
      case 'binding': return e.bindingPreview.length > 0;
      case 'gestaltField': return !!e.gestaltField;
      case 'materialField': return !!e.materialField;
      case 'materialAllocation': return !!e.materialAllocationPreview;
    }
  };
  const _w = (e, t, n) => {
    const r = { ...e.freshness };
    for (const a of gTe(t)) {
      const o = hTe[a];
      const i = r[o];
      r[o] = { ...i, status: yTe(e, a) ? 'dirty' : 'missing', reason: n[a] ?? i.reason, lastError: null };
    }
    return r;
  };
  return { b4, zBe, GBe, gR, hTe, mTe, gTe, yTe, _w };
})();

function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeBaseState(overrides = {}) {
  return {
    skeleton: null,
    summary: null,
    continuityGraph: null,
    continuitySummary: null,
    donorAnchors: [],
    donorTensor: null,
    donorSummary: null,
    donorAtlas: null,
    donorAtlasSummary: null,
    gestaltField: null,
    gestaltFieldSummary: null,
    materialField: null,
    materialFieldSummary: null,
    materialAllocationPreview: null,
    materialAllocationSummary: null,
    bindingPreview: [],
    bindingSummary: null,
    overlayVisible: true,
    continuityOverlayVisible: false,
    bindingOverlayVisible: true,
    busy: 'none',
    transferPresetId: 'custom',
    transferMacroAxes: { carrierFidelity: 0.72, donorLoad: 0.45, materialFocus: 0.5, leakProtection: 0.68 },
    transferProfile: null,
    donorUseMode: 'synthetic_pigment',
    freshness: TS.createInitialFreshnessState(),
    ...overrides,
  };
}

const TS = loadTsModule();
const rand = makePrng(0x25c0ffee);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

console.log('TS-MOD-25 Carrier-Donor V2 Freshness DAG & Body-Source Models Parity Suite');

test('DAG topology & initial freshness state match legacy 100%', () => {
  assert.deepEqual(TS.createInitialFreshnessState(), LEGACY.zBe());
  assert.deepEqual(TS.V2_FRESHNESS_META_KEYS, LEGACY.hTe);
  assert.deepEqual(TS.V2_FRESHNESS_DEPS, LEGACY.mTe);
  for (const node of Object.keys(LEGACY.mTe)) {
    assert.deepEqual(TS.collectDependentV2Stages(node), LEGACY.gTe(node));
  }
});

test('500 randomized cases: render eligibility & DAG invalidation parity', () => {
  const statuses = ['missing', 'building', 'ready', 'dirty', 'error'];
  const modes = ['synthetic_pigment', 'timbre_projection', 'raw_texture_overlay'];
  const busies = ['none', 'carrier', 'donor', 'binding'];
  const roots = Object.keys(LEGACY.mTe);
  const metaKeys = Object.values(LEGACY.hTe);

  for (let i = 0; i < 500; i++) {
    const f = TS.createInitialFreshnessState();
    for (const key of metaKeys) {
      const st = i % 5 === 0 ? 'ready' : statuses[Math.floor(rand() * statuses.length)];
      f[key] = {
        status: st,
        fingerprint: st === 'ready' ? { key: `fp-${i}`, updatedAt: i } : null,
        reason: `reason-${key}-${i}`,
        lastError: st === 'error' && i % 2 === 0 ? `err-${i}` : null,
      };
    }
    const state = makeBaseState({
      skeleton: rand() > 0.4 ? { id: 1 } : null,
      continuityGraph: rand() > 0.4 ? { id: 2 } : null,
      donorTensor: rand() > 0.4 ? { id: 3 } : null,
      donorAtlas: rand() > 0.4 ? { id: 4 } : null,
      bindingPreview: rand() > 0.4 ? [{ id: 5 }] : [],
      gestaltField: rand() > 0.4 ? { id: 6 } : null,
      materialField: rand() > 0.4 ? { id: 7 } : null,
      materialAllocationPreview: rand() > 0.4 ? { id: 8 } : null,
      donorUseMode: modes[i % modes.length],
      busy: i % 5 === 0 ? 'none' : busies[i % busies.length],
      freshness: f,
    });

    assert.deepEqual(TS.evaluateV2RenderEligibility(state), LEGACY.gR(state));

    const root = roots[i % roots.length];
    const reasons = {
      skeleton: `sk-${i}`,
      binding: `bd-${i}`,
      materialAllocation: `ma-${i}`,
    };
    assert.deepEqual(TS.invalidateV2Stages(state, root, reasons), LEGACY._w(state, root, reasons));
  }
});

test('Full V2 pipeline reducer sequence reaches eligible ready state and invalidates cleanly', () => {
  const cFp = { key: 'carrier:1', updatedAt: 100 };
  const dFp = { key: 'donor:1', updatedAt: 200 };
  let st = makeBaseState({ donorUseMode: 'raw_texture_overlay' });
  assert.equal(st.freshness.renderEligibility.canPreviewV2, false);

  st = TS.beginCarrierSkeletonBuild(st, cFp);
  assert.equal(st.busy, 'carrier');
  assert.equal(st.freshness.skeletonMeta.status, 'building');

  st = TS.finishCarrierSkeletonBuild(st, cFp, { nodes: 4 }, { n: 4 }, { edges: 2 }, { e: 2 });
  assert.equal(st.busy, 'none');
  assert.equal(st.freshness.skeletonMeta.status, 'ready');
  assert.equal(st.freshness.continuityMeta.status, 'ready');

  st = TS.beginDonorAnalysisBuild(st, dFp);
  assert.equal(st.busy, 'donor');
  st = TS.finishDonorAnalysisBuild(st, dFp, [{ a: 1 }], { atoms: 10 }, { s: 1 });
  assert.equal(st.freshness.donorAnalysisMeta.status, 'ready');

  st = TS.beginDonorAtlasBuild(st);
  st = TS.finishDonorAtlasBuild(st, { atlas: 1 }, { a: 1 });
  assert.equal(st.freshness.donorAtlasMeta.status, 'ready');
  assert.equal(st.freshness.bindingMeta.status, 'dirty');

  st = TS.beginGestaltFieldBuild(st);
  st = TS.finishGestaltFieldBuild(st, { g: 1 }, { gs: 1 });
  assert.equal(st.freshness.gestaltFieldMeta.status, 'ready');

  st = TS.beginMaterialFieldBuild(st);
  st = TS.finishMaterialFieldBuild(st, { m: 1 }, { ms: 1 });
  assert.equal(st.freshness.materialFieldMeta.status, 'ready');
  assert.equal(st.freshness.materialAllocationMeta.status, 'dirty');

  st = TS.beginMaterialAllocationBuild(st);
  st = TS.finishMaterialAllocationBuild(st, { alloc: 1 }, { as: 1 }, 500);
  assert.equal(st.freshness.materialAllocationMeta.status, 'ready');
  assert.deepEqual(st.freshness.materialAllocationMeta.fingerprint, {
    key: 'materialAllocation:carrier:1:donor:1',
    updatedAt: 500,
  });

  st = TS.beginBindingBuild(st);
  st = TS.finishBindingBuild(st, [{ b: 1 }], { bs: 1 }, 600);
  assert.equal(st.freshness.bindingMeta.status, 'ready');
  assert.deepEqual(st.freshness.bindingMeta.fingerprint, {
    key: 'binding:carrier:1:donor:1',
    updatedAt: 600,
  });
  assert.equal(st.freshness.renderEligibility.canPreviewV2, true);
  assert.match(st.freshness.renderEligibility.reason, /Raw Texture Layer/);

  // Switching donor use mode updates eligibility reason immediately
  const proj = TS.setV2DonorUseMode(st, 'timbre_projection');
  assert.equal(proj.freshness.renderEligibility.canPreviewV2, true);
  assert.equal(proj.freshness.renderEligibility.reason, 'Donor Projection ready.');

  // Applying transfer preset invalidates only materialAllocation
  const afterPreset = TS.applyV2TransferPreset(st, 'resonant_voice', (x) => ({ resolved: x.presetId }));
  assert.equal(afterPreset.transferPresetId, 'resonant_voice');
  assert.equal(afterPreset.freshness.materialAllocationMeta.status, 'dirty');
  assert.equal(afterPreset.freshness.renderEligibility.canPreviewV2, false);

  // Applying custom macro axes clamps and switches preset to custom
  const afterMacro = TS.applyV2TransferMacroAxes(st, { carrierFidelity: 2.5 }, (x) => x.macro);
  assert.equal(afterMacro.transferPresetId, 'custom');
  assert.equal(afterMacro.transferMacroAxes.carrierFidelity, 1);
  assert.equal(afterMacro.freshness.materialAllocationMeta.status, 'dirty');

  // Marking carrier dirty invalidates skeleton, continuity, binding, gestaltField, materialAllocation
  const afterCarrierDirty = TS.markCarrierV2Dirty(st, { key: 'carrier:2', updatedAt: 700 });
  assert.equal(afterCarrierDirty.freshness.skeletonMeta.status, 'dirty');
  assert.equal(afterCarrierDirty.freshness.continuityMeta.status, 'dirty');
  assert.equal(afterCarrierDirty.freshness.bindingMeta.status, 'dirty');
  assert.equal(afterCarrierDirty.freshness.gestaltFieldMeta.status, 'dirty');
  assert.equal(afterCarrierDirty.freshness.materialAllocationMeta.status, 'dirty');
  assert.equal(afterCarrierDirty.freshness.donorAtlasMeta.status, 'ready');

  // Marking donor dirty invalidates donorAnalysis, donorAtlas, binding, materialField, materialAllocation
  const afterDonorDirty = TS.markDonorV2Dirty(st, { key: 'donor:2', updatedAt: 800 });
  assert.equal(afterDonorDirty.freshness.donorAnalysisMeta.status, 'dirty');
  assert.equal(afterDonorDirty.freshness.donorAtlasMeta.status, 'dirty');
  assert.equal(afterDonorDirty.freshness.bindingMeta.status, 'dirty');
  assert.equal(afterDonorDirty.freshness.materialFieldMeta.status, 'dirty');
  assert.equal(afterDonorDirty.freshness.materialAllocationMeta.status, 'dirty');
  assert.equal(afterDonorDirty.freshness.skeletonMeta.status, 'ready');

  // Failure reducers record error and disable preview
  assert.equal(TS.failCarrierSkeletonBuild(st, 'boom1').freshness.renderEligibility.canPreviewV2, false);
  assert.equal(TS.failDonorAnalysisBuild(st, 'boom2').freshness.donorAnalysisMeta.lastError, 'boom2');
  assert.equal(TS.failDonorAtlasBuild(st, 'boom3').freshness.donorAtlasMeta.lastError, 'boom3');
  assert.equal(TS.failGestaltFieldBuild(st, 'boom4').freshness.gestaltFieldMeta.lastError, 'boom4');
  assert.equal(TS.failMaterialFieldBuild(st, 'boom5').freshness.materialFieldMeta.lastError, 'boom5');
  assert.equal(TS.failMaterialAllocationBuild(st, 'boom6').freshness.materialAllocationMeta.lastError, 'boom6');
  assert.equal(TS.failBindingBuild(st, 'boom7').freshness.bindingMeta.lastError, 'boom7');
  assert.equal(TS.recomputeV2Eligibility(st).freshness.renderEligibility.canPreviewV2, true);
});

test('BODY_SOURCE_MODELS catalog & resolveBodySourceModel fallback parity', () => {
  const modes = [
    'raw_oscillator',
    'neutral_pigment',
    'audio_donor',
    'legacy_direct',
    'harmonic_xplore',
    'spektral_synthese',
  ];
  assert.deepEqual(Object.keys(TS.BODY_SOURCE_MODELS), modes);
  for (const mode of modes) {
    assert.equal(TS.resolveBodySourceModel(mode), TS.BODY_SOURCE_MODELS[mode]);
    assert.equal(TS.BODY_SOURCE_MODELS[mode].mode, mode);
  }
  assert.equal(TS.resolveBodySourceModel('unknown_mode'), TS.BODY_SOURCE_MODELS.raw_oscillator);
  assert.equal(TS.BODY_SOURCE_MODELS.audio_donor.requiresAudioDonor, true);
  assert.equal(TS.BODY_SOURCE_MODELS.legacy_direct.isFallback, true);
});

test('Consumer wiring, lazy markers & zero window.__* writes in carrierBodyProfiles.ts', () => {
  const compiled = compileOne(path.join(ROOT, 'src/ts/runtime/carrierBodyProfiles.ts'));
  assert.doesNotMatch(compiled, /window\.__/, 'TS runtime module must never write window.__* globals');

  const consumer = fs.readFileSync(path.join(ROOT, 'src/app/forge/04_profiles_and_body_models.js'), 'utf8');
  assert.ok(consumer.includes('createInitialFreshnessState'));
  assert.ok(consumer.includes('markCarrierV2Dirty'));
  assert.ok(consumer.includes('BODY_SOURCE_MODELS'));
  assert.ok(consumer.includes('resolveBodySourceModel'));
  const lazyMarkers = consumer.match(/\/\*\s*xen-lazy:lab\s*\*\//g) || [];
  assert.equal(lazyMarkers.length, 2, 'must preserve both /* xen-lazy:lab */ markers');
});

console.log(`ALL ${passed} TS-MOD-25 parity & wiring tests passed.`);
