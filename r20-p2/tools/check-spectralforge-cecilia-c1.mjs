import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import ts from './typescript-runtime.mjs';
const cache=new Map();
function load(file) {file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;const m={exports:{}};cache.set(file,m);
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 new Function('module','exports','require',js)(m,m.exports,id=>load(path.resolve(path.dirname(file),id+'.ts')));return m.exports;}
// Pure DSP harness: AudioBuffer is only the result container, synthesis remains real.
globalThis.AudioBuffer=class {constructor({length,sampleRate,numberOfChannels}){this.sampleRate=sampleRate;this.length=length;this.duration=length/sampleRate;this.data=Array.from({length:numberOfChannels},()=>new Float32Array(length));}getChannelData(i){return this.data[i];}};
const base='src/features/l3lab/spectralForge/';
const {SpectralData}=load(base+'audio/SpectralData.ts');
const {renderCarrierIntegralBertHarmonicPolytracePreviewBuffer:render}=load(base+'integral/carrierIntegralBertHarmonicPolytracePreview.ts');
const {resolveReaderParams,normalizeReaderSettings}=load(base+'integral/carrierIntegralReaderSettings.ts');
const {normalizeCarrierIntegralSynthLabSelection}=load(base+'integral/carrierIntegralSynthLab.ts');
const {createCeciliaVoice}=load(base+'integral/carrierIntegralCeciliaVoice.ts');
const option=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1];};
const out=path.resolve(option('--out')??'reports/cecilia-c1');fs.mkdirSync(out,{recursive:true});
function wav(name,pcm,sr=48000) {const b=Buffer.alloc(44+pcm.length*2);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.length*2,40);pcm.forEach((x,i)=>b.writeInt16LE(Math.round(Math.min(1,Math.max(-1,x))*32767),44+i*2));fs.writeFileSync(path.join(out,name+'.wav'),b);}
function stats(pcm) {let peak=0,power=0;for(const x of pcm){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));power+=x*x;}return {peak,rms:Math.sqrt(power/pcm.length)};}
function delta(a,b){return Math.sqrt(a.reduce((sum,x,i)=>sum+(x-b[i])**2,0)/a.length);}
const line=new SpectralData(120,65),figure=new SpectralData(120,65),empty=new SpectralData(120,65);
for(let x=0;x<120;x++) {line.set(x,32,.85);if(x>=43&&x<=56)continue;const y=Math.round(32+8*Math.sin(x/18));figure.set(x,y,x>90?.25:.85);if(x>65)figure.set(x,20,.55);}
const opts={spectralData:figure,durationSec:3,sampleRate:48000,baseHz:200,gain:.48,maxVoices:16,timbre:'vocal'};
const checks=[], clips=[];
function capture(name,result){const pcm=result.buffer.getChannelData(0);const s=stats(pcm);assert.ok(s.peak<1);wav(name,pcm);clips.push({name,...s});return pcm;}
const current=render(opts),pcm=capture('cecilia_c1_figur',current);
assert.ok(stats(pcm).rms>.01);assert.equal(current.buffer.duration,3);
assert.equal(delta(pcm,render(opts).buffer.getChannelData(0)),0);checks.push('deterministic native DSP, duration and finite bounded output');
assert.equal(stats(render({...opts,spectralData:empty}).buffer.getChannelData(0)).peak,0);
const gap=pcm.slice(Math.round(3*48000*.42),Math.round(3*48000*.45));assert.equal(stats(gap).peak,0);checks.push('empty figure and interior painted pause remain silent');
const changes={vowel:3.4,formantShift:-7,breath:.85,presence:.95,vibratoCents:0,vibratoHz:7.5,humanize:1,attackMs:220,releaseMs:250,glideMs:160,maxVoices:1,outputGain:.25};
for(const [key,value] of Object.entries(changes)) {
 const result=render({...opts,readerSettings:{vocal:{[key]:value}}});
 assert.notEqual(result.audioIdentityKey,current.audioIdentityKey);
 const changed=result.buffer.getChannelData(0),difference=delta(pcm,changed);assert.ok(difference>1e-4,`${key}: no actual DSP effect`);
 clips.push({control:key,value,difference,...stats(changed)});
 if(['vowel','breath','vibratoCents'].includes(key)) capture('cecilia_c1_'+key,result);
}
assert.equal(stats(render({...opts,readerSettings:{vocal:{outputGain:0}}}).buffer.getChannelData(0)).peak,0);
checks.push('all 12 visible Cecilia controls reach samples; zero output gain is true silence');
for(const vowel of [0,1,2,3,4]) {
 const parameters=resolveReaderParams('vocal',{vocal:{vowel,vibratoCents:0,humanize:0,breath:0}});
 const voice=createCeciliaVoice(parameters,48000,1);const data=Float32Array.from({length:48000},(_,i)=>voice(0,200,i/48000)*.35);
 wav('cecilia_c1_vokal_'+vowel,data); // same 200 Hz source for objective vowel/F0 analysis
}
const persisted=normalizeCarrierIntegralSynthLabSelection({readerSettings:{vocal:{vowel:2.4,breath:.7},fm:{fmDepth:2},acid:{acidColor:.4}}});
const restored=normalizeCarrierIntegralSynthLabSelection(JSON.parse(JSON.stringify(persisted)));
assert.deepEqual(restored.readerSettings,persisted.readerSettings);assert.equal(resolveReaderParams('vocal',restored.readerSettings).vowel,2.4);
assert.equal(resolveReaderParams('fm',restored.readerSettings).fmDepth,2);
assert.deepEqual(normalizeReaderSettings({vocal:{vowel:NaN,formantShift:100,maxVoices:-10}}),{vocal:{formantShift:10,maxVoices:1}});
checks.push('independent path banks, JSON/project normalization and malformed-input clamps');
for (const depth of [0,45]) {
 const voice=createCeciliaVoice(resolveReaderParams('vocal',{vocal:{vibratoCents:depth,humanize:0,breath:0}}),48000,1);
 wav('cecilia_c1_vibrato_'+depth,Float32Array.from({length:96000},(_,i)=>voice(0,200,i/48000)*.35));
}
const baseline=option('--baseline');
if(baseline) {
 const old=load(path.join(baseline,base+'integral/carrierIntegralBertHarmonicPolytracePreview.ts')).renderCarrierIntegralBertHarmonicPolytracePreviewBuffer;
 capture('cecilia_f1_figur',old(opts));
 capture('cecilia_f1_ton_200',old({...opts,spectralData:line,durationSec:1}));
 for(const timbre of ['fm','acid']) {const a=render({...opts,timbre}),b=old({...opts,timbre});assert.equal(a.audioIdentityKey,b.audioIdentityKey);assert.equal(delta(a.buffer.getChannelData(0),b.buffer.getChannelData(0)),0);}
 checks.push('Antonia/Bert defaults sample-identical and key-identical to F1');
}
for(const [timbre,key,value] of [['fm','fmDepth',3],['acid','acidColor',.1]]) {
 const normal=render({...opts,timbre}),changed=render({...opts,timbre,readerSettings:{[timbre]:{[key]:value}}});assert.ok(delta(normal.buffer.getChannelData(0),changed.buffer.getChannelData(0))>.001);
}
checks.push('Antonia FM-depth and Bert fold-color change their real engines');
const native=option('--native-evidence');
if(native) {
 const meta=JSON.parse(fs.readFileSync(path.join(native,'native_project_params.json'),'utf8'));
 const raw=fs.readFileSync(path.join(native,'native_project_spectrum.bin'));
 const spectralData=new SpectralData(2048,512);spectralData.restoreData(new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)));
 const expected=render({spectralData,durationSec:meta.bars*4*60/meta.bpm,sampleRate:48000,baseHz:meta.rootHz,gain:.48,maxVoices:16,timbre:'vocal',readerSettings:meta.readerSettings}).buffer.getChannelData(0);
 const actual=fs.readFileSync(path.join(native,'native_cecilia_export.wav'));assert.equal(actual.length,44+expected.length*2);
 let maxPcmDelta=0;
 for(let i=0;i<expected.length;i++) {const x=Math.fround(expected[i]*meta.previewGain);const q=Math.trunc(Math.max(-1,Math.min(1,x))*(x<0?32768:32767));maxPcmDelta=Math.max(maxPcmDelta,Math.abs(q-actual.readInt16LE(44+i*2)));}
 assert.ok(maxPcmDelta<=1,`native export diverges from reader renderer by ${maxPcmDelta} PCM units`);
 checks.push(`native UI-export equals the same reader DSP (max ${maxPcmDelta} PCM-unit error)`);
}
fs.writeFileSync(path.join(out,'dsp-results.json'),JSON.stringify({checks,clips},null,2));
console.log(JSON.stringify({checks,clips:clips.length,out},null,2));
