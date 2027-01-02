'use strict';
// One contract for every note that a direct synth gets (src/ts/live/directSynthAdapter.ts): lane, levels, length, time.
// `before` is the calculation the Live Room had in front of the synths until 1b1c2574. It runs along, so that a change
// of the sound cannot hide in the move. The one intended difference: a closed Volume slider is silent.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { DIRECT_SYNTH_ADAPTER } = require('./helpers/direct_synth_adapter.cjs');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const plain = (value) => JSON.parse(JSON.stringify(value));
const VELVET = 'psylab:factory:Velvet Core', ORBIT = 'holomorph:factory:Glass Orbit';

const gradient = (x, on, mode) => (on ? (mode === 'left_quiet_right_loud' ? 0.55 + 0.8 * (x / 1000) : 1) : 1);
const tint = (x, on) => (on ? { wire: x / 1000, shine: 1 - x / 1000 } : { wire: 0, shine: 0 });
const touchGain = (code) => (code === 'KeyA' ? 0.5 : 1);

/** The real registry, Psy Lab and Holomorph providers, and the real entry point of the Live Room. */
function room() {
  const calls = [], timers = [], volumes = { wave: 0.3, keyboard: 0.3, particle: 0.165 }, listeners = {};
  const box = {
    console, performance,
    setTimeout: (fn, ms) => timers.push({ fn, ms }), clearTimeout() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    addEventListener: (name, fn) => (listeners[name] ??= []).push(fn),
    removeEventListener: (name, fn) => { listeners[name] = (listeners[name] ?? []).filter((x) => x !== fn); },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    iZ: gradient, oZ: tint, __XenHwKeyboard: { gainFor: touchGain },
    __xenDirectSynthKeyCtx: { code: null, seq: 0, pointer: false },
  };
  box.window = box; box.globalThis = box;
  const psy = new Map();
  box.__xenLoadDeferred = () => ({
    LiveHost: {
      start: (lane, key, id, hz, vel, macro) => { calls.push({ synth: 'psylab', lane, key, id, hz, vel, macro, ms: null }); psy.set(lane + key, 1); return true; },
      chopGate: (lane, key, id, hz, vel, ms, macro) => { calls.push({ synth: 'psylab', lane, key, id, hz, vel, macro, ms }); return true; },
      stop: (lane, key) => { psy.delete(lane + key); calls.push({ stop: lane + ':' + key }); },
      has: (lane, key) => psy.has(lane + key), keys: () => [], gain() {}, bend() {}, macro() {}, prepare: () => true,
      allOff() {}, drop() {}, panic: () => calls.push({ panic: 'psylab' }), status: () => ({ lanes: [] }),
    },
  });
  let loads = 0;
  box.__xenLoadChunk = () => {
    loads++;
    return { host: {
      start: (lane, key, id, hz, vel, macro, options) => { calls.push({ synth: 'holomorph', lane, key, id, hz, vel, macro, ms: options?.gateMs ?? null, when: options?.when }); return true; },
      stop: (lane, key) => calls.push({ stop: lane + ':' + key }), land: (_, hz) => hz,
      gain: (lane, value) => { volumes['bus:' + lane] = value; }, bend() {}, macro() {}, prepare: () => true, bindCursor() {},
      allOff() {}, drop() {}, panic: () => calls.push({ panic: 'holomorph' }),
    }, sounds: {}, editor: { connect() {} } };
  };
  vm.createContext(box);
  const entry = read('src/audio/05b_wave_starter_attack_and_direct_synth.js');
  const from = entry.indexOf('function __xenDirectSynthNote('), to = entry.indexOf('function __xenThunderLane(', from);
  vm.runInContext(DIRECT_SYNTH_ADAPTER, box);
  vm.runInContext(['src/mix/01b_synth_registry.js', 'src/mix/01c_sound_panel.js', 'src/mix/02_performance_catalog.js', 'src/holomorph/00_provider.js'].map(read).join('\n')
    + '\n' + entry.slice(from, to) + '\nglobalThis.out = { registry: __XenSynthRegistry, note: __xenDirectSynthNote, adapter: __XenTs_directSynthAdapter };', box);
  box.out.registry.bindCursor({ laneVolume: (lane) => volumes[lane], expression: () => 0, hz: () => 0, focusHz: () => 0 });
  return { ...box.out, box, calls, timers, volumes, loads: () => loads, last: () => calls.at(-1), fire: (name) => [...(listeners[name] ?? [])].forEach((fn) => fn({ type: name, target: box })) };
}

/** The Live Room's calculation until 1b1c2574. */
function before(note, key) {
  const { keyboard, opts, field: shape } = note, isPreview = opts?.isPreview === true;
  const gv = shape && !isPreview ? gradient(shape.x, shape.vOn, shape.vMode) : 1;
  const slotGain = Number.isFinite(opts?.holdSlotGain) ? opts.holdSlotGain : 1;
  const touch = Number.isFinite(opts?.touchGain) ? opts.touchGain : keyboard && !isPreview ? touchGain(opts?.holdKeyId || key.code || '') : 1;
  const rawVelocity = 0.8 * gv * slotGain * touch;
  const velocity = Math.max(0.03, Math.min(1.2, rawVelocity * ((Number.isFinite(note.volume) ? note.volume : 0.3) / 0.3)));
  const isHoldPulse = !isPreview && (opts?.isHoldPulse === true || Number.isFinite(opts?.holdIntervalMs));
  const enter = !keyboard && !isPreview && !key.pointer && (key.code === 'Enter' || key.code === 'NumpadEnter');
  return {
    lane: keyboard ? 'keyboard' : 'wave',
    keyId: opts?.holdKeyId || (isPreview ? 'prev' : keyboard ? key.code || 'hz' + Math.round(note.hz * 100) : key.pointer && !isHoldPulse ? 'mouse' : enter ? 'Enter' : 'w1'),
    velocity, rawVelocity, isPreview, isHoldPulse,
    pointer: !keyboard && !isPreview && !isHoldPulse && key.pointer,
    gateMs: Number.isFinite(opts?.gateMs) ? opts.gateMs : isPreview ? 520 : isHoldPulse ? Math.max(40, Math.min((opts.holdIntervalMs || 240) * 0.72, 420)) : undefined,
  };
}
/** What the synths made of it: a tap of the Wave Starter and a note without a gate. */
const lengthBefore = (b) => b.gateMs ?? (b.lane === 'keyboard' || b.pointer ? null : 600);

test('levels, key, length and roles equal the old calculation for every combination of lane, gesture, gradient and slider', () => {
  const R = room();
  const fields = [null, { x: 250, width: 1000, tOn: false, tMode: 'none', vOn: false, vMode: 'none' }, { x: 900, width: 1000, tOn: true, tMode: 'psy_rise', vOn: true, vMode: 'left_quiet_right_loud' }];
  const gestures = [null, {}, { isPreview: true }, { isPreview: true, gateMs: 900 }, { isHoldPulse: true }, { holdIntervalMs: 180, holdKeyId: 'KeyA', holdSlotGain: 0.6 }, { holdIntervalMs: 2000 }, { gateMs: 5200 }, { touchGain: 0.2 }];
  const keys = [{ code: null, pointer: false }, { code: 'KeyA', pointer: false }, { code: 'Enter', pointer: false }, { code: null, pointer: true }, { code: 'Enter', pointer: true }];
  let compared = 0;
  for (const keyboard of [true, false]) for (const volume of [undefined, 0.02, 0.3, 1]) for (const field of fields) for (const opts of gestures) for (const key of keys) {
    const note = { sound: VELVET, keyboard, hz: 330, volume, field, opts }, was = before(note, key);
    const got = R.adapter.normalizeTrigger(R.adapter.adaptDirectSynthNote(note, {
      key, nextSeq: () => 1, volumeGradient: gradient, tint, macro: (on, _, u) => (on ? u : 0), touchGain,
    }));
    const where = JSON.stringify({ keyboard, volume, field, opts, key });
    for (const name of ['lane', 'keyId', 'isPreview', 'isHoldPulse', 'pointer']) assert.equal(got[name], was[name], name + ' ' + where);
    assert.ok(Math.abs(got.velocity - was.velocity) < 1e-12, 'velocity ' + where);
    assert.ok(Math.abs(got.rawVelocity - Math.min(1.2, was.rawVelocity)) < 1e-12, 'rawVelocity ' + where);
    assert.equal(got.lengthMs, lengthBefore(was), 'length ' + where);
    assert.equal(got.macro, field && !was.isPreview ? (field.tOn ? 0.9 : 0) : null);
    compared++;
  }
  assert.equal(compared, 2 * 4 * 3 * 9 * 5);
});

test('the same gesture reaches Velvet Core and Glass Orbit equally loud from the keyboard and the Wave Starter, with and without a gradient', () => {
  for (const vOn of [false, true]) for (const keyboard of [true, false]) for (const volume of [0, 0.15, 0.3]) {
    const heard = [VELVET, ORBIT].map((sound) => {
      const R = room(), lane = keyboard ? 'keyboard' : 'wave';
      R.volumes[lane] = volume;
      const played = R.note({ sound, keyboard, hz: 330, volume, field: { x: 900, width: 1000, tOn: false, tMode: 'none', vOn, vMode: 'left_quiet_right_loud' } });
      const call = R.calls.find((c) => c.synth);
      // What the provider got, and what leaves the lane: Holomorph applies the slider on its own bus.
      return { played, asked: call?.vel ?? 0, heard: call ? call.vel * (sound === ORBIT ? R.volumes['bus:' + lane] : 1) : 0 };
    });
    const want = 0.8 * (vOn ? gradient(900, true, 'left_quiet_right_loud') : 1) * (volume / 0.3);
    for (const h of heard) assert.ok(Math.abs(h.heard - want) < 1e-12, JSON.stringify({ vOn, keyboard, volume, h, want }));
    assert.equal(heard[0].played, volume > 0, 'a synth without a lane bus does not start a note nobody can hear');
    assert.equal(heard[1].played, true, 'a synth with a lane bus keeps the note, the slider may open while it is held');
    assert.ok(heard[1].asked > 0);
  }
});

test('hold, release, pointer, preview, panic', () => {
  const R = room();
  R.box.__xenDirectSynthKeyCtx.code = 'KeyA';
  R.note({ sound: VELVET, keyboard: true, hz: 220, volume: 0.3 });
  assert.deepEqual([R.last().key, R.last().ms, R.last().vel], ['KeyA', null, 0.4]);
  R.registry.stop('keyboard', 'KeyA');
  assert.equal(R.last().stop, 'keyboard:KeyA');
  for (const sound of [VELVET, ORBIT]) {
    R.note({ sound, keyboard: true, hz: 220, volume: 0.3, opts: { holdIntervalMs: 500 } });
    assert.equal(R.last().ms, 360);
    R.note({ sound, keyboard: false, hz: 220, volume: 0.3, opts: { isPreview: true, gateMs: 900 } });
    assert.deepEqual([R.last().key, R.last().ms, R.last().vel], ['prev', 900, 0.8]);
    R.box.__xenDirectSynthKeyCtx.code = null; R.box.__xenDirectSynthKeyCtx.pointer = true;
    R.note({ sound, keyboard: false, hz: 220, volume: 0.3 });
    assert.deepEqual([R.last().key, R.last().ms], ['mouse', null]);
    R.fire('mouseup');
    assert.equal(R.last().stop, 'wave:mouse');
    R.box.__xenDirectSynthKeyCtx.pointer = false;
  }
  R.registry.panic();
  assert.deepEqual(R.calls.slice(-2).map((c) => c.panic).sort(), ['holomorph', 'psylab']);
});

test('a particle hit: the lane level is applied exactly once, and the collision time arrives on the audio clock', () => {
  const R = room(), A = R.adapter, hit = { freq: 440, volume: 0.05 * 0.4, excitation: 0.4, when: 12.5, agentIndex: 3 };
  const send = (id, h) => {
    const laneBus = R.registry.getCapabilities(id).gainMode === 'lane-gain';
    return R.registry.trigger(A.adaptParticleHit(h, { id, laneBus, isPreview: false }, A.particleLevel(h, laneBus)));
  };
  assert.ok(send(VELVET, hit));
  assert.ok(Math.abs(R.last().vel - 0.02 * 2.6) < 1e-12, 'Psy Lab gets the slider with the velocity');
  assert.deepEqual([R.last().key, R.last().ms], ['a3', 220]);
  assert.ok(send(ORBIT, hit));
  assert.ok(Math.abs(R.last().vel - 0.4 * 0.165 * 2.6) < 1e-12, 'Holomorph gets the collision alone');
  assert.equal(R.last().when, 12.5);
  assert.ok(send(ORBIT, { ...hit, sustainExtended: true }));
  assert.equal(R.last().ms, 680);
});

test('a family that registers late plays through the same contract, and a broken one cannot silence the others', () => {
  const R = room(), got = [];
  assert.equal(R.loads(), 0, 'no synth is loaded before its first note');
  assert.equal(R.registry.isDirectProvider('late:one'), false);
  R.registry.register({ id: 'late', prefix: 'late:', trigger: (q) => { got.push(plain(q)); return true; } });
  R.registry.register({ id: 'broken', prefix: 'broken:', trigger() { throw new Error('no'); } });
  assert.equal(R.note({ sound: 'late:one', keyboard: false, hz: 300, volume: 0.3 }), true);
  assert.deepEqual([got[0].lane, got[0].lengthMs, 'gateMs' in got[0]], ['wave', 600, false], 'the default length is not passed off as a gate the caller asked for');
  assert.equal(R.note({ sound: 'broken:one', keyboard: false, hz: 300, volume: 0.3 }), false);
  assert.equal(R.note({ sound: VELVET, keyboard: false, hz: 300, volume: 0.3 }), true);
});

test('what is not a note is refused before a synth sees it; old lane names still work', () => {
  const R = room(), got = [];
  R.registry.register({ id: 'spy', prefix: 'spy:', trigger: (q) => { got.push(q); return true; } });
  for (const bad of [{ hz: 0 }, { hz: NaN }, { hz: Infinity }, { hz: -1 }, { hz: 300, velocity: NaN }, { hz: 300, rawVelocity: Infinity }]) assert.equal(R.registry.trigger({ id: 'spy:a', ...bad }), false, JSON.stringify(bad));
  assert.equal(got.length, 0);
  R.registry.trigger({ id: 'spy:a', hz: 300, lane: 'klaviatur' });
  R.registry.trigger({ id: 'spy:a', hz: 300, lane: 'wellenstart' });
  assert.deepEqual(got.map((q) => [q.lane, q.velocity, q.rawVelocity, q.lengthMs]), [['keyboard', 0.8, 0.8, null], ['wave', 0.8, 0.8, 600]]);
});

test('the lane sliders have one place for their defaults', () => {
  const { laneVolumes, laneGain } = room().adapter;
  assert.deepEqual(plain(laneVolumes(undefined, null, NaN)), { wave: 0.22, keyboard: 0.3, particle: 0.165 });
  assert.deepEqual(plain(laneVolumes(0, 0.5, 1)), { wave: 0, keyboard: 0.5, particle: 1 });
  assert.equal(laneGain('particle', 0.165), 1);
  assert.equal(laneGain('wave', undefined), 1);
  assert.equal(laneGain('wave', -3), 0);
});

test('types: milliseconds are no audio time, a lane level is no gesture, an unknown field is an error', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xen-direct-synth-'));
  try {
    const at = (file) => JSON.stringify(path.join(ROOT, 'src/ts', file));
    fs.writeFileSync(path.join(dir, 'probe.ts'), `
import type { DirectTrigger, NormalizedTrigger } from ${at('live/synthRegistry')};
import type { AudioSeconds, Milliseconds } from ${at('core/units')};
import type { LaneLevel } from ${at('live/directSynthAdapter')};
declare const ms: Milliseconds, sec: AudioSeconds, level: LaneLevel, done: NormalizedTrigger;
export const good: DirectTrigger = { id: 'a', hz: 1, when: sec, gateMs: ms, velocity: level };
export const length: number | null = done.lengthMs;
// @ts-expect-error milliseconds are not a time on the audio clock
export const a: DirectTrigger = { id: 'a', hz: 1, when: ms };
// @ts-expect-error seconds are not a gate
export const b: DirectTrigger = { id: 'a', hz: 1, gateMs: sec };
// @ts-expect-error a level that contains the slider must not drive a synth that applies it again
export const c: DirectTrigger = { id: 'a', hz: 1, rawVelocity: level };
// @ts-expect-error no field travels to a synth unnoticed
export const d: DirectTrigger = { id: 'a', hz: 1, loudness: 1 };
`);
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ extends: path.join(ROOT, 'src/ts/tsconfig.json'), compilerOptions: { noEmit: true, types: [] }, include: [], files: [path.join(dir, 'probe.ts'), path.join(ROOT, 'src/ts/xen.d.ts')] }));
    try { execFileSync(process.execPath, [path.join(ROOT, 'tools/slim/node_modules/typescript/bin/tsc'), '-p', dir], { stdio: 'pipe' }); }
    catch (e) { assert.fail(String(e.stdout)); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
