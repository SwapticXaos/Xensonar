import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import ts from './typescript-runtime.mjs';

// Execute the real, DOM-independent DSP. No fake analysis or render functions.
const sourceArg = process.argv.indexOf('--source');
const root = sourceArg >= 0 ? path.resolve(process.argv[sourceArg + 1]) : process.cwd();
const reportOnly = process.argv.includes('--report-only');
const outArg = process.argv.indexOf('--out');
const outputDirectory = outArg >= 0 ? path.resolve(process.argv[outArg + 1]) : null;
const loaded = new Map();
function load(file) {
  file = path.resolve(file);
  if (loaded.has(file)) return loaded.get(file).exports;
  const module = { exports: {} }; loaded.set(file, module);
  const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  new Function('module', 'exports', 'require', output)(module, module.exports, id => {
    if (!id.startsWith('.')) throw new Error(`Unexpected DSP dependency: ${id}`);
    return load(path.resolve(path.dirname(file), `${id}.ts`));
  });
  return module.exports;
}
const dsp = name => load(path.join(root, 'src/features/l3lab/spectralForge', name));
const { analyzeDonorMaterial } = dsp('donorV2/donorMaterialAnalysis.ts');
const { renderDonorProjection, donorProjectionUsesBodyV3, renderDonorProjectionReference } = dsp('donorV2/donorProjection.ts');
const { renderDonorBodyV3Reference } = dsp('donorV3/renderDonorBodyV3.ts');
const { evaluateDonorReconstruction } = dsp('donorV3/donorReconstructionMetrics.ts');
const { fftMagnitudesReal } = dsp('audio/realSpectrum.ts');
const rate = 16000;
function fixture(partials, { duration = 0.42, f0 = 200, noise = 0, attack = false, ratios = null, vibrato = 0, noiseColor = 'white', sampleRate = rate } = {}) {
  let seed = 92351, phase = 0, low = 0;
  const pole = 1 - Math.exp(-2 * Math.PI * 450 / sampleRate);
  const pcm = Float32Array.from({ length: Math.round(sampleRate * duration) }, (_, i) => {
    const t = i / sampleRate;
    phase += 2 * Math.PI * f0 * 2 ** (vibrato * Math.sin(2 * Math.PI * 5 * t) / 1200) / sampleRate;
    let value = 0;
    for (let h = 0; h < partials.length; h++) {
      value += partials[h] * Math.sin(phase * (ratios?.[h] ?? h + 1) + h * 0.13) *
        (attack ? Math.exp(-t * (2 + h * 0.8)) : 1);
    }
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    const white = (seed >>> 0) / 2147483648 - 1;
    low += pole * (white - low);
    value += noise * (noiseColor === 'dark' ? low * 3 : noiseColor === 'bright' ? white - low : white);
    return value * Math.min(1, i / (sampleRate * 0.006), (sampleRate * duration - i - 1) / (sampleRate * 0.006));
  });
  const peak = Math.max(...pcm.map(Math.abs));
  return Float32Array.from(pcm, value => value * 0.48 / Math.max(peak, 1e-9));
}
function wav(file, pcm) {
  const buffer = Buffer.alloc(44 + pcm.length * 2);
  buffer.write('RIFF'); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34); buffer.write('data', 36); buffer.writeUInt32LE(pcm.length * 2, 40);
  for (let i = 0; i < pcm.length; i++) buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767), 44 + i * 2);
  fs.writeFileSync(file, buffer);
}
function spectrum(pcm) {
  const window = pcm.subarray(Math.round(rate * 0.13), Math.round(rate * 0.13) + 2048);
  return fftMagnitudesReal(Float32Array.from(window, (v, i) => v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (window.length - 1)))));
}
function cosine(a, b) {
  let dot = 0, pa = 0, pb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { dot += a[i] * b[i]; pa += a[i] ** 2; pb += b[i] ** 2; }
  return dot / Math.sqrt(Math.max(1e-20, pa * pb));
}
const fixtures = [
  ['pure', fixture([1])],
  ['odd', fixture([1, 0, 0.75, 0, 0.5, 0, 0.25])],
  ['bright', fixture(Array.from({ length: 20 }, (_, i) => 1 / (i + 1) ** 0.6))],
  ['vowel', fixture(Array.from({ length: 32 }, (_, i) => {
    const hz = 200 * (i + 1);
    return (0.08 + Math.exp(-(((hz - 700) / 180) ** 2)) + 0.7 * Math.exp(-(((hz - 1400) / 240) ** 2))) / (i + 1) ** 0.6;
  }))],
  ['breathy', fixture([1, 0.3, 0.16, 0.12], { noise: 0.32 })],
  ['struck', fixture([1, 0.7, 0.4, 0.2], { attack: true, ratios: [1, 2.76, 5.4, 8.9] })],
  ['vibrato_vowel', fixture(Array.from({ length: 32 }, (_, i) => {
    const hz = 200 * (i + 1);
    return (0.02 + Math.exp(-(((hz - 700) / 180) ** 2)) + 0.7 * Math.exp(-(((hz - 1400) / 240) ** 2))) / (i + 1) ** 0.6;
  }), { duration: 0.65, vibrato: 45 })],
  ['breathy_dark', fixture([0.1, 0.15, 1, 0.2, 0.65, 0.1, 0.2], { duration: 0.65, vibrato: 25, noise: 0.5 })],
  ['noise_dark', fixture([], { noise: 1, noiseColor: 'dark' })],
  ['noise_bright', fixture([], { noise: 1, noiseColor: 'bright' })],
];
if (outputDirectory) fs.mkdirSync(outputDirectory, { recursive: true });
const reports = [], outputs = [], originals = [], models = [];
for (const [name, original] of fixtures) {
  const started = performance.now();
  const model = await analyzeDonorMaterial([original], rate);
  const plan = { rootReferenceHz: 1, bands: [{ centerRatioCurve: [200, 200], gainCurve: [0.72, 0.72] }] };
  const rendered = await renderDonorProjection(plan, model, rate, original.length / rate);
  const reference = renderDonorProjectionReference
    ? await renderDonorProjectionReference(model, rate)
    : model.bodyV3.referenceHz > 0 ? await renderDonorBodyV3Reference(model.bodyV3, rate) : null;
  const summary = {
    name, route: donorProjectionUsesBodyV3(model) ? 'body-v3' : 'projection',
    referenceHz: model.referenceHz, bodyHz: model.bodyV3.referenceHz,
    noise: model.noiseAmount, modal: model.modalAmount,
    unexplained: model.bodyV3.unexplainedEnergyRatio,
    voicedRatio: model.bodyV3.voicedFrameRatio, confidence: model.bodyV3.meanPitchConfidence,
    alignment: model.bodyV3.meanHarmonicAlignment,
    pitchRange: [Math.min(...model.bodyV3.frames.filter(f => f.f0Hz > 0).map(f => f.f0Hz)), Math.max(...model.bodyV3.frames.map(f => f.f0Hz))],
    reconstruction: reference ? evaluateDonorReconstruction(original, reference) : null,
    sustainedSimilarity: cosine(spectrum(original), spectrum(rendered)),
    elapsedMs: Math.round(performance.now() - started),
  };
  for (const value of rendered) assert.ok(Number.isFinite(value), `${name}: non-finite audio`);
  reports.push(summary); outputs.push(spectrum(rendered)); originals.push(spectrum(original)); models.push(model);
  if (outputDirectory) {
    wav(path.join(outputDirectory, `${name}_original.wav`), original);
    wav(path.join(outputDirectory, `${name}_figure.wav`), rendered);
    if (reference) wav(path.join(outputDirectory, `${name}_model.wav`), reference);
    const up = renderDonorProjectionReference
      ? await renderDonorProjectionReference(model, rate, 2 ** (7 / 12))
      : model.bodyV3.referenceHz > 0 ? await renderDonorBodyV3Reference(model.bodyV3, rate, 2 ** (7 / 12)) : null;
    if (up) wav(path.join(outputDirectory, `${name}_plus7.wav`), up);
  }
}
const identityPairs = [[0, 1], [0, 2], [1, 3], [2, 3]].map(([a, b]) => ({
  pair: `${fixtures[a][0]}/${fixtures[b][0]}`,
  originalSimilarity: cosine(originals[a], originals[b]),
  renderedSimilarity: cosine(outputs[a], outputs[b]),
}));
// Musical behavior: the drawing owns pitches, gaps and independent voices.
const behavior = {};
if (!reportOnly) {
  const tonalPlan = frequencies => ({ rootReferenceHz: 1, bands: frequencies.map(hz => ({ centerRatioCurve: [hz, hz], gainCurve: [0.4, 0.4] })) });
  const duration = 0.6;
  const pausePlan = { rootReferenceHz: 1, bands: [{ centerRatioCurve: [200, 200, 200, 200, 300, 300], gainCurve: [0.7, 0.7, 0, 0, 0.7, 0.7] }] };
  for (const index of [0, 5]) {
    const paused = await renderDonorProjection(pausePlan, models[index], rate, duration);
    const gap = paused.subarray(Math.ceil(paused.length * 0.3), Math.floor(paused.length * 0.7));
    assert.ok(gap.every(value => value === 0), `${fixtures[index][0]}: painted pause filled`);
    const boundary = Math.round((paused.length - 1) * 0.3);
    assert.ok(Math.max(...paused.subarray(boundary - 2, boundary + 2).map(Math.abs)) < 0.006, 'pause boundary clicks');
  }
  behavior.exactPausesAndTaper = true;
  const pitchAmplitude = (pcm, hz, sr = rate) => {
    const start = Math.floor(sr * 0.12), length = Math.min(Math.floor(sr * 0.18), pcm.length - start);
    let sine = 0, cosine = 0;
    for (let i = 0; i < length; i++) {
      const weighted = pcm[start + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (length - 1)));
      sine += weighted * Math.sin(2 * Math.PI * hz * i / sr);
      cosine += weighted * Math.cos(2 * Math.PI * hz * i / sr);
    }
    return Math.hypot(sine, cosine) * 4 / length;
  };
  const poly = await renderDonorProjection(tonalPlan([200, 350]), models[0], rate, duration);
  assert.ok(pitchAmplitude(poly, 200) > 0.1 && pitchAmplitude(poly, 350) > 0.1, 'carrier voices lost');
  behavior.polyphony = true;
  const upRatio = 2 ** (7 / 12);
  const up = await renderDonorProjectionReference(models[0], rate, upRatio);
  assert.ok(pitchAmplitude(up, 200 * upRatio) > 0.15 && pitchAmplitude(up, 200) < 0.01, '+7 has wrong pitch or replays donor pitch');
  behavior.transposition = true;
  const vowelUp = await renderDonorProjectionReference(models[3], rate, upRatio);
  const upProfile = Array.from({ length: 20 }, (_, i) => pitchAmplitude(vowelUp, 200 * upRatio * (i + 1)));
  const vowelTemplate = hz => 0.08 + Math.exp(-(((hz - 700) / 180) ** 2)) + 0.7 * Math.exp(-(((hz - 1400) / 240) ** 2));
  const fixedTemplate = upProfile.map((_, i) => vowelTemplate(200 * upRatio * (i + 1)) / (i + 1) ** 0.6);
  const shiftedTemplate = upProfile.map((_, i) => vowelTemplate(200 * (i + 1)) / (i + 1) ** 0.6);
  behavior.formantTransposition = {
    fixedEnvelopeSimilarity: cosine(upProfile, fixedTemplate),
    shiftedEnvelopeSimilarity: cosine(upProfile, shiftedTemplate),
    strongestHz: (upProfile.indexOf(Math.max(...upProfile)) + 1) * 200 * upRatio,
  };
  console.log('formant probe:', JSON.stringify(behavior.formantTransposition));
  assert.ok(behavior.formantTransposition.fixedEnvelopeSimilarity > behavior.formantTransposition.shiftedEnvelopeSimilarity + 0.15, 'vowel formants follow pitch instead of donor resonances');
  if (outputDirectory) {
    wav(path.join(outputDirectory, 'vowel_plus7.wav'), vowelUp);
    wav(path.join(outputDirectory, 'carrier_two_voices.wav'), poly);
  }
  const gliss = await renderDonorProjection({ rootReferenceHz: 1, bands: [{ centerRatioCurve: [200, 400], gainCurve: [0.5, 0.5] }] }, models[0], rate, 0.6);
  // Around the midpoint a log-Hz glissando passes sqrt(200 * 400), not 300 Hz.
  const middle = gliss.subarray(Math.round(rate * 0.28), Math.round(rate * 0.32));
  const crossings = [];
  for (let i = 1; i < middle.length; i++) if (middle[i - 1] <= 0 && middle[i] > 0) crossings.push(i - 1 - middle[i - 1] / (middle[i] - middle[i - 1]));
  behavior.glissMidHz = (crossings.length - 1) * rate / (crossings.at(-1) - crossings[0]);
  assert.ok(Math.abs(behavior.glissMidHz - Math.sqrt(200 * 400)) < 4, 'pitch glissando steps or has wrong axis');
  await assert.rejects(() => renderDonorProjection(tonalPlan([200]), models[0], rate, 1, () => true), error => error.name === 'AbortError');
  await assert.rejects(() => analyzeDonorMaterial([new Float32Array(4000)], rate), /kein auswertbares/);
  behavior.cancellationAndSilence = true;
  const mixed = new Float32Array(fixtures[1][1].length + fixtures[3][1].length + 1600);
  mixed.set(fixtures[1][1]);
  mixed.set(fixtures[3][1].map(value => value * 0.25), fixtures[1][1].length + 1600);
  const chosen = await analyzeDonorMaterial([mixed], rate);
  const chosenReference = await renderDonorProjectionReference(chosen, rate);
  assert.equal(chosen.bodyV3.detectedEventCount, 2);
  assert.ok(cosine(spectrum(chosenReference), originals[1]) > 0.97, 'selected event and projection disagree');
  const stereo = await analyzeDonorMaterial([fixtures[1][1], fixtures[1][1].map(value => -value)], rate);
  assert.ok(cosine(spectrum(await renderDonorProjectionReference(stereo, rate)), originals[1]) > 0.97, 'antiphase stereo cancels analysis');
  behavior.eventAndStereoSelection = true;
  behavior.sampleRates = [];
  for (const sr of [44100, 48000]) {
    const original = fixture([0.12, 0.15, 1, 0.2, 0.65, 0.1], { sampleRate: sr, duration: 0.42, vibrato: 25, noise: 0.3 });
    const model = await analyzeDonorMaterial([original], sr);
    const reference = await renderDonorProjectionReference(model, sr);
    const metrics = evaluateDonorReconstruction(original, reference);
    assert.ok(donorProjectionUsesBodyV3(model) && Math.abs(model.bodyV3.referenceHz - 200) < 3, `${sr}: wrong voice model or octave`);
    assert.ok(metrics.spectralSimilarity > 0.86, `${sr}: donor identity lost`);
    behavior.sampleRates.push({ sampleRate: sr, spectralSimilarity: metrics.spectralSimilarity });
  }
  const colour = bins => {
    let low = 0, high = 0;
    for (let i = 1; i < bins.length; i++) (i * rate / 2048 < 1000 ? low += bins[i] ** 2 : high += bins[i] ** 2);
    return high / Math.max(1e-20, low);
  };
  behavior.noiseColourContrast = colour(outputs[9]) / colour(outputs[8]);
  assert.ok(behavior.noiseColourContrast > 8, 'dark and bright donors become the same noise');
  const vibrato = reports[6], weakFundamental = reports[7], struck = reports[5];
  assert.ok(vibrato.route === 'body-v3' && vibrato.reconstruction.spectralSimilarity > 0.95, 'vibrato mistaken for residual noise');
  assert.ok(weakFundamental.route === 'body-v3' && Math.abs(weakFundamental.bodyHz - 200) < 3 && weakFundamental.reconstruction.spectralSimilarity > 0.87, 'weak fundamental loses identity');
  assert.ok(struck.route === 'projection' && struck.reconstruction.spectralSimilarity > 0.95, 'inharmonic resonances forced into harmonic model');
  assert.ok(models[0].bodyV3.frames.every(frame => frame.aperiodicity < 0.006), 'noise invented for clean donor');
}
const report = { syntheticFixturesOnly: true, reports, identityPairs, behavior };
if (outputDirectory) fs.writeFileSync(path.join(outputDirectory, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!reportOnly) {
  for (const item of reports.slice(0, 4)) assert.ok(item.sustainedSimilarity > 0.93, `${item.name}: measured harmonic identity lost (${item.sustainedSimilarity})`);
  for (const pair of identityPairs) assert.ok(pair.renderedSimilarity < pair.originalSimilarity + 0.06, `${pair.pair}: donor identities collapse`);
  console.log('[spectralforge-donor-resynthesis] PASS');
}
