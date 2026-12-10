'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeNode(tag, counters) {
  const children = [];
  const attrs = {};
  const classes = new Set();
  const listeners = new Map();
  let ctx2d = null;

  const node = {
    tagName: String(tag || 'DIV').toUpperCase(),
    dataset: {},
    style: {},
    width: 0,
    height: 0,
    clientWidth: 0,
    clientHeight: 0,
    scrollLeft: 0,
    scrollTop: 0,
    textContent: '',
    parentElement: null,
    isConnected: false,
    children,
    classList: {
      add: (...cs) => cs.forEach(c => classes.add(c)),
      remove: (...cs) => cs.forEach(c => classes.delete(c)),
      contains: c => classes.has(c),
    },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k] ?? null; },
    append(...els) {
      for (const el of els) {
        if (!el || typeof el !== 'object') continue;
        if (el.parentElement && el.parentElement !== node) {
          const i = el.parentElement.children.indexOf(el);
          if (i >= 0) el.parentElement.children.splice(i, 1);
        }
        el.parentElement = node;
        el.isConnected = node.isConnected;
        if (!children.includes(el)) children.push(el);
        for (const ch of el.children || []) ch.isConnected = el.isConnected;
      }
    },
    remove() {
      if (this.parentElement) {
        const i = this.parentElement.children.indexOf(this);
        if (i >= 0) this.parentElement.children.splice(i, 1);
        this.parentElement = null;
      }
      this.isConnected = false;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    getBoundingClientRect() {
      counters.rectReads++;
      return { left: 100, top: 50, right: 900, bottom: 450, width: 800, height: 400 };
    },
    getContext() {
      if (!ctx2d) {
        let shadowBlurVal = 0;
        const grad = { addColorStop() {} };
        ctx2d = {
          get shadowBlur() { return shadowBlurVal; },
          set shadowBlur(v) {
            shadowBlurVal = v;
            if (v > 0) counters.shadowBlurNonZero++;
          },
          shadowColor: '',
          strokeStyle: '',
          fillStyle: '',
          lineWidth: 1,
          lineJoin: 'miter',
          lineCap: 'butt',
          miterLimit: 10,
          globalAlpha: 1,
          font: '',
          textBaseline: 'alphabetic',
          save() {},
          restore() {},
          clearRect() { counters.clears.set(node, (counters.clears.get(node) || 0) + 1); },
          beginPath() {},
          closePath() {},
          moveTo() {},
          lineTo() {},
          quadraticCurveTo() {},
          arc() {},
          ellipse() {},
          rect() {},
          roundRect() {},
          clip() {},
          translate() {},
          scale() {},
          rotate() {},
          setLineDash() {},
          stroke() { counters.strokes.set(node, (counters.strokes.get(node) || 0) + 1); },
          fill() {},
          fillRect() {},
          strokeRect() {},
          fillText() {},
          measureText(t) { return { width: String(t || '').length * 6 }; },
          createRadialGradient() { return grad; },
          createLinearGradient() { return grad; },
          drawImage() {},
          getImageData() {
            counters.getImageDataCalls++;
            return { data: new Uint8ClampedArray(16) };
          },
          putImageData() { counters.putImageDataCalls++; },
        };
      }
      return ctx2d;
    },
  };
  return node;
}

function loadSpaintHarness() {
  const counters = {
    rectReads: 0,
    shadowBlurNonZero: 0,
    getImageDataCalls: 0,
    putImageDataCalls: 0,
    clears: new Map(),
    strokes: new Map(),
  };

  let fakeNow = 1000;
  let rafId = 1;
  const rafQueue = new Map();

  const docEl = { dataset: {} };
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    WeakMap,
    Float32Array,
    Int32Array,
    Uint32Array,
    Uint8Array,
    Uint8ClampedArray,
    performance: { now: () => fakeNow },
    localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame(fn) {
      const id = rafId++;
      rafQueue.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafQueue.delete(id);
    },
    setTimeout(fn) { return 1; },
    clearTimeout() {},
    setInterval() { return 1; },
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
    document: {
      documentElement: docEl,
      createElement: tag => makeNode(tag, counters),
    },
    __XenWaveUIW01: {
      viewMode: () => 'spectral',
      spectralProfile: () => 'turquoise',
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const rel of [
    'src/post-oct/015d-xen-wave-spaint-core-w01.js',
    'src/post-oct/015d-xen-wave-spaint-w01.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }

  const parent = makeNode('div', counters);
  parent.isConnected = true;
  parent.getBoundingClientRect = () => {
    counters.rectReads++;
    return { left: 100, top: 50, right: 900, bottom: 450, width: 800, height: 400 };
  };
  const detailCanvas = makeNode('canvas', counters);
  detailCanvas.width = 1600;
  detailCanvas.height = 800;
  detailCanvas.clientWidth = 800;
  detailCanvas.clientHeight = 400;
  parent.append(detailCanvas);

  const sr = 48000;
  const frames = sr * 2;
  const chL = new Float32Array(frames);
  const chR = new Float32Array(frames);

  const editor = {
    doc: {
      id: 'cursor-perf-doc',
      revision: 1,
      sampleRate: sr,
      frames,
      channels: [chL, chR],
      selection: { start: 0, end: frames },
      viewport: { start: 0, end: frames },
    },
    overlay: makeNode('div', counters),
    channel: 'all',
    activeWorkspace: 'project',
    freqView: { lo: 0, hi: 1 },
    keysOn: true,
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument() { return false; },
  };

  const sp = ctx.__XenSpectralPaint.create(editor);
  return {
    sp,
    ctx,
    editor,
    parent,
    detailCanvas,
    counters,
    advanceNow: ms => { fakeNow += ms; },
    flushRaf: () => {
      const fns = [...rafQueue.values()];
      rafQueue.clear();
      for (const fn of fns) fn(fakeNow);
    },
    pendingRafCount: () => rafQueue.size,
  };
}

test('SPAINT-CURSOR-02: Morph Chaos Star hover uses cached GPU sprite with 0 getImageData, 0 shadowBlur, 0 overlay redraws, and 0 per-move reflows', () => {
  const h = loadSpaintHarness();
  const { sp, detailCanvas, counters } = h;
  sp.tool = 'morph';
  sp.morphMode = 'push';
  sp.morphAxis = 'free';
  sp.morphCursor = 'complement';
  sp.size = 36;

  // First hover warms geometry cache & renders sprite ONCE
  sp.onHover({ currentTarget: detailCanvas, clientX: 250, clientY: 140, shiftKey: false, altKey: false });
  assert.ok(sp.spriteEl, 'GPU cursor sprite canvas created');
  assert.equal(sp.spriteClip.style.display, 'block', 'sprite clip shown');
  assert.equal(sp.mirrorClip.style.display, 'block', 'stereo L+R mirror clip shown');
  assert.equal(sp.hzBadgeEl.style.display, 'block', 'floating Hz badge shown');
  assert.equal(detailCanvas.dataset.xweMorphStarCursor, 'true', 'OS cursor hidden while Chaos Star is active');
  assert.equal(sp.spriteEl.style.mixBlendMode, '', 'default complement mode uses standard GPU compositing (no backdrop readback)');

  const spriteStrokesAfterWarmup = counters.strokes.get(sp.spriteEl) || 0;
  assert.ok(spriteStrokesAfterWarmup > 0, 'Chaos Star sprite drawn on initial warm-up');

  // Reset counters & spy on draw()
  let overlayDrawCalls = 0;
  const origDraw = sp.draw.bind(sp);
  sp.draw = (...args) => { overlayDrawCalls++; return origDraw(...args); };
  const rectsBefore = counters.rectReads;

  // Simulate 200 rapid pointer moves across both L and R stereo lanes
  for (let i = 0; i < 200; i++) {
    h.advanceNow(4); // 250 Hz mouse input (total 800 ms < 2000 ms cache TTL)
    const x = 150 + (i * 3.1) % 700;
    const y = 70 + (i * 1.9) % 360;
    sp.onHover({ currentTarget: detailCanvas, clientX: x, clientY: y, shiftKey: false, altKey: false });
  }
  h.flushRaf();

  assert.equal(overlayDrawCalls, 0, '200 hover moves must trigger 0 full-overlay draw() calls');
  assert.equal(counters.rectReads - rectsBefore, 0, '200 hover moves must trigger 0 getBoundingClientRect() layout reflows');
  assert.equal(counters.getImageDataCalls, 0, 'Morph Chaos Star must NEVER call getImageData() GPU readback');
  assert.equal(counters.putImageDataCalls, 0, 'Morph Chaos Star must NEVER call putImageData()');
  assert.equal(counters.shadowBlurNonZero, 0, 'Cursor rendering must NEVER trigger WebKitGTK shadowBlur Gaussian passes');
  assert.equal(counters.strokes.get(sp.spriteEl), spriteStrokesAfterWarmup, 'Chaos Star sprite canvas must NOT redraw on mouse movement');
  assert.match(sp.spriteEl.style.transform, /^translate3d\(-?\d+\.\dpx,-?\d+\.\dpx,0\)$/, 'Sprite moves synchronously via GPU translate3d()');
  assert.match(sp.mirrorSpriteEl.style.transform, /^translate3d\(-?\d+\.\dpx,-?\d+\.\dpx,0\)$/, 'Mirror ring moves synchronously via GPU translate3d()');
  assert.match(sp.hzBadgeEl.style.transform, /^translate3d\(-?\d+\.\dpx,-?\d+\.\dpx,0\)$/, 'Hz readout moves synchronously via GPU translate3d()');

  // Verify active stereo lane clipping switches between top (0px) and bottom (200px)
  sp.onHover({ currentTarget: detailCanvas, clientX: 400, clientY: 120, shiftKey: false, altKey: false });
  assert.equal(sp.spriteClip.style.top, '0px', 'Lane L clip anchored at top=0px');
  assert.equal(sp.mirrorClip.style.top, '200px', 'Mirror clip anchored at Lane R top=200px');

  sp.onHover({ currentTarget: detailCanvas, clientX: 400, clientY: 320, shiftKey: false, altKey: false });
  assert.equal(sp.spriteClip.style.top, '200px', 'Lane R clip anchored at top=200px');
  assert.equal(sp.mirrorClip.style.top, '0px', 'Mirror clip anchored at Lane L top=0px');

  // Negative mode enables GPU compositor difference blend without getImageData
  sp.morphCursor = 'negative';
  sp.onHover({ currentTarget: detailCanvas, clientX: 410, clientY: 130, shiftKey: false, altKey: false });
  assert.equal(sp.spriteEl.style.mixBlendMode, 'difference', 'Negative mode uses GPU compositor difference blend');
  assert.equal(counters.getImageDataCalls, 0, 'Negative mode also performs 0 getImageData calls');

  // Space-Hold lane lock shows lightweight DOM guide without full overlay redraw
  sp.handleSpaceDown({ code: 'Space', key: ' ', repeat: false, preventDefault() {} });
  assert.equal(sp.laneLockEl.style.display, 'block', 'Space lane-lock DOM guide shown');
  assert.equal(sp.laneLockBadgeEl.textContent, 'L LOCK · Space');
  assert.equal(overlayDrawCalls, 0, 'Space lane-lock press must not redraw static overlay');
});

test('SPAINT-CURSOR-02: Complex dynamic tools use separate cursorOverlay (never heavy overlay) with 0 shadowBlur and clean teardown', () => {
  const h = loadSpaintHarness();
  const { sp, detailCanvas, counters } = h;
  sp.tool = 'harmonic';
  sp.size = 24;

  let overlayDrawCalls = 0;
  const origDraw = sp.draw.bind(sp);
  sp.draw = (...args) => { overlayDrawCalls++; return origDraw(...args); };

  sp.onHover({ currentTarget: detailCanvas, clientX: 300, clientY: 160, shiftKey: false, altKey: false });
  h.flushRaf();

  assert.equal(overlayDrawCalls, 0, 'Dynamic tool hover must not redraw heavy static overlay');
  assert.ok(sp.cursorOverlay && sp.cursorOverlay.style.display === 'block', 'Dynamic tool draws onto separate cursorOverlay');
  assert.equal(counters.shadowBlurNonZero, 0, 'Dynamic cursor overlay uses 0 shadowBlur');

  // Switching back to morph hides cursorOverlay and activates GPU sprite
  sp.tool = 'morph';
  sp.onHover({ currentTarget: detailCanvas, clientX: 320, clientY: 170, shiftKey: false, altKey: false });
  assert.equal(sp.cursorOverlay.style.display, 'none', 'cursorOverlay hidden when switching to fast GPU sprite tool');
  assert.equal(sp.spriteClip.style.display, 'block', 'GPU sprite shown for morph');

  // Leave hides all cursor elements cleanly
  sp.onLeave({ currentTarget: detailCanvas });
  assert.equal(sp.spriteClip.style.display, 'none');
  assert.equal(sp.mirrorClip.style.display, 'none');
  assert.equal(sp.hzBadgeEl.style.display, 'none');

  // Dispose removes all cursor DOM nodes
  sp.dispose();
  assert.equal(sp.spriteClip, null);
  assert.equal(sp.cursorOverlay, null);
  assert.equal(sp.hzBadgeEl, null);
  assert.equal(sp.laneLockEl, null);
});

test('SPAINT-CURSOR-02: CSS z-index stack keeps cursor layers above paint overlay and below freq-scroll & playhead', () => {
  const css = fs.readFileSync(path.join(ROOT, 'styles/post-oct/071-xen-wave-editor-w01-css.css'), 'utf8');
  const zOf = sel => {
    const m = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{[^}]*z-index:(\\d+)').exec(css);
    return m ? Number(m[1]) : -1;
  };
  const zOv = zOf('.xwe-paint-overlay');
  const zCurOv = zOf('.xwe-paint-cursor-overlay');
  const zClip = zOf('.xwe-paint-cursor-clip');
  const zHz = zOf('.xwe-paint-cursor-hz');
  const zScroll = zOf('.xwe-freq-scroll');
  const zPlay = zOf('.xwe-playhead');
  assert.ok(zCurOv > zOv && zCurOv < zScroll, `cursorOverlay (${zCurOv}) between overlay (${zOv}) and scroll (${zScroll})`);
  assert.ok(zClip > zOv && zClip < zScroll, `cursorClip (${zClip}) between overlay (${zOv}) and scroll (${zScroll})`);
  assert.ok(zHz > zOv && zHz < zScroll, `cursorHz (${zHz}) between overlay (${zOv}) and scroll (${zScroll})`);
  assert.ok(zPlay > zClip && zPlay > zScroll, `playhead (${zPlay}) stays above all spectral cursor layers`);
});
