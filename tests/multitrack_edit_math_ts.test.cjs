'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/multitrack/multitrackEditMath.ts');
const PANELS_CONSUMER_PATH = path.join(ROOT, 'src/post-oct/032b-xen-room-multitrack-ui-panels.js');
const MAIN_CONSUMER_PATH = path.join(ROOT, 'src/post-oct/032-xen-room-multitrack.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'multitrackEditMath.ts' });
  return sandbox.__XenTs_multitrackEditMath;
}

const M = loadModule();

test('multitrackEditMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|AudioContext|CanvasRenderingContext2D|localStorage)\b/.test(stripped),
    false,
    'module must remain pure'
  );
});

test('multitrackEditMath: manifest placement and bare consumer bridge', () => {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-020b-xen-room-multitrack');
  assert.ok(sec, 'js-020b-xen-room-multitrack section must exist');
  const tsIdx = sec.files.indexOf('src/ts/multitrack/multitrackEditMath.ts');
  const pIdx = sec.files.indexOf('src/post-oct/032b-xen-room-multitrack-ui-panels.js');
  const mIdx = sec.files.indexOf('src/post-oct/032-xen-room-multitrack.js');
  assert.ok(tsIdx >= 0 && pIdx > tsIdx && mIdx > pIdx, 'TS module must precede both Multitrack UI files');

  const panelSrc = fs.readFileSync(PANELS_CONSUMER_PATH, 'utf8');
  const mainSrc = fs.readFileSync(MAIN_CONSUMER_PATH, 'utf8');
  assert.ok(panelSrc.includes('const _me=__XenTs_multitrackEditMath;'));
  assert.equal(panelSrc.includes('globalThis.__XenTs_multitrackEditMath'), false);
  assert.equal(mainSrc.includes('globalThis.__XenTs_multitrackEditMath'), false);
});

test('rail viewport math: computeRailAxisView, computeRailThumbPercent, stepRailViewportByKey, computeWheelZoomViewport', () => {
  const view = M.computeRailAxisView(200, 400, 50, 32);
  assert.deepEqual({ ...view }, { start: 4, visible: 8, total: 32, minVisible: 1 });

  const thumb = M.computeRailThumbPercent(view);
  assert.deepEqual({ ...thumb }, { offsetPct: 12.5, sizePct: 25 });

  assert.deepEqual({ ...M.stepRailViewportByKey(view, 'ArrowRight', false, 4, 'x') }, { start: 8, visible: 8 });
  assert.deepEqual({ ...M.stepRailViewportByKey(view, 'Home', false, 4, 'x') }, { start: 0, visible: 8 });
  assert.deepEqual({ ...M.stepRailViewportByKey(view, 'End', false, 4, 'x') }, { start: 24, visible: 8 });
  assert.equal(M.stepRailViewportByKey(view, 'Enter', false, 4, 'x'), 'fit');
  assert.equal(M.stepRailViewportByKey(view, 'KeyA', false, 4, 'x'), null);

  const zoomedIn = M.stepRailViewportByKey(view, '+', false, 4, 'x');
  assert.ok(zoomedIn.visible < view.visible);

  const anchor = view.start + 0.5 * view.visible;
  const wheelZoom = M.computeWheelZoomViewport(view, 0.5, -200);
  assert.ok(wheelZoom.visible < view.visible);
  const newAnchor = wheelZoom.start + 0.5 * wheelZoom.visible;
  assert.ok(Math.abs(newAnchor - anchor) < 1e-6, 'wheel zoom must preserve beat under pointer');
});

test('snapMultitrackBeat & magnetizeBeatToBar', () => {
  assert.equal(M.snapMultitrackBeat(1.37, true, 4), 1.25);
  assert.equal(M.snapMultitrackBeat(1.3746, false, 4), 1.375);
  assert.equal(M.magnetizeBeatToBar(3.95, true, 4, 4, 100), 4, 'within 8px of bar 4 snaps to bar');
  assert.equal(M.magnetizeBeatToBar(3.7, true, 4, 4, 100), 3.75, 'beyond 8px falls back to grid snap');
});

test('createAutomationAxisMapper & findNearestAutomationPoint: linear and log curves', () => {
  const lin = M.createAutomationAxisMapper({ min: 0, max: 2, log: false }, 100, 10);
  assert.equal(lin.yOf(2), 10);
  assert.equal(lin.yOf(0), 90);
  assert.ok(Math.abs(lin.vOf(50) - 1) < 1e-6);

  const log = M.createAutomationAxisMapper({ min: 20, max: 2000, log: true }, 100, 10);
  const y200 = log.yOf(200);
  assert.ok(Math.abs(y200 - 50) < 1e-6, 'geometric midpoint 200 Hz sits at canvas vertical center');
  assert.ok(Math.abs(log.vOf(y200) - 200) < 1e-5);

  const pts = [
    { b: 0, v: 0 },
    { b: 2, v: 1 },
    { b: 4, v: 2 },
  ];
  assert.equal(M.findNearestAutomationPoint(pts, 203, 52, 100, lin.yOf, 12), 1);
  assert.equal(M.findNearestAutomationPoint(pts, 300, 10, 100, lin.yOf, 12), -1);
});

test('clip editing: bounds, warp patch, split pair, crossfade patches, loudness gain, warp summary', () => {
  assert.deepEqual({ ...M.computeClipGroupBounds([]) }, { a: 0, b: 0 });
  assert.deepEqual(
    {
      ...M.computeClipGroupBounds([
        { startBeat: 4, lenBeats: 2 },
        { startBeat: 1, lenBeats: 3 },
      ]),
    },
    { a: 1, b: 6 }
  );

  const wp = M.computeClipWarpPatch(undefined, 4, 1, 2);
  assert.deepEqual({ ...wp }, { stretch: 2, lenBeats: 8, inBeat: 2, repeats: undefined });
  const reset = M.computeClipWarpPatch(2, 8, 2, 1);
  assert.equal(reset.stretch, undefined);
  assert.equal(reset.lenBeats, 4);
  assert.equal(reset.inBeat, 1);

  const clip = { id: 'c1', startBeat: 2, inBeat: 0.5, lenBeats: 4, fadeIn: 0.2, fadeOut: 0.3 };
  assert.equal(M.buildClipSplitPair(clip, 2, 'c2'), null);
  assert.equal(M.buildClipSplitPair(clip, 6, 'c2'), null);
  const split = M.buildClipSplitPair(clip, 3.5, 'c2');
  assert.equal(split.left.lenBeats, 1.5);
  assert.equal(split.left.fadeOut, 0);
  assert.equal(split.right.id, 'c2');
  assert.equal(split.right.startBeat, 3.5);
  assert.equal(split.right.inBeat, 2);
  assert.equal(split.right.lenBeats, 2.5);
  assert.equal(split.right.fadeIn, 0);

  const cf = M.computeTrackCrossfadePatches(
    { id: 'mid', startBeat: 3, lenBeats: 4 },
    [
      { id: 'mid', startBeat: 3, lenBeats: 4 },
      { id: 'prev', startBeat: 0, lenBeats: 4 }, // overlap = 1 beat
      { id: 'nested', startBeat: 4, lenBeats: 1 }, // inside mid -> ignored
      { id: 'next', startBeat: 4.5, lenBeats: 4 }, // overlap = 2.5 beats (> half of 4 -> capped)
    ]
  );
  assert.equal(cf.count, 2);
  assert.equal(cf.capped, true);
  assert.deepEqual({ ...cf.patches.prev }, { fadeOut: 1, fadeOutShape: 'eq' });
  assert.deepEqual({ ...cf.patches.mid }, { fadeIn: 1, fadeInShape: 'eq', fadeOut: 2.5, fadeOutShape: 'eq' });
  assert.deepEqual({ ...cf.patches.next }, { fadeIn: 2.5, fadeInShape: 'eq' });

  assert.deepEqual({ ...M.computeClipLoudnessGain(Number.NEGATIVE_INFINITY, -18) }, { silent: true });
  const g1 = M.computeClipLoudnessGain(-24, -18);
  assert.ok(Math.abs(g1.gain - 1.995) < 0.01 && g1.capped === false);
  const g2 = M.computeClipLoudnessGain(-36, -18);
  assert.equal(g2.gain, 2);
  assert.equal(g2.capped, true);

  assert.equal(
    M.formatClipWarpSummary(1.5, true, 'grain', 120, 'granular'),
    'stretched ×1.5 · reversed · pitch kept · +120 ct · granular ready'
  );
  assert.equal(M.formatClipWarpSummary(1, false, undefined, 0, ''), '');
});

test('track FX filter slider helpers: invertible log mapping and off-endpoints', () => {
  assert.equal(M.fxSliderToLowCutHz(0.002), 0);
  assert.equal(M.fxSliderToHighCutHz(0.998), 20000);
  const pos = M.computeTrackFxFilterSliderPos(200, 2000);
  assert.ok(Math.abs(pos.lowCutPos - 0.5) < 1e-6);
  assert.ok(Math.abs(pos.highCutPos - 0.5) < 1e-6);
  assert.equal(M.fxSliderToLowCutHz(pos.lowCutPos), 200);
  assert.equal(M.fxSliderToHighCutHz(pos.highCutPos), 2000);
});
