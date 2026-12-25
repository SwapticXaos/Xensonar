import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Real emitter + real policy. The AudioNode shell and scheduled renderer are
// deliberately inert: this measures musical admissions, never physical DSP cost.
const result = await build({ stdin: { contents: `
 export { emitWaveStarterAttack } from './src/features/xensonar/audio/waveStarterEmitAttackBoundary';
 export { createTransientRuntime } from './src/features/resonance/transientRuntime';
 export { getWaveTransientDemand } from './src/features/xensonar/rooms/transientDemandProfiles';
 export { getWaveStarterPresetRenderDemand } from './src/features/xensonar/audio/waveStarterPresetTonePlan';
 export { WAVE_SOUND_PRESETS } from './src/features/xensonar/domain/instrumentData';
 export { setEntrophonSurfaceSoundConfig, estimateEntrophonWaveVoiceDemand } from './src/core/audio/xensonarMicrotonalSoundEngine';
 `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const m = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
const noop = () => {};
const param = () => ({ value: 0, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop, setTargetAtTime: noop });
function node() { return { connect: noop, disconnect: noop, start: noop, stop: noop, frequency: param(), detune: param(), gain: param(), Q: param() }; }

export function runAttack({ preset, enabled, intensity = .3, pressure = 0, direct = true, hardLimit = 84, sourceCap = 22, seedGlobal = 0, seedWave = 0 }) {
 m.setEntrophonSurfaceSoundConfig('wave', { enabled, engineAmount: 1, unison: 4, colorAmount: .4, delayAmount: .2 });
 const rt = m.createTransientRuntime({ hardLimit, perSourceHard: { wave: sourceCap, other: 100 }, getExternalPressureBias: () => pressure });
 const seed = rt.beginEvent('other', seedGlobal, 1);
 for (let i = 0; i < seedGlobal; i++) assert(rt.admitVoice(seed));
 const waveSeed = rt.beginEvent('wave', seedWave, 1);
 for (let i = 0; i < seedWave; i++) assert(rt.admitVoice(waveSeed));
 const baseline = rt.getSnapshot().activeVoices;
 let plan, attempts = 0, bodies = 0;
 const handles = [], active = { current: [] };
 const ctx = { currentTime: 1, state: 'running', sampleRate: 48000, createOscillator: node, createBiquadFilter: node, createGain: node, createWaveShaper: node };
 m.emitWaveStarterAttack({ ctx, baseFreq: 440, isSector: false, options: { legacy9061DirectGate: direct },
  runtime: { enabled: true, preset, volume: intensity }, cursor: { cursorX: 0, cursorY: 0 },
  nexusSound: { waveTimbreGradientEnabled: false, waveTimbreGradientX: 'none', waveVolumeGradientEnabled: false, waveVolumeGradientX: 'none', waveOvertonesEnabled: false, waveOvertones: {}, waveOvertoneWaveform: 'sine', waveOvertoneMode: 'direct' },
  fxRoutes: { ensureCollectiveMemoryFx: noop, ensurePsychedelicSpiralDevice: noop, ensureTransientDriveDevice: noop, ensureEnterHoldPsyFxDevice: noop, ensureSchwarmdeuterDevice: noop, ensureMyzelPostFxRouter: noop },
  fxTargets: {}, octaveHeld: false, swellBlend: 0, heldLong: false, activeScheduledTonesRef: active, transientRuntime: rt,
  beginTransientEvent: (...args) => (plan = rt.beginEvent(...args)), getWaveOutput: node, primeMyzelFromY: noop,
  playScheduledTone: (...args) => { attempts++; const h = rt.admitVoice(args[8].plan, args[8].prominence); if (h) handles.push(h); return !!h; },
  triggerBodyExciter: (_p, _f, _g, options) => { if (options.acquireVoice) { const lease = options.acquireVoice(); if (lease) { bodies++; lease.release(); } } }, enqueueOvertoneArp: noop,
 });
 const admitted = handles.length + active.current.length;
 const occupancy = rt.getSnapshot().activeVoices - baseline;
 for (const h of handles) rt.releaseVoice(h);
 for (const h of active.current) h.osc.onended();
 assert.equal(rt.getSnapshot().activeVoices, baseline, 'all execution leases release exactly once');
 const row = { preset, enabled, direct, intensity, pressure, requested: plan?.requestedVoices, max: plan?.maxVoices, admitted, occupancy, attempts, bodies };
 rt.reset(); return row;
}

const failures = [], rows = [];
function check(label, fn) { try { fn(); } catch (e) { failures.push({ label, error: e.message }); } }
for (const { value: preset } of m.WAVE_SOUND_PRESETS) {
 check(`${preset} real musical demand`, () => assert.equal(m.getWaveTransientDemand(preset), m.getWaveStarterPresetRenderDemand(preset).voices));
 for (const intensity of [.3, .8]) for (const pressure of [0, .75, 1]) {
  const classic = runAttack({ preset, enabled: false, intensity, pressure });
  const entrophon = runAttack({ preset, enabled: true, intensity, pressure }); rows.push(classic, entrophon);
  check(`${preset} ${intensity}/${pressure} backend-independent demand`, () => assert.equal(entrophon.requested, classic.requested));
  check(`${preset} ${intensity}/${pressure} backend-independent admissions`, () => assert.equal(entrophon.admitted, classic.admitted));
  check(`${preset} occupancy is musical`, () => assert.equal(entrophon.occupancy, entrophon.admitted));
 }
}
for (const enabled of [false, true]) {
 check(`dust_pulse high intensity ${enabled}`, () => assert.equal(runAttack({ preset: 'dust_pulse', enabled, intensity: .8 }).admitted, 3));
 check(`tape_halo low intensity ${enabled}`, () => assert.equal(runAttack({ preset: 'tape_halo', enabled }).admitted, 2));
 check(`source hard cap ${enabled}`, () => assert.equal(runAttack({ preset: 'tape_halo', enabled, sourceCap: 2, seedWave: 1 }).admitted, 1));
 check(`global hard cap ${enabled}`, () => assert.equal(runAttack({ preset: 'tape_halo', enabled, hardLimit: 3, seedGlobal: 2 }).admitted, 1));
 check(`closed source gate ${enabled}`, () => assert.equal(runAttack({ preset: 'tape_halo', enabled, sourceCap: 1, seedWave: 1 }).admitted, 0));
 const richOff = runAttack({ preset: 'tape_halo', enabled: false, direct: false });
 const richOn = runAttack({ preset: 'tape_halo', enabled: true, direct: false });
 check('rich lane preserves body demand without DSP multiplication', () => assert.equal(richOn.requested, richOff.requested));
}
// Explicitly falsify the historical cost interpretation independently of emitter.
const rt = m.createTransientRuntime();
m.setEntrophonSurfaceSoundConfig('wave', { enabled: true });
const dsp = m.estimateEntrophonWaveVoiceDemand();
const p = rt.beginEvent('wave', Math.ceil(3 * dsp.requestedVoiceMultiplier), .3);
const h = rt.admitVoice(p);
assert.equal(rt.getSnapshot().activeVoices, 1);
rt.releaseVoice(h); rt.reset();
console.log(JSON.stringify({ pass: !failures.length, proof: 'actual emitter and TransientRuntime, inert renderer shell', physicalAudio: false, dspEstimate: dsp, historicalWeightedDemand: p.requestedVoices, historicalSingleAdmissionOccupancy: 1, cases: rows.length, rows, failures }, null, 2));
if (failures.length) process.exitCode = 1;
