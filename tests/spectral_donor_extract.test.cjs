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
    innerHTML: '',
    title: '',
    value: '',
    placeholder: '',
    hidden: false,
    disabled: false,
    attributes: new Map(),
    children,
    get options() {
      const out = [];
      const walk = node => {
        for (const ch of (node.children || [])) {
          if (ch.tagName === 'OPTION') out.push(ch);
          else walk(ch);
        }
      };
      walk(el);
      return out;
    },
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
    querySelector(sel) {
      return el.querySelectorAll(sel)[0] || null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = node => {
        if (!node || typeof node !== 'object') return;
        if (sel === 'button' && node.tagName === 'BUTTON') out.push(node);
        else if (sel === '[data-xwe-paint-tool]' && node.dataset?.xwePaintTool) out.push(node);
        else if (sel === '[data-xwe-tip]' && node.dataset?.xweTip) out.push(node);
        for (const ch of (node.children || [])) walk(ch);
      };
      walk(el);
      return out;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 400, right: 800, bottom: 400 }; },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(evt) {
      for (const fn of [...(listeners.get(evt.type) || [])]) fn(evt);
      return true;
    },
    getContext() {
      return {
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {},
        beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, ellipse() {}, rect() {}, roundRect() {},
        fill() {}, stroke() {}, setLineDash() {}, drawImage() {}, fillText() {},
        createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
        putImageData() {},
        measureText(t) { return { width: String(t).length * 6 }; },
      };
    },
  };
  return el;
}

function loadSpectralRuntime(donorAccess) {
  const winListeners = new Map();
  const docObj = {
    documentElement: makeElement('html'),
    body: makeElement('body'),
    activeElement: null,
    createElement: tag => makeElement(tag),
    addEventListener() {},
    removeEventListener() {},
  };
  class CustomEventPolyfill {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  }
  class EventPolyfill {
    constructor(type) { this.type = type; }
  }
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
    Event: EventPolyfill,
    performance: { now: () => Date.now() },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    document: docObj,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
    __XenDonorAccess: donorAccess || null,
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
  return sandbox;
}

/** Goertzel single-frequency RMS magnitude over the middle 60% of a signal (avoids edge fades). */
function toneEnergy(samples, sr, hz) {
  const n0 = Math.floor(samples.length * 0.2);
  const n1 = Math.floor(samples.length * 0.8);
  const N = Math.max(1, n1 - n0);
  let re = 0, im = 0;
  const w = 2 * Math.PI * hz / sr;
  for (let i = n0; i < n1; i++) {
    const ph = w * i;
    re += samples[i] * Math.cos(ph);
    im += samples[i] * Math.sin(ph);
  }
  return Math.hypot(re, im) / N;
}

function rms(samples) {
  let s = 0;
  for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
  return Math.sqrt(s / Math.max(1, samples.length));
}

test('extractRegion (rect) surgically isolates 1200 Hz from 250 Hz and respects mono vs stereo', () => {
  const sb = loadSpectralRuntime();
  const core = sb.__XenSpectralPaintCore;
  assert.ok(typeof core.extractRegion === 'function', 'extractRegion must be exported on __XenSpectralPaintCore');

  const sr = 48000;
  const frames = Math.round(sr * 0.6);
  const left = new Float32Array(frames);
  const right = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    const low = 0.35 * Math.sin(2 * Math.PI * 250 * t);
    const hi = 0.35 * Math.sin(2 * Math.PI * 1200 * t);
    left[i] = low + hi;
    right[i] = low + 0.25 * hi; /* 1200 Hz panned strongly left */
  }
  const a = Math.round(sr * 0.1);
  const b = Math.round(sr * 0.5);
  const u0 = core.hzToU(900, sr);
  const u1 = core.hzToU(1600, sr);

  const monoRes = core.extractRegion({ start: 0, channels: [left, right] }, sr, a, b, { kind: 'rect', u0, u1 }, { soft: 0.15, mono: true });
  assert.equal(monoRes.empty, false);
  assert.equal(monoRes.channels.length, 1, 'mono: true must output 1 channel');
  assert.equal(monoRes.channels[0].length, b - a);
  const eHi = toneEnergy(monoRes.channels[0], sr, 1200);
  const eLo = toneEnergy(monoRes.channels[0], sr, 250);
  const sepDb = 20 * Math.log10((eHi + 1e-12) / (eLo + 1e-12));
  assert.ok(sepDb > 22, `Expected >22 dB separation of 1200 Hz over 250 Hz, got ${sepDb.toFixed(1)} dB`);

  const stereoRes = core.extractRegion({ start: 0, channels: [left, right] }, sr, a, b, { kind: 'rect', u0, u1 }, { soft: 0.15, mono: false });
  assert.equal(stereoRes.empty, false);
  assert.equal(stereoRes.channels.length, 2, 'mono: false must preserve stereo channels');
  const ratio = rms(stereoRes.channels[0]) / Math.max(1e-9, rms(stereoRes.channels[1]));
  assert.ok(ratio > 3.0 && ratio < 5.0, `Expected ~4:1 L/R panning preserved for 1200 Hz, got ${ratio.toFixed(2)}`);
});

test('extractRegion (freehand lasso) isolates a rising diagonal chirp while suppressing a low hum', () => {
  const sb = loadSpectralRuntime();
  const core = sb.__XenSpectralPaintCore;

  const sr = 48000;
  const frames = Math.round(sr * 0.8);
  const sig = new Float32Array(frames);
  const fStart = 500, fEnd = 1500;
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    const dur = frames / sr;
    const phaseChirp = 2 * Math.PI * (fStart * t + 0.5 * ((fEnd - fStart) / dur) * t * t);
    sig[i] = 0.35 * Math.sin(phaseChirp) + 0.35 * Math.sin(2 * Math.PI * 180 * t);
  }
  const a = Math.round(sr * 0.1);
  const b = Math.round(sr * 0.7);
  /* Trace a diagonal corridor tightly following the chirp (500..1500 Hz) */
  const pts = [];
  const steps = 10;
  const fAt = frac => fStart + (fEnd - fStart) * (0.125 + 0.75 * frac);
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    pts.push({ frame: a + frac * (b - a), u: core.hzToU(fAt(frac) * 1.25, sr) });
  }
  for (let i = steps; i >= 0; i--) {
    const frac = i / steps;
    pts.push({ frame: a + frac * (b - a), u: core.hzToU(fAt(frac) * 0.8, sr) });
  }

  const res = core.extractRegion({ start: 0, channels: [sig] }, sr, a, b, { kind: 'lasso', points: pts }, { soft: 0.2, mono: true });
  assert.equal(res.empty, false);
  const totalRms = rms(res.channels[0]);
  const humRms = toneEnergy(res.channels[0], sr, 180);
  const sepDb = 20 * Math.log10((totalRms + 1e-12) / (humRms + 1e-12));
  assert.ok(totalRms > 0.15, `Expected strong isolated chirp RMS, got ${totalRms.toFixed(4)}`);
  assert.ok(sepDb > 22, `Expected >22 dB suppression of 180 Hz hum outside lasso, got ${sepDb.toFixed(1)} dB`);

  /* Tracing a silent high-frequency region must return empty: true */
  const silentPts = [
    { frame: a, u: core.hzToU(6000, sr) },
    { frame: b, u: core.hzToU(6000, sr) },
    { frame: b, u: core.hzToU(9000, sr) },
    { frame: a, u: core.hzToU(9000, sr) },
  ];
  const emptyRes = core.extractRegion({ start: 0, channels: [sig] }, sr, a, b, { kind: 'lasso', points: silentPts }, { soft: 0.1, mono: true });
  assert.equal(emptyRes.empty, true, 'Silent band outside any audio energy must report empty: true');
});

test('SpectralPaint pairs DNA Extract and DNA Brush, loads extracted PCM, saves to Library, and activates in Forge', async () => {
  const savedCalls = [];
  const activatedCalls = [];
  const donorAccess = {
    list: () => [],
    active: () => null,
    load: async () => null,
    subscribe: () => () => {},
    save: async (name, payload) => {
      savedCalls.push({ name, payload });
      return { id: 'lib-1', label: name };
    },
    activate: async (name, payload) => {
      activatedCalls.push({ name, payload });
      return { id: 'forge-1', label: name };
    },
  };

  const sb = loadSpectralRuntime(donorAccess);
  const api = sb.__XenSpectralPaint;
  assert.ok(api.TOOLS.includes('donorExtract'), 'TOOLS must include donorExtract');
  assert.ok(api.TOOLS.includes('donor'), 'TOOLS must include donor');
  assert.equal(api.TOOLS.indexOf('donorExtract') + 1, api.TOOLS.indexOf('donor'), 'DNA Extract must sit directly before DNA Brush');

  const sr = 48000;
  const frames = Math.round(sr * 0.6);
  const ch = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    ch[i] = 0.4 * Math.sin(2 * Math.PI * 1000 * t) + 0.4 * Math.sin(2 * Math.PI * 220 * t);
  }
  const detailCanvas = makeElement('canvas');
  const overlay = makeElement('div');
  const editor = {
    overlay,
    doc: {
      id: 'doc-1',
      revision: 1,
      sampleRate: sr,
      frames,
      channels: [ch],
      viewport: { start: 0, end: frames },
      selection: { start: Math.round(sr * 0.1), end: Math.round(sr * 0.4) },
    },
    channel: 'all',
    freqView: { lo: 0, hi: 1 },
    activeWorkspace: 'main',
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument: () => false,
  };

  const sp = api.create(editor);
  sp.bar = sp.buildParams();
  sp.toolsEl = sp.buildTools();

  /* Keyboard shortcuts: Shift+U → DNA Extract, U → DNA Brush */
  let prevented = false;
  assert.equal(sp.handleKey({ key: 'U', shiftKey: true, ctrlKey: false, metaKey: false, altKey: false, preventDefault() { prevented = true; } }), true);
  assert.equal(prevented, true);
  assert.equal(sp.tool, 'donorExtract');
  assert.equal(sp.handleKey({ key: 'u', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} }), true);
  assert.equal(sp.tool, 'donor');

  /* Switch to DNA Extract and perform a freehand lasso isolation around 1000 Hz */
  sp.setTool('donorExtract');
  const core = sb.__XenSpectralPaintCore;
  const lasso = {
    lane: 0,
    points: [
      { frame: sr * 0.1, u: core.hzToU(750, sr) },
      { frame: sr * 0.5, u: core.hzToU(750, sr) },
      { frame: sr * 0.5, u: core.hzToU(1350, sr) },
      { frame: sr * 0.1, u: core.hzToU(1350, sr) },
    ],
  };
  assert.equal(sp.captureDonorLasso(lasso), true);
  assert.ok(sp.donorSlot, 'Lasso extraction must auto-arm donorSlot for DNA Brush');
  const extracted = sp.donors.get(sp.donorSlot);
  assert.equal(extracted.kind, 'song');
  assert.ok(extracted.band && Number.isFinite(extracted.band.lo) && Number.isFinite(extracted.band.hi),
    'DNA-BAND-01 preserves narrow-band {lo, hi} bounds so Texture/Resonance do not pull down silent outside-band partials');
  assert.ok(extracted.band.lo >= 650 && extracted.band.lo <= 850, `Expected band.lo near 750 Hz, got ${extracted.band.lo}`);
  assert.ok(extracted.band.hi >= 1200 && extracted.band.hi <= 1500, `Expected band.hi near 1350 Hz, got ${extracted.band.hi}`);
  assert.equal(extracted.isolated, true);
  assert.equal(sp.lastExtractShape?.kind, 'lasso');
  const sepDb = 20 * Math.log10((toneEnergy(extracted.channels[0], sr, 1000) + 1e-12) / (toneEnergy(extracted.channels[0], sr, 220) + 1e-12));
  assert.ok(sepDb > 20, `Extracted DNA Brush PCM must have >20 dB isolation, got ${sepDb.toFixed(1)} dB`);

  sp.extractFitBtn.dispatchEvent({type:'click'});
  assert.equal(sp.tool,'donor');
  assert.equal(sp.donorFit.hidden,false);
  const reverse=sp.donorFit.children.find(el=>el.textContent==='Reverse');
  reverse.dispatchEvent({type:'click'});
  const session={fields:{['dn:'+extracted.slot+':fuse']:[]},id:1,skelId:1,skel:{}};
  const cfg=sp.donorCfg(session)[extracted.slot];
  assert.deepEqual([cfg.timing,cfg.fitFrom,cfg.fitTo],['fit',1,0]);
  assert.equal(sp.donors.get(extracted.slot).channels[0],extracted.channels[0]);
  sp.setTool('donorExtract');
  editor.doc.selection={start:sr*.3,end:sr*.31};
  assert.equal(sp.captureDonorFromMask(),false,'short mask must never capture the song intro');
  assert.equal(sp.donorSlot,extracted.slot);

  /* Rename and save isolated PCM to Donor Library */
  sp.extractNameInput.value = 'Glass Bell 1kHz';
  await sp.saveDonorToLibrary();
  assert.equal(savedCalls.length, 1);
  assert.equal(savedCalls[0].name, 'Glass Bell 1kHz');
  assert.equal(savedCalls[0].payload.sampleRate, sr);
  assert.equal(savedCalls[0].payload.channels[0].length, extracted.channels[0].length);

  /* Activate directly in Forge Carrier Donor without losing the local DNA Brush slot */
  const slotBefore = sp.donorSlot;
  await sp.activateDonorInForge();
  assert.equal(activatedCalls.length, 1);
  assert.equal(activatedCalls[0].name, 'Glass Bell 1kHz');
  assert.equal(sp.donorSlot, slotBefore, 'Activating in Forge must keep the extracted slot armed in DNA Brush');
});

test('02_donor_routing_and_hearing.js exposes activate() and notifies Donor Library listeners on save()', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src/forge/ui/02_donor_routing_and_hearing.js'), 'utf8');
  assert.match(src, /xensonar:donor-library-changed/, 'save() must dispatch xensonar:donor-library-changed');
  assert.match(src, /async activate\s*\(/, '__XenDonorAccess must expose async activate() for direct Forge Carrier Donor loading');
  assert.match(src, /setSpectralEmbodimentSourceAsset/, 'activate() must update the Forge spectral embodiment source asset');
});

test('Desktop Hi-Res Extract Timbre: prepDonor harmonic-comb f0, 30s Desktop cap, XEXT v1 encoding, and /__xen_dsp_extract async upgrade awaited by save/activate', async () => {
  /* 1. Verify prepDonor highRes harmonic-comb f0 refinement vs standard browser mode */
  const sbBrowser = loadSpectralRuntime();
  const core = sbBrowser.__XenSpectralPaintCore;
  const sr = 48000;
  const frames = Math.round(sr * 0.5);
  const sig = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    const t = i / sr;
    sig[i] =
      0.35 * Math.sin(2 * Math.PI * 220 * t) +
      0.28 * Math.sin(2 * Math.PI * 440 * t) +
      0.22 * Math.sin(2 * Math.PI * 660 * t) +
      0.16 * Math.sin(2 * Math.PI * 880 * t) +
      0.12 * Math.sin(2 * Math.PI * 1100 * t);
  }
  const stdDonor = core.prepDonor({ start: 0, channels: [sig] }, sr, null, { highRes: false });
  const hiDonor = core.prepDonor({ start: 0, channels: [sig] }, sr, null, { highRes: true });
  assert.equal(stdDonor.hiRes, false);
  assert.equal(hiDonor.hiRes, true);
  assert.ok(Math.abs(hiDonor.refHz - 220) < 0.35, `Expected Hi-Res harmonic-comb refHz near 220 Hz, got ${hiDonor.refHz}`);

  /* 2. Verify Desktop SpectralPaint 30s cap, XEXT v1 payload encoding, and awaited /__xen_dsp_extract upgrade */
  const savedCalls = [];
  const activatedCalls = [];
  const donorAccess = {
    list: () => [],
    active: () => null,
    load: async () => null,
    subscribe: () => () => {},
    save: async (name, payload) => { savedCalls.push({ name, payload }); return { id: 'lib-hi', label: name }; },
    activate: async (name, payload) => { activatedCalls.push({ name, payload }); return { id: 'forge-hi', label: name }; },
  };
  const sbDesk = loadSpectralRuntime(donorAccess);
  sbDesk.ArrayBuffer = ArrayBuffer;
  sbDesk.DataView = DataView;
  sbDesk.__XenDesktop = { isDesktop: true, token: 'tok-xext-42' };

  const fetchCalls = [];
  let releaseNative = null;
  const nativeGate = new Promise(resolve => { releaseNative = resolve; });
  const expectedFrames = Math.round(sr * 0.4);
  const upgradedPcm = new Float32Array(expectedFrames);
  upgradedPcm.fill(0.42);
  sbDesk.fetch = async (url, init) => {
    fetchCalls.push({ url, headers: init?.headers || {}, body: init?.body });
    await nativeGate;
    const hdrs = new Map([
      ['x-xen-engine', 'native-cpp'],
      ['x-xen-channels', '1'],
      ['x-xen-frames', String(expectedFrames)],
      ['x-xen-empty', '0'],
    ]);
    return {
      ok: true,
      status: 200,
      headers: { get: k => hdrs.get(String(k).toLowerCase()) || null },
      arrayBuffer: async () => upgradedPcm.buffer.slice(0),
    };
  };

  const detailCanvas = makeElement('canvas');
  const overlay = makeElement('div');
  const editor = {
    overlay,
    doc: {
      id: 'doc-hi',
      revision: 1,
      sampleRate: sr,
      frames,
      channels: [sig],
      viewport: { start: 0, end: frames },
      selection: { start: Math.round(sr * 0.05), end: Math.round(sr * 0.45) },
    },
    channel: 'all',
    freqView: { lo: 0, hi: 1 },
    activeWorkspace: 'main',
    options: { detailCanvas, onViewChange() {} },
    setStatus() {},
    canUndoDocument: () => false,
  };

  const spBrowser = sbBrowser.__XenSpectralPaint.create(editor);
  assert.equal(spBrowser.donorMaxSec(), 12, 'Browser donor max duration must remain 12 s');

  const sp = sbDesk.__XenSpectralPaint.create(editor);
  assert.equal(sp.donorMaxSec(), 30, 'Desktop donor max duration must expand to 30 s');
  sp.bar = sp.buildParams();
  sp.toolsEl = sp.buildTools();
  sp.setTool('donorExtract');

  const deskCore = sbDesk.__XenSpectralPaintCore;
  const lasso = {
    lane: 0,
    points: [
      { frame: Math.round(sr * 0.05), u: deskCore.hzToU(180, sr) },
      { frame: Math.round(sr * 0.45), u: deskCore.hzToU(180, sr) },
      { frame: Math.round(sr * 0.45), u: deskCore.hzToU(1300, sr) },
      { frame: Math.round(sr * 0.05), u: deskCore.hzToU(1300, sr) },
    ],
  };

  /* Synchronous capture returns true immediately while launching native /__xen_dsp_extract upgrade */
  assert.equal(sp.captureDonorLasso(lasso), true);
  assert.equal(fetchCalls.length, 1, 'Desktop captureDonorLasso must POST to /__xen_dsp_extract');
  assert.equal(fetchCalls[0].url, '/__xen_dsp_extract');
  assert.equal(fetchCalls[0].headers['x-xen-token'], 'tok-xext-42');

  /* Verify XEXT v1 little-endian binary header */
  const ab = fetchCalls[0].body;
  assert.ok(ab instanceof ArrayBuffer && ab.byteLength > 56);
  const u8 = new Uint8Array(ab);
  const dv = new DataView(ab);
  assert.equal(String.fromCharCode(u8[0], u8[1], u8[2], u8[3]), 'XEXT');
  assert.equal(dv.getUint32(4, true), 1, 'XEXT version must be 1');
  const flags = dv.getUint32(8, true);
  assert.ok((flags & 8) !== 0, 'XEXT flags must set bit3 (threeBand 8192/4096/512)');
  assert.ok((flags & 4) !== 0, 'XEXT flags must set bit2 (lasso)');
  assert.equal(dv.getUint32(12, true), 1, 'channel count');
  assert.equal(dv.getFloat64(16, true), sr, 'sample rate');
  assert.equal(dv.getUint32(52, true), 4, 'lasso vertex count');

  /* saveDonorToLibrary must await the in-flight native 3-band upgrade before saving */
  sp.extractNameInput.value = 'Desktop Hi-Res Bell';
  const savePromise = sp.saveDonorToLibrary();
  await Promise.resolve();
  assert.equal(savedCalls.length, 0, 'saveDonorToLibrary must wait for in-flight native 3-band PCM');

  releaseNative();
  await savePromise;

  const d = sp.donors.get(sp.donorSlot);
  assert.equal(d.hiRes, true);
  assert.equal(d.nativeEngine, 'cpp20-3band');
  assert.equal(savedCalls.length, 1);
  assert.ok(Math.abs(savedCalls[0].payload.channels[0][100] - 0.42) < 1e-6, 'Saved Donor Library PCM must be the upgraded native 3-band PCM');

  await sp.activateDonorInForge();
  assert.equal(activatedCalls.length, 1);
  assert.ok(Math.abs(activatedCalls[0].payload.channels[0][100] - 0.42) < 1e-6, 'Forge Carrier Donor PCM must be the upgraded native 3-band PCM');
});

