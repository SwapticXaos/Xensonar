'use strict';
// LIVE-BUFFER-01: the saved choice of the Live Room's audio buffer and what the browser is asked for.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const { compileOne } = require('../tools/ts_module.cjs');
const M = new Function(compileOne(path.resolve(__dirname, '../src/ts/runtime/liveBuffer.ts')) + ';return __XenTs_liveBuffer')();
const KEY = 'xensonar.live-audio-buffer.v1';
const box = (/** @type {string | null} */ text) => ({ text, getItem(k) { return k === KEY ? this.text : null; }, setItem(k, v) { assert.equal(k, KEY); this.text = v; }, removeItem() { this.text = null; } });

test('nothing or nonsense saved means the shortest buffer, as before', () => {
  for (const text of [null, '', '{', 'null', '20', '{"ms":500}', '{"ms":"20"}']) assert.equal(M.createLiveBufferStore(box(text)).read(), 0, String(text));
  assert.equal(M.createLiveBufferStore(null).read(), 0);
  assert.equal(M.latencyHint(0), 'interactive');
});
test('every choice is kept and asked for in seconds', () => {
  for (const ms of M.LIVE_BUFFERS) {
    const storage = box(null);
    assert.equal(M.createLiveBufferStore(storage).write(ms).ok, true);
    assert.equal(M.createLiveBufferStore(storage).read(), ms);
  }
  assert.deepEqual([20, 40].map(M.latencyHint), [0.02, 0.04]);
});
test('a full storage is reported, not thrown', () => {
  const storage = box(null);
  storage.setItem = () => { throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); };
  assert.equal(M.createLiveBufferStore(storage).write(40).ok, false);
});
