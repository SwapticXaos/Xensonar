'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const rig = require('./helpers/gestalt_rig.cjs');

const flute = path.join(__dirname, 'fixtures/gestalt/donor_flute_air.json.gz');
const gestalt = rig.engine();

// Identical notes separated by rests. Both voices should read the same donor
// articulation, even though the carrier planner stores runs in voice order.
function score(phrasePath, frequencies = [300, 450]) {
  const job = rig.load(flute);
  job.sampleRate = 48000;
  job.plan.bands = frequencies.map((hz, voice) => ({
    trackId: voice,
    gainCurve: Float32Array.from({length: 201}, (_, i) => i % 50 < 35 && i < 200 ? .65 : 0),
    centerRatioCurve: new Float32Array(201).fill(hz / job.plan.rootReferenceHz),
    supportSigmaCurve: new Float32Array(201).fill(.01)
  }));
  Object.assign(job.config.params, {
    gestaltMode: 'phrase', gestaltMotion: 1, phrasePath,
    phrasePulse: 1, phraseAttack: 1, phraseBend: 0
  });
  return job;
}

function plan(job) {
  return gestalt.plan(job.plan, job.model, job.sampleRate, job.durationSec, job.config);
}

function checkChords(runs) {
  const first = runs.filter(r => r.voice === 0);
  const second = runs.filter(r => r.voice === 1);
  assert.equal(first.length, 4);
  assert.equal(second.length, 4);
  for (const run of first) {
    const chord = second.find(other => other.startSample === run.startSample);
    assert.ok(chord);
    assert.equal(run.windowId, chord.windowId);
    assert.deepEqual(run.gestalt.sourceCurve, chord.gestalt.sourceCurve);
  }
  return first;
}

test('Rich Transfer follows donor time across repeated chord attacks and respects the source marking', async () => {
  const job = score('flow');
  job.config.regions = [{role: 'include', start: .1, end: .9}];
  const samples = job.model.samples;
  const before = samples.slice();
  const audio = await rig.render(job, gestalt);
  assert.equal(audio.length, job.sampleRate * job.durationSec);
  assert.ok(audio.every(Number.isFinite));
  const first = checkChords(audio.donorMaterialPlan.runs);
  let previous = -1;
  for (const run of first) {
    const curve = run.gestalt.sourceCurve;
    assert.ok(curve[0] > previous);
    previous = curve.at(-1);
    assert.ok(curve.every(x => x >= .1 * samples.length && x < .9 * samples.length));
    assert.ok(audio.subarray(run.startSample, run.endSample).some(x => Math.abs(x) > 1e-4));
  }
  for (let i = 0; i < first.length; i++) {
    const stop = first[i + 1]?.startSample ?? audio.length;
    assert.ok(audio.subarray(first[i].endSample, stop).every(x => x === 0), 'carrier rests must stay silent');
  }
  assert.deepEqual(samples, before);
});

// Four identical fundamentals with alternating even-harmonic colour. A fixed
// source snapshot or a plain donor overlay cannot pass both projections.
function pulseTrain(phrasePath) {
  const job = score(phrasePath);
  const {model} = job;
  const sr = model.sampleRate;
  const attacks = [0, .52, 1.03, 1.51];
  model.atlas.attacks = attacks.map(t => ({
    start: Math.round(t * sr), end: Math.round((t + .04) * sr), confidence: 1
  }));
  for (let i = 0; i < model.samples.length; i++) {
    const t = i / sr;
    const event = attacks.findLastIndex(at => at <= t);
    const age = t - attacks[event];
    const phase = 2 * Math.PI * 200 * t;
    const envelope = Math.min(1, age / .005) * Math.max(0, Math.min(1, (.45 - age) / .05));
    model.samples[i] = envelope * (.25 * Math.sin(phase) + (event % 2 ? .18 * Math.sin(phase * 2) : 0));
  }
  model.atlas.nodes = model.atlas.nodes.map(({id, center, timeSec}) => ({
    id, center, timeSec, f0Hz: 200, pitchConfidence: 1, level: .6, rms: .18, aperiodicity: 0
  }));
  return job;
}

test('Rich Transfer reverses event order while keeping each donor attack forward', () => {
  for (const mode of ['lock', 'reply']) {
    const job = pulseTrain(mode);
    const runs = checkChords(plan(job).runs);
    const curves = runs.map(run => run.gestalt.sourceCurve);
    for (let i = 0; i < curves.length; i++) {
      const curve = curves[i];
      assert.ok(curve.at(-1) > curve[0]);
      const event = mode === 'reply' ? 3 - i : i;
      const offset = Math.abs(curve[0] - job.model.atlas.attacks[event].start);
      assert.ok(offset < .09 * job.model.sampleRate, mode + ' mapped the wrong donor onset');
    }
  }
});

function amplitude(pcm, start, hz, sr) {
  const count = Math.round(.2 * sr);
  let x = 0, y = 0;
  for (let i = 0; i < count; i++) {
    const phase = 2 * Math.PI * hz * i / sr;
    const v = pcm[start + i] * Math.sin(Math.PI * i / count) ** 2;
    x += v * Math.cos(phase);
    y += v * Math.sin(phase);
  }
  return 4 * Math.hypot(x, y) / count;
}

test('Rich Transfer renders the carrier chord with changing donor harmonics', async () => {
  const job = pulseTrain('flow');
  const pcm = await rig.render(job, gestalt);
  for (let event = 0; event < 4; event++) {
    const at = Math.round((event * .5 + .09) * job.sampleRate);
    const tone = hz => amplitude(pcm, at, hz, job.sampleRate);
    for (const hz of [300, 450]) {
      const fundamental = tone(hz);
      assert.ok(fundamental > .005 && fundamental > 3 * tone(200), 'carrier pitch should lead at ' + hz);
      const ratio = tone(hz * 2) / fundamental;
      assert.ok(event % 2 ? ratio > .05 : ratio < .04, 'unexpected colour on event ' + event + ': ' + ratio);
    }
  }
});

test('Rich Transfer honours score reattacks inside a legato band and never reads an excluded gap', async () => {
  const job = pulseTrain('lock');
  job.plan.bands = [job.plan.bands[0]];
  job.plan.bands[0].gainCurve.fill(.65);
  job.plan.phraseEntries = [0, .18, .56, .8];
  const material = plan(job);
  assert.equal(material.runs.length, 1, 'legato carrier must stay connected');
  const expected = job.plan.phraseEntries.map(t => Math.round(t * job.sampleRate * job.durationSec));
  assert.deepEqual(material.structuralPlan.events.map(event => event.sample), expected);

  job.config.regions = [{role: 'exclude', start: .3, end: .45}];
  const first = await rig.render(job, gestalt);
  const samples = job.model.samples;
  samples.fill(.98, Math.ceil(samples.length * .3), Math.floor(samples.length * .45));
  const second = await rig.render(job, gestalt);
  assert.ok(first.every((v, i) => v === second[i]), 'excluded donor samples leaked into the result');
});
