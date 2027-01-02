'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { buildHtml } = require(path.join(ROOT, 'tools', 'build.cjs'));
const { compileTsFile } = require(path.join(ROOT, 'tools', 'ts_module.cjs'));
const { classifyTests, checkGuardrails } = require(path.join(ROOT, 'tools', 'arch_guardrails.cjs'));

function loadTsModule(relPath, sandboxExtras = {}) {
  const code = compileTsFile(path.join(ROOT, relPath));
  const ctx = vm.createContext({
    console,
    Math,
    Number,
    String,
    Object,
    Array,
    Map,
    Set,
    WeakMap,
    Promise,
    Date,
    Error,
    TypeError,
    RangeError,
    DataView,
    ArrayBuffer,
    Uint8Array,
    Int32Array,
    Float32Array,
    Float64Array,
    TextEncoder,
    TextDecoder,
    JSON,
    setTimeout,
    clearTimeout,
    ...sandboxExtras
  });
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.runInContext(code, ctx, { filename: relPath });
  return ctx;
}

async function run() {
  let passed = 0;
  async function test(name, fn) {
    await fn();
    passed++;
    console.log('  ok -', name);
  }

  console.log('A01–A06 Architecture Pilots Verification');

  /* ==================== A01 ==================== */
  await test('A01.1: batchTs build is byte-for-byte identical to per-file TS build', () => {
    const batched = buildHtml({ check: true, batchTs: true });
    const serial = buildHtml({ check: true, batchTs: false });
    assert.equal(batched.ok, true, 'index.html should match current batchTs build');
    assert.equal(serial.ok, true, 'index.html should match current serial TS build');
    assert.equal(batched.sha, serial.sha, 'batchTs=true and batchTs=false must emit identical index.html bytes');
    assert.equal(batched.bytes, serial.bytes);
  });

  await test('A01.2: test inventory classifier and 5 architectural guardrails pass', () => {
    const inv = classifyTests();
    assert.ok(inv.total >= 150, 'expected full test inventory');
    assert.ok(inv.curatedCount >= 50, 'expected curated green Node tests');
    assert.equal(inv.duplicateGreenEntries.length, 0, 'GREEN_NODE_TESTS must not contain duplicates');
    const guard = checkGuardrails();
    assert.equal(guard.ok, true, 'All 5 architectural guardrails must pass: ' + JSON.stringify(guard.results.filter(r => !r.ok)));
    assert.equal(guard.results.length, 5);
  });

  /* ==================== A02 ==================== */
  await test('A02.1: coreContracts PitchSpec preserves JI, A4=432, Bohlen-Pierce & quantizes only at MPE output', () => {
    const ctx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const c = ctx.__XenTs_coreContracts;
    assert.ok(c, 'coreContracts exported');

    // A4 = 432 Hz
    const p432 = c.createPitchSpec({ refHz: 432, ratio: 1 });
    assert.ok(Math.abs(c.pitchToHz(p432) - 432) < 1e-9);

    // Just Intonation 7/4 harmonic seventh above 220 Hz -> 385 Hz
    const ji74 = c.createPitchSpec({ rootHz: 220, ratio: [7, 4], scaleId: 'ji-7/4' });
    assert.ok(Math.abs(c.pitchToHz(ji74) - 385) < 1e-9);
    const mpe74 = c.pitchToMpe(ji74, 48);
    assert.ok(Math.abs(mpe74.centsError) < 0.6, 'MPE 14-bit bend error should stay under 0.6 cents');

    // Bohlen-Pierce tritave (periodRatio = 3, 13 steps per tritave, step 13 = 3x rootHz)
    const bp = c.createPitchSpec({ rootHz: 261.625565, periodRatio: 3, stepsPerPeriod: 13, step: 13, scaleId: 'bohlen-pierce' });
    assert.ok(Math.abs(c.pitchToHz(bp) - 261.625565 * 3) < 1e-6);

    // Non-standard 19-EDO step
    const edo19 = c.createPitchSpec({ rootHz: 440, periodRatio: 2, stepsPerPeriod: 19, step: 11 });
    const expected19 = 440 * Math.pow(2, 11 / 19);
    assert.ok(Math.abs(c.pitchToHz(edo19) - expected19) < 1e-9);
  });

  await test('A02.2: __XenSynthRegistry hzToMpe PitchSpec + reversible Classic Direct Pilot', () => {
    const contractsCtx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const regSrc = fs.readFileSync(path.join(ROOT, 'src/mix/01b_synth_registry.js'), 'utf8');
    const sandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, Date, Error, TypeError,
      addEventListener: () => {},
      removeEventListener: () => {},
      __XenContracts: contractsCtx.__XenTs_coreContracts
    });
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInContext(require('./helpers/direct_synth_adapter.cjs').SONG_SOUNDS + regSrc + '\nglobalThis.__REG = __XenSynthRegistry;', sandbox, { filename: '01b_synth_registry.js' });
    const reg = sandbox.__REG;

    // Default state: classic is NOT a direct provider
    assert.equal(reg.isDirectProvider('classic_pad', 'keyboard'), false);
    assert.equal(reg.getClassicDirectPilotStats().enabled, false);

    // PitchSpec accepted directly by hzToMpe
    const jiSpec = contractsCtx.__XenTs_coreContracts.createPitchSpec({ rootHz: 220, ratio: [3, 2] });
    const mpeA = reg.hzToMpe(jiSpec, 48);
    const mpeB = reg.hzToMpe(330, 48);
    assert.equal(mpeA.note, mpeB.note);
    assert.equal(mpeA.bend14, mpeB.bend14);

    // Shadow mode: observes without taking over or double-playing
    let dispatched = [];
    let stopped = [];
    reg.setClassicDirectPilot({
      enabled: true,
      shadow: true,
      lane: 'keyboard',
      dispatch: (req) => { dispatched.push(req); return () => stopped.push(req.keyId); },
      resetStats: true
    });
    assert.equal(reg.isDirectProvider('classic_pad', 'keyboard'), false, 'shadow mode must not hijack direct dispatch');
    assert.equal(reg.trigger({ id: 'classic_pad', lane: 'keyboard', keyId: 'k1', pitchSpec: jiSpec }), false);
    assert.equal(dispatched.length, 0, 'shadow mode must not double-play');
    assert.equal(reg.getClassicDirectPilotStats().stats.shadowChecks, 1);

    // Direct mode on single lane ('keyboard'): wave stays legacy, keyboard uses direct dispatch
    reg.setClassicDirectPilot({ enabled: true, shadow: false, lane: 'keyboard', resetStats: true });
    assert.equal(reg.isDirectProvider('classic_pad', 'keyboard'), true);
    assert.equal(reg.isDirectProvider('classic_pad', 'wave'), false);

    assert.equal(reg.trigger({ id: 'classic_pad', lane: 'keyboard', keyId: 'k1', pitchSpec: jiSpec }), true);
    assert.equal(dispatched.length, 1);
    assert.ok(Math.abs(dispatched[0].hz - 330) < 1e-9);
    assert.equal(reg.getClassicDirectPilotStats().activeVoices, 1);

    // Retriggering same keyId stops previous voice (single voice per trigger key)
    assert.equal(reg.trigger({ id: 'classic_pad', lane: 'keyboard', keyId: 'k1', hz: 440 }), true);
    assert.deepEqual(stopped, ['k1']);
    assert.equal(reg.getClassicDirectPilotStats().stats.doubleTriggerPrevented, 1);

    // Idempotent stop & panic
    reg.stop('keyboard', 'k1');
    reg.stop('keyboard', 'k1');
    assert.equal(reg.getClassicDirectPilotStats().activeVoices, 0);
    assert.equal(reg.getClassicDirectPilotStats().stats.stops, 1);

    assert.equal(reg.trigger({ id: 'classic_pad', lane: 'keyboard', keyId: 'k2', hz: 523.25 }), true);
    reg.panic();
    reg.panic();
    assert.equal(reg.getClassicDirectPilotStats().activeVoices, 0);

    // Reversibility: disabling restores legacy path cleanly
    reg.setClassicDirectPilot({ enabled: false, shadow: false, dispatch: null });
    assert.equal(reg.isDirectProvider('classic_pad', 'keyboard'), false);
    assert.equal(reg.trigger({ id: 'classic_pad', lane: 'keyboard', keyId: 'k3', hz: 440 }), false);
  });

  await test('A02.3: NativeRPC inventory covers all 11 /__xen_* routes and XSPC v1 roundtrip validates', () => {
    const ctx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const c = ctx.__XenTs_coreContracts;
    assert.equal(c.NATIVE_RPC_INVENTORY.length, 11);
    const paths = new Set(c.NATIVE_RPC_INVENTORY.map(r => r.path));
    for (const p of [
      '/__xen_save', '/__xen_buffer', '/__xen_blob',
      '/__xen_dsp_stretch', '/__xen_dsp_morph', '/__xen_dsp_extract',
      '/__xen_dsp_timbre', '/__xen_dsp_spectrogram',
      '/__xen_encode_flac', '/__xen_decode', '/__xen_vst_render'
    ]) {
      assert.ok(paths.has(p), 'missing NativeRPC route ' + p);
    }

    const pcmL = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) pcmL[i] = Math.sin((2 * Math.PI * 440 * i) / 48000);
    const buf = c.encodeXspcV1({
      flags: 1, channels: 1, fftSize: 1024, sampleRate: 48000,
      pcmOffset: 0, pcmLen: 1024, start: 0, span: 1024, width: 1, height: 64, laneH: 64,
      vlo: 0, vhi: 1
    }, [pcmL]);
    const parsed = c.validateXspcV1Buffer(buf);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.header.fftSize, 1024);
    assert.equal(parsed.header.sampleRate, 48000);
    assert.equal(c.validateXspcV1Buffer(new ArrayBuffer(16)).ok, false);
  });

  /* ==================== A03 ==================== */
  await test('A03.1: __XenVisualClock invalidates anchor on context switch, sample-rate change, and suspend', () => {
    const contractsCtx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const hygieneSrc = fs.readFileSync(path.join(ROOT, 'src/startup/02_runtime_hygiene.js'), 'utf8');
    let nowPerf = 1000;
    const sandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, WeakMap, Date, Error, TypeError,
      performance: { now: () => nowPerf },
      __XenTs_coreContracts: contractsCtx.__XenTs_coreContracts
    });
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInContext(hygieneSrc, sandbox, { filename: '02_runtime_hygiene.js' });

    const clock = sandbox.__XenVisualClock;
    assert.ok(clock && typeof clock.invalidateAnchor === 'function');
    assert.ok(sandbox.__XenContracts, '__XenContracts exposed by runtime hygiene');

    const ctx44 = { currentTime: 2.0, sampleRate: 44100, state: 'running', baseLatency: 0.01, outputLatency: 0.02 };
    const st = clock.create(ctx44, 0);
    const epoch1 = st.epoch;
    nowPerf = 1100; // +0.1s wall time
    const t1 = clock.step(st, ctx44, 0, nowPerf);
    assert.ok(t1 >= 0 && Number.isFinite(t1), 'interpolates smoothly during running state');

    // Context switch to 48kHz audio context must bump epoch and re-anchor without jump
    const ctx48 = { currentTime: 0.5, sampleRate: 48000, state: 'running', baseLatency: 0.005, outputLatency: 0.01 };
    const t2 = clock.step(st, ctx48, 0, nowPerf);
    assert.ok(st.epoch > epoch1, 'epoch increments on context switch');
    assert.equal(st.sampleRate, 48000);
    assert.ok(Math.abs(t2 - 0.5) < 0.05, 're-anchored cleanly to new context');

    // Sample-rate change on same context must also invalidate
    const epoch2 = st.epoch;
    ctx48.sampleRate = 96000;
    clock.step(st, ctx48, 0, nowPerf);
    assert.ok(st.epoch > epoch2, 'epoch increments on sampleRate change');

    // Suspended context holds position without wall-clock drift
    ctx48.state = 'suspended';
    nowPerf = 5000;
    const tFrozen = clock.step(st, ctx48, 0, nowPerf);
    assert.ok(Math.abs(tFrozen - t2) < 0.05, 'suspended context must not drift on wall clock');
    assert.equal(st.audioAnchored, false, 'suspended context drops audio anchor');

    // Explicit invalidateAnchor
    const epoch3 = st.epoch;
    clock.invalidateAnchor(st, ctx48, 0.25);
    assert.equal(st.epoch, epoch3 + 1);
    assert.ok(Math.abs(st.smoothClock - 0.25) < 0.05);
  });

  await test('A03.2: FocusArbitrator priority order & pointer release on pointercancel/blur/dispose', () => {
    const ctx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const arb = ctx.__XenTs_coreContracts.createFocusArbitrator();

    // Base tier: visible-room
    assert.equal(arb.resolveTarget({ action: 'space', visibleRoomId: 'room:live' }).tier, 'visible-room');
    // Active editor beats visible-room
    const tEd = arb.resolveTarget({ action: 'undo', activeEditorId: 'wave:editor', visibleRoomId: 'room:live' });
    assert.equal(tEd.tier, 'active-editor');
    assert.equal(tEd.ownerId, 'wave:editor');

    // Pointer gesture preempts active editor; another pointer cannot steal it
    assert.equal(arb.acquirePointer('drag:fader', 1), true);
    assert.equal(arb.acquirePointer('drag:other', 2), false);
    assert.equal(arb.resolveTarget({ action: 'space', activeEditorId: 'wave:editor', visibleRoomId: 'room:live' }).tier, 'pointer-gesture');

    // Text input / dialog preempts everything including active pointer gesture
    assert.equal(arb.resolveTarget({ action: 'space', inTextInputOrDialog: true, activeEditorId: 'wave:editor' }).tier, 'text-or-dialog');

    // Releasing pointer restores active-editor priority
    assert.equal(arb.releasePointer('drag:fader', 'pointercancel'), true);
    assert.equal(arb.currentPointerOwner(), null);
    assert.equal(arb.resolveTarget({ action: 'space', activeEditorId: 'wave:editor', visibleRoomId: 'room:live' }).tier, 'active-editor');
  });

  await test('A03.3: RoomBus handoff delivers once, respects AbortSignal, and avoids duplicate open', async () => {
    const ctx = loadTsModule('src/ts/runtime/roomBus.ts');
    const bus = ctx.__XenTs_roomBus.createRoomBus();

    // Handoff queued before lazy room mounts -> accepted exactly once on mount
    let openCount = 0;
    const req = { id: 'handoff-1', claimed: false };
    const p1 = bus.deliver('wave:open', req, { ttlMs: 5000 });
    assert.equal(bus.pending('wave:open'), 1);

    const off = bus.consume('wave:open', (detail) => {
      if (detail.claimed) return false;
      detail.claimed = true;
      openCount++;
      return true;
    });
    const accepted = await p1;
    assert.equal(accepted, true);
    assert.equal(openCount, 1);
    assert.equal(bus.pending('wave:open'), 0);

    // Re-delivering an already-claimed request does not duplicate open
    const dup = await bus.deliver('wave:open', req, { ttlMs: 10 });
    assert.equal(dup, false);
    assert.equal(openCount, 1);
    off();

    // AbortSignal cancels a queued handoff cleanly
    const ac = new AbortController();
    const p2 = bus.deliver('forge:import', { id: 'handoff-2' }, { ttlMs: 5000, signal: ac.signal });
    assert.equal(bus.pending('forge:import'), 1);
    ac.abort();
    assert.equal(await p2, false);
    assert.equal(bus.pending('forge:import'), 0);
  });

  /* ==================== A04 ==================== */
  await test('A04.1: Material descriptor distinguishes right-channel mutation, Undo reuse, and branch revision', () => {
    const ctx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const c = ctx.__XenTs_coreContracts;

    const L1 = new Float32Array(480);
    const R1 = new Float32Array(480);
    const R2 = new Float32Array(480);
    const m1 = c.createMaterialDescriptor({ id: 'wave-1', revision: 1, sampleRate: 48000, frames: 480, channels: [L1, R1] });
    const mRightMutated = c.createMaterialDescriptor({ id: 'wave-1', revision: 2, sampleRate: 48000, frames: 480, channels: [L1, R2] });
    const mRightSwapSameRev = c.createMaterialDescriptor({ id: 'wave-1', revision: 1, sampleRate: 48000, frames: 480, channels: [L1, R2] });
    const mUndo = c.createMaterialDescriptor({ id: 'wave-1', revision: 1, sampleRate: 48000, frames: 480, channels: [L1, R1] });
    const mBranch = c.createMaterialDescriptor({ id: 'wave-1', revision: 3, sampleRate: 48000, frames: 480, channels: [L1, R2] });

    assert.equal(c.isSameMaterialRevision(m1, mRightMutated), false, 'right-channel mutation invalidates cache');
    assert.equal(c.isSameMaterialRevision(m1, mRightSwapSameRev), false, 'swapping right channel backing buffer must invalidate even if revision were stale');
    assert.equal(c.isSameMaterialRevision(m1, mUndo), true, 'undo to exact prior revision reuses cache');
    assert.equal(c.isSameMaterialRevision(m1, mBranch), false, 'branched edit gets distinct revision');
    assert.notEqual(c.deriveMaterialCacheKey(m1, 0, 480, 'peak-v1'), c.deriveMaterialCacheKey(mRightMutated, 0, 480, 'peak-v1'));
    assert.equal(c.deriveMaterialCacheKey(m1, 0, 480, 'peak-v1'), c.deriveMaterialCacheKey(mUndo, 0, 480, 'peak-v1'));

    // Offline operator recipe marks deterministic kernel vs stateful plugin frozen-audio
    const det = c.createOfflineRecipe({
      operator: 'stretch-hybrid-v1', kernelVersion: '1', inputMaterialId: 'wave-1', inputRevision: 1,
      params: { ratio: 1.25 }
    });
    const vst = c.createOfflineRecipe({
      operator: 'vst3:reverb', kernelVersion: '1', inputMaterialId: 'wave-1', inputRevision: 1,
      params: { mix: 0.4 }, statefulPlugin: true, frozenOutputHash: 'sha256:abc'
    });
    assert.equal(det.kind, 'deterministic-recipe');
    assert.equal(vst.kind, 'frozen-audio');
    assert.equal(vst.frozenOutputHash, 'sha256:abc');
  });

  await test('A04.2: versionedStore verifies read-back, rolls back on QuotaExceeded, migrates legacy, and preserves unknown keys', () => {
    const storeCtx = loadTsModule('src/ts/runtime/versionedStore.ts');
    const rawMap = new Map();
    rawMap.set('unrelated.user.key', '{"keep":true}');
    rawMap.set('xensonar.bass.user-voices.legacy', JSON.stringify([{ id: 'legacy-1', name: 'Legacy Sub' }]));
    let failQuota = false;
    const mockStorage = {
      getItem: (k) => rawMap.has(k) ? rawMap.get(k) : null,
      setItem: (k, v) => {
        if (failQuota) {
          const e = new Error('QuotaExceededError');
          e.name = 'QuotaExceededError';
          throw e;
        }
        rawMap.set(k, String(v));
      },
      removeItem: (k) => rawMap.delete(k)
    };

    const vs = storeCtx.__XenTs_versionedStore.createVersionedStore({
      owner: 'bass-user-voices',
      key: 'xensonar.bass.user-voices.v1',
      version: 1,
      legacyKeys: ['xensonar.bass.user-voices.legacy'],
      storage: mockStorage,
      fallback: () => [],
      validate: (raw) => {
        if (Array.isArray(raw)) return raw;
        if (raw && typeof raw === 'object' && Array.isArray(raw.voices)) return raw.voices;
        return null;
      },
      serialize: (voices) => ({ version: 1, voices })
    });

    // Legacy key migrates cleanly with read-back verification
    const mig = vs.migrateLegacy();
    assert.equal(mig.migrated, true);
    assert.equal(mig.fromKey, 'xensonar.bass.user-voices.legacy');
    assert.equal(vs.read()[0].id, 'legacy-1');

    // Save writes versioned envelope and verifies read-back
    const saved1 = vs.write([{ id: 'v1', name: 'Deep Sine' }]);
    assert.equal(saved1.ok, true);
    assert.equal(saved1.rolledBack, false);
    assert.equal(JSON.parse(rawMap.get('xensonar.bass.user-voices.v1')).version, 1);

    // QuotaExceededError leaves prior valid record intact and does not corrupt unknown keys
    failQuota = true;
    const failed = vs.write([{ id: 'v2', name: 'Huge Patch' }]);
    assert.equal(failed.ok, false);
    assert.match(String(failed.error), /QuotaExceeded/);
    failQuota = false;
    assert.equal(vs.read()[0].id, 'v1', 'previous good value preserved after QuotaExceeded');
    assert.equal(rawMap.get('unrelated.user.key'), '{"keep":true}', 'unrelated keys untouched');
  });

  /* ==================== A05 ==================== */
  await test('A05: __XenLazyLoader registerFactory loads without eval, injects deps, detects cycles, and reports mode', () => {
    const dispatchSrc = fs.readFileSync(path.join(ROOT, 'src/startup/00_room_and_function_dispatch.js'), 'utf8');
    const sandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, Date, Error, TypeError,
      performance: { now: () => 42 },
      document: { getElementById: () => null }
    });
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInContext(dispatchSrc, sandbox, { filename: '00_room_and_function_dispatch.js' });

    const loader = sandbox.__XenLazyLoader;
    assert.ok(loader && typeof loader.registerFactory === 'function');

    let depCalls = 0;
    let mainCalls = 0;
    let hookSeen = null;

    loader.registerFactory('chunk', 'pilot_dep', () => {
      depCalls++;
      return { factor: 7 };
    });
    loader.registerFactory('chunk', 'pilot_main', (deps) => {
      mainCalls++;
      return { value: deps.pilot_dep.factor * 6 };
    }, ['pilot_dep']);
    loader.onLoad('chunk', 'pilot_main', (val) => { hookSeen = val; });

    const res1 = loader.loadChunk('pilot_main');
    const res2 = loader.loadChunk('pilot_main');
    assert.equal(res1.value, 42);
    assert.equal(res2, res1, 'factory result must be cached');
    assert.equal(depCalls, 1);
    assert.equal(mainCalls, 1);
    assert.equal(hookSeen, res1);

    // Function-island factory returns callable without eval
    loader.registerFactory('function', 'pilot_fn', (deps) => (x) => x + deps.pilot_dep.factor, ['pilot_dep']);
    const fnRes = loader.loadFunction('pilot_fn');
    assert.equal(fnRes(5), 12);

    const rep = loader.report();
    assert.equal(rep.chunks.pilot_main.mode, 'factory');
    assert.equal(rep.functions.pilot_fn.mode, 'factory');
    assert.equal(loader.isLoaded('chunk', 'pilot_main'), true);
    assert.equal(loader.isLoaded('fn', 'pilot_fn'), true);

    // Cycle detection
    loader.registerFactory('chunk', 'pilot_cycA', () => ({}), ['pilot_cycB']);
    loader.registerFactory('chunk', 'pilot_cycB', () => ({}), ['pilot_cycA']);
    assert.throws(() => loader.loadChunk('pilot_cycA'), /Cyclic deferred XenSonar dependency/);
  });

  /* ==================== A06 ==================== */
  await test('A06: Standalone XSPC v1 Spectrogram WASM-Worker Pilot matches JS pixel-for-pixel, handles fallback & abort', () => {
    const contractsCtx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const dspSrc = fs.readFileSync(path.join(ROOT, 'src/audio/00_dsp_primitives.js'), 'utf8');
    const pilotSrc = fs.readFileSync(path.join(ROOT, 'src/post-oct/015d-xen-wave-spectral-wasm-pilot.js'), 'utf8');

    const sandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, Date, Error, TypeError,
      DataView, ArrayBuffer, Uint8Array, Uint32Array, Int32Array, Float32Array, Float64Array,
      WebAssembly, atob, performance, JSON
    });
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInContext(dspSrc, sandbox, { filename: '00_dsp_primitives.js' });
    vm.runInContext(pilotSrc, sandbox, { filename: '015d-xen-wave-spectral-wasm-pilot.js' });

    const pilot = sandbox.__XenSpectralWasmPilot;
    const contracts = contractsCtx.__XenTs_coreContracts;
    assert.ok(pilot && typeof pilot.renderXspcV1 === 'function');

    // Stereo + Zoom/Pan (vlo=0.15, vhi=0.85) + Slice mode
    const sr = 48000;
    const pcmLen = 8192;
    const L = new Float32Array(pcmLen);
    const R = new Float32Array(pcmLen);
    for (let i = 0; i < pcmLen; i++) {
      L[i] = 0.6 * Math.sin((2 * Math.PI * 440 * i) / sr) + 0.25 * Math.sin((2 * Math.PI * 1760 * i) / sr);
      R[i] = 0.5 * Math.sin((2 * Math.PI * 660 * i) / sr) + 0.3 * Math.cos((2 * Math.PI * 2640 * i) / sr);
    }
    const xspcStereo = contracts.encodeXspcV1({
      flags: 0, channels: 2, fftSize: 1024, sampleRate: sr,
      pcmOffset: 0, pcmLen, start: 512, span: 6000, width: 24, height: 128, laneH: 64,
      vlo: 0.15, vhi: 0.85
    }, [L, R]);

    const resWasm = pilot.renderXspcV1(xspcStereo, { engine: 'wasm' });
    const resJs = pilot.renderXspcV1(xspcStereo, { engine: 'js' });
    assert.equal(resWasm.ok, true);
    assert.equal(resJs.ok, true);
    assert.equal(resWasm.engine, 'wasm', 'embedded wasm32 FFT must activate in Node/Browser');
    assert.equal(resJs.engine, 'js');
    assert.equal(resWasm.levels.length, 24 * 128);

    let maxDiff = 0;
    for (let i = 0; i < resWasm.levels.length; i++) {
      const d = Math.abs(resWasm.levels[i] - resJs.levels[i]);
      if (d > maxDiff) maxDiff = d;
    }
    assert.ok(maxDiff <= 1, `WASM vs JS spectrogram pixel maxDiff must be <= 1, got ${maxDiff}`);

    // Fallback when WASM is unavailable / disabled
    const resFallback = pilot.renderXspcV1(xspcStereo, { engine: 'auto', disableWasm: true });
    assert.equal(resFallback.ok, true);
    assert.equal(resFallback.engine, 'js');
    assert.equal(resFallback.fallbackReason, 'wasm-disabled');

    // Clean abort via AbortController
    const ac = new AbortController();
    ac.abort();
    const resAborted = pilot.renderXspcV1(xspcStereo, { engine: 'auto', signal: ac.signal });
    assert.equal(resAborted.ok, false);
    assert.equal(resAborted.cancelled, true);

    // Mid-run cancellation callback
    let checks = 0;
    const resMidCancel = pilot.renderXspcV1(xspcStereo, { engine: 'wasm', isCancelled: () => (++checks) > 2 });
    assert.equal(resMidCancel.ok, false);
    assert.equal(resMidCancel.cancelled, true);

    // Self-contained Worker source executes standalone without SharedArrayBuffer or network
    const workerCode = pilot.createWorkerSource();
    assert.ok(!workerCode.includes('SharedArrayBuffer'), 'worker source must not require SharedArrayBuffer');
    let posted = null;
    const workerSandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, Date, Error, TypeError,
      DataView, ArrayBuffer, Uint8Array, Uint32Array, Int32Array, Float32Array, Float64Array,
      WebAssembly, atob, performance, JSON,
      postMessage: (msg) => { posted = msg; }
    });
    workerSandbox.self = workerSandbox;
    workerSandbox.globalThis = workerSandbox;
    vm.runInContext(workerCode, workerSandbox, { filename: 'spectral-wasm-worker.js' });
    workerSandbox.onmessage({ data: { id: 7, type: 'render', buffer: xspcStereo, engine: 'auto' } });
    assert.ok(posted && posted.id === 7 && posted.result && posted.result.ok === true);
    assert.equal(posted.result.levels.length, 24 * 128);
  });

  await test('A03/A05/A06 wiring: Wave UI FocusArbitrator, isolated CSS @layer pilot (0 !important), and opt-in Spectral WASM hook', () => {
    const waveUi = require('./helpers/load_section.cjs').readWaveUiMain();
    assert.ok(waveUi.includes('focusArbitrator') && waveUi.includes('.resolveTarget('), 'Wave UI handleKey must consult FocusArbitrator');
    assert.match(waveUi, /acquirePointer\?\.\(\s*['"]wave-editor-edit['"]/, 'Wave UI edit pointer drag must acquire pointer ownership');
    assert.match(waveUi, /releasePointer\?\.\(\s*['"]wave-editor-edit['"]/, 'Wave UI cleanup must release pointer ownership');
    assert.match(waveUi, /addEventListener\(\s*['"]lostpointercapture['"]\s*,\s*cancel\s*,\s*true\s*\)/, 'Wave UI must release pointer on lostpointercapture');

    const labSrc = require('./helpers/load_section.cjs').readLabRoom();
    assert.ok(labSrc.includes('focusArbitrator') && /visibleRoomId:\s*['"]forge['"]/.test(labSrc), 'Spectral Forge FWe keydown must consult FocusArbitrator');

    const waveCss = fs.readFileSync(path.join(ROOT, 'styles/post-oct/071-xen-wave-editor-w01-css.css'), 'utf8');
    const layerMatch = waveCss.match(/\/\* A05-CSS-LAYER-PILOT-BEGIN[^*]*\*\/([\s\S]*?)\/\* A05-CSS-LAYER-PILOT-END \*\//);
    assert.ok(layerMatch, 'A05 reversible CSS @layer pilot block must be present');
    assert.ok(layerMatch[1].includes('@layer xwe-pilot-loupe'), 'A05 pilot must declare @layer xwe-pilot-loupe');
    assert.ok(!layerMatch[1].includes('!important'), 'A05 @layer pilot must contain zero !important overrides');

    const waveSpec = fs.readFileSync(path.join(ROOT, 'src/post-oct/015d-xen-wave-spectral-w01.js'), 'utf8');
    assert.ok(waveSpec.includes('function runWasmPilot(e)'), 'A06 opt-in WASM spectrogram hook must exist');
    assert.ok(waveSpec.includes('__XenSpectralWasmPilot'), 'A06 hook must check opt-in __XenSpectralWasmPilot guard');
  });

  await test('A02.4: PitchSpec roundtrip residentNodeTuning.ts -> 03_nodal_direct.js -> __XenSynthRegistry.hzToMpe (A4=432, JI 7/4, Bohlen-Pierce)', () => {
    const contractsCtx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const contracts = contractsCtx.__XenTs_coreContracts;
    const nodalCtx = loadTsModule('src/ts/nodal/residentNodeTuning.ts', {
      __XenContracts: contracts
    });
    const tuning = nodalCtx.__XenTs_residentNodeTuning;

    // 1) A4 = 432 Hz, Just Intonation 7/4 harmonic seventh -> 756 Hz
    const jiNode = { x: 100, y: 100, freq: 432, label: '', ratio: 1 };
    tuning.configureScaleResident(
      jiNode,
      { ratio: 7 / 4, label: '7/4', step: 10, systemStep: 10, cents: 1200 * Math.log2(7 / 4) },
      432,
      'ji',
      'chromatic',
      12
    );
    assert.ok(jiNode.pitchSpec, 'configureScaleResident must populate pitchSpec');
    assert.equal(jiNode.pitchSpec.scaleId, 'ji');
    assert.equal(jiNode.pitchSpec.authority, 'ratio');
    assert.equal(jiNode.pitchSpec.rootHz, 432);
    assert.ok(Math.abs(jiNode.pitchSpec.hz - 756) < 1e-9);

    // 2) Bohlen-Pierce tritave (periodRatio=3, 13 steps/tritave, step 13 = 3x baseFreq)
    const bpNode = { x: 120, y: 120, freq: 261.625565, label: '', ratio: 1 };
    tuning.configureScaleResident(
      bpNode,
      { ratio: 3, label: '13', step: 13, systemStep: 13, cents: 1200 * Math.log2(3) },
      261.625565,
      'bp',
      'chromatic',
      13
    );
    assert.equal(bpNode.pitchSpec.authority, 'ratio');
    assert.equal(bpNode.pitchSpec.periodRatio, 3);
    assert.equal(bpNode.pitchSpec.stepsPerPeriod, 13);
    assert.ok(Math.abs(bpNode.pitchSpec.hz - 261.625565 * 3) < 1e-6);

    // 3) Pass pitchSpec through real 03_nodal_direct.js -> __xenRflNodalNote and __XenSynthRegistry.hzToMpe
    const nodalDirectSrc = fs.readFileSync(path.join(ROOT, 'src/audio/rfl/03_nodal_direct.js'), 'utf8');
    const regSrc = fs.readFileSync(path.join(ROOT, 'src/mix/01b_synth_registry.js'), 'utf8');
    const playedOpts = [];
    const fakeInstrument = { id: 'nodal:glass', articulation: {} };
    const fakePlayer = {
      isPrepared: () => true,
      noteOn: (_inst, opts) => { playedOpts.push(opts); return { started: Promise.resolve(), setFrequency: () => true }; },
      dispose: () => {},
      snapshot: () => ({ rejectReasons: {}, activeVoices: 1, readyPlans: 1 })
    };
    const sandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, WeakMap, Promise, Date, Error, TypeError,
      addEventListener: () => {},
      removeEventListener: () => {},
      __XenContracts: contracts,
      __XenNodalModel: { normalize: (x) => x },
      __XenNodalLive: { createPlayer: () => Promise.resolve(fakePlayer) },
      nodalLivePlanCosts: () => ({ attack: 1, tail: 0.5 })
    });
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInContext(require('./helpers/direct_synth_adapter.cjs').SONG_SOUNDS + regSrc + '\nglobalThis.__REG = __XenSynthRegistry;', sandbox, { filename: '01b_synth_registry.js' });
    vm.runInContext(nodalDirectSrc + '\nglobalThis.__rflNote = __xenRflNodalNote; globalThis.__rflPlayer = __xenRflNodalPlayer;', sandbox, { filename: '03_nodal_direct.js' });

    const refs = { activeNodesRef: { current: new Set() } };
    const bus = {};
    const fakeCtx = {
      currentTime: 0.1,
      createStereoPanner: () => ({ channelCount: 1, channelCountMode: 'explicit', pan: { value: 0 }, connect() {}, disconnect() {} })
    };
    const slot = sandbox.__rflPlayer(fakeCtx, refs, bus, 0);
    slot.player = fakePlayer;
    assert.equal(sandbox.__rflNote({
      presetId: 'nodal:glass',
      nodalInstruments: { 'nodal:glass': fakeInstrument },
      ctx: fakeCtx,
      refs,
      destination: bus,
      trackPan: 0,
      targetFrequency: 440,
      pitchSpec: jiNode.pitchSpec,
      noteStart: 0.2,
      noteDuration: 0.5,
      baseFrequency: 432
    }), true);
    assert.equal(playedOpts.length, 1);
    assert.ok(Math.abs(playedOpts[0].frequency - 756) < 1e-9, '03_nodal_direct must honor exact PitchSpec Hz (756 Hz)');

    const mpeJi = sandbox.__REG.hzToMpe(jiNode.pitchSpec, 48);
    const mpeBp = sandbox.__REG.hzToMpe(bpNode.pitchSpec, 48);
    assert.ok(Math.abs(mpeJi.centsError) < 0.6, 'JI 7/4 MPE output quantization error < 0.6 cents');
    assert.ok(Math.abs(mpeBp.centsError) < 0.6, 'Bohlen-Pierce MPE output quantization error < 0.6 cents');
  });

  await test('A03.4: AudioContextRegistry tracks owner/rate/sink, prevents preview from closing Live Room, and supports safe lease release', async () => {
    const contractsCtx = loadTsModule('src/ts/runtime/coreContracts.ts');
    let fakeNow = 1000;
    const reg = contractsCtx.__XenTs_coreContracts.createAudioContextRegistry(() => fakeNow);

    let liveClosed = 0;
    let previewClosed = 0;
    const liveCtx = { sampleRate: 48000, sinkId: 'alsa-hw0', close: () => { liveClosed++; } };
    const previewCtx = { sampleRate: 44100, sinkId: 'default', close: () => { previewClosed++; } };

    const dLive = reg.register(liveCtx, { owner: 'live-room', kind: 'live' });
    assert.equal(dLive.owner, 'live-room');
    assert.equal(dLive.sampleRate, 48000);
    assert.equal(dLive.sinkId, 'alsa-hw0');

    // Preview borrows live context via explicit lease
    const lease = reg.acquireLease(liveCtx, 'wave-editor-preview');
    assert.equal(reg.canClose(liveCtx, 'wave-editor-preview'), false);
    const blocked = await reg.safeClose(liveCtx, 'wave-editor-preview');
    assert.equal(blocked.closed, false, 'closing a preview must never close or silence Live Room');
    assert.equal((await reg.safeClose(liveCtx)).closed, false, 'anonymous close cannot stop Live Room');
    assert.equal(liveClosed, 0);

    // Independent preview context closes cleanly once all leases are released
    reg.register(previewCtx, { owner: 'wave-editor-preview', kind: 'preview' });
    const pLease = reg.acquireLease(previewCtx, 'donor-audition');
    assert.equal((await reg.safeClose(previewCtx, 'wave-editor-preview')).closed, false, 'active donor lease blocks preview close');
    assert.equal(pLease.release(), true);
    assert.equal(pLease.release(), false, 'release is idempotent');
    fakeNow = 2500;
    assert.equal((await reg.safeClose(previewCtx, 'wave-editor-preview')).closed, true);
    assert.equal(previewClosed, 1);

    const snap = reg.snapshot();
    assert.equal(snap.activeCount, 1);
    assert.equal(snap.entries.find(e => e.owner === 'wave-editor-preview').durationMs, 1500);
    lease.release();

    const external = Object.assign(new EventTarget(), {state:'running', close: () => Promise.reject(new Error('device busy'))});
    reg.register(external, {owner:'external-preview', kind:'preview'});
    assert.equal((await reg.safeClose(external, 'external-preview')).closed, false);
    assert.equal(reg.snapshot().activeCount, 2, 'rejected close must leave the context active');
    external.state = 'closed';
    external.dispatchEvent(new Event('statechange'));
    assert.equal(reg.snapshot().activeCount, 1, 'direct close is observed by the inventory');
  });

  await test('A04.3: Offline recipe reproducibility proves bit-exact deterministic kernel and freezes stateful VST plugins', () => {
    const contractsCtx = loadTsModule('src/ts/runtime/coreContracts.ts');
    const c = contractsCtx.__XenTs_coreContracts;

    const srcL = new Float32Array(256);
    for (let i = 0; i < 256; i++) srcL[i] = Math.sin((2 * Math.PI * 440 * i) / 48000);

    const detRecipe = c.createOfflineRecipe({
      operator: 'stretch-hybrid-v1',
      kernelVersion: '1.0',
      inputMaterialId: 'mat-42',
      inputRevision: 3,
      params: { ratio: 1.25, gain: 0.75, fadeInSamples: 16 },
      seed: 0
    });
    const resDet = c.verifyOfflineRecipeReproducibility(detRecipe, (r) => {
      const out = new Float32Array(srcL.length);
      for (let i = 0; i < srcL.length; i++) {
        const env = i < r.params.fadeInSamples ? i / r.params.fadeInSamples : 1;
        out[i] = srcL[i] * r.params.gain * env;
      }
      return [out];
    }, 0);
    assert.equal(resDet.ok, true);
    assert.equal(resDet.kind, 'deterministic-recipe');
    assert.equal(resDet.maxAbsDiff, 0);
    assert.equal(resDet.frames, 256);

    const vstRecipe = c.createOfflineRecipe({
      operator: 'vst3:valhalla',
      kernelVersion: '1.0',
      inputMaterialId: 'mat-42',
      inputRevision: 3,
      params: { decay: 4.2 },
      statefulPlugin: true,
      frozenOutputHash: 'sha256:deadbeef'
    });
    const resVst = c.verifyOfflineRecipeReproducibility(vstRecipe, () => [srcL]);
    assert.equal(resVst.ok, false);
    assert.equal(resVst.kind, 'frozen-audio');
    assert.equal(resVst.reason, 'stateful-or-non-deterministic');

    const unknownRecipe = c.createOfflineRecipe({
      operator: 'external-unknown-fx',
      kernelVersion: '1.0',
      inputMaterialId: 'mat-42',
      inputRevision: 3,
      params: {}
    });
    assert.equal(unknownRecipe.kind, 'frozen-audio', 'unlisted operators default safely to frozen-audio');
  });

  await test('A05.2: Real function island __xenHoldPatternMemoryFactory loads via factory mode without eval and preserves all patterns', () => {
    const dispatchSrc = fs.readFileSync(path.join(ROOT, 'src/startup/00_room_and_function_dispatch.js'), 'utf8');
    const factorySrc = fs.readFileSync(path.join(ROOT, 'src/factories/xenHoldPatternMemoryFactory.js'), 'utf8');

    const sandbox = vm.createContext({
      console, Math, Number, String, Object, Array, Map, Set, Date, Error, TypeError, JSON, Promise,
      performance: { now: () => 10 },
      document: { getElementById: () => null }
    });
    sandbox.globalThis = sandbox;
    sandbox.window = sandbox;
    vm.runInContext(dispatchSrc, sandbox, { filename: '00_room_and_function_dispatch.js' });

    // Compile island directly as a standalone factory (proving zero hidden module-scope free variables!)
    const compiledFactory = vm.runInContext('(' + factorySrc + '\n)', sandbox, { filename: 'xenHoldPatternMemoryFactory.js' });
    assert.equal(typeof compiledFactory, 'function');

    const loader = sandbox.__XenLazyLoader;
    loader.registerFactory('function', '__xenHoldPatternMemoryFactory', () => compiledFactory);
    const fn = loader.loadFunction('__xenHoldPatternMemoryFactory');
    const api = fn();
    assert.equal(api.version, 'HPM01');
    const kbPatterns = api.factory('keyboard');
    assert.ok(kbPatterns.length >= 35, 'all factory shred patterns preserved');
    assert.equal(loader.report().functions.__xenHoldPatternMemoryFactory.mode, 'factory');
    assert.equal(loader.loadFunction('__xenHoldPatternMemoryFactory'), fn, 'cached identically on repeat load');
  });

  console.log(`\nPASS: ${passed} A01–A06 architecture pilot checks passed.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
