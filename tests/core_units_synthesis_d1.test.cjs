'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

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

function loadCoreUnitsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/core/units.ts'));
  const sandbox = { Math, Number, String, Object };
  vm.runInNewContext(code, sandbox, { filename: 'units.ts' });
  assert.ok(sandbox.__XenTs_units, 'units.ts must compile to __XenTs_units');
  return sandbox.__XenTs_units;
}

test('BDAR-D1 core/units.ts runtime constructors and dimensional converters are accurate and NaN-safe', () => {
  const u = loadCoreUnitsRuntime();
  assert.equal(u.XEN_UNITS_VERSION, 'xen-core-units-v1');
  assert.equal(u.asFrequencyHz(440), 440);
  assert.equal(u.asFrequencyHz(Number.NaN, 220), 220);
  assert.equal(u.asFrequencyHz(-50), u.XEN_MIN_HZ);
  assert.equal(u.asSampleRateHz(48000), 48000);
  assert.equal(u.asSampleRateHz(0, 44100), 44100);
  assert.equal(u.asNormalizedUnit(1.5), 1);
  assert.equal(u.asBipolarUnit(-2), -1);
  assert.equal(u.asTrackId('  lead  '), 'lead');
  assert.equal(u.asTrackId('   ', 'fallback'), 'fallback');

  // Octave ratio <-> 1200 cents roundtrip
  assert.ok(Math.abs(u.centsToRatio(u.asCents(1200)) - 2) < 1e-12);
  assert.ok(Math.abs(u.ratioToCents(u.asPitchRatio(1.5)) - 701.9550008653874) < 1e-9);
  assert.equal(u.ratioToCents(u.asPitchRatio(0)), 0);

  // Time <-> ms, samples, beats
  assert.equal(u.secondsToMs(u.asAudioSeconds(1.5)), 1500);
  assert.equal(u.msToSeconds(u.asMilliseconds(250)), 0.25);
  assert.equal(u.secondsToSamples(u.asAudioSeconds(0.5), u.asSampleRateHz(48000)), 24000);
  assert.equal(u.samplesToSeconds(u.asSampleIndex(24000), u.asSampleRateHz(48000)), 0.5);
  assert.equal(u.beatsToSeconds(u.asBeatDuration(4), u.asTempoBpm(120)), 2);
  assert.equal(u.secondsToBeats(u.asAudioSeconds(2), u.asTempoBpm(120)), 4);

  // dB <-> linear
  assert.ok(Math.abs(u.dbToLinear(u.asDecibels(0)) - 1) < 1e-12);
  assert.ok(Math.abs(u.dbToLinear(u.asDecibels(-6.0205999)) - 0.5) < 1e-5);
  assert.equal(u.dbToLinear(u.asDecibels(-120)), 0);
  assert.ok(Math.abs(u.linearToDb(1) - 0) < 1e-12);
  assert.equal(u.linearToDb(0), -120);
});

test('BDAR-D1 all 7 room contract modules import shared branded units from ../core/units with zero duplicate unique symbols', () => {
  const manifest = fs.readFileSync(path.join(ROOT, 'source-manifest.json'), 'utf8');
  assert.match(manifest, /"src\/ts\/core\/units\.ts"/);

  const roomContractFiles = [
    'src/ts/forge/forgeContracts.ts',
    'src/ts/live/liveRoomContracts.ts',
    'src/ts/melodic/melodicContracts.ts',
    'src/ts/multitrack/multitrackContracts.ts',
    'src/ts/nodal/nodalContracts.ts',
    'src/ts/psylab/psylabContracts.ts',
    'src/ts/wave/waveContracts.ts',
  ];

  for (const rel of roomContractFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(
      src,
      /from\s+['"]\.\.\/core\/units['"]/,
      `${rel} must import shared branded units from ../core/units`
    );
    assert.doesNotMatch(
      src,
      /unique\s+symbol/,
      `${rel} must not declare an isolated room-local unique symbol brand`
    );
  }
});

test('BDAR-D1 shared branded units interoperate across rooms while still rejecting unit swaps at compile time', () => {
  const tscBin = resolveTscBin();
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-core-units-d1-'));
  try {
    const p = (rel) => path.join(ROOT, rel).replace(/\\/g, '/');
    const probeFile = path.join(tmpDir, 'cross_room_probe.ts');
    fs.writeFileSync(
      probeFile,
      [
        `import * as Core from '${p('src/ts/core/units')}';`,
        `import * as Live from '${p('src/ts/live/liveRoomContracts')}';`,
        `import * as Nodal from '${p('src/ts/nodal/nodalContracts')}';`,
        `import * as Melodic from '${p('src/ts/melodic/melodicContracts')}';`,
        `import * as Multitrack from '${p('src/ts/multitrack/multitrackContracts')}';`,
        `import * as Wave from '${p('src/ts/wave/waveContracts')}';`,
        `import * as Forge from '${p('src/ts/forge/forgeContracts')}';`,
        `import * as PsyLab from '${p('src/ts/psylab/psylabContracts')}';`,
        '',
        '// Positive cross-room handoffs (previously impossible with 7 isolated unique symbols):',
        'const liveHz: Live.FrequencyHz = Live.asFrequencyHz(432);',
        'const melodicCents: Melodic.Cents = Melodic.asCents(702);',
        'const nodalRatio: Nodal.PitchRatio = Nodal.centsToRatio(melodicCents);',
        'const modalHz: Nodal.FrequencyHz = Nodal.modalFrequencyHz(liveHz, nodalRatio);',
        'const psyHz: PsyLab.FrequencyHz = modalHz;',
        'const waveSec: Wave.AudioSeconds = Wave.asAudioSeconds(1.25);',
        'const mtSec: Multitrack.AudioSeconds = waveSec;',
        'const forgeSec: Forge.AudioSeconds = mtSec;',
        'const liveBpm: Live.TempoBpm = Live.asTempoBpm(128);',
        'const mtBpm: Multitrack.TempoBpm = liveBpm;',
        'const waveSr: Wave.SampleRateHz = Wave.asSampleRateHz(48000);',
        'const coreSamples: Core.SampleCount = Core.secondsToSamples(forgeSec, waveSr);',
        'void psyHz; void mtBpm; void coreSamples;',
        '',
        '// Negative checks: cross-room unit swaps and raw numbers MUST still fail compile-time:',
        '// @ts-expect-error raw number is not FrequencyHz',
        'const badRaw: Nodal.FrequencyHz = 440;',
        '// @ts-expect-error Cents from Melodic cannot pass as FrequencyHz to Nodal',
        'Nodal.modalFrequencyHz(melodicCents, nodalRatio);',
        '// @ts-expect-error Milliseconds from Wave cannot pass as AudioSeconds to Core',
        'Core.secondsToSamples(Wave.asMilliseconds(500), waveSr);',
        '// @ts-expect-error TempoBpm from Live cannot pass as Decibels to Multitrack',
        'const badDb: Multitrack.Decibels = liveBpm;',
        'void badRaw; void badDb;',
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
        include: [probeFile],
      })
    );

    const res = spawnSync(tscBin, ['--noEmit', '-p', tmpTsConfig], { encoding: 'utf8' });
    assert.equal(
      res.status,
      0,
      `Cross-room branded unit probe failed:\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
