'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/wave/spectralPaintRhythmAndPartials.ts');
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
    Error,
    RegExp,
    JSON,
    Float32Array,
    Float64Array,
    Int32Array,
    Uint8Array,
    ArrayBuffer,
    DataView,
  };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_spectralPaintRhythmAndPartials,
  };
}

test('spectralPaintRhythmAndPartials.ts is strict zero-any, zero-DOM, zero-WebAudio TS with full exports', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  assert.doesNotMatch(source, /\b(document|window|AudioContext|OfflineAudioContext|AudioBuffer)\b/);
  assert.equal(mod.STEP_BEATS_MAP['1/8'], 0.5);
  assert.equal(mod.STEP_BEATS_MAP['1/16'], 0.25);

  for (const name of [
    'computeTaktometerMeter',
    'computeRhythmStepFrames',
    'computeRhythmColumns',
    'groupSkeletonVoices',
    'findNotesInBrush',
    'detectSessionHitOnsets',
    'resampleDonorChannelsLinear',
    'blendDonorStrokeColumns',
    'encodeNativeExtractPayloadBinary',
    'estimateMainPitchHz',
    'computeOctaveMatchedCents',
    'findSelectedRootHz',
    'computePartialSnapCents',
    'computePartialShiftCents',
    'hitTestPartialTrack',
    'findHarmonicFamilyIds',
    'extractDonorHarmonicProfile',
    'computeDonorOvertoneGains',
  ]) {
    assert.equal(typeof mod[name], 'function', `expected function export ${name}`);
  }
});

test('taktometer meter, step frames, and rhythm columns (grid, LFO shapes, follow onset/level)', () => {
  const { mod } = loadModule();
  const sr = 48000;

  const mMask = mod.computeTaktometerMeter(sr, 4800, 100800, { bars: 1, beatsPerBar: 4, bpm: 120 });
  assert.equal(mMask.from, 'mask');
  assert.equal(mMask.beat, 24000);
  assert.equal(mMask.anchor, 4800);
  assert.equal(mod.computeRhythmStepFrames(mMask, '1'), 96000);
  assert.equal(mod.computeRhythmStepFrames(mMask, '1/4'), 24000);

  const mBpm = mod.computeTaktometerMeter(sr, 0, 100, { bars: 0, beatsPerBar: 4, bpm: 120 });
  assert.equal(mBpm.from, 'bpm');
  assert.equal(mBpm.beat, 24000);

  const mDef = mod.computeTaktometerMeter(sr, 0, 0, null);
  assert.equal(mDef.from, 'default');
  assert.equal(mDef.beat, 24000);

  // Grid mode: alternating on/off pattern
  const gridCols = mod.computeRhythmColumns({
    rhythm: {
      mode: 'grid',
      step: '1/4',
      pattern: [1, 0],
      len: 2,
      duty: 0.8,
      soft: 0.1,
      lfoSteps: 4,
      shape: 'sine',
      follow: 'onset',
      depth: 1,
    },
    meter: { beat: 100, bpb: 4, anchor: 0, from: 'bpm' },
    layFirst: 0,
    layFrames: 20,
    hop: 10,
    windowSize: 0,
    sampleRate: 1000,
    docFrames: 200,
    channels: [new Float32Array(200)],
  });
  assert.equal(gridCols.length, 20);
  assert.ok(gridCols[4] > 0.9, 'center of ON step should be near 1');
  assert.equal(gridCols[14], 0, 'OFF step should be 0 at depth=1');

  // LFO mode across shapes
  for (const shape of ['sine', 'tri', 'up', 'down', 'square']) {
    const lfo = mod.computeRhythmColumns({
      rhythm: {
        mode: 'lfo',
        step: '1/4',
        pattern: [1],
        len: 1,
        duty: 1,
        soft: 0,
        lfoSteps: 1,
        shape,
        follow: 'onset',
        depth: 0.8,
      },
      meter: { beat: 100, bpb: 4, anchor: 0, from: 'bpm' },
      layFirst: 0,
      layFrames: 10,
      hop: 10,
      windowSize: 0,
      sampleRate: 1000,
      docFrames: 100,
      channels: [new Float32Array(100)],
    });
    assert.equal(lfo.length, 10);
    for (const val of lfo) assert.ok(val >= 0.19 && val <= 1.01, `LFO ${shape} within [1-depth, 1]`);
  }

  // Follow mode (onset & level) with a burst in the middle
  const sig = new Float32Array(2048);
  for (let i = 1024; i < 1280; i++) sig[i] = 0.8;
  const followOnset = mod.computeRhythmColumns({
    rhythm: {
      mode: 'follow',
      step: '1/4',
      pattern: [1],
      len: 1,
      duty: 1,
      soft: 0,
      lfoSteps: 1,
      shape: 'sine',
      follow: 'onset',
      depth: 1,
    },
    meter: { beat: 100, bpb: 4, anchor: 0, from: 'bpm' },
    layFirst: 0,
    layFrames: 16,
    hop: 128,
    windowSize: 128,
    sampleRate: 48000,
    docFrames: 2048,
    channels: [sig],
  });
  assert.ok(followOnset[8] > 0.8, 'onset spike detected at burst start');

  const followLevel = mod.computeRhythmColumns({
    rhythm: {
      mode: 'follow',
      step: '1/4',
      pattern: [1],
      len: 1,
      duty: 1,
      soft: 0,
      lfoSteps: 1,
      shape: 'sine',
      follow: 'level',
      depth: 1,
    },
    meter: { beat: 100, bpb: 4, anchor: 0, from: 'bpm' },
    layFirst: 0,
    layFrames: 16,
    hop: 128,
    windowSize: 128,
    sampleRate: 48000,
    docFrames: 2048,
    channels: [sig],
  });
  assert.ok(followLevel[8] > followLevel[1]);
});

test('skeleton voices, brush note detection, hit onsets, resampling, donor blending & XEXT binary codec', () => {
  const { mod } = loadModule();
  // Skeleton voices: voice 1 has 4 frames (kept), voice 2 has 2 frames (filtered out)
  const skel = {
    maxNotes: 2,
    f0: [220, 440, 220, 440, 220, 0, 220, 0],
    vid: [1, 2, 1, 2, 1, 0, 1, 0],
  };
  const voices = mod.groupSkeletonVoices(skel, 4);
  assert.equal(voices.length, 1);
  assert.equal(voices[0].id, 1);
  assert.equal(voices[0].m0, 0);
  assert.equal(voices[0].m1, 3);

  // Brush covering 650-670 Hz hits 3rd harmonic of 220 Hz (660 Hz)
  assert.deepEqual([...mod.findNotesInBrush(skel, 4, 0, 650, 670)], [220]);
  assert.deepEqual([...mod.findNotesInBrush(skel, 4, -1, 200, 300)], []);

  // Session hit onsets with refractory period > 4 columns
  const hitSig = new Float32Array(4096);
  for (let i = 640; i < 800; i++) hitSig[i] = 1;
  for (let i = 2560; i < 2720; i++) hitSig[i] = 1;
  const onsets = mod.detectSessionHitOnsets([hitSig], 4096, 0, 32, 128, 128);
  assert.equal(onsets[0], -1);
  assert.ok(onsets[10] >= 4 && onsets[10] <= 6);
  assert.ok(onsets[28] >= 19 && onsets[28] <= 21);

  // Linear resampling 48 kHz -> 24 kHz halves length
  const resampled = mod.resampleDonorChannelsLinear([new Float32Array([0, 1, 2, 3, 4, 5, 6, 7])], 48000, 24000);
  assert.deepEqual([...resampled[0]], [0, 2, 4, 6]);

  // Blend donor stroke columns
  const fieldA = [new Float32Array([1, 1, 1, 1, 1, 1])]; // 3 cols x 2 rows
  const fieldB = [new Float32Array([0, 0, 0, 0, 0, 0])];
  mod.blendDonorStrokeColumns({
    cols: [0, 1, 2],
    chans: [0],
    rows: 2,
    cStart: 0,
    cEnd: 2,
    fieldA,
    fieldB,
    getBase: () => null,
  });
  assert.deepEqual([...fieldA[0]], [1, 1, 0.5, 0.5, 0, 0]);
  assert.deepEqual([...fieldB[0]], [0, 0, 0.5, 0.5, 1, 1]);

  // XEXT v1 binary encoding (lasso + stereo + flags)
  const buf = mod.encodeNativeExtractPayloadBinary(
    { start: 100, channels: [new Float32Array([0.1, 0.2]), new Float32Array([0.3, 0.4])] },
    48000,
    100,
    102,
    {
      kind: 'lasso',
      u0: 0.2,
      u1: 0.8,
      points: [
        { frame: 100, u: 0.2 },
        { frame: 101, u: 0.8 },
        { frame: 102, u: 0.5 },
      ],
    },
    { mono: false, normalize: true, soft: 0.35 }
  );
  assert.ok(buf);
  const u8 = new Uint8Array(buf);
  assert.equal(String.fromCharCode(u8[0], u8[1], u8[2], u8[3]), 'XEXT');
  const dv = new DataView(buf);
  assert.equal(dv.getUint32(4, true), 1);
  // flags: bit3(8) | normalize(2) | lasso(4) = 14 (mono=false clears bit0)
  assert.equal(dv.getUint32(8, true), 14);
  assert.equal(dv.getUint32(12, true), 2);
  assert.equal(dv.getFloat64(16, true), 48000);
  assert.equal(dv.getUint32(52, true), 3);
  assert.equal(buf.byteLength, 56 + 2 * 2 * 4 + 3 * 8);
  assert.equal(mod.encodeNativeExtractPayloadBinary({ channels: [] }, 48000, 0, 0, null), null);
});

test('spectral partials pitch estimation, snap/shift, hit-testing, harmonic family, and donor overtone gains', () => {
  const { mod } = loadModule();
  const mkTrack = (id, hz, amp, m0 = 0, len = 10) => ({
    id,
    m0,
    med: hz,
    f: new Float32Array(len).fill(hz),
    a: new Float32Array(len).fill(amp),
  });

  // Harmonic series at 220 Hz recovers true fundamental without octave error
  const tracks = [
    mkTrack(1, 220, 1.0),
    mkTrack(2, 440, 0.7),
    mkTrack(3, 660, 0.5),
    mkTrack(4, 880, 0.3),
    mkTrack(5, 1100, 0.2),
  ];
  const f0 = mod.estimateMainPitchHz(tracks);
  assert.ok(Math.abs(f0 - 220) < 1e-6);

  // Octave-matched cents folds 880 Hz vs 220 Hz to 0 cents and 330 vs 220 to +702 cents? Wait: 330/220 = 1.5 -> +702, folded to -498!
  assert.equal(mod.computeOctaveMatchedCents(880, 220), 0);
  assert.equal(mod.computeOctaveMatchedCents(330, 220), -498);

  const sel = new Set([2, 3]);
  assert.equal(mod.findSelectedRootHz(tracks, sel), 440);

  // Snap cents in harmonic and EDO modes
  assert.ok(Math.abs(mod.computePartialSnapCents(440, '12', 220)) < 1e-6);
  assert.ok(Math.abs(mod.computePartialSnapCents(444, 'harm', 220) - 1200 * Math.log2(440 / 444)) < 1e-6);
  assert.equal(mod.computePartialShiftCents(tracks[0], sel, 50, 0, '12', 440), 0);
  assert.equal(mod.computePartialShiftCents(tracks[1], sel, 50, 0, '12', 440), 50);

  // Hit-test respects frequency shift, +/-2 column tolerance, and preferSelected
  const logSpan = Math.log(16000 / 40);
  const uOf = (hz) => Math.log(hz / 40) / logSpan;
  const hit = mod.hitTestPartialTrack({
    tracks,
    selectedIds: new Set([1]),
    col0: 11, // 1 col past mEnd=10 (within +/-2 tolerance)
    uPtr: uOf(220 * Math.pow(2, 100 / 1200)),
    uPerPx: 0.002,
    logFreqSpan: logSpan,
    rootHz: 220,
    pCents: 100,
    pSnap: 0,
    edoMode: '12',
    preferSelected: true,
    maxPx: 14,
    maxSelPx: 18,
    getTrackU: (t) => new Float32Array(t.f.length).fill(uOf(t.med)),
  });
  assert.ok(hit);
  assert.equal(hit.track.id, 1);
  assert.equal(hit.isSel, true);
  assert.equal(hit.col, 9);
  assert.ok(Math.abs(hit.hz - 220 * Math.pow(2, 100 / 1200)) < 1e-3);

  // Clicking 3rd harmonic (660 Hz) discovers lower fundamental 220 Hz and full 5-partial family
  const fam = mod.findHarmonicFamilyIds(tracks[2], tracks);
  assert.deepEqual([...fam].sort((a, b) => a - b), [1, 2, 3, 4, 5]);

  // Donor harmonic profile extraction & level-neutral overtone gains
  const donorTracks = [
    mkTrack(10, 220, 0.2),
    mkTrack(11, 440, 0.8),
    mkTrack(12, 660, 0.6),
  ];
  const prof = mod.extractDonorHarmonicProfile(donorTracks, 220);
  assert.ok(Math.abs(prof[1] - 0.2) < 1e-6);
  assert.ok(Math.abs(prof[2] - 0.8) < 1e-6);
  assert.ok(Math.abs(prof[3] - 0.6) < 1e-6);

  const gains = mod.computeDonorOvertoneGains(tracks.slice(0, 3), 220, prof, 1);
  // Donor has stronger 2nd & 3rd harmonics relative to 1st, so gain(2) > gain(1)
  assert.ok(gains.get(2) > gains.get(1));
  assert.ok(gains.get(3) > gains.get(1));
  // Energy neutrality: sum((c_i * g_i)^2) ≈ sum(c_i^2)
  const eBefore = 1 * 1 + 0.7 * 0.7 + 0.5 * 0.5;
  const eAfter =
    Math.pow(1 * gains.get(1), 2) +
    Math.pow(0.7 * gains.get(2), 2) +
    Math.pow(0.5 * gains.get(3), 2);
  assert.ok(Math.abs(eAfter - eBefore) < 1e-5, 'donor overtone gains should preserve RMS energy');
});
