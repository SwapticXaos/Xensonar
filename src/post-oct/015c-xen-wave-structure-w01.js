/* WAVE-STRUCTURE-01 · Extract Structure & Cross-Breed Audio Alchemist
   Pure offline DSP (no DOM): runs identically in a Web Worker (via workerSource())
   and in Node unit tests.

   Cross-breeds two audio passages:
   - Blueprint (copied clipboard audio B): supplies multi-layer time-varying structure
     (onsets/slices, 6-band dynamics, 2D HPSS tonal/transient split, harmonic ridges,
     64-band log-formant contour).
   - Target (selected passage A): supplies the raw sound matter reorganized along B.

   WS-02: Arrange places native target slices on a bar grid. Hybrid follows
   that same step map during spectral synthesis, with depth set per bar.
   Six spectral modes:
   1. groove    — Groove & Slice Re-Choreograph (concatenative mosaicing + slice rhythm transfer)
   2. skeleton  — Harmonic & Pitch Skeleton Morph (phase-coherent partial transport onto B's chords/melody)
   3. cross     — Spectral Cross-Breed (HPSS tonal × transient hybrid + dynamic formant vocoding)
   4. alchemist — Psychedelic Halo (Noise-to-Grid transmutation + xenharmonic ghost overtones + liquid diffusion)
   5. shatter   — Transient Melt & Spectral Scatter (attack-triggered living freeze & pitch-stepped trails)
   6. mirror    — Spectral Counterpoint & Inversion (negative-space groove + log-frequency harmonic mirror)
*/
(function (global) {
  'use strict';

  function createWaveStructure() {
    const TAU = Math.PI * 2;
    const clamp = (/** @type {number} */ x, /** @type {number} */ lo, /** @type {number} */ hi) => (x < lo ? lo : x > hi ? hi : x);
    const lerp = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
    const db = (x) => Math.pow(10, x / 20);
    const wrap = (/** @type {number} */ a) => {
      let x = a;
      while (x > Math.PI) x -= TAU;
      while (x < -Math.PI) x += TAU;
      return x;
    };

    /* ---------- Canonical FFT & Hann Window (delegated to __XenFFT) ---------- */
    function fftApi() {
      const f = globalThis.__XenFFT;
      if (!f || typeof f.fft !== 'function') throw new Error('FFT engine (__XenFFT) is not available.');
      return f;
    }

    function fftInPlace(/** @type {Float64Array} */ re, /** @type {Float64Array} */ im, /** @type {number} */ N, /** @type {boolean} */ inverse) {
      const api = fftApi();
      if (re.length === N && im.length === N) {
        api.fft(re, im, !!inverse, true);
        return;
      }
      api.fft(re.subarray(0, N), im.subarray(0, N), !!inverse, true);
    }

    function hannWindow(/** @type {number} */ N) {
      return fftApi().hann(N, 'periodic0');
    }

    function hashUnit(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c) {
      let h = (Math.imul((a | 0) + 1, 374761393) + Math.imul((b | 0) + 1, 668265263) + Math.imul((c | 0) + 1, 2147483647)) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }

    function resampleChannel(/** @type {Float32Array} */ ch, fromSr, toSr) {
      if (!fromSr || !toSr || Math.abs(fromSr - toSr) < 0.5) return ch;
      const ratio = fromSr / toSr;
      const outLen = Math.max(1, Math.round(ch.length / ratio));
      const out = new Float32Array(outLen);
      const last = ch.length - 1;
      for (let i = 0; i < outLen; i++) {
        const pos = i * ratio;
        const idx = Math.floor(pos);
        const f = pos - idx;
        const y0 = ch[clamp(idx - 1, 0, last)];
        const y1 = ch[clamp(idx, 0, last)];
        const y2 = ch[clamp(idx + 1, 0, last)];
        const y3 = ch[clamp(idx + 2, 0, last)];
        // Catmull-Rom cubic interpolation
        const c0 = y1;
        const c1 = 0.5 * (y2 - y0);
        const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
        const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
        out[i] = ((c3 * f + c2) * f + c1) * f + c0;
      }
      return out;
    }

    function normalizeChannels(/** @type {Float32Array[]} */ channels, srcSr, targetSr) {
      const list = Array.isArray(channels) ? channels.filter(Boolean) : [];
      if (!list.length) return [new Float32Array(0)];
      return list.slice(0, 2).map((ch) => {
        const f32 = ch instanceof Float32Array ? ch : Float32Array.from(ch);
        return resampleChannel(f32, srcSr, targetSr);
      });
    }

    /* ---------- Live Room Microtonal Grid Frequencies ---------- */
    function buildGridFrequencies(grid, sr) {
      if (!grid || !(grid.rootHz > 0) || !Array.isArray(grid.allowed) || !grid.allowed.length) return null;
      const rootHz = Number(grid.rootHz);
      const period = Number(grid.period) > 100 ? Number(grid.period) : 1200;
      const maxHz = Math.min(16500, sr * 0.46);
      const minHz = 36;
      const out = [];
      for (let oct = -8; oct <= 10; oct++) {
        for (let i = 0; i < grid.allowed.length; i++) {
          const cents = oct * period + Number(grid.allowed[i]);
          const hz = rootHz * Math.pow(2, cents / 1200);
          if (hz >= minHz && hz <= maxHz) out.push(hz);
        }
      }
      if (!out.length) return null;
      out.sort((a, b) => a - b);
      // Deduplicate near-identical frequencies
      const dedup = [out[0]];
      for (let i = 1; i < out.length; i++) {
        if (out[i] > dedup[dedup.length - 1] * 1.002) dedup.push(out[i]);
      }
      return Float64Array.from(dedup);
    }

    function nearestFreq(/** @type {number} */ hz, /** @type {Float64Array} */ sortedHz) {
      if (!sortedHz || !sortedHz.length) return hz;
      let lo = 0;
      let hi = sortedHz.length - 1;
      if (hz <= sortedHz[0]) return sortedHz[0];
      if (hz >= sortedHz[hi]) return sortedHz[hi];
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (sortedHz[mid] <= hz) lo = mid;
        else hi = mid;
      }
      // Compare in log-frequency (cents)
      const dLo = Math.abs(Math.log(hz / sortedHz[lo]));
      const dHi = Math.abs(Math.log(sortedHz[hi] / hz));
      return dLo <= dHi ? sortedHz[lo] : sortedHz[hi];
    }

    /* ---------- Fast small-array median ---------- */
    function medianOf(/** @type {Float64Array} */ buf, /** @type {number} */ len) {
      // Insertion sort on tiny scratch buffer (len <= 11)
      for (let i = 1; i < len; i++) {
        const v = buf[i];
        let j = i - 1;
        while (j >= 0 && buf[j] > v) {
          buf[j + 1] = buf[j];
          j--;
        }
        buf[j + 1] = v;
      }
      return buf[len >> 1];
    }

    /* ---------- STFT Analysis + 2D HPSS + Structural Anatomy ---------- */
    const BAND_EDGES = [20, 120, 320, 900, 2400, 6500, 22000];
    const NUM_BANDS = 6;
    const NUM_FORMANT = 64;

    function buildFormantMap(K, binHz, sr) {
      const minHz = 40;
      const maxHz = Math.min(16000, sr * 0.46);
      const span = Math.log(maxHz / minHz);
      const binToBand = new Float32Array(K);
      /** @type {number[][]} */
      const bandBins = Array.from({ length: NUM_FORMANT }, () => []);
      for (let k = 1; k < K; k++) {
        const hz = k * binHz;
        const u = hz >= minHz ? clamp(Math.log(hz / minHz) / span, 0, 1) : 0;
        const b = u * (NUM_FORMANT - 1);
        binToBand[k] = b;
        bandBins[Math.round(b)].push(k);
      }
      // Guarantee every formant band maps to at least one bin
      for (let r = 0; r < NUM_FORMANT; r++) {
        if (!bandBins[r].length) {
          const hz = minHz * Math.exp((r / (NUM_FORMANT - 1)) * span);
          const k = clamp(Math.round(hz / binHz), 1, K - 1);
          bandBins[r].push(k);
        }
      }
      return { binToBand, bandBins, minHz, maxHz, span };
    }

    function analyseSTFT(/** @type {Float32Array[]} */ channels, sr, /** @type {number} */ N, /** @type {number} */ H) {
      const C = channels.length;
      const len = channels[0].length;
      const K = (N >> 1) + 1;
      const binHz = sr / N;
      const win = hannWindow(N);
      const numFrames = Math.max(1, Math.ceil((len + N) / H));
      const re = new Float64Array(N);
      const im = new Float64Array(N);

      const magL = new Array(numFrames);
      const phL = new Array(numFrames);
      const magR = C > 1 ? new Array(numFrames) : null;
      const phR = C > 1 ? new Array(numFrames) : null;
      const refMag = new Array(numFrames);

      const x0 = channels[0];
      const x1 = C > 1 ? channels[1] : null;

      for (let m = 0; m < numFrames; m++) {
        const s0 = m * H - (N >> 1);
        re.fill(0);
        im.fill(0);
        const i0 = Math.max(0, -s0);
        const i1 = Math.min(N, len - s0);
        for (let i = i0; i < i1; i++) {
          const t = s0 + i;
          const w = win[i];
          re[i] = x0[t] * w;
          if (x1) im[i] = x1[t] * w;
        }
        fftInPlace(re, im, N, false);

        const mL = new Float32Array(K);
        const pL = new Float32Array(K);
        const mR = x1 ? new Float32Array(K) : null;
        const pR = x1 ? new Float32Array(K) : null;
        const rM = new Float32Array(K);

        for (let k = 0; k < K; k++) {
          const j = (N - k) & (N - 1);
          const zr = re[k], zi = im[k], vr = re[j], vi = im[j];
          const lr = 0.5 * (zr + vr);
          const li = 0.5 * (zi - vi);
          const ml = Math.hypot(lr, li);
          mL[k] = ml;
          pL[k] = Math.atan2(li, lr);
          if (x1) {
            const rr = 0.5 * (zi + vi);
            const ri = -0.5 * (zr - vr);
            const mr = Math.hypot(rr, ri);
            /** @type {Float32Array} */ (mR)[k] = mr;
            /** @type {Float32Array} */ (pR)[k] = Math.atan2(ri, rr);
            rM[k] = Math.sqrt(0.5 * (ml * ml + mr * mr));
          } else {
            rM[k] = ml;
          }
        }
        magL[m] = mL;
        phL[m] = pL;
        if (x1) {
          /** @type {any[]} */ (magR)[m] = mR;
          /** @type {any[]} */ (phR)[m] = pR;
        }
        refMag[m] = rM;
      }

      return { C, len, N, H, K, binHz, numFrames, magL, phL, magR, phR, refMag };
    }

    function computeHPSS(refMag, numFrames, K) {
      // Lightweight 2D median HPSS (7-frame horizontal, 7-bin vertical)
      const tonal = new Array(numFrames);
      const scratch = new Float64Array(9);
      const halfT = 3;
      const halfF = 3;
      for (let m = 0; m < numFrames; m++) {
        const mask = new Float32Array(K);
        const cur = refMag[m];
        const m0 = Math.max(0, m - halfT);
        const m1 = Math.min(numFrames - 1, m + halfT);
        for (let k = 0; k < K; k++) {
          let nT = 0;
          for (let t = m0; t <= m1; t++) scratch[nT++] = refMag[t][k];
          const hMed = medianOf(scratch, nT);

          let nF = 0;
          const k0 = Math.max(0, k - halfF);
          const k1 = Math.min(K - 1, k + halfF);
          for (let f = k0; f <= k1; f++) scratch[nF++] = cur[f];
          const vMed = medianOf(scratch, nF);

          const h2 = hMed * hMed;
          const v2 = vMed * vMed;
          mask[k] = h2 + v2 > 1e-24 ? h2 / (h2 + v2) : 0.5;
        }
        tonal[m] = mask;
      }
      return tonal;
    }

    function extractStructureFromSTFT(stft, sr) {
      const { len, N, H, K, binHz, numFrames, refMag } = stft;
      const tonal = computeHPSS(refMag, numFrames, K);
      const fMap = buildFormantMap(K, binHz, sr);

      const bandBins = [];
      for (let b = 0; b < NUM_BANDS; b++) {
        const lo = clamp(Math.floor(BAND_EDGES[b] / binHz), 1, K - 1);
        const hi = clamp(Math.ceil(Math.min(BAND_EDGES[b + 1], sr * 0.48) / binHz), lo, K - 1);
        bandBins.push([lo, hi]);
      }

      const rms = new Float32Array(numFrames);
      const flux = new Float32Array(numFrames);
      const centroid = new Float32Array(numFrames);
      const flatness = new Float32Array(numFrames);
      const f0Hz = new Float32Array(numFrames);
      const bandEnv = new Array(numFrames);
      const formant = new Array(numFrames);
      const peaks = new Array(numFrames);

      const prevLog = new Float32Array(K);
      let maxRms = 1e-12;
      let maxFlux = 1e-12;
      const bandMax = new Float64Array(NUM_BANDS);
      bandMax.fill(1e-12);

      for (let m = 0; m < numFrames; m++) {
        const mag = refMag[m];
        const ton = tonal[m];
        let sum2 = 0;
        let wFreq = 0;
        let wSum = 0;
        let logSum = 0;
        let arithSum = 0;
        let flx = 0;
        let activeBins = 0;

        for (let k = 1; k < K - 1; k++) {
          const v = mag[k];
          const p = v * v;
          sum2 += p;
          const hz = k * binHz;
          if (hz >= 40 && hz <= 14000) {
            wFreq += hz * v;
            wSum += v;
            logSum += Math.log(p + 1e-18);
            arithSum += p;
            activeBins++;
          }
          const lm = Math.log1p(600 * v / N);
          const d = lm - prevLog[k];
          if (d > 0) flx += d * Math.sqrt(k / (K - 1));
          prevLog[k] = lm;
        }
        const r = Math.sqrt(sum2) / N;
        rms[m] = r;
        if (r > maxRms) maxRms = r;
        flux[m] = flx;
        if (flx > maxFlux) maxFlux = flx;
        centroid[m] = wSum > 1e-12 ? wFreq / wSum : 800;
        const gMean = activeBins > 0 ? Math.exp(logSum / activeBins) : 0;
        const aMean = activeBins > 0 ? arithSum / activeBins : 1e-18;
        flatness[m] = clamp(gMean / (aMean + 1e-18), 0, 1);

        // 6 perceptual bands
        const bEnv = new Float32Array(NUM_BANDS);
        for (let b = 0; b < NUM_BANDS; b++) {
          const [lo, hi] = bandBins[b];
          let s = 0;
          for (let k = lo; k <= hi; k++) s += mag[k] * mag[k];
          const v = Math.sqrt(s / Math.max(1, hi - lo + 1)) / N;
          bEnv[b] = v;
          if (v > bandMax[b]) bandMax[b] = v;
        }
        bandEnv[m] = bEnv;

        // Smooth 64-band log-frequency formant envelope (log amplitude)
        const fEnv = new Float32Array(NUM_FORMANT);
        for (let i = 0; i < NUM_FORMANT; i++) {
          const ks = fMap.bandBins[i];
          let s = 0;
          for (let j = 0; j < ks.length; j++) s += mag[ks[j]] * mag[ks[j]];
          fEnv[i] = Math.log(Math.sqrt(s / ks.length) + 1e-7);
        }
        // 5-tap triangle smooth along log frequency
        const fSm = new Float32Array(NUM_FORMANT);
        for (let i = 0; i < NUM_FORMANT; i++) {
          let acc = 0, ws = 0;
          for (let d = -2; d <= 2; d++) {
            const j = clamp(i + d, 0, NUM_FORMANT - 1);
            const wt = 3 - Math.abs(d);
            acc += fEnv[j] * wt;
            ws += wt;
          }
          fSm[i] = acc / ws;
        }
        formant[m] = fSm;

        // Top tonal spectral peaks (up to 10 peaks with parabolic bin refinement)
        const cand = [];
        const minK = Math.max(2, Math.floor(45 / binHz));
        const maxK = Math.min(K - 3, Math.ceil(11000 / binHz));
        const floor = r * N * 0.012;
        for (let k = minK; k <= maxK; k++) {
          const v = mag[k] * (0.3 + 0.7 * ton[k]);
          if (v <= floor) continue;
          const vL = mag[k - 1] * (0.3 + 0.7 * ton[k - 1]);
          const vR = mag[k + 1] * (0.3 + 0.7 * ton[k + 1]);
          if (v > vL && v >= vR) {
            const denom = vL - 2 * v + vR;
            const delta = Math.abs(denom) > 1e-18 ? clamp(0.5 * (vL - vR) / denom, -0.5, 0.5) : 0;
            cand.push({ bin: k + delta, hz: (k + delta) * binHz, amp: mag[k], score: v });
          }
        }
        cand.sort((a, b) => b.score - a.score);
        const picked = [];
        for (let i = 0; i < cand.length && picked.length < 10; i++) {
          const p = cand[i];
          if (picked.every((q) => Math.abs(q.bin - p.bin) >= 2.1)) picked.push(p);
        }
        picked.sort((a, b) => a.hz - b.hz);
        peaks[m] = picked;

        // Fast harmonic-sum F0 estimation (50 Hz – 1100 Hz)
        let bestF0 = 0;
        let bestSc = 0;
        if (picked.length) {
          for (let pi = 0; pi < Math.min(picked.length, 6); pi++) {
            const pHz = picked[pi].hz;
            for (let div = 1; div <= 3; div++) {
              const f0 = pHz / div;
              if (f0 < 48 || f0 > 1100) continue;
              let sc = 0;
              for (let h = 1; h <= 6; h++) {
                const kf = (f0 * h) / binHz;
                const k0 = Math.floor(kf);
                if (k0 < 1 || k0 + 1 >= K) break;
                const frac = kf - k0;
                const mv = mag[k0] * (1 - frac) + mag[k0 + 1] * frac;
                const tv = ton[k0] * (1 - frac) + ton[k0 + 1] * frac;
                sc += (mv * (0.35 + 0.65 * tv)) / Math.pow(h, 0.65);
              }
              if (sc > bestSc) {
                bestSc = sc;
                bestF0 = f0;
              }
            }
          }
        }
        f0Hz[m] = bestF0;
      }

      // Normalize RMS & flux & find pitch pivot (median log F0)
      const normRms = new Float32Array(numFrames);
      const normFlux = new Float32Array(numFrames);
      const validF0 = [];
      for (let m = 0; m < numFrames; m++) {
        normRms[m] = rms[m] / maxRms;
        normFlux[m] = flux[m] / maxFlux;
        if (f0Hz[m] > 48 && normRms[m] > 0.08) validF0.push(f0Hz[m]);
      }
      validF0.sort((a, b) => a - b);
      const pivotHz = validF0.length ? validF0[validF0.length >> 1] : 220;

      // Adaptive onset picking → structural slices
      const minGapFrames = Math.max(3, Math.round((0.065 * sr) / H));
      const winHalf = Math.max(4, Math.round((0.18 * sr) / H));
      const onsetFrames = [0];
      let lastOn = -minGapFrames;
      for (let m = 2; m < numFrames - 2; m++) {
        const v = normFlux[m];
        if (v < 0.14 || normRms[m] < 0.035) continue;
        if (v < normFlux[m - 1] || v < normFlux[m + 1]) continue;
        let locSum = 0, locN = 0;
        for (let j = Math.max(0, m - winHalf); j <= Math.min(numFrames - 1, m + winHalf); j++) {
          locSum += normFlux[j];
          locN++;
        }
        const locMean = locSum / Math.max(1, locN);
        if (v < locMean * 1.48 + 0.07) continue;
        if (m - lastOn < minGapFrames) {
          if (onsetFrames.length > 1 && v > normFlux[onsetFrames[onsetFrames.length - 1]]) {
            onsetFrames[onsetFrames.length - 1] = m;
            lastOn = m;
          }
          continue;
        }
        onsetFrames.push(m);
        lastOn = m;
      }

      // Guarantee at least 4 structural cells for smooth / ambient blueprints
      if (onsetFrames.length < 4 && len >= Math.round(0.25 * sr)) {
        const targetCells = clamp(Math.round((len / sr) * 4), 4, 16);
        onsetFrames.length = 0;
        for (let i = 0; i < targetCells; i++) {
          onsetFrames.push(Math.floor((i * numFrames) / targetCells));
        }
      }

      const slices = [];
      for (let i = 0; i < onsetFrames.length; i++) {
        const fA = onsetFrames[i];
        const fB = i + 1 < onsetFrames.length ? onsetFrames[i + 1] : numFrames;
        const sA = clamp(Math.round((fA * len) / numFrames), 0, len);
        const sB = i + 1 < onsetFrames.length ? clamp(Math.round((fB * len) / numFrames), sA + 1, len) : len;
        if (sB <= sA) continue;
        let sRms = 0, sCent = 0, sFlat = 0, sF0 = 0, sF0N = 0;
        const bProf = new Float32Array(NUM_BANDS);
        const cnt = Math.max(1, fB - fA);
        for (let m = fA; m < fB; m++) {
          sRms += normRms[m];
          sCent += centroid[m];
          sFlat += flatness[m];
          if (f0Hz[m] > 48) { sF0 += f0Hz[m]; sF0N++; }
          for (let b = 0; b < NUM_BANDS; b++) bProf[b] += bandEnv[m][b] / bandMax[b];
        }
        for (let b = 0; b < NUM_BANDS; b++) bProf[b] /= cnt;
        slices.push({
          index: slices.length,
          startFrame: fA,
          endFrame: fB,
          startSample: sA,
          endSample: sB,
          rms: sRms / cnt,
          centroid: sCent / cnt,
          flatness: sFlat / cnt,
          f0Hz: sF0N > 0 ? sF0 / sF0N : 0,
          bandProfile: bProf
        });
      }

      return {
        len,
        sr,
        N,
        H,
        K,
        binHz,
        numFrames,
        tonal,
        rms,
        normRms,
        maxRms,
        flux,
        normFlux,
        centroid,
        flatness,
        f0Hz,
        pivotHz,
        bandBins,
        bandEnv,
        bandMax,
        formant,
        formantMap: fMap,
        peaks,
        slices
      };
    }

    function extractStructure(channels, sr) {
      const chs = normalizeChannels(channels, sr, sr);
      const N = sr >= 80000 ? 4096 : 2048;
      const H = N >> 2;
      const stft = analyseSTFT(chs, sr, N, H);
      return extractStructureFromSTFT(stft, sr);
    }

    /* ---------- Time Fit Mapping (Target Frame -> Blueprint Frame) ---------- */
    function mapFrame(/** @type {number} */ m, /** @type {number} */ duration, /** @type {number} */ guideDuration, fit) {
      if (fit === 'tile') return m % guideDuration;
      if (fit === 'crop') return Math.min(guideDuration, m);
      return Math.min(1, m / duration) * guideDuration;
    }

    /* ---------- Mode 1 Pre-Stage: Groove & Slice Re-Choreograph ---------- */
    function reChoreographSlices(/** @type {Float32Array[]} */ targetChs, structA, structB, sr, fit, /** @type {number} */ structureAmt, /** @type {number} */ harmonyAmt, /** @type {Float64Array | null} */ gridHz) {
      const C = targetChs.length;
      const lenA = targetChs[0].length;
      const lenB = structB.len;
      const slicesA = structA.slices;
      const slicesB = structB.slices;
      if (!slicesA.length || !slicesB.length || lenA < 64) {
        return targetChs.map((c) => c.slice());
      }

      // Build target timeline of blueprint slots according to fit mode
      const slots = [];
      if (fit === 'tile') {
        let offset = 0;
        let safety = 0;
        while (offset < lenA && safety++ < 4096) {
          for (let i = 0; i < slicesB.length && offset < lenA; i++) {
            const sb = slicesB[i];
            const d = sb.endSample - sb.startSample;
            const end = Math.min(lenA, offset + d);
            slots.push({ start: offset, end, sb, idx: slots.length });
            offset = end;
          }
          if (lenB <= 0) break;
        }
      } else if (fit === 'crop') {
        for (let i = 0; i < slicesB.length; i++) {
          const sb = slicesB[i];
          if (sb.startSample >= lenA) break;
          slots.push({
            start: sb.startSample,
            end: Math.min(lenA, sb.endSample),
            sb,
            idx: slots.length
          });
        }
        if (slots.length && slots[slots.length - 1].end < lenA) {
          const prev = slots[slots.length - 1];
          slots.push({ start: prev.end, end: lenA, sb: prev.sb, idx: slots.length });
        }
      } else {
        // 'stretch': map normalized [0..1] slice boundaries of B onto target length
        const scale = lenA / Math.max(1, lenB);
        for (let i = 0; i < slicesB.length; i++) {
          const sb = slicesB[i];
          const st = Math.round(sb.startSample * scale);
          const en = i + 1 === slicesB.length ? lenA : Math.round(sb.endSample * scale);
          if (en > st) slots.push({ start: st, end: en, sb, idx: slots.length });
        }
      }
      if (!slots.length) return targetChs.map((c) => c.slice());

      const out = Array.from({ length: C }, () => new Float32Array(lenA));
      const wsum = new Float32Array(lenA);
      const usedCounts = new Uint16Array(slicesA.length);
      const xfade = Math.min(Math.round(0.012 * sr), Math.max(16, Math.floor(lenA / 32)));

      for (let si = 0; si < slots.length; si++) {
        const slot = slots[si];
        const sb = slot.sb;
        const slotLen = slot.end - slot.start;
        if (slotLen <= 0) continue;

        // Choose best source slice from A:
        // harmony = 0 -> chronological mapping; harmony -> 1 -> spectral concatenative mosaicing!
        const chronoIdx = Math.min(slicesA.length - 1, Math.floor((si / Math.max(1, slots.length)) * slicesA.length));
        let bestIdx = chronoIdx;
        if (harmonyAmt > 0.05 && slicesA.length > 1) {
          let bestCost = Infinity;
          for (let ai = 0; ai < slicesA.length; ai++) {
            const sa = slicesA[ai];
            const dCent = Math.abs(Math.log((sa.centroid + 60) / (sb.centroid + 60)));
            const dFlat = Math.abs(sa.flatness - sb.flatness) * 1.6;
            let dBand = 0;
            for (let b = 0; b < NUM_BANDS; b++) {
              const d = sa.bandProfile[b] - sb.bandProfile[b];
              dBand += d * d;
            }
            const dRms = Math.abs(sa.rms - sb.rms) * 0.8;
            const chronoPen = (1 - harmonyAmt) * 2.2 * Math.abs(ai / slicesA.length - si / slots.length);
            const repPen = usedCounts[ai] * 0.14;
            const cost = (dCent + dFlat + Math.sqrt(dBand) + dRms) * harmonyAmt + chronoPen + repPen;
            if (cost < bestCost) {
              bestCost = cost;
              bestIdx = ai;
            }
          }
        }
        usedCounts[bestIdx]++;
        const sa = slicesA[bestIdx];
        const saLen = Math.max(1, sa.endSample - sa.startSample);

        // Optional gentle pitch ratio nudge when Blueprint has clear F0 and harmony/gridLock active
        let rate = 1;
        if (harmonyAmt > 0.25 && sa.f0Hz > 55 && sb.f0Hz > 55) {
          let targetF0 = sb.f0Hz;
          if (gridHz) targetF0 = nearestFreq(targetF0, gridHz);
          let ratio = targetF0 / sa.f0Hz;
          while (ratio > 1.5) ratio *= 0.5;
          while (ratio < 0.67) ratio *= 2;
          rate = Math.pow(ratio, harmonyAmt * 0.45);
        }

        // Write slice with raised-cosine overlap at seams & blueprint RMS contour sculpting
        const pad = Math.min(xfade, slotLen >> 1);
        const wStart = Math.max(0, slot.start - (si > 0 ? pad : 0));
        const wEnd = Math.min(lenA, slot.end + (si + 1 < slots.length ? pad : 0));
        const bFrames = Math.max(1, sb.endFrame - sb.startFrame);

        for (let t = wStart; t < wEnd; t++) {
          const local = t - slot.start;
          // Raised-cosine envelope across seam overlaps
          let envW = 1;
          if (si > 0 && t < slot.start + pad) {
            const u = clamp((t - (slot.start - pad)) / Math.max(1, 2 * pad), 0, 1);
            envW *= 0.5 - 0.5 * Math.cos(Math.PI * u);
          }
          if (si + 1 < slots.length && t > slot.end - pad) {
            const u = clamp((slot.end + pad - t) / Math.max(1, 2 * pad), 0, 1);
            envW *= 0.5 - 0.5 * Math.cos(Math.PI * u);
          }

          // Sample index inside slice A (mirrors smoothly if slot is longer than slice A)
          let srcOff = local * rate;
          if (srcOff < 0) srcOff = -srcOff;
          if (saLen > 1 && srcOff >= saLen - 1) {
            const per = 2 * (saLen - 1);
            srcOff = srcOff % per;
            if (srcOff >= saLen) srcOff = per - srcOff;
          }
          const pos = sa.startSample + clamp(srcOff, 0, saLen - 1);
          const idx0 = clamp(Math.floor(pos), 0, lenA - 1);
          const idx1 = Math.min(lenA - 1, idx0 + 1);
          const frac = pos - idx0;

          // Blueprint local amplitude contour inside this slice
          const bf = sb.startFrame + clamp(local / Math.max(1, slotLen), 0, 0.999) * bFrames;
          const bf0 = clamp(Math.floor(bf), 0, structB.numFrames - 1);
          const bf1 = Math.min(structB.numFrames - 1, bf0 + 1);
          const bEnv = lerp(structB.normRms[bf0], structB.normRms[bf1], bf - bf0);
          // Accent & gate gain derived from Blueprint's dynamics
          const dynGain = lerp(1, clamp(Math.pow(bEnv, 0.85) * 1.45, 0.02, 2.2), structureAmt * 0.85);

          for (let c = 0; c < C; c++) {
            const ch = targetChs[c];
            const s = ch[idx0] * (1 - frac) + ch[idx1] * frac;
            out[c][t] += s * dynGain * envW;
          }
          wsum[t] += envW;
        }
      }

      for (let t = 0; t < lenA; t++) {
        const w = wsum[t];
        if (w > 1e-6) {
          const inv = 1 / w;
          for (let c = 0; c < C; c++) out[c][t] *= inv;
        }
      }
      return out;
    }

    function extractBlueprintProfile(channels, sr, bins = 48) {
     const chs = Array.isArray(channels) ? channels.filter(Boolean) : [];
     const n = chs[0]?.length || 0;
     const count = clamp(Math.round(bins) || 48, 8, 128);
     const profile = new Float32Array(count);
     if (!n || !(sr > 0)) {
      return { profile, durationSec: 0, hits: 0, peakDb: -Infinity };
     }
     let maxRms = 1e-12;
     let maxAbs = 0;
     for (let b = 0; b < count; b++) {
      const a = Math.floor((b * n) / count);
      const z = Math.max(a + 1, Math.floor(((b + 1) * n) / count));
      let sum2 = 0;
      for (let c = 0; c < chs.length; c++) {
       const x = chs[c];
       for (let i = a; i < z; i++) {
        const v = x[i];
        sum2 += v * v;
        const av = Math.abs(v);
        if (av > maxAbs) maxAbs = av;
       }
      }
      const r = Math.sqrt(sum2 / Math.max(1, (z - a) * chs.length));
      profile[b] = r;
      if (r > maxRms) maxRms = r;
     }
     let hits = 0;
     for (let b = 0; b < count; b++) {
      profile[b] /= maxRms;
      const prev = b > 0 ? profile[b - 1] : 0;
      if (profile[b] > 0.24 && (b === 0 || profile[b] - prev > 0.14)) hits++;
     }
     return {
      profile,
      durationSec: n / sr,
      hits: Math.max(hits, maxAbs > 1e-6 ? 1 : 0),
      peakDb: maxAbs > 1e-12 ? 20 * Math.log10(maxAbs) : -Infinity
     };
    }

    // All coordinates are fractions of the exact mask, including partial
    // bars. Keep line positions separate from the per-bar edit indices.
    function structureTiming({start,end,meta,grid,snap,choice='auto',/** @type {number | string} */ steps='auto',shortest=end-start}){
      const duration=end-start;
      const tracked=choice==='auto'&&(snap==='beat'||(snap==='bar'&&grid?.mixed))&&grid?.segments?.length>=2;
      const manual=Number(choice)>0;
      const free=choice==='free'||choice==='auto'&&(!tracked&&(snap==='off'||!(meta?.bars>0)));
      const counts=Math.max(1,Math.round(Number(tracked?grid.segmentsPerBar:meta?.guideSegments||meta?.beatsPerBar)||1));
      const autoSteps=steps==='auto';
      if(autoSteps)steps=/** @type {any} */ (manual?16:counts*(counts<=4?4:counts<=8?2:1));
      const bars=[0],ticks=[0],labels=[],edges=[0],starts=[];
      const epsilon=Math.max(1e-6,1/(8000*shortest));
      const inside=(/** @type {number} */ x)=>x>epsilon&&x<1-epsilon;
      const put=(/** @type {number[]} */ list,/** @type {number} */ x)=>{if(inside(x)&&x>list[list.length-1]+epsilon)list.push(x)};
      const total=manual?Number(choice):Number(meta?.bars)||1;
      if(tracked){
        for(const t of grid.segments)put(ticks,(t-start)/duration);
        const lines=grid.bars?.length?grid.bars:grid.segments.filter((_,i)=>i%counts===0);
        for(const t of lines)put(bars,(t-start)/duration);
      }else if(!free){
        for(let i=1;i<total;i++)put(bars,i/total);
        for(let i=1;i<total*counts;i++)put(ticks,i/(total*counts));
      }
      bars.push(1);ticks.push(1);
      const source=free?'Free':tracked?'BeatSnap':manual?'Manual':'Taktometer';
      // Split actual count intervals, retaining tempo changes. Reduce
      // subdivision density when the shorter passage needs longer grains.
      const limit=Math.max(1,Math.floor(shortest/.023));
      // Interpolate fractional counts when the mask clips a beat at either end.
      const beatAt=(/** @type {number} */ x)=>{
        const times=grid.segments,t=start+x*duration;
        let lo=0,hi=times.length-1;
        while(hi-lo>1){const mid=(lo+hi)>>1;if(times[mid]<=t)lo=mid;else hi=mid}
        return lo+(t-times[lo])/Math.max(1e-9,times[hi]-times[lo]);
      };
      // Resolve local widths from the full grid even when the mask starts
      // or ends inside a bar. A complete odd bar is not a partial global bar.
      let barIndex=0;
      const localCounts=(/** @type {number} */ x)=>{
        if(!tracked||!grid.mixed||!grid.bars?.length)return counts;
        const t=start+x*duration,lines=grid.bars;
        while(barIndex+1<lines.length&&lines[barIndex+1]<=t)barIndex++;
        if(barIndex+1>=lines.length||t<lines[barIndex])return counts;
        const position=(/** @type {number} */ i)=>beatAt((lines[i]-start)/duration);
        return Math.max(1,Math.round(position(barIndex+1)-position(barIndex)));
      };
      const budget=Math.max(512,bars.length-1);
      for(let i=0;i<bars.length-1;i++){
        starts.push(edges.length-1);
        const a=bars[i],b=bars[i+1];

        const width=localCounts((a+b)/2);
        const density=autoSteps&&width!==counts?width*(width<=4?4:width<=8?2:1):steps;
        const fraction=tracked?(beatAt(b)-beatAt(a))/width:(b-a)*total;
        const partial=Math.abs(fraction-1)>.0001;
        const amount=Math.round(fraction*width*100)/100;
        labels.push(free?'Free':partial?amount+' ct':'B'+(i+1));
        const count=free?Math.max(1,Math.round(duration/.12)):Math.max(1,Math.round(/** @type {number} */ (density)*fraction));
        const parts=Math.min(count,Math.max(1,Math.floor(limit*(b-a))),Math.max(1,Math.min(Math.round(b*budget)-(edges.length-1),budget-(edges.length-1)-(bars.length-i-2))));
        const firstBeat=tracked?beatAt(a):0;
        for(let j=1;j<parts;j++){
          let x=lerp(a,b,j/parts);
          if(tracked){
            const times=grid.segments,p=firstBeat+fraction*width*j/parts;
            const k=Math.max(0,Math.min(times.length-2,Math.floor(p)));
            x=(lerp(times[k],times[k+1],p-k)-start)/duration;
          }
          if(x-/** @type {number} */ (edges.at(-1))>=.022/shortest&&b-x>=.022/shortest)edges.push(x);
        }
        edges.push(b);
      }
      return {bars,ticks,edges,starts,labels,source,counts};
    }

    function planArrangement(data,ref,sr,settings={},progress){
     const {mode:defaultMode='mosaic',cells=64,refRate=sr,seed=1,barModes=[]}=settings;
     const modes=['groove','mosaic','contour','fracture'];
     const timing=settings.timingMap,starts=timing?.starts;
     const boundary=(/** @type {number} */ i)=>timing?timing.edges[i]:i/cells;
     const anchors=new Set(starts||[]);
     const clamp=(/** @type {number} */ v,l=0,h=1)=>Math.max(l,Math.min(h,v));
     const flow=clamp(settings.flow??.8),dynamics=clamp(settings.dynamics??.8),swing=clamp(settings.timing??1);
     const inputLength=data[0]?.length,length=settings.outputLength??inputLength,sourceLength=ref?.[0]?.length;
     if(!Number.isInteger(cells)||cells<1||cells>Math.max(512,barModes.length)||!modes.includes(defaultMode)||
        !Array.isArray(barModes)||barModes.length&&((!starts&&cells%barModes.length)||barModes.some(m=>m&&!modes.includes(m))))throw Error('Invalid structure settings.');
     if(!length||!sourceLength||!Number.isFinite(sr)||!Number.isFinite(refRate)||sr<8000||refRate<8000||
        data.some(x=>x.length!==inputLength)||ref.some(x=>x.length!==sourceLength))throw Error('Select audio and copy a reference first.');
     if(!timing&&Math.min(length/sr,inputLength/sr,sourceLength/refRate)/cells<.022)throw Error('Choose fewer divisions or longer passages (22 ms minimum per step).');
     let state=seed>>>0;
     const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
     // Normalized autocorrelation at a reduced sample rate. The earliest strong
     // maximum favours the fundamental over repeated periods. Discard weak fits.
     function pitch(x,/** @type {number} */ a,/** @type {number} */ b,rate){
      const step=Math.max(1,Math.floor(rate/6000)),n=Math.min(Math.floor((b-a)/step),600);
      if(n<100)return 0;
      const start=a+Math.floor((b-a-n*step)*.32),v=new Float64Array(n);
      let mean=0;
      for(let i=0;i<n;i++){
       for(let j=0;j<step;j++)v[i]+=x[start+i*step+j];
       mean+=v[i]/n;
      }
      for(let i=0;i<n;i++)v[i]-=mean;
      const hi=Math.min(Math.floor(n*.53),Math.floor(rate/step/48)),r=new Float64Array(hi+1);
      let best=0;
      for(let lag=2;lag<=hi;lag++){
       let dot=0,power=0;
       for(let j=lag;j<n;j++){
        const u=v[j],w=v[j-lag];dot+=2*u*w;power+=u*u+w*w;
       }
       r[lag]=dot/(power+1e-14);
       if(lag>rate/step/1500&&r[lag-1]>r[lag]&&r[lag-1]>=r[lag-2])best=Math.max(best,r[lag-1]);
      }
      for(let j=Math.max(3,Math.floor(rate/step/1500));j<hi;j++){
       if(r[j]>=Math.max(.63,best*.94)&&r[j]>r[j+1]&&r[j]>=r[j-1]){
        const offset=.5*(r[j-1]-r[j+1])/(r[j-1]+r[j+1]-2*r[j]);
        return Math.log2(rate/step/(j+offset));
       }
      }
      return 0;
     }
     function analyze(channels,rate){
      const n=channels[0].length,unit=n/cells,hop=Math.max(1,Math.round(rate*.003));
      const size=Math.ceil(n/hop),env=new Float64Array(size),air=new Float64Array(size);
      const energy=channels.map(()=>new Float64Array(size));
      for(let c=0;c<channels.length;c++){
       const x=channels[c];
       for(let i=0;i<n;i++){
        const j=Math.floor(i/hop),v=x[i];
        energy[c][j]+=v*v;env[j]+=v*v;air[j]+=(v-(x[i-1]||0))**2;
       }
      }
      let peak=0;
      for(let j=0;j<size;j++){
       env[j]=Math.sqrt(env[j]/(hop*channels.length));
       air[j]=Math.sqrt(air[j]/(hop*channels.length))*rate/48000;
       peak=Math.max(peak,env[j]);
      }
      if(!(peak>1e-7))throw Error('Both passages need audible material.');
      // Search around each subdivision for a rise in power or high-frequency
      // flux. Search windows are disjoint, preserving an ordered time map.
      // Compare short windows rather than individual waveform peaks.
      // A low bass note can cross zero several times inside one step.
      const rise=new Float64Array(size);
      const width=Math.max(2,Math.min(5,Math.floor(unit/hop/4)));
      for(let j=width;j<size-width;j++){
       let before=0,after=0;
       for(let k=0;k<width;k++){
        const l=j-k-1,r=j+k;
        before+=env[l]**2+air[l]**2;
        after+=env[r]**2+air[r]**2;
       }
       rise[j]=clamp(1-Math.sqrt(before/(after+1e-15)))*clamp(Math.sqrt(after/width)/(peak*.09));
      }
      const cuts=[0];
      for(let i=1;i<cells;i++){
       const center=n*boundary(i);
       if(anchors.has(i)){cuts.push(Math.round(center));continue}
       const radius=.39*n*Math.min(boundary(i)-boundary(i-1),boundary(i+1)-boundary(i));
       let pos=center,best=.055+.19*flow;
       for(let j=Math.max(1,Math.ceil((center-radius)/hop));j<size&&j*hop<center+radius;j++){
        const prev=Math.max(0,j-2);
        const flux=(env[j]-env[prev]+.8*(air[j]-air[prev]))/(peak*.18+env[j]+air[j]);
        const score=(flux*(1-flow)+rise[j]*flow)*(1-.45*Math.abs(j*hop-center)/radius);
        if(score>best){best=score;pos=j*hop}
       }
       // Flux peaks slightly after the attack. Walk back along a rising
       // flank so a soft first frame cannot become a note in the prior rest.
       if(best>.055+.19*flow){
        for(let k=0;k<2&&pos-hop>=center-radius;k++){
         const j=Math.round(pos/hop);
         if(env[j-1]>=env[j]*.85||env[j-1]<peak*.004)break;
         pos-=hop;
        }
       }
       cuts.push(Math.round(pos));
      }
      cuts.push(n);
      /** @type {import('../ts/wave/waveStructure').RhythmStep[]} */
      const steps=[];
      let maximum=0;
      for(let i=0;i<cells;i++){
       const a=cuts[i],b=cuts[i+1],lo=Math.round(a/hop),hi=Math.min(size,Math.max(lo+1,Math.round(b/hop)));
       let power=0,high=0,front=0,left=0,right=0;
       for(let j=lo;j<hi;j++){
        power+=env[j]**2;high+=air[j]**2;
        if(j-lo<(hi-lo)*.33)front+=env[j]**2;
        left+=energy[0][j];right+=energy[1]?.[j]||0;
       }
       const level=Math.sqrt(power/Math.max(1,hi-lo));
       const note=level>.006*peak?pitch(channels[right>left?1:0],a,b,rate):0;
       const bright=Math.log2(.005+Math.sqrt(high/(power+1e-14)));
       steps.push({a,b,level,note,bright,attack:front/(power+1e-14)});
       maximum=Math.max(maximum,level);
      }
      const active=/** @type {import('../ts/wave/waveStructure').GroupedStep[]} */ (steps.filter(s=>s.level>maximum*.018));
      if(!active.length)throw Error('Could not find active steps.');
      for(const key of ['note','bright']){
       const list=active.filter(s=>key!=='note'||s.note);
       let min=Infinity,max=-Infinity;
       for(const s of list){min=Math.min(min,s[key]);max=Math.max(max,s[key])}
       for(const s of steps)s[key+'Rank']=(!list.length||max-min<.06||(key==='note'&&!s.note)) ? .5 : clamp((s[key]-min)/(max-min));
      }
      for(const s of steps){s.level/=maximum;s.rest=s.level<=.018}
      // Five-frame RMS for sub-step articulation, insensitive to polarity.
      const contour=env.map((_,j)=>{
       let sum=0;
       for(let k=-2;k<=2;k++)sum+=env[clamp(j+k,0,size-1)]**2;
       return Math.sqrt(sum/5)/maximum;
      });
      // An analysis subdivision need not be a new musical event.
      // Preserve breaths, fresh attacks, and sustained changes of pitch.
      for(let i=0;i<steps.length;i++){
       const s=/** @type {import('../ts/wave/waveStructure').RhythmStep} */ (steps[i]),prev=steps[i-1];
       s.index=i;s.stop=s.b;
       const j=Math.round(s.a/hop);
       const onset=Math.max(rise[j-1]||0,rise[j]||0,rise[j+1]||0,rise[j+2]||0);
       s.onset=onset;
       s.newNote=!flow||!prev||prev.rest||s.rest||onset>.18+.36*flow||
        (s.note&&prev.note&&Math.abs(s.note-prev.note)*12>.35+.55*flow)||
        (Math.abs(s.bright-prev.bright)>1.1&&Math.abs(s.level-prev.level)>.12);
      }
      for(let i=steps.length-2;i>=0;i--)if(!steps[i+1].newNote)steps[i].stop=steps[i+1].stop;
      return {steps,active,unit,contour,hop};
     }
     const from=analyze(ref,refRate);progress?.(.3);
     const to=analyze(data,sr);progress?.(.6);
     const plan=[],events=[],uses=new Map(),motifs=[];
     const at=(/** @type {number} */ i)=>Math.round(anchors.has(i)?boundary(i)*length:(1-swing)*boundary(i)*length+swing*from.steps[i].a*length/sourceLength);
     let last=null,group=0;
     for(let i=0;i<cells;i++){
      if(starts&&i===starts[group+1])group++;
      const mode=barModes[starts?group:Math.floor(i*barModes.length/cells)]||defaultMode;
      const s=/** @type {import('../ts/wave/waveStructure').GroupedStep} */ (from.steps[i]),a=at(i),b=i===cells-1?length:at(i+1);
      const entry={a,b,guideStart:s.a,guideEnd:s.b,mode,level:s.level,index:-1,repeats:1,reverse:false};
      plan.push(entry);
      if(s.rest)continue;
      const prior=events[events.length-1];
      const perBar=cells/(barModes.length||1);
      const downbeat=starts?anchors.has(i):i%perBar===0;
      const pickup=(starts?anchors.has(i+1)||i===cells-1:i%perBar===perBar-1)||from.steps[i+1]?.rest;
      if(!s.newNote&&prior&&prior.end===a&&mode===plan[i-1].mode&&
         (mode!=='fracture'||(!pickup&&!downbeat&&!prior.reverse&&plan[i-1].repeats===1))){
       prior.end=b;prior.guideEnd=s.b;
       entry.index=plan[i-1].index;entry.tied=true;
       continue;
      }
      // A repeated source gesture recalls the same target slice, even in a
      // different bar. Relative pitch keeps the target's own tuning vocabulary.
      const distance=(/** @type {import('../ts/wave/waveStructure').GroupedStep} */ t)=>Math.abs(s.level-t.level)*.65+Math.abs(s.attack-t.attack)*.65+
       Math.abs(s.brightRank-t.brightRank)*.8+Math.abs(s.noteRank-t.noteRank)*1.3+
       (Boolean(s.note)!==Boolean(t.note) ? .35 : 0);
      const motif=/** @type {any} */ (mode==='mosaic'&&motifs.find(m=>distance(m.s)<.14));
      let pick=motif?.pick;
      if(!pick){
       let best=Infinity;
       for(const t of to.active){
        const time=Math.abs(t.index-i),penalty=uses.get(t)||0;
        let /** @type {number} */ score;
        if(mode==='groove')score=time;
        else if(mode==='contour'&&s.note)score=4*Math.abs(s.noteRank-t.noteRank)+(t.note?0:4)+.1*distance(t);
        else score=distance(t);
        if(mode!=='groove'&&mode!=='fracture'&&flow){
         // Prefer material long enough to finish the gesture, and follow
         // its melodic direction without forcing a different tuning.
         const need=(s.stop-s.a)*length/sourceLength;
         score+=flow*(.55*clamp(1-(t.stop-t.a)/need)+.25*Math.abs(s.onset-t.onset));
         if(s.stop>s.b)score+=flow*3*clamp(1-(inputLength-t.a)/need);
         if(last&&s.note&&t.note&&last.note&&from.steps[i-1]?.note){
          const motion=s.note-from.steps[i-1].note;
          score+=flow*.36*Math.min(1,Math.abs((t.note-last.note)-motion));
         }
        }
        if(mode!=='groove')score+=.04*Math.min(3,penalty)+random()*(mode==='fracture'?1.5:mode==='mosaic' ? .28 : .12)+(last===t ? .03 : 0);
        if(score<best){best=score;pick=t}
       }
       if(mode==='mosaic')motifs.push({s,pick});
      }
      last=pick;uses.set(pick,(uses.get(pick)||0)+1);
      entry.index=to.steps.indexOf(pick);
      if(mode==='fracture'){
       // Leave a clear downbeat. Answer it with a fill before a rest
       // or the next bar, with space after a fast roll.
       const busy=plan[i-1]?.repeats>1;
       const roll=!flow||pickup||(!downbeat&&!busy&&s.newNote&&random()<1-.68*flow);
       const count=roll?(s.level>.72&&s.attack>.42?4:s.level>.48?2:1):1;
       entry.repeats=Math.max(1,Math.min(Math.floor((b-a)/(.025*sr)),count));
       entry.reverse=(!downbeat||!flow)&&random()<(pickup ? .55 : .24);
      }
      const gain=clamp(s.level/pick.level,.12,2.2)**dynamics;
      for(let r=0;r<entry.repeats;r++){
       const start=a+Math.round(r*(b-a)/entry.repeats),end=a+Math.round((r+1)*(b-a)/entry.repeats);
       events.push({start,end,pick,s,mode,guideEnd:s.b,gain:gain*(1-.12*r),reverse:entry.reverse!==(mode==='fracture'&&r%2===1)});
      }
     }
     return {
      from,to,plan,events,length,dynamics,flow,
      stats:{plan,used:uses.size,hits:events.length,voiced:from.active.filter(s=>s.note).length,targetVoiced:to.active.filter(s=>s.note).length}
     };
    }

    function arrangeStructure(data,ref,sr,settings={},progress){
     const clamp=(/** @type {number} */ v,l=0,h=1)=>Math.max(l,Math.min(h,v));
     const mix=clamp(settings.mix??1);
     const {from,to,events,length,dynamics,flow,stats}=planArrangement(data,ref,sr,settings,progress);
     // Replay at native pitch. Sustain short slices with overlapping repeats.
     // The same read head and crossfade are used for every target channel.
     const out=data.map(()=>new Float32Array(length));
     // Interpolate a linked, band-independent contour. Attenuate excess
     // sustain inside copied gestures without boosting quiet target noise.
     function envelope(track,/** @type {number} */ index){
      const t=clamp(index/track.hop-.5,0,track.contour.length-1),j=Math.floor(t);
      return track.contour[j]+(t-j)*((track.contour[j+1]??track.contour[j])-track.contour[j]);
     }
     // Find a cycle with matching waveform on every channel, well past
     // the attack. Loop only that tail, never the transient at the head.
     function sustain(a,b,/** @type {number} */ fade){
      const size=b-a,base=Math.max(a+Math.floor(size*.25),b-Math.round(.09*sr)),stop=b-2*fade;
      let best=Infinity,at=base;
      const step=Math.max(1,Math.floor(fade/60));
      for(let p=base;p<=stop;p++){
       let error=0,power=0;
       for(const x of data)for(let k=0;k<fade;k+=step){
        const l=x[b-fade+k],r=x[p+k];
        error+=(l-r)**2;power+=l*l+r*r;
       }
       const cost=error/(power+1e-12)+.02*(p-base)/size;
       if(cost<best){best=cost;at=p}
      }
      return at;
     }
     for(let e=0;e<events.length;e++){
      const {start,end,pick,s,gain,reverse,mode,guideEnd}=events[e];
      const smooth=flow>0&&mode!=='fracture';
      // A held guide can span a moving target line. Let its notes
      // play through in sequence instead of cycling the opening note.
      const limit=guideEnd>s.b?data[0].length:smooth?pick.stop:pick.b;
      const span=limit-pick.a;
      const fade=Math.max(1,Math.floor(Math.min(sr*(smooth ? .009 : .003),span*.15,(end-start)*.16)));
      const loop=smooth&&end-start>span?sustain(pick.a,limit,fade):pick.a;
      const prev=events[e-1],next=events[e+1];
      // Carry the previous sound over a boundary instead of fading both
      // sides to silence. A fresh attack gets only a short splice.
      const overlap=(left,right)=>!flow||!left||!right||left.end!==right.start||
       left.mode==='fracture'||right.mode==='fracture'?0:Math.floor(Math.min(
        sr*(right.s.onset>.45 ? .0015 : .013)*flow,(right.end-right.start)*.23,
        (left.end-left.start)*.23,(left.pick.stop-left.pick.a)*.2));
      const intro=overlap(prev,events[e]),tail=overlap(events[e],next);
      const duration=end-start;
      for(let j=0;j<duration+tail;j++){
       const i=start+j;
       const u=clamp(reverse?(duration-1-j)/duration:j/duration);
       const shape=envelope(from,s.a+u*(guideEnd-s.a))/s.level;
       const period=pick.a+span-loop-fade;
       let idx=reverse?pick.a+Math.min(span,duration)-1-j:pick.a+j;
       let blend=0,alt=idx;
       if(!reverse&&duration+tail>span&&j>=span-fade){
        const phase=(j-span+fade)%period;
        idx=loop+phase;
        if(phase<fade){alt=pick.a+span-fade+phase;blend=.5+.5*Math.cos(Math.PI*phase/fade)}
       }
       if(reverse&&idx<pick.a)idx=pick.a+span-1-((pick.a-1-idx)%span);
       const local=envelope(to,idx)/pick.level;
       const relative=(shape+.025)/(local+.025);
       const accent=1+dynamics*(clamp(relative,0,smooth?1.35:1)-1);
       const attack=smooth?Math.min(fade,Math.max(1,Math.round(sr*.001))):fade;
       const rise=clamp(j/(intro||attack)),fall=clamp((duration+tail-1-j)/(tail||fade));
       const w=.5-.5*Math.cos(Math.PI*Math.min(rise,fall));
       for(let c=0;c<data.length;c++){
        const x=data[c],sample=blend?x[idx]+blend*(x[alt]-x[idx]):x[idx];
        out[c][i]+=sample*w*gain*accent;
       }
      }
     }
     let peak=1;
     for(const x of out)for(const v of x)peak=Math.max(peak,Math.abs(v));
     if(settings.wetOnly){
      if(peak>1)for(const ch of out)for(let i=0;i<length;i++)ch[i]/=peak;
     }else{
     const fade=Math.max(1,Math.round(.004*sr));
     for(let i=0;i<length;i++){
      const wet=mix*(.5-.5*Math.cos(Math.PI*Math.min(1,i/fade,(length-1-i)/fade)));
      for(let c=0;c<data.length;c++){
       const x=data[c][i];out[c][i]=x+wet*(out[c][i]/peak-x);
      }
     }
     }
     return {channels:out,stats};
    }

    function previewArrangementPlan(targetChannels, blueprintChannels, sr, opts = {}) {
     const n = targetChannels?.[0]?.length || 0;
     if (!n || !blueprintChannels?.[0]?.length) return null;
     const copy = normalizeChannels(blueprintChannels, opts.blueprintSampleRate || sr, sr);
     const matter = opts.swap ? targetChannels.map((_, c) => copy[Math.min(c, copy.length - 1)]) : targetChannels;
     let guide = opts.swap ? targetChannels : copy;
     if (opts.fit === 'tile' || opts.fit === 'crop') {
      guide = guide.map((x) => {
       const y = new Float32Array(n);
       if (!x.length) return y;
       if (opts.fit === 'crop') y.set(x.subarray(0, n));
       else for (let j = 0; j < n; j += x.length) y.set(x.subarray(0, n - j), j);
       return y;
      });
     }
     const pattern = opts.arrangement || {};
     const planned = planArrangement(matter, guide, sr, { ...pattern, refRate: sr, outputLength: n });
     const bars = pattern.barModes?.length || 1;
     return {
      ...planned.stats,
      length: n,
      bars,
      stepsPerBar: Math.max(1, Math.round(planned.stats.plan.length / bars))
     };
    }

    // Track performance independently of the bar grid. Power is linked
    // across channels, pitch is measured on the louder channel per frame.
    function performanceFrames(/** @type {Float32Array[]} */ channels,sr,/** @type {number} */ trackPitch){
      const n=channels[0].length,hop=Math.round(.01*sr),frames=[];
      const stride=Math.max(1,Math.floor(sr/6000)),rate=sr/stride;
      const span=Math.round(.05*rate),buf=new Float64Array(span);
      const corr=new Float64Array(Math.ceil(rate/52)+2);
      let total=0;
      function fundamental(/** @type {Float32Array} */ x,/** @type {number} */ mid){
        const start=clamp(mid-Math.floor(span/2)*stride,0,n-span*stride);
        if(n<span*stride)return 0;
        let mean=0;
        for(let i=0;i<span;i++){
          let v=0;
          for(let j=0;j<stride;j++)v+=x[start+i*stride+j];
          mean+=(buf[i]=v/stride)/span;
        }
        for(let i=0;i<span;i++)buf[i]-=mean;
        let best=0;
        for(let lag=2;lag<corr.length;lag++){
          let xy=0,xx=0;
          for(let i=lag;i<span;i++){
            const l=buf[i-lag],r=buf[i];xy+=l*r;xx+=l*l+r*r;
          }
          corr[lag]=2*xy/(xx+1e-14);
          if(lag>rate/1350&&corr[lag-1]>corr[lag])best=Math.max(best,corr[lag-1]);
        }
        for(let j=Math.max(3,Math.floor(rate/1350));j<corr.length-1;j++){
          if(corr[j]<Math.max(.74,best*.94)||corr[j]<corr[j-1]||corr[j]<=corr[j+1])continue;
          const offset=.5*(corr[j-1]-corr[j+1])/(corr[j-1]+corr[j+1]-2*corr[j]);
          return rate/(j+offset);
        }
        return 0;
      }
      for(let pos=0;pos<n;pos+=hop){
        let l=0,r=0,bright=0;
        const lo=Math.max(0,pos-hop),hi=Math.min(n,pos+hop);
        for(let c=0;c<channels.length;c++){
          const x=channels[c];let power=0;
          for(let i=lo;i<hi;i++){
            power+=x[i]*x[i];bright+=(x[i]-x[Math.max(0,i-1)])**2;
          }
          if(c)r=power;else l=power;
        }
        const level=Math.sqrt((l+r)/((hi-lo)*channels.length));
        total+=level*level;
        frames.push({level,pan:channels.length===1?0:(r-l)/(r+l+1e-14),
          air:Math.sqrt(bright/(l+r+1e-14)),
          hz:trackPitch&&level>1e-5?fundamental(channels[r>l?1:0],pos):0});
      }
      const rms=Math.sqrt(total/frames.length);
      const notes=[];
      for(const f of frames){
        if(f.level<rms*.035)f.hz=0;
        if(f.hz)notes.push(f.hz);
      }
      notes.sort((a,b)=>a-b);
      return {frames,rms,center:notes[Math.floor(notes.length/2)]||0,hop};
    }

    function renderStructure(target,blueprint,sr,opts={},progress){
      const ex=opts.expression||{},mix=clamp(opts.mix??1,0,1);
      const volume=clamp(ex.volume||0,-1,1),melody=clamp(ex.melody||0,0,1);
      const bends=clamp(ex.bends||0,-1,1);
      const colour=clamp(ex.colour||0,-1,1),pan=clamp(ex.pan||0,-1,1);
      if(!mix||(!ex.original&&!volume&&!melody&&!bends&&!colour&&!pan))
        return renderBase(target,blueprint,sr,opts,progress);
      const n=target[0].length,C=target.length;
      const copy=normalizeChannels(blueprint,opts.blueprintSampleRate||sr,sr);
      const guide=opts.swap?target:copy;
      const base=/** @type {{ channels: Float32Array[]; stats: { plan?: any; [figure: string]: any } }} */ (ex.original?{channels:opts.swap?target.map((_,c)=>{
        const x=copy[Math.min(c,copy.length-1)];
        const y=new Float32Array(n);
        for(let i=0;i<n;i++)y[i]=x[i%x.length];
        return y;
      }):target,stats:{}}:renderBase(target,copy,sr,{...opts,blueprintSampleRate:sr,mix:1,edgeBlend:false},p=>progress?.(.64*p)));
      const x=base.channels,output=x.map(()=>new Float32Array(n));
      const g=performanceFrames(guide,sr,melody||bends),t=performanceFrames(x,sr,melody||bends);
      // A robust local pitch centre separates vibrato and small scoops
      // from the notes themselves. Discard neighbours beyond a semitone.
      if(bends)g.frames.forEach((/** @type {any} */ f,i)=>{
        if(!f.hz)return;
        const near=[];
        for(let j=Math.max(0,i-12);j<=Math.min(i+12,g.frames.length-1);j++){
          const hz=g.frames[j].hz;
          if(hz&&Math.abs(Math.log2(hz/f.hz))<1/12)near.push(hz);
        }
        if(near.length>=6){
          near.sort((a,b)=>a-b);
          f.bend=clamp(Math.log2(f.hz/near[near.length>>1]),-.06,.06);
        }
      });
      const grid=opts.gridLock?buildGridFrequencies(opts.grid,sr):null;
      const ratio=t.center&&g.center?t.center/g.center:1;
      const plan=base.stats.plan;
      let slot=0,voiced=0;
      const controls=t.frames.map((f,j)=>{
        const i=j*t.hop;
        let at=i;
        if(plan){
          while(slot+1<plan.length&&i>=plan[slot].b)slot++;
          const s=plan[slot],p=(i-s.a)*s.repeats/(s.b-s.a),k=Math.floor(p);
          const rev=s.reverse!==(s.mode==='fracture'&&k%2===1);
          at=lerp(s.guideStart,s.guideEnd,rev?1-p+k:p-k);
        }else if(!opts.swap&&(!opts.fit||opts.fit==='stretch'))at*=guide[0].length/n;
        if(opts.fit==='tile')at%=guide[0].length;
        const b=/** @type {any} */ (g.frames[Math.min(g.frames.length-1,Math.max(0,Math.round(at/g.hop)))]);
        const active=at<guide[0].length&&g.rms>1e-7;
        const contour=active?b.level/g.rms:0;
        // Transfer relative dynamics without matching recording gain.
        const level=!g.rms?1:volume<0?1/(1+3*contour**2):clamp(contour*t.rms/(f.level+.015*t.rms+1e-9),0,3);
        const tilt=active&&contour>.035?clamp(Math.log2((b.air+.01)/(f.air+.01)),-1,1)*colour:0;
        let shift=0;
        if(active&&b.hz&&f.hz){
          voiced++;
          let goal=ex.voice==='absolute'?b.hz:ex.voice==='mirror'?t.center*g.center/b.hz:b.hz*ratio;
          if(grid)goal=nearestFreq(goal,grid);
          shift=clamp(clamp(Math.log2(goal/f.hz),-1,1)*melody+(b.bend||0)*bends,-1,1);
        }
        return {level:lerp(1,level,Math.abs(volume)),tilt,hz:f.hz,shift,
          balance:active&&g.frames.length&&guide.length===2&&C===2&&contour>.035?
            clamp((b.pan*pan-f.pan*Math.abs(pan))*.7,-.85,.85):0};
      });
      // Two read positions separated by one local period share a Hann
      // crossfade. A single phase accumulator keeps both channels aligned.
      const low=new Float64Array(C),alpha=1-Math.exp(-TAU*1400/sr);
      const smooth=1-Math.exp(-1/(sr*.006)),edge=Math.round(sr*.005);
      let phase=0,shift=0,blend=0,peak=1;
      for(let i=0;i<n;i++){
        const j=Math.floor(i/t.hop),a=controls[j],b=controls[j+1]||a,u=i/t.hop-j;
        const hz=a.hz&&b.hz?lerp(a.hz,b.hz,u):a.hz||b.hz;
        const confidence=lerp(a.hz?1:0,b.hz?1:0,u);
        shift+=smooth*(lerp(a.shift,b.shift,u)-shift);
        const amount=hz&&Math.abs(shift)>.0001&&i>sr/hz&&n-i>sr/hz+2?confidence:0;
        blend+=smooth*(amount-blend);
        const period=hz?sr/hz:0;
        phase+=hz*(2**shift-1)/sr;phase-=Math.floor(phase);
        const w=.5-.5*Math.cos(TAU*phase);
        const level=lerp(a.level,b.level,u),tilt=lerp(a.tilt,b.tilt,u),balance=lerp(a.balance,b.balance,u);
        for(let c=0;c<C;c++){
          const ch=x[c];
          let v=ch[i];
          if(blend>1e-5&&period){
            const left=clamp(i+(phase-1)*period,0,n-1),right=clamp(i+phase*period,0,n-1);
            const l=Math.floor(left),r=Math.floor(right);
            const moved=lerp(lerp(ch[r],ch[Math.min(n-1,r+1)],right-r),lerp(ch[l],ch[Math.min(n-1,l+1)],left-l),w);
            v=lerp(v,moved,confidence*blend*(ex.voice==='duet' ? .48 : 1));
          }
          low[c]+=alpha*(v-low[c]);
          v=(low[c]*2**(-.42*tilt)+(v-low[c])*2**tilt)*level*Math.sqrt(1+(c?balance:-balance));
          output[c][i]=v;peak=Math.max(peak,Math.abs(v));
        }
      }
      let dry=0,wet=0,diff=0;
      for(let i=0;i<n;i++){
        const fade=opts.edgeBlend===false?1:.5-.5*Math.cos(Math.PI*Math.min(1,i/edge,(n-1-i)/edge));
        for(let c=0;c<C;c++){
          const v=target[c][i],y=output[c][i]=lerp(v,output[c][i]/peak,mix*fade);
          dry+=v*v;wet+=y*y;diff+=(v-y)**2;
        }
      }
      progress?.(1);
      return {channels:output,stats:{...base.stats,expression:true,voicedPercent:Math.round(100*voiced/controls.length),
        swapped:!!opts.swap,levelDb:dry&&wet?10*Math.log10(wet/dry):0,deltaDb:dry&&diff?10*Math.log10(diff/dry):null}};
    }

    // One arrangement, one spectral pass, one final mix against the untouched
    // selection. The spectral layer can enter and leave at individual bars.
    function renderBase(targetChannels, /** @type {Float32Array[]} */ blueprintChannels, sr, opts = {}, /** @type {((progress: any) => void) | null} */ onProgress = null) {
      const route = opts.route || 'spectral';
      if (!['arrange','spectral','hybrid'].includes(route)) throw Error('Unknown processing path.');
      const mix = clamp(opts.mix ?? 1, 0, 1);
      if (route === 'spectral' || mix === 0)
        return renderSpectral(targetChannels, blueprintChannels, sr, opts, onProgress);
      const n = targetChannels[0].length;
      const copy = normalizeChannels(blueprintChannels, opts.blueprintSampleRate || sr, sr);
      const matter = opts.swap ? targetChannels.map((_,c)=>copy[Math.min(c,copy.length-1)]) : targetChannels;
      let guide = opts.swap ? targetChannels : copy;
      // Use physical time for loops and cuts so STFT padding cannot shift
      // the downbeat on each repeat. Stretch only changes the analysis clock.
      if (opts.fit === 'tile' || opts.fit === 'crop') {
        guide = guide.map(x=>{
          const y = new Float32Array(n);
          if (!x.length) throw Error('Copy a passage first.');
          if (opts.fit === 'crop') y.set(x.subarray(0,n));
          else for(let j=0;j<n;j+=x.length)y.set(x.subarray(0,n-j),j);
          return y;
        });
      }
      const pattern = opts.arrangement || {};
      if (!Array.isArray(pattern.barModes ?? []) || (pattern.barModes?.length ?? 0)>Math.max(64,pattern.cells||0))
        throw Error('Invalid bar map.');
      const arranged = arrangeStructure(matter,guide,sr,{
        ...pattern, refRate:sr, outputLength:n, wetOnly:true
      },p=>onProgress?.(.2*p));
      const stats = arranged.stats;
      const bars = pattern.barModes?.length || 1;
      const first = (/** @type {number} */ i)=>pattern.timingMap?.starts[i]??i*stats.plan.length/bars;
      const depth = Array.from({length:bars},(_,i)=>route==='hybrid'
        ? clamp(pattern.depths?.[i] ?? opts.depth ?? .65,0,1) : 0);
      const spectral = depth.some(Boolean) ? renderSpectral(arranged.channels,guide,sr,{
        ...opts, blueprintSampleRate:sr, swap:false, fit:'stretch', mix:1,
        edgeBlend:false, arrangementPlan:stats.plan
      },p=>onProgress?.(.2+.78*p)) : null;
      const fade = Math.min(Math.round(sr*.005),n>>3);
      let dryE=0,wetE=0,diffE=0,bar=0;
      for(let i=0;i<n;i++){
        if(bar+1<bars && i>=stats.plan[first(bar+1)].a)bar++;
        const since=i-stats.plan[first(bar)].a;
        const change=bar && since<fade ? .5-.5*Math.cos(Math.PI*since/fade) : 1;
        const weight=lerp(depth[Math.max(0,bar-1)],depth[bar],change);
        const wet=mix*(opts.edgeBlend===false ? 1 : .5-.5*Math.cos(Math.PI*Math.min(1,i/fade,(n-1-i)/fade)));
        for(let c=0;c<targetChannels.length;c++){
          const x=targetChannels[c][i],slice=arranged.channels[c][i];
          const y=spectral?lerp(slice,spectral.channels[c][i],weight):slice;
          const v=arranged.channels[c][i]=lerp(x,y,wet);
          dryE+=x*x;wetE+=v*v;diffE+=(x-v)**2;
        }
      }
      onProgress?.(1);
      return {channels:arranged.channels,stats:{
        ...spectral?.stats,...stats,route,depth,mode:opts.mode,fit:opts.fit,swapped:!!opts.swap,
        levelDb:dryE&&wetE?10*Math.log10(wetE/dryE):0,
        deltaDb:dryE&&diffE?10*Math.log10(diffE/dryE):null
      }};
    }

    function renderSpectral(targetChannels, /** @type {Float32Array[]} */ blueprintChannels, sr, opts = {}, /** @type {((...progress: any[]) => void) | null} */ onProgress = null) {
      const mode = ['groove', 'skeleton', 'cross', 'alchemist', 'shatter', 'mirror'].includes(opts.mode)
        ? opts.mode
        : 'groove';
      const fit = ['stretch', 'tile', 'crop'].includes(opts.fit) ? opts.fit : 'stretch';
      const structureAmt = clamp(opts.structure ?? 0.8, 0, 1);
      const harmonyAmt = clamp(opts.harmony ?? 0.65, 0, 1);
      const haloAmt = clamp(opts.halo ?? 0.45, 0, 1);
      const orbitAmt = clamp(opts.orbit ?? 0.35, 0, 1);
      const mixAmt = clamp(opts.mix ?? 1.0, 0, 1);
      const swap = !!opts.swap;
      const gridHz = opts.gridLock ? buildGridFrequencies(opts.grid, sr) : null;

      const report = (/** @type {number} */ p) => {
        if (typeof onProgress === 'function') onProgress(clamp(p, 0, 1));
      };

      const rawTarget = normalizeChannels(targetChannels, sr, sr);
      const rawBlueprint = normalizeChannels(blueprintChannels, opts.blueprintSampleRate || sr, sr);
      const outLen = rawTarget[0].length;
      const C = rawTarget.length;

      if (!outLen || !rawBlueprint[0].length) {
        return {
          channels: rawTarget.map((c) => c.slice()),
          stats: { mode, fit, slicesB: 0, slicesA: 0, peakCount: 0, gridLocked: !!gridHz, swapped: swap, levelDb: 0, deltaDb: null }
        };
      }

      // Fast identity path when mix = 0
      if (mixAmt <= 1e-6) {
        report(1);
        return {
          channels: rawTarget.map((c) => c.slice()),
          stats: { mode, fit, slicesB: 0, slicesA: 0, peakCount: 0, gridLocked: !!gridHz, swapped: swap, levelDb: 0, deltaDb: null }
        };
      }

      // Swap A <-> B if requested (output still matches original Target selection length!)
      const matterChs = swap ? rawBlueprint : rawTarget;
      const blueprintChs = swap ? rawTarget : rawBlueprint;

      // Match channel count of matter to output C
      const matter = Array.from({ length: C }, (_, c) => matterChs[Math.min(c, matterChs.length - 1)]);

      report(0.05);
      const N = sr >= 80000 ? 4096 : 2048;
      const H = N >> 2;
      const K = (N >> 1) + 1;
      const binHz = sr / N;

      // 1. Analyse Blueprint (B)
      const stftB = analyseSTFT(blueprintChs, sr, N, H);
      const structB = extractStructureFromSTFT(stftB, sr);
      report(0.22);

      // 2. If swapped and matter length != outLen, fit/tile matter to outLen first
      let workingMatter = matter;
      if (matter[0].length !== outLen) {
        workingMatter = Array.from({ length: C }, (_, c) => {
          const src = matter[c];
          const dst = new Float32Array(outLen);
          const sLen = src.length;
          for (let i = 0; i < outLen; i++) {
            const p = fit === 'tile'
              ? i % sLen
              : fit === 'crop'
                ? Math.min(sLen - 1, i)
                : (i / Math.max(1, outLen - 1)) * (sLen - 1);
            const i0 = Math.floor(p);
            const i1 = Math.min(sLen - 1, i0 + 1);
            dst[i] = src[i0] * (1 - (p - i0)) + src[i1] * (p - i0);
          }
          return dst;
        });
      }

      // 3. Analyse Target Matter (A)
      let stftA = analyseSTFT(workingMatter, sr, N, H);
      let structA = extractStructureFromSTFT(stftA, sr);
      report(0.38);

      // 4. For 'groove' mode, run concatenative slice re-choreography first!
      if (!opts.arrangementPlan && mode === 'groove' && (structureAmt > 0.02 || harmonyAmt > 0.02)) {
        const reordered = reChoreographSlices(workingMatter, structA, structB, sr, fit, structureAmt, harmonyAmt, gridHz);
        stftA = analyseSTFT(reordered, sr, N, H);
        structA = extractStructureFromSTFT(stftA, sr);
      }
      report(0.5);

      const Mt = stftA.numFrames;
      const Mb = stftB.numFrames;
      const win = hannWindow(N);
      const acc = Array.from({ length: C }, () => new Float32Array(outLen));
      const wsum = new Float32Array(outLen);
      const re = new Float64Array(N);
      const im = new Float64Array(N);

      // Synthesis state arrays
      const prevInPhL = new Float64Array(K);
      const prevInPhR = new Float64Array(K);
      const synthPhL = new Float64Array(K);
      const synthPhR = new Float64Array(K);
      const haloMemL = new Float32Array(K);
      const haloMemR = new Float32Array(K);
      const haloPh = new Float64Array(K);
      const smoothGain = new Float32Array(K);
      smoothGain.fill(1);

      // Living Freeze / Shatter 4-slot spectral memory
      const MEM_SLOTS = 4;
      const memMagL = Array.from({ length: MEM_SLOTS }, () => new Float32Array(K));
      const memMagR = Array.from({ length: MEM_SLOTS }, () => new Float32Array(K));
      const memInstFreq = Array.from({ length: MEM_SLOTS }, () => new Float64Array(K));
      const memAge = new Float32Array(MEM_SLOTS);
      memAge.fill(999);
      let activeSlot = 0;

      // Scratch per-frame arrays
      const outMagL = new Float32Array(K);
      const outMagR = new Float32Array(K);
      const outPhL = new Float64Array(K);
      const outPhR = new Float64Array(K);
      // Complex accumulation preserves the phases of the source partials.
      const realL = new Float64Array(K), imagL = new Float64Array(K);
      const realR = new Float64Array(K), imagR = new Float64Array(K);
      let previousPeaks = [];
      const resMask = new Float32Array(K);

      // Precompute bass-mono taper for Xen-Orbit (0 below 160 Hz, 1 above 360 Hz)
      const orbitTaper = new Float32Array(K);
      const orbitPanSign = new Float32Array(K);
      const expectedAdv = new Float64Array(K);
      for (let k = 0; k < K; k++) {
        const hz = k * binHz;
        orbitTaper[k] = clamp((hz - 160) / 200, 0, 1);
        orbitPanSign[k] = ((k % 4) < 2 ? 1 : -1) * Math.sin(k * 0.37);
        expectedAdv[k] = (TAU * k * H) / N;
      }

      // Compute average Blueprint peaks count for stats
      let totalPeaks = 0;
      for (let m = 0; m < Mb; m++) totalPeaks += structB.peaks[m].length;
      const avgPeaks = totalPeaks / Math.max(1, Mb);

      const fMap = structA.formantMap;
      const binToBand = fMap.binToBand;

      let stepIndex = 0;
      for (let m = 0; m < Mt; m++) {
        if ((m & 15) === 0) report(0.5 + 0.44 * (m / Math.max(1, Mt)));

        // Follow the same attack anchors as the slice player, including
        // straightened swing and rolls. Only warp the descriptor clock.
        let bmFloat = mapFrame(m, outLen / H, blueprintChs[0].length / H, fit);
        const plan = opts.arrangementPlan;
        if (plan) {
          const t = Math.min(outLen - 1, m * H);
          while (stepIndex + 1 < plan.length && t >= plan[stepIndex].b) stepIndex++;
          const step = plan[stepIndex];
          const position = (t - step.a) * step.repeats / (step.b - step.a);
          const repeat = Math.floor(position);
          const u = position - repeat;
          const reversed = step.reverse !== (step.mode === 'fracture' && repeat % 2 === 1);
          bmFloat = lerp(step.guideStart, step.guideEnd, reversed ? 1 - u : u) / H;
        }
        const bm0 = clamp(Math.floor(bmFloat), 0, Mb - 1);
        const bm1 = Math.min(Mb - 1, bm0 + 1);
        const bFrac = bmFloat - bm0;

        const mAL = stftA.magL[m];
        const pAL = stftA.phL[m];
        const mAR = C > 1 ? /** @type {NonNullable<typeof stftA.magR>} */ (stftA.magR)[m] : mAL;
        const pAR = C > 1 ? /** @type {NonNullable<typeof stftA.phR>} */ (stftA.phR)[m] : pAL;
        const tonA = structA.tonal[m];

        const mBL = stftB.magL[bm0];
        const pBL = stftB.phL[bm0];
        const mBR = stftB.C > 1 ? /** @type {NonNullable<typeof stftB.magR>} */ (stftB.magR)[bm0] : mBL;
        const tonB = structB.tonal[bm0];
        const refB = stftB.refMag[bm0];

        const bRms = lerp(structB.normRms[bm0], structB.normRms[bm1], bFrac);
        const bFlux = lerp(structB.normFlux[bm0], structB.normFlux[bm1], bFrac);
        const aRms = structA.normRms[m];
        const bPeaks = structB.peaks[bm0];

        // Start from Target A's magnitudes & phases
        outMagL.set(mAL);
        outMagR.set(mAR);
        outPhL.set(pAL);
        outPhR.set(pAR);

        // Compute instantaneous frequency advance of A for phase-coherent warping/freezing
        if (m === 0) {
          for (let k = 0; k < K; k++) {
            synthPhL[k] = pAL[k];
            synthPhR[k] = pAR[k];
            haloPh[k] = pAL[k];
          }
        }

        // Build resonant lattice frequencies for this frame (Blueprint peaks + optional Live Room Grid)
        const targetFreqs = [];
        if (bPeaks.length) {
          for (let pi = 0; pi < bPeaks.length; pi++) {
            let hz = bPeaks[pi].hz;
            if (mode === 'mirror') {
              // Harmonic inversion around Blueprint's tonal pivot
              const pivot = structB.pivotHz || 220;
              const invHz = (pivot * pivot) / Math.max(45, hz);
              hz = Math.exp(lerp(Math.log(hz), Math.log(clamp(invHz, 55, 9000)), harmonyAmt));
            }
            if (gridHz) hz = nearestFreq(hz, gridHz);
            targetFreqs.push({ hz, amp: bPeaks[pi].amp });
          }
        } else if (gridHz) {
          // Fallback to grid degrees near Blueprint's centroid
          const cHz = clamp(structB.centroid[bm0], 110, 2200);
          for (let h = 1; h <= 6; h++) {
            const hz = nearestFreq(cHz * 0.5 * h, gridHz);
            if (hz < sr * 0.45) targetFreqs.push({ hz, amp: 1 / h });
          }
        }

        /* ----- MODE-SPECIFIC STRUCTURAL TRANSFORMATION ----- */
        if (mode === 'groove') {
          // Sub-band dynamic sculpting from B on top of the re-choreographed slices
          const bEnv0 = structB.bandEnv[bm0];
          const bEnv1 = structB.bandEnv[bm1];
          const aEnv = structA.bandEnv[m];
          for (let b = 0; b < NUM_BANDS; b++) {
            const [lo, hi] = structA.bandBins[b];
            const bN = lerp(bEnv0[b], bEnv1[b], bFrac) / structB.bandMax[b];
            const aN = aEnv[b] / structA.bandMax[b];
            const ratio = clamp((bN + 0.04) / (aN + 0.08), 0.18, 3.2);
            const g = lerp(1, Math.pow(ratio, 0.55), structureAmt * 0.65);
            for (let k = lo; k <= hi; k++) {
              outMagL[k] *= g;
              outMagR[k] *= g;
            }
          }
        } else if (mode === 'skeleton' || mode === 'mirror') {
          // Phase-coherent spectral partial transport onto targetFreqs (Blueprint chords or Mirrored counterpoint!)
          const warpAmt = harmonyAmt;
          const peaks = structA.peaks[m];
          if (warpAmt > 0.02 && targetFreqs.length && peaks.length) {
            realL.fill(0); imagL.fill(0); realR.fill(0); imagR.fill(0);
            const regions = peaks.map(({bin}) => {
              const center = clamp(Math.round(bin), 1, K - 2);
              let closest = bin, distance = Infinity;
              for (const {hz} of targetFreqs) {
                const ratio = Math.log2(hz / (bin * binHz));
                const octaves = ratio - Math.round(ratio);
                if (Math.abs(octaves) < distance) {
                  closest = bin * 2 ** octaves;
                  distance = Math.abs(octaves);
                }
              }
              // Track the peak, not the destination bin. Use one rotation
              // for both channels and the whole Hann main lobe. A new
              // attack starts with its recorded phase.
              let prior = null, gap = 1.6;
              for (const prev of previousPeaks) {
                if (Math.abs(prev.bin - bin) < gap) {
                  prior = prev;
                  gap = Math.abs(prev.bin - bin);
                }
              }
              const shift = (closest - bin) * warpAmt;
              let rotation = 0;
              if (prior && structA.normFlux[m] < .65) {
                const left = mAL[center] >= mAR[center];
                const advance = (left ? pAL[center] - prevInPhL[center] : pAR[center] - prevInPhR[center]);
                const desired = expectedAdv[center] + (closest - center) * TAU * H / N;
                rotation = wrap(prior.rotation + warpAmt * (desired - expectedAdv[center] - wrap(advance - expectedAdv[center])));
              }
              return {bin, shift, rotation};
            }).sort((a,b)=>a.bin-b.bin);
            previousPeaks = regions;
            let index = 0;
            for (let k = 1; k < K - 1; k++) {
              while (index+1 < regions.length && 2*k > regions[index].bin+regions[index+1].bin) index++;
              const {bin,shift,rotation} = regions[index];
              const dest = k + shift;
              // Leave broadband attacks and energy far from a ridge in place.
              const weight = dest >= 1 && dest < K-1 ? tonA[k] * clamp(4-Math.abs(k-bin),0,1) : 0;
              const ml = mAL[k], mr = mAR[k];
              realL[k] += ml*(1-weight)*Math.cos(pAL[k]); imagL[k] += ml*(1-weight)*Math.sin(pAL[k]);
              realR[k] += mr*(1-weight)*Math.cos(pAR[k]); imagR[k] += mr*(1-weight)*Math.sin(pAR[k]);
              if (!weight) continue;
              const lo = Math.floor(dest), frac = dest-lo;
              // Frame centre is N/2, so odd bin shifts invert polarity.
              const sign = (lo-k)&1 ? -1 : 1;
              const l = ml*weight*sign, r = mr*weight*sign;
              const xl=l*Math.cos(pAL[k]+rotation), yl=l*Math.sin(pAL[k]+rotation);
              const xr=r*Math.cos(pAR[k]+rotation), yr=r*Math.sin(pAR[k]+rotation);
              realL[lo]+=xl*(1-frac); realL[lo+1]-=xl*frac;
              imagL[lo]+=yl*(1-frac); imagL[lo+1]-=yl*frac;
              realR[lo]+=xr*(1-frac); realR[lo+1]-=xr*frac;
              imagR[lo]+=yr*(1-frac); imagR[lo+1]-=yr*frac;
            }
            for (let k = 1; k < K - 1; k++) {
              outMagL[k] = Math.hypot(realL[k],imagL[k]);
              outMagR[k] = Math.hypot(realR[k],imagR[k]);
              outPhL[k] = Math.atan2(imagL[k],realL[k]);
              outPhR[k] = Math.atan2(imagR[k],realR[k]);
            }
          } else previousPeaks = [];

          // Envelope & spectral sculpting: Skeleton follows B, Mirror occupies B's negative space!
          const fB0 = structB.formant[bm0];
          const fB1 = structB.formant[bm1];
          const fA = structA.formant[m];
          for (let k = 1; k < K - 1; k++) {
            const fb = binToBand[k];
            const r0 = clamp(Math.floor(fb), 0, NUM_FORMANT - 1);
            const r1 = Math.min(NUM_FORMANT - 1, r0 + 1);
            const rf = fb - r0;
            const eB = lerp(lerp(fB0[r0], fB1[r0], bFrac), lerp(fB0[r1], fB1[r1], bFrac), rf);
            const eA = lerp(fA[r0], fA[r1], rf);
            if (mode === 'skeleton') {
              const envDiff = clamp((eB - eA) * 0.45 * structureAmt, -1.6, 1.4);
              const dyn = lerp(1, clamp(bRms * 1.4 + 0.12, 0.08, 1.8), structureAmt * 0.65);
              const g = Math.exp(envDiff) * dyn;
              outMagL[k] *= g;
              outMagR[k] *= g;
            } else {
              // Mirror negative space: duck where B is loud, bloom where B has pockets/valleys!
              const pocket = clamp(1.15 - bRms * 1.15, 0.14, 1.65);
              const specComp = Math.exp(clamp((eA - eB) * 0.35 * structureAmt, -1.2, 1.2));
              const g = lerp(1, pocket * specComp, structureAmt);
              outMagL[k] *= g;
              outMagR[k] *= g;
            }
          }
        } else if (mode === 'cross') {
          // Spectral Cross-Breed: A's tonal body sculpted by B's moving formants + B's transient/percussive excitation + geometric fusion
          const fB0 = structB.formant[bm0];
          const fB1 = structB.formant[bm1];
          const fA = structA.formant[m];
          const rmsMatch = (structA.maxRms + 1e-6) / (structB.maxRms + 1e-6);

          for (let k = 1; k < K - 1; k++) {
            const fb = binToBand[k];
            const r0 = clamp(Math.floor(fb), 0, NUM_FORMANT - 1);
            const r1 = Math.min(NUM_FORMANT - 1, r0 + 1);
            const rf = fb - r0;
            const eB = lerp(lerp(fB0[r0], fB1[r0], bFrac), lerp(fB0[r1], fB1[r1], bFrac), rf);
            const eA = lerp(fA[r0], fA[r1], rf);

            // Formant transfer (spectral vocoder preserving A's pitch!)
            const formGain = Math.exp(clamp((eB - eA) * 0.78 * structureAmt, -2.2, 1.8));
            const vocalL = mAL[k] * formGain;
            const vocalR = mAR[k] * formGain;

            // Geometric cross-synthesis (alien resonant fusion)
            const bScaledL = mBL[k] * rmsMatch;
            const bScaledR = mBR[k] * rmsMatch;
            const geoL = Math.pow(mAL[k] + 1e-8, 1 - 0.55 * harmonyAmt) * Math.pow(bScaledL + 1e-8, 0.55 * harmonyAmt);
            const geoR = Math.pow(mAR[k] + 1e-8, 1 - 0.55 * harmonyAmt) * Math.pow(bScaledR + 1e-8, 0.55 * harmonyAmt);

            // Inject B's percussive/transient skeleton as crisp excitation
            const percB = (1 - tonB[k]) * structureAmt * 0.55;
            outMagL[k] = lerp(vocalL, geoL, harmonyAmt * 0.65) + bScaledL * percB * (0.35 + 0.65 * clamp(aRms * 2, 0.25, 1));
            outMagR[k] = lerp(vocalR, geoR, harmonyAmt * 0.65) + bScaledR * percB * (0.35 + 0.65 * clamp(aRms * 2, 0.25, 1));

            // Lock phase subtly toward B on strong Blueprint attacks for punchy groove articulation
            if (bFlux > 0.35 && tonB[k] < 0.45) {
              const pMix = clamp((bFlux - 0.35) * structureAmt * 0.6, 0, 0.5);
              outPhL[k] = wrap(pAL[k] + wrap(pBL[k] - pAL[k]) * pMix);
              outPhR[k] = wrap(outPhL[k] + wrap(pAR[k] - pAL[k]));
            }
          }
        } else if (mode === 'shatter') {
          // Transient Melt & Spectral Scatter: B's attacks capture/trigger living frozen trails of A!
          const isAttack = bFlux > 0.28 || (m > 0 && bRms > structB.normRms[Math.max(0, bm0 - 1)] + 0.14);
          if (isAttack && memAge[activeSlot] > 3) {
            activeSlot = (activeSlot + 1) % MEM_SLOTS;
            const slotL = memMagL[activeSlot];
            const slotR = memMagR[activeSlot];
            const slotF = memInstFreq[activeSlot];
            for (let k = 0; k < K; k++) {
              slotL[k] = mAL[k];
              slotR[k] = mAR[k];
              const adv = m > 0 ? wrap(pAL[k] - prevInPhL[k]) : expectedAdv[k];
              slotF[k] = adv;
            }
            memAge[activeSlot] = 0;
          }
          for (let s = 0; s < MEM_SLOTS; s++) memAge[s] += 1;

          const freezeDecay = lerp(0.84, 0.965, structureAmt);
          const meltMix = clamp(structureAmt * (1.05 - bRms * 0.45), 0.15, 0.92);
          const stepCents = (activeSlot - 1.5) * 140 * harmonyAmt; // polyrhythmic micro/harmonic pitch steps per attack slot
          const stepRatio = Math.pow(2, stepCents / 1200);

          for (let k = 1; k < K - 1; k++) {
            let trailL = 0, trailR = 0;
            for (let s = 0; s < MEM_SLOTS; s++) {
              const age = memAge[s];
              if (age > 90) continue;
              const dec = Math.pow(freezeDecay, age);
              // Gentle pitch-stepped read from captured spectral memory
              const srcK = clamp(k / (s === activeSlot ? stepRatio : 1), 1, K - 2);
              const k0 = Math.floor(srcK);
              const kf = srcK - k0;
              trailL += lerp(memMagL[s][k0], memMagL[s][k0 + 1], kf) * dec * 0.42;
              trailR += lerp(memMagR[s][k0], memMagR[s][k0 + 1], kf) * dec * 0.42;
            }

            // Living Freeze phase: slow sinusoidal microtonal drift so frozen spectrum breathes!
            const drift = Math.sin(m * 0.09 + k * 0.13) * 0.035 * (0.3 + harmonyAmt);
            const adv = memInstFreq[activeSlot][k] || expectedAdv[k];
            const ipd = wrap(pAR[k] - pAL[k]);
            synthPhL[k] = wrap(synthPhL[k] + adv + drift);
            synthPhR[k] = wrap(synthPhL[k] + ipd + Math.sin(m * 0.06 + k * 0.07) * 0.25 * orbitAmt * orbitTaper[k]);

            const dyn = lerp(1, clamp(bRms * 1.5 + 0.18, 0.12, 1.9), structureAmt * 0.55);
            outMagL[k] = lerp(mAL[k] * dyn, trailL, meltMix * (0.35 + 0.65 * (1 - tonA[k] * 0.4)));
            outMagR[k] = lerp(mAR[k] * dyn, trailR, meltMix * (0.35 + 0.65 * (1 - tonA[k] * 0.4)));
            outPhL[k] = lerp(pAL[k], synthPhL[k], meltMix * 0.75);
            outPhR[k] = lerp(pAR[k], synthPhR[k], meltMix * 0.75);
          }
        } else if (mode === 'alchemist') {
          // Psychedelic Halo: Transform broken/noisy audio A into tuned crystalline aura steered by B's rhythm & harmony!
          // Build sharp spectral resonator comb on targetFreqs (Blueprint peaks and/or Live Room Grid)
          resMask.fill(0.06);
          const sharpness = lerp(2.4, 0.72, clamp(0.45 * harmonyAmt + 0.55 * haloAmt, 0, 1)); // bin bandwidth
          for (let ti = 0; ti < targetFreqs.length; ti++) {
            const baseHz = targetFreqs[ti].hz;
            // Include fundamental + harmonic / xenharmonic overtones
            for (let h = 1; h <= 4; h++) {
              let fHz = baseHz * h;
              if (gridHz && h > 1) fHz = nearestFreq(fHz, gridHz);
              if (fHz > sr * 0.46) break;
              const bk = fHz / binHz;
              const lo = Math.max(1, Math.floor(bk - sharpness * 3.2));
              const hi = Math.min(K - 2, Math.ceil(bk + sharpness * 3.2));
              const hWeight = 1 / Math.pow(h, 0.45);
              for (let k = lo; k <= hi; k++) {
                const d = (k - bk) / sharpness;
                const bell = Math.exp(-0.5 * d * d) * hWeight;
                if (bell > resMask[k]) resMask[k] = bell;
              }
            }
          }
          // Also populate Live Room Grid lines directly if gridLock is on (turns broadband hiss into a pure microtonal harp!)
          if (gridHz) {
            const bw = lerp(1.8, 0.65, haloAmt);
            for (let gi = 0; gi < gridHz.length; gi++) {
              const bk = gridHz[gi] / binHz;
              if (bk < 2 || bk >= K - 2) continue;
              const lo = Math.max(1, Math.floor(bk - bw * 2.5));
              const hi = Math.min(K - 2, Math.ceil(bk + bw * 2.5));
              for (let k = lo; k <= hi; k++) {
                const d = (k - bk) / bw;
                const bell = Math.exp(-0.5 * d * d) * 0.92;
                if (bell > resMask[k]) resMask[k] = bell;
              }
            }
          }

          const trailDecay = lerp(0.62, 0.91, haloAmt);
          const dynEnv = lerp(1, clamp(bRms * 1.45 + 0.15, 0.1, 1.85), structureAmt * 0.78);
          for (let k = 1; k < K - 1; k++) {
            const tM = tonA[k];
            const nM = 1 - tM;
            // Tonal skeleton stays intact (gently sculpted by B's dynamics)
            const toneL = mAL[k] * tM * dynEnv;
            const toneR = mAR[k] * tM * dynEnv;
            // Noise/artifact residual is transmuted through the tuned harmonic lattice + resonant shimmer memory!
            const res = resMask[k];
            const excitedL = (mAL[k] * nM + mAL[k] * 0.28 * haloAmt) * res * (1.2 + 2.1 * haloAmt) * dynEnv;
            const excitedR = (mAR[k] * nM + mAR[k] * 0.28 * haloAmt) * res * (1.2 + 2.1 * haloAmt) * dynEnv;
            haloMemL[k] = haloMemL[k] * trailDecay + excitedL * (1 - trailDecay * 0.65);
            haloMemR[k] = haloMemR[k] * trailDecay + excitedR * (1 - trailDecay * 0.65);

            // Smooth phase evolution for the crystalline halo so noise loses its harsh crackle!
            const drift = Math.sin(m * 0.07 + k * 0.19) * 0.04 * haloAmt;
            haloPh[k] = wrap(haloPh[k] + expectedAdv[k] + drift);
            const ipd = wrap(pAR[k] - pAL[k]);

            const dryKeep = 1 - clamp(structureAmt * 0.55 + haloAmt * 0.45, 0, 0.88);
            const hBlend = clamp(0.35 + 0.65 * haloAmt, 0, 1);
            outMagL[k] = mAL[k] * dryKeep + toneL * (1 - dryKeep) + haloMemL[k] * hBlend;
            outMagR[k] = mAR[k] * dryKeep + toneR * (1 - dryKeep) + haloMemR[k] * hBlend;

            // Tonal peaks keep A's crisp phase; noise/halo valleys adopt coherent crystalline phase!
            const haloFrac = clamp((haloMemL[k] * hBlend) / (outMagL[k] + 1e-8), 0, 1);
            outPhL[k] = wrap(pAL[k] + wrap(haloPh[k] - pAL[k]) * haloFrac);
            outPhR[k] = wrap(outPhL[k] + ipd);
          }
        }

        /* ----- SHARED ALCHEMY 1: Xenharmonic Harmonic Infill & Halo Diffusion (all modes when halo > 0) ----- */
        if (haloAmt > 0.02) {
          // 1a. Ghost Overtones Infill: synthesize missing upper partials (> 1.4 kHz) from active harmonic skeleton
          const infillGain = haloAmt * (mode === 'alchemist' ? 0.42 : 0.24) * lerp(1, clamp(bRms * 1.4 + 0.2, 0.2, 1.6), structureAmt * 0.5);
          const srcPeaks = targetFreqs.length ? targetFreqs : structA.peaks[m];
          for (let pi = 0; pi < Math.min(srcPeaks.length, 5); pi++) {
            const baseHz = srcPeaks[pi].hz;
            if (baseHz < 55 || baseHz > 1800) continue;
            // Harmonic / xenharmonic phantom partials
            const mults = gridHz ? [2, 3, 4, 5, 7] : [2, 3, 4, 5];
            for (let mi = 0; mi < mults.length; mi++) {
              let gHz = baseHz * mults[mi];
              if (gridHz) gHz = nearestFreq(gHz, gridHz);
              if (gHz < 1200 || gHz > Math.min(13500, sr * 0.44)) continue;
              const bk = gHz / binHz;
              const k0 = clamp(Math.round(bk), 2, K - 3);
              const rolloff = infillGain / Math.pow(mults[mi], 1.15);
              const baseAmp = srcPeaks[pi].amp * rolloff;
              // Only fill where the upper band is thin (infill rather than muddying already-bright audio)
              const existing = 0.5 * (outMagL[k0] + outMagR[k0]);
              const add = Math.max(0, baseAmp - existing * 0.45);
              if (add > 1e-6) {
                const ph = wrap(haloPh[k0] + expectedAdv[k0] * m * 0.02);
                outMagL[k0] += add;
                outMagR[k0] += add;
                if (add > existing) {
                  outPhL[k0] = ph;
                  outPhR[k0] = wrap(ph + orbitPanSign[k0] * 0.35 * orbitAmt);
                }
              }
            }
          }

          // 1b. Liquid-Glass Selective Upper Diffusion (smooths harsh inter-harmonic valleys > 1.2 kHz while keeping peaks & fundamentals sharp)
          if (mode !== 'alchemist') {
            const diffK0 = Math.max(2, Math.floor(1200 / binHz));
            const diffAmt = haloAmt * 0.45;
            for (let k = diffK0; k < K - 2; k++) {
              const valley = 1 - tonA[k];
              if (valley < 0.25) continue;
              const avgL = 0.25 * outMagL[k - 1] + 0.5 * outMagL[k] + 0.25 * outMagL[k + 1];
              const avgR = 0.25 * outMagR[k - 1] + 0.5 * outMagR[k] + 0.25 * outMagR[k + 1];
              const d = diffAmt * valley;
              haloMemL[k] = haloMemL[k] * 0.72 + avgL * 0.28;
              haloMemR[k] = haloMemR[k] * 0.72 + avgR * 0.28;
              outMagL[k] = lerp(outMagL[k], haloMemL[k], d * 0.65);
              outMagR[k] = lerp(outMagR[k], haloMemR[k], d * 0.65);
              const scatter = (hashUnit(m, k, 11) - 0.5) * Math.PI * d * 0.45;
              outPhL[k] = wrap(outPhL[k] + scatter);
              outPhR[k] = wrap(outPhR[k] - scatter);
            }
          }
        }

        /* ----- SHARED ALCHEMY 2: Xen-Orbit Stereo Split (strictly mono-safe < 160 Hz!) ----- */
        if (C > 1 && orbitAmt > 0.01) {
          for (let k = 1; k < K - 1; k++) {
            const tap = orbitTaper[k];
            if (tap <= 0) {
              // Strictly protect sub-bass mono compatibility!
              const mid = 0.5 * (outMagL[k] + outMagR[k]);
              const halfDelta = 0.5 * wrap(outPhR[k] - outPhL[k]);
              outMagL[k] = lerp(outMagL[k], mid, orbitAmt * 0.65);
              outMagR[k] = lerp(outMagR[k], mid, orbitAmt * 0.65);
              outPhL[k] = wrap(outPhL[k] + halfDelta * orbitAmt * 0.5);
              outPhR[k] = wrap(outPhR[k] - halfDelta * orbitAmt * 0.5);
              continue;
            }
            const o = orbitAmt * tap;
            // Slowly orbiting stereo partial panning + subtle microtonal L/R phase beating
            const orbitWave = Math.sin(m * 0.055 + k * 0.17) * orbitPanSign[k];
            const pan = clamp(orbitWave * 0.36 * o, -0.45, 0.45);
            const gL = Math.sqrt(1 - pan);
            const gR = Math.sqrt(1 + pan);
            outMagL[k] *= gL;
            outMagR[k] *= gR;
            // Subtle microtonal phase divergence (creates gentle L/R binaural shimmer without metallic comb)
            const phSplit = (0.42 * o * orbitWave) + Math.sin(m * 0.031 + k * 0.09) * 0.28 * o;
            outPhL[k] = wrap(outPhL[k] - phSplit);
            outPhR[k] = wrap(outPhR[k] + phSplit);
          }
        }

        // Remember input phases for next frame's instantaneous frequency calculation
        prevInPhL.set(pAL);
        prevInPhR.set(pAR);

        /* ----- Inverse STFT (packed stereo L + i*R in one IFFT!) ----- */
        for (let k = 0; k < K; k++) {
          const edge = k === 0 || k === (N >> 1);
          const lr = outMagL[k] * Math.cos(outPhL[k]);
          const li = edge ? 0 : outMagL[k] * Math.sin(outPhL[k]);
          let rr = 0, ri = 0;
          if (C > 1) {
            rr = outMagR[k] * Math.cos(outPhR[k]);
            ri = edge ? 0 : outMagR[k] * Math.sin(outPhR[k]);
          }
          // Z = YL + i*YR
          re[k] = lr - ri;
          im[k] = li + rr;
          if (k > 0 && k < (N >> 1)) {
            re[N - k] = lr + ri;
            im[N - k] = rr - li;
          }
        }
        fftInPlace(re, im, N, true);

        const s0 = m * H - (N >> 1);
        const i0 = Math.max(0, -s0);
        const i1 = Math.min(N, outLen - s0);
        const a0 = acc[0];
        const a1 = C > 1 ? acc[1] : null;
        for (let i = i0; i < i1; i++) {
          const t = s0 + i;
          const w = win[i];
          a0[t] += re[i] * w;
          if (a1) a1[t] += im[i] * w;
          wsum[t] += w * w;
        }
      }

      // Normalize OLA, RMS-guard, Dry/Wet Mix, Soft-Clip Protection & Raised-Cosine Selection Edges
      let inE = 0, wetE = 0;
      for (let c = 0; c < C; c++) {
        const y = acc[c];
        const x = rawTarget[c];
        for (let t = 0; t < outLen; t++) {
          const v = wsum[t] > 1e-8 ? y[t] / wsum[t] : 0;
          y[t] = Number.isFinite(v) ? v : 0;
          inE += x[t] * x[t];
          wetE += y[t] * y[t];
        }
      }
      // Gentle automatic level sanity (prevent wild > +12 dB blowups or -24 dB collapse)
      const autoGain = wetE > 1e-18 && inE > 1e-18 ? clamp(Math.sqrt(inE / wetE), 0.35, 3.2) : 1;

      const edge = Math.min(Math.round(0.005 * sr), outLen >> 3);
      let outE = 0, diffE = 0;
      for (let c = 0; c < C; c++) {
        const y = acc[c];
        const x = rawTarget[c];
        for (let t = 0; t < outLen; t++) {
          let wVal = y[t] * autoGain;
          // Smooth soft limiter above 0.94 so extreme bonkers combos stay musical and clip-free
          if (Math.abs(wVal) > 0.94) {
            wVal = Math.sign(wVal) * (0.94 + 0.06 * Math.tanh((Math.abs(wVal) - 0.94) / 0.06));
          }
          let mW = mixAmt;
          if (opts.edgeBlend && edge > 2) {
            if (t < edge) mW *= 0.5 - 0.5 * Math.cos((Math.PI * t) / edge);
            else if (t >= outLen - edge) mW *= 0.5 - 0.5 * Math.cos((Math.PI * (outLen - 1 - t)) / edge);
          }
          const finalVal = x[t] * (1 - mW) + wVal * mW;
          y[t] = finalVal;
          outE += finalVal * finalVal;
          const d = finalVal - x[t];
          diffE += d * d;
        }
      }

      const levelDb = inE > 1e-18 && outE > 1e-18 ? 10 * Math.log10(outE / inE) : 0;
      const deltaDb = inE > 1e-18 && diffE > 1e-18 ? 10 * Math.log10(diffE / inE) : null;

      report(1);
      return {
        channels: acc,
        stats: {
          mode,
          fit,
          slicesB: structB.slices.length,
          slicesA: structA.slices.length,
          peakCount: Math.round(avgPeaks * 10) / 10,
          gridLocked: !!gridHz,
          swapped: swap,
          levelDb,
          deltaDb
        }
      };
    }

    const MODES = Object.freeze([
      { id: 'groove', label: 'Groove & Slice Re-Map', desc: 'Re-organizes target slices & dynamics along the clipboard rhythm & phrasing.' },
      { id: 'skeleton', label: 'Harmonic Skeleton Morph', desc: 'Warps target partials onto the clipboard melody & chord lines while keeping target timbre.' },
      { id: 'cross', label: 'Spectral Cross-Breed', desc: 'Fuses target tone with clipboard formants, transients & cross-spectral resonance.' },
      { id: 'alchemist', label: 'Psychedelic Halo (Noise → Grid)', desc: 'Turns noise, grit & artifacts into a tuned shimmering aura steered by the clipboard.' },
      { id: 'shatter', label: 'Transient Shatter & Melt', desc: 'Blueprint attacks trigger living spectral freeze-trails & pitch-stepped echoes.' },
      { id: 'mirror', label: 'Counterpoint & Mirror', desc: 'Places target into the clipboard negative-space pockets with inverted mirror harmony.' }
    ]);

    const PRESETS = Object.freeze([
      { name: 'Rhythmic Mosaicing', mode: 'groove', fit: 'stretch', gridLock: false, structure: 88, harmony: 75, halo: 20, orbit: 30, mix: 100 },
      { name: 'Sing Blueprint Melody', mode: 'skeleton', fit: 'stretch', gridLock: false, structure: 70, harmony: 85, halo: 35, orbit: 25, mix: 100 },
      { name: 'Alien Hybrid Vocoder', mode: 'cross', fit: 'stretch', gridLock: false, structure: 82, harmony: 70, halo: 40, orbit: 48, mix: 100 },
      { name: 'Broken Audio → Crystal Halo', mode: 'alchemist', fit: 'stretch', gridLock: true, structure: 75, harmony: 80, halo: 88, orbit: 62, mix: 100 },
      { name: 'Psychedelic Time Shatter', mode: 'shatter', fit: 'stretch', gridLock: true, structure: 85, harmony: 78, halo: 65, orbit: 72, mix: 100 },
      { name: 'Inverted Xen Counterpoint', mode: 'mirror', fit: 'stretch', gridLock: true, structure: 80, harmony: 82, halo: 50, orbit: 55, mix: 100 }
    ]);

    return Object.freeze({
      version: 'WS-02',
      arrangeStructure,
      extractBlueprintProfile,
      structureTiming,
      previewArrangementPlan,
      MODES,
      PRESETS,
      extractStructure,
      renderStructure,
      buildGridFrequencies
    });
  }

  const api = createWaveStructure();
  /** @type {any} */ (global).__XenWaveStructureDSP = Object.freeze({
    ...api,
    factory: createWaveStructure,
    workerSource() {
      const fftPrelude = typeof globalThis.__XenFFT?.workerSource === 'function'
        ? 'if(typeof globalThis.__XenFFT==="undefined"){' + globalThis.__XenFFT.workerSource() + '}\n'
        : '';
      return fftPrelude + 'globalThis.__XenWaveStructureDSP={factory:(' + createWaveStructure.toString() + ')};';
    }
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
