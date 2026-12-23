'use strict';
// MATERIAL-GRAPH-01: Unit tests for the Material Dependency Graph, incremental STFT planner,
// click-free audio splicer, FX node isolation, LRU cache bounds, and Material Recipe persistence.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs');
const path=require('path');

const corePath=path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-core-w01.js');
const layersPath=path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-layers-w01.js');
const graphPath=path.join(__dirname,'..','src/post-oct/015d-xen-wave-material-graph-w01.js');

require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(corePath,'utf8'))();
new Function(fs.readFileSync(layersPath,'utf8'))();
new Function(fs.readFileSync(graphPath,'utf8'))();

const Core=globalThis.__XenSpectralPaintCore;
const SL=globalThis.__XenSpectralLayers;
const MG=globalThis.__XenMaterialGraph;

const SR=48000;

function makeSine(len,hz,amp=0.4){
 const out=new Float32Array(len);
 for(let i=0;i<len;i++)out[i]=amp*Math.sin(2*Math.PI*hz*i/SR);
 return out;
}

test('dependency invalidation: Solo/Mute toggle hits exact 0 ms cache; hidden layer edits never invalidate cache',()=>{
 const frames=200,C=2,len=frames*512;
 const g=MG.createGraph({docId:'d1',docRevision:1,sampleRate:SR,a:0,b:len,frames,C,N:2048,hop:512});
 const ly1=SL.createLayer({id:'ly_1',name:'Base',frames,C});
 const ly2=SL.createLayer({id:'ly_2',name:'Overdub',frames,C,visible:false});
 const layers=[ly1,ly2];
 const params={engine:'phase-warp',ipdLock:true,formantLock:false,stn:true};

 // Cold start → full render
 const p0=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p0.mode,'full');
 const bufA=[new Float32Array(len).fill(0.25),new Float32Array(len).fill(-0.25)];
 MG.recordResult(g,{cacheKey:p0.cacheKey,compositeKey:p0.compositeKey,renderParamsKey:p0.renderParamsKey,layers,channels:bufA,peak:0.25,mode:'full'});

 // Editing a muted layer must keep the EXACT same compositeKey → cache-hit!
 ly2.rev++;
 ly2.opacity=0.4;
 const p1=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p1.mode,'cache-hit');
 assert.equal(p1.cached.channels[0][0],0.25);

 // Turning ly2 visible → miss (structural change) → record bufB
 ly2.visible=true;
 const p2=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p2.mode,'full');
 const bufB=[new Float32Array(len).fill(0.5),new Float32Array(len).fill(-0.5)];
 MG.recordResult(g,{cacheKey:p2.cacheKey,compositeKey:p2.compositeKey,renderParamsKey:p2.renderParamsKey,layers,channels:bufB,peak:0.5,mode:'full'});

 // Solo ly1 → matches original bufA effective stack → instant cache-hit!
 ly1.solo=true;
 const p3=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p3.mode,'cache-hit');
 assert.equal(p3.cached.channels[0][0],0.25);

 // Un-solo ly1 → back to both visible → instant cache-hit for bufB!
 ly1.solo=false;
 const p4=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p4.mode,'cache-hit');
 assert.equal(p4.cached.channels[0][0],0.5);
});

test('FX node isolation: changing post-FX chain never invalidates STFT render cache',()=>{
 const frames=160,C=1,len=frames*512;
 const g=MG.createGraph({docId:'d2',docRevision:1,sampleRate:SR,a:0,b:len,frames,C});
 const ly1=SL.createLayer({id:'ly_1',name:'Layer 1',frames,C});
 const layers=[ly1];
 const params={engine:'phase-warp',ipdLock:true};

 const p0=MG.planEvaluation(g,{layers,renderParams:params});
 MG.recordResult(g,{cacheKey:p0.cacheKey,compositeKey:p0.compositeKey,renderParamsKey:p0.renderParamsKey,layers,channels:[new Float32Array(len).fill(0.1)],peak:0.1});

 const fxRes=MG.setFxSignature(g,'eq:hp80+comp:3:1+rev:20%',3);
 assert.equal(fxRes.invalidatedRender,false);
 assert.equal(fxRes.fxChanged,true);

 // Render cache must still hit!
 const p1=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p1.mode,'cache-hit');
 assert.equal(MG.describeGraph(g,layers).fxCount,3);
});

test('localized brush stroke plans incremental evaluation with high reuse; global offset forces full',()=>{
 // 10 s session at 48 kHz / 512 hop ≈ 938 frames
 const frames=938,C=2,len=frames*512;
 const g=MG.createGraph({docId:'d3',docRevision:1,sampleRate:SR,a:0,b:len,frames,C,N:2048,hop:512,layFirst:0});
 const ly1=SL.createLayer({id:'ly_1',name:'Main',frames,C});
 const layers=[ly1];
 const params={engine:'phase-warp',ipdLock:true};

 const p0=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p0.mode,'full');
 MG.recordResult(g,{cacheKey:p0.cacheKey,compositeKey:p0.compositeKey,renderParamsKey:p0.renderParamsKey,layers,channels:[new Float32Array(len),new Float32Array(len)],peak:0});

 // Localized brush stroke on columns 300..320 (~200 ms inside 10 s)
 ly1.rev++;
 MG.markDirtySpan(g,ly1.id,300,320);
 const pInc=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(pInc.mode,'incremental');
 assert.ok(pInc.reusedFraction>0.85,'expected >85% reused audio, got '+pInc.reusedFraction.toFixed(3));
 assert.ok(pInc.spanCols.c0<=286&&pInc.spanCols.c1>=334,'expected padded STFT margin around 300..320');
 assert.ok(pInc.sampleRange.offsetSamples>0&&pInc.sampleRange.length<len*0.2);

 // Global time offset change must fall back to full evaluation
 ly1.offsetCols=12;
 const pFull=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(pFull.mode,'full');
});

test('click-free incremental splice matches real STFT full render on localized edit',()=>{
 // 4 s mono signal: 440 Hz + 2000 Hz; erase 2000 Hz ONLY in [1.5 s .. 2.0 s]
 const n=SR*4,a=0,b=n;
 const sig=new Float32Array(n);
 for(let i=0;i<n;i++)sig[i]=0.25*Math.sin(2*Math.PI*440*i/SR)+0.25*Math.sin(2*Math.PI*2000*i/SR);
 const an=Core.analyze({start:0,channels:[sig]},SR,a,b);
 const M=an.lay.frames,ROWS=Core.ROWS;
 const r2k=Core.hzToU(2000,SR)*(ROWS-1);

 const ly=SL.createLayer({id:'ly_1',name:'Layer 1',frames:M,C:1});
 const layers=[ly];
 const g=MG.createGraph({docId:'stft',docRevision:1,sampleRate:SR,a,b,frames:M,C:1,N:Core.N,hop:Core.HOP,layFirst:an.lay.first});
 const params={engine:'phase-warp',ipdLock:false};

 // Baseline render (untouched)
 const p0=MG.planEvaluation(g,{layers,renderParams:params});
 const baseOut=Core.render(an,SL.compositeLayers(layers,M,1));
 MG.recordResult(g,{cacheKey:p0.cacheKey,compositeKey:p0.compositeKey,renderParamsKey:p0.renderParamsKey,layers,channels:baseOut.channels,peak:baseOut.peak,mode:'full'});

 // Localized eraser edit in columns corresponding to 1.5 s .. 2.0 s
 const c0=Math.round((1.5*SR-an.lay.first)/Core.HOP);
 const c1=Math.round((2.0*SR-an.lay.first)/Core.HOP);
 for(let m=c0;m<=c1;m++){
  for(let r=Math.max(0,Math.floor(r2k-8));r<=Math.min(ROWS-1,Math.ceil(r2k+8));r++){
   ly.fields.gain[0][m*ROWS+r]=0;
  }
 }
 ly.rev++;
 MG.markDirtySpan(g,ly.id,c0,c1);

 const p1=MG.planEvaluation(g,{layers,renderParams:params});
 assert.equal(p1.mode,'incremental');
 assert.ok(p1.reusedFraction>0.55,'expected >55% reused on 0.5 s edit inside 4 s clip');

 // Sub-window STFT analysis + render ONLY on [subA .. subB]
 const {a:subA,b:subB,offsetSamples}=p1.sampleRange;
 const subAn=Core.analyze({start:0,channels:[sig]},SR,subA,subB);
 const subM=subAn.lay.frames;
 const fullFields=SL.compositeLayers(layers,M,1);
 const subFields={};
 for(const [name,chs] of Object.entries(fullFields)){
  const def=name==='gain'?1:0;
  subFields[name]=chs.map(src=>{
   const dst=new Float32Array(subM*ROWS);
   if(def)dst.fill(def);
   for(let sm=0;sm<subM;sm++){
    const pos=subAn.lay.first+sm*Core.HOP;
    const gm=Math.round((pos-an.lay.first)/Core.HOP);
    if(gm>=0&&gm<M)dst.set(src.subarray(gm*ROWS,(gm+1)*ROWS),sm*ROWS);
   }
   return dst;
  });
 }
 const patchOut=Core.render(subAn,subFields);
 const spliced=MG.spliceIncrementalAudio(p1.baseEntry.channels,patchOut.channels,offsetSamples,p1.fadeSamples);
 const refFull=Core.render(an,fullFields);

 assert.equal(spliced.nonFinite,0);
 // Compare spliced audio against reference full render across the entire 4 s signal (including splice boundaries!)
 let maxJump=0,errSq=0,refSq=0;
 const yS=spliced.channels[0],yR=refFull.channels[0];
 for(let i=1;i<n;i++){
  const d=yS[i]-yR[i];
  errSq+=d*d;refSq+=yR[i]*yR[i];
 }
 // Specifically verify zero click/discontinuity right across both crossfade edges
 for(const edge of [offsetSamples,offsetSamples+patchOut.channels[0].length]){
  for(let i=Math.max(1,edge-32);i<Math.min(n-1,edge+32);i++){
   const diffJump=Math.abs((yS[i]-yS[i-1])-(yR[i]-yR[i-1]));
   if(diffJump>maxJump)maxJump=diffJump;
  }
 }
 const relDb=10*Math.log10((errSq+1e-18)/(refSq+1e-18));
 assert.ok(relDb<-35,`incremental splice must match full render closely (got ${relDb.toFixed(1)} dB)`);
 assert.ok(maxJump<0.02,`splice boundary must be click-free (max sample-diff jump ${maxJump.toFixed(4)})`);
});

test('LRU cache respects maxEntries and maxBytes bounds cleanly',()=>{
 const frames=64,C=1,len=1024*64; // 256 KB per entry
 const g=MG.createGraph({docId:'lru',docRevision:1,sampleRate:SR,a:0,b:len,frames,C,maxEntries:3,maxBytes:1024*1024});
 const ly=SL.createLayer({id:'ly_1',name:'L1',frames,C});
 for(let i=1;i<=5;i++){
  ly.rev=i;
  const p=MG.planEvaluation(g,{layers:[ly]});
  MG.recordResult(g,{cacheKey:p.cacheKey,compositeKey:p.compositeKey,renderParamsKey:p.renderParamsKey,layers:[ly],channels:[new Float32Array(len).fill(i)],peak:i});
 }
 assert.equal(g.cache.size,3);
 assert.ok(g.cacheBytes<=g.maxBytes);
 // Earliest rev=1 must be evicted, latest rev=5 must hit
 ly.rev=1;
 assert.equal(MG.planEvaluation(g,{layers:[ly]}).mode,'full');
 ly.rev=5;
 assert.equal(MG.planEvaluation(g,{layers:[ly]}).mode,'cache-hit');
});

test('Material Recipe export/import roundtrips sparse layers and adapts to different session lengths',()=>{
 const frames=100,C=2,ROWS=SL.ROWS;
 const ly1=SL.createLayer({id:'ly_1',name:'Vocal Clean',frames,C,opacity:0.85,blendMode:'normal'});
 const ly2=SL.createLayer({id:'ly_2',name:'Formant Lift',frames,C,opacity:0.65,blendMode:'add',offsetRows:5});
 ly1.fields.gain[0][10*ROWS+120]=0.2;
 ly2.fields.dy[1][25*ROWS+200]=0.09;

 const recipe=MG.exportMaterialRecipe({
  name:'My Spectral Polish',
  docMeta:{id:'doc_abc',name:'LeadVox.wav',sampleRate:SR},
  sessionMeta:{a:0,b:frames*512,frames,C,sampleRate:SR},
  layers:[ly1,ly2],
  activeLayerId:'ly_2',
  renderParams:{engine:'phase-warp',ipdLock:true,formantLock:true},
  fxChain:[{id:'eq',on:true},{id:'comp',on:true}],
  layersApi:SL,
 });

 const json=JSON.stringify(recipe);
 assert.ok(json.length<12000,'sparse Material Recipe JSON should stay ultra-compact, got '+json.length+' bytes');

 // Exact dimension roundtrip
 const back=MG.importMaterialRecipe(json,{frames,C,layersApi:SL});
 assert.equal(back.adapted,false);
 assert.equal(back.layers.length,2);
 assert.equal(back.activeLayerId,'ly_2');
 assert.equal(back.renderParams.formantLock,true);
 assert.equal(back.fxChain.length,2);
 assert.ok(Math.abs(back.layers[0].fields.gain[0][10*ROWS+120]-0.2)<1e-6);
 assert.ok(Math.abs(back.layers[1].fields.dy[1][25*ROWS+200]-0.09)<1e-6);

 // Adapted dimension roundtrip (longer mono target session)
 const adapted=MG.importMaterialRecipe(json,{frames:140,C:1,layersApi:SL});
 assert.equal(adapted.adapted,true);
 assert.equal(adapted.layers[0].fields.gain.length,1);
 assert.equal(adapted.layers[0].fields.gain[0].length,140*ROWS);
 assert.ok(Math.abs(adapted.layers[0].fields.gain[0][10*ROWS+120]-0.2)<1e-6);
 assert.equal(adapted.layers[0].fields.gain[0][130*ROWS+120],1);
});

test('Adding a brand-new empty layer and painting its first localized stroke plans incremental evaluation',()=>{
 const frames=180,sr=44100,hop=512,N=2048;
 const g=MG.createGraph({docId:'doc_add',docRevision:1,sampleRate:sr,a:0,b:frames*hop,frames,C:2,N,hop,layFirst:0});
 const L1=SL.createLayer({id:'ly_1',name:'Layer 1',frames,C:2});
 L1.rev++;L1.strokeCount++;
 const rp={engine:'phase-warp',ipdLock:true};
 const p1=MG.planEvaluation(g,{layers:[L1],renderParams:rp});
 assert.equal(p1.mode,'full');
 MG.recordResult(g,{cacheKey:p1.cacheKey,compositeKey:p1.compositeKey,renderParamsKey:p1.renderParamsKey,layers:[L1],channels:[new Float32Array(frames*hop),new Float32Array(frames*hop)],mode:'full'});

 // User clicks "+ Layer" (rev: 1, strokeCount: 0) and paints first localized stroke (rev: 2, strokeCount: 1)
 const L2=SL.createLayer({id:'ly_2',name:'Layer 2',frames,C:2});
 L2.rev++;L2.strokeCount++;
 MG.markDirtySpan(g,'ly_2',130,140);
 const p2=MG.planEvaluation(g,{layers:[L1,L2],renderParams:rp});
 assert.equal(p2.mode,'incremental','First localized stroke on newly added layer should use incremental sub-window STFT');
 assert.ok(p2.reusedFraction>0.55,'Expected >55% audio reused, got '+p2.reusedFraction);

 // A newly appearing layer with multiple prior strokes must safely fall back to full
 const L3=SL.createLayer({id:'ly_3',name:'Imported',frames,C:2,strokeCount:3});
 L3.rev=4;
 MG.markDirtySpan(g,'ly_3',130,140);
 const p3=MG.planEvaluation(g,{layers:[L1,L3],renderParams:rp});
 assert.equal(p3.mode,'full','Newly appearing multi-stroke layer must safely fall back to full render');
});

