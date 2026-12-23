'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function makeElement(tag = 'div') {
  const listeners = new Map();
  const children = [];
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(),
    dataset: {},
    style: {},
    className: '',
    textContent: '',
    innerHTML: '',
    title: '',
    value: '',
    type: '',
    min: '',
    max: '',
    step: '',
    hidden: false,
    disabled: false,
    attributes: new Map(),
    children,
    parentNode: null,
    width: 800,
    height: 400,
    classList: {
      add(...cs) { cs.forEach(c => classes.add(c)); },
      remove(...cs) { cs.forEach(c => classes.delete(c)); },
      toggle(c, force) {
        const next = force === undefined ? !classes.has(c) : !!force;
        if (next) classes.add(c); else classes.delete(c);
        return next;
      },
      contains(c) { return classes.has(c); },
    },
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z0-9])/gi, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(v);
      } else if (k === 'class') {
        this.className = String(v);
        classes.clear();
        for (const c of String(v).split(/\s+/).filter(Boolean)) classes.add(c);
      }
    },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
    removeAttribute(k) {
      this.attributes.delete(k);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z0-9])/gi, (_, c) => c.toUpperCase());
        delete this.dataset[camel];
      }
    },
    append(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === 'object') n.parentNode = el;
        children.push(n);
      }
    },
    prepend(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === 'object') n.parentNode = el;
      }
      children.unshift(...nodes);
    },
    replaceChildren(...nodes) {
      children.length = 0;
      el.append(...nodes);
    },
    remove() {
      if (el.parentNode && Array.isArray(el.parentNode.children)) {
        const idx = el.parentNode.children.indexOf(el);
        if (idx >= 0) el.parentNode.children.splice(idx, 1);
      }
      el.parentNode = null;
    },
    blur() {},
    focus() {},
    contains(node) {
      if (node === el) return true;
      return children.some(ch => ch && typeof ch.contains === 'function' && ch.contains(node));
    },
    querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const attrMatch = /^\[data-([a-z0-9-]+)(?:="([^"]*)")?\]$/i.exec(sel);
      const camelKey = attrMatch
        ? attrMatch[1].replace(/-([a-z0-9])/gi, (_, c) => c.toUpperCase())
        : null;
      const walk = node => {
        if (!node || typeof node !== 'object') return;
        if (sel === 'button' && node.tagName === 'BUTTON') out.push(node);
        else if (camelKey && node.dataset && Object.prototype.hasOwnProperty.call(node.dataset, camelKey)) {
          if (attrMatch[2] === undefined || String(node.dataset[camelKey]) === attrMatch[2]) out.push(node);
        }
        for (const ch of (node.children || [])) walk(ch);
      };
      walk(el);
      return out;
    },
    getBoundingClientRect() { return { left: 100, top: 80, width: 256, height: 208, right: 356, bottom: 288 }; },
    setPointerCapture() {},
    releasePointerCapture() {},
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      const e = Object.assign({ preventDefault() {}, stopPropagation() {} }, evt);
      if (e.type === 'click' && typeof el.onclick === 'function') el.onclick(e);
      for (const fn of [...(listeners.get(e.type) || [])]) fn(e);
      return true;
    },
    click() {
      return el.dispatchEvent({ type: 'click', target: el });
    },
    getContext() {
      return {
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, ellipse() {}, rect() {}, roundRect() {},
        fill() {}, stroke() {}, setLineDash() {}, drawImage() {}, fillText() {},
        setTransform() {}, translate() {}, rotate() {}, scale() {},
        createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
        putImageData() {},
        measureText(t) { return { width: String(t).length * 6 }; },
      };
    },
  };
  return el;
}

function loadSpectralRuntime(storageMap = new Map()) {
  const winListeners = new Map();
  const docListeners = new Map();
  const docObj = {
    documentElement: makeElement('html'),
    body: makeElement('body'),
    activeElement: null,
    createElement: tag => makeElement(tag),
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      docListeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      for (const fn of [...(docListeners.get(evt.type) || [])]) fn(evt);
      return true;
    },
  };
  const localStorage = {
    getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
    setItem(k, v) { storageMap.set(k, String(v)); },
    removeItem(k) { storageMap.delete(k); },
  };
  const sandbox = {
    console, Math, Number, String, Boolean, Array, Object, Map, Set,
    Float32Array, Float64Array, Int32Array, Uint8Array, Uint8ClampedArray, Uint32Array,
    Promise, JSON, Error, RegExp, Date,
    innerWidth: 1280,
    innerHeight: 800,
    devicePixelRatio: 2,
    localStorage,
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    Event: class { constructor(type) { this.type = type; } },
    performance: { now: () => Date.now() },
    setTimeout, clearTimeout, setInterval, clearInterval,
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
    dispatchEvent(evt) {
      for (const fn of [...(winListeners.get(evt.type) || [])]) fn(evt);
      return true;
    },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const rootDir = path.join(__dirname, '..');
  for (const rel of [
    'src/audio/00_dsp_primitives.js',
    'src/post-oct/015d-xen-wave-spaint-core-w01.js',
    'src/post-oct/015d-xen-wave-spaint-w01.js',
  ]) {
    const code = rel === 'src/post-oct/015d-xen-wave-spaint-w01.js' ? require('./helpers/load_section.cjs').readSpaintMain() : fs.readFileSync(path.join(rootDir, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  return { sandbox, storageMap };
}

function makeEditor(sr = 48000) {
  const frames = Math.round(sr * 0.5);
  const ch = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    ch[i] = 0.4 * Math.sin(2 * Math.PI * 880 * t) + 0.25 * Math.sin(2 * Math.PI * 1760 * t);
  }
  const detailCanvas = makeElement('canvas');
  const overlay = makeElement('div');
  return {
    overlay,
    doc: {
      id: 'doc-warp-1',
      revision: 1,
      sampleRate: sr,
      frames,
      channels: [ch],
      viewport: { start: 0, end: frames },
      selection: { start: Math.round(sr * 0.05), end: Math.round(sr * 0.35) },
    },
    channel: 'all',
    freqView: { lo: 0, hi: 1 },
    activeWorkspace: 'main',
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument: () => false,
  };
}

test('compileStampWarp identity fast-path passes through centered [-0.5,0.5]^2 cleanly', () => {
  const { sandbox } = loadSpectralRuntime();
  const { defaultStampWarp, isStampWarpIdentity, compileStampWarp } = sandbox.__XenSpectralPaint;
  const w = defaultStampWarp();
  assert.equal(isStampWarpIdentity(w), true);
  const cw = compileStampWarp(w);
  assert.equal(cw.identity, true);
  const out = { u: 0, v: 0 };
  assert.equal(cw.lookup(-0.25, 0.25, out), 1);
  assert.ok(Math.abs(out.u - 0.25) < 1e-6);
  assert.ok(Math.abs(out.v - 0.75) < 1e-6);
  assert.equal(cw.lookup(-0.55, 0, out), 0);
  assert.equal(cw.lookup(0.55, 0, out), 0);
});

test('compileStampWarp computes true projective trapezoid homography & accurate inverse LUT', () => {
  const { sandbox } = loadSpectralRuntime();
  const { defaultStampWarp, isStampWarpIdentity, compileStampWarp } = sandbox.__XenSpectralPaint;
  const w = defaultStampWarp();
  w.A = { x: 0.2, y: 0.0 };
  w.B = { x: 0.8, y: 0.0 };
  w.C = { x: 0.0, y: 1.0 };
  w.D = { x: 1.0, y: 1.0 };
  assert.equal(isStampWarpIdentity(w), false);

  const cw = compileStampWarp(w);
  assert.equal(cw.identity, false);
  const pt = { x: 0, y: 0 };
  /* forward() outputs centered [-0.5, 0.5] coords = (px - 0.5, py - 0.5) */
  cw.forward(0, 0, pt); assert.ok(Math.hypot(pt.x - (0.2 - 0.5), pt.y - (0.0 - 0.5)) < 1e-5);
  cw.forward(1, 0, pt); assert.ok(Math.hypot(pt.x - (0.8 - 0.5), pt.y - (0.0 - 0.5)) < 1e-5);
  cw.forward(0, 1, pt); assert.ok(Math.hypot(pt.x - (0.0 - 0.5), pt.y - (1.0 - 0.5)) < 1e-5);
  cw.forward(1, 1, pt); assert.ok(Math.hypot(pt.x - (1.0 - 0.5), pt.y - (1.0 - 0.5)) < 1e-5);

  /* True projective perspective foreshortens toward the narrower A-B edge (y < -0.05 at v = 0.5) */
  cw.forward(0.5, 0.5, pt);
  assert.ok(Math.abs(pt.x) < 1e-5, 'Symmetric trapezoid center x must remain 0');
  assert.ok(pt.y < -0.05, `Projective midpoint v=0.5 must foreshorten toward narrow top edge (got y=${pt.y.toFixed(4)})`);

  /* Round-trip inverse lookup over interior points */
  const uv = { u: 0, v: 0 };
  for (const u of [0.15, 0.35, 0.5, 0.72, 0.88]) {
    for (const v of [0.15, 0.4, 0.65, 0.85]) {
      cw.forward(u, v, pt);
      const hit = cw.lookup(pt.x, pt.y, uv);
      assert.ok(hit > 0.9, `Expected solid LUT hit at (${u},${v})`);
      assert.ok(Math.abs(uv.u - u) < 0.015, `u error too high at (${u},${v}): got ${uv.u}`);
      assert.ok(Math.abs(uv.v - v) < 0.015, `v error too high at (${u},${v}): got ${uv.v}`);
    }
  }
  /* Outside top-left / top-right cut-off triangles must return 0 */
  assert.equal(cw.lookup(-0.48, -0.45, uv), 0);
  assert.equal(cw.lookup(0.48, -0.45, uv), 0);
});

test('compileStampWarp handles concave / crossed quads safely via bilinear fallback without NaN', () => {
  const { sandbox } = loadSpectralRuntime();
  const { defaultStampWarp, compileStampWarp } = sandbox.__XenSpectralPaint;
  const w = defaultStampWarp();
  /* Crossed / twisted quad where projective denominator goes negative */
  w.A = { x: 0.0, y: 0.0 };
  w.B = { x: 1.0, y: 1.0 };
  w.C = { x: 0.0, y: 1.0 };
  w.D = { x: 1.0, y: 0.0 };
  const cw = compileStampWarp(w);
  const pt = { x: 0, y: 0 };
  for (let i = 0; i <= 10; i++) {
    for (let j = 0; j <= 10; j++) {
      cw.forward(i / 10, j / 10, pt);
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), 'Bilinear fallback must stay finite');
    }
  }
  assert.equal(cw.outline.length, 96, 'Non-identity warp must generate a 96-vertex perimeter outline');
  for (const [ox, oy] of cw.outline) {
    assert.ok(Number.isFinite(ox) && Number.isFinite(oy));
  }
});

test('curvature modes (arch, bulge, wave), curve skew, and attractor behave accurately and pin corners', () => {
  const { sandbox } = loadSpectralRuntime();
  const { defaultStampWarp, compileStampWarp } = sandbox.__XenSpectralPaint;
  const pt = { x: 0, y: 0 };

  /* 1. Arch mode (parallel AB/CD arch: unwarped top is y=-0.5, bottom is y=+0.5) */
  const wArch = Object.assign(defaultStampWarp(), { bendH: 0.7, bendMode: 'arch' });
  const cwArch = compileStampWarp(wArch);
  cwArch.forward(0.5, 0, pt);
  const topY = pt.y;
  cwArch.forward(0.5, 1, pt);
  const botY = pt.y;
  assert.ok(topY < -0.65, `Arch mode bendH>0 must curve top edge upward beyond -0.5 (got ${topY})`);
  assert.ok(botY < 0.35, `Arch mode bendH>0 must curve bottom edge upward in parallel below +0.5 (got ${botY})`);

  /* 2. Lens / Bulge mode (symmetric outward barrel bulge) */
  const wBulge = Object.assign(defaultStampWarp(), { bendH: 0.7, bendV: 0.6, bendMode: 'bulge' });
  const cwBulge = compileStampWarp(wBulge);
  cwBulge.forward(0.5, 0, pt);
  assert.ok(pt.y < -0.65, `Bulge bendH>0 must push top edge outward (-y), got ${pt.y}`);
  cwBulge.forward(0.5, 1, pt);
  assert.ok(pt.y > 0.65, `Bulge bendH>0 must push bottom edge outward (+y), got ${pt.y}`);
  cwBulge.forward(0, 0.5, pt);
  assert.ok(pt.x < -0.6, `Bulge bendV>0 must push left edge outward (-x), got ${pt.x}`);
  cwBulge.forward(1, 0.5, pt);
  assert.ok(pt.x > 0.6, `Bulge bendV>0 must push right edge outward (+x), got ${pt.x}`);

  /* 3. S-Wave mode (inflected S-curve around unwarped top y=-0.5) */
  const wWave = Object.assign(defaultStampWarp(), { bendH: 0.8, bendMode: 'wave' });
  const cwWave = compileStampWarp(wWave);
  cwWave.forward(0.25, 0, pt);
  const dy1 = pt.y - (-0.5);
  cwWave.forward(0.75, 0, pt);
  const dy3 = pt.y - (-0.5);
  assert.ok(dy1 * dy3 < 0, `Wave mode must inflect opposite signs across halves (${dy1} vs ${dy3})`);

  /* 4. Curve Skew ("Beugung der Beugung") shifts bend peak toward left vs right */
  const cwSkewPos = compileStampWarp(Object.assign(defaultStampWarp(), { bendH: 0.8, bendSkew: 0.75 }));
  cwSkewPos.forward(0.25, 0, pt); const posL = Math.abs(pt.y - (-0.5));
  cwSkewPos.forward(0.75, 0, pt); const posR = Math.abs(pt.y - (-0.5));
  assert.ok(posL > posR * 1.25, `Positive skew must shift arch peak left (${posL.toFixed(3)} vs ${posR.toFixed(3)})`);

  const cwSkewNeg = compileStampWarp(Object.assign(defaultStampWarp(), { bendH: 0.8, bendSkew: -0.75 }));
  cwSkewNeg.forward(0.25, 0, pt); const negL = Math.abs(pt.y - (-0.5));
  cwSkewNeg.forward(0.75, 0, pt); const negR = Math.abs(pt.y - (-0.5));
  assert.ok(negR > negL * 1.25, `Negative skew must shift arch peak right (${negR.toFixed(3)} vs ${negL.toFixed(3)})`);

  /* 5. Attractor pulls/repels interior while keeping all 4 corners strictly pinned */
  const wAttr = Object.assign(defaultStampWarp(), { attrX: 0.82, attrY: 0.22, attrPull: 0.9 });
  const cwAttr = compileStampWarp(wAttr);
  cwAttr.forward(0.5, 0.5, pt);
  assert.ok(pt.x > 0.06 && pt.y < -0.06, `Positive attractor must pull center toward (0.82, 0.22), got (${pt.x.toFixed(3)}, ${pt.y.toFixed(3)})`);
  const cwRepel = compileStampWarp(Object.assign(defaultStampWarp(), { attrX: 0.82, attrY: 0.22, attrPull: -0.9 }));
  cwRepel.forward(0.5, 0.5, pt);
  assert.ok(pt.x < -0.05 && pt.y > 0.05, `Negative attractor must repel center away from (0.82, 0.22), got (${pt.x.toFixed(3)}, ${pt.y.toFixed(3)})`);

  /* Corners A, B, C, D remain pinned under combined curvature + skew + attractor */
  const wCombo = Object.assign(defaultStampWarp(), {
    A: { x: 0.12, y: 0.06 }, B: { x: 0.88, y: 0.1 }, C: { x: 0.04, y: 0.94 }, D: { x: 0.96, y: 0.9 },
    bendH: 0.5, bendV: -0.35, bendSkew: 0.4, bendMode: 'arch',
    attrX: 0.7, attrY: 0.3, attrPull: 0.75,
  });
  const cwCombo = compileStampWarp(wCombo);
  cwCombo.forward(0, 0, pt); assert.ok(Math.hypot(pt.x - (0.12 - 0.5), pt.y - (0.06 - 0.5)) < 1e-5, 'Corner A must stay pinned');
  cwCombo.forward(1, 0, pt); assert.ok(Math.hypot(pt.x - (0.88 - 0.5), pt.y - (0.1 - 0.5)) < 1e-5, 'Corner B must stay pinned');
  cwCombo.forward(0, 1, pt); assert.ok(Math.hypot(pt.x - (0.04 - 0.5), pt.y - (0.94 - 0.5)) < 1e-5, 'Corner C must stay pinned');
  cwCombo.forward(1, 1, pt); assert.ok(Math.hypot(pt.x - (0.96 - 0.5), pt.y - (0.9 - 0.5)) < 1e-5, 'Corner D must stay pinned');

  const uv = { u: 0, v: 0 };
  cwCombo.forward(0.42, 0.58, pt);
  assert.ok(cwCombo.lookup(pt.x, pt.y, uv) > 0.9);
  assert.ok(Math.abs(uv.u - 0.42) < 0.02 && Math.abs(uv.v - 0.58) < 0.02, `Combo inverse LUT mismatch: (${uv.u}, ${uv.v})`);
});

test('SpectralPaint Perspective UI, persistent stampWarp vs non-persistent stampXf, and warped sampling', () => {
  const storageMap = new Map();
  const { sandbox } = loadSpectralRuntime(storageMap);
  const api = sandbox.__XenSpectralPaint;
  const editor = makeEditor();
  const sp = api.create(editor);
  sp.bar = sp.buildParams();
  sp.toolsEl = sp.buildTools();
  sp.setTool('stamp');

  /* Perspective button and Scratchpad button sit inside the Stamp toolbar group */
  const perspBtn = sp.bar.querySelector('[data-xwe-stamp-perspective="true"]');
  const scratchBtn = sp.bar.querySelector('[data-xwe-stamp-to-scratch="true"]');
  assert.ok(perspBtn, 'Perspective button must exist in the Stamp toolbar');
  assert.ok(scratchBtn, 'Scratchpad edit button must exist in the Stamp toolbar');

  /* Toggle opens popover with canvas, mode buttons, sliders, and Reset button */
  perspBtn.click();
  assert.ok(sp.stampPerspPopover, 'Clicking Perspective must open floating popover');
  assert.ok(sp.stampPerspPopover.querySelector('[data-xwe-persp-canvas="true"]'), 'Popover must render interactive quad canvas');
  assert.ok(sp.stampPerspPopover.querySelector('[data-xwe-persp-reset="true"]'), 'Popover must render Reset button');
  assert.equal(sp.stampPerspPopover.querySelectorAll('[data-xwe-persp-mode]').length, 3, 'Popover must render Arch, Lens, and S-Wave modes');
  assert.equal(sp.stampPerspPopover.querySelectorAll('[data-xwe-persp-slider]').length, 4, 'Popover must render AB/CD, AC/BD, Curve Skew, and Attractor Pull sliders');

  /* Apply custom perspective corners + curvature + skew + attractor */
  sp.setStampWarp({
    A: { x: 0.25, y: 0.0 },
    B: { x: 0.75, y: 0.0 },
    C: { x: 0.0, y: 1.0 },
    D: { x: 1.0, y: 1.0 },
    bendH: 0.55,
    bendV: -0.25,
    bendSkew: 0.35,
    bendMode: 'bulge',
    attrX: 0.65,
    attrY: 0.35,
    attrPull: 0.5,
  });
  assert.equal(perspBtn.dataset.active, 'true', 'Perspective button must show active highlight when warped');

  /* Also apply transient Rotate + Mirror + Stretch (stampXf) */
  sp.stampXf = { sx: 1.4, sy: 0.8, rot: 0.35, fx: -1, fy: 1 };

  /* Load a synthetic uniform stamp to verify warped stampPlace, stampSample, and ghostImage */
  const W = 24, H = 20;
  const data = new Float32Array(W * H).fill(1.0);
  sp.stamp = { id: 'test-stamp', name: 'Test', width: W, height: H, data, grainData: new Float32Array(W * H).fill(0.85), ref: 1, uPerRow: 1 / 511, natU: 0.5 };
  const pl = sp.stampPlace({ u: 0.5, frame: 1000 }, false);
  assert.ok(pl.cw && !pl.cw.identity, 'stampPlace must attach compiled non-identity warp');
  assert.ok(pl.ex > W * 0.5, 'stampPlace bounding extent must cover rotated/stretched warped silhouette');

  /* Verify ghostImage builds cleanly and invalidates on warp change */
  const g1 = sp.ghostImage();
  assert.ok(g1, 'ghostImage must render warped preview canvas');
  const key1 = sp.stamp.ghostWarpKey;
  sp.setStampWarp({ bendH: 0.65 });
  const g2 = sp.ghostImage();
  assert.ok(g2 && sp.stamp.ghostWarpKey !== key1, 'ghostImage must rebuild when stampWarp changes');

  /* Verify stampSample clips outside trapezoid corner (no rotation/stretch) */
  sp.stampXf = { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 };
  sp.setStampWarp({
    A: { x: 0.35, y: 0.0 }, B: { x: 0.65, y: 0.0 },
    C: { x: 0.0, y: 1.0 }, D: { x: 1.0, y: 1.0 },
    bendH: 0, bendV: 0, bendSkew: 0, bendMode: 'arch', attrPull: 0,
  });
  const plTrap = sp.stampPlace({ u: 0.5, frame: 1000 }, false);
  const sampleOut = { val: 0, grain: 0 };
  /* Center (ox=0, oy=0) sits inside trapezoid */
  assert.ok(sp.stampSample(0, 0, plTrap, sampleOut) > 0.5, 'Center of trapezoid must sample energy');
  /* Top-left corner (ox=-W*0.46, oy=-H*0.46) sits outside trapezoid A=(0.35,0) */
  assert.equal(sp.stampSample(-W * 0.46, -H * 0.46, plTrap, sampleOut), 0, 'Clipped trapezoid top-left corner must sample 0');

  /* Persistence split test:
     1) Re-apply stampXf, then click 1:1 → stampXf resets, stampWarp MUST persist! */
  sp.stampXf = { sx: 1.8, sy: 1.2, rot: Math.PI / 4, fx: -1, fy: -1 };
  const resetXfBtn = sp.bar.querySelectorAll('button').find(b => b.textContent === '1:1');
  assert.ok(resetXfBtn, '1:1 button must exist');
  resetXfBtn.click();
  assert.deepEqual({ ...sp.stampXf }, { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 }, '1:1 must reset transient stampXf');
  assert.equal(sp.stampWarp.A.x, 0.35, '1:1 must NOT reset persistent stampWarp');

  /* 2) Clearing the stamp & selecting another stamp keeps stampWarp intact */
  const syntheticAlt = { id: 'alt-stamp', name: 'Alt', width: 12, height: 12, data: new Float32Array(144).fill(0.8), ref: 1 };
  sp.captures.push(syntheticAlt);
  sp.stamp = null;
  sp.stampXf = { sx: 1.5, sy: 0.7, rot: 0.5, fx: -1, fy: 1 };
  sp.selectStamp('alt-stamp');
  assert.equal(sp.stampWarp.A.x, 0.35, 'Selecting a new stamp must preserve persistent stampWarp');

  /* 3) Recreating SpectralPaint (simulated page reload) restores stampWarp from localStorage,
        while transient stampXf starts fresh at identity! */
  sp.closeStampPerspective();
  const sp2 = api.create(makeEditor());
  assert.equal(sp2.stampWarp.A.x, 0.35, 'New SpectralPaint instance must restore persistent stampWarp from storage');
  assert.equal(sp2.stampWarp.B.x, 0.65);
  assert.deepEqual({ ...sp2.stampXf }, { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 }, 'New SpectralPaint instance must start with fresh non-persistent stampXf');

  /* 4) Clicking Reset inside Perspective popover resets ONLY stampWarp, leaving stampXf untouched */
  sp2.bar = sp2.buildParams();
  sp2.setTool('stamp');
  sp2.stampXf = { sx: 1.3, sy: 0.9, rot: 0.25, fx: -1, fy: 1 };
  sp2.toggleStampPerspective();
  sp2.stampPerspPopover.querySelector('[data-xwe-persp-reset="true"]').click();
  assert.equal(api.isStampWarpIdentity(sp2.stampWarp), true, 'Perspective Reset must restore identity stampWarp');
  assert.deepEqual({ ...sp2.stampXf }, { sx: 1.3, sy: 0.9, rot: 0.25, fx: -1, fy: 1 }, 'Perspective Reset must NOT alter transient stampXf');
  sp2.unmount();
});

test('stampToPcm and pcmToStamp round-trip unwarped stamp motif and preserve soft-erased edge fades', () => {
  const { sandbox } = loadSpectralRuntime();
  const { stampToPcm, pcmToStamp } = sandbox.__XenSpectralPaint;
  assert.equal(typeof stampToPcm, 'function');
  assert.equal(typeof pcmToStamp, 'function');

  /* Create a clean rectangular tonal band stamp motif */
  const W = 28, H = 24;
  const data = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      data[y * W + x] = 1.0;
    }
  }
  const stamp = {
    id: 'rect-motif',
    name: 'Harmonic Block',
    color: '#67e8f9',
    width: W,
    height: H,
    data,
    grainData: new Float32Array(W * H).fill(0.9),
    ref: 1,
    uPerRow: 1 / 511,
    natU: 0.48,
  };

  const synth = stampToPcm(stamp, 48000);
  assert.ok(synth && synth.channels.length === 1 && synth.channels[0].length > 4096, 'stampToPcm must synthesize audio PCM');
  const pcm = synth.channels[0];
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) peak = Math.max(peak, Math.abs(pcm[i]));
  assert.ok(peak > 0.5 && peak <= 0.85, `Synthesized Scratchpad PCM should normalize cleanly (~0.78), got ${peak.toFixed(3)}`);

  /* Simulate soft-erasing the left & right edges inside the Scratchpad */
  const feathered = Float32Array.from(pcm);
  const fadeN = Math.floor(feathered.length * 0.35);
  for (let i = 0; i < fadeN; i++) {
    const k = i / fadeN;
    feathered[i] *= k * k;
    feathered[feathered.length - 1 - i] *= k * k;
  }

  const rebuilt = pcmToStamp([feathered], 48000, { meta: synth.meta });
  assert.ok(rebuilt && rebuilt.width >= 8 && rebuilt.height >= 4, 'pcmToStamp must produce a valid stamp motif');
  assert.equal(rebuilt.name, 'Harmonic Block · Scratch');
  assert.equal(rebuilt.color, '#67e8f9');

  /* Center columns must be much stronger than the soft-erased outer edges */
  const colEnergy = (st, x) => {
    let s = 0;
    for (let y = 0; y < st.height; y++) s += st.data[y * st.width + x];
    return s / st.height;
  };
  const midE = colEnergy(rebuilt, Math.floor(rebuilt.width / 2));
  const leftE = colEnergy(rebuilt, 0);
  const rightE = colEnergy(rebuilt, rebuilt.width - 1);
  assert.ok(midE > leftE * 4 && midE > rightE * 4, `Soft-erased edge attenuation must survive round-trip (mid=${midE.toFixed(4)}, L=${leftE.toFixed(4)}, R=${rightE.toFixed(4)})`);
});

test('Audio Scratchpad supports full Spectral Paint editing, workspace session isolation, and unwarped Stamp ↔ Pad round-trip', async () => {
  const { sandbox } = loadSpectralRuntime();
  const api = sandbox.__XenSpectralPaint;

  /* Load Wave Core so commitRender works inside SpectralPaint.apply() */
  const coreCode = fs.readFileSync(path.join(__dirname, '..', 'src/post-oct/015-xen-wave-editor-w01-modules.js'), 'utf8');
  vm.runInContext(coreCode, sandbox, { filename: 'src/post-oct/015-xen-wave-editor-w01-modules.js' });

  const sr = 48000;
  const projFrames = Math.round(sr * 0.6);
  const projCh = new Float32Array(projFrames);
  for (let i = 0; i < projFrames; i++) projCh[i] = 0.35 * Math.sin(2 * Math.PI * 440 * (i / sr));
  const projDoc = sandbox.__XenWaveCoreW01.create({ sampleRate: sr, channels: [projCh], label: 'Project' });

  const detailCanvas = makeElement('canvas');
  const scratchCanvas = makeElement('canvas');
  const scratchWrap = makeElement('div');
  scratchWrap.append(scratchCanvas);
  const detailWrap = makeElement('div');
  detailWrap.append(detailCanvas);
  const overlay = makeElement('div');

  const editor = {
    overlay,
    doc: projDoc,
    activeWorkspace: 'project',
    projectContext: null,
    scratchContext: null,
    scratchStampMeta: null,
    scratchCanvas,
    channel: 'all',
    freqView: { lo: 0.2, hi: 0.8 },
    nodes: [],
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    setViewMode() {},
    setFxFocus() {},
    drawScratchpad() {},
    syncScratchStampUI() {},
    canUndoDocument: () => false,
    changeWorkspace(which) {
      if (which === this.activeWorkspace) return true;
      const savedPaint = this.paint?.saveWorkspaceState?.() || null;
      const snap = { doc: this.doc, stampMeta: this.activeWorkspace === 'scratch' ? this.scratchStampMeta : null, paintState: savedPaint };
      if (this.activeWorkspace === 'project') this.projectContext = snap;
      else this.scratchContext = snap;
      const next = which === 'project' ? this.projectContext : this.scratchContext;
      if (!next) return false;
      this.activeWorkspace = which;
      this.doc = next.doc;
      if (which === 'scratch') this.scratchStampMeta = next.stampMeta || null;
      this.paint?.restoreWorkspaceState?.(next.paintState || null);
      return true;
    },
    loadScratchAudio(channels, sampleRate, { label = 'Scratchpad', stampMeta = null } = {}) {
      const doc = sandbox.__XenWaveCoreW01.create({ sampleRate, channels: channels.map(c => Float32Array.from(c)), label });
      this.scratchStampMeta = stampMeta;
      this.scratchContext = { doc, stampMeta, paintState: null };
      this.changeWorkspace('scratch');
      return true;
    },
    async publish(next) {
      this.doc = next;
      if (this.activeWorkspace === 'scratch') {
        this.scratchContext = { doc: next, stampMeta: this.scratchStampMeta, paintState: null };
      }
      return true;
    },
  };

  const sp = api.create(editor);
  editor.paint = sp;
  sp.bar = sp.buildParams();
  sp.toolsEl = sp.buildTools();

  /* Configure a persistent Perspective warp BEFORE editing the stamp in Scratchpad */
  sp.setStampWarp({
    A: { x: 0.2, y: 0.05 }, B: { x: 0.8, y: 0.05 },
    C: { x: 0.0, y: 1.0 }, D: { x: 1.0, y: 1.0 },
    bendH: 0.45, bendSkew: 0.25, bendMode: 'arch',
  });
  sp.stamp = {
    id: 'orig-stamp', name: 'Crystalline', color: '#38bdf8',
    width: 24, height: 20, data: new Float32Array(480).fill(0.95),
    grainData: new Float32Array(480).fill(0.85), ref: 1, uPerRow: 1 / 511, natU: 0.5,
  };

  /* 1) Send unwarped stamp motif into the Audio Scratchpad */
  assert.equal(sp.sendStampToScratchpad(), true);
  assert.equal(editor.activeWorkspace, 'scratch', 'Must activate Scratchpad workspace');
  assert.equal(sp.tool, 'eraser', 'Should default to Eraser so user can immediately soft-erase stamp edges');
  assert.equal(sp.painting(), true, 'Spectral Paint MUST be active inside Audio Scratchpad');
  assert.equal(sp.targetCanvas(), scratchCanvas, 'Spectral Paint must target scratchCanvas in Scratchpad workspace');
  assert.deepEqual({ ...sp.fv() }, { lo: 0, hi: 1 }, 'Scratchpad must expose full 30 Hz – 20 kHz spectral axis');

  /* 2) Paint an Eraser stroke directly inside the Scratchpad (softly erasing the left edge) */
  const s = sp.ensureSession(Math.round(editor.doc.frames * 0.25), Math.round(sr * 0.2));
  assert.ok(s, 'Spectral Paint must open a Scratchpad session');
  sp.ensureFields([]);
  sp.stroke = {
    id: 1, tool: 'eraser', chans: [0], base: new Map(), weight: new Map(),
    box: { c0: Infinity, c1: -1, r0: Infinity, r1: -1 },
    start: { x: 120, y: 180, u: 0.5, frame: editor.doc.frames * 0.12 },
    last: { x: 120, y: 180, u: 0.5, frame: editor.doc.frames * 0.12 },
    lane: 0, alt: false, shift: false,
  };
  const gLeft = sp.geometry(120, 180);
  sp.dab(gLeft, 0, 0);
  sp.endStroke();
  assert.equal(sp.dirty, true, 'Scratchpad spectral eraser stroke must mark Scratchpad session dirty');

  /* 3) Switch temporarily to Project and back to Scratchpad: Scratchpad session stays isolated and intact! */
  editor.changeWorkspace('project');
  assert.equal(sp.dirty, false, 'Project workspace must NOT see Scratchpad open spectral strokes');
  assert.equal(sp.targetCanvas(), detailCanvas);
  editor.changeWorkspace('scratch');
  assert.equal(sp.dirty, true, 'Returning to Scratchpad must restore open Scratchpad spectral strokes');

  /* 4) Capture edited Scratchpad back into active Stamp (auto-bakes open strokes & preserves persistent warp!) */
  const okBack = await sp.captureStampFromScratchpad();
  assert.equal(okBack, true, 'captureStampFromScratchpad must succeed');
  assert.equal(editor.activeWorkspace, 'project', 'Must return to Project workspace ready to stamp');
  assert.equal(sp.tool, 'stamp', 'Must select Stamp tool automatically');
  assert.equal(sp.stamp.name, 'Crystalline · Scratch');
  /* Persistent Perspective warp must remain 100% intact and separate! */
  assert.equal(sp.stampWarp.A.x, 0.2, 'Persistent Perspective warp A.x must stay intact after Scratchpad edit');
  assert.equal(sp.stampWarp.bendH, 0.45, 'Persistent Perspective bendH must stay intact after Scratchpad edit');
  assert.deepEqual({ ...sp.stampXf }, { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 }, 'Transient stampXf resets cleanly for new motif');

  /* 5) Verify Wave Editor UI wires Stamp → Pad, Pad → Stamp, and Scratchpad Spectral Paint handoff */
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  assert.match(uiSrc, /data-xwe-scratch-from-stamp/, 'Scratchpad must expose Stamp → Pad button');
  assert.match(uiSrc, /data-xwe-scratch-to-stamp/, 'Scratchpad must expose Pad → Stamp button');
  assert.match(uiSrc, /canvasOwners\.set\(\s*this\.scratchCanvas\s*,\s*this\s*\)/, 'Scratchpad canvas must register in canvasOwners for live spectral preview');
  assert.match(uiSrc, /if\s*\(\s*this\.paint\?\.pointerDown\?\.\(event\)\s*\)\s*return;/, 'beginScratchPointer must delegate active Spectral Paint strokes to SpectralPaint');

  sp.unmount();
});

test('Perspective & Warp header removes Persistent label, exposes H/V shape mirror icons, and separates shape vs. motif mirroring', () => {
  const { sandbox } = loadSpectralRuntime();
  const api = sandbox.__XenSpectralPaint;
  const { defaultStampWarp, compileStampWarp, mirrorStampWarpData } = api;

  /* 1) Mathematical exactness & involution of mirrorStampWarpData across all bend modes + skew + attractor */
  for (const bendMode of ['arch', 'bulge', 'wave']) {
    const w = Object.assign(defaultStampWarp(), {
      A: { x: 0.08, y: 0.05 },
      B: { x: 0.72, y: 0.22 },
      C: { x: 0.02, y: 0.96 },
      D: { x: 0.94, y: 0.84 },
      bendH: 0.48,
      bendV: -0.32,
      bendSkew: 0.35,
      bendMode,
      attrX: 0.78,
      attrY: 0.28,
      attrPull: 0.6,
    });
    const cw = compileStampWarp(w);
    const mh = mirrorStampWarpData(w, 'h');
    const mv = mirrorStampWarpData(w, 'v');
    const cwH = compileStampWarp(mh);
    const cwV = compileStampWarp(mv);
    const p1 = { x: 0, y: 0 };
    const p2 = { x: 0, y: 0 };
    for (const u of [0, 0.22, 0.5, 0.81, 1]) {
      for (const v of [0, 0.27, 0.5, 0.76, 1]) {
        cw.forward(u, v, p1);
        cwH.forward(u, v, p2);
        assert.ok(Math.abs(p2.x - (-p1.x)) < 1e-5 && Math.abs(p2.y - p1.y) < 1e-5,
          `H-mirror (${bendMode}) mismatch at (${u},${v}): (${p1.x},${p1.y}) -> (${p2.x},${p2.y})`);
        cwV.forward(u, v, p2);
        assert.ok(Math.abs(p2.x - p1.x) < 1e-5 && Math.abs(p2.y - (-p1.y)) < 1e-5,
          `V-mirror (${bendMode}) mismatch at (${u},${v}): (${p1.x},${p1.y}) -> (${p2.x},${p2.y})`);
      }
    }
    /* Double mirror is exact involution (within IEEE-754 epsilon) */
    const hh = mirrorStampWarpData(mh, 'h');
    const vv = mirrorStampWarpData(mv, 'v');
    for (const [label, res] of [['H', hh], ['V', vv]]) {
      for (const k of ['A', 'B', 'C', 'D']) {
        assert.ok(Math.abs(res[k].x - w[k].x) < 1e-12 && Math.abs(res[k].y - w[k].y) < 1e-12, `Double ${label}-mirror corner ${k} mismatch`);
      }
      assert.ok(Math.abs(res.bendH - w.bendH) < 1e-12 && Math.abs(res.bendV - w.bendV) < 1e-12);
      assert.ok(Math.abs(res.bendSkew - w.bendSkew) < 1e-12 && res.bendMode === w.bendMode);
      assert.ok(Math.abs(res.attrX - w.attrX) < 1e-12 && Math.abs(res.attrY - w.attrY) < 1e-12 && Math.abs(res.attrPull - w.attrPull) < 1e-12);
    }
  }

  /* 2) Popover header has NO "Persistent" label and places H/V mirror buttons between title and Reset */
  const sp = api.create(makeEditor());
  sp.bar = sp.buildParams();
  sp.toolsEl = sp.buildTools();
  sp.setTool('stamp');
  sp.toggleStampPerspective();
  const pop = sp.stampPerspPopover;
  assert.ok(pop, 'Perspective popover opens');
  const head = pop.children[0];
  assert.doesNotMatch(head.textContent, /Persistent/i, 'Popover header must NOT display "Persistent"');
  const mhBtn = pop.querySelector('[data-xwe-persp-mirror="h"]');
  const mvBtn = pop.querySelector('[data-xwe-persp-mirror="v"]');
  const resetBtn = pop.querySelector('[data-xwe-persp-reset="true"]');
  assert.ok(mhBtn && mvBtn && resetBtn, 'H mirror, V mirror, and Reset buttons must exist in header');
  const actWrap = mhBtn.parentNode;
  assert.equal(mvBtn.parentNode, actWrap, 'H and V shape-mirror buttons share the header actions row');
  assert.equal(resetBtn.parentNode, actWrap, 'Reset shares the header actions row');
  const idxH = actWrap.children.indexOf(mhBtn);
  const idxV = actWrap.children.indexOf(mvBtn);
  const idxR = actWrap.children.indexOf(resetBtn);
  assert.ok(idxH >= 0 && idxV === idxH + 1 && idxR > idxV, 'H and V shape-mirror buttons sit right before Reset');

  /* 3) Separate shape vs. motif mirroring:
        Asymmetric right-leaning cutout quad (top-left clipped heavily at A=(0.45,0), B=(1,0), C=(0,1), D=(1,1))
        + asymmetric motif (left half u<0.5 = 1.0, right half u>=0.5 = 0.05) */
  const W = 40, H = 30;
  const data = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      data[y * W + x] = x < W * 0.5 ? 1.0 : 0.05;
    }
  }
  sp.stamp = { id: 'asym-stamp', name: 'Asym', width: W, height: H, data, grainData: new Float32Array(W * H).fill(0.8), ref: 1, uPerRow: 1 / 511, natU: 0.5 };
  sp.stampPhase = 'stamping';
  sp.stampXf = { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 };
  sp.setStampWarp({
    A: { x: 0.45, y: 0.0 }, B: { x: 1.0, y: 0.0 },
    C: { x: 0.0, y: 1.0 }, D: { x: 1.0, y: 1.0 },
    bendH: 0, bendV: 0, bendSkew: 0, bendMode: 'arch', attrPull: 0,
  });

  const out = { val: 0, grain: 0 };
  /* Original: top-left (-0.42W, -0.42H) is clipped (0), top-right (+0.42W, -0.42H) is inside;
     bottom-left (-0.30W, +0.35H) is bright (u<0.5), bottom-right (+0.30W, +0.35H) is dark (u>0.5). */
  const pl0 = sp.stampPlace({ u: 0.5, frame: 1000 }, false);
  assert.equal(sp.stampSample(-W * 0.42, -H * 0.42, pl0, out), 0, 'Original top-left is clipped');
  assert.ok(sp.stampSample(W * 0.42, -H * 0.42, pl0, out) > 0, 'Original top-right is inside');
  assert.ok(sp.stampSample(-W * 0.30, H * 0.35, pl0, out) > 0.7, 'Original motif is bright on left');
  assert.ok(sp.stampSample(W * 0.30, H * 0.35, pl0, out) < 0.2, 'Original motif is dark on right');

  /* Click Perspective H-mirror: BOTH silhouette AND motif mirror! */
  mhBtn.click();
  assert.equal(mhBtn.getAttribute('aria-pressed'), 'true', 'Shape H-mirror button reflects flipped quad orientation');
  const plShapeFlip = sp.stampPlace({ u: 0.5, frame: 1000 }, false);
  assert.ok(sp.stampSample(-W * 0.42, -H * 0.42, plShapeFlip, out) > 0, 'Mirrored shape top-left is now inside');
  assert.equal(sp.stampSample(W * 0.42, -H * 0.42, plShapeFlip, out), 0, 'Mirrored shape top-right is now clipped');
  assert.ok(sp.stampSample(-W * 0.30, H * 0.35, plShapeFlip, out) < 0.2, 'Mirrored shape also mirrored motif -> left is now dark');
  assert.ok(sp.stampSample(W * 0.30, H * 0.35, plShapeFlip, out) > 0.7, 'Mirrored shape also mirrored motif -> right is now bright');

  /* Now toggle existing Stamp toolbar motif-only H-mirror (stampXf.fx = -1):
     Silhouette MUST stay mirrored, while motif flips BACK to bright-on-left! */
  sp.stampXf.fx = -1;
  const plMotifBack = sp.stampPlace({ u: 0.5, frame: 1000 }, false);
  assert.ok(sp.stampSample(-W * 0.42, -H * 0.42, plMotifBack, out) > 0, 'Motif-only mirror keeps mirrored shape top-left inside');
  assert.equal(sp.stampSample(W * 0.42, -H * 0.42, plMotifBack, out), 0, 'Motif-only mirror keeps mirrored shape top-right clipped');
  assert.ok(sp.stampSample(-W * 0.30, H * 0.35, plMotifBack, out) > 0.7, 'Motif-only mirror flips motif back -> left is bright again');
  assert.ok(sp.stampSample(W * 0.30, H * 0.35, plMotifBack, out) < 0.2, 'Motif-only mirror flips motif back -> right is dark again');

  /* 4) Pressing R next to Q/E must NOT clear or switch stampPhase out of stamping */
  const rRes = sp.stampKey({ key: 'r', preventDefault() {} });
  assert.equal(rRes, false, 'Pressing r in Stamp mode must be ignored');
  assert.equal(sp.stampPhase, 'stamping', 'Pressing r must NOT switch stampPhase to selecting');
  assert.ok(sp.stamp, 'Pressing r must NOT clear active stamp');
  const qRes = sp.stampKey({ key: 'q', preventDefault() {} });
  assert.equal(qRes, true, 'Q still rotates stamp');
  assert.ok(sp.stampXf.rot < 0, 'Q rotates stamp counter-clockwise');

  sp.unmount();
});

test('Listening Loupe builds click-free overlap-add loops, exposes H/V size popover with persistence, and supports QWERTZ hotkeys', () => {
  const storageMap = new Map();
  const { sandbox } = loadSpectralRuntime(storageMap);
  const api = sandbox.__XenSpectralPaint;
  const { buildLoupeLoopSamples } = api;

  /* 1) Seamless overlap-add loop continuity (no fade-to-zero dip or seam discontinuity!) */
  const sr = 48000;
  const src = new Float32Array(sr);
  const freq = 200; // exact integer cycles per 100ms, arbitrary phase at arbitrary cut
  for (let i = 0; i < sr; i++) src[i] = 0.8 * Math.sin(2 * Math.PI * freq * (i / sr) + 0.7);
  const a = 12345, b = 12345 + Math.round(sr * 0.32); // 320 ms loop
  const looped = buildLoupeLoopSamples(src, a, b, sr);
  assert.equal(looped.length, b - a);
  /* Wrap-around seam out[n-1] -> out[0] must continue smoothly without dropping to 0 */
  const maxSlope = 0.8 * 2 * Math.PI * freq / sr;
  const wrapJump = Math.abs(looped[0] - looped[looped.length - 1]);
  assert.ok(wrapJump < maxSlope * 2.5, `Overlap-add wrap seam must be sample-continuous (got jump ${wrapJump}, maxSlope ${maxSlope})`);
  assert.ok(Math.abs(looped[0]) > 0.1 || Math.abs(looped[10]) > 0.1, 'Loop start must NOT dip to silence');

  /* Near file end fallback (folds pre-roll into tail seamlessly) */
  const endLoop = buildLoupeLoopSamples(src, sr - Math.round(sr * 0.32), sr, sr);
  const endWrapJump = Math.abs(endLoop[0] - endLoop[endLoop.length - 1]);
  assert.ok(endWrapJump < maxSlope * 2.5, `End-of-file pre-roll overlap wrap seam must be sample-continuous (got ${endWrapJump})`);

  /* 2) Click on Loupe symbol opens H/V size popover, activates Loupe, and persists horizontal & vertical size */
  let createdFilters = [];
  sandbox.AudioContext = class FakeAC {
    constructor() { this.currentTime = 1; this.state = 'running'; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createBuffer(ch, len, r) { return { numberOfChannels: ch, length: len, duration: len / r, copyToChannel() {} }; }
    createBiquadFilter() {
      const f = { type: 'lowpass', frequency: { value: 0, setTargetAtTime() {} }, Q: { value: 1, setTargetAtTime() {} }, gain: { value: 0 }, connect() {}, disconnect() {} };
      createdFilters.push(f);
      return f;
    }
    createGain() {
      return { context: this, gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {}, cancelAndHoldAtTime() {} }, connect() {}, disconnect() {} };
    }
    createBufferSource() { return { buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {} }; }
  };

  const sp = api.create(makeEditor(sr));
  sp.bar = sp.buildParams();
  sp.toolsEl = sp.buildTools();
  assert.equal(sp.tool, 'select', 'Starts on Mask tool');

  /* Hovering over spectrum in Mask mode MUST track this.hover so H works immediately */
  sp.onHover({ currentTarget: sp.ed.options.detailCanvas, clientX: 200, clientY: 160, shiftKey: false, altKey: false });
  assert.ok(sp.hover && sp.hover.x === 200 && sp.hover.y === 160, 'onHover must track pointer in Mask mode');

  /* Click Loupe icon -> turns Loupe ON and opens H/V size popover */
  sp.loupeBtn.click();
  assert.equal(sp.loupeOn, true, 'Clicking Loupe icon activates Listening Loupe');
  assert.ok(sp.loupePopover, 'Clicking Loupe icon opens H/V size popover');
  const msSlider = sp.loupePopover.querySelector('[data-xwe-loupe-slider="ms"]');
  const octSlider = sp.loupePopover.querySelector('[data-xwe-loupe-slider="oct"]');
  assert.ok(msSlider && octSlider, 'Loupe popover exposes Horizontal (ms) and Vertical (oct) sliders');

  /* Butterworth filter bus uses critically damped Q = 0.7071 (zero high-Q ringing) */
  assert.ok(sp.loupe && sp.loupe.filters.length === 5, 'Persistent 5-stage bus (center tracker + 2x HPF + 2x LPF)');
  assert.ok(createdFilters.every(f => Math.abs(f.Q.value - 0.7071) < 1e-3), 'All loupe filters must stay critically damped at Q=0.7071');

  /* Adjust Horizontal & Vertical sliders -> updates loupeMs / loupeOct and persists */
  msSlider.value = '80';
  msSlider.dispatchEvent({ type: 'input', target: msSlider });
  octSlider.value = '25';
  octSlider.dispatchEvent({ type: 'input', target: octSlider });
  assert.ok(sp.loupeMs > 1000, `Horizontal slider must widen time window (got ${sp.loupeMs} ms)`);
  assert.ok(sp.loupeOct < 0.5, `Vertical slider must narrow frequency band (got ${sp.loupeOct} oct)`);

  /* New instance restores persisted loupeMs & loupeOct */
  const sp2 = api.create(makeEditor(sr));
  assert.equal(sp2.loupeMs, sp.loupeMs, 'Horizontal loupe size persists across reload');
  assert.ok(Math.abs(sp2.loupeOct - sp.loupeOct) < 1e-4, 'Vertical loupe size persists across reload');

  /* Clicking Loupe icon again while popover is open turns Loupe OFF and closes popover */
  sp.loupeBtn.click();
  assert.equal(sp.loupeOn, false);
  assert.equal(sp.loupePopover, null);

  /* 3) QWERTZ keyboard support: + / - resize brush without AltGr, and AltGr+\ toggles A/B bypass */
  const prevSize = sp.size;
  assert.equal(sp.handleKey({ key: '+', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} }), true);
  assert.ok(sp.size > prevSize, '+ increases brush size for German QWERTZ keyboards');
  assert.equal(sp.handleKey({ key: '-', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} }), true);
  assert.equal(sp.size, prevSize, '- decreases brush size');

  sp.session = { renderedVersion: 1 };
  sp.undoStack.push({ id: 1, tool: 'brush' });
  assert.equal(sp.dirty, true);
  assert.equal(sp.bypassPreview, false);
  assert.equal(sp.handleKey({ key: '\\', ctrlKey: true, altKey: true, metaKey: false, shiftKey: false, preventDefault() {} }), true, 'AltGr+ß (\\) works for A/B compare on QWERTZ');
  assert.equal(sp.bypassPreview, true);

  sp.unmount();
  sp2.unmount();
});



