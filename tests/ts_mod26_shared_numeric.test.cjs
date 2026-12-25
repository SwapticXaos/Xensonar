'use strict';
// TS-MOD-26: 152 private copies of small scalar helpers became one typed module (src/ts/core/numeric.ts).
//   1. every legacy spelling (copied from the bundle before the change) gives the same result, edge cases included;
//   2. the main bundle has no private copy of these helpers any more;
//   3. functions that are sent to a Worker as text do not use the shared names (they do not exist there).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const acorn = require(path.join(ROOT, 'tools/slim/node_modules/acorn'));
const walk = require(path.join(ROOT, 'tools/slim/node_modules/acorn-walk'));
const esbuild = require(path.join(ROOT, 'tools/slim/node_modules/esbuild'));

const numeric = require('./helpers/shared_numeric.cjs');

// helper -> legacy spellings (arrow or function form in the old bundle; the expression is what matters)
const LEGACY = {
  clampNum: ['(v,lo,hi)=>Math.min(hi,Math.max(lo,v))'],
  clampNumLo: ['(v,lo,hi)=>Math.max(lo,Math.min(hi,v))'],
  clampFinite: [
    '(v,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo',
    '(v,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(v)?v:lo))',
  ],
  clampFiniteHi: ['(v,lo,hi)=>Math.min(hi,Math.max(lo,Number.isFinite(v)?v:lo))'],
  clampUnit: [
    'v=>Math.min(1,Math.max(0,Number.isFinite(v)?v:0))',
    'v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0))',
    'v=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):0',
  ],
  lerpNum: ['(a,b,t)=>a+(b-a)*t'],
  finiteOr: ['(v,f)=>Number.isFinite(v)?v:f', '(v,f)=>typeof v=="number"&&Number.isFinite(v)?v:f'],
  meanOf: ['v=>v.length?v.reduce((s,x)=>s+x,0)/v.length:0'],
  round3: ['v=>Number.isFinite(v)?Number(v.toFixed(3)):0'],
  clockMs: ['()=>typeof performance<"u"&&typeof performance.now=="function"?performance.now():Date.now()'],
  yieldTask: ['()=>new Promise(r=>setTimeout(r,0))'],
};

test('shared helpers equal every legacy spelling, including NaN, infinities, -0, strings and inverted bounds', () => {
  const values = [0, -0, 1, -1, 0.5, 1e-9, 7.25, -3.5, 1e9, NaN, Infinity, -Infinity, undefined, null, '0.4', '7'];
  const bounds = [0, -0, 1, -1, 0.25, 5, -12, 1e6];
  let seed = 1;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5) * 40;
  let checked = 0;
  const same = (name, src, args) => {
    const [a, b] = [numeric[name](...args), src(...args)];
    assert.ok(Object.is(a, b), `${name}(${args.map(String)}): ${a} instead of ${b} (${src})`);
    checked += 1;
  };
  for (const name of ['clampNum', 'clampNumLo', 'clampFinite', 'clampFiniteHi', 'lerpNum'])
    for (const text of LEGACY[name]) {
      const src = (0, eval)(text);
      for (const v of values) for (const lo of bounds) for (const hi of bounds) same(name, src, [v, lo, hi]);
      for (let i = 0; i < 2000; i++) same(name, src, [rnd(), rnd(), rnd()]);
    }
  for (const name of ['clampUnit', 'round3'])
    for (const text of LEGACY[name]) for (const v of [...values, rnd(), rnd()]) same(name, (0, eval)(text), [v]);
  for (const text of LEGACY.finiteOr) for (const v of values) for (const f of [0, null, 'x']) same('finiteOr', (0, eval)(text), [v, f]);
  for (const list of [[], [1], [0.1, 0.2, 0.3], [NaN, 1], [-0]]) same('meanOf', (0, eval)(LEGACY.meanOf[0]), [list]);
  assert.ok(checked > 10000);
});

// one shape for `function f(a){return E}` and `a=>E`, independent of names
function shape(code) {
  const out = esbuild.transformSync('export default ' + code, { minify: true, format: 'esm', target: 'es2022' }).code;
  const ast = acorn.parse(out, { ecmaVersion: 'latest', sourceType: 'module' });
  const node = ast.body.find((n) => /^(Function|Variable|ExportDefault)/.test(n.type));
  const fn = node.type === 'VariableDeclaration' ? node.declarations[0].init : (node.declaration ?? node);
  if (!/Function/.test(fn.type) || fn.async || fn.generator || !fn.params.every((p) => p.type === 'Identifier')) return null;
  let body = fn.body;
  if (body.type === 'BlockStatement') {
    if (body.body.length !== 1 || body.body[0].type !== 'ReturnStatement') return null;
    body = body.body[0].argument;
  }
  if (!body) return null;
  const names = new Map(fn.params.map((p, i) => [p.name, '$' + i]));
  const ids = new Map();
  walk.full(body, (n) => {
    if (/Function/.test(n.type)) for (const p of n.params) if (p.type === 'Identifier') names.set(p.name, '$inner'), ids.set(p.start, p);
  });
  walk.full(body, (n) => n.type === 'Identifier' && names.has(n.name) && ids.set(n.start, n));
  let text = '';
  let at = body.start;
  for (const n of [...ids.values()].sort((a, b) => a.start - b.start)) {
    text += out.slice(at, n.start) + names.get(n.name);
    at = n.end;
  }
  return `${fn.params.length}:${text}${out.slice(at, body.end)}`;
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
const mainText = manifest.sources
  .find((s) => s.id === 'js-010-main-bundle')
  .files.filter((f) => f.endsWith('.js'))
  .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'))
  .join('\n');
const mainAst = acorn.parse(mainText, { ecmaVersion: 'latest', sourceType: 'module' });
const topFunctions = new Map();
for (const n of mainAst.body) {
  if (n.type === 'FunctionDeclaration') topFunctions.set(n.id.name, n);
  if (n.type === 'VariableDeclaration')
    for (const d of n.declarations) if (d.id.type === 'Identifier' && d.init && /Function/.test(d.init.type)) topFunctions.set(d.id.name, d.init);
}
// used only inside a Worker source, where it must stay a self-contained function
const WORKER_COPIES = new Set(['r5e']);

test('the main bundle has no private copy of a shared helper', () => {
  const known = new Map();
  for (const [name, list] of Object.entries(LEGACY)) for (const text of list) known.set(shape(text), name);
  const copies = [];
  for (const [name, node] of topFunctions) {
    if (node.end - node.start > 200 || WORKER_COPIES.has(name)) continue;
    const helper = known.get(shape(mainText.slice(node.start, node.end).replace(/^function\s+[\w$]+/, 'function')));
    if (helper) copies.push(`${name} -> use ${helper}`);
  }
  assert.ok(known.size >= 14 && topFunctions.size > 1000, 'precondition: the scan sees the bundle');
  assert.deepEqual(copies, []);
});

test('functions sent to a Worker as text do not use the shared helpers', () => {
  const sent = new Set();
  const scan = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) scan(p);
      else if (e.name.endsWith('.js')) {
        const text = fs.readFileSync(p, 'utf8');
        for (const m of text.matchAll(/([A-Za-z_$][\w$]*)\.toString\(\)/g)) sent.add(m[1]);
        for (const m of text.matchAll(/\[([^[\]]*)\]\s*\.map\(\s*\(?(\w+)\)?\s*=>\s*\2\.toString/g)) for (const n of m[1].split(',')) sent.add(n.trim());
      }
    }
  };
  scan(path.join(ROOT, 'src'));
  const checked = [...sent].filter((n) => topFunctions.has(n));
  assert.ok(checked.includes('r5e') && checked.length > 10, 'precondition: direct and listed functions are found');
  const bad = [];
  for (const name of checked)
    walk.full(topFunctions.get(name), (n) => {
      if (n.type === 'Identifier' && n.name in LEGACY) bad.push(`${name} uses ${n.name}`);
    });
  assert.deepEqual(bad, []);
});
