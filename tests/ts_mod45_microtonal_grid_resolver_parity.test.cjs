'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod45() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/microtonalGridResolver.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_microtonalGridResolver;`)();
  assert.ok(mod, 'must export __XenTs_microtonalGridResolver');
  return mod;
}

test('TS-MOD-45 independent fixtures: EDO, JI, and Bohlen-Pierce tritave step resolution, muting (silence), and offsets', () => {
  const mod = loadTsMod45();
  const baseFreq = 440;
  const edo12 = mod.buildEqualDivisionTuningSpec(12, 2);
  const ji = { mode: 'ji', ratios: mod.CANONICAL_JI_RATIOS };
  const bp = mod.buildEqualDivisionTuningSpec(13, 3); // 13 equal divisions of 3/1 tritave

  // 1. 12-EDO degree 7 (fifth = 700 cents), period -1 (one octave down), +3 offset steps (+30 cents)
  // Expected: 440 * 2^((700 + 30)/1200) * 0.5 = 220 * 2^(730/1200)
  const edoStep = mod.resolveGridStep({
    baseFreq,
    spec: edo12,
    degreeIndex: 7,
    periodIndex: -1,
    stepOffsets: [0, 0, 0, 0, 0, 0, 0, 3],
  });
  assert.equal(edoStep.audible, true);
  assert.equal(edoStep.offsetCents, 30);
  assert.ok(Math.abs(edoStep.unshiftedHz - 220 * Math.pow(2, 700 / 1200)) < 1e-9);
  assert.ok(Math.abs(edoStep.hz - 220 * Math.pow(2, 730 / 1200)) < 1e-9);

  // 2. JI degree 6 (3/2 pure fifth), period -1, -2 offset steps (-20 cents)
  // Expected: 440 * 1.5 * 0.5 * 2^(-20/1200) = 330 * 2^(-20/1200)
  const jiStep = mod.resolveGridStep({
    baseFreq,
    spec: ji,
    degreeIndex: 6,
    periodIndex: -1,
    stepOffsets: [0, 0, 0, 0, 0, 0, -2],
  });
  assert.equal(jiStep.audible, true);
  assert.ok(Math.abs(jiStep.unshiftedHz - 330) < 1e-9);
  assert.ok(Math.abs(jiStep.hz - 330 * Math.pow(2, -20 / 1200)) < 1e-9);

  // 3. Bohlen-Pierce tritave (3/1): degree 6, period -1 -> unshifted = 440 * 3^(6/13) / 3
  const bpStep = mod.resolveGridStep({
    baseFreq,
    spec: bp,
    degreeIndex: 6,
    periodIndex: -1,
    stepOffsets: [0, 0, 0, 0, 0, 0, 5], // +50 cents
  });
  const expectedBpUnshifted = (440 * Math.pow(3, 6 / 13)) / 3;
  assert.equal(bpStep.audible, true);
  assert.ok(Math.abs(bpStep.unshiftedHz - expectedBpUnshifted) < 1e-9);
  assert.ok(Math.abs(bpStep.hz - expectedBpUnshifted * Math.pow(2, 50 / 1200)) < 1e-9);

  // 4. Muted degree produces explicit silence (`audible: false, hz: null`) while retaining geometric unshiftedHz
  const mutedStep = mod.resolveGridStep({
    baseFreq,
    spec: bp,
    degreeIndex: 6,
    periodIndex: -1,
    mutedSteps: [6],
    stepOffsets: [0, 0, 0, 0, 0, 0, 5],
  });
  assert.equal(mutedStep.audible, false);
  assert.equal(mutedStep.reason, 'muted');
  assert.equal(mutedStep.hz, null);
  assert.ok(Math.abs(mutedStep.unshiftedHz - expectedBpUnshifted) < 1e-9);
});

test('TS-MOD-45 independent fixtures: GRID-SHIFT-KBD-01 boundary shifts across maxFreq/minFreq in EDO, JI, and Tritave', () => {
  const mod = loadTsMod45();
  const baseFreq = 440;
  const range = mod.computeGridFrequencyRange(baseFreq); // [55, 440]

  for (const [label, spec] of [
    ['12-EDO', mod.buildEqualDivisionTuningSpec(12, 2)],
    ['JI', { mode: 'ji', ratios: mod.CANONICAL_JI_RATIOS }],
    ['BP-tritave', mod.buildEqualDivisionTuningSpec(13, 3)],
  ]) {
    const unshiftedPairs = mod.buildUnshiftedAnchorKeyPairs({ baseFreq, spec, range });
    const unshiftedKeys = mod.buildKeyboardFrequenciesFromPairs(baseFreq, unshiftedPairs);

    // Shift degree 0 (the root, sitting right on maxFreq = 440 Hz!) UP by +40 cents (+4 steps)
    // This pushes the root to ~450.28 Hz (> maxFreq = 440 Hz)!
    const stepOffsets = [4];
    const visibleGrid = mod.buildVisibleGridFrequencies({ baseFreq, spec, range, stepOffsets });
    const shiftedPairs = mod.buildUnshiftedAnchorKeyPairs({ baseFreq, spec, range, stepOffsets });
    const shiftedKeys = mod.buildKeyboardFrequenciesFromPairs(baseFreq, shiftedPairs);

    // Visible grid drops the shifted 440 Hz root because 450.28 > 440
    assert.ok(
      visibleGrid[visibleGrid.length - 1] <= range.max,
      `${label}: visible grid must stay inside [min, max]`,
    );

    // GRID-SHIFT-KBD-01: keyboard window MUST keep the exact same length and play the shifted root at index 0!
    assert.equal(
      shiftedKeys.length,
      unshiftedKeys.length,
      `${label}: boundary shift must NOT shorten or collapse keyboard window`,
    );
    const expectedShiftedRoot = Number((440 * Math.pow(2, 40 / 1200)).toFixed(4));
    assert.equal(shiftedKeys[0], expectedShiftedRoot, `${label}: key 0 must play shifted root above maxFreq`);
  }
});

test('TS-MOD-45 independent fixtures: downward period extension in octave (2/1) and tritave (3/1), plus snap & step', () => {
  const mod = loadTsMod45();
  const baseFreq = 300;
  const bp = mod.buildEqualDivisionTuningSpec(13, 3);
  const pairs = mod.buildUnshiftedAnchorKeyPairs({ baseFreq, spec: bp });
  const notes = mod.buildKeyboardFrequenciesFromPairs(baseFreq, pairs);

  // Extending past notes.length in Bohlen-Pierce divides by 3^period (tritave), NOT 2^period!
  const firstExtended = mod.resolveKeyboardNoteFrequency({
    notes,
    periodRatio: 3,
    windowOffset: 0,
    keyIndex: notes.length,
  });
  assert.ok(firstExtended !== null && firstExtended < notes[notes.length - 1]);
  // The extended frequency must equal some visible note divided by 3
  const matchesTritave = notes.some((n) => Math.abs(n / 3 - firstExtended) < 1e-6);
  assert.equal(matchesTritave, true, 'BP downward extension must divide by tritave ratio 3');

  // Binary-search nearest snap and degree stepping
  const grid = [100, 150, 225, 300];
  assert.equal(mod.findNearestGridFrequency(187, grid), 150);
  assert.equal(mod.findNearestGridFrequency(187.5, grid), 150); // tie goes to lower (`o - below <= above - o`)
  assert.equal(mod.findNearestGridFrequency(188, grid), 225);
  assert.equal(mod.stepGridFrequency(152, 2, grid), 300);
  assert.equal(mod.stepGridFrequency(152, -5, grid), 100);
  assert.equal(mod.resolveKeyboardIndex(10, 8, 5), 9);
  assert.equal(mod.resolveKeyboardIndex(0, 2, 1), 0);
});

test('TS-MOD-45 wiring: 01_voice_gradients_and_effects.js delegates grid/keyboard resolver to __XenTs_microtonalGridResolver', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/01_voice_gradients_and_effects.js'), 'utf8');
  assert.ok(src.includes('__XenTs_microtonalGridResolver'), '01_voice_gradients must delegate to __XenTs_microtonalGridResolver');
  assert.ok(src.includes('buildUnshiftedAnchorKeyPairs'), '__xenKeyPairs must delegate to buildUnshiftedAnchorKeyPairs');
  assert.ok(src.includes('resolveKeyboardNoteFrequency'), 'wF must delegate to resolveKeyboardNoteFrequency');
});
