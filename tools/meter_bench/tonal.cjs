// Local, full-mix tonal diagnostics. No audio or timeline is written.
const { execFileSync } = require('node:child_process');
const { resolve } = require('node:path');
const { S } = require('../../tests/helpers/song_analysis.cjs');
const [file, ...queries] = process.argv.slice(2);
if (!file) throw Error('Usage: node tools/meter_bench/tonal.cjs FILE [startSec:endSec ...]');
const path = resolve(file);
const sr = Number(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'a:0',
    '-show_entries',
    'stream=sample_rate',
    '-of',
    'default=nw=1:nk=1',
    path,
  ]),
);
const raw = execFileSync(
  'ffmpeg',
  ['-v', 'error', '-i', path, '-map', '0:a:0', '-ac', '1', '-ar', String(sr), '-f', 'f32le', 'pipe:1'],
  { maxBuffer: 512 * 1024 * 1024 },
);
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
const duration = pcm.length / sr;
const d = S.decimate(pcm, sr);
const timeline = S.keyTimeline(d.samples, d.sampleRate);
function report(start, end) {
  console.log(JSON.stringify({ sr, start, end, key: S.keyOfRange(timeline, start, end) }));
}
report(0, duration);
for (const query of queries) {
  const [a, b] = query.split(':').map(Number);
  if (!/^\d+(\.\d+)?:\d+(\.\d+)?$/.test(query) || !(a < b && a < duration))
    throw Error('Invalid range ' + query);
  report(a, Math.min(b, duration));
}
