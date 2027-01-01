'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function resolveTscBin() {
  return (
    [
      path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'),
      path.join(ROOT, 'node_modules/.bin/tsc'),
    ].find((p) => fs.existsSync(p)) || ''
  );
}

function loadXenPolarContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/xenpolar/xenpolarContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'xenpolarContracts.ts' });
  assert.ok(
    sandbox.__XenPolarContracts,
    'xenpolarContracts.ts must publish globalThis.__XenPolarContracts'
  );
  return sandbox.__XenPolarContracts;
}

test('XenPolar (tsconfig.xenpolar.json) and Runtime (tsconfig.runtime.json) pass tsc --noEmit with zero errors', () => {
  const tscBin = resolveTscBin();
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  for (const cfg of ['tsconfig.xenpolar.json', 'tsconfig.runtime.json']) {
    const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, cfg)], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    assert.equal(res.status, 0, `tsc --noEmit -p ${cfg} failed:\n${res.stdout}\n${res.stderr}`);
  }
});

test('XenPolar contracts import shared physical units from ../core/units with zero duplicate unique symbols', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/ts/xenpolar/xenpolarContracts.ts'), 'utf8');
  assert.match(src, /from\s+['"]\.\.\/core\/units['"]/);
  assert.doesNotMatch(src, /unique\s+symbol/);
});

test('XenPolar branded units interoperate with core/units and reject raw numbers or unit swaps at compile time', () => {
  const tscBin = resolveTscBin();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-polar-ts-neg-'));
  try {
    const p = (rel) => path.join(ROOT, rel).replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import * as Core from '${p('src/ts/core/units')}';`,
        `import * as Polar from '${p('src/ts/xenpolar/xenpolarContracts')}';`,
        `const coreHz: Core.FrequencyHz = Core.asFrequencyHz(220);`,
        `const polarY: Polar.PolarCanvasY = Polar.yFromVisibleFrequency(coreHz);`,
        `const backHz: Core.FrequencyHz = Polar.visibleFrequencyFromY(polarY);`,
        `const tSec: Core.AudioSeconds = Core.asAudioSeconds(1.23);`,
        `const bpm: Core.TempoBpm = Core.asTempoBpm(104);`,
        `const qSec: Core.AudioSeconds = Polar.quantizeAudioTime(tSec, bpm, true);`,
        `void backHz; void qSec;`,
        `// @ts-expect-error raw number is not FrequencyHz`,
        `Polar.yFromVisibleFrequency(220);`,
        `// @ts-expect-error PolarCanvasY must not be accepted as FrequencyHz`,
        `Polar.yFromVisibleFrequency(polarY);`,
        `// @ts-expect-error FrequencyHz must not be accepted as PolarCanvasY`,
        `Polar.visibleFrequencyFromY(coreHz);`,
        `// @ts-expect-error TempoBpm and AudioSeconds swapped in quantizeAudioTime`,
        `Polar.quantizeAudioTime(bpm, tSec, true);`,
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
      `XenPolar branded unit negative test failed:\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenPolarContracts math and validators match live 035-xen-room-xenpolar.js semantics', () => {
  const C = loadXenPolarContractsRuntime();
  assert.equal(C.version, 'xenpolar-contracts-v1');
  assert.equal(C.getStepsPerOctave('bp'), 13);
  assert.equal(C.getStepsPerOctave('31edo'), 31);
  assert.equal(C.getVisibleOctaves('bp'), 3);
  assert.equal(C.getVisibleOctaves('ji'), 4);

  // Frequency <-> Y roundtrip across visible window [55..1760] Hz
  for (const hz of [55, 220, 440, 880, 1760]) {
    const y = C.yFromVisibleFrequency(C.asFrequencyHz(hz));
    const back = C.visibleFrequencyFromY(y);
    assert.ok(Math.abs(back - hz) < 1e-6, `roundtrip failed for ${hz} Hz`);
  }

  // Quantization & falloff curves
  assert.equal(C.quantizeAudioTime(C.asAudioSeconds(1.23), C.asTempoBpm(120), false), 1.23);
  assert.ok(Math.abs(C.quantizeAudioTime(C.asAudioSeconds(0.1), C.asTempoBpm(120), true) - 0.125) < 1e-9);
  assert.equal(C.evaluateFalloff('abrupt', C.asNormalizedUnit(0.5)), 0);
  assert.equal(C.evaluateFalloff('abrupt', C.asNormalizedUnit(0.9)), 1);
  assert.equal(C.evaluateFalloff('linear', C.asNormalizedUnit(0.42)), 0.42);
  assert.ok(Math.abs(C.evaluateFalloff('bell', C.asNormalizedUnit(0.5)) - 1) < 1e-12);

  // Validators accept canonical params/gridLine/agent and reject invalid ones
  assert.equal(
    C.validatePolarParams({
      tuning: 'ji',
      mode: 'dorian',
      tonicHz: 220,
      masterVolume: 0.72,
      quantizeOn: true,
      quantizeBpm: 104,
      density: 18,
      rippleFalloff: 'bell',
      gridPerspective: 'natural',
      echoFeedback: 0.32,
      echoMix: 0.24,
    }).ok,
    true
  );
  assert.equal(C.validatePolarParams({ tuning: '99edo', mode: 'dorian', tonicHz: 220 }).ok, false);
  assert.equal(
    C.validatePolarGridLine({ id: 'ji-0-0', label: 'Root', freq: 220, y: 523.8, stepIndex: 0, muted: false, offset: 0 }).ok,
    true
  );
  assert.equal(
    C.validatePolarGridLine({ id: 'bad', label: 'Bad', freq: 20, y: 10, stepIndex: 0, muted: false, offset: 0 }).ok,
    false
  );
  assert.equal(
    C.validatePolarAgent({ id: 1, step: 0, ratio: 1, cents: 0, x: 550, y: 290, energy: 0.6, enabled: true }).ok,
    true
  );
  assert.equal(
    C.validatePolarAgent({ id: 1, step: 0, ratio: 0, cents: 0, x: 550, y: 290, energy: 0.6, enabled: true }).ok,
    false
  );
});

test('js-020d-xen-room-xenpolar combined chunk publishes __XenPolarContracts and still exports XenpolarRoom cold', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8'));
  const sec = manifest.sources.find((s) => s.id === 'js-020d-xen-room-xenpolar');
  assert.ok(sec, 'js-020d-xen-room-xenpolar section must exist');
  assert.deepEqual(sec.files, [
    'src/ts/xenpolar/xenpolarContracts.ts',
    'src/ts/xenpolar/xenpolarMusicAndGridMath.ts',
    'src/post-oct/035-xen-room-xenpolar.js',
  ]);

  const tsCode = sec.files
    .filter((f) => f.endsWith('.ts'))
    .map((f) => compileOne(path.join(ROOT, f)))
    .join('\n');
  const jsCode = fs.readFileSync(path.join(ROOT, 'src/post-oct/035-xen-room-xenpolar.js'), 'utf8');
  const calls = [];
  const P = new Proxy({}, { get: (_, k) => (...a) => { calls.push(String(k)); return {}; } });
  const sandbox = {
    P,
    console,
    window: {},
    document: {},
    navigator: {},
    requestAnimationFrame: () => 0,
    __xenMultitrackBridge: { current: null },
    globalThis: {},
  };
  sandbox.globalThis = sandbox;
  const out = vm.runInNewContext(`${tsCode}\n${jsCode}`, sandbox);
  assert.ok(sandbox.__XenPolarContracts, 'combined chunk must publish __XenPolarContracts');
  assert.ok(sandbox.__XenTs_xenpolarMusicAndGridMath, 'combined chunk must publish __XenTs_xenpolarMusicAndGridMath');
  assert.equal(typeof out.XenpolarRoom, 'function', 'combined chunk completion value must still export XenpolarRoom');
  assert.deepEqual(calls.filter((c) => c !== 'memo'), [], 'chunk evaluation must stay cold');
});
