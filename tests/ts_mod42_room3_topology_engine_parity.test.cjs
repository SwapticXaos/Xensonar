'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod42() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/room3TopologyEngine.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_room3TopologyEngine;`)();
  assert.ok(mod, 'must export __XenTs_room3TopologyEngine');
  return mod;
}

function makeSampleNodes() {
  return [
    { id: 'n1', residentId: 'res-1', label: '3/2', x: 200, y: 180, freq: 330, energy: 0.75, ratio: 1.5, myzelEffectModuleType: 'drive' },
    { id: 'n2', residentId: 'res-2', label: '5/4', x: 255, y: 205, freq: 275, energy: 0.55, ratio: 1.25, myzelEffectPresetId: 'vokal' },
    { id: 'n3', residentId: 'res-3', label: '7/4', x: 310, y: 240, freq: 385, energy: 0.4, ratio: 1.75 },
    { id: 'n4', residentId: 'res-4', label: '9/8', x: 640, y: 390, freq: 247.5, energy: 0.25, ratio: 1.125, isCustomResident: true, customResidentSound: 'custom-1' },
  ];
}

test('TS-MOD-42 effect catalog, presets, aura falloff deduplication & spatial field probe', () => {
  const mod = loadTsMod42();

  assert.equal(mod.NODE_EFFECT_ORDER.length, 11);
  assert.equal(mod.resolveEffectModuleType('wavefolder'), 'wavefolder');
  assert.equal(mod.resolveEffectModuleType('bogus'), null);
  assert.equal(mod.mapEffectTypeToPresetId('formant_filter'), 'vokal');
  assert.equal(mod.mapPresetIdToEffectType('dreckecke'), 'drive');
  assert.equal(mod.getPresetHue('vokal'), 318);
  assert.equal(mod.computeEffectFamilyAffinity('distortion', 'distortion'), 1);
  assert.equal(mod.computeEffectFamilyAffinity('distortion', 'delay'), 0.92);

  // Unified aura falloff monotonic decay
  const f0 = mod.computeAuraFalloff(0, 150, 1.7);
  const fMid = mod.computeAuraFalloff(75, 150, 1.7);
  const fFar = mod.computeAuraFalloff(220, 150, 1.7);
  assert.equal(f0, 1);
  assert.ok(fMid > fFar && fMid < f0);

  // Full spatial field probe + nodal relation layer
  const nodes = makeSampleNodes();
  const probe = mod.probeRoom3SpatialField({ nodes, ball: { x: 230, y: 195 }, width: 800, height: 600 });
  assert.equal(probe.nodeConfigs.length, 4);
  assert.equal(probe.nodeConfigs[0].config.effectId, 'drive');
  assert.equal(probe.nodeConfigs[1].config.effectId, 'formant_filter');
  assert.equal(probe.nodeConfigs[3].config.effectId, 'resonator');
  assert.ok(probe.auraOverlaps.length >= 1, 'close nodes should produce aura overlaps');
  assert.ok(probe.ball.activeRelations.length >= 1, 'ball near overlapping pair should detect relations');
  assert.ok(probe.ball.spatialEffectMix.driveAmount > 0);
  assert.ok(probe.ball.spatialEffectMix.formantAmount > 0);

  const relLayer = mod.computeNodalRelationLayer({ nodes, width: 800, height: 600 });
  assert.equal(relLayer.status, 'computed');
  assert.equal(relLayer.relationCount, 6);
  assert.ok(relLayer.clusters.length >= 1, 'clustered nodes should form at least one cluster');
  assert.ok(relLayer.field.fieldTension >= 0 && relLayer.field.fieldTension <= 1);
});

test('TS-MOD-42 deterministic Room 3 topology frame & snapshot assembly', () => {
  const mod = loadTsMod42();
  const nodes = makeSampleNodes();
  const cursor = { x: 220, y: 190, vx: 1.5, vy: -0.5 };
  const prevConstellation = {
    ratios: [1.25, 1.5, 1.875],
    tension: 0.2,
    brightness: 0.5,
    centroidX: 0.5,
    centroidY: 0.5,
    flux: 0.1,
  };
  const parseRatio = (label) => {
    const [a, b] = String(label).split('/').map(Number);
    return a > 0 && b > 0 ? a / b : 1;
  };

  const frame = mod.runRoom3TopologyFrame(
    {
      nodes,
      cursor,
      params: { tension: 0.6, slimLayers: 0.2, rawReality: 0.3 },
      baseFreq: 220,
      width: 800,
      height: 600,
      targetGameHeight: 400,
      previousConstellation: prevConstellation,
    },
    parseRatio,
    () => 0.5
  );

  assert.equal(typeof frame.statusLine, 'string');
  assert.ok(frame.cursorYForGame >= 0 && frame.cursorYForGame <= 400);
  assert.equal(frame.snapshot.myzelAudioNodes.length, 4);
  assert.equal(frame.snapshot.myzelAudioWidth, 800);
  assert.equal(frame.snapshot.myzelAudioHeight, 600);
  assert.ok(frame.snapshot.myzelTopologicalRelationCount >= 1);
  assert.ok(frame.constellationState.flux >= 0 && frame.constellationState.flux <= 1);
});

test('TS-MOD-42 resident viewport coupling, sonar wave excitation cooldown & Room 3 body cache', () => {
  const mod = loadTsMod42();
  const nodes = makeSampleNodes();

  // Viewport scaling & ball coupling
  const vpFrame = mod.prepareResidentViewportFrame({
    active: true,
    config: { residentBallCoupling: { oscillatorBall: true } },
    nodes,
    oscillatorBall: { x: 100, y: 90 },
    sourceWidth: 800,
    sourceHeight: 600,
    targetWidth: 400,
    targetHeight: 300,
  });
  assert.equal(vpFrame.active, true);
  assert.equal(vpFrame.mappedCount, 4);
  assert.equal(vpFrame.residents[0].x, 100);
  assert.equal(vpFrame.residents[0].y, 90);
  assert.ok(vpFrame.residents[0].node.energy >= 0.9, 'oscillator ball on resident boosts energy');

  // Ripple & sector excitation with WeakMap cooldown enforcement
  const ripples = [{ x: 100, y: 90, prevRadius: 0, radius: 10, maxRadius: 200, decay: 1 }];
  const hits1 = mod.evaluateResidentWaveExcitations(
    {
      frame: vpFrame,
      active: true,
      config: { residentWaveExcitation: { sonarWaves: true }, residentElasticPitch: true },
      ripples,
      sectorPulses: [],
      nowMs: 1000,
      targetFreq: 220,
    },
    (norm) => Math.max(0, 1 - norm)
  );
  assert.equal(hits1.length, 1);
  assert.equal(hits1[0].sourceKind, 'ripple');
  assert.equal(hits1[0].targetId, 'res-1');

  // Second hit within 120ms cooldown must be suppressed
  const hitsCooldown = mod.evaluateResidentWaveExcitations(
    {
      frame: vpFrame,
      active: true,
      config: { residentWaveExcitation: { sonarWaves: true }, residentElasticPitch: true },
      ripples,
      sectorPulses: [],
      nowMs: 1050,
      targetFreq: 220,
    },
    (norm) => Math.max(0, 1 - norm)
  );
  assert.equal(hitsCooldown.length, 0);

  // Sector pulse after cooldown triggers sector excitation
  const hitsSector = mod.evaluateResidentWaveExcitations(
    {
      frame: vpFrame,
      active: true,
      config: { residentWaveExcitation: { sonarWaves: true }, residentElasticPitch: false },
      ripples: [],
      sectorPulses: [{ x: 80, y: 90, prevRadius: 12, radius: 24, maxRadius: 200, decay: 1, direction: 'right' }],
      nowMs: 1200,
      targetFreq: 220,
    },
    (norm) => Math.max(0, 1 - norm)
  );
  assert.equal(hitsSector.length, 1);
  assert.equal(hitsSector[0].sourceKind, 'sector');

  // Room 3 body memoization rebuilds only when tracked keys change
  let buildCount = 0;
  const builders = {
    buildField: () => ({ f: ++buildCount }),
    buildTimbre: () => ({ t: buildCount }),
    buildModal: () => ({ m: buildCount }),
  };
  const cache = { values: [] };
  const snap = {
    constellationTension: 0.4,
    tensionField: 0.2,
    constellationFlux: 0.1,
    constellationBrightness: 0.5,
    coherence: 0.7,
    myceliumBallSpeed: 2,
    layoutSpread: 0.3,
    nearestNodeEnergy: 0.6,
    constellationCentroidX: 0.5,
    constellationCentroidY: 0.5,
    constellationRatios: [1.2, 1.5, 1.8],
  };
  const controls = { roughness: 0.1, air: 0.2, coupling: 0.3, material: 0.4, resonance: 0.5 };
  mod.prepareRoom3BodyMemoized(cache, snap, 0.8, controls, 110, 'p1', builders);
  assert.equal(buildCount, 1);
  mod.prepareRoom3BodyMemoized(cache, snap, 0.8, controls, 110, 'p1', builders);
  assert.equal(buildCount, 1, 'identical inputs must hit cache');
  controls.resonance = 0.6;
  mod.prepareRoom3BodyMemoized(cache, snap, 0.8, controls, 110, 'p1', builders);
  assert.equal(buildCount, 2, 'mutated control must invalidate cache');
});

test('TS-MOD-42 manifest, barrel export & 02c consumer wiring integrity', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const mainBundle = manifest.sources.find((s) => s.id === 'js-010-main-bundle');
  const modIdx = mainBundle.files.indexOf('src/ts/runtime/room3TopologyEngine.ts');
  const consumerIdx = mainBundle.files.indexOf(
    'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js'
  );
  assert.ok(modIdx >= 0, 'room3TopologyEngine.ts must be in js-010-main-bundle');
  assert.ok(modIdx < consumerIdx, 'room3TopologyEngine.ts must precede 02c_entrophon_sample_loader_and_voices.js');

  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  assert.match(barrel, /export \* as room3TopologyEngine from '\.\/runtime\/room3TopologyEngine';/);

  const src02c = fs.readFileSync(
    path.join(ROOT, 'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js'),
    'utf8'
  );
  assert.match(src02c, /__XenTs_room3TopologyEngine\.runRoom3TopologyFrame/);
  assert.match(src02c, /__XenTs_room3TopologyEngine\.evaluateResidentWaveExcitations/);
  assert.match(src02c, /__XenTs_room3TopologyEngine\.prepareRoom3BodyMemoized/);
  assert.doesNotMatch(src02c, /Math\.exp\(-Math\.pow\(/, 'duplicate aura falloff formulas removed from 02c');
});
