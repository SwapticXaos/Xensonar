'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/wave/waveOverlayGeometryMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/post-oct/015d-xen-wave-ui-overlays-and-edits-w01.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Float32Array,
    Error
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'waveOverlayGeometryMath.ts' });
  return sandbox.__XenTs_waveOverlayGeometryMath;
}

const M = loadModule();
const plain = (v) => JSON.parse(JSON.stringify(v));

test('waveOverlayGeometryMath: zero-any, zero-DOM, zero-WebAudio hygiene & wiring', () => {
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

  const consumer = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.match(consumer, /__XenTs_waveOverlayGeometryMath/);
  assert.equal(/globalThis\.__XenTs_waveOverlayGeometryMath/.test(consumer), false);

  const manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/wave/waveOverlayGeometryMath.ts"');
  const uiIdx = manifest.indexOf('"src/post-oct/015d-xen-wave-ui-w01.js"');
  assert.ok(tsIdx > 0 && uiIdx > tsIdx, 'waveOverlayGeometryMath.ts must load before 015d-xen-wave-ui-w01.js');
});

test('waveOverlayGeometryMath: stereo L/R channel hit-testing respects handle guards', () => {
  const vp = { start: 0, end: 1000 };
  const sel = { start: 300, end: 700 };
  assert.equal(M.hitTestWaveformChannel(30, 10, 600, 200, 2, false, false, 1000, vp, sel), 'L');
  assert.equal(M.hitTestWaveformChannel(30, 110, 600, 200, 2, false, false, 1000, vp, sel), 'R');
  assert.equal(M.hitTestWaveformChannel(30, 60, 600, 200, 2, false, false, 1000, vp, sel), null);
  assert.equal(M.hitTestWaveformChannel(10, 10, 600, 200, 2, false, false, 1000, vp, sel), null);
  assert.equal(M.hitTestWaveformChannel(30, 10, 600, 200, 1, false, false, 1000, vp, sel), null);
  assert.equal(M.hitTestWaveformChannel(30, 10, 600, 200, 2, true, false, 1000, vp, sel), null);

  assert.equal(
    M.hitTestWaveformChannel(30, 10, 600, 200, 2, false, false, 1000, vp, { start: 50, end: 700 }),
    null
  );
  assert.equal(
    M.hitTestWaveformChannel(30, 10, 600, 200, 2, false, true, 1000, { start: 50, end: 800 }, sel),
    null
  );
});

test('waveOverlayGeometryMath: detail & overview resize bounds and edge zone math', () => {
  assert.deepEqual(plain(M.computeDetailBitmapHeight(200, 1200, 600)), { pxCss: 200, pixels: 400 });
  assert.deepEqual(plain(M.computeDetailBitmapHeight(50, 1200, 1200)), { pxCss: 124, pixels: 124 });
  assert.deepEqual(plain(M.computeDetailBitmapHeight(1200, 1200, 1200)), { pxCss: 900, pixels: 900 });

  assert.deepEqual(plain(M.computeOverviewHeightBounds(1200, 1200)), { defaultH: 102, minH: 34, maxH: 102 });
  assert.deepEqual(plain(M.computeOverviewHeightBounds(null, 1200)), { defaultH: 102, minH: 34, maxH: 102 });
  assert.equal(M.computeOverviewEdgeZone(34), 10);
  assert.equal(M.computeOverviewEdgeZone(20), 7);
  assert.equal(M.isNearOverviewBottomEdge(95, 100, 34), true);
  assert.equal(M.isNearOverviewBottomEdge(80, 100, 34), false);

  assert.deepEqual(plain(M.computeOverviewResizeResult(102, 102, 1200, 1200)), {
    overviewScale: null,
    cssHeight: '',
    bitmapHeight: 102
  });
  assert.deepEqual(plain(M.computeOverviewResizeResult(51, 102, 1200, 600)), {
    overviewScale: 0.5,
    cssHeight: '51px',
    bitmapHeight: 102
  });
});

test('waveOverlayGeometryMath: meter and detail selection pointer region hit-testing', () => {
  const viewport = { start: 0, end: 1000 };
  const selection = { start: 200, end: 600 };
  assert.equal(M.hitTestMeterSelectionRegion(120, 600, viewport, selection), 'resize-left');
  assert.equal(M.hitTestMeterSelectionRegion(360, 600, viewport, selection), 'resize-right');
  assert.equal(M.hitTestMeterSelectionRegion(240, 600, viewport, selection), 'move');
  assert.equal(M.hitTestMeterSelectionRegion(500, 600, viewport, selection), null);

  assert.equal(
    M.hitTestDetailSelectionRegion(120, 80, 600, 200, viewport, selection, { top: 0, bottom: 1 }, null, false),
    'resize-left'
  );
  assert.equal(
    M.hitTestDetailSelectionRegion(240, 3, 600, 200, viewport, selection, { top: 0, bottom: 1 }, null, false),
    'move'
  );
  assert.equal(
    M.hitTestDetailSelectionRegion(240, 100, 600, 200, viewport, selection, { top: 0, bottom: 1 }, 'resize-end', true),
    'resize-right'
  );
});

test('waveOverlayGeometryMath: overlay bounds, ghost slices, waveform column sampler, golden edge & FX remap', () => {
  assert.equal(M.computeSelectionOverlayBounds(5, 6, 0, 4, 400, 200, null), null);
  assert.deepEqual(plain(M.computeSelectionOverlayBounds(1, 3, 0, 4, 400, 200, { top: 0.5, bottom: 1 })), {
    x: 100,
    end: 300,
    y: 100,
    laneH: 100
  });

  assert.deepEqual(Array.from(M.resolveGhostChannelIndices('all', 2)), [0, 1]);
  assert.deepEqual(Array.from(M.resolveGhostChannelIndices('R', 2)), [1]);
  assert.deepEqual(Array.from(M.resolveGhostChannelIndices('L', 2)), [0]);

  const slices = plain(
    M.computeSpectralGhostSlices(1000, 1000, 1000, 400, 200, 0, 4, 150, 250, 0, 200, 2, [0, 1], [0, 1])
  );
  assert.equal(slices.length, 2);
  assert.deepEqual(slices[0], { srcX: 100, srcY: 0, srcW: 100, srcH: 100, dstX: 150, dstY: 0, dstW: 100, dstH: 100 });
  assert.deepEqual(slices[1], { srcX: 100, srcY: 100, srcW: 100, srcH: 100, dstX: 150, dstY: 100, dstW: 100, dstH: 100 });

  const pcm = new Float32Array([0, 0.25, -0.75, 0.5, -0.1, 0.8]);
  assert.deepEqual(plain(M.sampleWaveformGhostColumn(pcm, 1, 4, 0, 1)), { min: -0.75, max: 0.5 });

  const edge = plain(
    M.computeGoldenInsertEdgeState('insert-right', 1, 2, 100, 200, 0, 4, 400, true, 150, 250)
  );
  assert.equal(edge.edgeSec, 2);
  assert.equal(edge.edgeVisible, true);
  assert.equal(edge.edgeX, 200);
  assert.equal(edge.edgeRatio, 0.5);
  assert.equal(edge.blocked, true);

  const remapped = plain(
    M.remapAutomationPointsToRange(
      [
        { frame: 100, value: 0.2 },
        { frame: 200, value: 0.8 }
      ],
      100,
      201,
      500,
      701
    )
  );
  assert.deepEqual(remapped, [
    { frame: 500, value: 0.2 },
    { frame: 700, value: 0.8 }
  ]);
});
