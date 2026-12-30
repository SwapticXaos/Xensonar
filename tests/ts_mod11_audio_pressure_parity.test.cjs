'use strict';
// TS-MOD-11 parity test: verifies src/ts/runtime/audioPressureMap.ts matches the
// legacy minified block from 01_instrument_state.js line 17 across issue reporting,
// event recording, pressure snapshots, high-water marks, adaptive bias, live 750ms cache,
// timeline merging, witness notes, and peak resets.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
// The one intended difference: the old list missed this action although the sample player counted it (test at the end).
const ADDED = 'rfl-sample-late-grain-dropped';
const withoutAdded = (value) => {
  const plain = JSON.parse(JSON.stringify(value, (key, v) => (key === ADDED && v === 0 ? undefined : v)));
  return Array.isArray(plain) ? plain.filter((v) => v !== ADDED) : plain;
};
const same = (a, b, msg) => assert.deepEqual(withoutAdded(b), JSON.parse(JSON.stringify(a)), msg);

function makeEnv() {
  let fakeNow = 1000;
  let fakeDate = 1700000000000;
  const events = [];
  const logs = [];
  const fakeWindow = {
    dispatchEvent(ev) { events.push(ev); },
  };
  class FakeCustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  }
  const fakeConsole = {
    info: (...args) => logs.push(['info', ...args]),
    warn: (...args) => logs.push(['warn', ...args]),
    error: (...args) => logs.push(['error', ...args]),
  };
  const globals = {
    Math,
    Array,
    Object,
    Number,
    String,
    Map,
    Error,
    JSON,
    Date: Object.assign(function () { return new Date(fakeDate); }, { now: () => fakeDate }),
    performance: { now: () => fakeNow },
    window: fakeWindow,
    globalThis: {},
    CustomEvent: FakeCustomEvent,
    console: fakeConsole,
  };
  globals.globalThis = globals;
  return {
    globals,
    events,
    logs,
    fakeWindow,
    setNow(ms) { fakeNow = ms; },
    setNativePressure(v) { globals.__xenNativeAudioPressure = v; },
  };
}

const legacyCode =
  fs.readFileSync(path.join(root, 'tests/fixtures/ts_mod11_legacy_audio_pressure_map.js'), 'utf8') +
  '\n;globalThis.L={lY,cY,uY,hr,aF,oF,Lz,ec,Bz,iF,hP,ug,Dz,Nz,sF,Oz,dY,ea,fr,__xenLivePressureBias750,gP,Wr,cF,Gz,Gd,fY,O0,gY,bY,yY,SY,vY,AY};';
const tsCode =
  execFileSync('node', [path.join(root, 'tools/ts_module.cjs'), path.join(root, 'src/ts/runtime/audioPressureMap.ts')]).toString() +
  '\n;__XenTs_audioPressureMap.installAudioPressureWindowHooks();globalThis.M=__XenTs_audioPressureMap;';

test('TS-MOD-11: runtime issue reporter & constants match legacy bit-for-bit', () => {
  const eL = makeEnv();
  const eM = makeEnv();
  vm.runInContext(legacyCode, vm.createContext(eL.globals));
  vm.runInContext(tsCode, vm.createContext(eM.globals));
  const L = eL.globals.L;
  const M = eM.globals.M;

  assert.equal(M.RUNTIME_ISSUE_EVENT, L.lY);
  same(L.aF, M.AUDIO_PRESSURE_SOURCES, 'sources');
  same(L.oF, M.AUDIO_PRESSURE_EVENT_KINDS, 'kinds');
  same(L.Lz, M.AUDIO_PRESSURE_ADAPTIVE_ACTIONS, 'actions');
  assert.equal(M.PRESSURE_BUCKET_MS, L.ec);
  assert.equal(M.PRESSURE_LIVE_BUCKETS, L.Bz);
  assert.equal(M.PRESSURE_HISTORY_BUCKETS, L.iF);
  assert.equal(M.PRESSURE_TIMELINE_WINDOW_MS, L.hP);

  assert.equal(M.formatRuntimeError(new Error('boom')), L.cY(new Error('boom')));
  assert.equal(M.formatRuntimeError('plain'), L.cY('plain'));
  assert.equal(M.formatRuntimeError({ k: 1 }), L.cY({ k: 1 }));

  L.hr('audio', 'test-err', new Error('fail'), { id: 1 });
  M.reportRuntimeError('audio', 'test-err', new Error('fail'), { id: 1 });
  L.uY({ domain: 'ui', code: 'warn-1', severity: 'warning', message: 'heads up' });
  M.reportRuntimeIssue({ domain: 'ui', code: 'warn-1', severity: 'warning', message: 'heads up' });
  same(eL.events, eM.events, 'dispatched CustomEvents');
  same(eL.logs, eM.logs, 'console logs');
});

test('TS-MOD-11: pressure buckets, snapshots, bias calibration, live750 cache & witness match legacy', () => {
  const eL = makeEnv();
  const eM = makeEnv();
  vm.runInContext(legacyCode, vm.createContext(eL.globals));
  vm.runInContext(tsCode, vm.createContext(eM.globals));
  const L = eL.globals.L;
  const M = eM.globals.M;

  eL.setNow(2000); eM.setNow(2000);
  L.ea('root-follow-material-grain', 'buffer-source-start', 120);
  M.recordAudioPressureEvent('root-follow-material-grain', 'buffer-source-start', 120);
  L.ea('root-follow-material-grain', 'gain-node-create', 40);
  M.recordAudioPressureEvent('root-follow-material-grain', 'gain-node-create', 40);
  L.ea('root-follow-material-grain', 'late-grain-dropped', 5);
  M.recordAudioPressureEvent('root-follow-material-grain', 'late-grain-dropped', 5);
  L.ea('scheduled-tone-oscillator', 'oscillator-start', 22);
  M.recordAudioPressureEvent('scheduled-tone-oscillator', 'oscillator-start', 22);
  L.ea('particle-synth-tone', 'voice-deferred', 6);
  M.recordAudioPressureEvent('particle-synth-tone', 'voice-deferred', 6);
  L.fr('root-follow-late-slice-resync', 2);
  M.recordAudioPressureAdaptiveAction('root-follow-late-slice-resync', 2);

  // Advance across bucket boundary to archive into history ring
  eL.setNow(2300); eM.setNow(2300);
  L.ea('resident-elastic-grain', 'async-sample-late-start', 3);
  M.recordAudioPressureEvent('resident-elastic-grain', 'async-sample-late-start', 3);

  eL.setNativePressure(0.35); eM.setNativePressure(0.35);

  same(L.Gd(750), M.readAudioPressureSnapshot(750), 'snapshot 750');
  same(L.Gd(2000), M.readAudioPressureSnapshot(2000), 'snapshot 2000');
  assert.equal(M.readLivePressureBias750(), L.__xenLivePressureBias750(), 'live pressure bias 750');
  assert.equal(M.computeEffectivePressureBias(M.readAudioPressureSnapshot(750)), L.fY(L.Gd(750)), 'effective bias');
  same(L.Gz(60000), M.readAudioPressureTimeline(60000), 'timeline');
  same(L.vY(), M.buildAudioPressureWitness(), 'witness');

  assert.equal(typeof eM.fakeWindow.__xensonarAudioPressureWitness, 'function');
  assert.equal(typeof eM.fakeWindow.__xensonarResetAudioPressurePeaks, 'function');

  // Verify reset symmetry
  L.SY();
  M.resetAudioPressurePeaks();
  same(L.gY(), M.readAudioPressureHighWaterMarks(), 'reset high water marks');
  same(L.bY(), M.readAudioPressureAdaptiveActions(), 'reset adaptive actions');
  same(L.Gd(750), M.readAudioPressureSnapshot(750), 'reset snapshot 750');
});

test('a dropped sample grain is forgotten when its time slot is used again', () => {
  const env = makeEnv();
  vm.runInContext(tsCode, vm.createContext(env.globals));
  const M = env.globals.M;
  const drops = () => M.readAudioPressureTimeline(60000).points.reduce((sum, p) => sum + (p.actions[ADDED] ?? 0), 0);
  M.recordAudioPressureAdaptiveAction(ADDED, 3);
  assert.equal(drops(), 3);
  env.setNow(1000 + M.PRESSURE_TIMELINE_WINDOW_MS + M.PRESSURE_BUCKET_MS * M.PRESSURE_LIVE_BUCKETS);
  M.recordAudioPressureAdaptiveAction(ADDED, 1);
  assert.equal(drops(), 1);
});
