const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadWaveUiHarness({ maskStartSec = 1, maskDurSec = 2, totalSec = 12, maskBars = 0 } = {}) {
  const listeners = new Map();
  const storage = new Map();

  class FakeElement {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.attributes = new Map();
      this.dataset = {};
      this.children = [];
      this.parentElement = null;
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
    set textContent(v) { this._text = String(v ?? ''); }
    get textContent() {
      if (this._text) return this._text;
      return this.children.map((c) => c.textContent || '').join('');
    }
    set innerHTML(v) { this._innerHTML = String(v ?? ''); }
    get innerHTML() { return this._innerHTML; }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'class') this.className = String(v);
      if (k === 'hidden') this.hidden = true;
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
    }
    getAttribute(k) {
      if (k === 'class') return this.className;
      return this.attributes.has(k) ? this.attributes.get(k) : null;
    }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') {
          this._text += n;
          continue;
        }
        n.parentElement = this;
        this.children.push(n);
      }
    }
    prepend(...nodes) {
      for (const n of nodes.reverse()) {
        if (!n) continue;
        n.parentElement = this;
        this.children.unshift(n);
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
      if (this.disabled) return;
      this.dispatch('click');
    }
    focus() { documentMock.activeElement = this; }
    blur() { if (documentMock.activeElement === this) documentMock.activeElement = null; }
    getBoundingClientRect() { return { left: 100, top: 60, right: 320, bottom: 96, width: 220, height: 36 }; }
    getContext() {
      return {
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
        save() {}, restore() {}, fillRect() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {},
      };
    }
    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains?.(node));
    }
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    }
    matches(sel) {
      if (sel.startsWith('[') && sel.endsWith(']')) {
        const inner = sel.slice(1, -1);
        const [k, rawVal] = inner.split('=');
        const val = rawVal?.replace(/^"|"$/g, '');
        const attr = this.getAttribute(k);
        return rawVal === undefined ? attr !== null : attr === val;
      }
      if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
      return this.tagName === sel.toUpperCase();
    }
    querySelector(sel) {
      for (const c of this.children) {
        if (c.matches?.(sel)) return c;
        const found = c.querySelector?.(sel);
        if (found) return found;
      }
      return null;
    }
    querySelectorAll(sel) {
      const out = [];
      for (const c of this.children) {
        if (c.matches?.(sel)) out.push(c);
        if (c.querySelectorAll) out.push(...c.querySelectorAll(sel));
      }
      return out;
    }
  }

  const rootRegion = new FakeElement('div');
  rootRegion.setAttribute('data-material-intake-gateway', 'true');
  const launchSlot = new FakeElement('div');
  launchSlot.setAttribute('data-xwe-launch-slot', 'true');
  const inlineSlot = new FakeElement('div');
  inlineSlot.setAttribute('data-xwe-inline-slot', 'true');
  const detailCanvas = new FakeElement('canvas');
  const overviewCanvas = new FakeElement('canvas');
  rootRegion.append(launchSlot, inlineSlot, overviewCanvas, detailCanvas);

  const documentMock = {
    body: new FakeElement('body'),
    activeElement: null,
    hidden: false,
    createElement(tag) { return new FakeElement(tag); },
    createElementNS(_ns, tag) { return new FakeElement(tag); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    },
    dispatchDoc(type, event = {}) {
      const e = {
        type,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() {},
        stopImmediatePropagation() {},
        ...event,
      };
      for (const fn of [...(listeners.get(type) || [])]) fn(e);
      return e;
    },
    querySelector(sel) { return rootRegion.querySelector(sel); },
  };
  documentMock.body.append(rootRegion);

  const sr = 1000;
  const totalFrames = Math.round(totalSec * sr);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);
  for (let i = 0; i < totalFrames; i++) {
    left[i] = Math.sin((i / sr) * 10);
    right[i] = Math.cos((i / sr) * 10);
  }
  const source = {
    id: 'src-1',
    label: 'Warm Pad',
    durationSec: totalSec,
    sourceAsset: {
      sampleRate: sr,
      channelCount: 2,
      leftSamples: left,
      rightSamples: right,
      monoSamples: left,
      originalDuration: totalSec,
    },
  };
  const selection = {
    detailViewport: { startSec: 0, durationSec: totalSec },
    fineLoopRange: { startSec: maskStartSec, durationSec: maskDurSec },
  };

  let createdAudioStarts = 0;
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.currentTime = 1; this.destination = {}; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    createBuffer(ch, len, rate) {
      return {
        duration: len / rate,
        copyToChannel() {},
      };
    }
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} },
        connect() {},
        disconnect() {},
      };
    }
    createBufferSource() {
      return {
        connect() {},
        disconnect() {},
        start() { createdAudioStarts++; },
        stop() {},
      };
    }
  }

  const coreMock = {
    create(src) {
      const chs = [src.sourceAsset.leftSamples, src.sourceAsset.rightSamples];
      return {
        id: 'doc-1',
        revision: 1,
        sampleRate: src.sourceAsset.sampleRate,
        frames: chs[0].length,
        channels: chs,
        original: { channels: chs, sampleRate: src.sourceAsset.sampleRate },
        selection: { start: Math.round(maskStartSec * sr), end: Math.round((maskStartSec + maskDurSec) * sr) },
        viewport: { start: 0, end: chs[0].length },
        history: { past: [], future: [], bytes: 0, maxBytes: 1e8 },
      };
    },
    setSelection(doc, start, end) { return { ...doc, selection: { start, end } }; },
    setViewport(doc, start, end) { return { ...doc, viewport: { start, end } }; },
    edit(doc) {
      return {
        ...doc,
        revision: doc.revision + 1,
        history: { ...doc.history, past: [...doc.history.past, doc], future: [] },
      };
    },
    undo(doc) {
      const past = [...doc.history.past];
      const prev = past.pop();
      if (!prev) return doc;
      return { ...prev, history: { ...doc.history, past, future: [doc, ...doc.history.future] } };
    },
    redo(doc) {
      const future = [...doc.history.future];
      const next = future.shift();
      if (!next) return doc;
      return { ...next, history: { ...doc.history, past: [...doc.history.past, doc], future } };
    },
    materialize(doc, prev) {
      return {
        source: prev,
        selection: {
          detailViewport: { startSec: 0, durationSec: doc.frames / doc.sampleRate },
          fineLoopRange: { startSec: doc.selection.start / doc.sampleRate, durationSec: (doc.selection.end - doc.selection.start) / doc.sampleRate },
        },
      };
    },
  };

  const sentMultitrack = [];
  const bridgeCalls = [];
  let bridgeTitle = 'Warm Pad';
  const bridgeSubs = new Set();
  const carrierState = {
    busy: false,
    status: { phase: 'idle', progress: 0, message: '' },
    settings: { voices: 4, strictness: 0.5, noiseDb: -46, minimumMs: 90, register: 'standard' },
  };
  const sendBridge = {
    getState: () => ({
      hasSource: true,
      hasMask: maskDurSec > 0,
      maskStartSec,
      maskSec: maskDurSec,
      sourceSec: totalSec,
      maskBars,
      maxPinkBars: 64,
      busy: false,
      micBusy: false,
      carrierBusy: carrierState.busy,
      carrierStatus: carrierState.status,
      carrierSettings: carrierState.settings,
      title: bridgeTitle,
      placeholder: 'Warm Pad',
      capabilities: { stableLoop: true, pinkTrack: true, rootFollow: true, saveSample: true, donorLibrary: true, carrier: true },
    }),
    getTitle: () => bridgeTitle,
    setTitle: (v) => { bridgeTitle = String(v); bridgeSubs.forEach((fn) => fn()); },
    sendStableLoop: () => { bridgeCalls.push({ action: 'stableLoop', title: bridgeTitle }); return Promise.resolve(true); },
    sendPinkTrack: () => { bridgeCalls.push({ action: 'pinkTrack', title: bridgeTitle }); return Promise.resolve(true); },
    sendRootFollow: () => { bridgeCalls.push({ action: 'rootFollow', title: bridgeTitle }); return Promise.resolve(true); },
    saveAsSample: () => { bridgeCalls.push({ action: 'saveSample', title: bridgeTitle }); return Promise.resolve(true); },
    addToDonorLibrary: () => { bridgeCalls.push({ action: 'donorLibrary', title: bridgeTitle }); return Promise.resolve(true); },
    transformToCarrier: () => { bridgeCalls.push({ action: 'transformCarrier', settings: { ...carrierState.settings } }); return Promise.resolve(true); },
    cancelCarrier: () => { bridgeCalls.push({ action: 'cancelCarrier' }); },
    updateCarrierSettings: (patch) => {
      Object.assign(carrierState.settings, patch);
      bridgeCalls.push({ action: 'updateCarrierSettings', patch });
      bridgeSubs.forEach((fn) => fn());
    },
    subscribe: (fn) => { bridgeSubs.add(fn); return () => bridgeSubs.delete(fn); },
  };

  let loopPlayCalls = 0;
  let stopSourcePreviewCalls = 0;

  const sandbox = {
    console,
    Math, Number, String, Array, Object, Set, Map, WeakMap, Promise, JSON, Error, DOMException, Float32Array,
    setTimeout, clearTimeout,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame() {},
    performance: { now: () => 100 },
    innerWidth: 1280,
    innerHeight: 800,
    document: documentMock,
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => { storage.set(k, String(v)); },
      removeItem: (k) => { storage.delete(k); },
    },
    AudioContext: FakeAudioContext,
    __forgeWorkspaceVisible: true,
    __XenWaveCoreW01: coreMock,
    __XenWaveDSPW01: { getRegistry: () => [] },
    __XenMultitrackInbox: {
      async send(payload) { sentMultitrack.push(payload); return { sourceBpm: 120 }; },
    },
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;

  const code = fs.readFileSync(path.join(process.cwd(), 'src/post-oct/015d-xen-wave-ui-w01.js'), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: '015d-xen-wave-ui-w01.js' });

  sandbox.__XenWaveUIW01.attach({
    source,
    selection,
    detailCanvas,
    overviewCanvas,
    sendBridge,
    onCommit() {},
    onLoopPlay: () => { loopPlayCalls++; },
    stopSourcePreview: () => { stopSourcePreviewCalls++; },
    onViewChange() {},
  });
  const editor = sandbox.__XenWaveUIW01.getEditor(detailCanvas);
  editor.open();

  return {
    editor,
    documentMock,
    storage,
    bridgeCalls,
    sentMultitrack,
    getAudioStarts: () => createdAudioStarts,
    getLoopPlayCalls: () => loopPlayCalls,
    getStopSourcePreviewCalls: () => stopSourcePreviewCalls,
    getTitle: () => bridgeTitle,
  };
}

test('combined Play/Loop button toggles via right-click, persists preference, and reflects loop playback', async () => {
  const h = loadWaveUiHarness();
  const btn = h.editor.playButton;
  assert.ok(btn, 'unified Play/Loop button exists');
  assert.equal(btn.dataset.playMode, 'play');
  assert.match(btn.textContent, /Play/);

  // Left-click in Play mode triggers one-shot AudioContext preview
  btn.click();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(h.getAudioStarts(), 1);
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  assert.match(btn.textContent, /Stop/);

  // Right-click switches to Loop mode and stops active playback
  const evt = btn.dispatch('contextmenu');
  assert.equal(evt.defaultPrevented, true);
  assert.equal(btn.dataset.playMode, 'loop');
  assert.match(btn.textContent, /Loop/);
  assert.match(h.storage.get('xensonar.waveEditor.view.v1') || '', /"playMode":"loop"/);

  // Left-click in Loop mode calls onLoopPlay
  btn.click();
  assert.equal(h.getLoopPlayCalls(), 1);

  // External Forge loop playback state reflects Stop on the combined button
  h.editor.setLoopPlaying(true);
  assert.equal(btn.getAttribute('aria-pressed'), 'true');
  assert.match(btn.textContent, /Stop/);
  h.editor.setLoopPlaying(false);
  assert.equal(btn.getAttribute('aria-pressed'), 'false');
  assert.match(btn.textContent, /Loop/);
});

test('fiery Undo and luminous green Redo SVG icons render and Redo enables only after an undo', async () => {
  const h = loadWaveUiHarness();
  const undoBtn = h.editor.undoApplyButton;
  const redoBtn = h.editor.redoButton;

  assert.match(undoBtn.children[0].innerHTML, /xwe-undo-fire-grad/);
  assert.match(redoBtn.children[0].innerHTML, /xwe-redo-glow-grad/);
  assert.equal(undoBtn.disabled, true, 'Undo starts disabled with no history');
  assert.equal(redoBtn.disabled, true, 'Redo starts disabled until an undo occurs');

  // Perform a mock edit -> Undo enabled, Redo still disabled
  h.editor.doc = h.editor.doc && {
    ...h.editor.doc,
    revision: 2,
    history: { ...h.editor.doc.history, past: [h.editor.doc], future: [] },
  };
  h.editor.refresh(false);
  assert.equal(undoBtn.disabled, false);
  assert.equal(redoBtn.disabled, true, 'Redo stays disabled while no future history exists');

  // Undo -> Redo becomes enabled (glows green)
  await h.editor.runEditNow('undo');
  assert.equal(redoBtn.disabled, false, 'Redo becomes enabled right after an undo');
});

test('top Send popover exposes all mask actions (excluding Extract Timbre), Carrier Filter, and Mask vs Full Track Multitrack', async () => {
  const h = loadWaveUiHarness({ maskStartSec: 1.5, maskDurSec: 2.5, totalSec: 12 });
  assert.equal(h.editor.multitrackButton, undefined, 'no separate bottom Multitrack button any more (SEND-MT-01)');

  // Open top Send popover
  h.editor.sendButton.click();
  assert.ok(h.editor.sendPopover, 'Send popover opened');
  assert.equal(h.editor.sendButton.getAttribute('aria-expanded'), 'true');
  assert.doesNotMatch(h.editor.sendPopover.textContent, /Extract Timbre/i, 'Extract Timbre is excluded from Send popover');

  // All 7 mask distribution actions exist and are enabled for a 2.5s mask
  for (const key of ['stable-loop', 'pink-track', 'root-follow', 'multitrack', 'save-sample', 'donor-library', 'transform-carrier']) {
    const el = h.editor.sendPopover.querySelector(`[data-xwe-send-action="${key}"]`);
    assert.ok(el, `action ${key} exists`);
    assert.equal(el.disabled, false, `action ${key} enabled for 2.5s mask`);
  }

  // Title input syncs directly with Forge title
  const titleInput = h.editor.sendPopover.querySelector('[data-xwe-send-title="true"]');
  titleInput.value = 'Sunset Chords';
  titleInput.dispatch('input');
  assert.equal(h.getTitle(), 'Sunset Chords');

  // Trigger Stable Loop, Pink Track, Root Follow, Save Sample, Donor Library
  for (const key of ['stable-loop', 'pink-track', 'root-follow', 'save-sample', 'donor-library']) {
    h.editor.sendPopover.querySelector(`[data-xwe-send-action="${key}"]`).click();
  }
  await new Promise((r) => setTimeout(r, 15));
  assert.deepEqual(
    h.bridgeCalls.map((c) => c.action),
    ['stableLoop', 'pinkTrack', 'rootFollow', 'saveSample', 'donorLibrary']
  );

  // Carrier Filter expands and syncs settings, then Transform to Carrier uses updated filter settings
  const filterToggle = h.editor.sendPopover.querySelector('[data-xwe-send-carrier-filter-toggle="true"]');
  const filterPanel = h.editor.sendPopover.querySelector('[data-xwe-send-carrier-filter="true"]');
  assert.equal(filterPanel.hidden, true);
  filterToggle.click();
  assert.equal(filterPanel.hidden, false);
  const voicesSlider = filterPanel.querySelector('[data-xwe-carrier-setting="voices"]');
  voicesSlider.value = '6';
  voicesSlider.dispatch('input');
  h.editor.sendPopover.querySelector('[data-xwe-send-action="transform-carrier"]').click();
  await new Promise((r) => setTimeout(r, 15));
  const carrierCall = h.bridgeCalls.find((c) => c.action === 'transformCarrier');
  assert.ok(carrierCall);
  assert.equal(carrierCall.settings.voices, 6);

  // Send to Multitrack · Mask (default) sends ONLY the 2.5 s slice (2500 frames); toggled to Full Track it sends the full 12 s track
  const scopeBtn = (v) => h.editor.sendPopover.querySelector(`[data-xwe-send-scope="${v}"]`);
  assert.equal(scopeBtn('mask').getAttribute('aria-pressed'), 'true', 'Mask is the default');
  assert.equal(scopeBtn('full').getAttribute('aria-pressed'), 'false');
  h.editor.sendPopover.querySelector('[data-xwe-send-action="multitrack"]').click();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(h.sentMultitrack.length, 1);
  assert.equal(h.sentMultitrack[0].origin, 'wave-editor-mask');
  assert.equal(h.sentMultitrack[0].channels[0].length, 2500);
  assert.match(h.sentMultitrack[0].name, /Sunset Chords · Mask/);

  scopeBtn('full').click();
  assert.equal(scopeBtn('full').getAttribute('aria-pressed'), 'true', 'Full Track toggled on');
  assert.equal(scopeBtn('mask').getAttribute('aria-pressed'), 'false');
  h.editor.sendPopover.querySelector('[data-xwe-send-action="multitrack"]').click();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(h.sentMultitrack.length, 2);
  assert.equal(h.sentMultitrack[1].origin, 'wave-editor');
  assert.equal(h.sentMultitrack[1].channels[0].length, 12000);

  // Escape closes Send popover without closing the Wave Editor
  h.documentMock.dispatchDoc('keydown', { key: 'Escape', target: h.editor.dialog });
  assert.equal(h.editor.sendPopover, null);
  assert.ok(h.editor.overlay, 'Wave Editor remains open after Escape closes Send popover');
});

test('Send popover enforces length gates: Save as Sample <= 5s and Donor Library <= 8s, while other actions stay enabled', () => {
  // 6.5 s mask: Sample disabled (>5s), Donor enabled (<=8s), others enabled
  const h65 = loadWaveUiHarness({ maskStartSec: 1, maskDurSec: 6.5, totalSec: 15 });
  h65.editor.sendButton.click();
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="save-sample"]').disabled, true);
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="donor-library"]').disabled, false);
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="stable-loop"]').disabled, false);
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="pink-track"]').disabled, false);
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="root-follow"]').disabled, false);
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="multitrack"]').disabled, false);
  assert.equal(h65.editor.sendPopover.querySelector('[data-xwe-send-action="transform-carrier"]').disabled, false);

  // 10 s mask: both Sample (>5s) and Donor (>8s) disabled, while all other mask sends remain enabled
  const h10 = loadWaveUiHarness({ maskStartSec: 1, maskDurSec: 10, totalSec: 15 });
  h10.editor.sendButton.click();
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="save-sample"]').disabled, true);
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="donor-library"]').disabled, true);
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="stable-loop"]').disabled, false);
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="pink-track"]').disabled, false);
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="root-follow"]').disabled, false);
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="multitrack"]').disabled, false);
  assert.equal(h10.editor.sendPopover.querySelector('[data-xwe-send-action="transform-carrier"]').disabled, false);
});

test('Pink Track is gated by the Melodic Loop bar limit (64), for the mask and for the full track', () => {
  // 2 s mask = 16 bars, track 12 s -> full track = 96 bars
  const h = loadWaveUiHarness({ maskStartSec: 1, maskDurSec: 2, totalSec: 12, maskBars: 16 });
  h.editor.sendButton.click();
  const pink = () => h.editor.sendPopover.querySelector('[data-xwe-send-action="pink-track"]');
  assert.equal(pink().disabled, false, 'mask of 16 bars fits');
  h.editor.sendPopover.querySelector('[data-xwe-send-scope="full"]').click();
  assert.equal(pink().disabled, true, 'full track of 96 bars exceeds 64');
  assert.match(pink().closest('[data-xwe-send-row]')?.textContent || pink().textContent, /Too long for the Melodic Loop/);
  h.editor.sendPopover.querySelector('[data-xwe-send-scope="mask"]').click();
  assert.equal(pink().disabled, false);
});

test('Send popover rows and Multitrack button render canonical colored XenSonar SVG icons', () => {
  const h = loadWaveUiHarness({ maskStartSec: 1, maskDurSec: 2.5, totalSec: 12 });
  h.editor.sendButton.click();
  const expectedIcons = [
    ['stable-loop', 'sendStable'],
    ['pink-track', 'sendPink'],
    ['root-follow', 'sendRoot'],
    ['multitrack', 'sendMultitrack'],
    ['save-sample', 'sendSample'],
    ['donor-library', 'sendDonor'],
    ['transform-carrier', 'sendCarrier'],
  ];
  for (const [action, iconKey] of expectedIcons) {
    const row = h.editor.sendPopover.querySelector(`[data-xwe-send-action="${action}"]`);
    assert.ok(row, `row ${action} exists`);
    const iconWrap = row.querySelector(`[data-xwe-send-icon="${iconKey}"]`);
    assert.ok(iconWrap, `row ${action} has colored icon wrapper ${iconKey}`);
    assert.match(iconWrap.innerHTML, /<svg[^>]+class="xwe-send-svg"/, `row ${action} renders SVG icon`);
  }
  assert.equal(h.editor.multitrackButton, undefined, 'the Multitrack send lives only in the Send menu');
});

test('Morph tool restores vertical ns-resize cursor on bottom edge and advertises double-click cursor-style tooltip', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'styles/post-oct/071-xen-wave-editor-w01-css.css'), 'utf8');
  const morphHideIdx = css.indexOf('canvas[data-xwe-paint-tool="morph"][data-xwe-morph-star-cursor="true"]{cursor:none!important}');
  const resizeOverrideIdx = css.lastIndexOf('canvas[data-xwe-workspace-resize="true"][data-xwe-workspace-edge="true"]{cursor:ns-resize!important');
  assert.ok(morphHideIdx > 0, 'Morph star cursor:none rule exists');
  assert.ok(resizeOverrideIdx > morphHideIdx, 'workspace-edge ns-resize rule comes AFTER Morph cursor:none rule to win CSS cascade');

  const spaintCode = fs.readFileSync(path.join(process.cwd(), 'src/post-oct/015d-xen-wave-spaint-w01.js'), 'utf8');
  assert.match(spaintCode, /Double-click here to change cursor style/, 'Morph/Move tooltips include Double-click here to change cursor style');
  assert.match(spaintCode, /const onResizeEdge=canvas\.dataset\.xweWorkspaceEdge==='true'&&!this\.stroke;/, 'syncMorphStarCursor yields when hovering bottom resize edge');
  assert.match(spaintCode, /const show=!!\(this\.hover&&this\.painting\(\)&&!onResizeEdge&&this\.spectral\(\)&&ed\.overlay&&doc&&canvas\);/, 'GPU cursor layer hides star reticle on bottom resize edge');
});

test('seekToSec stays strictly bounded inside purple mask, plays to file end outside mask, Space never interrupts playback, and Enter toggles Play/Stop', async () => {
  /* Mask is 1.0s..3.0s (frames 1000..3000) inside a 12.0s (12000 frames) document */
  const h = loadWaveUiHarness({ maskStartSec: 1, maskDurSec: 2, totalSec: 12 });
  const ed = h.editor;

  /* 1) Start playback OUTSIDE the purple mask (at 5.0s) -> plays to end of file (12000) */
  await ed.playFromSec(5.0);
  await new Promise((r) => setTimeout(r, 15));
  assert.ok(ed.transport, 'transport active after playFromSec');
  assert.equal(ed.transport.startFrame, 5000);
  assert.equal(ed.transport.endFrame, 12000, 'Playback started outside purple mask plays to end of file');

  /* 2) Click/seek INSIDE the purple mask (at 1.5s) while playing -> MUST tighten endFrame to mask end (3000)! */
  await ed.seekToSec(1.5);
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(ed.transport.startFrame, 1500);
  assert.equal(ed.transport.endFrame, 3000, 'Seeking inside purple mask must bound playback strictly to mask end');

  /* 3) Click/seek OUTSIDE the purple mask (at 6.0s) while playing -> expands endFrame back to file end (12000) */
  await ed.seekToSec(6.0);
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(ed.transport.startFrame, 6000);
  assert.equal(ed.transport.endFrame, 12000, 'Seeking outside purple mask plays to end of file');

  /* 4) Space is exclusively Lane Lock and MUST NOT stop or restart active playback; Enter stops it cleanly */
  assert.ok(ed.audioNode, 'audioNode active before Space/Enter check');
  const startsBefore = h.getAudioStarts();
  h.documentMock.dispatchDoc('keydown', { key: ' ', code: 'Space', target: ed.dialog });
  assert.ok(ed.audioNode, 'Space leaves active playback untouched (Space is Lane Lock only)');
  assert.equal(h.getAudioStarts(), startsBefore, 'Space does not restart audio');
  h.documentMock.dispatchDoc('keydown', { key: 'Enter', code: 'Enter', target: ed.dialog });
  assert.equal(ed.audioNode, null, 'Enter stops active playback');
  assert.equal(h.getAudioStarts(), startsBefore, 'Enter does not restart audio when stopping');

  /* 5) Clear purple mask (caret only) and playFromSec(2.0) (as Taktometer click-to-play does) -> plays freely to file end */
  ed.doc = { ...ed.doc, selection: { start: 2000, end: 2000 } };
  await ed.playFromSec(2.0);
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(ed.transport.startFrame, 2000);
  assert.equal(ed.transport.endFrame, 12000, 'Playing from clicked position with no purple mask plays to end of file');

  /* 6) Verify Taktometer strip in lab.js stays clickable even when !visible (no purple mask) */
  const labSrc = fs.readFileSync(path.join(process.cwd(), 'src/rooms/lab.js'), 'utf8') + '\n' + fs.readFileSync(path.join(process.cwd(), 'src/rooms/02_lab_meter_and_parts.js'), 'utf8');
  assert.match(labSrc, /'data-xwe-meter-visible':String\(!!visible\)/, 'Taktometer exposes visibility data attribute');
  assert.doesNotMatch(labSrc, /visibility:'hidden',pointerEvents:'none'/, 'Taktometer must NOT disable pointer-events when hidden');
  assert.match(labSrc, /if\(disabled\|\|!onSeek\)return;const rect=el\.getBoundingClientRect\(\)/, 'Taktometer click-to-play fires even when bar meter is hidden');
  assert.match(labSrc, /onContextMenu:event=>\{if\(!visible\)return;/, 'Taktometer right-click menu stays gated on visible mask');
});

test('Wave Editor routes Spectral Paint hotkeys even when focus is on Spectral tool icons or spectrum canvas zone', () => {
  const h = loadWaveUiHarness();
  const ed = h.editor;
  const received = [];
  const fakeToolBtn = h.documentMock.createElement('button');
  const fakeToolsEl = h.documentMock.createElement('div');
  fakeToolsEl.append(fakeToolBtn);
  ed.paint = {
    toolsEl: fakeToolsEl,
    bar: null,
    handleKey(e) { received.push(e.key); return true; },
    hasPreview: () => false,
    loupeStop() {},
    stopGridPreview() {},
    stopDonorPreview() {},
  };

  /* Focus on a Spectral Tool button (mounted OUTSIDE ed.dialog) -> hotkeys MUST reach ed.paint.handleKey */
  h.documentMock.dispatchDoc('keydown', { key: 'b', target: fakeToolBtn });
  assert.deepEqual(received, ['b'], 'Letter hotkey reaches SpectralPaint when focus is on a Spectral tool icon');

  /* Clicking on the waveform canvas sets pointerOwnsKeys=true; subsequent keydown on BODY/host MUST also route */
  h.documentMock.dispatchDoc('pointerdown', { target: ed.options.detailCanvas });
  h.documentMock.dispatchDoc('keydown', { key: 'm', target: h.documentMock.body });
  assert.deepEqual(received, ['b', 'm'], 'Letter hotkey reaches SpectralPaint after clicking waveform/gateway');
});



