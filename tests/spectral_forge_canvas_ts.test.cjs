'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require('../tools/ts_module.cjs');

function loadCanvasModule() {
  const code = compileOne(path.join(ROOT, 'src/ts/forge/spectralForgeCanvas.ts'));
  const ctx = vm.createContext({
    Math,
    Number,
    Object,
    Array,
    Set,
    Float32Array,
  });
  vm.runInContext(code, ctx);
  return ctx.__XenTs_spectralForgeCanvas;
}

const C = loadCanvasModule();

function makeCanvas(width, height) {
  const data = new Float32Array(width * height);
  const grainData = new Float32Array(width * height);
  grainData.fill(0.5);
  return { width, height, data, grainData };
}

test('cell access, grain weighted averaging, clone/restore, and bilinear sampling', () => {
  const cv = makeCanvas(8, 6);
  C.applyCell(cv, 3, 2, 0.4, false, 0.9);
  assert.ok(Math.abs(C.getCell(cv, 3, 2) - 0.4) < 1e-6);
  assert.ok(Math.abs(C.getGrainCell(cv, 3, 2) - 0.9) < 1e-6);

  // Blending another dab averages grain weighted by amplitude
  C.applyCell(cv, 3, 2, 0.4, false, 0.1);
  assert.ok(Math.abs(C.getCell(cv, 3, 2) - 0.8) < 1e-6);
  assert.ok(Math.abs(C.getGrainCell(cv, 3, 2) - 0.5) < 1e-6);

  // Bilinear sample at midpoint between (3,2)=0.8 and (4,2)=0
  assert.ok(Math.abs(C.sampleBilinear(cv.data, 8, 6, 3.5, 2, 0) - 0.4) < 1e-6);

  // Clone and restore roundtrip
  const snap = C.cloneCanvasData(cv);
  C.clearCanvas(cv);
  assert.equal(C.getCell(cv, 3, 2), 0);
  C.restoreCanvasData(cv, snap);
  assert.ok(Math.abs(C.getCell(cv, 3, 2) - 0.8) < 1e-6);
});

test('brushes, Bresenham drawBrushLine, harmonic brush, formant stamp, copy/cut/paste stamp', () => {
  const cv = makeCanvas(40, 32);
  C.drawBrushLine(cv, 4, 16, 16, 16, 3, 0.5, 0.8, 'brush', false, 0.3, 0.7);
  assert.ok(C.getCell(cv, 4, 16) > 0.4);
  assert.ok(C.getCell(cv, 16, 16) > 0.4);

  const cut = C.cutCanvasRegion(cv, 3, 14, 6, 5);
  assert.equal(C.getCell(cv, 4, 16), 0, 'cut clears destination');
  assert.ok(cut.data[2 * 6 + 1] > 0.4, 'cut preserves copied data');

  const bounds = C.computeStampBounds(cut, { scaleX: 1, scaleY: 1, rotation: Math.PI / 4 });
  assert.ok(bounds.outW >= cut.width && bounds.outH >= cut.height);
  C.pasteTransformedStamp(cv, 28, 16, cut, 1, false, { scaleX: 1, scaleY: 1, rotation: 0 });
  assert.ok(C.getCell(cv, 28, 16) > 0.3, 'paste writes stamp energy at target');

  // Harmonic brush & formant stamp with simple linear freq axis
  const rowToHz = (row, h) => 100 + (h - 1 - row) * 100;
  const hzToRow = (hz, h) => h - 1 - (hz - 100) / 100;
  const cv2 = makeCanvas(32, 32);
  C.applyHarmonicBrushDab(cv2, 10, 28, 2, 0.6, 0.8, 2, 0.5, 32, rowToHz, hzToRow, false, 0.6);
  assert.ok(C.getCell(cv2, 10, 28) > 0.5);
  // 2nd harmonic of 400 Hz -> 800 Hz -> row 24
  assert.ok(C.getCell(cv2, 10, 24) > 0.2);

  C.applyFormantStampDab(cv2, 20, 16, 'a', 0.5, 32, rowToHz, hzToRow, 4, false, 0.5);
  assert.ok(cv2.data.some((v) => v > 0.1));
});

test('smudge, blur/sharpen, and morph reuse scratch buffers without reallocating', () => {
  const cv = makeCanvas(36, 30);
  for (let y = 10; y <= 20; y++) {
    for (let x = 12; x <= 24; x++) {
      C.setCell(cv, x, y, 0.85);
      C.setGrainCell(cv, x, y, 0.75);
    }
  }

  C.applySmudgeDab(cv, 18, 15, 5, 0.7, 2, -1, 0.3);
  const smudgeRef = cv._smudgeScratch;
  assert.ok(smudgeRef && smudgeRef.y instanceof Float32Array);
  C.applySmudgeDab(cv, 19, 15, 5, 0.7, 1, 0, 0.3);
  assert.equal(cv._smudgeScratch, smudgeRef, 'smudge reuses scratch buffer');

  C.applyBlurSharpenDab(cv, 18, 15, 5, 0.6, 0.5, false);
  const blurRef = cv._blurScratch;
  assert.ok(blurRef && blurRef.y instanceof Float32Array);
  C.applyBlurSharpenDab(cv, 18, 15, 4, 0.6, 0.5, true);
  assert.equal(cv._blurScratch, blurRef, 'blur/sharpen reuses scratch buffer');

  C.applyMorphDab(cv, 18, 15, 6, 0.8, 'twirlCW', 0, 0);
  const morphRef = cv._morphScratch;
  assert.ok(morphRef && morphRef.y instanceof Float32Array);
  C.applyMorphDab(cv, 18, 15, 6, 0.8, 'pinch', 0, 0);
  assert.equal(cv._morphScratch, morphRef, 'morph reuses scratch buffer');
});

test('workspace selection, unique project names, float32 coercion, and stamp serialization helpers', () => {
  assert.deepEqual(
    {
      ...C.normalizeSelectionRect({
        anchorUnit: 8,
        headUnit: 2,
        anchorChannelIndex: 5,
        headChannelIndex: 1,
      }),
    },
    { startUnit: 2, endUnit: 8, startChannelIndex: 1, endChannelIndex: 5 }
  );

  assert.equal(
    C.nextUniqueProjectName([{ name: 'Project 1' }, { name: 'Project 2' }, { name: 'Custom' }]),
    'Project 3'
  );

  const coerced = C.coerceFloat32Array({ 2: 0.75, 0: 0.25, bad: 9, 1: 0.5 });
  assert.equal(coerced.length, 3);
  assert.ok(Math.abs(coerced[0] - 0.25) < 1e-6);
  assert.ok(Math.abs(coerced[1] - 0.5) < 1e-6);
  assert.ok(Math.abs(coerced[2] - 0.75) < 1e-6);

  const hydrated = C.hydrateCustomStampEntry({
    id: 'st-1',
    name: 'Test',
    createdAt: 100,
    updatedAt: 200,
    width: 2,
    height: 2,
    data: new Float32Array([0.1, 0.2, 0.3, 0.4]),
    grainData: new Float32Array([0.5, 0.5, 0.5, 0.5]),
  });
  const serialized = C.serializeCustomStampEntry(hydrated);
  assert.equal(serialized.id, 'st-1');
  assert.equal(serialized.data.length, 4);
  assert.notEqual(serialized.data, hydrated.stamp.data, 'serialization clones Float32Array');
});
