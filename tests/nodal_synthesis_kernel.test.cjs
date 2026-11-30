'use strict';
// WAVE-3: Nodal Sound Design synthesis kernel unit tests (no browser).
// Covers src/nodal/01_instrument_model.js + src/nodal/02_synthesis_kernel.js:
// built-in Troodle (full & short/Sander-mode decay), stereo width, finite non-NaN PCM,
// determinism, pitch tracking, generated presets, and Emilia fixed-carrier preparation.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const modelSrc = fs.readFileSync(path.join(root, 'src/nodal/01_instrument_model.js'), 'utf8');
const kernelSrc = fs.readFileSync(path.join(root, 'src/nodal/02_synthesis_kernel.js'), 'utf8');

function loadNodal() {
  const ctx = vm.createContext({
    Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    Math, Number, Object, Array, Map, Set, String, Boolean, JSON, Error, RangeError, TypeError,
    isFinite, isNaN, console,
    resolveNodalArticulationFields: () => ({ volumeCurve: null, pitchCurve: null })
  });
  return vm.runInContext(
    modelSrc + '\n' + kernelSrc + '\n;({ model: __XenNodalModel, dsp: __XenNodalDSP, troodle: __XenNodalBuiltinTroodle, generate: generateNodalInstrument });',
    ctx
  );
}

function stats(arr) {
  let peak = 0, sq = 0;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    assert.ok(Number.isFinite(v), `non-finite sample at ${i}: ${v}`);
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sq += v * v;
  }
  return { peak, rms: Math.sqrt(sq / Math.max(1, arr.length)) };
}

function zeroCrossings(arr, from, to) {
  let zc = 0;
  for (let i = from + 1; i < to; i++) {
    if ((arr[i - 1] <= 0 && arr[i] > 0) || (arr[i - 1] >= 0 && arr[i] < 0)) zc++;
  }
  return zc;
}

test('Nodal built-in Troodle: finite stereo PCM, deterministic, audible, bounded peak', () => {
  const { model, dsp, troodle } = loadNodal();
  assert.ok(troodle && troodle.nodes?.length >= 2, 'Troodle builtin must exist');
  const plan = model.compile(troodle);
  assert.strictEqual(plan.silent, false);
  assert.strictEqual(plan.kernelVersion, 'coupled-modal-v2');

  const a = dsp.render(plan, { frequency: 220, velocity: 0.85, durationSec: 0.35, seed: 42 }, 48000);
  const b = dsp.render(plan, { frequency: 220, velocity: 0.85, durationSec: 0.35, seed: 42 }, 48000);
  assert.ok(a.left instanceof Float32Array && a.right instanceof Float32Array);
  assert.strictEqual(a.left.length, a.right.length);
  assert.ok(a.left.length > 16000);

  const stL = stats(a.left);
  const stR = stats(a.right);
  assert.ok(stL.rms > 0.005 && stR.rms > 0.005, `Troodle RMS too low: L=${stL.rms}, R=${stR.rms}`);
  assert.ok(stL.peak <= 1.25 && stR.peak <= 1.25, `Troodle peak runaway: L=${stL.peak}, R=${stR.peak}`);
  assert.ok(Buffer.from(a.left.buffer).equals(Buffer.from(b.left.buffer)), 'render must be deterministic for same seed');
  assert.ok(Buffer.from(a.right.buffer).equals(Buffer.from(b.right.buffer)), 'stereo right render must be deterministic');
});

test('Nodal Troodle short/Sander-mode articulation decays faster than full sustain', () => {
  const { model, dsp, troodle } = loadNodal();
  const fullPlan = model.compile(troodle);
  const shortInst = model.normalize({
    ...troodle,
    articulation: { ...troodle.articulation, durationSec: 0.14, releaseSec: 0.08 }
  });
  const shortPlan = model.compile(shortInst);

  const full = dsp.render(fullPlan, { frequency: 220, velocity: 0.85, seed: 7 }, 48000);
  const short = dsp.render(shortPlan, { frequency: 220, velocity: 0.85, seed: 7 }, 48000);
  assert.ok(short.pcm.length < full.pcm.length, 'short Troodle must produce shorter tail than full Troodle');
  assert.ok(stats(short.pcm).rms > 0.005, 'short Troodle must still be clearly audible');
});

test('Nodal pitch scaling & stereo width behave musically', () => {
  const { model, dsp, troodle } = loadNodal();
  const wideInst = model.normalize({
    ...troodle,
    material: { ...troodle.material, width: 0.85 }
  });
  const plan = model.compile(wideInst);
  const low = dsp.render(plan, { frequency: 140, velocity: 0.8, durationSec: 0.25, seed: 11 }, 48000);
  const high = dsp.render(plan, { frequency: 440, velocity: 0.8, durationSec: 0.25, seed: 11 }, 48000);

  const zcLow = zeroCrossings(low.pcm, 1000, 9000);
  const zcHigh = zeroCrossings(high.pcm, 1000, 9000);
  assert.ok(zcHigh > zcLow * 1.6, `440 Hz should oscillate significantly faster than 140 Hz (${zcHigh} vs ${zcLow})`);

  let stereoDiff = 0;
  for (let i = 0; i < low.left.length; i++) stereoDiff += Math.abs(low.left[i] - low.right[i]);
  assert.ok(stereoDiff / low.left.length > 1e-4, 'width=0.85 must produce real L/R stereo decorrelation');
});

test('Nodal generated presets, sculptural Character/Space stage & preparePacket stay finite', () => {
  const { model, dsp, troodle, generate } = loadNodal();
  let s = 1337;
  const rng = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let k = 0; k < 4; k++) {
    const inst = generate(rng);
    const plan = model.compile(inst);
    if (plan.silent) continue;
    const out = dsp.render(plan, { frequency: 220, velocity: 0.8, durationSec: 0.18, releaseSec: 0.1, seed: k + 1 }, 48000);
    const st = stats(out.pcm);
    assert.ok(st.peak > 1e-4 && st.peak < 2.0, `generated preset ${k} out-of-range peak=${st.peak}`);
  }

  // Verify NODAL-SCULPT-01 Character & Space parameters actively shape sound cleanly
  const dryPlan = model.compile(model.normalize({
    ...troodle,
    material: { ...troodle.material, tone: 0, resonance: 0, drive: 0, motion: 0, space: 0 }
  }));
  const sculptedPlan = model.compile(model.normalize({
    ...troodle,
    material: { ...troodle.material, tone: -0.45, resonance: 0.55, drive: 0.5, motion: 0.4, space: 0.65 }
  }));
  const dry = dsp.render(dryPlan, { frequency: 220, velocity: 0.8, durationSec: 0.2, seed: 9 }, 48000);
  const wet = dsp.render(sculptedPlan, { frequency: 220, velocity: 0.8, durationSec: 0.2, seed: 9 }, 48000);
  assert.ok(stats(wet.left).rms > 0.004 && stats(wet.right).rms > 0.004, 'sculpted output must stay audible and finite');
  const len = Math.min(dry.pcm.length, wet.pcm.length);
  let delta = 0;
  for (let i = 0; i < len; i++) delta += Math.abs(dry.pcm[i] - wet.pcm[i]);
  assert.ok(delta / len > 1e-3, 'Character & Space controls must audibly transform the output');

  const packet = dsp.preparePacket(sculptedPlan, [110, 220, 440], 48000, true);
  assert.ok(packet && typeof packet === 'object', 'preparePacket must succeed for pitch table');
  assert.strictEqual(dsp.prepareEmiliaFixed(sculptedPlan, 48000), false, 'non-Emilia plan returns false from prepareEmiliaFixed');
});
