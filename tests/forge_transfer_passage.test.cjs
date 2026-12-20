'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const create=vm.runInThisContext(fs.readFileSync('src/forge/rich_transfer/00_passage_source.js','utf8')+
 '\n__createForgeTransferPassages');
function audio(name='test.wav'){
 const left=Float32Array.from({length:4000},(_,i)=>i/4000);
 const right=Float32Array.from(left,x=>-x);
 return {fileName:name,sampleRate:1000,channelCount:2,leftSamples:left,rightSamples:right,
  monoSamples:left,importStartSec:0,importDurationSec:4};
}

test('Shared passage uses the committed Donor by default and the exact mask on request',async()=>{
 const source=audio(),model={hybrid:{}};
 const donor={source:{...source,importStartSec:.75,importDurationSec:1.75},model};
 const mask={sourceAsset:source,startSec:.2511,durationSec:1.2501};
 const active={kind:'active'},purple={kind:'mask'};
 const resolver=create({readDonor:()=>donor,readMask:()=>mask,readMaterial:()=>null,
  prepareDonor:async input=>{assert.equal(input.importStartSec,.251);assert.equal(input.importDurationSec,1.25);return {hybrid:{}};}});
 const activePhrase=await resolver.preparePhrase(active);
 assert.equal(activePhrase.model,model);
 assert.equal(activePhrase.passage.startSec,.75);
 const spectral=await resolver.resolve(purple);
 const phrase=await resolver.preparePhrase(purple);
 assert.equal(phrase.passage,spectral);
 assert.equal(spectral.left[0],source.leftSamples[251]);
 assert.equal(spectral.right[1249],source.rightSamples[1500]);
 assert.equal(spectral.durationSec,1.25);
 assert.notEqual(spectral.key,activePhrase.passage.key);
 assert.equal(resolver.peek(active).source,donor.source);
});

test('A changed library entry invalidates the resolved PCM and never falls back to the mask',async()=>{
 let asset=audio('same-name.wav');
 let fail=false;
 const lib={kind:'library',id:'saved'};
 const resolver=create({readDonor:()=>null,readMask:()=>({sourceAsset:audio()}),readMaterial:()=>null,
  loadLibrary:async()=>{
   if(fail)throw Error('This donor was not found.');
   return {name:'Saved clip',source:{sourceAsset:asset},selection:{fineLoopRange:{startSec:.5,durationSec:1}}};
  }});
 const first=await resolver.resolve(lib);
 assert.equal(resolver.peek(lib),first);
 assert.equal(first.label,'Saved clip');
 assert.equal(first.left.length,1000);
 asset={...asset,rightSamples:new Float32Array(asset.rightSamples.length)};
 resolver.clearLibrary();
 assert.equal(resolver.peek(lib),null);
 assert.notEqual((await resolver.resolve(lib)).key,first.key);
 fail=true;resolver.clearLibrary();
 await assert.rejects(resolver.resolve(lib),/not found/);
 assert.equal(resolver.peek(lib),null);
});

test('A library revision discards an in-flight passage and prevents a stale audition',async()=>{
 let settle;
 const lib={kind:'library',id:'saved'};
 const resolver=create({readDonor:()=>null,readMask:()=>null,readMaterial:()=>null,
  loadLibrary:()=>new Promise(resolve=>{settle=resolve;})});
 const request=resolver.resolve(lib);
 await Promise.resolve();
 resolver.clearLibrary();
 settle({source:{sourceAsset:audio()}});
 await assert.rejects(request,{name:'AbortError'});
 assert.equal(resolver.peek(lib),null);
});
