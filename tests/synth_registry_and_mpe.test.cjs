'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DIRECT_SYNTH_ADAPTER } = require('./helpers/direct_synth_adapter.cjs');

const ROOT = path.resolve(__dirname, '..');

function loadRegistrySandbox(extraGlobals = {}) {
  const listeners = new Map();
  const storage = new Map();
  const timers = [];
  const sandbox = {
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    JSON,
    Date,
    Promise,
    TypeError,
    Error,
    performance: { now: () => 1000 },
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    setTimeout: (fn, ms) => {
      const id = timers.length + 1;
      timers.push({ id, fn, ms, cleared: false });
      return id;
    },
    clearTimeout: id => {
      const t = timers.find(x => x.id === id);
      if (t) t.cleared = true;
    },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    window: {
      addEventListener: (ev, fn) => {
        if (!listeners.has(ev)) listeners.set(ev, new Set());
        listeners.get(ev).add(fn);
      },
      removeEventListener: (ev, fn) => {
        listeners.get(ev)?.delete(fn);
      }
    },
    __timers: timers,
    ...extraGlobals
  };
  sandbox.globalThis = sandbox;
  sandbox.window.window = sandbox.window;
  const ctx = vm.createContext(sandbox);
  const regSrc = fs.readFileSync(path.join(ROOT, 'src/mix/01b_synth_registry.js'), 'utf8');
  const catSrc = fs.readFileSync(path.join(ROOT, 'src/mix/02_performance_catalog.js'), 'utf8');
  vm.runInContext(DIRECT_SYNTH_ADAPTER, ctx);
  vm.runInContext(regSrc + '\nglobalThis.__XenSynthRegistry = __XenSynthRegistry;', ctx);
  vm.runInContext(catSrc + '\nglobalThis.__XenPsyLab = __XenPsyLab; globalThis.__XenPerformanceCatalog = __XenPerformanceCatalog;', ctx);
  return { ctx, sandbox, timers };
}

test('MOD-SYNTH-01: registering a custom synth provider integrates Wave, Keyboard, Particles, Thunder/Hold, and panic automatically', () => {
  const { sandbox } = loadRegistrySandbox();
  const reg = sandbox.__XenSynthRegistry;
  const cat = sandbox.__XenPerformanceCatalog;

  const events = [];
  let catalogNotified = 0;
  const unsubCat = cat.subscribe(() => { catalogNotified++; });

  const unregister = reg.register({
    id: 'karplus-demo',
    label: 'Karplus Demo',
    order: 70,
    prefix: 'karplus:',
    capabilities: {
      envelope: 'gated',
      pitchMode: 'hz',
      targets: ['wave', 'keyboard', 'particle'],
      supportsHoldPattern: true,
      supportsPan: false
    },
    entries: () => [
      { value: 'karplus:steel', label: 'Steel Pluck' },
      { value: 'karplus:nylon', label: 'Nylon Pluck' }
    ],
    warm: (lane, id) => { events.push(['warm', lane, id]); return true; },
    trigger: req => { events.push(['trigger', req.lane, req.id, req.hz, !!req.isHoldPulse]); return true; },
    stop: (lane, keyId) => { events.push(['stop', lane, keyId]); },
    panic: () => { events.push(['panic']); }
  });

  assert.ok(catalogNotified >= 1, 'catalog subscribers should be notified when a new synth provider registers');
  assert.equal(reg.isDirectProvider('karplus:steel'), true);
  assert.equal(reg.supportsHold('karplus:steel'), true);
  assert.equal(reg.familyOf('karplus:steel'), 'Karplus Demo');

  for (const lane of ['wave', 'keyboard', 'particle']) {
    const groups = cat.groups([], lane !== 'particle', [], lane);
    const group = groups.find(g => g.label === 'Karplus Demo');
    assert.ok(group, `Karplus Demo group should appear in ${lane} selector`);
    assert.deepEqual(Array.from(group.entries.map(e => e.value)), ['karplus:nylon', 'karplus:steel']);
  }

  reg.warm('wave', 'karplus:steel');
  assert.equal(reg.trigger({ lane: 'wave', id: 'karplus:steel', hz: 330, isHoldPulse: true, holdIntervalMs: 180 }), true);
  assert.equal(reg.trigger({ lane: 'particle', id: 'karplus:nylon', hz: 550 }), true);
  reg.stop('keyboard', 'KeyA');
  reg.panic();

  assert.deepEqual(events, [
    ['warm', 'wave', 'karplus:steel'],
    ['trigger', 'wave', 'karplus:steel', 330, true],
    ['trigger', 'particle', 'karplus:nylon', 550, false],
    ['stop', 'keyboard', 'KeyA'],
    ['panic']
  ]);

  unregister();
  const afterUnreg = cat.groups([], true, [], 'wave');
  assert.equal(afterUnreg.some(g => g.label === 'Karplus Demo'), false);
  unsubCat();
});

test('MOD-SYNTH-01: PsyLab supports Particles and Thunder/Hold rhythmic gate-chopping', () => {
  const hostCalls = [];
  const { sandbox, timers } = loadRegistrySandbox({
    __xenLoadDeferred: () => ({
      LiveHost: {
        prepare: (lane, id) => hostCalls.push(['prepare', lane, id]),
        start: (lane, keyId, id, hz, vel, macro) => { hostCalls.push(['start', lane, keyId, id, hz, vel]); return true; },
        chopGate: (lane, keyId, id, hz, vel, gateMs) => { hostCalls.push(['chopGate', lane, keyId, id, hz, gateMs]); return true; },
        stop: (lane, keyId, fast) => hostCalls.push(['stop', lane, keyId, fast]),
        gain: () => {},
        has: () => true,
        keys: () => [],
        allOff: lane => hostCalls.push(['allOff', lane]),
        drop: lane => hostCalls.push(['drop', lane]),
        panic: () => hostCalls.push(['panic'])
      }
    })
  });
  const reg = sandbox.__XenSynthRegistry;
  const cat = sandbox.__XenPerformanceCatalog;

  // PsyLab is now enabled for Hold patterns & Particle lane
  assert.equal(reg.supportsHold('psylab:factory:Liquid Bell'), true);
  assert.equal(reg.supportsTarget('psylab:factory:Liquid Bell', 'particle'), true);

  const particleGroups = cat.groups([], false, [], 'particle');
  const psyGroup = particleGroups.find(g => g.label === 'Psy Lab');
  assert.ok(psyGroup && psyGroup.entries.length >= 10, 'Psy Lab patches should appear in Particle selector');

  // Particle trigger uses rhythmic gate-chop
  assert.equal(reg.trigger({ lane: 'particle', keyId: 'a0', id: 'psylab:factory:Liquid Bell', hz: 440, velocity: 0.7, gateMs: 200 }), true);
  // Hold pulse triggers rhythmic gate-chop scaled from intervalMs
  assert.equal(reg.trigger({ lane: 'wave', keyId: 'Enter', id: 'psylab:factory:Deep Fold Drone', hz: 220, velocity: 0.8, isHoldPulse: true, holdIntervalMs: 250 }), true);

  assert.equal(hostCalls[0][0], 'chopGate');
  assert.equal(hostCalls[0][1], 'particle');
  assert.equal(hostCalls[0][5], 200);
  assert.equal(hostCalls[1][0], 'chopGate');
  assert.equal(hostCalls[1][1], 'wave');
  assert.equal(hostCalls[1][5], 180); // 250 * 0.72 = 180 ms
  assert.equal(timers.length, 0, 'LiveHost.chopGate handles its own gate timer cleanly');
});

test('MPE-01: microtonal Hz -> MIDI + 14-bit pitch-bend precision across JI, 19-EDO, 31-EDO, and Bohlen-Pierce', () => {
  const { sandbox } = loadRegistrySandbox();
  const { hzToMpe } = sandbox.__XenSynthRegistry;

  const intervals = [
    ['A4 440Hz', 440],
    ['JI 7/4 harmonic seventh', 220 * (7 / 4)],
    ['JI 11/8 undecimal tritone', 220 * (11 / 8)],
    ['JI 5/4 pure major third', 261.6255653 * (5 / 4)],
    ['19-EDO step 5', 220 * Math.pow(2, 5 / 19)],
    ['31-EDO step 13', 220 * Math.pow(2, 13 / 31)],
    ['Bohlen-Pierce step 7 (tritave)', 220 * Math.pow(3, 7 / 13)]
  ];

  for (const [label, hz] of intervals) {
    const m = hzToMpe(hz, 48);
    assert.ok(m.note >= 0 && m.note <= 127, `${label} note in MIDI range`);
    assert.ok(m.bend14 >= 0 && m.bend14 <= 16383, `${label} bend14 in 14-bit range`);
    assert.ok(Math.abs(m.centsError) < 0.65, `${label} error ${m.centsError.toFixed(3)} cents should stay sub-cent (<0.65c)`);
  }
});

test('MPE-01: Desktop VST3/LV2/AU provider exposes rack slots, dispatches MPE noteOn/bend/timbre/noteOff/panic, and caps particle voices', () => {
  const mpeLog = [];
  let rackChangedCb = null;
  const mockDesktop = {
    isDesktop: true,
    onRackChanged: cb => { rackChangedCb = cb; return () => {}; },
    rack: {
      state: async () => ({ rack: [{ uid: 1, kind: 'instrument', name: 'Surge XT', format: 'VST3', bypassed: false }] }),
      plugins: async () => ([
        { id: 'vst3-surge', name: 'Surge XT', vendor: 'Surge Synth Team', format: 'VST3', instrument: true },
        { id: 'vst3-vital', name: 'Vital', vendor: 'Matt Tytel', format: 'VST3', instrument: true }
      ]),
      add: async () => ''
    },
    mpe: {
      noteOn: (...args) => mpeLog.push(['noteOn', ...args]),
      bend: (...args) => mpeLog.push(['bend', ...args]),
      timbre: (...args) => mpeLog.push(['timbre', ...args]),
      noteOff: (...args) => mpeLog.push(['noteOff', ...args]),
      allNotesOff: (...args) => mpeLog.push(['allNotesOff', ...args]),
      setBendRange: (...args) => mpeLog.push(['setBendRange', ...args])
    }
  };

  const { sandbox, timers } = loadRegistrySandbox();
  sandbox.window.__XenDesktop = mockDesktop;
  const reg = sandbox.__XenSynthRegistry;
  const cat = sandbox.__XenPerformanceCatalog;

  reg.vst._setSnapshotForTest(
    { rack: [{ uid: 1, kind: 'instrument', name: 'Surge XT', format: 'VST3', bypassed: false }] },
    [
      { id: 'vst3-surge', name: 'Surge XT', vendor: 'Surge Synth Team', format: 'VST3', instrument: true },
      { id: 'vst3-vital', name: 'Vital', vendor: 'Matt Tytel', format: 'VST3', instrument: true }
    ]
  );

  // Appears in Wave, Keyboard, and Particle menus
  for (const lane of ['wave', 'keyboard', 'particle']) {
    const groups = cat.groups([], lane !== 'particle', [], lane);
    const vstGroup = groups.find(g => g.label === 'VST3 / Plugins');
    assert.ok(vstGroup, `VST3 / Plugins group should appear in ${lane}`);
    assert.ok(vstGroup.entries.some(e => e.value === 'vst:slot:1'));
    assert.ok(vstGroup.entries.some(e => e.value === 'vst:plugin:vst3-vital'));
  }

  // Trigger keyboard note + bend + timbre + noteOff
  assert.equal(reg.trigger({ lane: 'keyboard', keyId: 'KeyA', id: 'vst:slot:1', hz: 220 * (7 / 4), velocity: 0.75, macro: 0.4 }), true);
  assert.equal(mpeLog[0][0], 'noteOn');
  assert.equal(mpeLog[0][1], 1);
  assert.ok(Math.abs(mpeLog[0][3] - 385) < 1e-6);
  assert.equal(mpeLog[1][0], 'timbre');

  reg.bend('keyboard', 'KeyA', 400);
  assert.equal(mpeLog[2][0], 'bend');
  assert.equal(mpeLog[2][3], 400);

  reg.stop('keyboard', 'KeyA');
  assert.equal(mpeLog[3][0], 'noteOff');

  // Particle cap (MAX_PARTICLE_VOICES = 8): triggering 10 particle voices steals oldest cleanly
  const beforeCap = mpeLog.length;
  for (let i = 0; i < 10; i++) {
    reg.trigger({ lane: 'particle', keyId: 'p' + i, id: 'vst:slot:1', hz: 220 + i * 25, velocity: 0.5, gateMs: 200 });
  }
  const stolenOffs = mpeLog.slice(beforeCap).filter(e => e[0] === 'noteOff');
  assert.equal(stolenOffs.length, 2, '9th and 10th particle voices should steal the 2 oldest voices');
  assert.ok(timers.length >= 10, 'particle voices should schedule auto noteOff timers');

  // Panic sends allNotesOff(0)
  reg.panic();
  assert.ok(mpeLog.some(e => e[0] === 'allNotesOff' && e[1] === 0));
});

test('MOD-SYNTH-01: arrowKey broadcast, lane-specific targets, getCapabilities, and dynamic panHint', () => {
  const { sandbox } = loadRegistrySandbox();
  const reg = sandbox.__XenSynthRegistry;
  const cat = sandbox.__XenPerformanceCatalog;

  let customArrowHits = 0;
  const unreg = reg.register({
    id: 'keys-only-spatial',
    label: 'Spatial Keys',
    order: 75,
    prefix: 'spkeys:',
    capabilities: {
      envelope: 'gated',
      pitchMode: 'hz',
      targets: ['keyboard'],
      supportsHoldPattern: true,
      supportsGlide: true,
      supportsPan: true
    },
    entries: () => [{ value: 'spkeys:glass', label: 'Spatial Glass' }],
    trigger: () => true,
    arrowKey: () => { customArrowHits++; }
  });

  // Only appears in Keyboard catalog, never Wave or Particle
  assert.equal(cat.groups([], true, [], 'keyboard').some(g => g.label === 'Spatial Keys'), true);
  assert.equal(cat.groups([], true, [], 'wave').some(g => g.label === 'Spatial Keys'), false);
  assert.equal(cat.groups([], false, [], 'particle').some(g => g.label === 'Spatial Keys'), false);

  // getCapabilities & dynamic panHint
  assert.equal(reg.getCapabilities('spkeys:glass').supportsGlide, true);
  assert.equal(reg.canPan('keyboard', 'spkeys:glass'), true);
  assert.match(reg.panHint('keyboard'), /Spatial Keys/);
  assert.doesNotMatch(reg.panHint('wave'), /Spatial Keys/);

  // Unified arrowKey broadcast reaches custom provider
  reg.arrowKey();
  reg.arrowKey();
  assert.equal(customArrowHits, 2);

  unreg();
});

test('MOD-SYNTH-01: Backspace octave applies in Thunder Mode hold pulses, while isPreview uses clean preview gate and pointer retrigger cleans listeners', () => {
  const hostCalls = [];
  const mpeLog = [];
  const activeWinListeners = { mouseup: 0, blur: 0 };
  const listenerStore = new Map();
  const { sandbox, timers } = loadRegistrySandbox({
    __xenHoldF: () => 2,
    __xenLoadDeferred: () => ({
      LiveHost: {
        prepare: () => {},
        start: (lane, keyId, id, hz, vel) => { hostCalls.push(['start', lane, keyId, hz, vel]); return true; },
        chopGate: (lane, keyId, id, hz, vel, gateMs) => { hostCalls.push(['chopGate', lane, keyId, hz, gateMs]); return true; },
        stop: (lane, keyId, fast) => hostCalls.push(['stop', lane, keyId, fast]),
        gain: () => {},
        has: () => true,
        keys: () => [],
        allOff: () => {},
        drop: () => {},
        panic: () => {}
      }
    }),
    window: {
      addEventListener: (ev, fn) => {
        if (!listenerStore.has(ev)) listenerStore.set(ev, new Set());
        listenerStore.get(ev).add(fn);
        if (ev in activeWinListeners) activeWinListeners[ev] = listenerStore.get(ev).size;
      },
      removeEventListener: (ev, fn) => {
        listenerStore.get(ev)?.delete(fn);
        if (ev in activeWinListeners) activeWinListeners[ev] = listenerStore.get(ev).size;
      }
    }
  });
  sandbox.window.window = sandbox.window;
  sandbox.window.__XenDesktop = {
    isDesktop: true,
    mpe: {
      noteOn: (...args) => mpeLog.push(['noteOn', ...args]),
      bend: (...args) => mpeLog.push(['bend', ...args]),
      timbre: (...args) => mpeLog.push(['timbre', ...args]),
      noteOff: (...args) => mpeLog.push(['noteOff', ...args]),
      allNotesOff: (...args) => mpeLog.push(['allNotesOff', ...args])
    }
  };
  const reg = sandbox.__XenSynthRegistry;
  reg.vst._setSnapshotForTest({ rack: [{ uid: 2, kind: 'instrument', name: 'Vital', format: 'VST3', bypassed: false }] }, []);

  // Bind cursor with Backspace (octave) held = true
  reg.bindCursor({
    hz: () => 220,
    focusHz: () => 220,
    arrows: () => ({ up: false, down: false }),
    octave: () => true,
    expression: () => 0,
    snap: () => false,
    laneOct: () => 1
  });

  // 1) PsyLab Thunder Mode hold pulse applies Backspace octave (220 -> 440)
  reg.trigger({ lane: 'keyboard', keyId: 'KeyA', id: 'psylab:factory:Liquid Bell', hz: 220, isHoldPulse: true, holdIntervalMs: 200 });
  assert.equal(hostCalls[0][0], 'chopGate');
  assert.equal(hostCalls[0][3], 440, 'PsyLab hold pulse should apply Backspace hold-interval octave');

  // 2) PsyLab preview skips Backspace octave and keeps clean preview gate (520ms)
  reg.trigger({ lane: 'wave', keyId: 'prev', id: 'psylab:factory:Liquid Bell', hz: 220, isPreview: true });
  assert.equal(hostCalls[1][3], 220, 'PsyLab preview must not apply held Backspace octave');
  assert.equal(hostCalls[1][4], 520, 'PsyLab preview should use full 520ms default preview gate');

  // 3) VST3 Thunder Mode hold pulse applies Backspace octave (220 -> 440), while preview stays 220Hz with 520ms timer
  reg.trigger({ lane: 'keyboard', keyId: 'KeyS', id: 'vst:slot:2', hz: 220, isHoldPulse: true, holdIntervalMs: 200 });
  assert.equal(mpeLog[0][0], 'noteOn');
  assert.equal(mpeLog[0][3], 440, 'VST3 hold pulse should apply Backspace hold-interval octave');
  const timersBeforePreview = timers.length;
  reg.trigger({ lane: 'wave', keyId: 'prev', id: 'vst:slot:2', hz: 220, isPreview: true });
  const previewOn = mpeLog.filter(e => e[0] === 'noteOn')[1];
  assert.equal(previewOn[3], 220, 'VST3 preview must not apply held Backspace octave');
  assert.equal(timers[timersBeforePreview].ms, 520, 'VST3 preview should schedule 520ms gate timer');

  // 4) Rapid Wave pointer re-triggers detach prior mouseup listeners (no listener leak)
  reg.trigger({ lane: 'wave', keyId: 'mouse', id: 'psylab:factory:Liquid Bell', hz: 220, pointer: true });
  const afterFirst = activeWinListeners.mouseup;
  reg.trigger({ lane: 'wave', keyId: 'mouse', id: 'psylab:factory:Liquid Bell', hz: 330, pointer: true });
  assert.equal(activeWinListeners.mouseup, afterFirst, 'PsyLab pointer retrigger must clean up previous mouseup listener');

  reg.trigger({ lane: 'wave', keyId: 'mouse', id: 'vst:slot:2', hz: 220, pointer: true });
  const vstFirst = activeWinListeners.mouseup;
  reg.trigger({ lane: 'wave', keyId: 'mouse', id: 'vst:slot:2', hz: 330, pointer: true });
  assert.equal(activeWinListeners.mouseup, vstFirst, 'VST3 pointer retrigger must clean up previous mouseup listener');
  reg.panic();
  assert.equal(activeWinListeners.mouseup, 0, 'panic must detach all active pointer listeners');
});

test('MPE-02: async vst:plugin load cancellation prevents stuck notes, deterministic pluginId/canonicalId resolves labels, and openEditor + live MPE pressure/expression work', async () => {
  const mpeLog = [];
  const editorCalls = [];
  let resolveAdd = null;
  let rafCallback = null;
  const listenerStore = new Map();
  let fakeNow = 1000;

  const { sandbox } = loadRegistrySandbox({
    performance: { now: () => fakeNow },
    requestAnimationFrame: fn => { rafCallback = fn; return 1; },
    window: {
      addEventListener: (ev, fn) => {
        if (!listenerStore.has(ev)) listenerStore.set(ev, new Set());
        listenerStore.get(ev).add(fn);
      },
      removeEventListener: (ev, fn) => {
        listenerStore.get(ev)?.delete(fn);
      }
    }
  });
  sandbox.window.window = sandbox.window;

  const rackSlotsState = [];
  sandbox.window.__XenDesktop = {
    isDesktop: true,
    onRackChanged: () => () => {},
    rack: {
      state: async () => ({ rack: rackSlotsState.slice() }),
      plugins: async () => ([
        { id: 'vst3-vital-unique', name: 'Vital', vendor: 'Matt Tytel', format: 'VST3', instrument: true },
        { id: 'vst3-vital-other', name: 'Vital', vendor: 'Other', format: 'VST3', instrument: true }
      ]),
      add: async (_kind, pluginId) => new Promise(res => {
        resolveAdd = () => {
          rackSlotsState.push({ uid: 7, kind: 'instrument', pluginId, name: 'Vital', format: 'VST3', bypassed: false });
          res('');
        };
      }),
      editor: async uid => { editorCalls.push(uid); }
    },
    mpe: {
      noteOn: (...args) => mpeLog.push(['noteOn', ...args]),
      bend: (...args) => mpeLog.push(['bend', ...args]),
      timbre: (...args) => mpeLog.push(['timbre', ...args]),
      pressure: (...args) => mpeLog.push(['pressure', ...args]),
      expression: (...args) => mpeLog.push(['expression', ...args]),
      noteOff: (...args) => mpeLog.push(['noteOff', ...args]),
      allNotesOff: (...args) => mpeLog.push(['allNotesOff', ...args]),
      setBendRange: (...args) => mpeLog.push(['setBendRange', ...args])
    }
  };

  const reg = sandbox.__XenSynthRegistry;
  reg.vst._setSnapshotForTest(
    { rack: [] },
    [
      { id: 'vst3-vital-unique', name: 'Vital', vendor: 'Matt Tytel', format: 'VST3', instrument: true },
      { id: 'vst3-vital-other', name: 'Vital', vendor: 'Other', format: 'VST3', instrument: true }
    ]
  );

  // 1) Press keyboard note on unloaded plugin, release BEFORE plugin finishes loading -> MUST NOT fire stuck noteOn!
  reg.trigger({ lane: 'keyboard', keyId: 'KeyD', id: 'vst:plugin:vst3-vital-unique', hz: 330, velocity: 0.7 });
  reg.stop('keyboard', 'KeyD');
  assert.ok(typeof resolveAdd === 'function', 'rack.add should be in flight');
  resolveAdd();
  await new Promise(r => setImmediate(r));
  await new Promise(r => setImmediate(r));
  assert.equal(mpeLog.filter(e => e[0] === 'noteOn').length, 0, 'cancelled pending async plugin load must never emit a stuck noteOn');

  // 2) Deterministic pluginId -> slotUid mapping distinguishes identically named plugins, and canonicalId resolves cleanly
  assert.equal(reg.canonicalId('vst:plugin:vst3-vital-unique'), 'vst:slot:7');
  assert.equal(reg.canonicalId('vst:plugin:vst3-vital-other'), 'vst:plugin:vst3-vital-other');
  const entries = reg.entriesFor('keyboard');
  assert.equal(entries.some(e => e.value === 'vst:slot:7'), true);
  assert.equal(entries.some(e => e.value === 'vst:plugin:vst3-vital-unique'), false, 'loaded pluginId should not duplicate its slot');
  assert.equal(entries.some(e => e.value === 'vst:plugin:vst3-vital-other'), true, 'different pluginId with same name must remain selectable');

  // 3) openEditor resolves slot and opens native editor window
  assert.equal(await reg.vst.openEditor('vst:plugin:vst3-vital-unique'), true);
  assert.deepEqual(editorCalls, [7]);

  // 4) Live keyboard cursor.expression() drives MPE per-note pressure + master expression in tickGlide()
  let expr = 0.6;
  reg.bindCursor({
    hz: () => 330,
    focusHz: () => 330,
    arrows: () => ({ up: false, down: false }),
    octave: () => false,
    expression: () => expr,
    snap: () => false,
    laneOct: () => 1
  });
  reg.trigger({ lane: 'keyboard', keyId: 'KeyF', id: 'vst:slot:7', hz: 330, velocity: 0.7 });
  assert.ok(typeof rafCallback === 'function', 'keyboard trigger should start glide rAF loop');
  fakeNow += 20;
  rafCallback();
  assert.ok(mpeLog.some(e => e[0] === 'pressure' && e[1] === 7 && Math.abs(e[3] - 0.8) < 1e-6), 'tickGlide should send MPE pressure for keyboard expression');
  assert.ok(mpeLog.some(e => e[0] === 'expression' && e[1] === 7 && Math.abs(e[2] - 0.9) < 1e-6), 'tickGlide should send MPE master CC11 expression');
  reg.panic();
});

test('C++ Desktop, Wave Editor VST3, & Live Room wiring invariants for MPE and SynthRegistry', () => {
  const audioH = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/AudioEngine.h'), 'utf8');
  const audioCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/AudioEngine.cpp'), 'utf8');
  const shellCpp = fs.readFileSync(path.join(ROOT, 'native/desktop/Source/ShellComponent.cpp'), 'utf8');
  const bridgeJs = fs.readFileSync(path.join(ROOT, 'native/desktop/Resources/desktop_bridge.js'), 'utf8');
  const liveVoice = require('./helpers/load_section.cjs').readLiveVoiceRuntime();
  const holdResident = fs.readFileSync(path.join(ROOT, 'src/audio/hold_resident.js'), 'utf8');
  const roomShell = fs.readFileSync(path.join(ROOT, 'src/app/forge/01_room_shell.js'), 'utf8');
  const workspace =
    fs.readFileSync(path.join(ROOT, 'src/rhythm/04_workspace_and_transport.js'), 'utf8') +
    '\n' +
    require('./helpers/load_section.cjs').readDrumScheduler();
  const bassRack = require('./helpers/load_section.cjs').readBassAndRack();
  const voiceBackend = require('./helpers/load_section.cjs').readEntrophonBackend();
  const voiceControl = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/10_entrophon_and_voice_control.js'), 'utf8');
  const holdStudio = fs.readFileSync(path.join(ROOT, 'src/runtime/instrument/09b_sample_clock_and_hold.js'), 'utf8');
  const effectMapping = fs.readFileSync(path.join(ROOT, 'src/myzel/01_effect_mapping.js'), 'utf8');
  const waveUi = require('./helpers/load_section.cjs').readWaveUiMain();

  assert.match(audioH, /class SlotMidiInjector/);
  assert.match(audioH, /lastStampSec/);
  assert.match(audioH, /bool hasInstrumentSlot\s*\(/);
  assert.match(audioH, /void mpeNoteOn\s*\(/);
  assert.match(audioH, /void mpeNoteBend\s*\(/);
  assert.match(audioH, /void mpeNoteTimbre\s*\(/);
  assert.match(audioH, /void mpeNotePressure\s*\(/);
  assert.match(audioH, /void mpeExpression\s*\(/);
  assert.match(audioH, /void mpeNoteOff\s*\(/);
  assert.match(audioH, /void mpeAllNotesOff\s*\(/);

  assert.match(audioCpp, /inj->prepareToPlay\s*\(/);
  assert.match(audioCpp, /sendMpeZoneConfigLocked/);
  assert.match(audioCpp, /controllerEvent \(ch, 101, 127\)/);
  assert.match(audioCpp, /controllerEvent \(ch, 100, 127\)/);
  assert.match(audioCpp, /controllerEvent \(chosenChannel, 74, 64\)/);
  assert.match(audioCpp, /channelPressureChange \(chosenChannel, 0\)/);
  assert.match(audioCpp, /pitchWheel \(chosenChannel, bend14\)/);
  assert.match(audioCpp, /slot\.midiInjectorNode/);
  assert.match(audioCpp, /controllerEvent \(vit->second\.channel, 74, ccVal\)/);
  assert.match(audioCpp, /channelPressureChange \(vit->second\.channel, pVal\)/);
  assert.match(audioCpp, /controllerEvent \(1, 11, ccVal\)/);
  assert.match(audioCpp, /e->setProperty \("pluginId", s\.description\.createIdentifierString\(\)\)/);
  assert.match(audioCpp, /xen::runOfflinePluginLifecycle/);
  assert.match(audioCpp, /negotiateJuceOfflineBusLayout/);
  assert.match(audioCpp, /inst->reset\(\);/);

  assert.match(shellCpp, /withNativeFunction\s*\(\s*"xenRackMpe"/);
  assert.match(shellCpp, /action == "pressure"/);
  assert.match(shellCpp, /action == "expression"/);
  assert.match(bridgeJs, /mpe:\s*Object\.freeze\(/);
  assert.match(bridgeJs, /call\('xenRackMpe',\s*'noteOn'/);
  assert.match(bridgeJs, /call\('xenRackMpe',\s*'pressure'/);
  assert.match(bridgeJs, /call\('xenRackMpe',\s*'expression'/);
  assert.match(bridgeJs, /Number\.isFinite\(v\) \? v : 0\.8/);

  assert.match(liveVoice, /__XenSynthRegistry\.supportsHold/);
  assert.match(liveVoice, /__xenDirectSynthNote/);
  assert.match(liveVoice, /__XenSynthRegistry\.stop\(\s*["']wave["']\s*,\s*["']Enter["']\s*\)/);
  assert.match(holdResident, /__XenSynthRegistry\.isDirectProvider\(\s*preset\s*\)/);
  assert.match(roomShell, /__XenHoldPlanRuntime\.forHz\(\s*Tt\.current\s*,\s*ct\s*\)/);
  assert.match(roomShell, /const\s+__isPreview\s*=\s*Lt\?\.waveStarterPreview\s*===\s*true/);
  assert.match(workspace, /__XenSynthRegistry\.arrowKey\(\)/);
  assert.match(workspace, /__XenSynthRegistry\.warm\(\s*['"]particle['"]\s*,\s*\w+\.selectionId\s*\)/);
  assert.match(bassRack, /__xenChooseParticleSource/);
  assert.match(voiceBackend, /__XenSynthRegistry\.isDirectProvider/);
  assert.match(voiceControl, /function\s+__xenChooseParticleSource/);
  assert.match(voiceControl, /__XenSynthRegistry\.supportsHold/);
  assert.match(holdStudio, /__XenSynthRegistry\.isDirectProvider\(\s*preset\s*\)/);
  assert.match(effectMapping, /__XenPerformanceCatalog\.groups\(\s*pool\s*,\s*role\s*!==\s*['"]particle['"]\s*,\s*__XenPerformanceCatalog\.snapshot\(\)\[role\]\s*\|\|\s*\[\]\s*,\s*role\s*\)/);
  assert.match(effectMapping, /__XenSynthRegistry\.canonicalId/);
  assert.match(effectMapping, /__XenSynthRegistry\?\.vst\?\.openEditor/);
  assert.match(waveUi, /async\s+savePreset\(\)[\s\S]*?wp\.getState\(n\.vstStageKey\)/);
  assert.match(liveVoice, /__XenSynthRegistry\.isDirectProvider\(\s*req\.id\s*,\s*req\.lane\s*\)/);
  assert.match(roomShell, /__XenSynthRegistry\.isDirectProvider\(\s*__directSound\s*,\s*__directLane\s*\)/);
  assert.match(roomShell, /__XenSynthRegistry\.setClassicDirectPilot\(/);
});

test('A02: Classic Direct Pilot supports shadow mode, single-lane direct dispatch, PitchSpec, idempotent stop/panic, and rollback', () => {
  const { sandbox } = loadRegistrySandbox();
  const reg = sandbox.__XenSynthRegistry;
  assert.equal(reg.isDirectProvider('tape_halo', 'keyboard'), false);
  assert.equal(reg.getClassicDirectPilotStats().enabled, false);

  const calls = [];
  const stops = [];
  reg.setClassicDirectPilot({
    enabled: true,
    shadow: true,
    lane: 'keyboard',
    dispatch: (req) => {
      calls.push(req);
      return () => stops.push(req.keyId);
    },
    resetStats: true
  });
  assert.equal(reg.isDirectProvider('tape_halo', 'keyboard'), false, 'shadow mode must not claim direct dispatch');
  assert.equal(reg.trigger({ id: 'tape_halo', lane: 'keyboard', keyId: 'KeyA', hz: 385 }), false);
  assert.equal(calls.length, 0, 'shadow mode never double-plays');
  assert.equal(reg.getClassicDirectPilotStats().stats.shadowChecks, 1);

  reg.setClassicDirectPilot({ enabled: true, shadow: false, lane: 'keyboard', resetStats: true });
  assert.equal(reg.isDirectProvider('tape_halo', 'keyboard'), true);
  assert.equal(reg.isDirectProvider('tape_halo', 'wave'), false, 'wave lane stays untouched during keyboard pilot');
  assert.equal(reg.trigger({ id: 'tape_halo', lane: 'keyboard', keyId: 'KeyA', hz: 385, isHoldPulse: true }), true);
  assert.equal(reg.trigger({ id: 'tape_halo', lane: 'keyboard', keyId: 'KeyA', hz: 440 }), true);
  assert.deepEqual(stops, ['KeyA'], 'retriggering same key prevents overlapping duplicate voices');
  reg.bend('keyboard', 'KeyA', 442, 'tape_halo');
  reg.sustain(true);
  reg.sustain(false);
  reg.stop('keyboard', 'KeyA');
  reg.stop('keyboard', 'KeyA');
  assert.equal(reg.getClassicDirectPilotStats().activeVoices, 0);
  reg.trigger({ id: 'tape_halo', lane: 'keyboard', keyId: 'KeyS', hz: 523.25 });
  reg.allOff('keyboard');
  assert.equal(reg.getClassicDirectPilotStats().activeVoices, 0);
  reg.trigger({ id: 'tape_halo', lane: 'keyboard', keyId: 'KeyD', hz: 659.25 });
  reg.panic();
  reg.panic();
  assert.equal(reg.getClassicDirectPilotStats().activeVoices, 0);

  reg.setClassicDirectPilot({ enabled: false, shadow: false, dispatch: null });
  assert.equal(reg.isDirectProvider('tape_halo', 'keyboard'), false);
  assert.equal(reg.trigger({ id: 'tape_halo', lane: 'keyboard', keyId: 'KeyF', hz: 440 }), false);
});

