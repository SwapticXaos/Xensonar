'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const SELFTEST_NATIVE_PATH = path.join(ROOT, 'native/desktop/tests/selftest_native.js');
const CHECK_SCRIPT_PATH = path.join(ROOT, 'tools/check_desktop_selftest.cjs');

/**
 * Deterministic virtual-clock simulator of the native desktop audio host
 * (48 kHz, 512-frame JACK callbacks = 10.6667 ms, destructive exchange(0.0f) peaks,
 * 32 ms clock stamps, NativeAnalyserNode snapshot queue, and optional competing 250 ms RackWindow timer).
 */
async function runNativeSelfTestSimulation(scriptSource, opts = {}) {
  const sampleRate = opts.sampleRate ?? 48000;
  const blockFrames = opts.blockFrames ?? 512;
  const blockMs = (blockFrames / sampleRate) * 1000;
  const clockStampIntervalMs = opts.clockStampIntervalMs ?? 32;
  const analyserDelayMs = opts.analyserDelayMs ?? 18;
  const analyserNeverResponds = !!opts.analyserNeverResponds;
  const stalePreWindowAnalyserLevel = opts.stalePreWindowAnalyserLevel ?? 0;

  let nowMs = 0;
  let nextTimerId = 1;
  const timers = new Map();

  const scheduleTimer = (fn, delayMs) => {
    const id = nextTimerId++;
    const at = nowMs + Math.max(0, Number(delayMs) || 0);
    timers.set(id, { id, at, fn, seq: id });
    return id;
  };
  const cancelTimer = (id) => {
    timers.delete(id);
  };

  let framesRendered = 0;
  let contextPeakAcc = 0;
  let outputPeakAcc = 0;
  let clockFramesSent = 0;
  let lastClockStampAt = -1e9;
  let oscRunning = false;
  let oscStartedAtMs = null;
  let oscLevel = 0;
  let workletActive = false;
  let streamOscActive = false;
  let ctxClosed = false;
  let competingWipes = 0;

  const isStalledAt = (tMs) => {
    if (opts.stallAlways) return true;
    if (typeof opts.stallAfterMs === 'number' && tMs >= opts.stallAfterMs) return true;
    return false;
  };

  const currentSignalLevels = (tMs) => {
    if (workletActive) {
      const wl = typeof opts.workletLevel === 'number' ? opts.workletLevel : 0.5;
      return { ctx: wl, out: wl, analyser: wl };
    }
    if (!oscRunning) return { ctx: 0, out: 0, analyser: 0 };
    if (typeof opts.signalLevelFn === 'function') {
      const rel = oscStartedAtMs === null ? 0 : tMs - oscStartedAtMs;
      return opts.signalLevelFn(tMs, rel);
    }
    const baseCtx = typeof opts.contextLevel === 'number' ? opts.contextLevel : oscLevel;
    const baseOut = typeof opts.outputLevel === 'number' ? opts.outputLevel : baseCtx;
    const baseAn = typeof opts.analyserLevel === 'number' ? opts.analyserLevel : baseCtx;
    return { ctx: baseCtx, out: baseOut, analyser: baseAn };
  };

  let ctxInstance = null;

  const advanceAudioBlock = () => {
    if (ctxClosed) return;
    const stalled = isStalledAt(nowMs);
    if (!stalled) {
      framesRendered += blockFrames;
      const lv = currentSignalLevels(nowMs);
      if (lv.ctx > contextPeakAcc) contextPeakAcc = lv.ctx;
      if (lv.out > outputPeakAcc) outputPeakAcc = lv.out;
      if (ctxInstance && nowMs - lastClockStampAt >= clockStampIntervalMs) {
        clockFramesSent = framesRendered;
        ctxInstance._clockFrames = clockFramesSent;
        ctxInstance._clockRunning = true;
        lastClockStampAt = nowMs;
      }
    } else if (opts.keepStalePeaksWhenStalled) {
      const lv = currentSignalLevels(nowMs);
      if (lv.ctx > contextPeakAcc) contextPeakAcc = lv.ctx;
      if (lv.out > outputPeakAcc) outputPeakAcc = lv.out;
    }
    scheduleTimer(advanceAudioBlock, blockMs);
  };

  // Mirrors AudioEngine::describe() -> NativeAudioHost::getStats() + OutputMeter::takePeak()
  // Destructively clears BOTH contextPeakAcc and outputPeakAcc via exchange(0.0f).
  const describeNativeState = () => {
    const peak = contextPeakAcc;
    const outPeak = outputPeakAcc;
    contextPeakAcc = 0;
    outputPeakAcc = 0;
    return {
      outputPeak: outPeak,
      nativeContexts: ctxInstance
        ? [{
          ctx: ctxInstance._cid,
          sampleRate,
          running: !ctxClosed,
          seconds: framesRendered / sampleRate,
          peak,
        }]
        : [],
    };
  };

  // Optional competing destructive reader (models RackWindow::Content::timerCallback() at 4 Hz / 250 ms)
  if (opts.competingReaderPeriodMs > 0) {
    const firstAt = typeof opts.competingReaderPhaseMs === 'number'
      ? opts.competingReaderPhaseMs
      : opts.competingReaderPeriodMs;
    const tickCompetingReader = () => {
      if (ctxClosed) return;
      competingWipes++;
      describeNativeState();
      scheduleTimer(tickCompetingReader, opts.competingReaderPeriodMs);
    };
    scheduleTimer(tickCompetingReader, firstAt);
  }
  if (Array.isArray(opts.competingWipeTimesMs)) {
    for (const wipeAt of opts.competingWipeTimesMs) {
      scheduleTimer(() => {
        if (ctxClosed) return;
        competingWipes++;
        describeNativeState();
      }, wipeAt);
    }
  }

  class FakeAudioParam {
    constructor(def = 0) { this.value = def; }
  }
  class FakeAudioNode {
    constructor(ctx) { this.context = ctx; }
    connect(dest) { return dest; }
    disconnect() {}
  }
  class FakeAudioScheduledSourceNode extends FakeAudioNode {}

  class FakeOscillatorNode extends FakeAudioScheduledSourceNode {
    constructor(ctx) {
      super(ctx);
      this.frequency = new FakeAudioParam(440);
      this._isStreamOsc = false;
    }
    connect(dest) {
      if (dest && dest._isStreamDest) this._isStreamOsc = true;
      return dest;
    }
    start() {
      if (this._isStreamOsc) {
        streamOscActive = true;
      } else {
        oscRunning = true;
        oscStartedAtMs = nowMs;
      }
    }
    stop() {
      if (this._isStreamOsc) streamOscActive = false;
      else oscRunning = false;
    }
  }

  class FakeGainNode extends FakeAudioNode {
    constructor(ctx) {
      super(ctx);
      this.gain = new FakeAudioParam(1);
    }
    connect(dest) {
      oscLevel = this.gain.value;
      return dest;
    }
  }

  class FakeAnalyserNode extends FakeAudioNode {
    constructor(ctx, isStreamAnalyser = false) {
      super(ctx);
      this.fftSize = 2048;
      this._time = new Float32Array(this.fftSize);
      this._snapshot = 0;
      this._reqPending = false;
      this._reqAt = 0;
      this._isStreamAnalyser = isStreamAnalyser;
      if (!isStreamAnalyser && stalePreWindowAnalyserLevel > 0) {
        this._time.fill(stalePreWindowAnalyserLevel);
        this._snapshot = 1;
      } else {
        this._request();
      }
    }
    _request() {
      if (this._isStreamAnalyser) {
        if (streamOscActive) this._time.fill(0.95);
        return;
      }
      if (this._reqPending && nowMs - this._reqAt < 50) return;
      if (this._reqAt > 0 && nowMs - this._reqAt < 33) return;
      this._reqPending = true;
      this._reqAt = nowMs;
      if (analyserNeverResponds) return;
      const delay = typeof analyserDelayMs === 'function' ? analyserDelayMs(nowMs) : analyserDelayMs;
      scheduleTimer(() => {
        if (ctxClosed) return;
        this._reqPending = false;
        const lv = isStalledAt(nowMs) ? 0 : currentSignalLevels(nowMs).analyser;
        this._time.fill(lv);
        this._snapshot++;
      }, delay);
    }
    getFloatTimeDomainData(arr) {
      this._request();
      const len = Math.min(this.fftSize, arr.length);
      for (let i = 0; i < len; i++) arr[i] = this._time[i];
    }
  }

  class FakeBufferSourceNode extends FakeAudioScheduledSourceNode {
    constructor(ctx) {
      super(ctx);
      this.buffer = null;
      this.onended = null;
    }
    start() {
      const durMs = this.buffer ? (this.buffer.length / this.buffer.sampleRate) * 1000 : 100;
      scheduleTimer(() => {
        if (typeof this.onended === 'function') this.onended();
      }, durMs);
    }
  }

  class FakeAudioWorkletNode extends FakeAudioNode {
    constructor(ctx, name, options) {
      super(ctx);
      this.parameters = new Map([['level', new FakeAudioParam(0.25)]]);
      this.port = {
        onmessage: null,
        postMessage: (msg) => {
          if (msg === 'stop') {
            workletActive = false;
            return;
          }
          scheduleTimer(() => {
            if (typeof this.port.onmessage === 'function') {
              this.port.onmessage({
                data: {
                  echo: msg,
                  frame: Math.max(128, framesRendered),
                  sr: sampleRate,
                  buf: new Float32Array([1.5, -2]),
                },
              });
            }
          }, 10);
        },
      };
      workletActive = true;
    }
    disconnect() { workletActive = false; }
  }

  class FakeAudioContext {
    constructor() {
      this._cid = 1;
      this.sampleRate = sampleRate;
      this.state = 'running';
      this._clockFrames = 0;
      this._clockRunning = false;
      this.destination = new FakeAudioNode(this);
      this.audioWorklet = { addModule: async () => {} };
      ctxInstance = this;
      scheduleTimer(advanceAudioBlock, blockMs);
    }
    get currentTime() {
      return framesRendered / sampleRate;
    }
    createOscillator() { return new FakeOscillatorNode(this); }
    createGain() { return new FakeGainNode(this); }
    createAnalyser() { return new FakeAnalyserNode(this, false); }
    createBuffer(ch, len, sr) {
      const data = new Float32Array(len);
      return { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: () => data };
    }
    createBufferSource() { return new FakeBufferSourceNode(this); }
    createMediaStreamDestination() {
      return { _isStreamDest: true, _pcmOutChunks: 4, stream: { getAudioTracks: () => [{}] } };
    }
    createMediaStreamSource() {
      return {
        _pcmInChunks: 4,
        connect: (dest) => {
          if (dest && dest instanceof FakeAnalyserNode) dest._isStreamAnalyser = true;
          return dest;
        },
      };
    }
    async close() { ctxClosed = true; }
  }

  let report = null;
  const stages = [];
  const sandbox = {
    Math, Number, String, Boolean, Array, Object, Promise, Float32Array, Uint8Array, Blob,
    URL: { createObjectURL: () => 'blob:mock-worklet' },
    performance: { now: () => nowMs },
    setTimeout: scheduleTimer,
    clearTimeout: cancelTimer,
    AudioContext: FakeAudioContext,
    AudioNode: FakeAudioNode,
    AudioParam: FakeAudioParam,
    AudioScheduledSourceNode: FakeAudioScheduledSourceNode,
    AudioWorkletNode: FakeAudioWorkletNode,
    __xenDesktopErrors: [],
    __xenSelfTestStageLog: (name) => stages.push({ name, atMs: Math.round(nowMs) }),
    __xenSelfTestReport: (rep) => { report = rep; },
    __XenDesktop: {
      nativeEngineActive: () => true,
      rack: {
        state: async () => describeNativeState(),
      },
    },
  };
  sandbox.window = sandbox;

  const wrapped = `(async () => {\n${scriptSource}\n})()`;
  const runPromise = vm.runInNewContext(wrapped, sandbox, { filename: 'selftest_native.js' });

  let settled = false;
  let runError = null;
  runPromise.then(() => { settled = true; }, (err) => { settled = true; runError = err; });

  const flushMicrotasks = async () => {
    for (let k = 0; k < 20; k++) await Promise.resolve();
  };

  await flushMicrotasks();
  let steps = 0;
  while (!settled && timers.size > 0 && steps < 50000) {
    let next = null;
    for (const t of timers.values()) {
      if (!next || t.at < next.at || (t.at === next.at && t.seq < next.seq)) next = t;
    }
    timers.delete(next.id);
    nowMs = next.at;
    next.fn();
    await flushMicrotasks();
    steps++;
  }

  if (runError) throw runError;
  assert.ok(report, 'self-test script must emit a report via __xenSelfTestReport');
  return { report, stages, competingWipes, elapsedMs: Math.round(nowMs) };
}

test('selftest_native.js parses cleanly inside desktop_selftest_runner wrapper and emits stage logs', () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');
  assert.match(src, /__xenSelfTestStageLog/);
  assert.match(src, /stage\('signal'\)/);
  assert.match(src, /stage\('analyser'\)/);
  assert.match(src, /stage\('report'\)/);
  const wrapped = `startDesktopSelfTest('http://127.0.0.1/', 3000, async () => {\n${src}\n});`;
  assert.doesNotThrow(() => new vm.Script(wrapped, { filename: 'selftest_native.js' }));
});

test('Scenario 1: continuous signal without competing peak readers passes cleanly', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');
  const { report, stages } = await runNativeSelfTestSimulation(src);
  assert.equal(report.pass, true);
  assert.equal(report.checks.signal, true);
  assert.equal(report.checks.worklet, true);
  assert.equal(report.contextPeak, 0.5);
  assert.equal(report.outputPeak, 0.5);
  assert.equal(report.analyserPeak, 0.5);
  assert.equal(report.signalWindow.classification, 'ok');
  assert.equal(report.signalWindow.directPassCount, 10);
  assert.equal(report.signalWindow.competingReadCount, 0);
  assert.equal(report.signalWindow.dropoutCount, 0);
  assert.equal(report.signalWindow.stalledCount, 0);
  assert.equal(report.signalWindow.renderProgressed, true);
  assert.equal(report.signalWindow.continuityOk, true);
  assert.equal(report.signalWindow.analyserFresh, true);
  assert.ok(report.signalWindow.totalDeltaSeconds >= 0.45);
  assert.ok(report.signalWindow.totalDeltaFrames > 15000);
  assert.ok(stages.some(s => s.name === 'signal'));
  assert.ok(stages.some(s => s.name === 'report'));
});

test('Scenario 2: continuous signal with competing destructive peak readers (RackWindow 250 ms timer) passes and classifies competing clears', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');
  // First locate exact sample timestamps of an uncontested run, then align competing wipes 2 ms before sample 2 and sample 7
  // (well inside the 10.67 ms JACK audio block so BOTH contextPeak and outputPeak are wiped to exact 0.0).
  const base = await runNativeSelfTestSimulation(src);
  const signalStageAt = base.stages.find(s => s.name === 'signal').atMs;
  const s2At = signalStageAt + base.report.signalWindow.samples[2].atMs;
  const s7At = signalStageAt + base.report.signalWindow.samples[7].atMs;

  const { report } = await runNativeSelfTestSimulation(src, {
    competingWipeTimesMs: [s2At - 2, s7At - 2],
  });
  assert.equal(report.pass, true);
  assert.equal(report.checks.signal, true);
  assert.equal(report.signalWindow.classification, 'ok-with-competing-reader');
  assert.ok(report.signalWindow.competingReadCount >= 1, 'expected at least 1 recovered competing destructive read');
  assert.ok(report.signalWindow.directPassCount >= 7);
  assert.equal(report.signalWindow.maxConsecutiveCompetingReads, 1);
  assert.equal(report.signalWindow.dropoutCount, 0);
  assert.equal(report.signalWindow.stalledCount, 0);
  assert.equal(report.contextPeak, 0.5);
  assert.equal(report.outputPeak, 0.5);
  assert.equal(report.analyserPeak, 0.5);

  // Also test continuous 250 ms RackWindow polling across a sweep of phase offsets
  for (const phaseMs of [0, 2, 5, 8, 17, 53, 108, 199, 247]) {
    const res = await runNativeSelfTestSimulation(src, {
      competingReaderPeriodMs: 250,
      competingReaderPhaseMs: phaseMs,
    });
    assert.equal(res.report.pass, true, `phase=${phaseMs} ms must pass with continuous signal`);
    assert.equal(res.report.checks.signal, true, `phase=${phaseMs} ms signal check must pass`);
    assert.equal(res.report.checks.worklet, true, `phase=${phaseMs} ms worklet check must pass`);
  }
});

test('Scenario 3: delayed analyser response succeeds once fresh snapshot arrives, while stale/unresponsive analyser fails', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');

  // 3a. Analyser reply delayed by 320 ms (exceeds old single 100 ms wait) -> passes with fresh snapshot
  const delayed = await runNativeSelfTestSimulation(src, { analyserDelayMs: 320 });
  assert.equal(delayed.report.pass, true);
  assert.equal(delayed.report.checks.signal, true);
  assert.equal(delayed.report.signalWindow.analyserFresh, true);
  assert.ok(delayed.report.signalWindow.analyserWaitMs >= 300);
  assert.equal(delayed.report.signalWindow.analyserSnapshotDelta, 1);
  assert.equal(delayed.report.analyserPeak, 0.5);

  // 3b. Stale pre-window analyser buffer (0.5) when analyser never responds -> MUST FAIL (never accept stale buffer)
  const staleTimeout = await runNativeSelfTestSimulation(src, {
    stalePreWindowAnalyserLevel: 0.5,
    analyserNeverResponds: true,
  });
  assert.equal(staleTimeout.report.pass, false);
  assert.equal(staleTimeout.report.checks.signal, false);
  assert.equal(staleTimeout.report.signalWindow.analyserFresh, false);
  assert.equal(staleTimeout.report.analyserPeak, 0);
  assert.equal(staleTimeout.report.signalWindow.classification, 'analyser-stale');

  // 3c. Post-window dropout right after sample 9 (relMs = 2050) with stale pre-window buffer (0.5) -> fresh snapshot returns 0 -> MUST FAIL
  const postWindowDrop = await runNativeSelfTestSimulation(src, {
    stalePreWindowAnalyserLevel: 0.5,
    signalLevelFn: (_tMs, relMs) => (relMs < 2055 ? { ctx: 0.5, out: 0.5, analyser: 0.5 } : { ctx: 0, out: 0, analyser: 0 }),
  });
  assert.equal(postWindowDrop.report.pass, false);
  assert.equal(postWindowDrop.report.checks.signal, false);
  assert.equal(postWindowDrop.report.signalWindow.analyserFresh, true);
  assert.equal(postWindowDrop.report.analyserPeak, 0);
  assert.equal(postWindowDrop.report.signalWindow.classification, 'analyser-low');
});

test('Scenario 4: actually silent audio path fails reliably', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');
  const { report } = await runNativeSelfTestSimulation(src, {
    contextLevel: 0,
    outputLevel: 0,
    analyserLevel: 0,
  });
  assert.equal(report.pass, false);
  assert.equal(report.checks.signal, false);
  assert.equal(report.contextPeak, 0);
  assert.equal(report.outputPeak, 0);
  assert.equal(report.analyserPeak, 0);
  assert.equal(report.signalWindow.renderProgressed, true);
  assert.equal(report.signalWindow.classification, 'silent');
  assert.equal(report.signalWindow.dropoutCount, 10);
});

test('Scenario 5: real intermittent and mid-window signal dropouts fail reliably (early hit never hides later dropout)', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');

  // 5a. Intermittent 160..200 ms dropout mid-window across multiple phase offsets, then signal returns to 0.5!
  // Peak before dropout is 0.5, peak after dropout is 0.5, analyser is 0.5 -> MUST STILL FAIL at every offset!
  for (const dropStart of [1620, 1650, 1680, 1710, 1740]) {
    const intermittent = await runNativeSelfTestSimulation(src, {
      signalLevelFn: (_tMs, relMs) => {
        if (relMs >= dropStart && relMs <= dropStart + 165) return { ctx: 0, out: 0, analyser: 0 };
        return { ctx: 0.5, out: 0.5, analyser: 0.5 };
      },
    });
    assert.equal(intermittent.report.pass, false, `dropStart=${dropStart} ms must fail`);
    assert.equal(intermittent.report.checks.signal, false, `dropStart=${dropStart} ms signal check must fail`);
    assert.equal(intermittent.report.peakFirst, 0.5, 'initial hit was 0.5');
    assert.equal(intermittent.report.analyserPeak, 0.5, 'signal recovered afterwards');
    assert.equal(intermittent.report.contextPeak, 0, 'minimum observed peak must expose dropout');
    assert.equal(intermittent.report.signalWindow.classification, 'dropout');
    assert.ok(intermittent.report.signalWindow.dropoutCount >= 1);
  }

  // 5b. Signal drops permanently halfway through the window
  const permanentDrop = await runNativeSelfTestSimulation(src, {
    signalLevelFn: (_tMs, relMs) => (relMs < 1800 ? { ctx: 0.5, out: 0.5, analyser: 0.5 } : { ctx: 0, out: 0, analyser: 0 }),
  });
  assert.equal(permanentDrop.report.pass, false);
  assert.equal(permanentDrop.report.checks.signal, false);
  assert.equal(permanentDrop.report.peakFirst, 0.5);
  assert.equal(permanentDrop.report.contextPeak, 0);
  assert.equal(permanentDrop.report.outputPeak, 0);
  assert.equal(permanentDrop.report.signalWindow.classification, 'dropout');
  assert.ok(permanentDrop.report.signalWindow.dropoutCount >= 3);
});

test('Scenario 6: stalled audio render path fails reliably (both with zero peaks and with frozen stale peaks)', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');

  // 6a. Audio thread freezes mid-window (after clock check completes at ~1550 ms)
  const stalledMid = await runNativeSelfTestSimulation(src, {
    stallAfterMs: 1750,
  });
  assert.equal(stalledMid.report.pass, false);
  assert.equal(stalledMid.report.checks.signal, false);
  assert.equal(stalledMid.report.signalWindow.renderProgressed, false);
  assert.equal(stalledMid.report.signalWindow.classification, 'stalled');
  assert.ok(stalledMid.report.signalWindow.stalledCount >= 1);

  // 6b. Audio thread freezes mid-window even if stale peaks stayed at 0.5 -> still fails as stalled!
  const stalledWithStalePeak = await runNativeSelfTestSimulation(src, {
    stallAfterMs: 1750,
    keepStalePeaksWhenStalled: true,
  });
  assert.equal(stalledWithStalePeak.report.pass, false);
  assert.equal(stalledWithStalePeak.report.checks.signal, false);
  assert.equal(stalledWithStalePeak.report.signalWindow.renderProgressed, false);
  assert.equal(stalledWithStalePeak.report.signalWindow.classification, 'stalled');
});

test('Amplitude thresholds remain strictly unchanged (contextPeak > 0.4, outputPeak > 0.005, analyserPeak > 0.3)', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');

  const lowCtx = await runNativeSelfTestSimulation(src, { contextLevel: 0.38, outputLevel: 0.38, analyserLevel: 0.38 });
  assert.equal(lowCtx.report.checks.signal, false);
  assert.equal(lowCtx.report.signalWindow.classification, 'low-level');

  const lowOut = await runNativeSelfTestSimulation(src, { contextLevel: 0.5, outputLevel: 0.004, analyserLevel: 0.5 });
  assert.equal(lowOut.report.checks.signal, false);
  assert.equal(lowOut.report.signalWindow.classification, 'low-level');

  const lowAn = await runNativeSelfTestSimulation(src, { contextLevel: 0.5, outputLevel: 0.5, analyserLevel: 0.29 });
  assert.equal(lowAn.report.checks.signal, false);
  assert.equal(lowAn.report.signalWindow.classification, 'analyser-low');
});

test('check_desktop_selftest.cjs reports peakFirst, contextPeak, outputPeak, analyserPeak, workletPeak, and signalWindow diagnostics', async () => {
  const src = fs.readFileSync(SELFTEST_NATIVE_PATH, 'utf8');
  const { report } = await runNativeSelfTestSimulation(src, {
    signalLevelFn: (_tMs, relMs) => (relMs < 1800 ? { ctx: 0.5, out: 0.5, analyser: 0.5 } : { ctx: 0, out: 0, analyser: 0 }),
  });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-selftest-native-diag-'));
  try {
    const reportPath = path.join(tmpDir, 'report.txt');
    const logPath = path.join(tmpDir, 'shell.log');
    fs.writeFileSync(reportPath, `XEN-SELFTEST ${JSON.stringify(report)}\n`);
    fs.writeFileSync(logPath, '100 ms  start 0.2.14 on Linux\n200 ms  self-test stage: signal\n');
    let stderr = '';
    try {
      execFileSync(process.execPath, [CHECK_SCRIPT_PATH, 'linux/native', reportPath, '0', logPath], { encoding: 'utf8', stdio: 'pipe' });
      assert.fail('expected check_desktop_selftest.cjs to exit non-zero on failed signal check');
    } catch (err) {
      stderr = String(err.stderr || '');
    }
    assert.match(stderr, /"peakFirst":0\.5/);
    assert.match(stderr, /"contextPeak":0/);
    assert.match(stderr, /"outputPeak":0/);
    assert.match(stderr, /"analyserPeak":0/);
    assert.match(stderr, /"workletPeak":0\.5/);
    assert.match(stderr, /"classification":"dropout"/);
    assert.match(stderr, /"totalDeltaSeconds":/);
    assert.match(stderr, /"totalDeltaFrames":/);
    assert.match(stderr, /"analyserWaitMs":/);
    assert.match(stderr, /"timeline":\[/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('C++ telemetry isolation: RackWindow pauses 4 Hz polling while hidden and status/info callers use non-destructive describe(false)', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const xgEngineH = read('native/graph/xg_engine.h');
  const nativeHostH = read('native/desktop/Source/NativeAudioHost.h');
  const nativeHostCpp = read('native/desktop/Source/NativeAudioHost.cpp');
  const audioEngineH = read('native/desktop/Source/AudioEngine.h');
  const audioEngineCpp = read('native/desktop/Source/AudioEngine.cpp');
  const shellCpp = read('native/desktop/Source/ShellComponent.cpp');
  const rackH = read('native/desktop/Source/RackWindow.h');
  const rackCpp = read('native/desktop/Source/RackWindow.cpp');

  // Non-destructive telemetry peekers
  assert.match(xgEngineH, /double peekMaxLateMs\(\) const/);
  assert.match(xgEngineH, /double peekMaxBridgeMs\(\) const/);
  assert.match(nativeHostH, /getStats\s*\(bool consumePeaks = true\) const/);
  assert.match(nativeHostCpp, /consumePeaks \? c->peak\.exchange \(0\.0f\) : c->peak\.load \(std::memory_order_relaxed\)/);
  assert.match(nativeHostCpp, /consumePeaks \? c->engine\.takeMaxLateMs\(\) : c->engine\.peekMaxLateMs\(\)/);
  assert.match(nativeHostCpp, /consumePeaks \? c->engine\.takeMaxBridgeMs\(\) : c->engine\.peekMaxBridgeMs\(\)/);

  // AudioEngine::describe(bool consumePeaks = true)
  assert.match(audioEngineH, /float peekPeak\(\) const/);
  assert.match(audioEngineH, /describe\s*\(bool consumePeaks = true\) const/);
  assert.match(audioEngineCpp, /nativeAudio->getStats \(consumePeaks\)/);
  assert.match(audioEngineCpp, /consumePeaks \? meter->takePeak\(\) : meter->peekPeak\(\)/);

  // ShellComponent: status/info broadcasts are non-destructive, explicit xenRackState remains destructive
  assert.match(shellCpp, /emitEventIfBrowserIsVisible \("xenRack", engine\.describe \(false\)\)/);
  assert.match(shellCpp, /setProperty \("engine", engine\.describe \(false\)\)/);
  assert.match(shellCpp, /withNativeFunction \("xenRackState"[\s\S]*?done \(engine\.describe\(\)\)/);

  // RackWindow: no unconditional timer in Content constructor; visibility-gated + non-destructive describe(false)
  assert.match(rackH, /void visibilityChanged\(\) override;/);
  const contentCtor = rackCpp.match(/Content \(RackWindow& w, AudioEngine& e\)[\s\S]*?setSize \(560, 520\);\s*\}/);
  assert.ok(contentCtor, 'RackWindow::Content constructor must exist');
  assert.doesNotMatch(contentCtor[0], /startTimerHz/, 'RackWindow::Content constructor must not start timer while hidden');
  assert.match(rackCpp, /void RackWindow::visibilityChanged\(\)[\s\S]*?setStatusPolling \(isVisible\(\)\)/);
  assert.match(rackCpp, /void timerCallback\(\) override[\s\S]*?if \(! window\.isVisible\(\)\)/);
  assert.match(rackCpp, /engine\.describe \(false\)/);
  assert.doesNotMatch(rackCpp, /engine\.describe\s*\(\s*\)/, 'RackWindow must never call destructive engine.describe()');
});

module.exports = { runNativeSelfTestSimulation };

