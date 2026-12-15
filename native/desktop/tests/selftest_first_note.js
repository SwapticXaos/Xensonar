// Real app, native engine. A fresh profile per process; no DSP or scheduling modification.
// Measures control-thread note submission and first *observed* fresh analyser signal,
// not the exact first rendered sample or speaker latency. Separate cold preparation/warm keys.
const D=window.__XenDesktop, shim=window.__xenNativeAudioShim;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const r={mode:window.__xenDesktopWorkletUrlPolicy?.mode??null,notes:{},media:null,errors:[]};
const stage=name=>window.__xenSelfTestStageLog?.(name);
const round=n=>Math.round(n*100)/100;
const visible=e=>e&&e.offsetParent!==null;
const button=name=>[...document.querySelectorAll('button')].find(e=>visible(e)&&
  (e.getAttribute('aria-label')||e.innerText||'').trim()===name);
async function until(fn,label,limit=12000){
  const start=performance.now();
  do{const result=fn();if(result)return result;await wait(25)}while(performance.now()-start<limit);
  throw Error('Timed out: '+label);
}
const nodes=()=>[...shim.contexts.values()].filter(c=>c.state==='running').flatMap(c=>[...c._active].filter(n=>n._workletName&&n.port));
const nodal=n=>n._workletName==='xensonar-nodal-instrument-v1'||n._workletName==='xen-nodal-hold-pcm-nh01';
const psy=n=>n._workletName==='xen-psylab-v1';
let capture=null, portPrototype=null, originalPost=null, streamCtx=null, streamOsc=null;
const taps=new Map();
const peak=t=>{
  t.an.getFloatTimeDomainData(t.buf);
  let p=0;for(const x of t.buf)p=Math.max(p,Math.abs(x));
  return {peak:p,snapshot:t.an._snapshot??null};
};
function tap(node){
  if(taps.has(node))return taps.get(node);
  const c=node.context,an=c.createAnalyser(),mute=c.createGain();
  an.fftSize=1024;mute.gain.value=0;
  // Nodal uses output 2 for the keyboard when separateKeyboard is enabled.
  node.connect(an,node._workletName==='xensonar-nodal-instrument-v1'&&node.numberOfOutputs===3?2:0);
  an.connect(mute);mute.connect(c.destination);
  const t={node,an,mute,buf:new Float32Array(an.fftSize)};
  taps.set(node,t);return t;
}
function installPortObserver(node){
  portPrototype=Object.getPrototypeOf(node.port);
  originalPost=portPrototype.postMessage;
  portPrototype.postMessage=function(data,...args){
    const n=this._node;
    if(capture&&n&&capture.accept(n)&&data&&(
      (psy(n)&&data.t==='on')||
      (nodal(n)&&(data.type==='note'||data.type==='trigger')))){
      if(!capture.hit)capture.hit={node:n,at:performance.now(),type:data.t||data.type,firstHit:data.firstHit??null};
    }
    return Reflect.apply(originalPost,this,[data,...args]);
  };
}
function key(type,key){
  document.body.dispatchEvent(new KeyboardEvent(type,{key,code:'Key'+key.toUpperCase(),bubbles:true,cancelable:true}));
}
async function note(label,accept,k){
  stage(label);
  const candidates=nodes().filter(accept);
  if(!candidates.length)throw Error(label+': no target processor');
  const prepared=candidates.map(tap);
  // Fresh, quiet baseline on the observed output. Do not accept a pre-existing tone.
  const baseline=await until(()=>{
    const samples=prepared.map(t=>[t,peak(t)]);
    return samples.every(([,p])=>p.snapshot>0&&p.peak<.002)?new Map(samples):null;
  },label+' quiet analyser baseline',8000);
  document.activeElement?.blur?.();
  capture={accept,hit:null};
  const started=performance.now();
  key('keydown',k);
  let hit,signal;
  try{
    hit=await until(()=>capture.hit,label+' note submission',2000);
    const t=taps.get(hit.node);
    if(!t||!baseline.has(t))throw Error(label+': first note used an unobserved processor (measurement incomplete)');
    signal=await until(()=>{
      const sample=peak(t);
      return sample.snapshot>baseline.get(t).snapshot&&sample.peak>.002?{...sample,at:performance.now()}:null;
    },label+' fresh audible analyser signal',2000);
  }finally{key('keyup',k);capture=null}
  const out={key:k,processor:hit.node._workletName,portMs:round(hit.at-started),
    observedSignalMs:round(signal.at-started),peak:round(signal.peak*1000)/1000,firstHit:hit.firstHit};
  await wait(350);
  return out;
}
async function pickPsy(){
  const b=await until(()=>button('Keyboard sound'),'Keyboard sound menu');
  b.click();
  const input=await until(()=>document.querySelector('[aria-label="Keyboard sound search"]'),'keyboard sound search');
  const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  set.call(input,'Glass Kalimba');
  input.dispatchEvent(new Event('input',{bubbles:true}));
  const opt=await until(()=>[...document.querySelectorAll('[role=option]')].find(x=>visible(x)&&/Glass Kalimba/.test(x.textContent)),'Glass Kalimba option');
  const at=performance.now();opt.click();return at;
}
async function media(){
  stage('fresh-media-stream-bridge');
  streamCtx=new AudioContext();
  if(!(streamCtx instanceof shim.NativeAudioContext))throw Error('fresh context not native');
  await streamCtx.resume();
  const start=performance.now();
  streamOsc=streamCtx.createOscillator();
  const dest=streamCtx.createMediaStreamDestination();
  streamOsc.frequency.value=440;streamOsc.connect(dest);streamOsc.start();
  const stream=dest.stream, back=streamCtx.createMediaStreamSource(stream),an=streamCtx.createAnalyser();
  back.connect(an);
  const buf=new Float32Array(an.fftSize);
  const signal=await until(()=>{
    if(streamCtx._bridge?.rc?.state!=='running')streamCtx._bridge?.wake?.(true);
    an.getFloatTimeDomainData(buf);
    let p=0;for(const x of buf)p=Math.max(p,Math.abs(x));
    return an._snapshot>0&&p>.5?{peak:p,at:performance.now()}:null;
  },'native -> real MediaStream -> native signal',15000);
  const result={observedRoundTripMs:round(signal.at-start),peak:round(signal.peak*1000)/1000,
    tracks:stream.getAudioTracks().length,outChunks:dest._pcmOutChunks||0,inChunks:back._pcmInChunks||0};
  if(result.tracks!==1||!result.outChunks||!result.inChunks)throw Error('media bridge incomplete');
  return result;
}
try{
  if(!D?.nativeEngineActive()||!shim?.contexts||!['blob','data'].includes(r.mode))throw Error('native mode or WebKit policy unavailable');
  stage('factory-nodal-readiness');
  const power=button('Power'), powerAt=performance.now();
  if(power)power.click();
  const ready=await until(()=>{
    const s=window.XenSonarSourceSlots?.().keyboard;
    return s?.desired==='nodal:factory:troodle'&&s.active===s.desired&&s.contextReady&&nodes().some(nodal)?s:null;
  },'factory troodle prepared');
  r.nodalReady={elapsedMs:round(performance.now()-powerAt),powerClicked:!!power,selection:ready};
  installPortObserver(nodes().find(nodal));
  r.notes.nodal=[];
  for(const k of ['a','s','d','f'])r.notes.nodal.push(await note('nodal-'+k,nodal,k));
  stage('psy-kalimba-selection');
  const before=new Set(nodes().filter(psy)),selectAt=await pickPsy();
  const keyboardPsy=n=>psy(n)&&!before.has(n);
  await until(()=>nodes().some(keyboardPsy),'new keyboard Psy Lab processor');
  r.psyReadyMs=round(performance.now()-selectAt);
  r.notes.psy=[];
  for(const k of ['a','s','d','f'])r.notes.psy.push(await note('psy-'+k,keyboardPsy,k));
  r.media=await media();
  r.errors=window.__xenDesktopErrors?.slice(0,10)||[];
  r.pass=r.notes.nodal.length===4&&r.notes.psy.length===4&&!!r.media&&r.errors.length===0;
}catch(error){r.pass=false;r.fatal=String(error?.stack||error)}
finally{
  capture=null;
  if(portPrototype&&originalPost)portPrototype.postMessage=originalPost;
  for(const {node,an,mute} of taps.values()){
    try{node.disconnect(an)}catch(_){}try{an.disconnect();mute.disconnect()}catch(_){}
  }
  try{streamOsc?.stop()}catch(_){}
  if(streamCtx)try{await Promise.race([streamCtx.close(),wait(2000)])}catch(_){}
}
stage('report');
__xenSelfTestReport(r);
