'use strict';
// Verification suite for Aetherloom upgrades:
// continuous audible bow mix, sweeping-bow partial contact, realistic release afterimage,
// sharper multi-harmonic terrain + Radix-2 FFT, Resonant Bloom (Ear-Tuning + Chromaflux),
// Phase Lock (sync) exposure, pointerup/touchend release cleanup, and 500-sound storage cap.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { load } = require('../research/schwebwerk/node.cjs');
const { readSection } = require('./helpers/load_section.cjs');
const { DIRECT_SYNTH_ADAPTER } = require('./helpers/direct_synth_adapter.cjs');

const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const { Engine } = load('../../src/ts/schwebwerk/engine.ts');
const { FACTORY, SECTIONS, clean, toEngine } = load('../../src/ts/schwebwerk/sounds.ts');

const sound = (name, more) => ({ ...toEngine(FACTORY.find((f) => f.name === name).params, 220), ...more });
const dB = (x) => 20 * Math.log10(x);

function play(e, seconds) {
  const o = Array.from({ length: 6 }, () => new Float32Array(Math.round(e.sr * seconds)));
  e.renderHands(o);
  return o;
}

function rms(buf) {
  let s = 0;
  for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
  return Math.sqrt(s / Math.max(1, buf.length));
}

function amplitude(x, sr, hz) {
  let re = 0, im = 0;
  for (let i = 0; i < x.length; i++) {
    const phi = (i * 2 * Math.PI * hz) / sr, a = x[i] * (1 - Math.cos((2 * Math.PI * i) / x.length));
    re += a * Math.cos(phi); im += a * Math.sin(phi);
  }
  return (2 * Math.hypot(re, im)) / x.length;
}

test('Level and Volume scale hand output smoothly to 0 % silence while keeping full Chromaflux imprint excitation', () => {
  // Editor no longer exposes a separate Audible slider — Level in Shape is the single level control.
  const allKeys = SECTIONS.flatMap((s) => s.controls.map((c) => c.key));
  assert.ok(!allKeys.includes('audible'), 'separate audible slider is removed from editor sections');
  assert.ok(allKeys.includes('level'), 'level control remains in Shape section');

  const run = (level, audible = 1) => {
    const e = new Engine(48000);
    e.set(sound('Chromaflux', { listen: 'other', imprint: 1, trace: 0.3 }), 1);
    e.set(sound('Harmonic Bow', { level, audible, pull: 0, imprint: 0 }), 0);
    e.hands[0].motion = 1; e.hands[0].aperture = 1;
    e.noteOn(1, 165, 0.65, 1);
    play(e, 0.3);
    e.noteOn(2, 165 * 3, 0.85, 0);
    const out = play(e, 0.25);
    const v = e.voices.find((x) => x.id === 1);
    return { bowRms: rms(out[0]), contact: v.contact[2], mask: v.mask[2] };
  };

  const silent = run(0);
  const quarter = run(0.25);
  const full = run(1);
  const muted = run(1, 0);

  assert.equal(silent.bowRms, 0, '0 % level outputs exact silence');
  assert.equal(muted.bowRms, 0, '0 % lane volume outputs exact silence');
  assert.ok(run(0.001).bowRms > 0, 'a positive near-zero level still outputs audio');
  for (const result of [silent, quarter, muted]) {
    assert.equal(result.contact, full.contact);
    assert.equal(result.mask, full.mask);
  }
  assert.ok(quarter.bowRms > 0.005 && full.bowRms > 0.02, 'audible level produces sound');
  const ratio = quarter.bowRms / full.bowRms;
  assert.ok(ratio > 0.2 && ratio < 0.3, `25 % level ratio should be ~0.25, got ${ratio.toFixed(3)}`);
  assert.ok(silent.contact > 0.6 && quarter.contact > 0.6 && full.contact > 0.6,
    `imprint contact stays full regardless of output level (${silent.contact.toFixed(2)}, ${quarter.contact.toFixed(2)}, ${full.contact.toFixed(2)})`);
  assert.ok(Math.abs(silent.mask - full.mask) < 0.05, 'imprint mask stays invariant across output levels');

  // Legacy output: 'bow' and legacy audible fold cleanly into level
  const legacyBow = clean({ output: 'bow' });
  assert.equal(legacyBow.level, 0);
  assert.equal(legacyBow.output, 'bow');
  const legacyAudible = clean({ level: 1, audible: 0.35 });
  assert.ok(Math.abs(legacyAudible.level - 0.35) < 1e-6);
  assert.equal(clean(legacyAudible).level, legacyAudible.level);
  assert.equal(clean({ output: 'bow', level: 0, audible: 1 }).output, 'audio');
  assert.equal(legacyAudible.output, 'audio');
});

test('sweeping bow glissando rapidly imprints Chromaflux partials without 4-pole filter dead zone', () => {
  const e = new Engine(48000);
  e.set(sound('Chromaflux', { listen: 'other', imprint: 1, trace: 0.25, reach: 90 }), 1);
  e.set(sound('Silent Bow'), 0);
  e.hands[0].motion = 1; e.hands[0].aperture = 1;
  const hz = 165;
  e.noteOn(1, hz, 0.65, 1);
  play(e, 0.3);

  // Sweep a bow rapidly across the 3rd partial (495 Hz) in ~45 ms (1.5 octaves/s)
  e.noteOn(2, 420, 0.9, 0);
  let peakContact = 0;
  let peakMask = 1;
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const f = 420 * (580 / 420) ** (i / steps);
    e.bend(2, f);
    play(e, 0.0025);
    const v = e.voices.find((x) => x.id === 1);
    peakContact = Math.max(peakContact, v.contact[2]);
    peakMask = Math.max(peakMask, v.mask[2]);
  }
  assert.ok(peakContact > 0.3, `fast sweep should imprint partial 3 clearly, got contact=${peakContact.toFixed(3)}`);
  assert.ok(peakMask > 1.35, `fast sweep should visibly raise partial 3 mask, got mask=${peakMask.toFixed(3)}`);
});

test('Afterimage sings back clearly even after a realistic musical release (1.0 s)', () => {
  const e = new Engine(48000);
  e.set(sound('Afterimage', { listen: 'other' }), 1);
  e.set(sound('Silent Bow', { release: 1.0 }), 0);
  e.hands[0].motion = 1; e.hands[0].aperture = 1;

  const hz = 165;
  e.noteOn(1, hz, 0.65, 1);
  play(e, 0.4);
  const before = amplitude(play(e, 0.1)[2], 48000, hz * 3);

  // Hold the bow for 1.6 s, then release with a normal 1.0 s envelope
  e.noteOn(2, hz * 3, 0.85, 0);
  play(e, 1.6);
  e.noteOff(2);

  // Sample across 0.1..1.9 s after key release as the 1.0 s envelope decays and rebounds
  let maxBoostDb = -Infinity;
  for (let step = 0; step < 18; step++) {
    const chunk = play(e, 0.1)[2];
    const amp = amplitude(chunk, 48000, hz * 3);
    maxBoostDb = Math.max(maxBoostDb, dB(amp / before));
  }
  assert.ok(maxBoostDb > 1.8, `realistic release afterimage should sing > +1.8 dB, got ${maxBoostDb.toFixed(2)} dB`);
});

test('Resonant Bloom unites Ear-Tuning and Chromaflux simultaneously', () => {
  const preset = FACTORY.find((f) => f.name === 'Resonant Bloom');
  assert.ok(preset, 'Resonant Bloom exists in FACTORY');
  assert.ok(preset.params.pull > 0.3 && preset.params.imprint > 0.5, 'Resonant Bloom enables both ear-tuning and imprint');

  const e = new Engine(48000);
  e.set(sound('Resonant Bloom', { company: 0, companyLevel: 0 }), 1);
  e.noteOn(1, 220, 0.7, 1);
  // Play a stretched fifth slightly mistuned so it must tune by ear AND share partials
  e.noteOn(2, 220 * 1.5 * 2 ** (18 / 1200), 0.7, 1);
  play(e, 2.2);

  const views = e.view();
  const upper = views.find((v) => v.id === 2);
  assert.ok(upper, 'upper voice present');
  assert.ok(Math.abs(upper.cents) > 5, `Resonant Bloom should tune by ear, got ${upper.cents.toFixed(2)} ct`);
  assert.ok(upper.contacts && upper.contacts.some((c) => c > 0.15), 'Resonant Bloom should actively imprint partials');
  assert.ok(upper.levels && upper.levels.some((m) => m > 1.15), 'Resonant Bloom should visibly bloom shared partials');
});

test('Phase Lock (sync) is exposed in sounds.ts and wired into engine params', () => {
  const tide = FACTORY.find((f) => f.name === 'Stretched Tide');
  assert.ok(tide && tide.params.sync > 0.5, 'Stretched Tide exposes non-zero Phase Lock');
  const eng = toEngine(tide.params, 440);
  assert.equal(eng.sync, tide.params.sync);
  assert.equal(clean({ sync: 2 }).sync, 1);
  assert.equal(clean({ sync: -1 }).sync, 0);
});

test('Gahjer Terrain Radix-2 FFT + harmonic ridges deliver vivid upper-partial colour variation', () => {
  const measure = (ground) => {
    const e = new Engine(48000);
    e.set(sound('Gahjer World', { company: 0, companyLevel: 0, pull: 0 }), 1);
    e.setGround(ground);
    e.noteOn(1, 196, 0.75, 1);
    play(e, 0.5);
    const v = e.voices.find((x) => x.id === 1);
    const highEnergy = v.mid0.slice(5, 16).reduce((s, x) => s + x * x, 0);
    const totalEnergy = v.mid0.reduce((s, x) => s + x * x, 0);
    return { mid0: Array.from(v.mid0), highShare: highEnergy / Math.max(1e-12, totalEnergy) };
  };
  const edo12 = Array.from({ length: 48 }, (_, i) => 55 * 2 ** (i / 12));
  const edo7 = Array.from({ length: 28 }, (_, i) => 55 * 2 ** (i / 7));
  const a = measure(edo12), b = measure(edo7);
  assert.ok(a.mid0.every(Number.isFinite) && b.mid0.every(Number.isFinite), 'FFT amplitudes are finite');
  assert.ok(a.highShare > 0.08 && b.highShare > 0.08, `upper partials should be audibly present (${a.highShare.toFixed(3)}, ${b.highShare.toFixed(3)})`);
  const diff = Math.hypot(...a.mid0.map((x, i) => x - b.mid0[i]));
  assert.ok(diff > 0.08, `different tunings produce distinct upper-harmonic silhouettes (diff=${diff.toFixed(3)})`);
});

test('host pointer release handles pointerup, pointercancel, touchend cleanly and sounds.saveAs caps at 500', async () => {
  const store = new Map();
  const posted = [];
  const listeners = {};
  const node = () => ({ connect() {}, disconnect() {}, gain: { value: 1, setTargetAtTime() {} } });
  const ctx = { currentTime: 0, createGain: node };
  const box = {
    console, Math, Date, JSON, Promise, Error, TypeError, performance, queueMicrotask,
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    addEventListener: (n, f) => { (listeners[n] ??= []).push(f); },
    removeEventListener: (n, f) => { listeners[n] = (listeners[n] ?? []).filter((x) => x !== f); },
    __xenMultitrackBridge: { current: { ensureAudioReady: async () => ctx, getMasterInput: () => node() } },
    __XenLiveLane: { input: () => node() },
    __XenPsyLab: { law: (on, mode, x) => (on ? x : 0) },
    __xenHoldF: () => 2,
    __NodalBallGrid: { params: () => ({ gridBase: 440 }), lines: () => [] },
    __xenAddWorkletModule: async () => {},
    AudioWorkletNode: class { constructor() { this.port = { postMessage: (m) => posted.push(m) }; } connect() {} disconnect() {} },
  };
  box.window = box; box.globalThis = box;
  vm.createContext(box);
  box.__xenLoadChunk = () => vm.runInContext(readSection('js-040-xen-chunk-schwebwerk'), box);
  vm.runInContext(DIRECT_SYNTH_ADAPTER, box);
  vm.runInContext(read('src/mix/01b_synth_registry.js') + '\n' + read('src/mix/02b_schwebwerk.js') + '\n;globalThis.out={reg:__XenSynthRegistry,sw:__XenSchwebwerk}', box);

  const { host, sounds } = box.out.sw.load();
  const id = 'schwebwerk:factory:Resonant Bloom';

  for (const ev of ['pointerup', 'pointercancel', 'touchend']) {
    host.trigger({ lane: 'wave', keyId: 'ptr', id, hz: 220, pointer: true });
    await new Promise((r) => setImmediate(r));
    assert.equal(listeners[ev].length, 1, `${ev} listener registered`);
    for (const f of [...listeners[ev]]) f({ type: ev });
    for (const k of ['mouseup', 'pointerup', 'pointercancel', 'touchend']) {
      assert.equal((listeners[k] ?? []).length, 0, `${k} cleaned up after ${ev}`);
    }
  }

  // Live Room lane Volume acts as continuous Audible/Exciter-only control via syncVolumes()
  let waveVol = 0;
  posted.length = 0;
  box.out.reg.bindCursor({
    point: () => null,
    gradient: () => ({ on: false, law: 'linear' }),
    hold: () => false,
    laneVolume: (lane) => (lane === 'wave' ? waveVol : 0.3),
  });
  box.out.reg.trigger({ lane: 'wave', keyId: 'vol0', id, hz: 220, velocity: 0, rawVelocity: 0.8 });
  await new Promise((r) => setImmediate(r));
  const set0 = [...posted].reverse().find((m) => m.t === 'set' && m.hand === 0);
  const on0 = posted.find((m) => m.t === 'on' && m.hand === 0);
  assert.ok(set0 && set0.params.audible === 0 && set0.params.bow === false, 'Volume 0 % preserves the original voice model');
  assert.ok(on0 && Math.abs(on0.vel - 0.8) < 1e-6, `internal excitation keeps full rawVelocity at Volume 0 % (got ${on0 && on0.vel})`);

  posted.length = 0;
  waveVol = 0.3;
  box.out.reg.syncVolumes();
  const setUp = [...posted].reverse().find((m) => m.t === 'set' && m.hand === 0);
  assert.ok(setUp && Math.abs(setUp.params.audible - 1) < 1e-6 && setUp.params.bow === false, 'raising Volume restores audible output immediately');

  // Enforce 500-sound cap in saveAs
  const seeded = Array.from({ length: 500 }, (_, i) => ({ id: `user:u${i}`, name: `S${i}`, params: sounds.FACTORY[0].params }));
  store.set('xensonar.schwebwerk.sounds.v1', JSON.stringify({ format: 'xensonar.schwebwerk', version: 1, user: seeded, edits: {} }));
  sounds.forget();
  assert.equal(sounds.saveAs(id, 'Overflow'), null, 'saveAs refuses 501st user sound');
});
