'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const { compileOne } = require('../tools/ts_module.cjs');
const { readLabRoom, readForgeHearingUi } = require('./helpers/load_section.cjs');

function loadForgeContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/forge/forgeContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'forgeContracts.ts' });
  assert.ok(sandbox.__XenForgeContracts, 'forgeContracts.ts must publish globalThis.__XenForgeContracts');
  return sandbox.__XenForgeContracts;
}

test('Spectral Forge TypeScript project (tsconfig.forge.json) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.forge.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Spectral Forge semantic branded units reject raw numbers and Hz/GridRow/Seconds/SampleIndex swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-forge-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/forge/forgeContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { hzToGridRow, gridRowToHz, secondsToSamples, samplesToSeconds, msToSeconds, asFrequencyHz, asGridRow, asAudioSeconds, asMilliseconds, asSampleIndex, asSampleRateHz } from '${contractsPath}';`,
        `const hz = asFrequencyHz(440);`,
        `const row = asGridRow(64);`,
        `const sec = asAudioSeconds(1.2);`,
        `const ms = asMilliseconds(250);`,
        `const idx = asSampleIndex(24000);`,
        `const sr = asSampleRateHz(48000);`,
        `// @ts-expect-error raw number must not be accepted as FrequencyHz`,
        `hzToGridRow(440, 256);`,
        `// @ts-expect-error GridRow must not be accepted as FrequencyHz`,
        `hzToGridRow(row, 256);`,
        `// @ts-expect-error FrequencyHz must not be accepted as GridRow`,
        `gridRowToHz(hz, 256);`,
        `// @ts-expect-error Milliseconds must not be accepted as AudioSeconds`,
        `secondsToSamples(ms, sr);`,
        `// @ts-expect-error AudioSeconds must not be accepted as SampleIndex`,
        `samplesToSeconds(sec, sr);`,
        `// @ts-expect-error AudioSeconds must not be accepted as Milliseconds`,
        `msToSeconds(sec);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okRow = hzToGridRow(hz, 256);`,
        `const okHz = gridRowToHz(okRow, 256);`,
        `const okSamples = secondsToSamples(sec, sr);`,
        `const okSec = samplesToSeconds(idx, sr);`,
        `const okFromMs = msToSeconds(ms);`,
        `void [okHz, okSamples, okSec, okFromMs];`,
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
    const res = spawnSync(tscBin, ['--noEmit', '-p', tmpTsConfig], { encoding: 'utf8' });
    assert.equal(
      res.status,
      0,
      `Forge branded unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenForgeContracts pitch-axis roundtrip, passage bounds, dual-donor region, and transfer validators work accurately', () => {
  const C = loadForgeContractsRuntime();
  assert.equal(C.version, 'forge-contracts-v1');
  assert.equal(C.FORGE_MIN_HZ, 20);
  assert.equal(C.FORGE_MAX_HZ, 20000);

  // Logarithmic 20 Hz..20 kHz row <-> Hz roundtrip
  const row440 = C.hzToGridRow(C.asFrequencyHz(440), 256);
  const hzBack = C.gridRowToHz(row440, 256);
  assert.ok(Math.abs(hzBack - 440) < 1e-6, `Expected ~440 Hz, got ${hzBack}`);
  assert.ok(Math.abs(C.hzToGridRow(C.asFrequencyHz(20000), 256) - 0) < 1e-12);
  assert.ok(Math.abs(C.hzToGridRow(C.asFrequencyHz(20), 256) - 255) < 1e-12);

  // Bipolar detune clamp [-1, 1] matches 05_carrier_pitch_space.js
  assert.equal(C.asDetuneAmount(-5), -1);
  assert.equal(C.asDetuneAmount(5), 1);
  assert.equal(C.asDetuneAmount(Number.NaN), 0);

  // Grid bounds
  assert.equal(C.validateSpectralGridBounds({ width: 512, height: 128 }).ok, true);
  assert.equal(C.validateSpectralGridBounds({ width: 0, height: 128 }).ok, false);

  // Passage descriptor (cross-realm Float32Array + Phrase 25ms..8s vs general <=30s)
  const buf = new Float32Array(2400);
  const validPassage = {
    rate: 48000,
    startSec: 0.5,
    durationSec: 2.0,
    left: buf,
    right: buf,
  };
  assert.equal(C.validatePassageDescriptor(validPassage, false).ok, true);
  assert.equal(C.validatePassageDescriptor(validPassage, true).ok, true);
  assert.equal(C.validatePassageDescriptor({ ...validPassage, durationSec: 12 }, false).ok, true);
  assert.equal(C.validatePassageDescriptor({ ...validPassage, durationSec: 12 }, true).ok, false);
  assert.equal(C.validatePassageDescriptor({ ...validPassage, durationSec: 0.01 }, true).ok, false);
  assert.equal(C.validatePassageDescriptor({ ...validPassage, left: new Float32Array(8), right: new Float32Array(8) }).ok, false);
  assert.equal(C.validatePassageDescriptor({ ...validPassage, right: new Float32Array(100) }).ok, false);

  // Dual donor region
  assert.equal(C.validateDualDonorRegion({ t0: 0.1, t1: 0.6, f0: 100, f1: 4000, weight: 0.7 }).ok, true);
  assert.equal(C.validateDualDonorRegion({ t0: 0.6, t1: 0.2 }).ok, false);
  assert.equal(C.validateDualDonorRegion({ t0: 0.1, t1: 0.5, f0: 5, f1: 4000 }).ok, false);

  // Rich transfer params
  assert.equal(C.validateRichTransferParams({ detune: -0.5, mix: 0.8, gestaltMode: 'phrase' }).ok, true);
  assert.equal(C.validateRichTransferParams({ detune: 2 }).ok, false);
});

test('Spectral Forge split lab room and hearing-ui chunks parse cleanly and match real passage/detune owners', () => {
  const labCode = readLabRoom();
  assert.doesNotThrow(() => new vm.Script(labCode, { filename: 'js-019-xen-room-lab.js' }));
  assert.match(labCode, /\bfunction\s+__ForgeMicrophoneIntake\s*\(/);
  assert.match(labCode, /\bfunction\s+__xenDrawTaktPreview\s*\(/);
  assert.match(labCode, /\bfunction\s+__F341BaseHearing\s*\(/);
  assert.match(labCode, /\bfunction\s+__CustomStampLibrary\s*\(/);
  assert.match(labCode, /\bfunction\s+__DonorSelectorF315\s*\(/);

  const hearingCode = readForgeHearingUi();
  assert.doesNotThrow(() => new vm.Script(hearingCode, { filename: 'js-019f-xen-chunk-forge-hearing-ui.js' }));
  assert.match(hearingCode, /\bfunction\s+__createDonorRoutingF317\s*\(/);
  assert.match(hearingCode, /\bfunction\s+d\$\s*\(/);
  assert.match(hearingCode, /\bfunction\s+DHe\s*\(/);

  // Live parity with 00_passage_source.js: describe() output satisfies validatePassageDescriptor()
  const C = loadForgeContractsRuntime();
  const passageSrc = fs.readFileSync(path.join(ROOT, 'src/forge/rich_transfer/00_passage_source.js'), 'utf8');
  const box = { WeakMap, Map, Object, Number, Math, JSON, Promise, Error, DOMException: Error, Float32Array };
  vm.runInNewContext(passageSrc + '\nthis.create = __createForgeTransferPassages;', box);
  const left = new Float32Array(48000);
  const right = new Float32Array(48000);
  const mgr = box.create({
    readMask: () => null,
    readDonor: () => null,
    readMaterial: () => ({ leftSamples: left, rightSamples: right, sampleRate: 48000, channelCount: 2, fileName: 'test.wav' }),
    loadLibrary: () => null,
    prepareDonor: () => null,
  });
  const p = mgr.peek({ kind: 'active' });
  const pv = C.validatePassageDescriptor(p, true);
  assert.equal(pv.ok, true, `Real __createForgeTransferPassages output failed contract check: ${pv.reason}`);
});
