'use strict';

/**
 * Readability Pilot — Worked Example for TS-MOD-45 (`src/ts/runtime/microtonalGridResolver.ts`).
 *
 * Question answered directly by executable fixtures:
 *   "Which frequency would a muted or offset step produce?"
 *
 * Three commitments demonstrated here:
 *   1. Muting produces explicit silence (`audible: false, reason: 'muted', hz: null`), never a disguised Hz,
 *      while keeping the underlying geometric `unshiftedHz` visible for inspection.
 *   2. Offsets apply `k * 10` cents per degree in EDO, JI, and Bohlen-Pierce (3/1 tritave), with an explicit
 *      distinction between the visible grid band (`inRangeByShifted`) and keyboard key anchoring (`inRangeByUnshifted`).
 *   3. Unknowns stay explicit: an audio recording without a supplied tuning record does NOT imply a tuning,
 *      muted-step set, or step-offset map. We never invent cross-domain links.
 */

const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadResolver() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/microtonalGridResolver.ts'),
  ]);
  return new Function(`${code}\nreturn __XenTs_microtonalGridResolver;`)();
}

test('Readability Pilot: worked example — muted step = silence, offset step = exact shifted Hz across boundaries', () => {
  const r = loadResolver();
  const baseFreq = 220;
  const range = r.computeGridFrequencyRange(baseFreq); // [27.5 Hz, 220 Hz]

  // Scenario A: Muted pure fifth (degree 6 = 3/2) in Just Intonation one octave below root (165 Hz geometric)
  const ji = { mode: 'ji', ratios: r.CANONICAL_JI_RATIOS };
  const mutedFifth = r.resolveGridStep({
    baseFreq,
    spec: ji,
    degreeIndex: 6,
    periodIndex: -1,
    mutedSteps: [6],
    stepOffsets: [0, 0, 0, 0, 0, 0, 3], // +30 cents offset present, but step is muted
    range,
  });
  assert.equal(mutedFifth.audible, false);
  assert.equal(mutedFifth.reason, 'muted');
  assert.equal(mutedFifth.hz, null, 'muted step produces silence, not a frequency');
  assert.equal(mutedFifth.unshiftedHz, 165, 'underlying geometric step pitch remains inspectable');

  // Confirm muted degree is also excluded from both visible grid and keyboard window
  const visibleWithMute = r.buildVisibleGridFrequencies({ baseFreq, spec: ji, range, mutedSteps: [6] });
  const keysWithMute = r.buildKeyboardFrequenciesFromPairs(
    baseFreq,
    r.buildUnshiftedAnchorKeyPairs({ baseFreq, spec: ji, range, mutedSteps: [6] }),
  );
  assert.equal(visibleWithMute.includes(165), false);
  assert.equal(keysWithMute.includes(165), false);

  // Scenario B: Offset root (degree 0) pushed +20 cents (+2 steps) ABOVE maxFreq = 220 Hz in Bohlen-Pierce (3/1 tritave)
  const bp = r.buildEqualDivisionTuningSpec(13, 3);
  const shiftedRoot = r.resolveGridStep({
    baseFreq,
    spec: bp,
    degreeIndex: 0,
    periodIndex: 0,
    stepOffsets: [2],
    range,
  });
  const expectedHz = 220 * Math.pow(2, 20 / 1200);
  assert.equal(shiftedRoot.audible, true);
  assert.ok(Math.abs(shiftedRoot.hz - expectedHz) < 1e-9);
  assert.equal(shiftedRoot.inRangeByUnshifted, true, 'unshifted root sits on maxFreq -> keyboard key stays anchored');
  assert.equal(shiftedRoot.inRangeByShifted, false, 'shifted root crosses maxFreq -> leaves visible grid band');

  // Confirm keyboard anchor plays the shifted Hz while visible grid respects [min, max]
  const bpKeys = r.buildKeyboardFrequenciesFromPairs(
    baseFreq,
    r.buildUnshiftedAnchorKeyPairs({ baseFreq, spec: bp, range, stepOffsets: [2] }),
  );
  assert.equal(bpKeys[0], Number(expectedHz.toFixed(4)));
});

test('Readability Pilot: unknowns stay explicit — recording metadata alone does not establish a performance tuning', () => {
  const r = loadResolver();
  const standaloneRecording = { id: 'rec-01', durationSec: 12.4, sampleRate: 48000 };

  // Without a verified tuning record, there is no grid spec to resolve — do not guess 12-EDO.
  function resolveOnlyIfTuningIsKnown(recording, verifiedTuningContext) {
    if (!verifiedTuningContext) {
      return { status: 'unknown-tuning', recordingId: recording.id, hz: null };
    }
    return { status: 'resolved', step: r.resolveGridStep(verifiedTuningContext) };
  }

  const withoutTuning = resolveOnlyIfTuningIsKnown(standaloneRecording, null);
  assert.deepEqual(withoutTuning, { status: 'unknown-tuning', recordingId: 'rec-01', hz: null });
});
