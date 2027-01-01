'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function load(file, start, end, expression, globals) {
  const source = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const first = source.indexOf(start);
  const last = source.indexOf(end, first + start.length);
  assert.ok(first >= 0 && last > first, 'Locate production preview code');
  return vm.runInNewContext(source.slice(first, last) + '\n' + expression, globals);
}

function audioContext() {
  const param = {
    setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
    cancelScheduledValues() {}, setTargetAtTime() {},
  };
  const context = {
    currentTime: 0, destination: {}, closed: 0, started: 0, disconnected: 0,
    close() { this.closed++; return Promise.resolve(); },
    createBuffer() { return { duration: 1, copyToChannel() {} }; },
    createBufferSource() { return { connect() {}, disconnect() {}, stop() {},
      start() { context.started++; }, playbackRate: param }; },
    createBiquadFilter() { return { connect() {}, frequency: param }; },
    createGain() { return { connect() {}, disconnect() { context.disconnected++; }, gain: { ...param } }; },
    createOscillator() { return { ...this.createBufferSource(), frequency: {} }; },
  };
  return context;
}

test('Melodic Sample releases contexts after repeated failed and successful previews', async () => {
  const contexts = [], timers = [];
  let sample;
  const [byPitch, byTempo] = load('rooms/03b_canonical_preview_audition_and_export.js',
    'async function i7e(', '\nasync function c7e(', '[i7e, l7e]', {
      window: {
        AudioContext: function () { const ctx = audioContext(); contexts.push(ctx); return ctx; },
        setTimeout: fn => timers.push(fn),
      },
      pg: async () => { if (sample instanceof Error) throw sample; return sample; },
      vg: () => ({ targetDurationSec: .3, playbackRate: 1, shouldLoop: false }),
      console: { warn() {} },
    });
  const request = { sampleId: 'fixture', melodicSampleEntries: [], playbackDurationSec: .2, setStatus() {} };
  for (const preview of [byPitch, byTempo]) {
    for (let cycle = 0; cycle < 12; cycle++) {
      for (sample of [null, new Error('decode failed')]) {
        await preview(request);
        assert.equal(contexts.at(-1).closed, 1);
        assert.equal(contexts.at(-1).started, 0);
      }
      sample = { buffer: { duration: 1 }, baseHz: 220 };
      await preview(request);
      assert.equal(contexts.at(-1).started, preview === byPitch ? 1 : 3);
      assert.equal(contexts.at(-1).closed, 0);
      assert.equal(timers.length, 1);
      timers.shift()();
      assert.equal(contexts.at(-1).closed, 1);
    }
  }
});

function deferred() {
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

function quickrack() {
  const attempts = [];
  const transport = load('mix/03_quick_menu__after_eq-core__after_eq-ui.js',
    'function __xenRackCreatePreviewTransport()', '/* XLRBE1 AUDIO PREVIEW END */',
    '__xenRackCreatePreviewTransport()', {
      window: { AudioContext: function () {
        const ctx = audioContext(), resume = deferred();
        ctx.resume = () => resume.promise;
        attempts.push({ ctx, ...resume });
        return ctx;
      } },
      setTimeout: fn => fn(),
    });
  const draft = { pcm: { left: [0], right: [0], rate: 48000 } };
  return { transport, attempts, start: () => transport.start(draft, { bpm: 120, beatsPerBar: 4 }) };
}

test('Quickrack Stop and Dispose release a context before resume settles', async () => {
  for (const action of ['stop', 'dispose']) {
    const { transport, attempts, start } = quickrack();
    const once = start();
    const [old] = attempts;
    await transport[action]();
    assert.equal(old.ctx.closed, 1);
    assert.equal(transport.running(), false);
    old.reject(new Error('interrupted by close'));
    await once;
    assert.equal(old.ctx.started, 0);
    assert.equal(old.ctx.closed, 1);
  }
});

test('Quickrack latest Start wins regardless of promise completion order', async () => {
  for (const stopFirst of [false, true]) {
    const { transport, attempts, start } = quickrack();
    const oldStart = start();
    if (stopFirst) await transport.stop();
    const newStart = start();
    await new Promise(resolve => setImmediate(resolve));
    const [old, latest] = attempts;
    assert.ok(latest, 'new Start can proceed while old resume is pending');
    latest.resolve();
    await newStart;
    old.resolve();
    await oldStart;
    assert.equal(old.ctx.closed, 1);
    assert.equal(old.ctx.started, 0);
    assert.equal(latest.ctx.started, 1);
    assert.equal(transport.running(), true);
    await transport.stop();
    assert.equal(latest.ctx.closed, 1);
  }
});

test('Quickrack reports current resume and buffer errors and releases partial state', async () => {
  const { transport, attempts, start } = quickrack();
  for (const stage of ['resume', 'buffer']) {
    const opening = start();
    const attempt = attempts.at(-1);
    const error = new Error(stage);
    if (stage === 'resume') attempt.reject(error);
    else {
      attempt.ctx.createBuffer = () => { throw error; };
      attempt.resolve();
    }
    await assert.rejects(opening, error);
    assert.equal(attempt.ctx.closed, 1);
    assert.equal(transport.running(), false);
    assert.equal(transport.clock(), null);
  }
  const opening = start();
  attempts.at(-1).resolve();
  await opening;
  assert.equal(transport.running(), true);
  await transport.dispose();
  assert.equal(attempts.at(-1).ctx.closed, 1);
});

function metronome() {
  const starts = [], timers = new Map();
  let nextTimer = 0;
  const psySrc = require('./helpers/load_section.cjs').readPsyLabRoom();
  const mStart = psySrc.indexOf('class Metronome{');
  const mEnd = psySrc.indexOf('\nconst CSS=', mStart);
  const math = require('../tools/ts_module.cjs').compileOne(path.join(__dirname, '../src/ts/psylab/psylabPatchAndParamMath.ts'));
  const metro = vm.runInNewContext(`${math}\nconst PM=__XenTs_psylabPatchAndParamMath;\n${psySrc.slice(mStart, mEnd)}\nnew Metronome()`, {
    __xenMultitrackBridge: { current: { ensureAudioReady() {
      const start = deferred(); starts.push(start); return start.promise;
    } } },
    setTimeout(fn, delay) { const id = ++nextTimer; timers.set(id, { fn, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
  });
  return { metro, starts, timers };
}

test('PsyLab Stop cancels initialization and permits immediate restart', async () => {
  for (const rejectOld of [false, true]) {
    const { metro, starts } = metronome();
    const oldStart = metro.start();
    metro.stop();
    const laterStart = metro.start();
    assert.equal(starts.length, 2);
    const oldCtx = audioContext(), newCtx = audioContext();
    if (rejectOld) starts[0].reject(new Error('superseded bridge failure'));
    else starts[0].resolve(oldCtx);
    await oldStart;
    assert.equal(metro.starting, true);
    assert.equal(oldCtx.started, 0);
    starts[1].resolve(newCtx);
    await laterStart;
    assert.equal(metro.running, true);
    assert.equal(metro.ctx, newCtx);
    assert.equal(newCtx.started, 1);
    metro.stop();
    assert.equal(metro.ctx, null);
    assert.equal(newCtx.closed, 0, 'Live Room owns the shared context');
  }
});

test('PsyLab beat callbacks from a previous run cannot flash after restart', async () => {
  const { metro, starts, timers } = metronome();
  const ctx = audioContext();
  let flashes = 0;
  metro.onBeat = () => flashes++;
  for (let cycle = 0; cycle < 12; cycle++) {
    const opening = metro.start();
    starts.at(-1).resolve(ctx);
    await opening;
    const previous = [...timers.values()].find(timer => timer.delay === 80);
    assert.ok(previous);
    if (cycle > 0) {
      previous.fn();
      assert.equal(flashes, 0, 'A stopped run queued this callback');
    }
    metro.stop();
  }
  const opening = metro.start();
  starts.at(-1).resolve(ctx);
  await opening;
  const beats = [...timers.values()].filter(timer => timer.delay === 80);
  beats.forEach(timer => timer.fn());
  assert.equal(flashes, 1, 'Only the current run can flash');
  metro.stop();
  for (const timer of timers.values()) if (timer.delay === 120) timer.fn();
  assert.equal(ctx.disconnected, 13);
  assert.equal(ctx.closed, 0);
});
