'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/live/fieldAgentPhysics.ts');
  const compiled = compileOne(tsPath);
  const box = { Math, Number, String, Object, Array, JSON, Float64Array, Float32Array };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_fieldAgentPhysics
  };
}

const SAMPLE_PRESET = {
  oscA: 'sawtooth',
  oscB: 'triangle',
  filterType: 'lowpass',
  cutoffBase: 320,
  cutoffSpan: 1800,
  timbreCutoffOctaves: 1.5,
  qBase: 0.8,
  qSpan: 4.0,
  gainA: 0.12,
  gainASpan: 0.1,
  gainBBase: 0.05,
  gainBProfile: 0.09,
  lfoBase: 0.4,
  lfoSpan: 3.6,
  overtoneRatio: 1.5,
  overtoneDriftCents: 12,
  vibratoRateHz: 5,
  vibratoCents: 40
};

test('fieldAgentPhysics.ts is strict zero-any TS and exports all expected symbols', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.equal(mod.FIELD_AGENT_PHYSICS.maxImpactRipples, 260);
  assert.equal(mod.WAVE_DISPLAY_SMOOTHING.hardLagPx, 54);
  for (const name of [
    'computeDroneFrameTargets',
    'resolveFieldAttractors',
    'computeParticleExcitation',
    'advanceWaveListInPlace',
    'advanceImpactRipplesInPlace',
    'computeWaveDisplayRadius',
    'computeWaveTrailRadius',
    'resolveSectorDirectionAngleRad',
    'computeLiveCanvasBackingSize',
    'findClosestGridSnapFreq',
    'hashGridRows',
    'hashBassGridRows'
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('computeDroneFrameTargets computes deterministic pitch, cutoff, wobble decay, and mute gating', () => {
  const { mod } = loadModule();
  const res = mod.computeDroneFrameTargets({
    preset: SAMPLE_PRESET,
    droneTimbre: 0.5,
    droneVibrato: 0,
    cursorX: 550,
    cursorY: 290,
    fieldWidth: 1100,
    fieldHeight: 580,
    timeSec: 1.0,
    wobble: 0.4,
    wobblePhase: 0.5,
    droneVolume: 0.6,
    myceliumMod: { filterBias: 0, vibratoBias: 0, formantCenterHz: 800, formantQ: 2, formantWet: 0.3 },
    myzelMod: null,
    myzelGate: 0,
    room3Timbre: null,
    blendMyzelFreq: (a) => a
  });
  assert.equal(res.muted, false);
  assert.ok(Math.abs(res.baseFreqHz - (55 + 0.5 * 385)) < 1e-6);
  assert.ok(Math.abs(res.nextWobble - 0.39) < 1e-6);
  assert.ok(res.cutoffHz > 1000 && res.cutoffHz < 1700);
  assert.ok(res.gainA > 0.1 && res.gainB > 0.05);
  assert.equal(res.formantWet, 0.3);

  const mutedRes = mod.computeDroneFrameTargets({
    preset: SAMPLE_PRESET,
    droneTimbre: 0.5,
    droneVibrato: 0.2,
    cursorX: 550,
    cursorY: 290,
    fieldWidth: 1100,
    fieldHeight: 580,
    timeSec: 1.0,
    wobble: 0,
    wobblePhase: 0,
    droneVolume: 0,
    myceliumMod: { filterBias: 0, vibratoBias: 0, formantCenterHz: 800, formantQ: 2, formantWet: 0.3 },
    myzelMod: null,
    myzelGate: 0,
    room3Timbre: null,
    blendMyzelFreq: (a) => a
  });
  assert.equal(mutedRes.muted, true);
  assert.equal(mutedRes.gainA, 1e-4);
  assert.equal(mutedRes.gainB, 1e-4);
  assert.equal(mutedRes.formantWet, 0);
});

test('resolveFieldAttractors and computeParticleExcitation match live field rules', () => {
  const { mod } = loadModule();
  const inactive = JSON.parse(
    JSON.stringify(
      mod.resolveFieldAttractors({
        active: false,
        config: { nomadAttractors: { cursor: false, oscillatorBall: false } },
        cursor: { x: 10, y: 20 },
        oscillatorBall: { x: 30, y: 40 }
      })
    )
  );
  assert.deepEqual(inactive, [{ x: 10, y: 20, weight: 1 }]);

  const both = JSON.parse(
    JSON.stringify(
      mod.resolveFieldAttractors({
        active: true,
        config: { nomadAttractors: { cursor: true, oscillatorBall: true } },
        cursor: { x: 10, y: 20 },
        oscillatorBall: { x: 30, y: 40 }
      })
    )
  );
  assert.deepEqual(both, [
    { x: 10, y: 20, weight: 1 },
    { x: 30, y: 40, weight: 1.2 }
  ]);

  const exc = mod.computeParticleExcitation(0.8, 0.5, 0.6);
  assert.ok(Math.abs(exc.excitation - 0.8 * Math.pow(0.5, 2.2)) < 1e-9);
  assert.ok(Math.abs(exc.volume - 0.6 * exc.excitation) < 1e-9);
});

test('Wave list compaction, display smoothing, trail threshold, and direction angles are exact', () => {
  const { mod } = loadModule();
  const waves = [
    { radius: 10, prevRadius: 5, maxRadius: 100, life: 0.9 },
    { radius: 120, prevRadius: 115, maxRadius: 100, life: 0 }
  ];
  mod.advanceWaveListInPlace(waves, 8, 0);
  assert.equal(waves.length, 1);
  assert.equal(waves[0].prevRadius, 10);
  assert.equal(waves[0].radius, 18);
  assert.ok(Math.abs(waves[0].life - 0.82) < 1e-6);

  const impacts = [
    { radius: 4, life: 0.8 },
    { radius: 70, life: 0.5 },
    { radius: 10, life: 0.01 }
  ];
  mod.advanceImpactRipplesInPlace(impacts, 1.0);
  assert.equal(impacts.length, 1);
  assert.ok(Math.abs(impacts[0].radius - 5.85) < 1e-6);

  // Display radius hard-lag clamp (max 54 px behind truth)
  const rClamped = mod.computeWaveDisplayRadius({
    rawFrameMs: 16.67,
    displayRadius: 10,
    previousTruthRadius: 10,
    truthRadius: 200,
    maxRadius: 300,
    baseWaveSpeed: 4
  });
  assert.equal(rClamped, 200 - 54);

  assert.equal(mod.computeWaveTrailRadius(10, 14), null);
  assert.ok(Math.abs(mod.computeWaveTrailRadius(10, 20) - 15.2) < 1e-6);

  assert.equal(mod.resolveSectorDirectionAngleRad('right'), 0);
  assert.equal(mod.resolveSectorDirectionAngleRad('up'), -Math.PI / 2);
  assert.equal(mod.resolveSectorDirectionAngleRad('left'), Math.PI);
  assert.equal(mod.resolveSectorDirectionAngleRad('down'), Math.PI / 2);
});

test('Canvas backing store sizing, grid snap search, and offscreen row fingerprints', () => {
  const { mod } = loadModule();
  assert.equal(mod.computeLiveCanvasBackingSize(0, 400, 1, 1100, 580), null);
  const normal = mod.computeLiveCanvasBackingSize(900, 474, 1, 1100, 580);
  assert.ok(normal.width === 900 && normal.height > 470 && normal.height < 480);
  const retina = mod.computeLiveCanvasBackingSize(1100, 580, 2, 1100, 580);
  assert.equal(retina.width, 1100);
  assert.equal(retina.height, 580);

  const rows = [
    { freq: 100, label: '100', manualMuted: true, modeMuted: false, stepIndex: 0 },
    { freq: 200, label: '200', manualMuted: false, modeMuted: false, stepIndex: 1 },
    { freq: 400, label: '400', manualMuted: false, modeMuted: false, stepIndex: 2 }
  ];
  const yOf = (hz) => 500 - hz;
  assert.equal(mod.findClosestGridSnapFreq(rows, 395, yOf, false), 200);
  assert.equal(mod.findClosestGridSnapFreq(rows, 395, yOf, true), 100);

  const ys = new Float64Array(rows.length);
  const fpA = mod.hashGridRows(rows, yOf, ys, 580);
  const fpB = mod.hashGridRows(
    [...rows.slice(0, 2), { ...rows[2], manualMuted: true }],
    yOf,
    ys,
    580
  );
  assert.equal(fpA.logicalH, 580);
  assert.equal(ys[1], 300);
  assert.notEqual(fpA.h1, fpB.h1);

  const bFp = mod.hashBassGridRows(
    [
      { freq: 50, muted: false },
      { freq: 200, muted: true },
      { freq: 500, muted: false } // y = 0 (< 6, skipped)
    ],
    yOf,
    580
  );
  assert.equal(bFp.count, 2);
});
