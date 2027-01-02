'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const ROOT = path.resolve(__dirname, '../..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function sliceBetween(src, startMarker, endMarker, includeEnd = false) {
  const start = src.indexOf(startMarker);
  if (start < 0) throw new Error(`Start marker not found: ${startMarker}`);
  const end = src.indexOf(endMarker, start + startMarker.length);
  if (end < 0) throw new Error(`End marker not found: ${endMarker}`);
  return src.slice(start, includeEnd ? end + endMarker.length : end);
}

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return [...map.keys()][index] ?? null;
    },
    getItem(k) {
      return map.has(String(k)) ? map.get(String(k)) : null;
    },
    setItem(k, v) {
      map.set(String(k), String(v));
    },
    removeItem(k) {
      map.delete(String(k));
    },
    clear() {
      map.clear();
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

function createSongVmContext({ loadBridge = false, loadCompactPacker = false } = {}) {
  const storage = createMemoryStorage();
  const listeners = new Map();
  const dispatchedEvents = [];
  const timers = new Set();

  class FakeEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail;
    }
  }

  const windowObj = {
    localStorage: storage,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      dispatchedEvents.push(event.type);
      for (const fn of [...(listeners.get(event.type) ?? [])]) fn(event);
      return true;
    },
    setTimeout(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      if (typeof id.unref === 'function') id.unref();
      timers.add(id);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
      clearTimeout(id);
    },
    requestAnimationFrame(fn) {
      return windowObj.setTimeout(fn, 0);
    },
    cancelAnimationFrame(id) {
      windowObj.clearTimeout(id);
    },
  };

  const sandbox = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    JSON,
    Date,
    RegExp,
    Error,
    TypeError,
    Promise,
    Float32Array,
    Float64Array,
    Int32Array,
    Uint8Array,
    Uint32Array,
    ArrayBuffer,
    TextEncoder,
    TextDecoder,
    AbortController,
    crypto: webcrypto,
    Event: FakeEvent,
    CustomEvent: FakeEvent,
    window: windowObj,
    localStorage: storage,
    performance: { now: () => Date.now() },
    setTimeout: windowObj.setTimeout,
    clearTimeout: windowObj.clearTimeout,
    requestAnimationFrame: windowObj.requestAnimationFrame,
    cancelAnimationFrame: windowObj.cancelAnimationFrame,
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  const run = (code, filename) => vm.runInContext(code, ctx, { filename });

  // 1. Shared numeric bootstrap from compiled src/ts/core/numeric.ts + src/startup/01_shared_numeric.js
  run(compileOne(path.join(ROOT, 'src/ts/core/numeric.ts')), 'src/ts/core/numeric.ts');
  run(readSrc('src/startup/01_shared_numeric.js'), 'src/startup/01_shared_numeric.js');
  run(
    compileOne(path.join(ROOT, 'src/ts/runtime/melodicLoopDomain.ts')),
    'src/ts/runtime/melodicLoopDomain.ts',
  );
  run(
    `function __xenNormalizeSpeedPitchAnchor(raw) { return __XenTs_melodicLoopDomain.normalizeSpeedPitchAnchor(raw); }
     function __mlNormalizeSamplePlaybackSettings(v) { return __XenTs_melodicLoopDomain.normalizeSamplePlaybackSettings(v); }
     function __xenSampleTailFadeSec(d, h) { return __XenTs_melodicLoopDomain.computeSampleTailFadeSec(d, h); }`,
    'numeric-domain-wrappers',
  );

  run(require('./direct_synth_adapter.cjs').SONG_SOUNDS, 'src/ts/live/songSounds.ts');
  // No synth with a sound store of its own takes part here; tests/song_sounds.test.cjs covers those.
  run('const __XenSynthRegistry = { captureSongSounds: () => ({ version: 1, sounds: {} }) };', 'synth-registry-stub');

  // 2. Real Entrophon config, factory profiles (Yx), and __XenEntrophonSongConfig
  const entrophonVoiceSrc = readSrc('src/runtime/instrument/10_entrophon_and_voice_control.js');
  const entrophonCoreBlock = sliceBetween(
    entrophonVoiceSrc,
    'const Gie = [',
    '/* Admission must describe the selected immutable sound.',
  );
  const zieBlock = sliceBetween(entrophonVoiceSrc, 'function Zie(', '// A disabled Wave lane');
  const yxBlock = sliceBetween(entrophonVoiceSrc, 'const pG = [', 'function rse(');
  const appRuntimeSrc = readSrc('src/01_app_runtime.js');
  const entPreparedBlock = sliceBetween(
    appRuntimeSrc,
    'const __entConfigCache = new WeakMap();',
    '// F3_41 visual donor workbench.',
  );
  run(entPreparedBlock, 'src/01_app_runtime.js#__entPreparedConfig');
  run(entrophonCoreBlock, 'src/runtime/instrument/10_entrophon_and_voice_control.js#core');
  run(zieBlock, 'src/runtime/instrument/10_entrophon_and_voice_control.js#Zie');
  run(yxBlock, 'src/runtime/instrument/10_entrophon_and_voice_control.js#Yx');

  // 3. Real Nodal model, library, factory instruments, melodic bridge, and surface runtime
  run(readSrc('src/nodal/01_instrument_model.js'), 'src/nodal/01_instrument_model.js');
  run('window.__XenNodalBuiltinTroodle = __XenNodalBuiltinTroodle;', 'expose-troodle');
  run(readSrc('src/nodal/03_library.js'), 'src/nodal/03_library.js');
  run(readSrc('src/nodal/07_sound_designer.js'), 'src/nodal/07_sound_designer.js');

  // 4. Real Entrophon definitions, library, and integration (__XenSongInstrumentDefinitions)
  run(readSrc('src/instruments/01_entrophon_definition.js'), 'src/instruments/01_entrophon_definition.js');
  run(readSrc('src/instruments/02_entrophon_library.js'), 'src/instruments/02_entrophon_library.js');
  run(readSrc('src/instruments/05_entrophon_integration.js'), 'src/instruments/05_entrophon_integration.js');

  // 5. Real Nodal melodic bridge + real custom source fields + real Nodal surface runtime (with __XenNodalHoldPCM)
  const customInstrumentsSrc = readSrc('src/mix/06_custom_instruments.js');
  const customSourceFieldsBlock = customInstrumentsSrc.slice(
    0,
    customInstrumentsSrc.indexOf('/* xen-lazy:canonical */'),
  );
  run(customSourceFieldsBlock, 'src/mix/06_custom_instruments.js#core');
  run(readSrc('src/nodal/06_melodic_bridge.js'), 'src/nodal/06_melodic_bridge.js');
  run(readSrc('src/nodal/12_surface_runtime.js'), 'src/nodal/12_surface_runtime.js');
  run(
    `const __XenNodalSurfaces = createNodalSurfaceRuntime({
       library: __XenNodalLibrary,
       live: {
         isReady: () => false,
         play: () => false,
         stopAll: () => {},
         releaseAll: () => {},
         refreshPitch: () => {},
       },
       model: __XenNodalModel,
     });`,
    'src/nodal/12b_sound_recipe_diagnostics.js#init',
  );

  // 6. Real $n composer serializer (minimal real pitch/track helpers from 02b_workspace_pattern_and_bass_tools.js)
  const forgeToolsSrc = readSrc('src/app/forge/02b_workspace_pattern_and_bass_tools.js');
  const composerCopyBlock = sliceBetween(forgeToolsSrc, 'function $n(', 'function Bo(');
  run(
    `function __mlTuningOfLines() { return 'ji'; }
     function sR() { return [{ index: 0, hz: 220, label: '1/1' }]; }
     function WS(lines) { return lines.map((l, i) => ({ index: i, hz: l.hz ?? 220 })); }
     function qS(c) { return c.segmentCount ?? 16; }
     function ll() { return []; }
     function uR(t) { return { ...t }; }
     function QS(_i, n) { return { ...n }; }
     function am() { return 'octave'; }
     ${composerCopyBlock}`,
    'src/app/forge/02b_workspace_pattern_and_bass_tools.js#$n',
  );

  if (loadCompactPacker) {
    run(readSrc('src/post-oct/005-xen-melodic-compact-idb01.js'), 'src/post-oct/005-xen-melodic-compact-idb01.js');
  }

  if (loadBridge) {
    const quickSrc = readSrc('src/mix/03_quick_menu__before_eq-core.js');
    run(
      sliceBetween(quickSrc, 'function __xenControlNotifier(', 'function __xenCreateControlPersistence('),
      'src/mix/03_quick_menu__before_eq-core.js#__xenControlNotifier',
    );
    run(
      sliceBetween(quickSrc, 'const __XenOctaves = (() => {', 'function __SourceOctave('),
      'src/mix/03_quick_menu__before_eq-core.js#__XenOctaves',
    );

    const panSrc = readSrc('src/mix/01_pan.js');
    run(
      sliceBetween(panSrc, 'const __XenPan=(()=>{', '/* P7.39.26:'),
      'src/mix/01_pan.js#__XenPan',
    );

    const myzelSrc = readSrc('src/myzel/01_effect_mapping.js');
    run(
      `function particleSound(p) { return typeof p === 'string' && p.startsWith('sample:') ? { kind: 'sample', sampleId: p.slice(7) } : { kind: 'preset', presetId: p }; }
       function $w(p) { return typeof p === 'string' && p.startsWith('sample:') ? { kind: 'sample', sampleId: p.slice(7) } : { kind: 'preset', presetId: p }; }`,
      'sample-id-resolvers',
    );
    run(
      sliceBetween(myzelSrc, 'const __XenLiveSampleProfiles = (() => {', 'function __xenLiveSampleDuration('),
      'src/myzel/01_effect_mapping.js#__XenLiveSampleProfiles',
    );
    run(
      sliceBetween(myzelSrc, 'const __XenP36SessionSampleLength = (() => {', '/* P36-5B:'),
      'src/myzel/01_effect_mapping.js#__XenP36SessionSampleLength',
    );

    const sessionStoreSrc = readSrc('src/sessions/v2-session-store.js');
    run(
      `const __f48BassVoices = { classic: true, sub: true, acid: true, warm: true, pluck: true };
       function __xenBassVoiceRecipeClean(r) { return r && typeof r === 'object' ? r : null; }
       function __xenBassSessionClipInstall() {}`,
      'bass-voice-catalog',
    );
    run(
      sliceBetween(sessionStoreSrc, 'const __xenBassTimbreDefaults=Object.freeze(', 'function __xenSongHoldEQSafe('),
      'src/sessions/v2-session-store.js#song-sources-codec',
    );

    const metaBeforeSrc = readSrc('src/mix/03_meta_menu__before_v2-session-store.js');
    run(
      `const __XenStarterInstalled = false;
       const __XenQuick = { adapters: new Map(), setSelected() {} };
       const __XenMetaSessions = { hasWorkingSession: () => false, restoreBootSources() {}, startWorkingCopy() {}, scheduleWorkingCopy() {} };
       const __xenRestoredWorkspace4 = null;
       function __xenMetaUnpackRoomSettings(v) { return v; }`,
      'meta-bridge-guards',
    );
    run(
      sliceBetween(metaBeforeSrc, 'const __XenMainRoomSessionBridge=(()=>{', '/* P7.38.11'),
      'src/mix/03_meta_menu__before_v2-session-store.js#__XenMainRoomSessionBridge',
    );
  }

  return {
    ctx,
    sandbox,
    storage,
    dispatchedEvents,
    eval: (expr) => vm.runInContext(expr, ctx),
    cleanup() {
      for (const id of timers) clearTimeout(id);
      timers.clear();
    },
  };
}

module.exports = {
  ROOT,
  createSongVmContext,
  createMemoryStorage,
  sliceBetween,
};
