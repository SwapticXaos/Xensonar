import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const source = fs.readFileSync(path.join(ROOT, 'src/features/xensonar/browserImplant/generated/xensonar-c11-worklet.bundle.js'), 'utf8');
const processorTs = fs.readFileSync(path.join(ROOT, 'src/features/xensonar/browserImplant/worklet/processor.ts'), 'utf8');
assert.match(processorTs, /canPreserveExactQuantumRepeat/);
assert.match(processorTs, /preservedExactQuantumRepeats/);
const kernelModule = await WebAssembly.compile(fs.readFileSync(path.join(ROOT, 'tools/browser-implant/build-wasm/xensonar-c11.wasm')));

let Processor;
const messages = [];
const context = vm.createContext({
  sampleRate: 48000,
  currentFrame: 0,
  WebAssembly,
  ArrayBuffer,
  SharedArrayBuffer,
  Uint32Array,
  Float32Array,
  Atomics,
  AudioWorkletProcessor: class { port = { postMessage: (m) => messages.push(m), start() {} }; },
  registerProcessor: (_name, ctor) => { Processor = ctor; },
});
vm.runInContext(source, context);
const processor = new Processor({ processorOptions: {} });
await processor.onMessage({ type: 'INIT', compiledModule: kernelModule, profile: 0 });
await processor.onMessage({ type: 'SET_MUTED', muted: false });
const output = [[new Float32Array(128), new Float32Array(128)]];
const render = () => { processor.process([], output); context.currentFrame += 128; };

function liveToneRecord(token, frame, epoch, durationFrames = 48000) {
  const words = new Uint32Array(64);
  const f32 = new Float32Array(words.buffer);
  words[0] = 1 | (1 << 8) | 0x00010000; // direct tone v1 + LIVE_ATTACK_FLAG
  words[1] = token >>> 0;
  words[2] = epoch >>> 0;
  words[3] = frame >>> 0;
  words[4] = Math.floor(frame / 0x100000000) >>> 0;
  words[5] = 1;
  words[6] = token >>> 0;
  f32[8] = 440;
  f32[9] = 0.1;
  f32[10] = 8000;
  f32[11] = 0.7;
  words[12] = 0;
  words[13] = durationFrames >>> 0;
  words[14] = 0;
  return words;
}

render(); // 0 -> 128, establishes lastContextEnd
const epochBefore = processor.bridge.epoch;
const words = liveToneRecord(101, context.currentFrame, epochBefore);
await processor.onMessage({ type: 'HOT_TONE_PLAN', buffer: words.slice().buffer });
render(); // 128 -> 256, reservation starts
let snap = processor.diagnosticSnapshot();
assert.equal(snap.started, 1);
assert.equal(snap.fenceReasons.contextDiscontinuity, 0);
assert.equal(snap.reservations, 1);

// Reproduce the observed Opera/Chromium one-quantum currentFrame repeat.
context.currentFrame -= 128; // 256 -> 128
processor.process([], output);
snap = processor.diagnosticSnapshot();
assert.equal(snap.preservedExactQuantumRepeats, 1);
assert.equal(snap.fenceReasons.contextDiscontinuity, 0);
assert.equal(snap.fencedStartedReservations, 0);
assert.equal(snap.epoch, epochBefore);
assert.equal(snap.reservations, 1);

// Catch back up: no second fence.
context.currentFrame = 256;
processor.process([], output);
snap = processor.diagnosticSnapshot();
assert.equal(snap.fenceReasons.contextDiscontinuity, 0);

// Larger rewind remains a strict timeline break.
context.currentFrame = 128; // lastContextEnd is 384 => -256
processor.process([], output);
snap = processor.diagnosticSnapshot();
assert.equal(snap.fenceReasons.contextDiscontinuity, 1);
assert.equal(snap.fencedStartedReservations, 1);
assert.equal(snap.reservations, 0);
assert.notEqual(snap.epoch, epochBefore);

console.log('[browser-implant-context-quantum-repeat] PASS');
console.log(`- exact repeats preserved: ${snap.preservedExactQuantumRepeats}`);
console.log(`- strict larger-rewind fences: ${snap.fenceReasons.contextDiscontinuity}`);
