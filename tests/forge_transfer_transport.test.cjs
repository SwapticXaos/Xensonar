'use strict';

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const source=fs.readFileSync('src/forge/rich_transfer/00_transport.js','utf8');
const create=vm.runInThisContext(source.slice(0,source.indexOf('const __ForgeTransferTransport='))+
 '\n__createForgeTransferTransport');

function fixture(){
 const jobs=[];
 let stopped=0;
 const transport=create({
  play:(mode,options)=>new Promise((resolve,reject)=>jobs.push({mode,options,resolve,reject})),
  stopAudio:()=>{stopped++;}
 });
 return {transport,jobs,stopped:()=>stopped};
}

test('Replacement ignores late preparation, progress and completion',async()=>{
 const {transport,jobs,stopped}=fixture();
 const phrase=transport.start('phrase',{scope:'workshop'});
 jobs[0].options.onProgress(.65);
 assert.equal(transport.snapshot().progress,.65);
 const spectral=transport.start('spectral',{scope:'workshop'});
 assert.equal(stopped(),1);
 assert.equal(jobs[0].options.isCurrent(),false);
 jobs[0].options.onProgress(.95);
 jobs[0].options.onEnd();
 jobs[0].resolve(true);
 assert.equal(await phrase,false);
 assert.equal(transport.snapshot().mode,'spectral');
 assert.equal(transport.snapshot().phase,'preparing');
 assert.equal(transport.snapshot().progress,0);
 jobs[1].resolve(true);
 assert.equal(await spectral,true);
 assert.equal(transport.snapshot().phase,'playing');
 jobs[1].options.onEnd();
 assert.equal(transport.snapshot().phase,'idle');
});

test('Stop is scoped and discards late failures',async()=>{
 const {transport,jobs,stopped}=fixture();
 const task=transport.start('spectral');
 assert.equal(transport.stop('workshop'),false);
 assert.equal(jobs[0].options.isCurrent(),true);
 assert.equal(transport.stop('forge'),true);
 jobs[0].reject(Error('obsolete render'));
 assert.equal(await task,false);
 assert.equal(stopped(),1);
 assert.equal(transport.snapshot().error,null);
});

test('An active failure is shown and an engine interruption releases playback',async()=>{
 const {transport,jobs}=fixture();
 const failed=transport.start('phrase',{scope:'workshop'});
 jobs[0].reject(Error('No passage'));
 await assert.rejects(failed,/No passage/);
 assert.equal(transport.snapshot().error,'No passage');
 assert.equal(transport.snapshot().scope,'workshop');
 const task=transport.start('spectral');
 jobs[1].resolve(true);
 assert.equal(await task,true);
 jobs[1].options.onInterrupted();
 assert.equal(transport.snapshot().phase,'idle');
});
