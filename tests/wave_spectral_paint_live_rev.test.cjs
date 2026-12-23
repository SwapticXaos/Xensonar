'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function createSpectralSandbox() {
  const root = {
    Float32Array, Float64Array, Uint8Array, Uint32Array, Int32Array,
    Math, Map, Set, WeakMap, WeakSet, Array, Object, Number, String, Promise, Date, JSON,
    performance: { now: () => Date.now() },
    setTimeout, clearTimeout,
    requestAnimationFrame: fn => setTimeout(fn, 0),
    cancelAnimationFrame: id => clearTimeout(id),
  };
  root.window = root;
  root.globalThis = root;
  root.self = root;
  root.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  vm.runInNewContext(fs.readFileSync('src/post-oct/015d-xen-wave-spaint-core-w01.js', 'utf8'), root);
  vm.runInNewContext(fs.readFileSync('src/post-oct/015d-xen-wave-spectral-w01.js', 'utf8'), root);
  return root;
}

function computeFullSpec(S, asset, range, W, H) {
  S.levels(asset, [asset.leftSamples], range, W, H, { freqView: { lo: 0, hi: 1 } });
  return new Promise(resolve => {
    const tick = () => {
      const pr = S.progress(asset, range, W, H, 1, { lo: 0, hi: 1 });
      if (pr && pr.complete) resolve(S.levels(asset, [asset.leftSamples], range, W, H, { freqView: { lo: 0, hi: 1 } }));
      else setTimeout(tick, 4);
    };
    tick();
  });
}

test('Spectral Paint fixed-PCM Morph Push live preview correlates strongly with rendered spectrum (r > 0.85 and > orig + 0.10)', async () => {
  const root = createSpectralSandbox();
  const P = root.__XenSpectralPaintCore;
  const S = root.__XenWaveSpectral;

  // Same fixed harmonic PCM fixture used by tests/e2e/wave_spectral_paint.cjs
  const sr = 48000;
  const frames = Math.round(sr * 4.5);
  const pcm = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    pcm[i] = 0.22 * Math.sin(2 * Math.PI * 400 * t)
           + 0.24 * Math.sin(2 * Math.PI * 600 * t)
           + 0.22 * Math.sin(2 * Math.PI * 1100 * t)
           + 0.20 * Math.sin(2 * Math.PI * 3000 * t);
  }
  const baseAsset = { channelCount: 1, leftSamples: pcm, monoSamples: pcm, sampleRate: sr, __specStateKey: 'fixed-orig' };
  const W = 800, H = 200;
  const range = { startSec: 0, durationSec: frames / sr };

  const eOrig = await computeFullSpec(S, baseAsset, range, W, H);
  const a = Math.floor(frames * 0.25), b = Math.floor(frames * 0.6);
  const an = P.analyze({ start: 0, channels: [pcm] }, sr, a, b);
  const M = an.lay.frames, R = P.ROWS;
  const gain = new Float32Array(M * R).fill(1);
  const dy = new Float32Array(M * R);
  const dx = new Float32Array(M * R);

  // Morph Push stroke centred on the 600 Hz partial, dragged upward and slightly right
  const u600 = P.hzToU(600, sr);
  const cx = Math.floor(M * 0.5), cy = Math.round(u600 * (R - 1)), radC = 28, radR = 88;
  for (let step = 0; step < 10; step++) {
    const sc = cx + step * 0.6, srw = cy + step * 5.2;
    for (let c = Math.max(0, Math.floor(sc - radC)); c <= Math.min(M - 1, Math.ceil(sc + radC)); c++) {
      for (let r = Math.max(0, Math.floor(srw - radR)); r <= Math.min(R - 1, Math.ceil(srw + radR)); r++) {
        const d = Math.hypot((c - sc) / radC, (r - srw) / radR);
        if (d < 1) {
          const w = (1 - d) ** 2;
          dy[c * R + r] = Math.max(-0.5, Math.min(0.5, dy[c * R + r] + 0.014 * w));
          dx[c * R + r] = Math.max(-400, Math.min(400, dx[c * R + r] + 0.2 * w));
        }
      }
    }
  }

  const out = P.render(an, { gain: [gain], dy: [dy], dx: [dx] }, { engine: 'phase-warp' });
  const work = pcm.slice();
  work.set(out.channels[0], a);
  const rendAsset = { channelCount: 1, leftSamples: work, monoSamples: work, sampleRate: sr, __specStateKey: 'fixed-rend' };
  const eRend = await computeFullSpec(S, rendAsset, range, W, H);

  const lut = S.lutFor(eOrig, 'turquoise', 0);
  const lumOf = lv => {
    const o = new Float32Array(lv.length);
    for (let i = 0; i < lv.length; i++) {
      const col = lut[lv[i]];
      o[i] = 0.3 * (col & 255) + 0.59 * ((col >> 8) & 255) + 0.11 * ((col >> 16) & 255);
    }
    return o;
  };

  const lvOrig = eOrig.levels, lvRend = eRend.levels, lvLive = new Uint8Array(W * H);
  const lay = an.lay, HOP = P.HOP;
  const x0 = Math.floor(a / frames * W), x1 = Math.ceil(b / frames * W);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  for (let x = 0; x < W; x++) {
    const fpos = (x + 0.5) / W * frames;
    const colF = (fpos - (lay.first + P.N / 2)) / HOP;
    const c0 = clamp(Math.floor(colF), 0, M - 1), c1 = Math.min(M - 1, c0 + 1), cf = clamp(colF - c0, 0, 1);
    const tau = (x >= x0 && x < x1) ? P.taper(lay, clamp(Math.round(colF), 0, M - 1)) : 0;
    for (let y = 0; y < H; y++) {
      if (tau <= 0) { lvLive[y * W + x] = lvOrig[y * W + x]; continue; }
      const u = 1 - (y + 0.5) / H, rowF = clamp(u, 0, 1) * (R - 1), r0 = rowF | 0, r1 = Math.min(R - 1, r0 + 1), rf = rowF - r0;
      const dyVal = (dy[c0 * R + r0] * (1 - rf) + dy[c0 * R + r1] * rf) * (1 - cf) + (dy[c1 * R + r0] * (1 - rf) + dy[c1 * R + r1] * rf) * cf;
      const dxVal = (dx[c0 * R + r0] * (1 - rf) + dx[c0 * R + r1] * rf) * (1 - cf) + (dx[c1 * R + r0] * (1 - rf) + dx[c1 * R + r1] * rf) * cf;
      const us = u - dyVal * tau, fs = fpos - dxVal * tau * HOP;
      const xs = (fs / frames * W) | 0, ys = ((1 - us) * H) | 0;
      lvLive[y * W + x] = (xs >= 0 && xs < W && ys >= 0 && ys < H) ? lvOrig[ys * W + xs] : 0;
    }
  }

  const origLum = lumOf(lvOrig), liveLum = lumOf(lvLive), rendLum = lumOf(lvRend);
  const corr = (arrA, arrB) => {
    let mx = 0, my = 0, n = 0;
    for (let x = x0 + 20; x < x1 - 20; x++) for (let y = 4; y < H - 4; y++) { mx += arrA[y * W + x]; my += arrB[y * W + x]; n++; }
    mx /= n; my /= n;
    let sxy = 0, sx = 0, sy = 0;
    for (let x = x0 + 20; x < x1 - 20; x++) for (let y = 4; y < H - 4; y++) {
      const da = arrA[y * W + x] - mx, db = arrB[y * W + x] - my;
      sxy += da * db; sx += da * da; sy += db * db;
    }
    return sxy / Math.sqrt(sx * sy);
  };
  const cLive = corr(liveLum, rendLum), cOrig = corr(origLum, rendLum);
  assert.ok(cLive > 0.85, `expected cLive > 0.85 on fixed harmonic PCM, got ${cLive.toFixed(4)}`);
  assert.ok(cLive > cOrig + 0.1, `expected cLive (${cLive.toFixed(4)}) > cOrig (${cOrig.toFixed(4)}) + 0.10`);
});

test('SpectralPaint livePreviewState couples warp cache to session revision and base spectrogram completion', () => {
  const spaintSrc = require('./helpers/load_section.cjs').readSpaintMain();
  const e2eSrc = fs.readFileSync('tests/e2e/wave_spectral_paint.cjs', 'utf8');

  // Verify revision-coupling implementation in SpectralPaint
  assert.match(spaintSrc, /livePreviewState\(\)\s*\{/);
  assert.match(spaintSrc, /const baseComplete=!!e\.complete;/);
  assert.match(spaintSrc, /const baseKey=e\.version\+'\|'\+\(baseComplete\?1:0\)\+'\|'/);
  assert.match(spaintSrc, /const key=s\.id\+'\|'\+s\.version\+'\|'\+baseKey;/);
  assert.match(spaintSrc, /this\.warp=\{key,baseKey,canvas:cv,x0,x1,H:rh,sessionId:s\.id,version:s\.version,renderedVersion:s\.renderedVersion,baseVersion:e\.version,baseComplete\};/);

  // Execute liveImage + livePreviewState directly on a minimal SpectralPaint instance
  const putCalls = [];
  const fakeCanvas = {
    width: 0,
    height: 0,
    getContext() {
      return {
        putImageData(_img, _x, _y, dx, _dy, dw) {
          putCalls.push({ full: dx === undefined, dx, dw });
        },
      };
    },
  };
  class FakeImageData {
    constructor(w, h) {
      this.width = w;
      this.height = h;
      this.data = new Uint8ClampedArray(w * h * 4);
    }
  }
  const specState = { version: 1, complete: false, renderedComplete: false };
  const W = 64, H = 32;
  const fakeSpec = {
    levels() {
      return {
        key: 'k',
        version: specState.version,
        complete: specState.complete,
        laneH: H,
        levels: new Uint8Array(W * H).fill(100),
      };
    },
    lutFor() {
      const lut = new Uint32Array(256);
      for (let i = 0; i < 256; i++) lut[i] = (255 << 24 | i << 16 | i << 8 | i) >>> 0;
      return lut;
    },
    progress() {
      return { complete: specState.renderedComplete };
    },
  };
  const root = createSpectralSandbox();
  root.__XenWaveSpectral = fakeSpec;
  root.__XenWaveUIW01 = { spectralProfile: () => 'turquoise' };
  root.ImageData = FakeImageData;
  root.document = {
    createElement: tag => tag === 'canvas' ? { ...fakeCanvas } : { style: {}, dataset: {}, append() {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] },
    addEventListener() {},
    removeEventListener() {},
  };
  root.addEventListener = () => {};
  root.removeEventListener = () => {};
  vm.runInNewContext(spaintSrc, root);

  const P = root.__XenSpectralPaintCore;
  const lay = { first: 0, frames: 8, inFirst: 1, inLast: 6 };
  const R = P.ROWS;
  const s = {
    id: 42,
    a: 0,
    b: 4096,
    C: 1,
    sr: 48000,
    lay,
    version: 3,
    renderedVersion: 2,
    baseAsset: { leftSamples: new Float32Array(4096) },
    asset: { leftSamples: new Float32Array(4096) },
    fields: {
      gain: [new Float32Array(lay.frames * R).fill(1)],
      dy: [new Float32Array(lay.frames * R)],
      dx: [new Float32Array(lay.frames * R)],
    },
    liveDirty: { c0: 2, c1: 4 },
  };
  const ed = {
    doc: { frames: 4096, sampleRate: 48000, viewport: { start: 0, end: 4096 }, channels: [new Float32Array(4096)] },
    overlay: {},
    lastSpectralGain: 1,
    options: {
      detailCanvas: {
        width: W,
        height: H,
        style: {},
        addEventListener() {},
        removeEventListener() {},
        getBoundingClientRect: () => ({ left: 0, top: 0, width: W, height: H }),
      },
    },
  };
  const paint = root.__XenSpectralPaint.create(ed);
  paint.session = s;
  paint.undoStack.push({ version: 2 });

  // 1) Partial base spectrogram -> warp built, but synced is false until baseComplete
  const w1 = paint.liveImage(W, H);
  assert.ok(w1);
  assert.equal(w1.version, 3);
  assert.equal(w1.baseComplete, false);
  assert.deepEqual({ ...paint.livePreviewState() }, {
    active: true, sessionId: 42, version: 3, renderedVersion: 2,
    warpSessionId: 42, warpVersion: 3, baseVersion: 1, baseComplete: false, synced: false,
  });

  // 2) Base spectrogram finishes -> baseKey flips, forcing a full redraw & synced === true
  specState.complete = true;
  specState.version = 2;
  s.liveDirty = { c0: 2, c1: 3 }; // even with liveDirty set, baseComplete flip must force full redraw!
  const w2 = paint.liveImage(W, H);
  assert.equal(w2.baseComplete, true);
  assert.equal(putCalls.at(-1).full, true, 'baseComplete transition must trigger a full warp redraw, not incremental strip');
  assert.equal(paint.livePreviewState().synced, true);

  // 3) Render finishes and rendered spectrogram completes -> active flips to false
  s.renderedVersion = 3;
  specState.renderedComplete = true;
  assert.equal(paint.livePreviewState().active, false);

  // 4) E2E test contract: fixed harmonic PCM fixture + revision-coupled live capture + unchanged threshold
  assert.match(e2eSrc, /fixed harmonic partials/);
  assert.match(e2eSrc, /livePreviewState/);
  assert.match(e2eSrc, /cLive>\.75&&cLive>cOrig\+\.1/);
});
