'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod17() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/harmonicXploreLens.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_harmonicXploreLens;`)();
  assert.ok(mod, 'must export __XenTs_harmonicXploreLens');
  return mod;
}

// Exact pre-TS-MOD-17 legacy baseline from src/app/forge/04_profiles_and_body_models.js
function createLegacyBaseline() {
  function Ti(e) {
    if (e === null || typeof e !== 'object') return JSON.stringify(e);
    if (Array.isArray(e)) return `[${e.map(Ti).join(',')}]`;
    return `{${Object.keys(e)
      .sort()
      .map((n) => `${JSON.stringify(n)}:${Ti(e[n])}`)
      .join(',')}}`;
  }
  function da(e) {
    let t = 0;
    for (let n = 0; n < e.length; n += 1) t = (t * 31 + e.charCodeAt(n)) >>> 0;
    return t.toString(36);
  }
  const _n = (e) => Math.round(e * 1e3) / 1e3;
  const cu = (e, t, n) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t);
  const JBe = (e) => {
    if (!Number.isFinite(e) || e < 2) return false;
    for (let t = 2; t <= Math.sqrt(e); t += 1) if (e % t === 0) return false;
    return true;
  };
  const ZBe = (e) => {
    const t = [];
    let n = 2;
    while (t.length < e) {
      if (JBe(n)) t.push(n);
      n += 1;
    }
    return t;
  };
  const eDe = (e) => {
    if (e <= 0) return [];
    if (e === 1) return [1];
    const t = [1, 2];
    while (t.length < e) t.push(t[t.length - 1] + t[t.length - 2]);
    return t;
  };
  const ZQ = (e, t, n = 'phaseFull') => {
    const r = Math.max(1, Math.min(32, Math.floor(e || 1)));
    let a;
    switch (t) {
      case 'singular':
        a = [1];
        break;
      case 'octave':
        a = Array.from({ length: r }, (_, i) => 2 ** i);
        break;
      case 'numOdd':
        a = Array.from({ length: r }, (_, i) => 2 * i + 1);
        break;
      case 'numEven':
        a = Array.from({ length: r }, (_, i) => 2 * (i + 1));
        break;
      case 'numPrime':
        a = ZBe(r);
        break;
      case 'numFibo':
        a = eDe(r);
        break;
      case 'upper':
        a = Array.from({ length: r }, (_, i) => i + 2);
        break;
      case 'lower':
        a = Array.from({ length: r }, (_, i) => 1 / (i + 2));
        break;
      case 'under':
        a = Array.from({ length: r }, (_, i) => 1 / (i + 1));
        break;
      case 'inharmonic':
        a = Array.from({ length: r }, (_, i) => Math.pow(i + 1, 1.41421356237));
        break;
      case 'natural':
      default:
        a = Array.from({ length: r }, (_, i) => i + 1);
        break;
    }
    return n === 'phaseDown' ? a.map((o) => -Math.abs(o)) : a.map((o) => Math.abs(o));
  };
  const SB = [
    { id: 'harmonic-xplore-natural-ribbon', label: 'Natur', seriesType: 'natural', phase: 'phaseUp', count: 8, carrierReading: 'overtone-ribbon' },
    { id: 'harmonic-xplore-prime-spine', label: 'Prim', seriesType: 'numPrime', phase: 'phaseUp', count: 8, carrierReading: 'prime-skeleton' },
    { id: 'harmonic-xplore-resonator-body', label: 'Resonator', seriesType: 'numOdd', phase: 'phaseUp', count: 10, carrierReading: 'prime-skeleton' },
    { id: 'harmonic-xplore-scatter-body', label: 'Scatter', seriesType: 'numPrime', phase: 'phaseUp', count: 10, carrierReading: 'prime-skeleton' },
    { id: 'harmonic-xplore-metallic-inharmonic', label: 'Metallic', seriesType: 'inharmonic', phase: 'phaseUp', count: 12, carrierReading: 'fibonacci-shell' },
    { id: 'harmonic-xplore-fibonacci-shell', label: 'Fibonacci', seriesType: 'numFibo', phase: 'phaseUp', count: 8, carrierReading: 'fibonacci-shell' },
    { id: 'harmonic-xplore-undertone-mirror', label: 'Undertone', seriesType: 'under', phase: 'phaseFull', count: 8, carrierReading: 'undertone-mirror' },
    { id: 'harmonic-xplore-gerade-halo', label: 'Straight', seriesType: 'numEven', phase: 'phaseUp', count: 9, carrierReading: 'overtone-ribbon' },
    { id: 'harmonic-xplore-oktave-turm', label: 'Octave', seriesType: 'octave', phase: 'phaseUp', count: 7, carrierReading: 'overtone-ribbon' },
    { id: 'harmonic-xplore-chorus-raum', label: 'Choir', seriesType: 'natural', phase: 'phaseUp', count: 10, carrierReading: 'overtone-ribbon' },
    { id: 'harmonic-xplore-upper-krone', label: 'Crown', seriesType: 'upper', phase: 'phaseUp', count: 9, carrierReading: 'prime-skeleton' },
    { id: 'harmonic-xplore-tief-spiegel', label: 'Tief', seriesType: 'lower', phase: 'phaseUp', count: 6, carrierReading: 'undertone-mirror' },
  ];
  const tDe = new Map(SB.map((e) => [e.id, e]));
  const rDe = new Set(SB.map((e) => e.id));
  const mc = (e) => (typeof e === 'string' ? (tDe.get(e) ?? null) : null);
  const vB = (e) => typeof e === 'string' && rDe.has(e);
  const nDe = {
    version: 'carrier-integral-harmonic-xplore-v1',
    profileId: 'harmonic-xplore-natural-ribbon',
    seriesType: 'natural',
    phase: 'phaseUp',
    count: 8,
    rolloff: 0.82,
    registerFold: 'balanced',
    detailDensity: 0.62,
    detailMode: 'balanced',
    updatedAt: null,
    source: 'default',
  };
  const wR = () => ({ ...nDe });
  const aDe = (e, t) => (e === 'compact' || e === 'balanced' || e === 'open' ? e : t);
  const oDe = (e, t) => (e === 'balanced' || e === 'dense' ? e : e === 'stamp-dense' ? 'dense' : t);
  const iDe = (e, t) => (e === 'phaseFull' || e === 'phaseUp' || e === 'phaseDown' ? e : t);
  const sDe = (e, t) =>
    [
      'singular', 'natural', 'octave', 'numOdd', 'numEven',
      'numPrime', 'numFibo', 'upper', 'lower', 'under', 'inharmonic',
    ].includes(e)
      ? e
      : t;
  const eU = (e) => {
    const t = mc(e);
    if (!t) return null;
    const n = ZQ(t.count, t.seriesType, t.phase).map((a) => _n(a));
    const r = da(Ti({ id: t.id, series: n }));
    return `${t.carrierReading} · ${t.seriesType}/${t.phase} · ${n.join(' : ')} · ${r}`;
  };
  const oi = (e, t) => {
    const n = t ?? wR(),
      r = vB(e?.profileId) ? e.profileId : n.profileId,
      a = mc(r) ?? mc(n.profileId),
      o = sDe(e?.seriesType, a?.seriesType ?? n.seriesType),
      i = iDe(e?.phase, a?.phase ?? n.phase);
    return {
      version: 'carrier-integral-harmonic-xplore-v1',
      profileId: a?.id ?? n.profileId,
      seriesType: o,
      phase: i,
      count: Math.max(1, Math.min(32, Math.round(Number(e?.count ?? n.count ?? a?.count ?? 8)))),
      rolloff: cu(Number(e?.rolloff ?? n.rolloff ?? 0.82), 0.35, 2.25),
      registerFold: aDe(e?.registerFold, n.registerFold ?? 'balanced'),
      detailDensity: cu(Number(e?.detailDensity ?? n.detailDensity ?? 0.62), 0.2, 1),
      detailMode: oDe(e?.detailMode, n.detailMode ?? 'balanced'),
      updatedAt: typeof e?.updatedAt === 'number' ? e.updatedAt : n.updatedAt,
      source: e?.source ?? n.source ?? 'default',
    };
  };
  const lDe = (e) => (e === 'compact' ? { min: 0.25, max: 6 } : e === 'open' ? { min: 0.125, max: 16 } : { min: 0.125, max: 12 });
  const cDe = (e, t) => {
    const { min: n, max: r } = lDe(t),
      a = e < 0 ? Math.PI : 0;
    let o = Math.abs(Number.isFinite(e) && e !== 0 ? e : 1),
      i = 0;
    while (o > r) { o /= 2; i += 1; }
    while (o < n) { o *= 2; i -= 1; }
    return { rawRatio: e, renderRatio: o, foldOctaves: i, phaseOffset: a };
  };
  const uDe = (e) => {
    const t = Math.max(0.001, e.sine + e.triangle + e.sawtooth + e.square);
    return { sine: e.sine / t, triangle: e.triangle / t, sawtooth: e.sawtooth / t, square: e.square / t };
  };
  const dDe = (e) => {
    const t = [['sine', e.sine], ['triangle', e.triangle], ['sawtooth', e.sawtooth], ['square', e.square]];
    t.sort((n, r) => r[1] - n[1]);
    return t[0]?.[0] ?? 'sine';
  };
  const RR = (e, t) => {
    const n = oi(e.harmonicXplore),
      r = ZQ(n.count, n.seriesType, n.phase),
      a = cu(n.detailMode === 'dense' ? Math.max(n.detailDensity, 0.86) : n.detailDensity, 0.2, 1),
      o = uDe(t),
      i = dDe(o),
      s = r.map((g) => cDe(g, n.registerFold)),
      l = cu(n.rolloff, 0.35, 2.25),
      c = s.map((g, y) => (1 / Math.pow(y + 1, l)) * (g.renderRatio < 1 ? 1.18 : 1) * (g.renderRatio > 10 ? 0.88 : 1)),
      d = Math.max(0.001, c.reduce((g, y) => g + y, 0)),
      p = t.outputGain * (0.78 + t.overtone * 0.18) * (1 + t.drive * 0.2),
      f = s.map((g, y) => ({
        index: y,
        rawRatio: _n(g.rawRatio),
        renderRatio: _n(g.renderRatio),
        foldOctaves: g.foldOctaves,
        gain: cu((c[y] / d) * p, 0.002, 0.36),
        phaseOffset: g.phaseOffset,
        detune: cu((n.phase === 'phaseDown' ? -1 : 1) * t.detuneCents * (y / Math.max(1, s.length - 1)) * 0.62, -120, 120),
        waveMix: o,
        dominantType: i,
      })),
      b = {
        version: 'carrier-integral-harmonic-xplore-render-config-v1',
        timbrePresetId: e.synthLab.presetId,
        params: t,
        harmonicXplore: n,
        partials: f.map((g) => ({
          rawRatio: g.rawRatio,
          renderRatio: g.renderRatio,
          gain: _n(g.gain),
          detune: _n(g.detune),
          waveMix: g.waveMix,
          dominantType: g.dominantType,
        })),
      };
    return {
      version: 'carrier-integral-harmonic-xplore-render-config-v1',
      configHash: da(Ti(b)),
      timbrePresetId: e.synthLab.presetId,
      harmonicProfileId: n.profileId,
      seriesType: n.seriesType,
      phase: n.phase,
      count: n.count,
      rolloff: n.rolloff,
      registerFold: n.registerFold,
      detailDensity: a,
      detailMode: n.detailMode,
      rawSeries: r.map((g) => _n(g)),
      renderSeries: f.map((g) => g.renderRatio),
      partials: f,
      estimatedVoiceCost: Math.max(1, Math.round((e.carrierVoiceCount ?? 6) * f.length)),
    };
  };
  const mDe = [['sine', 'sine', 1, 0], ['triangle', 'triangle', 0.96, -1.5], ['sawtooth', 'sawtooth', 0.82, 2], ['square', 'square', 0.78, -2.25]];
  const pDe = (e) => {
    const t = mDe
      .map(([r, a, o, i]) => {
        const s = cu(e.waveMix[a], 0, 1);
        return { type: r, amount: s, oscillator: { type: r, gain: e.gain * s * o, freqMul: e.renderRatio, detune: e.detune + i * s } };
      })
      .filter((r) => r.amount > 1e-4 && r.oscillator.gain > 8e-4);
    if (t.length === 0) return [{ type: e.dominantType, gain: e.gain, freqMul: e.renderRatio, detune: e.detune }];
    const n = Math.max(0.001, t.reduce((r, a) => r + a.oscillator.gain, 0));
    return t.map((r) => ({ ...r.oscillator, gain: r.oscillator.gain * (e.gain / n) }));
  };
  const nU = (e, t = 32) => {
    const n = Math.max(1, Math.min(32, Math.round(t))),
      r = e.map((o) => pDe(o).sort((i, s) => cu(s.gain, 0, 1) - cu(i.gain, 0, 1))),
      a = [];
    for (const o of r) { const i = o[0]; if (i) { a.push(i); if (a.length >= n) return a; } }
    for (let o = 1; a.length < n; o += 1) {
      let i = false;
      for (const s of r) { const l = s[o]; if (l) { a.push(l); i = true; if (a.length >= n) return a; } }
      if (!i) break;
    }
    return a;
  };
  const rU = (e) => {
    const t = oi(e), n = mc(t.profileId), r = t.detailMode === 'dense' ? 'dense' : `Details ${_n(t.detailDensity)}`;
    return `${n?.label ?? t.seriesType} · ${t.count} Harmonics · ${t.registerFold} · ${r} · Roll-off ${_n(t.rolloff)}`;
  };
  return { SB, ZQ, eU, oi, RR, nU, rU };
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('TS-MOD-17 harmonicXploreLens 500-case randomized differential parity across series, render config, oscillator bank, and descriptors', () => {
  const tsMod = loadTsMod17();
  const legacy = createLegacyBaseline();
  const rnd = makeRng(0x17a40123);
  const pick = (lo, hi) => lo + (hi - lo) * rnd();
  const choose = (arr) => arr[Math.floor(rnd() * arr.length)];

  assert.equal(tsMod.HARMONIC_XPLORE_PROFILES.length, 12);
  for (const profile of legacy.SB) {
    assert.equal(tsMod.isHarmonicXploreProfileId(profile.id), true);
    assert.equal(tsMod.buildHarmonicXploreDescriptor(profile.id), legacy.eU(profile.id));
  }
  assert.equal(tsMod.isHarmonicXploreProfileId('missing-id'), false);
  assert.equal(tsMod.buildHarmonicXploreDescriptor('missing-id'), null);

  // Legacy migration & patch checks
  const migrated = tsMod.migrateLegacyHarmonicXploreSelection({ presetId: 'harmonic-xplore-prime-spine' });
  assert.equal(migrated.profileId, 'harmonic-xplore-prime-spine');
  assert.equal(migrated.seriesType, 'numPrime');
  assert.equal(migrated.source, 'legacy-migration');
  const patched = tsMod.patchHarmonicXploreSelection(migrated, { count: 14, detailMode: 'stamp-dense' }, 123456);
  assert.equal(patched.count, 14);
  assert.equal(patched.detailMode, 'dense');
  assert.equal(patched.updatedAt, 123456);

  const seriesTypes = [
    'singular', 'natural', 'octave', 'numOdd', 'numEven',
    'numPrime', 'numFibo', 'upper', 'lower', 'under', 'inharmonic', 'unknown',
  ];
  const phases = ['phaseFull', 'phaseUp', 'phaseDown', 'bad'];
  const folds = ['compact', 'balanced', 'open', 'bad'];
  const modes = ['balanced', 'dense', 'stamp-dense', 'bad'];

  for (let i = 0; i < 500; i++) {
    const count = Math.floor(pick(-2, 40));
    const st = choose(seriesTypes);
    const ph = choose(phases);
    assert.deepEqual(tsMod.buildHarmonicXploreSeries(count, st, ph), legacy.ZQ(count, st, ph), `ZQ failed at ${i}`);

    const profile = choose(legacy.SB);
    const hxInput = {
      profileId: i % 9 === 0 ? 'nonexistent' : profile.id,
      seriesType: i % 5 === 0 ? undefined : st,
      phase: i % 7 === 0 ? undefined : ph,
      count: i % 11 === 0 ? undefined : count,
      rolloff: i % 13 === 0 ? Number.NaN : pick(-0.5, 3.0),
      registerFold: choose(folds),
      detailDensity: i % 17 === 0 ? Number.NaN : pick(-0.2, 1.5),
      detailMode: choose(modes),
    };
    assert.deepEqual(tsMod.sanitizeHarmonicXploreSelection(hxInput), legacy.oi(hxInput), `oi failed at ${i}`);
    assert.equal(tsMod.formatHarmonicXploreSummary(hxInput), legacy.rU(hxInput), `rU failed at ${i}`);

    const synthParams = {
      sine: i % 23 === 0 ? 0 : pick(0, 1),
      triangle: i % 23 === 0 ? 0 : pick(0, 1),
      sawtooth: i % 23 === 0 ? 0 : pick(0, 1),
      square: i % 23 === 0 ? 0 : pick(0, 1),
      outputGain: pick(0.1, 1.0),
      overtone: pick(0, 1),
      drive: pick(0, 1),
      detuneCents: pick(-48, 48),
    };
    const renderArgs = {
      synthLab: { presetId: `preset-${i % 7}` },
      harmonicXplore: hxInput,
      carrierVoiceCount: i % 6 === 0 ? undefined : Math.floor(pick(1, 16)),
    };
    const actualCfg = tsMod.buildHarmonicXploreRenderConfig(renderArgs, synthParams);
    const expectedCfg = legacy.RR(renderArgs, synthParams);
    assert.deepEqual(actualCfg, expectedCfg, `RR failed at ${i}`);

    const maxOsc = Math.floor(pick(1, 40));
    assert.deepEqual(
      tsMod.buildHarmonicXploreWaveOscillatorBank(actualCfg.partials, maxOsc),
      legacy.nU(expectedCfg.partials, maxOsc),
      `nU failed at ${i}`
    );
  }
});

test('TS-MOD-17 source-manifest and consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/runtime/harmonicXploreLens.ts"');
  const consumerIdx = manifest.indexOf('"src/app/forge/04_profiles_and_body_models.js"');
  assert.ok(tsIdx > 0 && consumerIdx > tsIdx, 'harmonicXploreLens.ts must load BEFORE 04_profiles_and_body_models.js');

  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/harmonicXploreLens.ts'), 'utf8');
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/, 'runtime TS must have zero window.__* writes');

  const consumerSrc = fs.readFileSync(path.join(ROOT, 'src/app/forge/04_profiles_and_body_models.js'), 'utf8');
  assert.match(consumerSrc, /__XenTs_harmonicXploreLens\.HARMONIC_XPLORE_PROFILES/);
  assert.match(consumerSrc, /__XenTs_harmonicXploreLens\.buildHarmonicXploreRenderConfig/);
  assert.match(consumerSrc, /__XenTs_harmonicXploreLens\.buildHarmonicXploreWaveOscillatorBank/);
});
