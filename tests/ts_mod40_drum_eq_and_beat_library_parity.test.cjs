'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod40() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/workspacePackageCodec.ts'),
    path.join(ROOT, 'src/ts/runtime/drumEqAndBeatLibrary.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_drumEqAndBeatLibrary;`)();
  assert.ok(mod, 'must export __XenTs_drumEqAndBeatLibrary');
  return mod;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('TS-MOD-40 Drum Lane EQ normalization, WeakMap cache & RBJ biquad coefficients (200 randomized cases)', () => {
  const mod = loadTsMod40();

  assert.equal(mod.DRUM_EQ_NEUTRAL_CURVE.length, 360);
  assert.ok(Object.isFrozen(mod.DRUM_EQ_NEUTRAL_CURVE));

  // v1 normalization + WeakMap memoization
  const rawV1 = { enabled: true, lowDb: 20, midDb: -18, highDb: 3.5 };
  const normV1 = mod.normalizeDrumLaneEq(rawV1);
  assert.deepEqual(normV1, {
    schema: 'drum-lane-eq-v1',
    enabled: true,
    lowDb: 12,
    midDb: -12,
    highDb: 3.5,
  });
  assert.equal(mod.normalizeDrumLaneEq(rawV1), normV1, 'WeakMap cache hit for input');
  assert.equal(mod.normalizeDrumLaneEq(normV1), normV1, 'WeakMap cache hit for normalized output');
  assert.equal(mod.isDrumLaneEqActive(normV1), true);
  assert.equal(mod.isDrumLaneEqActive({ enabled: true, lowDb: 0, midDb: 0, highDb: 0 }), false);
  assert.equal(mod.isDrumLaneEqActive({ enabled: false, lowDb: 6, midDb: 0, highDb: 0 }), false);

  // v2 curve resampling + clamping
  const rawV2 = { schema: 'drum-lane-eq-v2', enabled: true, bands: 99, curve: [-2, 0.5, 2] };
  const normV2 = mod.normalizeDrumLaneEq(rawV2);
  assert.equal(normV2.schema, 'drum-lane-eq-v2');
  assert.equal(normV2.bands, 24);
  assert.equal(normV2.curve.length, 360);
  assert.equal(normV2.curve[0], -1);
  assert.equal(normV2.curve[359], 1);
  assert.equal(mod.isDrumLaneEqActive(normV2), true);

  // RBJ biquad coefficients parity (peak, low, high)
  const rnd = makeRng(0x40b10a0d);
  const kinds = ['low', 'peak', 'high'];
  for (let i = 0; i < 200; i++) {
    const type = kinds[i % 3];
    const rate = [44100, 48000, 96000][i % 3];
    const freq = 40 + rnd() * 18000;
    const db = -12 + rnd() * 24;
    const q = 0.05 + rnd() * 45;
    const coeffs = mod.computeRbjEqCoefficients(type, freq, db, rate, q);
    assert.equal(coeffs.length, 5);
    for (const c of coeffs) assert.ok(Number.isFinite(c), 'biquad coefficient must be finite');
    // At 0 dB gain, biquad is identity [1, b1, b2, a1, a2] with b0=1, b1=a1, b2=a2
    if (i < 10) {
      const unity = mod.computeRbjEqCoefficients(type, freq, 0, rate, q);
      assert.ok(Math.abs(unity[0] - 1) < 1e-12);
      assert.ok(Math.abs(unity[1] - unity[3]) < 1e-12);
      assert.ok(Math.abs(unity[2] - unity[4]) < 1e-12);
    }
  }

  // computeDrumLaneEqCoefficients dispatches v1 vs v2
  const v1Banks = mod.computeDrumLaneEqCoefficients(
    { enabled: true, lowDb: 4, midDb: 0, highDb: -3 },
    48000,
    () => []
  );
  assert.equal(v1Banks.length, 2, 'zero-gain mid band skipped');
  const v2Banks = mod.computeDrumLaneEqCoefficients(normV2, 48000, () => [
    { frequency: 250, gain: 3, q: 1.4 },
    { frequency: 1000, gain: 0, q: 1 },
    { frequency: 4000, gain: -2, q: 2.0 },
  ]);
  assert.equal(v2Banks.length, 2);
});

test('TS-MOD-40 segment markers, step timeline ratios, beat style & step programs parity', () => {
  const mod = loadTsMod40();
  const rnd = makeRng(0x4057e901);

  assert.equal(mod.normalizeSegmentsPerBar(NaN), 16);
  assert.equal(mod.normalizeSegmentsPerBar(0), 1);
  assert.equal(mod.normalizeSegmentsPerBar(99), 32);

  // Segment markers stay strictly monotonic with minimum gap across 200 random inputs
  for (let i = 0; i < 200; i++) {
    const segs = 1 + Math.floor(rnd() * 32);
    const rawMarkers = Array.from({ length: segs + 3 }, () => -0.3 + rnd() * 1.6);
    const markers = mod.normalizeSegmentMarkers(rawMarkers, segs);
    assert.equal(markers.length, Math.max(0, segs - 1));
    const bounds = mod.buildSegmentBoundaries(segs, rawMarkers);
    assert.equal(bounds[0], 0);
    assert.equal(bounds[bounds.length - 1], 1);
    for (let k = 1; k < bounds.length; k++) {
      assert.ok(bounds[k] > bounds[k - 1], 'boundaries must be strictly increasing');
    }
    const startR = mod.computeStepTimelineRatio(i % Math.max(1, segs * 2), 2, segs, rawMarkers, 'start');
    const centerR = mod.computeStepTimelineRatio(i % Math.max(1, segs * 2), 2, segs, rawMarkers, 'center');
    const endR = mod.computeStepTimelineRatio(i % Math.max(1, segs * 2), 2, segs, rawMarkers, 'end');
    assert.ok(startR <= centerR && centerR <= endR);
  }

  // Beat drum style sanitization
  const baseStyle = {
    edge: 0.2,
    softness: 0.3,
    air: 0.4,
    snap: 0.5,
    swing: 0.1,
    pan: 0,
    decayScale: 1,
    chokeGroup: 'none',
  };
  assert.equal(mod.sanitizeBeatDrumStyle(null, baseStyle), null);
  assert.equal(mod.sanitizeBeatDrumStyle({ swing: 0.5 }, baseStyle), null);
  assert.deepEqual(
    mod.sanitizeBeatDrumStyle({ edge: 2, pan: -5, chokeGroup: 'hat' }, baseStyle),
    {
      edge: 1,
      softness: 0.3,
      air: 0.4,
      snap: 0.5,
      swing: 0.1,
      pan: -1,
      decayScale: 1,
      chokeGroup: 'hat',
    }
  );

  // Pattern normalization + active step visitor
  const pattern = mod.normalizeDrumPatternState(
    {
      bars: 2,
      segmentsPerBar: 8,
      stepCount: 16,
      laneSteps: { kick: [1, 0, 0, 0, 0.8] },
      stepPrograms: { kick: { 0: { value: 1.1, ratchet: 3, microOffsetRatio: 0.2 } } },
    },
    (o) => ({ ...(o || {}) })
  );
  const visited = [];
  mod.forEachActiveDrumStep(pattern, (ev) => visited.push(ev));
  assert.equal(visited.length, 2);
  assert.equal(visited[0].laneId, 'kick');
  assert.equal(visited[0].ratchet, 3);
  assert.equal(visited[1].stepIndex, 4);
});

test('TS-MOD-40 drum playlist merge, import package codec, fallbacks & material timing helpers', () => {
  const mod = loadTsMod40();

  // Playlist merge modes
  const curPl = { orderedIds: ['a', 'b'], hiddenIds: ['x'], aliases: { a: 'Alpha' } };
  const impPl = { orderedIds: ['b', 'c'], hiddenIds: ['x', 'y'], aliases: { a: 'Alpha2', c: 'C' } };
  assert.deepEqual(mod.mergeDrumPlaylists(curPl, impPl, 'merge'), {
    orderedIds: ['a', 'b', 'c'],
    hiddenIds: ['x', 'y'],
    aliases: { a: 'Alpha2', c: 'C' },
  });
  assert.deepEqual(mod.mergeDrumPlaylists(curPl, impPl, 'replace'), {
    orderedIds: ['b', 'c'],
    hiddenIds: ['x', 'y'],
    aliases: { a: 'Alpha2', c: 'C' },
  });

  // Import package normalization
  const pkg = mod.normalizeDrumConfigImportPackage(
    {
      entries: [
        {
          id: 'cfg-1',
          name: '  Acid Beat  ',
          bars: 2,
          stepCount: 32,
          laneOrder: ['kick', 'snare'],
          laneSteps: { kick: [1, 0, 1] },
          createdAt: 100,
          updatedAt: 200,
        },
      ],
      playlist: { orderedIds: ['cfg-1', 42], hiddenIds: [], aliases: { 'cfg-1': 'Acid', bad: 1 } },
    },
    {
      normalizeDrumKit: (k) => k || 'standard',
      normalizeLaneKitOverrides: (o) => o || {},
      normalizeSampleSlots: (s) => s || {},
      baseStyleDefaults: () => ({
        edge: 0.2,
        softness: 0.3,
        air: 0.4,
        snap: 0.5,
        swing: 0,
        pan: 0,
        decayScale: 1,
        chokeGroup: 'none',
      }),
      createId: () => 'gen-id',
    }
  );
  assert.equal(pkg.entries.length, 1);
  assert.equal(pkg.entries[0].name, 'Acid Beat');
  assert.deepEqual(pkg.playlist, { orderedIds: ['cfg-1'], hiddenIds: [], aliases: { 'cfg-1': 'Acid' } });

  // Material loop timing helpers (including fractional bars)
  assert.equal(mod.resolveTimeModeMultiplier('double'), 0.5);
  assert.equal(mod.resolveTimeModeMultiplier('half'), 2);
  assert.equal(mod.resolveTimeModeMultiplier('normal'), 1);
  assert.equal(mod.computeBarDurationSecFromBpm(120), 2);
  assert.equal(mod.computeMaterialLoopDurationSec({ bars: 0.5 }, 'normal', 120), 1);
  assert.equal(mod.computeMaterialLoopDurationSec({ bars: 2 }, 'half', 120), 8);
  assert.equal(mod.formatCompactNumber(2.5), '2.5');
  assert.equal(mod.formatCompactNumber(2.001), '2');
  assert.equal(mod.clampMaterialBpm(0), 108);
  assert.equal(mod.clampMaterialBpm(25), 40);
  assert.equal(mod.clampMaterialBpm(136), 136);
});

test('TS-MOD-40 manifest, barrel export & 01a consumer wiring integrity', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const mainBundle = manifest.sources.find((s) => s.id === 'js-010-main-bundle');
  const modIdx = mainBundle.files.indexOf('src/ts/runtime/drumEqAndBeatLibrary.ts');
  const consumerIdx = mainBundle.files.indexOf('src/audio/01a_drum_eq_and_beat_library.js');
  assert.ok(modIdx >= 0, 'drumEqAndBeatLibrary.ts must be in js-010-main-bundle');
  assert.ok(modIdx < consumerIdx, 'drumEqAndBeatLibrary.ts must precede 01a_drum_eq_and_beat_library.js');

  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  assert.match(barrel, /export \* as drumEqAndBeatLibrary from '\.\/runtime\/drumEqAndBeatLibrary';/);

  const src01a = fs.readFileSync(path.join(ROOT, 'src/audio/01a_drum_eq_and_beat_library.js'), 'utf8');
  assert.match(src01a, /__XenTs_drumEqAndBeatLibrary\.normalizeDrumLaneEq/);
  assert.match(src01a, /__XenTs_drumEqAndBeatLibrary\.computeRbjEqCoefficients/);
  assert.match(src01a, /__XenTs_drumEqAndBeatLibrary\.normalizeDrumConfigImportPackage/);
  // Keep Blob Worker biquad kernel & hard_vinyl_settlement slice standalone
  assert.match(src01a, /function\* __f52DrumBiquadKernel\(/);
  assert.match(src01a, /function __xenMaterialLoopPhaseSec\(/);
});
