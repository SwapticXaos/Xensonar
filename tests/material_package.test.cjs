const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function fixture() {
  const read = file => fs.readFileSync(path.join(__dirname, '../src/audio', file), 'utf8');
  const source = read('01b_material_library_and_rfl_bank.js');
  const barsStart = source.search(/const\s+__xenMaxPatternBars\s*=/);
  const bars = source.slice(barsStart, source.indexOf('function __xenParseAudioMaterialBars'));
  const calls = [];
  const write = Promise.resolve();
  const context = vm.createContext({
    qT: 'xensonar-material-v1', u3: 108, __xenMaterialImportBusy: false,
    URL: { createObjectURL: () => 'blob:test' },
    uh() {}, Ww: new Set(), Ei: { entries: [{id:'glass'}, {id:'other'}] },
    __materialNextWrite() {},
    GS(entries) { calls.push(entries.map(entry => entry.id).join(',')); },
    KT() { calls.push('write'); return write; },
    Vw(event) { calls.push(event); }
  });
  vm.runInContext(bars + '\n' + read('materialPackage.js'), context);
  return {api: context, calls, write};
}

test('a fractional loop keeps separate boundaries, a missing root and independent marker copies', () => {
  const {api} = fixture();
  const blob = new Blob(['fixture']);
  const meta = {stableId:' glass ', role:'loop', name:'Glass', bars:0.5, tempo16:480,
    durationSec:2, loopStartSec:0.25, loopEndSec:1.75, intendedLoopDurationSec:1, guideMarkers:[0, 4]};
  const pkg = api.createMaterialPackageFromExport(meta, blob);
  assert.equal(api.validateMaterialPackage(pkg).length, 0);
  const entry = api.packageToMaterialEntry(pkg);
  assert.equal(entry.id, 'glass');
  assert.equal(entry.blob, blob);
  assert.equal(entry.rootHz, null);
  assert.equal(entry.bars, 0.5);
  assert.equal(entry.bpm, 120);
  assert.deepEqual([entry.durationSec, entry.loopStartSec, entry.loopEndSec, entry.intendedLoopDurationSec], [2,0.25,1.75,1]);
  meta.guideMarkers[0] = 9;
  entry.guideMarkers[1] = 8;
  assert.deepEqual(pkg.guide.markers16, [0,4]);
});

test('registration replaces by ID and exposes the same pending write to the caller', () => {
  const {api, calls, write} = fixture();
  const pkg = api.createMaterialPackageFromExport({
    stableId:'glass', name:'Glass', role:'loop', bpm:120, bars:1, renderMode:'live-pcm'
  }, new Blob(['fixture']));
  let observed;
  const entry = api.registerExternalMaterialPackage(pkg, promise => { observed = promise; });
  assert.equal(entry.bpm, 120);
  assert.equal(observed, write);
  assert.deepEqual(calls, ['glass,other', 'write', 'registered']);
});

test('invalid packages never reach the catalog or persistence queue', () => {
  const {api, calls} = fixture();
  assert.throws(() => api.registerExternalMaterialPackage({}), /missing audio blob/);
  assert.deepEqual(calls, []);
});

test('the file manifest references the WAV without mutating the in-memory package', () => {
  const {api} = fixture();
  const blob = new Blob(['fixture']);
  const pkg = api.createMaterialPackageFromExport({name:'Glass', role:'sample', durationSec:2}, blob);
  const manifest = api.createMaterialManifest(pkg, 'glass.wav');
  assert.equal(manifest.audio.fileName, 'glass.wav');
  assert.equal(manifest.audio.durationSec, 2);
  assert.equal('blob' in manifest.audio, false);
  assert.equal(pkg.audio.blob, blob);
});

test('a rendered Forge loop keeps its authored tempo through registration and hydration', () => {
  const {api} = fixture();
  const blob = new Blob(['fixture']);
  for (const bpm of [75, 120, 144]) {
    const meta = {
      stableId:'glass', name:'Glass', role:'loop', bpm, bars:1, beatsPerBar:4,
      durationSec:240 / bpm, workspaceOrigin:'spectral-forge-rendered-hearing'
    };
    const register = input => api.registerExternalMaterialPackage(api.createMaterialPackageFromExport(input, blob));
    const entry = register(meta);
    assert.equal(entry.bpm, bpm);
    assert.equal(entry.intendedLoopDurationSec, 240 / bpm);
    assert.equal(api.normalizeMaterialMetadata(structuredClone(entry)).bpm, bpm);
    assert.equal(register({...meta, workspaceOrigin:undefined}).bpm, 108);
    assert.equal(register({...meta, bpm:undefined}).bpm, 108);
  }
});
