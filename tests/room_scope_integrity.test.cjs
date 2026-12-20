'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const esbuild = require('../tools/slim/node_modules/esbuild');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));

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
  const preFiles = sec.files.slice(0, -1);
  const mainFile = sec.files[sec.files.length - 1];
  const { before, iife } = splitAtMainIife(mainFile);
  const preCode = [
    ...preFiles.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')),
    before,
  ].join('\n;\n');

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
  const preFiles = sec.files.slice(0, -1);
  const mainFile = sec.files[sec.files.length - 1];
  const { before, iife } = splitAtMainIife(mainFile);
  const preCode = [
    ...preFiles.map(f => fs.readFileSync(path.join(ROOT, f), 'utf8')),
    before,
  ].join('\n;\n');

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
  const slice = src.slice(0, src.indexOf('const __XenImportSlotListing='));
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
  const src = fs.readFileSync(path.join(ROOT, 'src/rooms/lab.js'), 'utf8');
  const start = src.indexOf('function __F341UseWorkshopVisuals(');
  const end = src.indexOf('function __f35623WorkbenchCanvasInteractions(', start);
  assert.ok(start !== -1 && end !== -1, '__F341UseWorkshopVisuals must exist in src/rooms/lab.js');
  const fnSrc = src.slice(start, end);
  assert.equal(
    fnSrc.includes('obs?.observe(canvas.current)'),
    false,
    'Must never call obs?.observe(canvas.current) without null/Element guard'
  );
  assert.ok(fnSrc.includes('node instanceof Element'), 'Main spectrogram ResizeObserver must guard node instanceof Element');
  assert.ok(fnSrc.includes('workshopMode'), '__F341UseWorkshopVisuals must re-sync observers when workshopMode changes');
});

