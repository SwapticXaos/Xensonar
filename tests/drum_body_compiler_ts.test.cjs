'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/live/drumBodyCompiler.ts');
  const compiled = compileOne(tsPath);
  const box = { Math, Number, Object, Array, JSON, Float32Array, Uint8Array };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_drumBodyCompiler
  };
}

const SAMPLE_KIT = {
  analog: {
    kickOsc: 'sine',
    kickPitchStart: 150,
    kickPitchEnd: 46,
    kickDecay: 0.24,
    kickDrive: 1.4,
    kickClickHz: 1800,
    snareOsc: 'triangle',
    snareToneHz: 185,
    snareNoiseHz: 2400,
    hatHz: 6800,
    hatDecay: 0.055,
    hatOscA: 'square',
    hatOscB: 'sawtooth',
    hatNoiseMix: 0.72,
    hatMetalMix: 0.48,
    clapBursts: 3,
    clapSpacing: 0.011,
    percOsc: 'triangle',
    percRatio: 1.15,
    percDecay: 0.14,
    noiseColor: 0.5
  }
};

const BASE_STYLE = {
  edge: 0.45,
  softness: 0.25,
  air: 0.5,
  snap: 0.6,
  swing: 0.1,
  pan: -0.25,
  decayScale: 1.0,
  chokeGroup: 'hat'
};

test('drumBodyCompiler.ts is strict zero-any TS and exports all expected symbols', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.equal(mod.DRUM_PCM_COMPILER_VERSION, 1);
  assert.equal(mod.DEFAULT_TAIL_MARGIN_SEC, 0.5);
  assert.ok(Array.isArray(mod.DRUM_BODY_NOTES) && mod.DRUM_BODY_NOTES.length === 4);

  for (const name of [
    'normalizeDrumStyle',
    'buildDrumPcmBodyKey',
    'createDrumEnvelope',
    'buildDrumRecipeBase',
    'compileDrumRecipe',
    'getDrumRecipeStopSec',
    'getDrumRecipeRenderDurationSec',
    'buildDriveCurve',
    'hashFloat32Fnv1a32',
    'formatNoiseTableIdentity',
    'buildDrumPcmCacheKey',
    'measureCompiledBodyMetrics',
    'clampGridOffsetValue',
    'computeGridShiftCents',
    'shiftGridOffsetsToTargetCents',
    'toggleGridMutedStep',
    'updateGridStepOffset'
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('normalizeDrumStyle clamps parameters and validates chokeGroup', () => {
  const { mod } = loadModule();
  const normalized = JSON.parse(
    JSON.stringify(
      mod.normalizeDrumStyle({
        edge: 2.4,
        softness: -1,
        air: 0.3,
        snap: 0.8,
        swing: 9,
        pan: -2.5,
        decayScale: 0.05,
        chokeGroup: 'unknown'
      })
    )
  );
  assert.deepEqual(normalized, {
    edge: 1,
    softness: 0,
    air: 0.3,
    snap: 0.8,
    swing: 1,
    pan: -1,
    decayScale: 0.25,
    chokeGroup: 'none'
  });
});

test('compileDrumRecipe handles silence, all 5 core voices, and extended specs deterministically', () => {
  const { mod } = loadModule();

  // Silent hit returns null
  assert.equal(
    mod.compileDrumRecipe({ voice: 'kick', kit: 'analog', level: 1e-5, style: BASE_STYLE }, SAMPLE_KIT, 1),
    null
  );

  // Kick
  const kick = mod.compileDrumRecipe(
    { voice: 'kick', kit: 'analog', level: 0.9, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.equal(kick.kind, 'kick');
  assert.equal(kick.runtimeInteraction, 'none');
  assert.equal(kick.exactPcmCacheRequiresNoiseTableIdentity, true);
  assert.ok(mod.getDrumRecipeStopSec(kick) >= kick.bodyOsc.stopSec);
  assert.equal(mod.getDrumRecipeRenderDurationSec(kick, 0.5), mod.getDrumRecipeStopSec(kick) + 0.5);

  // Pan and swing do not alter pcmBodyKey
  const kickOtherPan = mod.compileDrumRecipe(
    { voice: 'kick', kit: 'analog', level: 0.9, style: { ...BASE_STYLE, pan: 0.75, swing: 0.95 } },
    SAMPLE_KIT,
    1
  );
  assert.equal(kick.pcmBodyKey, kickOtherPan.pcmBodyKey);

  // Snare
  const snare = mod.compileDrumRecipe(
    { voice: 'snare', kit: 'analog', level: 0.8, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.equal(snare.kind, 'snare');
  assert.equal(mod.getDrumRecipeStopSec(snare), 0.2);

  // Hat closed & hat open choke interactions
  const hatClosed = mod.compileDrumRecipe(
    { voice: 'hat_closed', kit: 'analog', level: 0.7, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.equal(hatClosed.kind, 'hat');
  assert.equal(hatClosed.open, false);
  assert.equal(hatClosed.runtimeInteraction, 'choke-current-open-hat');
  assert.equal(hatClosed.runtimeChokeReleaseSec, 0.01);

  const hatOpen = mod.compileDrumRecipe(
    { voice: 'hat_open', kit: 'analog', level: 0.7, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.equal(hatOpen.open, true);
  assert.equal(hatOpen.runtimeInteraction, 'register-open-hat');
  assert.equal(hatOpen.runtimeChokeReleaseSec, null);

  // Clap bursts
  const clap = mod.compileDrumRecipe(
    { voice: 'clap', kit: 'analog', level: 0.75, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.equal(clap.kind, 'clap');
  assert.equal(clap.bursts.length, 3);
  assert.ok(Math.abs(mod.getDrumRecipeStopSec(clap) - (2 * 0.011 + 0.08)) < 1e-9);

  // Perc does not require noise table
  const perc = mod.compileDrumRecipe(
    { voice: 'perc', kit: 'analog', level: 0.75, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.equal(perc.kind, 'perc');
  assert.equal(perc.sourceNoise, 'none');
  assert.equal(perc.exactPcmCacheRequiresNoiseTableIdentity, false);

  // Extended spec overrides standard voice recipe
  const ext = mod.compileDrumRecipe(
    { voice: 'kick', kit: 'analog', level: 0.8, style: BASE_STYLE },
    SAMPLE_KIT,
    1,
    () => ({ durationSec: 0.42, partials: [] })
  );
  assert.equal(ext.kind, 'extended');
  assert.equal(mod.getDrumRecipeStopSec(ext), 0.42);
});

test('drive curve, FNV-1a noise identity, cache keys, and PCM metrics are deterministic', () => {
  const { mod } = loadModule();
  const curve = mod.buildDriveCurve(2.0);
  assert.equal(curve.length, 1024);
  assert.ok(curve[0] < -0.9 && curve[1023] > 0.9);

  const noiseA = new Float32Array([0.1, -0.25, 0.5, -0.75]);
  const noiseB = new Float32Array([0.1, -0.25, 0.5, -0.75]);
  const noiseC = new Float32Array([0.1, -0.25, 0.5, 0.75]);
  assert.equal(mod.hashFloat32Fnv1a32(noiseA), mod.hashFloat32Fnv1a32(noiseB));
  assert.notEqual(mod.hashFloat32Fnv1a32(noiseA), mod.hashFloat32Fnv1a32(noiseC));
  assert.equal(mod.formatNoiseTableIdentity(null), 'none');
  assert.match(mod.formatNoiseTableIdentity(noiseA), /^fnv1a32:[0-9a-f]{8}:4$/);

  const kick = mod.compileDrumRecipe(
    { voice: 'kick', kit: 'analog', level: 0.9, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  const perc = mod.compileDrumRecipe(
    { voice: 'perc', kit: 'analog', level: 0.9, style: BASE_STYLE },
    SAMPLE_KIT,
    1
  );
  assert.ok(mod.buildDrumPcmCacheKey(kick, 48000, noiseA).includes('fnv1a32:'));
  assert.ok(mod.buildDrumPcmCacheKey(perc, 48000, noiseA).includes(':not-required:'));

  const metrics = mod.measureCompiledBodyMetrics(new Float32Array([0.2, -0.8, 0.0, 0.15]), 2);
  assert.ok(Math.abs(metrics.peak - 0.8) < 1e-6);
  assert.ok(Math.abs(metrics.tailPeak - 0.15) < 1e-6);
  assert.ok(metrics.rms > 0.3 && metrics.rms < 0.5);
});

test('Grid offset arithmetic, global cents shift, and step mutes stay bounded and invariant', () => {
  const { mod } = loadModule();
  assert.equal(mod.clampGridOffsetValue(120), 50);
  assert.equal(mod.clampGridOffsetValue(-99), -50);

  // Average offset * 10 = cents
  assert.equal(mod.computeGridShiftCents(4, [10, 20, 10, 0]), 100);
  assert.equal(mod.computeGridShiftCents(0, [10]), 0);

  // Shift offsets preserves relative differences while hitting target cents within [-50, 50]
  const shifted = Array.from(mod.shiftGridOffsetsToTargetCents(4, [-10, 0, 10, 20], 250));
  assert.deepEqual(shifted, [10, 20, 30, 40]);
  assert.equal(mod.computeGridShiftCents(4, shifted), 250);

  // Clamping prevents pushing any step beyond +50
  const clampedShift = Array.from(mod.shiftGridOffsetsToTargetCents(2, [40, 0], 500));
  assert.deepEqual(clampedShift, [50, 10]);

  // Toggle mutes & single step offset update
  assert.deepEqual(Array.from(mod.toggleGridMutedStep(3, [1, 2])), [1, 2, 3]);
  assert.deepEqual(Array.from(mod.toggleGridMutedStep(2, [1, 2, 3])), [1, 3]);
  assert.deepEqual(Array.from(mod.updateGridStepOffset(4, null, 2, 75)), [0, 0, 50, 0]);
});
