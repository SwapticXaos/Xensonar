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

function buildFlacHeader({ sampleRate = 48000, channels = 2, bitsPerSample = 24, totalFrames = 360 * 48000, id3Size = 0 } = {}) {
  const parts = [];
  if (id3Size > 0) {
    const id3 = new Uint8Array(10 + id3Size);
    id3[0] = 0x49; id3[1] = 0x44; id3[2] = 0x33; id3[3] = 3;
    id3[6] = (id3Size >>> 21) & 0x7f;
    id3[7] = (id3Size >>> 14) & 0x7f;
    id3[8] = (id3Size >>> 7) & 0x7f;
    id3[9] = id3Size & 0x7f;
    parts.push(id3);
  }
  const flac = new Uint8Array(42);
  flac.set([0x66, 0x4c, 0x61, 0x43], 0); // 'fLaC'
  flac[4] = 0x80; // last block, type 0 (STREAMINFO)
  flac[5] = 0; flac[6] = 0; flac[7] = 34; // block length 34
  flac[18] = (sampleRate >>> 12) & 0xff;
  flac[19] = (sampleRate >>> 4) & 0xff;
  const bpsMinus1 = bitsPerSample - 1;
  flac[20] = ((sampleRate & 0x0f) << 4) | (((channels - 1) & 7) << 1) | ((bpsMinus1 >>> 4) & 1);
  flac[21] = ((bpsMinus1 & 0x0f) << 4) | Math.floor(totalFrames / 0x100000000) & 0x0f;
  const lo = totalFrames >>> 0;
  flac[22] = (lo >>> 24) & 0xff;
  flac[23] = (lo >>> 16) & 0xff;
  flac[24] = (lo >>> 8) & 0xff;
  flac[25] = lo & 0xff;
  parts.push(flac);
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let p = 0;
  for (const part of parts) { out.set(part, p); p += part.length; }
  return out;
}

function buildWavHeader({ sampleRate = 48000, channels = 2, bitsPerSample = 16, dataBytes = 0, rf64 = false } = {}) {
  const blockAlign = channels * (bitsPerSample / 8);
  const hasDs64 = rf64;
  const buf = new Uint8Array(hasDs64 ? 44 + 36 : 44);
  const dv = new DataView(buf.buffer);
  const putStr = (off, s) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
  putStr(0, rf64 ? 'RF64' : 'RIFF');
  dv.setUint32(4, rf64 ? 0xffffffff : Math.min(0xffffffff, 36 + dataBytes), true);
  putStr(8, 'WAVE');
  let at = 12;
  if (hasDs64) {
    putStr(at, 'ds64');
    dv.setUint32(at + 4, 28, true);
    // riffSize (8B) at at+8, dataSize (8B) at at+16
    dv.setUint32(at + 16, dataBytes >>> 0, true);
    dv.setUint32(at + 20, Math.floor(dataBytes / 0x100000000) >>> 0, true);
    at += 36;
  }
  putStr(at, 'fmt ');
  dv.setUint32(at + 4, 16, true);
  dv.setUint16(at + 8, 1, true); // PCM
  dv.setUint16(at + 10, channels, true);
  dv.setUint32(at + 12, sampleRate, true);
  dv.setUint32(at + 16, sampleRate * blockAlign, true);
  dv.setUint16(at + 20, blockAlign, true);
  dv.setUint16(at + 22, bitsPerSample, true);
  at += 24;
  putStr(at, 'data');
  dv.setUint32(at + 4, rf64 ? 0xffffffff : Math.min(0xffffffff, dataBytes), true);
  return buf;
}

function buildAiffHeader({ sampleRate = 48000, channels = 2, bitsPerSample = 24, totalFrames = 360 * 48000 } = {}) {
  const buf = new Uint8Array(38);
  const dv = new DataView(buf.buffer);
  const putStr = (off, s) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
  putStr(0, 'FORM');
  dv.setUint32(4, 30, false);
  putStr(8, 'AIFF');
  putStr(12, 'COMM');
  dv.setUint32(16, 18, false);
  dv.setUint16(20, channels, false);
  dv.setUint32(22, totalFrames >>> 0, false);
  dv.setUint16(26, bitsPerSample, false);
  // Encode sampleRate as 80-bit IEEE 754 extended float (positive integer rate)
  const exp = Math.floor(Math.log2(sampleRate));
  const biasedExp = 16383 + exp;
  const norm = sampleRate * Math.pow(2, 63 - exp);
  const hi = Math.floor(norm / 0x100000000) >>> 0;
  const lo = (norm - hi * 0x100000000) >>> 0;
  buf[28] = (biasedExp >>> 8) & 0x7f;
  buf[29] = biasedExp & 0xff;
  dv.setUint32(30, hi, false);
  dv.setUint32(34, lo, false);
  return buf;
}

test('__XenAudioDecode.preflightBytes: never falsely rejects 6-min lossless or artwork-heavy files as 32+ min', async () => {
  const budget = __XenAudioDecode.decodeBudgetBytes();

  // 1. 6-minute 24-bit/48kHz stereo FLAC (~80 MB file) — previously estimated as 33.3 min mono and refused!
  const flac6m = buildFlacHeader({ sampleRate: 48000, channels: 2, bitsPerSample: 24, totalFrames: 360 * 48000 });
  const preFlac6m = __XenAudioDecode.preflightBytes(80 * 1024 * 1024, flac6m, 'song.flac', 'audio/flac');
  assert.ok(preFlac6m, 'expected exact FLAC preflight');
  assert.ok(Math.abs(preFlac6m.seconds - 360) < 0.01, `expected 360s, got ${preFlac6m.seconds}`);
  assert.strictEqual(preFlac6m.channels, 2);
  assert.ok(preFlac6m.bytes < budget, `6-min stereo FLAC (${preFlac6m.bytes} B) must fit inside budget (${budget} B)`);

  // 2. 6-minute 96kHz hi-res stereo FLAC (~120 MB) with leading ID3v2 tag
  const flac96k = buildFlacHeader({ sampleRate: 96000, channels: 2, bitsPerSample: 24, totalFrames: 360 * 96000, id3Size: 512 });
  const preFlac96k = __XenAudioDecode.preflightBytes(120 * 1024 * 1024, flac96k, 'hires.flac', 'audio/flac');
  assert.ok(preFlac96k && Math.abs(preFlac96k.seconds - 360) < 0.01);
  assert.ok(preFlac96k.bytes < budget);

  // 3. 17-minute 48kHz stereo FLAC — genuinely over budget, must be refused BEFORE decoding
  const flac17m = buildFlacHeader({ sampleRate: 48000, channels: 2, bitsPerSample: 24, totalFrames: 1020 * 48000 });
  const preFlac17m = __XenAudioDecode.preflightBytes(220 * 1024 * 1024, flac17m, 'long.flac', 'audio/flac');
  assert.ok(preFlac17m && preFlac17m.bytes > budget, '17-min stereo FLAC should exceed budget');
  assert.ok(Math.abs(preFlac17m.seconds - 1020) < 0.01);

  // 4. 17-minute 48kHz stereo WAV — matches audio_memory_budget e2e contract (refused before decode)
  const wav17mData = 1020 * 48000 * 4;
  const wav17m = buildWavHeader({ sampleRate: 48000, channels: 2, bitsPerSample: 16, dataBytes: wav17mData });
  const preWav17m = __XenAudioDecode.preflightBytes(44 + wav17mData, wav17m, 'long.wav', 'audio/wav');
  assert.ok(preWav17m && preWav17m.bytes > budget);
  assert.ok(Math.abs(preWav17m.seconds - 1020) < 0.01);

  // 5. 6-minute 24-bit/48kHz stereo RF64 WAV (~103 MB)
  const rf64Data = 360 * 48000 * 6;
  const rf64 = buildWavHeader({ sampleRate: 48000, channels: 2, bitsPerSample: 24, dataBytes: rf64Data, rf64: true });
  const preRf64 = __XenAudioDecode.preflightBytes(80 + rf64Data, rf64, 'song.wav', 'audio/wav');
  assert.ok(preRf64 && Math.abs(preRf64.seconds - 360) < 0.01);
  assert.ok(preRf64.bytes < budget);

  // 6. 6-minute 24-bit/48kHz stereo AIFF (~103 MB)
  const aiff6m = buildAiffHeader({ sampleRate: 48000, channels: 2, bitsPerSample: 24, totalFrames: 360 * 48000 });
  const preAiff6m = __XenAudioDecode.preflightBytes(104 * 1024 * 1024, aiff6m, 'song.aiff', 'audio/aiff');
  assert.ok(preAiff6m && Math.abs(preAiff6m.seconds - 360) < 0.01);
  assert.strictEqual(preAiff6m.channels, 2);
  assert.ok(preAiff6m.bytes < budget);

  // 7. 6-minute Ogg FLAC (~80 MB)
  const oggFlac = new Uint8Array(28 + 9 + 42);
  oggFlac.set([0x4f, 0x67, 0x67, 0x53], 0); // 'OggS'
  oggFlac[26] = 1; // 1 segment
  oggFlac[28] = 0x7f;
  oggFlac.set([0x46, 0x4c, 0x41, 0x43], 29); // 'FLAC'
  oggFlac.set(flac6m, 28 + 9);
  const preOggFlac = __XenAudioDecode.preflightBytes(80 * 1024 * 1024, oggFlac, 'song.oga', 'audio/ogg');
  assert.ok(preOggFlac && Math.abs(preOggFlac.seconds - 360) < 0.01);
  assert.ok(preOggFlac.bytes < budget);

  // 8. 6-minute M4A/ALAC (~85 MB) — returns null in preflight so post-decode checkDecoded() decides accurately
  const m4a = new Uint8Array(32);
  m4a.set([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20], 0); // ftypM4A
  assert.strictEqual(__XenAudioDecode.preflightBytes(85 * 1024 * 1024, m4a, 'song.m4a', 'audio/mp4'), null);

  // 9. 6-minute MP3 with huge 80 MB embedded ID3v2 cover art (~94 MB total) — artwork excluded from duration
  const hugeId3 = new Uint8Array(64);
  const artBytes = 80 * 1024 * 1024;
  hugeId3[0] = 0x49; hugeId3[1] = 0x44; hugeId3[2] = 0x33; hugeId3[3] = 3;
  hugeId3[6] = (artBytes >>> 21) & 0x7f;
  hugeId3[7] = (artBytes >>> 14) & 0x7f;
  hugeId3[8] = (artBytes >>> 7) & 0x7f;
  hugeId3[9] = artBytes & 0x7f;
  const preMp3Art = __XenAudioDecode.preflightBytes(artBytes + 14.4 * 1024 * 1024, hugeId3, 'cover.mp3', 'audio/mpeg');
  assert.ok(preMp3Art && preMp3Art.seconds < 400 && preMp3Art.bytes < budget,
    `MP3 with 80MB cover art must not be refused (got ${preMp3Art && preMp3Art.seconds}s)`);

  // 10. Genuine 35-minute 320 kbps MP3 (~84 MB of audio frames) — refused BEFORE decoding
  const mp3Head = buildSyntheticMp3({ withId3v2: true, frameCount: 3 });
  const preMp3Long = __XenAudioDecode.preflightBytes(84 * 1024 * 1024, mp3Head, 'mix.mp3', 'audio/mpeg');
  assert.ok(preMp3Long && preMp3Long.bytes > budget, '35-min 320kbps MP3 should be caught in preflight');

  // 11. Repeated decode() calls on the same 6-minute song never accumulate or fail on later uploads
  let decodeCalls = 0;
  const fakeCtx = {
    async decodeAudioData() {
      decodeCalls++;
      return { length: 360 * 44100, sampleRate: 44100, numberOfChannels: 2, duration: 360, getChannelData: () => new Float32Array(1) };
    }
  };
  for (let i = 0; i < 6; i++) {
    const res = await __XenAudioDecode.decode(flac6m, { ctx: fakeCtx, name: 'song.flac', type: 'audio/flac' });
    assert.strictEqual(res.duration, 360);
  }
  assert.strictEqual(decodeCalls, 6);

  // 12. Oversized FLAC rejected BEFORE decodeAudioData is ever invoked
  let rejectedDecodeCalls = 0;
  const fakeBlob = new Blob([flac17m], { type: 'audio/flac' });
  const fakeOversizedCtx = {
    async decodeAudioData() { rejectedDecodeCalls++; throw new Error('should not be called'); }
  };
  await assert.rejects(
    __XenAudioDecode.decode(fakeBlob, { ctx: fakeOversizedCtx, name: 'long.flac', type: 'audio/flac' }),
    err => err && err.code === 'XEN_AUDIO_TOO_LONG' && /17\.0 min stereo/.test(err.message)
  );
  assert.strictEqual(rejectedDecodeCalls, 0);
});

test('__XenAudioDecode: Desktop unlocks 1024 MiB RAM budget and routes WAV/FLAC/AIFF/OGG through native C++ decoder with fallback', async () => {
  const prevDesk = globalThis.__XenDesktop;
  try {
    // Browser budget remains 320 MiB
    delete globalThis.__XenDesktop;
    assert.strictEqual(__XenAudioDecode.decodeBudgetBytes(), 320 * 1024 * 1024);

    // Desktop unlocks 1024 MiB budget (~45 min stereo @ 48 kHz)
    let nativeCalls = 0;
    let browserDecodeCalls = 0;
    const fakeBuf = (ch, n, sr) => {
      const planes = Array.from({ length: ch }, () => new Float32Array(n));
      return { length: n, sampleRate: sr, numberOfChannels: ch, duration: n / sr, getChannelData: c => planes[c] };
    };
    const fakeCtx = {
      async decodeAudioData() {
        browserDecodeCalls++;
        return fakeBuf(2, 48000, 48000);
      },
      createBuffer: (ch, n, sr) => fakeBuf(ch, n, sr),
    };

    const flac17m = buildFlacHeader({ sampleRate: 48000, channels: 2, bitsPerSample: 24, totalFrames: 1020 * 48000 });
    globalThis.__XenDesktop = {
      isDesktop: true,
      async decodeAudio() {
        nativeCalls++;
        const L = new Float32Array(1024).fill(0.42);
        const R = new Float32Array(1024).fill(-0.42);
        return { channels: [L, R], frames: 1024, sampleRate: 48000, format: 'FLAC' };
      },
    };
    assert.strictEqual(__XenAudioDecode.decodeBudgetBytes(), 1024 * 1024 * 1024);
    const pre17m = __XenAudioDecode.preflightBytes(220 * 1024 * 1024, flac17m, 'long.flac', 'audio/flac');
    assert.ok(pre17m && pre17m.bytes < __XenAudioDecode.decodeBudgetBytes(), '17-min stereo FLAC fits comfortably inside 1024 MiB Desktop budget');

    // Stage 0 native C++ decode fast path handles FLAC without touching WebView decodeAudioData
    const nativeRes = await __XenAudioDecode.decode(flac17m, { ctx: fakeCtx, name: 'long.flac', type: 'audio/flac' });
    assert.strictEqual(nativeCalls, 1);
    assert.strictEqual(browserDecodeCalls, 0);
    assert.strictEqual(nativeRes.length, 1024);
    assert.ok(Math.abs(nativeRes.getChannelData(0)[0] - 0.42) < 1e-6);

    // If native decoder returns null (e.g. codec not handled), falls back cleanly to ctx.decodeAudioData
    globalThis.__XenDesktop.decodeAudio = async () => { nativeCalls++; return null; };
    const fallbackRes = await __XenAudioDecode.decode(flac17m, { ctx: fakeCtx, name: 'long.flac', type: 'audio/flac' });
    assert.strictEqual(nativeCalls, 2);
    assert.strictEqual(browserDecodeCalls, 1);
    assert.strictEqual(fallbackRes.length, 48000);
  } finally {
    if (prevDesk === undefined) delete globalThis.__XenDesktop;
    else globalThis.__XenDesktop = prevDesk;
  }
});


