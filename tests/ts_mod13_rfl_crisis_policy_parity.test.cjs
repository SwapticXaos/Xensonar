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
  return { _be, tW, nW, jbe };
}

// The one policy the app ever ran with. (Until TS-MOD-35 the module also carried presets and late-window strategies that nothing could select.)
const POLICY = { densityReductionUnderLoad: 0.12, lateGrainStrategy: 'smear', staleWindowMs: 96, preventCatchUpStorm: true, sourcePresetId: 'balanced' };

test('TS-MOD-13 differential parity: 3000 randomized cases match the old code', () => {
  const mod = loadTsMod13();
  const leg = createLegacyBaseline();
  const box = { Math, Number, String, Object, Array, Map, Set };
  vm.runInNewContext(compileOne(path.join(ROOT, 'src/ts/runtime/granularBridgeMath.ts')), box);
  const sanitize = box.__XenTs_granularBridgeMath.sanitizeGranularSettings;

  let seed = 0x51a7c0de;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const plain = (v) => JSON.parse(JSON.stringify(v));
  const stateA = { holdUntilSec: 0, heldPressure: 0 };
  const stateB = { holdUntilSec: 0, heldPressure: 0 };
  let thinned = 0;

  for (let i = 0; i < 3000; i++) {
    const nowSec = i * 0.17;
    const pressureBias = i % 25 === 0 ? Number.NaN : rnd() * 1.2 - 0.1;
    const hA = mod.holdPressure(pressureBias, nowSec, stateA);
    const hB = leg._be({ pressureBias, currentTimeSec: nowSec, state: stateB });
    assert.equal(hA, hB, `hold mismatch at ${i}`);
    assert.deepEqual(stateA, stateB, `hold state mismatch at ${i}`);

    const density = mod.densityUnderLoad(hA);
    const envelope = leg.tW({ policy: POLICY, pressureBias: hB });
    assert.equal(density, envelope.densityScale, `density mismatch at ${i}`);

    const settings = sanitize({
      microDensity: 0.4 + rnd() * 0.6,
      maxGrainsPerWindow: 6 + Math.floor(rnd() * 24),
      stepMs: 12 + Math.floor(rnd() * 60),
      qualityMode: i % 2 === 0 ? 'fragment' : 'base',
    });
    assert.deepEqual(
      plain(mod.thinGranularSettings(settings, density)),
      plain(leg.nW({ settings, envelope }, sanitize)),
      `granular density mismatch at ${i}`
    );

    const events = Array.from({ length: i % 30 }, (_, idx) => ({
      id: idx,
      at: idx === 7 ? Number.NaN : nowSec - rnd() * 0.2 + 0.03,
      cls: ['root', 'fifth', 'overtone'][Math.floor(rnd() * 3)],
    }));
    const getEventTime = (ev) => ev.at;
    const getEventClass = (ev) => ev.cls;
    const kept = mod.thinDirectEvents({ events, density, nowSec, getEventTime, getEventClass });
    assert.deepEqual(plain(kept), plain(leg.jbe({ events, envelope, currentTime: nowSec, getEventTime, getEventClass })), `event limit mismatch at ${i}`);
    if (kept.length < events.length) thinned += 1;
  }
  assert.ok(thinned > 500);
});

test('TS-MOD-13 is wired into source-manifest.json and bound in 02_rfl_worklet.js', () => {
  assert.match(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'), /"src\/ts\/runtime\/rootFollowCrisisPolicy\.ts"/);
  assert.match(fs.readFileSync(path.join(ROOT, 'src/audio/02_rfl_worklet.js'), 'utf8'), /thinDirectEvents,[^;]*= __XenTs_rootFollowCrisisPolicy;/);
});
