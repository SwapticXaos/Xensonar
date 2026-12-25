'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod13() {
  const code = compileOne(path.join(ROOT, 'src/ts/runtime/rootFollowCrisisPolicy.ts'));
  const box = { Math, Number, String, Object, Array, Map, Set };
  vm.runInNewContext(code, box, { filename: 'rootFollowCrisisPolicy.ts' });
  assert.ok(box.__XenTs_rootFollowCrisisPolicy, 'must export __XenTs_rootFollowCrisisPolicy');
  return box.__XenTs_rootFollowCrisisPolicy;
}

// Exact pre-TS-MOD-13 legacy baseline from src/audio/02_rfl_worklet.js (for differential parity testing)
function createLegacyBaseline() {
  const lu = (e, t, n) => Math.max(t, Math.min(n, Number.isFinite(e) ? e : t));
  const Obe = (e, t, n) => {
    const r = lu((n - e) / (t - e), 0, 1);
    return r * r * (3 - 2 * r);
  };
  function _be(e) {
    const t = lu(e.pressureBias, 0, 1);
    const n = Number.isFinite(e.currentTimeSec) ? e.currentTimeSec : 0;
    const r = lu(e.triggerPressure ?? 0.72, 0.54, 1);
    const a = lu(e.holdSec ?? 1.25, 0.25, 3);
    if (t >= r) {
      e.state.holdUntilSec = n + a;
      e.state.heldPressure = Math.max(e.state.heldPressure, t);
      return t;
    }
    if (n < e.state.holdUntilSec && e.state.heldPressure > 0) {
      const o = lu((e.state.holdUntilSec - n) / a, 0, 1);
      const i = 0.54 + (e.state.heldPressure - 0.54) * o;
      return Math.max(t, i);
    }
    e.state.holdUntilSec = 0;
    e.state.heldPressure = 0;
    return t;
  }
  function tW(e) {
    const t = lu(e.pressureBias, 0, 1);
    const n = e.policy;
    const r = lu(n?.densityReductionUnderLoad ?? 0, 0, 0.85);
    const a = Obe(0.54, 0.98, t);
    const o = lu(1 - r * a, 0.34, 1);
    return {
      pressure: t,
      densityScale: o,
      densityReduction: r,
      lateGrainStrategy: n?.lateGrainStrategy ?? 'short-catch-up',
      staleWindowMs: lu(n?.staleWindowMs ?? 38, 8, 160),
      preventCatchUpStorm: n?.preventCatchUpStorm ?? true,
      sourcePresetId: n?.sourcePresetId ?? 'balanced',
    };
  }
  function nW(e, Jr) {
    const { settings: t, envelope: n } = e;
    if (n.densityReduction <= 0.001 || n.densityScale >= 0.997) return t;
    const r = n.densityScale;
    return Jr(
      {
        ...t,
        preset: 'custom',
        powerMode: 'custom',
        microDensity: Number((t.microDensity * r).toFixed(3)),
        maxGrainsPerWindow: Math.max(4, Math.round(t.maxGrainsPerWindow * r)),
        stepMs: Math.round(t.stepMs / Math.max(0.52, r)),
      },
      t.qualityMode === 'fragment' ? 'grainy' : 'flowing'
    );
  }
  function zbe(e, rs) {
    const t = e.currentTime + Math.max(0.004, e.minimumLeadInSec);
    const n = Math.max(0, t - e.nextSliceStart);
    const r = Math.round(n * 1e4) / 10;
    if (n <= 5e-4) return { nextSliceStart: e.nextSliceStart, action: 'on-time', lateByMs: 0, stale: false };
    if (r > e.envelope.staleWindowMs || e.envelope.lateGrainStrategy === 'drop') {
      return { nextSliceStart: rs({ transportAnchor: e.transportAnchor, stepSec: e.stepSec, earliestStart: t }), action: 'stale-drop-resync', lateByMs: r, stale: true };
    }
    if (e.envelope.lateGrainStrategy === 'freeze') {
      return { nextSliceStart: rs({ transportAnchor: e.transportAnchor, stepSec: e.stepSec, earliestStart: t }), action: 'freeze-resync', lateByMs: r, stale: false };
    }
    if (e.envelope.lateGrainStrategy === 'jump') {
      return { nextSliceStart: rs({ transportAnchor: e.transportAnchor, stepSec: e.stepSec, earliestStart: t }), action: 'jump-current', lateByMs: r, stale: false };
    }
    if (e.envelope.lateGrainStrategy === 'smear') {
      return { nextSliceStart: Math.max(e.currentTime + 0.006, e.nextSliceStart + n * 0.5), action: 'smear-late-window', lateByMs: r, stale: false };
    }
    if (e.envelope.preventCatchUpStorm && r > e.envelope.staleWindowMs * 0.5) {
      return { nextSliceStart: rs({ transportAnchor: e.transportAnchor, stepSec: e.stepSec, earliestStart: t }), action: 'stale-drop-resync', lateByMs: r, stale: true };
    }
    return { nextSliceStart: Math.max(e.currentTime + 0.006, e.nextSliceStart), action: 'short-catch-up', lateByMs: r, stale: false };
  }
  function jbe(e) {
    const t = [...e.events];
    if (t.length <= 1) return t;
    const n = e.currentTime - e.envelope.staleWindowMs / 1e3;
    const r = t.filter((c) => {
      const d = e.getEventTime(c);
      return !Number.isFinite(d) || d >= n;
    });
    const a = r.length > 0 ? r : t.slice(-1);
    if (e.envelope.densityScale >= 0.997) return a;
    const o = Math.max(1, Math.ceil(a.length * e.envelope.densityScale));
    if (!e.getEventClass) return a.slice(0, o);
    const i = new Map();
    for (const c of a) {
      const d = e.getEventClass(c);
      const p = i.get(d) ?? [];
      p.push(c);
      i.set(d, p);
    }
    const s = new Set();
    const l = Math.max(o, i.size);
    for (let c = 0; s.size < l; c++) {
      let d = false;
      for (const p of i.values()) {
        if (p[c] && s.size < l) {
          s.add(p[c]);
          d = true;
        }
      }
      if (!d) break;
    }
    return a.filter((c) => s.has(c));
  }
  return { _be, tW, nW, zbe, jbe };
}

test('TS-MOD-13 differential parity: 1000 randomized cases match legacy 02_rfl_worklet.js exactly', () => {
  const mod = loadTsMod13();
  const leg = createLegacyBaseline();
  const strategies = ['short-catch-up', 'smear', 'jump', 'drop', 'freeze'];

  let seed = 0x51a7c0de;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const fakeJr = (s, mode) => ({ ...s, _normalizedMode: mode });
  const fakeRs = ({ transportAnchor, stepSec, earliestStart }) => {
    const k = Math.ceil((earliestStart - transportAnchor) / stepSec);
    return transportAnchor + Math.max(0, k) * stepSec;
  };

  const plain = (v) => JSON.parse(JSON.stringify(v));
  const stateA = { holdUntilSec: 0, heldPressure: 0 };
  const stateB = { holdUntilSec: 0, heldPressure: 0 };

  for (let i = 0; i < 1000; i++) {
    const nowSec = i * 0.17;
    const pressureBias = i % 25 === 0 ? Number.NaN : rnd() * 1.2 - 0.1;
    const hA = mod.applyPressureBiasHysteresisHold({ pressureBias, currentTimeSec: nowSec, state: stateA });
    const hB = leg._be({ pressureBias, currentTimeSec: nowSec, state: stateB });
    assert.equal(hA, hB, `hysteresis mismatch at ${i}`);
    assert.deepEqual(stateA, stateB, `hysteresis state mismatch at ${i}`);

    const policy = {
      densityReductionUnderLoad: rnd() * 1.1,
      lateGrainStrategy: strategies[i % strategies.length],
      staleWindowMs: rnd() * 200,
      preventCatchUpStorm: i % 2 === 0,
      sourcePresetId: i % 3 === 0 ? 'safe' : 'balanced',
    };
    const envA = mod.buildRootFollowCrisisRenderEnvelope({ policy, pressureBias: hA });
    const envB = leg.tW({ policy, pressureBias: hB });
    assert.deepEqual(plain(envA), plain(envB), `envelope mismatch at ${i}`);

    const settings = {
      preset: 'default',
      powerMode: 'normal',
      microDensity: 0.4 + rnd() * 0.6,
      maxGrainsPerWindow: 6 + Math.floor(rnd() * 24),
      stepMs: 12 + Math.floor(rnd() * 60),
      qualityMode: i % 2 === 0 ? 'fragment' : 'flowing',
    };
    assert.deepEqual(
      plain(mod.applyRootFollowCrisisDensityToGranularSettings({ settings, envelope: envA }, fakeJr)),
      plain(leg.nW({ settings, envelope: envB }, fakeJr)),
      `granular density mismatch at ${i}`
    );

    const lateArgs = {
      nextSliceStart: nowSec - rnd() * 0.12 + 0.01,
      currentTime: nowSec,
      transportAnchor: 0,
      stepSec: 0.05 + rnd() * 0.1,
      minimumLeadInSec: 0.006,
      envelope: envA,
    };
    assert.deepEqual(
      plain(mod.resolveRootFollowLateWindowStart(lateArgs, fakeRs)),
      plain(leg.zbe(lateArgs, fakeRs)),
      `late window mismatch at ${i}`
    );

    const events = Array.from({ length: 1 + (i % 9) }, (_, idx) => ({
      id: idx,
      at: nowSec - rnd() * 0.1 + 0.03,
      cls: ['root', 'fifth', 'overtone'][idx % 3],
    }));
    const limArgs = {
      events,
      envelope: envA,
      getEventTime: (ev) => ev.at,
      currentTime: nowSec,
      getEventClass: i % 3 === 0 ? undefined : (ev) => ev.cls,
    };
    assert.deepEqual(
      plain(mod.limitRootFollowDirectEventsUnderCrisis(limArgs)),
      plain(leg.jbe(limArgs)),
      `event limit mismatch at ${i}`
    );
  }
});

test('TS-MOD-13 is wired into source-manifest.json and 02_rfl_worklet.js delegates without inline duplication', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  assert.match(manifest, /"src\/ts\/runtime\/rootFollowCrisisPolicy\.ts"/);

  const rflSrc = fs.readFileSync(path.join(ROOT, 'src/audio/02_rfl_worklet.js'), 'utf8');
  assert.match(rflSrc, /__XenTs_rootFollowCrisisPolicy\.applyPressureBiasHysteresisHold/);
  assert.match(rflSrc, /__XenTs_rootFollowCrisisPolicy\.buildRootFollowCrisisRenderEnvelope/);
  assert.match(rflSrc, /__XenTs_rootFollowCrisisPolicy\.applyRootFollowCrisisDensityToGranularSettings/);
  assert.match(rflSrc, /__XenTs_rootFollowCrisisPolicy\.resolveRootFollowLateWindowStart/);
  assert.match(rflSrc, /__XenTs_rootFollowCrisisPolicy\.limitRootFollowDirectEventsUnderCrisis/);
});
