const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeClassList(el) {
  const split = () => new Set(String(el.className || '').split(/\s+/).filter(Boolean));
  return {
    add(...cls) { const s = split(); cls.forEach(c => c && s.add(c)); el.className = [...s].join(' '); },
    remove(...cls) { const s = split(); cls.forEach(c => s.delete(c)); el.className = [...s].join(' '); },
    toggle(c, force) {
      const s = split();
      const on = force === undefined ? !s.has(c) : !!force;
      if (on) s.add(c); else s.delete(c);
      el.className = [...s].join(' ');
      return on;
    },
    contains(c) { return split().has(c); },
  };
}

function makeEl(tag, attrs = {}) {
  const listeners = {};
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    className: '',
    attrs: {},
    dataset: {},
    style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
    children: [],
    parentElement: null,
    hidden: false,
    disabled: false,
    value: '',
    textContent: '',
    innerHTML: '',
    selectedIndex: 0,
    width: 600,
    height: 160,
    isConnected: true,
    closest() { return null; },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'value') this.value = String(v);
      if (k === 'class') this.className = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) { return this.attrs[k] ?? null; },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
    dispatch(ev, payload = {}) { for (const fn of [...(listeners[ev] || [])]) fn(payload); },
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === 'string') { this.textContent += n; continue; }
        n.parentElement = this;
        this.children.push(n);
      }
    },
    appendChild(n) { this.append(n); return n; },
    insertBefore(n, ref) {
      if (!n) return n;
      n.parentElement = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, n);
      else this.children.push(n);
      return n;
    },
    get firstChild() { return this.children[0] || null; },
    prepend(n) { if (n) { n.parentElement = this; this.children.unshift(n); } },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
    remove() {
      if (this.parentElement) {
        this.parentElement.children = this.parentElement.children.filter(c => c !== this);
        this.parentElement = null;
      }
    },
    contains(other) {
      if (other === this) return true;
      for (const c of this.children) if (c.contains?.(other)) return true;
      return false;
    },
    blur() {},
    focus() {},
    getBoundingClientRect() { return { left: 100, top: 80, width: 160, height: 28, right: 260, bottom: 108 }; },
    getContext() {
      return {
        setTransform() {}, clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {},
        moveTo() {}, lineTo() {}, stroke() {}, fill() {}, save() {}, restore() {},
        fillText() {}, measureText: () => ({ width: 20 }), drawImage() {}, setLineDash() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
        putImageData() {},
      };
    },
    querySelector(sel) {
      const hit = this.querySelectorAll(sel)[0] || null;
      if (hit) return hit;
      if (sel === '[data-xwe-inline-slot="true"]' || sel === '[data-xwe-launch-slot="true"]') {
        return this.__slotHost || (this.__slotHost = makeEl('div'));
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const match = node => {
        if (!node || typeof node !== 'object') return false;
        if (sel.startsWith('.')) return node.classList?.contains(sel.slice(1));
        if (sel.startsWith('[') && sel.endsWith(']')) {
          const inner = sel.slice(1, -1);
          const eq = inner.indexOf('=');
          if (eq < 0) return Object.prototype.hasOwnProperty.call(node.attrs, inner);
          const k = inner.slice(0, eq);
          const v = inner.slice(eq + 1).replace(/^["']|["']$/g, '');
          return node.attrs[k] === v;
        }
        return node.tagName === sel.toUpperCase();
      };
      const walk = list => {
        for (const c of list) {
          if (match(c)) out.push(c);
          if (c.children?.length) walk(c.children);
        }
      };
      walk(this.children);
      return out;
    },
    get options() {
      const out = [];
      const walk = list => {
        for (const c of list) {
          if (c.tagName === 'OPTION') out.push(c);
          else if (c.children?.length) walk(c.children);
        }
      };
      walk(this.children);
      return out;
    },
  };
  el.classList = makeClassList(el);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function makeSine(frames, sr, freq) {
  const ch = new Float32Array(frames);
  for (let i = 0; i < frames; i++) ch[i] = 0.5 * Math.sin(2 * Math.PI * freq * i / sr);
  return ch;
}

function loadWaveHarness(windowOverrides = {}) {
  const body = makeEl('body');
  const winListeners = {};
  const docListeners = {};
  const docStub = {
    body,
    activeElement: null,
    createElement: tag => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    createTextNode: txt => ({ nodeType: 3, textContent: String(txt) }),
    querySelector: sel => body.querySelector(sel),
    querySelectorAll: sel => body.querySelectorAll(sel),
    addEventListener(ev, fn) { (docListeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (docListeners[ev]) docListeners[ev] = docListeners[ev].filter(f => f !== fn); },
  };
  const winStub = {
    innerWidth: 1440,
    innerHeight: 900,
    devicePixelRatio: 1,
    document: docStub,
    addEventListener(ev, fn) { (winListeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (winListeners[ev]) winListeners[ev] = winListeners[ev].filter(f => f !== fn); },
    dispatchEvent(ev) { for (const fn of [...(winListeners[ev.type] || [])]) fn(ev); },
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    setTimeout,
    clearTimeout,
    ...windowOverrides,
  };
  const ctx = {
    window: winStub,
    globalThis: winStub,
    self: winStub,
    document: docStub,
    console,
    Math, Number, String, Array, Object, Set, Map, WeakMap, Promise, Error, DOMException, AbortController, RegExp, JSON, Date,
    Float32Array, Float64Array, Int32Array, Int16Array, Uint8Array, Uint8ClampedArray, ArrayBuffer, DataView,
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    performance: { now: () => Date.now() },
    Event: class Event { constructor(type) { this.type = type; } },
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    ResizeObserver: class ResizeObserver { observe() {} disconnect() {} },
    Blob: globalThis.Blob,
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} },
  };
  const { readSpaintMain, readWaveUiMain } = require('./helpers/load_section.cjs');
  for (const file of [
    'src/audio/00_dsp_primitives.js',
    'src/post-oct/015-xen-wave-editor-w01-modules.js',
    'src/post-oct/015c-xen-wave-dsp-w01.js',
    'src/post-oct/015d-xen-wave-spectral-w01.js',
    'src/post-oct/015d-xen-wave-spaint-core-w01.js',
    'src/post-oct/015d-xen-wave-spaint-w01.js',
    'src/post-oct/015d-xen-wave-spaint-layers-ui-w01.js',
    'src/post-oct/015d-xen-wave-ui-w01.js',
  ]) {
    const source = file.endsWith('/015d-xen-wave-spaint-w01.js') ? readSpaintMain()
      : file.endsWith('/015d-xen-wave-ui-w01.js') ? readWaveUiMain()
      : fs.readFileSync(file, 'utf8');
    vm.runInNewContext(source, ctx, { filename: file });
  }
  return { ctx, win: winStub, doc: docStub };
}

function makeSourceAsset(id, name, sr, durSec, freq) {
  const frames = Math.round(sr * durSec);
  const ch = makeSine(frames, sr, freq);
  return {
    id,
    label: name,
    durationSec: durSec,
    sourceAsset: {
      id,
      name,
      sampleRate: sr,
      durationSec: durSec,
      channelCount: 1,
      leftSamples: ch,
      monoSamples: ch,
    },
  };
}

test('UX 1: Taktometer green playhead (previewCue) drives Wave Editor Play start & clears on play or cursor click', async () => {
  const played = [];
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createBuffer(nCh, len, sr) {
      const chs = Array.from({ length: nCh }, () => new Float32Array(len));
      return {
        numberOfChannels: nCh,
        length: len,
        sampleRate: sr,
        duration: len / sr,
        getChannelData: i => chs[i],
        copyToChannel(src, i) { chs[i].set(src); },
      };
    }
    createBufferSource() {
      return {
        buffer: null,
        onended: null,
        connect() {},
        disconnect() {},
        start(when, offset, dur) { played.push({ when, offset, dur }); },
        stop() {},
      };
    }
  }
  const { win } = loadWaveHarness({ AudioContext: FakeAudioContext });
  let cueSec = 0.65;
  let clearCount = 0;
  const previewCue = {
    get: () => cueSec,
    set: s => { cueSec = s; },
    clear: () => { cueSec = null; clearCount++; },
    inside: (s, a, b) => Number.isFinite(s) && s > a + 0.005 && s < b - 0.005,
  };

  const sr = 16000;
  const source = makeSourceAsset('src-playhead', 'Lead.wav', sr, 1.0, 330);
  const detailCanvas = makeEl('canvas');
  const overviewCanvas = makeEl('canvas');
  const detailHost = makeEl('div');
  const overviewHost = makeEl('div');
  detailHost.append(detailCanvas);
  overviewHost.append(overviewCanvas);

  const detach = win.__XenWaveUIW01.attach({
    detailCanvas,
    overviewCanvas,
    source,
    selection: { fineLoopRange: { startSec: 0.1, durationSec: 0.8 }, detailViewport: { startSec: 0, durationSec: 1.0 } },
    previewCue,
    onCommit() {},
    onSelection() {},
    onViewChange() {},
  });
  const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
  assert.ok(ed, 'Wave Editor attaches cleanly');
  ed.open();

  // Pressing Play (preview('document')) must start from Taktometer green playhead (0.65s), NOT mask start (0.1s)!
  const statuses = [];
  const origStatus = ed.setStatus.bind(ed);
  ed.setStatus = (m, ms) => { statuses.push(String(m || '')); origStatus(m, ms); };
  await ed.preview('document');
  assert.equal(played.length, 1, 'Expected preview() to start audio; statuses=' + JSON.stringify(statuses));
  assert.ok(Math.abs(played[0].offset - 0.65) < 0.002, `Play starts at Taktometer green playhead (got ${played[0].offset}s)`);
  assert.equal(cueSec, null, 'Static Taktometer green cue cleared once playback begins from it');
  assert.equal(clearCount, 1);

  // Subsequent Play without cue starts from mask start (0.1s)
  ed.stopAudio();
  await ed.preview('document');
  assert.equal(played.length, 2);
  assert.ok(Math.abs(played[1].offset - 0.1) < 0.002, `Subsequent Play starts from selection start (got ${played[1].offset}s)`);

  // Clicking in the Wave Editor (setCursor) clears any stale Taktometer green cue
  cueSec = 0.5;
  ed.setCursor(Math.round(0.3 * sr));
  assert.equal(cueSec, null, 'setCursor clears static Taktometer cue');

  // Verify lab.js wires previewCue and uses Wave Editor selection for Taktometer mask bounds
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  assert.match(labSrc, /previewCue:\s*\{\s*get:\s*\(\)\s*=>\s*__xenPreviewCue\.get\(\)/, 'lab.js passes __xenPreviewCue into Wave Editor attach/update');
  assert.match(labSrc, /const\s+activeMask\s*=\s*\(?\s*waveActive\s*&&\s*waveEd\?\.doc\s*&&\s*waveEd\.doc\.selection\.end\s*>\s*waveEd\.doc\.selection\.start\s*\)?/, 'lab.js uses active Wave Editor mask bounds in Taktometer');

  detach();
});

test('UX 2: Donor pre-selection Play button auditions library donor WITHOUT selecting it, toggles Stop, and shows Play button before donor name', async () => {
  const startedSources = [];
  let stoppedCount = 0;
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.destination = {}; }
    resume() { return Promise.resolve(); }
    createBuffer(nCh, len, sr) {
      const chs = Array.from({ length: nCh }, () => new Float32Array(len));
      return {
        numberOfChannels: nCh,
        length: len,
        sampleRate: sr,
        getChannelData: i => chs[i],
        copyToChannel(src, i) { chs[i].set(src); },
      };
    }
    createBufferSource() {
      const src = {
        buffer: null,
        onended: null,
        connect() {},
        disconnect() {},
        start(when, offset, dur) { startedSources.push({ when, offset, dur, buf: this.buffer }); },
        stop() { stoppedCount++; },
      };
      return src;
    }
  }

  const sr = 16000;
  const libItem = { id: 'don-harp-1', name: 'Glass Harp Loop', tags: ['bell'], durationSec: 1.0 };
  const libDonorSource = makeSourceAsset('don-harp-1', 'Glass Harp Loop', sr, 1.0, 520);
  let loadLibCalls = 0;

  const { win } = loadWaveHarness({
    AudioContext: FakeAudioContext,
    __XenDonorAccess: {
      list: async () => [libItem],
      load: async id => { loadLibCalls++; return id === 'don-harp-1' ? { id, name: 'Glass Harp Loop', source: libDonorSource } : null; },
      active: () => null,
      lastId: () => null,
    },
  });

  const ed = {
    options: { detailCanvas: makeEl('canvas') },
    overlay: makeEl('div'),
    keysOn: false,
    doc: { sampleRate: sr, frames: sr, channels: [makeSine(sr, sr, 220)], selection: { start: 0, end: sr }, revision: 0 },
    setViewMode() {},
    setStatus() {},
    closeMenu() {},
    stop() {},
    paintStatus() {},
    renderView() {},
    frameRange: () => ({ start: 0, end: sr }),
  };

  const paint = win.__XenSpectralPaint.create(ed);
  paint.donorLib = [libItem];
  paint.buildDonorGroup();
  paint.fillDonorSelect();

  assert.equal(paint.donorSlot, null, 'No donor active before preview');

  // 1) Audition donor BEFORE choosing it!
  await paint.previewDonor('lib:don-harp-1');
  assert.equal(loadLibCalls, 1, 'Loads donor audio from Donor Library for audition');
  assert.equal(startedSources.length, 1, 'Starts WebAudio playback of donor sample');
  assert.equal(paint.donorPreviewKey, 'lib:don-harp-1', 'Tracks currently auditioning donor key');
  assert.equal(paint.donorSlot, null, 'Auditioning does NOT mutate/activate paint.donorSlot');

  // 2) Clicking Play again on the same donor toggles Stop cleanly
  await paint.previewDonor('lib:don-harp-1');
  assert.equal(stoppedCount, 1, 'Second click stops active donor preview');
  assert.equal(paint.donorPreviewKey, null, 'Preview key cleared after stop');

  // 3) Popover lists a Play button BEFORE each donor name
  paint.toggleDonorPopover();
  assert.ok(paint.donorPopover, 'Donor popover opens on picker click');
  const rows = paint.donorPopover.querySelectorAll('.xwe-donor-pop-row');
  assert.equal(rows.length, 1, 'Popover renders Donor Library entry');
  const firstChild = rows[0].children[0];
  const secondChild = rows[0].children[1];
  assert.equal(firstChild.getAttribute('data-xwe-donor-row-preview'), 'lib:don-harp-1', 'Play button comes FIRST before donor name');
  assert.equal(secondChild.getAttribute('data-xwe-donor-row-pick'), 'lib:don-harp-1', 'Donor name pick button follows Play button');
  assert.match(secondChild.textContent, /Glass Harp Loop/);

  // 4) DonorLibraryPanel source also renders a Play/Stop button directly before each name
  const donorLibSrc = fs.readFileSync('src/storage/01_donor_library.js', 'utf8');
  assert.match(donorLibSrc, /data-donor-row-play/, 'DonorLibraryPanel renders pre-name row play button');

  paint.dispose();
});

test('UX 3 & 4: Enlarged Loop Mask header tool buttons AND seamless auto-commit on Apply Live Room Grid & Edit actions (no Open spectral strokes dead-end)', async () => {
  // Check enlarged button sizes in CSS
  const css = fs.readFileSync('styles/post-oct/071-xen-wave-editor-w01-css.css', 'utf8');
  assert.match(css, /\.xwe-paint-tool\{[^}]*width:32px;height:32px/, 'Loop Mask header tool buttons enlarged to 32x32px');

  // Test Apply Live Room Grid auto-commits open spectral strokes AND preserves FX chain (no blocker!)
  const sr = 16000;
  const { win } = loadWaveHarness({
    __XenLiveGrid: {
      snapshot: () => ({
        tuningLabel: '12-EDO',
        modeLabel: 'Major',
        period: 1200,
        steps: [0, 200, 400, 500, 700, 900, 1100],
        allowed: [0, 200, 400, 500, 700, 900, 1100],
        bypassed: false,
      }),
    },
    __XenLazyLoader: {
      loadChunk: () => ({
        MAX_SEC: 60,
        run: async () => ({ tonal: { none: false, root: { hz: 220, name: 'A3', confidence: 0.92 } } }),
      }),
    },
  });

  const source = makeSourceAsset('src-grid', 'Synth.wav', sr, 1.5, 260);
  const detailCanvas = makeEl('canvas');
  const overviewCanvas = makeEl('canvas');
  const detailHost = makeEl('div');
  const overviewHost = makeEl('div');
  detailHost.append(detailCanvas);
  overviewHost.append(overviewCanvas);

  const commits = [];
  const statuses = [];
  const detach = win.__XenWaveUIW01.attach({
    detailCanvas,
    overviewCanvas,
    source,
    selection: { fineLoopRange: { startSec: 0.1, durationSec: 1.2 }, detailViewport: { startSec: 0, durationSec: 1.5 } },
    onCommit(res) { commits.push(res); },
    onSelection() {},
    onViewChange() {},
  });
  const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
  assert.ok(ed, 'Wave Editor attaches cleanly');
  ed.open();
  if (!ed.paint) {
    ed.paint = win.__XenSpectralPaint.create(ed);
    ed.paint.mount();
  }
  const origSetStatus = ed.setStatus.bind(ed);
  ed.setStatus = (msg, ms) => { statuses.push(String(msg || '')); origSetStatus(msg, ms); };

  // Add an unapplied FX stage AND mark spectral paint genuinely dirty via session + undoStack (getter: activeStrokeCount() > 0)!
  ed.nodes = [{ id: 'fx-eq', type: 'eq', enabled: true, params: { low: 3 }, targetRange: { start: 0, end: ed.doc.frames }, channels: 'all' }];
  ed.paint.session = { id: 1, lay: { frames: 8 } };
  ed.paint.undoStack = [{ cols: [0], before: new Map(), after: new Map(), c0: 0, c1: 0 }];
  assert.equal(ed.paint.dirty, true, 'SpectralPaint.dirty getter is genuinely true when strokes exist');
  let paintApplyCalls = 0;
  let paintBlockedCalls = 0;
  ed.paint.blocked = () => { paintBlockedCalls++; };
  ed.paint.apply = async () => {
    paintApplyCalls++;
    ed.paint.undoStack = [];
    ed.paint.redoStack = [];
    // Simulate committing spectral paint into doc revision 1
    const nextDoc = win.__XenWaveCoreW01.commitRender(ed.doc, {
      documentId: ed.doc.id,
      revision: ed.doc.revision,
      channels: [makeSine(ed.doc.frames, sr, 280)],
      sampleRate: sr,
      selection: { ...ed.doc.selection },
    }, { label: 'Spectral paint (1 stroke)' });
    await ed.publish(nextDoc, 'Spectral paint (1 stroke)', { preserveChain: true });
    return true;
  };
  ed.paint.runGridWorker = async ({ a, b }) => ({
    channels: [makeSine(b - a, sr, 261.63)],
    stats: { moved: 4, notes: 5, meanAbs: 14 },
  });

  // Click Apply Live Room Grid! Must auto-commit spectral paint first, then apply Live Room Grid, NEVER block, and preserve FX chain!
  await ed.paint.applyLiveGrid();
  assert.equal(paintBlockedCalls, 0, 'Apply Live Room Grid must NEVER block with Open spectral strokes');
  assert.equal(paintApplyCalls, 1, 'Apply Live Room Grid automatically commits open spectral strokes first');
  assert.equal(ed.paint.dirty, false, 'Open spectral strokes are committed');
  assert.equal(ed.nodes.length, 1, 'FX chain stages are preserved across Apply Live Room Grid');
  assert.ok(ed.doc.revision >= 2, `Both spectral paint and Live Room Grid created clean Undo revisions (got ${ed.doc.revision}, statuses=${JSON.stringify(statuses)})`);
  assert.ok(!statuses.some(s => /Clear them first|Apply Spectral or Clear/i.test(s)), 'No dead-end Open spectral strokes blocker shown');
  assert.ok(statuses.some(s => /Live Room grid applied/i.test(s)), 'Live Room grid applied cleanly');

  // Also test runEdit('reverse') auto-commits dirty spectral strokes cleanly without blocking (when no draft FX chain is pending)
  ed.nodes = [];
  ed.paint.session = { id: 2, lay: { frames: 8 } };
  ed.paint.undoStack = [{ cols: [1], before: new Map(), after: new Map(), c0: 1, c1: 1 }];
  assert.equal(ed.paint.dirty, true);
  await ed.runEdit('reverse');
  assert.equal(paintBlockedCalls, 0, 'Edit actions must NEVER block on open spectral strokes');
  assert.equal(paintApplyCalls, 2, 'Edit action auto-commits open spectral strokes before running edit');
  assert.equal(ed.paint.dirty, false);

  detach();
});
