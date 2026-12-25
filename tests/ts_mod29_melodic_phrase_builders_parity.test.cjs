'use strict';
// TS-MOD-29: the typed phrase builders return exactly the notes of the frozen pre-migration code (ids aside).
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), test = require('node:test');
const ROOT = path.resolve(__dirname, '..');
const { compileOne } = require(path.join(ROOT, 'tools/ts_module.cjs'));
const load = (name) => new Function(`${compileOne(path.join(ROOT, `src/ts/runtime/${name}.ts`))}\nreturn __XenTs_${name};`)();
const M = load('melodicPhraseBuilders'), D = load('melodicLoopDomain');
const legacy = new Function('D', `
 const QS=(e,t)=>D.normalizeMelodicNote(e,t),Ra=D.resolvePitchLineCount,om=()=>0,Xa=D.totalLoopStepsOf,QL=D.getChordVoicingIntervals,
  qL=D.clampUnit01,nl=D.clampMinDurationUnits,cn=D.resolveNoteStartUnit,__xenHasBuiltinCompositionScore=()=>false;
 ${fs.readFileSync(path.join(__dirname, 'fixtures/legacy_melodic_phrase_builders.js'), 'utf8')}
 return {Fi,w7,UL,lR};`)(D);
const composer = (lines, bars, stepsPerBar, compositionPresetId) => {
  const pitchLines = Array.from({ length: lines }, (_, i) => ({ id: `line-${i}`, hz: 880 * Math.pow(2, -i / 12), label: `L${i}` }));
  return { bars, stepsPerBar, beatsPerBar: 4, compositionPresetId, pitchLines, pitchSteps: D.buildPitchStepsFromLines(pitchLines, 220) };
};
const bare = (notes) => notes.map(({ id, ...note }) => (assert.match(id, /^[0-9a-f-]{36}$/), note));
const grids = [];
for (const lines of [1, 2, 7, 12, 36, 96]) for (const bars of [1, 3, 8]) for (const steps of [1, 6, 16, 32]) grids.push([lines, bars, steps]);

test('bass patterns', () => {
  let n = 0;
  for (const g of grids) for (const p of ['forge_braided', 'forge_rooted', 'offbeat', 'walking', 'arpeggio', 'forge_fractured', 'stotter', '']) {
    const c = composer(...g, 'jazz'), now = bare(M.buildBassPatternNotes(p, c));
    assert.deepEqual(now, bare(legacy.UL(p, c)), `${p} ${g}`); n += now.length;
  }
  assert.ok(n > 5000);
});
test('composition motifs of every track, pattern and preset', () => {
  let n = 0;
  for (const g of grids) for (const preset of ['jazz', 'classical', 'oriental', undefined])
    for (const track of ['bass', 'companion', 'aux', 'texture', 'instrument5']) for (const p of ['patternA', 'patternB', 'patternC', 'other']) {
      const c = composer(...g, preset), now = bare(M.buildTrackPatternNotes(track, p, c));
      assert.deepEqual(now, bare(legacy.lR(track, p, c)), `${preset} ${track} ${p} ${g}`); n += now.length;
    }
  assert.ok(n > 20000);
});
test('chords and single notes', () => {
  for (const g of grids) for (const voicing of ['triad', 'quartal', 'cluster', 'open5']) for (const root of [-3, 0, 5, 95]) for (const strumUnits of [undefined, 0, 1.4, 3]) {
    const c = composer(...g, 'jazz'), chord = { trackId: 'aux', rootChannelIndex: root, startUnit: 2, durationUnits: 3, velocity: 0.8, octaveOffset: 1, voicing, strumUnits };
    assert.deepEqual(bare(M.buildChordNotes(c, chord)), bare(legacy.w7(c, chord)));
    const note = { trackId: 'bass', channelIndex: root, startUnit: 1.5, durationUnits: 0.01, fadeInUnits: 0.3 };
    assert.deepEqual(bare([M.createLoopNote(c, note)]), bare([legacy.Fi(c, note)]));
  }
});
test('projects of the discovery wheel (preset "discovery") can change a track pattern: jazz phrases (the old code threw)', () => {
  const c = composer(36, 2, 16, 'discovery');
  assert.throws(() => legacy.lR('bass', 'patternA', c));
  assert.deepEqual(bare(M.buildTrackPatternNotes('bass', 'patternA', c)), bare(M.buildTrackPatternNotes('bass', 'patternA', { ...c, compositionPresetId: 'jazz' })));
});
