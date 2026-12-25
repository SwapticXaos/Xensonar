/**
 * Spectral Forge — Log-Frequency Spectral Grid & IndexedDB Archive Persistence
 *
 * Part of js-010-main-bundle. Owns 2D spectral raster allocation, log-Hz bin
 * mapping, stroke serialization, and archive library persistence.
 */

const EM = 20,
  cQ = 2e4;
function hs(e, t) {
  const n = 1 - e / t;
  return EM * Math.pow(cQ / EM, n);
}
function Rt(e, t) {
  return (1 - Math.log(e / EM) / Math.log(cQ / EM)) * t;
}
/* xen-lazy:lab */
// TS-MOD-20: Spectral resampling, 10-layer feature extraction, procedural stamp
// painting primitives, and stamp taxonomy live in src/ts/runtime/spectralGridRaster.ts
// (__XenTs_spectralGridRaster). EM/cQ/hs/Rt above stay inline for standalone VM tests.
const {
    clampSpectralUnit: Aa,
    blurGrid3x3: _Fe,
    selectSpectralFeatureLayer: gE
  } = __XenTs_spectralGridRaster,
  uQ = __XenTs_spectralGridRaster.sampleBilinear2D,
  dQ = __XenTs_spectralGridRaster.buildSpectralFeatureLayers;
/* xen-lazy:canonical */
const {
  blendSpectralFeatureLayers: zFe,
  createSpectralRaster: jt,
  clampSpectralRange: dc,
  createSeededLcg: mQ,
  stampRasterPixel: FM,
  paintGaussianSpot: gR,
  paintSpectralStroke: Ba,
  paintOddHarmonicSeriesStroke: pQ,
  paintFrequencyBandStroke: $a,
  paintScatterCloud: sr,
  paintDiamondWash: hQ,
  paintVibratoRibbon: TM,
  paintModulatedGlissando: zn
} = __XenTs_spectralGridRaster;
const sn = __XenTs_spectralGridRaster.paintHarmonicSeriesStroke,
  GFe = __XenTs_spectralGridRaster.enrichStampPreset;
function iS(e, t, n, r) {
  const a = zFe(e, t, n, r),
    o = new ph(e.width, e.height);
  for (let i = 0; i < e.height; i++) {
    const s = 1 - i / Math.max(1, e.height - 1);
    for (let l = 0; l < e.width; l++) {
      const c = i * e.width + l,
        d = a[c] ?? 0,
        p = e.transient[c] ?? 0,
        f = e.harmonic[c] ?? 0,
        b = e.stereo[c] ?? 0,
        g = e.pulse[c] ?? 0;
      ((o.data[c] = d),
        (o.grainData[c] = Aa(
          0.12 + s * 0.22 + f * 0.22 + b * 0.12 + g * 0.14 - p * 0.14,
          0.05,
          0.95
        )));
    }
  }
  return o;
}
function VFe() {
  const e = jt(240, 256, 0.62),
    t = [220, 277.18, 329.63, 392],
    n = [18, 70, 122, 174];
  return (
    t.forEach((r, a) => sn(e, n[a], n[a] + 34, r, r * (a % 2 ? 0.99 : 1.02), 4, 0.82, 0.66, 1.15)),
    e
  );
}
function WFe() {
  const e = jt(250, 256, 0.6),
    t = [196, 293.66, 220, 329.63, 246.94, 392],
    n = 34;
  return (
    t.forEach((r, a) => sn(e, 14 + a * n, 14 + a * n + 20, r, r * 1.01, 4, 0.78, 0.62, 1)),
    e
  );
}
function qFe() {
  const e = jt(240, 256, 0.58);
  return (
    zn(e, 18, 204, 280, 510, 18, 2.3, 0.72, 0.6, 1.8),
    sn(e, 18, 204, 280, 510, 4, 0.52, 0.62, 1),
    e
  );
}
function QFe() {
  const e = jt(270, 256, 0.6),
    t = [174.61, 220, 261.63, 220, 293.66, 220];
  return (
    t.forEach((n, r) => sn(e, 16 + r * 36, 34 + r * 36, n, n, 3, 0.74, 0.6, 0.95)),
    t
      .slice()
      .reverse()
      .forEach((n, r) => sn(e, 16 + r * 36, 34 + r * 36, n * 1.5, n * 1.5, 2, 0.33, 0.5, 0.85)),
    e
  );
}
function UFe() {
  const e = jt(255, 256, 0.62);
  return (
    [146.83, 174.61, 220, 261.63, 220, 174.61, 196].forEach((n, r) =>
      sn(e, 18 + r * 32, 40 + r * 32, n, n * 1.015, 4, 0.72, 0.64, 1.05)
    ),
    e
  );
}
function KFe() {
  const e = jt(220, 256, 0.82);
  return (sn(e, 26, 194, 110, 110, 8, 0.95, 0.86, 1.1), e);
}
function $Fe() {
  const e = jt(240, 256, 0.76);
  return (
    sn(e, 24, 204, 98, 98, 6, 0.6, 0.76, 1.1),
    sn(e, 24, 204, 147, 147, 5, 0.55, 0.74, 1.1),
    sn(e, 24, 204, 196, 196, 4, 0.45, 0.72, 1.05),
    e
  );
}
function XFe() {
  const e = jt(260, 256, 0.72);
  return (
    sn(e, 20, 230, 220, 233, 5, 0.48, 0.72, 1.4),
    sn(e, 28, 238, 293.66, 310, 4, 0.46, 0.72, 1.35),
    sn(e, 18, 220, 392, 380, 3, 0.32, 0.72, 1.25),
    sr(e, 130, Rt(2700, e.height), 58, 26, 90, 0.08, 0.38, 0.62, 304),
    e
  );
}
function YFe() {
  const e = jt(220, 256, 0.8);
  return (
    sn(e, 28, 188, 65.41, 65.41, 9, 0.86, 0.82, 1.1),
    sn(e, 28, 188, 130.81, 130.81, 7, 0.62, 0.8, 1.05),
    e
  );
}
function JFe() {
  const e = jt(260, 256, 0.74);
  return (
    sn(e, 20, 230, 110, 165, 5, 0.66, 0.72, 1.2),
    sn(e, 20, 230, 220, 330, 5, 0.58, 0.72, 1.2),
    sn(e, 20, 230, 440, 660, 5, 0.45, 0.72, 1.1),
    e
  );
}
function ZFe() {
  const e = jt(220, 256, 0.68);
  return (
    sn(e, 30, 180, 180, 190, 4, 0.38, 0.62, 1.1),
    $a(e, 24, 188, 780, 820, 5.6, 0.55, 0.68),
    $a(e, 28, 184, 1280, 1360, 4.8, 0.44, 0.7),
    $a(e, 34, 176, 2550, 2700, 4.2, 0.26, 0.74),
    e
  );
}
function eTe() {
  const e = jt(220, 256, 0.66);
  return (
    sn(e, 28, 190, 220, 240, 4, 0.3, 0.62, 1),
    $a(e, 20, 194, 380, 420, 4.6, 0.32, 0.64),
    $a(e, 24, 190, 2100, 2400, 3.5, 0.5, 0.66),
    $a(e, 30, 180, 3200, 3500, 3.2, 0.28, 0.68),
    e
  );
}
function tTe() {
  const e = jt(220, 256, 0.7);
  return (
    sn(e, 26, 182, 120, 130, 4, 0.42, 0.68, 1.15),
    $a(e, 24, 186, 380, 430, 6.2, 0.56, 0.72),
    $a(e, 30, 176, 820, 900, 5.2, 0.34, 0.74),
    e
  );
}
function nTe() {
  const e = jt(230, 256, 0.64);
  return (
    sn(e, 20, 196, 146, 166, 5, 0.4, 0.58, 1.1),
    $a(e, 22, 192, 520, 580, 6.8, 0.62, 0.66),
    $a(e, 36, 178, 1700, 1900, 3.8, 0.25, 0.6),
    e
  );
}
function rTe() {
  const e = jt(230, 256, 0.34);
  return (
    sr(e, 90, Rt(2200, e.height), 50, 34, 120, 0.12, 0.1, 0.26, 406),
    sr(e, 148, Rt(4100, e.height), 44, 40, 130, 0.1, 0.06, 0.22, 407),
    $a(e, 42, 176, 950, 1100, 4.5, 0.2, 0.28),
    e
  );
}
function aTe() {
  const e = jt(140, 256, 0.38);
  return (
    sn(e, 18, 28, 440, 448, 6, 0.96, 0.34, 1.15),
    sn(e, 28, 78, 448, 430, 5, 0.54, 0.32, 0.95),
    gR(e, 16, Rt(2800, e.height), 1.8, 8, 0.22, 0.2),
    e
  );
}
function oTe() {
  const e = jt(170, 256, 0.42);
  return (
    sn(e, 16, 34, 523.25, 530, 7, 0.92, 0.4, 1.05),
    zn(e, 34, 118, 530, 330, 70, 2.2, 0.3, 0.32, 1.5),
    zn(e, 30, 122, 1060, 660, 120, 2.1, 0.22, 0.3, 1.8),
    e
  );
}
function iTe() {
  const e = jt(180, 256, 0.28);
  return (
    zn(e, 10, 60, 1400, 900, 240, 3.2, 0.5, 0.24, 2.1),
    zn(e, 14, 68, 2800, 1700, 420, 3.5, 0.35, 0.22, 1.8),
    sr(e, 80, Rt(3e3, e.height), 28, 28, 110, 0.1, 0.04, 0.18, 510),
    e
  );
}
function sTe() {
  const e = jt(210, 256, 0.24);
  return (TM(e, 20, 188, 12, 4200, 1200, 0.22, 0.12), TM(e, 22, 192, 24, 1800, 700, 0.3, 0.18), e);
}
function lTe() {
  const e = jt(200, 256, 0.36);
  return (
    zn(e, 14, 96, 320, 1900, 35, 4.2, 0.42, 0.3, 1.4),
    zn(e, 26, 108, 380, 2600, 44, 4.4, 0.28, 0.26, 1.2),
    sn(e, 18, 78, 210, 250, 4, 0.38, 0.4, 0.9),
    e
  );
}
function cTe() {
  const e = jt(220, 256, 0.45);
  return (
    sr(e, 78, Rt(5200, e.height), 36, 42, 180, 0.12, 0.08, 0.35, 610),
    sr(e, 126, Rt(3600, e.height), 42, 48, 220, 0.13, 0.12, 0.4, 611),
    sr(e, 164, Rt(7200, e.height), 28, 34, 120, 0.11, 0.06, 0.28, 612),
    e
  );
}
function uTe() {
  const e = jt(240, 256, 0.3);
  return (
    sr(e, 80, Rt(7800, e.height), 44, 16, 120, 0.08, 0.05, 0.18, 701),
    sr(e, 158, Rt(9200, e.height), 52, 18, 130, 0.08, 0.05, 0.16, 702),
    Ba(e, 30, Rt(8500, e.height), 208, Rt(9100, e.height), 1.2, 4.8, 0.09, 0.18),
    e
  );
}
function dTe() {
  const e = jt(230, 256, 0.32);
  return (
    TM(e, 18, 210, 10, 6400, 2200, 0.14, 0.1),
    sr(e, 118, Rt(5e3, e.height), 80, 56, 180, 0.06, 0.08, 0.2, 711),
    e
  );
}
function mTe() {
  const e = jt(220, 256, 0.18);
  return (
    sr(e, 108, Rt(9800, e.height), 86, 44, 320, 0.075, 0.02, 0.11, 720),
    sr(e, 140, Rt(6800, e.height), 50, 34, 180, 0.05, 0.03, 0.12, 721),
    e
  );
}
function pTe() {
  const e = jt(240, 256, 0.26);
  return (
    Ba(e, 18, Rt(1900, e.height), 220, Rt(2400, e.height), 1.4, 8.5, 0.1, 0.2),
    sr(e, 120, Rt(3e3, e.height), 70, 22, 180, 0.08, 0.08, 0.22, 735),
    e
  );
}
function hTe() {
  const e = jt(200, 256, 0.56),
    t = Rt(1200, e.height);
  return (
    hQ(e, 100, t, 66, 38, 1, 0.58),
    Ba(e, 38, t, 100, Rt(700, e.height), 1.1, 1.7, 0.18, 0.48),
    Ba(e, 100, Rt(700, e.height), 162, t, 1.1, 1.7, 0.18, 0.48),
    Ba(e, 38, t, 100, Rt(2200, e.height), 1.1, 1.7, 0.18, 0.48),
    Ba(e, 100, Rt(2200, e.height), 162, t, 1.1, 1.7, 0.18, 0.48),
    e
  );
}
function fTe() {
  const e = jt(240, 256, 0.52),
    t = 26,
    n = 210,
    r = [220, 280, 360, 460],
    a = [520, 880, 1320, 1850];
  for (let o = 0; o < r.length; o++)
    Ba(e, t, Rt(r[o], e.height), n, Rt(a[o], e.height), 1, 1.5 + o * 0.35, 0.3 - o * 0.04, 0.44);
  return e;
}
function gTe() {
  const e = jt(240, 256, 0.5);
  return (
    zn(e, 20, 216, 260, 2200, 0, 1, 0.22, 0.5, 1.5),
    zn(e, 20, 216, 2200, 260, 0, 1, 0.22, 0.5, 1.5),
    zn(e, 20, 216, 400, 3200, 20, 3, 0.16, 0.48, 1.2),
    zn(e, 20, 216, 3200, 400, 20, 3, 0.16, 0.48, 1.2),
    e
  );
}
function bTe() {
  const e = jt(260, 256, 0.46),
    t = 126,
    n = Rt(1200, e.height),
    r = 3.4,
    a = 220;
  let o = t,
    i = n;
  for (let s = 1; s <= a; s++) {
    const l = s / a,
      c = l * Math.PI * 2 * r,
      d = 10 + l * 84,
      p = 8 + l * 34,
      f = t + Math.cos(c) * d,
      b = n + Math.sin(c) * p;
    (Ba(e, o, i, f, b, 0.95, 1.4, 0.2 + l * 0.12, 0.42), (o = f), (i = b));
  }
  return e;
}
function yTe() {
  const e = jt(250, 256, 0.5),
    t = mQ(880);
  for (let n = 16; n < 232; n += 6) {
    const r = 22 + t() * 170,
      a = 26 + t() * 42;
    for (let o = 0; o < r; o++) (FM(e, n, a + o, 0.22, 0.52), FM(e, n + 1, a + o, 0.15, 0.5));
  }
  return (Ba(e, 14, Rt(1700, e.height), 230, Rt(1700, e.height), 1, 1.2, 0.12, 0.44), e);
}
function STe() {
  const e = jt(260, 256, 0.72);
  return (
    sn(e, 20, 232, 196, 212, 9, 0.78, 0.72, 1.05),
    zn(e, 24, 228, 2900, 3600, 85, 3.2, 0.12, 0.38, 2.4),
    zn(e, 24, 228, 4800, 6200, 120, 2.5, 0.08, 0.28, 2.8),
    e
  );
}
function vTe() {
  const e = jt(210, 256, 0.64);
  return (
    pQ(e, 18, 170, 220, 260, 6, 0.84, 0.62, 1.1),
    $a(e, 30, 178, 1400, 1800, 3.8, 0.18, 0.52),
    e
  );
}
function ATe() {
  const e = jt(240, 256, 0.48);
  return (
    sn(e, 26, 210, 523.25, 546, 4, 0.56, 0.5, 0.95),
    sr(e, 126, Rt(6200, e.height), 62, 24, 160, 0.06, 0.06, 0.22, 1101),
    Ba(e, 30, Rt(7800, e.height), 210, Rt(8600, e.height), 1.2, 5.5, 0.06, 0.16),
    e
  );
}
function xTe() {
  const e = jt(220, 256, 0.66);
  return (
    sn(e, 18, 72, 233.08, 246.94, 7, 0.88, 0.64, 1.2),
    sn(e, 72, 168, 246.94, 246.94, 7, 0.74, 0.64, 1.15),
    $a(e, 24, 170, 1200, 1500, 4.2, 0.16, 0.44),
    e
  );
}
function MTe() {
  const e = jt(250, 256, 0.7);
  return (
    sn(e, 20, 214, 174.61, 196, 5, 0.44, 0.68, 1.25),
    $a(e, 26, 210, 720, 860, 6, 0.34, 0.7),
    $a(e, 34, 202, 1180, 1460, 5.5, 0.28, 0.72),
    sr(e, 160, Rt(3200, e.height), 50, 22, 90, 0.06, 0.24, 0.46, 1102),
    e
  );
}
function wTe() {
  const e = jt(260, 256, 0.62);
  return (
    pQ(e, 18, 236, 110, 114, 7, 0.76, 0.6, 1.2),
    zn(e, 18, 236, 900, 1200, 30, 5, 0.12, 0.34, 2.2),
    e
  );
}
function RTe() {
  const e = jt(210, 256, 0.4);
  return (
    sn(e, 18, 36, 329.63, 336, 6, 0.82, 0.34, 1),
    zn(e, 36, 118, 660, 520, 45, 2.4, 0.22, 0.28, 1.5),
    zn(e, 40, 126, 1980, 1240, 110, 2.8, 0.12, 0.24, 1.8),
    e
  );
}
function CTe() {
  const e = jt(170, 256, 0.28);
  return (
    zn(e, 10, 70, 110, 46, 0, 1, 0.84, 0.22, 3.8),
    sr(e, 24, Rt(2400, e.height), 14, 12, 70, 0.1, 0.04, 0.16, 1103),
    e
  );
}
function kTe() {
  const e = jt(190, 256, 0.18);
  return (
    sr(e, 42, Rt(2500, e.height), 28, 26, 180, 0.14, 0.03, 0.14, 1104),
    sr(e, 70, Rt(4200, e.height), 34, 32, 200, 0.12, 0.02, 0.12, 1105),
    sn(e, 14, 48, 180, 165, 3, 0.22, 0.2, 0.9),
    e
  );
}
function PTe() {
  const e = jt(240, 256, 0.14);
  return (
    sr(e, 72, Rt(7600, e.height), 52, 34, 260, 0.09, 0.02, 0.1, 1106),
    sr(e, 140, Rt(10400, e.height), 68, 42, 320, 0.08, 0.01, 0.08, 1107),
    Ba(e, 24, Rt(6400, e.height), 220, Rt(11200, e.height), 1.2, 6.2, 0.07, 0.08),
    e
  );
}
function ITe() {
  const e = jt(210, 256, 0.26);
  return (
    zn(e, 14, 120, 520, 360, 130, 2.1, 0.34, 0.22, 1.9),
    zn(e, 18, 124, 910, 610, 210, 2.7, 0.26, 0.18, 1.8),
    zn(e, 20, 130, 1480, 980, 260, 3.2, 0.18, 0.16, 1.6),
    e
  );
}
function ETe() {
  const e = jt(200, 256, 0.22);
  return (
    zn(e, 14, 156, 3200, 260, 220, 1.6, 0.4, 0.16, 1.6),
    zn(e, 22, 160, 6800, 900, 480, 2.2, 0.18, 0.12, 1.2),
    e
  );
}
function FTe() {
  const e = jt(210, 256, 0.36),
    t = Rt(2100, e.height);
  return (
    hQ(e, 106, t, 52, 24, 0.92, 0.34),
    sr(e, 108, t, 26, 14, 90, 0.05, 0.08, 0.18, 1108),
    Ba(e, 44, Rt(1200, e.height), 166, Rt(3e3, e.height), 0.9, 1.1, 0.09, 0.22),
    Ba(e, 44, Rt(3e3, e.height), 166, Rt(1200, e.height), 0.9, 1.1, 0.09, 0.22),
    e
  );
}
function TTe() {
  const e = jt(190, 256, 0.36);
  return (
    sn(e, 14, 30, 392, 398, 6, 0.92, 0.28, 1),
    zn(e, 30, 132, 760, 540, 38, 2.2, 0.18, 0.26, 1.6),
    zn(e, 34, 138, 2140, 1180, 140, 2.8, 0.12, 0.22, 1.8),
    e
  );
}
function LTe() {
  const e = jt(200, 256, 0.34);
  return (
    sn(e, 16, 28, 261.63, 266, 7, 0.94, 0.24, 1),
    zn(e, 28, 118, 520, 420, 18, 2.1, 0.2, 0.24, 1.5),
    zn(e, 30, 124, 1560, 980, 60, 2.5, 0.12, 0.18, 1.4),
    e
  );
}
function BTe() {
  const e = jt(220, 256, 0.3);
  return (
    zn(e, 16, 118, 587, 420, 80, 1.8, 0.34, 0.18, 1.8),
    zn(e, 18, 122, 1160, 880, 120, 2.1, 0.24, 0.16, 1.8),
    zn(e, 20, 128, 1720, 1260, 200, 2.6, 0.18, 0.14, 1.6),
    e
  );
}
function DTe() {
  const e = jt(220, 256, 0.32);
  return (
    zn(e, 12, 110, 440, 350, 48, 1.9, 0.34, 0.2, 1.7),
    zn(e, 14, 118, 880, 660, 110, 2.2, 0.18, 0.18, 1.6),
    sr(e, 40, Rt(2600, e.height), 20, 18, 90, 0.06, 0.06, 0.18, 2101),
    e
  );
}
function NTe() {
  const e = jt(230, 256, 0.12);
  return (
    sr(e, 26, Rt(8200, e.height), 22, 18, 160, 0.16, 0.02, 0.1, 2102),
    sr(e, 92, Rt(10600, e.height), 70, 38, 280, 0.08, 0.01, 0.08, 2103),
    Ba(e, 18, Rt(7200, e.height), 214, Rt(12600, e.height), 1.2, 5.8, 0.07, 0.08),
    e
  );
}
function OTe() {
  const e = jt(150, 256, 0.22);
  return (
    sr(e, 18, Rt(3400, e.height), 10, 14, 70, 0.16, 0.03, 0.14, 2104),
    sn(e, 16, 34, 820, 760, 3, 0.32, 0.18, 0.8),
    e
  );
}
function _Te() {
  const e = jt(210, 256, 0.18);
  return (
    sr(e, 24, Rt(2100, e.height), 22, 24, 140, 0.14, 0.03, 0.12, 2105),
    sr(e, 86, Rt(4600, e.height), 60, 36, 220, 0.08, 0.02, 0.1, 2106),
    sn(e, 14, 42, 190, 170, 3, 0.18, 0.2, 0.9),
    e
  );
}
function zTe() {
  const e = jt(250, 256, 0.42);
  return (
    [440, 660, 550, 880, 740, 990].forEach((n, r) =>
      sn(e, 16 + r * 34, 32 + r * 34, n, n * 1.015, 6, 0.7, 0.4, 1)
    ),
    zn(e, 22, 220, 4800, 1200, 140, 2.8, 0.14, 0.24, 1.8),
    e
  );
}
function jTe() {
  const e = jt(240, 256, 0.74);
  return (
    sn(e, 20, 220, 82.41, 82.41, 8, 0.78, 0.72, 1.2),
    sn(e, 24, 214, 164.81, 164.81, 6, 0.46, 0.68, 1.2),
    sr(e, 160, Rt(2400, e.height), 56, 30, 80, 0.08, 0.34, 0.58, 920),
    e
  );
}
function GTe() {
  const e = jt(230, 256, 0.63);
  return (
    sn(e, 16, 196, 180, 230, 5, 0.4, 0.58, 1.1),
    $a(e, 24, 190, 700, 1e3, 5.8, 0.4, 0.66),
    $a(e, 26, 184, 1200, 1900, 4.6, 0.34, 0.66),
    zn(e, 160, 220, 3800, 900, 80, 1.5, 0.1, 0.3, 2.2),
    e
  );
}
function HTe() {
  const e = jt(180, 256, 0.34);
  return (
    sn(e, 16, 28, 370, 380, 6, 0.92, 0.28, 1),
    sn(e, 28, 78, 380, 340, 5, 0.44, 0.26, 0.95),
    TM(e, 24, 136, 16, 4200, 900, 0.15, 0.12),
    e
  );
}
function VTe() {
  const e = jt(240, 256, 0.3);
  return (
    sr(e, 110, Rt(5200, e.height), 80, 42, 260, 0.08, 0.05, 0.2, 950),
    zn(e, 30, 214, 900, 2200, 35, 2.4, 0.12, 0.24, 2.2),
    e
  );
}
function WTe() {
  const e = jt(260, 256, 0.56);
  return (
    sn(e, 24, 236, 140, 210, 5, 0.48, 0.52, 1.3),
    sn(e, 24, 236, 280, 420, 5, 0.36, 0.5, 1.2),
    zn(e, 40, 226, 2500, 6200, 120, 2.2, 0.13, 0.36, 3.2),
    e
  );
}
function zf(e, t, n, r) {
  return { id: e, name: t, description: n, category: "legacy", legacy: !0, stamp: r() };
}
const qTe = [
    {
      id: "rising-third-call",
      name: "Rising Third Call",
      description: "Clear four-part call in minor-third steps.",
      category: "melodic",
      stamp: VFe()
    },
    {
      id: "zigzag-pentatonic",
      name: "Zigzag Pentatonic",
      description: "Bouncing pentatonic figure with a clear zigzag structure.",
      category: "melodic",
      stamp: WFe()
    },
    {
      id: "glide-call",
      name: "Glide Call",
      description: "Curved melodic line with a smooth pulling motion.",
      category: "melodic",
      stamp: qFe()
    },
    {
      id: "mirror-waltz",
      name: "Mirror Waltz",
      description: "Mirror-like 3/4 motif structure with an upper response figure.",
      category: "melodic",
      stamp: QFe()
    },
    {
      id: "modal-lantern",
      name: "Modal Lantern",
      description: "Modal phrase with a warm midrange focus.",
      category: "melodic",
      stamp: UFe()
    },
    {
      id: "violin-bow",
      name: "Violin Bow",
      description: "String-like bowed sound with a resinous high-frequency component.",
      category: "melodic",
      stamp: STe()
    },
    {
      id: "clarinet-chirp",
      name: "Clarinet Chirp",
      description: "Reed-like figure with an odd-harmonic focus.",
      category: "melodic",
      stamp: vTe()
    },
    {
      id: "flute-breath",
      name: "Flute Breath",
      description: "Bright flute tone with air in the upper spectrum.",
      category: "melodic",
      stamp: ATe()
    },
    {
      id: "trumpet-call",
      name: "Trumpet Call",
      description: "Brass-like call with a compact resonance core.",
      category: "melodic",
      stamp: xTe()
    },
    {
      id: "overtone-ladder",
      name: "Overtone Ladder",
      description: "Neutral fundamental with a clean harmonic comb.",
      category: "harmonic",
      stamp: KFe()
    },
    {
      id: "open-fifth-frame",
      name: "Open Fifth Frame",
      description: "Open harmonic frame built from root, fifth, and octave relations.",
      category: "harmonic",
      stamp: $Fe()
    },
    {
      id: "suspended-cloud",
      name: "Suspended Cloud",
      description: "Floating harmonic surface with a soft upper haze.",
      category: "harmonic",
      stamp: XFe()
    },
    {
      id: "organ-pillar",
      name: "Organ Pillar",
      description: "Deep pillar tone with broad harmonic stability.",
      category: "harmonic",
      stamp: YFe()
    },
    {
      id: "shepard-ramp",
      name: "Shepard Ramp",
      description: "Illusionsartige gestapelte Aufwaertsbewegung.",
      category: "harmonic",
      stamp: JFe()
    },
    {
      id: "choir-bloom",
      name: "Choir Bloom",
      description: "Choir-like vocal surface with a resonant midrange opening.",
      category: "harmonic",
      stamp: MTe()
    },
    {
      id: "reed-drone",
      name: "Reed Drone",
      description: "Dark drone body with a reed-like odd-partial character.",
      category: "harmonic",
      stamp: wTe()
    },
    {
      id: "ah-body",
      name: "Ah Body",
      description: "Warm vocal-like resonance body with clear formant bands.",
      category: "vocal",
      stamp: ZFe()
    },
    {
      id: "ee-beam",
      name: "Ee Beam",
      description: "Bright focused vocal beam with a narrow formant center.",
      category: "vocal",
      stamp: eTe()
    },
    {
      id: "oo-hollow",
      name: "Oo Hollow",
      description: "Round hollow vocal body with deep resonance.",
      category: "vocal",
      stamp: tTe()
    },
    {
      id: "throat-formant",
      name: "Throat Formant",
      description: "Dark, rougher throat-tone body.",
      category: "vocal",
      stamp: nTe()
    },
    {
      id: "whisper-vowel",
      name: "Whisper Vowel",
      description: "Breathy vocal haze with a loose formant core.",
      category: "vocal",
      stamp: rTe()
    },
    {
      id: "pluck-needle",
      name: "Pluck Needle",
      description: "Short precise attack stamp with a fast decay.",
      category: "attack",
      stamp: aTe()
    },
    {
      id: "bell-core",
      name: "Bell Core",
      description: "Bell-like core with an inharmonic afterglow.",
      category: "attack",
      stamp: oTe()
    },
    {
      id: "metal-burst",
      name: "Metal Burst",
      description: "Metallic spectral impulse for percussive accents.",
      category: "attack",
      stamp: iTe()
    },
    {
      id: "click-ladder",
      name: "Click Ladder",
      description: "Repetitive click columns for rhythmic peaks.",
      category: "attack",
      stamp: sTe()
    },
    {
      id: "snap-rake",
      name: "Snap Rake",
      description: "Scratchy attack fan with a tonal underpinning.",
      category: "attack",
      stamp: lTe()
    },
    {
      id: "kalimba-tine",
      name: "Kalimba Tine",
      description: "Clear thumb-piano sound with a natural metallic decay.",
      category: "melodic",
      stamp: TTe()
    },
    {
      id: "muted-piano-note",
      name: "Muted Piano Note",
      description: "Muted piano tone with a natural pitched decay.",
      category: "melodic",
      stamp: LTe()
    },
    {
      id: "tubular-bell",
      name: "Tubular Bell",
      description: "Clearly pitched bell tone with a slow metallic decay.",
      category: "melodic",
      stamp: BTe()
    },
    {
      id: "handpan-ding",
      name: "Handpan Ding",
      description: "Round metallic ding with a singing ring-out.",
      category: "melodic",
      stamp: DTe()
    },
    {
      id: "tine-keys",
      name: "Tine Keys",
      description: "Electric-piano-like tine attack with a glassy afterglow.",
      category: "attack",
      stamp: RTe()
    },
    {
      id: "kick-body",
      name: "Kick Body",
      description: "Deep kick body with a short click component.",
      category: "attack",
      stamp: CTe()
    },
    {
      id: "snare-dust",
      name: "Snare Dust",
      description: "Noisy snare body with a loose tonal center.",
      category: "attack",
      stamp: kTe()
    },
    {
      id: "brushed-snare",
      name: "Brushed Snare",
      description: "Naturally decaying snare with a softer brush envelope.",
      category: "attack",
      stamp: _Te()
    },
    {
      id: "open-hat-shimmer",
      name: "Open Hat Shimmer",
      description: "Decaying hi-hat fan noise with a long high-frequency tail.",
      category: "attack",
      stamp: NTe()
    },
    {
      id: "wood-rim-click",
      name: "Wood Rim Click",
      description: "Short wooden rim impulse with a small pitched residual core.",
      category: "attack",
      stamp: OTe()
    },
    {
      id: "gamelan-plate",
      name: "Gamelan Plate",
      description: "Inharmonic metal plate with a distant Asian character.",
      category: "attack",
      stamp: ITe()
    },
    {
      id: "grain-mist",
      name: "Grain Mist",
      description: "Airy, controlled grain cloud as layer material.",
      category: "texture",
      stamp: cTe()
    },
    {
      id: "air-band",
      name: "Air Band",
      description: "Fine high-frequency band for breath and shimmer.",
      category: "texture",
      stamp: uTe()
    },
    {
      id: "shimmer-rain",
      name: "Shimmer Rain",
      description: "Glittering pointillistic rain texture in upper registers.",
      category: "texture",
      stamp: dTe()
    },
    {
      id: "frost-noise",
      name: "Frost Noise",
      description: "Cold dense high-frequency texture without a clear tonal core.",
      category: "texture",
      stamp: mTe()
    },
    {
      id: "velvet-hiss",
      name: "Velvet Hiss",
      description: "Silky noise band for subtle atmosphere.",
      category: "texture",
      stamp: pTe()
    },
    {
      id: "cymbal-wash",
      name: "Cymbal Wash",
      description: "Broad high-frequency surface like a decaying cymbal.",
      category: "texture",
      stamp: PTe()
    },
    {
      id: "diamond-body",
      name: "Diamond Body",
      description: "Symmetrical sound body for rotation and morphing.",
      category: "transform",
      stamp: hTe()
    },
    {
      id: "laser-zap",
      name: "Laser Zap",
      description: "Sci-fi spectral sweep for futuristic accents.",
      category: "transform",
      stamp: ETe()
    },
    {
      id: "glass-orb",
      name: "Glass Orb",
      description: "Glassy resonance sphere as a rotatable sound object.",
      category: "transform",
      stamp: FTe()
    },
    {
      id: "fan-bridge",
      name: "Fan Bridge",
      description: "Fanning bridge shape between a narrow start and broad end.",
      category: "transform",
      stamp: fTe()
    },
    {
      id: "cross-lattice",
      name: "Cross Lattice",
      description: "Crossing grid as a transformable structural building block.",
      category: "transform",
      stamp: gTe()
    },
    {
      id: "spiral-knot",
      name: "Spiral Knot",
      description: "Spiral surface for Twirl and Warp experiments.",
      category: "transform",
      stamp: bTe()
    },
    {
      id: "barcode-grid",
      name: "Barcode Grid",
      description: "Graphic grid columns as rhythmic-spectral raw material.",
      category: "transform",
      stamp: yTe()
    }
  ],
  QTe = [
    zf(
      "legacy-bell-constellation",
      "Bell Constellation (Legacy)",
      "Earlier shimmering bell arpeggio with a sweeping tail.",
      zTe
    ),
    zf(
      "legacy-dusk-organ",
      "Dusk Organ (Legacy)",
      "Earlier broad organ stack from the first design cycle.",
      jTe
    ),
    zf(
      "legacy-vowel-sigh",
      "Vowel Sigh (Legacy)",
      "Older vocal-like shape with an extended tail.",
      GTe
    ),
    zf(
      "legacy-marimba-glint",
      "Marimba Glint (Legacy)",
      "Older percussive motif stamp with a click component.",
      HTe
    ),
    zf(
      "legacy-mist-shimmer",
      "Mist Shimmer (Legacy)",
      "Older mixed texture with tonal movement.",
      VTe
    ),
    zf(
      "legacy-aurora-stack",
      "Aurora Stack (Legacy)",
      "Aeltere breit gestapelte Flaechenstruktur.",
      WTe
    )
  ],
  UTe = [...qTe, ...QTe].map(GFe),
  Wb = UTe.map((e) => ({
    ...e,
    tags: [...e.tags],
    recommendedRenderModes: [...e.recommendedRenderModes],
    stamp: PM(e.stamp)
  }));
// TS-MOD-23: Spectrogram palettes, LUT builder, Forge material helpers, archive codec & identity keys
// live in src/ts/runtime/spectralArchiveCodec.ts (__XenTs_spectralArchiveCodec).
const {
  magmaPalette: fQ,
  SPECTROGRAM_PALETTES: xO,
  buildPaletteLut: bE,
  sanitizeForgeMaterialName: Wp,
  hasValidMonoAudioSource: bR,
  cloneSpectralStampGrid: yR,
  encodeFloat32Base64: Ri,
  decodeFloat32Base64: Ci,
  serializeAnalysisCache: bQ,
  deserializeAnalysisCache: yQ,
  serializeSyntheticForgeWorkspace: rLe,
  validateSavedWorkspacesEnvelope: sLe,
  validateCurrentWorkspaceEnvelope: lLe,
  planWorkspaceRecordImport: cLe,
  archiveJsonReplacer: pLe,
  formatOptionalFixed: dp,
  normalizeLookupKey: mp,
  buildMaterialIdentityKey: wQ,
  buildMaterialRowIdentityKey: xLe,
  buildMaterialArchiveIdentityKey: MLe,
  buildSampleIdentityKey: LQ,
  buildSampleDedupKey: _Le,
  buildArchivedSampleIdentityKey: zLe,
  normalizeProjectNameKey: CO,
} = __XenTs_spectralArchiveCodec;
const SR = mp,
  ky = dp;
bE(fQ);
/* xen-lazy:canonical */
function ZTe(e = 1536, t = 384) {
  return new ph(e, t);
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
const yE = "xensonar:spectral-forge-package-workspace-restored",
  aLe = (e) => __XenTs_spectralArchiveCodec.deserializeSyntheticForgeWorkspace(e, dQ),
  oLe = (e) => __XenTs_spectralArchiveCodec.encodeSyntheticForgeProjectRecord(e, __ForgeProjectSnapshot),
  iLe = (e) => __XenTs_spectralArchiveCodec.decodeSyntheticForgeProjectRecord(e, __ForgeProjectSnapshot);
function AQ(e) {
  const parts = [];
  __XenPackageExportStreamP315.write(parts, e, pLe);
  return parts;
}
function Tk(e, t) {
  e.push("[");
  t.forEach((n, r) => {
    if (r > 0) e.push(",");
    __XenPackageExportStreamP315.write(e, n, pLe);
  });
  e.push("]");
}
function hLe(e, t) {
  __XenPackageExportStreamP315.write(e, t, pLe);
}
function Q1(e, t, n) {
  (n.value ? (n.value = !1) : e.push(","), e.push(JSON.stringify(t), ":"));
}
function fLe(e) {
  return e.sections.map((t) => {
    const n = { kind: t.kind, summary: t.summary, warnings: t.warnings };
    return ($Ee(t.kind) && (n.payload = t.payload), n);
  });
}
function gLe(e) {
  const t = ["{"],
    n = { value: !0 },
    r = (o, i) => {
      __XenPackageExportTraceP315.step("json-field:" + o);
      Q1(t, o, n);
      hLe(t, i);
    },
    a = (o, i) => {
      __XenPackageExportTraceP315.step("json-field:" + o);
      Q1(t, o, n);
      Tk(t, i);
    };
  return (
    r("format", e.format),
    r("version", e.version),
    r("packageId", e.packageId),
    r("exportedAt", e.exportedAt),
    r("label", e.label),
    a("warnings", e.warnings),
    a("sections", fLe(e)),
    r("workspace", e.workspace),
    a("projects", e.projects),
    a("samples", e.samples),
    r("gridLibrary", e.gridLibrary),
    r("customRasterPresets", e.customRasterPresets),
    r("customRasterPresetLibrary", e.customRasterPresetLibrary),
    r("customRasterPresetLibraryV1", e.customRasterPresetLibrary),
    r("materialLibrary", e.materialLibrary),
    r("rootFollowBank", e.rootFollowBank),
    r("bassClipLibrary", e.bassClipLibrary),
    r("bassPatternLibrary", e.bassPatternLibrary),
    r("bassPatterns", e.bassPatterns),
    r("bassPatternLibraryV1", e.bassPatterns),
    r("drumConfigLibrary", e.drumConfigLibrary),
    Q1(t, "spectralForgeProjects", n),
    e.spectralForgeProjects
      ? (t.push('{"projects":'), Tk(t, e.spectralForgeProjects.projects), t.push("}"))
      : t.push("null"),
    r("syntheticForgeSavedWorkspaces", e.syntheticForgeSavedWorkspaces),
    r("syntheticForgeCurrentWorkspace", e.syntheticForgeCurrentWorkspace),
    Q1(t, "spectralForgeCustomStamps", n),
    e.spectralForgeCustomStamps
      ? (t.push('{"stamps":'), Tk(t, e.spectralForgeCustomStamps.stamps), t.push("}"))
      : t.push("null"),
    r("residentConstellations", e.residentConstellations),
    r("room3ResidentConstellations", e.room3ResidentConstellations),
    r("browserLocalStorage", e.browserLocalStorage),
    r("donorLibrary", e.donorLibrary ?? null),
    r("forgeExperiment", e.forgeExperiment ?? null),
    t.push("}"),
    t
  );
}
function xQ(e, t) {
  try {
    __XenPackageExportTraceP315.step("json-serialize-start", {
      samples: e.samples?.length ?? 0,
      projects: e.projects?.length ?? 0
    });
    const parts = gLe(e);
    __XenPackageExportTraceP315.step("json-parts-ready", { chunks: parts.length });
    const download = Uj(parts, t, { prefix: "xensonar" });
    __XenPackageExportTraceP315.finish({ bytes: download.byteLength, chunks: parts.length });
    return download;
  } catch (error) {
    __XenPackageExportTraceP315.fail(error);
    throw error;
  }
}
function bLe(e, t) {
  const n = xQ(e, t),
    r = document.createElement("a");
  ((r.href = n.url),
    (r.download = n.filename),
    document.body.appendChild(r),
    r.click(),
    r.remove(),
    window.setTimeout(() => Ox(n), 1200));
}
function yLe(e, t) {
  const n = JSON.parse(t),
    r = Wj({
      parsed: n,
      expectedFormat: V7,
      expectedVersion: W7,
      fallbackLabel: "Xensonar-Melodic-Workspace",
      fallbackPackageId: e.buildWorkspaceArchivePackageId()
    }),
    a = Xo(n, [yt.workspace]),
    o = Xo(n, [yt.savedProjects]),
    i = Xo(n, [yt.sampleLibrary]),
    s = Xo(n, Vb.gridLibrary),
    l = Xo(n, [yt.materialLibrary]),
    c = Xo(n, [yt.rootFollowBank]),
    d = Xo(n, Vb.bassClipLibrary),
    p = Xo(n, [yt.drumConfigLibrary]),
    f = Xo(n, [yt.spectralForgeProjectLibrary]),
    b = Xo(n, [yt.spectralForgeCustomStampLibrary]),
    g = Xo(n, Vb.syntheticForgeSavedWorkspaces),
    y = Xo(n, Vb.syntheticForgeCurrentWorkspace),
    x = Xo(n, Vb.residentConstellations),
    A = Xo(n, [yt.browserLocalStorage]),
    M = vt(a) ? a : vt(n) ? n.workspace : null;
  if (!vt(M)) throw new Error("Workspace is missing from the package.");
  const v = Array.isArray(o) ? o : vt(n) && Array.isArray(n.projects) ? n.projects : [],
    w = Array.isArray(i) ? i : vt(n) && Array.isArray(n.samples) ? n.samples : [],
    R = V6(s ?? Ck(n, Rk.customRasterPresetLibrary)),
    k = R,
    I = R,
    E = ZEe(l ?? (vt(n) ? n.materialLibrary : null)),
    F = tFe(c ?? (vt(n) ? n.rootFollowBank : null)),
    L = oFe(d ?? Ck(n, Rk.bassClipLibrary)),
    B = L,
    O = L,
    T = bfe(p ?? (vt(n) ? n.drumConfigLibrary : null)),
    _ = eQ(f ?? (vt(n) ? n.spectralForgeProjects : null)),
    G = sQ(b ?? (vt(n) ? n.spectralForgeCustomStamps : null)),
    j = sLe(
      g ?? (vt(n) ? (n.syntheticForgeSavedWorkspaces ?? n.spectralForgeSavedWorkspaces) : null)
    ),
    N = lLe(
      y ?? (vt(n) ? (n.syntheticForgeCurrentWorkspace ?? n.spectralForgeCurrentWorkspace) : null)
    ),
    W = SH(x ?? Ck(n, Rk.residentConstellations)),
    V = W,
    U = U7(A ?? (vt(n) ? n.browserLocalStorage : null)),
    H = e.cloneArchiveProject(M),
    q = v.map((J) => e.cloneArchiveProject(J)),
    K = w.map((J) => J),
    Y = [
      Bn(yt.workspace, H, typeof M.name == "string" ? M.name : void 0),
      Bn(yt.savedProjects, q, `${v.length} projects `),
      Bn(yt.sampleLibrary, K, `${w.length} Samples`),
      Bn(yt.gridLibrary, R, R ? `${R.customTunings.length} custom grids` : "no grids"),
      Bn(
        yt.customRasterPresetLibrary,
        k,
        k ? `${k.customTunings.length} custom grid preset(s)` : "no custom grid presets"
      ),
      Bn(
        yt.customRasterPresets,
        I,
        I ? `${I.customTunings.length} custom grid preset(s)` : "no custom grid presets"
      ),
      Bn(yt.materialLibrary, E, E ? `${E.entries.length} Materialspuren` : "no materials"),
      Bn(
        yt.rootFollowBank,
        F,
        F ? `${F.memberIds.length} Root-Follow-Loop(s)` : "no Root Follow bank"
      ),
      Bn(yt.bassClipLibrary, L, L ? `${L.clips.length} Basslauf-Arbeitskopie(n)` : "no bass lines"),
      Bn(yt.bassPatternLibrary, B, B ? `${B.clips.length} Bass-Pattern(s)` : "no bass patterns"),
      Bn(yt.bassPatterns, O, O ? `${O.clips.length} Bass-Pattern(s)` : "no bass patterns"),
      Bn(
        yt.drumConfigLibrary,
        T,
        T
          ? `${T.entries.length} Drum-Pattern(s)${T.playlist ? " · Playlist" : ""}`
          : "no drum patterns"
      ),
      Bn(
        yt.spectralForgeProjectLibrary,
        _,
        _ ? `${_.projects.length} SpectralForge-Projekt(e)` : "no Spectral Forge projects"
      ),
      Bn(
        yt.spectralForgeCustomStampLibrary,
        G,
        G ? `${G.stamps.length} SpectralForge-Stempel` : "no Spectral Forge stamps"
      ),
      Bn(
        yt.syntheticForgeSavedWorkspaceLibrary,
        j,
        j
          ? `${j.projects.length} saved Synthetic Forge workspaces`
          : "no saved SyntheticForge workspace states"
      ),
      Bn(
        yt.syntheticForgeCurrentWorkspace,
        N,
        N ? "current Synthetic Forge workspace" : "no open Synthetic Forge workspace"
      ),
      Bn(
        yt.residentConstellationLibrary,
        W,
        W ? `${W.entries.length} resident constellations` : "no resident constellations"
      ),
      Bn(
        yt.browserLocalStorage,
        U,
        U ? `${U.entries.length} browser storage entries` : "no browser-storage mirror"
      )
    ];
  return {
    ...r,
    sections: Y,
    workspace: H,
    projects: q,
    samples: K,
    gridLibrary: R,
    customRasterPresets: k,
    customRasterPresetLibrary: I,
    materialLibrary: E,
    rootFollowBank: F,
    bassClipLibrary: L,
    bassPatternLibrary: B,
    bassPatterns: O,
    drumConfigLibrary: T,
    spectralForgeProjects: _,
    spectralForgeCustomStamps: G,
    syntheticForgeSavedWorkspaces: j,
    syntheticForgeCurrentWorkspace: N,
    residentConstellations: W,
    room3ResidentConstellations: V,
    browserLocalStorage: U,
    donorLibrary: vt(n.donorLibrary) ? n.donorLibrary : null,
    forgeExperiment: vt(n.forgeExperiment) ? n.forgeExperiment : null,
    warnings: r.warnings
  };
}
function MQ() {
  return wS("pkg");
}
function AE(e) {
  return {
    ...e,
    composer: $n(e.composer),
    patternVariants: Bi(e.patternVariants),
    patternLinks: Di(e.patternLinks)
  };
}
function SLe(e) {
  const t = e.packageId ?? MQ(),
    n = AE({
      ...e.workspace,
      origin: e.workspace.origin ?? "browserLocal",
      sourcePackageId: e.workspace.sourcePackageId ?? null,
      syncState: e.workspace.syncState ?? "localOnly",
      contentHash:
        e.workspace.contentHash ??
        al(JSON.stringify(e.workspace.composer) + JSON.stringify(e.workspace.patternVariants))
    }),
    r = e.projects.map((k) =>
      AE({
        ...k,
        origin: k.origin ?? "browserLocal",
        sourcePackageId: k.sourcePackageId ?? null,
        syncState: k.syncState ?? "localOnly",
        contentHash:
          k.contentHash ?? al(JSON.stringify(k.composer) + JSON.stringify(k.patternVariants))
      })
    ),
    a = e.samples.map((k) => ({
      ...k,
      contentHash:
        k.contentHash ?? al(`${k.name}|${k.sizeBytes}|${k.durationSec}|${k.dataBase64.length}`),
      origin: k.origin ?? "browserLocal",
      sourcePackageId: k.sourcePackageId ?? null,
      syncState: k.syncState ?? "localOnly"
    })),
    o = e.gridLibrary ? H6(e.gridLibrary) : null,
    i = o,
    s = o,
    l = e.materialLibrary ?? null,
    c = e.rootFollowBank ?? null,
    d = e.bassClipLibrary ?? null,
    p = d,
    f = d,
    b = e.drumConfigLibrary ?? null,
    g = e.spectralForgeProjects ?? null,
    y = e.spectralForgeCustomStamps ?? null,
    x = e.syntheticForgeSavedWorkspaces ?? null,
    A = e.syntheticForgeCurrentWorkspace ?? null,
    M = e.residentConstellations ?? yH(),
    v = M,
    w = e.browserLocalStorage ?? Q7(),
    R = [
      Bn(yt.workspace, n, n.name),
      Bn(yt.savedProjects, r, `${r.length} projects `),
      Bn(yt.sampleLibrary, a, `${a.length} Samples`),
      Bn(yt.gridLibrary, o, o ? `${o.customTunings.length} custom grids` : "no grids"),
      Bn(
        yt.customRasterPresetLibrary,
        i,
        i ? `${i.customTunings.length} custom grid preset(s)` : "no custom grid presets"
      ),
      Bn(
        yt.customRasterPresets,
        s,
        s ? `${s.customTunings.length} custom grid preset(s)` : "no custom grid presets"
      ),
      Bn(yt.materialLibrary, l, l ? `${l.entries.length} Materialspuren` : "no materials"),
      Bn(
        yt.rootFollowBank,
        c,
        c ? `${c.memberIds.length} Root-Follow-Loop(s)` : "no Root Follow bank"
      ),
      Bn(yt.bassClipLibrary, d, d ? `${d.clips.length} Basslauf-Arbeitskopie(n)` : "no bass lines"),
      Bn(yt.bassPatternLibrary, p, p ? `${p.clips.length} Bass-Pattern(s)` : "no bass patterns"),
      Bn(yt.bassPatterns, f, f ? `${f.clips.length} Bass-Pattern(s)` : "no bass patterns"),
      Bn(
        yt.drumConfigLibrary,
        b,
        b
          ? `${b.entries.length} Drum-Pattern(s)${b.playlist ? " · Playlist" : ""}`
          : "no drum patterns"
      ),
      Bn(
        yt.spectralForgeProjectLibrary,
        g,
        g ? `${g.projects.length} SpectralForge-Projekt(e)` : "no Spectral Forge projects"
      ),
      Bn(
        yt.spectralForgeCustomStampLibrary,
        y,
        y ? `${y.stamps.length} SpectralForge-Stempel` : "no Spectral Forge stamps"
      ),
      Bn(
        yt.syntheticForgeSavedWorkspaceLibrary,
        x,
        x
          ? `${x.projects.length} saved Synthetic Forge workspaces`
          : "no saved SyntheticForge workspace states"
      ),
      Bn(
        yt.syntheticForgeCurrentWorkspace,
        A,
        A ? "current Synthetic Forge workspace" : "no open Synthetic Forge workspace"
      ),
      Bn(
        yt.residentConstellationLibrary,
        M,
        M ? `${M.entries.length} resident constellations` : "no resident constellations"
      ),
      Bn(
        yt.browserLocalStorage,
        w,
        w ? `${w.entries.length} browser storage entries` : "no browser-storage mirror"
      )
    ];
  return {
    format: V7,
    version: W7,
    packageId: t,
    exportedAt: Date.now(),
    label: e.label,
    sections: R,
    workspace: n,
    projects: r,
    samples: a,
    gridLibrary: o,
    customRasterPresets: i,
    customRasterPresetLibrary: s,
    materialLibrary: l,
    rootFollowBank: c,
    bassClipLibrary: d,
    bassPatternLibrary: p,
    bassPatterns: f,
    drumConfigLibrary: b,
    spectralForgeProjects: g,
    spectralForgeCustomStamps: y,
    syntheticForgeSavedWorkspaces: x,
    syntheticForgeCurrentWorkspace: A,
    residentConstellations: M,
    room3ResidentConstellations: v,
    browserLocalStorage: w,
    warnings: e.warnings ?? []
  };
}
function vLe(e) {
  return yLe({ buildWorkspaceArchivePackageId: MQ, cloneArchiveProject: AE }, e);
}
function wO(e, t, n) {
  const r = $n(e.composer);
  return (
    (r.tracks = r.tracks.map((a) => {
      const o = a.instrumentPreset;
      if (!o?.startsWith("sample:")) return { ...a };
      const i = o.slice(7),
        s = t.get(i);
      return { ...a, instrumentPreset: s ? `sample:${s}` : a.instrumentPreset };
    })),
    {
      id: e.id,
      name: e.name,
      composer: r,
      patternVariants: Bi(e.patternVariants),
      patternLinks: Di(e.patternLinks),
      origin: n?.origin ?? e.origin ?? "importedPackage",
      sourcePackageId: n?.sourcePackageId ?? e.sourcePackageId ?? null,
      syncState: n?.syncState ?? e.syncState ?? "imported",
      contentHash: e.contentHash ?? null
    }
  );
}
function ALe() {
  return wS("mat");
}
async function wLe(e) {
  const t = Sw(await e.blob.arrayBuffer());
  return al(
    JSON.stringify({
      name: e.name,
      role: e.role,
      mimeType: e.blob.type || "audio/wav",
      dataBase64: t,
      sizeBytes: e.blob.size,
      durationSec: e.durationSec,
      bpm: e.bpm,
      bars: e.bars,
      guideSegments: e.guideSegments,
      guideMarkers: e.guideMarkers,
      loopStartSec: e.loopStartSec,
      loopEndSec: e.loopEndSec,
      rootHz: e.rootHz,
      sourceVersion: e.sourceVersion,
      renderMode: e.renderMode,
      intendedLoopDurationSec: e.intendedLoopDurationSec ?? null,
      rootFollowPreferred: e.rootFollowPreferred ?? !1,
      rootFollowGranularProfile: e.rootFollowGranularProfile ?? null,
      spectralGranularBridge: e.spectralGranularBridge ?? null,
      audioPaintImportDetailJson: e.audioPaintImportDetailJson ?? null,
      audioIdentityKey: e.audioIdentityKey ?? null,
      audioIdentitySource: e.audioIdentitySource ?? null
    })
  );
}
async function RLe() {
  return JEe(bs().entries);
}
async function CLe(e) {
  // P3.9: a short-lived import fence keeps cache and durable storage aligned.
  if (__xenMaterialImportBusy) throw new Error("Material library import already running");
  __xenMaterialImportBusy = true;
  const created = [];
  try {
    await __ensureMaterialLibraryHydrated();
    // Pending live edits must settle before we derive the replacement inventory.
    await Promise.all([...__materialWriteQueues.values()]);
    const previous = bs().entries;
    // The visible 48-entry catalog is not the durable inventory. Prevent
    // accidental overwrite of older, hidden rows without reading audio blobs.
    const persistedIds =
      e.mode === "replace"
        ? []
        : await __xenIDBTransaction(
            QT,
            "readonly",
            (store) => store.getAllKeys(),
            "Failed to inventory materials"
          );
    const used = new Set([...previous.map((row) => row.id), ...persistedIds]);
    const hashes = new Map(),
      byName = new Map();
    if (e.mode !== "replace")
      for (const row of previous) {
        if (e.mode === "merge") hashes.set(await wLe(row), row.id);
        if (e.mode === "differential") {
          const key = xLe(row),
            group = byName.get(key) ?? [];
          group.push(row);
          byName.set(key, group);
        }
      }
    const idMap = new Map(),
      replacedIds = new Map(),
      touched = new Set(),
      deletions = new Set(),
      upserts = [];
    let imported = 0,
      skipped = 0,
      replaced = 0,
      deduped = 0;
    for (const entry of e.payload.entries) {
      const key = MLe(entry),
        existing = hashes.get(entry.contentHash);
      if (e.mode === "merge" && existing) {
        idMap.set(entry.archivedId, existing);
        skipped++;
        continue;
      }
      const matching = e.mode === "differential" ? (byName.get(key) ?? []) : [];
      const reused = matching[0]?.id ?? null;
      const id = reused ?? q6({ preferredId: entry.archivedId, usedIds: used, createId: ALe });
      if (reused) {
        replaced++;
        replacedIds.set(reused, id);
        for (const extra of matching.slice(1)) {
          deletions.add(extra.id);
          used.delete(extra.id);
          deduped++;
        }
      }
      const blob = qj(entry.dataBase64, entry.mimeType || "audio/wav");
      const pkg = Yd(
        {
          name: entry.name,
          role: entry.role,
          bpm: entry.bpm,
          bars: entry.bars,
          guideSegments: entry.guideSegments,
          guideMarkers: entry.guideMarkers,
          loopStartSec: entry.loopStartSec,
          loopEndSec: entry.loopEndSec,
          rootHz: entry.rootHz,
          sourceVersion: entry.sourceVersion,
          renderMode: entry.renderMode,
          durationSec: entry.durationSec,
          intendedLoopDurationSec: entry.intendedLoopDurationSec,
          preferredMyzelGroup: entry.preferredMyzelGroup,
          workspaceOrigin: entry.workspaceOrigin,
          transitionGuard: entry.transitionGuard,
          balanceCarrier: entry.balanceCarrier,
          routeSummary: entry.routeSummary,
          stabilizeBy: entry.stabilizeBy,
          rootFollowPreferred: entry.rootFollowPreferred ?? false,
          rootFollowGranularProfile: entry.rootFollowGranularProfile,
          spectralGranularBridge: entry.spectralGranularBridge,
          audioPaintImportDetailJson: entry.audioPaintImportDetailJson,
          audioIdentityKey: entry.audioIdentityKey,
          audioIdentitySource: entry.audioIdentitySource,
          stableId: id
        },
        blob
      );
      created.push(pkg);
      const issues = n0e(pkg);
      if (issues.length) throw new Error("Invalid Xensonar material package: " + issues.join(", "));
      const material = UT(a0e(pkg));
      used.add(material.id);
      touched.add(material.id);
      hashes.set(entry.contentHash, material.id);
      byName.set(key, [material]);
      upserts.push(material);
      idMap.set(entry.archivedId, material.id);
      imported++;
    }
    await __xenMaterialImportBatchP39({ mode: e.mode, upserts, deletions });
    // A differential packet may reuse the same destination ID more than once.
    // The last prepared row wins; discard earlier temporary object URLs.
    const winnerUrls = new Map(upserts.map((row) => [row.id, row.blobUrl]));
    for (const row of created)
      if (winnerUrls.get(row.id) !== row.blobUrl)
        try {
          URL.revokeObjectURL(row.blobUrl);
        } catch {}
    return {
      importedCount: imported,
      skippedCount: skipped,
      replacedCount: replaced,
      dedupedCount: deduped,
      importedIdMap: idMap,
      replacedIdMap: replacedIds,
      touchedIds: touched
    };
  } catch (error) {
    // No created blob URL was published to the material catalog on failure.
    for (const item of created)
      try {
        URL.revokeObjectURL(item.blobUrl);
      } catch {}
    throw error;
  } finally {
    __xenMaterialImportBusy = false;
  }
}
const kLe = "xensonar-canonical-forge-projects",
  PLe = "canonicalForgeProjects",
  ILe = 64,
  BM = {
    dbName: kLe,
    storeName: PLe,
    openErrorMessage: "Failed to open SyntheticForge workspace project DB"
  };
let xE = { entries: [] };
const ME = new Set();
let RO = !1;
function ELe() {
  ME.forEach((e) => e());
}
function RQ(e) {
  return {
    id: e.id,
    name: e.name,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
    bpm: e.bpm,
    bars: e.bars,
    activeTool: e.activeTool,
    hasSourceAudio: !!e.snapshot.sourceAsset,
    sourceDurationSec: e.snapshot.sourceAsset?.originalDuration ?? null
  };
}
function CQ(e) {
  ((xE = { entries: [...e].sort((t, n) => n.updatedAt - t.updatedAt).slice(0, ILe) }), ELe());
}
/* xen-lazy:canonical */

/* xen-lazy:canonical */

/* xen-lazy:canonical */
async function kQ() {
  return typeof indexedDB > "u" ? [] : em(BM, "Failed to export SyntheticForge workspace projects");
} /* P3.8: Synthetic Forge package plan already supplies the final records.
 * Apply all deletes and writes in one IDB readwrite transaction; publish only
 * when the transaction has completed. This is NOT cross-database atomicity. */
async function BLe(e) {
  const existing = await kQ();
  const plan = cLe({ current: existing, incoming: e.records, mode: e.mode });
  const keep = new Set(plan.records.map((row) => row.id));
  await __xenIDBTransaction(
    BM,
    "readwrite",
    (store) => {
      for (const row of existing) if (!keep.has(row.id)) store.delete(row.id);
      for (const row of plan.records) store.put(row);
    },
    "Failed to atomically import SyntheticForge workspace projects"
  );
  CQ(plan.records.map(RQ));
  return plan.result;
}
const DLe = kQ,
  NLe = BLe;
let PQ = null;
function mB() {
  if (PQ) return PQ;
  const restored = __xenRestoredWorkspace4?.melodic;
  if (restored) {
    PQ = restored;
    delete __xenRestoredWorkspace4.melodic;
    if (PQ.sourceAsset?.analysisCache && !PQ.bundle) {
      const target = PQ;
      Object.defineProperty(target, "bundle", {
        configurable: true,
        enumerable: true,
        get() {
          const value = dQ(target.sourceAsset);
          Object.defineProperty(target, "bundle", {
            value,
            writable: true,
            enumerable: true,
            configurable: true
          });
          return value;
        },
        set(value) {
          Object.defineProperty(target, "bundle", {
            value,
            writable: true,
            enumerable: true,
            configurable: true
          });
        }
      });
    }
    void __xenPackageStation4().consumeRuntime("melodic").catch(console.error);
    return PQ;
  }
  return (PQ = nodalRestoreComposerSession());
}
function IQ(e) {
  PQ = e;
  nodalPersistComposerSession(e);
}
const EQ = mB,
  OLe = IQ;
function FQ() {
  return `melodic-project-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
function YS(e) {
  const t = `${JSON.stringify(e.composer)}|${JSON.stringify(e.patternVariants)}|${JSON.stringify(e.patternLinks)}`;
  return al(t);
}
function TQ(e, t) {
  return W6(e, t, { fallbackLabel: "Imported Project" });
}
function BQ(e) {
  return {
    id: e.id,
    name: e.name,
    composer: $n(e.composer),
    patternVariants: Bi(e.patternVariants),
    patternLinks: Di(e.patternLinks),
    origin: e.origin ?? "browserLocal",
    sourcePackageId: e.sourcePackageId ?? null,
    syncState: e.syncState ?? "localOnly",
    contentHash: e.contentHash ?? YS(e)
  };
}
function GLe(e) {
  const t = Array.from(
    new Set(
      (e.archiveMaterialLibrary?.entries ?? [])
        .filter((n) => n.rootFollowPreferred)
        .map((n) => e.materialIdMap.get(n.archivedId) ?? n.archivedId)
        .filter((n) => e.validMaterialIds.has(n))
    )
  );
  return t.length ? xV({ memberIds: t, orderedIds: t }) : null;
}
function HLe(e) {
  const { archive: t, warnings: n } = e;
  return `Workspace-Paket vorbereitet: ${t.samples.length} samples · ${t.projects.length} savede Projekte · ${t.gridLibrary?.customTunings.length ?? 0} Custom-Raster-Presets · ${t.materialLibrary?.entries.length ?? 0} Materialspuren · ${t.rootFollowBank?.memberIds.length ?? 0} Root-Follow-Loop(s) · ${t.bassClipLibrary?.clips.length ?? 0} Bass-Patterns/Bassläufe · ${t.drumConfigLibrary?.entries.length ?? 0} Drum-Patterns · ${t.spectralForgeProjects?.projects.length ?? 0} SpectralForge-Projekte · ${t.spectralForgeCustomStamps?.stamps.length ?? 0} SpectralForge-Stempel · ${t.syntheticForgeSavedWorkspaces?.projects.length ?? 0} savede SyntheticForge-Arbeitsstände · ${t.syntheticForgeCurrentWorkspace ? 1 : 0} offener SyntheticForge-Arbeitsstand · ${t.residentConstellations?.entries.length ?? 0} Room III constellations · ${t.browserLocalStorage?.entries.length ?? 0} Browser-Speicher-Einträge · ${t.donorLibrary?.presets.length ?? 0} donors · ${t.donorLibrary?.workspaces.length ?? 0} material recordings · ${t.donorLibrary?.assets.length ?? 0} Roh-Audio-Assets · ${t.forgeExperiment?.workspaces.length ?? 0} Forge-Experimentstände · ${t.forgeExperiment?.assets.length ?? 0} Forge-Audio-Assets${n.length ? ` · ${n.length} Hinweise` : ""}.`;
}
function DQ() {
  const e = IS(),
    t = K7();
  return {
    customRasterPresetCount: e.customTunings.length,
    bassPatternCount: t.clips.length,
    hasContent: e.customTunings.length > 0 || t.clips.length > 0
  };
}
async function pB(e) {
  __XenPackageExportTraceP315.begin();
  try {
    __XenPackageExportTraceP315.step("export-snapshot-read");
    const {
        selectedProjectName: t,
        loopComposer: n,
        patternVariants: r,
        patternLinks: a,
        savedMelodicProjects: o,
        melodicSampleEntries: i
      } = e,
      s = vw(e.packageLabel),
      l = wS("pkg"),
      c = [],
      d = [];
    const __allSampleRowsP315 = await __xenP23SampleListStrict();
    __XenPackageExportTraceP315.step("sample-inventory-read", {
      count: __allSampleRowsP315.length
    });
    for (const k of __allSampleRowsP315) {
      const I = await __xenP23SampleBlobStrict(k.id);
      if (!I)
        throw new Error(
          `Paketstation: Sample-Audio fehlt im Browserspeicher: "${k.name}" (${k.id}). Stelle das Sample aus einer Sicherung wieder her, bevor du ein vollständiges Paket exportierst.`
        );
      __XenPackageExportTraceP315.step("sample-encode-start", { bytes: I.size });
      const __sampleBase64P315 = Sw(await I.arrayBuffer());
      __XenPackageExportTraceP315.step("sample-encoded", { bytes: I.size });
      d.push({
        archivedId: k.id,
        name: k.name,
        mimeType: I.type || "audio/wav",
        dataBase64: __sampleBase64P315,
        createdAt: k.createdAt,
        sizeBytes: k.sizeBytes,
        durationSec: k.durationSec,
        baseHz: k.baseHz,
        baseHzSource: k.baseHzSource ?? (k.baseHz != null ? "estimated" : null),
        volumeEnvelope: k.volumeEnvelope ?? null,
        pitchEnvelope: k.pitchEnvelope ?? null,
        contentHash: k.contentHash ?? null,
        origin: k.origin ?? "browserLocal",
        sourcePackageId: k.sourcePackageId ?? null,
        syncState: k.syncState ?? "localOnly",
        legacyMeta:
          k.tempoPitchLinked === !1 || k.playbackDurationSec != null
            ? {
                tempoPitchLinked: k.tempoPitchLinked,
                playbackDurationSec: k.playbackDurationSec ?? null
              }
            : void 0
      });
    }
    __XenPackageExportTraceP315.step("sample-list-packed", { count: d.length });
    const p = {
        id: "workspace-current",
        name: t,
        composer: $n(n),
        patternVariants: Bi(r),
        patternLinks: Di(a),
        origin: "browserLocal",
        sourcePackageId: null,
        syncState: "localOnly",
        contentHash: YS({ composer: n, patternVariants: r, patternLinks: a })
      },
      f = await RLe(),
      b = eFe(),
      g = K7();
    let y = null,
      x = null,
      A = null,
      M = [],
      v = rLe(mB());
    try {
      y = await yfe();
    } catch (k) {
      console.warn("[xensonar][workspace-archive][export][drum-config-library]", k);
      throw new Error(
        "Paketstation: Drum-Pattern-Bibliothek konnte nicht vollständig gelesen werden: " +
          (k?.message ?? String(k))
      );
    }
    try {
      x = await xFe();
    } catch (k) {
      console.warn("[xensonar][workspace-archive][export][spectral-forge-project-library]", k);
      throw new Error(
        "Paketstation: Spectral-Forge-Projektbibliothek konnte nicht vollständig gelesen werden: " +
          (k?.message ?? String(k))
      );
    }
    try {
      A = await LFe();
    } catch (k) {
      console.warn("[xensonar][workspace-archive][export][spectral-forge-custom-stamp-library]", k);
      throw new Error(
        "Paketstation: Spectral-Forge-Stempelbibliothek konnte nicht vollständig gelesen werden: " +
          (k?.message ?? String(k))
      );
    }
    try {
      M = (await DLe()).map(oLe);
    } catch (k) {
      console.warn("[xensonar][workspace-archive][export][spectral-forge-workspaces]", k);
      throw new Error(
        "Paketstation: Synthetic-Forge-Workspacebibliothek konnte nicht vollständig gelesen werden: " +
          (k?.message ?? String(k))
      );
    }
    __XenPackageExportTraceP315.step("libraries-read", { projects: o.length });
    await __ForgeF33.flushMaterialIntakePersistence();
    const __forgeSaved = await globalThis.__SpectralForgeF35?.saveExperiment?.();
    if (__forgeSaved === false)
      c.push(
        "The open Forge experiment could not be updated; the last saved version will be used."
      );
    const w = yH(),
      R = SLe({
        packageId: l,
        label: s,
        workspace: p,
        projects: o.map(BQ),
        samples: d,
        gridLibrary: { selectedTuning: null, ...IS() },
        materialLibrary: f,
        rootFollowBank: b,
        bassClipLibrary: g,
        drumConfigLibrary: y,
        spectralForgeProjects: x,
        spectralForgeCustomStamps: A,
        syntheticForgeSavedWorkspaces: { schemaVersion: 1, projects: M },
        syntheticForgeCurrentWorkspace: v,
        residentConstellations: w,
        warnings: c
      });
    __XenPackageExportTraceP315.step("donor-export-start");
    R.donorLibrary = await __PaketDonorF3568.exportLibrary(
      new Set(R.samples.map((s) => s.archivedId))
    );
    __XenPackageExportTraceP315.step("donor-export-complete", {
      donors: R.donorLibrary.presets?.length ?? 0,
      assets: R.donorLibrary.assets?.length ?? 0
    });
    __XenPackageExportTraceP315.step("forge-export-start");
    R.forgeExperiment = await __PaketForgeF3568.exportState();
    __XenPackageExportTraceP315.step("forge-export-complete", {
      workspaces: R.forgeExperiment?.workspaces?.length ?? 0,
      assets: R.forgeExperiment?.assets?.length ?? 0
    });
    return { archive: R, statusMessage: HLe({ archive: R, warnings: c }) };
  } catch (error) {
    __XenPackageExportTraceP315.fail(error);
    throw error;
  }
}
async function NQ(e) {
  const t = await pB(e);
  return { ...t, download: xQ(t.archive, t.archive.label) };
}
async function OQ(e) {
  const t = await pB(e);
  return (
    bLe(t.archive, t.archive.label),
    {
      archive: t.archive,
      statusMessage: t.statusMessage.replace(
        "Workspace package prepared:",
        "Workspace package exported:"
      )
    }
  );
} /* P3.13: The Package Station owns the export command, not the Melodic editor UI.
 * The mounted editor is an optional freshest-state provider. Without it, export
 * the canonical saved project library and the cached/restored current session.
 * Never manufacture an empty saved-project library after a failed read. */
function __xenP313StationSnapshot(options = {}) {
  const projects = j7();
  if (__mlLibraryStorageProtected)
    throw new Error(
      "Paketstation: Gespeicherte Melodic-Projekte sind nicht lesbar oder geschützt. Vollständiger Export abgebrochen; Originaldaten bleiben erhalten."
    );
  const active = EQ();
  const composer = $n(active?.loopComposer?.tracks?.length ? active.loopComposer : oB(4));
  const variants = Bi(active?.loopPatternVariants ?? aB(composer));
  const links = Di(active?.loopPatternLinks ?? nB(composer.tracks.map((t) => t.id)));
  const selected = projects.find((p) => p.id === active?.selectedMelodicProjectId);
  return {
    packageLabel: options.packageLabel,
    selectedProjectName: selected?.name ?? "Current working copy",
    loopComposer: composer,
    patternVariants: variants,
    patternLinks: links,
    savedMelodicProjects: projects,
    melodicSampleEntries: []
  };
}
async function __xenP313StationHeadlessDownload(options) {
  return NQ(__xenP313StationSnapshot(options));
}
/* P3.1 composition root: per-library adapters, independent of workspace orchestration. */
function __xenP31LibraryPorts() {
  return {
    material: ({ payload, mode }) => CLe({ payload, mode }),
    bass: ({ payload, mode }) => sFe({ payload, mode }),
    drums: ({ payload, mode }) => Sfe({ payload, mode }),
    forgeProjects: ({ payload, mode }) => MFe({ payload, mode }),
    forgeStamps: ({ payload, mode }) => DFe({ payload, mode })
  };
}
async function _Q(e) {
  const __archiveText = await e.file.text(),
    t = vLe(__archiveText),
    __packageFingerprint = __XenImportCoordinatorV1.fingerprint(__archiveText),
    n = zV({ mode: e.mode, packageId: t.packageId, packageLabel: t.label, warnings: t.warnings });
  __F3569SampleDonor.validatePackageSampleRefs(t);
  const __sampleRecoveryP23 = e.mode === "merge" && !!(t.donorLibrary || t.forgeExperiment);
  const __phaseOrderP23 = __sampleRecoveryP23 ? ["samples", "donor", "forge"] : ["donor", "forge"];
  if (__sampleRecoveryP23) __XenSampleImportP23.preflight(t.samples);
  if (e.mode === "replace" || e.mode === "differential")
    __XenSampleImportP24.preflight(t.samples, e.mode);
  __XenImportCoordinatorV1.assertCompatible({
    fingerprint: __packageFingerprint,
    mode: e.mode,
    phases: __phaseOrderP23
  });
  /* P2.5 – preflight reference integrity before the FIRST mutable workspace import stage.
   * Scoped to actual Melodic composer sample instrument preset references.
   * Existing Sample inventory is loaded strictly; do not interpret IDB failure as an empty library.
   */
  const __p25ExistingSamples = await __xenP23SampleListStrict();
  const __p25Impact = __XenReferenceIntegrityP25.inspect({
    archive: t,
    mode: e.mode,
    existingSamples: __p25ExistingSamples,
    localProjects: e.savedMelodicProjects ?? [],
    activeComposer: e.loopComposer ?? null
  });
  __XenReferenceIntegrityP25.assertSafe(__p25Impact);
  /* P2.6: shared read-only dependency edges across SAMPLE, DONOR and FORGE repositories.
   * Checked before the first legacy workspace write; no extra disk or audio reads. */
  const __p26Graph = __XenReferenceGraphP26.inspect({
    archive: t,
    mode: e.mode,
    existingSamples: __p25ExistingSamples,
    localProjects: e.savedMelodicProjects ?? [],
    activeComposer: e.loopComposer ?? null,
    sampleImpact: __p25Impact
  });
  __XenReferenceGraphP26.assertSafe(__p26Graph);
  /* P2.7: additional read-only reference relationships. The three adapters
   * report unresolved external dependencies but must never block a legacy import
   * without verified knowledge of the corresponding local library inventories. */
  const __p27Graph = __XenReferenceGraphP27.inspect({ archive: t, mode: e.mode });
  /* P2.8: authoritative persisted primary-key inventories; never mistake the
   * 48-row material UI cache for the complete library. No Blob/PCM reads.
   * This is advisory because other tabs can mutate after the snapshot. */
  const __p28Inventory = await __XenLibraryInventoryP28.inspect({
    graph: __p27Graph,
    mode: e.mode,
    ports: {
      material: () =>
        __xenIDBTransaction(
          QT,
          "readonly",
          (store) => store.getAllKeys(),
          "Failed to read material inventory"
        ),
      drum: () =>
        __xenIDBTransaction(
          jw,
          "readonly",
          (store) => store.getAllKeys(),
          "Failed to read drum configuration inventory"
        ),
      nodal: () => __XenNodalLibrary.list()
    }
  });
  if (
    __p28Inventory.counts.absentInSnapshot ||
    __p28Inventory.counts.localAtRisk ||
    __p28Inventory.counts.inventoryUnavailable
  )
    console.warn(
      "[xensonar][P2.8] Advisory local library reference inventory",
      __p28Inventory.counts
    );

  if (__p26Graph.localAtRisk.length)
    console.warn(
      "[xensonar][P2.6] Local sample dependencies at risk of replace",
      __p26Graph.localAtRisk.length
    );

  /* P3.10: reserve only AFTER all read-only reference and inventory preflights,
   * but BEFORE the first mutable workspace phase or project-ID consumption.
   * Invalid archives must not create a persistent P3.6 identity reservation. */
  const __projectReservationP36 =
    __sampleRecoveryP23 && t.projects.length
      ? __XenMelodicProjectReservationsP36.open({
          fingerprint: __packageFingerprint,
          mode: e.mode,
          packageId: String(t.packageId ?? ""),
          incoming: t.projects,
          existing: e.savedMelodicProjects ?? [],
          allocateId: FQ,
          uniqueName: TQ
        })
      : null;
  let __donorImported = null,
    __packageP22 = __sampleRecoveryP23
      ? __XenImportCoordinatorV1.open({
          fingerprint: __packageFingerprint,
          mode: e.mode,
          sampleMapSignature: "pending:p2.3",
          phases: __phaseOrderP23
        })
      : null,
    __forgePlanP22 = null;
  ((n.samples.present = !0),
    (n.samples.incoming = t.samples.length),
    (n.projects.present = !0),
    (n.projects.incoming = t.projects.length),
    (n.grid.present = !!t.gridLibrary),
    (n.grid.incoming = t.gridLibrary?.customTunings.length ?? 0),
    (n.grid.rackSlots = t.gridLibrary?.activeRack.length ?? 0),
    (n.material.present = !!t.materialLibrary),
    (n.material.incoming = t.materialLibrary?.entries.length ?? 0),
    (n.rootFollow.present = !!t.rootFollowBank),
    (n.rootFollow.incoming = t.rootFollowBank?.memberIds.length ?? 0),
    (n.bassClips.present = !!t.bassClipLibrary),
    (n.bassClips.incoming = t.bassClipLibrary?.clips.length ?? 0),
    (n.drumConfigs.present = !!t.drumConfigLibrary),
    (n.drumConfigs.incoming = t.drumConfigLibrary?.entries.length ?? 0),
    (n.drumConfigs.playlistImported = !!t.drumConfigLibrary?.playlist),
    (n.spectralForgeProjects.present = !!t.spectralForgeProjects),
    (n.spectralForgeProjects.incoming = t.spectralForgeProjects?.projects.length ?? 0),
    (n.spectralForgeCustomStamps.present = !!t.spectralForgeCustomStamps),
    (n.spectralForgeCustomStamps.incoming = t.spectralForgeCustomStamps?.stamps.length ?? 0),
    (n.syntheticForgeSavedWorkspaces.present = !!t.syntheticForgeSavedWorkspaces),
    (n.syntheticForgeSavedWorkspaces.incoming =
      t.syntheticForgeSavedWorkspaces?.projects.length ?? 0),
    (n.syntheticForgeCurrentWorkspace.present = !!t.syntheticForgeCurrentWorkspace),
    (n.syntheticForgeCurrentWorkspace.incoming = t.syntheticForgeCurrentWorkspace ? 1 : 0),
    (n.residentConstellations.present = !!t.residentConstellations),
    (n.residentConstellations.incoming = t.residentConstellations?.entries.length ?? 0));
  const r = XEe({ payload: t.browserLocalStorage, mode: e.mode }),
    a = Lde({ payload: t.residentConstellations, mode: e.mode }),
    o = (t.syntheticForgeSavedWorkspaces?.projects ?? []).map(iLe).filter((X) => X !== null),
    i = t.syntheticForgeSavedWorkspaces ? await NLe({ records: o, mode: e.mode }) : null;
  i &&
    ((n.syntheticForgeSavedWorkspaces.imported = i.importedCount),
    (n.syntheticForgeSavedWorkspaces.reused = i.skippedCount),
    (n.syntheticForgeSavedWorkspaces.skipped = i.skippedCount),
    (n.syntheticForgeSavedWorkspaces.replaced = i.replacedCount));
  let s = !1;
  if (t.syntheticForgeCurrentWorkspace && (e.mode !== "merge" || mB() == null)) {
    const X = aLe(t.syntheticForgeCurrentWorkspace);
    X && (IQ(X), (s = !0));
  }
  (t.syntheticForgeCurrentWorkspace &&
    ((n.syntheticForgeCurrentWorkspace.imported = s ? 1 : 0),
    (n.syntheticForgeCurrentWorkspace.skipped = s ? 0 : 1),
    (n.syntheticForgeCurrentWorkspace.reused = s ? 0 : 1)),
    a.present &&
      ((n.residentConstellations.imported = a.importedCount),
      (n.residentConstellations.skipped = a.skippedCount),
      (n.residentConstellations.reused = a.skippedCount),
      (n.residentConstellations.replaced = a.replacedCount)));
  const l = new Map(),
    c = __p25ExistingSamples;
  let b = 0,
    g = 0,
    y = 0,
    x = 0;
  if (__sampleRecoveryP23) {
    const __sampleResultP23 = await __packageP22.execute("samples", () =>
      __XenSampleImportP23.importMerge({
        samples: t.samples,
        existing: c,
        fingerprint: __packageFingerprint,
        packageId: t.packageId,
        identityOf: _Le,
        makeBlob: (X) => qj(X.dataBase64, X.mimeType),
        readBlob: __xenP23SampleBlobStrict,
        write: (X, { blob, replaceSampleId }) =>
          xee(blob, {
            name: X.name,
            createdAt: X.createdAt,
            sizeBytes: X.sizeBytes,
            durationSec: X.durationSec,
            baseHz: X.baseHz,
            baseHzSource: X.baseHzSource ?? (X.baseHz != null ? "estimated" : null),
            volumeEnvelope: X.volumeEnvelope ?? null,
            pitchEnvelope: X.pitchEnvelope ?? null,
            sourcePackageId: t.packageId,
            contentHash: X.contentHash ?? null,
            tempoPitchLinked: X.legacyMeta?.tempoPitchLinked ?? !0,
            playbackDurationSec: X.legacyMeta?.playbackDurationSec ?? null,
            replaceSampleId
          })
      })
    );
    const __validatedMapP23 = await __XenSampleImportP23.verifyMapping(
      __sampleResultP23,
      t.samples,
      await __xenP23SampleListStrict(),
      _Le,
      __xenP23SampleBlobStrict,
      (X) => qj(X.dataBase64, X.mimeType),
      __packageFingerprint
    );
    for (const [oldId, newId] of __validatedMapP23) l.set(oldId, newId);
    __packageP22.sealSampleMap(__XenImportCoordinatorV1.mappingFingerprint(l));
    b = __sampleResultP23.imported;
    y = __sampleResultP23.reused;
  } else if (e.mode === "replace") {
    // P2.4: prepare all new Samples BEFORE any delete. A failed write leaves originals intact.
    const __stageP24 = await __XenSampleImportP24.stageReplace({
      samples: t.samples,
      existing: c,
      fingerprint: __packageFingerprint,
      packageId: t.packageId,
      identityOf: _Le,
      makeBlob: (X) => qj(X.dataBase64, X.mimeType),
      readBlob: __xenP23SampleBlobStrict,
      write: (X, { blob, replaceSampleId }) =>
        xee(blob, {
          name: X.name,
          createdAt: X.createdAt,
          sizeBytes: X.sizeBytes,
          durationSec: X.durationSec,
          baseHz: X.baseHz,
          baseHzSource: X.baseHzSource ?? (X.baseHz != null ? "estimated" : null),
          volumeEnvelope: X.volumeEnvelope ?? null,
          pitchEnvelope: X.pitchEnvelope ?? null,
          sourcePackageId: t.packageId,
          contentHash: X.contentHash ?? null,
          tempoPitchLinked: X.legacyMeta?.tempoPitchLinked ?? !0,
          playbackDurationSec: X.legacyMeta?.playbackDurationSec ?? null,
          replaceSampleId
        })
    });
    const __verifiedP24 = await __XenSampleImportP23.verifyMapping(
      __stageP24,
      t.samples,
      await __xenP23SampleListStrict(),
      _Le,
      __xenP23SampleBlobStrict,
      (X) => qj(X.dataBase64, X.mimeType),
      __packageFingerprint
    );
    for (const [archived, id] of __verifiedP24) l.set(archived, id);
    await __XenSampleImportP24.pruneOld({
      original: c,
      mapping: __verifiedP24,
      deleteOld: __xenP24SampleDeleteStrict,
      verifiedEmpty: t.samples.length === 0
    });
    b = __stageP24.imported;
    y = __stageP24.reused;
  } else {
    let d = c;
    const p = new Map(),
      f = new Map();
    for (const X of d) {
      const Q = LQ(X),
        ne = p.get(Q) ?? [];
      (ne.push(X), p.set(Q, ne), f.set(_Le(X), X));
    }
    for (const X of t.samples) {
      const Q = zLe(X),
        ne = _Le(X),
        ee = e.mode === "merge" ? (f.get(ne) ?? null) : null;
      if (ee) {
        (l.set(X.archivedId, ee.id), (y += 1));
        continue;
      }
      const ie = e.mode === "differential" ? (p.get(Q) ?? []) : [],
        de = ie[0]?.id ?? null;
      if (de) g += 1;
      const oe = qj(X.dataBase64, X.mimeType),
        ue = await xee(oe, {
          name: X.name,
          createdAt: X.createdAt,
          sizeBytes: X.sizeBytes,
          durationSec: X.durationSec,
          baseHz: X.baseHz,
          baseHzSource: X.baseHzSource ?? (X.baseHz != null ? "estimated" : null),
          volumeEnvelope: X.volumeEnvelope ?? null,
          pitchEnvelope: X.pitchEnvelope ?? null,
          sourcePackageId: t.packageId,
          contentHash: X.contentHash ?? null,
          tempoPitchLinked: X.legacyMeta?.tempoPitchLinked ?? !0,
          playbackDurationSec: X.legacyMeta?.playbackDurationSec ?? null,
          replaceSampleId: de
        });
      // P2.4: validate the replacement is durably readable before removing older duplicates.
      if (e.mode === "differential" && de) {
        const __storedP24 = (await __xenP23SampleListStrict()).find((row) => row.id === ue.id);
        if (!__storedP24 || _Le(__storedP24) !== ne || !(await __xenP23SampleBlobStrict(ue.id)))
          throw new Error(
            "P2.4 differential Sample write was not committed; old duplicates preserved"
          );
        for (const fe of ie.slice(1)) {
          if (await __xenP24SampleDeleteStrict(fe.id)) x += 1;
        }
      }
      (l.set(X.archivedId, ue.id), (b += 1), p.set(Q, [ue]), f.set(ne, ue));
    }
  }
  /* P2.5 – post-stage mapping gate before imported project restoration.
   * A correct preflight is insufficient if the Sample stage did not persist its targets.
   */
  __XenReferenceIntegrityP25.verifyResolved({
    archive: t,
    mapping: l,
    availableSamples: await __xenP23SampleListStrict(),
    sampleImpact: __p25Impact
  });
  if (t.donorLibrary || t.forgeExperiment) {
    // P2.2: BOTH repositories are fully preflighted before either commits.
    // The journal describes ONLY Donor/Forge commits, not the entire workspace package.
    const __donorPlan = __PaketDonorF3568.prepareLibrary(t.donorLibrary, e.mode, l);
    __forgePlanP22 = __PaketForgeF3568.prepareState(t.forgeExperiment, e.mode);
    if (!__packageP22)
      __packageP22 = __XenImportCoordinatorV1.open({
        fingerprint: __packageFingerprint,
        mode: e.mode,
        sampleMapSignature: __XenImportCoordinatorV1.mappingFingerprint(l),
        phases: __phaseOrderP23
      });
    __donorImported = await __packageP22.execute("donor", () =>
      __PaketDonorF3568.commitPrepared(__donorPlan)
    );
    if (__donorImported) {
      await __ForgeF33.preloadAllMaterialIntakeStates();
      window.dispatchEvent(new Event("xensonar:donor-library-changed"));
    }
  }
  ((n.samples.imported = b),
    (n.samples.reused = y),
    (n.samples.skipped = y),
    (n.samples.replaced = g),
    (n.samples.deduped = x),
    (n.samples.remapped = l.size));
  const A = __XenWorkspaceResultProjectionP32.fragment("sample", {
      replaced: g,
      reused: y,
      deduped: x
    }),
    M = await gs(),
    __projectPlanP35 = __XenMelodicProjectRestoreP35.prepare({
      incoming: t.projects,
      existing: e.savedMelodicProjects,
      mapping: l,
      mode: e.mode,
      packageId: t.packageId,
      convert: wO,
      contentHash: YS,
      normalizeName: CO,
      allocateId: FQ,
      uniqueName: TQ,
      reservations: __projectReservationP36?.assignments ?? null
    }),
    k = __projectPlanP35.projects,
    R = __projectPlanP35.replacedCount;
  ((n.projects.imported = k.length), (n.projects.replaced = R));
  const I = IS().activeRack[0] ?? "12edo",
    E = t.gridLibrary
      ? Q6({ payload: t.gridLibrary, mode: e.mode, fallbackCurrentTuning: I })
      : null;
  E &&
    ((n.grid.imported = E.importedCount),
    (n.grid.skipped = Math.max(0, n.grid.incoming - E.importedCount)),
    (n.grid.replaced = E.mode === "replace" ? E.importedCount : 0),
    (n.grid.rackSlots =
      E.mode === "replace" ? (E.nextRack?.length ?? n.grid.rackSlots) : n.grid.rackSlots));
  const __librariesP31 = __XenWorkspaceLibraryPhasesP31.create({
    mode: e.mode,
    ports: __xenP31LibraryPorts()
  });
  const F = __XenWorkspaceResultProjectionP32.fragment("grid", E),
    L = await __librariesP31.run("material", t.materialLibrary);
  const __p32material = __XenWorkspaceResultProjectionP32.library("material", L);
  __p32material && Object.assign(n.material, __p32material.ledger);
  const B = __p32material?.suffix ?? "",
    O = __librariesP31.run("bass", t.bassClipLibrary);
  const __p32bass = __XenWorkspaceResultProjectionP32.library("bass", O);
  __p32bass && Object.assign(n.bassClips, __p32bass.ledger);
  const T = __p32bass?.suffix ?? "",
    _ = await __librariesP31.run("drums", t.drumConfigLibrary);
  const __p32drums = __XenWorkspaceResultProjectionP32.library("drums", _);
  __p32drums && Object.assign(n.drumConfigs, __p32drums.ledger);
  const G = __p32drums?.suffix ?? "",
    j = await __librariesP31.run("forgeProjects", t.spectralForgeProjects);
  const __p32forgeProjects = __XenWorkspaceResultProjectionP32.library("forgeProjects", j);
  __p32forgeProjects && Object.assign(n.spectralForgeProjects, __p32forgeProjects.ledger);
  const N = __p32forgeProjects?.suffix ?? "",
    W = await __librariesP31.run("forgeStamps", t.spectralForgeCustomStamps);
  const __p32forgeStamps = __XenWorkspaceResultProjectionP32.library("forgeStamps", W);
  __p32forgeStamps && Object.assign(n.spectralForgeCustomStamps, __p32forgeStamps.ledger);
  const V = __p32forgeStamps?.suffix ?? "",
    U = __XenWorkspaceResultProjectionP32.fragment("forgeWorkspaces", {
      saved: i,
      restoredCurrent: s
    }),
    H = __XenWorkspaceResultProjectionP32.fragment("mirror", r),
    q = __XenWorkspaceResultProjectionP32.fragment("nodal", a);
  let K = "";
  const Y = L?.importedIdMap ?? new Map(),
    J = new Set(bs().entries.map((X) => X.id));
  const __rootP34Plan = __XenRootFollowImportP34.prepare({
    rootFollowBank: t.rootFollowBank,
    archiveMaterialLibrary: t.materialLibrary,
    materialIdMap: Y,
    validMaterialIds: J,
    mode: e.mode,
    normalizeBank: nFe,
    reconstructLegacy: GLe
  });
  if (__rootP34Plan.kind !== "none") {
    const __rootP34Resolution = __XenRootFollowImportP34.resolve({
      prepared: __rootP34Plan,
      mode: e.mode,
      currentBank: __rootP34Plan.kind === "cleared" ? undefined : Yp(),
      mergeBank: fO,
      emptyBank: () => xV({})
    });
    // Only this line persists the prepared bank; failures still propagate exactly
    // as in the historical importer (UA retains its legacy exception behavior).
    UA(__rootP34Resolution.bank);
    Object.assign(n.rootFollow, __rootP34Resolution.ledger);
    K = __XenWorkspaceResultProjectionP32.fragment("rootFollow", __rootP34Resolution.report);
  }
  const __forgeImported = __packageP22
    ? await __packageP22.execute("forge", () => __PaketForgeF3568.commitPrepared(__forgePlanP22))
    : await __PaketForgeF3568.importState(t.forgeExperiment, e.mode);
  __packageP22?.finish();
  const __forgeApplied = __forgeImported?.activeWorkspaceImported
    ? await globalThis.__SpectralForgeF35?.restoreExperiment?.()
    : false;
  n.forgeExperiment = __forgeImported
    ? {
        present: true,
        incoming: __forgeImported.workspaceTotal,
        imported: __forgeImported.workspaceCount,
        assets: __forgeImported.audioImported
      }
    : { present: false };
  n.donorLibrary = __donorImported
    ? {
        present: true,
        incoming: __donorImported.donorTotal,
        imported: __donorImported.donorCount,
        reused: __donorImported.donorTotal - __donorImported.donorCount,
        workspaces: __donorImported.workspaceCount,
        assets: __donorImported.audioImported
      }
    : { present: false };
  Zge(n);
  const Z = __XenWorkspaceResultProjectionP32.tail({
      settingsCount: r.importedCount,
      summary: GV(n),
      donor: __donorImported,
      forge: __forgeImported,
      forgeApplied: __forgeApplied
    }),
    __p32Status = __XenWorkspaceResultProjectionP32.status({
      mode: e.mode,
      sampleCount: t.samples.length,
      projectCount: k.length,
      segments: {
        sample: A,
        grid: F,
        material: B,
        bass: T,
        drums: G,
        forgeProjects: N,
        forgeStamps: V,
        forgeWorkspaces: U,
        nodal: q,
        mirror: H,
        rootFollow: K
      },
      tail: Z
    }),
    te = () => {
      !s ||
        typeof window > "u" ||
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent(yE));
        }, 0);
    };
  if (e.mode === "replace" || e.mode === "differential") {
    const __workspaceP35 = __XenMelodicProjectRestoreP35.workspace({
      archived: t.workspace,
      mapping: l,
      packageId: t.packageId,
      convert: wO,
      cloneComposer: $n,
      cloneVariants: Bi,
      cloneLinks: Di
    });
    return (
      te(),
      {
        mode: e.mode,
        archive: t,
        refreshedSamples: M,
        importedProjects: k,
        workspaceComposer: __workspaceP35.composer,
        workspaceVariants: __workspaceP35.variants,
        workspaceLinks: __workspaceP35.links,
        ledger: n,
        statusMessage: __p32Status
      }
    );
  }
  return (
    te(),
    {
      mode: "merge",
      archive: t,
      refreshedSamples: M,
      importedProjects: k,
      projectReservationP36: !!__projectReservationP36,
      ledger: n,
      statusMessage: __p32Status
    }
  );
}
/* Full-workspace backup ports: no semantic export codecs and no Base64 conversion. */
async function __xenFlushWorkspace4(selection, options) {
  const actionLabel = options?.operation === "import" ? "Import" : "Export";
  // The editor's working Drum Workspace uses a delayed owner write. A package must
  // never capture a stale pre-gesture copy when the user immediately exports.
  if (!selection || selection.sessions || selection.currentMain) {
    const meta = typeof __XenMetaSessions !== "undefined" ? __XenMetaSessions : null;
    const mainAvailable =
      typeof __XenMainRoomSessionBridge === "undefined" || __XenMainRoomSessionBridge.available();
    if (meta && mainAvailable) {
      if (meta.hasWorkingSession?.() && meta.flushWorkingCopy?.() === false) {
        const detail = meta.snapshot?.()?.error;
        if (detail)
          throw Error(
            "Paketstation: Working Session konnte nicht gespeichert werden (" +
              detail +
              "); " +
              actionLabel +
              " abgebrochen."
          );
      } else if (!meta.hasWorkingSession?.()) meta.flushWorkingCopy?.();
    }
  }
  // Finish pending Melodic IDB writes before collecting Package Station records.
  await window.__XenMelodicCompact.flush();
  const forgeLoaded =
    !globalThis.__XenLazyLoader || globalThis.__XenLazyLoader.isLoaded("chunk", "forge-engines");
  const intake =
    !selection ||
    selection.currentEditor ||
    selection.donors ||
    selection.unusedAssets ||
    selection.recovery;
  if (forgeLoaded && intake) {
    await __ForgeF33.flushMaterialIntakePersistence();
    const status = __ForgeF33.materialIntakePersistenceStatus?.();
    if (status?.lastError)
      throw Error(
        "Paketstation: Material Intake konnte nicht gespeichert werden: " + status.lastError
      );
  }
  if (
    forgeLoaded &&
    (!selection || selection.currentEditor || selection.recovery || selection.unusedAssets)
  ) {
    if (
      typeof __f333Persistence !== "undefined" &&
      __f333Persistence &&
      !__f333Persistence.status?.().restoreComplete
    )
      await __f333Persistence.start?.();
    const result = await globalThis.__SpectralForgeF35?.saveExperiment?.();
    if (result === false)
      throw Error("Paketstation: Aktuelles Forge-Experiment konnte nicht gespeichert werden.");
  }
  await new Promise((resolve) => setTimeout(resolve, 200));
}
function __xenCaptureWorkspace4(selection) {
  const current = !selection || selection.currentEditor ? EQ() : null;
  const melodic = current
    ? Object.fromEntries(
        Object.keys(current)
          .filter((key) => key !== "bundle")
          .map((key) => [key, current[key]])
      )
    : null;
  return {
    melodic,
    main:
      (!selection || selection.currentMain) && __XenMainRoomSessionBridge.available()
        ? __XenMainRoomSessionBridge.capture()
        : null
  };
}
/* SPECTRAL-PAINT-05: the Forge stamp library under a stable name for the Wave Editor's stamp tool (the module-scoped names above are minified).
   presets(): the built-in stamps {id,name,category,stamp:{width,height,data,grainData}}; atlas(): the 2026 Atlas variants (lazy chunk). */
globalThis.__XenForgeStampLibrary = Object.freeze({
  presets: () => Wb,
  atlas: () => __XenStampAtlas2026.loadVariants(Wb)
});
