'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

function loadMaskSnap() {
  const { __XenMaskSnap } = require(path.join(root, 'src/audio/00_mask_snap.js'));
  return __XenMaskSnap;
}

test('__XenMaskSnap: Bar / Beat / Count / Off normalization and shared storage sync', () => {
  const snap = loadMaskSnap();
  assert.equal(snap.normalizeSnapMode('bar'), 'bar');
  assert.equal(snap.normalizeSnapMode('beat'), 'beat');
  assert.equal(snap.normalizeSnapMode('count'), 'count');
  assert.equal(snap.normalizeSnapMode('counts'), 'count');
  assert.equal(snap.normalizeSnapMode('segment'), 'count', 'legacy segment preference normalizes to count');
  assert.equal(snap.normalizeSnapMode('off'), 'off');
  assert.equal(snap.normalizeSnapMode('unknown'), 'bar');

  const storeMap = new Map();
  const storage = {
    getItem: k => (storeMap.has(k) ? storeMap.get(k) : null),
    setItem: (k, v) => storeMap.set(k, String(v))
  };
  const seen = [];
  const unsub = snap.subscribeSnapMode(m => seen.push(m));
  assert.equal(snap.setSnapMode('segment', storage), 'count');
  assert.equal(storeMap.get(snap.SNAP_KEY), 'count');
  assert.equal(snap.getSnapMode(storage), 'count');
  assert.deepEqual(seen, ['count']);

  // Direct external localStorage write is reflected immediately (live storage read)
  storeMap.set(snap.SNAP_KEY, 'beat');
  assert.equal(snap.getSnapMode(storage), 'beat');
  unsub();
});

test('__XenMaskSnap: musicalUnits, Bar / Beat / Count / Off snapping, GRAB-EDGE-01, FILE-EDGE-01, gridLines', () => {
  const snap = loadMaskSnap();
  const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

  // 120 BPM, 16 counts per bar: beat = 0.5 s, bar = 2.0 s, count = 0.125 s
  const u = snap.musicalUnits({ bpm: 120, countsPerBar: 16 });
  assert.ok(near(u.beatSec, 0.5));
  assert.ok(near(u.barSec, 2.0));
  assert.ok(near(u.countSec, 0.125));

  const drag = { mode: 'resize-end', anchorTime: 10, startSec: 2, durationSec: 8, originalMask: { startSec: 2, durationSec: 8 } };
  const raw = snap.rangeFromDrag(8.3, drag, 30.7, 0.05);

  const sBar = snap.snapRangeMusical(raw, drag, { mode: 'bar', bpm: 120, countsPerBar: 16, gridOriginSec: 0, total: 30.7 });
  assert.ok(near(sBar.startSec, 2) && near(sBar.durationSec, 6), 'bar snap = 6.0 s: ' + JSON.stringify(sBar));

  const sBeat = snap.snapRangeMusical(raw, drag, { mode: 'beat', bpm: 120, countsPerBar: 16, gridOriginSec: 0, total: 30.7 });
  assert.ok(near(sBeat.startSec, 2) && near(sBeat.durationSec, 6.5), 'beat snap = 6.5 s: ' + JSON.stringify(sBeat));

  const sCount = snap.snapRangeMusical(raw, drag, { mode: 'count', bpm: 120, countsPerBar: 16, gridOriginSec: 0, total: 30.7 });
  assert.ok(near(sCount.startSec, 2) && near(sCount.durationSec, 6.25), 'count snap = 6.25 s: ' + JSON.stringify(sCount));

  const sLegacy = snap.snapRangeMusical(raw, drag, { mode: 'segment', bpm: 120, countsPerBar: 16, gridOriginSec: 0, total: 30.7 });
  assert.deepEqual(sLegacy, sCount, 'legacy segment alias matches count snap');

  const sOff = snap.snapRangeMusical(raw, drag, { mode: 'off', bpm: 120, countsPerBar: 16, gridOriginSec: 0, total: 30.7 });
  assert.ok(near(sOff.durationSec, 6.3), 'off snap = free 6.3 s');

  // FILE-EDGE-01: total end (30.7 s, not on bar line) is still reachable
  const rawEnd = snap.rangeFromDrag(40, drag, 30.7, 0.05);
  const sEnd = snap.snapRangeMusical(rawEnd, drag, { mode: 'bar', bpm: 120, countsPerBar: 4, gridOriginSec: 0, total: 30.7 });
  assert.ok(near(sEnd.startSec + sEnd.durationSec, 30.7), 'file end reachable under bar snap: ' + JSON.stringify(sEnd));

  // GRAB-EDGE-01: nearest edge wins even on narrow masks
  assert.equal(snap.hitTest(1.01, { startSec: 1.0, durationSec: 0.12 }, 0.01), 'resize-start');
  assert.equal(snap.hitTest(1.11, { startSec: 1.0, durationSec: 0.12 }, 0.01), 'resize-end');
  assert.equal(snap.hitTest(4.0, { startSec: 2.0, durationSec: 4.0 }, 0.01), 'move');
  assert.equal(snap.hitTest(0.5, { startSec: 2.0, durationSec: 4.0 }, 0.01), 'new');

  // gridLines aligns to gridOriginSec
  const gl = snap.gridLines(0, 4.1, { bpm: 120, countsPerBar: 4, gridOriginSec: 0.1 });
  assert.deepEqual(gl.bars.map(p => Number(p.t.toFixed(2))), [0.1, 2.1, 4.1]);
  assert.equal(gl.beats.length, 9);
});

function loadPcmMasterRecorder() {
  const code = read('src/audio/03_pcm_master_recorder.js');
  const worklets = [];
  const ctx = {
    ArrayBuffer,
    Float32Array,
    Int32Array,
    Uint8Array,
    DataView,
    Blob: class MockBlob { constructor(parts) { this.parts = parts; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} },
    console,
    Math,
    Promise,
    WeakMap,
    setTimeout,
    clearTimeout,
    AudioWorkletNode: class MockWorkletNode {
      constructor() {
        this.port = {
          onmessage: null,
          close() {},
          postMessage: msg => {
            if (msg?.kind === 'stop') {
              setTimeout(() => this.port.onmessage?.({
                data: { kind: 'done', firstFrame: 0, lastFrame: 0, frameGaps: 0, missingFrames: 0, overlapFrames: 0, timelineEvents: [], timelineOverflow: false }
              }), 5);
            }
          }
        };
        worklets.push(this);
      }
      connect() {}
      disconnect() {}
    }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { createRecorder: ctx.__xenCreateMasterPCMRecorder, worklets };
}

function makeMockAudioContext() {
  return {
    sampleRate: 48000,
    currentTime: 0,
    destination: {},
    audioWorklet: { addModule: async () => {} },
    createGain: () => ({ gain: { value: 1 }, connect() {}, disconnect() {} }),
    createMediaStreamSource: () => ({ connect() {}, disconnect() {} }),
    createBuffer: (ch, len, sr) => {
      const data = Array.from({ length: ch }, () => new Float32Array(len));
      return { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: i => data[i] };
    }
  };
}

function makeInterleavedChunk(startFrame, frames) {
  const buf = new ArrayBuffer(8192 * 8);
  const f32 = new Float32Array(buf);
  for (let i = 0; i < frames; i++) {
    f32[i * 2] = (startFrame + i) * 0.001;
    f32[i * 2 + 1] = -(startFrame + i) * 0.001;
  }
  return { kind: 'chunk', frames, firstFrame: 0, lastFrame: startFrame + frames, frameGaps: 0, firstGapFrame: null, gaps: [], missingFrames: 0, overlapFrames: 0, data: buf };
}

test('Master PCM Recorder: spontaneous RAM → Disk auto-spillover preserves bit-exact PCM and frees RAM', async () => {
  const { createRecorder, worklets } = loadPcmMasterRecorder();
  const ac = makeMockAudioContext();
  const sinkFramesL = [];
  const sinkFramesR = [];
  let finishedCalled = 0;
  let discarded = false;
  let startNotified = 0;
  let completeNotified = 0;

  const mockSink = {
    meta: { id: 'spilled-1', sampleRate: 48000, frames: 0, status: 'recording' },
    getQueuedBytes: () => 0,
    waitForQueueBelow: async () => { await new Promise(r => setTimeout(r, 2)); },
    append(pcmArrayBuffer, frames) {
      const f32 = new Float32Array(pcmArrayBuffer);
      assert.equal(f32.length, frames * 2);
      for (let i = 0; i < frames; i++) {
        sinkFramesL.push(f32[i * 2]);
        sinkFramesR.push(f32[i * 2 + 1]);
      }
      this.meta.frames += frames;
    },
    async finish() {
      finishedCalled++;
      this.meta.status = 'complete';
      return { ...this.meta };
    },
    async discard() { discarded = true; }
  };

  const rec = await createRecorder(ac, {}, { connect() {}, disconnect() {} }, undefined, null, {
    thresholdFrames: 256,
    createSink: async () => {
      await new Promise(r => setTimeout(r, 5));
      return mockSink;
    },
    onSpilloverStart: () => { startNotified++; },
    onSpilloverComplete: () => { completeNotified++; }
  });
  const worklet = worklets[worklets.length - 1];
  rec.start();

  // Push 5 chunks of 128 frames (640 frames total). Threshold (256) triggers on chunk 2 while chunks 3-5 arrive concurrently!
  for (let c = 0; c < 5; c++) {
    worklet.port.onmessage({ data: makeInterleavedChunk(c * 128, 128) });
    if (c === 2) await new Promise(r => setTimeout(r, 3)); // chunks arriving mid-spillover
  }

  await new Promise((resolve, reject) => {
    rec.onstop = resolve;
    rec.onerror = ev => reject(ev?.error || Error('recorder error'));
    rec.stop();
  });

  assert.equal(discarded, false);
  assert.equal(finishedCalled, 1, 'disk sink finish() called once');
  assert.equal(startNotified, 1, 'onSpilloverStart called once');
  assert.equal(completeNotified, 1, 'onSpilloverComplete called once');
  assert.equal(rec.__xenSpilledToDisk, true);
  assert.equal(rec.__xenLongSessionSink, mockSink);
  assert.equal(rec.chunks.length, 0, 'RAM chunks buffer emptied after spillover');
  assert.equal(sinkFramesL.length, 640, 'all 640 frames preserved across spillover boundary');
  for (let i = 0; i < 640; i++) {
    assert.ok(Math.abs(sinkFramesL[i] - i * 0.001) < 1e-6, `left frame ${i} exact`);
    assert.ok(Math.abs(sinkFramesR[i] - (-i * 0.001)) < 1e-6, `right frame ${i} exact`);
  }
});

test('Master PCM Recorder: short take below 15-min threshold stays purely in RAM without creating disk sink', async () => {
  const { createRecorder, worklets } = loadPcmMasterRecorder();
  const ac = makeMockAudioContext();
  let sinkCreated = false;
  const rec = await createRecorder(ac, {}, { connect() {}, disconnect() {} }, undefined, null, {
    thresholdFrames: 1000,
    createSink: async () => { sinkCreated = true; return {}; }
  });
  const worklet = worklets[worklets.length - 1];
  rec.start();
  worklet.port.onmessage({ data: makeInterleavedChunk(0, 256) });

  await new Promise((resolve, reject) => {
    rec.onstop = resolve;
    rec.onerror = ev => reject(ev?.error || Error('recorder error'));
    rec.stop();
  });

  assert.equal(sinkCreated, false, 'short take never touches disk');
  assert.equal(rec.__xenSpilledToDisk, false);
  const buf = await rec.toAudioBuffer(ac);
  assert.equal(buf.length, 256);
  assert.ok(Math.abs(buf.getChannelData(0)[100] - 0.1) < 1e-6);
});

test('Master PCM Recorder: abort during active spillover discards cleanly', async () => {
  const { createRecorder, worklets } = loadPcmMasterRecorder();
  const ac = makeMockAudioContext();
  let sinkDiscarded = false;
  let resolveDiscarded;
  const discardedP = new Promise(r => { resolveDiscarded = r; });

  const rec = await createRecorder(ac, {}, { connect() {}, disconnect() {} }, undefined, null, {
    thresholdFrames: 128,
    createSink: async () => {
      await new Promise(r => setTimeout(r, 10));
      return {
        meta: { id: 'aborted-1', frames: 0 },
        getQueuedBytes: () => 0,
        waitForQueueBelow: async () => {},
        append() {},
        finish: async () => ({}),
        discard: async () => { sinkDiscarded = true; resolveDiscarded(); }
      };
    }
  });
  const worklet = worklets[worklets.length - 1];
  rec.start();
  worklet.port.onmessage({ data: makeInterleavedChunk(0, 128) });
  rec.abort();
  await discardedP;
  assert.equal(sinkDiscarded, true, 'disk sink discarded when recording aborted mid-spillover');
  assert.equal(rec.chunks.length, 0);
});

test('Live Room Master Recording UI & Wave Editor unification contracts', () => {
  const mon = read('src/runtime/instrument/09_monitoring_and_manual_patterns.js') + '\n' + read('src/runtime/instrument/09c_manual_patterns_and_presets.js');
  const lab = require('./helpers/load_section.cjs').readLabRoom();

  assert.doesNotMatch(mon, /Take · 15 min/, 'upfront 15 min mode button removed');
  assert.doesNotMatch(mon, /Long Session · 2 h/, 'upfront 2 h mode button removed');
  assert.match(mon, /function __XenMasterTakeTimeline\(/, 'unified Wave-Editor-grade Master Take timeline present');
  assert.match(mon, /globalThis\.__XenMaskSnap/, 'Master Take timeline uses shared __XenMaskSnap');
  assert.match(mon, /data-xen-master-snap/, 'Master Take timeline exposes Snap selector');
  assert.match(mon, /value:\s*["']count["']\s*,\s*children:\s*["']Count["']/, 'Master Take timeline uses Count (not Segment)');
  assert.match(mon, /data-xen-saved-crops/, 'checkbox multi-crop list present');
  assert.match(mon, /data-xen-send-material-track/, 'Send to Material Track button present');

  assert.match(lab, /h\('option',\{value:'count'\},'Count'\)/, 'Wave Editor Snap uses Count');
  assert.doesNotMatch(lab, /field\('Number of Segments'/, 'Wave Editor renamed Number of Segments to Counts per Bar');
  assert.match(lab, /field\('Counts per Bar'/, 'Wave Editor displays Counts per Bar');
  assert.match(mon, /data-xen-long-stream-player/, 'full-length long stream player rendered for disk-backed takes');
  assert.match(mon, /xen-mrec-workspace/, 'Master Recording panel uses unified 3-band workspace layout');
});

function loadLongStreamPlayerFactory() {
  const code = read('src/audio/03_recorder.js');
  const startIdx = code.indexOf('function createLongPcmStreamPlayer(');
  const endIdx = code.indexOf('function Dve(');
  assert.ok(startIdx > 0 && endIdx > startIdx, 'createLongPcmStreamPlayer found in 03_recorder.js');
  const slice = code.slice(startIdx, endIdx);
  const ctx = {
    Math,
    Number,
    Set,
    Float32Array,
    Promise,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    requestAnimationFrame: fn => setTimeout(() => fn(Date.now()), 8),
    cancelAnimationFrame: id => clearTimeout(id)
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(slice, ctx);
  assert.equal(typeof ctx.__xenCreateLongPcmStreamPlayer, 'function');
  return ctx.__xenCreateLongPcmStreamPlayer;
}

test('createLongPcmStreamPlayer: streams continuously past 20s and 15+ min with bounded lookahead, instant seek, and arbitrary-length gapless loop', async () => {
  const createPlayer = loadLongStreamPlayerFactory();
  const sampleRate = 1000; // fast deterministic clock (1000 Hz = 1000 frames/sec)
  const totalSec = 25 * 60; // 25-minute virtual archive (> 15 min spillover)
  const meta = { id: 'long-25m', sampleRate, frames: totalSec * sampleRate };

  const scheduled = [];
  const reads = [];
  let maxSimultaneousActive = 0;
  let activeCount = 0;

  const mockGainParam = () => ({
    value: 1,
    events: [],
    cancelScheduledValues(t) { this.events.push(['cancel', t]); },
    setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); },
    linearRampToValueAtTime(v, t) { this.value = v; this.events.push(['ramp', v, t]); },
    setTargetAtTime(v, t) { this.value = v; this.events.push(['target', v, t]); }
  });

  const ac = {
    state: 'running',
    sampleRate,
    currentTime: 0,
    destination: { kind: 'destination' },
    async resume() { this.state = 'running'; },
    createGain() {
      const g = { gain: mockGainParam(), connectedTo: null, disconnected: false, connect(dest) { this.connectedTo = dest; }, disconnect() { this.disconnected = true; } };
      return g;
    },
    createBuffer(ch, len, sr) {
      const data = Array.from({ length: ch }, () => new Float32Array(len));
      return { numberOfChannels: ch, length: len, sampleRate: sr, getChannelData: i => data[i] };
    },
    createBufferSource() {
      const src = {
        buffer: null,
        onended: null,
        startedAt: null,
        stoppedAt: null,
        connectedTo: null,
        connect(dest) { this.connectedTo = dest; },
        disconnect() {},
        start(when) {
          this.startedAt = when;
          activeCount++;
          if (activeCount > maxSimultaneousActive) maxSimultaneousActive = activeCount;
          scheduled.push(this);
        },
        stop(when) {
          this.stoppedAt = when;
        },
        finish() {
          activeCount--;
          if (typeof this.onended === 'function') this.onended();
        }
      };
      return src;
    }
  };

  let lastState = null;
  let lastPlayheadMs = 0;
  let lastError = null;
  const player = createPlayer({
    getAudioContext: async () => ac,
    readFrames: async (_meta, first, last) => {
      reads.push([first, last]);
      const frames = last - first;
      const out = new Float32Array(frames * 2);
      for (let i = 0; i < frames; i++) {
        out[i * 2] = (first + i) / 1e6;
        out[i * 2 + 1] = -(first + i) / 1e6;
      }
      return out;
    },
    onStateChange: st => { lastState = st; },
    onPlayheadMs: ms => { lastPlayheadMs = ms; },
    onError: err => { lastError = err; },
    chunkSec: 4,
    lookaheadSec: 8,
    maxQueuedSources: 4
  });

  try {
    player.loadMeta(meta);
    assert.equal(lastState.durationMs, totalSec * 1000);
    assert.equal(lastState.playing, false);

    // 1) Start playback from 00:00 and advance through 32 seconds (well past old 20s window!)
    await player.play({ meta, startMs: 0 });
    assert.equal(lastState.playing, true);
    assert.equal(lastState.buffering, false);
    assert.ok(scheduled.length >= 2 && scheduled.length <= 4, 'bounded lookahead queued 2..4 chunks');

    // Verify sample-accurate back-to-back chunk scheduling across 32s (8 x 4s chunks)
    let processed = 0;
    while (reads.length < 8) {
      const src = scheduled[processed++];
      ac.currentTime = src.startedAt + src.buffer.length / sampleRate;
      src.finish();
      await new Promise(r => setTimeout(r, 4));
    }
    assert.ok(reads.length >= 8, 'streamed past 20s continuously');
    for (let i = 1; i < 8; i++) {
      const prev = scheduled[i - 1];
      const curr = scheduled[i];
      const expectedStart = prev.startedAt + prev.buffer.length / sampleRate;
      assert.ok(Math.abs(curr.startedAt - expectedStart) < 1e-6, `chunk ${i} scheduled sample-accurately back-to-back`);
      assert.equal(reads[i][0], reads[i - 1][1], `chunk ${i} PCM frames contiguous`);
    }
    assert.ok(maxSimultaneousActive <= 4, `bounded RAM: max queued sources ${maxSimultaneousActive} <= 4`);

    // 2) Instant seek to minute 18:00 (1,080,000 ms — past 15-minute spillover boundary)
    const prevReadCount = reads.length;
    player.seek(18 * 60 * 1000);
    await new Promise(r => setTimeout(r, 15));
    assert.equal(lastPlayheadMs, 18 * 60 * 1000);
    assert.equal(reads[prevReadCount][0], 18 * 60 * sampleRate, 'seek reads directly from minute 18 in archive');

    // 3) Arbitrary-length gapless loop (e.g., 3-minute crop from 10:00 to 13:00 — previously capped at 120s)
    const beforeLoopReads = reads.length;
    await player.play({ meta, startMs: 10 * 60 * 1000, rangeStartMs: 10 * 60 * 1000, endMs: 13 * 60 * 1000, loop: true });
    assert.equal(lastState.looping, true);
    assert.equal(lastState.loopRange.startMs, 600000);
    assert.equal(lastState.loopRange.endMs, 780000);
    assert.equal(reads[beforeLoopReads][0], 600 * sampleRate);

    // 4) Short gapless loop wraparound check (5s loop with 4s chunks wraps cleanly back to rangeStart)
    const beforeShortLoop = reads.length;
    const beforeShortSched = scheduled.length;
    await player.play({ meta, startMs: 120000, rangeStartMs: 120000, endMs: 125000, loop: true });
    const loopReads = reads.slice(beforeShortLoop);
    assert.ok(loopReads.length >= 3, 'short loop pre-queues wraparound chunk immediately');
    assert.deepEqual(loopReads[0], [120000, 124000]);
    assert.deepEqual(loopReads[1], [124000, 125000]);
    assert.deepEqual(loopReads[2], [120000, 124000], 'loop wrapped back to rangeStart gaplessly');
    const s0 = scheduled[beforeShortSched], s1 = scheduled[beforeShortSched + 1], s2 = scheduled[beforeShortSched + 2];
    assert.ok(Math.abs(s1.startedAt - (s0.startedAt + 4)) < 1e-6);
    assert.ok(Math.abs(s2.startedAt - (s1.startedAt + 1)) < 1e-6, 'wraparound chunk stitched with zero gap');

    // 5) Volume, mute, pause
    player.setVolume(0.5);
    assert.equal(lastState.volume, 0.5);
    player.toggleMute();
    assert.equal(lastState.muted, true);
    player.pause();
    assert.equal(lastState.playing, false);
    assert.equal(lastError, null);
  } finally {
    player.dispose();
  }
});

