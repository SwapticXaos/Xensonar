'use strict';
// A song keeps the synth sounds it uses, and plays them in another library without touching it (src/ts/live/songSounds.ts).
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const { SONG_SOUNDS } = require('./helpers/direct_synth_adapter.cjs');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plain = (v) => JSON.parse(JSON.stringify(v));

/** One browser profile: its own storage, its own bank, the real store that Holomorph and Classic share. */
function profile() {
  const kept = new Map();
  const box = { console, setTimeout, clearTimeout, addEventListener() {}, document: { addEventListener() {} },
    localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)), removeItem: (k) => void kept.delete(k) } };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(SONG_SOUNDS + read('src/mix/01c_sound_panel.js') + ';globalThis.make=__xenSoundStore;globalThis.S=__XenTs_songSounds', box);
  const store = box.make({ key: 'k', format: 'f', prefix: 'demo:', clean: (p) => ({ a: +p?.a || 0 }), factory: () => [{ id: 'factory:One', name: 'One', hint: '', params: { a: 1 } }] });
  return { kept, store, bank: box.S.songSounds, normalize: box.S.normalizeSongSounds, texts: box.S.textsIn };
}
const song = (sounds) => ({ version: 1, sounds });
const ONE = 'demo:factory:One';

test('an own sound of A plays in B with the same values; the library of B stays as it was', () => {
  const A = profile(), B = profile();
  const id = A.store.saveAs(ONE, 'Mine');
  A.store.edit(id, { a: 7 });
  const taken = song({ [id]: { name: A.store.find(id).name, params: A.store.params(id) } });
  assert.equal(B.store.params(id), null);
  const before = JSON.stringify([...B.kept]);
  B.bank.install(B.normalize(taken));
  assert.deepEqual(plain(B.store.params(id)), { a: 7 });
  assert.ok(B.store.isFromSong(id) && !B.store.isOwn(id));
  assert.ok(B.store.list().some((s) => 'demo:' + s.id === id && s.name === 'Mine · Song'), 'the menu shows it');
  B.store.edit(id, { a: 8 });
  assert.deepEqual(plain(B.store.params(id)), { a: 8 });
  assert.deepEqual(plain(B.bank.get(id).params), { a: 8 }, 'the edit belongs to the song');
  assert.equal(JSON.stringify([...B.kept]), before);
  const copy = B.store.saveAs(id, 'Kept');
  assert.ok(B.store.isOwn(copy));
  assert.deepEqual(plain(B.store.params(copy)), { a: 8 });
});

test('a sound that exists in both keeps its local version, and gets it back with the next song or Reset', () => {
  const B = profile();
  B.store.edit(ONE, { a: 2 });
  B.bank.install(song({ [ONE]: { name: 'One', params: { a: 5 } } }));
  assert.deepEqual(plain(B.store.params(ONE)), { a: 5 });
  assert.ok(B.store.isEdited(ONE));
  B.bank.install(song({}));
  assert.deepEqual(plain(B.store.params(ONE)), { a: 2 });
  B.bank.install(song({ [ONE]: { name: 'One', params: { a: 5 } } }));
  B.store.edit(ONE, null);
  assert.deepEqual(plain(B.store.params(ONE)), { a: 2 });
  assert.equal(B.bank.get(ONE), null);
});

test('once song and library agree, the library leads again and the song lets go', () => {
  const B = profile();
  let saves = 0;
  B.bank.subscribe((replaced) => { if (!replaced) saves++; });
  B.bank.install(song({ [ONE]: { name: 'One', params: { a: 1 } } }));
  assert.ok(!B.store.isFromSong(ONE));
  assert.equal(B.bank.get(ONE), null);
  assert.equal(saves, 1, 'the working copy hears of it, so that the old version does not come back after a reload');
  B.store.edit(ONE, { a: 3 });
  assert.deepEqual(plain(B.store.params(ONE)), { a: 3 });
});

test('Save takes the version of the song over into an own sound', () => {
  const B = profile(), id = B.store.saveAs(ONE, 'Mine');
  B.bank.install(song({ [id]: { name: 'Mine', params: { a: 9 } } }));
  assert.ok(B.store.commit(id));
  assert.deepEqual(plain(B.store.find(id).params), { a: 9 });
  assert.ok(!B.store.isFromSong(id) && !B.store.isEdited(id));
});

test('damaged, oversized or newer data is refused; an old song is simply without sounds', () => {
  const { normalize, texts } = profile(), ok = { name: 'x', params: {} };
  assert.deepEqual(plain(normalize(undefined)), { version: 1, sounds: {} });
  assert.throws(() => normalize({ version: 2, sounds: {} }), /newer version/);
  assert.throws(() => normalize({ version: 1 }), /damaged/);
  for (const bad of [null, { name: 'x' }, { params: {} }, { name: 'x', params: { a: 'y'.repeat(70000) } }]) assert.throws(() => normalize(song({ 'demo:a': bad })), /damaged: demo:a/);
  assert.throws(() => normalize(song({ 'no prefix': ok })), /damaged/);
  assert.throws(() => normalize(song(Object.fromEntries(Array.from({ length: 65 }, (_, i) => ['demo:' + i, ok])))), /more than 64/);
  assert.deepEqual([...texts({ a: 'x', b: ['y', { c: 'x' }], d: 1, e: null })], ['x', 'y']);
});

test('the registry asks the family of every text in a lane, and the working copy takes only what the song brought', () => {
  const box = { console: { ...console, warn() {} }, setTimeout, clearTimeout, addEventListener() {} };
  box.window = box;
  vm.createContext(box);
  vm.runInContext(require('./helpers/direct_synth_adapter.cjs').DIRECT_SYNTH_ADAPTER + read('src/mix/01b_synth_registry.js') + ';globalThis.R=__XenSynthRegistry;globalThis.B=__XenTs_songSounds.songSounds', box);
  box.R.register({ id: 'demo', label: 'Demo', prefix: 'demo:', match: (id) => id.startsWith('demo:'), entries: () => [{ value: 'demo:a', label: 'A' }], trigger() {},
    songSound: (_, id) => (id === 'demo:a' ? { id, name: 'A', params: { a: 1 } } : null) });
  const lanes = { wave: { sound: 'demo:a', other: 'x' }, keyboard: { keys: ['demo:gone'] } };
  // Classic answers for every other text and is not loaded here.
  vm.runInContext('globalThis.__XenClassicSounds={songSound:()=>null,entries:()=>[]}', box);
  assert.deepEqual(plain(box.R.captureSongSounds(lanes, true).sounds), { 'demo:a': { name: 'A', params: { a: 1 } } });
  assert.deepEqual(plain(box.R.captureSongSounds(lanes, false).sounds), {});
  box.B.install(song({ 'demo:b': { name: 'B', params: { a: 2 } } }));
  assert.deepEqual(Object.keys(box.R.captureSongSounds(lanes, false).sounds), ['demo:b']);
  assert.ok(box.R.entriesFor('wave').some((e) => e.value === 'demo:b' && e.label === 'B · Song'));
});
