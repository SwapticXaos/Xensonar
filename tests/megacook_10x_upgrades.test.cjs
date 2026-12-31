'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('MegaCook Wave 3: DrumVoices single-voice multi-out fanout writes bit-identical main/echo and scaled hall in 1 voice', () => {
  const src = read('src/audio/07b_live_voice_host.js');
  const start = src.indexOf('function __xenVoiceHostModule(){');
  const end = src.indexOf('const __XenLiveVoiceHost=', start);
  assert.ok(start >= 0 && end > start, '__xenVoiceHostModule not found in 07b_live_voice_host.js');

  const registered = new Map();
  let currentFrame = 0;
  class FakeAudioWorkletProcessor {
    constructor() {
      this.port = {
        onmessage: null,
        postMessage: () => {}
      };
    }
  }
  const sandbox = {
    AudioWorkletProcessor: FakeAudioWorkletProcessor,
    registerProcessor: (name, cls) => registered.set(name, cls),
    sampleRate: 48000,
    Math, Number, Array, Float32Array, Map, Infinity, Object
  };
  Object.defineProperty(sandbox, 'currentFrame', { get: () => currentFrame });
  vm.runInNewContext(src.slice(start, end) + '; __xenVoiceHostModule();', sandbox);

  const DrumVoices = registered.get('xen-drum-voices');
  assert.ok(DrumVoices, 'xen-drum-voices processor must be registered');
  const proc = new DrumVoices({ numberOfOutputs: 4 });

  // Load a stereo test buffer
  const Lbuf = new Float32Array(256);
  const Rbuf = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    Lbuf[i] = Math.sin(i * 0.13) * 0.8;
    Rbuf[i] = Math.cos(i * 0.19) * 0.6;
  }
  proc.port.onmessage({ data: { t: 'buf', id: 1, ch: [Lbuf, Rbuf] } });

  // Trigger ONE hit with main=0, echo=1, hall=2, hallGain=0.35
  proc.port.onmessage({
    data: { t: 'hit', b: 1, o: 0, eo: 1, ho: 2, hg: 0.35, s: 0, p: -0.25 }
  });
  assert.equal(proc.voices.length, 1, 'fanout must allocate only 1 active voice instead of 3');

  const mkOut = () => [new Float32Array(128), new Float32Array(128)];
  const outputs = [mkOut(), mkOut(), mkOut(), mkOut()];
  proc.process([], outputs);

  let energy = 0;
  for (let k = 0; k < 128; k++) {
    energy += Math.abs(outputs[0][0][k]) + Math.abs(outputs[0][1][k]);
    // Echo bus (out 1) must be bit-identical to main bus (out 0)
    assert.equal(outputs[1][0][k], outputs[0][0][k], `echo L mismatch at ${k}`);
    assert.equal(outputs[1][1][k], outputs[0][1][k], `echo R mismatch at ${k}`);
    // Hall bus (out 2) must equal Math.fround(main * Math.fround(0.35))
    assert.equal(outputs[2][0][k], Math.fround(outputs[0][0][k] * Math.fround(0.35)), `hall L mismatch at ${k}`);
    assert.equal(outputs[2][1][k], Math.fround(outputs[0][1][k] * Math.fround(0.35)), `hall R mismatch at ${k}`);
    // Unused bus (out 3) stays zero
    assert.equal(outputs[3][0][k], 0);
    assert.equal(outputs[3][1][k], 0);
  }
  assert.ok(energy > 5, 'main bus must produce audible energy');

  // Verify null/false/negative eo/ho never alias output 0
  const proc2 = new DrumVoices({ numberOfOutputs: 4 });
  proc2.port.onmessage({ data: { t: 'buf', id: 1, ch: [Lbuf, Rbuf] } });
  proc2.port.onmessage({ data: { t: 'hit', b: 1, o: 1, eo: null, ho: false, hg: 0.5, s: 0, p: 0 } });
  const outputs2 = [mkOut(), mkOut(), mkOut(), mkOut()];
  proc2.process([], outputs2);
  for (let k = 0; k < 128; k++) {
    assert.equal(outputs2[0][0][k], 0, 'null eo must NOT leak into output 0');
    assert.equal(outputs2[2][0][k], 0, 'false ho must NOT leak into output 2');
  }
});

test('MegaCook Wave 3: O(1) CPe.resolveBuckets matches full-scan rfe across multi-bar grids and micro-offsets', () => {
  const src = read('src/rhythm/04b_drum_step_probability_and_scheduler.js');
  const cpeIdx = src.indexOf('function CPe(');
  const kpeMatch = cpeIdx >= 0 ? src.slice(cpeIdx).match(/const\s+kPe\s*=\s*CPe\(\)/) : null;
  const kpeIdx = kpeMatch ? cpeIdx + kpeMatch.index : -1;
  assert.ok(cpeIdx >= 0 && kpeIdx > cpeIdx, 'CPe definition not found');

  const events = [
    { laneId: 'kick', stepIndex: 0, startRatio: 0.0 },
    { laneId: 'kick', stepIndex: 4, startRatio: 0.125 },
    { laneId: 'snare', stepIndex: 8, startRatio: 0.251 },
    { laneId: 'hatClosed', stepIndex: 31, startRatio: 0.999 },
    { laneId: 'perc', stepIndex: 0, startRatio: -0.001 }, // wraps into last step bucket
    { laneId: 'clap', stepIndex: 16, startRatio: 0.5 }
  ];
  const sandbox = {
    WeakMap, Array, Math,
    RPe: (entry, laneSettings) => ({ entry, laneSettings }),
    jT: (cfg) => ({ cfg, events }),
    GT: (prog, fn) => prog.events.forEach(fn)
  };
  vm.runInNewContext(src.slice(cpeIdx, kpeIdx) + '; this.CPe = CPe;', sandbox);

  const cache = sandbox.CPe();
  const entry = { bars: 2, id: 'p1' };
  const laneSettings = { kick: { level: 1 } };
  const totalSteps = 32;
  const compiled = cache.resolveBuckets(entry, laneSettings, totalSteps);
  assert.equal(compiled.buckets.length, totalSteps);

  // Compare every step bucket against classic rfe window filter
  const rfeMatch = (step) => {
    const start = step / totalSteps;
    const end = (step + 1) / totalSteps;
    return events
      .map(ev => ({ ...ev, startRatio: (ev.startRatio % 1 + 1) % 1 }))
      .filter(ev => ev.startRatio >= start && ev.startRatio < end);
  };
  for (let s = 0; s < totalSteps; s++) {
    assert.deepEqual(JSON.parse(JSON.stringify(compiled.buckets[s])), rfeMatch(s), `bucket mismatch at step ${s}`);
  }
  // Second call must hit cache (0 extra misses)
  const beforeStats = cache.stats();
  const compiled2 = cache.resolveBuckets(entry, laneSettings, totalSteps);
  assert.strictEqual(compiled2, compiled);
  assert.equal(cache.stats().hits, beforeStats.hits + 1);
  assert.equal(cache.stats().misses, beforeStats.misses);
});

test('MegaCook Wave 3: Desktop COI+SAB fast path unlocks tight __entLeadFrames while preserving browser default', () => {
  const src = read('src/01_app_runtime.js');
  const idx = src.indexOf('function __entLeadFrames(');
  const end = src.indexOf('function __entTargetFrame(', idx);
  assert.ok(idx >= 0 && end > idx);

  // Browser default
  const sbBrowser = { Math, globalThis: {} };
  vm.runInNewContext(src.slice(idx, end) + '; this.fn = __entLeadFrames;', sbBrowser);
  assert.equal(sbBrowser.fn({ sampleRate: 48000 }), 256);

  // Desktop Chromium COI+SAB fast path
  const sbDesk = {
    Math,
    SharedArrayBuffer,
    globalThis: { __XenDesktop: { isDesktop: true }, crossOriginIsolated: true, SharedArrayBuffer }
  };
  vm.runInNewContext(src.slice(idx, end) + '; this.fn = __entLeadFrames;', sbDesk);
  assert.equal(sbDesk.fn({ sampleRate: 48000 }), 192);
});

test('MegaCook Wave 3: Magic-byte detection routes untagged lossless/OGG buffers to Desktop C++20 decodeAudio', async () => {
  const src = read('src/audio/00_dsp_primitives.js');
  assert.match(src, /tag\s*===\s*["']RIFF["']\s*\|\|\s*tag\s*===\s*["']RF64["']\s*\|\|\s*tag\s*===\s*["']fLaC["']\s*\|\|\s*tag\s*===\s*["']FORM["']\s*\|\|\s*tag\s*===\s*["']OggS["']/);

  const flacSpool = read('src/audio/03c_flac_stream_spool.js');
  assert.match(flacSpool, /__xenTryNativeFlacEncode/);
  assert.match(flacSpool, /storage:\s*['"]native-cpp-libflac['"]/);
});

test('MegaCook Waves 1-2: Spectral Forge, Spectral Paint, Root REe, Playing Field, Nodal & XenPolar 10x contracts', () => {
  const lab = require('./helpers/load_section.cjs').readLabRoom();
  assert.match(lab, /needsVisibility\s*\?\s*be\.renderVersion\s*:\s*0/, 'r4e must not subscribe to renderVersion in Hear/Legacy modes');
  assert.match(lab, /function\s+_5e\([\s\S]{0,80}?\)\s*\{\s*const\s+ref\s*=\s*P\.useRef\(\s*null\s*\);[\s\S]{0,420}pe\.subscribe\(\s*apply\s*\)/, '_5e must update playhead via DOM ref + pe.subscribe rather than React state');
  assert.match(lab, /function __F3564CarrierMiniature[\s\S]{0,4500}pe\.subscribe/, '__F3564CarrierMiniature must use throttled pe.subscribe');
  assert.doesNotMatch(lab.slice(lab.indexOf('function __xenDrawTaktPreview'), lab.indexOf('function __xenDrawTaktPreview') + 1200), /shadowBlur\s*=/, '__xenDrawTaktPreview must not use shadowBlur');

  const preview = read('src/app/forge/07_preview_cache_and_controls.js');
  assert.match(preview, /_kBLut/, '__F33NativeFrame must use precomputed 256-entry LUT');
  assert.match(preview, /__f33Scratch/, '__F33NativeFrame must reuse cached scratch ImageData');

  const spaint = require('./helpers/load_section.cjs').readSpaintMain();
  const spaintStrokeTs = read('src/ts/wave/spectralPaintStrokeAndOverlay.ts');
  assert.match(spaintStrokeTs, /new Float32Array\(256\)[\s\S]{0,120}Math\.pow\(10,\s*i\s*\/\s*20\)/, 'liveImage TS kernel must precompute 256-entry power-of-10 LUT');
  assert.match(spaint, /renderLiveSpectrogramStrip/, 'liveImage must delegate to renderLiveSpectrogramStrip');
  assert.match(spaint, /_visScratch/, 'updateVis must reuse scratch ImageData');
  const renderStart = spaint.indexOf('\n renderNow(){');
  const nativeDecision = spaint.indexOf('const useNative=this.canUseNativeMorph(s,liveFields,engine,donorCfg);', renderStart);
  const nativeBranch = spaint.indexOf('if(useNative){', nativeDecision);
  const cloneStart = spaint.indexOf('const runJsFallback=()=>{', renderStart);
  const fieldsCopy = spaint.indexOf('cloned[name]=arr.map(f=>f.slice())', cloneStart);
  const cloneEnd = spaint.indexOf('\n  };', cloneStart);
  assert.ok(renderStart >= 0 && nativeDecision > renderStart && nativeDecision < cloneStart &&
    fieldsCopy > cloneStart && cloneEnd > fieldsCopy && nativeBranch > cloneEnd,
    'renderNow must select the native path before preparing JS field copies and keep copies inside the fallback');

  const waveUi = require('./helpers/load_section.cjs').readWaveUiMain();
  assert.match(waveUi, /cachedCanvasRect\(canvas\)\s*\{/, 'wave-ui must cache canvas bounding rect');
  assert.doesNotMatch(waveUi.slice(waveUi.indexOf('function drawStereo'), waveUi.indexOf('function drawStereo') + 1500), /shadowBlur/, 'drawStereo must not use shadowBlur');

  const shell = read('src/app/forge/01_room_shell.js');
  assert.match(shell, /__xenRouteSyncSigRef/, 'Root REe must guard route sync effect by signature');

  const avalanche = read('src/audio/avalanche.js');
  assert.match(avalanche, /__xenGetCachedRect\(stage\)/, 'avalanche pointerdown must use cached rect');

  const bassRack = require('./helpers/load_section.cjs').readBassAndRack();
  assert.match(bassRack, /scaleX\(/, '__xenBassDuckPanel must use GPU transform scaleX');
  const dueM = bassRack.match(/const\s+onCanvasMouseDown\s*=/);
  const dueIdx = dueM ? dueM.index : -1;
  if (dueIdx >= 0) {
    const dueSlice = bassRack.slice(dueIdx, dueIdx + 600);
    assert.ok(dueSlice.indexOf('spawnNexusRipple') < dueSlice.indexOf('blur()'), 'Playing field mousedown must be audio-first before blur()');
  }

  const nodal = read('src/rooms/nodal.js');
  assert.match(nodal, /ResizeObserver/, 'NodalAuditionSpectrum must use ResizeObserver instead of per-frame getBoundingClientRect');
  assert.match(nodal, /Int32Array\(64\)/, 'NodalAuditionSpectrum must precompute log-bin ranges');

  const polar = read('src/post-oct/035-xen-room-xenpolar.js');
  assert.match(polar, /getAgentGlowSprite/, 'XenPolar drawAgents must use pre-baked glow sprite cache instead of shadowBlur');
  assert.match(polar, /_gridCacheCanvas/, 'XenPolar must cache static grid on offscreen canvas');

  // Forge zero-churn brush drag contracts
  assert.match(lab, /function\s+__ForgeHeaderPitch\(\)\s*\{[\s\S]{0,1200}store\.subscribe\(\s*apply\s*\)/, '__ForgeHeaderPitch must update DOM refs directly without React commits on pointermove');
  assert.match(lab, /function\s+__ForgeBottomStatus\(\)\s*\{[\s\S]{0,1500}store\.subscribe\(\s*apply\s*\)/, '__ForgeBottomStatus must update DOM ref directly without React commits');
  const forgeState = read('src/app/forge/05_forge_state_and_analysis.js');
  assert.match(forgeState, /stop\(\)\s*\{\s*const\s+idlePhase\s*=\s*e\.model\s*\?\s*"ready"\s*:\s*"missing"\s*,\s*idleProg\s*=\s*e\.preparedFigureKey\s*\?\s*1\s*:\s*0;\s*if\s*\(\s*!pending\s*&&\s*!a/, 'Vt.stop() must be a no-op when already idle');
  const previewUi = read('src/forge/editor/07_composition_and_preview_ui.js') + '\n' + read('src/forge/editor/07b_preview_controls_and_panels.js');
  assert.match(previewUi, /__setDebouncedRev/, 'Forge transport UI must debounce renderVersion during brush strokes');
  assert.match(previewUi, /__transportRef\.current\s*=/, '__ForgeTransportAccess.attach must stay ref-stable');
});
