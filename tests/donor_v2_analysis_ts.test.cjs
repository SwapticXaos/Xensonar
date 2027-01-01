'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/forge/donorV2Analysis.ts');
  const compiled = compileOne(tsPath);
  const box = {
    Math,
    Number,
    Object,
    Array,
    String,
    Boolean,
    Map,
    Set,
    Error,
    RegExp,
    Float32Array,
    JSON,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_donorV2Analysis,
  };
}

function makeSyntheticAnalysisCache() {
  const width = 8;
  const height = 48;
  const data = new Float32Array(width * height);
  const transientEnvelope = new Float32Array([0.72, 0.28, 0.14, 0.12, 0.11, 0.1, 0.06, 0.03]);

  // Place a tonal peak around bin 12 and a broader cluster around bin 30 across frames
  for (let frame = 0; frame < width; frame += 1) {
    for (let bin = 0; bin < height; bin += 1) {
      const tonal = 0.78 * Math.exp(-0.5 * Math.pow((bin - 12) / 1.5, 2));
      const cluster = 0.42 * Math.exp(-0.5 * Math.pow((bin - 30) / 4.5, 2));
      const floor = 0.02 + 0.005 * ((frame + bin) % 3);
      data[bin * width + frame] = tonal + cluster + floor;
    }
  }
  return { width, height, data, transientEnvelope };
}

test('donorV2Analysis.ts is strict zero-any TS and exports all expected symbols', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.equal(mod.ORDERED_PARTIAL_COUNT, 12);
  assert.equal(mod.RESONANCE_PROFILE_BINS, 16);
  assert.equal(mod.MAX_FORMANT_PEAKS, 3);
  assert.equal(mod.FORGE_CANVAS_TOOL_SHORTCUTS.b, 'brush');
  assert.equal(mod.FORGE_CANVAS_TOOL_SHORTCUTS.u, 'sourceTrace');

  for (const name of [
    'clampRange',
    'clampUnitFinite',
    'sumVector',
    'meanVector',
    'normalizeL1',
    'extractSpectralColumn',
    'smoothTriangular1D',
    'resampleLinear',
    'computeEnergyCentroid',
    'computeMedian',
    'normalizePeakInPlace',
    'measurePeakBandwidthBins',
    'detectLocalSpectralPeaks',
    'computePeakProminence',
    'classifyAnchorRegime',
    'classifyDonorPhase',
    'classifyDonorRegister',
    'extractDonorSpectralAnchors',
    'computeSpectralSlope',
    'computeOddEvenBalance',
    'computeOrderedness',
    'computeInharmonicSpread',
    'analyzeOrderedAtom',
    'analyzeOrderedFrames',
    'summarizeOrderedFrames',
    'detectFormantPeaks',
    'computeResonanceStrength',
    'computeResonanceSharpness',
    'packFormantPeaks',
    'analyzeResonanceAtom',
    'analyzeResonanceFrames',
    'summarizeResonanceFrames',
    'computeSpectralFlatness',
    'computeResidualStrength',
    'analyzeResidualAtom',
    'analyzeResidualFrames',
    'summarizeResidualFrames',
    'resolvePhaseTransientWeight',
    'buildTransientProfile',
    'computeTransientStrength',
    'computeOnsetSharpness',
    'computeOnsetSpread',
    'computeDecayTightness',
    'analyzeTransientAtom',
    'analyzeTransientFrames',
    'summarizeTransientFrames',
    'indexFramesByAtomId',
    'computePitchLeakRisk',
    'computeProsodicLeakRisk',
    'computeResonanceLeakRisk',
    'computeArticulationLeakRisk',
    'computeOverallLeakRisk',
    'computeRecommendedSuppression',
    'auditDonorLeakFrames',
    'summarizeLeakAuditFrames',
    'extractResidualBands',
    'sliceRelativeSpectralWindow',
    'computeAtomQuality',
    'buildDonorTimbreTensor',
    'summarizeDonorAnalysis',
    'summarizeDonorTimbreAtlas',
    'buildCarrierDonorV2Signature',
    'validateCarrierDonorV2RenderState',
    'buildCarrierDonorV2MaterialMeta',
    'sanitizeDonorExportName',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('shared vector and spectral math primitives satisfy mathematical invariants', () => {
  const { mod } = loadModule();

  assert.equal(mod.clampRange(5, 0, 3), 3);
  assert.equal(mod.clampUnitFinite(NaN), 0);
  assert.equal(mod.clampUnitFinite(1.4), 1);

  assert.equal(mod.sumVector([1, 2, 3, 4]), 10);
  assert.equal(mod.meanVector([1, 2, 3, 4]), 2.5);
  assert.equal(mod.meanVector([]), 0);

  const l1 = mod.normalizeL1([2, 3, 5]);
  assert.ok(Math.abs(mod.sumVector(l1) - 1) < 1e-6);
  assert.ok(Math.abs(l1[2] - 0.5) < 1e-6);

  // Triangular smoothing preserves constant vectors and attenuates impulses
  const impulse = new Float32Array([0, 0, 1, 0, 0]);
  const smoothed = mod.smoothTriangular1D(impulse, 1);
  assert.ok(smoothed[2] < 1 && smoothed[1] > 0 && smoothed[3] > 0);
  assert.ok(Math.abs(smoothed[1] - smoothed[3]) < 1e-6);

  // Linear resampling endpoints match source endpoints
  const resampled = mod.resampleLinear([0, 10], 5);
  assert.deepEqual(Array.from(resampled), [0, 2.5, 5, 7.5, 10]);

  assert.equal(mod.computeEnergyCentroid([0, 0, 1]), 1);
  assert.equal(mod.computeEnergyCentroid([1, 0, 0]), 0);
  assert.equal(mod.computeEnergyCentroid([0, 0, 0]), 0.5);

  assert.equal(mod.computeMedian([5, 1, 3]), 3);
  assert.equal(mod.computeMedian([10, 2, 6, 4]), 5);

  const peakVec = new Float32Array([0.2, 0.5, 0.1]);
  mod.normalizePeakInPlace(peakVec);
  assert.ok(Math.abs(peakVec[1] - 1) < 1e-6);
  assert.ok(Math.abs(peakVec[0] - 0.4) < 1e-6);
});

test('anchor extraction, five-axis timbre tensor, donor summary, and atlas summary run end-to-end', () => {
  const { mod } = loadModule();
  const cache = makeSyntheticAnalysisCache();
  const binToHz = (bin, height) => 55 * Math.pow(64, bin / Math.max(1, height - 1));

  // Regime / phase / register classifiers
  assert.equal(mod.classifyAnchorRegime(0.4, 0.2, 3, 0.35), 'transient');
  assert.equal(mod.classifyAnchorRegime(0.4, 0.2, 13, 0.05), 'cluster');
  assert.equal(mod.classifyAnchorRegime(0.08, 0.01, 2, 0.05), 'noise');
  assert.equal(mod.classifyAnchorRegime(0.5, 0.25, 3, 0.05), 'tonal');
  assert.equal(mod.classifyDonorPhase([0.7, 0.2, 0.1, 0.05], 0), 'attack');
  assert.equal(mod.classifyDonorPhase([0.7, 0.2, 0.1, 0.05], 3), 'release');
  assert.equal(mod.classifyDonorRegister(110), 'low');
  assert.equal(mod.classifyDonorRegister(440), 'mid');
  assert.equal(mod.classifyDonorRegister(3520), 'high');

  const anchors = mod.extractDonorSpectralAnchors(cache, binToHz);
  assert.ok(anchors.length >= 16, `expected >= 16 anchors across 8 frames, got ${anchors.length}`);
  assert.ok(anchors.some((a) => a.phase === 'attack'));
  assert.ok(anchors.some((a) => a.regime === 'tonal' || a.regime === 'cluster'));

  const tensor = mod.buildDonorTimbreTensor(cache, anchors);
  assert.equal(tensor.sourceFrameCount, cache.width);
  assert.deepEqual(Array.from(tensor.registerBoundariesHz), [220, 1760]);
  assert.ok(tensor.atoms.length > 0);
  assert.equal(tensor.orderedFrames.length, tensor.atoms.length);
  assert.equal(tensor.resonanceFrames.length, tensor.atoms.length);
  assert.equal(tensor.residualFrames.length, tensor.atoms.length);
  assert.equal(tensor.transientFrames.length, tensor.atoms.length);
  assert.equal(tensor.leakAuditFrames.length, tensor.atoms.length);

  // Every summary value stays finite and within [0, 1]
  assert.ok(tensor.orderedSummary.meanOrderedness >= 0 && tensor.orderedSummary.meanOrderedness <= 1);
  assert.ok(
    tensor.resonanceSummary.meanResonanceStrength >= 0 &&
      tensor.resonanceSummary.meanResonanceStrength <= 1
  );
  assert.ok(
    tensor.residualSummary.meanResidualFlatness >= 0 &&
      tensor.residualSummary.meanResidualFlatness <= 1
  );
  assert.ok(
    tensor.transientSummary.meanTransientStrength >= 0 &&
      tensor.transientSummary.meanTransientStrength <= 1
  );
  assert.ok(
    tensor.leakAuditSummary.meanOverallLeakRisk >= 0 &&
      tensor.leakAuditSummary.meanOverallLeakRisk <= 1
  );

  // Spectral flatness of flat white vector === 1
  assert.ok(Math.abs(mod.computeSpectralFlatness([0.25, 0.25, 0.25, 0.25]) - 1) < 1e-6);

  // Donor analysis summary
  const donorSummary = mod.summarizeDonorAnalysis(anchors, tensor);
  assert.equal(donorSummary.anchorCount, anchors.length);
  assert.equal(donorSummary.atomCount, tensor.atoms.length);
  assert.ok(donorSummary.peakPolyphony >= 2);
  assert.ok(donorSummary.strongestAnchorHz > 0);

  // Atlas summary aggregation
  const atlasSummary = mod.summarizeDonorTimbreAtlas({
    cells: [
      {
        register: 'mid',
        phase: 'attack',
        regime: 'tonal',
        stability: 0.8,
        pitchLeakRisk: 0.3,
        sequenceRecoverability: 0.2,
        prosodicTrace: 0.4,
        cellEntanglement: 0.5,
        quality: 0.9,
        orderedModel: { meanOrderedness: 0.7, meanInharmonicSpread: 0.1 },
        resonanceModel: { meanResonanceStrength: 0.6, meanResonanceSharpness: 0.5 },
        residualModel: {
          meanResidualStrength: 0.3,
          meanResidualFlatness: 0.7,
          meanNoiseColorCentroid: 0.4,
        },
        transientModel: {
          meanTransientStrength: 0.65,
          meanOnsetSharpness: 0.7,
          meanOnsetSpread: 0.2,
          meanDecayTightness: 0.6,
        },
        leakAuditModel: { meanOverallLeakRisk: 0.62, meanRecommendedSuppression: 0.5 },
      },
    ],
  });
  assert.equal(atlasSummary.cellCount, 1);
  assert.equal(atlasSummary.strongestCellQuality, 0.9);
  assert.equal(atlasSummary.strongOrderedRatio, 1);
  assert.equal(atlasSummary.strongResonanceRatio, 1);
  assert.equal(atlasSummary.strongResidualRatio, 0);
  assert.equal(atlasSummary.strongTransientRatio, 1);
  assert.equal(atlasSummary.highLeakAuditRatio, 1);
  assert.equal(atlasSummary.registerCounts.mid, 1);
});

test('V2 signature, render state validation, material metadata, and export name sanitization', () => {
  const { mod } = loadModule();

  assert.equal(
    mod.buildCarrierDonorV2Signature({
      source: { fileName: 'bell.wav', importStartSec: 0, importDurationSec: 2, sampleRate: 48000 },
      bars: 4,
      bpm: 120.4,
    }),
    'bell.wav:0:2:48000:4:120'
  );
  assert.equal(
    mod.buildCarrierDonorV2Signature({ source: null, bars: 2, bpm: 108 }),
    'carrier-donor-v2-front'
  );

  // Validation error paths & happy path
  assert.throws(
    () =>
      mod.validateCarrierDonorV2RenderState({
        freshness: { renderEligibility: { canPreviewV2: false, reason: 'Stale donor' } },
        skeleton: {},
        donorAtlas: {},
        bindingPreview: [{}],
        materialField: {},
        materialAllocationPreview: {},
        transferProfile: {},
        donorUseMode: 'synthetic_pigment',
      }),
    /Stale donor/
  );
  assert.throws(
    () =>
      mod.validateCarrierDonorV2RenderState({
        freshness: { renderEligibility: { canPreviewV2: true, reason: '' } },
        skeleton: {},
        donorAtlas: {},
        bindingPreview: [],
        materialField: null,
        materialAllocationPreview: null,
        transferProfile: {},
        donorUseMode: 'synthetic_pigment',
      }),
    /requires a carrier skeleton/
  );
  assert.throws(
    () =>
      mod.validateCarrierDonorV2RenderState({
        freshness: { renderEligibility: { canPreviewV2: true, reason: '' } },
        skeleton: {},
        donorAtlas: {},
        bindingPreview: [{}],
        materialField: null,
        materialAllocationPreview: null,
        transferProfile: {},
        donorUseMode: 'raw_texture_overlay',
      }),
    /Raw Texture V2 requires/
  );

  const valid = mod.validateCarrierDonorV2RenderState({
    freshness: { renderEligibility: { canPreviewV2: true, reason: '' } },
    skeleton: { id: 'sk1' },
    donorAtlas: { id: 'da1' },
    bindingPreview: [],
    materialField: null,
    materialAllocationPreview: null,
    transferProfile: { id: 'tp1' },
    donorUseMode: 'timbre_projection',
  });
  assert.equal(valid.donorUseMode, 'timbre_projection');

  const meta = mod.buildCarrierDonorV2MaterialMeta({
    loopMetadata: { bpm: 112, bars: 4, durationSec: 8.57, donorUseMode: 'timbre_projection' },
    bufferLength: 48000 * 4,
    sampleRate: 48000,
    guideSegments: 4,
    guideMarkers: [0.25, 0.5, 0.75],
    materialName: 'Glass Harp',
    reportSummaryLine: 'Clean projection',
    stableId: 'sfv2-1',
    syntheticRootFollow: true,
    sanitizedGranularProfile: { density: 0.5 },
  });
  assert.equal(meta.name, 'Glass Harp · Donor Projection');
  assert.equal(meta.durationSec, 4);
  assert.equal(meta.renderMode, 'carrier-donor-v2:timbre_projection');
  assert.equal(meta.rootFollowPreferred, true);

  assert.equal(mod.sanitizeDonorExportName('  Klang:Test/01.wav ', 'fallback'), 'Klang-Test-01');
  assert.equal(mod.sanitizeDonorExportName('   ', 'fallback'), 'fallback');
});
