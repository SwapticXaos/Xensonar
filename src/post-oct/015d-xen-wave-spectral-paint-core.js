/* WAVE-SPECTRAL-PAINT-CORE (Gemini-Variante):
   Reiner, DOM-freier DSP- und Edit-Grid-Kern für rückwirkende Spektral-Mal-, Morph- und Stempelwerkzeuge.
   Läuft identisch im dedizierten Blob-Web-Worker (Zone KALT) und in Node-Unit-Tests.

   Eigenschaften:
   - L+iR-gepackte Stereo-Radix-2-FFT (N=2048, Hop=512, periodisches Hann-Fenster, exakte Σw²-COLA-Normierung)
   - Exaktes Dry-Passthrough für unberührte Zeit-Frequenz-Zellen (< -100 dB Rekonstruktionsfehler)
   - Kontinuierliches 2D-Verschiebungsfeld (dx Zeit, dy Log-Frequenz) im logarithmischen Raum (30 Hz … Nyquist)
   - Drei wählbare Resynthese-Engines:
       1. 'phase-warp': entfaltete Momentanfrequenz ω_inst × Frequenzverhältnis + Identity-Peak-Locking
                        + gedämpfte Jacobi-Energieskalierung + Stereo-IPD-Erhalt
       2. 'stn'       : Median-HPSS-Trennung (Harmonic / Percussive / Residual) mit Transientenschutz
       3. 'painterly' : Lokalisiertes Fast Griffin-Lim (FGLA, Randframes fixiert) für weiche malerische Texturen
   - Vollständige Werkzeugpalette: Pinsel, Morph (Push/Expand/Pinch/Shear/Relax), Spray, Stempel (Atlas +
     Wave-Capture mit Drehen/Skalieren/Spiegeln & Chirp-Phase), Blur/Sharpen, Harmonic, Noise, Formant,
     Dodge/Burn, Delay Smear, Threshold, Line, Radierer (Attenuate / Restore). */
(function __xenSpectralPaintCoreModule(root){
'use strict';

const FFT_SIZE = 2048;
const LOG2_N = 11;
const HOP = 512;
const BINS = (FFT_SIZE >> 1) + 1; // 1025
const HALO_FRAMES = 4; // N/Hop = 4 overlaps → >= 4 frames halo each side
const LOG_ROWS = 256;
const MIN_HZ = 30;
const MAX_SESSION_SEC = 20;
const TWO_PI = Math.PI * 2;
const EPS = 1e-12;

function clamp(v, lo, hi){ return v < lo ? lo : v > hi ? hi : v; }
function princarg(a){
  let x = a - Math.round(a / TWO_PI) * TWO_PI;
  if (x > Math.PI) x -= TWO_PI;
  else if (x <= -Math.PI) x += TWO_PI;
  return x;
}

/* ---------- Precomputed FFT tables & periodic Hann window ---------- */
const bitRev = new Uint16Array(FFT_SIZE);
const cosTbl = new Float64Array(FFT_SIZE >> 1);
const sinTbl = new Float64Array(FFT_SIZE >> 1);
const hann = new Float32Array(FFT_SIZE);
const hannSq = new Float32Array(FFT_SIZE);
for (let i = 0; i < FFT_SIZE; i++) {
  let r = 0;
  for (let b = 0; b < LOG2_N; b++) r |= ((i >> b) & 1) << (LOG2_N - 1 - b);
  bitRev[i] = r;
  const w = 0.5 - 0.5 * Math.cos((TWO_PI * i) / FFT_SIZE); // periodic Hann → exact COLA at 75% overlap
  hann[i] = w;
  hannSq[i] = w * w;
}
for (let i = 0; i < (FFT_SIZE >> 1); i++) {
  const ang = (-TWO_PI * i) / FFT_SIZE;
  cosTbl[i] = Math.cos(ang);
  sinTbl[i] = Math.sin(ang);
}

function fftInPlace(re, im, inverse){
  for (let i = 0; i < FFT_SIZE; i++) {
    const j = bitRev[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const sign = inverse ? -1 : 1;
  for (let size = 2; size <= FFT_SIZE; size <<= 1) {
    const half = size >> 1;
    const step = FFT_SIZE / size;
    for (let s = 0; s < FFT_SIZE; s += size) {
      for (let k = 0; k < half; k++) {
        const idx = k * step;
        const c = cosTbl[idx];
        const sn = sinTbl[idx] * sign;
        const a = s + k;
        const b = a + half;
        const tr = re[b] * c - im[b] * sn;
        const ti = re[b] * sn + im[b] * c;
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
  if (inverse) {
    const invN = 1 / FFT_SIZE;
    for (let i = 0; i < FFT_SIZE; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/* ---------- Log-frequency mapping (identical curve to WAVE-SPEC-01) ---------- */
function createLogMap(sampleRate, logRows){
  const rows = logRows || LOG_ROWS;
  const sr = sampleRate || 48000;
  const maxHz = Math.min(20000, sr * 0.49);
  const ratio = maxHz / MIN_HZ;
  const logRatio = Math.log(ratio);
  const binHz = sr / FFT_SIZE;

  const rowToHz = new Float32Array(rows);
  const rowToBin = new Float32Array(rows);
  for (let y = 0; y < rows; y++) {
    const hz = MIN_HZ * Math.pow(ratio, 1 - y / (rows - 1));
    rowToHz[y] = hz;
    rowToBin[y] = clamp(hz / binHz, 0, BINS - 1);
  }
  const binToRow = new Float32Array(BINS);
  for (let k = 0; k < BINS; k++) {
    const hz = Math.max(MIN_HZ, k * binHz);
    const norm = Math.log(Math.min(maxHz, hz) / MIN_HZ) / logRatio;
    binToRow[k] = clamp((1 - norm) * (rows - 1), 0, rows - 1);
  }
  return {
    rows, sampleRate: sr, minHz: MIN_HZ, maxHz, ratio, logRatio, binHz,
    rowToHz, rowToBin, binToRow,
    hzToRow(hz){
      const clamped = clamp(hz, MIN_HZ, maxHz);
      return (1 - Math.log(clamped / MIN_HZ) / logRatio) * (rows - 1);
    },
    rowToFreq(y){
      const ny = clamp(y, 0, rows - 1) / (rows - 1);
      return MIN_HZ * Math.pow(ratio, 1 - ny);
    },
    binToFreq(k){ return k * binHz; }
  };
}

/* ---------- L+iR Complex-Packed Stereo STFT Analysis ---------- */
function analyzeStereo(channels, sampleRate){
  const chCount = Math.min(2, channels.length);
  const len = channels[0].length;
  const sr = sampleRate || 48000;
  const logMap = createLogMap(sr, LOG_ROWS);
  // Pad start/end so first and last samples sit fully inside COLA sum-w^2 coverage
  const pad = FFT_SIZE;
  const totalLen = len + pad * 2;
  const numFrames = Math.max(1, Math.ceil((totalLen - FFT_SIZE) / HOP) + 1);
  const stereo = chCount > 1;

  const reL = new Float32Array(numFrames * BINS);
  const imL = new Float32Array(numFrames * BINS);
  const magL = new Float32Array(numFrames * BINS);
  const phaseL = new Float32Array(numFrames * BINS);
  const instFreqL = new Float32Array(numFrames * BINS);

  const reR = stereo ? new Float32Array(numFrames * BINS) : null;
  const imR = stereo ? new Float32Array(numFrames * BINS) : null;
  const magR = stereo ? new Float32Array(numFrames * BINS) : null;
  const phaseR = stereo ? new Float32Array(numFrames * BINS) : null;
  const instFreqR = stereo ? new Float32Array(numFrames * BINS) : null;
  const ipd = stereo ? new Float32Array(numFrames * BINS) : null;

  const bufRe = new Float64Array(FFT_SIZE);
  const bufIm = new Float64Array(FFT_SIZE);
  const srcL = channels[0];
  const srcR = stereo ? channels[1] : null;
  const omegaBin = new Float64Array(BINS);
  for (let k = 0; k < BINS; k++) omegaBin[k] = (TWO_PI * k) / FFT_SIZE;

  let rmsSq = 0;
  for (let i = 0; i < len; i++) rmsSq += srcL[i] * srcL[i];
  const refRms = Math.sqrt(rmsSq / Math.max(1, len));
  // Full-scale sine has bin magnitude ≈ FFT_SIZE/4 (512); keep a musical -18 dBFS floor even on silence
  const refMagScale = Math.max(FFT_SIZE * 0.045, refRms * (FFT_SIZE * 0.28));

  for (let m = 0; m < numFrames; m++) {
    const start = m * HOP - pad;
    for (let i = 0; i < FFT_SIZE; i++) {
      const idx = start + i;
      const w = hann[i];
      if (idx >= 0 && idx < len) {
        bufRe[i] = srcL[idx] * w;
        bufIm[i] = stereo ? srcR[idx] * w : 0;
      } else {
        bufRe[i] = 0;
        bufIm[i] = 0;
      }
    }
    fftInPlace(bufRe, bufIm, false);
    const off = m * BINS;
    const prevOff = (m - 1) * BINS;

    if (stereo) {
      for (let k = 0; k < BINS; k++) {
        const nk = k === 0 ? 0 : FFT_SIZE - k;
        const zr = bufRe[k], zi = bufIm[k];
        const cr = bufRe[nk], ci = bufIm[nk];
        const lr = 0.5 * (zr + cr);
        const li = 0.5 * (zi - ci);
        const rr = 0.5 * (zi + ci);
        const ri = 0.5 * (-zr + cr);

        reL[off + k] = lr; imL[off + k] = li;
        reR[off + k] = rr; imR[off + k] = ri;

        const ml = Math.hypot(lr, li);
        const mr = Math.hypot(rr, ri);
        const pl = Math.atan2(li, lr);
        const pr = Math.atan2(ri, rr);

        magL[off + k] = ml; phaseL[off + k] = pl;
        magR[off + k] = mr; phaseR[off + k] = pr;
        ipd[off + k] = princarg(pr - pl);

        if (m === 0) {
          instFreqL[off + k] = omegaBin[k];
          instFreqR[off + k] = omegaBin[k];
        } else {
          const dL = princarg(pl - phaseL[prevOff + k] - omegaBin[k] * HOP);
          const dR = princarg(pr - phaseR[prevOff + k] - omegaBin[k] * HOP);
          instFreqL[off + k] = omegaBin[k] + dL / HOP;
          instFreqR[off + k] = omegaBin[k] + dR / HOP;
        }
      }
    } else {
      for (let k = 0; k < BINS; k++) {
        const lr = bufRe[k], li = bufIm[k];
        reL[off + k] = lr; imL[off + k] = li;
        const ml = Math.hypot(lr, li);
        const pl = Math.atan2(li, lr);
        magL[off + k] = ml; phaseL[off + k] = pl;
        if (m === 0) {
          instFreqL[off + k] = omegaBin[k];
        } else {
          const dL = princarg(pl - phaseL[prevOff + k] - omegaBin[k] * HOP);
          instFreqL[off + k] = omegaBin[k] + dL / HOP;
        }
      }
    }
  }

  // Useful time column mapping: frame index corresponding to audio sample 0..len-1
  // Center of frame m is at sample: m * HOP - pad + FFT_SIZE/2 = m * HOP - FFT_SIZE/2
  const activeStartFrame = Math.max(0, Math.floor((pad - FFT_SIZE / 2) / HOP)); // = 2
  const activeEndFrame = Math.min(numFrames - 1, Math.ceil((len + pad - FFT_SIZE / 2) / HOP));
  const activeCols = Math.max(1, activeEndFrame - activeStartFrame + 1);

  return {
    sampleRate: sr,
    length: len,
    channels: chCount,
    stereo,
    pad,
    numFrames,
    activeStartFrame,
    activeEndFrame,
    activeCols,
    logMap,
    refMagScale,
    origChannels: channels.map(c => c.slice()),
    reL, imL, magL, phaseL, instFreqL,
    reR, imR, magR, phaseR, instFreqR,
    ipd,
    hpss: null
  };
}

/* ---------- Lazy Median-HPSS Decomposition for S+T+N Mode ---------- */
function medianOf(arr, count){
  // Fast insertion sort on small scratch buffer (count <= 13)
  for (let i = 1; i < count; i++) {
    const v = arr[i];
    let j = i - 1;
    while (j >= 0 && arr[j] > v) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = v;
  }
  return arr[count >> 1];
}

function ensureHPSS(analysis){
  if (analysis.hpss) return analysis.hpss;
  const M = analysis.numFrames;
  const B = BINS;
  const total = M * B;
  const maskH = new Float32Array(total);
  const maskP = new Float32Array(total);
  const magRef = new Float32Array(total);
  if (analysis.stereo) {
    for (let i = 0; i < total; i++) magRef[i] = 0.5 * (analysis.magL[i] + analysis.magR[i]);
  } else {
    magRef.set(analysis.magL);
  }

  const hHalf = 5; // 11-frame horizontal median (harmonic ridges)
  const pHalf = 5; // 11-bin vertical median (percussive broadband bursts)
  const scratch = new Float32Array(13);

  const medH = new Float32Array(total);
  for (let k = 0; k < B; k++) {
    for (let m = 0; m < M; m++) {
      let c = 0;
      const a = Math.max(0, m - hHalf);
      const b = Math.min(M - 1, m + hHalf);
      for (let t = a; t <= b; t++) scratch[c++] = magRef[t * B + k];
      medH[m * B + k] = medianOf(scratch, c);
    }
  }

  for (let m = 0; m < M; m++) {
    const off = m * B;
    for (let k = 0; k < B; k++) {
      let c = 0;
      const a = Math.max(0, k - pHalf);
      const b = Math.min(B - 1, k + pHalf);
      for (let j = a; j <= b; j++) scratch[c++] = magRef[off + j];
      const pVal = medianOf(scratch, c);
      const hVal = medH[off + k];
      const h2 = hVal * hVal;
      const p2 = pVal * pVal;
      const denom = h2 + p2 + 1e-16;
      // Soft Wiener separation with residual headroom
      const ratioH = h2 / denom;
      const ratioP = p2 / denom;
      // Crisp percussive bias only where vertical energy clearly dominates horizontal
      const pWeight = ratioP > 0.55 ? clamp((ratioP - 0.55) / 0.35, 0, 1) * ratioP : ratioP * 0.35;
      const hWeight = ratioH * (1 - pWeight * 0.5);
      maskP[off + k] = pWeight;
      maskH[off + k] = hWeight;
    }
  }
  analysis.hpss = { maskH, maskP };
  return analysis.hpss;
}

/* ---------- Edit Grid Representation ---------- */
function createChannelGrid(cols, rows){
  const n = cols * rows;
  const gain = new Float32Array(n);
  gain.fill(1);
  const addGrain = new Float32Array(n);
  addGrain.fill(0.5);
  return {
    dx: new Float32Array(n),
    dy: new Float32Array(n),
    gain,
    blur: new Float32Array(n),
    addMag: new Float32Array(n),
    addGrain,
    addSlope: new Float32Array(n)
  };
}

function createEditGrid(cols, rows, stereo){
  return {
    cols,
    rows: rows || LOG_ROWS,
    stereo: !!stereo,
    L: createChannelGrid(cols, rows || LOG_ROWS),
    R: stereo ? createChannelGrid(cols, rows || LOG_ROWS) : null,
    dirtyStart: cols,
    dirtyEnd: -1,
    hasEdits: false
  };
}

function resetChannelGrid(g){
  g.dx.fill(0);
  g.dy.fill(0);
  g.gain.fill(1);
  g.blur.fill(0);
  g.addMag.fill(0);
  g.addGrain.fill(0.5);
  g.addSlope.fill(0);
}

function clearEditGrid(grid){
  resetChannelGrid(grid.L);
  if (grid.R) resetChannelGrid(grid.R);
  grid.dirtyStart = grid.cols;
  grid.dirtyEnd = -1;
  grid.hasEdits = false;
}

/* ---------- Tile Snapshot for Fast Unified Stroke Undo/Redo ---------- */
function captureTile(grid, c0, c1){
  const a = clamp(c0, 0, grid.cols - 1);
  const b = clamp(c1, a, grid.cols - 1);
  const rows = grid.rows;
  const start = a * rows;
  const end = (b + 1) * rows;
  const snapCh = ch => ({
    dx: ch.dx.slice(start, end),
    dy: ch.dy.slice(start, end),
    gain: ch.gain.slice(start, end),
    blur: ch.blur.slice(start, end),
    addMag: ch.addMag.slice(start, end),
    addGrain: ch.addGrain.slice(start, end),
    addSlope: ch.addSlope.slice(start, end)
  });
  return {
    c0: a,
    c1: b,
    hasEdits: grid.hasEdits,
    L: snapCh(grid.L),
    R: grid.R ? snapCh(grid.R) : null
  };
}

function restoreTile(grid, tile){
  const rows = grid.rows;
  const start = tile.c0 * rows;
  const copyCh = (dst, src) => {
    dst.dx.set(src.dx, start);
    dst.dy.set(src.dy, start);
    dst.gain.set(src.gain, start);
    dst.blur.set(src.blur, start);
    dst.addMag.set(src.addMag, start);
    dst.addGrain.set(src.addGrain, start);
    dst.addSlope.set(src.addSlope, start);
  };
  copyCh(grid.L, tile.L);
  if (grid.R && tile.R) copyCh(grid.R, tile.R);
  grid.dirtyStart = Math.min(grid.dirtyStart, tile.c0);
  grid.dirtyEnd = Math.max(grid.dirtyEnd, tile.c1);
  grid.hasEdits = recomputeHasEdits(grid);
}

function recomputeHasEdits(grid){
  const check = ch => {
    const n = ch.dx.length;
    for (let i = 0; i < n; i++) {
      if (Math.abs(ch.dx[i]) > 1e-4 || Math.abs(ch.dy[i]) > 1e-4 ||
          Math.abs(ch.gain[i] - 1) > 1e-4 || Math.abs(ch.blur[i]) > 1e-4 ||
          ch.addMag[i] > 1e-4) return true;
    }
    return false;
  };
  return check(grid.L) || (grid.R ? check(grid.R) : false);
}

/* ---------- Brush Falloff & Deterministic Spray PRNG ---------- */
function brushWeight(distNorm, hardness){
  if (distNorm >= 1) return 0;
  const h = clamp(hardness, 0, 1);
  if (distNorm <= h) return 1;
  const t = (distNorm - h) / Math.max(1e-4, 1 - h);
  return 0.5 + 0.5 * Math.cos(Math.PI * t);
}

function hash01(seed){
  let x = (seed | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/* ---------- Tool Application onto EditGrid ---------- */
function targetChannelGrids(grid, channelMode){
  if (!grid.stereo || !grid.R) return [grid.L];
  if (channelMode === 'L') return [grid.L];
  if (channelMode === 'R') return [grid.R];
  return [grid.L, grid.R];
}

function markDirty(grid, c0, c1){
  const a = clamp(Math.floor(c0), 0, grid.cols - 1);
  const b = clamp(Math.ceil(c1), 0, grid.cols - 1);
  if (a < grid.dirtyStart) grid.dirtyStart = a;
  if (b > grid.dirtyEnd) grid.dirtyEnd = b;
  grid.hasEdits = true;
}

/**
 * Apply one dab or segment for any tool directly to `grid`.
 * Coordinates `col` in [0, cols-1], `row` in [0, rows-1] (0 = top/high freq, rows-1 = bottom/low freq).
 */
function applyToolDab(grid, opts){
  const {
    tool, col, row, prevCol = col, prevRow = row,
    size = 18, intensity = 0.7, hardness = 0.5, grain = 0.65,
    channelMode = 'all', invert = false,
    morphSubMode = 'push', eraserSubMode = 'attenuate',
    numHarmonics = 7, harmonicDecay = 0.62, sprayDensity = 0.6,
    seed = 1, logMap = null
  } = opts;

  const cols = grid.cols;
  const rows = grid.rows;
  const chList = targetChannelGrids(grid, channelMode);

  // Convert visual brush size (pixels/units) into grid radii (elliptical proportionality)
  const radRow = Math.max(1.5, size * 0.55);
  const radCol = Math.max(1.2, size * 0.24);
  const inten = clamp(intensity, 0.01, 1);
  const hard = tool === 'hardBrush' ? 0.92 : clamp(hardness, 0, 1);

  const dColDrag = col - prevCol;
  const dRowDrag = row - prevRow; // negative when dragging UP (higher freq)
  const segSteps = Math.max(1, Math.ceil(Math.hypot(dColDrag / Math.max(0.5, radCol * 0.35), dRowDrag / Math.max(0.5, radRow * 0.35))));
  const minC = clamp(Math.floor(Math.min(col, prevCol) - radCol - 2), 0, cols - 1);
  const maxC = clamp(Math.ceil(Math.max(col, prevCol) + radCol + 2), 0, cols - 1);
  const minR = clamp(Math.floor(Math.min(row, prevRow) - radRow - 2), 0, rows - 1);
  const maxR = clamp(Math.ceil(Math.max(row, prevRow) + radRow + 2), 0, rows - 1);

  const stepAlpha = 1 / Math.max(1, Math.sqrt(segSteps));

  for (let s = 0; s < segSteps; s++) {
    const t = segSteps === 1 ? 1 : (s + 1) / segSteps;
    const cx = prevCol + dColDrag * t;
    const cy = prevRow + dRowDrag * t;
    const c0 = clamp(Math.floor(cx - radCol), 0, cols - 1);
    const c1 = clamp(Math.ceil(cx + radCol), 0, cols - 1);
    const r0 = clamp(Math.floor(cy - radRow), 0, rows - 1);
    const r1 = clamp(Math.ceil(cy + radRow), 0, rows - 1);

    if (tool === 'spray') {
      const droplets = Math.max(4, Math.round(18 * sprayDensity * (0.4 + inten)));
      for (let d = 0; d < droplets; d++) {
        const ang = hash01(seed * 97 + s * 31 + d * 13) * TWO_PI;
        const rad = Math.sqrt(hash01(seed * 53 + s * 17 + d * 29));
        const sc = Math.round(cx + Math.cos(ang) * rad * radCol * 1.45);
        const sr = Math.round(cy + Math.sin(ang) * rad * radRow * 1.45);
        if (sc < 0 || sc >= cols || sr < 0 || sr >= rows) continue;
        const idx = sc * rows + sr;
        const amp = inten * (0.35 + 0.65 * hash01(seed * 71 + d * 41));
        for (const ch of chList) {
          if (invert) {
            ch.gain[idx] = Math.max(0, ch.gain[idx] * (1 - amp * 0.7));
            ch.addMag[idx] *= (1 - amp * 0.7);
          } else {
            ch.addMag[idx] = Math.min(2.5, ch.addMag[idx] + amp * 0.65);
            ch.addGrain[idx] = grain;
            ch.addSlope[idx] = 0;
          }
        }
      }
      continue;
    }

    if (tool === 'harmonicBrush') {
      const baseHz = logMap ? logMap.rowToFreq(cy) : MIN_HZ * Math.pow(20000 / MIN_HZ, 1 - cy / (rows - 1));
      const maxHz = logMap ? logMap.maxHz : 20000;
      const logRatio = Math.log(maxHz / MIN_HZ);
      const hCount = clamp(Math.round(numHarmonics), 1, 16);
      const decay = clamp(harmonicDecay, 0.25, 0.95);
      const lineSlope = Math.abs(dColDrag) > 0.05 ? (-dRowDrag / dColDrag) : 0;
      for (let h = 1; h <= hCount; h++) {
        const hz = baseHz * h;
        if (hz > maxHz) break;
        const hy = (1 - Math.log(hz / MIN_HZ) / logRatio) * (rows - 1);
        const hRadR = Math.max(1.2, radRow * 0.26);
        const hAmp = inten * Math.pow(decay, h - 1) * stepAlpha;
        const hr0 = clamp(Math.floor(hy - hRadR), 0, rows - 1);
        const hr1 = clamp(Math.ceil(hy + hRadR), 0, rows - 1);
        for (let c = c0; c <= c1; c++) {
          const nx = (c - cx) / radCol;
          for (let r = hr0; r <= hr1; r++) {
            const ny = (r - hy) / hRadR;
            const w = brushWeight(Math.hypot(nx, ny), hard);
            if (w <= 0) continue;
            const idx = c * rows + r;
            for (const ch of chList) {
              if (invert) {
                ch.gain[idx] = Math.max(0, ch.gain[idx] * (1 - w * hAmp * 0.8));
                ch.addMag[idx] *= (1 - w * hAmp * 0.8);
              } else {
                ch.addMag[idx] = Math.min(2.5, ch.addMag[idx] + w * hAmp * 0.55);
                ch.addGrain[idx] = Math.max(0.75, grain);
                ch.addSlope[idx] = clamp(lineSlope, -12, 12);
                ch.gain[idx] = Math.min(3.5, ch.gain[idx] + w * hAmp * 0.35);
              }
            }
          }
        }
      }
      continue;
    }

    if (tool === 'formant') {
      // Sculpt a 3-formant vocal resonance cluster around cursor frequency
      const ratios = [1.0, 2.25, 3.6];
      const baseHz = logMap ? logMap.rowToFreq(cy) : MIN_HZ * Math.pow(20000 / MIN_HZ, 1 - cy / (rows - 1));
      const maxHz = logMap ? logMap.maxHz : 20000;
      const logRatio = Math.log(maxHz / MIN_HZ);
      for (let c = c0; c <= c1; c++) {
        const nx = (c - cx) / radCol;
        if (Math.abs(nx) >= 1) continue;
        const wx = brushWeight(Math.abs(nx), hard);
        for (let r = 0; r < rows; r++) {
          let peakW = 0;
          for (let f = 0; f < ratios.length; f++) {
            const hz = baseHz * ratios[f];
            if (hz > maxHz) continue;
            const fy = (1 - Math.log(hz / MIN_HZ) / logRatio) * (rows - 1);
            const dist = Math.abs(r - fy) / Math.max(4, radRow * (0.45 + f * 0.12));
            if (dist < 1) peakW = Math.max(peakW, brushWeight(dist, 0.25));
          }
          const idx = c * rows + r;
          const effect = wx * inten * 0.32 * stepAlpha;
          for (const ch of chList) {
            if (invert) {
              ch.gain[idx] = clamp(ch.gain[idx] * (1 - peakW * effect * 1.4), 0.05, 4);
            } else {
              const target = peakW > 0.05 ? 1 + peakW * 1.6 : 0.45;
              ch.gain[idx] = clamp(ch.gain[idx] + (target - ch.gain[idx]) * effect, 0.08, 3.5);
            }
          }
        }
      }
      continue;
    }

    if (tool === 'delaySmear') {
      // Repeat & trail spectral boost forward in time from cursor column
      const tapStep = Math.max(2, Math.round(radCol * 1.4));
      const taps = 5;
      for (let c = c0; c <= c1; c++) {
        const nx = (c - cx) / radCol;
        for (let r = r0; r <= r1; r++) {
          const ny = (r - cy) / radRow;
          const w = brushWeight(Math.hypot(nx, ny), hard);
          if (w <= 0) continue;
          for (let tap = 1; tap <= taps; tap++) {
            const tc = c + tap * tapStep;
            if (tc >= cols) break;
            const decay = Math.pow(0.68, tap) * inten * w;
            const idx = tc * rows + r;
            for (const ch of chList) {
              if (invert) {
                ch.dx[idx] *= (1 - decay * 0.5);
                ch.blur[idx] *= (1 - decay * 0.5);
              } else {
                // Pull earlier spectral content forward in time + gentle smear
                ch.dx[idx] = clamp(ch.dx[idx] + tap * tapStep * decay * 0.35, -cols * 0.4, cols * 0.4);
                ch.blur[idx] = clamp(ch.blur[idx] + decay * 0.35, -1, 1);
                ch.gain[idx] = clamp(ch.gain[idx] + decay * 0.25, 0, 3.5);
              }
            }
            markDirty(grid, tc, tc);
          }
        }
      }
      continue;
    }

    const lineSlope = Math.abs(dColDrag) > 0.05 ? (-dRowDrag / dColDrag) : 0;
    for (let c = c0; c <= c1; c++) {
      const nx = (c - cx) / radCol;
      for (let r = r0; r <= r1; r++) {
        const ny = (r - cy) / radRow;
        const dist = Math.hypot(nx, ny);
        const w = brushWeight(dist, hard);
        if (w <= 0) continue;
        const idx = c * rows + r;
        const str = w * inten * stepAlpha;

        for (const ch of chList) {
          switch (tool) {
            case 'brush':
            case 'hardBrush':
            case 'line':
              if (invert) {
                ch.gain[idx] = Math.max(0, ch.gain[idx] * (1 - str * 0.85));
                ch.addMag[idx] = Math.max(0, ch.addMag[idx] * (1 - str * 0.85));
              } else {
                ch.gain[idx] = Math.min(3.5, ch.gain[idx] + str * 0.55);
                ch.addMag[idx] = Math.min(2.5, ch.addMag[idx] + str * 0.52);
                ch.addGrain[idx] = grain;
                ch.addSlope[idx] = clamp(lineSlope, -14, 14);
              }
              break;

            case 'noiseBrush':
              if (invert) {
                ch.gain[idx] = Math.max(0, ch.gain[idx] * (1 - str * 0.75));
              } else {
                ch.addMag[idx] = Math.min(2.2, ch.addMag[idx] + str * 0.48);
                ch.addGrain[idx] = 0.05; // silky broadband noise phase
                ch.addSlope[idx] = 0;
              }
              break;

            case 'eraser':
              if (eraserSubMode === 'restore' || invert) {
                const k = clamp(str * 1.15, 0, 1);
                ch.dx[idx] *= (1 - k);
                ch.dy[idx] *= (1 - k);
                ch.blur[idx] *= (1 - k);
                ch.addMag[idx] *= (1 - k);
                ch.gain[idx] = ch.gain[idx] + (1 - ch.gain[idx]) * k;
              } else {
                const atten = clamp(1 - str * 1.25, 0, 1);
                ch.gain[idx] *= atten;
                ch.addMag[idx] *= atten;
                if (ch.gain[idx] < 0.015) ch.gain[idx] = 0;
              }
              break;

            case 'dodgeBurn':
              if (invert) {
                ch.gain[idx] = clamp(ch.gain[idx] * (1 - str * 0.65), 0.02, 4);
              } else {
                ch.gain[idx] = clamp(ch.gain[idx] * (1 + str * 0.85), 0.02, 4);
              }
              break;

            case 'blurSharpen': {
              const dir = invert ? -1 : 1;
              ch.blur[idx] = clamp(ch.blur[idx] + dir * str * 0.65, -1, 1);
              break;
            }

            case 'threshold':
              if (invert) {
                ch.gain[idx] = clamp(ch.gain[idx] + (1 - ch.gain[idx]) * str, 0, 4);
              } else {
                // Encodes local soft-gate strength via low gain (refined during synth if needed)
                ch.gain[idx] = clamp(ch.gain[idx] * (1 - str * 0.72), 0, 4);
              }
              break;

            case 'morph': {
              const mode = invert && morphSubMode === 'expand' ? 'pinch'
                : invert && morphSubMode === 'pinch' ? 'expand'
                : invert && morphSubMode === 'push' ? 'relax'
                : morphSubMode;
              const maxShiftRow = rows * 0.55; // up to ~5 octaves
              const maxShiftCol = Math.min(cols * 0.45, 96);

              if (mode === 'push') {
                // Dragging UP means dRowDrag < 0 → positive dy (pitch UP!)
                // Dragging RIGHT means dColDrag > 0 → positive dx (delay/shift right!)
                const pushY = -dRowDrag * w * inten * 0.85;
                const pushX = dColDrag * w * inten * 0.65;
                ch.dy[idx] = clamp(ch.dy[idx] + pushY, -maxShiftRow, maxShiftRow);
                ch.dx[idx] = clamp(ch.dx[idx] + pushX, -maxShiftCol, maxShiftCol);
              } else if (mode === 'expand') {
                // Upper part of brush (r < cy → ny < 0) pushed UP (+dy); lower part (r > cy → ny > 0) pushed DOWN (-dy)!
                const radialPush = -ny * w * inten * radRow * 0.22 * stepAlpha;
                ch.dy[idx] = clamp(ch.dy[idx] + radialPush, -maxShiftRow, maxShiftRow);
              } else if (mode === 'pinch') {
                // Pulls upper frequencies DOWN and lower frequencies UP toward cursor center
                const radialPull = ny * w * inten * radRow * 0.22 * stepAlpha;
                ch.dy[idx] = clamp(ch.dy[idx] + radialPull, -maxShiftRow, maxShiftRow);
              } else if (mode === 'shear') {
                // Rotational swirl in time×log-freq space (tilts transients into chirps & curves harmonics!)
                const swirlDir = invert ? -1 : 1;
                const sY = nx * swirlDir * w * inten * radRow * 0.20 * stepAlpha;
                const sX = -ny * swirlDir * w * inten * radCol * 0.20 * stepAlpha;
                ch.dy[idx] = clamp(ch.dy[idx] + sY, -maxShiftRow, maxShiftRow);
                ch.dx[idx] = clamp(ch.dx[idx] + sX, -maxShiftCol, maxShiftCol);
              } else if (mode === 'relax') {
                const k = clamp(str * 0.9, 0, 1);
                ch.dx[idx] *= (1 - k);
                ch.dy[idx] *= (1 - k);
              }
              break;
            }
          }
        }
      }
    }
  }

  markDirty(grid, minC, maxC);
  return { c0: minC, c1: maxC };
}

/* ---------- Affine Stamp Application (Forge Atlas + Captured Wave Patch) ---------- */
/**
 * Applies a 2D raster stamp { width, height, data, grainData } onto `grid` with rotation, scaleX/Y, flipX/Y.
 * Physical sizing: baseSpanSec × baseSpanOctaves so stamps feel musically consistent at any zoom.
 */
function applyStamp(grid, opts){
  const {
    stamp, col, row,
    sampleRate = 48000, logMap,
    scaleX = 1, scaleY = 1, rotationDeg = 0, flipX = false, flipY = false,
    intensity = 0.85, grain = 0.65, blendMode = 'add', channelMode = 'all', invert = false
  } = opts;
  if (!stamp || !stamp.data || !stamp.width || !stamp.height) return null;

  const cols = grid.cols;
  const rows = grid.rows;
  const map = logMap || createLogMap(sampleRate, rows);
  const framesPerSec = sampleRate / HOP;
  const rowsPerOctave = (rows - 1) * (Math.LN2 / map.logRatio);

  // Physical base size of a stamp: ~0.65 s wide × ~2.2 octaves tall (or captured native dimensions!)
  const baseCols = stamp.nativeCols ? stamp.nativeCols : Math.max(6, Math.round(0.65 * framesPerSec));
  const baseRows = stamp.nativeRows ? stamp.nativeRows : Math.max(10, Math.round(2.2 * rowsPerOctave));
  const halfW = Math.max(2, baseCols * clamp(scaleX, 0.15, 4) * 0.5);
  const halfH = Math.max(2, baseRows * clamp(scaleY, 0.15, 4) * 0.5);

  const rad = (rotationDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  // Bounding box of rotated stamp in grid coordinates
  const bbW = Math.ceil(Math.abs(halfW * cosA) + Math.abs(halfH * sinA)) + 1;
  const bbH = Math.ceil(Math.abs(halfW * sinA) + Math.abs(halfH * cosA)) + 1;
  const c0 = clamp(Math.floor(col - bbW), 0, cols - 1);
  const c1 = clamp(Math.ceil(col + bbW), 0, cols - 1);
  const r0 = clamp(Math.floor(row - bbH), 0, rows - 1);
  const r1 = clamp(Math.ceil(row + bbH), 0, rows - 1);

  const chList = targetChannelGrids(grid, channelMode);
  const sw = stamp.width, sh = stamp.height;
  const sData = stamp.data, sGrain = stamp.grainData;
  const inten = clamp(intensity, 0.05, 1.5);

  // Honest Chirp slope induced by stamp rotation: horizontal ridge tilted by `rad` changes row by -tan(rad) per unit col
  const chirpSlope = Math.abs(Math.cos(rad)) > 0.15
    ? clamp((-Math.sin(rad) * halfH) / Math.max(1, Math.cos(rad) * halfW), -14, 14)
    : (Math.sin(rad) >= 0 ? -14 : 14);

  for (let c = c0; c <= c1; c++) {
    const dc = c - col;
    for (let r = r0; r <= r1; r++) {
      const dr = r - row;
      // Rotate into normalized stamp space [-1, +1]
      const uRot = (dc * cosA + dr * sinA) / halfW;
      const vRot = (-dc * sinA + dr * cosA) / halfH;
      if (uRot < -1 || uRot > 1 || vRot < -1 || vRot > 1) continue;

      let u = (uRot + 1) * 0.5;
      let v = (vRot + 1) * 0.5;
      if (flipX) u = 1 - u;
      if (flipY) v = 1 - v;

      // Bilinear sample from stamp raster
      const fx = clamp(u * (sw - 1), 0, sw - 1);
      const fy = clamp(v * (sh - 1), 0, sh - 1);
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
      const tx = fx - x0, ty = fy - y0;

      const v00 = sData[y0 * sw + x0], v10 = sData[y0 * sw + x1];
      const v01 = sData[y1 * sw + x0], v11 = sData[y1 * sw + x1];
      const amp = ((v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty);
      if (amp <= 0.004) continue;

      let gVal = grain;
      if (sGrain && sGrain.length === sData.length) {
        const g00 = sGrain[y0 * sw + x0], g10 = sGrain[y0 * sw + x1];
        const g01 = sGrain[y1 * sw + x0], g11 = sGrain[y1 * sw + x1];
        const sg = ((g00 * (1 - tx) + g10 * tx) * (1 - ty) + (g01 * (1 - tx) + g11 * tx) * ty);
        gVal = clamp(0.5 * sg + 0.5 * grain, 0, 1);
      }

      // Edge feather (5% border) prevents rectangular click seams
      const edgeU = Math.min(u, 1 - u) * 20;
      const edgeV = Math.min(v, 1 - v) * 20;
      const feather = clamp(Math.min(edgeU, edgeV), 0, 1);
      const eff = amp * inten * feather;
      const idx = c * rows + r;

      for (const ch of chList) {
        if (invert) {
          ch.gain[idx] = Math.max(0, ch.gain[idx] * (1 - eff * 0.9));
          ch.addMag[idx] *= (1 - eff * 0.9);
        } else if (blendMode === 'imprint') {
          // Carves / modulates existing audio with the rotated stamp contour
          const targetGain = clamp(0.15 + eff * 2.4, 0.05, 3.8);
          ch.gain[idx] = clamp(ch.gain[idx] * (1 - feather * 0.55) + targetGain * (feather * 0.55), 0.04, 3.8);
          ch.addMag[idx] = Math.min(2.5, ch.addMag[idx] + eff * 0.16);
          ch.addGrain[idx] = gVal;
          ch.addSlope[idx] = chirpSlope;
        } else {
          // Additive spectral energy with honest Chirp-slope phase guidance
          ch.addMag[idx] = Math.min(2.8, ch.addMag[idx] + eff * 1.15);
          ch.addGrain[idx] = gVal;
          ch.addSlope[idx] = chirpSlope;
        }
      }
    }
  }

  markDirty(grid, c0, c1);
  return { c0, c1 };
}

/* ---------- Wave-Capture Stamp Extraction ---------- */
function capturePatchFromAnalysis(analysis, c0, c1, r0, r1, channelMode){
  const colStart = clamp(Math.min(c0, c1), 0, analysis.activeCols - 1);
  const colEnd = clamp(Math.max(c0, c1), colStart + 1, analysis.activeCols - 1);
  const rowStart = clamp(Math.min(r0, r1), 0, LOG_ROWS - 1);
  const rowEnd = clamp(Math.max(r0, r1), rowStart + 2, LOG_ROWS - 1);

  const w = Math.max(4, Math.min(96, Math.round(colEnd - colStart + 1)));
  const h = Math.max(8, Math.min(128, Math.round(rowEnd - rowStart + 1)));
  const data = new Float32Array(w * h);
  const grainData = new Float32Array(w * h);
  const { logMap, activeStartFrame, magL, magR, stereo } = analysis;
  const useR = stereo && channelMode === 'R';
  const useBoth = stereo && channelMode !== 'L' && channelMode !== 'R';

  let maxVal = 1e-6;
  for (let y = 0; y < h; y++) {
    const gr = rowStart + (y / Math.max(1, h - 1)) * (rowEnd - rowStart);
    const binF = logMap.rowToBin[clamp(Math.round(gr), 0, LOG_ROWS - 1)];
    const k0 = Math.floor(binF), k1 = Math.min(BINS - 1, k0 + 1), kf = binF - k0;
    for (let x = 0; x < w; x++) {
      const gc = colStart + (x / Math.max(1, w - 1)) * (colEnd - colStart);
      const frame = clamp(Math.round(activeStartFrame + gc), 0, analysis.numFrames - 1);
      const off = frame * BINS;
      let m;
      if (useBoth) {
        const ml = magL[off + k0] * (1 - kf) + magL[off + k1] * kf;
        const mr = magR[off + k0] * (1 - kf) + magR[off + k1] * kf;
        m = 0.5 * (ml + mr);
      } else {
        const src = useR ? magR : magL;
        m = src[off + k0] * (1 - kf) + src[off + k1] * kf;
      }
      data[y * w + x] = m;
      if (m > maxVal) maxVal = m;
    }
  }
  const invMax = 1 / maxVal;
  for (let i = 0; i < data.length; i++) {
    // Gentle sqrt compression preserves rich overtone detail inside captured stamp
    const norm = Math.sqrt(clamp(data[i] * invMax, 0, 1));
    data[i] = norm;
    grainData[i] = clamp(0.45 + 0.5 * norm, 0, 1);
  }
  return {
    id: 'captured-' + Date.now(),
    label: 'Wave Capture',
    width: w,
    height: h,
    nativeCols: colEnd - colStart + 1,
    nativeRows: rowEnd - rowStart + 1,
    data,
    grainData
  };
}

/* ---------- Helper: Sample Log-Edit-Grid at Linear STFT (col, bin) ---------- */
function sampleGridLinear(chGrid, col, rowF, cols, rows){
  const c = clamp(col, 0, cols - 1);
  const r0 = Math.floor(rowF);
  const r1 = Math.min(rows - 1, r0 + 1);
  const rf = rowF - r0;
  const i0 = c * rows + r0;
  const i1 = c * rows + r1;
  return {
    dx: chGrid.dx[i0] * (1 - rf) + chGrid.dx[i1] * rf,
    dy: chGrid.dy[i0] * (1 - rf) + chGrid.dy[i1] * rf,
    gain: chGrid.gain[i0] * (1 - rf) + chGrid.gain[i1] * rf,
    blur: chGrid.blur[i0] * (1 - rf) + chGrid.blur[i1] * rf,
    addMag: chGrid.addMag[i0] * (1 - rf) + chGrid.addMag[i1] * rf,
    addGrain: chGrid.addGrain[i0] * (1 - rf) + chGrid.addGrain[i1] * rf,
    addSlope: chGrid.addSlope[i0] * (1 - rf) + chGrid.addSlope[i1] * rf
  };
}

/* ---------- Helper: Bilinear Sample of Source STFT Magnitude & InstFreq ---------- */
function sampleSourceSTFT(magArr, instArr, phaseArr, frameF, binF, numFrames){
  const f0 = clamp(Math.floor(frameF), 0, numFrames - 1);
  const f1 = Math.min(numFrames - 1, f0 + 1);
  const tf = clamp(frameF - f0, 0, 1);
  const k0 = clamp(Math.floor(binF), 0, BINS - 1);
  const k1 = Math.min(BINS - 1, k0 + 1);
  const kf = clamp(binF - k0, 0, 1);

  const o0 = f0 * BINS, o1 = f1 * BINS;
  const m00 = magArr[o0 + k0], m10 = magArr[o0 + k1];
  const m01 = magArr[o1 + k0], m11 = magArr[o1 + k1];
  const mag = (m00 * (1 - kf) + m10 * kf) * (1 - tf) + (m01 * (1 - kf) + m11 * kf) * tf;

  // Pick nearest strong bin for instantaneous frequency (avoids averaging uncorrelated bin frequencies)
  const nearF = tf < 0.5 ? o0 : o1;
  const nearK = m00 >= m10 ? k0 : k1;
  const instFreq = instArr[nearF + nearK];
  const phase = phaseArr[nearF + nearK];
  return { mag, instFreq, phase };
}

/* ---------- Helper: Exact COLA Overlap-Add Stereo ISTFT over Frame Range ---------- */
function overlapAddRange(analysis, synReL, synImL, synReR, synImR, fStart, fEnd){
  const len = analysis.length;
  const pad = analysis.pad;
  const stereo = analysis.stereo;
  const outL = analysis.origChannels[0].slice();
  const outR = stereo ? analysis.origChannels[1].slice() : null;

  // Compute exact sample span influenced by [fStart .. fEnd]
  const sampStart = Math.max(0, fStart * HOP - pad);
  const sampEnd = Math.min(len, fEnd * HOP - pad + FFT_SIZE);
  const spanLen = Math.max(0, sampEnd - sampStart);
  if (spanLen === 0) return stereo ? [outL, outR] : [outL];

  const accL = new Float64Array(spanLen);
  const accR = stereo ? new Float64Array(spanLen) : null;
  const norm = new Float64Array(spanLen);

  // Include boundary frames overlapping sampStart..sampEnd so COLA sum(w^2) is 100% uniform everywhere
  const loopStart = Math.max(0, fStart - HALO_FRAMES);
  const loopEnd = Math.min(analysis.numFrames - 1, fEnd + HALO_FRAMES);
  const bufRe = new Float64Array(FFT_SIZE);
  const bufIm = new Float64Array(FFT_SIZE);

  for (let m = loopStart; m <= loopEnd; m++) {
    const inSyn = m >= fStart && m <= fEnd;
    const off = m * BINS;
    const sOff = (m - fStart) * BINS;
    const rL = inSyn ? synReL : analysis.reL;
    const iL = inSyn ? synImL : analysis.imL;
    const base = inSyn ? sOff : off;

    if (stereo) {
      const rR = inSyn ? synReR : analysis.reR;
      const iR = inSyn ? synImR : analysis.imR;
      // Pack L + iR into a single complex spectrum Z[k] = L[k] + i*R[k]
      bufRe[0] = rL[base];
      bufIm[0] = rR[base];
      const nyq = FFT_SIZE >> 1;
      bufRe[nyq] = rL[base + nyq];
      bufIm[nyq] = rR[base + nyq];
      for (let k = 1; k < nyq; k++) {
        const lr = rL[base + k], li = iL[base + k];
        const rr = rR[base + k], ri = iR[base + k];
        bufRe[k] = lr - ri;
        bufIm[k] = li + rr;
        const nk = FFT_SIZE - k;
        bufRe[nk] = lr + ri;
        bufIm[nk] = -li + rr;
      }
      fftInPlace(bufRe, bufIm, true);
    } else {
      bufRe[0] = rL[base];
      bufIm[0] = 0;
      const nyq = FFT_SIZE >> 1;
      bufRe[nyq] = rL[base + nyq];
      bufIm[nyq] = 0;
      for (let k = 1; k < nyq; k++) {
        const lr = rL[base + k], li = iL[base + k];
        bufRe[k] = lr; bufIm[k] = li;
        bufRe[FFT_SIZE - k] = lr; bufIm[FFT_SIZE - k] = -li;
      }
      fftInPlace(bufRe, bufIm, true);
    }

    const frameOrigin = m * HOP - pad;
    const i0 = Math.max(0, sampStart - frameOrigin);
    const i1 = Math.min(FFT_SIZE, sampEnd - frameOrigin);
    for (let i = i0; i < i1; i++) {
      const dst = frameOrigin + i - sampStart;
      const w = hann[i];
      accL[dst] += bufRe[i] * w;
      if (stereo) accR[dst] += bufIm[i] * w;
      norm[dst] += hannSq[i];
    }
  }

  // Smooth short boundary blend (64 samples) only if strictly inside file bounds
  const fade = Math.min(64, spanLen >> 2);
  for (let i = 0; i < spanLen; i++) {
    const n = norm[i] > 1e-9 ? 1 / norm[i] : 0;
    let vL = accL[i] * n;
    let vR = stereo ? accR[i] * n : 0;
    if (!Number.isFinite(vL)) vL = 0;
    if (!Number.isFinite(vR)) vR = 0;
    // Soft safety limiter only above +6 dBFS to guarantee finite, non-exploding output
    if (Math.abs(vL) > 2.0) vL = Math.tanh(vL * 0.5) * 2.0;
    if (stereo && Math.abs(vR) > 2.0) vR = Math.tanh(vR * 0.5) * 2.0;

    let blend = 1;
    if (fade > 0 && sampStart > 0 && i < fade) blend = (i + 0.5) / fade;
    else if (fade > 0 && sampEnd < len && i >= spanLen - fade) blend = (spanLen - i - 0.5) / fade;

    const idx = sampStart + i;
    outL[idx] = outL[idx] * (1 - blend) + vL * blend;
    if (stereo) outR[idx] = outR[idx] * (1 - blend) + vR * blend;
  }

  return stereo ? [outL, outR] : [outL];
}

/* ---------- Core Synthesis Engine (Phase-Warp | S+T+N | Painterly) ---------- */
function synthesize(analysis, grid, opts){
  const {
    mode = 'phase-warp',
    channelMode = 'all',
    transientProtect = 0.85,
    fglaIterations = 10,
    dirtyStart = 0,
    dirtyEnd = grid.cols - 1
  } = opts || {};

  if (!grid.hasEdits) {
    return analysis.origChannels.map(c => c.slice());
  }

  const M = analysis.numFrames;
  const cols = grid.cols;
  const rows = grid.rows;
  const logMap = analysis.logMap;
  const stereo = analysis.stereo;
  const stereoLinked = stereo && channelMode === 'all';
  const refMag = analysis.refMagScale;

  // Convert dirty grid columns into STFT frame indices with >= 4 frames halo
  const cA = clamp(Math.floor(dirtyStart), 0, cols - 1);
  const cB = clamp(Math.ceil(dirtyEnd), cA, cols - 1);
  const fStart = clamp(analysis.activeStartFrame + cA - HALO_FRAMES, 0, M - 1);
  const fEnd = clamp(analysis.activeStartFrame + cB + HALO_FRAMES, fStart, M - 1);
  const synFrames = fEnd - fStart + 1;

  const synReL = new Float32Array(synFrames * BINS);
  const synImL = new Float32Array(synFrames * BINS);
  const synReR = stereo ? new Float32Array(synFrames * BINS) : null;
  const synImR = stereo ? new Float32Array(synFrames * BINS) : null;

  // Track which frames/bins were actually touched so Dry Passthrough is 100% exact
  const targetMagL = new Float32Array(synFrames * BINS);
  const targetMagR = stereo ? new Float32Array(synFrames * BINS) : null;
  const editedMask = new Uint8Array(synFrames * BINS);

  // Lazy HPSS masks if S+T+N selected
  const hpss = mode === 'stn' ? ensureHPSS(analysis) : null;
  const tProt = clamp(transientProtect, 0, 1);

  // Precompute session edge taper (smooth fade of edit effect over 2 outer columns of session)
  const edgeTaper = col => {
    if (cols <= 6) return 1;
    const d = Math.min(col, cols - 1 - col);
    return d >= 2 ? 1 : (d + 0.5) / 2.5;
  };

  // Phase accumulators per channel across the synthesized frame range
  const prevPhaseL = new Float64Array(BINS);
  const prevPhaseR = stereo ? new Float64Array(BINS) : null;
  const seedFrame = Math.max(0, fStart - 1);
  for (let k = 0; k < BINS; k++) {
    prevPhaseL[k] = analysis.phaseL[seedFrame * BINS + k];
    if (stereo) prevPhaseR[k] = analysis.phaseR[seedFrame * BINS + k];
  }

  // Scratch buffers per frame
  const workMagL = new Float32Array(BINS);
  const workMagR = stereo ? new Float32Array(BINS) : null;
  const workInstL = new Float64Array(BINS);
  const workInstR = stereo ? new Float64Array(BINS) : null;
  const workSrcPhaseL = new Float64Array(BINS);
  const workSrcPhaseR = stereo ? new Float64Array(BINS) : null;
  const workRatioL = new Float64Array(BINS);
  const workRatioR = stereo ? new Float64Array(BINS) : null;
  const workIpd = stereo ? new Float64Array(BINS) : null;
  const workDry = new Uint8Array(BINS);
  const workBlurL = new Float32Array(BINS);
  const workBlurR = stereo ? new Float32Array(BINS) : null;
  const workAddL = new Float32Array(BINS);
  const workAddR = stereo ? new Float32Array(BINS) : null;
  const workGrainL = new Float32Array(BINS);
  const workGrainR = stereo ? new Float32Array(BINS) : null;
  const workSlopeL = new Float32Array(BINS);
  const workSlopeR = stereo ? new Float32Array(BINS) : null;
  const isPeak = new Uint8Array(BINS);

  const synthChannelPhase = (
    m, synOff, magArr, instArr, srcPhaseArr, ratioArr, addArr, grainArr, slopeArr,
    prevPh, outRe, outIm, origRe, origIm, hpssPercMag, hpssPercRe, hpssPercIm
  ) => {
    // 1. Identify local spectral peaks for Identity Peak-Locking (Laroche & Dolson)
    isPeak.fill(0);
    for (let k = 2; k < BINS - 2; k++) {
      const v = magArr[k];
      if (v > 1e-7 && v >= magArr[k - 1] && v >= magArr[k + 1] && v >= magArr[k - 2] && v >= magArr[k + 2]) {
        isPeak[k] = 1;
      }
    }

    // 2. Advance phase at peaks via unwrapped instantaneous frequency × local ratio
    const newPh = new Float64Array(BINS);
    for (let k = 0; k < BINS; k++) {
      if (workDry[k]) {
        newPh[k] = Math.atan2(origIm[m * BINS + k], origRe[m * BINS + k]);
        continue;
      }
      const adv = HOP * ratioArr[k] * instArr[k];
      newPh[k] = princarg(prevPh[k] + adv);
    }

    // 3. Zero-phase-centered Peak-Locking: adjacent bins of a Hann-windowed partial centered at N/2
    //    MUST alternate by π*(k - bestP) to add constructively at the window center without AM sidebands!
    let lastPeak = -10;
    for (let k = 1; k < BINS - 1; k++) {
      if (isPeak[k]) {
        lastPeak = k;
        continue;
      }
      if (workDry[k]) continue;
      // Find nearest peak within radius 4
      let bestP = -1, bestD = 5;
      if (k - lastPeak < bestD) { bestP = lastPeak; bestD = k - lastPeak; }
      for (let j = 1; j < bestD && k + j < BINS; j++) {
        if (isPeak[k + j]) { bestP = k + j; bestD = j; break; }
      }
      if (bestP >= 0) {
        const halfShift = Math.PI * (k - bestP);
        newPh[k] = princarg(newPh[bestP] + halfShift);
      }
    }

    // 4. Write complex output (exact dry passthrough OR phase-warped + additive/grain + optional S+T+N percussive restore)
    for (let k = 0; k < BINS; k++) {
      const gOff = m * BINS + k;
      if (workDry[k]) {
        outRe[synOff + k] = origRe[gOff];
        outIm[synOff + k] = origIm[gOff];
        prevPh[k] = newPh[k];
        continue;
      }

      const warpMag = magArr[k];
      let re = warpMag * Math.cos(newPh[k]);
      let im = warpMag * Math.sin(newPh[k]);

      // Additive / Stamped energy with Grain-controlled phase (Tonal Chirp vs Noisy Cloud)
      const aMag = addArr[k];
      if (aMag > 1e-6) {
        const g = clamp(grainArr[k], 0, 1);
        // Chirp-adjusted bin omega: slope shifts instantaneous frequency smoothly across hops
        const slopeHzRatio = Math.pow(2, clamp(slopeArr[k], -14, 14) / 36);
        const omegaChirp = clamp(((TWO_PI * k) / FFT_SIZE) * (0.85 + 0.15 * slopeHzRatio), 0, Math.PI);
        const tonalPh = princarg(prevPh[k] + HOP * omegaChirp);
        const randPh = (hash01(m * 1315423911 + k * 2654435761) - 0.5) * TWO_PI;
        const addPh = princarg(tonalPh + princarg(randPh - tonalPh) * (1 - g));
        re += aMag * Math.cos(addPh);
        im += aMag * Math.sin(addPh);
        // Update accumulator phase smoothly toward combined output phase
        newPh[k] = Math.atan2(im, re);
      }

      // S+T+N transient protection: add shielded percussive complex component back crisply
      if (hpssPercMag && hpssPercMag[k] > 1e-7) {
        re += hpssPercRe[k];
        im += hpssPercIm[k];
      }

      outRe[synOff + k] = re;
      outIm[synOff + k] = im;
      prevPh[k] = newPh[k];
    }
  };

  const percMagL = mode === 'stn' ? new Float32Array(BINS) : null;
  const percReL = mode === 'stn' ? new Float32Array(BINS) : null;
  const percImL = mode === 'stn' ? new Float32Array(BINS) : null;
  const percMagR = mode === 'stn' && stereo ? new Float32Array(BINS) : null;
  const percReR = mode === 'stn' && stereo ? new Float32Array(BINS) : null;
  const percImR = mode === 'stn' && stereo ? new Float32Array(BINS) : null;

  for (let m = fStart; m <= fEnd; m++) {
    const synIdx = m - fStart;
    const synOff = synIdx * BINS;
    const colRaw = m - analysis.activeStartFrame;
    const inGrid = colRaw >= 0 && colRaw < cols;
    const taper = inGrid ? edgeTaper(colRaw) : 0;

    if (!inGrid) {
      // Outside active session grid → exact original complex frame
      const o = m * BINS;
      for (let k = 0; k < BINS; k++) {
        synReL[synOff + k] = analysis.reL[o + k];
        synImL[synOff + k] = analysis.imL[o + k];
        targetMagL[synOff + k] = analysis.magL[o + k];
        prevPhaseL[k] = analysis.phaseL[o + k];
        if (stereo) {
          synReR[synOff + k] = analysis.reR[o + k];
          synImR[synOff + k] = analysis.imR[o + k];
          targetMagR[synOff + k] = analysis.magR[o + k];
          prevPhaseR[k] = analysis.phaseR[o + k];
        }
      }
      continue;
    }

    // Pass 1: Backward-warp & collect magnitudes / blur / additive per bin
    let prevSrcBinL = 0, prevSrcBinR = 0;
    for (let k = 0; k < BINS; k++) {
      const rowF = logMap.binToRow[k];
      const gL = sampleGridLinear(grid.L, colRaw, rowF, cols, rows);
      const gR = stereo ? sampleGridLinear(grid.R, colRaw, rowF, cols, rows) : gL;

      const dxL = gL.dx * taper, dyL = gL.dy * taper;
      const gainL = 1 + (gL.gain - 1) * taper;
      const blurL = gL.blur * taper;
      const addL = gL.addMag * taper * refMag;

      const dxR = gR.dx * taper, dyR = gR.dy * taper;
      const gainR = 1 + (gR.gain - 1) * taper;
      const blurR = gR.blur * taper;
      const addR = gR.addMag * taper * refMag;

      const dryL = Math.abs(dxL) < 1e-4 && Math.abs(dyL) < 1e-4 &&
                   Math.abs(gainL - 1) < 1e-4 && Math.abs(blurL) < 1e-4 && addL < 1e-5;
      const dryR = !stereo || (Math.abs(dxR) < 1e-4 && Math.abs(dyR) < 1e-4 &&
                   Math.abs(gainR - 1) < 1e-4 && Math.abs(blurR) < 1e-4 && addR < 1e-5);

      const isDry = dryL && dryR;
      workDry[k] = isDry ? 1 : 0;
      editedMask[synOff + k] = isDry ? 0 : 1;

      const gOff = m * BINS + k;
      if (isDry) {
        workMagL[k] = analysis.magL[gOff];
        workInstL[k] = analysis.instFreqL[gOff];
        workSrcPhaseL[k] = analysis.phaseL[gOff];
        workRatioL[k] = 1;
        workBlurL[k] = 0;
        workAddL[k] = 0;
        prevSrcBinL = k;
        if (stereo) {
          workMagR[k] = analysis.magR[gOff];
          workInstR[k] = analysis.instFreqR[gOff];
          workSrcPhaseR[k] = analysis.phaseR[gOff];
          workRatioR[k] = 1;
          workBlurR[k] = 0;
          workAddR[k] = 0;
          workIpd[k] = analysis.ipd[gOff];
          prevSrcBinR = k;
        }
        if (percMagL) { percMagL[k] = 0; if (percMagR) percMagR[k] = 0; }
        continue;
      }

      // Compute backward-warped source coordinates in log-frequency space
      // Positive dy = pitch UP → read from LOWER frequency (higher row index: rowF + dy)
      const srcRowL = clamp(rowF + dyL, 0, rows - 1);
      const srcHzL = logMap.rowToFreq(srcRowL);
      const tgtHz = Math.max(MIN_HZ, k * logMap.binHz);
      const srcBinL = clamp(srcHzL / logMap.binHz, 0, BINS - 1);
      const srcFrameL = clamp(m - dxL, 0, M - 1);

      // Damped Jacobian energy compensation: prevents holes when stretching & clipping when compressing
      const dSrcBinL = k > 0 ? Math.abs(srcBinL - prevSrcBinL) : 1;
      prevSrcBinL = srcBinL;
      const jacL = clamp(Math.sqrt(Math.max(0.25, dSrcBinL)), 0.62, 1.65);

      const sampL = sampleSourceSTFT(analysis.magL, analysis.instFreqL, analysis.phaseL, srcFrameL, srcBinL, M);
      let baseMagL = sampL.mag * jacL;

      // S+T+N transient protection
      if (hpss) {
        const pMask = hpss.maskP[gOff] * tProt;
        // Direct eraser attenuation still removes transients; morphing shields them!
        const pGain = Math.min(1, gainL);
        percMagL[k] = analysis.magL[gOff] * pMask * pGain;
        percReL[k] = analysis.reL[gOff] * pMask * pGain;
        percImL[k] = analysis.imL[gOff] * pMask * pGain;
        baseMagL *= (1 - pMask);
      }

      workMagL[k] = baseMagL * gainL;
      workInstL[k] = sampL.instFreq;
      workSrcPhaseL[k] = sampL.phase;
      workRatioL[k] = clamp(tgtHz / Math.max(MIN_HZ, srcHzL), 0.125, 8.0);
      workBlurL[k] = blurL;
      workAddL[k] = addL;
      workGrainL[k] = gL.addGrain;
      workSlopeL[k] = gL.addSlope;

      if (stereo) {
        const srcRowR = clamp(rowF + dyR, 0, rows - 1);
        const srcHzR = logMap.rowToFreq(srcRowR);
        const srcBinR = clamp(srcHzR / logMap.binHz, 0, BINS - 1);
        const srcFrameR = clamp(m - dxR, 0, M - 1);
        const dSrcBinR = k > 0 ? Math.abs(srcBinR - prevSrcBinR) : 1;
        prevSrcBinR = srcBinR;
        const jacR = clamp(Math.sqrt(Math.max(0.25, dSrcBinR)), 0.62, 1.65);

        const sampR = sampleSourceSTFT(analysis.magR, analysis.instFreqR, analysis.phaseR, srcFrameR, srcBinR, M);
        let baseMagR = sampR.mag * jacR;
        if (hpss) {
          const pMask = hpss.maskP[gOff] * tProt;
          const pGain = Math.min(1, gainR);
          percMagR[k] = analysis.magR[gOff] * pMask * pGain;
          percReR[k] = analysis.reR[gOff] * pMask * pGain;
          percImR[k] = analysis.imR[gOff] * pMask * pGain;
          baseMagR *= (1 - pMask);
        }
        workMagR[k] = baseMagR * gainR;
        workInstR[k] = sampR.instFreq;
        workSrcPhaseR[k] = sampR.phase;
        workRatioR[k] = clamp(tgtHz / Math.max(MIN_HZ, srcHzR), 0.125, 8.0);
        workBlurR[k] = blurR;
        workAddR[k] = addR;
        workGrainR[k] = gR.addGrain;
        workSlopeR[k] = gR.addSlope;
        // Preserve original Inter-Channel Phase Difference from source coordinate
        const sfIdx = clamp(Math.round(srcFrameL), 0, M - 1) * BINS + clamp(Math.round(srcBinL), 0, BINS - 1);
        workIpd[k] = analysis.ipd[sfIdx];
      }
    }

    // Pass 2: Local Spectral Blur / Sharpen along frequency axis where blur != 0
    const applyLocalBlur = (magArr, blurArr) => {
      let any = false;
      for (let k = 0; k < BINS; k++) if (Math.abs(blurArr[k]) > 1e-3) { any = true; break; }
      if (!any) return;
      const copy = magArr.slice();
      for (let k = 2; k < BINS - 2; k++) {
        const b = blurArr[k];
        if (Math.abs(b) < 1e-3) continue;
        const avg = (copy[k - 2] + 2 * copy[k - 1] + 3 * copy[k] + 2 * copy[k + 1] + copy[k + 2]) / 9;
        if (b > 0) {
          magArr[k] = copy[k] * (1 - b) + avg * b;
        } else {
          // Unsharp mask sharpening
          const sharp = copy[k] + (copy[k] - avg) * (-b) * 1.65;
          magArr[k] = Math.max(0, sharp);
        }
      }
    };
    applyLocalBlur(workMagL, workBlurL);
    if (stereo) applyLocalBlur(workMagR, workBlurR);

    // Save target magnitudes for Painterly (FGLA) mode
    for (let k = 0; k < BINS; k++) {
      targetMagL[synOff + k] = workMagL[k] + workAddL[k] + (percMagL ? percMagL[k] : 0);
      if (stereo) targetMagR[synOff + k] = workMagR[k] + workAddR[k] + (percMagR ? percMagR[k] : 0);
    }

    // Pass 3: Phase-Warp Synthesis (also serves as warm initial phase for Painterly FGLA!)
    synthChannelPhase(
      m, synOff, workMagL, workInstL, workSrcPhaseL, workRatioL, workAddL, workGrainL, workSlopeL,
      prevPhaseL, synReL, synImL, analysis.reL, analysis.imL, percMagL, percReL, percImL
    );

    if (stereo) {
      if (stereoLinked) {
        // Stereo IPD Preservation: Right channel inherits Left synthesized phase + source IPD
        for (let k = 0; k < BINS; k++) {
          const gOff = m * BINS + k;
          if (workDry[k]) {
            synReR[synOff + k] = analysis.reR[gOff];
            synImR[synOff + k] = analysis.imR[gOff];
            prevPhaseR[k] = analysis.phaseR[gOff];
            continue;
          }
          const phL = Math.atan2(synImL[synOff + k], synReL[synOff + k]);
          const phR = princarg(phL + workIpd[k]);
          let re = workMagR[k] * Math.cos(phR);
          let im = workMagR[k] * Math.sin(phR);
          if (workAddR[k] > 1e-6) {
            // Subtle stereo width for noisy additive textures, locked center for tonal
            const jitter = (1 - clamp(workGrainR[k], 0, 1)) * (hash01(m * 997 + k * 7919) - 0.5) * 1.4;
            const aPh = princarg(phL + jitter);
            re += workAddR[k] * Math.cos(aPh);
            im += workAddR[k] * Math.sin(aPh);
          }
          if (percMagR && percMagR[k] > 1e-7) {
            re += percReR[k];
            im += percImR[k];
          }
          synReR[synOff + k] = re;
          synImR[synOff + k] = im;
          prevPhaseR[k] = Math.atan2(im, re);
        }
      } else {
        // Independent L or R editing: synthesize R independently
        synthChannelPhase(
          m, synOff, workMagR, workInstR, workSrcPhaseR, workRatioR, workAddR, workGrainR, workSlopeR,
          prevPhaseR, synReR, synImR, analysis.reR, analysis.imR, percMagR, percReR, percImR
        );
      }
    }
  }

  /* ---------- Mode 3: Painterly — Localized Fast Griffin-Lim (FGLA) with Pinned Halo ---------- */
  if (mode === 'painterly') {
    const iters = clamp(fglaIterations, 4, 18);
    const momentum = 0.82;
    const prevIterReL = synReL.slice();
    const prevIterImL = synImL.slice();
    const prevIterReR = stereo ? synReR.slice() : null;
    const prevIterImR = stereo ? synImR.slice() : null;

    // Local time buffer strictly spanning [fStart .. fEnd]
    const localSamples = (synFrames - 1) * HOP + FFT_SIZE;
    const timeL = new Float64Array(localSamples);
    const timeR = stereo ? new Float64Array(localSamples) : null;
    const normBuf = new Float64Array(localSamples);
    const bufRe = new Float64Array(FFT_SIZE);
    const bufIm = new Float64Array(FFT_SIZE);
    const nyq = FFT_SIZE >> 1;

    // Precompute COLA denominator for local block
    for (let s = 0; s < synFrames; s++) {
      const o = s * HOP;
      for (let i = 0; i < FFT_SIZE; i++) normBuf[o + i] += hannSq[i];
    }

    for (let it = 0; it < iters; it++) {
      timeL.fill(0);
      if (stereo) timeR.fill(0);

      // 1. ISTFT of current estimate into local buffer
      for (let s = 0; s < synFrames; s++) {
        const sOff = s * BINS;
        if (stereo) {
          bufRe[0] = synReL[sOff]; bufIm[0] = synReR[sOff];
          bufRe[nyq] = synReL[sOff + nyq]; bufIm[nyq] = synReR[sOff + nyq];
          for (let k = 1; k < nyq; k++) {
            const lr = synReL[sOff + k], li = synImL[sOff + k];
            const rr = synReR[sOff + k], ri = synImR[sOff + k];
            bufRe[k] = lr - ri; bufIm[k] = li + rr;
            bufRe[FFT_SIZE - k] = lr + ri; bufIm[FFT_SIZE - k] = -li + rr;
          }
        } else {
          bufRe[0] = synReL[sOff]; bufIm[0] = 0;
          bufRe[nyq] = synReL[sOff + nyq]; bufIm[nyq] = 0;
          for (let k = 1; k < nyq; k++) {
            const lr = synReL[sOff + k], li = synImL[sOff + k];
            bufRe[k] = lr; bufIm[k] = li;
            bufRe[FFT_SIZE - k] = lr; bufIm[FFT_SIZE - k] = -li;
          }
        }
        fftInPlace(bufRe, bufIm, true);
        const o = s * HOP;
        for (let i = 0; i < FFT_SIZE; i++) {
          const w = hann[i];
          timeL[o + i] += bufRe[i] * w;
          if (stereo) timeR[o + i] += bufIm[i] * w;
        }
      }

      for (let i = 0; i < localSamples; i++) {
        const inv = normBuf[i] > 1e-9 ? 1 / normBuf[i] : 0;
        timeL[i] *= inv;
        if (stereo) timeR[i] *= inv;
      }

      // 2. Forward STFT + magnitude projection + Fast Griffin-Lim momentum (boundary frames pinned!)
      for (let s = 0; s < synFrames; s++) {
        const m = fStart + s;
        const sOff = s * BINS;
        const gOff = m * BINS;
        // Keep outer 2 boundary frames pinned to original complex STFT for seamless seam!
        const pinned = s < 2 || s >= synFrames - 2;
        if (pinned) continue;

        const o = s * HOP;
        for (let i = 0; i < FFT_SIZE; i++) {
          const w = hann[i];
          bufRe[i] = timeL[o + i] * w;
          bufIm[i] = stereo ? timeR[o + i] * w : 0;
        }
        fftInPlace(bufRe, bufIm, false);

        for (let k = 0; k < BINS; k++) {
          if (!editedMask[sOff + k]) {
            synReL[sOff + k] = analysis.reL[gOff + k];
            synImL[sOff + k] = analysis.imL[gOff + k];
            if (stereo) {
              synReR[sOff + k] = analysis.reR[gOff + k];
              synImR[sOff + k] = analysis.imR[gOff + k];
            }
            continue;
          }
          if (stereo) {
            const nk = k === 0 ? 0 : FFT_SIZE - k;
            const zr = bufRe[k], zi = bufIm[k], cr = bufRe[nk], ci = bufIm[nk];
            const lr = 0.5 * (zr + cr), li = 0.5 * (zi - ci);
            const rr = 0.5 * (zi + ci), ri = 0.5 * (-zr + cr);
            const ml = Math.hypot(lr, li) + EPS;
            const mr = Math.hypot(rr, ri) + EPS;
            const tL = targetMagL[sOff + k], tR = targetMagR[sOff + k];
            const pReL = (lr / ml) * tL, pImL = (li / ml) * tL;
            let pReR, pImR;
            if (stereoLinked) {
              // Keep stereo IPD locked during FGLA!
              const phR = princarg(Math.atan2(pImL, pReL) + analysis.ipd[gOff + k]);
              pReR = tR * Math.cos(phR);
              pImR = tR * Math.sin(phR);
            } else {
              pReR = (rr / mr) * tR;
              pImR = (ri / mr) * tR;
            }
            synReL[sOff + k] = pReL + momentum * (pReL - prevIterReL[sOff + k]);
            synImL[sOff + k] = pImL + momentum * (pImL - prevIterImL[sOff + k]);
            synReR[sOff + k] = pReR + momentum * (pReR - prevIterReR[sOff + k]);
            synImR[sOff + k] = pImR + momentum * (pImR - prevIterImR[sOff + k]);
            prevIterReL[sOff + k] = pReL; prevIterImL[sOff + k] = pImL;
            prevIterReR[sOff + k] = pReR; prevIterImR[sOff + k] = pImR;
          } else {
            const lr = bufRe[k], li = bufIm[k];
            const ml = Math.hypot(lr, li) + EPS;
            const tL = targetMagL[sOff + k];
            const pReL = (lr / ml) * tL, pImL = (li / ml) * tL;
            synReL[sOff + k] = pReL + momentum * (pReL - prevIterReL[sOff + k]);
            synImL[sOff + k] = pImL + momentum * (pImL - prevIterImL[sOff + k]);
            prevIterReL[sOff + k] = pReL; prevIterImL[sOff + k] = pImL;
          }
        }
      }
    }
  }

  return overlapAddRange(analysis, synReL, synImL, synReR, synImR, fStart, fEnd);
}

/* ---------- Built-In Fallback Geometric/Musical Stamps (when Forge Atlas not yet loaded) ---------- */
function createBuiltinStamps(){
  const make = (id, label, fn) => {
    const w = 48, h = 48;
    const data = new Float32Array(w * h);
    const grainData = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const ny = (y / (h - 1)) * 2 - 1;
      for (let x = 0; x < w; x++) {
        const nx = (x / (w - 1)) * 2 - 1;
        const [a, g] = fn(nx, ny);
        data[y * w + x] = clamp(a, 0, 1);
        grainData[y * w + x] = clamp(g, 0, 1);
      }
    }
    return { id, label, width: w, height: h, data, grainData };
  };
  return [
    make('harmonic-comb', 'Harmonic Comb', (x, y) => {
      const env = Math.max(0, 1 - x * x) * Math.max(0, 1 - y * y * 0.85);
      const ridge = Math.pow(0.5 + 0.5 * Math.cos(y * Math.PI * 5), 6);
      return [env * ridge, 0.92];
    }),
    make('chirp-arc', 'Chirp Arc', (x, y) => {
      const d = Math.abs(y - (-0.65 * x + 0.25 * Math.sin(x * Math.PI)));
      const a = Math.exp(-d * d * 42) * Math.max(0, 1 - x * x * 0.9);
      return [a, 0.9];
    }),
    make('bell-ring', 'Resonant Ring', (x, y) => {
      const r = Math.hypot(x, y);
      const a = Math.exp(-Math.pow(r - 0.62, 2) * 38);
      return [a, 0.85];
    }),
    make('spectral-mist', 'Formant Cloud', (x, y) => {
      const r = Math.hypot(x * 0.9, y * 1.15);
      const a = Math.max(0, 1 - r) * (0.6 + 0.4 * Math.cos(y * 7) * Math.cos(x * 5));
      return [a, 0.28];
    }),
    make('prism-chevron', 'Prism Split', (x, y) => {
      const d1 = Math.abs(y - Math.abs(x) * 0.72 + 0.15);
      const d2 = Math.abs(y + Math.abs(x) * 0.72 - 0.15);
      const a = (Math.exp(-d1 * d1 * 55) + Math.exp(-d2 * d2 * 55)) * Math.max(0, 1 - x * x);
      return [a, 0.88];
    })
  ];
}

const API = Object.freeze({
  FFT_SIZE,
  HOP,
  BINS,
  HALO_FRAMES,
  LOG_ROWS,
  MIN_HZ,
  MAX_SESSION_SEC,
  createLogMap,
  analyzeStereo,
  ensureHPSS,
  createEditGrid,
  clearEditGrid,
  captureTile,
  restoreTile,
  recomputeHasEdits,
  applyToolDab,
  applyStamp,
  capturePatchFromAnalysis,
  synthesize,
  createBuiltinStamps
});

if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (root) {
  root.__XenSpectralPaintCore = API;
  root.__XenSpectralPaintCoreFactory = __xenSpectralPaintCoreModule;
}
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
