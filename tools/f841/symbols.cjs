'use strict';
// Second stage: compare single declarations, not files. A historical top-level
// declaration matches a current one when both syntax trees are equal after
// renaming local identifiers. References to other declarations are followed, so
// "closed" also covers everything the declaration calls.
// Usage: node symbols.cjs [current root] [output prefix] [historical root]
const fs = require('node:fs'), path = require('node:path'), { SourceMap } = require('node:module');
const { createHash } = require('node:crypto');
const es = require('esbuild'), acorn = require('acorn');
// open.cjs also needs the largest components. The committed tables were made without them.
const MAX = require.main === module ? 6000 : 20000;
const NOW = process.argv[2] || 'now', OUT = process.argv[3] || 'symbols', HIST = process.argv[4] || 'hist', MIN = 25;
const read = f => fs.readFileSync(f, 'utf8');
const hash = s => createHash('sha1').update(s).digest('base64').slice(0, 20);
const IGNORE = new Set(['type', 'start', 'end', 'raw', 'loc', 'kind', 'shorthand', 'sourceType', 'cooked']);

// ---- parsing and scopes -------------------------------------------------
function compile(code, loader, map) {
  return es.transformSync(code, { loader, minifySyntax: true, target: 'esnext', jsx: 'automatic',
    legalComments: 'none', logLevel: 'silent', sourcemap: map ? 'external' : false, sourcefile: 'x' });
}
const parse = code => {
  try { return acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); }
  catch { return acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true, allowReturnOutsideFunction: true }); }
};
class Scope {
  constructor(up, fn) { this.up = up; this.fn = fn; this.names = new Map(); }
  add(name, node, init) {
    const old = this.names.get(name);
    if (old) { if (init && !old.init) old.init = init; else if (init) old.multi = true; return old; }
    const b = { name, node, init, scope: this }; this.names.set(name, b); return b;
  }
  find(name) { for (let s = this; s; s = s.up) if (s.names.has(name)) return s.names.get(name); return null; }
}
const kids = n => Object.keys(n).filter(k => k !== 'loc').flatMap(k => Array.isArray(n[k]) ? n[k] : [n[k]])
  .filter(x => x && typeof x.type === 'string');
function pattern(p, each) {
  if (!p) return;
  if (p.type === 'Identifier') each(p);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => pattern(q.value || q.argument, each));
  else if (p.type === 'ArrayPattern') p.elements.forEach(q => pattern(q, each));
  else if (p.type === 'AssignmentPattern') pattern(p.left, each);
  else if (p.type === 'RestElement') pattern(p.argument, each);
}
/** Attaches .bind to every identifier reference and returns all declarations. */
function bindAll(ast, top) {
  const refs = [], decls = [];
  (function walk(n, scope) {
    if (/Function/.test(n.type)) {
      if (n.type === 'FunctionDeclaration' && n.id) {
        let b = scope.add(n.id.name, n.id, n); decls.push(b);
      }
      const s = new Scope(scope, true); s.names.set('arguments', { name: 'arguments', scope: s, node: n });
      if (n.type === 'FunctionExpression' && n.id) { s.add(n.id.name, n.id); refs.push([n.id, s]); }
      else if (n.id) refs.push([n.id, scope]);
      n.params.forEach(p => { pattern(p, i => s.add(i.name, i)); walk(p, s); });
      if (n.body.type === 'BlockStatement') n.body.body.forEach(c => walk(c, s)); else walk(n.body, s);
      return;
    }
    if (n.type === 'ClassDeclaration' && n.id) decls.push(scope.add(n.id.name, n.id, n));
    if (/^(BlockStatement|For\w*Statement|SwitchStatement|CatchClause|StaticBlock)$/.test(n.type)) {
      scope = new Scope(scope, false);
      if (n.param) pattern(n.param, i => scope.add(i.name, i));
    }
    if (n.type === 'ClassExpression' && n.id) { scope = new Scope(scope, false); scope.add(n.id.name, n.id); }
    if (n.type === 'VariableDeclaration') {
      let s = scope; if (n.kind === 'var') while (!s.fn && s.up) s = s.up;
      for (const d of n.declarations) {
        pattern(d.id, i => s.add(i.name, i, d.id.type === 'Identifier' ? d.init : null));
        if (d.id.type === 'Identifier' && d.init) { s.names.get(d.id.name).constant = n.kind === 'const'; decls.push(s.names.get(d.id.name)); }
        else if (d.id.type === 'ObjectPattern' && d.init?.type === 'Identifier' && /^__XenTs_/.test(d.init.name))
          for (const p of d.id.properties) if (p.value?.type === 'Identifier')
            s.names.get(p.value.name).alias = [d.init.name.slice(8), p.key.name];
      }
    }
    if (n.type === 'ImportDeclaration') {
      for (const x of n.specifiers) scope.add(x.local.name, x.local).import = [n.source.value,
        x.type === 'ImportNamespaceSpecifier' ? '*' : x.type === 'ImportDefaultSpecifier' ? 'default' : x.imported.name];
      return;
    }
    if (n.type === 'Identifier') { refs.push([n, scope]); return; }
    if (n.type === 'MemberExpression' && !n.computed) { walk(n.object, scope); return; }
    if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(n.type)) {
      if (n.computed) walk(n.key, scope); if (n.value) walk(n.value, scope); return;
    }
    if (/^(LabeledStatement|BreakStatement|ContinueStatement)$/.test(n.type)) { if (n.body) walk(n.body, scope); return; }
    if (/^Export(Named|All)Declaration$/.test(n.type) && !n.declaration) return;
    kids(n).forEach(c => walk(c, scope));
  })(ast, top);
  for (const [n, s] of refs) n.bind = s.find(n.name);
  return decls;
}

// ---- canonical form -----------------------------------------------------
const REACT = /^(use[A-Z]\w*|createElement|memo|forwardRef|createContext|Fragment|Suspense|lazy|startTransition|Component|StrictMode)$/;
/** Value of a purely numeric constant expression, otherwise null. */
function fold(n) {
  if (n.type === 'Literal') return typeof n.value === 'number' ? n.value : null;
  if (n.type === 'UnaryExpression' && n.operator === '-') { const v = fold(n.argument); return v === null ? null : -v; }
  if (n.type !== 'BinaryExpression') return null;
  const a = fold(n.left), b = a === null ? null : fold(n.right); if (b === null) return null;
  return { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '**': a ** b }[n.operator] ?? null;
}
/** exact keeps all values, text drops strings, shape drops strings and numbers. */
function canon(root, self, resolve) {
  const out = [], local = new Map(), deps = [], seen = new Map(); let size = 0;
  const strings = [], numbers = [];
  const ext = name => out.push('$' + name);
  function str(v) { out.push('\u0001' + strings.length); strings.push(v); }
  function id(n) {
    let b = n.bind;
    if (!b) return ext(n.name);
    if (b === self) return out.push('SELF');
    b = resolve(b) || b;
    // esbuild inlines constants in modules but not in scripts, so do it here.
    if (b.constant && b.init && (fold(b.init) !== null || b.init.type === 'Literal' && !b.init.regex)) return go(b.init);
    const x = b.node;
    if (x.start >= root.start && x.end <= root.end && b.program === root.program) {
      if (!local.has(b)) local.set(b, local.size); return out.push('L' + local.get(b));
    }
    if (b.import && /^react(\/jsx-runtime|-dom)?$/.test(b.import[0]) && b.import[1] !== '*' && b.import[1] !== 'default')
      return ext('react.' + b.import[1].replace(/^jsxs$/, 'jsx'));
    if (!seen.has(b)) { seen.set(b, deps.length); deps.push(b); }
    out.push('D' + seen.get(b));
  }
  function go(n) {
    size++;
    if (n.type === 'Identifier') return id(n);
    const folded = fold(n);
    if (folded !== null) { out.push('\u0002' + numbers.length); numbers.push(folded); return; }
    if (n.type === 'ParenthesizedExpression') return go(n.expression);
    if (n.type === 'SequenceExpression' && n.expressions.length === 2 && n.expressions[0].value === 0) return go(n.expressions[1]);
    if (n.type === 'Literal') {
      if (typeof n.value === 'string') return str(n.value);
      return out.push(n.regex ? '/' + n.regex.pattern + '/' + n.regex.flags : String(n.value ?? n.bigint));
    }
    if (n.type === 'TemplateLiteral' && !n.expressions.length) return str(n.quasis[0].value.cooked);
    if (n.type === 'TemplateElement') return str(n.value.cooked);
    if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'Identifier' &&
        n.object.bind?.node && !(n.object.bind.node.start >= root.start && n.object.bind.node.end <= root.end)) {
      if (/^jsxs?$/.test(n.property.name)) return ext('react.jsx');
      if (REACT.test(n.property.name)) return ext('react.' + n.property.name);
    }
    out.push('(' + n.type.replace(/^FunctionDeclaration$/, 'FunctionExpression'));
    if (n.type === 'Property' || n.type === 'MethodDefinition' || n.type === 'PropertyDefinition') {
      if (n.kind) out.push(n.kind);
      if (n.computed) { out.push('['); go(n.key); } else out.push('.' + (n.key.name ?? n.key.value) + (n.key.type === 'PrivateIdentifier' ? '#' : ''));
      if (n.value) go(n.value); if (n.static) out.push('static');
    } else for (const k of Object.keys(n).sort()) {
      if (IGNORE.has(k) || k === 'bind' || k === 'program') continue;
      if (/^(FunctionDeclaration|ClassDeclaration|FunctionExpression|ClassExpression)$/.test(n.type) && k === 'id') continue;
      const v = n[k];
      if (k === 'expression' && typeof v === 'boolean') continue; // arrow body flag, not a child
      if (k === 'property' && !n.computed) { out.push('.' + v.name); continue; }
      if (k === 'label') { out.push('label'); continue; }
      if (Array.isArray(v)) { out.push('['); v.forEach(x => x ? go(x) : out.push('_')); out.push(']'); }
      else if (v && typeof v.type === 'string') { out.push(k); go(v); }
      else if (v !== null && v !== undefined && v !== false) out.push(k + '=' + v);
    }
    out.push(')');
  }
  go(root);
  const shape = out.join(' ');
  // Fingerprint for changed declarations: names of locals and dependencies are erased.
  let grams = null;
  if (size >= MIN && size <= MAX) {
    const t = out.filter(x => !/^([()[\]]|body|left|right|init|id|argument|object|property|callee|test)$/.test(x)).map(x => x[0] === '\u0001' ? strings[x.slice(1)] : x[0] === '\u0002' ? String(numbers[x.slice(1)]) : /^[LD]\d+$/.test(x) ? 'v' : x);
    grams = new Set(); for (let i = 0; i + 4 <= t.length; i++) grams.add(t.slice(i, i + 4).join('\u0003'));
  }
  return { grams, shape: hash(shape), nums: numbers.join(), strs: JSON.stringify(strings), numbers, strings, deps, size };
}

// ---- load both sides ----------------------------------------------------
const manifest = JSON.parse(read(NOW + '/source-manifest.json')), nowDecls = [], tsExports = new Map(), skipped = [];
let programId = 0;
function load(code, loader, locate) {
  const built = compile(code, loader, !!locate), ast = parse(built.code), top = new Scope(null, true), id = ++programId;
  const decls = [...new Set(bindAll(ast, top))].filter(b => b.init);
  const map = locate && new SourceMap(JSON.parse(built.map));
  for (const b of decls) {
    b.init.program = id;
    if (locate) { const e = map.findEntry(b.node.loc.start.line - 1, b.node.loc.start.column); [b.file, b.line] = locate(e.originalLine); }
  }
  return { decls, top, ast, id };
}
// Bindings need to know their program so that offsets are never compared across files.
function mark(program) {
  (function walk(n) { if (n.bind) n.bind.program ??= program.id; if (n.type) kids(n).forEach(walk); })(program.ast);
}
for (const section of manifest.sources) {
  const files = section.files.filter(f => /\.js$/.test(f)); if (!files.length) continue;
  const starts = []; let code = '', line = 0;
  for (const f of files) { let t = read(NOW + '/' + f); if (!t.endsWith('\n')) t += '\n'; starts.push([line, f]); line += t.split('\n').length - 1; code += t; }
  const locate = l => { let i = starts.length - 1; while (starts[i][0] > l) i--; return [starts[i][1], l - starts[i][0] + 1]; };
  try { const p = load(code, 'js', locate); mark(p); nowDecls.push(...p.decls); }
  catch (e) { skipped.push([section.id, e.message.split('\n').slice(0, 2).join(' ')]); }
}
for (const f of fs.readdirSync(NOW + '/src/ts', { recursive: true }).filter(f => /\.tsx?$/.test(f) && !f.endsWith('.d.ts'))) {
  const p = load(read(`${NOW}/src/ts/${f}`), f.endsWith('x') ? 'tsx' : 'ts', l => ['src/ts/' + f, l + 1]); mark(p); nowDecls.push(...p.decls);
  for (const [n, b] of p.top.names) tsExports.set(path.basename(f).replace(/\.tsx?$/, '') + '.' + n, b);
}
const histFiles = fs.readdirSync(HIST + '/src', { recursive: true }).filter(f => /\.tsx?$/.test(f) && !f.endsWith('.d.ts')).map(f => 'src/' + f);
const hist = new Map();
for (const f of histFiles) {
  try {
    const p = load(compile(read(HIST + '/' + f), f.endsWith('x') ? 'tsx' : 'ts').code, 'js'); mark(p);
    p.file = f; p.top.names.forEach(b => { b.file = f; b.isTop = true; }); hist.set(f, p);
  } catch (e) { skipped.push([f, e.message.split('\n')[0]]); }
}
function moduleOf(from, spec) {
  const base = spec.startsWith('@/') ? 'src/' + spec.slice(2) : spec.startsWith('.') ? path.posix.join(path.posix.dirname(from), spec) : null;
  if (!base) return null;
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map(x => base.replace(/\.js$/, '') + x).find(x => hist.has(x)) || null;
}
function exported(file, name, depth = 0) {
  const p = hist.get(file); if (!p || depth > 9) return null;
  const stars = [];
  for (const n of p.ast.body) {
    if (n.type === 'ExportNamedDeclaration' && !n.declaration) for (const x of n.specifiers) if (x.exported.name === name)
      return n.source ? exported(moduleOf(file, n.source.value), x.local.name, depth + 1) : resolveHist(p.top.names.get(x.local.name), depth + 1);
    if (n.type === 'ExportDefaultDeclaration' && name === 'default') return p.top.names.get(n.declaration.id?.name || n.declaration.name) || null;
    if (n.type === 'ExportAllDeclaration') stars.push(n.source.value);
  }
  if (p.top.names.has(name)) return resolveHist(p.top.names.get(name), depth + 1);
  for (const s of stars) { const r = exported(moduleOf(file, s), name, depth + 1); if (r) return r; }
  return null;
}
function resolveHist(b, depth = 0) {
  if (!b?.import) return b;
  const m = moduleOf(b.file, b.import[0]); return m ? exported(m, b.import[1], depth) : b;
}
const resolveNow = b => b?.alias ? tsExports.get(b.alias.join('.')) || b : b;

// Data tables and short declarations share shapes by accident. Keep them only if half of the literals agree.
function alike(a, b, code) {
  const x = [...a.numbers, ...a.strings], y = [...b.numbers, ...b.strings];
  return code && a.size >= 60 || a.size >= 10 && x.filter((v, i) => v === y[i]).length * 2 >= x.length;
}
// ---- match --------------------------------------------------------------
const index = new Map();
for (const b of nowDecls) { b.canon = canon(b.init, b, resolveNow); const k = b.canon.shape; index.has(k) ? index.get(k).push(b) : index.set(k, [b]); }
const histDecls = [];
for (const p of hist.values()) for (const b of p.decls) if (b.isTop) {
  b.canon = canon(b.init, b, resolveHist);
  b.cands = (index.get(b.canon.shape) || []).map(n => ({ now: n,
    kind: b.canon.nums !== n.canon.nums ? 'values' : b.canon.strs !== n.canon.strs ? 'text' : 'exact', closed: true })).filter(c => c.kind === 'exact' || alike(b.canon, c.now.canon, /Function|Class/.test(b.init.type)));
  histDecls.push(b);
}
// Greatest fixpoint: start optimistic, drop a pair when one dependency pair fails.
const pairOk = (h, n) => h && n && h.cands?.some(c => c.now === n && c.kind === 'exact' && c.closed);
for (let changed = true; changed;) {
  changed = false;
  for (const b of histDecls) for (const c of b.cands) if (c.closed && c.kind === 'exact' &&
      !b.canon.deps.every((d, i) => pairOk(d, c.now.canon.deps[i]))) { c.closed = false; changed = true; }
}
// Changed declarations: best weighted 4-gram overlap (Jaccard) over all current declarations.
const nowBig = nowDecls.filter(b => b.canon.grams), inv = new Map();
nowBig.forEach((b, i) => { for (const g of b.canon.grams) { const l = inv.get(g); l ? l.push(i) : inv.set(g, [i]); } });
const weight = g => Math.log((nowBig.length + 1) / ((inv.get(g)?.length || 0) + 1));
nowBig.forEach(b => { b.weight = 0; for (const g of b.canon.grams) b.weight += weight(g); });
for (const b of histDecls) if (!b.cands.length && b.canon.grams) {
  const score = new Map(); let total = 0;
  for (const g of b.canon.grams) { const w = weight(g), l = inv.get(g); total += w; if (l && l.length < 1500) for (const i of l) score.set(i, (score.get(i) || 0) + w); }
  const top = [...score].map(([i, s]) => [i, s / (total + nowBig[i].weight - s)]).sort((x, y) => y[1] - x[1]).slice(0, 2);
  // Inlined or merged code: share of the old fingerprint inside one current declaration. Prefer the innermost.
  if (score.size) {
    let max = 0; for (const s of score.values()) if (s > max) max = s;
    let i = -1; for (const [k, s] of score) if (s >= max * .97 && (i < 0 || nowBig[k].canon.size < nowBig[i].canon.size)) i = k;
    b.part = { now: nowBig[i], score: +(score.get(i) / total).toFixed(3) };
  }
  if (top.length) b.near = { now: nowBig[top[0][0]], score: +top[0][1].toFixed(3), next: +(top[1]?.[1] || 0).toFixed(3) };
}
const F = new Set(JSON.parse(read('F.json'))), order = { exact: 0, text: 1, values: 2 };
const rows = histDecls.map(b => {
  const cs = b.cands.sort((x, y) => order[x.kind] - order[y.kind] || y.closed - x.closed);
  const c = cs[0], same = c ? cs.filter(x => x.kind === c.kind && x.closed === c.closed).length : 0;
  const open = c ? b.canon.deps.map((d, i) => [d, c.now.canon.deps[i]]).filter(([d, n]) => !pairOk(d, n)).map(([d, n]) => `${d.name}>${n?.name}`) : [];
  const diff = !c ? [] : c.kind === 'values' ? b.canon.numbers.map((x, i) => [x, c.now.canon.numbers[i]]).filter(([x, y]) => x !== y)
    : c.kind === 'text' ? b.canon.strings.map((x, i) => [x, c.now.canon.strings[i]]).filter(([x, y]) => x !== y) : [];
  return { file: b.file, symbol: b.name, size: b.canon.size, open841: F.has(b.file), part: b.part?.score, partNow: b.part?.now.name, partAt: b.part && `${b.part.now.file}:${b.part.now.line}`, partSize: b.part?.now.canon.size, near: b.near?.score, next: b.near?.next, status: !c ? (b.near?.score >= .5 ? 'changed' : 'none') : c.kind === 'exact' ? (c.closed ? 'closed' : 'exact') : c.kind,
    now: (c || b.near)?.now.name, at: (c || b.near) && `${(c || b.near).now.file}:${(c || b.near).now.line}`, same, all: c ? cs.filter(x => x.kind === c.kind && x.closed === c.closed).map(x => `${x.now.file}:${x.now.line}`) : [], open, diff };
});
fs.writeFileSync(OUT + '.json', JSON.stringify(rows));
const silent = histFiles.filter(f => hist.has(f) && !hist.get(f).decls.some(b => b.isTop));
fs.writeFileSync(OUT + '-files.json', JSON.stringify({ silent, skipped }));
const count = (list, key) => list.reduce((a, r) => (a[r[key]] = (a[r[key]] || 0) + 1, a), {});
console.log('current declarations', nowDecls.length, '| historical', rows.length, '| skipped', skipped.length);
console.log('all', count(rows, 'status'));
console.log(`size >= ${MIN}`, count(rows.filter(r => r.size >= MIN), 'status'));
console.log(`841, size >= ${MIN}`, count(rows.filter(r => r.open841 && r.size >= MIN), 'status'));
if (skipped.length) console.log(skipped.slice(0, 10));
module.exports = { hist, histDecls, nowBig, inv, weight, rows, F, manifest, NOW, moduleOf };
