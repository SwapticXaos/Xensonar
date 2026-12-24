'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),path=require('path');
function fixture({audioOnly=false,selected=null,nativeThrows=false,nativeMissing=false,renderError=null,volume=100}={}){
 const source=fs.readFileSync(path.join(__dirname,'../src/forge/editor/07_composition_and_preview_ui.js'),'utf8');
 const events=[],saved=[],registered=[],messages=[],disk=new Map();
 const {fixture:runtime,grid}=require('./helpers/carrier_runtime.cjs');const raster=grid();for(let x=0;x<raster.width;x++){raster.set(x,35,.8);raster.set(x,65,.7)}
 const state={renderVersion:42,selectedProjectId:'current-project',materialExport:{name:'Current draft',bpm:120,bars:2,beatsPerBar:4},carrierIntegralSelection:{machineId:'branch-a-line-traffic'},createProjectSnapshot:()=>({current:true,grid:raster})};
 const c=runtime();Object.assign(c,{console,Math,Number,JSON,Object,Date,Float32Array,crypto:require('crypto').webcrypto,
 P:{useRef:v=>({current:v}),useCallback:fn=>fn,useEffect(){}},pe:{getState:()=>state},
 window:{sessionStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},setTimeout(){}},
 __XenWaveCoreW01:{exportWav:()=>{const b=new Uint8Array(46);b.set([0x52,0x49,0x46,0x46]);return new Blob([b],{type:'audio/wav'});}},
 __ForgeDonorRoutingF317:{guardExport:fn=>fn(),getSnapshot:()=>({phase:'idle'}),subscribe:()=>()=>{}},
 Vt:{getSnapshot:()=>({phase:'idle',selected:null}),subscribe:()=>()=>{}},
 __f333ExportCurrent:async()=>{if(renderError)throw renderError;return {size:100}},__f333CurrentLabel:()=> 'Antonia',
 __ForgeNavigatorSample:{current:()=>selected},__f333NavigatorTypedName:()=> 'Visible name',__f333NavigatorBars:x=>x,__f333NavigatorName:x=>x,
 __f333RenderNavigatorClip:async()=>({blob:{size:100},durationSec:4}),
 __f333Route:()=>audioOnly?'reference':'hearing',
 __f333HearingRequest:s=>({snapshot:s.createProjectSnapshot(),machineId:s.carrierIntegralSelection.machineId}),
 OB:v=>v,TR:s=>s.grid,AV:v=>v,Xd:()=>()=>{},
 oze:()=>{if(nativeThrows)throw Error('Unsupported machine');return{usesAudioPaintImportDetail:!nativeMissing}},PK:req=>({config:{sourceKind:'synth',synthPattern:{notes:[{durationBeats:1}],baseHz:110},synthPatch:{carrierIntegralTimbre:nativeMissing?null:{schemaVersion:'carrier-integral-timbre-v1',presetId:'native',oscillators:[{type:'sine',gain:.3,freqMul:1}]}}},baseHz:110,request:req}),
 Aje:JSON.stringify,UK:v=>registered.push(v),ri:(name,detail)=>(events.push({name,detail}),true),
 Yd:(meta,blob)=>(saved.push({meta,blob}),{id:meta.stableId??'raw-id',name:meta.name}),bu:v=>v,
 __registerDurableMaterial:async v=>(registered.push(v),v),
 __forgeMaterialRootHz:x=>x??55,__f3565PitchSemis:()=>0,KB:'raw-pending',OR:'structured-pending',yx:'direct-pending'});
 c.globalThis=c;
 vm.createContext(c);
 const a=source.indexOf('function __xenSfmlFieldChoice('),start=a>=0?a:source.indexOf('function __xenForgePinkPlan('),end=source.indexOf('function M6e(',start);
 vm.runInContext(source.slice(start,end)+';globalThis.transport=x6e;',c);
 c.__testCarrierVolume=volume;
 const ui={materialExport:state.materialExport,variant:'forge3',getActivePreviewDuration:()=>4,setWorkflowBusy(){},setWorkflowProgress(){},setStatusMessage:v=>messages.push(v)};
 return {context:c,send:c.transport(ui).handleSendCurrentPreviewToXensonar,events,saved,registered,state,messages,disk};
}
test('Pink transport registers the current carrier and opens interpretation choice instead of inserting audio',async()=>{
 const f=fixture();await f.send('pink');
 assert.equal(f.events.some(e=>e.name==='materialIntakeRawMelodicImport'),false);
 const handoff=f.events.find(e=>e.name==='carrierIntegralMelodicPinkExport');assert.ok(handoff);
 assert.equal(handoff.detail.phase,'ready');assert.equal(handoff.detail.sourceRevision,42);
 assert.equal(handoff.detail.entryId,f.saved[0].meta.stableId);
 const detail=JSON.parse(f.saved[0].meta.audioPaintImportDetailJson);
 assert.equal(detail.carrierProjectId,'current-project');assert.equal(detail.carrierRevision,42);
 assert.equal(detail.config.sourceKind,'synth');assert.equal(detail.carrierIntegralTimbre,null);
 assert.equal(f.saved[0].meta.name,'Visible name');assert.equal(f.registered.length,1);
 assert.ok(f.events.some(e=>e.name==='openCanonicalMelodicLoop'));
});
test('Navigator selection opens Raw Audio choice with an explicit reason',async()=>{
 const f=fixture({selected:{start:1,end:2}});await f.send('pink');
 assert.equal(f.events.some(e=>e.name==='materialIntakeRawMelodicImport'),false);
 const raw=f.events.find(e=>e.name==='carrierIntegralRawMaterialMelodicExport');assert.ok(raw);
 assert.ok(raw.detail.reason.length>0);assert.equal(f.registered.length,1);
});
test('Material and Root Follow destinations retain their existing separate routing',async()=>{
 for(const dest of ['material','root']){
  const f=fixture();await f.send(dest);
  assert.equal(f.saved.length,1);assert.equal(f.events.some(e=>e.name.includes('Melodic')),false);
  assert.equal(f.events.some(e=>e.name==='rootFollowBankMembership'),dest==='root');
 }
});

test('new machines with absent or throwing native policies still transfer polyphonic Carrier figure cleanly',async()=>{
 for(const options of [{nativeMissing:true},{nativeThrows:true}]){
  const f=fixture(options);f.state.carrierIntegralSelection.machineId='emilia-nodal-carrier';await f.send('pink');
  assert.equal(f.saved.length,1);const handoff=f.events.find(e=>e.name==='carrierIntegralMelodicPinkExport');assert.ok(handoff);
  const detail=JSON.parse(f.saved[0].meta.audioPaintImportDetailJson);
  assert.equal(detail.fallback.kind,'melodic-instrument');assert.equal(detail.config.synthPattern.notes.length,2);
  assert.equal(detail.carrierIntegralTimbre,null);assert.equal(detail.fieldTimbre,null);
 }
});
test('even a compressed native BERT plan cannot replace the two painted geometry voices',async()=>{
 const f=fixture();await f.send('pink');
 const detail=JSON.parse(f.saved[0].meta.audioPaintImportDetailJson);
 assert.equal(detail.config.synthPattern.notes.length,2);assert.equal(detail.geometry.maxPolyphony,2);
});
test('a native audio render failure marks rawAudioUnavailable with silent placeholder WAV and still opens chooser',async()=>{
 const f=fixture({renderError:Error('New machine export unavailable')});await f.send('pink');
 assert.equal(f.saved.length,1);const handoff=f.events.find(e=>e.name==='carrierIntegralMelodicPinkExport');assert.ok(handoff);
 const detail=JSON.parse(f.saved[0].meta.audioPaintImportDetailJson);
 assert.equal(detail.fallback.kind,'melodic-instrument');
 assert.equal(f.saved[0].meta.rawAudioUnavailable,true);
 assert.match(f.saved[0].meta.rawAudioReason,/New machine export unavailable/);
 assert.ok(f.saved[0].blob.size>=44);assert.equal((await f.saved[0].blob.text()).slice(0,4),'RIFF');
 assert.match(f.saved[0].meta.routeSummary,/Carrier shape only; Raw hearing was unavailable/);
});
test('an aborted native render is never replaced or saved',async()=>{
 const error=Error('Cancelled');error.name='AbortError';const f=fixture({renderError:error});await f.send('pink');
 assert.equal(f.saved.length,0);assert.equal(f.events.length,0);
});
test('silent placeholder WAV on unavailable hearing never contains non-zero PCM samples',async()=>{
 const f=fixture({nativeMissing:true,renderError:Error('Unavailable'),volume:0});await f.send('pink');
 const wav=new DataView(await f.saved[0].blob.arrayBuffer());let peak=0;for(let i=44;i<wav.byteLength;i+=2)peak=Math.max(peak,Math.abs(wav.getInt16(i,true)));
 assert.equal(peak,0);
});
