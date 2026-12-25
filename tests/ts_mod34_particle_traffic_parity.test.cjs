'use strict';
// TS-MOD-34: particle timing, selection and load limits moved from minified JavaScript to src/ts/runtime/particleTraffic.ts, and
// the root pitch hold to rootFollowCrisisPolicy.ts. The old code is frozen in the fixture and runs with the only policy it ever had.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const numeric = require('./helpers/shared_numeric.cjs');
const load = (name) => new Function(`${compileOne(path.join(ROOT, `src/ts/runtime/${name}.ts`))}\nreturn __XenTs_${name};`)();
const traffic = load('particleTraffic');
const rootFollow = load('rootFollowCrisisPolicy');
const tempoMap = { current: null };
const liveTempo = {
  mapped: () => tempoMap.current !== null,
  beatAt: (t) => tempoMap.current.beatAt(t),
  timeAt: (b) => tempoMap.current.timeAt(b),
  bpmAt: (t) => tempoMap.current.bpmAt(t),
};
const old = new Function(
  ...Object.keys(numeric), '__XenLiveTempo', 'Ii',
  `${fs.readFileSync(path.join(__dirname, 'fixtures/legacy_particle_traffic.js'), 'utf8')}
   return { nhe, ohe, ihe, sM, zw, _H, zH, bhe, She, LT, Vhe, B2e, ghe, The, Lhe, yS };`
)(...Object.values(numeric), liveTempo, (ctx) => ctx?.currentTime ?? 0);

let seed = 34;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const pick = (list) => list[Math.floor(random() * list.length)];
const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${message}: ${a} / ${b}`);
const GRIDS = [16, 24, 27, 32, 64, 12];

test('field clock: the same steps over smooth, dropped and hanging frames', () => {
  const clock = traffic.createFieldClock();
  const before = old.ohe();
  let now = 1000;
  for (let i = 0; i < 5000; i += 1) {
    now += pick([16.7, 16.6, 8.3, 33.4, 50, 97, 120, 0, -5, 180, 400]);
    const at = i % 97 === 5 ? NaN : now;
    const frame = traffic.advanceFieldClock(clock, at);
    const was = old.ihe(before, at);
    assert.deepEqual(frame.stepTimesMs, was.steps.map((step) => step.nowMs));
    assert.equal(frame.rawFrameMs, was.rawFrameMs);
    assert.equal(frame.renderAlpha, was.renderAlpha);
    assert.equal(frame.reset, was.reset);
    assert.equal(traffic.FIELD_STEP_MOTION, was.motionScale);
  }
});

test('load: pressure and flush limits', () => {
  const policy = old.nhe(16).particles;
  for (let i = 0; i <= 400; i += 1) {
    const pressure = i / 380 - 0.02;
    const was = old.She(policy, pressure);
    assert.deepEqual(traffic.flushLimits(pressure), { maxTotal: was.maxTotal, maxResidents: was.maxResidents }, String(pressure));
  }
  for (let i = 0; i < 2000; i += 1) {
    const load = {
      audioPressureBias: pick([undefined, 0, random(), 2, NaN]), dueCount: pick([undefined, Math.floor(random() * 40)]),
      retainedCount: Math.floor(random() * 80), activeAgentCount: pick([undefined, Math.floor(random() * 50)]),
    };
    assert.equal(traffic.trafficPressure(load), old.LT(load));
  }
});

test('selection: the same hits in the same order', () => {
  const performancePolicy = old.nhe(16).particles;
  let thinned = 0;
  for (let i = 0; i < 6000; i += 1) {
    const agents = 1 + Math.floor(random() * 24);
    const mix = {
      particleMute: random() < 0.03,
      agentEnabled: Array.from({ length: agents }, () => pick([true, true, true, false, undefined])),
      agentVolumes: Array.from({ length: agents }, () => pick([1, 0.5, random(), 0, undefined])),
    };
    const hits = Array.from({ length: Math.floor(random() * 40) }, () => ({
      agentIndex: Math.floor(random() * agents), waveGain: pick([random(), random(), 0, 1]), sourceKind: pick(['ripple', 'sector']),
    }));
    const now = traffic.selectAudibleHits(hits, mix);
    const was = old.B2e({ candidates: hits, params: { ...mix, performancePolicy } });
    assert.deepStrictEqual(now, was);
    if (now.length < hits.length) thinned += 1;
  }
  assert.ok(thinned > 1000);
});

test('grid clock, with and without a tempo glide', () => {
  for (let i = 0; i < 4000; i += 1) {
    const nowSec = random() * 600;
    const input = { nowSec, bpm: pick([108, 140, 61.5, NaN]), grid: pick(GRIDS), bars: pick([undefined, 1, 2, 0.5, 4]), anchorSec: pick([null, 0, nowSec - 3.21, nowSec + 1]) };
    const from = nowSec - random() * 4;
    tempoMap.current = i % 2 ? { beatAt: (t) => 40 + (t - from) * 1.8 + (t - from) ** 2 * 0.03, timeAt: null, bpmAt: (t) => 108 + (t - from) * 3.6 } : null;
    if (tempoMap.current)
      tempoMap.current.timeAt = (beat) => from + (-1.8 + Math.sqrt(1.8 ** 2 + 4 * 0.03 * (beat - 40))) / (2 * 0.03);
    const now = traffic.readGridClock({ ...input, tempoMap: tempoMap.current });
    const was = old.sM({ audioNowSec: nowSec, bpm: input.bpm, quantizeGrid: input.grid, quantizeReferenceBars: input.bars, currentAnchorSec: input.anchorSec, liveTempo: true });
    for (const key of Object.keys(now)) assert.equal(now[key], was[key], key);
    assert.equal(traffic.gridStepSeconds(input.bpm, input.grid, input.bars), old.yS(input.bpm, input.grid, input.bars));
  }
  tempoMap.current = null;
});

test('due time: next grid point with the same small offset', () => {
  for (let i = 0; i < 20000; i += 1) {
    const nowSec = random() * 300;
    const input = {
      nowSec, stepSec: pick([0.125, 0.02, 0.5, 0.0069, 1]), anchorSec: nowSec - random() * 10,
      sourceKey: `particle:${i % 20}`, targetKind: pick(['particle', 'resident']),
      eventTimeSec: pick([undefined, NaN, nowSec, nowSec - random() * 0.05, nowSec - random()]),
    };
    assert.deepStrictEqual(traffic.hitDueTime({ ...input, pressure: random() * 0.71 }), old._H(input));
  }
});

test('under load: exactly on the grid, as before at one reference bar', () => {
  for (let i = 0; i < 4000; i += 1) {
    const nowSec = random() * 300;
    const bpm = 60 + random() * 120;
    const grid = pick(GRIDS);
    const anchorSec = nowSec - random() * 10;
    const pressure = 0.72 + random() * 0.4;
    const eventTimeSec = nowSec - random() * 0.05;
    const now = traffic.hitDueTime({ nowSec, stepSec: traffic.gridStepSeconds(bpm, grid), anchorSec, eventTimeSec, sourceKey: 'a', targetKind: 'particle', pressure });
    const was = old.bhe({ policy: old.nhe(grid).particles.quantization, pressureBias: pressure, nowSec, eventTimeSec, bpm, anchorSec, getAnchoredDueTime: old.zw });
    assert.equal(was.decision.active, true);
    near(now.dueTime, was.dueTime, 'due time');
  }
});

test('under load the reference bars count (the old code left the set grid)', () => {
  const base = { nowSec: 10.01, anchorSec: 10, sourceKey: 'a', targetKind: 'particle', pressure: 0.9 };
  const stepSec = traffic.gridStepSeconds(120, 16, 2);
  near(stepSec, 0.25, 'step of a two-bar grid');
  near(traffic.hitDueTime({ ...base, stepSec }).dueTime, 10.25, 'due time');
  near(old.bhe({ policy: old.nhe(16).particles.quantization, pressureBias: 0.9, nowSec: 10.01, bpm: 120, anchorSec: 10, getAnchoredDueTime: old.zw }).dueTime, 10.125, 'old due time');
});

test('queue: hits of one source on one grid point merge', () => {
  const queue = [];
  const before = [];
  for (let i = 0; i < 600; i += 1) {
    const point = Math.floor(random() * 6) / 8;
    const hit = { sourceKey: pick(['a', 'b', '', undefined]), targetKind: pick(['particle', 'resident']), dueTime: point + random() * 0.01, macroDueTime: pick([point, undefined]), amp: random(), waveGain: random(), freq: i };
    traffic.queueHit(queue, { ...hit });
    old.zH(before, { ...hit });
  }
  assert.deepStrictEqual(queue, before);
});

test('late flush', () => {
  for (const [now, previous] of [[1, 1], [1, 0.95], [1, 0.9], [1, NaN], [NaN, 1]])
    assert.equal(traffic.flushWasInterrupted(now, previous), old.The({ currentTimeSec: now, previousFlushTimeSec: previous }));
  for (const [due, now] of [[1, 1], [1, 1.019], [1, 1.03], [2, 1], [NaN, 1], [1, NaN]])
    assert.equal(traffic.hitIsStale(due, now), old.Lhe({ dueTime: due, currentTimeSec: now }));
});

test('root pitch hold under load', () => {
  const policy = old.nhe(16).rootFollow;
  assert.deepEqual(
    Object.fromEntries(Object.keys(rootFollow.ROOT_FOLLOW_POLICY).map((key) => [key, policy[key]])),
    { ...rootFollow.ROOT_FOLLOW_POLICY }
  );
  const state = { value: null, lastAcceptedTimeSec: null };
  const before = { value: null, lastAcceptedTimeSec: null };
  let nowSec = 0;
  let held = 0;
  for (let i = 0; i < 8000; i += 1) {
    nowSec += random() * 0.05;
    const input = { nowSec, anchorSec: 0, bpm: pick([108, 140]), pressureBias: pick([0, 0.5, 0.73, 0.8, 0.95, 1]) };
    const hz = i % 50 === 3 ? NaN : 55 + random() * 400;
    const now = rootFollow.holdRootUnderPressure({ ...input, liveHz: hz, state });
    const was = old.ghe({ ...input, liveValue: hz, policy: policy.quantization, state: before });
    assert.equal(now.value, was.value);
    assert.equal(now.held, !was.acceptedLiveValue);
    assert.equal(now.onGrid, was.decision.active);
    if (now.held) held += 1;
  }
  assert.ok(held > 500);
});
