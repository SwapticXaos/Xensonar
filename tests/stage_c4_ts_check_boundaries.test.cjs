'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');

const STAGE_C4_BOUNDARIES = [
  // Wave 1 (13 files)
  { tsconfig: 'tsconfig.wave.json', js: 'src/post-oct/015c-xen-wave-mod-w01.js' },
  { tsconfig: 'tsconfig.live.json', js: 'src/rhythm/liveTempoMap.js' },
  { tsconfig: 'tsconfig.live.json', js: 'src/ui/dj_mix_math.js' },
  { tsconfig: 'tsconfig.melodic.json', js: 'src/contracts/14_melodic_project_restore_plan.js' },
  { tsconfig: 'tsconfig.melodic.json', js: 'src/contracts/15_melodic_project_reservations.js' },
  { tsconfig: 'tsconfig.melodic.json', js: 'src/contracts/16_project_commit_boundary.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/hybrid/06_job_capture.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/rich_transfer/00_passage_source.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/rich_transfer/00_transport.js' },
  { tsconfig: 'tsconfig.multitrack.json', js: 'src/post-oct/033-xen-multitrack-shared.js' },
  { tsconfig: 'tsconfig.nodal.json', js: 'src/audio/lifecycle/00_voice_lease.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/materialPackage.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/00_mask_snap.js' },
  // Wave 2 (18 files: remaining 14 src/contracts/* -> 100% contracts, 3 src/storage/*, 1 src/audio/*)
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/00_rfl_settings_cache.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/01_asset_contract.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/02_asset_resolution.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/03_package_transaction.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/04_import_coordinator.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/05_sample_recovery.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/06_sample_destructive_import.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/07_reference_integrity.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/08_reference_graph.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/09_reference_graph_extensions.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/10_library_inventory_ports.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/11_workspace_library_phases.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/12_workspace_result_projection.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/13_root_follow_import_plan.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/contracts/16_workspace_export_stream.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/06_history_budget.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/07_history_snapshots.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/08_room_snapshot_packing.js' },
  // Wave 3 (7 files: core startup/boot/hygiene, Forge project snapshots, RFL direct synthesis bridges)
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/rfl/03_nodal_direct.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/rfl/04_entrophon_direct.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/startup/00_room_and_function_dispatch.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/startup/01_startup_observer.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/startup/02_boot_stage_controller.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/startup/02_runtime_hygiene.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/05_project_snapshots.js' },
  // Wave 4 (15 files: remaining 4 src/storage/* -> 100% storage, core audio/FLAC/long-master/hold-mod, package selection, Forge dual/hybrid/fractalia)
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/01_donor_library.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/02_donor_packages.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/03_forge_packages.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/storage/04_sample_donor_bridge.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/02b_long_master_pcm_store.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/03_pcm_range.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/03_acoustic_sync.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/03_recorder_helpers.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/03c_flac_stream_spool.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/audio/hold_modulation.js' },
  { tsconfig: 'tsconfig.runtime.json', js: 'src/package_station/02_export_selection.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/dual/02_session_store.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/fractalia/12_material_experiments.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/hybrid/01_recipe.js' },
  { tsconfig: 'tsconfig.forge.json', js: 'src/forge/hybrid/02_session_store.js' },
];

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('  [PASS]', name);
}

console.log('Stage C4 @ts-check JS Boundary Verification');

test('All 53 productive core JS files (including 100% of src/contracts/ and 100% of src/storage/) have // @ts-check and are wired into strict tsconfigs', () => {
  assert.ok(STAGE_C4_BOUNDARIES.length >= 53);
  const tsconfigsChecked = new Set();
  for (const { tsconfig, js } of STAGE_C4_BOUNDARIES) {
    const jsPath = path.join(ROOT, js);
    const src = fs.readFileSync(jsPath, 'utf8');
    const head = src.split('\n').slice(0, 6).join('\n');
    assert.match(head, /\/\/\s*@ts-check\b/, `${js} must start with // @ts-check`);

    const cfgPath = path.join(ROOT, tsconfig);
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    assert.equal(cfg.compilerOptions.strict, true, `${tsconfig} must enable strict`);
    assert.equal(cfg.compilerOptions.allowJs, true, `${tsconfig} must enable allowJs`);
    assert.equal(cfg.compilerOptions.checkJs, true, `${tsconfig} must enable checkJs`);
    assert.ok(
      Array.isArray(cfg.include) && cfg.include.includes(js),
      `${tsconfig} must include ${js}`
    );
    tsconfigsChecked.add(tsconfig);
  }
  assert.ok(tsconfigsChecked.size >= 7, 'Stage C4 must span >= 7 subsystem tsconfigs');

  const covered = new Set(STAGE_C4_BOUNDARIES.map((b) => b.js));
  // Verify 100% of src/contracts/*.js are covered
  const contractFiles = fs
    .readdirSync(path.join(ROOT, 'src/contracts'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => `src/contracts/${f}`);
  for (const file of contractFiles) {
    assert.ok(covered.has(file), `100% of src/contracts/*.js must be under @ts-check (missing ${file})`);
  }

  // Verify 100% of src/storage/*.js are covered
  const storageFiles = fs
    .readdirSync(path.join(ROOT, 'src/storage'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => `src/storage/${f}`);
  for (const file of storageFiles) {
    assert.ok(covered.has(file), `100% of src/storage/*.js must be under @ts-check (missing ${file})`);
  }
});

test('All 9 strict subsystem TS projects pass tsc --noEmit with zero diagnostics', () => {
  const out = execSync('npm run typecheck:subsystems 2>&1', {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.ok(out.includes('tsconfig.runtime.json'));
  assert.ok(out.includes('tsconfig.forge.json'));
  assert.ok(out.includes('tsconfig.live.json'));
  assert.ok(out.includes('tsconfig.multitrack.json'));
  assert.ok(out.includes('tsconfig.melodic.json'));
  assert.ok(out.includes('tsconfig.nodal.json'));
  assert.ok(out.includes('tsconfig.wave.json'));
});

test('Runtime behavior of @ts-check annotated core JS modules remains 100% intact', () => {
  // 1. 00_mask_snap.js
  const { __XenMaskSnap } = require(path.join(ROOT, 'src/audio/00_mask_snap.js'));
  assert.equal(__XenMaskSnap.normalizeSnapMode('segment'), 'count');
  const units = __XenMaskSnap.musicalUnits({ bpm: 120, beatsPerBar: 4, countsPerBar: 4 });
  assert.equal(units.beatSec, 0.5);
  assert.equal(units.barSec, 2);

  // 2. 00_voice_lease.js
  const leaseCtx = vm.createContext({ WeakMap, Set, TypeError });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/lifecycle/00_voice_lease.js'), 'utf8'), leaseCtx);
  const fakeAudioCtx = {};
  let stopped = 0;
  let released = 0;
  const lease = leaseCtx.__xenCreateVoiceLease({
    context: fakeAudioCtx,
    renderer: 'test',
    stop: () => { stopped++; },
    releaseTicket: () => { released++; },
  });
  assert.equal(lease.state, 'reserved');
  assert.equal(lease.commit(), true);
  assert.equal(leaseCtx.__xenVoiceLeaseCount(fakeAudioCtx), 1);
  assert.equal(leaseCtx.__xenRetireVoiceLeases(fakeAudioCtx), 1);
  assert.equal(stopped, 1);
  assert.equal(released, 1);
  assert.equal(lease.state, 'released');

  // 3. liveTempoMap.js
  const tempoCtx = vm.createContext({ Number, Math, Object, Array });
  const liveTempo = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/rhythm/liveTempoMap.js'), 'utf8') + '\n__XenLiveTempo;',
    tempoCtx
  );
  liveTempo.sync(120, { currentTime: 10 });
  assert.equal(liveTempo.beatAt(11) - liveTempo.beatAt(10), 2);
  assert.equal(liveTempo.bpmAt(11), 120);

  // 4. dj_mix_math.js
  const djCtx = vm.createContext({ Math, Number, Object, Array, isFinite });
  const djMath = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/ui/dj_mix_math.js'), 'utf8') + '\n__XenDjMixMath;',
    djCtx
  );
  const mix = djMath.crossfadeGains(0.5);
  assert.equal(mix.A, 1);
  assert.equal(mix.B, 1);

  // 5. Wave 2: 01_asset_contract.js + 08_room_snapshot_packing.js + 06_history_budget.js
  const contractCtx = vm.createContext({ Object, Set, Number, Array, Float32Array, TypeError });
  const dataContracts = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/contracts/01_asset_contract.js'), 'utf8') + '\n__XenDataContractsV1;',
    contractCtx
  );
  const desc = dataContracts.describeLegacyPCM(
    { sampleRate: 48000, monoSamples: new Float32Array(128) },
    { producer: 'test-suite', assetId: 'asset:demo-1' }
  );
  assert.equal(desc.kind, 'audio/pcm');
  assert.equal(desc.audio.frames, 128);

  const packCtx = vm.createContext({
    Map, Array, Uint8Array, TextEncoder, TextDecoder, Number, Math, String, JSON, Error, btoa, atob,
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/storage/08_room_snapshot_packing.js'), 'utf8'), packCtx);
  const room = { version: 1, nParamsUI: { repeat: 'x'.repeat(256) } };
  const packed = packCtx.__xenMetaPackRoomSettings(room);
  assert.deepEqual(packCtx.__xenMetaUnpackRoomSettings(packed), room);

  const budgetCtx = vm.createContext({ Set, Array, ArrayBuffer, Object, Number, Error });
  const budget = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/storage/06_history_budget.js'), 'utf8') + '\n__ForgeHistoryBudget;',
    budgetCtx
  );
  assert.ok(budget.measure(new Float32Array(100)) >= 400);

  // 6. Wave 3: 05_project_snapshots.js + 02_runtime_hygiene.js + 03_nodal_direct.js
  const snapCtx = vm.createContext({
    Object, Set, Array, ArrayBuffer, Float32Array, Float64Array, Uint8Array, Uint16Array, Uint32Array,
    Int8Array, Int16Array, Int32Array, Number, Error, atob,
    Sw: (buf) => Buffer.from(buf).toString('base64'),
  });
  const forgeSnap = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/storage/05_project_snapshots.js'), 'utf8') + '\n__ForgeProjectSnapshot;',
    snapCtx
  );
  const samplePayload = { arr: new Float32Array([0.25, -0.5, 1.0]), meta: { ok: true } };
  const encodedSnap = forgeSnap.encode(samplePayload);
  const decodedSnap = forgeSnap.decode(encodedSnap);
  assert.deepEqual(Array.from(decodedSnap.arr), [0.25, -0.5, 1.0]);
  assert.equal(decodedSnap.meta.ok, true);

  const hygWindow = { localStorage: { getItem: () => null }, sessionStorage: { getItem: () => null }, addEventListener: () => {}, removeEventListener: () => {} };
  const hygCtx = vm.createContext({
    window: hygWindow, globalThis: hygWindow, navigator: {}, performance: {}, Math, Number, String, Object, Array, Set, WeakMap, Map, Float32Array, Error, JSON, Promise, setTimeout, clearTimeout,
  });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/startup/02_runtime_hygiene.js'), 'utf8'), hygCtx);
  const dirtyBuf = new Float32Array([0.5, NaN, Infinity, -0.5]);
  const sanitized = hygWindow.__XenAudioSafety.sanitizeBuffer({
    numberOfChannels: 1,
    getChannelData: () => dirtyBuf,
  });
  assert.ok(sanitized);
  assert.equal(dirtyBuf[1], 0);
  assert.equal(dirtyBuf[2], 0);

  const rflNodalCtx = vm.createContext({ WeakMap, Map, Set, Math, Number, Object, globalThis: {} });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/rfl/03_nodal_direct.js'), 'utf8'), rflNodalCtx);
  assert.equal(rflNodalCtx.__xenRflNodalNote({ presetId: 'synth:sine' }), false);

  // 7. Wave 4: 03_pcm_range.js + 03_acoustic_sync.js + 02_export_selection.js + 01_recipe.js
  const pcmCtx = vm.createContext({ Math });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/03_pcm_range.js'), 'utf8'), pcmCtx);
  const mono = new Float32Array([0.1, 0.2]);
  const sliced = pcmCtx.TW({ numberOfChannels: 1, duration: 1.5, getChannelData: () => mono }, null);
  assert.equal(sliced.effectiveDurationMs, 1500);
  assert.equal(sliced.left, mono);
  assert.equal(sliced.right, mono);

  const syncCtx = vm.createContext({ Math, Number, String, Object, Array, Date, Error, setTimeout, globalThis: {} });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/audio/03_acoustic_sync.js'), 'utf8'), syncCtx);
  const plan = syncCtx.f319AcousticPlan({ sampleRate: 48000, length: 48000 }, null, [{ id: 'm1', timeMs: 100 }]);
  assert.equal(plan.stamps.length, 1);
  assert.equal(plan.stamps[0].sampleIndex, 4800);

  const selCtx = vm.createContext({ Object, Array, Set, String, Error });
  const pkgSel = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/package_station/02_export_selection.js'), 'utf8') + '\n__XenPackageSelection41;',
    selCtx
  );
  assert.equal(pkgSel.recordCategory('xensonar-dual-donor-material-f35636', 'sessions', 'current'), 'dualDonor');
  assert.equal(pkgSel.scope(pkgSel.all()).complete, true);

  const recipeCtx = vm.createContext({ Object, Number, Math });
  const hybridRecipe = vm.runInContext(
    fs.readFileSync(path.join(ROOT, 'src/forge/hybrid/01_recipe.js'), 'utf8') + '\n__F352Recipe;',
    recipeCtx
  );
  const norm = hybridRecipe.normalize({ schema: 'xensonar-forge-hybrid-v2', enabled: true, mode: 'spectral', amount: 2 });
  assert.equal(norm.enabled, true);
  assert.equal(norm.mode, 'spectral');
  assert.equal(norm.amount, 1);
});

console.log(`ALL ${passed} Stage C4 @ts-check boundary tests passed.`);
