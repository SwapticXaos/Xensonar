'use strict';
// Bundles R20 P2 once per build body of its vite.config.ts and reports which
// declarations each bundle keeps after tree shaking.
// Usage: node bodies.cjs [historical root with all assets]  ->  bodies.json
const fs = require('node:fs'), path = require('node:path'), es = require('esbuild'), acorn = require('acorn');
const ROOT = fs.realpathSync(process.argv[2] || 'full'), src = p => path.join(ROOT, 'src', p);
const bodies = { full: {}, core: { core: 1 }, 'xensonar-only': { core: 1, only: 1 }, 'nodal-patch-basis': { core: 1, nodal: 1 } };
async function build(name, o) {
  const slim = o.only || o.nodal, swap = {
    'features/xensonar/rooms/xenpolarExtrasBridge': slim ? 'xensonarOnly' : o.core ? 'core' : 'full',
    'features/xensonar/rooms/useAppXenpolarGameArenaRuntimeBoundary': o.core ? 'core' : '',
    'features/xensonar/performanceCrisis/usePerformanceCrisisUiPolicyState': o.core ? 'core' : '',
    'features/xensonar/diagnostics/burstDiagnosticsRuntime': o.core ? 'core' : '',
  };
  const plugin = { name: 'vite', setup(b) {
    b.onResolve({ filter: /\.css$/ }, a => ({ path: a.path, namespace: 'empty' }));
    b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: '' }));
    b.onResolve({ filter: /\?raw$/ }, a => ({ path: path.resolve(a.resolveDir, a.path.slice(0, -4)), namespace: 'raw' }));
    b.onLoad({ filter: /.*/, namespace: 'raw' }, a => ({ contents: fs.readFileSync(a.path, 'utf8'), loader: 'text' }));
    // The snapshot lacks this folder, so the full body cannot be built completely.
    b.onResolve({ filter: /^@\/features\/xenpolar\// }, a => fs.existsSync(src('features/xenpolar')) ? undefined : { path: a.path, external: true });
    b.onResolve({ filter: /^(@\/|\.\/)features\// }, a => {
      const k = a.path.replace(/^(@|\.)\//, ''); if (!swap[k]) return; return { path: src(`${k}.${swap[k]}.ts`) };
    });
  } };
  const r = await es.build({ entryPoints: [src('main.tsx')], bundle: true, write: false, metafile: true, format: 'esm', splitting: true, outdir: '/out', jsx: 'automatic',
    minifySyntax: true, treeShaking: true, absWorkingDir: ROOT, alias: { '@': src('') }, packages: 'external', logLevel: 'error', charset: 'utf8', plugins: [plugin], loader: { '.json': 'json' },
    define: { __XENSONAR_CORE_TEST_BUILD__: String(!!o.core), __XENSONAR_BUILD_BODY__: JSON.stringify(name), __XENSONAR_XENSONAR_ONLY_BUILD__: String(!!o.only),
      __XENSONAR_NODAL_PATCH_BASIS_BUILD__: String(!!o.nodal), __XENSONAR_EXTRAS_ENABLED__: String(!o.core), __XENSONAR_MATERIALSCHMIEDE_ENABLED__: String(!o.nodal),
      __XENSONAR_DIAGNOSTIC_SURFACES_ENABLED__: String(!o.core), 'import.meta.env.VITE_XENSONAR_BROWSER_IMPLANT_DEFAULT': '"1"', 'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.MODE': '"production"' } });
  const kept = {};
  for (const f of r.outputFiles) {
    const marks = []; let line = 0;
    for (const t of f.text.split('\n')) { line++; const m = /^\/\/ (src\/.*\.\w+)$/.exec(t); if (m) { marks.push([line, m[1]]); kept[m[1]] ??= []; } }
    const put = (id, n) => { let k = marks.length - 1; while (k >= 0 && marks[k][0] > n) k--; if (k >= 0) kept[marks[k][1]].push(id); };
    for (let n of acorn.parse(f.text, { ecmaVersion: 'latest', sourceType: 'module', locations: true }).body) {
      n = n.declaration || n; if (n.id) put(n.id.name, n.loc.start.line);
      for (const d of n.declarations || []) if (d.id.type === 'Identifier') put(d.id.name, d.loc.start.line);
    }
  }
  return kept;
}
(async () => {
  const names = Object.keys(bodies), out = await Promise.all(names.map(n => build(n, bodies[n])));
  const all = Object.fromEntries(names.map((n, i) => [n, out[i]]));
  fs.writeFileSync('bodies.json', JSON.stringify(all));
  for (const n of names) console.log(n, Object.keys(all[n]).length, 'files', Object.values(all[n]).flat().length, 'declarations');
})().catch(e => { console.error(e.message.slice(0, 3000)); process.exitCode = 1; });
