'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/forge/materialIntakeRepairMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/rooms/02c_lab_raw_audio_and_intake.js');
const MANIFEST_PATH = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Float32Array,
    Error
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'materialIntakeRepairMath.ts' });
  return sandbox.__XenTs_materialIntakeRepairMath;
}

const M = loadModule();
const plain = (v) => JSON.parse(JSON.stringify(v));

test('materialIntakeRepairMath: zero-any, zero-DOM, zero-WebAudio hygiene & wiring', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|AudioContext|CanvasRenderingContext2D|localStorage)\b/.test(stripped),
    false,
    'module must remain pure'
  );

  const consumer = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.match(consumer, /__XenTs_materialIntakeRepairMath/);
  assert.equal(/globalThis\.__XenTs_materialIntakeRepairMath/.test(consumer), false);

  const manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');
  assert.match(manifest, /"src\/ts\/forge\/materialIntakeRepairMath\.ts"/);
});

test('materialIntakeRepairMath: scalar clamps and candidate bar count generator', () => {
  assert.equal(M.clampUnit(-0.5), 0);
  assert.equal(M.clampUnit(0.42), 0.42);
  assert.equal(M.clampUnit(2.3), 1);

  assert.equal(M.clampIntakeBars(0), 1);
  assert.equal(M.clampIntakeBars(3.6), 4);
  assert.equal(M.clampIntakeBars(12), 8);

  assert.equal(M.isPositiveFinite(1.5), true);
  assert.equal(M.isPositiveFinite(0), false);
  assert.equal(M.isPositiveFinite(-1), false);
  assert.equal(M.isPositiveFinite(Number.NaN), false);
  assert.equal(M.isPositiveFinite(null), false);

  assert.equal(M.clampIntakeTempo(20), 50);
  assert.equal(M.clampIntakeTempo(128), 128);
  assert.equal(M.clampIntakeTempo(300), 220);

  assert.deepEqual(Array.from(M.buildCandidateBarCounts(4)), [4, 3, 5, 2, 8]);
  assert.deepEqual(Array.from(M.buildCandidateBarCounts(1)), [1, 2]);
  assert.deepEqual(Array.from(M.buildCandidateBarCounts(8)), [8, 7, 4]);
});

test('materialIntakeRepairMath: seam similarity, local RMS, and cut softness distinguish smooth vs stepped audio', () => {
  const sr = 4000;
  const total = sr * 2;
  const smooth = new Float32Array(total);
  for (let i = 0; i < total; i += 1) {
    smooth[i] = 0.25 * Math.sin((2 * Math.PI * 100 * i) / sr);
  }
  const seamSmooth = M.measureLoopSeamSimilarity(smooth, sr, 0, 1.0);
  assert.ok(seamSmooth > 0.9, `expected smooth periodic loop seam > 0.9, got ${seamSmooth}`);

  const stepped = new Float32Array(total);
  for (let i = 0; i < total / 2; i += 1) stepped[i] = 0.5;
  for (let i = total / 2; i < total; i += 1) stepped[i] = -0.5;
  const seamStepped = M.measureLoopSeamSimilarity(stepped, sr, 0, 2.0);
  assert.ok(seamStepped < 0.2, `expected opposite polarity seam < 0.2, got ${seamStepped}`);

  const rmsHalf = M.measureLocalRms(stepped, 200, 100);
  assert.ok(Math.abs(rmsHalf - 0.5) < 1e-6);
  assert.equal(M.measureLocalRms(stepped, 10, 0), 0);

  const silent = new Float32Array(sr);
  assert.equal(M.measureCutSoftness(silent, sr, 0.5), 1);

  const loudStep = new Float32Array(sr);
  for (let i = sr / 2; i < sr; i += 1) loudStep[i] = 0.9;
  const softStep = M.measureCutSoftness(loudStep, sr, 0.5);
  assert.ok(softStep < 0.2, `expected harsh step softness < 0.2, got ${softStep}`);
});

test('materialIntakeRepairMath: tempo search bounds, end-cut search, and tempo loop repair', () => {
  const bounds = plain(M.computeTempoSearchBounds(2.0, 2.0, 10.0, { startSec: 1.5, durationSec: 4.0 }));
  assert.ok(Math.abs(bounds.startSec - 0.8) < 1e-6);
  assert.ok(Math.abs(bounds.endSec - 6.2) < 1e-6);

  const sr = 1000;
  const origDur = 8.0;
  const samples = new Float32Array(sr * origDur);
  for (let i = 0; i < samples.length; i += 1) {
    samples[i] = 0.2 * Math.sin((2 * Math.PI * 5 * i) / sr);
  }
  const clampRange = (s, d) => ({
    startSec: Math.max(0, s),
    durationSec: Math.max(0.08, Math.min(origDur - Math.max(0, s), d))
  });
  const snapZero = (_buf, idx, _radius) => idx;

  const cut = plain(
    M.findBestLoopEndCut(samples, sr, origDur, 1.0, 2.03, 2.0, 0.5, clampRange, snapZero)
  );
  assert.equal(cut.candidate.startSec, 1.0);
  assert.ok(Math.abs(cut.candidate.durationSec - 2.0) < 0.08);
  assert.ok(cut.fitScore > 0.7);

  const repair = plain(
    M.computeTempoLoopRepair(
      samples,
      sr,
      origDur,
      1.0,
      2.02,
      { bpm: 120, confidence: 0.8 },
      { bars: 1, bpm: 120 },
      clampRange,
      snapZero
    )
  );
  assert.equal(repair.primary.bars, 1);
  assert.equal(repair.primary.bpm, 120);
  assert.equal(repair.candidates.length, 1);
  assert.ok(Math.abs(repair.primary.durationSec - 2.0) < 0.08);
});

test('materialIntakeRepairMath: selection snapshots, labels, and status messages', () => {
  assert.equal(M.stripFileExtensionLabel('ambient_take.wav'), 'ambient_take');
  assert.equal(M.stripFileExtensionLabel('   .mp3'), 'material');

  const init = plain(M.buildInitialIntakeSelection(12, 8, 4));
  assert.deepEqual(init, {
    detailViewport: { startSec: 0, durationSec: 8 },
    fineLoopRange: { startSec: 0, durationSec: 4 }
  });
  const shortInit = plain(M.buildInitialIntakeSelection(1.5, 8, 4));
  assert.deepEqual(shortInit, {
    detailViewport: { startSec: 0, durationSec: 1.5 },
    fineLoopRange: { startSec: 0, durationSec: 1.5 }
  });

  const cloned = plain(M.cloneIntakeSelection(init));
  assert.deepEqual(cloned, init);
  const snap = plain(M.buildBeforeRepairSnapshot(init, null));
  assert.deepEqual(snap, { selection: init, repairResult: null });

  assert.equal(M.rangeEndSec({ startSec: 1.25, durationSec: 2.5 }), 3.75);
  assert.equal(
    M.formatLoopCorrectedMessage(
      { primary: { startSec: 1.0, durationSec: 2.0, bars: 1, bpm: 120, confidence: 0.9, fitScore: 0.9 }, candidates: [] },
      { bars: 2, bpm: 128 }
    ),
    'Loop corrected: start remains at 1.00s, end was set to 3.00s. Working meter remains at 2 bars and 128 BPM.'
  );
  assert.equal(
    M.formatAlternativeAppliedMessage({ startSec: 0.5, durationSec: 1.75 }),
    'Alternative applied: start remains at 0.50s · end 2.25s. Working meter remains unchanged.'
  );
  assert.deepEqual(plain(M.buildSendTargetMessages('Live Room')), {
    success: 'The raw loop was set to Live Room.',
    failure: 'Sending the raw loop to Live Room failed.'
  });
});
