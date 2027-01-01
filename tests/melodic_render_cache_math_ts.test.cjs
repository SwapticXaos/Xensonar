'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/melodic/melodicRenderCacheMath.ts');
  const compiled = compileOne(tsPath);
  const box = {
    Math,
    Number,
    Object,
    Array,
    String,
    Boolean,
    Set,
    Map,
    Error,
    RegExp,
    JSON,
    Float32Array,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_melodicRenderCacheMath,
  };
}

test('melodicRenderCacheMath.ts is strict zero-any, zero-DOM, zero-WebAudio TS with full exports', () => {
  const { source, mod } = loadModule();
  const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(codeOnly, /\bany\b/, 'strict TS module must not use `any`');
  assert.doesNotMatch(codeOnly, /\b(document|window|AudioContext|OfflineAudioContext|AudioBuffer)\b/);
  for (const name of [
    'buildMelodicCacheDescriptor',
    'computeMelodicNoteSpan',
    'computeMelodicPartialSpan',
    'computeSpliceBounds',
    'spliceChannelWithCrossfade',
    'pruneMelodicCacheEntries',
    'evictMelodicStemCacheToBudget',
    'computeMelodicStemPeriodSec',
    'declickLoopEdgesChannel',
    'applyRaisedCosineLoopSeamChannel',
    'testLoopSeamClick',
    'repairLoopSeamRegion',
    'repairLoopSeamChannels',
    'foldLoopTailIntoStartChannel',
    'filterDrumEchoLaneGrid',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected function export ${name}`);
  }
});

test('buildMelodicCacheDescriptor ignores view-only state and reacts to musical/epoch changes', () => {
  const { mod } = loadModule();
  const baseReq = {
    composer: {
      zoom: 1,
      zoomY: 1,
      scrollX: 0,
      scrollY: 0,
      selectedTrackId: 't1',
      selectedNoteId: 'n1',
      timeGuideMarkers: [0, 4],
      segmentCount: 16,
      scale: 'edo12',
      notes: [
        { id: 'n1', trackId: 't1', step: 0, dur: 2 },
        { id: 'n2', trackId: 't2', step: 4, dur: 2 },
      ],
    },
    bpm: 120,
    bars: 2,
    trackIds: ['t2', 't1'],
  };
  const d1 = mod.buildMelodicCacheDescriptor(baseReq, { sampleRate: 44100, tailSec: 0.18 }, 3);
  const dViewChanged = mod.buildMelodicCacheDescriptor(
    {
      ...baseReq,
      composer: {
        ...baseReq.composer,
        zoom: 4,
        scrollX: 250,
        selectedNoteId: 'n2',
      },
      trackIds: ['t1', 't2'],
    },
    { sampleRate: 44100, tailSec: 0.18 },
    3
  );
  assert.equal(d1.key, dViewChanged.key, 'view-only fields and trackIds order must not bust cache');

  const dEpochChanged = mod.buildMelodicCacheDescriptor(baseReq, { sampleRate: 44100, tailSec: 0.18 }, 4);
  assert.notEqual(d1.key, dEpochChanged.key, 'sampleEpoch bump must invalidate cache');
  assert.notEqual(d1.meta, dEpochChanged.meta);
});

test('computeMelodicNoteSpan and computeMelodicPartialSpan dirty-region solver', () => {
  const { mod } = loadModule();
  const span = mod.computeMelodicNoteSpan(4, 2, 0.125);
  assert.equal(span.start, 0.5);
  // duration = 0.25, release = max(0.12, 0.2) + 0.12 = 0.32 -> end = 1.07
  assert.ok(Math.abs(span.end - 1.07) < 1e-9);

  const mkDesc = (notes, bpm = 120) =>
    mod.buildMelodicCacheDescriptor(
      { composer: { notes }, bpm, bars: 4, trackIds: ['t1'] },
      { sampleRate: 44100, tailSec: 0.18 },
      1
    );

  const prev = mkDesc([
    { id: 'a', trackId: 't1', start: 0, dur: 1 },
    { id: 'b', trackId: 't1', start: 1, dur: 1 },
    { id: 'c', trackId: 't1', start: 12, dur: 1 },
  ]);
  const next = mkDesc([
    { id: 'a', trackId: 't1', start: 0, dur: 1.2 }, // overlaps neighbor b via release tail
    { id: 'b', trackId: 't1', start: 1, dur: 1 },
    { id: 'c', trackId: 't1', start: 12, dur: 1 },
  ]);

  const getNoteSpan = (n) => mod.computeMelodicNoteSpan(n.start, n.dur, 0.25);
  const partial = mod.computeMelodicPartialSpan({
    previous: prev,
    next,
    trackIds: ['t1'],
    totalDurationSec: 8,
    priorSampleRate: 44100,
    disallowPartial: false,
    getNoteSpan,
  });
  assert.ok(partial, 'expected partial region');
  assert.equal(partial.startSec, 0);
  // Expanded to include overlapping neighbor b (start=0.25, dur=0.25, rel=0.32 -> end=0.82 + 0.04 = 0.86)
  assert.ok(partial.endSec > 0.8 && partial.endSec < 2.0);

  // Meta change (bpm changed) -> null (full re-render)
  assert.equal(
    mod.computeMelodicPartialSpan({
      previous: prev,
      next: mkDesc(next.notes, 130),
      trackIds: ['t1'],
      totalDurationSec: 8,
      priorSampleRate: 44100,
      disallowPartial: false,
      getNoteSpan,
    }),
    null
  );

  // disallowPartial -> null
  assert.equal(
    mod.computeMelodicPartialSpan({
      previous: prev,
      next,
      trackIds: ['t1'],
      totalDurationSec: 8,
      priorSampleRate: 44100,
      disallowPartial: true,
      getNoteSpan,
    }),
    null
  );

  // Region > 70% of totalDurationSec -> null
  assert.equal(
    mod.computeMelodicPartialSpan({
      previous: prev,
      next,
      trackIds: ['t1'],
      totalDurationSec: 1.0,
      priorSampleRate: 44100,
      disallowPartial: false,
      getNoteSpan,
    }),
    null
  );
});

test('spliceChannelWithCrossfade, cache pruning, stem eviction, and stem period', () => {
  const { mod } = loadModule();
  const bounds = mod.computeSpliceBounds(1000, 200, 1000, 0.3);
  assert.deepEqual({ ...bounds }, { begin: 300, end: 500, fade: 9 });

  const oldCh = new Float32Array(1000).fill(1);
  const patchCh = new Float32Array(200).fill(2);
  const spliced = mod.spliceChannelWithCrossfade(oldCh, patchCh, bounds.begin, bounds.end, bounds.fade);
  assert.equal(spliced[299], 1, 'sample before splice untouched');
  assert.equal(spliced[300], 1, 'first sample of splice starts at alpha=0');
  assert.ok(spliced[304] > 1 && spliced[304] < 2, 'fade-in blends old and patch');
  assert.equal(spliced[400], 2, 'center of splice is pure patch');
  assert.equal(spliced[499], 1, 'last sample of splice ends at alpha=0');
  assert.equal(spliced[500], 1, 'sample after splice untouched');

  const pruned = mod.pruneMelodicCacheEntries(
    [
      { optionsKey: 'k1', size: 40 },
      { optionsKey: 'k2', size: 40 },
      { optionsKey: 'k3', size: 40 },
    ],
    { optionsKey: 'k4', size: 40 },
    (e) => e.size,
    3,
    90
  );
  assert.deepEqual(
    [...pruned.map((e) => e.optionsKey)],
    ['k3', 'k4']
  );

  const stemMap = new Map([
    ['s1', 50],
    ['s2', 50],
    ['s3', 50],
  ]);
  const remBytes = mod.evictMelodicStemCacheToBudget(stemMap, 150, 100, (v) => v);
  assert.equal(remBytes, 100);
  assert.deepEqual([...stemMap.keys()], ['s2', 's3']);

  assert.equal(mod.computeMelodicStemPeriodSec('__drums__', 2, 4, 8), 2);
  assert.equal(mod.computeMelodicStemPeriodSec('mel1', 2, 4, 8), 4);
  assert.equal(mod.computeMelodicStemPeriodSec('mel1', 0, 0, 0), 0.05);
});

test('PCM loop seam detection & repair (declick, raised-cosine, continuation, glide, tail fold)', () => {
  const { mod } = loadModule();
  const sr = 44100;

  // ML-CLICK-01 edge ramps
  const dc = new Float32Array(2000).fill(1);
  mod.declickLoopEdgesChannel(dc, sr);
  assert.equal(dc[0], 0);
  assert.equal(dc[dc.length - 1], 0);
  assert.equal(dc[1000], 1);

  // Clean integer-cycle sine wave has no loop seam click
  const N = 4410; // exact 44 cycles of 440 Hz at 44100 Hz
  const cleanSine = new Float32Array(N);
  for (let i = 0; i < N; i++) cleanSine[i] = 0.5 * Math.sin((2 * Math.PI * 44 * i) / N);
  const cleanTest = mod.testLoopSeamClick(cleanSine, 0, N, sr);
  assert.equal(cleanTest.click, false);
  const cleanRepair = mod.repairLoopSeamRegion(cleanSine, 0, N, sr);
  assert.equal(cleanRepair.repaired, false);

  // Discontinuous step wave with trailing audio -> 'continuation'
  const withTrail = new Float32Array(N + 2000);
  for (let i = 0; i < withTrail.length; i++) {
    withTrail[i] = i < 2205 ? 0.6 : -0.6;
  }
  const contRes = mod.repairLoopSeamRegion(withTrail, 0, N, sr);
  assert.equal(contRes.test.click, true);
  assert.equal(contRes.repaired, 'continuation');
  assert.equal(contRes.data.length, N);

  // Discontinuous wave at file end -> 'glide'
  const noTrail = withTrail.subarray(0, N);
  const glideRes = mod.repairLoopSeamRegion(noTrail, 0, N, sr);
  assert.equal(glideRes.test.click, true);
  assert.equal(glideRes.repaired, 'glide');
  assert.ok(Math.abs(glideRes.data[N - 1] - glideRes.data[0]) < 0.05, 'glide closes wrap gap');

  // Standalone raised-cosine seam repair
  const rc = mod.applyRaisedCosineLoopSeamChannel(noTrail, 0, N, sr);
  assert.equal(rc.changed, true);
  assert.ok(Math.abs(rc.data[N - 1] - rc.data[0]) < 0.05);

  // Multi-channel seam repair uses shared mono test
  const stereoRes = mod.repairLoopSeamChannels([noTrail, noTrail], noTrail, 0, N, sr);
  assert.equal(stereoRes.channels.length, 2);
  assert.equal(stereoRes.test.click, true);

  // ML-CLICK-02 tail folding
  const srcTail = new Float32Array([1, 2, 3, 4, 0.5, 0.25]);
  const folded = mod.foldLoopTailIntoStartChannel(srcTail, 4);
  assert.deepEqual([...folded], [1.5, 2.25, 3, 4]);
});

test('filterDrumEchoLaneGrid masks lanes cleanly and zeros hall sends', () => {
  const { mod } = loadModule();
  const grid = {
    useCustom: false,
    laneSteps: {
      kick: [1, 0, 1, 0],
      snare: [0, 1, 0, 1],
      hat: [1, 1, 1, 1],
    },
    stepPrograms: {
      kick: [{ hall: 0.5, vel: 1 }, null],
      snare: { 0: { hall: 0.8, vel: 0.9 }, 3: { hall: 1, vel: 0.4 } },
    },
  };
  const bits = { kick: 1, snare: 2, hat: 4 };
  const filtered = mod.filterDrumEchoLaneGrid(grid, 2, (l) => bits[l] || 0);
  assert.ok(filtered);
  assert.equal(filtered.useCustom, true);
  assert.deepEqual([...filtered.laneSteps.kick], [0, 0, 0, 0]);
  assert.deepEqual([...filtered.laneSteps.snare], [0, 1, 0, 1]);
  assert.deepEqual([...filtered.laneSteps.hat], [0, 0, 0, 0]);
  assert.equal(filtered.stepPrograms.kick[0].hall, 0);
  assert.equal(filtered.stepPrograms.snare[0].hall, 0);
  assert.equal(filtered.stepPrograms.snare[3].hall, 0);
  // Original grid must remain untouched
  assert.equal(grid.useCustom, false);
  assert.equal(grid.stepPrograms.snare[0].hall, 0.8);
  assert.equal(mod.filterDrumEchoLaneGrid({}, 1, () => 1), null);
});
