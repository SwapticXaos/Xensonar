import assert from 'node:assert/strict';
import path from 'node:path';
import { build } from 'esbuild';

const entry = `
export * from './src/core/audio/paramWriteGate';
export * from './src/features/resonance/psychedelicSpiralDevice';
export * from './src/features/resonance/transientDriveDevice';
export * from './src/features/resonance/schwarmdeuter/audio';
export * from './src/features/xensonar/audio/fxRouteActivity';`;
const out = await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const m = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const { setTargetGated, assignValueGated, setValueAtTimeGated, setParamWriteGateEnabled, getParamWriteGateStats, resetParamWriteGateStats,
  PARAM_GATE_REFRESH_SECONDS, createPsychedelicSpiralDevice, createTransientDriveDevice, updateTransientDriveDevice,
  parkTransientDriveDevice, closeFxSends, setFxSendLevel } = m;

// ---- analytic AudioParam model: setTarget segments are exponential and memoryless -------------
function makeParam(ctx, id) {
  const p = { id, segs: [{ t0: 0, v0: 0, target: 0, tau: 1 }], native: 0, _value: 0 };
  const at = t => { let s = p.segs[0]; for (const x of p.segs) if (x.t0 <= t) s = x; return s.target + (s.v0 - s.target) * (s.tau > 0 ? Math.exp(-(t - s.t0) / s.tau) : 0); };
  p.at = at;
  p.cancelScheduledValues = () => { p.native++; };
  p.setTargetAtTime = (value, t, tau) => { if (!Number.isFinite(value)) throw new TypeError('non-finite'); p.native++; p.segs.push({ t0: t, v0: at(t), target: value, tau }); };
  p.setValueAtTime = (value, t) => { p.native++; p.segs.push({ t0: t, v0: value, target: value, tau: 1 }); };
  Object.defineProperty(p, 'value', { get: () => p._value, set: v => { p.native++; p._value = v; p.segs.push({ t0: ctx.currentTime, v0: v, target: v, tau: 1 }); } });
  return p;
}
function makeContext() {
  const ctx = { currentTime: 1, sampleRate: 48000, params: [], nodes: 0 };
  const node = () => { const id = ctx.nodes++; const params = {};
    return new Proxy({ connect: x => x, disconnect() {}, start() {}, stop() {}, context: ctx, fftSize: 256, frequencyBinCount: 128,
    getByteFrequencyData: a => a.fill(12), getByteTimeDomainData: a => a.fill(128), getFloatTimeDomainData: a => a.fill(0), getFloatFrequencyData: a => a.fill(-90), type: 'lowpass', curve: null, oversample: 'none' }, {
      get(t, k) { if (k in t) return t[k]; if (typeof k !== 'string') return undefined;
        return params[k] ??= (() => { const q = makeParam(ctx, id + '.' + k); ctx.params.push(q); return q; })(); },
      set(t, k, v) { t[k] = v; return true; } }); };
  return new Proxy(ctx, { get(t, k) { if (k in t) return t[k]; if (typeof k === 'string' && k.startsWith('create')) return () => node();
    if (k === 'destination') return t.destination ??= node(); return undefined; }, set(t, k, v) { t[k] = v; return true; } });
}

// ---- 1. gate semantics --------------------------------------------------------------------
{
  setParamWriteGateEnabled(true); resetParamWriteGateStats();
  const ctx = makeContext(); const p = makeParam(ctx, 'a');
  assert.equal(setTargetGated(p, 0.5, 1, 0.03, true), true, 'first write issues');
  assert.equal(setTargetGated(p, 0.5, 1.07, 0.03, true), false, 'identical repeat is skipped');
  assert.equal(setTargetGated(p, 0.5 + 1e-12, 1.14, 0.03, true), true, 'equality is exact: a 1e-12 change is written');
  assert.equal(setTargetGated(p, 0.5 + 1e-12, 1.2, 0.05, true), true, 'a changed time constant is written');
  assert.equal(setTargetGated(p, 0.5 + 1e-12, 1.2 + PARAM_GATE_REFRESH_SECONDS + 0.01, 0.05, true), true, 'safety refresh re-asserts');
  assert.equal(setTargetGated(p, 0.5 + 1e-12, 0.5, 0.05, true), true, 'time going backwards is never treated as redundant');
  const before = p.native; setTargetGated(p, 0.5 + 1e-12, 0.51, 0.05, true);
  assert.equal(p.native, before + 0, 'a skipped write issues neither cancel nor target');
  const bad = makeParam(ctx, 'bad');
  assert.throws(() => setTargetGated(bad, NaN, 1, 0.03), TypeError);
  assert.throws(() => setTargetGated(bad, NaN, 1, 0.03), TypeError, 'a throwing write is not cached');
  const v = makeParam(ctx, 'v');
  assert.equal(assignValueGated(v, 3, 1), true); assert.equal(assignValueGated(v, 3, 1.1), false); assert.equal(assignValueGated(v, 4, 1.2), true);
  assert.equal(setValueAtTimeGated(v, 4, 1.3), true, 'same value via setValueAtTime is a distinct Web Audio operation');
  assert.equal(setValueAtTimeGated(v, 4, 1.4), false, 'same setValueAtTime operation can be deduplicated');
  assert.equal(assignValueGated(v, 4, 1.5), true, 'switching back to direct value assignment is not deduplicated across operation types');
  const t = makeParam(ctx, 'target-kind');
  assert.equal(setTargetGated(t, 0.25, 1.6, 0.04, false), true);
  assert.equal(setTargetGated(t, 0.25, 1.7, 0.04, false), false, 'identical setTarget operation is deduplicated');
  assert.equal(setTargetGated(t, 0.25, 1.8, 0.04, true), true, 'adding cancelScheduledValues changes the operation contract and must issue');
  assert.equal(setTargetGated(t, 0.25, 1.9, 0.04, false), true, 'removing cancelScheduledValues also changes the operation contract and must issue');
  const s = getParamWriteGateStats(); assert.ok(s.skipped >= 4 && s.issued >= 11 && s.refreshed >= 1);
}

// ---- 2. park / wake coherence: the cache must never hide a reopen ----------------------------
{
  setParamWriteGateEnabled(true);
  const ctx = makeContext(); const gain = makeParam(ctx, 'send'); const sends = { drone: { gain } };
  setFxSendLevel(sends.drone, 0.6, 1);                 // ON
  closeFxSends(sends, 1.1);                            // park (shares the cache)
  closeFxSends(sends, 1.2);                            // repeated park is redundant
  setFxSendLevel(sends.drone, 0.6, 1.3);               // wake with the SAME level as before the park
  assert.equal(gain.segs.at(-1).target, 0.6, 'send reopens after park even though the level equals the pre-park level');
  closeFxSends(sends, 1.4);
  assert.equal(gain.segs.at(-1).target, 0, 'send closes again after reopening');
}

// ---- 3. real-device equivalence: gate on vs gate off -------------------------------------------
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function maxTimelineDelta(a, b) {
  assert.equal(a.params.length, b.params.length, 'identical graph construction');
  let worst = 0;
  for (let i = 0; i < a.params.length; i++) for (let t = 1; t < a.currentTime + 0.5; t += 0.005)
    worst = Math.max(worst, Math.abs(a.params[i].at(t) - b.params[i].at(t)));
  return worst;
}
const nativeWrites = ctx => ctx.params.reduce((n, p) => n + p.native, 0);

function runSpiral(enabled, seed) {
  setParamWriteGateEnabled(enabled); resetParamWriteGateStats();
  const ctx = makeContext(); const device = createPsychedelicSpiralDevice(ctx, { enabled: true });
  const rand = rng(seed); const keys = ['drive', 'color', 'motion', 'feedback', 'bloom', 'mix', 'stereoWidth', 'outputGain'];
  const levels = [0.2, 0.5, 0.8]; const cur = { enabled: true, drive: 0.4, color: 0.5, motion: 0.5, feedback: 0.3, bloom: 0.5, mix: 0.4, stereoWidth: 0.7, outputGain: 0.9 };
  for (let tick = 0; tick < 500; tick++) {
    ctx.currentTime += 0.066;
    if (rand() < 0.4) cur[keys[Math.floor(rand() * keys.length)]] = levels[Math.floor(rand() * 3)];
    device.setOptions({ ...cur });
  }
  return { ctx, stats: getParamWriteGateStats() };
}
{
  for (const seed of [1, 7, 42]) {
    const off = runSpiral(false, seed), on = runSpiral(true, seed);
    const delta = maxTimelineDelta(off.ctx, on.ctx);
    assert.ok(delta < 1e-9, `Spiral seed ${seed}: parameter timelines differ by ${delta}`);
    const wOff = nativeWrites(off.ctx), wOn = nativeWrites(on.ctx);
    assert.ok(wOn < wOff * 0.5, `Spiral seed ${seed}: expected at least 50% fewer native writes (${wOn} vs ${wOff})`);
    console.log(`spiral seed ${seed}: native writes ${wOff} -> ${wOn} (${Math.round(100 - 100 * wOn / wOff)}% fewer), max timeline delta ${delta.toExponential(1)}`);
  }
}

function runTransient(enabled, seed) {
  setParamWriteGateEnabled(enabled);
  const ctx = makeContext(); const refs = createTransientDriveDevice(ctx, ctx.destination);
  const rand = rng(seed); const base = { enabled: true, amount: 0.4, tone: 0.5, mix: 0.6, output: 0.8, myzelGate: 0.2, shimmer: 0.1, bodyCoupling: 0.5, bodyFlux: 0.3, bodyTension: 0.3, bodyRoughness: 0.2, resonanceFocus: 0.4 };
  const keys = Object.keys(base).filter(k => k !== 'enabled'); const cur = { ...base };
  for (let tick = 0; tick < 400; tick++) {
    ctx.currentTime += 0.074;
    const r = rand();
    if (r < 0.3) cur[keys[Math.floor(rand() * keys.length)]] = [0.1, 0.5, 0.9][Math.floor(rand() * 3)];
    else if (r < 0.34) cur.enabled = !cur.enabled;             // OFF/ON cycles through park and wake
    updateTransientDriveDevice(refs, ctx.currentTime, { ...cur });
  }
  return ctx;
}
{
  for (const seed of [3, 11]) {
    const off = runTransient(false, seed), on = runTransient(true, seed);
    const delta = maxTimelineDelta(off, on);
    assert.ok(delta < 1e-9, `Transient seed ${seed}: timelines differ by ${delta}`);
    const wOff = nativeWrites(off), wOn = nativeWrites(on);
    assert.ok(wOn < wOff, `Transient seed ${seed}: gate must not add writes`);
    console.log(`transient seed ${seed}: native writes ${wOff} -> ${wOn} (${Math.round(100 - 100 * wOn / wOff)}% fewer), max timeline delta ${delta.toExponential(1)}`);
  }
}
function runSchwarm(enabled, seed) {
  setParamWriteGateEnabled(enabled);
  const ctx = makeContext(); const device = new m.Schwarmdeuter(ctx, { params: { amount: 0.5, bypass: false } });
  const rand = rng(seed); const cur = { amount: 0.5, weave: 0.5, bypass: false };
  for (let tick = 0; tick < 300; tick++) {
    ctx.currentTime += 0.05;
    const r = rand();
    if (r < 0.25) cur.weave = [0.2, 0.5, 0.8][Math.floor(rand() * 3)];
    else if (r < 0.4) cur.amount = [0.2, 0.5, 0.8][Math.floor(rand() * 3)];
    else if (r < 0.45) cur.bypass = !cur.bypass;                // park / wake cycles
    device.setParams({ ...cur });
    device.update({ time: tick * 0.05, dt: 0.05, bounds: { width: 100, height: 100 }, particles: [] });
  }
  return ctx;
}
{
  for (const seed of [5, 9]) {
    const off = runSchwarm(false, seed), on = runSchwarm(true, seed);
    const delta = maxTimelineDelta(off, on);
    assert.ok(delta < 1e-9, `Schwarm seed ${seed}: timelines differ by ${delta}`);
    const wOff = nativeWrites(off), wOn = nativeWrites(on);
    assert.ok(wOn < wOff, `Schwarm seed ${seed}: gate must reduce writes`);
    console.log(`schwarm seed ${seed}: native writes ${wOff} -> ${wOn} (${Math.round(100 - 100 * wOn / wOff)}% fewer), max timeline delta ${delta.toExponential(1)}`);
  }
}
setParamWriteGateEnabled(true);
console.log('test-param-write-gate-r20: PASS');
