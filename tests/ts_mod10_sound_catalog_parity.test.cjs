'use strict';
// TS-MOD-10 parity test: verifies src/ts/runtime/sharedSoundCatalog.ts matches the
// legacy minified line 3 of 04_performance_and_output_profiles.js bit-for-bit across
// all sound groups, entries, surface filters, lookup helpers, and option builders.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const same = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(b)), JSON.parse(JSON.stringify(a)), msg);

const deps = {
  bS: [
    { value: 'glass_ping', label: 'Glass Ping' },
    { value: 'soft_pluck', label: 'Soft Pluck' },
    { value: 'bell_tone', label: 'Bell Tone' },
    { value: 'clean_pluck', label: 'Clean Pluck' },
    { value: 'deep_sub', label: 'Deep Sub' },
    { value: 'vibrato_glass', label: 'Vibrato Glass' },
    { value: 'tape_halo', label: 'Tape Halo' },
    { value: 'membrane_thump', label: 'Membrane Thump' },
    { value: 'reed_sigh', label: 'Reed Sigh' },
    { value: 'spark_chime', label: 'Spark Chime' },
    { value: 'bowed_glass', label: 'Bowed Glass' },
    { value: 'kalimba_tine', label: 'Kalimba Tine' },
    { value: 'gong_wash', label: 'Gong Wash' },
    { value: 'chime_spray', label: 'Chime Spray' },
    { value: 'dust_pulse', label: 'Dust Pulse' },
  ],
  gS: [
    { value: 'glass_ping', label: 'Glass Ping' },
    { value: 'marimba', label: 'Marimba' },
    { value: 'soft_pluck', label: 'Soft Pluck' },
    { value: 'fm_bell', label: 'FM Bell' },
    { value: 'pizzicato', label: 'Pizzicato' },
    { value: 'steel_pan', label: 'Steel Pan' },
    { value: 'crystal_bowl', label: 'Crystal Bowl' },
    { value: 'woodblock', label: 'Woodblock' },
    { value: 'velvet_bloom', label: 'Velvet Bloom' },
    { value: 'shimmer_pad', label: 'Shimmer Pad' },
    { value: 'dust_chime', label: 'Dust Chime' },
    { value: 'rubber_click', label: 'Rubber Click' },
    { value: 'reed_pop', label: 'Reed Pop' },
    { value: 'granular_spark', label: 'Granular Spark' },
    { value: 'kalimba', label: 'Kalimba' },
    { value: 'gong', label: 'Gong' },
    { value: 'chime', label: 'Chime' },
    { value: 'tine', label: 'Tine' },
    { value: 'reed_tap', label: 'Reed Tap' },
    { value: 'blip', label: 'Blip' },
    { value: 'shimmer', label: 'Shimmer' },
    { value: 'dust', label: 'Dust' },
  ],
  dg: [
    { value: 'xenpolar_drone', label: 'Xenpolar Drone' },
    { value: 'warm_pad', label: 'Warm Pad' },
    { value: 'string_swell', label: 'String Swell' },
    { value: 'dark_sub', label: 'Dark Sub' },
    { value: 'metallic', label: 'Metallic' },
    { value: 'vocal_choir', label: 'Vocal Choir' },
    { value: 'ethereal_halo', label: 'Ethereal Halo' },
    { value: 'reed_drone', label: 'Reed Drone' },
    { value: 'pulse_matrix', label: 'Pulse Matrix' },
    { value: 'fjord_tape', label: 'Fjord Tape' },
    { value: 'resonant_fifths', label: 'Resonant Fifths' },
    { value: 'cello', label: 'Cello' },
    { value: 'saxophon', label: 'Saxophon' },
    { value: 'glass_pipe', label: 'Glass Pipe' },
    { value: 'membrane_bloom', label: 'Membrane Bloom' },
    { value: 'bronze_reed', label: 'Bronze Reed' },
    { value: 'dust_bow', label: 'Dust Bow' },
  ],
  hg: [
    { value: 'glass_needle', label: 'Glass Needle', collision: { preset: 'glass_ping' } },
    { value: 'hollow_wood', label: 'Hollow Wood', collision: { preset: 'woodblock' } },
    { value: 'resonance_pipe', label: 'Resonance Pipe', collision: { preset: 'reed_tap' } },
    { value: 'star_chime', label: 'Star Chime', collision: { preset: 'wave:chime_spray' } },
  ],
  Xp: s => `${s.id}-meta`,
};

const legacyCtx = vm.createContext({ Math, Object, Array, String, Set, ...deps });
vm.runInContext(
  fs.readFileSync(path.join(root, 'tests/fixtures/ts_mod10_legacy_shared_sound_catalog.js'), 'utf8') +
    ';globalThis.L={jee,Lj,u2,d2,m2,Bj,Qee,LF,$ee,Xee,Dj,K5,Nj,ete,Oj,_j,rte};',
  legacyCtx,
);
const L = legacyCtx.L;

const modCtx = vm.createContext({ Math, Object, Array, String, Set, ...deps });
vm.runInContext(
  execFileSync('node', [path.join(root, 'tools/ts_module.cjs'), path.join(root, 'src/ts/runtime/sharedSoundCatalog.ts')]).toString() +
    ';globalThis.SC=__XenTs_sharedSoundCatalog;',
  modCtx,
);
const SC = modCtx.SC;
const catalog = SC.createSharedSoundCatalog({
  wavePresets: deps.bS,
  particlePresets: deps.gS,
  dronePresets: deps.dg,
  residentOptions: deps.hg,
  formatSampleMeta: deps.Xp,
});

test('TS-MOD-10: catalog groups, metadata maps, entries & lookups match legacy bit-for-bit', () => {
  same(L.jee, SC.SOUND_CATALOG_GROUPS, 'groups');
  same(L.Lj, SC.SYNTHETIC_FORGE_SOUNDS, 'synthetic sounds');
  same(L.u2, SC.WAVE_STARTER_CATALOG_META, 'wave meta');
  same(L.d2, SC.PARTICLE_CATALOG_META, 'particle meta');
  same(L.m2, SC.DRONE_CATALOG_META, 'drone meta');
  same(L.Bj, catalog.allSounds, 'allSounds');
  same(L.Qee, catalog.byId, 'byId');

  for (const id of [null, undefined, '', 'missing', 'subPulse', 'wave:glass_ping', 'particle:marimba', 'drone:xenpolar_drone', 'resident:star_chime']) {
    same(L.LF(id), catalog.lookupSoundById(id), 'lookup ' + id);
  }
});

test('TS-MOD-10: surface filtering, origin labels, wave/particle option builders match legacy', () => {
  const surfaces = ['melodic_loop', 'wave_starter', 'particle', 'drone'];
  const mins = ['hidden', 'experimental', 'full'];
  for (const surface of surfaces) {
    same(L.Dj(surface), catalog.listFullSoundsForSurface(surface), 'full ' + surface);
    for (const min of mins) {
      same(L.Xee(surface, min), catalog.filterSoundsForSurface(surface, min), `filter ${surface}/${min}`);
    }
  }

  assert.equal(SC.appendOriginLabel('Alpha', 'Particles'), L.K5('Alpha', 'Particles'));
  assert.equal(SC.appendOriginLabel('Alpha · Particles', 'Particles'), L.K5('Alpha · Particles', 'Particles'));

  const samples = [
    { id: 's2', name: 'Zebra Hit' },
    { id: 's1', name: 'Amber Bell' },
  ];
  same(L.ete, catalog.buildWaveStarterOptions(), 'default wave options');
  same(L.Nj(samples), catalog.buildWaveStarterOptions(samples), 'wave options with samples');
  same(L.rte, catalog.buildParticleOptions(), 'default particle options');
  same(L._j(samples), catalog.buildParticleOptions(samples), 'particle options with samples');
});
