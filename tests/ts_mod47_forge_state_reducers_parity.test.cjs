'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

function loadTsMod47() {
  const code = compileOne(path.join(ROOT, 'src/ts/forge/forgeStateReducers.ts'));
  const mod = new Function(`${code}\nreturn __XenTs_forgeStateReducers;`)();
  assert.ok(mod, 'must export __XenTs_forgeStateReducers');
  return mod;
}

test('TS-MOD-47: updateMaterialExportState and setMaterialGuideMarkerAt normalize bounds and segment markers', () => {
  const mod = loadTsMod47();
  const normalizers = {
    normalizeBars: (b) => Math.max(1, Math.min(32, Math.round(b))),
    normalizeSegments: (s) => Math.max(2, Math.min(16, Math.round(s))),
    createDefaultMarkers: (s) => Array.from({ length: s - 1 }, (_, i) => (i + 1) / s),
    sanitizeMarkers: (m, s) => m.slice(0, Math.max(0, s - 1)).map((v) => Math.max(0, Math.min(1, v))),
  };
  const base = {
    bars: 4,
    beatsPerBar: 4,
    guideSegments: 4,
    guideMarkers: [0.25, 0.5, 0.75],
    beatGuideVolume: 0.5,
  };

  // Changing guideSegments without explicit guideMarkers regenerates default markers
  const segChanged = mod.updateMaterialExportState(
    base,
    { guideSegments: 2, beatsPerBar: 25, beatGuideVolume: 1.8, bars: 0 },
    normalizers
  );
  assert.equal(segChanged.bars, 1);
  assert.equal(segChanged.beatsPerBar, 16);
  assert.equal(segChanged.beatGuideVolume, 1);
  assert.equal(segChanged.guideSegments, 2);
  assert.deepEqual(segChanged.guideMarkers, [0.5]);

  // Explicit guideMarkers override default generation
  const explicit = mod.updateMaterialExportState(
    base,
    { guideSegments: 3, guideMarkers: [0.2, 0.8] },
    normalizers
  );
  assert.deepEqual(explicit.guideMarkers, [0.2, 0.8]);

  // setMaterialGuideMarkerAt updates single index immutably
  const edited = mod.setMaterialGuideMarkerAt(base, 1, 0.62, normalizers.sanitizeMarkers);
  assert.deepEqual(edited.guideMarkers, [0.25, 0.62, 0.75]);
  assert.deepEqual(base.guideMarkers, [0.25, 0.5, 0.75]);
});

test('TS-MOD-47: stamp transform reducers clamp scale to [0.1, 8] and wrap rotation into [0, 2pi)', () => {
  const mod = loadTsMod47();
  assert.equal(mod.clampStampScale(0.01), 0.1);
  assert.equal(mod.clampStampScale(42), 8);
  assert.equal(mod.clampStampScale(2.5), 2.5);

  const tau = Math.PI * 2;
  assert.ok(Math.abs(mod.wrapStampRotation(-Math.PI / 2) - (3 * Math.PI) / 2) < 1e-12);
  assert.ok(Math.abs(mod.wrapStampRotation(tau * 3 + 0.5) - 0.5) < 1e-12);

  const reset = mod.createStampDataPatch({ width: 10, height: 10 });
  assert.deepEqual(reset, {
    stampData: { width: 10, height: 10 },
    stampScaleX: 1,
    stampScaleY: 1,
    stampRotation: 0,
    stampFlipX: false,
    stampFlipY: false,
  });

  assert.deepEqual(mod.setStampScalePatch({ stampScaleY: 1.5 }, 12), {
    stampScaleX: 8,
    stampScaleY: 1.5,
  });
  assert.deepEqual(mod.adjustStampScalePatch({ stampScaleX: 0.2, stampScaleY: 7.5 }, -0.5, 2), {
    stampScaleX: 0.1,
    stampScaleY: 8,
  });
  assert.ok(
    Math.abs(mod.rotateStampPatch({ stampRotation: 0.1 }, -0.2).stampRotation - (tau - 0.1)) < 1e-12
  );
});

test('TS-MOD-47: tool reducers enforce morph -> hardBrush erase fallback and sync toolProfiles', () => {
  const mod = loadTsMod47();
  const norm = (tool, profile) => ({ tool, brushSize: 12, hardness: 0.5, eraseMode: false, ...profile });

  const morphState = {
    activeTool: 'morph',
    toolSettings: norm('morph', {}),
    toolProfiles: {
      morph: norm('morph', {}),
      hardBrush: norm('hardBrush', { brushSize: 20, hardness: 0.8 }),
    },
  };
  const erased = mod.toggleForgeEraseModePatch(morphState, norm);
  assert.equal(erased.activeTool, 'hardBrush');
  assert.equal(erased.toolSettings.brushSize, 35);
  assert.equal(erased.toolSettings.hardness, 1);
  assert.equal(erased.toolSettings.eraseMode, true);
  assert.equal(erased.toolProfiles.hardBrush.eraseMode, true);

  const toggledBack = mod.toggleForgeEraseModePatch(
    { ...morphState, ...erased },
    norm
  );
  assert.equal(toggledBack.toolSettings.eraseMode, false);
});

test('TS-MOD-47: initial view state, waveform mix, and viewport patch math', () => {
  const mod = loadTsMod47();
  const defaults = mod.createInitialForgeViewState(null);
  assert.equal(defaults.colorMapName, 'magma');
  assert.equal(defaults.showGrainLayer, false);
  assert.equal(defaults.logScale, true);

  const custom = mod.createInitialForgeViewState({
    colorMapName: 'viridis',
    showGrainLayer: true,
    logScale: false,
  });
  assert.equal(custom.colorMapName, 'viridis');
  assert.equal(custom.showGrainLayer, true);
  assert.equal(custom.logScale, false);

  const mix = mod.createWaveformMixPatch(defaults, { sawtooth: 0.4 });
  assert.deepEqual(mix, {
    waveformMix: { sine: 1, sawtooth: 0.4, square: 0, triangle: 0 },
    audioBufferDirty: true,
  });

  const vp = mod.computeForgeViewportPatch(
    defaults.viewPort,
    2048,
    { zoomX: 2, offsetX: 256, canvasWidth: 1024 },
    1024
  );
  assert.equal(vp.viewPort.spanX, 0.25);
  assert.equal(vp.viewPort.startX, 0.125);
  assert.equal(vp.viewPort.autoFitX, false);
  assert.equal(Object.hasOwn(vp.viewPort, 'canvasWidth'), false);
});

test('TS-MOD-47: 05_forge_state_and_analysis.js delegates to TS and removes cryptic helper chains', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src/app/forge/05_forge_state_and_analysis.js'),
    'utf8'
  );
  assert.match(src, /__XenTs_forgeStateReducers\.updateMaterialExportState/);
  assert.match(src, /toggleForgeEraseModePatch/);
  assert.doesNotMatch(src, /function EDe\(/);
  assert.doesNotMatch(src, /function OM\(/);
  assert.doesNotMatch(src, /function sU\(/);
  assert.doesNotMatch(src, /function BDe\(/);
  assert.doesNotMatch(src, /function HDe\(/);
});
