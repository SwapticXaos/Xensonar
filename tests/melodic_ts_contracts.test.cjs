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
const { readCanonicalRoom } = require('./helpers/load_section.cjs');

function loadMelodicContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/melodic/melodicContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'melodicContracts.ts' });
  assert.ok(sandbox.__XenMelodicContracts, 'melodicContracts.ts must publish globalThis.__XenMelodicContracts');
  return sandbox.__XenMelodicContracts;
}

test('Melodic Loop TypeScript project (tsconfig.melodic.json) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.melodic.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Melodic Loop semantic branded units reject raw numbers and Hz/Ratio/Cents/Step/Seconds swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-melodic-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/melodic/melodicContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { resolveMicrotonalHz, stepsToSeconds, secondsToSteps, asBaseHz, asPitchRatio, asCents, asStepIndex, asTempoBpm, asAudioSeconds } from '${contractsPath}';`,
        `const hz = asBaseHz(220);`,
        `const ratio = asPitchRatio(1.5);`,
        `const cents = asCents(14);`,
        `const step = asStepIndex(8);`,
        `const bpm = asTempoBpm(120);`,
        `const sec = asAudioSeconds(1.0);`,
        `// @ts-expect-error raw number must not be accepted as FrequencyHz`,
        `resolveMicrotonalHz(220, ratio, cents);`,
        `// @ts-expect-error Cents must not be accepted as PitchRatio`,
        `resolveMicrotonalHz(hz, cents, cents);`,
        `// @ts-expect-error FrequencyHz must not be accepted as Cents`,
        `resolveMicrotonalHz(hz, ratio, hz);`,
        `// @ts-expect-error AudioSeconds must not be accepted as StepIndex`,
        `stepsToSeconds(sec, bpm);`,
        `// @ts-expect-error StepIndex must not be accepted as AudioSeconds`,
        `secondsToSteps(step, bpm);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okHz = resolveMicrotonalHz(hz, ratio, cents);`,
        `const okSec = stepsToSeconds(step, bpm, 4);`,
        `const okSteps = secondsToSteps(sec, bpm, 4);`,
        `void [okHz, okSec, okSteps];`,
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
      `Melodic branded unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenMelodicContracts microtonal pitch math, step/sec conversion, and composer/note/track/restore validators work accurately', () => {
  const C = loadMelodicContractsRuntime();
  assert.equal(C.version, 'melodic-contracts-v1');

  // Microtonal pitch resolution: 220 Hz * 3/2 * 2^(1200/1200) = 660 Hz
  const resolved = C.resolveMicrotonalHz(C.asBaseHz(220), C.asPitchRatio(1.5), C.asCents(1200));
  assert.ok(Math.abs(resolved - 660) < 1e-9);
  // Base Hz clamping matches canonical eF() [30, 1200]
  assert.equal(C.asBaseHz(5), 30);
  assert.equal(C.asBaseHz(5000), 1200);

  // Steps <-> Seconds at 120 BPM (4 steps/beat => 8 steps = 1.0 s)
  const bpm = C.asTempoBpm(120);
  assert.equal(C.stepsToSeconds(C.asStepIndex(8), bpm, 4), 1);
  assert.equal(C.secondsToSteps(C.asAudioSeconds(1), bpm, 4), 8);

  // Restore modes match P3.5
  assert.equal(C.validateRestoreMode('merge'), true);
  assert.equal(C.validateRestoreMode('replace'), true);
  assert.equal(C.validateRestoreMode('differential'), true);
  assert.equal(C.validateRestoreMode('overwrite'), false);

  // Composer / Track / Note / Transfer validation
  const validComposer = {
    baseHz: 220,
    bpm: 108,
    pitchSteps: [
      { ratio: 1, offsetCents: 0 },
      { ratio: 1.25, offsetCents: -2 },
      { hz: 330 },
    ],
    tracks: [
      {
        id: 't-1',
        gain: 0.9,
        pan: -0.25,
        notes: [
          { step: 0, duration: 2, pitchIndex: 0, velocity: 0.85 },
          { step: 4, len: 1, pitchIndex: 2, velocity: 0.7 },
        ],
      },
    ],
  };
  assert.equal(C.validateComposerSnapshot(validComposer).ok, true);
  assert.equal(
    C.validateForgeTransferRequest({ route: 'spectral', composer: validComposer }).ok,
    true
  );
  assert.equal(
    C.validateForgeTransferRequest({ route: 'unknown', composer: validComposer }).ok,
    false
  );
  assert.equal(
    C.validateComposerSnapshot({ ...validComposer, baseHz: 5 }).ok,
    false
  );
  assert.equal(
    C.validateComposerSnapshot({ ...validComposer, pitchSteps: [{ ratio: -1 }] }).ok,
    false
  );
  assert.equal(
    C.validateMelodicNote({ step: 0, duration: 0 }).ok,
    false
  );
  assert.equal(
    C.validateMelodicTrack({ id: 't-1', pan: 2 }).ok,
    false
  );
});

test('Melodic Loop split canonical room chunk parses cleanly and retains microtonal eF, Wheel handoff, and Forge transfer symbols', () => {
  const code = readCanonicalRoom();
  assert.doesNotThrow(() => new vm.Script(code, { filename: 'js-018-xen-room-canonical.js' }));
  assert.match(code, /\bfunction\s+eF\s*\(/);
  assert.match(code, /\basync\s+function\s+__xenApplyWheelMelodicHandoff\s*\(/);
  assert.match(code, /\bfunction\s+__f334CreateTransfer\s*\(/);
  assert.match(code, /\bfunction\s+eKe\s*\(/);
  assert.match(code, /return Object\.freeze\(\{\s*"?eKe"?\s*:\s*eKe\s*\}\)/);

  // Verify P3.5 restore modes align with __XenMelodicContracts.ML_RESTORE_MODES
  const restoreSrc = fs.readFileSync(path.join(ROOT, 'src/contracts/14_melodic_project_restore_plan.js'), 'utf8');
  const C = loadMelodicContractsRuntime();
  for (const mode of C.ML_RESTORE_MODES) {
    assert.ok(restoreSrc.includes(`'${mode}'`), `14_melodic_project_restore_plan.js must support mode '${mode}'`);
  }
});
