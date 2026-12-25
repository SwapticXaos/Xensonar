'use strict';
// TS-MOD-27/28: Spectral Synthesis and the donor atlas moved from minified JavaScript to typed modules. Both versions get the
// same inputs here and must return the same bits: measurements, profiles, cache keys, rendered samples, atlas cells, bindings.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const load = (rel, name) => new Function(`${compileOne(path.join(ROOT, rel))}\nreturn ${name};`)();
const spektral = load('src/ts/forge/spektralSynthese.ts', '__XenTs_spektralSynthese');
const atlas = load('src/ts/forge/donorTimbreAtlas.ts', '__XenTs_donorTimbreAtlas');
const numeric = require('./helpers/shared_numeric.cjs');
const identity = load('src/ts/core/stableIdentity.ts', '__XenTs_stableIdentity');

const legacySource = fs.readFileSync(path.join(__dirname, 'fixtures/legacy_spektral_synthese_donor_atlas.js'), 'utf8');
const legacy = (BR) =>
  new Function(
    'clampFinite', 'clampNumLo', 'meanOf', 'da', '_n', 'BR',
    `${legacySource}\nreturn { LB, D3e, z3e, j3e, jM, DB, lK, NB, e8e, G3e, H3e, V3e };`
  )(numeric.clampFinite, numeric.clampNumLo, numeric.meanOf, identity.djb31Hash36, identity.roundIdentity3, BR);

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 48271) % 2147483647) - 1) / 2147483646;
}

function surface(width, height, get, grain = () => 0) {
  const cells = new Float32Array(width * height);
  const grains = new Float32Array(width * height);
  for (let x = 0; x < width; x += 1) for (let y = 0; y < height; y += 1) {
    cells[y * width + x] = get(x, y);
    grains[y * width + x] = grain(x, y);
  }
  return { width, height, get: (x, y) => cells[y * width + x] ?? 0, getGrain: (x, y) => grains[y * width + x] ?? 0 };
}

function surfaces() {
  const r = rng(7);
  const list = {
    none: null,
    missing: undefined,
    zeroSize: { width: 0, height: 8, get: () => 1, getGrain: () => 0 },
    black: surface(12, 16, () => 0),
    faint: surface(12, 16, () => 0.015),
    greyFloor: surface(12, 16, () => 0.4),
    white: surface(12, 16, () => 1),
    onePixel: surface(1, 1, () => 0.9),
    oneColumn: surface(1, 32, (_x, y) => (y % 5 ? 0 : 0.8)),
    oneRow: surface(40, 1, (x) => (x % 7 ? 0 : 0.8)),
    broken: surface(16, 16, (x, y) => [NaN, Infinity, -1, 2, 0.5][(x + y) % 5], () => NaN),
    horizontal: surface(48, 32, (_x, y) => (y === 9 || y === 20 ? 0.85 : 0.01), () => 0.3),
    vertical: surface(48, 32, (x) => (x % 11 === 0 ? 0.9 : 0)),
    low: surface(32, 64, (x, y) => (y > 56 ? 0.7 : 0)),
    high: surface(32, 64, (x, y) => (y < 6 ? 0.7 : 0)),
    diagonal: surface(64, 64, (x, y) => (Math.abs(x - y) < 2 ? 1 : 0)),
    dense: surface(40, 40, () => r(), () => r()),
    steps: surface(60, 24, (x, y) => (Math.floor(x / 10) % 2 && y > 6 ? 0.2 + 0.1 * (y % 7) : 0.03)),
  };
  for (let i = 0; i < 60; i += 1) {
    const w = 1 + Math.floor(r() * 70);
    const h = 1 + Math.floor(r() * 50);
    const fill = r();
    const floor = r() < 0.4 ? r() * 0.1 : 0;
    list[`random${i}`] = surface(w, h, () => (r() < fill * fill ? r() : floor), () => r());
  }
  return Object.entries(list);
}

test('descriptor, profile, modifiers and cache key are identical for 78 surfaces', () => {
  const old = legacy();
  const seen = { series: new Set(), flavor: new Set(), keys: new Set() };
  for (const [name, s] of surfaces()) {
    const d = spektral.computeSpektralSyntheseDescriptor(s);
    assert.deepStrictEqual(d, old.LB(s), name);
    const profile = spektral.deriveSpektralSyntheseProfile(d);
    assert.deepStrictEqual(profile, old.D3e(d), name);
    const modifiers = spektral.deriveSpektralSyntheseRenderModifiers(d);
    const { stochasticKey, stochasticEnabled, stochasticAmount, stochasticTarget, ...oldModifiers } = old.z3e({ descriptor: d });
    assert.ok(stochasticKey && stochasticEnabled === false && stochasticAmount === 0 && stochasticTarget === 'phase');
    assert.deepStrictEqual(modifiers, oldModifiers, name);
    assert.deepStrictEqual(spektral.applyModifiersToProfile(profile, modifiers), old.j3e(profile, oldModifiers), name);
    assert.equal(spektral.buildSpektralSyntheseParamsHash(s), old.jM(s), name);
    seen.series.add(profile.seriesType);
    seen.flavor.add(profile.timbreFlavor);
    seen.keys.add(old.jM(s));
  }
  assert.ok(seen.series.size >= 5 && seen.flavor.size >= 4 && seen.keys.size > 60, 'precondition: the surfaces reach different branches');
});

function pcm(channels, length, sampleRate, gain) {
  const r = rng(channels * 1000 + length);
  const data = Array.from({ length: channels }, () => Float32Array.from({ length }, (_, i) => gain * (Math.sin(i * 0.07) * 0.6 + (r() - 0.5))));
  return { length, numberOfChannels: channels, sampleRate, getChannelData: (c) => data[c], data };
}

test('the rendered audio and its identity are bit-identical', async () => {
  let touched = 0;
  for (const [name, s] of surfaces())
    for (const [channels, length, rate, gain] of [[2, 6000, 48000, 0.8], [1, 3000, 22050, 1.6], [3, 5, 44100, 0.5], [2, 4000, 44100, 0]]) {
      const calls = [];
      const engine = async (args) => {
        calls.push(args);
        return { buffer: pcm(channels, length, rate, gain), summary: { directEngineKey: 'body', carrierReading: 'r', presetId: 'p', extra: 1 } };
      };
      const args = { spectralData: s, rootHz: 110, gain: 0.5 };
      const now = await spektral.renderSpektralSynthese(args, engine);
      const before = await legacy(engine).DB(args);
      assert.deepStrictEqual(calls[0], calls[1], name);
      assert.deepStrictEqual(now.summary, before.summary, name);
      assert.deepStrictEqual(now.buffer.data, before.buffer.data, `${name}: ${channels} channels`);
      if (Buffer.compare(Buffer.from(now.buffer.data[0].buffer), Buffer.from(pcm(channels, length, rate, gain).data[0].buffer))) touched += 1;
    }
  assert.ok(touched > 80, `precondition: the passes change the audio (${touched})`);
});

function tensor(seed) {
  const r = rng(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const registers = ['low', 'mid', 'high'], phases = ['attack', 'sustain', 'release'], regimes = ['tonal', 'cluster', 'noise', 'transient'];
  const vec = (n, zero = false) => Float32Array.from({ length: n }, () => (zero ? 0 : r()));
  const frameCount = Math.floor(r() * 80);
  const line = seed % 3 === 0;
  const place = () => ({ register: pick(registers.slice(0, 1 + (seed % 3))), phase: pick(phases.slice(0, 1 + (seed % 2) * 2)), regime: pick(regimes.slice(0, 1 + (seed % 4))) });
  const count = seed % 7 === 0 ? 4 : 20 + Math.floor(r() * 120);
  const atoms = Array.from({ length: count }, (_, i) => ({
    ...place(), id: `a${i}`, frameIndex: line ? i : Math.floor(r() * (frameCount + 1)), centerHz: line ? 200 * 1.01 ** i : r() < 0.05 ? 0 : 60 + r() * 5000,
    relativeSpectralEnvelope: vec(24, seed % 11 === 0), residualBands: vec(6), formantEnvelope: vec(seed % 5 ? 24 : 12), modulationProfile: vec(seed % 6), quality: r(),
  }));
  const frames = (make) => Array.from({ length: Math.floor(r() * 60) }, () => ({ ...place(), ...make() }));
  const t = { sourceFrameCount: frameCount, registerBoundariesHz: [220, 1760], atoms };
  if (seed % 4) {
    t.orderedFrames = frames(() => ({ orderedness: r(), partialWeights: vec(8), spectralSlope: r() - 0.5, oddEvenBalance: r(), inharmonicSpread: r() }));
    t.resonanceFrames = frames(() => ({ resonanceStrength: r(), bodyCentroid: r(), resonanceSharpness: r(), resonanceProfile: vec(8), peakCenters: vec(3), peakWeights: vec(3), peakWidths: vec(3) }));
    t.residualFrames = frames(() => ({ residualStrength: r(), noiseColorCentroid: r(), residualFlatness: r(), residualProfile: vec(5) }));
    t.transientFrames = frames(() => ({ transientStrength: r(), onsetSharpness: r(), onsetSpread: r(), decayTightness: r(), transientProfile: vec(5) }));
    t.leakAuditFrames = frames(() => ({ pitchLeakRisk: r(), prosodicLeakRisk: r(), resonanceLeakRisk: r(), articulationLeakRisk: r(), overallLeakRisk: r(), recommendedSuppression: r() }));
  }
  return t;
}

test('donor atlas cells and anchor bindings are identical for 120 random donors', () => {
  const old = legacy();
  let cells = 0, bindings = 0, rejected = 0;
  for (let seed = 1; seed <= 120; seed += 1) {
    const t = tensor(seed);
    const now = atlas.buildDonorTimbreAtlas(t);
    assert.deepStrictEqual(now, old.lK(t), `donor ${seed}`);
    cells += now.cells.length;
    if (!now.cells.length) rejected += 1;
    const r = rng(seed + 500);
    const anchorsByTime = Array.from({ length: 6 }, (_, time) => Array.from({ length: Math.floor(r() * 5) }, (_, i) => ({
      id: `${time}:${i}`, centerHz: 40 + r() * 4000, bandwidthBins: r() * 40, energy: r() * r(), regime: ['tonal', 'cluster', 'noise', 'transient', 'unknown'][Math.floor(r() * 5)],
    })));
    const bound = atlas.bindAnchorsToAtlas({ anchorsByTime }, now);
    assert.deepStrictEqual(bound, old.NB({ anchorsByTime }, now), `binding ${seed}`);
    bindings += bound.length;
  }
  assert.ok(cells > 200 && bindings > 500 && rejected > 0, `precondition: cells ${cells}, bindings ${bindings}, empty ${rejected}`);
  for (const list of [[], [1, 2, 4], [1, undefined, 3], new Float32Array([0.1, 0.2])]) assert.equal(atlas.averageVector(list), old.e8e(list));
});

test('production uses the typed modules and keeps no second copy', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/forge/editor/03_synthetic_sound_engines.js'), 'utf8');
  assert.match(src, /computeSpektralSyntheseDescriptor: LB, buildSpektralSyntheseParamsHash: jM \} = __XenTs_spektralSynthese/);
  assert.match(src, /buildDonorTimbreAtlas: lK, bindAnchorsToAtlas: NB \} = __XenTs_donorTimbreAtlas/);
  assert.doesNotMatch(src, /spektral-render-modifiers|minMembersPerCell|function (LB|D3e|z3e|lK|NB)\(/);
});
