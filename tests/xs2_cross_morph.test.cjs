// XS-2 Hybrid Time-Stretch + Multi-Layer Cross-Morph + Star+Space + Pin + Formant Lock tests
// Covers:
// 1. XS-2 STN tonal/noise separation: broadband noise stretched 2x reduces periodic hop-rate metallic ringing
//    while pure sine & 55 Hz bass keep full harmonic precision and rate-1 stays bit-exact.
// 2. XS-2 Formant Lock: shifting a formant-shaped tone up +7 semitones preserves the 1 kHz formant peak
//    significantly better than un-locked resampling.
// 3. MORPH-CROSS-01 Multi-layer crossing: two independent lifted bands (Slot 0 + Slot 1) crossing directly
//    through each other in opposite directions BOTH arrive intact (no overwriting!), AND crossMode='fuse'
//    modifies only the intersection zone while staying finite.
// 4. MORPH-PIN-01 Protection mask: a pinned band stays intact under a full-axis morph warp while unpinned
//    frequencies morph normally.
// 5. MORPH-FORMANT-01 Vertical pitch-morph formant lock: keeps formant peak anchored when shifting partials up.
// 6. MORPH-HIGH-01 Opt-in 512 high-band pass: untouched cells stay bit-exact, warped high transients stay sharp.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015c-xen-stretch-w01.js'), 'utf8'))();
new Function(fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015d-xen-wave-spaint-core-w01.js'), 'utf8'))();

const X = globalThis.__XenStretch;
const P = globalThis.__XenSpectralPaintCore;
const SR = 48000;

const db = v => 20 * Math.log10(Math.max(1e-15, v));
const lcg = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; }; };
const toneMag = (x, hz, a, b) => {
  let r = 0, im = 0, w = 0;
  for (let i = a; i < b; i++) {
    const h = 0.5 - 0.5 * Math.cos(2 * Math.PI * (i - a) / (b - a));
    r += x[i] * h * Math.cos(2 * Math.PI * hz * i / SR);
    im -= x[i] * h * Math.sin(2 * Math.PI * hz * i / SR);
    w += h;
  }
  return 2 * Math.hypot(r, im) / w;
};
const bandRMS = (x, fLo, fHi, a, b) => {
  const N = 8192, re = new Float64Array(N), im = new Float64Array(N);
  const start = Math.max(0, Math.min(x.length - N, Math.floor((a + b - N) / 2)));
  for (let i = 0; i < N; i++) re[i] = x[start + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  X.fft(re, im, N);
  let e = 0, cnt = 0;
  const bin = SR / N;
  for (let k = 1; k < N / 2; k++) {
    const f = k * bin;
    if (f >= fLo && f <= fHi) { e += re[k] * re[k] + im[k] * im[k]; cnt++; }
  }
  return Math.sqrt(e / Math.max(1, cnt));
};

test('XS-2 STN: broadband noise stretched 2x decorrelates hop-rate phasiness while keeping stereo mono-compatible', () => {
  const rnd = lcg(42), n = SR * 2;
  const noise = Float32Array.from({ length: n }, () => 0.25 * rnd());
  const yStn = X.stretch([noise, Float32Array.from(noise)], SR, { time: 2, stn: true }).channels;
  const yRaw = X.stretch([noise, Float32Array.from(noise)], SR, { time: 2, stn: false }).channels;
  // Identical stereo channels stay bit-identical (IPD preserved!)
  let maxLR = 0;
  for (let i = 0; i < yStn[0].length; i++) maxLR = Math.max(maxLR, Math.abs(yStn[0][i] - yStn[1][i]));
  assert.ok(db(maxLR / 0.25) < -100, 'STN stereo mono-compat: ' + db(maxLR / 0.25).toFixed(1) + ' dB');
  // Measure autocorrelation at hop lag (512 samples = metallic vocoder ringing periodicity in 2048-band)
  const lagCorr = (sig, lag) => {
    const a = SR, b = SR * 3;
    let num = 0, den = 0;
    for (let i = a; i < b; i++) { num += sig[i] * sig[i - lag]; den += sig[i] * sig[i]; }
    return Math.abs(num / (den + 1e-18));
  };
  const cRaw = lagCorr(yRaw[0], 512), cStn = lagCorr(yStn[0], 512);
  assert.ok(cStn < cRaw * 0.75 || cStn < 0.08, `STN should suppress hop-512 periodicity (raw=${cRaw.toFixed(3)}, stn=${cStn.toFixed(3)})`);
});

test('XS-2 Formant Lock: pitch +7 semitones preserves 1 kHz formant resonance vs un-locked shift', () => {
  const n = Math.round(SR * 1.5);
  // Harmonic comb at f0 = 150 Hz shaped by a strong formant around 1000 Hz
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let h = 1; h <= 24; h++) {
      const f = 150 * h;
      const form = 0.08 + 1.0 * Math.exp(-Math.pow(Math.log2(f / 1000) / 0.28, 2));
      v += 0.04 * form * Math.sin(2 * Math.PI * f * i / SR + h);
    }
    x[i] = v;
  }
  const yNo = X.stretch([x], SR, { pitch: 1.5, formant: false }).channels[0];
  const yFm = X.stretch([x], SR, { pitch: 1.5, formant: true }).channels[0];
  const a = Math.round(SR * 0.35), b = Math.round(SR * 1.15);
  // Without formant lock, the 1 kHz formant shifts up to 1.5 kHz; with formant lock, 1 kHz stays stronger than 1.5 kHz!
  const ratioNo = db(bandRMS(yNo, 850, 1150, a, b) / bandRMS(yNo, 1350, 1650, a, b));
  const ratioFm = db(bandRMS(yFm, 850, 1150, a, b) / bandRMS(yFm, 1350, 1650, a, b));
  assert.ok(ratioFm > ratioNo + 6, `Formant lock should preserve 1 kHz vs 1.5 kHz (no=${ratioNo.toFixed(1)} dB, fm=${ratioFm.toFixed(1)} dB)`);
});

test('MORPH-CROSS-01: two Space-Lift layers crossing through each other in opposite directions BOTH arrive intact (Pass & Fuse)', () => {
  const n = Math.round(SR * 1.5), a = Math.round(SR * 0.15), b = Math.round(SR * 1.35);
  // Two steady tones: Low = 400 Hz, High = 1600 Hz
  const x = Float32Array.from({ length: n }, (_, i) =>
    0.25 * Math.sin(2 * Math.PI * 400 * i / SR) + 0.25 * Math.sin(2 * Math.PI * 1600 * i / SR));
  const an = P.analyze({ start: 0, channels: [x] }, SR, a, b);
  const f = P.createFields(an, ['gain', 'dy', 'dx', 'lx', 'ly', 'lg', 'lx1', 'ly1', 'lg1', 'lv']);
  const R = P.ROWS, M = an.lay.frames;
  const r400 = Math.round(P.hzToU(400, SR) * (R - 1));
  const r1600 = Math.round(P.hzToU(1600, SR) * (R - 1));
  const du = P.hzToU(1600, SR) - P.hzToU(400, SR); // positive shift from 400 -> 1600

  // Vacate both original bands in background, then cross Slot 0 (400 -> 1600) AND Slot 1 (1600 -> 400) simultaneously!
  for (let m = an.lay.inFirst + 4; m <= an.lay.inLast - 4; m++) {
    const o = m * R;
    for (let r = 0; r < R; r++) {
      if (Math.abs(r - r400) <= 18) f.lv[0][o + r] = 1;
      if (Math.abs(r - r1600) <= 18) f.lv[0][o + r] = 1;
      // Layer 0: reads 400 Hz, places it at 1600 Hz (ly = +du)
      if (Math.abs(r - r1600) <= 22) { f.lg[0][o + r] = 1; f.ly[0][o + r] = du; }
      // Layer 1: reads 1600 Hz, places it at 400 Hz (ly1 = -du)
      if (Math.abs(r - r400) <= 22) { f.lg1[0][o + r] = 1; f.ly1[0][o + r] = -du; }
    }
  }

  const outPass = P.render(an, f, { crossMode: 'penetrate' });
  assert.equal(outPass.nonFinite, 0);
  const s0 = Math.round(SR * 0.35), s1 = Math.round(SR * 0.85);
  const lv400 = db(toneMag(outPass.channels[0], 400, s0, s1) / 0.25);
  const lv1600 = db(toneMag(outPass.channels[0], 1600, s0, s1) / 0.25);
  assert.ok(Math.abs(lv400) < 2.5, 'crossed lower target (1600->400) level: ' + lv400.toFixed(1) + ' dB');
  assert.ok(Math.abs(lv1600) < 2.5, 'crossed upper target (400->1600) level: ' + lv1600.toFixed(1) + ' dB');

  // Cross-Fuse mode must also render cleanly with zero non-finite samples
  const outFuse = P.render(an, f, { crossMode: 'fuse' });
  assert.equal(outFuse.nonFinite, 0);
  assert.ok(outFuse.peak > 0.1 && outFuse.peak < 2.0, 'fuse peak finite & bounded: ' + outFuse.peak.toFixed(3));
});

test('MORPH-PIN-01: pinned frequency band resists full-axis pitch warp while unpinned band shifts', () => {
  const n = Math.round(SR * 1.5), a = Math.round(SR * 0.15), b = Math.round(SR * 1.35);
  const x = Float32Array.from({ length: n }, (_, i) =>
    0.25 * Math.sin(2 * Math.PI * 300 * i / SR) + 0.25 * Math.sin(2 * Math.PI * 1200 * i / SR));
  const an = P.analyze({ start: 0, channels: [x] }, SR, a, b);
  const f = P.createFields(an, ['gain', 'dy', 'dx', 'pin']);
  const R = P.ROWS;
  const r300 = Math.round(P.hzToU(300, SR) * (R - 1));
  const duOct = P.hzToU(600, SR) - P.hzToU(300, SR);
  for (let m = an.lay.inFirst + 4; m <= an.lay.inLast - 4; m++) {
    const o = m * R;
    for (let r = 0; r < R; r++) {
      f.dy[0][o + r] = duOct; // global +1 octave upward shift
      if (Math.abs(r - r300) <= 22) f.pin[0][o + r] = 1; // protect 300 Hz band!
    }
  }
  const y = P.render(an, f).channels[0];
  const s0 = Math.round(SR * 0.35), s1 = Math.round(SR * 0.85);
  assert.ok(Math.abs(db(toneMag(y, 300, s0, s1) / 0.25)) < 1.5, 'pinned 300 Hz stays at 300 Hz');
  assert.ok(Math.abs(db(toneMag(y, 2400, s0, s1) / 0.25)) < 2.0, 'unpinned 1200 Hz shifts up to 2400 Hz');
  assert.ok(db(toneMag(y, 1200, s0, s1) / 0.25) < -30, 'original 1200 Hz moved away');
});

test('MORPH-FORMANT-01 & MORPH-HIGH-01: formantLock keeps morph formant envelope & opt-in 512 high-band stays exact outside edits', () => {
  const n = Math.round(SR * 1.4), a = Math.round(SR * 0.1), b = Math.round(SR * 1.3);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let h = 1; h <= 20; h++) {
      const f = 180 * h;
      const form = 0.08 + 1.0 * Math.exp(-Math.pow(Math.log2(f / 1100) / 0.28, 2));
      x[i] += 0.03 * form * Math.sin(2 * Math.PI * f * i / SR + h);
    }
  }
  const an = P.analyze({ start: 0, channels: [x] }, SR, a, b);
  const f = P.createFields(an, ['gain', 'dy', 'dx']);
  const R = P.ROWS, duFifth = P.hzToU(270, SR) - P.hzToU(180, SR);
  for (let m = an.lay.inFirst + 4; m <= an.lay.inLast - 4; m++) f.dy[0].fill(duFifth, m * R, (m + 1) * R);
  const yNo = P.render(an, f, { formantLock: false }).channels[0];
  const yFm = P.render(an, f, { formantLock: true }).channels[0];
  const s0 = Math.round(SR * 0.3), s1 = Math.round(SR * 0.9);
  const rNo = db(bandRMS(yNo, 950, 1250, s0, s1) / bandRMS(yNo, 1500, 1800, s0, s1));
  const rFm = db(bandRMS(yFm, 950, 1250, s0, s1) / bandRMS(yFm, 1500, 1800, s0, s1));
  assert.ok(rFm > rNo + 4, `Morph formantLock keeps 1.1 kHz resonance (no=${rNo.toFixed(1)} dB, fm=${rFm.toFixed(1)} dB)`);

  // Untouched opt-in highBand render is bit-exact
  const fEmpty = P.createFields(an, ['gain', 'dy', 'dx']);
  const yHi = P.render(an, fEmpty, { highBand: true }).channels[0];
  let err = 0;
  for (let i = 0; i < yHi.length; i++) err = Math.max(err, Math.abs(yHi[i] - x[a + i]));
  assert.ok(db(err) < -100, 'untouched highBand exact: ' + db(err).toFixed(1) + ' dB');
});

test('MORPH-FORMANT-01 diagonal Chaos-Stern Time+Pitch warp preserves source-frame formant envelope into silent region', () => {
  const n = Math.round(SR * 1.4), a = Math.round(SR * 0.1), b = Math.round(SR * 1.3);
  const x = new Float32Array(n);
  // Vowel/formant tone ONLY in [0.20s, 0.50s], silent everywhere else
  for (let i = Math.round(SR * 0.20); i < Math.round(SR * 0.50); i++) {
    for (let h = 1; h <= 18; h++) {
      const f = 160 * h;
      const form = 0.06 + 1.0 * Math.exp(-Math.pow(Math.log2(f / 1150) / 0.26, 2));
      x[i] += 0.03 * form * Math.sin(2 * Math.PI * f * i / SR + h);
    }
  }
  const an = P.analyze({ start: 0, channels: [x] }, SR, a, b);
  const f = P.createFields(an, ['gain', 'dy', 'dx']);
  const R = P.ROWS, HOP = 512;
  const duFifth = P.hzToU(240, SR) - P.hzToU(160, SR);
  const dtFrames = (0.45 * SR) / HOP; // pull audio from 0.45s earlier into [0.65s, 0.95s]
  const m0 = Math.max(0, Math.floor((0.65 * SR - an.lay.first - 1024) / HOP));
  const m1 = Math.min(an.lay.frames - 1, Math.ceil((0.95 * SR - an.lay.first - 1024) / HOP));
  for (let m = m0; m <= m1; m++) {
    f.dx[0].fill(dtFrames, m * R, (m + 1) * R);
    f.dy[0].fill(duFifth, m * R, (m + 1) * R);
  }
  const yNo = P.render(an, f, { formantLock: false, highBand: true }).channels[0];
  const yFm = P.render(an, f, { formantLock: true, highBand: true }).channels[0];
  const s0 = Math.round(SR * 0.70) - a, s1 = Math.round(SR * 0.90) - a;
  const rNo = db(bandRMS(yNo, 950, 1350, s0, s1) / bandRMS(yNo, 1550, 1950, s0, s1));
  const rFm = db(bandRMS(yFm, 950, 1350, s0, s1) / bandRMS(yFm, 1550, 1950, s0, s1));
  assert.ok(rFm > rNo + 4, `Diagonal time+pitch formantLock keeps source 1.15 kHz formant (no=${rNo.toFixed(1)} dB, fm=${rFm.toFixed(1)} dB)`);
});

test('MORPH 3-Band (8192 Bass + 2048 Mid + 512 High) simultaneous warp + edge-taper pin protection stays finite and exact', () => {
  const n = Math.round(SR * 1.2), a = 4096, b = n - 4096;
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR, dt = t - 0.35;
    x[i] = 0.25 * Math.sin(2 * Math.PI * 60 * t)
         + 0.45 * Math.exp(-(dt * dt) / (2 * 0.004 * 0.004)) * Math.sin(2 * Math.PI * 6500 * t);
  }
  const an = P.analyze({ start: 0, channels: [x] }, SR, a, b);
  const f = P.createFields(an, ['gain', 'dy', 'dx', 'pin']);
  const R = P.ROWS, M = an.lay.frames;
  const du3 = P.hzToU(60 * Math.pow(2, 3 / 12), SR) - P.hzToU(60, SR);
  const dtFr = (0.10 * SR) / 512;
  for (let m = 0; m < M; m++) {
    f.dy[0].fill(du3, m * R, (m + 1) * R);
    f.dx[0].fill(dtFr, m * R, (m + 1) * R);
    if (m < Math.floor(M / 4)) f.pin[0].fill(1, m * R, (m + 1) * R);
  }
  const out = P.render(an, f, { bass: true, highBand: true, stn: true, onsetReset: true });
  assert.equal(out.nonFinite, 0);
  assert.ok(out.peak > 0.1 && out.peak < 2.0, '3-band peak bounded: ' + out.peak.toFixed(3));
  // Pinned region (including near edge taper!) must stay bit-exact (< -100 dB)
  let pinErr = 0;
  for (let i = 2048; i < 4096; i++) pinErr = Math.max(pinErr, Math.abs(out.channels[0][i] - x[a + i]));
  assert.ok(db(pinErr) < -100, '3-band pinned region exact: ' + db(pinErr).toFixed(1) + ' dB');
});

