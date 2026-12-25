// Regenerates the frozen voice reference from a pristine engine file.
//   node tools/audio/make-entrophon-golden.mjs <path-to-R19-xensonarMicrotonalSoundEngine.ts>
// The fixture stores one sha256 per (config, surface, frequency, argument set) case so the
// default-neutrality test can prove that default settings still resolve bit-identically.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import path from 'node:path';

export const GOLDEN_FREQS = [27.5, 55, 98, 196, 261.63, 440, 880, 1760, 5000];
export const GOLDEN_ARGS = [{}, { filterFreq: 1800, filterQ: 3 }, { detuneCents: 21, unison: 5, waveform: 'triangle' },
  { rootFreq: 110, tuningId: '19edo', tuningStrength: 0.5 }];
export const GOLDEN_SURFACES = ['wave', 'particle', 'spectral'];
export const CUSTOM_WAVE = { waveform: 'square', detune: 31, unison: 5, filterFreqBase: 900, filterResonance: 11, filterEnvAmount: 1.2,
  colorAmount: 0.4, distortion: 0.2, foldAmount: 1.1, delayAmount: 0.6, volume: 1.3 };
export const ORIGINAL_CONFIG_KEYS = ['enabled', 'engineAmount', 'rootFreq', 'tuningId', 'tuningStrength', 'waveform', 'detune', 'unison', 'attack',
  'decay', 'sustain', 'release', 'pitchBend', 'pitchBendTime', 'filterType', 'filterFreqBase', 'filterResonance', 'filterEnvAmount', 'filterDecay',
  'delayAmount', 'reverbAmount', 'distortion', 'colorAmount', 'foldAmount', 'volume'];

export async function loadEngine(file) {
  const out = await build({ entryPoints: [path.resolve(file)], bundle: true, write: false, format: 'esm', platform: 'browser' });
  return import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
}
export function hashSpec(spec) {
  const { config, ...rest } = spec;
  const cfg = Object.fromEntries(ORIGINAL_CONFIG_KEYS.map(k => [k, config[k]]));
  return createHash('sha256').update(JSON.stringify({ rest, cfg })).digest('hex').slice(0, 24);
}
export function goldenCases(engine) {
  const out = {};
  for (const [label, patch] of [['default', null], ['custom', CUSTOM_WAVE]]) {
    engine.resetEntrophonSoundConfig();
    if (patch) engine.setEntrophonSurfaceSoundConfig('wave', patch);
    for (const surface of GOLDEN_SURFACES) for (const freq of GOLDEN_FREQS) GOLDEN_ARGS.forEach((args, i) => {
      out[`${label}|${surface}|${freq}|${i}`] = hashSpec(engine.resolveXensonarMicrotonalVoice({ surface, freq, ...args }));
    });
  }
  engine.resetEntrophonSoundConfig();
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const engine = await loadEngine(process.argv[2]);
  const cases = goldenCases(engine);
  writeFileSync(new URL('./fixtures/entrophon-r19-voice-golden.json', import.meta.url), JSON.stringify(cases, null, 0) + '\n');
  console.log('golden cases:', Object.keys(cases).length);
}
