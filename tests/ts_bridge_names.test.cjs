'use strict';
// TS-BRIDGE-01: every `__XenTs_<module>.<name>` used by the JavaScript side must be exported by src/ts/**/<module>.ts.
// tsc does not see these calls, so a missing export only failed at run time.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(file) : [file];
  });
const exportsOf = (source) => {
  const names = new Set();
  const decl = /^export\s+(?:async\s+)?(?:function\*?|const|let|class|enum)\s+([A-Za-z_$][\w$]*)/gm;
  for (const m of source.matchAll(decl)) names.add(m[1]);
  for (const m of source.matchAll(/^export\s+\{([^}]*)\}/gm))
    for (const part of m[1].split(',')) names.add(part.trim().split(/\s+as\s+/).pop());
  return names;
};
const files = walk(path.join(root, 'src'));
const modules = new Map(
  files
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
    .map((f) => [path.basename(f, '.ts'), exportsOf(fs.readFileSync(f, 'utf8'))])
);

test('JavaScript only uses names its TypeScript modules export', () => {
  const missing = [];
  let checked = 0;
  for (const file of files.filter((f) => f.endsWith('.js'))) {
    const source = fs.readFileSync(file, 'utf8');
    const need = (module, name) => {
      checked++;
      if (!modules.has(module)) missing.push(`${path.relative(root, file)}: no module ${module}`);
      else if (!modules.get(module).has(name))
        missing.push(`${path.relative(root, file)}: ${module}.${name}`);
    };
    for (const m of source.matchAll(/__XenTs_(\w+)\??\.([A-Za-z_$][\w$]*)/g)) need(m[1], m[2]);
    for (const m of source.matchAll(/\{([^{}]*)\}\s*=\s*__XenTs_(\w+)\s*[;,\n]/g))
      for (const part of m[1].replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').split(',')) {
        const name = part.trim().split(/[:=]/)[0].trim();
        if (name && !name.startsWith('...')) need(m[2], name);
      }
  }
  assert.deepEqual(missing, []);
  assert.ok(checked > 300, `only ${checked} uses found`);
});
