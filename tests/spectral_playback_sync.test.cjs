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
    title: '',
    value: '',
    hidden: false,
    disabled: false,
    attributes: new Map(),
    children,
    width: 800,
    height: 400,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    getAttribute(k) { return this.attributes.get(k) ?? null; },
    removeAttribute(k) { this.attributes.delete(k); },
    append(...nodes) { children.push(...nodes); },
    prepend(...nodes) { children.unshift(...nodes); },
    replaceChildren(...nodes) { children.length = 0; children.push(...nodes); },
    remove() {},
    blur() {},
    focus() {},
    contains(node) { return node === el || children.includes(node); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400 }; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    getContext() {
      return {
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, rect() {}, roundRect() {},
        fill() {}, stroke() {}, setLineDash() {}, drawImage() {}, fillText() {},
        createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
        putImageData() {},
        measureText(t) { return { width: String(t).length * 6 }; },
      };
    },
  };
  return el;
}

function createHarness() {
  const winListeners = new Map();
  const dispatched = [];
  const htmlEl = makeElement('html');
  const bodyEl = makeElement('body');
  class CustomEventPolyfill {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }
  const docObj = {
    documentElement: htmlEl,
    body: bodyEl,
    createElement: tag => makeElement(tag),
    addEventListener() {},
    removeEventListener() {},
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
    Uint8ClampedArray,
    Uint32Array,
    Promise,
    JSON,
    Error,
    RegExp,
    Date,
    CustomEvent: CustomEventPolyfill,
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
    dispatchEvent(evt) {
      dispatched.push(evt);
      for (const fn of [...(winListeners.get(evt.type) || [])]) fn(evt);
      return true;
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
  const frames = 2048;
  const ch = new Float32Array(frames).fill(0.25);
  const baseAsset = {
    id: 'asset-base',
    name: 'Test Loop',
    sampleRate: sr,
    channelCount: 1,
    monoSamples: ch,
    leftSamples: ch,
    rightSamples: null,
    durationSec: frames / sr,
  };
  let refreshPlayCount = 0;
  let viewChanges = 0;
  const ed = {
    doc: {
      id: 'doc-sync-1',
      revision: 1,
      sampleRate: sr,
      frames,
      channels: [ch],
      viewport: { start: 0, end: frames },
      selection: { start: 0, end: frames },
    },
    committedAsset: baseAsset,
    source: { sourceAsset: baseAsset },
    channel: 'all',
    overlay: makeElement('div'),
    activeWorkspace: 'editor',
    freqView: { lo: 0, hi: 1 },
    statuses: [],
    setStatus(msg) { this.statuses.push(msg); },
    draw() {},
    refreshPlayingSpectralPreview() { refreshPlayCount++; },
    options: {
      detailCanvas: canvas,
      spectralView: () => true,
      onViewChange() { viewChanges++; },
    },
  };

  const paint = sandbox.__XenSpectralPaint.create(ed);
  paint.requestDraw = () => {};
  const core = sandbox.__XenSpectralPaintCore;

  return {
    sandbox,
    paint,
    ed,
    baseAsset,
    core,
    dispatched,
    getRefreshPlayCount: () => refreshPlayCount,
    getViewChanges: () => viewChanges,
  };
}

test('previewWork double-buffer reuse increments previewRevision on every write so AudioBuffer cache never goes stale', () => {
  const { paint, ed, baseAsset } = createHarness();
  try {
    const s = {
      id: 1,
      doc: ed.doc,
      baseAsset,
      sr: ed.doc.sampleRate,
      a: 0,
      b: ed.doc.frames,
      C: 1,
      fields: { gain: [new Float32Array(512).fill(1)], dy: [new Float32Array(512)], dx: [new Float32Array(512)] },
      version: 1,
      renderedVersion: 1,
      rendered: true,
    };
    paint.session = s;
    paint.undoStack = [{ id: 1, cols: [0], before: new Map(), after: new Map(), c0: 0, c1: 0, bytes: 1024 }];

    const p1 = new Float32Array(ed.doc.frames).fill(0.11);
    const w1 = paint.previewWork(s, [p1]);
    s.work = w1;
    const rev1 = paint.previewRevision();
    assert.ok(rev1 >= 1);

    const p2 = new Float32Array(ed.doc.frames).fill(0.22);
    const w2 = paint.previewWork(s, [p2]);
    s.work = w2;
    const rev2 = paint.previewRevision();
    assert.ok(rev2 > rev1, 'second write must advance previewRevision');
    assert.notEqual(w2[0], w1[0], 'double-buffer pool alternates slots');

    // Third stroke reuses pool slot 0 (EXACT same Float32Array reference as w1[0]!)
    const p3 = new Float32Array(ed.doc.frames).fill(0.33);
    const w3 = paint.previewWork(s, [p3]);
    s.work = w3;
    const rev3 = paint.previewRevision();
    assert.equal(w3[0], w1[0], 'third write reuses slot 0 Float32Array reference');
    assert.ok(rev3 > rev2, 'previewRevision MUST advance even when Float32Array reference is reused');
    assert.ok(Math.abs(w3[0][0] - 0.33) < 1e-6, 'reused buffer holds latest samples');
  } finally {
    paint.dispose();
  }
});

test('needsRender & ensureRendered flush debounced timers and resolve only when audio matches visual version', async () => {
  const { sandbox, paint, ed, baseAsset } = createHarness();
  try {
    const s = {
      id: 2,
      doc: ed.doc,
      baseAsset,
      sr: ed.doc.sampleRate,
      a: 0,
      b: ed.doc.frames,
      C: 1,
      fields: { gain: [new Float32Array(512).fill(1)], dy: [new Float32Array(512)], dx: [new Float32Array(512)] },
      version: 4,
      renderedVersion: 2,
      rendered: false,
      renderCache: new Map(),
      work: null,
      asset: null,
    };
    paint.session = s;
    paint.undoStack = [{ id: 1, cols: [0], before: new Map(), after: new Map(), c0: 0, c1: 0, bytes: 1024 }];

    // Pending debounce timers simulate an in-flight FX/render debounce
    paint.fxTimer = sandbox.setTimeout(() => {}, 10000);
    paint.renderTimer = sandbox.setTimeout(() => {}, 10000);

    assert.equal(paint.needsRender(), true);
    assert.equal(sandbox.__XenSpectralPaint.needsRender(baseAsset), true);

    let renderCalls = 0;
    paint.renderNow = async () => {
      renderCalls++;
      // Simulate async worker completion
      await new Promise(r => setTimeout(r, 5));
      const out = [new Float32Array(ed.doc.frames).fill(0.5)];
      s.preview = out;
      s.work = paint.previewWork(s, out);
      s.asset = { ...baseAsset, id: 'asset-preview-v' + s.version, __specStateKey: 'v' + s.version };
      s.rendered = true;
      s.renderedVersion = s.version;
      return true;
    };

    const ok = await sandbox.__XenSpectralPaint.ensureRendered(baseAsset);
    assert.equal(ok, true);
    assert.equal(renderCalls, 1);
    assert.equal(paint.fxTimer, 0, 'ensureRendered must clear pending fxTimer');
    assert.equal(paint.renderTimer, 0, 'ensureRendered must clear pending renderTimer');
    assert.equal(s.renderedVersion, s.version, 'renderedVersion must catch up to visual version (including flushed fxTimer bump)');
    assert.equal(paint.needsRender(), false);
    assert.equal(sandbox.__XenSpectralPaint.needsRender(baseAsset), false);
  } finally {
    paint.dispose();
  }
});

test('notifyAudioChanged updates live playback and dispatches spectral-preview-updated on toggleBypass and clear', () => {
  const { paint, ed, baseAsset, dispatched, getRefreshPlayCount } = createHarness();
  try {
    const R = 512;
    const gain = new Float32Array(R).fill(1);
    gain[10] = 1.8;
    const s = {
      id: 3,
      doc: ed.doc,
      baseAsset,
      sr: ed.doc.sampleRate,
      a: 0,
      b: ed.doc.frames,
      C: 1,
      lay: { first: 0, frames: 1 },
      vis: [null],
      fields: { gain: [gain], dy: [new Float32Array(R)], dx: [new Float32Array(R)] },
      version: 2,
      renderedVersion: 2,
      rendered: true,
      preview: [new Float32Array(ed.doc.frames).fill(0.4)],
      work: [new Float32Array(ed.doc.frames).fill(0.4)],
      asset: { ...baseAsset, id: 'asset-preview', __specStateKey: 'v2' },
    };
    paint.session = s;
    paint.undoStack = [{ id: 1, cols: [0], before: new Map(), after: new Map(), c0: 0, c1: 0, bytes: 4096 }];

    // 1) A/B bypass ON -> hot-swaps playback to baseAsset
    paint.toggleBypass(true);
    assert.equal(getRefreshPlayCount(), 1);
    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].type, 'xensonar:spectral-preview-updated');
    assert.equal(dispatched[0].detail.baseAsset, baseAsset);
    assert.equal(dispatched[0].detail.asset, baseAsset);

    // 2) A/B bypass OFF -> hot-swaps playback back to preview asset
    paint.toggleBypass(false);
    assert.equal(getRefreshPlayCount(), 2);
    assert.equal(dispatched.length, 2);
    assert.equal(dispatched[1].detail.asset, s.asset);

    // 3) Clear -> hot-swaps playback back to baseAsset
    paint.clear();
    assert.equal(getRefreshPlayCount(), 3);
    assert.equal(dispatched.length, 3);
    assert.equal(dispatched[2].detail.asset, baseAsset);
  } finally {
    paint.dispose();
  }
});

test('endStroke bounds undoStack memory past 96 MB while keeping >= 6 undoable strokes and flags suggestApply at >= 25 strokes', () => {
  const { paint, ed, baseAsset, core } = createHarness();
  try {
    const R = core.ROWS;
    const M = 10;
    const s = {
      id: 4,
      doc: ed.doc,
      baseAsset,
      sr: ed.doc.sampleRate,
      a: 0,
      b: ed.doc.frames,
      C: 1,
      lay: { first: 0, frames: M },
      vis: [null],
      fields: {
        gain: [new Float32Array(M * R).fill(1)],
        dy: [new Float32Array(M * R)],
        dx: [new Float32Array(M * R)],
      },
      version: 0,
      renderedVersion: 0,
      rendered: false,
    };
    paint.session = s;
    paint.scheduleRender = () => {};
    paint.flushVis = () => {};
    paint.bar = paint.buildParams();

    // Pre-populate 8 large snapshots (~16 MB each = 128 MB > 96 MB MAX_UNDO_BYTES)
    for (let i = 0; i < 8; i++) {
      paint.undoStack.push({ id: i + 1, cols: [0], before: new Map(), after: new Map(), c0: 0, c1: 0, bytes: 16 * 1024 * 1024 });
    }
    const baseMap = new Map([[0, { gain: [new Float32Array(R).fill(1)], dy: [new Float32Array(R)], dx: [new Float32Array(R)] }]]);
    paint.stroke = { id: 9, tool: 'brush', chans: [0], base: baseMap, weight: new Map(), box: { c0: 0, c1: 0, r0: 0, r1: 5 }, alt: false, shift: false };
    paint.endStroke();

    assert.equal(paint.undoStack.length, 6, 'undoStack should prune oldest entries down to <= 96 MB while keeping at least 6 strokes');
    assert.ok(paint.undoBytes() <= 96 * 1024 * 1024, 'undoBytes should respect MAX_UNDO_BYTES cap');

    // Simulate 25 open strokes with finished render -> sync() sets data-suggest-apply="true"
    paint.undoStack = Array.from({ length: 25 }, (_, idx) => ({
      id: idx + 1, cols: [0], before: new Map(), after: new Map(), c0: 0, c1: 0, bytes: 4096,
    }));
    paint.noticeUntil = 0;
    s.rendered = true;
    s.renderedVersion = s.version;
    s.work = [ed.doc.channels[0]];
    s.asset = baseAsset;
    paint.sync();
    assert.equal(paint.bar.dataset.suggestApply, 'true', 'bar should suggest Apply Spectral at 25 open strokes');
    assert.match(paint.info.textContent, /Apply Spectral recommended/i);
  } finally {
    paint.dispose();
  }
});

test('audio-visual sync contracts are wired across WaveEditor, Forge Loop player, and Lab controls', () => {
  const waveUiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  const forgeUiSrc =
    fs.readFileSync(path.join(__dirname, '..', 'src', 'forge', 'editor', '07_composition_and_preview_ui.js'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(__dirname, '..', 'src', 'forge', 'editor', '07b_preview_controls_and_panels.js'), 'utf8');
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();

  // 1) WaveEditor caches AudioBuffer by previewRev, awaits ensureRendered on Play and Preview FX, and supports live hot-swap
  assert.match(waveUiSrc, /bc\.previewRev\s*===\s*previewRev/, 'WaveEditor preview cache must verify previewRev');
  assert.match(waveUiSrc, /this\.paint\?\.needsRender\?\.\(\)/, 'WaveEditor preview must check paint.needsRender()');
  assert.match(waveUiSrc, /await this\.paint\.ensureRendered\(\)/, 'WaveEditor preview & render must await paint.ensureRendered()');
  assert.match(waveUiSrc, /refreshPlayingSpectralPreview\(\)/, 'WaveEditor must expose refreshPlayingSpectralPreview()');
  assert.match(waveUiSrc, /this\.paint\?\.previewChannels\?\.\(\)\)\s*\|\|\s*doc\.channels/, 'Offline Preview FX must process active spectral preview channels');

  // 2) Forge Loop player checks __specStateKey and listens for live spectral preview updates
  assert.match(forgeUiSrc, /const\s+sk\s*=\s*t\?\.__specStateKey\s*\|\|\s*['"]['"]/, '__xenRawLoopBuffer must read __specStateKey');
  assert.match(forgeUiSrc, /hit\.stateKey\s*===\s*sk/, '__xenRawLoopBuffer must key by stateKey');
  assert.match(forgeUiSrc, /class SeamlessLoopPlayer extends I6e[\s\S]*?\n  refreshLoopAssetLive\(/, 'Forge loop controller must implement refreshLoopAssetLive');
  assert.match(forgeUiSrc, /xensonar:spectral-preview-updated/, 'Forge loop controller must subscribe to spectral-preview-updated');

  // 3) Lab room playLoop / playOnceFrom / toggleLoop await __XenSpectralPaint.ensureRendered
  assert.match(labSrc, /__XenSpectralPaint\?\.needsRender\?\.\(s\.sourceAsset\)/, 'Lab playback controls must check spectral needsRender');
  assert.match(labSrc, /__XenSpectralPaint\.ensureRendered\(s\.sourceAsset\)/, 'Lab playback controls must await spectral ensureRendered');
});
