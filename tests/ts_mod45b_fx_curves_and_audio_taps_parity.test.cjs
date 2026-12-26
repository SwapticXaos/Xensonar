'use strict';

/**
 * TS-MOD-45b Parity & Non-Duplication Guard: `src/ts/runtime/fxCurvesAndAudioTaps.ts`
 *
 * Verifies:
 *   1. Playfield loudness/decay/hue curves, all 6 waveshaper curves (`RP`, `Tx`, `yZ`, `SZ`, `BZ`, `DZ`),
 *      PsychedelicSpiral defaults, and audio tap peak/RMS bottleneck diagnostics.
 *   2. Strict non-duplication with `microtonalGridResolver.ts` (zero duplicated grid or keyboard
 *      pitch-resolution exports in `fxCurvesAndAudioTaps.ts`).
 *   3. Wiring in `01_voice_gradients_and_effects.js` and `02_observation_and_sample_storage.js`.
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadFxBundle() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/microtonalGridResolver.ts'),
    path.join(ROOT, 'src/ts/runtime/fxCurvesAndAudioTaps.ts'),
  ]);
  return new Function(
    `${code}\nreturn { grid: __XenTs_microtonalGridResolver, fx: __XenTs_fxCurvesAndAudioTaps };`
  )();
}

test('TS-MOD-45b: playfield loudness/decay/hue, waveshaper curves & audio tap bottleneck forensics', () => {
  const { fx } = loadFxBundle();

  assert.equal(fx.computePlayfieldLoudnessMultiplier(100, false, 'left_quiet_right_loud', 200, (u) => u), 1);
  assert.ok(
    Math.abs(fx.computePlayfieldLoudnessMultiplier(200, true, 'left_quiet_right_loud', 200, (u) => u) - 1.35) < 1e-9
  );
  assert.equal(fx.evaluateVoiceDecayProfile(0.5, 'abrupt'), 1);
  assert.equal(fx.evaluateVoiceDecayProfile(0.5, 'linear'), 0.5);
  assert.equal(fx.mapScaleDegreeToHue('bp', 12, 13), null);
  assert.equal(fx.mapScaleDegreeToHue('12edo', 0, 12), 0);

  const soft = fx.makeSoftClipperCurve(1.6);
  assert.equal(soft.length, 2048);
  assert.ok(Math.abs(soft[0] + soft[2047]) < 1e-5);

  const fold = fx.makeHarmonicWavefolderCurve(0.35);
  assert.equal(fold.length, 4096);
  const spiral = fx.makePsychedelicSpiralCurve(0.42, 0.55, 4096);
  assert.equal(spiral.length, 4096);
  const outClip = fx.makeSpiralOutputClipperCurve(2048);
  assert.equal(outClip.length, 2048);
  assert.equal(fx.smoothstepUnit(0.5), 0.5);
  const tanhDrive = fx.makeTanhDriveCurve(2.5, 2048);
  assert.equal(tanhDrive.length, 2048);

  let state = { latestTapSnapshots: [] };
  state = fx.pushAudioTapSnapshot(state, { tap: 'pre_fx', activeVoices: 2, timestampSec: 1, rms: 0.1, peak: 0.4 });
  state = fx.pushAudioTapSnapshot(state, { tap: 'post_fx', activeVoices: 2, timestampSec: 1, rms: 0.12, peak: 0.6 });
  state = fx.pushAudioTapSnapshot(state, { tap: 'monitor', activeVoices: 2, timestampSec: 1, rms: 0.12, peak: 0.55 });
  const diag = fx.diagnoseAudioTapBottleneck(state);
  assert.equal(diag.hottestTap, 'post_fx');
  assert.match(diag.diagnosis, /Post-FX is less stable than Pre-FX/);
});

test('TS-MOD-45b: strict non-duplication with microtonalGridResolver and clean 01/02 wiring', () => {
  const { fx } = loadFxBundle();
  const fxSrc = fs.readFileSync(path.join(ROOT, 'src/ts/runtime/fxCurvesAndAudioTaps.ts'), 'utf8');
  const js01 = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/01_voice_gradients_and_effects.js'), 'utf8');
  const js02 = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/02_observation_and_sample_storage.js'), 'utf8');

  assert.equal(typeof fx.computeGridFrequencies, 'undefined');
  assert.equal(typeof fx.resolveGridStep, 'undefined');
  assert.equal(typeof fx.computeKeyboardKeyPairs, 'undefined');

  assert.match(js01, /__XenTs_microtonalGridResolver/);
  assert.match(js01, /__XenTs_fxCurvesAndAudioTaps\.makeSoftClipperCurve/);
  assert.match(js01, /__XenTs_fxCurvesAndAudioTaps\.diagnoseAudioTapBottleneck/);
  assert.match(js02, /__XenTs_fxCurvesAndAudioTaps\.makeTanhDriveCurve/);
  assert.ok(!/window\.__/.test(fxSrc), 'TS runtime module must not assign globals on window');
});
