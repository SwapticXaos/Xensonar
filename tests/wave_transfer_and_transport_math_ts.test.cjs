'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const TS_FILE = path.join(ROOT, 'src/ts/wave/waveTransferAndTransportMath.ts');
const CONSUMER_FILE = path.join(ROOT, 'src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js');
const MANIFEST_FILE = path.join(ROOT, 'source-manifest.json');

function loadModule() {
  const code = compileOne(TS_FILE);
  const sandbox = { globalThis: {}, Float32Array, Math, Number, String, Array };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'waveTransferAndTransportMath.ts' });
  assert.ok(sandbox.__XenTs_waveTransferAndTransportMath, 'module global must exist');
  return sandbox.__XenTs_waveTransferAndTransportMath;
}

const plain = (v) => JSON.parse(JSON.stringify(v));

test('waveTransferAndTransportMath.ts hygiene, manifest ordering, and bare consumer wiring', () => {
  const src = fs.readFileSync(TS_FILE, 'utf8');
  assert.doesNotMatch(src, /:\s*any\b|\bas\s+any\b|<any>/, 'must not use any');
  assert.doesNotMatch(src, /\b(document|window|HTMLElement|AudioContext|CanvasRenderingContext2D|globalThis)\b/);
  for (const [idx, line] of src.split('\n').entries()) {
    assert.ok(line.length <= 380, `line ${idx + 1} exceeds 380 chars`);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-015d-xen-chunk-wave-editor-ui');
  assert.ok(sec);
  const tsIdx = sec.files.indexOf('src/ts/wave/waveTransferAndTransportMath.ts');
  const jsIdx = sec.files.indexOf('src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js');
  assert.ok(tsIdx >= 0 && jsIdx > tsIdx, 'TS module must precede JS consumer in manifest');

  const consumer = fs.readFileSync(CONSUMER_FILE, 'utf8');
  assert.match(consumer, /\b__XenTs_waveTransferAndTransportMath\./);
  assert.doesNotMatch(consumer, /globalThis\.__XenTs_waveTransferAndTransportMath/);
});

test('computeSendMaskMetrics and computeSendScopeGates handle mask, bridge fallback, full track, and length limits', () => {
  const M = loadModule();

  // Document selection takes precedence
  const m1 = M.computeSendMaskMetrics(44100, 132300, 220500, 44100, false, 0, 0);
  assert.equal(m1.hasMask, true);
  assert.equal(m1.startSec, 1);
  assert.equal(m1.endSec, 3);
  assert.equal(m1.durationSec, 2);

  // Bridge fallback when no doc selection
  const m2 = M.computeSendMaskMetrics(0, 0, 220500, 48000, true, 0.5, 1.5);
  assert.equal(m2.hasMask, true);
  assert.equal(m2.startFrame, 24000);
  assert.equal(m2.endFrame, 96000);

  // Empty selection & no bridge
  const m0 = M.computeSendMaskMetrics(0, 0, 0, 0, false, 0, 0);
  assert.equal(m0.hasMask, false);
  assert.equal(m0.sampleRate, 44100);

  // Scope gates for normal mask (2 s -> sampleOk & donorOk)
  const gMask = M.computeSendScopeGates(false, 10, m1, 4, 64, false);
  assert.equal(gMask.hasMask, true);
  assert.equal(gMask.pinkOk, true);
  assert.equal(gMask.sampleOk, true);
  assert.equal(gMask.donorOk, true);
  assert.match(gMask.rangeText, /Purple mask · 1\.00 s → 3\.00 s \(2\.00 s\)/);

  // Full track too long for Melodic Loop (80 bars > 64), Sample (>5 s), Donor (>8 s)
  const gFull = M.computeSendScopeGates(true, 40, m1, 4, 64, true);
  assert.equal(gFull.pinkOk, false);
  assert.equal(gFull.sampleOk, false);
  assert.equal(gFull.donorOk, false);
  assert.match(gFull.pinkMeta, /Too long for the Melodic Loop \(80\.0 bars · max 64\)/);
  assert.match(gFull.mtMeta, /Scratchpad/);
  assert.match(gFull.sampleMeta, /Track too long \(40\.00 s · max 5\.0 s\)/);
  assert.match(gFull.donorMeta, /Track too long \(40\.00 s · max 8\.0 s\)/);

  // Very short mask (< 25 ms) fails donor min gate
  const mTiny = M.computeSendMaskMetrics(0, 441, 44100, 44100, false, 0, 0);
  const gTiny = M.computeSendScopeGates(false, 1, mTiny, 0, 64, false);
  assert.equal(gTiny.donorOk, false);
  assert.match(gTiny.donorMeta, /too short \(min 25 ms\)/);
});

test('computeSeekTargetRange and computeSpectralHotSwapFrame enforce mask bounds and tail guard', () => {
  const M = loadModule();

  // Seeking inside purple mask stays bound to mask end in document mode
  const rIn = M.computeSeekTargetRange(1.5, 48000, 480000, 48000, 144000, true, 'document', 144000);
  assert.deepEqual(plain(rIn), { start: 72000, end: 144000 });

  // Chain mode with rendered wet tail preserves extended endFrame
  const rChain = M.computeSeekTargetRange(1.5, 48000, 480000, 48000, 144000, true, 'chain', 200000);
  assert.deepEqual(plain(rChain), { start: 72000, end: 200000 });

  // Seeking outside mask plays to totalFrames
  const rOut = M.computeSeekTargetRange(4.0, 48000, 480000, 48000, 144000, true, 'document', 144000);
  assert.deepEqual(plain(rOut), { start: 192000, end: 480000 });

  // Invalid inputs return null
  assert.equal(M.computeSeekTargetRange(NaN, 48000, 480000, 0, 0, false, 'document', 0), null);
  assert.equal(M.computeSeekTargetRange(1, 48000, 0, 0, 0, false, 'document', 0), null);

  // Hot swap returns current frame before final 30 ms guard and null within guard
  assert.equal(M.computeSpectralHotSwapFrame(10.5, 10.0, 1000, 48000, 48000), 25000);
  assert.equal(M.computeSpectralHotSwapFrame(10.99, 10.0, 0, 48000, 48000), null);
});

test('work state signature, unsaved work, edge-faded slicing, and export range/name helpers', () => {
  const M = loadModule();

  const sigClean = M.computeWorkStateSignature('doc1', 3, 'fx0', false, 0, 0, 0, false);
  assert.equal(sigClean, 'doc1|3|clean|fx0');
  const sigDirty = M.computeWorkStateSignature('doc1', 3, 'fx1', true, 's9', 2, 4, true);
  assert.equal(sigDirty, 'doc1|3|s9:2:4:1|fx1');

  assert.equal(M.computeHasUnsavedWork(false, 0, 0, 3, 3, '', ''), false);
  assert.equal(M.computeHasUnsavedWork(true, 0, 0, 3, 3, '', sigDirty), true);
  assert.equal(M.computeHasUnsavedWork(true, 0, 0, 3, 3, sigDirty, sigDirty), false);

  // Edge fades applied when slice is interior (start > 0 && end < avail)
  const src = [new Float32Array(2000).fill(1)];
  const sliced = M.sliceChannelsWithEdgeFades(src, 400, 1200, 44100);
  assert.equal(sliced.frames, 800);
  assert.ok(sliced.fadeFrames > 0);
  assert.ok(sliced.channels[0][0] < 0.5 && sliced.channels[0][0] > 0);
  assert.ok(sliced.channels[0][799] < 0.5 && sliced.channels[0][799] > 0);
  assert.equal(sliced.channels[0][400], 1);

  // Export crop range & filename sanitization
  assert.deepEqual(plain(M.computeExportCropRange('full', 1000, 0, 0)), { ok: true, range: { start: 0, end: 1000 } });
  assert.equal(M.computeExportCropRange('crop', 1000, 100, 100).ok, false);
  assert.deepEqual(plain(M.computeExportCropRange('crop', 1000, 100.4, 500.2)), { ok: true, range: { start: 100, end: 500 } });
  assert.equal(M.sanitizeExportBaseName('scratch', 'Ignored'), 'XenSonar_Scratchpad');
  assert.equal(M.sanitizeExportBaseName('project', 'My Track / #1!'), 'My_Track____1_');
});

test('pitch/time validation, mirrored padding, crossfade splicing, and summary formatting', () => {
  const M = loadModule();

  assert.equal(M.validatePitchTimeRequest(NaN, 1, true, true, 48000, 48000, 2, 'all').ok, false);
  assert.equal(M.validatePitchTimeRequest(1, 1, true, true, 48000, 48000, 2, 'all').ok, false);
  assert.equal(M.validatePitchTimeRequest(1.5, 1.5, false, false, 48000, 48000, 2, 'all').ok, false);
  assert.equal(M.validatePitchTimeRequest(1.2, 1.0, true, true, 100, 48000, 2, 'all').ok, false);
  assert.equal(M.validatePitchTimeRequest(1.0, 1.5, true, true, 48000, 48000, 2, 'L').ok, false);

  const ok = M.validatePitchTimeRequest(1.5, 1.25, true, true, 48000, 48000, 2, 'all');
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.picked, [0, 1]);
  assert.equal(ok.padFrames, Math.round(0.3 * 48000));

  // Mirrored padding preserves exact center region and tapers outer edges toward zero
  const ch = new Float32Array(200);
  for (let i = 0; i < 200; i += 1) ch[i] = 1;
  const padded = M.buildMirroredPaddingChannels([ch], [0], 50, 100, 30, 100);
  assert.equal(padded[0].length, 110);
  assert.equal(padded[0][30], 1);
  assert.equal(padded[0][79], 1);
  assert.ok(padded[0][0] < 0.05, 'outer left taper should approach 0');
  assert.ok(padded[0][109] < 0.05, 'outer right taper should approach 0');

  // Splice preserves unselected audio bit-identically and blends boundaries
  const orig = [new Float32Array(100).fill(0)];
  const rendered = [new Float32Array(100).fill(1)];
  const spliced = M.spliceResampledChannels(orig, rendered, [0], 20, 60, 10, 1.5, 1000);
  assert.equal(spliced.newLen, 60);
  assert.equal(spliced.channels[0].length, 120);
  assert.equal(spliced.channels[0][0], 0);
  assert.equal(spliced.channels[0][19], 0);
  assert.equal(spliced.channels[0][50], 1);
  assert.equal(spliced.channels[0][119], 0);

  const sum = M.formatPitchTimeSummary(2, 1.5, 48000, 72000, 48000, true, ' Native C++', true, 3, false);
  assert.match(sum.status, /\+1200\.0 cents/);
  assert.match(sum.status, /XS-2 Hybrid Native C\+\+, formant locked, 3 attacks kept/);
  assert.match(sum.notice, /^Selection:/);
});

test('detail repair validation, summary formatting, and RMS level-matching attenuation', () => {
  const M = loadModule();

  const settings = { clarity: 0.6, tone: 0.35, attack: 0.5, tails: 0, gaps: 0 };
  assert.equal(M.validateDetailRepairRequest(10, 10, 1000, 48000, 2, 'all', 'original', '0', 2, 48000, 1000, settings).ok, false);
  assert.equal(M.validateDetailRepairRequest(10, 200, 1000, 48000, 2, 'all', 'original', '0', 2, 44100, 1000, settings).ok, false);
  assert.equal(M.validateDetailRepairRequest(10, 200, 1000, 48000, 2, 'all', 'original', '0', 2, 48000, 900, settings).ok, false);

  const ok = M.validateDetailRepairRequest(10, 200, 1000, 48000, 2, 'R', 'none', '0', 0, 0, 0, settings);
  assert.equal(ok.ok, true);
  assert.equal(ok.linked, false);
  assert.deepEqual(plain(ok.picked), [1]);

  const s1 = M.formatDetailRepairSummary({ start: 4800, end: 9600, confidence: 0.92 }, true, 0, 48000, 2, -3.5);
  assert.match(s1, /Original 0\.100–0\.200 s · similarity 92% · 2 gaps bridged · Δ RMS -3\.5 dB/);

  const a = [new Float32Array([1, 1])];
  const c = [new Float32Array([1, 1])];
  const louder = M.attenuateChannelsForMatch(a, c, 6.0205999);
  assert.ok(Math.abs(louder.audio[0][0] - 0.5) < 1e-4);
  assert.equal(louder.comparison[0][0], 1);
  const quieter = M.attenuateChannelsForMatch(a, c, -6.0205999);
  assert.equal(quieter.audio[0][0], 1);
  assert.ok(Math.abs(quieter.comparison[0][0] - 0.5) < 1e-4);
});
