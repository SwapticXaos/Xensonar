'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const TS_FILE = path.join(ROOT, 'src/ts/melodic/canonicalViewportAndWheelMath.ts');
const CONSUMER_FILE = path.join(ROOT, 'src/rooms/06_canonical_room_controller.js');
const MANIFEST_FILE = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(TS_FILE);
  const sandbox = { globalThis: {}, Math, Number, String };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'canonicalViewportAndWheelMath.ts' });
  assert.ok(sandbox.__XenTs_canonicalViewportAndWheelMath, 'module global must exist');
  return sandbox.__XenTs_canonicalViewportAndWheelMath;
}

const plain = (v) => JSON.parse(JSON.stringify(v));

test('canonicalViewportAndWheelMath.ts hygiene, manifest ordering, and bare consumer wiring', () => {
  const src = fs.readFileSync(TS_FILE, 'utf8');
  assert.doesNotMatch(src, /:\s*any\b|\bas\s+any\b|<any>/, 'must not use any');
  assert.doesNotMatch(src, /\b(document|window|HTMLElement|AudioContext|CanvasRenderingContext2D|globalThis)\b/);
  for (const [idx, line] of src.split('\n').entries()) {
    assert.ok(line.length <= 380, `line ${idx + 1} exceeds 380 chars`);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-018-xen-room-canonical');
  assert.ok(sec);
  const tsIdx = sec.files.indexOf('src/ts/melodic/canonicalViewportAndWheelMath.ts');
  const jsIdx = sec.files.indexOf('src/rooms/06_canonical_room_controller.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede 06_canonical_room_controller.js');

  const consumer = fs.readFileSync(CONSUMER_FILE, 'utf8');
  assert.match(consumer, /\b__XenTs_canonicalViewportAndWheelMath\b/);
  assert.doesNotMatch(consumer, /globalThis\.__XenTs_canonicalViewportAndWheelMath/);
});

test('horizontal and vertical overview drag/jump creation clamps bounds cleanly', () => {
  const M = loadModule();

  const hDrag = M.createHorizontalOverviewDrag('resize-left', 120, 8, 24, 16, 64, 100, 0);
  assert.equal(hDrag.mode, 'resize-left');
  assert.equal(hDrag.rectWidth, 1);
  assert.equal(hDrag.startUnit, 8);
  assert.equal(hDrag.endUnit, 24);

  // Horizontal jump centered at 50% of overview -> startUnit = 32 - 8 = 24
  const hJump = M.createHorizontalOverviewJump(200, 16, 64, 100, 200);
  assert.equal(hJump.mode, 'move');
  assert.equal(hJump.startUnit, 24);
  assert.equal(hJump.endUnit, 40);

  // Clamped at right edge
  const hJumpEnd = M.createHorizontalOverviewJump(500, 16, 64, 100, 200);
  assert.equal(hJumpEnd.startUnit, 48);
  assert.equal(hJumpEnd.endUnit, 64);

  const vDrag = M.createVerticalOverviewDrag('move', 80, 4, 16, 12, 36, 20, 0);
  assert.equal(vDrag.rectHeight, 1);
  assert.equal(vDrag.startLine, 4);

  // Vertical jump centered at 50% -> startLine = 18 - 6 = 12
  const vJump = M.createVerticalOverviewJump(120, 12, 36, 20, 200);
  assert.equal(vJump.startLine, 12);
  assert.equal(vJump.endLine, 24);
});

test('loop composer wheel anchor projection and Y-zoom / X-zoom / X-pan updates', () => {
  const M = loadModule();

  const an = M.computeLoopComposerWheelAnchors(
    550, 250, // clientX, clientY
    50, 50, 1000, 400, // rect
    1000, 400, // canvas
    100, 25, // gutterW, cellW
    8, // scrollStartX
    40, 360, // bodyTop, bodyBottom
    4, 12 // scrollStartY, visibleLinesY
  );
  assert.ok(Math.abs(an.anchorNormX - 400 / 900) < 1e-9);
  assert.ok(Math.abs(an.anchorUnitX - (8 + 400 / 25)) < 1e-9);
  assert.ok(Math.abs(an.anchorNormY - 0.5) < 1e-9);
  assert.ok(Math.abs(an.anchorLineY - 9.5) < 1e-9);

  // Shift + wheel up zooms Y in and keeps anchor aligned
  const yUp = M.computeLoopComposerWheelUpdate(true, 0, -100, 2, 0.25, 1, 64, 36, 6, 25, an.anchorNormX, an.anchorUnitX, an.anchorNormY, an.anchorLineY);
  assert.equal(yUp.axis, 'y');
  assert.ok(yUp.zoomY > 1.1 && yUp.zoomY <= 12);
  assert.ok(yUp.scrollY >= 0 && yUp.scrollY <= 1);

  // Wheel up without shift zooms X in
  const xZoom = M.computeLoopComposerWheelUpdate(false, 0, -100, 2, 0.25, 1, 64, 36, 6, 25, an.anchorNormX, an.anchorUnitX, an.anchorNormY, an.anchorLineY);
  assert.equal(xZoom.axis, 'x-zoom');
  assert.ok(Math.abs(xZoom.zoom - 2.22) < 1e-9);
  assert.ok(xZoom.scrollX >= 0 && xZoom.scrollX <= 1);

  // Horizontal trackpad delta pans X without altering zoom
  const xPan = M.computeLoopComposerWheelUpdate(false, 100, 10, 2, 0.25, 1, 64, 36, 6, 25, an.anchorNormX, an.anchorUnitX, an.anchorNormY, an.anchorLineY);
  assert.equal(xPan.axis, 'x-pan');
  assert.equal(xPan.zoom, undefined);
  assert.ok(xPan.scrollX > 0.25);
});

test('stamp transform hotkey matching, key action dispatch, and wheel scale clamping', () => {
  const M = loadModule();

  assert.equal(M.isStampTransformHotkey('Escape', 'Escape'), true);
  assert.equal(M.isStampTransformHotkey('Q', 'KeyQ'), true);
  assert.equal(M.isStampTransformHotkey('ArrowUp', 'ArrowUp'), true);
  assert.equal(M.isStampTransformHotkey('z', 'KeyZ'), false);

  assert.deepEqual(plain(M.computeStampKeyAction('Escape', 'Escape', false)), { kind: 'escape' });
  assert.deepEqual(plain(M.computeStampKeyAction('r', 'KeyR', false)), { kind: 'phase-selecting' });
  assert.equal(M.computeStampKeyAction('Enter', 'Enter', false), null);
  assert.deepEqual(plain(M.computeStampKeyAction('Enter', 'Enter', true)), { kind: 'phase-stamping' });
  assert.deepEqual(plain(M.computeStampKeyAction('q', 'KeyQ', true)), { kind: 'rotate', delta: -Math.PI / 32 });
  assert.deepEqual(plain(M.computeStampKeyAction('e', 'KeyE', true)), { kind: 'rotate', delta: Math.PI / 32 });
  assert.deepEqual(plain(M.computeStampKeyAction('ArrowRight', 'ArrowRight', true)), { kind: 'scale-x', sign: 1, key: 'arrowright' });
  assert.deepEqual(plain(M.computeStampKeyAction('ArrowDown', 'ArrowDown', true)), { kind: 'scale-y', sign: -1, key: 'arrowdown' });

  assert.equal(M.clampStampScale(0.05), 0.2);
  assert.equal(M.clampStampScale(10), 4);
  assert.ok(Math.abs(M.computeStampWheelScale(1, -100) - 1.085) < 1e-12);
  assert.equal(M.computeStampWheelScale(3.9, -100), 4);
  assert.equal(M.computeStampWheelScale(0.21, 100), 0.2);
});
