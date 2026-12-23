'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { readSpaintChunk } = require('./helpers/load_section.cjs');

function createHarness() {
  const winListeners = new Map();
  const docListeners = new Map();
  const makeEl = (tag = 'div') => {
    const el = {
      tagName: String(tag).toUpperCase(),
      style: {},
      dataset: {},
      className: '',
      hidden: false,
      disabled: false,
      value: '',
      textContent: '',
      width: 640,
      height: 240,
      attrs: {},
      classList: {
        _set: new Set(),
        toggle(k, v) { if (v === undefined) { if (this._set.has(k)) this._set.delete(k); else this._set.add(k); } else if (v) this._set.add(k); else this._set.delete(k); },
        add(k) { this._set.add(k); },
        remove(k) { this._set.delete(k); },
        contains(k) { return this._set.has(k); },
      },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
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
        clearRect() {},
        save() {},
        restore() {},
        beginPath() {},
        arc() {},
        ellipse() {},
        moveTo() {},
        lineTo() {},
        stroke() {},
        fill() {},
        fillRect() {},
        fillText() {},
        drawImage() {},
        setLineDash() {},
        translate() {},
        rotate() {},
        scale() {},
        rect() {},
        clip() {},
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
      }),
    };
    return el;
  };

  const docEl = { dataset: {}, style: {} };
  const detailCanvas = makeEl('canvas');
  const scratchCanvas = makeEl('canvas');

  const root = {
    Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array, Uint8ClampedArray,
    ArrayBuffer, DataView, Math, Map, Set, WeakMap, WeakSet, Array, Object, Number, String, Boolean,
    Promise, Date, JSON, RegExp, Error, TypeError,
    console,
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
    dispatchWindow(type, ev = {}) {
      for (const fn of [...(winListeners.get(type) || [])]) fn(ev);
    },
    document: {
      hidden: false,
      documentElement: docEl,
      createElement: makeEl,
      addEventListener(type, fn) {
        if (!docListeners.has(type)) docListeners.set(type, new Set());
        docListeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        docListeners.get(type)?.delete(fn);
      },
      dispatch(type, ev = {}) {
        for (const fn of [...(docListeners.get(type) || [])]) fn(ev);
      },
    },
    __XenWaveUIW01: { viewMode: () => 'spectral', spectralProfile: () => 'turquoise' },
    __XenWaveSpectral: {
      setInteractivePriority() {},
      retire() {},
      hasState: () => false,
      seedFrom: () => false,
      progress: () => ({ complete: true }),
    },
    __XenWaveCoreW01: {
      commitRender(doc, next, meta) {
        return {
          ...doc,
          id: next.documentId || doc.id,
          revision: (doc.revision || 0) + 1,
          channels: next.channels,
          sampleRate: next.sampleRate,
          frames: next.channels[0].length,
          selection: next.selection,
          history: { past: [doc], future: [] },
          lastMeta: meta,
        };
      },
      undo(doc) { return doc?.history?.past?.[0] || doc; },
    },
  };
  root.window = root;
  root.globalThis = root;
  root.self = root;
  root.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;

  vm.runInNewContext(readSpaintChunk(), root);

  const sr = 48000;
  const frames = Math.round(sr * 1.2);
  const pcm = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    pcm[i] = 0.25 * Math.sin((2 * Math.PI * 440 * i) / sr) + 0.2 * Math.sin((2 * Math.PI * 880 * i) / sr);
  }

  const statuses = [];
  const published = [];
  const ed = {
    doc: {
      id: 'doc-hardening-1',
      revision: 1,
      name: 'TestClip',
      sampleRate: sr,
      frames,
      channels: [pcm.slice()],
      viewport: { start: 0, end: frames },
      selection: { start: 0, end: frames },
    },
    overlay: {},
    keysOn: true,
    channel: 'all',
    activeWorkspace: 'project',
    freqView: { lo: 0, hi: 1 },
    scratchCanvas,
    options: {
      detailCanvas,
      onViewChange() {},
    },
    setStatus(msg) { statuses.push(msg); },
    canUndoDocument: () => false,
    publishBehavior: null,
    async publish(edited, msg, opts) {
      if (typeof ed.publishBehavior === 'function') {
        return ed.publishBehavior(edited, msg, opts);
      }
      published.push({ edited, msg, opts });
      ed.doc = edited;
    },
  };

  const paint = root.__XenSpectralPaint.create(ed);
  // Keep tests deterministic without Worker spawns
  paint.workerFailed = true;
  paint.setTool('morph');
  return { root, paint, ed, detailCanvas, scratchCanvas, docEl, statuses, published };
}

test('1) Space-Morph & Chaos-Stern whole-patch drags execute dab ONCE per pointermove (no 64x coalesced freeze)', (t) => {
  const { root, paint } = createHarness();
  t.after(() => paint.dispose());
  paint.morphMode = 'push';
  paint.size = 24;
  paint._spaceHeld = true;
  paint.laneLock = 0;

  const s = paint.ensureSession(24000, 24000);
  assert.ok(s);

  let liftDabCalls = 0;
  const origLiftDab = paint.liftDab.bind(paint);
  paint.liftDab = (...args) => { liftDabCalls++; return origLiftDab(...args); };

  const downEv = {
    button: 0, pointerId: 11, clientX: 200, clientY: 120,
    altKey: false, shiftKey: false,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  };
  paint.startStroke(downEv, s);
  assert.ok(paint.stroke?.lift, 'Space-Morph should initialize st.lift');
  const callsAfterDown = liftDabCalls;

  // Simulate a fast 400px drag delivering 12 coalesced pointermove samples in a single frame
  const coalesced = [];
  for (let i = 1; i <= 12; i++) {
    coalesced.push({
      pointerId: 11, clientX: 200 + i * 30, clientY: 120 - i * 8,
      altKey: false, shiftKey: false,
      stopPropagation() {},
    });
  }
  const moveEv = {
    pointerId: 11, clientX: 560, clientY: 24,
    altKey: false, shiftKey: false,
    stopPropagation() {},
    getCoalescedEvents: () => coalesced,
  };
  root.dispatchWindow('pointermove', moveEv);
  assert.equal(liftDabCalls - callsAfterDown, 1, 'whole-patch Space-Lift must evaluate liftDab ONCE per pointermove, not 64x*12');

  root.dispatchWindow('pointerup', { pointerId: 11, stopPropagation() {} });
  assert.equal(paint.stroke, null);

  // Repeat for Chaos-Stern Radial + Space
  paint.morphMode = 'radial';
  paint._spaceHeld = true;
  let starDabCalls = 0;
  const origStarDab = paint.starDab.bind(paint);
  paint.starDab = (...args) => { starDabCalls++; return origStarDab(...args); };

  paint.startStroke({ ...downEv, pointerId: 12, clientX: 260, clientY: 120 }, s);
  assert.ok(paint.stroke?.star?.space, 'Chaos-Stern + Space should initialize st.star.space');
  const starAfterDown = starDabCalls;
  root.dispatchWindow('pointermove', { ...moveEv, pointerId: 12, clientX: 480, clientY: 40 });
  assert.equal(starDabCalls - starAfterDown, 1, 'whole-patch Chaos-Stern must evaluate starDab ONCE per pointermove');
  root.dispatchWindow('pointerup', { pointerId: 12, stopPropagation() {} });
});

test('2) Multi-layer live compositeFields invalidation during stroke + clean Undo of dynamically created lift slots', (t) => {
  const { root, paint } = createHarness();
  t.after(() => paint.dispose());
  paint.morphMode = 'push';
  paint.size = 20;
  const s = paint.ensureSession(24000, 24000);
  // Add Layer 2 so compositeFields uses multi-layer compositing cache
  const l2 = paint.addLayer();
  assert.equal(s.layers.length, 2);
  assert.equal(s.activeLayerId, l2.id);

  // Warm the composite cache before the stroke
  const compBefore = paint.compositeFields(s);
  assert.ok(s.compKey.length > 0);
  assert.equal(compBefore.lg, undefined);

  // Start Space-Lift stroke on Layer 2
  paint._spaceHeld = true;
  paint.laneLock = 0;
  paint.startStroke({
    button: 0, pointerId: 21, clientX: 240, clientY: 120,
    altKey: false, shiftKey: false,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  }, s);
  root.dispatchWindow('pointermove', { pointerId: 21, clientX: 290, clientY: 85, altKey: false, shiftKey: false, stopPropagation() {} });

  // Mid-stroke, compositeFields MUST reflect the active lift (not return stale pre-stroke cache)
  assert.equal(s.compKey, '', 'liftDirty must clear s.compKey during active multi-layer stroke');
  const compMid = paint.compositeFields(s);
  assert.ok(compMid.lg && compMid.lg[0].some(v => v > 0), 'mid-stroke compositeFields must contain active Space-Lift lg');

  root.dispatchWindow('pointerup', { pointerId: 21, stopPropagation() {} });

  // Now simulate a stroke entry where a newly allocated lift slot (lx1/ly1/lg1) exists in `after` but NOT in `before`
  const col = paint.undoStack.at(-1).cols[0];
  paint.ensureFields(['lx1', 'ly1', 'lg1']);
  const R = root.__XenSpectralPaintCore.ROWS;
  l2.fields.lg1[0][col * R + 100] = 0.75;
  const lastEntry = paint.undoStack.at(-1);
  // Ensure `before` does not have lg1 while `after` does
  delete lastEntry.before.get(col).lg1;
  lastEntry.after.get(col).lg1 = [new Float32Array(R).fill(0.75)];

  assert.equal(paint.undo(), true);
  assert.equal(l2.fields.lg1[0][col * R + 100], 0, 'Undo must reset dynamically allocated lift slot fields absent from entry.before back to default 0');
});

test('3) Monotonic layer.rev prevents MaterialGraph cache collisions across stroke -> undo -> clear and mergeLayerDown', (t) => {
  const { root, paint } = createHarness();
  t.after(() => paint.dispose());
  const MG = root.__XenMaterialGraph;
  paint.morphMode = 'push';
  paint.size = 18;
  const s = paint.ensureSession(24000, 24000);
  const l1 = s.layers[0];

  // Stroke 1 on Layer 1
  paint._spaceHeld = true;
  paint.startStroke({ button: 0, pointerId: 31, clientX: 200, clientY: 120, altKey: false, shiftKey: false }, s);
  root.dispatchWindow('pointermove', { pointerId: 31, clientX: 240, clientY: 95, altKey: false, shiftKey: false, stopPropagation() {} });
  root.dispatchWindow('pointerup', { pointerId: 31, stopPropagation() {} });
  const revAfterStroke1 = l1.rev;
  const keyAfterStroke1 = MG.computeCompositeKey(s.layers);

  // Stroke 2 on Layer 1
  paint.startStroke({ button: 0, pointerId: 32, clientX: 300, clientY: 120, altKey: false, shiftKey: false }, s);
  root.dispatchWindow('pointermove', { pointerId: 32, clientX: 340, clientY: 90, altKey: false, shiftKey: false, stopPropagation() {} });
  root.dispatchWindow('pointerup', { pointerId: 32, stopPropagation() {} });
  const revAfterStroke2 = l1.rev;
  assert.ok(revAfterStroke2 > revAfterStroke1);

  // Undo Stroke 2 -> l1.rev returns to revAfterStroke1
  paint.undo();
  assert.equal(l1.rev, revAfterStroke1);

  // Clear Layer 1 -> rev MUST be strictly greater than revAfterStroke2 (NOT revAfterStroke1 + 1 == revAfterStroke2!)
  paint.clear(true);
  assert.ok(l1.rev > revAfterStroke2, `clear() must assign monotonic rev > ${revAfterStroke2}, got ${l1.rev}`);
  assert.notEqual(MG.computeCompositeKey(s.layers), keyAfterStroke1);

  // Undo clear -> restores Stroke 1; add Layer 2 and Merge Down -> merged rev must strictly exceed previous max rev
  const revAfterClear = l1.rev;
  paint.undo();
  paint.addLayer();
  paint.mergeLayerDown();
  assert.ok(s.layers[0].rev > revAfterClear, `mergeLayerDown() must assign monotonic rev > ${revAfterClear}, got ${s.layers[0].rev}`);
});

test('4) Undoing a Space-Lift stroke preserves hasTimeWarp=true so MaterialGraph plans full render (never incremental splice)', (t) => {
  const { root, paint } = createHarness();
  t.after(() => paint.dispose());
  const MG = root.__XenMaterialGraph;
  paint.morphMode = 'push';
  paint.size = 18;
  const s = paint.ensureSession(24000, 24000);
  const g = paint.ensureMaterialGraph(s);

  // Stroke 1: simple gain edit so session stays dirty after Stroke 2 is undone
  paint.setTool('brush');
  paint.startStroke({ button: 0, pointerId: 40, clientX: 120, clientY: 120, altKey: false, shiftKey: false }, s);
  root.dispatchWindow('pointermove', { pointerId: 40, clientX: 150, clientY: 120, altKey: false, shiftKey: false, stopPropagation() {} });
  root.dispatchWindow('pointerup', { pointerId: 40, stopPropagation() {} });

  // Stroke 2: Space-Morph lift stroke
  paint.setTool('morph');
  paint._spaceHeld = true;
  paint.startStroke({ button: 0, pointerId: 41, clientX: 320, clientY: 120, altKey: false, shiftKey: false }, s);
  root.dispatchWindow('pointermove', { pointerId: 41, clientX: 350, clientY: 80, altKey: false, shiftKey: false, stopPropagation() {} });
  root.dispatchWindow('pointerup', { pointerId: 41, stopPropagation() {} });

  // Record a fake cached render as baseEntry so incremental evaluation would be considered if hasTimeWarp were false
  const compKey = MG.computeCompositeKey(s.layers);
  const paramsKey = MG.computeRenderParamsKey(paint.materialRenderParams(s));
  MG.recordResult(g, {
    cacheKey: MG.computeRenderKey(g.source.fingerprint, compKey, paramsKey),
    compositeKey: compKey,
    renderParamsKey: paramsKey,
    layers: s.layers,
    channels: [new Float32Array(s.b - s.a)],
    mode: 'full',
  });

  // Undo Stroke 2: Space-Lift fields return to 0, yet dirtyByLayer MUST carry hasTimeWarp=true
  paint.undo();
  const dirtyEntries = [...g.dirtyByLayer.values()];
  assert.ok(dirtyEntries.some(d => d.hasTimeWarp === true), 'Undoing a Space-Lift stroke must mark dirtyByLayer.hasTimeWarp = true');

  const dirtyHasTimeWarp = dirtyEntries.some(d => d?.hasTimeWarp);
  const plan = MG.planEvaluation(g, {
    layers: s.layers,
    renderParams: paint.materialRenderParams(s),
    hasTimeWarp: dirtyHasTimeWarp,
    forceFull: false,
  });
  assert.notEqual(plan.mode, 'incremental', 'MaterialGraph must NOT choose incremental splice after undoing a Space-Lift stroke');
});

test('5) apply() finishes active stroke, refuses all-muted wipe, rolls back on publish error, blocks concurrent clicks, and succeeds cleanly', async (t) => {
  const { root, paint, ed, published } = createHarness();
  t.after(() => paint.dispose());
  paint.morphMode = 'push';
  paint.size = 20;
  const s = paint.ensureSession(24000, 24000);

  // Start a Space-Morph stroke and DO NOT release pointerup before calling apply()
  paint._spaceHeld = true;
  paint.startStroke({ button: 0, pointerId: 51, clientX: 220, clientY: 120, altKey: false, shiftKey: false }, s);
  root.dispatchWindow('pointermove', { pointerId: 51, clientX: 260, clientY: 85, altKey: false, shiftKey: false, stopPropagation() {} });
  assert.ok(paint.stroke, 'stroke is still active');

  // Mute the only edited layer -> apply() MUST finish the stroke, refuse to bake empty audio, and keep the session!
  paint.toggleLayerVisible(s.layers[0].id);
  assert.equal(paint.stroke, null, 'toggleLayerVisible must cleanly finish active stroke first');
  assert.equal(paint.dirty, true);
  const mutedApply = await paint.apply();
  assert.equal(mutedApply, false, 'apply() must refuse to wipe layers when all edited layers are muted');
  assert.equal(paint.session, s, 'session must remain open after refused muted apply');

  // Unmute the layer and make publish() reject once -> apply() MUST roll back without losing session or undoStack!
  paint.toggleLayerVisible(s.layers[0].id);
  let blockedDuringApply = false;
  ed.publishBehavior = async () => {
    // Concurrent click while applying must be ignored without starting a stroke
    paint.pointerDown({
      button: 0, pointerId: 52, clientX: 150, clientY: 120,
      altKey: false, shiftKey: false,
      preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
    });
    blockedDuringApply = paint.stroke === null;
    throw new Error('simulated publish failure');
  };
  const failedApply = await paint.apply();
  assert.equal(failedApply, false);
  assert.equal(blockedDuringApply, true, 'pointerDown must be blocked while apply() is in flight');
  assert.equal(paint.session, s, 'failed publish() must restore open session losslessly');
  assert.ok(paint.undoStack.length >= 1, 'failed publish() must preserve undoStack');

  // Now allow publish() to succeed -> apply() must drain render and publish edited PCM!
  ed.publishBehavior = null;
  const okApply = await paint.apply();
  assert.equal(okApply, true, 'apply() must succeed once publish() resolves');
  assert.equal(paint.session, null);
  assert.equal(published.length, 1);
  assert.ok(paint.appliedArchiveForCurrentDoc(), 'Reopen Layers archive must be recorded for published doc');
});

test('6) Cursor & Space-lock state machine never leaves grab/hand or Space-lock attributes stuck across blur, visibilitychange, tool switch, and partial drag', (t) => {
  const { root, paint, detailCanvas, scratchCanvas, docEl } = createHarness();
  t.after(() => paint.dispose());
  paint.setTool('morph');

  // Simulate stale grab cursors from Select/Move mode + partial drag
  detailCanvas.dataset.xweHoverHit = 'move';
  scratchCanvas.style.cursor = 'grab';
  docEl.dataset.xwePartialDragging = 'true';
  docEl.dataset.xweSpaceLock = 'true';
  paint._spaceHeld = true;
  paint.laneLock = 0;
  paint._partialDragging = true;

  // Switching tool or calling sync() while painting must clear stale hover/grab cursors
  paint.sync();
  assert.equal(detailCanvas.dataset.xweHoverHit, undefined, 'sync() while painting must clear stale xweHoverHit="move"');
  assert.equal(scratchCanvas.style.cursor, '', 'sync() while painting must clear stale scratchCanvas grab cursor');

  // Window blur must clear Space-lock AND xwePartialDragging AND finish any orphaned stroke
  const s = paint.ensureSession(24000, 24000);
  paint._spaceHeld = true;
  paint.laneLock = 0;
  docEl.dataset.xweSpaceLock = 'true';
  docEl.dataset.xwePartialDragging = 'true';
  paint.startStroke({ button: 0, pointerId: 61, clientX: 200, clientY: 120, altKey: false, shiftKey: false }, s);
  assert.ok(paint.stroke);

  root.dispatchWindow('blur');
  assert.equal(paint.stroke, null, 'blur must cleanly finish orphaned active stroke');
  assert.equal(paint._spaceHeld, false);
  assert.equal(paint.laneLock, null);
  assert.equal(docEl.dataset.xweSpaceLock, undefined);
  assert.equal(docEl.dataset.xwePartialDragging, undefined);

  // visibilitychange (hidden) must also clear Space-lock and partial dragging
  paint._spaceHeld = true;
  docEl.dataset.xweSpaceLock = 'true';
  docEl.dataset.xwePartialDragging = 'true';
  root.document.hidden = true;
  root.document.dispatch('visibilitychange');
  assert.equal(paint._spaceHeld, false);
  assert.equal(docEl.dataset.xweSpaceLock, undefined);
  assert.equal(docEl.dataset.xwePartialDragging, undefined);
});

test('7) compositeLayers distributes >4 Space-Lift slots across layers to the least-overlapping output slot', () => {
  const { root } = createHarness();
  const LAY = root.__XenSpectralLayers;
  const P = root.__XenSpectralPaintCore;
  const frames = 8, C = 1, R = 16;

  const mkLiftLayer = (id, colStart, colEnd, dyVal) => {
    const l = LAY.createLayer({ id, name: id, frames, C, rows: R });
    l.fields.lx = [new Float32Array(frames * R)];
    l.fields.ly = [new Float32Array(frames * R)];
    l.fields.lg = [new Float32Array(frames * R)];
    for (let c = colStart; c <= colEnd; c++) {
      for (let r = 2; r <= 6; r++) {
        l.fields.lg[0][c * R + r] = 0.9;
        l.fields.ly[0][c * R + r] = dyVal;
      }
    }
    return l;
  };

  // 5 layers: L1 occupies cols 0..1 (slot 0), L2..L4 occupy cols 2..7 (slots 1..3),
  // L5 occupies cols 0..1? No — L5 occupies cols 0..1? Wait: L1 is cols 0..1, L4 is cols 6..7,
  // make L5 occupy cols 2..3 while L1 only occupies cols 0..1 -> slot 0 has ZERO overlap with L5,
  // whereas slot 3 (L4) overlaps cols 2..3!
  const layers = [
    mkLiftLayer('l1', 0, 1, 0.1),  // -> slot 0 (cols 0..1)
    mkLiftLayer('l2', 2, 3, 0.2),  // -> slot 1 (cols 2..3)
    mkLiftLayer('l3', 2, 3, 0.3),  // -> slot 2 (cols 2..3)
    mkLiftLayer('l4', 2, 3, 0.4),  // -> slot 3 (cols 2..3)
    mkLiftLayer('l5', 2, 3, 0.45), // -> must pick slot 0 (zero overlap at cols 2..3!) instead of clobbering slot 3!
  ];
  const comp = LAY.compositeLayers(layers, frames, C, P.FIELD_DEFAULTS, { rows: R });
  // Slot 3 (lg3) must still have L4's dyVal (0.4), NOT overwritten by L5 (0.45)
  assert.ok(Math.abs(comp.ly3[0][2 * R + 4] - 0.4) < 1e-5, 'slot 3 must retain L4 without being clobbered');
  // Slot 0 (lg) must hold both L1 at col 0 (0.1) AND L5 at col 2 (0.45) cleanly!
  assert.ok(Math.abs(comp.ly[0][0 * R + 4] - 0.1) < 1e-5, 'slot 0 must retain L1 at col 0');
  assert.ok(Math.abs(comp.ly[0][2 * R + 4] - 0.45) < 1e-5, 'slot 0 must receive non-overlapping L5 at col 2');
});
