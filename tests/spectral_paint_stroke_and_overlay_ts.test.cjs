'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/wave/spectralPaintStrokeAndOverlay.ts');
  const compiled = compileOne(tsPath);
  const box = { Math, Float32Array, Float64Array, Int32Array, Uint8Array, Uint8ClampedArray, Uint32Array, Array, Object, Number, Infinity };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_spectralPaintStrokeAndOverlay
  };
}

test('spectralPaintStrokeAndOverlay.ts is strict zero-any TS and exports all expected kernels', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  for (const name of [
    'computeLassoPolygonMetrics',
    'buildCloneLassoMask',
    'sampleBilinearMask',
    'computeStarWarpShape',
    'computeElasticLiftPlan',
    'rasterizeLayerColorOverlay',
    'rasterizeCompositeFieldOverlay',
    'buildLivePreviewYTable',
    'renderLiveSpectrogramStrip'
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('Lasso polygon metrics, feathered mask rasterizer, and zero-alloc bilinear sampler', () => {
  const { mod } = loadModule();
  const square = [
    { x: 0, y: 0, frame: 1000, u: 0.2 },
    { x: 100, y: 0, frame: 2000, u: 0.2 },
    { x: 100, y: 100, frame: 2000, u: 0.6 },
    { x: 0, y: 100, frame: 1000, u: 0.6 }
  ];
  const m = mod.computeLassoPolygonMetrics(square);
  assert.equal(m.screenArea, 10000);
  assert.ok(Math.abs(m.cf - 1500) < 1e-6);
  assert.ok(Math.abs(m.cu - 0.4) < 1e-6);
  assert.equal(m.f0, 1000);
  assert.equal(m.f1, 2000);
  assert.equal(m.u0, 0.2);
  assert.equal(m.u1, 0.6);

  const R = 32;
  const M = 24;
  const gain = new Float32Array(M * R).fill(1);
  // Erase a single cell inside the lasso and verify the mask respects background gain = 0
  gain[8 * R + 12] = 0;

  const res = mod.buildCloneLassoMask({
    pts: m.pts,
    chans: [0],
    gainChannels: [gain],
    rows: R,
    hop: 128,
    coreN: 512,
    layFirst: 0,
    layFrames: M,
    framesPerPx: 16,
    uPerPx: 0.005,
    hardness: 0.9,
    profile: 'hard'
  });
  assert.ok(res && res.w > 2 && res.h > 2);
  const centerX = (res.w - 1) / 2;
  const centerY = (res.h - 1) / 2;
  const centerVal = mod.sampleBilinearMask(res.mask[0], res.w, res.h, centerX, centerY);
  assert.ok(centerVal > 0.5 && centerVal <= 1, 'interior of lasso has strong positive weight');

  const erasedIdx = (8 - res.c0) * res.h + (12 - res.r0);
  if (8 >= res.c0 && 8 < res.c0 + res.w && 12 >= res.r0 && 12 < res.r0 + res.h) {
    assert.equal(res.mask[0][erasedIdx], 0, 'erased background cell stays 0 in cloned lasso mask');
  }
  assert.equal(mod.sampleBilinearMask(res.mask[0], res.w, res.h, -5, -5), 0);
});

test('Chaos-Stern radial/tempo warp shapes and elastic rubber-band lift plan stay bounded and monotone', () => {
  const { mod } = loadModule();
  const kern = (d, inner) => {
    if (d >= 1) return 0;
    const t = d <= inner ? 0 : (d - inner) / Math.max(1e-6, 1 - inner);
    return 1 - t * t * (3 - 2 * t);
  };

  // Radial star: upper rows move opposite to lower rows around pivot
  const rad = mod.computeStarWarpShape({
    mode: 'radial',
    col: 20,
    row: 64,
    rc: 8,
    rr: 12,
    inner: 0.3,
    dc: 0,
    dr: 20,
    rows: 128,
    frames: 60,
    intensity: 1,
    kernFn: kern
  });
  assert.equal(rad.field, 'dy');
  assert.ok(rad.at(20, 96) > 0, 'above pivot spreads upward');
  assert.ok(rad.at(20, 32) < 0, 'below pivot spreads downward');
  assert.equal(rad.at(20, 64), 0, 'pivot row stays fixed');

  // Tempo star: monotone time map vanishes at outer rim (|d| >= 2*rc)
  const tmp = mod.computeStarWarpShape({
    mode: 'tempo',
    col: 25,
    row: 64,
    rc: 6,
    rr: 10,
    inner: 0.2,
    dc: 4,
    dr: 0,
    rows: 128,
    frames: 60,
    intensity: 1,
    kernFn: kern
  });
  assert.equal(tmp.field, 'dx');
  assert.equal(tmp.at(25, 64), 0, 'center column has zero displacement');
  assert.equal(tmp.at(25 + 12, 64), 0, 'outer rim displacement returns to zero');
  assert.notEqual(tmp.at(25 + 3, 64), 0, 'interior column warps time');

  // Elastic lift plan: tInv is strictly monotone and pinned to identity at [a, bR]
  const lift = mod.computeElasticLiftPlan({
    col: 30,
    row: 40,
    rc: 10,
    r0: 32,
    r1: 48,
    dc: 3,
    dr: 6,
    sx: 1.4,
    sy: 1.2,
    kx: 0.1,
    ky: 0.05,
    rows: 128,
    frames: 80,
    tipKernFn: (d) => kern(d, 0.25)
  });
  assert.equal(lift.tInv(lift.a, 40), lift.a, 'left rim stays attached');
  assert.equal(lift.tInv(lift.bR, 40), lift.bR, 'right rim stays attached');
  assert.equal(lift.phi(lift.a), 0);
  assert.equal(lift.phi(lift.bR), 0);
  let prev = lift.tInv(lift.a, 40);
  for (let tc = lift.a + 1; tc <= lift.bR; tc++) {
    const cur = lift.tInv(tc, 40);
    assert.ok(cur >= prev - 1e-9, `tInv must remain monotone at tc=${tc}`);
    prev = cur;
  }
});

test('Overlay rasterizers and live spectrogram preview strip render expected RGBA/Uint32 pixels', () => {
  const { mod } = loadModule();
  const R = 8;
  const M = 6;
  const gain = new Float32Array(M * R).fill(1);
  const dy = new Float32Array(M * R);
  const dx = new Float32Array(M * R);
  const pin = new Float32Array(M * R);
  const lg = new Float32Array(M * R);
  const lx = new Float32Array(M * R);
  const ly = new Float32Array(M * R);

  // Cell (2, 3): lifted; Cell (3, 4): pinned; Cell (4, 5): cut (gain = 0.2)
  lg[2 * R + 3] = 0.8;
  pin[3 * R + 4] = 0.9;
  gain[4 * R + 5] = 0.2;

  const px = new Uint8ClampedArray(M * R * 4);
  const fields = { gain: [gain], dy: [dy], dx: [dx], pin: [pin], lg: [lg], lx: [lx], ly: [ly] };
  mod.rasterizeCompositeFieldOverlay({
    px,
    fields,
    ch: 0,
    c0: 0,
    c1: M - 1,
    r0: 0,
    r1: R - 1,
    rows: R,
    fxNames: [],
    dnNames: [],
    liftSlots: [['lx', 'ly', 'lg']]
  });
  const at = (c, r) => {
    const o = ((R - 1 - r) * M + c) * 4;
    return [px[o], px[o + 1], px[o + 2], px[o + 3]];
  };
  assert.deepEqual(at(2, 3).slice(0, 3), [103, 232, 249], 'lifted cell renders cyan');
  assert.deepEqual(at(3, 4).slice(0, 3), [99, 102, 241], 'pinned cell renders indigo');
  assert.deepEqual(at(4, 5).slice(0, 3), [244, 63, 94], 'cut cell renders rose');
  assert.equal(at(0, 0)[3], 0, 'untouched cell stays transparent');

  // Layer Color View alpha-over
  mod.rasterizeLayerColorOverlay({
    px,
    layers: [{ fields, rgb: [200, 100, 50], opacity: 1, offsetCols: 0, offsetRows: 0 }],
    ch: 0,
    c0: 0,
    c1: M - 1,
    r0: 0,
    r1: R - 1,
    rows: R,
    frames: M,
    liftSlots: [['lx', 'ly', 'lg']]
  });
  assert.equal(at(4, 5)[0], 200);
  assert.ok(at(4, 5)[3] > 0);
  assert.equal(at(0, 0)[3], 0);

  // Live spectrogram preview strip
  const W = 8;
  const laneH = 8;
  const lut = new Uint32Array(256);
  for (let i = 0; i < 256; i++) lut[i] = ((255 << 24) | (i << 16) | (i << 8) | i) >>> 0;
  const baseLevels = new Uint8Array(W * laneH).fill(120);
  const yt = mod.buildLivePreviewYTable(
    laneH,
    0,
    1,
    R,
    48000,
    512,
    20,
    20000,
    (u) => 20 * Math.pow(1000, u)
  );
  const outPx = new Uint32Array(W * laneH);
  mod.renderLiveSpectrogramStrip({
    px: outPx,
    lut,
    baseLevels,
    fields: { gain: [new Float32Array(M * R).fill(1)], dy: [new Float32Array(M * R)], dx: [new Float32Array(M * R)] },
    yTable: yt,
    lay: { a: 0, b: 2048, first: 0, frames: M, inFirst: 0, inLast: M - 1 },
    rows: R,
    hop: 128,
    coreN: 512,
    taperFn: () => 1,
    W,
    x0: 0,
    ux0: 0,
    ux1: W,
    rw: W,
    lanes: 1,
    channelCount: 1,
    laneH,
    viewStart: 0,
    span: 2048,
    fLo: 0,
    fHi: 1,
    laneFx: [[]],
    laneDn: [[]],
    laneLift: null
  });
  assert.equal(outPx[0], lut[120], 'unmodified field preserves base spectrogram level color');
});
