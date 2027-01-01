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
  const sandbox = { Math, Number, String, Object, Map, Array, Date };
  vm.runInNewContext(code, sandbox, { filename: 'units.ts' });
  assert.ok(sandbox.__XenTs_units, 'units.ts must compile to __XenTs_units');
  return sandbox.__XenTs_units;
}

test('BDAR-D1a core/units.ts runtime constructors, fail-safe -144 dB silence fallback, and dimensional converters', () => {
  const u = loadCoreUnitsRuntime();
  assert.equal(u.XEN_UNITS_VERSION, 'xen-core-units-v1');
  assert.equal(u.asFrequencyHz(440), 440);
  assert.equal(u.asFrequencyHz(Number.NaN, 220), 220);
  assert.equal(u.asFrequencyHz(-50), u.XEN_MIN_HZ);
  assert.equal(u.asSampleRateHz(48000), 48000);
  assert.equal(u.asSampleRateHz(0, 44100), 44100);
  assert.equal(u.asNormalizedUnit(1.5), 1);
  assert.equal(u.asBipolarUnit(-2), -1);

  // D1a Audio-Safety: invalid/NaN dB fails safe to silence (-144 dB), never full-scale 0 dB
  assert.equal(u.asDecibels(Number.NaN), -144);
  assert.equal(u.asDecibels(Number.POSITIVE_INFINITY), -144);
  assert.equal(u.asDecibels(-200), -144);
  assert.equal(u.dbToLinear(u.asDecibels(-144)), 0);
  assert.ok(u.dbToLinear(u.asDecibels(-120)) > 0);
  assert.ok(Math.abs(u.dbToLinear(u.asDecibels(0)) - 1) < 1e-12);
  assert.ok(Math.abs(u.dbToLinear(u.asDecibels(-6.0205999)) - 0.5) < 1e-5);
  assert.ok(Math.abs(u.linearToDb(1) - 0) < 1e-12);
  assert.equal(u.linearToDb(0), -144);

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

test('BDAR-D1a shared physical units interoperate across rooms while distinct entities (Melodic vs Multitrack TrackId) and unit swaps fail compile time', () => {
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
        '// Positive cross-room handoffs:',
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
        '// Negative checks: cross-room unit swaps, raw numbers, and distinct entity TrackIds MUST fail:',
        '// @ts-expect-error raw number is not FrequencyHz',
        'const badRaw: Nodal.FrequencyHz = 440;',
        '// @ts-expect-error Cents from Melodic cannot pass as FrequencyHz to Nodal',
        'Nodal.modalFrequencyHz(melodicCents, nodalRatio);',
        '// @ts-expect-error Milliseconds from Wave cannot pass as AudioSeconds to Core',
        'Core.secondsToSamples(Wave.asMilliseconds(500), waveSr);',
        '// @ts-expect-error TempoBpm from Live cannot pass as Decibels to Multitrack',
        'const badDb: Multitrack.Decibels = liveBpm;',
        '// @ts-expect-error Melodic TrackId is NOT assignable to Multitrack TrackId',
        'const badMtTrack: Multitrack.TrackId = Melodic.asTrackId("mel-1");',
        '// @ts-expect-error Multitrack TrackId is NOT assignable to Melodic TrackId',
        'const badMelTrack: Melodic.TrackId = Multitrack.asTrackId("mt-1");',
        'void badRaw; void badDb; void badMtTrack; void badMelTrack;',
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

test('BDAR-D2a Boundary Shadow Ledger caps at 64 entries and Nodal admission gate records zero differential drift', () => {
  const unitsCode = compileOne(path.join(ROOT, 'src/ts/core/units.ts'));
  const nodalContractsCode = compileOne(path.join(ROOT, 'src/ts/nodal/nodalContracts.ts'));
  const nodalAdmSrc = fs.readFileSync(path.join(ROOT, 'src/nodal/04b_live_player_and_admission.js'), 'utf8');
  const gateFnEnd = nodalAdmSrc.indexOf('\n// Cold diagnostics only:');
  assert.ok(gateFnEnd > 0);

  const box = { Math, Number, String, Object, Map, Array, Date, globalThis: {} };
  box.globalThis = box;
  vm.runInNewContext(unitsCode + '\n' + nodalContractsCode + '\n' + nodalAdmSrc.slice(0, gateFnEnd), box);

  const u = box.__XenTs_units;
  u.resetBoundaryShadowForTests();

  // Exercise real createNodalAdmissionGate with valid & invalid requests
  const gate = box.createNodalAdmissionGate({
    maxVoices: 4,
    maxCost: 6,
    acquire: () => ({ release() {} }),
  });
  assert.ok(gate.tryAcquire(0, 0, 2, 'live'));
  assert.equal(gate.tryAcquire(4, 0, 1, 'live'), null);
  assert.equal(gate.tryAcquire(1, 5.5, 1, 'live'), null);
  assert.equal(gate.tryAcquire(1, 1, 0, 'live'), null);
  assert.equal(gate.tryAcquire(-1, 0, 1, 'live'), null);

  let snap = u.snapshotBoundaryShadow();
  assert.equal(snap.byBoundary['nodal.admission'].checked, 5);
  assert.equal(snap.byBoundary['nodal.admission'].mismatches, 0);
  assert.equal(snap.recent.length, 0);

  // Verify bounded 64-entry mismatch ring buffer
  for (let i = 0; i < 80; i++) {
    u.recordBoundaryShadow('test.ring', { ok: false, reason: `err-${i}` });
  }
  snap = u.snapshotBoundaryShadow();
  assert.equal(snap.byBoundary['test.ring'].mismatches, 80);
  assert.equal(snap.recent.length, 64);
  assert.equal(snap.recent[0].reason, 'err-16');
  assert.equal(snap.recent[63].reason, 'err-79');

  // Verify ALL 7 rooms (Nodal, Multitrack, Wave, Live, PsyLab, Melodic, Forge) are wired on Stage C2/C3
  for (const [rel, marker] of [
    ['src/nodal/04b_live_player_and_admission.js', "recordBoundaryShadow('nodal.admission'"],
    ['src/post-oct/032-xen-room-multitrack.js', "recordBoundaryShadow('multitrack.project.load'"],
    ['src/post-oct/032-xen-room-multitrack.js', "recordBoundaryShadow('multitrack.inbox.consume'"],
    ['src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js', "recordBoundaryShadow('wave.transfer.multitrack'"],
    ['src/rhythm/liveTempoMap.js', "'live.tempo.segment'"],
    ['src/post-oct/034-xen-room-psylab.js', "recordBoundaryShadow('psylab.store.save'"],
    ['src/rooms/06b_canonical_room_shell_and_transfers.js', "'melodic.wheel.handoff'"],
    ['src/forge/hybrid/06_job_capture.js', "recordBoundaryShadow('forge.workbench.params'"],
  ]) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(src.includes(marker), `${rel} must wire D2 Shadow Validation (${marker})`);
  }

  // Exercise real Live Room tempo map segment push under Shadow Validation (zero drift)
  const liveContractsCode = compileOne(path.join(ROOT, 'src/ts/live/liveRoomContracts.ts'));
  const liveTempoSrc = fs.readFileSync(path.join(ROOT, 'src/rhythm/liveTempoMap.js'), 'utf8');
  const liveBox = { Math, Number, String, Object, Map, Set, Array, Date, globalThis: {} };
  liveBox.globalThis = liveBox;
  vm.runInNewContext(unitsCode + '\n' + liveContractsCode + '\n' + liveTempoSrc + '\nglobalThis.__T = __XenLiveTempo;', liveBox);
  liveBox.__XenTs_units.resetBoundaryShadowForTests();
  const fakeCtx = { currentTime: 1.0, state: 'running' };
  liveBox.__T.sync(120, fakeCtx);
  assert.equal(liveBox.__T.request(140, 4, () => {}), true);
  assert.equal(liveBox.__T.begin(8), true);
  const liveSnap = liveBox.__XenTs_units.snapshotBoundaryShadow();
  assert.equal(liveSnap.byBoundary['live.tempo.segment'].checked, 1);
  assert.equal(liveSnap.byBoundary['live.tempo.segment'].mismatches, 0);
});

test('BDAR-D2c live runtime Shadow Validation executes real JS boundaries across remaining 5 rooms (7/7 total) with zero drift', async () => {
  const unitsCode = compileOne(path.join(ROOT, 'src/ts/core/units.ts'));

  // 1) Multitrack: execute real blankProject + sanitize + inbox items against multitrackContracts.ts
  {
    const mtContractsCode = compileOne(path.join(ROOT, 'src/ts/multitrack/multitrackContracts.ts'));
    const mtDspSrc = fs.readFileSync(
      path.join(ROOT, 'src/post-oct/032-xen-room-multitrack-dsp.js'),
      'utf8'
    );
    const bodyStart = mtDspSrc.indexOf("const DB='xensonar-multitrack-v1'");
    const bodyEnd = mtDspSrc.indexOf('\nfunction sanitize(', bodyStart);
    const sanitizeEnd = mtDspSrc.indexOf('\nfunction ', bodyEnd + 18);
    assert.ok(bodyStart > 0 && bodyEnd > bodyStart && sanitizeEnd > bodyEnd);

    const box = { Math, Number, String, Object, Map, Set, Array, Date, RegExp, globalThis: {} };
    box.globalThis = box;
    vm.runInNewContext(
      unitsCode +
        '\n' +
        mtContractsCode +
        '\n' +
        mtDspSrc.slice(bodyStart, sanitizeEnd) +
        '\nglobalThis.__blankProject = blankProject; globalThis.__sanitize = sanitize;',
      box
    );
    box.__XenTs_units.resetBoundaryShadowForTests();
    const blank = box.__blankProject(120);
    const cleaned = box.__sanitize(blank, 120);
    box.__XenTs_units.recordBoundaryShadow(
      'multitrack.project.load',
      box.__XenMultitrackContracts.validateMultitrackProject(cleaned)
    );
    box.__XenTs_units.recordBoundaryShadow(
      'multitrack.inbox.consume',
      box.__XenMultitrackContracts.validateInboxItem({
        materialId: 'mat-wave-01',
        name: 'Wave Bounce',
        startBeat: 0,
        sourceBpm: 120,
      })
    );
    const snap = box.__XenTs_units.snapshotBoundaryShadow();
    assert.equal(snap.byBoundary['multitrack.project.load'].checked, 1);
    assert.equal(snap.byBoundary['multitrack.project.load'].mismatches, 0, JSON.stringify(snap.recent));
    assert.equal(snap.byBoundary['multitrack.inbox.consume'].checked, 1);
    assert.equal(snap.byBoundary['multitrack.inbox.consume'].mismatches, 0, JSON.stringify(snap.recent));
  }

  // 2) Wave Editor: execute assertWaveChannelIntegrity on real stereo Float32Array render buffers
  {
    const waveContractsCode = compileOne(path.join(ROOT, 'src/ts/wave/waveContracts.ts'));
    const box = { Math, Number, String, Object, Map, Array, Date, Float32Array, globalThis: {} };
    box.globalThis = box;
    vm.runInNewContext(unitsCode + '\n' + waveContractsCode, box);
    box.__XenTs_units.resetBoundaryShadowForTests();
    const L = new Float32Array(256);
    const R = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      L[i] = Math.sin((2 * Math.PI * i) / 64) * 0.5;
      R[i] = Math.cos((2 * Math.PI * i) / 64) * 0.5;
    }
    box.__XenTs_units.recordBoundaryShadow(
      'wave.transfer.multitrack',
      box.__XenWaveContracts.assertWaveChannelIntegrity([L, R], 256)
    );
    const snap = box.__XenTs_units.snapshotBoundaryShadow();
    assert.equal(snap.byBoundary['wave.transfer.multitrack'].checked, 1);
    assert.equal(snap.byBoundary['wave.transfer.multitrack'].mismatches, 0, JSON.stringify(snap.recent));
    // Also verify NaN corruption is caught cleanly by the contract
    const bad = new Float32Array(256);
    bad[42] = Number.NaN;
    assert.equal(box.__XenWaveContracts.assertWaveChannelIntegrity([L, bad], 256).ok, false);
  }

  // 3) PsyLab: execute real saveStore() across ALL 14 real FACTORY patches against psylabContracts.ts
  {
    const psyContractsCode = compileOne(path.join(ROOT, 'src/ts/psylab/psylabContracts.ts'));
    const psyPatchMathCode = compileOne(path.join(ROOT, 'src/ts/psylab/psylabPatchAndParamMath.ts'));
    const psySrc = fs.readFileSync(path.join(ROOT, 'src/post-oct/034-xen-room-psylab.js'), 'utf8');
    const paramsSlice = psySrc.slice(
      psySrc.indexOf('const clamp='),
      psySrc.indexOf('/* Pitch comes from the Main Room grid')
    );
    const factorySlice = psySrc.slice(
      psySrc.indexOf('const FACTORY='),
      psySrc.indexOf('\n/* ---------- ROOM5-08')
    );
    const stored = new Map();
    const box = {
      Math,
      Number,
      String,
      Object,
      Map,
      Set,
      Array,
      Date,
      JSON,
      STORE_KEY: 'xen-psylab-test',
      FORMAT: 'xensonar.psylab',
      VERSION: 1,
      localStorage: {
        getItem: (k) => stored.get(k) ?? null,
        setItem: (k, v) => stored.set(k, v),
      },
      globalThis: {},
    };
    box.globalThis = box;
    vm.runInNewContext(
      unitsCode +
        '\n' +
        psyContractsCode +
        '\n' +
        psyPatchMathCode +
        '\n' +
        paramsSlice +
        '\n' +
        factorySlice +
        '\nglobalThis.__FACTORY = FACTORY; globalThis.__saveStore = saveStore; globalThis.__RANGES = RANGES;',
      box
    );
    box.__XenTs_units.resetBoundaryShadowForTests();
    assert.ok(box.__FACTORY.length >= 14, 'PsyLab must expose all factory patches');
    for (const p of box.__FACTORY) {
      assert.equal(
        box.__saveStore({
          working: p,
          user: [],
          hold: false,
          snap: true,
          bounceSec: 8,
          orient: 'live',
          flip: false,
          mirror: false,
          large: false,
          log: false,
          edges: true,
          oct: 0,
          metro: { bpm: 108, beats: 4, vol: 0.5 },
          collapsed: {},
        }),
        true
      );
      assert.equal(
        box.__XenPsyLabContracts.validatePsyPatch(p, box.__RANGES).ok,
        true,
        `PsyLab factory patch "${p.name}" must pass range-checked contract`
      );
    }
    const snap = box.__XenTs_units.snapshotBoundaryShadow();
    assert.equal(snap.byBoundary['psylab.store.save'].checked, box.__FACTORY.length);
    assert.equal(snap.byBoundary['psylab.store.save'].mismatches, 0, JSON.stringify(snap.recent));
  }

  // 4) Melodic Loop: execute real __xenApplyWheelMelodicHandoff against melodicContracts.ts
  {
    const melodicContractsCode = compileOne(path.join(ROOT, 'src/ts/melodic/melodicContracts.ts'));
    const roomsSrc = fs.readFileSync(
      path.join(ROOT, 'src/rooms/06b_canonical_room_shell_and_transfers.js'),
      'utf8'
    );
    const fnEnd = roomsSrc.indexOf('\nfunction ', 1);
    const fnSrc = fnEnd > 0 ? roomsSrc.slice(0, fnEnd) : roomsSrc.slice(0, 1500);
    const box = {
      Math,
      Number,
      String,
      Object,
      Map,
      Array,
      Date,
      $n: (c) => c,
      Bi: (v) => v || [],
      Di: (l) => l || [],
      $9e: async () => {},
      globalThis: {},
    };
    box.globalThis = box;
    vm.runInNewContext(unitsCode + '\n' + melodicContractsCode + '\n' + fnSrc, box);
    box.__XenTs_units.resetBoundaryShadowForTests();
    const ok = await box.__xenApplyWheelMelodicHandoff(
      {
        route: 'edit',
        name: 'Wheel test',
        candidate: {
          composer: {
            baseHz: 220,
            bpm: 108,
            bars: 2,
            beatsPerBar: 4,
            tuning: '12edo',
            notes: [],
            pitchSteps: [{ label: '1/1', hz: 220, ratio: 1, offsetCents: 0 }],
            tracks: [{ id: 'mel-t1', name: 'Lead', steps: 16, notes: [] }],
          },
          patternVariants: [],
          patternLinks: [],
        },
      },
      {
        patternVariantsRef: { current: [] },
        patternLinksRef: { current: [] },
        materialExport: { bars: 2, beatsPerBar: 4, bpm: 108 },
        setLoopComposer() {},
        setLoopPatternVariants() {},
        setLoopPatternLinks() {},
        setSelectedMelodicProjectId() {},
        setSelectedLoopNoteIds() {},
        setActiveWorkspace() {},
        applyLogicView() {},
        setMaterialExport() {},
        setStatus() {},
      }
    );
    assert.equal(ok, true);
    const snap = box.__XenTs_units.snapshotBoundaryShadow();
    assert.equal(snap.byBoundary['melodic.wheel.handoff'].checked, 1);
    assert.equal(snap.byBoundary['melodic.wheel.handoff'].mismatches, 0, JSON.stringify(snap.recent));
  }

  // 5) Spectral Forge: execute real __createF352JobCapture().inputs() against forgeContracts.ts
  {
    const forgeContractsCode = compileOne(path.join(ROOT, 'src/ts/forge/forgeContracts.ts'));
    const jobCapSrc = fs.readFileSync(path.join(ROOT, 'src/forge/hybrid/06_job_capture.js'), 'utf8');
    const box = {
      Math,
      Number,
      String,
      Object,
      Map,
      Array,
      Date,
      JSON,
      __createForgeCarrierCapture: () => ({ capture: () => ({ key: 'c0' }) }),
      __forgeRichActive: () => false,
      __ForgePassageImplant: { snapshot: () => ({ passageSource: null }) },
      globalThis: {},
    };
    box.globalThis = box;
    vm.runInNewContext(unitsCode + '\n' + forgeContractsCode + '\n' + jobCapSrc, box);
    box.__XenTs_units.resetBoundaryShadowForTests();
    const capture = box.__createF352JobCapture({
      pe: { getState: () => ({}) },
      Vt: { getSnapshot: () => ({ source: null }) },
      __F341Workbench: {
        getConfig: () => ({ params: { detune: 0, mix: 0.65, gestaltMode: 'phrase' } }),
        fingerprint: () => 'fp0',
      },
      __F352Session: { export: () => ({ enabled: false, amount: 0 }) },
      xR: () => ({}),
      __f333Signature: () => 's0',
      __f352Clone: (x) => x,
      __f352Freeze: (x) => x,
      Zp: () => 2,
      ph: {},
      __ForgeF33: { buildCarrierSupportPlan: () => ({}) },
      __f3565PitchSemis: () => 0,
      __f3565PitchSupport: () => ({}),
      sourceKey: () => 'src0',
      readTuning: () => ({}),
    });
    const key = capture.identity({
      spectralData: { melodicCarrier: null },
      renderVersion: 1,
      materialExport: { bars: 2, bpm: 108, beatsPerBar: 4 },
    });
    assert.equal(typeof key, 'string');
    const snap = box.__XenTs_units.snapshotBoundaryShadow();
    assert.equal(snap.byBoundary['forge.workbench.params'].checked, 1);
    assert.equal(snap.byBoundary['forge.workbench.params'].mismatches, 0, JSON.stringify(snap.recent));
  }
});
