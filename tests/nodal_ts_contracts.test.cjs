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
const {
  readNodalAudioRuntime,
  readMyzel,
  readNodalRoom,
} = require('./helpers/load_section.cjs');

function loadNodalContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/nodal/nodalContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'nodalContracts.ts' });
  assert.ok(sandbox.__XenNodalContracts, 'nodalContracts.ts must publish globalThis.__XenNodalContracts');
  return sandbox.__XenNodalContracts;
}

test('Nodal Center TypeScript project (tsconfig.nodal.json) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.nodal.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Nodal semantic branded units reject raw numbers and Hz/cents/ratio/cost swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-nodal-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/nodal/nodalContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { centsToRatio, ratioToCents, modalFrequencyHz, periodWrapCents, asFrequencyHz, asCents, asPitchRatio, asDspCostUnits } from '${contractsPath}';`,
        `const hz = asFrequencyHz(220);`,
        `const cents = asCents(701.955);`,
        `const ratio = asPitchRatio(1.5);`,
        `const cost = asDspCostUnits(2.5);`,
        `const period = asCents(1901.955);`,
        `// @ts-expect-error raw number must not be accepted as Cents`,
        `centsToRatio(700);`,
        `// @ts-expect-error FrequencyHz must not be accepted as Cents`,
        `centsToRatio(hz);`,
        `// @ts-expect-error Cents must not be accepted as PitchRatio`,
        `ratioToCents(cents);`,
        `// @ts-expect-error DspCostUnits must not be accepted as PitchRatio`,
        `ratioToCents(cost);`,
        `// @ts-expect-error PitchRatio and FrequencyHz swapped in modalFrequencyHz`,
        `modalFrequencyHz(ratio, hz);`,
        `// @ts-expect-error FrequencyHz must not be accepted as Cents in periodWrapCents`,
        `periodWrapCents(hz, period);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okRatio = centsToRatio(cents);`,
        `const okCents = ratioToCents(ratio);`,
        `const okModal = modalFrequencyHz(hz, okRatio);`,
        `const okWrap = periodWrapCents(okCents, period);`,
        `void [okModal, okWrap];`,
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
      `Nodal branded unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenNodalContracts microtonal pitch math and admission/node/Scala/plan validators work accurately', () => {
  const C = loadNodalContractsRuntime();
  assert.equal(C.version, 'nodal-contracts-v1');
  assert.equal(C.NODAL_WORKLET_NAME, 'xensonar-nodal-instrument-v1');

  // Octave & Bohlen-Pierce (3/1 tritave ≈ 1901.955 cents) pitch math
  const octRatio = C.centsToRatio(C.asCents(1200));
  assert.ok(Math.abs(octRatio - 2) < 1e-9);
  const bpCents = C.ratioToCents(C.asPitchRatio(3));
  assert.ok(Math.abs(bpCents - 1901.9550008653874) < 1e-6);

  const modal = C.modalFrequencyHz(C.asFrequencyHz(220), C.asPitchRatio(1.5));
  assert.ok(Math.abs(modal - 330) < 1e-9);

  // Non-octave period wrap (Bohlen-Pierce tritave)
  const wrapped = C.periodWrapCents(C.asCents(bpCents + 146.3), C.asCents(bpCents));
  assert.ok(Math.abs(wrapped - 146.3) < 1e-6);
  const wrappedNeg = C.periodWrapCents(C.asCents(-100), C.asCents(bpCents));
  assert.ok(Math.abs(wrappedNeg - (bpCents - 100)) < 1e-6);

  // Admission request validator
  assert.equal(
    C.validateNodalAdmissionRequest({ activeVoices: 2, maxVoices: 8, activeCost: 3, maxCost: 10, cost: 2 }).ok,
    true
  );
  assert.equal(
    C.validateNodalAdmissionRequest({ activeVoices: 8, maxVoices: 8, activeCost: 3, maxCost: 10, cost: 1 }).reason,
    'dsp-budget'
  );
  assert.equal(
    C.validateNodalAdmissionRequest({ activeVoices: 1, maxVoices: 8, activeCost: 9, maxCost: 10, cost: 2 }).reason,
    'dsp-budget'
  );

  // Node spec & prepared plan validators
  assert.equal(C.validateNodalNodeSpec({ hz: 440, decaySec: 1.5, gain: 0.8 }).ok, true);
  assert.equal(C.validateNodalNodeSpec({ hz: 5, decaySec: 1.5 }).ok, false);
  assert.equal(C.validateNodalPreparedPlan({ nodes: [{ hz: 220 }, { hz: 330 }] }).ok, true);
  assert.equal(C.validateNodalPreparedPlan({ nodes: [] }).ok, false);

  // Scala grid validator (accepts non-octave Bohlen-Pierce period)
  assert.equal(
    C.validateScalaGridSpec({ periodCents: bpCents, stepCents: [0, 146.3, 292.6, 585.2, 1463.0] }).ok,
    true
  );
  assert.equal(
    C.validateScalaGridSpec({ periodCents: 1200, stepCents: [0, 700, 500] }).ok,
    false
  );
});

test('Nodal split modules assemble cleanly and createNodalAdmissionGate matches validateNodalAdmissionRequest', () => {
  const C = loadNodalContractsRuntime();

  // Live parity with real createNodalAdmissionGate() from 04b_live_player_and_admission.js
  const livePlayerSrc = fs.readFileSync(path.join(ROOT, 'src/nodal/04b_live_player_and_admission.js'), 'utf8');
  const gateEnd = livePlayerSrc.indexOf('\nfunction nodalPreparedWorkload(');
  assert.ok(gateEnd > 0, '04b_live_player_and_admission.js must define createNodalAdmissionGate before nodalPreparedWorkload');
  const gateFnSrc = livePlayerSrc.slice(0, gateEnd);
  const sandbox = { Math, Number, Object, Set, Map };
  vm.runInNewContext(`${gateFnSrc}\nthis.createNodalAdmissionGate = createNodalAdmissionGate;`, sandbox);

  let releasedCount = 0;
  const gate = sandbox.createNodalAdmissionGate({
    maxVoices: 3,
    maxCost: 5,
    acquire: () => ({ release: () => { releasedCount++; } }),
  });

  // First voice (activeVoices=0, activeCost=0, cost=2.5): both contract and live gate admit
  assert.equal(
    C.validateNodalAdmissionRequest({ activeVoices: 0, maxVoices: 3, activeCost: 0, maxCost: 5, cost: 2.5 }).ok,
    true
  );
  const t1 = gate.tryAcquire(0, 0, 2.5, 'live');
  assert.ok(t1 && typeof t1.release === 'function');
  assert.equal(gate.reason, null);

  // Second voice (activeVoices=1, activeCost=2.5, cost=3.0 -> 5.5 > 5): both contract and live gate deny with dsp-budget
  assert.equal(
    C.validateNodalAdmissionRequest({ activeVoices: 1, maxVoices: 3, activeCost: 2.5, maxCost: 5, cost: 3.0 }).reason,
    'dsp-budget'
  );
  const t2 = gate.tryAcquire(1, 2.5, 3.0, 'live');
  assert.equal(t2, null);
  assert.equal(gate.reason, 'dsp-budget');

  // Voice-cap denial (activeVoices=3 >= maxVoices=3): both contract and live gate deny with dsp-budget
  assert.equal(
    C.validateNodalAdmissionRequest({ activeVoices: 3, maxVoices: 3, activeCost: 1, maxCost: 5, cost: 1 }).reason,
    'dsp-budget'
  );
  const t3 = gate.tryAcquire(3, 1, 1, 'live');
  assert.equal(t3, null);
  assert.equal(gate.reason, 'dsp-budget');

  // Releasing t1 invokes underlying ticket release exactly once
  t1.release();
  t1.release();
  assert.equal(releasedCount, 1);

  // Verify Nodal & Myzel split bundles parse cleanly and retain key symbols
  const audioRuntime = readNodalAudioRuntime();
  assert.doesNotThrow(() => new vm.Script(audioRuntime, { filename: 'nodal-audio-runtime.js' }));
  assert.match(audioRuntime, /xensonar-nodal-instrument-v1/);
  assert.match(audioRuntime, /\bfunction\s+createNodalLiveRuntime\b/);

  const myzel = readMyzel();
  assert.doesNotThrow(() => new vm.Script(myzel, { filename: 'myzel.js' }));
  assert.match(myzel, /\bfunction\s+__xenScalaParse\b/);

  const room = readNodalRoom();
  assert.doesNotThrow(() => new vm.Script(room, { filename: 'nodal-room.js' }));
  assert.match(room, /\bfunction\s+NodalSoundDesigner\b/);
});
