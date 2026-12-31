'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const rootDir = path.join(__dirname, '..');
const { compileOne } = require(path.join(rootDir, 'tools/ts_module.cjs'));

function loadModule() {
  const tsPath = path.join(rootDir, 'src/ts/live/workspaceAndTransport.ts');
  const compiled = compileOne(tsPath);
  const box = { Math, Number, Object, Array, JSON, Date, RegExp };
  vm.createContext(box);
  vm.runInContext(compiled, box);
  return {
    source: fs.readFileSync(tsPath, 'utf8'),
    mod: box.__XenTs_workspaceAndTransport
  };
}

test('workspaceAndTransport.ts is strict zero-any TS and exports all expected helpers', () => {
  const { source, mod } = loadModule();
  assert.doesNotMatch(source, /\bany\b/, 'strict TS module must not use `any`');
  for (const name of [
    'isRhythmStorageKey',
    'extractRhythmSnapshot',
    'sanitizeRestoredRhythmPatch',
    'computeWaveMaxRadius',
    'resolveSectorPulseCap',
    'createLiveWaveRecord',
    'createCutUploadScrollIntent',
    'isCutUploadScrollIntent',
    'resolveSupportedMode',
    'cycleModeValue',
    'buildGridModeMuteIndices',
    'isBackquoteHotkeyModeToggle',
    'resolveEventTimestampMs'
  ]) {
    assert.equal(typeof mod[name], 'function', `expected exported function ${name}`);
  }
});

test('Rhythm snapshot extraction and prototype-safe restore sanitization', () => {
  const { mod } = loadModule();
  assert.equal(mod.isRhythmStorageKey('drumVolume'), true);
  assert.equal(mod.isRhythmStorageKey('bassClipId'), true);
  assert.equal(mod.isRhythmStorageKey('grooveSwing'), true);
  assert.equal(mod.isRhythmStorageKey('quantizeBpm'), true);
  assert.equal(mod.isRhythmStorageKey('gridBase'), false);

  const snap = mod.extractRhythmSnapshot({
    drumVolume: 0.8,
    bassPattern: 'offbeat',
    quantizeBpm: 128,
    drumBad: NaN,
    unrelated: 42
  });
  assert.deepEqual(JSON.parse(JSON.stringify(snap)), { drumVolume: 0.8, bassPattern: 'offbeat', quantizeBpm: 128 });

  const defaults = {
    drumVolume: 0.7,
    bassPatternMode: 'preset',
    bassClipId: '',
    drumLaneMap: { kick: 1 }
  };

  // Prototype pollution keys are stripped and missing scratch bass draft falls back to preset mode
  const raw = JSON.stringify({
    version: 1,
    params: {
      drumVolume: 0.9,
      bassPatternMode: 'clip',
      bassClipId: 'scratch-1',
      drumLaneMap: JSON.parse('{"kick":2,"__proto__":{"polluted":true},"constructor":"bad"}')
    }
  });
  const restored = mod.sanitizeRestoredRhythmPatch({
    rawJson: raw,
    defaults,
    bassScratchId: 'scratch-1',
    hasValidBassScratchDraft: false
  });
  assert.equal(restored.drumVolume, 0.9);
  assert.equal(restored.bassPatternMode, 'preset');
  assert.equal(restored.bassClipId, '');
  assert.deepEqual(JSON.parse(JSON.stringify(restored.drumLaneMap)), { kick: 2 });
  assert.equal(({}).polluted, undefined);
});

test('Wave/sector-pulse caps, cut-upload intents, mode cycling, and keyboard helpers', () => {
  const { mod } = loadModule();
  assert.equal(mod.WAVE_QUEUE_CAPS.ripples, 32);
  assert.equal(mod.WAVE_QUEUE_CAPS.sectorPulses, 18);
  assert.equal(mod.resolveSectorPulseCap(undefined), 18);
  assert.equal(mod.resolveSectorPulseCap(NaN), 18);
  assert.equal(mod.resolveSectorPulseCap(99), 18);
  assert.equal(mod.resolveSectorPulseCap(-5), 0);
  assert.equal(mod.resolveSectorPulseCap(7.9), 7);

  const rec = mod.createLiveWaveRecord(100, 200, 320, undefined, 'up', 1234);
  assert.equal(rec.decay, 'linear');
  assert.equal(rec.timeLocked, true);
  assert.equal(rec.launchedAtMs, 1234);

  const intent = mod.createCutUploadScrollIntent(4, 5000);
  assert.equal(mod.isCutUploadScrollIntent(intent), true);
  assert.equal(mod.isCutUploadScrollIntent({ ...intent, token: '' }), false);
  assert.equal(mod.isCutUploadScrollIntent(null), false);

  const modes = [{ value: 'ionian' }, { value: 'dorian' }, { value: 'phrygian' }];
  assert.equal(mod.resolveSupportedMode(modes, 'dorian'), 'dorian');
  assert.equal(mod.resolveSupportedMode(modes, 'unknown'), 'ionian');
  assert.equal(mod.cycleModeValue(modes, 'ionian', -1), 'phrygian');
  assert.equal(mod.cycleModeValue(modes, 'phrygian', 1), 'ionian');
  assert.equal(mod.cycleModeValue(modes, 'missing', 1), null);
  assert.deepEqual(Array.from(mod.buildGridModeMuteIndices([true, false, true, false, true], 5)), [1, 3]);

  assert.equal(mod.isBackquoteHotkeyModeToggle({ code: 'Backquote' }), true);
  assert.equal(mod.isBackquoteHotkeyModeToggle({ code: 'Backquote', ctrlKey: true }), false);
  assert.equal(mod.resolveEventTimestampMs(1005, 1010, 20), 1005);
  assert.equal(mod.resolveEventTimestampMs(500, 1010, 20), 1010);
});
