'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { compileOne } = require('../tools/ts_module.cjs');

const ROOT = path.resolve(__dirname, '..');
const TS_FILE = path.join(ROOT, 'src/ts/nodal/nodalEditorAndSpectrumMath.ts');
const JS_CONSUMER = path.join(ROOT, 'src/rooms/nodal.js');
const MANIFEST_FILE = path.join(ROOT, 'source-manifest.json');

function loadMod() {
  const code = compileOne(TS_FILE);
  const ctx = vm.createContext({
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Float32Array,
    Int32Array,
  });
  vm.runInContext(code, ctx, { filename: 'nodalEditorAndSpectrumMath.compiled.js' });
  return ctx.__XenTs_nodalEditorAndSpectrumMath;
}

function stripCommentsAndStrings(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""');
}

const clone = (v) => JSON.parse(JSON.stringify(v));
const mod = loadMod();

test('nodalEditorAndSpectrumMath.ts is strictly pure (zero any, zero DOM/WebAudio) and wired cleanly', () => {
  const tsSrc = fs.readFileSync(TS_FILE, 'utf8');
  const codeOnly = stripCommentsAndStrings(tsSrc);
  assert.equal(/\bany\b/.test(codeOnly), false, 'Must not contain explicit any');
  assert.equal(
    /\b(window|document|HTMLElement|HTMLCanvasElement|SVGSVGElement|CanvasRenderingContext2D|AudioContext|AnalyserNode|DOMPoint|DOMMatrix)\b/.test(codeOnly),
    false,
    'Must not reference DOM, SVG, Canvas2D, or WebAudio globals'
  );
  for (const [idx, line] of tsSrc.split('\n').entries()) {
    assert.ok(line.length <= 380, `Line ${idx + 1} exceeds 380 chars`);
  }

  const consumerSrc = fs.readFileSync(JS_CONSUMER, 'utf8');
  assert.ok(
    consumerSrc.includes('__XenTs_nodalEditorAndSpectrumMath'),
    'Consumer must reference bare __XenTs_nodalEditorAndSpectrumMath'
  );
  assert.equal(
    consumerSrc.includes('globalThis.__XenTs_nodalEditorAndSpectrumMath'),
    false,
    'Consumer must not use globalThis.__XenTs_*'
  );

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const nodalChunk = manifest.sources.find((s) => s.id === 'js-020-xen-room-nodal');
  assert.ok(nodalChunk, 'js-020-xen-room-nodal must exist in source-manifest.json');
  const tsIdx = nodalChunk.files.indexOf('src/ts/nodal/nodalEditorAndSpectrumMath.ts');
  const jsIdx = nodalChunk.files.indexOf('src/rooms/nodal.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede JS consumer in js-020-xen-room-nodal');
});

test('formatNodalRatioText preserves exact typed ratio, finds small rationals, and formats irrationals', () => {
  assert.equal(mod.formatNodalRatioText({ ratio: 1.5, ratioText: '3/2' }), '3/2');
  assert.equal(mod.formatNodalRatioText({ ratio: 1.5, ratioText: '7/4' }), '3/2');
  assert.equal(mod.formatNodalRatioText({ ratio: 7 / 4 }), '7/4');
  assert.equal(mod.formatNodalRatioText({ ratio: Math.SQRT2 }), '1.414214');
});

test('modal pad pointer mapping, arrow stepping, and harmonic visual arc geometry', () => {
  const rect = { left: 100, top: 50, width: 400, height: 140 };
  assert.deepEqual(clone(mod.computeModalPadFromPointer(300, 120, rect)), {
    stretch: 0,
    balance: 0.5,
  });
  assert.deepEqual(clone(mod.computeModalPadFromPointer(999, -50, rect)), {
    stretch: 1,
    balance: 1,
  });

  const steppedR = clone(mod.stepModalPadByArrow({ stretch: 0.98, balance: 0.5 }, 'ArrowRight'));
  assert.equal(steppedR.stretch, 1);
  assert.equal(steppedR.balance, 0.5);

  const steppedDown = clone(mod.stepModalPadByArrow({ stretch: 0, balance: 0.01 }, 'ArrowDown'));
  assert.equal(steppedDown.stretch, 0);
  assert.equal(steppedDown.balance, 0);

  const vis = clone(mod.computeModalPadVisuals(0, 0.5));
  assert.equal(vis.px, 200);
  assert.equal(vis.py, 70);
  assert.equal(vis.arcs.length, 5);
  assert.equal(vis.arcs[0].index, 1);
  assert.ok(vis.arcs[4].x > vis.arcs[0].x);
});

test('spectrum log-axis mapping, bin ranges, band downsampling, filter contour, and RMS energy', () => {
  assert.equal(mod.computeLogFrequencyX(40, 400), 0);
  assert.equal(mod.computeLogFrequencyX(16000, 400), 400);
  assert.equal(mod.computeLogFrequencyX(10, 400), 0);
  assert.ok(Math.abs(mod.computeLogFrequencyX(800, 400) - 200) < 1e-6);

  const binA = new Int32Array(64);
  const binB = new Int32Array(64);
  mod.fillSpectrumLogBinRanges(48000, 2048, 1024, binA, binB);
  assert.ok(binA[0] >= 1 && binB[0] >= binA[0]);
  assert.ok(binB[63] <= 1023 && binA[63] > binA[0]);

  const freqDb = new Float32Array(1024).fill(-100);
  freqDb[binA[10]] = -15; // (-15 + 90) / 75 = 1
  freqDb[binA[20]] = -52.5; // (-52.5 + 90) / 75 = 0.5
  const live = new Float32Array(64);
  const held = new Float32Array(64);
  held[20] = 0.8;
  mod.downsampleSpectrumBands(freqDb, binA, binB, live, held);
  assert.equal(live[10], 1);
  assert.equal(held[10], 1);
  assert.ok(Math.abs(live[20] - 0.5) < 1e-6);
  assert.ok(Math.abs(held[20] - 0.8) < 1e-6, 'Peak-hold must not drop below existing peak');

  const lp = mod.computeFilterContourCurve(220, -0.5, 0.4, 200, 100);
  assert.ok(lp.cutoffHz > 40 && lp.cutoffX >= 0 && lp.cutoffX <= 200);
  assert.equal(lp.points.length, 51);

  const hp = mod.computeFilterContourCurve(220, 0.6, 0.3, 200, 100);
  assert.equal(hp.points.length, 51);

  assert.equal(mod.computeTimeDomainEnergyLevel(new Float32Array(0)), 0);
  const quiet = new Float32Array(16).fill(0.1);
  assert.ok(Math.abs(mod.computeTimeDomainEnergyLevel(quiet) - 0.38) < 1e-6);
  const loud = new Float32Array(16).fill(0.5);
  assert.equal(mod.computeTimeDomainEnergyLevel(loud), 1);
});

test('edge polarity cycling (v1 & v2), node function memory, duplication, clamping, sculpt check, and preset pruning', () => {
  // v2 cycle: coupled -> inverted -> blocked -> coupled
  const s1 = clone(mod.toggleNodalEdgeState(2, [], [], 'b', 'a'));
  assert.deepEqual(s1.edgePolarities, [['a', 'b']]);
  assert.deepEqual(s1.blockedEdges, []);

  const s2 = clone(mod.toggleNodalEdgeState(2, s1.edgePolarities, s1.blockedEdges, 'a', 'b'));
  assert.deepEqual(s2.edgePolarities, []);
  assert.deepEqual(s2.blockedEdges, [['a', 'b']]);

  const s3 = clone(mod.toggleNodalEdgeState(2, s2.edgePolarities, s2.blockedEdges, 'b', 'a'));
  assert.deepEqual(s3.edgePolarities, []);
  assert.deepEqual(s3.blockedEdges, []);

  // v1 cycle: coupled -> blocked -> coupled
  const v1a = clone(mod.toggleNodalEdgeState(1, [], [], 'b', 'a'));
  assert.deepEqual(v1a.blockedEdges, [['a', 'b']]);
  const v1b = clone(mod.toggleNodalEdgeState(1, [], v1a.blockedEdges, 'a', 'b'));
  assert.deepEqual(v1b.blockedEdges, []);

  // Node function memory
  const exc = clone(mod.resolveNodeFunctionPatch('Exciter', { excitation: 0.6, pickup: 0.8 }, null));
  assert.deepEqual(exc.memoryEntry, { excitation: 0.6, pickup: 0.8 });
  assert.deepEqual(exc.patch, { excitation: 0.6, pickup: 0 });

  const lis = clone(mod.resolveNodeFunctionPatch('Listener', { excitation: 0.6, pickup: 0 }, exc.memoryEntry));
  assert.equal(lis.memoryEntry, null);
  assert.deepEqual(lis.patch, { excitation: 0, pickup: 0.8 });

  const both = clone(mod.resolveNodeFunctionPatch('Both', { excitation: 0, pickup: 0.8 }, exc.memoryEntry));
  assert.deepEqual(both.patch, { excitation: 0.6, pickup: 0.8 });

  // Duplicate & default node
  const defNode = clone(mod.createDefaultNodalNode('n-1', 'resonator', 'Resonator'));
  assert.equal(defNode.id, 'n-1');
  assert.equal(defNode.role, 'resonator');
  const dup = clone(mod.buildDuplicateNode({ ...defNode, x: 0.94, y: 0.5 }, 'n-2'));
  assert.equal(dup.id, 'n-2');
  assert.equal(dup.x, 0.96);
  assert.ok(Math.abs(dup.y - 0.56) < 1e-6);

  // Clamping & sculpt detection
  assert.deepEqual(clone(mod.clampNodalStagePoint(-0.5, 1.5)), { x: 0.04, y: 0.96 });
  assert.deepEqual(clone(mod.clampNodalMenuPosition(490, 2, 500, 300, 120, 80)), { x: 376, y: 4 });
  assert.equal(mod.hasActiveSculptValues(1, { tone: -0.5 }), false);
  assert.equal(mod.hasActiveSculptValues(2, { tone: 0, resonance: 0 }), false);
  assert.equal(mod.hasActiveSculptValues(2, { tone: 0, drive: 0.2 }), true);

  // Preset pruning
  const pruned = clone(mod.pruneUnusedNodalPresets(
    { 'nodal:a@1': { id: 'a' }, 'nodal:b@1': { id: 'b' }, 'nodal:old@0': { id: 'old' } },
    [{ instrumentPreset: 'nodal:a@1' }],
    [{ instrumentPresetOverride: 'nodal:b@1' }, {}]
  ));
  assert.deepEqual(Object.keys(pruned).sort(), ['nodal:a@1', 'nodal:b@1']);
});
