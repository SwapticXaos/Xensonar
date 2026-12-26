'use strict';
// Form recovery under controlled changes. The truth is known by construction and
// only PCM enters the analyzer. No external files or audio tools are needed.
//   node tools/meter_bench/stress.cjs [--json] [audio-dir annotations.json]
// With a folder, bench.cjs scores those recordings afterwards.
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { song, SR } = require('../../tests/helpers/meter_synth.cjs');
const { scoreForm } = require('./form_score.cjs');

const RUNS = [1, 2, 3];
const VOICES = {
  A: { root: 55, chord: [1, 1.25, 1.5], chordHz: 220, hats: true, lead: 440 },
  B: { root: 73.4, chord: [1, 1.2, 1.5, 1.8], chordHz: 293.7, hats: false, lead: 660 },
  C: { root: 41.2, chord: [1, 1.335], chordHz: 164.8, hats: true, lead: 0 },
};
const FORM = 'ABABCB';
// Semitones per bar, repeated.
const CYCLES = { A: [0, -4, 3, -2], B: [0, 5, -2, 3], C: [0, 2, 3, 5] };
const keep = (v) => v;
const transpose = (v, semitones) => {
  const f = 2 ** (semitones / 12);
  return { ...v, root: v.root * f, chordHz: v.chordHz * f, lead: v.lead * f };
};
// The second A and B return in a different arrangement.
const second = (change) => (v, i) => (i === 2 || i === 3 ? { ...v, ...change(v) } : v);
const CASES = {
  base: [FORM],
  five_four: [FORM, keep, { S: 5, bpm: () => 150 }],
  noise: [FORM, keep, { noise: 0.03 }],
  tempo_drift: [FORM, keep, { bpm: (i) => 120 * (1 + 0.006 * i) }],
  tempo_change_C: [FORM, keep, { bpm: (i) => (i === 4 ? 96 : 120) }],
  quiet_return: [FORM, keep, { gain: (i) => (i === 2 ? 0.25 : 1) }],
  same_harmony: [FORM, (v, i) => (FORM[i] === 'B' ? { ...VOICES.A, hats: false, lead: 660 } : v)],
  long_ABAC: ['ABAC', keep, { bars: 16 }],
  last_plus_1: [FORM, (v, i) => (i === 5 ? transpose(v, 1) : v), { shift: 1 }],
  last_plus_2: [FORM, (v, i) => (i === 5 ? transpose(v, 2) : v), { shift: 2 }],
  other_drums: [FORM, second((v) => ({ hats: !v.hats }))],
  no_lead: [FORM, second(() => ({ lead: 0 }))],
  other_drums_no_lead: [FORM, second((v) => ({ hats: !v.hats, lead: 0 }))],
  // The cases above hold one chord per part. Here every part has a chord cycle.
  moving_plus_1: [FORM, (v, i) => (i === 5 ? transpose(v, 1) : v), { shift: 1, cycle: true }],
  moving_plus_2: [FORM, (v, i) => (i === 5 ? transpose(v, 2) : v), { shift: 2, cycle: true }],
  short_ABACABA: ['ABACABA', keep, { bars: 4 }],
};

function render([form, change = keep, o = {}], run) {
  const chunks = [],
    sections = [];
  let length = 0;
  for (const [i, label] of [...form].entries()) {
    const { samples } = song({
      bpm: o.bpm?.(i) ?? 120,
      S: o.S ?? 4,
      sections: o.cycle
        ? Array.from({ length: 8 }, (_, bar) => ({
            bars: 1,
            ...transpose(change(VOICES[label], i), CYCLES[label][bar % 4]),
            seed: run * 1000 + i * 10 + bar,
          }))
        : [{ bars: o.bars ?? 8, ...change(VOICES[label], i), seed: run * 100 + i }],
    });
    const gain = o.gain?.(i) ?? 1;
    sections.push({ label, startSec: length / SR, shift: i === 5 ? (o.shift ?? 0) : 0 });
    chunks.push(samples.map((x) => x * gain));
    length += samples.length;
  }
  const samples = new Float32Array(length);
  let at = 0;
  for (const chunk of chunks) {
    samples.set(chunk, at);
    at += chunk.length;
  }
  if (o.noise) {
    let z = run * 7919 + 1;
    for (let i = 0; i < length; i++) {
      z = (z * 1103515245 + 12345) & 0x7fffffff;
      samples[i] += o.noise * (z / 0x3fffffff - 1);
    }
  }
  return { samples, sections, durationSec: length / SR };
}

function measure(name, run) {
  const { S } = require('../../tests/helpers/song_analysis.cjs');
  const { samples, sections, durationSec } = render(CASES[name], run);
  const result = S.snap(S.analyze(S.decimate(samples, SR)), { monoSamples: samples, sampleRate: SR });
  const score = scoreForm(sections, result.parts, 0.5, durationSec);
  return {
    name,
    run,
    found: result.parts.map((p) => p.label + (p.subParts ? '(' + p.subParts.length + ')' : '')).join(''),
    sameForm: score.sameForm,
    mainF1: score.main.f1,
    pairF1: score.pairs.f1,
    // Cuts beyond the reference, whether shown as parts or inside parts.
    extraCuts: score.detailed.detected - score.detailed.matches,
  };
}

const jobs = Object.keys(CASES).flatMap((name) => RUNS.map((run) => [name, run]));
function shard(index, count) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [__filename, '--shard', index, count], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.on('error', reject);
    child.on('close', (code) =>
      code ? reject(Error('shard ' + index + ' exited with ' + code)) : resolve(JSON.parse(text)),
    );
  });
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--shard') {
    const [index, count] = args.slice(1).map(Number);
    const own = jobs.filter((_, i) => i % count === index);
    process.stdout.write(JSON.stringify(own.map(([name, run]) => measure(name, run))));
    return;
  }
  const files = args.filter((a) => !a.startsWith('--'));
  const count = Math.max(1, Math.min(4, os.availableParallelism()));
  const rows = (await Promise.all(Array.from({ length: count }, (_, i) => shard(i, count)))).flat();
  const mean = (list, key) => list.reduce((sum, r) => sum + r[key], 0) / list.length;
  const summary = (list) => ({
    form: list.filter((r) => r.sameForm).length + '/' + list.length,
    mainF1: +mean(list, 'mainF1').toFixed(3),
    pairF1: +mean(list, 'pairF1').toFixed(3),
    runsWithExtraCuts: list.filter((r) => r.extraCuts > 0).length,
  });
  const cases = Object.keys(CASES).map((name) => {
    const list = rows.filter((r) => r.name === name).sort((a, b) => a.run - b.run);
    return { name, truth: CASES[name][0], ...summary(list), found: list.map((r) => r.found) };
  });
  if (args.includes('--json')) console.log(JSON.stringify({ cases, total: summary(rows) }));
  else {
    for (const c of cases)
      console.log(
        c.name.padEnd(21) +
          c.form.padEnd(5) +
          ('main ' + c.mainF1.toFixed(2)).padEnd(11) +
          ('pairs ' + c.pairF1.toFixed(2)).padEnd(12) +
          ('extra ' + c.runsWithExtraCuts).padEnd(9) +
          c.truth +
          ' -> ' +
          c.found.join(' '),
      );
    console.log(JSON.stringify(summary(rows)));
  }
  if (files.length) {
    const extra = args.filter((a) => a.startsWith('--split='));
    const bench = spawnSync(process.execPath, [path.join(__dirname, 'bench.cjs'), ...files, ...extra], {
      stdio: 'inherit',
    });
    process.exitCode = bench.status ?? 1;
  }
}
module.exports = { CASES, RUNS, render };
if (require.main === module)
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
