'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function makeSandbox(extra = {}) {
  const ctx = {
    console,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    Promise,
    Error,
    TypeError,
    RangeError,
    Float32Array,
    Float64Array,
    Int16Array,
    Int32Array,
    Uint8Array,
    Uint16Array,
    Uint32Array,
    ArrayBuffer,
    DataView,
    JSON,
    setTimeout,
    clearTimeout,
    ...extra,
  };
  ctx.globalThis = ctx;
  ctx.self = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  return ctx;
}

test('__XenFFT.hann supports periodic0, midpoint-periodic, and symmetric with separate cache keys', () => {
  const ctx = makeSandbox();
  vm.runInContext(read('src/audio/00_dsp_primitives.js'), ctx, { filename: '00_dsp_primitives.js' });
  const { hann } = ctx.__XenFFT;

  const sym = hann(64, false);
  const mid = hann(64, true);
  const p0 = hann(64, 'periodic0');

  assert.equal(sym.length, 64);
  assert.equal(mid.length, 64);
  assert.equal(p0.length, 64);
  assert.notStrictEqual(sym, mid);
  assert.notStrictEqual(sym, p0);
  assert.notStrictEqual(mid, p0);
  assert.strictEqual(hann(64, 'periodic0'), p0, 'periodic0 window is cached');

  const TAU = Math.PI * 2;
  for (let i = 0; i < 64; i++) {
    assert.ok(Math.abs(p0[i] - (0.5 - 0.5 * Math.cos(TAU * i / 64))) < 1e-15);
    assert.ok(Math.abs(sym[i] - (0.5 - 0.5 * Math.cos(TAU * i / 63))) < 1e-15);
    assert.ok(Math.abs(mid[i] - (0.5 - 0.5 * Math.cos(TAU * (i + 0.5) / 64))) < 1e-15);
  }
  assert.match(ctx.__XenFFT.workerSource(), /periodic\s*===\s*['"]periodic0['"]/, 'workerSource exports periodic0 Hann support');
});

test('Extract Structure delegates FFT and Hann exclusively to canonical __XenFFT on main thread and worker', () => {
  const sr = 24000;
  const len = 8192;
  const target = new Float32Array(len);
  const bp = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    target[i] = 0.5 * Math.sin(2 * Math.PI * 220 * i / sr) + 0.25 * Math.sin(2 * Math.PI * 440 * i / sr);
    bp[i] = 0.6 * Math.sin(2 * Math.PI * 330 * i / sr) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 3 * i / sr));
  }

  let fftCalls = 0;
  let hannCalls = 0;
  const ctxWithFft = makeSandbox();
  vm.runInContext(read('src/audio/00_dsp_primitives.js'), ctxWithFft, { filename: '00_dsp_primitives.js' });
  const realFft = ctxWithFft.__XenFFT;
  ctxWithFft.__XenFFT = Object.freeze({
    ...realFft,
    fft(re, im, inv, norm) { fftCalls++; return realFft.fft(re, im, inv, norm); },
    hann(n, mode) { hannCalls++; return realFft.hann(n, mode); },
  });
  vm.runInContext(read('src/post-oct/015c-xen-wave-structure-w01.js'), ctxWithFft, { filename: '015c-xen-wave-structure-w01.js' });

  const opts = { engine: 'spectral', mode: 'crossbreed', structure: 0.7, harmony: 0.5, mix: 1 };
  const resWithFft = ctxWithFft.__XenWaveStructureDSP.renderStructure([target.slice()], [bp.slice()], sr, opts);
  assert.ok(fftCalls > 0, 'Extract Structure must delegate FFT calls to __XenFFT');
  assert.ok(hannCalls > 0, 'Extract Structure must delegate Hann windows to __XenFFT');

  // Worker prelude carries canonical __XenFFT and reproduces bit-identical output
  const workerCtx = makeSandbox();
  vm.runInContext(ctxWithFft.__XenWaveStructureDSP.workerSource(), workerCtx, { filename: 'structure-worker.js' });
  assert.ok(workerCtx.__XenFFT && typeof workerCtx.__XenFFT.fft === 'function', 'workerSource injects canonical __XenFFT');
  const resWorker = workerCtx.__XenWaveStructureDSP.factory().renderStructure([target.slice()], [bp.slice()], sr, opts);

  assert.equal(resWithFft.channels[0].length, resWorker.channels[0].length);
  let maxDiff = 0;
  for (let i = 0; i < resWithFft.channels[0].length; i++) {
    const d = Math.abs(resWithFft.channels[0][i] - resWorker.channels[0][i]);
    if (d > maxDiff) maxDiff = d;
    assert.ok(Number.isFinite(resWithFft.channels[0][i]));
  }
  assert.ok(maxDiff < 1e-12, `worker __XenFFT output matches main thread (maxDiff=${maxDiff})`);
});

test('XS-Stretch delegates FFT to __XenFFT, injects __XenFFT into worker, and spawns via __XenWorker.spawn', async () => {
  const sr = 24000;
  const len = 4096;
  const sig = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    sig[i] = 0.5 * Math.sin(2 * Math.PI * 261.63 * i / sr) + 0.2 * Math.sin(2 * Math.PI * 523.25 * i / sr);
  }

  let fftCalls = 0;
  const ctx = makeSandbox();
  vm.runInContext(read('src/audio/00_dsp_primitives.js'), ctx, { filename: '00_dsp_primitives.js' });
  const realFft = ctx.__XenFFT;
  ctx.__XenFFT = Object.freeze({
    ...realFft,
    fft(re, im, inv, norm) { fftCalls++; return realFft.fft(re, im, inv, norm); },
  });
  vm.runInContext(read('src/post-oct/015c-xen-stretch-w01.js'), ctx, { filename: '015c-xen-stretch-w01.js' });

  const out = ctx.__XenStretch.stretch([sig.slice()], sr, { time: 1.25, pitch: 1.0, transients: true });
  assert.ok(fftCalls > 0, 'XS-Stretch must delegate FFT calls to __XenFFT');
  assert.ok(out.channels[0].length > len, 'time stretch 1.25 expands output');

  const identity = ctx.__XenStretch.stretch([sig.slice()], sr, { time: 1.0, pitch: 1.0 });
  let maxErr = 0;
  for (let i = 0; i < len; i++) {
    const err = Math.abs(identity.channels[0][i] - sig[i]);
    if (err > maxErr) maxErr = err;
  }
  assert.ok(maxErr < 1e-6, `identity stretch preserves signal (maxErr=${maxErr})`);

  let spawnedCode = '';
  let spawnedName = '';
  let disposed = false;
  ctx.__XenWorker = {
    spawn(code, options) {
      spawnedCode = code;
      spawnedName = options?.name || '';
      const w = {
        onmessage: null,
        onerror: null,
        postMessage(data) {
          queueMicrotask(() => {
            const wCtx = makeSandbox({
              postMessage(msg) { w.onmessage?.({ data: msg }); },
            });
            vm.runInContext(code, wCtx, { filename: 'stretch-worker-test.js' });
            wCtx.onmessage({ data });
          });
        },
        terminate() { disposed = true; },
      };
      return { worker: w, url: 'blob:stretch', revoke() {}, dispose() { disposed = true; } };
    },
  };

  const asyncRes = await ctx.__XenStretchAsync([sig.slice()], sr, { time: 1.1, pitch: 1.0, forceJS: true });
  assert.equal(asyncRes.engine, 'js-worker');
  assert.equal(spawnedName, 'xensonar-stretch');
  assert.ok(spawnedCode.includes('__XenFFT'), 'XS-Stretch worker receives canonical __XenFFT prelude');
  assert.equal(disposed, true, 'XS-Stretch worker is cleanly disposed after completion');
  assert.ok(asyncRes.channels[0].length > len);
});

test('Spectral WASM pilot delegates makeHannSymmetric to __XenFFT.hann', () => {
  let hannCalls = 0;
  const ctx = makeSandbox();
  vm.runInContext(read('src/audio/00_dsp_primitives.js'), ctx, { filename: '00_dsp_primitives.js' });
  const realFft = ctx.__XenFFT;
  ctx.__XenFFT = Object.freeze({
    ...realFft,
    hann(n, mode) { hannCalls++; return realFft.hann(n, mode); },
  });
  vm.runInContext(read('src/post-oct/015d-xen-wave-spectral-wasm-pilot.js'), ctx, { filename: '015d-xen-wave-spectral-wasm-pilot.js' });

  const pcmLen = 4096;
  const ab = new ArrayBuffer(64 + pcmLen * 4);
  const u8 = new Uint8Array(ab);
  u8[0] = 0x58; u8[1] = 0x53; u8[2] = 0x50; u8[3] = 0x43; // 'XSPC'
  const dv = new DataView(ab);
  dv.setUint32(4, 1, true);      // version
  dv.setUint32(8, 0, true);      // flags (unpacked)
  dv.setUint32(12, 1, true);     // channels
  dv.setUint32(16, 1024, true);  // fftSize
  dv.setFloat64(20, 48000, true);// sampleRate
  dv.setInt32(28, 0, true);      // pcmOffset
  dv.setInt32(32, pcmLen, true); // pcmLen
  dv.setInt32(36, 0, true);      // start
  dv.setInt32(40, pcmLen, true); // span
  dv.setUint32(44, 16, true);    // width
  dv.setUint32(48, 32, true);    // height
  dv.setUint32(52, 32, true);    // laneH
  dv.setFloat32(56, 0, true);    // vlo
  dv.setFloat32(60, 1, true);    // vhi
  const pcm = new Float32Array(ab, 64, pcmLen);
  for (let i = 0; i < pcmLen; i++) pcm[i] = Math.sin(2 * Math.PI * 440 * i / 48000);

  const res = ctx.__XenSpectralWasmPilot.renderXspcV1(ab, { engine: 'js' });
  assert.equal(res.ok, true);
  assert.ok(hannCalls > 0, 'Spectral WASM pilot delegates symmetric Hann window to __XenFFT.hann');
});

test('Centralized worker spawning & Wave Editor shared runCoreWorkerJob contracts', () => {
  const waveUi = require('./helpers/load_section.cjs').readWaveUiMain();
  assert.match(waveUi, /runCoreWorkerJob\s*\(/, 'Wave Editor defines shared runCoreWorkerJob');
  assert.match(waveUi, /renderDetailRepair[\s\S]{0,600}this\.runCoreWorkerJob\(/, 'renderDetailRepair routes through runCoreWorkerJob');
  assert.match(waveUi, /renderStructureTransfer[\s\S]{0,600}this\.runCoreWorkerJob\(/, 'renderStructureTransfer routes through runCoreWorkerJob');

  const eqCore = read('src/quickrack/equalizer/eq-core.js');
  assert.match(eqCore, /__XenWorker\?\.spawn/, 'Equalizer fit worker routes through __XenWorker.spawn');

  const appRuntime = read('src/01_app_runtime.js');
  assert.match(appRuntime, /__XenWorker\.spawn\(\s*src\s*,\s*\{\s*name:\s*['"]xensonar-record-put['"]\s*\}\s*\)/, 'IndexedDB put worker routes through __XenWorker.spawn');

  const lab = require('./helpers/load_section.cjs').readLabRoom();
  assert.match(lab, /__XenWorker\?\.trackUrl\?\.\(scriptURL\)/, 'ForgeVoices worker URL tracked via __XenWorker.trackUrl');
  assert.match(lab, /__XenWorker\.spawn\(\s*code\s*,\s*\{\s*name:\s*['"]forge-pcm-view['"]\s*\}\s*\)/, 'Forge PCM measurement worker routes through __XenWorker.spawn');
});
