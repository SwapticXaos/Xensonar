#!/usr/bin/env node
import { build } from 'esbuild';

const entry = 'src/features/xensonar/implant/xnc/nativeRflAssetHandoff.ts';
const bundled = await build({ entryPoints: [entry], bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022' });
const source = bundled.outputFiles[0].text;
const mod = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const starts = [];
const contexts = [];
class FakeOfflineAudioContext {
  constructor(channels, length, sampleRate) {
    this.channels = channels; this.length = length; this.sampleRate = sampleRate;
    this.destination = {};
    contexts.push({ channels, length, sampleRate });
  }
  createBufferSource() {
    return {
      buffer: null,
      connect() {},
      start(...args) { starts.push(args); },
    };
  }
  async startRendering() {
    const left = new Float32Array(this.length);
    const right = new Float32Array(this.length);
    return {
      length: this.length,
      numberOfChannels: this.channels,
      getChannelData(ch) { return ch === 0 ? left : right; },
    };
  }
}
globalThis.OfflineAudioContext = FakeOfflineAudioContext;

const fetches = [];
globalThis.fetch = async (url, options) => {
  fetches.push({ url, options });
  return { ok: true, async json() { return { ok: true }; } };
};

const buffer = {
  duration: 10,
  sampleRate: 44100,
  numberOfChannels: 2,
};
const program = { loopStartSec: 2, loopEndSec: 4, desiredLoopDurationSec: 4 };
const keyA = mod.describeNativeRflAssetProgramKey(buffer, program);
const keyB = mod.describeNativeRflAssetProgramKey(buffer, { ...program, desiredLoopDurationSec: 2 });
if (keyA === keyB) throw new Error('program key must include desired loop duration');

if (!(await mod.ensureNativeRflAsset(buffer, program))) throw new Error('first asset handoff failed');
if (contexts.length !== 1) throw new Error(`expected one OfflineAudioContext, got ${contexts.length}`);
if (contexts[0].sampleRate !== 48000 || contexts[0].length !== 96000) throw new Error(`wrong resident loop render ${JSON.stringify(contexts[0])}`);
if (starts.length !== 1 || starts[0][1] !== 2 || starts[0][2] !== 2) throw new Error(`wrong loop crop ${JSON.stringify(starts)}`);
if (fetches.length !== 1) throw new Error(`expected one upload, got ${fetches.length}`);
const headers = fetches[0].options.headers;
if (Number(headers['X-Xensonar-Rfl-Loop-Start-Sec']) !== 2) throw new Error('loop start header wrong');
if (Number(headers['X-Xensonar-Rfl-Loop-End-Sec']) !== 4) throw new Error('loop end header wrong');
if (Number(headers['X-Xensonar-Rfl-Desired-Duration-Sec']) !== 4) throw new Error('desired duration header wrong');
if (Number(headers['X-Xensonar-Rfl-Transport-Rate']) !== 0.5) throw new Error(`transport rate wrong: ${headers['X-Xensonar-Rfl-Transport-Rate']}`);

if (!(await mod.ensureNativeRflAsset(buffer, program))) throw new Error('repeat handoff failed');
if (fetches.length !== 1) throw new Error('identical program must not upload again');

if (!(await mod.ensureNativeRflAsset(buffer, { ...program, desiredLoopDurationSec: 2 }))) throw new Error('changed program handoff failed');
if (fetches.length !== 2) throw new Error('changed program must upload again');
if (Number(fetches[1].options.headers['X-Xensonar-Rfl-Transport-Rate']) !== 1) throw new Error('changed program transport rate wrong');

console.log(JSON.stringify({ pass: true, keyA, uploads: fetches.length, crop: starts[0], transportRate: Number(headers['X-Xensonar-Rfl-Transport-Rate']) }));
