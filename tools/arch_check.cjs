#!/usr/bin/env node
'use strict';

/**
 * XenSonar Checks & Balances — Automated Multi-Auditor Architecture Gate
 *
 * Runs five independent specialized auditors against the repository and the
 * compiled single-file delivery (`index.html`). Each auditor owns one clear
 * engineering invariant so refactoring never trades runtime safety, scope
 * integrity, maintainability, or delivery compactness against each other.
 *
 * Usage:
 *   npm run check:arch
 *   node tools/arch_check.cjs
 *   node tools/arch_check.cjs --json
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

const BUDGETS = Object.freeze({
  globalNonVendorMaxBytes: 195 * 1024,    // NO non-vendor source file anywhere in src/ may exceed 195 KB
  roomsMaxFileBytes: 185 * 1024,          // Every decomposed room module in src/rooms/ <= 185 KB
  spaintMaxFileBytes: 185 * 1024,         // Every decomposed Spectral Paint module <= 185 KB
  waveUiMaxFileBytes: 185 * 1024,         // Every decomposed Wave Editor UI module <= 185 KB
  multitrackMaxFileBytes: 185 * 1024,     // Every decomposed Multitrack module <= 185 KB
  audioRhythmSplitMaxBytes: 185 * 1024,   // Decomposed audio, rhythm, mix & timing modules <= 185 KB
  indexHtmlMaxBytes: 11_400_000,          // Compiled index.html. Raised from 11.35 MB for the sound store, render lifecycle and portable song sounds; the only place that holds the number
});

function walkSourceFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSourceFiles(full, out);
    else if (/\.(js|cjs|mjs|ts)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function relPath(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

/**
 * Auditor 1: Runtime Safety Auditor
 * Ensures zero unguarded ResizeObserver / IntersectionObserver / MutationObserver
 * `.observe()` calls, zero unguarded `JSON.parse(localStorage|sessionStorage.getItem(...))`
 * calls, and zero invalid `exponentialRampToValueAtTime(0, ...)` calls across `src/`.
 */
function auditRuntimeSafety() {
  const files = walkSourceFiles(path.join(ROOT, 'src'));
  const observerIssues = [];
  const storageIssues = [];
  const audioParamIssues = [];

  for (const abs of files) {
    const rel = relPath(abs);
    const text = fs.readFileSync(abs, 'utf8');
    const lines = text.split('\n');

    // 1. Check every `.observe(` call in files that construct DOM observers
    const usesLayoutObserver = /\b(?:ResizeObserver|IntersectionObserver)\b/.test(text);
    const usesMutationObserver = /\bMutationObserver\b/.test(text);
    if ((usesLayoutObserver || usesMutationObserver) && rel !== 'src/startup/02_runtime_hygiene.js') {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!/\.observe\s*\(/.test(line)) continue;
        // Skip non-DOM event/telemetry loggers (e.g. __XenLoopRec.observe('quick-tile-click', ...))
        if (/__XenLoopRec\.observe\s*\(/.test(line)) continue;
        const ctx = lines.slice(Math.max(0, i - 6), i + 1).join('\n');
        const isMutationCall = /childList|attributes|subtree|characterData/.test(line);
        if (isMutationCall) {
          const hasMutGuard =
            /instanceof\s+(?:Node|Element)\b/.test(ctx) ||
            /__xenObserveNode\b/.test(ctx) ||
            /\.observe\s*\(\s*document\.(?:body|documentElement)\b/.test(line);
          if (!hasMutGuard) {
            observerIssues.push(`${rel}:${i + 1}: unguarded MutationObserver.observe()`);
          }
          continue;
        }
        if (!usesLayoutObserver) continue;
        const hasGuard =
          /instanceof\s+Element\b/.test(ctx) ||
          /__xenObserveElement\b/.test(ctx) ||
          /__xenObserveResize\b/.test(ctx) ||
          /new\s+MutationObserver\b/.test(ctx) ||
          /\.observe\s*\(\s*document\.(?:body|documentElement)\b/.test(line);
        if (!hasGuard) {
          observerIssues.push(`${rel}:${i + 1}: unguarded .observe()`);
        }
      }
    }

    // 2. Check direct JSON.parse((local|session)Storage.getItem(...)) outside safe helper or try-block
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/JSON\.parse\s*\(\s*(?:window\.)?(?:local|session)Storage\.getItem\s*\(/.test(line)) {
        const ctx = lines.slice(Math.max(0, i - 4), i + 1).join('\n');
        if (!/\btry\s*\{/.test(ctx) && !/__xenSafeReadJsonStorage\b/.test(ctx)) {
          storageIssues.push(`${rel}:${i + 1}: unguarded JSON.parse(storage.getItem(...))`);
        }
      }
      // 3. Check invalid Web Audio exponentialRampToValueAtTime(0, ...)
      if (/exponentialRampToValueAtTime\s*\(\s*0\s*,/.test(line)) {
        audioParamIssues.push(`${rel}:${i + 1}: invalid exponentialRampToValueAtTime(0, ...)`);
      }
      // 4. Check unguarded chained .getContext('2d'). dereference outside try-block
      if (!rel.startsWith('src/vendor/') && /\.getContext\s*\(\s*['"]2d['"]\s*\)\./.test(line)) {
        const ctx = lines.slice(Math.max(0, i - 2), i + 1).join('\n');
        if (!/\btry\s*\{/.test(ctx)) {
          observerIssues.push(`${rel}:${i + 1}: unguarded chained getContext('2d'). dereference`);
        }
      }
    }
  }

  const findings = [...observerIssues, ...storageIssues, ...audioParamIssues];
  return {
    id: 'runtime-safety',
    title: 'Runtime Safety Auditor',
    ok: findings.length === 0,
    summary: findings.length === 0
      ? `Scanned ${files.length} source files: 0 unguarded observers/2D contexts, 0 unguarded storage parses, 0 invalid audio ramps`
      : `${findings.length} runtime safety violation(s) found`,
    findings,
  };
}

/**
 * Auditor 2: Scope & Manifest Integrity Auditor
 * Verifies every manifest entry exists, has no duplicate inclusions, preserves IIFE
 * lexical boundaries in `js-019-xen-room-lab` and `js-018-xen-room-canonical`, and
 * contains zero accidental esbuild `*2` shadowed declarations in `index.html`.
 */
function auditScopeAndManifest() {
  const findings = [];
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const seenFiles = new Map();
  let totalFiles = 0;

  for (const sec of manifest.sources) {
    for (const rel of sec.files) {
      totalFiles++;
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) {
        findings.push(`Missing manifest file in ${sec.id}: ${rel}`);
      }
      if (seenFiles.has(rel)) {
        findings.push(`Duplicate manifest file: ${rel} (in ${seenFiles.get(rel)} and ${sec.id})`);
      } else {
        seenFiles.set(rel, sec.id);
      }
    }
  }

  // Verify pre-IIFE files in room chunks do not reference inner-IIFE symbols
  const roomContracts = [
    { sectionId: 'js-019-xen-room-lab', entryFile: 'src/rooms/lab.js' },
    { sectionId: 'js-018-xen-room-canonical', entryFile: 'src/rooms/canonical.js' },
  ];

  for (const { sectionId, entryFile } of roomContracts) {
    const sec = manifest.sources.find((s) => s.id === sectionId);
    if (!sec) {
      findings.push(`Missing room section in manifest: ${sectionId}`);
      continue;
    }
    const entryIdx = sec.files.indexOf(entryFile);
    if (entryIdx < 0) {
      findings.push(`Entry file ${entryFile} missing from ${sectionId}`);
      continue;
    }
    const postSource = sec.files
      .slice(entryIdx)
      .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
      .join('\n');
    const preFiles = sec.files.slice(0, entryIdx);

    const iifeOpen = postSource.indexOf('(()=>{');
    const iifeStart = iifeOpen >= 0 ? iifeOpen : postSource.indexOf('(() => {');
    if (iifeStart < 0) {
      findings.push(`Could not find IIFE start in ${sectionId}`);
      continue;
    }
    const iifeBody = postSource.slice(iifeStart);
    const declRe = /(?:^|[\n;{])\s*(?:async\s+function|function|const|let|var|class)\s+([A-Za-z_$][A-Za-z0-9_$]{2,})\b/gm;
    const innerOnly = new Set();
    let m;
    while ((m = declRe.exec(iifeBody))) {
      const sym = m[1];
      if (/^(__F\d+|__f\d+|__forge|__xen|__ml)/.test(sym)) innerOnly.add(sym);
    }

    for (const preRel of preFiles) {
      const preSrc = fs.readFileSync(path.join(ROOT, preRel), 'utf8');
      for (const sym of innerOnly) {
        // Ignore declarations inside the pre-file itself or safe typeof checks
        if (new RegExp(`\\b(?:function|const|let|var|class)\\s+${sym}\\b`).test(preSrc)) continue;
        const callRe = new RegExp(`(?<!typeof\\s+)(?<![.\\w$])${sym}\\s*[(.]`);
        if (callRe.test(preSrc)) {
          findings.push(`Scope leak in ${sectionId}: pre-IIFE ${preRel} calls inner-IIFE symbol ${sym}`);
        }
      }
    }
  }

  // Verify built index.html has no esbuild shadowing renames for lab workshop symbols
  if (fs.existsSync(INDEX_HTML_PATH)) {
    const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
    const shadowMatch = html.match(/\bfunction\s+(__F356\w*2|__F341\w*2)\s*\(/);
    if (shadowMatch) {
      findings.push(`Shadowed symbol rename detected in index.html: ${shadowMatch[1]}`);
    }
  } else {
    findings.push('index.html has not been built yet (run npm run build)');
  }

  return {
    id: 'scope-manifest',
    title: 'Scope & Manifest Integrity Auditor',
    ok: findings.length === 0,
    summary: findings.length === 0
      ? `Validated ${manifest.sources.length} sections (${totalFiles} files), 0 scope leaks, 0 shadowed symbols`
      : `${findings.length} scope/manifest violation(s) found`,
    findings,
  };
}

/**
 * Auditor 3: Monolith Size-Budget Auditor
 * Locks in our room, Spectral Paint, Wave Editor UI, Multitrack, and audio/rhythm
 * decompositions so refactored subsystems can never silently regrow into god-files.
 */
function auditMonolithBudgets() {
  const findings = [];
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  // 1. All src/rooms/*.js files must stay <= BUDGETS.roomsMaxFileBytes
  const roomsDir = path.join(ROOT, 'src/rooms');
  for (const name of fs.readdirSync(roomsDir)) {
    if (!name.endsWith('.js')) continue;
    const abs = path.join(roomsDir, name);
    const size = fs.statSync(abs).size;
    if (size > BUDGETS.roomsMaxFileBytes) {
      findings.push(`src/rooms/${name} is ${(size / 1024).toFixed(1)} KB (limit ${(BUDGETS.roomsMaxFileBytes / 1024).toFixed(0)} KB)`);
    }
  }

  // 2. Manifest-section budgets for decomposed studio chunks
  const sectionBudgets = [
    ['js-015d2-xen-chunk-wave-spaint', BUDGETS.spaintMaxFileBytes],
    ['js-015d-xen-chunk-wave-editor-ui', BUDGETS.waveUiMaxFileBytes],
    ['js-020b-xen-room-multitrack', BUDGETS.multitrackMaxFileBytes],
  ];
  for (const [secId, limit] of sectionBudgets) {
    const sec = manifest.sources.find((s) => s.id === secId);
    if (!sec) continue;
    for (const rel of sec.files) {
      const size = fs.statSync(path.join(ROOT, rel)).size;
      if (size > limit) {
        findings.push(`${rel} is ${(size / 1024).toFixed(1)} KB (limit ${(limit / 1024).toFixed(0)} KB)`);
      }
    }
  }

  // 3. Decomposed core audio, rhythm, mix & timing modules must stay <= BUDGETS.audioRhythmSplitMaxBytes
  const splitCoreFiles = [
    'src/audio/01_voice_and_rfl_ownership.js',
    'src/audio/01b_material_library_and_rfl_bank.js',
    'src/audio/entrophon/02_worklet_and_voice_backend.js',
    'src/audio/entrophon/02b_particle_fx_and_async_samples.js',
    'src/audio/entrophon/02c_entrophon_sample_loader_and_voices.js',
    'src/audio/03_rfl_transport_legacy.js',
    'src/audio/03b_rfl_pattern_and_sample_playback.js',
    'src/app/forge/02_boot_and_workspace_tools.js',
    'src/app/forge/02a_builtin_composition_scores.js',
    'src/app/forge/02b_workspace_pattern_and_bass_tools.js',
    'src/audio/05_live_voice_runtime.js',
    'src/audio/05ab_wave_starter_sample_preview_and_synth.js',
    'src/audio/05b_wave_starter_attack_and_direct_synth.js',
    'src/rhythm/02_bass_and_rack.js',
    'src/rhythm/02a_session_power_and_room_shell.js',
    'src/rhythm/02b_room_shell_and_playfield_handlers.js',
    'src/rhythm/02c_room_persistence_and_stage_shell.js',
    'src/mix/03_quick_menu__before_eq-core.js',
    'src/mix/03b_one_shot_assignments_and_worker.js',
    'src/mix/03_quick_menu__after_eq-core__after_eq-ui.js',
    'src/mix/03c_quick_dock_and_mute_controls.js',
    'src/runtime/instrument/05_timing_and_admission.js',
    'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js',
    'src/runtime/instrument/05b_recipe_zip_and_export_runtime.js',
    'src/runtime/instrument/09_monitoring_and_manual_patterns.js',
    'src/runtime/instrument/09a_drone_controls_and_master_recorder_rack.js',
  ];
  for (const rel of splitCoreFiles) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      findings.push(`Missing decomposed module: ${rel}`);
      continue;
    }
    const size = fs.statSync(abs).size;
    if (size > BUDGETS.audioRhythmSplitMaxBytes) {
      findings.push(`${rel} is ${(size / 1024).toFixed(1)} KB (limit ${(BUDGETS.audioRhythmSplitMaxBytes / 1024).toFixed(0)} KB)`);
    }
  }

  // 4. Global non-vendor monolith ceiling across the entire src/ tree
  const allSrc = walkSourceFiles(path.join(ROOT, 'src'))
    .map((abs) => ({ rel: relPath(abs), size: fs.statSync(abs).size }))
    .filter((x) => !x.rel.startsWith('src/vendor/'))
    .sort((a, b) => b.size - a.size);
  for (const entry of allSrc) {
    if (entry.size > BUDGETS.globalNonVendorMaxBytes) {
      findings.push(`${entry.rel} is ${(entry.size / 1024).toFixed(1)} KB (global non-vendor limit ${(BUDGETS.globalNonVendorMaxBytes / 1024).toFixed(0)} KB)`);
    }
  }
  const top3 = allSrc.slice(0, 3).map((x) => `${x.rel} (${(x.size / 1024).toFixed(0)} KB)`).join(', ');

  return {
    id: 'monolith-budget',
    title: 'Monolith Size-Budget Auditor',
    ok: findings.length === 0,
    summary: findings.length === 0
      ? `0 non-vendor files > 195 KB; all decomposed rooms/audio/rhythm/mix/Wave/Multitrack <= 185 KB · largest: ${top3}`
      : `${findings.length} file(s) exceeded size budget`,
    findings,
  };
}

/**
 * Auditor 4: Compact Delivery Budget Auditor
 * Confirms that modularization, defensive guards, and international docs keep
 * the shipped single-file `index.html` compact.
 */
function auditCompactDelivery() {
  const findings = [];
  if (!fs.existsSync(INDEX_HTML_PATH)) {
    findings.push('index.html missing — run `npm run build` first');
    return {
      id: 'delivery-budget',
      title: 'Compact Delivery Budget Auditor',
      ok: false,
      summary: 'index.html missing',
      findings,
    };
  }
  const size = fs.statSync(INDEX_HTML_PATH).size;
  if (size > BUDGETS.indexHtmlMaxBytes) {
    findings.push(
      `index.html is ${size.toLocaleString('en-US')} bytes (${(size / 1024).toFixed(1)} KB), exceeding budget of ${BUDGETS.indexHtmlMaxBytes.toLocaleString('en-US')} bytes`
    );
  }
  return {
    id: 'delivery-budget',
    title: 'Compact Delivery Budget Auditor',
    ok: findings.length === 0,
    summary: `index.html = ${(size / 1024).toFixed(1)} KB (${size.toLocaleString('en-US')} B / budget ${(BUDGETS.indexHtmlMaxBytes / 1024).toFixed(0)} KB)`,
    findings,
  };
}

/**
 * Auditor 5: International Onboarding & Clean-UI Auditor
 * Verifies contributor documentation stays synchronized with the decomposed
 * architecture and prevents legacy German UI/error copy from regressing into
 * cleaned modules.
 */
function auditInternationalOnboarding() {
  const findings = [];

  const requiredDocs = ['README.md', 'CONTRIBUTING.md', 'docs/ARCHITECTURE.md'];
  for (const doc of requiredDocs) {
    if (!fs.existsSync(path.join(ROOT, doc))) {
      findings.push(`Missing onboarding doc: ${doc}`);
    }
  }

  const archDoc = fs.existsSync(path.join(ROOT, 'docs/ARCHITECTURE.md'))
    ? fs.readFileSync(path.join(ROOT, 'docs/ARCHITECTURE.md'), 'utf8')
    : '';
  const contribDoc = fs.existsSync(path.join(ROOT, 'CONTRIBUTING.md'))
    ? fs.readFileSync(path.join(ROOT, 'CONTRIBUTING.md'), 'utf8')
    : '';

  const expectedDocRefs = [
    ['docs/ARCHITECTURE.md', archDoc, '02b_lab_spectral_canvas_and_tools.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02b2_lab_canvas_viewport_and_renderer.js'],
    ['docs/ARCHITECTURE.md', archDoc, '03_canonical_melodic_samples_and_export.js'],
    ['docs/ARCHITECTURE.md', archDoc, '05b_canonical_melodic_canvas_and_editor.js'],
    ['docs/ARCHITECTURE.md', archDoc, '015d-xen-wave-spaint-donor-and-partials-w01.js'],
    ['docs/ARCHITECTURE.md', archDoc, '015d-xen-wave-spaint-cursor-and-layers-w01.js'],
    ['docs/ARCHITECTURE.md', archDoc, '015d-xen-wave-ui-overlays-and-edits-w01.js'],
    ['docs/ARCHITECTURE.md', archDoc, '015d-xen-wave-ui-fx-and-transport-w01.js'],
    ['docs/ARCHITECTURE.md', archDoc, '01b_material_library_and_rfl_bank.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02a_session_power_and_room_shell.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02b_room_shell_and_playfield_handlers.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02c_room_persistence_and_stage_shell.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02_nodal_room_playfield_and_gate.js'],
    ['docs/ARCHITECTURE.md', archDoc, '032-xen-room-multitrack-dsp.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02b_particle_fx_and_async_samples.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02c_entrophon_sample_loader_and_voices.js'],
    ['docs/ARCHITECTURE.md', archDoc, '03b_rfl_pattern_and_sample_playback.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02a_builtin_composition_scores.js'],
    ['docs/ARCHITECTURE.md', archDoc, '02b_workspace_pattern_and_bass_tools.js'],
    ['docs/ARCHITECTURE.md', archDoc, '05b_wave_starter_attack_and_direct_synth.js'],
    ['docs/ARCHITECTURE.md', archDoc, '03b_one_shot_assignments_and_worker.js'],
    ['docs/ARCHITECTURE.md', archDoc, '05a_resident_raw_cache_and_grain_sync.js'],
    ['docs/ARCHITECTURE.md', archDoc, '05b_recipe_zip_and_export_runtime.js'],
    ['CONTRIBUTING.md', contribDoc, 'check:arch'],
  ];
  for (const [docName, content, token] of expectedDocRefs) {
    if (!content.includes(token)) {
      findings.push(`${docName} is out of sync (missing reference to ${token})`);
    }
  }

  // Regression guard against legacy German runtime/UI strings in cleaned core modules
  const cleanEnglishChecks = [
    {
      rel: 'src/startup/02_runtime_hygiene.js',
      forbidden: /\b(?:Abgebrochen|Speicherplatz|Hintergrund)\b/,
    },
    {
      rel: 'src/post-oct/015c-xen-wave-dsp-w01.js',
      forbidden: /\b(?:Nicht endlicher Effektparameter)\b/,
    },
    {
      rel: 'src/rooms/02b_lab_spectral_canvas_and_tools.js',
      forbidden: /["'](?:Verziehen|Wölben|Schrumpfen|Kreisel)["']/,
    },
    {
      rel: 'src/rooms/02b2_lab_canvas_viewport_and_renderer.js',
      forbidden: /["'](?:Verziehen|Wölben|Schrumpfen|Kreisel)["']/,
    },
    {
      rel: 'src/rooms/02d_lab_workspace_and_hearing.js',
      forbidden: /["'](?:Verziehen|Wölben|Schrumpfen|Kreisel)["']/,
    },
  ];
  for (const check of cleanEnglishChecks) {
    const abs = path.join(ROOT, check.rel);
    if (!fs.existsSync(abs)) {
      findings.push(`Expected module missing: ${check.rel}`);
      continue;
    }
    const src = fs.readFileSync(abs, 'utf8');
    const hit = src.match(check.forbidden);
    if (hit) {
      findings.push(`Residual German UI/error string in ${check.rel}: ${hit[0]}`);
    }
  }

  return {
    id: 'i18n-onboarding',
    title: 'International Onboarding & Clean-UI Auditor',
    ok: findings.length === 0,
    summary: findings.length === 0
      ? 'Onboarding docs synchronized with modular layout; cleaned core modules 100% English'
      : `${findings.length} doc/i18n drift issue(s) found`,
    findings,
  };
}

/**
 * Auditor 6: Source Readability & Dead-Code Hygiene Auditor
 * Locks in cleaned, mathematically documented core DSP/runtime modules so they
 * can never regress back into minified single-line walls of code or dead boot
 * allocations, and reports live repository-wide readability health.
 */
function auditSourceReadability() {
  const findings = [];
  const lockedCleanCoreModules = [
    { rel: 'src/forge/editor/03_synthetic_sound_engines.js', maxLineChars: 380 },
    { rel: 'src/audio/02_rfl_worklet.js', maxLineChars: 380 },
    { rel: 'src/audio/03_recorder_helpers.js', maxLineChars: 380 },
    { rel: 'src/audio/07_governor_and_drums.js', maxLineChars: 380 },
    { rel: 'src/runtime/instrument/01_voice_gradients_and_effects.js', maxLineChars: 380 },
    { rel: 'src/rooms/02e_lab_donor_v2_analysis.js', maxLineChars: 380 },
    { rel: 'src/startup/02_runtime_hygiene.js', maxLineChars: 380 },
  ];

  for (const spec of lockedCleanCoreModules) {
    const abs = path.join(ROOT, spec.rel);
    if (!fs.existsSync(abs)) {
      findings.push(`Missing locked readable module: ${spec.rel}`);
      continue;
    }
    const text = fs.readFileSync(abs, 'utf8');
    const lines = text.split('\n');
    let maxLen = 0;
    let maxLineNum = 1;
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].length > maxLen) {
        maxLen = lines[i].length;
        maxLineNum = i + 1;
      }
    }
    if (maxLen > spec.maxLineChars) {
      findings.push(
        `${spec.rel}:${maxLineNum} has line length ${maxLen} chars (limit ${spec.maxLineChars})`
      );
    }
    if (!/\/\*\*/.test(text)) {
      findings.push(`${spec.rel} is missing module/algorithm JSDoc documentation`);
    }
  }

  // Ensure retired dead XRG boot table & discarded Ht(...) calls never return
  const drumsSrc = fs.readFileSync(path.join(ROOT, 'src/audio/07_governor_and_drums.js'), 'utf8');
  if (/\bxrg-governor-v1\b/.test(drumsSrc) || /\bHt\s*\(\s*["']sine["']/.test(drumsSrc)) {
    findings.push('src/audio/07_governor_and_drums.js reintroduced retired XRG governor / dead Ht() boot calls');
  }

  // Compute live repo-wide readability telemetry (excluding vendor & embedded WASM blob)
  const allSrc = walkSourceFiles(path.join(ROOT, 'src')).filter((abs) => {
    const rel = relPath(abs);
    // Exclude vendor bundles, embedded WASM assets, and esbuild-generated Variante chunk (source TS: tools/variante/)
    return (
      !rel.startsWith('src/vendor/') &&
      rel !== 'src/audio/entrophon/01_wasm_asset.js' &&
      rel !== 'src/post-oct/035-xen-room-xenpolar.js'
    );
  });
  const isEmbeddedPayloadLine = (line) => {
    const t = line.trim();
    if (t.length < 400) return false;
    // Pure base64 / zlib stamp blobs, embedded WASM comment blocks, inline SVG literals, or inline Worklet/Worker source strings
    if (/^\/\*(?:XEN-FFT|HOLO|AETHER)-WASM-BEGIN\b/.test(t)) return true;
    if (/^["'][A-Za-z0-9+/=]{300,}["'],?$/.test(t)) return true;
    if (/^["']<svg\b/.test(t)) return true;
    if (/^(?:const|let|var)?\s*\w*\s*=?\s*["'`].*(?:AudioWorkletProcessor|registerProcessor|LIVE-TEMPO-01|__waveU|Object\.defineProperty|self\.onmessage)/.test(t)) return true;
    return false;
  };

  let cleanFiles = 0;
  let denseLegacyFiles = 0;
  for (const abs of allSrc) {
    const rel = relPath(abs);
    const text = fs.readFileSync(abs, 'utf8');
    const codeLines = text.split('\n').filter((l) => !isEmbeddedPayloadLine(l));
    const codeBytes = codeLines.reduce((sum, l) => sum + Buffer.byteLength(l), 0);
    const avgLen = codeBytes / Math.max(1, codeLines.length);
    const maxLen = codeLines.reduce((m, l) => (l.length > m ? l.length : m), 0);
    if (avgLen > 220 || maxLen > 1500) {
      denseLegacyFiles += 1;
      findings.push(
        `${rel} has dense legacy JS code (avg ${Math.round(avgLen)} B/line, max code line ${maxLen} chars)`
      );
    } else {
      cleanFiles += 1;
    }
  }

  return {
    id: 'source-readability',
    title: 'Source Readability & Hygiene Auditor',
    ok: findings.length === 0,
    summary: findings.length === 0
      ? `${lockedCleanCoreModules.length}/${lockedCleanCoreModules.length} locked core DSP/runtime modules clean (<= 380 chars/line); repo readability ${cleanFiles}/${allSrc.length} files (0 legacy dense remaining)`
      : `${findings.length} readability/hygiene regression(s) found`,
    findings,
  };
}

function runAllAuditors() {
  const results = [
    auditRuntimeSafety(),
    auditScopeAndManifest(),
    auditMonolithBudgets(),
    auditCompactDelivery(),
    auditInternationalOnboarding(),
    auditSourceReadability(),
  ];
  const passed = results.filter((r) => r.ok).length;
  return {
    ok: passed === results.length,
    passed,
    total: results.length,
    results,
  };
}

if (require.main === module) {
  const report = runAllAuditors();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log('\nXenSonar Checks & Balances — Multi-Auditor Report');
    console.log('=================================================');
    for (const r of report.results) {
      const badge = r.ok ? 'PASS' : 'FAIL';
      console.log(`[${badge}] ${r.title}`);
      console.log(`       ${r.summary}`);
      for (const f of r.findings) {
        console.log(`       - ${f}`);
      }
    }
    console.log(`\nResult: ${report.passed}/${report.total} auditors passed.\n`);
  }
  process.exit(report.ok ? 0 : 1);
}

module.exports = {
  BUDGETS,
  auditRuntimeSafety,
  auditScopeAndManifest,
  auditMonolithBudgets,
  auditCompactDelivery,
  auditInternationalOnboarding,
  auditSourceReadability,
  runAllAuditors,
};

