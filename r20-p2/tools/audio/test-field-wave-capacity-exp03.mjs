import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Real producer/gesture/field/particle functions. Work counts are model evidence,
// not browser timing, DSP deadline or physical audio qualification.
const bundle = await build({ stdin: { contents: `
 export { pushResonanceRippleLaunch, pushResonanceSectorPulseLaunch } from './src/features/xensonar/rooms/resonanceWaveLaunchActions';
 export { runEnterWaveHotkeyGesture } from './src/features/xensonar/input/enterWaveHotkeyGestureBoundary';
 export { runNexusRippleGesture, runNexusDirectedPulseGesture } from './src/features/xensonar/rooms/nexusRippleGestureBoundary';
 export { createLiveGestureStartGate } from './src/features/xensonar/audio/liveGestureStartGate';
 export { createResonanceNexusFieldFrameKernel } from './src/features/xensonar/rooms/resonanceNexusFieldFrame';
 export { createResonanceFieldStepClockState } from './src/features/xensonar/rooms/resonanceFieldStepClock';
 export { advanceResonanceParticleSimulationLane } from './src/features/xensonar/rooms/resonanceParticleSimulationLane';
 `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const m = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
let failures = 0;
function check(name, fn) { try { fn(); console.log('PASS', name); } catch (e) { failures++; console.error('FAIL', name, e.message); } }
const clampValue = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function rig() {
 const refs = { cursorX: 10000, cursorY: 0, ripples: [], sectorPulses: [] };
 const counts = { marked: 0, audioCalls: 0, audioAccepted: 0, held: 0 };
 const gate = m.createLiveGestureStartGate(); let audioNow = 1;
 const runtime = { refs, nexusActive: true, params: { waveRadius: 1, waveDecay: 'linear' },
  baseWaveMaxRadius: 1000, clampValue, freqFromY: y => 220 + y,
  markWaveLaunch: () => counts.marked++, playWaveStartSound: freq => {
   counts.audioCalls++; counts.lastAudioFreq = freq;
   if (gate.tryStart('wave', audioNow, 0, true)) counts.audioAccepted++;
  }, resolvePlayAudio: ({ cursorY }) => { counts.held++; counts.lastHoldCursor = cursorY; return true; } };
 const args = { refs, waveRadius: 1, waveDecay: 'linear', baseWaveMaxRadius: 1000, clampValue };
 return { refs, counts, runtime, args, setAudioNow: t => { audioNow = t; } };
}
function expireOne(r) {
 r.refs.ripples[0].life = 0;
 m.createResonanceNexusFieldFrameKernel({ ctx: {}, state: r.refs,
  clockState: m.createResonanceFieldStepClockState(), frameNowMs: 16 }).advanceFieldWaveStep(0);
}
check('ordinary geometry and launch payload unchanged', () => {
 const r = rig(); r.refs.cursorY = 123;
 const result = m.pushResonanceRippleLaunch({ ...r.args, waveRadius: 9, waveDecay: 'linear', direction: 'left' });
 assert.deepEqual(result, { cursorX: 10000, cursorY: 123, isSector: false, direction: 'left' });
 const wave = r.refs.ripples[0];
 assert.equal(wave.maxRadius, 2200); assert.equal(wave.radius, 0); assert.equal(wave.life, 1);
 assert.equal(wave.timeLocked, true); assert.equal(wave.decay, 'linear'); assert.deepEqual(wave.hitAgents, []);
});
for (const kind of ['enter', 'pointer']) check(`bounded ${kind} rings retain direct attack and existing identities`, () => {
 const r = rig();
 const run = () => kind === 'enter' ? m.runEnterWaveHotkeyGesture(r.runtime) : m.runNexusRippleGesture(r.runtime);
 for (let i = 0; i < 32; i++) run();
 const original = r.refs.ripples.slice();
 for (let i = 32; i < 1000; i++) { r.refs.cursorY = i; run(); }
 assert.equal(r.refs.ripples.length, 32);
 assert(r.refs.ripples.every((wave, i) => wave === original[i]));
 assert.equal(r.counts.marked, 1000); assert.equal(r.counts.audioCalls, 1000); assert.equal(r.counts.audioAccepted, 8);
 assert.equal(r.counts.lastAudioFreq, 1219);
 if (kind === 'enter') { assert.equal(r.counts.held, 1000); assert.equal(r.counts.lastHoldCursor, 999); }
});
check('audio-suppressed held Enter still has bounded secondary field', () => {
 const r = rig(); r.runtime.resolvePlayAudio = () => { r.counts.held++; return false; };
 for (let i = 0; i < 1000; i++) m.runEnterWaveHotkeyGesture(r.runtime);
 assert.equal(r.refs.ripples.length, 32); assert.equal(r.counts.audioCalls, 0);
 assert.equal(r.counts.marked, 1000); assert.equal(r.counts.held, 1000);
});
check('separate sector slots preserve older objects and current direct payload', () => {
 const r = rig();
 for (let i = 0; i < 32; i++) m.pushResonanceRippleLaunch(r.args);
 for (let i = 0; i < 18; i++) m.runNexusDirectedPulseGesture(r.runtime, 'right');
 const original = r.refs.sectorPulses.slice();
 for (let i = 18; i < 1000; i++) m.runNexusDirectedPulseGesture(r.runtime, 'left');
 assert.equal(r.refs.ripples.length, 32); assert.equal(r.refs.sectorPulses.length, 18);
 assert(r.refs.sectorPulses.every((wave, i) => wave === original[i]));
 r.refs.cursorY = 87;
 assert.deepEqual(m.runNexusDirectedPulseGesture(r.runtime, 'up'), { cursorX: 10000, cursorY: 87, isSector: true, direction: 'up' });
 assert.equal(r.counts.marked, 1001); assert.equal(r.counts.audioCalls, 1001); assert.equal(r.counts.lastAudioFreq, 307);
});
check('full producer skips timestamp, radius clamp and array push', () => {
 const r = rig();
 for (let i = 0; i < 32; i++) m.pushResonanceRippleLaunch(r.args);
 for (let i = 0; i < 18; i++) m.pushResonanceSectorPulseLaunch({ ...r.args, direction: 'right' });
 let clock = 0, clamp = 0, push = 0;
 const originalPerformance = globalThis.performance;
 globalThis.performance = { now: () => { clock++; return 1; } };
 r.refs.ripples.push = r.refs.sectorPulses.push = () => { push++; throw new Error('saturated field grew'); };
 const args = { ...r.args, clampValue: () => { clamp++; throw new Error('saturated radius resolved'); } };
 try {
  for (let i = 0; i < 1000; i++) {
   m.pushResonanceRippleLaunch(args); m.pushResonanceSectorPulseLaunch({ ...args, direction: 'right' });
  }
  assert.deepEqual({ clock, clamp, push }, { clock: 0, clamp: 0, push: 0 });
 } finally { globalThis.performance = originalPerformance; }
});
check('optional sector limits cannot bypass safety and normalize exceptional numbers', () => {
 for (const [maxSectorPulses, expected] of [[999, 18], [Infinity, 18], [NaN, 18], [-Infinity, 0], [-1, 0], [0, 0], [.9, 0], [2.9, 2]]) {
  const r = rig();
  for (let i = 0; i < 100; i++) m.pushResonanceSectorPulseLaunch({ ...r.args, direction: 'right', maxSectorPulses });
  assert.equal(r.refs.sectorPulses.length, expected, `max=${maxSectorPulses}`);
 }
});
check('normal field expiry opens only a fresh current request, no replay', () => {
 const r = rig();
 for (let i = 0; i < 1000; i++) m.runEnterWaveHotkeyGesture(r.runtime);
 assert.equal(r.refs.ripples.length, 32);
 expireOne(r); assert.equal(r.refs.ripples.length, 31);
 r.refs.cursorX = 123; r.refs.cursorY = 456; r.setAudioNow(1.0321);
 m.runEnterWaveHotkeyGesture(r.runtime);
 assert.equal(r.refs.ripples.length, 32); assert.equal(r.refs.ripples.at(-1).x, 123); assert.equal(r.refs.ripples.at(-1).y, 456);
 assert.equal(r.counts.audioAccepted, 9); assert.equal(r.counts.lastAudioFreq, 676);
});
check('dropped field wave creates no later particle intent; accepted crossing still does', () => {
 const r = rig();
 for (let i = 0; i < 32; i++) m.pushResonanceRippleLaunch(r.args);
 r.refs.cursorX = 50; m.runEnterWaveHotkeyGesture(r.runtime);
 // Advance the new launch through a controlled shell crossing if the producer
 // wrongly admitted it. Older distant waves cannot generate this collision.
 for (const wave of r.refs.ripples) if (wave.x === 50) { wave.radius = 50; wave.prevRadius = 0; }
 const state = { ...r.refs, agents: [{ x: 100, y: 0, vx: 0, vy: 0, ratio: 1, lastHit: -10000, history: [] }], impactRipples: [], wobble: 0 };
 let intents = 0;
 const simulate = () => m.advanceResonanceParticleSimulationLane({ state,
  params: { particleSystem: 'ji', particleVolume: .2, agentVolumes: [1], agentEnabled: [true], quantizeOn: false, particleMute: false, echoOn: false },
  frameNowMs: 1000, particleMotionScale: 0, waveMotionScale: 0, baseWaveSpeed: 1, targetFreq: 440,
  installationAttractors: [], fieldWidth: 20000, fieldHeight: 20000, audioNowSec: () => 1, onParticleTone: () => intents++ });
 simulate(); assert.equal(intents, 0);
 expireOne(r); m.runEnterWaveHotkeyGesture(r.runtime);
 const fresh = r.refs.ripples.at(-1); fresh.radius = 50; fresh.prevRadius = 0; state.ripples = r.refs.ripples;
 simulate(); assert.equal(intents, 1);
});
console.log(JSON.stringify({ failures, evidence: 'real source behavior with model clocks; no physical dropout or sound-parity claim' }));
process.exitCode = failures ? 1 : 0;
