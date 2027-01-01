'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/forge/carrierBindingAndViewportMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/rooms/02b2_lab_canvas_viewport_and_renderer.js');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    Array,
    Object,
    Float32Array,
    Map,
    Set,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'carrierBindingAndViewportMath.ts' });
  return sandbox.__XenTs_carrierBindingAndViewportMath;
}

const M = loadModule();

function makeProfile(overrides = {}) {
  return {
    detail: {
      anchorFocus: 0.6,
      inharmonicFreedom: 0.4,
      bandwidthSpread: 0.5,
      transientLoad: 0.5,
      residualLoad: 0.5,
      resonanceLoad: 0.6,
      orderednessPenalty: 0.3,
      zoneCoupling: 0.5,
      sequenceDecoupling: 0.5,
      prosodySuppression: 0.4,
      cellDisentanglement: 0.4,
      continuityFidelity: 0.6,
      polyAnchorBlend: 0.5,
      ...overrides,
    },
  };
}

test('carrierBindingAndViewportMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|CanvasRenderingContext2D|AudioContext|AudioBuffer|OfflineAudioContext)\b/.test(stripped),
    false,
    'module must be pure (no DOM/Canvas2D/WebAudio)'
  );
});

test('clampUnit & meanNumbers handle edge values cleanly', () => {
  assert.equal(M.clampUnit(-0.5), 0);
  assert.equal(M.clampUnit(1.8), 1);
  assert.equal(M.clampUnit(0.42), 0.42);
  assert.equal(M.clampUnit(Number.NaN), 0);
  assert.equal(M.meanNumbers([]), 0);
  assert.equal(M.meanNumbers([2, 4, 6]), 4);
});

test('clampForgeHorizontalViewport & resizeForgeViewportProjection preserve span and autoFit semantics', () => {
  const baseView = {
    zoomX: 1,
    zoomY: 1,
    offsetX: 0,
    offsetY: 0,
    spanX: 0.5,
    startX: 0.8,
    autoFitX: false,
    autoFitY: true,
  };
  const resized = { ...M.resizeForgeViewportProjection(baseView, { width: 400, height: 200 }, { width: 800, height: 400 }, 200, 100) };
  assert.equal(resized.spanX, 0.5);
  assert.equal(resized.startX, 0.5);
  assert.equal(resized.zoomX, 8);
  assert.equal(resized.offsetX, 100);
  assert.equal(resized.zoomY, 4);
  assert.equal(resized.offsetY, 0);
  assert.equal(resized.autoFitX, false);

  const unchanged = M.resizeForgeViewportProjection(baseView, null, { width: 0, height: 100 }, 200, 100);
  assert.equal(unchanged, baseView);

  const clamped = { ...M.clampForgeHorizontalViewport({ zoomX: 0.5, offsetX: 999, autoFitX: false }, 200, 100) };
  assert.equal(clamped.zoomX, 2);
  assert.equal(clamped.offsetX, 0);
});

test('time window helpers clamp, expand, intersect, and check containment', () => {
  const clamped = { ...M.clampTimeWindow(8.5, 4, 10) };
  assert.deepEqual(clamped, { startSec: 6, durationSec: 4 });

  const expanded = { ...M.expandTimeWindow(4, 1, 10, 2) };
  assert.deepEqual(expanded, { startSec: 3.5, durationSec: 2 });

  assert.equal(M.timeWindowEnd({ startSec: 1.5, durationSec: 2.5 }), 4);
  assert.deepEqual(
    { ...M.intersectTimeWindows({ startSec: 1, durationSec: 4 }, { startSec: 3, durationSec: 5 }) },
    { startSec: 3, durationSec: 2 }
  );
  assert.equal(M.intersectTimeWindows({ startSec: 0, durationSec: 1 }, { startSec: 2, durationSec: 1 }), null);
  assert.equal(M.isTimeWindowContained({ startSec: 2, durationSec: 2 }, { startSec: 1, durationSec: 4 }), true);
  assert.equal(M.isTimeWindowContained({ startSec: 2, durationSec: 4 }, { startSec: 1, durationSec: 4 }), false);
});

test('scoreAnchorContinuity, buildAnchorContinuityGraph & summarizeAnchorBindings', () => {
  const a1 = { id: 'a1', centerBin: 20, energy: 0.8, bandwidthBins: 2, regime: 'tonal', centerHz: 220 };
  const a2 = { id: 'a2', centerBin: 22, energy: 0.75, bandwidthBins: 2, regime: 'tonal', centerHz: 230 };
  const far = { id: 'a3', centerBin: 60, energy: 0.8, bandwidthBins: 2, regime: 'tonal', centerHz: 880 };
  assert.ok(M.scoreAnchorContinuity(a1, a2) > 0.85);
  assert.equal(M.scoreAnchorContinuity(a1, far), 0);

  const graph = M.buildAnchorContinuityGraph({ anchorsByTime: [[a1], [a2, far]] });
  assert.equal(graph.links.length, 1);
  assert.equal(graph.links[0].fromAnchorId, 'a1');
  assert.equal(graph.links[0].toAnchorId, 'a2');
  assert.equal(graph.links[0].deltaBins, 2);

  const bindingSummary = M.summarizeAnchorBindings(
    { anchorsByTime: [[a1], [a2]] },
    [
      { carrierAnchorId: 'a1', confidence: 0.6, donorCellIds: ['c1'], dominantRegister: 'low', dominantPhase: 'attack', dominantRegime: 'tonal' },
      { carrierAnchorId: 'a2', confidence: 0.9, donorCellIds: ['c1', 'c2', 'c3'], dominantRegister: 'mid', dominantPhase: 'sustain', dominantRegime: 'cluster' },
    ]
  );
  assert.equal(bindingSummary.bindingCount, 2);
  assert.equal(bindingSummary.strongestCarrierHz, 230);
  assert.ok(Math.abs(bindingSummary.meanConfidence - 0.75) < 1e-9);
  assert.equal(bindingSummary.meanCellsPerBinding, 2);
  assert.equal(bindingSummary.dominantRegisterCounts.mid, 1);
});

test('buildAnchorSlots & summarizeAnchorSlots aggregate density, energy, and continuity', () => {
  const a0 = { id: 'a0', timeIndex: 0, centerBin: 10, centerHz: 110, energy: 0.8, bandwidthBins: 2, regime: 'tonal', clusterId: 0 };
  const a1 = { id: 'a1', timeIndex: 1, centerBin: 11, centerHz: 115, energy: 0.9, bandwidthBins: 3, regime: 'tonal', clusterId: 0 };
  const a2 = { id: 'a2', timeIndex: 1, centerBin: 24, centerHz: 330, energy: 0.7, bandwidthBins: 2, regime: 'cluster', clusterId: 1 };
  const graph = { links: [{ fromAnchorId: 'a0', toAnchorId: 'a1', continuityScore: 0.9 }] };
  const anchorSlots = M.buildAnchorSlots(
    { width: 3, height: 64, durationSec: 1.5, anchorsByTime: [[a0], [a1, a2], []] },
    graph
  );
  assert.equal(anchorSlots.slots.length, 3);
  assert.ok(Math.abs(anchorSlots.slots[0].continuityStrength - 0.9) < 1e-9);
  assert.ok(Math.abs(anchorSlots.slots[1].continuityStrength - 0.45) < 1e-9);
  assert.equal(anchorSlots.slots[2].density, 0);

  const summary = { ...M.summarizeAnchorSlots(anchorSlots) };
  assert.equal(summary.slotCount, 3);
  assert.equal(summary.peakPolyphony, 2);
  assert.equal(summary.meanAnchorsPerSlot, 1);
  assert.ok(summary.sparseSlotRatio > 0.3);
});

test('classifyDonorCellKind, buildBindingCellsFromAtlas, allocateBindingCellsToSlots & summarizeBindingCells', () => {
  const resonantDonor = {
    id: 'd-res',
    register: 'mid',
    regime: 'cluster',
    meanRelativeSpectralEnvelope: new Float32Array([0.1, 0.1]),
    meanResidualBands: new Float32Array([0.05, 0.05]),
    meanFormantEnvelope: new Float32Array([0.9, 0.8]),
    meanModulationProfile: new Float32Array([0.05]),
    sequenceRecoverability: 0.1,
    prosodicTrace: 0.1,
    cellEntanglement: 0.1,
    resonanceModel: {
      meanResonanceStrength: 0.85,
      meanResonanceSharpness: 0.7,
      meanPeakCenters: [400],
      meanPeakWeights: [0.9],
      meanPeakWidths: [60],
      meanBodyCentroid: 420,
    },
  };
  const transientDonor = {
    id: 'd-tr',
    register: 'high',
    regime: 'transient',
    meanRelativeSpectralEnvelope: new Float32Array([0.05]),
    meanResidualBands: new Float32Array([0.05]),
    meanFormantEnvelope: new Float32Array([0.05]),
    meanModulationProfile: new Float32Array([0.9]),
    sequenceRecoverability: 0.05,
    prosodicTrace: 0.05,
    cellEntanglement: 0.05,
    transientModel: {
      meanTransientStrength: 0.9,
      meanOnsetSharpness: 0.8,
      meanOnsetSpread: 0.2,
      meanDecayTightness: 0.75,
    },
  };
  const mixedDonor = {
    id: 'd-mix',
    register: 'low',
    regime: 'noise',
    meanRelativeSpectralEnvelope: new Float32Array([0.01]),
    meanResidualBands: new Float32Array([0.01]),
    meanFormantEnvelope: new Float32Array([0.01]),
    meanModulationProfile: new Float32Array([0.01]),
    sequenceRecoverability: 0.2,
    prosodicTrace: 0.2,
    cellEntanglement: 0.2,
  };

  assert.equal(M.classifyDonorCellKind(resonantDonor), 'resonant');
  assert.equal(M.classifyDonorCellKind(transientDonor), 'transient');
  assert.equal(M.classifyDonorCellKind(mixedDonor), 'mixed');

  const bindingCells = M.buildBindingCellsFromAtlas({ cells: [resonantDonor, transientDonor, mixedDonor] });
  const cellSummary = M.summarizeBindingCells(bindingCells);
  assert.equal(cellSummary.cellCount, 3);
  assert.equal(cellSummary.kindCounts.resonant, 1);
  assert.equal(cellSummary.kindCounts.transient, 1);
  assert.equal(cellSummary.kindCounts.mixed, 1);
  assert.ok(cellSummary.strongResonantRatio > 0.3);

  const profile = makeProfile();
  const slot = {
    timeIndex: 0,
    anchors: [{ id: 'a0', timeIndex: 0, centerBin: 12, centerHz: 220, energy: 0.8, bandwidthBins: 2, regime: 'transient', clusterId: 0 }],
    density: 0.2,
    totalEnergy: 0.8,
    continuityStrength: 0.6,
  };
  const allocs = M.allocateBindingCellsToSlots(
    { width: 1, height: 32, durationSec: 1, slots: [slot] },
    bindingCells,
    profile
  );
  assert.equal(allocs.allocations.length, 1);
  assert.equal(allocs.allocations[0].cellIds[0], 'd-tr', 'transient slot should prefer transient donor cell');
  const weightSum = Array.from(allocs.allocations[0].weights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(weightSum - 1) < 1e-5, 'normalized weights must sum to 1');

  const allocSummary = { ...M.summarizeCellAllocations(allocs) };
  assert.equal(allocSummary.allocationCount, 1);
  assert.ok(allocSummary.meanConfidence > 0);
});

test('splatVerticalKernel, normalizeFieldInPlace & buildCarrierDonorMaterialField rasterize layers', () => {
  const buf = new Float32Array(25);
  M.splatVerticalKernel(buf, 5, 5, 2, 2, 1, 0.8);
  assert.ok(Math.abs(buf[2 * 5 + 2] - 0.8) < 1e-6);
  assert.ok(Math.abs(buf[1 * 5 + 2] - 0.4) < 1e-6);
  assert.equal(buf[0 * 5 + 2], 0);
  M.normalizeFieldInPlace(buf);
  assert.ok(Math.abs(buf[2 * 5 + 2] - 1) < 1e-6);

  const field = M.buildCarrierDonorMaterialField({
    width: 4,
    height: 8,
    durationSec: 2,
    sourceSignature: 'sig-42',
    presenceEnergy: new Float32Array(32).fill(0.5),
    anchorsByTime: [
      [{ id: 'a0', timeIndex: 1, centerBin: 4, centerHz: 220, energy: 0.9, bandwidthBins: 2, regime: 'tonal', clusterId: 0 }],
    ],
  });
  assert.equal(field.builtFromSignature, 'carrier-donor-v2:sig-42');
  assert.equal(field.compositeField.length, 32);
  assert.ok(field.orderedField[4 * 4 + 1] > 0.9, 'tonal fallback anchor should peak in orderedField');
  assert.ok(field.compositeField[4 * 4 + 1] > 0.9, 'compositeField should peak at anchor bin');
});

test('consumer 02b2_lab_canvas_viewport_and_renderer.js uses bare __XenTs_carrierBindingAndViewportMath', () => {
  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.ok(src.includes('const __CB = __XenTs_carrierBindingAndViewportMath;'));
  assert.ok(/\bfunction\s+__forgeResizeViewportProjection\b/.test(src));
  assert.ok(src.includes('__CB.buildCarrierDonorMaterialField('));
  assert.equal(src.includes('globalThis.__XenTs_carrierBindingAndViewportMath'), false);
});
