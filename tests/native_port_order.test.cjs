'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setupPortHarness() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'native/desktop/Resources/native_audio_shim.js'), 'utf8');
  const uploads = [];
  const sandbox = {
    Math, Date, Number, Array, Object, Map, Set, Promise, JSON, Error, TypeError, RangeError,
    Float32Array, Uint8Array, Int16Array, ArrayBuffer, DataView,
    EventTarget, Event, MessageEvent,
    DOMException,
    performance: { now: () => 0 },
    setTimeout, clearTimeout,
    queueMicrotask,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    __xenNativeAudioAutoInstall: false,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'native_audio_shim.js' });
  const shim = sandbox.__xenNativeAudioShim;
  const tr = shim.createRecordTransport();
  tr.uploadBlobAsync = (_cid, bid, u8) => new Promise((resolve, reject) => {
    uploads.push({ bid, size: u8.byteLength, resolve, reject });
  });
  sandbox.__xenNativeAudioTransport = tr;
  const ctx = new shim.NativeAudioContext({ sampleRate: 48000 });
  ctx.audioWorklet._processors.set('test-worklet', []);
  const node = new shim.NativeAudioWorkletNode(ctx, 'test-worklet');
  const port = node.port;
  const sentMessages = () => {
    ctx._flush();
    return Array.from(tr.log).filter((c) => c[0] === 'port').map((c) => JSON.parse(c[2]));
  };
  const drainUploads = async (resolver = (u) => u.resolve(true)) => {
    for (let i = 0; uploads.length; i++) {
      assert.ok(i < 32, 'upload queue failed to drain');
      const u = uploads.shift();
      resolver(u, i);
      await new Promise((r) => setImmediate(r));
    }
  };
  const bigBuf = (val = 0.5) => {
    const f = new Float32Array(4096);
    f[0] = val;
    return f;
  };
  return { ctx, port, tr, uploads, sentMessages, drainUploads, bigBuf };
}

test('P06b: load -> HOLD_PLAN -> HOLD_COMMIT -> TIMBRE A -> TIMBRE B -> HOLD_STOP preserves strict order and cancels timbre', async () => {
  const { port, uploads, sentMessages, drainUploads, bigBuf } = setupPortHarness();

  port.postMessage({ type: 'load', pcm: bigBuf(1) });
  assert.equal(uploads.length, 1, 'load upload must start first');

  port.postMessage({ type: 'HOLD_PLAN', id: 1, epoch: 1 });
  port.postMessage({ type: 'HOLD_COMMIT', id: 1, epoch: 1 });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'B', tap: { ch: [{ buf: bigBuf(3) }] } });
  // No HOLD_TIMBRE upload may overtake in-flight load!
  assert.equal(uploads.length, 1, 'HOLD_TIMBRE must not start or overtake in-flight load');
  port.postMessage({ type: 'HOLD_STOP', id: 1, epoch: 1 });

  await drainUploads();
  const seq = sentMessages().map((m) => m.type + (m.revision ? ':' + m.revision : ''));
  assert.deepEqual(seq, ['load', 'HOLD_PLAN', 'HOLD_COMMIT', 'HOLD_STOP']);
});

test('P06b: load -> HOLD_PLAN -> HOLD_COMMIT -> TIMBRE A -> TIMBRE B coalesces A->B strictly after load and commits', async () => {
  const { port, uploads, sentMessages, drainUploads, bigBuf } = setupPortHarness();

  port.postMessage({ type: 'load', pcm: bigBuf(1) });
  port.postMessage({ type: 'HOLD_PLAN', id: 7, epoch: 1 });
  port.postMessage({ type: 'HOLD_COMMIT', id: 7, epoch: 1 });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 7, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 7, epoch: 1, revision: 'B', tap: { ch: [{ buf: bigBuf(3) }] } });
  assert.equal(uploads.length, 1);

  await drainUploads();
  const seq = sentMessages().map((m) => m.type + (m.revision ? ':' + m.revision : ''));
  assert.deepEqual(seq, ['load', 'HOLD_PLAN', 'HOLD_COMMIT', 'HOLD_TIMBRE:B']);
});

test('P06b: intervening control message prevents coalescing across barrier', async () => {
  const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();

  port.postMessage({ type: 'load', pcm: bigBuf(1) });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
  port.postMessage({ type: 'HOLD_ACTIVE', id: 1, epoch: 1 });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'B', tap: { ch: [{ buf: bigBuf(3) }] } });

  await drainUploads();
  const seq = sentMessages().map((m) => m.type + (m.revision ? ':' + m.revision : ''));
  assert.deepEqual(seq, ['load', 'HOLD_TIMBRE:A', 'HOLD_ACTIVE', 'HOLD_TIMBRE:B']);
});

test('P06b: load -> TIMBRE -> dispose and CLEAR cancel timbres and preserve order', async () => {
  {
    const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();
    port.postMessage({ type: 'load', pcm: bigBuf(1) });
    port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
    port.postMessage({ type: 'dispose' });
    await drainUploads();
    assert.deepEqual(sentMessages().map((m) => m.type), ['load', 'dispose']);
  }
  {
    const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();
    port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
    port.postMessage({ type: 'HOLD_TIMBRE', id: 2, epoch: 1, revision: 'B', tap: { ch: [{ buf: bigBuf(3) }] } });
    port.postMessage({ type: 'CLEAR' });
    await drainUploads();
    assert.deepEqual(sentMessages().map((m) => m.type), ['CLEAR']);
  }
});

test('P06b: failed/rejected blob upload falls back to inline base64 without breaking port order', async () => {
  const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();
  port.postMessage({ type: 'load', pcm: bigBuf(1) });
  port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
  port.postMessage({ type: 'marker', seq: 99 });

  await drainUploads((u, idx) => {
    if (idx === 0) u.resolve(false);
    else u.reject(new Error('network blip'));
  });
  const sent = sentMessages();
  assert.deepEqual(sent.map((m) => m.type), ['load', 'HOLD_TIMBRE', 'marker']);
  // Both failed blob uploads fell back to inline base64 payloads (.b instead of .ref)
  assert.ok(typeof sent[0].pcm.b === 'string' && sent[0].pcm.ref === undefined);
  assert.ok(typeof sent[1].tap.ch[0].buf.b === 'string' && sent[1].tap.ch[0].buf.ref === undefined);
});

test('P06b: port.close() suppresses in-flight and queued sends, and P01b independent gestures + RFL state coalescing stay intact', async () => {
  // port.close()
  {
    const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();
    port.postMessage({ type: 'load', pcm: bigBuf(1) });
    port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 'A', tap: { ch: [{ buf: bigBuf(2) }] } });
    port.close();
    await drainUploads();
    assert.deepEqual(sentMessages(), []);
  }
  // Independent gestures (P01b) + RFL state coalescing behind in-flight load
  {
    const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();
    port.postMessage({ type: 'HOLD_TIMBRE', id: 1, epoch: 1, revision: 1, tap: { ch: [{ buf: bigBuf(1) }] } });
    port.postMessage({ type: 'HOLD_TIMBRE', id: 2, epoch: 1, revision: 1, tap: { ch: [{ buf: bigBuf(2) }] } });
    port.postMessage({ type: 'HOLD_TIMBRE', id: 3, epoch: 1, revision: 1, tap: { ch: [{ buf: bigBuf(3) }] } });
    port.postMessage({ type: 'HOLD_TIMBRE', id: 2, epoch: 1, revision: 2, tap: { ch: [{ buf: bigBuf(4) }] } });
    await drainUploads();
    const sent = sentMessages().map((m) => `${m.id}/${m.revision}`);
    assert.deepEqual(sent, ['1/1', '2/2', '3/1']);
  }
  {
    const { port, sentMessages, drainUploads, bigBuf } = setupPortHarness();
    port.postMessage({ type: 'load', pcm: bigBuf(1) });
    port.postMessage({ type: 'state', sequence: 1, program: { a: 1 } });
    port.postMessage({ type: 'state', sequence: 2, program: { a: 2 } });
    port.postMessage({ type: 'state', sequence: 3, program: { a: 3 } });
    await drainUploads();
    const sent = sentMessages();
    assert.equal(sent.length, 2);
    assert.equal(sent[0].type, 'load');
    assert.equal(sent[1].type, 'state');
    assert.equal(sent[1].sequence, 3);
  }
});
