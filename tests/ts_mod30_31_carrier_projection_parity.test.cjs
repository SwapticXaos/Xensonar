'use strict';
// TS-MOD-30/31: the way from the painted carrier to Root Follow notes (Antonia's lines, Bert's and Cecilia's windows) moved
// from minified JavaScript to typed modules. Both versions get the same pictures here and must return the same notes.
// Numbers may differ by 1e-9: the typed curves skip a resampling step that changed nothing but the last bit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const load = (rel, name) => new Function(`${compileOne(path.join(ROOT, rel))}\nreturn ${name};`)();
const { projectCarrierToNotes } = load('src/ts/forge/carrierNoteProjection.ts', '__XenTs_carrierNoteProjection');
const atlas = load('src/ts/forge/donorTimbreAtlas.ts', '__XenTs_donorTimbreAtlas');
const profiles = load('src/ts/runtime/carrierBodyProfiles.ts', '__XenTs_carrierBodyProfiles');
const { clampFinite } = require('./helpers/shared_numeric.cjs');
const legacy = new Function(
  'clampFinite', 'e8e',
  `${fs.readFileSync(path.join(__dirname, 'fixtures/legacy_carrier_projection.js'), 'utf8')}\nreturn { yK, gK };`
)(clampFinite, atlas.averageVector);

const MACHINES = [
  'raw-darkpsy-oscillator', 'harmonic-xplore-direct-carrier', 'spektral-synthese-body', 'legacy-supernote-5.69',
  'branch-a-line-traffic', 'branch-b573-synth-window', 'branch-c-interval-body', 'emilia-nodal-carrier', undefined,
];
const REGIMES = ['tonal', 'cluster', 'noise', 'transient'];
const KINDS = ['ordered', 'resonant', 'residual', 'transient', 'mixed'];

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
}

function same(actual, expected, where) {
  if (typeof expected === 'number' && typeof actual === 'number') {
    if (Object.is(actual, expected) || Math.abs(actual - expected) <= 1e-9 * Math.max(1, Math.abs(expected))) return;
  } else if (expected && typeof expected === 'object' && actual && typeof actual === 'object') {
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), `${where}: fields`);
    for (const key of Object.keys(expected)) same(actual[key], expected[key], `${where}.${key}`);
    return;
  }
  assert.strictEqual(actual, expected, where);
}

/** A picture: some drifting ridges, some bursts, some haze. Regimes change slowly, so that lines and windows really form. */
function picture(r, style) {
  const width = style === 'tiny' ? 1 + Math.floor(r() * 3) : 12 + Math.floor(r() * 150);
  const height = [1, 32, 128, 512][Math.floor(r() * 4)];
  const columns = Array.from({ length: width }, () => []);
  let count = 0;
  const put = (x, bin, energy, regime, extra = {}) => {
    if (x < 0 || x >= width) return;
    const centerBin = Math.max(0, Math.min(height - 1, bin));
    columns[x].push({
      id: `a${count++}`, timeIndex: x, centerBin, centerHz: 30 * 2 ** (centerBin / Math.max(1, height) * 8),
      bandwidthBins: 1 + r() * 14, bandwidthHz: 20, energy, ridgeness: r(), continuity: style === 'rough' ? r() * 0.3 : 0.4 + r() * 0.6,
      regime, clusterId: regime === 'cluster' && r() < 0.5 ? `c${Math.floor(bin / 40)}` : null, ...extra,
    });
  };
  const ridges = style === 'empty' ? 0 : 1 + Math.floor(r() * 7);
  for (let i = 0; i < ridges; i += 1) {
    let bin = r() * height;
    const from = Math.floor(r() * width * 0.5);
    const to = from + Math.floor(r() * width);
    let regime = REGIMES[Math.floor(r() * (style === 'rough' ? 4 : 2))];
    for (let x = from; x <= to; x += 1) {
      bin += (r() - 0.5) * height * 0.03;
      if (r() < 0.03) regime = REGIMES[Math.floor(r() * 4)];
      if (r() < 0.93) put(x, bin, 0.05 + r() * 0.9, regime);
    }
  }
  if (style !== 'empty')
    for (let i = 0; i < width * r(); i += 1) put(Math.floor(r() * width), r() * height, r() * r() * 0.3, REGIMES[Math.floor(r() * 4)]);
  if (style === 'broken') {
    put(0, 3, 0.9, 'tonal', { centerHz: NaN });
    put(1, 3, 0.9, 'tonal', { centerHz: 5 });
    put(2, 3, 0.001, 'tonal');
  }
  return { width, height, durationSec: 4, anchorsByTime: columns };
}

const neutralAtlas = atlas.buildDonorTimbreAtlas(profiles.buildNeutralPigmentDonorStub().tensor);

function material(r, width) {
  const cells = Array.from({ length: 12 }, (_, i) => ({
    id: `m${i}`, kind: KINDS[Math.floor(r() * KINDS.length)], resonanceStrength: r(), residualStrength: r(), transientStrength: r() * 0.4,
  }));
  const allocations = [];
  for (let timeIndex = 0; timeIndex < width; timeIndex += 1)
    if (r() < 0.8)
      allocations.push({
        timeIndex, cellIds: ['m1', `m${Math.floor(r() * 14)}`, `m${Math.floor(r() * 12)}`],
        weights: Float32Array.of(r() * 0.5, r() < 0.2 ? 0 : r(), -r()),
      });
  return { materialField: { cells }, materialAllocationPreview: { allocations } };
}

const reading = (r) => ({
  carrierReading: {
    roleWeights: { ordered: r(), body: r(), residual: r(), transient: r() },
    donorMaterialLoad: r() < 0.2 ? undefined : r(), carrierRespect: r(), transientPulse: r(), residualDust: r(),
    releaseBias: r(), bodyContinuity: r(),
  },
});

const params = (r) => ({
  ...profiles.DEFAULT_MACHINE_PARAMS,
  maxVoices: 1 + Math.floor(r() * 160), maxLines: 1 + Math.floor(r() * 120), maxWindows: 1 + Math.floor(r() * 40),
  minVoiceDurationBeats: r() * 0.5, fadeInBeats: r() < 0.3 ? 0 : r() * 0.2, fadeOutBeats: r() < 0.3 ? 0 : r() * 0.2,
  densityCompression: r(), microOffsetStrength: r() < 0.2 ? 0 : r(), stretchElasticity: r(), headroomDb: -20 + r() * 22,
  safetyMode: ['ausgewogen', 'frei', 'streng'][Math.floor(r() * 3)],
});

function request(r, style, machineId) {
  const skeleton = picture(r, style);
  const donor = r() < 0.7;
  return {
    skeleton,
    donorAtlas: donor ? neutralAtlas : null,
    bindingPreview: donor || r() < 0.3 ? atlas.bindAnchorsToAtlas(skeleton, neutralAtlas).filter(() => r() < 0.9) : [],
    ...(r() < 0.5 ? material(r, skeleton.width) : { materialField: null, materialAllocationPreview: null }),
    materialInterpretationProfile: r() < 0.5 ? reading(r) : null,
    bars: [1, 2, 4, 8, NaN][Math.floor(r() * 5)],
    bpm: 60 + r() * 120,
    durationSec: r() * 16,
    carrierIntegralParams: r() < 0.7 ? params(r) : null,
    carrierIntegralRouteSignature: machineId ? { machineId } : null,
    carrierIntegralTimbre: { any: 'timbre' },
  };
}

test('every machine projects every picture to the same notes', () => {
  const r = rng(20261225);
  const seen = {};
  for (const style of ['plain', 'rough', 'tiny', 'empty', 'broken'])
    for (const machineId of MACHINES)
      for (let i = 0; i < (style === 'plain' || style === 'rough' ? 45 : 8); i += 1) {
        const input = request(r, style, machineId);
        const where = `${style}/${machineId}/${i}`;
        const now = projectCarrierToNotes(input);
        const before = legacy.yK({ ...input, donorUseMode: 'synthetic_pigment' });
        same(now.config, before.config, where);
        for (const [key, value] of Object.entries(now.summary)) if (key !== 'reason') same(value, before.summary[key], `${where}.${key}`);
        const stat = (seen[machineId] ??= { notes: 0, windows: 0, eligible: 0 });
        stat.notes += now.summary.noteCount;
        stat.windows += now.summary.b573WindowCount + now.summary.intervalWindowCount;
        stat.eligible += now.summary.eligible ? 1 : 0;
      }
  // The comparison is only worth something if every reading really produced material.
  for (const id of MACHINES) assert.ok(seen[id].notes > 500, `${id}: ${seen[id].notes} notes`);
  for (const id of ['branch-b573-synth-window', 'branch-c-interval-body']) assert.ok(seen[id].windows > 100, `${id}: windows`);
  assert.equal(seen['spektral-synthese-body'].eligible, 0);
});

test('Cecilia uses all four roles and Bert all four voices', () => {
  const r = rng(77);
  const roles = new Set();
  for (let i = 0; i < 120; i += 1)
    for (const id of ['branch-b573-synth-window', 'branch-c-interval-body'])
      for (const note of projectCarrierToNotes(request(r, i % 2 ? 'plain' : 'rough', id)).config.synthPattern.notes)
        roles.add(note.id.match(/(body-core|spectral-surface|residual-skin|transient-articulation|body|surface|skin|articulation)-\d+(-\d+)?$/)[1]);
  assert.deepEqual([...roles].sort(), [
    'articulation', 'body', 'body-core', 'residual-skin', 'skin', 'spectral-surface', 'surface', 'transient-articulation',
  ]);
});

test('the reason names what happened, in readable words', () => {
  const r = rng(5);
  const reasonOf = (style, machineId) => {
    const { summary } = projectCarrierToNotes(request(r, style, machineId));
    return summary;
  };
  assert.match(reasonOf('plain', 'branch-a-line-traffic').reason, /^Antonia .*\. \d+ lines?\.$/);
  assert.match(reasonOf('plain', 'branch-c-interval-body').reason, /^Cecilia .*\. \d+ windows?, \d+ voices?\.$/);
  assert.match(reasonOf('empty', 'branch-b573-synth-window').reason, /no dense column windows/);
  assert.match(reasonOf('empty', 'raw-darkpsy-oscillator').reason, /No V2 lines/);
  assert.match(reasonOf('plain', 'spektral-synthese-body').reason, /not a Root Follow parity claim/);
});

test('notes do not share arrays with each other: editing one LocalField leaves the rest alone', () => {
  const { config } = projectCarrierToNotes(request(rng(9), 'plain', 'branch-c-interval-body'));
  const arrays = [];
  const walk = (value) => {
    if (Array.isArray(value) && value.every((entry) => typeof entry === 'number')) arrays.push(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  config.synthPattern.notes.forEach(walk);
  assert.ok(arrays.length > 10);
  assert.equal(new Set(arrays).size, arrays.length);
});
