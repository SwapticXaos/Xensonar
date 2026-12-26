'use strict';

/* Round C Independent Baseline Parity Verification (TS-MOD-42..45)
 * Independent input fixtures and first-principles acoustic/state expectations verifying:
 *   1. TS-MOD-42 (Room 3): excitation timing, cooldown suppression & re-entry
 *   2. TS-MOD-43 (Particle Async Ownership): source/generation/context change during pending decode
 *   3. TS-MOD-44 (World v1 Persistence): notes & favourites round-trip codecs, dedup & cap
 *   4. TS-MOD-45 (Scale Grid & Keyboard): EDO, JI, and tritave (BP) frequencies, muted silence,
 *      10-cent step offsets & boundary shifts (GRID-SHIFT-KBD-01) */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileBundle } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadRoundCModules() {
  const code = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/room3TopologyEngine.ts'),
    path.join(ROOT, 'src/ts/runtime/particleTonePlanner.ts'),
    path.join(ROOT, 'src/ts/runtime/roomRegistryAndWorlds.ts'),
    path.join(ROOT, 'src/ts/runtime/scaleGridAndFxCurves.ts'),
  ]);
  return new Function(
    `${code}\nreturn { r3: __XenTs_room3TopologyEngine, ptp: __XenTs_particleTonePlanner, rrw: __XenTs_roomRegistryAndWorlds, sg: __XenTs_scaleGridAndFxCurves };`
  )();
}

test('Round C Parity · TS-MOD-42 Room 3 excitation timing, cooldown & re-entry', () => {
  const { r3 } = loadRoundCModules();
  const node = {
    id: 'res-parity-1',
    freq: 330,
    energy: 0.1,
    isCustomResident: true,
    customResidentSound: 'sample:chime',
    customResidentElasticPitch: true,
  };
  const frame = {
    active: true,
    residents: [{ id: 'res-parity-1', x: 160, y: 100, node }],
  };
  const config = {
    residentWaveExcitation: { sonarWaves: true },
    residentElasticPitch: false,
  };
  const linearDecay = (normR, decay) => Math.max(0, 1 - normR * decay);

  // Ripple crosses resident at exact midpoint: dist=60 within [prevRadius=50, radius=70] -> frac=0.5 -> occurredAtMs = nowMs - 8
  const ripple = { x: 100, y: 100, prevRadius: 50, radius: 70, maxRadius: 200, decay: 0.5 };

  // 1. Initial excitation at t = 1000 ms
  const hit1 = r3.evaluateResidentWaveExcitations(
    { frame, active: true, config, ripples: [ripple], sectorPulses: [], nowMs: 1000, targetFreq: 220 },
    linearDecay
  );
  assert.equal(hit1.length, 1);
  assert.equal(hit1[0].sourceKind, 'ripple');
  assert.equal(hit1[0].targetId, 'res-parity-1');
  assert.equal(hit1[0].occurredAtMs, 992); // 1000 - (1 - 0.5) * 16
  assert.equal(hit1[0].freq, 330);
  assert.equal(hit1[0].soundSelectionId, 'sample:chime');
  assert.equal(hit1[0].elasticPitchEnabled, true);
  assert.ok(Math.abs(hit1[0].waveGain - (1 - (60 / 200) * 0.5)) < 1e-12);
  assert.ok(node.energy > 0.7);

  // 2. Cooldown suppression at t = 1119 ms (< 120 ms ripple cooldown)
  const suppressed = r3.evaluateResidentWaveExcitations(
    { frame, active: true, config, ripples: [ripple], sectorPulses: [], nowMs: 1119, targetFreq: 220 },
    linearDecay
  );
  assert.equal(suppressed.length, 0, 'must suppress ripple re-trigger before 120 ms cooldown');

  // 3. Re-entry at t = 1120 ms (>= 120 ms cooldown)
  const hit2 = r3.evaluateResidentWaveExcitations(
    { frame, active: true, config, ripples: [ripple], sectorPulses: [], nowMs: 1120, targetFreq: 220 },
    linearDecay
  );
  assert.equal(hit2.length, 1, 'must allow ripple re-entry at 120 ms');
  assert.equal(hit2[0].occurredAtMs, 1112);

  // 4. Sector pulse cooldown (110 ms) & directional cone check (resident is due east at angle 0)
  const pulseEast = { x: 100, y: 100, prevRadius: 50, radius: 70, maxRadius: 200, decay: 0.5, direction: 'right' };
  const pulseNorth = { x: 100, y: 100, prevRadius: 50, radius: 70, maxRadius: 200, decay: 0.5, direction: 'up' };

  const blockedSector = r3.evaluateResidentWaveExcitations(
    { frame, active: true, config, ripples: [], sectorPulses: [pulseEast], nowMs: 1229, targetFreq: 220 },
    linearDecay
  );
  assert.equal(blockedSector.length, 0, 'sector pulse blocked before 110 ms cooldown');

  const offAxis = r3.evaluateResidentWaveExcitations(
    { frame, active: true, config, ripples: [], sectorPulses: [pulseNorth], nowMs: 1230, targetFreq: 220 },
    linearDecay
  );
  assert.equal(offAxis.length, 0, 'sector pulse outside +/-45 deg cone must not excite resident');

  const onAxis = r3.evaluateResidentWaveExcitations(
    { frame, active: true, config, ripples: [], sectorPulses: [pulseEast], nowMs: 1230, targetFreq: 220 },
    linearDecay
  );
  assert.equal(onAxis.length, 1, 'sector pulse on-axis at 110 ms re-entry must excite resident');
  assert.equal(onAxis[0].sourceKind, 'sector');
  assert.equal(onAxis[0].occurredAtMs, 1222);
});

test('Round C Parity · TS-MOD-43 async sample ownership across mid-decode source & generation switches', async () => {
  const src02b = require('./helpers/load_section.cjs').readEntrophonBackend();
  const sm = src02b.match(/function\s+__xenAsyncSampleOwned\s*\(/);
  const em = src02b.slice(sm.index + sm[0].length).match(/const\s+Iwe\s*=/);
  const sliceCode = src02b.slice(sm.index, sm.index + sm[0].length + em.index);

  const tsMod43 = compileBundle([
    path.join(ROOT, 'src/ts/core/numeric.ts'),
    path.join(ROOT, 'src/ts/runtime/particleTonePlanner.ts'),
  ]);

  let pendingResolve = null;
  let acquired = 0;
  let liveCtx = { state: 'running', currentTime: 2.0 };
  let livePreset = 'sample:A';
  let liveGeneration = 1;

  const scope = {
    Number,
    Math,
    Array,
    Map,
    Set,
    WeakMap,
    Float32Array,
    Float64Array,
    Object,
    Date,
    RangeError,
    MS: () => 5000,
    TF: () => new Promise((resolve) => { pendingResolve = resolve; }),
    FF: () => ({ fresh: true }),
    ea: () => {},
    y9: () => ({ anchorHz: 220, source: 'wave-root' }),
    vg: () => ({ targetDurationSec: 0.25 }),
    window: { clearTimeout() {}, setTimeout() { return 1; } },
  };
  scope.globalThis = scope;
  vm.createContext(scope);
  vm.runInContext(tsMod43, scope);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/lifecycle/00_voice_lease.js'), 'utf8'), scope);
  vm.runInContext(sliceCode + '\nthis.runPwe = Pwe;', scope);

  const pcm = { buffer: { duration: 0.5 }, baseHz: 220, playbackDurationSec: 0.25 };
  const makeReq = (fenceId, fenceGen, ctx) => ({
    sampleId: 's-1',
    ctx,
    rootFreq: 220,
    baseFreq: 220,
    volume: 0.5,
    startTime: 2.0,
    requestedAtMs: 5000,
    output: {},
    auxTargets: [],
    sourceFenceId: fenceId,
    sourceFenceGeneration: fenceGen,
    getLiveContext: () => liveCtx,
    getLiveParticlePreset: () => livePreset,
    getLiveParticleSourceGeneration: () => liveGeneration,
    acquireVoice: () => {
      acquired += 1;
      return null; // stop cleanly right after passing ownership check
    },
  });

  // Case 1: Source switches sample:A -> sample:B while decode is in flight
  const p1 = scope.runPwe(makeReq('sample:A', 1, liveCtx));
  livePreset = 'sample:B';
  liveGeneration = 2;
  pendingResolve(pcm);
  assert.equal(await p1, false);
  assert.equal(acquired, 0, 'mid-decode source switch must drop before voice acquisition');

  // Case 2: Source switches A -> B -> A (same preset ID, incremented generation)
  livePreset = 'sample:A';
  liveGeneration = 3;
  const p2 = scope.runPwe(makeReq('sample:A', 3, liveCtx));
  livePreset = 'sample:B';
  liveGeneration = 4;
  livePreset = 'sample:A';
  liveGeneration = 5;
  pendingResolve(pcm);
  assert.equal(await p2, false);
  assert.equal(acquired, 0, 'A->B->A stale generation must not authorize old async decode');

  // Case 3: Matching live context, preset and generation reaches admission
  const p3 = scope.runPwe(makeReq('sample:A', 5, liveCtx));
  pendingResolve(pcm);
  assert.equal(await p3, false); // acquireVoice returns null
  assert.equal(acquired, 1, 'current owner must pass ownership fence to voice admission');
});

test('Round C Parity · TS-MOD-44 World v1 notes and favourites round-trip', () => {
  const { rrw } = loadRoundCModules();
  assert.equal(rrw.WORLD_NOTES_STORAGE_KEY, 'xensonar.worldNotes.v1');
  assert.equal(rrw.WORLD_FAVORITES_STORAGE_KEY, 'xensonar.worldFavorites.v1');

  const world = {
    id: 'user-bp-study',
    label: 'BP · Study Orbit',
    description: 'Independent fixture for v1 persistence round-trip',
    baseFreq: 330,
    gridTuning: 'bp',
    quantizeOn: true,
    quantizeBpm: 98,
    quantizeSubdivision: '32',
    tags: ['Bohlen–Pierce', 'Study'],
    profile: { intensity: 'balanced' },
    mood: 'Focused',
  };

  // Notes v1 round-trip
  const keyNamed = rrw.resolveWorldNoteKey(world);
  assert.equal(keyNamed, 'id:user-bp-study');
  const keyUnnamed = rrw.resolveWorldNoteKey({ id: null, label: null, gridTuning: 'bp', baseFreq: 330 });
  assert.equal(keyUnnamed, 'grid:bp:330.0000');

  const notesRaw = rrw.stringifyWorldNotesMap({ [keyNamed]: 'Use soft pluck on 3/1 tritave' });
  const notesParsed = rrw.parseWorldNotesMap(notesRaw);
  assert.equal(notesParsed[keyNamed], 'Use soft pluck on 3/1 tritave');
  assert.deepEqual(rrw.parseWorldNotesMap('not-valid-json'), {});

  // Favourites v1 round-trip, deduplication, 24-item cap & removal
  let favs = [];
  favs = rrw.addWorldFavorite(favs, world, '2026-12-26T00:00:01.000Z');
  favs = rrw.addWorldFavorite(favs, { ...world }, '2026-12-26T00:00:02.000Z'); // duplicate ID ignored
  const favsRoundTripped = rrw.parseWorldFavoritesList(rrw.stringifyWorldFavoritesList(favs));
  assert.equal(favsRoundTripped.length, 1);
  assert.equal(favsRoundTripped[0].version, 1);
  assert.equal(favsRoundTripped[0].id, 'user-bp-study');
  assert.equal(rrw.isWorldFavorited(favsRoundTripped, world), true);

  // Cap at 24 distinct worlds (most recent first)
  let capped = favsRoundTripped;
  for (let i = 0; i < 26; i++) {
    capped = rrw.addWorldFavorite(
      capped,
      { ...world, id: `w-${i}`, baseFreq: 200 + i },
      `2026-12-26T00:01:${String(i).padStart(2, '0')}.000Z`
    );
  }
  assert.equal(capped.length, 24);
  assert.equal(capped[0].id, 'w-25');

  const afterRemove = rrw.removeWorldFavorite(capped, capped[0]);
  assert.equal(afterRemove.length, 23);
  assert.equal(afterRemove[0].id, 'w-24');
});

test('Round C Parity · TS-MOD-45 EDO, JI & tritave (BP) resolved frequencies, muted silence, offsets & boundary shifts', () => {
  const { sg } = loadRoundCModules();
  const tritaveCents = 1200 * Math.log2(3);
  const bpCents = Array.from({ length: 13 }, (_, k) => (k * tritaveCents) / 13);
  const edo12Cents = Array.from({ length: 12 }, (_, k) => k * 100);
  const jiRatios = [{ ratio: 1 }, { ratio: 5 / 4 }, { ratio: 3 / 2 }];

  const deps = {
    getFrequencyRange: (base) => ({ min: base * 0.5, max: base * 3.1 }),
    jiRatios,
    getScaleCents: (t) => (t === 'bp' ? bpCents : edo12Cents),
    getScalePeriod: (t) => (t === 'bp' ? 3 : 2),
  };

  // 1. 12-EDO: exact frequency, mute degree 7 (perfect fifth = silence), offset degree 0 by +1 (+10 cents)
  const edoBase = sg.computeGridFrequencies(220, '12edo', [], [], deps);
  const expectedFifth = Number((220 * Math.pow(2, 7 / 12)).toFixed(4));
  assert.ok(edoBase.includes(220));
  assert.ok(edoBase.includes(expectedFifth));

  const edoMutedFifth = sg.computeGridFrequencies(220, '12edo', [7], [], deps);
  assert.equal(edoMutedFifth.includes(expectedFifth), false, 'muted 12-EDO degree 7 must be absent');

  const edoOffsetRoot = sg.computeGridFrequencies(220, '12edo', [], [1], deps);
  const expectedRootPlus10c = Number((220 * Math.pow(2, 10 / 1200)).toFixed(4));
  assert.equal(edoOffsetRoot.includes(220), false);
  assert.ok(edoOffsetRoot.includes(expectedRootPlus10c), 'degree 0 offset +1 must shift by +10 cents');

  // 2. JI: exact 1/1 (220), 5/4 (275), 3/2 (330); mute 5/4; offset 3/2 by -2 (-20 cents)
  const jiBase = sg.computeGridFrequencies(220, 'ji', [], [], deps);
  assert.ok(jiBase.includes(220) && jiBase.includes(275) && jiBase.includes(330));

  const jiMutedThirdOffsetFifth = sg.computeGridFrequencies(220, 'ji', [1], [0, 0, -2], deps);
  const expectedFifthMinus20c = Number((330 * Math.pow(2, -20 / 1200)).toFixed(4));
  assert.equal(jiMutedThirdOffsetFifth.includes(275), false, 'muted JI 5/4 must be absent');
  assert.equal(jiMutedThirdOffsetFifth.includes(330), false);
  assert.ok(jiMutedThirdOffsetFifth.includes(expectedFifthMinus20c));

  // 3. Tritave Bohlen-Pierce (period 3): 220 Hz -> 660 Hz tritave; mute degree 0 removes both 220 and 660
  const bpBase = sg.computeGridFrequencies(220, 'bp', [], [], deps);
  assert.ok(bpBase.includes(220));
  assert.ok(bpBase.includes(660), 'BP tritave must include 3x base (660 Hz)');
  assert.equal(sg.mapScaleDegreeToHue('bp', 12, 13), null, 'BP top tritave degree hue is null');

  const bpMutedRoot = sg.computeGridFrequencies(220, 'bp', [0], [], deps);
  assert.equal(bpMutedRoot.includes(220), false);
  assert.equal(bpMutedRoot.includes(660), false);

  // 4. Boundary shift (GRID-SHIFT-KBD-01): shifting degree 0 by +50 (+500 cents) retunes key 0 without collapsing anchor window
  const kbdEdoUnshifted = sg.computeDescendingKeyboardNotes(220, '12edo', [], [], deps);
  const kbdEdoBoundaryShift = sg.computeDescendingKeyboardNotes(220, '12edo', [], [50], deps);
  assert.equal(kbdEdoBoundaryShift.length, kbdEdoUnshifted.length, 'boundary shift must never collapse key window');
  assert.equal(kbdEdoBoundaryShift[0], Number((220 * Math.pow(2, 500 / 1200)).toFixed(4)));

  // 5. Tritave extended keyboard continuation divides by period 3 (never repeats lowest visible note)
  const kbdBp = sg.computeDescendingKeyboardNotes(220, 'bp', [], [], deps);
  const lowestVisible = kbdBp[kbdBp.length - 1];
  const nextBelow = sg.resolveExtendedKeyboardFrequency(220, 'bp', kbdBp.length, 0, [], [], deps);
  assert.ok(nextBelow !== null && nextBelow < lowestVisible);
  assert.ok(Math.abs(nextBelow - kbdBp[0] / 3) < 1e-3, 'first extended BP note below viewport descends by tritave factor 3');
});
