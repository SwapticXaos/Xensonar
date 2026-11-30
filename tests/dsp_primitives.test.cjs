'use strict';
// WAVE-3: Canonical DSP & WAV primitives unit tests (no browser).
// Verifies cached Radix-2 __XenFFT (forward/inverse roundtrip, Parseval, sine peak,
// unnormalized inverse for wavetable synthesis, fftMag, fftMagnitudesReal, hann,
// standalone workerSource()) and __XenWav (Float32 stereo & PCM16 encoding + RIFF guard).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { __XenFFT, __XenWav, __XenAudioDecode } = require('../src/audio/00_dsp_primitives.js');

test('__XenFFT: cached plan(n), impulse/DC, sine bin peak, Parseval, and exact roundtrip', () => {
  const N = 1024;
  assert.strictEqual(__XenFFT.plan(N), __XenFFT.plan(N), 'plan(n) must return cached object');
  assert.throws(() => __XenFFT.plan(100), /power of two/i);

  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const bin = 17;
  let timeEnergy = 0;
  for (let i = 0; i < N; i++) {
    const v = Math.cos(2 * Math.PI * bin * i / N) + 0.35 * Math.sin(2 * Math.PI * 53 * i / N);
    re[i] = v;
    timeEnergy += v * v;
  }
  const orig = Float64Array.from(re);

  __XenFFT.fft(re, im, false);
  let freqEnergy = 0;
  let peakBin = 0, peakMag = -1;
  for (let k = 0; k < N; k++) {
    const p = re[k] * re[k] + im[k] * im[k];
    freqEnergy += p;
    if (k < N / 2 && Math.sqrt(p) > peakMag) { peakMag = Math.sqrt(p); peakBin = k; }
  }
  assert.strictEqual(peakBin, bin, 'dominant spectral bin must match input sine bin');
  assert.ok(Math.abs(freqEnergy / N - timeEnergy) < 1e-9, 'Parseval theorem must hold');

  __XenFFT.fft(re, im, true);
  let maxErr = 0;
  for (let i = 0; i < N; i++) {
    maxErr = Math.max(maxErr, Math.abs(re[i] - orig[i]), Math.abs(im[i]));
  }
  assert.ok(maxErr < 1e-11, `IFFT roundtrip error too high: ${maxErr}`);
});

test('__XenFFT: unnormalized inverse mode (lab.js wavetable synthesis) produces unit sine', () => {
  const TS = 256;
  const re = new Float64Array(TS);
  const im = new Float64Array(TS);
  im[1] = -0.5;
  im[TS - 1] = 0.5;
  __XenFFT.fft(re, im, true, false);
  let maxErr = 0;
  for (let i = 0; i < TS; i++) {
    maxErr = Math.max(maxErr, Math.abs(re[i] - Math.sin(2 * Math.PI * i / TS)));
  }
  assert.ok(maxErr < 1e-12, `unnormalized inverse wavetable mismatch: ${maxErr}`);
});

test('__XenFFT: fftMag, fftMagnitudesReal, cached hann, and standalone workerSource()', () => {
  const N = 256;
  const sig = new Float32Array(N);
  for (let i = 0; i < N; i++) sig[i] = Math.cos(2 * Math.PI * 11 * i / N);
  const sigCopy = Float32Array.from(sig);
  const mag = __XenFFT.fftMag(sig);
  assert.strictEqual(mag.length, N / 2);
  assert.ok(Math.abs(mag[11] - N / 2) < 1e-4);
  assert.deepStrictEqual(sig, sigCopy, 'fftMag must not mutate input buffer');

  const realMags = __XenFFT.fftMagnitudesReal(sig.subarray(0, 200));
  assert.strictEqual(realMags.length, 129);
  assert.ok(realMags instanceof Float32Array);

  const hSym = __XenFFT.hann(256, false);
  const hPer = __XenFFT.hann(256, true);
  assert.strictEqual(hSym, __XenFFT.hann(256, false), 'hann must be cached');
  assert.ok(Math.abs(hSym[0]) < 1e-12 && Math.abs(hSym[255]) < 1e-12);
  assert.ok(hPer[0] > 0 && Math.abs(hPer[0] - hPer[255]) < 1e-12);

  const workerCtx = vm.createContext({ Float32Array, Float64Array, Uint32Array, Math, Map, Object, Number, Error });
  vm.runInContext(__XenFFT.workerSource(), workerCtx);
  const wRe = new Float64Array([1, 0, 0, 0, 0, 0, 0, 0]);
  const wIm = new Float64Array(8);
  workerCtx.__XenFFT.fft(wRe, wIm, false);
  for (let i = 0; i < 8; i++) assert.ok(Math.abs(wRe[i] - 1) < 1e-12 && Math.abs(wIm[i]) < 1e-12);
});

test('__XenWav: Float32 stereo header, PCM16 mono/stereo encoding, clamping, and 4 GiB RIFF guard', () => {
  const h = __XenWav.float32StereoHeader(1000, 48000);
  const v = new DataView(h);
  const ascii = (o, n) => String.fromCharCode(...new Uint8Array(h, o, n));
  assert.strictEqual(h.byteLength, 44);
  assert.strictEqual(ascii(0, 4), 'RIFF');
  assert.strictEqual(v.getUint32(4, true), 36 + 8000);
  assert.strictEqual(ascii(8, 4), 'WAVE');
  assert.strictEqual(ascii(12, 4), 'fmt ');
  assert.strictEqual(v.getUint16(20, true), 3); // IEEE float
  assert.strictEqual(v.getUint16(22, true), 2); // stereo
  assert.strictEqual(v.getUint32(24, true), 48000);
  assert.strictEqual(v.getUint16(34, true), 32);
  assert.strictEqual(ascii(36, 4), 'data');
  assert.strictEqual(v.getUint32(40, true), 8000);

  assert.throws(() => __XenWav.float32StereoHeader(0, 48000), /RIFF 4 GiB/i);
  assert.throws(() => __XenWav.float32StereoHeader(600_000_000, 48000), /RIFF 4 GiB/i);

  const L = new Float32Array([0, 1.5, -2.0, NaN]);
  const R = new Float32Array([0.5, -0.5, 0.25, -1.0]);
  const wav = __XenWav.encodePcm16([L, R], 44100);
  const wv = new DataView(wav);
  assert.strictEqual(wav.byteLength, 44 + 4 * 2 * 2);
  assert.strictEqual(wv.getUint16(20, true), 1); // PCM16
  assert.strictEqual(wv.getUint16(22, true), 2);
  assert.strictEqual(wv.getUint32(24, true), 44100);
  assert.strictEqual(wv.getInt16(44, true), 0);
  assert.strictEqual(wv.getInt16(46, true), Math.round(0.5 * 32767));
  assert.strictEqual(wv.getInt16(48, true), 32767); // clamped +1.5
  assert.strictEqual(wv.getInt16(52, true), -32768); // clamped -2.0
  assert.strictEqual(wv.getInt16(56, true), 0); // NaN sanitized to 0
  assert.strictEqual(wv.getInt16(58, true), -32768);
});

function buildSyntheticMp3({ withId3v2 = true, leadingJunk = 0, withXing = false, withId3v1 = true, frameCount = 2 } = {}) {
  // MPEG-1 Layer III, 128 kbps (brIdx=9), 44100 Hz (srIdx=0), padding=0, stereo (chMode=0) -> 417 bytes/frame
  const frameLen = 417;
  const parts = [];
  if (withId3v2) {
    const body = new Uint8Array(64);
    const id3 = new Uint8Array(10 + body.length);
    id3.set([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, body.length], 0);
    id3.set(body, 10);
    parts.push(id3);
  }
  if (leadingJunk > 0) parts.push(new Uint8Array(leadingJunk).fill(0x55));
  const totalFrames = frameCount + (withXing ? 1 : 0);
  for (let f = 0; f < totalFrames; f++) {
    const frame = new Uint8Array(frameLen);
    frame[0] = 0xff;
    frame[1] = 0xfb; // MPEG1 (11), Layer III (01), no CRC (1)
    frame[2] = 0x90; // 128 kbps (1001), 44100 Hz (00), pad=0, priv=0
    frame[3] = 0x00; // stereo
    if (withXing && f === 0) {
      frame.set([0x58, 0x69, 0x6e, 0x67], 36); // 'Xing'
    }
    parts.push(frame);
  }
  if (withId3v1) {
    const tag = new Uint8Array(128);
    tag.set([0x54, 0x41, 0x47], 0); // 'TAG'
    parts.push(tag);
  }
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of parts) { out.set(p, pos); pos += p.length; }
  return out;
}

test('__XenAudioDecode: parses MPEG frames and strips ID3v2, leading junk, Xing, and ID3v1 tags', () => {
  const mp3 = buildSyntheticMp3({ withId3v2: true, leadingJunk: 23, withXing: true, withId3v1: true, frameCount: 3 });
  assert.strictEqual(__XenAudioDecode.looksLikeMp3(mp3, 'track.mp3', 'audio/mpeg'), true);
  const meta = __XenAudioDecode.stripMp3Metadata(mp3);
  assert.ok(meta, 'expected MP3 metadata match');
  assert.strictEqual(meta.start, 74 + 23); // 10+64 ID3v2 + 23 junk
  assert.strictEqual(meta.end, mp3.length - 128); // ID3v1 removed
  assert.strictEqual(meta.trimmed, true);
  assert.strictEqual(meta.xingFrame, true);
  assert.strictEqual(meta.secondOffset, meta.start + 417);
  assert.strictEqual(meta.firstFrame.sampleRate, 44100);
  assert.strictEqual(meta.firstFrame.bitrate, 128);
  assert.strictEqual(meta.firstFrame.channels, 2);
  assert.strictEqual(meta.firstFrame.samplesPerFrame, 1152);
  const frames = __XenAudioDecode.parseMpegFrames(mp3, meta.secondOffset, meta.end);
  assert.strictEqual(frames.length, 3);
});

test('__XenAudioDecode: retries decodeAudioData on ID3-stripped MP3 and falls back to WebCodecs AudioDecoder', async () => {
  const mp3 = buildSyntheticMp3({ withId3v2: true, leadingJunk: 11, withXing: false, withId3v1: true, frameCount: 2 });
  const blob = new Blob([mp3], { type: 'audio/mpeg' });
  const fakeBuf = (n, sr = 44100, ch = 2) => {
    const data = Array.from({ length: ch }, () => new Float32Array(n));
    return { length: n, sampleRate: sr, numberOfChannels: ch, duration: n / sr, getChannelData: c => data[c] };
  };

  // Case 1: native decodeAudioData rejects ID3/junk header, succeeds once stripped to MPEG sync.
  let seenSizes = [];
  const ctx1 = {
    async decodeAudioData(ab) {
      seenSizes.push(ab.byteLength);
      const b = new Uint8Array(ab);
      if (b[0] !== 0xff) throw new Error('EncodingError: Unable to decode audio data');
      return fakeBuf(2304, 44100, 2);
    },
    createBuffer: (ch, n, sr) => fakeBuf(n, sr, ch)
  };
  const decoded1 = await __XenAudioDecode.decode(blob, { ctx: ctx1, name: 'song.mp3', type: 'audio/mpeg' });
  assert.strictEqual(decoded1.length, 2304);
  assert.ok(seenSizes[0] === mp3.length && seenSizes.includes(417 * 2), 'retried with ID3/junk-stripped MP3 bytes');

  // Case 2: decodeAudioData rejects all attempts -> WebCodecs AudioDecoder decodes frames into AudioBuffer.
  const prevAD = globalThis.AudioDecoder;
  const prevChunk = globalThis.EncodedAudioChunk;
  try {
    let decodedChunks = 0;
    globalThis.EncodedAudioChunk = class EncodedAudioChunk { constructor(init) { Object.assign(this, init); } };
    globalThis.AudioDecoder = class AudioDecoder {
      static async isConfigSupported(cfg) { return { supported: cfg.codec === 'mp3' }; }
      constructor({ output }) { this._output = output; }
      configure() {}
      decode(chunk) {
        decodedChunks++;
        const n = 1152;
        const left = new Float32Array(n).fill(0.25);
        const right = new Float32Array(n).fill(-0.25);
        this._output({
          numberOfChannels: 2,
          numberOfFrames: n,
          sampleRate: 44100,
          format: 'f32-planar',
          copyTo(dst, { planeIndex }) { dst.set(planeIndex === 0 ? left : right); },
          close() {}
        });
      }
      async flush() {}
      close() {}
    };
    const ctx2 = {
      async decodeAudioData() { throw new Error('EncodingError: unsupported mp3'); },
      createBuffer: (ch, n, sr) => fakeBuf(n, sr, ch)
    };
    const decoded2 = await __XenAudioDecode.decode(blob, { ctx: ctx2, name: 'song.mp3', type: 'audio/mpeg' });
    assert.strictEqual(decodedChunks, 2);
    assert.strictEqual(decoded2.length, 2304);
    assert.strictEqual(decoded2.numberOfChannels, 2);
    assert.strictEqual(decoded2.getChannelData(0)[0], 0.25);
    assert.strictEqual(decoded2.getChannelData(1)[0], -0.25);
  } finally {
    if (prevAD === undefined) delete globalThis.AudioDecoder; else globalThis.AudioDecoder = prevAD;
    if (prevChunk === undefined) delete globalThis.EncodedAudioChunk; else globalThis.EncodedAudioChunk = prevChunk;
  }
});
