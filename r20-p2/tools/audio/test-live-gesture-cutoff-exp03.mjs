import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { build } from 'esbuild';

// Execute the actual App entry function: the fake renderers count work reached.
// Neither this fixture nor its clock measures physical DSP deadline safety.
const baseline = process.env.EXP03_CONTROL_BASELINE;
const read = file => baseline ? execFileSync('git', ['show', `${baseline}:${file}`], { encoding: 'utf8' }) : fs.readFileSync(file, 'utf8');
const oldControl = { name: 'old-control', setup(b) { b.onLoad({ filter: /(?:quantizedCollisionRuntime|useAppNexusAudioActionSurfaceBoundary)\.ts$/ }, ({ path: file }) => baseline ? ({ contents: read(path.relative(process.cwd(), file)), loader: 'ts', resolveDir: path.dirname(file) }) : null); } };
const app = read('src/App.tsx');
const start = app.indexOf('  const playWaveStartSound =');
const end = app.indexOf('\n  const emitWaveStartSound =', start);
const waveFunction = app.slice(start, end).replace('const playWaveStartSound =', 'return ');
const result = await build({ stdin: { contents: `
 export { startQuantizedCollisionRuntime } from './src/features/xensonar/audioTraffic/quantizedCollisionRuntime';
 export { createWaveStarterDirectSafeLane } from './src/features/xensonar/audio/waveStarterDirectSafeLane';
 export { createTransientRuntime } from './src/features/resonance/transientRuntime';
 `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser', plugins: [oldControl] });
const m = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
let failures = 0;
function check(label, fn) { try { fn(); console.log('PASS', label); } catch (e) { failures++; console.error('FAIL', label, e.message); } }
const gateBuild = await build({ entryPoints: ['src/features/xensonar/audio/liveGestureStartGate.ts'], bundle: true, write: false, format: 'esm', platform: 'browser' });
const gateFactory = (await import('data:text/javascript;base64,' + Buffer.from(gateBuild.outputFiles[0].text).toString('base64'))).createLiveGestureStartGate;
const compiled = await build({ stdin: { contents: waveFunction, loader: 'ts' }, write: false });
const makeWave = new Function('requiresModernWaveStarterLane', 'getWaveStarterDirectSafeLane', 'requestWaveStarterLaneAttack', 'getWaveStarterLaneRuntimeBridgeDeps', 'allowLiveGestureStart', 'audioCtxRef', 'audioCtx', 'waveSoundRuntimeRef', compiled.outputFiles[0].text);
for (const modern of [false, true]) check(`early wave gate modern=${modern}`, () => {
 const ctx = { currentTime: 1, state: 'running' }; const gate = gateFactory(); let work = 0;
 const wave = makeWave(() => modern, () => ({ request() { work++; } }), () => work++, () => { work++; return {}; },
   (c, source) => gate.tryStart(source, c.currentTime, 0, true), { current: ctx }, ctx, { current: { enabled: true } });
 for (let i = 0; i < 1000; i++) wave(440, false);
 assert.equal(work, modern ? 16 : 8); // modern: bridge assembly + request, exactly eight attacks.
 ctx.currentTime += .0321; wave(880, false); assert.equal(work, modern ? 18 : 9);
});
check('independent source slots, occupancy rejection and latest event only', () => {
 const g = gateFactory(); let played = [];
 for (let i = 0; i < 1000; i++) if (g.tryStart('particle', 1, 0, true)) played.push(i);
 assert.equal(played.length, 2); assert.deepEqual(played.slice(0, 2), [0, 1]);
 assert(g.tryStart('wave', 1, 0, true)); // particles cannot consume the eight wave slots.
 assert.equal(g.tryStart('wave', 1, 96, true), false);
 assert.equal(g.tryStart('wave', 1, 0, false), false);
 assert.equal(g.tryStart('wave', NaN, 0, true), false);
 played = [];
 if (g.tryStart('particle', 1.0321, 0, true)) played.push('current');
 assert.deepEqual(played, ['current']);
});
check('quantized overflow discarded, musical future events preserved', () => {
 let flush;
 globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, setInterval(fn) { flush = fn; return 1; }, clearInterval() {}, requestAnimationFrame() { return 2; }, cancelAnimationFrame() {} };
 globalThis.requestAnimationFrame = window.requestAnimationFrame; globalThis.cancelAnimationFrame = window.cancelAnimationFrame;
 const ctx = { currentTime: 1 }; const queue = { current: [] };
 const refs = { quantizeAnchorRef: { current: 0 }, nexusRefs: { current: { cursorY: .5, agents: [] } },
   nexusParamsRef: { current: { quantizeOn: true, agentEnabled: [], agentVolumes: [], particleMute: false, particlePreset: 'sine', particleVolume: .2 } },
   waveCollisionQueueRef: queue, particleQuantizeSeenRef: { current: [] }, particleQuantizeRafRef: { current: null }, particleQuantizeTimerRef: { current: null } };
 let played = 0;
 const stop = m.startQuantizedCollisionRuntime({ audioCtx: ctx, room: 'RESONANCE', gridTempoBpm: 120, quantizeGrid: '1/16', refs,
   freqFromY: () => 440, clamp: (v, a, b) => Math.max(a, Math.min(b, v)), playNexusAgentTone: () => played++, getAudioPressureBias: () => 0 });
 const item = (dueTime, i) => ({ dueTime, freq: 440, amp: .2, targetKind: 'particle', preset: 'sine', sourceKey: `p:${i}` });
 queue.current.push(...Array.from({ length: 14 }, (_, i) => item(1, i)), item(2, 20));
 flush(); assert.equal(played, 8); assert.equal(queue.current.length, 1);
 ctx.currentTime = 1.04; flush(); assert.equal(played, 8); assert.equal(queue.current[0].dueTime, 2);
 ctx.currentTime = 2; flush(); assert.equal(played, 9); assert.equal(queue.current.length, 0); stop();
});
const particleBundle = await build({ entryPoints: ['src/features/xensonar/audio/useAppNexusAudioActionSurfaceBoundary.ts'], bundle: true, write: false, format: 'esm', platform: 'browser',
  plugins: [oldControl, { name: 'react-shell', setup(b) {
    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react-shell', namespace: 'test' }));
    b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: 'export const useMemo = f => f(); export const useRef = x => ({current:x}); export const useEffect = () => {}; export const useCallback = f => f; export const useState = x => [x, () => {}];', loader: 'js' }));
  }}] });
const particle = await import('data:text/javascript;base64,' + Buffer.from(particleBundle.outputFiles[0].text).toString('base64'));
check('particle cut before preset, sample, FX, body and plan construction', () => {
 const untouched = () => { throw new Error('work reached after full gate'); };
 const actions = particle.useAppNexusAudioActionSurfaceBoundary({ getAudioCtx: () => ({ currentTime: 1 }), allowSecondaryStart: () => false,
   refucktorAudioGuardRef: { current: {} }, particleRuntime: { getParticlePreset: untouched, getParticleGradientX: untouched, getParticleGradientY: untouched, getParticleSampleProfileMode: untouched } });
 for (const source of ['particle', 'resident', 'preview']) for (let i = 0; i < 1000; i++) actions.playNexusAgentTone(440, .2, undefined, undefined, undefined, undefined, source);
});
check('existing source occupancy cut and release reopen immediately', () => {
 const rt = m.createTransientRuntime({ perSourceHard: { wave: 1 }, sourceMinOccupancyMs: { wave: 0 } });
 const plan = rt.beginEvent('wave', 1, 1), voice = rt.admitVoice(plan); assert(voice);
 const g = gateFactory(); assert.equal(g.tryStart('wave', 1, 0, rt.canAdmitVoice('wave')), false);
 rt.releaseVoice(voice); assert(g.tryStart('wave', 1, 0, rt.canAdmitVoice('wave')));
});
console.log(JSON.stringify({ failures, evidence: 'production control paths with renderer/timer shells; no physical audio evidence' }));
process.exitCode = failures ? 1 : 0;
