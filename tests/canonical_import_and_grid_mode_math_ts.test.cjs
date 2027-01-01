'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { compileOne } = require('../tools/ts_module.cjs');

const ROOT = path.resolve(__dirname, '..');
const TS_FILE = path.join(ROOT, 'src/ts/melodic/canonicalImportAndGridModeMath.ts');
const JS_CONSUMER = path.join(ROOT, 'src/rooms/02_canonical_import_and_compose_dialogs.js');
const MANIFEST_FILE = path.join(ROOT, 'source-manifest.json');

function loadMod() {
  const code = compileOne(TS_FILE);
  const ctx = vm.createContext({ Math, Number, String, Array, Object, Set });
  vm.runInContext(code, ctx, { filename: 'canonicalImportAndGridModeMath.compiled.js' });
  return ctx.__XenTs_canonicalImportAndGridModeMath;
}

function stripCommentsAndStrings(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""');
}

const clone = (v) => JSON.parse(JSON.stringify(v));
const mod = loadMod();

test('canonicalImportAndGridModeMath.ts is strictly pure (zero any, zero DOM/WebAudio) and wired cleanly', () => {
  const tsSrc = fs.readFileSync(TS_FILE, 'utf8');
  const codeOnly = stripCommentsAndStrings(tsSrc);
  assert.equal(/\bany\b/.test(codeOnly), false, 'Must not contain explicit any');
  assert.equal(
    /\b(window|document|HTMLElement|HTMLCanvasElement|SVGSVGElement|AudioContext|AnalyserNode)\b/.test(codeOnly),
    false,
    'Must not reference DOM or WebAudio globals'
  );
  for (const [idx, line] of tsSrc.split('\n').entries()) {
    assert.ok(line.length <= 380, `Line ${idx + 1} exceeds 380 chars`);
  }

  const consumerSrc = fs.readFileSync(JS_CONSUMER, 'utf8');
  assert.ok(
    consumerSrc.includes('__XenTs_canonicalImportAndGridModeMath'),
    'Consumer must reference bare __XenTs_canonicalImportAndGridModeMath'
  );
  assert.equal(
    consumerSrc.includes('globalThis.__XenTs_canonicalImportAndGridModeMath'),
    false,
    'Consumer must not use globalThis.__XenTs_*'
  );

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const canonChunk = manifest.sources.find((s) => s.id === 'js-018-xen-room-canonical');
  assert.ok(canonChunk, 'js-018-xen-room-canonical must exist in source-manifest.json');
  const tsIdx = canonChunk.files.indexOf('src/ts/melodic/canonicalImportAndGridModeMath.ts');
  const jsIdx = canonChunk.files.indexOf('src/rooms/02_canonical_import_and_compose_dialogs.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede JS consumer in js-018-xen-room-canonical');
});

test('computeAnchoredMenuPosition & computeDefaultMenuPosition clamp cleanly in all viewport quadrants', () => {
  assert.deepEqual(
    clone(mod.computeAnchoredMenuPosition({
      anchorX: 100,
      anchorY: 120,
      menuWidth: 220,
      menuHeight: 180,
      viewportWidth: 1024,
      viewportHeight: 768,
    })),
    { left: 100, top: 120 }
  );

  // Near bottom: flips above anchor
  assert.deepEqual(
    clone(mod.computeAnchoredMenuPosition({
      anchorX: 900,
      anchorY: 700,
      menuWidth: 220,
      menuHeight: 180,
      viewportWidth: 1024,
      viewportHeight: 768,
    })),
    { left: 788, top: 520 }
  );

  // Tight viewport: centers around anchor and clamps inside margin
  const tight = clone(mod.computeAnchoredMenuPosition({
    anchorX: 10,
    anchorY: 150,
    menuWidth: 200,
    menuHeight: 240,
    viewportWidth: 400,
    viewportHeight: 300,
    margin: 16,
  }));
  assert.equal(tight.left, 16);
  assert.equal(tight.top, 30);

  assert.deepEqual(clone(mod.computeDefaultMenuPosition(null, null)), { x: 260, y: 120 });
  assert.deepEqual(clone(mod.computeDefaultMenuPosition(1200, 900)), { x: 420, y: 162 });
  assert.deepEqual(clone(mod.computeDefaultMenuPosition(300, 200)), { x: 80, y: 80 });
});

test('decimal normalization, number parsing, envelope copy, and sample timing formatters', () => {
  assert.equal(mod.normalizeDecimalInput('  440,5 '), '440.5');
  assert.equal(mod.parsePositiveNumberOrNull('   '), null);
  assert.equal(mod.parsePositiveNumberOrNull('55,25'), 55.25);
  assert.equal(mod.parsePositiveNumberOrNull('-3'), undefined);
  assert.equal(mod.parsePositiveNumberOrNull('abc'), undefined);

  assert.equal(mod.parseSampleDurationSec('0,005'), null);
  assert.equal(mod.parseSampleDurationSec('1,75'), 1.75);

  const vol = mod.describeSampleEnvelopeKind('volume');
  assert.equal(vol.fixedTarget, 'dynamic-fade');
  assert.equal(vol.title, 'Sample Envelope \u00B7 Volume');
  const pitch = mod.describeSampleEnvelopeKind('pitch');
  assert.equal(pitch.fixedTarget, 'pitch-elastic');
  assert.equal(pitch.title, 'Sample Envelope \u00B7 Pitch');

  assert.equal(mod.getSamplePlaybackDurationSec({ durationSec: 0.005 }), 0.02);
  assert.equal(mod.getSamplePlaybackDurationSec({ durationSec: 2, playbackDurationSec: 1.25 }), 1.25);
  assert.equal(
    mod.formatSampleTempoSummary({ durationSec: 2, tempoPitchLinked: true }),
    'Pitch/tempo linked'
  );
  assert.equal(
    mod.formatSampleTempoSummary({ durationSec: 2, playbackDurationSec: 1.5, tempoPitchLinked: false }),
    'Free tempo \u00B7 1.50 s'
  );
  assert.equal(
    mod.formatSampleMetaLine({ durationSec: 2.5, tempoPitchLinked: true }, '110.0 Hz'),
    '110.0 Hz \u00B7 2.50 s'
  );
  assert.equal(
    mod.formatSampleMetaLine({ durationSec: 2.5, playbackDurationSec: 3.0, tempoPitchLinked: false }, '110.0 Hz'),
    '110.0 Hz \u00B7 2.50 s \u00B7 tempo free 3.00 s'
  );
  assert.equal(mod.formatSampleDurationInput({ durationSec: 0.5, playbackDurationSec: 0.75 }), '0.75');
});

test('computeSampleRackRays & computeComposePatchbayGeometry compute valid SVG paths and reject unsafe layouts', () => {
  const rays = clone(mod.computeSampleRackRays(
    { left: 200, right: 320, top: 40, bottom: 72, width: 120, height: 32 },
    { left: 100, right: 500, top: 100, bottom: 300, width: 400, height: 200 },
    1024
  ));
  assert.equal(rays.length, 7);
  assert.equal(rays[3], 'M 260.0 74.0 L 260.0 101.0');

  // Narrow viewport hides rays
  assert.deepEqual(
    clone(mod.computeSampleRackRays(
      { left: 200, right: 320, top: 40, bottom: 72, width: 120, height: 32 },
      { left: 100, right: 500, top: 100, bottom: 300, width: 400, height: 200 },
      500
    )),
    []
  );

  const patchbay = clone(mod.computeComposePatchbayGeometry(
    { left: 0, right: 500, top: 0, bottom: 120, width: 500, height: 120 },
    { left: 20, right: 120, top: 20, bottom: 52, width: 100, height: 32 },
    { left: 240, right: 360, top: 20, bottom: 52, width: 120, height: 32 },
    { left: 240, right: 360, top: 72, bottom: 104, width: 120, height: 32 }
  ));
  assert.ok(patchbay && patchbay.safe === true);
  assert.equal(patchbay.viewBox, '0 0 500 120');
  assert.ok(patchbay.trunkPath.startsWith('M 120 36 '));
  assert.ok(patchbay.presetPath.endsWith(' H 240'));
  assert.equal(patchbay.sockets.length, 3);

  // Stacked / too-narrow gap returns null
  assert.equal(
    mod.computeComposePatchbayGeometry(
      { left: 0, right: 200, top: 0, bottom: 200, width: 200, height: 200 },
      { left: 20, right: 120, top: 20, bottom: 52, width: 100, height: 32 },
      { left: 130, right: 190, top: 20, bottom: 52, width: 60, height: 32 },
      { left: 130, right: 190, top: 72, bottom: 104, width: 60, height: 32 }
    ),
    null
  );
});

test('grid mode filtering, degree wrapping, mode detection, and immutable pitch-line application', () => {
  const rawModes = [
    { value: 'chromatic', label: 'All' },
    { value: 'major', label: 'Major' },
    { value: 'major', label: 'Duplicate Major' },
    { value: 'minor', label: 'Minor' },
  ];
  assert.deepEqual(
    clone(mod.filterGridModeOptions(rawModes, true)).map((m) => m.value),
    ['chromatic', 'major', 'minor']
  );
  assert.deepEqual(
    clone(mod.filterGridModeOptions(rawModes, false)).map((m) => m.value),
    ['chromatic']
  );

  assert.equal(mod.resolveGridLineDegree({ presetIndex: -1 }, 0, 12), 11);
  assert.equal(mod.resolveGridLineDegree({ presetIndex: 14 }, 0, 12), 2);
  assert.equal(mod.resolveGridLineDegree({}, 5, 12), 5);

  const lines = [0, 1, 2, 3].map((d) => ({ presetIndex: d, muted: false }));
  const masks = { chromatic: [], odd: [1, 3], even: [0, 2] };
  const opts = [{ value: 'chromatic' }, { value: 'odd' }, { value: 'even' }];

  const applied = clone(mod.applyGridModeToPitchLines(lines, masks.odd, 4));
  assert.deepEqual(applied.map((l) => l.muted), [false, true, false, true]);
  assert.equal(lines[1].muted, false, 'Original pitchLines must remain unmutated');

  assert.equal(
    mod.detectActiveGridMode(applied, opts, 4, (v) => masks[v]),
    'odd'
  );
  applied[0].muted = true;
  assert.equal(
    mod.detectActiveGridMode(applied, opts, 4, (v) => masks[v]),
    'custom'
  );
});
