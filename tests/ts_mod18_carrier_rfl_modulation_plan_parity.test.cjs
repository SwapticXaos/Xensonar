'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod18() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/carrierRootFollowModulationPlan.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_carrierRootFollowModulationPlan;`)();
  assert.ok(mod, 'must export __XenTs_carrierRootFollowModulationPlan');
  return mod;
}

// Exact pre-TS-MOD-18 legacy baseline from 04_signal_atoms_and_bodies.js & 05_machine_and_carrier_projection.js
function createLegacyBaseline() {
  const fOe = 'carrier-loop-body-root-follow-modulation-plan-3.2.91.6.9.166';
  const pK = (e, t) =>
    !Number.isFinite(e) || !Number.isFinite(t) || e <= 0 || t <= 0
      ? 0
      : Math.max(1, Math.ceil(e * t));
  const el = (e) => {
    if (!e.length) {
      return { length: 0, min: 0, max: 0, mean: 0, first: 0, last: 0, maxAbs: 0, containsNonFinite: false };
    }
    let t = Infinity,
      n = -Infinity,
      r = 0,
      a = 0,
      o = false;
    for (const l of e) {
      if (!Number.isFinite(l)) {
        o = true;
        continue;
      }
      t = Math.min(t, l);
      n = Math.max(n, l);
      r += l;
      a = Math.max(a, Math.abs(l));
    }
    if (t === Infinity || n === -Infinity) {
      t = 0;
      n = 0;
    }
    const i = Number.isFinite(e[0]) ? e[0] : 0;
    const s = Number.isFinite(e[e.length - 1]) ? e[e.length - 1] : 0;
    return { length: e.length, min: t, max: n, mean: r / e.length, first: i, last: s, maxAbs: a, containsNonFinite: o };
  };
  const Kf = (e, t, n) => {
    const r = Math.max(0, Math.min(e.length, t)),
      a = Math.max(r, Math.min(e.length, n));
    if (a <= r) return 0;
    let o = 0,
      i = 0;
    for (let s = r; s < a; s += 1) {
      const l = e[s];
      if (Number.isFinite(l)) {
        o += l;
        i += 1;
      }
    }
    return i > 0 ? o / i : 0;
  };
  const $b = (e) => {
    const t = el(e);
    return Number.isFinite(t.max - t.min) ? t.max - t.min : 0;
  };
  const gOe = (e) =>
    e.durationSec <= 0 || e.controlSampleRate <= 0 || e.pitchDetuneCents.length <= 0
      ? 'empty-or-invalid-curve-body'
      : e.modulationSafe
        ? 'ready-for-shadow-root-follow-modulation'
        : 'curve-body-unsafe';
  const bOe = (e) => {
    const t = gOe(e);
    return {
      version: fOe,
      sourceIdentity: e.sourceIdentity,
      sourceKind: e.sourceKind,
      durationSec: e.durationSec,
      controlSampleRate: e.controlSampleRate,
      baseHz: e.baseHz,
      curveLength: e.pitchDetuneCents.length,
      anchorPolicy: 'live-root-frequency-anchor',
      pitchApplication: 'detune-cents-over-live-root',
      gainApplication: 'dynamic-fade-over-carrier-loop',
      densityApplication: 'density-hint-only',
      phasePolicy: 'loop-normalized-phase',
      rootFollowPitchMode: 'relative-detune-over-live-anchor',
      preservesPaintedCarrierPitchContour: e.pitchDetuneCents.length > 0,
      preservesPaintedCarrierEnergyContour: e.gainCurve.length === e.pitchDetuneCents.length,
      keepsPitchUnquantized: true,
      allowsLiveRootFollowBaseModulation: true,
      renderReady: false,
      runtimeAttached: false,
      readiness: t,
      warnings: [...e.warnings],
      axes: [
        {
          id: 'pitch-detune-cents',
          sourceCurve: 'pitchDetuneCents',
          target: 'RootFollow live anchor detune',
          application:
            'Apply the painted Carrier contour as relative cents over the current Root Follow base/root frequency.',
          mutableByLiveRootFollow: true,
        },
        {
          id: 'gain',
          sourceCurve: 'gainCurve',
          target: 'RootFollow dynamic-fade',
          application:
            'Apply the painted Carrier energy contour as a loop-synchronous amplitude/dynamic body.',
          mutableByLiveRootFollow: false,
        },
        {
          id: 'density',
          sourceCurve: 'densityCurve',
          target: 'future RootFollow event-density/orchestration hint',
          application: 'Keep density as a non-rendering hint until a safe runtime adapter exists.',
          mutableByLiveRootFollow: false,
        },
        {
          id: 'roughness',
          sourceCurve: 'roughnessCurve',
          target: 'future timbre/roughness modulation hint',
          application: 'Keep roughness as a non-rendering hint until a safe timbre adapter exists.',
          mutableByLiveRootFollow: false,
        },
        {
          id: 'presence',
          sourceCurve: 'presenceCurve',
          target: 'future RootFollow focus/presence modulation hint',
          application:
            'Keep presence as a non-rendering focus hint until a safe runtime adapter exists.',
          mutableByLiveRootFollow: false,
        },
      ],
      diagnostics: {
        pitchRangeCents: $b(e.pitchDetuneCents),
        gainRange: $b(e.gainCurve),
        densityRange: $b(e.densityCurve),
        roughnessRange: $b(e.roughnessCurve),
        presenceRange: $b(e.presenceCurve),
        loopSafe: e.loopSafe,
        modulationSafe: e.modulationSafe,
      },
    };
  };
  return { pK, el, Kf, $b, gOe, bOe };
}

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('TS-MOD-18 carrierRootFollowModulationPlan 500-case randomized differential parity across curve math & modulation plan', () => {
  const tsMod = loadTsMod18();
  const legacy = createLegacyBaseline();
  const rnd = makeRng(0x18c4f101);
  const pick = (lo, hi) => lo + (hi - lo) * rnd();

  // Edge cases: empty, all-NaN, non-finite duration/rate
  assert.equal(tsMod.computeControlSampleCount(Number.NaN, 100), 0);
  assert.equal(tsMod.computeControlSampleCount(-1, 100), 0);
  assert.deepEqual(tsMod.safeFloat32ArrayStats(new Float32Array(0)), legacy.el(new Float32Array(0)));
  const allNan = new Float32Array([Number.NaN, Infinity, -Infinity]);
  assert.deepEqual(tsMod.safeFloat32ArrayStats(allNan), legacy.el(allNan));
  assert.equal(tsMod.meanFiniteWindow(allNan, 0, 3), 0);
  assert.equal(tsMod.isCarrierLoopBodyRootFollowModulationPlanReady(null), false);

  const makeCurve = (len, lo, hi) => {
    const arr = new Float32Array(len);
    for (let k = 0; k < len; k++) {
      arr[k] = rnd() < 0.06 ? Number.NaN : pick(lo, hi);
    }
    return arr;
  };

  for (let i = 0; i < 500; i++) {
    const dur = i % 13 === 0 ? 0 : i % 17 === 0 ? -0.5 : pick(0.05, 16);
    const rate = i % 19 === 0 ? 0 : pick(10, 400);
    assert.equal(tsMod.computeControlSampleCount(dur, rate), legacy.pK(dur, rate));

    const len = i % 11 === 0 ? 0 : 1 + Math.floor(pick(0, 64));
    const pitch = makeCurve(len, -1200, 1200);
    const gain = makeCurve(i % 7 === 0 ? Math.max(0, len - 1) : len, 0, 1);
    const density = makeCurve(len, 0, 1);
    const roughness = makeCurve(len, 0, 1);
    const presence = makeCurve(len, 0, 1);

    assert.deepEqual(tsMod.safeFloat32ArrayStats(pitch), legacy.el(pitch), `el failed at ${i}`);
    const sIdx = Math.floor(pick(-4, len + 4));
    const eIdx = Math.floor(pick(-4, len + 4));
    assert.equal(tsMod.meanFiniteWindow(pitch, sIdx, eIdx), legacy.Kf(pitch, sIdx, eIdx), `Kf failed at ${i}`);

    const body = {
      sourceIdentity: `carrier-src-${i}`,
      sourceKind: i % 2 === 0 ? 'painted-carrier' : 'branch-c-interval',
      durationSec: dur,
      controlSampleRate: rate,
      baseHz: pick(55, 880),
      pitchDetuneCents: pitch,
      gainCurve: gain,
      densityCurve: density,
      roughnessCurve: roughness,
      presenceCurve: presence,
      loopSafe: rnd() > 0.3,
      modulationSafe: rnd() > 0.25,
      warnings: i % 5 === 0 ? ['edge-jump'] : [],
    };
    const actual = tsMod.buildCarrierLoopBodyRootFollowModulationPlan(body);
    const expected = legacy.bOe(body);
    assert.deepEqual(actual, expected, `bOe parity failed at ${i}`);
    assert.equal(
      tsMod.isCarrierLoopBodyRootFollowModulationPlanReady(actual),
      actual.readiness === 'ready-for-shadow-root-follow-modulation'
    );
  }
});

test('TS-MOD-18 source-manifest and consumer wiring integrity', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  const tsIdx = manifest.indexOf('"src/ts/runtime/carrierRootFollowModulationPlan.ts"');
  const atomsIdx = manifest.indexOf('"src/forge/editor/04_signal_atoms_and_bodies.js"');
  const projIdx = manifest.indexOf('"src/forge/editor/05_machine_and_carrier_projection.js"');
  assert.ok(tsIdx > 0 && atomsIdx > tsIdx && projIdx > tsIdx, 'TS-MOD-18 must load before both Forge consumers');

  const tsSrc = fs.readFileSync(
    path.join(ROOT, 'src/ts/runtime/carrierRootFollowModulationPlan.ts'),
    'utf8'
  );
  assert.doesNotMatch(tsSrc, /window\.__[A-Za-z0-9_]+\s*=/, 'runtime TS must have zero window.__* writes');

  const atomsSrc = fs.readFileSync(
    path.join(ROOT, 'src/forge/editor/04_signal_atoms_and_bodies.js'),
    'utf8'
  );
  assert.match(atomsSrc, /__XenTs_carrierRootFollowModulationPlan\.computeControlSampleCount/);
  assert.match(atomsSrc, /__XenTs_carrierRootFollowModulationPlan\.safeFloat32ArrayStats/);
  assert.match(atomsSrc, /__XenTs_carrierRootFollowModulationPlan\.meanFiniteWindow/);

  const projSrc = fs.readFileSync(
    path.join(ROOT, 'src/forge/editor/05_machine_and_carrier_projection.js'),
    'utf8'
  );
  assert.match(
    projSrc,
    /__XenTs_carrierRootFollowModulationPlan\.buildCarrierLoopBodyRootFollowModulationPlan/
  );
});
