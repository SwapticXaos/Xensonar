import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { build } from 'esbuild';
import { createAppWaveStarterRig, routingApi as api } from './app-wave-starter-test-harness.mjs';

const root = process.cwd();
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex');

const contractPath = 'src/features/xensonar/audio/waveStarter9061DirectContract.ts';
const contractSource = read(contractPath);
const keyboardSource = read('src/features/xensonar/input/resonanceKeyboardPitchCommandAssemblyBoundary.ts');
const emitSource = read('src/features/xensonar/audio/waveStarterEmitAttackBoundary.ts');

for (const marker of [
  "options?.keyboardGestureSource === 'keyboard-direct'",
  "options?.keyboardGestureSource === 'keyboard-glissando'",
  'requestedAtMs: options?.requestedAtMs',
  'keyboardGestureSource: options?.keyboardGestureSource',
]) assert(contractSource.includes(marker), `direct contract missing: ${marker}`);

for (const marker of [
  "keyboardGestureSource: 'keyboard-direct'",
  "keyboardGestureSource: 'keyboard-direct'",
  "recordAdaptiveAction('keyboard-input-gliss-coalesced')",
  'previewWave: false',
]) assert(keyboardSource.includes(marker), `keyboard assembly missing: ${marker}`);

const directStart = emitSource.indexOf('function emitWaveStarter9061DirectAttack');
const directEnd = emitSource.indexOf('export function emitWaveStarterAttack', directStart);
assert(directStart >= 0 && directEnd > directStart, '90.61 direct renderer missing');
const directSlice = emitSource.slice(directStart, directEnd);
for (const marker of [
  'transientRuntime.canAdmitVoice("wave")',
  'attackSoftening: 1',
  'silentHotPath: true',
]) assert(directSlice.includes(marker), `90.61 direct local protection missing: ${marker}`);
for (const forbidden of [
  'buildWaveStarterVoiceSpec',
  'postWaveStarterWorkletVoiceSpecShadow',
  'publishWaveStarterFailoverDecisionGate',
]) assert(!directSlice.includes(forbidden), `90.61 direct path regained control-plane work: ${forbidden}`);

for (const source of ['keyboard-direct', 'keyboard-glissando']) {
  const input = {requestedAtMs: 123, keyboardGestureSource: source, waveStarterPresetOverride: 'tape_halo'};
  assert.equal(api.isImmediateKeyboardWaveStarterGesture(input), true);
  const out = api.asLegacy9061WaveStarterDirectOptions(input);
  assert.equal(out.legacy9061DirectGate, true);
  assert.equal(out.keyboardGestureSource, source);
  assert.equal(out.requestedAtMs, 123, 'input age must survive every boundary; never make old work fresh');
}
const scheduled = api.asLegacy9061WaveStarterDirectOptions({requestedAtMs: 123});
assert.equal(scheduled.requestedAtMs, 123, 'non-keyboard direct events must keep their scheduling provenance');

// Execute current App routing + actual gesture gate, safe lane, selection,
// emit-state, semantic assessment and immediate-owner boundary. Renderers are
// counted ingress ports; no native browser/physical-audio claim is made here.
const cases = [];
async function test(name, run) { await run(); cases.push(name); }
const input = (rig, source = 'keyboard-direct', age = 10) => ({
  keyboardGestureSource: source, requestedAtMs: rig.now - age,
});
const rendererCount = rig => ['c11', 'native', 'xrg', 'pilot', 'legacy', 'modern']
  .reduce((count, key) => count + rig.calls[key].length, 0);

await test('direct chord is synchronous and preserves original input age', async () => {
  const rig = await createAppWaveStarterRig();
  try {
    for (const hz of [220, 330, 440]) rig.play(hz, false, input(rig));
    // The real non-sector pitch resolver plays one octave below the cursor.
    assert.deepEqual(rig.calls.c11.map(a => a.frequencyHz), [110, 165, 220]);
    assert(rig.calls.c11.every(a => a.requestedAtMs === 990));
    assert.equal(rendererCount(rig), 3);
    assert.equal(rig.calls.fx.length, 0, 'OFF does not prepare effects');
  } finally { rig.dispose(); }
});

await test('10k storm stays bounded; no replay; fresh input recovers after gate window', async () => {
  const rig = await createAppWaveStarterRig();
  try {
    for (let i = 0; i < 10000; i++) rig.play(550, false, input(rig, 'keyboard-glissando'));
    assert.equal(rig.calls.c11.length, 8);
    assert.equal(rig.calls.prime.length, 8, 'gate precedes emit-side work');
    rig.advance(3); // Next quantum alone must not bypass the upstream 32 ms gate.
    rig.play(660, false, input(rig));
    assert.equal(rig.calls.c11.length, 8);
    rig.advance(30);
    rig.realm.waveStarterDirectSafeLaneRef.current.flush();
    assert.equal(rig.calls.c11.length, 8, 'discarded attacks are never retained');
    rig.play(660, false, input(rig));
    assert.equal(rig.calls.c11.length, 9);
    assert.equal(rig.calls.c11.at(-1).requestedAtMs, rig.now - 10);
  } finally { rig.dispose(); }
});

await test('per-quantum cap also holds across an upstream gate-window rollover', async () => {
  const rig = await createAppWaveStarterRig();
  try {
    // Establish the 32 ms window without occupying the later audio quantum.
    rig.advance(.5); // Offset the event window from a quantum boundary.
    rig.play(220, false, input(rig));
    rig.advance(31.9);
    for (let i = 0; i < 7; i++) rig.play(330, false, input(rig));
    rig.advance(.2); // 32 ms gate resets, still the same audio quantum.
    for (let i = 0; i < 8; i++) rig.play(440, false, input(rig));
    assert.equal(rig.calls.c11.length, 9, 'one early hit plus eight in the later quantum');
    assert.equal(rig.calls.prime.length, 9);
    assert.equal(rig.realm.waveStarterDirectSafeLaneRef.current.diagnosticSnapshot().quantumCap, 7);
  } finally { rig.dispose(); }
});

await test('stale direct and gliss inputs are rejected before emit work', async () => {
  const rig = await createAppWaveStarterRig();
  try {
    for (const source of ['keyboard-direct', 'keyboard-glissando']) rig.play(440, false, input(rig, source, 21));
    assert.equal(rendererCount(rig), 0);
    assert.equal(rig.calls.prime.length, 0);
    assert.equal(rig.realm.waveStarterDirectSafeLaneRef.current.diagnosticSnapshot().stale, 2);
    rig.play(440, false, input(rig, 'keyboard-direct', 20));
    assert.equal(rig.calls.c11.length, 1, '20 ms is a deadline, not a delay');
    assert.equal(rig.calls.c11[0].requestedAtMs, 980);
  } finally { rig.dispose(); }
});

await test('inactive, disabled, invalid and full-voice input cannot build or wake a backend', async () => {
  for (const configure of [
    rig => { rig.realm.waveSoundRuntimeRef.current.enabled = false; },
    rig => { rig.ctx.state = 'suspended'; },
    rig => rig.setVoiceAvailable(false),
    rig => { rig.realm.activeScheduledTonesRef.current = Array(96); },
  ]) {
    const rig = await createAppWaveStarterRig();
    try { configure(rig); rig.play(440, false, input(rig)); assert.equal(rendererCount(rig), 0); assert.equal(rig.calls.prime.length, 0); }
    finally { rig.dispose(); }
  }
  const rig = await createAppWaveStarterRig();
  try {
    for (const hz of [NaN, Infinity, 0, -1]) rig.play(hz, false, input(rig));
    assert.equal(rendererCount(rig), 0);
    assert.equal(rig.calls.prime.length, 0);
  } finally { rig.dispose(); }
});

await test('each selected owner is exclusive even when its ingress refuses', async () => {
  for (const [executor, key] of [['browser-c11', 'c11'], ['native-owner', 'native'], ['xrg', 'xrg'], ['native-pilot', 'pilot']]) {
    const rig = await createAppWaveStarterRig({ executor, c11Accept: false });
    try {
      rig.play(440, false, input(rig));
      assert.equal(rig.calls[key].length, 1, executor);
      assert.equal(rendererCount(rig), 1, 'owned refusal cannot replay into another renderer');
    } finally { rig.dispose(); }
  }
});

await test('entrophon, custom gradient, sample and sustain retain semantic fallthrough', async () => {
  const scenarios = [
    ['entrophon', rig => rig.setEntrophon(true), {}],
    ['custom-gradient', rig => { rig.realm.nexusParamsRef.current.waveTimbreGradientEnabled = true;
      rig.realm.nexusParamsRef.current.waveTimbreGradientX = 'wire_to_psy'; }, {}],
    ['sample', () => {}, { waveStarterPresetOverride: 'sample:test-keyboard' }],
    ['held-long', rig => { rig.realm.longToneHoldRef.current = true; }, {}],
    ['sustain', () => {}, { forceSustainExtend: true }],
    ['legacy-selection', rig => { rig.realm.waveStarterNormalDirectExecutor = 'legacy'; }, {}],
  ];
  for (const [name, configure, options] of scenarios) {
    const rig = await createAppWaveStarterRig();
    try {
      configure(rig); rig.play(440, false, { ...input(rig), ...options });
      assert.equal(rig.calls.legacy.length, 1, name);
      assert.equal(rendererCount(rig), 1, `${name}: no incompatible owner probing`);
      assert.equal(rig.calls.legacy[0].options.requestedAtMs, 990);
      if (name === 'custom-gradient') assert.equal(rig.calls.bypass[0][0], 'custom-gradient-graph');
      if (name === 'sample') assert.equal(rig.calls.legacy[0].resolvedDirect.selection.sampleId, 'test-keyboard');
    } finally { rig.dispose(); }
  }
});

await test('explicit Hold/Worklet-special requests retain the modern lane', async () => {
  for (const flag of api.WAVE_STARTER_MODERN_LANE_OPTION_KEYS) {
    const rig = await createAppWaveStarterRig();
    try {
      rig.play(440, false, { ...input(rig), [flag]: true });
      assert.equal(rig.calls.modern.length, 1, flag);
      assert.equal(rendererCount(rig), 1);
    } finally { rig.dispose(); }
  }
});

// Behavioural keyboard proof: direct hits/chords stay immediate, while a dense
// run retains the 6.8.7 continuous-gliss coalescing instead of allocating a new
// full voice graph on every key.
const keyboardBundle = await build({
  stdin: {
    contents: `
      export { runResonanceKeyboardPitchCommandAssemblyBoundary } from './src/features/xensonar/input/resonanceKeyboardPitchCommandAssemblyBoundary.ts';
      export { createResonanceKeyboardPitchLaneState } from './src/features/xensonar/input/resonanceKeyboardPitchLane.ts';
      export { KAMMERTON_KEYS, KAMMERTON_KEY_CODES } from './src/features/xensonar/domain/instrumentData.ts';
    `,
    resolveDir: root,
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  logLevel: 'silent',
});
const keyboardApi = await import('data:text/javascript;base64,' + Buffer.from(keyboardBundle.outputFiles[0].text).toString('base64'));
const state = keyboardApi.createResonanceKeyboardPitchLaneState();
const commits = [];
let nowMs = 1000;
const baseArgs = {
  keyboardMirrorActive: false,
  keyboardWindowOffset: 0,
  params: {gridBase: 220, gridTuning: '12edo'},
  pitchLaneState: state,
  rootFollowLoopActive: false,
  preventDefault() {},
  ensureKeyboardPitchAudioReadyOnce: () => true,
  recordAdaptiveAction() {},
  commitCursorY: (targetY, options) => commits.push({targetY, options}),
  shouldEmitKeyboardHoldWavePreview: () => true,
  resolveKeyboardWaveStarterSoundPreset: () => 'tape_halo',
};
for (let i = 0; i < 6; i++) {
  keyboardApi.runResonanceKeyboardPitchCommandAssemblyBoundary({
    ...baseArgs,
    event: {key: keyboardApi.KAMMERTON_KEYS[i], code: keyboardApi.KAMMERTON_KEY_CODES[i], repeat: false, timeStamp: nowMs},
    nowMs,
  });
  nowMs += 12;
}
assert.equal(commits.length, 6);
assert.equal(commits[0].options.previewWave, true);
assert.equal(commits[0].options.waveStarterOptions.keyboardGestureSource, 'keyboard-direct');
assert(commits.slice(3).some(c => c.options.previewWave === false), 'dense run must retain 6.8.7 gliss coalescing');


console.log(JSON.stringify({
  pass: true,
  contract: 'protected-immediate-keyboard-400.3',
  revision: 'r20-current-app-boundaries',
  physicalAudio: false,
  proof: 'current App functions + real start gate/safe lane/eligibility/owner; controlled clock and renderer ingress ports',
  cases,
  semantics: {
    keyboardDirect: 'bounded-admission-and-immediate-c11-when-entrophon-off',
    keyboardGlissando: '6.8.7-continuous-coalescing-preserved',
    directHitsAndChords: 'immediate-now-or-never',
    entrophonOn: 'dedicated-entrophon-renderer-unchanged',
    foundation: 'beat-material-rfl-untouched',
  },
  directRendererSha256: sha('src/features/xensonar/audio/waveStarterEmitAttackBoundary.ts'),
}, null, 2));
