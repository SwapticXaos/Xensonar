'use strict';
// Third stage: one verdict per historical file. Combines symbols.cjs with two
// independent traces: was the file reachable from main.tsx, and do its longer
// strings and property names still occur anywhere in the current source?
// Verdicts read by hand come from review.tsv.
// Usage: node files.cjs [current root] [prefix used for symbols.cjs]
const fs = require('node:fs'), path = require('node:path'), es = require('esbuild');
const NOW = process.argv[2] || 'now', IN = process.argv[3] || 'symbols';
const rows = JSON.parse(fs.readFileSync(IN + '.json')), F = JSON.parse(fs.readFileSync('F.json'));
const all = fs.readdirSync('hist/src', { recursive: true }).map(f => 'src/' + f).filter(f => /\.tsx?$/.test(f)), known = new Set(all);
const code = {};
for (const f of all) code[f] = es.transformSync(fs.readFileSync('hist/' + f, 'utf8'), { loader: f.endsWith('x') ? 'tsx' : 'ts', jsx: 'automatic' }).code;
const seen = new Set(), queue = ['src/main.tsx'];
while (queue.length) {
  const f = queue.pop(); if (seen.has(f)) continue; seen.add(f);
  for (const m of code[f].matchAll(/(?:from\s*|import\s*\(\s*|import\s+|new URL\(\s*)["'`]([^"'`?]+)/g)) {
    const b = m[1].startsWith('@/') ? 'src/' + m[1].slice(2) : m[1][0] === '.' ? path.posix.join(path.posix.dirname(f), m[1]) : null;
    const hit = b && ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map(x => b.replace(/\.js$/, '') + x).find(x => known.has(x));
    if (hit) queue.push(hit);
  }
}
const words = t => new Set(t.match(/[A-Za-z][\w-]{8,}/g) || []), vocab = new Set();
for (const dir of ['src', 'public']) if (fs.existsSync(NOW + '/' + dir)) for (const f of fs.readdirSync(NOW + '/' + dir, { recursive: true }))
  if (/\.(js|ts|json|html|cjs|mjs)$/.test(f)) for (const w of words(fs.readFileSync(`${NOW}/${dir}/${f}`, 'utf8'))) vocab.add(w);
function trace(f) {
  const own = new Set();
  for (const m of code[f].matchAll(/\.([A-Za-z_]\w{8,})|"((?:[^"\\\n]|\\.){9,})"|([A-Za-z_]\w{8,})\s*:/g)) for (const w of words(m[1] || m[2] || m[3])) own.add(w);
  return own.size < 5 ? null : [...own].filter(w => vocab.has(w)).length / own.size;
}
const by = new Map(F.map(f => [f, []])); for (const r of rows) by.get(r.file)?.push(r);
const sure = r => r.status === 'changed' && (r.near >= .7 || r.near >= 1.5 * r.next);
// Findings read by hand. They only settle files this script leaves open.
const review = new Map(!fs.existsSync('review.tsv') ? [] : fs.readFileSync('review.tsv', 'utf8').trim().split('\n').slice(1).map(l => l.split('\t')).map(r => [r[1], r]));
const out = [], tally = {};
for (const f of F) {
  const l = by.get(f), big = l.filter(r => r.size >= 25), n = p => big.filter(p).length, w = p => big.filter(p).reduce((a, r) => a + r.size, 0);
  const total = w(() => true) || 1, closed = w(r => r.status === 'closed') / total, same = closed + w(r => r.status === 'exact') / total,
    evolved = w(r => /text|values/.test(r.status) || sure(r)) / total, t = trace(f);
  let verdict = !l.length ? 'Typen' : !big.length ? 'Klein' : closed >= .95 ? 'Gleich' : same >= .95 ? 'Gleich bis auf Abhängigkeiten' : same + evolved >= .5 ? 'Weiterentwickelt' : same + evolved > 0 ? 'Teilweise'
    : !seen.has(f) ? 'Nicht angeschlossen' : t !== null && t < .5 ? 'Ohne Gegenstück' : 'Prüfen';
  const read = verdict === 'Prüfen' && review.get(f); if (read) verdict = read[0];
  tally[verdict] = (tally[verdict] || 0) + 1;
  const best = big.filter(r => r.at && (r.status !== 'none')).sort((a, b) => b.size - a.size)[0];
  out.push([verdict, f, seen.has(f) ? 'ja' : 'nein', t === null ? '' : t.toFixed(2), big.length, n(r => r.status === 'closed'), n(r => r.status === 'exact'), n(r => r.status === 'text'),
    n(r => r.status === 'values'), n(sure), n(r => r.status === 'none' || r.status === 'changed' && !sure(r)), read ? read[2] : best ? `${best.symbol} → ${best.now}` : '', read ? read[3] : best?.at || '', read ? read[4] : '']);
}
const label = { closed: 'Gleich', exact: 'Eigener Code gleich', text: 'Text geändert', values: 'Werte geändert', changed: 'Code geändert' };
const order = ['Gleich', 'Gleich bis auf Abhängigkeiten', 'Weiterentwickelt', 'Teilweise', 'Ersetzt', 'Prüfen', 'Dokumentiert entfernt', 'Ohne Gegenstück', 'Nicht im Bündel', 'Nicht angeschlossen', 'Klein', 'Typen'];
out.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]) || (a[1] < b[1] ? -1 : 1));
const tsv = (head, list) => [head, ...list].map(r => r.map(x => String(x).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n') + '\n';
fs.writeFileSync('files.tsv', tsv(['Urteil', 'R20 P2', 'Angeschlossen', 'Wortspur', 'Symbole ab 25 Knoten', 'Gleich', 'Eigener Code gleich', 'Text', 'Werte', 'Code geändert', 'Offen', 'Größtes Symbol', 'Ziel', 'Von Hand geprüft'], out));
const hits = rows.filter(r => r.open841 && r.size >= 25 && (/closed|exact|text|values/.test(r.status) || sure(r)));
hits.sort((a, b) => Object.keys(label).indexOf(a.status) - Object.keys(label).indexOf(b.status) || (a.file + a.symbol < b.file + b.symbol ? -1 : 1));
fs.writeFileSync('symbols.tsv', tsv(['Befund', 'R20 P2', 'Symbol', 'Heute', 'Ziel', 'Gleichwertige Ziele', 'Knoten', 'Ähnlichkeit', 'Zweitbester', 'Abweichung'], hits.map(r => [label[r.status], r.file, r.symbol, r.now, r.at, r.same || '', r.size,
  r.status === 'changed' ? r.near : '', r.status === 'changed' ? r.next : '', (r.status === 'exact' ? r.open.join(', ') : r.diff.map(([a, b]) => `${a} → ${b}`).join(' | ')).slice(0, 300)])));
console.log('files', out.length, tally, '| symbols', hits.length);
