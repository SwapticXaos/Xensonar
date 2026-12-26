'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
let esbuild;
try { esbuild = require('esbuild'); } catch { esbuild = require('../tools/slim/node_modules/esbuild'); }

const ROOT = path.resolve(__dirname, '..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
const { compileOne } = require(path.join(ROOT, 'tools', 'ts_module.cjs'));

function readManifestFile(relPath) {
  const abs = path.join(ROOT, relPath);
  return relPath.endsWith('.ts') ? compileOne(abs) : fs.readFileSync(abs, 'utf8');
}

/**
 * Exact lexical-scope detector powered by esbuild:
 * Finds any identifier referenced as an UNBOUND free variable in `preCode`
 * whose declaration is trapped inside `iifeCode` (causing ReferenceError at runtime
 * and esbuild `*2` shadowing renames in the built bundle).
 */
function findTrappedIifeReferences(preCode, iifeCode) {
  const outIife = esbuild.transformSync(iifeCode, {
    loader: 'js',
    minifyIdentifiers: false,
    legalComments: 'none',
  }).code;
  const iifeDecls = new Set();
  const declRe = /\b(?:const|let|var|function|class)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g;
  let m;
  while ((m = declRe.exec(outIife))) iifeDecls.add(m[1]);
  if (!iifeDecls.size) return [];

  const declStmt = [...iifeDecls].map(d => `let ${d};`).join('');
  const probe = `(()=>{\n${preCode}\n;\n})();\n(()=>{${declStmt}})();`;
  const outProbe = esbuild.transformSync(probe, {
    loader: 'js',
    minifyIdentifiers: false,
    legalComments: 'none',
  }).code;
  const tail = outProbe.slice(outProbe.lastIndexOf('(() => {'));
  const trapped = [];
  const letRe = /\blet\s+([A-Za-z_$][A-Za-z0-9_$]*);/g;
  while ((m = letRe.exec(tail))) {
    if (!iifeDecls.has(m[1])) {
      trapped.push(m[1].replace(/\d+$/, ''));
    }
  }
  return trapped;
}

function splitAtMainIife(filePath) {
  const lines = fs.readFileSync(path.join(ROOT, filePath), 'utf8').split('\n');
  const idx = lines.findIndex(line => /^\(\(\)=>\{["']use strict["'];/.test(line.trim()));
  assert.notEqual(idx, -1, `Expected main IIFE in ${filePath}`);
  return {
    before: lines.slice(0, idx).join('\n'),
    iife: lines.slice(idx).join('\n'),
  };
}

test('xen-room-lab: zero unbound references in extracted modules trapped inside lab.js IIFE', () => {
  const sec = MANIFEST.sources.find(s => s.id === 'js-019-xen-room-lab');
  assert.ok(sec, 'js-019-xen-room-lab section must exist');
  const mainIdx = sec.files.indexOf('src/rooms/lab.js');
  assert.notEqual(mainIdx, -1, 'src/rooms/lab.js must exist in js-019-xen-room-lab');
  const preFiles = sec.files.slice(0, mainIdx);
  const postFiles = sec.files.slice(mainIdx + 1);
  const { before, iife: labIifeHead } = splitAtMainIife(sec.files[mainIdx]);
  const preCode = [
    ...preFiles.map(readManifestFile),
    before,
  ].join('\n;\n');
  const iife = [
    labIifeHead,
    ...postFiles.map(readManifestFile),
  ].join('\n');

  const trapped = findTrappedIifeReferences(preCode, iife);
  assert.deepEqual(
    trapped,
    [],
    `Found identifiers referenced before lab.js IIFE but declared only inside it: ${trapped.join(', ')}`
  );
});

test('xen-room-canonical: zero unbound references in extracted modules trapped inside canonical.js IIFE', () => {
  const sec = MANIFEST.sources.find(s => s.id === 'js-018-xen-room-canonical');
  assert.ok(sec, 'js-018-xen-room-canonical section must exist');
  const mainIdx = sec.files.indexOf('src/rooms/canonical.js');
  assert.notEqual(mainIdx, -1, 'src/rooms/canonical.js must exist in js-018-xen-room-canonical');
  const preFiles = sec.files.slice(0, mainIdx);
  const postFiles = sec.files.slice(mainIdx + 1);
  const { before, iife: canonicalIifeHead } = splitAtMainIife(sec.files[mainIdx]);
  const preCode = [
    ...preFiles.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')),
    before,
  ].join('\n;\n');
  const iife = [
    canonicalIifeHead,
    ...postFiles.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')),
  ].join('\n');

  const trapped = findTrappedIifeReferences(preCode, iife);
  assert.deepEqual(
    trapped,
    [],
    `Found identifiers referenced before canonical.js IIFE but declared only inside it: ${trapped.join(', ')}`
  );
});

test('shared __xenPreviewCue and __xenTaktPreview pub/sub instances work identically across room scope', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/rooms/02_lab_meter_and_parts.js'), 'utf8');
  const endMarker = '/* TAKT-SEEK:';
  const headerSlice = src.slice(0, src.indexOf(endMarker));
  assert.ok(headerSlice.includes('const __xenTaktPreview='), '__xenTaktPreview must be hoisted at top of 02_lab_meter_and_parts.js');
  assert.ok(headerSlice.includes('const __xenPreviewCue='), '__xenPreviewCue must be hoisted at top of 02_lab_meter_and_parts.js');

  const ctx = vm.createContext({ Number, Set, JSON });
  vm.runInContext(`${headerSlice}\nthis.__takt = __xenTaktPreview; this.__cue = __xenPreviewCue;`, ctx);

  let cueHits = 0;
  const unsubCue = ctx.__cue.subscribe(() => { cueHits += 1; });
  assert.equal(ctx.__cue.get(), null);
  ctx.__cue.set(1.5);
  assert.equal(ctx.__cue.get(), 1.5);
  assert.equal(cueHits, 1);
  assert.equal(ctx.__cue.offsetIn({ startSec: 1.0, durationSec: 2.0 }), 0.5);
  assert.equal(ctx.__cue.take({ startSec: 1.0, durationSec: 2.0 }), 0.5);
  assert.equal(ctx.__cue.get(), null);
  assert.equal(cueHits, 2);
  ctx.__cue.set(2.0);
  ctx.__cue.clear();
  assert.equal(ctx.__cue.get(), null);
  unsubCue();

  let taktHits = 0;
  const unsubTakt = ctx.__takt.subscribe(() => { taktHits += 1; });
  ctx.__takt.set({ segments: 8, segmentsPerBar: 4 });
  assert.deepEqual(ctx.__takt.get(), { segments: 8, segmentsPerBar: 4 });
  assert.equal(taktHits, 1);
  // Setting identical payload should not re-emit
  ctx.__takt.set({ segments: 8, segmentsPerBar: 4 });
  assert.equal(taktHits, 1);
  ctx.__takt.set(null);
  assert.equal(ctx.__takt.get(), null);
  assert.equal(taktHits, 2);
  unsubTakt();
});

test('hoisted canonical import helpers (yje, Sje, qp, vje) evaluate variant availability cleanly', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/rooms/02_canonical_import_and_compose_dialogs.js'), 'utf8');
  const cut = src.search(/const __XenImportSlotListing\s*=/);
  assert.ok(cut > 0, '__XenImportSlotListing must exist');
  const slice = src.slice(0, cut);
  const ctx = vm.createContext({
    bje: 'raw-audio',
    gje: ['last-hearing', 'grained', 'raw-audio'],
    Object,
  });
  vm.runInContext(`${slice}\nthis.api = { yje, Sje, qp, vje };`, ctx);

  assert.equal(ctx.api.yje('raw-audio'), true);
  assert.equal(ctx.api.yje('grained'), false);
  assert.equal(ctx.api.Sje({ audioPaintDetail: {} }), true);
  assert.equal(ctx.api.Sje({}), false);

  const entry = {
    rawAudioReady: true,
    structuredCarrierModesReady: true,
    audioPaintDetail: { fieldAvailable: true },
  };
  const map = ctx.api.vje(entry);
  assert.equal(map['raw-audio'].ready, true);
  assert.equal(map['raw-audio'].kind, 'raw-audio');
  assert.equal(map['last-hearing'].ready, true);
  assert.equal(map['last-hearing'].kind, 'structured-carrier');
});

test('built index.html contains zero esbuild shadowing renames for hoisted room symbols', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const forbidden of [
    '__xenPreviewCue2',
    '__xenTaktPreview2',
    'function rP2(',
    'function Sje2(',
    'function qp2(',
    'function vje2(',
    'function yje2(',
  ]) {
    assert.equal(
      html.includes(forbidden),
      false,
      `Built index.html must not contain esbuild collision rename "${forbidden}"`
    );
  }
});

test('__F341UseWorkshopVisuals guards ResizeObserver.observe against null canvas refs across Workshop mode switches', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/rooms/03_lab_donor_workshop_panels.js'), 'utf8');
  const start = src.indexOf('function __F341UseWorkshopVisuals(');
  const end = src.indexOf('function __f35623WorkbenchCanvasInteractions(', start);
  assert.ok(start !== -1 && end !== -1, '__F341UseWorkshopVisuals must exist in src/rooms/03_lab_donor_workshop_panels.js');
  const fnSrc = src.slice(start, end);
  assert.equal(
    fnSrc.includes('obs?.observe(canvas.current)'),
    false,
    'Must never call obs?.observe(canvas.current) without null/Element guard'
  );
  assert.ok(fnSrc.includes('node instanceof Element'), 'Main spectrogram ResizeObserver must guard node instanceof Element');
  assert.ok(fnSrc.includes('workshopMode'), '__F341UseWorkshopVisuals must re-sync observers when workshopMode changes');
  assert.equal(src.includes('function __F353RecipePanel('), false, 'Dead __F353RecipePanel must stay removed');
});

test('room and UI ResizeObserver/IntersectionObserver sites guard targets with instanceof Element', () => {
  const checks = [
    ['src/rooms/00_empty_audio_p32.js', 'emptyHost instanceof Element'],
    ['src/rooms/00_forge_rack_presentation.js', 'rack instanceof Element'],
    ['src/rooms/02_canonical_import_and_compose_dialogs.js', 'element instanceof Element'],
    ['src/rooms/nodal.js', 'canvas.current instanceof Element'],
    ['src/quickrack/equalizer/eq-ui.js', 'row instanceof Element'],
    ['src/rooms/03_lab_donor_workshop_panels.js', 'node instanceof Element'],
    ['src/rooms/04_lab_dual_donor_workbench.js', 'canvas.current instanceof Element'],
    ['src/rooms/05_lab_donor_workshop_dialog.js', 'header instanceof Element'],
  ];
  for (const [relPath, expectedGuard] of checks) {
    const src = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    assert.ok(src.includes(expectedGuard), `${relPath} must contain observer Element guard "${expectedGuard}"`);
  }
});

test('forge engine init loadPresets survives corrupted or restricted localStorage', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/forge/99_forge_engines_init.js'), 'utf8');
  const start = src.search(/loadPresets\s*\(\)\s*\{/);
  assert.ok(start >= 0, 'loadPresets method must exist in src/forge/99_forge_engines_init.js');
  let depth = 0;
  let end = -1;
  for (let i = src.indexOf('{', start); i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  assert.ok(end > start, 'loadPresets body must be balanced');

  const methodSrc = src.slice(start, end);
  const runWithStorage = (localStorage) => {
    const ctx = vm.createContext({ localStorage, JSON, Array });
    return JSON.parse(JSON.stringify(vm.runInContext(`({ ${methodSrc} }).loadPresets()`, ctx)));
  };

  assert.deepEqual(runWithStorage({ getItem: () => '{broken json' }), []);
  assert.deepEqual(runWithStorage({ getItem: () => '{"not":"array"}' }), []);
  assert.deepEqual(runWithStorage({ getItem: () => { throw new Error('SecurityError'); } }), []);
  assert.deepEqual(runWithStorage({ getItem: () => '[{"id":"p1"}]' }), [{ id: 'p1' }]);
});

test('cross-module __ForgePassageImplant references are safely guarded against missing load order', () => {
  const auditionSrc = fs.readFileSync(path.join(ROOT, 'src/forge_and_melodic/10_audition_and_persistence.js'), 'utf8');
  const profilesSrc = fs.readFileSync(path.join(ROOT, 'src/app/forge/04_profiles_and_body_models.js'), 'utf8');
  assert.match(
    auditionSrc,
    /typeof __ForgePassageImplant\s*!==\s*['"]undefined['"]/,
    '10_audition_and_persistence.js must guard __ForgePassageImplant with typeof'
  );
  assert.match(
    profilesSrc,
    /typeof __ForgePassageImplant\s*!==\s*['"]undefined['"]/,
    '04_profiles_and_body_models.js must guard __ForgePassageImplant with typeof'
  );
});

test('international onboarding documentation and English worker diagnostics are intact', () => {
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  const contributing = fs.readFileSync(path.join(ROOT, 'CONTRIBUTING.md'), 'utf8');
  const enginesInit = fs.readFileSync(path.join(ROOT, 'src/forge/99_forge_engines_init.js'), 'utf8');
  assert.ok(readme.includes('## Quick Start') && readme.includes('## Architecture at a Glance'), 'README.md must provide English Quick Start and Architecture overview');
  assert.ok(contributing.includes('Legacy Symbol Glossary') && contributing.includes('Hot / Warm / Cold'), 'CONTRIBUTING.md must include symbol glossary and performance contract');
  assert.equal(enginesInit.includes('Offline-Berechnung abgebrochen.'), false, 'Hybrid worker abort message should be English');
});



