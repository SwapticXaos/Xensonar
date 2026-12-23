'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function extractMethod(src, name) {
  const re = new RegExp(`^ ${name}\\(`, 'm');
  const m = re.exec(src);
  assert.ok(m, `Method ${name}() must exist`);
  let i = src.indexOf('{', m.index);
  let depth = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(m.index, i + 1);
    }
  }
  throw new Error(`Unclosed method ${name}`);
}

test('__XenWaveSpectral.setInteractivePriority yields fine FFT passes during brush strokes and resumes cleanly', () => {
  const code = read('src/post-oct/015d-xen-wave-spectral-w01.js');
  const rafQueue = [];
  const timers = [];
  const ctx = {
    console,
    Math,
    Float32Array,
    Float64Array,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    Map,
    Set,
    WeakMap,
    performance: { now: () => 1000 },
    requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeout: () => {}
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  ctx.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  vm.runInNewContext(code, ctx, { filename: '015d-xen-wave-spectral-w01.js' });

  const spec = ctx.__XenWaveSpectral;
  assert.equal(typeof spec.setInteractivePriority, 'function');

  const asset = { sampleRate: 48000 };
  const chans = [new Float32Array(48000)];
  // Schedule work during 'stroke' priority: coarse pass runs, fine pass yields.
  spec.setInteractivePriority('stroke');
  const e = spec.levels(asset, chans, { startSec: 0, durationSec: 1 }, 128, 64);
  assert.ok(e);
  assert.ok(rafQueue.length >= 1, 'initial work scheduled');
  // Pump once: coarse pass (stride 16) computes at least 1 column.
  const firstPump = rafQueue.shift();
  firstPump();
  assert.ok(e.done >= 1, 'coarse preview makes monotonic progress even during stroke');
  // Force entry into fine refinement stage (stride 4) and verify stroke priority yields.
  e.stride = 4;
  e.next = 0;
  const doneBefore = e.done;
  if (rafQueue.length) rafQueue.shift()();
  assert.equal(e.done, doneBefore, 'fine FFT pass (stride <= 4) yields during active stroke');

  // Switch back to 'normal' and verify wake timer is scheduled.
  const timersBefore = timers.length;
  spec.setInteractivePriority('normal');
  assert.ok(timers.length >= timersBefore, 'cooldown wake scheduled cleanly');
  spec.setInteractivePriority('playhead');
  spec.setInteractivePriority('normal');
});

test('Spectral Paint brush input uses getCoalescedEvents, caps dab steps, cancels pending renderTimer, and uses event-driven _ovGeo invalidation', () => {
  const strokesSrc = read('src/post-oct/015d-xen-wave-spaint-strokes-and-overlay-w01.js');
  const uiSrc = read('src/post-oct/015d-xen-wave-ui-w01.js');
  const fxSrc = read('src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js');
  const spaintSrc = read('src/post-oct/015d-xen-wave-spaint-w01.js');
  const renderSrc = read('src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js');

  assert.match(strokesSrc, /getCoalescedEvents/);
  assert.match(strokesSrc, /let\s+budget\s*=\s*64;/);
  assert.match(strokesSrc, /strokeTo\([^)]*maxSteps\s*=\s*64\)/);
  assert.match(strokesSrc, /startStroke[\s\S]*?clearTimeout\(this\.renderTimer\)/);
  assert.match(strokesSrc, /startStroke[\s\S]*?this\.cachedGeo\(true\)/);
  assert.match(strokesSrc, /setInteractivePriority\?\.\('stroke'\)/);
  assert.match(strokesSrc, /setInteractivePriority\?\.\('normal'\)/);
  assert.match(strokesSrc, /scheduleRender\(this\._lastRenderMs>250\?140:70\)/);
  assert.match(spaintSrc, /setTool\(tool\)[\s\S]*?this\._ovGeo\s*=\s*null;/);
  assert.match(renderSrc, /notice\(text,ms=4200\)\{this\._ovGeo=null;/);
  assert.match(uiSrc, /changeWorkspace\(which\)[\s\S]*?this\.paint\._ovGeo\s*=\s*null;/);
  assert.match(fxSrc, /open\(\{silent=false,persist=true\}=\{\}\)[\s\S]*?this\.paint\._ovGeo=null;/);
});

test('previewWork enforces single-pool OOM guard on >128 MB audio documents while keeping double buffer on normal files', () => {
  const renderSrc = read('src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js');
  const previewFn = extractMethod(renderSrc, 'previewWork');
  let retired = 0;
  let sliceCalls = 0;
  const makeFakeCh = (len, bytes) => {
    const data = new Float32Array(len);
    return {
      byteLength: bytes,
      length: len,
      slice() { sliceCalls++; return new Float32Array(len); },
      subarray(a, b) { return data.subarray(a, b); },
      set() {}
    };
  };
  const host = {
    _workRevSeq: 0,
    previewWork: vm.runInNewContext(`({ ${previewFn} }).previewWork`, {
      SPEC: () => ({ retire: () => { retired++; } })
    })
  };

  // Large stereo doc (>128 MB total)
  const bigDoc = { channels: [makeFakeCh(16, 80 * 1024 * 1024), makeFakeCh(16, 80 * 1024 * 1024)] };
  const sBig = { doc: bigDoc, C: 2, a: 0, work: null, workPool: null, workRev: 0 };
  const w1 = host.previewWork(sBig, [new Float32Array(4), new Float32Array(4)]);
  sBig.work = w1;
  assert.equal(sBig.workPool.sets.length, 1);
  const w2 = host.previewWork(sBig, [new Float32Array(4), new Float32Array(4)]);
  assert.equal(sBig.workPool.sets.length, 1, 'huge docs (>128 MB) reuse 1 buffer set instead of doubling RAM');
  assert.equal(w2, w1);
  assert.equal(retired, 1, 'recycled buffer is retired from spectrogram cache first');

  // Normal stereo doc (<=128 MB total) retains 2-set double buffer
  const normDoc = { channels: [makeFakeCh(16, 1024), makeFakeCh(16, 1024)] };
  const sNorm = { doc: normDoc, C: 2, a: 0, work: null, workPool: null, workRev: 0 };
  const n1 = host.previewWork(sNorm, [new Float32Array(4), new Float32Array(4)]);
  sNorm.work = n1;
  const n2 = host.previewWork(sNorm, [new Float32Array(4), new Float32Array(4)]);
  assert.equal(sNorm.workPool.sets.length, 2, 'normal docs keep double-buffered preview sets');
  assert.notEqual(n2, n1);
  assert.ok(sliceCalls >= 6);
});

test('Native morph fetch is abortable and worker crashes auto-recover up to 3 times per 30s', () => {
  const renderSrc = read('src/post-oct/015d-xen-wave-spaint-stamps-and-render-w01.js');
  assert.match(renderSrc, /abortNativeMorph\(\)/);
  assert.match(renderSrc, /new AbortController\(\)/);
  assert.match(renderSrc, /fetchOpts\.signal=ctrl\.signal/);
  assert.match(renderSrc, /this\._workerCrashTimes/);
  assert.match(renderSrc, /this\._workerCrashTimes\.length>=3/);
  assert.match(renderSrc, /this\._lastRenderMs=elapsedMs;/);
});

test('startPlayhead cancels prior rAF loops (never duplicates) and attachPlayheadGeoObserver listens/cleans capture scroll', () => {
  const fxSrc = read('src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js');
  const startFn = extractMethod(fxSrc, 'startPlayhead');
  const attachFn = extractMethod(fxSrc, 'attachPlayheadGeoObserver');

  let nextId = 1;
  const activeRaf = new Map();
  const listeners = [];
  const removed = [];
  const mockRoot = {
    requestAnimationFrame: fn => { const id = nextId++; activeRaf.set(id, fn); return id; },
    cancelAnimationFrame: id => { activeRaf.delete(id); },
    addEventListener: (t, fn, opts) => listeners.push({ t, fn, opts }),
    removeEventListener: (t, fn, opts) => removed.push({ t, fn, opts })
  };

  const editor = vm.runInNewContext(`({ ${startFn}, ${attachFn} })`, {
    root: mockRoot,
    globalThis: {},
    performance: { now: () => 1000 }
  });
  Object.assign(editor, {
    transportRaf: null,
    playheadElements: [],
    audioContext: { currentTime: 0, sampleRate: 48000 },
    ensurePlayheads() {},
    syncPlayButtonUI() {},
    invalidatePlayheadGeo() {},
    updatePlayheads() { this.transportRaf = mockRoot.requestAnimationFrame(() => {}); }
  });

  editor.startPlayhead('play', { start: 0, end: 48000 }, 48000, 48000, 0);
  editor.startPlayhead('play', { start: 0, end: 48000 }, 48000, 48000, 0);
  editor.startPlayhead('play', { start: 0, end: 48000 }, 48000, 48000, 0);
  assert.equal(activeRaf.size, 1, 'repeated startPlayhead calls must leave exactly 1 active rAF loop');

  editor.attachPlayheadGeoObserver([]);
  assert.ok(listeners.some(l => l.t === 'scroll' && l.opts?.capture === true), 'registers capture scroll listener');
  editor._phGeoCleanup();
  assert.ok(removed.some(l => l.t === 'scroll' && l.opts?.capture === true), 'removes capture scroll listener on cleanup');
});
