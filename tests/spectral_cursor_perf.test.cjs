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
        let gcoVal = 'source-over';
        const grad = { addColorStop() {} };
        ctx2d = {
          get shadowBlur() { return shadowBlurVal; },
          set shadowBlur(v) {
            shadowBlurVal = v;
            if (v > 0) counters.shadowBlurNonZero++;
          },
          get globalCompositeOperation() { return gcoVal; },
          set globalCompositeOperation(v) {
            gcoVal = v;
            if (!counters.blendOps.has(node)) counters.blendOps.set(node, []);
            counters.blendOps.get(node).push(v);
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
          arc() { counters.arcs.set(node, (counters.arcs.get(node) || 0) + 1); },
          ellipse() {},
          rect() {},
          roundRect() {},
          clip() { counters.clips.set(node, (counters.clips.get(node) || 0) + 1); },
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
          drawImage(src) {
            counters.drawImages.set(node, (counters.drawImages.get(node) || 0) + 1);
            if (src) counters.drawImageSources.set(src, (counters.drawImageSources.get(src) || 0) + 1);
          },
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

function loadSpaintHarness(canvasDims = { width: 1200, height: 248 }) {
  const counters = {
    rectReads: 0,
    shadowBlurNonZero: 0,
    getImageDataCalls: 0,
    putImageDataCalls: 0,
    clears: new Map(),
    strokes: new Map(),
    arcs: new Map(),
    clips: new Map(),
    drawImages: new Map(),
    drawImageSources: new Map(),
    blendOps: new Map(),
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
    __XenFFT: require('../src/audio/00_dsp_primitives.js').__XenFFT,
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
    vm.runInContext(rel === 'src/post-oct/015d-xen-wave-spaint-w01.js' ? require('./helpers/load_section.cjs').readSpaintMain() : fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }

  const parent = makeNode('div', counters);
  parent.isConnected = true;
  parent.getBoundingClientRect = () => {
    counters.rectReads++;
    return { left: 100, top: 50, right: 900, bottom: 450, width: 800, height: 400 };
  };
  const detailCanvas = makeNode('canvas', counters);
  detailCanvas.width = canvasDims.width;
  detailCanvas.height = canvasDims.height;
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

test('SPAINT-CURSOR-02: Morph Chaos Star preserves authentic 1:1 circular aspect ratio and single-read live GPU lens for Complement & Negative with 0 getImageData and 0 shadowBlur', () => {
  // Deliberately anisotropic spectrogram buffer (1200x248 displayed at 800x400: k=1.5, ky=0.62)
  // to verify the 1:1 CSS sprite NEVER squashes the Chaos Star or brush circle vertically.
  const h = loadSpaintHarness({ width: 1200, height: 248 });
  const { sp, detailCanvas, counters } = h;
  sp.tool = 'morph';
  sp.morphMode = 'push';
  sp.morphAxis = 'free';
  sp.morphCursor = 'complement';
  sp.size = 36;

  // First hover warms geometry cache, renders outer brush ring ONCE, and composites live Complement lens
  sp.onHover({ currentTarget: detailCanvas, clientX: 250, clientY: 140, shiftKey: false, altKey: false });
  assert.ok(sp.spriteEl, 'GPU cursor sprite canvas created');
  assert.ok(sp._spriteBaseEl, 'Cached outer brush ring base canvas created for live-lens mode');
  assert.ok(sp._starLensCanvas, 'Tiny reusable GPU lens scratch canvas created');
  assert.ok(sp._starPatchCanvas, 'Tiny single-read GPU patch canvas created for Complement mode');
  assert.equal(sp.spriteClip.style.display, 'block', 'sprite clip shown');
  assert.equal(sp.mirrorClip.style.display, 'block', 'stereo L+R mirror clip shown');
  assert.equal(sp.hzBadgeEl.style.display, 'block', 'floating Hz badge shown');
  assert.equal(detailCanvas.dataset.xweMorphStarCursor, 'true', 'OS cursor hidden while Chaos Star is active');
  assert.equal(sp.spriteEl.style.mixBlendMode, '', 'sprite never relies on isolated CSS mix-blend-mode');

  // Single-read invariant: detailCanvas is read ONLY ONCE per Complement lens composite (not twice!)
  assert.equal(counters.drawImageSources.get(detailCanvas), 1, 'Complement lens reads large detailCanvas only ONCE per frame via local _starPatchCanvas');

  // 1:1 circular sprite & Chaos Star geometry (no yRatio pancake squashing!)
  assert.equal(sp.spriteEl.width, sp.spriteEl.height, 'sprite backing buffer is square 1:1');
  assert.equal(sp.spriteEl.style.width, sp.spriteEl.style.height, 'sprite CSS dimensions are square 1:1');
  assert.equal(sp._spriteInfo.srx, sp._spriteInfo.sry, 'Chaos Star radii are 1:1 circular (not squashed by ky/k)');
  assert.equal(counters.arcs.get(sp.spriteEl) || 0, 0, 'Chaos Star silhouette has no artificial bullseye center dot');

  // Verify live Complement lens uses GPU difference + luminosity compositing clipped to traceChaosStar
  const compOps = counters.blendOps.get(sp._starLensCanvas) || [];
  assert.ok(compOps.includes('difference'), 'Complement lens performs GPU 180-deg hue inversion');
  assert.ok(compOps.includes('luminosity'), 'Complement lens preserves exact original luminance via GPU luminosity blend');
  assert.ok((counters.clips.get(sp.spriteEl) || 0) >= 1, 'Complement lens clipped strictly to Chaos Star path');

  const baseStrokesAfterWarmup = counters.strokes.get(sp._spriteBaseEl) || 0;
  const spriteClearsAfterWarmup = counters.clears.get(sp.spriteEl) || 0;
  assert.ok(baseStrokesAfterWarmup > 0, 'Outer brush ring drawn onto cached base canvas on initial warm-up');

  // Identical-position no-op pointermove must NOT schedule redundant lens composite
  sp.onHover({ currentTarget: detailCanvas, clientX: 250, clientY: 140, shiftKey: false, altKey: false });
  assert.equal(h.pendingRafCount(), 0, 'Identical-coordinate hover skips redundant rAF lens composite');

  // Reset counters & spy on draw()
  let overlayDrawCalls = 0;
  const origDraw = sp.draw.bind(sp);
  sp.draw = (...args) => { overlayDrawCalls++; return origDraw(...args); };
  const rectsBefore = counters.rectReads;

  // Simulate 200 rapid pointer moves across both L and R stereo lanes in live Complement lens mode
  for (let i = 0; i < 200; i++) {
    h.advanceNow(4); // 250 Hz mouse input (total 800 ms < 2000 ms cache TTL)
    const x = 150 + (i * 3.1) % 700;
    const y = 70 + (i * 1.9) % 360;
    sp.onHover({ currentTarget: detailCanvas, clientX: x, clientY: y, shiftKey: false, altKey: false });
  }
  assert.equal(counters.clears.get(sp.spriteEl), spriteClearsAfterWarmup, '200 rapid moves coalesce lens refreshes into rAF (0 synchronous redraws)');
  h.flushRaf();

  assert.equal(overlayDrawCalls, 0, '200 hover moves must trigger 0 full-overlay draw() calls');
  assert.equal(counters.rectReads - rectsBefore, 0, '200 hover moves must trigger 0 getBoundingClientRect() layout reflows');
  assert.equal(counters.getImageDataCalls, 0, 'Morph Chaos Star must NEVER call getImageData() GPU readback');
  assert.equal(counters.putImageDataCalls, 0, 'Morph Chaos Star must NEVER call putImageData()');
  assert.equal(counters.shadowBlurNonZero, 0, 'Cursor rendering must NEVER trigger WebKitGTK shadowBlur Gaussian passes');
  assert.equal(counters.strokes.get(sp._spriteBaseEl), baseStrokesAfterWarmup, 'Outer brush ring base canvas never redraws on mouse movement');
  assert.equal(counters.clears.get(sp.spriteEl), spriteClearsAfterWarmup + 1, '200 rapid moves coalesce into exactly 1 tiny GPU lens blit per frame');
  assert.equal(counters.drawImageSources.get(detailCanvas), 2, '200 rapid moves read detailCanvas only ONCE total during the coalesced rAF');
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

  // Verify all 5 double-click Chaos Star modes cycle in exact order
  const visited = [sp.morphCursor];
  for (let i = 0; i < 5; i++) {
    sp.cycleMorphCursor();
    visited.push(sp.morphCursor);
  }
  assert.deepEqual(visited, ['complement', 'transparent', 'same', 'negative', 'off', 'complement'], 'Double-click cycles all 5 Chaos Star modes cleanly');

  // Verify Negative mode renders true GPU pixel inversion inside the clipped star WITHOUT broken CSS mixBlendMode
  sp.setMorphCursor('negative');
  counters.blendOps.set(sp._starLensCanvas, []);
  sp.onHover({ currentTarget: detailCanvas, clientX: 410, clientY: 130, shiftKey: false, altKey: false });
  h.flushRaf();
  assert.equal(sp.spriteEl.style.mixBlendMode, '', 'Negative mode never uses broken isolated CSS mix-blend-mode');
  const negOps = counters.blendOps.get(sp._starLensCanvas) || [];
  assert.ok(negOps.includes('difference'), 'Negative mode performs true GPU pixel inversion inside Chaos Star lens');
  assert.ok(!negOps.includes('luminosity'), 'Negative mode keeps light & dark truly inverted (no luminosity restore)');
  assert.equal(counters.getImageDataCalls, 0, 'Negative mode performs 0 getImageData calls');

  // Verify static cached modes (transparent & same) do 0 sprite redraws across 200 hover moves
  for (const mode of ['transparent', 'same']) {
    sp.setMorphCursor(mode);
    sp.onHover({ currentTarget: detailCanvas, clientX: 300, clientY: 150, shiftKey: false, altKey: false });
    const strokesBefore = counters.strokes.get(sp.spriteEl) || 0;
    for (let i = 0; i < 200; i++) {
      h.advanceNow(4);
      sp.onHover({ currentTarget: detailCanvas, clientX: 200 + i, clientY: 120 + (i % 100), shiftKey: false, altKey: false });
    }
    h.flushRaf();
    assert.equal(counters.strokes.get(sp.spriteEl), strokesBefore, `Static mode "${mode}" performs 0 sprite redraws across 200 hover moves`);
  }

  // Verify Off mode restores OS cursor while keeping brush ring active
  sp.setMorphCursor('off');
  assert.equal(detailCanvas.dataset.xweMorphStarCursor, undefined, 'Off mode restores OS cursor');
  sp.setMorphCursor('complement');
  assert.equal(detailCanvas.dataset.xweMorphStarCursor, 'true', 'Returning to Complement hides OS cursor again');

  // Space-Hold lane lock shows lightweight DOM guide without full overlay redraw
  overlayDrawCalls = 0;
  sp.handleSpaceDown({ code: 'Space', key: ' ', repeat: false, preventDefault() {} });
  assert.equal(sp.laneLockEl.style.display, 'block', 'Space lane-lock DOM guide shown');
  assert.equal(sp.laneLockBadgeEl.textContent, 'L LOCK · Space');
  assert.equal(overlayDrawCalls, 0, 'Space lane-lock press must not redraw static overlay');
});

test('SPAINT-CURSOR-PARITY: Spectral View tools set up the first hover synchronously and avoid full overlay redraws', () => {
  const h = loadSpaintHarness({ width: 1200, height: 248 });
  const { sp, detailCanvas, counters } = h;
  sp.size = 28;

  // Warm geometry cache once
  sp.tool = 'brush';
  sp.onHover({ currentTarget: detailCanvas, clientX: 220, clientY: 140, shiftKey: false, altKey: false });
  h.flushRaf();

  let overlayDrawCalls = 0;
  const origDraw = sp.draw.bind(sp);
  sp.draw = (...args) => { overlayDrawCalls++; return origDraw(...args); };

  const fastTools = ['morph', 'brush', 'noise', 'donor', 'fx', 'dodge', 'blur', 'smear', 'threshold', 'phase', 'width', 'freeze', 'eraser', 'spray', 'line', 'gradient'];
  const dynamicTools = ['harmonic', 'formant', 'stamp', 'timbre', 'clone', 'partial', 'donorExtract'];

  // Test all 16 fast-sprite tools (including all Morph sub-modes)
  for (const tool of fastTools) {
    sp.tool = tool;
    if (tool === 'morph') {
      sp.morphMode = 'push';
      sp.morphAxis = 'free';
      sp.morphCursor = 'transparent';
    }
    const rectsBefore = counters.rectReads;
    sp.onHover({ currentTarget: detailCanvas, clientX: 260, clientY: 160, shiftKey: false, altKey: false });
    assert.equal(sp.spriteClip.style.display, 'block', `${tool}: GPU sprite shown immediately on first hover`);
    assert.equal(sp.spriteEl.width, sp.spriteEl.height, `${tool}: 1:1 circular sprite backing buffer`);
    assert.equal(sp.spriteEl.style.width, sp.spriteEl.style.height, `${tool}: 1:1 circular sprite CSS dimensions`);

    const strokesBefore = counters.strokes.get(sp.spriteEl) || 0;
    for (let i = 0; i < 60; i++) {
      h.advanceNow(4);
      sp.onHover({ currentTarget: detailCanvas, clientX: 180 + i * 5, clientY: 100 + (i % 240), shiftKey: false, altKey: false });
    }
    h.flushRaf();
    assert.equal(counters.strokes.get(sp.spriteEl), strokesBefore, `${tool}: 0 sprite redraws during 60 rapid hover moves`);
    assert.equal(counters.rectReads - rectsBefore, 0, `${tool}: 0 layout reflows during hover`);
  }

  // Test all 7 Morph sub-modes + Shift vertical lock
  sp.tool = 'morph';
  for (const mode of ['push', 'expand', 'pinch', 'shear', 'relax', 'radial', 'tempo']) {
    sp.morphMode = mode;
    sp.morphAxis = 'free';
    sp.onHover({ currentTarget: detailCanvas, clientX: 300, clientY: 180, shiftKey: false, altKey: false });
    assert.equal(sp.spriteClip.style.display, 'block', `morph/${mode}: sprite visible`);
    if (mode === 'push') {
      sp.onHover({ currentTarget: detailCanvas, clientX: 310, clientY: 185, shiftKey: true, altKey: false });
      assert.equal(detailCanvas.dataset.xweMorphStarCursor, undefined, 'morph/push + Shift restores OS cursor for vertical axis');
    }
  }

  // Test all 7 dynamic cursorOverlay tools: immediate first-hover draw (0-frame pop-in lag), rAF-coalesced moves, 0 heavy overlay draws
  for (const tool of dynamicTools) {
    sp.tool = tool;
    sp.hideCursorLayer();
    const rectsBefore = counters.rectReads;
    sp.onHover({ currentTarget: detailCanvas, clientX: 280, clientY: 150, shiftKey: false, altKey: false });
    assert.equal(sp.cursorOverlay.style.display, 'block', `${tool}: dynamic cursorOverlay shown immediately on first hover (0-frame delay)`);

    const clearsAfterFirst = counters.clears.get(sp.cursorOverlay) || 0;
    for (let i = 0; i < 60; i++) {
      h.advanceNow(4);
      sp.onHover({ currentTarget: detailCanvas, clientX: 200 + i * 4, clientY: 90 + (i % 250), shiftKey: false, altKey: false });
    }
    assert.equal(counters.clears.get(sp.cursorOverlay), clearsAfterFirst, `${tool}: 60 rapid moves coalesce into rAF`);
    h.flushRaf();
    assert.equal(counters.clears.get(sp.cursorOverlay), clearsAfterFirst + 1, `${tool}: 60 rapid moves draw cursorOverlay at most ONCE per frame`);
    assert.equal(counters.rectReads - rectsBefore, 0, `${tool}: 0 layout reflows during hover`);
  }

  assert.equal(overlayDrawCalls, 0, 'Hovering across all 23 tools triggers 0 heavy overlay draw() calls');
  assert.equal(counters.getImageDataCalls, 0, 'Hovering across all 23 tools triggers 0 getImageData() stalls');
  assert.equal(counters.putImageDataCalls, 0, 'Hovering across all 23 tools triggers 0 putImageData() calls');
  assert.equal(counters.shadowBlurNonZero, 0, 'Hovering across all 23 tools triggers 0 WebKitGTK shadowBlur passes');

  // Clean teardown
  sp.onLeave({ currentTarget: detailCanvas });
  assert.equal(sp.spriteClip.style.display, 'none');
  assert.equal(sp.cursorOverlay.style.display, 'none');
  sp.dispose();
  assert.equal(sp.spriteClip, null);
  assert.equal(sp.cursorOverlay, null);
  assert.equal(sp.hzBadgeEl, null);
  assert.equal(sp.laneLockEl, null);
  assert.equal(sp._spriteBaseEl, null);
  assert.equal(sp._starLensCanvas, null);
  assert.equal(sp._starPatchCanvas, null);
  assert.equal(sp._lensState, null);
});

test('SPAINT-CURSOR-PARITY: Desktop bridge yields background prewarmer during pointermove & wheel, and CSS hints at cursor layer compositing', () => {
  const bridgeSrc = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
  assert.match(bridgeSrc, /addEventListener\(\s*'pointermove'\s*,\s*markMove/, 'Desktop prewarmer yields during active pointermove cursor motion');
  assert.match(bridgeSrc, /addEventListener\(\s*'wheel'\s*,\s*markMove/, 'Desktop prewarmer yields during wheel zoom/scroll');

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

  assert.match(css, /\.xwe-paint-cursor-overlay\{[^}]*contain:layout style[^}]*transform:translateZ\(0\)[^}]*backface-visibility:hidden/,
    'cursorOverlay is promoted to its own GPU compositor layer for WebKitGTK parity');
  assert.match(css, /\.xwe-paint-cursor-sprite\{[^}]*will-change:transform[^}]*backface-visibility:hidden/,
    'cursor sprite uses GPU-promoted transform layer');
});

test('SPAINT-CURSOR-DESKTOP-HW: Desktop requests CSS cursors for small static brushes and uses sprites for lenses, overhangs and large brushes', () => {
  const h = loadSpaintHarness({ width: 1200, height: 248 });
  const { sp, ctx, detailCanvas } = h;
  ctx.__XenDesktop = { isDesktop: true };
  // Enable PNG data URL generation on mock canvases created by document.createElement
  const origCreate = ctx.document.createElement;
  let toDataUrlCalls = 0;
  ctx.document.createElement = tag => {
    const node = origCreate(tag);
    if (String(tag).toLowerCase() === 'canvas') {
      node.toDataURL = type => {
        toDataUrlCalls++;
        return `data:${type || 'image/png'};base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB`;
      };
    }
    return node;
  };
  // Track setProperty / removeProperty on detailCanvas.style
  let setPropCount = 0;
  detailCanvas.style.setProperty = (k, v) => { detailCanvas.style[k] = v; setPropCount++; };
  detailCanvas.style.removeProperty = k => { delete detailCanvas.style[k]; };

  // 1. Static tool (brush, size=24 => pad=32 => 64px <= 124px): promotes to native OS hardware cursor
  sp.tool = 'brush';
  sp.size = 24;
  sp.onHover({ currentTarget: detailCanvas, clientX: 300, clientY: 160, shiftKey: false, altKey: false });
  assert.match(detailCanvas.style.cursor || '', /^url\("data:image\/png;base64,[^"]+"\) \d+ \d+, crosshair$/, 'Desktop Brush promotes to native OS hardware cursor');
  assert.equal(sp.spriteClip.style.display, 'none', 'Redundant DOM spriteClip hidden when OS hardware cursor is active');
  assert.equal(sp.mirrorClip.style.display, 'block', 'Stereo mirror ring stays active alongside hardware cursor');
  assert.equal(sp.hzBadgeEl.style.display, 'block', 'Floating Hz badge stays active alongside hardware cursor');

  // 100 rapid mouse moves must hit hardware-cursor cache (0 extra toDataURL, 0 style mutations)
  const urlsAfterFirst = toDataUrlCalls;
  const setsAfterFirst = setPropCount;
  for (let i = 0; i < 100; i++) {
    h.advanceNow(4);
    sp.onHover({ currentTarget: detailCanvas, clientX: 200 + i * 3, clientY: 120 + (i % 150), shiftKey: false, altKey: false });
  }
  assert.equal(toDataUrlCalls, urlsAfterFirst, '100 hover moves encode 0 extra hardware-cursor PNGs');
  assert.equal(setPropCount, setsAfterFirst, '100 hover moves perform 0 redundant cursor style mutations');

  // Space allows brush centres outside the canvas. A CSS cursor on the
  // canvas cannot show the footprint there or clip it to the locked lane.
  sp.onHover({ currentTarget: detailCanvas, clientX: 300, clientY: 160 });
  sp.handleSpaceDown({ code: 'Space', key: ' ', repeat: false, preventDefault() {} });
  sp.onWinPtrMove({ clientX: 96, clientY: 160 });
  assert.equal(detailCanvas.style.cursor, undefined);
  assert.equal(sp.spriteClip.style.display, 'block', 'overhang shows the brush crescent');
  assert.equal(sp.spriteClip.style.top, '0px');
  sp.onWinPtrMove({ clientX: 300, clientY: 252 });
  assert.equal(sp.spriteClip.style.display, 'block', 'locked brush clips to the original lane');
  assert.equal(sp.spriteClip.style.top, '0px');
  sp.onWinPtrMove({ clientX: 300, clientY: 160 });
  sp.onKeyUp({code:'Space', key:' ', preventDefault(){}, stopImmediatePropagation(){}});
  assert.equal(sp.spriteClip.style.display, 'none');
  assert.match(detailCanvas.style.cursor, /^url\(/);
  assert.equal(toDataUrlCalls, urlsAfterFirst, 'lane lock reuses the cached cursor');

  // 2. Static Morph Chaos Star ('transparent' / 'same'): promotes to native OS hardware cursor with ', none' fallback
  sp.tool = 'morph';
  sp.morphMode = 'push';
  sp.morphAxis = 'free';
  sp.morphCursor = 'transparent';
  sp.size = 32;
  sp.onHover({ currentTarget: detailCanvas, clientX: 320, clientY: 170, shiftKey: false, altKey: false });
  assert.match(detailCanvas.style.cursor || '', /^url\("data:image\/png;base64,[^"]+"\) \d+ \d+, none$/, 'Desktop static Chaos Star promotes to native OS hardware cursor');
  assert.equal(sp.spriteClip.style.display, 'none', 'Static Chaos Star hides duplicate GPU sprite on Desktop');

  // 3. Live-lens Morph Chaos Star ('complement'): MUST fall back to GPU sprite and clear inline hardware cursor
  sp.setMorphCursor('complement');
  sp.onHover({ currentTarget: detailCanvas, clientX: 330, clientY: 175, shiftKey: false, altKey: false });
  assert.equal(detailCanvas.style.cursor, undefined, 'Live-lens Complement clears inline hardware cursor');
  assert.equal(sp.spriteClip.style.display, 'block', 'Live-lens Complement uses GPU sprite');

  // 4. Oversized static brush (size=80 => pad*2 > 124px): MUST fall back to GPU sprite cleanly
  sp.tool = 'brush';
  sp.size = 80;
  sp.onHover({ currentTarget: detailCanvas, clientX: 340, clientY: 180, shiftKey: false, altKey: false });
  assert.equal(detailCanvas.style.cursor, undefined, 'Oversized brush (>124px) clears hardware cursor');
  assert.equal(sp.spriteClip.style.display, 'block', 'Oversized brush (>124px) falls back to GPU sprite');

  // 5. Back to small brush, then leave/dispose cleanly removes inline cursor
  sp.size = 20;
  sp.onHover({ currentTarget: detailCanvas, clientX: 350, clientY: 185, shiftKey: false, altKey: false });
  assert.match(detailCanvas.style.cursor || '', /^url\("data:image\/png;base64,/);
  sp.onLeave({ currentTarget: detailCanvas });
  assert.equal(detailCanvas.style.cursor, undefined, 'onLeave clears inline hardware cursor');
  sp.dispose();
  assert.equal(sp._hwCursorCache, null, 'dispose releases hardware cursor cache');
});

test('LIVE-ROOM-BALL-PARITY: Wellenstarter-Ball flush precedes frame state read and mousemove invokes the DOM updater', () => {
  const bodiesSrc = require('./helpers/load_section.cjs').readLiveDrumBodies();
  const rackSrc = require('./helpers/load_section.cjs').readBassAndRack();

  // 1. W2e flushes __flushResonancePointerMotion(o) BEFORE reading o.current inside rAF loop Y()
  const w2eIdx = bodiesSrc.indexOf('function W2e(');
  assert.ok(w2eIdx > 0, 'W2e exists');
  const w2eEnd = bodiesSrc.indexOf('function q2e(', w2eIdx);
  const w2eSnippet = bodiesSrc.slice(w2eIdx, w2eEnd);
  const flushPos = w2eSnippet.search(/__flushResonancePointerMotion\(\s*(?:o|nexusRefs)\s*\)/);
  const readPos = w2eSnippet.search(/const\s+(?:X|state)\s*=\s*(?:o|nexusRefs)\.current\b/);
  assert.ok(flushPos > 0 && readPos > flushPos, 'W2e flushes pending pointer motion BEFORE reading state in rAF (0 extra-frame lag)');
  assert.match(w2eSnippet, /desynchronized:\s*!0|desynchronized:\s*true/, 'W2e requests low-latency desynchronized 2D context');

  // 2. C2e renders cursor radial gradient into tiny 160x88 offscreen cache instead of full canvas resolution
  const c2eIdx = bodiesSrc.indexOf('function C2e(');
  assert.ok(c2eIdx > 0, 'C2e exists');
  const c2eSnippet = bodiesSrc.slice(c2eIdx, c2eIdx + 1200);
  assert.match(c2eSnippet, /gw\s*=\s*160\s*,\s*gh\s*=\s*88/, 'C2e uses 160x88 offscreen cache for smooth cursor radial gradient (45x fewer pixels)');

  // 3. __xenDrawMainGridLayer delegates ball to __xenSyncGpuBall when mounted (no double ball)
  assert.match(bodiesSrc, /t\.canvas\s*&&\s*typeof\s+t\.canvas\.__xenSyncGpuBall\s*===\s*"function"/, 'Grid renderer syncs GPU-composited Wellenstarter-Ball and skips duplicate 2D arc');

  // 4. Live Room rack caches bounding rects (0 reflows on pointermove) and mounts GPU-composited ball synchronously in mousemove
  assert.match(rackSrc, /function\s+__xenGetCachedRect\(/, 'Live Room caches getBoundingClientRect across mouse moves');
  assert.match(rackSrc, /data-xen-wave-starter-ball":\s*"true"/, 'Live Room mounts GPU-composited Wellenstarter-Ball DOM layer');
  assert.match(rackSrc, /__xenSyncGpuBall\s*=/, 'Live Room attaches synchronous __xenSyncGpuBall updater on canvas');
  assert.match(rackSrc, /syncBall\(\s*t\.currentTarget\s*,\s*n\s*,\s*r\s*\)/, 'Live Room updates GPU ball synchronously inside onCanvasMouseMove');
});

test('SPECTRAL-FORGE-CURSOR-PARITY: Forge requests cached CSS cursors for small brushes and sprites for large brushes', () => {
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();

  // Extract __xenForgeDrawCursorShape and __xenForgeResolveCursor to exercise them in a mock DOM VM
  const startIdx = labSrc.search(/const\s+__xenForgeHwCursorCache\s*=\s*new\s+Map/);
  const endIdx = labSrc.indexOf('function N5e(');
  assert.ok(startIdx > 0 && endIdx > startIdx, 'Spectral Forge cursor helper block exists before N5e');
  const helperCode = labSrc.slice(startIdx, endIdx);

  let pngEncodes = 0;
  const mockSandbox = {
    Math, Map, Set, Array, Object, Number, String,
    kB: () => [120, 200, 255],
    document: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          clearRect() {}, save() {}, restore() {}, beginPath() {}, arc() {}, ellipse() {},
          moveTo() {}, lineTo() {}, stroke() {}, fill() {}, setLineDash() {},
          strokeStyle: '', fillStyle: '', lineWidth: 1,
        }),
        toDataURL: () => { pngEncodes++; return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'; },
      }),
    },
  };
  const vctx = vm.createContext(mockSandbox);
  vm.runInContext(helperCode + '\nthis.__resolve = __xenForgeResolveCursor;', vctx);

  // Small brush -> native OS hardware cursor
  const hwBrush = vctx.__resolve({ brushSize: 20, zoomX: 1, zoomY: 1, eraseMode: false, hideEllipse: false, showGrain: false, grainSize: 0.5 });
  assert.equal(hwBrush.mode, 'hw', 'Brush size 20 requests an image cursor');
  assert.match(hwBrush.css, /^url\("data:image\/png;base64,[^"]+"\) \d+ \d+, crosshair$/);
  // Cached second call performs 0 extra PNG encodes
  const encodesAfterFirst = pngEncodes;
  const hwBrushCached = vctx.__resolve({ brushSize: 20, zoomX: 1, zoomY: 1, eraseMode: false, hideEllipse: false, showGrain: false, grainSize: 0.5 });
  assert.equal(hwBrushCached, hwBrush, 'Identical tool cursor spec hits LRU cache');
  assert.equal(pngEncodes, encodesAfterFirst, 'Cached cursor performs 0 PNG re-encodes');

  // Erase & grain modes also promote to native hardware cursor
  assert.equal(vctx.__resolve({ brushSize: 24, zoomX: 1, zoomY: 1, eraseMode: true, hideEllipse: false, showGrain: false }).mode, 'hw', 'Eraser size 24 promotes to native hardware cursor');
  assert.equal(vctx.__resolve({ brushSize: 18, zoomX: 1, zoomY: 1, eraseMode: false, hideEllipse: false, showGrain: true, grainSize: 0.4 }).mode, 'hw', 'Grain brush promotes to native hardware cursor');

  // Huge brush (>124px full diameter) falls back cleanly to GPU sprite
  const bigBrush = vctx.__resolve({ brushSize: 60, zoomX: 1, zoomY: 1, eraseMode: false, hideEllipse: false, showGrain: false });
  assert.equal(bigBrush.mode, 'sprite', 'Oversized brush (size 60 => >124px with ticks) falls back cleanly to GPU sprite');
  assert.equal(bigBrush.css, 'none');

  // Verify N5e has 0 shadowBlur and uses cached stamp canvas
  const n5eEnd = labSrc.indexOf('function O5e(');
  const n5eSrc = labSrc.slice(endIdx, n5eEnd);
  assert.ok(!n5eSrc.includes('shadowBlur'), 'Spectral Forge overlay N5e contains 0 WebKitGTK-stalling shadowBlur calls');
  assert.ok(n5eSrc.includes('__xenForgeGetStampCanvas'), 'Spectral Forge stamp preview uses cached offscreen canvas');
  assert.match(n5eSrc, /skipCursor:\s*SC\b/, 'Spectral Forge overlay supports skipCursor when hardware/GPU cursor handles tool reticle');

  // Verify O5e hoverBus direct DOM update, t4e move predicate, and r4e cached rect + GPU sprite
  assert.ok(labSrc.includes('hoverBus:'), 'O5e supports zero-rerender hoverBus DOM readout');
  assert.ok(labSrc.includes('shouldRedrawOnMove'), 't4e skips full overlay redraws on plain hover mousemove');
  assert.match(labSrc, /data-forge-cursor-sprite":\s*"true"/, 'r4e mounts GPU-composited cursor sprite for oversized brushes');
  assert.ok(labSrc.includes('rectCacheRef'), 'r4e caches bounding client rect for 0 hover layout reflows');
});


test('Forge cursor raster stays bounded at high zoom without moving the brush centre', () => {
  const source = require('./helpers/load_section.cjs').readLabRoom();
  const helpers = source.slice(source.search(/const\s+__xenForgeHwCursorCache\b/), source.indexOf('function N5e('));
  const {resolve, raster, mount} = vm.runInNewContext(helpers + '\n({resolve:__xenForgeResolveCursor,raster:__xenForgeSpriteRaster,mount:__xenForgeMountSprite})', {window:{devicePixelRatio:2}});
  const large = resolve({brushSize:80, zoomX:20, zoomY:1});
  assert.equal(large.mode, 'sprite');
  assert.equal(large.size, 3247);
  for (const [width, height] of [[640, 320], [1600, 900], [3840, 2160]]) {
    const box = raster(large, width, height, 2);
    assert.ok(box.bw * box.bh <= 2048 * 2048);
    assert.ok(box.w >= Math.min(width * 2 + 1, large.size));
    assert.ok(box.h >= Math.min(height * 2 + 1, large.size));
    // The ellipse is drawn in CSS units. Cropping must not shift the hotspot.
    assert.equal(-large.half + box.left + box.w / 2, 0.5);
    assert.equal(-large.half + box.top + box.h / 2, 0.5);
    assert.equal(large.rx, 1600);
    assert.equal(large.ry, 80);
  }
  const sprite = {style:{}, parentElement:{clientWidth:640,clientHeight:320}, getContext:()=>null};
  mount(sprite, large, {sx:203,sy:103});
  assert.equal(sprite.width, 2048);
  assert.equal(sprite.height, 1025);
  assert.equal(sprite.style.transform, 'translate3d(-1420.0px,-1520.0px,0)');
  assert.equal(parseFloat(sprite.style.left) + parseFloat(sprite.style.width)/2 - 1420, 203.5);
  assert.equal(parseFloat(sprite.style.top) + parseFloat(sprite.style.height)/2 - 1520, 103.5);
  const ordinary = resolve({brushSize:60, zoomX:1, zoomY:1});
  const normal = raster(ordinary, 640, 320, 2);
  assert.equal(normal.bw, ordinary.size * 2);
  assert.equal(normal.bh, ordinary.size * 2);
  assert.equal(normal.left + normal.top, 0);
});

test('Forge drag preserves every brush sample while avoiding duplicate unlinked region reseeds', () => {
  const lab = require('./helpers/load_section.cjs').readLabRoom();
  const r4eStart = lab.indexOf('function r4e(');
  const startM = lab.slice(r4eStart).match(/const\s+Ze\s*=\s*s\.current;\s*if\s*\(\s*Ze\s*\)\s*\{/);
  const start = startM ? r4eStart + startM.index : -1;
  const endM = start >= 0 ? lab.slice(start).match(/s\.current\s*=\s*Oe\s*;?\s*\}/) : null;
  const end = endM ? start + endM.index : -1;
  assert.ok(start > 0 && end > start);
  const drag = new Function('R', 'Qe', 'M', 'ee', 's', 'Oe', 'at', 'qe',
    'const Q={analysisCache:{}},e="forge3",I={brushSize:10};' + lab.slice(start, end) + 's.current=Oe');
  for (const tool of ['morph', 'sourceTrace']) {
    for (const linked of [false, true]) {
      const samples = [], metadata = [], sync = [], dirty = [];
      const data = {
        applyMorph(x,y) { samples.push([x,y]); },
        applySourceTrace(x,y) { samples.push([x,y]); },
      };
      const field = {
        applyMorph(data,x,y) { samples.push([x,y]); },
        applySourceTraceMetadata(data,source,x,y) { metadata.push([x,y]); },
      };
      const state = {current:{x:10,y:30}};
      for (const x of [16,22]) {
        drag(tool, linked, data, field, state, {x,y:30},
             (x,y,r,mode='reseed')=>sync.push([x,y,r,mode]), change=>dirty.push(change));
      }
      assert.deepEqual(samples, tool==='morph' ? [[16,30],[22,30]] :
        [[10,30],[13,30],[16,30],[16,30],[19,30],[22,30]]);
      assert.deepEqual(metadata, tool==='sourceTrace' && linked ? samples : []);
      assert.equal(dirty.length, 2);
      const modes = !linked ? ['reseed'] : tool==='sourceTrace' ? ['reseed','preserve'] : ['preserve'];
      assert.deepEqual(sync, [16,22].flatMap(x=>modes.map(mode=>[x,30,10,mode])));
    }
  }
});

test('Paint strokes reuse endpoint geometry, undo columns and stereo tint storage', () => {
  const {sp, ctx, editor} = loadSpaintHarness();
  const {ROWS} = ctx.__XenSpectralPaintCore;
  const pair = () => [new Float32Array(2*ROWS), new Float32Array(2*ROWS)];
  const fields = {gain: pair(), dx: pair(), dy: pair()};
  fields.gain.forEach(a => a.fill(1));
  sp.session = {a:0, b:editor.doc.frames, C:2, lay:{frames:2}, fields, version:0, vis:[]};
  let reads = 0;
  class Weights extends Map { get(c) { reads++; return super.get(c); } }
  sp.stroke = {id:-1, base:new Map(), weight:new Weights(), chans:[0,1], box:{c0:2,c1:-1,r0:ROWS,r1:-1},
    lane:0, last:{x:120,y:80,uRaw:.85,frameRaw:2400}};
  const paint = flow => sp.cells(0,1,0,15,c=>c===0?.5:0,(i,r,ch,base,w)=>{
    fields.gain[ch][i] = base.gain[ch][r] + (ch ? -w : w);
  },true,flow);
  assert.equal(paint(1), true);
  assert.equal(paint(1), false, 'overlapping dabs keep the strongest weight');
  assert.equal(paint(.5), true);
  assert.equal(reads, 3, 'one weight lookup per touched column per pass');
  assert.equal(sp.stroke.base.size, 1, 'untouched column omitted');
  assert.deepEqual(fields.gain.map(a=>a[15]), [1.75,.25]);

  let allocations = 0;
  const tints = [];
  sp.session.vis = [0,1].map(() => ({getContext:()=>({
    createImageData(w,h) { allocations++; return {data:new Uint8ClampedArray(4*w*h)}; },
    putImageData(img) { tints.push([...img.data.slice(0,3)]); },
  })}));
  sp.flushVis();
  assert.equal(allocations, 1);
  assert.deepEqual(tints, [[255,226,150],[244,63,94]], 'channel tints stay independent');

  const geometry = sp.geometry.bind(sp), dabs = [];
  let calls = 0;
  sp.geometry = (...args) => { calls++; return geometry(...args); };
  sp.dab = g => dabs.push(g);
  sp.updateCursorImmediate = () => {};
  sp.size = 8;
  sp.strokeTo({clientX:126,clientY:80});
  assert.equal(calls, 3);
  assert.equal(dabs.length, 3);
  assert.equal(dabs.at(-1).frameRaw, sp.stroke.last.frameRaw);
});

test('Live preview skips offscreen uploads and preserves stereo lift through incremental redraw', () => {
  const {sp, ctx, editor, counters} = loadSpaintHarness();
  const core = ctx.__XenSpectralPaintCore, doc = editor.doc;
  const lay = core.layout(0,doc.frames);
  const fields = {};
  for (const n of ['gain','dx','dy','lx','ly','lg']) {
    fields[n] = [0,1].map(()=>new Float32Array(core.ROWS*lay.frames).fill(n==='gain'?1:0));
  }
  fields.lg[0].fill(1);
  doc.viewport = {start:24000,end:48000};
  const W=64,H=16;
  const image = {key:'base',version:1,laneH:H/2,levels:new Uint8Array(W*H).fill(100)};
  ctx.ImageData = class { constructor(width,height){Object.assign(this,{width,height,data:new Uint8ClampedArray(4*width*height)});} };
  ctx.__XenWaveSpectral = {levels:()=>image,lutFor:()=>Uint32Array.from({length:256},(_,i)=>i)};
  const [leftSamples,rightSamples] = doc.channels;
  sp.session = {a:0,b:doc.frames,C:2,lay,fields,version:1,baseAsset:{channelCount:2,leftSamples,rightSamples}};
  sp.liveImage(W,H);
  assert.ok(sp.warpPx[0] > sp.warpPx[W*H/2], 'only left channel has lift');
  sp.session.liveDirty = {c0:0,c1:1};
  sp.session.version++;
  sp.liveImage(W,H);
  assert.equal(counters.putImageDataCalls,1);
  const c=Math.round((36000-lay.first-core.N/2)/core.HOP);
  fields.lg[0].fill(0,c*core.ROWS,(c+1)*core.ROWS);
  sp.session.liveDirty = {c0:c,c1:c};
  sp.session.version++;
  sp.liveImage(W,H);
  assert.equal(counters.putImageDataCalls,2);
  const incremental = sp.warpPx.slice();
  sp.warp = null;
  sp.liveImage(W,H);
  assert.deepEqual(sp.warpPx,incremental);
});

test('Brush tip thresholds preserve every profile, including rotated and pen-tilted tips', () => {
  const {sp, ctx} = loadSpaintHarness();
  const {ROWS, HOP} = ctx.__XenSpectralPaintCore;
  const geometry = {framesPerPx: 1300, uPerPx: 0.0031};
  const profiles = ['hard', 'smooth', 'dome', 'linear', 'bell', 'spike', 'ring', 'custom'];
  sp.curve = [.63, .22, .71, .05, .3, .11];
  sp.size = 46;
  for (const profile of profiles) {
    sp.profile = profile;
    for (const [hardness, roundness, angle, tilt] of [
      [0, 1, 0, null], [.55, .4, 38, null], [1, .1, 14, -63], [.5, 1, 0, null],
    ]) {
      Object.assign(sp, {hardness, roundness, angle, stroke: {tilt}});
      const col = 26.125, row = 247.75;
      const weight = sp.tipFn(geometry,col,row);
      const pxC = HOP/geometry.framesPerPx, pxR = 1/((ROWS-1)*geometry.uPerPx);
      const theta = (tilt??angle)*Math.PI/180, cos = Math.cos(theta), sin = Math.sin(theta);
      function check(c,r) {
        const x = (c-col)*pxC, y = -(r-row)*pxR;
        const u = (x*cos+y*sin)/sp.size, v = (-x*sin+y*cos)/Math.max(1,sp.size*roundness);
        assert.equal(weight(c,r), sp.tipKern(Math.hypot(u,v)));
      }
      for (let c=-128; c<=180; c+=3) for (let r=170; r<=320; r+=2) check(c,r);
      if (angle===0) {
        for (const scale of [hardness,1]) for (const eps of [-1e-13,0,1e-13]) {
          check(col+(scale+eps)*sp.size/pxC,row);
        }
      }
    }
  }
});

test('Forge pointer previews reuse guides and carrier overlays until their inputs change', () => {
  const source = require('./helpers/load_section.cjs').readLabRoom();
  const start = source.indexOf('const __xenForgeStaticOverlayKeys');
  const end = source.indexOf('function O5e(', start);
  assert.ok(start >= 0 && end > start);
  const scope = vm.createContext({
    WU: hz => hz / 200,
    T5e: () => 'purple',
    L5e: () => 'purple',
    B5e: () => 'blue',
    __xenForgeLinePreviewCells: (x0, y0, x1, y1, size, visit) => visit(x1, y1),
  });
  vm.runInContext(source.slice(start, end), scope);
  function recordedCanvas() {
    const calls = [];
    const gradient = { addColorStop() {} };
    const ctx = new Proxy({}, {
      get(target, name) {
        if (name in target) return target[name];
        return (...args) => {
          calls.push([name, ...args]);
          if (name === 'measureText') return { width: 36 };
          if (name === 'createLinearGradient') return gradient;
        };
      },
    });
    return { width: 128, height: 96, calls, getContext: () => ctx };
  }
  const canvas = recordedCanvas(), staticCanvas = recordedCanvas();
  const anchors = [
    { id: 1, timeIndex: 24, centerBin: 36, energy: .5, bandwidthBins: 3, regime: 'tonal' },
    { id: 2, timeIndex: 48, centerBin: 54, energy: .4, bandwidthBins: 2, regime: 'tonal' },
  ];
  const args = {
    canvas, staticCanvas,
    viewPort: { offsetX: 0, offsetY: 0, zoomX: 1, zoomY: 1 },
    spectralData: { width: 128, height: 96 },
    activeTool: 'line', lineStart: { x: 16, y: 20 },
    toolSettings: { brushSize: 4 }, skipCursor: true,
    screenToDataFromScreen: (x, y) => ({ x, y }),
    guideLayout: { safeBars: 4, barWidthData: 32, guideMarkers: [.25, .75] },
    showCarrierDonorV2Overlay: true, showCarrierDonorV2ContinuityOverlay: true,
    showCarrierDonorV2BindingOverlay: true,
    carrierDonorV2Skeleton: { anchorsByTime: [anchors] },
    carrierDonorV2ContinuityGraph: { links: [{ fromAnchorId: 1, toAnchorId: 2, continuityScore: .5 }] },
    carrierAnchorMap: new Map(anchors.map(anchor => [anchor.id, anchor])),
    carrierBindingMap: new Map([[1, { confidence: .8 }]]),
    v2OverlayWarning: 'Stale analysis',
    showPlayheadMarker: true,
  };
  const draws = layer => layer.calls.filter(([name]) => name === 'clearRect').length;
  for (let i = 0; i < 60; i++) {
    scope.N5e({ ...args, mousePos: { sx: 32 + i, sy: 50 }, playheadPosition: i / 60 });
  }
  assert.equal(draws(staticCanvas), 1);
  assert.equal(draws(canvas), 60);
  assert.equal(canvas.calls.filter(([name]) => name === 'rect').length, 60);
  assert.ok(staticCanvas.calls.some(([name, text]) => name === 'fillText' && text === args.v2OverlayWarning));
  assert.equal(staticCanvas.calls.filter(([name]) => name === 'arc').length, 3);

  scope.N5e({ ...args, guideDragMarkerIndex: 1, playheadPosition: .5 });
  scope.N5e({ ...args, viewPort: { ...args.viewPort, offsetX: 12 }, playheadPosition: .5 });
  canvas.width = 160;
  scope.N5e({ ...args, playheadPosition: .5 });
  assert.equal(draws(staticCanvas), 4, 'guide highlight, viewport and size each invalidate the static layer');
  assert.equal(staticCanvas.width, 160);

  const idle = { ...args, lineStart: null, showPlayheadMarker: false };
  scope.N5e(idle);
  scope.N5e(idle);
  assert.equal(draws(canvas), 64, 'the last moving preview is cleared once on returning to idle');
});

test('P08d: cursor skips identical transforms, coalesces Hz badge writes into 1 rAF per frame, and invalidates on leave/lane/zoom/tool/dispose', () => {
  const h = loadSpaintHarness({ width: 1200, height: 248 });
  const { sp, detailCanvas, editor } = h;
  sp.tool = 'brush';
  sp.size = 24;

  // Initial hover mounts sprite, mirror, and Hz badge synchronously (0-frame pop-in)
  sp.onHover({ currentTarget: detailCanvas, clientX: 250, clientY: 120, shiftKey: false, altKey: false });
  assert.equal(sp.hzBadgeEl.style.display, 'block');
  assert.equal(sp.mirrorClip.style.display, 'block');

  // Instrument transform writes on spriteEl, mirrorSpriteEl, and hzBadgeEl
  let spriteWrites = 0, mirrorWrites = 0, hzWrites = 0;
  const wrapTransform = (styleObj, onWrite) => {
    let val = styleObj.transform || '';
    Object.defineProperty(styleObj, 'transform', {
      configurable: true,
      get: () => val,
      set: v => { val = v; onWrite(); },
    });
  };
  wrapTransform(sp.spriteEl.style, () => { spriteWrites++; });
  wrapTransform(sp.mirrorSpriteEl.style, () => { mirrorWrites++; });
  wrapTransform(sp.hzBadgeEl.style, () => { hzWrites++; });

  // 1) Identical position writes 0 transforms and schedules 0 rAFs
  sp.onHover({ currentTarget: detailCanvas, clientX: 250, clientY: 120, shiftKey: false, altKey: false });
  assert.equal(spriteWrites, 0, 'identical coordinate skips sprite transform write');
  assert.equal(mirrorWrites, 0, 'identical coordinate skips mirror transform write');
  assert.equal(hzWrites, 0, 'identical coordinate skips Hz transform write');
  assert.equal(h.pendingRafCount(), 0, 'identical coordinate schedules 0 rAFs');

  // 2) 50 rapid moves on same lane: primary + mirror move synchronously, Hz coalesces into 1 rAF
  for (let i = 1; i <= 50; i++) {
    h.advanceNow(2);
    sp.onHover({ currentTarget: detailCanvas, clientX: 250 + i * 2, clientY: 120 + (i % 40), shiftKey: false, altKey: false });
  }
  assert.equal(spriteWrites, 50, 'primary cursor stays synchronous');
  assert.equal(mirrorWrites, 50, 'stereo mirror stays synchronous (0 extra-frame lag)');
  assert.equal(hzWrites, 0, 'secondary Hz badge coalesces intermediate writes before rAF');
  assert.equal(h.pendingRafCount(), 1, 'exactly 1 pending Hz rAF');
  h.flushRaf();
  assert.equal(hzWrites, 1, 'Hz badge flushes latest state once on rAF');

  // 3) Pending Hz update invalidated cleanly on leave (never resurfaces after hide)
  sp.onHover({ currentTarget: detailCanvas, clientX: 310, clientY: 140, shiftKey: false, altKey: false });
  assert.equal(h.pendingRafCount(), 1);
  sp.onLeave({ currentTarget: detailCanvas });
  assert.equal(h.pendingRafCount(), 0, 'onLeave cancels pending Hz rAF');
  assert.equal(sp.hzBadgeEl.style.display, 'none');
  h.flushRaf();
  assert.equal(sp.hzBadgeEl.style.display, 'none', 'flushing rAF after leave never re-shows Hz badge');

  // 4) Lane switch, vertical zoom, and tool change flush immediately without stale pending state
  sp.onHover({ currentTarget: detailCanvas, clientX: 320, clientY: 120, shiftKey: false, altKey: false });
  hzWrites = 0;
  sp.onHover({ currentTarget: detailCanvas, clientX: 320, clientY: 320, shiftKey: false, altKey: false }); // switch to Lane R
  assert.equal(hzWrites, 1, 'lane switch updates Hz immediately');
  const hzBeforeZoom = sp.hzBadgeEl.textContent;
  editor.freqView = { lo: 0.2, hi: 0.8 };
  sp.onHover({ currentTarget: detailCanvas, clientX: 320, clientY: 320, shiftKey: false, altKey: false }); // zoom change
  assert.notEqual(sp.hzBadgeEl.textContent, hzBeforeZoom, 'zoom change updates Hz text immediately');
  assert.equal(h.pendingRafCount(), 0, 'zoom change does not defer Hz update to rAF');
  sp.tool = 'eraser';
  sp.onHover({ currentTarget: detailCanvas, clientX: 325, clientY: 325, shiftKey: false, altKey: false }); // tool change
  assert.equal(hzWrites, 2, 'tool change updates Hz immediately');

  // 5) Dispose cancels pending Hz rAF cleanly
  sp.onHover({ currentTarget: detailCanvas, clientX: 330, clientY: 330, shiftKey: false, altKey: false });
  assert.equal(h.pendingRafCount(), 1);
  sp.dispose();
  assert.equal(h.pendingRafCount(), 0, 'dispose cancels pending Hz rAF');
});

test('DESKTOP-LINUX-FORGE-PARITY: Linux Desktop caps HW PNG cursors at 48px, fixes hidden sprite mount, coalesces drags in rAF, and avoids BWe/VGe/Detune renderVersion storms', () => {
  // 1) Spectral Forge cursor resolver caps HW PNG cursor at 48px on Linux Desktop WebKitGTK
  //    and hidden-mount sprite sizing never collapses to 1x1.
  const lab = require('./helpers/load_section.cjs').readLabRoom();
  const start = lab.search(/const\s+__xenForgeHwCursorCache\s*=/);
  const end = lab.indexOf('function N5e(', start);
  assert.ok(start > 0 && end > start);
  const linuxSandbox = {
    window: { __XenDesktop: { isDesktop: true }, devicePixelRatio: 1 },
    navigator: { platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15' },
    document: {
      createElement() {
        return {
          width: 0, height: 0,
          getContext: () => ({
            save() {}, restore() {}, clearRect() {}, beginPath() {}, ellipse() {}, arc() {},
            moveTo() {}, lineTo() {}, stroke() {}, fill() {}, setTransform() {},
          }),
          toDataURL: () => 'data:image/png;base64,QQ==',
        };
      },
    },
    __xenForgeDrawCursorShape() {},
    kB: () => [0, 200, 200],
  };
  const forgeApi = vm.runInNewContext(
    `${lab.slice(start, end)}; ({ resolve: __xenForgeResolveCursor, mount: __xenForgeMountSprite, raster: __xenForgeSpriteRaster })`,
    linuxSandbox
  );
  // Medium brush (size ~80px > 48px) must use GPU sprite on Linux Desktop so GTK3/XCursor never drops it
  const medium = forgeApi.resolve({ brushSize: 20, zoomX: 1.5, zoomY: 1.5, eraseMode: false, hideEllipse: false, showGrain: false, grainSize: 0.5 });
  assert.equal(medium.mode, 'sprite', 'Linux Desktop uses sprite above 48px HW cursor limit');
  // Large Morph brush (default brushSize: 80) uses sprite and mounts cleanly even when parent is hidden (0x0)
  const morph = forgeApi.resolve({ brushSize: 80, zoomX: 1, zoomY: 1, eraseMode: false, hideEllipse: false, showGrain: false, grainSize: 0.5 });
  assert.equal(morph.mode, 'sprite');
  const hiddenSprite = {
    width: 0, height: 0, style: {}, dataset: {},
    parentElement: { clientWidth: 0, clientHeight: 0 },
    getContext: () => ({
      save() {}, restore() {}, clearRect() {}, beginPath() {}, ellipse() {}, arc() {},
      moveTo() {}, lineTo() {}, stroke() {}, fill() {}, setTransform() {},
    }),
  };
  forgeApi.mount(hiddenSprite, morph, null);
  assert.ok(hiddenSprite.width >= 64 && hiddenSprite.height >= 64, 'hidden mount never collapses sprite to 1x1');
  assert.equal(hiddenSprite.style.display, 'none', 'mounted sprite starts hidden when cursor position is null');

  // 2) Wave Editor Spectral Paint caps hwCss at 48px and avoids software-readback luminosity on Linux Desktop
  const h = loadSpaintHarness();
  h.ctx.__XenDesktop = { isDesktop: true };
  h.ctx.navigator = { platform: 'Linux x86_64', userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15' };
  const sp = h.sp;
  sp.tool = 'brush';
  sp.size = 30; // pad=38 => 76px (> 48px Linux GTK limit, <= 124px)
  sp.onHover({ currentTarget: h.detailCanvas, clientX: 300, clientY: 160, shiftKey: false, altKey: false });
  assert.equal(sp.spriteClip.style.display, 'block', 'Linux Desktop Wave Editor falls back to sprite above 48px');

  sp.tool = 'morph';
  sp.morphContrast = 'complement';
  const opsUsed = [];
  const fakeCtx = {
    canvas: { width: 120, height: 120 },
    _gco: 'source-over',
    get globalCompositeOperation() { return this._gco; },
    set globalCompositeOperation(v) { this._gco = v; opsUsed.push(v); },
    save() {}, restore() {}, beginPath() {}, arc() {}, clip() {}, closePath() {},
    moveTo() {}, lineTo() {}, fill() {}, stroke() {}, drawImage() {},
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  sp.drawChaosStarLens(fakeCtx, 60, 60, 30, 0, '#ffaa00', 'complement', { canvas: {}, sx: 0, sy: 0, sw: 60, sh: 60 });
  assert.ok(!opsUsed.includes('luminosity'), 'Linux Desktop Chaos Star avoids software-readback luminosity blend mode');

  // 3) Spectral Forge r4e rAF drag coalescing, sprite layer contract, and BWe/VGe/Detune renderVersion isolation
  const r4eStart = lab.indexOf('function r4e(');
  const r4eEnd = lab.indexOf('\nfunction o4e(', r4eStart);
  const r4eSrc = lab.slice(r4eStart, r4eEnd);
  assert.ok(r4eSrc.includes('dragRafRef') && r4eSrc.includes('pendingDragRef'), 'r4e coalesces active drag steps into rAF');
  assert.match(r4eSrc, /zIndex:\s*35/, 'Forge cursor sprite sits above selection handles (zIndex 30)');
  assert.doesNotMatch(r4eSrc, /backfaceVisibility:\s*"hidden"/, 'Forge cursor sprite avoids WebKitGTK backfaceVisibility culling');
  assert.match(r4eSrc, /if\s*\(\s*i\.current\s*\|\|\s*l\.current\s*\)\s*return;/, 'r4e keeps active drag alive across onMouseLeave');

  const bweStart = lab.indexOf('function BWe(');
  const bweHead = lab.slice(bweStart, bweStart + 2200);
  assert.ok(!bweHead.includes('=> Se.renderVersion'), 'BWe root does not re-render on every paint/morph renderVersion tick');
  assert.ok(!bweHead.includes('=> Se.audioBufferDirty'), 'BWe root does not double-re-render on audioBufferDirty flips');

  const vgeStart = lab.indexOf('function VGe(');
  const vgeEnd = lab.indexOf('\nfunction __F341BaseHearing(', vgeStart);
  assert.ok(!lab.slice(vgeStart, vgeEnd).includes('pe(T=>T.renderVersion)'), 'VGe reads renderVersion lazily on click instead of re-rendering panel');

  const detStart = lab.indexOf('function __ForgeDetuneControl(');
  const detEnd = lab.indexOf('\nfunction __useAudioToCarrierController(', detStart);
  assert.ok(!lab.slice(detStart, detEnd).includes('pe(state=>state.renderVersion)'), '__ForgeDetuneControl subscribes only to carrierDetune');
});


