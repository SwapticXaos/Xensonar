'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools', 'ts_module.cjs'));
const { song, SR } = require(path.join(ROOT, 'tests', 'helpers', 'meter_synth.cjs'));

function loadSongStructureModule() {
  const code = compileOne(path.join(ROOT, 'src/ts/wave/songStructure.ts'));
  const ctx = vm.createContext({
    Float32Array,
    Float64Array,
    Int16Array,
    Int32Array,
    Uint8Array,
    Math,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Error,
  });
  vm.runInContext(code, ctx, { filename: 'songStructure.ts' });
  return ctx.__XenTs_songStructure;
}

function toHost(value) {
  return JSON.parse(JSON.stringify(value));
}

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
    _dump() {
      return new Map(map);
    },
  };
}

function makeChromaVectorForKey(pc, minor) {
  const steps = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const weights = minor
    ? [255, 80, 120, 210, 85, 130, 75, 195, 145, 70, 115, 95]
    : [255, 65, 125, 70, 175, 155, 75, 210, 75, 135, 70, 105];
  const v = new Array(12).fill(0);
  for (let i = 0; i < 12; i++) {
    v[(pc + i) % 12] = weights[i];
  }
  // Ensure triad emphasis stays strictly in scale
  for (const s of steps) {
    v[(pc + s) % 12] = Math.min(255, v[(pc + s) % 12]);
  }
  return v;
}

function buildKeyChromaTimeline(segments) {
  const v = [];
  for (const seg of segments) {
    for (let s = 0; s < seg.seconds; s++) {
      for (let q = 0; q < 12; q++) v.push(seg.chroma[q]);
    }
  }
  return { hopSec: 1, v };
}

function remapKeyChromaByPlan(timeline, planSegments) {
  if (!timeline || !Array.isArray(timeline.v)) return null;
  const h = timeline.hopSec || 1;
  const totalFrames = Math.floor(timeline.v.length / 12);
  const out = [];
  for (const seg of planSegments) {
    const f0 = Math.max(0, Math.floor(seg.startSec / h));
    const f1 = Math.min(totalFrames, Math.max(f0 + 1, Math.ceil(seg.endSec / h)));
    for (let f = f0; f < f1; f++) {
      for (let q = 0; q < 12; q++) out.push(timeline.v[f * 12 + q]);
    }
  }
  return { hopSec: h, v: out };
}

function loadEditFactory() {
  const editSrc = fs.readFileSync(path.join(ROOT, 'src/rooms/00_song_parts_edit.js'), 'utf8');
  const ctx = vm.createContext({
    Math,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    JSON,
    Date,
    RegExp,
    Error,
    console,
  });
  ctx.globalThis = ctx;
  vm.runInContext(editSrc, ctx, { filename: '00_song_parts_edit.js' });
  return ctx.__xenSongPartsEditFactory;
}

function loadRevisionSnapHelpers() {
  const labPartsSrc = fs.readFileSync(
    path.join(ROOT, 'src/rooms/02_lab_meter_and_parts.js'),
    'utf8'
  );
  const start = labPartsSrc.indexOf('const __xenSongPartsRevMap=new Map();');
  const end = labPartsSrc.indexOf('function __xenSongPartsExport(', start);
  assert.ok(start >= 0 && end > start, 'expected revision snapshot block in 02_lab_meter_and_parts.js');
  const code =
    labPartsSrc.slice(start, end) +
    '\nreturn { saveRevSnap: __xenSongPartsSaveRevSnap, loadRevSnap: __xenSongPartsLoadRevSnap, hasUndoSnap: __xenSongPartsHasUndoSnap };';
  return new Function(code)();
}

test('TS songStructure: chroma key estimation, clarity tiers, keyDistance, and tonalAgreement', () => {
  const S = loadSongStructureModule();

  // Independent Krumhansl-Kessler-aligned fixtures
  const cMaj = S.keyOfChroma(makeChromaVectorForKey(0, false));
  const aMin = S.keyOfChroma(makeChromaVectorForKey(9, true));
  const gMaj = S.keyOfChroma(makeChromaVectorForKey(7, false));
  const fSharpMaj = S.keyOfChroma(makeChromaVectorForKey(6, false));

  assert.equal(cMaj.pc, 0);
  assert.equal(cMaj.root, 'C');
  assert.equal(cMaj.minor, false);
  assert.equal(cMaj.name, 'C major');
  assert.equal(cMaj.clarity, 'clear');
  assert.equal(cMaj.alternatives.length, 2);

  assert.equal(aMin.pc, 9);
  assert.equal(aMin.minor, true);
  assert.equal(aMin.name, 'A minor');
  assert.equal(aMin.clarity, 'clear');

  // Relative major/minor share all 7 pitch classes -> distance 0
  assert.equal(S.keyDistance(cMaj, aMin), 0);
  // Circle-of-fifths neighbours differ by 1 pitch class -> distance 1
  assert.equal(S.keyDistance(cMaj, gMaj), 1);
  // Tritone apart (C major vs F# major) -> 5 pitch classes differ
  assert.equal(S.keyDistance(cMaj, fSharpMaj), 5);

  // Clarity tiers: unclear (< 0.55) and likely (0.55 .. 0.72)
  const flatSymmetric = S.keyOfChroma([120, 118, 120, 118, 120, 118, 120, 118, 120, 118, 120, 118]);
  assert.equal(flatSymmetric.clarity, 'unclear');
  assert.ok(flatSymmetric.score < 0.55, `expected unclear score < 0.55, got ${flatSymmetric.score}`);

  // C triad plus chromatic neighbour C# and Eb -> moderate correlation in [0.55, 0.72) ('likely')
  const moderateC = S.keyOfChroma([210, 175, 110, 170, 155, 120, 130, 185, 125, 120, 130, 110]);
  assert.equal(moderateC.clarity, 'likely');
  assert.ok(moderateC.score >= 0.55 && moderateC.score < 0.72, `expected likely score in [0.55, 0.72), got ${moderateC.score}`);

  assert.equal(S.keyOfChroma(new Array(12).fill(0)), null);

  // Tonal agreement (12-EDO vs non-12-EDO unknowns)
  assert.equal(
    S.tonalAgreement(cMaj, { ok: true, tuning: { id: '12-EDO', label: '12-EDO' }, root: { hz: 261.63, name: 'C4' } }),
    'same root'
  );
  assert.equal(
    S.tonalAgreement(cMaj, { ok: true, tuning: { id: '12-EDO', label: '12-EDO' }, root: { hz: 392.0, name: 'G4' } }),
    'root inside the key'
  );
  assert.equal(
    S.tonalAgreement(cMaj, { ok: true, tuning: { id: '12-EDO', label: '12-EDO' }, root: { hz: 369.99, name: 'F♯4' } }),
    'differs'
  );
  // Non-12-EDO MUST return null (preserve unknowns rather than mis-mapping onto 12-EDO)
  assert.equal(
    S.tonalAgreement(cMaj, { ok: true, tuning: { id: '19-EDO', label: '19-EDO' }, root: { hz: 261.63, name: 'C4' } }),
    null
  );
  assert.equal(S.tonalAgreement(cMaj, { ok: false, note: 'no stable pitches' }), null);
  assert.equal(S.tonalAgreement(null, { ok: true, tuning: { id: '12-EDO', label: '12-EDO' }, root: { hz: 261.63, name: 'C4' } }), null);
});

test('TS songStructure: structural similarity, boundaries, labelling, and recurring hook preservation', () => {
  const S = loadSongStructureModule();
  const K = S.createSongStructureKernel();

  // Independent 32-bar synthetic feature vectors: A (0..8), B (8..16), A (16..24), B (24..32)
  const DIM = 26;
  const vecA = new Float64Array(DIM);
  const vecB = new Float64Array(DIM);
  for (let d = 0; d < DIM; d++) {
    vecA[d] = d % 2 === 0 ? 1.4 : -0.6;
    vecB[d] = d % 2 === 0 ? -0.9 : 1.7;
  }
  const bars = [];
  for (let i = 0; i < 32; i++) {
    const base = i < 8 || (i >= 16 && i < 24) ? vecA : vecB;
    const v = new Float64Array(DIM);
    const jitter = ((i % 4) - 1.5) * 0.03;
    for (let d = 0; d < DIM; d++) v[d] = base[d] + jitter * ((d % 3) - 1);
    bars.push(v);
  }

  const smoothed = K.phraseSmooth(bars, 2);
  const dm = K.profileDistance(K.distMatrix(smoothed), bars.length, 2);
  const scale = K.setScale(K.neighbourScale(dm, bars.length));
  const bd = K.boundaries(dm, bars.length, 4, 2, 5, scale);
  assert.ok(bd.edges.length >= 4, `expected A/B/A/B edges, got ${JSON.stringify(bd.edges)}`);

  const fine = K.label(dm, bars.length, bd.edges, 4, scale);
  const main = K.mainParts(dm, bars.length, fine, 4, scale);
  const letters = Array.from(main, (p) => K.letter(p.label));
  assert.deepStrictEqual(letters, ['A', 'B', 'A', 'B']);

  // Recurring short hook preservation: 2-bar hook appearing twice stays main; one-off 2-bar fragment is absorbed
  const hookFine = [
    { a: 0, b: 8, label: 0 }, // A (8 bars)
    { a: 8, b: 10, label: 1 }, // B short recurring hook (2 bars)
    { a: 10, b: 12, label: 2 }, // C short one-off fragment (2 bars) -> absorbed
    { a: 12, b: 20, label: 0 }, // A (8 bars)
    { a: 20, b: 22, label: 1 }, // B short recurring hook (2 bars)
  ];
  const B2 = 22;
  const hookDm = new Float64Array(B2 * B2);
  const groupOf = (bar) => (bar < 8 || (bar >= 12 && bar < 20) ? 0 : bar < 10 || bar >= 20 ? 1 : 2);
  for (let i = 0; i < B2; i++) {
    for (let j = 0; j < B2; j++) {
      hookDm[i * B2 + j] = groupOf(i) === groupOf(j) ? 0.08 : 1.25;
    }
  }
  const hookMain = K.mainParts(hookDm, B2, hookFine, 6, 0.08);
  assert.deepStrictEqual(
    Array.from(hookMain, (p) => K.letter(p.label)),
    ['A', 'B', 'A', 'B']
  );
  assert.equal(hookMain[0].b, 8);
  assert.equal(hookMain[1].a, 8);
});

test('Built index.html: worker vs direct song-parts analysis parity (zero closure leaks)', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // Load the compiled FFT primitive runtime (00_dsp_primitives.js)
  const fftSrc = fs.readFileSync(path.join(ROOT, 'src/audio/00_dsp_primitives.js'), 'utf8');
  const fftCtx = vm.createContext({
    Float64Array,
    Float32Array,
    Int16Array,
    Int32Array,
    Uint8Array,
    Uint32Array,
    Math,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Map,
    Set,
    Error,
    console,
    globalThis: {},
  });
  fftCtx.globalThis = fftCtx;
  fftCtx.window = fftCtx;
  vm.runInContext(fftSrc, fftCtx);
  assert.ok(fftCtx.__XenFFT && typeof fftCtx.__XenFFT.workerSource === 'function');

  // Extract the actual built xen-room-lab script block from index.html
  const labMatch = html.match(
    /<script[^>]*id="xen-room-lab"[^>]*>([\s\S]*?)<\/script>/
  );
  assert.ok(labMatch, 'expected <script id="xen-room-lab"> inside built index.html');
  const builtLabScript = labMatch[1];

  const meterStart = builtLabScript.indexOf('function __xenMeterAnalysisFactory(');
  const tsStart = builtLabScript.indexOf('var __XenTs_songStructure');
  const songPartsStart = builtLabScript.indexOf('function __xenSongPartsFactory(', tsStart);
  const editStart = builtLabScript.indexOf('function __xenSongPartsEditFactory(', songPartsStart);

  assert.ok(
    meterStart >= 0 && tsStart > meterStart && songPartsStart > tsStart && editStart > songPartsStart,
    'expected meter -> __XenTs_songStructure -> __xenSongPartsFactory -> __xenSongPartsEditFactory order in built index.html'
  );
  const builtSongPartsSlice = builtLabScript.slice(meterStart, editStart);
  assert.ok(
    builtSongPartsSlice.includes('__XenTs_songStructure.createSongStructureKernel.toString()'),
    'built __xenAnalyzeSongParts must serialize createSongStructureKernel into the Blob Worker'
  );

  // Evaluate direct-thread runtime directly from the built index.html slice
  const directCtx = vm.createContext({
    Float32Array,
    Float64Array,
    Int16Array,
    Int32Array,
    Uint8Array,
    Math,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Error,
    Promise,
    setTimeout,
    console,
    __XenFFT: fftCtx.__XenFFT,
  });
  directCtx.globalThis = directCtx;
  vm.runInContext(
    builtSongPartsSlice +
      '\nglobalThis.__builtExports = { __xenMeterAnalysisFactory, __XenTs_songStructure, __xenSongPartsFactory, __xenSongParts };',
    directCtx,
    { filename: 'built-index-direct.js' }
  );
  const built = directCtx.__builtExports;
  assert.ok(built.__xenSongParts && typeof built.__xenSongParts.analyze === 'function');

  // Synthesize a rhythmic multi-part song: A (8 bars, C maj) -> B (8 bars, A min) -> A (8 bars, C maj) -> B' (8 bars, D min)
  const fixture = song({
    bpm: 120,
    S: 4,
    sections: [
      { bars: 8, root: 65.41, chord: [1, 1.25, 1.5], chordHz: 261.63, lead: 523.25, hats: true },
      { bars: 8, root: 55.0, chord: [1, 1.2, 1.5], chordHz: 220.0, lead: 329.63, hats: false },
      { bars: 8, root: 65.41, chord: [1, 1.25, 1.5], chordHz: 261.63, lead: 523.25, hats: true },
      { bars: 8, root: 73.42, chord: [1, 1.2, 1.5], chordHz: 293.66, lead: 440.0, hats: false },
    ],
  });

  const decimated = built.__xenSongParts.decimate(fixture.samples, SR);
  const directResult = built.__xenSongParts.analyze({
    samples: Float32Array.from(decimated.samples),
    sampleRate: decimated.sampleRate,
  });

  // Build the EXACT worker code string using Function.prototype.toString() from the built index.html runtime
  const workerScript =
    fftCtx.__XenFFT.workerSource() +
    '\n' +
    "'use strict';const meter=(" +
    built.__xenMeterAnalysisFactory.toString() +
    ')();const structure=(' +
    built.__XenTs_songStructure.createSongStructureKernel.toString() +
    ')();const parts=(' +
    built.__xenSongPartsFactory.toString() +
    ')(meter,structure);' +
    'self.onmessage=e=>{try{self.postMessage({result:parts.analyze(e.data)})}catch(err){self.postMessage({error:String(err&&err.message||err)})}};';

  // Execute in an isolated Worker VM with ZERO outer room globals
  let workerPayload = null;
  const workerCtx = vm.createContext({
    Float32Array,
    Float64Array,
    Int16Array,
    Int32Array,
    Uint8Array,
    Math,
    Map,
    Set,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Error,
    self: null,
  });
  workerCtx.self = workerCtx;
  workerCtx.globalThis = workerCtx;
  workerCtx.postMessage = (msg) => {
    workerPayload = msg;
  };
  vm.runInContext(workerScript, workerCtx, { filename: 'built-index-worker.js' });
  assert.equal(typeof workerCtx.self.onmessage, 'function');
  assert.equal(typeof workerCtx.__XenTs_songStructure, 'undefined', 'worker must not see outer __XenTs_songStructure');

  workerCtx.self.onmessage({
    data: {
      samples: Float32Array.from(decimated.samples),
      sampleRate: decimated.sampleRate,
    },
  });

  assert.ok(workerPayload, 'worker must post a response');
  assert.equal(workerPayload.error, undefined, `worker failed: ${workerPayload.error}`);
  const workerResult = workerPayload.result;

  // Exact structural & numerical parity between direct execution and isolated Blob Worker
  assert.deepStrictEqual(toHost(workerResult), toHost(directResult));
  assert.equal(directResult.ok, true);
  assert.equal(directResult.rhythmic, true);
  assert.equal(directResult.segmentsPerBar, 4);
  assert.ok(Math.abs(directResult.bpm - 120) <= 2.5, `expected ~120 BPM, got ${directResult.bpm}`);
  assert.ok(directResult.parts.length >= 2, `expected multi-part detection, got ${directResult.parts.length}`);
  assert.ok(directResult.keyChroma && directResult.keyChroma.v.length > 0);
  for (const part of directResult.parts) {
    const k = built.__xenSongParts.keyOfRange(directResult.keyChroma, part.startSec, part.endSec);
    assert.ok(k && typeof k.name === 'string' && ['clear', 'likely', 'unclear'].includes(k.clarity));
  }
});

test('Meter, tonal estimates, and part relations across reorder, duplication, deletion, undo, and reload', () => {
  const S = loadSongStructureModule();
  const editFactory = loadEditFactory();
  const revSnaps = loadRevisionSnapHelpers();
  const storage = createMemoryStorage();
  const E = editFactory(storage);

  const asset = {
    name: 'demo-suite.wav',
    sampleRate: 44100,
    originalDuration: 48,
    monoSamples: new Float32Array(48 * 10),
  };

  const grid = {
    barSec: 2,
    segmentsPerBar: 4,
    bars: Array.from({ length: 25 }, (_, i) => i * 2),
    segments: Array.from({ length: 97 }, (_, i) => i * 0.5),
  };

  const keyChroma = buildKeyChromaTimeline([
    { seconds: 16, chroma: makeChromaVectorForKey(0, false) }, // A: C major (0..16s, 8 bars)
    { seconds: 16, chroma: makeChromaVectorForKey(9, true) },  // B: A minor (16..32s, 8 bars)
    { seconds: 16, chroma: makeChromaVectorForKey(2, true) },  // C: D minor (32..48s, 8 bars)
  ]);

  const initialResult = {
    ok: true,
    rhythmic: true,
    durationSec: 48,
    grid,
    segmentsPerBar: 4,
    bpm: 120,
    keyChroma,
    parts: [
      { index: 0, label: 'A', startSec: 0, endSec: 16, loopStartSec: 0, loopEndSec: 16, bars: 8, segments: 32, segmentsPerBar: 4, bpm: 120 },
      { index: 1, label: 'B', startSec: 16, endSec: 32, loopStartSec: 16, loopEndSec: 32, bars: 8, segments: 32, segmentsPerBar: 4, bpm: 120 },
      { index: 2, label: 'C', startSec: 32, endSec: 48, loopStartSec: 32, loopEndSec: 48, bars: 8, segments: 32, segmentsPerBar: 4, bpm: 120 },
    ],
  };

  E.saveResult(asset, initialResult);
  E.setKind(asset, 'B', { name: 'Bridge', color: '#f472b6' });
  E.saveTonal(asset, {
    startSec: 16,
    endSec: 32,
    ok: true,
    root: { hz: 220, name: 'A3', confidence: 0.92 },
    tuning: { id: '12-EDO', label: '12-EDO', confidence: 0.95 },
    scale: { name: 'Natural Minor', confidence: 0.89 },
  });

  // Save Revision 0 snapshot before edits
  revSnaps.saveRevSnap('doc-1', 0, {
    parts: E.current(asset, initialResult).parts,
    result: initialResult,
  }, 0);

  // 1. REORDER: move C (index 2) before A (index 0) => [C, A, B]
  const cur0 = E.current(asset, initialResult).parts;
  const reorderPlan = E.rearrangePlan(cur0, [2, 0, 1], grid, 48, keyChroma);
  assert.ok(reorderPlan && reorderPlan.parts.length === 3);
  assert.deepStrictEqual(Array.from(reorderPlan.parts, (p) => p.label), ['C', 'A', 'B']);
  const reorderedChroma = reorderPlan.keyChroma;
  assert.ok(reorderedChroma && reorderedChroma.v.length > 0);
  assert.equal(S.keyOfRange(reorderedChroma, reorderPlan.parts[0].startSec, reorderPlan.parts[0].endSec).name, 'D minor');
  assert.equal(S.keyOfRange(reorderedChroma, reorderPlan.parts[1].startSec, reorderPlan.parts[1].endSec).name, 'C major');
  assert.equal(S.keyOfRange(reorderedChroma, reorderPlan.parts[2].startSec, reorderPlan.parts[2].endSec).name, 'A minor');
  assert.equal(reorderPlan.parts[0].bars, 8);
  assert.equal(reorderPlan.parts[0].segmentsPerBar, 4);

  // 2. DUPLICATE: duplicate B (now at index 2) => [C, A, B, B*]
  const dupPlan = E.duplicatePartPlan(reorderPlan.parts, 2, reorderPlan.grid, reorderPlan.durationSec, reorderedChroma);
  assert.ok(dupPlan && dupPlan.parts.length === 4);
  assert.deepStrictEqual(Array.from(dupPlan.parts, (p) => p.label), ['C', 'A', 'B', 'B']);
  assert.ok(dupPlan.parts[2].dupGroup != null && dupPlan.parts[2].dupGroup === dupPlan.parts[3].dupGroup);
  const dupChroma = dupPlan.keyChroma;
  assert.equal(S.keyOfRange(dupChroma, dupPlan.parts[3].startSec, dupPlan.parts[3].endSec).name, 'A minor');

  const dupRelation = S.describePartReturn(dupPlan.parts, 3, { keyChroma: dupChroma });
  assert.equal(dupRelation.relationKind, 'exact-duplicate');
  assert.equal(dupRelation.isExactDuplicate, true);
  assert.equal(dupRelation.returnsFromIndex, 2);
  assert.equal(dupRelation.analysisEvidence.keyComparison.shifted, false);

  // Save Revision 1 snapshot after reorder + duplicate
  const rev1Result = { ...initialResult, durationSec: dupPlan.durationSec, grid: dupPlan.grid, parts: dupPlan.parts, keyChroma: dupChroma };
  revSnaps.saveRevSnap('doc-1', 1, { parts: dupPlan.parts, result: rev1Result }, 1);
  E.saveResult(asset, rev1Result);
  E.save(asset, dupPlan.parts);

  // 3. DELETE: delete A (index 1) => [C, B, B*]
  const delPlan = E.deletePartPlan(dupPlan.parts, 1, dupPlan.grid, dupPlan.durationSec, dupChroma);
  assert.ok(delPlan && delPlan.parts.length === 3);
  assert.deepStrictEqual(Array.from(delPlan.parts, (p) => p.label), ['C', 'B', 'B']);
  assert.equal(delPlan.durationSec, 48);
  const delChroma = delPlan.keyChroma;
  assert.equal(S.keyOfRange(delChroma, delPlan.parts[0].startSec, delPlan.parts[0].endSec).name, 'D minor');
  assert.equal(S.keyOfRange(delChroma, delPlan.parts[1].startSec, delPlan.parts[1].endSec).name, 'A minor');

  // 4. UNDO via revision snapshot (depth 1 -> depth 0)
  assert.equal(revSnaps.hasUndoSnap({ id: 'doc-1', history: { past: [{}] } }), true);
  const restoredRev0 = revSnaps.loadRevSnap({ id: 'doc-1', revision: 0, history: { past: [] } });
  assert.ok(restoredRev0);
  assert.deepStrictEqual(Array.from(restoredRev0.parts, (p) => p.label), ['A', 'B', 'C']);
  assert.equal(
    S.keyOfRange(restoredRev0.result.keyChroma, restoredRev0.parts[0].startSec, restoredRev0.parts[0].endSec).name,
    'C major'
  );

  // 5. RELOAD: brand-new edit store instance over same persistent storage
  const EReloaded = editFactory(storage);
  const loadedResult = EReloaded.loadResult(asset);
  assert.ok(loadedResult && loadedResult.ok);
  const loadedView = EReloaded.current(asset, loadedResult);
  assert.equal(loadedView.edited, true);
  assert.deepStrictEqual(Array.from(loadedView.parts, (p) => p.label), ['C', 'A', 'B', 'B']);
  assert.equal(EReloaded.kinds(asset).B.name, 'Bridge');
  const reloadedTonal = EReloaded.tonalFor(asset, { startSec: 16, endSec: 32 });
  assert.ok(reloadedTonal && reloadedTonal.ok && reloadedTonal.root.name === 'A3');
  assert.equal(
    S.tonalAgreement(S.keyOfRange(initialResult.keyChroma, 16, 32), reloadedTonal),
    'same root'
  );
});

test('TS songStructure: user override vs analysis & ambiguous key / non-12-EDO cases', () => {
  const S = loadSongStructureModule();

  const parts = [
    { id: 'p-b1', index: 0, label: 'B', tag: 'B1', startSec: 0, endSec: 16, bars: 8, segmentsPerBar: 4 },
    {
      id: 'p-b-override',
      index: 1,
      label: 'B',
      tag: 'B2',
      name: 'Manual Reprise',
      edited: true,
      startSec: 16,
      endSec: 32,
      bars: 8,
      segmentsPerBar: 4,
    },
  ];
  const unclearChroma = buildKeyChromaTimeline([
    { seconds: 16, chroma: makeChromaVectorForKey(9, true) },
    { seconds: 16, chroma: [120, 118, 120, 118, 120, 118, 120, 118, 120, 118, 120, 118] },
  ]);

  const rel = S.describePartReturn(parts, 'p-b-override', {
    keyChroma: unclearChroma,
    analysisLabel: 'C',
    relativeDistance: 0.78,
    customColor: true,
    tonalByPartId: {
      'p-b1': { ok: true, tuning: { id: '31-EDO', label: '31-EDO' }, root: { hz: 220, name: 'A3' } },
      'p-b-override': { ok: true, tuning: { id: '31-EDO', label: '31-EDO' }, root: { hz: 220, name: 'A3' } },
    },
  });

  assert.equal(rel.partId, 'p-b-override');
  assert.equal(rel.returnsFromId, 'p-b1');
  assert.equal(rel.relationKind, 'user-relabelled-return');
  assert.equal(rel.identitySource, 'user-override');
  assert.equal(rel.userOverride.labelOverridden, true);
  assert.equal(rel.userOverride.analysisLabel, 'C');
  assert.equal(rel.userOverride.customName, 'Manual Reprise');
  assert.equal(rel.userOverride.customColor, true);
  assert.equal(rel.analysisEvidence.withinSimilarityThreshold, false);
  assert.equal(rel.analysisEvidence.keyComparison.shifted, false);
  assert.equal(rel.analysisEvidence.tonalComparison.targetAgreement, null);
  assert.ok(rel.changes.includes('user-relabelled'));
  assert.ok(rel.ambiguities.includes('unclear-key'));
  assert.ok(rel.ambiguities.includes('borderline-similarity'));
  assert.ok(rel.ambiguities.includes('non-12-edo-tonal-unmapped'));
  assert.ok(rel.unknowns.includes('performance-tuning-not-established-by-recording'));
});
