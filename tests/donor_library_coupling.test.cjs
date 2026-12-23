const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeEl(tag, attrs = {}) {
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(),
    attrs: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    dataset: {},
    style: {},
    children: [],
    parentElement: null,
    hidden: false,
    disabled: false,
    value: '',
    textContent: '',
    innerHTML: '',
    selectedIndex: 0,
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'value') this.value = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        this.dataset[camel] = String(v);
      }
    },
    getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
    dispatch(ev, payload = {}) { for (const fn of [...(listeners[ev] || [])]) fn(payload); },
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        n.parentElement = this;
        this.children.push(n);
      }
    },
    prepend(n) { if (n) { n.parentElement = this; this.children.unshift(n); } },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
    remove() {},
    blur() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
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
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

function loadSpectralPaint(windowStub) {
  const code = require('./helpers/load_section.cjs').readSpaintMain();
  const coreCode = fs.readFileSync('src/post-oct/015d-xen-wave-spaint-core-w01.js', 'utf8');
  const ctx = {
    window: windowStub,
    globalThis: windowStub,
    document: { createElement: tag => makeEl(tag) },
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Promise,
    Error,
    Float32Array,
    Float64Array,
    Int32Array,
    Uint8Array,
    Uint8ClampedArray,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Date,
    performance: { now: () => Date.now() },
    Event: class Event { constructor(type) { this.type = type; } },
  };
  ctx.window.document = ctx.document;
  ctx.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  ctx.window.__XenFFT = ctx.__XenFFT;
  vm.runInNewContext(coreCode, ctx);
  vm.runInNewContext(code, ctx);
  return windowStub.__XenSpectralPaint;
}

function makeWindow() {
  const listeners = {};
  return {
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
    dispatchEvent(ev) { for (const fn of [...(listeners[ev.type] || [])]) fn(ev); },
    listenerCount(type) { return (listeners[type] || []).length; },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
  };
}

function makeEditor() {
  return {
    options: { detailCanvas: makeEl('canvas') },
    overlay: makeEl('div'),
    keysOn: false,
    doc: { sampleRate: 44100, frames: 44100, channels: [new Float32Array(44100)] },
    setViewMode() {},
    setStatus() {},
    closeMenu() {},
  };
}

test('SpectralPaint populates Choose a donor from Donor Library and live-updates on donor-library-changed', async () => {
  const win = makeWindow();
  let library = [
    { id: 'd1', name: 'Bronze Bell', favorite: true, sourceLabel: 'bell.wav' },
    { id: 'd2', name: 'Glass Drone', favorite: false, sourceLabel: 'drone.wav' },
  ];
  let openCount = 0;
  win.__XenDonorAccess = {
    list: async () => [...library],
    load: async () => null,
    lastId: () => 'd2',
    active: () => null,
    subscribe: () => () => {},
    openLibrary: () => { openCount++; },
  };

  const api = loadSpectralPaint(win);
  const paint = api.create(makeEditor());
  paint.mount();
  paint.setTool('donor');
  await new Promise(r => setTimeout(r, 15));

  const texts = paint.donorSelect.options.map(o => o.textContent);
  assert.ok(texts.includes('★ Bronze Bell'), 'favorite marker shown');
  assert.ok(texts.includes('● Glass Drone'), 'lastId marker shown');

  // Click Library button -> dispatches canonical openLibrary
  paint.donorLibBtn.dispatch('click');
  assert.equal(openCount, 1);

  // Sync aria-pressed when canonical Donor Library opens/closes
  win.dispatchEvent({ type: 'xensonar:forge:donor-library-state', detail: { open: true } });
  assert.equal(paint.donorLibBtn.getAttribute('aria-pressed'), 'true');

  // Mutating Donor Library notifies SpectralPaint live
  library = [...library, { id: 'd3', name: 'Cello Harmonics', favorite: false, sourceLabel: 'cello.wav' }];
  win.dispatchEvent({ type: 'xensonar:donor-library-changed' });
  await new Promise(r => setTimeout(r, 15));

  const updated = paint.donorSelect.options.map(o => o.textContent);
  assert.ok(updated.includes('Cello Harmonics'), 'new Donor Library entry appears automatically');
  paint.dispose();
  assert.equal(win.listenerCount('xensonar:donor-library-changed'), 0);
  assert.equal(win.listenerCount('xensonar:forge:donor-library-state'), 0);
});

test('Use as Donor (library entry) immediately binds and selects active donor without redundant load()', async () => {
  const win = makeWindow();
  const subs = new Set();
  let active = null;
  let loadCalls = 0;
  const pcm = new Float32Array(22050).fill(0.25);

  win.__XenDonorAccess = {
    list: async () => [{ id: 'lib1', name: 'Warm Cello', favorite: false, sourceLabel: 'cello.wav' }],
    load: async () => { loadCalls++; throw new Error('should not reload PCM already in active Forge donor'); },
    lastId: () => active?.id || null,
    active: () => active,
    subscribe: fn => { subs.add(fn); return () => subs.delete(fn); },
    openLibrary: () => {},
  };

  const api = loadSpectralPaint(win);
  const paint = api.create(makeEditor());
  paint.mount();
  paint.setTool('donor');
  await new Promise(r => setTimeout(r, 15));
  assert.equal(paint.donorSlot, null);

  // User clicks "Use as Donor" in Donor Library -> Vt + routing emit
  active = {
    id: 'lib1',
    key: 'lib:lib1',
    sourceRevision: 3,
    name: 'cello',
    startSec: 0,
    durationSec: 0.5,
    source: { sampleRate: 44100, channelCount: 1, monoSamples: pcm, fileName: 'cello.wav', importStartSec: 0, importDurationSec: 0.5 },
  };
  for (const fn of subs) fn(active);
  await new Promise(r => setTimeout(r, 15));

  assert.equal(loadCalls, 0, 'uses PCM directly from Vt without duplicate IndexedDB load');
  assert.equal(paint.donorSlot, 'lib_lib1');
  assert.equal(paint.donorSelect.value, 'lib:lib1');
  const activeOpt = paint.donorSelect.options.find(o => o.value === 'lib:lib1');
  assert.equal(activeOpt.textContent, '● Warm Cello');
  paint.dispose();
  assert.equal(subs.size, 0, 'unsubscribed cleanly on dispose');
});

test('Use as Donor on a Sample Library item or Extract Timbre binds cleanly to Active in Forge', async () => {
  const win = makeWindow();
  const subs = new Set();
  const pcm = new Float32Array(11025).fill(0.5);
  let active = {
    id: 'melodic-sample:s99',
    key: 'lib:melodic-sample:s99',
    sourceRevision: 1,
    name: 'Kalimba Pluck',
    startSec: 0,
    durationSec: 0.25,
    source: { sampleRate: 44100, channelCount: 1, monoSamples: pcm, fileName: 'Kalimba Pluck.wav', importStartSec: 0, importDurationSec: 0.25 },
  };

  win.__XenDonorAccess = {
    list: async () => [{ id: 'libA', name: 'Saved Pad', favorite: false, sourceLabel: 'pad.wav' }],
    load: async () => { throw new Error('must not call donorLibrary.load for sample id'); },
    lastId: () => active?.id || null,
    active: () => active,
    subscribe: fn => { subs.add(fn); return () => subs.delete(fn); },
    openLibrary: () => {},
  };

  const api = loadSpectralPaint(win);
  const paint = api.create(makeEditor());
  paint.mount();
  paint.setTool('donor');
  await new Promise(r => setTimeout(r, 15));

  assert.equal(paint.donorSlot, 'forge_active');
  assert.equal(paint.donorSelect.value, 'forge_active');
  assert.ok(paint.donorSelect.options.some(o => o.value === 'forge_active' && o.textContent === '● Kalimba Pluck'));

  // Switching active Forge donor to a saved Donor Library entry prunes stale forge_active
  active = {
    id: 'libA',
    key: 'lib:libA',
    sourceRevision: 2,
    name: 'pad',
    startSec: 0,
    durationSec: 0.25,
    source: { sampleRate: 44100, channelCount: 1, monoSamples: pcm, fileName: 'pad.wav', importStartSec: 0, importDurationSec: 0.25 },
  };
  for (const fn of subs) fn(active);
  await new Promise(r => setTimeout(r, 15));

  assert.equal(paint.donorSlot, 'lib_libA');
  assert.equal(paint.donorSelect.value, 'lib:libA');
  assert.equal(paint.donors.has('forge_active'), false, 'stale forge_active slot removed cleanly');
  paint.dispose();
});

test('createDonorLibrary dispatches xensonar:donor-library-changed on save, favorite, and remove', async () => {
  const code = fs.readFileSync('src/storage/01_donor_library.js', 'utf8');
  const events = [];
  const store = new Map();
  const ctx = {
    window: { dispatchEvent: ev => events.push(ev.type), addEventListener() {}, removeEventListener() {} },
    globalThis: {},
    Event: class Event { constructor(type) { this.type = type; } },
    crypto: { randomUUID: () => 'uuid-1' },
    __f35612Finite: v => Number(v) || 0,
    __f35612MaterialFingerprint: () => 'fp1',
    __F35614AudioRef: { marker: id => ({ __ref: id }), sampleId: id => 'melodic-sample:' + id },
    __XenAssetResolutionV1: { createResolver: () => ({ resolve: async () => ({ asset: {} }) }) },
    __f35612RecordStore: () => ({
      get: async k => store.get(k) || null,
      has: async k => store.has(k),
      put: async r => { store.set(r.id, r); },
      putLarge: async r => { store.set(r.id, r); },
      delete: async k => { store.delete(k); },
      listPrefix: async p => [...store.values()].filter(r => r.id.startsWith(p)),
    }),
    __F3569SampleDonor: { loadLinkedPreset: async () => ({ source: { sourceAsset: {} } }) },
    console, Math, Number, String, Array, Object, Set, Map, Promise, Error, TypeError, JSON, Date, Intl,
  };
  vm.runInNewContext(code + '\nglobalThis.__out = __DonorLibraryF36;', ctx);
  const lib = ctx.globalThis.__out.donorLibrary;
  assert.equal(ctx.globalThis.__XenDonorLibrary, lib);

  const saved = await lib.save('Test Donor', 'tag1', {
    source: { label: 'test.wav', durationSec: 1, sourceAsset: { fileName: 'test.wav', sampleRate: 44100, monoSamples: new Float32Array(100) } },
    selection: { fineLoopRange: { startSec: 0, durationSec: 1 } },
  });
  await lib.favorite(saved.id, true);
  await lib.remove(saved.id);
  assert.deepEqual(events, [
    'xensonar:donor-library-changed',
    'xensonar:donor-library-changed',
    'xensonar:donor-library-changed',
  ]);
});
