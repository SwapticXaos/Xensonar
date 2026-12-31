'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModules() {
  const samplerPath = path.join(rootDir, 'src/ts/wave/spectralPaintStampSampler.ts');
  const warpPath = path.join(rootDir, 'src/ts/wave/spectralPaintWarpAndTimbre.ts');
  const box = {
    Math,
    Number,
    String,
    Object,
    Array,
    JSON,
    Float32Array,
    Float64Array,
    Uint8ClampedArray,
    Uint8Array,
    Int32Array
  };
  vm.createContext(box);
  vm.runInContext(compileOne(warpPath), box);
  vm.runInContext(compileOne(samplerPath), box);
  return {
    source: fs.readFileSync(samplerPath, 'utf8'),
    mod: box.__XenTs_spectralPaintStampSampler,
    warp: box.__XenTs_spectralPaintWarpAndTimbre
  };
}

function makeFakeCore(rows = 64) {
  const MIN_HZ = 20;
  const maxHz = (sr) => Math.min(20000, sr * 0.45);
  const hzToU = (hz, sr) => Math.log(Math.max(MIN_HZ, hz) / MIN_HZ) / Math.log(maxHz(sr) / MIN_HZ);
  const uToHz = (u, sr) => MIN_HZ * Math.pow(maxHz(sr) / MIN_HZ, u);
  return {
    N: 512,
    HOP: 128,
    K: 257,
    ROWS: rows,
    MIN_HZ,
    maxHz,
    hzToU,
    uToHz,
    axis(sr) {
      return { binHz: sr / 512 };
    },
    analyze(excerpt, sr) {
      const len = excerpt.channels[0].length;
      const frames = Math.max(1, Math.floor((len - 512) / 128) + 1);
      const K = 257;
      const re = new Float32Array(frames * K);
      const im = new Float32Array(frames * K);
      // Place clean tonal peaks at bin 5 (~468 Hz) and bin 10 (~937 Hz)
      for (let m = 0; m < frames; m += 1) {
        re[m * K + 5] = 4.0;
        re[m * K + 10] = 2.0;
        re[m * K + 15] = 1.0;
      }
      return {
        lay: { frames },
        spec: [{ re, im }]
      };
    },
    createFields() {
      return {};
    },
    render() {
      return { channels: [] };
    }
  };
}

test('spectralPaintStampSampler.ts is strict zero-any TS and exports all expected helpers', () => {
  const { source, mod } = loadModules();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  for (const name of [
    'computeStampEdgeFeather',
    'computeStampPlacement',
    'sampleWarpedStamp',
    'parseHexColorRgb',
    'computeStampGhostDimensions',
    'rasterizeStampGhostRgba',
    'shouldTimbreUseDonor',
    'formatTimbreSourceReadout',
    'extractDonorTimbreProfile',
    'extractStampTimbreProfile'
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('computeStampEdgeFeather matches hard/50%/100% smoothstep curve', () => {
  const { mod } = loadModules();
  assert.equal(mod.computeStampEdgeFeather(0, 0, 0), 1);
  assert.equal(mod.computeStampEdgeFeather(0.5, 0.5, 0.5), 1);
  assert.equal(mod.computeStampEdgeFeather(0.25, 0.5, 0.5), 1);
  assert.equal(mod.computeStampEdgeFeather(0, 0.5, 0.5), 0);
  assert.ok(Math.abs(mod.computeStampEdgeFeather(0.125, 0.5, 0.5) - 0.5) < 1e-6);
  assert.ok(Math.abs(mod.computeStampEdgeFeather(0.125, 0.125, 0.5) - 0.25) < 1e-6);
  assert.ok(Math.abs(mod.computeStampEdgeFeather(0.25, 0.5, 1.0) - 0.5) < 1e-6);
});

test('computeStampPlacement and sampleWarpedStamp handle identity, laneLocked uRaw, warp, and motif flip', () => {
  const { mod, warp } = loadModules();
  const core = makeFakeCore(128);
  const W = 16;
  const H = 16;
  const data = new Float32Array(W * H);
  const grain = new Float32Array(W * H);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      data[y * W + x] = x < W / 2 ? 1.0 : 0.1;
      grain[y * W + x] = 0.85;
    }
  }
  const stamp = { width: W, height: H, data, grainData: grain, uPerRow: null, natU: null };
  const xf = { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 };
  const idWarp = warp.compileStampWarp(null);

  const plLocked = mod.computeStampPlacement(
    stamp,
    { u: 0.99, uRaw: 1.22, laneLocked: true },
    false,
    xf,
    idWarp,
    48000,
    core
  );
  assert.equal(plLocked.u, 1.22);
  assert.equal(plLocked.ex, 8);
  assert.equal(plLocked.ey, 8);

  const out = {};
  const leftVal = mod.sampleWarpedStamp(-4, 0, plLocked, idWarp, stamp, xf, 0, out);
  const rightVal = mod.sampleWarpedStamp(4, 0, plLocked, idWarp, stamp, xf, 0, out);
  assert.ok(leftVal > 0.95 && rightVal < 0.15);
  assert.ok(Math.abs(out.grain - 0.85) < 1e-6);

  // Motif-only horizontal flip swaps bright side from left to right
  const flippedXf = { sx: 1, sy: 1, rot: 0, fx: -1, fy: 1 };
  const leftFlipped = mod.sampleWarpedStamp(-4, 0, plLocked, idWarp, stamp, flippedXf, 0, null);
  const rightFlipped = mod.sampleWarpedStamp(4, 0, plLocked, idWarp, stamp, flippedXf, 0, null);
  assert.ok(leftFlipped < 0.15 && rightFlipped > 0.95);

  // Warped trapezoid clips top-left outside corner (corners are normalized in [0, 1] space)
  const trapWarp = warp.compileStampWarp({
    A: { x: 0.35, y: 0.0 },
    B: { x: 0.65, y: 0.0 },
    C: { x: 0.0, y: 1.0 },
    D: { x: 1.0, y: 1.0 }
  });
  const plWarp = mod.computeStampPlacement(
    stamp,
    { u: 0.5 },
    false,
    xf,
    trapWarp,
    48000,
    core
  );
  assert.equal(mod.sampleWarpedStamp(-7.4, -7.4, plWarp, trapWarp, stamp, xf, 0, null), 0);
  assert.ok(mod.sampleWarpedStamp(0, 0, plWarp, trapWarp, stamp, xf, 0, null) > 0.2);
});

test('Ghost RGBA rasterizer parses colors, respects bounds, and populates alpha cleanly', () => {
  const { mod, warp } = loadModules();
  assert.deepEqual(Array.from(mod.parseHexColorRgb('#ff8040')), [255, 128, 64]);
  assert.deepEqual(Array.from(mod.parseHexColorRgb('bad')), [112, 216, 227]);

  const W = 8;
  const H = 8;
  const data = new Float32Array(W * H).fill(1.0);
  const idWarp = warp.compileStampWarp(null);
  const dims = mod.computeStampGhostDimensions(W, H, idWarp);
  assert.equal(dims.width, 8);
  assert.equal(dims.height, 8);

  const rgba = new Uint8ClampedArray(W * H * 4);
  mod.rasterizeStampGhostRgba(rgba, W, H, data, W, H, idWarp, 1, 1, 0, [10, 20, 30]);
  assert.equal(rgba[0], 10);
  assert.equal(rgba[1], 20);
  assert.equal(rgba[2], 30);
  assert.equal(rgba[3], 235);

  const stretchedWarp = warp.compileStampWarp({ A: { x: -1.5, y: -1.5 }, D: { x: 1.5, y: 1.5 } });
  const wDims = mod.computeStampGhostDimensions(W, H, stretchedWarp);
  assert.ok(wDims.width >= 24 && wDims.height >= 24);
  const wRgba = new Uint8ClampedArray(wDims.width * wDims.height * 4);
  mod.rasterizeStampGhostRgba(wRgba, wDims.width, wDims.height, data, W, H, stretchedWarp, 1, 1, 0.2, [
    50, 100, 150
  ]);
  const centerIdx = (Math.floor(wDims.height / 2) * wDims.width + Math.floor(wDims.width / 2)) * 4;
  assert.equal(wRgba[centerIdx], 50);
  assert.ok(wRgba[centerIdx + 3] > 180);
});

test('Timbre source resolution, readout formatting, and donor/stamp profile extraction', () => {
  const { mod } = loadModules();
  assert.equal(mod.shouldTimbreUseDonor(false, true, 'atlas'), false);
  assert.equal(mod.shouldTimbreUseDonor(true, true, 'capture'), true);
  assert.equal(mod.shouldTimbreUseDonor(true, false, 'atlas'), false);
  assert.equal(mod.shouldTimbreUseDonor(true, null, 'atlas'), true);
  assert.equal(mod.shouldTimbreUseDonor(true, null, 'capture'), false);

  assert.equal(mod.formatTimbreSourceReadout(null), 'no timbre');
  assert.equal(
    mod.formatTimbreSourceReadout({
      broadband: false,
      breathPct: 0,
      peaks: [1, 2, 3],
      sourceKind: 'donor',
      sourceName: 'BellDonor'
    }),
    'Donor · BellDonor · 3p · tonal'
  );
  assert.equal(
    mod.formatTimbreSourceReadout({
      broadband: true,
      breathPct: 100,
      peaks: [],
      sourceKind: 'stamp',
      sourceName: 'Air'
    }),
    'noise/air'
  );

  const core = makeFakeCore(64);
  const donorProfile = mod.extractDonorTimbreProfile(
    [new Float32Array(2048)],
    48000,
    core,
    'HarmonicBell'
  );
  assert.ok(donorProfile);
  assert.equal(donorProfile.sourceKind, 'donor');
  assert.equal(donorProfile.sourceName, 'HarmonicBell');
  assert.ok(donorProfile.peaks.length >= 2);

  // Synthetic tonal stamp with two clear horizontal partial bands
  const W = 8;
  const H = 64;
  const stampData = new Float32Array(W * H);
  for (let x = 0; x < W; x += 1) {
    stampData[20 * W + x] = 1.0;
    stampData[32 * W + x] = 0.7;
  }
  const stampProfile = mod.extractStampTimbreProfile(
    { width: W, height: H, data: stampData, kind: 'atlas', name: 'DualLine' },
    48000,
    core,
    null
  );
  assert.ok(stampProfile);
  assert.equal(stampProfile.sourceKind, 'stamp');
  assert.equal(stampProfile.sourceName, 'DualLine');
  assert.equal(stampProfile.sr, 48000);
  assert.ok(stampProfile.peaks.length >= 1);
});
