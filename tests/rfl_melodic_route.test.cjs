'use strict';
// RFL-ML-DIRECT-01: how a Melodic Loop reaches the Root Follow Loop (real functions from src/rooms/canonical.js and
// src/audio/rfl/03_nodal_direct.js, small stubs for the composer helpers).
//   built-in synths / Nodal / track pan  -> note pattern, synthesized (Nodal instruments embedded)
//   + sample blocks                      -> still the note pattern: synthesized notes + audio blocks (hybrid)
//   Entrophon                            -> synthesized too (instruments embedded, RFL-ML-DIRECT-02)
//   custom instruments                   -> rendered audio (the direct path cannot synthesize them yet)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const extract=require('./helpers/extract_function.cjs');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const canonical=read('src/rooms/canonical.js'),direct=read('src/audio/rfl/03_nodal_direct.js');
const box={globalThis:null,console,
 yW:(track,note)=>note.instrumentPresetOverride??track.instrumentPreset,
 L9e:({loopComposer:c})=>({sourceKind:'synth',renderMode:'direct',synthPattern:{tracks:c.tracks.map(t=>({...t})),notes:c.notes.map(n=>({...n})),activeTrackIds:c.tracks.map(t=>t.id)}}),
 entrophonFindInstrument:(preset,composer)=>preset.startsWith('entrophon:factory:')||preset==='entrophon:saved-1@1'?{name:preset,config:{attack:.01,release:.2}}:null,
 nodalFindInstrument:(preset,composer)=>preset==='nodal:factory:troodle'?{name:'Troodle',nodes:[1]}:composer?.nodalInstruments?.[preset]??null,
 __XenNodalModel:{normalize:x=>({...x,normalized:true})},
 isSavedEntrophonSound:id=>typeof id==='string'&&id.startsWith('entrophon:'),
 __mlCustomId:id=>typeof id==='string'&&id.startsWith('custom:')?id:null};
box.globalThis=box;vm.createContext(box);
vm.runInContext(direct,box);
vm.runInContext(['__mlRflUnsupportedPresets','__mlRflNodalBank','__mlRflEntrophonBank','__mlNodalRflConfig','__mlRflRouteLabel'].map(n=>extract(canonical,n)).join('\n')+
 '\nglobalThis.cfg=__mlNodalRflConfig;globalThis.label=__mlRflRouteLabel;',box);
const loop=(tracks,notes)=>({tracks:tracks.map(([id,preset,pan=0])=>({id,instrumentPreset:preset,enabled:true,pan})),notes:notes.map(([id,trackId,extra={}])=>({id,trackId,...extra})),nodalInstruments:{'nodal:project:x':{name:'Project X',nodes:[1,2]}}});

test('built-in synth loop: synthesized, no granulation',()=>{
 const c=loop([['a','subPulse']],[['n','a']]);
 assert.equal(box.cfg(c).sourceKind,'synth');assert.equal(box.cfg(c).renderMode,'direct');
 assert.match(box.label(c),/synthesized, no granulation/);
});
test('Nodal tracks (factory and project-only) are synthesized with the instruments embedded; track pan is no reason to render',()=>{
 const c=loop([['a','nodal:factory:troodle',-.8],['b','nodal:project:x',.5]],[['n1','a'],['n2','b'],['n3','a',{instrumentPresetOverride:'nodal:project:x'}]]);
 const r=box.cfg(c);
 assert.equal(r.sourceKind,'synth');
 assert.deepEqual(Object.keys(r.synthPattern.nodalInstruments).sort(),['nodal:factory:troodle','nodal:project:x']);
 assert.equal(r.synthPattern.nodalInstruments['nodal:project:x'].normalized,true,'normalized instrument travels with the entry');
});
test('raw audio blocks keep the pattern: synthesized notes plus audio blocks (hybrid)',()=>{
 const c=loop([['a','nodal:factory:troodle'],['s','sample:abc']],[['n','a'],['m','s']]);
 assert.equal(box.cfg(c).sourceKind,'synth');assert.match(box.label(c),/hybrid/);
 const d=loop([['a','subPulse']],[['n','a'],['m','a',{noteClass:'material-base'}]]);
 assert.match(box.label(d),/hybrid/);
});
test('Entrophon (factory and saved) is synthesized with the instruments embedded',()=>{
 const c=loop([['a','nodal:factory:troodle'],['e','entrophon:saved-1@1'],['f','entrophon:factory:glass@1']],[['n','a'],['m','e'],['k','f']]);
 const r=box.cfg(c);assert.equal(r.sourceKind,'synth');
 assert.deepEqual(Object.keys(r.synthPattern.entrophonInstruments).sort(),['entrophon:factory:glass@1','entrophon:saved-1@1']);
 assert.match(box.label(c),/synthesized, no granulation/);
 assert.throws(()=>box.cfg(loop([['e','entrophon:gone@1']],[['m','e']])),/Entrophon instrument missing/);
});
test('custom instruments: rendered audio (not synthesized in the Root Follow Loop yet)',()=>{
 const c=loop([['a','nodal:factory:troodle'],['e','custom:my-synth@1']],[['n','a'],['m','e']]);
 assert.equal(box.cfg(c).sourceKind,'material');assert.match(box.label(c),/rendered audio/);
 const off=loop([['a','subPulse'],['e','custom:my-synth@1']],[['n','a'],['m','e']]);off.tracks[1].enabled=false;
 assert.equal(box.cfg(off).sourceKind,'synth','a disabled track does not force rendering');
});
test('a Nodal instrument that cannot be found is an error, not a silent wrong sound',()=>{
 assert.throws(()=>box.cfg(loop([['a','nodal:gone']],[['n','a']])),/Nodal instrument missing/);
});
