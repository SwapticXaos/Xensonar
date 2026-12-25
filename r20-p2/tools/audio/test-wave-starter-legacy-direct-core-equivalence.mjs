#!/usr/bin/env node
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const result = await build({
  stdin: {
    contents: `
      export { resolveWaveStarterDirectCorePlan } from './src/features/xensonar/audio/waveStarterResolvedDirectCorePlan';
      export { resolveWaveStarterHarmonicPlaybackPlan } from './src/features/xensonar/audio/waveStarterHarmonicPlaybackOrchestrator';
      export { resolveWaveStarterGradientToneShape } from './src/features/xensonar/audio/waveStarterGradientToneShape';
      export { computeWaveTimbreGradientState } from './src/features/xensonar/rooms/resonanceRuntimeMath';
      export { WAVE_SOUND_PRESETS, DRONE_JI_OVERTONES } from './src/features/xensonar/domain/instrumentData';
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
const overtoneLabel = mod.DRONE_JI_OVERTONES[0].label;

function legacyCompiledTones(args) {
  const harmonic = mod.resolveWaveStarterHarmonicPlaybackPlan({
    preset: args.presetId,
    freq: args.playbackFreqHz,
    volume: args.productVolume,
    runtimeVolume: args.runtimeVolume,
    isSector: args.isSector,
    transientBodyScale: 1,
    gradientAmount: args.waveGradient.amount,
    swellBlend: args.swellBlend,
    overtonesEnabled: args.overtonesEnabled,
    overtoneAmounts: args.overtoneAmounts,
    overtoneWaveform: args.overtoneWaveform,
    overtoneMode: args.overtoneMode,
    overtoneGlobalLevel: args.overtoneGlobalLevel,
  });
  assert.equal(harmonic.overtoneArp, null, 'direct profile must not enqueue overtone ARP');
  return harmonic.tones.map((tone) => {
    const shape = mod.resolveWaveStarterGradientToneShape({
      waveGradient: args.waveGradient,
      duration: tone.duration,
      gain: tone.gain,
      resonance: tone.resonance,
      cutoffHz: tone.cutoffHz,
    });
    return {
      frequencyHz: tone.toneFreq,
      gain: shape.shapedVolume,
      delaySec: tone.delay,
      durationSec: shape.gradientDuration,
      waveform: tone.waveform,
      resonance: shape.shapedResonance,
      cutoffHz: shape.shapedCutoff,
      prominence: tone.prominence,
    };
  });
}

let cases = 0;
let tones = 0;
for (const { value: presetId } of mod.WAVE_SOUND_PRESETS) {
  for (const isSector of [false, true]) {
    for (const productVolume of [0, 0.31]) {
      const args = {
        presetId,
        playbackFreqHz: isSector ? 523.251130601 : 440,
        productVolume,
        runtimeVolume: productVolume,
        isSector,
        waveGradient: neutralGradient,
        swellBlend: 0.62,
        overtonesEnabled: true,
        overtoneAmounts: { [overtoneLabel]: 0.57 },
        overtoneWaveform: 'triangle',
        overtoneMode: 'direct',
        overtoneGlobalLevel: 0.83,
      };
      const direct = mod.resolveWaveStarterDirectCorePlan(args);
      assert.equal(direct.ok, true, `${presetId} sector=${isSector} volume=${productVolume} must be representable`);
      const legacy = legacyCompiledTones(args);
      assert.deepEqual(direct.plan.tones, legacy, `${presetId} sector=${isSector} volume=${productVolume}: direct-core must equal Legacy compiler + gradient shape`);
      if (productVolume === 0) {
        assert(legacy.every((tone) => tone.gain === 0), `${presetId}: zero product volume must stay silent`);
      }
      cases += 1;
      tones += legacy.length;
    }
  }
}

console.log(JSON.stringify({ pass: true, presets: mod.WAVE_SOUND_PRESETS.length, cases, toneInstances: tones }));
