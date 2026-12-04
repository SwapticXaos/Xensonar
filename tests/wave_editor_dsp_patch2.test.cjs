'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

require('../src/audio/00_dsp_primitives.js');
require('../src/post-oct/015c-xen-wave-repair-w01.js');
const extract = require('./helpers/extract_function.cjs');
const dspSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'post-oct', '015c-xen-wave-dsp-w01.js'), 'utf8');
const registry = new Function('return (' + extract(dspSrc, 'makeRegistry') + ')()')();
const engine = new Function('registry', 'return (' + extract(dspSrc, 'workerEngine') + ')(registry)')(registry);

const SR = 48000;
const sine = (sec, f, a = 0.4, phase = 0) => {
  const n = Math.round(sec * SR), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = a * Math.sin(2 * Math.PI * f * i / SR + phase);
  return x;
};
const rms = (x, a = 0, b = x.length) => {
  let s = 0;
  for (let i = a; i < b; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, b - a));
};
const goertzel = (x, f, a = 0, b = x.length) => {
  let s1 = 0, s2 = 0;
  const k = 2 * Math.cos(2 * Math.PI * f / SR);
  for (let i = a; i < b; i++) {
    const s = x[i] + k * s1 - s2;
    s2 = s1;
    s1 = s;
  }
  return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)) / (b - a);
};
function run(type, params, channels, range) {
  const ch = channels.map((c) => new Float32Array(c));
  return engine.execute({
    jobId: 'p2',
    documentId: 'd',
    revision: 1,
    sampleRate: SR,
    range: range || { start: 0, end: ch[0].length },
    tailMode: 'truncate',
    nodes: [{ id: 'n1', type, enabled: true, params, automation: {} }],
    channels: ch,
  }, () => {});
}

test('Patch 2 · Multiband Compressor: per-band Ratio/Attack/Release, Band Bypass, Band Solo, and phase-aligned Parallel Mix', () => {
  const low = sine(0.8, 80, 0.35);
  const mid = sine(0.8, 1000, 0.35);
  const hi = sine(0.8, 8000, 0.35);
  const mix = low.map((v, i) => v + mid[i] + hi[i]);
  const a = Math.round(SR * 0.25), b = Math.round(SR * 0.75);

  // Per-band ratio: compress ONLY low band (8:1), leave mid & high at 1:1
  const lowComp = run('multibandCompressor', {
    lowThresholdDb: -30, lowRatio: 8, lowAttackMs: 2, lowReleaseMs: 80,
    midRatio: 1, highRatio: 1,
  }, [mix]).channels[0];
  assert.ok(goertzel(lowComp, 80, a, b) < goertzel(mix, 80, a, b) * 0.55, 'low band compressed independently');
  assert.ok(Math.abs(goertzel(lowComp, 1000, a, b) / goertzel(mix, 1000, a, b) - 1) < 0.05, 'mid band untouched when midRatio=1');
  assert.ok(Math.abs(goertzel(lowComp, 8000, a, b) / goertzel(mix, 8000, a, b) - 1) < 0.05, 'high band untouched when highRatio=1');

  // Per-band attack timing: fast attack (1 ms) compresses onset faster than slow attack (80 ms)
  const burst = new Float32Array(Math.round(SR * 0.4));
  for (let i = Math.round(SR * 0.1); i < Math.round(SR * 0.35); i++) {
    burst[i] = 0.6 * Math.sin(2 * Math.PI * 1000 * i / SR);
  }
  const fastMid = run('multibandCompressor', { midThresholdDb: -24, midRatio: 10, midAttackMs: 1, midReleaseMs: 100, lowRatio: 1, highRatio: 1 }, [burst]).channels[0];
  const slowMid = run('multibandCompressor', { midThresholdDb: -24, midRatio: 10, midAttackMs: 80, midReleaseMs: 100, lowRatio: 1, highRatio: 1 }, [burst]).channels[0];
  const onsetA = Math.round(SR * 0.105), onsetB = Math.round(SR * 0.125);
  assert.ok(rms(fastMid, onsetA, onsetB) < rms(slowMid, onsetA, onsetB) * 0.85, 'faster midAttackMs clamps onset sooner than slow midAttackMs');

  // Band bypass: lowBypass=1 skips low compression and lowGainDb
  const bypassedLow = run('multibandCompressor', {
    lowThresholdDb: -30, lowRatio: 12, lowGainDb: 12, lowBypass: 1,
    midRatio: 1, highRatio: 1,
  }, [mix]);
  assert.ok(bypassedLow.metrics.effects[0].neutral, 'all bands bypassed or unity => neutral');
  assert.deepEqual(Array.from(bypassedLow.channels[0]), Array.from(mix), 'neutral bypass is bit-identical');

  // Band solo: Solo Low / Mid / High isolates each band cleanly
  const soloLow = run('multibandCompressor', { lowRatio: 1, midRatio: 1, highRatio: 1, soloBand: 1 }, [mix]).channels[0];
  const soloMid = run('multibandCompressor', { lowRatio: 1, midRatio: 1, highRatio: 1, soloBand: 2 }, [mix]).channels[0];
  const soloHi = run('multibandCompressor', { lowRatio: 1, midRatio: 1, highRatio: 1, soloBand: 3 }, [mix]).channels[0];
  assert.ok(goertzel(soloLow, 80, a, b) > goertzel(soloLow, 1000, a, b) * 20, 'Solo Low keeps 80 Hz and rejects 1 kHz');
  assert.ok(goertzel(soloMid, 1000, a, b) > goertzel(soloMid, 80, a, b) * 20 && goertzel(soloMid, 1000, a, b) > goertzel(soloMid, 8000, a, b) * 15, 'Solo Mid isolates 1 kHz');
  assert.ok(goertzel(soloHi, 8000, a, b) > goertzel(soloHi, 1000, a, b) * 15, 'Solo High keeps 8 kHz and rejects 1 kHz');

  // Parallel mix: wet=0 is bit-identical neutral; wet=0.5 sits cleanly between dry and full wet
  const dryOnly = run('multibandCompressor', { lowThresholdDb: -30, lowRatio: 12, wet: 0 }, [mix]);
  assert.ok(dryOnly.metrics.effects[0].neutral, 'wet=0 is neutral');
  assert.deepEqual(Array.from(dryOnly.channels[0]), Array.from(mix), 'wet=0 is bit-identical');
  const halfWet = run('multibandCompressor', { lowThresholdDb: -30, lowRatio: 12, lowAttackMs: 2, midRatio: 1, highRatio: 1, wet: 0.5 }, [mix]).channels[0];
  const fullWet = run('multibandCompressor', { lowThresholdDb: -30, lowRatio: 12, lowAttackMs: 2, midRatio: 1, highRatio: 1, wet: 1.0 }, [mix]).channels[0];
  const gDry = goertzel(mix, 80, a, b), gHalf = goertzel(halfWet, 80, a, b), gFull = goertzel(fullWet, 80, a, b);
  assert.ok(gHalf > gFull * 1.15 && gHalf < gDry * 0.92, `parallel mix (${gHalf.toFixed(4)}) sits between full (${gFull.toFixed(4)}) and dry (${gDry.toFixed(4)})`);
  // Phase-aligned parallel mix at crossover frequency (200 Hz) must not notch
  const xover = sine(0.6, 200, 0.3);
  const xHalf = run('multibandCompressor', { lowFreq: 200, lowRatio: 1, midRatio: 1, highRatio: 1, highGainDb: 0.001, wet: 0.5 }, [xover]).channels[0];
  assert.ok(Math.abs(rms(xHalf, 4800) / rms(xover, 4800) - 1) < 0.02, 'phase-aligned parallel mix has no crossover notch');
});

test('Patch 2 · De-Esser: focused Bandpass detector, zero-latency Lookahead, and Listen Sibilance / Removed monitors', () => {
  // Focused bandpass detector: tuned to 5500 Hz with Q=4 should trigger on 5500 Hz, NOT on 14000 Hz
  const sib = sine(0.6, 5500, 0.35);
  const air = sine(0.6, 14000, 0.35);
  const rSib = run('deess', { frequency: 5500, bandwidthQ: 4, thresholdDb: -24, rangeDb: 12, lookaheadMs: 2 }, [sib]);
  const rAir = run('deess', { frequency: 5500, bandwidthQ: 4, thresholdDb: -24, rangeDb: 12, lookaheadMs: 2 }, [air]);
  assert.ok(rSib.metrics.effects[0].detail.maxReductionDb > 6, 'triggers strongly on 5.5 kHz sibilance');
  assert.ok(rAir.metrics.effects[0].detail.maxReductionDb < 1.5, 'focused bandpass ignores 14 kHz air');

  // Zero-latency lookahead catches the very start of a sudden sibilant burst better than lookahead=0
  const burst = new Float32Array(Math.round(SR * 0.4));
  const t0 = Math.round(SR * 0.15);
  for (let i = t0; i < Math.round(SR * 0.25); i++) {
    burst[i] = 0.5 * Math.sin(2 * Math.PI * 6000 * i / SR);
  }
  const noLook = run('deess', { frequency: 6000, bandwidthQ: 1.5, thresholdDb: -30, rangeDb: 18, lookaheadMs: 0 }, [burst]).channels[0];
  const withLook = run('deess', { frequency: 6000, bandwidthQ: 1.5, thresholdDb: -30, rangeDb: 18, lookaheadMs: 4 }, [burst]).channels[0];
  const first2msEnd = t0 + Math.round(SR * 0.002);
  assert.ok(rms(withLook, t0, first2msEnd) < rms(noLook, t0, first2msEnd) * 0.75, 'lookahead catches initial 2 ms of sibilant burst');

  // Listen Sibilance (output=1) isolates detector band; Listen Removed (output=2) equals dry - deessed
  const mix = sine(0.6, 200, 0.3).map((v, i) => v + sib[i]);
  const listenSib = run('deess', { frequency: 5500, bandwidthQ: 3, thresholdDb: -30, rangeDb: 12, output: 1 }, [mix]).channels[0];
  assert.ok(goertzel(listenSib, 5500, 4800) > goertzel(listenSib, 200, 4800) * 30, 'Listen Sibilance isolates 5.5 kHz and rejects 200 Hz');

  const deessed = run('deess', { frequency: 5500, bandwidthQ: 2, thresholdDb: -30, rangeDb: 12, output: 0 }, [mix]).channels[0];
  const removed = run('deess', { frequency: 5500, bandwidthQ: 2, thresholdDb: -30, rangeDb: 12, output: 2 }, [mix]).channels[0];
  let maxErr = 0;
  for (let i = 0; i < mix.length; i++) maxErr = Math.max(maxErr, Math.abs(removed[i] - (mix[i] - deessed[i])));
  assert.ok(maxErr < 1e-5, 'Listen Removed equals dry - deessed delta');
});

test('Patch 2 · Transient Shaper: Detector HPF prevents subbass false-triggering and Attack/Release windows shape response', () => {
  // 45 Hz subbass swell/thump (zero-phase start, smooth 5 ms ramp so no broadband digital click)
  const sub = new Float32Array(SR);
  for (let i = 0; i < SR; i++) {
    const t = (i % 12000) / SR;
    sub[i] = 0.5 * (1 - Math.exp(-t * 200)) * Math.exp(-t * 14) * Math.sin(2 * Math.PI * 45 * t);
  }
  const noHp = run('transientShaper', { attackDb: 12, sustainDb: 0, detectorHpHz: 20 }, [sub]).channels[0];
  const withHp = run('transientShaper', { attackDb: 12, sustainDb: 0, detectorHpHz: 250 }, [sub]).channels[0];
  const a = 12000, b = 13200;
  assert.ok(rms(noHp, a, b) > rms(sub, a, b) * 1.35, 'without detector HPF, subbass triggers attack lift');
  assert.ok(rms(withHp, a, b) < rms(noHp, a, b) * 0.8, 'detector HPF prevents subbass from false-triggering attack lift');

  // 600 Hz snare-like hit still lifts with detectorHpHz=250
  const hit = new Float32Array(SR);
  for (let i = 0; i < SR; i++) {
    const t = (i % 12000) / SR;
    hit[i] = 0.4 * Math.exp(-t * 25) * Math.sin(2 * Math.PI * 600 * i / SR);
  }
  const hitHp = run('transientShaper', { attackDb: 12, sustainDb: 0, detectorHpHz: 250 }, [hit]).channels[0];
  assert.ok(rms(hitHp, a, a + 600) > rms(hit, a, a + 600) * 1.3, '600 Hz transient still lifts cleanly with 250 Hz detector HPF');

  // Adjustable attackMs: longer attackMs window keeps attack boost active longer into the hit
  const shortWin = run('transientShaper', { attackDb: 12, sustainDb: 0, attackMs: 3 }, [hit]).channels[0];
  const longWin = run('transientShaper', { attackDb: 12, sustainDb: 0, attackMs: 60 }, [hit]).channels[0];
  const midHitA = 12000 + Math.round(SR * 0.01), midHitB = 12000 + Math.round(SR * 0.03);
  assert.ok(rms(longWin, midHitA, midHitB) > rms(shortWin, midHitA, midHitB) * 1.15, 'longer attackMs sustains attack boost further into hit');
});

test('Patch 2 · Filter Slopes: Lowpass & Highpass support 12 / 24 / 36 / 48 dB/oct Butterworth-aligned roll-off', () => {
  // Lowpass at 1000 Hz: passband at 200 Hz stays ~0 dB, stopband at 2000 Hz (1 octave above) drops ~12, 24, 36, 48 dB
  const passTone = sine(0.5, 200, 0.3);
  const stopTone = sine(0.5, 2000, 0.3);
  const lpStopDb = [];
  for (let sl = 0; sl <= 3; sl++) {
    const pOut = run('lowpass', { frequency: 1000, q: Math.SQRT1_2, slope: sl }, [passTone]).channels[0];
    const sOut = run('lowpass', { frequency: 1000, q: Math.SQRT1_2, slope: sl }, [stopTone]).channels[0];
    const passRatio = rms(pOut, 4800) / rms(passTone, 4800);
    assert.ok(Math.abs(passRatio - 1) < 0.02, `lowpass slope ${sl} keeps passband flat (${passRatio.toFixed(4)})`);
    lpStopDb.push(20 * Math.log10(rms(sOut, 4800) / rms(stopTone, 4800)));
  }
  assert.ok(lpStopDb[0] < -11 && lpStopDb[0] > -15, `12 dB/oct LP at +1 oct: ${lpStopDb[0].toFixed(1)} dB`);
  assert.ok(lpStopDb[1] < -23 && lpStopDb[1] > -27, `24 dB/oct LP at +1 oct: ${lpStopDb[1].toFixed(1)} dB`);
  assert.ok(lpStopDb[2] < -35 && lpStopDb[2] > -40, `36 dB/oct LP at +1 oct: ${lpStopDb[2].toFixed(1)} dB`);
  assert.ok(lpStopDb[3] < -47 && lpStopDb[3] > -54, `48 dB/oct LP at +1 oct: ${lpStopDb[3].toFixed(1)} dB`);

  // Highpass at 2000 Hz: stopband at 1000 Hz (1 octave below) drops ~12, 24, 36, 48 dB
  const hpStopTone = sine(0.5, 1000, 0.3);
  const hpStopDb = [];
  for (let sl = 0; sl <= 3; sl++) {
    const sOut = run('highpass', { frequency: 2000, q: Math.SQRT1_2, slope: sl }, [hpStopTone]).channels[0];
    hpStopDb.push(20 * Math.log10(rms(sOut, 4800) / rms(hpStopTone, 4800)));
  }
  assert.ok(hpStopDb[1] < hpStopDb[0] - 10 && hpStopDb[2] < hpStopDb[1] - 10 && hpStopDb[3] < hpStopDb[2] - 10, `HP slopes strictly steeper: ${hpStopDb.map((v) => v.toFixed(1)).join(', ')} dB`);
});

test('Patch 2 · Exciter & Bass Enhancer: 4x windowed-sinc oversampling suppresses aliasing and Wet-only monitor isolates harmonics', () => {
  // Exciter: 9 kHz driven hard — 5th harmonic (45 kHz) would alias to 3 kHz at 1x, must be suppressed by 4x oversampling
  const highTone = sine(0.6, 9000, 0.4);
  const exWet = run('exciter', { frequency: 2000, driveDb: 24, even: 0, amount: 0.8, output: 1 }, [highTone]).channels[0];
  const alias3k = goertzel(exWet, 3000, 4800);
  const fund9k = goertzel(exWet, 9000, 4800);
  assert.ok(alias3k < fund9k * 0.01, `4x oversampled Exciter suppresses 3 kHz alias (${alias3k.toExponential(2)} vs ${fund9k.toExponential(2)})`);

  // Exciter Wet-only monitor: Mixed - Dry === Wet-only
  const src = sine(0.5, 4000, 0.3);
  const exMix = run('exciter', { frequency: 2500, driveDb: 18, even: 0.4, amount: 0.6, output: 0 }, [src]).channels[0];
  const exSolo = run('exciter', { frequency: 2500, driveDb: 18, even: 0.4, amount: 0.6, output: 1 }, [src]).channels[0];
  let maxExDiff = 0;
  for (let i = 0; i < src.length; i++) maxExDiff = Math.max(maxExDiff, Math.abs(exSolo[i] - (exMix[i] - src[i])));
  assert.ok(maxExDiff < 1e-5, 'Exciter Wet-only equals Mixed - Dry');

  // Exciter amount=0 with output=1 outputs silence (not dry)
  const exSilent = run('exciter', { frequency: 2500, driveDb: 18, amount: 0, output: 1 }, [src]).channels[0];
  assert.ok(rms(exSilent) < 1e-7, 'Exciter Wet-only at amount=0 outputs silence');

  // Bass Enhancer: 4x oversampled harmonics + Wet-only monitor
  const bass = sine(0.6, 60, 0.4);
  const beMix = run('bassEnhancer', { frequency: 90, character: 0.5, amount: 0.6, output: 0 }, [bass]).channels[0];
  const beSolo = run('bassEnhancer', { frequency: 90, character: 0.5, amount: 0.6, output: 1 }, [bass]).channels[0];
  assert.ok(goertzel(beSolo, 120, 9600) + goertzel(beSolo, 180, 9600) > 0.01, 'Bass Enhancer Wet-only has 2nd/3rd harmonics');
  assert.ok(goertzel(beSolo, 60, 9600) < (goertzel(beSolo, 120, 9600) + goertzel(beSolo, 180, 9600)) * 0.25, 'Bass Enhancer Wet-only removes dry 60 Hz fundamental');
  let maxBeDiff = 0;
  for (let i = 0; i < bass.length; i++) maxBeDiff = Math.max(maxBeDiff, Math.abs(beSolo[i] - (beMix[i] - bass[i])));
  assert.ok(maxBeDiff < 1e-5, 'Bass Enhancer Wet-only equals Mixed - Dry');
});

test('Patch 2 · Fractalia cold snapshot stays lazy until forge-fractalia is loaded', () => {
  const proxySrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'forge', 'fractalia', '00_fractalia_lazy_proxy.js'), 'utf8');
  let loaded = false, loadCalls = 0;
  const store = new Map();
  const sandbox = {
    __xenLazyRuntime: { isLoaded: (kind, id) => kind === 'chunk' && id === 'forge-fractalia' && loaded },
    __xenLazyObject: () => new Proxy({}, { get(_, prop) { loadCalls++; loaded = true; return () => ({ fromLive: prop }); } }),
    __xenLoadChunk: () => { loadCalls++; loaded = true; return { fractaliaDonorSnapshot: () => ({}) }; },
    localStorage: { getItem: (k) => store.get(k) ?? null },
  };
  const ctx = vm.createContext(sandbox);
  vm.runInContext(proxySrc, ctx, { filename: '00_fractalia_lazy_proxy.js' });

  // 1. Fresh browser (empty localStorage): returns null without loading forge-fractalia
  assert.equal(ctx.__xenFractaliaColdSnapshot(), null);
  assert.equal(loadCalls, 0, 'fresh snapshot must not trigger forge-fractalia chunk load');

  // 2. Persisted recipe in localStorage: returns parsed JSON without loading forge-fractalia
  store.set('xensonar.fractalia.f4', JSON.stringify({ schema: 'xensonar.fractalia', version: 4, name: 'Saved' }));
  const cold = ctx.__xenFractaliaColdSnapshot();
  assert.equal(cold?.name, 'Saved');
  assert.equal(loadCalls, 0, 'persisted cold snapshot must not trigger forge-fractalia chunk load');

  // 3. Once forge-fractalia IS loaded, delegates to live __Fractalia.snapshot()
  loaded = true;
  const live = ctx.__xenFractaliaColdSnapshot();
  assert.deepEqual(live, { fromLive: 'snapshot' });
});
