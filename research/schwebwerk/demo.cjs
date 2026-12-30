#!/usr/bin/env node
'use strict';
// One WAV with all example phrases, rendered by the same host that runs in the browser.
const fs = require('node:fs'), path = require('node:path');
const { load } = require('./node.cjs');
const { Host } = load('host.ts'), { SCENES, SPECTRA } = load('scenes.ts'), { DEFAULTS, bell } = load('engine.ts');
const sr = 44100, parts = [], marks = []; let total = 0;
for (const s of SCENES) {
  const h = new Host(sr, () => {}), sec = s.length > 20 ? 24 : s.length, n = Math.round(sec * sr);
  h.receive({ do: 'set', params: { ...DEFAULTS, ...s.params, spectrum: SPECTRA[s.spectrum] } });
  if (s.bell) h.receive({ do: 'outside', audio: bell(sr).audio });
  h.receive({ do: 'score', events: s.events, length: s.length });
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i + 128 <= n; i += 128) h.render(L.subarray(i, i + 128), R.subarray(i, i + 128));
  for (let i = 0; i < sr * 0.4; i++) { const g = i / (sr * 0.4); L[n - 1 - i] *= g; R[n - 1 - i] *= g; }
  let peak = 0, jump = 0; for (let i = 1; i < n; i++) { peak = Math.max(peak, Math.abs(L[i])); jump = Math.max(jump, Math.abs(L[i] - L[i - 1])); }
  marks.push({ at: +(total / sr).toFixed(1), name: s.name, peak: +peak.toFixed(2), largest_sample_step: +jump.toFixed(3) });
  parts.push([L, R]); total += n + sr * 0.6;
}
const pcm = Buffer.alloc(44 + total * 4); pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + total * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(sr, 24); pcm.writeUInt32LE(sr * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(total * 4, 40);
let o = 0; for (const [L, R] of parts) { for (let i = 0; i < L.length; i++) { pcm.writeInt16LE(Math.round(L[i] * 32000), 44 + (o + i) * 4); pcm.writeInt16LE(Math.round(R[i] * 32000), 46 + (o + i) * 4); } o += L.length + sr * 0.6; }
fs.mkdirSync(path.join(__dirname, 'build'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'build/Schwebwerk-examples.wav'), pcm);
console.table(marks);
