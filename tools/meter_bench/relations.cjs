'use strict';
// Can a cue tell a return from a different part? Sections come from the annotation,
// so boundary errors do not interfere. Measures cues, not the final form.
//   node tools/meter_bench/relations.cjs [--pairs] [audio-dir annotations.json [--split=dev|blind]]
// AUC: chance that a true return is closer than a different part (1 = perfect, 0.5 = guessing).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { CASES, RUNS, render } = require('./stress.cjs');
const SR = 44100;
const CUES = ['today', 'direct', 'harmony', 'timbre', 'rhythm'];

function pairsOf(source, samples, sections, durationSec) {
  const { S, structure, relations } = require('../../tests/helpers/song_analysis.cjs');
  const { debug, grid } = S.analyze({ ...S.decimate(samples, SR), debug: true });
  if (!debug) return [];
  const { bars, vectors, onsets, coefficients, dm } = debug,
    n = bars.length;
  // The decision function in use, on the same bars.
  const raw = new Float64Array(n * n);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      let sum = 0;
      for (let d = 0; d < vectors[i].length; d++) sum += (vectors[i][d] - vectors[j][d]) ** 2;
      raw[i * n + j] = Math.sqrt(sum / vectors[i].length);
    }
  const { distance } = structure.segment(raw, Float64Array.from(dm), n, grid.barSec, 2);
  const spans = [],
    kept = [];
  for (const [k, s] of sections.entries()) {
    const end = sections[k + 1]?.startSec ?? durationSec;
    const inside = bars.flatMap(([a, b], i) => ((a + b) / 2 > s.startSec && (a + b) / 2 < end ? [i] : []));
    if (inside.length < 2) continue;
    spans.push({ a: inside[0], b: inside.at(-1) + 1 });
    kept.push(s);
  }
  return relations.relate(vectors, onsets, coefficients, spans).map((r) => {
    const p = kept[r.from],
      q = kept[r.to];
    return {
      source,
      pair: p.label + (r.from + 1) + '-' + q.label + (r.to + 1),
      same: p.label === q.label,
      expected: (q.shift ?? 0) - (p.shift ?? 0),
      transpose: r.harmony?.transpose ?? null,
      lag: r.harmony?.lag ?? null,
      today: distance(spans[r.from], spans[r.to]),
      direct: r.harmony?.direct ?? null,
      harmony: r.harmony?.distance ?? null,
      runnerUp: r.harmony?.runnerUp ?? null,
      timbre: r.timbre,
      rhythm: r.rhythm,
    };
  });
}

function auc(rows, cue) {
  const values = (same) => rows.filter((r) => r.same === same && r[cue] !== null).map((r) => r[cue]);
  const near = values(true),
    far = values(false);
  if (!near.length || !far.length) return null;
  let wins = 0;
  for (const x of near) for (const y of far) wins += x < y ? 1 : x === y ? 0.5 : 0;
  return wins / near.length / far.length;
}
function report(name, rows) {
  const same = rows.filter((r) => r.same);
  const cell = (cue) => (cue + ' ' + (auc(rows, cue)?.toFixed(2) ?? '-')).padEnd(13);
  const hit = same.filter((r) => r.transpose === r.expected).length;
  console.log(name.padEnd(21) + CUES.map(cell).join('') + 'transpose ' + hit + '/' + same.length);
}

function jobs(dir, file, split) {
  if (!dir)
    return Object.keys(CASES).flatMap((name) => RUNS.map((run) => ({ source: name, run })));
  return JSON.parse(fs.readFileSync(file, 'utf8'))
    .filter((t) => !split || t.split === split)
    .map((t) => ({ source: t.name, dir, truth: t }));
}
function measure(job) {
  if (job.run) {
    const { samples, sections, durationSec } = render(CASES[job.source], job.run);
    return pairsOf(job.source, samples, sections, durationSec);
  }
  const t = job.truth,
    file = [t.name, t.name + '.wav'].map((n) => path.join(job.dir, n)).find((p) => fs.existsSync(p));
  if (!file) throw Error('No audio for ' + t.name);
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'],
    { maxBuffer: 1 << 30 },
  );
  const samples = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4),
    last = t.sections.at(-1);
  const sections = t.segSec ? t.sections.map((s) => ({ ...s, startSec: s.startSeg * t.segSec })) : t.sections;
  const end = t.segSec ? (last.startSeg + last.bars * last.S) * t.segSec : samples.length / SR;
  return pairsOf(t.name, samples, sections, Math.min(end, samples.length / SR));
}

async function main() {
  const args = process.argv.slice(2),
    flag = (name) => args.find((a) => a.startsWith('--' + name + '='))?.split('=')[1];
  const [dir, file] = args.filter((a) => !a.startsWith('--'));
  if (dir && !file) throw Error('An audio folder needs an annotation file');
  const all = jobs(dir, file, flag('split')),
    shard = flag('shard');
  if (shard) {
    const [index, count] = shard.split('/').map(Number);
    process.stdout.write(JSON.stringify(all.filter((_, i) => i % count === index).flatMap(measure)));
    return;
  }
  const count = Math.max(1, Math.min(4, os.availableParallelism(), all.length));
  const run = (index) =>
    new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [__filename, ...args, `--shard=${index}/${count}`], {
        stdio: ['ignore', 'pipe', 'inherit'],
      });
      let text = '';
      child.stdout.on('data', (d) => (text += d));
      child.on('error', reject);
      child.on('close', (code) => (code ? reject(Error('shard failed')) : resolve(JSON.parse(text))));
    });
  const rows = (await Promise.all(Array.from({ length: count }, (_, i) => run(i)))).flat();
  if (args.includes('--pairs')) for (const r of rows) console.log(JSON.stringify(r));
  for (const source of new Set(all.map((j) => j.source))) {
    const own = rows.filter((r) => r.source === source);
    if (own.length) report(source, own);
    else console.log(source.padEnd(21) + 'no bar grid found');
  }
  report('ALL', rows);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
