'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/forge/songPartsAndColorMath.ts');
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
    RegExp,
    parseInt,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_songPartsAndColorMath,
  };
}

test('songPartsAndColorMath.ts is strict zero-any, zero-DOM, zero-WebAudio TS with full exports', () => {
  const { source, mod } = loadModule();
  const codeOnly = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(codeOnly, /\bany\b/, 'strict TS module must not use `any`');
  assert.doesNotMatch(codeOnly, /\b(document|window|AudioContext|OfflineAudioContext|AudioBuffer)\b/);

  for (const name of [
    'buildSongPartsExportPayload',
    'resolveSongPartTitleForRange',
    'buildMultitrackRoundTripPlan',
    'parseBarsFractionOrNumber',
    'computeTonalSliceBounds',
    'formatTonalAnalysisSummary',
    'clampUnit',
    'hsvToHexColor',
    'hexColorToHsv',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected function export ${name}`);
  }
});

test('song parts export payload and range title resolution enforce guards and formatting', () => {
  const { mod } = loadModule();
  const helpers = {
    markedTag: (p) => p.tag || p.label,
    displayName: (p) => `${p.name} (disp)`,
    plainName: (p) => p.name || p.label,
    sectionName: (p, q) => `${p.name || p.label} / ${q.tag || 'sub'}`,
    colorOf: (l) => (l === 'A' ? '#112233' : '#445566'),
    shade: (c, k) => `${c}-${k}`,
    unitForRange: (parts, s, e) => {
      for (const part of parts) {
        if (s >= part.startSec && e <= part.endSec) {
          const sub = (part.subParts || []).find((q) => s >= q.startSec && e <= q.endSec) || null;
          return { part, sub };
        }
      }
      return null;
    },
  };

  const singleUnsplit = [{ startSec: 0, endSec: 8, label: 'A' }];
  assert.equal(mod.buildSongPartsExportPayload(singleUnsplit, 8, 8, helpers), null);
  assert.equal(mod.resolveSongPartTitleForRange(singleUnsplit, 0, 4, helpers), null);

  const twoParts = [
    {
      startSec: 0,
      endSec: 4.12345,
      label: 'A',
      tag: 'A1_LONGTAG',
      name: 'Verse',
      occColor: '#abcdef',
      subParts: [
        { startSec: 0, endSec: 2, tag: 'A1a' },
        { startSec: 2, endSec: 4.12345, tag: 'A1b', shade: '#998877' },
      ],
    },
    { startSec: 4.12345, endSec: 8, label: 'B', color: '#ff0088' },
  ];

  // Duration mismatch > 0.05 s returns null
  assert.equal(mod.buildSongPartsExportPayload(twoParts, 8, 8.2, helpers), null);

  const payload = mod.buildSongPartsExportPayload(twoParts, 8.0004, 8, helpers);
  assert.ok(payload);
  assert.equal(payload.v, 1);
  assert.equal(payload.durationSec, 8);
  assert.equal(payload.parts.length, 2);
  assert.equal(payload.parts[0].e, 4.123);
  assert.equal(payload.parts[0].l, 'A1_LON');
  assert.equal(payload.parts[0].n, 'Verse (disp)');
  assert.equal(payload.parts[0].o, '#abcdef');
  assert.equal(payload.parts[0].subs.length, 2);
  assert.equal(payload.parts[0].subs[0].c, '#112233-0');
  assert.equal(payload.parts[0].subs[1].c, '#998877');
  assert.equal(payload.parts[1].c, '#ff0088');
  assert.equal(payload.parts[1].n, undefined);

  // Single part with >1 subParts IS exported
  const singleSplit = [twoParts[0]];
  assert.ok(mod.buildSongPartsExportPayload(singleSplit, 4.123, 4.123, helpers));

  // Title resolution: sub-part hit vs whole-part hit vs miss
  const subTitle = mod.resolveSongPartTitleForRange(twoParts, 2, 2, helpers);
  assert.deepEqual(
    { ...subTitle },
    { tag: 'A1b', main: '#112233', sub: '#998877', name: 'Verse / A1b' }
  );
  const wholeTitle = mod.resolveSongPartTitleForRange(twoParts, 5, 2, helpers);
  assert.deepEqual(
    { ...wholeTitle },
    { tag: 'B', main: '#ff0088', sub: '#ff0088', name: 'B' }
  );
  assert.equal(mod.resolveSongPartTitleForRange(twoParts, 9, 1, helpers), null);
});

test('multitrack round-trip hydration builds grids, variant links, and kind patches', () => {
  const { mod } = loadModule();
  const defColor = (k) => (k === 'A' ? '#111111' : '#222222');

  assert.equal(mod.buildMultitrackRoundTripPlan(null, 8, defColor), null);
  assert.equal(
    mod.buildMultitrackRoundTripPlan({ bpm: 120, durationSec: 8, parts: [] }, 8.2, defColor),
    null
  );

  const plan = mod.buildMultitrackRoundTripPlan(
    {
      bpm: 120,
      beatsPerBar: 4,
      startBeat: 1,
      durationSec: 4,
      parts: [
        { s: 0, e: 2, l: 'A1', n: 'Chorus 1', c: '#ff0000', subs: [{ s: 0 }, { s: 1 }] },
        { s: 2, e: 3, l: 'A2′', n: 'Chorus 2′', c: '#ff0000' },
        { s: 3, e: 4, l: 'A3′?', n: 'Chorus 3′', c: '#ff0000' },
      ],
    },
    4,
    defColor
  );
  assert.ok(plan);
  assert.equal(plan.bpm, 120);
  assert.equal(plan.segmentsPerBar, 4);
  assert.equal(plan.grid.barSec, 2);
  // startBeat=1 -> first bar line at (4-1)*0.5 = 1.5s, next at 3.5s
  assert.deepEqual([...plan.grid.bars], [1.5, 3.5]);
  assert.deepEqual([...plan.rawParts[0].cuts], [1]);
  assert.equal(plan.rawParts[0].relation, undefined);
  assert.equal(plan.rawParts[1].relation.to, 0);
  assert.equal(plan.rawParts[1].relation.confidence, 'likely');
  assert.equal(plan.rawParts[2].relation.to, 0);
  assert.equal(plan.rawParts[2].relation.confidence, 'open');
  // Repetition suffix stripped from "Chorus 1" -> "Chorus", custom color preserved
  assert.equal(plan.kindPatches.length, 1);
  assert.deepEqual({ ...plan.kindPatches[0] }, { kind: 'A', name: 'Chorus', color: '#ff0000' });
});

test('bars parsing, tonal slice bounds, tonal summary text, and HSV/Hex color conversion', () => {
  const { mod } = loadModule();
  assert.equal(mod.parseBarsFractionOrNumber('7'), 7);
  assert.equal(mod.parseBarsFractionOrNumber('1.5'), 1.5);
  assert.equal(mod.parseBarsFractionOrNumber('1,5'), 1.5);
  assert.equal(mod.parseBarsFractionOrNumber('3 / 2'), 1.5);
  assert.ok(Number.isNaN(mod.parseBarsFractionOrNumber('0')));
  assert.ok(Number.isNaN(mod.parseBarsFractionOrNumber('-2')));
  assert.ok(Number.isNaN(mod.parseBarsFractionOrNumber('abc')));

  const centered = mod.computeTonalSliceBounds(10, 210, 120, 4);
  assert.deepEqual({ ...centered }, { fromSec: 50, toSec: 170, tooShort: false });
  const shortPart = mod.computeTonalSliceBounds(2, 5.5, 120, 4);
  assert.deepEqual({ ...shortPart }, { fromSec: 2, toSec: 5.5, tooShort: true });

  assert.equal(mod.formatTonalAnalysisSummary(null), '');
  assert.equal(mod.formatTonalAnalysisSummary({ ok: false, note: 'shorter than 4 s' }), 'pitch lines: shorter than 4 s');
  assert.equal(
    mod.formatTonalAnalysisSummary({
      ok: true,
      root: { hz: 82.412, name: 'E2', approx: true, confidence: 0.74 },
      scale: { name: 'Dorian', confidence: 0.88 },
      tuning: { label: '12-TET' },
    }),
    'pitch lines: 82.41 Hz ≈ E2 · Dorian · 12-TET (88 %)'
  );
  assert.equal(
    mod.formatTonalAnalysisSummary({
      ok: true,
      root: { hz: 220.04, name: 'A3', approx: false, confidence: 0.91 },
      scale: null,
      tuning: { label: 'JI-5' },
    }),
    'pitch lines: 220.0 Hz = A3 · no single scale · JI-5 (91 %)'
  );

  assert.equal(mod.clampUnit(-0.5), 0);
  assert.equal(mod.clampUnit(0.4), 0.4);
  assert.equal(mod.clampUnit(2.5), 1);

  // All 6 HSV sectors + negative hue wraparound + round-trip fidelity
  const samples = [
    { h: 0, s: 1, v: 1, hex: '#ff0000' },
    { h: 60, s: 1, v: 1, hex: '#ffff00' },
    { h: 120, s: 1, v: 1, hex: '#00ff00' },
    { h: 180, s: 1, v: 1, hex: '#00ffff' },
    { h: 240, s: 1, v: 1, hex: '#0000ff' },
    { h: 300, s: 1, v: 1, hex: '#ff00ff' },
    { h: -60, s: 1, v: 1, hex: '#ff00ff' },
  ];
  for (const s of samples) {
    assert.equal(mod.hsvToHexColor(s), s.hex);
  }
  const rt = mod.hexColorToHsv('#3b82f6');
  assert.equal(mod.hsvToHexColor(rt), '#3b82f6');

  // Invalid hex fallback
  assert.deepEqual({ ...mod.hexColorToHsv('not-a-hex') }, { h: 198, s: 0.8, v: 0.9 });
});
