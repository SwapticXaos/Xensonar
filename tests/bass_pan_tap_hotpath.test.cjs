'use strict';
// WAVE-3 regression guard for Wave-1 hotpath fix:
// Ensures Bass PsyFX send taps the single existing bass bus via __XenPan.tap()
// rather than allocating a second 5-node Panner + BassDuck + EQ-Worklet chain.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');

test('Bass PsyFX send uses __XenPan.tap() via resolveBassPsySend instead of duplicate route()', () => {
  const transportSrc = [
    'src/rhythm/04_workspace_and_transport.js',
    'src/rhythm/04b_drum_step_probability_and_scheduler.js',
    'src/rhythm/04c_drum_scheduler_and_transport.js',
  ].map((p) => fs.readFileSync(path.join(root, p), 'utf8')).join('\n');
  assert.match(transportSrc, /__XenPan\.tap\(\s*ctx\s*,\s*["']bass["']\s*,\s*primary\s*,\s*source\s*,\s*send\s*\)/, 'Bass PsyFX send must tap the existing bass bus');
  assert.match(transportSrc, /const resolveBassPsySend\s*=/, 'Shared resolveBassPsySend helper must exist');
});

test('__XenPan.tap() reuses the existing bus node without allocating extra Panner/Gain chains', () => {
  const panSrc = fs.readFileSync(path.join(root, 'src/mix/01_pan.js'), 'utf8');
  let gainCount = 0, pannerCount = 0;
  const makeNode = (kind) => ({
    kind,
    gain: { value: 1, setValueAtTime() {}, setTargetAtTime() {} },
    pan: { value: 0, setValueAtTime() {}, setTargetAtTime() {} },
    connected: [],
    connect(target) { this.connected.push(target); return target; },
    disconnect() { this.connected.length = 0; }
  });
  const ctx = {
    currentTime: 0,
    destination: makeNode('dest'),
    createGain() { gainCount++; return makeNode('gain'); },
    createStereoPanner() { pannerCount++; return makeNode('panner'); },
    createChannelSplitter() { return makeNode('splitter'); },
    createChannelMerger() { return makeNode('merger'); }
  };
  let eqRouteCalls = 0;
  const eqOutNode = makeNode('eqOut');
  const sandbox = {
    Math, Number, Object, Array, Map, Set, WeakMap, WeakSet, JSON, Error, console,
    localStorage: { getItem: () => null, setItem() {} },
    window: { addEventListener() {} },
    __xenControlNotifier: () => ({ subscribe: () => () => {}, notify() {} }),
    __XenEQ: {
      bind() {},
      route(_ctx, _k, dest) { eqRouteCalls++; eqOutNode.connect(dest); return eqOutNode; },
      routeOutput(_ctx, k, _dest) { return k === 'bass' ? eqOutNode : null; }
    },
    __XenEqLive: { route: () => false },
    __XenBassDuck: { wrap: (_ctx, _k, node) => node },
    performance: { now: () => 0 }
  };
  vm.createContext(sandbox);
  const pan = vm.runInContext(panSrc + '\n;__XenPan;', sandbox);
  assert.ok(pan && typeof pan.route === 'function' && typeof pan.tap === 'function');

  const master = makeNode('master');
  const bus = pan.route(ctx, 'bass', master);
  assert.ok(bus);
  const gainsAfterRoute = gainCount;
  const pannersAfterRoute = pannerCount;
  const eqAfterRoute = eqRouteCalls;

  const psySend1 = makeNode('psySend1');
  const psySend2 = makeNode('psySend2');
  assert.strictEqual(pan.tap(ctx, 'bass', master, null, psySend1), true, 'tap() must attach to post-EQ bass bus');
  assert.strictEqual(pan.tap(ctx, 'bass', master, null, psySend1), true, 'repeated tap() on same send must be idempotent');
  assert.strictEqual(pan.tap(ctx, 'bass', master, null, psySend2), true, 'tap() on second send must reuse the same post-EQ bass bus');
  assert.strictEqual(eqOutNode.connected.filter(n => n === psySend1).length, 1, 'psySend1 connected exactly once');
  assert.strictEqual(eqOutNode.connected.filter(n => n === psySend2).length, 1, 'psySend2 connected exactly once');
  assert.strictEqual(gainCount, gainsAfterRoute, 'tap() must allocate 0 additional GainNodes');
  assert.strictEqual(pannerCount, pannersAfterRoute, 'tap() must allocate 0 additional StereoPannerNodes');
  assert.strictEqual(eqRouteCalls, eqAfterRoute, 'tap() must allocate 0 additional __XenEQ chains');
});
