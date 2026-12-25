import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const scheduled = fs.readFileSync('src/features/xensonar/audio/scheduledTonePlaybackBoundary.ts', 'utf8') + '\n' + fs.readFileSync('src/features/xensonar/audio/entrophonWaveAdmission.ts', 'utf8');
const engine = fs.readFileSync('src/core/audio/xensonarMicrotonalSoundEngine.ts', 'utf8');
const behavioral = spawnSync(process.execPath, ['tools/audio/test-wave-admission-semantics-exp03.mjs'], { encoding: 'utf8' });

const requirements = [
  ['active Entrophon cost tracker', scheduled.includes('activeEntrophonWaveVoiceCost')],
  ['runtime cost projection', scheduled.includes('estimateEntrophonWaveRuntimeCost')],
  ['oscillator simplification under pressure', scheduled.includes('chooseEntrophonOscillatorFrequencies')],
  ['actual oscillator starts recorded', scheduled.includes('"oscillator-start", voiceOscs.length')],
  ['Entrophon wave pressure telemetry not silenced', scheduled.includes('forcePressureTelemetry') && scheduled.includes('&& !forcePressureTelemetry')],
  ['Entrophon demand estimate exported', engine.includes('estimateEntrophonWaveVoiceDemand')],
  ['musical admission behavior (real emitter + runtime)', behavioral.status === 0],
  ['duplicate spectral tuningStrength removed', (engine.match(/tuningStrength: 0\.98/g) ?? []).length === 1],
];
const failed = requirements.filter(([, ok]) => !ok);
const output = {
  ok: failed.length === 0,
  contract: 'Musical partial/body admissions are independent of Entrophon DSP fanout. Backend cost owners retain oscillator/unison/color/delay protection and the direct first edge.',
  requirements: Object.fromEntries(requirements),
};
console.log(JSON.stringify(output, null, 2));
if (failed.length) process.exit(1);
