#!/usr/bin/env node
'use strict';
// A01: Test inventory classifier and 5 verifiable architectural guardrail checks.
// Read-only inspector — never modifies project files.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir, relBase = '') {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, rel));
    else out.push(rel);
  }
  return out;
}

function classifyTestInventory() {
  const greenListPath = path.join(ROOT, 'tests/GREEN_NODE_TESTS.txt');
  const greenEntries = fs.existsSync(greenListPath)
    ? fs.readFileSync(greenListPath, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
    : [];
  const greenSet = new Set(greenEntries);

  const testFiles = walkFiles(path.join(ROOT, 'tests'));
  const desktopTests = walkFiles(path.join(ROOT, 'native/desktop/tests'));
  const graphTests = walkFiles(path.join(ROOT, 'native/graph/tests'));

  const inventory = {
    curatedNode: [],
    otherNode: [],
    browserE2e: [],
    ctestCpp: [],
    linuxShellSelftests: [],
    benchmarks: [],
    fixturesAndHelpers: [],
    probeScripts: [],
  };

  for (const rel of testFiles) {
    if (rel.startsWith('e2e/')) inventory.browserE2e.push(`tests/${rel}`);
    else if (rel.startsWith('probe/')) inventory.probeScripts.push(`tests/${rel}`);
    else if (rel.startsWith('helpers/') || rel.startsWith('fixtures/') || rel.endsWith('.json') || rel.endsWith('.txt')) {
      inventory.fixturesAndHelpers.push(`tests/${rel}`);
    } else if (/bench/i.test(rel)) {
      inventory.benchmarks.push(`tests/${rel}`);
    } else if (greenSet.has(rel)) {
      inventory.curatedNode.push(`tests/${rel}`);
    } else if (rel.endsWith('.cjs') || rel.endsWith('.js') || rel.endsWith('.mjs')) {
      inventory.otherNode.push(`tests/${rel}`);
    } else {
      inventory.fixturesAndHelpers.push(`tests/${rel}`);
    }
  }

  for (const rel of graphTests) {
    if (rel.endsWith('.cpp')) inventory.ctestCpp.push(`native/graph/tests/${rel}`);
  }
  for (const rel of desktopTests) {
    if (rel.endsWith('.cpp')) inventory.ctestCpp.push(`native/desktop/tests/${rel}`);
    else if (rel.startsWith('selftest_')) inventory.linuxShellSelftests.push(`native/desktop/tests/${rel}`);
    else if (/bench/i.test(rel)) inventory.benchmarks.push(`native/desktop/tests/${rel}`);
  }

  const duplicateGreenEntries = [];
  const seenGreen = new Set();
  for (const e of greenEntries) {
    if (seenGreen.has(e)) duplicateGreenEntries.push(e);
    seenGreen.add(e);
  }
  const total = Object.values(inventory).reduce((sum, arr) => sum + arr.length, 0);

  return {
    total,
    curatedCount: inventory.curatedNode.length,
    inventory,
    missingGreenEntries: greenEntries.filter((e) => !fs.existsSync(path.join(ROOT, 'tests', e))),
    duplicateGreenEntries,
  };
}

function checkGuardrails() {
  const results = [];

  // Rule 1: All new TS runtime modules under src/ts/runtime/ must be registered in source-manifest.json
  // and must not assign arbitrary unowned globalThis properties inside the TS file itself.
  const manifestText = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const runtimeTsDir = path.join(ROOT, 'src/ts/runtime');
  const runtimeTsFiles = fs.existsSync(runtimeTsDir)
    ? fs.readdirSync(runtimeTsDir).filter((f) => f.endsWith('.ts') && !f.endsWith('.d.ts'))
    : [];
  const unregisteredTs = runtimeTsFiles.filter((f) => !manifestText.includes(`src/ts/runtime/${f}`));
  const unownedGlobals = [];
  for (const f of runtimeTsFiles) {
    const code = fs.readFileSync(path.join(runtimeTsDir, f), 'utf8');
    const matches = code.match(/(?:window|globalThis)\.__[A-Za-z0-9_]+\s*=/g) || [];
    if (matches.length) unownedGlobals.push({ file: `src/ts/runtime/${f}`, matches });
  }
  results.push({
    rule: 'R1-ts-runtime-ownership',
    ok: unregisteredTs.length === 0 && unownedGlobals.length === 0,
    detail: { runtimeTsCount: runtimeTsFiles.length, unregisteredTs, unownedGlobals },
  });

  // Rule 2: RT callback budget CTest target is registered in native/graph/CMakeLists.txt.
  const graphCmake = fs.readFileSync(path.join(ROOT, 'native/graph/CMakeLists.txt'), 'utf8');
  results.push({
    rule: 'R2-rt-callback-budget-registered',
    ok: /\brt_callback_budget\b/.test(graphCmake) && fs.existsSync(path.join(ROOT, 'native/graph/tests/rt_callback_budget.cpp')),
    detail: { target: 'rt_callback_budget' },
  });

  // Rule 3: Shared offline DSP CTest targets (offline_kernels + offline_budget_and_protocols) registered.
  results.push({
    rule: 'R3-shared-dsp-tests-registered',
    ok: /\boffline_kernels\b/.test(graphCmake) && /\boffline_budget_and_protocols\b/.test(graphCmake),
    detail: { targets: ['offline_kernels', 'offline_budget_and_protocols'] },
  });

  // Rule 4: All 5 native offline kernels use bounded OfflinePool::global() and shared xg_fft.h (no raw std::async).
  const offlineKernels = ['xg_spectrogram.cpp', 'xg_morph.cpp', 'xg_stretch.cpp', 'xg_timbre.cpp', 'xg_extract.cpp'];
  const badKernels = [];
  for (const k of offlineKernels) {
    const code = fs.readFileSync(path.join(ROOT, 'native/graph', k), 'utf8');
    if (!code.includes('OfflinePool::global()') || !code.includes('"xg_fft.h"') || /\bstd::async\s*\(/.test(code)) {
      badKernels.push(k);
    }
  }
  results.push({
    rule: 'R4-offline-kernels-unified',
    ok: badKernels.length === 0,
    detail: { checked: offlineKernels.length, badKernels },
  });

  // Rule 5: Curated GREEN_NODE_TESTS has no duplicates, required modernization/pilot tests are present & registered,
  // and runner/install shell scripts exist with valid shebangs (nonExec reported as advisory for container snapshots).
  const invReport = classifyTestInventory();
  const greenListText = fs.readFileSync(path.join(ROOT, 'tests/GREEN_NODE_TESTS.txt'), 'utf8');
  const requiredGreen = [
    'desktop_linux_parity.test.cjs',
    'desktop_live_latency.test.cjs',
    'desktop_bridge_p10.test.cjs',
    'worklet_probe_p11a.test.cjs',
    'native_transport_order.test.cjs',
    'donor_analysis_p16.test.cjs',
    'arch_pilots_a01_a06.test.cjs',
  ];
  const missingRequired = requiredGreen.filter((f) => !fs.existsSync(path.join(ROOT, 'tests', f)) || !greenListText.includes(f));
  const scriptFiles = ['tools/run_tests.sh', 'native/desktop/packaging/linux/install.sh'];
  const badScripts = [];
  const nonExecAdvisory = [];
  for (const rel of scriptFiles) {
    const full = path.join(ROOT, rel);
    if (!fs.existsSync(full)) {
      badScripts.push({ file: rel, reason: 'missing' });
      continue;
    }
    const head = fs.readFileSync(full, 'utf8').slice(0, 64);
    if (!head.startsWith('#!/')) badScripts.push({ file: rel, reason: 'missing-shebang' });
    if ((fs.statSync(full).mode & 0o111) === 0) nonExecAdvisory.push(rel);
  }
  results.push({
    rule: 'R5-green-tests-and-scripts',
    ok: invReport.duplicateGreenEntries.length === 0 && missingRequired.length === 0 && badScripts.length === 0 && invReport.curatedCount > 0,
    detail: {
      curatedCount: invReport.curatedCount,
      duplicateGreenEntries: invReport.duplicateGreenEntries,
      missingRequired,
      badScripts,
      nonExecAdvisory,
      snapshotMissingGreenCount: invReport.missingGreenEntries.length,
    },
  });

  return { ok: results.every((r) => r.ok), results, inventory: invReport.inventory };
}

if (require.main === module) {
  const report = checkGuardrails();
  console.log(JSON.stringify({
    ok: report.ok,
    rules: report.results,
    counts: Object.fromEntries(Object.entries(report.inventory).map(([k, v]) => [k, v.length])),
  }, null, 2));
  process.exit(report.ok ? 0 : 1);
}

module.exports = { classifyTestInventory, classifyTests: classifyTestInventory, checkGuardrails };

