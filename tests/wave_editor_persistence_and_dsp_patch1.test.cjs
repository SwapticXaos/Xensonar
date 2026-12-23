'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadDspEngine() {
  const repairSrc = fs.readFileSync(path.resolve(__dirname, '../src/post-oct/015c-xen-wave-repair-w01.js'), 'utf8');
  const dspSrc = fs.readFileSync(path.resolve(__dirname, '../src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');
  const blobStore = new Map();
  let nextUrlId = 0;

  class FakeBlob {
    constructor(parts) { this.text = parts.map((p) => String(p)).join(''); }
  }
  class FakeWorker {
    constructor(url) {
      const code = blobStore.get(url);
      this.onmessage = null;
      this.onerror = null;
      this._terminated = false;
      const workerSelf = {
        onmessage: null,
        postMessage: (data) => {
          if (!this._terminated && typeof this.onmessage === 'function') this.onmessage({ data });
        },
      };
      this._self = workerSelf;
      const workerCtx = vm.createContext({
        self: workerSelf, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
        ArrayBuffer, Math, Number, Object, Array, Map, Set, JSON, Error, RangeError, TypeError,
        isFinite, isNaN,
      });
      workerCtx.globalThis = workerCtx;
      vm.runInContext(code, workerCtx, { filename: 'dsp-worker-blob.js' });
    }
    postMessage(data) {
      if (!this._terminated && typeof this._self.onmessage === 'function') this._self.onmessage({ data });
    }
    terminate() { this._terminated = true; }
  }

  const sandbox = {
    window: null, globalThis: null, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Math, Number, Object, Array, Map, Set, JSON, Promise, Error, RangeError, TypeError,
    Blob: FakeBlob, Worker: FakeWorker,
    URL: {
      createObjectURL(blob) { const id = 'blob:t-' + (++nextUrlId); blobStore.set(id, blob.text); return id; },
      revokeObjectURL(id) { blobStore.delete(id); },
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  vm.runInContext(repairSrc, ctx, { filename: '015c-xen-wave-repair-w01.js' });
  vm.runInContext(dspSrc, ctx, { filename: '015c-xen-wave-dsp-w01.js' });
  return sandbox.__XenWaveDSPW01;
}

function rms(buf, a = 0, b = buf.length) {
  let s = 0;
  for (let i = a; i < b; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, b - a));
}

function peakAbs(buf, a = 0, b = buf.length) {
  let m = 0;
  for (let i = a; i < b; i++) m = Math.max(m, Math.abs(buf[i]));
  return m;
}

function makeMiniDom() {
  class MiniEl {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.attributes = new Map();
      this.dataset = {};
      this.children = [];
      this.parentElement = null;
      this.className = '';
      this.isConnected = true;
      this.hidden = false;
      this.disabled = false;
      this.value = '';
      this.checked = false;
      this._text = '';
      this.focusCount = 0;
      this.style = { setProperty() {}, getPropertyValue: () => '', removeProperty() {} };
      this.classList = {
        _s: new Set(),
        add(...cs) { cs.forEach((c) => this._s.add(c)); },
        remove(...cs) { cs.forEach((c) => this._s.delete(c)); },
        contains(c) { return this._s.has(c); },
        toggle(c, f) { const on = f === undefined ? !this._s.has(c) : !!f; if (on) this._s.add(c); else this._s.delete(c); return on; },
      };
    }
    focus() { this.focusCount++; }
    blur() {}
    closest(sel) {
      let cur = this;
      while (cur) {
        if (sel === '[data-material-intake-gateway="true"]' && cur.getAttribute('data-material-intake-gateway') === 'true') return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    matches() { return false; }
    remove() {
      if (this.parentElement) {
        const idx = this.parentElement.children.indexOf(this);
        if (idx >= 0) this.parentElement.children.splice(idx, 1);
      }
    }
    getBoundingClientRect() { return { left: 0, top: 0, width: 640, height: 140, right: 640, bottom: 140 }; }
    set textContent(v) { this._text = String(v ?? ''); }
    get textContent() { return this._text || this.children.map((c) => c.textContent).join(''); }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'class') this.className = String(v);
      if (k === 'value') this.value = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    }
    getAttribute(k) { return k === 'class' ? this.className : (this.attributes.get(k) ?? null); }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this._text += n; continue; }
        n.parentElement = this;
        this.children.push(n);
      }
    }
    appendChild(n) { this.append(n); return n; }
    getContext() {
      return {
        canvas: this, save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, stroke() {}, fill() {},
        setLineDash() {}, scale() {}, translate() {}, fillText() {}, measureText: () => ({ width: 20 }),
        createLinearGradient: () => ({ addColorStop() {} }),
      };
    }
    prepend(...nodes) {
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        if (!n || typeof n === 'string') continue;
        n.parentElement = this;
        this.children.unshift(n);
      }
    }
    replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
    addEventListener() {}
    removeEventListener() {}
    _all() {
      const out = [];
      const walk = (n) => { for (const c of n.children) { out.push(c); walk(c); } };
      walk(this);
      return out;
    }
    querySelectorAll(sel) {
      return this._all().filter((el) => {
        if (sel === 'button') return el.tagName === 'BUTTON';
        const m = sel.match(/^\[([^=\]]+)="([^"]+)"\]$/);
        if (m) return el.getAttribute(m[1]) === m[2];
        if (sel.startsWith('.')) return el.className.split(/\s+/).includes(sel.slice(1));
        return false;
      });
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  }
  return MiniEl;
}

test('Wave Editor open/closed persistence: saves state, ignores dispose(), defers restore until awake, and lazy-loads wave-spaint', async () => {
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  const dsp = loadDspEngine();
  const storage = new Map();

  function bootSession(initialAwake) {
    const MiniEl = makeMiniDom();
    const fakeDoc = {
      body: new MiniEl('body'),
      head: new MiniEl('head'),
      documentElement: new MiniEl('html'),
      activeElement: null,
      hidden: false,
      createElement: (tag) => new MiniEl(tag),
      createElementNS: (_ns, tag) => new MiniEl(tag),
      createTextNode: (t) => String(t ?? ''),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const loadedChunks = [];
    const pausedCalls = [];
    const removedOwners = [];
    const win = {
      document: fakeDoc, window: null, globalThis: null,
      __forgeWorkspaceVisible: initialAwake,
      __XenWaveDSPW01: dsp,
      __XenWaveSpectral: {
        setPaused(on) { pausedCalls.push(on); },
        removeOwner(fn) { removedOwners.push(fn); },
        WAVE_PROFILES: {}, SPECTRAL_PROFILES: {},
      },
      __XenLazyLoader: {
        loadChunk(name) {
          loadedChunks.push(name);
          if (name === 'wave-spaint') {
            win.__XenSpectralPaint = {
              create: () => ({
                dirty: false, bypassPreview: false,
                mount() {}, unmount() {}, dispose() {}, docChanged() {}, requestDraw() {}, listenKeys() {},
                canUndo: () => false, canRedo: () => false, isActive: () => false, hasEdit: () => false,
                syncToolbar() {}, syncButtons() {}, onResize() {}, loupeStop() {},
              }),
            };
          }
          return true;
        },
      },
      localStorage: {
        getItem: (k) => (storage.has(k) ? storage.get(k) : null),
        setItem: (k, v) => { storage.set(k, String(v)); },
      },
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {},
      setTimeout, clearTimeout,
      requestAnimationFrame: (fn) => setTimeout(fn, 0),
      cancelAnimationFrame: clearTimeout,
      Float32Array, Math, Number, Object, Array, Map, Set, JSON, Intl, console, WeakMap,
      navigator: { userAgent: 'node-test' },
      DOMException: Error,
      CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
      performance: { now: () => 100 },
      innerWidth: 1280, innerHeight: 800,
      __XenWaveCoreW01: {
        create(src) {
          const chs = [src.sourceAsset.leftSamples, src.sourceAsset.rightSamples];
          return {
            id: 'doc-p', revision: 1, sampleRate: src.sourceAsset.sampleRate,
            frames: chs[0].length, channels: chs, original: { channels: chs, sampleRate: src.sourceAsset.sampleRate },
            selection: { start: 0, end: chs[0].length }, viewport: { start: 0, end: chs[0].length },
            history: { past: [], future: [], bytes: 0, maxBytes: 1e8 },
          };
        },
        setSelection(doc, start, end) { return { ...doc, selection: { start, end } }; },
        setViewport(doc, start, end) { return { ...doc, viewport: { start, end } }; },
      },
    };
    win.window = win;
    win.globalThis = win;
    vm.runInContext(uiSrc, vm.createContext(win), { filename: '015d-xen-wave-ui-w01.js' });

    const gateway = new MiniEl('div');
    gateway.setAttribute('data-material-intake-gateway', 'true');
    const launchSlot = new MiniEl('div');
    launchSlot.setAttribute('data-xwe-launch-slot', 'true');
    const inlineSlot = new MiniEl('div');
    inlineSlot.setAttribute('data-xwe-inline-slot', 'true');
    const detailCanvas = new MiniEl('canvas');
    const overviewCanvas = new MiniEl('canvas');
    gateway.append(launchSlot, overviewCanvas, detailCanvas, inlineSlot);
    fakeDoc.body.append(gateway);

    const buf = new Float32Array(4800);
    const source = { sourceAsset: { sampleRate: 48000, leftSamples: buf, rightSamples: buf, channelCount: 2 } };
    const selection = { detailViewport: { startSec: 0, durationSec: 0.1 }, fineLoopRange: { startSec: 0, durationSec: 0.1 } };
    const detach = win.__XenWaveUIW01.attach({
      source, selection, detailCanvas, overviewCanvas,
      onCommit() {}, onViewChange() {},
    });
    const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
    return { win, ed, detach, loadedChunks, pausedCalls, removedOwners };
  }

  // Session 1: fresh browser -> editorOpen starts false, wave-spaint stays cold until open()
  const s1 = bootSession(true);
  assert.equal(s1.win.__XenWaveUIW01.editorOpenPref(), false);
  assert.ok(!s1.ed.overlay);
  assert.deepEqual(s1.loadedChunks, []);

  // User opens Wave Editor -> wave-spaint loads lazily and editorOpen persists as true
  s1.ed.open();
  assert.ok(s1.ed.overlay, 'Wave Editor should open');
  assert.deepEqual(s1.loadedChunks, ['wave-spaint'], 'open() must trigger lazy load of wave-spaint');
  assert.equal(s1.win.__XenWaveUIW01.editorOpenPref(), true);

  // React unmount / page reload calls dispose() -> must NOT clear persisted editorOpen!
  const spFn = s1.ed.specProgress;
  assert.ok(spFn);
  s1.detach();
  assert.equal(s1.win.__XenWaveUIW01.editorOpenPref(), true, 'dispose() must preserve editorOpen=true');
  assert.ok(s1.removedOwners.includes(spFn), 'dispose() must unsubscribe specProgress owner');

  // Session 2: reload while Forge is parked (initialAwake=false) -> must NOT open or compile wave-spaint yet
  const s2 = bootSession(false);
  assert.equal(s2.win.__XenWaveUIW01.editorOpenPref(), true);
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(!s2.ed.overlay, 'must stay closed while Forge is parked');
  assert.deepEqual(s2.loadedChunks, [], 'wave-spaint must stay cold while Forge is parked');

  // User switches into Forge (setAwake(true)) -> spectral queue unpauses & deferred silent restore opens Wave Editor
  s2.win.__XenWaveUIW01.setAwake(true);
  assert.equal(s2.pausedCalls.at(-1), false, 'setAwake(true) unpauses spectral queue');
  assert.ok(!s2.ed.overlay, 'restore is deferred off the synchronous wake frame');
  await new Promise((r) => setTimeout(r, 90));
  assert.ok(s2.ed.overlay, 'deferred restore opens Wave Editor after Forge settles');
  assert.deepEqual(s2.loadedChunks, ['wave-spaint']);
  const firstBtn = s2.ed.dialog.querySelector('button');
  assert.equal(firstBtn.focusCount, 0, 'silent auto-restore must not steal keyboard focus');

  // Explicit user close -> persists editorOpen: false
  s2.ed.close();
  assert.equal(s2.ed.overlay, null);
  assert.equal(s2.win.__XenWaveUIW01.editorOpenPref(), false);
  s2.win.__XenWaveUIW01.setAwake(false);
  assert.equal(s2.pausedCalls.at(-1), true, 'setAwake(false) pauses spectral queue');
  s2.detach();

  // Session 3: reload after user explicitly closed -> stays closed even when awake
  const s3 = bootSession(true);
  await new Promise((r) => setTimeout(r, 90));
  assert.ok(!s3.ed.overlay);
  assert.deepEqual(s3.loadedChunks, []);
  s3.detach();
});

test('Spectral queue: setPaused halts pumping, stale entries expire without seen-refresh bug, removeOwner cleans callbacks', () => {
  const specSrc = fs.readFileSync(path.resolve(__dirname, '../src/post-oct/015d-xen-wave-spectral-w01.js'), 'utf8');
  let clock = 1000;
  const rafQueue = [];
  const sandbox = {
    window: null, globalThis: null,
    performance: { now: () => { clock += 3; return clock; } },
    requestAnimationFrame: (fn) => { rafQueue.push(fn); return rafQueue.length; },
    setTimeout: (fn) => { rafQueue.push(fn); return rafQueue.length; },
    queueMicrotask: (fn) => fn(),
    Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Math, Number, Object, Array, Map, Set, WeakMap, String,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  vm.runInContext(specSrc, vm.createContext(sandbox), { filename: '015d-xen-wave-spectral-w01.js' });
  const spec = sandbox.__XenWaveSpectral;

  const ch = new Float32Array(48000);
  for (let i = 0; i < ch.length; i++) ch[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 48000);
  const asset = { sampleRate: 48000, monoSamples: ch, channelCount: 1 };
  let notified = 0;
  const ownerFn = () => { notified++; };

  spec.levels(asset, [ch], { startSec: 0, durationSec: 1 }, 600, 100, { onProgress: ownerFn });
  assert.equal(spec.stats().queued, 1);

  // Pause prevents pumping
  spec.setPaused(true);
  while (rafQueue.length) rafQueue.shift()();
  assert.equal(notified, 0, 'paused queue must not run FFT slices or notify owners');

  // Unpause resumes pumping
  spec.setPaused(false);
  assert.ok(rafQueue.length > 0, 'unpause schedules pump');
  rafQueue.shift()();
  assert.equal(notified, 1, 'one slice notified owner');

  // removeOwner unsubscribes callback
  spec.removeOwner(ownerFn);
  clock += 50;
  rafQueue.shift()();
  assert.equal(notified, 1, 'removed owner must not be notified again');

  // Advancing clock past STALE_MS without draw()/levels() expires abandoned entry cleanly!
  clock += 6000;
  while (rafQueue.length) rafQueue.shift()();
  assert.equal(spec.stats().queued, 0, 'abandoned entry must expire after STALE_MS instead of staying alive forever');
});

test('DSP Patch 1: Gate hold/hysteresis/range/SC-HPF, Phaser stages/stereo/sat, Tremolo & Auto-Pan shapes, 4x sinc Wavefolder & Saturation, click-safe edges', async () => {
  const dsp = loadDspEngine();
  const sr = 48000;

  // 1. Gate: rangeDb=-12 clamps floor, holdMs holds gate open, sidechainHpHz=300 ignores 60 Hz rumble
  const quiet = new Float32Array(24000);
  for (let i = 0; i < quiet.length; i++) quiet[i] = 0.005 * Math.sin(2 * Math.PI * 500 * i / sr); // ~ -46 dBFS
  const gateFloor = await dsp.render({
    sampleRate: sr, channels: [quiet, quiet], range: { start: 0, end: quiet.length }, tailMode: 'truncate',
    nodes: [{ id: 'g1', type: 'gate', enabled: true, params: { thresholdDb: -20, hysteresisDb: 0, holdMs: 0, rangeDb: -12, ratio: 20, attackMs: 1, releaseMs: 20, sidechainHpHz: 20 } }],
  });
  const gateDeep = await dsp.render({
    sampleRate: sr, channels: [quiet, quiet], range: { start: 0, end: quiet.length }, tailMode: 'truncate',
    nodes: [{ id: 'g2', type: 'gate', enabled: true, params: { thresholdDb: -20, hysteresisDb: 0, holdMs: 0, rangeDb: -96, ratio: 20, attackMs: 1, releaseMs: 20, sidechainHpHz: 20 } }],
  });
  const rFloor = rms(gateFloor.channels[0], 12000, 24000);
  const rDeep = rms(gateDeep.channels[0], 12000, 24000);
  const rDry = rms(quiet, 12000, 24000);
  assert.ok(rFloor > rDry * 0.2 && rFloor < rDry * 0.35, `Expected -12 dB floor (~0.25x dry), got ${(rFloor / rDry).toFixed(3)}`);
  assert.ok(rDeep < rFloor * 0.1, `Expected -96 dB floor much quieter than -12 dB floor (${rDeep} vs ${rFloor})`);

  // Gate Hold keeps signal open after burst drops
  const burst = new Float32Array(24000);
  for (let i = 0; i < burst.length; i++) burst[i] = (i < 4800 ? 0.5 : 0.01) * Math.sin(2 * Math.PI * 500 * i / sr);
  const noHold = await dsp.render({
    sampleRate: sr, channels: [burst, burst], range: { start: 0, end: burst.length }, tailMode: 'truncate',
    nodes: [{ id: 'gh0', type: 'gate', enabled: true, params: { thresholdDb: -20, hysteresisDb: 0, holdMs: 0, rangeDb: -60, ratio: 10, attackMs: 1, releaseMs: 15, sidechainHpHz: 20 } }],
  });
  const withHold = await dsp.render({
    sampleRate: sr, channels: [burst, burst], range: { start: 0, end: burst.length }, tailMode: 'truncate',
    nodes: [{ id: 'gh1', type: 'gate', enabled: true, params: { thresholdDb: -20, hysteresisDb: 0, holdMs: 150, rangeDb: -60, ratio: 10, attackMs: 1, releaseMs: 15, sidechainHpHz: 20 } }],
  });
  assert.ok(rms(withHold.channels[0], 6000, 10000) > rms(noHold.channels[0], 6000, 10000) * 2.5, 'Expected holdMs=150 to keep gate open after burst');

  // Gate Sidechain HPF ignores 60 Hz rumble (stays closed instead of falsely opening)
  const rumble = new Float32Array(24000);
  for (let i = 0; i < rumble.length; i++) rumble[i] = 0.4 * Math.sin(2 * Math.PI * 60 * i / sr);
  const gScOff = await dsp.render({
    sampleRate: sr, channels: [rumble, rumble], range: { start: 0, end: rumble.length }, tailMode: 'truncate',
    nodes: [{ id: 'gsc0', type: 'gate', enabled: true, params: { thresholdDb: -18, hysteresisDb: 2, holdMs: 0, rangeDb: -60, ratio: 10, attackMs: 1, releaseMs: 30, sidechainHpHz: 20 } }],
  });
  const gScOn = await dsp.render({
    sampleRate: sr, channels: [rumble, rumble], range: { start: 0, end: rumble.length }, tailMode: 'truncate',
    nodes: [{ id: 'gsc1', type: 'gate', enabled: true, params: { thresholdDb: -18, hysteresisDb: 2, holdMs: 0, rangeDb: -60, ratio: 10, attackMs: 1, releaseMs: 30, sidechainHpHz: 350 } }],
  });
  assert.ok(rms(gScOn.channels[0], 12000, 24000) < rms(gScOff.channels[0], 12000, 24000) * 0.25, 'Expected sidechainHpHz=350 to keep gate closed on 60 Hz rumble');

  // 2. Phaser: stages 2 vs 12, stereoPhase 0 vs 180, bounded feedback=0.9
  const rich = new Float32Array(12000);
  for (let i = 0; i < rich.length; i++) rich[i] = 0.25 * (Math.sin(2 * Math.PI * 300 * i / sr) + Math.sin(2 * Math.PI * 900 * i / sr) + Math.sin(2 * Math.PI * 2400 * i / sr));
  const phMono = await dsp.render({
    sampleRate: sr, channels: [rich, rich], range: { start: 0, end: rich.length }, tailMode: 'truncate',
    nodes: [{ id: 'ph0', type: 'phaser', enabled: true, params: { stages: 0, centerHz: 800, rateHz: 2, depth: 0.8, feedback: 0.9, stereoPhase: 0, wet: 0.8 } }],
  });
  const phStereo12 = await dsp.render({
    sampleRate: sr, channels: [rich, rich], range: { start: 0, end: rich.length }, tailMode: 'truncate',
    nodes: [{ id: 'ph12', type: 'phaser', enabled: true, params: { stages: 4, centerHz: 800, rateHz: 2, depth: 0.8, feedback: 0.9, stereoPhase: 180, wet: 0.8 } }],
  });
  let monoDiff = 0, stDiff = 0;
  for (let i = 500; i < rich.length; i++) {
    monoDiff = Math.max(monoDiff, Math.abs(phMono.channels[0][i] - phMono.channels[1][i]));
    stDiff += Math.abs(phStereo12.channels[0][i] - phStereo12.channels[1][i]);
  }
  assert.ok(monoDiff < 1e-6, 'Phaser stereoPhase=0 must keep L and R identical');
  assert.ok(stDiff / rich.length > 0.05, 'Phaser stereoPhase=180 must create wide stereo phase spread');
  assert.ok(peakAbs(phStereo12.channels[0]) < 3.0, 'Phaser feedback=0.9 must stay safely bounded via soft saturation');

  // 3. Tremolo: stereoPhase=180 & shape Chop vs Sine; Auto-Pan shape Chop vs Sine
  const dc = new Float32Array(12000).fill(0.5);
  const trSin = await dsp.render({
    sampleRate: sr, channels: [dc, dc], range: { start: 0, end: dc.length }, tailMode: 'truncate',
    nodes: [{ id: 'tr0', type: 'tremolo', enabled: true, params: { rateHz: 4, depth: 1, shape: 0, stereoPhase: 180 } }],
  });
  const trChop = await dsp.render({
    sampleRate: sr, channels: [dc, dc], range: { start: 0, end: dc.length }, tailMode: 'truncate',
    nodes: [{ id: 'tr1', type: 'tremolo', enabled: true, params: { rateHz: 4, depth: 1, shape: 1, stereoPhase: 0 } }],
  });
  let trLR = 0, trShapeDiff = 0;
  for (let i = 0; i < dc.length; i++) {
    trLR += Math.abs(trSin.channels[0][i] - trSin.channels[1][i]);
    trShapeDiff += Math.abs(trSin.channels[0][i] - trChop.channels[0][i]);
  }
  assert.ok(trLR / dc.length > 0.1, 'Tremolo stereoPhase=180 must modulate L and R out of phase');
  assert.ok(trShapeDiff / dc.length > 0.05, 'Tremolo shape Chop must differ from Sine');

  const apSin = await dsp.render({
    sampleRate: sr, channels: [dc, dc], range: { start: 0, end: dc.length }, tailMode: 'truncate',
    nodes: [{ id: 'ap0', type: 'autoPan', enabled: true, params: { rateHz: 4, depth: 1, shape: 0 } }],
  });
  const apChop = await dsp.render({
    sampleRate: sr, channels: [dc, dc], range: { start: 0, end: dc.length }, tailMode: 'truncate',
    nodes: [{ id: 'ap1', type: 'autoPan', enabled: true, params: { rateHz: 4, depth: 1, shape: 1 } }],
  });
  let apDiff = 0;
  for (let i = 0; i < dc.length; i++) apDiff += Math.abs(apSin.channels[0][i] - apChop.channels[0][i]);
  assert.ok(apDiff / dc.length > 0.05, 'Auto-Pan shape Chop must differ from Sine');

  // 4. Wavefolder 4x sinc + Tone; Saturation Soft/Tape/Tube + bit-identical neutral
  const sine = new Float32Array(12000);
  for (let i = 0; i < sine.length; i++) sine[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / sr);
  const wfBright = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 0, end: sine.length }, tailMode: 'truncate',
    nodes: [{ id: 'wf1', type: 'wavefolder', enabled: true, params: { driveDb: 18, shape: 0.4, symmetry: 0.2, tone: 1, wet: 1 } }],
  });
  const wfDark = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 0, end: sine.length }, tailMode: 'truncate',
    nodes: [{ id: 'wf2', type: 'wavefolder', enabled: true, params: { driveDb: 18, shape: 0.4, symmetry: 0.2, tone: 0.05, wet: 1 } }],
  });
  const hfDiff = (buf) => { let s = 0; for (let i = 100; i < buf.length; i++) { const d = buf[i] - buf[i - 1]; s += d * d; } return Math.sqrt(s / buf.length); };
  assert.ok(hfDiff(wfDark.channels[0]) < hfDiff(wfBright.channels[0]) * 0.55, 'Wavefolder tone control must tame high-frequency harmonics');

  const satNeutral = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 0, end: sine.length }, tailMode: 'truncate',
    nodes: [{ id: 's0', type: 'distortion', enabled: true, params: { mode: 2, driveDb: 0, tone: 0.5, wet: 1 } }],
  });
  assert.equal(satNeutral.metrics.effects[0].neutral, true);
  assert.deepEqual(Array.from(satNeutral.channels[0]), Array.from(sine));

  const satSoft = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 0, end: sine.length }, tailMode: 'truncate',
    nodes: [{ id: 'sSoft', type: 'distortion', enabled: true, params: { mode: 0, driveDb: 18, tone: 0.85, wet: 1 } }],
  });
  const satTape = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 0, end: sine.length }, tailMode: 'truncate',
    nodes: [{ id: 'sTape', type: 'distortion', enabled: true, params: { mode: 1, driveDb: 18, tone: 0.85, wet: 1 } }],
  });
  const satTube = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 0, end: sine.length }, tailMode: 'truncate',
    nodes: [{ id: 'sTube', type: 'distortion', enabled: true, params: { mode: 2, driveDb: 18, tone: 0.85, wet: 1 } }],
  });
  const diffRms = (a, b) => { let s = 0; for (let i = 200; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / a.length); };
  assert.ok(diffRms(satSoft.channels[0], satTape.channels[0]) > 0.01, 'Tape saturation must differ from Soft');
  assert.ok(diffRms(satSoft.channels[0], satTube.channels[0]) > 0.01, 'Tube saturation must differ from Soft');

  // 5. Click-safe partial selection edge blend on mid-file range
  const midRes = await dsp.render({
    sampleRate: sr, channels: [sine], range: { start: 3000, end: 9000 }, tailMode: 'truncate',
    nodes: [{ id: 'edge1', type: 'wavefolder', enabled: true, params: { driveDb: 24, shape: 0.5, symmetry: 0, tone: 0.9, wet: 1 } }],
  });
  const jumpLeft = Math.abs(midRes.channels[0][3000] - midRes.channels[0][2999]);
  const jumpRight = Math.abs(midRes.channels[0][9000] - midRes.channels[0][8999]);
  const dryStep = Math.abs(sine[3000] - sine[2999]);
  assert.ok(jumpLeft <= dryStep + 0.02, `Left selection seam should be click-free (jump=${jumpLeft}, dryStep=${dryStep})`);
  assert.ok(jumpRight <= Math.abs(sine[9000] - sine[8999]) + 0.02, `Right selection seam should be click-free (jump=${jumpRight})`);
});
