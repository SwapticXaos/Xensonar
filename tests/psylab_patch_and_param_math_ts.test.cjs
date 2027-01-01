'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/psylab/psylabPatchAndParamMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/post-oct/034-xen-room-psylab.js');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'psylabPatchAndParamMath.ts' });
  return sandbox.__XenTs_psylabPatchAndParamMath;
}

const M = loadModule();

const SAMPLE_PARAMS = [
  [0, 'ratioB', 'B ratio', 0.125, 16, 2, 'exp', '×', 'hydra'],
  [1, 'fmAB', 'B → A', 0, 8, 1.2, 'lin', '', 'hydra'],
  [2, 'shiftHz', 'Shift', -400, 400, 0, 'cube', 'Hz', 'spiral'],
  [37, 'macro', 'Pad Y', 0, 1, 0, 'lin', '', 'hidden'],
];

test('psylabPatchAndParamMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(/\b(window|document|HTMLElement|AudioContext|AudioWorkletNode|localStorage)\b/.test(stripped), false, 'module must be pure');
});

test('buildPsyParamRanges, psyParamToUnit, psyParamFromUnit: invertible across lin, exp, and cube curves', () => {
  const ranges = M.buildPsyParamRanges(SAMPLE_PARAMS, 56);
  assert.equal(ranges.lo[0], 0.125);
  assert.equal(ranges.hi[0], 16);
  assert.equal(ranges.def[0], 2);

  for (const param of SAMPLE_PARAMS) {
    for (const t of [0, 0.2, 0.5, 0.85, 1]) {
      const val = M.psyParamFromUnit(param, t);
      assert.ok(val >= param[3] - 1e-9 && val <= param[4] + 1e-9);
      const back = M.psyParamToUnit(param, val);
      assert.ok(Math.abs(back - t) < 1e-6, `curve ${param[6]} must be invertible at t=${t}`);
    }
  }
});

test('formatPsyParamValue: formats magnitudes with unit suffix', () => {
  assert.equal(M.formatPsyParamValue(SAMPLE_PARAMS[2], 1250), '1250 Hz');
  assert.equal(M.formatPsyParamValue(SAMPLE_PARAMS[2], 125.44), '125.4 Hz');
  assert.equal(M.formatPsyParamValue(SAMPLE_PARAMS[2], 12.345), '12.35 Hz');
  assert.equal(M.formatPsyParamValue(SAMPLE_PARAMS[1], 1.2), '1.200');
});

test('sanitizePsyParams: clamps values and always zeroes live macro index 37', () => {
  const ranges = M.buildPsyParamRanges(SAMPLE_PARAMS, 56);
  const input = new Array(56).fill(0);
  input[0] = 999;
  input[1] = -5;
  input[2] = Number.NaN;
  input[37] = 0.9;
  const clean = M.sanitizePsyParams(SAMPLE_PARAMS, ranges.def, input);
  assert.equal(clean[0], 16);
  assert.equal(clean[1], 0);
  assert.equal(clean[2], 0);
  assert.equal(clean[37], 0, 'macro param 37 must always reset to 0');
});

test('pickPsyGridResonators: spreads up to 8 notes with octave transposition and falls back to [220]', () => {
  assert.deepEqual([...M.pickPsyGridResonators([], 0)], [220]);
  const notes = Array.from({ length: 16 }, (_, i) => 100 + i * 10);
  const res = [...M.pickPsyGridResonators(notes, 1)];
  assert.equal(res.length, 8);
  assert.equal(res[0], 250 * 2);
  assert.equal(res[1], 230 * 2);
});

test('buildPsyFactoryPatches, sanitizePsyPatch, sanitizePsyCollapsedGroups, sanitizePsyMetronome, parsePsyStoreRecord', () => {
  const ranges = M.buildPsyParamRanges(SAMPLE_PARAMS, 56);
  const byKey = Object.fromEntries(SAMPLE_PARAMS.map((p) => [p[1], p]));
  const factory = M.buildPsyFactoryPatches(byKey, ranges.def);
  assert.equal(factory.length, 14);
  assert.equal(factory[0].id, 'factory:Liquid Bell');
  assert.equal(factory[0].params[0], 3.5);

  const legacy = {
    ...M.sanitizePsyPatch(
      SAMPLE_PARAMS,
      ranges.def,
      { id: 'user:1', name: 'Old', scale: '1/1 3/2', root: 196, params: ranges.def },
      () => 'uid-1',
    ),
  };
  assert.equal(legacy.scale, '1/1 3/2');
  assert.equal(legacy.root, 196);

  const badRoot = {
    ...M.sanitizePsyPatch(SAMPLE_PARAMS, ranges.def, { root: -5 }, () => 'uid-2', 'Fallback'),
  };
  assert.equal(badRoot.id, 'user:uid-2');
  assert.equal(badRoot.name, 'Fallback');
  assert.equal(badRoot.root, undefined);

  const groups = new Set(['hydra', 'spiral']);
  const collapsed = { ...M.sanitizePsyCollapsedGroups(groups, { hydra: true, spiral: false, bogus: true }) };
  assert.deepEqual(collapsed, { hydra: true });

  const metro = { ...M.sanitizePsyMetronome({ bpm: 999, beats: -2, vol: 0 }) };
  assert.deepEqual(metro, { bpm: 400, beats: 0.5, vol: 0 });

  assert.equal(M.parsePsyStoreRecord({ format: 'wrong' }, 'xensonar.psylab', SAMPLE_PARAMS, ranges.def, groups, () => 'u'), null);
  const parsed = M.parsePsyStoreRecord(
    { format: 'xensonar.psylab', working: { name: 'W' }, user: [{ name: 'U1' }], orient: 'piano', oct: 9, metro: { bpm: 132, beats: 7, vol: 0.4 }, collapsed: { spiral: true } },
    'xensonar.psylab',
    SAMPLE_PARAMS,
    ranges.def,
    groups,
    () => 'gen',
  );
  assert.ok(parsed !== null);
  assert.equal(parsed.orient, 'piano');
  assert.equal(parsed.oct, 4);
  assert.equal(parsed.user.length, 1);
  assert.equal(parsed.metro.bpm, 132);
  assert.deepEqual({ ...parsed.collapsed }, { spiral: true });
});

test('isPsyMetronomeAccent: marks bar lines accurately for integer and fractional meters', () => {
  const fourFour = [0, 1, 2, 3, 4, 5].map((k) => M.isPsyMetronomeAccent(k, 4));
  assert.deepEqual(fourFour, [true, false, false, false, true, false]);

  const threeHalf = Array.from({ length: 15 }, (_, k) => (M.isPsyMetronomeAccent(k, 3.5) ? k : -1)).filter((i) => i >= 0);
  assert.deepEqual(threeHalf, [0, 4, 7, 11, 14]);
});

test('consumer 034-xen-room-psylab.js uses bare __XenTs_psylabPatchAndParamMath', () => {
  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.ok(src.includes('PM=__XenTs_psylabPatchAndParamMath'));
  assert.ok(src.includes('PM.buildPsyFactoryPatches'));
  assert.ok(src.includes('PM.isPsyMetronomeAccent'));
  assert.equal(src.includes('globalThis.__XenTs_psylabPatchAndParamMath'), false);
});
