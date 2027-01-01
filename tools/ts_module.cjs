'use strict';
// TS-MOD-01 / Runde 5: Compile TypeScript modules from src/ts/** for XenSonar's build.
// - Single module (`compileOne`): bundles one `.ts` entry (with real ES imports & tree-shaking)
//   into `var __XenTs_<basename>=(()=>{...})();`.
// - Multi-module subbundle (`compileBundle`): compiles all `.ts` modules of a manifest section
//   into ONE shared esbuild bundle `var __XenCore=(()=>{...})();` plus compact backwards-compatible
//   `var __XenTs_<basename>=__XenCore.<basename>,...;` bindings, eliminating repeated IIFE helpers
//   and deduplicating shared TS imports across modules.
// Uses the pinned esbuild from tools/slim/node_modules, else the root node_modules (same version); stops without it.
// Usage:
//   node tools/ts_module.cjs <file.ts>                            (stdout: JavaScript)
//   node tools/ts_module.cjs --batch <f1.ts> <f2.ts>              (stdout: JSON map { file: JavaScript })
//   node tools/ts_module.cjs --bundle <globalName> <f1.ts> ...    (stdout: bundled JavaScript)
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

let esbuild = null;
try {
  esbuild = require(path.join(__dirname, 'slim/node_modules/esbuild'));
} catch {
  try {
    esbuild = require('esbuild');
  } catch {}
}

function moduleNameForFile(file) {
  return path.basename(file, '.ts').replace(/[^A-Za-z0-9_]/g, '_');
}

// There is no fallback on purpose: Node's stripTypeScriptTypes removes types only. The modules import each other, so the
// result would keep `import`/`export` lines inside a script and the page would not start.
function requireEsbuild() {
  if (!esbuild) {
    throw new Error('esbuild is not installed, TypeScript modules cannot be bundled. Run `npm ci --prefix tools/slim` first.');
  }
  return esbuild;
}

function compileOne(file) {
  const abs = path.resolve(file);
  const name = '__XenTs_' + moduleNameForFile(abs);
  const res = requireEsbuild().buildSync({
    entryPoints: [abs],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: name,
    target: 'es2022',
    legalComments: 'none',
    minify: true,
    treeShaking: true,
  });
  if (!res.outputFiles || !res.outputFiles.length) {
    throw new Error('esbuild produced no output for ' + abs);
  }
  return res.outputFiles[0].text;
}

function probeStaticExports(absFiles) {
  const res = requireEsbuild().buildSync({
    entryPoints: absFiles,
    bundle: false,
    write: false,
    format: 'esm',
    metafile: true,
    absWorkingDir: ROOT,
    outdir: '.xen_meta_probe',
  });
  const map = new Map();
  for (const info of Object.values(res.metafile.outputs)) {
    if (info.entryPoint) {
      map.set(path.resolve(ROOT, info.entryPoint), info.exports || []);
    }
  }
  return map;
}

function compileBundle(files, globalName = '__XenCore') {
  const uniqueAbs = [];
  const seen = new Set();
  for (const f of files) {
    const abs = path.resolve(f);
    if (!seen.has(abs)) {
      seen.add(abs);
      uniqueAbs.push(abs);
    }
  }
  if (!uniqueAbs.length) return '';
  if (uniqueAbs.length === 1) {
    return compileOne(uniqueAbs[0]);
  }

  const entries = uniqueAbs.map((abs) => ({
    abs,
    exportKey: moduleNameForFile(abs),
    importSpec: './' + path.relative(ROOT, abs).split(path.sep).join('/'),
  }));

  const exportMap = probeStaticExports(uniqueAbs);
  const importLines = [];
  const propParts = [];
  const identRe = /^[A-Za-z_$][\w$]*$/;

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const exps = exportMap.get(e.abs) || [];
    const src = fs.readFileSync(e.abs, 'utf8');
    const hasLiveOrStar = /^\s*export\s+(?:\*|let|var)\b/m.test(src);
    if (!hasLiveOrStar && exps.length > 0 && exps.every((name) => identRe.test(name))) {
      const specs = exps.map((name, k) => `${name} as _v${i}_${k}`);
      importLines.push(`import {${specs.join(',')}} from ${JSON.stringify(e.importSpec)};`);
      const props = exps.map((name, k) => `${name}:_v${i}_${k}`);
      propParts.push(`${e.exportKey}:{${props.join(',')}}`);
    } else {
      importLines.push(`import * as _m${i} from ${JSON.stringify(e.importSpec)};`);
      propParts.push(`${e.exportKey}:_m${i}`);
    }
  }

  const barrelSource =
    importLines.join('\n') + `\n${globalName}={${propParts.join(',')}};\n`;
  const res = requireEsbuild().buildSync({
    stdin: {
      contents: barrelSource,
      resolveDir: ROOT,
      loader: 'ts',
      sourcefile: path.join(ROOT, 'src/ts/__xen_core_entry.ts'),
    },
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    legalComments: 'none',
    minify: true,
    treeShaking: true,
  });
  if (!res.outputFiles || !res.outputFiles.length) {
    throw new Error('esbuild produced no output for bundle ' + globalName);
  }
  const aliases =
    'var ' +
    entries.map((e) => `__XenTs_${e.exportKey}=${globalName}.${e.exportKey}`).join(',') +
    ';\n';
  return `var ${globalName}=null;` + res.outputFiles[0].text + aliases;
}

if (require.main === module) {
  const mode = process.argv[2];
  if (mode === '--batch') {
    const files = process.argv.slice(3);
    const result = Object.create(null);
    for (const f of files) {
      try {
        result[f] = compileOne(f);
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        throw new Error('TS module compile failed for ' + f + ': ' + msg);
      }
    }
    process.stdout.write(JSON.stringify(result));
  } else if (mode === '--bundle') {
    const globalName = process.argv[3] || '__XenCore';
    const files = process.argv.slice(4);
    try {
      process.stdout.write(compileBundle(files, globalName));
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      throw new Error('TS bundle compile failed for ' + globalName + ': ' + msg);
    }
  } else {
    process.stdout.write(compileOne(process.argv[2]));
  }
}

module.exports = {
  compileOne,
  compileTsFile: compileOne,
  compileBundle,
  moduleNameForFile,
};
