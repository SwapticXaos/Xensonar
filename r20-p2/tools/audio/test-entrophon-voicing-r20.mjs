import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { goldenCases, ORIGINAL_CONFIG_KEYS } from './make-entrophon-golden.mjs';

const entry = `
export * from './src/core/audio/xensonarMicrotonalSoundEngine';
export * from './src/core/audio/entrophonSoundPresets';
export { chooseEntrophonOscillatorFrequencies, estimateEntrophonWaveRuntimeCost } from './src/features/xensonar/audio/entrophonWaveAdmission';`;
const bundle = (await build({ stdin: { contents: entry, resolveDir: process.cwd() }, bundle: true, write: false, format: 'esm', platform: 'browser' })).outputFiles[0].text;
let nonce = 0;
const load = () => import('data:text/javascript;base64,' + Buffer.from(bundle + `\n//instance-${nonce++}`).toString('base64'));
const m = await load();
const FREQS = [20, 27.5, 55, 98, 196, 220, 261.63, 440, 880, 1760, 3520, 8000];
const fresh = () => m.resetEntrophonSoundConfig();
const voice = (args = {}) => m.resolveXensonarMicrotonalVoice({ surface: 'wave', ...args });
const cents = (a, b) => 1200 * Math.log2(a / b);
let n = 0; const ok = async (name, fn) => { await fn(); n++; console.log('PASS', name); };

// 1 -------- defaults resolve bit-identically to the frozen R19 behaviour ---------------------------------
await ok('default and customised-legacy configs resolve bit-identically to R19 (216 cases)', () => {
  const golden = JSON.parse(readFileSync(new URL('./fixtures/entrophon-r19-voice-golden.json', import.meta.url), 'utf8'));
  const now = goldenCases(m);
  assert.deepEqual(Object.keys(now), Object.keys(golden));
  const bad = Object.keys(golden).filter(k => golden[k] !== now[k]);
  assert.deepEqual(bad, [], `changed cases: ${bad.slice(0, 5).join(', ')}`);
});
await ok('default signature keeps the R19 shape; new fields extend it only when non-default', () => {
  fresh();
  const base = m.buildEntrophonSoundConfigSignature('wave');
  assert.equal(base.split(':').length, 27); assert.ok(!base.includes('v:'));
  for (const patch of [{ filterKeytrack: 0.3 }, { unisonSpread: 0.3 }, { colorSet: 'bell' }]) {
    fresh(); m.setEntrophonSurfaceSoundConfig('wave', patch);
    assert.notEqual(m.buildEntrophonSoundConfigSignature('wave'), base, JSON.stringify(patch));
  }
  fresh();
});

// 2 -------- key tracking ----------------------------------------------------------------------------------
await ok('key tracking: no-op at the 220 Hz pivot, monotonic in pitch, bounded, survives thinning', () => {
  fresh(); m.setEntrophonSurfaceSoundConfig('wave', { filterFreqBase: 2000, filterKeytrack: 0.6 });
  assert.equal(voice({ freq: 220 }).filterFreq, 2000);
  let last = 0;
  for (const f of FREQS) { const v = voice({ freq: f }); assert.ok(v.filterFreq >= last, `monotonic at ${f}`); assert.ok(v.filterFreq >= 40 && v.filterFreq <= 19000); last = v.filterFreq; }
  assert.ok(Math.abs(voice({ freq: 440 }).filterFreq / 2000 - Math.pow(2, 0.6)) < 1e-9, 'one octave up raises the cutoff by 2^keytrack');
  const thinned = m.chooseEntrophonOscillatorFrequencies(voice({ freq: 440 }), 0.6);
  assert.equal(thinned.baseFreqs.length, 1);
  fresh();
});

// 3 -------- unison fan -------------------------------------------------------------------------------------
await ok('unison fan: count, order and pitch centre are preserved; only the outer voices open up', () => {
  for (const unison of [2, 3, 4, 5, 6]) for (const spread of [0.2, 0.6, 1]) {
    fresh(); m.setEntrophonSurfaceSoundConfig('wave', { unison, detune: 14 });
    const lin = voice({ freq: 330 }).oscillatorFreqs;
    m.setEntrophonSurfaceSoundConfig('wave', { unisonSpread: spread });
    const fan = voice({ freq: 330 });
    const f = fan.oscillatorFreqs; const tuned = fan.tunedFreq;
    assert.equal(f.length, unison);
    for (let i = 1; i < f.length; i++) assert.ok(f[i] > f[i - 1], 'strictly ascending');
    const off = f.map(x => cents(x, tuned));
    const mean = off.reduce((a, b) => a + b, 0) / off.length;
    assert.ok(Math.abs(mean) < 1e-9, `mean detune ${mean} must be zero (unison ${unison}, spread ${spread})`);
    for (let i = 0; i < f.length; i++) assert.ok(Math.abs(off[i] + off[f.length - 1 - i]) < 1e-9, 'mirror symmetric');
    if (unison % 2 === 1) assert.ok(Math.abs(off[(unison - 1) / 2]) < 1e-9, 'odd centre voice stays on the tuned pitch');
    const linOff = lin.map(x => cents(x, tuned));
    assert.ok(Math.abs(off.at(-1)) >= Math.abs(linOff.at(-1)) - 1e-9, 'outer voice is at least as wide');
    assert.ok(Math.abs(off.at(-1)) <= Math.abs(linOff.at(-1)) * 1.8 + 1e-9, 'never wider than 1.8x');
  }
  fresh();
});

// 4 -------- colour partials --------------------------------------------------------------------------------
await ok('colour sets: exactly three finite partials with non-negative gains; default keeps surface ratios', () => {
  for (const surface of ['wave', 'particle', 'spectral']) {
    fresh(); const base = m.resolveXensonarMicrotonalVoice({ surface, freq: 220 });
    for (const colorSet of ['default', 'harmonic', 'sub', 'bell', 'neutral']) {
      m.setEntrophonSurfaceSoundConfig(surface, { colorSet });
      const v = m.resolveXensonarMicrotonalVoice({ surface, freq: 220 });
      assert.equal(v.colorFreqs.length, 3); assert.equal(v.colorGains.length, 3);
      assert.ok(v.colorFreqs.every(x => Number.isFinite(x) && x >= 10 && x <= 24000));
      assert.ok(v.colorGains.every(x => Number.isFinite(x) && x >= 0));
      if (colorSet === 'default') assert.deepEqual([v.colorFreqs, v.colorGains], [base.colorFreqs, base.colorGains]);
      else assert.notDeepEqual(v.colorFreqs, base.colorFreqs);
    }
  }
  fresh();
});
await ok('neutral set uses a true neutral third (350 cents) above the tuned pitch', () => {
  fresh(); m.setEntrophonSurfaceSoundConfig('wave', { colorSet: 'neutral' });
  const v = voice({ freq: 200 }); assert.ok(Math.abs(cents(v.colorFreqs[0], v.tunedFreq) - 350) < 1e-9); fresh();
});

// 5 -------- presets ----------------------------------------------------------------------------------------
const PRESETS = m.ENTROPHON_WAVE_SOUND_PRESETS;
await ok('presets: unique ids, complete patches, never touch pitch, level or engine state', () => {
  assert.ok(PRESETS.length >= 10);
  assert.equal(new Set(PRESETS.map(p => p.id)).size, PRESETS.length);
  const forbidden = ['rootFreq', 'tuningId', 'tuningStrength', 'enabled', 'engineAmount', 'volume'];
  for (const p of PRESETS) {
    assert.deepEqual(Object.keys(p.patch).sort(), [...m.ENTROPHON_PRESET_FIELDS].sort(), `${p.id} must be a complete patch`);
    for (const k of forbidden) assert.ok(!(k in p.patch), `${p.id} must not set ${k}`);
    assert.ok(p.label.length > 0 && p.hint.length > 20, `${p.id} needs label and hint`);
  }
});
await ok('presets: every value survives sanitising unchanged (nothing is silently clamped)', () => {
  for (const p of PRESETS) {
    fresh(); const out = m.applyEntrophonWavePreset(p.id).wave;
    for (const k of m.ENTROPHON_PRESET_FIELDS) assert.equal(out[k], p.patch[k], `${p.id}.${k}`);
    assert.equal(m.matchEntrophonWavePreset(), p.id, `${p.id} is recognised as active`);
  }
  assert.equal(m.applyEntrophonWavePreset('does-not-exist'), null);
  fresh();
});
await ok('presets: standard equals the shipped default voice and customising unmatches', () => {
  fresh(); assert.equal(m.matchEntrophonWavePreset(), 'standard');
  m.setEntrophonSurfaceSoundConfig('wave', { detune: 20 }); assert.equal(m.matchEntrophonWavePreset(), null); fresh();
});
await ok('presets: pitch and level fields stay untouched when a preset is applied', () => {
  fresh(); m.setEntrophonSurfaceSoundConfig('wave', { rootFreq: 123, tuningId: '53edo', tuningStrength: 0.4, volume: 1.4, engineAmount: 0.8 });
  for (const p of PRESETS) {
    const out = m.applyEntrophonWavePreset(p.id).wave;
    assert.deepEqual([out.rootFreq, out.tuningId, out.tuningStrength, out.volume, out.engineAmount], [123, '53edo', 0.4, 1.4, 0.8], p.id);
  }
  fresh();
});
await ok('presets: no preset costs more admission budget than the default voice', () => {
  const baseCost = m.estimateEntrophonPresetVoiceCost(PRESETS[0].patch);
  assert.equal(baseCost, 4 + 3 + 1.35);
  for (const p of PRESETS) {
    const cost = m.estimateEntrophonPresetVoiceCost(p.patch);
    assert.ok(cost <= baseCost + 1e-9, `${p.id} costs ${cost} > ${baseCost}`);
    fresh(); m.applyEntrophonWavePreset(p.id);
    const v = voice({ freq: 196 });
    const live = m.estimateEntrophonWaveRuntimeCost({ oscillatorCount: v.oscillatorFreqs.length + v.colorGains.filter(g => g !== 0).length, delayActive: v.delayAmount > 0.002 });
    assert.ok(live <= baseCost + 1e-9, `${p.id}: live cost ${live}`);
  }
  fresh();
});
await ok('presets: finite, in-range voices over the whole keyboard and under every thinning level', () => {
  for (const p of PRESETS) {
    fresh(); m.applyEntrophonWavePreset(p.id);
    for (const freq of FREQS) {
      const v = voice({ freq });
      assert.ok(v.oscillatorFreqs.every(x => Number.isFinite(x) && x >= 10 && x <= 24000), `${p.id}@${freq} osc`);
      assert.ok(v.colorFreqs.every(x => Number.isFinite(x) && x >= 10 && x <= 24000), `${p.id}@${freq} colour`);
      assert.ok(v.filterFreq >= 40 && v.filterFreq <= 19000 && v.filterQ >= 0.1 && v.filterQ <= 26, `${p.id}@${freq} filter`);
      assert.ok([v.drive, v.attack, v.decay, v.sustain, v.release, ...v.colorGains].every(Number.isFinite), `${p.id}@${freq} scalars`);
      for (const pressure of [0, 0.12, 0.2, 0.34, 0.6, 1.2]) {
        const t = m.chooseEntrophonOscillatorFrequencies(v, pressure);
        assert.ok(t.baseFreqs.length >= 1 && t.baseFreqs.every(x => Number.isFinite(x) && x > 0), `${p.id}@${freq} p${pressure}`);
        const lo = Math.min(...v.oscillatorFreqs) * (1 - 1e-12), hi = Math.max(...v.oscillatorFreqs) * (1 + 1e-12);
        assert.ok(t.baseFreqs.every(x => x >= lo && x <= hi), 'thinning stays inside the fan');
      }
    }
  }
  fresh();
});
await ok('presets: all are sonically distinct (no two share a voicing signature)', () => {
  const sigs = PRESETS.map(p => { fresh(); m.applyEntrophonWavePreset(p.id); return m.buildEntrophonSoundConfigSignature('wave'); });
  assert.equal(new Set(sigs).size, PRESETS.length); fresh();
});

// 6 -------- persistence compatibility ------------------------------------------------------------------------
await ok('configs stored by R19 load with neutral defaults; invalid new values fall back safely', async () => {
  const stored = {}; const defaults = (await load()); // separate instance, no storage yet
  for (const surface of ['wave', 'particle', 'spectral']) {
    const cfg = { ...defaults.ENTROPHON_DEFAULT_SOUND_CONFIG[surface] };
    for (const k of ['filterKeytrack', 'unisonSpread', 'colorSet']) delete cfg[k];
    stored[surface] = cfg;
  }
  stored.wave.detune = 22;
  globalThis.window = { localStorage: { getItem: () => JSON.stringify(stored), setItem() {} } };
  const a = await load(); const wave = a.getEntrophonSoundConfig().wave;
  assert.deepEqual([wave.filterKeytrack, wave.unisonSpread, wave.colorSet, wave.detune], [0, 0, 'default', 22]);
  stored.wave.filterKeytrack = 9; stored.wave.unisonSpread = -3; stored.wave.colorSet = 'nonsense';
  const b = await load(); const w2 = b.getEntrophonSoundConfig().wave;
  assert.deepEqual([w2.filterKeytrack, w2.unisonSpread, w2.colorSet], [1, 0, 'default']);
  delete globalThis.window;
});
console.log(`test-entrophon-voicing-r20: PASS (${n} checks)`);
