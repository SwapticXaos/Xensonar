'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/melodic/melodicTimelineAndPitchMath.ts');
const CONSUMER_PATH = path.join(ROOT, 'src/forge_and_melodic/03_timeline_and_transport_ui.js');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    Array,
    Object,
    RegExp,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'melodicTimelineAndPitchMath.ts' });
  return sandbox.__XenTs_melodicTimelineAndPitchMath;
}

const M = loadModule();

test('melodicTimelineAndPitchMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(/\b(window|document|HTMLElement|AudioContext|AudioBuffer)\b/.test(stripped), false, 'module must be pure');
});

test('joinNonEmptyLabels: trims and joins non-empty parts with middle dot', () => {
  assert.equal(M.joinNonEmptyLabels(['  Alpha ', '', null, undefined, 'Beta  ', '   ']), 'Alpha · Beta');
  assert.equal(M.joinNonEmptyLabels([null, '   ']), '');
});

test('computeComposerZoomAndScroll & clampDrumViewportRange: bounds zoom, scroll, and min span', () => {
  const view = { ...M.computeComposerZoomAndScroll(64, 16, 32) };
  assert.equal(view.zoom, 2);
  assert.equal(view.scrollX, 0.5);

  const clamped = { ...M.computeComposerZoomAndScroll(64, 999, 1) };
  assert.equal(clamped.zoom, 8);
  assert.equal(clamped.scrollX, 1);

  assert.equal(M.computeMinDrumViewportSpan(100), 0.1);
  assert.equal(M.computeMinDrumViewportSpan(1000), 0.035);
  assert.equal(M.computeMinDrumViewportSpan(4), 1);

  const defaultRange = { ...M.clampDrumViewportRange(null, 64) };
  assert.deepEqual(defaultRange, { startRatio: 0, endRatio: 1 });

  const narrow = { ...M.clampDrumViewportRange({ startRatio: 0.98, endRatio: 0.99 }, 100) };
  assert.ok(Math.abs(narrow.endRatio - 1) < 1e-9);
  assert.ok(Math.abs(narrow.startRatio - 0.9) < 1e-9);
});

test('composition units, repetition factor, bar/melody/drum/total durations', () => {
  assert.equal(M.computeCompositionTotalUnits({ stepsPerBar: 16, bars: 4 }), 64);
  assert.equal(M.computeUnitsPerBeat({ stepsPerBar: 16, beatsPerBar: 4 }), 4);
  assert.equal(M.computeRepetitionFactor('tritave'), 3);
  assert.equal(M.computeRepetitionFactor('octave'), 2);
  assert.equal(M.computeBarDurationSec(4, 120), 2);
  assert.equal(M.computeBarDurationSec(4, 10), 6); // bpm floor 40
  assert.equal(M.computeMelodyDurationSec(4, 4, 120), 8);

  const reqNoDrums = {
    composer: { bars: 2, beatsPerBar: 4 },
    bpm: 120,
    trackIds: ['t1'],
    bars: 2,
  };
  assert.equal(M.hasActiveDrums(reqNoDrums), false);
  assert.equal(M.computeDrumLoopDurationSec(reqNoDrums), 0);
  assert.equal(M.computeRenderTotalDurationSec(reqNoDrums), 4);

  const reqWithCustomDrums = {
    composer: { bars: 2, beatsPerBar: 4 },
    bpm: 120,
    trackIds: ['t1'],
    bars: 2,
    customDrumPattern: { useCustom: true, bars: 4 },
  };
  assert.equal(M.hasActiveDrums(reqWithCustomDrums), true);
  assert.equal(M.computeDrumCycleBars(reqWithCustomDrums), 4);
  assert.equal(M.computeDrumLoopDurationSec(reqWithCustomDrums), 8);
  assert.equal(M.computeRenderTotalDurationSec(reqWithCustomDrums), 8);
});

test('note pitch-line resolution, timing units, fades, and Hz computation', () => {
  assert.equal(M.resolveNotePitchLineIndex(12, { lineId: 'line-7', channelIndex: 2 }), 7);
  assert.equal(M.resolveNotePitchLineIndex(12, { channelIndex: 5 }), 5);
  assert.equal(M.resolveNotePitchLineIndex(12, { stepId: 'step-9' }), 9);
  assert.equal(M.resolveNotePitchLineIndex(12, { lineId: 'line-99' }), 11);

  assert.equal(M.resolveNoteStartUnits(4, { startBeat: 1.5, startUnit: 99 }), 6);
  assert.equal(M.resolveNoteStartUnits(4, { startUnit: 3, startStep: 1 }), 3);
  assert.equal(M.resolveNoteStartUnits(4, { startStep: 2 }), 2);

  assert.equal(M.resolveNoteDurationUnits(4, { startBeat: 1, endBeat: 2.5 }), 6);
  assert.equal(M.resolveNoteDurationUnits(4, { durationUnits: 0.01 }), 0.125);
  assert.equal(
    M.resolveNoteDurationUnits(4, { durationUnits: 0.001, carrierRelativeSemitones: 0 }),
    0.001,
  );
  assert.equal(M.resolveNoteFadeInUnits({ fadeInUnits: 1.5, fadeInSteps: 4 }), 1.5);
  assert.equal(M.resolveNoteFadeOutUnits({ fadeOutSteps: 2 }), 2);

  const composer = {
    baseHz: 220,
    repetitionModel: 'tritave',
    pitchLines: [{ hz: 220, offsetCents: 0 }, { hz: 330, offsetCents: 1200 }],
    pitchSteps: [{ ratio: 1 }, { ratio: 1.5 }],
  };
  const hz = M.computeNoteFrequencyHz(composer, { lineId: 'line-1', carrierRelativeSemitones: 12 }, 0, 1);
  // 330 * 3^1 (tritave) * 2^(1 + 1) = 330 * 3 * 4 = 3960
  assert.ok(Math.abs(hz - 3960) < 1e-6, `expected 3960 Hz, got ${hz}`);
});

test('consumer 03_timeline_and_transport_ui.js uses bare __XenTs_melodicTimelineAndPitchMath', () => {
  const src = fs.readFileSync(CONSUMER_PATH, 'utf8');
  assert.ok(src.includes('__XenTs_melodicTimelineAndPitchMath.computeNoteFrequencyHz'));
  assert.ok(src.includes('__XenTs_melodicTimelineAndPitchMath.clampDrumViewportRange'));
  assert.equal(src.includes('globalThis.__XenTs_melodicTimelineAndPitchMath'), false);
});
