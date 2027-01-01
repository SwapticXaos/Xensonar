'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/multitrack/multitrackDspMath.ts');
  const compiled = compileOne(tsPath);
  const box = {
    Math,
    Number,
    Object,
    Array,
    String,
    Boolean,
    Set,
    Map,
    Date,
    Error,
    RegExp,
    JSON,
    Float32Array,
    Uint8Array,
    Uint32Array,
    ArrayBuffer,
    DataView,
    TextEncoder,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_multitrackDspMath,
  };
}

test('multitrackDspMath.ts is strict zero-any, zero-DOM, zero-WebAudio TS with full exports', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.doesNotMatch(source, /\b(document|window|AudioContext|OfflineAudioContext|AudioBuffer)\b/);
  for (const name of [
    'computeMaterialBeats',
    'computeNaturalDurationSec',
    'computeBaseCycleBeats',
    'computeCycleBeats',
    'computeClipLengthBeats',
    'retempoMultitrackProject',
    'computeAudioRegion',
    'computeStereoPeaks',
    'formatAudioSourceInfo',
    'formatDbValue',
    'formatGainDb',
    'formatBarBeatPosition',
    'trimLruAudioCache',
    'computePitchCents',
    'planGranularVariant',
    'planSynthPattern',
    'computeDriveMakeup',
    'buildFoldCurve',
    'buildLimitCurve',
    'generateReverbImpulseChannels',
    'computeEchoDelaySec',
    'computeFxTailSec',
    'sliceCapturedChannels',
    'findMissingMixdownClips',
    'crc32Bytes',
    'buildStoreZipParts',
    'projectSongPartsInClip',
    'buildSongPartsForRender',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected function export ${name}`);
  }
});

test('material & clip timing math, retempo preservation, and audio region bounds', () => {
  const { mod } = loadModule();
  const entry = { id: 'm1', bars: 2, beatsPerBar: 4, loopStartSec: 1, loopEndSec: 5, durationSec: 8 };
  assert.equal(mod.computeMaterialBeats(entry), 8);
  assert.equal(mod.computeMaterialBeats({ bars: 0, beatsPerBar: 0 }), 4);
  assert.equal(mod.computeNaturalDurationSec(entry), 4);
  assert.equal(mod.computeNaturalDurationSec({ durationSec: 3.5 }), 3.5);

  assert.equal(mod.computeBaseCycleBeats(entry, { fit: 'beat' }, 120), 8);
  assert.equal(mod.computeBaseCycleBeats(entry, { fit: 'natural' }, 150), 10);
  assert.equal(mod.computeBaseCycleBeats(entry, { fit: 'bpm', sourceBpm: 90 }, 150), 6);
  assert.equal(mod.computeCycleBeats(entry, { fit: 'beat', stretch: 2 }, 120), 16);

  assert.equal(
    mod.computeClipLengthBeats({ materialId: 'm1', repeats: 3, fit: 'beat' }, entry, 120),
    24
  );
  assert.equal(
    mod.computeClipLengthBeats({ materialId: 'm1', lenBeats: 5.5, repeats: 3, fit: 'beat' }, entry, 120),
    5.5
  );

  // Retempo scales natural clips so real wall-clock duration & in-point stay identical
  const project = {
    bpm: 120,
    tracks: [
      {
        id: 't1',
        volume: 1,
        clips: [
          { materialId: 'm1', startBeat: 0, inBeat: 2, lenBeats: 8, gain: 1, fit: 'natural' },
          { materialId: 'm2', startBeat: 8, inBeat: 1, lenBeats: 4, gain: 1, fit: 'beat' },
        ],
      },
    ],
  };
  const faster = mod.retempoMultitrackProject(project, 180);
  assert.equal(faster.bpm, 180);
  assert.equal(faster.tracks[0].clips[0].lenBeats, 12);
  assert.equal(faster.tracks[0].clips[0].inBeat, 3);
  assert.equal(faster.tracks[0].clips[1].lenBeats, 4);
  assert.equal(faster.tracks[0].clips[1].inBeat, 1);

  const region = mod.computeAudioRegion({ loopStartSec: -2, loopEndSec: 12 }, 10);
  assert.deepEqual({ ...region }, { a: 0, b: 10, len: 10 });
  const region2 = mod.computeAudioRegion({ loopStartSec: 2.5, loopEndSec: 7.5 }, 10);
  assert.deepEqual({ ...region2 }, { a: 2.5, b: 7.5, len: 5 });
});

test('stereo peaks and UI formatting helpers', () => {
  const { mod } = loadModule();
  const ch0 = new Float32Array(1024);
  const ch1 = new Float32Array(1024);
  ch0[10] = -0.75;
  ch1[512] = 0.9;
  const peaks = mod.computeStereoPeaks([ch0, ch1], 1024);
  assert.equal(peaks.length, 64);
  assert.ok(Math.abs(peaks[0] - 0.75) < 1e-6);
  assert.ok(Math.abs(peaks[32] - 0.9) < 1e-6);

  assert.equal(mod.formatAudioSourceInfo(65.2, 48000, 2), 'Stereo · 48 kHz · 01:05.2');
  assert.equal(mod.formatAudioSourceInfo(4.5, 44100, 1), 'Mono · 44,1 kHz · 00:04.5');
  assert.equal(mod.formatAudioSourceInfo(10, 48000, 4), '4 channels · 48 kHz · 00:10.0');
  assert.equal(mod.formatAudioSourceInfo(-1, 48000, 2), 'decoding source …');

  assert.equal(mod.formatDbValue(-6.25, 'LUFS'), '-6.3 LUFS');
  assert.equal(mod.formatDbValue(NaN, 'dB'), 'silent');
  assert.equal(mod.formatGainDb(1), '+0.0 dB');
  assert.equal(mod.formatGainDb(0.5), '-6.0 dB');
  assert.equal(mod.formatGainDb(0), '−∞ dB');
  assert.equal(mod.formatBarBeatPosition(0, 4), '1.1');
  assert.equal(mod.formatBarBeatPosition(5.5, 4), '2.2.5');
});

test('formatBarBeatPosition exact values, LRU trimming, granular and synth planning', () => {
  const { mod } = loadModule();
  assert.equal(mod.formatBarBeatPosition(4, 4), '2.1');
  assert.equal(mod.formatBarBeatPosition(5.25, 4), '2.2.25');

  const keep = { status: 'ready', last: 1, buffer: { length: 100, numberOfChannels: 2 } };
  const loading = { status: 'loading', last: 2, buffer: { length: 100, numberOfChannels: 2 } };
  const old = { status: 'ready', last: 3, buffer: { length: 100, numberOfChannels: 2 } };
  const fresh = { status: 'ready', last: 10, buffer: { length: 100, numberOfChannels: 2 } };
  const cache = new Map([
    ['keep', keep],
    ['loading', loading],
    ['old', old],
    ['fresh', fresh],
  ]);
  mod.trimLruAudioCache(cache, 3, 1024 * 1024, keep);
  assert.equal(cache.has('old'), false);
  assert.equal(cache.has('keep'), true);
  assert.equal(cache.has('loading'), true);
  assert.equal(cache.has('fresh'), true);

  assert.equal(mod.computePitchCents({ pitch: 200 }, { pitch: -50 }), 150);

  const entry = { id: 'mat1', bars: 1, beatsPerBar: 4, durationSec: 2 };
  const buf = { duration: 2, sampleRate: 48000, length: 96000, numberOfChannels: 2 };
  // Untouched clip needs no granular variant
  assert.equal(
    mod.planGranularVariant(
      { materialId: 'mat1', startBeat: 0, inBeat: 0, gain: 1, warp: 'tape', pitch: 0 },
      { pitch: 0 },
      entry,
      buf,
      120
    ),
    null
  );
  // Reverse + pitch shift produces deterministic key
  const plan = mod.planGranularVariant(
    { materialId: 'mat1', startBeat: 0, inBeat: 0, gain: 1, warp: 'grain', pitch: 1200, reverse: true },
    { pitch: 0 },
    entry,
    buf,
    120
  );
  assert.ok(plan && !plan.error);
  assert.equal(plan.rev, true);
  assert.ok(Math.abs(plan.shift - 2) < 1e-5);
  assert.ok(plan.key.endsWith('|rev'));

  // Out-of-range pitch shift returns error
  const oob = mod.planGranularVariant(
    { materialId: 'mat1', startBeat: 0, inBeat: 0, gain: 1, warp: 'tape', pitch: 3600 },
    { pitch: 0 },
    entry,
    buf,
    120
  );
  assert.ok(oob && typeof oob.error === 'string' && oob.error.includes('granular range'));

  // Too-short clip returns error
  const shortPlan = mod.planGranularVariant(
    { materialId: 'mat1', startBeat: 0, inBeat: 0, gain: 1, warp: 'tape', pitch: 500 },
    { pitch: 0 },
    { id: 's', bars: 1, beatsPerBar: 4, durationSec: 0.01 },
    { duration: 0.01, sampleRate: 48000, length: 480, numberOfChannels: 1 },
    120
  );
  assert.ok(shortPlan && typeof shortPlan.error === 'string' && shortPlan.error.includes('too short'));

  // Synth pattern planning
  assert.equal(mod.planSynthPattern({ warp: 'tape', synth: { kind: 'drum', id: 'd1' } }, 120), null);
  const synOk = mod.planSynthPattern({ warp: 'synth', synth: { kind: 'bass', id: 'b1' }, stretch: 0.5 }, 120);
  assert.deepEqual({ ...synOk }, { key: 'syn|bass|b1|240.000', kind: 'bass', id: 'b1', bpm: 240 });
  const synBad = mod.planSynthPattern({ warp: 'synth', synth: { kind: 'drum', id: 'd1' }, stretch: 0.1 }, 120);
  assert.ok(synBad && typeof synBad.error === 'string');
});

test('waveshaper curves, deterministic reverb IR, FX tail math, and capture slicing', () => {
  const { mod } = loadModule();
  assert.equal(mod.computeDriveMakeup(0), 1);
  assert.ok(mod.computeDriveMakeup(1) < 1 && mod.computeDriveMakeup(1) > 0);

  const fold = mod.buildFoldCurve(0.5);
  assert.equal(fold.length, 4096);
  assert.ok(Math.abs(fold[0] + fold[4095]) < 1e-6, 'fold curve must be odd-symmetric');

  const lim = mod.buildLimitCurve(-1);
  assert.equal(lim.length, 4096);
  assert.ok(lim[4095] > 0 && lim[4095] < 0.25);

  // Deterministic stereo reverb IR
  const ir1 = mod.generateReverbImpulseChannels(48000, 0.5);
  const ir2 = mod.generateReverbImpulseChannels(48000, 0.5);
  assert.equal(ir1.length, 24000);
  assert.deepEqual(ir1.channels[0], ir2.channels[0]);
  assert.deepEqual(ir1.channels[1], ir2.channels[1]);
  // Pre-delay silence (12 ms = 576 samples)
  for (let i = 0; i < 576; i++) {
    assert.equal(ir1.channels[0][i], 0);
    assert.equal(ir1.channels[1][i], 0);
  }
  // Normalized energy ≈ 0.25 per channel (0.5 / sqrt(energy))
  let eL = 0;
  for (let i = 0; i < ir1.length; i++) eL += ir1.channels[0][i] * ir1.channels[0][i];
  assert.ok(Math.abs(eL - 0.25) < 1e-3);

  assert.equal(mod.computeEchoDelaySec(0.5, 0.5), 0.25);
  assert.equal(mod.computeEchoDelaySec(100, 1), 4);

  const tail = mod.computeFxTailSec(
    {
      bpm: 120,
      master: { reverbSize: 3.5, spiral: { feedback: 0.5 } },
      tracks: [
        { id: 't1', volume: 1, clips: [] },
        { id: 't2', volume: 0, clips: [] },
      ],
    },
    () => ({ echoBeats: 0.5, echoFb: 0.5 }),
    () => 'er',
    () => false,
    () => 0.5
  );
  assert.ok(tail >= 3.5 && tail <= 12);

  // Capture slicing: positive & negative start offsets
  const ch = new Float32Array([1, 2, 3, 4, 5]);
  const pos = mod.sliceCapturedChannels([ch], 100, 0, 0.02, 0);
  assert.deepEqual([...pos[0]], [3, 4, 5]);
  const neg = mod.sliceCapturedChannels([ch], 100, 2, 0, 0);
  assert.deepEqual([...neg[0]], [0, 0, 1, 2, 3, 4, 5]);
});

test('missing mixdown clips, RFC CRC32 vector, store-only ZIP structure, and song parts projection', () => {
  const { mod } = loadModule();
  const project = {
    bpm: 120,
    tracks: [
      {
        id: 't1',
        name: 'Drums',
        volume: 1,
        clips: [
          { materialId: 'ok', startBeat: 0, inBeat: 0, lenBeats: 4, gain: 1 },
          { materialId: 'bad', startBeat: 2, inBeat: 0, lenBeats: 4, gain: 1 },
          { materialId: 'out', startBeat: 20, inBeat: 0, lenBeats: 4, gain: 1 },
        ],
      },
    ],
  };
  const missing = mod.findMissingMixdownClips(
    project,
    (id) => (id === 'ok' ? { id: 'ok', name: 'Kick' } : id === 'bad' ? { id: 'bad', name: 'Snare' } : undefined),
    (id) => (id === 'ok' ? { status: 'ready' } : { status: 'error', error: 'decode failed' }),
    () => false,
    0,
    8
  );
  assert.equal(missing.length, 1);
  assert.deepEqual({ ...missing[0] }, { name: 'Snare', track: 'Drums', reason: 'decode failed' });

  // Standard IEEE 802.3 CRC32 check vector: "123456789" -> 0xcbf43926
  const checkBytes = new TextEncoder().encode('123456789');
  assert.equal(mod.crc32Bytes(checkBytes), 0xcbf43926);

  // Store-only ZIP structure verification
  const parts = mod.buildStoreZipParts(
    [
      { name: 'a.txt', bytes: new TextEncoder().encode('hello') },
      { name: 'b.txt', bytes: new TextEncoder().encode('world!') },
    ],
    new Date(2026, 5, 15, 12, 30, 0)
  );
  const totalLen = parts.reduce((acc, p) => acc + p.byteLength, 0);
  const zip = new Uint8Array(totalLen);
  let off = 0;
  for (const p of parts) {
    const view = p instanceof Uint8Array ? p : new Uint8Array(p);
    zip.set(view, off);
    off += view.byteLength;
  }
  const dv = new DataView(zip.buffer);
  assert.equal(dv.getUint32(0, true), 0x04034b50, 'local file header signature');
  const eocdOff = zip.length - 22;
  assert.equal(dv.getUint32(eocdOff, true), 0x06054b50, 'EOCD signature');
  assert.equal(dv.getUint16(eocdOff + 8, true), 2, 'total entry count on disk');
  const cdOff = dv.getUint32(eocdOff + 16, true);
  assert.equal(dv.getUint32(cdOff, true), 0x02014b50, 'central directory signature');

  // Song parts projection (forward, reversed, multi-loop) & Wave Editor handoff
  const sp = {
    v: 1,
    durationSec: 4,
    parts: [
      { s: 0, e: 2, l: 'A', n: 'Intro', c: '#ff0', subs: [{ s: 0, e: 1, l: 'A1', c: '#fa0' }] },
      { s: 2, e: 4, l: 'B', c: '#0ff' },
    ],
  };
  const fwd = mod.projectSongPartsInClip(sp, 0, 8, 4, 0, 4, false);
  assert.equal(fwd.parts.length, 4);
  assert.equal(fwd.secs.length, 2);
  assert.equal(fwd.parts[0].l, 'A');
  assert.equal(fwd.parts[0].x0, 0);
  assert.equal(fwd.parts[0].x1, 2);

  const rev = mod.projectSongPartsInClip(sp, 0, 4, 4, 0, 4, true);
  assert.equal(rev.parts[0].l, 'B');
  assert.equal(rev.parts[0].x0, 0);
  assert.equal(rev.parts[1].l, 'A');
  assert.equal(rev.parts[1].x0, 2);

  const rendered = mod.buildSongPartsForRender(sp, 0, 4, 4, 0, 4, false, 0.5);
  assert.ok(rendered);
  assert.equal(rendered.v, 1);
  assert.equal(rendered.durationSec, 2);
  assert.equal(rendered.parts[0].s, 0);
  assert.equal(rendered.parts[0].e, 1);
  assert.equal(rendered.parts[0].subs[0].e, 0.5);
});
