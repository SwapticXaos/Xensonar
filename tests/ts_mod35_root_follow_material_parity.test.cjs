'use strict';
// TS-MOD-35: the main-thread windows of a Root-Follow material loop moved from two minified loops to src/ts/runtime/rootFollowMaterial.ts.
// Clock, grid, pitch glide and every single window are compared with the frozen old code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const { clampNum, finiteOr } = require('./helpers/shared_numeric.cjs');
const material = new Function(`${compileOne(path.join(ROOT, 'src/ts/runtime/rootFollowMaterial.ts'))}\nreturn __XenTs_rootFollowMaterial;`)();
const rateFor = (targetHz, anchorHz) => clampNum(targetHz / anchorHz, 0.16, 8);
const constantTempo = { warpElapsed: (timeSec, anchorSec) => timeSec - anchorSec };
const old = new Function('clampNum', 'finiteOr', '__XenLiveTempo', 'UF', 'XP',
  `${fs.readFileSync(path.join(__dirname, 'fixtures/legacy_root_follow_material.js'), 'utf8')}\nreturn { Sye, rs, QV, R3 };`
)(clampNum, finiteOr, constantTempo, ({ targetHz, anchorHz }) => ({ elasticRate: rateFor(targetHz, anchorHz) }), (plan) => plan);

let seed = 35;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const pick = (list) => list[Math.floor(random() * list.length)];
const near = (a, b, message) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${message}: ${a} / ${b}`);
const randomSlot = () => {
  const slotDurationSec = pick([0.01, 0.05, 0.12, 0.5, 1]);
  const slotStartSec = pick([random() * 100, random() * 100, NaN]);
  return {
    clockMode: pick(['mute-pattern', 'fragment-compress']), slotStartSec, slotEndSec: slotStartSec + slotDurationSec, slotDurationSec,
    rootFollowWindowStartSec: slotStartSec - 0.1, rootFollowWindowDurationSec: slotDurationSec * 4,
  };
};
const constant = (anchorSec) => ({ gliding: false, elapsed: (t) => t - anchorSec, timeAt: (e) => anchorSec + e });

test('clock: whole cycle, squeezed into a slot, and partly muted', () => {
  for (let i = 0; i < 3000; i += 1) {
    const cycle = pick([NaN, 0.01, 0.25, 0.5, 2, 8]);
    const anchor = pick([NaN, 0, random() * 100]);
    const slot = i % 3 ? randomSlot() : null;
    const was = old.Sye({ baseDesiredLoopDur: cycle, transportAnchor: anchor, impulseRasterWindow: slot });
    assert.deepEqual(material.resolveMaterialClock(cycle, anchor, slot), {
      cycleSec: was.desiredLoopDur, anchorSec: was.materialTransportAnchor, endSec: was.materialRenderHorizonEnd,
    });
  }
});

test('grid and pitch glide', () => {
  for (let i = 0; i < 5000; i += 1) {
    const query = { transportAnchor: pick([NaN, 0, 3.3]), stepSec: pick([NaN, 0.024, 0.0003, 0.05]), earliestStart: pick([NaN, random() * 50, 3.3]) };
    assert.equal(material.firstGridTime(query), old.rs(query));
    const previousHz = pick([null, undefined, NaN, random() * 5000]);
    const rawHz = pick([NaN, 5, random() * 5000]);
    const stepSec = pick([NaN, 0.024, 0.2]);
    assert.equal(material.glideRootHz(previousHz, rawHz, stepSec), old.QV({ previousHz, rawHz, stepSec }));
  }
});

test('windows: the same pieces of the loop at the same time and rate', () => {
  let slices = 0;
  for (let i = 0; i < 4000; i += 1) {
    const mode = pick(['flowing', 'fragment']);
    const nowSec = 1 + random() * 100;
    const clock = { cycleSec: pick([0.025, 0.06, 0.13, 0.5, 2.22, 8]), anchorSec: nowSec - random() * 30, endSec: pick([Infinity, nowSec + random()]) };
    const settings = { leadMs: pick([60, 180, 400]), stepMs: pick([12, 24, 60]), windowMs: pick([24, 90, 140]), startLeadMs: pick([10, 30]) };
    const loopStartSec = pick([0, 0.4]);
    const loopEndSec = loopStartSec + pick([0.02, 0.5, 4]);
    const start = { liveRootHz: 40 + random() * 400, entryRootHz: pick([null, 82.4]), sessionAnchorHz: pick([null, 110]), smoothedRootHz: pick([null, 200]) };
    const plannedSec = pick([null, nowSec + random() * 0.2, nowSec - random()]);
    const run = material.planMaterialRun({ mode, nowSec, plannedSec, clock, tempo: constant(clock.anchorSec), loopStartSec, loopEndSec, settings, raster: false, ...start, rateFor });

    const stepSec = settings.stepMs / 1000;
    let at = Math.max(plannedSec ?? 0, old.rs({ transportAnchor: clock.anchorSec, stepSec, earliestStart: nowSec + settings.startLeadMs / 1000 }));
    let { sessionAnchorHz, smoothedRootHz } = start;
    const before = [];
    for (; at < Math.min(nowSec + settings.leadMs / 1000, clock.endSec); at += stepSec) {
      const place = (((at - clock.anchorSec) % clock.cycleSec) + clock.cycleSec) % clock.cycleSec;
      const limit = mode === 'flowing' ? Math.max(0.001, clock.cycleSec - place) : clock.cycleSec;
      const plan = old.R3({
        mode, windowStartSec: at, windowDurationSec: Math.min(settings.windowMs / 1000, limit, Math.max(0.001, clock.endSec - at)),
        transportAnchorSec: clock.anchorSec, desiredLoopDurationSec: clock.cycleSec, loopStartSec, loopEndSec, stepSec,
        previousSmoothedRootHz: smoothedRootHz, rawTargetHz: start.liveRootHz, entryRootHz: start.entryRootHz, sessionAnchorHz,
        minimumScheduleLeadSec: Math.min(0.018, Math.max(0.004, stepSec * 0.5)),
      });
      if (!plan) continue;
      smoothedRootHz = plan.nextSmoothedRootHz;
      sessionAnchorHz = plan.nextSessionAnchorHz;
      before.push(...plan.slices.map(({ elastic }) => elastic));
    }
    assert.equal(run.slices.length, before.length);
    run.slices.forEach((slice, index) => {
      const was = before[index];
      near(slice.startSec, was.noteStart, 'start');
      near(slice.endSec, was.noteEnd, 'end');
      near(slice.durationSec, was.nominalDur, 'duration');
      near(slice.offsetSec, was.safeOffsetSec, 'offset');
      near(slice.lengthSec, was.sliceDurationSec, 'length');
      assert.equal(slice.rate, was.playbackRate);
      near(slice.minLeadSec, was.minimumScheduleLeadSec, 'lead');
    });
    slices += before.length;
    assert.equal(run.nextWindowSec, at);
    assert.equal(run.smoothedRootHz, smoothedRootHz);
    assert.equal(run.sessionAnchorHz, sessionAnchorHz);
    assert.ok(run.delayMs >= 16 && run.delayMs <= 250);
  }
  assert.ok(slices > 10000);
});

test('while the tempo glides, a flowing window ends with the cycle (the old code measured the rest in constant time)', () => {
  // Loop time runs at 1.5 times audio time.
  const tempo = { gliding: true, elapsed: (t) => t * 1.5, timeAt: (e) => e / 1.5 };
  const base = {
    nowSec: 1.2, plannedSec: 1.25, clock: { cycleSec: 2, anchorSec: 0, endSec: Infinity }, tempo, loopStartSec: 0, loopEndSec: 4, raster: false,
    settings: { leadMs: 60, stepMs: 250, windowMs: 140, startLeadMs: 10 },
    liveRootHz: 110, entryRootHz: 110, sessionAnchorHz: null, smoothedRootHz: null, rateFor,
  };
  // At 1.25 s the loop is at 1.875 of 2 s: 0.125 s of loop time are left, which is 0.0833 s of audio time.
  const [flowing] = material.planMaterialRun({ ...base, mode: 'flowing' }).slices;
  near(flowing.endSec, 2 / 1.5, 'end of the cycle');
  near(flowing.offsetSec, 3.75, 'offset');
  near(flowing.lengthSec, 0.25 + 0.012, 'length');
  const [first, second, ...rest] = material.planMaterialRun({ ...base, mode: 'fragment' }).slices;
  assert.equal(rest.length, 0);
  near(first.endSec, 2 / 1.5, 'end of the first piece');
  near(second.startSec, 2 / 1.5, 'start of the second piece');
  assert.equal(second.offsetSec, 0);
  near(second.endSec, 1.39, 'end of the window');
});

test('missed windows are skipped and impulse raster looks ahead less', () => {
  near(material.nextWindowTime(3, 10.01, 0.03, 0.05, 0), 10.05, 'next window');
  assert.equal(material.nextWindowTime(10.2, 10.01, 0.03, 0.05, 0), 10.2);
  const input = {
    mode: 'flowing', nowSec: 10, plannedSec: null, clock: { cycleSec: 2, anchorSec: 0, endSec: Infinity }, tempo: constant(0), loopStartSec: 0, loopEndSec: 2,
    settings: { leadMs: 180, stepMs: 24, windowMs: 90, startLeadMs: 20 }, liveRootHz: 110, entryRootHz: 110, sessionAnchorHz: null, smoothedRootHz: null, rateFor,
  };
  assert.ok(material.planMaterialRun({ ...input, raster: false }).delayMs < 30);
  assert.ok(material.planMaterialRun({ ...input, raster: true }).delayMs > 100);
});
