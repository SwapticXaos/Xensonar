'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createShimContext(sampleRate = 48000) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Resources/native_audio_shim.js'), 'utf8');
  let nowSec = 0;
  const posted = [];
  const sandbox = {
    Math, Date, Number, Array, Object, Map, Set, Promise, JSON, Error, TypeError, RangeError,
    Float32Array, Uint8Array, Int16Array, ArrayBuffer, DataView,
    EventTarget, Event, MessageEvent,
    DOMException,
    performance: { now: () => nowSec * 1000 },
    setTimeout, clearTimeout,
    queueMicrotask,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    __xenNativeAudioAutoInstall: false,
    __xenNativeAudioTransport: {
      open: (_cid, o) => ({ sampleRate: o.sampleRate || sampleRate, autoStart: false, worklets: true }),
      post: (_cid, text) => { for (const cmd of JSON.parse(text)) posted.push(cmd); },
      upload: () => {},
      close: () => {},
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'native_audio_shim.js' });
  const shim = sandbox.__xenNativeAudioShim;
  const ctx = new shim.NativeAudioContext({ sampleRate });
  const setClock = (sec) => {
    nowSec = sec;
    ctx._clockFrame = () => Math.round(sec * sampleRate);
    ctx._state = 'running';
  };
  setClock(0);
  return { shim, ctx, posted, setClock };
}

test('P06a: setTargetAtTime before future linear/exponential ramp transitions at target.time', () => {
  const { ctx, setClock } = createShimContext(48000);
  const g = ctx.createGain();
  setClock(0);
  g.gain.setValueAtTime(0.2, 0.0);
  g.gain.setTargetAtTime(1.0, 0.5, 0.1);
  g.gain.linearRampToValueAtTime(0.8, 1.0);

  // Before target.time: holds 0.2
  assert.ok(Math.abs(g.gain._valueAt(0.25) - 0.2) < 1e-6);
  // At target.time (0.5): ramp starts from 0.2 toward 0.8
  assert.ok(Math.abs(g.gain._valueAt(0.5) - 0.2) < 1e-6);
  // Midpoint (0.75): linear midpoint between 0.2 and 0.8 is 0.5
  assert.ok(Math.abs(g.gain._valueAt(0.75) - 0.5) < 1e-6);
  // End - 1 sample, End, End + 1 sample
  const dt = 1 / 48000;
  const expectedBefore = 0.2 + (0.8 - 0.2) * ((0.5 - dt) / 0.5);
  assert.ok(Math.abs(g.gain._valueAt(1.0 - dt) - expectedBefore) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(1.0) - 0.8) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(1.0 + dt) - 0.8) < 1e-6);
});

test('P06a: running setTargetAtTime followed by later linearRamp starts ramping at callTime from reached value', () => {
  const { ctx, setClock } = createShimContext(48000);
  const g = ctx.createGain();
  setClock(0);
  g.gain.setValueAtTime(0.0, 0.0);
  g.gain.setTargetAtTime(1.0, 0.0, 0.2);

  // Advance clock to 0.2s while target is running, then schedule linearRamp to 0.0 at 0.6s
  setClock(0.2);
  g.gain.linearRampToValueAtTime(0.0, 0.6);

  const reached = 1.0 + (0.0 - 1.0) * Math.exp(-0.2 / 0.2); // 1 - 1/e ≈ 0.63212056
  // Before rampStart (0.1s): still on setTargetAtTime exponential curve
  const at01 = 1.0 - Math.exp(-0.1 / 0.2);
  assert.ok(Math.abs(g.gain._valueAt(0.1) - at01) < 1e-6);
  // At rampStart (0.2s): equals reached value
  assert.ok(Math.abs(g.gain._valueAt(0.2) - reached) < 1e-6);
  // Midpoint of ramp [0.2, 0.6] at 0.4s: half of reached
  assert.ok(Math.abs(g.gain._valueAt(0.4) - 0.5 * reached) < 1e-6);
  // End ± 1 sample
  const dt = 1 / 48000;
  const expectedBefore = reached * (dt / 0.4);
  assert.ok(Math.abs(g.gain._valueAt(0.6 - dt) - expectedBefore) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(0.6) - 0.0) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(0.6 + dt) - 0.0) < 1e-6);
});

test('P06a: running setTargetAtTime followed by later exponentialRamp interpolates geometrically from reached value', () => {
  const { ctx, setClock } = createShimContext(48000);
  const g = ctx.createGain();
  setClock(0);
  g.gain.setValueAtTime(0.25, 0.0);
  g.gain.setTargetAtTime(1.0, 0.0, 0.1);

  setClock(0.1);
  g.gain.exponentialRampToValueAtTime(0.1, 0.5);

  const reached = 1.0 + (0.25 - 1.0) * Math.exp(-1.0);
  assert.ok(Math.abs(g.gain._valueAt(0.1) - reached) < 1e-6);
  // Geometric midpoint at 0.3s: sqrt(reached * 0.1)
  const expectedMid = reached * Math.pow(0.1 / reached, 0.5);
  assert.ok(Math.abs(g.gain._valueAt(0.3) - expectedMid) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(0.5) - 0.1) < 1e-6);
});

test('P06a: t=0, tc=0, and equal timestamps produce finite exact values without NaN', () => {
  const { ctx, setClock } = createShimContext(48000);
  const g = ctx.createGain();
  setClock(0);
  g.gain.setValueAtTime(0.1, 0);
  g.gain.setTargetAtTime(0.9, 0, 0);
  g.gain.linearRampToValueAtTime(0.5, 0);
  assert.ok(Math.abs(g.gain._valueAt(0) - 0.5) < 1e-6);

  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(0.2, 0);
  g2.gain.setTargetAtTime(0.8, 0.2, 0); // instant step at 0.2
  g2.gain.linearRampToValueAtTime(0.4, 0.4);
  assert.ok(Math.abs(g2.gain._valueAt(0.1) - 0.2) < 1e-6);
  assert.ok(Math.abs(g2.gain._valueAt(0.2) - 0.8) < 1e-6);
  assert.ok(Math.abs(g2.gain._valueAt(0.3) - 0.6) < 1e-6);
  assert.ok(Math.abs(g2.gain._valueAt(0.4) - 0.4) < 1e-6);
});

test('P06a: cancelAndHoldAtTime and _prune preserve exact setTargetAtTime -> ramp values', () => {
  const { ctx, setClock } = createShimContext(48000);
  const g = ctx.createGain();
  setClock(0);
  g.gain.setValueAtTime(0.0, 0.0);
  g.gain.setTargetAtTime(1.0, 0.0, 0.2);
  setClock(0.2);
  g.gain.linearRampToValueAtTime(0.0, 0.6);

  const expectedAt04 = g.gain._valueAt(0.4);
  const expectedAt03 = g.gain._valueAt(0.3);
  g.gain.cancelAndHoldAtTime(0.4);

  // Curve before hold time stays intact, value at and after hold time is frozen
  assert.ok(Math.abs(g.gain._valueAt(0.3) - expectedAt03) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(0.4) - expectedAt04) < 1e-6);
  assert.ok(Math.abs(g.gain._valueAt(1.5) - expectedAt04) < 1e-6);

  // Prune test: schedule > 70 events then a running setTargetAtTime -> linearRamp
  const g2 = ctx.createGain();
  for (let i = 0; i < 70; i++) {
    setClock(i * 0.01);
    g2.gain.setValueAtTime(0.2 + 0.005 * (i % 10), i * 0.01);
  }
  setClock(0.8);
  g2.gain.setValueAtTime(0.0, 0.8);
  g2.gain.setTargetAtTime(1.0, 0.8, 0.1);
  setClock(0.9);
  g2.gain.linearRampToValueAtTime(0.2, 1.1);
  g2.gain._prune();
  assert.ok(g2.gain._ev.length <= 65);
  const reached = 1.0 - Math.exp(-1.0);
  const midExpected = reached + (0.2 - reached) * 0.5;
  assert.ok(Math.abs(g2.gain._valueAt(1.0) - midExpected) < 1e-6);
  assert.ok(Math.abs(g2.gain._valueAt(1.1) - 0.2) < 1e-6);
});
