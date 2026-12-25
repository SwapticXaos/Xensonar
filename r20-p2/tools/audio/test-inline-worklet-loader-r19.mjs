import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from 'esbuild';
const compiled = await build({ entryPoints: ['src/core/audio/inlineWorkletLoader.ts'], bundle: true,
  write: false, format: 'esm', platform: 'browser' });
const { loadInlineWorkletModule: load } = await import('data:text/javascript;base64,' + Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
let blobs = new Map(), revoked = [], events = [], attempts = [], protocol = 'file:';
globalThis.window = { location: { get protocol() { return protocol; } } };
URL.createObjectURL = blob => { const url = 'blob:mock/' + blobs.size; blobs.set(url, blob); return url; };
URL.revokeObjectURL = url => revoked.push(url);
const receipt = (event, detail) => events.push({ event, detail });
function fixture(fail = []) {
  attempts = []; events = []; revoked = []; blobs = new Map();
  return { audioWorklet: { async addModule(url) {
    attempts.push(url);
    const kind = url.startsWith('data:') ? 'data' : 'blob';
    if (fail.includes(kind)) throw new Error(kind + ' denied');
  } } };
}
let cases = 0;
async function test(name, fn) { await fn(); cases++; console.log('PASS', name); }
try {
  await test('file runtime uses DATA before a rejected blob path', async () => {
    const ctx = fixture(['blob']); await load(ctx, 'registerProcessor("ä", C);', 'test', receipt);
    assert.equal(attempts.length, 1); assert.ok(attempts[0].startsWith('data:application/javascript;'));
    assert.equal(decodeURIComponent(attempts[0].split(',')[1]), 'registerProcessor("ä", C);');
    assert.equal(blobs.size, 0); assert.equal(events.at(-1).event, 'data-module-loaded');
  });
  await test('file DATA rejection falls back to Blob and revokes after completion', async () => {
    const ctx = fixture(['data']); await load(ctx, 'source', 'test', receipt);
    assert.deepEqual(attempts.map(x => x.split(':')[0]), ['data', 'blob']);
    assert.deepEqual(revoked, [attempts[1]]); assert.equal(await blobs.get(attempts[1]).text(), 'source');
  });
  await test('server prefers Blob and DATA fallback handles rejected Blob', async () => {
    protocol = 'https:'; const ctx = fixture(['blob']); await load(ctx, 'source', 'test', receipt);
    assert.deepEqual(attempts.map(x => x.split(':')[0]), ['blob', 'data']);
    assert.equal(events.at(-1).event, 'data-module-fallback-loaded');
  });
  await test('Blob remains alive while addModule is pending', async () => {
    fixture(); let finish;
    const loading = load({ audioWorklet: { addModule: () => new Promise(r => finish = r) } }, 'source', 'test');
    assert.equal(revoked.length, 0); finish(); await loading; assert.equal(revoked.length, 1);
  });
  await test('both errors preserve transport and processor name', async () => {
    const ctx = fixture(['blob', 'data']);
    await assert.rejects(load(ctx, 'source', 'Particle Resident', receipt), /Particle Resident.*blob:blob denied.*data:data denied/);
    assert.equal(revoked.length, 1); assert.equal(events.at(-1).event, 'register-failed');
  });
  await test('absent AudioWorklet is explicit and allocates no URL', async () => {
    fixture(); await assert.rejects(load({}, 'source', 'Raw Resident'), /Raw Resident: AudioWorklet unavailable/);
    assert.equal(blobs.size, 0);
  });
  for (const [name, file, processor] of [
    ['Raw', 'rootFollow/rawResident/rawResidentProcessorSource.ts', 'xensonar-raw-resident-v1'],
    ['Sample', 'rootFollow/sampleResident/sampleResidentProcessorSource.ts', 'xensonar-sample-resident-v1'],
    ['Particle', 'audio/particleResident/particleResidentProcessorSource.ts', 'xensonar-particle-resident-v1'],
  ]) await test(`${name} generated DATA bundle registers its actual processor`, async () => {
    protocol = 'file:'; fixture();
    const source = JSON.parse(fs.readFileSync('src/features/xensonar/' + file, 'utf8').match(/SOURCE=(.*);/s)[1]);
    let registered;
    const ctx = { audioWorklet: { async addModule(url) {
      assert.ok(url.startsWith('data:')); const transported = decodeURIComponent(url.slice(url.indexOf(',') + 1));
      const scope = { AudioWorkletProcessor: class {}, registerProcessor: (n, c) => { registered = n; assert.equal(typeof c, 'function'); } };
      vm.createContext(scope); vm.runInContext(transported.replace(/export\{[^}]*\};?\s*$/, ''), scope);
    } } };
    await load(ctx, source, name); assert.equal(registered, processor);
  });
} finally { URL.createObjectURL = create; URL.revokeObjectURL = revoke; }
console.log(JSON.stringify({ suite: 'R19 embedded module transport (host simulation, no native browser)', cases }));
