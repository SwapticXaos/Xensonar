'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const extract = require('./helpers/extract_function.cjs');

const ROOT = path.resolve(__dirname, '..');

require('../src/audio/00_dsp_primitives.js');
require('../src/post-oct/015c-xen-wave-repair-w01.js');
const dspSrc = fs.readFileSync(path.join(ROOT, 'src/post-oct/015c-xen-wave-dsp-w01.js'), 'utf8');
const registry = new Function('return (' + extract(dspSrc, 'makeRegistry') + ')()')();
const engine = new Function('registry', 'return (' + extract(dspSrc, 'workerEngine') + ')(registry)')(registry);
const repair = globalThis.__XenWaveRepairDSP;

function runDsp(type, params, channels, extra = {}, sr = 48000, range = null) {
  const ch = channels.map(c => new Float32Array(c));
  const job = {
    jobId: 'audit-t',
    documentId: 'audit-doc',
    revision: 1,
    sampleRate: sr,
    range: range || { start: 0, end: ch[0].length },
    tailMode: 'truncate',
    nodes: [{ id: 'n1', type, enabled: true, params, automation: {}, ...extra }],
    channels: ch,
  };
  return engine.execute(job, () => {});
}

function loadScripts(relPaths, extraGlobals = {}) {
  const ctx = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    Error,
    TypeError,
    RangeError,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    Int16Array,
    Int32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    JSON,
    Date,
    RegExp,
    Symbol,
    isFinite,
    isNaN,
    parseFloat,
    parseInt,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance: { now: () => Date.now() },
    ...extraGlobals,
  };
  ctx.globalThis = ctx;
  ctx.self = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const rel of relPaths) {
    const code = rel === 'src/post-oct/015d-xen-wave-ui-w01.js' ? require('./helpers/load_section.cjs').readWaveUiMain() : fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return ctx;
}

function makeDoc(core, channels, sampleRate = 48000) {
  return core.createDocument({
    sampleRate,
    channels,
    channelCount: channels.length,
    leftSamples: channels[0],
    rightSamples: channels[1],
    monoSamples: channels[0],
  });
}

test('Chorus LFO has zero phase-wrap click spikes across multiple LFO cycles', () => {
  const sr = 48000;
  const n = sr * 2; // 2 seconds -> 6 full LFO wraps at 3 Hz
  const sine = new Float32Array(n);
  for (let i = 0; i < n; i++) sine[i] = 0.6 * Math.sin(2 * Math.PI * 220 * i / sr);

  const res = runDsp('chorus', { rateHz: 3, depthMs: 4, delayMs: 14, feedback: 0, wet: 1 }, [sine, sine.slice()], {}, sr);
  const outL = res.channels[0];
  let maxJump = 0;
  let maxJumpIdx = -1;
  for (let i = 2000; i < n - 1; i++) {
    assert.ok(Number.isFinite(outL[i]), `non-finite sample at ${i}`);
    const d = Math.abs(outL[i] - outL[i - 1]);
    if (d > maxJump) {
      maxJump = d;
      maxJumpIdx = i;
    }
  }
  // Old shared-phase multiplication jumped > 0.35 at every LFO wrap; independent wrapped phases stay < 0.04.
  assert.ok(maxJump < 0.06, `Chorus click detected: max sample jump ${maxJump.toFixed(4)} at frame ${maxJumpIdx}`);
});

test('Delay feedback soft-clipper is C1 continuous with no 22% step discontinuity', () => {
  const sr = 48000;
  const n = Math.round(sr * 0.5);
  const input = new Float32Array(n);
  for (let i = 0; i < n; i++) input[i] = 0.85 * Math.sin(2 * Math.PI * 110 * i / sr);

  const res = runDsp('delay', { delayMs: 25, feedback: 0.9, wet: 1, pingPong: 0, stereoSpread: 0, toneHz: 8000, lowCutHz: 40 }, [input, input.slice()], {}, sr);
  const out = res.channels[0];
  let maxJump = 0;
  let peak = 0;
  for (let i = 2000; i < n; i++) {
    assert.ok(Number.isFinite(out[i]));
    peak = Math.max(peak, Math.abs(out[i]));
    const d = Math.abs(out[i] - out[i - 1]);
    if (d > maxJump) maxJump = d;
  }
  assert.ok(peak <= 1.55, `Feedback exceeded soft ceiling: ${peak}`);
  assert.ok(maxJump < 0.08, `Delay feedback discontinuity jump detected: ${maxJump.toFixed(4)}`);
});

test('Static processFilter fast path matches automated flat-lane path bit-closely', () => {
  const sr = 48000;
  const n = 12000;
  const sig = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    sig[i] = 0.4 * Math.sin(2 * Math.PI * 300 * i / sr) + 0.35 * Math.sin(2 * Math.PI * 3400 * i / sr);
  }

  for (const slope of [12, 48]) {
    const rStatic = runDsp('lowpass', { frequency: 900, q: 1.4, slope }, [sig, sig.slice()], {}, sr);
    const rAuto = runDsp('lowpass', { frequency: 900, q: 1.4, slope }, [sig, sig.slice()], {
      automation: {
        frequency: { interpolation: 'linear', points: [{ frame: 0, value: 900 }, { frame: n, value: 900 }] },
      },
    }, sr);
    let maxDiff = 0;
    for (let i = 0; i < n; i++) {
      const diff = Math.abs(rStatic.channels[0][i] - rAuto.channels[0][i]);
      if (diff > maxDiff) maxDiff = diff;
    }
    assert.ok(maxDiff < 1e-6, `slope=${slope}: static vs flat-auto maxDiff=${maxDiff}`);
  }
});

test('Limiter moving-average re-anchor across 65536 frames stays bounded and glitch-free', () => {
  const sr = 48000;
  const n = 72000; // Crosses 65536 re-anchor boundary
  const sig = new Float32Array(n);
  for (let i = 0; i < n; i++) sig[i] = 1.8 * Math.sin(2 * Math.PI * 440 * i / sr);

  const res = runDsp('limiter', { ceilingDb: -1, lookaheadMs: 5, releaseMs: 50, truePeak: 1 }, [sig], {}, sr);
  const out = res.channels[0];
  const ceilingLin = Math.pow(10, -1 / 20);
  let maxAbs = 0;
  for (let i = 0; i < n; i++) {
    assert.ok(Number.isFinite(out[i]));
    if (Math.abs(out[i]) > maxAbs) maxAbs = Math.abs(out[i]);
  }
  assert.ok(maxAbs <= ceilingLin + 2e-3, `Limiter exceeded ceiling: ${maxAbs} > ${ceilingLin}`);
  const seamJump = Math.abs(out[65536] - out[65535]);
  assert.ok(seamJump < 0.08, `Limiter seam jump at 65536: ${seamJump}`);
});

test('materialResonator runs cleanly with hoisted scratch buffer', () => {
  const sr = 48000;
  const n = 8192;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const envAmp = Math.exp(-i / 3000);
    L[i] = envAmp * Math.sin(2 * Math.PI * 330 * i / sr);
    R[i] = envAmp * Math.sin(2 * Math.PI * 333 * i / sr);
  }
  const res = runDsp('materialResonator', { material: 0, wet: 0.7, crystal: 0.5, fracture: 0.4, weave: 0.5, undercurrent: 0.3, follow: 0.8 }, [L, R], {}, sr);
  let energy = 0;
  for (let i = 0; i < n; i++) {
    assert.ok(Number.isFinite(res.channels[0][i]));
    assert.ok(Number.isFinite(res.channels[1][i]));
    energy += res.channels[0][i] ** 2;
  }
  assert.ok(energy > 0.1, 'materialResonator produced silent output');
});

test('alignDetail handles passages at exact start/end edges without OOB NaN', () => {
  const sr = 48000;
  const total = sr * 3;
  const orig = new Float32Array(total);
  // Non-uniform rhythmic attacks so timing match is unambiguous
  const times = [0.05, 0.24, 0.61, 0.89, 1.37, 1.72, 2.18, 2.55, 2.86];
  for (let k = 0; k < times.length; k++) {
    const pos = Math.round(times[k] * sr);
    for (let j = 0; j < 2400 && pos + j < total; j++) {
      orig[pos + j] += (0.55 + 0.05 * (k % 3)) * Math.exp(-j / 400) * Math.sin(2 * Math.PI * (220 + k * 55) * j / sr);
    }
  }
  const startTake = orig.slice(0, Math.round(sr * 1.6));
  const alignedStart = repair.alignDetail([startTake], [orig], sr);
  assert.ok(Number.isFinite(alignedStart.start) && Number.isFinite(alignedStart.end));
  assert.ok((alignedStart.confidence ?? 1) > 0.7, `Edge-start alignment confidence too low: ${alignedStart.confidence}`);
  assert.ok(alignedStart.start <= 512, `Expected start near 0, got ${alignedStart.start}`);

  const endOffset = total - Math.round(sr * 1.6);
  const endTake = orig.slice(endOffset);
  const alignedEnd = repair.alignDetail([endTake], [orig], sr);
  assert.ok(Number.isFinite(alignedEnd.start) && Number.isFinite(alignedEnd.end));
  assert.ok((alignedEnd.confidence ?? 1) > 0.7, `Edge-end alignment confidence too low: ${alignedEnd.confidence}`);
  assert.ok(Math.abs(alignedEnd.start - endOffset) < 1024, `Expected start near ${endOffset}, got ${alignedEnd.start}`);
});

test('restoreDetail and bridgeGaps produce strictly finite output on edge gaps and short buffers', () => {
  const sr = 48000;
  const n = 24000;
  const ch = new Float32Array(n);
  for (let i = 0; i < n; i++) ch[i] = 0.5 * Math.sin(2 * Math.PI * 250 * i / sr);
  for (let i = 600; i < 680; i++) ch[i] = 0;
  const repaired = repair.restoreDetail([ch], null, sr, { clarity: 0.4, tone: 0.3, attack: 0.2, gaps: 1 });
  for (let i = 0; i < repaired.channels[0].length; i++) {
    assert.ok(Number.isFinite(repaired.channels[0][i]), `Non-finite output at ${i}`);
  }
  const bridgedOnly = repair.restoreDetail([ch], null, sr, { clarity: 0, tone: 0, attack: 0, gaps: 1 });
  let gapEnergy = 0;
  for (let i = 610; i < 670; i++) gapEnergy += bridgedOnly.channels[0][i] ** 2;
  assert.ok(gapEnergy > 1.0, `Expected bridged gap energy, got ${gapEnergy}`);
});

test('Polyphase sinc resampleChannel achieves high fidelity & fast speed, and limitHistory supports 128 desktop steps', () => {
  const env = loadScripts(['src/post-oct/015-xen-wave-editor-w01-modules.js']);
  const core = env.__XenWaveCoreW01;

  const srA = 48000, srB = 44100;
  const lenA = srA;
  const srcSine = new Float32Array(lenA);
  for (let i = 0; i < lenA; i++) srcSine[i] = Math.sin(2 * Math.PI * 440 * i / srA);
  const docA = makeDoc(core, [srcSine], srA);
  const clip = core.copy(docA, { range: { start: 0, end: lenA } });

  const docB = makeDoc(core, [new Float32Array(100)], srB);
  const t0 = Date.now();
  const pasted = core.edit(docB, { type: 'replace', range: { start: 0, end: 100 }, clipboard: clip });
  const elapsedMs = Date.now() - t0;

  assert.equal(pasted.frames, srB);
  let maxErr = 0;
  for (let i = 64; i < srB - 64; i++) {
    const expected = Math.sin(2 * Math.PI * 440 * i / srB);
    const err = Math.abs(pasted.channels[0][i] - expected);
    if (err > maxErr) maxErr = err;
  }
  assert.ok(maxErr < 5e-4, `Resampled sine error too high: ${maxErr}`);
  assert.ok(elapsedMs < 250, `Resampler too slow: ${elapsedMs}ms`);

  const webLimited = core.limitHistory(docB, 100);
  assert.equal(webLimited.history.maxSteps, 64);

  env.__XenDesktop = { isDesktop: true };
  const deskLimited = core.limitHistory(docB, 100);
  assert.equal(deskLimited.history.maxSteps, 100);
  const deskMax = core.limitHistory(docB, 250);
  assert.equal(deskMax.history.maxSteps, 128);
});

test('Wave UI exact 2-level mipmap peaks catches 1-sample clicks in 200k-sample buffer & draws zoomed polyline', () => {
  const env = loadScripts(['src/post-oct/015d-xen-wave-ui-w01.js'], {
    document: { addEventListener() {}, removeEventListener() {}, createElement() { return { style: {}, dataset: {}, setAttribute() {}, append() {}, replaceChildren() {}, addEventListener() {}, removeEventListener() {} }; }, hidden: false },
    localStorage: { getItem() { return null; }, setItem() {} },
  });
  const ui = env.__XenWaveUIW01;
  const n = 200000;
  const sr = 48000;
  const samples = new Float32Array(n);
  const posIdx = 123457;
  const negIdx = 177777;
  samples[posIdx] = 0.97;
  samples[negIdx] = -0.89;
  const asset = { sampleRate: sr, channelCount: 1, monoSamples: samples };

  const width = 800;
  const ps = ui.peaks(asset, { startSec: 0, durationSec: n / sr }, width);
  const colPos = Math.floor((posIdx / n) * width);
  const colNeg = Math.floor((negIdx / n) * width);

  assert.ok(Math.abs(ps[0][colPos * 2 + 1] - 0.97) < 1e-5, `Missed 1-sample positive transient! got ${ps[0][colPos * 2 + 1]}`);
  assert.ok(Math.abs(ps[0][colNeg * 2] - (-0.89)) < 1e-5, `Missed 1-sample negative transient! got ${ps[0][colNeg * 2]}`);

  let lineToCalls = 0;
  let fillRectCalls = 0;
  const mockCtx = {
    canvas: {},
    save() {}, restore() {}, beginPath() {}, stroke() {},
    moveTo() {},
    lineTo() { lineToCalls++; },
    fillRect() { fillRectCalls++; },
    fillText() {}, strokeText() {},
    set fillStyle(_) {}, set strokeStyle(_) {}, set lineWidth(_) {}, set lineJoin(_) {}, set font(_) {},
  };
  const ok = ui.drawStereo(mockCtx, asset, { startSec: 0, durationSec: 40 / sr }, 400, 120, 1);
  assert.equal(ok, true);
  assert.ok(lineToCalls >= 40, `Expected continuous polyline lineTo calls, got ${lineToCalls}`);
  assert.ok(fillRectCalls >= 40, `Expected sample dots at <0.2 spp, got ${fillRectCalls} fillRect calls`);
});

test('readPreset clamps negative remapped automation frames and validates targetRange', async () => {
  const env = loadScripts([
    'src/audio/00_dsp_primitives.js',
    'src/post-oct/015-xen-wave-editor-w01-modules.js',
    'src/post-oct/015c-xen-wave-repair-w01.js',
    'src/post-oct/015c-xen-wave-dsp-w01.js',
    'src/post-oct/015d-xen-wave-ui-w01.js',
  ], {
    addEventListener() {},
    removeEventListener() {},
    document: {
      addEventListener() {}, removeEventListener() {},
      querySelector() { return null; }, querySelectorAll() { return []; },
      createElement() {
        return {
          style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} },
          setAttribute() {}, append() {}, replaceChildren() {}, addEventListener() {}, removeEventListener() {},
          closest() { return null; }, querySelector() { return null; }, remove() {},
        };
      },
      hidden: false,
    },
    localStorage: { getItem() { return null; }, setItem() {} },
  });

  const ui = env.__XenWaveUIW01;
  const core = env.__XenWaveCoreW01;
  const canvas = {
    addEventListener() {}, removeEventListener() {}, closest() { return null; }, dataset: {}, style: {},
    getBoundingClientRect() { return { width: 400, height: 120, left: 0, top: 0 }; },
  };
  const asset = { sampleRate: 48000, channelCount: 1, monoSamples: new Float32Array(10000) };
  ui.attach({
    detailCanvas: canvas,
    source: { sourceAsset: asset, label: 'Test' },
    onViewChange() {},
  });
  const ed = ui.getEditor(canvas);
  assert.ok(ed);
  if (!ed.doc) ed.doc = core.createDocument(asset);
  ed.doc = core.setSelection(ed.doc, 0, 2000);
  const badPreset = {
    version: 'xen-wave-chain-w01',
    sampleRate: 48000,
    origin: 50000,
    nodes: [
      {
        type: 'lowpass',
        enabled: true,
        channels: 'all',
        targetRange: { start: 10000, end: 12000 },
        params: { frequency: 1200, q: 0.707, slope: 12 },
        automation: {
          frequency: {
            interpolation: 'linear',
            points: [
              { frame: 10000, value: 400 },
              { frame: 10000, value: 500 },
              { frame: 60000, value: 2400 },
            ],
          },
          broken: null,
        },
      },
      { type: 'lowpass', enabled: true, channels: 'all', params: { frequency: 800, q: 0.707, slope: 12 } },
    ],
  };

  await ed.readPreset({ text: async () => JSON.stringify(badPreset) });
  assert.equal(ed.nodes.length, 2);
  for (const n of ed.nodes) {
    assert.ok(n.targetRange.start >= 0 && n.targetRange.start < n.targetRange.end && n.targetRange.end <= ed.doc.frames,
      `Invalid targetRange: ${JSON.stringify(n.targetRange)}`);
  }
  const pts = ed.nodes[0].automation.frequency.points;
  assert.equal(pts.length, 2, 'Duplicate clamped frame should be deduplicated');
  assert.equal(pts[0].frame, 0);
  assert.equal(pts[0].value, 500);
  assert.equal(pts[1].frame, ed.doc.frames);

  // Confirm workerEngine executes the sanitized preset cleanly with zero RangeError
  const res = engine.execute({
    jobId: 'preset-check',
    documentId: ed.doc.id,
    revision: ed.doc.revision,
    sampleRate: ed.doc.sampleRate,
    range: { start: 0, end: ed.doc.frames },
    tailMode: 'truncate',
    nodes: ed.nodes,
    channels: ed.doc.channels.map(c => new Float32Array(c)),
  }, () => {});
  assert.equal(res.channels[0].length, ed.doc.frames);
  ed.dispose();
});

test('SpectralPaint.unmount cancels pending animation frames (frame, _lensFrame, _curFrame)', () => {
  const src = require('./helpers/load_section.cjs').readSpaintMain();
  const idx = src.indexOf('unmount(){');
  assert.ok(idx > 0);
  const body = src.slice(idx, idx + 900);
  assert.ok(body.includes('cancelAnimationFrame?.(this.frame)'), 'unmount must cancel this.frame');
  assert.ok(body.includes('cancelAnimationFrame?.(this._lensFrame)'), 'unmount must cancel this._lensFrame');
  assert.ok(body.includes('cancelAnimationFrame?.(this._curFrame)'), 'unmount must cancel this._curFrame');
});

test('Fractalia fine-resolution capture & compile work without spread stack overflow', async () => {
  const env = loadScripts([
    'src/audio/00_dsp_primitives.js',
    'src/forge/fractalia/00_legacy_f2.js',
    'src/forge/fractalia/01_core.js',
    'src/forge/fractalia/04_relations.js',
    'src/forge/fractalia/05_relational_core.js',
  ]);
  const core = env.createFractaliaCore({ resolution: 'fine' });
  const ex = core.example('glass');
  const compiled = await core.compile({ instrument: ex });
  assert.ok(compiled && compiled.states && compiled.states.length > 0);
});
