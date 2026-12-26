'use strict';
// TS-MOD-37: impulse raster moved from minified JavaScript to src/ts/runtime/rootFollowRaster.ts; the scheduler of the Root-Follow loop
// (useRootFollowLoop) was rewritten without its unread logs. The old code is frozen in the fixtures. Both schedulers run through the
// same random sessions here, and every call they make to the rest of the app has to be the same.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const numeric = require('./helpers/shared_numeric.cjs');
const load = (name) => new Function(`${compileOne(path.join(ROOT, `src/ts/runtime/${name}.ts`))}\nreturn __XenTs_${name};`)();
const fixture = (name) => fs.readFileSync(path.join(__dirname, `fixtures/${name}.js`), 'utf8');
const raster = load('rootFollowRaster');
const material = load('rootFollowMaterial');
const policy = load('rootFollowCrisisPolicy');
const oldRaster = new Function(
  `${fixture('legacy_root_follow_raster')}\nreturn { U0, kw, x4, gie, Wy, hT, fu, X0, EG, IG, ile, sle };`
)();

let seed = 37;
const random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
const pick = (list) => list[Math.floor(random() * list.length)];
const COUNTS = [undefined, null, 0, 1, 2, 3, 4, 5, 7, 16, 64, 90, -3, 2.6, NaN, '4', ' ', 'x'];
const PATTERNS = [undefined, null, 'x', [], [1], [0], [1, 0], [0, 0, 0], [1, 0, 1, 1], [0, 1, null, '0', 1, 2], [1, 1, 1, 0, 0, 1, 0]];
const randomFields = () => ({
  every: pick(COUNTS), cycleDiv: pick(COUNTS), counterDiv: pick(COUNTS),
  clockMode: pick([undefined, 'mute-pattern', 'fragment-compress', 'x']), pattern: pick(PATTERNS),
});

test('raster settings: every stored form is read as before', () => {
  assert.deepEqual(raster.readRasterPolicy(undefined), oldRaster.fu(undefined));
  for (let i = 0; i < 6000; i += 1) {
    const fields = randomFields();
    const now = raster.readRasterPolicy(fields);
    assert.deepEqual(now, oldRaster.fu(fields), JSON.stringify(fields));
    assert.deepEqual(raster.readRasterPolicy(now), now);
    assert.equal(raster.isContinuous(now), oldRaster.X0(fields));
    assert.equal(raster.isSilent(now), oldRaster.EG(fields));
    assert.equal(raster.activeSteps(now.pattern), oldRaster.gie(now.pattern, now.counterDiv));
    assert.deepEqual(raster.resizeSteps(fields.pattern, fields.counterDiv), oldRaster.x4(fields.pattern, fields.counterDiv));
    assert.deepEqual(raster.readSteps(fields.pattern, fields.counterDiv), oldRaster.kw(fields.pattern, fields.counterDiv));
    assert.deepEqual(
      raster.readRasterPattern(fields.pattern, fields.counterDiv, fields.every),
      oldRaster.Wy(fields.pattern, { counterDiv: fields.counterDiv, everyFallback: fields.every })
    );
    assert.deepEqual(raster.rasterPreview(now, 4), oldRaster.sle({ ...now, cycles: 4 }));
    assert.equal(raster.describeRaster(fields).split(' · ').slice(0, 3).join(), oldRaster.IG(fields).split(' · ').slice(0, 3).join());
  }
});

test('raster slots: the same slot at the same moment', () => {
  for (let i = 0; i < 6000; i += 1) {
    const settings = raster.readRasterPolicy(randomFields());
    const anchorSec = random() * 100;
    const cycleSec = pick([0.05, 0.25, 2, 2.2222, 8, random() * 4]);
    const atSec = pick([anchorSec, anchorSec - 1, anchorSec + random() * 60, anchorSec + (cycleSec / settings.cycleDiv) * 5]);
    const { audible, clockMode, ...times } = raster.slotAt(settings, atSec, anchorSec, cycleSec);
    const before = oldRaster.ile({ candidateStartSec: atSec, transportAnchorSec: anchorSec, cycleDurationSec: cycleSec, policy: settings });
    assert.equal(audible, before.audible);
    assert.equal(clockMode, settings.clockMode);
    for (const [name, value] of Object.entries(times)) assert.ok(Math.abs(value - before[name]) < 1e-9, `${name} ${value} / ${before[name]}`);
  }
});

/* ---------------------------------------------------------------- scheduler ---------------------------------------------------------------- */

const source03b = fs.readFileSync(path.join(ROOT, 'src/audio/03b_rfl_pattern_and_sample_playback.js'), 'utf8');
const newHook = source03b.slice(source03b.indexOf('const rflRaster ='), source03b.indexOf('function mSe('));
const oldHook = `${fixture('legacy_root_follow_raster')}\n${fixture('legacy_root_follow_scheduler')}`;

/** React's effect rules, a clock that only the test moves, and stand-ins that write down every call. */
function rig(hookSource, hookName) {
  const calls = [], events = [], errors = [], timers = new Map();
  let slots = [], cursor = 0, timerId = 0;
  const clock = { now: 5, wall: 0 };
  const log = (name, ...args) => calls.push([name, +clock.now.toFixed(6), ...args]);
  const param = (name) => ({
    setValueAtTime: (value, at) => log(`${name}.set`, value, at),
    linearRampToValueAtTime: (value, at) => log(`${name}.ramp`, value, at),
  });
  const node = (kind) => ({
    kind, gain: param(kind), frequency: {}, Q: {},
    connect: (to) => log('connect', kind, to.kind),
  });
  const ctx = {
    state: 'running',
    get currentTime() { return clock.now; },
    createGain: () => node('gain'),
    createBiquadFilter: () => node('filter'),
  };
  const same = (a, b) => a && b && a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
  let pendingEffects = [];
  const P = {
    useRef(initial) { const i = cursor++; return (slots[i] ??= { current: initial }); },
    useEffect(run, deps) {
      const i = cursor++, slot = (slots[i] ??= {});
      if (deps && same(deps, slot.deps)) return;
      slot.deps = deps;
      pendingEffects.push({ slot, run });
    },
  };
  const model = { root: 220, pressure: 0, failNext: false, samples: 0 };
  const sharedRefs = {
    cacheRef: { current: new Map() }, gainRef: { current: null }, tokenRef: { current: 0 }, timerRef: { current: null },
    activeNodesRef: { current: new Set() }, activeSynthVoicesRef: { current: new Map() }, reconnectRef: { current: null },
  };
  // A stop says what it ended; a stop with nothing to end has no effect in the app.
  const stop = (refs) => {
    refs.tokenRef.current += 1;
    if (refs.timerRef.current !== null) timers.delete(refs.timerRef.current);
    refs.timerRef.current = null;
    if (refs.gainRef.current) log('stop');
    refs.gainRef.current = null;
  };
  const render = (kind) => async (input) => {
    const { ctx: _ctx, refs, dynamicRefs, entry, entryConfig, impulseRasterWindow: slot, ...plain } = input;
    log(kind, entry.id, !!entryConfig, plain, dynamicRefs.getCurrentRootHzRef.current(), dynamicRefs.volumeRef.current,
      dynamicRefs.granulationModeRef.current, dynamicRefs.granularSettingsRef.current.id,
      slot ? [slot.clockMode, slot.slotStartSec, slot.slotEndSec, slot.slotDurationSec, slot.rootFollowWindowStartSec, slot.rootFollowWindowDurationSec].map((v) => (typeof v === 'number' ? +v.toFixed(8) : v)) : null);
    await null;
    if (model.failNext) { model.failNext = false; throw new Error('render'); }
    model.samples += 1;
    const reach = kind === 'synth' ? 0.12 : 0.09;
    const nextSliceStart = kind === 'synth' ? clock.now + reach : Math.max(input.nextSliceStart + dynamicRefs.granularSettingsRef.current.stepMs / 1000, clock.now + 0.05);
    return {
      nextSliceStart, sessionAnchorHz: input.sessionAnchorHz ?? 200, delayMs: 24,
      ...(kind === 'material' ? { materialSmoothedRootHz: (input.materialSmoothedRootHz ?? 100) + 1 } : {}),
    };
  };
  const scope = {
    ...numeric, P,
    console: { error: () => errors.push('error'), warn: console.warn },
    window: {
      setTimeout: (run, ms) => { timerId += 1; timers.set(timerId, { at: clock.wall + ms, run }); log('wait', +ms.toFixed(5)); return timerId; },
      clearTimeout: (id) => timers.delete(id),
    },
    __XenTs_rootFollowRaster: raster,
    ...policy,
    __XenLiveTempo: { followKey: (bpm) => bpm },
    __XenRflLivePhase: { update: ({ ctx: _ctx, token: _token, ...info }) => log('phase', info), clear: () => {} },
    __XenAttackLanes: { phaseRfl: (t, now, bar) => { t.transportAnchor ??= Math.ceil((now + 0.02) / bar) * bar; } },
    __XenBassGrid: { quantizeRFL: (hz) => Math.round(hz) },
    __XenPan: { route: (_ctx, lane, bus) => ({ kind: `pan ${lane} ${bus.kind}` }), tap: (_ctx, lane, bus, from, to) => log('tap', lane, bus.kind, from.kind, to.kind) },
    __XenAudioDecode: { decode: async (blob, options) => { log('decode', blob.id, options.name, options.type); return { id: blob.id }; } },
    __materialAudioBlob: (entry, why) => { log('blob', entry.id, why); return { id: entry.id, type: 'audio/wav' }; },
    __xenBoundAudioBufferCache: (cache, id, buffer) => { cache.set(id, buffer); while (cache.size > 1) cache.delete(cache.keys().next().value); },
    __f442RFLRasterPolicy: (fields, muted) => raster.readRasterPolicy(muted ? undefined : fields),
    __f442RFLBaseSettings: (_refs, settings) => settings,
    __f49SetRFLVolume: (refs, _ctx, volume) => {
      const bus = refs.gainRef.current;
      if (!bus || bus.__f49VolumeTarget === volume) return;
      bus.__f49VolumeTarget = volume;
      log('volume', volume);
    },
    __f49ArmRFLBoundaryAttack: (_refs, _ctx, at) => log('arm', at),
    __f49StopRFL: stop, Sp: stop,
    __xenP7389FastReconnectSynth: ({ targetHz, anchorHz, timeConstantSec }) => { log('reconnect', targetHz, anchorHz, timeConstantSec); return true; },
    $V: async (_ctx, config) => { log('samples', config.synthPattern.id); },
    Eye: ({ entry, impulseRasterActive }) => log('resident', entry.id, impulseRasterActive),
    renderRflSynth: render('synth'), renderRflMaterial: render('material'),
    nV: (bpm) => (60 / Math.max(40, bpm)) * 4,
    tV: (mode) => (mode === 'double' ? 0.5 : mode === 'half' ? 2 : 1),
    Lfe: (entry, mode, bpm) => (60 / bpm) * 4 * entry.bars * scope.tV(mode),
    rs: material.firstGridTime,
    Ys: ({ stage, entry, detail }) => {
      if (stage === 'first-render-window') events.push(['started', entry.id, detail.renderWindowStartSec]);
      if (stage === 'scheduler-error') events.push(['failed', entry.id, detail.message]);
    },
    gge: () => '', _ge() {}, zge() {}, j2() {}, Bb() {},
  };
  scope.globalThis = scope;
  const names = Object.keys(scope);
  const [hook, listeners] = new Function(...names, `${hookSource}\nreturn [${hookName}, typeof rflLoopListeners === 'undefined' ? null : rflLoopListeners];`)(...names.map((n) => scope[n]));
  listeners?.add((event) => events.push([event.stage, event.loopId, event.startSec ?? event.message]));
  const settle = async () => { for (let i = 0; i < 12; i += 1) await null; };
  const host = {
    getRhythmBus: () => ({ kind: 'rhythm' }), ensureMyzelPostFxRouter: () => log('router'), getForgeSend: () => (model.forge ? { kind: 'forge' } : null),
    getCurrentRootHz: () => model.root, getAudioPressureBias: () => model.pressure,
  };
  return {
    calls, events, errors, model, clock, sharedRefs,
    async render(props) {
      cursor = 0;
      pendingEffects = [];
      hook({ audioCtx: ctx, ...host, ...props, playfieldCursorInside: props.rootFollowPreviewActive || props.rootFollowPlayfieldInside, refs: { ...sharedRefs } /* a new object on every render, as in the app */ });
      const due = pendingEffects;
      for (const { slot } of due) { slot.cleanup?.(); slot.cleanup = undefined; }
      for (const { slot, run } of due) slot.cleanup = run();
      await settle();
    },
    async advance(ms) {
      const end = clock.wall + ms;
      for (;;) {
        const next = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        timers.delete(next[0]);
        clock.now += (next[1].at - clock.wall) / 1000;
        clock.wall = next[1].at;
        next[1].run();
        await settle();
      }
      clock.now += (end - clock.wall) / 1000;
      clock.wall = end;
    },
  };
}

const ENTRIES = [{ id: 'a', name: 'A', bars: 1 }, { id: 'b', bars: 2 }, { id: 'short', bars: 0.5 }];
const CONFIGS = [
  null,
  { sourceKind: 'material', renderMode: 'granular' },
  { sourceKind: 'synth', renderMode: 'granular', synthPattern: { id: 'x', bars: 1, beatsPerBar: 4, baseHz: 110 } },
  { sourceKind: 'synth', renderMode: 'direct', rootHz: 180, synthPattern: { id: 'p', bars: 2, beatsPerBar: 3, baseHz: 110 } },
];
const RASTERS = [[1, 1, [1]], [1, 1, [1]], [2, 4, [1, 0]], [3, 2, [1, 0, 1]], [4, 4, [0, 0, 0, 1]]];
const randomProps = () => {
  const [counter, cycle, steps] = pick(RASTERS);
  return {
    nexusActive: true, rootFollowLoopActive: true, selectedRootFollowLoop: pick(ENTRIES), selectedRootFollowLoopConfig: pick(CONFIGS),
    quantizeBpm: pick([90, 120, 133]), rootFollowLoopTimeMode: pick(['normal', 'double', 'half']), rootFollowLoopVolume: 0.5,
    rootFollowLoopGranulationMode: 'flowing', rootFollowGranularSettings: { id: 1, stepMs: 24, startLeadMs: 30 },
    rootFollowImpulsRasterEvery: counter, rootFollowImpulsRasterCycleDiv: cycle, rootFollowImpulsRasterPattern: steps,
    rootFollowImpulsRasterClockMode: pick(['fragment-compress', 'mute-pattern']), rootFollowImpulsRasterMuted: random() < 0.15,
    rootFollowPreviewActive: random() < 0.3, rootFollowPlayfieldInside: true,
  };
};

test('scheduler: the same calls in 150 random sessions', async () => {
  let renders = 0, muted = 0, started = 0;
  for (let session = 0; session < 150; session += 1) {
    const now = rig(newHook, 'useRootFollowLoop');
    const before = rig(oldHook, 'dSe');
    const both = async (act) => { await act(now); await act(before); };
    let props = randomProps();
    if (session % 9 === 0) props = { ...props, rootFollowPlayfieldInside: false, rootFollowPreviewActive: false };
    await both((r) => r.render(props));
    for (let step = 0; step < 8; step += 1) {
      const change = pick(['none', 'root', 'volume', 'settings', 'pressure', 'gate', 'raster', 'entry', 'tempo', 'preview', 'power', 'forge']);
      const value = random();
      if (change === 'root') await both((r) => { r.model.root = 80 + value * 400; });
      if (change === 'pressure') await both((r) => { r.model.pressure = value; });
      if (change === 'forge') await both((r) => { r.model.forge = value > 0.5; });
      if (change === 'volume') props = { ...props, rootFollowLoopVolume: value };
      if (change === 'settings') props = { ...props, rootFollowLoopGranulationMode: 'grainy', rootFollowGranularSettings: { id: value, stepMs: 12 + value * 40, startLeadMs: value * 60 } };
      if (change === 'gate') props = { ...props, rootFollowPlayfieldInside: !props.rootFollowPlayfieldInside };
      if (change === 'preview') props = { ...props, rootFollowPreviewActive: !props.rootFollowPreviewActive };
      if (change === 'power') props = { ...props, nexusActive: !props.nexusActive };
      if (change === 'tempo') props = { ...props, quantizeBpm: 80 + Math.round(value * 80) };
      if (change === 'entry') props = { ...props, selectedRootFollowLoop: pick([null, ...ENTRIES]), selectedRootFollowLoopConfig: pick(CONFIGS) };
      if (change === 'raster') { const { rootFollowImpulsRasterEvery, rootFollowImpulsRasterCycleDiv, rootFollowImpulsRasterPattern } = randomProps(); props = { ...props, rootFollowImpulsRasterEvery, rootFollowImpulsRasterCycleDiv, rootFollowImpulsRasterPattern }; }
      await both((r) => r.render(props));
      await both((r) => r.advance(20 + value * 900));
    }
    await both((r) => r.render({ ...props, nexusActive: false }));
    await both((r) => r.advance(500));
    assert.deepEqual(now.calls, before.calls, `session ${session}`);
    assert.deepEqual(now.events, before.events, `session ${session}`);
    renders += now.model.samples;
    muted += now.calls.filter(([name, , ms]) => name === 'wait' && ms > 24).length;
    started += now.events.length;
  }
  assert.ok(renders > 3000 && muted > 100 && started > 100, `${renders} renders, ${muted} muted waits, ${started} starts`);
});

test('a raster with every segment off builds no audio nodes, and the loop starts when a segment is switched on', async () => {
  const props = { ...randomProps(), selectedRootFollowLoop: ENTRIES[0], selectedRootFollowLoopConfig: null, rootFollowImpulsRasterMuted: false, rootFollowImpulsRasterEvery: 2, rootFollowImpulsRasterCycleDiv: 1 };
  const r = rig(newHook, 'useRootFollowLoop');
  await r.render({ ...props, rootFollowImpulsRasterPattern: [0, 0] });
  await r.advance(500);
  assert.deepEqual(r.calls.filter(([name]) => !['blob', 'decode', 'resident'].includes(name)), []);
  await r.render({ ...props, rootFollowImpulsRasterPattern: [1, 0] });
  await r.advance(500);
  assert.equal(r.events[0][0], 'started');
});

test('an error ends the loop and is reported, on the first and on a later window', async () => {
  for (const wait of [0, 400]) {
    const r = rig(newHook, 'useRootFollowLoop');
    const props = { ...randomProps(), selectedRootFollowLoop: ENTRIES[0], selectedRootFollowLoopConfig: null, rootFollowImpulsRasterMuted: true };
    if (!wait) r.model.failNext = true;
    await r.render(props);
    if (wait) { await r.advance(wait); r.model.failNext = true; }
    await r.advance(100);
    const calls = r.calls.length;
    await r.advance(500);
    assert.equal(r.calls.length, calls, 'nothing runs on');
    assert.deepEqual(r.events.at(-1), ['failed', 'a', 'render']);
    assert.equal(r.errors.length, 1);
    await r.render({ ...props, nexusActive: false });
    assert.equal(r.calls.filter(([name]) => name === 'stop').length, 1, 'one stop per run');
  }
});

test('a key moves sounding synth notes at once, for as long as the loop runs', async () => {
  const props = { ...randomProps(), selectedRootFollowLoop: ENTRIES[0], selectedRootFollowLoopConfig: CONFIGS[3], rootFollowImpulsRasterMuted: true };
  const r = rig(newHook, 'useRootFollowLoop');
  await r.render(props);
  const reconnect = r.sharedRefs.reconnectRef.current;
  assert.equal(reconnect(333.3, 'keyboard'), true);
  const [name, , ...values] = r.calls.at(-1);
  assert.deepEqual([name, ...values], ['reconnect', 333, 200, 0.009]);
  await r.render({ ...props, nexusActive: false });
  assert.equal(r.sharedRefs.reconnectRef.current, null);
  assert.equal(reconnect(300), false);
});
