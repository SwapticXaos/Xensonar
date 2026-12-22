'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const source = read('src/startup/02_runtime_hygiene.js');
const bridge = read('native/desktop/Resources/desktop_bridge.js');
const clockCode = source.slice(source.indexOf('const __xenVisualClock='), source.indexOf('const __xenFocusArbitrator='));
const adapter = bridge.slice(bridge.indexOf("  if (window.__xenDesktopRuntime === 'electron')"),
  bridge.indexOf('  /* Dark form controls'));

function preview({ electron = true, direct = true, native = false, beforeClock = false,
  quantum = .15, timestamp = true, outputLead = .18 } = {}) {
  let ms = 5000, time = 2, stampTime = ms, stampSample = time;
  const events = {};
  const addEventListener = (name, fn) => { events[name] = fn; };
  const window = { devicePixelRatio: 1, __xenDesktopRuntime: electron ? 'electron' : undefined, addEventListener };
  const sandbox = vm.createContext({ window, document: { addEventListener }, performance: { now: () => ms } });
  if (beforeClock) vm.runInContext(adapter, sandbox);
  vm.runInContext(clockCode + '\nwindow.__XenVisualClock = __xenVisualClock;', sandbox);
  const browserClock = window.__XenVisualClock;
  if (beforeClock) events.DOMContentLoaded();
  else vm.runInContext(adapter, sandbox);
  const clock = window.__XenVisualClock;
  events.load?.();
  assert.equal(window.__XenVisualClock, clock);
  const ctx = {
    state: 'running', sampleRate: 48000, baseLatency: quantum, outputLatency: .2,
    __xenSkipDesktopTap: direct, __xenNative: native,
    get currentTime() { return 2 + Math.floor((time - 2 + outputLead) / quantum) * quantum; },
    getOutputTimestamp() { return timestamp ? { contextTime: stampSample, performanceTime: stampTime } : null; }
  };
  let start = ctx.currentTime + .055;
  const state = clock.create(ctx, start);
  const original = browserClock.create(ctx, start);
  return {
    ctx,
    tick(dt, advancing = true) {
      ms += dt;
      if (advancing) {
        time += dt / 1000;
        if (ms - stampTime >= quantum * 1000) { stampTime = ms; stampSample = time; }
      }
      return {
        value: clock.step(state, ctx, start, ms),
        expected: Math.max(0, time - start),
        browser: browserClock.step(original, ctx, start, ms)
      };
    },
    seek() {
      start = ctx.currentTime + .1;
      clock.invalidateAnchor(state, ctx, start);
    }
  };
}

test('direct previews follow audible samples with smooth frame increments and no startup jump', () => {
  for (const beforeClock of [true, false]) for (const hz of [60, 120, 144]) {
    const playback = preview({beforeClock});
    let previous = 0;
    for (let frame = 0; frame < hz * 2; frame++) {
      const {value, expected} = playback.tick(1000 / hz);
      assert.ok(Math.abs(value - expected) < .024, `at ${hz} Hz: ${value} vs ${expected}`);
      assert.ok(value >= previous - 1e-8 && value - previous <= 1 / hz + .012, JSON.stringify({hz, frame, value, previous, expected}));
      previous = value;
    }
  }
});

test('missing timestamp, browser, native and live paths use the shared browser clock', () => {
  for (const options of [{timestamp:false}, {electron:false}, {native:true}, {direct:false}]) {
    const playback = preview(options);
    for (let frame = 0; frame < 90; frame++) {
      const {value, browser} = playback.tick(16.667);
      assert.equal(value, browser);
    }
  }
});

test('seek restarts at zero and a stalled timestamp cannot drive playback indefinitely', () => {
  const playback = preview();
  for (let frame = 0; frame < 60; frame++) playback.tick(16.667);
  playback.seek();
  assert.equal(playback.tick(16.667).value, 0);
  for (let frame = 0; frame < 60; frame++) playback.tick(16.667);
  for (let frame = 0; frame < 120; frame++) playback.tick(16.667, false);
  const stopped = playback.tick(16.667, false).value;
  const settled = playback.tick(16.667, false);
  assert.equal(settled.value, stopped);
  assert.ok(stopped - settled.expected < .25);
});
