'use strict';

/**
 * Readability Pilot #1 — Song Structure (`src/ts/wave/partReturn.ts`)
 *
 * Worked example answering:
 *   "What makes B' a return of B, and what changed?"
 *
 * Principles verified here:
 *  1. Follows real part references by stable ID (never guesswork by prose).
 *  2. Separates analysis evidence (family letter, relative energy distance,
 *     chroma key comparison, meter/bar counts) from user choices/overrides
 *     (manual relabelling, custom kind names, custom colors, manual cuts).
 *  3. Explicitly surfaces ambiguities (unclear chroma key, borderline
 *     similarity, non-12-EDO tonal unmapped) and preserves unknowns (a
 *     recording alone does not establish a performance tuning; unanalyzed
 *     pitch lines stay unknown).
 *  4. Stays independent from TS-MOD-45 (microtonalGridResolver.ts) because
 *     no verified runtime link exists between recorded song structure and
 *     keyboard tuning resolution.
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools', 'ts_module.cjs'));

function loadSongStructure() {
  const srcPath = path.join(ROOT, 'src/ts/wave/songStructure.ts');
  const rawSource = fs.readFileSync(path.join(ROOT, 'src/ts/wave/partReturn.ts'), 'utf8');
  const code = compileOne(srcPath);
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
  return { api: ctx.__XenTs_songStructure, rawSource };
}

function chromaFor(pc, minor) {
  const weights = minor
    ? [255, 75, 120, 215, 80, 130, 70, 200, 150, 70, 115, 90]
    : [255, 65, 125, 70, 175, 155, 75, 210, 75, 135, 70, 105];
  const out = new Array(12).fill(0);
  for (let i = 0; i < 12; i++) out[(pc + i) % 12] = weights[i];
  return out;
}

function timeline(blocks) {
  const v = [];
  for (const b of blocks) {
    for (let s = 0; s < b.sec; s++) {
      for (let q = 0; q < 12; q++) v.push(b.chroma[q]);
    }
  }
  return { hopSec: 1, v };
}

test('Readability Pilot #1: What makes B-prime a return of B, and what changed?', () => {
  const { api: S } = loadSongStructure();

  // Song layout:
  //  - A1        (0..16s, 8 bars, 4/4, C major)
  //  - B1        (16..32s, 8 bars, 4/4, A minor, 2 subsections)
  //  - A2        (32..48s, 8 bars, 4/4, C major)
  //  - B' (B2)   (48..68s, 10 bars, 4/4, B minor -> +2 bars, transposed +2 semitones, 3 subsections)
  const parts = [
    {
      id: 'part-a-1',
      index: 0,
      label: 'A',
      tag: 'A1',
      startSec: 0,
      endSec: 16,
      bars: 8,
      segmentsPerBar: 4,
      bpm: 120,
    },
    {
      id: 'part-b-1',
      index: 1,
      label: 'B',
      tag: 'B1',
      startSec: 16,
      endSec: 32,
      bars: 8,
      segmentsPerBar: 4,
      bpm: 120,
      subParts: [
        { startSec: 16, endSec: 24, bars: 4, segmentsPerBar: 4 },
        { startSec: 24, endSec: 32, bars: 4, segmentsPerBar: 4 },
      ],
    },
    {
      id: 'part-a-2',
      index: 2,
      label: 'A',
      tag: 'A2',
      startSec: 32,
      endSec: 48,
      bars: 8,
      segmentsPerBar: 4,
      bpm: 120,
    },
    {
      id: 'part-b-prime',
      index: 3,
      label: 'B',
      tag: 'B2',
      startSec: 48,
      endSec: 68,
      bars: 10,
      segmentsPerBar: 4,
      bpm: 120,
      subParts: [
        { startSec: 48, endSec: 56, bars: 4, segmentsPerBar: 4 },
        { startSec: 56, endSec: 64, bars: 4, segmentsPerBar: 4 },
        { startSec: 64, endSec: 68, bars: 2, segmentsPerBar: 4 },
      ],
    },
  ];

  const keyChroma = timeline([
    { sec: 16, chroma: chromaFor(0, false) },  // A1: C major
    { sec: 16, chroma: chromaFor(9, true) },   // B1: A minor
    { sec: 16, chroma: chromaFor(0, false) },  // A2: C major
    { sec: 20, chroma: chromaFor(11, true) },  // B': B minor (keyDistance = 2 from A minor)
  ]);

  // Follow B' by its stable ID
  const relation = S.describePartReturn(parts, 'part-b-prime', {
    keyChroma,
    relativeDistance: 0.38,
  });

  assert.ok(relation);
  // 1. Reference followed by stable ID
  assert.equal(relation.partId, 'part-b-prime');
  assert.equal(relation.returnsFromId, 'part-b-1');
  assert.equal(relation.returnsFromTag, 'B1');
  assert.equal(relation.occurrence, 2);
  assert.equal(relation.isReturn, true);
  assert.equal(relation.isExactDuplicate, false);

  // 2. Why it is a return of B (analysis evidence, NOT user override)
  assert.equal(relation.relationKind, 'returning-variant');
  assert.equal(relation.identitySource, 'analysis');
  assert.equal(relation.userOverride.edited, false);
  assert.equal(relation.userOverride.labelOverridden, false);
  assert.equal(relation.analysisEvidence.sameFamilyLetter, true);
  assert.equal(relation.analysisEvidence.relativeDistance, 0.38);
  assert.equal(relation.analysisEvidence.withinSimilarityThreshold, true);

  // 3. What changed in B' relative to B
  assert.deepStrictEqual(Array.from(relation.changes), ['key-shift', 'bar-count', 'subdivisions']);
  assert.equal(relation.analysisEvidence.keyComparison.referenceKey.name, 'A minor');
  assert.equal(relation.analysisEvidence.keyComparison.targetKey.name, 'B minor');
  assert.equal(relation.analysisEvidence.keyComparison.distance, 2);
  assert.equal(relation.analysisEvidence.keyComparison.shifted, true);
  assert.equal(relation.analysisEvidence.meterComparison.referenceBars, 8);
  assert.equal(relation.analysisEvidence.meterComparison.targetBars, 10);
  assert.equal(relation.analysisEvidence.meterComparison.barDelta, 2);

  // 4. What remains unknown (recording alone does not establish performance tuning; pitch lines unanalyzed)
  assert.ok(relation.ambiguities.includes('missing-tonal'));
  assert.ok(relation.unknowns.includes('performance-tuning-not-established-by-recording'));
  assert.ok(relation.unknowns.includes('pitch-line-tonal-not-analyzed'));
  assert.ok(relation.unknowns.includes('authorial-intent-not-observable'));
});

test('Readability Pilot #1: separates exact duplicate, user relabelling, and ambiguous borderlines', () => {
  const { api: S, rawSource } = loadSongStructure();

  const parts = [
    { id: 'b-orig', index: 0, label: 'B', tag: 'B1', startSec: 0, endSec: 16, bars: 8, segmentsPerBar: 4, dupGroup: 1 },
    { id: 'b-dup', index: 1, label: 'B', tag: 'B2', startSec: 16, endSec: 32, bars: 8, segmentsPerBar: 4, dupGroup: 1 },
    { id: 'c-as-b', index: 2, label: 'B', tag: 'B3', name: 'Chorus Reprise', edited: true, startSec: 32, endSec: 44, bars: 6, segmentsPerBar: 4 },
    { id: 'b-ambig', index: 3, label: 'B', tag: 'B4', startSec: 44, endSec: 60, bars: 8, segmentsPerBar: 3, ownMeter: true },
  ];

  const keyChroma = timeline([
    { sec: 16, chroma: chromaFor(9, true) },
    { sec: 16, chroma: chromaFor(9, true) },
    { sec: 12, chroma: chromaFor(9, true) },
    { sec: 16, chroma: [120, 118, 120, 118, 120, 118, 120, 118, 120, 118, 120, 118] }, // unclear chroma
  ]);

  // Exact duplicate (B*)
  const dup = S.describePartReturn(parts, 'b-dup', { keyChroma, relativeDistance: 0.0 });
  assert.equal(dup.relationKind, 'exact-duplicate');
  assert.equal(dup.isExactDuplicate, true);
  assert.equal(dup.returnsFromId, 'b-orig');
  assert.deepStrictEqual(Array.from(dup.changes), ['exact-duplicate']);

  // User override (analysis had called it 'C', user chose 'B')
  const userChoice = S.describePartReturn(parts, 'c-as-b', {
    keyChroma,
    analysisLabel: 'C',
    relativeDistance: 0.91,
  });
  assert.equal(userChoice.relationKind, 'user-relabelled-return');
  assert.equal(userChoice.identitySource, 'user-override');
  assert.equal(userChoice.userOverride.labelOverridden, true);
  assert.equal(userChoice.userOverride.analysisLabel, 'C');
  assert.equal(userChoice.userOverride.customName, 'Chorus Reprise');
  assert.equal(userChoice.analysisEvidence.withinSimilarityThreshold, false);
  assert.ok(userChoice.changes.includes('user-relabelled'));
  assert.ok(userChoice.changes.includes('bar-count'));

  // Ambiguous variant with own meter (3/4), borderline similarity, and unclear chroma key
  const ambig = S.describePartReturn(parts, 'b-ambig', {
    keyChroma,
    relativeDistance: 0.64,
    tonalByPartId: {
      'b-orig': { ok: true, tuning: { id: '19-EDO', label: '19-EDO' }, root: { hz: 220, name: 'A3' } },
      'b-ambig': { ok: true, tuning: { id: '19-EDO', label: '19-EDO' }, root: { hz: 220, name: 'A3' } },
    },
  });
  assert.equal(ambig.relationKind, 'returning-variant');
  assert.ok(ambig.changes.includes('meter'));
  assert.ok(ambig.changes.includes('own-meter'));
  assert.equal(ambig.analysisEvidence.keyComparison.shifted, false);
  assert.ok(ambig.ambiguities.includes('borderline-similarity'));
  assert.ok(ambig.ambiguities.includes('unclear-key'));
  assert.ok(ambig.ambiguities.includes('non-12-edo-tonal-unmapped'));
  assert.equal(ambig.analysisEvidence.tonalComparison.targetAgreement, null);

  // Domain independence: partReturn.ts must not couple to TS-MOD-45 microtonalGridResolver
  assert.equal(rawSource.includes('microtonalGridResolver'), false);
});

test('a return follows the link of the analysis, also when the reference stands later in the song', () => {
  const { api: S } = loadSongStructure();
  const part = (id, label, startSec, bars, more = {}) => ({ id, label, startSec, endSec: startSec + 2 * bars, bars, segmentsPerBar: 4, ...more });
  const link = (more) => ({ relation: { to: 0, kind: 'variant', transpose: 0, changed: [], confidence: 'likely', ...more } });
  // A′ was moved to the front: its reference A (id 0) now follows it, a third A lies in between
  const parts = [part(4, 'A', 0, 10, link({ transpose: 2 })), part(2, 'A', 20, 8), part(0, 'A', 36, 8, { tag: 'A3' })];
  const moved = S.describePartReturn(parts, 0);
  assert.equal(moved.returnsFromIndex, 2);
  assert.equal(moved.relationKind, 'returning-variant');
  assert.deepStrictEqual(Array.from(moved.changes), ['transposed', 'bar-count']);
  assert.equal(S.returnDifferences(moved), '2 bars longer than A3');
  assert.equal(S.returnDifferences(moved, 'Verse 3'), '2 bars longer than Verse 3');

  // the reading of the analysis decides, even when length and key are equal; an indirect grouping is said openly
  const open = S.describePartReturn([part(0, 'B', 0, 8), part(1, 'B', 16, 8, link({ confidence: 'open' }))], 1);
  assert.equal(open.relationKind, 'returning-variant');
  assert.ok(open.ambiguities.includes('indirect-grouping'));
  assert.equal(S.returnDifferences(open), '');

  const odd = S.describePartReturn([part(0, 'B', 0, 8), part(1, 'B', 16, 9, { segmentsPerBar: 7 })], 1);
  assert.equal(S.returnDifferences(odd), '7 instead of 4 counts per bar', 'bars of different size are not counted against each other');
  assert.equal(S.describePartReturn(parts, 2).returnsFromIndex, 0, 'without a link: the earliest statement of the letter');
});

test('an open key says nothing about the pitch-line root', () => {
  const { api: S } = loadSongStructure();
  const root = (name) => ({ ok: true, tuning: { id: '12-EDO', label: '12-EDO' }, root: { hz: 1, name } });
  assert.equal(S.tonalAgreement({ pc: 0, minor: null, centerKnown: true }, root('C4')), 'same root');
  assert.equal(S.tonalAgreement({ pc: 0, minor: null, centerKnown: true }, root('E4')), null);
  assert.equal(S.tonalAgreement({ pc: 0, minor: false, centerKnown: false }, root('C4')), null);
});
