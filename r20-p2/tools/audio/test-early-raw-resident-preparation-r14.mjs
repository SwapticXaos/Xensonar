import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { build } from 'esbuild';
import { context } from './fixtures/root-follow-node-shell.mjs';

globalThis.window={setTimeout:()=>1,clearTimeout(){},dispatchEvent(){}};
globalThis.AudioScheduledSourceNode=class{};
const sourceTs=fs.readFileSync('src/features/xensonar/rootFollow/rawResident/rawResidentProcessorSource.ts','utf8');
const actualSource=JSON.parse(sourceTs.match(/SOURCE=(.*);/s)[1]);
let queue=[]; const nodes=[];
function port(){return {onmessage:null,closed:false,close(){this.closed=true;},postMessage(message){const receiver=this.peer;queue.push(()=>{if(!receiver.closed)receiver.onmessage?.({data:structuredClone(message)});});}};}
function flush(){let n=0;while(queue.length){assert.ok(n++<1000);queue.shift()();}}
async function turns(){for(let i=0;i<6;i++)await Promise.resolve();}
globalThis.AudioWorkletNode=class{
  constructor(ctx,name,options){this.ctx=ctx;this.connections=[];this.disconnected=false;this.port=port();const dspPort=port();this.port.peer=dspPort;dspPort.peer=this.port;
    const env={Float32Array,Float64Array,ArrayBuffer,Math,Number,sampleRate:ctx.sampleRate,currentFrame:Math.floor(ctx.currentTime*ctx.sampleRate),
      AudioWorkletProcessor:class{constructor(){this.port=dspPort;}},registerProcessor:(n,c)=>{assert.equal(n,name);env.Ctor=c;}};
    vm.createContext(env);vm.runInContext(actualSource.replace(/export\{[^}]*\};?\s*$/,''),env);this.processor=new env.Ctor(options);nodes.push(this);}
  connect(d){this.connections.push(d);} disconnect(){this.disconnected=true;}
};
const compiled=await build({stdin:{contents:`export * from './src/features/xensonar/rootFollow/rawResident/rawResidentBridge';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser',define:{'import.meta.env':JSON.stringify({VITE_XENSONAR_RAW_RESIDENT_DEFAULT:'1'})}});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
assert.equal(typeof m.prepareRawResident, 'function', 'R14 must expose the existing bridge cold-preparation phase separately from arm');

const ctx=context();ctx.audioWorklet={addModule:()=>Promise.resolve()};
const pcm=new Float32Array(96000);for(let i=0;i<pcm.length;i++)pcm[i]=Math.sin(i*.1)*.3;
const buffer={duration:2,length:pcm.length,sampleRate:48000,numberOfChannels:1,getChannelData:()=>pcm,copyFromChannel:(out,_c,start=0)=>out.set(pcm.subarray(start,start+out.length))};
const refs={tokenRef:{current:1}};
const program={mode:'base',transportAnchorSec:0,desiredLoopDurationSec:2,loopStartSec:0,loopEndSec:2,stepSec:.04,windowSec:.07,rawTargetHz:220,entryRootHz:220,sessionAnchorHz:null,smoothedRootHz:null,tuning:{grainWindowScale:1,grainSpacingScale:1,jitterScale:1,sourceDurationScale:1,maxGrains:12,microCutSafety:0,microCutSearchRadiusMs:0,sourceStartGuardMs:0,grainTimeDitherMs:0,grainSourceDitherMs:0}};

const prepared=m.prepareRawResident({ctx,refs,buffer,entryId:'raw',eligible:true,mode:'base'});
assert.equal(prepared,true,'eligible cold candidate should begin preparation');
await turns();flush();
assert.equal(m.readRawResidentStatus().state,'ready','cold preparation should reach Ready without any destination');
assert.equal(nodes.length,1,'cold preparation must create exactly one resident processor');
assert.equal(nodes[0].connections.length,0,'cold preparation must not build/connect the audible graph');

const destination=ctx.createGain();
const result=await m.tryRawResident({ctx,refs,buffer,entryId:'raw',destination,eligible:true,program,firstWindowSec:.08});
assert.equal(result.handled,true,'the already-ready candidate should arm on the first scheduling call');
assert.equal(nodes.length,1,'arming a prepared candidate must not duplicate PCM/worklet preparation');
assert.equal(nodes[0].connections.length,1,'destination is bound only at arm time');
assert.equal(nodes[0].connections[0],destination);
flush();
assert.equal(m.readRawResidentStatus().state,'owned');

const playback=fs.readFileSync('src/features/xensonar/material/useRootFollowLoopPlayback.ts','utf8');
assert.match(playback,/prepareRootFollowMaterialResidentCandidate\(/,'material/session setup must kick cold resident preparation before render-window materialization');

m.stopAllRawResidents();flush();
console.log(JSON.stringify({pass:true,scope:'R14 cold Raw Resident preparation is separate from audible arm/handoff'},null,2));
