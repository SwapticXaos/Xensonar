'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/live/rhythmStepPlanner.ts');
  const compiled = compileOne(tsPath);
  const box = { Math, Number, String, Object, Array, Set, JSON };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_rhythmStepPlanner
  };
}

const BASE_DRUM_STYLE = {
  edge: 0.4,
  softness: 0.6,
  air: 0.3,
  snap: 0.45,
  swing: 0.2,
  pan: 0,
  decayScale: 1,
  chokeGroup: 'none'
};

test('rhythmStepPlanner.ts is strict zero-any TS and exports all expected helpers', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.equal(mod.DEFAULT_DRUM_LANES.length, 6);
  for (const name of [
    'buildBeatCompilerInput',
    'resolveLaneDrumStyle',
    'buildDrumStyleFromControls',
    'isStepProbabilityAllowed',
    'resolvePsyBassStyleMorph',
    'buildPsyBassGeneratorInput',
    'resolveClassicBassPatternNote',
    'classifyBassBranch',
    'buildBassV2NotePlan',
    'resolvePressureStateScore',
    'resolveBeatProtectionPolicy',
    'computePrefillWindow',
    'buildStepPlan'
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('Lane drum style, step probability determinism, and PsyBass/Classic bass planners', () => {
  const { mod } = loadModule();

  const kickStyle = mod.resolveLaneDrumStyle(
    'kick',
    BASE_DRUM_STYLE,
    { pan: -0.1, decay: 1.2, chokeGroup: 'none' },
    0.98
  );
  assert.equal(kickStyle.softness, 0.42);
  assert.equal(kickStyle.snap, 0.68);
  assert.equal(kickStyle.pan, -0.1);
  assert.ok(Math.abs(kickStyle.decayScale - 1.2) < 1e-6);

  const hatStyle = mod.resolveLaneDrumStyle(
    'hatOpen',
    BASE_DRUM_STYLE,
    { pan: 0.2, decay: 0.9, chokeGroup: 'hat' },
    0.5
  );
  assert.equal(hatStyle.edge, 0.58);
  assert.equal(hatStyle.air, 0.54);
  assert.equal(hatStyle.chokeGroup, 'hat');

  // Step probability determinism and edge bounds
  assert.equal(mod.isStepProbabilityAllowed(1, 'kick', 0, 0), true);
  assert.equal(mod.isStepProbabilityAllowed(0, 'kick', 0, 0), false);
  const a = mod.isStepProbabilityAllowed(0.5, 'snare', 4, 2);
  const b = mod.isStepProbabilityAllowed(0.5, 'snare', 4, 2);
  assert.equal(a, b);
  let hits = 0;
  for (let i = 0; i < 400; i += 1) {
    if (mod.isStepProbabilityAllowed(0.5, 'hatClosed', i, 0)) hits += 1;
  }
  assert.ok(hits > 150 && hits < 250, `expected ~50% hit rate, got ${hits}/400`);

  // Classic bass patterns
  assert.equal(mod.resolveClassicBassPatternNote('offbeat', 1, 55, 0.125), null);
  assert.equal(mod.resolveClassicBassPatternNote('offbeat', 2, 55, 0.125).hz, 55);
  assert.ok(Math.abs(mod.resolveClassicBassPatternNote('walking', 4, 55, 0.125).hz - 55 * 1.189) < 1e-6);
  assert.equal(mod.resolveClassicBassPatternNote('stotter', 3, 55, 0.125).hz, 55 * 1.5);
  assert.equal(mod.resolveClassicBassPatternNote('arpeggio', 2, 55, 0.125).hz, 55 * 1.5);

  // PsyBass morph & branch classifier
  assert.equal(mod.resolvePsyBassStyleMorph('darkForest'), 0.9);
  const branchClip = mod.classifyBassBranch(
    { bassActive: true, bassPatternMode: 'clip', bassClipId: 'clip-1', bassPattern: 'offbeat' },
    () => false,
    () => false
  );
  assert.equal(branchClip.branch.kind, 'clip');
  const branchOff = mod.classifyBassBranch(
    { bassActive: false, bassPatternMode: 'pattern', bassClipId: '', bassPattern: 'offbeat' },
    () => false,
    () => false
  );
  assert.equal(branchOff.branch.kind, 'inactive');
});

test('buildBassV2NotePlan produces deterministic unison, glide, 4-pole filter, ADSR, and FM curves', () => {
  const { mod } = loadModule();
  const plan = mod.buildBassV2NotePlan({
    voice: {
      wave: 'sawtooth',
      second: 'triangle',
      detune: 1.005,
      sub: 0.6,
      subWave: 'triangle',
      color: 1.1,
      gain: 0.85,
      uni: 3,
      spread: 0.01,
      pdrop: 1.5,
      pdec: 0.03,
      poles: 4,
      ftype: 'bandpass',
      att: 0.008,
      sus: 0.6,
      rel: 0.1,
      fm: 0.35
    },
    hz: 65.4,
    at: 1.0,
    length: 0.25,
    level: 0.8,
    accent: 0.9,
    ghost: false,
    tone: 0.55,
    grit: 0.3,
    params: { bassSub: 1.0, bassEnvelope: 1.2, bassResonance: 0.4 },
    glide: true,
    glideTargetHz: 98.0,
    cutoffScale: 1.4,
    allowedSubWaves: ['sine', 'triangle', 'square', 'sawtooth']
  });

  // 3 unison + 1 second + 1 sub = 5 oscillators
  assert.equal(plan.osc.length, 5);
  assert.equal(plan.osc[0].fmTarget, true);
  assert.equal(plan.osc[4].type, 'triangle');
  assert.equal(plan.poles, 4);
  assert.equal(plan.ftype, 'bandpass');
  assert.ok(plan.tailSec > 0.15);
  assert.ok(plan.fm === 0.35 && plan.fmOsc && plan.fmHz > 0);
  // ADSR with attack + decay + sustain + release = 4 gain points
  assert.equal(plan.gain.length, 4);
  assert.equal(plan.gain[0][0], 0);
  assert.equal(plan.gain[1][0], 1);
  assert.equal(plan.gain[2][0], 2);
  assert.equal(plan.gain[3][0], 3);
});

test('Beat protection tiers, prefill window stale resync, and StepPlan staleness', () => {
  const { mod } = loadModule();
  assert.equal(mod.resolveBeatProtectionPolicy({}).mode, 'normal');
  assert.equal(mod.resolveBeatProtectionPolicy({ waveStarterHoldActive: true }).mode, 'armed');
  assert.equal(mod.resolveBeatProtectionPolicy({ processorPressureState: 'brake' }).mode, 'protected');
  assert.equal(mod.resolveBeatProtectionPolicy({ processorPressureState: 'critical' }).mode, 'emergency');

  // Stale nextStep resyncs forward to safeStartStep
  const win = mod.computePrefillWindow({
    nextStep: 5,
    audioNowSec: 2.0,
    stepDurationSec: 0.125,
    minAheadSec: 0.02,
    targetHorizonSec: 0.5,
    maxStepsPerTick: 16
  });
  assert.equal(win.resynced, true);
  assert.equal(win.safeStartStep, 17);
  assert.equal(win.nextStep, 17);
  assert.equal(win.staleStepsDropped, 12);

  // StepPlan checks lateness
  const fresh = mod.buildStepPlan({
    absoluteStep: 35,
    timeSec: 5.0,
    stepDurationSec: 0.125,
    audioNowSec: 4.95,
    minAheadSec: 0.02
  });
  assert.equal(fresh.step16, 3);
  assert.equal(fresh.barIndex, 2);
  assert.equal(fresh.stale, false);

  const stale = mod.buildStepPlan({
    absoluteStep: 35,
    timeSec: 4.96,
    stepDurationSec: 0.125,
    audioNowSec: 4.95,
    minAheadSec: 0.02
  });
  assert.equal(stale.stale, true);
  assert.ok(stale.staleBySec > 0.009);
});
