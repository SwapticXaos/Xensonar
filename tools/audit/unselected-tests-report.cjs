#!/usr/bin/env node
'use strict';

/**
 * Reports every test file under tests/ that is NOT selected by tests/GREEN_NODE_TESTS.txt,
 * together with its classification and explicit reason, plus any GREEN_NODE_TESTS.txt entries
 * missing from disk. Keeps test coverage gaps permanently visible in local runs and CI.
 *
 * Usage:
 *   node tools/audit/unselected-tests-report.cjs
 *   node tools/audit/unselected-tests-report.cjs --json
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TESTS_DIR = path.join(ROOT, 'tests');
const GREEN_LIST_PATH = path.join(TESTS_DIR, 'GREEN_NODE_TESTS.txt');
const E2E_SCRIPT_PATH = path.join(ROOT, 'tools/run_e2e.sh');
const WORKFLOW_PATH = path.join(ROOT, '.github/workflows/build-check.yml');
const TIMELINE_PATH = path.join(TESTS_DIR, 'TEST_TIMELINE_2026-11-09.json');

const SUPPORT_PREFIXES = ['fixtures/', 'helpers/', 'probe/', 'e2e/lib/', 'e2e/helpers/'];
const SUPPORT_FILES = new Set([
  'GREEN_NODE_TESTS.txt',
  'README.md',
  'TEST_TIMELINE_2026-11-09.json',
  'WHEEL_BROWSER_RESULT.json',
  '_voice_mix_source.cjs',
  'native_import_storage_probe.html',
  'live2/app-results.json',
  'live2/browser-results.json',
  'live2/host.html',
  'e2e/MEASURE_TESTS.txt',
]);

const KNOWN_REASONS = new Map([
  ['__audit_merge_manual_centers.test.cjs', 'legacy-unrepaired: old song-performance v1/v2 audit red since Oct-28'],
  ['avalanche_axes_browser.cjs', 'browser-manual: legacy Playwright browser test (not in run_e2e.sh)'],
  ['avalanche_axes_load.cjs', 'legacy-unrepaired: Avalanche hold/morph refactor changed expected axes contract'],
  ['avalanche_control.cjs', 'legacy-unrepaired: Avalanche hold/morph refactor changed control contract'],
  ['avalanche_eq_ui_browser.cjs', 'browser-manual: legacy Playwright browser test (not in run_e2e.sh)'],
  ['avalanche_handlers.cjs', 'legacy-unrepaired: calls removed __XenEQ.neutral/handler signature'],
  ['avalanche_mod_budget.cjs', 'legacy-unrepaired: Avalanche worker/morph budget semantics changed since W31'],
  ['avalanche_worker_lifecycle.cjs', 'legacy-unrepaired: Avalanche worker pointer-up lifecycle changed since Nov-05'],
  ['bass_identity_preview.test.cjs', 'legacy-unrepaired: isolated snippet extraction missing newer runtime bindings'],
  ['bass_timbre_contract_p1.test.cjs', 'legacy-unrepaired: Bass timbre gained bassVoiceRecipe/UserId/UserName fields'],
  ['browser_classic_voice_admission_and_c11.test.cjs', 'browser-manual: browser-oriented classic voice admission test outside Node CI'],
  ['check_runtime_syntax.py', 'python-tool: Python syntax verifier script (not a Node test)'],
  ['desktop_linux_dock_icon_grouping.test.cjs', 'desktop-electron: Linux desktop packaging test (separate desktop workflow)'],
  ['desktop_phase6_hardening.test.cjs', 'desktop-electron: Electron desktop hardening test (separate desktop workflow)'],
  ['desktop_updater_playhead_audio_hardening.test.cjs', 'desktop-electron: Electron updater/audio test (separate desktop workflow)'],
  ['eq_nailed3_paint_regression.cjs', 'legacy-unrepaired: legacy paint regression red since Oct-28'],
  ['eq_tool_preference.test.cjs', 'legacy-unrepaired: isolated snippet extraction out of sync with EQ preference owner'],
  ['forge_pink_transfer.test.cjs', 'legacy-unrepaired: isolated snippet extraction missing Forge runtime context'],
  ['freeze_release_r15.cjs', 'legacy-unrepaired: hardcoded external /tmp fixture path from Oct-28'],
  ['hold_prefix_safety.cjs', 'legacy-unrepaired: calls removed holdPrepCopySources interface'],
  ['hold_prefix_takeover.cjs', 'legacy-unrepaired: isolated snippet missing __XenNodalSurfaces'],
  ['hold_resident_browser.cjs', 'browser-manual: hardcoded external /tmp fixture path (Playwright browser test)'],
  ['hold_resident_controller.cjs', 'legacy-unrepaired: isolated snippet missing __XenNodalSurfaces'],
  ['ld2_eq_browser.cjs', 'browser-manual: legacy Playwright browser test (not in run_e2e.sh)'],
  ['ld2_layout_browser.cjs', 'browser-manual: legacy Playwright layout test (not in run_e2e.sh)'],
  ['library_delete_dialog_enough_ld2_browser.py', 'python-browser: Playwright Python browser test (not in Node CI)'],
  ['merge_eq_gesture_lifecycle.cjs', 'browser-manual: legacy Chromium browser test with hardcoded browser path'],
  ['mix_smoothing.cjs', 'legacy-unrepaired: isolated snippet missing __xenDrumEchoOverlay'],
  ['omega_acoustic_flac_browser.py', 'python-browser: Playwright Python browser audio/FLAC test'],
  ['omega_acoustic_marker_browser.py', 'python-browser: Playwright Python browser marker test'],
  ['omega_boot_browser.py', 'python-browser: Playwright Python browser boot test'],
  ['runtime_lifecycle_and_leak_hardening.test.cjs', 'unselected-node-audit: runtime leak-hardening suite not yet gated in GREEN_NODE_TESTS.txt'],
  ['song_performance_p1_browser.cjs', 'browser-manual: legacy Playwright browser test (not in run_e2e.sh)'],
  ['test_linux_desktop_diagnose.py', 'python-desktop: Linux desktop diagnostic test (linux-desktop-diagnose.yml)'],
  ['test_package_station_browser_p4.cjs', 'browser-manual: Playwright browser Package Station test (not in run_e2e.sh)'],
  ['test_package_station_selection_p41.cjs', 'browser-manual: Playwright browser Package Station selection test (not in run_e2e.sh)'],
  ['wave_overview_horizon_space_timbre.test.cjs', 'unselected-node-audit: Wave overview/horizon/timbre test not yet gated in GREEN_NODE_TESTS.txt'],
]);

function walkFiles(dir, base = '') {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, rel));
    } else {
      results.push(rel);
    }
  }
  return results.sort();
}

function readGreenNodeList() {
  return fs
    .readFileSync(GREEN_LIST_PATH, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

function readE2eLegacyList() {
  const src = fs.readFileSync(E2E_SCRIPT_PATH, 'utf8');
  const match = src.match(/for t in ([^;]+); do/);
  if (!match) return new Set();
  return new Set(
    match[1]
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((name) => `${name}.cjs`),
  );
}

function readFirefoxWorkflowTests() {
  const src = fs.readFileSync(WORKFLOW_PATH, 'utf8');
  const found = new Set();
  for (const m of src.matchAll(/tests\/(browsers\/[^\s'"]+)/g)) {
    found.add(m[1]);
  }
  return found;
}

function readTimeline() {
  if (!fs.existsSync(TIMELINE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function isSupportFile(rel) {
  if (SUPPORT_FILES.has(rel)) return true;
  if (SUPPORT_PREFIXES.some((prefix) => rel.startsWith(prefix))) return true;
  if (!/\.(cjs|js|mjs|py)$/.test(rel)) return true;
  return false;
}

function classifyUnselected(rel, { e2eLegacySet, firefoxSet, timeline }) {
  if (rel.startsWith('e2e/') && rel.endsWith('.cjs')) {
    return {
      category: 'ci-e2e-chromium',
      reason: 'Runs in Chromium E2E CI job via tools/run_e2e.sh (requires browser probe build)',
    };
  }
  if (e2eLegacySet.has(rel)) {
    return {
      category: 'ci-e2e-chromium-legacy',
      reason: 'Runs in Chromium E2E CI job via tools/run_e2e.sh legacy browser phase',
    };
  }
  if (firefoxSet.has(rel)) {
    return {
      category: 'ci-firefox-smoke',
      reason: 'Runs in Firefox smoke CI job in .github/workflows/build-check.yml',
    };
  }
  if (rel.startsWith('browsers/')) {
    return {
      category: 'browser-manual',
      reason: 'Browser engine test under tests/browsers/ outside GREEN_NODE_TESTS.txt',
    };
  }
  if (rel.startsWith('live2/')) {
    return {
      category: 'suite-live2-manual',
      reason: 'Standalone live2 verification suite (not wired into GREEN_NODE_TESTS.txt)',
    };
  }
  if (rel.startsWith('merge/')) {
    return {
      category: 'suite-merge-manual',
      reason: 'Standalone merge/provenance test suite (not wired into GREEN_NODE_TESTS.txt)',
    };
  }
  if (KNOWN_REASONS.has(rel)) {
    const raw = KNOWN_REASONS.get(rel);
    const sep = raw.indexOf(':');
    const category = sep > 0 ? raw.slice(0, sep) : 'unselected';
    const baseReason = sep > 0 ? raw.slice(sep + 1).trim() : raw;
    const hist = timeline[rel]?.main_msg ? ` (timeline: ${timeline[rel].main_msg.slice(0, 90)})` : '';
    return { category, reason: baseReason + hist };
  }
  if (rel.endsWith('.py')) {
    return {
      category: 'python-manual',
      reason: 'Python test/script outside Node GREEN_NODE_TESTS.txt',
    };
  }
  if (/browser/i.test(rel)) {
    return {
      category: 'browser-manual',
      reason: 'Browser-dependent test not wired into GREEN_NODE_TESTS.txt or run_e2e.sh',
    };
  }
  return {
    category: 'unclassified-unselected',
    reason: 'Not listed in tests/GREEN_NODE_TESTS.txt (needs triage)',
  };
}

function buildReport() {
  const greenList = readGreenNodeList();
  const greenSet = new Set(greenList);
  const e2eLegacySet = readE2eLegacyList();
  const firefoxSet = readFirefoxWorkflowTests();
  const timeline = readTimeline();

  const allFiles = walkFiles(TESTS_DIR);
  const testFiles = [];
  const supportFiles = [];
  for (const rel of allFiles) {
    if (isSupportFile(rel)) supportFiles.push(rel);
    else testFiles.push(rel);
  }

  const selectedOnDisk = testFiles.filter((rel) => greenSet.has(rel));
  const missingFromDisk = greenList.filter((rel) => !fs.existsSync(path.join(TESTS_DIR, rel)));
  const unselected = testFiles
    .filter((rel) => !greenSet.has(rel))
    .map((file) => ({
      file,
      ...classifyUnselected(file, { e2eLegacySet, firefoxSet, timeline }),
    }));

  const byCategory = {};
  for (const item of unselected) {
    byCategory[item.category] = (byCategory[item.category] ?? 0) + 1;
  }

  return {
    summary: {
      totalTestFilesOnDisk: testFiles.length,
      supportAndFixtureFiles: supportFiles.length,
      greenListEntries: greenList.length,
      selectedGreenOnDisk: selectedOnDisk.length,
      greenListMissingFromDisk: missingFromDisk.length,
      unselectedTestFiles: unselected.length,
      unselectedByCategory: byCategory,
    },
    missingFromDisk,
    unselected,
  };
}

function printTextReport(report) {
  const s = report.summary;
  console.log('=== Xensonar Unselected Tests Report ===');
  console.log(
    `Test files on disk: ${s.totalTestFilesOnDisk} | Selected in GREEN_NODE_TESTS.txt (present): ${s.selectedGreenOnDisk} | Unselected: ${s.unselectedTestFiles}`,
  );
  console.log(
    `GREEN_NODE_TESTS.txt entries: ${s.greenListEntries} (missing from disk: ${s.greenListMissingFromDisk}) | Support/fixture files excluded: ${s.supportAndFixtureFiles}`,
  );
  console.log('\nUnselected counts by category:');
  for (const [category, count] of Object.entries(s.unselectedByCategory).sort((a, b) => b[1] - a[1])) {
    console.log(`  - ${category}: ${count}`);
  }
  const nonCi = report.unselected.filter(
    (item) =>
      !['ci-e2e-chromium', 'ci-e2e-chromium-legacy', 'ci-firefox-smoke'].includes(item.category),
  );
  console.log(`\nNot covered by GREEN_NODE_TESTS.txt or CI browser jobs (${nonCi.length} files):`);
  for (const item of nonCi) {
    console.log(`  [${item.category}] ${item.file} — ${item.reason}`);
  }
  if (report.missingFromDisk.length) {
    console.log(`\nEntries in GREEN_NODE_TESTS.txt missing from disk (${report.missingFromDisk.length}):`);
    for (const file of report.missingFromDisk) {
      console.log(`  - ${file}`);
    }
  }
}

if (require.main === module) {
  const report = buildReport();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printTextReport(report);
  }
}

module.exports = { buildReport };
