'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const STATE_SRC = fs.readFileSync(path.join(ROOT, 'src/app/forge/05_forge_state_and_analysis.js'), 'utf8');
const PREVIEW_SRC = fs.readFileSync(path.join(ROOT, 'src/app/forge/07_preview_cache_and_controls.js'), 'utf8');
const LAB_SRC = require('./helpers/load_section.cjs').readLabRoom();

function extractSlice(src, startMarker, endMarker) {
  const flex = (s) => new RegExp(
    s.trim()
     .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
     .replace(/\\([(){}[\]])/g, '\\s*\\$1\\s*')
     .replace(/([=,:;])/g, '\\s*$1\\s*')
     .replace(/\s+/g, '\\s*')
  );
  const sm = src.match(flex(startMarker));
  assert.ok(sm, `start marker not found: ${startMarker}`);
  const em = src.slice(sm.index).match(flex(endMarker));
  assert.ok(em, `end marker not found: ${endMarker}`);
  return src.slice(sm.index, sm.index + em.index);
}

class FakeGrid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Float32Array(width * height);
    this.grainData = new Float32Array(width * height);
    this.getColumnCalls = 0;
  }
  set(x, y, v) {
    this.data[y * this.width + x] = v;
  }
  setGrain(x, y, v) {
    this.grainData[y * this.width + x] = v;
  }
  getColumn(x) {
    this.getColumnCalls += 1;
    const out = new Float32Array(this.height);
    for (let y = 0; y < this.height; y += 1) out[y] = this.data[y * this.width + x];
    return out;
  }
}

class FakeAudioBuffer {
  constructor({ numberOfChannels = 1, length = 16, sampleRate = 44100 }) {
    this.numberOfChannels = numberOfChannels;
    this.length = length;
    this.sampleRate = sampleRate;
    this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(c) { return this._ch[c]; }
  copyToChannel(src, c) { this._ch[c].set(src); }
}

function loadHashAndPlanEnv() {
  const snippet = extractSlice(
    STATE_SRC,
    'BO = (e, t) =>',
    'const xB = "spectral-forge-donor-preview'
  );
  const ctx = {
    ...require('./helpers/shared_numeric.cjs'),
    ph: FakeGrid,
    AudioBuffer: FakeAudioBuffer,
    Uint32Array,
    Float32Array,
    Math,
    Number,
    Map,
    Set,
  };
  vm.createContext(ctx);
  vm.runInContext(`const ${snippet}`, ctx);
  let rhCalls = 0;
  const origRh = ctx.rh;
  ctx.rh = function instrumentedRh(grid) {
    rhCalls += 1;
    return origRh(grid);
  };
  return {
    ctx,
    getRhCalls: () => rhCalls,
    resetRhCalls: () => { rhCalls = 0; },
    origRh,
  };
}

function referencePlan(previousSnapshot, grid, opts = {}) {
  const { width: t, height: n } = grid;
  const hashes = new Uint32Array(Math.max(0, t));
  const a = new Uint32Array(grid.data.buffer, grid.data.byteOffset, Math.floor(grid.data.byteLength / 4));
  const o = new Uint32Array(grid.grainData.buffer, grid.grainData.byteOffset, Math.floor(grid.grainData.byteLength / 4));
  for (let i = 0; i < t; i += 1) {
    let s = (2166136261 ^ i ^ (n << 12)) >>> 0;
    for (let l = 0; l < n; l += 1) {
      const c = l * t + i;
      s = Math.imul((s ^ (a[c] ?? 0)) >>> 0, 16777619) >>> 0;
      s = Math.imul((s ^ (o[c] ?? 0)) >>> 0, 16777619) >>> 0;
    }
    hashes[i] = s >>> 0;
  }
  const snap = { width: t, height: n, hashes };
  let changedColumns = 0, x0 = null, x1 = null;
  if (!previousSnapshot || previousSnapshot.width !== t || previousSnapshot.height !== n) {
    changedColumns = Math.max(1, t);
    x0 = t > 0 ? 0 : null;
    x1 = t > 0 ? t - 1 : null;
  } else {
    for (let i = 0; i < t; i += 1) {
      if (previousSnapshot.hashes[i] !== hashes[i]) {
        if (x0 === null) x0 = i;
        x1 = i;
        changedColumns += 1;
      }
    }
  }
  const dur = Math.max(0.001, Number.isFinite(opts.durationSec) ? opts.durationSec : 0.001);
  if (changedColumns === 0 || x0 === null || x1 === null) {
    return {
      plan: { mode: 'unchanged', dirtyX0: null, dirtyX1: null, renderX0: 0, renderX1: t - 1, renderFraction: 0, durationSec: dur, segmentDurationSec: 0 },
      snapshot: snap,
    };
  }
  const guardSec = Math.max(0, Number.isFinite(opts.guardSec) ? opts.guardSec : 0.24);
  const pad = Math.max(2, Math.ceil((guardSec / dur) * t));
  const rx0 = Math.max(0, x0 - pad);
  const rx1 = Math.min(t - 1, x1 + pad);
  const frac = (rx1 - rx0 + 1) / t;
  const maxFrac = Math.max(0.05, Math.min(1, opts.maxRenderFraction ?? 0.58));
  const mode = changedColumns / t >= maxFrac || frac >= maxFrac ? 'full' : 'partial';
  return {
    plan: {
      mode,
      dirtyX0: x0,
      dirtyX1: x1,
      renderX0: mode === 'full' ? 0 : rx0,
      renderX1: mode === 'full' ? t - 1 : rx1,
      renderFraction: mode === 'full' ? 1 : frac,
      durationSec: dur,
      segmentDurationSec: dur * (mode === 'full' ? 1 : frac),
    },
    snapshot: snap,
  };
}

function testPRSingleHashAndParity() {
  const { ctx, getRhCalls, resetRhCalls } = loadHashAndPlanEnv();
  const W = 2048, H = 512;
  const grid = new FakeGrid(W, H);
  grid.set(500, 120, 0.75);

  const checkCase = (label, prevSnap, opts) => {
    resetRhCalls();
    const res = ctx.PR({
      spectralData: grid,
      previousSnapshot: prevSnap,
      durationSec: opts.durationSec ?? 10,
      guardSec: opts.guardSec ?? 0.24,
      maxRenderFraction: opts.maxRenderFraction ?? 0.58,
    });
    assert.equal(getRhCalls(), 1, `${label}: PR must hash spectralData exactly once`);
    const ref = referencePlan(prevSnap, grid, opts);
    assert.deepEqual(JSON.parse(JSON.stringify(res.plan)), ref.plan, `${label}: plan parity`);
    assert.deepEqual(Array.from(res.snapshot.hashes), Array.from(ref.snapshot.hashes), `${label}: snapshot hash parity`);
    if (res.plan.mode === 'partial') {
      const expectedW = res.plan.renderX1 - res.plan.renderX0 + 1;
      assert.equal(res.cropped.width, expectedW, `${label}: cropped width`);
      assert.equal(res.cropped.height, H, `${label}: cropped height`);
      const sampleCol = res.plan.dirtyX0 - res.plan.renderX0;
      for (let y = 0; y < H; y += 64) {
        assert.equal(res.cropped.data[y * expectedW + sampleCol], grid.data[y * W + res.plan.dirtyX0]);
        assert.equal(res.cropped.grainData[y * expectedW + sampleCol], grid.grainData[y * W + res.plan.dirtyX0]);
      }
    } else {
      assert.equal(res.cropped, null, `${label}: cropped must be null when not partial`);
    }
    return res;
  };

  // 1. No predecessor
  const base = checkCase('no-predecessor', null, { durationSec: 10 });
  assert.equal(base.plan.mode, 'full');

  // 2. Dimension mismatch
  const mismatch = checkCase('dimension-mismatch', { width: 1024, height: H, hashes: new Uint32Array(1024) }, { durationSec: 10 });
  assert.equal(mismatch.plan.mode, 'full');

  // 3. Unchanged
  const unchanged = checkCase('unchanged', base.snapshot, { durationSec: 10 });
  assert.equal(unchanged.plan.mode, 'unchanged');

  // 4. Grain-only change
  grid.setGrain(1000, 200, 0.42);
  const grainOnly = checkCase('grain-only', base.snapshot, { durationSec: 10 });
  assert.equal(grainOnly.plan.mode, 'partial');
  assert.equal(grainOnly.plan.dirtyX0, 1000);
  assert.equal(grainOnly.plan.dirtyX1, 1000);

  // 5. First column (x = 0)
  grid.set(0, 10, 0.9);
  const firstCol = checkCase('first-col', grainOnly.snapshot, { durationSec: 10 });
  assert.equal(firstCol.plan.mode, 'partial');
  assert.equal(firstCol.plan.dirtyX0, 0);
  assert.equal(firstCol.plan.renderX0, 0);

  // 6. Last column (x = W - 1)
  grid.set(W - 1, 500, 0.6);
  const lastCol = checkCase('last-col', firstCol.snapshot, { durationSec: 10 });
  assert.equal(lastCol.plan.mode, 'partial');
  assert.equal(lastCol.plan.dirtyX1, W - 1);
  assert.equal(lastCol.plan.renderX1, W - 1);

  // 7. Wide stroke exceeding maxRenderFraction -> full
  for (let x = 100; x <= 1600; x += 2) grid.set(x, 64, 0.5);
  const wide = checkCase('wide-stroke', lastCol.snapshot, { durationSec: 10, maxRenderFraction: 0.58 });
  assert.equal(wide.plan.mode, 'full');

  // 8. Undo / Redo roundtrip
  const beforeUndo = wide.snapshot;
  grid.set(1000, 200, 0.88);
  const afterEdit = checkCase('edit-before-undo', beforeUndo, { durationSec: 10 });
  assert.equal(afterEdit.plan.mode, 'partial');
  grid.set(1000, 200, 0);
  const afterUndo = checkCase('after-undo', afterEdit.snapshot, { durationSec: 10 });
  assert.equal(afterUndo.plan.mode, 'partial');
  assert.equal(afterUndo.plan.dirtyX0, 1000);
  const unchangedVsBefore = checkCase('undo-matches-before', beforeUndo, { durationSec: 10 });
  assert.equal(unchangedVsBefore.plan.mode, 'unchanged');

  // 9. Direct sNe without currentSnapshot still works
  resetRhCalls();
  const directPlan = ctx.sNe({ previous: afterEdit.snapshot, current: grid, durationSec: 10 });
  assert.equal(getRhCalls(), 1, 'direct sNe without currentSnapshot hashes once');
  assert.equal(directPlan.mode, 'partial');
  assert.equal(directPlan.dirtyX0, 1000);
}

async function testCacheHitReusesLineageSnapshot() {
  const hashSnippet = extractSlice(
    STATE_SRC,
    'BO=(e,t)=>',
    '/* xen-lazy:lab */'
  );
  const baseCacheSnippet = extractSlice(
    STATE_SRC,
    'async function DO(',
    '\nasync function fU('
  );
  const euSnippet = extractSlice(
    PREVIEW_SRC,
    'const kU="spectral-forge-preview-render-cache',
    '/* Preview-owned idle suspension.'
  );
  const ctx = {
    ...require('./helpers/shared_numeric.cjs'),
    ph: FakeGrid,
    AudioBuffer: FakeAudioBuffer,
    Uint32Array,
    Float32Array,
    Math,
    Number,
    Map,
    Set,
    Promise,
    __F341Workbench: { fingerprint: () => 'fp' },
  };
  vm.createContext(ctx);
  vm.runInContext(`const ${hashSnippet}\n${baseCacheSnippet}\n${euSnippet}`, ctx);

  let rhCalls = 0;
  const origRh = ctx.rh;
  ctx.rh = function wrappedRh(g) {
    rhCalls += 1;
    return origRh(g);
  };

  const grid = new FakeGrid(64, 32);
  grid.set(10, 5, 0.5);
  const buf = new FakeAudioBuffer({ length: 64 });

  // First EU call: renders full, hashes once
  const r1 = await ctx.EU({
    key: 'k1',
    lineageKey: 'lin1',
    spectralData: grid,
    durationSec: 4,
    renderFull: async () => buf,
    renderWindow: async () => buf,
  });
  assert.equal(r1.cacheHit, false);
  assert.equal(rhCalls, 1, 'EU cold miss hashes once');

  // Repeated EU cache hit with same key: 0 extra rh calls
  rhCalls = 0;
  const r2 = await ctx.EU({
    key: 'k1',
    lineageKey: 'lin1',
    spectralData: grid,
    durationSec: 4,
    renderFull: async () => buf,
    renderWindow: async () => buf,
  });
  assert.equal(r2.cacheHit, true);
  assert.equal(rhCalls, 0, 'EU repeated cache hit reuses lineage snapshot without re-hashing');

  // First __F33BaseCache call: hashes once
  rhCalls = 0;
  const f1 = await ctx.__F33BaseCache({
    key: 'dk1',
    lineageKey: 'dlin1',
    spectralData: grid,
    durationSec: 4,
    renderFull: async () => buf,
  });
  assert.equal(f1.cacheHit, false);
  assert.equal(rhCalls, 1, '__F33BaseCache cold miss hashes once');

  // Repeated __F33BaseCache cache hit: 0 extra rh calls
  rhCalls = 0;
  const f2 = await ctx.__F33BaseCache({
    key: 'dk1',
    lineageKey: 'dlin1',
    spectralData: grid,
    durationSec: 4,
    renderFull: async () => buf,
  });
  assert.equal(f2.cacheHit, true);
  assert.equal(rhCalls, 0, '__F33BaseCache repeated cache hit reuses lineage snapshot without re-hashing');
}

function testViewportWidthWithoutQuerySelector() {
  const ydeSnippet = extractSlice(
    STATE_SRC,
    'let __xenForgeCanvasRef=null',
    'function JDe('
  );
  let queryCalls = 0;
  const fallbackCanvas = { width: 800 };
  const ctx = {
    ...require('./helpers/shared_numeric.cjs'),
    Object,
    Math,
    Number,
    document: {
      querySelector(sel) {
        queryCalls += 1;
        return sel === '[data-forge-carrier-canvas]' ? fallbackCanvas : null;
      },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(ydeSnippet, ctx);

  const state = {
    spectralData: { width: 2048 },
    viewPort: { offsetX: 0, offsetY: 0, zoomX: 1, zoomY: 1, autoFitX: true, spanX: 1, startX: 0 },
  };

  // Mounted canvas ref -> 0 querySelector calls
  const mountedCanvas = { width: 1024 };
  ctx.__xenSetForgeCanvasViewport(mountedCanvas, 1024);
  const res1 = ctx.YDe(state, { zoomX: 2, offsetX: 256 });
  assert.equal(queryCalls, 0, 'YDe must not call document.querySelector when canvas ref is registered');
  assert.equal(res1.viewPort.spanX, 1024 / (2 * 2048));
  assert.equal(res1.viewPort.startX, 256 / 2048);
  assert.equal(res1.viewPort.autoFitX, false);

  // Resize canvas dynamically -> picks up updated canvas.width without querySelector
  mountedCanvas.width = 512;
  const res2 = ctx.YDe(state, { zoomX: 2, offsetX: 0 });
  assert.equal(queryCalls, 0);
  assert.equal(res2.viewPort.spanX, 512 / (2 * 2048));

  // Explicit canvasWidth override does not leak into viewPort
  const res3 = ctx.YDe(state, { zoomX: 2, offsetX: 0, canvasWidth: 1536 });
  assert.equal(queryCalls, 0);
  assert.equal(res3.viewPort.spanX, 1536 / (2 * 2048));
  assert.equal(Object.hasOwn(res3.viewPort, 'canvasWidth'), false);

  // Unmount clears ref -> fallback works
  ctx.__xenClearForgeCanvasViewport(mountedCanvas);
  const res4 = ctx.YDe(state, { zoomX: 2, offsetX: 0 });
  assert.equal(queryCalls, 1, 'fallback querySelector used only when unmounted');
  assert.equal(res4.viewPort.spanX, 800 / (2 * 2048));
}

function testDrawGaiaBackgroundCache() {
  const gaiaSnippet = extractSlice(
    LAB_SRC,
    'const __gaiaBgCache=new WeakMap();',
    'function drawHildegard('
  );
  const ctx = { WeakMap, Map, Math, Uint8ClampedArray };
  vm.createContext(ctx);
  vm.runInContext(gaiaSnippet, ctx);

  const grid = new FakeGrid(256, 128);
  grid.set(100, 60, 0.8);
  const canvas = { id: 'gaia-canvas' };
  let createImageDataCalls = 0;
  let putImageDataCalls = 0;
  let strokeCalls = 0;
  const fake2d = {
    canvas,
    createImageData(W, H) {
      createImageDataCalls += 1;
      return { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
    },
    putImageData() { putImageDataCalls += 1; },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    stroke() { strokeCalls += 1; },
    fill() {},
    fillText() {},
  };

  const baseParams = { reachPitch: 4, reachTime: 0.12, lift: 0.2, lobes: 2, width: 0.5 };
  const fig = {
    grid,
    version: 1,
    durationSec: 4,
    events: [{ startSec: 1, endSec: 2, pitch: [440, 440], gain: [0.8, 0.8] }],
  };

  ctx.drawGaia(fake2d, 320, 120, '#34d399', baseParams, fig);
  assert.equal(createImageDataCalls, 1);
  assert.equal(putImageDataCalls, 1);
  assert.equal(strokeCalls, 2);
  const colsAfterFirst = grid.getColumnCalls;
  assert.ok(colsAfterFirst > 0);

  // Changing orbit-only params (lobes, width) must reuse cached background ImageData
  ctx.drawGaia(fake2d, 320, 120, '#34d399', { ...baseParams, lobes: 5, width: 0.9 }, fig);
  assert.equal(createImageDataCalls, 1, 'orbit-only slider change must reuse background ImageData');
  assert.equal(grid.getColumnCalls, colsAfterFirst, 'orbit-only slider change must not rescan grid columns');
  assert.equal(putImageDataCalls, 2, 'cached background must still be blitted');
  assert.equal(strokeCalls, 4, 'orbit curves must still be redrawn');

  // Changing version invalidates background cache
  ctx.drawGaia(fake2d, 320, 120, '#34d399', { ...baseParams, lobes: 5, width: 0.9 }, { ...fig, version: 2 });
  assert.equal(createImageDataCalls, 2, 'renderVersion bump must rebuild background');
  assert.ok(grid.getColumnCalls > colsAfterFirst);

  // Changing reachPitch invalidates background cache
  ctx.drawGaia(fake2d, 320, 120, '#34d399', { ...baseParams, reachPitch: 8 }, { ...fig, version: 2 });
  assert.equal(createImageDataCalls, 3, 'reachPitch change must rebuild background');
}

async function testForgeVoicesRunAbortSignalVsPolling() {
  const runtimeSnippet = extractSlice(
    LAB_SRC,
    'const __ForgeVoicesRuntime=(()=>{',
    '/* Forge Voices · Synth Lab panels'
  );
  let setIntervalCalls = 0;
  let clearIntervalCalls = 0;
  let lastWorker = null;
  class FakeWorker {
    constructor() {
      this.terminated = false;
      this.posted = [];
      lastWorker = this;
    }
    postMessage(msg) { this.posted.push(msg); }
    terminate() { this.terminated = true; }
  }
  const activeIntervals = new Map();
  let nextTimerId = 1;
  let runtime = null;
  const ctx = {
    Worker: FakeWorker,
    Blob: class FakeBlob { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: () => 'blob:fake-worker' },
    DOMException,
    AbortController,
    Error,
    Promise,
    Float32Array,
    Array,
    Math,
    createForgeVoicesDSP: () => ({ render: async () => ({ left: new Float32Array(4), right: new Float32Array(4), sampleRate: 44100 }) }),
    __ForgeVoices: { register(api) { runtime = api; } },
    setInterval(fn, ms) {
      setIntervalCalls += 1;
      const id = nextTimerId++;
      activeIntervals.set(id, { fn, ms });
      return id;
    },
    clearInterval(id) {
      if (activeIntervals.delete(id)) clearIntervalCalls += 1;
    },
  };
  vm.createContext(ctx);
  vm.runInContext(runtimeSnippet, ctx);
  assert.ok(runtime && typeof runtime.run === 'function', 'runtime registered');

  // 1. With AbortSignal: 0 setInterval calls, immediate termination on abort, listener removed
  const ac = new AbortController();
  let addedAbort = 0, removedAbort = 0;
  const origAdd = ac.signal.addEventListener.bind(ac.signal);
  const origRemove = ac.signal.removeEventListener.bind(ac.signal);
  ac.signal.addEventListener = (...args) => { if (args[0] === 'abort') addedAbort += 1; return origAdd(...args); };
  ac.signal.removeEventListener = (...args) => { if (args[0] === 'abort') removedAbort += 1; return origRemove(...args); };

  const p1 = runtime.run({ engine: 'gaia' }, { signal: ac.signal });
  assert.equal(setIntervalCalls, 0, 'AbortSignal path must not start 20ms setInterval');
  assert.equal(addedAbort, 1);
  assert.equal(lastWorker.terminated, false);
  ac.abort();
  await assert.rejects(p1, err => err && err.name === 'AbortError');
  assert.equal(lastWorker.terminated, true, 'abort must terminate worker immediately');
  assert.equal(removedAbort, 1, 'abort listener must be cleaned up');

  // 2. With AbortSignal normal completion: listener removed
  const ac2 = new AbortController();
  let removedAbort2 = 0;
  const origRemove2 = ac2.signal.removeEventListener.bind(ac2.signal);
  ac2.signal.removeEventListener = (...args) => { if (args[0] === 'abort') removedAbort2 += 1; return origRemove2(...args); };
  const p2 = runtime.run({ engine: 'gaia' }, { signal: ac2.signal });
  assert.equal(setIntervalCalls, 0);
  lastWorker.onmessage({ data: { result: { ok: true } } });
  const r2 = await p2;
  assert.deepEqual(r2, { ok: true });
  assert.equal(removedAbort2, 1, 'abort listener must be removed on resolve');

  // 3. Without AbortSignal: polling fallback works and cleans up interval
  let cancelled = false;
  const p3 = runtime.run({ engine: 'gaia' }, {
    check: () => { if (cancelled) throw new DOMException('cancelled', 'AbortError'); },
  });
  assert.equal(setIntervalCalls, 1, 'fallback without signal starts polling interval');
  assert.equal(activeIntervals.size, 1);
  cancelled = true;
  for (const entry of activeIntervals.values()) entry.fn();
  await assert.rejects(p3, err => err && err.name === 'AbortError');
  assert.equal(activeIntervals.size, 0, 'fallback interval cleared on abort');
  assert.equal(clearIntervalCalls, 1);
  assert.equal(lastWorker.terminated, true);
}

(async () => {
  testPRSingleHashAndParity();
  await testCacheHitReusesLineageSnapshot();
  testViewportWidthWithoutQuerySelector();
  testDrawGaiaBackgroundCache();
  await testForgeVoicesRunAbortSignalVsPolling();
  console.log('forge_snapshot_plan.test.cjs: PASS');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
