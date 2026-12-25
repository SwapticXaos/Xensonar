'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadRuntimeHygiene() {
  const src = read('src/startup/02_runtime_hygiene.js');
  let perfNowMs = 1000;
  const sandbox = {
    Math,
    Number,
    Object,
    Array,
    Float32Array,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Date,
    Promise,
    Error,
    console,
    performance: { now: () => perfNowMs },
    window: { devicePixelRatio: 2 },
    globalThis: {},
    setTimeout,
    clearTimeout,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox, { filename: '02_runtime_hygiene.js' });
  return {
    VC: sandbox.__XenVisualClock,
    Safety: sandbox.__XenAudioSafety,
    setPerfMs: (ms) => { perfNowMs = ms; },
  };
}

test('__XenVisualClock: create() initializes mid-segment without 1-frame snap and invalidateAnchor resets cleanly', () => {
  const { VC, setPerfMs } = loadRuntimeHygiene();
  let audioTime = 12.5;
  const ctx = { state: 'running', sampleRate: 48000, get currentTime() { return audioTime; } };

  setPerfMs(5000);
  const st = VC.create(ctx, 10.0);
  assert.ok(Math.abs(st.smoothClock - 2.5) < 1e-6, `create() must initialize smoothClock mid-segment (got ${st.smoothClock})`);

  audioTime = 16.0;
  setPerfMs(5500);
  VC.invalidateAnchor(st, ctx, 15.0);
  assert.ok(Math.abs(st.smoothClock - 1.0) < 1e-6, `invalidateAnchor() must re-anchor immediately (got ${st.smoothClock})`);
  assert.equal(st.epoch, 2, 'invalidateAnchor increments epoch');
});

test('__XenVisualClock: audibleNow() & speakerDelaySec() align to speaker output and guard Linux outputLatency=0', () => {
  const { VC, setPerfMs } = loadRuntimeHygiene();
  setPerfMs(2000);

  // Explicit outputLatency + baseLatency via getOutputTimestamp
  const ctx1 = {
    state: 'running',
    sampleRate: 48000,
    currentTime: 5.0,
    baseLatency: 0.012,
    outputLatency: 0.048,
    getOutputTimestamp: () => ({ contextTime: 4.94, performanceTime: 2000 }),
  };
  assert.ok(Math.abs(VC.speakerDelaySec(ctx1) - 0.048) < 1e-6, 'speakerDelaySec uses outputLatency when reported');
  assert.ok(Math.abs(VC.audibleNow(ctx1) - 4.94) < 1e-4, `audibleNow uses getOutputTimestamp.contextTime (got ${VC.audibleNow(ctx1)})`);

  // Linux Chromium quirk: outputLatency === 0 -> falls back to baseLatency
  const ctx2 = {
    state: 'running',
    sampleRate: 48000,
    currentTime: 5.0,
    baseLatency: 0.02,
    outputLatency: 0,
  };
  assert.ok(Math.abs(VC.speakerDelaySec(ctx2) - 0.02) < 1e-6, 'speakerDelaySec falls back to baseLatency when outputLatency is 0');
  assert.ok(Math.abs(VC.audibleNow(ctx2) - 4.98) < 1e-4, `audibleNow subtracts fallback delay (got ${VC.audibleNow(ctx2)})`);

  // Bogus huge latency is safely bounded to 0.35s
  const ctx3 = {
    state: 'running',
    sampleRate: 48000,
    currentTime: 5.0,
    outputLatency: 9.5,
  };
  assert.equal(VC.speakerDelaySec(ctx3), 0.35, 'speakerDelaySec bounds unrealistic latency to 0.35s');
});

test('__XenVisualClock: stepAudible() glides smoothly at 60Hz & 120Hz under quantized audio plateaus and stays locked to audible speakers', () => {
  const { VC, setPerfMs } = loadRuntimeHygiene();
  const outputDelay = 0.045;
  let trueAudioSec = 10.0;
  let quantizedSec = 10.0;
  let perfMs = 1000;

  const ctx = {
    state: 'running',
    sampleRate: 48000,
    baseLatency: 0.01,
    outputLatency: outputDelay,
    get currentTime() { return quantizedSec; },
    getOutputTimestamp() {
      return { contextTime: Math.max(0, quantizedSec - outputDelay), performanceTime: perfMs };
    },
  };

  setPerfMs(perfMs);
  const startAudioTime = 10.0;
  const st = VC.create(ctx, startAudioTime);

  // Simulate 120Hz display with coarse 25ms audio quantum plateaus
  const frameMs = 1000 / 120;
  const steps = [];
  let prev = 0;
  for (let i = 1; i <= 240; i++) {
    perfMs += frameMs;
    setPerfMs(perfMs);
    trueAudioSec += frameMs * 0.001;
    // Quantize audio clock in 25ms plateaus (worst-case Linux/WebKit behavior)
    quantizedSec = Math.floor(trueAudioSec / 0.025) * 0.025;
    const pos = VC.stepAudible(st, ctx, startAudioTime, perfMs);
    const delta = pos - prev;
    assert.ok(delta >= -1e-9, `stepAudible must never snap backward (frame ${i}, delta=${delta})`);
    if (i > 20) {
      steps.push(delta);
      const audibleTarget = Math.max(0, (trueAudioSec - outputDelay) - startAudioTime);
      const err = Math.abs(pos - audibleTarget);
      assert.ok(err < 0.035, `stepAudible stays locked to speaker audible time (frame ${i}, err=${(err * 1000).toFixed(1)}ms)`);
    }
    prev = pos;
  }

  const maxStep = Math.max(...steps);
  const minStep = Math.min(...steps);
  assert.ok(minStep > 0.004 && maxStep < 0.015, `120Hz steps stay silky smooth (min=${(minStep * 1000).toFixed(2)}ms, max=${(maxStep * 1000).toFixed(2)}ms)`);
});

test('__XenVisualClock: smoothTime() coalesces same-frame callers across Live Room decks to one exact instant', () => {
  const { VC, setPerfMs } = loadRuntimeHygiene();
  let audioSec = 40.0;
  let perfMs = 3000;
  const ctx = {
    state: 'running',
    sampleRate: 48000,
    baseLatency: 0.015,
    outputLatency: 0.03,
    get currentTime() { return audioSec; },
  };

  setPerfMs(perfMs);
  const t1 = VC.smoothTime(ctx, perfMs, { audible: true });
  // Second caller 0.1ms later in the same rAF frame (e.g. Bass Piano Roll after DJ Mix Stage)
  const t2 = VC.smoothTime(ctx, perfMs + 0.1, { audible: true });
  assert.equal(t1, t2, 'same-frame callers (<0.5ms) receive identical audio instant');

  // Advance 60 frames and verify strict monotonicity
  let last = t2;
  for (let i = 0; i < 60; i++) {
    perfMs += 16.6667;
    audioSec += 0.0166667;
    setPerfMs(perfMs);
    const next = VC.smoothTime(ctx, perfMs, { audible: true });
    assert.ok(next >= last, `smoothTime must be monotonic (frame ${i})`);
    last = next;
  }
  assert.ok(last - t1 > 0.9 && last - t1 < 1.1, 'smoothTime advances ~1.0s over 60 frames at 60Hz');
});

test('__XenAudioSafety: sanitizeBuffer repairs NaN/Infinity/overloads and getSafeDestination caches zero-makeup DC+WaveShaper chain', () => {
  const { Safety } = loadRuntimeHygiene();

  // 1) sanitizeBuffer
  const ch0 = new Float32Array([0.5, -0.8, NaN, Infinity, -Infinity, 3.2, -4.7, 0.0]);
  const fakeBuf = { numberOfChannels: 1, getChannelData: () => ch0 };
  const repaired = Safety.sanitizeBuffer(fakeBuf, 1.0);
  assert.equal(repaired, 5, 'repairs 3 non-finite samples + 2 out-of-range spikes');
  assert.deepEqual(Array.from(ch0), Array.from(new Float32Array([0.5, -0.8, 0, 0, 0, 1, -1, 0])));

  // 2) Safety curve math: exact unity <= 0.92, strictly bounded < 0.985 even at +/-4x (+12 dBFS)
  const curve = Safety.getSafetyCurve();
  assert.ok(curve instanceof Float32Array && curve.length === 4097);
  const sampleAt = (v) => {
    const u = Math.max(-1, Math.min(1, v / 4));
    const idx = Math.round(((u + 1) * 0.5) * (curve.length - 1));
    return curve[idx] * 4;
  };
  assert.ok(Math.abs(sampleAt(0.0)) < 1e-6, 'zero input stays zero');
  assert.ok(Math.abs(sampleAt(0.5) - 0.5) < 0.002, 'unity gain at 0.5');
  assert.ok(Math.abs(sampleAt(-0.88) - (-0.88)) < 0.002, 'unity gain at -0.88');
  assert.ok(sampleAt(4.0) > 0.95 && sampleAt(4.0) < 0.986, `soft ceiling bounds +4.0 overload (got ${sampleAt(4.0)})`);
  assert.ok(sampleAt(-4.0) < -0.95 && sampleAt(-4.0) > -0.986, `soft ceiling bounds -4.0 overload (got ${sampleAt(-4.0)})`);

  // 3) getSafeDestination builds once per AudioContext & falls back cleanly on minimal mocks
  let hpfCreated = 0;
  let shaperCreated = 0;
  let gainCreated = 0;
  const connections = [];
  const mkNode = (kind) => ({
    kind,
    frequency: { value: 0 },
    Q: { value: 0 },
    gain: { value: 1 },
    connect(target) { connections.push([kind, target.kind || 'destination']); },
  });
  const richCtx = {
    destination: { kind: 'destination' },
    createBiquadFilter() { hpfCreated++; return mkNode('hpf'); },
    createWaveShaper() { shaperCreated++; return mkNode('shaper'); },
    createGain() { gainCreated++; return mkNode(gainCreated === 1 ? 'pre' : 'post'); },
  };
  const d1 = Safety.getSafeDestination(richCtx);
  const d2 = Safety.getSafeDestination(richCtx);
  assert.equal(d1, d2, 'getSafeDestination is cached per AudioContext via WeakMap');
  assert.equal(d1.kind, 'hpf', 'entry node is the 12Hz DC-blocker highpass');
  assert.equal(d1.type, 'highpass');
  assert.equal(d1.frequency.value, 12);
  assert.equal(hpfCreated, 1);
  assert.equal(shaperCreated, 1);
  assert.equal(gainCreated, 2);
  assert.deepEqual(connections, [
    ['hpf', 'pre'],
    ['pre', 'shaper'],
    ['shaper', 'post'],
    ['post', 'destination'],
  ]);

  const minimalMockCtx = { destination: { kind: 'raw-dest' } };
  assert.equal(Safety.getSafeDestination(minimalMockCtx), minimalMockCtx.destination, 'graceful fallback for minimal mock contexts');
});

test('Playhead synchronization contracts across all Xensonar rooms', () => {
  // 1) Nodal live transport: rAF visual playhead loop decoupled from 25ms audio scheduler
  const nodal = read('src/nodal/08_melodic_live_transport.js');
  assert.match(nodal, /function tickVisualPlayhead\(rafTs\)/, 'Nodal runs dedicated rAF visual playhead loop');
  assert.match(nodal, /vc\.stepAudible\(vclk,\s*ctx,\s*startTime,\s*rafTs\)/, 'Nodal uses speaker-aligned stepAudible');
  assert.match(nodal, /vc\.invalidateAnchor\(vclk,\s*ctx,\s*startTime\)/, 'Nodal seek re-anchors visual clock cleanly');
  assert.match(nodal, /const cancelPlayheadRaf\s*=\s*\(\)\s*=>/, 'Nodal cancels rAF cleanly on stop/halt/dispose');

  // 2) Melodic Loop preview: seek anchor invalidation + speaker-aligned clock + safe destination
  const melodic = read('src/forge_and_melodic/04_render_cache_and_stems.js');
  assert.match(melodic, /current\.startTime\s*!==\s*__anchoredStartTime/, 'Melodic Loop detects seek startTime change and re-anchors __vclk');
  assert.match(melodic, /__vc\.invalidateAnchor\(__vclk,\s*current\.ctx,\s*current\.startTime\)/, 'Melodic Loop calls invalidateAnchor on seek');
  assert.match(melodic, /__vc\.stepAudible\(__vclk,\s*current\.ctx,\s*current\.startTime,\s*rafTs\)/, 'Melodic Loop uses stepAudible');
  assert.match(melodic, /__XenAudioSafety\?\.getSafeDestination\?\.\(t\)/, 'Melodic Loop routes preview output through __XenAudioSafety');

  // 3) Multitrack Engine: single session _vclkAnchor surviving loop-wrap segment pruning
  const mt = read('src/post-oct/032-xen-room-multitrack-dsp.js');
  assert.match(mt, /this\._vclkAnchor\s*=\s*s0\s*\?\s*s0\.t\s*:/, 'Multitrack anchors _vclk once per play session');
  assert.match(mt, /vc\.stepAudible\(this\._vclk,\s*this\.ctx,\s*this\._vclkAnchor,\s*rafMs\)/, 'Multitrack uses stepAudible');

  // 4) Recorder long PCM stream player: VSync clock + re-anchor + safe destination
  const rec = read('src/audio/03_recorder.js');
  assert.match(rec, /vc\.invalidateAnchor\(vclk,\s*ctx,\s*anchorCtxTime\)/, 'Long PCM stream player invalidates visual clock anchor on pump drift adjust');
  assert.match(rec, /vc\.stepAudible\(vclk,\s*ctx,\s*anchorCtxTime,\s*rafTs\)/, 'Long PCM stream player uses stepAudible');
  assert.match(rec, /__XenAudioSafety\?\.getSafeDestination\?\.\(ctx\)/, 'Long PCM stream player routes through __XenAudioSafety');

  // 5) Forge audio previews (g5e + I6e) & Wave Editor
  const forgePrev = read('src/app/forge/07_preview_cache_and_controls.js');
  assert.match(forgePrev, /__vc\.stepAudible\(__vclk,\s*l,\s*this\.startTime,\s*rafMs\)/, 'g5e buffer preview uses stepAudible');
  assert.match(forgePrev, /__rfVc\.stepAudible\(__rfVclk,\s*r,\s*x,\s*rafMs\)/, 'g5e root-follow preview uses stepAudible');
  assert.match(forgePrev, /__XenAudioSafety\?\.getSafeDestination/, 'g5e preview routes through __XenAudioSafety');

  const rawPrev = read('src/forge/editor/07_composition_and_preview_ui.js') + '\n' + read('src/forge/editor/07b_preview_controls_and_panels.js');
  assert.match(rawPrev, /vc\.stepAudible\s*\|\|\s*vc\.step/, 'I6e raw preview uses stepAudible');
  assert.match(rawPrev, /__XenAudioSafety\?\.getSafeDestination\?\.\(a\)/, 'I6e raw preview routes through __XenAudioSafety');

  const waveTransport = read('src/post-oct/015d-xen-wave-ui-fx-and-transport-w01.js');
  assert.match(waveTransport, /vc\.stepAudible/, 'Wave Editor playhead uses stepAudible');

  const waveTransfer = read('src/post-oct/015d-xen-wave-ui-transfer-and-analysis-w01.js');
  assert.match(waveTransfer, /__XenAudioSafety\?\.getSafeDestination/, 'Wave Editor preview routes through __XenAudioSafety');

  const labRaw = require('./helpers/load_section.cjs').readLabRoom();
  assert.match(labRaw, /const H\s*=\s*Math\.round\(pA\(absSec,\s*src\.durationSec,\s*B\)\)/, 'Lab overview playhead snaps X to integer pixels');
  assert.match(labRaw, /const H\s*=\s*Math\.round\(\(\(absSec\s*-\s*vp\.startSec\)\s*\/\s*Math\.max\(1e-4,\s*vp\.durationSec\)\)\s*\*\s*B\)/, 'Lab detail playhead snaps X to integer pixels');

  // 6) Live Room unified VSync clock & tempo-ramp parity across DJ Mix Stage, Bass, Drums, Material Track, RFL
  const livePhase = require('./helpers/load_section.cjs').readVoiceAndRfl();
  assert.match(livePhase, /vc\.smoothTime\(row\.ctx,\s*rafMs,\s*\{\s*audible:\s*true\s*\}\)/, 'Material Track live phase uses speaker-aligned smoothTime');
  assert.match(livePhase, /vc\.smoothTime\(cur\.ctx,\s*rafMs,\s*\{\s*audible:\s*true\s*\}\)/, 'RFL live phase uses speaker-aligned smoothTime');

  const djStage = require('./helpers/load_section.cjs').readDjMixStage();
  assert.match(djStage, /vc\.smoothTime\(ctx,\s*rafMs,\s*\{\s*audible:\s*true\s*\}\)/, 'DJ Mix Stage uses speaker-aligned smoothTime');
  assert.match(djStage, /snapPx\(/, 'DJ Mix Stage snaps needle & rail cursor to physical pixels');

  const bassEd = read('src/runtime/instrument/12_rhythm_and_bass_editor.js') + '\n' + read('src/runtime/instrument/12b_bass_editor_and_panels.js');
  assert.match(bassEd, /vc\.smoothTime\(ctx,\s*nowPerf,\s*\{\s*audible:\s*true\s*\}\)/, 'Bass Piano Roll playhead uses speaker-aligned smoothTime');
  assert.match(bassEd, /__XenLiveTempo\.mapped\?\.\(\)/, 'Bass Piano Roll playhead has live tempo-ramp parity');
  assert.match(bassEd, /snapPx\(/, 'Bass Piano Roll playhead snaps transform to physical pixels');

  const drumSel = read('src/rhythm/05_canonical_selection.js');
  assert.match(drumSel, /readMainTick\(rafTs\)/, 'Drum Machine readMainTick accepts rAF timestamp');
  assert.match(drumSel, /vc\.smoothTime\(ctx,\s*rafTs,\s*\{\s*audible:\s*true\s*\}\)/, 'Drum Machine readMainTick uses speaker-aligned smoothTime');
  assert.match(drumSel, /lt\.mapped\(\)/, 'Drum Machine readMainTick has live tempo-ramp parity');

  const drumGrid = read('src/rhythm/01_compact_drum_grid.js');
  assert.match(drumGrid, /readMainTick\(rafTs\)/, 'Compact drum grid passes rAF timestamp to readMainTick');
});

test('International English UI hygiene: residual German strings cleaned across Forge & Melodic Loop', () => {
  const checks = [
    ['src/rooms/02b_lab_spectral_canvas_and_tools.js', '⊖ RADIEREN'],
    ['src/rooms/02b2_lab_canvas_viewport_and_renderer.js', '⊖ RADIEREN'],
    ['src/rooms/05_canonical_melodic_composer_and_canvas.js', 'Rolle (Material)'],
    ['src/rooms/05b_canonical_melodic_canvas_and_editor.js', 'Rolle (Material)'],
    ['src/rooms/05_canonical_melodic_composer_and_canvas.js', 'Rohquelle an Xensonar senden'],
    ['src/rooms/05b_canonical_melodic_canvas_and_editor.js', 'Rohquelle an Xensonar senden'],
    ['src/rooms/05_canonical_melodic_composer_and_canvas.js', 'Rasterstufe exakt gesetzt'],
    ['src/rooms/05b_canonical_melodic_canvas_and_editor.js', 'Rasterstufe exakt gesetzt'],
    ['src/rooms/05_canonical_melodic_composer_and_canvas.js', 'im Melodic Loop genutzt'],
    ['src/rooms/05b_canonical_melodic_canvas_and_editor.js', 'im Melodic Loop genutzt'],
    ['src/rooms/03_canonical_melodic_samples_and_export.js', 'Spurvorschau beendet'],
    ['src/rooms/03_canonical_melodic_samples_and_export.js', 'Starte Clip-Vorschau'],
    ['src/forge_and_melodic/04_render_cache_and_stems.js', 'Melodic-Loop-Renderer liefert'],
    ['src/forge/editor/07_composition_and_preview_ui.js', 'zerstreut als experimentelle Rasterprojektion'],
  ];
  for (const [file, forbidden] of checks) {
    assert.equal(read(file).includes(forbidden), false, `${file} must not contain residual German string "${forbidden}"`);
  }
});
