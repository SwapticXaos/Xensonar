'use strict';
// Run in the disposable benchmark directory. Mutates a small module pair and
// checks that symbols.cjs neither overlooks a rename nor accepts a real change.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { execFileSync } = require('node:child_process');
const hist = { 'src/lib.ts': `export const LIMIT = 4 * 8;
export function gain(value: number, floor = 0.25) { const scaled = Math.max(floor, value * LIMIT); return scaled > 1 ? 1 : scaled; }`,
'src/use.ts': `import { gain as g } from './lib';
export function mix(list: number[], label: string) { let sum = 0; for (const item of list) { sum += g(item, 0.5); } return { sum, label: label || 'Leer', kind: 'mix' }; }` };
const base = `const Q = 32;
function a(e, t = 0.25) { const n = Math.max(t, e * Q); return n > 1 ? 1 : n; }
function b(e, t) { let n = 0; for (const r of e) n += a(r, 0.5); return { sum: n, label: t || "Leer", kind: "mix" }; }`;
const cases = [
  ['rename only', base, 'closed', 'closed'],
  ['operator', base.replace('n > 1', 'n >= 1'), 'not', 'exact'],
  ['argument order', base.replace('Math.max(t, e * Q)', 'Math.max(e * Q, t)'), 'not', 'exact'],
  ['swapped locals', base.replace('return n > 1 ? 1 : n', 'return n > 1 ? 1 : t'), 'not', 'exact'],
  ['shared constant', base.replace('Q = 32', 'Q = 33'), 'values', 'exact'],
  ['default value', base.replace('t = 0.25', 't = 0.3'), 'values', 'exact'],
  ['caller value', base.replace('a(r, 0.5)', 'a(r, 0.6)'), 'closed', 'values'],
  ['translated text', base.replace('Leer', 'Empty'), 'closed', 'text'],
  ['property name', base.replace('sum: n', 'total: n'), 'closed', 'not'],
  ['other callee', base.replace('n += a(', 'n += c(') + '\nfunction c(e, t) { return e - t; }', 'closed', 'exact'],
  ['statement body', base.replace('n += a(', 'n -= a('), 'closed', 'not'],
  ['mutable constant', base.replace('const Q', 'let Q'), 'not', 'exact'],
];
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'f841-'));
const put = (dir, files) => { for (const [f, t] of Object.entries(files)) { const p = path.join(root, dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); } };
try {
  put('hist', hist);
  for (const [name, code, gain, mix] of cases) {
    put('now', { 'src/ts/.keep': '', 'src/x.js': code, 'source-manifest.json': JSON.stringify({ sources: [{ id: 'x', files: ['src/x.js'] }] }) });
    execFileSync(process.execPath, ['symbols.cjs', path.join(root, 'now'), path.join(root, 'out'), path.join(root, 'hist')], { stdio: 'pipe' });
    const rows = JSON.parse(fs.readFileSync(path.join(root, 'out.json')));
    for (const [symbol, want] of [['gain', gain], ['mix', mix]]) {
      const got = rows.find(r => r.symbol === symbol).status;
      if (want === 'not') assert.ok(got === 'none' || got === 'changed', `${name}: ${symbol} is ${got}`); else assert.equal(got, want, `${name}: ${symbol}`);
    }
  }
  console.log('Symbol comparison passed for', cases.length, 'mutations');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
