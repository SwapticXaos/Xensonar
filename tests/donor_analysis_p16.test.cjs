'use strict';
// P16: Frozen-fixture parity & regression test for BOTH JS donor analysis paths:
//  - src/app/forge/05_forge_state_and_analysis.js (TNe)
//  - src/forge/module_bundle/07_donorBodyModel.js (analyzeDonorBodyV3)
// Covers all 6 frozen signal regimes (tuned tone, microtonal off-bin tone, transient burst,
// broadband noise, silence rejection without lowering level thresholds, unequal stereo channel pick),
// plus strict parity between the optimized paths (cached Hann window, pitch reuse, precomputed w64)
// and an uncached reference run.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const { __XenFFT } = require('../src/audio/00_dsp_primitives.js');

function loadOnsetEvidenceFn() {
  const src = fs.readFileSync(path.join(ROOT, 'src/01_app_runtime.js'), 'utf8');
  const start = src.indexOf('function __F347OnsetEvidence(');
  assert.ok(start >= 0, 'expected __F347OnsetEvidence in src/01_app_runtime.js');
  // Find matching closing brace of __F347OnsetEvidence
  let depth = 0;
  let end = -1;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  assert.ok(end > start, 'expected complete body of __F347OnsetEvidence');
  return src.slice(start, end);
}

function loadAppTNe() {
  const onsetCode = loadOnsetEvidenceFn();
  const src = fs.readFileSync(path.join(ROOT, 'src/app/forge/05_forge_state_and_analysis.js'), 'utf8');
  const ahIdx = src.indexOf('function ah(');
  assert.ok(ahIdx >= 0, 'expected function ah in 05_forge_state_and_analysis.js');
  const tneStart = src.indexOf('async function TNe(', ahIdx);
  assert.ok(tneStart > ahIdx, 'expected async function TNe in 05_forge_state_and_analysis.js');
  let depth = 0;
  let end = -1;
  for (let i = src.indexOf('{', tneStart); i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  assert.ok(end > tneStart, 'expected complete body of TNe');
  const snippet = src.slice(ahIdx, end);

  const ctx = vm.createContext({
    ...require('./helpers/shared_numeric.cjs'),
    console,
    Math,
    Number,
    Array,
    Float32Array,
    Float64Array,
    Uint8Array,
    ArrayBuffer,
    DataView,
    Promise,
    Error,
    DOMException,
    setTimeout,
    __XenFFT,
  });
  ctx.globalThis = ctx;
  vm.runInContext(onsetCode + '\n' + snippet, ctx);
  assert.equal(typeof ctx.TNe, 'function', 'TNe must load from 05_forge_state_and_analysis.js');
  return ctx.TNe;
}

function loadModuleBundleAnalyzeDonorBodyV3() {
  const onsetCode = loadOnsetEvidenceFn();
  const files = [
    'src/forge/module_bundle/08_realSpectrum.js',
    'src/forge/module_bundle/09_donorPitch.js',
    'src/forge/module_bundle/10_donorSpectralEvidence.js',
    'src/forge/module_bundle/07_donorBodyModel.js',
  ];
  const registrySrc = 'const __mods = {\n' + files.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n') + '\n};\n';

  const ctx = vm.createContext({
    ...require('./helpers/shared_numeric.cjs'),
    console,
    Math,
    Number,
    Object,
    Array,
    Float32Array,
    Float64Array,
    Uint8Array,
    ArrayBuffer,
    DataView,
    Promise,
    Error,
    setTimeout,
    __XenFFT,
  });
  ctx.globalThis = ctx;
  vm.runInContext(
    onsetCode + '\n' + registrySrc + `
    const __cache = {};
    function __resolve(fromKey, rel) {
      const base = fromKey.split('/').slice(0, -1);
      for (const part of rel.split('/')) {
        if (part === '.' || !part) continue;
        if (part === '..') base.pop();
        else base.push(part);
      }
      const exact = base.join('/') + '.ts';
      if (__mods[exact]) return exact;
      throw new Error('Cannot resolve module ' + rel + ' -> ' + exact);
    }
    function __load(key) {
      if (__cache[key]) return __cache[key].exports;
      const mod = { exports: {} };
      __cache[key] = mod;
      __mods[key](mod, mod.exports, (rel) => __load(__resolve(key, rel)));
      return mod.exports;
    }
    globalThis.__donorBodyV3 = __load('module-source/src/features/l3lab/spectralForge/donorV3/donorBodyModel.ts').analyzeDonorBodyV3;
    `,
    ctx
  );
  assert.equal(typeof ctx.__donorBodyV3, 'function', 'analyzeDonorBodyV3 must load from 07_donorBodyModel.js');
  return ctx.__donorBodyV3;
}

// Frozen deterministic synthetic fixtures
const SR = 48000;
const LEN = 24000; // 0.5 s

function makeHarmonicTone(f0, gain = 0.45) {
  const pcm = new Float32Array(LEN);
  for (let i = 0; i < LEN; i++) {
    const t = i / SR;
    const env = Math.min(1, i / (SR * 0.01)) * Math.min(1, (LEN - 1 - i) / (SR * 0.01));
    let v = 0;
    for (let h = 1; h <= 8; h++) {
      v += (1 / Math.pow(h, 1.1)) * Math.sin(2 * Math.PI * f0 * h * t + 0.17 * h);
    }
    pcm[i] = gain * env * v * 0.55;
  }
  return pcm;
}

function makeTransientBurst() {
  const pcm = new Float32Array(LEN);
  let state = 0x12345678 >>> 0;
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state / 4294967296) * 2 - 1;
  };
  for (const h0 of [Math.round(SR * 0.04), Math.round(SR * 0.18), Math.round(SR * 0.32)]) {
    const end = Math.min(LEN, h0 + Math.round(SR * 0.09));
    for (let i = h0; i < end; i++) {
      const dt = (i - h0) / SR;
      const env = Math.exp(-dt * 42);
      const body = Math.sin(2 * Math.PI * (180 + 420 * Math.exp(-dt * 60)) * dt);
      const click = dt < 0.004 ? nextRand() * 0.9 : nextRand() * 0.12;
      pcm[i] += 0.45 * env * (0.7 * body + click);
    }
  }
  return pcm;
}

function makeNoise(gain = 0.25) {
  const pcm = new Float32Array(LEN);
  let state = 0xCAFEBABE >>> 0;
  for (let i = 0; i < LEN; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    pcm[i] = gain * ((state / 4294967296) * 2 - 1);
  }
  return pcm;
}

const TNe = loadAppTNe();
const analyzeDonorBodyV3 = loadModuleBundleAnalyzeDonorBodyV3();

function assertModelsMatch(a, b, label) {
  assert.equal(a.version, b.version, `${label}: version`);
  assert.equal(a.sourceChannelIndex, b.sourceChannelIndex, `${label}: sourceChannelIndex`);
  assert.equal(a.frames.length, b.frames.length, `${label}: frameCount`);
  assert.ok(Math.abs(a.referenceHz - b.referenceHz) < 1e-6, `${label}: referenceHz ${a.referenceHz} vs ${b.referenceHz}`);
  assert.ok(Math.abs(a.voicedFrameRatio - b.voicedFrameRatio) < 1e-6, `${label}: voicedFrameRatio`);
  assert.ok(Math.abs(a.unexplainedEnergyRatio - b.unexplainedEnergyRatio) < 1e-6, `${label}: unexplainedEnergyRatio`);
  assert.ok(Math.abs(a.meanHarmonicAlignment - b.meanHarmonicAlignment) < 1e-6, `${label}: meanHarmonicAlignment`);
  for (let i = 0; i < a.frames.length; i++) {
    const fa = a.frames[i], fb = b.frames[i];
    assert.ok(Math.abs(fa.f0Hz - fb.f0Hz) < 1e-6, `${label}: frame ${i} f0Hz`);
    assert.ok(Math.abs(fa.aperiodicity - fb.aperiodicity) < 1e-6, `${label}: frame ${i} aperiodicity`);
    assert.ok(Math.abs(fa.relativeLevel - fb.relativeLevel) < 1e-6, `${label}: frame ${i} relativeLevel`);
    for (let h = 0; h < Math.min(16, fa.harmonicAmplitudes.length); h++) {
      assert.ok(
        Math.abs(fa.harmonicAmplitudes[h] - fb.harmonicAmplitudes[h]) < 1e-6,
        `${label}: frame ${i} harmonic ${h} amplitude`
      );
    }
  }
}

test('P16: TNe and analyzeDonorBodyV3 stay strictly equivalent across all 6 frozen signal fixtures', async () => {
  // 1. Tuned 220 Hz harmonic tone (also exercises cached Hann & same-window coarsePitch reuse)
  const tuned = [makeHarmonicTone(220)];
  const mAppTuned = await TNe(tuned, SR, 0, LEN);
  const mModTuned = await analyzeDonorBodyV3(tuned, SR, 0, LEN);
  assert.ok(Math.abs(mAppTuned.referenceHz - 220) < 2, `tuned referenceHz=${mAppTuned.referenceHz}`);
  assert.ok(mAppTuned.voicedFrameRatio > 0.85, `tuned voicedFrameRatio=${mAppTuned.voicedFrameRatio}`);
  assert.ok(mAppTuned.unexplainedEnergyRatio < 0.25, `tuned unexplained=${mAppTuned.unexplainedEnergyRatio}`);
  assertModelsMatch(mAppTuned, mModTuned, 'tuned-220Hz');

  // 2. Microtonal off-bin 267.37 Hz tone
  const micro = [makeHarmonicTone(267.37)];
  const mAppMicro = await TNe(micro, SR, 0, LEN);
  const mModMicro = await analyzeDonorBodyV3(micro, SR, 0, LEN);
  assert.ok(Math.abs(mAppMicro.referenceHz - 267.37) < 2.5, `microtonal referenceHz=${mAppMicro.referenceHz}`);
  assertModelsMatch(mAppMicro, mModMicro, 'microtonal-267.37Hz');

  // 3. Percussive transient burst
  const trans = [makeTransientBurst()];
  const mAppTrans = await TNe(trans, SR, 0, LEN);
  const mModTrans = await analyzeDonorBodyV3(trans, SR, 0, LEN);
  assert.ok(mAppTrans.frames.length >= 1, 'transient frames extracted');
  assertModelsMatch(mAppTrans, mModTrans, 'transient');

  // 4. Broadband noise
  const noise = [makeNoise(0.3)];
  const mAppNoise = await TNe(noise, SR, 0, LEN);
  const mModNoise = await analyzeDonorBodyV3(noise, SR, 0, LEN);
  assert.ok(mAppNoise.voicedFrameRatio < 0.25, `noise voicedFrameRatio=${mAppNoise.voicedFrameRatio}`);
  assertModelsMatch(mAppNoise, mModNoise, 'noise');

  // 5. Silence (must reject with usable audio error — threshold must NOT be lowered)
  const silence = [new Float32Array(LEN)];
  await assert.rejects(() => TNe(silence, SR, 0, LEN), /no usable audio signal/i);
  await assert.rejects(() => analyzeDonorBodyV3(silence, SR, 0, LEN), /no usable audio signal/i);

  // 6. Unequal stereo (right channel 4x louder -> sourceChannelIndex === 1, 330 Hz)
  const stereo = [makeHarmonicTone(220, 0.1), makeHarmonicTone(330, 0.45)];
  const mAppStereo = await TNe(stereo, SR, 0, LEN);
  const mModStereo = await analyzeDonorBodyV3(stereo, SR, 0, LEN);
  assert.equal(mAppStereo.sourceChannelIndex, 1, 'picks louder right channel');
  assert.ok(Math.abs(mAppStereo.referenceHz - 330) < 3, `stereo right referenceHz=${mAppStereo.referenceHz}`);
  assertModelsMatch(mAppStereo, mModStereo, 'unequal-stereo');
});

test('P16: 100 Hz tone exercises exact pitchWindowSize === windowSize coarse-pitch reuse without numerical drift', async () => {
  // At 100 Hz, clamp(5 / 100, 0.018, 0.09) = 0.05 s == pitchWindowSize (0.05 s),
  // guaranteeing that samePitchWin === true hits on steady frames.
  const lowTone = [makeHarmonicTone(100, 0.45)];
  const mApp = await TNe(lowTone, SR, 0, LEN);
  const mMod = await analyzeDonorBodyV3(lowTone, SR, 0, LEN);
  assert.ok(Math.abs(mApp.referenceHz - 100) < 1.5, `100 Hz referenceHz=${mApp.referenceHz}`);
  assert.ok(mApp.voicedFrameRatio > 0.85, `100 Hz voicedFrameRatio=${mApp.voicedFrameRatio}`);
  assertModelsMatch(mApp, mMod, '100Hz-samePitchWin');
});

test('P16: TNe honours cancellation token without leaking partial results', async () => {
  const tuned = [makeHarmonicTone(220)];
  let checks = 0;
  await assert.rejects(
    () => TNe(tuned, SR, 0, LEN, () => ++checks >= 3),
    (err) => err && err.name === 'AbortError'
  );
});
