'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const TS_FILE = path.join(ROOT, 'src/ts/xenpolar/xenpolarMusicAndGridMath.ts');
const CONSUMER_FILE = path.join(ROOT, 'src/post-oct/035-xen-room-xenpolar.js');
const MANIFEST_FILE = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(TS_FILE);
  const sandbox = { globalThis: {}, Math, Number, String, Array, Set };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'xenpolarMusicAndGridMath.ts' });
  assert.ok(sandbox.__XenTs_xenpolarMusicAndGridMath, 'module global must exist');
  return sandbox.__XenTs_xenpolarMusicAndGridMath;
}

test('xenpolarMusicAndGridMath.ts hygiene, manifest ordering, and bare consumer wiring', () => {
  const src = fs.readFileSync(TS_FILE, 'utf8');
  assert.doesNotMatch(src, /:\s*any\b|\bas\s+any\b|<any>/, 'must not use any');
  assert.doesNotMatch(src, /\b(document|window|HTMLElement|AudioContext|CanvasRenderingContext2D|globalThis)\b/);
  for (const [idx, line] of src.split('\n').entries()) {
    assert.ok(line.length <= 380, `line ${idx + 1} exceeds 380 chars`);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-020d-xen-room-xenpolar');
  assert.ok(sec);
  const tsIdx = sec.files.indexOf('src/ts/xenpolar/xenpolarMusicAndGridMath.ts');
  const jsIdx = sec.files.indexOf('src/post-oct/035-xen-room-xenpolar.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede 035-xen-room-xenpolar.js');

  const consumer = fs.readFileSync(CONSUMER_FILE, 'utf8');
  assert.match(consumer, /\b__XenTs_xenpolarMusicAndGridMath\b/);
  assert.doesNotMatch(consumer, /globalThis\.__XenTs_xenpolarMusicAndGridMath/);
});

test('tuning step ratios, octaves, modes, falloffs, quantization, and pitch colors', () => {
  const M = loadModule();

  assert.equal(M.WIDTH, 1100);
  assert.equal(M.HEIGHT, 580);
  assert.equal(M.getStepsPerOctave('12edo'), 12);
  assert.equal(M.getStepsPerOctave('19edo'), 19);
  assert.equal(M.getStepsPerOctave('31edo'), 31);
  assert.equal(M.getStepsPerOctave('bp'), 13);
  assert.equal(M.getTotalRows('bp'), 39);
  assert.equal(M.getTotalRows('19edo'), 76);

  // JI ratio & octave scaling
  const jiFifth = M.ratioForStep(7, 'ji');
  assert.equal(jiFifth.ratio, 1.5);
  assert.equal(jiFifth.label, '3/2');
  const jiOctFifth = M.ratioForStep(19, 'ji');
  assert.equal(jiOctFifth.ratio, 3);
  assert.equal(jiOctFifth.label, '3/2 * 2^1');

  // BP tritave ratio
  const bpTritave = M.ratioForStep(13, 'bp');
  assert.ok(Math.abs(bpTritave.ratio - 3) < 1e-12);
  assert.equal(bpTritave.label, 'bp:0@1');

  // Mode filtering
  assert.equal(M.modeAllowsStep('dorian', 3, 'ji'), true);
  assert.equal(M.modeAllowsStep('dorian', 4, 'ji'), false);
  assert.equal(M.modeAllowsStep('bp_lambda', 3, 'bp'), true);
  assert.equal(M.modeAllowsStep('bp_lambda', 1, 'bp'), false);

  // Falloff curves
  assert.equal(M.falloffValue('abrupt', 0.5), 0);
  assert.equal(M.falloffValue('abrupt', 0.9), 1);
  assert.equal(M.falloffValue('linear', 0.4), 0.4);
  assert.ok(Math.abs(M.falloffValue('bell', 0.5) - 1) < 1e-12);
  assert.ok(M.falloffValue('late', 0.5) < 0.2);

  // Quantization & frequency formatting
  assert.equal(M.quantizedTime(0.11, { quantizeOn: false, quantizeBpm: 120 }), 0.11);
  assert.ok(Math.abs(M.quantizedTime(0.11, { quantizeOn: true, quantizeBpm: 120 }) - 0.125) < 1e-9);
  assert.equal(M.formatFreq(82.406), '82.41 Hz');
  assert.equal(M.formatFreq(440), '440.0 Hz');
  assert.equal(M.pitchColor(0), 40);
  assert.equal(M.pitchColor(1200), 40);
});

test('stepFromY/yFromAbsoluteStep, grid line generation, snapping, keyboard window, and deterministic agents', () => {
  const M = loadModule();

  // Natural and linear perspectives round-trip nearest step
  const yNat = M.yFromAbsoluteStep(7, 'ji', 'natural', 220);
  assert.equal(M.stepFromY(yNat, 'ji', 'natural', 220), 7);
  const yLin = M.yFromAbsoluteStep(10, '19edo', 'linear', 220);
  assert.equal(M.stepFromY(yLin, '19edo', 'linear', 220), 10);

  // Grid lines sorted ascending by freq, respecting visible bounds & muted steps
  const params = {
    tuning: 'ji',
    tonicHz: 220,
    manualMutedSteps: [1, 6],
    manualStepOffsets: [0, 0, 10],
  };
  const lines = M.buildGridLines(params);
  assert.ok(lines.length > 20);
  for (let i = 1; i < lines.length; i += 1) {
    assert.ok(lines[i].freq >= lines[i - 1].freq);
  }
  assert.ok(lines.every((l) => l.freq >= M.MIN_VISIBLE_FREQ && l.freq <= M.MAX_VISIBLE_FREQ));
  assert.ok(lines.some((l) => l.stepIndex === 1 && l.muted === true));
  assert.ok(lines.some((l) => l.stepIndex === 0 && l.muted === false));

  // snapYToGrid ignores muted lines
  const unmuted = lines.filter((l) => !l.muted);
  const snapped = M.snapYToGrid(unmuted[5].y + 0.01, params);
  assert.equal(snapped, unmuted[5].y);

  // Keyboard window returns descending frequency order and clamps indices
  const kb = M.buildKeyboardWindowFrequencies(params);
  assert.ok(kb[0].freq > kb[kb.length - 1].freq);
  assert.equal(M.keyboardWindowFrequency(params, 0, 0).id, kb[0].id);
  assert.equal(M.keyboardWindowFrequency(params, 999, 0).id, kb[kb.length - 1].id);

  // Deterministic agent creation & density clamping [8..48]
  const agents = M.buildAgents({ tuning: '12edo', mode: 'ionian', density: 18 }, () => 0.5);
  assert.equal(agents.length, 18);
  assert.equal(agents[0].enabled, true);
  assert.equal(agents[1].enabled, false);
  assert.ok(Math.abs(agents[0].energy - 0.65) < 1e-12);
  assert.equal(M.buildAgents({ tuning: 'bp', mode: 'bp_major', density: 2 }, () => 0).length, 8);
  assert.equal(M.buildAgents({ tuning: 'bp', mode: 'bp_major', density: 120 }, () => 0).length, 48);
});
