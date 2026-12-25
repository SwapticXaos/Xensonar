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
  readVoiceAndRfl,
  readDjMixStage,
  readLiveDrumBodies,
  readDrumScheduler,
} = require('./helpers/load_section.cjs');

function loadLiveRoomContractsRuntime() {
  const code = compileOne(path.join(ROOT, 'src/ts/live/liveRoomContracts.ts'));
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(code, sandbox, { filename: 'liveRoomContracts.ts' });
  assert.ok(sandbox.__XenLiveRoomContracts, 'liveRoomContracts.ts must publish globalThis.__XenLiveRoomContracts');
  return sandbox.__XenLiveRoomContracts;
}

test('Live Room TypeScript project (tsconfig.live.json) passes tsc --noEmit with zero errors', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  assert.ok(fs.existsSync(tscBin), 'local typescript compiler must be installed');
  const res = spawnSync(tscBin, ['--noEmit', '-p', path.join(ROOT, 'tsconfig.live.json')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(res.status, 0, `tsc --noEmit failed:\n${res.stdout}\n${res.stderr}`);
});

test('Live Room semantic branded units reject raw numbers and sixteenth/beat/second/dB/cents swaps at compile time', () => {
  const tscBin = [path.join(ROOT, 'tools/slim/node_modules/.bin/tsc'), path.join(ROOT, 'node_modules/.bin/tsc')].find((p) => fs.existsSync(p)) || '';
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-live-ts-neg-'));
  try {
    const contractsPath = path.join(ROOT, 'src/ts/live/liveRoomContracts').replace(/\\/g, '/');
    const negFile = path.join(tmpDir, 'negative_units.ts');
    fs.writeFileSync(
      negFile,
      [
        `import { sixteenthsToBeats, beatsToSeconds, secondsToBeats, clampDrumEchoDelaySec, centsToRatio, dbToLinear, asSixteenthIndex, asBeatPosition, asAudioSeconds, asTempoBpm, asCents, asDecibels, asFrequencyHz } from '${contractsPath}';`,
        `const steps = asSixteenthIndex(16);`,
        `const beat = asBeatPosition(4);`,
        `const sec = asAudioSeconds(2);`,
        `const bpm = asTempoBpm(120);`,
        `const cents = asCents(1200);`,
        `const db = asDecibels(-6);`,
        `const hz = asFrequencyHz(440);`,
        `// @ts-expect-error raw number must not be accepted as SixteenthIndex`,
        `sixteenthsToBeats(16);`,
        `// @ts-expect-error BeatPosition must not be accepted as SixteenthIndex`,
        `sixteenthsToBeats(beat);`,
        `// @ts-expect-error AudioSeconds must not be accepted as BeatPosition`,
        `beatsToSeconds(sec, bpm);`,
        `// @ts-expect-error BeatPosition must not be accepted as AudioSeconds`,
        `secondsToBeats(beat, bpm);`,
        `// @ts-expect-error BeatPosition must not be accepted as AudioSeconds in DUB03 delay clamp`,
        `clampDrumEchoDelaySec(beat);`,
        `// @ts-expect-error FrequencyHz must not be accepted as Cents`,
        `centsToRatio(hz);`,
        `// @ts-expect-error Cents must not be accepted as Decibels`,
        `dbToLinear(cents);`,
        `// Valid branded conversions must compile cleanly:`,
        `const okBeats = sixteenthsToBeats(steps);`,
        `const okSec = beatsToSeconds(okBeats, bpm);`,
        `const okFromSec = secondsToBeats(sec, bpm);`,
        `const okDelay = clampDrumEchoDelaySec(okSec);`,
        `const okRatio = centsToRatio(cents);`,
        `const okLin = dbToLinear(db);`,
        `void [okFromSec, okDelay, okRatio, okLin];`,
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
      `Live Room branded unit negative test failed (expected every @ts-expect-error to fire):\n${res.stdout}\n${res.stderr}`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('__XenLiveRoomContracts tempo/beat/DUB03 math and tempo-segment/drum/deck/route/EQ validators work accurately', () => {
  const C = loadLiveRoomContractsRuntime();
  assert.equal(C.version, 'live-room-contracts-v1');
  assert.equal(C.LIVE_DRUM_ECHO_MAX_SEC, 3.9);
  assert.equal(C.LIVE_F52_EQ_POINTS, 360);
  assert.equal(C.LIVE_MAX_TEMPO_SEGMENTS, 64);

  // Sixteenth -> Beat -> Second math (16 sixteenths = 4 beats = 2 s at 120 BPM)
  const bpm = C.asTempoBpm(120);
  const beats = C.sixteenthsToBeats(C.asSixteenthIndex(16));
  assert.equal(beats, 4);
  assert.equal(C.beatsToSeconds(beats, bpm), 2);
  assert.equal(C.secondsToBeats(C.asAudioSeconds(2), bpm), 4);

  // Ramp BPM clamp [40, 240] matches liveTempoMap.js
  assert.equal(C.asRampBpm(10), 40);
  assert.equal(C.asRampBpm(400), 240);

  // DUB03 delay cap <= 3.9 s
  assert.equal(C.clampDrumEchoDelaySec(C.asAudioSeconds(12)), 3.9);
  assert.equal(C.clampDrumEchoDelaySec(C.asAudioSeconds(0.5)), 0.5);

  // Tempo segment validation
  assert.equal(
    C.validateTempoMapSegment({ t0: 0, b0: 0, f: 120, k: 2, t1: 4, b1: 8, to: 136 }).ok,
    true
  );
  assert.equal(
    C.validateTempoMapSegment({ t0: 5, b0: 0, f: 120, k: 0, t1: 2, b1: 4, to: 120 }).ok,
    false
  );

  // Drum step event validation
  assert.equal(C.validateDrumStepEvent({ lane: 'kick', timeSec: 0.5, velocity: 0.9, probability: 1 }).ok, true);
  assert.equal(C.validateDrumStepEvent({ lane: 'invalid', timeSec: 0.5 }).ok, false);

  // Deck & Voice route validation
  assert.equal(C.validateLiveDeckState({ id: 'mat-1', gain: 1, pan: -0.5, nudgeSixteenths: 0.25 }).ok, true);
  assert.equal(C.validateLiveDeckState({ id: 'mat-1', pan: 2 }).ok, false);
  assert.equal(C.validateVoiceRouteState({ lane: 'rfl', mix: 1, pan: 0, pitchCents: 1200 }).ok, true);
  assert.equal(C.validateVoiceRouteState({ lane: 'rfl', pitchCents: 9999 }).ok, false);

  // F52 360-point EQ curve validation
  assert.equal(C.validateF52EqCurve(new Array(360).fill(0)).ok, true);
  assert.equal(C.validateF52EqCurve(new Array(120).fill(0)).ok, false);
});

test('Live Room split modules assemble cleanly and liveTempoMap segments satisfy validateTempoMapSegment', () => {
  const C = loadLiveRoomContractsRuntime();

  // Live parity with real src/rhythm/liveTempoMap.js
  const tempoSrc = fs.readFileSync(path.join(ROOT, 'src/rhythm/liveTempoMap.js'), 'utf8');
  const ctx = { currentTime: 1.0, state: 'running' };
  const box = { Math, Set, Object, Number };
  vm.runInNewContext(tempoSrc + '\nthis.tempo = __XenLiveTempo;', box);
  box.tempo.sync(120, ctx);
  box.tempo.request(140, 8, () => {});
  box.tempo.begin(8); // beat 2
  const warp = box.tempo.clockWarp(48000);
  assert.ok(warp && warp.segs.length === 1, 'liveTempoMap should emit 1 active tempo ramp segment');
  const segRes = C.validateTempoMapSegment(warp.segs[0]);
  assert.equal(segRes.ok, true, `Real liveTempoMap segment failed contract validation: ${segRes.reason}`);

  // Verify all 5 split Live Room pairs parse cleanly as valid JS
  assert.doesNotThrow(() => new vm.Script(readDjMixStage(), { filename: 'dj-mix-stage.js' }));
  assert.doesNotThrow(() => new vm.Script(readVoiceAndRfl(), { filename: 'voice-and-rfl.js' }));
  assert.doesNotThrow(() => new vm.Script(readLiveDrumBodies(), { filename: 'live-drum-bodies.js' }));
  assert.doesNotThrow(() => new vm.Script(readDrumScheduler(), { filename: 'drum-scheduler.js' }));
});
