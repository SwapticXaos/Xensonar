'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createDecodeContext(targetSr, decodeHandler) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Resources/native_audio_shim.js'), 'utf8');
  class FakeAudioBuffer {
    constructor({ numberOfChannels, length, sampleRate }) {
      this.numberOfChannels = numberOfChannels;
      this.length = length;
      this.sampleRate = sampleRate;
      this.duration = length / sampleRate;
      this._ch = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    }
    getChannelData(c) { return this._ch[c]; }
  }
  const sandbox = {
    Math, Date, Number, Array, Object, Map, Set, Promise, JSON, Error, TypeError, RangeError,
    Float32Array, Uint8Array, Int16Array, ArrayBuffer, DataView,
    EventTarget, Event, MessageEvent,
    DOMException,
    AudioBuffer: FakeAudioBuffer,
    performance: { now: () => 0 },
    setTimeout, clearTimeout,
    queueMicrotask,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    __xenNativeAudioAutoInstall: false,
    __xenNativeAudioTransport: {
      open: (_cid, o) => ({ sampleRate: o.sampleRate || targetSr, autoStart: false, worklets: true }),
      post: () => {},
      upload: () => {},
      close: () => {},
    },
    __XenDesktop: {
      isDesktop: true,
      decodeAudio: decodeHandler,
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'native_audio_shim.js' });
  return new sandbox.__xenNativeAudioShim.NativeAudioContext({ sampleRate: targetSr });
}

function measureToneAmplitudeDb(samples, sampleRate, freqHz, skipEdges = 256) {
  const start = Math.min(skipEdges, Math.floor(samples.length / 4));
  const end = Math.max(start + 1, samples.length - start);
  const N = end - start;
  let re = 0, im = 0, winSum = 0;
  for (let i = 0; i < N; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
    const s = samples[start + i] * w;
    const ph = (2 * Math.PI * freqHz * (start + i)) / sampleRate;
    re += s * Math.cos(ph);
    im += s * Math.sin(ph);
    winSum += w;
  }
  const amp = (2 * Math.hypot(re, im)) / Math.max(1e-12, winSum);
  return 20 * Math.log10(Math.max(1e-12, amp));
}

test('P06c: 96 kHz -> 48 kHz downsampling suppresses 30 kHz alias (>= 60 dB at 18 kHz) and preserves 1 kHz (< 0.1 dB)', async () => {
  const srcSr = 96000, dstSr = 48000;
  const frames = 9600; // 0.1 s
  const sine30k = new Float32Array(frames);
  const sine1k = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    sine30k[i] = Math.sin((2 * Math.PI * 30000 * i) / srcSr);
    sine1k[i] = Math.sin((2 * Math.PI * 1000 * i) / srcSr);
  }
  const ctx = createDecodeContext(dstSr, async () => ({
    channels: [sine30k, sine1k],
    sampleRate: srcSr,
    frames,
    format: 'WAV',
    engine: 'native-cpp',
  }));
  const abuf = await ctx.decodeAudioData(new Uint8Array(32).buffer);
  assert.equal(abuf.sampleRate, dstSr);
  assert.equal(abuf.length, 4800);

  const alias18kDb = measureToneAmplitudeDb(abuf.getChannelData(0), dstSr, 18000);
  const pass1kDb = measureToneAmplitudeDb(abuf.getChannelData(1), dstSr, 1000);
  assert.ok(alias18kDb <= -60, `Expected >= 60 dB suppression of 18 kHz alias from 30 kHz tone, got ${alias18kDb.toFixed(2)} dB`);
  assert.ok(Math.abs(pass1kDb) < 0.1, `Expected < 0.1 dB gain change at 1 kHz, got ${pass1kDb.toFixed(4)} dB`);
});

test('P06c: 192 kHz -> 44.1 kHz multi-tone sweep, DC unity, impulse response, and equal-rate bypass', async () => {
  // 192 kHz -> 44.1 kHz sweep: 1 kHz passband vs 60 kHz ultrasonic stopband
  {
    const srcSr = 192000, dstSr = 44100;
    const frames = 19200; // 0.1 s
    const pass = new Float32Array(frames);
    const stop = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      pass[i] = Math.sin((2 * Math.PI * 1000 * i) / srcSr);
      stop[i] = Math.sin((2 * Math.PI * 60000 * i) / srcSr);
    }
    const ctx = createDecodeContext(dstSr, async () => ({
      channels: [pass, stop],
      sampleRate: srcSr,
      frames,
      format: 'FLAC',
      engine: 'native-cpp',
    }));
    const abuf = await ctx.decodeAudioData(new Uint8Array(32).buffer);
    const passDb = measureToneAmplitudeDb(abuf.getChannelData(0), dstSr, 1000);
    // 60 kHz aliases at 44.1 kHz to |60000 - 44100| = 15900 Hz
    const aliasDb = measureToneAmplitudeDb(abuf.getChannelData(1), dstSr, 15900);
    assert.ok(Math.abs(passDb) < 0.1, `192->44.1 1 kHz passband error ${passDb.toFixed(4)} dB`);
    assert.ok(aliasDb <= -60, `192->44.1 60 kHz alias attenuation ${aliasDb.toFixed(2)} dB`);
  }

  // DC unity + Impulse response check (96 -> 48 kHz)
  {
    const srcSr = 96000, dstSr = 48000;
    const frames = 1024;
    const dc = new Float32Array(frames).fill(0.75);
    const imp = new Float32Array(frames);
    imp[512] = 1.0;
    const ctx = createDecodeContext(dstSr, async () => ({
      channels: [dc, imp],
      sampleRate: srcSr,
      frames,
      format: 'WAV',
      engine: 'native-cpp',
    }));
    const abuf = await ctx.decodeAudioData(new Uint8Array(32).buffer);
    const dcOut = abuf.getChannelData(0);
    for (let i = 0; i < dcOut.length; i++) {
      assert.ok(Math.abs(dcOut[i] - 0.75) < 1e-5, `DC drift at ${i}: ${dcOut[i]}`);
    }
    const impOut = abuf.getChannelData(1);
    let peakIdx = 0, peakVal = 0;
    for (let i = 0; i < impOut.length; i++) {
      assert.ok(Number.isFinite(impOut[i]));
      if (Math.abs(impOut[i]) > peakVal) { peakVal = Math.abs(impOut[i]); peakIdx = i; }
    }
    assert.equal(peakIdx, 256, 'impulse peak must land at exact downsampled center');
    assert.ok(peakVal > 0.35 && peakVal < 0.6, `bounded impulse peak expected, got ${peakVal}`);
  }

  // Equal rate (48 kHz -> 48 kHz): exact bit-for-bit bypass
  {
    const frames = 256;
    const raw = new Float32Array(frames);
    for (let i = 0; i < frames; i++) raw[i] = (i & 1) ? 0.999 : -0.999; // Nyquist square wave!
    const ctx = createDecodeContext(48000, async () => ({
      channels: [raw],
      sampleRate: 48000,
      frames,
      format: 'WAV',
      engine: 'native-cpp',
    }));
    const abuf = await ctx.decodeAudioData(new Uint8Array(32).buffer);
    const out = abuf.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      assert.equal(out[i], raw[i], 'equal sample rate must bypass resampler bit-for-bit');
    }
  }
});

test('P06c: long buffer downsampling timing stays responsive (5s 96->48 kHz)', async () => {
  const srcSr = 96000, dstSr = 48000;
  const frames = 480000; // 5 s @ 96 kHz -> 240k output samples
  const ch = new Float32Array(frames);
  for (let i = 0; i < frames; i++) ch[i] = Math.sin(0.05 * i);
  const ctx = createDecodeContext(dstSr, async () => ({
    channels: [ch],
    sampleRate: srcSr,
    frames,
    format: 'WAV',
    engine: 'native-cpp',
  }));
  const t0 = performance.now();
  const abuf = await ctx.decodeAudioData(new Uint8Array(32).buffer);
  const elapsedMs = performance.now() - t0;
  assert.equal(abuf.length, 240000);
  assert.ok(elapsedMs < 3000, `5s 96->48 kHz downsampling took too long: ${elapsedMs.toFixed(1)} ms`);
});
