'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function loadPreviewEngine() {
  const src = fs.readFileSync(path.join(ROOT, 'src/forge/editor/07b_preview_controls_and_panels.js'), 'utf8');
  const startMatch = src.match(/const\s+Jk\s*=\s*0?\.05\s*,\s*Yb\s*=\s*0?\.001/);
  const endMatch = src.match(/const\s+Id\s*=\s*new\s+SeamlessLoopPlayer(?:\(\))?\s*,\s*ZK\s*=\s*new\s+Map/);
  const start = startMatch ? startMatch.index : -1;
  const end = endMatch ? endMatch.index : -1;
  assert.ok(start > 0 && end > start, 'preview engine snippet found');
  const snippet = src.slice(start, end);

  const timers = [];
  let nextTimerId = 1;
  let perfNowMs = 1000;
  let seamCalls = 0;

  class FakeGainParam {
    constructor(v = 1) {
      this.value = v;
      this.events = [];
    }
    setValueAtTime(v, t) { this.events.push({ op: 'set', v, t }); }
    linearRampToValueAtTime(v, t) { this.events.push({ op: 'ramp', v, t }); }
    cancelScheduledValues(t) { this.events.push({ op: 'cancel', t }); }
    setTargetAtTime(v, t, tc) { this.events.push({ op: 'target', v, t, tc }); }
  }
  class FakeGainNode {
    constructor() { this.gain = new FakeGainParam(1); this.disconnected = false; }
    connect() {}
    disconnect() { this.disconnected = true; }
  }
  class FakeBuffer {
    constructor({ numberOfChannels, length, sampleRate }) {
      this.numberOfChannels = numberOfChannels;
      this.length = length;
      this.sampleRate = sampleRate;
      this.duration = length / sampleRate;
      this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    }
    copyToChannel(data, ch) { this._ch[ch].set(data.subarray(0, this.length)); }
    getChannelData(ch) { return this._ch[ch]; }
  }
  class FakeBufferSource {
    constructor() {
      this.buffer = null;
      this.loop = false;
      this.loopStart = 0;
      this.loopEnd = 0;
      this.playbackRate = { value: 1 };
      this.started = null;
      this.stops = [];
      this.disconnected = false;
    }
    connect() {}
    disconnect() { this.disconnected = true; }
    start(when, offset) { this.started = { when, offset }; }
    stop(when) { this.stops.push(when === undefined ? 'IMMEDIATE' : when); }
  }
  class FakeAudioContext {
    constructor({ sampleRate = 44100 } = {}) {
      this.sampleRate = sampleRate;
      this.state = 'running';
      this.currentTime = 1.0;
      this.destination = {};
      this.createdSources = [];
    }
    createBuffer(ch, len, sr) { return new FakeBuffer({ numberOfChannels: ch, length: len, sampleRate: sr }); }
    createBufferSource() { const s = new FakeBufferSource(); this.createdSources.push(s); return s; }
    createGain() { return new FakeGainNode(); }
  }

  const events = [];
  const sandbox = {
    console,
    Math,
    Number,
    Map,
    WeakMap,
    Float32Array,
    AudioBuffer: FakeBuffer,
    AudioContext: FakeAudioContext,
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    performance: { now: () => perfNowMs },
    setTimeout(fn, ms) { const id = nextTimerId++; timers.push({ id, fn, ms, cleared: false }); return id; },
    clearTimeout(id) { const t = timers.find(x => x.id === id); if (t) t.cleared = true; },
    window: {
      dispatchEvent(ev) { events.push(ev); },
      addEventListener() {},
    },
    __xenForgePreviewIdle: () => ({ schedule() {}, ready: async () => true }),
    __XenForgeRawGain: { forAsset: () => 1 },
    __XenWaveUIW01: { stopAllAudio() {} },
    __xenSeamChannels(chans, mono, a, b, sr) {
      seamCalls++;
      return {
        channels: chans.map(c => Float32Array.from(c.subarray(a, b))),
        test: { click: true, seamDb: -12, jump: 0.4, sr },
      };
    },
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(snippet + '\nthis.__exports = { SeamlessLoopPlayer };', sandbox);

  return {
    SeamlessLoopPlayer: sandbox.__exports.SeamlessLoopPlayer,
    timers,
    events,
    getSeamCalls: () => seamCalls,
    setPerfNowMs: v => { perfNowMs = v; },
    flushTimers(maxMs = 500) {
      const due = timers.filter(t => !t.cleared && t.ms <= maxMs);
      for (const t of due) { t.cleared = true; t.fn(); }
    },
  };
}

function makeAsset(sec = 4, sr = 44100) {
  const len = Math.round(sec * sr);
  const mono = new Float32Array(len);
  for (let i = 0; i < len; i++) mono[i] = Math.sin(2 * Math.PI * 220 * i / sr) * 0.5;
  return { sampleRate: sr, channelCount: 1, monoSamples: mono };
}

test('Taktometer seek hits __xenSeamRegionCache and starts directly on repaired buffer with zero 120ms swap', async () => {
  const env = loadPreviewEngine();
  const player = new env.SeamlessLoopPlayer();
  const asset = makeAsset(4, 44100);
  const mask = { startSec: 0.5, durationSec: 1.5 };

  // First play: starts on full buffer, schedules 120ms seam check, repairs & caches
  await player.playLoop(asset, mask, 0.2);
  assert.equal(player.sourceNode.__seamRegion, undefined);
  assert.equal(env.getSeamCalls(), 0);
  env.flushTimers(200);
  assert.equal(env.getSeamCalls(), 1);
  assert.equal(player.sourceNode.__seamRegion, true);

  // Second play (Taktometer seek to 0.7s inside same mask): starts DIRECTLY on cached repaired buffer!
  const beforeTimers = env.timers.filter(t => !t.cleared && t.ms === 120).length;
  await player.playLoop(asset, mask, 0.7);
  assert.equal(player.sourceNode.__seamRegion, true, 'should start directly on cached repaired region');
  assert.ok(Math.abs(player.sourceNode.started.offset - 0.7) < 0.001, 'seek offset preserved inside region');
  const afterTimers = env.timers.filter(t => !t.cleared && t.ms === 120).length;
  assert.equal(afterTimers, beforeTimers, 'no 120ms mid-playback seam timer scheduled on cache hit');
  env.flushTimers(200);
  assert.equal(env.getSeamCalls(), 1, 'seam detector not rerun on cache hit');
});

test('SeamlessLoopPlayer.stop() during active seam crossfade never jumps __seamOldStopFade gain back to 1.0', async () => {
  const env = loadPreviewEngine();
  const player = new env.SeamlessLoopPlayer();
  const asset = makeAsset(4, 44100);
  const mask = { startSec: 0.5, durationSec: 1.5 };

  await player.playLoop(asset, mask, 0.2);
  env.flushTimers(200); // triggers __seamSwapTo, setting __seamOldNode & __seamOldStopFade.__fadingOut = true
  const fadingOldStop = player.__seamOldStopFade;
  assert.ok(fadingOldStop && fadingOldStop.__fadingOut === true);
  const eventsBeforeStop = fadingOldStop.gain.events.length;

  // User clicks Taktometer during the 325ms window -> stop() runs
  player.ctx.currentTime += 0.05;
  player.stop();
  assert.equal(fadingOldStop.gain.events.length, eventsBeforeStop, 'must not schedule a fresh setValueAtTime(1) gain jump on already-fading node');
});

test('__seamSwapTo never hard-stops an in-flight fading-out __seamOldNode and never crossfades in 30ms blend zone', async () => {
  const env = loadPreviewEngine();
  const player = new env.SeamlessLoopPlayer();
  const asset = makeAsset(4, 44100);
  const mask = { startSec: 0.5, durationSec: 1.0 };

  // Start near the loop end (0.97s) so initial T lands inside the wrap/blend danger zone
  await player.playLoop(asset, mask, 0.97);
  const firstNode = player.sourceNode;
  env.flushTimers(200); // triggers __seamSwapTo(region)
  const regionNode = player.sourceNode;
  assert.equal(regionNode.__seamRegion, true);
  assert.ok(regionNode.started.offset >= 0.035 && regionNode.started.offset <= 1.0 - 0.047,
    `crossfade offset ${regionNode.started.offset} must avoid [0, 0.035) and (dur-0.047, dur]`);

  // Immediately drag mask edge while firstNode is still fading out -> second __seamSwapTo(null, newMask)
  player.updateLoopRangeLive({ startSec: 0.55, durationSec: 0.95 });
  assert.ok(!firstNode.stops.includes('IMMEDIATE'), 'in-flight fading-out __seamOldNode must never be hard-stopped immediately');
});

test('updateLoopRangeLive uses exact audio clock (not visual smoother) and preserves future scheduled start T', async () => {
  const env = loadPreviewEngine();
  const player = new env.SeamlessLoopPlayer();
  const asset = makeAsset(4, 44100);
  await player.playLoop(asset, { startSec: 0.5, durationSec: 1.5 }, 0.3);
  // Advance audio clock while freezing perfNow (simulating 40ms visual smoother deadband lag)
  player.ctx.currentTime = player.playbackStartedAtCtxSec + 0.04;
  player.updateLoopRangeLive({ startSec: 0.4, durationSec: 1.6 });
  // Exact position should be 0.5 + 0.3 + 0.04 = 0.84 (not lagged 0.80 from visual smoother!)
  assert.ok(Math.abs(player.playbackInitialAbsoluteSec - 0.84) < 0.001,
    `expected exact 0.84s, got ${player.playbackInitialAbsoluteSec}`);

  // If updateLoopRangeLive runs BEFORE a future scheduled T (playbackStartedAtCtxSec > ctx.currentTime), anchor must not rewind
  player.playbackStartedAtCtxSec = player.ctx.currentTime + 0.035;
  const futureAnchor = player.playbackStartedAtCtxSec;
  player.updateLoopRangeLive({ startSec: 0.4, durationSec: 1.5 });
  assert.ok(player.playbackStartedAtCtxSec >= futureAnchor, 'playbackStartedAtCtxSec must not rewind behind future scheduled start T');
});

function loadSpectralEngine() {
  const primSrc = fs.readFileSync(path.join(ROOT, 'src/audio/00_dsp_primitives.js'), 'utf8');
  const src = fs.readFileSync(path.join(ROOT, 'src/post-oct/015d-xen-wave-spectral-w01.js'), 'utf8');
  let nowMs = 1000;
  const rafs = [];
  const sandbox = {
    Math, Number, Array, Object, Map, WeakMap, Set, Int32Array, Uint8Array, Uint16Array, Uint32Array, Float32Array, Float64Array,
    performance: { now: () => nowMs },
    requestAnimationFrame: fn => { rafs.push(fn); return rafs.length; },
    setTimeout: fn => { rafs.push(fn); return rafs.length; },
    queueMicrotask: fn => fn(),
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(primSrc, sandbox);
  vm.runInContext(src, sandbox);
  return {
    spec: sandbox.__XenWaveSpectral,
    advanceNow: ms => { nowMs += ms; },
    drainAll(maxSteps = 400) {
      let steps = 0;
      while (rafs.length && steps < maxSteps) {
        const fn = rafs.shift();
        nowMs += 16;
        fn();
        steps++;
      }
      return steps;
    },
    stepOnce() {
      const fn = rafs.shift();
      if (!fn) return false;
      nowMs += 16;
      fn();
      return true;
    },
  };
}

test('Spectral pan reuses exact overlapping columns (stride 1 edge fill) and sub-sample jitter is a 0ms cache hit', () => {
  const { spec, drainAll, stepOnce } = loadSpectralEngine();
  const sr = 44100, frames = sr * 4;
  const left = new Float32Array(frames), right = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    left[i] = Math.sin(2 * Math.PI * 440 * i / sr) * 0.6;
    right[i] = Math.sin(2 * Math.PI * 880 * i / sr) * 0.5;
  }
  const asset = { sampleRate: sr, channelCount: 2, leftSamples: left, rightSamples: right, monoSamples: left, __specStateKey: 'pan-test-1' };
  const chans = [left, right];

  // 1. Compute full overview + initial detail view [0.5s .. 2.5s]
  const ov = spec.levels(asset, chans, { startSec: 0, durationSec: 4 }, 200, 80);
  const v0 = spec.levels(asset, chans, { startSec: 0.5, durationSec: 2.0 }, 200, 120);
  drainAll();
  assert.equal(ov.complete, true);
  assert.equal(v0.complete, true);
  v0.lutFloor = -72;

  // 2. Sub-sample float jitter (< 0.5 sample, like arrow-key selection round-trip): EXACT same entry!
  const vJitter = spec.levels(asset, chans, { startSec: 0.5 + 0.2 / sr, durationSec: 2.0 - 0.1 / sr }, 200, 120);
  assert.strictEqual(vJitter, v0, 'sub-sample viewport float jitter must hit the exact same cached entry');

  // 3. Pan right by 5% (10 columns out of 200): 190 columns reused IMMEDIATELY as exact, stride === 1!
  const vPan = spec.levels(asset, chans, { startSec: 0.6, durationSec: 2.0 }, 200, 120);
  assert.notStrictEqual(vPan, v0);
  assert.ok(vPan.done >= 188 && vPan.done <= 192, `expected ~190 reused exact columns, got ${vPan.done}`);
  assert.equal(vPan.stride, 1, 'small pan edge fill must start directly at stride 1 (no blocky coarse pass)');
  assert.equal(vPan.lutFloor, -72, 'auto-level lutFloor inherited from donor to prevent brightness flicker');
  // Finishes the 10 uncovered edge columns in a single slice
  stepOnce();
  assert.equal(vPan.complete, true, 'tiny pan edge finishes in one slice');

  // 4. Repeated arrow pans must NEVER evict the full-file overview entry
  for (let k = 1; k <= 14; k++) {
    spec.levels(asset, chans, { startSec: 0.6 + k * 0.05, durationSec: 2.0 }, 200, 120);
    stepOnce();
  }
  const ovAfter = spec.progress(asset, { startSec: 0, durationSec: 4 }, 200, 80, 2);
  assert.ok(ovAfter && ovAfter.complete, 'overview spectrogram must survive repeated detail pans');
});

test('Spectral horizontal and vertical zoom copy instant non-empty preview while still refining all columns to exact', () => {
  const { spec, drainAll } = loadSpectralEngine();
  const sr = 44100, frames = sr * 4;
  const mono = new Float32Array(frames);
  for (let i = 0; i < frames; i++) mono[i] = Math.sin(2 * Math.PI * 660 * i / sr) * 0.7;
  const asset = { sampleRate: sr, channelCount: 1, monoSamples: mono, __specStateKey: 'zoom-test-1' };
  const chans = [mono];

  const v0 = spec.levels(asset, chans, { startSec: 0.5, durationSec: 2.0 }, 160, 100);
  drainAll();
  assert.equal(v0.complete, true);

  // Horizontal zoom in (2x): instant preview copied, exact starts at 0, stride <= 8 (not 16)
  const vZoomH = spec.levels(asset, chans, { startSec: 1.0, durationSec: 1.0 }, 160, 100);
  assert.equal(vZoomH.done, 0);
  assert.ok(vZoomH.stride <= 8, 'zoom preview should not drop back to stride 16');
  assert.ok(vZoomH.levels.some(v => v > 0), 'horizontal zoom should immediately show resampled preview levels');
  drainAll();
  assert.equal(vZoomH.complete, true);

  // Vertical frequency zoom: instant vertically-resampled preview copied
  const vZoomV = spec.levels(asset, chans, { startSec: 1.0, durationSec: 1.0 }, 160, 100, { freqView: { lo: 0.2, hi: 0.8 } });
  assert.equal(vZoomV.done, 0);
  assert.ok(vZoomV.levels.some(v => v > 0), 'vertical freq zoom should immediately show resampled preview levels');
  drainAll();
  assert.equal(vZoomV.complete, true);
});

test('Patch 2 refinement: yDe resets Fractalia on null snapshot only when forge-fractalia chunk is already loaded', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/app/forge/04_profiles_and_body_models.js'), 'utf8');
  assert.match(
    src,
    /if\s*\(\s*n\.fractaliaInstrument\s*!=\s*null\s*\|\|\s*\(typeof\s+__xenLazyRuntime\s*!==\s*['"]undefined['"]\s*&&\s*__xenLazyRuntime\.isLoaded\(\s*['"]chunk['"]\s*,\s*['"]forge-fractalia['"]\s*\)\)\s*\)\s*__Fractalia\.loadProject\(\s*n\.fractaliaInstrument\s*\?\?\s*null\s*\);/,
    'yDe must reset Fractalia on null snapshot when loaded while staying lazy on cold boot'
  );
});
