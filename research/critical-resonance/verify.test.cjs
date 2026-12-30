#!/usr/bin/env node
/**
 * Automated Falsification & DSP Verification Suite for Critical Resonance.
 *
 * Tests 6 hard engineering & psychoacoustic gates:
 *   1. Sample-rate invariance (44.1 kHz vs 48 kHz vs 96 kHz)
 *   2. Hopf-Sethares nonlinearity vs linear baseline + continuous Agency sweep (Color -> Sympathy -> Voice)
 *   3. +/-12 ms human timing jitter falsification gate (raw PCM-diff vs SpectralEfferenceBank + Ghost Afterimage)
 *   4. Tuning- & tempo-invariant continuous log-interval gesture transport + freeze/imprint
 *   5. Sethares roughness curve minima & Bohlen-Pierce tritave tuning integrity
 *   6. Self-contained single-file HTML artifact integrity
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('../../tools/slim/node_modules/esbuild');

const ROOT = __dirname;

function loadTsModule(entryRelPath) {
  const res = esbuild.buildSync({
    entryPoints: [path.join(ROOT, entryRelPath)],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
  });
  const code = res.outputFiles[0].text;
  const mod = { exports: {} };
  const fn = new Function('require', 'module', 'exports', code);
  fn(require, mod, mod.exports);
  return mod.exports;
}

const tunings = loadTsModule('dsp/tunings.ts');
const hopf = loadTsModule('dsp/hopfField.ts');
const efference = loadTsModule('dsp/efferenceField.ts');
const palettes = loadTsModule('dsp/palettes.ts');

function rmsSlice(arr, from, to) {
  let s = 0;
  const n = Math.max(1, to - from);
  for (let i = from; i < to; i++) s += arr[i] * arr[i];
  return Math.sqrt(s / n);
}

function peakAbs(arr) {
  let p = 0;
  for (let i = 0; i < arr.length; i++) {
    const a = Math.abs(arr[i]);
    if (a > p) p = a;
  }
  return p;
}

function assertAllFinite(arr, label) {
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) {
      throw new Error(`Non-finite sample at ${label}[${i}]: ${arr[i]}`);
    }
  }
}

const results = {};
let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(`      ${err && err.stack ? err.stack : err}`);
    process.exitCode = 1;
  }
}

/* ============================================================================
 * GATE 1: Sample-Rate Invariance (44.1 kHz vs 48 kHz vs 96 kHz)
 * ========================================================================== */
test('Gate 1: Sample-rate invariance across 44.1 / 48 / 96 kHz', () => {
  const rates = [44100, 48000, 96000];
  const stats = {};
  for (const sr of rates) {
    const field = new hopf.HopfModalField(sr, {
      agency: 0.58,
      coupling: 0.68,
      stiffness: 0.14,
      decaySec: 2.2,
      brightness: 0.55,
      spread: 0.7,
      nonlinear: true,
    });
    field.excite(220, 0.85, 0.55, -0.3);
    field.excite(330, 0.85, 0.55, 0.3);
    const total = Math.round(sr * 1.5);
    const outL = new Float32Array(total);
    const outR = new Float32Array(total);
    for (let i = 0; i < total; i += 128) {
      field.render(outL, outR, i, Math.min(total, i + 128));
    }
    assertAllFinite(outL, `sr=${sr} L`);
    assertAllFinite(outR, `sr=${sr} R`);
    const peak = Math.max(peakAbs(outL), peakAbs(outR));
    assert.ok(peak < 0.96, `Peak clipped at sr=${sr}: ${peak}`);
    const fullRms = rmsSlice(outL, 0, total);
    const tailRms = rmsSlice(outL, Math.round(sr * 0.75), total);
    stats[sr] = {
      peak: Number(peak.toFixed(4)),
      fullRms: Number(fullRms.toFixed(5)),
      tailRms: Number(tailRms.toFixed(5)),
    };
  }
  const dbDiff48 = Math.abs(20 * Math.log10(stats[48000].fullRms / stats[44100].fullRms));
  const dbDiff96 = Math.abs(20 * Math.log10(stats[96000].fullRms / stats[44100].fullRms));
  const tailDiff96 = Math.abs(20 * Math.log10(stats[96000].tailRms / stats[44100].tailRms));
  results.gate1_srInvariance = {
    stats,
    dbDiff48vs44: Number(dbDiff48.toFixed(3)),
    dbDiff96vs44: Number(dbDiff96.toFixed(3)),
    tailDbDiff96vs44: Number(tailDiff96.toFixed(3)),
  };
  assert.ok(dbDiff48 < 0.5, `48 vs 44.1 kHz RMS diverged by ${dbDiff48.toFixed(3)} dB`);
  assert.ok(dbDiff96 < 0.5, `96 vs 44.1 kHz RMS diverged by ${dbDiff96.toFixed(3)} dB`);
  assert.ok(tailDiff96 < 0.8, `96 vs 44.1 kHz tail RMS diverged by ${tailDiff96.toFixed(3)} dB`);
});

/* ============================================================================
 * GATE 2: Hopf-Sethares Nonlinearity vs Linear Baseline & Agency Bifurcation
 * ========================================================================== */
test('Gate 2a: Consonant fifth locks & sustains more energy in nonlinear mode vs linear baseline', () => {
  const sr = 44100;
  const dur = Math.round(sr * 1.8);
  const run = (nonlinear) => {
    const field = new hopf.HopfModalField(sr, {
      agency: 0.68,
      coupling: 0.8,
      stiffness: 0.04,
      decaySec: 1.5,
      brightness: 0.5,
      spread: 0.4,
      nonlinear,
    });
    field.excite(220, 0.8, 0.5, -0.2);
    field.excite(330, 0.8, 0.5, 0.2);
    const L = new Float32Array(dur);
    const R = new Float32Array(dur);
    let peakLock = 0;
    let peakRough = 0;
    for (let i = 0; i < dur; i += 128) {
      field.render(L, R, i, Math.min(dur, i + 128));
      if (i < sr * 0.5) {
        const t = field.getTelemetry();
        if (t.globalLock > peakLock) peakLock = t.globalLock;
        if (t.globalRoughness > peakRough) peakRough = t.globalRoughness;
      }
    }
    const tailRms = rmsSlice(L, Math.round(sr * 0.7), dur);
    return { L, tailRms, peakLock, peakRough };
  };

  const nl = run(true);
  const lin = run(false);
  const boostDb = 20 * Math.log10((nl.tailRms + 1e-9) / (lin.tailRms + 1e-9));
  results.gate2a_consonanceLock = {
    nonlinearTailRms: Number(nl.tailRms.toFixed(5)),
    linearTailRms: Number(lin.tailRms.toFixed(5)),
    tailBoostDb: Number(boostDb.toFixed(2)),
    peakLock: Number(nl.peakLock.toFixed(3)),
    peakRoughness: Number(nl.peakRough.toFixed(3)),
  };
  assert.ok(boostDb > 4.0, `Expected nonlinear consonant lock boost > 4.0 dB, got ${boostDb.toFixed(2)} dB`);
  assert.ok(nl.peakLock > 0.35, `Expected measurable active lock score > 0.35, got ${nl.peakLock}`);
});

test('Gate 2b: Roughness pair produces higher roughness & diverges cleanly from linear baseline', () => {
  const sr = 44100;
  const dur = Math.round(sr * 1.0);
  const runPair = (f1, f2, nonlinear) => {
    const field = new hopf.HopfModalField(sr, {
      agency: 0.62,
      coupling: 0.78,
      stiffness: 0.12,
      decaySec: 1.8,
      brightness: 0.65,
      spread: 0.2,
      nonlinear,
    });
    field.excite(f1, 0.85, 0.65, -0.1);
    field.excite(f2, 0.85, 0.65, 0.1);
    const L = new Float32Array(dur);
    const R = new Float32Array(dur);
    let maxRough = 0;
    for (let i = 0; i < dur; i += 128) {
      field.render(L, R, i, Math.min(dur, i + 128));
      if (i < sr * 0.4) maxRough = Math.max(maxRough, field.getTelemetry().globalRoughness);
    }
    return { L, maxRough };
  };

  const roughNL = runPair(220, 236, true);
  const roughLin = runPair(220, 236, false);
  const fifthNL = runPair(220, 330, true);

  let diffSq = 0;
  let linSq = 0;
  for (let i = 0; i < dur; i++) {
    const d = roughNL.L[i] - roughLin.L[i];
    diffSq += d * d;
    linSq += roughLin.L[i] * roughLin.L[i];
  }
  const diffRms = Math.sqrt(diffSq / dur);
  const linRms = Math.sqrt(linSq / dur);
  const relDivergencePct = (diffRms / (linRms + 1e-9)) * 100;
  results.gate2b_roughnessDivergence = {
    roughPairPeakRoughness: Number(roughNL.maxRough.toFixed(3)),
    fifthPairPeakRoughness: Number(fifthNL.maxRough.toFixed(3)),
    roughnessRatio: Number((roughNL.maxRough / Math.max(1e-4, fifthNL.maxRough)).toFixed(2)),
    nonlinearVsLinearDiffRms: Number(diffRms.toFixed(4)),
    relativeDivergencePct: Number(relDivergencePct.toFixed(1)),
  };
  assert.ok(
    roughNL.maxRough > fifthNL.maxRough * 3.0,
    `Expected roughness pair (${roughNL.maxRough}) > 3x fifth (${fifthNL.maxRough})`
  );
  assert.ok(
    relDivergencePct > 15,
    `Nonlinear vs linear relative waveform divergence too small: ${relDivergencePct.toFixed(1)}%`
  );
});

test('Gate 2c: Continuous Agency sweep (Color -> Sympathy -> Voice) crosses Hopf threshold cleanly without blowup', () => {
  const sr = 44100;
  const dur = Math.round(sr * 2.5);
  const sweep = {};
  for (const [label, agency] of [
    ['color', 0.2],
    ['sympathy', 0.64],
    ['voice', 0.94],
  ]) {
    const field = new hopf.HopfModalField(sr, {
      agency,
      coupling: 0.82,
      stiffness: 0.08,
      decaySec: 1.4,
      brightness: 0.55,
      spread: 0.5,
      nonlinear: true,
    });
    field.excite(220, 0.85, 0.55, -0.2);
    field.excite(330, 0.85, 0.55, 0.2);
    if (label === 'voice') {
      field.applyGhostBias(220, 0.9, 0.12);
    }
    const L = new Float32Array(dur);
    const R = new Float32Array(dur);
    let peakMu = -Infinity;
    for (let i = 0; i < dur; i += 128) {
      field.render(L, R, i, Math.min(dur, i + 128));
      // Keep ghost bias refreshed in voice mode to test bounded supercritical limit cycle
      if (label === 'voice' && i % 4096 === 0) field.applyGhostBias(220, 0.85, 0);
      peakMu = Math.max(peakMu, field.getTelemetry().maxMu);
    }
    assertAllFinite(L, `agency=${label}`);
    const midTailRms = rmsSlice(L, Math.round(sr * 0.5), Math.round(sr * 1.4));
    const lateTailRms = rmsSlice(L, Math.round(sr * 1.8), dur);
    const peak = peakAbs(L);
    const tel = field.getTelemetry();
    sweep[label] = {
      zone: tel.agencyZone,
      peakMu: Number(peakMu.toFixed(3)),
      midTailRms: Number(midTailRms.toFixed(5)),
      lateTailRms: Number(lateTailRms.toFixed(5)),
      peak: Number(peak.toFixed(4)),
    };
  }
  results.gate2c_agencySweep = sweep;
  assert.equal(sweep.color.zone, 'color');
  assert.equal(sweep.sympathy.zone, 'sympathy');
  assert.equal(sweep.voice.zone, 'voice');
  assert.ok(sweep.color.peakMu < -2.0, `Color mode must remain strongly subcritical, got ${sweep.color.peakMu}`);
  assert.ok(sweep.sympathy.peakMu < 0, `Sympathy mode must remain subcritical (mu < 0), got ${sweep.sympathy.peakMu}`);
  assert.ok(sweep.voice.peakMu > 0, `Voice mode must cross supercritical (mu > 0), got ${sweep.voice.peakMu}`);
  assert.ok(
    sweep.sympathy.midTailRms > sweep.color.midTailRms * 1.5,
    `Sympathy mid-tail (${sweep.sympathy.midTailRms}) must ring >1.5x longer than Color (${sweep.color.midTailRms})`
  );
  assert.ok(sweep.sympathy.lateTailRms < 0.01, 'Sympathy must still decay cleanly without autonomous sustain');
  assert.ok(sweep.voice.lateTailRms > 0.04, `Voice mode must sustain bounded limit cycle, got ${sweep.voice.lateTailRms}`);
  assert.ok(sweep.voice.peak < 0.96, `Voice mode must remain soft-limited (< 0.96), got ${sweep.voice.peak}`);
});

/* ============================================================================
 * GATE 3: +/-12 ms Human Timing Jitter Falsification Gate
 * ========================================================================== */
test('Gate 3: Spectral-envelope efference survives +/-12 ms jitter where raw PCM-diff blows up', () => {
  const plus12 = efference.runJitterFalsificationBenchmark(44100, 12);
  const minus12 = efference.runJitterFalsificationBenchmark(44100, -12);
  results.gate3_jitterFalsification = { plus12, minus12 };

  // Raw PCM sample subtraction MUST fail (> 0 dB blowup)
  assert.ok(
    plus12.rawSampleDiffDb > 0,
    `Expected raw sample diff to blow up (> 0 dB) at +12 ms jitter, got ${plus12.rawSampleDiffDb} dB`
  );
  // Spectral-envelope efference MUST strongly suppress jittered repeat (<= -10 dB)
  assert.ok(
    plus12.spectralEfferenceRepeatDb <= -10,
    `Expected spectral efference repeat <= -10 dB at +12 ms, got ${plus12.spectralEfferenceRepeatDb} dB`
  );
  assert.ok(
    minus12.spectralEfferenceRepeatDb <= -10,
    `Expected spectral efference repeat <= -10 dB at -12 ms, got ${minus12.spectralEfferenceRepeatDb} dB`
  );
  // Novelty must clearly stand out over suppressed repeat (>= 8 dB contrast)
  const contrastPlus = plus12.spectralEfferenceNoveltyDb - plus12.spectralEfferenceRepeatDb;
  assert.ok(
    contrastPlus >= 8,
    `Expected novelty-vs-repeat contrast >= 8 dB, got ${contrastPlus.toFixed(2)} dB`
  );
  // Acoustic Negative Afterimage must fire strongly when expected note is withheld
  assert.ok(
    plus12.ghostAfterimageEnergy > 0.05,
    `Expected clear ghost afterimage energy > 0.05 on withheld silence, got ${plus12.ghostAfterimageEnergy}`
  );
});

/* ============================================================================
 * GATE 4: Continuous Log-Interval Gesture Transport (Tuning- & Tempo-Invariant)
 * ========================================================================== */
test('Gate 4: ContinuousGestureField generalizes across unquantized transposition & 2x tempo stretch', () => {
  const field = new efference.ContinuousGestureField();
  // Train a 7-limit microtonal motif (1/1 -> 7/4 -> 9/4) three times at fast tempo (0.25s, 0.35s)
  let t = 0;
  for (let rep = 0; rep < 3; rep++) {
    field.observe({ timeSec: t, hz: 110, velocity: 0.8, brightness: 0.6 });
    t += 0.25;
    field.observe({ timeSec: t, hz: 110 * (7 / 4), velocity: 0.8, brightness: 0.65 });
    t += 0.35;
    field.observe({ timeSec: t, hz: 110 * (9 / 4), velocity: 0.8, brightness: 0.7 });
    t += 1.2;
  }

  // Now query at an arbitrary unquantized root (153.7 Hz) and HALF tempo (0.50 s interval!)
  const root = 153.7;
  field.observe({ timeSec: t + 5.0, hz: root, velocity: 0.75, brightness: 0.55 });
  const pred = field.observe({ timeSec: t + 5.5, hz: root * (7 / 4), velocity: 0.75, brightness: 0.6 });
  assert.ok(pred !== null, 'Expected continuous gesture prediction');

  const expectedHz = root * (9 / 4);
  const centsError = Math.abs(Math.log2(pred.targetHz / expectedHz) * 1200);
  const expectedDelay = 0.5 * (0.35 / 0.25); // 0.70 s
  const delayRelError = Math.abs(pred.expectedDelaySec - expectedDelay) / expectedDelay;

  // Test freeze & imprint roundtrip
  const imprint = field.exportImprint();
  const countBefore = field.prototypeCount;
  field.frozen = true;
  field.observe({ timeSec: t + 6.0, hz: 512, velocity: 0.9, brightness: 0.9 });
  field.observe({ timeSec: t + 6.2, hz: 731, velocity: 0.9, brightness: 0.9 });
  assert.equal(field.prototypeCount, countBefore, 'Frozen gesture field must not add prototypes');

  const clone = new efference.ContinuousGestureField();
  clone.importImprint(imprint);
  assert.equal(clone.prototypeCount, imprint.length, 'Imprint round-trip prototype count mismatch');

  results.gate4_gestureTransport = {
    expectedHz: Number(expectedHz.toFixed(2)),
    predictedHz: Number(pred.targetHz.toFixed(2)),
    centsError: Number(centsError.toFixed(2)),
    expectedDelaySec: Number(expectedDelay.toFixed(3)),
    predictedDelaySec: Number(pred.expectedDelaySec.toFixed(3)),
    confidence: Number(pred.confidence.toFixed(3)),
    prototypeCount: countBefore,
  };

  assert.ok(centsError < 15, `Pitch generalization error too high: ${centsError.toFixed(2)} cents`);
  assert.ok(delayRelError < 0.12, `Tempo stretch error too high: ${(delayRelError * 100).toFixed(1)}%`);
  assert.ok(pred.confidence > 0.5, `Confidence too low: ${pred.confidence}`);
});

/* ============================================================================
 * GATE 5: Sethares Roughness Curve & Microtonal Tuning Integrity
 * ========================================================================== */
test('Gate 5: Sethares roughness curve finds consonance minima & Bohlen-Pierce tritave frets', () => {
  const minHz = 110;
  const maxHz = 880;
  const points = 320;
  const curve = tunings.computeRoughnessCurve([{ hz: 220, weight: 1 }], minHz, maxHz, 0.02, points);
  const sampleAt = (targetHz) => {
    const u = tunings.hzToNormY(targetHz, minHz, maxHz);
    const idx = Math.max(0, Math.min(points - 1, Math.round(u * (points - 1))));
    return curve[idx];
  };
  const fifthRoughness = sampleAt(330);
  const beatingRoughness = sampleAt(235);
  const bpFrets = tunings.buildTuningFrets('bp13', 146.83, 75, 1400);

  results.gate5_psychoacoustics = {
    fifthRoughness: Number(fifthRoughness.toFixed(3)),
    beatingRoughness: Number(beatingRoughness.toFixed(3)),
    bp13FretCount: bpFrets.length,
    paletteCount: palettes.MUSICAL_PALETTES.length,
  };
  assert.ok(
    beatingRoughness > fifthRoughness * 1.8,
    `Expected beating (${beatingRoughness}) >> fifth (${fifthRoughness})`
  );
  assert.ok(bpFrets.length >= 24, `Expected >= 24 Bohlen-Pierce frets across range, got ${bpFrets.length}`);
  assert.equal(palettes.MUSICAL_PALETTES.length, 5, 'Expected 5 curated musical palettes');
  for (const p of palettes.MUSICAL_PALETTES) {
    assert.ok(p.demoNotes.length >= 6, `Palette ${p.id} missing demo phrase`);
  }
});

/* ============================================================================
 * GATE 6: Built Standalone Single-File HTML Artifact Integrity
 * ========================================================================== */
test('Gate 6: Built CriticalResonance.html is self-contained with zero unreplaced placeholders', () => {
  const htmlPath = path.join(ROOT, 'build', 'CriticalResonance.html');
  assert.ok(fs.existsSync(htmlPath), `Missing built artifact: ${htmlPath}`);
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.ok(!html.includes('/*__WORKLET_CODE__*/'), 'Unreplaced worklet placeholder');
  assert.ok(!html.includes('/*__UI_CODE__*/'), 'Unreplaced UI placeholder');
  assert.ok(html.includes('critical-resonance-v1'), 'Missing worklet processor registration');
  assert.ok(html.includes('Klangfeld'), 'Missing UI title');
  results.gate6_artifact = {
    sizeKB: Number((Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)),
  };
  assert.ok(results.gate6_artifact.sizeKB > 40 && results.gate6_artifact.sizeKB < 500, 'Unexpected HTML size');
});

console.log('\n--- EMPIRICAL METRICS ---');
console.log(JSON.stringify(results, null, 2));
console.log(`\nSummary: ${passed}/8 gates passed.`);
