/* The workshop owns Fractalia synthesis. Live destinations receive its PCM,
   never a generic carrier pattern pretending to reproduce the hybrid sound. */
const __FractaliaLiveTransfer=(()=>{
 const FRACTALIA='fractalia-self-carrier';
 function prepare(request,executionPlan){
  const material=request.snapshot.materialExport,durationSec=Zp(material.bars,request.previewBpm??material.bpm,material.beatsPerBar),spectralData=TR(request.snapshot,{widthMode:'legacy-fixed-width'});
  return {executionPlan:{...executionPlan,durationSec,renderBodyCacheEnabled:false},spectralData,activeHarmonicXplore:null,
   // 55 Hz is the existing sample-playback reference, not a measured donor F0.
   // The complete phrase already contains the Carrier's pitches and timing.
   artifact:{ok:true,config:null,baseHz:55,durationSec,previewDurationSec:durationSec,reason:'Prepared '+__forgeRenderedTransferIdentity(request.machineId).label+' audio; no live synthesis plan.',noteCount:0,trackCount:0,branchALineTrafficCount:0,b573WindowCount:0,intervalWindowCount:0}};
 }
 async function render(request,context){
  const machineId=request.machineId??FRACTALIA,name=__forgeRenderedTransferIdentity(machineId);
  if(request.snapshot.fractaliaInstrument?.donor&&machineId===FRACTALIA)await __f3562EnsureDonor();
  const epoch=__f333Epoch,revision=pe.getState().renderVersion,donorKey=machineId===FRACTALIA&&request.snapshot.fractaliaInstrument?.donor?fractaliaDonorSnapshot().key:null;
  const valid=()=>{if(epoch!==__f333Epoch||revision!==pe.getState().renderVersion||donorKey!==null&&donorKey!==fractaliaDonorSnapshot().key)throw new DOMException('Fractalia transfer changed during preparation','AbortError')};valid();
  const heard=await __f333RenderHearing(OB({projectName:request.entry.name,snapshot:request.snapshot,machineId,valueSource:request.valueSource,
   selection:request.selectionOverride??request.snapshot.carrierIntegralSelection,synthLab:context.executionPlan.activeSynthLab,harmonicXplore:request.harmonicXploreOverride??request.snapshot.carrierIntegralHarmonicXplore,
   previewBpm:request.previewBpm??request.snapshot.materialExport.bpm,previewPitchSemitones:request.previewPitchSemitones??0,previewGain:1,loopPreview:true,onRenderProgress:request.onRenderProgress}));valid();
  const gain=context.executionPlan.previewGain;let /** @type {AudioBuffer} */ buffer=heard.buffer;
  if(gain!==1){buffer=xt.getContext().createBuffer(heard.buffer.numberOfChannels,heard.buffer.length,heard.buffer.sampleRate);for(let ch=0;ch<buffer.numberOfChannels;ch++){const src=heard.buffer.getChannelData(ch),dst=buffer.getChannelData(ch);for(let i=0;i<src.length;i++)dst[i]=src[i]*gain}}
  valid();return {buffer,audioIdentityKey:da(JSON.stringify([name.slug+'-rendered-live-'+name.revision,heard.cacheKey,gain])),audioIdentitySource:name.audioSource};
 }
 return {prepare,render};
})();
