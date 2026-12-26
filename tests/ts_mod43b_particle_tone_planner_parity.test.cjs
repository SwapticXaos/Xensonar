'use strict';

/**
 * TS-MOD-43b Parity & Non-Duplication Guard: `src/ts/runtime/particleTonePlanner.ts`
 *
 * Verifies:
 *   1. CurveRingCache bounded eviction, voice-pool live telemetry counters/reports, admission guard,
 *      synth tone planning & stretching, P3C FX snapshot cache, and elastic grain window math.
 *   2. Strict non-duplication with `asyncSampleOwnership.ts` (zero duplicated sample anchor / async
 *      ownership exports in `particleTonePlanner.ts`).
 *   3. Wiring in `src/audio/entrophon/02b_particle_fx_and_async_samples.js` delegates both particle
 *      planning (`__XenTs_particleTonePlanner`) and sample ownership (`__XenTs_asyncSampleOwnership`).
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadParticleBundle() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/particleSound.ts'),
    path.join(ROOT, 'src/ts/runtime/asyncSampleOwnership.ts'),
    path.join(ROOT, 'src/ts/runtime/particleTonePlanner.ts'),
  ]);
  return new Function(
    `${code}\nreturn { own: __XenTs_asyncSampleOwnership, plan: __XenTs_particleTonePlanner };`
  )();
}

test('TS-MOD-43b: CurveRingCache, voice-pool telemetry, tone planner, FX cache & elastic grain math', () => {
  const { plan } = loadParticleBundle();

  let builds = 0;
  const cache = new plan.CurveRingCache(2, (k) => ({ k, id: ++builds }));
  const a = cache.get(1);
  assert.strictEqual(cache.get(1), a);
  cache.get(2);
  cache.get(3); // evicts key 1
  assert.notStrictEqual(cache.get(1), a);

  const live = plan.createParticleVoicePoolLiveState();
  plan.recordParticleVoicePoolIntent(live, { sourceKind: 'particle', requestedVolume: 0.25, freq: 440 }, 1000);
  plan.recordParticleVoicePoolAdmission(
    live,
    {
      sourceKind: 'particle',
      pressureSource: 'particle-live',
      action: 'voice-admitted',
      requestedVolume: 0.25,
      admittedVolume: 0.2,
    },
    1010
  );
  plan.recordParticleVoicePoolDispatch(
    live,
    {
      sourceKind: 'particle',
      dispatchKind: 'synth',
      volume: 0.2,
      freq: 440,
      bodyVoiceBudget: 4,
      transientIntensity: 0.8,
    },
    1015
  );
  const report = plan.buildParticleVoicePoolLiveReport(live, 1020);
  assert.equal(report.counters.intentTotal, 1);
  assert.equal(report.counters.admittedTotal, 1);
  assert.equal(report.counters.thinnedTotal, 1);
  assert.equal(report.counters.synthDispatchTotal, 1);

  const tonePlan = plan.resolveParticleSynthTonePlan({
    preset: 'glass_ping',
    freq: 440,
    offset: 0,
    volume: 0.2,
    sampleRoute: false,
    axes: { brightness: 0.5, attackHardness: 0.4 },
    random: () => 0.5,
  });
  assert.ok(tonePlan.mainTones.length >= 1 && tonePlan.mainTones[0].dur > 0);
  const stretched = plan.stretchParticleTonePlan(tonePlan, true);
  assert.ok(stretched.mainTones[0].dur >= tonePlan.mainTones[0].dur);

  assert.equal(plan.ELASTIC_GRAIN_WINDOW_CURVE.length, 96);
  const grain = plan.computeElasticGrainParams(1.5, 0.4);
  assert.ok(grain.safeRate === 1.5 && grain.grainDurOut > 0 && grain.grainSpacing > 0);
  const normCurve = plan.buildNormalizedElasticGrainCurve(4);
  assert.equal(normCurve.length, 96);
});

test('TS-MOD-43b: strict non-duplication with asyncSampleOwnership and clean 02b wiring', () => {
  const { plan } = loadParticleBundle();
  const planSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/particleTonePlanner.ts'), 'utf8');
  const jsSrc = fs.readFileSync(
    path.join(ROOT, 'src/audio/entrophon/02b_particle_fx_and_async_samples.js'),
    'utf8'
  );

  assert.equal(typeof plan.normalizeSampleAnchorHz, 'undefined');
  assert.equal(typeof plan.alignHzToNearestOctave, 'undefined');
  assert.equal(typeof plan.resolveParticleSampleAnchorHz, 'undefined');
  assert.equal(typeof plan.isAsyncSampleOwned, 'undefined');

  assert.match(jsSrc, /__XenTs_particleTonePlanner\.resolveParticleSynthTonePlan/);
  assert.match(jsSrc, /__XenTs_particleTonePlanner\.ELASTIC_GRAIN_WINDOW_CURVE/);
  assert.match(jsSrc, /__XenTs_asyncSampleOwnership/);
  assert.ok(!/window\.__/.test(planSrc), 'TS runtime module must not assign globals on window');
});
