'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const { compileOne } = require('../tools/ts_module.cjs');
const { readSection, readWaveUiMain } = require('./helpers/load_section.cjs');

function loadWaveContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/wave/waveContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'waveContracts.ts' });
  assert.ok(sandbox.__XenWaveContracts, 'waveContracts.ts must publish globalThis.__XenWaveContracts');
  return sandbox.__XenWaveContracts;
}

test('Wave Editor TypeScript project (tsconfig.wave.json + @ts-check JS boundary) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.wave.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Semantic branded units reject raw numbers, ms/sec swaps, and sample/sec swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-wave-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/wave/waveContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { secondsToSamples, samplesToSeconds, msToSeconds, asAudioSeconds, asMilliseconds, asSampleIndex, asSampleRateHz } from '${contractsPath}';`,
        `const sr = asSampleRateHz(48000);`,
        `const sec = asAudioSeconds(1.5);`,
        `const ms = asMilliseconds(250);`,
        `const idx = asSampleIndex(4800);`,
        `// @ts-expect-error raw number must not be accepted as AudioSeconds`,
        `secondsToSamples(1.5, sr);`,
        `// @ts-expect-error Milliseconds must not be accepted as AudioSeconds`,
        `secondsToSamples(ms, sr);`,
        `// @ts-expect-error SampleIndex must not be accepted as AudioSeconds`,
        `secondsToSamples(idx, sr);`,
        `// @ts-expect-error AudioSeconds must not be accepted as SampleIndex`,
        `samplesToSeconds(sec, sr);`,
        `// @ts-expect-error AudioSeconds must not be accepted as Milliseconds`,
        `msToSeconds(sec);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okSamples = secondsToSamples(sec, sr);`,
        `const okSec = samplesToSeconds(okSamples, sr);`,
        `const okFromMs = msToSeconds(ms);`,
        `void [okSec, okFromMs];`,
      ].join('\n')
    );
    const tmpTsConfig = path.join(tmpDir, 'tsconfig.json');
    fs.writeFileSync(
      tmpTsConfig,
      JSON.stringify({
        compilerOptions: {
          target: 'ES2020',
          module: 'ESNext',
          moduleResolution: 'bundler',
          lib: ['ES2020', 'DOM'],
          strict: true,
          noEmit: true,
          skipLibCheck: true,
        },
        include: [negFile],
      })
    );
    // Because every invalid call carries @ts-expect-error, tsc exits 0 IFF every single one
    // actually produced a type error AND every valid branded call succeeded!
    const res = spawnSync(tscBin, ['--noEmit', '-p', tmpTsConfig], { encoding: 'utf8' });
    assert.equal(
      res.status,
      0,
      `Branded semantic unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenWaveContracts runtime unit converters, range clamping, channel integrity, and transfer envelopes work accurately', () => {
  const C = loadWaveContractsRuntime();
  assert.equal(C.version, 'wave-contracts-v1');

  const sr = C.asSampleRateHz(48000);
  assert.equal(C.secondsToSamples(C.asAudioSeconds(0.5), sr), 24000);
  assert.equal(C.samplesToSeconds(C.asSampleIndex(24000), sr), 0.5);
  assert.equal(C.msToSeconds(C.asMilliseconds(250)), 0.25);
  assert.equal(C.secondsToMs(C.asAudioSeconds(0.25)), 250);

  // Non-finite & out-of-range guards
  assert.equal(C.asSampleRateHz(Number.NaN), 48000);
  assert.equal(C.asSampleRateHz(500), 48000);
  assert.equal(C.asAudioSeconds(-3), 0);
  assert.equal(C.asNormalizedUnit(1.8), 1);
  assert.equal(C.asNormalizedUnit(-0.5), 0);

  // Range clamping & time conversion
  const range = C.normalizeTimeRange(
    C.asAudioSeconds(0.25),
    C.asAudioSeconds(2.0),
    sr,
    C.asSampleCount(48000)
  );
  assert.equal(range.start, 12000);
  assert.equal(range.end, 48000);
  assert.equal(range.length, 36000);
  const tr = C.toWaveTimeRange(range, sr);
  assert.equal(tr.startSec, 0.25);
  assert.equal(tr.durationSec, 0.75);

  // Channel integrity rejects NaN, Infinity, mismatched lengths
  const goodL = new Float32Array([0, 0.25, -0.25, 0.5]);
  const goodR = new Float32Array([0, -0.25, 0.25, -0.5]);
  assert.equal(C.assertWaveChannelIntegrity([goodL, goodR], 4).ok, true);

  const badNan = new Float32Array([0, Number.NaN, 0, 0]);
  const nanRes = C.assertWaveChannelIntegrity([goodL, badNan]);
  assert.equal(nanRes.ok, false);
  assert.equal(nanRes.nonFiniteIndex, 1);

  const shortR = new Float32Array([0, 0]);
  assert.equal(C.assertWaveChannelIntegrity([goodL, shortR]).ok, false);

  // Transfer envelope validation
  const env = C.createWaveTransferEnvelope({
    target: 'multitrack',
    label: '  Bass Take 1 ',
    sampleRate: sr,
    channels: [goodL, goodR],
    range: { start: 1, end: 3 },
    revision: 4,
    sourceId: 'clip-1',
  });
  assert.equal(env.schema, 'xensonar-wave-transfer/v1');
  assert.equal(env.label, 'Bass Take 1');
  assert.equal(env.frames, 4);
  assert.equal(env.channelCount, 2);
  assert.equal(env.range.start, 1);
  assert.equal(env.range.end, 3);
  assert.equal(env.range.length, 2);
  assert.throws(() =>
    C.createWaveTransferEnvelope({
      target: 'wav-export',
      sampleRate: sr,
      channels: [badNan],
    })
  );
});

test('Wave Editor runtime sections match Wave Contracts & split UI slices assemble cleanly', () => {
  const C = loadWaveContractsRuntime();

  // Verify js-015-xen-wave-editor-w01-modules loads WaveContracts + __XenWaveCoreW01 together
  const coreSection = readSection('js-015-xen-wave-editor-w01-modules');
  const box = {
    globalThis: null,
    Float32Array,
    Int16Array,
    Uint8Array,
    DataView,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    Blob: class FakeBlob {
      constructor(parts, opts) {
        this.parts = parts;
        this.type = opts?.type || '';
      }
    },
    __XenWav: { encodePcm16Buffer: () => new ArrayBuffer(44) },
  };
  box.globalThis = box;
  box.window = box;
  vm.runInNewContext(coreSection, box, { filename: 'js-015-xen-wave-editor-w01-modules.js' });
  assert.ok(box.__XenWaveContracts, 'js-015 section publishes __XenWaveContracts');
  assert.ok(box.__XenWaveCoreW01, 'js-015 section publishes __XenWaveCoreW01');

  const doc = box.__XenWaveCoreW01.create({
    channels: [new Float32Array(2400), new Float32Array(2400)],
    sampleRate: 48000,
    label: 'Contract Smoke',
  });
  const validation = C.validateWaveDocument(doc);
  assert.equal(validation.ok, true, `validateWaveDocument should accept __XenWaveCoreW01 doc: ${validation.reason}`);
  assert.equal(validation.frames, 2400);
  assert.equal(validation.sampleRate, 48000);
  assert.equal(validation.durationSec, 0.05);

  // Verify @ts-check JS module 015c-xen-wave-mod-w01.js exports match WaveModApi contract
  const modApi = require(path.join(ROOT, 'src/post-oct/015c-xen-wave-mod-w01.js'));
  assert.equal(modApi.version, 'wave-mod-w01');
  const lfo = modApi.generateLfo({ steps: 16, shape: 'sine', cycles: 1 });
  assert.equal(lfo.length, 16);
  const lane = modApi.buildAutomationPoints({
    signal: lfo,
    range: { start: 0, end: 1000 },
    bipolar: true,
    depth: 0.5,
  });
  assert.equal(lane.points.length, 16);

  // Verify all 5 Wave UI slices (including the new structure-and-project slice) parse cleanly
  const waveUi = readWaveUiMain();
  assert.doesNotThrow(() => new vm.Script(waveUi, { filename: 'wave-ui-5-slices.js' }));
  assert.match(waveUi, /\bgetActiveStructureBlueprint\s*\(/);
  assert.match(waveUi, /__XenWaveUIW01\s*=/);
});
