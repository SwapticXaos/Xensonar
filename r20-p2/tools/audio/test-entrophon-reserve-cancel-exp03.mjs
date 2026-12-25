import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { installAudioClock } from './c11-host-test-harness.mjs';

// Instrument only the test bundle. Production gets no observer, array or event stream.
const result = await build({ stdin: { contents: `
 export { useBrowserEntrophonImplant } from './src/features/xensonar/browserImplant/useBrowserEntrophonImplant';
 export { playScheduledToneWithLifecycle } from './src/features/xensonar/audio/scheduledTonePlaybackBoundary';
 export { createTransientRuntime } from './src/features/resonance/transientRuntime';
 export { setEntrophonSurfaceSoundConfig } from './src/core/audio/xensonarMicrotonalSoundEngine';
 export { buildWaveStarterPresetToneSpecs } from './src/features/xensonar/audio/waveStarterPresetTonePlan';
 export { getWaveTransientDemand } from './src/features/xensonar/rooms/transientDemandProfiles';
 `, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser',
 define: { 'import.meta.env.VITE_XENSONAR_BROWSER_IMPLANT_DEFAULT': '"1"' }, plugins: [{ name: 'test-only-observer', setup(b) {
  b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'lifecycle' }));
  b.onLoad({ filter: /.*/, namespace: 'lifecycle' }, () => ({ contents: `export const useRef=v=>({current:v}); export const useCallback=f=>f; export const useState=v=>[typeof v==='function'?v():v,()=>{}]; export const useEffect=f=>globalThis.__mounts.push(f); export const useMemo=f=>f();`, loader: 'js' }));
  b.onLoad({ filter: /liveMasterBusRuntimeBoundary\.ts$/ }, () => ({ contents: 'export const getLiveMasterBusRuntime=ctx=>ctx.destination;', loader: 'ts' }));
  b.onLoad({ filter: /browserC11Host\.ts$/ }, args => {
   let contents = fs.readFileSync(args.path, 'utf8');
   contents = contents.replace('this.caps = detectBrowserAudioCapabilities(context);', 'globalThis.__host=this; this.caps = detectBrowserAudioCapabilities(context);');
   contents = contents.replace('this.building++; this.quantumBuilds++; return true;', 'globalThis.__counts.reserved++; this.building++; this.quantumBuilds++; return true;');
   contents = contents.replace('this.building--;this.releaseReservation(slot, ReleaseReason.Cancel);', 'globalThis.__counts.cancelled++;this.building--;this.releaseReservation(slot, ReleaseReason.Cancel);');
   return { contents, loader: 'ts', resolveDir: path.dirname(args.path) };
  });
  b.onLoad({ filter: /scheduledTonePlaybackBoundary\.ts$/ }, args => ({
   contents: fs.readFileSync(args.path, 'utf8').replaceAll('if (!isAudioEventValid(deps.ctx, validityStartTimeSec, effectiveMaxLatenessSec)) {', 'if (!isAudioEventValid(deps.ctx, validityStartTimeSec, effectiveMaxLatenessSec)) { globalThis.__counts.staleAfterReserve++;'),
   loader: 'ts', resolveDir: path.dirname(args.path),
  }));
 }}] });
const m = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'));
const rows = [];
for (const sab of [false, true]) for (const scenario of [
 { name: 'calm-triad', gestures: 3, intensity: .8, pressure: 0 },
 { name: 'quiet-triad', gestures: 3, intensity: .3, pressure: 0 },
 { name: 'dense-quiet', gestures: 12, intensity: .3, pressure: 0 },
 { name: 'medium-pressure', gestures: 3, intensity: .8, pressure: .75 },
 { name: 'hard-pressure', gestures: 3, intensity: .8, pressure: 1 },
 { name: 'source-cap', gestures: 3, intensity: .8, pressure: 0, waveCap: 1 },
 { name: 'global-cap', gestures: 3, intensity: .8, pressure: 0, hardLimit: 1 },
 { name: 'stale-input', gestures: 3, intensity: .8, pressure: 0, stale: true },
 { name: 'deadline-after-reserve', gestures: 3, intensity: .8, pressure: 0, stallAfterReserve: true },
]) {
 const rig = installAudioClock({ sab });
 globalThis.__mounts = []; globalThis.__counts = { reserved: 0, cancelled: 0, staleAfterReserve: 0 };
 m.setEntrophonSurfaceSoundConfig('wave', { enabled: true, engineAmount: 1, unison: 4, colorAmount: .4, delayAmount: .2 });
 m.useBrowserEntrophonImplant({ audioCtx: rig.ctx, liveMasterBusRuntimeRefs: {} });
 const cleanups = globalThis.__mounts.map(f => f()).filter(Boolean);
 for (let i = 0; i < 200 && !(rig.instances[0]?.processor.ready && !rig.instances[0].processor.muted); i++) await new Promise(r => setTimeout(r, 5));
 assert(rig.instances[0]?.processor.ready);
 const rt = m.createTransientRuntime({ hardLimit: scenario.hardLimit ?? 84, perSourceHard: { wave: scenario.waveCap ?? 22 }, sourceMinOccupancyMs: { wave: 24 }, getExternalPressureBias: () => scenario.pressure });
 const rejects = { planCap: 0, prominence: 0, globalCap: 0, sourceCap: 0, other: 0 };
 const wrapped = { ...rt, admitVoice(plan, prominence = 1) {
  const s = rt.getSnapshot();
  const reason = s.activeVoices >= s.hardLimit ? 'globalCap' : s.bySource.wave >= (scenario.waveCap ?? 22) ? 'sourceCap' : plan.admitted >= plan.maxVoices ? 'planCap' : prominence < (plan.load >= .86 ? .72 : plan.load >= .66 ? .38 : .12) && plan.admitted > 0 ? 'prominence' : 'other';
  const handle = rt.admitVoice(plan, prominence); if (!handle) rejects[reason]++;
  if (scenario.stallAfterReserve) rig.realm.currentFrame += 1440;
  return handle;
 } };
 const deps = { ctx: rig.ctx, activeScheduledTonesRef: { current: [] }, transientRuntime: wrapped, getMainOutput: () => { throw new Error('unexpected legacy ownership'); }, silentHotPathSources: { wave: true } };
 let calls = 0;
 for (let gesture = 0; gesture < scenario.gestures; gesture++) {
  const plan = rt.beginEvent('wave', m.getWaveTransientDemand('tape_halo'), scenario.intensity);
  for (const tone of m.buildWaveStarterPresetToneSpecs('tape_halo', { isSector: false })) {
   calls++;
   m.playScheduledToneWithLifecycle(deps, { freq: 440 * tone.freqMul, offset: tone.delay, dur: tone.duration, type: tone.waveform, volume: scenario.intensity * tone.gainMul, q: tone.resonance, cutoff: tone.cutoffHz,
    options: { source: 'wave', plan, prominence: tone.prominence, intendedStartTimeSec: rig.ctx.currentTime + tone.delay - (scenario.stale ? .021 : 0) } });
  }
 }
 const host = globalThis.__host, before = host.diagnosticSnapshot(), counts = { ...globalThis.__counts };
 assert.equal(before.reservations, rt.getSnapshot().executionHandles, 'each submitted body has exactly one execution owner');
 assert.equal(counts.cancelled, Object.values(rejects).reduce((a, b) => a + b, 0) + counts.staleAfterReserve, 'cancel provenance is exhaustive');
 await rig.pump();
 let nonzero = 0;
 for (let q = 0; q < 1200; q++) { await rig.render(); nonzero += rig.instances[0].outputs[0][0].some(v => v !== 0) ? 1 : 0; }
 assert.equal(host.diagnosticSnapshot().reservations, 0, 'all reservations end or reject');
 await new Promise(r => setTimeout(r, 26));
 assert.equal(rt.getSnapshot().activeVoices, 0, 'all policy/execution handles released after the unchanged 24ms callback floor');
 rows.push({ transport: sab ? 'SAB' : 'MessagePort', scenario: scenario.name, gestures: scenario.gestures, calls, ...counts, rejectionProvenance: rejects, producerRejects: before.producerRejectReasons, submitted: before.submitted, nonzeroBlocks: nonzero, reservationsAfter: 0 });
 for (const f of cleanups) f(); rt.reset(); await rig.pump();
}
console.log(JSON.stringify({ pass: true, proof: 'actual product boundary, TransientRuntime, C11 host/transports/processor/WASM with model clock; test-only aggregate instrumentation', physicalAudio: false, rows }, null, 2));
