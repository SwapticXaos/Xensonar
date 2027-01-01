'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/live/quickAccessAndNudgeMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/mix/03b_one_shot_assignments_and_worker.js');
const INDEX_PATH = path.join(ROOT, 'src/ts/index.ts');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Error,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'quickAccessAndNudgeMath.ts' });
  return sandbox.__XenTs_quickAccessAndNudgeMath;
}

const M = loadModule();

test('quickAccessAndNudgeMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|CanvasRenderingContext2D|AudioContext|AudioBuffer|OfflineAudioContext)\b/.test(stripped),
    false,
    'module must be pure (no DOM/Canvas2D/WebAudio)'
  );
});

test('one-shot assignment, independent transfer planning, param/settings/color validation & bar clock', () => {
  assert.equal(M.oneShotSessionKey('abc'), 'session:abc');
  assert.equal(M.oneShotSessionKey(null), 'working');
  assert.equal(M.oneShotFillRole('drum'), 'drum');
  assert.equal(M.oneShotFillRole('material'), 'melodic');

  const melodicSlot = {
    ...M.createAssignedOneShotSlot([], { kind: 'material', id: 'm1', name: 'Lead' }, 'melodic', () => true),
  };
  assert.deepEqual(melodicSlot, {
    kind: 'material',
    id: 'm1',
    name: 'Lead',
    playbackRole: 'one-shot',
    volume: 1,
    pan: 0,
    pitch: 0,
  });
  assert.equal(M.createAssignedOneShotSlot([melodicSlot], { kind: 'material', id: 'm1', name: 'Lead' }, 'melodic', () => true), null);

  const drumSlot = {
    ...M.createAssignedOneShotSlot([], { kind: 'drum', id: 'd1', name: 'Kick' }, 'drum', () => true),
  };
  assert.equal('pitch' in drumSlot, false);

  const inst = {
    kind: 'instrumentSample',
    id: 'inst-1',
    name: 'Bell',
    playbackRole: 'one-shot',
    volume: 1,
    pan: 0,
    pitch: 0,
  };
  const plan1 = M.planIndependentTransferFill([], inst, 'sess-1', () => true);
  assert.equal(plan1.ok, true);
  assert.equal(plan1.copy, 1);
  assert.equal(plan1.item.id, 'inst-1');

  const plan2 = M.planIndependentTransferFill([inst], inst, 'sess-1', () => true);
  assert.equal(plan2.ok, true);
  assert.equal(plan2.copy, 2);
  assert.equal(plan2.item.id, 'inst-1~2');
  assert.equal(plan2.item.name, 'Bell · 2');

  const fullErr = M.planIndependentTransferFill(Array(12).fill(inst), inst, 'sess-1', () => true);
  assert.equal(fullErr.ok, false);

  assert.equal(M.validateOneShotParamPatch([drumSlot], 'drum', 0, 'pitch', 2), null);
  const pitched = M.validateOneShotParamPatch([melodicSlot], 'melodic', 0, 'pitch', 3.6);
  assert.equal(pitched.pitch, 4);
  assert.equal(M.validateOneShotParamPatch([melodicSlot], 'melodic', 0, 'volume', 3), null);

  const updated = M.validateOneShotSettingsPatch([inst], 'melodic', 0, 'instrumentSample', 'inst-1', {
    name: '  Chime  ',
    volume: 1.25,
    pan: -0.25,
    pitch: -5,
    samplePlaybackLengthSec: 1.5,
  });
  assert.ok(updated);
  assert.equal(updated.name, 'Chime');
  assert.equal(updated.samplePlaybackLengthSec, 1.5);
  assert.equal(
    M.validateOneShotSettingsPatch([inst], 'melodic', 0, 'instrumentSample', 'inst-1', {
      name: 'Bad\nName',
      volume: 1,
      pan: 0,
      pitch: 0,
      samplePlaybackLengthSec: null,
    }),
    null
  );

  const colored = M.validateOneShotColorPatch([melodicSlot], 'melodic', 0, 'border', '#AABBCC');
  assert.equal(colored.fillFrame, '#aabbcc');
  assert.equal(M.validateOneShotColorPatch([melodicSlot], 'melodic', 0, 'border', 'red'), null);
  const reset = M.buildResetOneShotColorSlot([colored], 'melodic', 0);
  assert.equal('fillFrame' in reset, false);

  assert.equal(M.computeOneShotBarSeconds(120, 4), 2);
  assert.throws(() => M.computeOneShotBarSeconds(0, 4), /Invalid Live Room musical clock/);
});

test('quick access selection, record bars, layout rows, session neighbors & collapse arrow', () => {
  const view = {
    ...M.resolveQuickSelectionView(
      { drumActive: false, xenQuickTileStateV1: { drum: { empty: true, busOn: true } } },
      'drum'
    ),
  };
  assert.deepEqual(view, { empty: true, busOn: true });

  const patch = M.buildQuickSelectionPatch({ drumActive: true }, 'drum', { empty: true, busOn: true });
  assert.equal(patch.drumActive, false);
  assert.deepEqual({ ...patch.xenQuickTileStateV1.drum }, { empty: true, busOn: true });

  assert.equal(M.areQuickEntriesEqual({ a: 1, b: 'x' }, { a: 1, b: 'x' }), true);
  assert.equal(M.areQuickEntriesEqual({ a: 1 }, { a: 2 }), false);

  assert.equal(M.formatLoopHotkeySuffix(0), ' (A)');
  assert.equal(M.formatLoopHotkeySuffix(8), ' (L)');
  assert.equal(M.formatLoopHotkeySuffix(9), '');

  assert.equal(M.extractTimedBarsFromRecord({ loopComposer: { bars: 8 } }), 8);
  assert.equal(M.extractTimedBarsFromRecord({ durationBars: 16 }), 16);
  assert.equal(M.extractTimedBarsFromRecord({ bars: 0 }), null);

  assert.equal(M.hasQuickBassGrid({ kind: 'grid', gridProfile: { bassEnabled: true, bassConfig: { bassUsesGrid: true } } }), true);
  assert.equal(M.hasQuickBassGrid({ kind: 'grid', gridProfile: { bassEnabled: true, bassConfig: { bassUsesGrid: false } } }), false);

  assert.equal(
    M.computeQuickGlobalRows(
      [{ items: Array(7).fill({ kind: 'drum' }) }],
      [{ kind: 'material' }]
    ),
    7
  );
  assert.equal(M.computeQuickRowsPx(5), 190);
  assert.equal(M.computeQuickRowsPx(3), 190);

  const meta = { saved: [{ id: 's1' }, { id: 's2' }, { id: 's3' }], activePalette: { id: 's1' } };
  assert.equal(M.findMetaSessionNeighbor(meta, -1).id, 's3');
  assert.equal(M.findMetaSessionNeighbor(meta, 1).id, 's2');
  assert.equal(M.findMetaSessionNeighbor({ saved: [{ id: 's1' }] }, 1), null);
  assert.equal(M.formatQuickCollapseArrow(true), '<');
  assert.equal(M.formatQuickCollapseArrow(false), '>');
});

test('nudge motion polynomial, coarse bar offset, arc geometry & level window bounds', () => {
  const motion = {
    active: true,
    feel: 'smooth',
    phase: 0,
    target: 0.25,
    rate: 1,
    audioTime: 10,
    curve: {
      elapsed: 0,
      duration: 1,
      beat: 0.5,
      end: 0.25,
      c0: 0,
      c1: 0,
      c2: 0,
      c3: 2.5,
      c4: -3.75,
      c5: 1.5,
    },
  };
  const mid = { ...M.sampleNudgeMotion(motion, 10.5) };
  assert.ok(Math.abs(mid.phase - 0.125) < 1e-6);
  assert.ok(mid.rate > 1);

  const done = { ...M.sampleNudgeMotion(motion, 12) };
  assert.equal(done.phase, 0.25);
  assert.equal(done.rate, 1);

  const hard = { ...motion, feel: 'hard' };
  assert.equal(M.sampleNudgeMotion(hard, 10.5), hard);

  assert.equal(M.computeNudgeCoarseOffset(2.1), 4);
  assert.equal(M.computeNudgeCoarseOffset(-1.5), -0);
  assert.equal(M.computeNudgeCoarseOffset(-6.1), -8);

  const arc = { ...M.computeNudgeArcGeometry({ active: true, feel: 'smooth', phase: 0, target: 0.125, rate: 1.5, audioTime: 0 }, 0.25) };
  assert.equal(arc.applied, 50);
  assert.equal(arc.target, 25);
  assert.equal(arc.intensity, 0.5);
  assert.ok(arc.path.startsWith('M 50 '));
  assert.ok(arc.path.endsWith(' 25 8.5'));

  const hardArc = { ...M.computeNudgeArcGeometry({ active: true, feel: 'hard', phase: 0, target: 0, rate: 1.5, audioTime: 0 }, 0.25) };
  assert.equal(hardArc.top, 5);

  const fullWindow = { ...M.computeLevelWindowBounds(0, 100, 50, 1, 50) };
  assert.deepEqual(fullWindow, { min: 0, max: 100 });
  const zoomed = { ...M.computeLevelWindowBounds(0, 100, 50, 0, 50) };
  assert.ok(zoomed.max - zoomed.min < 15);
  assert.ok(zoomed.min >= 0 && zoomed.max <= 100);
});

test('consumer 03b_one_shot_assignments_and_worker.js & src/ts/index.ts wire quickAccessAndNudgeMath cleanly', () => {
  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  const idx = fs.readFileSync(INDEX_PATH, 'utf8');
  assert.ok(src.includes('const QA = __XenTs_quickAccessAndNudgeMath;'));
  assert.ok(src.includes('sampleNudgeMotion: __xenNudgeSample'));
  assert.equal(src.includes('globalThis.__XenTs_quickAccessAndNudgeMath'), false);
  assert.ok(idx.includes("from './live/quickAccessAndNudgeMath'"));
});
