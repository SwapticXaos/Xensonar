const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeEl(tag, attrs = {}) {
  const listeners = {};
  const el = {
    tagName: tag.toUpperCase(),
    attrs: {},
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
    setPointerCapture() {},
    releasePointerCapture() {},
    hasPointerCapture() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 180 }; },
    getContext() {
      return {
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
        clearRect() {},
        drawImage() {},
        fillRect() {},
        strokeRect() {},
        beginPath() {},
        moveTo() {},
        lineTo() {},
        arc() {},
        ellipse() {},
        stroke() {},
        fill() {},
        save() {},
        restore() {},
        setLineDash() {},
      };
    },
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

function loadCoreAndPaint(windowStub) {
  const coreCode = fs.readFileSync('src/post-oct/015d-xen-wave-spaint-core-w01.js', 'utf8');
  const paintCode = fs.readFileSync('src/post-oct/015d-xen-wave-spaint-w01.js', 'utf8');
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
    JSON,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Date,
    performance: { now: () => Date.now() },
    Event: class Event { constructor(type) { this.type = type; } },
  };
  ctx.window.document = ctx.document;
  vm.runInNewContext(coreCode, ctx);
  vm.runInNewContext(paintCode, ctx);
  return {
    core: windowStub.__XenSpectralPaintCore,
    paintApi: windowStub.__XenSpectralPaint,
  };
}

function makeWindow() {
  const listeners = {};
  return {
    addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
    removeEventListener(ev, fn) { if (listeners[ev]) listeners[ev] = listeners[ev].filter(f => f !== fn); },
    dispatchEvent(ev) { for (const fn of [...(listeners[ev.type] || [])]) fn(ev); },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: () => 0,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
    __XenWaveDSPW01: {
      registry: () => [
        { type: 'fuzz', label: 'Fuzz', params: { drive: { default: 0.7 }, mix: { default: 1 } } },
        { type: 'gain', label: 'Gain', params: { gainDb: { default: 0 } } },
        { type: 'delay', label: 'Delay', params: { timeMs: { default: 140 }, mix: { default: 0.5 } } },
      ],
      render: async req => ({
        channels: req.channels.map(ch => {
          const out = new Float32Array(ch.length);
          for (let i = 0; i < ch.length; i++) out[i] = Math.tanh(ch[i] * 4);
          return out;
        }),
      }),
    },
  };
}

function synthTone(sr, sec, f0, harmonics = [1], leadSilenceSec = 0, tailSilenceSec = 0) {
  const lead = Math.round(sr * leadSilenceSec);
  const body = Math.round(sr * sec);
  const tail = Math.round(sr * tailSilenceSec);
  const out = new Float32Array(lead + body + tail);
  for (let i = 0; i < body; i++) {
    const t = i / sr;
    const att = Math.min(1, i / Math.max(1, sr * 0.015));
    const rel = Math.min(1, (body - 1 - i) / Math.max(1, sr * 0.03));
    const env = att * rel;
    let v = 0;
    for (let h = 0; h < harmonics.length; h++) {
      v += harmonics[h] * Math.sin(2 * Math.PI * f0 * (h + 1) * t);
    }
    out[lead + i] = v * env * 0.35;
  }
  return out;
}

function bandEnergy(pcm, sr, fLo, fHi) {
  // Simple DFT energy in [fLo, fHi] over middle window
  const N = 2048;
  const off = Math.max(0, Math.floor((pcm.length - N) / 2));
  let sum = 0;
  const kLo = Math.max(1, Math.floor((fLo * N) / sr));
  const kHi = Math.min(N / 2 - 1, Math.ceil((fHi * N) / sr));
  for (let k = kLo; k <= kHi; k++) {
    let re = 0;
    let im = 0;
    const w = (2 * Math.PI * k) / N;
    for (let n = 0; n < N; n++) {
      const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (N - 1));
      const x = pcm[off + n] * win;
      re += x * Math.cos(w * n);
      im -= x * Math.sin(w * n);
    }
    sum += re * re + im * im;
  }
  return sum;
}

test('prepDonor extracts active structure bounds (skipping silence) and separates harmonic vs noise', () => {
  const { core } = loadCoreAndPaint(makeWindow());
  const sr = 22050;
  // 0.15s silence + 0.35s harmonic tone + 0.15s silence
  const harmPcm = synthTone(sr, 0.35, 220, [1.0, 0.7, 0.5, 0.35, 0.2], 0.15, 0.15);
  const D = core.prepDonor({ start: 0, channels: [harmPcm] }, sr);

  assert.ok(D && D.struct, 'prepDonor returns structural analysis');
  assert.ok(D.struct.activeStart >= 2, `leading silence skipped (activeStart=${D.struct.activeStart})`);
  assert.ok(D.struct.activeEnd < D.F - 2, `trailing silence skipped (activeEnd=${D.struct.activeEnd}/${D.F})`);
  assert.ok(D.struct.susEnd >= D.struct.susStart, 'sustain core bounds ordered');
  assert.ok(D.harm && D.noise && D.avgHarm && D.avgNoise, 'harmonic & noise layers extracted');

  let hSum = 0;
  let nSum = 0;
  for (let k = 0; k < core.K; k++) {
    hSum += D.avgHarm[k];
    nSum += D.avgNoise[k];
  }
  assert.ok(hSum > nSum * 1.4, `harmonic tone has dominant harmonic layer (h=${hSum.toFixed(2)}, n=${nSum.toFixed(2)})`);

  // Broadband noise donor should be mostly noise layer
  const noisePcm = new Float32Array(Math.round(sr * 0.4));
  let seed = 1337;
  for (let i = 0; i < noisePcm.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    noisePcm[i] = ((seed / 0xffffffff) * 2 - 1) * 0.3;
  }
  const Dn = core.prepDonor({ start: 0, channels: [noisePcm] }, sr);
  let nhSum = 0;
  let nnSum = 0;
  for (let k = 0; k < core.K; k++) {
    nhSum += Dn.avgHarm[k];
    nnSum += Dn.avgNoise[k];
  }
  assert.ok(nnSum > nhSum * 1.2, `broadband noise has dominant noise layer (h=${nhSum.toFixed(2)}, n=${nnSum.toFixed(2)})`);
});

test('Elastic Timbre Fusion (fuse + elastic) transposes Donor partials onto Carrier f0 and respects Carrier dynamics', () => {
  const { core } = loadCoreAndPaint(makeWindow());
  const sr = 22050;
  // Short rich Donor at 220 Hz (strong 2nd & 3rd partials)
  const donorPcm = synthTone(sr, 0.22, 220, [0.4, 1.0, 0.85, 0.6, 0.4], 0.06, 0.06);
  // Longer pure sine Carrier at 330 Hz with 0.12s silence before & after
  const carrierPcm = synthTone(sr, 0.55, 330, [1.0], 0.12, 0.12);

  const an = core.analyze({ start: 0, channels: [carrierPcm] }, sr, 0, carrierPcm.length);
  const tr = core.partials(an);
  const skel = core.skeleton(tr, an.lay.frames);
  assert.ok(skel.noteLen && skel.flux, 'skeleton exposes noteLen and flux');

  // Verify noteLen reflects multi-frame Carrier note and flux peaks near onset
  let maxNoteLen = 0;
  let maxFlux = 0;
  for (let i = 0; i < skel.noteLen.length; i++) {
    if (skel.noteLen[i] > maxNoteLen) maxNoteLen = skel.noteLen[i];
  }
  for (let f = 0; f < skel.flux.length; f++) {
    if (skel.flux[f] > maxFlux) maxFlux = skel.flux[f];
  }
  assert.ok(maxNoteLen > 12, `carrier note length tracked (maxNoteLen=${maxNoteLen})`);
  assert.ok(maxFlux > 0.3, `carrier attack flux detected (maxFlux=${maxFlux})`);

  const donor = core.prepDonor({ start: 0, channels: [donorPcm] }, sr);
  const dF0 = new Float32Array(donor.F).fill(220);
  const dF0s = new Float32Array(donor.F).fill(220);
  const fields = core.createFields(an);
  fields['dn:d1:fuse'] = [new Float32Array(an.lay.frames * core.ROWS).fill(0.95)];

  const res = core.render(an, fields, {
    donors: {
      d1: {
        data: donor,
        timing: 'elastic',
        follow: true,
        octave: 'exact',
        shape: 'formant',
        vibrato: 'song',
        cents: 0,
        levelDb: 0,
        anchor: 0,
        skel: { f0: skel.f0, age: skel.age, noteLen: skel.noteLen, maxNotes: skel.maxNotes },
        flux: skel.flux,
        onsets: skel.onsets,
        dF0,
        dF0s,
        dMain: 220,
      },
    },
  });
  const out = res.channels[0];
  assert.equal(res.nonFinite, 0, 'zero non-finite output samples');

  // 1. Finite check
  for (let i = 0; i < out.length; i++) {
    assert.ok(Number.isFinite(out[i]), `sample ${i} is finite`);
  }

  // 2. Carrier pitch-aware harmonic transposition: Donor had strong 2nd/3rd harmonics.
  // Transposed to Carrier 330 Hz -> strong energy at 660 Hz & 990 Hz, NOT at Donor's raw 220 Hz / 440 Hz!
  const eCarrier2nd = bandEnergy(out, sr, 630, 690);
  const eCarrier3rd = bandEnergy(out, sr, 960, 1020);
  const eDonorRaw1st = bandEnergy(out, sr, 195, 245);
  const eDonorRaw2nd = bandEnergy(out, sr, 415, 465);
  assert.ok(
    eCarrier2nd + eCarrier3rd > (eDonorRaw1st + eDonorRaw2nd) * 3,
    `Donor overtones lock to Carrier 330Hz lattice (660+990=${(eCarrier2nd + eCarrier3rd).toFixed(1)} vs raw 220+440=${(eDonorRaw1st + eDonorRaw2nd).toFixed(1)})`
  );

  // 3. Carrier dynamic structure preserved: silent lead-in outside STFT half-window stays quiet
  let leadPeak = 0;
  let bodyPeak = 0;
  for (let i = 0; i < Math.round(sr * 0.05); i++) leadPeak = Math.max(leadPeak, Math.abs(out[i]));
  for (let i = Math.round(sr * 0.25); i < Math.round(sr * 0.55); i++) bodyPeak = Math.max(bodyPeak, Math.abs(out[i]));
  assert.ok(bodyPeak > 0.05, `audible fused output (bodyPeak=${bodyPeak.toFixed(4)})`);
  assert.ok(leadPeak < bodyPeak * 0.02, `silent lead-in preserved (leadPeak=${leadPeak.toFixed(5)} vs body=${bodyPeak.toFixed(4)})`);
});

test('FX Brush binds to Offline Effect Chain, never blocks on active stages, and preserves chain on Apply', async () => {
  const win = makeWindow();
  const { paintApi } = loadCoreAndPaint(win);

  const warnings = [];
  const publishCalls = [];
  const sample = synthTone(22050, 0.3, 440, [1]);

  const ed = {
    options: { detailCanvas: makeEl('canvas') },
    overlay: makeEl('div'),
    keysOn: false,
    nodes: [
      { id: 'fx-1', type: 'fuzz', enabled: true, params: { drive: 0.8, mix: 1 }, automation: {}, targetRange: { start: 0, end: sample.length }, channels: 'all' },
      { id: 'fx-2', type: 'delay', enabled: false, params: { timeMs: 120, mix: 0.4 }, automation: {}, targetRange: { start: 0, end: sample.length }, channels: 'all' },
    ],
    activeNode: 'fx-1',
    currentNode() { return this.nodes.find(n => n.id === this.activeNode) || null; },
    offlineDSPNodes(list = this.nodes) { return list; },
    doc: {
      id: 'doc-1',
      revision: 1,
      sampleRate: 22050,
      frames: sample.length,
      channels: [sample],
      selection: { start: 0, end: sample.length },
      viewport: { start: 0, end: sample.length },
    },
    warnUnappliedFx(op) { warnings.push(op); return true; },
    setViewMode() {},
    setStatus() {},
    closeMenu() {},
    refresh() {},
    async publish(next, msg, opts) { publishCalls.push({ next, msg, opts }); return true; },
  };

  win.__XenWaveCoreW01 = {
    edit: (doc) => ({ ...doc, revision: doc.revision + 1 }),
    commitRender: (doc, res) => ({ ...doc, channels: res.channels, revision: doc.revision + 1 }),
  };

  const paint = paintApi.create(ed);
  paint.mount();
  paint.setTool('fx');

  // Defaults to Active Chain when ed.nodes has stages
  assert.equal(paint.fxType, '__chain__');
  const opts = paint.fxSelect.options.map(o => ({ value: o.value, text: o.textContent }));
  assert.ok(opts.some(o => o.value === '__chain__' && o.text.includes('Active Chain (1/2')), 'shows Active Chain with enabled/total count');
  assert.ok(opts.some(o => o.value === '__stage__' && o.text.includes('Selected Stage: Fuzz')), 'shows Selected Stage label');

  // chainDspNodes rebases targetRange to excerpt [0, len] and shifts automation frames
  ed.nodes[0].automation = { drive: { interpolation: 'linear', points: [{ frame: 500, value: 0.9 }] } };
  const rebased = paint.chainDspNodes('__chain__', 200, 1000);
  assert.equal(rebased.length, 1, 'only enabled stages included for Active Chain');
  assert.equal(rebased[0].targetRange.start, 0);
  assert.equal(rebased[0].targetRange.end, 1000);
  assert.equal(rebased[0].automation.drive.points[0].frame, 300);

  // Selected Stage mode works even if the stage is bypassed (lets user paint just that stage)
  ed.activeNode = 'fx-2';
  const stageOnly = paint.chainDspNodes('__stage__', 0, 1000);
  assert.equal(stageOnly.length, 1);
  assert.equal(stageOnly[0].type, 'delay');
  assert.equal(stageOnly[0].enabled, true);

  // pointerDown -> pointerMove -> pointerUp is NOT blocked when Offline Effect Chain has stages!
  const downEvt = {
    button: 0,
    clientX: 120,
    clientY: 80,
    pointerId: 1,
    preventDefault() {},
    stopPropagation() {},
    stopImmediatePropagation() {},
  };
  const handled = paint.pointerDown(downEvt);
  assert.equal(handled, true, 'FX Brush handles pointerDown normally');
  assert.equal(warnings.length, 0, 'NEVER triggers unapplied-FX warning banner');
  win.dispatchEvent({ ...downEvt, type: 'pointermove', clientX: 220, clientY: 90 });
  win.dispatchEvent({ ...downEvt, type: 'pointerup', clientX: 220, clientY: 90 });

  // Wet computation produces full-length wetAsset for real spectrogram live view and records stroke
  await new Promise(r => setTimeout(r, 80));
  assert.ok(paint.session && paint.session.wetAssets?.['__chain__'], 'Active Chain wetAsset computed for live spectrogram view');
  assert.equal(paint.dirty, true, 'stroke recorded in undo stack');

  // Apply commits with preserveChain: true so ed.nodes remain intact!
  await paint.apply();
  assert.equal(publishCalls.length, 1, 'Apply Spectral calls ed.publish');
  assert.equal(publishCalls[0].opts?.preserveChain, true, 'Apply Spectral preserves Offline Effect Chain');
  assert.equal(ed.nodes.length, 2, 'Offline Effect Chain stages remain intact');

  // onChainChanged invalidates cached __chain__ / __stage__ wet buffers and updates dropdown
  paint.ensureSession();
  paint.session.wetAssets = { '__chain__': { sampleRate: 22050 }, '__stage__': { sampleRate: 22050 }, 'fuzz': { sampleRate: 22050 } };
  paint.session.wetKey = { '__chain__': 'k1', '__stage__': 'k2', 'fuzz': 'k3' };
  ed.nodes[1].enabled = true;
  paint.onChainChanged();
  assert.equal(paint.session.wetAssets['__chain__'], undefined, '__chain__ wetAsset invalidated on chain change');
  assert.equal(paint.session.wetAssets['__stage__'], undefined, '__stage__ wetAsset invalidated on chain change');
  assert.equal(paint.session.wetKey['__chain__'], undefined, '__chain__ wetKey invalidated on chain change');
  assert.ok(paint.session.wetAssets['fuzz'], 'standalone Quick FX cache left untouched');
  const updatedChainOpt = paint.fxSelect.options.find(o => o.value === '__chain__');
  assert.ok(updatedChainOpt.textContent.includes('2/2'), 'Active Chain count updates live');

  // Default donor mode & timing check
  assert.equal(paint.donorMode, 'fuse', 'Elastic Timbre Fusion is default donor mode');
  paint.dispose();
});
