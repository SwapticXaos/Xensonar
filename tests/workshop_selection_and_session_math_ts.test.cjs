'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const { compileOne } = require('../tools/ts_module.cjs');

const ROOT = path.resolve(__dirname, '..');
const TS_FILE = path.join(ROOT, 'src/ts/forge/workshopSelectionAndSessionMath.ts');
const JS_CONSUMER = path.join(ROOT, 'src/rooms/03_lab_donor_workshop_panels.js');
const MANIFEST_FILE = path.join(ROOT, 'source-manifest.json');

function loadMod() {
  const code = compileOne(TS_FILE);
  const ctx = vm.createContext({
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    JSON,
    Error,
    Float32Array,
    Uint8Array,
    Uint8ClampedArray,
    ArrayBuffer,
    DataView,
    TextEncoder,
    TextDecoder,
  });
  vm.runInContext(code, ctx, { filename: 'workshopSelectionAndSessionMath.compiled.js' });
  return ctx.__XenTs_workshopSelectionAndSessionMath;
}

function stripCommentsAndStrings(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""');
}

const mod = loadMod();

test('workshopSelectionAndSessionMath.ts is strictly pure (zero any, zero DOM/WebAudio/Blob) and wired cleanly', () => {
  const tsSrc = fs.readFileSync(TS_FILE, 'utf8');
  const codeOnly = stripCommentsAndStrings(tsSrc);
  assert.equal(/\bany\b/.test(codeOnly), false, 'Must not contain explicit any');
  assert.equal(
    /\b(window|document|HTMLElement|HTMLCanvasElement|CanvasRenderingContext2D|AudioContext|AnalyserNode|Blob|File)\b/.test(codeOnly),
    false,
    'Must not reference DOM, Canvas2D, WebAudio, or Blob/File globals'
  );
  for (const [idx, line] of tsSrc.split('\n').entries()) {
    assert.ok(line.length <= 380, `Line ${idx + 1} exceeds 380 chars`);
  }

  const consumerSrc = fs.readFileSync(JS_CONSUMER, 'utf8');
  assert.ok(
    consumerSrc.includes('__XenTs_workshopSelectionAndSessionMath'),
    'Consumer must reference bare __XenTs_workshopSelectionAndSessionMath'
  );
  assert.equal(
    consumerSrc.includes('globalThis.__XenTs_workshopSelectionAndSessionMath'),
    false,
    'Consumer must not use globalThis.__XenTs_*'
  );

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const labChunk = manifest.sources.find((s) => s.id === 'js-019-xen-room-lab');
  assert.ok(labChunk, 'js-019-xen-room-lab must exist in source-manifest.json');
  const tsIdx = labChunk.files.indexOf('src/ts/forge/workshopSelectionAndSessionMath.ts');
  const jsIdx = labChunk.files.indexOf('src/rooms/03_lab_donor_workshop_panels.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede JS consumer in js-019-xen-room-lab');
});

test('computeWorkshopSelection selects channel, clamps subarray bounds, and respects materialPilot', () => {
  const left = new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]);
  const right = new Float32Array([-0.1, -0.2, -0.3, -0.4, -0.5, -0.6, -0.7, -0.8]);
  const mono = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0]);
  const source = {
    monoSamples: mono,
    leftSamples: left,
    rightSamples: right,
    sampleRate: 4,
    importStartSec: 0.5,
    importDurationSec: 1.0,
  };
  const model = {
    bodyV3: { sourceChannelIndex: 1, eventStartSec: 0.25 },
    hybrid: { samples: new Float32Array(2), sampleRate: 4 },
  };
  const nonPilot = mod.computeWorkshopSelection(source, model, false);
  assert.deepEqual(Array.from(nonPilot.samples).map((v) => Math.round(v * 10)), [-3, -4, -5, -6]);
  assert.equal(nonPilot.duration, 1.0);
  assert.equal(nonPilot.eventStart, 0.25);
  assert.equal(nonPilot.eventDuration, 0.5);

  const pilot = mod.computeWorkshopSelection(source, model, true);
  assert.equal(pilot.eventStart, 0);
  assert.equal(pilot.eventDuration, 1.0);

  const monoFallback = mod.computeWorkshopSelection(
    { ...source, leftSamples: new Float32Array(0) },
    { bodyV3: { sourceChannelIndex: 0 }, hybrid: { samples: new Float32Array(4), sampleRate: 4 } },
    false
  );
  assert.deepEqual(Array.from(monoFallback.samples), [0, 0, 0, 0]);
});

test('buildWaveformIndex & queryWaveformRange match exact min/max across partial & full blocks', () => {
  const samples = new Float32Array(400);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.sin(i * 0.13) * 0.5;
  }
  samples[15] = -0.92;
  samples[200] = 0.97;
  samples[395] = -0.81;

  const index = mod.buildWaveformIndex(samples, 128);
  assert.equal(index.step, 128);
  assert.equal(index.min.length, 4);
  assert.ok(Math.abs(index.peak - 0.97) < 1e-6);

  const [loAll, hiAll] = mod.queryWaveformRange(samples, index, 0, 400);
  assert.ok(Math.abs(loAll - -0.92) < 1e-6);
  assert.ok(Math.abs(hiAll - 0.97) < 1e-6);

  const [loMid, hiMid] = mod.queryWaveformRange(samples, index, 50, 350);
  assert.ok(Math.abs(hiMid - 0.97) < 1e-6);
  assert.ok(loMid > -0.9);

  const [loEmpty, hiEmpty] = mod.queryWaveformRange(samples, index, 500, 600);
  assert.equal(loEmpty, 0);
  assert.equal(hiEmpty, 0);
});

test('rasterizeHeatmapRgba & rasterizeCarrierMiniatureRgba write clamped RGBA8 pixels', () => {
  const heat = {
    width: 2,
    height: 1,
    values: new Float32Array([0, 1]),
    maximum: 1,
  };
  const out = new Uint8ClampedArray(8);
  mod.rasterizeHeatmapRgba(heat, out);
  assert.deepEqual(Array.from(out.slice(0, 4)), [10, 18, 35, 255]);
  assert.equal(out[4], 255);
  assert.equal(out[7], 255);

  const miniOut = new Uint8ClampedArray(2 * 2 * 4);
  mod.rasterizeCarrierMiniatureRgba(new Float32Array([0, 1, 0.5, 2]), 2, 2, 2, 2, true, miniOut);
  assert.deepEqual(Array.from(miniOut.slice(0, 4)), [7, 15, 26, 255]);
  assert.deepEqual(Array.from(miniOut.slice(4, 8)), [45, 201, 197, 255]);
  assert.deepEqual(Array.from(miniOut.slice(12, 16)), [45, 201, 197, 255]);
});

test('formatDecisionText, describePreviewProgress, buildWorkbenchControlDescriptors, formatWindowSummaryText & formatDualDonorAnalysisText', () => {
  assert.equal(mod.formatDecisionText(null), 'No decision data for this frame.');
  assert.equal(
    mod.formatDecisionText({ reasons: ['accepted', 'custom-tag'] }),
    'Similarity accepted \u00B7 custom-tag'
  );

  assert.equal(mod.describePreviewProgress('idle', 0, false, [], 0, 0), null);
  const pMid = mod.describePreviewProgress('rendering', 0.52, false, [{ voice: 0 }, { voice: 1 }, { voice: 0 }], 3, 120);
  assert.ok(pMid.text.includes('approx. 50 %'));
  assert.ok(pMid.text.includes('3 carrier runs \u00B7 2 voices \u00B7 3 source windows'));
  assert.equal(pMid.progress, 0.52);

  const pFrames = mod.describePreviewProgress('rendering', 0.04, false, [], 1, 88);
  assert.ok(pFrames.text.includes('88 analysis frames available'));

  const controlsPeriodic = mod.buildWorkbenchControlDescriptors('periodic', true);
  assert.equal(controlsPeriodic.length, 13);
  assert.equal(controlsPeriodic.find((c) => c.name === 'motion').label, 'Body Change Speed');
  assert.ok(controlsPeriodic.find((c) => c.name === 'resonance').help.includes('Periodic donor'));

  const controlsTex = mod.buildWorkbenchControlDescriptors('texture', false);
  assert.equal(controlsTex.find((c) => c.name === 'motion').label, 'Material motion');
  assert.ok(controlsTex.find((c) => c.name === 'noise').help.includes('Texture'));

  assert.equal(
    mod.formatWindowSummaryText([], 48000, false),
    'Window sizes appear once the figure contains a carrier run.'
  );
  const winSummary = mod.formatWindowSummaryText(
    [{ voice: 0, workbenchRead: { size: 2048 } }, { voice: 1, workbenchRead: { size: 1024 } }, { voice: 2, workbenchRead: { size: 2048 } }],
    48000,
    true
  );
  assert.ok(winSummary.startsWith('Actual 1024 Samples / '));
  assert.ok(winSummary.includes('2048 Samples / '));
  assert.ok(winSummary.endsWith(' \u00B7 gerendert'));

  const analysisStr = mod.formatDualDonorAnalysisText([
    { mode: 'cross', A: { f0: 220.4, onsets: 3 }, B: { f0: null, onsets: 2 }, alignment: 'events', matchedOnsets: 2 },
    { mode: 'imprint', A: { f0: 110, onsets: 0 }, B: { f0: 440, onsets: 0 }, alignment: 'linear', matchedOnsets: 0 },
  ]);
  assert.ok(analysisStr.includes('Connection 1: A 220 Hz \u00B7 B no stable pitch \u00B7 attacks A/B 3/2, 2 aligned'));
  assert.ok(analysisStr.includes('Connection 2: A 110 Hz \u00B7 B 440 Hz \u00B7 linear time'));
});

test('computePortableRevision, buildDualDonorSessionParts & parseDualDonorSessionFrame round-trip cleanly and reject corrupted containers', () => {
  const bufA = new Float32Array(256);
  const bufB = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    bufA[i] = i / 256;
    bufB[i] = -i / 256;
  }
  const grid = new Float32Array([0.1, 0.5, 0.9, 0.2]);
  const revA = mod.computePortableRevision(new Uint8Array(bufA.buffer));
  assert.ok(revA.startsWith('pcm64:1024:'));
  assert.equal(revA, mod.computePortableRevision(new Uint8Array(bufA.buffer)));

  const parts = mod.buildDualDonorSessionParts({
    plan: { schema: 'v1', revision: 'r1', name: 'Test', sources: { A: null, B: null }, regions: [], links: [], operation: 'cross', imprintDirection: 'A_to_B', remainder: 'linked_only', updatedAt: 1 },
    settings: { duration: 1.5 },
    sources: {
      A: { samples: bufA, sampleRate: 48000, duration: 256 / 48000, revision: revA },
      B: { samples: bufB, sampleRate: 48000, duration: 256 / 48000, revision: 'rev-b' },
    },
    result: null,
    carrier: { id: 'c1', spectralSnapshot: grid },
  });

  const chunks = [
    parts.magic,
    new Uint8Array(parts.headerLengthBytes),
    parts.headerBytes,
    ...parts.pcmBuffers.map((b) => new Uint8Array(b.buffer, b.byteOffset, b.byteLength)),
  ];
  const totalBytes = chunks.reduce((acc, c) => acc + c.byteLength, 0);
  const packed = new Uint8Array(totalBytes);
  let pos = 0;
  for (const c of chunks) {
    packed.set(c, pos);
    pos += c.byteLength;
  }

  const parsed = mod.parseDualDonorSessionFrame(packed.buffer);
  assert.equal(parsed.header.schema, 'xensonar-dual-donor-session-v2');
  assert.equal(parsed.slots.length, 3);
  assert.equal(parsed.slots[0].slot, 'A');
  assert.equal(parsed.slots[0].pcmRevision, revA);
  assert.ok(Math.abs(parsed.slots[0].samples[128] - 0.5) < 1e-6);
  assert.equal(parsed.slots[2].slot, 'carrier-grid');
  assert.equal(parsed.slots[2].samples.length, 4);

  // Reject bad magic
  const badMagic = packed.slice();
  badMagic[0] = 0;
  assert.throws(() => mod.parseDualDonorSessionFrame(badMagic.buffer), /Not a Dual Donor audio session/);

  // Reject trailing bytes
  const withTrail = new Uint8Array(totalBytes + 4);
  withTrail.set(packed, 0);
  assert.throws(() => mod.parseDualDonorSessionFrame(withTrail.buffer), /Unexpected trailing session data/);
});
