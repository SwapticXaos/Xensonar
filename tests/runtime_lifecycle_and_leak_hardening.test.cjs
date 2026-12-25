'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function extractBlock(source, signature) {
  const start = source.indexOf(signature);
  assert.ok(start >= 0, `Could not locate ${signature}`);
  const paramsEnd = source.indexOf(')', start);
  const open = source.indexOf('{', paramsEnd >= 0 ? paramsEnd : start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Unbalanced block for ${signature}`);
}

test('__xenLiveRectCache uses one shared ResizeObserver and unobserves detached elements', () => {
  const src = read('src/rhythm/02b_room_shell_and_playfield_handlers.js');
  const start = src.indexOf('const __xenLiveRectCache = (() => {');
  const end = src.indexOf('function __xenGetCachedRect', start);
  assert.ok(start >= 0 && end > start, '__xenLiveRectCache block found');

  let roCreated = 0;
  let roCallback = null;
  const observed = new Set();
  const unobserved = [];

  class FakeElement {
    constructor(rect) {
      this._rect = rect;
      this.isConnected = true;
      this.rectCalls = 0;
    }
    getBoundingClientRect() {
      this.rectCalls++;
      return this._rect;
    }
  }

  class FakeResizeObserver {
    constructor(cb) {
      roCreated++;
      roCallback = cb;
    }
    observe(el) {
      observed.add(el);
    }
    unobserve(el) {
      observed.delete(el);
      unobserved.push(el);
    }
  }

  let now = 1000;
  const ctx = {
    window: { addEventListener() {} },
    Element: FakeElement,
    ResizeObserver: FakeResizeObserver,
    Dw: () => now,
  };
  vm.runInNewContext(src.slice(start, end) + '\nthis.cache = __xenLiveRectCache;', ctx);

  const elA = new FakeElement({ left: 0, top: 0, width: 100, height: 50 });
  const elB = new FakeElement({ left: 10, top: 20, width: 200, height: 80 });
  const elC = new FakeElement({ left: 5, top: 5, width: 50, height: 50 });

  ctx.cache(elA);
  ctx.cache(elA); // cached hit
  ctx.cache(elB);
  ctx.cache(elC);

  assert.equal(roCreated, 1, 'must allocate exactly ONE shared ResizeObserver across all elements');
  assert.equal(elA.rectCalls, 1, 'second call within TTL must hit cache');
  assert.equal(observed.size, 3);

  // Resize callback invalidates elA
  roCallback([{ target: elA }]);
  ctx.cache(elA);
  assert.equal(elA.rectCalls, 2, 'ResizeObserver notification invalidates cached rect');

  // Detached element must be unobserved automatically
  elB.isConnected = false;
  roCallback([{ target: elB }]);
  assert.equal(observed.has(elB), false, 'detached element must be unobserved');
  assert.deepEqual(unobserved, [elB]);
});

test('__xenAcquirePreviewAudioContext replaces closed and mismatched sample-rate contexts safely', () => {
  const src = read('src/rooms/03b_canonical_preview_audition_and_export.js');
  const fnCode = extractBlock(src, 'function __xenAcquirePreviewAudioContext(');

  const created = [];
  let failRate = null;
  class FakeAudioContext {
    constructor(opts) {
      if (opts && opts.sampleRate && opts.sampleRate === failRate) {
        throw new Error('unsupported sample rate');
      }
      this.sampleRate = opts?.sampleRate || 48000;
      this.state = 'suspended';
      this.closed = false;
      created.push(this);
    }
    close() {
      this.closed = true;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  const ctx = { AudioContext: FakeAudioContext };
  vm.runInNewContext(fnCode + '\nthis.acquire = __xenAcquirePreviewAudioContext;', ctx);

  const ref = { current: null };
  const c1 = ctx.acquire(ref, 44100);
  assert.equal(c1.sampleRate, 44100);
  assert.equal(ctx.acquire(ref, 44100), c1, 'reuses matching open context');

  // Sample rate change must close old context and create new one
  const c2 = ctx.acquire(ref, 48000);
  assert.notEqual(c2, c1);
  assert.equal(c1.closed, true, 'previous mismatched context must be closed');
  assert.equal(c2.sampleRate, 48000);

  // Closed context must be replaced instead of reused
  c2.state = 'closed';
  const c3 = ctx.acquire(ref, 48000);
  assert.notEqual(c3, c2, 'closed context must never be reused');
  assert.equal(c3.state, 'suspended');

  // Unsupported sampleRate falls back to default AudioContext()
  failRate = 96000;
  const c4 = ctx.acquire(ref, 96000);
  assert.equal(c3.closed, true);
  assert.equal(c4.sampleRate, 48000, 'fallback AudioContext() succeeds when sampleRate throws');
});

test('Canonical preview refs (eUe) close AudioContexts, stop sources, and cancel RAFs on unmount', () => {
  const src = read('src/rooms/05b_canonical_melodic_canvas_and_editor.js');
  const fnCode = extractBlock(src, 'function eUe()');

  let cleanupFn = null;
  const cancelledRafs = [];
  const ctx = {
    P: {
      useRef: (initial) => ({ current: initial }),
      useEffect: (fn) => {
        cleanupFn = fn();
      },
    },
    cancelAnimationFrame: (id) => cancelledRafs.push(id),
  };
  vm.runInNewContext(fnCode + '\nthis.refs = eUe();', ctx);
  assert.equal(typeof cleanupFn, 'function', 'eUe must register an unmount cleanup effect');

  let loopClosed = false, auditionClosed = false, srcStopped = 0, srcDisconnected = 0, paused = false;
  ctx.refs.selectionLoopPreviewAnimationRef.current = 11;
  ctx.refs.sourceAuditionAnimationRef.current = 22;
  ctx.refs.selectionLoopPreviewSourceRef.current = {
    stop: () => srcStopped++,
    disconnect: () => srcDisconnected++,
  };
  ctx.refs.sourceAuditionSourceRef.current = {
    stop: () => srcStopped++,
    disconnect: () => srcDisconnected++,
  };
  ctx.refs.selectionLoopPreviewCtxRef.current = {
    state: 'running',
    close: () => { loopClosed = true; return Promise.resolve(); },
  };
  ctx.refs.sourceAuditionCtxRef.current = {
    state: 'suspended',
    close: () => { auditionClosed = true; return Promise.resolve(); },
  };
  ctx.refs.audioPreviewRef.current = { pause: () => { paused = true; } };

  cleanupFn();

  assert.deepEqual(cancelledRafs, [11, 22]);
  assert.equal(srcStopped, 2);
  assert.equal(srcDisconnected, 2);
  assert.equal(loopClosed, true, 'selectionLoopPreviewCtxRef must be closed on unmount');
  assert.equal(auditionClosed, true, 'sourceAuditionCtxRef must be closed on unmount');
  assert.equal(paused, true, 'audioPreviewRef element must be paused on unmount');
  assert.equal(ctx.refs.selectionLoopPreviewCtxRef.current, null);
  assert.equal(ctx.refs.sourceAuditionCtxRef.current, null);
});

test('XenPolar useXensonarRecordingRuntime cleans up active MediaRecorder and blob URL on unmount', () => {
  const src = read('src/post-oct/035-xen-room-xenpolar.js');
  const fnCode = extractBlock(src, 'function useXensonarRecordingRuntime(');
  assert.match(fnCode, /useEffect\(/, 'must register unmount cleanup effect');
  assert.match(fnCode, /rec\.state\s*!==\s*"inactive"\)\s*rec\.stop\(\)/, 'stops active MediaRecorder on unmount');
  assert.match(fnCode, /URL\.revokeObjectURL\(recordingUrlRef\.current\)/, 'revokes recordingUrl blob on unmount');
});

test('__forgeRichActive has one null-safe canonical owner and Forge preview players share __xenCreateForgePreviewAudioContext', () => {
  const passageSrc = read('src/forge/rich_transfer/00_passage_source.js');
  const labUiSrc = require('./helpers/load_section.cjs').readLabRoom();
  const forgePreviewSrc = read('src/app/forge/07_preview_cache_and_controls.js');
  const editorPreviewSrc = read('src/forge/editor/07b_preview_controls_and_panels.js');

  assert.doesNotMatch(labUiSrc, /function __forgeRichActive\(/, 'Lab UI must not redeclare unsafe __forgeRichActive');
  const fnCode = extractBlock(passageSrc, 'function __forgeRichActive(');
  const ctx = {};
  vm.runInNewContext(fnCode + '\nthis.fn = __forgeRichActive;', ctx);
  assert.equal(ctx.fn(null), false, '__forgeRichActive(null) must safely return false');
  assert.equal(ctx.fn(undefined), false, '__forgeRichActive(undefined) must safely return false');
  assert.equal(
    ctx.fn({ gestaltPilot: true, gestaltMode: 'phrase', variantRevision: 'revised' }),
    true
  );

  assert.match(forgePreviewSrc, /globalThis\.__xenCreateForgePreviewAudioContext\s*=/);
  assert.match(editorPreviewSrc, /globalThis\.__xenCreateForgePreviewAudioContext/);
});
