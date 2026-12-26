'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadParticleTonePlanner() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/particleTonePlanner.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_particleTonePlanner;`)();
  assert.ok(mod, 'expected __XenTs_particleTonePlanner');
  return mod;
}

test('TS-MOD-43 CurveRingCache ring eviction, -0/non-finite bypass & validation', () => {
  const mod = loadParticleTonePlanner();
  assert.throws(() => new mod.CurveRingCache(0, (k) => k), RangeError);
  assert.throws(() => new mod.CurveRingCache(1.5, (k) => k), RangeError);

  let builds = 0;
  const cache = new mod.CurveRingCache(2, (k) => ({ k, id: ++builds }));
  const a = cache.get(1);
  const b = cache.get(2);
  assert.equal(cache.size, 2);
  assert.strictEqual(cache.get(1), a);
  assert.equal(builds, 2);

  // Evicts oldest ring slot (key 1)
  const c = cache.get(3);
  assert.equal(cache.size, 2);
  assert.strictEqual(cache.get(2), b);
  assert.strictEqual(cache.get(3), c);
  assert.notStrictEqual(cache.get(1), a);

  // -0 and non-finite bypass cache without altering size
  const beforeSize = cache.size;
  const negZero1 = cache.get(-0);
  const negZero2 = cache.get(-0);
  assert.notStrictEqual(negZero1, negZero2);
  const nanRes = cache.get(NaN);
  assert.ok(Number.isNaN(nanRes.k));
  assert.equal(cache.size, beforeSize);
});

test('TS-MOD-43 particle voice-pool telemetry, admission & runtime request assembly', () => {
  const mod = loadParticleTonePlanner();
  const state = mod.createParticleVoicePoolLiveState();

  // Initial empty state
  const emptyReport = mod.buildParticleVoicePoolLiveReport(state, 1000, '2026-01-01T00:00:00.000Z');
  assert.equal(emptyReport.decision, 'no-particle-intents-observed');
  assert.deepEqual(emptyReport.blockers, ['no-particle-intents-observed']);
  assert.equal(emptyReport.lastIntentAgeMs, null);

  // Intent + rejected admission -> blocker particle-drops-without-dispatch
  mod.recordParticleVoicePoolIntent(state, { sourceKind: 'particle', requestedVolume: 0.25, freq: 440 }, 1000);
  const counts = [];
  const rejected = mod.resolveParticleAdmissionRequest(
    {
      guardState: { allow: false },
      recordAudioPressureCount: (s, a, c) => counts.push([s, a, c]),
    },
    { nowSec: 1.5, sourceKind: 'particle', volume: 0.25, traceId: 't1' },
    {
      getVoiceAdmission: () => ({ allowed: false, volumeScale: 1 }),
      recordAdmission: (rec) => mod.recordParticleVoicePoolAdmission(state, rec, 1020),
    }
  );
  assert.deepEqual(rejected, { allowed: false, volume: 0, source: 'particle-synth-tone' });
  assert.deepEqual(counts[0], ['particle-synth-tone', 'voice-rejected', 1]);

  const dropReport = mod.buildParticleVoicePoolLiveReport(state, 1120, '2026-01-01T00:00:01.000Z');
  assert.equal(dropReport.decision, 'drop-protected');
  assert.deepEqual(dropReport.blockers, ['particle-drops-without-dispatch']);
  assert.equal(dropReport.lastRejectAgeMs, 100);

  // Admitted with thinning (< 0.992 scale) + strong dispatch
  const admitted = mod.resolveParticleAdmissionRequest(
    {
      guardState: { allow: true },
      recordAudioPressureCount: (s, a, c) => counts.push([s, a, c]),
    },
    { nowSec: 1.6, sourceKind: 'resident', volume: 0.2, traceId: 't2' },
    {
      getVoiceAdmission: () => ({ allowed: true, volumeScale: 0.85 }),
      recordAdmission: (rec) => mod.recordParticleVoicePoolAdmission(state, rec, 1150),
    }
  );
  assert.equal(admitted.allowed, true);
  assert.equal(admitted.source, 'resident-synth-tone');
  assert.ok(Math.abs(admitted.volume - 0.17) < 1e-12);
  assert.equal(state.counters.thinnedTotal, 1);

  mod.recordParticleVoicePoolDispatch(
    state,
    {
      sourceKind: 'resident',
      dispatchKind: 'sample',
      volume: 0.17,
      freq: 330,
      bodyVoiceBudget: 4,
      transientIntensity: 0.22,
      sampleProfileMode: 'current_db_v2',
    },
    1200
  );
  const finalReport = mod.buildParticleVoicePoolLiveReport(state, 1250, '2026-01-01T00:00:02.000Z');
  assert.equal(finalReport.decision, 'strong-impact-preserved');
  assert.deepEqual(finalReport.blockers, []);
  assert.equal(finalReport.counters.strongImpactTotal, 1);
  assert.equal(finalReport.counters.sampleDispatchTotal, 1);
  assert.equal(finalReport.lastDispatchAgeMs, 50);

  // Pure-sample short-circuit assembly (non-resident sample -> bodyVoiceBudget 0, requestedVoices 1)
  const transientCalls = [];
  const pureSample = mod.assembleParticleRuntimeRequest(
    {
      beginTransientEvent: (source, voices, intensity) => {
        transientCalls.push({ source, voices, intensity });
        return { bodyScale: 0.9, intensity };
      },
    },
    {
      freq: 440,
      rootFreq: 220,
      volume: 0.5,
      when: 2.0,
      sourceKind: 'particle',
      tonePlanning: {
        selectionId: 'sample:foo',
        playbackRoute: { kind: 'sample', sampleId: 'foo', fallbackPresetId: 'dust_chime', selectionId: 'sample:foo', elasticPitchStable: false },
        synthPresetId: 'dust_chime',
        offset: 0.1,
        axes: { brightness: 0.5, attackHardness: 0.5 },
        synthTonePlan: mod.PURE_SAMPLE_TONE_PLAN,
      },
      targetDestinations: ['busA'],
      sustainExtended: false,
      previewDurationSec: 0.4,
    },
    {
      getBodyProfile: () => {
        throw new Error('pure sample must not compute body profile');
      },
      getTransientDemand: () => 6,
    }
  );
  assert.equal(pureSample.bodyVoiceBudget, 0);
  assert.equal(pureSample.dispatchRequest.bodyProfile, null);
  assert.equal(pureSample.sampleProfileMode, 'current_db_v2');
  assert.equal(transientCalls[0].voices, 1);

  // Synth assembly computes body profile & budget
  const synthAssembled = mod.assembleParticleRuntimeRequest(
    {
      beginTransientEvent: (_source, voices, intensity) => ({ bodyScale: 0.6, intensity, voices }),
    },
    {
      freq: 440,
      volume: 0.4,
      sourceKind: 'particle',
      tonePlanning: {
        selectionId: 'fm_bell',
        playbackRoute: { kind: 'preset', presetId: 'fm_bell', selectionId: 'fm_bell' },
        synthPresetId: 'fm_bell',
        offset: 0,
        axes: { brightness: 0.3, attackHardness: 0.4 },
        synthTonePlan: mod.resolveParticleSynthTonePlan({
          preset: 'fm_bell',
          freq: 440,
          offset: 0,
          volume: 0.4,
          axes: { brightness: 0.3, attackHardness: 0.4 },
          sampleRoute: false,
          random: () => 0.5,
        }),
      },
      targetDestinations: [],
    },
    {
      getBodyProfile: () => ({ voices: [1, 2, 3], noiseGain: 0.1 }),
      getTransientDemand: () => 3,
    }
  );
  assert.equal(synthAssembled.bodyVoiceBudget, 2); // bodyScale 0.6 >= 0.56 && < 0.84
  assert.equal(synthAssembled.transientPlan.voices, 10); // synthVoices(2 intro + 3 main + 1 noise = 6) + bodyVoices(3 + 1 = 4)
});

test('TS-MOD-43 resolveParticleSynthTonePlan covers all 22 presets, sampleRoute & sustain stretch', () => {
  const mod = loadParticleTonePlanner();
  const presets = [
    ['glass_ping', 2],
    ['marimba', 2],
    ['soft_pluck', 1],
    ['fm_bell', 3],
    ['pizzicato', 2],
    ['steel_pan', 3],
    ['crystal_bowl', 2],
    ['velvet_bloom', 3],
    ['shimmer_pad', 3],
    ['dust_chime', 3],
    ['rubber_click', 2],
    ['reed_pop', 2],
    ['granular_spark', 3],
    ['kalimba', 2],
    ['gong', 3],
    ['chime', 3],
    ['tine', 2],
    ['reed_tap', 2],
    ['blip', 2],
    ['shimmer', 3],
    ['dust', 2],
    ['woodblock', 2],
  ];

  for (const [preset, expectedMainCount] of presets) {
    const plan = mod.resolveParticleSynthTonePlan({
      preset,
      freq: 220,
      offset: 0.05,
      volume: 0.5,
      axes: { brightness: 0.7, attackHardness: 0.75 },
      sampleRoute: false,
      random: () => 0.25,
    });
    assert.equal(plan.mainTones.length, expectedMainCount, `${preset} mainTones length`);
    assert.equal(plan.introTones.length, 2, `${preset} introTones with sitarBias>0.08 & psyBias>0.1`);
    assert.equal(plan.noiseAccentVolumeScale, 1, `${preset} noiseAccentVolumeScale`);
    for (const tone of [...plan.introTones, ...plan.mainTones]) {
      assert.ok(Number.isFinite(tone.freq) && tone.freq > 0, `${preset} finite freq`);
      assert.ok(Number.isFinite(tone.dur) && tone.dur > 0, `${preset} finite dur`);
      assert.ok(Number.isFinite(tone.volume) && tone.volume > 0, `${preset} finite volume`);
    }
  }

  // crystal_bowl second partial is Hz beating addition: freq + (1.1 + brightness * 2.2)
  const bowl = mod.resolveParticleSynthTonePlan({
    preset: 'crystal_bowl',
    freq: 300,
    offset: 0,
    volume: 0.5,
    axes: { brightness: 0.5, attackHardness: 0.2 },
    sampleRoute: false,
  });
  assert.ok(Math.abs(bowl.mainTones[1].freq - (300 + 1.1 + 0.5 * 2.2)) < 1e-12);

  // sampleRoute returns empty mainTones and 0.72 noise scale when psyBias > 0.1
  const samplePlan = mod.resolveParticleSynthTonePlan({
    preset: 'fm_bell',
    freq: 440,
    offset: 0.01,
    volume: 0.5,
    axes: { brightness: 0.5, attackHardness: 0.5 },
    sampleRoute: true,
  });
  assert.equal(samplePlan.mainTones.length, 0);
  assert.equal(samplePlan.introTones.length, 2);
  assert.equal(samplePlan.noiseAccentVolumeScale, 0.72);

  // Stretch caps duration at 4.6 s and preserves introTones
  const stretched = mod.stretchParticleTonePlan(bowl, true);
  assert.equal(stretched.mainTones[0].dur, 4.6);
  assert.strictEqual(mod.stretchParticleTonePlan(bowl, false), bowl);

  // resolveParticleTonePlanningRequest uses PURE_SAMPLE_TONE_PLAN for non-resident samples
  const planning = mod.resolveParticleTonePlanningRequest(
    { currentTimeSec: 1.0 },
    {
      freq: 440,
      volume: 0.5,
      when: 1.25,
      particlePreset: 'sample:abc',
      particleGradientX: 'default',
      particleGradientY: 'default',
      impactPosition: { x: 0.5, y: 0.5 },
      sourceKind: 'particle',
    },
    {
      resolveParticleSound: () => ({
        kind: 'sample',
        sampleId: 'abc',
        fallbackPresetId: 'dust_chime',
        selectionId: 'sample:abc',
        elasticPitchStable: false,
      }),
      getSynthPresetOf: () => 'dust_chime',
      computeGradientAxes: () => ({ brightness: 0.4, attackHardness: 0.3 }),
    }
  );
  assert.strictEqual(planning.synthTonePlan, mod.PURE_SAMPLE_TONE_PLAN);
  assert.ok(Math.abs(planning.offset - 0.25) < 1e-12);

  // Intended start time calculation
  assert.equal(mod.resolveParticleToneIntendedStartSec({ when: 2.0, offset: 0.1 }, { offset: 0.15 }), 2.05);
  assert.equal(mod.resolveParticleToneIntendedStartSec({ when: undefined, offset: 0.1 }, { offset: 0.15 }), undefined);
});

test('TS-MOD-43 P3C FX cache, sample pitch anchor, Ω1-C/Ω1-D fence & elastic grain math', () => {
  const mod = loadParticleTonePlanner();

  // P3C FX snapshot cache
  const cache = mod.createParticleFxSnapshotCache();
  let ensured = 0;
  const ctx = { state: 'running' };
  let targets = {
    transientDriveParticles: { id: 1 },
    psychedelicSpiralParticles: { id: 2 },
    collectiveMemoryParticles: { id: 3 },
    schwarmdeuterParticles: { id: 4 },
    myzelPostFxParticles: { id: 5 },
  };
  const runtime = {
    ctx,
    ensureCollectiveMemoryFx: () => { ensured += 1; },
    ensurePsychedelicSpiralDevice: () => {},
    ensureTransientDriveDevice: () => {},
    ensureSchwarmdeuterDevice: () => {},
    ensureMyzelPostFxRouter: () => {},
  };
  assert.equal(cache.matches(ctx, targets), false);
  assert.equal(cache.prepare(runtime, () => targets), true);
  assert.equal(ensured, 1);
  assert.equal(cache.matches(ctx, targets), true);
  assert.equal(cache.prepare(runtime, () => targets), true);
  assert.equal(ensured, 1); // cache hit
  targets = { ...targets, myzelPostFxParticles: { id: 99 } };
  assert.equal(cache.matches(ctx, targets), false);
  assert.equal(cache.prepare(runtime, () => targets), true);
  assert.equal(ensured, 2); // re-prepared after node replacement

  // Aux target filtering respects custom liveness predicate
  const deadNode = { alive: false };
  const liveNode = { alive: true };
  assert.deepEqual(
    mod.buildParticleAuxTargets(
      { targetDestination: liveNode, transientDriveParticles: deadNode, myzelPostFxParticles: liveNode },
      (n) => Boolean(n && n.alive)
    ),
    [liveNode, liveNode]
  );

  // Sample pitch anchors (all 6 source categories)
  assert.deepEqual(
    mod.resolveParticleSampleAnchorHz({ loadedBaseHz: 110, loadedBaseHzSource: 'manual', rootFreq: 440, baseFreq: 330 }),
    { anchorHz: 440, source: 'sample-manual-octaved' }
  );
  assert.deepEqual(
    mod.resolveParticleSampleAnchorHz({ loadedBaseHz: 225, loadedBaseHzSource: 'estimated', rootFreq: 440, baseFreq: 330 }),
    { anchorHz: 450, source: 'sample-estimated-octaved' }
  );
  assert.deepEqual(
    mod.resolveParticleSampleAnchorHz({ loadedBaseHz: 300, loadedBaseHzSource: 'estimated', rootFreq: 440, baseFreq: 330 }),
    { anchorHz: 440, source: 'wave-root' }
  );
  assert.deepEqual(
    mod.resolveParticleSampleAnchorHz({ loadedBaseHz: 260, loadedBaseHzSource: 'manual', rootFreq: null, baseFreq: 330 }),
    { anchorHz: 260, source: 'sample-manual' }
  );
  assert.deepEqual(
    mod.resolveParticleSampleAnchorHz({ loadedBaseHz: null, rootFreq: 250, baseFreq: 330 }),
    { anchorHz: 250, source: 'wave-root' }
  );
  assert.deepEqual(
    mod.resolveParticleSampleAnchorHz({ loadedBaseHz: null, rootFreq: null, baseFreq: 330 }),
    { anchorHz: 330, source: 'particle-freq' }
  );

  // Ω1-C / Ω1-D async sample ownership fences
  assert.equal(
    mod.isAsyncSampleOwned({
      ctx,
      getLiveContext: () => ctx,
      sourceFenceId: 'sample:x',
      getLiveParticlePreset: () => 'sample:x',
      sourceFenceGeneration: 7,
      getLiveParticleSourceGeneration: () => 7,
    }),
    true
  );
  assert.equal(
    mod.isAsyncSampleOwned({
      ctx,
      getLiveContext: () => ctx,
      sourceFenceId: 'sample:x',
      getLiveParticlePreset: () => 'sample:x',
      sourceFenceGeneration: 7,
      getLiveParticleSourceGeneration: () => 8, // A->B->A stale generation
    }),
    false
  );
  assert.equal(mod.isAsyncSampleOwned({ ctx: { state: 'suspended' } }), false);

  // Elastic grain window curve & parameter math
  assert.equal(mod.ELASTIC_GRAIN_WINDOW_CURVE.length, 96);
  assert.ok(Math.abs(mod.ELASTIC_GRAIN_WINDOW_CURVE[0]) < 1e-7);
  assert.ok(Math.abs(mod.ELASTIC_GRAIN_WINDOW_CURVE[95]) < 1e-6);
  assert.ok(mod.ELASTIC_GRAIN_WINDOW_CURVE[47] > 0.99);

  const gParams = mod.computeElasticGrainParams(2.0, 0.5);
  assert.equal(gParams.safeRate, 2.0);
  assert.ok(Math.abs(gParams.grainDurOut - (0.088 - 0.008 + 0.055)) < 1e-12);
  assert.ok(Math.abs(gParams.grainSpacing - gParams.grainDurOut * 0.1) < 1e-12);
  assert.equal(gParams.jitterRatio, 0.004);
  assert.equal(mod.computeElasticGrainStartSec({ noteStart: 1.0, nominalDur: 0.5, grainSpacing: 0.02 }, 5), 1.1);
  assert.equal(mod.computeElasticGrainStartSec({ noteStart: 1.0, nominalDur: 0.5, grainSpacing: 0.02 }, 50), 1.5);
  const normCurve = mod.buildNormalizedElasticGrainCurve(10);
  assert.equal(normCurve.length, 96);
  assert.ok(Math.abs(normCurve[47] - mod.ELASTIC_GRAIN_WINDOW_CURVE[47] * 0.2) < 1e-6);
});

test('TS-MOD-43 manifest, barrel export, no window.__* writes & 02b consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  const tsSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/particleTonePlanner.ts'), 'utf8');
  const consumer = fs.readFileSync(path.join(ROOT, 'src/audio/entrophon/02b_particle_fx_and_async_samples.js'), 'utf8');

  assert.match(manifest, /"src\/ts\/runtime\/particleTonePlanner\.ts"/);
  assert.match(barrel, /export \* as particleTonePlanner from '\.\/runtime\/particleTonePlanner';/);
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/);
  assert.match(consumer, /__XenTs_particleTonePlanner\.CurveRingCache/);
  assert.match(consumer, /__XenTs_particleTonePlanner\.resolveParticleSynthTonePlan/);
  assert.match(consumer, /__XenTs_particleTonePlanner\.resolveParticleSampleAnchorHz/);
  assert.match(consumer, /__XenTs_particleTonePlanner\.ELASTIC_GRAIN_WINDOW_CURVE/);
  assert.match(consumer, /__XenTs_particleTonePlanner\.isAsyncSampleOwned/);
});
