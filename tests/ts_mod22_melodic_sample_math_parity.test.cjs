'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsModules() {
  const localFieldCode = compileOne(path.join(ROOT, 'src/ts/runtime/localFieldCurves.ts'));
  const sampleMathCode = compileOne(path.join(ROOT, 'src/ts/runtime/melodicSampleMath.ts'));
  const localField = new Function(`${localFieldCode}\nreturn __XenTs_localFieldCurves;`)();
  const sampleMath = new Function(
    '__XenTs_localFieldCurves',
    `const prev = globalThis.__XenTs_localFieldCurves;
     globalThis.__XenTs_localFieldCurves = __XenTs_localFieldCurves;
     try { ${sampleMathCode}\nreturn __XenTs_melodicSampleMath; }
     finally { if (prev === undefined) delete globalThis.__XenTs_localFieldCurves; else globalThis.__XenTs_localFieldCurves = prev; }`
  )(localField);
  assert.ok(localField, 'must export __XenTs_localFieldCurves');
  assert.ok(sampleMath, 'must export __XenTs_melodicSampleMath');
  return { localField, sampleMath };
}

function makePrng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

// Legacy reference implementations from src/runtime/instrument/03_selection_and_recording_tools.js
function buildLegacyRef(lfMod) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clamp01 = (v) => clamp(Number.isFinite(v) ? v : 0, 0, 1);
  const clampSigned = (v) => clamp(Number.isFinite(v) ? v : 0, -1, 1);
  const RES_DEFAULT = lfMod.DEFAULT_LOCAL_FIELD_RESOLUTION;
  const RES_MIN = lfMod.MIN_LOCAL_FIELD_RESOLUTION;
  const RES_MAX = lfMod.MAX_LOCAL_FIELD_RESOLUTION;
  const RANGE_DEFAULT = lfMod.DEFAULT_LOCAL_FIELD_RANGE;

  function Dx(idOverride) {
    const t = lfMod.createDefaultTargetSlot(RES_DEFAULT);
    const n = lfMod.createDefaultTargetSlot(RES_DEFAULT);
    return {
      id: idOverride ?? 'fixed-id',
      geometryKind: 'linear-strip',
      interpreterKind: 'dynamic-fade',
      enabled: true,
      bypassed: false,
      referenceLevel: 0,
      range: { ...RANGE_DEFAULT },
      edgeHandles: { ...t.edgeHandles },
      baseCurve: { kind: 'linear' },
      deformation: {
        ...t.deformation,
        curve: [...t.deformation.curve],
        interior: [...t.deformation.interior],
        xOffsets: [...t.deformation.xOffsets],
      },
      targetSlots: { 'dynamic-fade': t, 'pitch-elastic': n },
    };
  }

  function lh(e) {
    return {
      ...e,
      range: { ...e.range },
      edgeHandles: { ...e.edgeHandles },
      baseCurve: { ...e.baseCurve },
      deformation: {
        ...e.deformation,
        curve: [...e.deformation.curve],
        interior: [...e.deformation.interior],
        xOffsets: [...e.deformation.xOffsets],
      },
      targetSlots: e.targetSlots
        ? {
            'dynamic-fade': e.targetSlots['dynamic-fade']
              ? lfMod.cloneTargetSlot(e.targetSlots['dynamic-fade'])
              : undefined,
            'pitch-elastic': e.targetSlots['pitch-elastic']
              ? lfMod.cloneTargetSlot(e.targetSlots['pitch-elastic'])
              : undefined,
          }
        : undefined,
    };
  }

  function ai(e) {
    const t = e ? lh(e) : Dx('fallback-id');
    const n = t.interpreterKind === 'pitch-elastic' ? 'pitch-elastic' : 'dynamic-fade';
    const r = Math.max(RES_MIN, Math.min(RES_MAX, Math.round(t.deformation?.resolution || RES_DEFAULT)));
    let a = clamp01(t.range?.startRatio ?? RANGE_DEFAULT.startRatio);
    let o = clamp01(t.range?.endRatio ?? RANGE_DEFAULT.endRatio);
    if (o < a + 0.05) {
      const mid = (a + o) * 0.5;
      a = clamp01(mid - 0.025);
      o = clamp01(mid + 0.025);
      if (o < a + 0.05) {
        a = clamp01(Math.min(a, 0.95));
        o = clamp01(Math.max(o, a + 0.05));
      }
    }
    const i =
      Array.isArray(t.deformation?.curve) && t.deformation.curve.length
        ? t.deformation.curve
        : lfMod.legacyResolveLocalFieldCurve(t, r);
    const s = lfMod.resampleCurve(i, r);
    s[0] = clampSigned(s[0] ?? t.edgeHandles?.left ?? 0);
    s[s.length - 1] = clampSigned(s[s.length - 1] ?? t.edgeHandles?.right ?? 0);
    const l = lfMod.sanitizeTargetSlot(
      {
        edgeHandles: {
          left: clampSigned(t.edgeHandles?.left ?? s[0] ?? 0),
          right: clampSigned(t.edgeHandles?.right ?? s[s.length - 1] ?? 0),
        },
        deformation: {
          resolution: r,
          curve: s,
          interior: [...s],
          xOffsets: new Array(r).fill(0),
          smoothing: clamp(Number.isFinite(t.deformation?.smoothing) ? t.deformation.smoothing : 0.42, 0, 1),
          seed: Number.isFinite(t.deformation?.seed) ? t.deformation.seed : undefined,
        },
      },
      r
    );
    const c = t.targetSlots ?? {};
    const d = lfMod.sanitizeTargetSlot(n === 'dynamic-fade' ? l : c['dynamic-fade'], r);
    const p = lfMod.sanitizeTargetSlot(n === 'pitch-elastic' ? l : c['pitch-elastic'], r);
    const f = n === 'pitch-elastic' ? p : d;
    const h = {
      id: t.id || 'fallback-id',
      geometryKind: 'linear-strip',
      interpreterKind: n,
      enabled: t.enabled !== false,
      bypassed: !!t.bypassed,
      referenceLevel: 0,
      range: { startRatio: a, endRatio: o },
      edgeHandles: { ...f.edgeHandles },
      baseCurve: { kind: t.baseCurve?.kind === 'smooth' ? 'smooth' : 'linear' },
      deformation: {
        ...f.deformation,
        curve: [...f.deformation.curve],
        interior: [...f.deformation.interior],
        xOffsets: [...f.deformation.xOffsets],
      },
      targetSlots: { 'dynamic-fade': d, 'pitch-elastic': p },
    };
    lfMod.syncEdgeHandles(h);
    return h;
  }

  function H5(e, t, n) {
    const r = ai(e);
    const a = lh(r);
    const o = clampSigned(t === 'left' ? n : a.edgeHandles.left);
    const i = clampSigned(t === 'right' ? n : a.edgeHandles.right);
    a.deformation.curve = lfMod.rebaseCurveBetweenHandles(a.deformation.curve, a.edgeHandles.left, a.edgeHandles.right, o, i);
    a.deformation.interior = [...a.deformation.curve];
    a.edgeHandles = { left: o, right: i };
    return ai(a);
  }

  function Yf(e, t) {
    const n = ai(e);
    if (n.interpreterKind === t) return n;
    const r = n.deformation.resolution;
    const a = n.interpreterKind === 'pitch-elastic' ? 'pitch-elastic' : 'dynamic-fade';
    const o = lfMod.sanitizeTargetSlot({ edgeHandles: n.edgeHandles, deformation: n.deformation }, r);
    const i = lfMod.sanitizeTargetSlot(n.targetSlots?.[t], r);
    const s = lh(n);
    s.targetSlots = { ...(n.targetSlots ?? {}), [a]: o, [t]: i };
    s.interpreterKind = t;
    s.edgeHandles = { ...i.edgeHandles };
    s.deformation = {
      ...i.deformation,
      curve: [...i.deformation.curve],
      interior: [...i.deformation.interior],
      xOffsets: [...i.deformation.xOffsets],
    };
    return ai(s);
  }

  function W5(e, t, n, r, a) {
    const o = ai(e);
    const i = lh(o);
    const s = i.deformation.curve.length;
    const l = clamp(Math.round(t), 0, Math.max(0, s - 1));
    const c = clamp(Math.round(n), 0, Math.max(0, s - 1));
    const d = Math.max(1, Math.abs(c - l));
    for (let p = 0; p <= d; p += 1) {
      const f = p / d;
      const h = Math.round(l + (c - l) * f);
      const y = clampSigned(r + (a - r) * f);
      i.deformation.curve[h] = y;
    }
    i.deformation.interior = [...i.deformation.curve];
    lfMod.syncEdgeHandles(i);
    return ai(i);
  }

  function gc(e, t = e.deformation.resolution) {
    const n = ai(e);
    const r = Math.max(RES_MIN, Math.min(RES_MAX, Math.round(t || n.deformation.resolution || RES_DEFAULT)));
    const a = lfMod.resampleCurve(n.deformation.curve, r);
    const o = lfMod.createLinearCurve(a[0] ?? 0, a[a.length - 1] ?? 0, r);
    const i = new Array(r).fill(0).map((_, s) => (r <= 1 ? 0 : s / Math.max(1, r - 1)));
    return { base: o, resolved: a, polylineX: i, polylineY: [...a] };
  }

  const IF = (e) => clamp(1 + clampSigned(e) * 0.95, 0, 2);
  const vS = (e) => clampSigned(e) * 12;

  function kj(e) {
    const t = Math.min(e.length, Math.floor(e.sampleRate * 1.5));
    const n = new Float32Array(t);
    const r = Math.max(1, e.numberOfChannels);
    for (let a = 0; a < r; a += 1) {
      const o = e.getChannelData(a);
      for (let i = 0; i < t; i += 1) n[i] += (o[i] ?? 0) / r;
    }
    return n;
  }

  function bee(e, t) {
    const n = e.length;
    if (n < 32) return null;
    let r = 0;
    for (let m = 0; m < n; m += 1) r += e[m] * e[m];
    if (((r = Math.sqrt(r / n)), r < 0.01)) return null;
    let a = 0;
    let o = n - 1;
    while (a < n && Math.abs(e[a]) < 0.02) a += 1;
    while (o > a && Math.abs(e[o]) < 0.02) o -= 1;
    const i = e.slice(a, o + 1);
    if (i.length < 32) return null;
    const s = Math.max(8, Math.floor(t / 1200));
    const l = Math.min(i.length - 1, Math.ceil(t / 40));
    let c = -1;
    let d = -Infinity;
    for (let m = s; m <= l; m += 1) {
      let v = 0;
      for (let g = 0; g < i.length - m; g += 1) v += i[g] * i[g + m];
      if (v > d) {
        d = v;
        c = m;
      }
    }
    if (c <= 0) return null;
    const p = t / c;
    return !Number.isFinite(p) || p < 30 || p > 4000 ? null : p;
  }

  function Xp(e) {
    if (e.baseHz == null) return 'estimated pitch base not yet determined';
    return e.baseHzSource === 'manual'
      ? `gesetzter Pitchanker ${e.baseHz.toFixed(1)} Hz`
      : `estimated pitch base ${e.baseHz.toFixed(1)} Hz`;
  }

  function Ree(e) {
    const t = e.buffer;
    const n = Number.isFinite(t.length) ? Math.max(0, t.length) : 0;
    const r = Number.isFinite(t.numberOfChannels) ? Math.max(1, t.numberOfChannels) : 1;
    return n * r * Float32Array.BYTES_PER_ELEMENT;
  }

  function FF(e, nowMs) {
    if (e.ctx.state !== 'running') return { fresh: false, reason: 'context-not-running' };
    const t = Number.isFinite(e.scheduledStartTime) ? Number(e.scheduledStartTime) : null;
    if (t !== null && e.ctx.currentTime - t > (e.maxScheduledLatenessSec ?? 0.04))
      return { fresh: false, reason: 'scheduled-onset-stale' };
    if (t === null && nowMs - e.requestedAtMs > (e.maxWallAgeMs ?? 48))
      return { fresh: false, reason: 'wall-clock-stale' };
    if (Number.isFinite(e.requestedAudioTime) && e.ctx.currentTime - Number(e.requestedAudioTime) > (e.maxAudioAgeSec ?? 0.08))
      return { fresh: false, reason: 'audio-clock-stale' };
    return { fresh: true, reason: 'fresh' };
  }

  function Iee(e) {
    if (!e) return null;
    for (const t of ['resident-elastic-sample:', 'resident-sample:', 'sample:']) {
      if (!e.startsWith(t)) continue;
      return e.slice(t.length).trim() || null;
    }
    return null;
  }

  return { Dx, lh, ai, H5, Yf, W5, gc, IF, vS, kj, bee, Xp, Ree, FF, Iee };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log('  [PASS]', name);
}

console.log('TS-MOD-22 Local-Field Extension & Melodic Sample Math Parity');
const { localField, sampleMath } = loadTsModules();
const LEGACY = buildLegacyRef(localField);

test('500 randomized cases: Local-Field state, handles, interpreter switch, painting, plot, gain/pitch', () => {
  const rand = makePrng(0x22a1b3c4);
  for (let i = 0; i < 500; i += 1) {
    const id = `lf-${i}`;
    const baseField = localField.createDefaultLocalField(id);
    const refField = LEGACY.Dx(id);
    assert.deepEqual(baseField, refField);

    const startRatio = rand() * 1.2 - 0.1;
    const endRatio = rand() * 1.2 - 0.1;
    const res = Math.floor(rand() * 110);
    const curveLen = 4 + Math.floor(rand() * 32);
    const curve = Array.from({ length: curveLen }, () => rand() * 3 - 1.5);
    const input = {
      ...baseField,
      interpreterKind: rand() > 0.5 ? 'pitch-elastic' : 'dynamic-fade',
      enabled: rand() > 0.2,
      bypassed: rand() > 0.7,
      range: { startRatio, endRatio },
      edgeHandles: { left: rand() * 3 - 1.5, right: rand() * 3 - 1.5 },
      baseCurve: { kind: rand() > 0.5 ? 'smooth' : 'linear' },
      deformation: {
        resolution: res,
        curve,
        interior: [...curve],
        xOffsets: new Array(curveLen).fill(0),
        smoothing: rand() * 1.5 - 0.2,
      },
    };

    const tsSan = localField.sanitizeLocalField(input);
    const refSan = LEGACY.ai(input);
    assert.deepEqual(tsSan, refSan);

    const side = rand() > 0.5 ? 'left' : 'right';
    const val = rand() * 2.5 - 1.25;
    assert.deepEqual(
      localField.setLocalFieldEdgeHandle(tsSan, side, val),
      LEGACY.H5(refSan, side, val)
    );

    const targetInterp = rand() > 0.5 ? 'pitch-elastic' : 'dynamic-fade';
    assert.deepEqual(
      localField.switchLocalFieldInterpreter(tsSan, targetInterp),
      LEGACY.Yf(refSan, targetInterp)
    );

    const fromIdx = Math.floor(rand() * 40) - 5;
    const toIdx = Math.floor(rand() * 40) - 5;
    const fromVal = rand() * 2.4 - 1.2;
    const toVal = rand() * 2.4 - 1.2;
    assert.deepEqual(
      localField.paintLocalFieldSegment(tsSan, fromIdx, toIdx, fromVal, toVal),
      LEGACY.W5(refSan, fromIdx, toIdx, fromVal, toVal)
    );

    const plotCount = 6 + Math.floor(rand() * 64);
    assert.deepEqual(
      localField.resolveLocalFieldPlot(tsSan, plotCount),
      LEGACY.gc(refSan, plotCount)
    );

    const scalar = rand() * 3 - 1.5;
    assert.equal(localField.localFieldVolumeGain(scalar), LEGACY.IF(scalar));
    assert.equal(localField.localFieldPitchSemitones(scalar), LEGACY.vS(scalar));
  }
});

test('Local-Field brush deformation and target-slot reset preserve invariants and bounds', () => {
  const field = localField.createDefaultLocalField('brush-1');
  const brushed = localField.applyLocalFieldBrushDeformation(field, 'warp', {
    focusRatio: 0.45,
    focusValue: 0.2,
    radiusPx: 48,
    intensity: 0.8,
    hardness: 0.75,
    fluidity: 0.5,
    deltaValue: 0.65,
    deltaRatio: 0.15,
    plotWidth: 320,
    plotHeight: 140,
  });
  assert.equal(brushed.deformation.curve.length, field.deformation.resolution);
  assert.ok(brushed.deformation.curve.some((v) => Math.abs(v) > 1e-3), 'brush must deform curve');
  for (const v of brushed.deformation.curve) {
    assert.ok(v >= -1 && v <= 1, 'deformed curve must stay in [-1, 1]');
  }
  const reset = localField.resetLocalFieldTargetSlot(brushed, 'dynamic-fade');
  assert.ok(reset.deformation.curve.every((v) => v === 0), 'reset slot must restore flat curve');
  const plot = localField.resolveLocalFieldPlotForInterpreter(brushed, 'pitch-elastic', 96);
  assert.equal(plot.resolved.length, 96);
});

test('500 randomized cases: mixdown, pitch autocorrelation/DFT, labels, metadata, bytes, freshness, refs', () => {
  const rand = makePrng(0x5522ff11);
  for (let i = 0; i < 500; i += 1) {
    // 1. Mixdown
    const sr = 8000;
    const len = 32 + Math.floor(rand() * 256);
    const chCount = 1 + Math.floor(rand() * 3);
    const chData = Array.from({ length: chCount }, () => {
      const a = new Float32Array(len);
      for (let k = 0; k < len; k += 1) a[k] = rand() * 2 - 1;
      return a;
    });
    const fakeBuf = {
      length: len,
      sampleRate: sr,
      numberOfChannels: chCount,
      getChannelData: (c) => chData[c],
    };
    assert.deepEqual(sampleMath.mixdownBufferToMonoSlice(fakeBuf), LEGACY.kj(fakeBuf));

    // 2. Autocorrelation pitch on periodic sine wave
    const hzTarget = 80 + rand() * 600;
    const sine = new Float32Array(256);
    for (let k = 0; k < sine.length; k += 1) {
      sine[k] = 0.5 * Math.sin((2 * Math.PI * hzTarget * k) / sr);
    }
    assert.equal(sampleMath.estimatePitchAutocorrelation(sine, sr), LEGACY.bee(sine, sr));

    // 3. Label formatting
    const baseHz = rand() > 0.2 ? 50 + rand() * 1000 : null;
    const baseHzSource = rand() > 0.5 ? 'manual' : 'estimated';
    assert.equal(
      sampleMath.formatBaseHzLabel({ baseHz, baseHzSource }),
      LEGACY.Xp({ baseHz, baseHzSource })
    );

    // 4. Decoded bytes
    const entry = {
      buffer: {
        length: Math.floor(rand() * 100000) - 500,
        numberOfChannels: Math.floor(rand() * 6) - 1,
      },
    };
    assert.equal(sampleMath.estimateDecodedAudioBytes(entry), LEGACY.Ree(entry));

    // 5. Freshness policy
    const nowMs = 1000 + rand() * 500;
    const freshnessInput = {
      ctx: {
        state: rand() > 0.15 ? 'running' : 'suspended',
        currentTime: 5 + rand() * 2,
      },
      scheduledStartTime: rand() > 0.4 ? 5 + rand() * 2 : null,
      maxScheduledLatenessSec: 0.04,
      requestedAtMs: nowMs - rand() * 100,
      maxWallAgeMs: 48,
      requestedAudioTime: rand() > 0.4 ? 5 + rand() * 2 : null,
      maxAudioAgeSec: 0.08,
    };
    assert.deepEqual(
      sampleMath.evaluatePlaybackRequestFreshness(freshnessInput, nowMs),
      LEGACY.FF(freshnessInput, nowMs)
    );

    // 6. Instrument ref parsing
    const prefixes = ['resident-elastic-sample:', 'resident-sample:', 'sample:', 'nodal:', ''];
    const pref = prefixes[Math.floor(rand() * prefixes.length)];
    const ref = rand() > 0.1 ? `${pref}  id_${i}  ` : null;
    assert.equal(sampleMath.extractSampleIdFromInstrumentRef(ref), LEGACY.Iee(ref));
  }

  // DFT fallback on pure 440 Hz tone
  const sr = 8192;
  const tone = new Float32Array(2048);
  for (let k = 0; k < tone.length; k += 1) {
    tone[k] = Math.sin((2 * Math.PI * 440 * k) / sr);
  }
  const dftHz = sampleMath.estimatePitchDftFallback({
    length: tone.length,
    sampleRate: sr,
    numberOfChannels: 1,
    getChannelData: () => tone,
  });
  assert.ok(dftHz !== null && Math.abs(dftHz - 440) < 6, `expected ~440 Hz, got ${dftHz}`);

  // Metadata projection + sample ID format
  const projected = sampleMath.projectSampleMetadata(
    {
      id: 's1',
      name: 'Kick',
      baseHz: 110,
      durationSec: 0.5,
      createdAt: 123456,
      sizeBytes: 4096,
      tempoPitchLinked: true,
      playbackDurationSec: 0.5,
      volumeEnvelope: localField.createDefaultLocalField('vol'),
      pitchEnvelope: localField.createDefaultLocalField('pit'),
    },
    localField.sanitizeLocalField
  );
  assert.equal(projected.baseHzSource, 'estimated');
  assert.equal(projected.volumeEnvelope.interpreterKind, 'dynamic-fade');
  assert.equal(projected.pitchEnvelope.interpreterKind, 'pitch-elastic');
  assert.equal(projected.origin, 'browserLocal');
  assert.equal(projected.syncState, 'localOnly');
  assert.match(sampleMath.createSampleId(), /^sample-\d+-[a-z0-9]+$/);
});

test('Manifest ordering and consumer wiring in 03_selection_and_recording_tools.js', () => {
  const manifestText = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const lfIdx = manifestText.indexOf('"src/ts/runtime/localFieldCurves.ts"');
  const smIdx = manifestText.indexOf('"src/ts/runtime/melodicSampleMath.ts"');
  const consumerIdx = manifestText.indexOf('"src/runtime/instrument/03_selection_and_recording_tools.js"');
  assert.ok(lfIdx > 0 && smIdx > 0 && consumerIdx > 0);
  assert.ok(lfIdx < smIdx && smIdx < consumerIdx, 'TS modules must precede consumer');

  const consumerSrc = fs.readFileSync(
    path.join(ROOT, 'src/runtime/instrument/03_selection_and_recording_tools.js'),
    'utf8'
  );
  assert.ok(consumerSrc.includes('__XenTs_localFieldCurves'));
  assert.ok(consumerSrc.includes('__XenTs_melodicSampleMath'));
  for (const sym of [
    'createDefaultLocalField: Dx',
    'sanitizeLocalField: ai',
    'applyLocalFieldBrushDeformation: mee',
    'mixdownBufferToMonoSlice: kj',
    'estimatePitchAutocorrelation: bee',
    'estimatePitchDftFallback: yee',
    'projectSampleMetadata: fw',
    'evaluatePlaybackRequestFreshness: FF',
    'extractSampleIdFromInstrumentRef: Iee',
  ]) {
    assert.ok(consumerSrc.includes(sym), `consumer must delegate to ${sym}`);
  }
});

console.log(`ALL ${passed} TS-MOD-22 parity tests passed.`);
