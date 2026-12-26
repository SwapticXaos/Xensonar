'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod20() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/spectralGridRaster.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_spectralGridRaster;`)();
  assert.ok(mod, 'must export __XenTs_spectralGridRaster');
  return mod;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

// Exact pre-TS-MOD-20 legacy baseline from src/app/forge/03_spectral_grid_and_archives.js
function createLegacyBaseline() {
  const EM = 20;
  const cQ = 20000;
  const hs = (e, t) => {
    const n = 1 - e / t;
    return EM * Math.pow(cQ / EM, n);
  };
  const Rt = (e, t) => (1 - Math.log(e / EM) / Math.log(cQ / EM)) * t;
  const Aa = (e, t = 0, n = 1) => Math.max(t, Math.min(n, e));
  const dc = (e, t, n) => Math.max(t, Math.min(n, e));

  function uQ(e, t, n, r, a) {
    if (t <= 0 || n <= 0) return 0;
    const o = Aa(r, 0, t - 1);
    const i = Aa(a, 0, n - 1);
    const s = Math.floor(o);
    const l = Math.floor(i);
    const c = Math.min(t - 1, s + 1);
    const d = Math.min(n - 1, l + 1);
    const u = o - s;
    const p = i - l;
    const m = e[l * t + s] ?? 0;
    const f = e[l * t + c] ?? 0;
    const g = e[d * t + s] ?? 0;
    const h = e[d * t + c] ?? 0;
    return m * (1 - u) * (1 - p) + f * u * (1 - p) + g * (1 - u) * p + h * u * p;
  }
  function OFe(e, t, n) {
    const r = new Float32Array(t * n);
    for (let a = 0; a < n; a += 1) {
      const o = (a / Math.max(1, n - 1)) * (e.height - 1);
      for (let i = 0; i < t; i += 1) {
        const s = (i / Math.max(1, t - 1)) * (e.width - 1);
        r[a * t + i] = uQ(e.data, e.width, e.height, s, o);
      }
    }
    return r;
  }
  function Ik(e, t) {
    const n = new Float32Array(t);
    const r = e.length;
    if (r <= 0) return n;
    for (let a = 0; a < t; a += 1) {
      const o = (a / Math.max(1, t - 1)) * Math.max(0, r - 1);
      const i = Math.floor(o);
      const s = Math.min(r - 1, i + 1);
      const l = o - i;
      n[a] = (e[i] ?? 0) + ((e[s] ?? 0) - (e[i] ?? 0)) * l;
    }
    return n;
  }
  function Yo(e) {
    let t = 0;
    for (let r = 0; r < e.length; r += 1) t = Math.max(t, e[r] ?? 0);
    if (t <= 1e-6) return e;
    const n = new Float32Array(e.length);
    for (let r = 0; r < e.length; r += 1) n[r] = Aa(e[r] / t);
    return n;
  }
  function _Fe(e, t, n, r = 1) {
    let a = e;
    for (let o = 0; o < r; o += 1) {
      const i = new Float32Array(a.length);
      for (let s = 0; s < n; s += 1)
        for (let l = 0; l < t; l += 1) {
          let c = 0,
            d = 0;
          for (let u = -1; u <= 1; u += 1)
            for (let p = -1; p <= 1; p += 1) {
              const m = Math.max(0, Math.min(t - 1, l + p));
              const f = Math.max(0, Math.min(n - 1, s + u));
              const g = p === 0 && u === 0 ? 4 : Math.abs(p) + Math.abs(u) === 2 ? 1 : 2;
              c += (a[f * t + m] ?? 0) * g;
              d += g;
            }
          i[s * t + l] = d > 0 ? c / d : 0;
        }
      a = i;
    }
    return a;
  }
  function dQ(e, t = 1536, n = 384) {
    const r = e.analysisCache;
    if (!r) throw new Error('Canonical bundle requires source.analysisCache');
    const a = OFe(r, t, n);
    const o = Ik(r.transientEnvelope, t);
    const i = Ik(e.waveformPreview, t);
    const s = Ik(e.stereoWidthPreview, t);
    const l = t * n;
    const c = new Float32Array(l),
      d = new Float32Array(l),
      u = new Float32Array(l),
      p = new Float32Array(l),
      m = new Float32Array(l),
      f = new Float32Array(l),
      g = new Float32Array(l),
      h = new Float32Array(l),
      v = new Float32Array(l),
      y = new Float32Array(t),
      b = new Float32Array(t);
    for (let S = 0; S < t; S += 1) {
      let x = 0,
        E = 0,
        _ = 0;
      const w = o[S] ?? 0,
        C = i[S] ?? 0,
        T = s[S] ?? 0;
      for (let k = 0; k < n; k += 1) {
        const M = k * t + S;
        const A = a[M] ?? 0;
        const F = S > 0 ? (a[M - 1] ?? A) : A;
        const I = S < t - 1 ? (a[M + 1] ?? A) : A;
        const L = k > 0 ? (a[M - t] ?? A) : A;
        const D = k < n - 1 ? (a[M + t] ?? A) : A;
        const O = k / Math.max(1, n - 1);
        const R = 1 - O;
        const j = O;
        const q = 1 - Math.abs(O - 0.5) * 2;
        const B = Math.abs(A - F) * 0.72 + Math.abs(I - A) * 0.72;
        const U = Math.abs(A - L) * 0.5 + Math.abs(D - A) * 0.5;
        const W = Math.max(0, A - (L + D) * 0.5);
        const Z = 1 - Aa(U * 1.45);
        const Y = 1 - Aa(B * 1.25);
        c[M] = Aa(A * (0.18 + w * 1.24 + C * 0.18) + B * 0.48);
        d[M] = Aa(A * (0.28 + R * 0.22 + Z * 0.78 + Y * 0.28) + W * 0.42 - w * 0.08);
        u[M] = Aa(A * (0.18 + j * 0.18) + B * 0.74 + U * 0.52 + w * 0.14);
        p[M] = Aa(Math.pow(Aa(W * 1.08 + Math.max(B, U) * 1.34, 0, 1), 0.88));
        f[M] = Aa(A * (0.16 + R * 1.08) + C * 0.18 - j * 0.08);
        g[M] = Aa(A * (0.1 + j * 1.1) + U * 0.22 + B * 0.1);
        h[M] = Aa(A * (0.18 + T * 0.92) * (0.55 + q * 0.25 + j * 0.2));
        v[M] = Aa(A * (0.2 + w * 0.92 + C * 0.28) + B * 0.18 + R * C * 0.22);
        m[M] = Aa(
          A * 0.28 +
            d[M] * 0.16 +
            c[M] * 0.15 +
            p[M] * 0.12 +
            f[M] * 0.11 +
            g[M] * 0.07 +
            h[M] * 0.06 +
            v[M] * 0.08 +
            u[M] * 0.05
        );
        y[S] += Math.abs(A - x);
        x = A;
        E += A;
        _ += A * R;
      }
      b[S] = E > 1e-6 ? _ / E : 0;
      y[S] = Aa(y[S]);
    }
    return {
      source: e,
      width: t,
      height: n,
      energy: Yo(a),
      transient: Yo(c),
      harmonic: Yo(d),
      noise: Yo(u),
      contour: Yo(p),
      synesthetic: Yo(_Fe(m, t, n, 1)),
      lowBand: Yo(f),
      air: Yo(g),
      stereo: Yo(h),
      pulse: Yo(v),
      flux: Yo(y),
      centroid: Yo(b),
      waveform: Yo(i),
      stereoEnvelope: Yo(s),
    };
  }
  function jt(w, h, g = 0.5) {
    return { data: new Float32Array(w * h), grainData: new Float32Array(w * h).fill(g), width: w, height: h };
  }
  function mQ(seed) {
    let t = seed >>> 0;
    return () => ((t = (t * 1664525 + 1013904223) >>> 0), t / 4294967296);
  }
  function FM(e, t, n, r, a) {
    const o = Math.round(t),
      i = Math.round(n);
    if (o < 0 || o >= e.width || i < 0 || i >= e.height) return;
    const s = i * e.width + o;
    e.data[s] = dc(e.data[s] + r, 0, 1);
    e.grainData[s] = dc(e.grainData[s] * 0.75 + a * 0.25, 0, 1);
  }
  function gR(e, t, n, r, a, o, i) {
    const s = Math.ceil(r),
      l = Math.ceil(a);
    for (let c = -l; c <= l; c += 1)
      for (let d = -s; d <= s; d += 1) {
        const u = d / Math.max(1, r),
          p = c / Math.max(1, a),
          m = u * u + p * p;
        if (m > 1) continue;
        FM(e, t + d, n + c, o * Math.exp(-m * 2.4), i);
      }
  }
  function Ba(e, t, n, r, a, o, i, s, l) {
    const c = r - t,
      d = a - n,
      u = Math.max(1, Math.ceil(Math.max(Math.abs(c), Math.abs(d))));
    for (let p = 0; p <= u; p += 1) {
      const m = p / u;
      gR(e, t + c * m, n + d * m, o, i, s * (Math.sin(m * Math.PI) * 0.25 + 0.75), l);
    }
  }
  function sn(e, t, n, r, a, o, i = 0.9, s = 0.7, l = 1.3) {
    for (let c = 1; c <= o; c += 1) {
      const d = r * c,
        u = a * c;
      if (d > 19500 && u > 19500) break;
      Ba(
        e,
        t,
        Rt(dc(d, 20, 19500), e.height),
        n,
        Rt(dc(u, 20, 19500), e.height),
        l,
        1.1 + c * 0.3,
        i * Math.pow(0.58, c - 1),
        Math.max(0.08, s - (c - 1) * 0.05)
      );
    }
  }
  function sr(e, t, n, r, a, o, i, s, l, c) {
    const d = mQ(c);
    for (let u = 0; u < o; u += 1) {
      const p = d() * Math.PI * 2,
        m = Math.sqrt(d());
      gR(
        e,
        t + Math.cos(p) * r * m,
        n + Math.sin(p) * a * m,
        0.7 + d() * 1.4,
        0.9 + d() * 3.2,
        i * (0.4 + d() * 0.6),
        s + d() * (l - s)
      );
    }
  }
  return { hs, Rt, uQ, OFe, Ik, Yo, _Fe, dQ, jt, mQ, FM, gR, Ba, sn, sr };
}

test('TS-MOD-20 spectralGridRaster differential parity across resampling, 10-layer extraction, stamp brushes & taxonomy', () => {
  const tsMod = loadTsMod20();
  const leg = createLegacyBaseline();
  const rnd = makeRng(0x20a7f311);
  const pick = (lo, hi) => lo + (hi - lo) * rnd();

  // Log-frequency mapping roundtrip & parity
  for (let i = 0; i < 64; i += 1) {
    const h = 64 + (i % 5) * 64;
    const row = pick(0, h);
    const hz = tsMod.spectralRowToHz(row, h);
    assert.equal(hz, leg.hs(row, h));
    assert.equal(tsMod.hzToSpectralRow(hz, h), leg.Rt(hz, h));
    assert.ok(Math.abs(tsMod.hzToSpectralRow(hz, h) - row) < 1e-9);
  }

  // 20 randomized feature-bundle extractions + layer selection/blending
  for (let c = 0; c < 20; c += 1) {
    const sw = 8 + (c % 5) * 4;
    const sh = 6 + (c % 4) * 3;
    const tw = 12 + (c % 3) * 4;
    const th = 10 + (c % 3) * 4;
    const data = new Float32Array(sw * sh);
    for (let i = 0; i < data.length; i += 1) data[i] = pick(0, 1);
    const trans = Float32Array.from({ length: sw }, () => pick(0, 1));
    const wave = Float32Array.from({ length: sw + 3 }, () => pick(0, 1));
    const stereo = Float32Array.from({ length: sw + 5 }, () => pick(0, 1));
    const source = {
      analysisCache: { data, width: sw, height: sh, transientEnvelope: trans },
      waveformPreview: wave,
      stereoWidthPreview: stereo,
    };

    const actual = tsMod.buildSpectralFeatureLayers(source, tw, th);
    const expected = leg.dQ(source, tw, th);
    for (const key of [
      'energy',
      'transient',
      'harmonic',
      'noise',
      'contour',
      'synesthetic',
      'lowBand',
      'air',
      'stereo',
      'pulse',
      'flux',
      'centroid',
      'waveform',
      'stereoEnvelope',
    ]) {
      assert.deepEqual(actual[key], expected[key], `layer ${key} parity failed at case ${c}`);
    }

    assert.equal(tsMod.selectSpectralFeatureLayer(actual, 'harmonic'), actual.harmonic);
    assert.equal(tsMod.selectSpectralFeatureLayer(actual, 'unknown'), actual.synesthetic);
    assert.equal(tsMod.blendSpectralFeatureLayers(actual, 'energy', 'none', 0.5), actual.energy);
    const blended = tsMod.blendSpectralFeatureLayers(actual, 'energy', 'air', 0.4);
    assert.equal(blended.length, actual.energy.length);
    for (let k = 0; k < blended.length; k += 1) {
      const exp = Math.max(0, Math.min(1, actual.energy[k] * 0.6 + actual.air[k] * 0.4));
      assert.ok(Math.abs(blended[k] - exp) < 1e-6);
    }
  }

  // Procedural stamp brushes exact Float32 parity
  const rTs = tsMod.createSpectralRaster(48, 32, 0.5);
  const rLeg = leg.jt(48, 32, 0.5);
  tsMod.paintHarmonicSeriesStroke(rTs, 4, 40, 180, 420, 6, 0.85, 0.68, 1.3);
  leg.sn(rLeg, 4, 40, 180, 420, 6, 0.85, 0.68, 1.3);
  tsMod.paintScatterCloud(rTs, 24, 16, 12, 8, 25, 0.45, 0.2, 0.8, 9137);
  leg.sr(rLeg, 24, 16, 12, 8, 25, 0.45, 0.2, 0.8, 9137);
  assert.deepEqual(rTs.data, rLeg.data);
  assert.deepEqual(rTs.grainData, rLeg.grainData);

  // Additional brushes (odd harmonics, frequency band, diamond wash, vibrato ribbon, glissando)
  const rExtra = tsMod.createSpectralRaster(48, 32, 0.4);
  tsMod.paintOddHarmonicSeriesStroke(rExtra, 2, 42, 160, 320, 4);
  tsMod.paintFrequencyBandStroke(rExtra, 5, 40, 440, 880, 2.2, 0.7, 0.5);
  tsMod.paintDiamondWash(rExtra, 20, 14, 8, 6, 0.6, 0.35);
  tsMod.paintVibratoRibbon(rExtra, 4, 40, 4, 600, 90, 0.5, 0.4);
  tsMod.paintModulatedGlissando(rExtra, 6, 38, 240, 920, 45, 2, 0.55, 0.6, 1.5);
  let maxEnergy = 0;
  for (let i = 0; i < rExtra.data.length; i += 1) {
    assert.ok(Number.isFinite(rExtra.data[i]) && rExtra.data[i] >= 0 && rExtra.data[i] <= 1);
    maxEnergy = Math.max(maxEnergy, rExtra.data[i]);
  }
  assert.ok(maxEnergy > 0.2, 'extra procedural brushes must paint visible energy');

  // Stamp taxonomy enrichment across categories & keyword overrides
  const bell = tsMod.enrichStampPreset({
    id: 's1',
    category: 'melodic',
    name: 'Glass Bell Shimmer',
    description: 'Crystalline bell',
  });
  assert.equal(bell.decayType, 'long');
  assert.ok(bell.tags.includes('pitched') && bell.tags.includes('metal'));

  const rim = tsMod.enrichStampPreset({
    id: 's2',
    category: 'attack',
    name: 'Rim Click',
    description: 'Sharp rimshot',
    legacy: true,
  });
  assert.equal(rim.decayType, 'short');
  assert.ok(rim.tags.includes('percussive') && rim.tags.includes('drum') && rim.tags.includes('legacy'));

  const bloom = tsMod.enrichStampPreset({
    id: 's3',
    category: 'vocal',
    name: 'Vowel Sweep',
    description: 'Formant bloom',
  });
  assert.equal(bloom.decayType, 'bloom');
  assert.ok(bloom.tags.includes('formant') && bloom.tags.includes('vocalish'));
});

test('TS-MOD-20 source-manifest, consumer wiring & xen-lazy:lab inline preservation', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/runtime/spectralGridRaster.ts"');
  const gridIdx = manifest.indexOf('"src/app/forge/03_spectral_grid_and_archives.js"');
  assert.ok(tsIdx > 0 && gridIdx > tsIdx, 'TS-MOD-20 must load before 03_spectral_grid_and_archives.js');

  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/spectralGridRaster.ts'), 'utf8');
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/, 'runtime TS must have zero window.__* writes');

  const gridSrc = fs.readFileSync(path.join(ROOT, 'src/app/forge/03_spectral_grid_and_archives.js'), 'utf8');
  const lazyIdx = gridSrc.indexOf('/* xen-lazy:lab */');
  assert.ok(lazyIdx > 0, 'xen-lazy:lab marker must remain intact');
  const preLazy = gridSrc.slice(0, lazyIdx);
  assert.match(preLazy, /function hs\(/, 'hs must remain inline before xen-lazy:lab for standalone VM tests');
  assert.match(preLazy, /function Rt\(/, 'Rt must remain inline before xen-lazy:lab');

  const stampLibSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/spectralStampLibrary.ts'), 'utf8');
  for (const sym of [
    '__XenTs_spectralGridRaster.sampleBilinear2D',
    '__XenTs_spectralGridRaster.buildSpectralFeatureLayers',
  ]) {
    assert.ok(gridSrc.includes(sym), `03_spectral_grid_and_archives.js must delegate ${sym}`);
  }
  for (const sym of ['paintHarmonicSeriesStroke', 'enrichStampPreset']) {
    assert.ok(
      stampLibSrc.includes(sym),
      `spectralStampLibrary.ts must import and use TS-MOD-20 ${sym}`
    );
  }
});
