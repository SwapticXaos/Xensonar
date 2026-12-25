'use strict';
/**
 * IndexedDB inventory derived from the shipped source, not from naming conventions.
 *
 * Parses every script section of source-manifest.json (acorn, tools/slim) and reports each XenSonar database with the
 * schema version and object stores that the app really creates:
 *   - `X.open(NAME, VERSION, { onUpgrade … createObjectStore(…) })` and the package station's `open(NAME, VERSION, upgrade)`;
 *   - helpers that receive the database name as a parameter and open it themselves (e.g. `__f35612RecordStore(NAME, …)`);
 *   - schema objects `{ dbName, storeName, version? }` (material library, drum library, forge projects, createIdbStore).
 * Constants are resolved by lexical scope, because many modules use the same local name (`DB`, `STORE`) for different values.
 * Opening a database without a version (read an existing one) creates nothing and is therefore not a schema.
 *
 * Usage: node tools/idb_inventory.cjs   (JSON on stdout)
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const DB_NAME_RE = /^xensonar[-.]/;
const RELEVANT_RE = /createObjectStore|storeName|\bopen\s*\(|RecordStore/;

function loadParser() {
  try {
    return {
      acorn: require('./slim/node_modules/acorn'),
      walk: require('./slim/node_modules/acorn-walk'),
    };
  } catch {
    throw new Error('IndexedDB inventory needs the analysis tools: run `npm ci --prefix tools/slim`.');
  }
}

function sectionSource(source) {
  let text = '';
  const starts = [];
  for (const rel of source.files) {
    if (!/\.js$/.test(rel)) continue;
    starts.push({ rel, at: text.length });
    text += fs.readFileSync(path.join(ROOT, rel), 'utf8') + '\n';
  }
  const fileAt = (pos) => {
    let rel = '';
    for (const s of starts) if (s.at <= pos) rel = s.rel;
    return rel;
  };
  return { text, fileAt };
}

function parse(acorn, text, label) {
  const base = { ecmaVersion: 'latest', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true };
  try {
    return acorn.parse(text, { ...base, sourceType: 'module' });
  } catch {
    try {
      return acorn.parse(text, { ...base, sourceType: 'script' });
    } catch (err) {
      throw new Error(`IndexedDB inventory: cannot parse section ${label}: ${err.message}`);
    }
  }
}

const isFn = (n) => /Function/.test(n.type);
const isScope = (n) =>
  n.type === 'Program' || n.type === 'BlockStatement' || isFn(n) || /^For/.test(n.type);

function collectIdbInventory() {
  const { acorn, walk } = loadParser();
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const found = new Map();
  const helpers = new Map(); // global helper name -> { index, version, stores }
  const sections = [];

  const add = (name, version, stores, file) => {
    if (!found.has(name)) found.set(name, { name, versions: new Set(), stores: new Set(), files: new Set() });
    const row = found.get(name);
    row.versions.add(version);
    for (const s of stores) row.stores.add(s);
    row.files.add(file);
  };

  for (const source of manifest.sources) {
    if (!source.files?.some((f) => /\.js$/.test(f))) continue;
    const { text, fileAt } = sectionSource(source);
    if (!RELEVANT_RE.test(text)) continue;
    const ast = parse(acorn, text, source.id);

    // scope node -> name -> initializer (or { each: iterable } for a for-of variable)
    const decls = new Map();
    const declare = (scope, name, value) => {
      if (!decls.has(scope)) decls.set(scope, new Map());
      decls.get(scope).set(name, value);
    };
    walk.fullAncestor(ast, (node, ancestors) => {
      if (node.type !== 'VariableDeclarator' || node.id.type !== 'Identifier') return;
      const scope = [...ancestors].reverse().find((a) => a !== node && isScope(a));
      const forOf = [...ancestors].reverse().find((a) => a.type === 'ForOfStatement');
      if (forOf && forOf.left.declarations?.includes(node)) declare(forOf, node.id.name, { each: forOf.right });
      else if (node.init) declare(scope, node.id.name, node.init);
    });

    const values = (node, ancestors, depth = 0) => {
      if (!node || depth > 6) return null;
      if (node.type === 'Literal') return [node.value];
      if (node.type === 'ArrayExpression') {
        const parts = node.elements.map((e) => values(e, ancestors, depth + 1));
        return parts.every(Boolean) ? parts.flat() : null;
      }
      if (node.type === 'CallExpression' && node.callee.property?.name === 'freeze')
        return values(node.arguments[0], ancestors, depth + 1);
      if (node.type === 'LogicalExpression' && node.operator === '??') return values(node.right, ancestors, depth + 1);
      if (node.type !== 'Identifier') return null;
      for (let i = ancestors.length - 1; i >= 0; i--) {
        const hit = decls.get(ancestors[i])?.get(node.name);
        if (hit) return values(hit.each ?? hit, ancestors.slice(0, i + 1), depth + 1);
        if (isFn(ancestors[i]) && ancestors[i].params.some((p) => p.name === node.name || p.left?.name === node.name))
          return null;
      }
      return null;
    };
    const one = (node, ancestors) => values(node, ancestors)?.[0];

    const createdStores = (root, outer) => {
      const stores = [];
      walk.fullAncestor(root, (node, inner) => {
        if (node.type !== 'CallExpression' || node.callee.property?.name !== 'createObjectStore') return;
        const names = values(node.arguments[0], [...outer, ...inner]);
        if (names) stores.push(...names);
      });
      return stores;
    };

    const calls = [];
    walk.fullAncestor(ast, (node, ancestorsLive) => {
      const ancestors = [...ancestorsLive];
      if (node.type === 'ObjectExpression') {
        const prop = (k) => node.properties.find((p) => p.key?.name === k)?.value;
        if (!prop('dbName') || !prop('storeName')) return;
        const name = one(prop('dbName'), ancestors);
        const store = one(prop('storeName'), ancestors);
        if (typeof name !== 'string' || !DB_NAME_RE.test(name) || typeof store !== 'string') return;
        const version = prop('version') ? one(prop('version'), ancestors) : 1;
        add(name, version, [store], fileAt(node.start));
        return;
      }
      if (node.type !== 'CallExpression') return;
      const callee = node.callee.type === 'Identifier' ? node.callee.name : node.callee.property?.name;
      if (callee !== 'open') {
        if (node.callee.type === 'Identifier') calls.push({ node, ancestors });
        return;
      }
      const version = one(node.arguments[1], ancestors);
      if (typeof version !== 'number') return;
      const stores = createdStores(node, ancestors);
      const name = one(node.arguments[0], ancestors);
      if (typeof name === 'string') {
        if (DB_NAME_RE.test(name)) add(name, version, stores, fileAt(node.start));
        return;
      }
      // the name is a parameter of an enclosing named function: remember that function as a helper
      const param = node.arguments[0]?.name;
      const owner = ancestors.findLast(
        (a) => a.type === 'FunctionDeclaration' && a.params.some((p) => p.name === param)
      );
      if (owner && stores.length)
        helpers.set(owner.id.name, { index: owner.params.findIndex((p) => p.name === param), version, stores });
    });
    sections.push({ calls, one, fileAt });
  }

  for (const { calls, one, fileAt } of sections)
    for (const { node, ancestors } of calls) {
      const helper = helpers.get(node.callee.name);
      const name = helper && one(node.arguments[helper.index], ancestors);
      if (typeof name === 'string' && DB_NAME_RE.test(name)) add(name, helper.version, helper.stores, fileAt(node.start));
    }

  return [...found.values()]
    .map((r) => ({
      name: r.name,
      version: Math.max(...r.versions),
      versions: [...r.versions].sort(),
      stores: [...r.stores].sort(),
      files: [...r.files].sort(),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

if (require.main === module) console.log(JSON.stringify(collectIdbInventory(), null, 2));

module.exports = { collectIdbInventory };
