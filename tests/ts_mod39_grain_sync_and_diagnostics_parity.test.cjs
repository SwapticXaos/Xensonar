'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod39() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/grainSyncAndDiagnostics.ts'),
  ]);
  const mod = new Function(`${code}\nreturn __XenTs_grainSyncAndDiagnostics;`)();
  assert.ok(mod, 'must export __XenTs_grainSyncAndDiagnostics');
  return mod;
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function clampNumLo(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function clampNum(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function makeFakeAudioBuffer(channels, sampleRate = 48000) {
  const length = channels[0].length;
  return {
    sampleRate,
    length,
    duration: length / sampleRate,
    numberOfChannels: channels.length,
    getChannelData(ch) {
      return channels[ch];
    },
  };
}

test('TS-MOD-39 Hann window, tempo warp equality & deterministic grain dither (500 randomized cases)', () => {
  const mod = loadTsMod39();

  // Shared 160-sample Hann window parity
  assert.ok(mod.GRAIN_HANN_WINDOW_160 instanceof Float32Array);
  assert.equal(mod.GRAIN_HANN_WINDOW_160.length, 160);
  assert.equal(mod.GRAIN_HANN_WINDOW_160[0], 0);
  assert.equal(mod.GRAIN_HANN_WINDOW_160[159], 0);
  for (let i = 1; i < 159; i++) {
    const expected = Math.fround(Math.max(0, 0.5 - 0.5 * Math.cos(Math.PI * 2 * (i / 159))));
    assert.equal(mod.GRAIN_HANN_WINDOW_160[i], expected);
  }

  // Live tempo warp equality
  const w1 = { key: 'k1', anchorBeat: 0, t0: 1.2, k: 2, f: 1, to: 120, b0: 0 };
  const w2 = { ...w1 };
  assert.equal(mod.isLiveTempoWarpSame(w1, w1), true);
  assert.equal(mod.isLiveTempoWarpSame(w1, w2), true);
  assert.equal(mod.isLiveTempoWarpSame(null, null), true);
  assert.equal(mod.isLiveTempoWarpSame(w1, null), false);
  for (const field of ['key', 'anchorBeat', 't0', 'k', 'f', 'to', 'b0']) {
    assert.equal(mod.isLiveTempoWarpSame(w1, { ...w1, [field]: 999 }), false);
  }

  // Deterministic dither 500-case parity
  const legacyZx = (e) => {
    if (!Number.isFinite(e)) return 0;
    const t = Math.sin(e * 12.9898 + 78.233) * 43758.5453123;
    return (t - Math.floor(t)) * 2 - 1;
  };
  assert.equal(mod.pseudoRandomSigned(NaN), 0);
  assert.equal(mod.pseudoRandomSigned(Infinity), 0);

  const rnd = makeRng(0x3900cafe);
  for (let i = 0; i < 500; i++) {
    const eventStartSec = rnd() * 20;
    const sourceStartSec = rnd() * 5;
    const playbackRate = 0.1 + rnd() * 10;
    const quality = rnd() > 0.5 ? 'fragment' : 'base';
    const salt = rnd() > 0.5 ? rnd() * 3 : undefined;
    const seed = mod.computeGrainJitterSeed({
      eventStartSec,
      sourceStartSec,
      playbackRate,
      quality,
      salt,
    });
    const expectedSeed =
      eventStartSec * 997.173 +
      sourceStartSec * 733.971 +
      playbackRate * 113.147 +
      (quality === 'fragment' ? 19.371 : 7.113) +
      (salt ?? 0);
    assert.equal(seed, expectedSeed);

    const tuning = {
      grainTimeDitherMs: rnd() * 8,
      grainSourceDitherMs: rnd() * 16,
    };
    const index = Math.floor(rnd() * 32);
    const scheduleSpacingSec = 0.005 + rnd() * 0.08;
    const grainDurationSec = 0.02 + rnd() * 0.16;
    const td = mod.computeGrainTimeDitherSec({
      seed,
      index,
      scheduleSpacingSec,
      grainDurationSec,
      tuning,
    });
    const tMax = clampNumLo(tuning.grainTimeDitherMs / 1e3, 0, 0.006);
    const nBound = Math.min(tMax, Math.max(0, scheduleSpacingSec * 0.24), Math.max(0, grainDurationSec * 0.035));
    const expectedTd =
      tMax <= 5e-5 || nBound <= 5e-5
        ? 0
        : (legacyZx(seed + index * 1.61803398875 + 0.211) * 0.68 +
            legacyZx(seed + index * 2.41421356237 + 3.719) * 0.32) *
          nBound;
    assert.equal(td, expectedTd);

    const searchRadiusSec = rnd() > 0.2 ? rnd() * 0.015 : undefined;
    const sourceGrainDurationSec = 0.01 + rnd() * 0.2;
    const sd = mod.computeGrainSourceDitherSec({
      seed,
      index,
      searchRadiusSec,
      sourceGrainDurationSec,
      tuning,
    });
    const sMax = clampNumLo(tuning.grainSourceDitherMs / 1e3, 0, 0.012);
    const rCap = Number.isFinite(searchRadiusSec ?? NaN) ? Math.max(0, Number(searchRadiusSec)) * 0.72 : sMax;
    const sBound = Math.min(sMax, rCap, Math.max(0, sourceGrainDurationSec * 0.08));
    const expectedSd =
      sMax <= 5e-5 || sBound <= 5e-5
        ? 0
        : (legacyZx(seed + index * 1.32471795724 + 11.17) * 0.74 +
            legacyZx(seed + index * 2.2360679775 + 5.03) * 0.26) *
          sBound;
    assert.equal(sd, expectedSd);

    const baseWhenSec = eventStartSec + index * scheduleSpacingSec;
    const eventEndSec = eventStartSec + 0.5 + rnd() * 2;
    const applied = mod.applyGrainTimeDither({
      baseWhenSec,
      eventStartSec,
      eventEndSec,
      seed,
      index,
      scheduleSpacingSec,
      grainDurationSec,
      tuning,
    });
    const expectedApplied =
      Math.abs(expectedTd) <= 5e-5
        ? baseWhenSec
        : clampNumLo(baseWhenSec + expectedTd, eventStartSec, Math.max(eventStartSec, eventEndSec - 0.004));
    assert.equal(applied, expectedApplied);
  }
});

test('TS-MOD-39 rate policy, elastic pitch, streaming grain solver & granular sequence planner parity', () => {
  const mod = loadTsMod39();

  // Rate policy & elastic pitch
  assert.equal(mod.BOUNDED_MIN_RATE, 0.16);
  assert.equal(mod.BOUNDED_MAX_RATE, 9.5);
  assert.equal(mod.OPEN_MUSICAL_MIN_RATE, 1 / 256);
  assert.equal(mod.OPEN_MUSICAL_MAX_RATE, 256);
  assert.equal(mod.clampPlaybackRateByPolicy(0.01, 'bounded'), 0.16);
  assert.equal(mod.clampPlaybackRateByPolicy(0.01, 'open-musical'), 0.01);
  assert.equal(mod.clampPlaybackRateByPolicy(-3, 'bounded'), 1);
  assert.equal(mod.clampPlaybackRateByPolicy(NaN, 'open-musical'), 1);

  const boundedSat = mod.resolveElasticPitchRate({ anchorHz: 55, targetHz: 1100, ratePolicy: 'bounded' });
  assert.equal(boundedSat.playbackRate, 8);
  assert.equal(boundedSat.elasticRate, 8);
  assert.equal(boundedSat.saturated, true);

  const openRes = mod.resolveElasticPitchRate({ anchorHz: 55, targetHz: 1100, ratePolicy: 'open-musical' });
  assert.equal(openRes.playbackRate, 20);
  assert.equal(openRes.elasticRate, 20);
  assert.equal(openRes.saturated, false);

  // Build synthetic periodic stereo audio buffer for alignment, micro-cut, and granular planner
  const sr = 24000;
  const len = sr * 2; // 2s
  const chL = new Float32Array(len);
  const chR = new Float32Array(len);
  const freq = 200; // period = 120 samples (5ms)
  for (let i = 0; i < len; i++) {
    chL[i] = 0.25 * Math.sin((2 * Math.PI * freq * i) / sr);
    chR[i] = 0.8 * Math.sin((2 * Math.PI * freq * i) / sr);
  }
  const buf = makeFakeAudioBuffer([chL, chR], sr);

  // Alignment recovers periodic phase match close to desiredSec
  const aligned = mod.alignGrainSourcePosition(buf, 0.5015, 0.2, 1.5, 0.12);
  assert.ok(aligned >= 0.5015 - 0.025 && aligned <= 0.5015 + 0.025);
  const alignedSample = Math.round(aligned * sr);
  assert.ok(Math.abs(chR[alignedSample] - chR[Math.round(0.2 * sr)]) < 0.08, 'should align waveform phase');

  // WeakMap caching & zero-crossing preference in micro-cut
  const env1 = mod.analyzeBufferMicroCutEnvelope(buf);
  const env2 = mod.analyzeBufferMicroCutEnvelope(buf);
  assert.equal(env1, env2, 'micro-cut envelope should be WeakMap-cached per buffer');

  const safeCut = mod.findSafeMicroCutSec({
    buffer: buf,
    requestedSec: 0.40125, // peak of 200 Hz sine (1/4 period = 0.00125s)
    minSec: 0.1,
    maxSec: 1.5,
    searchRadiusSec: 0.005,
  });
  const cutSample = Math.round(safeCut * sr);
  assert.ok(Math.abs(mod.sampleBufferMonoAt(buf, cutSample)) < 0.15, 'micro-cut should snap near zero crossing');

  // Streaming grain plan + step + envelope
  const streamPlan = mod.createStreamingGrainPlan({
    noteStart: 1.0,
    noteDuration: 0.6,
    safeOffsetSec: 0.1,
    sliceDurationSec: 0.8,
    bufferDuration: buf.duration,
    basePlaybackRate: 1.25,
    pitchCurves: [new Float32Array([0, 2, 0])],
    holdExactRate: false,
    quality: 'fragment',
    mode: 'grainy',
    tuning: { maxGrains: 32, microCutSafety: true, microCutSearchRadiusMs: 4 },
  });
  const step = { index: 0, when: 0, elasticRate: 1, srcStart: 0, bufferDurationArg: 0, actualGrainOut: 0 };
  const ok = mod.solveStreamingGrainStep(streamPlan, 2, step, (req, lo, hi, rad) =>
    mod.findSafeMicroCutSec({ buffer: buf, requestedSec: req, minSec: lo, maxSec: hi, searchRadiusSec: rad })
  );
  assert.equal(ok, true);
  assert.ok(step.when > 1.0 && step.actualGrainOut >= 0.003);
  const envCurve = new Float32Array(160);
  mod.fillStreamingGrainEnvelope(envCurve, step, streamPlan, 0.8, 0.01, 0.02, () => 1);
  assert.equal(envCurve[0], 0);
  assert.equal(envCurve[159], 0);
  assert.ok(envCurve[80] > 0);

  // Granular sequence planner with & without sourceEndSec and minimumScheduleLeadSec
  const seqPlan = mod.planGranularSequence({
    buffer: buf,
    currentTime: 0.99,
    noteStart: 1.0,
    noteEnd: 1.4,
    nominalDur: 0.4,
    safeOffsetSec: 0.2,
    sliceDurationSec: 0.6,
    playbackRate: 1.1,
    quality: 'fragment',
    tuning: {
      maxGrains: 24,
      grainTimeDitherMs: 2,
      grainSourceDitherMs: 3,
      sourceStartGuardMs: 2,
      microCutSafety: true,
      microCutSearchRadiusMs: 4,
    },
    minimumScheduleLeadSec: 0.015,
    sourceEndSec: 1.0,
  });
  assert.ok(seqPlan.grains.length > 0);
  assert.ok(seqPlan.lateSkippedGrains >= 1, 'lead guard should skip grains earlier than currentTime + minLead');
  for (const g of seqPlan.grains) {
    assert.ok(g.when >= 1.005);
    assert.ok(g.srcStart >= 0.2 && g.srcStart <= 1.0);
    assert.ok(g.actualGrainOut >= 0.003);
  }
});

test('TS-MOD-39 local-field curve sampling (clamped vs masked) parity', () => {
  const mod = loadTsMod39();
  const rnd = makeRng(0x39c0ffee);
  const curve = [0, 0.25, 0.75, 1, 0.5];
  const field = { range: { startRatio: 0.2, endRatio: 0.8 } };

  // Boundary behavior differences between u6 (clamped) and m6 (masked to 0 outside range)
  assert.equal(mod.sampleLocalFieldCurveClamped(field, 0.1, [0.4, 0.9]), 0.4);
  assert.equal(mod.sampleLocalFieldCurveClamped(field, 0.9, [0.4, 0.9]), 0.9);
  assert.equal(mod.sampleLocalFieldCurveMasked(field, [0.4, 0.9], 0.1), 0);
  assert.equal(mod.sampleLocalFieldCurveMasked(field, [0.4, 0.9], 0.9), 0);

  for (let i = 0; i < 200; i++) {
    const p = -0.2 + rnd() * 1.4;
    const expectedClamped = (() => {
      const r = clampNumLo(p, 0, 1);
      if (r <= 0.2) return curve[0];
      if (r >= 0.8) return curve[curve.length - 1];
      const s = clampNumLo((r - 0.2) / Math.max(1e-4, 0.8 - 0.2), 0, 1);
      const idx = clampNumLo(s * (curve.length - 1), 0, curve.length - 1);
      const lo = Math.floor(idx);
      const hi = Math.min(curve.length - 1, lo + 1);
      const f = idx - lo;
      return curve[lo] * (1 - f) + curve[hi] * f;
    })();
    assert.equal(mod.sampleLocalFieldCurveClamped(field, p, curve), expectedClamped);

    const expectedMasked = (() => {
      const r = clampNum(p, 0, 1);
      if (r < 0.2 || r > 0.8) return 0;
      const s = clampNum((r - 0.2) / Math.max(1e-4, 0.8 - 0.2), 0, 1);
      const idx = clampNum(s, 0, 1) * (curve.length - 1);
      const lo = Math.floor(idx);
      const hi = Math.min(curve.length - 1, lo + 1);
      const f = idx - lo;
      return curve[lo] + (curve[hi] - curve[lo]) * f;
    })();
    assert.equal(mod.sampleLocalFieldCurveMasked(field, curve, p), expectedMasked);
  }
});

test('TS-MOD-39 diagnostics sanitizer, CRC32, stored ZIP archive & event log formatting', () => {
  const mod = loadTsMod39();

  // Sanitizer edge cases
  const badObj = {};
  Object.defineProperty(badObj, 'boom', {
    enumerable: true,
    get() {
      throw new Error('secret');
    },
  });
  const deep = { a: { b: { c: { d: { e: { f: { g: 1 } } } } } } };
  const sanitized = mod.sanitizeDiagnosticValue({
    err: new TypeError('bad arg'),
    ab: new ArrayBuffer(12),
    ta: new Float32Array(4),
    arr: Array.from({ length: 80 }, (_, i) => i),
    bad: badObj,
    deep,
  });
  assert.equal(sanitized.err.name, 'TypeError');
  assert.equal(sanitized.err.message, 'bad arg');
  assert.deepEqual(sanitized.ab, { arrayBufferBytes: 12 });
  assert.deepEqual(sanitized.ta, { typedArray: 'Float32Array', byteLength: 16 });
  assert.equal(sanitized.arr.length, 64);
  assert.equal(sanitized.bad, '[unserializable]');
  assert.equal(sanitized.deep.a.b.c.d.e, '[depth-limit]');

  // Standard IEEE 802.3 CRC32 test vector: "123456789" -> 0xcbf43926
  const checkBytes = new TextEncoder().encode('123456789');
  assert.equal(mod.crc32Uint8(checkBytes), 0xcbf43926);

  // Stored ZIP archive structural verification
  const files = [
    { name: 'events.log', text: '0001 hello\n' },
    { name: 'meta/info.json', text: '{"ok":true}' },
  ];
  const fixedDate = new Date(2026, 11, 25, 14, 30, 12);
  const zip = mod.buildStoredZipArchive(files, fixedDate);
  const dv = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // Local file header 1 signature = 0x04034b50
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  // EOCD signature at zip.length - 22 = 0x06054b50
  const eocdOff = zip.byteLength - 22;
  assert.equal(dv.getUint32(eocdOff, true), 0x06054b50);
  assert.equal(dv.getUint16(eocdOff + 8, true), 2);
  assert.equal(dv.getUint16(eocdOff + 10, true), 2);
  const cdOffset = dv.getUint32(eocdOff + 16, true);
  // Central directory header signature = 0x02014b50
  assert.equal(dv.getUint32(cdOffset, true), 0x02014b50);

  // Event log formatter
  const log = mod.formatDiagnosticEventLog([
    { seq: 3, iso: '2026-12-25T00:00:00.000Z', perfMs: 12.3456, area: 'audio', event: 'tick' },
    { seq: 4, iso: '2026-12-25T00:00:01.000Z', perfMs: 99, area: 'rfl', event: 'arm', detail: { ok: true } },
  ]);
  assert.equal(
    log,
    '0003 2026-12-25T00:00:00.000Z +12.346ms [audio] tick\n' +
      '0004 2026-12-25T00:00:01.000Z +99.000ms [rfl] arm {"ok":true}\n'
  );
});

test('TS-MOD-39 manifest, barrel export & runtime consumer wiring', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const mainBundle = manifest.sources.find((s) => s.id === 'js-010-main-bundle');
  assert.ok(mainBundle, 'js-010-main-bundle must exist');
  const modIdx = mainBundle.files.indexOf('src/ts/runtime/grainSyncAndDiagnostics.ts');
  const timingIdx = mainBundle.files.indexOf('src/runtime/instrument/05_timing_and_admission.js');
  const grainIdx = mainBundle.files.indexOf('src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js');
  assert.ok(modIdx >= 0, 'grainSyncAndDiagnostics.ts must be in js-010-main-bundle');
  assert.ok(modIdx < timingIdx, 'grainSyncAndDiagnostics.ts must precede 05_timing_and_admission.js');
  assert.ok(modIdx < grainIdx, 'grainSyncAndDiagnostics.ts must precede 05a_resident_raw_cache_and_grain_sync.js');

  const barrel = fs.readFileSync(path.join(ROOT, 'src/ts/index.ts'), 'utf8');
  assert.match(barrel, /export \* as grainSyncAndDiagnostics from '\.\/runtime\/grainSyncAndDiagnostics';/);

  const src05 = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/05_timing_and_admission.js'), 'utf8');
  assert.match(src05, /__XenTs_grainSyncAndDiagnostics\.pseudoRandomSigned/);
  assert.match(src05, /__XenTs_grainSyncAndDiagnostics\.GRAIN_HANN_WINDOW_160/);
  assert.doesNotMatch(src05, /new Float32Array\(160\)/);

  const src05a = fs.readFileSync(
    path.join(ROOT, 'src/runtime/instrument/05a_resident_raw_cache_and_grain_sync.js'),
    'utf8'
  );
  assert.match(src05a, /__XenTs_grainSyncAndDiagnostics\.alignGrainSourcePosition/);
  assert.match(src05a, /__XenTs_grainSyncAndDiagnostics\.planGranularSequence/);
  assert.match(src05a, /__XenTs_grainSyncAndDiagnostics\.buildStoredZipArchive/);
  assert.doesNotMatch(src05a, /new Float32Array\(\s*Array\.from\(\{\s*length:\s*160/);
});
