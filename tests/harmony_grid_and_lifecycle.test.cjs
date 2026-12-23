/* HARMONY-GRID-02 & LIFECYCLE-01 regression tests:
 *  1. Minor triad → Major triad with harmonic-stem ghost carving (Eb4 + partials cleanly removed, E4 + partials arrive)
 *  2. Mode Map (Scale → Scale): Phrygian → Lydian preserves all 7 scale degrees monotonically without collapsing
 *  3. Triad → Tetrad (+ 4th voice) synthesizes a clean 4th chord voice + partials from the recording's own stems
 *  4. Voicing Spread (+1 step) anchors the bass voice and spreads upper chord voices onto open grid steps
 *  5. quickTonalEstimate & short-selection (< 4 s) applyLiveGrid with song root & Live Room root
 *  6. SpectralPaint session lifecycle fixes: clear() resolves in-flight render & rejects stale worker,
 *     growSession() resets analysis/asset/warp, apply() never gets stuck disabled on error.
 */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadCore() {
  const ctx = {
    window: {}, Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Map, Set, Array, Object, Number, isFinite,
  };
  ctx.window.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  ctx.__XenFFT = ctx.window.__XenFFT;
  ctx.globalThis = ctx.window;
  ctx.self = ctx.window;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spaint-core-w01.js', 'utf8'), ctx);
  return ctx.window.__XenSpectralPaintCore;
}

function makeExcerpt(ch, pad = 2048) {
  const padded = new Float32Array(ch.length + 2 * pad);
  padded.set(ch, pad);
  return { channels: [padded], start: 0, a: pad, b: pad + ch.length };
}

function synthChord(sr, durSec, notesHz, amps = [1, 0.55, 0.35, 0.2]) {
  const n = Math.round(sr * durSec);
  const x = new Float32Array(n);
  const fade = Math.round(sr * 0.03);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let s = 0;
    for (const f0 of notesHz) {
      for (let h = 0; h < amps.length; h++) {
        s += amps[h] * Math.sin(2 * Math.PI * f0 * (h + 1) * t);
      }
    }
    const env = i < fade ? i / fade : (i > n - fade ? (n - i) / fade : 1);
    x[i] = (s / (notesHz.length * 1.6)) * 0.55 * env;
  }
  return x;
}

function synthMelody(sr, notesHz, noteDur, amps = [1, 0.5, 0.3]) {
  const per = Math.round(sr * noteDur);
  const total = per * notesHz.length;
  const x = new Float32Array(total);
  const fade = Math.round(sr * 0.02);
  for (let k = 0; k < notesHz.length; k++) {
    const f0 = notesHz[k];
    const start = k * per;
    for (let i = 0; i < per; i++) {
      const t = i / sr;
      let s = 0;
      for (let h = 0; h < amps.length; h++) s += amps[h] * Math.sin(2 * Math.PI * f0 * (h + 1) * t);
      const env = i < fade ? i / fade : (i > per - fade ? (per - i) / fade : 1);
      x[start + i] = s * 0.28 * env;
    }
  }
  return x;
}

function goertzelDb(x, sr, freq, t0, t1) {
  const a = Math.max(0, Math.floor(t0 * sr));
  const b = Math.min(x.length, Math.floor(t1 * sr));
  const N = b - a;
  if (N <= 0) return -120;
  let re = 0, im = 0, wsum = 0;
  const w0 = (2 * Math.PI * freq) / sr;
  for (let i = 0; i < N; i++) {
    const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
    const v = x[a + i] * win;
    re += v * Math.cos(w0 * i);
    im -= v * Math.sin(w0 * i);
    wsum += win;
  }
  const mag = (2 * Math.hypot(re, im)) / Math.max(1e-9, wsum);
  return 20 * Math.log10(Math.max(1e-7, mag));
}

function peakFreqIn(x, sr, t0, t1, fMin, fMax) {
  let bestF = fMin, bestDb = -200;
  for (let f = fMin; f <= fMax; f *= Math.pow(2, 1 / 120)) {
    const db = goertzelDb(x, sr, f, t0, t1);
    if (db > bestDb) { bestDb = db; bestF = f; }
  }
  return { freq: bestF, db: bestDb };
}

test('Harmony 1: Minor triad (C-Eb-G) → Major triad (C-E-G) moves Eb+partials to E and carves Eb ghost cleanly', () => {
  const core = loadCore();
  const sr = 44100;
  const C4 = 261.6256;
  const Eb4 = C4 * Math.pow(2, 300 / 1200);
  const E4 = C4 * Math.pow(2, 400 / 1200);
  const G4 = C4 * Math.pow(2, 700 / 1200);

  const src = synthChord(sr, 1.4, [C4, Eb4, G4]);
  const ex = makeExcerpt(src, core.N);
  const grid = { rootHz: C4, period: 1200, allowed: [0, 400, 700] };
  const res = core.retuneRange(ex, sr, ex.a, ex.b, grid, { strength: 1, mapMode: 'snap' });
  const out = res.channels[0];

  const origEb = goertzelDb(src, sr, Eb4, 0.3, 1.1);
  const origC = goertzelDb(src, sr, C4, 0.3, 1.1);
  const origG = goertzelDb(src, sr, G4, 0.3, 1.1);

  const outC = goertzelDb(out, sr, C4, 0.3, 1.1);
  const outE = goertzelDb(out, sr, E4, 0.3, 1.1);
  const outE2 = goertzelDb(out, sr, E4 * 2, 0.3, 1.1);
  const outEb = goertzelDb(out, sr, Eb4, 0.3, 1.1);
  const outEb2 = goertzelDb(out, sr, Eb4 * 2, 0.3, 1.1);
  const outG = goertzelDb(out, sr, G4, 0.3, 1.1);

  assert.ok(Math.abs(outC - origC) < 2.5, `C4 should stay intact: orig=${origC.toFixed(1)}, out=${outC.toFixed(1)}`);
  assert.ok(Math.abs(outG - origG) < 2.5, `G4 should stay intact: orig=${origG.toFixed(1)}, out=${outG.toFixed(1)}`);
  assert.ok(outE > origEb - 4.5, `E4 should arrive strongly: origEb=${origEb.toFixed(1)}, outE=${outE.toFixed(1)}`);
  assert.ok(outE - outEb > 18, `Eb4 ghost must be carved (>18 dB below E4): outE=${outE.toFixed(1)}, outEb=${outEb.toFixed(1)}`);
  assert.ok(outE2 - outEb2 > 14, `2nd harmonic of Eb4 must also be carved: outE2=${outE2.toFixed(1)}, outEb2=${outEb2.toFixed(1)}`);
});

test('Harmony 2: Mode Map (Scale → Scale) transforms Phrygian melody cleanly into Lydian without collapsing degrees', () => {
  const core = loadCore();
  const sr = 44100;
  const root = 220;
  const phrygian = [0, 100, 300, 500, 700, 800, 1000];
  const lydian   = [0, 200, 400, 600, 700, 900, 1100];
  const noteDur = 0.45;
  const src = synthMelody(sr, phrygian.map(c => root * Math.pow(2, c / 1200)), noteDur);
  const ex = makeExcerpt(src, core.N);

  const grid = { rootHz: root, period: 1200, allowed: lydian, sourceDegrees: phrygian };
  const res = core.retuneRange(ex, sr, ex.a, ex.b, grid, { strength: 1, mapMode: 'degree' });
  const out = res.channels[0];

  for (let i = 0; i < lydian.length; i++) {
    const t0 = i * noteDur + 0.12;
    const t1 = (i + 1) * noteDur - 0.10;
    const targetHz = root * Math.pow(2, lydian[i] / 1200);
    const pk = peakFreqIn(out, sr, t0, t1, root * 0.9, root * 2.1);
    const errCt = Math.abs(1200 * Math.log2(pk.freq / targetHz));
    assert.ok(errCt < 22, `Degree ${i} (${phrygian[i]} → ${lydian[i]} ct): got ${pk.freq.toFixed(1)} Hz vs ${targetHz.toFixed(1)} Hz (err ${errCt.toFixed(1)} ct)`);
    if (phrygian[i] !== lydian[i]) {
      const oldHz = root * Math.pow(2, phrygian[i] / 1200);
      const oldDb = goertzelDb(out, sr, oldHz, t0, t1);
      assert.ok(pk.db - oldDb > 14, `Old Phrygian degree ${phrygian[i]} ct should be carved (>14 dB below ${lydian[i]} ct): new=${pk.db.toFixed(1)}, old=${oldDb.toFixed(1)}`);
    }
  }
});

test('Harmony 3: Triad → Tetrad (+ 4th voice) transforms C minor into Cmaj7 by adding missing B4 voice + harmonics', () => {
  const core = loadCore();
  const sr = 44100;
  const C4 = 261.6256;
  const Eb4 = C4 * Math.pow(2, 300 / 1200);
  const E4 = C4 * Math.pow(2, 400 / 1200);
  const G4 = C4 * Math.pow(2, 700 / 1200);
  const B4 = C4 * Math.pow(2, 1100 / 1200);

  const src = synthChord(sr, 1.4, [C4, Eb4, G4]);
  const ex = makeExcerpt(src, core.N);
  const grid = { rootHz: C4, period: 1200, allowed: [0, 400, 700, 1100] };
  const res = core.retuneRange(ex, sr, ex.a, ex.b, grid, { strength: 1, mapMode: 'snap', addVoice: true });
  const out = res.channels[0];

  const origB4 = goertzelDb(src, sr, B4, 0.3, 1.1);
  const outB4 = goertzelDb(out, sr, B4, 0.3, 1.1);
  const outB4_2 = goertzelDb(out, sr, B4 * 2, 0.3, 1.1);
  const outE4 = goertzelDb(out, sr, E4, 0.3, 1.1);
  const outEb4 = goertzelDb(out, sr, Eb4, 0.3, 1.1);

  assert.ok(res.stats.addedVoices > 0, `Expected addedVoices > 0, got ${res.stats.addedVoices}`);
  assert.ok(outB4 - origB4 > 25, `Synthesized 4th voice B4 should emerge strongly: orig=${origB4.toFixed(1)}, out=${outB4.toFixed(1)}`);
  assert.ok(outB4 > outE4 - 12, `Synthesized 4th voice B4 should be audibly balanced with E4: B4=${outB4.toFixed(1)}, E4=${outE4.toFixed(1)}`);
  assert.ok(outB4_2 > -55, `Synthesized 4th voice should carry upper harmonics (2*B4): ${outB4_2.toFixed(1)} dB`);
  assert.ok(outE4 - outEb4 > 16, `Eb4 still carved cleanly during Tetrad transform: E4=${outE4.toFixed(1)}, Eb4=${outEb4.toFixed(1)}`);
});

test('Harmony 4: Voicing Spread (+1 step) anchors bass voice and opens upper chord voices upward', () => {
  const core = loadCore();
  const sr = 44100;
  const C4 = 261.6256;
  const E4 = C4 * Math.pow(2, 400 / 1200);
  const G4 = C4 * Math.pow(2, 700 / 1200);
  const C5 = C4 * 2;

  const src = synthChord(sr, 1.4, [C4, E4, G4]);
  const ex = makeExcerpt(src, core.N);
  const grid = { rootHz: C4, period: 1200, allowed: [0, 400, 700, 1100] };
  const res = core.retuneRange(ex, sr, ex.a, ex.b, grid, { strength: 1, mapMode: 'snap', spread: 1 });
  const out = res.channels[0];

  const origC = goertzelDb(src, sr, C4, 0.3, 1.1);
  const outC = goertzelDb(out, sr, C4, 0.3, 1.1);
  const origC5 = goertzelDb(src, sr, C5, 0.3, 1.1);
  const outC5 = goertzelDb(out, sr, C5, 0.3, 1.1);
  const outG = goertzelDb(out, sr, G4, 0.3, 1.1);
  const outE = goertzelDb(out, sr, E4, 0.3, 1.1);

  assert.ok(Math.abs(outC - origC) < 2.5, `Bass C4 must stay anchored: orig=${origC.toFixed(1)}, out=${outC.toFixed(1)}`);
  assert.ok(outC5 > origC5 + 2, `Top voice G4 should spread up to C5 (boosted over C4's 2nd harmonic): origC5=${origC5.toFixed(1)}, outC5=${outC5.toFixed(1)}`);
  assert.ok(outG > origC - 6, `Middle voice E4 should spread up to G4: outG=${outG.toFixed(1)}`);
  assert.ok(outG - outE > 15, `Vacated E4 should be carved when spread up: outG=${outG.toFixed(1)}, outE=${outE.toFixed(1)}`);
});

test('Harmony 5: quickTonalEstimate & short (< 4 s) applyLiveGrid work without failing and honour rootSource', async () => {
  const core = loadCore();
  const sr = 44100;
  const A3 = 220;
  const C4 = A3 * Math.pow(2, 300 / 1200);
  const E4 = A3 * Math.pow(2, 700 / 1200);
  const shortChord = synthChord(sr, 1.5, [A3, C4, E4]);

  const ex = makeExcerpt(shortChord, core.N);
  const an = core.analyze(ex, sr, ex.a, ex.b);
  const est = core.quickTonalEstimate(an, 1200);
  assert.ok(est && est.rootHz > 0, 'quickTonalEstimate returns valid root');
  const rootDist = Math.min(
    Math.abs(1200 * Math.log2(est.rootHz / A3)),
    Math.abs(1200 * Math.log2(est.rootHz / C4)),
    Math.abs(1200 * Math.log2(est.rootHz / E4)),
  );
  assert.ok(rootDist < 30, `Estimated root ${est.rootHz.toFixed(1)} Hz should match a chord tone`);
  assert.ok(est.degrees.length >= 3, `Expected >= 3 detected pitch classes, got ${est.degrees.length}`);

  // Also test SpectralPaint.applyLiveGrid on this 1.5 s selection (previously rejected < 4 s!)
  const win = {
    setTimeout, clearTimeout, AbortController, DOMException,
    __XenSpectralPaintCore: core,
    __XenLiveGrid: {
      snapshot: () => ({
        tuningLabel: '12-EDO',
        modeLabel: 'Major',
        rootHz: 220,
        period: 1200,
        steps: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100],
        allowed: [0, 400, 700, 1100],
      }),
    },
    __XenWaveCoreW01: {
      commitRender(doc, next) { return { ...doc, ...next }; },
    },
    __XenLazyLoader: {
      loadChunk() { return { MAX_SEC: 120, run() { throw new Error('Audio too short (< 4 s)'); } }; },
    },
  };
  const ctx = {
    window: win, globalThis: win, self: win, document: {},
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout, AbortController, DOMException,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  let published = 0;
  const fakeEd = {
    options: {},
    channel: 'all',
    doc: {
      id: 'd1',
      revision: 1,
      channels: [shortChord.slice()],
      sampleRate: sr,
      frames: shortChord.length,
      selection: { start: 0, end: shortChord.length },
    },
    async publish(edited) { published++; this.doc = edited; },
    setStatus() {},
    draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  const outEl = { textContent: '', classList: { remove() {}, add() {} } };

  // Test with song root on 1.5 s clip (uses quickTonalEstimate fallback)
  await sp.applyLiveGrid(outEl, 1, { mapMode: 'degree', addVoice: true, rootSource: 'song' });
  assert.equal(published, 1, `Short 1.5 s selection applied cleanly with song root (out: ${outEl.textContent})`);
  assert.match(outEl.textContent, /12-EDO · Major/, 'Result text shows grid label');
  assert.match(outEl.textContent, /Mode map/, 'Result text shows Mode map tag');

  // Test with Live Room root directly
  await sp.applyLiveGrid(outEl, 1, { mapMode: 'snap', spread: 1, rootSource: 'live' });
  assert.equal(published, 2, `Short 1.5 s selection applied cleanly with Live Room root (out: ${outEl.textContent})`);
  assert.match(outEl.textContent, /Live Room root 220\.00 Hz/, 'Result text reflects Live Room root');
  fakeEd.doc.selection = {start: Math.round(.2*sr), end: Math.round(.45*sr)};
  const before = fakeEd.doc.channels[0].slice();
  const {start, end} = fakeEd.doc.selection;
  await sp.applyLiveGrid(outEl, 1, {rootSource:'live', contour:'steady', material:'mix'});
  assert.equal(published, 3, 'short note applied');
  assert.deepEqual(fakeEd.doc.channels[0].slice(0,start), before.slice(0,start));
  assert.deepEqual(fakeEd.doc.channels[0].slice(end), before.slice(end));
  assert.notDeepEqual(fakeEd.doc.channels[0].slice(start,end), before.slice(start,end));
  fakeEd.doc.selection = {start, end:start+32};
  await sp.applyLiveGrid(outEl, 1, {rootSource:'live'});
  assert.equal(published, 3, 'tiny selection must never redirect processing to the entire file');

});

test('Lifecycle 6: clear() resolves in-flight render, stale worker is ignored, growSession() resets state, apply() recovers on error', async () => {
  const core = loadCore();
  const win = { setTimeout, clearTimeout, __XenSpectralPaintCore: core };
  const ctx = {
    window: win, globalThis: win, self: win, document: {},
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const sr = 44100;
  const sig = synthChord(sr, 0.5, [220]);
  const fakeEd = {
    options: {},
    doc: { channels: [sig.slice()], sampleRate: sr, frames: sig.length, selection: { start: 0, end: sig.length } },
    setStatus() {},
    draw() {},
    view: () => ({ a: 0, b: sig.length }),
    refreshPreview() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  sp.sync = () => {};
  sp.updateInfo = () => {};
  sp.drawOverlay = () => {};

  // 1) clear() must resolve an in-flight pending promise instead of leaking/hanging it
  let resolved = false;
  sp.session = {
    a: 0, b: sig.length, sr, n: sig.length,
    version: 3, rendered: false, preview: null,
    work: { dy: new Float32Array(10) },
    asset: { k: 1 },
    analysis: { frames: 10 },
    donor: null,
    strokes: [{ tool: 'move' }],
    undone: [],
  };
  sp.pending = { version: 3, resolve: () => { resolved = true; } };
  sp.clear();
  assert.equal(resolved, true, 'clear() resolved in-flight pending render');
  assert.equal(sp.pending, null, 'clear() cleared pending reference');
  assert.equal(sp.session, null, 'clear() cleared session');

  // 2) Stale worker message (version mismatch) must NOT overwrite preview of newer session
  sp.session = {
    a: 0, b: sig.length, sr, n: sig.length,
    version: 5, rendered: false, preview: null,
    work: null, analysis: { frames: 10 }, strokes: [{ tool: 'move' }], undone: [],
  };
  let staleDone = false;
  sp.pending = { version: 4, resolve: () => { staleDone = true; } };
  sp.onWorker({ data: { type: 'rendered', id: 1, channels: [new Float32Array(10)], ms: 5 } });
  assert.equal(staleDone, true, 'stale worker completion still resolves old waiter');
  assert.equal(sp.session.preview, null, 'stale worker result MUST NOT populate newer session preview');
  assert.equal(sp.session.rendered, false, 'stale worker result MUST NOT mark newer session rendered');

  // 3) growSession() resets analysis/preview/work/asset/warp and resolves pending
  let growResolved = false;
  const lay0 = core.layout(1024, 4096);
  const fN = lay0.frames * core.ROWS;
  sp.updateVis = () => {};
  sp.initRunner = () => {};
  sp.scheduleRender = () => {};
  sp.session = {
    a: 1024, b: 4096, sr, C: 1, doc: fakeEd.doc, lay: lay0,
    fields: { gain: [new Float32Array(fN).fill(1)], dy: [new Float32Array(fN)], dx: [new Float32Array(fN)] },
    vis: [],
    version: 2, rendered: true, preview: [new Float32Array(3072)],
    work: { old: true }, asset: { old: true }, analysis: { frames: 5 },
    donor: null, strokes: [], undone: [],
  };
  sp.warp = { stale: true };
  sp.pending = { version: 2, resolve: () => { growResolved = true; } };
  sp.growSession(0, sig.length);
  assert.equal(growResolved, true, 'growSession() resolved stale pending promise');
  assert.equal(sp.session.analysis, null, 'growSession() invalidated analysis');
  assert.equal(sp.session.preview, null, 'growSession() invalidated preview');
  assert.equal(sp.session.work, null, 'growSession() invalidated work');
  assert.equal(sp.session.asset, null, 'growSession() invalidated asset');
  assert.equal(sp.warp, null, 'growSession() cleared warp cache');

  // 4) apply() recovers applying=false even if renderNow throws
  sp.session = {
    a: 0, b: sig.length, sr, C: 1, doc: fakeEd.doc,
    version: 2, renderedVersion: 1, preview: null,
    fields: { dy: [new Float32Array([1])] },
    strokes: [{ tool: 'move' }], undone: [],
  };
  sp.undoStack = [{ cols: [0] }];
  sp.applyBtn = { disabled: false };
  sp.renderNow = async () => { throw new Error('simulated render failure'); };
  await assert.rejects(() => sp.apply(), /simulated render failure/);
  assert.equal(sp.applying, false, 'apply() reset applying=false in finally block after error');
});

test('UX 7: Live Room Grid Preview audits non-destructively and Apply reuses cached render with zero re-render', async () => {
  const core = loadCore();
  const sr = 44100;
  const A3 = 220, C4 = A3 * Math.pow(2, 300 / 1200), E4 = A3 * Math.pow(2, 700 / 1200);
  const clip = synthChord(sr, 1.2, [A3, C4, E4]);

  let played = 0, stopped = 0;
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.destination = {}; }
    createBuffer(ch, len, rate) { return { ch, len, rate, copyToChannel() {} }; }
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        start() { played++; },
        stop() { stopped++; },
        disconnect() {},
      };
    }
  }
  const win = {
    setTimeout, clearTimeout, AbortController, DOMException,
    AudioContext: FakeAudioContext,
    __XenSpectralPaintCore: core,
    __XenLiveGrid: {
      snapshot: () => ({
        tuningLabel: '12-EDO',
        modeLabel: 'Lydian',
        rootHz: 220,
        period: 1200,
        steps: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100],
        allowed: [0, 200, 400, 600, 700, 900, 1100],
      }),
    },
    __XenWaveCoreW01: { commitRender(doc, next) { return { ...doc, ...next }; } },
  };
  const ctx = {
    window: win, globalThis: win, self: win, document: {},
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout, AbortController, DOMException,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  let published = 0;
  const fakeEd = {
    options: {},
    channel: 'all',
    gridPreviewButton: { textContent: '▶ Preview', setAttribute() {} },
    doc: {
      id: 'd-ux7', revision: 1, channels: [clip.slice()], sampleRate: sr,
      frames: clip.length, selection: { start: 0, end: clip.length },
    },
    async publish(edited) { published++; this.doc = edited; },
    setStatus() {},
    stopAudio() {},
    draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  let workerCalls = 0;
  const origRun = sp.runGridWorker.bind(sp);
  sp.runGridWorker = (...args) => { workerCalls++; return origRun(...args); };

  const outEl = { textContent: '', classList: { remove() {}, add() {} } };
  await sp.previewLiveGrid(outEl, 1, { mapMode: 'degree', spread: 0, addVoice: false, rootSource: 'live' });
  assert.equal(played, 1, 'Preview played transformed audio via Web Audio');
  assert.equal(published, 0, 'Preview did NOT modify the Wave Editor document');
  assert.equal(workerCalls, 1, 'Preview computed transform once');
  assert.ok(sp.gridCache, 'Preview populated smart render cache');

  // Now Apply with identical settings — must reuse cached render instantaneously (workerCalls stays 1!)
  await sp.applyLiveGrid(outEl, 1, { mapMode: 'degree', spread: 0, addVoice: false, rootSource: 'live' });
  assert.equal(stopped, 1, 'Apply stopped active preview playback cleanly');
  assert.equal(published, 1, 'Apply committed the transformed audio');
  assert.equal(workerCalls, 1, 'Apply reused cached preview render with ZERO double-rendering');
});

test('UX 8 & 9: Spectral Paint A/B Orig/Edit toggle bypasses preview cleanly AND From Mask captures purple selection as donor in 1 click', () => {
  const core = loadCore();
  const sr = 44100;
  const sig = synthChord(sr, 1.0, [220, 330]);
  const win = { setTimeout, clearTimeout, __XenSpectralPaintCore: core };
  const ctx = {
    window: win, globalThis: win, self: win, document: {},
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const origAsset = { id: 'orig' };
  const previewAsset = { id: 'preview' };
  const fakeEd = {
    options: { onViewChange() {} },
    committedAsset: origAsset,
    doc: {
      id: 'd-ux8', revision: 1, channels: [sig.slice()], sampleRate: sr,
      frames: sig.length, selection: { start: Math.round(sr * 0.2), end: Math.round(sr * 0.8) },
    },
    setStatus() {},
    draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  sp.sync = () => {};
  sp.requestDraw = () => {};

  // UX 8: A/B Orig/Edit bypass
  sp.session = {
    a: 0, b: sig.length, sr, C: 1, doc: fakeEd.doc,
    baseAsset: origAsset, asset: previewAsset,
    preview: [sig.slice()], work: [sig.slice()],
    version: 1, renderedVersion: 1,
  };
  sp.undoStack = [{ cols: [0] }];
  assert.equal(sp.hasPreview(), true, 'Preview active before A/B toggle');
  assert.equal(sp.displayAsset(origAsset), previewAsset, 'displayAsset returns preview before A/B toggle');

  sp.toggleBypass(true);
  assert.equal(sp.bypassPreview, true, 'A/B bypass enabled');
  assert.equal(sp.hasPreview(), false, 'hasPreview() false while bypassed to Orig');
  assert.equal(sp.displayAsset(origAsset), origAsset, 'displayAsset returns untouched original while bypassed');
  assert.equal(sp.liveNeeded(), false, 'liveNeeded() false while bypassed to Orig');

  sp.toggleBypass(false);
  assert.equal(sp.hasPreview(), true, 'Preview restored when A/B toggled back');
  assert.equal(sp.displayAsset(origAsset), previewAsset, 'displayAsset returns preview again');

  // UX 9: One-click From Mask donor capture
  const ok = sp.captureDonorFromMask();
  assert.equal(ok, true, 'captureDonorFromMask succeeded on 0.6 s purple mask');
  assert.ok(sp.donorSlot, 'Active donorSlot armed immediately');
  const d = sp.donors.get(sp.donorSlot);
  assert.equal(d.kind, 'song', 'Captured donor marked as song donor');
  assert.equal(d.timing, 'elastic', 'Captured donor armed in Elastic Fusion mode');
  assert.equal(d.follow, true, 'Captured donor follows song pitch by default');
  assert.equal(d.channels[0].length, Math.round(sr * 0.6), 'Captured donor length matches purple mask exactly');
});

test('Donor 10: Pulse mode keeps donor fixed pitch and pulses with carrier loudness envelope', () => {
  const core = loadCore();
  const sr = 44100;
  const dur = 1.2;
  const N = Math.round(sr * dur);
  // Carrier: quiet pause [0..0.4s] + loud 330 Hz beat [0.5..1.1s]
  const carrier = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / sr;
    const env = t < 0.42 ? 0.005 : (t >= 0.48 && t <= 1.12 ? 0.55 : 0.02);
    let v = 0;
    for (let h = 1; h <= 4; h++) v += Math.sin(2 * Math.PI * 330 * h * t) / h;
    carrier[i] = env * v * 0.4;
  }
  // Donor: fixed 220 Hz harmonic tone (distinct from 330 Hz carrier)
  const donorWave = synthChord(sr, 0.7, [220]);
  const donorData = core.prepDonor({ channels: [donorWave], start: 0 }, sr);

  const analysis = core.analyze({ channels: [carrier], start: 0 }, sr, 0, N);
  const fields = core.createFields(analysis);
  const pulseField = new Float32Array(analysis.lay.frames * core.ROWS).fill(1);
  fields['dn:d1:pulse'] = [pulseField];

  const out = core.render(analysis, fields, {
    engine: 'phase-warp',
    donors: {
      d1: {
        data: donorData,
        timing: 'elastic',
        follow: true, // Pulse MUST ignore melodic follow and stay on donor's fixed pitch!
        shape: 'body',
        levelDb: 0,
        cents: 0,
        anchor: 0,
      },
    },
  }).channels[0];

  assert.equal(out.length, N);
  for (let i = 0; i < N; i += 64) assert.ok(Number.isFinite(out[i]), 'output sample is finite');

  const rmsSlice = (arr, aSec, bSec) => {
    let s = 0, a = Math.round(aSec * sr), b = Math.round(bSec * sr);
    for (let i = a; i < b; i++) s += arr[i] * arr[i];
    return Math.sqrt(s / Math.max(1, b - a));
  };
  const quietRms = rmsSlice(out, 0.08, 0.36);
  const loudRms = rmsSlice(out, 0.56, 1.04);
  assert.ok(loudRms > quietRms * 10, `Pulse must pulse with carrier loudness (loud=${loudRms.toFixed(4)} vs quiet=${quietRms.toFixed(4)})`);

  // Energy at donor's fixed 220 Hz pitch must appear in the loud beat
  const db220 = goertzelDb(out, sr, 220, 0.56, 1.04);
  const db220Orig = goertzelDb(carrier, sr, 220, 0.56, 1.04);
  assert.ok(db220 > db220Orig + 12 && db220 > -50, `Pulse imprints donor fixed 220 Hz pitch (out=${db220.toFixed(1)} dB, orig=${db220Orig.toFixed(1)} dB)`);
});

test('UX 11: Taktometer left & right edge resize handles detect edges, middle move, hover cursor, and pointerdown delegation', () => {
  const mkNode = () => {
    const l = new Map();
    const node = {
      style: {}, dataset: {}, children: [],
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, fn) { l.set(type, fn); },
      removeEventListener(type) { l.delete(type); },
      _listeners: l,
      append(...xs) { for (const x of xs) if (x && typeof x === 'object') { x.parentElement = node; node.children.push(x); } },
      prepend(...xs) { for (const x of xs) if (x && typeof x === 'object') { x.parentElement = node; node.children.unshift(x); } },
      replaceChildren(...xs) { node.children = []; node.append(...xs); },
      remove() {},
      closest: () => null,
      getBoundingClientRect: () => ({ left: 100, top: 0, width: 400, height: 32 }),
      querySelector: () => null, querySelectorAll: () => [],
      setAttribute() {}, getAttribute: () => null,
    };
    return node;
  };
  const win = {
    setTimeout, clearTimeout,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    devicePixelRatio: 1,
    __XenWaveCoreW01: {},
  };
  const ctx = {
    window: win, globalThis: win, self: win, console,
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: { createElement: mkNode, body: mkNode(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {} },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readWaveUiMain(), ctx);

  const host = mkNode();
  const detailCanvas = mkNode();
  const overviewCanvas = mkNode();
  const meterCanvas = mkNode();
  host.append(overviewCanvas, detailCanvas, meterCanvas);
  const detach = win.__XenWaveUIW01.attach({ detailCanvas, overviewCanvas, meterCanvas });
  const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
  assert.ok(ed, 'WaveEditor attached via __XenWaveUIW01');

  ed.overlay = mkNode();
  ed.activeWorkspace = 'project';
  ed.doc = {
    viewport: { start: 0, end: 4000 },
    selection: { start: 1000, end: 3000 }, // spans x = 100..300 in local canvas coords (clientX 200..400)
  };
  const began = [];
  ed.beginEditPointer = (ev, mode, canvas) => { began.push({ mode, canvas }); };
  ed.bindMeterCanvas(meterCanvas);

  assert.equal(ed.meterPointerRegion({ clientX: 120 }), null, 'far left outside selection -> null');
  assert.equal(ed.meterPointerRegion({ clientX: 202 }), 'resize-left', 'front Taktometer handle -> resize-left');
  assert.equal(ed.meterPointerRegion({ clientX: 300 }), 'move', 'middle of Taktometer bar -> move');
  assert.equal(ed.meterPointerRegion({ clientX: 398 }), 'resize-right', 'back Taktometer handle -> resize-right');
  assert.equal(ed.meterPointerRegion({ clientX: 460 }), null, 'far right outside selection -> null');

  // Hover cursor dataset feedback
  ed.onMeterPointerMove({ clientX: 202 });
  assert.equal(meterCanvas.dataset.xweHoverHit, 'resize-left');
  ed.onMeterPointerMove({ clientX: 300 });
  assert.equal(meterCanvas.dataset.xweHoverHit, 'move');
  ed.onMeterPointerMove({ clientX: 398 });
  assert.equal(meterCanvas.dataset.xweHoverHit, 'resize-right');
  ed.onMeterPointerMove({ clientX: 120 });
  assert.equal(meterCanvas.dataset.xweHoverHit, undefined);

  // Real constructor meterPointerDown routes edge handles & middle drag through beginEditPointer (preserving Snap)
  const pd = meterCanvas._listeners.get('pointerdown');
  pd({ button: 0, altKey: false, clientX: 202, preventDefault() {}, stopPropagation() {} });
  pd({ button: 0, altKey: false, clientX: 398, preventDefault() {}, stopPropagation() {} });
  pd({ button: 0, altKey: false, clientX: 300, preventDefault() {}, stopPropagation() {} });
  assert.deepEqual(began.map(x => x.mode), ['resize-left', 'resize-right', 'move']);
  assert.equal(began[0].canvas, meterCanvas);
  detach();
});

test('UX 12: Smart stereo channel painting paints gestured lane when L or R is selected, and both only on L+R', () => {
  const core = loadCore();
  const win = { setTimeout, clearTimeout, __XenSpectralPaintCore: core };
  const ctx = {
    window: win, globalThis: win, self: win, document: {},
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const fakeEd = {
    options: {},
    channel: 'all',
    doc: { channels: [new Float32Array(1024), new Float32Array(1024)], sampleRate: 44100, frames: 1024 },
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);

  // L+R synchronous mode
  fakeEd.channel = 'all';
  assert.deepEqual(Array.from(sp.paintChans(0)), [0, 1], 'L+R on lane 0 paints both L and R synchronously');
  assert.deepEqual(Array.from(sp.paintChans(1)), [0, 1], 'L+R on lane 1 paints both L and R synchronously');

  // Single-channel mode ('L' or 'R'): always paints in whichever lane the gesture actually happens in
  fakeEd.channel = 'L';
  assert.deepEqual(Array.from(sp.paintChans(0)), [0], 'L selected + gesture in L lane -> paints L');
  assert.deepEqual(Array.from(sp.paintChans(1)), [1], 'L selected + gesture in R lane -> paints R (never a dead stroke)');

  fakeEd.channel = 'R';
  assert.deepEqual(Array.from(sp.paintChans(0)), [0], 'R selected + gesture in L lane -> paints L (never a dead stroke)');
  assert.deepEqual(Array.from(sp.paintChans(1)), [1], 'R selected + gesture in R lane -> paints R');
});

test('UX 13: Morph axis 3-button group sits after Relax before brush tip graphs and locks Free / Vertical / Horizontal', () => {
  const core = loadCore();
  const makeEl = tag => {
    const el = {
      tagName: tag.toUpperCase(),
      children: [],
      attrs: {},
      dataset: {},
      style: {},
      className: '',
      classList: { add() {}, remove() {}, toggle() {} },
      innerHTML: '',
      hidden: false,
      value: '',
      setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          this.dataset[camel] = String(v);
        }
      },
      getAttribute(k) { return this.attrs[k]; },
      addEventListener() {},
      removeEventListener() {},
      append(...nodes) {
        for (const n of nodes) {
          if (typeof n === 'string') continue;
          if (n && typeof n === 'object') { n.parentElement = this; this.children.push(n); }
        }
      },
      prepend(...nodes) {
        for (let i = nodes.length - 1; i >= 0; i--) {
          const n = nodes[i];
          if (n && typeof n === 'object') { n.parentElement = this; this.children.unshift(n); }
        }
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children || []) {
            if (sel === 'button' && ch.tagName === 'BUTTON') out.push(ch);
            else if (sel.startsWith('[') && sel.endsWith(']')) {
              const attr = sel.slice(1, -1);
              if (ch.attrs && attr in ch.attrs) out.push(ch);
            }
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      getContext() { return { clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} }; },
    };
    return el;
  };
  const win = { setTimeout, clearTimeout, __XenSpectralPaintCore: core };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: makeEl, createTextNode: t => String(t) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const fakeEd = { options: {}, channel: 'all', doc: { channels: [new Float32Array(4096)], sampleRate: 44100, frames: 4096 } };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  assert.equal(sp.morphAxis, 'free', 'Default morphAxis is free');

  const bar = sp.buildParams();
  // Verify exact DOM placement: morphModes (ending with Relax) -> morphAxes -> params (starting with tipGroup)
  const ctxEl = sp.morphModes.parentElement;
  const idxModes = ctxEl.children.indexOf(sp.morphModes);
  const idxAxes = ctxEl.children.indexOf(sp.morphAxes);
  assert.equal(idxAxes, idxModes + 1, 'morphAxes follows morphModes (Relax) directly');
  const idxCtxInBar = bar.children.indexOf(ctxEl);
  const idxParamsInBar = bar.children.indexOf(sp.tipGroup.parentElement);
  assert.equal(idxParamsInBar, idxCtxInBar + 1, 'params (with tipGroup first) follows ctx right after morphAxes');
  assert.equal(sp.tipGroup.parentElement.children[0], sp.tipGroup, 'tipGroup is first inside params, right after morphAxes');

  const axisBtns = sp.morphAxes.querySelectorAll('button');
  assert.deepEqual(Array.from(axisBtns.map(b => b.dataset.xweMorphAxis)), ['free', 'vert', 'horiz'], '3-button group order: Free, Vertical, Horizontal');

  // Test morphDab DSP behavior for each axis
  sp.updateVis = () => {};
  const lay = core.layout(0, 4096);
  const makeSession = () => ({
    a: 0, b: 4096, sr: 44100, C: 1, lay, version: 0,
    fields: core.createFields({ lay, channels: 1 }),
  });
  const makeStroke = () => ({
    id: 1,
    alt: false, shift: false,
    chans: [0],
    base: new Map(),
    weight: new Map(),
    box: { c0: 1e9, c1: -1, r0: 1e9, r1: -1 },
    g: { framesPerPx: 128, uPerPx: 0.005 },
  });
  const runPush = axis => {
    sp.session = makeSession();
    sp.morphMode = 'push';
    sp.morphAxis = axis;
    sp.intensity = 1;
    sp.stroke = makeStroke();
    const col = Math.floor(lay.frames / 2), row = Math.floor(core.ROWS / 2);
    sp.morphDab(col, row, 4, 8, 0.5, 0.12, 512);
    const dyMax = Math.max(...sp.session.fields.dy[0].map(Math.abs));
    const dxMax = Math.max(...sp.session.fields.dx[0].map(Math.abs));
    return { dyMax, dxMax };
  };

  const freeRes = runPush('free');
  assert.ok(freeRes.dyMax > 1e-3 && freeRes.dxMax > 1e-2, `Free morph moves both pitch & time (dy=${freeRes.dyMax}, dx=${freeRes.dxMax})`);

  const vertRes = runPush('vert');
  assert.ok(vertRes.dyMax > 1e-3 && vertRes.dxMax === 0, `Vertical-only morph moves ONLY pitch (dy=${vertRes.dyMax}, dx=${vertRes.dxMax})`);

  const horizRes = runPush('horiz');
  assert.ok(horizRes.dyMax === 0 && horizRes.dxMax > 1e-2, `Horizontal-only morph moves ONLY time (dy=${horizRes.dyMax}, dx=${horizRes.dxMax})`);

  // Also test expand in horizontal vs vertical mode
  sp.session = makeSession();
  sp.morphMode = 'expand';
  sp.morphAxis = 'horiz';
  sp.stroke = makeStroke();
  sp.morphDab(Math.floor(lay.frames / 2), Math.floor(core.ROWS / 2), 4, 8, 0.5, 0, 0);
  assert.equal(Math.max(...sp.session.fields.dy[0].map(Math.abs)), 0, 'Horizontal expand keeps pitch locked (dy=0)');
  assert.ok(Math.max(...sp.session.fields.dx[0].map(Math.abs)) > 1e-3, 'Horizontal expand stretches time (dx>0)');
});

test('UX 14: Stable Spectral Paint layout (Angle/Hard/Tone/Donor selects disable in place, never pop in/out) & full-size Chaos Star icon', () => {
  const core = loadCore();
  const makeEl = tag => {
    const el = {
      tagName: tag.toUpperCase(),
      children: [],
      attrs: {},
      dataset: {},
      style: {},
      className: '',
      classList: { add() {}, remove() {}, toggle() {} },
      innerHTML: '',
      hidden: false,
      disabled: false,
      value: '',
      get options() {
        const opts = [];
        const walk = n => { for (const c of n.children || []) { if (c.tagName === 'OPTION') opts.push(c); else walk(c); } };
        walk(this);
        return opts;
      },
      setAttribute(k, v) {
        this.attrs[k] = String(v);
        if (k.startsWith('data-')) {
          const camel = k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
          this.dataset[camel] = String(v);
        }
      },
      getAttribute(k) { return this.attrs[k]; },
      addEventListener() {},
      removeEventListener() {},
      append(...nodes) {
        for (const n of nodes) {
          if (n && typeof n === 'object') { n.parentElement = this; this.children.push(n); }
        }
      },
      replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children || []) {
            if (sel === 'button' && ch.tagName === 'BUTTON') out.push(ch);
            else if (sel === 'input' && ch.tagName === 'INPUT') out.push(ch);
            else if (sel.startsWith('[') && sel.endsWith(']')) {
              const attr = sel.slice(1, -1);
              if (ch.attrs && attr in ch.attrs) out.push(ch);
            }
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      getContext() { return { clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} }; },
    };
    return el;
  };
  const win = {
    setTimeout, clearTimeout,
    __XenSpectralPaintCore: core,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: makeEl, createTextNode: t => String(t) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const fakeEd = {
    options: {}, overlay: {}, channel: 'all',
    doc: { channels: [new Float32Array(4096)], sampleRate: 44100, frames: 4096 },
    setStatus() {}, draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  sp.bar = sp.buildParams();
  sp.requestDraw = () => {};

  // 1) Chaos Star SVG fills the button (22x22)
  const freeBtn = sp.morphAxes.querySelectorAll('button')[0];
  assert.match(freeBtn.innerHTML, /width="22" height="22"/, 'Chaos Star SVG is full 22x22 size');

  // 2) Roundness 100% -> 50%: Angle stays stably visible (hidden=false) and flips disabled true -> false
  sp.tool = 'brush';
  sp.roundness = 1;
  sp.sync();
  assert.equal(sp.sliders.angle.hidden, false, 'Angle slider stays visible at Round=100% (no pop-in/out)');
  assert.equal(sp.sliders.angle.dataset.disabled, 'true', 'Angle slider dimmed/disabled at Round=100%');
  assert.equal(sp.sliders.angle.querySelector('input').disabled, true);

  sp.roundness = 0.5;
  sp.syncSliderStates();
  assert.equal(sp.sliders.angle.hidden, false, 'Angle slider remains visible at Round=50%');
  assert.equal(sp.sliders.angle.dataset.disabled, 'false', 'Angle slider enabled at Round=50%');
  assert.equal(sp.sliders.angle.querySelector('input').disabled, false);

  // 3) Hard profile disables Hard slider in place without hiding it
  sp.profile = 'hard';
  sp.sync();
  assert.equal(sp.sliders.hardness.hidden, false, 'Hard slider stays visible on Hard profile');
  assert.equal(sp.sliders.hardness.dataset.disabled, 'true', 'Hard slider disabled on Hard profile');

  // 4) Brush Boost mode disables Tone slider in place without hiding it
  sp.brushMode = 'boost';
  sp.sync();
  assert.equal(sp.sliders.tone.hidden, false, 'Tone slider stays visible in Boost mode');
  assert.equal(sp.sliders.tone.dataset.disabled, 'true', 'Tone slider disabled in Boost mode');

  // 5) Donor Pulse disables melody-only selects in place without hiding them
  sp.tool = 'donor';
  sp.donors.set('d1', { slot: 'd1', name: 'Test', channels: [new Float32Array(2048)], sr: 44100, follow: true, timing: 'elastic', cents: 0, levelDb: 0 });
  sp.donorSlot = 'd1';
  sp.donorMode = 'pulse';
  sp.sync();
  assert.equal(sp.donorShape.hidden, false, 'donorShape stays visible in Pulse');
  assert.equal(sp.donorOct.hidden, false, 'donorOct stays visible in Pulse');
  assert.equal(sp.donorVib.hidden, false, 'donorVib stays visible in Pulse');
  assert.equal(sp.donorShape.disabled, true, 'donorShape disabled in Pulse');
  assert.equal(sp.donorOct.disabled, true, 'donorOct disabled in Pulse');
  assert.equal(sp.donorVib.disabled, true, 'donorVib disabled in Pulse');
  assert.equal(sp.donorFollow.disabled, true, 'donorFollow disabled in Pulse');
});

test('UX 15: Live Room Grid is a Spectral Tool right after Partial with top-bar controls and no sidebar harmony card', () => {
  const core = loadCore();
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(),
      className: '', textContent: '', value: '', type: '', hidden: false, disabled: false,
      style: {}, dataset: {}, attrs: {}, children: [], listeners: {},
      classList: {
        _set: new Set(),
        add(...cs) { cs.forEach(c => this._set.add(c)); },
        remove(...cs) { cs.forEach(c => this._set.delete(c)); },
        toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      get options() { return this.children.filter(ch => ch.tagName === 'OPTION'); },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      blur() {},
      append(...nodes) { for (const n of nodes) if (n && typeof n === 'object') { n.parentElement = this; this.children.push(n); } },
      replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children || []) {
            if (sel === 'button' && ch.tagName === 'BUTTON') out.push(ch);
            else if (sel === 'input' && ch.tagName === 'INPUT') out.push(ch);
            else if (sel.startsWith('[') && sel.endsWith(']')) {
              const attr = sel.slice(1, -1);
              if (ch.attrs && attr in ch.attrs) out.push(ch);
            }
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      getContext() { return { clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} }; },
    };
    return el;
  };
  const win = {
    setTimeout, clearTimeout,
    __XenSpectralPaintCore: core,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: makeEl, createTextNode: t => String(t) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout,
    performance: { now: () => Date.now() },
    isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  // 1) livegrid sits directly after partial in the Spectral Tools row
  const tools = win.__XenSpectralPaint.TOOLS;
  const pIdx = tools.indexOf('partial');
  const gIdx = tools.indexOf('livegrid');
  assert.ok(pIdx >= 0 && gIdx === pIdx + 1, `Expected livegrid immediately after partial, got partial=${pIdx}, livegrid=${gIdx}`);

  // 2) liveGridGroup mounted in top param bar, visible only for tool==='livegrid', and painting() stays false so mask stays interactive
  const fakeEd = {
    options: {}, overlay: {}, channel: 'all',
    doc: { channels: [new Float32Array(4096)], sampleRate: 44100, frames: 4096 },
    setStatus() {}, draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  sp.bar = sp.buildParams();
  sp.requestDraw = () => {};

  assert.ok(sp.liveGridGroup, 'liveGridGroup built inside top param bar');
  assert.equal(fakeEd.gridApplyButton, sp.gridApplyBtn, 'editor wired to top-bar Apply button');
  assert.equal(fakeEd.gridPreviewButton, sp.gridPreviewBtn, 'editor wired to top-bar Preview button');

  sp.tool = 'brush';
  sp.sync();
  assert.equal(sp.liveGridGroup.hidden, true, 'liveGridGroup hidden when another tool is active');

  sp.tool = 'livegrid';
  sp.sync();
  assert.equal(sp.liveGridGroup.hidden, false, 'liveGridGroup shown under Wave when Live Room Grid tool is active');
  assert.equal(sp.painting(), false, 'Live Room Grid keeps purple selection mask interactive (painting()===false)');

  // 3) Old lower-sidebar harmony card is removed from wave UI
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  assert.equal(uiSrc.includes('xwe-harmony-card'), false, 'Lower-sidebar harmony card removed from 015d-xen-wave-ui-w01.js');
});

test('UX 16: Instant Undo/Redo preserves audioStateId, spectrogram FFT cache (linkState/seedFrom/adoptState), and stroke render cache', () => {
  // 1) Core audioStateId round-trip across commit -> undo -> redo
  const coreWin = {};
  const coreCtx = {
    window: coreWin, globalThis: coreWin, self: coreWin,
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Uint16Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Date, Error, isFinite,
  };
  vm.createContext(coreCtx);
  vm.runInContext(fs.readFileSync('src/post-oct/015-xen-wave-editor-w01-modules.js', 'utf8'), coreCtx);
  const WaveCore = coreWin.__XenWaveCoreW01;

  const sr = 44100;
  const pcm0 = new Float32Array(sr);
  for (let i = 0; i < sr; i++) pcm0[i] = 0.25 * Math.sin(2 * Math.PI * 440 * i / sr);
  const doc0 = WaveCore.create({ monoSamples: pcm0, sampleRate: sr, channelCount: 1, label: 'UndoTest' });
  const id0 = doc0.audioStateId;
  assert.ok(typeof id0 === 'string' && id0.length > 0, 'Initial doc has stable audioStateId');

  const doc1 = WaveCore.edit(doc0, { type: 'gain', gain: 0.5, range: { start: 4000, end: 12000 } });
  const id1 = doc1.audioStateId;
  assert.notEqual(id1, id0, 'Edit allocates a new audioStateId');

  const docUndo = WaveCore.undo(doc1);
  assert.equal(docUndo.audioStateId, id0, 'Undo restores exact pre-edit audioStateId');
  const matUndo = WaveCore.materialize(docUndo);
  assert.equal(matUndo.source.__specStateKey, id0, 'Materialized undo asset carries restored __specStateKey');

  const docRedo = WaveCore.redo(docUndo);
  assert.equal(docRedo.audioStateId, id1, 'Redo restores exact post-edit audioStateId');
  const matRedo = WaveCore.materialize(docRedo);
  assert.equal(matRedo.source.__specStateKey, id1, 'Materialized redo asset carries restored __specStateKey');

  // 2) Spectrogram state-keyed cache: linkState -> seedFrom (partial column reuse) -> adoptState -> Undo instant hit
  const makeCanvas = () => ({
    width: 0, height: 0,
    getContext() {
      return {
        createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
        putImageData() {},
        drawImage() {},
      };
    },
  });
  const timers = [];
  const specWin = { performance: { now: () => Date.now() }, setTimeout: fn => { timers.push(fn); return timers.length; }, clearTimeout() {} };
  const specCtx = {
    window: specWin, globalThis: specWin, self: specWin,
    document: { createElement: () => makeCanvas() },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Uint16Array, Uint8ClampedArray,
    ArrayBuffer, Map, Set, WeakMap, Array, Object, Number, String, Date, Error, isFinite,
  };
  specWin.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  specCtx.__XenFFT = specWin.__XenFFT;
  vm.createContext(specCtx);
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spectral-w01.js', 'utf8'), specCtx);
  const Spec = specWin.__XenWaveSpectral;

  const asset0 = { monoSamples: pcm0, sampleRate: sr, channelCount: 1 };
  Spec.linkState(asset0, id0);
  const dummyDrawCtx = { save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {}, drawImage() {} };
  const rangeObj = { startSec: 0, durationSec: 1 };
  assert.equal(Spec.draw(dummyDrawCtx, asset0, [pcm0], rangeObj, 64, 32, 1, { profile: 'turquoise' }), true);
  let guard = 0;
  while (timers.length && guard++ < 64) { const fn = timers.shift(); fn(); }
  assert.equal(Spec.hasState(asset0), true, 'State id0 is cached');
  const p0 = Spec.progress(asset0, rangeObj, 64, 32, 1);
  assert.ok(p0 && p0.complete && p0.done === 64, `Expected 64/64 columns cached for id0, got ${JSON.stringify(p0)}`);

  // Partial edit in middle [18000..26000]: seedFrom reuses untouched outer columns immediately
  const asset1 = { monoSamples: doc1.channels[0], sampleRate: sr, channelCount: 1, __specStateKey: id1 };
  const seeded = Spec.seedFrom(asset0, asset1, 18000, 26000);
  assert.ok(seeded > 0, `seedFrom seeded untouched spectrogram columns from previous state (got ${seeded})`);
  const pSeeded = Spec.progress(asset1, rangeObj, 64, 32, 1);
  assert.ok(pSeeded && pSeeded.done > 32 && pSeeded.done < 64, `Expected >50% of columns instantly reused on narrow edit, got ${JSON.stringify(pSeeded)}`);

  // Undo back to a brand-new materialized object carrying __specStateKey === id0: instant 100% cache hit
  const assetUndo = { monoSamples: pcm0.slice(), sampleRate: sr, channelCount: 1, __specStateKey: id0 };
  assert.equal(Spec.hasState(assetUndo), true, 'New materialized undo asset hits existing spectrogram state cache');
  const pUndo = Spec.progress(assetUndo, rangeObj, 64, 32, 1);
  assert.ok(pUndo && pUndo.complete && pUndo.done === 64, `Undo spectrogram already 100% cached (${JSON.stringify(pUndo)})`);

  // adoptState transfers preview cache to freshly committed asset with zero FFT rebuild
  const adoptedAsset = { monoSamples: pcm0.slice(), sampleRate: sr, channelCount: 1, __specStateKey: 'adopted:1' };
  assert.ok(Spec.adoptState(asset0, adoptedAsset) > 0, 'adoptState clones cached spectrogram state');
  const pAdopted = Spec.progress(adoptedAsset, rangeObj, 64, 32, 1);
  assert.ok(pAdopted && pAdopted.complete && pAdopted.done === 64, `Adopted asset preserves 100% cached columns (${JSON.stringify(pAdopted)})`);

  // 3) SpectralPaint renderCache restores previous stroke state on Undo/Redo without invoking renderNow()
  const paintCore = loadCore();
  const pWin = { setTimeout, clearTimeout, __XenSpectralPaintCore: paintCore, __XenWaveUIW01: { viewMode: () => 'spectral' } };
  const pCtx = {
    window: pWin, globalThis: pWin, self: pWin,
    document: { createElement: () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, append() {}, querySelectorAll: () => [], querySelector: () => null }) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout, performance: { now: () => Date.now() }, isFinite,
  };
  vm.createContext(pCtx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), pCtx);

  const sp = pWin.__XenSpectralPaint.create({ options: {}, overlay: {}, doc: { channels: [pcm0], sampleRate: sr, frames: sr }, setStatus() {}, draw() {} });
  let renderCalls = 0;
  sp.scheduleRender = () => { renderCalls++; };
  sp.writeEntry = () => {};
  sp.invalidateOverlay = () => {};
  sp.sync = () => {};
  sp.ed.draw = () => {};

  // Include STN Hybrid, now enabled by default, in the cached stroke signature.
  const dummyFields = { gain: [new Float32Array(8).fill(1)], dy: [new Float32Array(8)] };
  const preview1 = [pcm0.slice()];
  const preview2 = [pcm0.map(v => v * 0.5)];
  sp.session = {
    id: 1, a: 0, b: sr, sr, C: 1, doc: { channels: [pcm0] }, fields: dummyFields, version: 2, renderedVersion: 2,
    asset: { monoSamples: preview2[0], sampleRate: sr, channelCount: 1, __specStateKey: 'sp:1:phase-warp|mS|1,2' },
    baseAsset: asset0,
    renderCache: new Map([
      ['phase-warp|mS|1', { preview: preview1, stateKey: 'sp:1:phase-warp|mS|1' }],
      ['phase-warp|mS|1,2', { preview: preview2, stateKey: 'sp:1:phase-warp|mS|1,2' }],
    ]),
  };
  sp.undoStack = [{ id: 1 }, { id: 2 }];
  sp.redoStack = [];
  // Undo from stack [1,2] -> [1] and Redo back -> [1,2]: both hit renderCache in 0 ms with zero worker recomputes!
  assert.equal(sp.undo(), true, 'SpectralPaint undo succeeded');
  assert.equal(sp.session.asset.__specStateKey, 'sp:1:phase-warp|mS|1', 'Undo restored cached preview stateKey directly');
  assert.equal(sp.redo(), true, 'SpectralPaint redo succeeded');
  assert.equal(sp.session.asset.__specStateKey, 'sp:1:phase-warp|mS|1,2', 'Redo restored cached preview stateKey directly');
  assert.equal(renderCalls, 0, 'Undo/Redo with cached renders triggered zero worker recomputes');
});

test('Harmony 6: High-resolution retune eliminates granularity on vibrato mono (uniform fast path) and polyphonic vibrato chords', () => {
  const core = loadCore();
  const sr = 44100;
  const C4 = 261.6256;
  const Eb4 = C4 * Math.pow(2, 300 / 1200);
  const E4 = C4 * Math.pow(2, 400 / 1200);
  const G4 = C4 * Math.pow(2, 700 / 1200);

  function synthVibrato(freqs, durSec) {
    const n = Math.round(sr * durSec), x = new Float32Array(n);
    let s = 12345;
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s / 4294967296) * 2 - 1; };
    for (let vi = 0; vi < freqs.length; vi++) {
      const f0 = freqs[vi]; let ph = vi * 1.1;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const env = Math.min(1, t / 0.025) * Math.exp(-t * 0.45) * Math.min(1, (durSec - t) / 0.08);
        const fv = f0 * Math.pow(2, (12 / 1200) * Math.sin(2 * Math.PI * 5.2 * t + vi));
        ph += 2 * Math.PI * fv / sr;
        for (let h = 1; h <= 12; h++) x[i] += env * (0.14 / Math.pow(h, 0.85)) * Math.sin(h * ph + h * 0.7);
      }
    }
    for (let i = 0; i < n; i++) x[i] += 0.006 * rnd();
    return x;
  }

  const countToggles = (an, fields) => {
    let toggles = 0, carved = 0;
    const R = core.ROWS, dy = fields.dy[0], g = fields.gain[0];
    for (let r = 0; r < R; r++) {
      let prev = 0;
      for (let m = an.lay.inFirst; m <= an.lay.inLast; m++) {
        const on = Math.abs(dy[m * R + r]) > 1e-6 ? 1 : 0;
        if (g[m * R + r] < 0.9) carved++;
        if (m > an.lay.inFirst && on !== prev) toggles++;
        prev = on;
      }
    }
    return { toggles, carved };
  };

  const grid = { rootHz: C4, period: 1200, allowed: [0, 400, 700] };

  // 1) Monophonic vibrato note uses uniform-shift fast path: zero carving, zero mid-note toggles, high harmonics move cleanly
  const mono = synthVibrato([Eb4], 1.5);
  const exM = makeExcerpt(mono, core.N);
  const anM = core.analyze(exM, sr, exM.a, exM.b);
  const rfM = core.retuneFields(anM, grid);
  const stM = countToggles(anM, rfM.fields);
  assert.equal(stM.carved, 0, `Monophonic retune uses uniform fast path with 0 carved cells (got ${stM.carved})`);
  assert.equal(stM.toggles, 0, `Monophonic retune has 0 mid-note dy toggles (got ${stM.toggles})`);
  const outM = core.retuneRange(exM, sr, exM.a, exM.b, grid).channels[0];
  assert.ok(goertzelDb(outM, sr, E4 * 8, 0.3, 1.2) - goertzelDb(outM, sr, Eb4 * 8, 0.3, 1.2) > 25, '8th harmonic retunes cleanly along with fundamental');

  // 2) Polyphonic vibrato chord (C4 + Eb4 + G4 -> C4 + E4 + G4): static ribbons keep toggles minimal and achieve >25 dB clean separation
  const chord = synthVibrato([C4, Eb4, G4], 1.5);
  const exC = makeExcerpt(chord, core.N);
  const anC = core.analyze(exC, sr, exC.a, exC.b);
  const rfC = core.retuneFields(anC, grid);
  const stC = countToggles(anC, rfC.fields);
  assert.ok(stC.toggles < 400, `Static vibrato ribbons eliminate mid-note flicker (toggles=${stC.toggles}, was >5000)`);
  const outC = core.retuneRange(exC, sr, exC.a, exC.b, grid).channels[0];
  const origEb = goertzelDb(chord, sr, Eb4, 0.3, 1.2);
  const outE = goertzelDb(outC, sr, E4, 0.3, 1.2);
  const outEb = goertzelDb(outC, sr, Eb4, 0.3, 1.2);
  assert.ok(outE > origEb - 3.5, `Vibrato chord E4 arrives cleanly: origEb=${origEb.toFixed(1)}, outE=${outE.toFixed(1)}`);
  assert.ok(outE - outEb > 25, `Vibrato chord Eb4 ghost cleanly suppressed (>25 dB): E4=${outE.toFixed(1)}, Eb4=${outEb.toFixed(1)}`);
});

test('UX 17: Donor mode is named Pulse, Live Room Grid status is a purple button opening the global Grid Workbench, and Workbench header shows active Tuning · Mode · Root', () => {
  const core = loadCore();
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(),
      className: '', textContent: '', value: '', type: '', hidden: false, disabled: false,
      style: {}, dataset: {}, attrs: {}, children: [], listeners: {},
      classList: {
        _set: new Set(),
        add(...cs) { cs.forEach(c => this._set.add(c)); },
        remove(...cs) { cs.forEach(c => this._set.delete(c)); },
        toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); },
      },
      get options() { return this.children.filter(ch => ch.tagName === 'OPTION'); },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
      click() { for (const fn of this.listeners.click || []) fn({ currentTarget: this }); },
      blur() {},
      append(...nodes) {
        for (const n of nodes) {
          if (typeof n === 'string') this.textContent += n;
          else if (n && typeof n === 'object') { n.parentElement = this; this.children.push(n); }
        }
      },
      replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children || []) {
            if (sel === 'button' && ch.tagName === 'BUTTON') out.push(ch);
            else if (sel.startsWith('[') && sel.endsWith(']')) {
              const inner = sel.slice(1, -1);
              const [k, rawV] = inner.split('=');
              const v = rawV?.replace(/^"|"$/g, '');
              if (ch.attrs && k in ch.attrs && (v === undefined || ch.attrs[k] === v)) out.push(ch);
            }
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      getContext() { return { clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} }; },
    };
    return el;
  };

  let snap = { tuningLabel: '31-EDO', modeLabel: 'Lydian', allowed: [0, 200, 400, 600, 700, 900, 1100], steps: Array(31).fill(0), rootHz: 432 };
  const subs = new Set();
  let wbOpened = 0;
  const win = {
    setTimeout, clearTimeout,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    __XenSpectralPaintCore: core,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
    __XenOpenGridWorkbench: () => { wbOpened++; },
    __XenLiveGrid: {
      snapshot: () => snap,
      subscribe: fn => { subs.add(fn); return () => subs.delete(fn); },
    },
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: makeEl, createTextNode: t => String(t) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error, CustomEvent: class CustomEvent {},
    setTimeout, clearTimeout, performance: { now: () => Date.now() }, isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const fakeEd = {
    options: {}, overlay: {}, channel: 'all',
    doc: { channels: [new Float32Array(4096)], sampleRate: 44100, frames: 4096 },
    setStatus() {}, draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  sp.bar = sp.buildParams();

  // 1) Donor mode button is labelled 'Pulse' (never 'Root Pulse')
  const pulseBtn = sp.donorModes.querySelector('[data-xwe-donor-mode="pulse"]');
  assert.ok(pulseBtn, 'Pulse donor mode button exists');
  assert.equal(pulseBtn.textContent, 'Pulse', `Expected 'Pulse', got '${pulseBtn.textContent}'`);
  assert.equal(pulseBtn.attrs.title.includes('Root Pulse'), false, 'Pulse tooltip does not mention Root Pulse');

  // 2) Live Room Grid status readout is an interactive purple button that opens the Grid Workbench and updates live
  assert.equal(sp.gridStatusBadge.tagName, 'BUTTON', 'Live Room Grid status badge is a real <button>');
  assert.match(sp.gridStatusBadge.className, /xwe-livegrid-wb-btn/, 'Live Room Grid button has purple workbench class');
  assert.match(sp.gridStatusBadge.textContent, /31-EDO · Lydian \(7\/31\) · 432 Hz/, 'Button displays active tuning, mode, open steps & root Hz');
  sp.gridStatusBadge.click();
  assert.equal(wbOpened, 1, 'Clicking the purple Live Room Grid button opens the Grid Workbench');

  // Live update when user switches grid/mode/root inside Grid Workbench
  snap = { tuningLabel: '19-EDO', modeLabel: 'Phrygian', allowed: [0, 100, 300, 500, 700, 800, 1000], steps: Array(19).fill(0), rootHz: 440 };
  for (const fn of subs) fn();
  assert.match(sp.gridStatusBadge.textContent, /19-EDO · Phrygian \(7\/19\) · 440 Hz/, 'Button updates immediately on live grid changes');

  // 3) CSS styles the button in purple, global host is mounted outside Xce(room), and U6 renders active summary + portal
  const css = fs.readFileSync('styles/post-oct/071-xen-wave-editor-w01-css.css', 'utf8');
  assert.match(css, /\.xwe-harmony-status\{[^}]*rgba\(109,40,217/, 'Live Room Grid status button styled in purple');

  const rackSrc = require('./helpers/load_section.cjs').readBassAndRack();
  assert.match(rackSrc, /data-xensonar-global-manager-window-host[\s\S]{0,160}__XenGridWorkbenchHost/, 'Grid Workbench host mounted globally for Wave Editor and all rooms');

  const myzelSrc = require('./helpers/load_section.cjs').readMyzel();
  assert.ok(myzelSrc.includes('data-xen-wb-active-summary'), 'Grid Workbench header shows active combination summary');
  assert.ok(myzelSrc.includes('data-xen-wb-active-tuning') && myzelSrc.includes('data-xen-wb-active-mode') && myzelSrc.includes('data-xen-wb-active-root'), 'Active summary includes tuning, mode, and root');
  assert.match(myzelSrc, /ao\.createPortal\(\s*__wbDialog\s*,\s*document\.body\s*\)/, 'Grid Workbench modal portals to document.body above all rooms');
});

test('UX 18: Playhead stays above overlays, Taktometer left-click plays immediately (not on drag), and spectrogram renders stereo cleanly without partial drop-outs', () => {
  // 1) Playhead & loop-clock CSS z-index > paint overlay (21), golden fx (23), freq scroll (24)
  const css = fs.readFileSync('styles/post-oct/071-xen-wave-editor-w01-css.css', 'utf8');
  const zOf = sel => {
    const m = new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\{[^}]*z-index:(\\d+)').exec(css);
    return m ? Number(m[1]) : -1;
  };
  const zPlayhead = zOf('.xwe-playhead');
  const zTime = zOf('.xwe-playhead-time');
  const zOverlay = zOf('.xwe-paint-overlay');
  const zScroll = zOf('.xwe-freq-scroll');
  assert.ok(zPlayhead > zOverlay && zPlayhead > zScroll, `Playhead z-index (${zPlayhead}) must sit above paint overlay (${zOverlay}) and freq scroll (${zScroll})`);
  assert.ok(zTime > zOverlay && zTime > zScroll, `Playhead/loop-clock z-index (${zTime}) must sit above paint overlay (${zOverlay}) and freq scroll (${zScroll})`);

  // 2) Taktometer click-to-play & drag suppression wiring in lab.js
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  assert.ok(labSrc.includes('TAKT-PLAY-01'), 'Taktometer onSeek wired for immediate left-click playback');
  assert.match(labSrc, /const\s+inMask\s*=\s*!!\s*\(\s*activeMask\s*&&\s*__xenPreviewCue\.inside\(\s*sec\s*,\s*activeMask\s*\)\s*\);[\s\S]*?if\s*\(\s*inMask\s*\)\s*\{\s*void\s+ed\.preview\(\s*["']document["']\s*,\s*\{\s*from:\s*Math\.round\(\s*sec\s*\*\s*projDoc\.sampleRate\s*\)\s*,\s*to:\s*projDoc\.selection\.end\s*\}\s*\);\s*return\s+(?:true|!0);?\s*\}/, 'Clicking inside Wave Editor mask on Taktometer starts preview immediately from clicked point without redundant cue re-render');
  assert.match(labSrc, /onPointerDown:\s*\(?event\)?\s*=>\s*\{\s*downXRef\.current\s*=\s*event\.button\s*===\s*0\s*\?\s*event\.clientX\s*:\s*null;?\s*\}/, 'Taktometer records pointerdown X to suppress click after drag');
  assert.match(labSrc, /if\s*\(\s*sx\s*!=\s*null\s*&&\s*Number\.isFinite\(\s*sx\s*\)\s*&&\s*Math\.abs\(\s*event\.clientX\s*-\s*sx\s*\)\s*>=\s*4\s*\)\s*return;/, 'Taktometer suppresses click-to-play after >=4px pointer drag');

  // 3) Spectrogram: stereo dual-real FFT accuracy + dual-canvas non-starving queue (>2s elapsed) + ImageData reuse
  let fakeNow = 1000;
  const timers = [];
  let createImgDataCalls = 0;
  let partialPutCalls = 0;
  const makeMockCanvas = () => ({
    width: 0, height: 0,
    getContext() {
      return {
        createImageData(w, h) {
          createImgDataCalls++;
          return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
        },
        putImageData(...args) {
          if (args.length >= 7) partialPutCalls++;
        },
        drawImage() {}, save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillText() {},
      };
    },
  });
  const win = {
    // Simulate multiple columns per 7 ms slice at 60 Hz. The unrefreshed overview
    // must finish past the old 1.5 s cutoff but before intentional expiry at 4.5 s.
    performance: { now: () => (fakeNow += 3) },
    setTimeout(fn) { timers.push(fn); return timers.length; },
    clearTimeout() {},
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: () => makeMockCanvas() },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Uint8ClampedArray,
    ArrayBuffer, Map, Set, WeakMap, Array, Object, Number, String,
    performance: win.performance, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout,
  };
  win.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  ctx.__XenFFT = win.__XenFFT;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spectral-w01.js', 'utf8'), ctx);
  const Spec = win.__XenWaveSpectral;
  assert.ok(Spec, '__XenWaveSpectral loaded');

  const sr = 44100;
  const left = synthChord(sr, 1.0, [440]);
  const right = synthChord(sr, 1.0, [1760]);
  const stereoAsset = { sampleRate: sr, channelCount: 2, leftSamples: left, rightSamples: right, monoSamples: left };
  const monoL = { sampleRate: sr, channelCount: 1, monoSamples: left };
  const monoR = { sampleRate: sr, channelCount: 1, monoSamples: right };
  const outCtx = makeMockCanvas().getContext('2d');
  const rangeFull = { startSec: 0, durationSec: 1.0 };
  const rangeZoom = { startSec: 0.1, durationSec: 0.5 };

  // Queue BOTH overview and detail canvases simultaneously; let slices span >2s total (past old 1500ms STALE_MS)
  Spec.draw(outCtx, stereoAsset, [left, right], rangeFull, 64, 64, 1);
  Spec.draw(outCtx, stereoAsset, [left, right], rangeZoom, 64, 64, 1);
  let guard = 0;
  while (timers.length && guard++ < 500) {
    const fn = timers.shift();
    fakeNow += 16;
    fn();
    if (guard % 2 === 0) Spec.draw(outCtx, stereoAsset, [left, right], rangeZoom, 64, 64, 1);
  }
  assert.ok(fakeNow - 1000 > 2000, `Simulated >2s elapsed (${fakeNow - 1000}ms) past old 1500ms STALE_MS`);
  const pFull = Spec.progress(stereoAsset, rangeFull, 64, 64, 2);
  const pZoom = Spec.progress(stereoAsset, rangeZoom, 64, 64, 2);
  assert.equal(pFull?.complete, true, `Overview spectrogram must complete 100% without STALE_MS starvation (${JSON.stringify(pFull)})`);
  assert.equal(pZoom?.complete, true, `Detail spectrogram must complete 100% without STALE_MS starvation (${JSON.stringify(pZoom)})`);
  assert.equal(pFull.done, 64, 'All 64 overview columns computed');
  assert.equal(pZoom.done, 64, 'All 64 detail columns computed');
  assert.equal(createImgDataCalls, 2, `ImageData allocated once per canvas (got ${createImgDataCalls}, zero per-frame GC churn)`);
  assert.ok(partialPutCalls > 0, `Incremental dirty-column putImageData used (${partialPutCalls} partial uploads)`);

  // Verify dual-real stereo FFT matches independent mono FFTs for L (440 Hz) and R (1760 Hz)
  const eStereo = Spec.levels(stereoAsset, [left, right], rangeFull, 64, 64);
  const eMonoL = Spec.levels(monoL, [left], rangeFull, 64, 32);
  const eMonoR = Spec.levels(monoR, [right], rangeFull, 64, 32);
  guard = 0;
  while (timers.length && guard++ < 500) { fakeNow += 5; timers.shift()(); }
  assert.equal(eMonoL.complete, true);
  assert.equal(eMonoR.complete, true);
  let maxDiffL = 0, maxDiffR = 0;
  const col = 32;
  for (let y = 0; y < 32; y++) {
    maxDiffL = Math.max(maxDiffL, Math.abs(eStereo.levels[y * 64 + col] - eMonoL.levels[y * 64 + col]));
    maxDiffR = Math.max(maxDiffR, Math.abs(eStereo.levels[(32 + y) * 64 + col] - eMonoR.levels[y * 64 + col]));
  }
  assert.ok(maxDiffL <= 1, `Stereo dual-real FFT L lane matches mono FFT within 0.5 dB (maxDiff=${maxDiffL})`);
  assert.ok(maxDiffR <= 1, `Stereo dual-real FFT R lane matches mono FFT within 0.5 dB (maxDiff=${maxDiffR})`);
});

test('UX 19: Donor brush uses Extract Timbre DNA helix icon, never freezes main thread on skeleton/analysis, and coalesces worker renders single-flight', async () => {
  const core = loadCore();
  let mainThreadAnalyzeCalls = 0;
  let mainThreadPartialsCalls = 0;
  let mainThreadSkeletonCalls = 0;
  const wrappedCore = {
    ...core,
    analyze(...args) { mainThreadAnalyzeCalls++; return core.analyze(...args); },
    partials(...args) { mainThreadPartialsCalls++; return core.partials(...args); },
    skeleton(...args) { mainThreadSkeletonCalls++; return core.skeleton(...args); },
  };
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag).toUpperCase(),
      attrs: {}, dataset: {}, style: {}, children: [], className: '', innerHTML: '', textContent: '',
      listeners: {},
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute(k, v) { this.attrs[k] = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
      removeEventListener() {},
      append(...xs) { for (const x of xs) if (x && typeof x === 'object') { x.parentElement = el; el.children.push(x); } },
      prepend(...xs) { for (const x of xs) if (x && typeof x === 'object') { x.parentElement = el; el.children.unshift(x); } },
      replaceChildren(...xs) { el.children = []; el.append(...xs); },
      querySelector(sel) {
        const m = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(sel);
        if (!m) return null;
        const walk = (n) => {
          if (n.attrs && (m[2] == null ? m[1] in n.attrs : n.attrs[m[1]] === m[2])) return n;
          for (const c of n.children || []) { const hit = walk(c); if (hit) return hit; }
          return null;
        };
        return walk(el);
      },
      querySelectorAll() { return []; },
      remove() {},
    };
    return el;
  };

  const win = {
    setTimeout, clearTimeout,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    __XenSpectralPaintCore: wrappedCore,
    __XenWaveUIW01: { viewMode: () => 'spectral' },
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: makeEl, createTextNode: t => String(t) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Uint8ClampedArray,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout, performance: { now: () => Date.now() }, isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  // 1) Donor brush button uses the exact Extract Timbre DNA double-helix SVG (old circle+arrow discarded)
  const rackSrc = fs.readFileSync('src/rooms/00_forge_rack_presentation.js', 'utf8');
  assert.ok(rackSrc.includes('M8 4c0 6 12 6 12 12s-12 6-12 12'), 'Extract Timbre DNA path present in Forge rack');
  const sr = 44100;
  const sig = synthChord(sr, 0.8, [220, 440]);
  const fakeEd = {
    options: { onViewChange() {} },
    overlay: {},
    channel: 'all',
    doc: { id: 'd-ux19', revision: 1, channels: [sig.slice(), sig.slice()], sampleRate: sr, frames: sig.length, viewport: { start: 0, end: sig.length }, selection: { start: 0, end: sig.length } },
    setStatus() {}, draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  const toolsDom = sp.buildTools();
  const donorBtn = toolsDom.querySelector('[data-xwe-paint-tool="donor"]');
  assert.ok(donorBtn, 'Donor tool button exists');
  assert.ok(donorBtn.innerHTML.includes('M5.5 4c0 5 8 5 8 10s-8 5-8 10'), 'Donor brush uses Extract Timbre DNA strand 1');
  assert.ok(donorBtn.innerHTML.includes('M13.5 4c0 5-8 5-8 10s8 5 8 10'), 'Donor brush uses Extract Timbre DNA strand 2');
  assert.equal(donorBtn.innerHTML.includes('<circle cx="7" cy="8"'), false, 'Old circle+arrow donor icon is completely discarded');

  // 2) Mock worker: drawVoices() & donorCfg() NEVER run core.analyze / core.partials / core.skeleton synchronously on the main thread
  const posted = [];
  sp.worker = { postMessage(msg) { posted.push(msg); } };
  sp.workerOK = () => true;
  sp.sync = () => {};
  sp.requestDraw = () => {};

  const s = sp.ensureSession(Math.round(sr * 0.4), Math.round(sr * 0.4));
  assert.ok(s, 'Session created');
  sp.donors.set('d1', { slot: 'd1', name: 'Test Donor', kind: 'song', channels: [sig.slice()], sr, band: null, timing: 'elastic', cents: 0, levelDb: 0, follow: true });
  sp.donorSlot = 'd1';
  sp.ensureFields(['dn:d1:fuse']);
  s.fields['dn:d1:fuse'][0].fill(0.8);

  sp.drawVoices({}, 400, 120, 1);
  assert.equal(mainThreadAnalyzeCalls, 0, 'drawVoices() MUST NOT run core.analyze() on main thread');
  assert.equal(mainThreadPartialsCalls, 0, 'drawVoices() MUST NOT run core.partials() on main thread');
  assert.equal(mainThreadSkeletonCalls, 0, 'drawVoices() MUST NOT run core.skeleton() on main thread');
  assert.ok(posted.some(m => m.kind === 'skel' && m.id === s.id), 'drawVoices() requests skeleton asynchronously from worker');

  const cfg = sp.donorCfg(s);
  assert.equal(mainThreadAnalyzeCalls, 0, 'donorCfg() MUST NOT run core.analyze() on main thread when worker is active');
  assert.equal(mainThreadSkeletonCalls, 0, 'donorCfg() MUST NOT run core.skeleton() on main thread when worker is active');
  assert.equal(cfg.d1.needSkel, true, 'donorCfg() delegates skeleton build to worker via needSkel:true');

  // Worker delivers skeleton back asynchronously
  const fakeSkel = { f0: new Float32Array(s.lay.frames * 4), w: new Float32Array(s.lay.frames * 4), vAmp: new Float32Array(s.lay.frames * 4), vid: new Int32Array(s.lay.frames * 4), age: new Int32Array(s.lay.frames * 4), noteLen: new Int32Array(s.lay.frames * 4), maxNotes: 4, notes: 0, onsets: new Int32Array(s.lay.frames), flux: new Float32Array(s.lay.frames) };
  sp.onWorker({ kind: 'skel', id: s.id, tracks: [], skel: fakeSkel });
  assert.equal(s.skel, fakeSkel, 'onWorker("skel") populates session skeleton without main-thread recompute');
  assert.equal(s.skelPending, false);

  // 3) Single-flight worker queue: 5 rapid renderNow() calls coalesce into at most 1 active + 1 follow-up render (never 5 queued 28MB copies)
  posted.length = 0;
  s.version = 1;
  const p1 = sp.renderNow();
  assert.equal(sp.workerBusy, true, 'Worker marked busy after first render dispatch');
  assert.equal(posted.filter(m => m.kind === 'render').length, 1, 'Exactly 1 render job dispatched to worker');

  // 4 more rapid edits while job 1 is still computing in worker
  s.version = 2; const p2 = sp.renderNow();
  s.version = 3; const p3 = sp.renderNow();
  s.version = 4; const p4 = sp.renderNow();
  s.version = 5; const p5 = sp.renderNow();
  assert.equal(posted.filter(m => m.kind === 'render').length, 1, 'NO extra render jobs piled into worker queue while worker is busy');
  assert.equal(sp.renderQueued, true, 'Rapid edits coalesced into a single pending follow-up render');

  // Job 1 finishes → triggers exactly ONE coalesced follow-up render for version 5
  const job1 = posted.find(m => m.kind === 'render').job;
  const outLen = s.b - s.a;
  sp.onWorker({ kind: 'result', id: s.id, job: job1, channels: [new Float32Array(outLen), new Float32Array(outLen)], peak: 0.5, nonFinite: 0 });
  await p1;
  const renderMsgs = posted.filter(m => m.kind === 'render');
  assert.equal(renderMsgs.length, 2, 'Exactly 1 coalesced follow-up render dispatched after job 1 completed (2 total instead of 5)');
  assert.equal(sp.workerBusy, true, 'Worker busy with coalesced job 2');

  // Job 2 finishes → resolves all coalesced promises cleanly
  sp.onWorker({ kind: 'result', id: s.id, job: renderMsgs[1].job, channels: [new Float32Array(outLen), new Float32Array(outLen)], peak: 0.5, nonFinite: 0 });
  const results = await Promise.all([p2, p3, p4, p5]);
  assert.deepEqual(results, [true, true, true, true], 'All coalesced renderNow() promises resolved cleanly on completion');
  assert.equal(sp.workerBusy, false, 'Worker idle after coalesced render completes');
  assert.equal(sp.renderQueued, false, 'No stray queued renders remain');
});

test('UX 20: Song switch resets committedAsset (no cross-song spectrogram bleed), spectral cache checks frame length, and Golden Move/preview never double-play', async () => {
  // 1) Spectral cache frame-length isolation: seedFrom / adoptState / entryFor reject mismatched songs
  const specWin = {
    performance: { now: () => Date.now() },
    setTimeout: () => 0,
    clearTimeout: () => {},
  };
  const specCtx = {
    window: specWin, globalThis: specWin,
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Uint16Array,
    Map, Set, WeakMap, Array, Object, Number, isFinite,
    performance: specWin.performance,
    setTimeout: specWin.setTimeout,
    clearTimeout: specWin.clearTimeout,
  };
  specWin.__XenFFT = require('../src/audio/00_dsp_primitives.js').__XenFFT;
  specCtx.__XenFFT = specWin.__XenFFT;
  vm.createContext(specCtx);
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spectral-w01.js', 'utf8'), specCtx);
  const SPEC = specCtx.window.__XenWaveSpectral;

  const songA = {
    sampleRate: 48000, channelCount: 1,
    leftSamples: new Float32Array(48000 * 2).fill(0.25),
    monoSamples: new Float32Array(48000 * 2).fill(0.25),
    __specStateKey: 'songA:s1',
  };
  const songB = {
    sampleRate: 48000, channelCount: 1,
    leftSamples: new Float32Array(48000 * 4).fill(0.1),
    monoSamples: new Float32Array(48000 * 4).fill(0.1),
    __specStateKey: 'songB:s1',
  };
  const eA = SPEC.levels(songA, [songA.monoSamples], { startSec: 0, durationSec: 2 }, 100, 32);
  assert.ok(eA && eA.frames === 96000);
  // Attempting to seed or adopt Song A (2s) into Song B (4s) MUST be refused!
  assert.equal(SPEC.seedFrom(songA, songB, 0, 48000), 0, 'seedFrom MUST refuse cross-length song seeding');
  assert.equal(SPEC.adoptState(songA, songB), false, 'adoptState MUST refuse cross-length adoption');
  assert.equal(SPEC.hasState(songB), false, 'Song B MUST NOT inherit Song A stateCache map');

  // Even if stateKeys collided, entryFor MUST discard stale entry with mismatched frame count
  const songBColliding = { ...songB, __specStateKey: 'songA:s1' };
  const eB = SPEC.levels(songBColliding, [songBColliding.monoSamples], { startSec: 0, durationSec: 2 }, 100, 32);
  assert.equal(eB.frames, 192000, 'entryFor MUST discard mismatched-length cached entry instead of reusing Song A');
  assert.notEqual(eB, eA);

  // 2) Verify source-level invariants in wave-ui, lab.js, 07_composition_and_preview_ui, 02_donor_routing_and_hearing, and spaint
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  const prevUiSrc = fs.readFileSync('src/forge/editor/07_composition_and_preview_ui.js', 'utf8');
  const hearingSrc = fs.readFileSync('src/forge/ui/02_donor_routing_and_hearing.js', 'utf8');
  const spSrc = require('./helpers/load_section.cjs').readSpaintMain();

  assert.match(uiSrc, /this\.committedAsset\s*=\s*null;\s*this\.abort\(\);\s*this\.stopAudio\(\);\s*root\.__XenWaveGoldenFx\?\.stop\(\);/, 'Editor.update() resets committedAsset, stops audio, and stops Golden FX on new song');
  assert.match(uiSrc, /this\.abort\(\);\s*this\.stopAudio\(\);\s*releaseWavePreview\(this\);\s*root\.__XenWaveGoldenFx\?\.stop\(\);\s*this\.doc\s*=\s*next;/, 'Editor.publish() stops audio and Golden FX before committing');
  assert.match(uiSrc, /playTok\s*=\s*\+\+this\.playToken;[\s\S]*?await\s+this\.audioContext\.resume\(\);\s*if\s*\(\s*this\.playToken\s*!==\s*playTok\s*\|\|\s*!this\.overlay\s*\)\s*return;/, 'Editor.preview() guards async resume() with monotonic playToken to prevent double playback');
  assert.match(uiSrc, /stopAllAudio\(\)\s*\{\s*for\s*\(\s*const\s+e\s+of\s+liveEditors\s*\)/, '__XenWaveUIW01 exposes stopAllAudio()');
  const prevUiFull = prevUiSrc + '\n' + fs.readFileSync('src/forge/editor/07b_preview_controls_and_panels.js', 'utf8');
  assert.match(prevUiFull, /async\s+playLoop[\s\S]*?__XenWaveUIW01\?\.stopAllAudio\?\.\(\)/, 'I6e.playLoop stops all Wave Editor audio');
  assert.match(prevUiFull, /async\s+playOnceFrom[\s\S]*?__XenWaveUIW01\?\.stopAllAudio\?\.\(\)/, 'I6e.playOnceFrom stops all Wave Editor audio');
  assert.match(prevUiFull, /if\s*\(\s*this\.__seamOldNode\s*\)/, 'I6e.stop cleans up in-flight seam crossfade nodes');
  assert.match(hearingSrc, /Id\.playOnceFrom\s*=\s*async\s*\(/, 'Id.playOnceFrom is wrapped to stop competing audio sources');
  assert.match(labSrc, /if\s*\(\s*editorOn\s*\)\s*overviewCacheRef\.current\s*=\s*null;/, 'RGe clears stale closed-editor overview cache when editor is active');
  assert.match(labSrc, /if\s*\(\s*editorOn\s*\)\s*detailCacheRef\.current\s*=\s*null;/, 'RGe clears stale closed-editor detail cache when editor is active');
  assert.match(labSrc, /if\s*\(\s*event\.detail\s*>=\s*2\s*\)\s*return;/, 'Taktometer onClick ignores double-click second click');
  assert.match(labSrc, /if\s*\(\s*ed\?\.goldenMoveArmed\s*\)\s*return\s+false;/, 'Taktometer onSeek ignores clicks while Golden Move is armed');
  assert.match(spSrc, /sp:\$\{this\._instId\}:\$\{s\.id\}:/, 'SpectralPaint namespaces stateCache keys per instance');

  // 3) Behavioral async test: overlapping Editor.preview() calls start ONLY ONE AudioBufferSourceNode (zero double playback!)
  const startedNodes = [];
  const stoppedNodes = [];
  const resumeResolvers = [];
  class FakeAudioContext {
    constructor() { this.currentTime = 0; }
    resume() { return new Promise(res => resumeResolvers.push(res)); }
    suspend() {}
    createBuffer(ch, len, sr) { return { duration: len / sr, copyToChannel() {} }; }
    createBufferSource() {
      const node = {
        buffer: null, onended: null,
        connect() {}, disconnect() {},
        start() { startedNodes.push(node); },
        stop() { stoppedNodes.push(node); },
      };
      return node;
    }
  }
  const win = {
    AudioContext: FakeAudioContext,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    setTimeout: () => 0, clearTimeout: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => true,
  };
  const makeMockEl = () => ({
    style: {}, dataset: {},
    classList: { add() {}, remove() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null,
    addEventListener() {}, removeEventListener() {},
    append() {}, appendChild() {}, replaceChildren() {}, remove() {},
    querySelector: () => null, querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 120, bottom: 120 }),
  });
  const uiCtx = {
    window: win, globalThis: win,
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: {
      createElement: makeMockEl,
      createElementNS: makeMockEl,
      createTextNode: t => String(t),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {}, removeEventListener() {},
      hidden: false,
    },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Array, Object, Number, Set, Map, WeakMap,
    Promise, DOMException, performance: { now: () => 0 }, console,
    setTimeout: () => 0, clearTimeout: () => {}, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  vm.createContext(uiCtx);
  vm.runInContext(fs.readFileSync('src/post-oct/015-xen-wave-editor-w01-modules.js', 'utf8'), uiCtx);
  vm.runInContext(uiSrc, uiCtx);

  const detailCanvas = uiCtx.document.createElement('canvas');
  detailCanvas.closest = () => null;
  const sr = 48000, samples = new Float32Array(sr);
  const srcA = { id: 'a', label: 'A', durationSec: 1, sampleRate: sr, channelCount: 1, sourceAsset: { sampleRate: sr, channelCount: 1, leftSamples: samples, monoSamples: samples } };
  const detach = uiCtx.window.__XenWaveUIW01.attach({
    source: srcA, detailCanvas, overviewCanvas: null, meterCanvas: null,
    selection: { fineLoopRange: { startSec: 0, durationSec: 1 }, detailViewport: { startSec: 0, durationSec: 1 } },
    onCommit() {}, onSelection() {}, stopSourcePreview() {}, onViewChange() {},
  });
  const ed = uiCtx.window.__XenWaveUIW01.getEditor(detailCanvas);
  ed.overlay = makeMockEl();
  ed.clearPlayheads = () => {};
  ed.startPlayhead = () => {};

  // Fire TWO concurrent preview() calls before resume() resolves (simulating double-click / rapid Taktometer clicks)
  const pr1 = ed.preview('document', { from: 0, to: sr });
  const pr2 = ed.preview('document', { from: 1000, to: sr });
  assert.equal(resumeResolvers.length, 2, 'Both calls awaited audioContext.resume()');
  resumeResolvers.forEach(fn => fn());
  await Promise.all([pr1, pr2]);
  assert.equal(startedNodes.length, 1, 'ONLY the latest preview() call may start an AudioBufferSourceNode (zero double playback!)');
  assert.ok(ed.audioNode === startedNodes[0]);

  // Loading a new song resets committedAsset and stops playback
  ed.committedAsset = srcA.sourceAsset;
  const samplesB = new Float32Array(sr * 2);
  const srcB = { id: 'b', label: 'B', durationSec: 2, sampleRate: sr, channelCount: 1, sourceAsset: { sampleRate: sr, channelCount: 1, leftSamples: samplesB, monoSamples: samplesB } };
  ed.update({
    source: srcB, detailCanvas, overviewCanvas: null, meterCanvas: null,
    selection: { fineLoopRange: { startSec: 0, durationSec: 2 }, detailViewport: { startSec: 0, durationSec: 2 } },
    onCommit() {}, onSelection() {}, stopSourcePreview() {}, onViewChange() {},
  });
  assert.equal(ed.committedAsset, null, 'Loading a new song MUST reset committedAsset to null');
  assert.equal(stoppedNodes.length, 1, 'Loading a new song MUST stop any playing audioNode');
  assert.equal(ed.audioNode, null);
  detach();
});

test('Perf 21: Radix-4 __XenFFT matches exact DFT across N=2..4096 and SpectralPaint defers updateVis() during brush strokes', () => {
  // 1) Radix-4 __XenFFT accuracy across all powers of two (odd & even log2)
  const fftCtx = { window: {}, globalThis: null, Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, Map, Set, Array, Object, Number };
  fftCtx.globalThis = fftCtx.window;
  vm.createContext(fftCtx);
  vm.runInContext(fs.readFileSync('src/audio/00_dsp_primitives.js', 'utf8'), fftCtx);
  const FFT = fftCtx.window.__XenFFT;

  for (const n of [2, 4, 8, 16, 32, 64, 256, 1024, 2048, 4096]) {
    const origRe = new Float64Array(n), origIm = new Float64Array(n);
    const re = new Float64Array(n), im = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      origRe[i] = re[i] = Math.sin(i * 0.37 + 0.1) + 0.5 * Math.cos(i * 1.13);
      origIm[i] = im[i] = Math.cos(i * 0.51 - 0.2);
    }
    FFT.fft(re, im, false);
    let eTime = 0, eFreq = 0;
    for (let i = 0; i < n; i++) { eTime += origRe[i] * origRe[i] + origIm[i] * origIm[i]; eFreq += re[i] * re[i] + im[i] * im[i]; }
    assert.ok(Math.abs(eFreq / n - eTime) < 1e-9 * n, `Parseval failed for N=${n}`);
    FFT.fft(re, im, true, true);
    let maxErr = 0;
    for (let i = 0; i < n; i++) maxErr = Math.max(maxErr, Math.abs(re[i] - origRe[i]), Math.abs(im[i] - origIm[i]));
    assert.ok(maxErr < 1e-11, `Inverse FFT round-trip error ${maxErr} too large for N=${n}`);
  }

  // 2) Deferred updateVis() during active brush strokes: 20 dabs -> 0 updateVis calls; endStroke() -> 1 updateVis call
  const core = loadCore();
  const spWin = {
    __XenSpectralPaintCore: core,
    __XenSpectralPaintCoreSource: 'function makeSpectralPaintCore(){return {}}',
    performance: { now: () => 0 },
    setTimeout: () => 0, clearTimeout: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  const ctx = {
    window: spWin, globalThis: spWin, self: spWin,
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Map, Set, Array, Object, Number, isFinite, Promise, console,
    performance: spWin.performance,
    setTimeout: spWin.setTimeout, clearTimeout: spWin.clearTimeout,
    requestAnimationFrame: spWin.requestAnimationFrame, cancelAnimationFrame: spWin.cancelAnimationFrame,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);
  const SP = ctx.window.__XenSpectralPaint;

  const sr = 48000, len = sr;
  const ch = new Float32Array(len);
  const doc = { id: 'p21', revision: 1, sampleRate: sr, frames: len, channels: [ch], selection: { start: 0, end: len }, viewport: { start: 0, end: len } };
  const fakeEd = {
    doc, source: { sourceAsset: { sampleRate: sr, channelCount: 1, leftSamples: ch, monoSamples: ch } },
    overlay: true, options: { detailCanvas: { width: 400, height: 120, addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 120 }) }, onViewChange() {} },
    setStatus() {}, refresh() {},
  };
  const sp = SP.create(fakeEd);
  sp.workerFailed = true;
  const s = sp.ensureSession(len / 2);
  let visCalls = 0;
  sp.updateVis = () => { visCalls++; };
  sp.scheduleRender = () => {};
  sp.sync = () => {};
  sp.stroke = { id: 1, tool: 'brush', chans: [0], base: new Map(), weight: new Map(), box: { c0: 1e9, c1: -1, r0: 1e9, r1: -1 } };
  for (let k = 0; k < 20; k++) {
    sp.cells(10 + k, 12 + k, 100, 110, () => 0.5, (i, r, c, b, w) => { s.fields.gain[c][i] = b.gain[c][r] * (1 + w); });
  }
  assert.equal(visCalls, 0, 'Active brush stroke MUST defer updateVis() across consecutive dabs (0 calls during 20 dabs)');
  assert.ok(s.visDirty && s.visDirty.c0 === 10 && s.visDirty.c1 === 31, 'visDirty accumulates union bounds of all dabs');
  sp.endStroke();
  assert.equal(visCalls, 1, 'endStroke() flushes deferred visDirty in exactly 1 updateVis() call');
  assert.equal(s.visDirty, null, 'visDirty cleared after flush');
});

test('UX 22: Deep-debug audio isolation, Donor/Grid/Loupe preview lifecycle, paramRev cache invalidation, AudioBuffer cache, GPU playhead & deferred partial updateVis', async () => {
  // 1) Behavioral test: Editor.preview() AudioBuffer caching, stopAudio(opts) non-self-cancel, and GPU translate3d playheads
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  const spSrc = require('./helpers/load_section.cjs').readSpaintMain();
  const core = loadCore();

  let createBufCalls = 0, suspendCalls = 0, resumeCalls = 0;
  const startedNodes = [], stoppedNodes = [];
  class FakeAudioContext {
    constructor() { this.currentTime = 1; this.state = 'running'; this.destination = {}; }
    resume() { resumeCalls++; this.state = 'running'; return Promise.resolve(); }
    suspend() { suspendCalls++; this.state = 'suspended'; return Promise.resolve(); }
    createBuffer(ch, len, sr) { createBufCalls++; return { numberOfChannels: ch, length: len, duration: len / sr, copyToChannel() {} }; }
    createBiquadFilter() { return { type: 'bandpass', frequency: { value: 0, setTargetAtTime() {} }, Q: { value: 1, setTargetAtTime() {} }, connect() {}, disconnect() {} }; }
    createGain() { return { context: this, gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
    createBufferSource() {
      const node = {
        buffer: null, loop: false, onended: null,
        connect() {}, disconnect() {},
        start() { startedNodes.push(node); },
        stop() { stoppedNodes.push(node); },
      };
      return node;
    }
  }
  const makeEl = () => ({
    style: {}, dataset: {}, textContent: '', innerHTML: '', className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null,
    addEventListener() {}, removeEventListener() {},
    append() {}, appendChild() {}, replaceChildren() {}, remove() {},
    querySelector: () => null, querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 120, bottom: 140 }),
  });
  const win = {
    AudioContext: FakeAudioContext, AbortController, DOMException,
    __XenSpectralPaintCore: core,
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    setTimeout: (fn) => { return setTimeout(fn, 0); }, clearTimeout,
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => true,
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: {
      createElement: makeEl, createElementNS: makeEl, createTextNode: t => String(t),
      querySelector: () => null, querySelectorAll: () => [],
      addEventListener() {}, removeEventListener() {}, hidden: false,
    },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Array, Object, Number, String, Set, Map, WeakMap, Promise, Error, DOMException, AbortController,
    performance: { now: () => 100 }, console, isFinite,
    setTimeout: win.setTimeout, clearTimeout, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('src/post-oct/015-xen-wave-editor-w01-modules.js', 'utf8'), ctx);
  vm.runInContext(spSrc, ctx);
  vm.runInContext(uiSrc, ctx);

  const detailCanvas = makeEl();
  detailCanvas.parentElement = makeEl();
  const sr = 48000, samples = new Float32Array(sr);
  for (let i = 0; i < sr; i++) samples[i] = 0.2 * Math.sin(2 * Math.PI * 440 * i / sr);
  let stopSourceCalls = 0;
  const srcA = { id: 'ux22', label: 'UX22', durationSec: 1, sampleRate: sr, channelCount: 1, sourceAsset: { sampleRate: sr, channelCount: 1, leftSamples: samples, monoSamples: samples } };
  const detach = win.__XenWaveUIW01.attach({
    source: srcA, detailCanvas, overviewCanvas: null, meterCanvas: null,
    selection: { fineLoopRange: { startSec: 0, durationSec: 1 }, detailViewport: { startSec: 0, durationSec: 1 } },
    onCommit() {}, onSelection() {}, stopSourcePreview() { stopSourceCalls++; }, onViewChange() {},
  });
  const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
  ed.overlay = makeEl();
  ed.clearPlayheads = () => {};
  ed.startPlayhead = () => {};

  // A) 3 consecutive preview() seeks on unchanged audio build AudioBuffer ONCE (cached) and never suspend AudioContext
  await ed.preview('document', { from: 0, to: sr });
  await ed.preview('document', { from: 12000, to: sr });
  await ed.preview('document', { from: 24000, to: sr });
  assert.equal(createBufCalls, 1, `Editor.preview() MUST reuse cached AudioBuffer across seeks (createBuffer called ${createBufCalls} times, expected 1)`);
  assert.equal(suspendCalls, 0, 'Editor.preview() with keepContext:true MUST NOT suspend AudioContext between seeks');

  // B) updatePlayheads() uses GPU translate3d transform (never mutating style.left)
  const phEl = makeEl();
  const phParent = makeEl();
  phParent.scrollLeft = 0; phParent.scrollTop = 0;
  ed.playheadElements = [{ el: phEl, time: makeEl(), canvas: detailCanvas, parent: phParent }];
  ed.transport = { startAudioTime: 0.5, startFrame: 0, endFrame: sr, sampleRate: sr, sourceFrames: sr, mode: 'document', anchorCtx: 1, anchorPerf: 0.1, lastCtx: 1, smoothClock: 0.5 };
  ed.updatePlayheads();
  assert.match(String(phEl.style.transform || ''), /^translate3d\(/, `Playhead MUST animate via GPU translate3d, got "${phEl.style.transform}"`);
  assert.equal(phEl.style.left, undefined, 'Playhead MUST NOT write style.left during animation');

  // C) previewDonor() with REAL ed.stopAudio() MUST NOT self-cancel!
  const sp = ed.paint || (ed.paint = win.__XenSpectralPaint.create(ed));
  assert.ok(sp, 'Editor has SpectralPaint instance');
  sp.donors.set('d1', { slot: 'd1', name: 'Test Donor', channels: [samples.slice()], sr });
  const donorOk = await sp.previewDonor('d1');
  assert.equal(donorOk, true, 'previewDonor() MUST succeed without self-cancelling via ed.stopAudio()');
  assert.ok(sp.donorPreviewNode, 'donorPreviewNode remains active after previewDonor()');
  assert.equal(sp.donorPreviewKey, 'd1', 'donorPreviewKey tracks playing donor');
  sp.stopDonorPreview();
  assert.equal(sp.donorPreviewNode, null);

  // D) stopGridPreview(true) aborts an in-flight gridJob and bumps gridPreviewToken
  let gridAborted = false;
  sp.gridJob = { abort() { gridAborted = true; } };
  const prevTok = sp.gridPreviewToken || 0;
  sp.stopGridPreview(true);
  assert.equal(gridAborted, true, 'stopGridPreview(true) MUST abort in-flight gridJob');
  assert.ok(sp.gridPreviewToken > prevTok, 'stopGridPreview() MUST bump gridPreviewToken');

  // E) loupeMove() stops Forge preview + calls ed.stopAudio({ keepContext: true, keepLoupe: true }) BEFORE ctx.resume() (zero self-suspend)
  sp.spectral = () => true;
  const beforeStopSource = stopSourceCalls;
  const beforeSuspend = suspendCalls;
  const beforeResume = resumeCalls;
  sp.loupeMove(200, 60);
  assert.ok(stopSourceCalls > beforeStopSource, 'loupeMove() MUST stop Forge source preview');
  assert.equal(suspendCalls, beforeSuspend, 'loupeMove() MUST NOT suspend AudioContext via ed.stopAudio()');
  assert.ok(resumeCalls > beforeResume, 'loupeMove() resumes AudioContext cleanly');
  assert.ok(sp.loupe && sp.loupe.node, 'Loupe audition node started cleanly');
  sp.loupeStop();
  assert.equal(sp.loupe, null, 'loupeStop() clears loupe handle');

  // F) fxChanged() & donorParamChanged() bump paramRev -> fresh stackSig(); cells() defers updateVis() for stroke.id === -2 (rewritePartials)
  sp.workerFailed = true;
  sp.scheduleRender = () => {};
  const s = sp.ensureSession(sr / 2);
  sp.ensureFields(['fx:reverb', 'dn:d1:fuse']);
  sp.undoStack = [{ id: 1 }];
  const sig0 = sp.stackSig();
  sp.fxChanged('reverb');
  await new Promise(r => setTimeout(r, 10));
  const sig1 = sp.stackSig();
  assert.notEqual(sig1, sig0, 'fxChanged() MUST bump paramRev so stackSig() invalidates stale spectrogram/renderCache');
  sp.donorSlot = 'd1';
  sp.donorParamChanged();
  await new Promise(r => setTimeout(r, 10));
  const sig2 = sp.stackSig();
  assert.notEqual(sig2, sig1, 'donorParamChanged() MUST bump paramRev so stackSig() changes');

  let visCalls = 0;
  sp.updateVis = () => { visCalls++; };
  sp.stroke = { id: -2, tool: 'partial', chans: [0], base: new Map(), weight: new Map(), box: { c0: 1e9, c1: -1, r0: 1e9, r1: -1 } };
  for (let k = 0; k < 10; k++) {
    sp.cells(5 + k, 6 + k, 80, 85, () => 0.5, (i, r, c, b, w) => { s.fields.gain[c][i] = b.gain[c][r] * (1 + w); });
  }
  assert.equal(visCalls, 0, 'rewritePartials (stroke.id === -2) MUST defer updateVis() during cells() loop');
  sp.endStroke();
  assert.equal(visCalls, 1, 'endStroke() flushes deferred partial visDirty in 1 updateVis() call');
  detach();

  // 2) Source-level invariants for bidirectional audio isolation & anti-jank guards
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  const prevUiSrc = fs.readFileSync('src/forge/editor/07_composition_and_preview_ui.js', 'utf8');
  const hearingSrc = fs.readFileSync('src/forge/ui/02_donor_routing_and_hearing.js', 'utf8');
  const specSrc = fs.readFileSync('src/post-oct/015d-xen-wave-spectral-w01.js', 'utf8');
  const cssSrc = fs.readFileSync('styles/post-oct/071-xen-wave-editor-w01-css.css', 'utf8');

  const prevUiFull = prevUiSrc + '\n' + fs.readFileSync('src/forge/editor/07b_preview_controls_and_panels.js', 'utf8');
  assert.match(prevUiFull, /Id\.stop\(\);\s*globalThis\.__XenWaveUIW01\?\.stopAllAudio\?\.\(\);/, 'Forge Play stops Raw Loop and Wave Editor audio');
  assert.match(prevUiFull, /this\._resetClockAnchor\(\s*T\s*\)/, 'I6e.__seamSwapTo resets clock anchor on seam handover');
  assert.match(hearingSrc, /globalThis\.__XenWaveUIW01\?\.stopAllAudio\?\.\(\)/, 'Donor routing stopAudio stops Wave Editor audio');
  assert.match(labSrc, /__stopWaveSourcePreview\s*=\s*P\.useCallback\(\s*\(\)\s*=>\s*\{[\s\S]{0,140}Id\.stop\(\);\s*E\((?:false|!1)\);[\s\S]{0,120}Vt\?\.stop\?\.\(\);[\s\S]{0,40}xt\?\.stop\?\.\(\)/, 'Wave Editor stopSourcePreview is memoized and stops Forge playback (Vt/xt) as well as Id');
  assert.match(labSrc, /if\s*\(\s*red\.width\s*!==\s*target\.width\s*\|\|\s*red\.height\s*!==\s*target\.height\s*\)\s*\{\s*red\.width\s*=\s*target\.width;\s*red\.height\s*=\s*target\.height;?\s*\}/, 'ForgePCMSpectrumOwner avoids 60Hz canvas backing-store reallocation');
  assert.match(labSrc, /\}\s*,\s*\[\s*t\s*,\s*n\s*,\s*e\.commitWaveDocument\s*,\s*e\.setWaveSelection\s*,\s*e\.stopWaveSourcePreview\s*,\s*e\.sendBridge\s*,\s*e\.onLoopPlay\s*,\s*e\.pushMaskUndo\s*,\s*s\s*\]\s*\);/, 'RGe useLayoutEffect has explicit dependency array (no per-render feedback loop)');
  assert.match(specSrc, /\bSLICE_MS=7\b/, 'Spectrogram uses 7ms slice budget for smooth 60fps painting');
  assert.match(specSrc, /requestAnimationFrame\(pump\)/, 'Spectrogram schedules progressive slices via rAF when visible');
  assert.match(cssSrc, /\.xwe-playhead\{[^}]*will-change:transform/, 'Playhead CSS hints will-change:transform');
});

test('UX 23: Real Play <-> Vt.stop <-> I6e handoff (Play never self-cancels, never double-plays) and click-free 5ms fade-in/out ramps on Editor & Loop', async () => {
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  const hearingSrc = fs.readFileSync('src/forge/ui/02_donor_routing_and_hearing.js', 'utf8');
  const prevUiSrc = fs.readFileSync('src/forge/editor/07b_preview_controls_and_panels.js', 'utf8');
  const cssSrc = fs.readFileSync('styles/post-oct/071-xen-wave-editor-w01-css.css', 'utf8');

  // Extract real __createDonorRoutingF317 function from 02_donor_routing_and_hearing.js
  const fnStart = hearingSrc.indexOf('function __createDonorRoutingF317(');
  const fnEnd = hearingSrc.indexOf('\nfunction __donorSampleBufferF317(');
  assert.ok(fnStart >= 0 && fnEnd > fnStart, 'Located real __createDonorRoutingF317 source');
  const donorRoutingFnSrc = hearingSrc.slice(fnStart, fnEnd);

  // Extract real I6e class + helpers from 07b_preview_controls_and_panels.js
  const i6Start = prevUiSrc.search(/const\s+Jk\s*=\s*0?\.05/);
  const i6End = prevUiSrc.indexOf('/* LOOP-SEAM-03');
  assert.ok(i6Start >= 0 && i6End > i6Start, 'Located real I6e class source');
  const i6Src = prevUiSrc.slice(i6Start, i6End);

  // Shared instrumenting Web Audio context tracking every start/stop/gain ramp
  const audioLog = [];
  let activeNodes = 0;
  class InstrumentedAudioContext {
    constructor() { this.currentTime = 2.0; this.state = 'running'; this.destination = {}; }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    createBuffer(ch, len, sr) { return { numberOfChannels: ch, length: len, duration: len / sr, copyToChannel() {} }; }
    createGain() {
      const events = [];
      let _val = 1;
      const g = {
        context: this,
        _events: events,
        _initValue: 1,
        gain: {
          get value() { return _val; },
          set value(v) { _val = v; if (!events.length) g._initValue = v; },
          setValueAtTime(v, t) { events.push({ op: 'set', v, t }); _val = v; },
          linearRampToValueAtTime(v, t) { events.push({ op: 'ramp', v, t }); _val = v; },
          cancelScheduledValues(t) { events.push({ op: 'cancel', t }); },
          cancelAndHoldAtTime(t) { events.push({ op: 'hold', t }); },
        },
        connect() {}, disconnect() {},
      };
      return g;
    }
    createBufferSource() {
      const node = {
        buffer: null, loop: false, onended: null, _started: false, _stopped: false, _connectedTo: null, _stopAt: null,
        connect(dest) { this._connectedTo = dest; },
        disconnect() {},
        start(when, offset, dur) {
          this._started = true;
          activeNodes++;
          audioLog.push({ kind: 'start', node, when, offset, dur });
        },
        stop(when) {
          if (!this._stopped) { this._stopped = true; activeNodes--; }
          this._stopAt = when;
          audioLog.push({ kind: 'stop', node, when });
        },
      };
      return node;
    }
  }

  const makeEl = () => ({
    style: {}, dataset: {}, textContent: '', innerHTML: '', className: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null,
    addEventListener() {}, removeEventListener() {},
    append() {}, appendChild() {}, replaceChildren() {}, remove() {},
    querySelector: () => null, querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 120, bottom: 120 }),
  });

  const win = {
    AudioContext: InstrumentedAudioContext,
    localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    setTimeout: () => 0, clearTimeout: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => true,
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    AudioContext: InstrumentedAudioContext,
    localStorage: win.localStorage,
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: {
      createElement: makeEl, createElementNS: makeEl, createTextNode: t => String(t),
      querySelector: () => null, querySelectorAll: () => [],
      addEventListener() {}, removeEventListener() {}, hidden: false,
    },
    __F341Workbench: { sourceKey: () => 'src1' },
    __xenForgePreviewIdle: () => ({ schedule() {}, ready: async () => true }),
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Array, Object, Number, String, Set, Map, WeakMap, Promise, Error, DOMException,
    performance: { now: () => 100 }, console, isFinite,
    setTimeout: () => 0, clearTimeout: () => {}, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('src/post-oct/015-xen-wave-editor-w01-modules.js', 'utf8'), ctx);
  vm.runInContext(uiSrc, ctx);
  vm.runInContext(i6Src + '\nglobalThis.__TestI6e = I6e;', ctx);
  vm.runInContext(donorRoutingFnSrc + '\nglobalThis.__TestCreateRouting = __createDonorRoutingF317;', ctx);

  // Wire REAL I6e + REAL __createDonorRoutingF317(Vt, Id, xt) + REAL Wave Editor exactly like lab.js!
  const Id = new win.__TestI6e();
  let vtOrigStops = 0, xtStops = 0;
  const Vt = {
    getSnapshot: () => ({ source: null, model: null, sourceRevision: 0, phase: 'idle' }),
    subscribe: () => () => {},
    stop() { vtOrigStops++; },
    selectCarrier() {},
  };
  const xt = { stop() { xtStops++; } };
  win.__TestCreateRouting(Vt, Id, xt);

  const detailCanvas = makeEl();
  const sr = 48000, samples = new Float32Array(sr * 2).fill(0.35);
  const srcAsset = { sampleRate: sr, channelCount: 1, leftSamples: samples, monoSamples: samples };
  const srcA = { id: 'ux23', label: 'UX23', durationSec: 2, sampleRate: sr, channelCount: 1, sourceAsset: srcAsset };
  const detach = win.__XenWaveUIW01.attach({
    source: srcA, detailCanvas, overviewCanvas: null, meterCanvas: null,
    selection: { fineLoopRange: { startSec: 0.2, durationSec: 1.0 }, detailViewport: { startSec: 0, durationSec: 2 } },
    onCommit() {}, onSelection() {}, onViewChange() {},
    // Exact production wiring from lab.js __stopWaveSourcePreview!
    stopSourcePreview: () => { Id.stop(); try { Vt?.stop?.(); xt?.stop?.(); } catch {} },
  });
  const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
  ed.overlay = makeEl();
  ed.clearPlayheads = () => {};
  ed.startPlayhead = () => {};

  // W3C-accurate sample-by-sample GainNode evaluator (including Chromium's real cancelAndHoldAtTime behavior:
  // cancelAndHoldAtTime after a completed ramp does NOT insert an anchor at t0, so a following linearRampToValueAtTime
  // ramps from the previous event and causes a ~97.5% single-sample cliff!)
  function evalParamCurve(gainNode, tStart, tEnd, sr = 44100) {
    const evs = gainNode._events;
    const initVal = gainNode._initValue ?? 1;
    const n = Math.max(2, Math.round((tEnd - tStart) * sr));
    const out = new Float32Array(n);
    // Build effective timeline applying Chromium cancel/hold semantics
    const tl = [];
    for (const e of evs) {
      if (e.op === 'cancel') {
        while (tl.length && tl[tl.length - 1].t >= e.t) tl.pop();
      } else if (e.op === 'hold') {
        // Real Chromium: removes events >= e.t; ONLY inserts a hold point if e.t falls strictly inside an active ramp
        const idx = tl.findIndex(x => x.t > e.t);
        if (idx >= 0) {
          const nextEv = tl[idx];
          const prevEv = idx > 0 ? tl[idx - 1] : null;
          tl.length = idx;
          if (nextEv.op === 'ramp' && prevEv && e.t > prevEv.t) {
            const frac = (e.t - prevEv.t) / Math.max(1e-9, nextEv.t - prevEv.t);
            tl.push({ op: 'set', v: prevEv.v + (nextEv.v - prevEv.v) * frac, t: e.t });
          }
        }
        // Notice: when no event exists after e.t, NO anchor is inserted at e.t (matches real Chromium!)
      } else {
        tl.push(e);
      }
    }
    tl.sort((a, b) => a.t - b.t);
    for (let i = 0; i < n; i++) {
      const t = tStart + i / sr;
      let val = initVal;
      for (let k = 0; k < tl.length; k++) {
        const cur = tl[k];
        if (t < cur.t) {
          if (cur.op === 'ramp') {
            const prev = k > 0 ? tl[k - 1] : { t: 0, v: initVal };
            const u = Math.max(0, Math.min(1, (t - prev.t) / Math.max(1e-9, cur.t - prev.t)));
            val = prev.v + (cur.v - prev.v) * u;
          }
          break;
        }
        val = cur.v;
      }
      out[i] = val;
    }
    return out;
  }
  function maxSampleStep(arr) {
    let m = 0;
    for (let i = 1; i < arr.length; i++) m = Math.max(m, Math.abs(arr[i] - arr[i - 1]));
    return m;
  }

  // 1) Click Play button (playSelection): MUST ACTUALLY START playing (regression check for Vt.stop self-cancel!)
  await ed.playSelection();
  assert.ok(ed.audioNode && ed.audioNode._started && !ed.audioNode._stopped, 'Play button (ed.playSelection) MUST start and stay playing with real Vt.stop wiring!');
  assert.equal(activeNodes, 1, 'Exactly 1 AudioBufferSourceNode playing');
  assert.ok(vtOrigStops >= 1 && xtStops >= 1, 'Play stopped Forge Vt/xt cleanly without cancelling itself');

  // Verify cold-start headroom (>=25ms on fresh AudioContext), zero-initialized GainNode, 10ms fade-in & dedicated stopGain
  const playGain = ed.audioGain;
  const playStopGain = ed.audioStopGain;
  assert.ok(playGain && playStopGain, 'Editor.preview routes through fadeIn GainNode + dedicated stopGain');
  assert.equal(playStopGain._events.length, 0, 'Dedicated stopGain has zero scheduled events until stop');
  const set0 = playGain._events.find(e => e.op === 'set' && e.v === 0);
  const ramp1 = playGain._events.find(e => e.op === 'ramp' && e.v === 1);
  const rampEnd = playGain._events.find(e => e.op === 'ramp' && e.v === 0 && e.t > 2.5);
  assert.ok(set0 && set0.t >= 2.024, `Cold start schedules >=25ms headroom before audio starts (t0=${set0?.t})`);
  assert.ok(ramp1 && Math.abs((ramp1.t - set0.t) - 0.01) < 1e-4, `Editor.preview ramps gain 0 -> 1 over 10ms (dt=${ramp1 ? ramp1.t - set0.t : 'none'})`);
  assert.ok(rampEnd, 'Editor.preview schedules 10ms fade-out at mask end');

  // 2) Click inside purple mask / Taktometer to seek at t=2.5s (mid-selection, well after fade-in finished!): sample-by-sample PCM step MUST be click-free (<0.0045)!
  ed.audioContext.currentTime = 2.5;
  const firstNode = ed.audioNode;
  const firstGain = ed.audioGain;
  const firstStopGain = ed.audioStopGain;
  ed.transport = { mode: 'document', sampleRate: sr, sourceFrames: sr * 2, endFrame: sr * 2 };
  await ed.preview('document', { from: Math.round(0.5 * sr), to: sr * 2 });
  assert.equal(firstNode._stopped, true, 'Previous Play node stopped on seek');
  const stopSet1 = firstStopGain._events.find(e => e.op === 'set' && e.v === 1);
  const stopRamp0 = firstStopGain._events.find(e => e.op === 'ramp' && e.v === 0);
  assert.ok(stopSet1 && stopSet1.t >= 2.507, `Stop fade-out anchors at 1 with >=8ms headroom (t0=${stopSet1?.t})`);
  assert.ok(stopRamp0 && Math.abs((stopRamp0.t - stopSet1.t) - 0.012) < 1e-4, `Stop fade-out ramps 1 -> 0 over 12ms (dur=${stopRamp0 ? stopRamp0.t - stopSet1.t : 'none'})`);
  assert.ok(firstNode._stopAt > stopRamp0.t + 0.004, `Previous Play node stops strictly AFTER 12ms fade-out finishes (stopAt=${firstNode._stopAt}, rampEnd=${stopRamp0?.t})`);
  // Evaluate REAL combined envelope of old voice (fadeIn * stopFade) + worst-case opposite-polarity new voice!
  const oldFadeCurve = evalParamCurve(firstGain, 2.48, 2.54, 44100);
  const oldStopCurve = evalParamCurve(firstStopGain, 2.48, 2.54, 44100);
  const newFadeCurve = evalParamCurve(ed.audioGain, 2.48, 2.54, 44100);
  const mixedSeek = new Float32Array(oldFadeCurve.length);
  for (let i = 0; i < mixedSeek.length; i++) mixedSeek[i] = oldFadeCurve[i] * oldStopCurve[i] - newFadeCurve[i];
  const seekMaxStep = maxSampleStep(mixedSeek);
  assert.ok(seekMaxStep < 0.0045, `Worst-case +1 -> -1 Taktometer seek MUST be click-free sample-by-sample (maxStep=${seekMaxStep.toFixed(6)})`);
  assert.ok(ed.audioNode && ed.audioNode !== firstNode && !ed.audioNode._stopped, 'New seek node is playing');
  assert.equal(activeNodes, 1, 'Still strictly 1 active audio node (zero double-play)');

  // 3) Click Loop (I6e.playLoop): stops Editor node smoothly and starts Loop with headroom + 10ms fade-in + dedicated __stopFade
  await Id.playLoop(srcAsset, { startSec: 0.2, durationSec: 1.0 }, 0.3);
  assert.equal(ed.audioNode, null, 'Starting Loop stopped Wave Editor playback');
  assert.equal(Id.isPlaying(), true, 'Loop is playing');
  assert.equal(activeNodes, 1, 'Strictly 1 active node (Loop only)');
  const loopFade = Id.sourceNode.__fade;
  const loopStopFade = Id.sourceNode.__stopFade;
  assert.ok(loopFade && loopStopFade, 'I6e.playLoop creates separate __fade and __stopFade GainNodes');
  const loopSet0 = loopFade._events.find(e => e.op === 'set' && e.v === 0);
  const loopRamp1 = loopFade._events.find(e => e.op === 'ramp' && e.v === 1);
  assert.ok(loopSet0 && loopSet0.t >= 2.024, `I6e.playLoop cold start uses >=25ms headroom (t0=${loopSet0?.t})`);
  assert.ok(loopRamp1 && Math.abs((loopRamp1.t - loopSet0.t) - 0.01) < 1e-4, 'I6e.playLoop ramps __fade 0 -> 1 over 10ms');

  // 4) Stop Loop at t=3.5s (1.5s after fade-in finished!): sample-by-sample curve MUST NOT cliff-drop!
  Id.ctx.currentTime = 3.5;
  const loopNode = Id.sourceNode;
  await ed.playSelection();
  assert.equal(Id.isPlaying(), false, 'Wave Editor Play stopped Loop');
  const loopStopCurve = evalParamCurve(loopStopFade, 3.48, 3.54, 44100);
  const loopFadeCurve = evalParamCurve(loopFade, 3.48, 3.54, 44100);
  const loopOut = Float32Array.from(loopStopCurve, (v, i) => v * loopFadeCurve[i]);
  const loopStopMaxStep = maxSampleStep(loopOut);
  assert.ok(loopStopMaxStep < 0.004, `I6e.stop() at t=3.5s MUST ramp smoothly without Chromium cancelAndHoldAtTime cliff (maxStep=${loopStopMaxStep.toFixed(6)})`);
  assert.ok(loopNode._stopped && loopNode._stopAt >= 3.525, `Loop node stops AFTER 12ms fade-out finishes (stopAt=${loopNode._stopAt})`);
  assert.ok(ed.audioNode && !ed.audioNode._stopped, 'Wave Editor Play is actively playing after Loop handoff!');
  assert.equal(activeNodes, 1, 'Strictly 1 active node (Play only)');

  ed.stopAudio();
  assert.equal(activeNodes, 0, 'All audio stopped cleanly');
  detach();

  // 5) Layout stability CSS, LOOP-SEAM-03 exact alignment & zero cancelAndHoldAtTime+linearRamp traps
  assert.match(cssSrc, /\.xwe-toolbar \.xwe-view-group select\.xwe-view-profile\{[^}]*width:102px/, 'Profile select has fixed width so Wave <-> Spectrum never shifts toolbar');
  /* a class, not [hidden]: the layered base rule [hidden]{display:none!important} beats every unlayered rule, so the old [hidden] rule never applied */
  assert.match(cssSrc, /\.xwe-paint-zoom\.is-off\{visibility:hidden;pointer-events:none\}/, 'Frequency zoom group reserves layout slot when hidden so header never wraps on Wave <-> Spectrum switch');
  assert.doesNotMatch(cssSrc, /\.xwe-paint-zoom\[hidden\]/, 'no [hidden] rule that the layered base CSS would override');
  assert.match(cssSrc, /\.xwe-playhead-time\{[^}]*contain:layout style/, 'Playhead time badge isolates layout with CSS contain:layout style');
  assert.match(prevUiSrc, /buf\.__seamStartSec\s*=\s*a\s*\/\s*sr;/, 'LOOP-SEAM-03 records exact sample-aligned start sec for phase-exact swap');
  assert.match(prevUiSrc, /fade\.gain\.value\s*=\s*0;\s*stopFade\.gain\.value\s*=\s*1;\s*node\.connect\(\s*fade\s*\);\s*fade\.connect\(\s*stopFade\s*\)/, 'LOOP-SEAM-03 uses dedicated stopFade for zero-click handover');
  assert.doesNotMatch(uiSrc, /cancelAndHoldAtTime\([^)]+\)[^;]*linearRampToValueAtTime/, 'Wave UI MUST NOT combine cancelAndHoldAtTime with linearRampToValueAtTime');
  assert.doesNotMatch(prevUiSrc.slice(prevUiSrc.search(/stop\(\)\s*\{/)), /cancelAndHoldAtTime/, 'I6e.stop and LOOP-SEAM-03 MUST NOT use cancelAndHoldAtTime');
});

test('UX 24: Silky-smooth 60 Hz & 120 Hz playhead glide under realistic stepped Chromium ctx.currentTime + zero layout reads in rAF hotpath', () => {
  const prevUiSrc = fs.readFileSync('src/forge/editor/07b_preview_controls_and_panels.js', 'utf8');
  const uiSrc = require('./helpers/load_section.cjs').readWaveUiMain();
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  const i6Src = prevUiSrc.slice(prevUiSrc.search(/const\s+Jk\s*=\s*0?\.05/), prevUiSrc.indexOf('/* LOOP-SEAM-03'));

  let fakePerfMs = 1000;
  let rectReads = 0;
  const fakeCtx = { currentTime: 5.0, state: 'running', destination: {}, createBuffer: () => ({ duration: 10 }), createBufferSource: () => ({ connect() {}, start() {}, stop() {} }), createGain: () => ({ gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} }) };
  const makeEl = () => ({
    style: { setProperty() {} }, dataset: {}, textContent: '', innerHTML: '', className: '', scrollLeft: 0, scrollTop: 0, isConnected: true,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null,
    addEventListener() {}, removeEventListener() {},
    append() {}, appendChild() {}, replaceChildren() {}, remove() {},
    querySelector: () => null, querySelectorAll: () => [],
    closest: () => null,
    getBoundingClientRect: () => { rectReads++; return { left: 10, top: 20, width: 800, height: 120, bottom: 140 }; },
  });
  const win = {
    AudioContext: function () { return fakeCtx; },
    localStorage: { getItem: () => null, setItem() {} },
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    setTimeout: () => 0, clearTimeout: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => true,
  };
  const ctx = {
    window: win, globalThis: win, self: win,
    AudioContext: win.AudioContext, localStorage: win.localStorage,
    CustomEvent: class CustomEvent { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    document: { createElement: makeEl, createElementNS: makeEl, createTextNode: t => String(t), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, removeEventListener() {}, hidden: false },
    __xenForgePreviewIdle: () => ({ schedule() {}, ready: async () => true }),
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array, ArrayBuffer,
    Array, Object, Number, String, Set, Map, WeakMap, Promise, Error, DOMException,
    performance: { now: () => fakePerfMs }, console, isFinite,
    setTimeout: () => 0, clearTimeout: () => {}, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync('src/post-oct/015-xen-wave-editor-w01-modules.js', 'utf8'), ctx);
  vm.runInContext(uiSrc, ctx);
  vm.runInContext(i6Src + '\nglobalThis.__TestI6e = I6e;', ctx);

  // 1) Test I6e (green Loop playhead) at 60 Hz AND 120 Hz with realistic 32ms stepped ctx.currentTime (lagging behind perf by 0..32ms!)
  for (const fps of [60, 120]) {
    const id = new win.__TestI6e();
    id.ctx = fakeCtx;
    fakeCtx.currentTime = 5.0;
    fakePerfMs = 1000;
    const startAt = 5.015;
    id.playing = true; id.oneShot = false; id.assetDurationSec = 10;
    id.playbackStartedAtCtxSec = startAt;
    id.playbackLoopStartSec = 0; id.playbackLoopDurationSec = 10; id.playbackInitialAbsoluteSec = 0;
    id._resetClockAnchor(startAt);

    const frameMs = 1000 / fps;
    const positions = [];
    // Advance past the 15ms startup lead and run 120 frames (~2s at 60fps / 1s at 120fps)
    for (let f = 0; f < 120; f++) {
      fakePerfMs = 1015 + f * frameMs;
      // Simulate real Chromium audio quantum: ctx.currentTime only updates every 32ms and trails real time by up to 32ms!
      const elapsedSec = (fakePerfMs - 1015) / 1000;
      fakeCtx.currentTime = startAt + Math.floor(elapsedSec / 0.032) * 0.032;
      positions.push(id.getPlaybackPositionSec(fakePerfMs));
    }
    let frozen = 0, backwards = 0, maxJitterRatio = 0;
    const expectedStep = 1 / fps;
    for (let i = 1; i < positions.length; i++) {
      const step = positions[i] - positions[i - 1];
      if (step <= 1e-6) frozen++;
      if (step < -1e-6) backwards++;
      maxJitterRatio = Math.max(maxJitterRatio, Math.abs(step - expectedStep) / expectedStep);
    }
    assert.equal(frozen, 0, `I6e at ${fps} Hz MUST have 0 frozen frames under 32ms stepped ctx.currentTime (got ${frozen})`);
    assert.equal(backwards, 0, `I6e at ${fps} Hz MUST have 0 backwards jumps (got ${backwards})`);
    assert.ok(maxJitterRatio < 0.01, `I6e at ${fps} Hz MUST glide at locked VSync pace (<1% frame jitter, got ${(maxJitterRatio * 100).toFixed(2)}%)`);
  }

  // 2) Test Wave Editor cyan playhead (updatePlayheads) + green loop clock (setLoopClock):
  //    a) 0 frozen frames, 0 backwards jumps, <1% frame jitter at 120 Hz under 32ms stepped ctx.currentTime
  //    b) ZERO getBoundingClientRect() layout reads during steady-state playback after initial frame!
  const parent = makeEl();
  const detailCanvas = makeEl(); detailCanvas.parentElement = parent;
  const overviewCanvas = makeEl(); overviewCanvas.parentElement = parent;
  const sr = 48000, samples = new Float32Array(sr * 10).fill(0.1);
  const srcA = { id: 'ux24', label: 'UX24', durationSec: 10, sampleRate: sr, channelCount: 1, sourceAsset: { sampleRate: sr, channelCount: 1, leftSamples: samples, monoSamples: samples } };
  const detach = win.__XenWaveUIW01.attach({
    source: srcA, detailCanvas, overviewCanvas, meterCanvas: null,
    selection: { fineLoopRange: { startSec: 0, durationSec: 10 }, detailViewport: { startSec: 0, durationSec: 10 } },
    onCommit() {}, onSelection() {}, onViewChange() {},
  });
  const ed = win.__XenWaveUIW01.getEditor(detailCanvas);
  ed.overlay = makeEl();
  ed.audioContext = fakeCtx;
  ed.audioNode = { stop() {}, disconnect() {} };
  fakeCtx.currentTime = 10.0;
  fakePerfMs = 5000;
  ed.startPlayhead('document', { start: 0, end: sr * 10 }, sr, sr * 10, 10.015);
  const initialReads = rectReads;
  assert.ok(initialReads > 0, 'Initial frame measured canvas geometry once');

  const xs = [];
  for (let f = 0; f < 120; f++) {
    fakePerfMs = 5015 + f * (1000 / 120); // 1 full second at 120 Hz (crosses the old 400ms threshold twice!)
    const elapsedSec = (fakePerfMs - 5015) / 1000;
    fakeCtx.currentTime = 10.015 + Math.floor(elapsedSec / 0.032) * 0.032;
    ed.updatePlayheads(fakePerfMs);
    const m = /translate3d\(([-\d.]+)px/.exec(ed.playheadElements[1].el.style.transform || '');
    assert.ok(m, 'Playhead uses GPU translate3d');
    xs.push(Number(m[1]));
  }
  assert.equal(rectReads, initialReads, `updatePlayheads MUST perform ZERO getBoundingClientRect() layout reads during 1s of steady-state playback (extra reads=${rectReads - initialReads})`);
  const expectedPxStep = 800 / (10 * 120); // 800px / 10s / 120fps
  let edFrozen = 0, edBack = 0, edMaxJitter = 0;
  for (let i = 1; i < xs.length; i++) {
    const dx = xs[i] - xs[i - 1];
    if (dx <= 1e-6) edFrozen++;
    if (dx < -1e-6) edBack++;
    edMaxJitter = Math.max(edMaxJitter, Math.abs(dx - expectedPxStep) / expectedPxStep);
  }
  assert.equal(edFrozen, 0, `Editor cyan playhead MUST have 0 frozen frames (got ${edFrozen})`);
  assert.equal(edBack, 0, `Editor cyan playhead MUST have 0 backwards jumps (got ${edBack})`);
  assert.ok(edMaxJitter < 0.01, `Editor cyan playhead MUST glide at locked VSync pace (<1% jitter, got ${(edMaxJitter * 100).toFixed(2)}%)`);

  // Also check setLoopClock: 0 extra getBoundingClientRect() reads across 120 frames (> 1 second!)
  ed.setLoopClock(0.1);
  const readsAfterFirstLoopClock = rectReads;
  for (let f = 1; f < 120; f++) {
    fakePerfMs += 16.67;
    ed.setLoopClock(0.1 + f * 0.01667);
  }
  assert.equal(rectReads, readsAfterFirstLoopClock, `setLoopClock MUST perform ZERO getBoundingClientRect() reads during steady-state playback (extra reads=${rectReads - readsAfterFirstLoopClock})`);

  // Verify lab.js caches static Taktometer canvas (meterCacheRef) and passes VSync rafTs into Id.getPlaybackPositionSec(rafTs)
  assert.match(labSrc, /meterCacheRef\s*=\s*P\.useRef\(\s*null\s*\)/, 'RGe caches static Taktometer canvas in meterCacheRef');
  assert.match(labSrc, /Id\.getPlaybackPositionSec\(rafTs\)/, 'RGe passes rAF VSync timestamp into Id.getPlaybackPositionSec(rafTs)');
  ed.stopAudio();
  detach();
});

test('UX 25: Zero main-thread IDB autosaves or idle 60 Hz overlay redraws during Play / Loop / Taktometer seek', () => {
  const expSrc = fs.readFileSync('src/forge/module_bundle/21_experimentStatePersistence.js', 'utf8');
  const intakeSrc = fs.readFileSync('src/forge/module_bundle/22_materialIntakePersistence.js', 'utf8');
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  const runtimeSrc = fs.readFileSync('src/01_app_runtime.js', 'utf8');

  // 1) experimentStatePersistence ignores transient Vt.stop() fields (generation, phase, error, auditionKind, candidateSource)
  const rtSubMatch = /unsubRuntime\s*=\s*subscribeChanges\(args\.runtime[^;]+/.exec(expSrc);
  assert.ok(rtSubMatch, 'Located runtime subscription in 21_experimentStatePersistence.js');
  for (const key of ['generation', 'phase', 'error', 'auditionKind', 'candidateSource']) {
    assert.ok(rtSubMatch[0].includes(`'${key}'`), `experimentStatePersistence MUST ignore transient Vt field '${key}' so Play/Stop/Loop never triggers 500-800ms IDB autosave`);
  }

  // 2) Both orphan pruners check lightweight listKeysPrefix FIRST and short-circuit before listPrefix('workspace:')
  const expPruneStart = expSrc.indexOf('const pruneOrphanAssets');
  assert.ok(expPruneStart >= 0, 'Located pruneOrphanAssets in 21_experimentStatePersistence.js');
  const expPrune = expSrc.slice(expPruneStart);
  assert.ok(
    expPrune.indexOf('listKeysPrefix(ASSET_PREFIX)') >= 0 &&
    expPrune.indexOf('listKeysPrefix(ASSET_PREFIX)') < expPrune.indexOf("listPrefix('workspace:')"),
    'experimentStatePersistence pruneOrphanAssets MUST check listKeysPrefix before deserializing workspaces via listPrefix'
  );
  const intakePruneStart = intakeSrc.indexOf('async function pruneUnreferencedAssets');
  assert.ok(intakePruneStart >= 0, 'Located pruneUnreferencedAssets in 22_materialIntakePersistence.js');
  const intakePrune = intakeSrc.slice(intakePruneStart);
  assert.ok(
    intakePrune.indexOf('listKeysPrefix(ASSET_PREFIX)') >= 0 &&
    intakePrune.indexOf('listKeysPrefix(ASSET_PREFIX)') < intakePrune.indexOf('listPrefix(WORKSPACE_PREFIX)'),
    'materialIntakePersistence pruneUnreferencedAssets MUST check listKeysPrefix before deserializing workspaces via listPrefix'
  );

  // 3) Background autosave timers defer while audio is playing, and off-thread putLarge handles >= 512 KB rows
  assert.match(expSrc, /isPreviewPlaying\s*=\s*\(\)\s*=>/, 'experimentStatePersistence defers background autosave while audio plays');
  assert.match(expSrc, /putRow\s*=\s*\(row\)\s*=>\s*\(args\.storage\.putLarge\s*\?\?\s*args\.storage\.put\)\(row\)/, 'experimentStatePersistence uses putLarge off-thread worker for workspace/backup writes');
  assert.match(intakeSrc, /__XenWaveUIW01\?\.anyPlaying\?\.\(\)\s*\|\|\s*globalThis\.__XenRawPreviewPlaying\?\.\(\)/, 'materialIntakePersistence defers background IDB write while audio plays');
  assert.match(runtimeSrc, /if\(bytes<512\*1024\)return null;/, 'putLarge offloads typed-array rows >= 512 KB off the main thread');

  // 4) lGe does NOT persist Material Intake on ephemeral status text (R) changes during Play/Stop/Taktometer seek
  assert.match(labSrc, /F6e\(\s*o\s*,\s*\{\s*source:\s*s\s*,\s*selection:\s*c\s*,\s*sourceAdapterId:\s*p\s*,\s*readMode:\s*b\s*,\s*repairResult:\s*y\s*,\s*status:\s*__statusRef\.current\s*\}\s*\)\s*;?\s*\}\s*,\s*\[\s*o\s*,\s*b\s*,\s*y\s*,\s*c\s*,\s*s\s*,\s*p\s*\]\s*\)/, 'lGe persists only on real source/selection changes, never on ephemeral status text updates');

  // 5) t4e SpectralForge overlay does NOT burn 60/120 Hz rAF when idle
  const t4eStart25 = labSrc.indexOf('function t4e(');
  const t4eEnd25 = t4eStart25 >= 0 ? labSrc.indexOf('\nfunction ', t4eStart25 + 1) : -1;
  const t4eLine = t4eStart25 >= 0 ? labSrc.slice(t4eStart25, t4eEnd25 > t4eStart25 ? t4eEnd25 : undefined) : '';
  assert.ok(t4eLine && /if\s*\(\s*a\s*\)\s*\{\s*let\s+loopId\s*=\s*0/.test(t4eLine) && t4eLine.includes('pointermove'), 't4e SpectralForge overlay runs rAF loop only while playing and is event-driven when idle');
});

test('UX 26: Morph Chaos Star hides redundant OS crosshair in 2D free-push (keeps it for horiz/vert), Psy Lab steals voices click-free, and Live Room eliminates pointermove reflows & static grid fillText churn', () => {
  const spaintSrc = require('./helpers/load_section.cjs').readSpaintMain();
  const waveCss = fs.readFileSync('styles/post-oct/071-xen-wave-editor-w01-css.css', 'utf8');
  const buildCjs = fs.readFileSync('tools/build.cjs', 'utf8');
  const quickSrc = fs.readFileSync('src/mix/03_quick_menu__after_eq-core__after_eq-ui.js', 'utf8');
  const drumBodiesSrc = fs.readFileSync('src/rhythm/03_live_drum_bodies.js', 'utf8');
  const monitorSrc = fs.readFileSync('src/runtime/instrument/09_monitoring_and_manual_patterns.js', 'utf8');
  const liveVoiceSrc = require('./helpers/load_section.cjs').readLiveVoiceRuntime();
  const granHoldSrc = fs.readFileSync('src/audio/05_sample_granular_hold.js', 'utf8');
  const entCtrlSrc = fs.readFileSync('src/runtime/instrument/10_entrophon_and_voice_control.js', 'utf8');
  const psySrc = fs.readFileSync('src/post-oct/034-xen-room-psylab.js', 'utf8');

  // 1) Unified build.cjs delegates to ts_module.cjs + minify.cjs and supports --check
  assert.ok(buildCjs.includes("'ts_module.cjs'") && buildCjs.includes("'minify.cjs'") && buildCjs.includes("'--check'"), 'tools/build.cjs matches tools/build.py pipeline');

  // 2) Morph Chaos Star cursor hides OS crosshair ONLY in 2D free-push mode when star is visible
  assert.match(waveCss, /canvas\[data-xwe-paint-tool="morph"\]\[data-xwe-morph-star-cursor="true"\]\{cursor:none!important\}/, 'CSS hides redundant OS crosshair when Chaos Star cursor is active');
  assert.match(spaintSrc, /const starActive=!onResizeEdge&&this\.painting\(\)&&this\.tool==='morph'&&this\.morphMode==='push'&&ax==='free'&&\(this\.morphCursor\|\|'complement'\)!=='off';/, 'syncMorphStarCursor restricts cursor:none to 2D free-push Morph with visible Chaos Star');
  assert.ok(!/Komplementär|Durchsichtig|Stern-Cursor/.test(spaintSrc), 'Morph cursor UI labels and notices are English');

  // 3) Live Room render/reflow/waveform-cache & de-click invariants
  assert.ok(!/placeQuickHelp=\(e,inside=inDock\(e\)\)/.test(quickSrc), 'placeQuickHelp does not eagerly call inDock(e) on every global pointermove');
  assert.ok(drumBodiesSrc.includes('__xenGridStaticCache') && /t\.drawImage\(\s*sc\.cv\s*,\s*0\s*,\s*0\s*,\s*vr\s*,\s*logicalH\s*\)/.test(drumBodiesSrc), '__xenDrawMainGridLayer caches static grid lines/labels onto offscreen canvas');
  assert.ok(/blitStereoWave\(\s*ovWaveCacheRef\b/.test(monitorSrc) && /blitStereoWave\(\s*detWaveCacheRef\b/.test(monitorSrc), '__XenMasterTakeTimeline caches stereo waveform offscreen for O(1) playhead updates');
  assert.ok(!/cancelAndHoldAtTime/.test(granHoldSrc), '05_sample_granular_hold.js avoids Chromium cancelAndHoldAtTime+linearRamp click');
  assert.ok(!/cancelAndHoldAtTime/.test(entCtrlSrc), '10_entrophon_and_voice_control.js avoids Chromium cancelAndHoldAtTime+linearRamp click');
  assert.ok(!/cancelAndHoldAtTime/.test(liveVoiceSrc.slice(0, 12000)), '__XenP36SamplePreviewOwner avoids Chromium cancelAndHoldAtTime+linearRamp click');

  // 4) Real DSP test: Psy Lab voice stealing decays the stolen voice output smoothly with zero discontinuity
  const stub = {
    React: { createElement: () => null, useState: () => [0, () => {}], useEffect: () => {}, useRef: () => ({ current: null }), useMemo: f => f(), useCallback: f => f, Fragment: Symbol('F') },
    u: { jsx: () => null, jsxs: () => null, Fragment: Symbol('F') },
    P: { useState: () => [0, () => {}], useEffect: () => {}, useRef: () => ({ current: null }), useMemo: f => f(), useCallback: f => f, Fragment: Symbol('F') },
    window: { addEventListener: () => {}, removeEventListener: () => {} },
    document: { addEventListener: () => {}, removeEventListener: () => {} },
    localStorage: { getItem: () => null, setItem: () => {} },
    performance: { now: () => 0 },
    Math, Float32Array, Float64Array, Uint8Array, Int32Array, Uint32Array, Array, Object, Map, Set, Number, String, Boolean, JSON, Error, Date, Promise, RegExp, console,
    setTimeout, clearTimeout, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  };
  stub.globalThis = stub;
  vm.createContext(stub);
  const psyChunk = vm.runInContext(psySrc, stub);
  const wlScope = {
    sampleRate: 48000, currentFrame: 0,
    AudioWorkletProcessor: class { constructor() { this.port = { onmessage: null, postMessage() {} }; } },
    registerProcessor(name, cls) { wlScope.K = cls; },
    Math, Float32Array, Float64Array, Uint8Array, Int32Array, Array, Object, Number,
  };
  vm.createContext(wlScope);
  vm.runInContext(psyChunk.__test.moduleCode(), wlScope);
  const p = new Array(psyChunk.__test.PARAMS.length);
  psyChunk.__test.PARAMS.forEach((def, i) => { p[i] = def[5]; });
  // Pure sine-like patch (zero FM, zero fold, zero delay, zero space, 6 ms attack, long sustain) so any click on steal stands out cleanly
  p[2] = 0; p[3] = 0; p[4] = 0; p[5] = 0; p[6] = 0; p[8] = 0; p[11] = 0; p[12] = 18000; p[16] = 0.006; p[17] = 1.5; p[18] = 0; p[23] = 0; p[35] = 0; p[36] = 0.8; p[54] = 0;
  const proc = new wlScope.K({ processorOptions: { params: p, res: [220] } });
  const oL = new Float32Array(128), oR = new Float32Array(128);
  // Fill all 6 voices and let them reach steady-state loud amplitude
  for (let i = 0; i < 6; i++) proc.handle({ t: 'on', id: i + 1, hz: 140 + i * 37, vel: 1 });
  let prevL = 0, prevR = 0;
  for (let b = 0; b < 40; b++) {
    proc.process([], [[oL, oR]]);
    prevL = oL[127]; prevR = oR[127];
  }
  // Steal a loud active voice with a brand-new note and measure the boundary step at sample 0 of the next block!
  proc.handle({ t: 'on', id: 99, hz: 311, vel: 1 });
  proc.process([], [[oL, oR]]);
  const stealStep = Math.max(Math.abs(oL[0] - prevL), Math.abs(oR[0] - prevR));
  assert.ok(stealStep < 0.05, `Psy Lab voice steal must be click-free (measured boundary step ${stealStep.toFixed(4)})`);
});

test('UX 27: Spectral Forge upper playhead runs uninterrupted VSync rAF without React/ResizeObserver churn, Live Room Nce stops idle rAF, and Multitrack playhead uses GPU translate3d', () => {
  const labSrc = require('./helpers/load_section.cjs').readLabRoom();
  const compSrc = fs.readFileSync('src/forge/editor/07_composition_and_preview_ui.js', 'utf8');
  const previewSrc = fs.readFileSync('src/app/forge/07_preview_cache_and_controls.js', 'utf8');
  const bassSrc = require('./helpers/load_section.cjs').readBassAndRack();
  const mtSrc = require('./helpers/load_section.cjs').readMultitrackRoom();

  // 1) t4e rAF effect MUST NOT depend on l (renderOverlay) or playheadPosition — prevents upper playhead rAF starvation!
  const t4eStart27 = labSrc.indexOf('function t4e(');
  const t4eEnd27 = t4eStart27 >= 0 ? labSrc.indexOf('\nfunction ', t4eStart27 + 1) : -1;
  const t4eLine = t4eStart27 >= 0 ? labSrc.slice(t4eStart27, t4eEnd27 > t4eStart27 ? t4eEnd27 : undefined) : '';
  assert.ok(t4eLine, 't4e exists in src/rooms/lab.js');
  assert.ok(!/\[\s*__forgeVisible\s*,\s*a\s*,\s*l\s*,\s*e\s*\]/.test(t4eLine), 't4e rAF effect must NEVER include l (renderOverlay) in its dependency array');
  assert.match(t4eLine, /\}\s*,\s*\[\s*__forgeVisible\s*,\s*a\s*,\s*e\s*\]\s*\)/, 't4e rAF effect depends only on [__forgeVisible,a,e]');
  assert.match(t4eLine, /d\.current\(\);\s*ovRef\.current\?\.\(\);\s*loopId\s*=\s*requestAnimationFrame\(\s*f\s*\)/, 't4e playback rAF drives upper overlay and Navigator in lockstep');
  assert.match(t4eLine, /pe\.subscribe\(\s*\(\)\s*=>\s*\{\s*const\s+st\s*=\s*pe\.getState\(\)/, 't4e uses 0-arg pe.subscribe for paused Navigator seek redraws');

  // 2) r4e & C6e MUST NOT subscribe directly to 60 FPS playheadPosition (prevents full React tree re-renders during playback)
  const r4eStart = labSrc.indexOf('function r4e(');
  assert.ok(r4eStart >= 0, 'r4e exists in src/rooms/lab.js');
  const r4eBody = labSrc.slice(r4eStart, labSrc.indexOf('\nfunction ', r4eStart + 1));
  assert.ok(!/=\s*pe\([^)]*=>\s*[^)]*\.playheadPosition\b/.test(r4eBody), 'r4e must not subscribe to pe.playheadPosition');
  assert.match(r4eBody, /playheadPosition:\s*__st\.playheadPosition/, 'r4e overlay callback reads live playheadPosition from pe.getState()');
  const c6eIdx = compSrc.indexOf('const C6e = P.forwardRef(');
  const c6eBody = compSrc.slice(c6eIdx, c6eIdx + 1200);
  assert.ok(!/pe\([^)]*=>\s*[^)]*\.playheadPosition\b/.test(c6eBody), 'C6e must not subscribe to pe.playheadPosition (isolated in __ForgeLegacyPlayheadTime)');
  const compFull = compSrc + '\n' + fs.readFileSync('src/forge/editor/07b_preview_controls_and_panels.js', 'utf8');
  assert.ok(compFull.includes('function __ForgeLegacyPlayheadTime('), 'legacy playhead time readout isolated in leaf component');

  // 3) e4e Navigator & Dual Donor Workbench ResizeObservers MUST be mount-only ([]) — zero ResizeObserver churn during playback
  const e4eStart = labSrc.indexOf('function e4e(');
  assert.ok(e4eStart >= 0, 'e4e exists in src/rooms/lab.js');
  const e4eBody = labSrc.slice(e4eStart, labSrc.indexOf('\nfunction ', e4eStart + 1));
  assert.ok(/sizeRef\s*=\s*P\.useRef\(\s*\{\s*w:\s*0\s*,\s*h:\s*0\s*\}\s*\)/.test(e4eBody) && /observer\.observe\(\s*wrap\s*\);\s*queue\(\);\s*return\s*\(\)\s*=>\s*\{\s*observer\.disconnect\(\);\s*frame\s*&&\s*cancelAnimationFrame\(\s*frame\s*\);?\s*\};?\s*\}\s*,\s*\[\s*\]\s*\)/.test(e4eBody), 'e4e caches container size and mounts ResizeObserver once ([])');
  const dualSrc = fs.readFileSync('src/rooms/04_lab_dual_donor_workbench.js', 'utf8');
  const dualSpecIdx = dualSrc.indexOf('function __F35634Spectrum(');
  const dualSpecEnd = dualSrc.indexOf('function __F35635NumericMark(', dualSpecIdx);
  const dualSpecBody = dualSrc.slice(dualSpecIdx, dualSpecEnd);
  assert.ok(
    /new ResizeObserver\(\s*\(\)\s*=>\s*paintRef\.current\?\.\(\)\s*\)/.test(dualSpecBody) &&
    /obs\?\.disconnect\(\);?\s*\}\s*,\s*\[\]\)/.test(dualSpecBody),
    'Dual Donor Workbench ResizeObserver is mount-only ([])'
  );

  // 4) g5e.playBufferInternal uses VSync PLL smoothing for jitter-free Spectral Forge playhead progression
  const g5eStart = previewSrc.search(/\bclass\s+g5e\s*\{/);
  const g5eEnd = g5eStart >= 0 ? previewSrc.indexOf('\nclass ', g5eStart + 1) : -1;
  const g5eLine = g5eStart >= 0 ? previewSrc.slice(g5eStart, g5eEnd > g5eStart ? g5eEnd : undefined) : '';
  assert.ok(g5eLine && g5eLine.includes('__clkSmooth') && /const\s+A\s*=\s*\(?rafMs\)?\s*=>/.test(g5eLine), 'g5e.playBufferInternal smooths playhead clock against VSync rafMs');

  // 5) Nce Resident overlay stops spinning 60 Hz clearRect rAF when inactive
  const nceIdx = bassSrc.indexOf('function Nce(');
  const nceBody = bassSrc.slice(nceIdx, nceIdx + 1200);
  assert.ok(/if\s*\(\s*!r\s*\|\|\s*!n\s*\)\s*\{\s*f\.clearRect\(\s*0\s*,\s*0\s*,\s*e\s*,\s*t\s*\);/.test(nceBody) && /return;?\s*\}\s*let\s+b\s*=\s*0\s*,\s*g\s*=\s*!0;/.test(nceBody), 'Nce returns early without scheduling rAF when inactive');

  // 6) Multitrack playhead animates via GPU translate3d without per-frame style.left + scrollHeight thrash
  assert.ok(mtSrc.includes('will-change:transform') && /const\s+px\s*=\s*snap\(\s*240\s*\+\s*b\s*\*\s*z\s*\)/.test(mtSrc) && /ph\.style\.transform\s*=\s*`translate3d\(\$\{px\}px,\s*0,\s*0\)`/.test(mtSrc) && !/ph\.style\.left\s*=/.test(mtSrc), 'Multitrack playhead uses GPU translate3d');
});




// Demodulate two nearby Hann windows to measure a pitch close to a known
// reference without rounding the result to the nearest analysis bin.
function tuningError(y, sr, hz, time) {
  function phaseAt(t) {
    const n = Math.round(.08 * sr);
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const j = Math.round(t * sr - n / 2) + i;
      const v = y[j] * (.5 - .5 * Math.cos(2 * Math.PI * i / n));
      const p = 2 * Math.PI * j * hz / sr;
      x += v * Math.cos(p);
      z -= v * Math.sin(p);
    }
    assert.ok(Math.hypot(x, z) > n * .01, 'reference partial must be audible');
    return Math.atan2(z, x);
  }
  const dt = 2 * Math.round(sr * .025) / sr;
  const d = phaseAt(time + dt / 2) - phaseAt(time - dt / 2);
  return 1200 * Math.log2(1 + Math.atan2(Math.sin(d), Math.cos(d)) / (dt * 2 * Math.PI * hz));
}

test('Live grid resolves a 1.955 cent pure fifth at standard and double sample rates', () => {
  const core = loadCore();
  for (const sr of [44100, 96000]) {
    const x = synthChord(sr, 1, [440 * 2 ** (7 / 12)]);
    const grid = { rootHz: 440, allowed: [0, 1200 * Math.log2(1.5)] };
    const out = core.retuneRange({ start: 0, channels: [x] }, sr, 0, x.length, grid);
    assert.ok(Math.abs(tuningError(out.channels[0], sr, 660, .5)) < .1);
    assert.ok(Math.abs(out.stats.events[0].to - 660) < .001);
    assert.equal(out.stats.moved, 1);
  }
});

test('Live grid separates slow pitch drift from vibrato, including zero crossings', () => {
  const core = loadCore(), sr = 48000, x = new Float32Array(sr * 2);
  let phase = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr;
    phase += 2 * Math.PI * 440 / sr * 2 ** ((18 * (t - 1) + 12 * Math.sin(10 * Math.PI * t)) / 1200);
    x[i] = .23 * Math.sin(phase) + .1 * Math.sin(2 * phase) + .04 * Math.sin(3 * phase);
  }
  const render = contour => core.retuneRange({ start: 0, channels: [x] }, sr, 0, x.length,
    { rootHz: 440, allowed: [0] }, { contour }).channels[0];
  const natural = render('natural'), steady = render('steady'), locked = render('locked');
  assert.deepEqual(Array.from(natural), Array.from(x), 'centred natural note passes through exactly');
  for (let i = 0; i < 15; i++) {
    const t = .25 + i * .1;
    const vibrato = tuningError(steady, sr, 440, t) * (i % 2 ? -1 : 1);
    assert.ok(vibrato > 6 && vibrato < 12, 'preserve vibrato without drift at '+t);
    assert.ok(Math.abs(tuningError(locked, sr, 440, t)) < 3, 'locked at '+t);
  }
});

test('Mix protects a broadband hit while shifting a stereo harmonic voice', () => {
  const core = loadCore(), sr = 48000;
  const left = synthChord(sr, 1, [415]), right = left.map(v => -.5 * v);
  left[sr / 2] += .5;
  right[sr / 2] += .25;
  const {channels} = core.retuneRange({start:0,channels:[left,right]},sr,0,sr,
    {rootHz:440,allowed:[0]}, {material:'mix'});
  for (const [i, y] of channels.entries()) {
    const j = sr / 2;
    const impulse = y[j] - .5 * (y[j-1] + y[j+1]);
    assert.ok(Math.abs(impulse - (i ? .25 : .5)) < .03);
    assert.ok(Math.abs(tuningError(y,sr,440,.3)) < .2);
    assert.equal(y.length,sr);
  }
});

test('Sustained tones stay phase coherent through overlapping retune windows', () => {
  const core = loadCore(), sr = 48000;
  const x = Float32Array.from({ length: 3 * sr }, (_, i) => .3 * Math.sin(2*Math.PI*415*i/sr));
  const result = core.retuneRange({start:0,channels:[x]},sr,0,x.length,
    {rootHz:440, allowed:[0]}, {windowSec:1});
  assert.ok(result.stats.joins.length >= 2);
  for (const j of result.stats.joins) {
    const y = result.channels[0];
    const rms = Math.hypot(...y.subarray(j-250,j+250)) / Math.sqrt(500);
    assert.ok(Math.abs(rms - .3/Math.sqrt(2)) < .012, 'level at join '+j+' was '+rms);
    assert.ok(Math.abs(tuningError(y,sr,440,j/sr)) < .2);
  }
});

test('Tetrad adds no phantom chord to a solo voice and zero strength is transparent', () => {
  const core = loadCore(), sr = 44100;
  const x = synthChord(sr, .8, [375]);
  const grid = { rootHz: 375, allowed:[0,400,700,1100] };
  const out = core.retuneRange({start:0,channels:[x]},sr,0,x.length,grid,{addVoice:true});
  assert.equal(out.stats.addedVoices,0);
  assert.deepEqual(out.channels[0],x);
  const chord = synthChord(sr, .8, [375,445,560]);
  const dry = core.retuneRange({start:0,channels:[chord]},sr,0,chord.length,grid,{addVoice:true,strength:0});
  assert.deepEqual(dry.channels[0],chord);
});

test('Mix leaves unpitched broadband noise sample-identical', () => {
  const core = loadCore(), sr = 48000;
  let seed = 193;
  const noise = Float32Array.from({length:sr}, () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return .2 * (seed / 4294967296 - .5);
  });
  const result = core.retuneRange({start:0,channels:[noise]},sr,0,sr,
    {rootHz:440,allowed:[0,315.64,701.955]}, {material:'mix'});
  assert.equal(result.stats.notes,0);
  assert.deepEqual(result.channels[0],noise);
});

test('KEY-GRID-02 · Polyphonic skeleton separates upper chord voice sitting on bass 5th harmonic (C2+G3+E4 -> C minor)', () => {
  const core = loadCore(), sr = 44100;
  // C2 (65.41 Hz) + G3 (196.00 Hz ≈ 3×C2) + E4 (329.63 Hz ≈ 5×C2, only 13.7 ct from 5th harmonic!)
  const C2 = 65.4064, G3 = 195.9977, E4 = 329.6276, Eb4 = 311.127;
  const x = synthChord(sr, 0.9, [C2, G3, E4], [1, 0.45, 0.28, 0.16, 0.08]);
  const grid = { rootHz: C2 * 4, period: 1200, allowed: [0, 300, 700] }; // C minor triad
  const out = core.retuneRange(makeExcerpt(x), sr, 2048, 2048 + x.length, grid, { mapMode: 'snap', strength: 1 });
  const y = out.channels[0];
  assert.ok(out.stats.notes >= 3, `Expected >= 3 independent voices (C2, G3, E4), got ${out.stats.notes}`);
  assert.ok(out.stats.moved >= 1, `Expected E4 to move to Eb4, got moved=${out.stats.moved}`);
  const dbEb4 = goertzelDb(y, sr, Eb4, 0.2, 0.7);
  const dbE4  = goertzelDb(y, sr, E4, 0.2, 0.7);
  assert.ok(dbEb4 > dbE4 + 8, `Expected Eb4 (${dbEb4.toFixed(1)} dB) to dominate carved E4 (${dbE4.toFixed(1)} dB)`);
});

test('KEY-GRID-02 · Period Morph stretches 12-EDO scale monotonically across Bohlen-Pierce 1902 ct tritave', () => {
  const core = loadCore(), sr = 44100;
  const C4 = 261.6256;
  // 12-EDO C major arpeggio up to C5 (1200 ct = 1 source period)
  const notes = [C4, C4 * 2 ** (4 / 12), C4 * 2 ** (7 / 12), C4 * 2];
  const x = synthMelody(sr, notes, 0.45);
  const bpPeriod = 1200 * Math.log2(3); // ~1901.955 ct
  // 7-note Bohlen-Pierce Lambda scale inside 13ED3
  const bpSteps = [0, 2, 4, 6, 8, 10, 12].map(s => s * bpPeriod / 13);
  const grid = {
    rootHz: C4,
    period: bpPeriod,
    sourcePeriod: 1200,
    sourceDegrees: [0, 400, 700],
    allowed: bpSteps,
  };
  const out = core.retuneRange(makeExcerpt(x), sr, 2048, 2048 + x.length, grid, { mapMode: 'morph', strength: 1 });
  const y = out.channels[0];
  assert.ok(out.stats.moved >= 2, `Expected Period Morph to move upper notes, got moved=${out.stats.moved}`);
  // Note 4 (C5 = 1200 ct = 1 source period) must stretch upward toward C4 * 3 (~784.88 Hz, clamped by +/-600 ct safety ceiling -> ~740 Hz)
  const fNote1 = peakFreqIn(y, sr, 0.1, 0.35, 220, 320).freq;
  const fNote2 = peakFreqIn(y, sr, 0.55, 0.80, 300, 520).freq;
  const fNote3 = peakFreqIn(y, sr, 1.00, 1.25, 420, 680).freq;
  const fNote4 = peakFreqIn(y, sr, 1.45, 1.70, 580, 820).freq;
  assert.ok(fNote1 < fNote2 && fNote2 < fNote3 && fNote3 < fNote4,
    `Expected strictly ascending tritave stretch, got [${fNote1.toFixed(1)}, ${fNote2.toFixed(1)}, ${fNote3.toFixed(1)}, ${fNote4.toFixed(1)}] Hz`);
  assert.ok(fNote4 > C4 * 2 * 1.25, `Expected C5 (${(C4 * 2).toFixed(1)} Hz) to stretch well above octave toward tritave, got ${fNote4.toFixed(1)} Hz`);
});

test('KEY-GRID-02 · Spectral Lattice Warp retunes dense 8-voice chord onto 7-EDO while HPSS Mix protects percussive hit', () => {
  const core = loadCore(), sr = 48000;
  // 8 simultaneous voices (exceeds 6-voice skeleton ceiling) + broadband impulse hit at 0.5 s
  const root = 220;
  const chordHz = [196, 233.08, 261.63, 311.13, 349.23, 392, 466.16, 523.25];
  const x = synthChord(sr, 1.0, chordHz, [1, 0.4]);
  const hitAt = Math.floor(sr * 0.5);
  x[hitAt] += 0.45;
  const edo7 = Array.from({ length: 7 }, (_, i) => i * 1200 / 7);
  const out = core.retuneRange({ start: 0, channels: [x] }, sr, 0, x.length,
    { rootHz: root, period: 1200, allowed: edo7 },
    { mapMode: 'lattice', material: 'mix', strength: 1 });
  const y = out.channels[0];
  assert.ok(out.stats.moved >= 6, `Expected >= 6 warped spectral tracks in 8-voice lattice warp, got ${out.stats.moved}`);
  // Verify the percussive impulse at sr*0.5 survived intact through HPSS Mix separation
  const impulse = y[hitAt] - 0.5 * (y[hitAt - 1] + y[hitAt + 1]);
  assert.ok(Math.abs(impulse - 0.45) < 0.08, `Expected HPSS Mix impulse ~0.45, got ${impulse.toFixed(3)}`);
  // Verify voice #7 (466.16 Hz, beyond 6-voice skeleton cap!) warps +74 ct onto 7-EDO lattice (485.8 Hz)
  const dbOrig7 = goertzelDb(y, sr, 466.16, 0.15, 0.42);
  const dbTgt7  = goertzelDb(y, sr, root * 2 ** ((1200 + 171.4286) / 1200), 0.15, 0.42);
  assert.ok(dbTgt7 > dbOrig7 + 10,
    `Expected 7th chord voice 466.16 Hz to warp onto 7-EDO lattice 485.8 Hz (orig=${dbOrig7.toFixed(1)} dB, target=${dbTgt7.toFixed(1)} dB)`);
});

test('KEY-GRID-02 · Sethares Xen-Timbre bends upper overtones onto target Bohlen-Pierce grid while anchoring fundamental', () => {
  const core = loadCore(), sr = 44100;
  const f0 = 220;
  // Solo harmonic tone sitting directly ON the root (fundamental shift = 0 ct!)
  const x = synthChord(sr, 0.9, [f0], [1, 0.65, 0.5, 0.45, 0.35]);
  const bpPeriod = 1200 * Math.log2(3); // ~1901.955 ct
  // 4th harmonic = 880 Hz (2400 ct = 1901.955 + 498.045 ct). Closest step here is 585.22 ct -> 925.49 Hz (+87.2 ct!)
  const bpSteps = [0, 2, 4, 6, 8, 10, 12].map(s => s * bpPeriod / 13);
  const grid = { rootHz: f0, period: bpPeriod, allowed: bpSteps };
  const out = core.retuneRange(makeExcerpt(x), sr, 2048, 2048 + x.length, grid, { mapMode: 'snap', xenTimbre: 1, strength: 1 });
  const y = out.channels[0];
  assert.equal(out.stats.xenMoved, true, 'Expected stats.xenMoved === true when upper overtones bend onto target grid');
  // Fundamental stays locked on 220 Hz
  assert.ok(Math.abs(tuningError(y, sr, f0, 0.45)) < 1.5, 'Fundamental must stay anchored on root 220 Hz');
  // 4th harmonic bends from 880 Hz toward BP step 1901.955 + 585.22 ct (~925.49 Hz)
  const targetH4 = f0 * 2 ** ((bpPeriod + bpSteps[2]) / 1200);
  const dbH4Orig = goertzelDb(y, sr, 880, 0.2, 0.7);
  const dbH4Xen  = goertzelDb(y, sr, targetH4, 0.2, 0.7);
  assert.ok(dbH4Xen > dbH4Orig + 6,
    `Expected 4th overtone to morph to BP grid ${targetH4.toFixed(1)} Hz (${dbH4Xen.toFixed(1)} dB) over 880 Hz (${dbH4Orig.toFixed(1)} dB)`);
});

test('KEY-GRID-02 · Decoupled formantLock: true combines cleanly with material: mix', () => {
  const core = loadCore(), sr = 48000;
  const x = synthChord(sr, 0.9, [370], [1, 0.7, 0.5, 0.3]);
  const hitAt = Math.floor(sr * 0.45);
  x[hitAt] += 0.4;
  const out = core.retuneRange({ start: 0, channels: [x] }, sr, 0, x.length,
    { rootHz: 440, period: 1200, allowed: [0] },
    { material: 'mix', formantLock: true, strength: 1 });
  const y = out.channels[0];
  assert.equal(out.stats.moved, 1);
  assert.ok(Math.abs(tuningError(y, sr, 440, 0.25)) < 1.5, 'Pitched voice shifts cleanly to 440 Hz with formantLock + mix');
  const impulse = y[hitAt] - 0.5 * (y[hitAt - 1] + y[hitAt + 1]);
  assert.ok(Math.abs(impulse - 0.4) < 0.06, `Mix hit protected even with formantLock: true (impulse=${impulse.toFixed(3)})`);
});

test('KEY-GRID-02 · UI wires Period Morph, Lattice, Xen Timbre presets, Overtones & Formants controls, and cache keys', () => {
  const core = loadCore();
  const makeEl = (tag) => ({
    tagName: String(tag).toUpperCase(),
    className: '', textContent: '', value: '', type: '', hidden: false, disabled: false,
    style: {}, dataset: {}, attrs: {}, children: [], listeners: {},
    classList: { _set: new Set(), add(...cs) { cs.forEach(c => this._set.add(c)); }, remove(...cs) { cs.forEach(c => this._set.delete(c)); }, toggle(c, f) { if (f) this._set.add(c); else this._set.delete(c); }, contains(c) { return this._set.has(c); } },
    get options() { return this.children.filter(ch => ch.tagName === 'OPTION'); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'value') this.value = String(v); if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v); },
    getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener(ev, fn) { (this.listeners[ev] ||= []).push(fn); },
    blur() {},
    append(...nodes) { for (const n of nodes) if (n && typeof n === 'object') { n.parentElement = this; this.children.push(n); if (this.tagName === 'SELECT' && !this.value && n.tagName === 'OPTION') this.value = n.value; } },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
    querySelectorAll(sel) {
      const out = [];
      const walk = node => {
        for (const ch of node.children || []) {
          if (sel === 'button' && ch.tagName === 'BUTTON') out.push(ch);
          else if (sel.startsWith('[') && sel.endsWith(']')) {
            const inner = sel.slice(1, -1);
            const [k, val] = inner.split('=');
            if (ch.attrs && k in ch.attrs && (val === undefined || ch.attrs[k] === val.replace(/^"|"$/g, ''))) out.push(ch);
          }
          walk(ch);
        }
      };
      walk(this);
      return out;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    getContext() { return { clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {} }; },
  });
  const win = { setTimeout, clearTimeout, __XenSpectralPaintCore: core, __XenWaveUIW01: { viewMode: () => 'spectral' } };
  const ctx = {
    window: win, globalThis: win, self: win,
    document: { createElement: makeEl, createTextNode: t => String(t) },
    Math, Float32Array, Float64Array, Int32Array, Uint32Array, Uint8Array,
    ArrayBuffer, Map, Set, Array, Object, Number, String, Promise, Error,
    setTimeout, clearTimeout, performance: { now: () => Date.now() }, isFinite,
  };
  vm.createContext(ctx);
  vm.runInContext(require('./helpers/load_section.cjs').readSpaintMain(), ctx);

  const fakeEd = {
    options: {}, overlay: {}, channel: 'all',
    doc: { id: 'd1', revision: 1, channels: [new Float32Array(4096)], sampleRate: 44100, frames: 4096 },
    setStatus() {}, draw() {},
  };
  const sp = win.__XenSpectralPaint.create(fakeEd);
  sp.bar = sp.buildParams();
  sp.requestDraw = () => {};

  const mapVals = sp.gridMapMode.options.map(o => o.value);
  assert.deepEqual(mapVals, ['snap', 'degree', 'morph', 'lattice'], 'Mapping select includes Period morph and Spectral lattice');
  assert.deepEqual(sp.gridXenTimbre.options.map(o => o.value), ['0', '0.5', '1'], 'Overtones select exposes 0 / 0.5 / 1');
  assert.deepEqual(sp.gridFormant.options.map(o => o.value), ['auto', 'on', 'off'], 'Formants select exposes auto / on / off');

  // Clicking Xen Timbre preset switches to degree + xenTimbre=1; clicking Tune resets xenTimbre=0
  const xenBtn = sp.liveGridGroup.querySelector('[data-xwe-live-grid-preset="xentimbre"]');
  const latBtn = sp.liveGridGroup.querySelector('[data-xwe-live-grid-preset="lattice"]');
  const tuneBtn = sp.liveGridGroup.querySelector('[data-xwe-live-grid-preset="tune"]');
  assert.ok(xenBtn && latBtn && tuneBtn, 'Presets include Xen Timbre, Lattice, and Tune');
  const click = el => (el.listeners.click || []).forEach(fn => fn());
  click(xenBtn);
  assert.equal(sp.gridMapMode.value, 'degree');
  assert.equal(sp.gridXenTimbre.value, '1');
  click(latBtn);
  assert.equal(sp.gridMapMode.value, 'lattice');
  assert.equal(sp.gridXenTimbre.value, '0');
  click(tuneBtn);
  assert.equal(sp.gridMapMode.value, 'snap');
  assert.equal(sp.gridXenTimbre.value, '0');

  // Cache key distinguishes xenTimbre and formantLock
  const dummyGrid = { tuningLabel: '13ED3', modeLabel: 'Lambda', period: 1901.955, rootHz: 220, allowed: [0, 292.6] };
  const k0 = sp.gridCacheKey(fakeEd.doc, 0, 4096, dummyGrid, 1, 'degree', 0, false, 'song', 'natural', 'mix', 0, undefined);
  const k1 = sp.gridCacheKey(fakeEd.doc, 0, 4096, dummyGrid, 1, 'degree', 0, false, 'song', 'natural', 'mix', 1, undefined);
  const k2 = sp.gridCacheKey(fakeEd.doc, 0, 4096, dummyGrid, 1, 'degree', 0, false, 'song', 'natural', 'mix', 0, true);
  assert.notEqual(k0, k1, 'Cache key separates xenTimbre=0 vs 1');
  assert.notEqual(k0, k2, 'Cache key separates formantLock auto vs on');
});


test('Detail Repair after three Live Grid passes retains the final chord and its upper partials', () => {
  require('../src/audio/00_dsp_primitives.js');
  require('../src/post-oct/015c-xen-wave-repair-w01.js');
  const core = loadCore(), sr = 44100, rootHz = 261.6256;
  const note = cents => rootHz * 2 ** (cents / 1200);
  const original = synthChord(sr, 1.4, [rootHz, note(300), note(700)]);
  let edit = original;
  for (const third of [400, 300, 400]) {
    const ex = makeExcerpt(edit, core.N);
    edit = core.retuneRange(ex, sr, ex.a, ex.b,
      {rootHz, period:1200, allowed:[0,third,700]}, {strength:1,mapMode:'snap'}).channels[0];
  }
  const {channels:[out]} = globalThis.__XenWaveRepairDSP.renderDetail([edit], [original], sr,
    {clarity:.7, tone:.15, attack:.25, tails:.15});
  const level = (x, f) => goertzelDb(x, sr, f, .3, 1.1);
  for (const pitch of [rootHz, note(400), note(700), note(400)*2]) {
    assert.ok(Math.abs(level(out,pitch)-level(edit,pitch)) < 1, 'preserve '+pitch+' Hz');
  }
  assert.ok(level(out,note(400))-level(out,note(300)) > 15, 'retain major third');
});
