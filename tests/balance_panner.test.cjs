'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');

function loadPanHelpers() {
  const src = fs.readFileSync(path.join(root, 'src/mix/01_pan.js'), 'utf8');
  const head = src.slice(0, src.indexOf('const __XenPan='));
  const scope = { console, setTimeout, clearTimeout, Math, Number, WeakMap };
  vm.runInNewContext(
    head + ';globalThis.__xenBalanceGains=__xenBalanceGains;globalThis.__xenCreateBalancePanner=__xenCreateBalancePanner;globalThis.__xenSmoothMixParam=__xenSmoothMixParam;',
    scope
  );
  return scope;
}

function makeMockCtx({ withSplitter = true } = {}) {
  let now = 0;
  const events = [];
  const makeParam = (tag) => ({
    value: 1,
    setValueAtTime(v, t) { this.value = v; events.push([tag, 'set', v, t]); },
    linearRampToValueAtTime(v, t) { this.value = v; events.push([tag, 'ramp', v, t]); },
    setTargetAtTime(v, t, tau) { this.value = v; events.push([tag, 'target', v, t, tau]); },
    cancelScheduledValues(t) { events.push([tag, 'cancel', t]); },
    cancelAndHoldAtTime(t) { events.push([tag, 'hold', t]); },
  });
  let gains = 0, splitters = 0, mergers = 0, stereoPanners = 0;
  const connections = [];
  const makeNode = (kind) => ({
    kind,
    context: null,
    gain: makeParam(kind),
    pan: makeParam(kind + '.pan'),
    connect(dest, outIdx = 0, inIdx = 0) { connections.push([kind, dest.kind || 'dest', outIdx, inIdx]); return dest; },
    disconnect() { events.push([kind, 'disconnect']); },
  });
  const ctx = {
    state: 'running',
    get currentTime() { return now; },
    set currentTime(t) { now = t; },
    createGain() { const n = makeNode('gain' + (++gains)); n.context = ctx; return n; },
    createStereoPanner() { const n = makeNode('stereoPan' + (++stereoPanners)); n.context = ctx; return n; },
    events,
    connections,
    counts: () => ({ gains, splitters, mergers, stereoPanners }),
  };
  if (withSplitter) {
    ctx.createChannelSplitter = () => { const n = makeNode('split' + (++splitters)); n.context = ctx; return n; };
    ctx.createChannelMerger = () => { const n = makeNode('merge' + (++mergers)); n.context = ctx; return n; };
  }
  return ctx;
}

test('__xenBalanceGains: unity at centre, constant power (gL^2+gR^2=2), monotonic, symmetric', () => {
  const { __xenBalanceGains } = loadPanHelpers();
  assert.deepEqual(Array.from(__xenBalanceGains(0)), [1, 1]);
  assert.deepEqual(Array.from(__xenBalanceGains(NaN)), [1, 1]);
  assert.deepEqual(Array.from(__xenBalanceGains(1)), [0, Math.SQRT2]);
  assert.deepEqual(Array.from(__xenBalanceGains(-1)), [Math.SQRT2, 0]);
  let prevL = Infinity, prevR = -Infinity;
  for (let i = -100; i <= 100; i++) {
    const p = i / 100;
    const [gL, gR] = __xenBalanceGains(p);
    assert.ok(Math.abs(gL * gL + gR * gR - 2) < 1e-9, 'constant power at ' + p);
    assert.ok(gL >= 0 && gR >= 0);
    assert.ok(gL <= prevL + 1e-12 && gR >= prevR - 1e-12, 'monotonic at ' + p);
    prevL = gL; prevR = gR;
    const [mL, mR] = __xenBalanceGains(-p);
    assert.ok(Math.abs(mL - gR) < 1e-12 && Math.abs(mR - gL) < 1e-12, 'symmetric at ' + p);
  }
  // Far side at 50 % pan is gentler than the old tan() law (-7.7 dB): about -5.3 dB.
  const [gL5] = __xenBalanceGains(0.5);
  const farDb = 20 * Math.log10(gL5);
  assert.ok(Math.abs(farDb - (-5.33)) < 0.05, 'expected about -5.3 dB far side at +0.5, got ' + farDb);
});

test('__xenCreateBalancePanner builds strict 2ch split-gain-merge graph without L/R crosstalk', () => {
  const { __xenCreateBalancePanner, __xenSmoothMixParam } = loadPanHelpers();
  const ctx = makeMockCtx({ withSplitter: true });
  const stage = __xenCreateBalancePanner(ctx, 0.5);
  assert.equal(ctx.counts().splitters, 1);
  assert.equal(ctx.counts().mergers, 1);
  assert.equal(ctx.counts().stereoPanners, 0);
  assert.equal(stage.input.channelCount, 2);
  assert.equal(stage.input.channelCountMode, 'explicit');
  assert.equal(stage.input.channelInterpretation, 'speakers');
  assert.equal(stage.input.__xenPanOutput, stage.output);

  // Verify zero crosstalk: gainL -> merger input 0 only, gainR -> merger input 1 only
  const mergeEdges = ctx.connections.filter(([, dest]) => dest === 'merge1');
  assert.deepEqual(mergeEdges, [
    ['gain2', 'merge1', 0, 0],
    ['gain3', 'merge1', 0, 1],
  ]);

  // Smooth pan update uses 30ms setTargetAtTime on gainL/gainR
  ctx.events.length = 0;
  ctx.currentTime = 0.25;
  __xenSmoothMixParam(stage.pan, -0.5, ctx);
  const targets = ctx.events.filter((e) => e[1] === 'target');
  assert.equal(targets.length, 2);
  assert.ok(targets.every((e) => e[4] === 0.03));
  assert.equal(stage.pan.value, -0.5);

  // Zero-crossing linearRampToValueAtTime inserts midpoint at unity (1, 1)
  ctx.events.length = 0;
  stage.pan.setValueAtTime(-1, 1.0);
  stage.pan.linearRampToValueAtTime(1, 3.0);
  const ramps = ctx.events.filter((e) => e[1] === 'ramp');
  // 2 ramps for tZero = 2.0 (to 1.0 on both), then 2 ramps for t = 3.0
  assert.equal(ramps.length, 4);
  assert.equal(ramps[0][2], 1);
  assert.equal(ramps[0][3], 2.0);
  assert.equal(ramps[1][2], 1);
  assert.equal(ramps[1][3], 2.0);
});

test('__xenCreateBalancePanner falls back cleanly to StereoPannerNode on minimal mock contexts', () => {
  const { __xenCreateBalancePanner } = loadPanHelpers();
  const ctx = makeMockCtx({ withSplitter: false });
  const node = __xenCreateBalancePanner(ctx, -0.4);
  assert.equal(ctx.counts().stereoPanners, 1);
  assert.equal(node.pan.value, -0.4);
});

test('__XenPan.tap reuses the single RFL Balance+EQ+Pitch chain for extra listeners (forgeSend)', () => {
  const src = fs.readFileSync(path.join(root, 'src/mix/01_pan.js'), 'utf8');
  const panEnd = src.indexOf('/* P7.39.26:');
  const ctx = makeMockCtx({ withSplitter: true });
  let eqRoutes = 0, pitchCreates = 0;
  const eqOutMap = new WeakMap();
  const scope = {
    console, setTimeout, clearTimeout, Math, Number, WeakMap, WeakSet, Map, Set, Object, Array,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem() {} },
    __xenControlNotifier: () => ({ queue() {} }),
    __XenLoopRec: { isDestination: () => false, route: (_c, _k, d) => d, capturedInput() {} },
    __XenEQ: {
      route(_c, _k, dest) {
        eqRoutes++;
        const inp = ctx.createGain(), out = ctx.createGain();
        inp.connect(out); out.connect(dest);
        eqOutMap.set(dest, out);
        return inp;
      },
      routeOutput(_c, _k, dest) { return eqOutMap.get(dest) || null; },
    },
    __XenTimeStablePitch: {
      ensure: () => Promise.resolve(true),
      create: () => { pitchCreates++; return ctx.createGain(); },
    },
    __XenRootFollowPitch: { snapshot: () => 0, register: () => () => {} },
  };
  vm.runInNewContext(src.slice(0, panEnd) + ';globalThis.__XenPan=__XenPan;', scope);
  const dc = ctx.createGain(), rhythmBus = ctx.createGain(), forgeSend = ctx.createGain();
  dc.connect(scope.__XenPan.route(ctx, 'rootFollow', rhythmBus));
  assert.equal(scope.__XenPan.tap(ctx, 'rootFollow', rhythmBus, dc, forgeSend), true);
  // Idempotent on repeat calls (e.g. re-arming RFL)
  assert.equal(scope.__XenPan.tap(ctx, 'rootFollow', rhythmBus, dc, forgeSend), true);
  assert.equal(eqRoutes, 1, 'exactly one EQ chain');
  assert.equal(ctx.counts().splitters, 1, 'exactly one Balance Panner');
  const eqOut = eqOutMap.get(rhythmBus);
  const toForge = ctx.connections.filter(([a, b]) => a === eqOut.kind && b === forgeSend.kind);
  assert.equal(toForge.length, 1, 'post-EQ output connected to forgeSend exactly once');
});

test('__XenPan.tap reuses the single Bass Balance+Duck+EQ chain for Enter-Hold PsyFX send without source node', () => {
  const src = fs.readFileSync(path.join(root, 'src/mix/01_pan.js'), 'utf8');
  const panEnd = src.indexOf('/* P7.39.26:');
  const ctx = makeMockCtx({ withSplitter: true });
  let eqRoutes = 0, duckRoutes = 0;
  const eqOutMap = new WeakMap();
  const scope = {
    console, setTimeout, clearTimeout, Math, Number, WeakMap, WeakSet, Map, Set, Object, Array,
    performance: { now: () => 0 },
    localStorage: { getItem: () => null, setItem() {} },
    __xenControlNotifier: () => ({ queue() {} }),
    __XenLoopRec: { isDestination: () => false, route: (_c, _k, d) => d, capturedInput() {} },
    __XenBassDuck: {
      route(_c, dest) { duckRoutes++; const g = ctx.createGain(); g.connect(dest); return g; },
    },
    __XenEQ: {
      route(_c, _k, dest) {
        eqRoutes++;
        const inp = ctx.createGain(), out = ctx.createGain();
        inp.connect(out); out.connect(dest);
        eqOutMap.set(dest, out);
        return inp;
      },
      routeOutput(_c, _k, dest) { return eqOutMap.get(dest) || null; },
    },
  };
  vm.runInNewContext(src.slice(0, panEnd) + ';globalThis.__XenPan=__XenPan;', scope);
  const finalMixBus = ctx.createGain(), psySend = ctx.createGain();
  scope.__XenPan.route(ctx, 'bass', finalMixBus);
  assert.equal(scope.__XenPan.tap(ctx, 'bass', finalMixBus, null, psySend), true);
  assert.equal(scope.__XenPan.tap(ctx, 'bass', finalMixBus, null, psySend), true);
  assert.equal(eqRoutes, 1, 'exactly one Bass EQ chain');
  assert.equal(duckRoutes, 1, 'exactly one BassDuck chain');
  assert.equal(ctx.counts().splitters, 1, 'exactly one Bass Balance Panner');
  const eqOut = eqOutMap.get(finalMixBus);
  const toPsy = ctx.connections.filter(([a, b]) => a === eqOut.kind && b === psySend.kind);
  assert.equal(toPsy.length, 1, 'post-EQ output tapped to psySend exactly once');
});


test('__xenNParamsPublish renders at 80 ms cadence but debounces persistence until 380 ms idle or pagehide', () => {
  const src = fs.readFileSync(path.join(root, 'src/mix/01_pan.js'), 'utf8');
  const head = src.slice(0, src.indexOf('const __XenPan='));
  let now = 0;
  const timers = new Map();
  let nextId = 1;
  const listeners = new Map();
  let saves = 0, savedKeys = [], workingCopies = 0, renders = 0;
  const scope = {
    console, Math, Number, WeakMap, Set, Object,
    performance: { now: () => now },
    window: { addEventListener: (ev, fn) => listeners.set(ev, fn) },
    setTimeout: (fn, ms) => { const id = nextId++; timers.set(id, { fn, at: now + ms }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    __xenDronePersist: { save: (_cur, keys) => { saves++; savedKeys.push(keys); } },
    __XenMetaSessions: { scheduleWorkingCopy: () => { workingCopies++; } },
  };
  vm.runInNewContext(head + ';globalThis.__xenNParamsPublish=__xenNParamsPublish;', scope);
  const stepTo = (target) => {
    while (true) {
      let next = null;
      for (const [id, entry] of timers.entries()) {
        if (entry.at <= target && (!next || entry.at < next.entry.at)) next = { id, entry };
      }
      if (!next) break;
      now = next.entry.at;
      timers.delete(next.id);
      next.entry.fn();
    }
    now = target;
  };
  const ref = { current: { a: 0, b: 0 } };
  const render = () => { renders++; };
  // Simulate a 400 ms continuous drag (events every 50 ms)
  for (let i = 0; i < 8; i++) {
    stepTo(i * 50);
    ref.current.a = i;
    scope.__xenNParamsPublish(ref, render, { a: i });
  }
  assert.ok(renders >= 4, 'UI rendered multiple times during drag (' + renders + ')');
  assert.equal(saves, 0, 'zero localStorage writes mid-drag');
  assert.equal(workingCopies, 0, 'zero workingCopy schedules mid-drag');
  // After idle >= 380 ms past last flush, persistence fires once
  stepTo(1000);
  assert.equal(saves, 1, 'persisted once after idle');
  assert.equal(workingCopies, 1, 'workingCopy scheduled once after idle');
  // New edit followed immediately by pagehide flushes synchronously
  ref.current.b = 9;
  scope.__xenNParamsPublish(ref, render, { b: 9 });
  assert.equal(saves, 1);
  listeners.get('pagehide')();
  assert.equal(saves, 2, 'pagehide flushed pending persistence');
  assert.deepEqual({ ...savedKeys[1] }, { b: 9 });
});

