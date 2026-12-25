import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import {root} from './c11-test-harness.mjs';
import {installAudioClock} from './c11-host-test-harness.mjs';

async function product(parent=false) {
  const result=await build({stdin:{contents:`
    export {useBrowserWaveStarterImplant} from './src/features/xensonar/browserImplant/useBrowserWaveStarterImplant';
    export {createWaveStarterDirectSafeLane} from './src/features/xensonar/audio/waveStarterDirectSafeLane';
    export {asLegacy9061WaveStarterDirectOptions} from './src/features/xensonar/audio/waveStarter9061DirectContract';
  `,resolveDir:root},bundle:true,write:false,format:'esm',platform:'browser',
  define:{'import.meta.env.VITE_XENSONAR_BROWSER_IMPLANT_DEFAULT':'"1"'},plugins:[{name:'controlled-react-shell',setup(b){
    b.onResolve({filter:/^react$/},()=>({path:'react',namespace:'react-test'}));
    b.onLoad({filter:/.*/,namespace:'react-test'},()=>({contents:`
      export const useRef=v=>({current:v});export const useCallback=f=>f;
      export const useState=v=>[typeof v==='function'?v():v,()=>{}];
      export const useEffect=f=>globalThis.__mounts.push(f);export const useMemo=f=>f();`,loader:'js'}));
    b.onLoad({filter:/liveMasterBusRuntimeBoundary\.ts$/},()=>({contents:'export const getLiveMasterBusRuntime=ctx=>ctx.destination;',loader:'ts'}));
    b.onLoad({filter:/useBrowserWaveStarterImplant\.ts$/},args=>{
      let contents=parent?fs.readFileSync(path.join(root,'tools/audio/fixtures/direct-hook-400-1.ts.txt'),'utf8'):fs.readFileSync(args.path,'utf8');
      contents=contents.replace('const plan = buildResolvedWaveStarterNativeCorePlan({','globalThis.__builds++;const plan = buildResolvedWaveStarterNativeCorePlan({');
      return {contents,loader:'ts',resolveDir:path.dirname(args.path)};
    });
  }}]});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
}
const old=await product(true),current=await product();
const originalPerformance=globalThis.performance;
Object.defineProperty(globalThis,'performance',{configurable:true,value:{now:()=>1000}});
const cases=[];
try {
  for(const sab of [false,true]) for(const [version,api] of [['400.1',old],['400.3',current]]) {
    for(const [age,transportBlocks] of [[0,0],[6,0],[10,0],[19,0],[21,0],[10,3],[10,4]]) {
      const rig=installAudioClock({sab});globalThis.__mounts=[];globalThis.__builds=0;
      const direct=api.useBrowserWaveStarterImplant({audioCtx:rig.ctx,liveMasterBusRuntimeRefs:{}});
      const cleanups=globalThis.__mounts.map(f=>f()).filter(f=>typeof f==='function');
      for(let n=0;n<200&&!(rig.instances[0]?.processor.ready&&!rig.instances[0]?.processor.muted);n++)await new Promise(r=>setTimeout(r,5));
      assert(rig.instances[0]?.processor.ready);
      let legacy=0;
      const lane=api.createWaveStarterDirectSafeLane({nowMs:()=>1000,getAudioFrame:()=>rig.realm.currentFrame,
        getPressureBias:()=>0,getActiveScheduledToneCount:()=>0,
        emitDirectAttack:(_f,_s,opt)=>{
          const options=api.asLegacy9061WaveStarterDirectOptions(opt);
          if(!direct.tryAttack({frequencyHz:440,volume:.3,isSector:false,requestedAtMs:options.requestedAtMs,soundId:'glass_ping'}))legacy++;
        }});
      lane.request(440,false,{requestedAtMs:1000-age,keyboardGestureSource:'keyboard-direct'});
      await rig.pump();rig.realm.currentFrame+=128*transportBlocks;
      let onset=-1;
      for(let q=0;q<8;q++){
        await rig.render();const n=rig.instances[0].outputs[0][0].findIndex(v=>Math.abs(v)>1e-9);
        if(onset<0&&n>=0)onset=q*128+n;
      }
      const audible=version==='400.3'?age+transportBlocks*128/48<=20:age<=5&&transportBlocks===0;
      assert.equal(onset>=0,audible,`${version}, age=${age}, delay=${transportBlocks}`);
      if(audible)assert.equal(onset,version==='400.3'?0:256);
      assert.equal(legacy,0,'owned rejection must never spill into a second renderer');
      const expectedBuilds=version==='400.3'?(age<=20?1:0):(age<=5?1:0);
      assert.equal(globalThis.__builds,expectedBuilds,'reject stale producer input before plan construction');
      cases.push({version,transport:sab?'SAB':'MessagePort',ageMs:age,transportBlocks,onsetFrames:onset,plansBuilt:globalThis.__builds,legacyFallbacks:legacy});
      lane.dispose();for(const cleanup of cleanups)cleanup();await rig.pump();
    }
  }
} finally {Object.defineProperty(globalThis,'performance',{configurable:true,value:originalPerformance});}
console.log(JSON.stringify({pass:true,physicalAudio:false,proof:'actual direct gate/options/hook/host/processor/WASM; React and AudioContext shells mocked',cases},null,2));
