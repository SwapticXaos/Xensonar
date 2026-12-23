const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

require(path.resolve(__dirname, '../src/audio/00_dsp_primitives.js'));
const waveMod = require(path.resolve(__dirname, '../src/post-oct/015c-xen-wave-mod-w01.js'));
const createRichTransferDSP = require(path.resolve(__dirname, '../src/forge/rich_transfer/01_rich_transfer_dsp.js'));
const richDSP = createRichTransferDSP();

/* ======================== WAVE EDITOR MODULATION ======================== */

test('WaveMod: analyzeEnvelope tracks loud burst vs quiet tail accurately', () => {
 const sr = 44100;
 const len = sr; // 1.0s
 const buf = new Float32Array(len);
 for (let i = 0; i < len; i++) {
  const env = (i >= Math.floor(sr * 0.15) && i <= Math.floor(sr * 0.45)) ? 0.9 : 0.04;
  buf[i] = env * Math.sin(2 * Math.PI * 330 * i / sr);
 }
 const out = waveMod.analyzeEnvelope([buf], 0, len, sr, { steps: 64, smoothMs: 18 });
 assert.equal(out.length, 64);
 const peakZone = out.slice(14, 26); // ~0.22..0.41s
 const quietZone = out.slice(46, 62); // ~0.72..0.97s
 const maxPeak = Math.max(...peakZone);
 const avgQuiet = quietZone.reduce((a, b) => a + b, 0) / quietZone.length;
 assert.ok(maxPeak > 0.85, `Expected burst envelope > 0.85, got ${maxPeak}`);
 assert.ok(avgQuiet < 0.25, `Expected quiet tail < 0.25, got ${avgQuiet}`);
});

test('WaveMod: analyzeBrightness scores 6 kHz tone significantly brighter than 120 Hz tone', () => {
 const sr = 44100;
 const len = sr; // 1.0s: first half 120 Hz, second half 6000 Hz
 const buf = new Float32Array(len);
 for (let i = 0; i < len; i++) {
  const f = i < len / 2 ? 120 : 6000;
  buf[i] = 0.6 * Math.sin(2 * Math.PI * f * i / sr);
 }
 const out = waveMod.analyzeBrightness([buf], 0, len, sr, { steps: 64, smoothMs: 15 });
 const lowAvg = out.slice(6, 24).reduce((a, b) => a + b, 0) / 18;
 const highAvg = out.slice(40, 58).reduce((a, b) => a + b, 0) / 18;
 assert.ok(highAvg - lowAvg > 0.65, `Expected bright half (${highAvg}) >> dark half (${lowAvg})`);
});

test('WaveMod: generateLfo stays within [-1, 1] across all 5 shapes and respects 180° phase inversion', () => {
 for (const shape of ['sine', 'triangle', 'sawDown', 'sawUp', 'step']) {
  const sig = waveMod.generateLfo({ steps: 96, shape, cycles: 3, phaseDeg: 0 });
  assert.equal(sig.length, 96);
  let min = Infinity, max = -Infinity;
  for (const v of sig) {
   assert.ok(Number.isFinite(v), `Non-finite LFO sample for ${shape}`);
   assert.ok(v >= -1 && v <= 1, `Out of [-1, 1] range for ${shape}: ${v}`);
   if (v < min) min = v;
   if (v > max) max = v;
  }
  assert.ok(max - min > 1.2, `LFO ${shape} has too little swing (${min}..${max})`);
 }
 const s0 = waveMod.generateLfo({ steps: 65, shape: 'sine', cycles: 2, phaseDeg: 0 });
 const s180 = waveMod.generateLfo({ steps: 65, shape: 'sine', cycles: 2, phaseDeg: 180 });
 for (let i = 0; i < s0.length; i++) {
  assert.ok(Math.abs(s0[i] + s180[i]) < 1e-4, `Expected 180° phase inversion at ${i}: ${s0[i]} vs ${s180[i]}`);
 }
});

test('WaveMod: extractCarrierContour reads high vs low pitch contour, energy mode, and rejects empty grid', () => {
 const w = 32, h = 64;
 const empty = { width: w, height: h, data: new Float32Array(w * h) };
 const emptyRes = waveMod.extractCarrierContour(empty, { steps: 32, read: 'pitch' });
 assert.equal(emptyRes.hasSignal, false);

 const data = new Float32Array(w * h);
 // Left half painted low pitch (row 52), right half painted high pitch (row 8) with louder amplitude
 for (let x = 0; x < w; x++) {
  const row = x < w / 2 ? 52 : 8;
  const amp = x < w / 2 ? 0.35 : 0.95;
  data[row * w + x] = amp;
 }
 const grid = { width: w, height: h, data };
 const pitchRes = waveMod.extractCarrierContour(grid, { steps: 32, read: 'pitch' });
 assert.equal(pitchRes.hasSignal, true);
 const lowPitch = pitchRes.signal[4];
 const highPitch = pitchRes.signal[28];
 assert.ok(highPitch > lowPitch + 0.45, `Expected high row to produce higher pitch contour (${highPitch} vs ${lowPitch})`);

 const energyRes = waveMod.extractCarrierContour(grid, { steps: 32, read: 'energy' });
 assert.equal(energyRes.hasSignal, true);
 assert.ok(energyRes.signal[28] > energyRes.signal[4] + 0.3, 'Expected energy mode to track louder right half');
});

test('WaveMod: buildAutomationPoints respects log-scale Hz clamping, negative ducking, and add vs replace mode', () => {
 const meta = { min: 20, max: 20000, default: 1000, scale: 'log' };
 const sig = new Float32Array([0, 0.25, 0.5, 0.75, 1.0]);

 // Positive unipolar depth pushes upward in log-Hz space
 const up = waveMod.buildAutomationPoints({
  baseValue: 1000, signal: sig, meta, range: { start: 0, end: 1000 }, depth: 0.8, mode: 'replace', bipolar: false
 });
 assert.ok(up.points.length === 5);
 assert.ok(up.points[4].value > up.points[0].value, 'Positive depth should increase value');
 for (const pt of up.points) {
  assert.ok(pt.value >= meta.min && pt.value <= meta.max, `Value out of bounds: ${pt.value}`);
 }
 // Verify geometric (log) midpoint rather than linear midpoint
 assert.ok(up.points[2].value < 8000, `Expected log-scaled intermediate Hz, got ${up.points[2].value}`);

 // Negative unipolar depth ducks downward
 const duck = waveMod.buildAutomationPoints({
  baseValue: 2000, signal: sig, meta, range: { start: 0, end: 1000 }, depth: -0.9, mode: 'replace', bipolar: false
 });
 assert.ok(duck.points[4].value < duck.points[0].value, 'Negative depth should duck downward');
 assert.ok(duck.points[4].value >= meta.min);

 // Add mode preserves an underlying hand-drawn ramp whereas replace ignores it
 const baseRamp = [
  { frame: 0, value: 100 },
  { frame: 1000, value: 10000 }
 ];
 const flatSig = new Float32Array([0, 0, 0, 0, 0]);
 const added = waveMod.buildAutomationPoints({
  basePoints: baseRamp, baseValue: 1000, signal: flatSig, meta,
  range: { start: 0, end: 1000 }, depth: 0.5, mode: 'add', bipolar: false
 });
 assert.ok(added.points[4].value > added.points[0].value * 20, 'Add mode must preserve hand-drawn base ramp');
});

/* ======================== RICH TRANSFER DSP ======================== */

function makeCarrierGridAtHz(targetHz, width = 32, height = 128, amp = 0.9) {
 const data = new Float32Array(width * height);
 const norm = Math.log(targetHz / 20) / Math.log(20000 / 20);
 const row = Math.max(1, Math.min(height - 2, Math.round((1 - norm) * (height - 1))));
 for (let x = 0; x < width; x++) {
  data[(row - 1) * width + x] = amp * 0.45;
  data[row * width + x] = amp;
  data[(row + 1) * width + x] = amp * 0.45;
 }
 return { width, height, data };
}

function makeDeterministicNoise(len, seed = 1337) {
 const buf = new Float32Array(len);
 let s = seed >>> 0;
 for (let i = 0; i < len; i++) {
  s = (Math.imul(1664525, s) + 1013904223) >>> 0;
  buf[i] = ((s / 0xffffffff) * 2 - 1) * 0.35;
 }
 return buf;
}

function goertzelPower(buf, sampleRate, targetHz) {
 const omega = 2 * Math.PI * targetHz / sampleRate;
 const coeff = 2 * Math.cos(omega);
 let q0 = 0, q1 = 0, q2 = 0;
 for (let i = 0; i < buf.length; i++) {
  q0 = coeff * q1 - q2 + buf[i];
  q2 = q1;
  q1 = q0;
 }
 return (q1 * q1 + q2 * q2 - q1 * q2 * coeff) / (buf.length * buf.length);
}

test('RichTransfer: extractCarrierSkeleton detects 440 Hz within ±3% and rejects empty grid', () => {
 const empty = richDSP.extractCarrierSkeleton({ width: 16, height: 64, data: new Float32Array(16 * 64) });
 assert.equal(empty.hasSignal, false);

 const grid = makeCarrierGridAtHz(440, 24, 128, 0.92);
 const skel = richDSP.extractCarrierSkeleton(grid, 1, 8);
 assert.equal(skel.hasSignal, true);
 const detectedHz = skel.columns[12].peaks[0].hz;
 const errPct = Math.abs(detectedHz - 440) / 440;
 assert.ok(errPct < 0.03, `Expected ~440 Hz (±3%), got ${detectedHz.toFixed(2)} Hz`);
});

test('RichTransfer: enrichPeaksWithGrid snaps to Live Room Grid and expands Triad / Seventh', () => {
 // Off-grid pitch (~452 Hz, between A4=440 and A#4=466.16) on 12-TET A=220 grid
 const gridSpec = { period: 1200, rootHz: 220, allowed: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100] };
 const raw = [{ hz: 446, energy: 0.9 }];

 const locked = richDSP.enrichPeaksWithGrid(raw, gridSpec, 'grid');
 assert.equal(locked.length, 1);
 assert.ok(Math.abs(locked[0].hz - 440) < 0.5, `Expected snap to 440 Hz, got ${locked[0].hz}`);

 const triad = richDSP.enrichPeaksWithGrid(raw, gridSpec, 'triad');
 assert.equal(triad.length, 3, `Expected 3 triad peaks, got ${triad.length}`);

 const seventh = richDSP.enrichPeaksWithGrid(raw, gridSpec, 'seventh');
 assert.equal(seventh.length, 4, `Expected 4 seventh peaks, got ${seventh.length}`);
});

test('RichTransfer: render produces finite, non-clipping stereo audio across all flow and gridLock modes', async () => {
 const sr = 22050;
 const passageL = makeDeterministicNoise(Math.floor(sr * 0.6), 42);
 const passageR = makeDeterministicNoise(Math.floor(sr * 0.6), 99);
 const carrierGrid = makeCarrierGridAtHz(330, 16, 96, 0.85);
 const gridSpec = { period: 1200, rootHz: 220, allowed: [0, 200, 400, 500, 700, 900, 1100] };

 for (const flow of ['sync', 'half', 'reverse', 'reply', 'drift']) {
  const res = await richDSP.render({
   sampleRate: sr,
   durationSec: 0.45,
   passageLeft: passageL,
   passageRight: passageR,
   carrierGrid,
   gridSpec,
   params: { flow, gridLock: flow === 'drift' ? 'triad' : 'grid', implant: 0.8, mix: 1 }
  });
  assert.equal(res.left.length, res.right.length);
  assert.ok(res.report.peak <= 0.96, `Peak clipped in flow=${flow}: ${res.report.peak}`);
  assert.ok(res.report.peak > 0.05, `Silent output in flow=${flow}`);
  for (let i = 0; i < res.left.length; i += 37) {
   assert.ok(Number.isFinite(res.left[i]) && Number.isFinite(res.right[i]), `NaN/Inf in flow=${flow}`);
  }
 }
});

test('RichTransfer: implant=0.95 concentrates spectral energy strongly around implanted 440 Hz Carrier', async () => {
 const sr = 22050;
 const noise = makeDeterministicNoise(Math.floor(sr * 0.7), 777);
 const carrierGrid = makeCarrierGridAtHz(440, 24, 128, 0.95);

 const dryish = await richDSP.render({
  sampleRate: sr,
  durationSec: 0.5,
  passageLeft: noise,
  passageRight: noise,
  carrierGrid,
  params: { implant: 0.0, transients: 0.0, focus: 0.85, harmonics: 4, mix: 0 }
 });
 const implanted = await richDSP.render({
  sampleRate: sr,
  durationSec: 0.5,
  passageLeft: noise,
  passageRight: noise,
  carrierGrid,
  params: { implant: 0.95, transients: 0.0, focus: 0.85, harmonics: 4, mix: 1 }
 });

 const p440Dry = goertzelPower(dryish.left, sr, 440);
 const p610Dry = goertzelPower(dryish.left, sr, 610);
 const p440Imp = goertzelPower(implanted.left, sr, 440);
 const p610Imp = goertzelPower(implanted.left, sr, 610);

 const ratioDry = p440Dry / Math.max(1e-12, p610Dry);
 const ratioImp = p440Imp / Math.max(1e-12, p610Imp);
 assert.ok(ratioImp > ratioDry * 5, `Expected 440Hz/610Hz concentration to jump >=5x (dry=${ratioDry.toFixed(2)}, imp=${ratioImp.toFixed(2)})`);
});

test('RichTransfer: transients=1 preserves sharp impulse attack better than transients=0', async () => {
 const sr = 22050;
 const len = Math.floor(sr * 0.5);
 const passage = new Float32Array(len);
 // Soft tonal bed + crisp percussion transient burst at t = 0.25s
 const hitStart = Math.floor(sr * 0.25);
 for (let i = 0; i < len; i++) {
  passage[i] = 0.08 * Math.sin(2 * Math.PI * 220 * i / sr);
  if (i >= hitStart && i < hitStart + 220) {
   const env = Math.exp(-(i - hitStart) / 45);
   passage[i] += 0.78 * env * Math.sin(2 * Math.PI * 2900 * (i - hitStart) / sr);
  }
 }
 const carrierGrid = makeCarrierGridAtHz(330, 20, 128, 0.9);

 const noTrans = await richDSP.render({
  sampleRate: sr, durationSec: 0.5, passageLeft: passage, passageRight: passage, carrierGrid,
  params: { implant: 0.9, transients: 0.0, focus: 0.8, harmonics: 3, mix: 1, level: 0.7 }
 });
 const withTrans = await richDSP.render({
  sampleRate: sr, durationSec: 0.5, passageLeft: passage, passageRight: passage, carrierGrid,
  params: { implant: 0.9, transients: 1.0, focus: 0.8, harmonics: 3, mix: 1, level: 0.7 }
 });

 const crestAroundHit = (buf) => {
  let hitPeak = 0, bedSq = 0, bedN = 0;
  for (let i = hitStart - 256; i < hitStart + 512; i++) {
   const a = Math.abs(buf[i]);
   if (a > hitPeak) hitPeak = a;
  }
  for (let i = Math.floor(sr * 0.05); i < Math.floor(sr * 0.18); i++) {
   bedSq += buf[i] * buf[i];
   bedN++;
  }
  return hitPeak / Math.max(1e-5, Math.sqrt(bedSq / bedN));
 };
 const c0 = crestAroundHit(noTrans.left);
 const c1 = crestAroundHit(withTrans.left);
 assert.ok(c1 > c0 * 1.12, `Expected transients=1 crest (${c1.toFixed(2)}) to exceed transients=0 (${c0.toFixed(2)})`);
});

test('PassageImplant: buildReplyPassage reverses musical phrase order while keeping each event attack forward', () => {
 const sr = 22050;
 const len = Math.floor(sr * 0.8);
 const src = new Float32Array(len);
 // Two distinct events: low 220Hz ping at 0.02s, bright 1320Hz ping at 0.42s
 const putEvent = (startSec, hz) => {
  const s0 = Math.floor(startSec * sr);
  const dur = Math.floor(0.32 * sr);
  for (let j = 0; j < dur && s0 + j < len; j++) {
   const env = Math.min(1, j / 60) * Math.exp(-j / (sr * 0.08));
   src[s0 + j] += 0.8 * env * Math.sin(2 * Math.PI * hz * j / sr);
  }
 };
 putEvent(0.02, 220);
 putEvent(0.42, 1320);

 const rep = richDSP.buildReplyPassage(src, src, sr);
 assert.ok(rep.segments >= 2, `Expected >=2 detected segments, got ${rep.segments}`);
 // In reply order, the 1320Hz event must appear BEFORE the 220Hz event
 const early1320 = goertzelPower(rep.left.subarray(0, Math.floor(sr * 0.35)), sr, 1320);
 const early220 = goertzelPower(rep.left.subarray(0, Math.floor(sr * 0.35)), sr, 220);
 assert.ok(early1320 > early220 * 3, `Expected 1320Hz event first in Reply order (1320=${early1320}, 220=${early220})`);
});

test('Synergy: applyLiveGridToCarrierPlan harmonizes a Donor Rich Transfer voice into a synchronized Live Grid Triad', () => {
 const rig = require('./helpers/gestalt_rig.cjs');
 const path = require('node:path');
 const flute = path.join(__dirname, 'fixtures/gestalt/donor_flute_air.json.gz');
 const gestalt = rig.engine();
 const job = rig.load(flute);
 job.sampleRate = 48000;
 // Single off-grid monophonic carrier band (~448 Hz on 12-EDO A=220 grid)
 job.plan.bands = [{
  trackId: 0,
  gainCurve: Float32Array.from({ length: 201 }, (_, i) => (i % 50 < 35 && i < 200 ? 0.65 : 0)),
  centerRatioCurve: new Float32Array(201).fill(448 / job.plan.rootReferenceHz),
  supportSigmaCurve: new Float32Array(201).fill(0.01)
 }];
 const gridSpec = { period: 1200, rootHz: 220, allowed: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100] };
 const triadPlan = richDSP.applyLiveGridToCarrierPlan(job.plan, gridSpec, 'triad');
 assert.equal(triadPlan.bands.length, 3, 'Triad enrichment must produce 3 carrier voices');
 const rootHz = triadPlan.bands[0].centerRatioCurve[10] * triadPlan.rootReferenceHz;
 const thirdHz = triadPlan.bands[1].centerRatioCurve[10] * triadPlan.rootReferenceHz;
 const fifthHz = triadPlan.bands[2].centerRatioCurve[10] * triadPlan.rootReferenceHz;
 assert.ok(Math.abs(rootHz - 440) < 0.5, `Expected root snapped to 440Hz, got ${rootHz}`);
 assert.ok(Math.abs(thirdHz - 440 * Math.pow(2, 4 / 12)) < 0.6, `Expected major third, got ${thirdHz}`);
 assert.ok(Math.abs(fifthHz - 440 * Math.pow(2, 7 / 12)) < 0.6, `Expected fifth, got ${fifthHz}`);

 // Feed harmonized plan straight into Astra's Klanggestalt phrase planner
 Object.assign(job.config.params, {
  gestaltMode: 'phrase', gestaltMotion: 1, phrasePath: 'lock',
  phrasePulse: 1, phraseAttack: 1, phraseBend: 0, phraseGridLock: 'triad'
 });
 const planned = gestalt.plan(triadPlan, job.model, job.sampleRate, job.durationSec, job.config);
 const v0 = planned.runs.filter(r => r.voice === 0);
 const v1 = planned.runs.filter(r => r.voice === 1);
 const v2 = planned.runs.filter(r => r.voice === 2);
 assert.equal(v0.length, 4);
 assert.equal(v1.length, 4);
 assert.equal(v2.length, 4);
 // Every triad voice must share the exact same synchronized donor onset clock!
 for (let i = 0; i < v0.length; i++) {
  assert.equal(v0[i].windowId, v1[i].windowId);
  assert.equal(v0[i].windowId, v2[i].windowId);
  assert.deepEqual(v0[i].gestalt.sourceCurve, v1[i].gestalt.sourceCurve);
  assert.deepEqual(v0[i].gestalt.sourceCurve, v2[i].gestalt.sourceCurve);
 }
});

function makePitchedSawDonor(len, sampleRate, baseHz = 150) {
 const out = new Float32Array(len);
 for (let i = 0; i < len; i++) {
  const t = i / sampleRate;
  let v = 0;
  // Rich pitched sawtooth chord (baseHz + fifth) with moving spectral tilt
  for (let h = 1; h <= 10; h++) {
   const f1 = baseHz * h;
   const f2 = baseHz * 1.5 * h;
   if (f1 < sampleRate * 0.42) v += (1 / h) * Math.sin(2 * Math.PI * f1 * t);
   if (f2 < sampleRate * 0.42) v += (0.55 / h) * Math.sin(2 * Math.PI * f2 * t);
  }
  out[i] = v * 0.28;
 }
 return out;
}

test('PassageImplant v3: strongly pitched 150 Hz donor yields unmistakable 440 Hz -> gap -> 660 Hz Carrier melody', async () => {
 const sr = 22050;
 const durSec = 1.0;
 const len = Math.floor(sr * durSec);
 const donor = makePitchedSawDonor(len, sr, 150);

 // Painted Carrier grid: 0..42% = 440 Hz, 42..58% = silent gap, 58..100% = 660 Hz
 const width = 64, height = 128;
 const data = new Float32Array(width * height);
 const paintRow = (x0, x1, hz) => {
  const norm = Math.log(hz / 20) / Math.log(20000 / 20);
  const row = Math.max(1, Math.min(height - 2, Math.round((1 - norm) * height - 0.5)));
  for (let x = x0; x < x1; x++) {
   data[(row - 1) * width + x] = 0.45;
   data[row * width + x] = 0.95;
   data[(row + 1) * width + x] = 0.45;
  }
 };
 paintRow(0, 27, 440);
 paintRow(37, 64, 660);

 const res = await richDSP.render({
  sampleRate: sr,
  durationSec: durSec,
  passageLeft: donor,
  passageRight: donor,
  carrierGrid: { width, height, data },
  params: {
   implant: 0.86, transients: 0.52, rhythm: 0.58, bloom: 0.52,
   focus: 0.56, formantFollow: 0.78, harmonics: 8, mix: 1.0, tailWrap: false
  }
 });

 const seg1 = res.left.subarray(Math.floor(sr * 0.08), Math.floor(sr * 0.36));
 const gap = res.left.subarray(Math.floor(sr * 0.46), Math.floor(sr * 0.54));
 const seg2 = res.left.subarray(Math.floor(sr * 0.64), Math.floor(sr * 0.92));

 const p1_440 = goertzelPower(seg1, sr, 440);
 const p1_660 = goertzelPower(seg1, sr, 660);
 const p1_150 = goertzelPower(seg1, sr, 150);

 const p2_440 = goertzelPower(seg2, sr, 440);
 const p2_660 = goertzelPower(seg2, sr, 660);
 const p2_150 = goertzelPower(seg2, sr, 150);

 assert.ok(p1_440 > p1_150 * 4, `First half 440 Hz Carrier (${p1_440.toExponential(2)}) must dominate 150 Hz donor bleed (${p1_150.toExponential(2)})`);
 assert.ok(p1_440 > p1_660 * 6, `First half must play 440 Hz, not 660 Hz (${p1_440.toExponential(2)} vs ${p1_660.toExponential(2)})`);
 assert.ok(p2_660 > p2_150 * 4, `Second half 660 Hz Carrier (${p2_660.toExponential(2)}) must dominate 150 Hz donor bleed (${p2_150.toExponential(2)})`);
 assert.ok(p2_660 > p2_440 * 6, `Second half must shift cleanly to 660 Hz (${p2_660.toExponential(2)} vs ${p2_440.toExponential(2)})`);

 const rmsOf = (a) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * a[i];
  return Math.sqrt(s / Math.max(1, a.length));
 };
 const activeRms = 0.5 * (rmsOf(seg1) + rmsOf(seg2));
 const gapRms = rmsOf(gap);
 assert.ok(gapRms < activeRms * 0.35, `Silent Carrier gap (${gapRms.toFixed(4)}) must drop cleanly below active melody (${activeRms.toFixed(4)})`);
});

test('PassageImplant v3: dark vs bright living passage genuinely shapes Carrier harmonic formants', async () => {
 const sr = 22050;
 const len = Math.floor(sr * 0.6);
 const darkDonor = new Float32Array(len);
 const brightDonor = new Float32Array(len);
 for (let i = 0; i < len; i++) {
  const t = i / sr;
  darkDonor[i] = 0.42 * Math.sin(2 * Math.PI * 220 * t) + 0.28 * Math.sin(2 * Math.PI * 360 * t);
  brightDonor[i] = 0.32 * Math.sin(2 * Math.PI * 1900 * t) + 0.32 * Math.sin(2 * Math.PI * 2600 * t) + 0.25 * Math.sin(2 * Math.PI * 3300 * t);
 }
 const carrierGrid = makeCarrierGridAtHz(440, 24, 128, 0.92);
 const common = {
  implant: 0.92, transients: 0.0, rhythm: 0.85, bloom: 0.72,
  focus: 0.65, formantFollow: 0.92, harmonics: 8, mix: 1.0, tailWrap: false
 };

 const resDark = await richDSP.render({
  sampleRate: sr, durationSec: 0.6, passageLeft: darkDonor, passageRight: darkDonor, carrierGrid, params: common
 });
 const resBright = await richDSP.render({
  sampleRate: sr, durationSec: 0.6, passageLeft: brightDonor, passageRight: brightDonor, carrierGrid, params: common
 });

 const midDark = resDark.left.subarray(Math.floor(sr * 0.1), Math.floor(sr * 0.5));
 const midBright = resBright.left.subarray(Math.floor(sr * 0.1), Math.floor(sr * 0.5));

 const upperRatio = (seg) => {
  const f1 = goertzelPower(seg, sr, 440);
  const hi = goertzelPower(seg, sr, 1760) + goertzelPower(seg, sr, 2200) + goertzelPower(seg, sr, 2640) + goertzelPower(seg, sr, 3080);
  return hi / Math.max(1e-12, f1);
 };
 const rDark = upperRatio(midDark);
 const rBright = upperRatio(midBright);
 assert.ok(rBright > rDark * 2.5, `Bright donor must excite >=2.5x stronger upper Carrier harmonics than dark donor (bright=${rBright.toFixed(3)}, dark=${rDark.toFixed(3)})`);
});

test('PassageImplant v3: continuous-phase stereo synthesis stays smooth and crackle-free across STFT hops', async () => {
 const sr = 22050;
 const len = Math.floor(sr * 0.8);
 const donor = makePitchedSawDonor(len, sr, 180);
 const carrierGrid = makeCarrierGridAtHz(440, 32, 128, 0.9);

 const res = await richDSP.render({
  sampleRate: sr, durationSec: 0.8, passageLeft: donor, passageRight: donor, carrierGrid,
  params: { implant: 0.88, transients: 0.3, rhythm: 0.5, bloom: 0.45, focus: 0.55, formantFollow: 0.75, harmonics: 6, mix: 1.0 }
 });

 assert.ok(res.report.peak <= 0.96 && res.report.peak > 0.08);
 // Measure waveform smoothness (crest of 2nd-order difference in steady interior; random-phase STFT crackle spikes sharply)
 const seg = res.left.subarray(Math.floor(sr * 0.12), Math.floor(sr * 0.68));
 let d2Sq = 0, d2Max = 0;
 for (let i = 1; i < seg.length - 1; i++) {
  assert.ok(Number.isFinite(seg[i]));
  const d2 = Math.abs(seg[i + 1] - 2 * seg[i] + seg[i - 1]);
  d2Sq += d2 * d2;
  if (d2 > d2Max) d2Max = d2;
 }
 const d2Rms = Math.sqrt(d2Sq / Math.max(1, seg.length - 2));
 const d2Crest = d2Max / Math.max(1e-6, d2Rms);
 assert.ok(d2Crest < 6.5, `Detected crackling impulse spikes across STFT hops (2nd-diff crest=${d2Crest.toFixed(2)})`);
});



test('Spectral transfer moves alternating donor partials onto a new fundamental, with no dry layer or idle voice', async () => {
 const sr=24000;
 const passage=Float32Array.from({length:sr*2},(_,i)=>{
  const t=i/sr;
  if(t>0.8 && t<1.2)return 0;
  const phase=2*Math.PI*180*t;
  return 0.3*Math.sin(phase)+0.26*Math.sin((t<1?2:3)*phase);
 });
 const {left,right}=await richDSP.render({
  sampleRate:sr,durationSec:1,passageLeft:passage,passageRight:new Float32Array(passage.length),
  melodicColumns:[[{hz:400,energy:1}]],
  params:{flow:'sync',mix:1,implant:0.9,transients:1,bloom:0.9,harmonics:6,formantFollow:0.95,tailWrap:false}
 });
 const early=left.subarray(sr*0.1,sr*0.3),late=left.subarray(sr*0.7,sr*0.9);
 const power=(buf,hz)=>goertzelPower(buf,sr,hz);
 assert.ok(power(early,800)>power(early,1200)*20);
 assert.ok(power(late,1200)>power(late,800)*20);
 for(const buf of [early,late])assert.ok(power(buf,400)>power(buf,180)*1000);
 assert.ok(right.every(v=>v===0));
 assert.ok(left.subarray(sr*0.48,sr*0.52).every(v=>Math.abs(v)<1e-6));
});
