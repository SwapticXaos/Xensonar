#!/usr/bin/env node
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  stdin: {
    contents: `
      export { assessWaveStarterDirectCorePlan, resolveWaveStarterDirectCorePlan } from './src/features/xensonar/audio/waveStarterResolvedDirectCorePlan';
      export { resolveWaveStarterExecutionEligibility } from './src/features/xensonar/audio/waveStarterExecutionEligibility';
      export { computeWaveTimbreGradientState } from './src/features/xensonar/rooms/resonanceRuntimeMath';
      export { DRONE_JI_OVERTONES } from './src/features/xensonar/domain/instrumentData';
    `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
});
const mod = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
const neutralGradient = mod.computeWaveTimbreGradientState(0, false, 'none');
const base = {
  presetId: 'glass_ping',
  playbackFreqHz: 440,
  productVolume: 0.3,
  runtimeVolume: 0.3,
  isSector: false,
  waveGradient: neutralGradient,
  swellBlend: 0,
  overtonesEnabled: false,
  overtoneAmounts: {},
  overtoneWaveform: 'sine',
  overtoneMode: 'direct',
  overtoneGlobalLevel: 1,
};

const baseAssessment = mod.assessWaveStarterDirectCorePlan(base);
const baseResolved = mod.resolveWaveStarterDirectCorePlan(base);
assert.equal(baseAssessment.ok, true);
assert.equal(baseResolved.ok, true);
assert.equal(baseAssessment.toneCount, baseResolved.plan.tones.length);

const overtoneLabel = mod.DRONE_JI_OVERTONES[0].label;
const rich = {
  ...base,
  swellBlend: 0.7,
  overtonesEnabled: true,
  overtoneAmounts: { [overtoneLabel]: 0.6 },
};
const richAssessment = mod.assessWaveStarterDirectCorePlan(rich);
const richResolved = mod.resolveWaveStarterDirectCorePlan(rich);
assert.equal(richAssessment.ok, true);
assert.equal(richResolved.ok, true);
assert.equal(richAssessment.toneCount, richResolved.plan.tones.length);
assert(richResolved.plan.tones.length > baseResolved.plan.tones.length);

const arpAssessment = mod.assessWaveStarterDirectCorePlan({ ...rich, overtoneMode: 'arp' });
assert.deepEqual(arpAssessment.ok ? null : arpAssessment.reason, 'overtone-arp');

const gradientAssessment = mod.assessWaveStarterDirectCorePlan({
  ...base,
  waveGradient: { ...neutralGradient, amount: 0.5 },
});
assert.deepEqual(gradientAssessment.ok ? null : gradientAssessment.reason, 'custom-gradient-graph');

const directEligibility = mod.resolveWaveStarterExecutionEligibility({
  heldLong: false,
  forceSustainExtend: false,
  bodyExciterExpected: false,
  activeWaveAux: true,
  waveGradientAmount: 0,
  overtonesEnabled: true,
  overtoneMode: 'direct',
  swellBlend: 0.7,
  c11CorePlanReady: true,
});
assert.equal(directEligibility.c11Allowed, true, 'C11 must preserve representable direct overtones/swell/aux');
assert.equal(directEligibility.coreOwnerAllowed, false, 'reduced XNC/XRG action contract must not steal richer UI semantics');

for (const special of [
  { heldLong: true, forceSustainExtend: false, bodyExciterExpected: false, reason: 'hold-release-lifecycle' },
  { heldLong: false, forceSustainExtend: true, bodyExciterExpected: false, reason: 'hold-release-lifecycle' },
  { heldLong: false, forceSustainExtend: false, bodyExciterExpected: true, reason: 'body-exciter-lifecycle' },
]) {
  const e = mod.resolveWaveStarterExecutionEligibility({
    ...special,
    activeWaveAux: false,
    waveGradientAmount: 0,
    overtonesEnabled: false,
    overtoneMode: 'direct',
    swellBlend: 0,
    c11CorePlanReady: true,
  });
  assert.equal(e.c11Allowed, false);
  assert.equal(e.coreOwnerAllowed, false);
  assert.equal(e.c11BypassReason, special.reason);
}

console.log(JSON.stringify({
  pass: true,
  baseTones: baseResolved.plan.tones.length,
  richTones: richResolved.plan.tones.length,
  richAssessment: richAssessment.toneCount,
  richC11Allowed: directEligibility.c11Allowed,
  richReducedCoreAllowed: directEligibility.coreOwnerAllowed,
}));
