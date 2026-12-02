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
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spaint-w01.js', 'utf8'), ctx);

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
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spaint-w01.js', 'utf8'), ctx);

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
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spaint-w01.js', 'utf8'), ctx);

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
  vm.runInContext(fs.readFileSync('src/post-oct/015d-xen-wave-spaint-w01.js', 'utf8'), ctx);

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

