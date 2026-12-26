'use strict';

/**
 * TS-MOD-42b Parity & Non-Duplication Guard: `src/ts/runtime/room3TopologyEngine.ts`
 *
 * Verifies:
 *   1. Topology physics frame, effect/preset catalogs, deduplicated aura falloff, constellation
 *      gestalt, ball spatial field probing, cluster detection, and snapshot assembly.
 *   2. Strict non-duplication with `room3ResidentExcitation.ts` (zero duplicated resident excitation
 *      exports; `Point2D` contract imported from `room3ResidentExcitation.ts`).
 *   3. Wiring in `src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js` delegates both
 *      topology (`__XenTs_room3TopologyEngine`) and resident excitation (`__XenTs_room3ResidentExcitation`).
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTopologyBundle() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/room3ResidentExcitation.ts'),
    path.join(ROOT, 'src/ts/runtime/room3TopologyEngine.ts'),
  ]);
  return new Function(
    `${code}\nreturn { exc: __XenTs_room3ResidentExcitation, topo: __XenTs_room3TopologyEngine };`
  )();
}

test('TS-MOD-42b: topology physics, catalogs, aura falloff, gestalt, ball field & snapshot assembly', () => {
  const { topo } = loadTopologyBundle();

  assert.equal(topo.NODE_EFFECT_ORDER.length, 11);
  assert.equal(topo.mapPresetIdToEffectType(topo.mapEffectTypeToPresetId('resonator')), 'resonator');
  assert.equal(topo.mapPresetIdToEffectType(topo.mapEffectTypeToPresetId('wavefolder')), 'drive');
  assert.equal(topo.getPresetHue('mirror'), 285);

  const falloffNear = topo.computeAuraFalloff(20, 120, 1.7);
  const falloffFar = topo.computeAuraFalloff(100, 120, 1.7);
  const falloffBeyond = topo.computeAuraFalloff(140, 120, 1.7);
  assert.ok(falloffNear > falloffFar && falloffFar > falloffBeyond && falloffBeyond > 0);

  const nodes = [
    { id: 'n1', label: '1/1', freq: 220, x: 160, y: 120, energy: 0.7, myzelAuraRadius: 150, myzelEffectStrength: 0.9 },
    { id: 'n2', label: '3/2', freq: 330, x: 220, y: 140, energy: 0.5, myzelAuraRadius: 145, myzelEffectStrength: 0.8 },
    { id: 'n3', label: '5/4', freq: 275, x: 420, y: 280, energy: 0.3, myzelAuraRadius: 130, myzelEffectStrength: 0.6 },
  ];
  const cursor = { x: 185, y: 130, vx: 0, vy: 0 };
  const previousConstellation = {
    ...topo.computeConstellationSignature(nodes, 640, 400),
    flux: 0,
  };
  const frame = topo.runRoom3TopologyFrame(
    {
      nodes,
      cursor,
      params: { tension: 0.45, slimLayers: 0.25 },
      baseFreq: 220,
      width: 640,
      height: 400,
      targetGameHeight: 500,
      previousConstellation,
    },
    (label) => {
      const [num, den] = String(label).split('/').map(Number);
      return den ? num / den : 1;
    },
    () => 0.5
  );

  assert.ok(typeof frame.statusLine === 'string' && frame.statusLine.length > 0);
  assert.ok(Number.isFinite(frame.cursorYForGame));
  assert.ok(frame.spatialFieldProbe.auraOverlaps.length >= 1, 'overlapping nearby nodes produce aura overlap');
  assert.ok(typeof frame.snapshot.myzelPrimaryRelationInterference === 'number');
  assert.ok(frame.constellationState.ratios.length === 3);
});

test('TS-MOD-42b: strict non-duplication with room3ResidentExcitation and clean 02c wiring', () => {
  const { topo } = loadTopologyBundle();
  const topoSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/room3TopologyEngine.ts'), 'utf8');
  const jsSrc = fs.readFileSync(
    path.join(ROOT, 'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js'),
    'utf8'
  );

  assert.match(topoSrc, /from '\.\/room3ResidentExcitation'/);
  assert.equal(typeof topo.evaluateResidentWaveExcitations, 'undefined');
  assert.equal(typeof topo.collectResidentWaveExcitations, 'undefined');
  assert.equal(typeof topo.prepareResidentViewportFrame, 'undefined');

  assert.match(jsSrc, /__XenTs_room3TopologyEngine\.runRoom3TopologyFrame/);
  assert.match(jsSrc, /__XenTs_room3TopologyEngine\.computeAuraFalloff/);
  assert.match(jsSrc, /__XenTs_room3ResidentExcitation/);
  assert.ok(!/window\.__/.test(topoSrc), 'TS runtime module must not assign globals on window');
});
