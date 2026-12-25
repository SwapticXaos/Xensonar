import fs from 'node:fs';
import { build } from 'esbuild';
const entry = `
import { loadInlineWorkletModule } from './src/core/audio/inlineWorkletLoader';
import { XENSONAR_C11_WORKLET_SOURCE as C11 } from './src/features/xensonar/browserImplant/generated/xensonarC11WorkletSource';
import { RAW_RESIDENT_PROCESSOR_SOURCE as RAW } from './src/features/xensonar/rootFollow/rawResident/rawResidentProcessorSource';
import { SAMPLE_RESIDENT_PROCESSOR_SOURCE as SAMPLE } from './src/features/xensonar/rootFollow/sampleResident/sampleResidentProcessorSource';
import { prepareParticleResident, readParticleResidentSnapshot, stopParticleResident } from './src/features/xensonar/audio/particleResident/particleResidentBridge';
const button=document.querySelector('button'),out=document.querySelector('pre');
button.onclick=async()=>{
 button.disabled=true;const receipts=[];let ctx;
 const report=()=>{out.textContent=JSON.stringify({protocol:location.protocol,secureContext:isSecureContext,sampleRate:ctx?.sampleRate,
  contextState:ctx?.state,receipts,particle:readParticleResidentSnapshot()},null,2);};
 try {
  ctx=new AudioContext({latencyHint:'interactive'});await ctx.resume();
  for(const [name,source] of [['C11',C11],['Raw Resident',RAW],['Sample Resident',SAMPLE]]){
   await loadInlineWorkletModule(ctx,source,name,(event,detail)=>{receipts.push({name,event,...detail,error:detail.error?String(detail.error):undefined});report();});
  }
  const previousRetired=new Set(readParticleResidentSnapshot().retired.map(c=>c.session));
  if(!prepareParticleResident(ctx))throw new Error('Particle preparation unavailable');
  const started=performance.now();
  while(performance.now()-started<12000){
   report();const state=readParticleResidentSnapshot();
   if(state.contexts.some(c=>c.state==='ready')){receipts.push({name:'Particle Resident',event:'real-bridge-worker-bank-ready'});report();return;}
   if(state.retired.some(c=>c.state==='fault'&&!previousRetired.has(c.session)))throw new Error('Particle preparation fault (see phase/error below)');
   await new Promise(r=>setTimeout(r,40));
  }
  throw new Error('Particle preparation timeout');
 }catch(error){receipts.push({event:'failed',error:String(error)});report();}
 finally {if(ctx){stopParticleResident(ctx);await ctx.close();}button.disabled=false;}
};`;
const result = await build({ stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, write: false, platform: 'browser', format: 'iife', minify: true,
  define: { 'import.meta.env': JSON.stringify({ VITE_XENSONAR_PARTICLE_RESIDENT_PILOT: '1' }) } });
const target = process.argv[2] ?? '/tmp/Xensonar_R19_LADERTEST.html';
fs.writeFileSync(target, `<!doctype html><html lang="de"><meta charset="utf-8"><title>XenSonar R19 · Ladetest</title>
<style>body{background:#10151a;color:#dce9e5;font:16px system-ui;max-width:1000px;margin:40px auto;padding:20px}button{padding:14px 22px;font:inherit}pre{white-space:pre-wrap;font:13px monospace}</style>
<h1>XenSonar R19 · Stiller Ladetest</h1><p>Prüft die eingebetteten C11-, Raw- und Sample-Module sowie die echte Partikel-Vorbereitung mit Worker und Worklet. Der Test erzeugt keinen Ton und sendet keine Daten.</p>
<button>Ladetest starten</button><pre>Bereit. Diese Datei kann lokal geöffnet werden.</pre>
<script>${result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script></html>`);
console.log(JSON.stringify({ target, bytes: fs.statSync(target).size, nativeExecution: 'not executed by this build script' }));
