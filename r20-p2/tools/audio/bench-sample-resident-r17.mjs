import {performance} from 'node:perf_hooks';
import {build} from 'esbuild';
const compiled=await build({stdin:{contents:`export * from './src/features/xensonar/rootFollow/sampleResident/sampleResidentCore';export {prepareRawFragment} from './src/features/xensonar/rootFollow/rawResident/rawFragmentPrepared';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser'});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const results=[];
for(const notes of [1,8,32])for(const microCutSafety of [false,true]){
 const core=new m.SampleResidentCore(48000),pcm=[Float32Array.from({length:48000},(_,i)=>.2*Math.sin(i*.07)),Float32Array.from({length:48000},(_,i)=>.2*Math.sin(i*.11))];
 core.load(pcm,48000,m.prepareRawFragment(pcm,48000,1));
 for(let i=0;i<notes;i++){const error=core.arm({id:'n'+i,noteStart:.01,noteDuration:12,firstIndex:0,effectiveSec:.01,safeOffsetSec:.02,sliceDurationSec:.8,
 basePlaybackRate:1,peak:.5,fadeInSec:.01,fadeOutSec:.03,trackPan:i/Math.max(1,notes-1)*2-1,quality:'fragment',mode:'grainy',
 tuning:{maxGrains:64,grainWindowScale:.48,grainSpacingScale:.25,jitterScale:1,microCutSafety,microCutSearchRadiusMs:14},pitchCurves:[],gainFields:[]},0,i+1);if(error)throw Error(error);}
 const out=[new Float32Array(128),new Float32Array(128)],times=[];
 for(let q=0;q<550;q++){const t=performance.now();core.render(q*128,out);const elapsed=performance.now()-t;if(q>=50)times.push(elapsed);}
 times.sort((a,b)=>a-b);results.push({notes,microCutSafety,quantumMs:128/48000*1000,medianMs:times[250],p95Ms:times[475],p99Ms:times[495],maximumMs:times.at(-1),startedGrains:core.startedGrains,fault:core.fault});
}
console.log(JSON.stringify({scope:'Node CPU smoke benchmark, not browser/audio-device deadline qualification; 500 measured stereo quanta after 50 warmup quanta',results},null,2));
