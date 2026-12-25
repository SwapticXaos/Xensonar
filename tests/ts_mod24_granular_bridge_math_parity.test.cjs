'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsModule() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/granularBridgeMath.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_granularBridgeMath;`)();
  assert.ok(mod, 'must export __XenTs_granularBridgeMath');
  return mod;
}

// Exact pre-TS-MOD-24 legacy JS reference implementations from src/runtime/instrument/11_recording_and_granular_controls.js
const LEGACY = (() => {
  const gG = (e, t, n) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t);
  const bG = (e) => gG(e, 0, 1);
  const Mse = (e) => (e === 'spectralforge-carrier-donor' ? 'spectralforge-carrier-donor' : 'direct-root-follow-audio');
  const Lse = (e) =>
    e === 'root-follow-audio' || e === 'spectralforge-donor' || e === 'spectralforge-render' || e === 'unknown'
      ? e
      : 'unknown';
  const Jr = (e) => {
    const t = Math.max(0, e.ordered);
    const n = Math.max(0, e.body);
    const r = Math.max(0, e.residual);
    const a = Math.max(0, e.transient);
    const o = Math.max(1e-4, t + n + r + a);
    return { ordered: t / o, body: n / o, residual: r / o, transient: a / o };
  };
  const Nse = (e) => {
    const t = Mse(e.route);
    const n = Lse(e.sourceRole);
    const r = bG(e.transientScore);
    const a = bG(e.brightnessScore);
    const o = bG(e.sustainScore);
    const i = bG(1 - r * 0.62 - a * 0.22 + o * 0.18);
    const s = bG(r * 0.72 + a * 0.28);
    const l = bG(t === 'spectralforge-carrier-donor' ? 0.72 + i * 0.22 - s * 0.08 : 0.48 + i * 0.32);
    const c = bG(
      t === 'spectralforge-carrier-donor' ? 0.38 + a * 0.22 + r * 0.18 + (1 - o) * 0.08 : 0.58 + s * 0.28
    );
    const d = t === 'spectralforge-carrier-donor' ? bG(i * 0.78 + l * 0.22) : i;
    const p = t === 'spectralforge-carrier-donor' ? bG(s * 0.72 + c * 0.18) : s;
    const f = p > 0.68 && d < 0.74;
    const u =
      t === 'spectralforge-carrier-donor'
        ? d > 0.72
          ? 'synthetic-smoothness'
          : f
            ? 'articulated-fragment'
            : 'coherent-body'
        : f
          ? r > 0.72
            ? 'transient-texture'
            : 'articulated-fragment'
          : d > 0.78
            ? 'synthetic-smoothness'
            : 'coherent-body';
    const h = Jr({
      ordered: 0.22 + d * 0.48 + o * 0.18,
      body: 0.34 + o * 0.42 + l * 0.16,
      residual: 0.16 + a * 0.38 + (1 - o) * 0.16,
      transient: 0.12 + r * 0.58 + p * 0.22,
    });
    const m = {
      carrierRespect: l,
      donorMaterialLoad: c,
      attackBias: bG(0.18 + r * 0.68 + a * 0.12),
      releaseBias: bG(0.2 + o * 0.58 + d * 0.22),
      brightnessBias: a,
      residualDust: bG(a * 0.55 + (1 - o) * 0.26 + c * 0.12),
      transientPulse: bG(r * 0.74 + p * 0.2),
      bodyContinuity: bG(o * 0.52 + d * 0.36 + l * 0.12),
      roleWeights: h,
    };
    const g = t === 'spectralforge-carrier-donor' ? 'SpectralForge Carrier/Donor' : 'Raw Audio Root Follow';
    const y =
      n === 'spectralforge-donor'
        ? 'Donor-Import'
        : n === 'spectralforge-render'
          ? 'rendered carrier body'
          : n === 'root-follow-audio'
            ? 'Root-Follow-Audio'
            : 'Audio-Material';
    const b =
      u === 'synthetic-smoothness'
        ? 'smooth body interpretation'
        : u === 'coherent-body'
          ? 'coherent body interpretation'
          : u === 'transient-texture'
            ? 'Transienten-Textur-Lesart'
            : 'artikulierte Fragment-Lesart';
    return {
      version: 1,
      route: t,
      sourceRole: n,
      fitKind: u,
      durationSec: Math.max(0, e.durationSec),
      rmsMean: Math.max(0, e.rmsMean),
      rmsVariance: Math.max(0, e.rmsVariance),
      transientScore: r,
      brightnessScore: a,
      sustainScore: o,
      smoothness: d,
      articulation: p,
      carrierReading: m,
      summary: `${g} · ${y}: ${b} · transients ${(r * 100).toFixed(0)}% · brightness ${(a * 100).toFixed(0)}% · sustain ${(o * 100).toFixed(0)}%`,
    };
  };
  const SG = (e, t, n = {}) => {
    const r = Math.max(1, Number.isFinite(t) ? t : 44100);
    const a = Math.max(0, Math.floor(Math.max(0, n.startSec ?? 0) * r));
    const o = n.durationSec && n.durationSec > 0 ? a + Math.floor(n.durationSec * r) : e.length;
    const i = Math.max(a + 1, Math.min(e.length, o));
    const s = Math.max(1, i - a);
    const l = Math.max(512, Math.min(2048, Math.floor(r * 0.046)));
    const c = Math.max(256, Math.floor(l / 2));
    const d = Math.min(1400, Math.max(1, Math.floor((s - l) / c)));
    let p = 0;
    let f = 0;
    let u = 0;
    let h = 0;
    let m = 0;
    let g = 0;
    let y = 0;
    for (let S = 0; S < d; S += 1) {
      const k = a + S * c;
      let C = 0;
      let M = 0;
      let L = 0;
      for (let D = 0; D < l && k + D < i; D += 1) {
        const A = Number(e[k + D] ?? 0);
        C += A * A;
        if (D > 0 && Math.sign(A) !== Math.sign(L) && Math.abs(A - L) > 5e-4) M += 1;
        L = A;
      }
      const N = Math.sqrt(C / l);
      f += N;
      u += N * N;
      if (N > 0.004) y += 1;
      const O = Math.max(0, N - p);
      if (O > 0.002) {
        h += O;
        m += 1;
      }
      g += M / l;
      p = N;
    }
    const b = Math.max(1, d);
    const w = f / b;
    const v = Math.max(0, u / b - w * w);
    const x = y / b;
    const P = bG((h / Math.max(1, m) / Math.max(0.006, w)) * 0.72 + (Math.sqrt(v) / Math.max(0.006, w)) * 0.18);
    const T = bG((g / b) * 22);
    const E = bG(x * 0.82 + (1 - P) * 0.18);
    const R = Math.max(0, s / r);
    return Nse({
      route: n.route,
      sourceRole: n.sourceRole,
      durationSec: R,
      rmsMean: w,
      rmsVariance: v,
      transientScore: P,
      brightnessScore: T,
      sustainScore: E,
    });
  };
  const Ose = (e, t = {}) => {
    const n = Math.max(1, Math.min(e.numberOfChannels, 2));
    const r = new Float32Array(e.length);
    for (let a = 0; a < n; a += 1) {
      const o = e.getChannelData(a);
      for (let i = 0; i < e.length; i += 1) r[i] += (o[i] ?? 0) / n;
    }
    return SG(r, e.sampleRate, { ...t, durationSec: t.durationSec ?? e.duration });
  };
  const _t = {
    windowMs: { min: 24, max: 120 },
    stepMs: { min: 8, max: 56 },
    leadMs: { min: 24, max: 132 },
    startLeadMs: { min: 8, max: 56 },
    microDensity: { min: 0.55, max: 1.85 },
    sourceSpread: { min: 0.58, max: 1.55 },
    jitter: { min: 0, max: 1.2 },
    maxGrainsPerWindow: { min: 6, max: 48 },
  };
  const Bse = {
    safe: { powerMode: 'safe', windowMs: 100, stepMs: 24, leadMs: 58, startLeadMs: 18, microDensity: 0.72, sourceSpread: 0.72, jitter: 0.06, maxGrainsPerWindow: 10 },
    balanced: { powerMode: 'balanced', windowMs: 104, stepMs: 18, leadMs: 64, startLeadMs: 18, microDensity: 0.92, sourceSpread: 0.86, jitter: 0.14, maxGrainsPerWindow: 18 },
    rich: { powerMode: 'rich', windowMs: 110, stepMs: 12, leadMs: 72, startLeadMs: 22, microDensity: 1.16, sourceSpread: 1.02, jitter: 0.24, maxGrainsPerWindow: 28 },
    edge: { powerMode: 'edge', windowMs: 120, stepMs: 8, leadMs: 84, startLeadMs: 24, microDensity: 1.28, sourceSpread: 1.18, jitter: 0.48, maxGrainsPerWindow: 34 },
    custom: { powerMode: 'custom', windowMs: 68, stepMs: 32, leadMs: 64, startLeadMs: 18, microDensity: 0.92, sourceSpread: 0.86, jitter: 0.14, maxGrainsPerWindow: 18 },
  };
  const Pse = {
    smooth: { preset: 'smooth', powerMode: 'safe', windowMs: 120, stepMs: 20, leadMs: 131, startLeadMs: 18, qualityMode: 'base', microDensity: 1.1, sourceSpread: 0.9, jitter: 0.02, maxGrainsPerWindow: 24 },
    flowing: { preset: 'flowing', powerMode: 'balanced', windowMs: 110, stepMs: 14, leadMs: 131, startLeadMs: 18, qualityMode: 'fragment', microDensity: 1.4, sourceSpread: 1.2, jitter: 0.3, maxGrainsPerWindow: 30 },
    grainy: { preset: 'grainy', powerMode: 'rich', windowMs: 48, stepMs: 24, leadMs: 68, startLeadMs: 22, qualityMode: 'fragment', microDensity: 1.18, sourceSpread: 1.12, jitter: 0.48, maxGrainsPerWindow: 30 },
  };
  const jv = (e, t, n, r) => Math.max(t, Math.min(n, typeof e === 'number' && Number.isFinite(e) ? e : r));
  const Fw = (e, t = 'flowing') => {
    const n = Pse[t];
    return {
      preset: e?.preset === 'smooth' || e?.preset === 'flowing' || e?.preset === 'grainy' || e?.preset === 'custom' ? e.preset : n.preset,
      powerMode: e?.powerMode === 'safe' || e?.powerMode === 'balanced' || e?.powerMode === 'rich' || e?.powerMode === 'edge' || e?.powerMode === 'custom' ? e.powerMode : n.powerMode,
      windowMs: jv(e?.windowMs, _t.windowMs.min, _t.windowMs.max, n.windowMs),
      stepMs: jv(e?.stepMs, _t.stepMs.min, _t.stepMs.max, n.stepMs),
      leadMs: jv(e?.leadMs, _t.leadMs.min, _t.leadMs.max, n.leadMs),
      startLeadMs: jv(e?.startLeadMs, _t.startLeadMs.min, _t.startLeadMs.max, n.startLeadMs),
      qualityMode: e?.qualityMode === 'fragment' ? 'fragment' : e?.qualityMode === 'base' ? 'base' : n.qualityMode,
      microDensity: jv(e?.microDensity, _t.microDensity.min, _t.microDensity.max, n.microDensity),
      sourceSpread: jv(e?.sourceSpread, _t.sourceSpread.min, _t.sourceSpread.max, n.sourceSpread),
      jitter: jv(e?.jitter, _t.jitter.min, _t.jitter.max, n.jitter),
      maxGrainsPerWindow: Math.round(jv(e?.maxGrainsPerWindow, _t.maxGrainsPerWindow.min, _t.maxGrainsPerWindow.max, n.maxGrainsPerWindow)),
    };
  };
  const pT = (e, t, n = 'flowing') => {
    const r = Fw(e, n);
    return Fw({ ...r, ...Bse[t], powerMode: t, preset: 'custom', qualityMode: r.qualityMode }, n);
  };
  const P4 = (e) => Math.max(1, e.windowMs / Math.max(1, e.stepMs)) * Math.max(0.1, e.microDensity);
  const vG = (e) => P4(e) * (e.qualityMode === 'fragment' ? 1.35 : 1) * (0.82 + e.sourceSpread * 0.18) * Math.max(0.5, e.maxGrainsPerWindow / 32);
  const jse = (e) => {
    const t = vG(e);
    return `${t < 1.35 ? 'direkt' : t < 2.4 ? 'live' : t < 3.6 ? 'koerper' : 'kante'} · ${t.toFixed(2)}`;
  };
  const AG = (e, t, n = 0.62) => {
    const r = Math.max(0, Math.min(1, n));
    const a = (o, i) => o + (i - o) * r;
    return Fw(
      {
        preset: 'custom',
        powerMode: 'custom',
        qualityMode: r >= 0.5 ? t.qualityMode : e.qualityMode,
        windowMs: Math.round(a(e.windowMs, t.windowMs)),
        stepMs: Math.round(a(e.stepMs, t.stepMs)),
        leadMs: Math.round(a(e.leadMs, t.leadMs)),
        startLeadMs: Math.round(a(e.startLeadMs, t.startLeadMs)),
        microDensity: Number(a(e.microDensity, t.microDensity).toFixed(2)),
        sourceSpread: Number(a(e.sourceSpread, t.sourceSpread).toFixed(2)),
        jitter: Number(a(e.jitter, t.jitter).toFixed(3)),
        maxGrainsPerWindow: Math.round(a(e.maxGrainsPerWindow, t.maxGrainsPerWindow)),
      },
      t.qualityMode === 'fragment' ? 'grainy' : 'flowing'
    );
  };
  const xG = (e) => {
    const t = e.windowMs / 70;
    const n = e.stepMs / 32;
    const r = e.qualityMode === 'base' ? Math.max(0, (e.windowMs - 64) / 56) + Math.max(0, (0.82 - e.sourceSpread) * 0.42) : 0;
    const a = Math.max(1, Math.round(e.maxGrainsPerWindow));
    const o = e.preset === 'smooth' || (e.qualityMode === 'base' && e.jitter < 0.04) ? 320 : e.qualityMode === 'fragment' ? 480 : 400;
    const i = Math.max(5, Math.round((o * Math.max(8, e.stepMs)) / 1000));
    return {
      grainWindowScale: Math.max(0.72, Math.min(1.48, 0.9 + (t - 1) * 0.28 + r * 0.1)),
      grainSpacingScale: Math.max(0.52, Math.min(2.2, n / Math.max(0.7, e.microDensity))),
      jitterScale: Math.max(0, e.jitter),
      sourceDurationScale: Math.max(0.5, Math.min(1.85, e.sourceSpread)),
      maxGrains: Math.max(1, Math.min(a, i)),
      microCutSafety: e.qualityMode === 'fragment',
      microCutSearchRadiusMs: e.qualityMode === 'fragment' ? Math.max(3, Math.min(6.5, 6.2 - e.jitter * 1.2)) : Math.max(4.5, Math.min(9.5, 6.8 + Math.max(0, e.windowMs - 64) * 0.026 - e.jitter * 0.65)),
      sourceStartGuardMs: e.qualityMode === 'fragment' ? Math.max(0.8, Math.min(2.2, 1.7 - e.jitter * 0.35)) : Math.max(1, Math.min(3.2, 1.9 + Math.max(0, e.windowMs - 64) * 0.018 - e.jitter * 0.45)),
      grainTimeDitherMs: e.qualityMode === 'fragment' ? Math.max(0.55, Math.min(1.8, 0.85 + e.jitter * 0.55)) : Math.max(0.35, Math.min(1.25, e.preset === 'smooth' ? 0.62 : 0.48 + e.jitter * 0.38)),
      grainSourceDitherMs: e.qualityMode === 'fragment' ? Math.max(1.2, Math.min(4.2, 2 + e.jitter * 1.05)) : Math.max(0.9, Math.min(3.2, e.preset === 'smooth' ? 1.55 : 1.25 + e.jitter * 0.72)),
    };
  };
  const MG = (e) => {
    const t = e.smoothness;
    const n = e.articulation;
    const r = e.brightnessScore;
    const a = e.sustainScore;
    const o = e.fitKind === 'synthetic-smoothness';
    const i = e.fitKind === 'transient-texture' || (e.fitKind === 'articulated-fragment' && t < 0.72);
    const s = e.route === 'spectralforge-carrier-donor';
    const l = Math.max(0, Math.min(1, t * 0.62 + a * 0.26 + (s ? e.carrierReading.carrierRespect * 0.12 : 0.06)));
    return Fw(
      {
        preset: 'custom',
        powerMode: o || l > 0.78 ? 'edge' : t > 0.68 || n > 0.74 ? 'rich' : 'balanced',
        qualityMode: i ? 'fragment' : 'base',
        windowMs: Math.round(o ? 84 + l * 18 - n * 5 : s ? 58 + t * 34 - n * 6 : 48 + t * 38 - n * 8),
        stepMs: Math.round(o ? 24 - l * 4 + n * 2 : s ? 24 - t * 5 + n * 4 : 26 - t * 7 + n * 5),
        leadMs: Math.round(82 + l * 36 + n * 6),
        startLeadMs: Math.round(24 + l * 14 + n * 3),
        microDensity: Number((1.08 + l * 0.42 + n * 0.08).toFixed(2)),
        sourceSpread: Number((o ? 0.64 + n * 0.22 + r * 0.08 : s ? 0.68 + n * 0.38 + r * 0.11 : 0.72 + n * 0.54 + r * 0.15).toFixed(2)),
        jitter: Number((o ? 0.006 + n * 0.12 + r * 0.025 : s ? 0.014 + n * 0.3 + r * 0.045 : 0.03 + n * 0.5 + r * 0.075).toFixed(3)),
        maxGrainsPerWindow: Math.round(12 + l * 12 + n * 4),
      },
      i ? 'grainy' : 'flowing'
    );
  };
  const Tw = (e) => {
    const t = typeof e === 'number' ? e : typeof e === 'string' ? Number.parseFloat(e.replace(',', '.')) : Number.NaN;
    return Number.isFinite(t) && t > 0 ? Math.max(1, t) : null;
  };
  return { gG, bG, Mse, Lse, Jr, Nse, SG, Ose, Fw, pT, P4, vG, jse, AG, xG, MG, Tw };
})();

function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const TS = loadTsModule();
const rand = makePrng(0x24beef01);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

console.log('TS-MOD-24 Granular Bridge Math & Tonal Anchor Differential Parity Suite');

test('500 randomized cases: material profile derivation, role weights & recommended settings', () => {
  const routes = ['direct-root-follow-audio', 'spectralforge-carrier-donor', 'other', undefined];
  const roles = ['root-follow-audio', 'spectralforge-donor', 'spectralforge-render', 'unknown', 'bogus'];
  for (let i = 0; i < 500; i++) {
    const input = {
      route: routes[i % routes.length],
      sourceRole: roles[i % roles.length],
      durationSec: rand() * 30 - 1,
      rmsMean: rand() * 0.8 - 0.05,
      rmsVariance: rand() * 0.2 - 0.02,
      transientScore: i % 23 === 0 ? NaN : rand() * 1.4 - 0.2,
      brightnessScore: rand() * 1.4 - 0.2,
      sustainScore: rand() * 1.4 - 0.2,
    };
    const pTs = TS.buildMaterialProfile(input);
    const pLg = LEGACY.Nse(input);
    assert.deepEqual(pTs, pLg);
    assert.deepEqual(TS.deriveRecommendedSettings(pTs), LEGACY.MG(pLg));
  }
});

test('500 randomized cases: granular settings sanitize, power modes, load index, blend & worklet tuning', () => {
  const presets = ['smooth', 'flowing', 'grainy', 'custom', 'bad', undefined];
  const powerModes = ['safe', 'balanced', 'rich', 'edge', 'custom'];
  const fallbacks = ['smooth', 'flowing', 'grainy'];
  for (let i = 0; i < 500; i++) {
    const raw = {
      preset: presets[i % presets.length],
      powerMode: i % 11 === 0 ? 'invalid' : powerModes[i % powerModes.length],
      windowMs: i % 13 === 0 ? NaN : rand() * 200,
      stepMs: rand() * 80,
      leadMs: rand() * 200,
      startLeadMs: rand() * 80,
      qualityMode: i % 3 === 0 ? 'fragment' : i % 3 === 1 ? 'base' : 'weird',
      microDensity: rand() * 2.5,
      sourceSpread: rand() * 2.2,
      jitter: rand() * 1.8 - 0.2,
      maxGrainsPerWindow: rand() * 70,
    };
    const fb = fallbacks[i % fallbacks.length];
    const sTs = TS.sanitizeGranularSettings(raw, fb);
    const sLg = LEGACY.Fw(raw, fb);
    assert.deepEqual(sTs, sLg);

    const pm = powerModes[(i + 2) % powerModes.length];
    assert.deepEqual(TS.applyGranularPowerMode(raw, pm, fb), LEGACY.pT(raw, pm, fb));
    assert.equal(TS.computeGranularOverlap(sTs), LEGACY.P4(sLg));
    assert.equal(TS.computeGranularLoadIndex(sTs), LEGACY.vG(sLg));
    assert.equal(TS.formatGranularLoadLabel(sTs), LEGACY.jse(sLg));
    assert.deepEqual(TS.buildGranularWorkletTuning(sTs), LEGACY.xG(sLg));

    const b = TS.cloneGranularPreset(fallbacks[(i + 1) % fallbacks.length]);
    const amt = rand() * 1.4 - 0.2;
    assert.deepEqual(TS.blendGranularSettings(sTs, b, amt), LEGACY.AG(sLg, b, amt));
  }
});

test('Mono PCM & stereo AudioBuffer analysis, JSON bridge roundtrip, tonal anchor & upload payload', () => {
  const sr = 24000;
  const len = 8192;
  const left = new Float32Array(len);
  const right = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const env = i % 1024 < 64 ? 0.9 : 0.12;
    left[i] = Math.sin((2 * Math.PI * 330 * i) / sr) * env;
    right[i] = Math.cos((2 * Math.PI * 880 * i) / sr) * env * 0.7;
  }
  const fakeBuffer = {
    numberOfChannels: 2,
    length: len,
    sampleRate: sr,
    duration: len / sr,
    getChannelData(ch) {
      return ch === 0 ? left : right;
    },
  };

  assert.deepEqual(
    TS.analyzeMonoPcm(left, sr, { route: 'spectralforge-carrier-donor', sourceRole: 'spectralforge-render' }),
    LEGACY.SG(left, sr, { route: 'spectralforge-carrier-donor', sourceRole: 'spectralforge-render' })
  );
  assert.deepEqual(
    TS.analyzeAudioBuffer(fakeBuffer, { route: 'direct-root-follow-audio', sourceRole: 'root-follow-audio' }),
    LEGACY.Ose(fakeBuffer, { route: 'direct-root-follow-audio', sourceRole: 'root-follow-audio' })
  );

  const payload = TS.analyzeAudioBufferPayload(fakeBuffer, { route: 'spectralforge-carrier-donor' });
  const roundtrip = TS.parseBridgeProfileJson(JSON.stringify(payload));
  assert.ok(roundtrip);
  assert.equal(roundtrip.fitRoute, 'spectralforge-carrier-donor');
  assert.equal(TS.parseBridgeProfileJson('not-json'), null);
  assert.equal(TS.parseBridgeProfileJson('   '), null);
  assert.ok(TS.formatBridgeProfileSummary(payload).includes('Carrier/Donor:'));
  assert.equal(TS.formatBridgeProfileSummary(null), '');

  const anchorInputs = [440, '432,5', 0.25, 0, -10, 'abc', null, undefined, '1760.25'];
  for (const raw of anchorInputs) {
    assert.equal(TS.parseTonalAnchorHz(raw), LEGACY.Tw(raw));
  }
  assert.deepEqual(TS.resolveTonalAnchor(null), { mode: 'flexible' });
  assert.deepEqual(TS.resolveTonalAnchor('220,5'), { mode: 'fixed-hz', rootHz: 220.5 });
  assert.equal(TS.formatTonalAnchorBadge({ mode: 'flexible' }), 'flexibel');
  assert.equal(TS.formatTonalAnchorBadge({ mode: 'fixed-hz', rootHz: 440 }), '440.0 Hz');
  assert.deepEqual(TS.createAudioCutUploadPayload('cut-upload', 'f.wav', 'drop', 12345), {
    eventType: 'cut-upload',
    detail: { file: 'f.wav', source: 'drop', requestedAt: 12345 },
  });
});

test('Manifest ordering, zero window.__* writes in TS, lazy markers & consumer wiring', () => {
  const manifestText = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const idxTs = manifestText.indexOf('"src/ts/runtime/granularBridgeMath.ts"');
  const idxJs = manifestText.indexOf('"src/runtime/instrument/11_recording_and_granular_controls.js"');
  assert.ok(idxTs > 0 && idxJs > idxTs, 'granularBridgeMath.ts must precede 11_recording_and_granular_controls.js');

  const compiled = compileOne(path.join(ROOT, 'src/ts/runtime/granularBridgeMath.ts'));
  assert.doesNotMatch(compiled, /window\.__/, 'TS runtime module must never write window.__* globals');

  const consumer = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/11_recording_and_granular_controls.js'), 'utf8');
  assert.ok(consumer.includes('__XenTs_granularBridgeMath.sanitizeGranularSettings'));
  assert.ok(consumer.includes('buildGranularWorkletTuning'));
  const lazyMarkers = consumer.match(/\/\*\s*xen-lazy:lab\s*\*\//g) || [];
  assert.equal(lazyMarkers.length, 2, 'must preserve both /* xen-lazy:lab */ markers');
});

console.log(`ALL ${passed} TS-MOD-24 parity & wiring tests passed.`);
