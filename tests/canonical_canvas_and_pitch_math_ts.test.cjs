'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));

const MODULE_PATH = path.join(ROOT, 'src/ts/melodic/canonicalCanvasAndPitchMath.ts');
const CONSUMER_04B = path.join(ROOT, 'src/rooms/04b_canonical_pitch_and_fragment_panels.js');
const CONSUMER_05B = path.join(ROOT, 'src/rooms/05b_canonical_melodic_canvas_and_editor.js');
const CONSUMER_06 = path.join(ROOT, 'src/rooms/06_canonical_room_controller.js');

function loadModule() {
  const code = compileOne(MODULE_PATH);
  const sandbox = {
    Math,
    Number,
    String,
    Array,
    Object,
    Float32Array,
    Set,
    parseInt,
    NaN,
    Infinity,
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'canonicalCanvasAndPitchMath.ts' });
  return sandbox.__XenTs_canonicalCanvasAndPitchMath;
}

const M = loadModule();

test('canonicalCanvasAndPitchMath: zero-any, zero-DOM, zero-WebAudio source hygiene', () => {
  const raw = fs.readFileSync(MODULE_PATH, 'utf8');
  const stripped = raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/'[^']*'/g, "''")
    .replace(/"[^"]*"/g, '""');
  assert.equal(/\bany\b/.test(stripped), false, 'module must not contain `any`');
  assert.equal(
    /\b(window|document|HTMLElement|CanvasRenderingContext2D|AudioContext|AudioBuffer|OfflineAudioContext)\b/.test(stripped),
    false,
    'module must be pure (no DOM/Canvas2D/WebAudio)'
  );
});

test('hsvToHex & hexToHsv roundtrip primary colors and fallback on invalid hex', () => {
  assert.equal(M.hsvToHex({ h: 0, s: 1, v: 1 }), '#ff0000');
  assert.equal(M.hsvToHex({ h: 120, s: 1, v: 1 }), '#00ff00');
  assert.equal(M.hsvToHex({ h: 240, s: 1, v: 1 }), '#0000ff');
  assert.equal(M.hsvToHex({ h: -120, s: 1, v: 1 }), '#0000ff');

  const cyan = { ...M.hexToHsv('#00ffff') };
  assert.ok(Math.abs(cyan.h - 180) < 1e-6);
  assert.equal(cyan.s, 1);
  assert.equal(cyan.v, 1);

  const fallback = { ...M.hexToHsv('not-a-color') };
  assert.deepEqual(fallback, { h: 188, s: 0.85, v: 0.88 });
});

test('carrier machine names, audio-paint matching, raw melodic import & exact Hz formatting', () => {
  assert.equal(M.formatCarrierMachineName('raw-darkpsy-oscillator'), 'Pure Dieter');
  assert.equal(M.formatCarrierMachineName('branch-a-line-traffic'), 'Antonia');
  assert.equal(M.formatCarrierMachineName('branch-b573-synth-window'), 'Bert');
  assert.equal(M.formatCarrierMachineName('branch-c-interval-body'), 'Cecilia');
  assert.equal(M.formatCarrierMachineName('custom-id'), 'custom-id');

  assert.equal(M.normalizeAudioPaintPrefix('  Sub Bass · pass 2 '), 'sub bass');

  const validMachines = new Set(['branch-a-line-traffic', 'branch-c-interval-body']);
  const projects = [
    { id: 'p1', name: 'Bass', carrierIntegral: { machineId: 'branch-a-line-traffic' } },
    { id: 'p2', name: 'Bass Drone', carrierIntegral: { machineId: 'branch-c-interval-body' } },
  ];
  const byPrefix = M.matchAudioPaintProject({ name: 'Bass Drone · rev 3' }, projects, validMachines);
  assert.ok(byPrefix && byPrefix.project.id === 'p2');
  assert.equal(byPrefix.machineId, 'branch-c-interval-body');

  const byDirect = M.matchAudioPaintProject(
    { name: 'Other', audioPaintDetail: { carrierProjectId: 'p1', machineId: 'invalid' } },
    projects,
    validMachines
  );
  assert.ok(byDirect && byDirect.project.id === 'p1');
  assert.equal(byDirect.machineId, 'branch-a-line-traffic');

  assert.equal(M.normalizeRawMelodicImport({ entryId: '   ' }), null);
  assert.deepEqual(
    { ...M.normalizeRawMelodicImport({ entryId: ' e-1 ', anchorHz: -4 }) },
    { entryId: 'e-1', anchorHz: 55, source: 'spectral-forge-raw-audio' }
  );
  assert.equal(M.formatExactHzText(440), '440');
  assert.equal(M.formatExactHzText(0), '');
});

test('pitch resolution, material pitch status & guide snapping', () => {
  const octaveComposer = {
    baseHz: 220,
    repetitionModel: 'octave',
    pitchSteps: [{ ratio: 1 }, { ratio: 1.5 }],
  };
  assert.equal(M.computeComposerNoteEffectiveHz(octaveComposer, 1, 1), 660);

  const tritaveComposer = { ...octaveComposer, repetitionModel: 'tritave' };
  assert.equal(M.computeComposerNoteEffectiveHz(tritaveComposer, 0, 1), 660);

  assert.equal(M.resolveMaterialNotePitchStatus(octaveComposer, {}, 0, 0, false), null);
  const rawMatch = { ...M.resolveMaterialNotePitchStatus(octaveComposer, { anchorHz: 220.4 }, 0, 0, true) };
  assert.equal(rawMatch.rawAnchorPosition, true);
  assert.equal(rawMatch.sourceFixed, false);

  const pendingStatus = {
    ...M.resolveMaterialNotePitchStatus(octaveComposer, { anchorHz: 220, pendingPitchAnchor: true }, 0, 0, true),
  };
  assert.equal(pendingStatus.rawAnchorPosition, false);

  const fixedStatus = {
    ...M.resolveMaterialNotePitchStatus(octaveComposer, { materialPitchMode: 'source-fixed', anchorHz: 110 }, 0, 0, true),
  };
  assert.equal(fixedStatus.sourceFixed, true);
  assert.equal(fixedStatus.rawAnchorPosition, false);

  const guides = [
    { beat: 1, kind: 'beat', muted: true },
    { beat: 2, kind: 'bar', muted: false },
  ];
  assert.equal(M.snapUnitToGuideMarkers(8.4, 32, 4, 20, guides), 8, 'bar threshold 14/20 = 0.7 snaps 8.4 -> 8');
  assert.equal(M.snapUnitToGuideMarkers(4.1, 32, 4, 20, guides), 4.1, 'muted guide must not snap');
});

test('sampleNoteEnvelopeAmplitude, computeDragPitchMatches & extractChannelPeaks', () => {
  const amp = M.sampleNoteEnvelopeAmplitude({
    preview: { peaks: new Float32Array([0.2, 1.0, 0.5]), durationSec: 2 },
    note: { sampleOffsetSec: 0, samplePlaybackDurationSec: 2, velocity: 0.8 },
    progress: 0.5,
    fadeInRatio: 0.1,
    fadeOutRatio: 0.1,
  });
  assert.ok(Math.abs(amp - 0.8) < 1e-6);

  const faded = M.sampleNoteEnvelopeAmplitude({
    preview: null,
    note: { velocity: 1 },
    progress: 0.05,
    fadeInRatio: 0.1,
    fadeOutRatio: 0,
  });
  assert.ok(Math.abs(faded - 0.36) < 1e-6);

  const notes = [
    { id: 'n1', hz: 220, ch: 0 },
    { id: 'n2', hz: 440, ch: 1 },
    { id: 'n3', hz: 660, ch: 2 },
    { id: 'n4', hz: 300, ch: 3 },
  ];
  const octRes = M.computeDragPitchMatches(notes, notes, ['n1'], 'octave', (n) => n.hz, (n) => n.ch);
  assert.deepEqual([...octRes.matchedNoteIds], ['n2']);
  assert.deepEqual([...octRes.matchedLineIndices], [1]);

  const triRes = M.computeDragPitchMatches(notes, notes, ['n1'], 'tritave', (n) => n.hz, (n) => n.ch);
  assert.deepEqual([...triRes.matchedNoteIds].sort(), ['n2', 'n3']);

  const chL = new Float32Array(48).fill(0.4);
  const chR = new Float32Array(48).fill(-0.8);
  const peaks = M.extractChannelPeaks([chL, chR], 48, 24);
  assert.equal(peaks.length, 24);
  assert.ok(Math.abs(peaks[0] - 0.6) < 1e-5);
});

test('history, undo domain & deterministic drum lane randomization', () => {
  assert.deepEqual([...M.pushBoundedHistory([1, 2, 3], 4, 3)], [2, 3, 4]);
  assert.equal(M.resolveActiveUndoDomain({ activeWorkspace: 'microtonal-logic', logicView: 'melodic' }), 'loop-composer');
  assert.equal(M.resolveActiveUndoDomain({ activeWorkspace: 'spectral', logicView: 'melodic' }), 'spectral');

  let seed = 13;
  const prng = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const randomized = M.randomizeDrumLaneSteps(['kick', 'snare'], { kick: [0, 0, 0, 0], snare: [0, 0, 0, 0] }, 4, prng);
  assert.equal(randomized.kick.length, 4);
  assert.equal(randomized.snare.length, 4);
  for (const val of [...randomized.kick, ...randomized.snare]) {
    assert.ok([0, 0.62, 0.86, 1].includes(val));
  }
});

test('overview zoom/drag and scattered pending-time figure capture + shift with bar expansion', () => {
  const z = { ...M.computeComposerZoomScroll(64, 1, 2, 32) };
  assert.equal(z.zoom, 2);
  assert.ok(Math.abs(z.scrollX - 0.5) < 1e-9);

  const timeDrag = {
    mode: 'move',
    pointerStartX: 100,
    startUnit: 4,
    endUnit: 20,
    visibleUnits: 16,
    totalUnits: 64,
    rectWidth: 320,
  };
  assert.deepEqual({ ...M.computeOverviewTimeDrag(timeDrag, 140) }, { startUnit: 12, visibleUnits: 16 });
  assert.deepEqual(
    { ...M.computeOverviewTimeDrag({ ...timeDrag, mode: 'resize-start' }, 200) },
    { startUnit: 12, visibleUnits: 8 }
  );

  const pitchDrag = {
    mode: 'move',
    pointerStartY: 100,
    startLine: 10,
    endLine: 26,
    visibleLines: 16,
    totalLines: 64,
    rectHeight: 320,
  };
  assert.deepEqual({ ...M.computeOverviewPitchDrag(pitchDrag, 60) }, { startLine: 18, visibleLines: 16 });

  const notes = [
    { id: 'a', trackId: 't1', startUnit: 2, durationUnits: 4, pendingPitchAnchor: true, pendingGroup: 'g1' },
    { id: 'b', trackId: 't1', startUnit: 10, durationUnits: 4, pendingPitchAnchor: true, pendingGroup: 'g1' },
  ];
  const fig = M.captureScatteredPendingTimeFigure(notes, notes[0], 100, 10);
  assert.ok(fig !== null);
  assert.equal(fig.minStart, 2);
  assert.equal(fig.maxEnd, 14);

  const shiftRes = M.computeScatteredPendingTimeShift(
    { bars: 1, stepsPerBar: 16, beatsPerBar: 4, segmentCount: 4, timeGuideMarkers: [{ id: 'm1', beat: 0 }], notes },
    fig,
    200, // +10 units -> maxEnd becomes 24 -> needs 2 bars
    8,
    (n) => n.pendingGroup || n.trackId,
    (bars, beatsPerBar) =>
      Array.from({ length: bars * beatsPerBar + 1 }, (_, i) => ({ id: `b-${i}`, beat: i }))
  );
  assert.ok(shiftRes !== null);
  assert.equal(shiftRes.shift, 10);
  assert.equal(shiftRes.changed, 2);
  assert.equal(shiftRes.bars, 2);
  assert.equal(shiftRes.updatedStarts.a, 12);
  assert.equal(shiftRes.updatedStarts.b, 20);
  assert.ok(Array.isArray(shiftRes.expandedTimeGuideMarkers) && shiftRes.expandedTimeGuideMarkers.length > 1);
});

test('canonical consumers 04b, 05b, 06 use bare __XenTs_canonicalCanvasAndPitchMath / __CP', () => {
  const s04b = fs.readFileSync(CONSUMER_04B, 'utf8');
  const s05b = fs.readFileSync(CONSUMER_05B, 'utf8');
  const s06 = fs.readFileSync(CONSUMER_06, 'utf8');
  assert.ok(s04b.includes('const __CP = __XenTs_canonicalCanvasAndPitchMath;'));
  assert.ok(s05b.includes('__CP.computeDragPitchMatches('));
  assert.ok(s06.includes('__CP.captureScatteredPendingTimeFigure('));
  assert.equal(s04b.includes('globalThis.__XenTs_canonicalCanvasAndPitchMath'), false);
  assert.equal(s05b.includes('globalThis.__XenTs_canonicalCanvasAndPitchMath'), false);
  assert.equal(s06.includes('globalThis.__XenTs_canonicalCanvasAndPitchMath'), false);
});
