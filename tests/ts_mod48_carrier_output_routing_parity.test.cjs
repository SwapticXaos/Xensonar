'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod48() {
  const code = compileOne(path.join(ROOT, 'src/ts/forge/carrierOutputRouting.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_carrierOutputRouting;`)();
  assert.ok(mod, 'must export __XenTs_carrierOutputRouting');
  return mod;
}

test('TS-MOD-48: rendered transfer identity and plan cover Passage Implant, Forge Voices, and Fractalia', () => {
  const mod = loadTsMod48();
  const implant = mod.resolveRenderedTransferIdentity('rich-transfer-machine', {
    isPassageImplant: true,
    isForgeVoice: false,
  });
  assert.equal(implant.slug, 'rich-transfer');
  assert.equal(implant.renderSource, 'rich-transfer-rendered-pcm');

  const voice = mod.resolveRenderedTransferIdentity('forge-voice-emilia', {
    isPassageImplant: false,
    isForgeVoice: true,
    forgeVoiceShortLabel: 'Emilia',
    forgeVoiceEngine: 'emilia',
  });
  assert.equal(voice.label, 'Emilia');
  assert.equal(voice.slug, 'forge-voice-emilia');

  const fractalia = mod.resolveRenderedTransferIdentity('fractalia-self-carrier', {
    isPassageImplant: false,
    isForgeVoice: false,
  });
  assert.equal(fractalia.revision, 'f432');

  const pinkPlan = mod.buildRenderedTransferPlan({
    machineId: 'fractalia-self-carrier',
    targetId: 'melodic-pink-export',
    destination: 'melodic-pink-lane',
    identity: fractalia,
    baseContract: { id: 'base' },
  });
  assert.equal(pinkPlan.contract.defaultElasticity, 'raw-granular-elastic');
  assert.equal(pinkPlan.melodicHandoffKind, 'raw-material');
  assert.equal(pinkPlan.clearsAudioPaintPendingHandoff, true);
  assert.equal(pinkPlan.rootFollowConfigKind, 'none');

  const matPlan = mod.buildRenderedTransferPlan({
    machineId: 'fractalia-self-carrier',
    targetId: 'materialspur-export',
    destination: 'materialspur',
    identity: fractalia,
    baseContract: { id: 'base' },
  });
  assert.equal(matPlan.contract.defaultElasticity, 'fixed-rendered-audio');
  assert.equal(matPlan.contract.canChooseElasticity, false);
});

test('TS-MOD-48: carrier menu model classifies groups, source roles, and machine display labels', () => {
  const mod = loadTsMod48();
  assert.equal(mod.classifyCarrierMachineGroup('harmonic-xplore-direct-carrier'), 'timbre-lab');
  assert.equal(mod.classifyCarrierMachineGroup('raw-darkpsy-oscillator'), 'direct');
  assert.equal(mod.classifyCarrierMachineGroup('branch-b573-synth-window'), 'abc-carrier-readings');
  assert.equal(mod.classifyCarrierMachineGroup('fractalia-self-carrier'), 'render-donor');

  assert.equal(mod.classifyCarrierSourceRole('branch-a-line-traffic'), 'stage-1-reading');
  assert.equal(mod.classifyCarrierSourceRole('spektral-synthese-body'), 'integral-extension');
  assert.equal(mod.classifyCarrierSourceRole('fractalia-self-carrier'), '5.87-palette');

  assert.equal(mod.resolveCarrierMachineLabel('raw-darkpsy-oscillator', () => 'X'), 'Pure Dieter');
  assert.equal(mod.resolveCarrierMachineLabel('branch-a-line-traffic', () => 'X'), 'Antonia');
  assert.equal(mod.resolveCarrierMachineLabel('custom-machine', () => 'Custom'), 'Custom');

  const menu = mod.buildCarrierMenuModel({
    machines: [
      {
        id: 'branch-a-line-traffic',
        label: 'Antonia',
        shortLabel: 'Antonia',
        bodySourceModes: ['audio_donor'],
        targetSupport: { 'material-preview': true, validation: false },
        summary: 'Line traffic',
        guardrail: 'Keep lines',
      },
    ],
    presets: [{ id: 'p1', machineId: 'branch-a-line-traffic' }],
    describeBodySource: (mode) => ({ summary: `sum:${mode}`, guardrail: `gr:${mode}` }),
    resolveTargetContracts: () => [{ targetId: 'material-preview', ok: true }],
  });
  assert.equal(menu.version, 'carrier-integral-menu-model-v1');
  assert.equal(menu.machineItems[0].groupId, 'abc-carrier-readings');
  assert.deepEqual(menu.machineItems[0].targetIds, ['material-preview']);
  assert.deepEqual(menu.machineItems[0].presetIds, ['p1']);
  assert.equal(menu.bodySourceItems.length, 5);
  assert.equal(menu.targetItemsByMachine['branch-a-line-traffic'].length, 8);
});

test('TS-MOD-48: preview gain, duration, stable ID, cache key, and DSP helpers match legacy formulas', () => {
  const mod = loadTsMod48();
  assert.ok(Math.abs(mod.computeCarrierPreviewGain('raw-darkpsy-oscillator', 1) - 0.16) < 1e-12);
  assert.ok(Math.abs(mod.computeCarrierPreviewGain('harmonic-xplore-direct-carrier', 1) - 0.64) < 1e-12);
  assert.ok(Math.abs(mod.computeCarrierPreviewGain('branch-a-line-traffic', 1) - 0.92) < 1e-12);
  assert.equal(mod.computeCarrierPreviewGain('raw-darkpsy-oscillator', 0), 0.04);

  assert.equal(mod.computeCarrierDurationSec(2, 120), 4);
  assert.equal(mod.resolveMaterialSourceBars({ materialExport: { bars: 3.6 } }), 4);
  assert.equal(
    mod.formatMaterialStableId({ stableIdPrefix: 'fractalia', targetId: 'pink', timestampMs: 46656 }),
    'fractalia-pink-1000'
  );

  const key = mod.buildMaterialPreviewCacheKey(
    {
      machineId: 'branch-a-line-traffic',
      targetId: 'material-preview',
      entryId: 'e1',
      bars: 4,
      bpm: 120,
      previewVolume: 0.8,
      previewPitchSemitones: 0,
      valueSource: 'stored',
    },
    {
      canonicalizeJson: (v) => JSON.stringify(v),
      hashText: (s) => `len${s.length}`,
      normalizeScalar: (n) => Math.round(n * 1000) / 1000,
    }
  );
  assert.match(key, /^material-body-preview:branch-a-line-traffic:material-preview:len\d+$/);

  // Soft clip & oscillator waveforms
  assert.equal(mod.softClipDrive(0, 0.5), 0);
  assert.ok(Math.abs(mod.softClipDrive(1, 0.5) - 1) < 1e-12);
  assert.equal(mod.sampleCarrierOscillator('square', 0.1), 1);
  assert.equal(mod.sampleCarrierOscillator('square', Math.PI * 1.5), -1);
  assert.ok(Math.abs(mod.sampleCarrierOscillator('sawtooth', Math.PI) - 0) < 1e-12);
  assert.ok(Math.abs(mod.sampleCarrierOscillator('triangle', Math.PI) - 1) < 1e-12);
  assert.equal(mod.resolveCarrierOscillators(null).length, 3);
  assert.equal(mod.resolveCarrierNoteHz({ synthPattern: { baseHz: 220 } }, { octaveOffset: 1 }), 440);
  assert.ok(Math.abs(mod.sampleNormalizedCurve([0, 10, 20], 0.25) - 5) < 1e-12);
  assert.ok(Math.abs(mod.sampleClampedNormalizedCurve([2, 6], 0.5) - 4) < 1e-12);
  assert.ok(Math.abs(mod.sampleBufferLinear([1, 3, 5], 0.5) - 2) < 1e-12);

  const levels = mod.measureAudioBufferLevels({
    numberOfChannels: 1,
    getChannelData: () => new Float32Array([0.5, -0.5]),
  });
  assert.equal(levels.peak, 0.5);
  assert.ok(Math.abs(levels.rms - 0.5) < 1e-12);
});

test('TS-MOD-48: carrier energy-field descriptor, projection modes, and pitch-body field synthesis', () => {
  const mod = loadTsMod48();
  const grid = {
    width: 4,
    height: 4,
    get: (x, y) =>
      x === 0
        ? y === 0
          ? 1
          : 0
        : x === 3
          ? y === 3
            ? 1
            : 0
          : x === 1
            ? 0
            : 0.5,
  };
  const report = mod.buildCarrierDescriptorShadowReport({
    spectralData: grid,
    projectName: 'Demo',
    machineId: 'branch-a-line-traffic',
    targetId: 'material-preview',
    targetLabel: 'Listen to Material',
    renderSource: 'synth',
    melodicHandoffKind: 'none',
    generatedAtIso: '2026-01-01T00:00:00.000Z',
  });
  assert.equal(report.version, mod.CARRIER_DESCRIPTOR_PROBE_VERSION);
  assert.equal(report.globalEnergyMax, 1);
  assert.equal(report.emptyColumnCount, 1);
  assert.equal(report.nonEmptyColumnCount, 3);
  assert.equal(report.seamMeasure.centroidDelta, 1);
  assert.equal(report.columnSamples.length, 3);

  assert.throws(
    () => mod.validateCarrierEnergyField({ energy: [[-1]], columnCount: 1, rowCount: 1 }),
    /invalid energy/
  );

  // Projection modes & pitch-body field synthesis
  assert.equal(mod.CARRIER_PROJECTION_MODES.length, 4);
  assert.equal(mod.normalizeCarrierProjectionMode('anchor-body'), 'monotone');
  assert.equal(mod.normalizeCarrierProjectionMode('experimental-frequency-projection'), 'scattered');
  assert.equal(mod.normalizeCarrierProjectionMode('unknown'), 'last-hearing');
  assert.equal(mod.normalizeCarrierInstrumentPreset('sample:abc'), 'glassPad');
  assert.equal(mod.normalizeCarrierInstrumentPreset('bellSynth'), 'bellSynth');
  assert.equal(
    mod.computeNoteHarmonicHz({ baseHz: 220, repetitionModel: 'tritave' }, { octaveOffset: 1 }),
    660
  );

  const field = mod.synthesizeCarrierBodyField(
    {
      baseHz: 220,
      notes: [
        { startBeat: 0, durationBeats: 2, lineHz: 220, velocity: 0.8 },
        { startBeat: 2, durationBeats: 2, lineHz: 440, velocity: 1.0 },
      ],
    },
    4,
    123456
  );
  assert.equal(field.id, 'carrier-integral-body-field-123456');
  assert.equal(field.deformation.resolution, 360);
  assert.equal(field.targetSlots['pitch-elastic'].deformation.curve.length, 360);
  assert.equal(field.targetSlots['dynamic-fade'].deformation.curve.length, 360);
  assert.ok(field.targetSlots['pitch-elastic'].deformation.curve[359] > 0.9);
});

test('TS-MOD-48: 06_output_routing.js delegates to TS and removes dead alias chains', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src/forge/editor/06_output_routing.js'),
    'utf8'
  );
  assert.match(src, /__XenTs_carrierOutputRouting/);
  assert.doesNotMatch(src, /function aze\(/);
  assert.doesNotMatch(src, /function rze\(/);
  assert.doesNotMatch(src, /function sze\(/);
  assert.doesNotMatch(src, /function Bze\(/);
  assert.doesNotMatch(src, /function uje\(/);
});
