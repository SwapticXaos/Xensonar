'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod15(perfOverride) {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/waveStarterGradientShape.ts'));
  const loader = new Function(
    'performance',
    `${code}\nreturn __XenTs_waveStarterGradientShape;`
  );
  const mod = loader(perfOverride);
  assert.ok(mod, 'must export __XenTs_waveStarterGradientShape');
  return mod;
}

// Exact pre-TS-MOD-15 legacy baseline from src/audio/05_live_voice_runtime.js
function createLegacyBaseline() {
  const Me = (e, t, n) => Math.min(n, Math.max(t, e));
  const os = (e, t, n) => e + (t - e) * n;

  function HW(e) {
    const t = Math.max(0.04, e.duration * e.waveGradient.durationMul),
      n = e.gain * e.waveGradient.coreVolumeMul,
      r = Math.max(0.6, e.resonance + e.waveGradient.coreResonanceAdd),
      a = Me(e.cutoffHz * e.waveGradient.coreCutoffMul + e.waveGradient.coreCutoffAdd, 260, 7600);
    return {
      gradientDuration: t,
      shapedVolume: n,
      shapedResonance: r,
      shapedCutoff: a,
      useScheduledTonePath: e.waveGradient.amount <= 0.018,
    };
  }

  function lAe(e) {
    const { waveGradient: t } = e,
      n = e.heldLong ? e.gradientDuration * 6 : e.gradientDuration,
      r = Me(e.attackSoftening ?? 1, 1, 4),
      a = Math.min(0.014, Math.max(0.001, n * 0.024 * Math.min(e.overloadSoftening, 1.22) * r)),
      o = e.now + a,
      i = t.colorDelay + (e.activeCount >= 80 ? 8e-4 : 0),
      s = e.now + i + t.colorAttack,
      l = Math.min(e.now + Math.min(0.016, n * 0.16), e.now + n * 0.42),
      c = e.now + n + 0.08,
      d = Math.pow(Me(e.toneFreq / 220, 0.5, 4), 0.08),
      p = Me(t.jawariFreqStart * d, 620, 3600),
      f = Me(t.jawariFreqEnd * d, 780, 4600),
      b = Me(t.vowel1Start * d, 360, 2300),
      g = Me(t.vowel1End * d, 480, 3100),
      y = Me(t.vowel2Start * d, 1200, 5200),
      x = Me(t.vowel2End * d, 1600, 7200),
      A = Me(t.shineHighpassStart * d, 1300, 6200),
      M = Me(t.shineHighpassEnd * d, 2e3, 9200),
      v = Math.max(2e-4, e.shapedVolume * e.gainScale),
      w = 1 / Math.sqrt(r),
      R = v * os(0.98, 0.78, t.amount) * w,
      k = (v * t.colorMix) / Math.max(1, e.overloadSoftening * 0.9 * Math.sqrt(r));
    return {
      startAt: e.now,
      actualDur: n,
      coreAttack: a,
      corePeakAt: o,
      colorDelay: i,
      colorPeakAt: s,
      dryDuckAt: l,
      stopAt: c,
      jawariStart: p,
      jawariEnd: f,
      jawariPeak: Math.max(p * 1.02, os(p, f, 0.58)),
      vowel1Start: b,
      vowel1End: g,
      vowel1Peak: Math.max(b * 1.02, os(b, g, 0.52)),
      vowel2Start: y,
      vowel2End: x,
      vowel2Peak: Math.max(y * 1.03, os(y, x, 0.62)),
      shineHpStart: A,
      shineHpEnd: M,
      masterLevel: v,
      coreLevel: R,
      colorLevel: k,
    };
  }

  function uAe(e) {
    const t = Number.isFinite(e.delaySec) ? Number(e.delaySec) : 0;
    if (Number.isFinite(e.audioStartSec)) return e.audioStartSec + t;
    if (
      e.audioClockRunning === false ||
      e.requestedAtMs === undefined ||
      !Number.isFinite(e.requestedAtMs) ||
      !Number.isFinite(e.requestNowMs)
    )
      return e.audioNowSec + t;
    const n = Math.max(0, (e.requestNowMs - e.requestedAtMs) / 1e3);
    return e.audioNowSec - n + t;
  }

  return { HW, lAe, uAe };
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('TS-MOD-15 waveStarterGradientShape 1000-case randomized differential parity vs legacy HW / lAe / uAe', () => {
  const tsMod = loadTsMod15({ now: () => 4242.5 });
  const legacy = createLegacyBaseline();
  const rnd = makeRng(0x15a7e515);
  const pick = (lo, hi) => lo + (hi - lo) * rnd();

  assert.equal(tsMod.waveStarterNowMs(), 4242.5);
  const tsNoPerf = loadTsMod15(undefined);
  assert.equal(typeof tsNoPerf.waveStarterNowMs(), 'number');
  assert.ok(Number.isFinite(tsNoPerf.waveStarterNowMs()));

  for (let i = 0; i < 1000; i++) {
    const waveGradient = {
      amount: i % 11 === 0 ? 0.018 : i % 13 === 0 ? 0 : pick(0, 1),
      durationMul: pick(0.1, 3.0),
      coreVolumeMul: pick(0.2, 2.0),
      coreResonanceAdd: pick(-2, 8),
      coreCutoffMul: pick(0.2, 2.5),
      coreCutoffAdd: pick(-1200, 2400),
      colorDelay: pick(0, 0.06),
      colorAttack: pick(0.002, 0.12),
      colorMix: pick(0, 1.2),
      jawariFreqStart: pick(300, 4500),
      jawariFreqEnd: pick(400, 5500),
      vowel1Start: pick(200, 2800),
      vowel1End: pick(300, 3800),
      vowel2Start: pick(800, 6200),
      vowel2End: pick(1000, 8400),
      shineHighpassStart: pick(900, 7400),
      shineHighpassEnd: pick(1400, 10500),
    };

    const shapeArgs = {
      waveGradient,
      duration: pick(0.005, 4.0),
      gain: pick(0, 1.5),
      resonance: pick(0, 12),
      cutoffHz: pick(80, 12000),
    };
    const expectedShape = legacy.HW(shapeArgs);
    const actualShape = tsMod.resolveWaveStarterGradientToneShape(shapeArgs);
    assert.deepEqual(actualShape, expectedShape, `shape parity failed at case ${i}`);

    const planArgs = {
      waveGradient,
      toneFreq: pick(20, 4000),
      now: pick(0, 500),
      gradientDuration: actualShape.gradientDuration,
      shapedVolume: actualShape.shapedVolume,
      activeCount: Math.floor(pick(0, 140)),
      heldLong: rnd() > 0.5,
      gainScale: pick(0, 2.0),
      overloadSoftening: pick(0.5, 3.5),
      attackSoftening: i % 5 === 0 ? undefined : pick(0.2, 6.0),
    };
    const expectedPlan = legacy.lAe(planArgs);
    const actualPlan = tsMod.resolveWaveStarterGradientToneRenderPlan(planArgs);
    assert.deepEqual(actualPlan, expectedPlan, `renderPlan parity failed at case ${i}`);

    const startArgs = {
      audioNowSec: pick(0, 1000),
      requestNowMs: i % 7 === 0 ? Number.NaN : pick(100, 5000),
      requestedAtMs: i % 9 === 0 ? undefined : i % 17 === 0 ? Number.NaN : pick(0, 5200),
      delaySec: i % 6 === 0 ? Number.NaN : pick(-0.02, 0.25),
      audioClockRunning: i % 4 === 0 ? false : true,
      audioStartSec: i % 8 === 0 ? pick(0, 1000) : undefined,
    };
    const expectedStart = legacy.uAe(startArgs);
    const actualStart = tsMod.resolveWaveStarterToneAudioStart(startArgs);
    assert.equal(actualStart, expectedStart, `audioStart parity failed at case ${i}`);
  }
});

test('TS-MOD-15 source-manifest and consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  assert.match(manifest, /"src\/ts\/runtime\/waveStarterGradientShape\.ts"/);

  const tsSrc = fs.readFileSync(
    path.join(ROOT, 'src/ts/runtime/waveStarterGradientShape.ts'),
    'utf8'
  );
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/, 'runtime TS must have zero window.__* writes');

  const voiceSrc = fs.readFileSync(path.join(ROOT, 'src/audio/05_live_voice_runtime.js'), 'utf8');
  assert.match(voiceSrc, /__XenTs_waveStarterGradientShape\.resolveWaveStarterGradientToneShape/);
  assert.match(voiceSrc, /__XenTs_waveStarterGradientShape\.resolveWaveStarterGradientToneRenderPlan/);
  assert.match(voiceSrc, /__XenTs_waveStarterGradientShape\.waveStarterNowMs/);
  assert.match(voiceSrc, /__XenTs_waveStarterGradientShape\.resolveWaveStarterToneAudioStart/);
});
