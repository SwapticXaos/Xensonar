'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsModule() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/carrierBodyProfiles.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_carrierBodyProfiles;`)();
  assert.ok(mod, 'must export __XenTs_carrierBodyProfiles');
  return mod;
}

// Pre-TS-MOD-21 legacy JS reference implementations from src/app/forge/04_profiles_and_body_models.js
const LEGACY = (() => {
  const Bp = { carrierFidelity: 0.72, donorLoad: 0.45, materialFocus: 0.5, leakProtection: 0.68 };
  const JLe = {
    custom: { ...Bp },
    carrier_strict: { carrierFidelity: 0.86, donorLoad: 0.34, materialFocus: 0.44, leakProtection: 0.82 },
    resonant_voice: { carrierFidelity: 0.8, donorLoad: 0.52, materialFocus: 0.28, leakProtection: 0.86 },
    noisy_cluster: { carrierFidelity: 0.58, donorLoad: 0.72, materialFocus: 0.78, leakProtection: 0.48 },
    experimental_loose: { carrierFidelity: 0.42, donorLoad: 0.84, materialFocus: 0.63, leakProtection: 0.18 },
  };
  const br = (e) => (Number.isFinite(e) ? Math.max(0, Math.min(1, e)) : 0);
  const ZLe = (e, t, n) => e + (t - e) * n;
  const jQ = (e, t) => {
    if (!e.length) return 0;
    const n = Math.max(0, Math.min(e.length - 1, t));
    const r = Math.floor(n);
    const a = Math.min(e.length - 1, r + 1);
    const o = n - r;
    const i = e[r] ?? 0;
    const s = e[a] ?? i;
    return i * (1 - o) + s * o;
  };
  const eBe = (e, t) => {
    const n = e.length ? e.map((r) => br(r)) : [0, 1];
    return t <= 1
      ? [n[0] ?? 0]
      : n.length === t
        ? n
        : new Array(t).fill(0).map((_, a) => {
            const i = (a / Math.max(1, t - 1)) * Math.max(0, n.length - 1);
            return jQ(n, i);
          });
  };
  const Lk = (e, t, n) => (t <= 0 ? 0 : br(1 - Math.abs(n - e) / t));
  const GQ = (e) => ({
    carrierFidelity: br(e.carrierFidelity ?? Bp.carrierFidelity),
    donorLoad: br(e.donorLoad ?? Bp.donorLoad),
    materialFocus: br(e.materialFocus ?? Bp.materialFocus),
    leakProtection: br(e.leakProtection ?? Bp.leakProtection),
  });
  const HQ = (e) => ({ ...JLe[e] });
  const detail = (a, o, i, s) => {
    const l = Lk(0.2, 0.28, i);
    const c = Lk(0.5, 0.24, i);
    const d = Lk(0.78, 0.26, i);
    const p = br((i - 0.52) / 0.48);
    const f = br((0.6 - i) / 0.6);
    return {
      verticalFidelity: br(0.18 + 0.82 * a),
      continuityFidelity: br(0.12 + 0.88 * Math.pow(a, 0.85)),
      sparseRespect: br(0.16 + 0.84 * a),
      anchorFocus: br(0.22 + 0.78 * a * (1 - o * 0.18)),
      resonanceLoad: br(o * (0.25 + 0.75 * l)),
      residualLoad: br(o * (0.2 + 0.8 * d)),
      transientLoad: br(o * (0.18 + 0.82 * p)),
      microModulationLoad: br(o * (0.2 + 0.45 * c + 0.2 * l) * (1 - s * 0.35)),
      bandwidthSpread: br(0.16 + o * 0.44 + d * 0.22 + (1 - a) * 0.18),
      inharmonicFreedom: br(0.12 + d * 0.38 + p * 0.18 + (1 - a) * 0.2 + c * 0.12),
      zoneCoupling: br(0.14 + (1 - a) * 0.28 + o * 0.22 + c * 0.18 + d * 0.12),
      polyAnchorBlend: br(0.2 + a * 0.42 + o * 0.12 + c * 0.16 + d * 0.08),
      prosodySuppression: br(0.08 + 0.92 * s),
      sequenceDecoupling: br(0.1 + 0.9 * Math.pow(s, 0.85)),
      cellDisentanglement: br(0.06 + 0.94 * s),
      orderednessPenalty: br(0.08 + s * (0.58 + 0.22 * f + 0.12 * o)),
    };
  };
  const Ti = (e) => {
    if (e === null || typeof e !== 'object') return JSON.stringify(e);
    if (Array.isArray(e)) return `[${e.map(Ti).join(',')}]`;
    return `{${Object.keys(e).sort().map((n) => `${JSON.stringify(n)}:${Ti(e[n])}`).join(',')}}`;
  };
  const jBe = (e) => {
    let t = 2166136261;
    for (let n = 0; n < e.length; n += 1) {
      t ^= e.charCodeAt(n);
      t = Math.imul(t, 16777619);
    }
    return (t >>> 0).toString(36);
  };
  const da = (e) => {
    let t = 0;
    for (let n = 0; n < e.length; n += 1) t = (t * 31 + e.charCodeAt(n)) >>> 0;
    return t.toString(36);
  };
  const _n = (e) => Math.round(e * 1e3) / 1e3;
  const y0 = (e, t, n) => (Number.isFinite(e) ? Math.max(t, Math.min(n, e)) : t);
  const Bk = (e, t, n) => Math.round(y0(e, t, n));
  const jf = (e) => y0(e, 0, 1);
  const VBe = (e) => ({
    maxVoices: Bk(e.maxVoices, 1, 512),
    maxLines: Bk(e.maxLines, 1, 512),
    maxWindows: Bk(e.maxWindows, 1, 256),
    minVoiceDurationBeats: y0(e.minVoiceDurationBeats, 0, 8),
    fadeInBeats: y0(e.fadeInBeats, 0, 4),
    fadeOutBeats: y0(e.fadeOutBeats, 0, 4),
    densityCompression: jf(e.densityCompression),
    energyThreshold: jf(e.energyThreshold),
    clusterMergeStrength: jf(e.clusterMergeStrength),
    microOffsetStrength: jf(e.microOffsetStrength),
    localFieldDepth: jf(e.localFieldDepth),
    stretchElasticity: jf(e.stretchElasticity),
    headroomDb: y0(e.headroomDb, -36, 3),
    safetyMode: e.safetyMode === 'frei' || e.safetyMode === 'streng' ? e.safetyMode : 'ausgewogen',
  });
  const WBe = (e) =>
    da(
      [
        e.maxVoices,
        e.maxLines,
        e.maxWindows,
        _n(e.minVoiceDurationBeats),
        _n(e.fadeInBeats),
        _n(e.fadeOutBeats),
        _n(e.densityCompression),
        _n(e.energyThreshold),
        _n(e.clusterMergeStrength),
        _n(e.microOffsetStrength),
        _n(e.localFieldDepth),
        _n(e.stretchElasticity),
        _n(e.headroomDb),
        e.safetyMode,
      ].join('|')
    );
  const ix = {
    maxVoices: [1, 20], attackMs: [2, 240], releaseMs: [8, 300], glideMs: [0, 180],
    outputGain: [0, 1.5], vowel: [0, 4], formantShift: [-10, 10], breath: [0, 1],
    presence: [0, 1], vibratoCents: [0, 120], vibratoHz: [2, 8], humanize: [0, 1],
    fmDepth: [0, 4], acidColor: [0, 2],
  };
  const xR = (e, t) => {
    const n = {
      maxVoices: e === 'fm' ? 12 : e === 'acid' ? 14 : 16,
      attackMs: 14, releaseMs: 72, glideMs: 14, outputGain: 1, vowel: 0, formantShift: 0,
      breath: 0.06, presence: 0.5, vibratoCents: 45, vibratoHz: 5, humanize: 0.22,
      fmDepth: 1, acidColor: 1,
    };
    for (const r of Object.keys(ix)) {
      const a = t?.[e]?.[r];
      if (typeof a === 'number' && Number.isFinite(a)) n[r] = Math.min(ix[r][1], Math.max(ix[r][0], a));
    }
    n.maxVoices = Math.round(n.maxVoices);
    return n;
  };
  const XQ = {
    sine: 0.48, triangle: 0.34, sawtooth: 0.14, square: 0.04, sub: 0.12, overtone: 0.16,
    detuneCents: 5, harmonicSpread: 0.18, filterFrequency: 1650, filterQ: 0.9,
    attackScale: 0.08, releaseScale: 0.42, transientGain: 0.1, panSpread: 0.14,
    drive: 0.18, outputGain: 0.82,
  };
  const YBe = (e) => {
    const t = { ...XQ, ...(e ?? {}) };
    return {
      sine: y0(t.sine, 0, 1), triangle: y0(t.triangle, 0, 1), sawtooth: y0(t.sawtooth, 0, 1),
      square: y0(t.square, 0, 1), sub: y0(t.sub, 0, 1), overtone: y0(t.overtone, 0, 1),
      detuneCents: y0(t.detuneCents, -48, 48), harmonicSpread: y0(t.harmonicSpread, 0, 1),
      filterFrequency: y0(t.filterFrequency, 160, 7200), filterQ: y0(t.filterQ, 0.1, 8),
      attackScale: y0(t.attackScale, 0.005, 0.6), releaseScale: y0(t.releaseScale, 0.04, 1.4),
      transientGain: y0(t.transientGain, 0, 0.45), panSpread: y0(t.panSpread, 0, 0.65),
      drive: y0(t.drive, 0, 1), outputGain: y0(t.outputGain, 0.18, 1),
    };
  };
  return { br, ZLe, jQ, eBe, Lk, GQ, HQ, detail, Ti, jBe, da, _n, VBe, WBe, xR, YBe };
})();

function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const TS = loadTsModule();
const rand = makePrng(0x21c0ffee);

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

console.log('TS-MOD-21 Carrier Body & Profile Domain Differential Parity Suite');

test('500 randomized cases: transfer macro axes, curve resampling & 16-field detail projection', () => {
  const presets = ['custom', 'carrier_strict', 'resonant_voice', 'noisy_cluster', 'experimental_loose'];
  for (let i = 0; i < 500; i++) {
    const a = rand();
    const o = rand();
    const m = rand();
    const s = rand();
    assert.deepEqual(TS.projectTransferProfileDetail(a, o, m, s), LEGACY.detail(a, o, m, s));

    const preset = presets[i % presets.length];
    assert.deepEqual(TS.getTransferMacroPreset(preset), LEGACY.HQ(preset));

    const rawAxes = {
      carrierFidelity: i % 17 === 0 ? NaN : rand() * 1.6 - 0.3,
      donorLoad: rand() * 1.4 - 0.2,
      materialFocus: i % 19 === 0 ? undefined : rand(),
      leakProtection: rand() * 1.3 - 0.15,
    };
    assert.deepEqual(TS.sanitizeTransferMacroAxes(rawAxes), LEGACY.GQ(rawAxes));

    const len = 1 + (i % 7);
    const samples = Array.from({ length: len }, () => rand() * 1.4 - 0.2);
    const targetLen = 1 + (i % 12);
    assert.deepEqual(TS.resampleUnitCurve(samples, targetLen), LEGACY.eBe(samples, targetLen));
    assert.equal(TS.triangularWindow(0.4, i % 11 === 0 ? 0 : 0.25, m), LEGACY.Lk(0.4, i % 11 === 0 ? 0 : 0.25, m));
  }
});

test('500 randomized cases: deterministic hashing, machine param sanitization & reader settings', () => {
  const safeties = ['ausgewogen', 'frei', 'streng', 'invalid', null];
  const branches = ['fm', 'acid', 'vocal'];
  for (let i = 0; i < 500; i++) {
    const obj = { z: i, a: [rand(), 'x', null, { b: i % 3, a: true }] };
    const sTs = TS.stableStringify(obj);
    const sLg = LEGACY.Ti(obj);
    assert.equal(sTs, sLg);
    assert.equal(TS.fnv1aHash36(sTs), LEGACY.jBe(sLg));
    assert.equal(TS.djb31Hash36(sTs), LEGACY.da(sLg));

    const rawMachine = {
      maxVoices: rand() * 700 - 50,
      maxLines: rand() * 700 - 50,
      maxWindows: rand() * 350 - 20,
      minVoiceDurationBeats: rand() * 12 - 2,
      fadeInBeats: rand() * 6 - 1,
      fadeOutBeats: rand() * 6 - 1,
      densityCompression: rand() * 1.5 - 0.25,
      energyThreshold: rand() * 1.5 - 0.25,
      clusterMergeStrength: rand() * 1.5 - 0.25,
      microOffsetStrength: rand() * 1.5 - 0.25,
      localFieldDepth: rand() * 1.5 - 0.25,
      stretchElasticity: rand() * 1.5 - 0.25,
      headroomDb: rand() * 50 - 42,
      safetyMode: safeties[i % safeties.length],
    };
    const mTs = TS.sanitizeMachineParams(rawMachine);
    const mLg = LEGACY.VBe(rawMachine);
    assert.deepEqual(mTs, mLg);
    assert.equal(TS.hashMachineParams(mTs), LEGACY.WBe(mLg));

    const branch = branches[i % branches.length];
    const map = {
      [branch]: {
        maxVoices: rand() * 30 - 5,
        attackMs: rand() * 300 - 10,
        vibratoCents: rand() * 200 - 20,
        fmDepth: i % 9 === 0 ? Infinity : rand() * 5,
      },
    };
    assert.deepEqual(TS.resolveReaderSettings(branch, map), LEGACY.xR(branch, map));
  }
});

test('Synth-Lab timbre profiles, extreme flags, neutral pigment stub & brush profiles', () => {
  for (const preset of TS.SYNTH_LAB_PRESETS) {
    const profile = TS.buildSynthLabTimbreProfile({ presetId: preset.id, paramsPatch: {} });
    assert.equal(profile.schemaVersion, 'carrier-integral-timbre-v1');
    assert.equal(profile.presetId, preset.id);
    assert.ok(profile.oscillators.length >= 1 && profile.oscillators.length <= 6);
    assert.ok(['lowpass', 'bandpass', 'highpass'].includes(profile.filterType));
  }

  for (let i = 0; i < 200; i++) {
    const patch = {
      sine: rand() * 1.5 - 0.2,
      filterFrequency: rand() * 9000,
      detuneCents: rand() * 120 - 60,
      outputGain: rand() * 1.4,
    };
    assert.deepEqual(TS.sanitizeSynthLabParams(patch), LEGACY.YBe(patch));
  }

  assert.equal(TS.isSynthLabParamExtreme('sine', 1), false);
  assert.equal(TS.isSynthLabParamExtreme('detuneCents', -30), true);
  assert.equal(TS.isSynthLabParamExtreme('filterFrequency', 220), true);
  assert.equal(TS.isSynthLabParamExtreme('filterFrequency', 1200), false);

  const stub = TS.buildNeutralPigmentDonorStub();
  assert.equal(stub.anchors.length, 3 * 3 * 4 * 3);
  assert.equal(stub.tensor.atoms.length, 108);
  assert.equal(stub.tensor.sourceFrameCount, 108);
  assert.equal(stub.tensor.atoms[0].relativeSpectralEnvelope.length, 32);

  const brushes = TS.normalizeBrushProfiles({ morph: { brushSize: 42 } });
  assert.equal(brushes.morph.brushSize, 42);
  assert.equal(brushes.morph.intensity, 0.8);
  assert.equal(brushes.hardBrush.hardness, 1);
  assert.equal(Object.keys(brushes).length, 15);
});

test('Manifest & consumer wiring: carrierBodyProfiles.ts precedes 04_profiles_and_body_models.js', () => {
  const manifestText = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const idxTs = manifestText.indexOf('"src/ts/runtime/carrierBodyProfiles.ts"');
  const idxJs = manifestText.indexOf('"src/app/forge/04_profiles_and_body_models.js"');
  assert.ok(idxTs > 0 && idxJs > idxTs, 'carrierBodyProfiles.ts must load before 04_profiles_and_body_models.js');

  const consumer = fs.readFileSync(path.join(ROOT, 'src/app/forge/04_profiles_and_body_models.js'), 'utf8');
  assert.ok(consumer.includes('__XenTs_carrierBodyProfiles.resolveTransferProfile'));
  assert.ok(consumer.includes('__XenTs_carrierBodyProfiles.sanitizeMachineParams'));
  assert.ok(consumer.includes('__XenTs_carrierBodyProfiles.buildNeutralPigmentDonorStub'));
  assert.ok(consumer.includes('__XenTs_carrierBodyProfiles.buildSynthLabTimbreProfile'));
  assert.ok(consumer.includes('__XenTs_carrierBodyProfiles.normalizeBrushProfiles'));
});

console.log(`ALL ${passed} TS-MOD-21 parity & wiring tests passed.`);
