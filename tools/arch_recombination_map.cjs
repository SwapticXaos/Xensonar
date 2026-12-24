#!/usr/bin/env node
'use strict';

/**
 * XenSonar Architecture & Donor Recombination Audit (Phase 2.3 / Phase 3.1)
 *
 * Read-only empirical analyzer for:
 *  1. DSP consolidation (verifying 0 duplicate radix-2 FFT loops outside 00_dsp_primitives.js)
 *  2. IndexedDB database inventory (active stores vs. historical Melodic layers)
 *  3. Global `__Xen*` coupling surface (cross-file vs. single-file window-assigned vs. file-local)
 *  4. Donor recombination priority queue (`docs/TS_ORIGIN_MAP.json` x cryptic-function density)
 *
 * Usage:
 *   node tools/arch_recombination_map.cjs         # human-readable report
 *   node tools/arch_recombination_map.cjs --json  # machine-readable JSON
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function walkSourceFiles(dir, relBase = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'vendor') continue;
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkSourceFiles(full, rel));
    } else if (/\.(js|ts|tsx)$/.test(entry.name)) {
      out.push({ rel: `src/${rel}`, abs: full });
    }
  }
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

function classifyIdbName(name) {
  if (/melodic.*(?:m6|compact|stage|repository-pilot)/i.test(name)) return 'historical-melodic-layer';
  if (/flac-temp|long-sessions/i.test(name)) return 'spool-or-long-pcm';
  if (/forge|donor|fractalia|material/i.test(name)) return 'forge-and-material';
  return 'active-core';
}

function collectAudit() {
  const files = walkSourceFiles(path.join(ROOT, 'src'));
  const duplicateFftFiles = [];
  const idbDatabases = new Map();
  const xenFileMap = new Map();
  const xenWindowAssigns = new Map();
  const crypticByFile = new Map();

  const commonShortNames = new Set([
    'id', 'fn', 'cb', 'on', 'to', 'db', 'hz', 'ms', 'px', 'ok', 'no', 'at', 'in', 'of', 'is', 'or',
    'eq', 'lt', 'gt', 'ge', 'le', 'min', 'max', 'abs', 'sin', 'cos', 'tan', 'log', 'exp', 'pow',
  ]);

  const butterflyRe =
    /(?:for\s*\([^;]*;[^;]*<\s*n\s*;[^)]*\)\s*\{[^}]{0,300}>>=\s*1|for\s*\([^;]*len\s*=\s*2[^)]*<<=\s*1|for\s*\(\s*let\s+\w+\s*=\s*2\s*;\s*\w+\s*<=\s*n\s*;\s*\w+\s*<<=\s*1|half\s*=\s*len\s*>>\s*1|step\s*>>=\s*1|bit\s*>>=\s*1)/;

  for (const { rel, abs } of files) {
    const txt = fs.readFileSync(abs, 'utf8');

    // 1. Standalone radix-2 FFT butterfly check
    if (rel !== 'src/audio/00_dsp_primitives.js' && butterflyRe.test(txt)) {
      duplicateFftFiles.push(rel);
    }

    // 2. IndexedDB database names
    for (const m of txt.matchAll(/(?:DB_NAME|dbName|\bDB\b)\s*=\s*["']([^"']+)["']/g)) {
      const name = m[1];
      if (!name.toLowerCase().startsWith('xensonar')) continue;
      if (!idbDatabases.has(name)) idbDatabases.set(name, new Set());
      idbDatabases.get(name).add(rel);
    }
    for (const m of txt.matchAll(/__XenIDB\.open\s*\(\s*["']([^"']+)["']/g)) {
      const name = m[1];
      if (!idbDatabases.has(name)) idbDatabases.set(name, new Set());
      idbDatabases.get(name).add(rel);
    }

    // 3. __Xen* global symbols
    for (const m of txt.matchAll(/\b(__Xen[A-Za-z0-9_]*)\b/g)) {
      const sym = m[1];
      if (!xenFileMap.has(sym)) xenFileMap.set(sym, new Set());
      xenFileMap.get(sym).add(rel);
    }
    for (const m of txt.matchAll(/(?:window|globalThis|self)\.(__Xen[A-Za-z0-9_]*)\s*=(?!=)/g)) {
      const sym = m[1];
      if (!xenWindowAssigns.has(sym)) xenWindowAssigns.set(sym, new Set());
      xenWindowAssigns.get(sym).add(rel);
    }

    // 4. Cryptic 1-2 char function declarations
    let shortFnCount = 0;
    for (const m of txt.matchAll(/\bfunction\s+([a-zA-Z_$][a-zA-Z0-9_$]{0,1})\s*\(/g)) {
      if (!commonShortNames.has(m[1].toLowerCase())) shortFnCount += 1;
    }
    crypticByFile.set(rel, { shortFnCount, bytes: Buffer.byteLength(txt, 'utf8') });
  }

  const idbInventory = [...idbDatabases.entries()]
    .map(([name, fileSet]) => ({
      name,
      category: classifyIdbName(name),
      files: [...fileSet].sort(),
    }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  let crossFileXen = 0;
  let singleFileWindowXen = 0;
  let singleFileLocalXen = 0;
  const topCoupledXen = [...xenFileMap.entries()]
    .map(([symbol, fileSet]) => ({ symbol, files: fileSet.size }))
    .sort((a, b) => b.files - a.files || a.symbol.localeCompare(b.symbol));

  for (const [sym, fileSet] of xenFileMap.entries()) {
    if (fileSet.size >= 2) crossFileXen += 1;
    else if (xenWindowAssigns.has(sym)) singleFileWindowXen += 1;
    else singleFileLocalXen += 1;
  }

  const tsMapPath = path.join(ROOT, 'docs/TS_ORIGIN_MAP.json');
  const tsMap = fs.existsSync(tsMapPath) ? JSON.parse(fs.readFileSync(tsMapPath, 'utf8')).files || {} : {};
  const recombinationQueue = Object.entries(tsMap)
    .filter(([rel]) => crypticByFile.has(rel))
    .map(([rel, origins]) => {
      const stats = crypticByFile.get(rel);
      return {
        file: rel,
        sizeKb: Number((stats.bytes / 1024).toFixed(1)),
        shortFnCount: stats.shortFnCount,
        tsOriginCount: Array.isArray(origins) ? origins.length : 0,
        sampleOrigins: (Array.isArray(origins) ? origins : []).slice(0, 3).map((o) => o.ts),
      };
    })
    .filter((row) => row.shortFnCount >= 10)
    .sort((a, b) => b.shortFnCount - a.shortFnCount || b.sizeKb - a.sizeKb);

  return {
    sourceFileCount: files.length,
    duplicateFftFiles,
    idbInventory,
    idbCategoryCounts: idbInventory.reduce((acc, row) => {
      acc[row.category] = (acc[row.category] || 0) + 1;
      return acc;
    }, {}),
    xenGlobals: {
      total: xenFileMap.size,
      crossFile: crossFileXen,
      singleFileWindowAssigned: singleFileWindowXen,
      singleFileLocalOnly: singleFileLocalXen,
      top10: topCoupledXen.slice(0, 10),
    },
    recombinationQueue: recombinationQueue.slice(0, 15),
  };
}

if (require.main === module) {
  const report = collectAudit();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('=== XenSonar Architecture & Donor Recombination Audit ===');
    console.log(`Source files scanned : ${report.sourceFileCount}`);
    console.log(`Duplicate FFT loops  : ${report.duplicateFftFiles.length}${report.duplicateFftFiles.length ? ' (' + report.duplicateFftFiles.join(', ') + ')' : ' (0 — 100% canonical __XenFFT)'}`);
    console.log(`IndexedDB databases  : ${report.idbInventory.length} (${JSON.stringify(report.idbCategoryCounts)})`);
    console.log(
      `__Xen* symbols       : ${report.xenGlobals.total} total (${report.xenGlobals.crossFile} cross-file, ${report.xenGlobals.singleFileWindowAssigned} single-file window hooks, ${report.xenGlobals.singleFileLocalOnly} file-local)`
    );
    console.log('\nTop TS-MOD-12+ Donor Recombination Targets (TS_ORIGIN_MAP x cryptic 1-2 char fns):');
    for (const row of report.recombinationQueue.slice(0, 8)) {
      console.log(`  ${String(row.shortFnCount).padStart(3)} short-fns | ${String(row.sizeKb).padStart(5)} KB | ${row.file} <- ${row.tsOriginCount} TS origins`);
    }
  }
}

module.exports = { collectAudit };
