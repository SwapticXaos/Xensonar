'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeEventTarget() {
  const map = new Map();
  return {
    addEventListener(type, fn, cap) {
      const k = `${type}:${!!cap}`;
      if (!map.has(k)) map.set(k, new Set());
      map.get(k).add(fn);
    },
    removeEventListener(type, fn, cap) {
      const k = `${type}:${!!cap}`;
      map.get(k)?.delete(fn);
    },
    dispatch(type, ev, cap = true) {
      const k = `${type}:${!!cap}`;
      if (ev && !ev.currentTarget) ev.currentTarget = this;
      for (const fn of [...(map.get(k) || [])]) fn(ev);
    },
    _listeners: map,
  };
}

function makeMockCanvas(w, h, rectObj) {
  const et = makeEventTarget();
  const rect = { left: 0, top: 0, width: w, height: h, right: w, bottom: h, ...(rectObj || {}) };
  return {
    ...et,
    width: w,
    height: h,
    isConnected: true,
    dataset: {},
    style: {},
    classList: { toggle() {}, add() {}, remove() {} },
    closest() { return null; },
    getBoundingClientRect() {
      const curH = this.style.height ? parseFloat(this.style.height) : rect.height;
      return { left: rect.left, top: rect.top, width: rect.width, height: curH, right: rect.left + rect.width, bottom: rect.top + curH };
    },
  };
}

function loadWaveUiEnv(storedPrefs = null) {
  const winEt = makeEventTarget();
  const docEt = makeEventTarget();
  const storage = new Map();
  if (storedPrefs) storage.set('xensonar.waveEditor.view.v1', JSON.stringify(storedPrefs));
  let now = 1000;
  const ctx = {
    Math, Number, Array, Object, Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array,
    Map, Set, WeakMap, Promise, JSON, Date, RegExp, Error, TypeError, RangeError, String, Boolean,
    parseInt, parseFloat, isNaN, isFinite, console,
    performance: { now: () => now },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: fn => { fn(now); return 1; },
    cancelAnimationFrame() {},
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k),
    },
    addEventListener: winEt.addEventListener.bind(winEt),
    removeEventListener: winEt.removeEventListener.bind(winEt),
    dispatchEvent() { return true; },
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    dispatchWindow: winEt.dispatch.bind(winEt),
    document: {
      ...docEt,
      hidden: false,
      createElement: () => ({
        setAttribute() {}, getAttribute() { return null; }, append() {}, replaceChildren() {},
        addEventListener() {}, removeEventListener() {}, remove() {},
        querySelector() { return null; }, querySelectorAll() { return []; },
        dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} },
      }),
      querySelector: () => null,
      documentElement: { dataset: {} },
    },
    _storage: storage,
    _setNow: t => { now = t; },
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const rel of [
    'src/audio/00_dsp_primitives.js',
    'src/post-oct/015-xen-wave-editor-w01-modules.js',
    'src/post-oct/015d-xen-wave-ui-w01.js',
  ]) {
    vm.runInContext(rel === 'src/post-oct/015d-xen-wave-spaint-w01.js' ? require('./helpers/load_section.cjs').readSpaintMain() : rel === 'src/post-oct/015d-xen-wave-ui-w01.js' ? require('./helpers/load_section.cjs').readWaveUiMain() : fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

function loadSpaintEnv() {
  const winEt = makeEventTarget();
  let now = 1000;
  const ctx = {
    Math, Number, Array, Object, Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array,
    Map, Set, WeakMap, Promise, JSON, Date, RegExp, Error, TypeError, RangeError, String, Boolean,
    parseInt, parseFloat, isNaN, isFinite, console,
    performance: { now: () => now },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: fn => { fn(now); return 1; },
    cancelAnimationFrame() {},
    document: {
      createElement: () => ({
        setAttribute() {}, getAttribute() { return null; }, append() {}, replaceChildren() {},
        addEventListener() {}, removeEventListener() {}, remove() {},
        querySelector() { return null; }, querySelectorAll() { return []; },
        getContext() {
          return {
            createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
            putImageData() {}, clearRect() {}, fillRect() {}, drawImage() {},
          };
        },
        dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} },
      }),
      documentElement: { dataset: {} },
      addEventListener() {}, removeEventListener() {},
    },
    addEventListener: winEt.addEventListener.bind(winEt),
    removeEventListener: winEt.removeEventListener.bind(winEt),
    dispatchWindow: winEt.dispatch.bind(winEt),
    _setNow: t => { now = t; },
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  vm.createContext(ctx);
  for (const rel of [
    'src/audio/00_dsp_primitives.js',
    'src/post-oct/015d-xen-wave-spaint-core-w01.js',
    'src/post-oct/015d-xen-wave-spaint-w01.js',
  ]) {
    vm.runInContext(rel === 'src/post-oct/015d-xen-wave-spaint-w01.js' ? require('./helpers/load_section.cjs').readSpaintMain() : rel === 'src/post-oct/015d-xen-wave-ui-w01.js' ? require('./helpers/load_section.cjs').readWaveUiMain() : fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

function makeRecordingCtx() {
  const ops = [];
  const noop = () => {};
  return {
    ops,
    save() { ops.push({ op: 'save' }); },
    restore() { ops.push({ op: 'restore' }); },
    beginPath() { ops.push({ op: 'beginPath' }); },
    rect(x, y, w, h) { ops.push({ op: 'rect', x, y, w, h }); },
    roundRect(x, y, w, h, r) { ops.push({ op: 'roundRect', x, y, w, h, r }); },
    clip() { ops.push({ op: 'clip' }); },
    arc(x, y, r) { ops.push({ op: 'arc', x, y, r }); },
    ellipse(x, y, rx, ry) { ops.push({ op: 'ellipse', x, y, rx, ry }); },
    translate(x, y) { ops.push({ op: 'translate', x, y }); },
    scale(x, y) { ops.push({ op: 'scale', x, y }); },
    rotate(a) { ops.push({ op: 'rotate', a }); },
    moveTo(x, y) { ops.push({ op: 'moveTo', x, y }); },
    lineTo(x, y) { ops.push({ op: 'lineTo', x, y }); },
    stroke() { ops.push({ op: 'stroke' }); },
    fill() { ops.push({ op: 'fill' }); },
    fillText(text, x, y) { ops.push({ op: 'fillText', text, x, y }); },
    measureText(text) { return { width: String(text).length * 6 }; },
    setLineDash: noop,
    createRadialGradient() { return { addColorStop: noop }; },
    quadraticCurveTo: noop,
    closePath: noop,
    drawImage: noop,
    strokeRect: noop,
  };
}

test('Overview bottom-edge resize handle shrinks smoothly down to ~1/3, never enlarges past default, persists, and resets on dblclick', () => {
  const ctx = loadWaveUiEnv();
  const sr = 48000;
  const samples = new Float32Array(sr);
  const source = { id: 'src1', sampleRate: sr, durationSec: 1, sourceAsset: { channelCount: 2, leftSamples: samples, rightSamples: samples, monoSamples: samples, sampleRate: sr } };
  const overviewCanvas = makeMockCanvas(1200, 102);
  const detailCanvas = makeMockCanvas(1200, 124);
  let viewChanges = 0;
  const detach = ctx.__XenWaveUIW01.attach({
    source,
    selection: { detailViewport: { startSec: 0, durationSec: 1 }, fineLoopRange: { startSec: 0, durationSec: 0.5 } },
    overviewCanvas,
    detailCanvas,
    onViewChange: () => { viewChanges++; },
  });

  assert.equal(overviewCanvas.dataset.xweOverviewResize, 'true', 'overview canvas marked resizable');

  // Hover near bottom edge -> sets edge flag
  overviewCanvas.dispatch('pointermove', { clientY: 98 });
  assert.equal(overviewCanvas.dataset.xweOverviewEdge, 'true', 'bottom edge hover activates ns-resize state');

  // Drag upward aggressively (-200px) -> clamps at ~1/3 of defaultH (102/3 = 34px)
  let prevented = false;
  overviewCanvas.dispatch('pointerdown', {
    button: 0, clientY: 99, pointerId: 7,
    preventDefault() { prevented = true; }, stopPropagation() {}, stopImmediatePropagation() {},
  });
  assert.equal(prevented, true);
  ctx.dispatchWindow('pointermove', { pointerId: 7, clientY: -100 });
  assert.equal(overviewCanvas.style.height, '34px', 'shrinks cleanly to 1/3 floor (34px)');
  ctx.dispatchWindow('pointerup', { pointerId: 7, clientY: -100 });
  assert.equal(overviewCanvas.height, 34, 'bitmap reallocates cleanly on pointerup');

  const saved = JSON.parse(ctx._storage.get('xensonar.waveEditor.view.v1'));
  assert.ok(saved.overviewScale >= 0.33 && saved.overviewScale <= 0.35, `persists overviewScale ~0.333 (got ${saved.overviewScale})`);
  assert.ok(viewChanges > 0, 'notifies host to redraw overview at compact height');

  // Drag downward far past default height (+300px) -> NEVER grows past defaultH (102px)
  overviewCanvas.dispatch('pointerdown', {
    button: 0, clientY: 32, pointerId: 8,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  ctx.dispatchWindow('pointermove', { pointerId: 8, clientY: 350 });
  assert.equal(overviewCanvas.style.height, '102px', 'never enlarges past default height');
  ctx.dispatchWindow('pointerup', { pointerId: 8, clientY: 350 });
  assert.equal(overviewCanvas.style.height, '', 'restores natural height at 100%');
  assert.equal(overviewCanvas.height, 102, 'restores default bitmap height 102');

  // Shrink halfway, then double-click bottom edge -> resets to default
  overviewCanvas.dispatch('pointerdown', {
    button: 0, clientY: 98, pointerId: 9,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  ctx.dispatchWindow('pointerup', { pointerId: 9, clientY: 58 });
  assert.equal(overviewCanvas.style.height, '62px');
  overviewCanvas.dispatch('dblclick', {
    clientY: 60, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  assert.equal(overviewCanvas.style.height, '', 'double-click resets overview to default height');
  assert.equal(overviewCanvas.height, 102);

  detach();
});

test('Enter toggles Play/Loop without key-repeat; Space NEVER triggers playback in Wave Editor or FWe when Wave Editor is open', () => {
  const ctx = loadWaveUiEnv();
  const sr = 48000;
  const samples = new Float32Array(sr);
  const source = { id: 'src2', sampleRate: sr, durationSec: 1, sourceAsset: { channelCount: 2, leftSamples: samples, rightSamples: samples, monoSamples: samples, sampleRate: sr } };
  const overviewCanvas = makeMockCanvas(1200, 102);
  const detailCanvas = makeMockCanvas(1200, 124);
  const detach = ctx.__XenWaveUIW01.attach({
    source,
    selection: { detailViewport: { startSec: 0, durationSec: 1 }, fineLoopRange: { startSec: 0, durationSec: 0.5 } },
    overviewCanvas,
    detailCanvas,
  });
  const ed = ctx.__XenWaveUIW01.getEditor(detailCanvas);
  ed.overlay = { contains: () => true, remove() {} };
  ed.dialog = { contains: () => true, querySelectorAll: () => [], remove() {} };
  let playCount = 0, stopCount = 0;
  ed.playSelection = () => { playCount++; ed.audioNode = { stop() {} }; };
  ed.stopAudio = () => { stopCount++; ed.audioNode = null; };

  const makeKey = (code, key, repeat) => ({
    code, key, repeat,
    target: detailCanvas,
    ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
    preventDefault() {}, stopImmediatePropagation() {},
  });

  // Space NEVER plays in Wave Editor (neither initial press nor repeat)
  ed.handleKey(makeKey('Space', ' ', false));
  for (let i = 0; i < 6; i++) ed.handleKey(makeKey('Space', ' ', true));
  assert.equal(playCount, 0, 'Space never starts playback in Wave Editor');
  assert.equal(stopCount, 0, 'Space never stops playback in Wave Editor');

  // Enter cleanly toggles Play / Loop once, ignoring OS key-repeat
  ed.handleKey(makeKey('Enter', 'Enter', false));
  assert.equal(playCount, 1, 'initial Enter starts playback once');
  for (let i = 0; i < 12; i++) ed.handleKey(makeKey('Enter', 'Enter', true));
  assert.equal(playCount, 1, 'held Enter repeat events do not re-trigger playback');
  assert.equal(stopCount, 0, 'held Enter repeat events do not stop/restart playback');

  ed.handleKey(makeKey('Enter', 'Enter', false));
  assert.equal(stopCount, 1, 'second intentional Enter press stops playback cleanly');
  detach();

  // Also confirm Multitrack room and Spectral Forge (lab.js FWe + Donor Workbench) guards
  const mtSrc = require('./helpers/load_section.cjs').readMultitrackRoom();
  assert.match(mtSrc, /if\s*\(\s*e\.key\s*===\s*['"] ['"]\s*\)\s*\{\s*e\.preventDefault\(\);\s*if\s*\(\s*e\.repeat\s*\)\s*return;/, 'Multitrack Space handler ignores e.repeat');
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  assert.match(labSrc, /if\s*\(\s*event\.key\s*===\s*['"] ['"]\s*\|\|\s*event\.code\s*===\s*['"]Space['"]\s*\)\s*\{\s*if\s*\(\s*globalThis\.__XenWaveUIW01\?\.anyOpen\?\.\(\)\s*\)\s*\{\s*event\.preventDefault\(\);\s*return;\s*\}\s*event\.preventDefault\(\);\s*if\s*\(\s*event\.repeat\s*\)\s*return;/, 'Spectral Forge FWe blocks Space when Wave Editor is open and ignores event.repeat');
  assert.match(labSrc, /if\s*\(\(e\.key\s*===\s*['"] ['"]\s*\|\|\s*e\.code\s*===\s*['"]Space['"]\)\s*&&\s*e\.target\s*===\s*dialog\.current\)\s*\{\s*e\.preventDefault\(\);\s*if\s*\(e\.repeat\)\s*return;/, 'Donor Workbench Space handler ignores e.repeat');
});

test('Stereo & Mono Space-Hold: symmetric peeking crescent across L top, horizon, R bottom, Mono edges; Stamp shrinks past 50%; overhang clicks paint cleanly; Space never plays', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const sr = 48000;
  const N = sr;
  const chL = new Float32Array(N);
  const chR = new Float32Array(N);
  const detailCanvas = makeMockCanvas(800, 400);
  let spacePlaybackToggles = 0;
  const ed = {
    doc: { sampleRate: sr, frames: N, channels: [chL, chR], selection: { start: 0, end: N }, viewport: { start: 0, end: N } },
    options: { detailCanvas, onViewChange() {} },
    overlay: {},
    channel: 'all',
    freqView: { lo: 0, hi: 1 },
    keysOn: true,
    setStatus() {},
    toggleSpacePlayback() { spacePlaybackToggles++; },
    togglePlayTransport() { spacePlaybackToggles++; },
  };
  const sp = ctx.__XenSpectralPaint.create(ed);
  sp.spectral = () => true;
  sp.tool = 'brush';
  sp.size = 50;
  sp.hardness = 0.5;

  // 1. Cursor near stereo center horizon in lane 0 (y = 190 on 400px canvas, laneH = 200)
  sp.hover = { x: 400, y: 190, shift: false, alt: false };
  const rctx = makeRecordingCtx();
  sp.drawCursor(rctx, detailCanvas.getBoundingClientRect(), 1, 1, 800, 400);

  const clipRects = [];
  for (let i = 1; i < rctx.ops.length; i++) {
    if (rctx.ops[i].op === 'clip' && rctx.ops[i - 1].op === 'rect') clipRects.push(rctx.ops[i - 1]);
  }
  assert.ok(clipRects.some(r => r.y === 0 && r.h === 200), 'primary brush cursor clipped strictly to lane 0 [0..200]');
  assert.ok(clipRects.some(r => r.y === 200 && r.h === 200), 'L+R mirror cursor clipped strictly to lane 1 [200..400]');

  // 2. Press & hold Space while in lane 0 -> locks lane 0
  let spacePrevented = false;
  const downEv = { code: 'Space', key: ' ', repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault() { spacePrevented = true; } };
  assert.equal(sp.handleKey(downEv), true, 'Space consumed for lane-lock while hovering with brush');
  assert.equal(spacePrevented, true);
  assert.equal(sp.laneLock, 0, 'lane 0 locked');

  // 3. Symmetric outer-border test: move ABOVE L top edge (y = -25, outside detailCanvas!) while holding Space
  sp.onWinPtrMove({ clientX: 400, clientY: -25, shiftKey: false, altKey: false });
  assert.equal(ctx.document.documentElement.dataset.xweSpaceLock, 'true', 'overhang crosshair cursor active above L top border');
  assert.ok(sp.hover && sp.hover.y === -25, 'peeking crescent stays alive when cursor center is above L top border');
  const gTopL = sp.geometry(400, -25, sp.laneLock);
  assert.equal(gTopL.lane, 0);
  assert.ok(gTopL.uRaw > 1.1, `unclamped uRaw=${gTopL.uRaw} extends above L top edge so only bottom crescent peeks into L treble`);

  // Clicking OUTSIDE detailCanvas (e.g. target = rulerEl above canvas) while Space is held MUST paint into L top edge!
  const rulerEl = { tagName: 'DIV' };
  let downPrevented = false, downStopped = false;
  sp.onWinPtrDown({
    button: 0, pointerId: 42, target: rulerEl, clientX: 400, clientY: -25, shiftKey: false, altKey: false,
    preventDefault() { downPrevented = true; }, stopPropagation() { downStopped = true; }, stopImmediatePropagation() {},
  });
  assert.equal(downPrevented, true, 'overhang click above L top border is captured and prevents underlying element action');
  assert.equal(downStopped, true);
  assert.ok(sp.stroke, 'overhang click above L top border starts a live brush stroke');
  const R = core.ROWS;
  assert.ok(sp.stroke.box.c1 >= sp.stroke.box.c0, 'overhang click above L top border actually painted cells into L treble');
  assert.ok(sp.stroke.box.r0 > Math.round(R * 0.8), `top-edge crescent paints only top ~12.5% of L (min row=${sp.stroke.box.r0}/${R})`);
  // Stray click event on underlying ruler/button is suppressed by click guard
  let strayClickBlocked = false;
  ctx.dispatchWindow('click', {
    target: rulerEl,
    preventDefault() { strayClickBlocked = true; }, stopPropagation() {}, stopImmediatePropagation() {},
  }, true);
  assert.equal(strayClickBlocked, true, 'stray click on underlying UI element after overhang stroke is suppressed');
  sp.finishStroke?.();

  // 4. Move cursor BELOW center horizon (y = 225, inside lane 1 area) while STILL holding Space -> bottom crescent of L
  sp.onHover({ currentTarget: detailCanvas, clientX: 400, clientY: 225, shiftKey: false, altKey: false });
  const gLocked = sp.geometry(400, 225, sp.laneLock);
  assert.equal(gLocked.lane, 0, 'geometry stays locked to lane 0 across the horizon');
  assert.ok(gLocked.uRaw < -0.1, `unclamped uRaw=${gLocked.uRaw} extends below horizon`);
  const s = sp.ensureSession(N / 2, sr / 2, 1024);
  sp.ensureFields(['add', 'grain']);
  sp.stroke = {
    id: 1, t0: 1000, tool: 'brush', chans: [0], base: new Map(), weight: new Map(),
    box: { c0: Infinity, c1: -1, r0: Infinity, r1: -1 },
    start: { x: 400, y: 225, u: gLocked.u, uRaw: gLocked.uRaw, frame: gLocked.frame, frameRaw: gLocked.frameRaw },
    last: { x: 400, y: 225, u: gLocked.u, uRaw: gLocked.uRaw, frame: gLocked.frame, frameRaw: gLocked.frameRaw },
    lane: 0, alt: false, shift: false,
  };
  sp.dab(gLocked, 0, 0);
  assert.ok(sp.stroke.box.r1 < Math.round(R * 0.2), `horizon crescent reaches only bottom ~12.5% of L (max row=${sp.stroke.box.r1}/${R})`);
  sp.stroke = null;

  // Release Space -> NEVER triggers playback even on quick tap!
  sp.onKeyUp({ code: 'Space', key: ' ', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(sp.laneLock, null, 'lane lock released on keyup');
  assert.equal(ctx.document.documentElement.dataset.xweSpaceLock, undefined, 'overhang cursor cleared on keyup');
  assert.equal(spacePlaybackToggles, 0, 'releasing Space never triggers playback');

  // Quick Space tap (< 100ms, no movement) ALSO never triggers playback!
  sp.hover = { x: 400, y: 100, shift: false, alt: false };
  ctx._setNow(2000);
  sp.handleKey({ code: 'Space', key: ' ', repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault() {} });
  ctx._setNow(2050);
  sp.onKeyUp({ code: 'Space', key: ' ', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(spacePlaybackToggles, 0, 'quick Space tap NEVER toggles playback (Enter handles Play/Loop)');

  // 5. STAMP tool with Space-Hold: shrinks cleanly BELOW 50% at top of L, horizon, and bottom of R!
  sp.tool = 'stamp';
  sp.size = 16; // deliberately small brush size vs tall 100px stamp to verify cull margin uses stamp extent!
  sp.stampPhase = 'stamping';
  const stW = 20, stH = 100;
  sp.stamp = {
    name: 'TestStamp', width: stW, height: stH, ref: 1,
    uPerRow: 0.5 / stH, // stamp spans 50% of lane height = 100 CSS px (half-height = 50px)
    data: new Float32Array(stW * stH).fill(0.8),
    grainData: new Float32Array(stW * stH).fill(0.9),
  };
  // Verify Enter in stamping mode is NOT swallowed by stampKey (so Enter triggers Play/Loop)
  assert.equal(sp.stampKey({ key: 'Enter', ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} }), false, 'stampKey leaves Enter for Play/Loop when already in stamping phase');

  // Hold Space on L, move cursor 35px ABOVE L top border (stamp half-height = 50px -> ONLY 15px = 15% of stamp peeks in!)
  sp.hover = { x: 400, y: 20, shift: false, alt: false };
  sp.handleKey({ code: 'Space', key: ' ', repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault() {} });
  assert.equal(sp.laneLock, 0);
  sp.onWinPtrMove({ clientX: 400, clientY: -35, shiftKey: false, altKey: false });
  assert.ok(sp.hover && sp.hover.y === -35, 'large stamp stays alive at y=-35 even though brush size is only 16px');
  const gStampTop = sp.geometry(400, -35, sp.laneLock);
  const plTop = sp.stampPlace(gStampTop, false);
  assert.ok(plTop.u > 1.15, `stampPlace uses unclamped uRaw (${plTop.u}) instead of getting stuck at 1.0 (50%)`);

  // Verify drawCursor DOES render the peeking 15% stamp ghost (not culled by small this.size!)
  const stampCtx = makeRecordingCtx();
  sp.drawCursor(stampCtx, detailCanvas.getBoundingClientRect(), 1, 1, 800, 400);
  assert.ok(stampCtx.ops.some(o => o.op === 'stroke'), 'peeking 15% stamp outline draws at y=-35');

  // Click above L top border -> places ONLY the bottom ~15% sliver of the stamp into top rows of L!
  sp.onWinPtrDown({
    button: 0, pointerId: 43, target: rulerEl, clientX: 400, clientY: -35, shiftKey: false, altKey: false,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  const lastUndo = sp.undoStack[sp.undoStack.length - 1];
  assert.ok(lastUndo, 'overhang Stamp click above L top edge committed a stamp undo step');
  // Verify only top ~15% of L received energy (r0 > 80% of R), proving stamp is NOT stuck at 50%!
  const stSession = sp.session;
  let minStRow = R, maxStRow = -1;
  for (let c = 0; c < stSession.lay.frames; c++) {
    for (let r = 0; r < R; r++) {
      if (stSession.fields.add[0][c * R + r] > 0 && r > R * 0.5) {
        if (r < minStRow) minStRow = r;
        if (r > maxStRow) maxStRow = r;
      }
    }
  }
  assert.ok(minStRow > Math.round(R * 0.85), `peeking stamp sliver occupies only top <15% of L (minRow=${minStRow}/${R}), not stuck at 50%!`);
  sp.onKeyUp({ code: 'Space', key: ' ', preventDefault() {}, stopImmediatePropagation() {} });

  // 6. Mono mode symmetry: Space-Hold also locks and activates overhang clicks on Mono files!
  ed.doc = { sampleRate: sr, frames: N, channels: [new Float32Array(N)], selection: { start: 0, end: N }, viewport: { start: 0, end: N } };
  sp.session = null;
  sp.tool = 'brush';
  sp.size = 40;
  sp.hover = { x: 400, y: 380, shift: false, alt: false };
  assert.equal(sp.handleKey({ code: 'Space', key: ' ', repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault() {} }), true, 'Space-Hold works in Mono mode too');
  assert.equal(sp.laneLock, 0);
  sp.onWinPtrMove({ clientX: 400, clientY: 420, shiftKey: false, altKey: false });
  assert.ok(sp.hover && sp.hover.y === 420, 'Mono bottom-edge overhang stays active');
  sp.onWinPtrDown({
    button: 0, pointerId: 44, target: rulerEl, clientX: 400, clientY: 420, shiftKey: false, altKey: false,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  assert.ok(sp.stroke && sp.stroke.box.c1 >= sp.stroke.box.c0, 'Mono bottom-edge overhang click paints peeking crescent');
  sp.finishStroke?.();
  sp.onKeyUp({ code: 'Space', key: ' ', preventDefault() {}, stopImmediatePropagation() {} });
});

test('Timbre Pen sits adjacent to Extract Timbre & Donor Brush and captures both clean overtones + genuine breath/air layer', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const tools = ctx.__XenSpectralPaint.TOOLS;

  // 1. Toolbar grouping: Extract Timbre -> Donor Brush -> Timbre Pen contiguous trio
  const idxExt = tools.indexOf('donorExtract');
  const idxDon = tools.indexOf('donor');
  const idxTim = tools.indexOf('timbre');
  assert.ok(idxExt >= 0 && idxDon === idxExt + 1 && idxTim === idxDon + 1,
    `Expected contiguous [donorExtract, donor, timbre], got indices ${idxExt}, ${idxDon}, ${idxTim}`);

  // 2. Pure harmonic source -> ZERO breath/hiss, pure coherent overtones
  const sr = 48000;
  const H = core.ROWS;
  const uRow = 1 / (H - 1);
  const pureProf = new Float32Array(H);
  for (let h = 1; h <= 5; h++) {
    const cy = (1 - core.hzToU(220 * h, sr)) * (H - 1);
    for (let y = 0; y < H; y++) {
      const d = (y - cy) / 1.2;
      pureProf[y] += (1 / h) * Math.exp(-0.5 * d * d);
    }
  }
  const pureOut = ctx.__XenSpectralPaint.buildCleanTimbreProfile(pureProf, H, uRow, sr, core, null);
  assert.equal(pureOut.breathProf, null, 'pure harmonic source has zero breath layer (no unwanted hiss)');
  assert.equal(pureOut.breathPct, 0);
  assert.ok(pureOut.grain >= 0.95);

  // 3. Breathy acoustic source (harmonics + shaped 1.5–6 kHz air/breath band) -> captures BOTH overtones AND breathProf
  const breathyProf = new Float32Array(pureProf);
  const airLo = (1 - core.hzToU(6000, sr)) * (H - 1);
  const airHi = (1 - core.hzToU(1500, sr)) * (H - 1);
  for (let y = Math.floor(airLo); y <= Math.ceil(airHi); y++) {
    breathyProf[y] += 0.24;
  }
  const breathyOut = ctx.__XenSpectralPaint.buildCleanTimbreProfile(breathyProf, H, uRow, sr, core, null);
  assert.ok(breathyOut.peaks.length >= 5, 'keeps all harmonic partials');
  assert.ok(breathyOut.breathProf instanceof Float32Array, 'extracts shaped breath/air residual layer');
  assert.ok(breathyOut.breathPct >= 10, `measures realistic breath percentage (got ${breathyOut.breathPct}%)`);

  // 4. Painting with Timbre Pen writes high coherent grain at partial peaks AND low decorrelated grain in breath/air band
  const N = sr;
  const mono = new Float32Array(N);
  const detailCanvas = makeMockCanvas(800, 200);
  const sp = ctx.__XenSpectralPaint.create({
    doc: { sampleRate: sr, frames: N, channels: [mono], selection: { start: 0, end: N }, viewport: { start: 0, end: N } },
    options: { detailCanvas, onViewChange() {} },
    overlay: {},
    channel: 'all',
    freqView: { lo: 0, hi: 1 },
    setStatus() {},
  });
  sp.spectral = () => true;
  sp.tool = 'timbre';
  sp.stampPhase = 'stamping';
  sp.timbreSource = () => breathyOut;

  const s = sp.ensureSession(N / 2, sr / 2, 1024);
  sp.ensureFields(['add', 'grain']);
  const g = sp.geometry(400, 140);
  sp.stroke = {
    id: 2, t0: 1000, tool: 'timbre', chans: [0], base: new Map(), weight: new Map(),
    box: { c0: Infinity, c1: -1, r0: Infinity, r1: -1 },
    start: { x: 400, y: 140, u: g.u, uRaw: g.uRaw, frame: g.frame },
    last: { x: 400, y: 140, u: g.u, uRaw: g.uRaw, frame: g.frame },
    lane: 0, alt: false, shift: false,
  };
  sp.dab(g, 0, 0);
  const col = Math.round(sp.brushAt(g).col);
  const rp = Math.round(g.u * (H - 1));
  const peakGrain = s.fields.grain[0][col * H + rp];
  assert.ok(peakGrain >= 0.9, `fundamental peak row gets phase-coherent tonal grain (got ${peakGrain})`);

  // Find a painted row inside the breath/air band away from peaks
  let foundAirRow = false;
  for (let r = rp + 10; r < H; r++) {
    const addV = s.fields.add[0][col * H + r];
    const grV = s.fields.grain[0][col * H + r];
    if (addV > 0.01 && grV <= 0.15) { foundAirRow = true; break; }
  }
  assert.equal(foundAirRow, true, 'breath/air band painted with low decorrelated grain (<= 0.15) for smooth natural air');
});

test('Forge UP button scrolls to Snap row when Wave Editor is expanded and skips hidden Collapse Synth Lab when collapsed', () => {
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  const cssSrc = fs.readFileSync(path.join(ROOT, 'styles/post-oct/071-xen-wave-editor-w01-css.css'), 'utf8');

  // Extract __forgeIsVisibleTarget and __forgeScrollUp cleanly for isolated execution
  const startMatch = labSrc.match(/function __forgeIsVisibleTarget\s*\(\s*el\s*\)\s*\{/);
  const startIdx = startMatch ? startMatch.index : -1;
  const endIdx = labSrc.indexOf('\n/* The return trip from the top right corner', startIdx);
  assert.ok(startIdx > 0 && endIdx > startIdx, '__forgeScrollUp helper block exists in lab.js');
  const helperCode = labSrc.slice(startIdx, endIdx);

  const makeEl = (name, visible = true, extra = {}) => {
    const calls = [];
    return {
      name,
      _visible: visible,
      _calls: calls,
      getClientRects() { return this._visible ? [{ width: 100, height: 24 }] : []; },
      scrollIntoView(opts) { calls.push(opts); },
      closest(sel) { return extra.closest ? extra.closest(sel) : null; },
      querySelector(sel) { return extra.querySelector ? extra.querySelector(sel) : null; },
    };
  };

  let waveOpenFlag = true;
  const snapCaption = makeEl('snapCaption', true);
  const snapToggle = makeEl('snapToggle', true, {
    closest: sel => (sel === '.xwe-song-caption' ? snapCaption : null),
  });
  const hiddenCollapseBtn = makeEl('collapseSynthLab', false);
  const visibleExpandBtn = makeEl('expandSynthLab', true);
  const gateway = makeEl('gateway', true, {
    querySelector: sel => {
      if (sel === '[data-xwe-editor="open"]') return waveOpenFlag ? {} : null;
      if (sel === '.xwe-song-snap') return snapToggle;
      if (sel === '.xwe-song-caption') return snapCaption;
      return null;
    },
  });
  const trigger = makeEl('upBtn', true, {
    closest: sel => (sel === '[data-material-intake-gateway]' ? gateway : null),
  });

  const sb = {
    window: {
      getComputedStyle: el => ({ display: el._visible ? 'flex' : 'none', visibility: el._visible ? 'visible' : 'hidden' }),
      matchMedia: () => ({ matches: false }),
    },
    document: {
      querySelector: sel => {
        if (sel === '.xwe-song-snap') return snapToggle;
        if (sel === '.xwe-song-caption') return snapCaption;
        if (sel === '[aria-label="Collapse Synth Lab"]') return hiddenCollapseBtn;
        if (sel === '[aria-label="Expand Synth Lab"]') return visibleExpandBtn;
        return null;
      },
    },
    __XenWaveUIW01: { anyOpen: () => waveOpenFlag },
  };
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(helperCode, sb);

  // 1. Wave Editor expanded -> scrolls smoothly to Snap caption row at top
  assert.equal(sb.__forgeScrollUp(trigger), true);
  assert.equal(snapCaption._calls.length, 1, 'expanded Wave Editor UP button scrolls to .xwe-song-caption containing .xwe-song-snap');
  assert.equal(snapCaption._calls[0].block, 'start');
  assert.equal(snapCaption._calls[0].behavior, 'smooth');
  assert.equal(hiddenCollapseBtn._calls.length, 0);

  // 2. Wave Editor collapsed, Synth Lab collapsed (Collapse button hidden in display:none) -> skips hidden element!
  waveOpenFlag = false;
  assert.equal(sb.__forgeScrollUp(trigger), true);
  assert.equal(hiddenCollapseBtn._calls.length, 0, 'must never call scrollIntoView on display:none Collapse Synth Lab button');
  assert.equal(visibleExpandBtn._calls.length, 1, 'falls through to visible Expand Synth Lab button');
  assert.equal(visibleExpandBtn._calls[0].block, 'start');

  // 3. Reactive title/aria-label wiring + CSS scroll-margin-top
  assert.match(labSrc, /xensonar:wave-editor-visibility/, 'Forge rack subscribes to wave-editor-visibility for reactive UP button state');
  assert.match(labSrc, /Up · Snap & Song Parts/, 'UP button tooltip reflects Snap target when Wave Editor is expanded');
  assert.match(cssSrc, /\.xwe-song-caption\{[^}]*scroll-margin-top:10px/, '.xwe-song-caption sets scroll-margin-top for comfortable Snap row framing');
});

test('Wave Editor popovers respect Enter/Space/Escape cleanly, close on room sleep, and resize pointercancel restores saved height', () => {
  const ctx = loadWaveUiEnv();
  const sr = 48000;
  const samples = new Float32Array(sr);
  const source = { id: 'src3', sampleRate: sr, durationSec: 1, sourceAsset: { channelCount: 2, leftSamples: samples, rightSamples: samples, monoSamples: samples, sampleRate: sr } };
  const overviewCanvas = makeMockCanvas(1200, 102);
  const detailCanvas = makeMockCanvas(1200, 124);
  const detach = ctx.__XenWaveUIW01.attach({
    source,
    selection: { detailViewport: { startSec: 0, durationSec: 1 }, fineLoopRange: { startSec: 0, durationSec: 0.5 } },
    overviewCanvas,
    detailCanvas,
  });
  const ed = ctx.__XenWaveUIW01.getEditor(detailCanvas);
  ed.overlay = { contains: () => true, remove() {} };
  ed.dialog = { contains: () => true, querySelectorAll: () => [], remove() {} };

  let playToggles = 0, donorClosed = 0, perspClosed = 0, loupeClosed = 0, paintKeyCalls = 0, editorClosed = 0;
  ed.togglePlayTransport = () => { playToggles++; };
  ed.close = () => { editorClosed++; };
  const popBtn = { tagName: 'BUTTON', closest: sel => (sel === 'button,a,summary,[role="menuitem"],[role="option"]' ? popBtn : null) };
  ed.sendPopover = { contains: t => t === popBtn, remove() {} };
  ed.paint = {
    donorPopover: { contains: () => false },
    stampPerspPopover: { contains: () => false },
    loupePopover: { contains: () => false },
    closeDonorPopover() { donorClosed++; this.donorPopover = null; },
    closeStampPerspective() { perspClosed++; this.stampPerspPopover = null; },
    closeLoupePopover() { loupeClosed++; this.loupePopover = null; },
    handleKey() { paintKeyCalls++; return false; },
    setActive() {},
    unmount() {},
    dispose() {},
  };

  // 1. Focused button inside open sendPopover -> Enter & Space must NOT hijack playback
  let enterPrevented = false;
  ed.handleKey({
    code: 'Enter', key: 'Enter', repeat: false, target: popBtn,
    ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
    preventDefault() { enterPrevented = true; }, stopImmediatePropagation() {},
  });
  assert.equal(playToggles, 0, 'Enter inside open popover does not trigger Play/Loop');
  assert.equal(enterPrevented, false, 'Enter inside open popover passes through to native button activation');

  // 2. Escape closes open popovers one by one BEFORE paint.handleKey or editor.close()
  const escEv = () => ({
    code: 'Escape', key: 'Escape', repeat: false, target: detailCanvas,
    ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
    preventDefault() {}, stopImmediatePropagation() {},
  });
  ed.handleKey(escEv());
  assert.equal(ed.sendPopover, null, '1st Escape closes sendPopover');
  ed.handleKey(escEv());
  assert.equal(donorClosed, 1, '2nd Escape closes donorPopover');
  ed.handleKey(escEv());
  assert.equal(perspClosed, 1, '3rd Escape closes stampPerspPopover');
  ed.handleKey(escEv());
  assert.equal(loupeClosed, 1, '4th Escape closes loupePopover');
  assert.equal(paintKeyCalls, 0, 'Escape stops after closing popovers without cancelling tool');
  assert.equal(editorClosed, 0, 'Escape stops after closing popovers without closing Wave Editor');

  // 3. setAwake(false) (switching away from Forge room) closes portaled paint popovers
  ed.paint.donorPopover = {};
  ed.paint.stampPerspPopover = {};
  ed.paint.loupePopover = {};
  ed.setAwake(false);
  assert.equal(donorClosed, 2, 'room sleep closes portaled donorPopover');
  assert.equal(perspClosed, 2, 'room sleep closes portaled stampPerspPopover');
  assert.equal(loupeClosed, 2, 'room sleep closes portaled loupePopover');

  // 4. Overview resize pointercancel restores saved height instead of leaving style.height stale
  overviewCanvas.dispatch('pointerdown', {
    button: 0, clientY: 99, pointerId: 77,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  ctx.dispatchWindow('pointermove', { pointerId: 77, clientY: 50 });
  assert.equal(overviewCanvas.style.height, '53px');
  ctx.dispatchWindow('pointercancel', { pointerId: 77 });
  assert.equal(overviewCanvas.style.height, '', 'pointercancel restores saved overview height cleanly');
  assert.equal(overviewCanvas.height, 102);

  detach();
});

test('Space-Hold overhang ignores popovers and non-paint tools, guards long strokes until pointerup, and clamps zoomed freqView rows', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const sr = 48000;
  const N = sr;
  const detailCanvas = makeMockCanvas(800, 400);
  const ed = {
    doc: { sampleRate: sr, frames: N, channels: [new Float32Array(N), new Float32Array(N)], selection: { start: 0, end: N }, viewport: { start: 0, end: N } },
    options: { detailCanvas, onViewChange() {} },
    overlay: {},
    channel: 'all',
    freqView: { lo: 0.25, hi: 0.75 },
    keysOn: true,
    setStatus() {},
  };
  const sp = ctx.__XenSpectralPaint.create(ed);
  sp.spectral = () => true;

  // 1. Non-painting tools (donorExtract, partial, stamp in selecting phase) must NOT activate overhang painting
  for (const [tool, phase] of [['donorExtract', 'selecting'], ['partial', 'selecting'], ['stamp', 'selecting']]) {
    sp.tool = tool;
    sp.stampPhase = phase;
    assert.equal(sp.canOverhangPaint(), false, `${tool} (${phase}) must not hijack outside clicks during Space-Hold`);
  }

  // 2. Popover target guard during Space-Hold overhang click (both Donor and Stamp Perspective popovers)
  sp.tool = 'brush';
  sp.size = 50;
  sp.hover = { x: 400, y: 20, shift: false, alt: false };
  sp.handleKey({ code: 'Space', key: ' ', repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, preventDefault() {} });
  for (const cls of ['.xwe-donor-popover', '.xwe-stamp-persp-pop', '.xwe-loupe-pop']) {
    const popEl = { closest: sel => (sel.includes(cls) ? {} : null) };
    let popPrevented = false;
    sp.onWinPtrDown({
      button: 0, pointerId: 51, target: popEl, clientX: 400, clientY: -20, shiftKey: false, altKey: false,
      preventDefault() { popPrevented = true; }, stopPropagation() {}, stopImmediatePropagation() {},
    });
    assert.equal(popPrevented, false, `Space-Hold overhang never hijacks clicks inside ${cls}`);
    assert.equal(sp.stroke, null);
  }

  // 3. Long overhang stroke (> 400ms) keeps click guard armed until pointerup!
  const rulerEl = { closest: () => null };
  sp.onWinPtrMove({ clientX: 400, clientY: -20, shiftKey: false, altKey: false });
  sp.onWinPtrDown({
    button: 0, pointerId: 52, target: rulerEl, clientX: 400, clientY: -20, shiftKey: false, altKey: false,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  assert.ok(sp.stroke, 'long overhang stroke started');
  assert.ok(sp._spaceClickGuard, 'click guard armed on overhang pointerdown');
  assert.equal(sp._spaceClickGuard.tid, 0, 'click guard does not prematurely expire before pointerup');

  // 4. Zoomed freqView [0.25..0.75] + Space-Hold clamps edited rows strictly inside visible frequency band!
  const R = core.ROWS;
  const loRow = Math.floor(0.25 * (R - 1));
  const hiRow = Math.ceil(0.75 * (R - 1));
  assert.ok(sp.stroke.box.r0 >= loRow && sp.stroke.box.r1 <= hiRow,
    `Zoomed Space-Hold stroke rows [${sp.stroke.box.r0}..${sp.stroke.box.r1}] must stay clamped inside visible freqView [${loRow}..${hiRow}]`);

  ctx.dispatchWindow('pointerup', { pointerId: 52, preventDefault() {}, stopPropagation() {} }, true);
  sp.finishStroke?.();
  sp.onKeyUp({ code: 'Space', key: ' ', preventDefault() {}, stopImmediatePropagation() {} });
});

test('Spectrogram cache reuses vertically resampled donor across height resize (102px -> 34px) on frame 0', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/post-oct/015d-xen-wave-spectral-w01.js'), 'utf8');
  let nowMs = 1000;
  const rafs = [];
  const sb = {
    Math, Number, Array, Object, Map, WeakMap, Set, Int32Array, Uint8Array, Uint16Array, Uint32Array, Float32Array, Float64Array,
    performance: { now: () => nowMs },
    requestAnimationFrame: fn => { rafs.push(fn); return rafs.length; },
    setTimeout: fn => { rafs.push(fn); return rafs.length; },
    queueMicrotask: fn => fn(),
  };
  sb.window = sb;
  sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/00_dsp_primitives.js'), 'utf8'), sb);
  vm.runInContext(src, sb);

  const spec = sb.__XenWaveSpectral;
  const sr = 24000;
  const N = sr;
  const chL = new Float32Array(N);
  const chR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const v = 0.6 * Math.sin(2 * Math.PI * 880 * i / sr);
    chL[i] = v;
    chR[i] = v * 0.8;
  }
  const asset = { sampleRate: sr, channelCount: 2, leftSamples: chL, rightSamples: chR, monoSamples: chL, __specStateKey: 'resize-cache-test' };
  const chans = [chL, chR];

  // Build full spectrogram at default overview height (102px)
  const full = spec.levels(asset, chans, { startSec: 0, durationSec: 1 }, 120, 102);
  let steps = 0;
  while (rafs.length && steps < 400) {
    nowMs += 16;
    rafs.shift()();
    steps++;
  }
  assert.equal(full.complete, true, 'initial 102px spectrogram completed');

  // Immediately shrink height to 34px (1/3 overview resize) -> MUST be pre-populated on frame 0 via vertical resampling!
  const compact = spec.levels(asset, chans, { startSec: 0, durationSec: 1 }, 120, 34);
  assert.ok(compact.version >= 1, `resized 34px spectrogram must render immediately on frame 0 (version=${compact.version})`);
  let nonZero = 0;
  for (let i = 0; i < compact.levels.length; i++) if (compact.levels[i] > -115) nonZero++;
  assert.ok(nonZero > 200, `resized 34px spectrogram has immediate resampled level data (nonZero=${nonZero}), no black flash`);
});

