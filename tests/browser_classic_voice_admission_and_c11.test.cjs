'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadVoiceAdmissionModule() {
  const { transformSync } = require('esbuild');
  const tsSrc = read('src/ts/runtime/voiceAdmission.ts');
  const { code } = transformSync(tsSrc, { loader: 'ts', format: 'cjs', target: 'es2022' });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', code);
  fn(mod.exports, require, mod);
  return mod.exports;
}

function loadClassicSynthEngine() {
  const src = read('src/audio/05a_classic_synth_engine.js');
  const box = { Math, Number, Array, Object, Uint32Array, globalThis: {} };
  box.globalThis = box;
  vm.runInNewContext(src + '\nglobalThis.__out = __XenClassicSynth;', box);
  return box.__out;
}

function loadCompoundLease() {
  const appSrc = read('src/01_app_runtime.js');
  const start = appSrc.indexOf('function __wave39CompoundLease(');
  const end = appSrc.indexOf('function __wave39Reserve(', start);
  assert.ok(start > 0 && end > start, '__wave39CompoundLease must exist in src/01_app_runtime.js');
  const box = { Math, Number };
  vm.runInNewContext(appSrc.slice(start, end) + '\nglobalThis.__fn = __wave39CompoundLease;', box);
  return box.__fn;
}

function loadHostR9() {
  const liveSrc = require('./helpers/load_section.cjs').readLiveVoiceRuntime();
  const classicSrc = read('src/audio/05a_classic_synth_engine.js');
  const startMatch = liveSrc.match(/const\s+PMe\s*=\s*256/);
  const start = startMatch ? startMatch.index : -1;
  const end = start >= 0 ? liveSrc.indexOf('function a9(', start) : -1;
  assert.ok(start > 0 && end > start, 'r9 host block must exist in src/audio/05_live_voice_runtime.js');
  const box = {
    Math, Number, Array, Map, Set, WeakMap, Uint8Array, Uint32Array, Float64Array, Float32Array,
    ArrayBuffer, SharedArrayBuffer, Atomics, Object, Promise, Error, RangeError, TypeError,
    bn: () => {},
    b6: () => () => {},
    $s: { TONE_COUNT: 5 },
    gn: { BASE_COUNT: 5, COLOR_COUNT: 6, DELAY_FRAMES: 40 },
    tk: 6,
    l1e: ['inactive', 'invalidTarget', 'targetPast', 'transport', 'quantumCap', 'invalidDemand', 'duplicateToken', 'units', 'voices', 'capacity'],
    c1e: ['missing', 'inactive', 'epoch', 'mismatch', 'past', 'underestimated', 'transport', 'exception'],
    u1e: ['end', 'cancel', 'rejection', 'fence'],
    LW: [0, 5, 10, 20, 50],
    n8: [-128, 0, 128, 512],
    Us: { Inactive: 0, InvalidTarget: 1, TargetPast: 2, Transport: 3, QuantumCap: 4, InvalidDemand: 5, DuplicateToken: 6, Units: 7, Voices: 8, Capacity: 9 },
    $c: { MissingReservation: 0, Inactive: 1, Epoch: 2, TargetMismatch: 3, TargetPast: 4, Underestimated: 5, Transport: 6, TransportException: 7 },
    sy: { End: 0, Cancel: 1, Rejection: 2, Fence: 3 },
    $2: class { constructor(names) { this.names = names; this.v = names.map(() => 0); } add(i) { this.v[i]++; } snapshot() { return Object.fromEntries(this.names.map((n, i) => [n, this.v[i]])); } },
    XA: class { observe() {} snapshot() { return {}; } },
    MMe: () => ({ audioWorklet: true, webAssembly: true, sharedArrayBuffer: false, crossOriginIsolated: false, sabFastPath: false }),
    __XenAvalanche: { admit: () => true },
    wMe: class { constructor(port, cap) { this.port = port; this.capacityRecords = cap; this.availableRecords = cap; } trySend() { return true; } destroy() {} },
    kMe: class {},
    CMe: () => new ArrayBuffer(16),
    window: { setTimeout, clearTimeout },
    setTimeout,
    clearTimeout,
    globalThis: {}
  };
  box.globalThis = box;
  vm.runInNewContext(classicSrc + '\n' + liveSrc.slice(start, end) + '\nglobalThis.__out = { PMe, IMe, EMe, TMe, LMe, BMe, DMe, r9, __XenClassicSynth };', box);
  return box.__out;
}

test('T8 worklet source parses cleanly and stays 100% synced with reformed Classic Synth engine, host r9, and 128-slot messagePool', () => {
  const workletFile = require('./helpers/load_section.cjs').readEntrophonBackend();
  const t8Match = workletFile.match(/const\s+T8\s*=\s*[\s\S]*?;\n(?=const\s+i9\b)/);
  assert.ok(t8Match, 'const T8 worklet source declaration must exist');
  const box = {};
  vm.runInNewContext(t8Match[0] + '\nglobalThis.__T8 = T8;', box);
  assert.equal(typeof box.__T8, 'string');
  assert.doesNotThrow(() => new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', 'currentFrame', '__xenHoldClock', box.__T8));

  assert.match(box.__T8, /var me=256,de=384;/);
  assert.match(box.__T8, /var E=64,V=32;/);
  assert.match(box.__T8, /var Ee=V,I=128,/);
  assert.match(box.__T8, /if\(\(o\[0\]&255\)===3\)return o\[5\]===1\?4:2;/);
  assert.match(box.__T8, /this\.reservations=new w\(q\(this\.profile,sampleRate\),this\.profile===1\?64:512\)/);
  assert.match(box.__T8, /this\.controlSteal=new Uint8Array\(64\)/);
  // T8.consume must generalize live-immediate & late-arrival catch-up across all Profile 1 Wave models
  assert.match(box.__T8, /isWave=this\.profile===1&&\(e\[0\]&255\)===3/);
  assert.match(box.__T8, /&&!\(!a&&isWave&&currentFrame-n<=Math\.round\(sampleRate\*\.12\)\)/);

  const liveSrc = require('./helpers/load_section.cjs').readLiveVoiceRuntime();
  assert.match(liveSrc, /const\s+PMe\s*=\s*256\s*,\s*IMe\s*=\s*384\s*,\s*nk\s*=\s*28\s*,\s*EMe\s*=\s*32;/);
  assert.match(liveSrc, /new\s+wMe\(\s*o\.port\s*,\s*128\s*\)/);

  const classicSrc = read('src/audio/05a_classic_synth_engine.js');
  assert.match(classicSrc, /CLEAN:\s*2,\s*GRADIENT:\s*4,\s*BODY:\s*2/);
  assert.match(classicSrc, /const QUANTUM_BUILD_CAP\s*=\s*32;/);

  const manifest = read('source-manifest.json');
  assert.ok(manifest.includes('"src/audio/05a_classic_synth_engine.js"'), '05a_classic_synth_engine.js must be registered in source-manifest.json');
});

test('__XenClassicSynth tiered gradient routing, timing, body budget, and calibrated costs', () => {
  const cs = loadClassicSynthEngine();
  const shapeOn = { enabled: true };
  const shapeOff = { enabled: false };

  // Primary partial (index 0) always gets full Model 1 gradient when gradient is enabled
  assert.equal(cs.shouldUseGradientModel(shapeOn, 0, 1.0), true);
  assert.equal(cs.shouldUseGradientModel(shapeOn, 0, 0.3), true);
  // Secondary high-prominence partial (>= 0.75) keeps Model 1 gradient
  assert.equal(cs.shouldUseGradientModel(shapeOn, 1, 0.8), true);
  // Secondary shimmer partials (< 0.75) drop to ultra-light Model 0 clean (2 units)
  assert.equal(cs.shouldUseGradientModel(shapeOn, 1, 0.52), false);
  assert.equal(cs.shouldUseGradientModel(shapeOn, 2, 0.34), false);
  // When gradient disabled, all partials use Model 0 clean
  assert.equal(cs.shouldUseGradientModel(shapeOff, 0, 1.0), false);

  // Calibrated record unit costs: Model 1 gradient = 4, Model 0 clean = 2, Model 2 body = 2
  const rGrad = new Uint32Array(64); rGrad[0] = 259; rGrad[5] = 1;
  const rClean = new Uint32Array(64); rClean[0] = 259; rClean[5] = 0;
  const rBody = new Uint32Array(64); rBody[0] = 259; rBody[5] = 2;
  assert.equal(cs.recordUnits(rGrad), 4);
  assert.equal(cs.recordUnits(rClean), 2);
  assert.equal(cs.recordUnits(rBody), 2);

  // Live zero-delay attack uses immediate=true and minimal lead; delayed shimmer uses adaptive non-SAB lead (>= 8ms)
  const fakeCtx = { currentTime: 2.0, sampleRate: 48000 };
  const liveAtk = cs.computeTiming(fakeCtx, 2.0, 0);
  assert.equal(liveAtk.immediate, true);
  assert.ok(liveAtk.startSec >= 2.002 && liveAtk.startSec <= 2.01);
  const delayedShimmer = cs.computeTiming(fakeCtx, 2.0, 0.005);
  assert.equal(delayedShimmer.immediate, false);
  assert.ok(delayedShimmer.startSec >= 2.008, 'delayed non-SAB partial must have >= 8ms lead to avoid worklet arrival race');

  // Direct live body exciter consolidated to max 2 voices (instead of 4)
  assert.equal(cs.bodyVoiceBudget(1.0, true), 2);
  assert.equal(cs.bodyVoiceBudget(0.5, true), 1);
  assert.equal(cs.bodyVoiceBudget(0.0, true), 0);
  assert.equal(cs.bodyVoiceBudget(1.0, false), 3);
});

test('VoiceAdmission + __wave39CompoundLease: default 30% keyboard volume admits 100% of Spark Chime / Bell Tone partials when idle, and never hard-blocks chords', () => {
  const va = loadVoiceAdmissionModule();
  const compoundLease = loadCompoundLease();

  let now = 1000;
  const ctrl = va.createVoiceAdmissionController({
    ...va.DEFAULT_VOICE_ADMISSION_CONFIG,
    sourceMinOccupancyMs: va.DEFAULT_VOICE_MIN_OCCUPANCY_OVERRIDE,
    nowMs: () => now
  });

  // At default 30% keyboard volume (intensity = 0.30), idle Spark Chime (3 partials) and Bell Tone (2 partials) MUST admit 100% of partials!
  const sparkLease = compoundLease(ctrl, 3, 0.30);
  assert.ok(sparkLease, 'Spark Chime at 30% default volume must be admitted');
  assert.equal(sparkLease.admitted, 3, 'Spark Chime at 30% idle volume must admit all 3 partials (not truncated to 2)');
  const bellLease = compoundLease(ctrl, 2, 0.30);
  assert.ok(bellLease && bellLease.admitted === 2, 'Bell Tone at 30% idle volume must admit both partials');
  sparkLease.cancel();
  bellLease.cancel();

  // 6 simultaneous gong_wash notes (8 partials each): every note MUST get >=1 fundamental ticket!
  const leases = [];
  for (let i = 0; i < 6; i++) {
    assert.equal(ctrl.canAdmitVoice('wave'), true, `note ${i + 1} must pass canAdmitVoice`);
    const lease = compoundLease(ctrl, 8, 0.85);
    assert.ok(lease, `gong_wash note ${i + 1} must NOT be silenced`);
    assert.ok(lease.admitted >= 1, `gong_wash note ${i + 1} must admit at least the fundamental`);
    leases.push(lease);
  }

  // Even when filled all the way to perSourceHard.wave (48), primary attacks still pass via +4 burst reserve
  const snapBefore = ctrl.getSnapshot();
  for (let i = snapBefore.bySource.wave; i < 48; i++) {
    const p = ctrl.beginEvent('wave', 1, 0.8);
    assert.ok(ctrl.admitVoice(p, 1));
  }
  assert.equal(ctrl.getSnapshot().bySource.wave, 48);
  assert.equal(ctrl.canAdmitVoice('wave'), true, 'primary burst reserve must keep wave playable at 48 active tails');
  const burstLease = compoundLease(ctrl, 5, 0.9);
  assert.ok(burstLease && burstLease.admitted === 1, 'burst reserve admits primary attack without silencing keypress');

  const beforeCancel = ctrl.getSnapshot().bySource.wave;
  burstLease.cancel();
  assert.equal(ctrl.getSnapshot().bySource.wave, beforeCancel - 1, 'cancelVoice must release immediately with no timer lockout');
  assert.equal(ctrl.getSnapshot().releaseTimers, 0);

  for (const l of leases) l.cancel();
  ctrl.reset();
});

test('C11 Profile 1 host r9 admits 96 concurrent gradient/clean voices, tolerates live-immediate quantum tick, and smoothly steals oldest voices', () => {
  const { r9, LMe } = loadHostR9();
  const posted = [];
  const ctx = { state: 'running', sampleRate: 48000, currentTime: 1.0 };
  const host = new r9(ctx, {}, 1);
  host.node = { port: { postMessage: (msg) => posted.push(msg) } };
  host.writer = { availableRecords: 128, capacityRecords: 128, peakInFlightRecords: 0, trySend: () => true };
  host.acceptSession(1, true);

  // Verify calibrated unit costs (4 / 2 / 2)
  const gradRec = new Uint32Array(64); gradRec[0] = 259; gradRec[5] = 1;
  assert.equal(LMe(gradRec), 4, 'gradient partial cost must be 4 units');
  const bodyRec = new Uint32Array(64); bodyRec[0] = 259; bodyRec[5] = 2;
  assert.equal(LMe(bodyRec), 2, 'body exciter cost must be 2 units');
  const cleanRec = new Uint32Array(64); cleanRec[0] = 259; cleanRec[5] = 0;
  assert.equal(LMe(cleanRec), 2, 'clean wave cost must be 2 units');

  // Verify live-immediate Profile 1 Wave record survives a 1-quantum currentTime advance between reserve and submit without TargetPast
  const tokLive = 9001;
  const frameLive = Math.round(ctx.currentTime * 48000) + 64;
  assert.equal(host.tryReserveAttack(tokLive, frameLive, 4, 1), true);
  ctx.currentTime += 128 / 48000; // audio clock ticks past targetFrame before submit!
  const liveRec = new Uint32Array(64);
  liveRec[0] = 259 | 65536; // type=3, immediate flag bit 16 set
  liveRec[1] = tokLive; liveRec[2] = 1; liveRec[3] = frameLive >>> 0; liveRec[4] = 0; liveRec[5] = 1;
  assert.equal(host.trySubmitRecord(liveRec), true, 'live-immediate Wave record must not reject as TargetPast after a 1-quantum clock tick');
  host.observeRecordEnd(tokLive, 1);
  assert.equal(host.reservations.usedUnits, 0);

  // Reserve & submit all 64 concurrent gradient voice slots (256 units = 64 * 4 <= 384 unit ceiling) across 4 quanta!
  let token = 1;
  let finishedCount = 0;
  for (let i = 0; i < 64; i++) {
    ctx.currentTime = 1.05 + Math.floor(i / 16) * (128 / 48000);
    const frame = Math.round(ctx.currentTime * 48000) + 128 + i;
    const tok = token++;
    assert.equal(host.tryReserveAttack(tok, frame, 4, 1), true, `gradient voice ${i + 1}/64 must reserve`);
    host.onFinished(tok, () => { finishedCount++; });
    const rec = new Uint32Array(64);
    rec[0] = 259; rec[1] = tok; rec[2] = 1; rec[3] = frame >>> 0; rec[4] = 0; rec[5] = 1;
    assert.equal(host.trySubmitRecord(rec), true, `gradient voice ${i + 1}/64 must submit`);
  }
  assert.equal(host.reservations.usedUnits, 256);
  assert.equal(host.reservations.count, 64);
  assert.equal(posted.length, 0, 'no voice stealing needed while within 64-voice slot capacity');

  // Play 16 MORE live gradient voices -> must smoothly steal oldest voices via ENTROPHON_CONTROL op=2!
  for (let i = 0; i < 16; i++) {
    ctx.currentTime = 1.2 + Math.floor(i / 16) * (128 / 48000);
    const frame = Math.round(ctx.currentTime * 48000) + 128 + i;
    const tok = token++;
    assert.equal(host.tryReserveAttack(tok, frame, 4, 1), true, `overflow gradient voice ${i + 1} must steal oldest & reserve`);
    const rec = new Uint32Array(64);
    rec[0] = 259; rec[1] = tok; rec[2] = 1; rec[3] = frame >>> 0; rec[4] = 0; rec[5] = 1;
    assert.equal(host.trySubmitRecord(rec), true, `overflow gradient voice ${i + 1} must submit`);
  }

  assert.equal(posted.length, 16, 'must emit 16 smooth ENTROPHON_CONTROL steals');
  assert.equal(finishedCount, 16, 'stolen voices must trigger onFinished to release VoiceAdmission tickets');
  assert.equal(posted[0].type, 'ENTROPHON_CONTROL');
  assert.equal(posted[0].op, 2);
  assert.equal(posted[0].token, 1, 'must steal the oldest voice first');
  assert.equal(posted[0].stealImmediate, true);
  assert.ok(posted[0].releaseFrames >= 32 && posted[0].releaseFrames <= 512, 'steal fade must be short click-free ~8ms');
  assert.equal(host.admissionRejected, 0, 'ZERO admission rejections during heavy Classic polyphony');
});
