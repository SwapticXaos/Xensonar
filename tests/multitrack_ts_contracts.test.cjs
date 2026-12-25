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
const { readMultitrackRoom } = require('./helpers/load_section.cjs');

function loadMultitrackContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/multitrack/multitrackContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'multitrackContracts.ts' });
  assert.ok(
    sandbox.__XenMultitrackContracts,
    'multitrackContracts.ts must publish globalThis.__XenMultitrackContracts'
  );
  return sandbox.__XenMultitrackContracts;
}

test('Multitrack TypeScript project (tsconfig.multitrack.json) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.multitrack.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Multitrack semantic branded units reject raw numbers and beat/second/sample/dB swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-mt-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/multitrack/multitrackContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { beatsToSeconds, secondsToBeats, secondsToSamples, samplesToSeconds, dbToLinear, asBeatPosition, asAudioSeconds, asSampleIndex, asSampleRateHz, asTempoBpm, asDecibels } from '${contractsPath}';`,
        `const beat = asBeatPosition(4);`,
        `const sec = asAudioSeconds(2);`,
        `const idx = asSampleIndex(96000);`,
        `const sr = asSampleRateHz(48000);`,
        `const bpm = asTempoBpm(120);`,
        `const db = asDecibels(-6);`,
        `// @ts-expect-error raw number must not be accepted as BeatPosition`,
        `beatsToSeconds(4, bpm);`,
        `// @ts-expect-error AudioSeconds must not be accepted as BeatPosition`,
        `beatsToSeconds(sec, bpm);`,
        `// @ts-expect-error BeatPosition must not be accepted as AudioSeconds`,
        `secondsToBeats(beat, bpm);`,
        `// @ts-expect-error BeatPosition must not be accepted as AudioSeconds in secondsToSamples`,
        `secondsToSamples(beat, sr);`,
        `// @ts-expect-error AudioSeconds must not be accepted as SampleIndex`,
        `samplesToSeconds(sec, sr);`,
        `// @ts-expect-error SampleIndex must not be accepted as Decibels`,
        `dbToLinear(idx);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okSec = beatsToSeconds(beat, bpm);`,
        `const okBeats = secondsToBeats(sec, bpm);`,
        `const okSamples = secondsToSamples(okSec, sr);`,
        `const okFromSamples = samplesToSeconds(idx, sr);`,
        `const okLin = dbToLinear(db);`,
        `void [okBeats, okSamples, okFromSamples, okLin];`,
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
      `Multitrack branded unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenMultitrackContracts runtime converters, cross-realm Float32Array checks, and project/clip/inbox validators work accurately', () => {
  const C = loadMultitrackContractsRuntime();
  assert.equal(C.version, 'multitrack-contracts-v1');
  assert.equal(C.MT_FORMAT, 'xensonar.multitrack');
  assert.equal(C.MT_VERSION, 2);

  // Beat / second / sample / dB math
  const bpm120 = C.asTempoBpm(120);
  const sr48k = C.asSampleRateHz(48000);
  assert.equal(C.beatsToSeconds(C.asBeatPosition(4), bpm120), 2);
  assert.equal(C.secondsToBeats(C.asAudioSeconds(2), bpm120), 4);
  assert.equal(C.secondsToSamples(C.asAudioSeconds(0.5), sr48k), 24000);
  assert.equal(C.samplesToSeconds(C.asSampleIndex(24000), sr48k), 0.5);
  assert.ok(Math.abs(C.dbToLinear(C.asDecibels(0)) - 1) < 1e-12);
  assert.ok(Math.abs(C.linearToDb(0.5) - -6.020599913279624) < 1e-9);
  assert.equal(C.dbToLinear(C.asDecibels(-144)), 0);

  // Cross-realm Float32Array stereo channel integrity
  const L = new Float32Array([0, 0.25, -0.5, 0.75]);
  const R = new Float32Array([0, -0.25, 0.5, -0.75]);
  assert.equal(C.isFloat32Channel(L), true);
  assert.equal(C.assertStereoChannels([L, R], 4).ok, true);

  const badNan = new Float32Array([0, 0.1, Number.NaN, 0]);
  const nanCheck = C.assertStereoChannels([L, badNan]);
  assert.equal(nanCheck.ok, false);
  assert.equal(nanCheck.nonFiniteIndex, 2);

  const shortR = new Float32Array([0, 0]);
  assert.equal(C.assertStereoChannels([L, shortR]).ok, false);

  // Clip / Track / Project validators
  const validClip = {
    id: 'c1',
    materialId: 'mat-1',
    startBeat: 0,
    inBeat: 0,
    lenBeats: 8,
    repeats: 1,
    gain: 1,
    fit: 'tempo',
  };
  assert.equal(C.validateMultitrackClip(validClip).ok, true);
  assert.equal(
    C.validateMultitrackClip({ ...validClip, fit: 'bpm', sourceBpm: 120 }).ok,
    true
  );
  assert.equal(
    C.validateMultitrackClip({ ...validClip, fit: 'bpm', sourceBpm: 0 }).ok,
    false
  );
  assert.equal(
    C.validateMultitrackClip({ ...validClip, gain: 3 }).ok,
    false
  );

  const validTrack = {
    id: 't1',
    name: 'Drums',
    volume: 1,
    pan: 0,
    clips: [validClip],
  };
  assert.equal(C.validateMultitrackTrack(validTrack).ok, true);
  assert.equal(C.validateMultitrackTrack({ ...validTrack, pan: 2 }).ok, false);

  const validProject = {
    format: C.MT_FORMAT,
    version: C.MT_VERSION,
    bpm: 120,
    beatsPerBar: 4,
    loop: { start: 0, end: 16, on: true },
    tracks: [validTrack],
  };
  assert.equal(C.validateMultitrackProject(validProject).ok, true);
  assert.equal(
    C.validateMultitrackProject({ ...validProject, loop: { start: 8, end: 8 } }).ok,
    false
  );
  assert.equal(
    C.validateMultitrackProject({ ...validProject, tracks: [] }).ok,
    false
  );

  // Inbox validator
  assert.equal(C.validateInboxItem({ materialId: 'mat-1', startBeat: 4, sourceBpm: 128 }).ok, true);
  assert.equal(C.validateInboxItem({ materialId: '', startBeat: 0 }).ok, false);
  assert.equal(C.validateInboxItem({ materialId: 'mat-1', startBeat: -1 }).ok, false);
});

test('Multitrack lazy room chunk (032-dsp + 032b-ui-panels + 032-room) evaluates cleanly and returns frozen room API', () => {
  const code = readMultitrackRoom();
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
    DataView,
    TextEncoder,
    TextDecoder,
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

  const api = vm.runInNewContext(code, sandbox, { filename: 'js-020b-xen-room-multitrack.js' });
  assert.ok(api && typeof api === 'object', 'Multitrack room chunk eval must return room API object');
  assert.equal(typeof api.XenMultitrackRoom, 'function', 'Room API must export XenMultitrackRoom');
  assert.ok(api.NodeFx && typeof api.NodeFx === 'object', 'Room API must export NodeFx');
  assert.equal(typeof api.NodeFx.buildSpiralBus, 'function', 'NodeFx must export buildSpiralBus');
  assert.equal(typeof api.NodeFx.buildMasterStrip, 'function', 'NodeFx must export buildMasterStrip');
});
