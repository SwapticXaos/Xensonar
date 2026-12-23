'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeElement(tag = 'div') {
  const listeners = new Map();
  const children = [];
  const el = {
    tagName: String(tag).toUpperCase(),
    dataset: {},
    style: {},
    className: '',
    textContent: '',
    value: '',
    hidden: false,
    disabled: false,
    attributes: new Map(),
    children,
    width: 800,
    height: 400,
    offsetLeft: 0,
    offsetTop: 0,
    offsetWidth: 800,
    offsetHeight: 400,
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; },
    },
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
    removeAttribute(k) { this.attributes.delete(k); },
    append(...nodes) { children.push(...nodes); },
    replaceChildren(...nodes) { children.length = 0; children.push(...nodes); },
    remove() {},
    blur() {},
    focus() {},
    contains(node) { return node === el || children.includes(node); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400 }; },
    setPointerCapture() {},
    releasePointerCapture() {},
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of [...(listeners.get(type) || [])]) fn(event);
    },
    getContext() {
      return {
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, rect() {}, roundRect() {},
        fill() {}, stroke() {}, setLineDash() {}, drawImage() {}, fillText() {},
        measureText(t) { return { width: String(t).length * 6 }; },
      };
    },
  };
  return el;
}

function createPaintHarness() {
  const winListeners = new Map();
  const htmlEl = makeElement('html');
  const bodyEl = makeElement('body');
  const docObj = {
    documentElement: htmlEl,
    body: bodyEl,
    createElement: tag => makeElement(tag),
    addEventListener(type, fn) {
      if (!winListeners.has('doc:' + type)) winListeners.set('doc:' + type, new Set());
      winListeners.get('doc:' + type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get('doc:' + type)?.delete(fn);
    },
  };
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    Float32Array,
    Float64Array,
    Int32Array,
    Uint8Array,
    Uint32Array,
    Promise,
    JSON,
    Error,
    RegExp,
    Date,
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    document: docObj,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      winListeners.get(type)?.delete(fn);
    },
    dispatchWindow(type, event = {}) {
      for (const fn of [...(winListeners.get(type) || [])]) fn(event);
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;

  const coreSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'post-oct', '015d-xen-wave-spaint-core-w01.js'), 'utf8');
  const paintSrc = require('./helpers/load_section.cjs').readSpaintMain();
  vm.runInNewContext(coreSrc, sandbox, { filename: '015d-xen-wave-spaint-core-w01.js' });
  vm.runInNewContext(paintSrc, sandbox, { filename: '015d-xen-wave-spaint-w01.js' });

  const canvas = makeElement('canvas');
  const sr = 44100;
  const frames = sr * 4;
  const ch = new Float32Array(frames);
  const ed = {
    doc: {
      id: 'doc-1',
      revision: 1,
      sampleRate: sr,
      frames,
      channels: [ch],
      viewport: { start: 0, end: frames },
      selection: { start: 0, end: frames },
    },
    channel: 'all',
    overlay: makeElement('div'),
    activeWorkspace: 'editor',
    freqView: { lo: 0, hi: 1 },
    statuses: [],
    setStatus(msg) { this.statuses.push(msg); },
    draw() {},
    options: {
      detailCanvas: canvas,
      spectralView: () => true,
      onViewChange() {},
    },
  };

  const paint = sandbox.__XenSpectralPaint.create(ed);
  paint.tool = 'partial';
  paint.sync = () => {};
  paint.requestDraw = () => {};
  const core = sandbox.__XenSpectralPaintCore;

  // Build synthetic 6-harmonic tracks (220..1320 Hz) over 80 STFT columns
  const lay = { first: 0, frames: 80 };
  const makeTrack = (id, hz, dropoutCol = -1) => {
    const f = new Float32Array(80).fill(hz);
    const a = new Float32Array(80).fill(0.25);
    if (dropoutCol >= 0) a[dropoutCol] = 0;
    return { id, m0: 0, f, a, med: hz };
  };
  const tracks = [
    makeTrack(1, 220),
    makeTrack(2, 440, 40), // 1-frame dropout right at column 40
    makeTrack(3, 660),
    makeTrack(4, 880),
    makeTrack(5, 1100),
    makeTrack(6, 1320),
  ];

  paint.session = {
    id: 1,
    doc: ed.doc,
    sr,
    a: 0,
    b: frames,
    C: 1,
    lay,
    tracks,
    tracksId: 1,
    fields: {},
    version: 1,
  };
  paint.ensureSession = () => paint.session;

  const xOfCol = col => ((lay.first + col * core.HOP + core.N / 2) / frames) * 800;
  const yOfHz = hz => {
    const u = core.hzToU(hz, sr);
    const fv = paint.fv();
    return (1 - (u - fv.lo) / (fv.hi - fv.lo)) * 400;
  };

  return { sandbox, paint, ed, canvas, htmlEl, core, sr, tracks, xOfCol, yOfHz };
}

test('partialHitAt hits shifted selected partials, tolerates 1-frame dropouts, and uses forgiving vertical radius', () => {
  const { paint, xOfCol, yOfHz } = createPaintHarness();
  try {
    // 1) Survives 1-frame dropout at column 40 on 440 Hz track
    const gDrop = paint.geometry(xOfCol(40), yOfHz(440));
    const hitDrop = paint.partialHitAt(gDrop);
    assert.ok(hitDrop, 'should hit track across 1-frame dropout');
    assert.equal(hitDrop.track.id, 2);

    // 2) Forgiving vertical radius (11 px off-line still hits unselected partial)
    const gNear = paint.geometry(xOfCol(30), yOfHz(660) + 11);
    const hitNear = paint.partialHitAt(gNear);
    assert.ok(hitNear, 'should hit unselected partial within 14 px tolerance');
    assert.equal(hitNear.track.id, 3);

    // 3) Shifted selected partial: grab 440 Hz and detune +250 ct (~508.2 Hz)
    paint.selectPartials(new Set([2]));
    paint.pCents = 250;
    const shiftedHz = 440 * Math.pow(2, 250 / 1200);
    const gShifted = paint.geometry(xOfCol(30), yOfHz(shiftedHz));
    const hitShifted = paint.partialHitAt(gShifted);
    assert.ok(hitShifted, 'should hit already-grabbed partial at its displayed shifted pitch');
    assert.equal(hitShifted.track.id, 2);
    assert.equal(hitShifted.isSel, true);
    assert.ok(Math.abs(hitShifted.hz - shiftedHz) < 1, 'reported hz should match shifted pitch');
  } finally {
    paint.dispose();
  }
});

test('familyOf grabs full 6-partial harmonic family from fundamental OR from an overtone', () => {
  const { paint, tracks } = createPaintHarness();
  try {
    const famFromRoot = paint.familyOf(tracks[0]); // 220 Hz
    assert.equal(famFromRoot.size, 6);
    for (let id = 1; id <= 6; id++) assert.ok(famFromRoot.has(id));

    const famFromOvertone = paint.familyOf(tracks[2]); // 660 Hz (3rd harmonic)
    assert.equal(famFromOvertone.size, 6, 'Alt-clicking an overtone should anchor to the 220 Hz fundamental');
    for (let id = 1; id <= 6; id++) assert.ok(famFromOvertone.has(id));
  } finally {
    paint.dispose();
  }
});

test('syncPartialHover & syncPartialCursor expose distinct pick / family / grab / dragging / empty cursor states', () => {
  const { paint, canvas, htmlEl, xOfCol, yOfHz } = createPaintHarness();
  try {
    // Unselected hover -> pick
    paint.hover = { x: xOfCol(30), y: yOfHz(660), alt: false, shift: false };
    paint.syncPartialHover();
    assert.equal(canvas.dataset.xwePartialCursor, 'pick');

    // Alt hover over overtone -> family preview of all 6 partials anchored at 220 Hz
    paint.hover = { x: xOfCol(30), y: yOfHz(660), alt: true, shift: false };
    const famHover = paint.syncPartialHover();
    assert.equal(canvas.dataset.xwePartialCursor, 'family');
    assert.equal(famHover.famIds.size, 6);
    assert.equal(famHover.famF0, 220);

    // Select 660 Hz, hover without modifiers -> grab
    paint.selectPartials(new Set([3]));
    paint.hover = { x: xOfCol(30), y: yOfHz(660), alt: false, shift: false };
    paint.syncPartialHover();
    assert.equal(canvas.dataset.xwePartialCursor, 'grab');

    // Active drag -> dragging + html flag
    paint._partialDragging = true;
    paint.syncPartialCursor();
    assert.equal(canvas.dataset.xwePartialCursor, 'dragging');
    assert.equal(htmlEl.dataset.xwePartialDragging, 'true');

    // Release drag & move to empty space (50 Hz) -> cursor attribute cleared
    paint._partialDragging = false;
    paint.hover = { x: xOfCol(30), y: yOfHz(50), alt: false, shift: false };
    paint.syncPartialHover();
    assert.equal(canvas.dataset.xwePartialCursor, undefined);
    assert.equal(htmlEl.dataset.xwePartialDragging, undefined);
  } finally {
    paint.dispose();
  }
});

test('partialDown protects selection on Alt/Shift miss and commits once on pointerup without per-move rewrites', () => {
  const { sandbox, paint, xOfCol, yOfHz } = createPaintHarness();
  try {
    let rewriteCalls = 0;
    paint.rewritePartials = () => { rewriteCalls++; };

    // Grab 660 Hz
    paint.selectPartials(new Set([3]));

    // Accidental Alt-click miss in empty space must NOT wipe selection
    paint.partialDown({ clientX: xOfCol(30), clientY: yOfHz(50), altKey: true, shiftKey: false, pointerId: 1 });
    assert.equal(paint.pSel.size, 1);
    assert.ok(paint.pSel.has(3));

    // Accidental Shift-click miss in empty space must NOT wipe selection
    paint.partialDown({ clientX: xOfCol(30), clientY: yOfHz(50), altKey: false, shiftKey: true, pointerId: 2 });
    assert.equal(paint.pSel.size, 1);
    assert.ok(paint.pSel.has(3));

    // Drag grabbed partial up by +200 ct: 0 rewritePartials calls during move, exactly 1 on pointerup
    const yStart = yOfHz(660);
    const yEnd = yOfHz(660 * Math.pow(2, 200 / 1200));
    paint.partialDown({ clientX: xOfCol(30), clientY: yStart, altKey: false, shiftKey: false, pointerId: 7 });
    assert.equal(paint._partialDragging, true);

    for (let step = 1; step <= 6; step++) {
      const y = yStart + (yEnd - yStart) * (step / 6);
      sandbox.dispatchWindow('pointermove', { clientX: xOfCol(30), clientY: y, altKey: false, shiftKey: false, pointerId: 7, stopPropagation() {} });
    }
    assert.equal(rewriteCalls, 0, 'dragging must not trigger per-frame rewritePartials GC storms');
    assert.ok(Math.abs(paint.pCents - 200) <= 6, `pCents (${paint.pCents}) should track pointer movement`);

    sandbox.dispatchWindow('pointerup', { clientX: xOfCol(30), clientY: yEnd, altKey: false, shiftKey: false, pointerId: 7, stopPropagation() {} });
    assert.equal(paint._partialDragging, false);
    assert.equal(rewriteCalls, 1, 'dragging should commit exactly once on pointerup');
  } finally {
    paint.dispose();
  }
});

test('Tve recorder preview playhead runs zero rAF ticks while paused and only ticks during playback', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'audio', '03_recorder.js'), 'utf8');
  const m = src.match(/function Tve\(e\)\{[\s\S]*?\n\}|function Tve\(e\)\{[\s\S]*?recording-preview-playhead-raf-cancelled"\)\}\}/);
  assert.ok(m, 'Tve function should be present in 03_recorder.js');

  let rafCount = 0;
  let nextId = 1;
  const scheduled = new Map();
  let released = false;
  const ctx = {
    window: { setTimeout, clearTimeout },
    requestAnimationFrame(fn) {
      rafCount++;
      const id = nextId++;
      scheduled.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      scheduled.delete(id);
    },
    Pge: () => ({ markReleased() { released = true; } }),
    IW: (_buf, fb) => fb,
  };
  vm.runInNewContext(m[0] + '\nglobalThis.Tve = Tve;', ctx);

  const listeners = new Map();
  const audioEl = {
    paused: true,
    ended: false,
    currentTime: 0,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type) {
      for (const fn of [...(listeners.get(type) || [])]) fn();
    },
  };

  const reported = [];
  const cleanup = ctx.Tve({
    recordingPreviewUrl: 'blob:test',
    recordingPreviewAudioRef: { current: audioEl },
    recordedBufferRef: { current: null },
    fallbackDurationMs: 10000,
    setRecordingPlayheadMs: ms => reported.push(ms),
    clampValue: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
    previewOffsetRef: { current: 0 },
  });

  // Paused on mount -> zero rAF scheduled, initial 0 ms synced once
  assert.equal(rafCount, 0, 'paused preview must not schedule idle requestAnimationFrame');
  assert.deepEqual(reported, [0]);

  // Play -> schedules rAF and advances playhead
  audioEl.paused = false;
  audioEl.currentTime = 1.25;
  audioEl.emit('play');
  assert.equal(rafCount, 1);
  assert.deepEqual(reported, [0, 1250]);

  // Pause -> cancels active rAF immediately
  audioEl.paused = true;
  audioEl.emit('pause');
  assert.equal(scheduled.size, 0, 'pause must cancel active rAF');

  cleanup();
  assert.equal(released, true);
});
