'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadFullWaveHarness({ totalSec = 2.0, maskStartSec = 0.25, maskDurSec = 0.5 } = {}) {
  const storage = new Map();
  const downloads = [];

  class FakeElement {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.attributes = new Map();
      this.dataset = {};
      this.children = [];
      this.parentElement = null;
      this.parentNode = null;
      this.className = '';
      this.style = {
        setProperty() {},
        removeProperty() {},
        getPropertyValue() { return ''; },
      };
      this.classList = {
        _set: new Set(),
        add(...cs) { cs.forEach((c) => this._set.add(c)); },
        remove(...cs) { cs.forEach((c) => this._set.delete(c)); },
        contains(c) { return this._set.has(c); },
        toggle(c, force) {
          const on = force === undefined ? !this._set.has(c) : !!force;
          if (on) this._set.add(c); else this._set.delete(c);
          return on;
        },
      };
      this.listeners = new Map();
      this._text = '';
      this._innerHTML = '';
      this.disabled = false;
      this.hidden = false;
      this.value = '';
      this.checked = false;
      this.isConnected = true;
      this.width = 600;
      this.height = 120;
    }
    get options() { return this.children.flatMap(c => c.tagName === 'OPTGROUP' ? c.children : [c]); }
    set textContent(v) { this._text = String(v ?? ''); }
    get textContent() {
      if (this._text) return this._text;
      return this.children.map((c) => c.textContent || '').join('');
    }
    set innerHTML(v) { this._innerHTML = String(v ?? ''); }
    get innerHTML() { return this._innerHTML; }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'class') {
        this.className = String(v);
        this.classList._set.clear();
        for (const c of this.className.split(/\s+/).filter(Boolean)) this.classList._set.add(c);
      }
      if (k === 'hidden') this.hidden = true;
      if (k === 'value') this.value = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z0-9])/gi, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    }
    getAttribute(k) {
      if (k === 'class') return this.className;
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    removeAttribute(k) {
      this.attributes.delete(k);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z0-9])/gi, (_, ch) => ch.toUpperCase());
        delete this.dataset[camel];
      }
    }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this._text += n; continue; }
        n.parentElement = this;
        n.parentNode = this;
        this.children.push(n);
      }
    }
    prepend(...nodes) {
      for (const n of nodes.reverse()) {
        if (!n) continue;
        n.parentElement = this;
        n.parentNode = this;
        this.children.unshift(n);
      }
    }
    get firstChild() { return this.children[0] || null; }
    insertBefore(node, ref) {
      if (!node) return node;
      node.parentElement = this;
      node.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, node);
      else this.children.push(node);
      return node;
    }
    after(...nodes) {
      if (!this.parentElement) return;
      const p = this.parentElement;
      let idx = p.children.indexOf(this);
      if (idx < 0) return;
      for (const n of nodes) {
        if (!n) continue;
        n.parentElement = p;
        n.parentNode = p;
        p.children.splice(++idx, 0, n);
      }
    }
    replaceChildren(...nodes) {
      this.children = [];
      this._text = '';
      this.append(...nodes);
    }
    remove() {
      if (this.parentElement) {
        const i = this.parentElement.children.indexOf(this);
        if (i >= 0) this.parentElement.children.splice(i, 1);
        this.parentElement = null;
        this.parentNode = null;
      }
      this.isConnected = false;
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    removeEventListener(type, fn) {
      const list = this.listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    dispatch(type, event = {}) {
      const e = {
        type,
        target: this,
        currentTarget: this,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() { this.propagationStopped = true; },
        stopImmediatePropagation() { this.immediateStopped = true; },
        ...event,
      };
      for (const fn of [...(this.listeners.get(type) || [])]) fn(e);
      return e;
    }
    click() {
      if (this.tagName === 'A' && this.getAttribute('download')) {
        downloads.push({ href: this.getAttribute('href'), name: this.getAttribute('download') });
      }
      return this.dispatch('click', { button: 0 });
    }
    focus() {}
    blur() {}
    scrollIntoView() {}
    contains(other) {
      if (other === this) return true;
      return this.children.some((c) => c && typeof c.contains === 'function' && c.contains(other));
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (matchesSel(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    querySelectorAll(sel) {
      const out = [];
      const visit = (node) => {
        for (const ch of node.children || []) {
          if (matchesSel(ch, sel)) out.push(ch);
          visit(ch);
        }
      };
      visit(this);
      return out;
    }
    getBoundingClientRect() {
      return { left: 20, top: 20, right: 620, bottom: 140, width: 600, height: 120 };
    }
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
    }
  }

  function matchesSel(el, sel) {
    if (!el || typeof sel !== 'string') return false;
    if (sel.startsWith('.')) return el.className.split(/\s+/).includes(sel.slice(1));
    const tagAttr = /^([a-z]+)\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i.exec(sel);
    if (tagAttr) {
      if (el.tagName !== tagAttr[1].toUpperCase()) return false;
      const val = tagAttr[2] === 'value' ? el.value : el.getAttribute(tagAttr[2]);
      return tagAttr[3] === undefined ? val != null : String(val) === tagAttr[3];
    }
    const m = /^\[([a-z0-9-]+)(?:="([^"]*)")?\]$/i.exec(sel);
    if (m) {
      const val = el.getAttribute(m[1]);
      return m[2] === undefined ? val !== null : val === m[2];
    }
    return el.tagName === sel.toUpperCase();
  }

  const docListeners = new Map();
  const winListeners = new Map();
  const blobRegistry = new Map();
  let blobSeq = 0;

  const documentObj = {
    hidden: false,
    body: new FakeElement('body'),
    documentElement: new FakeElement('html'),
    activeElement: null,
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(t, fn) {
      if (!docListeners.has(t)) docListeners.set(t, []);
      docListeners.get(t).push(fn);
    },
    removeEventListener(t, fn) {
      const l = docListeners.get(t);
      if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); }
    },
  };

  const sandbox = {
    console, Math, Number, String, Boolean, Array, Object, Map, Set, WeakMap,
    Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array, Uint8ClampedArray, Uint16Array, Uint32Array,
    ArrayBuffer, DataView, Blob, Promise, JSON, Error, RegExp, Date, TextEncoder, TextDecoder,
    innerWidth: 1280, innerHeight: 820, devicePixelRatio: 1,
    document: documentObj,
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
    URL: {
      createObjectURL(blob) {
        const id = 'blob:test-' + (++blobSeq);
        blobRegistry.set(id, blob);
        return id;
      },
      revokeObjectURL() {},
    },
    CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    Event: class { constructor(type) { this.type = type; } },
    performance: { now: () => Date.now() },
    setTimeout: (fn, ms) => { const t = setTimeout(fn, ms); if (t?.unref) t.unref(); return t; },
    clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    addEventListener(t, fn) {
      if (!winListeners.has(t)) winListeners.set(t, []);
      winListeners.get(t).push(fn);
    },
    removeEventListener(t, fn) {
      const l = winListeners.get(t);
      if (l) { const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); }
    },
    dispatchEvent() { return true; },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const rootDir = path.join(__dirname, '..');
  for (const rel of [
    'src/audio/00_dsp_primitives.js',
    'src/audio/03_flac_encoder.js',
    'src/post-oct/015-xen-wave-editor-w01-modules.js',
    'src/post-oct/015d-xen-wave-spaint-core-w01.js',
    'src/post-oct/015d-xen-wave-spaint-w01.js',
    'src/post-oct/015d-xen-wave-spaint-layers-ui-w01.js',
    'src/post-oct/015d-xen-wave-ui-w01.js',
  ]) {
    const code = rel === 'src/post-oct/015d-xen-wave-spaint-w01.js' ? require('./helpers/load_section.cjs').readSpaintMain() : rel === 'src/post-oct/015d-xen-wave-ui-w01.js' ? require('./helpers/load_section.cjs').readWaveUiMain() : fs.readFileSync(path.join(rootDir, rel), 'utf8');
    vm.runInContext(code, sandbox, { filename: rel });
  }
  /* Execute real FLAC worker script in-process so tests verify genuine FLAC bitstream encoding */
  sandbox.__XenWorker = {
    spawn(code) {
      const workerSelf = {
        console, Math, Number, String, Boolean, Array, Object, BigInt,
        Float32Array, Float64Array, Int16Array, Int32Array, Uint8Array, Uint16Array, Uint32Array,
        ArrayBuffer, DataView, Error, TextEncoder,
        onmessage: null,
        postMessage(data) {
          queueMicrotask(() => { if (!terminated && hostWorker.onmessage) hostWorker.onmessage({ data }); });
        },
      };
      workerSelf.self = workerSelf;
      workerSelf.globalThis = workerSelf;
      let terminated = false;
      const hostWorker = {
        onmessage: null,
        onerror: null,
        postMessage(data) {
          queueMicrotask(() => {
            if (terminated) return;
            try { workerSelf.onmessage?.({ data }); }
            catch (err) { hostWorker.onerror?.({ message: String(err?.message || err) }); }
          });
        },
        terminate() { terminated = true; },
      };
      vm.runInNewContext(code, workerSelf, { filename: 'flac-worker-inline.js' });
      return { worker: hostWorker, url: 'blob:worker', dispose() { terminated = true; } };
    },
  };

  const sr = 48000;
  const frames = Math.round(sr * totalSec);
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    left[i] = 0.5 * Math.sin(2 * Math.PI * 330 * t);
    right[i] = 0.35 * Math.sin(2 * Math.PI * 660 * t + 0.7);
  }

  const gateway = new FakeElement('div');
  gateway.setAttribute('data-material-intake-gateway', 'true');
  const launchSlot = new FakeElement('div');
  launchSlot.setAttribute('data-xwe-launch-slot', 'true');
  const mount = new FakeElement('div');
  mount.setAttribute('data-xwe-inline-slot', 'true');
  const detailWrap = new FakeElement('div');
  const detailCanvas = new FakeElement('canvas');
  detailWrap.append(detailCanvas);
  const overviewCanvas = new FakeElement('canvas');
  gateway.append(launchSlot, detailWrap, overviewCanvas, mount);
  documentObj.body.append(gateway);

  sandbox.__forgeWorkspaceVisible = true;
  sandbox.__XenWaveDSPW01 = { getRegistry: () => [] };

  const source = {
    label: 'StereoTrack',
    sourceAsset: {
      sampleRate: sr,
      channelCount: 2,
      leftSamples: left,
      rightSamples: right,
      monoSamples: left,
    },
  };
  const selection = {
    detailViewport: { startSec: 0, durationSec: totalSec },
    fineLoopRange: { startSec: maskStartSec, durationSec: maskDurSec },
  };

  sandbox.__XenWaveUIW01.attach({
    source,
    selection,
    detailCanvas,
    overviewCanvas,
    inlineHost: mount,
    onViewChange: () => {},
    onCommit: () => {},
  });
  const editor = sandbox.__XenWaveUIW01.getEditor(detailCanvas);
  editor.open();

  return { sandbox, editor, downloads, blobRegistry, sr, frames, winListeners };
}

test('Scratchpad Stereo Paste remains Stereo even after a Mono Stamp was loaded & unblocked by Stamp FX/strokes', async () => {
  const { editor } = loadFullWaveHarness();
  const sp = editor.paint;
  assert.equal(editor.doc.channels.length, 2, 'Project track must start as 2-channel Stereo');

  /* 1) Copy a Stereo section from the Project track and Paste into Scratchpad */
  await editor.runEdit('copy');
  await editor.pasteToScratchpad();
  assert.equal(editor.activeWorkspace, 'scratch');
  assert.equal(editor.doc.channels.length, 2, 'First Scratchpad paste must be 2-channel Stereo');
  assert.equal(editor.scratchStampMeta, null, 'Normal Audio Scratchpad must have null scratchStampMeta');
  const stereoFrames = editor.doc.frames;
  /* Verify L and R are distinct (not collapsed to Mono) */
  let lrDiff = 0;
  for (let i = 0; i < Math.min(2000, stereoFrames); i++) {
    lrDiff = Math.max(lrDiff, Math.abs(editor.doc.channels[0][i] - editor.doc.channels[1][i]));
  }
  assert.ok(lrDiff > 0.2, `Stereo L/R channels must stay genuinely distinct (max diff=${lrDiff.toFixed(3)})`);

  /* 2) Load a Stamp into Scratchpad via Stamp → Pad: stashes Stereo Scratchpad! */
  editor.changeWorkspace('project');
  sp.stamp = {
    id: 'mono-stamp-1',
    name: 'Bell Motif',
    color: '#38bdf8',
    width: 24,
    height: 18,
    data: new Float32Array(24 * 18).fill(0.9),
    grainData: new Float32Array(24 * 18).fill(0.8),
    ref: 1,
    uPerRow: 1 / 511,
    natU: 0.5,
  };
  assert.equal(sp.sendStampToScratchpad(), true);
  assert.equal(editor.activeWorkspace, 'scratch');
  assert.equal(editor.doc.channels.length, 1, 'Stamp motif workspace is Mono');
  assert.ok(editor.scratchStampMeta, 'Stamp motif mode must be active');
  assert.ok(editor.savedAudioScratchContext && editor.savedAudioScratchContext.doc.channels.length === 2,
    'Existing Stereo Audio Scratchpad must be stashed while editing a Stamp');

  /* 3) Return Pad → Stamp: stashed Stereo Audio Scratchpad must be restored untouched! */
  const captured = await sp.captureStampFromScratchpad();
  assert.equal(captured, true);
  assert.equal(editor.activeWorkspace, 'project');
  assert.equal(editor.scratchStampMeta, null, 'Stamp mode must clear after Pad → Stamp');
  assert.ok(editor.scratchContext && editor.scratchContext.doc.channels.length === 2,
    'Stashed Stereo Audio Scratchpad must be restored after returning Stamp');
  assert.equal(editor.scratchContext.doc.frames, stereoFrames);

  /* 4) Now load a Stamp into Scratchpad AGAIN, add unapplied FX + dirty spectral flag on the Stamp,
        then switch to Project, copy a Stereo selection, and press Scratchpad Paste!
        Paste MUST succeed (never blocked by Stamp FX), exit Stamp mode, and be 2-channel Stereo! */
  assert.equal(sp.sendStampToScratchpad(), true);
  editor.nodes.push({ id: 'stale-stamp-fx', type: 'gain', bypassed: false, params: { gainDb: 3 }, targetRange: { start: 0, end: editor.doc.frames }, automation: {} });
  sp.ensureSession(Math.round(editor.doc.frames * 0.25), Math.round(editor.doc.sampleRate * 0.15));
  sp.undoStack.push({ id: 99, tool: 'eraser', box: { c0: 0, c1: 1, r0: 0, r1: 1 } });
  assert.equal(sp.dirty, true, 'Simulated open spectral stroke on Stamp must set paint.dirty=true');
  /* Paste directly while Stamp is still loaded */
  await editor.pasteToScratchpad();
  assert.equal(editor.activeWorkspace, 'scratch');
  assert.equal(editor.scratchStampMeta, null, 'Pasting audio into Scratchpad must cleanly exit Stamp Motif mode');
  assert.equal(editor.doc.channels.length, 2, 'Pasting Stereo clipboard over a loaded Mono Stamp MUST produce Stereo (not Mono)');
  assert.equal(editor.doc.frames, stereoFrames);
  let lrDiff2 = 0;
  for (let i = 0; i < Math.min(2000, editor.doc.frames); i++) {
    lrDiff2 = Math.max(lrDiff2, Math.abs(editor.doc.channels[0][i] - editor.doc.channels[1][i]));
  }
  assert.ok(lrDiff2 > 0.2, `Stereo L/R must stay preserved after pasting over a Mono Stamp (max diff=${lrDiff2.toFixed(3)})`);
});

test('Wave Editor Export supports WAV (32f/24/16) and lossless FLAC (24/16) in both Full and Crop modes', async () => {
  const { sandbox, editor, downloads, blobRegistry, sr, frames } = loadFullWaveHarness({
    totalSec: 1.0,
    maskStartSec: 0.2,
    maskDurSec: 0.3,
  });

  assert.ok(sandbox.__XenFlacEncode && typeof sandbox.__XenFlacEncode.encodeChannels === 'function',
    'Global __XenFlacEncode.encodeChannels bridge must be exposed');

  /* Format selector exposes WAV 32f/24/16 + FLAC 24/16; Scope selector exposes Full + Crop */
  const fmtValues = editor.formatSelect.children.map((o) => o.value);
  assert.deepEqual(fmtValues, ['float32', 'pcm24', 'pcm16', 'flac24', 'flac16']);
  const scopeValues = editor.exportScopeSelect.children.map((o) => o.value);
  assert.deepEqual(scopeValues, ['full', 'crop']);

  /* 1) WAV Full export */
  editor.formatSelect.value = 'pcm16';
  editor.formatSelect.dispatch('change');
  editor.exportScopeSelect.value = 'full';
  editor.exportScopeSelect.dispatch('change');
  assert.equal(editor.exportButton.dataset.format, 'wav');
  assert.equal(await editor.downloadWav(), true);
  const wavFullDl = downloads.at(-1);
  assert.match(wavFullDl.name, /_W01_pcm16\.wav$/);
  const wavFullBuf = new Uint8Array(await blobRegistry.get(wavFullDl.href).arrayBuffer());
  assert.equal(String.fromCharCode(...wavFullBuf.slice(0, 4)), 'RIFF');

  /* 2) WAV Crop export (must contain only the 0.3 s selection, ~30% of full WAV size) */
  editor.exportScopeSelect.value = 'crop';
  editor.exportScopeSelect.dispatch('change');
  assert.equal(await editor.downloadWav(), true);
  const wavCropDl = downloads.at(-1);
  assert.match(wavCropDl.name, /_W01_crop_pcm16\.wav$/);
  const wavCropBuf = new Uint8Array(await blobRegistry.get(wavCropDl.href).arrayBuffer());
  assert.equal(String.fromCharCode(...wavCropBuf.slice(0, 4)), 'RIFF');
  const expectedCropDataBytes = Math.round(0.3 * sr) * 2 * 2; // stereo 16-bit
  assert.ok(Math.abs((wavCropBuf.byteLength - 44) - expectedCropDataBytes) <= 16,
    `Cropped WAV payload must match 0.3s selection (~${expectedCropDataBytes} bytes, got ${wavCropBuf.byteLength - 44})`);

  /* 3) FLAC 24-bit Full export */
  editor.formatSelect.value = 'flac24';
  editor.formatSelect.dispatch('change');
  editor.exportScopeSelect.value = 'full';
  editor.exportScopeSelect.dispatch('change');
  assert.equal(editor.exportButton.dataset.format, 'flac');
  assert.equal(await editor.downloadWav(), true);
  const flacFullDl = downloads.at(-1);
  assert.match(flacFullDl.name, /_W01_flac24\.flac$/);
  const flacFullBuf = new Uint8Array(await blobRegistry.get(flacFullDl.href).arrayBuffer());
  assert.equal(String.fromCharCode(...flacFullBuf.slice(0, 4)), 'fLaC', 'FLAC Full export must start with fLaC magic header');
  /* Parse STREAMINFO total_samples (36-bit integer spanning bytes 21..25 lower nibble of 21 + 22..25) */
  const fullSamplesInFlac =
    ((flacFullBuf[21] & 0x0f) * 4294967296) +
    ((flacFullBuf[22] << 24) >>> 0) +
    (flacFullBuf[23] << 16) +
    (flacFullBuf[24] << 8) +
    flacFullBuf[25];
  assert.equal(fullSamplesInFlac, frames, 'FLAC Full STREAMINFO sample count must match full track');

  /* 4) FLAC 16-bit Crop export */
  editor.formatSelect.value = 'flac16';
  editor.formatSelect.dispatch('change');
  editor.exportScopeSelect.value = 'crop';
  editor.exportScopeSelect.dispatch('change');
  assert.equal(await editor.downloadWav(), true);
  const flacCropDl = downloads.at(-1);
  assert.match(flacCropDl.name, /_W01_crop_flac16\.flac$/);
  const flacCropBuf = new Uint8Array(await blobRegistry.get(flacCropDl.href).arrayBuffer());
  assert.equal(String.fromCharCode(...flacCropBuf.slice(0, 4)), 'fLaC', 'FLAC Crop export must start with fLaC magic header');
  const cropSamplesInFlac =
    ((flacCropBuf[21] & 0x0f) * 4294967296) +
    ((flacCropBuf[22] << 24) >>> 0) +
    (flacCropBuf[23] << 16) +
    (flacCropBuf[24] << 8) +
    flacCropBuf[25];
  assert.equal(cropSamplesInFlac, Math.round(0.3 * sr), 'FLAC Crop STREAMINFO sample count must match 0.3s selection');
});

test('Collapsed Wave Editor launch button has violet spectral sheen and preserves scissors ::before icon', () => {
  const rootDir = path.join(__dirname, '..');
  const w01Css = fs.readFileSync(path.join(rootDir, 'styles/post-oct/071-xen-wave-editor-w01-css.css'), 'utf8');
  const scissorsCss = fs.readFileSync(path.join(rootDir, 'styles/post-oct/072-xen-scissors-offline-ui.css'), 'utf8');

  /* Scissors ::before hook in 072 stays intact and is NOT overwritten with content:"" in 071 */
  assert.match(scissorsCss, /\.xwe-launch::before[\s\S]*background-image:url\("data:image\/svg\+xml/);
  const launchBeforeBlocks = w01Css.match(/\.xwe-launch::before\s*\{[^}]*\}/g) || [];
  assert.ok(launchBeforeBlocks.length >= 1, '071 CSS should elevate .xwe-launch::before above sheen');
  for (const blk of launchBeforeBlocks) {
    assert.doesNotMatch(blk, /content\s*:/, '.xwe-launch::before in 071 must NOT override scissors content');
    assert.doesNotMatch(blk, /background-image\s*:/, '.xwe-launch::before in 071 must NOT override scissors SVG');
  }

  /* Collapsed sheen uses ::after + keyframes + reduced-motion guard, and stops when aria-pressed="true" */
  assert.match(w01Css, /\.xwe-launch:not\(\[aria-pressed="true"\]\)::after/);
  assert.match(w01Css, /@keyframes xwe-launch-sheen/);
  assert.match(w01Css, /prefers-reduced-motion:reduce/);
  assert.match(w01Css, /\.xwe-launch\[aria-pressed="true"\]::after\s*\{\s*content:none/);
});

test('Export download button is icon-only when idle, keeps WAV/FLAC color state, and shows % only during encoding', () => {
  const { editor } = loadFullWaveHarness();
  editor.formatSelect.value = 'float32';
  editor.formatSelect.dispatch('change');
  assert.equal(editor.exportButton.dataset.format, 'wav');
  assert.equal(editor.exportButton.textContent.trim(), '', 'Idle WAV export button must be icon-only (no duplicate WAV text)');
  assert.equal(editor.exportButton.children.length, 1, 'Idle icon-only export button must render only the icon wrapper');
  assert.match(editor.exportButton.getAttribute('aria-label') || '', /Download Full as WAV/);

  editor.formatSelect.value = 'flac24';
  editor.formatSelect.dispatch('change');
  assert.equal(editor.exportButton.dataset.format, 'flac');
  assert.equal(editor.exportButton.textContent.trim(), '', 'Idle FLAC export button must be icon-only (no duplicate FLAC text)');
  assert.match(editor.exportButton.getAttribute('aria-label') || '', /Download Full as FLAC/);

  editor.syncExportUI(42);
  assert.equal(editor.exportButton.textContent.trim(), '42%', 'Progress state shows compact percentage without repeating FLAC');
});

test('Scratchpad canvas dynamically matches its CSS layout box to prevent stretched/squashed typography', () => {
  const { editor } = loadFullWaveHarness();
  editor.scratchCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 340, bottom: 260, width: 340, height: 260 });
  editor.drawScratchpad();
  assert.equal(editor.scratchCanvas.width, 340, 'Scratchpad backing width must match CSS layout width');
  assert.equal(editor.scratchCanvas.height, 260, 'Scratchpad backing height must match CSS layout height');

  editor.scratchCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, right: 480, bottom: 420, width: 480, height: 420 });
  editor.drawScratchpad();
  assert.equal(editor.scratchCanvas.width, 480);
  assert.equal(editor.scratchCanvas.height, 420);
});

test('Spectral Paint ensureSession auto-applies instead of clipping a brush into a semicircle at internal 20 s window edges', () => {
  const { editor, sr } = loadFullWaveHarness({ totalSec: 32.0, maskStartSec: 1.0, maskDurSec: 2.0 });
  const sp = editor.paint;
  /* Open a 20 s session centered near t=5s => [0, 20s] with internal right boundary at 20s < 32s */
  const s = sp.ensureSession(Math.round(5 * sr), Math.round(sr), Math.round(0.3 * sr));
  assert.ok(s);
  assert.equal(s.a, 0);
  assert.equal(s.b, Math.round(20 * sr));
  /* Mark session dirty (1 open stroke) */
  sp.undoStack.push({ id: 1, cols: [10], before: new Map(), after: new Map(), c0: 10, c1: 10, bytes: 1024 });
  assert.equal(sp.dirty, true);

  let applyCalls = 0;
  sp.apply = async () => { applyCalls++; return true; };

  /* Clicking well inside [0, 20s] keeps the open session */
  const sInside = sp.ensureSession(Math.round(10 * sr), Math.round(sr), Math.round(0.3 * sr));
  assert.equal(sInside, s);
  assert.equal(applyCalls, 0);

  /* Clicking near t=19.7s with a 0.5s brush radius overhangs s.b (20s < 32s): MUST trigger auto-apply instead of slicing into a semicircle */
  const sNearEdge = sp.ensureSession(Math.round(19.7 * sr), Math.round(sr), Math.round(0.5 * sr));
  assert.equal(sNearEdge, null, 'Overhanging an internal 20 s boundary must trigger auto-apply & re-center');
  assert.equal(applyCalls, 1, 'autoApply must be invoked exactly once');

  /* A second rapid click while autoApply is still in flight must NOT overwrite or double-invoke apply() */
  const sSecond = sp.ensureSession(Math.round(19.8 * sr), Math.round(sr), Math.round(0.5 * sr));
  assert.equal(sSecond, null);
  assert.equal(applyCalls, 1, 'In-flight autoApply must not be double-invoked');
});


test('Scratch drag draws once per frame and releases pending work on finish or workspace change', async () => {
  const { sandbox, editor, winListeners } = loadFullWaveHarness();
  await editor.runEdit('copy');
  await editor.pasteToScratchpad();
  const frames = editor.doc.frames;
  const pending = new Map();
  let next = 0, draws = 0;
  sandbox.requestAnimationFrame = fn => { pending.set(++next, fn); return next; };
  sandbox.cancelAnimationFrame = id => pending.delete(id);
  const event = x => ({ button: 0, pointerId: 7, clientX: x, clientY: 50, preventDefault() {}, stopPropagation() {} });
  const fire = (type, x) => { for (const fn of [...winListeners.get(type)]) fn(event(x)); };
  const tick = () => { const tasks = [...pending.values()]; pending.clear(); for (const fn of tasks) fn(0); };
  editor.scratchCanvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  editor.selectionPointerRegion = () => 'select';
  editor.drawScratchpad = () => ++draws;
  editor.beginScratchPointer(event(10));
  draws = 0;
  for (let x = 11; x <= 80; ++x) fire('pointermove', x);
  assert.equal(editor.doc.selection.end, Math.round(frames * .8));
  assert.equal(draws, 0);
  tick();
  assert.equal(draws, 1);
  fire('pointermove', 85);
  fire('pointerup', 90);
  assert.equal(editor.doc.selection.end, Math.round(frames * .9));
  tick();
  assert.equal(draws, 2);
  editor.beginScratchPointer(event(20));
  fire('pointermove', 50);
  editor.changeWorkspace('project');
  const project = editor.doc;
  fire('pointermove', 60);
  tick();
  assert.equal(editor.doc, project);
  assert.equal(editor.scratchContext.doc.selection.end, Math.round(frames * .9));
});

test('Project drag batches redraws while publishing meter-count changes synchronously', () => {
  const { sandbox, editor, winListeners } = loadFullWaveHarness();
  const canvas = editor.options.detailCanvas;
  canvas.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
  const pending = new Map(), draws = [], published = [];
  let next = 0, finished = 0, count = 2;
  sandbox.requestAnimationFrame = fn => { pending.set(++next, fn); return next; };
  sandbox.cancelAnimationFrame = id => pending.delete(id);
  const event = x => ({
    button: 0, pointerId: 7, clientX: x, clientY: 50,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {},
  });
  const fire = (type, x) => {
    for (const fn of [...(winListeners.get(type) ?? [])]) fn(event(x));
  };
  const tick = () => {
    const callbacks = [...pending.values()];
    pending.clear();
    for (const fn of callbacks) fn(0);
  };
  editor.invalidate = () => {};
  editor.refresh = () => draws.push(editor.doc.selection.end);
  editor.applySelection = () => published.push(editor.doc.selection.end);
  editor.options.onMaskGestureEnd = () => ++finished;
  editor.options.maskRange = (sec, drag) => {
    drag.state.countKey = count;
    return { startSec: drag.anchorTime, durationSec: sec - drag.anchorTime };
  };

  editor.beginEditPointer(event(10), 'select', canvas);
  fire('pointermove', 20);
  assert.deepEqual(published, [editor.doc.selection.end]);
  for (let x = 21; x <= 80; ++x) fire('pointermove', x);
  const latest = editor.doc.selection.end;
  assert.equal(draws.length, 1);
  assert.equal(pending.size, 1);
  tick();
  assert.equal(draws.length, 2);
  assert.equal(published.at(-1), latest);

  fire('pointermove', 82);
  ++count;
  fire('pointermove', 85);
  assert.equal(pending.size, 0);
  assert.equal(published.at(-1), editor.doc.selection.end);
  fire('pointermove', 87);
  const final = editor.doc.selection.end;
  fire('pointerup', 87);
  assert.equal(draws.at(-1), final);
  assert.equal(published.at(-1), final);
  assert.equal(finished, 1);
  assert.equal(pending.size, 0);
});

test('Playhead caches hidden canvas geometry until ResizeObserver invalidation', () => {
  const { sandbox, editor } = loadFullWaveHarness();
  let invalidate, reads = 0, width = 0;
  sandbox.ResizeObserver = class { constructor(cb) { invalidate = cb; } observe() {} disconnect() {} };
  const canvas = editor.options.detailCanvas;
  canvas.getBoundingClientRect = () => { ++reads; return { left: 0, top: 0, width, height: 100 }; };
  editor.audioContext = { currentTime: 0, state: 'running' };
  editor.audioNode = {};
  editor.startPlayhead('document', { start: 0, end: 100 }, 48000, 100, 0);
  const first = reads;
  for (let n = 0; n < 60; ++n) editor.updatePlayheads(n);
  assert.equal(reads, first);
  width = 300;
  invalidate();
  editor.updatePlayheads(61);
  assert.equal(reads, first + 1);
  assert.equal(editor.playheadElements.find(e => e.canvas === canvas).geo.w, 300);
});
