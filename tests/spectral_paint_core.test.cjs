'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../src/post-oct/015d-xen-wave-spectral-paint-core.js');

const SR = 48000;

function makeSine(len, hz, sr = SR, phase0 = 0, amp = 0.5) {
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = amp * Math.sin(2 * Math.PI * hz * i / sr + phase0);
  return out;
}

function peakFrequencyHz(samples, sr = SR, start = 0, end = samples.length) {
  const N = 4096;
  const mid = Math.floor((start + end) * 0.5);
  const s0 = Math.max(0, Math.min(samples.length - N, mid - (N >> 1)));
  let bestK = 1, bestP = -1;
  // DFT on window (quick direct radix-2 via simple Cooley-Tukey)
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
    re[i] = (samples[s0 + i] || 0) * w;
  }
  for (let i = 0, j = 0; i < N; i++) {
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    let m = N >> 1;
    while (m >= 1 && j >= m) { j -= m; m >>= 1; }
    j += m;
  }
  for (let size = 2; size <= N; size <<= 1) {
    const half = size >> 1;
    const step = -2 * Math.PI / size;
    for (let s = 0; s < N; s += size) {
      for (let k = 0; k < half; k++) {
        const c = Math.cos(step * k), sn = Math.sin(step * k);
        const a = s + k, b = a + half;
        const tr = re[b] * c - im[b] * sn, ti = re[b] * sn + im[b] * c;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
  const mags = new Float64Array(N / 2 + 1);
  for (let k = 1; k <= N / 2; k++) {
    const p = re[k] * re[k] + im[k] * im[k];
    mags[k] = Math.sqrt(p);
    if (p > bestP) { bestP = p; bestK = k; }
  }
  return { hz: (bestK * sr) / N, bin: bestK, mag: mags[bestK], mags, binHz: sr / N };
}

function bandEnergyDb(samples, loHz, hiHz, sr = SR, start = 0, end = samples.length) {
  const spec = peakFrequencyHz(samples, sr, start, end);
  const k0 = Math.max(1, Math.floor(loHz / spec.binHz));
  const k1 = Math.min(spec.mags.length - 1, Math.ceil(hiHz / spec.binHz));
  let e = 0;
  for (let k = k0; k <= k1; k++) e += spec.mags[k] * spec.mags[k];
  return 10 * Math.log10(e + 1e-20);
}

function assertAllFiniteAndBounded(channels, limit = 2.05) {
  for (const ch of channels) {
    for (let i = 0; i < ch.length; i++) {
      assert.ok(Number.isFinite(ch[i]), `non-finite sample at ${i}`);
      assert.ok(Math.abs(ch[i]) <= limit, `sample out of bounds (${ch[i]}) at ${i}`);
    }
  }
}

test('Dry passthrough & COLA reconstruction error is below -100 dB', () => {
  const len = SR; // 1.0 s stereo
  const L = makeSine(len, 440, SR, 0, 0.4);
  const R = makeSine(len, 1320, SR, 0.7, 0.35);
  for (let i = 0; i < len; i++) {
    L[i] += 0.15 * Math.sin(2 * Math.PI * 2100 * i / SR);
    R[i] += 0.15 * Math.sin(2 * Math.PI * 310 * i / SR);
  }
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  // Force synthesis pass with untouched grid by flipping hasEdits=true
  grid.hasEdits = true;
  const out = Core.synthesize(analysis, grid, { mode: 'phase-warp', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  assertAllFiniteAndBounded(out);
  let errSq = 0, sigSq = 0;
  for (let c = 0; c < 2; c++) {
    const src = c === 0 ? L : R;
    for (let i = 0; i < len; i++) {
      const d = out[c][i] - src[i];
      errSq += d * d;
      sigSq += src[i] * src[i];
    }
  }
  const errDb = 10 * Math.log10((errSq + 1e-24) / sigSq);
  assert.ok(errDb < -100, `Expected COLA dry reconstruction < -100 dB, got ${errDb.toFixed(2)} dB`);
});

test('Phase-Warp shifts 440 Hz sine cleanly up by +1 octave to 880 Hz', () => {
  const len = Math.round(SR * 0.8);
  const L = makeSine(len, 440, SR, 0, 0.5);
  const R = makeSine(len, 440, SR, 0, 0.5);
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  const rowsPerOctave = (Core.LOG_ROWS - 1) * (Math.LN2 / analysis.logMap.logRatio);
  // Uniform +1 octave upward shift across the whole grid
  grid.L.dy.fill(rowsPerOctave);
  grid.R.dy.fill(rowsPerOctave);
  grid.hasEdits = true;
  const out = Core.synthesize(analysis, grid, { mode: 'phase-warp', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  assertAllFiniteAndBounded(out);
  const peak = peakFrequencyHz(out[0], SR, Math.round(len * 0.2), Math.round(len * 0.8));
  assert.ok(Math.abs(peak.hz - 880) < 25, `Expected shifted peak near 880 Hz, got ${peak.hz.toFixed(1)} Hz`);
});

test('Opposing dual-band morph (upper band up, lower band down) splits spectrum cleanly without NaN or clipping', () => {
  const len = Math.round(SR * 0.8);
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const v = 0.32 * Math.sin(2 * Math.PI * 300 * i / SR) + 0.32 * Math.sin(2 * Math.PI * 1800 * i / SR);
    L[i] = v; R[i] = v;
  }
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  const midRow = analysis.logMap.hzToRow(750);
  const halfOct = (Core.LOG_ROWS - 1) * (0.5 * Math.LN2 / analysis.logMap.logRatio);
  // Apply opposing morph: upper rows (< midRow) pushed UP (+halfOct), lower rows (> midRow) pushed DOWN (-halfOct)
  for (let c = 0; c < grid.cols; c++) {
    for (let r = 0; r < Core.LOG_ROWS; r++) {
      const idx = c * Core.LOG_ROWS + r;
      const shift = r < midRow ? halfOct : -halfOct;
      grid.L.dy[idx] = shift;
      grid.R.dy[idx] = shift;
    }
  }
  grid.hasEdits = true;
  const out = Core.synthesize(analysis, grid, { mode: 'phase-warp', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  assertAllFiniteAndBounded(out);
  const loBefore = bandEnergyDb(L, 180, 245, SR, len * 0.2, len * 0.8);
  const loAfter = bandEnergyDb(out[0], 180, 245, SR, len * 0.2, len * 0.8);
  const hiBefore = bandEnergyDb(L, 2350, 2750, SR, len * 0.2, len * 0.8);
  const hiAfter = bandEnergyDb(out[0], 2350, 2750, SR, len * 0.2, len * 0.8);
  assert.ok(loAfter > loBefore + 12, `Lower band should move down to ~212 Hz (before=${loBefore.toFixed(1)}, after=${loAfter.toFixed(1)})`);
  assert.ok(hiAfter > hiBefore + 12, `Upper band should move up to ~2545 Hz (before=${hiBefore.toFixed(1)}, after=${hiAfter.toFixed(1)})`);
});

test('Stereo L+R preserves Inter-Channel Phase Difference (IPD) during pitch morph', () => {
  const len = Math.round(SR * 0.6);
  const ipdTarget = Math.PI / 3; // 60 deg phase lead on R
  const L = makeSine(len, 500, SR, 0, 0.45);
  const R = makeSine(len, 500, SR, ipdTarget, 0.45);
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  const shift = (Core.LOG_ROWS - 1) * (0.5 * Math.LN2 / analysis.logMap.logRatio);
  grid.L.dy.fill(shift);
  grid.R.dy.fill(shift);
  grid.hasEdits = true;
  const out = Core.synthesize(analysis, grid, { mode: 'phase-warp', channelMode: 'all', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  assertAllFiniteAndBounded(out);
  // Measure cross-correlation cos(IPD) on middle segment
  let dot = 0, eL = 0, eR = 0;
  for (let i = Math.round(len * 0.25); i < Math.round(len * 0.75); i++) {
    dot += out[0][i] * out[1][i];
    eL += out[0][i] * out[0][i];
    eR += out[1][i] * out[1][i];
  }
  const cosMeasured = dot / Math.sqrt(eL * eR + 1e-12);
  assert.ok(Math.abs(cosMeasured - Math.cos(ipdTarget)) < 0.12,
    `Expected stereo cos(IPD) ≈ ${Math.cos(ipdTarget).toFixed(2)}, got ${cosMeasured.toFixed(2)}`);
});

test('Eraser attenuate removes band deeply and restore returns original cleanly', () => {
  const len = Math.round(SR * 0.6);
  const L = makeSine(len, 880, SR, 0, 0.45);
  const R = L.slice();
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  const row880 = analysis.logMap.hzToRow(880);
  // Erase across the middle
  for (let c = 2; c < grid.cols - 2; c++) {
    Core.applyToolDab(grid, {
      tool: 'eraser', eraserSubMode: 'attenuate',
      col: c, row: row880, size: 32, intensity: 1, hardness: 0.9, channelMode: 'all', logMap: analysis.logMap
    });
  }
  const erased = Core.synthesize(analysis, grid, { mode: 'phase-warp', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  const beforeDb = bandEnergyDb(L, 820, 940, SR, len * 0.25, len * 0.75);
  const afterDb = bandEnergyDb(erased[0], 820, 940, SR, len * 0.25, len * 0.75);
  assert.ok(beforeDb - afterDb > 25, `Expected >25 dB attenuation, got ${(beforeDb - afterDb).toFixed(1)} dB`);

  // Restore over same region
  for (let c = 0; c < grid.cols; c++) {
    Core.applyToolDab(grid, {
      tool: 'eraser', eraserSubMode: 'restore',
      col: c, row: row880, size: 42, intensity: 1, hardness: 1, channelMode: 'all', logMap: analysis.logMap
    });
  }
  const restored = Core.synthesize(analysis, grid, { mode: 'phase-warp', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  const restoredDb = bandEnergyDb(restored[0], 820, 940, SR, len * 0.25, len * 0.75);
  assert.ok(Math.abs(restoredDb - beforeDb) < 1.5, `Expected restored level near original (${beforeDb.toFixed(1)} vs ${restoredDb.toFixed(1)})`);
});

test('S+T+N protects transient sharpness & Painterly FGLA runs fast and stays finite', () => {
  const len = Math.round(SR * 0.6);
  const L = makeSine(len, 440, SR, 0, 0.25);
  // Sharp broadband click transient right in the middle
  const clickIdx = Math.floor(len * 0.5);
  L[clickIdx] += 0.7;
  L[clickIdx + 1] -= 0.35;
  const R = L.slice();
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  const shift = (Core.LOG_ROWS - 1) * (0.4 * Math.LN2 / analysis.logMap.logRatio);
  grid.L.dy.fill(shift);
  grid.R.dy.fill(shift);
  grid.L.blur.fill(0.5);
  grid.R.blur.fill(0.5);
  grid.hasEdits = true;

  const outStn = Core.synthesize(analysis, grid, { mode: 'stn', transientProtect: 0.92, dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  const t0 = performance.now();
  const outPaint = Core.synthesize(analysis, grid, { mode: 'painterly', fglaIterations: 10, dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  const elapsed = performance.now() - t0;

  assertAllFiniteAndBounded(outStn);
  assertAllFiniteAndBounded(outPaint);

  // Measure localized peak around clickIdx (±16 samples)
  let peakStn = 0, peakPaint = 0;
  for (let i = clickIdx - 16; i <= clickIdx + 16; i++) {
    peakStn = Math.max(peakStn, Math.abs(outStn[0][i]));
    peakPaint = Math.max(peakPaint, Math.abs(outPaint[0][i]));
  }
  assert.ok(peakStn > peakPaint * 1.15,
    `Expected S+T+N transient peak (${peakStn.toFixed(3)}) > Painterly (${peakPaint.toFixed(3)})`);
  assert.ok(elapsed < 1200, `Expected localized FGLA to run quickly, took ${elapsed.toFixed(1)} ms`);
});

test('Rotated stamp & wave-capture stamp produce finite sweeping spectral energy', () => {
  const len = Math.round(SR * 0.8);
  const L = makeSine(len, 660, SR, 0, 0.4);
  const R = L.slice();
  const analysis = Core.analyzeStereo([L, R], SR);
  // Capture a patch directly from the 660 Hz wave
  const row660 = analysis.logMap.hzToRow(660);
  const patch = Core.capturePatchFromAnalysis(analysis, 5, 25, row660 - 15, row660 + 15, 'all');
  assert.ok(patch.width >= 4 && patch.height >= 8);

  // Stamp rotated +35° onto silence!
  const silent = [new Float32Array(len), new Float32Array(len)];
  const silentAnalysis = Core.analyzeStereo(silent, SR);
  const grid = Core.createEditGrid(silentAnalysis.activeCols, Core.LOG_ROWS, true);
  Core.applyStamp(grid, {
    stamp: patch, col: Math.floor(grid.cols * 0.5), row: Math.floor(Core.LOG_ROWS * 0.45),
    sampleRate: SR, logMap: silentAnalysis.logMap,
    rotationDeg: 35, scaleX: 1.4, scaleY: 1.3, intensity: 1.0, grain: 0.9, blendMode: 'add'
  });
  const out = Core.synthesize(silentAnalysis, grid, { mode: 'phase-warp', dirtyStart: grid.dirtyStart, dirtyEnd: grid.dirtyEnd });
  assertAllFiniteAndBounded(out);
  let rms = 0;
  for (let i = 0; i < out[0].length; i++) rms += out[0][i] * out[0][i];
  rms = Math.sqrt(rms / out[0].length);
  assert.ok(rms > 0.005, `Expected audible rotated stamp output, got rms=${rms}`);
});

test('Morph Expand dab pushes upper rows up and lower rows down simultaneously', () => {
  const len = Math.round(SR * 0.5);
  const analysis = Core.analyzeStereo([makeSine(len, 440, SR, 0, 0.3), makeSine(len, 440, SR, 0, 0.3)], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  const midRow = 128, midCol = Math.floor(grid.cols * 0.5);
  Core.applyToolDab(grid, {
    tool: 'morph', morphSubMode: 'expand',
    col: midCol, row: midRow, size: 48, intensity: 1.0, hardness: 0.7, channelMode: 'all', logMap: analysis.logMap
  });
  const upperDy = grid.L.dy[midCol * Core.LOG_ROWS + (midRow - 14)]; // lower row index = higher frequency (+dy = pitch UP)
  const lowerDy = grid.L.dy[midCol * Core.LOG_ROWS + (midRow + 14)]; // higher row index = lower frequency (-dy = pitch DOWN)
  assert.ok(upperDy > 0.5, `Expected upper freq row to warp upward (positive dy), got ${upperDy}`);
  assert.ok(lowerDy < -0.5, `Expected lower freq row to warp downward (negative dy), got ${lowerDy}`);
});

test('Horizontal dx time-warp shifts spectral energy in time cleanly', () => {
  const len = Math.round(SR * 0.7);
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  const burstStart = Math.round(SR * 0.2), burstEnd = Math.round(SR * 0.32);
  for (let i = burstStart; i < burstEnd; i++) {
    const env = Math.sin(Math.PI * (i - burstStart) / (burstEnd - burstStart));
    L[i] = R[i] = 0.5 * env * Math.sin(2 * Math.PI * 1000 * i / SR);
  }
  const analysis = Core.analyzeStereo([L, R], SR);
  const grid = Core.createEditGrid(analysis.activeCols, Core.LOG_ROWS, true);
  // Shift burst later by +12 STFT hops (~128 ms): target reads from earlier frame (dx = +12)
  grid.L.dx.fill(12);
  grid.R.dx.fill(12);
  grid.hasEdits = true;
  const out = Core.synthesize(analysis, grid, { mode: 'phase-warp', dirtyStart: 0, dirtyEnd: grid.cols - 1 });
  assertAllFiniteAndBounded(out);
  const centroid = arr => {
    let wSum = 0, tSum = 0;
    for (let i = 0; i < arr.length; i++) { const e = arr[i] * arr[i]; wSum += e; tSum += e * i; }
    return wSum > 0 ? tSum / wSum : 0;
  };
  const cBefore = centroid(L), cAfter = centroid(out[0]);
  assert.ok(cAfter - cBefore > 4000, `Expected time centroid to shift later by >4000 samples, got ${(cAfter - cBefore).toFixed(0)}`);
});

test('Compact tile captureTile and restoreTile undo strokes losslessly', () => {
  const grid = Core.createEditGrid(40, Core.LOG_ROWS, true);
  const snap = Core.captureTile(grid, 10, 22);
  Core.applyToolDab(grid, {
    tool: 'brush', col: 16, row: 100, size: 18, intensity: 0.9, hardness: 0.8, grain: 0.7, channelMode: 'all'
  });
  assert.ok(grid.L.addMag[16 * Core.LOG_ROWS + 100] > 0.1, 'Brush should deposit spectral energy');
  Core.restoreTile(grid, snap);
  assert.strictEqual(grid.L.addMag[16 * Core.LOG_ROWS + 100], 0, 'Tile restore should return cell exactly to 0');
  assert.strictEqual(grid.hasEdits, false, 'hasEdits should reset cleanly when restored to clean state');
});

