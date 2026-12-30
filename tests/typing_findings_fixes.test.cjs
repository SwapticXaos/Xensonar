'use strict';
/* The 13 faults that came to light while the app was typed (docs/PRUEFFRAGEN_2026-12-28.md). One test per fault;
   each runs the real source in a small world of its own. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = (rel) => fs.readFileSync(path.join(__dirname, '..', 'src', rel), 'utf8');
/** Source from one text up to (not including) the next one. */
function cut(source, from, to) {
  const a = source.indexOf(from);
  assert.ok(a >= 0, 'not found: ' + from);
  const b = source.indexOf(to, a + from.length);
  assert.ok(b > a, 'not found: ' + to);
  return source.slice(a, b);
}
const run = (code, scope, result) => vm.runInNewContext(code + '\n;(' + result + ')', scope);
const plain = (value) => JSON.parse(JSON.stringify(value));

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => void map.set(k, String(v)) };
}

test('1: a Nodal library with more than 48 instruments opens, shrinks and only refuses new ones', () => {
  const entries = Array.from({ length: 60 }, (_, i) => ({ id: 'n' + i, revision: 1, instrument: { name: 'Tone ' + i } }));
  const storage = memoryStorage({
    'xensonar.nodal.instruments.v1': JSON.stringify({ schema: 'xensonar.nodal-library', schemaVersion: 1, entries }),
  });
  const code = cut(read('nodal/03_library.js'), 'function createNodalInstrumentLibrary(', 'const __XenNodalLibrary');
  const create = run(code, {}, 'createNodalInstrumentLibrary');
  const library = create({ normalize: (x) => ({ ...x }), serialize: (x) => JSON.stringify(x) }, () => storage);
  assert.equal(library.list().length, 60);
  assert.throws(() => library.save({ name: 'One more' }), /library full/);
  assert.equal(library.rename('n3', 1, 'Renamed').instrument.name, 'Renamed');
  assert.equal(library.remove('n59', 1), true);
  assert.equal(library.list().length, 59);
  assert.throws(
    () => library.importPackage(JSON.stringify({ schema: 'xensonar.nodal-library', schemaVersion: 1, entries: [{ id: 'new', revision: 1, instrument: { name: 'New' } }] })),
    /library full/
  );
  for (let i = 47; i < 59; i++) library.remove('n' + i, 1);
  assert.equal(library.save({ name: 'One more' }).instrument.name, 'One more', 'below the limit there is room again');
});

test('1: a custom instrument library with more than 48 entries opens as well', () => {
  const source = read('mix/06_custom_instruments.js');
  const entries = Array.from({ length: 50 }, (_, i) => ({ id: 'custom:' + i, instrument: { name: 'C' + i } }));
  const list = run(
    "let __mlCustomStoredText='',__mlCustomStoredEntries=[];const __mlCustomStorageKey='k',__mlCustomId=id=>/^custom:/.test(id),__mlCustomDefinition=x=>x;" +
      cut(source, 'function __mlCustomList()', 'function __mlCustomFind('),
    { localStorage: memoryStorage({ k: JSON.stringify(entries) }) },
    '__mlCustomList'
  );
  assert.equal(list().length, 50);
});

test('2: the donor workshop builds its analysis only while there is a selection', () => {
  const source = read('rooms/05_lab_donor_workshop_dialog.js');
  const code = cut(source, 'const analysisSection = ', 'return u.jsx("div", { className: "f341-backdrop"');
  const names = ['action', 'analysisText', 'availableRoles', 'body', 'busy', 'canvas', 'choiceIndex', 'down', 'drag', 'frame', 'frameIndex',
    'hybrid', 'layer', 'markRegion', 'materialMode', 'phraseMode', 'metrics', 'move', 'point', 'range', 'reanalyse', 'setLayer', 'setViewport', 'source', 'up'];
  const build = (selection) =>
    run('', {
      ...Object.fromEntries(names.map((n) => [n, null])),
      action: () => 'x',
      selection,
      config: { regions: [{ id: 'r', role: 'include', start: 0.25, end: 0.5 }] },
      roleNames: { include: 'Include' },
      __f35623WorkbenchAnalysisView: () => null,
      __F341Workbench: {},
      u: { Fragment: 'f', jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    }, '(()=>{' + code + ';return analysisSection})()');
  assert.equal(build(null), null);
  assert.match(JSON.stringify(build({ duration: 4 })), /Include · 1\.00–2\.00 s/);
});

/** The desktop sync with one master recording of two parts. */
function desktopSync({ parts, refuse = () => false }) {
  const source = read('package_station/03_desktop_library_sync.js');
  const calls = [];
  const code =
    "const LONG_MASTER_DB='master',yieldTick=async()=>{};" + cut(source, 'async function streamMasterRecording(', 'async function refreshInfo()');
  const stream = run(code, {
    Blob, ArrayBuffer, Uint8Array, Number, String, Error,
    __XenWav: { float32StereoHeader: () => new Uint8Array(44) },
    readDatabaseValue: async (_db, store, key) => (store === 'takes' ? { frames: 2, sampleRate: 48000, parts: 2 } : parts[Number(key.slice(-7))]),
  }, 'streamMasterRecording');
  const api = {
    writeChunk: async (what, payload) => {
      calls.push(what);
      if (what === 'begin') return { ok: true, streamId: 's' };
      return refuse(what, calls) ? { ok: false, error: 'disk full' } : { ok: true, bytes: payload?.chunk?.length };
    },
  };
  return { calls, go: () => stream(api, { itemId: 'take', key: 'take' }, {}) };
}

test('3: a recording reaches the desktop folder complete or not at all', async () => {
  const part = new Uint8Array(8);
  const good = desktopSync({ parts: [part, part.buffer] });
  assert.equal((await good.go()).ok, true);
  assert.deepEqual(good.calls, ['begin', 'chunk', 'chunk', 'chunk', 'commit']);

  const full = desktopSync({ parts: [part, part], refuse: (what, calls) => what === 'chunk' && calls.length > 2 });
  await assert.rejects(full.go(), /disk full/);
  assert.deepEqual(full.calls, ['begin', 'chunk', 'chunk', 'abort']);

  for (const missing of [undefined, 'not PCM']) {
    const gap = desktopSync({ parts: [part, missing] });
    await assert.rejects(gap.go(), /incomplete/);
    assert.equal(gap.calls.at(-1), 'abort');
    assert.ok(!gap.calls.includes('commit'));
  }
});

test('4: a JSON package gives frozen notes and pattern variants their new sample ids', () => {
  const clone = (x) => structuredClone(x);
  const convert = run(
    cut(read('app/forge/03_spectral_grid_and_archives.js'), 'function wO(e, t, n)', 'function ALe()'),
    { $n: clone, Bi: clone, Di: clone, Object },
    'wO'
  );
  const note = (preset) => ({ id: 'n', trackId: 't', instrumentPresetOverride: preset });
  const project = {
    id: 'p', name: 'P', patternLinks: {},
    composer: { tracks: [{ id: 't', instrumentPreset: 'sample:old' }, { id: 'u', instrumentPreset: 'sine' }], notes: [note('sample:old'), note('sample:unknown'), note('nodal:a@1'), note(null), {}] },
    patternVariants: { t: { patternA: [note('sample:old')], patternB: [], patternC: [note('sine')] } },
  };
  const before = plain(project);
  const out = plain(convert(project, new Map([['old', 'new']])));
  assert.deepEqual(out.composer.tracks.map((t) => t.instrumentPreset), ['sample:new', 'sine']);
  assert.deepEqual(out.composer.notes.map((n) => n.instrumentPresetOverride), ['sample:new', 'sample:unknown', 'nodal:a@1', null, undefined]);
  assert.equal(out.patternVariants.t.patternA[0].instrumentPresetOverride, 'sample:new');
  assert.equal(out.patternVariants.t.patternC[0].instrumentPresetOverride, 'sine');
  assert.deepEqual(plain(project), before, 'the package itself stays as it was');
});

test('5: the live PsyBass gets the interval choice and the tuning of the player', () => {
  const source = read('rhythm/04b_drum_step_probability_and_scheduler.js');
  const build = run('const ' + cut(source, '  bIe = (', '  yIe = (').trim().replace(/,$/, ';'), {}, 'bIe');
  const values = build({ bassLevel: 1, bassGrit: 0.2, rootHz: 55, stepDurationSec: 0.1, psyBassPitchMode: 'follow-grid', gridTuning: 'bp' }).values;
  assert.equal(values.psyBassPitchMode, 'follow-grid');
  assert.equal(values.gridTuning, 'bp');
  const step = cut(source, '  SIe = (', '  vIe = (');
  assert.match(step, /psyBassPitchMode: t\.psyBassPitchMode/);
  assert.match(step, /gridTuning: t\.gridTuning/);
});

test('6: Schwarmdeuter Density: 50 % changes nothing, less thins out, more condenses', () => {
  const helpers = read('runtime/instrument/01_voice_gradients_and_effects.js');
  const code =
    helpers.slice(helpers.indexOf('const Xs = 1e-6;')) + '\n' +
    cut(read('runtime/instrument/02_observation_and_sample_storage.js'), 'class LZ {', 'const BZ = ');
  const clampNum = (x, a, b) => Math.max(a, Math.min(b, x));
  const Analyser = run(code, {
    Math, clampNum, clampNumLo: clampNum, clampUnit: (x) => clampNum(x, 0, 1), lerpNum: (a, b, t) => a + (b - a) * t,
  }, 'LZ');
  const particles = Array.from({ length: 12 }, (_, i) => ({ x: 380 + (i % 4) * 18, y: 280 + i * 5, vx: 30 + i, vy: 10 - i, freq: 220 * 2 ** (i / 12) }));
  const settings = { sensitivity: 0.66, memorySeconds: 1.6, pitchEntropyMode: 'chromatic12' };
  const at = (densityBias) => new Analyser().update({ time: 1, dt: 0.1, bounds: { width: 800, height: 600 }, particles }, { ...settings, densityBias });
  const [low, middle, high, absent] = [at(0), at(0.5), at(1), at(undefined)];
  assert.deepEqual(plain(middle), plain(absent));
  assert.deepEqual(plain(low.raw), plain(high.raw), 'what is measured does not depend on the control');
  for (const name of ['cohesion', 'crystallization', 'pressure']) {
    assert.ok(low.descriptors[name] < middle.descriptors[name] && middle.descriptors[name] < high.descriptors[name], name);
  }
  assert.equal(low.descriptors.fracture, high.descriptors.fracture, 'moving the control is no sudden change of the swarm');
});

test('7: a drum preview says so, and both timelines ask for it', () => {
  assert.match(read('forge_and_melodic/04_render_cache_and_stems.js'), /drumPreviewOnly: e\.drumPreviewOnly === true/);
  for (const file of ['rooms/05_canonical_melodic_composer_and_canvas.js', 'rooms/06_canonical_room_controller.js'])
    assert.match(read(file), /!b9e\(\)\?\.drumPreviewOnly/);
});

test('8: a dual donor session with unconfirmed marks is explained, not written', async () => {
  const code = cut(read('rooms/04_lab_dual_donor_workbench.js'), 'const exportSession = async () => {', 'const importSession = ');
  const go = async (value) => {
    const notices = [], files = [];
    await run(code, {
      sources: { A: {}, B: {} }, plan: { name: 'Pair' }, experiment: () => value, setNotice: (t) => notices.push(t),
      __f35636SessionFile: async (v) => v.plan, __f35636Download: (_file, name) => files.push(name),
    }, 'exportSession')();
    return { notices, files };
  };
  const refused = await go(null);
  assert.deepEqual(refused.files, []);
  assert.match(refused.notices[0], /Confirm its marks/);
  assert.deepEqual((await go({ plan: {} })).files, ['Pair.xds']);
});

test('9: Details opens entries of the sessionStorage', async () => {
  const code = cut(read('package_station/01_binary_archive.js'), 'async function catalogueInspect(row){', "  }else if(row.source==='database'&&row.db===LONG_MASTER_DB");
  const inspect = run(code + '}return {value,location}}', {
    JSON, Number, String, Error,
    check: (ok, text) => { if (!ok) throw Error(text); },
    catalogueItems: (v) => (Array.isArray(v) ? v : [v]),
    env: { localStorage: memoryStorage({ k: '[{"id":"local"}]' }), sessionStorage: memoryStorage({ k: '[{"id":"a"},{"id":"b"}]' }) },
  }, 'catalogueInspect');
  const found = await inspect({ id: 'session:k:1', source: 'session', key: 'k', itemId: 'b' });
  assert.equal(found.value.id, 'b');
  assert.equal(found.location, 'sessionStorage / k');
  assert.equal((await inspect({ id: 'local:k:0', source: 'local', key: 'k', itemId: 'local' })).location, 'localStorage / k');
});

/** The real Nodal surface with a player that can be told to fail. */
function nodalSurface() {
  const source = read('nodal/12_surface_runtime.js');
  const world = { now: 1000, warp: { v: 3 }, notes: 0, prepares: 0, failing: false };
  const create = run(
    read('audio/lifecycle/00_voice_lease.js') + '\n' + source.slice(source.indexOf('function createNodalSurfaceRuntime(')),
    {
      performance: { now: () => world.now }, nodalLivePlanCosts: () => ({ attack: 1, tail: 1 }),
      __XenNodalFactoryTroodleKey: 'nodal:factory:troodle', __XenNodalBuiltinTroodle: null,
      __XenNodalHoldPCM: { play: () => null, stopAll() {} }, __XenLiveTempo: { clockWarp: () => world.warp },
    },
    'createNodalSurfaceRuntime'
  );
  const instrument = { name: 'A', seed: 1, referenceHz: 220, articulation: { durationSec: 0.3 } };
  const player = {
    snapshot: () => ({ disposed: false }), isPrepared: () => true, pin: () => true, unpin() {}, route() {}, placement() {}, dispose() {},
    prepare: async () => { world.prepares++; if (world.failing) throw Error('no memory'); },
    noteOn: () => (world.notes++, { id: 'voice-1', isHoldClock: true, cut: () => true, noteOff() {} }),
  };
  const context = { state: 'running', currentTime: 5, sampleRate: 48000 };
  const surface = create({ library: { list: () => [{ id: 'a', revision: 1, instrument }] }, live: { createPlayer: async () => player }, model: { semanticKey: (i) => i.name } });
  surface.configure({ getContext: () => context, getOutput: () => ({}), ensureReady: async () => {}, acquire: () => ({ release() {} }) });
  return { surface, world, context };
}

test('10: a held Nodal key is only told about its rhythm when something changed', async () => {
  const { surface, world, context } = nodalSurface();
  const id = 'nodal:a@1', gesture = { keyId: 'q', startedAtMs: 990, intervalMs: 125, active: true };
  const volumes = [1, 1], timing = [0, 0], pattern = [1, 0];
  await surface.select('keyboard', id);
  surface.note('keyboard', id, {
    frequency: 220, gain: 0.3, held: true, nodalHoldKeyId: 'q', nodalHoldGestureEpochMs: 990,
    nodalHoldClock: { warp: world.warp, startSec: 5.01, intervalMs: 125, pattern, slotVolumes: volumes, slotMicrotiming: timing },
  }, context);
  assert.equal(world.notes, 1);
  const frame = (p = pattern) => surface.syncHoldClock('keyboard', gesture, p, id, context, 220, null, volumes, timing);
  for (let i = 0; i < 5; i++) frame();
  assert.equal(world.notes, 1, 'nothing changed: nothing is sent');
  frame([1, 1]);
  frame([1, 1]);
  assert.equal(world.notes, 2, 'a changed pattern is sent once');
  world.warp = { v: 4 };
  frame([1, 1]);
  frame([1, 1]);
  assert.equal(world.notes, 3, 'a changed tempo is sent once');
});

test('11: a failed preparation of a held key is repeated, at most once a second', async () => {
  const { surface, world } = nodalSurface();
  world.failing = true;
  assert.equal(await surface.prepareHold('keyboard', 'nodal:a@1'), null);
  world.failing = false;
  assert.equal(await surface.prepareHold('keyboard', 'nodal:a@1'), null, 'not at every pulse');
  assert.equal(world.prepares, 1);
  world.now += 1001;
  const ready = await surface.prepareHold('keyboard', 'nodal:a@1');
  assert.equal(ready.pinned, true);
  assert.equal(world.prepares, 2);
  await surface.prepareHold('keyboard', 'nodal:a@1');
  assert.equal(world.prepares, 2, 'once ready it is not prepared again');
});

test('12: the shell gives the effects builder the memory that switching off has to empty', () => {
  const call = cut(read('app/forge/01_room_shell.js'), 'sv = YZ({', '})');
  assert.match(call, /collectiveMemoryFramesRef: Ih/);
  assert.match(call, /collectiveMemorySummaryRef: Eh/);
});

test('13: the volume fader works while a single Nodal note is auditioned', () => {
  const source = read('rooms/03b_canonical_preview_audition_and_export.js');
  const levels = [];
  const param = { value: 1, cancelAndHoldAtTime() {}, linearRampToValueAtTime: (v) => levels.push(v) };
  const session = (extra) => ({ ctx: { currentTime: 0 }, liveEnabledIds: new Set(['t']), stemGains: new Map([['t', { gain: param }]]), ...extra });
  let playing;
  const setVolume = run(
    'let __mlSoloTrackId=null,__mlDrumsAudible=true;' + cut(source, 'function __mlTrackFaderValue(', 'function __mlToggleDrums('),
    { b9e: () => playing, Number, Math, Set },
    '__mlSetLiveTrackVolume'
  );
  const last = () => Number(levels.at(-1).toFixed(6));
  // The voice already sounds at 0.4: at 0.4 the bus stays at 1, at 0.2 it halves.
  playing = session({ liveTrackVolumes: new Map([['t', 0.4]]), voicedTrackVolumes: new Map([['t', 0.4]]) });
  assert.equal(setVolume('t', 0.4), true);
  assert.equal(last(), 1);
  setVolume('t', 0.2);
  assert.equal(last(), 0.5);
  playing = session({ liveTrackVolumes: new Map([['t', 0]]), voicedTrackVolumes: new Map([['t', 0]]) });
  setVolume('t', 0.5);
  assert.ok(Number.isFinite(last()));
  // Stems are rendered at 0.8, as before.
  playing = session({ liveTrackVolumes: new Map([['t', 0.8]]) });
  setVolume('t', 0.4);
  assert.equal(last(), 0.5);
  assert.match(read('nodal/08_melodic_live_transport.js'), /liveTrackVolumes: trackVolumes\(\), voicedTrackVolumes: trackVolumes\(\)/);
});
