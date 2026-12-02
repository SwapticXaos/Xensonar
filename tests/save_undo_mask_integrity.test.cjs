const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeClassList() {
  const set = new Set();
  return {
    add(...xs) { for (const x of xs) set.add(x); },
    remove(...xs) { for (const x of xs) set.delete(x); },
    contains(x) { return set.has(x); },
    toggle(x, f) { if (f === undefined) { if (set.has(x)) { set.delete(x); return false; } set.add(x); return true; } if (f) set.add(x); else set.delete(x); return !!f; },
  };
}

function makeEl(tag, attrs = {}) {
  const listeners = {};
  const classList = makeClassList();
  let ctxRecord = null;
  const el = {
    tagName: tag.toUpperCase(),
    attrs: {},
    dataset: {},
    style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' },
    classList,
    children: [],
    parentElement: null,
    isConnected: true,
    hidden: false,
    disabled: false,
    value: '',
    textContent: '',
    innerHTML: '',
    selectedIndex: 0,
    width: 400,
    height: 180,
    clientWidth: 400,
    clientHeight: 180,
    scrollLeft: 0,
    scrollTop: 0,
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'value') this.value = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
    dispatch(ev, payload = {}) { for (const fn of [...(listeners[ev] || [])]) fn(payload); },
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this.textContent += n; continue; }
        n.parentElement = this;
        this.children.push(n);
      }
    },
    prepend(n) { if (n && typeof n !== 'string') { n.parentElement = this; this.children.unshift(n); } },
    insertBefore(n) { if (n && typeof n !== 'string') { n.parentElement = this; this.children.unshift(n); } },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
    remove() { this.isConnected = false; },
    blur() {},
    focus() {},
    contains(other) {
      if (other === this) return true;
      for (const c of this.children) if (c.contains?.(other)) return true;
      return false;
    },
    closest() { return null; },
    setPointerCapture() {},
    releasePointerCapture() {},
    hasPointerCapture() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, right: 400, bottom: 180, width: 400, height: 180 }; },
    getContext() {
      if (!ctxRecord) {
        ctxRecord = {
          canvas: el,
          calls: [],
          createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
          putImageData() {},
          clearRect() {},
          drawImage(...args) { ctxRecord.calls.push({ op: 'drawImage', args }); },
          fillRect(...args) { ctxRecord.calls.push({ op: 'fillRect', fillStyle: ctxRecord.fillStyle, args }); },
          strokeRect(...args) { ctxRecord.calls.push({ op: 'strokeRect', strokeStyle: ctxRecord.strokeStyle, lineWidth: ctxRecord.lineWidth, args }); },
          rect(...args) { ctxRecord.calls.push({ op: 'rect', args }); },
          clip() { ctxRecord.calls.push({ op: 'clip' }); },
          beginPath() {},
          moveTo() {},
          lineTo() {},
          closePath() {},
          arc() {},
          ellipse() {},
          stroke() {},
          fill() {},
          fillText() {},
          measureText: (t) => ({ width: String(t || '').length * 6 }),
          save() {},
          restore() {},
          setLineDash() {},
          translate() {},
          rotate() {},
          scale() {},
        };
      }
      return ctxRecord;
    },
    querySelector(sel) {
      if (sel === '[data-xwe-inline-slot="true"]' || sel === '[data-xwe-launch-slot="true"]') {
        return el.__slotHost || (el.__slotHost = makeEl('div'));
      }
      return null;
    },
    querySelectorAll() { return []; },
    get options() {
      const out = [];
      const walk = list => {
        for (const c of list) {
          if (c.tagName === 'OPTION') out.push(c);
          else if (c.children?.length) walk(c.children);
        }
      };
      walk(this.children);
      return out;
    },
  };
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function makeSandbox() {
  const docEl = makeEl('div');
  const root = {
    Math, Number, String, Array, Object, Map, Set, WeakMap, Promise, Error, DOMException,
    Float32Array, Float64Array, Int32Array, Uint8Array, Uint8ClampedArray, Uint32Array, Uint16Array, DataView, ArrayBuffer,
    JSON, Date, RegExp, console,
    performance: { now: () => Date.now() },
    setTimeout: (fn) => { root.__timers.push(fn); return root.__timers.length; },
    clearTimeout: () => {},
    requestAnimationFrame: (fn) => { root.__rafs.push(fn); return root.__rafs.length; },
    cancelAnimationFrame: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
    CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init?.detail; },
    Blob: class Blob { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    ImageData: class ImageData { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } },
    __timers: [],
    __rafs: [],
    document: {
      hidden: false,
      body: docEl,
      activeElement: null,
      createElement: (tag) => makeEl(tag),
      createElementNS: (_ns, tag) => makeEl(tag),
      createTextNode: (t) => String(t),
      addEventListener: () => {},
      removeEventListener: () => {},
      querySelector: () => makeEl('div'),
      querySelectorAll: () => [],
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    innerWidth: 1400,
    innerHeight: 900,
  };
  root.globalThis = root;
  root.window = root;
  root.self = root;

  const coreSrc = fs.readFileSync('src/post-oct/015-xen-wave-editor-w01-modules.js', 'utf8');
  const spCoreSrc = fs.readFileSync('src/post-oct/015d-xen-wave-spaint-core-w01.js', 'utf8');
  const spUiSrc = fs.readFileSync('src/post-oct/015d-xen-wave-spaint-w01.js', 'utf8');
  const uiSrc = fs.readFileSync('src/post-oct/015d-xen-wave-ui-w01.js', 'utf8');

  const ctx = vm.createContext(root);
  vm.runInContext(coreSrc, ctx, { filename: '015-xen-wave-editor-w01-modules.js' });
  vm.runInContext(spCoreSrc, ctx, { filename: '015d-xen-wave-spaint-core-w01.js' });
  vm.runInContext(spUiSrc, ctx, { filename: '015d-xen-wave-spaint-w01.js' });
  vm.runInContext(uiSrc, ctx, { filename: '015d-xen-wave-ui-w01.js' });
  return root;
}

function makeSource(label, freq = 220, sr = 16000, sec = 1.0) {
  const n = Math.round(sr * sec);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const v = 0.4 * Math.sin(2 * Math.PI * freq * i / sr);
    left[i] = v;
    right[i] = v * 0.9;
  }
  const sourceAsset = {
    channelCount: 2,
    leftSamples: left,
    rightSamples: right,
    monoSamples: left,
    sampleRate: sr,
    durationSec: sec,
  };
  return { id: 'src-' + label, label, durationSec: sec, sourceAsset };
}

function addFakeStroke(paint, gainValue = 2.0) {
  const s = paint.ensureSession(4000, 1000);
  assert.ok(s, 'session created');
  const R = paint.ed.__spCore.ROWS;
  const col = Math.min(3, s.lay.frames - 1);
  const o = col * R;
  const before = new Map();
  const after = new Map();
  const bv = {};
  const av = {};
  for (const n of Object.keys(s.fields)) {
    bv[n] = s.fields[n].map(f => f.slice(o, o + R));
  }
  for (let ch = 0; ch < s.C; ch++) {
    for (let r = 10; r < 25; r++) s.fields.gain[ch][o + r] = gainValue;
  }
  for (const n of Object.keys(s.fields)) {
    av[n] = s.fields[n].map(f => f.slice(o, o + R));
  }
  before.set(col, bv);
  after.set(col, av);
  paint.undoStack.push({ cols: [col], before, after, c0: col, c1: col });
  paint.redoStack = [];
  s.version++;
  // Simulate rendered preview matching current version
  s.preview = s.excerpt.channels.map(ch => ch.slice(0, s.b - s.a).map(v => v * 1.15));
  s.rendered = true;
  s.renderedVersion = s.version;
  paint.sync();
  return { s, col, R };
}

test('Bug 1: Changing purple selection mask or viewport NEVER discards open Spectral Paint strokes', async () => {
  const root = makeSandbox();
  const core = root.__XenWaveCoreW01;
  const src = makeSource('carrier');
  const doc0 = core.create(src);
  const detailCanvas = makeEl('canvas');
  const parent = makeEl('div');
  parent.append(detailCanvas);
  const commits = [];
  const editor = {
    __spCore: root.__XenSpectralPaintCore,
    doc: doc0,
    source: src,
    overlay: makeEl('div'),
    activeWorkspace: 'project',
    channel: 'all',
    nodes: [{ id: 'n1', type: 'fuzz', enabled: true, params: { drive: 20 } }],
    options: { detailCanvas, onViewChange() {} },
    setStatus(msg) { this.lastStatus = msg; },
    canUndoDocument() { return !!this.paint?.canUndo() || !!this.doc?.history?.past?.length; },
    async publish(next, msg, opts) { commits.push({ next, msg, opts }); this.doc = next; },
  };
  root.__XenWaveUIW01 = { ...root.__XenWaveUIW01, viewMode: () => 'spectral', spectralProfile: () => 'turquoise' };

  const paint = root.__XenSpectralPaint.create(editor);
  editor.paint = paint;
  paint.workerFailed = true; // run synchronously on main thread
  paint.mount();
  paint.setTool('fx');

  const { s } = addFakeStroke(paint, 2.2);
  assert.equal(paint.dirty, true);
  assert.equal(paint.activeStrokeCount(), 1);
  assert.equal(paint.applyBtn.textContent, 'Apply Spectral (1)');

  // Drag purple selection mask -> core.setSelection creates a NEW doc wrapper!
  const docAfterMask = core.setSelection(editor.doc, 2000, 10000);
  assert.notEqual(docAfterMask, doc0, 'setSelection returns a new immutable doc wrapper');
  editor.doc = docAfterMask;

  // Zoom viewport -> core.setViewport creates ANOTHER new doc wrapper!
  const docAfterZoom = core.setViewport(editor.doc, 1000, 12000);
  assert.notEqual(docAfterZoom, docAfterMask, 'setViewport returns a new immutable doc wrapper');
  editor.doc = docAfterZoom;

  // Triggering docChanged() and ensureSession() must keep the session & strokes intact!
  paint.docChanged();
  assert.equal(paint.session, s, 'docChanged must NOT discard session on mask/viewport change');
  assert.equal(paint.dirty, true);
  assert.equal(paint.activeStrokeCount(), 1);

  const s2 = paint.ensureSession(5000, 1000);
  assert.equal(s2, s, 'ensureSession must keep existing session after mask/viewport change');
  assert.equal(paint.session.doc, docAfterZoom, 'session.doc stays synced to latest wrapper');

  // Applying spectral paint must succeed and preserve the updated purple selection!
  await paint.apply();
  assert.equal(commits.length, 1, 'Apply Spectral must commit cleanly');
  assert.equal(commits[0].next.selection.start, 2000, 'updated purple selection start preserved on commit');
  assert.equal(commits[0].next.selection.end, 10000, 'updated purple selection end preserved on commit');
  assert.equal(commits[0].opts.preserveChain, true, 'Offline Effect Chain preserved on Spectral Paint apply');
});

test('Bug 2: SpectralPaint.draw() redraws purple selection mask on top of opaque liveImage', () => {
  const root = makeSandbox();
  const core = root.__XenWaveCoreW01;
  const src = makeSource('mask-test');
  const doc = core.setSelection(core.create(src), 3200, 9600);
  const detailCanvas = makeEl('canvas');
  const parent = makeEl('div');
  parent.append(detailCanvas);
  const drawOverlayCalls = [];
  const editor = {
    __spCore: root.__XenSpectralPaintCore,
    doc,
    source: src,
    overlay: makeEl('div'),
    activeWorkspace: 'project',
    channel: 'all',
    nodes: [],
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument: () => false,
    drawEditOverlay(ctx, view, W, H) {
      drawOverlayCalls.push({ ctx, view, W, H });
      ctx.strokeStyle = '#d8b4fe';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(80, 0, 160, H);
    },
  };
  root.__XenWaveUIW01 = { ...root.__XenWaveUIW01, viewMode: () => 'spectral', spectralProfile: () => 'turquoise' };

  const paint = root.__XenSpectralPaint.create(editor);
  editor.paint = paint;
  paint.workerFailed = true;
  paint.mount();
  paint.setTool('fx');
  addFakeStroke(paint, 1.8);

  // Force liveImage path (as while dragging or waiting for spectrogram tiles)
  paint.liveNeeded = () => true;
  paint.liveImage = (W, H) => ({ canvas: makeEl('canvas'), x0: 20, x1: 380, H });

  paint.draw();

  assert.equal(drawOverlayCalls.length, 1, 'drawEditOverlay must be called on top of opaque liveImage');
  assert.equal(drawOverlayCalls[0].W, 400);
  assert.equal(drawOverlayCalls[0].H, 180);
  const ctx = paint.overlay.getContext('2d');
  const drawIdx = ctx.calls.findIndex(c => c.op === 'drawImage');
  const maskIdx = ctx.calls.findIndex(c => c.op === 'strokeRect' && c.strokeStyle === '#d8b4fe');
  assert.ok(drawIdx >= 0 && maskIdx > drawIdx, 'purple mask strokeRect must be drawn AFTER opaque liveImage drawImage');
});

test('Bug 6: Clear is reversible with Undo and Redo', () => {
  const root = makeSandbox();
  const core = root.__XenWaveCoreW01;
  const src = makeSource('clear-undo');
  const detailCanvas = makeEl('canvas');
  const parent = makeEl('div');
  parent.append(detailCanvas);
  const editor = {
    __spCore: root.__XenWaveCoreW01,
    __spCore: root.__XenSpectralPaintCore,
    doc: core.create(src),
    source: src,
    overlay: makeEl('div'),
    activeWorkspace: 'project',
    channel: 'all',
    nodes: [],
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument() { return !!this.paint?.canUndo(); },
  };
  root.__XenWaveUIW01 = { ...root.__XenWaveUIW01, viewMode: () => 'spectral', spectralProfile: () => 'turquoise' };

  const paint = root.__XenSpectralPaint.create(editor);
  editor.paint = paint;
  paint.workerFailed = true;
  paint.mount();
  paint.setTool('brush');

  const { s, col, R } = addFakeStroke(paint, 3.0);
  assert.equal(s.fields.gain[0][col * R + 12], 3.0);
  assert.equal(paint.dirty, true);
  assert.equal(paint.applyBtn.textContent, 'Apply Spectral (1)');

  // Click Clear -> fields reset to default 1.0, dirty becomes false, but Undo can restore!
  paint.clear();
  assert.equal(s.fields.gain[0][col * R + 12], 1.0, 'field reset to default after Clear');
  assert.equal(paint.dirty, false, 'dirty is false immediately after Clear');
  assert.equal(paint.canUndo(), true, 'Clear must remain undoable');
  assert.equal(paint.applyBtn.textContent, 'Apply Spectral');

  // Undo restores the cleared stroke!
  assert.equal(paint.undo(), true);
  assert.equal(s.fields.gain[0][col * R + 12], 3.0, 'Undo restores cleared spectral stroke exactly');
  assert.equal(paint.dirty, true);
  assert.equal(paint.activeStrokeCount(), 1);
  assert.equal(paint.applyBtn.textContent, 'Apply Spectral (1)');

  // Redo re-applies the Clear cleanly!
  assert.equal(paint.redo(), true);
  assert.equal(s.fields.gain[0][col * R + 12], 1.0);
  assert.equal(paint.dirty, false);
});

test('Bug 4 & Bug 5: WaveEditor.update() ignores stale pre-commit React echoes & Apply/Bake protects open Spectral Paint', async () => {
  const root = makeSandbox();
  const core = root.__XenWaveCoreW01;
  const src0 = makeSource('orig', 220);
  const detailCanvas = makeEl('canvas');
  const overviewCanvas = makeEl('canvas');
  const host = makeEl('div');
  host.append(overviewCanvas, detailCanvas);

  const commits = [];
  const detach = root.__XenWaveUIW01.attach({
    detailCanvas,
    overviewCanvas,
    source: src0,
    selection: { fineLoopRange: { startSec: 0.1, durationSec: 0.5 }, detailViewport: { startSec: 0, durationSec: 1.0 } },
    onCommit(res) { commits.push(res); },
    onSelection() {},
    onViewChange() {},
  });

  const ed = root.__XenWaveUIW01.getEditor(detailCanvas);
  assert.ok(ed, 'editor attached');
  assert.equal(root.__XenWaveUIW01.anyOpen(), false, 'anyOpen() false while editor closed');
  ed.open();
  assert.equal(root.__XenWaveUIW01.anyOpen(), true, 'anyOpen() true while editor open');

  // Commit an edit (e.g. Gain +3 dB) -> revision increments and history.past gets 1 entry
  const editedDoc = core.edit(ed.doc, { type: 'gain', db: 3, range: { start: 0, end: ed.doc.frames }, channels: 'all' });
  await ed.publish(editedDoc, 'Gain applied');
  assert.equal(ed.doc.revision, 1);
  assert.equal(ed.doc.history.past.length, 1);
  assert.equal(commits.length, 1);
  const committedSource = commits[0].source;

  // Simulate a stale React re-render passing the OLD pre-commit src0 before setState(committedSource) flushed!
  ed.update({
    detailCanvas,
    overviewCanvas,
    source: src0,
    selection: { fineLoopRange: { startSec: 0.1, durationSec: 0.5 }, detailViewport: { startSec: 0, durationSec: 1.0 } },
    onCommit(res) { commits.push(res); },
    onSelection() {},
    onViewChange() {},
  });
  assert.equal(ed.doc.revision, 1, 'stale pre-commit prop echo must NOT revert revision');
  assert.equal(ed.doc.history.past.length, 1, 'stale pre-commit prop echo must NOT wipe Undo history');
  assert.equal(ed.source.sourceAsset, committedSource.sourceAsset, 'source stays on committed revision');

  // Once React delivers the committed source, stale guard clears and a genuinely new file CAN load later
  ed.update({
    detailCanvas,
    overviewCanvas,
    source: committedSource,
    selection: { fineLoopRange: { startSec: 0.1, durationSec: 0.5 }, detailViewport: { startSec: 0, durationSec: 1.0 } },
    onCommit(res) { commits.push(res); },
    onSelection() {},
    onViewChange() {},
  });
  assert.equal(ed.doc.revision, 1);

  // Bug 5 / UX auto-commit: Apply / Bake must auto-commit open Spectral Paint strokes before baking FX chain (no dead-end blocker!)
  ed.nodes = [{ id: 'fx-1', type: 'fuzz', enabled: true, params: { drive: 20 }, targetRange: { start: 0, end: ed.doc.frames }, channels: 'all' }];
  let blockedCalled = 0;
  let applyCalled = 0;
  ed.paint = {
    dirty: true,
    canUndo: () => true,
    activeStrokeCount: () => 2,
    blocked() { blockedCalled++; },
    async apply() {
      applyCalled++;
      this.dirty = false;
      return true;
    },
    requestDraw() {},
    docChanged() {},
    unmount() {},
    dispose() {},
  };
  await ed.applyChain();
  assert.equal(blockedCalled, 0, 'Apply / Bake must NOT block with dead-end warning when chain is non-empty');
  assert.equal(applyCalled, 1, 'Apply / Bake auto-commits open spectral strokes first');
  assert.equal(ed.paint.dirty, false, 'spectral strokes cleared after auto-commit');

  // When chain is empty and spectral paint is dirty, Apply / Bake delegates cleanly to paint.apply()!
  ed.nodes = [];
  ed.paint.dirty = true;
  await ed.applyChain();
  assert.equal(applyCalled, 2, 'Apply / Bake commits open spectral paint when no chain stages exist');

  // Legitimate brand-new file DOES reset the editor cleanly
  const brandNewSrc = makeSource('brand-new', 440);
  ed.update({
    detailCanvas,
    overviewCanvas,
    source: brandNewSrc,
    selection: { fineLoopRange: { startSec: 0, durationSec: 0.5 }, detailViewport: { startSec: 0, durationSec: 1.0 } },
    onCommit() {},
    onSelection() {},
    onViewChange() {},
  });
  assert.equal(ed.source.sourceAsset, brandNewSrc.sourceAsset, 'genuinely new file replaces source');
  assert.equal(ed.doc.revision, 0, 'genuinely new file starts fresh doc');

  detach();
  assert.equal(root.__XenWaveUIW01.anyOpen(), false, 'anyOpen() false after detach');
});

test('Bug 3: lab.js __loadDonorLibrary preserves open Wave Editor source on Use as Donor (apply=true)', () => {
  const labSrc = fs.readFileSync('src/rooms/lab.js', 'utf8');
  const idx = labSrc.indexOf('const __loadDonorLibrary=P.useCallback');
  assert.ok(idx > 0, '__loadDonorLibrary found in lab.js');
  const snippet = labSrc.slice(idx, idx + 900);
  assert.match(snippet, /const __keepWaveSource=apply&&!!globalThis\.__XenWaveUIW01\?\.anyOpen\?\.\(\)/, 'checks anyOpen() when apply=true');
  assert.match(snippet, /if\(!__keepWaveSource\)\{l\(J\.source\);d\(J\.selection\);/, 'only overwrites Material Intake source when NOT keeping open Wave Editor source');
});
