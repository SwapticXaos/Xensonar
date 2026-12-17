'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function createWallShimSandbox(initialNow = 1000, timeOrigin = 1700000000000) {
  let perfNow = initialNow;
  const posted = [];
  class FakeEventTarget {
    constructor() { this._l = new Map(); }
    addEventListener(t, fn) { if (!this._l.has(t)) this._l.set(t, new Set()); this._l.get(t).add(fn); }
    removeEventListener(t, fn) { this._l.get(t)?.delete(fn); }
    dispatchEvent(ev) { for (const fn of this._l.get(ev.type) || []) fn(ev); return true; }
  }
  const transport = {
    stamps: true,
    open(cid, opts) {
      return { sampleRate: opts.sampleRate || 48000, baseLatency: 128 / 48000, outputLatency: 0.005333, channels: 2, worklets: true, autoStart: false };
    },
    post(cid, json) { posted.push({ cid, json }); },
    upload() {},
    resume() {},
    suspend() {},
    close() {}
  };
  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    Math, Number, String, Array, Object, Map, Set, WeakMap, WeakRef, Promise,
    Error, RangeError, TypeError, Uint8Array, Int32Array, Uint32Array, Float32Array, Float64Array,
    ArrayBuffer, DataView, JSON, URL, Blob, DOMException,
    AudioBuffer: class FakeAudioBuffer {
      constructor({ numberOfChannels = 1, length = 1, sampleRate = 48000 } = {}) {
        this.numberOfChannels = numberOfChannels;
        this.length = length;
        this.sampleRate = sampleRate;
        this.duration = length / sampleRate;
        this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      }
      getChannelData(c) { return this._ch[c]; }
    },
    EventTarget: FakeEventTarget,
    Event: class FakeEvent { constructor(type) { this.type = type; } },
    MessageEvent: class FakeMessageEvent { constructor(type, init) { this.type = type; this.data = init?.data; } },
    setTimeout, clearTimeout, queueMicrotask,
    performance: { timeOrigin, now: () => perfNow },
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    __xenNativeAudioTransport: transport,
    addEventListener() {},
    removeEventListener() {}
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.runInNewContext(read('native/desktop/Resources/native_audio_shim.js'), sandbox, { filename: 'native_audio_shim.js' });
  return {
    sandbox,
    posted,
    now: () => perfNow,
    wall: () => timeOrigin + perfNow,
    advance(ms) { perfNow += ms; }
  };
}

test('FLUID-01: wall-anchored clock stays continuous through 700ms IPC stall and reconstructs delayed wall ticks without backward freeze', async () => {
  const env = createWallShimSandbox(1000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();

  // Normal advancing clock ticks every 32ms for 3 ticks
  const sr = 48000;
  let seq = 1;
  let engineFrames = 48000; // 1.000s
  const sendTick = (frames, wallMs, extra = {}) => {
    env.sandbox.__xenNativeAudioShim.dispatch([
      Object.assign({ ctx: ctx._cid, type: 'clock', seq: seq++, frames, wall: wallMs, ageMs: 2, running: true }, extra)
    ]);
  };

  sendTick(engineFrames, env.wall() - 2);
  env.advance(32);
  engineFrames += Math.round(0.032 * sr);
  sendTick(engineFrames, env.wall() - 2);
  env.advance(32);
  engineFrames += Math.round(0.032 * sr);
  sendTick(engineFrames, env.wall() - 2);

  const tBeforeStall = ctx.currentTime;
  assert.ok(Math.abs(tBeforeStall - engineFrames / sr) < 0.01);

  // Simulate a 700ms WebView IPC pause while the native audio engine keeps rendering at real time
  env.advance(350);
  const tMidStall = ctx.currentTime;
  assert.ok(tMidStall > tBeforeStall + 0.32, `expected clock to advance at 350ms IPC stall, got +${(tMidStall - tBeforeStall).toFixed(3)}s`);

  env.advance(350); // total 700ms without clock IPC (previously frozen dead at 400ms!)
  const tLateStall = ctx.currentTime;
  assert.ok(tLateStall > tBeforeStall + 0.67, `expected clock to stay continuous past 400ms cap during IPC stall, got +${(tLateStall - tBeforeStall).toFixed(3)}s`);

  const healthDuringStall = ctx.getClockHealth();
  assert.equal(healthDuringStall.ipcStalled, true);
  assert.equal(healthDuringStall.stalled, false);
  assert.equal(healthDuringStall.ipcStalls, 1);
  assert.equal(healthDuringStall.engineStalls, 0);

  // A delayed clock packet finally arrives with a wall stamp 350ms old (previously rejected by w < 250!)
  const engineFramesAtTick = engineFrames + Math.round(0.350 * sr);
  const delayedWall = env.wall() - 350;
  sendTick(engineFramesAtTick, delayedWall);

  // Advance 50ms further: currentTime must keep advancing immediately (zero backward snap / freeze)
  env.advance(50);
  const tAfterDelayedTick = ctx.currentTime;
  assert.ok(
    tAfterDelayedTick > tLateStall + 0.03,
    `clock must keep advancing immediately after 350ms-delayed wall tick (before=${tLateStall.toFixed(4)}, after=${tAfterDelayedTick.toFixed(4)})`
  );
  assert.equal(ctx.getClockHealth().ipcStalled, false);
  assert.equal(ctx.getClockHealth().resyncs, 0);

  await ctx.close();
});

test('FLUID-01: explicit engine stalled heartbeat halts extrapolation cleanly and resumes without post-resume freeze', async () => {
  const env = createWallShimSandbox(2000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();

  const sr = 48000;
  let seq = 1;
  const frames = 96000; // 2.000s
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', seq: seq++, frames, wall: env.wall(), ageMs: 0, running: true }
  ]);
  const tStart = ctx.currentTime;
  assert.ok(Math.abs(tStart - 2.0) < 0.005);

  // Native audio callback pauses (e.g. device reopen / ALSA pause) and emits stalled: true after 120ms
  env.advance(120);
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', seq: seq++, frames, ageMs: 0, running: true, stalled: true }
  ]);
  const tAtStall = ctx.currentTime;
  assert.equal(ctx.getClockHealth().stalled, true);
  assert.equal(ctx.getClockHealth().engineStalls, 1);

  // Even if the device stays paused for another 500ms, JS clock MUST NOT run 500ms ahead of the paused engine
  env.advance(500);
  const tStillStalled = ctx.currentTime;
  assert.equal(tStillStalled, tAtStall, 'stalled engine must not invent musical time');

  // Hardware resumes rendering at frames + 1536 (32ms)
  env.advance(32);
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', seq: seq++, frames: frames + 1536, wall: env.wall(), ageMs: 0, running: true }
  ]);
  assert.equal(ctx.getClockHealth().stalled, false);
  env.advance(32);
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', seq: seq++, frames: frames + 3072, wall: env.wall(), ageMs: 0, running: true }
  ]);
  const tResumed = ctx.currentTime;
  assert.ok(tResumed > tAtStall + 0.04, `expected immediate resume progress, got ${tResumed} vs ${tAtStall}`);

  await ctx.close();
});

test('FLUID-01: 3-tick monotonicity self-healing closes the 0.15s-0.75s dead-zone and ignores out-of-order seq ticks', async () => {
  const env = createWallShimSandbox(3000);
  const ctx = new env.sandbox.AudioContext({ sampleRate: 48000 });
  await ctx.resume();

  const sr = 48000;
  // Seed clock at 1.0s, then artificially latch _lastTimeFrame 0.35s ahead (previously stuck inside <0.75s dead-zone!)
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', seq: 10, frames: 48000, wall: env.wall(), ageMs: 0, running: true }
  ]);
  ctx._lastTimeFrame = Math.floor(1.35 * sr / 128) * 128;
  ctx._lastSmoothFrame = 1.35 * sr;

  // Out-of-order older seq=5 must be ignored completely
  env.sandbox.__xenNativeAudioShim.dispatch([
    { ctx: ctx._cid, type: 'clock', seq: 5, frames: 12000, wall: env.wall(), ageMs: 0, running: true }
  ]);
  assert.equal(ctx._clockFrames, 48000);

  // 3 consecutive advancing ticks (~32ms apart) while _lastTimeFrame is >0.15s ahead must trigger resync
  let f = 48000;
  for (let i = 1; i <= 3; i++) {
    env.advance(32);
    f += 1536;
    env.sandbox.__xenNativeAudioShim.dispatch([
      { ctx: ctx._cid, type: 'clock', seq: 10 + i, frames: f, wall: env.wall(), ageMs: 0, running: true }
    ]);
  }
  const health = ctx.getClockHealth();
  assert.equal(health.resyncs, 1, '3 advancing ticks >0.15s behind _lastTimeFrame must trigger resync');
  assert.ok(Math.abs(ctx.currentTime - f / sr) < 0.01, `expected resynced currentTime near ${(f / sr).toFixed(3)}, got ${ctx.currentTime.toFixed(3)}`);
  assert.ok(Math.abs(ctx.getOutputTimestamp().contextTime - (f / sr - ctx.outputLatency)) < 0.01);

  await ctx.close();
});

test('FLUID-01 C++ contracts: DeviceWatch never persists auto-raise to audio-device.xml, startup heals legacy auto-raises, and NativeAudioHost emits stalled heartbeats', () => {
  const audioH = read('native/desktop/Source/AudioEngine.h');
  const audioCpp = read('native/desktop/Source/AudioEngine.cpp');
  const hostH = read('native/desktop/Source/NativeAudioHost.h');
  const hostCpp = read('native/desktop/Source/NativeAudioHost.cpp');

  // 1. DeviceWatch session-only guard & non-persistence of auto-raised buffer size
  assert.match(audioH, /bool deviceWatchUpdating = false;/);
  assert.match(audioH, /bool internalDeviceSetupUpdating = false;/);
  assert.match(audioH, /int lastKnownBufferSize = 0;/);
  assert.match(audioCpp, /juce::ScopedValueSetter<bool> watchGuard \(engine\.deviceWatchUpdating, true\);/);
  assert.match(audioCpp, /if \(deviceWatchUpdating\)[\s\S]*?return;/);
  const changeCb = audioCpp.slice(
    audioCpp.indexOf('void AudioEngine::changeListenerCallback'),
    audioCpp.indexOf('void AudioEngine::addPlugin (')
  );
  const watchBranch = changeCb.slice(changeCb.indexOf('if (deviceWatchUpdating)'), changeCb.indexOf('return;') + 7);
  assert.doesNotMatch(watchBranch, /writeTo|createStateXml/, 'DeviceWatch change callback must NOT overwrite audio-device.xml');

  // 2. Startup recovery for previously persisted auto-raised buffers & diagnostics
  assert.match(audioCpp, /bufferAutoRaiseFixV1/);
  assert.match(audioCpp, /bufferAutoRaisedFrom/);
  assert.match(audioCpp, /healAutoRaisedBuffer/);
  assert.match(audioCpp, /"bufferAutoRaised"/);
  assert.match(audioCpp, /"bufferUserChosen"/);
  assert.match(audioCpp, /juce::ScopedValueSetter<bool> internalGuard \(internalDeviceSetupUpdating, true\);/);

  // 3. NativeAudioHost clock stall heartbeat, seq, widened freshWall, and prepareToPlay reset
  assert.match(hostH, /bool sentStalled = false;/);
  assert.match(hostH, /juce::uint64 clockSeq = 0;/);
  assert.match(hostCpp, /const bool engineStalled = running && ! framesAdvanced/);
  assert.match(hostCpp, /const bool stallRecovered = c->sentStalled && framesAdvanced;/);
  assert.match(hostCpp, /const bool stallHeartbeatDue = engineStalled/);
  assert.match(hostCpp, /stallHeartbeatDue \|\| stallRecovered/);
  assert.match(hostCpp, /! it->ctx->engine\.isAsyncWorkerBusy\(\)/);
  assert.match(hostCpp, /o->setProperty \("seq"/);
  assert.match(hostCpp, /if \(isStalled\) o->setProperty \("stalled", true\);/);
  assert.match(hostCpp, /wallAgeMs < 1000\.0/);
  const prepFn = hostCpp.slice(
    hostCpp.indexOf('void NativeAudioHost::prepareToPlay'),
    hostCpp.indexOf('void NativeAudioHost::renderInto')
  );
  assert.match(prepFn, /c->stampWall\.store \(0\.0/);
});
