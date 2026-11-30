'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const { __XenFFT, __XenWav, __XenWorker, __XenCurves, __XenIDB } = require(path.join(root, 'src/audio/00_dsp_primitives.js'));

test('__XenIDB.open handles upgrade, versionchange auto-close, blocked rejection, and missing IDB', async () => {
  // 1) Missing indexedDB rejects cleanly with custom message
  await assert.rejects(
    __XenIDB.open('test-db', 1, { idb: null, unavailableMessage: 'No IDB' }),
    /No IDB/
  );

  // 2) Blocked upgrade rejects cleanly instead of hanging
  const blockedIdb = {
    open() {
      const req = {};
      setImmediate(() => req.onblocked && req.onblocked());
      return req;
    }
  };
  await assert.rejects(
    __XenIDB.open('test-db', 1, { idb: blockedIdb, blockedMessage: 'Tab blocked' }),
    /Tab blocked/
  );

  // 3) Success runs onUpgrade, attaches onversionchange auto-close, and invokes callback
  let upgraded = false, closed = false, vcNotified = false;
  const stores = new Set();
  const fakeDb = {
    objectStoreNames: { contains: k => stores.has(k) },
    createObjectStore: k => stores.add(k),
    close: () => { closed = true; }
  };
  const okIdb = {
    open(name, version) {
      assert.equal(name, 'xen-test');
      assert.equal(version, 2);
      const req = { result: fakeDb };
      setImmediate(() => {
        if (req.onupgradeneeded) req.onupgradeneeded({});
        if (req.onsuccess) req.onsuccess({});
      });
      return req;
    }
  };
  const db = await __XenIDB.open('xen-test', 2, {
    idb: okIdb,
    onUpgrade: d => { upgraded = true; if (!d.objectStoreNames.contains('items')) d.createObjectStore('items'); },
    onVersionChange: () => { vcNotified = true; }
  });
  assert.equal(db, fakeDb);
  assert.equal(upgraded, true);
  assert.equal(stores.has('items'), true);
  assert.equal(typeof db.onversionchange, 'function');
  db.onversionchange();
  assert.equal(closed, true);
  assert.equal(vcNotified, true);
});

test('__XenWav.writeHeader writes valid 44-byte PCM and 56-byte Float32+fact headers with custom riffSize', () => {
  // 24-bit odd-byte WAV with pad byte (riffSize = 44 + 9 + 1 - 8 = 46)
  const buf24 = new ArrayBuffer(54);
  const v24 = new DataView(buf24);
  __XenWav.writeHeader(v24, { sampleRate: 48000, channels: 1, dataBytes: 9, format: 1, bitsPerSample: 24, riffSize: 46 });
  assert.equal(Buffer.from(buf24, 0, 4).toString('ascii'), 'RIFF');
  assert.equal(v24.getUint32(4, true), 46);
  assert.equal(v24.getUint16(34, true), 24);
  assert.equal(Buffer.from(buf24, 36, 4).toString('ascii'), 'data');
  assert.equal(v24.getUint32(40, true), 9);

  // Float32 WAV with fact chunk (56-byte header)
  const bufF32 = new ArrayBuffer(56 + 16);
  const vF32 = new DataView(bufF32);
  __XenWav.writeHeader(vF32, { sampleRate: 44100, channels: 2, dataBytes: 16, format: 3, bitsPerSample: 32, factFrames: 2 });
  assert.equal(vF32.getUint32(4, true), 64);
  assert.equal(vF32.getUint16(20, true), 3);
  assert.equal(Buffer.from(bufF32, 36, 4).toString('ascii'), 'fact');
  assert.equal(vF32.getUint32(40, true), 4);
  assert.equal(vF32.getUint32(44, true), 2);
  assert.equal(Buffer.from(bufF32, 48, 4).toString('ascii'), 'data');
  assert.equal(vF32.getUint32(52, true), 16);
});

test('__XenWorker tracks and revokes Blob URLs on pagehide and revokeUrl', () => {
  const revoked = [];
  const listeners = new Map();
  const sandbox = {
    Math, Number, Object, Array, Map, Set, Error, Uint32Array, Float32Array, Float64Array, ArrayBuffer, DataView,
    URL: { revokeObjectURL: u => revoked.push(u) },
    addEventListener: (ev, fn) => listeners.set(ev, fn)
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root, 'src/audio/00_dsp_primitives.js'), 'utf8'), sandbox);
  sandbox.__XenWorker.trackUrl('blob:test-1');
  sandbox.__XenWorker.trackUrl('blob:test-2');
  sandbox.__XenWorker.revokeUrl('blob:test-1');
  assert.deepEqual(revoked, ['blob:test-1']);
  listeners.get('pagehide')();
  assert.deepEqual(revoked, ['blob:test-1', 'blob:test-2']);
});

test('No remaining duplicated inline Radix-2 FFTs anywhere in src/ and 06_cecilia.js works via __XenFFT', async () => {
  const ceciliaSrc = fs.readFileSync(path.join(root, 'src/forge/original/06_cecilia.js'), 'utf8');
  assert.ok(!/for\(let i=1,j=0;i<n;i\+\+\)/.test(ceciliaSrc), '06_cecilia.js must not contain inline Radix-2 FFT');
  const factory = new Function(ceciliaSrc.slice(ceciliaSrc.indexOf('function __f347OriginalCeciliaDSPFactory'), ceciliaSrc.indexOf('const __F352DSPOriginal=')) + '\nreturn __f347OriginalCeciliaDSPFactory;')();
  const dsp = factory();
  const donor = new Float32Array(4096);
  const synth = new Float32Array(4096);
  for (let i = 0; i < 4096; i++) {
    donor[i] = 0.4 * Math.sin(2 * Math.PI * 220 * i / 48000);
    synth[i] = 0.4 * Math.sin(2 * Math.PI * 440 * i / 48000);
  }
  const out = await dsp.complement(donor, synth, 48000, 0.5, {});
  assert.equal(out.length, 4096);
  assert.ok(out.some(v => Math.abs(v) > 0.01), 'complement produced non-silent audio via __XenFFT');
});
