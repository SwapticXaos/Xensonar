import {performance} from 'node:perf_hooks';
import {build} from 'esbuild';
const dir='src/features/xensonar/audio/particleResident/';
const compiled=await build({stdin:{contents:`export * from './${dir}particleResidentCore';export * from './${dir}particleResidentPrepared';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm'});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const prepareStart=performance.now(),bank=m.prepareParticleWaveBank(),prepareMs=performance.now()-prepareStart;
const results=[];
for(const [name,count,stages,routeMask] of [['64 main / 7 buses',64,1,127],['32 body / 3 filters',32,3,128],['32 body / 7 buses stress',32,3,127]]) {
 const core=new m.ParticleResidentCore(48000);core.load(bank);
 for(let i=0;i<count;i++) {
  const r=new Float64Array(m.PARTICLE_RECORD_WORDS),filters=stages===1?[{type:'lowpass',frequency:3000,q:8}]:[
   {type:'bandpass',frequency:1200+i*10,q:5},{type:'highpass',frequency:120,q:1},{type:'lowpass',frequency:4000,q:1}];
  m.encodeParticleOscillator(r,i+1,routeMask,{frequency:120+i*23,type:['sine','triangle','square','sawtooth'][i%4],filters,
   envelope:{start:.005,peakAt:.012,releaseAt:3.1,stop:4.8,floor:.0001,peak:.01,mode:'target',timeConstant:.2,floorAt:4.8}},48000,0);
  if(core.arm(r,0))throw Error('arm');
 }
 const outputs=Array.from({length:16},()=>[new Float32Array(128)]),values=[];let peak=0;
 for(let n=0;n<750;n++) {const start=performance.now();core.render(n*128,outputs);if(n>=100)values.push(performance.now()-start);
  for(const c of outputs)for(const v of c[0]){if(!Number.isFinite(v))throw Error('nonfinite');peak=Math.max(peak,Math.abs(v));}
 }
 values.sort((a,b)=>a-b);results.push({name,voices:core.activeCount,cost:core.filterCost,medianMs:values[values.length>>1],p95Ms:values[Math.floor(values.length*.95)],
  p99Ms:values[Math.floor(values.length*.99)],maxMs:values.at(-1),quantumMs:128/48000*1000,peak,fault:core.fault});
}
console.log(JSON.stringify({qualification:'Node CPU smoke only; no browser/audio-device deadline or native CPU comparison',prepareMs,bankBytes:bank.byteLength,results},null,2));
