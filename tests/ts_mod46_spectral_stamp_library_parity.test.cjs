'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod46() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/spectralStampLibrary.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_spectralStampLibrary;`)();
  assert.ok(mod, 'must export __XenTs_spectralStampLibrary');
  return mod;
}

function loadTsMod20() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/spectralGridRaster.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_spectralGridRaster;`)();
  assert.ok(mod, 'must export __XenTs_spectralGridRaster');
  return mod;
}

test('TS-MOD-46: catalog builds all 56 presets (50 primary + 6 legacy) with valid metadata and rasters', () => {
  const mod = loadTsMod46();
  const catalog = mod.buildBuiltinSpectralStampCatalog();
  assert.equal(catalog.length, 56);
  const legacyItems = catalog.filter((p) => p.legacy === true);
  assert.equal(legacyItems.length, 6);
  assert.equal(catalog.length - legacyItems.length, 50);

  const ids = new Set(catalog.map((p) => p.id));
  assert.equal(ids.size, 56, 'every built-in stamp id must be unique');

  const categories = new Set(catalog.map((p) => p.category));
  for (const cat of ['melodic', 'harmonic', 'vocal', 'attack', 'texture', 'transform', 'legacy']) {
    assert.ok(categories.has(cat), `missing stamp category: ${cat}`);
  }

  for (const preset of catalog) {
    assert.equal(preset.stamp.height, 256, `${preset.id} height`);
    assert.ok(preset.stamp.width >= 140 && preset.stamp.width <= 270, `${preset.id} width`);
    assert.equal(preset.stamp.data.length, preset.stamp.width * preset.stamp.height);
    assert.equal(preset.stamp.grainData.length, preset.stamp.width * preset.stamp.height);
    let maxEnergy = 0;
    for (let i = 0; i < preset.stamp.data.length; i += 1) {
      const e = preset.stamp.data[i];
      const g = preset.stamp.grainData[i];
      assert.ok(Number.isFinite(e) && e >= 0 && e <= 1, `${preset.id} data[${i}] out of range`);
      assert.ok(Number.isFinite(g) && g >= 0 && g <= 1, `${preset.id} grain[${i}] out of range`);
      if (e > maxEnergy) maxEnergy = e;
    }
    assert.ok(maxEnergy > 0.05, `${preset.id} must have audible spectral energy`);
    assert.ok(typeof preset.previewColor === 'string' && preset.previewColor.startsWith('#'));
    assert.ok(Array.isArray(preset.tags) && Array.isArray(preset.recommendedRenderModes));
    assert.equal(preset.notes, preset.description);
  }
});

test('TS-MOD-46: bit-for-bit raster parity against imperative legacy builders across all op families', () => {
  const mod46 = loadTsMod46();
  const r = loadTsMod20();
  const catalog = mod46.buildBuiltinSpectralStampCatalog();
  const byId = new Map(catalog.map((p) => [p.id, p]));

  const assertExactRaster = (id, expected) => {
    const actual = byId.get(id).stamp;
    assert.equal(actual.width, expected.width, `${id} width`);
    assert.equal(actual.height, expected.height, `${id} height`);
    assert.deepEqual(actual.data, expected.data, `${id} data exact match`);
    assert.deepEqual(actual.grainData, expected.grainData, `${id} grainData exact match`);
  };

  // 1. rising-third-call (VFe: alternating detune harmonic motif)
  {
    const e = r.createSpectralRaster(240, 256, 0.62);
    const notes = [220, 277.18, 329.63, 392];
    const xs = [18, 70, 122, 174];
    notes.forEach((hz, i) =>
      r.paintHarmonicSeriesStroke(e, xs[i], xs[i] + 34, hz, hz * (i % 2 ? 0.99 : 1.02), 4, 0.82, 0.66, 1.15)
    );
    assertExactRaster('rising-third-call', e);
  }

  // 2. clarinet-chirp (vTe: odd harmonics + band)
  {
    const e = r.createSpectralRaster(210, 256, 0.64);
    r.paintOddHarmonicSeriesStroke(e, 18, 170, 220, 260, 6, 0.84, 0.62, 1.1);
    r.paintFrequencyBandStroke(e, 30, 178, 1400, 1800, 3.8, 0.18, 0.52);
    assertExactRaster('clarinet-chirp', e);
  }

  // 3. pluck-needle (aTe: harmonic + gaussian spot)
  {
    const e = r.createSpectralRaster(140, 256, 0.38);
    r.paintHarmonicSeriesStroke(e, 18, 28, 440, 448, 6, 0.96, 0.34, 1.15);
    r.paintHarmonicSeriesStroke(e, 28, 78, 448, 430, 5, 0.54, 0.32, 0.95);
    r.paintGaussianSpot(e, 16, r.hzToSpectralRow(2800, 256), 1.8, 8, 0.22, 0.2);
    assertExactRaster('pluck-needle', e);
  }

  // 4. click-ladder (sTe: vibrato ribbons)
  {
    const e = r.createSpectralRaster(210, 256, 0.24);
    r.paintVibratoRibbon(e, 20, 188, 12, 4200, 1200, 0.22, 0.12);
    r.paintVibratoRibbon(e, 22, 192, 24, 1800, 700, 0.3, 0.18);
    assertExactRaster('click-ladder', e);
  }

  // 5. diamond-body (hTe: diamond wash + 4 strokes)
  {
    const e = r.createSpectralRaster(200, 256, 0.56);
    const yMid = r.hzToSpectralRow(1200, 256);
    r.paintDiamondWash(e, 100, yMid, 66, 38, 1, 0.58);
    r.paintSpectralStroke(e, 38, yMid, 100, r.hzToSpectralRow(700, 256), 1.1, 1.7, 0.18, 0.48);
    r.paintSpectralStroke(e, 100, r.hzToSpectralRow(700, 256), 162, yMid, 1.1, 1.7, 0.18, 0.48);
    r.paintSpectralStroke(e, 38, yMid, 100, r.hzToSpectralRow(2200, 256), 1.1, 1.7, 0.18, 0.48);
    r.paintSpectralStroke(e, 100, r.hzToSpectralRow(2200, 256), 162, yMid, 1.1, 1.7, 0.18, 0.48);
    assertExactRaster('diamond-body', e);
  }

  // 6. spiral-knot (bTe: parametric spiral)
  {
    const e = r.createSpectralRaster(260, 256, 0.46);
    const cx = 126;
    const cy = r.hzToSpectralRow(1200, 256);
    let px = cx;
    let py = cy;
    for (let s = 1; s <= 220; s += 1) {
      const t = s / 220;
      const a = t * Math.PI * 2 * 3.4;
      const nx = cx + Math.cos(a) * (10 + t * 84);
      const ny = cy + Math.sin(a) * (8 + t * 34);
      r.paintSpectralStroke(e, px, py, nx, ny, 0.95, 1.4, 0.2 + t * 0.12, 0.42);
      px = nx;
      py = ny;
    }
    assertExactRaster('spiral-knot', e);
  }

  // 7. barcode-grid (yTe: seeded LCG columns + guide line)
  {
    const e = r.createSpectralRaster(250, 256, 0.5);
    const rng = r.createSeededLcg(880);
    for (let x = 16; x < 232; x += 6) {
      const span = 22 + rng() * 170;
      const y0 = 26 + rng() * 42;
      for (let dy = 0; dy < span; dy += 1) {
        r.stampRasterPixel(e, x, y0 + dy, 0.22, 0.52);
        r.stampRasterPixel(e, x + 1, y0 + dy, 0.15, 0.5);
      }
    }
    r.paintSpectralStroke(e, 14, r.hzToSpectralRow(1700, 256), 230, r.hzToSpectralRow(1700, 256), 1, 1.2, 0.12, 0.44);
    assertExactRaster('barcode-grid', e);
  }

  // 8. legacy-bell-constellation (zTe: motif + gliss + legacy taxonomy)
  {
    const e = r.createSpectralRaster(250, 256, 0.42);
    [440, 660, 550, 880, 740, 990].forEach((hz, i) =>
      r.paintHarmonicSeriesStroke(e, 16 + i * 34, 32 + i * 34, hz, hz * 1.015, 6, 0.7, 0.4, 1)
    );
    r.paintModulatedGlissando(e, 22, 220, 4800, 1200, 140, 2.8, 0.14, 0.24, 1.8);
    assertExactRaster('legacy-bell-constellation', e);
    assert.ok(byId.get('legacy-bell-constellation').tags.includes('legacy'));
    assert.ok(byId.get('legacy-bell-constellation').tags.includes('metal'));
  }
});

test('TS-MOD-46: repeated catalog builds are deterministic and return isolated Float32Array buffers', () => {
  const mod = loadTsMod46();
  const a = mod.buildBuiltinSpectralStampCatalog();
  const b = mod.buildBuiltinSpectralStampCatalog();
  assert.notEqual(a[0].stamp.data, b[0].stamp.data);
  assert.deepEqual(a[0].stamp.data, b[0].stamp.data);
  a[0].stamp.data[0] = 0.99;
  assert.notEqual(b[0].stamp.data[0], 0.99);
});

test('TS-MOD-46: 03_spectral_grid_and_archives.js delegates Wb to TS and removes cryptic VFe..WTe builders', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src/app/forge/03_spectral_grid_and_archives.js'),
    'utf8'
  );
  assert.match(src, /__XenTs_spectralStampLibrary\.buildBuiltinSpectralStampCatalog\(\)/);
  assert.doesNotMatch(src, /function VFe\(/);
  assert.doesNotMatch(src, /function WTe\(/);
  assert.doesNotMatch(src, /function zf\(/);
});
