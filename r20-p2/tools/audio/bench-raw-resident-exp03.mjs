// Cold, instrumented Node budget probe. This is not a browser deadline or sound certificate.
import { build } from 'esbuild';
import { performance } from 'node:perf_hooks';
const compiled=await build({stdin:{contents:`export {prepareRawFragment} from './src/features/xensonar/rootFollow/rawResident/rawFragmentPrepared';
export {RawResidentCore} from './src/features/xensonar/rootFollow/rawResident/rawResidentCore';
export {ROOT_FOLLOW_GRANULAR_PRESETS,normalizeRootFollowGranularSettings,buildRootFollowGranularRenderTuning} from './src/features/xensonar/rootFollow/rootFollowGranularSettings';`,resolveDir:process.cwd()},bundle:true,write:false,format:'esm',platform:'browser'});
const m=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const results=[];
for(const name of ['flowing','smooth','extreme-base','grainy','extreme-fragment']) {
  const settings=name.startsWith('extreme-')?m.normalizeRootFollowGranularSettings({preset:'custom',qualityMode:name==='extreme-fragment'?'fragment':'base',windowMs:120,stepMs:8,leadMs:132,maxGrainsPerWindow:48,microDensity:1.85,sourceSpread:1.55,jitter:1.2}):m.ROOT_FOLLOW_GRANULAR_PRESETS[name];
  const pcm=new Float32Array(96000);for(let i=0;i<pcm.length;i++)pcm[i]=Math.sin(i*.041)*.4;
  const core=new m.RawResidentCore(48000);core.load([pcm,pcm],48000,settings.qualityMode==='fragment'?m.prepareRawFragment([pcm,pcm],48000,1):null);
  core.arm({mode:settings.qualityMode,transportAnchorSec:0,desiredLoopDurationSec:2,loopStartSec:0,loopEndSec:2,stepSec:settings.stepMs/1000,
    windowSec:settings.windowMs/1000,rawTargetHz:330,entryRootHz:220,sessionAnchorHz:null,smoothedRootHz:null,tuning:m.buildRootFollowGranularRenderTuning(settings)},0);
  const output=[new Float32Array(128),new Float32Array(128)], times=[];let frame=0,energy=0;
  for(let i=0;i<6000;i++,frame+=128) {
    const start=performance.now();core.render(frame,output);const elapsed=performance.now()-start;
    if(i>=1000){times.push(elapsed);energy+=output[0][64]**2;}
  }
  times.sort((a,b)=>a-b);
  results.push({name,sampleRate:48000,framesPerQuantum:128,modeledQuantumMs:128/48,measuredQuanta:times.length,
    p50Ms:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)],p99Ms:times[Math.floor(times.length*.99)],
    maxMs:times.at(-1),peakPoolSlots:core.peakSlots,newWindows:core.windows,nonzeroEnergy:energy,fault:core.fault});
}
console.log(JSON.stringify({evidence:'instrumented warmed Node/V8; not UA/physical deadline qualification',results},null,2));
