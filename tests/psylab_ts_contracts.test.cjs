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
const { readPsyLabRoom } = require('./helpers/load_section.cjs');

function loadPsyLabContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/psylab/psylabContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'psylabContracts.ts' });
  assert.ok(sandbox.__XenPsyLabContracts, 'psylabContracts.ts must publish globalThis.__XenPsyLabContracts');
  return sandbox.__XenPsyLabContracts;
}

test('Psy Lab TypeScript project (tsconfig.psylab.json) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.psylab.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Psy Lab semantic branded units reject raw numbers, ms/sec swaps, and Hz/Cents swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-psylab-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/psylab/psylabContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { centsToRatio, msToSeconds, secondsToMs, clampGateDurationMs, asFrequencyHz, asCents, asAudioSeconds, asMilliseconds } from '${contractsPath}';`,
        `const hz = asFrequencyHz(440);`,
        `const cents = asCents(1200);`,
        `const sec = asAudioSeconds(0.5);`,
        `const ms = asMilliseconds(180);`,
        `// @ts-expect-error raw number must not be accepted as Cents`,
        `centsToRatio(1200);`,
        `// @ts-expect-error FrequencyHz must not be accepted as Cents`,
        `centsToRatio(hz);`,
        `// @ts-expect-error AudioSeconds must not be accepted as Milliseconds`,
        `msToSeconds(sec);`,
        `// @ts-expect-error Milliseconds must not be accepted as AudioSeconds`,
        `secondsToMs(ms);`,
        `// @ts-expect-error AudioSeconds must not be accepted as Milliseconds for gate clamp`,
        `clampGateDurationMs(sec);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okRatio = centsToRatio(cents);`,
        `const okSec = msToSeconds(ms);`,
        `const okMs = secondsToMs(sec);`,
        `const okGate = clampGateDurationMs(ms);`,
        `void [okRatio, okSec, okMs, okGate];`,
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
      `Psy Lab branded unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenPsyLabContracts runtime unit converters and boundary validators work accurately', () => {
  const C = loadPsyLabContractsRuntime();
  assert.equal(C.version, 'psylab-contracts-v1');
  assert.equal(C.PSY_PARAM_COUNT, 56);
  assert.equal(C.PSY_MAX_VOICES, 6);
  assert.equal(C.PSY_MAX_RESONATORS, 8);

  // Pitch and time conversions
  assert.ok(Math.abs(C.centsToRatio(C.asCents(1200)) - 2) < 1e-12);
  assert.ok(Math.abs(C.ratioToCents(2) - 1200) < 1e-12);
  assert.equal(C.msToSeconds(C.asMilliseconds(250)), 0.25);
  assert.equal(C.secondsToMs(C.asAudioSeconds(0.25)), 250);
  assert.equal(C.clampGateDurationMs(C.asMilliseconds(5)), 35);
  assert.equal(C.clampGateDurationMs(C.asMilliseconds(9000)), 2500);

  // Sanitization guards
  assert.equal(C.asFrequencyHz(-50), 220);
  assert.equal(C.asTempoBpm(10), 20);
  assert.equal(C.asTempoBpm(999), 400);
  assert.equal(C.asNormalizedUnit(2.5), 1);
  assert.equal(C.asBipolarUnit(-3), -1);
  assert.equal(C.asPsyParamIndex(999), 55);

  // Param array validator
  const goodParams = new Array(56).fill(0.5);
  assert.equal(C.validatePsyParamArray(goodParams).ok, true);
  assert.equal(C.validatePsyParamArray(new Array(55).fill(0)).ok, false);
  const badNan = goodParams.slice();
  badNan[12] = Number.NaN;
  assert.equal(C.validatePsyParamArray(badNan).ok, false);

  // Patch validator
  assert.equal(
    C.validatePsyPatch({ id: 'factory:Test', name: 'Test', params: goodParams }).ok,
    true
  );
  assert.equal(
    C.validatePsyPatch({ id: '   ', name: 'Test', params: goodParams }).ok,
    false
  );

  // Metronome validator
  assert.equal(C.validatePsyMetroConfig({ bpm: 108, beats: 4, vol: 0.5 }).ok, true);
  assert.equal(C.validatePsyMetroConfig({ bpm: 5, beats: 4, vol: 0.5 }).ok, false);
  assert.equal(C.validatePsyMetroConfig({ bpm: 108, beats: 0, vol: 0.5 }).ok, false);

  // Voice trigger validator
  assert.equal(
    C.validatePsyVoiceTrigger({
      lane: 'main',
      keyId: 'k1',
      patchId: 'factory:Liquid Bell',
      hz: 220,
      velocity: 0.85,
      macro: 0.5,
    }).ok,
    true
  );
  assert.equal(
    C.validatePsyVoiceTrigger({ lane: 'main', keyId: 'k1', hz: 0, velocity: 0.85 }).ok,
    false
  );

  // Bounce request validator
  assert.equal(
    C.validatePsyBounceRequest({
      durationSec: 4,
      sampleRate: 48000,
      params: goodParams,
      resonatorsHz: [110, 220, 330],
    }).ok,
    true
  );
  assert.equal(
    C.validatePsyBounceRequest({
      durationSec: 0.1,
      sampleRate: 48000,
      params: goodParams,
      resonatorsHz: [220],
    }).ok,
    false
  );
  assert.equal(
    C.validatePsyBounceRequest({
      durationSec: 4,
      sampleRate: 48000,
      params: goodParams,
      resonatorsHz: [],
    }).ok,
    false
  );
});

test('Psy Lab lazy room chunk publishes __XenPsyLabContracts, returns full room API, and all FACTORY presets satisfy contract bounds', () => {
  const code = readPsyLabRoom();
  const noop = () => {};
  const sandbox = {
    globalThis: null,
    window: null,
    document: {
      head: { appendChild: noop },
      getElementById: () => null,
      createElement: () => ({ id: '', textContent: '', style: {} }),
    },
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: noop,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
    Math,
    Float32Array,
    Uint8Array,
    Int16Array,
    ArrayBuffer,
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: noop },
    Blob: class FakeBlob {
      constructor(parts, opts) {
        this.parts = parts;
        this.type = opts?.type || '';
      }
    },
    P: {
      useState: (v) => [typeof v === 'function' ? v() : v, noop],
      useRef: (v) => ({ current: v }),
      useEffect: noop,
      useCallback: (fn) => fn,
      useMemo: (fn) => fn(),
      Fragment: Symbol('Fragment'),
    },
    u: { jsxs: () => null, jsx: () => null },
  };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;

  const api = vm.runInNewContext(code, sandbox, { filename: 'js-020c-xen-room-psylab.js' });
  assert.ok(sandbox.__XenPsyLabContracts, 'Room chunk must publish globalThis.__XenPsyLabContracts');
  assert.ok(api && typeof api === 'object', 'Room chunk eval must return the frozen Psy Lab room API');
  assert.equal(typeof api.XenPsyLabRoom, 'function', 'Room API must export XenPsyLabRoom');
  assert.equal(typeof api.PsyEngine, 'function', 'Room API must export PsyEngine');
  assert.ok(api.LiveHost && typeof api.LiveHost === 'object', 'Room API must export LiveHost object');
  assert.ok(api.__test, 'Room API must expose __test diagnostics');

  const C = sandbox.__XenPsyLabContracts;
  assert.equal(api.__test.PARAMS.length, C.PSY_PARAM_COUNT, 'PARAMS length must match PSY_PARAM_COUNT (56)');

  const ranges = { lo: api.__test.RANGES.lo, hi: api.__test.RANGES.hi };
  assert.ok(Array.isArray(api.__test.FACTORY) && api.__test.FACTORY.length >= 6, 'FACTORY presets must be populated');
  for (const preset of api.__test.FACTORY) {
    const res = C.validatePsyPatch(preset, ranges);
    assert.equal(res.ok, true, `Factory preset "${preset.name}" failed contract validation: ${res.reason}`);
  }

  const sanitizedMetro = api.__test.sanitizeMetro({ bpm: 999, beats: -2, vol: 4 });
  const metroRes = C.validatePsyMetroConfig(sanitizedMetro);
  assert.equal(metroRes.ok, true, `sanitizeMetro output failed contract validation: ${metroRes.reason}`);
});
