'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

require('../src/audio/00_dsp_primitives.js');
require('../src/post-oct/015c-xen-wave-structure-w01.js');
const api = globalThis.__XenWaveStructureDSP;

const SR = 48000;
const TAU = Math.PI * 2;

function makeSine(hz, sec, amp = 0.5, sr = SR) {
  const n = Math.round(sec * sr);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((TAU * hz * i) / sr);
  return out;
}

function makeRichTone(f0, sec, amp = 0.4, sr = SR) {
  const n = Math.round(sec * sr);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] = amp * (
      0.55 * Math.sin(TAU * f0 * t) +
      0.28 * Math.sin(TAU * f0 * 2 * t) +
      0.14 * Math.sin(TAU * f0 * 3 * t) +
      0.07 * Math.sin(TAU * f0 * 4 * t)
    );
  }
  return out;
}

function makeGatedBeats(sec, beats = 4, f0 = 330, sr = SR) {
  const n = Math.round(sec * sr);
  const out = new Float32Array(n);
  const beatLen = n / beats;
  for (let i = 0; i < n; i++) {
    const pos = (i % beatLen) / beatLen;
    // Sharp punchy hit during first 28% of each beat, near-silent rest after
    const env = pos < 0.28 ? Math.sin((Math.PI * pos) / 0.28) : 0.002;
    const t = i / sr;
    out[i] = env * (0.5 * Math.sin(TAU * f0 * t) + 0.25 * Math.sin(TAU * f0 * 2 * t));
  }
  return out;
}

function makeNoise(sec, amp = 0.25, seed = 1337, sr = SR) {
  const n = Math.round(sec * sr);
  const out = new Float32Array(n);
  let s = seed | 0;
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    out[i] = (((s >>> 0) / 4294967296) * 2 - 1) * amp;
  }
  return out;
}

function rms(ch, a = 0, b = ch.length) {
  let s = 0;
  for (let i = a; i < b; i++) s += ch[i] * ch[i];
  return Math.sqrt(s / Math.max(1, b - a));
}

function bandEnergy(ch, hz, bwHz, sr = SR) {
  // Simple Goertzel / DFT magnitude around hz ± bwHz
  const N = Math.min(ch.length, 8192);
  const start = Math.max(0, (ch.length - N) >> 1);
  let e = 0;
  const steps = 5;
  for (let s = 0; s < steps; s++) {
    const f = hz - bwHz + (2 * bwHz * s) / (steps - 1);
    let re = 0, im = 0;
    for (let i = 0; i < N; i++) {
      const w = 0.5 - 0.5 * Math.cos((TAU * i) / N);
      const x = ch[start + i] * w;
      const ang = (TAU * f * i) / sr;
      re += x * Math.cos(ang);
      im -= x * Math.sin(ang);
    }
    e += (re * re + im * im) / (N * N);
  }
  return e / steps;
}

function assertFiniteBounded(channels, label) {
  assert.ok(channels.length >= 1, `${label}: has channels`);
  for (let c = 0; c < channels.length; c++) {
    let peak = 0;
    for (let i = 0; i < channels[c].length; i++) {
      const v = channels[c][i];
      assert.ok(Number.isFinite(v), `${label} ch${c}[${i}] must be finite`);
      if (Math.abs(v) > peak) peak = Math.abs(v);
    }
    assert.ok(peak <= 1.05, `${label} ch${c} peak ${peak} must stay soft-limited`);
  }
}

test('extractStructure detects slices, F0 and harmonic peaks accurately', () => {
  const beats = makeGatedBeats(1.0, 4, 330);
  const st = api.extractStructure([beats], SR);
  assert.ok(st.slices.length >= 4, `expected >= 4 slices, got ${st.slices.length}`);
  const pitchedFrames = Array.from(st.f0Hz).filter((f) => Math.abs(f - 330) < 20);
  assert.ok(pitchedFrames.length > st.numFrames * 0.15, 'detects ~330 Hz fundamental across hits');
  assert.ok(st.peaks.some((p) => p.length >= 2), 'detects harmonic peaks');
});

test('all 6 modes + 3 fit modes + swap produce finite, non-silent stereo output matching target length', () => {
  const targetL = makeRichTone(220, 0.8, 0.4);
  const targetR = makeRichTone(221, 0.8, 0.4);
  const bpL = makeGatedBeats(0.6, 4, 330);
  const bpR = makeGatedBeats(0.6, 4, 332);
  const grid = { rootHz: 220, period: 1200, allowed: [0, 200, 400, 700, 900] };

  for (const mode of ['groove', 'skeleton', 'cross', 'alchemist', 'shatter', 'mirror']) {
    const res = api.renderStructure([targetL, targetR], [bpL, bpR], SR, {
      mode,
      fit: 'stretch',
      gridLock: true,
      grid,
      structure: 0.85,
      harmony: 0.75,
      halo: 0.65,
      orbit: 0.5,
      mix: 1.0,
      edgeBlend: true
    });
    assert.equal(res.channels.length, 2, `${mode}: preserves stereo`);
    assert.equal(res.channels[0].length, targetL.length, `${mode}: preserves target length`);
    assertFiniteBounded(res.channels, mode);
    assert.ok(rms(res.channels[0]) > 0.02, `${mode}: output must be audible`);
  }

  for (const fit of ['stretch', 'tile', 'crop']) {
    const res = api.renderStructure([targetL], [bpL], SR, { mode: 'cross', fit, mix: 1 });
    assert.equal(res.channels[0].length, targetL.length, `fit=${fit}: preserves length`);
    assertFiniteBounded(res.channels, `fit=${fit}`);
  }

  const swapped = api.renderStructure([targetL, targetR], [bpL, bpR], SR, {
    mode: 'groove',
    swap: true,
    mix: 1
  });
  assert.equal(swapped.channels[0].length, targetL.length, 'swap keeps target slot length');
  assert.equal(swapped.stats.swapped, true);
  assertFiniteBounded(swapped.channels, 'swapped');
});

test('groove mode transfers Blueprint rhythmic pulse onto a steady drone', () => {
  const drone = makeRichTone(165, 1.0, 0.35);
  const beats = makeGatedBeats(1.0, 4, 330);
  const res = api.renderStructure([drone], [beats], SR, {
    mode: 'groove',
    fit: 'stretch',
    structure: 1.0,
    harmony: 0.5,
    halo: 0,
    orbit: 0,
    mix: 1.0
  });
  const out = res.channels[0];
  // Measure energy in beat hit windows (0..25% of beat) vs rest windows (55..85% of beat)
  const beatLen = Math.floor(out.length / 4);
  let hitE = 0, restE = 0;
  for (let b = 0; b < 4; b++) {
    hitE += rms(out, b * beatLen + Math.floor(beatLen * 0.04), b * beatLen + Math.floor(beatLen * 0.24));
    restE += rms(out, b * beatLen + Math.floor(beatLen * 0.55), b * beatLen + Math.floor(beatLen * 0.85));
  }
  assert.ok(hitE > restE * 1.8, `expected groove hits (${hitE.toFixed(3)}) to strongly exceed rests (${restE.toFixed(3)})`);
});

test('skeleton mode pulls target pitch partials toward Blueprint frequency', () => {
  const target = makeSine(220, 0.7, 0.45);
  const blueprint = makeSine(277.18, 0.7, 0.45); // C#4 (+400 ct above A3)
  const beforeTarget = bandEnergy(target, 277.18, 12);
  const res = api.renderStructure([target], [blueprint], SR, {
    mode: 'skeleton',
    fit: 'stretch',
    structure: 0.5,
    harmony: 1.0,
    halo: 0,
    orbit: 0,
    mix: 1.0
  });
  const afterTarget = bandEnergy(res.channels[0], 277.18, 12);
  assert.ok(afterTarget > beforeTarget * 10, `expected strong energy jump at 277.18 Hz (${beforeTarget} -> ${afterTarget})`);
});

test('alchemist mode transmutes broken broadband noise into tuned Grid/Blueprint peaks while keeping sub-bass mono', () => {
  // Broadband white noise + steady 90 Hz mono sub-bass
  const sub = makeSine(90, 0.9, 0.3);
  const nL = makeNoise(0.9, 0.22, 101);
  const nR = makeNoise(0.9, 0.22, 202);
  const targetL = Float32Array.from(nL, (v, i) => v + sub[i]);
  const targetR = Float32Array.from(nR, (v, i) => v + sub[i]);
  const blueprint = makeRichTone(440, 0.9, 0.4);
  const grid = { rootHz: 440, period: 1200, allowed: [0, 700] }; // A and E only!

  const res = api.renderStructure([targetL, targetR], [blueprint], SR, {
    mode: 'alchemist',
    fit: 'stretch',
    gridLock: true,
    grid,
    structure: 0.7,
    harmony: 0.9,
    halo: 1.0,
    orbit: 1.0,
    mix: 1.0
  });
  const [outL, outR] = res.channels;
  assertFiniteBounded([outL, outR], 'alchemist-noise');

  // Energy on tuned peak (440 Hz / 880 Hz) should clearly exceed energy in a non-grid valley (600 Hz)
  const onGrid = bandEnergy(outL, 440, 14) + bandEnergy(outL, 880, 14);
  const offGrid = bandEnergy(outL, 600, 14) + bandEnergy(outL, 1050, 14);
  assert.ok(onGrid > offGrid * 3.5, `alchemist must concentrate noise onto grid peaks (on=${onGrid.toExponential(2)} vs off=${offGrid.toExponential(2)})`);

  // Check sub-bass (90 Hz) stays strictly mono-coherent even at Xen-Orbit 100%!
  // Measure correlation of L and R at 90 Hz via DFT
  const N = 8192;
  const start = (outL.length - N) >> 1;
  let lRe = 0, lIm = 0, rRe = 0, rIm = 0;
  for (let i = 0; i < N; i++) {
    const w = 0.5 - 0.5 * Math.cos((TAU * i) / N);
    const ang = (TAU * 90 * i) / SR;
    const c = Math.cos(ang), s = -Math.sin(ang);
    lRe += outL[start + i] * w * c; lIm += outL[start + i] * w * s;
    rRe += outR[start + i] * w * c; rIm += outR[start + i] * w * s;
  }
  const cosPhase = (lRe * rRe + lIm * rIm) / (Math.hypot(lRe, lIm) * Math.hypot(rRe, rIm) + 1e-18);
  assert.ok(cosPhase > 0.95, `sub-bass 90 Hz must stay mono-safe at orbit=100%, got cos(Δφ)=${cosPhase.toFixed(4)}`);
});

test('mix = 0 returns exact dry passthrough and workerSource executes cleanly in isolated worker scope', () => {
  const target = makeRichTone(220, 0.4, 0.4);
  const bp = makeGatedBeats(0.4, 4, 330);
  const dry = api.renderStructure([target], [bp], SR, { mode: 'alchemist', mix: 0 });
  let maxErr = 0;
  for (let i = 0; i < target.length; i++) maxErr = Math.max(maxErr, Math.abs(dry.channels[0][i] - target[i]));
  assert.equal(maxErr, 0, 'mix=0 must be bit-exact passthrough');

  // Verify workerSource runs completely standalone in a fresh sandbox
  const sandbox = {};
  new Function('globalThis', api.workerSource())(sandbox);
  const workerApi = sandbox.__XenWaveStructureDSP.factory();
  const res = workerApi.renderStructure([target], [bp], SR, { mode: 'shatter', mix: 0.8 });
  assert.equal(res.channels[0].length, target.length);
  assertFiniteBounded(res.channels, 'worker-sandbox');
});

test('Structure Transfer is registered in source-manifest.json and wired into Wave Editor UI', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'source-manifest.json'), 'utf8'));
  const dspChunk = manifest.sources.find((s) => s.id === 'js-015c-xen-chunk-wave-editor-dsp');
  assert.ok(dspChunk, 'js-015c-xen-chunk-wave-editor-dsp exists');
  assert.ok(dspChunk.files.includes('src/post-oct/015c-xen-wave-structure-w01.js'), 'structure DSP registered in manifest');

  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  assert.ok(uiSrc.includes('buildStructureTransfer()'), 'buildStructureTransfer mounted');
  assert.ok(uiSrc.includes('buildStructureRibbon()'), 'buildStructureRibbon defined');
  assert.ok(uiSrc.includes('captureStructureBlueprint()'), 'dedicated blueprint capture slot defined');
  assert.ok(uiSrc.includes('data-xwe-structure-panel'), 'structure panel test hook exists');
  assert.ok(uiSrc.includes('data-xwe-structure-trigger'), 'Edit Audio Structure trigger button exists');
  assert.ok(uiSrc.includes('Structure Transfer (Clipboard → Selection)'), 'context menu item exists');

  const spaintSrc = require('./helpers/load_section.cjs').readSpaintMain();
  assert.match(spaintSrc, /\[\s*["']structure["']\s*,\s*["']["']\s*,\s*["']Extract Structure/, 'structure tool icon registered in top Wave toolbar');
  assert.match(spaintSrc, /this\.tool\s*!==\s*["']structure["']/, 'structure tool does not hijack Wave/Spectrum selection dragging');
});

test('extractBlueprintProfile returns normalized sparkline and hit count in milliseconds', () => {
  const beats = makeGatedBeats(2.0, 8, 330);
  const prof = api.extractBlueprintProfile([beats], SR, 48);
  assert.equal(prof.profile.length, 48);
  assert.ok(Math.abs(prof.durationSec - 2.0) < 1e-4);
  assert.ok(prof.hits >= 6, `expected >= 6 detected accents, got ${prof.hits}`);
  let maxV = 0;
  for (const v of prof.profile) {
    assert.ok(v >= 0 && v <= 1.0001);
    if (v > maxV) maxV = v;
  }
  assert.ok(maxV > 0.99, 'sparkline peak should normalize to 1');

  const silent = api.extractBlueprintProfile([new Float32Array(1000)], SR, 32);
  assert.equal(silent.hits, 0);
  assert.equal(silent.peakDb, -Infinity);
});

test('previewArrangementPlan matches arrangeStructure plan bit-exactly across modes, seeds & bar overrides', () => {
  const target = makeRichTone(220, 1.2, 0.4);
  const bp = makeGatedBeats(1.2, 8, 330);
  const pattern = { mode: 'mosaic', cells: 16, seed: 7, timing: 0.85, dynamics: 0.8, barModes: ['', 'fracture', 'contour', 'groove'] };
  const live = api.previewArrangementPlan([target], [bp], SR, { fit: 'stretch', arrangement: pattern });
  const full = api.arrangeStructure([target], [bp], SR, { ...pattern, refRate: SR, outputLength: target.length, wetOnly: true });
  assert.deepEqual(live.plan, full.stats.plan);
  assert.equal(live.hits, full.stats.hits);
  assert.equal(live.used, full.stats.used);
  assert.equal(live.bars, 4);
  assert.equal(live.stepsPerBar, 4);
});

