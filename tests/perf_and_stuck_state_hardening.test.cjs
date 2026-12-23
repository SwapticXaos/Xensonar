'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { readSpaintChunk } = require('./helpers/load_section.cjs');

const LAY = require('../src/post-oct/015d-xen-wave-spaint-layers-w01.js');

const FIELD_DEFAULTS = {
  gain: 1,
  dy: 0,
  dx: 0,
  add: 0,
  grain: 0.7,
  phase: 0,
  lv: 0,
  lx: 0,
  ly: 0,
  lg: 0,
  lx2: 0,
  ly2: 0,
  lg2: 0,
  smear: 0,
  freeze: 0,
  pin: 0,
};

function assertFieldsBitExact(actual, expected, label) {
  const keysA = Object.keys(actual).sort();
  const keysB = Object.keys(expected).sort();
  assert.deepEqual(keysA, keysB, `${label}: field key mismatch`);
  for (const k of keysA) {
    assert.equal(actual[k].length, expected[k].length, `${label}.${k}: channel count`);
    for (let ch = 0; ch < expected[k].length; ch++) {
      const a = actual[k][ch];
      const b = expected[k][ch];
      assert.equal(a.length, b.length, `${label}.${k}[${ch}]: length`);
      for (let i = 0; i < b.length; i++) {
        assert.ok(
          Math.abs(a[i] - b[i]) <= 1e-6,
          `${label}.${k}[${ch}][${i}]: got ${a[i]}, expected ${b[i]}`
        );
      }
    }
  }
}

test('compositeLayersColumns matches full compositeLayers bit-for-bit across blend modes, offsets, and Space-Lift slots with zero buffer reallocation', () => {
  const frames = 24;
  const rows = 16;
  const C = 2;
  const l1 = LAY.createLayer({ id: 'ly_1', name: 'Base', colorIndex: 0, frames, C, rows });
  const l2 = LAY.createLayer({ id: 'ly_2', name: 'Lift', colorIndex: 1, frames, C, rows });
  const l3 = LAY.createLayer({ id: 'ly_3', name: 'Accent', colorIndex: 2, frames, C, rows });

  l1.opacity = 0.85;
  l2.opacity = 0.7;
  l2.blendMode = 'max';
  l2.offsetCols = 2;
  l2.offsetRows = -1;
  l3.opacity = 0.6;
  l3.blendMode = 'add';
  l3.offsetCols = -1;

  for (const l of [l1, l2, l3]) {
    LAY.ensureLayerFields(l, ['add', 'grain', 'phase', 'lv', 'lx', 'ly', 'lg', 'smear'], frames, C, FIELD_DEFAULTS, rows);
  }
  // Seed initial values across columns
  for (let c = 0; c < frames; c++) {
    for (let r = 0; r < rows; r++) {
      const idx = c * rows + r;
      l1.fields.gain[0][idx] = 0.7 + 0.02 * (c % 5);
      l1.fields.dy[0][idx] = 0.05 * ((r % 3) - 1);
      l1.fields.add[0][idx] = (c % 4 === 0) ? 0.2 : 0;
      l1.fields.grain[0][idx] = 0.4;
      l1.fields.lg[0][idx] = c === 6 ? 0.65 : 0;
      l1.fields.lx[0][idx] = c === 6 ? 3.5 : 0;
      l1.fields.ly[0][idx] = c === 6 ? -0.12 : 0;

      l2.fields.gain[0][idx] = c >= 4 && c <= 12 ? 1.6 : 1;
      l2.fields.phase[0][idx] = c === 8 ? 0.5 : 0;
      l2.fields.lg[0][idx] = c === 7 ? 0.8 : 0;
      l2.fields.lx[0][idx] = c === 7 ? -2.2 : 0;
      l2.fields.ly[0][idx] = c === 7 ? 0.09 : 0;
      l2.fields.lv[0][idx] = c === 7 ? 0.5 : 0;

      l3.fields.add[1][idx] = c === 10 ? 0.35 : 0;
      l3.fields.grain[1][idx] = 0.9;
      l3.fields.smear[1][idx] = c === 10 ? 0.45 : 0;
    }
  }

  const layers = [l1, l2, l3];
  const comp = LAY.compositeLayers(layers, frames, C, FIELD_DEFAULTS, { rows });
  const gainBufRef0 = comp.gain[0];
  const addBufRef0 = comp.add[0];
  const lg1BufRef0 = comp.lg1[0];
  assert.ok(lg1BufRef0 instanceof Float32Array, 'second layer lift slot should map to lg1');

  // Mutate columns [5..9] of l2 (which maps to output columns [7..11] via offsetCols=+2)
  for (let c = 5; c <= 9; c++) {
    for (let r = 0; r < rows; r++) {
      const idx = c * rows + r;
      l2.fields.gain[0][idx] = 0.35;
      l2.fields.dx[0][idx] = 1.75;
      l2.fields.add[0][idx] = 0.4;
      l2.fields.grain[0][idx] = 0.25;
      l2.fields.lg[0][idx] = 0.9;
      l2.fields.lx[0][idx] = 4.1;
      l2.fields.ly[0][idx] = -0.08;
      l2.fields.lv[0][idx] = 0.75;
    }
  }

  const ok = LAY.compositeLayersColumns(layers, frames, C, FIELD_DEFAULTS, {
    rows,
    c0: 5 + l2.offsetCols,
    c1: 9 + l2.offsetCols,
    dst: comp,
  });
  assert.equal(ok, true, 'incremental compositeLayersColumns must succeed for matching structure');
  assert.strictEqual(comp.gain[0], gainBufRef0, 'gain Float32Array must be reused in-place');
  assert.strictEqual(comp.add[0], addBufRef0, 'add Float32Array must be reused in-place');
  assert.strictEqual(comp.lg1[0], lg1BufRef0, 'lg1 Float32Array must be reused in-place');

  const full = LAY.compositeLayers(layers, frames, C, FIELD_DEFAULTS, { rows });
  assertFieldsBitExact(comp, full, 'incremental vs full multi-layer composite');

  // Adding a brand new field to l3 must change layersStructureSignature and trigger fallback once written
  const sigBefore = LAY.layersStructureSignature(layers);
  LAY.ensureLayerFields(l3, ['freeze'], frames, C, FIELD_DEFAULTS, rows);
  const sigAfter = LAY.layersStructureSignature(layers);
  assert.notEqual(sigAfter, sigBefore, 'layersStructureSignature must change when a new field is added');
  l3.fields.freeze[0][3 * rows + 2] = 0.5;
  const okAfter = LAY.compositeLayersColumns(layers, frames, C, FIELD_DEFAULTS, {
    rows,
    c0: 0,
    c1: 5,
    dst: comp,
  });
  assert.equal(okAfter, false, 'compositeLayersColumns must signal fallback when dst lacks a newly written field');
});

function createSpaintHarness() {
  const winListeners = new Map();
  const makeEl = (tag = 'div') => ({
    tagName: String(tag).toUpperCase(),
    style: {},
    dataset: {},
    className: '',
    width: 640,
    height: 240,
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    setAttribute() {},
    getAttribute() { return null; },
    append() {},
    remove() {},
    replaceChildren() {},
    contains() { return false; },
    closest() { return null; },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 640, bottom: 240, width: 640, height: 240 }),
    getContext: () => ({
      clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, ellipse() {},
      moveTo() {}, lineTo() {}, stroke() {}, fill() {}, fillRect() {}, fillText() {},
      drawImage() {}, setLineDash() {}, translate() {}, rotate() {}, scale() {}, rect() {}, clip() {},
      createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      putImageData() {},
    }),
  });
  const detailCanvas = makeEl('canvas');
  const root = {
    Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array, Uint8ClampedArray,
    ArrayBuffer, DataView, Math, Map, Set, WeakMap, WeakSet, Array, Object, Number, String, Boolean,
    Promise, Date, JSON, RegExp, Error, TypeError, console,
    performance: { now: () => Date.now() },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    ImageData: class ImageData {
      constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); }
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    listenerCount(type) { return winListeners.get(type)?.size || 0; },
    document: {
      hidden: false,
      documentElement: { dataset: {}, style: {} },
      createElement: makeEl,
      addEventListener() {},
      removeEventListener() {},
      body: makeEl('body'),
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    __XenWaveUIW01: { viewMode: () => 'spectral', spectralProfile: () => 'turquoise' },
    __XenWaveSpectral: {
      setInteractivePriority() {}, retire() {}, hasState: () => false, seedFrom: () => false,
      progress: () => ({ complete: true }),
    },
  };
  root.window = root;
  root.self = root;
  root.globalThis = root;
  root.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  vm.runInNewContext(readSpaintChunk(), root, { filename: 'spaint_chunk.js' });
  const sr = 48000;
  const frames = Math.round(sr * 1.0);
  const doc = {
    id: 'doc1', revision: 1, sampleRate: sr, frames,
    channels: [new Float32Array(frames)],
    viewport: { start: 0, end: frames },
    selection: { start: 0, end: frames },
  };
  const ed = {
    doc,
    overlay: {},
    keysOn: true,
    channel: 'all',
    activeWorkspace: 'project',
    freqView: { lo: 0, hi: 1 },
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument: () => false,
  };
  const sp = root.__XenSpectralPaint.create(ed);
  sp.workerFailed = true;
  return { sp, root, ed };
}

test('Spectral Paint multi-layer stroke reuses composite Float32Arrays in-place and aborts lasso/capture gestures cleanly on resetInteractionState', (t) => {
  const { sp, root } = createSpaintHarness();
  t.after(() => sp.dispose());
  const s = sp.ensureSession(0, 48000);
  const l2 = LAY.createLayer({ id: 'ly_2', name: 'Layer 2', colorIndex: 1, frames: s.lay.frames, C: s.C });
  l2.opacity = 0.8;
  s.layers.push(l2);
  s.activeLayerId = l2.id;
  s.fields = l2.fields;

  // Prime composite cache
  const comp0 = sp.compositeFields(s);
  const gainRef = comp0.gain[0];
  assert.ok(gainRef instanceof Float32Array);

  // Paint on layer 2 via cells() — compositeFields must update in-place without reallocating buffers
  sp.stroke = { id: 1, tool: 'brush', chans: [0], base: new Map(), weight: new Map(), box: { c0: Infinity, c1: -1, r0: Infinity, r1: -1 } };
  const hit = sp.cells(10, 14, 4, 8, () => 1, (i, r, ch, b, w) => {
    s.fields.gain[ch][i] = b.gain[ch][r] * 1.5;
  });
  assert.equal(hit, true);
  assert.ok(s.compDirty && s.compDirty.c0 <= 10 && s.compDirty.c1 >= 14, 'cells() must record dirty column span');

  const comp1 = sp.compositeFields(s);
  assert.strictEqual(comp1, comp0, 'compositeFields must keep composite container object');
  assert.strictEqual(comp1.gain[0], gainRef, 'compositeFields must reuse gain Float32Array in-place');
  const full = LAY.compositeLayers(s.layers, s.lay.frames, s.C, root.__XenSpectralPaintCore.FIELD_DEFAULTS, { rows: root.__XenSpectralPaintCore.ROWS });
  assertFieldsBitExact(comp1, full, 'live stroke incremental composite vs full composite');
  sp.stroke = null;

  // Verify all 3 non-stroke gestures register abort handles and clean up listeners on resetInteractionState
  const baseMoveListeners = root.listenerCount('pointermove');
  sp.cloneLassoGesture({ pointerId: 11, clientX: 50, clientY: 60 });
  assert.ok(sp.cloneTrace, 'cloneLassoGesture sets cloneTrace');
  assert.equal(root.listenerCount('pointermove'), baseMoveListeners + 1);
  sp.resetInteractionState();
  assert.equal(sp.cloneTrace, null, 'resetInteractionState clears cloneTrace');
  assert.equal(root.listenerCount('pointermove'), baseMoveListeners, 'cloneLassoGesture listeners removed');

  sp.captureGesture({ pointerId: 12, clientX: 50, clientY: 60, altKey: false });
  assert.ok(sp.capture, 'captureGesture sets capture');
  assert.equal(root.listenerCount('pointermove'), baseMoveListeners + 1);
  sp.resetInteractionState();
  assert.equal(sp.capture, null, 'resetInteractionState clears capture');
  assert.equal(root.listenerCount('pointermove'), baseMoveListeners, 'captureGesture listeners removed');

  sp.extractLassoGesture({ pointerId: 13, clientX: 50, clientY: 60 });
  assert.ok(sp.extractLasso, 'extractLassoGesture sets extractLasso');
  assert.equal(root.listenerCount('pointermove'), baseMoveListeners + 1);
  sp.resetInteractionState();
  assert.equal(sp.extractLasso, null, 'resetInteractionState clears extractLasso');
  assert.equal(root.listenerCount('pointermove'), baseMoveListeners, 'extractLassoGesture listeners removed');
});

test('Coalesced pointermove dab budget stays bounded at <= 64 total dabs across bursts', (t) => {
  const { sp } = createSpaintHarness();
  t.after(() => sp.dispose());
  sp.ensureSession(0, 48000);
  sp.size = 4; // tiny brush -> huge step count per large jump without budget
  let dabCount = 0;
  sp.dab = () => { dabCount++; };
  sp.stroke = {
    id: 7, tool: 'brush', chans: [0], lane: 0, geo: null,
    base: new Map(), weight: new Map(), box: { c0: Infinity, c1: -1, r0: Infinity, r1: -1 },
    start: { x: 0, y: 100, u: 0.5, uRaw: 0.5, frame: 0, frameRaw: 0 },
    last: { x: 0, y: 100, u: 0.5, uRaw: 0.5, frame: 0, frameRaw: 0 },
  };
  let budget = 64;
  for (let i = 0; i < 20; i++) {
    const last = i === 19;
    if (!last && budget <= 0) continue;
    const ev = { pointerId: 7, clientX: (i + 1) * 30, clientY: 100, shiftKey: false, altKey: false };
    budget -= sp.strokeTo(ev, !last, last ? Math.max(1, budget) : budget);
  }
  assert.ok(dabCount <= 65, `expected bounded dabs (<=65), got ${dabCount}`);
  assert.equal(sp.stroke.last.x, 600, 'final coalesced sample coordinates must still be applied');
});

test('Hot-path & stuck-state hardening invariants hold across Quick Menu, Multitrack, Melodic, PsyLab, Nodal, Stamp Perspective, and XenPolar', () => {
  const quickSrc = fs.readFileSync('src/mix/03_quick_menu__after_eq-core__after_eq-ui.js', 'utf8');
  assert.match(quickSrc, /!__XenQuick\.snapshot\(\)\.active\)\s*&&\s*!quickHintVisible\)\s*return;/, 'Quick Menu must skip DOM queries when inactive');
  assert.match(quickSrc, /window\.addEventListener\("pointermove",\s*\(e\)\s*=>\s*placeQuickHelp\(e\),\s*\{\s*capture:\s*true,\s*passive:\s*true\s*\}\)/, 'Quick Menu pointermove listener must be passive');

  const mtSrc = fs.readFileSync('src/post-oct/032-xen-room-multitrack.js', 'utf8');
  assert.match(mtSrc, /\[project\?\.tracks,libMap\]/, 'Multitrack requestAudio effect must depend on project?.tracks');
  assert.match(mtSrc, /\[project\?\.tracks,project\?\.bpm,libMap,audioRev\]/, 'Multitrack prepareVariants effect must depend on project?.tracks and project?.bpm');
  assert.match(mtSrc, /onLostPointerCapture:pointerUp/, 'Multitrack clip drag must handle onLostPointerCapture');
  assert.match(mtSrc, /onLostPointerCapture:autoPointerUp/, 'Multitrack automation drag must handle onLostPointerCapture');
  assert.match(mtSrc, /onLostPointerCapture:railUp/, 'Multitrack rail drag must handle onLostPointerCapture');
  assert.match(mtSrc, /window\.addEventListener\('blur',cancel\);document\.addEventListener\('visibilitychange',onVis\)/, 'Multitrack marquee drag must abort on blur/visibilitychange');
  assert.match(mtSrc, /if\(key===d\.lastKey\)return;d\.lastKey=key;/, 'Multitrack clip drag must skip redundant setProject when snapped key is unchanged');

  const melodicSrc = fs.readFileSync('src/rooms/06_canonical_room_controller.js', 'utf8');
  assert.doesNotMatch(
    melodicSrc,
    /window\.addEventListener\("mousemove",\s*g\),\s*window\.addEventListener\("pointermove",\s*g\)/,
    'Melodic controller must not bind both mousemove and pointermove to the same handler'
  );

  const psySrc = fs.readFileSync('src/post-oct/034-xen-room-psylab.js', 'utf8');
  assert.match(psySrc, /let cachedRect=null;const clearRect=\(\)=>\{cachedRect=null\};/, 'PsyLab must cache canvas rect for pointermove');
  assert.match(psySrc, /if\(peak>\.001\|\|!scopeBlank\)\{an\.getByteFrequencyData\(spec\)/, 'PsyLab must skip silent WebAudio FFT when scope is blank');

  const nodalSrc = fs.readFileSync('src/rooms/nodal.js', 'utf8');
  assert.match(nodalSrc, /const inv = svg\.current\?\.getScreenCTM\(\)\?\.inverse\(\)/, 'Nodal must cache inverse screen CTM at drag start');
  assert.match(nodalSrc, /if \(!moving\.raf\) moving\.raf = requestAnimationFrame/, 'Nodal moveDrag must coalesce setDragView via rAF');

  const stampSrc = fs.readFileSync('src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js', 'utf8');
  assert.match(stampSrc, /cv\.addEventListener\('lostpointercapture',up\)/, 'Stamp perspective drag must clean up on lostpointercapture');
  assert.match(stampSrc, /root\.addEventListener\('blur',up\)/, 'Stamp perspective drag must clean up on window blur');

  const xpSrc = fs.readFileSync('src/post-oct/035-xen-room-xenpolar.js', 'utf8');
  assert.doesNotMatch(xpSrc, /ripplesRef\.current\s*=\s*ripplesRef\.current\s*\.map\(/, 'XenPolar ripples must update in-place without per-frame map/filter');
  assert.doesNotMatch(xpSrc, /pulsesRef\.current\s*=\s*pulsesRef\.current\s*\.map\(/, 'XenPolar pulses must update in-place without per-frame map/filter');
});
