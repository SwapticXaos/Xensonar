import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import ts from './typescript-runtime.mjs';
const option = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };
const root = path.resolve(option('--source') ?? process.cwd());
const baseline = option('--baseline');
const out = path.resolve(option('--out') ?? 'reports/spectralforge-donor-f2');
fs.mkdirSync(out, { recursive: true });
const cache = new Map();
function load(file) {
  file = path.resolve(file); if (cache.has(file)) return cache.get(file).exports;
  const m = { exports: {} }; cache.set(file, m);
  new Function('module', 'exports', 'require', ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText)(m, m.exports, id => id.startsWith('.') ? load(path.resolve(path.dirname(file), id + '.ts')) : createRequire(file)(id));
  return m.exports;
}
const get = source => load(path.join(source, 'src/features/l3lab/spectralForge/donorV2/donorProjection.ts'));
const current = get(root), old = baseline ? get(path.resolve(baseline)) : null;
const sr = 48000;
const rms = pcm => Math.sqrt(pcm.reduce((s, v) => s + v * v, 0) / pcm.length);
const amplitude = (pcm, hz, from = .16, to = .66) => {
  let c = 0, s = 0, weight = 0;
  const start = Math.floor(from * sr), end = Math.min(pcm.length, Math.floor(to * sr));
  for (let i = start; i < end; i++) {
    const w = .5 - .5 * Math.cos(2 * Math.PI * (i - start) / (end - start - 1));
    c += pcm[i] * w * Math.cos(2 * Math.PI * hz * i / sr); s += pcm[i] * w * Math.sin(2 * Math.PI * hz * i / sr); weight += w;
  }
  return 2 * Math.hypot(c, s) / weight;
};
const plan = (hz, gains = [0.55, 0.55]) => ({ rootReferenceHz: 1, bands: [{ centerRatioCurve: gains.map(() => hz), gainCurve: gains }] });
const wav = (name, pcm, sampleRate = sr) => {
  const b = Buffer.alloc(44 + pcm.length * 2); b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sampleRate, 24);
  b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40);
  pcm.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + 2 * i)); fs.writeFileSync(path.join(out, name + '.wav'), b);
};
const checks = [], results = { scope: 'controlled DSP mechanisms; perceptual acceptance pending', checks };
const high = Float32Array.from({ length: sr * .8 }, (_, i) => .2 * (Math.sin(2 * Math.PI * 80 * i / sr) + .3 * Math.sin(2 * Math.PI * 160 * i / sr) + .2 * Math.sin(2 * Math.PI * 240 * i / sr) + .6 * Math.sin(2 * Math.PI * 6400 * i / sr)));
const highModel = await current.analyzeDonorProjection([high], sr);
const highNew = await current.renderDonorProjection(plan(80), highModel, sr, .8);
const highRatio = amplitude(highNew, 6400) / amplitude(highNew, 80);
assert.ok(current.donorProjectionUsesBodyV3(highModel));
assert.ok(Math.abs(highModel.bodyV3.referenceHz - 80) < .2);
assert.ok(Math.abs(highRatio - .6) < .04, `high partial ratio ${highRatio}`);
results.highPartial = { nativeF0: highModel.bodyV3.referenceHz, expectedRatio: .6, actualRatio: highRatio, route: 'body-v3' };
wav('high80_original', high); wav('high80_f2', highNew);
if (old) { const m = await old.analyzeDonorProjection([high], sr); const pcm = await old.renderDonorProjection(plan(80), m, sr, .8); results.highPartial.beforeRatio = amplitude(pcm, 6400) / amplitude(pcm, 80); wav('high80_f1', pcm); }
checks.push('native F0 and high-partial identity jointly recovered, no known-F0 oracle');

const decaying = Float32Array.from({ length: sr * .8 }, (_, i) => .3 * Math.exp(-i / sr * 4) * (Math.sin(2 * Math.PI * 200 * i / sr) + .35 * Math.sin(2 * Math.PI * 600 * i / sr)));
const decayModel = await current.analyzeDonorProjection([decaying], sr);
const held = await current.renderDonorProjection(plan(200), decayModel, sr, 1.2);
const heldRatio = rms(held.subarray(sr * .85, sr * .95)) / rms(held.subarray(sr * .15, sr * .25));
assert.ok(heldRatio > .94 && heldRatio < 1.06, `held line replaced by donor decay ${heldRatio}`);
const fadeGains = Array.from({ length: 100 }, (_, i) => .6 * (1 - i / 99));
const fade = await current.renderDonorProjection(plan(200, fadeGains), decayModel, sr, 1.2);
assert.ok(rms(fade.subarray(sr * .9, sr * 1)) < rms(fade.subarray(sr * .1, sr * .2)) * .35);
const pause = await current.renderDonorProjection(plan(200, [.6, .6, 0, 0, .6, .6]), decayModel, sr, .8);
assert.ok(pause.subarray(sr * .25, sr * .55).every(v => v === 0));
wav('decay_original', decaying); wav('decay_held_f2', held); wav('carrier_fade_f2', fade); wav('carrier_pause_f2', pause);
results.carrier = { heldTailRatio: heldRatio, exactPaintedPause: true, drawnFadePreserved: true };
checks.push('decaying donor stays held under a long carrier; drawn fade and exact pauses dominate');

// Same fundamental and total level, different actual stochastic colour and
// cycle-conditioned texture. Not a white-noise alias called "breath".
const bandpass = (hz, q) => {
  const w = 2 * Math.PI * hz / sr, alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  const b0 = alpha / a0, b2 = -alpha / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
};
let seed = 51891; const bp1 = bandpass(1450, 3), bp2 = bandpass(3300, 4);
const breath = Float32Array.from({ length: sr * 1.4 }, (_, i) => {
  seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
  const white = (seed >>> 0) / 2147483648 - 1, phase = 2 * Math.PI * 200 * i / sr;
  const air = (bp1(white) + .7 * bp2(white)) * (.18 + .82 * Math.max(0, Math.sin(phase)) ** 2);
  return .16 * (Math.sin(phase) + .28 * Math.sin(phase * 2) + .32 * Math.sin(phase * 3)) + .36 * air;
});
const breathModel = await current.analyzeDonorProjection([breath], sr);
const breathNew = await current.renderDonorProjection(plan(200), breathModel, sr, 1.4);
assert.ok(current.donorProjectionUsesBodyV3(breathModel), 'voiced residual routed away from body');
const varianceProfile = pcm => {
  const n = 64, sum = new Float64Array(n), sq = new Float64Array(n), count = new Float64Array(n);
  for (let i = Math.round(sr * .18); i < pcm.length - sr * .08; i++) {
    const bin = Math.floor((i * 200 / sr % 1) * n) % n; sum[bin] += pcm[i]; sq[bin] += pcm[i] ** 2; count[bin]++;
  }
  return Array.from(sq, (v, i) => Math.sqrt(Math.max(0, v / count[i] - (sum[i] / count[i]) ** 2)));
};
const phaseContrast = values => {
  const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length * .85)] / sorted[Math.floor(sorted.length * .15)];
};
results.residual = { route: 'body-v3', sourceCycleContrast: phaseContrast(varianceProfile(breath)), newCycleContrast: phaseContrast(varianceProfile(breathNew)), measuredPulse: breathModel.bodyV3.residualPulse };
wav('breath_shaped_original', breath); wav('breath_shaped_f2', breathNew);
if (old) { const m = await old.analyzeDonorProjection([breath], sr); const pcm = await old.renderDonorProjection(plan(200), m, sr, 1.4); results.residual.beforeCycleContrast = phaseContrast(varianceProfile(pcm)); wav('breath_shaped_f1', pcm); }
assert.ok(results.residual.newCycleContrast > 1.45, JSON.stringify(results.residual));
if (old) assert.ok(results.residual.newCycleContrast > results.residual.beforeCycleContrast * 1.2);
checks.push('measured cycle-conditioned stochastic texture reaches the carrier, independent of global level');

const spectral = Float32Array.from({ length: sr * .7 }, (_, i) => .16 * [1, .3, .45, .15, 1.2, .08, .12].reduce((sum, amp, h) => sum + amp * Math.sin(2 * Math.PI * 200 * (h + 1) * i / sr), 0));
const register = await current.analyzeDonorProjection([spectral], sr);
wav('register_original', spectral);
const resonant = await current.renderDonorProjection(plan(400), register, sr, .7);
const relative = await current.renderDonorProjection(plan(400), { ...register, bodyV3: { ...register.bodyV3, registerPolicy: 'partials' } }, sr, .7);
assert.ok(amplitude(relative, 2000) / amplitude(relative, 400) > 1.1);
const strongest = pcm => {
  const amplitudes = Array.from({ length: 12 }, (_, h) => amplitude(pcm, 400 * (h + 1)));
  return (amplitudes.indexOf(Math.max(...amplitudes)) + 1) * 400;
};
results.register = { relativePeakHz: strongest(relative), resonancePeakHz: strongest(resonant) };
assert.equal(results.register.relativePeakHz, 2000);
assert.ok(results.register.resonancePeakHz <= 1200, JSON.stringify(results.register));
wav('register_resonance_f2', resonant); wav('register_partials_f2', relative);
checks.push('explicit register policy changes actual carrier partial weights, preserving the same pitch');

const runtime = load(path.join(root, 'src/features/l3lab/spectralForge/donorV2/donorHearingRuntime.ts')).createDonorHearingRuntime();
const source = { monoSamples: spectral, sampleRate: sr, importStartSec: 0, importDurationSec: .7 };
const token = runtime.beginExtraction(source); assert.ok(runtime.commitExtraction(token, source, register));
runtime.selectDonor(); const generation = runtime.beginRender(); let stopped = false;
runtime.setPlaybackStopHandler(() => { stopped = true; }); assert.ok(runtime.setRegisterPolicy('partials'));
assert.ok(stopped); assert.ok(runtime.getSnapshot().generation > generation);
assert.equal(register.bodyV3.registerPolicy, 'resonance');
assert.equal(runtime.getSnapshot().model.bodyV3.registerPolicy, 'partials');
assert.equal(runtime.getSnapshot().model.bodyV3.reconstructionSimilarity, undefined);
checks.push('register switch releases stale playback/render generation and clones cached analysis');
const deterministic = await current.renderDonorProjection(plan(200), breathModel, sr, 1.4);
assert.deepEqual(breathNew, deterministic);
assert.ok(breathNew.every(Number.isFinite));
checks.push('residual reconstruction deterministic; no source recording replay');
const referenceFile = option('--reference-wav');
if (referenceFile) {
  const bytes = fs.readFileSync(referenceFile);
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF'); assert.equal(bytes.readUInt16LE(22), 1); assert.equal(bytes.readUInt16LE(34), 16);
  const rate = bytes.readUInt32LE(24), pcm = Float32Array.from({ length: (bytes.length - 44) / 2 }, (_, i) => bytes.readInt16LE(44 + i * 2) / 32768);
  const model = await current.analyzeDonorProjection([pcm], rate);
  const rendered = await current.renderDonorProjectionReference(model, rate);
  wav('reference_vibrato_f2', rendered, rate);
  results.preferredReference = { inputFile: path.basename(referenceFile), sampleRate: rate, duration: rendered.length / rate, route: current.donorProjectionUsesBodyV3(model) ? 'body-v3' : 'projection', referenceHz: model.bodyV3.referenceHz };
  checks.push('F2 renders the actual exported source of the previously preferred P1.2 comparison');
}
fs.writeFileSync(path.join(out, 'f2-results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
