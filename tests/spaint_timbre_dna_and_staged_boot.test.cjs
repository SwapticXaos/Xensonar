'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadSpaintEnv() {
  const ctx = {
    Math, Number, Array, Object, Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array, Int32Array,
    Map, Set, WeakMap, Promise, JSON, Date, RegExp, Error, TypeError, RangeError, String, Boolean,
    parseInt, parseFloat, isNaN, isFinite,
    console,
    performance: { now: () => 1000 },
    setTimeout, clearTimeout, setInterval, clearInterval,
    document: {
      createElement: () => ({
        setAttribute() {}, getAttribute() { return null; }, append() {}, replaceChildren() {},
        addEventListener() {}, removeEventListener() {}, remove() {},
        querySelector() { return null; }, querySelectorAll() { return []; },
        dataset: {}, style: {}, classList: { toggle() {}, add() {}, remove() {} }
      }),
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

test('DNA Extract icon shows a cool blue pipette (no upward arrow) distinct from the warm DNA Brush', () => {
  const ctx = loadSpaintEnv();
  const icons = ctx.__XenSpectralPaint.ICONS;
  assert.ok(icons.donorExtract.includes('viewBox="0 0 28 28"'), 'donorExtract matches 28x28 DNA icon family');
  assert.ok(!icons.donorExtract.includes('M21.5 19.5V6.5'), 'old upward arrow must be removed');
  assert.ok(icons.donorExtract.includes('#38bdf8') && icons.donorExtract.includes('#67e8f9'), 'pipette uses cool cyan/blue palette');
  assert.ok(!icons.donorExtract.includes('#fde68a'), 'pipette color stays distinct from yellow brush handle');
  assert.ok(icons.donor.includes('#fde68a'), 'DNA Brush retains warm yellow handle');
  assert.ok(!icons.timbre.includes('M5 11.2v3.6'), 'old caterpillar legs removed from Timbre Pen icon');
  assert.ok(icons.timbre.includes('#67e8f9') && icons.timbre.includes('#f9a8d4'), 'Timbre Pen icon renders overtone arcs + nib');
});

test('buildCleanTimbreProfile strips inter-partial noise floor, ignores sub-45Hz rumble, and outputs coherent tonality', () => {
  const ctx = loadSpaintEnv();
  const core = ctx.__XenSpectralPaintCore;
  const build = ctx.__XenSpectralPaint.buildCleanTimbreProfile;
  const sr = 48000;
  const H = core.ROWS;
  const uRow = 1 / (H - 1);
  const rawProf = new Float32Array(H);

  // Heavy broadband room noise floor across the entire spectrum (the bug that previously caused harsh buzz)
  for (let y = 0; y < H; y++) rawProf[y] = 0.22 + 0.02 * Math.sin(y * 0.7);

  // Stray 35 Hz rumble bump below musical range
  const rumbleY = (1 - core.hzToU(35, sr)) * (H - 1);
  for (let y = 0; y < H; y++) {
    const d = (y - rumbleY) / 1.5;
    rawProf[y] += 0.32 * Math.exp(-0.5 * d * d);
  }

  // Real musical instrument note at 220 Hz with harmonics 1..5
  const f0 = 220;
  const amps = [1.0, 0.72, 0.48, 0.30, 0.18];
  const expectedRows = amps.map((_, i) => (1 - core.hzToU(f0 * (i + 1), sr)) * (H - 1));
  for (let h = 0; h < amps.length; h++) {
    const cy = expectedRows[h];
    for (let y = 0; y < H; y++) {
      const d = (y - cy) / 1.3;
      rawProf[y] += amps[h] * Math.exp(-0.5 * d * d);
    }
  }

  const out = build(rawProf, H, uRow, sr, core, null);
  assert.ok(out, 'clean profile must be produced');
  assert.equal(out.broadband, false);
  assert.ok(out.grain >= 0.94, `tonal source must get high coherent grain (got ${out.grain})`);

  // Fundamental refY must lock onto 220 Hz, NOT the 35 Hz rumble!
  assert.ok(Math.abs(out.refY - expectedRows[0]) < 1.5,
    `fundamental refY=${out.refY.toFixed(1)} must match 220 Hz row=${expectedRows[0].toFixed(1)}, not rumble=${rumbleY.toFixed(1)}`);

  // Inter-partial valleys must be EXACT ZERO so core.addEnergy() never injects broadband bin-center buzz
  const mid12 = Math.round((expectedRows[0] + expectedRows[1]) / 2);
  const mid23 = Math.round((expectedRows[1] + expectedRows[2]) / 2);
  assert.equal(out.prof[mid12], 0, 'valley between f0 and 2*f0 must be exact zero');
  assert.equal(out.prof[mid23], 0, 'valley between 2*f0 and 3*f0 must be exact zero');
  assert.ok(out.prof[Math.round(expectedRows[0])] > 0.85, 'fundamental partial peak preserved');
  assert.ok(out.prof[Math.round(expectedRows[1])] > 0.55, '2nd harmonic partial peak preserved');
  assert.ok(out.peaks.length >= 5, `expected >= 5 extracted partials, got ${out.peaks.length}`);
});

test('Timbre Pen extracts clean overtone profile directly from an active DNA Donor PCM', () => {
  const ctx = loadSpaintEnv();
  const sr = 48000;
  const N = Math.round(sr * 0.45);
  const pcm = new Float32Array(N);
  // Synthesize a 330 Hz harmonic donor (f0 + 2*f0 + 3*f0)
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    pcm[i] = 0.5 * Math.sin(2 * Math.PI * 330 * t)
           + 0.3 * Math.sin(2 * Math.PI * 660 * t)
           + 0.2 * Math.sin(2 * Math.PI * 990 * t);
  }
  const sp = ctx.__XenSpectralPaint.create({
    doc: { sampleRate: sr, frames: N, channels: [pcm], selection: { start: 0, end: N } },
    options: { detailCanvas: null },
    setStatus() {},
    syncScratchStampUI() {}
  });
  sp.donors.set('test_donor', { slot: 'test_donor', name: 'Test Reed', kind: 'song', channels: [pcm], sr });
  sp.donorSlot = 'test_donor';

  assert.equal(sp.isTimbreUsingDonor(), true, 'auto-uses active DNA Donor when no custom Capture stamp is loaded');
  const src = sp.timbreSource();
  assert.ok(src, 'timbreSource must extract profile from DNA Donor');
  assert.equal(src.sourceKind, 'donor');
  assert.ok(src.grain >= 0.95, `DNA Donor profile must be phase-coherent (got ${src.grain})`);
  assert.ok(src.peaks.length >= 3, `expected >= 3 harmonic partials, got ${src.peaks.length}`);
  const core = ctx.__XenSpectralPaintCore;
  const f0Row = (1 - core.hzToU(330, sr)) * (core.ROWS - 1);
  assert.ok(Math.abs(src.refY - f0Row) < 2.0, `refY=${src.refY.toFixed(1)} should lock to 330 Hz (${f0Row.toFixed(1)})`);
});

test('Timbre Pen captures off-bin partials from real PCM without inventing subpartials or detuning the overtone ratios', () => {
  const ctx=loadSpaintEnv(), core=ctx.__XenSpectralPaintCore, sr=44100, n=sr;
  const pcm=new Float32Array(n);
  for(let i=0;i<n;i++)pcm[i]=.2*Math.sin(2*Math.PI*200*i/sr)+.1*Math.sin(2*Math.PI*400*i/sr)+.05*Math.sin(2*Math.PI*600*i/sr);
  const sp=ctx.__XenSpectralPaint.create({doc:{sampleRate:sr,frames:n,channels:[pcm],selection:{start:0,end:n}},options:{detailCanvas:null},setStatus(){},syncScratchStampUI(){}});
  // Direct PCM donor path, identical off-bin source as the real capture browser regression.
  sp.donors.set('off-bin',{slot:'off-bin',name:'Off-bin tone',kind:'song',channels:[pcm],sr});sp.donorSlot='off-bin';
  const src=sp.timbreSource(), scale=src.uRow*Math.log(core.maxHz(sr)/core.MIN_HZ);
  const peaks=Array.from(src.peaks,([offset,amp])=>({ratio:Math.exp(offset*scale),amp}));
  assert.equal(peaks.length,3,JSON.stringify(peaks));
  for(let h=1;h<=3;h++){
    assert.ok(Math.abs(1200*Math.log2(peaks[h-1].ratio/h))<15,JSON.stringify(peaks));
    assert.ok(Math.abs(20*Math.log10(peaks[h-1].amp/peaks[0].amp)+6.0206*(h-1))<1.5,JSON.stringify(peaks));
  }
});

test('__XenBoot.hold retains splash until release and enforces bounded timeout safety cap', async () => {
  let nowMs = 0;
  const timers = [];
  let nextTimerId = 1;
  const fakeSetTimeout = (fn, ms = 0) => {
    const id = nextTimerId++;
    timers.push({ id, at: nowMs + Math.max(0, ms), fn, cleared: false });
    return id;
  };
  const fakeClearTimeout = id => {
    const t = timers.find(x => x.id === id);
    if (t) t.cleared = true;
  };
  const advance = async ms => {
    const target = nowMs + ms;
    while (true) {
      await Promise.resolve();
      await Promise.resolve();
      timers.sort((a, b) => a.at - b.at);
      const next = timers.find(t => !t.cleared && t.at <= target);
      if (!next) break;
      next.cleared = true;
      nowMs = next.at;
      next.fn();
      await Promise.resolve();
    }
    nowMs = target;
  };

  let splashRemoved = false;
  const splashClasses = new Set();
  const splash = {
    classList: { add: c => splashClasses.add(c), has: c => splashClasses.has(c) },
    addEventListener(ev, fn) { if (ev === 'transitionend') this._te = fn; },
    remove() { splashRemoved = true; }
  };
  let mutCb = null;
  let domReadyCb = null;
  class MockNode {}
  const rootEl = Object.assign(new MockNode(), {
    querySelector: sel => (sel === 'main' ? {} : null),
    append() {}
  });
  const ctx = {
    Node: MockNode,
    Math, Number, Array, Object, Set, Map, Promise, String,
    performance: { now: () => nowMs },
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    requestAnimationFrame: fn => fakeSetTimeout(() => fn(nowMs), 16),
    cancelAnimationFrame: fakeClearTimeout,
    matchMedia: () => ({ matches: false }),
    MutationObserver: class { constructor(cb) { mutCb = cb; } observe() {} disconnect() {} },
    document: {
      hidden: false,
      getElementById: id => (id === 'root' ? rootEl : id === 'xen-boot-mandala' ? splash : null),
      querySelector: sel => (sel === '#root main' ? {} : null),
      createElement: () => ({ remove() {} }),
      addEventListener(ev, fn) { if (ev === 'DOMContentLoaded') domReadyCb = fn; },
      removeEventListener() {}
    }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/startup/02_boot_stage_controller.js'), 'utf8'), ctx);

  // Trigger DOM ready + main mounted
  domReadyCb();
  mutCb();

  // Acquire a hold for Forge audio restoration before splash fades
  const releaseRestore = ctx.__XenBoot.hold('forge-audio-restore', 4000);
  assert.equal(ctx.__XenBoot.isHolding(), true);
  assert.equal(ctx.__XenBoot.isBooting(), true);
  assert.equal(ctx.__XenBoot.state().activeHolds, 1);

  // Advance 1200ms: splash MUST STILL BE UP because restore hold is active
  await advance(1200);
  assert.equal(ctx.__XenBoot.state().ready, false, 'splash must not fade while hold is active');
  assert.equal(splashClasses.has('xen-boot-leaving'), false);

  // Cold job scheduled while hold is active must wait until hold releases
  let coldRan = false;
  ctx.__XenBoot.scheduleCold([['wave', 'preset1']], () => { coldRan = true; });
  await advance(400);
  assert.equal(coldRan, false, 'cold preload must wait while Forge restore hold is active');

  // Release hold -> after quiet settle window + cold job completion, splash fades cleanly
  releaseRestore();
  assert.equal(ctx.__XenBoot.isHolding(), false);
  await advance(100);
  assert.equal(ctx.__XenBoot.state().ready, false, 'brief settle pause holds splash right after release');
  await advance(800);
  assert.equal(coldRan, true, 'cold preload executes smoothly once restore hold releases');
  assert.equal(ctx.__XenBoot.state().ready, true, 'boot completes cleanly after hold release + settle');
  assert.equal(splashClasses.has('xen-boot-leaving'), true, 'mandala begins fade-out');
  assert.equal(ctx.__XenBoot.isBooting(), false);
  assert.equal(splashRemoved, false);
  splash._te?.();
  assert.equal(splashRemoved, true);
});
