'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'mix', '03_quick_menu__after_eq-core__after_eq-ui.js'),
  'utf8'
);
const start = src.indexOf('function __xenClampDockOffset(');
const endMatch = start >= 0 ? src.slice(start).match(/if\s*\(\s*typeof\s+globalThis\s*!==\s*["']undefined["']\s*\)\s*globalThis\.__xenClampDockOffset/) : null;
const end = endMatch ? start + endMatch.index : -1;
assert.ok(start >= 0 && end > start, '__xenClampDockOffset markers found');
const __xenClampDockOffset = new Function(src.slice(start, end) + '\nreturn __xenClampDockOffset;')();

test('Quickrack (left handle) saved on wide screen is clamped back on-screen on narrower viewport', () => {
  const baseRect = { left: 1058, top: 198, width: 210, height: 376 };
  const clamped = __xenClampDockOffset({
    dx: -1450, dy: 0, baseRect,
    vw: 1280, vh: 800, scrollY: 0, docHeight: 2000,
    isFixed: false, handleSide: 'left', mode: 'reclamp'
  });
  const finalLeft = baseRect.left + clamped.dx;
  assert.ok(finalLeft >= 38, `expected finalLeft >= 38 so left wood handle stays reachable, got ${finalLeft}`);
  assert.ok(finalLeft <= 1280 - 96, `expected finalLeft <= 1184, got ${finalLeft}`);
});

test('Quickrack saved with negative dy (e.g. from swapped mode) never disappears above top of document', () => {
  const baseRect = { left: 1058, top: 198, width: 210, height: 376 };
  const clamped = __xenClampDockOffset({
    dx: 0, dy: -600, baseRect,
    vw: 1280, vh: 800, scrollY: 0, docHeight: 2000,
    isFixed: false, handleSide: 'left', mode: 'reclamp'
  });
  const finalTop = baseRect.top + clamped.dy;
  assert.equal(finalTop, 8);
});

test('Quickrack saved with large positive dy is clamped into visible viewport on load (scrollY=0)', () => {
  const baseRect = { left: 1058, top: 198, width: 210, height: 376 };
  const clamped = __xenClampDockOffset({
    dx: 0, dy: 900, baseRect,
    vw: 1280, vh: 800, scrollY: 0, docHeight: 2400,
    isFixed: false, handleSide: 'left', mode: 'reclamp'
  });
  const finalTop = baseRect.top + clamped.dy;
  assert.equal(finalTop, 800 - 84);
});

test('Absolute Quickrack stays put during resize while page is scrolled down', () => {
  // Base docTop = 198, user scrolled down 1200px so viewport rect.top = 198 - 1200 = -1002
  const baseRect = { left: 1058, top: -1002, width: 210, height: 376 };
  const clamped = __xenClampDockOffset({
    dx: -100, dy: -50, baseRect,
    vw: 1280, vh: 800, scrollY: 1200, docHeight: 2600,
    isFixed: false, handleSide: 'left', mode: 'reclamp'
  });
  assert.deepEqual(clamped, { dx: -100, dy: -50 });
});

test('Fixed-mode Quickrack (<1024px) clamps strictly to viewport bounds', () => {
  const baseRect = { left: 736, top: 254, width: 158, height: 376 };
  const clamped = __xenClampDockOffset({
    dx: 500, dy: 800, baseRect,
    vw: 900, vh: 700, scrollY: 400, docHeight: 2400,
    isFixed: true, handleSide: 'left', mode: 'reclamp'
  });
  assert.equal(baseRect.left + clamped.dx, 900 - 96);
  assert.equal(baseRect.top + clamped.dy, 700 - 84);
});

test('One-Shot Fills (right handle) keeps mirrored handle and dock inside viewport', () => {
  const baseRect = { left: 12, top: 320, width: 210, height: 220 };
  const farRight = __xenClampDockOffset({
    dx: 5000, dy: -1000, baseRect,
    vw: 1280, vh: 800, scrollY: 0, docHeight: 2000,
    isFixed: false, handleSide: 'right', mode: 'reclamp'
  });
  assert.equal(baseRect.left + farRight.dx, 1280 - 210 - 34);
  assert.equal(baseRect.top + farRight.dy, 8);
});
