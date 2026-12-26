'use strict';
// Fourth stage: resolve what symbols.cjs left open. The old bundler wrote modules in
// import order, so the matched neighbours of a file tell where its code has to be.
// Usage: node open.cjs [current root] [output prefix]   (needs bodies.json)
const fs = require('node:fs');
const { hist, nowBig, weight, rows, F, manifest, NOW, moduleOf } = require('./symbols.cjs');
const kept = JSON.parse(fs.readFileSync('bodies.json')).core;
const inBundle = (f, s) => (kept[f] || []).some(n => n === s || n.replace(/\d+$/, '') === s);

// Execution order: static imports first, dynamic targets afterwards.
const order = [], seen = new Set(), later = [];
function visit(f) {
  if (!f || seen.has(f)) return; seen.add(f);
  for (const n of hist.get(f).ast.body) if (/^(Import|Export(Named|All))Declaration$/.test(n.type) && n.source) visit(moduleOf(f, n.source.value));
  (function walk(n) { if (n.type === 'ImportExpression' && n.source.value) later.push(moduleOf(f, n.source.value));
    for (const k in n) if (k !== 'bind' && k !== 'loc' && n[k] && typeof n[k] === 'object') (Array.isArray(n[k]) ? n[k] : [n[k]]).forEach(c => c && c.type && walk(c)); })(hist.get(f).ast);
  order.push(f);
}
visit('src/main.tsx'); while (later.length) visit(later.shift());

const base = {}; let total = 0;
for (const s of manifest.sources) for (const f of s.files) if (f.endsWith('.js')) { base[f] = total; total += fs.readFileSync(`${NOW}/${f}`, 'utf8').split('\n').length; }
const at = b => b.file in base ? base[b.file] + b.line : null;
const linear = nowBig.filter(b => at(b) !== null).sort((a, b) => at(a) - at(b)), lines = linear.map(at);
const spot = s => { const [f, l] = (s || '').split(':'); return f in base ? base[f] + +l : null; };
const anchors = new Map();
for (const r of rows) if (r.size >= 25 && (/closed|exact|text/.test(r.status) && r.same === 1 || r.status === 'changed' && r.near >= .7 && r.near > 1.5 * r.next)) {
  const p = spot(r.at); if (p !== null) anchors.has(r.file) ? anchors.get(r.file).push(p) : anchors.set(r.file, [p]);
}
const median = a => [...a].sort((x, y) => x - y)[a.length >> 1];
function window(f) {
  const i = order.indexOf(f); if (i < 0) return null;
  const side = d => { const o = []; for (let j = i + d; order[j] && o.length < 5; j += d) if (anchors.has(order[j])) o.push(median(anchors.get(order[j]))); return o; };
  const a = side(-1), b = side(1); if (a.length < 3 || b.length < 3) return null;
  const x = median(a), y = median(b); return [Math.min(x, y) - 400, Math.max(x, y) + 400];
}
const first = v => { let a = 0, b = lines.length; while (a < b) { const m = a + b >> 1; lines[m] < v ? a = m + 1 : b = m; } return a; };
const cache = new Map();
function pool([lo, hi]) {
  const key = lo + ':' + hi; if (cache.has(key)) return cache.get(key);
  const list = linear.slice(first(lo), first(hi)), all = new Set(); for (const b of list) for (const g of b.canon.grams) all.add(g);
  const v = { list, all }; cache.set(key, v); return v;
}
const share = (d, set) => { let a = 0, t = 0; for (const g of d.canon.grams) { const w = weight(g); t += w; if (set.has(g)) a += w; } return a / t; };
let seed = 841; const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32;
const wild = Array.from({ length: 40 }, () => Math.floor(rnd() * (total - 4000)));
const wins = new Map();
/** Share of the old code found in its own window, compared with 40 random windows of equal length. */
function locate(d, r) {
  if (!wins.has(r.file)) wins.set(r.file, window(r.file)); const w = wins.get(r.file); if (!w) return null;
  const len = Math.min(w[1] - w[0], 12000), mid = w[0], own = pool([w[0], w[0] + len]), here = share(d, own.all);
  const noise = wild.map(p => share(d, pool([p, p + len]).all)).sort((a, b) => b - a);
  let best = null, top = 0;
  for (const b of own.list) { const s = share(d, b.canon.grams); if (s > top * 1.03 || s >= top * .97 && best && b.canon.size < best.canon.size) { top = Math.max(top, s); best = b; } }
  return { here: +here.toFixed(3), noise: +noise[1].toFixed(3), wide: w[1] - w[0], best, one: +top.toFixed(3) };
}
module.exports = { rows, order, anchors, window, locate, inBundle, kept, F, histOf: r => hist.get(r.file).top.names.get(r.symbol), spot };
// Evidence for every file that review.tsv judges or files.tsv still lists as Prüfen.
if (require.main === module) {
  const table = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map(l => l.split('\t')) : [];
  const want = new Set([...table('review.tsv').map(r => r[1]), ...table('files.tsv').filter(r => r[0] === 'Prüfen').map(r => r[1])]);
  const by = new Map(), tally = {}, out = [];
  for (const r of rows) if (r.size >= 25 && want.has(r.file)) {
    const d = { r, l: locate(hist.get(r.file).top.names.get(r.symbol), r), kept: inBundle(r.file, r.symbol) };
    by.has(r.file) ? by.get(r.file).push(d) : by.set(r.file, [d]);
  }
  const hit = d => d.l && d.l.here >= .4 && d.l.here >= 1.5 * d.l.noise;
  for (const [f, list] of by) {
    const k = list.every(d => !d.kept) ? 'Nicht im Bündel' : list.some(hit) ? 'Fenstertreffer' : list.some(d => d.l) ? 'Fenster leer' : 'Kein Fenster';
    tally[k] = (tally[k] || 0) + 1;
    for (const { r, l, kept } of list) out.push([k, f, r.symbol, r.size, kept ? 'ja' : 'nein', l?.here ?? '', l?.noise ?? '', l?.best ? `${l.best.name} ${l.best.file}:${l.best.line}` : '', r.part ?? '', r.partNow ? `${r.partNow} ${r.partAt}` : '']);
  }
  out.sort((a, b) => a[0] + a[1] < b[0] + b[1] ? -1 : a[0] + a[1] > b[0] + b[1] ? 1 : 0);
  fs.writeFileSync('open.tsv', [['Spur', 'R20 P2', 'Symbol', 'Knoten', 'Im Bündel', 'Anteil im Fenster', 'Anteil im Zufallsfenster', 'Bester Block im Fenster', 'Enthalten', 'Enthalten in'], ...out].map(r => r.join('\t')).join('\n') + '\n');
  console.log('files', by.size, tally);
}
