'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function makeMockEl(tag) {
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    attributes: {},
    dataset: {},
    style: {},
    children: [],
    hidden: false,
    disabled: false,
    textContent: '',
    value: '',
    innerHTML: '',
    parentElement: null,
    get options() {
      const out = [];
      const walk = n => { for (const c of n.children || []) { if (c?.tagName === 'OPTION') out.push(c); if (c?.children) walk(c); } };
      walk(this);
      return out;
    },
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      toggle(c, on) { if (on === undefined ? !this._set.has(c) : on) this._set.add(c); else this._set.delete(c); },
      contains(c) { return this._set.has(c); }
    },
    setAttribute(k, v) {
      this.attributes[k] = String(v);
      if (k.startsWith('data-')) {
        const camel = k.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        this.dataset[camel] = String(v);
      }
      if (k === 'hidden') this.hidden = true;
      if (k === 'title') this.title = String(v);
    },
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
    append(...nodes) {
      for (const n of nodes) {
        if (n == null) continue;
        if (typeof n === 'string') { this.textContent += n; continue; }
        n.parentElement = this;
        this.children.push(n);
      }
    },
    prepend(...nodes) {
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        if (!n || typeof n === 'string') continue;
        n.parentElement = this;
        this.children.unshift(n);
      }
    },
    replaceChildren(...nodes) {
      this.children = [];
      this.textContent = '';
      this.append(...nodes);
    },
    addEventListener(ev, fn) { (this._ev || (this._ev = {}))[ev] = fn; },
    removeEventListener() {},
    remove() {},
    blur() {},
    click() { this.onclick?.(); this._ev?.click?.(); },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const out = [];
      const attrMatch = sel.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
      const walk = node => {
        for (const c of node.children || []) {
          if (!c || typeof c !== 'object') continue;
          let hit = false;
          if (attrMatch) {
            const [, k, v] = attrMatch;
            hit = v === undefined ? (k in c.attributes) : c.attributes[k] === v;
          } else if (sel === 'button') {
            hit = c.tagName === 'BUTTON';
          }
          if (hit) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
  };
  return el;
}

function loadSpaintEnv() {
  const ctx = {
    Math, Number, Array, Object, Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array,
    Map, Set, WeakMap, Promise, JSON, Date, RegExp, Error, TypeError, RangeError, String, Boolean,
    parseInt, parseFloat, isNaN, isFinite,
    console,
    performance: { now: () => 1000 },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: fn => setTimeout(() => fn(1000), 0),
    cancelAnimationFrame: clearTimeout,
    document: {
      createElement: tag => makeMockEl(tag),
      createTextNode: s => String(s),
      body: makeMockEl('body'),
      documentElement: { dataset: {} },
      addEventListener() {}, removeEventListener() {}
    },
    addEventListener() {}, removeEventListener() {},
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  ctx.self = ctx;
  ctx.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  vm.createContext(ctx);
  for (const rel of [
    'src/post-oct/015d-xen-wave-spaint-core-w01.js',
    'src/post-oct/015d-xen-wave-spaint-w01.js'
  ]) {
    vm.runInContext(rel === 'src/post-oct/015d-xen-wave-spaint-w01.js' ? require('./helpers/load_section.cjs').readSpaintMain() : fs.readFileSync(path.join(ROOT, rel), 'utf8'), ctx, { filename: rel });
  }
  return ctx;
}

function makeHarmonicSignal(sr, durSec, f0, amps, envFn = null) {
  const N = Math.round(sr * durSec);
  const y = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    const e = envFn ? envFn(t, durSec) : 1;
    let v = 0;
    for (let h = 0; h < amps.length; h++) v += amps[h] * Math.sin(2 * Math.PI * f0 * (h + 1) * t);
    y[i] = v * e;
  }
  return y;
}

function rmsSlice(buf, a, b) {
  let e = 0;
  for (let i = a; i < b; i++) e += buf[i] * buf[i];
  return Math.sqrt(e / Math.max(1, b - a));
}

function peakSlice(buf, a, b) {
  let p = 0;
  for (let i = a; i < b; i++) {
    const av = Math.abs(buf[i]);
    if (av > p) p = av;
  }
  return p;
}

function fullMask(core, frames, val = 1) {
  const arr = new Float32Array(frames * core.ROWS);
  arr.fill(val);
  return [arr];
}

test('Donor Brush Texture stays clean, RMS-matched, and clip-free even under octave transposition', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const sr = 48000;
  // Carrier at 220 Hz (peak ~0.55)
  const carrier = makeHarmonicSignal(sr, 0.8, 220, [0.40, 0.14, 0.06]);
  // Donor an octave higher at 440 Hz with bright harmonics (previously triggered +60 dB explosion from unshifted envAtBase)
  const donor = makeHarmonicSignal(sr, 0.8, 440, [0.35, 0.28, 0.22, 0.16, 0.10, 0.06]);

  const an = core.analyze({ start: 0, channels: [carrier] }, sr, 0, carrier.length);
  const tr = core.partials(an);
  const sk = core.skeleton(tr, an.lay.frames);
  const D = core.prepDonor({ start: 0, channels: [donor] }, sr, null);

  const fields = {
    gain: [new Float32Array(an.lay.frames * core.ROWS).fill(1)],
    dy: [new Float32Array(an.lay.frames * core.ROWS)],
    dx: [new Float32Array(an.lay.frames * core.ROWS)],
    'dn:d1:tex': fullMask(core, an.lay.frames, 1.0)
  };

  const out = core.render(an, fields, {
    donors: {
      d1: { data: D, timing: 'elastic', cents: 0, levelDb: 0, follow: true, octave: 'exact', shape: 'formant', vibrato: 'song', skel: sk }
    }
  });

  const y = out.channels[0];
  assert.equal(out.nonFinite, 0, 'Texture output must have zero non-finite samples');
  const midA = Math.round(sr * 0.15), midB = Math.round(sr * 0.65);
  const cPeak = peakSlice(carrier, midA, midB);
  const yPeak = peakSlice(y, midA, midB);
  const cRms = rmsSlice(carrier, midA, midB);
  const yRms = rmsSlice(y, midA, midB);

  assert.ok(yPeak <= 0.95, `Texture must NOT clip (peak=${yPeak.toFixed(3)}, carrierPeak=${cPeak.toFixed(3)})`);
  assert.ok(yRms >= cRms * 0.55 && yRms <= cRms * 1.45, `Texture RMS must stay close to carrier (yRms=${yRms.toFixed(3)}, cRms=${cRms.toFixed(3)})`);

  // Verify Texture actually transformed the signal (not a no-op)
  let diffE = 0;
  for (let i = midA; i < midB; i++) diffE += (y[i] - carrier[i]) ** 2;
  assert.ok(Math.sqrt(diffE / (midB - midA)) > cRms * 0.05, 'Texture must audibly imprint donor fine structure');

  // Also test Average timing (follow: false, timing: 'avg') — previously used unclamped fv + raw m%F phase
  const outAvg = core.render(an, fields, {
    donors: {
      d1: { data: D, timing: 'avg', cents: 0, levelDb: 0, follow: false, octave: 'exact', shape: 'formant', vibrato: 'song', skel: null }
    }
  });
  const yAvg = outAvg.channels[0];
  assert.equal(outAvg.nonFinite, 0);
  const avgPeak = peakSlice(yAvg, midA, midB);
  assert.ok(avgPeak <= 0.95, `Average-timing Texture must NOT clip (peak=${avgPeak.toFixed(3)})`);
});

test('Donor Brush Morph stays clip-free and phase-coherent (eliminates random-phase buzz)', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const sr = 48000;
  // Pure 220 Hz sine carrier (zero energy at harmonics 2..5 — previously Morph put donor harmonic magnitudes onto random carrier noise phase!)
  const carrier = makeHarmonicSignal(sr, 0.8, 220, [0.55]);
  // Harmonic donor at 330 Hz with 4 clean partials
  const donor = makeHarmonicSignal(sr, 0.8, 330, [0.35, 0.25, 0.18, 0.12]);

  const an = core.analyze({ start: 0, channels: [carrier] }, sr, 0, carrier.length);
  const tr = core.partials(an);
  const sk = core.skeleton(tr, an.lay.frames);
  const D = core.prepDonor({ start: 0, channels: [donor] }, sr, null);

  for (const strength of [0.5, 1.0]) {
    const fields = {
      gain: [new Float32Array(an.lay.frames * core.ROWS).fill(1)],
      dy: [new Float32Array(an.lay.frames * core.ROWS)],
      dx: [new Float32Array(an.lay.frames * core.ROWS)],
      'dn:d1:mor': fullMask(core, an.lay.frames, strength)
    };
    const out = core.render(an, fields, {
      donors: {
        d1: { data: D, timing: 'elastic', cents: 0, levelDb: 0, follow: true, octave: 'exact', shape: 'formant', vibrato: 'song', skel: sk }
      }
    });
    const y = out.channels[0];
    const midA = Math.round(sr * 0.15), midB = Math.round(sr * 0.65);
    const yPeak = peakSlice(y, midA, midB);
    const cRms = rmsSlice(carrier, midA, midB);
    const yRms = rmsSlice(y, midA, midB);
    assert.equal(out.nonFinite, 0);
    assert.ok(yPeak <= 0.95, `Morph (s=${strength}) must NOT clip (peak=${yPeak.toFixed(3)})`);
    assert.ok(yRms >= cRms * 0.55 && yRms <= cRms * 1.45, `Morph (s=${strength}) RMS should stay close to carrier (yRms=${yRms.toFixed(3)}, cRms=${cRms.toFixed(3)})`);

    // Re-analyze output spectrum and verify harmonic purity (energy concentrated on 220*h harmonics, NOT broadband random-phase buzz)
    const anOut = core.analyze({ start: 0, channels: [y] }, sr, midA, midB);
    const sp = anOut.spec[0], K = core.K, binHz = sr / core.N;
    let harmE = 0, totalE = 0;
    const mMid = Math.floor(anOut.lay.frames / 2);
    const off = mMid * K;
    for (let k = 2; k < K - 1; k++) {
      const e = sp.re[off + k] ** 2 + sp.im[off + k] ** 2;
      totalE += e;
      const hz = k * binHz;
      const nearestH = Math.max(1, Math.round(hz / 220));
      if (Math.abs(hz - nearestH * 220) <= binHz * 2.5) harmE += e;
    }
    const purity = harmE / Math.max(1e-18, totalE);
    assert.ok(purity >= 0.90, `Morph (s=${strength}) must stay phase-coherent & harmonic (purity=${(purity * 100).toFixed(1)}%)`);
  }
});

test('Donor Brush Motion sculpts rhythmic gaps cleanly without +18 dB silent-gap clipping', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const sr = 48000;
  // Steady carrier at 220 Hz (peak 0.55)
  const carrier = makeHarmonicSignal(sr, 1.0, 220, [0.45, 0.12]);
  // Rhythmic donor: 50% active pulses, 50% silent gaps (previously dragged avgLoud down and slammed active frames to +18 dB = 7.9x clipping!)
  const donor = makeHarmonicSignal(sr, 1.0, 220, [0.45, 0.15], t => {
    const ph = (t % 0.25) / 0.25;
    if (ph < 0.08) return ph / 0.08;
    if (ph < 0.45) return 1.0;
    if (ph < 0.52) return 1 - (ph - 0.45) / 0.07;
    return 0.0;
  });

  const an = core.analyze({ start: 0, channels: [carrier] }, sr, 0, carrier.length);
  const D = core.prepDonor({ start: 0, channels: [donor] }, sr, null);
  assert.ok(D.refLoud instanceof Float32Array && D.bandWeight instanceof Float32Array, 'prepDonor must expose active refLoud and smooth bandWeight');

  const fields = {
    gain: [new Float32Array(an.lay.frames * core.ROWS).fill(1)],
    dy: [new Float32Array(an.lay.frames * core.ROWS)],
    dx: [new Float32Array(an.lay.frames * core.ROWS)],
    'dn:d1:mot': fullMask(core, an.lay.frames, 1.0)
  };
  const out = core.render(an, fields, {
    donors: {
      d1: { data: D, timing: 'loop', cents: 0, levelDb: 0, follow: false, octave: 'exact', shape: 'formant', vibrato: 'song', skel: null }
    }
  });
  const y = out.channels[0];
  assert.equal(out.nonFinite, 0);
  const cPeak = peakSlice(carrier, 0, carrier.length);
  const yPeak = peakSlice(y, 0, y.length);
  assert.ok(yPeak <= cPeak * 1.40 && yPeak <= 0.92,
    `Motion must NEVER blow up into +18 dB clipping (yPeak=${yPeak.toFixed(3)}, cPeak=${cPeak.toFixed(3)})`);

  // Verify rhythmic sculpting: active window (0.04..0.10 s) must be significantly louder than silent gap (0.16..0.22 s)
  const loudRms = rmsSlice(y, Math.round(sr * 0.04), Math.round(sr * 0.10));
  const quietRms = rmsSlice(y, Math.round(sr * 0.16), Math.round(sr * 0.22));
  assert.ok(loudRms > quietRms * 2.2, `Motion must carve donor rhythm cleanly (loudRms=${loudRms.toFixed(3)}, quietRms=${quietRms.toFixed(3)})`);
});

test('Extract Timbre & Donor Brush terminology, Offline Chain English prompt (never on FX Brush), and Donor Chain routing', async () => {
  const ctx = loadSpaintEnv();
  const sr = 48000;
  const N = Math.round(sr * 0.35);
  const pcm = makeHarmonicSignal(sr, 0.35, 330, [0.4, 0.2]);

  // Mock __XenWaveDSPW01 so we can verify Donor Offline Chain rendering
  const dspCalls = [];
  ctx.__XenWaveDSPW01 = {
    registry: { overdrive: { label: 'Overdrive', available: true, params: { drive: { default: 5, min: 1, max: 20, label: 'Drive' } } } },
    render(req) {
      dspCalls.push(req);
      // Apply gentle wave-shaping gain marker so output is verifiably processed
      return Promise.resolve({
        channels: req.channels.map(ch => {
          const out = new Float32Array(ch.length);
          for (let i = 0; i < ch.length; i++) out[i] = Math.tanh(ch[i] * 2.5);
          return out;
        }),
        metrics: { effects: [{ neutral: false, bypassed: false }] }
      });
    }
  };

  const ed = {
    overlay: makeMockEl('div'),
    viewMode: 'spectral',
    bypass: false,
    nodes: [{ id: 'n1', type: 'overdrive', enabled: true, params: { drive: 8 }, automation: {} }],
    currentNode() { return this.nodes[0]; },
    doc: { id: 'doc1', revision: 1, sampleRate: sr, frames: N, channels: [pcm], selection: { start: 0, end: N }, history: { future: [] } },
    options: { detailCanvas: makeMockEl('canvas') },
    setViewMode(m) { this.viewMode = m; },
    setStatus() {},
    canUndoDocument() { return false; },
    syncScratchStampUI() {}
  };

  const sp = ctx.__XenSpectralPaint.create(ed);
  sp.toolsEl = sp.buildTools();
  sp.bar = sp.buildParams();

  // 1. Canonical naming + preserved DNA icons
  const extractBtn = sp.toolsEl.querySelector('[data-xwe-paint-tool="donorExtract"]');
  const donorBtn = sp.toolsEl.querySelector('[data-xwe-paint-tool="donor"]');
  assert.ok(extractBtn.title.startsWith('Extract Timbre'), `expected Extract Timbre title, got: ${extractBtn.title}`);
  assert.ok(donorBtn.title.startsWith('Donor Brush'), `expected Donor Brush title, got: ${donorBtn.title}`);
  assert.ok(extractBtn.innerHTML.includes('#38bdf8'), 'Extract Timbre keeps cool blue DNA + Pipette icon');
  assert.ok(donorBtn.innerHTML.includes('#fde68a'), 'Donor Brush keeps warm DNA + Brush icon');
  assert.equal(sp.timbreDnaBtn.textContent, 'From Donor', 'Timbre Pen button uses canonical "From Donor" label');

  // 2. FX Brush (fx): MUST NEVER show the Offline Chain confirmation prompt
  sp.setTool('fx');
  assert.equal(sp.donorChainPromptEl.hidden, true, 'Offline Effect Chain confirmation MUST NEVER show on FX Brush');

  // 3. Donor Brush (donor) with active Offline Effect Chain: MUST show English Yes/No prompt
  sp.setTool('donor');
  assert.equal(sp.donorChainPromptEl.hidden, false, 'Donor Brush must show Offline Effect Chain confirmation prompt when chain is active');
  const promptMsg = sp.donorChainPromptEl.children[0].textContent;
  assert.ok(/Offline Effect Chain/i.test(promptMsg) && /Donor Brush/i.test(promptMsg), `English prompt text mismatch: ${promptMsg}`);
  const yesBtn = sp.donorChainPromptEl.querySelector('[data-xwe-donor-chain-yes]');
  const noBtn = sp.donorChainPromptEl.querySelector('[data-xwe-donor-chain-no]');
  assert.equal(yesBtn.textContent, 'Yes');
  assert.equal(noBtn.textContent, 'No');

  // 4. Clicking "No" dismisses prompt and leaves FX Chain off
  noBtn.click();
  assert.equal(sp.donorUseChain, false);
  assert.equal(sp.donorChainPromptEl.hidden, true);
  assert.equal(sp.donorChainBtn.hidden, false);
  assert.equal(sp.donorChainBtn.textContent, 'FX Chain: Off');

  // 5. Clicking "Yes" (or toggle) enables Offline Effect Chain routing for Donor Brush
  sp.donorChainBtn.click();
  assert.equal(sp.donorUseChain, true);
  assert.equal(sp.donorChainBtn.textContent, 'FX Chain: On');

  // 6. Verify ensureDonorChainAudio / donorsReady processes donor PCM through __XenWaveDSPW01
  const donorObj = { slot: 'd1', name: 'Clean Sine', kind: 'song', channels: [pcm], sr, band: null };
  sp.donors.set('d1', donorObj);
  sp.donorSlot = 'd1';
  const core = ctx.__XenSpectralPaintCore;
  sp.session = {
    id: 1, doc: ed.doc, sr, C: 1, a: 0, b: N, version: 1,
    excerpt: { start: 0, channels: [pcm] },
    analysis: core.analyze({ start: 0, channels: [pcm] }, sr, 0, N),
    fields: { 'dn:d1:tex': [new Float32Array(core.ROWS * 4).fill(1)] }
  };
  const wait = sp.donorsReady();
  assert.ok(wait, 'donorsReady() must return a promise when Donor FX Chain is active and uncached');
  await wait;
  assert.equal(dspCalls.length, 1, 'Donor PCM must be rendered through the active Offline Effect Chain');
  assert.equal(dspCalls[0].nodes[0].type, 'overdrive');
  assert.ok(donorObj._chainCache && donorObj._chainCache.ch[0].length === pcm.length);

  // Verify switching back to FX Brush still keeps prompt hidden
  sp.donorUseChain = null;
  sp.setTool('fx');
  assert.equal(sp.donorChainPromptEl.hidden, true, 'Prompt must stay hidden on FX Brush even if donorUseChain is undecided');

  // 7. FX Brush review fix: disabling all chain stages must clear stale wet slot cleanly
  ed.nodes = [];
  sp.session.fields['fx:__chain__'] = [new Float32Array(core.ROWS * 4).fill(1)];
  sp.session.analysis.wets = { __chain__: { stale: true } };
  sp.session.wetKey = {};
  sp.session.wetJobs = {};
  sp.session.wetAssets = { __chain__: { stale: true } };
  await sp.computeWet(sp.session, '__chain__');
  assert.equal(sp.session.analysis.wets.__chain__, undefined, 'Disabling all chain stages must clear stale wet spectrum');
  assert.equal(sp.session.wetAssets.__chain__, undefined, 'Disabling all chain stages must clear stale wetAsset');
});

for (const sr of [24000,48000]) test('Fit scans each painted island with reverse, hold and bend at '+sr, () => {
  const core = loadSpaintEnv().__XenSpectralPaintCore;
  const carrier = makeHarmonicSignal(sr, 1, 375, [.32]);
  const donor = makeHarmonicSignal(sr, .36, 375, [.4], (t, dur) => .08 + .92 * t / dur);
  const an = core.analyze({start:0, channels:[carrier]}, sr, 0, carrier.length);
  const data = core.prepDonor({start:0, channels:[donor]}, sr);
  const n = an.lay.frames;
  const mask = fullMask(core, n);
  mask[0].fill(0, Math.floor(.45*n)*core.ROWS, Math.ceil(.55*n)*core.ROWS);
  const fields = {gain:fullMask(core,n), dx:fullMask(core,n,0), dy:fullMask(core,n,0), 'dn:d:mot':mask};
  function levels(fitFrom, fitTo, fitBend=0) {
    const out = core.render(an, fields, {bass:false, donors:{d:{data,timing:'fit',fitFrom,fitTo,fitBend}}});
    assert.equal(out.nonFinite, 0);
    return [.09,.23,.36,.5,.64,.91].map(t=>rmsSlice(out.channels[0], Math.round(sr*(t-.02)), Math.round(sr*(t+.02))));
  }
  const f = levels(0,1), r = levels(1,0), h = levels(.5,.5);
  assert.ok(f[2]>1.6*f[0] && f[5]>1.6*f[4], 'forward retrigger '+f);
  assert.ok(r[0]>1.6*r[2] && r[4]>1.6*r[5], 'reverse retrigger '+r);
  assert.ok(Math.abs(h[1]-h[4])<.05*h[1], 'hold '+h);
  assert.ok(levels(0,1,2)[1]<f[1]*.8);
  assert.ok(Math.abs(f[3]-.32/Math.sqrt(2))<.005, 'preserve gap');
});

test('Mono extraction rescues phase cancellation and preserves normal stereo sums', () => {
  const core = loadSpaintEnv().__XenSpectralPaintCore;
  const left = makeHarmonicSignal(24000, .2, 750, [.4]);
  for (const sign of [1,-1]) {
    const right = left.map(x=>sign*x);
    const out = core.extractRegion({start:0, channels:[left,right]},24000,0,left.length,
      {kind:'rect',u0:0,u1:1},{mono:true,normalize:false});
    assert.ok(!out.empty);
    assert.ok(rmsSlice(out.channels[0],500,4000)>.27);
  }
  assert.equal(core.extractMono([.8],[.2])[0],.5);
});

test('Fit + Fuse moves brightness between harmonics while following the carrier pitch', () => {
  const core = loadSpaintEnv().__XenSpectralPaintCore;
  const sr = 48000;
  const carrier = makeHarmonicSignal(sr, .8, 375, [.24,.09,.04]);
  const donor = makeHarmonicSignal(sr, .4, 250, [.28,.035,.02]);
  for (let i=0;i<donor.length;i++) donor[i]+=.27*(i/donor.length)*Math.sin(2*Math.PI*500*i/sr);
  const an = core.analyze({start:0,channels:[carrier]},sr,0,carrier.length);
  const data = core.prepDonor({start:0,channels:[donor]},sr);
  const skel = core.skeleton(core.partials(an),an.lay.frames);
  const fields = core.createFields(an);
  fields['dn:d:fuse'] = fullMask(core,an.lay.frames);
  function brightness(fitFrom,fitTo) {
    const out = core.render(an,fields,{donors:{d:{data,skel,follow:true,shape:'recipe',timing:'fit',fitFrom,fitTo}}});
    assert.equal(out.nonFinite,0);
    const y=out.channels[0];
    assert.ok(peakSlice(y,0,y.length)<.95);
    return [.16,.64].map(t=>{
      function amplitude(hz) {
        let re=0,im=0;
        for(let i=sr*t-1920;i<sr*t+1920;i++){
          const phase=2*Math.PI*hz*i/sr;
          re+=y[i]*Math.cos(phase);im+=y[i]*Math.sin(phase);
        }
        return Math.hypot(re,im);
      }
      assert.ok(amplitude(375)>5*amplitude(250),'carrier pitch dominates donor root');
      return amplitude(750)/amplitude(375);
    });
  }
  const f=brightness(0,1),r=brightness(1,0);
  assert.ok(f[1]>1.5*f[0] && r[0]>1.5*r[1], 'harmonic ratios '+f+' / '+r);
});
