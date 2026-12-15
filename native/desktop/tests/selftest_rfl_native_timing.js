// Diagnostic probe build only. Uses the identical factory score constructor as the shipped starter bank.
// Records the original scheduler's note calls and actual source.start calls without changing their times.
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const r={pass:false,phase:'setup',stressMs:Number(window.__rflStressMs||0),mode:window.__XenDesktop?.nativeEngineActive?.()?'native':window.__XenDesktop?'webview':'chromium',compositions:[],errors:[]};
const stage=s=>{r.phase=s;window.__xenSelfTestStageLog?.(s)};
const until=async(fn,label,ms=20000)=>{const end=performance.now()+ms;while(performance.now()<end){const v=await fn();if(v)return v;await wait(100)}throw Error('timeout '+label)};
let E=null;
try{
  await until(()=>window.__xenProbe?.draw?.evalInBundle,'probe bundle');
  E=code=>window.__xenProbe.draw.evalInBundle(code);
  stage('factory-configs');
  const specs=await E('(async()=>{await u0e();const builtins=z7(4);return __XenStarterDemoSpecs.map(spec=>{const choice=builtins.find(x=>x.id===spec.projectId);if(!choice)throw Error("missing factory "+spec.projectId);const config=L9e({loopComposer:__xenStarterDemoComposer(choice.project,spec.pattern||"patternA")});return {...spec,config}})})()');
  if(specs.length!==3||specs.some(x=>x.config?.sourceKind!=='synth'||x.config.renderMode!=='direct'||!x.config.synthPattern?.notes?.length))throw Error('factory score not direct synth');
  await E('(function(){const T=window.__rflTimingProbe={events:[],windows:[],enabled:false};const note=cSe,windowFn=lSe;let currentWindow=null; lSe=async function(e){const a=e.renderArgs;const w={ctx:a.ctx._cid??null,now:a.ctx.currentTime,wall:performance.now(),anchor:a.transportAnchor,next:a.nextSliceStart,bpm:a.quantizeBpm,entry:a.entry.id};if(T.enabled)T.windows.push(w);const prior=currentWindow;currentWindow=w;try{return await windowFn(e)}finally{currentWindow=prior}};cSe=function(e){if(!T.enabled)return note(e);const c=e.ctx,row={window:currentWindow?.wall??null,ctx:c._cid??null,now:c.currentTime,wall:performance.now(),anchor:currentWindow?.anchor??null,bpm:currentWindow?.bpm??null,noteId:e.noteId,noteStart:e.noteStart,noteDuration:e.noteDuration,renderStart:e.renderStart,renderEnd:e.renderEnd,preset:e.presetId,route:e.renderSourceKind,frequency:e.targetFrequency,starts:[]};T.events.push(row);const originals={};for(const kind of ["createOscillator","createBufferSource"]){const original=c[kind];originals[kind]=original;c[kind]=function(...args){const n=Reflect.apply(original,this,args),start=n.start;n.start=function(...args){row.starts.push({kind,node:n._id??null,requested:args[0]??0,now:c.currentTime});return Reflect.apply(start,this,args)};return n}}try{return note(e)}finally{for(const kind of Object.keys(originals))c[kind]=originals[kind]}};T.restore=()=>{cSe=note;lSe=windowFn};return true})()');
  const power=[...document.querySelectorAll('button')].find(x=>x.offsetParent!==null&&/^(Power|Have you tried turning it off and on again\?)$/.test((x.getAttribute('aria-label')||x.innerText||'').trim()));
  if(power)power.click();
  await wait(1800);
  await E('__NodalBallGrid.update({quantizeBpm:108,drumActive:false,bassActive:false,materialLoopActive:false,rootFollowLoopActive:false,rootFollowLoopTimeMode:"normal"})');
  for(const spec of specs){
    stage('prepare-'+spec.projectId);
    // Material owner only: actual sound comes from the original factory score, not this placeholder.
    const id=await E('(async()=>{const sr=48000,L=new Float32Array(sr*2);for(let i=0;i<L.length;i++)L[i]=.01*Math.sin(i*2*Math.PI*220/sr);const d=await __XenMultitrackInbox.send({channels:[L,L],sampleRate:sr,name:'+JSON.stringify('diagnostic '+spec.name)+',origin:"probe",bpm:108,bars:1,enqueue:false});return d.entry.id})()');
    await E('ri("rootFollowBankMembership",{entryId:'+JSON.stringify(id)+',enabled:true,activate:true,config:'+JSON.stringify(spec.config)+'})');
    await E('__NodalBallGrid.update({rootFollowLoopActive:true,rootFollowLoopId:'+JSON.stringify(id)+'})');
    const canvas=await until(()=>[...document.querySelectorAll('canvas')].filter(c=>c.getBoundingClientRect().width>100&&c.getBoundingClientRect().height>100).sort((a,b)=>b.width*b.height-a.width*a.height)[0],'playfield canvas');
    const box=canvas.getBoundingClientRect(),x=box.left+box.width*.5,y=box.top+box.height*.55;
    // Browser driver may supply a real mouse move; desktop uses existing DOM handlers.
    if(window.__rflMovePointer)await window.__rflMovePointer(x,y);
    else for(const type of ['pointerover','pointerenter','pointermove','mouseover','mouseenter','mousemove']){
      const C=type.startsWith('pointer')?PointerEvent:MouseEvent;
      canvas.dispatchEvent(new C(type,{clientX:x,clientY:y,bubbles:true,pointerType:'mouse',pointerId:1,isPrimary:true}));
    }
    await until(()=>E('(__XenRflLivePhase.read().entryId==='+JSON.stringify(id)+'&&__XenRflLivePhase.read().state==="playing")'),'playing '+spec.name,15000);
    await wait(1500);
    const T=window.__rflTimingProbe;
    T.events=[];T.windows=[];T.enabled=true;
    stage('measure-'+spec.projectId);
    const stalls=[];
    const timer=r.stressMs>0?setInterval(()=>{
      const begin=performance.now();
      while(performance.now()-begin<r.stressMs){}
      stalls.push({wall:begin,elapsed:performance.now()-begin});
    },700):null;
    try{await wait(12000)}finally{if(timer!==null)clearInterval(timer);T.enabled=false}

    const phase=E('(()=>{const s=__XenRflLivePhase.snapshot();return s?{entryId:s.entryId,anchor:s.anchorSec,bpm:s.bpm,duration:s.durationSec,sampleRate:s.ctx.sampleRate,context:s.ctx._cid??null}:null})()');
    if(!phase||phase.entryId!==id||T.events.length<8||T.windows.length<10)throw Error('incomplete actual scheduler capture '+spec.name);
    r.compositions.push({id:spec.id,name:spec.name,projectId:spec.projectId,pattern:spec.pattern,config:spec.config,phase,events:T.events,windows:T.windows,stalls});
    await E('__NodalBallGrid.update({rootFollowLoopActive:false})');
    await wait(500);
  }
  r.errors=window.__xenDesktopErrors?.slice(0,20)||[];
  r.pass=r.compositions.length===3&&r.errors.length===0;
}catch(error){r.fatal=String(error?.stack||error)}
finally{
  if(E)try{E('__NodalBallGrid.update({rootFollowLoopActive:false})');window.__rflTimingProbe?.restore?.()}catch(_){}
  if(window.__XenDesktop)try{const s=await window.__XenDesktop.rack.state();r.nativeContexts=s.nativeContexts;r.nativeOverruns=s.nativeOverruns;r.nativeTiming=s.nativeTiming}catch(_){}
}
stage('report');
if(window.__xenSelfTestReport)window.__xenSelfTestReport(r);
else window.__rflTimingResult=r;
