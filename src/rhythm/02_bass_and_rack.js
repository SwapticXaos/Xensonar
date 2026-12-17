// F3.56.48: editor-side state and shared drum effects; no timers in the rhythm clock.
const __f48BassLibrary = {state:null, byId:new Map(), listening:false};
function __f48IndexBass(state){
 __f48BassLibrary.state=state;
 __f48BassLibrary.byId=new Map(state.clips.map(clip=>[clip.id,clip]));
 return state;
}
function __f48BassStorageListener(){
 if(__f48BassLibrary.listening||typeof window==='undefined')return;
 __f48BassLibrary.listening=true;
 window.addEventListener('storage',event=>{
  if(event.key!==MT&&event.key!==null)return;
  __f48BassLibrary.state=null;sc();kce();
 });
}
/* A named song may keep an independent snapshot of its selected Bass Pattern.
 * It does not create a second player, oscillator, or library entry. */
let __xenSessionBassClip=null;
function __xenBassSessionClipInstall(clip,sourceId){
 if(!clip||typeof sourceId!=='string'||clip.id!==sourceId||!Array.isArray(clip.events)||clip.events.length>512){__xenSessionBassClip=null;return false}
 try{__xenSessionBassClip=Pr(clip);return true}catch{__xenSessionBassClip=null;return false}
}
const __f48BassParamsEvent='xensonar:bass-voice-updated';
function __xenSetBassPlayhead(next){globalThis.__XenBassPlayhead=next?{...next,updatedAt:typeof performance!=='undefined'?performance.now():Date.now()}:null}
function __xenClearBassPlayhead(match){const cur=globalThis.__XenBassPlayhead;if(!cur)return;if(!match||(typeof match==='string'?cur.source===match:cur===match))globalThis.__XenBassPlayhead=null}
// Steps already handed to Web Audio are replaced only while their whole step is still ahead.
// Playing notes keep their natural release; the common drum clock never restarts.
function __f48BassClipPlayer(ctx,playBassNote,readClip,readParams){
 const pending=new Map();let disposed=false,replacements=0;
 const prune=()=>{for(const [key,job] of pending)if(job.time<ctx.currentTime-.08)pending.delete(key)};
 const render=job=>{
  const params=readParams?.(),clip=readClip(params?.bassPatternMode==='clip'?params.bassClipId:job.clip.id);
  if(!clip||(params&&(!params.bassActive||params.bassPatternMode!=='clip'||params.bassClipId!==clip.id))){job.voices=[];return}
  job.clip=clip;
  const root=clip.generatorMeta.rootBinding==='free'?(clip.generatorMeta.rootHz??job.rootHz):job.rootHz;
  __xenSetBassPlayhead({ctx,step:job.step,time:job.time,bars:clip.bars||1,bpm:job.quantizeBpm||120,clipId:clip.id,source:'live'});
  job.voices=lce({...job,clip,rootHz:root,playBassNote,normalized:true});
 };
 const cancel=job=>{for(const voice of job.voices||[])voice?.cancel?.()};
 const refresh=event=>{
  if(disposed||ctx.state==='closed')return;
  prune();
  // A change to a generator follows the common lookahead. Keep prepared clip notes
  // until its first generator step arrives, rather than introducing a silent gap.
  const params=readParams?.();if(params?.bassActive&&params.bassPatternMode!=='clip')return;
  // BASS-DRAG-01: replace only steps with >= 120 ms preparation time; what is about to sound keeps its prepared version.
  for(const job of pending.values())if(job.time>=ctx.currentTime+.12){
   if(event?.type===Cce&&job.clip===readClip(job.clip.id))continue;
   cancel(job);render(job);replacements++;
  }
 };
 if(typeof window!=='undefined'){window.addEventListener(Cce,refresh);window.addEventListener(__f48BassParamsEvent,refresh)}
 return {
  schedule(args){if(disposed)return;prune();const key=args.step+':'+args.time;const old=pending.get(key);if(old)cancel(old);
   const job={...args,voices:[]};pending.set(key,job);render(job);
   // A protected scheduling window is finite, including at the fastest supported tempo.
   if(pending.size>128){const first=pending.keys().next().value;cancel(pending.get(first));pending.delete(first)}
  },
  refresh,
  dispose(){if(disposed)return;disposed=true;if(typeof window!=='undefined'){window.removeEventListener(Cce,refresh);window.removeEventListener(__f48BassParamsEvent,refresh)}for(const job of pending.values())cancel(job);pending.clear();__xenClearBassPlayhead('live')},
  diagnostics(){return {pendingSteps:pending.size,replacements,disposed}}
 };
}
/* DUB-ECHO-03: the drum echo follows XenSonar's time model.
 * The BAR is the fixed unit of the main room (16 clock ticks); every drum hit is
 * placed at barStart + startRatio * barLength. Echo time is therefore expressed
 * in bar ratios:
 *  - Bar ratio n/d: any fraction of the bar (tuplets are denominators, odd
 *    lengths are numerators, n/d > 1 reaches over the bar line).
 *  - Beat marker k: the k-th segment boundary of the ACTIVE beat, read live from
 *    its (possibly shifted) segment markers. Moving a marker moves the echo.
 *  - Free ms: leaves the grid; the nearest bar ratio / marker stays visible.
 * Feel pushes or drags every repeat against that grid (up to 1/32 bar) without
 * letting the offset pile up: only the first tap is shifted, the loop keeps the
 * grid period. The right side runs at a rate ratio L:R, as XenSonar treats pitch.
 * Repeats pass a band-limited, unity-gain saturating loop, so throws stay musical. */
/* DRUM-ECHO-LANES-01: which drums feed the Dub Echo; bit per lane (12 bits = all, as before) */
const __xenDrumEchoLaneOrder=['kick','snare','hatClosed','hatOpen','clap','perc','sample1','sample2','sample3','sample4','sample5','sample6'];
const __xenDrumEchoLaneAll=(1<<__xenDrumEchoLaneOrder.length)-1;
const __xenDrumEchoLaneAlias={hat_closed:'hatClosed',hat_open:'hatOpen'};
function __xenDrumEchoLaneBit(lane){const i=__xenDrumEchoLaneOrder.indexOf(__xenDrumEchoLaneAlias[lane]||lane);return i<0?0:1<<i}
const __xenDrumEchoIntLimits={drumEchoLanes:[0,4095],drumEchoMarker:[1,256],drumEchoMode:[0,2],drumEchoNum:[1,64],drumEchoDen:[1,128],drumEchoPolyL:[1,16],drumEchoPolyR:[1,16]};
const __xenDrumEchoLegacy=[[1,16],[1,12],[1,8],[1,6],[3,16],[1,4],[3,8],[1,2]];
const __xenDrumEchoMaxSec=3.9;
let __xenDrumEchoStepSec=null;
function __xenDrumEchoStep(){return __xenDrumEchoStepSec??.125}
function __xenDrumEchoBpm(){return Math.round(15/__xenDrumEchoStep()*10)/10}
function __xenDrumEchoGcd(a,b){a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b]}return a||1}
/* Segment layout of the beat that is playing now: [0, ...markers, 1] of one bar. */
const __xenDrumEchoEvenGrid={seg:16,cuts:Array.from({length:17},(_,i)=>i/16),shifted:false};
let __xenDrumEchoGridCache={key:null,grid:__xenDrumEchoEvenGrid};
function __xenDrumEchoGrid(){
 try{
  const m=typeof __mlSharedDrumMachine!=='undefined'?__mlSharedDrumMachine:null;
  const key=m?.liveEdit?.grid||m?.snapshot||null;
  if(key&&key===__xenDrumEchoGridCache.key)return __xenDrumEchoGridCache.grid;
  const g=m?.liveEdit?.grid||(m?.snapshot?__mlGridFromSelection(m.snapshot):null);
  if(g){const seg=Math.max(1,Math.min(256,Math.round(g.segmentsPerBar||16))),cuts=[0,...sl(g.segmentMarkers,seg),1];
   const grid={seg,cuts,shifted:cuts.some((c,i)=>Math.abs(c-i/seg)>1e-4)};__xenDrumEchoGridCache={key,grid};return grid}
 }catch{}
 return __xenDrumEchoEvenGrid;
}
function __xenDrumEchoMarkerRatio(k,grid=__xenDrumEchoGrid()){
 const kk=Math.max(1,Math.min(grid.seg*2,Math.round(k||1)));
 return Math.floor(kk/grid.seg)+grid.cuts[kk%grid.seg];
}
let __xenDrumEchoGridWatch=false;
function __xenDrumEchoWatchGrid(){
 if(__xenDrumEchoGridWatch||typeof __mlSharedDrumMachine==='undefined')return;
 __xenDrumEchoGridWatch=true;
 const retime=()=>{for(const device of __f48RackDevices)device.retimeEcho?.();if(typeof window!=='undefined')window.dispatchEvent(new Event('xensonar:drum-echo-tempo'))};
 try{__mlSharedDrumMachine.subscribe?.(retime);__mlSharedDrumMachine.subscribeEdits?.(retime)}catch{}
}
function __xenDrumEchoTimes(params){
 const p=params||{},bar=__xenDrumEchoStep()*16,mode=p.drumEchoMode??0;
 const num=p.drumEchoNum??3,den=p.drumEchoDen??16,l=p.drumEchoPolyL??1,r=p.drumEchoPolyR??1;
 const ratio=mode===2?__xenDrumEchoMarkerRatio(p.drumEchoMarker??3):num/den;
 // Time Warp (from DUB02): continuous factor that stays tempo-synced; Free ms is not warped.
 const warp=mode===1?1:Math.max(.25,Math.min(4,p.drumEchoWarp??1));
 const base=mode===1?(p.drumEchoMs??375)/1000:bar*ratio*warp;
 const feel=Math.max(-1,Math.min(1,p.drumEchoFeel??0))*bar/32;
 const left=Math.max(.005,Math.min(__xenDrumEchoMaxSec,base)),rawRight=left*l/r,right=Math.max(.005,Math.min(__xenDrumEchoMaxSec,rawRight));
 const firstLeft=Math.max(.005,Math.min(__xenDrumEchoMaxSec,left+feel)),firstRight=Math.max(.005,Math.min(__xenDrumEchoMaxSec,right+feel));
 return {left,right,firstLeft,firstRight,feel,warp,base,bar,ratioOfBar:base/bar,beats:base/(bar/4),clamped:base>__xenDrumEchoMaxSec||rawRight>__xenDrumEchoMaxSec};
}
/* nearest boundary of the active beat, for reading Free mode against the markers */
function __xenDrumEchoNearestMarker(sec){
 const grid=__xenDrumEchoGrid(),x=sec/(__xenDrumEchoStep()*16);let best=1,err=Infinity;
 for(let k=1;k<=grid.seg*2;k++){const e=Math.abs(__xenDrumEchoMarkerRatio(k,grid)-x);if(e<err){err=e;best=k}}
 return {k:best,seg:grid.seg,error:err/Math.max(1e-6,x)};
}
/* nearest small fraction of a whole note, for reading Free mode against the grid */
function __xenDrumEchoNearest(sec,maxDen=32){
 const x=sec/(__xenDrumEchoStep()*16);let best=[1,16],err=Infinity;
 for(let d=1;d<=maxDen;d++){const n=Math.max(1,Math.round(x*d));const e=Math.abs(n/d-x)/x;if(e<err-1e-9){err=e;best=[n,d]}}
 const g=__xenDrumEchoGcd(best[0],best[1]);return {num:best[0]/g,den:best[1]/g,error:err};
}
function __xenDrumEchoTupletName(num,den){
 if(den<=0)return '';
 const pow2=n=>n>0&&(n&(n-1))===0,g=__xenDrumEchoGcd(num,den),n=num/g,d=den/g;
 if(pow2(d))return n===1?'straight':n===3?'dotted':n===7?'double-dotted':'odd '+n+'/'+d;
 for(const [k,name] of [[3,'triplet'],[5,'quintuplet'],[7,'septuplet'],[9,'nonuplet'],[11,'11-tuplet'],[13,'13-tuplet']])if(d%k===0&&pow2(d/k))return name+(n>1?' ×'+n:'');
 return 'free ratio';
}
function __xenDrumEchoTempo(stepSec){
 if(!Number.isFinite(stepSec)||stepSec<=0)return;
 if(__xenDrumEchoStepSec!==null&&Math.abs(stepSec-__xenDrumEchoStepSec)<__xenDrumEchoStepSec*.002)return;
 __xenDrumEchoStepSec=stepSec;
 for(const device of __f48RackDevices)device.retimeEcho?.();
 if(typeof window!=='undefined')window.dispatchEvent(new Event('xensonar:drum-echo-tempo'));
}
function __xenDrumEchoThrow(mode){
 for(const device of __f48RackDevices)if(!(typeof OfflineAudioContext!=='undefined'&&device.ctx instanceof OfflineAudioContext))device.throwEcho?.(mode);
}
function __xenDrumEchoCurve(){
 return globalThis.__XenCurves.tanh(1,1024,false);
}
/* HOT-PATH GUARD: while a slider moves, only AudioParams are touched (coalesced to
 * one write per animation frame). App state, React tree and storage are committed
 * once the gesture rests, so the drum scheduler never competes with a fader. */
let __xenDrumEchoOverlay=null,__xenDrumEchoPending=null,__xenDrumEchoFrame=0;
function __xenDrumEchoPreview(patch){
 __xenDrumEchoOverlay={...__xenDrumEchoOverlay,...patch};__xenDrumEchoPending={...__xenDrumEchoPending,...patch};
 if(__xenDrumEchoFrame)return;
 // The whole drum rack shares this path: phaser, distance and decay included.
 // __f48RackParams is updated in memory so new drum voices pick up Drum Decay at once.
 const flush=()=>{__xenDrumEchoFrame=0;const next=__xenDrumEchoPending;__xenDrumEchoPending=null;if(!next)return;
  __f48RackParams={...__f48RackParams,...next};
  for(const device of __f48RackDevices)if(device.ctx.state!=='closed')device.update(__f48RackParams)};
 __xenDrumEchoFrame=typeof requestAnimationFrame==='function'?requestAnimationFrame(flush):setTimeout(flush,16);
}
function __xenDrumEchoReleaseOverlay(keys){
 if(!__xenDrumEchoOverlay)return;for(const key of keys)delete __xenDrumEchoOverlay[key];
 if(!Object.keys(__xenDrumEchoOverlay).length)__xenDrumEchoOverlay=null;
}
const __f48RackKey='xensonar-rhythm-rack-v1';
// Keep the established default drum excitation; the live mixer scales its output.
const __XenDrumMixReference=.52;
const __f48RackDefaults={bassVoice:'classic',bassResonance:0,bassEnvelope:1,bassDecay:1,bassSub:1,bassVoiceRecipe:null,bassVoiceUserId:'',bassVoiceUserName:'',drumPhaser:0,drumPhaserRate:.28,drumPhaserDepth:.55,drumDistance:0,drumPan:0,drumDecay:1,drumVolume:__XenDrumMixReference,drumGlue:0,drumDrive:0,drumBoom:0,drumEcho:0,drumEchoLanes:4095,drumEchoMode:0,drumEchoNum:3,drumEchoDen:16,drumEchoMarker:3,drumEchoFeel:0,drumEchoWarp:1,drumEchoMs:375,drumEchoPolyL:1,drumEchoPolyR:1,drumEchoCross:1,drumEchoFeedback:.45,drumEchoTone:.45,drumEchoSpread:.6};
function __f48CleanRack(value){
 const v=value||{},out={};
 for(const [key,fallback] of Object.entries(__f48RackDefaults)){
  if(key==='bassVoice'){out[key]=v.bassVoice==='custom'&&__xenBassVoiceRecipeClean(v.bassVoiceRecipe)?'custom':Object.hasOwn(__f48BassVoices,v[key])?v[key]:'classic';continue}
   if(key==='bassVoiceRecipe'){out[key]=out.bassVoice==='custom'?__xenBassVoiceRecipeClean(v[key]):null;continue}
   if(key==='bassVoiceUserId'||key==='bassVoiceUserName'){out[key]=out.bassVoice==='custom'&&typeof v[key]==='string'?v[key].slice(0,key==='bassVoiceUserId'?95:60):'';continue}
  if(Object.hasOwn(__xenDrumEchoIntLimits,key)){
   const [lo,hi]=__xenDrumEchoIntLimits[key];let raw=v[key];
   if(!Number.isFinite(raw)&&(key==='drumEchoNum'||key==='drumEchoDen')&&Number.isFinite(v.drumEchoDivision)){const legacy=__xenDrumEchoLegacy[Math.max(0,Math.min(7,Math.round(v.drumEchoDivision)))];raw=key==='drumEchoNum'?legacy[0]:legacy[1]}
   out[key]=Number.isFinite(raw)?Math.max(lo,Math.min(hi,Math.round(raw))):fallback;continue}
  const limits=key==='drumEchoWarp'?[.25,4]:key==='drumEchoFeel'?[-1,1]:key==='drumEchoMs'?[10,3900]:key==='drumEchoFeedback'?[0,.92]:key==='drumPhaserRate'?[.05,2]:key==='bassDecay'||key==='drumDecay'?[.25,2]:key==='bassEnvelope'?[0,2]:key==='bassSub'?[0,1.5]:key==='drumPan'?[-1,1]:[0,1];
  out[key]=Number.isFinite(v[key])?Math.max(limits[0],Math.min(limits[1],v[key])):fallback;
 }
 return out;
}
function __f48ReadRack(){try{return __f48CleanRack(JSON.parse(window.localStorage.getItem(__f48RackKey)))}catch{return {...__f48RackDefaults}}}
let __f48RackParams=__f48ReadRack();
const __f48RackDevices=new Set(),__f48DrumRacks=new WeakMap();
let __f48RackSaveTimer=null;
function __f48PersistRack(){__f48RackSaveTimer=null;try{window.localStorage.setItem(__f48RackKey,JSON.stringify(__f48RackParams))}catch{}}
if(typeof window!=='undefined')window.addEventListener?.('pagehide',()=>{if(__f48RackSaveTimer!==null){clearTimeout(__f48RackSaveTimer);__f48PersistRack()}});
function __f48PatchRack(params){
 __f48RackParams=__f48CleanRack(params);
 for(const device of __f48RackDevices)if(device.ctx.state==='closed')device.dispose();else device.update(__f48RackParams);
 clearTimeout(__f48RackSaveTimer);__f48RackSaveTimer=setTimeout(__f48PersistRack,220);
 try{if(typeof __xenDrumEchoCompanionSync==='function')__xenDrumEchoCompanionSync()}catch{}
}
let __xenDrumBusDriveCurveCache=null;
function __xenDrumBusDriveCurve(){
 if(__xenDrumBusDriveCurveCache)return __xenDrumBusDriveCurveCache;
 const c=new Float32Array(1024);
 for(let i=0;i<c.length;i++){const x=i/(c.length-1)*2-1;c[i]=Math.tanh(x*1.15+.06*x*x)/Math.tanh(1.21)}
 return __xenDrumBusDriveCurveCache=c;
}
/* DRUM-HALL-01: one long hall (~7 s generated stereo impulse, 35 ms pre-delay, 180 Hz–7.2 kHz) – the live rack's hall and,
   for native/offline drum hits (stem renders), a hall per (context, bus). */
const __xenDrumHallIRs=new WeakMap();
function __xenDrumHallIR(ctx){
 let ir=__xenDrumHallIRs.get(ctx);if(ir)return ir;
 const sr=ctx.sampleRate,len=Math.round(sr*7.2);ir=ctx.createBuffer(2,len,sr);
 for(let c=0;c<2;c++){const d=ir.getChannelData(c);let seed=c?7919:104729;
  for(let i=0;i<len;i++){seed=(seed*16807)%2147483647;const t=i/sr,n=seed/1073741823.5-1;
   d[i]=n*Math.exp(-t*.96)*(t<.012?t/.012:1)*(1-.35*Math.exp(-t*3))}}
 __xenDrumHallIRs.set(ctx,ir);return ir;
}
function __xenDrumHallChain(ctx,dest){
 const input=ctx.createGain(),pre=ctx.createDelay(.2),hp=ctx.createBiquadFilter(),conv=ctx.createConvolver(),lp=ctx.createBiquadFilter(),wet=ctx.createGain();
 pre.delayTime.value=.035;hp.type='highpass';hp.frequency.value=180;lp.type='lowpass';lp.frequency.value=7200;conv.normalize=true;conv.buffer=__xenDrumHallIR(ctx);wet.gain.value=1.5;
 input.connect(pre);pre.connect(hp);hp.connect(conv);conv.connect(lp);lp.connect(wet);wet.connect(dest);
 return {input,nodes:[input,pre,hp,conv,lp,wet]};
}
const __xenDrumHallBuses=new WeakMap();
function __xenDrumHallFor(ctx,bus){
 if(!ctx||!bus||typeof ctx.createConvolver!=='function')return null;
 let byBus=__xenDrumHallBuses.get(ctx);if(!byBus){byBus=new WeakMap();__xenDrumHallBuses.set(ctx,byBus)}
 let h=byBus.get(bus);if(!h){h=__xenDrumHallChain(ctx,bus);byBus.set(bus,h)}
 return h.input;
}
function __f48GetDrumRack(ctx,destination){
 let buses=__f48DrumRacks.get(ctx);if(!buses){buses=new WeakMap();__f48DrumRacks.set(ctx,buses)}
 const existing=buses.get(destination);if(existing)return existing;
 const input=ctx.createGain(),dry=ctx.createGain(),sum=ctx.createGain(),busBypass=ctx.createGain(),postBus=ctx.createGain(),bypass=ctx.createGain(),pan=typeof __xenCreateBalancePanner==='function'?__xenCreateBalancePanner(ctx,0):ctx.createStereoPanner(),panIn=pan.input??pan,panOut=pan.output??pan,level=ctx.createGain();
 input.connect(dry);dry.connect(sum);sum.connect(busBypass);busBypass.connect(postBus);postBus.connect(bypass);bypass.connect(panIn);panOut.connect(level);level.connect(destination);
 let volumeOwned=false,outputLevel=1;
 let phaser=null,punch=null,room=null,echo=null,echoMode=null,disposed=false,disableTimer=null,echoRetireTimer=null,lastParams=__f48RackParams;
 const ramp=(param,value)=>__xenSmoothMixParam(param,value,ctx);
 const release=branch=>{if(!branch)return;try{branch.lfo?.stop()}catch{}for(const node of branch.nodes)try{node.disconnect()}catch{}try{(branch.source||postBus).disconnect(branch.first)}catch{}};
 const makePhaser=()=>{
  const first=ctx.createGain(),wet=ctx.createGain(),lfo=ctx.createOscillator(),depth=ctx.createGain();
  const filters=Array.from({length:4},()=>ctx.createBiquadFilter());
  input.connect(first);let previous=first;
  for(const [i,filter] of filters.entries()){filter.type='allpass';filter.frequency.value=480+i*310;filter.Q.value=.55;previous.connect(filter);depth.connect(filter.frequency);previous=filter}
  previous.connect(wet);wet.gain.value=0;wet.connect(sum);lfo.type='sine';lfo.connect(depth);lfo.start();
  return {source:input,first,wet,lfo,depth,filters,nodes:[first,wet,lfo,depth,...filters]};
 };
 const makePunch=()=>{
  const hpf=ctx.createBiquadFilter(),boom=ctx.createBiquadFilter(),preDrive=ctx.createGain(),shaper=ctx.createWaveShaper(),postDrive=ctx.createGain(),warmth=ctx.createBiquadFilter();
  const glueDry=ctx.createGain(),comp=ctx.createDynamicsCompressor(),glueWet=ctx.createGain(),out=ctx.createGain();
  hpf.type='highpass';hpf.frequency.value=28;hpf.Q.value=.7;
  boom.type='lowshelf';boom.frequency.value=62;boom.gain.value=0;
  preDrive.gain.value=1;shaper.curve=__xenDrumBusDriveCurve();postDrive.gain.value=1;
  warmth.type='highshelf';warmth.frequency.value=6500;warmth.gain.value=0;
  comp.attack.value=.01;comp.release.value=.095;comp.knee.value=10;comp.threshold.value=-6;comp.ratio.value=2;
  glueDry.gain.value=1;glueWet.gain.value=0;out.gain.value=0;
  sum.connect(hpf);hpf.connect(boom);boom.connect(preDrive);preDrive.connect(shaper);shaper.connect(postDrive);postDrive.connect(warmth);
  warmth.connect(glueDry);glueDry.connect(out);
  warmth.connect(comp);comp.connect(glueWet);glueWet.connect(out);
  out.connect(postBus);
  return {source:sum,first:hpf,hpf,boom,preDrive,shaper,postDrive,warmth,glueDry,comp,glueWet,out,nodes:[hpf,boom,preDrive,shaper,postDrive,warmth,glueDry,comp,glueWet,out]};
 };
 const makeRoom=()=>{
  const first=ctx.createBiquadFilter(),direct=ctx.createGain(),delayA=ctx.createDelay(.2),delayB=ctx.createDelay(.2),damp=ctx.createBiquadFilter(),reflections=ctx.createGain();
  first.type='lowpass';first.frequency.value=20000;first.Q.value=.4;
  direct.gain.value=0;reflections.gain.value=0;delayA.delayTime.value=.027;delayB.delayTime.value=.061;damp.type='lowpass';damp.frequency.value=3200;
  postBus.connect(first);first.connect(direct);direct.connect(panIn);
  first.connect(delayA);delayA.connect(damp);delayA.connect(delayB);delayB.connect(damp);damp.connect(reflections);reflections.connect(panIn);
  return {source:postBus,first,direct,reflections,nodes:[first,direct,delayA,delayB,damp,reflections]};
 };
 /* Per side: a first tap (period + feel) feeds a node; the node is heard and
  * re-enters the loop line (exact period) through filter/saturation, either on
  * its own side (self) or the other side (cross). Cross 1 = classic ping-pong;
  * Cross 0 = two independent echoes at the L:R rate ratio. */
 const makeEcho=()=>{
  __xenDrumEchoWatchGrid();
  const tap=ctx.createGain(),send=ctx.createGain(),inR=ctx.createGain(),firstL=ctx.createDelay(4),firstR=ctx.createDelay(4),delayL=ctx.createDelay(4),delayR=ctx.createDelay(4),nodeL=ctx.createGain(),nodeR=ctx.createGain(),merger=ctx.createChannelMerger(2),ret=ctx.createGain();
  const hop=()=>{const hp=ctx.createBiquadFilter(),lp=ctx.createBiquadFilter(),shape=ctx.createWaveShaper(),self=ctx.createGain(),cross=ctx.createGain();
   hp.type='highpass';hp.frequency.value=140;hp.Q.value=.5;lp.type='lowpass';lp.Q.value=.6;shape.curve=__xenDrumEchoCurve();shape.oversample='2x';self.gain.value=0;cross.gain.value=0;
   hp.connect(lp);lp.connect(shape);shape.connect(self);shape.connect(cross);return {hp,lp,shape,self,cross}};
  const a=hop(),b=hop(),outLL=ctx.createGain(),outRR=ctx.createGain(),outLR=ctx.createGain(),outRL=ctx.createGain();
  send.gain.value=0;inR.gain.value=0;ret.gain.value=.72;
  postBus.connect(send);tap.connect(send);send.connect(firstL);firstL.connect(nodeL);send.connect(inR);inR.connect(firstR);firstR.connect(nodeR);
  nodeL.connect(a.hp);a.self.connect(delayL);a.cross.connect(delayR);delayL.connect(nodeL);
  nodeR.connect(b.hp);b.self.connect(delayR);b.cross.connect(delayL);delayR.connect(nodeR);
  nodeL.connect(outLL);outLL.connect(merger,0,0);nodeL.connect(outLR);outLR.connect(merger,0,1);
  nodeR.connect(outRR);outRR.connect(merger,0,1);nodeR.connect(outRL);outRL.connect(merger,0,0);
  merger.connect(ret);ret.connect(panIn);
  return {tap,fromBus:true,send,inR,firstL,firstR,delayL,delayR,nodeL,nodeR,targets:new Map(),a,b,outLL,outRR,outLR,outRL,ret,
   nodes:[tap,send,inR,firstL,firstR,delayL,delayR,nodeL,nodeR,merger,ret,outLL,outRR,outLR,outRL,a.hp,a.lp,a.shape,a.self,a.cross,b.hp,b.lp,b.shape,b.self,b.cross]};
 };
 /* DRUM-HALL-01: a long hall for single hits (shared builder); built on first use */
 let hall=null;
 const makeHall=()=>__xenDrumHallChain(ctx,panIn);
 const releaseEcho=()=>{if(!echo)return;for(const node of echo.nodes)try{node.disconnect()}catch{}try{postBus.disconnect(echo.send)}catch{}echo=null};
 const scheduleEchoRetire=()=>{
  if(echoRetireTimer!==null){clearTimeout(echoRetireTimer);echoRetireTimer=null}
  if(echo&&!(lastParams.drumEcho>.001)&&!echoMode){
   echoRetireTimer=setTimeout(()=>{echoRetireTimer=null;if(echo&&!(lastParams.drumEcho>.001)&&!echoMode)releaseEcho()},2400);
  }
 };
 const applyEcho=(params,glide)=>{
  if(!echo)return;const now=ctx.currentTime,times=__xenDrumEchoTimes(params);
  const lines=[[echo.firstL,times.firstLeft],[echo.firstR,times.firstRight],[echo.delayL,times.left],[echo.delayR,times.right]];
  const hold=param=>{if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(now);else{const v=param.value;param.cancelScheduledValues(now);param.setValueAtTime(v,now)}};
  // Small moves bend like tape. A big jump would sweep the pitch wildly and write a
  // discontinuity into the loop, so the line is muted for ~40 ms, re-placed, and faded back.
  const jump=glide&&lines.some(([d,time])=>{const target=echo.targets.get(d)??d.delayTime.value;return Math.abs(Math.log(Math.max(.005,time)/Math.max(.005,target)))>Math.log(1.12)});
  if(jump){
   for(const node of [echo.nodeL,echo.nodeR]){const v=node.gain.value;node.gain.cancelScheduledValues(now);node.gain.setValueAtTime(v,now);node.gain.linearRampToValueAtTime(0,now+.035)}
   for(const [d,time] of lines){hold(d.delayTime);d.delayTime.setValueAtTime(time,now+.04);echo.targets.set(d,time)}
   for(const node of [echo.nodeL,echo.nodeR]){node.gain.setValueAtTime(0,now+.04);node.gain.linearRampToValueAtTime(1,now+.11)}
  }else for(const [d,time] of lines){
   if(glide&&Math.abs((echo.targets.get(d)??d.delayTime.value)-time)<1e-4)continue;
   hold(d.delayTime);if(glide)d.delayTime.setTargetAtTime(time,now,.09);else d.delayTime.setValueAtTime(time,now);echo.targets.set(d,time)}
  const tone=params.drumEchoTone??.45,cutoff=700*Math.pow(2,tone*4.4),spread=params.drumEchoSpread??.6,cross=params.drumEchoCross??1;
  const send=echoMode==='throw'?1:params.drumEcho,fb=echoMode==='spin'?.96:params.drumEchoFeedback;
  // DRUM-ECHO-LANES-01: all drums = the processed drum bus as before; a selection = only the ticked lanes (fed per hit into echo.tap)
  const all=((params.drumEchoLanes??__xenDrumEchoLaneAll)&__xenDrumEchoLaneAll)===__xenDrumEchoLaneAll;
  if(all!==echo.fromBus){try{if(all)postBus.connect(echo.send);else postBus.disconnect(echo.send)}catch{}echo.fromBus=all}
  ramp(echo.send.gain,send);ramp(echo.inR.gain,1-cross);
  for(const h of [echo.a,echo.b]){ramp(h.self.gain,fb*(1-cross));ramp(h.cross.gain,fb*cross);ramp(h.lp.frequency,cutoff);ramp(h.hp.frequency,echoMode==='spin'?260:140)}
  ramp(echo.outLL.gain,.5+spread*.5);ramp(echo.outRR.gain,.5+spread*.5);ramp(echo.outLR.gain,.5-spread*.5);ramp(echo.outRL.gain,.5-spread*.5);
  scheduleEchoRetire();
 };
 const onContextState=()=>{if(ctx.state==='closed')device.dispose()};
 const device={ctx,input,
  retimeEcho(){if(!disposed&&echo&&ctx.state!=='closed')applyEcho(lastParams,true)},
  hallTap(){if(disposed||ctx.state==='closed')return null;if(!hall)hall=makeHall();return hall.input},
  // DRUM-ECHO-LANES-01: the echo input for a lane-filtered companion stem (preview playback)
  echoInput(){if(disposed||ctx.state==='closed')return null;if(!echo){echo=makeEcho();applyEcho(lastParams,false)}return echo.tap},
  // the echo input for one hit of this lane, or null (all lanes: the bus feeds the echo; lane not ticked; no echo)
  echoTapFor(lane){if(disposed||!echo||echo.fromBus)return null;return ((lastParams.drumEchoLanes??__xenDrumEchoLaneAll)&__xenDrumEchoLaneBit(lane))?echo.tap:null},
  previewEcho(patch){if(disposed||ctx.state==='closed')return;lastParams={...lastParams,...patch};
   if(lastParams.drumEcho>.001&&!echo){echo=makeEcho();applyEcho(lastParams,false)}else applyEcho(lastParams,true)},
  throwEcho(mode){if(disposed||ctx.state==='closed')return;echoMode=mode==='throw'||mode==='spin'?mode:null;
   if(echoMode&&!echo){echo=makeEcho();applyEcho(lastParams,false)}
   if(echo)applyEcho(lastParams,true)},
  update(params){if(disposed||ctx.state==='closed')return;if(__xenDrumEchoOverlay)params={...params,...__xenDrumEchoOverlay};lastParams=params;if(disableTimer!==null){clearTimeout(disableTimer);disableTimer=null}
   const mix=params.drumPhaser*.48,distance=params.drumDistance,placed=distance>.001;
   const glue=params.drumGlue??0,drive=params.drumDrive??0,boom=params.drumBoom??0,punchOn=glue>.001||drive>.001||boom>.001;
   ramp(pan.pan,params.drumPan);if(volumeOwned)device.setVolume(params.drumVolume);
   if(mix>.001&&!phaser)phaser=makePhaser();if(punchOn&&!punch)punch=makePunch();if(placed&&!room)room=makeRoom();
   if(params.drumEcho>.001&&!echo){echo=makeEcho();applyEcho(params,false)}else applyEcho(params,true);
   ramp(dry.gain,1-mix);ramp(busBypass.gain,punchOn?0:1);ramp(bypass.gain,placed?0:1);
   if(phaser){ramp(phaser.wet.gain,mix);ramp(phaser.lfo.frequency,params.drumPhaserRate);ramp(phaser.depth.gain,params.drumPhaserDepth*400)}
   if(punch){
    ramp(punch.out.gain,punchOn?1:0);
    ramp(punch.boom.gain,boom*7.5);
    ramp(punch.preDrive.gain,1+drive*3);
    ramp(punch.postDrive.gain,1/(1+drive*.58));
    ramp(punch.warmth.gain,-drive*2.4);
    ramp(punch.comp.threshold,-6-glue*20);
    ramp(punch.comp.ratio,2+glue*4.5);
    ramp(punch.glueDry.gain,1-glue*.65);
    ramp(punch.glueWet.gain,glue*(.68+glue*.35));
   }
   if(room){ramp(room.first.frequency,20000*Math.pow(.2,distance));ramp(room.direct.gain,placed?1-distance*.36:0);ramp(room.reflections.gain,placed?distance*.14:0)}
   if(phaser&&mix<=.001||punch&&!punchOn||room&&!placed)disableTimer=setTimeout(()=>{
    disableTimer=null;if(phaser&&lastParams.drumPhaser<=.001){release(phaser);phaser=null}
    if(punch&&(lastParams.drumGlue??0)<=.001&&(lastParams.drumDrive??0)<=.001&&(lastParams.drumBoom??0)<=.001){release(punch);punch=null}
    if(room&&lastParams.drumDistance<=.001){release(room);room=null}
   },160);
  },
  setVolume(value){if(disposed||!Number.isFinite(value))return;volumeOwned=true;outputLevel=Math.max(0,Math.min(1,value));ramp(level.gain,outputLevel/__XenDrumMixReference)},
  diagnostics(){return {panStages:1,levelStages:1,level:outputLevel,phaserNodes:phaser?.nodes.length||0,punchNodes:punch?.nodes.length||0,placementNodes:room?.nodes.length||0,echoNodes:echo?.nodes.length||0,echoSec:echo?[echo.firstL.delayTime.value,echo.firstR.delayTime.value,echo.delayL.delayTime.value,echo.delayR.delayTime.value]:null,echoMode,lfo:!!phaser,disposed}},
  dispose(){if(disposed)return;disposed=true;clearTimeout(disableTimer);clearTimeout(echoRetireTimer);release(phaser);release(punch);release(room);releaseEcho();if(hall){for(const n of hall.nodes)try{n.disconnect()}catch{}hall=null}phaser=punch=room=null;for(const node of [input,dry,sum,busBypass,postBus,bypass,pan,level])node.disconnect();ctx.removeEventListener?.('statechange',onContextState);buses.delete(destination);__f48RackDevices.delete(device)}
 };
 buses.set(destination,device);__f48RackDevices.add(device);ctx.addEventListener?.('statechange',onContextState);device.update(__f48RackParams);return device;
}
function __f48Range({label,value,onChange,min=0,max=1,step=.01,suffix='',digits=2}){
 return u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsxs('span',{children:[label,' ',Number(value).toFixed(digits),suffix]}),u.jsx('input',{'aria-label':label,type:'range',min,max,step,value,onChange:event=>onChange(Number(event.target.value))})]});
}
/* BVA-02: independent one-shot listening context; OPe is the actual Bass synthesis owner.
 * No rhythm transport, session state, voice-library write or live bus is borrowed. */
function __xenBassAuditionCreate(onState){
 let ctx=null,master=null,route=null,active=null,pendingTimer=null,retireTimers=new Map(),revision=0,
  disposed=false,lastStart=0,lastRequested=null;
 const status=(state,message)=>{if(!disposed)onState?.(state,message)};
 const fade=voice=>{
  if(!voice)return;
  const {gate}=voice;
  try{
   const now=ctx?.currentTime??0;
   gate.gain.cancelScheduledValues(now);
   gate.gain.setValueAtTime(Math.max(0,gate.gain.value),now);
   gate.gain.linearRampToValueAtTime(0,now+.018);
  }catch{}
  const timer=setTimeout(()=>{retireTimers.delete(timer);try{gate.disconnect()}catch{}},90);
  retireTimers.set(timer,gate);
 };
 const ensure=()=>{
  if(ctx&&ctx.state!=='closed')return ctx;
  const Constructor=window.AudioContext||window.webkitAudioContext;
  if(typeof Constructor!=='function')throw Error('AudioContext is not supported in this browser.');
  ctx=new Constructor();
  const limiter=ctx.createDynamicsCompressor();
  limiter.threshold.value=-18;limiter.knee.value=12;limiter.ratio.value=5;
  limiter.attack.value=.003;limiter.release.value=.13;
  master=ctx.createGain();master.gain.value=.17;
  master.connect(limiter);limiter.connect(ctx.destination);
  // Canonical Bass Pan + EQ; these are not a second DSP or the active master bus.
  route=__XenPan.route(ctx,'bass',master);
  return ctx;
 };
 async function play(params,hz=82.406889){
  if(disposed)return;
  const token=++revision;
  if(pendingTimer!==null){clearTimeout(pendingTimer);pendingTimer=null;}
  lastRequested=null;
  try{
   const context=ensure();
   if(context.state==='suspended')await context.resume();
   if(disposed||token!==revision||context.state!=='running')return;
   if(active)fade(active);
   active=null;
   const gate=context.createGain();gate.gain.value=0;gate.connect(route);
   const now=context.currentTime;
   gate.gain.setValueAtTime(0,now);
   gate.gain.linearRampToValueAtTime(1,now+.012);
   const owner=OPe({audioCtx:context,nexusParamsRef:{current:{...params}},
    bassDestination:gate,bassVoiceAudition:true,applyLiveAttack:false});
   const note=owner.playBassNote(now+.025,Math.min(220,Math.max(40,Number(hz)||82.406889)),
    .30,.64,.72,{ghost:false});
   if(!note){gate.disconnect();status('error','Preview note could not be started.');return;}
   active={gate,note};lastStart=Date.now();
   status('playing','Audition · current sound (including Bass EQ). No save required.');
  }catch(error){status('error','Audition unavailable: '+(error?.message||String(error)));}
 }
 function request(params,hz){
  if(disposed||!ctx||ctx.state!=='running')return;
  lastRequested={params:{...params},hz};
  if(pendingTimer!==null)return;
  const elapsed=Date.now()-lastStart;
  const delay=elapsed>=180?0:Math.max(16,180-elapsed);
  pendingTimer=setTimeout(()=>{
   pendingTimer=null;
   const next=lastRequested;lastRequested=null;
   if(next)void play(next.params,next.hz);
  },delay);
 }
 function stop(){
  revision++;
  if(pendingTimer!==null){clearTimeout(pendingTimer);pendingTimer=null;}
  lastRequested=null;
  fade(active);active=null;
  status('idle','Preview stopped. No Voice or Pattern was saved.');
 }
 function dispose(){
  if(disposed)return;
  disposed=true;revision++;
  if(pendingTimer!==null){clearTimeout(pendingTimer);pendingTimer=null;}
  lastRequested=null;
  for(const [timer,gate] of retireTimers){
   clearTimeout(timer);try{gate.disconnect()}catch{}
  }
  retireTimers.clear();
  try{active?.gate.disconnect()}catch{}
  if(ctx){try{ctx.close()}catch{}}
  ctx=master=route=active=null;
 }
 return {play,request,stop,dispose,ready:()=>!!ctx&&ctx.state==='running'};
}
/* BVE-01: this is the existing Bass Workshop sound panel, not a second instrument UI. */
function __f48BassSound({params,update}){
 const [expanded,setExpanded]=P.useState(false),[newName,setNewName]=P.useState(''),
  [notice,setNotice]=P.useState(''),[libraryRevision,refreshLibrary]=P.useReducer(v=>v+1,0),
  [auditionHz,setAuditionHz]=P.useState(82),[previewError,setPreviewError]=P.useState('');
 const auditionRef=P.useRef(null);
 if(!auditionRef.current)auditionRef.current=__xenBassAuditionCreate((state,message)=>{
  setPreviewError(state==='error'?message:'');
 });
 P.useEffect(()=>()=>auditionRef.current?.dispose(),[]);
 // The preview is explicitly click-only. Editing a Voice never plays or saves it.
 const applyVoice=patch=>update(patch);
 const previewVoice=()=>{void auditionRef.current.play(params,auditionHz);};
 P.useEffect(()=>{
  const refresh=()=>refreshLibrary();
  window.addEventListener(__xenBassUserVoicesChanged,refresh);window.addEventListener('storage',refresh);
  return()=>{window.removeEventListener(__xenBassUserVoicesChanged,refresh);window.removeEventListener('storage',refresh)};
 },[]);
 const library=__xenBassUserVoicesLoad(),recipe=__xenBassVoiceResolve(params),
  selectedSaved=library.find(v=>v.id===params.bassVoiceUserId)||null,
  clean=__xenBassVoiceRecipeClean(params.bassVoiceRecipe),
  isSavedExact=!!selectedSaved&&!!clean&&JSON.stringify(clean)===JSON.stringify(selectedSaved.recipe),
  selection=params.bassVoice==='custom'?(isSavedExact?'user:'+selectedSaved.id:'custom'):(params.bassVoice??'classic'),
  changeVoice=value=>{
   setNotice('');
   if(value.startsWith('user:')){
    const saved=library.find(v=>'user:'+v.id===value);
    if(!saved){setNotice('Saved Voice is no longer available.');return;}
    applyVoice({bassVoice:'custom',bassVoiceRecipe:{...saved.recipe},bassVoiceUserId:saved.id,bassVoiceUserName:saved.name});
   }else if(value!=='custom'&&Object.hasOwn(__f48BassVoices,value)){
    applyVoice({bassVoice:value,bassVoiceRecipe:null,bassVoiceUserId:'',bassVoiceUserName:''});
   }
  },
  edit=(key,value)=>{
   const next={...recipe,[key]:value};
   // Disabling the legacy Grit-dependent main oscillator is required when manually choosing a wave.
   if(key==='wave'&&next.classicMode)next.classicMode=false;
   const valid=__xenBassVoiceRecipeClean(next);
   if(valid){applyVoice({bassVoice:'custom',bassVoiceRecipe:valid,
      bassVoiceUserId:params.bassVoiceUserId||'',bassVoiceUserName:params.bassVoiceUserName||''});setNotice('Working copy · Save Voice As or Update Voice to store the recipe.');}
  },
  saveAs=()=>{try{const saved=__xenBassUserVoiceSaveAs(newName,recipe);
     applyVoice({bassVoice:'custom',bassVoiceRecipe:{...saved.recipe},bassVoiceUserId:saved.id,bassVoiceUserName:saved.name});
     setNewName('');setNotice('Saved new Voice: '+saved.name+' · Bass Pattern still needs Save As / Update.');
    }catch(error){setNotice(error.message)}},
  updateSaved=()=>{try{const saved=__xenBassUserVoiceUpdate(params.bassVoiceUserId,recipe);
     applyVoice({bassVoice:'custom',bassVoiceRecipe:{...saved.recipe},bassVoiceUserId:saved.id,bassVoiceUserName:saved.name});
     setNotice('Updated saved Voice: '+saved.name+' · Existing Bass Pattern snapshots were not overwritten.');
    }catch(error){setNotice(error.message)}},
  deleteSaved=()=>{
   if(!selectedSaved||!window.confirm('Delete saved Voice "'+selectedSaved.name+'"? Existing Bass Pattern and Session snapshots keep their sound.'))return;
   try{__xenBassUserVoiceRemove(selectedSaved.id);
    applyVoice({bassVoice:'custom',bassVoiceRecipe:{...recipe},bassVoiceUserId:'',bassVoiceUserName:''});
    setNotice('Saved Voice deleted. Current sound remains as an unsaved working copy.');
   }catch(error){setNotice(error.message)}
  },
  range=(label,key,min,max,step=.01)=>u.jsx(__f48Range,{label,value:recipe[key],min,max,step,onChange:v=>edit(key,v)},key),
  waveOptions=[u.jsx('option',{value:'',children:'Off'},'off'),...__xenBassVoiceWaves.map(w=>u.jsx('option',{value:w,children:w},w))];
 return u.jsxs('section',{className:'xen-bass-sound','data-xen-bass-voice-section':true,children:[
  u.jsx('div',{className:'xen-rhythm-title',children:'Bass Voice & Envelope'}),
  u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:'Voice'}),
   u.jsx('select',{'aria-label':'Bass Voice',value:selection,onChange:e=>changeVoice(e.target.value),children:[
    ...Object.entries(__f48BassVoices).map(([id,voice])=>u.jsx('option',{value:id,children:voice.label},id)),
    ...library.map(v=>u.jsx('option',{value:'user:'+v.id,children:'★ '+v.name},v.id)),
    ...(params.bassVoice==='custom'&&!isSavedExact?[u.jsx('option',{value:'custom',children:'✎ Unsaved Custom / working copy'},'custom')]:[])]})]}),
  u.jsxs('div',{className:'xen-bva-inline','data-xen-bass-audition':true,children:[
   u.jsxs('label',{className:'xen-bva-hz',children:['Hz',u.jsx('input',{
    type:'range',min:40,max:220,step:1,value:auditionHz,'aria-label':'Hz',
    onChange:e=>setAuditionHz(Number(e.target.value))})]}),
   u.jsx('button',{type:'button','data-xen-audition-play':true,onClick:previewVoice,children:'▶ Preview'}),
   previewError?u.jsx('small',{className:'xen-bva-error',role:'alert',children:previewError}):null
  ]}),
  u.jsxs('div',{className:'xen-bve-toolbar',children:[
   u.jsx('button',{type:'button','aria-expanded':expanded,'aria-controls':'xen-bve-editor',
    'data-xen-bass-edit-toggle':true,onClick:()=>setExpanded(v=>!v),children:expanded?'▾ Hide Voice Editor':'▸ Edit Voice'}),
   u.jsx('span',{className:'xen-bve-caption',children:params.bassVoice==='custom'?(isSavedExact?'Saved · '+selectedSaved.name:params.bassVoiceUserName?'Edited copy · '+params.bassVoiceUserName:'Unsaved Custom'):'Factory · read-only'})]}),
  expanded&&u.jsxs('div',{id:'xen-bve-editor',className:'xen-bve-editor','data-xen-bass-voice-editor':true,children:[
   u.jsx('div',{className:'xen-bve-hint',children:'Factory recipes remain unchanged. Editing makes a working copy. Your existing Tone, Grit, Envelope and EQ stay separate.'}),
   u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:'Primary Wave'}),
    u.jsx('select',{'aria-label':'Primary Wave',value:recipe.wave,onChange:e=>edit('wave',e.target.value),children:__xenBassVoiceWaves.map(w=>u.jsx('option',{value:w,children:w},w))})]}),
   u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:'Secondary Wave'}),
    u.jsx('select',{'aria-label':'Secondary Wave',value:recipe.second||'',onChange:e=>edit('second',e.target.value||null),children:waveOptions})]}),
   u.jsxs('label',{className:'xen-rhythm-control'+(!recipe.second?' xen-bve-muted':''),children:[
    u.jsxs('span',{children:['Secondary Frequency Ratio ',recipe.detune.toFixed(3)]}),
    u.jsx(__XenRange,{type:'range','aria-label':'Secondary Frequency Ratio',min:.25,max:4,step:.001,value:recipe.detune,disabled:!recipe.second,onChange:e=>edit('detune',Number(e.target.value))})]}),
   u.jsx('small',{children:'Second oscillator ratio: 1.000 = unison, 1.500 = fifth, 2.000 = octave. The stored code field is detune.'}),
   range('Sub Layer', 'sub',0,1.5),range('Filter Color','color',.2,2.5),range('Voice Gain','gain',.05,1.25),
   u.jsxs('label',{className:'xen-bve-classic',children:[
    u.jsx('input',{type:'checkbox','aria-label':'Classic Grit Excitation',checked:recipe.classicMode,onChange:e=>edit('classicMode',e.target.checked)}),
    u.jsx('span',{children:'Classic Grit Excitation (legacy oscillator & glide behavior)'})]}),
   /* BASS-V2-01 / BASS-DAW-01: modern shaping. Every control starts at the value that equals the classic behaviour. */
   u.jsxs('div',{className:'xen-bve-modern','data-xen-bass-v2':true,children:[
    u.jsx('div',{className:'xen-rhythm-title',children:'Modern shaping & FM / ADSR'}),
    u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:'Filter Mode'}),
     u.jsx('select',{'aria-label':'Filter Mode',value:recipe.ftype||'lowpass',onChange:e=>edit('ftype',e.target.value),children:[
      u.jsx('option',{value:'lowpass',children:'Lowpass'},'lowpass'),u.jsx('option',{value:'bandpass',children:'Bandpass'},'bandpass'),u.jsx('option',{value:'notch',children:'Notch'},'notch')]})]}),
    u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:'Filter Slope'}),
     u.jsx('select',{'aria-label':'Filter Slope',value:String(recipe.poles===4?4:2),onChange:e=>edit('poles',Number(e.target.value)),children:[
      u.jsx('option',{value:'2',children:'12 dB / octave'},'2'),u.jsx('option',{value:'4',children:'24 dB / octave'},'4')]})]}),
    u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:'Sub Wave'}),
     u.jsx('select',{'aria-label':'Sub Wave',value:recipe.subWave||'sine',onChange:e=>edit('subWave',e.target.value),children:__xenBassVoiceWaves.map(w=>u.jsx('option',{value:w,children:w},w))})]}),
    ...[['Attack (s)','att',0,.08,.001,0],['Amp Sustain','sus',.05,1,.01,1],['Amp Release (s)','rel',.005,.5,.005,.035],
     ['FM Depth (Osc B → A)','fm',0,1,.01,0],['Filter Keytrack','ftrack',0,1,.02,1],
     ['Filter Env Depth','fenv',0,2.5,.01,1],['Filter Decay (share of note)','fdec',.04,1.2,.01,.58],['Extra Resonance','res',0,1,.01,0],
     ['Pitch Drop (start ratio)','pdrop',1,4,.01,1],['Pitch Drop Time (s)','pdec',.005,.25,.001,.04],['Unison Voices','uni',1,3,1,1],['Unison Spread','spread',0,.02,.0005,0],
     ['Drive','drive',0,1,.01,0],['Glide Time (s)','glide',0,.3,.005,.08]].map(([label,key,min,max,step,def])=>u.jsx(__f48Range,{label,value:recipe[key]??def,min,max,step,digits:step<.01?3:step>=1?0:2,onChange:v=>edit(key,v)},key))]}),
   u.jsxs('div',{className:'xen-bve-save',children:[
    u.jsx('input',{type:'text',value:newName,maxLength:60,placeholder:'Name for a new Voice','aria-label':'New Voice Name',onChange:e=>setNewName(e.target.value)}),
    u.jsx('button',{type:'button',onClick:saveAs,children:'Save Voice As'}),
    u.jsx('button',{type:'button',disabled:!selectedSaved||isSavedExact,onClick:updateSaved,children:'Update Voice'}),
    u.jsx('button',{type:'button',disabled:!selectedSaved,onClick:deleteSaved,children:'Delete Voice'})]}),
   u.jsx('small',{className:'xen-bve-saved-help',children:'Saving a Voice stores its recipe in your user library. To store the sound with this Bass Pattern, also choose Bass Pattern Save As / Update. Session Save carries the active recipe snapshot.'}),
   u.jsx('div',{'aria-live':'polite',className:'xen-bve-notice',children:notice})
  ]}),
  ...[['Filter Resonance','bassResonance',0,1],['Filter Envelope','bassEnvelope',0,2],['Bass Decay','bassDecay',.25,2],['Sub Weight','bassSub',0,1.5]].map(([label,key,min,max])=>u.jsx(__f48Range,{label,value:params[key]??__f48RackDefaults[key],min,max,onChange:value=>applyVoice({[key]:value})},key)),
  typeof __XenBassDuck!=='undefined'&&u.jsx(__xenBassDuckPanel,{}),
  u.jsx('button',{type:'button',onClick:()=>{applyVoice({bassVoice:'classic',bassVoiceRecipe:null,bassVoiceUserId:'',bassVoiceUserName:'',bassResonance:0,bassEnvelope:1,bassDecay:1,bassSub:1});setNotice('Reset to factory Classic Forge.');},children:'Reset Bass Voice'})
 ]});
}
function __xenBassDuckPanel(){
 const duck=P.useSyncExternalStore(__XenBassDuck.subscribe,__XenBassDuck.snapshot,__XenBassDuck.snapshot);
 const labelRef=P.useRef(null),barRef=P.useRef(null);
 P.useEffect(()=>{
  const on=duck.depth>1e-4;
  if(!on){
   if(labelRef.current)labelRef.current.textContent='Off';
   if(barRef.current)barRef.current.style.transform='scaleX(0)';
   return;
  }
  let raf=0,lastPct=-1;
  const tick=()=>{
   if(typeof document==='undefined'||!document.hidden){
    const pct=Math.round(__XenBassDuck.reduction()*100);
    if(pct!==lastPct){
     lastPct=pct;
     if(labelRef.current)labelRef.current.textContent=`-${pct}%`;
     if(barRef.current)barRef.current.style.transform=`scaleX(${(pct*0.01).toFixed(3)})`;
    }
   }
   raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(raf);
 },[duck.depth]);
 return u.jsxs('div',{className:'xen-bass-duck','data-xen-bass-duck':true,children:[
  u.jsxs('div',{className:'xen-bass-duck-head',children:[
   u.jsx('span',{className:'xen-rhythm-title',children:'Kick Sidechain Duck'}),
   u.jsx('span',{ref:labelRef,className:'xen-bass-duck-gr',children:duck.depth>.001?'-0%':'Off'})
  ]}),
  u.jsx('div',{className:'xen-bass-duck-meter','aria-hidden':'true',children:u.jsx('div',{ref:barRef,className:'xen-bass-duck-meter-bar',style:{width:'100%',transformOrigin:'left center',transform:'scaleX(0)',willChange:'transform'}})}),
  u.jsx(__f48Range,{label:'Duck Depth',value:duck.depth,min:0,max:.95,step:.01,onChange:v=>__XenBassDuck.set({depth:v})}),
  u.jsx(__f48Range,{label:'Duck Release (s)',value:duck.release,min:.03,max:.45,step:.01,onChange:v=>__XenBassDuck.set({release:v})})
 ]});
}
function __f48TransformBeat(grid,kind){
 const next=im(grid),steps=next.stepCount,seg=next.segmentsPerBar||16;
 if(kind==='double'){
  const curBars=Math.max(1,next.bars||1),maxBars=typeof __xenMaxPatternBars==='number'?__xenMaxPatternBars:8;
  if(curBars>=maxBars)return next;
  const newBars=Math.min(maxBars,curBars*2),newSteps=newBars*seg;
  next.bars=newBars;next.stepCount=newSteps;
  for(const lane of next.laneOrder||zT){
   const src=next.laneSteps[lane]||[];
   next.laneSteps[lane]=Array.from({length:newSteps},(_,i)=>src[i%steps]||0);
  }
  const nextProgs={};
  if(next.stepPrograms)for(const lane of Object.keys(next.stepPrograms)){
   const src=next.stepPrograms[lane]||{},out={};
   for(let rep=0;rep*steps<newSteps;rep++){
    for(const [idx,prog] of Object.entries(src)){
     const t=rep*steps+Number(idx);
     if(t<newSteps&&(next.laneSteps[lane]?.[t]||0)>0)out[t]={...prog,stepIndex:t,layers:(prog.layers||[]).map(l=>({...l}))};
    }
   }
   if(Object.keys(out).length)nextProgs[lane]=out;
  }
  next.stepPrograms=nextProgs;next.useCustom=true;return next;
 }
 if(kind==='humanize'){
  next.stepPrograms=next.stepPrograms||{};
  for(const lane of next.laneOrder||zT){
   const src=next.laneSteps[lane]||[],progs={...(next.stepPrograms[lane]||{})};
   const isKick=lane==='kick',isHat=lane==='hatClosed'||lane==='hatOpen';
   for(let i=0;i<steps;i++){
    const v=src[i]||0;if(v<=0)continue;
    const isDownbeat=i%seg===0;
    const velJitter=isDownbeat&&isKick?1:(1+(Math.random()*2-1)*(isHat?.16:.11));
    const nv=Math.max(.18,Math.min(1.2,Math.round(v*velJitter*100)/100));
    src[i]=nv;
    const p=WH(progs[i],lane,i,nv);
    const maxShift=isDownbeat&&isKick?.012:isHat?.065:.045;
    p.value=nv;
    p.microOffsetRatio=Math.max(-.45,Math.min(.45,Math.round((p.microOffsetRatio+(Math.random()*2-1)*maxShift)*100)/100));
    progs[i]=p;
   }
   next.laneSteps[lane]=src;next.stepPrograms[lane]=progs;
  }
  next.useCustom=true;return next;
 }
 if(kind==='ghost'){
  const sn=next.laneSteps.snare||Array(steps).fill(0),kk=next.laneSteps.kick||[];
  const ghosts=[Math.round(seg*3/16),Math.round(seg*7/16),Math.round(seg*9/16),Math.round(seg*15/16)];
  next.stepPrograms=next.stepPrograms||{};
  const snProgs={...(next.stepPrograms.snare||{})};
  for(let bar=0;bar<Math.max(1,next.bars||1);bar++){
   for(const g of ghosts){
    const i=bar*seg+Math.max(0,Math.min(seg-1,g));
    if(i<steps&&!(sn[i]>0)&&!(kk[i]>0)){
     const v=Math.round((.26+Math.random()*.1)*100)/100;
     sn[i]=v;
     const p=WH(snProgs[i],'snare',i,v);p.value=v;p.decayLock=.65;p.toneLock=.72;snProgs[i]=p;
    }
   }
  }
  next.laneSteps.snare=sn;next.stepPrograms.snare=snProgs;next.useCustom=true;return next;
 }
 for(const lane of next.laneOrder||zT){const source=next.laneSteps[lane]||[];
  next.laneSteps[lane]=Array.from({length:steps},(_,i)=>{
   if(kind==='right'||kind==='left')return source[(i+(kind==='right'?-1:1)+steps)%steps]||0;
   if(kind==='sparse')return i%2===0?source[i]||0:0;
   if(kind==='pulse'&&(lane==='hatClosed'||lane==='hatOpen'))return lane==='hatClosed'&&i%2===0?.65:0;
   if(kind==='backbeat'&&(lane==='snare'||lane==='clap'))return lane==='snare'&&i%seg===Math.floor(seg/2)?.85:0;
   return source[i]||0;
  });
 }
 // Step programs belong to their original cells and must move with rotated hits.
 if(next.stepPrograms)for(const lane of Object.keys(next.stepPrograms)){
  const source=next.stepPrograms[lane],programs={};
  for(const [index,program] of Object.entries(source)){
   const target=['left','right'].includes(kind)?(Number(index)+(kind==='right'?1:-1)+steps)%steps:Number(index);
   if((next.laneSteps[lane]?.[target]||0)>0)programs[target]={...program,stepIndex:target};
  }
  next.stepPrograms[lane]=programs;
 }
 next.useCustom=true;return next;
}
/* DRUM-GLOBAL-EQ-ENTRY-01: reveal the already routed __XenEQ drum owner.
 * The same source key, A/B curve editor, pattern store and LoopRec signal chain
 * are used as in the main room. No second global EQ instance is created. */
function __f48DrumGlobalEQ(){
 const [open,setOpen]=P.useState(false),[expanded,setExpanded]=P.useState(true),[geometry,setGeometry]=P.useState(null),ref=P.useRef(null);
 const sourceKey=__XenEQ.keyFor('drum');
 P.useLayoutEffect(()=>{
  if(!open)return;
  const measure=()=>{const r=ref.current?.getBoundingClientRect();if(!r)return;
   const width=Math.min(expanded?720:380,Math.max(250,window.innerWidth-24)),height=Math.min(expanded?700:520,Math.max(180,window.innerHeight-24));
   const left=Math.max(12,Math.min(window.innerWidth-width-12,r.right-width));
   const top=Math.max(12,Math.min(window.innerHeight-height-12,r.top));
   const next={left,top,width,maxHeight:height,zIndex:155,'--xen-eq-canvas-height':Math.max(65,Math.min(210,(height-330)/2))+'px'};
   setGeometry(old=>old&&Object.keys(next).every(key=>old[key]===next[key])?old:next);
  };
  measure();window.addEventListener('resize',measure);window.addEventListener('scroll',measure,true);
  return()=>{window.removeEventListener('resize',measure);window.removeEventListener('scroll',measure,true)};
 },[open,expanded]);
 return u.jsxs(u.Fragment,{children:[
  u.jsx('button',{ref,type:'button',className:'xen-rhythm-control xen-drum-global-eq-trigger',
   /* occupy the real sixth grid cell without increasing either grid-row height */
   style:{height:26,minHeight:0,width:'max-content',maxWidth:'100%',boxSizing:'border-box',padding:'3px 12px',
    display:'inline-flex',flexDirection:'row',alignItems:'center',justifyContent:'center',alignSelf:'start',justifySelf:'center',
    whiteSpace:'nowrap',margin:'0 0 8px',border:'1px solid #655071',borderRadius:4,
    background:'#25192d',color:'#e3d5e9',textAlign:'center',fontSize:11,lineHeight:'16px',cursor:'pointer'},
   'aria-label':'Drum Global EQ','aria-expanded':open,title:'Global drum EQ with A/B morphing',onClick:()=>setOpen(v=>!v),children:'Drum EQ · A/B'}),
  u.jsx(__XenEqFlyout,{open:open&&!!geometry,sourceKey,owner:'Drums',onClose:()=>setOpen(false),expanded,setExpanded,style:geometry,extraProps:{'data-drum-global-eq-flyout':true}})
 ]});
}
function __xenDrumEchoStepper({label,value,min,max,onChange,title}){
 const [draft,setDraft]=P.useState(null),field=P.useRef(null),latest=P.useRef(null);
 const set=n=>{if(Number.isFinite(n))onChange(Math.max(min,Math.min(max,Math.round(n))))};
 const commit=()=>{if(draft!==null){if(draft.trim()!=='')set(Number(draft));setDraft(null)}};
 latest.current={commit,cancel:()=>setDraft(null)};
 // The instrument's keyboard guard stops key events at window level before they reach
 // inputs, so Enter/Escape are read there too, but only while this field has focus.
 P.useEffect(()=>{const onKey=event=>{if(event.target!==field.current)return;
   if(event.key==='Enter'){event.preventDefault();latest.current.commit();field.current.blur()}
   else if(event.key==='Escape'){latest.current.cancel();field.current.blur()}};
  window.addEventListener('keydown',onKey,true);return()=>window.removeEventListener('keydown',onKey,true)},[]);
 return u.jsxs('span',{className:'xen-echo-stepper',title,children:[u.jsx('em',{children:label}),
  u.jsx('button',{type:'button','aria-label':label+' minus',disabled:value<=min,onClick:()=>set(value-1),children:'−'}),
  u.jsx('input',{ref:field,type:'number','aria-label':label,min,max,step:1,value:draft??value,onChange:event=>setDraft(event.target.value),onBlur:commit,
   onKeyDown:event=>{if(event.key==='Enter'){event.preventDefault();commit();event.currentTarget.blur()}else if(event.key==='Escape'){setDraft(null);event.currentTarget.blur()}},onFocus:event=>event.target.select()}),
  u.jsx('button',{type:'button','aria-label':label+' plus',disabled:value>=max,onClick:()=>set(value+1),children:'+'})]});
}
const __xenDrumEchoChips=[
 ['Straight',[[1,32],[1,16],[1,8],[1,4],[1,2]]],
 ['Dotted',[[3,32],[3,16],[3,8],[3,4]]],
 ['Triplet',[[1,24],[1,12],[1,6],[1,3]]],
 ['Quintuplet',[[1,20],[1,10],[1,5],[3,20],[2,5]]],
 ['Septuplet',[[1,28],[1,14],[1,7],[3,14],[2,7]]],
 ['Odd',[[5,16],[7,16],[9,16],[11,16],[5,8],[7,8]]],
 ['Over the bar',[[1,1],[5,4],[3,2],[7,4],[9,8],[11,8]]]
];
const __xenDrumEchoPolyChips=[[1,1],[2,1],[3,2],[4,3],[5,4],[5,3],[6,5],[7,4],[7,5],[7,6],[8,5],[9,8],[11,8],[13,8]];
/* A slider that plays the audio directly while it moves and commits to app state
 * (React tree, session, storage) only when the hand rests or lets go. */
function __xenDrumEchoLiveRange({label,aria,value,min,max,step=.01,patchFor,update}){
 const [local,setLocal]=P.useState(null),timer=P.useRef(null),last=P.useRef(null),live=P.useRef({patchFor,update});
 live.current={patchFor,update};
 const commit=P.useCallback(()=>{clearTimeout(timer.current);timer.current=null;const v=last.current;if(v===null)return;last.current=null;
  const patch=live.current.patchFor(v);__xenDrumEchoReleaseOverlay(Object.keys(patch));live.current.update(patch);setLocal(null)},[]);
 P.useEffect(()=>()=>commit(),[commit]);
 const shown=local??value;
 return u.jsxs('label',{className:'xen-rhythm-control',children:[u.jsx('span',{children:label(shown)}),
  u.jsx('input',{'aria-label':aria,type:'range',min,max,step,value:shown,
   onChange:event=>{const v=Number(event.target.value);setLocal(v);last.current=v;__xenDrumEchoPreview(patchFor(v));clearTimeout(timer.current);timer.current=setTimeout(commit,450)},
   onPointerUp:commit,onKeyUp:commit,onBlur:commit})]});
}
function __xenDrumEchoMarkerStrip({grid,k,onPick}){
 const t=Math.max(1,Math.min(grid.seg,k>grid.seg?k-grid.seg:k));
 return u.jsx('div',{className:'xen-echo-strip',role:'group','aria-label':'Segment boundaries of the active drum beat',children:
  Array.from({length:grid.seg},(_,i)=>{const w=Math.max(.002,grid.cuts[i+1]-grid.cuts[i]),even=Math.abs(grid.cuts[i+1]-(i+1)/grid.seg)<1e-4;
   return u.jsx('button',{type:'button',className:'xen-echo-seg'+(i+1<=t?' is-in':'')+(i+1===t?' is-target':'')+(even?'':' is-shifted'),style:{flexGrow:w*1000},
    title:'Boundary '+(i+1)+' at '+(Math.round(grid.cuts[i+1]*10000)/10000)+' of the bar'+(even?'':' (shifted marker)'),
    'aria-label':'Echo to boundary '+(i+1),onClick:()=>onPick(i+1)},i)})});
}
/* N in M (from DUB02): N even repeats across M beats. A main-room bar has 4 beats,
 * so one repeat lasts M/N beats = M/(4N) bar; it is written into Bar ratio n/d. */
function __xenDrumEchoNinM({onSet}){
 const [n,setN]=P.useState(5),[m,setM]=P.useState(4);
 const g=__xenDrumEchoGcd(m,4*n);
 return u.jsxs('div',{className:'xen-rack-actions xen-echo-ratio',children:[u.jsx('span',{children:'N in M'}),
  u.jsx(__xenDrumEchoStepper,{label:'N',value:n,min:1,max:32,title:'Repeats',onChange:setN}),
  u.jsx('b',{className:'xen-echo-slash',children:'in'}),
  u.jsx(__xenDrumEchoStepper,{label:'M',value:m,min:1,max:32,title:'Beats',onChange:setM}),
  u.jsx('button',{type:'button',title:'Set the echo to '+n+' even repeats across '+m+' beats',onClick:()=>onSet(m/g,4*n/g),children:'Set → '+(m/g)+'/'+(4*n/g)+' bar'}),
  u.jsx('i',{className:'xen-echo-readout',children:n+' repeats across '+m+' beats = '+(Math.round(m/n*1000)/1000)+' beats each'})]});
}
function __xenDrumEchoPanel({params,update}){
 const [,refresh]=P.useReducer(x=>x+1,0),[held,setHeld]=P.useState(null);
 const [open,setOpen]=P.useState(false),[matrixOpen,setMatrixOpen]=P.useState(false);
 const lastSendRef=P.useRef(.38);
 P.useEffect(()=>{__xenDrumEchoWatchGrid();window.addEventListener('xensonar:drum-echo-tempo',refresh);
  const off=typeof __mlSharedDrumMachine!=='undefined'?__mlSharedDrumMachine.subscribeEdits?.(()=>refresh()):null;
  return()=>{window.removeEventListener('xensonar:drum-echo-tempo',refresh);off?.();__xenDrumEchoThrow(null)}},[]);
 const D=__f48RackDefaults,val=key=>params[key]??D[key];
 const sendVal=val('drumEcho'),echoOn=sendVal>.001;
 if(echoOn)lastSendRef.current=sendVal;
 const toggleEcho=()=>{
  if(echoOn)update({drumEcho:0});
  else update({drumEcho:Math.max(.12,Math.min(1,lastSendRef.current||.38))});
 };
 const mode=val('drumEchoMode'),num=val('drumEchoNum'),den=val('drumEchoDen'),polyL=val('drumEchoPolyL'),polyR=val('drumEchoPolyR'),freeMs=val('drumEchoMs'),feel=val('drumEchoFeel');
 const grid=__xenDrumEchoGrid(),marker=Math.max(1,Math.min(grid.seg*2,val('drumEchoMarker')));
 const times=__xenDrumEchoTimes(params),ms=x=>Math.round(x*1000),near=__xenDrumEchoNearest(times.base),nearMarker=__xenDrumEchoNearestMarker(times.base);
 const r4=x=>Math.round(x*10000)/10000,g=__xenDrumEchoGcd(num,den),reduced=g>1?' (= '+num/g+'/'+den/g+')':'';
 const feelMs=ms(times.feel);
 const hold=m=>({onPointerDown:event=>{event.preventDefault();event.currentTarget.setPointerCapture?.(event.pointerId);setHeld(m);__xenDrumEchoThrow(m)},
  onPointerUp:()=>{setHeld(null);__xenDrumEchoThrow(null)},onPointerCancel:()=>{setHeld(null);__xenDrumEchoThrow(null)},
  onKeyDown:event=>{if((event.key===' '||event.key==='Enter')&&!event.repeat){event.preventDefault();setHeld(m);__xenDrumEchoThrow(m)}},
  onKeyUp:event=>{if(event.key===' '||event.key==='Enter'){setHeld(null);__xenDrumEchoThrow(null)}},onBlur:()=>{if(held===m){setHeld(null);__xenDrumEchoThrow(null)}}});
 // Free-mode slider is logarithmic: equal travel = equal time ratio, like a pitch fader.
 const msToPos=x=>Math.round(1000*Math.log(x/10)/Math.log(390)),posToMs=x=>Math.round(10*Math.pow(390,x/1000));
 const base={drumEchoPolyL:1,drumEchoPolyR:1,drumEchoCross:1,drumEchoFeel:0,drumEchoWarp:1};
 const presets=[
  ['Dub 3/16',{...base,drumEcho:.38,drumEchoMode:0,drumEchoNum:3,drumEchoDen:16,drumEchoFeedback:.55,drumEchoTone:.38,drumEchoSpread:.7}],
  ['Laid-back 3/16',{...base,drumEcho:.38,drumEchoMode:0,drumEchoNum:3,drumEchoDen:16,drumEchoFeel:.4,drumEchoFeedback:.58,drumEchoTone:.32,drumEchoSpread:.75}],
  ['Slap 1/16',{...base,drumEcho:.28,drumEchoMode:0,drumEchoNum:1,drumEchoDen:16,drumEchoFeel:-.3,drumEchoFeedback:.18,drumEchoTone:.6,drumEchoSpread:.2}],
  ['Tape 1/4',{...base,drumEcho:.32,drumEchoMode:0,drumEchoNum:1,drumEchoDen:4,drumEchoFeedback:.62,drumEchoTone:.28,drumEchoSpread:.5}],
  ['Marker 3',{...base,drumEcho:.34,drumEchoMode:2,drumEchoMarker:3,drumEchoFeedback:.5,drumEchoTone:.4,drumEchoSpread:.7}],
  ['Quint 5:4',{...base,drumEcho:.3,drumEchoMode:0,drumEchoNum:1,drumEchoDen:10,drumEchoPolyL:5,drumEchoPolyR:4,drumEchoCross:.35,drumEchoFeedback:.5,drumEchoTone:.45,drumEchoSpread:.85}],
  ['Septole 7:6',{...base,drumEcho:.26,drumEchoMode:0,drumEchoNum:2,drumEchoDen:7,drumEchoPolyL:7,drumEchoPolyR:6,drumEchoCross:.2,drumEchoFeedback:.58,drumEchoTone:.3,drumEchoSpread:.9}],
  ['Fifth 3:2',{...base,drumEcho:.3,drumEchoMode:0,drumEchoNum:3,drumEchoDen:16,drumEchoPolyL:3,drumEchoPolyR:2,drumEchoCross:0,drumEchoFeedback:.5,drumEchoTone:.42,drumEchoSpread:1}],
  ['Free 333 ms',{...base,drumEcho:.3,drumEchoMode:1,drumEchoMs:333,drumEchoFeedback:.5,drumEchoTone:.4,drumEchoSpread:.7}]
 ];
 /* DRUM-ECHO-LANES-01: which drums feed the echo */
 const laneMask=(val('drumEchoLanes')??__xenDrumEchoLaneAll)&__xenDrumEchoLaneAll;
 const laneNames=typeof __f52DrumLaneNames!=='undefined'?__f52DrumLaneNames:{};
 const laneLabel=l=>laneNames[l]||l;
 const picked=__xenDrumEchoLaneOrder.filter(l=>laneMask&__xenDrumEchoLaneBit(l));
 const laneSummary=picked.length?(picked.length<=3?picked.map(laneLabel).join(', '):picked.length+' drums'):'no drum';
 const toggleLane=l=>update({drumEchoLanes:laneMask^__xenDrumEchoLaneBit(l)});
 const laneBox=l=>u.jsxs('label',{className:'xen-echo-lane'+(laneMask&__xenDrumEchoLaneBit(l)?' is-on':''),'data-drum-echo-lane':l,title:'Send '+laneLabel(l)+' into the echo',children:[
  u.jsx('input',{type:'checkbox',checked:!!(laneMask&__xenDrumEchoLaneBit(l)),onChange:()=>toggleLane(l)}),u.jsx('span',{children:laneLabel(l)})]},l);
 const section=(title,hint)=>u.jsxs('div',{className:'xen-echo-section-title',children:[u.jsx('b',{children:title}),hint?u.jsx('i',{children:hint}):null]});
 const shortSummary=mode===1?`${ms(times.base)} ms`:mode===2?`M${marker}/${grid.seg} · ${ms(times.left)} ms`:`${num}/${den} · ${ms(times.left)} ms`;
 return u.jsxs('div',{className:'xen-drum-echo'+(echoOn?' is-on':''),'data-drum-echo-panel':true,'data-echo-on':echoOn?'true':'false','aria-label':'Dub Echo',children:[
  u.jsxs('div',{className:'xen-drum-echo-head',children:[
   u.jsxs('button',{type:'button','data-drum-echo-toggle':true,'aria-pressed':echoOn,
    className:'xen-echo-power'+(echoOn?' is-on':''),
    title:echoOn?'Switch Dub Echo off (remembers current Send level)':'Switch Dub Echo on',
    onClick:toggleEcho,children:[
     u.jsx('span',{className:'xen-echo-led','aria-hidden':'true'}),
     u.jsx('strong',{children:'Dub Echo'}),
     u.jsx('em',{children:echoOn?'ON':'OFF'})
   ]}),
   u.jsxs('span',{className:'xen-echo-summary',children:[
    shortSummary,
    polyL!==polyR?` · L:R ${polyL}:${polyR}`:'',
    echoOn?` · Send ${Math.round(sendVal*100)}%`:'',
    laneMask!==__xenDrumEchoLaneAll?` · ${laneSummary}`:''
   ]}),
   u.jsxs('div',{className:'xen-echo-head-actions',children:[
    u.jsx('button',{type:'button',className:'xen-drum-echo-hold'+(held==='throw'?' is-active':''),title:'Hold: throw the beat fully into the echo (works even when OFF)',...hold('throw'),children:'Throw'}),
    u.jsx('button',{type:'button',className:'xen-drum-echo-hold'+(held==='spin'?' is-active':''),title:'Hold: raise feedback, the echo circles and darkens',...hold('spin'),children:'Spin'}),
    u.jsx('button',{type:'button','data-drum-echo-collapse':true,'aria-expanded':open,
     className:'xen-echo-collapse-btn'+(open?' is-open':''),
     title:open?'Collapse Dub Echo controls':'Expand Dub Echo controls',
     onClick:()=>setOpen(v=>!v),children:open?'▾ Less':'▸ More'})
   ]})
  ]}),
  open?u.jsxs('div',{className:'xen-drum-echo-body','data-drum-echo-body':true,children:[
   section('Which drums','ticked drums feed the echo; all ticked = the whole drum bus'),
   u.jsxs('div',{className:'xen-echo-lanes','data-drum-echo-lanes':true,children:[
    ...__xenDrumEchoLaneOrder.slice(0,6).map(laneBox),
    u.jsx('button',{type:'button',className:'xen-echo-lane-all',disabled:laneMask===__xenDrumEchoLaneAll,onClick:()=>update({drumEchoLanes:__xenDrumEchoLaneAll}),children:'All'}),
    u.jsx('button',{type:'button',className:'xen-echo-lane-all',disabled:laneMask===0,onClick:()=>update({drumEchoLanes:0}),children:'None'})]}),
   u.jsxs('div',{className:'xen-echo-lanes is-samples',children:[u.jsx('span',{className:'xen-echo-lanes-label',children:'Samples'}),...__xenDrumEchoLaneOrder.slice(6).map(laneBox)]}),
   section('Scenes'),
   u.jsxs('div',{className:'xen-rack-actions xen-echo-scenes',children:[u.jsx('span',{children:'Echo scenes'}),
    ...presets.map(([label,patch])=>u.jsx('button',{type:'button',onClick:()=>update(patch),children:label},label))]}),
   section('Send & sound'),
   u.jsx('div',{className:'xen-drum-rack-controls',children:[['Echo Send','drumEcho',0,1],['Feedback','drumEchoFeedback',0,.92],['Tone (dark→bright)','drumEchoTone',0,1],['Width','drumEchoSpread',0,1],['Cross-Feed','drumEchoCross',0,1]].map(([label,key,min,max])=>u.jsx(__xenDrumEchoLiveRange,{aria:label,label:v=>label+' '+Number(v).toFixed(2),value:val(key),min,max,update,patchFor:v=>({[key]:v})},key))}),
   section('Time','bar ratio, beat marker or free milliseconds'),
   u.jsxs('div',{className:'xen-rack-actions',role:'radiogroup','aria-label':'Echo clock',children:[u.jsx('span',{children:'Clock'}),
    ...[[0,'Bar ratio n/d','Echo time as a fraction of the bar, the fixed time unit of the main room'],[2,'Beat marker','Echo time snaps to a segment boundary of the active beat and follows its shifted markers'],[1,'Free ms','Echo time in milliseconds, off the grid']].map(([id,label,title])=>
     u.jsx('button',{type:'button',role:'radio','aria-checked':mode===id,className:mode===id?'is-active':'',title,
      onClick:()=>update(id===1?{drumEchoMode:1,drumEchoMs:ms(times.left)}:id===2&&mode!==2?{drumEchoMode:2,drumEchoMarker:nearMarker.k}:{drumEchoMode:id}),children:label},id)),
    u.jsx('i',{className:'xen-echo-readout',children:`@ ${__xenDrumEchoBpm()} BPM${Math.abs(feelMs)>=1?' · '+(feelMs>0?'+':'')+feelMs+' ms':''}`})]}),
   mode===0?u.jsxs('div',{className:'xen-rack-actions xen-echo-ratio',children:[u.jsx('span',{children:'Time'}),
     u.jsx(__xenDrumEchoStepper,{label:'n',value:num,min:1,max:64,title:'Numerator: how many parts of the bar',onChange:value=>update({drumEchoNum:value})}),
     u.jsx('b',{className:'xen-echo-slash',children:'/'}),
     u.jsx(__xenDrumEchoStepper,{label:'d',value:den,min:1,max:128,title:'Denominator: parts per bar (12 = triplet 8ths, 20 = quintuplet 16ths, 28 = septuplet 16ths)',onChange:value=>update({drumEchoDen:value})}),
     u.jsx('i',{className:'xen-echo-readout',children:'of a bar'+reduced+' · '+__xenDrumEchoTupletName(num,den)+' · '+(Math.round(times.beats*1000)/1000)+' beats'+(times.clamped?' · capped at 3.9 s':'')})]})
   :mode===2?u.jsxs(u.Fragment,{children:[
    u.jsxs('div',{className:'xen-rack-actions xen-echo-ratio',children:[u.jsx('span',{children:'Marker'}),
     u.jsx(__xenDrumEchoStepper,{label:'k',value:marker,min:1,max:grid.seg*2,title:'Segment boundary of the active beat; above '+grid.seg+' reaches into the next bar',onChange:value=>update({drumEchoMarker:value})}),
     u.jsx('i',{className:'xen-echo-readout',children:'of '+grid.seg+' segments'+(marker>grid.seg?' · next bar':'')+' · '+r4(times.ratioOfBar)+' bar'+(grid.shifted?' · follows shifted markers':'')+(times.clamped?' · capped at 3.9 s':'')})]}),
    u.jsxs('div',{className:'xen-rack-actions xen-echo-strip-row',children:[u.jsx('span',{children:'Active beat'}),u.jsx(__xenDrumEchoMarkerStrip,{grid,k:marker,onPick:value=>update({drumEchoMarker:marker>grid.seg?value+grid.seg:value})}),
     u.jsx('button',{type:'button',className:marker>grid.seg?'is-active':'',title:'Reach the same boundary in the next bar',onClick:()=>update({drumEchoMarker:marker>grid.seg?marker-grid.seg:Math.min(grid.seg*2,marker+grid.seg)}),children:'+1 bar'})]})]})
   :u.jsxs('div',{className:'xen-rack-actions xen-echo-free',children:[u.jsx('span',{children:'Time'}),
     u.jsx(__xenDrumEchoLiveRange,{aria:'Free echo time',min:0,max:1000,step:1,value:msToPos(freeMs),update,patchFor:v=>({drumEchoMs:posToMs(v)}),
      label:v=>{const m=posToMs(v),bar=__xenDrumEchoStep()*16;return m+' ms · '+r4(m/1000/bar)+' bar · '+Math.round(m/1000/(bar/4)*1000)/1000+' beats'}}),
     u.jsx('button',{type:'button',title:'Snap to the nearest bar ratio (denominator up to 32) and follow the tempo again',onClick:()=>update({drumEchoMode:0,drumEchoNum:near.num,drumEchoDen:near.den}),children:'Snap → '+near.num+'/'+near.den+' bar'}),
     u.jsx('button',{type:'button',title:'Snap to the nearest boundary of the active beat',onClick:()=>update({drumEchoMode:2,drumEchoMarker:nearMarker.k}),children:'Snap → marker '+nearMarker.k})]}),
   u.jsxs('div',{className:'xen-echo-matrix-wrap',children:[
    u.jsx('button',{type:'button','data-drum-echo-matrix-toggle':true,'aria-expanded':matrixOpen,
     className:'xen-echo-subtoggle'+(matrixOpen?' is-open':''),
     onClick:()=>setMatrixOpen(v=>!v),
     children:(matrixOpen?'▾ ':'▸ ')+'Rhythm Matrix, Warp, Feel & L:R Polyrhythm'+(polyL!==polyR?` (${polyL}:${polyR})`:'')}),
    matrixOpen?u.jsxs('div',{className:'xen-echo-matrix-body','data-drum-echo-matrix':true,children:[
     mode===0?u.jsxs(u.Fragment,{children:[
      ...__xenDrumEchoChips.map(([group,list])=>u.jsxs('div',{className:'xen-rack-actions xen-echo-chips',children:[u.jsx('span',{children:group}),
       ...list.map(([n,d])=>u.jsx('button',{type:'button',className:n*den===d*num?'is-active':'',title:__xenDrumEchoTupletName(n,d),onClick:()=>update({drumEchoMode:0,drumEchoNum:n,drumEchoDen:d}),children:n+'/'+d},n+'/'+d))]},group)),
      u.jsx(__xenDrumEchoNinM,{onSet:(n,d)=>update({drumEchoMode:0,drumEchoNum:n,drumEchoDen:d})})
     ]}):null,
     mode!==1?u.jsxs('div',{className:'xen-rack-actions xen-echo-feel',children:[u.jsx('span',{children:'Warp'}),
      u.jsx(__xenDrumEchoLiveRange,{aria:'Time warp, tempo-synced factor',min:-1,max:1,step:.001,value:Math.log(val('drumEchoWarp'))/Math.log(4),update,
       patchFor:v=>({drumEchoWarp:Math.abs(v)<.015?1:Math.round(Math.pow(4,v)*1000)/1000}),
       label:v=>{const w=Math.abs(v)<.015?1:Math.pow(4,v);return '× '+(Math.round(w*1000)/1000)+(w===1?' (on the ratio)':' · stays in tempo')}}),
      ...[[.5,'½'],[2/3,'⅔'],[.75,'¾'],[1,'×1'],[4/3,'4/3'],[1.5,'3/2'],[2,'2']].map(([w,label])=>u.jsx('button',{type:'button',className:Math.abs(val('drumEchoWarp')-w)<.002?'is-active':'',onClick:()=>update({drumEchoWarp:Math.round(w*1000)/1000}),children:label},label))]}):null,
     u.jsxs('div',{className:'xen-rack-actions xen-echo-feel',children:[u.jsx('span',{children:'Feel'}),
      u.jsx(__xenDrumEchoLiveRange,{aria:'Echo feel, ahead or behind the grid',min:-1,max:1,step:.01,value:feel,update,patchFor:v=>({drumEchoFeel:Math.abs(v)<.03?0:v}),
       label:v=>{const f=Math.abs(v)<.03?0:Math.round(v*__xenDrumEchoStep()*16/32*1000);return f===0?'on the grid':f>0?'+'+f+' ms drag':f+' ms push'}}),
      u.jsx('button',{type:'button',disabled:feel===0,title:'Put the repeats back on the grid',onClick:()=>update({drumEchoFeel:0}),children:'On grid'})]}),
     u.jsxs('div',{className:'xen-rack-actions xen-echo-ratio',children:[u.jsx('span',{children:'Rate L:R'}),
      u.jsx(__xenDrumEchoStepper,{label:'L',value:polyL,min:1,max:16,title:'Left repeat rate',onChange:value=>update({drumEchoPolyL:value})}),
      u.jsx('b',{className:'xen-echo-slash',children:':'}),
      u.jsx(__xenDrumEchoStepper,{label:'R',value:polyR,min:1,max:16,title:'Right repeat rate',onChange:value=>update({drumEchoPolyR:value})}),
      u.jsx('i',{className:'xen-echo-readout',children:polyL===polyR?'both sides in step':'left repeats '+polyL+'× while right repeats '+polyR+'×'})]}),
     u.jsxs('div',{className:'xen-rack-actions xen-echo-chips',children:[u.jsx('span',{children:'Ratios'}),
      ...__xenDrumEchoPolyChips.map(([l,r])=>u.jsx('button',{type:'button',className:l*polyR===r*polyL?'is-active':'',onClick:()=>update({drumEchoPolyL:l,drumEchoPolyR:r}),children:l+':'+r},l+':'+r))]}),
     u.jsx('div',{className:'xen-rhythm-note',children:'n/d = bar fraction · Beat marker tracks shifted shuffle markers · Feel shifts only the first tap · Cross-Feed 0 = dual independent, 1 = ping-pong.'})
    ]}):null
   ]})
  ]}):null
 ]});
}
function __f48DrumRack({params,update}){
 const [,refresh]=P.useReducer(x=>x+1,0);
 const [phaserOpen,setPhaserOpen]=P.useState(false);
 const lastPhaserRef=P.useRef(.35);
 P.useEffect(()=>__mlSharedDrumMachine.subscribe(()=>refresh()),[]);
 const phaserVal=params.drumPhaser??__f48RackDefaults.drumPhaser,phaserOn=phaserVal>.001;
 if(phaserOn)lastPhaserRef.current=phaserVal;
 const transform=kind=>{
  const bridge=__mlSharedDrumMachine,snapshot=bridge.snapshot,current=bridge.liveEdit;
  const grid=__f52EnsureDrumGrid(current?.grid||__mlGridFromSelection(snapshot));
  bridge.setLiveEdit({...current,grid:__f48TransformBeat(grid,kind),kit:current?.kit||snapshot?.kit,
   laneKitOverrides:current?.laneKitOverrides||snapshot?.laneKitOverrides||{},
   laneSettings:current?.laneSettings||snapshot?.laneSettings||{}});
 };
 return u.jsxs('section',{className:'xen-drum-rack','aria-label':'Drum Rack',children:[
  u.jsxs('div',{className:'xen-drum-rack-head',children:[
   u.jsx('div',{className:'xen-rhythm-title',style:{marginBottom:0},children:'Drum Rack · Bus Punch & Space'}),
   u.jsxs('div',{className:'xen-drum-rack-head-actions',children:[
    u.jsx(__f48DrumGlobalEQ,{}),
    u.jsx('button',{type:'button',className:'xen-rack-reset-btn',onClick:()=>update({drumPhaser:0,drumDistance:0,drumPan:0,drumDecay:1,drumGlue:0,drumDrive:0,drumBoom:0,drumVolume:__XenDrumMixReference,drumEcho:0,drumEchoLanes:4095,drumEchoMode:0,drumEchoNum:3,drumEchoDen:16,drumEchoMarker:3,drumEchoFeel:0,drumEchoWarp:1,drumEchoMs:375,drumEchoPolyL:1,drumEchoPolyR:1,drumEchoCross:1,drumEchoFeedback:.45,drumEchoTone:.45,drumEchoSpread:.6}),children:'Reset Rack'})
   ]})
  ]}),
  u.jsxs('div',{className:'xen-drum-rack-controls',children:[
   ...[['Bus Glue','drumGlue',0,1],['Tape Drive','drumDrive',0,1],['Sub Boom','drumBoom',0,1],['Drum Decay','drumDecay',.25,2],['Distance · Room','drumDistance',0,1]].map(([label,key,min,max,suffix])=>u.jsx(__xenDrumEchoLiveRange,{aria:label,label:v=>label+' '+Number(v).toFixed(2)+(suffix||''),value:params[key]??__f48RackDefaults[key],min,max,update,patchFor:v=>({[key]:v})},key)),
   u.jsxs('div',{className:'xen-phaser-cell',children:[
    u.jsxs('button',{type:'button','data-drum-phaser-toggle':true,'aria-pressed':phaserOn,
     className:'xen-echo-power'+(phaserOn?' is-on':''),
     onClick:()=>update({drumPhaser:phaserOn?0:Math.max(.15,lastPhaserRef.current||.35)}),
     children:[u.jsx('span',{className:'xen-echo-led','aria-hidden':'true'}),u.jsx('strong',{children:'Phaser'}),u.jsx('em',{children:phaserOn?`${Math.round(phaserVal*100)}%`:'OFF'})]}),
    u.jsx('button',{type:'button','data-drum-phaser-collapse':true,'aria-expanded':phaserOpen,
     className:'xen-echo-collapse-btn'+(phaserOpen?' is-open':''),
     onClick:()=>setPhaserOpen(v=>!v),children:phaserOpen?'▾':'▸'})
   ]})
  ]}),
  phaserOpen?u.jsx('div',{className:'xen-drum-rack-controls xen-phaser-drawer','data-drum-phaser-body':true,children:
   [['Phaser Mix','drumPhaser',0,1],['Phaser Rate','drumPhaserRate',.05,2,' Hz'],['Phaser Depth','drumPhaserDepth',0,1]].map(([label,key,min,max,suffix])=>u.jsx(__xenDrumEchoLiveRange,{aria:label,label:v=>label+' '+Number(v).toFixed(2)+(suffix||''),value:params[key]??__f48RackDefaults[key],min,max,update,patchFor:v=>({[key]:v})},key))
  }):null,
  u.jsx(__xenDrumEchoPanel,{params,update}),
  u.jsxs('div',{className:'xen-rack-actions',children:[u.jsx('span',{children:'Sound scenes'}),...[
   ['Club Glue','909_reactor',.58,.32,.56,.78,0,.08,.55,.28,.42],
   ['Dry Punch','asphalt_punch',.65,.3,.5,.8,0,0,.38,.22,.2],
   ['Dub Pressure','808_sub_chamber',.42,.58,.4,.52,0,.32,.48,.35,.65],
   ['Velvet Room','velvet_breaks',.3,.8,.35,.4,0,.65,.25,.15,.15],
   ['Metal Sweep','glass_metal',.65,.3,.8,.55,.5,.2,.3,.18,0],
   ['Tape Drift','dusty_tape',.4,.7,.4,.35,.32,.35,.32,.42,.25]
  ].map(([label,kit,edge,softness,air,snap,phaser,distance,glue,drive,boom])=>u.jsx('button',{type:'button',onClick:()=>update({drumKit:kit,drumLaneKits:{},drumEdge:edge,drumSoftness:softness,drumAir:air,drumSnap:snap,drumPhaser:phaser,drumDistance:distance,drumGlue:glue,drumDrive:drive,drumBoom:boom}),children:label},label))]}),
  u.jsxs('div',{className:'xen-rack-actions',children:[u.jsx('span',{children:'Beat moves'}),...[['Rotate ←','left'],['Rotate →','right'],['Humanize','humanize'],['Ghost Snares','ghost'],['×2 Bars','double'],['Thin Beat','sparse'],['Hat Pulse','pulse'],['Half-time Snare','backbeat']].map(([label,kind])=>u.jsx('button',{type:'button',onClick:()=>transform(kind),children:label},kind)),u.jsx('button',{type:'button',disabled:!__mlSharedDrumMachine.canUndo(),onClick:()=>__mlSharedDrumMachine.undo(),children:'Undo'}),u.jsx('button',{type:'button',disabled:!__mlSharedDrumMachine.canRedo(),onClick:()=>__mlSharedDrumMachine.redo(),children:'Redo'})]})]});
}

function sc(){__f48BassStorageListener();if(__f48BassLibrary.state)return __f48BassLibrary.state;if(typeof window==='undefined')return __f48IndexBass(I2());try{const raw=window.localStorage.getItem(MT);return __f48IndexBass(raw?AI(JSON.parse(raw)):I2())}catch{return __f48IndexBass(I2())}}function gg(value){const state=AI(value);if(typeof window!=='undefined')window.localStorage.setItem(MT,JSON.stringify(state));__f48IndexBass(state);if(typeof window!=='undefined')kce();return state}function ZG(e=sc()){const t=new Map(e.clips.map(n=>[n.id,n]));return e.order.map(n=>t.get(n)).filter(n=>!!n)}function eH(id){if(!id)return null;if(__xenSessionBassClip?.id===id)return __xenSessionBassClip;
 if(id===__f351BassScratchId)return __f351BassDraft?.clip||null;
 sc();return __f48BassLibrary.byId.get(id)||null}function Pce(e,t){const n=sc(),r=Kle({...e,timbre:__xenBassTimbreCapture(t?.params??{}),...(typeof __XenBassGrid!=='undefined'&&__XenBassGrid.captureTuning?{tuning:__XenBassGrid.captureTuning()}: {})});if(t?.name?.trim())r.name=t.name.trim();return gg({clips:[...n.clips,r],order:[...n.order.filter(a=>a!==r.id),r.id]}).clips.find(a=>a.id===r.id)??r}function Ice(e,params){const t=sc(),n=Pr({...e,timbre:params?__xenBassTimbreCapture(params):e.timbre,...(typeof __XenBassGrid!=='undefined'&&__XenBassGrid.captureTuning?{tuning:__XenBassGrid.captureTuning()}: {})}),r=t.clips.some(a=>a.id===n.id);return gg({clips:r?t.clips.map(a=>a.id===n.id?n:a):[...t.clips,n],order:t.order.includes(n.id)?t.order:[...t.order,n.id]})}function Ece(e,t){const n=sc(),r=t.trim();return!e||!r?n:gg({...n,clips:n.clips.map(a=>a.id===e?{...a,name:r}:a)})}async function Fce(e,ask){const entry=eH(e);if(!entry)return false;const deleted=await __xenDeleteLibraryEntry({kind:'bass',id:'clip:'+e,name:entry.name},()=>{const t=sc();gg({clips:t.clips.filter(n=>n.id!==e),order:t.order.filter(n=>n!==e)});return true},ask);if(deleted&&__XenMainRoomSessionBridge.activeBassClipId?.()===e){try{__XenMainRoomSessionBridge.patch({bassPatternMode:'preset',bassClipId:'',bassActive:false});__xenBassSessionClipInstall(null,null)}catch(error){console.warn('[xensonar][bass-delete] Live Bass role could not be stopped:',error)}}return deleted}function Tce(e){const t=sc(),n=t.order.filter(i=>t.clips.some(s=>s.id===i)),r=n.indexOf(e.draggedId),a=n.indexOf(e.targetId);if(r<0||a<0||e.draggedId===e.targetId)return t;const o=[...n];if(e.operation==="swap")[o[r],o[a]]=[o[a],o[r]];else{const[i]=o.splice(r,1),s=o.indexOf(e.targetId),l=s<0?o.length:e.operation==="insert-after"?s+1:s;o.splice(l,0,i)}return gg({...t,order:o})}function Lce(e){const{nParamsUI:t,updateNParams:n,exportedDrumConfigs:r,drumPatterns:a,bassPatterns:o}=e,[i,s]=P.useState(()=>Yl()),[l,c]=P.useState(!1),[d,p]=P.useState(!1),[f,b]=P.useState(()=>sc()),[g,y]=P.useState(""),[x,A]=P.useState(""),[M,v]=P.useState(null),[w,R]=P.useState(""),[k,I]=P.useState("");
/* M2a: focus is an ephemeral entry intent, not persisted session state. */
const [__metaDrumFocus,__setMetaDrumFocus]=P.useState(null),__metaDrumCounter=P.useRef(0),__metaDrumContext=P.useRef(null);
__metaDrumContext.current={drumPatterns:a,exportedDrumConfigs:r,update:n};
P.useEffect(()=>{if(typeof window>"u")return;
 const __openFocused=event=>{
  const requested=event?.detail?.entryId;
  if(typeof requested!=='string'||!requested)return;
  const ctx=__metaDrumContext.current;
  const entries=nM({drumPatterns:ctx.drumPatterns,exportedDrumConfigs:ctx.exportedDrumConfigs,state:Yl()});
  const entry=entries.find(row=>row.id===requested);
  if(!entry){window.dispatchEvent(new CustomEvent('xensonar:meta-drum-edit-unavailable',{detail:{entryId:requested}}));return;}
  /* The native grid works on the selected LIVE pattern. This change is an
     explicit Edit action, never a mutation of the Meta draft or source library. */
  ctx.update(YG(entry));s(Yl());__setMetaDrumFocus({id:entry.id,nonce:++__metaDrumCounter.current});c(true);
 };
 window.addEventListener('xensonar:meta-drum-edit-focus',__openFocused);
 return()=>window.removeEventListener('xensonar:meta-drum-edit-focus',__openFocused);
},[]);
P.useEffect(()=>{if(typeof window>"u")return;const ee=()=>s(Yl()),ie=()=>{ee();__setMetaDrumFocus(null);c(!0)},de=()=>p(!0),oe=QG(ee);return window.addEventListener(lI,ie),window.addEventListener(cI,de),window.addEventListener("storage",ee),()=>{oe(),window.removeEventListener(lI,ie),window.removeEventListener(cI,de),window.removeEventListener("storage",ee)}},[]);const E=P.useMemo(()=>nM({drumPatterns:a,exportedDrumConfigs:r,state:i}),[a,r,i]),F=P.useMemo(()=>JG({entries:E,drumConfigMode:t.drumConfigMode,drumPattern:t.drumPattern,drumConfigId:t.drumConfigId}),[E,t.drumConfigMode,t.drumPattern,t.drumConfigId]),L=o.find(ee=>ee.value===t.bassPattern)??null,B=P.useMemo(()=>ZG(f),[f]),O=ee=>{ee&&n(YG(ee))},T=()=>s(Yl()),_=(ee,ie)=>{xce(ee,ie),T()},G=async ee=>{try{if(!await __xenDeleteLibraryEntry({kind:'drum',id:ee,name:E.find(x=>x.id===ee)?.name},()=>Mce(ee)))return;}catch(error){window.alert(error.message);return}const ie=Yl();s(ie);const oe=nM({drumPatterns:a,exportedDrumConfigs:r,state:ie})[0]??null;oe&&F?.id===ee&&O(oe)},j=(ee,ie)=>{ee.dataTransfer.effectAllowed="move",ee.dataTransfer.setData("text/plain",ie),Q0(ee.dataTransfer),R(ie),I("")},N=(ee,ie,de)=>{ee.preventDefault(),ee.dataTransfer.dropEffect="move",I(Hy(de,ie))},W=(ee,ie,de,oe,ue)=>{ee.preventDefault();const fe=ue||w||ee.dataTransfer.getData("text/plain");R(""),I(""),!(!fe||fe===ie||!oe?.length)&&(Rce({draggedId:fe,targetId:ie,operation:de,currentIds:oe}),T())},V=()=>{R(""),I("")},U=()=>b(sc());return{drumManagerOpen:l,setDrumManagerOpen:c,metaDrumFocus:__metaDrumFocus,bassManagerOpen:d,setBassManagerOpen:p,drumPlaylistEntries:E,activeDrumEntry:F,activeBassEntry:L,bassClipEntries:B,drumDragId:w,drumDropId:k,bassDragId:g,bassDropId:x,bassDragHud:M,setBassDragHud:v,selectDrumEntry:O,handleRenameDrumEntry:_,handleDeleteDrumEntry:G,handleDrumDragStart:j,handleDrumDragOver:N,handleDrumDrop:W,handleDrumDragEnd:V,handleSaveBassClip:(ee,ne)=>{const sound=__XenMainRoomSessionBridge.available()?__XenMainRoomSessionBridge.readBassTimbre():t;const ie=Pce(ee,{name:ne,params:sound});return U(),ie},handleUpdateBassClip:ee=>{Ice(ee,__XenMainRoomSessionBridge.available()?__XenMainRoomSessionBridge.readBassTimbre():t),U()},handleRenameBassClip:(ee,ie)=>{Ece(ee,ie),U()},handleRemoveBassClip:async ee=>{try{if(!await Fce(ee))return;U();t.bassClipId===ee&&n({bassPatternMode:"preset",bassClipId:""})}catch(error){window.alert(error.message)}},handleSelectBassPreset:ee=>{__xenBassSessionClipInstall(null);__f351ClearBassDraft();n({bassPatternMode:"preset",bassClipId:"",bassPattern:ee})},handleSelectBassClip:ee=>{__xenBassSessionClipInstall(null);__f351ClearBassDraft();const currentClip=eH(ee.id)??ee;
 if(currentClip.tuning&&typeof __XenBassGrid!=='undefined')__XenBassGrid.applyTuning(currentClip.tuning,t);
 n({bassPatternMode:"clip",bassClipId:currentClip.id,...(
  __XenMetaSessions.bassTimbreForTile('clip:'+currentClip.id)??
  __xenBassTimbreCapture(currentClip.timbre))})},handleBassClipDragStart:(ee,ie)=>{ee.dataTransfer.effectAllowed="move",ee.dataTransfer.setData("text/plain",ie),Q0(ee.dataTransfer),y(ie),A("")},handleBassClipDragOver:(ee,ie,de)=>{!g||g===ie||(ee.preventDefault(),ee.dataTransfer.dropEffect="move",A(Hy(de,ie)))},handleBassClipDrop:(ee,ie,de)=>{ee.preventDefault();const oe=g||ee.dataTransfer.getData("text/plain");y(""),A(""),!(!oe||oe===ie)&&(Tce({draggedId:oe,targetId:ie,operation:de}),U())},handleBassClipDragEnd:()=>{y(""),A("")}}}function Bce({nParamsUI:e,updateNParams:t,onOpenTempWorkspace:n,exportedDrumConfigs:r,drumPatterns:a,drumKits:o,bassPatterns:__bassPatterns,bassPreviewContext:s,materialLoopPanelProps:l}){
 const [,__setBassPresetOrderRevision]=P.useState(0);
 P.useEffect(()=>{const onOrder=()=>__setBassPresetOrderRevision(n=>n+1);window.addEventListener('xensonar:bass-preset-order-changed',onOrder);return()=>window.removeEventListener('xensonar:bass-preset-order-changed',onOrder)},[]);
 const i=__xenBassPresetCanonicalOrder(__bassPatterns);
 const c=Lce({nParamsUI:e,updateNParams:t,exportedDrumConfigs:r,drumPatterns:a,bassPatterns:i});__useSessionRhythmAuditions({params:e,drumEntries:c.drumPlaylistEntries,exportedDrums:r,bassPatterns:i,bassContext:s,bassClips:c.bassClipEntries});
/* M2b: Meta Edit selects a VERIFIED source, never the nearest surviving preset.
   This opens the existing LIVE Bass editor; no Meta draft/library writer is called. */
const [__bassFocus,__setBassFocus]=P.useState(null),__bassFocusNonce=P.useRef(0),__bassFocusContext=P.useRef(null);
__bassFocusContext.current={patterns:i,clips:c.bassClipEntries,selectPreset:c.handleSelectBassPreset,selectClip:c.handleSelectBassClip,open:c.setBassManagerOpen};
P.useEffect(()=>{if(typeof window>"u")return;
 const focused=event=>{const id=event?.detail?.entryId;if(typeof id!=="string"||!id)return;
  const ctx=__bassFocusContext.current; if(!ctx)return;
  if(id.startsWith("preset:")){const preset=ctx.patterns.find(p=>"preset:"+p.value===id);
   if(!preset){window.dispatchEvent(new CustomEvent("xensonar:meta-bass-edit-unavailable",{detail:{entryId:id}}));return;}
   ctx.selectPreset(preset.value);
  }else if(id.startsWith("clip:")){const clip=ctx.clips.find(p=>"clip:"+p.id===id);
   if(!clip){window.dispatchEvent(new CustomEvent("xensonar:meta-bass-edit-unavailable",{detail:{entryId:id}}));return;}
   ctx.selectClip(clip);
  }else{window.dispatchEvent(new CustomEvent("xensonar:meta-bass-edit-unavailable",{detail:{entryId:id}}));return;}
  __setBassFocus({id,nonce:++__bassFocusNonce.current});ctx.open(true);
 };
 const normal=()=>__setBassFocus(null);
 window.addEventListener("xensonar:meta-bass-edit-focus",focused);window.addEventListener(cI,normal);
 return()=>{window.removeEventListener("xensonar:meta-bass-edit-focus",focused);window.removeEventListener(cI,normal)};
},[]);
__useQuickAdapter('drum',c.drumPlaylistEntries.map(x=>({id:x.id,name:x.name,bars:__xenTimedBarsFromRecord(x)})),c.activeDrumEntry?.id,id=>c.selectDrumEntry(c.drumPlaylistEntries.find(x=>x.id===id)));__useQuickAdapter('bass',[...i.map(x=>({id:'preset:'+x.value,name:x.label,bars:__xenTimedBarsFromRecord(x)})),...c.bassClipEntries.map(x=>({id:'clip:'+x.id,name:x.name,bars:__xenTimedBarsFromRecord(x)}))],e.bassPatternMode==='clip'?'clip:'+e.bassClipId:'preset:'+e.bassPattern,id=>{if(id.startsWith('preset:'))c.handleSelectBassPreset(id.slice(7));else{const x=c.bassClipEntries.find(x=>x.id===id.slice(5));if(x)c.handleSelectBassClip(x)}});const d=e.drumLaneKits??{},p=u.jsx(mce,{nParamsUI:e,updateNParams:t,drumKits:o,drumLaneKitOverrides:d});return u.jsxs(u.Fragment,{children:[u.jsx(gle,{...l}),c.drumManagerOpen?u.jsx(pce,{focusFromMeta:!!c.metaDrumFocus,entries:c.drumPlaylistEntries,activeEntry:c.activeDrumEntry,dragId:c.drumDragId,dropId:c.drumDropId,headerControl:u.jsx(__PanVolume,{kind:"drum",label:"Drum",pan:e.drumPan??0,onPan:v=>t({drumPan:v}),volume:u.jsx(WG,{label:"Drum Volume",value:e.drumVolume,onChange:f=>t({drumVolume:f})})}),detailControls:p,rackControls:u.jsx(__f48DrumRack,{params:e,update:t}),onClose:()=>c.setDrumManagerOpen(!1),onSelectEntry:c.selectDrumEntry,onRenameEntry:c.handleRenameDrumEntry,onDeleteEntry:c.handleDeleteDrumEntry,onDragStart:c.handleDrumDragStart,onDragOver:c.handleDrumDragOver,onDrop:c.handleDrumDrop,onDragEnd:c.handleDrumDragEnd,onOpenDrumMachine:()=>{yce(),c.setDrumManagerOpen(!1),n()}},c.metaDrumFocus?.nonce??"normal-drum-manager"):null,c.bassManagerOpen?u.jsx(uce,{focusFromMeta:!!__bassFocus,activeName:c.activeBassEntry?.label??"No Bass Pattern",nParamsUI:e,updateNParams:t,bassPatterns:i,bassPreviewContext:s,bassClips:c.bassClipEntries,dragId:c.bassDragId,dropId:c.bassDropId,dragHud:c.bassDragHud,setDragHud:c.setBassDragHud,onDragStart:c.handleBassClipDragStart,onDragOver:c.handleBassClipDragOver,onDrop:c.handleBassClipDrop,onDragEnd:c.handleBassClipDragEnd,onSaveClip:c.handleSaveBassClip,onUpdateClip:c.handleUpdateBassClip,onRenameClip:c.handleRenameBassClip,onRemoveClip:c.handleRemoveBassClip,onSelectPreset:c.handleSelectBassPreset,onSelectClip:c.handleSelectBassClip,onClose:()=>{__setBassFocus(null);c.setBassManagerOpen(!1)}},__bassFocus?.nonce??"normal-bass-manager"):null]})}function Dce(e,t){e.clearRect(0,0,t.width,t.height);const n=t.entities.filter(a=>a.kind==="ji-node"),r=t.entities.find(a=>a.kind==="oscillator-ball");for(const a of n){const o=Math.min(1,Math.max(0,a.energy)),i=6+o*16,s=i+8+o*12;e.beginPath(),e.arc(a.position.x,a.position.y,s,0,Math.PI*2),e.fillStyle=`rgba(251, 191, 36, ${.08+o*.18})`,e.fill(),e.beginPath(),e.arc(a.position.x,a.position.y,i,0,Math.PI*2),e.fillStyle=`rgba(251, 191, 36, ${.48+o*.36})`,e.fill(),e.lineWidth=1,e.strokeStyle=`rgba(255, 245, 200, ${.3+o*.45})`,e.stroke(),e.fillStyle="rgba(255, 248, 220, 0.85)",e.font="10px monospace",e.fillText(a.label,a.position.x+10,a.position.y-8)}if(r&&r.kind==="oscillator-ball"){const a=r.position.x-r.velocity.x*8,o=r.position.y-r.velocity.y*8;e.beginPath(),e.moveTo(r.position.x,r.position.y),e.lineTo(a,o),e.lineWidth=1.25,e.strokeStyle="rgba(255,255,255,0.35)",e.stroke(),e.beginPath(),e.arc(r.position.x,r.position.y,5,0,Math.PI*2),e.fillStyle="rgba(255,255,255,0.96)",e.fill(),e.beginPath(),e.arc(r.position.x,r.position.y,13,0,Math.PI*2),e.strokeStyle="rgba(255,255,255,0.18)",e.lineWidth=1,e.stroke()}}function Nce({width:e,height:t,controller:n,active:r=n?.active??!1,interactive:a=n?.interactive??!1}){const o=P.useRef(null),i=P.useRef(null),s=P.useRef(null),lastSigRef=P.useRef(""),[l,c]=P.useState({width:e,height:t,entities:[]});P.useEffect(()=>{const p=o.current;if(!p)return;const f=p.getContext("2d");if(!f)return;if(!r||!n){f.clearRect(0,0,e,t);if(lastSigRef.current!==""){lastSigRef.current="";c({width:e,height:t,entities:[]})}return}let b=0,g=!0;const y=()=>{if(!g)return;const x=n.getSnapshot(e,t);Dce(f,x);if(a){let sig=`${x.width}|${x.height}`;for(let idx=0;idx<x.entities.length;idx++){const ent=x.entities[idx];if(ent.kind==="ji-node")sig+=`|${ent.id}:${Math.round(ent.position.x)},${Math.round(ent.position.y)},${Math.round(ent.energy*20)}`}if(sig!==lastSigRef.current){lastSigRef.current=sig;c(x)}}b=requestAnimationFrame(y)};return b=requestAnimationFrame(y),()=>{g=!1,cancelAnimationFrame(b),f.clearRect(0,0,e,t)}},[r,n,t,e,a]),P.useEffect(()=>{if(!a||!n)return;const p=b=>{const g=s.current,y=i.current?.getBoundingClientRect();!g||!y||n.onNodeDragMove?.(g,b.clientX,b.clientY,y)},f=()=>{s.current&&(s.current=null,n.onNodeDragEnd?.())};return window.addEventListener("mousemove",p),window.addEventListener("mouseup",f),()=>{window.removeEventListener("mousemove",p),window.removeEventListener("mouseup",f)}},[n,a]);const d=P.useMemo(()=>l.entities.filter(p=>p.kind==="ji-node"),[l]);return u.jsxs("div",{ref:i,className:"pointer-events-none absolute inset-0 h-full w-full","aria-hidden":"true",children:[u.jsx("canvas",{ref:o,width:e,height:t,className:"pointer-events-none absolute inset-0 h-full w-full"}),r&&a&&n?d.map(p=>{const f=Math.max(22,26+p.energy*18);return u.jsx("button",{type:"button","aria-label":`Move Resident Node ${p.label}`,title:`Move Resident ${p.label}`,className:"pointer-events-auto absolute rounded-full border-0 bg-transparent p-0 cursor-crosshair","data-xen-resident-hit":p.id,style:{left:`${p.position.x/Math.max(1,l.width)*100}%`,top:`${p.position.y/Math.max(1,l.height)*100}%`,width:f,height:f,transform:"translate(-50%, -50%)",outline:"none",background:"transparent"},onMouseDown:b=>{b.preventDefault(),b.stopPropagation();const g=i.current?.getBoundingClientRect();g&&(s.current=p.id,n.onNodeDragStart?.(p.id,b.clientX,b.clientY,g))}},p.id)}):null]})}function __f447TogglePower(e){
 const owner=e.nexusRefs;
 if(owner.__f447PowerPromise){
   // POWER D3: a second trusted click rescues a pending POWER init too.
   if(navigator.userActivation?.isActive===true){
     try{Promise.resolve(e.ensureAudioReady()).catch(error=>console.warn('[xensonar][power][gesture-rescue]',error))}
     catch(error){console.warn('[xensonar][power][gesture-rescue]',error)}
   }
   return owner.__f447PowerPromise;
 }
 if(e.nexusActive){
   e.retireParticleTraffic?.();
   e.updateNParams({echoOn:false});
   const feedback=e.nexusRefs?.current?.delayFeedback;
   if(feedback?.gain){try{const now=feedback.context?.currentTime??e.audioCtx?.currentTime??0;feedback.gain.cancelScheduledValues(now);feedback.gain.setValueAtTime(0,now);e.nexusRefs.current.__xenEchoForceResync=true}catch(error){console.warn('[xensonar][power][echo-reset]',error)}}
   e.resetResonanceTransientState();e.setNexusActive(false);return Promise.resolve();
 }
 const work=(async()=>{
  const ready=e.ensureAudioReady(); // begin resume inside user activation
  const ctx=await ready;
  await e.prewarmAudioRuntime(ctx);
  if(ctx.state!=='running')throw Error('Audio context stopped before POWER');
  owner.current.__xenParticlePowerActive=true;
  e.resetResonanceTransientState();e.setNexusActive(true);
  window.__XenOperaPowerD3?.log('Power ON requested',{context:ctx});
 })();
 const owned=work.finally(()=>{if(owner.__f447PowerPromise===owned)owner.__f447PowerPromise=null});
 owner.__f447PowerPromise=owned;return owned;
}
/* Power and Loop-Rec share one measured contour, without sharing their hit boxes.
   The path follows the mounted controls; no duplicate transport or power owner. */
/* Presentation-only state. The recorder and its take lifecycle remain owned by
   __XenLoopRec; visibility never changes a recording or its session. */
const __XenLoopRecVisibility=(()=>{
 const key='xensonar.looprec.presentation.hidden.v1';
 let hidden=false;const listeners=new Set();
 try{hidden=localStorage.getItem(key)==='true'}catch{}
 const publish=()=>{for(const notify of listeners)notify()};
 return {
  snapshot:()=>hidden,
  subscribe:fn=>(listeners.add(fn),()=>listeners.delete(fn)),
  hide:()=>{if(hidden)return;hidden=true;try{localStorage.setItem(key,'true')}catch{}publish()},
  show:()=>{if(!hidden)return;hidden=false;try{localStorage.setItem(key,'false')}catch{}publish()}
 };
})();
function __XenPowerRecContour(){
 const recStatus=P.useSyncExternalStore(__XenLoopRec.subscribe,__XenLoopRec.snapshot,__XenLoopRec.snapshot);
 const phase=recStatus.phase;
 const recording=phase==='recording';
 const clickable=!['arming','finishing','saving'].includes(phase);
 P.useEffect(()=>{
  const svg=document.querySelector('.xen-power-loop-dock>.xen-power-rec-contour');
  const dock=svg?.parentElement;
  if(!dock)return;
  const path=svg.querySelector('path');
  let pending=0;
  const redraw=()=>{
   pending=0;
   syncRecObserver();
   const rec=dock.querySelector('[data-xen-loop-rec]');
   const power=dock.querySelector('[data-xen-power-button]');
   if(!power)return;
   const d=dock.getBoundingClientRect();
   const b=power.getBoundingClientRect();
   const restore=dock.querySelector('[data-xen-loop-rec-restore]');
   if(restore&&d.width&&b.width){
    const chipWidth=restore.getBoundingClientRect().width;
    restore.style.left=`${(b.left-d.left+b.width/2-chipWidth/2).toFixed(2)}px`;
    restore.style.top=`${(b.bottom-d.top+6).toFixed(2)}px`;
    restore.style.right='auto';restore.style.bottom='auto';
   }
   if(!rec)return;
   const a=rec.getBoundingClientRect();
   if(!d.width||!a.width||!b.width)return;
   const left=a.left-d.left,top=a.top-d.top,bottom=a.bottom-d.top;
   const recRight=a.right-d.left;
   const r=b.width/2+2.4,cx=b.left-d.left+b.width/2,cy=b.top-d.top+b.height/2;
   // The ramp and circular arc share one tangent, like a continuous sled slope.
   // Never join the circle in its lower-left quadrant: that reverses the path.
   const clearance=Math.min(12,Math.max(7,r*.28));
   const riseNeeded=Math.max(0,(cy-top+clearance)/r);
   const theta=Math.PI+Math.asin(Math.min(.97,riseNeeded));
   const joinX=cx+r*Math.cos(theta),joinY=cy+r*Math.sin(theta);
   const outX=cx+r;
   const rampWidth=Math.max(36,Math.min(82,r*1.6));
   const curveStart=Math.max(left+8,Math.min(recRight-12,joinX-rampWidth));
   const rampDx=Math.max(0,joinX-curveStart);
   // Unit tangent of a clockwise SVG circle at the attachment point.
   const tangentX=-Math.sin(theta),tangentY=Math.cos(theta);
   const rise=Math.max(0,top-joinY);
   const finalHandle=Math.min(rampDx*.38,rise/Math.max(.05,-tangentY)*.62);
   const c1x=curveStart+rampDx*.55,c1y=top;
   const c2x=joinX-tangentX*finalHandle,c2y=joinY-tangentY*finalHandle;
   const fmt=n=>Number(n.toFixed(2));
   const gap=outX-recRight;
   const closeRight=gap>10
     ?`C ${fmt(outX)} ${fmt(bottom-1)} ${fmt(recRight+Math.min(30,gap/2))} ${fmt(bottom)} ${fmt(recRight)} ${fmt(bottom)}`
     :`L ${fmt(outX)} ${fmt(bottom-5)} Q ${fmt(outX)} ${fmt(bottom)} ${fmt(outX-5)} ${fmt(bottom)}`;
   // Extend the lower-left edge only into the reserved space beside the prose.
   const copy=dock.previousElementSibling?.getBoundingClientRect();
   const sharesVerticalBand=!!copy&&copy.top<a.bottom&&copy.bottom>a.top;
   const freeLeft=sharesVerticalBand?Math.max(0,d.left-copy.right-12):Math.max(0,d.left-8);
   const prow=Math.min(48,freeLeft);
   const prowX=left-prow;
   const edge=`M ${fmt(left+5)} ${fmt(top)} L ${fmt(curveStart)} ${fmt(top)} `+
     `C ${fmt(c1x)} ${fmt(c1y)} `+
     `${fmt(c2x)} ${fmt(c2y)} ${fmt(joinX)} ${fmt(joinY)} `+
     `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(outX)} ${fmt(cy)} `+
     closeRight+` L ${fmt(prowX)} ${fmt(bottom)} Z`;
   path.setAttribute('d',edge);
   // Decorative parallel traces follow the ORIGINAL slanted edge on each resize.
   // They are not hit targets and do not change the Loop-Rec silhouette.
   const echoes=svg.querySelectorAll('.xen-looprec-slope-echo');
   if(echoes.length===3){
    const y1=top,y2=bottom;
    const xAt=y=>(left+5)+(prowX-left-5)*((y-top)/Math.max(1,bottom-top));
    echoes.forEach((line,i)=>line.setAttribute('d',`M ${fmt(xAt(y1)+(i+1)*6)} ${fmt(y1)} L ${fmt(xAt(y2)+(i+1)*6)} ${fmt(y2)}`));
   }
   // The running Enough light lives behind the SAME hit path. The clipPath's
   // <use> targets that path by ID, so the aurora and pointer boundary cannot drift.
   const auroraLayer=svg.querySelector('.xen-rec-aurora-foreign');
   if(auroraLayer){
    const topY=Math.min(-72,Math.floor(joinY)-12);
    auroraLayer.setAttribute('x',String(fmt(-prow)));
    auroraLayer.setAttribute('y',String(topY));
    auroraLayer.setAttribute('width',String(fmt(d.width+prow)));
    // Cover the path's full vertical extent even when it extends below the dock.
    const shapeBottom=Math.max(bottom,cy,joinY);
    auroraLayer.setAttribute('height',String(fmt(shapeBottom-topY+8)));
   }
   // SVG hit-testing and the visible contour use the same downward prow.
   svg.style.left=`${fmt(-prow)}px`;
   svg.style.width=`calc(100% + ${fmt(prow)}px)`;
   svg.setAttribute('viewBox',`${fmt(-prow)} 0 ${fmt(d.width+prow)} ${fmt(d.height)}`);
  };
  const schedule=()=>{if(!pending)pending=requestAnimationFrame(redraw)};
  const observer=new ResizeObserver(schedule);
  observer.observe(dock);
  const power=dock.querySelector('.xen-qc-wrap');
  if(power)observer.observe(power);
  // Observe the currently mounted transport after each visibility switch.
  let observedRec=null;
  const syncRecObserver=()=>{
   const current=dock.querySelector('[data-xen-loop-rec]');
   if(current===observedRec)return;
   if(observedRec)observer.unobserve(observedRec);
   observedRec=current;
   if(observedRec)observer.observe(observedRec);
  };
  window.addEventListener('resize',schedule,{passive:true});
  window.addEventListener('xen-loop-rec-layout',schedule);
  schedule();
  return()=>{observer.disconnect();window.removeEventListener('resize',schedule);window.removeEventListener('xen-loop-rec-layout',schedule);cancelAnimationFrame(pending)};
 },[recording]);
 return u.jsxs('svg',{className:'xen-power-rec-contour',viewBox:'0 0 100 48',preserveAspectRatio:'none',
  'data-xen-recording':recording?'true':'false','aria-hidden':'true',focusable:'false',children:[
   u.jsx('defs',{children:u.jsx('clipPath',{id:'xen-looprec-silhouette-clip',clipPathUnits:'userSpaceOnUse',
    children:u.jsx('use',{href:'#xen-looprec-silhouette'})})}),
   // Clip at the SVG group (native silhouette coordinates), not the XHTML foreignObject rectangle.
   // Both painted aurora and pointer hit route use #xen-looprec-silhouette.
   recording&&u.jsx('g',{clipPath:'url(#xen-looprec-silhouette-clip)',children:
    u.jsx('foreignObject',{className:'xen-rec-aurora-foreign',x:0,y:-72,width:'100%',height:160,
     style:{pointerEvents:'none'},children:
      u.jsxs('div',{className:'xen-rec-aurora',children:[
       u.jsx('span',{className:'xen-enough-veil xen-enough-veil--left','aria-hidden':true}),
       u.jsx('span',{className:'xen-enough-veil xen-enough-veil--right','aria-hidden':true}),
       u.jsx('span',{className:'xen-enough-ripples','aria-hidden':true}),
       u.jsx('span',{className:'xen-enough-filaments','aria-hidden':true})
      ]})})}),
   u.jsx('path',{id:'xen-looprec-silhouette',className:'xen-power-rec-hit',
    onClick:e=>{e.stopPropagation();if(!clickable)return;if(e.shiftKey&&(phase==='idle'||phase==='failed')){void __XenLoopRec.retryPending();return;}void __XenLoopRec.toggle()},
    children:u.jsx('title',{children:(recStatus.message?recStatus.message+' · ':'')+'Record Keyboard, Wave Starter, Particles and active Root Follow Loop. Right-click: hide Loop-Rec shape; Shift-click: recover pending Session Takes. After a failure a click retries (takes over the working session from another tab, recovers retained audio).'}),
    onContextMenu:e=>{e.preventDefault();e.stopPropagation();__XenLoopRecVisibility.hide()}
   }),
   u.jsxs('g',{className:'xen-looprec-slope-echoes','aria-hidden':true,children:[
    u.jsx('path',{className:'xen-looprec-slope-echo'}),
    u.jsx('path',{className:'xen-looprec-slope-echo'}),
    u.jsx('path',{className:'xen-looprec-slope-echo'})
   ]})
  ]});
}
/* Quiet Core / power appearance only. The original onToggle still owns audio lifecycle. */
function __XenQuietCorePower({on,onToggle}){
 const [burst,setBurst]=P.useState(0),ready=P.useRef(false);
 P.useEffect(()=>{__XenOneShotLivePort.setPower(on===true)},[on]);
 P.useEffect(()=>{__mlSharedDrumMachine.setMainPower(on===true)},[on]);
 P.useEffect(()=>{
  const dock=document.querySelector('.xen-power-loop-dock');
  dock?.classList.remove('xen-looprec-revealed');
  // The recorder is revealed by the SAME completion event as the final spark.
  // Until then it must not appear or receive pointer/keyboard focus.
  if(!ready.current){ready.current=true;if(!on)return;}
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if(reduced){
   const raf=on?requestAnimationFrame(()=>dock?.classList.add('xen-looprec-revealed')):0;
   return()=>{if(raf)cancelAnimationFrame(raf);dock?.classList.remove('xen-looprec-revealed')};
  }
  setBurst(v=>v+1);
  const timer=window.setTimeout(()=>{
   setBurst(0);
   if(on)dock?.classList.add('xen-looprec-revealed');
  },930);
  return()=>{window.clearTimeout(timer);dock?.classList.remove('xen-looprec-revealed')};
 },[on]);

 P.useEffect(()=>{
  const wrap=document.querySelector('.xen-power-loop-dock>.xen-qc-wrap');
  const dock=wrap?.parentElement;
  const quickDock=document.querySelector('.xen-quick-dock');
  if(!wrap||!dock)return;
  let raf=0;
  const align=()=>{
   raf=0;
   if(window.innerWidth<1024){wrap.style.removeProperty('--xen-qc-size');return;}
   // React replaces the Quick Rack save button when collapsing/expanding.
   // Measure only the current, connected disk; preserve size while hidden.
   const disk=document.querySelector('.xen-quick-save-trigger');
   const k=disk?.getBoundingClientRect();
   if(!disk?.isConnected||!k?.width||!k?.height){
    const size=parseFloat(wrap.style.getPropertyValue('--xen-qc-size'));
    if(!Number.isFinite(size)||size>77)wrap.style.removeProperty('--xen-qc-size');
    return;
   }
   const d=dock.getBoundingClientRect();
   const desired=d.top+30-k.top;
   const size=Math.max(60,Math.min(desired,d.width,77));
   wrap.style.setProperty('--xen-qc-size',size.toFixed(2)+'px');
  };
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(align)};
  const obs=new ResizeObserver(schedule);
  obs.observe(dock);
  // Stable owner survives React's save-button replacement.
  if(quickDock)obs.observe(quickDock);
  const contentChanges=quickDock?new MutationObserver(schedule):null;
  if(contentChanges)contentChanges.observe(quickDock,{childList:true,subtree:true});
  window.addEventListener('resize',schedule,{passive:true});schedule();
  return()=>{window.removeEventListener('resize',schedule);obs.disconnect();contentChanges?.disconnect();cancelAnimationFrame(raf)};
 },[]);
 const powerGlyph=u.jsx('svg',{className:'xen-qc-glyph',viewBox:'0 0 100 100','aria-hidden':'true',children:u.jsx('path',{d:'M50 10V48M27 27A34 34 0 1 0 73 27'})});
 return u.jsxs('div',{className:'xen-qc-wrap',children:[
  u.jsx('button',{type:'button','data-xen-power-button':true,'aria-label':'Power','aria-pressed':!!on,title:on?'Power – ON':'Power – OFF',onClick:onToggle,className:'xen-qc-switch'+(on?' is-on':''),children:powerGlyph}),
  burst>0&&u.jsxs('span',{key:burst,className:'xen-qc-burst','aria-hidden':'true',children:[
   u.jsx('svg',{className:'xen-qc-electric',viewBox:'0 0 180 180',children:u.jsxs('g',{fill:'none',stroke:'#ffea9c',strokeLinecap:'round',children:[
    u.jsx('path',{d:'M19 113L31 104 21 95 39 86 32 69 46 61',strokeWidth:'2'}),
    u.jsx('path',{d:'M145 58L158 66 149 81 169 87 157 101 165 110',strokeWidth:'2'}),
    u.jsx('path',{d:'M44 56L34 37 49 45 56 25',stroke:'#f8ffff',strokeWidth:'1.3'})
   ]})}),u.jsx('i',{className:'xen-qc-flash'}),u.jsx('i',{className:'xen-qc-particle xen-qc-particle-one'}),u.jsx('i',{className:'xen-qc-particle xen-qc-particle-two'})
  ]})
 ]});
}
function Oce({nexusActive:e,resonanceInputIndicator:t,nexusCanvasRef:n,gameWidth:r,gameHeight:a,installationSharedFieldActive:o,installationSharedFieldController:i,onTogglePower:s,onCanvasContextMenu:l,onCanvasMouseMove:c,onCanvasMouseDown:d,onCanvasMouseUp:p,onCanvasMouseLeave:f}){const ballRef=P.useRef(null);P.useLayoutEffect(()=>{window.__xnoIdlePrototype?.setPower(!!e);return()=>window.__xnoIdlePrototype?.detach()},[e]);P.useLayoutEffect(()=>{const cv=n.current,el=ballRef.current;if(!cv||!el)return;if(!e){el.style.display="none";delete cv.__xenSyncGpuBall;return}let lastScale=1;cv.__xenSyncGpuBall=(lx,ly,gw,gh,sc)=>{if(typeof sc==="number"&&Number.isFinite(sc))lastScale=sc;const rect=__xenGetCachedRect(cv);if(!rect||!(rect.width>0&&rect.height>0))return;const px=(lx/(gw||r||1100))*rect.width,py=(ly/(gh||a||580))*rect.height;if(el.style.display!=="block")el.style.display="block";el.style.transform=`translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) scale(${lastScale.toFixed(3)})`};return()=>{el.style.display="none";delete cv.__xenSyncGpuBall}},[e,n,r,a]);return u.jsxs("div",{className:"xen-h1-tonal-stage border border-neutral-800 bg-black p-5",children:[u.jsxs("div",{className:"relative mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between",children:[u.jsxs("div",{children:[u.jsxs("div",{className:"xta-live-wrap",children:[u.jsx("div",{className:"xta-live-eyebrow",children:"ROOM I · LIVE PERFORMANCE"}),u.jsx("h2",{className:"text-2xl text-purple-200",children:window.__XenTitleArt?u.jsx(window.__XenTitleArt.Title,{react:P,room:"live",text:"Live Room",height:33,smallHeight:26}):"Live Room"})]}),/* LIVE-HEAD-02: the description text is gone, its BOX stays (invisible, same classes, same wrapping at every width) so the head keeps its height and the power button / Loop-Rec dock and the playfield keep their place. Do not remove this element without moving the dock on purpose. */u.jsx("p",{className:"text-sm text-neutral-400","aria-hidden":"true",style:{visibility:"hidden"},children:"Move the mouse/touch or arrow keys as a focus vector through harmonic space. A click creates a resonance ripple. Thin crosshair = focus cursor, bright ball = Wave Starter ball. Reference-pitch keys: 1-0, Q-P (descending). Directed waves: Y left, X right, C up, V down."})]}),u.jsxs("div",{className:"xen-power-loop-dock",children:[u.jsx(__XenPowerRecContour,{}),u.jsx(__XenQuietCorePower,{on:e,onToggle:s}),u.jsx(__XenLoopRecButton,{})]})]}),u.jsx("div",{className:"mb-4 flex flex-col gap-4",children:u.jsxs("div",{className:"relative overflow-hidden border border-neutral-800 bg-neutral-900 cursor-crosshair",onMouseMove:g=>{const stage=n.current;stage&&c?.({clientX:g.clientX,clientY:g.clientY,buttons:g.buttons,currentTarget:stage})},onMouseLeave:g=>f?.({currentTarget:n.current??g.currentTarget}),children:[!e&&u.jsx("div",{className:"pointer-events-none absolute inset-0 z-10 flex items-center justify-center text-neutral-700",children:"[ OFFLINE - ENABLE FOR AUDIO & DRIFT ]"}),u.jsx("canvas",{ref:n,"data-xen-play-area":true,width:r,height:a,className:"block h-auto w-full",onContextMenu:l,onMouseDown:d,onMouseUp:p}),u.jsx("div",{ref:ballRef,"data-xen-wave-starter-ball":"true","aria-hidden":"true",style:{display:"none",position:"absolute",left:0,top:0,width:"10px",height:"10px",marginLeft:"-5px",marginTop:"-5px",borderRadius:"9999px",background:"rgba(6, 8, 12, 0.98)",border:"1.2px solid rgba(214, 226, 242, 0.68)",boxShadow:"0 0 8px rgba(220, 180, 255, 0.30)",pointerEvents:"none",zIndex:4,willChange:"transform",backfaceVisibility:"hidden"}}),o&&u.jsx(Nce,{width:r,height:a,controller:i,active:!0,interactive:!0})]})})]})}new Date().toISOString();const Vd=new Map,O4=new Map,E1=[];let _4=1;function Dw(){return typeof performance<"u"&&typeof performance.now=="function"?performance.now():Date.now()}function _ce(e){if(e.id?.trim())return e.id.trim();const t=_4;return _4+=1,`${e.subsystem}:${e.kind}:${e.label}:${t}`}function zce(e){if(e)return{...e}}function Xy(e,t=220){E1.push({...e,meta:e.meta?{...e.meta}:void 0}),E1.length>t&&E1.splice(0,E1.length-t)}function jce(e){const t=O4.get(e);if(t)return t;const n={registered:0,active:0,released:0,replaced:0,unknown:0,failed:0,lastPerfNowMs:0};return O4.set(e,n),n}function Yy(e,t,n){const r=jce(e);(t==="registered"||t==="active")&&(r.registered+=1),t==="released"&&(r.released+=1),t==="replaced"&&(r.replaced+=1),t==="unknown"&&(r.unknown+=1),t==="failed"&&(r.failed+=1),r.lastPerfNowMs=n}function Gce(e){return{id:e.id,kind:e.kind,subsystem:e.subsystem,label:e.label,markReleased:t=>si(e.id,t),markUnknown:t=>Hce(e.id,t),isActive:()=>Vd.has(e.id)}}function Ya(e){const t=Dw(),n=_ce(e),r=e.owner?.trim()||"unknown",a=Vd.get(n);if(a){const i={...a,status:"replaced",lastPerfNowMs:t,releasedAtPerfNowMs:t,releaseReason:"replaced-by-new-registration"};Vd.delete(n),Yy(a.label,"replaced",t),Xy(i)}const o={id:n,kind:e.kind,subsystem:e.subsystem,label:e.label,owner:r,status:"active",createdAtPerfNowMs:t,lastPerfNowMs:t,releasedAtPerfNowMs:null,meta:zce(e.meta)};return Vd.set(n,o),Yy(e.label,"registered",t),Xy(o),Gce(o)}function si(e,t="caller-released"){if(!e)return!1;const n=Vd.get(e);if(!n)return!1;const r=Dw();Vd.delete(e);const a={...n,status:"released",lastPerfNowMs:r,releasedAtPerfNowMs:r,releaseReason:t};return Yy(n.label,"released",r),Xy(a),!0}function Hce(e,t="unknown-native-or-external-release"){if(!e)return!1;const n=Vd.get(e);if(!n)return!1;const r=Dw();Vd.delete(e);const a={...n,status:"unknown",lastPerfNowMs:r,releasedAtPerfNowMs:r,releaseReason:t};return Yy(n.label,"unknown",r),Xy(a),!0}function tH(e){const t=Dw(),n={id:e.id??`${e.subsystem}:${e.kind}:${e.label}:failed:${t}`,kind:e.kind,subsystem:e.subsystem,label:e.label,owner:e.owner??"unknown",status:"failed",createdAtPerfNowMs:t,lastPerfNowMs:t,releasedAtPerfNowMs:t,releaseReason:e.reason??"registration-or-runtime-failed"};Yy(n.label,"failed",t),Xy(n)}const nH="quantized-traffic:particle-loop-raf",rH="quantized-traffic:flush-loop-interval",Vce="quantized-traffic.particle-loop.raf",Wce="quantized-traffic.flush-loop.interval";let xI=!1,MI=!1;function aH(e,t,n={}){Fn(e.trafficRef?.current,{kind:"stop-cleanup",subsystem:"quantized-traffic",audioNowSec:null,detail:{stage:t,queueLength:e.waveCollisionQueueRef?.current?.length??null,...n}})}function qce(e,t={}){xI||(xI=!0,Ya({id:nH,kind:"animation-frame",subsystem:"quantized-traffic",label:Vce,owner:"audioTraffic/quantizedTrafficTimerRegistry.ensureQuantizedTrafficParticleLoopRegistered",meta:{queueLength:e.waveCollisionQueueRef?.current?.length??null,...t}}))}function Qce(e,t,n={}){MI||(MI=!0,Ya({id:rH,kind:"interval",subsystem:"quantized-traffic",label:Wce,owner:"audioTraffic/quantizedTrafficTimerRegistry.ensureQuantizedTrafficFlushIntervalRegistered",meta:{intervalMs:t,queueLength:e.waveCollisionQueueRef?.current?.length??null,...n}}))}function E2(e,t,n={}){qce(e,n);const r=requestAnimationFrame(t);return e.particleQuantizeRafRef.current=r,r}function Uce(e,t="quantized-traffic-raf-cancelled"){const n=e.particleQuantizeRafRef.current;if(n===null)return!1;cancelAnimationFrame(n),e.particleQuantizeRafRef.current=null,xI=!1;const r=si(nH,t);return aH(e,t,{rafId:n}),r}function Kce(e,t,n=20,r={}){Qce(e,n,r);const a=window.setInterval(t,n);return e.particleQuantizeTimerRef.current=a,a}function rM(e,t="quantized-traffic-interval-cleared"){const n=e.particleQuantizeTimerRef.current;if(n===null)return!1;window.clearInterval(n),e.particleQuantizeTimerRef.current=null,MI=!1;const r=si(rH,t);return aH(e,t,{intervalId:n}),r}function $ce(e){return{isRecording:e.isRecording||typeof __XenSoundTrace!=="undefined"&&__XenSoundTrace.enabled,recordingActive:e.isRecording,sideMarkerPulses:e.sideMarkerPulses,scrollbarInsetPx:e.scrollbarInsetPx,onAddLeftMarker:()=>{e.addSideMarker("left")&&e.triggerSideMarkerPulse("left")},onAddRightMarker:()=>{e.addSideMarker("right")&&e.triggerSideMarkerPulse("right")}}}function Xce(e){return e==="RESONANCE"||e==="MAIN"||e==="NEXUS"}function Yce(e){const t=()=>{e.quantizeAnchorRef.current=null};return{nParamsUI:e.nParamsUI,droneVolume:e.droneVolume,transientDriveUi:e.transientDriveUi,quantizeGrid:e.quantizeGrid,particleQuantizeReferenceBars:e.particleQuantizeReferenceBars,gridTempoBpm:e.gridTempoBpm,quantizeStepMs:e.quantizeStepMs,myzelEnabled:e.myzelEnabled,myzelStep16ths:e.myzelStep16ths,updateNParams:e.updateNParams,setParticleSystem:e.setParticleSystem,setChurchMode:e.setChurchMode,changeGridTuning:e.changeGridTuning,setGridMode:e.setGridMode,onResetGrid:()=>{const n=e.getTuningSteps(e.nParamsUI.gridTuning);e.updateNParams({manualGridMutedSteps:[],manualGridStepOffsets:Array.from({length:n},()=>0)}),e.nParamsUI.lockCursorToGrid&&e.commitResonanceCursorY(e.nexusRefs.current.cursorY,{syncHud:!1})},onCursorSnapModeChange:n=>{e.updateNParams({lockCursorToGrid:n!=="free",cursorSnapAll:n==="grid"}),n!=="free"&&e.commitResonanceCursorY(e.nexusRefs.current.cursorY,{syncHud:!1})},onLockCursorToGridChange:n=>{e.updateNParams({lockCursorToGrid:n}),n&&e.commitResonanceCursorY(e.nexusRefs.current.cursorY,{syncHud:!1})},onQuantizeToggle:n=>{t(),e.updateNParams({quantizeOn:n})},onQuantizeBpmChange:n=>e.setGridTempoBpm(n),setDroneVolume:e.setDroneVolume,onDroneTimbreChange:n=>{e.updateNParams({droneTimbre:n}),e.applyRealtimeDroneOvertones(void 0,n)},updateTransientDriveSource:e.updateTransientDriveSource,onQuantizeGridChange:n=>{t(),e.nexusRefs.current.nextAbsoluteStep=null,e.waveCollisionQueueRef.current=[],e.particleQuantizeSeenRef.current=[],e.setQuantizeGrid(n)},onQuantizeReferenceBarsChange:n=>{t(),e.nexusRefs.current.nextAbsoluteStep=null,e.waveCollisionQueueRef.current=[],e.particleQuantizeSeenRef.current=[],e.setParticleQuantizeReferenceBars(n)},onGridTempoBpmChange:n=>e.setGridTempoBpm(n),toggleMyzelEnabled:e.toggleMyzelEnabled,setMyzelStep16ths:e.setMyzelStep16ths,residentEnabled:e.installationFieldConfig.residentsEnabled,residentVolume:e.installationFieldConfig.residentVolume,residentSystem:e.installationFieldConfig.residentSystem,residentMode:e.installationFieldConfig.residentMode,onToggleResidentEnabled:e.toggleInstallResidents,onResidentVolumeChange:e.setInstallResidentVolumeLevel,onResidentSystemChange:e.setInstallResidentSystemValue,onResidentModeChange:e.setInstallResidentModeValue,onOpenInstallationRoom:e.openInstallationTopologyRoom}}function Jce(e){
 const wave={preset:e.waveSoundPreset,enabled:e.waveSoundEnabled,volume:e.waveSoundVolume};
 const changeWave=(field,setter,value)=>{wave[field]=value;setter(value);__XenMetaSessions.scheduleWorkingCopy()};
 return{nParamsUI:e.nParamsUI,updateNParams:e.updateNParams,setParticleSystem:e.setParticleSystem,setChurchMode:e.setChurchMode,getSongParams:()=>e.nexusParamsRef.current,getSongWave:()=>({...wave}),getSongDroneVolume:()=>e.droneVolume,setSongDroneVolume:e.setDroneVolume,setWaveSoundPreset:value=>changeWave('preset',e.setWaveSoundPreset,value),dronePresets:e.dronePresets,particlePresets:e.particlePresets,waveSoundPresets:e.waveSoundPresets,waveTimbreGradientPresets:e.waveTimbreGradientPresets,waveVolumeGradientPresets:e.waveVolumeGradientPresets,particleGradientPresets:e.particleGradientPresets,waveOvertoneModes:[...e.waveOvertoneModes],waveOvertoneArpRates:[...e.waveOvertoneArpRates],waveOvertoneArpPatterns:[...e.waveOvertoneArpPatterns],droneJiOvertones:e.droneJiOvertones,waveOvertoneMixPresets:[...e.waveOvertoneMixPresets],waveDecayPresets:e.waveDecayPresets,activeParticleNodes:e.activeParticleNodes,agentKeys:[...e.agentKeys],particleVolumeMax:e.particleVolumeMax,waveSoundPreset:e.waveSoundPreset,waveSoundEnabled:e.waveSoundEnabled,setWaveSoundEnabled:value=>changeWave('enabled',e.setWaveSoundEnabled,value),waveSoundVolume:e.waveSoundVolume,setWaveSoundVolume:value=>changeWave('volume',e.setWaveSoundVolume,value),holdTunePreviewRuntime:e.holdTunePreviewRuntime||{getContext:()=>__XenHPM03LivePreviewBridge.current?.getContext?.(),ensureReady:()=>__XenHPM03LivePreviewBridge.current?.ensureReady?.(),getDestination:(ctx,lane)=>__XenHPM03LivePreviewBridge.current?.getDestination?.(ctx,lane),sourceForLane:lane=>__XenHPM03LivePreviewBridge.current?.sourceForLane?.(lane)},activeOvertoneMixer:e.activeOvertoneMixer??"waves",setActiveOvertoneMixer:t=>e.setActiveOvertoneMixer(t),selectedWaveOvertonePreset:e.selectedWaveOvertonePreset,setSelectedWaveOvertonePreset:e.setSelectedWaveOvertonePreset,onDronePresetChange:t=>{e.setDronePreset(t),requestAnimationFrame(()=>{const n=e.nexusParamsRef.current,r=n.droneJIOvertonesByPreset?.[t]??n.droneJIOvertones;e.applyRealtimeDroneOvertones(r,n.droneTimbre)})},particleSampleProfileMode:e.nParamsUI.particleSampleProfileMode??"current_db_v2",onParticleSampleProfileModeChange:t=>{e.updateNParams({particleSampleProfileMode:t})},previewParticleSound:e.previewParticlePresetSelection,previewWaveSound:e.previewWavePresetSelection,onParticlePresetChange:t=>{if(typeof __xenChooseParticleSource==='function')__xenChooseParticleSource(t,{setNParams:e.updateNParams,preview:e.previewParticlePresetSelection});else{e.updateNParams({particlePreset:t}),e.previewParticlePresetSelection(t)}},onWaveSoundPresetChange:t=>{changeWave('preset',e.setWaveSoundPreset,t),e.previewWavePresetSelection(t)},onApplyWaveOvertonePreset:t=>e.applyWaveOvertonePreset(t),onSetWaveOvertone:e.setWaveOvertone,onSetDroneOvertone:(t,n)=>{e.setDroneOvertone(t,n),e.applyRealtimeDroneOvertones({...e.nexusParamsRef.current.droneJIOvertones,[t]:n})},onToggleNexusAgent:e.toggleNexusAgent,onSetAllNexusAgents:e.setAllNexusAgents,onHotkeyModeChange:t=>e.updateNParams({resonanceHotkeyMode:t}),onSetNexusAgentVolume:e.setNexusAgentVolume,hexToRgba:e.hexToRgba}}function Zce(e){return{nParamsUI:e.nParamsUI,updateNParams:e.updateNParams,metronomePulse:e.metronomePulse,onOpenTempWorkspace:()=>e.enterArenaWorkspace(3),exportedDrumConfigs:e.exportedDrumConfigs,selectedExportedDrumConfig:e.selectedExportedDrumConfig,renameSelectedDrumConfig:()=>{e.renameSelectedDrumConfig()},removeSelectedDrumConfig:()=>{e.removeSelectedDrumConfig()},drumPatterns:e.drumPatterns,drumKits:e.drumKits,bassPatterns:e.bassPatterns,bassPreviewContext:e.bassPreviewContext,materialLoopPanelProps:e.materialLoopPanelProps}}const eue=null,tue=null,z4=P.lazy(()=>new Promise(__r=>window.requestAnimationFrame(()=>window.setTimeout(__r,80))).then(()=>yy(()=>Promise.resolve().then(()=>qWe),void 0,import.meta.url)).then(e=>({default:e.Level3LabRoom})));function nue(e){
 const __xenForgeWasOpened=P.useRef(e.room==="L3LAB");
 const [__xenPendingForgeIntent,__xenSetPendingForgeIntent]=P.useState(null);
 if(e.room==="L3LAB")__xenForgeWasOpened.current=true;
  P.useEffect(()=>{const jump=event=>{const room=event.detail?.room;
   if(room!=='L3LAB'&&room!=='MULTITRACK'&&room!=='RESONANCE')return;
   e.setRoom(room);
   if(room==='L3LAB')window.dispatchEvent(new Event('xensonar:open-carrier-integral-editor'));
  };window.addEventListener('xensonar:multitrack:roundtrip-navigate',jump);
  return()=>window.removeEventListener('xensonar:multitrack:roundtrip-navigate',jump);
  },[e.setRoom]);
 P.useEffect(()=>{
  const intents=[
   ["xensonar:open-canonical-melodic-loop","canonical","melodic"],
   ["xensonar:open-synthetic-forge-drum-machine","canonical","drums"],
   ["xensonar:nodal-open-melodic","canonical","melodic"],
   ["xensonar:open-carrier-integral-editor","experimental",null]
  ];
  const handlers=intents.map(([event,mode,view])=>{
   const handler=event=>{
    // Only Wheel discovery asks the main-room host to navigate to Forge.
    // Other callers of this established event retain their prior behavior.
    if(['wheel-melodic-discovery','meta-melodic-project','meta-melodic-derived','meta-edit-field'].includes(event.detail?.source)){if(typeof e.setRoom!=='function'){console.error('[xensonar][wheel] Missing room navigator');return}e.setRoom('L3LAB')}
    if(window.__XenForgeBridgeReady)return;
    __xenForgeWasOpened.current=true;__xenSetPendingForgeIntent({mode,view,token:performance.now()})
   };
   window.addEventListener(event,handler);return[event,handler];
  });
  return()=>{for(const [event,handler] of handlers)window.removeEventListener(event,handler)};
 },[e.setRoom]);
 return u.jsxs("main",{className:"flex-1 p-6 relative",children:[u.jsx(Poe,{room:e.room,mainRoomProps:e.mainRoomProps,topologyPanelProps:e.topologyPanelProps,xenpolarRoomProps:e.xenpolarRoomProps,irrlichtArenaPanelProps:e.irrlichtArenaPanelProps}),e.room==="RESONANCE"&&u.jsx(Noe,{...e.resonanceStatusStripProps}),u.jsxs("div",{"data-xensonar-global-manager-window-host":"true",children:[u.jsx(Bce,{...e.resonanceGrooveBassPanelProps}),u.jsx(__XenGridWorkbenchHost,{...e.resonanceControlCorePanelProps})]}),Xce(e.room)&&u.jsxs(u.Fragment,{children:[u.jsxs("div",{className:"xen-mainroom-shell max-w-6xl mx-auto space-y-4",children:[u.jsx(Ioe,{...e.recordingMarkerSideRailsProps,soundPaletteProps:e.resonanceSoundPalettePanelProps}),/* UI-LIQUID-01: play surface + Mixing Desk share one split container (same tree in both docks, no canvas remount) */u.jsx(__XenStageSplit,{stage:u.jsx(Oce,{...e.resonanceStagePanelProps}),desk:typeof window!=="undefined"&&window.__XenDjStage?u.jsx(window.__XenDjStage.Stage,{params:e.resonanceControlCorePanelProps.nParamsUI,update:e.resonanceControlCorePanelProps.updateNParams,bpm:e.resonanceControlCorePanelProps.gridTempoBpm}):null}),u.jsx(Rie,{...e.resonanceControlCorePanelProps,onDronePresetChange:e.resonanceSoundPalettePanelProps.onDronePresetChange}),u.jsx(fse,{...e.resonanceSoundPalettePanelProps}),u.jsx(Lie,{...e.resonanceParallelEffectsPanelProps}),u.jsx(Iie,{...e.recordingTakePanelProps}),u.jsx(Foe,{}),eue,tue]})]}),e.room==="COMMONS"&&u.jsx(Wae,{...e.auxiliaryRoomProps.commonsRoomProps}),z4&&__xenForgeWasOpened.current&&u.jsx("div",{className:e.room==="L3LAB"?void 0:"sr-only pointer-events-none","aria-hidden":e.room==="L3LAB"?void 0:!0,"data-package-station-keepalive":e.room==="L3LAB"?void 0:"true",inert:e.room==="L3LAB"?void 0:!0/* FORGE-SLEEP-01: parked = not focusable, not clickable */,"data-xen-forge-room":"true",children:u.jsx(P.Suspense,{fallback:e.room==="L3LAB"?u.jsx("div",{className:"p-6 text-sm text-neutral-500",children:"Loading Material Forge …"}):null,children:u.jsx(z4,{...e.auxiliaryRoomProps.level3LabRoomProps,__xenFirstForgeIntent:__xenPendingForgeIntent})})})]})}/* WS-GUARD-01: errors in lazy rooms must never unmount the shared header/navigation.
   Deliberately leave room chunks, audio owners, archive keys, and existing keepalive behavior unchanged. */
class __XenRoomErrorBoundary extends P.Component {
 constructor(props){super(props);this.state={failed:false,message:""}}
 static getDerivedStateFromError(error){return{failed:true,message:String(error?.message||error||"Unknown error").slice(0,240)}}
 componentDidCatch(error,info){
  console.error("[xensonar][room-guard]",{room:this.props.room,error,componentStack:info?.componentStack});
  try{const history=window.__XenRoomCrashLog??(window.__XenRoomCrashLog=[]);
   history.push({at:new Date().toISOString(),room:this.props.room,name:String(error?.name||"Error"),message:String(error?.message||error).slice(0,600),stack:String(error?.stack||"").slice(0,4000)});
   if(history.length>12)history.splice(0,history.length-12)}catch{}
 }
 componentDidUpdate(prevProps){
  if(prevProps.room!==this.props.room&&this.state.failed)this.setState({failed:false,message:""});
 }
 render(){
  if(!this.state.failed)return this.props.children;
  const label=this.props.room==="TOPOLOGY"?"Nodal Center":this.props.room==="L3LAB"?"Material Forge":this.props.room==="RESONANCE"?"Live Room":String(this.props.room||"Current room");
  return u.jsxs("main",{className:"flex-1 p-6 relative",children:[
   u.jsxs("section",{role:"alert","data-xen-room-recovery":"true",className:"max-w-3xl mx-auto my-8 rounded-md border border-amber-500/70 bg-neutral-950 p-6 text-neutral-200 space-y-3",children:[
    u.jsx("h2",{className:"text-lg font-semibold text-amber-200",children:"Room error isolated"}),
    u.jsxs("p",{className:"text-sm",children:[label," could not finish loading or rendering. The shared navigation is still available."]}),
    u.jsx("p",{className:"text-xs text-neutral-400 break-words",children:this.state.message||"No error detail available."}),
    u.jsx("p",{className:"text-xs text-neutral-400",children:"No automatic reload or session reset was performed. A failed lazy module may require a manual reload after saving your work."}),
    u.jsxs("div",{className:"flex flex-wrap gap-3",children:[
     u.jsx("button",{type:"button",onClick:()=>this.props.onMain(),className:"px-4 py-2 border border-emerald-400/60 bg-emerald-950/40 rounded text-emerald-100",children:"Back to Live Room"}),
     u.jsx("button",{type:"button",onClick:()=>this.setState({failed:false,message:""}),className:"px-4 py-2 border border-neutral-500 rounded text-neutral-100",children:"Retry this room"})
    ]})
   ]})
  ]});
 }
}
function rue(e){return u.jsxs("div",{className:"min-h-screen bg-neutral-950 text-neutral-300 font-mono flex flex-col",children:[u.jsx("style",{children:Ore}),u.jsx(Nre,{...e.appHeaderProps}),u.jsx(__XenRoomErrorBoundary,{room:e.mainContentProps.room,onMain:e.appHeaderProps.onOpenResonance,children:u.jsx(nue,{...e.mainContentProps})})]})}function aue(e){return{appHeaderProps:e.appHeaderProps,mainContentProps:{room:e.room,setRoom:e.setRoom,mainRoomProps:e.mainRoomProps,topologyPanelProps:e.topologyPanelProps,xenpolarRoomProps:e.xenpolarRoomProps,irrlichtArenaPanelProps:e.irrlichtArenaPanelProps,resonanceStatusStripProps:e.resonanceStatusStripProps,recordingMarkerSideRailsProps:e.recordingMarkerSideRailsProps,resonanceStagePanelProps:e.resonanceStagePanelProps,resonanceControlCorePanelProps:e.resonanceControlCorePanelProps,resonanceSoundPalettePanelProps:e.resonanceSoundPalettePanelProps,resonanceParallelEffectsPanelProps:e.resonanceParallelEffectsPanelProps,resonanceGrooveBassPanelProps:e.resonanceGrooveBassPanelProps,recordingTakePanelProps:e.recordingTakePanelProps,resonanceBurstDiagnosticsPanelProps:e.resonanceBurstDiagnosticsPanelProps,performanceCrisisPanelProps:e.performanceCrisisPanelProps,auxiliaryRoomProps:e.auxiliaryRoomProps}}}function oue(e){return{appHeader:{room:e.room,recordingActive:e.recordingActive,logoMarkerPulses:e.logoMarkerPulses,recordingDurationLabel:e.recordingDurationLabel,xenpolarShortcutActive:e.xenpolarShortcutActive,onLogoClick:e.onLogoClick,onToggleRecordingFromHeader:e.onToggleRecordingFromHeader,onDiscardRecordingFromHeader:e.onDiscardRecordingFromHeader,setFamilyRequestedActive:e.setFamilyRequestedActive,setRoom:e.setRoom,setXenpolarView:e.setXenpolarView},resonanceStatusStrip:{particleSystemLabel:e.particleSystemLabel,particleDisplayModeLabel:e.particleDisplayModeLabel,cursorHudHzLabel:e.cursorHudHzLabel,gridTuningLabel:e.gridTuningLabel,gridModeLabel:e.gridModeLabel,gridBaseHzLabel:e.gridBaseHzLabel,keyboardWindowRangeLabel:e.keyboardWindowRangeLabel,keyboardWindowFirstHzLabel:e.keyboardWindowFirstHzLabel,keyboardWindowLastHzLabel:e.keyboardWindowLastHzLabel,hotkeyModeLabel:e.hotkeyModeLabel,materialLoopNameLabel:e.materialLoopNameLabel,rootFollowLoopNameLabel:e.rootFollowLoopNameLabel,drumPatternNameLabel:e.drumPatternNameLabel,bassPatternNameLabel:e.bassPatternNameLabel,onOpenMaterialLoopManager:e.onOpenMaterialLoopManager,onOpenRootFollowLoopManager:e.onOpenRootFollowLoopManager,onOpenDrumPatternManager:e.onOpenDrumPatternManager,onOpenBassPatternManager:e.onOpenBassPatternManager,onOpenGridTuningRack:e.onOpenGridTuningRack,materialLoopActive:e.materialLoopActive,rootFollowLoopActive:e.rootFollowLoopActive,materialLoopHotkeysActive:e.materialLoopHotkeysActive,rootFollowLoopHotkeysActive:e.rootFollowLoopHotkeysActive,octaveActive:e.octaveActive,sustainActive:e.sustainActive,swellActive:e.swellActive,dampActive:e.dampActive,expressionMode:e.expressionMode,echoActive:e.echoActive,drumActive:e.drumActive,bassActive:e.bassActive,gridActive:e.gridActive,onToggleEcho:e.onToggleEcho,driveActive:e.driveActive},recordingMarkerSideRails:{isRecording:e.isRecording,sideMarkerPulses:e.sideMarkerPulses,scrollbarInsetPx:e.scrollbarInsetPx,addSideMarker:e.addSideMarker,triggerSideMarkerPulse:e.triggerSideMarkerPulse}}}const wT="xensonar-level3lab-mode",RT="xensonar-level3lab-mode-session",aM="xensonar-level3lab-last-regular-mode",oH="xensonar-external-dock-view";function iH(){if(typeof window>"u")return"legacy";const e=window.sessionStorage.getItem(RT);if(e==="canonical"||e==="experimental"||e==="external")return e;const t=window.localStorage.getItem(wT);return t==="canonical"||t==="experimental"||t==="external"?t:"legacy"}function iue(){if(typeof window>"u")return null;const e=window.sessionStorage.getItem(aM);if(e==="canonical"||e==="experimental")return e;const t=window.localStorage.getItem(aM);return t==="canonical"||t==="experimental"?t:null}function sH(){return typeof window>"u"?"host":window.localStorage.getItem(oH)==="microto"?"microto":"host"}function CT(e){typeof window>"u"||(window.localStorage.setItem(wT,e),window.sessionStorage.setItem(RT,e),(e==="canonical"||e==="experimental")&&(window.localStorage.setItem(aM,e),window.sessionStorage.setItem(aM,e)))}function lH(e){typeof window>"u"||window.localStorage.setItem(oH,e)}function cH(e){const t=sH(),n=iue();CT(n??"legacy"),t==="microto"&&lH("host"),e("L3LAB")}function sue(e){return e==="L3LAB"&&iH()==="external"&&sH()==="microto"}function Jy(e){e.setFamilyRequestedActive?.(null),e.setRoom("RESONANCE")}function lue(e,t){return e==="XENPOLAR"||e==="GAME"||e==="MAIN"||t}function cue(e){return{room:e.room,recordingActive:e.recordingActive,logoMarkerPulses:e.logoMarkerPulses,recordingDurationLabel:e.recordingDurationLabel,xenpolarShortcutActive:e.xenpolarShortcutActive,xenpolarButtonActive:lue(e.room,e.xenpolarShortcutActive),onLogoClick:e.onLogoClick,onToggleRecordingFromHeader:e.onToggleRecordingFromHeader,onDiscardRecordingFromHeader:e.onDiscardRecordingFromHeader,onOpenResonance:()=>Jy({setRoom:e.setRoom,setFamilyRequestedActive:e.setFamilyRequestedActive}),onOpenTopology:()=>{e.setFamilyRequestedActive(null),window.dispatchEvent(new CustomEvent("xensonar:nodal-open-designer"))},onOpenMaterialschmiede:()=>cH(e.setRoom),onOpenXenpolar:()=>{e.setFamilyRequestedActive(null),e.setXenpolarView("launcher"),e.setRoom("XENPOLAR")},onOpenMultitrack:()=>{e.setFamilyRequestedActive(null),e.setRoom("MULTITRACK")},onOpenPsylab:()=>{e.setFamilyRequestedActive(null),e.setRoom("PSYLAB")}}}function uue(e){return{appHeaderProps:cue(e.appHeader),resonanceStatusStripProps:e.resonanceStatusStrip,recordingMarkerSideRailsProps:$ce(e.recordingMarkerSideRails)}}const __xenLiveRectCache=(()=>{const map=new WeakMap();let epoch=1;try{window.addEventListener("resize",()=>{epoch++},{passive:!0});window.addEventListener("scroll",()=>{epoch++},{passive:!0,capture:!0})}catch{}return function(el){if(!el||typeof el.getBoundingClientRect!=="function")return{left:0,top:0,width:1,height:1};if(typeof ResizeObserver==="undefined")return el.getBoundingClientRect();let rec=map.get(el);const now=Dw();if(rec&&rec.epoch===epoch&&rec.rect&&rec.rect.width>0&&rec.rect.height>0&&now-rec.at<1200)return rec.rect;const rect=el.getBoundingClientRect();if(!rec){rec={rect,epoch,at:now,ro:null};try{const ro=new ResizeObserver(()=>{rec.rect=null});ro.observe(el);rec.ro=ro}catch{}map.set(el,rec)}else{rec.rect=rect;rec.epoch=epoch;rec.at=now}return rect}})();function __xenGetCachedRect(el){return __xenLiveRectCache(el)}function j4(e,t,n){const r=__xenGetCachedRect(e.currentTarget),a=t/r.width,o=n/r.height;return{x:(e.clientX-r.left)*a,y:(e.clientY-r.top)*o}}function __xenMainRootFromGridLine(line){
 const frequency=Number(line?.freq);
 return Number.isFinite(frequency)&&frequency>=10&&frequency<=10000 ? frequency*2 : null;
}
/* ROOM5-02: thresholds of the Main Room grid handles (the blue triangles at the left edge) in ONE place, shared with Room V.
   Triangle zone = the first 30 px of a line, reach = 12 px around a line, drag = 1 offset unit per 25 px (up raises). */
/* GRID-DRAG-SEL: the step whose triangle is being dragged (Live Room and Room V); while it is set, the selection highlight belongs to that triangle, not to the one nearest to the pointer */
const __XenGridHandles=Object.freeze({zone:30,reach:12,perPixel:25,drag:{step:null},
 hit(rows,yOf,x,y){if(x<0||x>=30)return null;let best=null,bd=12;for(const row of rows){if(row.stepIndex===undefined)continue;const d=Math.abs(yOf(row.freq)-y);if(d<bd){bd=d;best=row}}return best},
 near(rows,yOf,x,y){return x>=0&&x<30&&rows.some(row=>row.stepIndex!==undefined&&Math.abs(yOf(row.freq)-y)<12)},
 dragOffset(baseOffset,startY,y){return baseOffset+-(y-startY)/25}});
function __xenMainRootHit(e,event){
 const {x,y}=j4(event,e.gameWidth,e.gameHeight);
 return __XenGridHandles.hit(e.getVisibleGridLines(),e.yFromFreq,x,y);
}
/* RFL-SOFT: leaving the playfield only closes the Root-Follow gate after a grace time; coming back inside before it ends cancels it (no stop, no restart of the loop). The grace is a function so that probe builds can override it. */
let __xenRflLeaveTimer=0;
function __xenRflPlayfieldLeave(set){if(__xenRflLeaveTimer){clearTimeout(__xenRflLeaveTimer);__xenRflLeaveTimer=0}const g=__xenRflLeaveGraceMs();if(!(g>0)){set(!1);return}__xenRflLeaveTimer=setTimeout(()=>{__xenRflLeaveTimer=0;set(!1)},g)}
function __xenRflPlayfieldEnter(set){if(__xenRflLeaveTimer){clearTimeout(__xenRflLeaveTimer);__xenRflLeaveTimer=0}set(!0)}
function due(e){const pointer=__resonancePointerMotionFor(e);const syncBall=(target,lx,ly)=>{const fn=target?.__xenSyncGpuBall;if(!fn)return;const sy=typeof YCe==="function"&&typeof lZ!=="undefined"?YCe(ly,e.nexusParamsRef.current,e.gameHeight,lZ):ly;fn(lx,sy,e.gameWidth,e.gameHeight)};return{nexusActive:e.nexusActive,resonanceInputIndicator:e.resonanceInputIndicator,nexusCanvasRef:e.nexusCanvasRef,gameWidth:e.gameWidth,gameHeight:e.gameHeight,installationSharedFieldActive:e.installationSharedFieldActive,installationSharedFieldController:e.installationSharedFieldController,onTogglePower:()=>{window.__xnoIdlePrototype?.setPower(true);void __f447TogglePower(e).catch(error=>{window.__xnoIdlePrototype?.setPower(false);hr("audio","nexus-power-start",error)})},onCanvasContextMenu:t=>{t.preventDefault();/* UI-HOLD-INTERVAL-01 */const rcAct=__xenRightClickAction(e.nexusParamsRef.current);if(rcAct==="interval"){__XenHoldInterval.toggle();return}if(rcAct==="echo"){e.updateNParams({echoOn:!e.nexusParamsRef.current.echoOn});return}const hit=__xenMainRootHit(e,t);if(hit){const reference=__xenMainRootFromGridLine(hit);if(reference!==null&&Math.abs(reference-e.nexusParamsRef.current.gridBase)>1e-7)e.updateNParams({gridBase:reference});return;}const{y:r}=j4(t,e.gameWidth,e.gameHeight);const snappedY=YCe(r,__xenRightClickSnapParams(e.nexusParamsRef.current),e.gameHeight,lZ);const reference=__xenMainRootFromGridLine({freq:Qa(snappedY)});if(reference!==null&&Math.abs(reference-e.nexusParamsRef.current.gridBase)>1e-7)e.updateNParams({gridBase:reference})},onCanvasMouseMove:t=>{__xenRflPlayfieldEnter(e.setPlayfieldCursorInside),e.audioCtx&&e.audioCtx.state!=="running"&&e.audioCtx.resume();const{x:n,y:r}=j4(t,e.gameWidth,e.gameHeight);/* HOLD-GLISS-01: while a Keyboard/Enter Hold is held, a mouse drag drives the Avalanche morph of the held note AND, in parallel, the ball (focus cursor: Wave Starter, its glissando, the root) exactly as without a Hold. Before, the morph consumed the move and the ball froze on its line. Grid tuning handles and the bass grid pointer are left out during the morph, so a drag never grabs a grid line on its way. */if(__XenAvalanche.move(t,e)){e.updateFocusCursor(n,r,"mouse");syncBall(t.currentTarget,n,r);pointer.move(n,r);return}__XenAvalanche.hoverX(n,e);const gridTuningHandle=n>=0&&n<30&&__XenGridHandles.near(e.getVisibleGridLines(),e.yFromFreq,n,r);const bassGridTuningHandle=e.nexusActive&&n>=e.gameWidth-30&&n<=e.gameWidth&&__XenBassGrid.visualRows().some(o=>Math.abs(e.yFromFreq(o.freq)-r)<12);const nextCursor=(gridTuningHandle||bassGridTuningHandle||e.activeGridDragStepRef.current!==null||(e.nexusActive&&__XenBassGridPointer.isActive()))?'ns-resize':'';if(t.currentTarget.style.cursor!==nextCursor)t.currentTarget.style.cursor=nextCursor;if(__XenBassGridPointer.move(r))return;e.updateFocusCursor(n,r,"mouse");if(e.activeGridDragStepRef.current!==null&&e.activeGridDragStartYRef.current!==null){e.activeGridDragMovedRef.current=!0;e.setManualGridStepOffset(e.activeGridDragStepRef.current,__XenGridHandles.dragOffset(e.activeGridDragBaseOffsetRef.current,e.activeGridDragStartYRef.current,r))}syncBall(t.currentTarget,n,r);pointer.move(n,r)},onCanvasMouseDown:t=>{if(__xenRflPlayfieldEnter(e.setPlayfieldCursorInside),t.button!==0)return;t.preventDefault();const{x:n,y:r}=j4(t,e.gameWidth,e.gameHeight);const gridHit=n<30&&e.getVisibleGridLines().some(a=>a.stepIndex!==void 0&&Math.abs(e.yFromFreq(a.freq)-r)<12);
const bassHit=e.nexusActive&&n>=e.gameWidth-30&&__XenBassGrid.visualRows().some(a=>Math.abs(e.yFromFreq(a.freq)-r)<12);/* ROOM5-09: while a Hold gesture is held (Keyboard / Enter), the press used to be swallowed by the morph gesture and never reached the Wave Starter. It now does both: the morph drag starts as before and the click launches the Wave Starter like without a held note. */
if(e.activeGridDragStepRef.current===null&&!gridHit&&!bassHit&&__XenAvalanche.begin(t,e)){pointer.cancel();}
if(__XenBassGridPointer.begin(n,r,e.gameWidth,e.yFromFreq)){document.activeElement?.blur();return}e.updateFocusCursor(n,r,"mouse");pointer.cancel();e.nexusRefs.current.cursorX=n;const cursorAtClick={x:n,y:e.commitResonanceCursorY(r,{primeSource:"resonance"})};if(n<30){const a=__XenGridHandles.hit(e.getVisibleGridLines(),e.yFromFreq,n,r);if(a){/* ROOM5-09: the same nearest-handle rule as the hover highlight and the right click */e.activeGridDragStepRef.current=a.stepIndex,__XenGridHandles.drag.step=a.stepIndex,e.activeGridDragStartYRef.current=r,e.activeGridDragBaseOffsetRef.current=e.nexusParamsRef.current.manualGridStepOffsets[a.stepIndex]??0,e.activeGridDragMovedRef.current=!1,window.addEventListener("mouseup",()=>{e.activeGridDragStepRef.current=null;__XenGridHandles.drag.step=null;e.activeGridDragStartYRef.current=null},{once:!0});document.activeElement?.blur();return}}if(e.audioCtx?.state==="running"){__xenPsyLabKeyCtx.pointer=true;try{e.spawnNexusRipple(void 0,cursorAtClick)}finally{__xenPsyLabKeyCtx.pointer=false}}else e.ensureAudioReady().then(()=>{__xenPsyLabKeyCtx.pointer=true;try{e.spawnNexusRipple(void 0,cursorAtClick)}finally{__xenPsyLabKeyCtx.pointer=false}}).catch(a=>hr("audio","stage-canvas-ripple-audio-ready",a));t.currentTarget?.__xenSyncGpuBall?.(cursorAtClick.x,cursorAtClick.y,e.gameWidth,e.gameHeight);document.activeElement?.blur()},onCanvasMouseUp:()=>{if(__XenAvalanche.dragging()){__XenAvalanche.end();return;}if(__XenBassGridPointer.finish())return;e.activeGridDragStepRef.current!==null&&(e.activeGridDragMovedRef.current||e.toggleManualGridStepMute(e.activeGridDragStepRef.current),e.activeGridDragStepRef.current=null,__XenGridHandles.drag.step=null,e.activeGridDragStartYRef.current=null)},onCanvasMouseLeave:t=>{t.currentTarget.style.cursor='';if(__XenAvalanche.dragging()){pointer.cancel();return;}pointer.flush();__xenRflPlayfieldLeave(e.setPlayfieldCursorInside),e.activeGridDragStepRef.current=null,__XenGridHandles.drag.step=null,e.activeGridDragStartYRef.current=null}}}function mue(e){return{resonanceStagePanelProps:due(e.stage),resonanceControlCorePanelProps:Yce(e.controlCore),resonanceSoundPalettePanelProps:Jce(e.soundPalette),resonanceParallelEffectsPanelProps:e.parallelEffects,resonanceGrooveBassPanelProps:Zce(e.grooveBass),recordingTakePanelProps:e.recordingTake,resonanceBurstDiagnosticsPanelProps:e.burstDiagnostics}}function pue(e){const t=uue(e.chrome),n=mue(e.resonancePanels);return{...t,...n}}function hue(e){return{commonsRoomProps:{onBack:e.onBackToHauptraum},level3LabRoomProps:{onBack:e.onBackToHauptraum,packageStationKeepAlive:!0,externalAudioUploadFile:e.externalAudioUploadFile??null,externalAudioUploadOrigin:e.externalAudioUploadOrigin??null,entryScrollIntent:e.entryScrollIntent??null,onExternalAudioUploadConsumed:e.onExternalAudioUploadConsumed,onEntryScrollIntentConsumed:e.onEntryScrollIntentConsumed}}}function fue(e){return{onEnterResonance:()=>Jy({setRoom:e.setRoom,setFamilyRequestedActive:e.setFamilyRequestedActive}),requestedActive:e.familyRequestedActive,sharedFieldController:e.installationSharedFieldController}}function gue(e,t,n){if(e==="arena"){n("launcher"),t("GAME");return}e==="xenpolar3"&&lH("microto"),t("XENPOLAR"),n(e)}function bue(e){return{view:e.xenpolarView,onBackToLauncher:()=>e.setXenpolarView("launcher"),onOpen:t=>gue(t,e.setRoom,e.setXenpolarView),requestedFamilyActive:e.familyRequestedActive,sharedFieldController:e.installationSharedFieldController,onFamilyRequestConsumed:()=>e.setFamilyRequestedActive(null),onEnterResonance:()=>Jy({setRoom:e.setRoom,setFamilyRequestedActive:e.setFamilyRequestedActive}),onOpenMaterialschmiede:()=>cH(e.setRoom),resonanzwandererStatus:e.resonanzwandererStatus,resonanzwandererBusy:e.resonanzwandererBusy,resonanzwandererCanExport:e.resonanzwandererCanExport,onResonanzwandererExportToXensonar:()=>{e.onResonanzwandererExportToXensonar()},onResonanzwandererExportToSpectralForge:()=>{e.onResonanzwandererExportToSpectralForge()},onResonanzwandererExportToSyntheticForge:()=>{e.onResonanzwandererExportToSyntheticForge()}}}function yue(e){return{gameActive:e.gameActive,gameHud:e.gameHud,gameCanvasRef:e.gameCanvasRef,arenaSeedStatus:e.arenaSeedStatus,onBackToLauncher:()=>{e.setXenpolarView("launcher"),e.setRoom("XENPOLAR")},onArenaSeedExport:e.handleArenaSeedExport,onStartRun:e.startGameRun,gameWidth:e.gameWidth,gameHeight:e.gameHeight}}function Sue(e){return{mode:e.mode,onModeChange:e.onModeChange,installationSoundEnabled:e.installationSoundEnabled,onToggleInstallationSound:e.onToggleInstallationSound,myzelEnabled:e.myzelEnabled,onToggleMyzel:e.onToggleMyzel,onResetLayout:e.onResetLayout,getMyzelEffectNodes:e.getMyzelEffectNodes,onSetMyzelEffect:e.onSetMyzelEffect,systemState:e.systemState,rootHz:e.rootHz,statusLine:e.statusLine,canvasRef:e.canvasRef,onCanvasMouseDown:e.onCanvasMouseDown,onCanvasMouseMove:e.onCanvasMouseMove,onCanvasMouseUp:e.onCanvasMouseUp,onCanvasMouseLeave:t=>{e.onCanvasMouseUp(t);e.onCanvasMouseLeave?.(t)},onCanvasContextMenu:e.onCanvasContextMenu,tParams:e.tParams,onTParamChange:(t,n)=>e.setTParams(r=>({...r,[t]:n})),postFxGroup:e.postFxGroup,onPostFxGroupChange:e.onPostFxGroupChange,postFxEnabled:e.postFxEnabled,onTogglePostFxEnabled:()=>e.setPostFxEnabled(t=>!t),followForgeHandoff:e.followForgeHandoff,onFollowForgeHandoffChange:e.onFollowForgeHandoffChange,postFxDepth:e.postFxDepth,onPostFxDepthChange:e.onPostFxDepthChange,postFxParallel:e.postFxParallel,onPostFxParallelChange:e.onPostFxParallelChange,activeGroupSummary:e.activeGroupSummary,activeGroupReceivesFrom:e.activeGroupReceivesFrom,activeGroupKeepsStableBy:e.activeGroupKeepsStableBy,handoffSummary:e.handoffSummary,handoffBalanceCarrier:e.handoffBalanceCarrier,myzelPattern:e.myzelPattern,onMyzelPatternChange:e.onMyzelPatternChange,myzelBallMode:e.myzelBallMode,onMyzelBallModeChange:e.onMyzelBallModeChange,myzelNodeMode:e.myzelNodeMode,onMyzelNodeModeChange:e.onMyzelNodeModeChange,myzelStep16ths:e.myzelStep16ths,onMyzelStep16thsChange:e.onMyzelStep16thsChange,myzelDriveEnabled:e.myzelDriveEnabled,onToggleMyzelDriveEnabled:()=>e.setMyzelDriveEnabled(t=>!t),room3BodyEnabled:e.room3BodyEnabled,onToggleRoom3BodyEnabled:()=>e.setRoom3BodyEnabled(t=>!t),onResetEnhancerMix:()=>{e.setMyzelInterpreterMix({hybridBlend:.64,weaveBlend:.58,constellationBlend:.74,driveAmount:.22,driveResponse:.68}),e.setMyzelCentralColorMixer({enabled:!0,volume:.72,carrier:.78,sub:.55,formant:.7,overtone:.62,drive:.58,air:.5}),e.setMyzelDriveEnabled(!0),e.setRoom3BodyControls(e.defaultRoom3BodyControls),e.setRoom3BodyEnabled(!0)},myzelInterpreterMix:e.myzelInterpreterMix,onMyzelInterpreterMixChange:(t,n)=>e.setMyzelInterpreterMix(r=>({...r,[t]:n})),myzelCentralColorMixer:e.myzelCentralColorMixer,onMyzelCentralColorMixerChange:(t,n)=>e.setMyzelCentralColorMixer(r=>({...r,[t]:n})),nodalDeviceMatrix:e.nodalDeviceMatrix,onNodalDeviceEnabledChange:e.onNodalDeviceEnabledChange,onNodalDeviceAmountChange:e.onNodalDeviceAmountChange,onNodalDeviceTargetChange:e.onNodalDeviceTargetChange,room3BodyControls:e.room3BodyControls,onRoom3BodyControlsChange:(t,n)=>e.setRoom3BodyControls(r=>({...r,[t]:n})),installationMix:e.installationMix,onInstallationMixChange:(t,n)=>e.setMyzelInstallationMix(r=>({...r,[t]:n})),room3MaterialLabel:e.room3MaterialLabel,installationFieldConfig:e.installationFieldConfig,particleSoundsMuted:e.particleSoundsMuted,onToggleInstallNomadAttractor:e.onToggleInstallNomadAttractor,onToggleInstallResidents:e.onToggleInstallResidents,onSetInstallResidentVolume:e.onSetInstallResidentVolume,onSetInstallResidentSystem:e.onSetInstallResidentSystem,onSetInstallResidentMode:e.onSetInstallResidentMode,onToggleInstallResidentWaveExcitation:e.onToggleInstallResidentWaveExcitation,onToggleInstallResidentBallCoupling:e.onToggleInstallResidentBallCoupling,onSetParticleSoundMode:e.onSetParticleSoundMode,onSetInstallationResidentSound:e.onSetInstallationResidentSound,onSetInstallationResidentElasticPitch:e.onSetInstallationResidentElasticPitch,customResidentSoundPreset:e.customResidentSoundPreset,customResidentElasticPitch:e.customResidentElasticPitch,onSetCustomResidentSound:e.onSetCustomResidentSound,onSetCustomResidentElasticPitch:e.onSetCustomResidentElasticPitch,onPreviewPendingCustomResident:e.onPreviewPendingCustomResident,selectedResidentLabel:e.selectedResidentLabel,selectedResidentFrequencyHz:e.selectedResidentFrequencyHz,residentRootHz:e.residentRootHz,residentAddFrequencyHz:e.residentAddFrequencyHz,onResidentAddFrequencySliderChange:e.onResidentAddFrequencySliderChange,onAddResident:e.onAddResident,residentConstellationName:e.residentConstellationName,onResidentConstellationNameChange:e.onResidentConstellationNameChange,savedResidentConstellations:e.savedResidentConstellations,onSaveResidentConstellation:e.onSaveResidentConstellation,onLoadResidentConstellation:e.onLoadResidentConstellation,onDeleteResidentConstellation:e.onDeleteResidentConstellation,selectedResidentSystemReading:null,onOpenClassicField:e.onOpenClassicField,onOpenRefactorField:e.onOpenRefactorField}}function vue(e){return{mainRoomProps:fue(e.mainRoom),xenpolarRoomProps:bue(e.xenpolarRoom),irrlichtArenaPanelProps:yue(e.irrlichtArenaPanel),auxiliaryRoomProps:hue(e.auxiliaryRooms)}}function Aue(e){const{snapshot:t,room3BodyEnabled:n,materialLabel:r,primedY:a,primedSource:o,freqFromY:i}=e;return`Mycelium: ${t.activeNodeLabel??"-"} · Energy ${t.maxEnergy.toFixed(2)} · Drift ${t.myceliumBallSpeed.toFixed(2)} · constellation ${t.constellationRatios.map(s=>s.toFixed(2)).join("/")} · pull ${t.constellationTension.toFixed(2)} · Flux ${t.constellationFlux.toFixed(2)} · body ${n?r:"Bypass"} · Prime ${a!==null?`${Math.round(i(a))}Hz/${o}`:"-"}`}const ay={coupling:.72,material:.58,air:.34,roughness:.42,resonance:.64},zr=(e,t,n)=>Math.min(n,Math.max(t,e)),xue=(e,t,n)=>e+(t-e)*n,uH=(e,t,n)=>{const r=zr(e*.54+n*.26+t*.2,0,1);return r<.22?"Membran":r<.42?"Holz":r<.62?"Tube":r<.8?"Metal":"Glass"},dH=(e,t,n)=>{const r=zr(e.constellationTension??e.tensionField??0,0,1),a=zr(e.constellationFlux??0,0,1),o=zr(e.constellationBrightness??.5,0,1),i=zr(n.material,0,1),s=zr(n.resonance,0,1),l=zr(e.coherence??0,0,1),c=zr(t.density,0,1),d=zr(t.roughness,0,1),p=zr(t.air,0,1),f=zr(.16+r*.24+a*.32+i*.18+d*.12,0,1),b=zr(.08+p*.5+a*.18+(1-c)*.1,0,1),g=zr(xue(.22,.88,1-s*.74-o*.1+c*.08),.12,.96),y=zr(.02+r*.22+d*.28+i*.16,0,.74),x=zr(.06+f*.32+d*.24,.04,.82),A=zr(.04+i*.2+o*.16+d*.18,.03,.76),M=zr(1-(t.drift*.52+(1-l)*.34+y*.18),.08,1),v=zr(n.coupling*.54+s*.22+a*.14+r*.1,0,1),w=zr(s*.58+o*.18+c*.14+l*.1,0,1),R={fundamental:zr(.52+c*.24+l*.14-p*.12,.25,1.2),formant:zr(.42+w*.42+o*.14,.18,1.15),shimmer:zr(.2+o*.46+p*.3+a*.1,.1,1.25),roughness:zr(.1+d*.58+y*.24,.06,1.2)};return{materialLabel:uH(i,r,o),exciterHardness:f,exciterNoise:b,damping:g,inharmonicity:y,air:p,saturationPre:x,saturationPost:A,driftCoherence:M,bodyMix:v,resonanceFocus:w,partialGroups:R}};function Mue(e){return{topologyStatusLine:Aue({snapshot:e.snapshot,room3BodyEnabled:e.room3BodyEnabled,materialLabel:e.materialLabel,primedY:e.primedY,primedSource:e.primedSource,freqFromY:e.freqFromY}),room3MaterialLabel:uH(e.room3BodyMaterial,e.constellationTension,e.constellationBrightness),handoffSummary:e.selectedLoopHandoffProfile?e.summarizeHandoffProfile(e.selectedLoopHandoffProfile):"No active Forge material with a handoff profile selected yet.",handoffBalanceCarrier:(()=>{const t=e.selectedLoopMaterial?.balanceCarrier??e.selectedLoopHandoffProfile?.balanceCarrier??null;return typeof t=="number"?t.toFixed(2):null})()}}function wue(e){return{openClassicField:()=>{e.setFamilyRequestedActive(null),e.setRoom("RESONANCE")},openRefactorField:()=>{e.setFamilyRequestedActive("melodieQuest"),e.setRoom("XENPOLAR")}}}function Rue(e){const t=Mue(e.displayState),n=wue(e.navigationActions);return Sue({...e.panel,statusLine:t.topologyStatusLine,room3MaterialLabel:t.room3MaterialLabel,handoffSummary:t.handoffSummary,handoffBalanceCarrier:t.handoffBalanceCarrier,onOpenClassicField:n.openClassicField,onOpenRefactorField:n.openRefactorField})}function Cue(e){const t=Rue(e.topology),n=vue(e.viewport);return{topologyPanelProps:t,...n}}function kue(e){return{topology:{displayState:{snapshot:e.topologySnapshot,room3BodyEnabled:e.room3BodyEnabled,materialLabel:e.room3MaterialLabel,primedY:e.primedY,primedSource:e.primedSource,freqFromY:e.freqFromY,room3BodyMaterial:e.room3BodyMaterial,constellationTension:e.topologySnapshot.constellationTension??0,constellationBrightness:e.topologySnapshot.constellationBrightness??.5,selectedLoopHandoffProfile:e.selectedLoopHandoffProfile,selectedLoopMaterial:e.selectedLoopMaterial,summarizeHandoffProfile:e.summarizeHandoffProfile},navigationActions:{setFamilyRequestedActive:e.setFamilyRequestedActive,setRoom:e.setRoom},panel:{mode:e.myzelTopologyMode,onModeChange:e.setMyzelModeAndPower,installationSoundEnabled:e.installationSoundEnabled,onToggleInstallationSound:e.onToggleInstallationSound,myzelEnabled:e.myzelEnabled,onToggleMyzel:e.toggleMyzelEnabled,onResetLayout:e.resetMyzelTopologyNodes,getMyzelEffectNodes:e.getMyzelEffectNodes,onSetMyzelEffect:e.onSetMyzelEffect,systemState:e.systemState,rootHz:e.activeMyzelRootHz,canvasRef:e.topologyCanvasRef,onCanvasMouseDown:e.handleTopologyCanvasMouseDown,onCanvasMouseMove:e.handleTopologyCanvasMouseMove,onCanvasMouseUp:e.handleTopologyCanvasMouseUp,onCanvasContextMenu:e.handleTopologyCanvasContextMenu,tParams:e.tParams,setTParams:e.setTParams,postFxGroup:e.myzelPostFxGroup,onPostFxGroupChange:e.setMyzelPostFxGroup,postFxEnabled:e.myzelPostFxEnabled,setPostFxEnabled:e.setMyzelPostFxEnabled,followForgeHandoff:e.myzelFollowForgeHandoff,onFollowForgeHandoffChange:e.setMyzelFollowForgeHandoff,postFxDepth:e.myzelPostFxDepth,onPostFxDepthChange:e.setMyzelPostFxDepth,postFxParallel:e.myzelPostFxParallel,onPostFxParallelChange:e.setMyzelPostFxParallel,activeGroupSummary:e.activeMyzelPostFxGroupSummary,activeGroupReceivesFrom:e.activeMyzelPostFxGroupReceivesFrom,activeGroupKeepsStableBy:e.activeMyzelPostFxGroupKeepsStableBy,myzelPattern:e.myzelPattern,onMyzelPatternChange:e.setMyzelPattern,myzelBallMode:e.myzelBallMode,onMyzelBallModeChange:e.setMyzelBallMode,myzelNodeMode:e.myzelNodeMode,onMyzelNodeModeChange:e.setMyzelNodeMode,myzelStep16ths:e.myzelStep16ths,onMyzelStep16thsChange:e.setMyzelStep16ths,myzelDriveEnabled:e.myzelDriveEnabled,setMyzelDriveEnabled:e.setMyzelDriveEnabled,room3BodyEnabled:e.room3BodyEnabledState,setRoom3BodyEnabled:e.setRoom3BodyEnabled,setMyzelInterpreterMix:e.setMyzelInterpreterMix,setMyzelCentralColorMixer:e.setMyzelCentralColorMixer,nodalDeviceMatrix:e.nodalDeviceMatrix,onNodalDeviceEnabledChange:e.onNodalDeviceEnabledChange,onNodalDeviceAmountChange:e.onNodalDeviceAmountChange,onNodalDeviceTargetChange:e.onNodalDeviceTargetChange,setRoom3BodyControls:e.setRoom3BodyControls,defaultRoom3BodyControls:ay,myzelInterpreterMix:e.myzelInterpreterMix,myzelCentralColorMixer:e.myzelCentralColorMixer,room3BodyControls:e.room3BodyControls,setMyzelInstallationMix:e.setMyzelInstallationMix,installationMix:e.myzelInstallationMix,installationFieldConfig:e.installationFieldConfig,particleSoundsMuted:e.particleSoundsMuted,onToggleInstallNomadAttractor:e.toggleInstallNomadAttractor,onToggleInstallResidents:e.toggleInstallResidents,onSetInstallResidentVolume:e.setInstallResidentVolumeLevel,onSetInstallResidentSystem:e.setInstallResidentSystemValue,onSetInstallResidentMode:e.setInstallResidentModeValue,onToggleInstallResidentWaveExcitation:e.toggleInstallResidentWaveExcitation,onToggleInstallResidentBallCoupling:e.toggleInstallResidentBallCoupling,onSetParticleSoundMode:e.setInstallParticleSoundMode,onSetInstallationResidentSound:e.setInstallResidentSoundPreset,onSetInstallationResidentElasticPitch:e.setInstallResidentElasticPitch,customResidentSoundPreset:e.customResidentSoundPreset,customResidentElasticPitch:e.customResidentElasticPitch,onSetCustomResidentSound:e.setCustomResidentSoundPreset,onSetCustomResidentElasticPitch:e.setCustomResidentElasticPitch,onPreviewPendingCustomResident:e.previewPendingCustomResident,selectedResidentLabel:e.selectedResidentLabel,selectedResidentFrequencyHz:e.selectedResidentFrequencyHz,residentRootHz:e.residentBaseHz,residentAddFrequencyHz:e.residentAddFrequencyHz,onResidentAddFrequencySliderChange:e.setResidentAddFrequencySlider,onAddResident:e.addInstallationResident,residentConstellationName:e.residentConstellationName,onResidentConstellationNameChange:e.setResidentConstellationName,savedResidentConstellations:e.savedResidentConstellations,onSaveResidentConstellation:e.saveCurrentResidentConstellation,onLoadResidentConstellation:e.loadResidentConstellation,onDeleteResidentConstellation:e.deleteResidentConstellation}},viewport:{mainRoom:{familyRequestedActive:e.familyRequestedActive,installationSharedFieldController:e.installationSharedFieldController,setFamilyRequestedActive:e.setFamilyRequestedActive,setRoom:e.setRoom},xenpolarRoom:{xenpolarView:e.xenpolarView,setRoom:e.setRoom,setXenpolarView:e.setXenpolarView,resonanzwandererStatus:e.resonanzwandererStatus,resonanzwandererBusy:e.resonanzwandererBusy,resonanzwandererCanExport:e.resonanzwandererCanExport,onResonanzwandererExportToXensonar:e.handleResonanzwandererExportToXensonar,onResonanzwandererExportToSpectralForge:e.handleResonanzwandererExportToSpectralForge,onResonanzwandererExportToSyntheticForge:e.handleResonanzwandererExportToSyntheticForge,familyRequestedActive:e.familyRequestedActive,installationSharedFieldController:e.installationSharedFieldController,setFamilyRequestedActive:e.setFamilyRequestedActive},irrlichtArenaPanel:{gameActive:e.gameActive,gameHud:e.gameHud,gameCanvasRef:e.gameCanvasRef,arenaSeedStatus:e.arenaSeedStatus,handleArenaSeedExport:e.handleArenaSeedExport,startGameRun:e.startGameRun,setRoom:e.setRoom,setXenpolarView:e.setXenpolarView,gameWidth:vr,gameHeight:ir},auxiliaryRooms:{onBackToHauptraum:e.returnToXensonarHauptraum,externalAudioUploadFile:e.externalAudioUploadFile??null,externalAudioUploadOrigin:e.externalAudioUploadOrigin??null,entryScrollIntent:e.entryScrollIntent??null,onExternalAudioUploadConsumed:e.onExternalAudioUploadConsumed,onEntryScrollIntentConsumed:e.onEntryScrollIntentConsumed}}}}function Pue(e){return{installationSoundEnabled:e.installationSoundEnabled,onToggleInstallationSound:e.onToggleInstallationSound,topologySnapshot:e.topologySnapshot,room3BodyEnabled:e.room3BodyEnabled,room3MaterialLabel:e.room3MaterialLabel,primedY:e.primedY,primedSource:e.primedSource,freqFromY:e.freqFromY,room3BodyMaterial:e.room3BodyMaterial,selectedLoopHandoffProfile:e.selectedLoopHandoffProfile,selectedLoopMaterial:e.selectedLoopMaterial,summarizeHandoffProfile:e.summarizeHandoffProfile,setFamilyRequestedActive:e.setFamilyRequestedActive,setRoom:e.setRoom,myzelTopologyMode:e.myzelTopologyMode,setMyzelModeAndPower:e.setMyzelModeAndPower,myzelEnabled:e.myzelEnabled,toggleMyzelEnabled:e.toggleMyzelEnabled,resetMyzelTopologyNodes:e.resetMyzelTopologyNodes,getMyzelEffectNodes:e.getMyzelEffectNodes,onSetMyzelEffect:e.onSetMyzelEffect,systemState:e.systemState,activeMyzelRootHz:e.activeMyzelRootHz,topologyCanvasRef:e.topologyCanvasRef,handleTopologyCanvasMouseDown:e.handleTopologyCanvasMouseDown,handleTopologyCanvasMouseMove:e.handleTopologyCanvasMouseMove,handleTopologyCanvasMouseUp:e.handleTopologyCanvasMouseUp,handleTopologyCanvasContextMenu:e.handleTopologyCanvasContextMenu,tParams:e.tParams,setTParams:e.setTParams,myzelPostFxGroup:e.myzelPostFxGroup,setMyzelPostFxGroup:e.setMyzelPostFxGroup,myzelPostFxEnabled:e.myzelPostFxEnabled,setMyzelPostFxEnabled:e.setMyzelPostFxEnabled,myzelFollowForgeHandoff:e.myzelFollowForgeHandoff,setMyzelFollowForgeHandoff:e.setMyzelFollowForgeHandoff,myzelPostFxDepth:e.myzelPostFxDepth,setMyzelPostFxDepth:e.setMyzelPostFxDepth,myzelPostFxParallel:e.myzelPostFxParallel,setMyzelPostFxParallel:e.setMyzelPostFxParallel,activeMyzelPostFxGroupSummary:e.activeMyzelPostFxGroupSummary,activeMyzelPostFxGroupReceivesFrom:e.activeMyzelPostFxGroupReceivesFrom,activeMyzelPostFxGroupKeepsStableBy:e.activeMyzelPostFxGroupKeepsStableBy,myzelPattern:e.myzelPattern,setMyzelPattern:e.setMyzelPattern,myzelBallMode:e.myzelBallMode,setMyzelBallMode:e.setMyzelBallMode,myzelNodeMode:e.myzelNodeMode,setMyzelNodeMode:e.setMyzelNodeMode,myzelStep16ths:e.myzelStep16ths,setMyzelStep16ths:e.setMyzelStep16ths,myzelDriveEnabled:e.myzelDriveEnabled,setMyzelDriveEnabled:e.setMyzelDriveEnabled,room3BodyEnabledState:e.room3BodyEnabledState,setRoom3BodyEnabled:e.setRoom3BodyEnabled,setMyzelInterpreterMix:e.setMyzelInterpreterMix,setMyzelCentralColorMixer:e.setMyzelCentralColorMixer,nodalDeviceMatrix:e.nodalDeviceMatrix,onNodalDeviceEnabledChange:e.onNodalDeviceEnabledChange,onNodalDeviceAmountChange:e.onNodalDeviceAmountChange,onNodalDeviceTargetChange:e.onNodalDeviceTargetChange,setRoom3BodyControls:e.setRoom3BodyControls,myzelInterpreterMix:e.myzelInterpreterMix,myzelCentralColorMixer:e.myzelCentralColorMixer,room3BodyControls:e.room3BodyControls,setMyzelInstallationMix:e.setMyzelInstallationMix,myzelInstallationMix:e.myzelInstallationMix,installationFieldConfig:e.installationFieldConfig,particleSoundsMuted:e.particleSoundsMuted,toggleInstallNomadAttractor:e.toggleInstallNomadAttractor,toggleInstallResidents:e.toggleInstallResidents,setInstallResidentVolumeLevel:e.setInstallResidentVolumeLevel,setInstallResidentSystemValue:e.setInstallResidentSystemValue,setInstallResidentModeValue:e.setInstallResidentModeValue,toggleInstallResidentWaveExcitation:e.toggleInstallResidentWaveExcitation,toggleInstallResidentBallCoupling:e.toggleInstallResidentBallCoupling,setInstallParticleSoundMode:e.setInstallParticleSoundMode,setInstallResidentSoundPreset:e.setInstallResidentSoundPreset,setInstallResidentElasticPitch:e.setInstallResidentElasticPitch,customResidentSoundPreset:e.customResidentSoundPreset,customResidentElasticPitch:e.customResidentElasticPitch,setCustomResidentSoundPreset:e.setCustomResidentSoundPreset,setCustomResidentElasticPitch:e.setCustomResidentElasticPitch,previewPendingCustomResident:e.previewPendingCustomResident,selectedResidentLabel:e.selectedResidentLabel,selectedResidentFrequencyHz:e.selectedResidentFrequencyHz,residentBaseHz:e.residentBaseHz,residentAddFrequencyHz:e.residentAddFrequencyHz,setResidentAddFrequencySlider:e.setResidentAddFrequencySlider,addInstallationResident:e.addInstallationResident,residentConstellationName:e.residentConstellationName,setResidentConstellationName:e.setResidentConstellationName,savedResidentConstellations:e.savedResidentConstellations,saveCurrentResidentConstellation:e.saveCurrentResidentConstellation,loadResidentConstellation:e.loadResidentConstellation,deleteResidentConstellation:e.deleteResidentConstellation,familyRequestedActive:e.familyRequestedActive,installationSharedFieldController:e.installationSharedFieldController,xenpolarView:e.xenpolarView,setXenpolarView:e.setXenpolarView,resonanzwandererStatus:e.resonanzwandererStatus,resonanzwandererBusy:e.resonanzwandererBusy,resonanzwandererCanExport:e.resonanzwandererCanExport,handleResonanzwandererExportToXensonar:e.handleResonanzwandererExportToXensonar,handleResonanzwandererExportToSpectralForge:e.handleResonanzwandererExportToSpectralForge,handleResonanzwandererExportToSyntheticForge:e.handleResonanzwandererExportToSyntheticForge,gameActive:e.gameActive,gameHud:e.gameHud,gameCanvasRef:e.gameCanvasRef,arenaSeedStatus:e.arenaSeedStatus,handleArenaSeedExport:e.handleArenaSeedExport,startGameRun:e.startGameRun,returnToXensonarHauptraum:e.returnToXensonarHauptraum,externalAudioUploadFile:e.externalAudioUploadFile??null,externalAudioUploadOrigin:e.externalAudioUploadOrigin??null,entryScrollIntent:e.entryScrollIntent??null,onExternalAudioUploadConsumed:e.onExternalAudioUploadConsumed,onEntryScrollIntentConsumed:e.onEntryScrollIntentConsumed}}function Iue(e){return{stage:{nexusActive:e.nexusActive,resonanceInputIndicator:e.resonanceInputIndicator,nexusCanvasRef:e.nexusCanvasRef,gameWidth:e.gameWidth,gameHeight:e.gameHeight,installationSharedFieldActive:e.installationSharedFieldActive,installationSharedFieldController:e.installationSharedFieldController,ensureAudioReady:e.ensureAudioReady,prewarmAudioRuntime:e.prewarmAudioRuntime,resetResonanceTransientState:e.resetResonanceTransientState,retireParticleTraffic:e.retireParticleTraffic,setNexusActive:e.setNexusActive,updateNParams:e.updateNParams,nexusParamsRef:e.nexusParamsRef,audioCtx:e.audioCtx,updateFocusCursor:e.updateFocusCursor,activeGridDragStepRef:e.activeGridDragStepRef,activeGridDragStartYRef:e.activeGridDragStartYRef,activeGridDragBaseOffsetRef:e.activeGridDragBaseOffsetRef,activeGridDragMovedRef:e.activeGridDragMovedRef,getVisibleGridLines:e.getVisibleGridLines,yFromFreq:e.yFromFreq,setManualGridStepOffset:e.setManualGridStepOffset,nexusRefs:e.nexusRefs,commitResonanceCursorY:e.commitResonanceCursorY,toggleManualGridStepMute:e.toggleManualGridStepMute,spawnNexusRipple:e.spawnNexusRipple,setPlayfieldCursorInside:e.setPlayfieldCursorInside},controlCore:{nParamsUI:e.nParamsUI,droneVolume:e.droneVolume,transientDriveUi:e.transientDriveUi,quantizeGrid:e.quantizeGrid,particleQuantizeReferenceBars:e.particleQuantizeReferenceBars,gridTempoBpm:e.gridTempoBpm,quantizeStepMs:e.quantizeStepMs,myzelEnabled:e.myzelEnabled,myzelStep16ths:e.myzelStep16ths,updateNParams:e.updateNParams,setParticleSystem:e.setParticleSystem,setChurchMode:e.setChurchMode,changeGridTuning:e.changeGridTuning,setGridMode:e.setGridMode,getTuningSteps:e.getTuningSteps,commitResonanceCursorY:e.commitResonanceCursorY,nexusRefs:e.nexusRefs,quantizeAnchorRef:e.quantizeAnchorRef,waveCollisionQueueRef:e.waveCollisionQueueRef,particleQuantizeSeenRef:e.particleQuantizeSeenRef,particleQuantizeTimerRef:e.particleQuantizeTimerRef,setQuantizeGrid:e.setQuantizeGrid,setParticleQuantizeReferenceBars:e.setParticleQuantizeReferenceBars,setGridTempoBpm:e.setGridTempoBpm,setDroneVolume:e.setDroneVolume,applyRealtimeDroneOvertones:e.applyRealtimeDroneOvertones,updateTransientDriveSource:e.updateTransientDriveSource,toggleMyzelEnabled:e.toggleMyzelEnabled,setMyzelStep16ths:e.setMyzelStep16ths,installationFieldConfig:e.installationFieldConfig,toggleInstallResidents:e.toggleInstallResidents,setInstallResidentVolumeLevel:e.setInstallResidentVolumeLevel,setInstallResidentSystemValue:e.setInstallResidentSystemValue,setInstallResidentModeValue:e.setInstallResidentModeValue,openInstallationTopologyRoom:e.openInstallationTopologyRoom},soundPalette:{nParamsUI:e.nParamsUI,updateNParams:e.updateNParams,setParticleSystem:e.setParticleSystem,setChurchMode:e.setChurchMode,/* SESSION-DRONE-VOL-01: the session bridge owner (Jce) reads droneVolume/setDroneVolume from this group; they were only passed to controlCore, so drone volume was never stored per session */droneVolume:e.droneVolume,setDroneVolume:e.setDroneVolume,dronePresets:e.dronePresets,particlePresets:e.particlePresets,waveSoundPresets:e.waveSoundPresets,waveTimbreGradientPresets:e.waveTimbreGradientPresets,waveVolumeGradientPresets:e.waveVolumeGradientPresets,particleGradientPresets:e.particleGradientPresets,waveOvertoneModes:e.waveOvertoneModes,waveOvertoneArpRates:e.waveOvertoneArpRates,waveOvertoneArpPatterns:e.waveOvertoneArpPatterns,droneJiOvertones:e.droneJiOvertones,waveOvertoneMixPresets:e.waveOvertoneMixPresets,waveDecayPresets:e.waveDecayPresets,activeParticleNodes:e.activeParticleNodes,agentKeys:e.agentKeys,particleVolumeMax:e.particleVolumeMax,waveSoundPreset:e.waveSoundPreset,waveSoundEnabled:e.waveSoundEnabled,setWaveSoundEnabled:e.setWaveSoundEnabled,waveSoundVolume:e.waveSoundVolume,setWaveSoundVolume:e.setWaveSoundVolume,activeOvertoneMixer:e.activeOvertoneMixer,setActiveOvertoneMixer:e.setActiveOvertoneMixer,selectedWaveOvertonePreset:e.selectedWaveOvertonePreset,setSelectedWaveOvertonePreset:e.setSelectedWaveOvertonePreset,setDronePreset:e.setDronePreset,nexusParamsRef:e.nexusParamsRef,applyRealtimeDroneOvertones:e.applyRealtimeDroneOvertones,previewParticlePresetSelection:e.previewParticlePresetSelection,setWaveSoundPreset:e.setWaveSoundPreset,previewWavePresetSelection:e.previewWavePresetSelection,applyWaveOvertonePreset:e.applyWaveOvertonePreset,setWaveOvertone:e.setWaveOvertone,setDroneOvertone:e.setDroneOvertone,toggleNexusAgent:e.toggleNexusAgent,setAllNexusAgents:e.setAllNexusAgents,setNexusAgentVolume:e.setNexusAgentVolume,hexToRgba:e.hexToRgba},parallelEffects:{collectiveMemoryEnabled:e.collectiveMemoryEnabled,setCollectiveMemoryEnabled:e.setCollectiveMemoryEnabled,collectiveMemoryWindow:e.collectiveMemoryWindow,setCollectiveMemoryWindow:e.setCollectiveMemoryWindow,collectiveMemoryUi:e.collectiveMemoryUi,updateCollectiveMemoryUi:e.updateCollectiveMemoryUi,collectiveMemoryMonitor:e.collectiveMemoryMonitor,formatHzCompact:e.formatHzCompact,psychedelicSpiralEnabled:e.psychedelicSpiralEnabled,setPsychedelicSpiralEnabled:e.setPsychedelicSpiralEnabled,psychedelicSpiralUi:e.psychedelicSpiralUi,setPsychedelicSpiralUi:e.setPsychedelicSpiralUi,psychedelicSpiralFollow:e.psychedelicSpiralFollow,setPsychedelicSpiralFollow:e.setPsychedelicSpiralFollow,updatePsychedelicSpiralSource:e.updatePsychedelicSpiralSource,psychedelicSpiralMonitor:e.psychedelicSpiralMonitor,enterHoldPsyFxEnabled:e.enterHoldPsyFxEnabled,setEnterHoldPsyFxEnabled:e.setEnterHoldPsyFxEnabled,enterHoldPsyFxUi:e.enterHoldPsyFxUi,setEnterHoldPsyFxUi:e.setEnterHoldPsyFxUi,schwarmEnabled:e.schwarmEnabled,setSchwarmEnabled:e.setSchwarmEnabled,schwarmUi:e.schwarmUi,setSchwarmUi:e.setSchwarmUi,schwarmMaterialOptions:e.schwarmMaterialOptions,controlPerfMonitor:e.controlPerfMonitor,transientRuntimeMonitor:e.transientRuntimeMonitor,updateSchwarmSource:e.updateSchwarmSource,schwarmMonitor:e.schwarmMonitor,liveMasteringEnabled:e.liveMasteringEnabled,setLiveMasteringEnabled:e.setLiveMasteringEnabled,liveMasteringStrength:e.liveMasteringStrength,setLiveMasteringStrength:e.setLiveMasteringStrength,liveMasteringGlue:e.liveMasteringGlue,setLiveMasteringGlue:e.setLiveMasteringGlue,liveMasteringAir:e.liveMasteringAir,setLiveMasteringAir:e.setLiveMasteringAir,liveMasterMonitor:e.liveMasterMonitor},grooveBass:{nParamsUI:e.nParamsUI,updateNParams:e.updateNParams,metronomePulse:e.metronomePulse,enterArenaWorkspace:e.enterArenaWorkspace,exportedDrumConfigs:e.exportedDrumConfigs,selectedExportedDrumConfig:e.selectedExportedDrumConfig,renameSelectedDrumConfig:e.renameSelectedDrumConfig,removeSelectedDrumConfig:e.removeSelectedDrumConfig,drumPatterns:e.drumPatterns,drumKits:e.drumKits,bassPatterns:e.bassPatterns,bassPreviewContext:e.bassPreviewContext,materialLoopPanelProps:e.materialLoopPanelProps},recordingTake:{recordingSourceMode:e.recordingSourceMode,setRecordingSourceMode:e.setRecordingSourceMode,recordingState:e.recordingState,stopRecording:e.stopRecording,discardRecording:e.discardRecording,startRecording:e.startRecording,formatDuration:e.formatDuration,addRecordingMarker:e.addRecordingMarker,setRecordingState:e.setRecordingState,recordingMarkers:e.recordingMarkers,maxRecordingMs:e.maxRecordingMs,downloadRecordingWav:e.downloadRecordingWav,downloadRecordingCropWav:e.downloadRecordingCropWav,downloadRecordingFlac:e.downloadRecordingFlac,flacBusy:e.flacBusy,sendRecordingToMaterialForge:e.sendRecordingToMaterialForge,recordingCrop:e.recordingCrop,setRecordingCrop:e.setRecordingCrop,recordingPreviewUrl:e.recordingPreviewUrl,recordingPreviewAudioRef:e.recordingPreviewAudioRef,recordingTimelineRef:e.recordingTimelineRef,handleTimelinePointerDown:e.handleTimelinePointerDown,recordingWaveform:e.recordingWaveform,recordingStereoPeaks:e.recordingStereoPeaks,recordingCropDraft:e.recordingCropDraft,setRecordingCropDraft:e.setRecordingCropDraft,recordingPlayheadMs:e.recordingPlayheadMs,savedCrops:e.savedCrops,addSavedCrop:e.addSavedCrop,toggleSavedCrop:e.toggleSavedCrop,renameSavedCrop:e.renameSavedCrop,removeSavedCrop:e.removeSavedCrop,clearSavedCrops:e.clearSavedCrops,snapMode:e.snapMode,setSnapMode:e.setSnapMode,gridBpm:e.gridBpm,setGridBpm:e.setGridBpm,countsPerBar:e.countsPerBar,setCountsPerBar:e.setCountsPerBar,gridOriginSec:e.gridOriginSec,setGridOriginSec:e.setGridOriginSec,analyzingGrid:e.analyzingGrid,analyzeTakeGrid:e.analyzeTakeGrid,takeAnalysis:e.takeAnalysis,microCorrectCrop:e.microCorrectCrop,addSongPartsAsCrops:e.addSongPartsAsCrops,seekTake:e.seekTake,auditionRange:e.auditionRange,cropLooping:e.cropLooping,stopCropLoop:e.stopCropLoop,getRecordedBuffer:e.getRecordedBuffer,longSessionMode:e.longSessionMode,setLongSessionMode:e.setLongSessionMode,downloadLongSessionPart:e.downloadLongSessionPart,downloadLongSessionMarkers:e.downloadLongSessionMarkers,deleteLongSessionTake:e.deleteLongSessionTake,longArchiveList:e.longArchiveList,selectLongArchive:e.selectLongArchive,onLongPreviewEnded:e.onLongPreviewEnded,longStreamPlayer:e.longStreamPlayer},burstDiagnostics:{audioTapMonitor:e.audioTapMonitor,audioBurstRecorder:e.audioBurstRecorder,audioPairTherapistStatus:e.audioPairTherapistStatus,rootFollowHealth:e.rootFollowHealth,workspacePackageActivationReport:e.workspacePackageActivationReport,activeStressScenarioId:e.activeStressScenarioId,onChangeStressScenarioId:e.onChangeStressScenarioId,onStartAudioBurstRecorder:e.onStartAudioBurstRecorder,onStopAudioBurstRecorder:e.onStopAudioBurstRecorder,onClearAudioBurstRecorder:e.onClearAudioBurstRecorder,onExportAudioBurstRecorder:e.onExportAudioBurstRecorder,onRunAudioPairTherapistReset:e.onRunAudioPairTherapistReset,onClearRootFollowBrowserState:e.onClearRootFollowBrowserState,onReactivateRootFollowFromPackage:e.onReactivateRootFollowFromPackage}}}function Eue(e){return pue({chrome:oue(e.chrome),resonancePanels:Iue(e.resonancePanels)})}function Fue(e){return Cue(kue(Pue(e)))}function Tue(e){return aue(e)}function Lue(e,t,n){const r=Math.max(0,t),a=Math.max(0,Math.min(Math.round(e),Math.max(0,r-1))),o=Math.max(a,Math.min(r-1,a+n-1));return{start:a,end:o}}function Bue(e,t,n){return{firstHz:e[t]??null,lastHz:e[n]??null}}function Due(e){const t=uw(e.gridBase,e.gridTuning,e.manualGridMutedSteps,e.manualGridStepOffsets),{start:n,end:r}=Lue(e.keyboardWindowOffset,t.length,e.windowSize),{firstHz:a,lastHz:o}=Bue(t,n,r);return{keyboardGridDesc:t,keyboardWindowStart:n,keyboardWindowEnd:r,keyboardWindowFirstHz:a,keyboardWindowLastHz:o}}const kT=["a","s","d","f","g","h","j","k","l"],Gue=["A","S","D","F","G","H","J","K","L"],Vue=[{value:"direct",label:"Direct"},{value:"arp",label:"Arpeggio"},{value:"hybrid",label:"Hybrid"}],Wue=[{value:"up",label:"Auf"},{value:"down",label:"Ab"},{value:"updown",label:"Up/Down"},{value:"random",label:"Random"}],que=[16,32,64],Tb=e=>{const t=Ud();return e.forEach(([n,r])=>{t[n]=Math.min(1,Math.max(0,r))}),t},mH=[{value:"empty",label:"Empty",globalLevel:1,mix:Tb([])},{value:"fifth_bloom",label:"Fifths Bloom",globalLevel:1.04,mix:Tb([["4/3",.42],["3/2",1],["15/8",.34]])},{value:"bright_ladder",label:"Bright Ladder",globalLevel:1.08,mix:Tb([["11/8",.28],["3/2",.56],["8/5",.78],["13/8",.86],["5/3",.62],["15/8",1]])},{value:"dissonant_flares",label:"Schillernd",globalLevel:.94,mix:Tb([["7/6",.52],["11/8",.74],["13/8",.92],["7/4",.46]])},{value:"gentle_choir",label:"Gentle Choir",globalLevel:.92,mix:Tb([["4/3",.34],["3/2",.58],["8/5",.22],["15/8",.18]])}];function Kue(e){const t=e.particleSystem==="ji"?"Just Intonation":e.particleSystem==="bp"?"Bohlen-Pierce":ti(j0,`${e.particleSystem}`),n=ti(Ka(e.particleSystem),e.churchMode),r=ti(j0,e.gridTuning),a=new Set(xF(e.gridMode,e.gridTuning)),s=(e.manualGridStepOffsets??[]).some(f=>Math.abs(f)>.02)||(e.manualGridMutedSteps??[]).some(f=>!a.has(f))?"Custom":ti(Ka(e.gridTuning),e.gridMode),l=Au(e.churchMode,e.particleSystem).slice(0,e.activeParticleNodeCount),c=Array.from({length:e.activeParticleNodeCount},(f,b)=>!!e.agentEnabled[b]),p=!GJ(l,c)?`${n}*`:n;return{particleSystemLabel:t,particleDisplayModeLabel:p,gridTuningLabel:r,gridModeLabel:s}}function $ue(e){const t=e.bassRootMode==="fixed"?e.bassRootHz:e.getInterpreterMyzelBaseHz(),n=Ka(e.residentSystem),r=e.selectedResidentId?e.topologyNodes.find(i=>i.residentId===e.selectedResidentId)??null:null,a=Math.min(440,Math.max(55,t||220)),o=CS(hoe(e.residentAddFrequencySlider));return{activeMyzelRootHz:t,residentModeOptions:n,selectedResidentNode:r,residentBaseHz:a,residentAddFrequencyHz:o}}function Xue(e){return{...Kue(e.resonanceStatus),...$ue(e.topologyResident),...Due(e.keyboardWindow)}}function Yue(e){return{resonanceStatus:{particleSystem:e.particleSystem,churchMode:e.churchMode,gridTuning:e.gridTuning,gridMode:e.gridMode,manualGridMutedSteps:e.manualGridMutedSteps,manualGridStepOffsets:e.manualGridStepOffsets,activeParticleNodeCount:e.activeParticleNodeCount,agentEnabled:e.agentEnabled},topologyResident:{bassRootMode:e.bassRootMode,bassRootHz:e.bassRootHz,getInterpreterMyzelBaseHz:e.getInterpreterMyzelBaseHz,residentSystem:e.residentSystem,selectedResidentId:e.selectedResidentId,topologyNodes:e.topologyNodes,residentAddFrequencySlider:e.residentAddFrequencySlider},keyboardWindow:{gridBase:e.gridBase,gridTuning:e.gridTuning,manualGridMutedSteps:e.manualGridMutedSteps,manualGridStepOffsets:e.manualGridStepOffsets,keyboardWindowOffset:e.keyboardWindowOffset,windowSize:__xenMainKeyboardWindowSize(e.resonanceHotkeyMode)}}}function Jue(e){return{...e.resonanceStatus,...e.topologyResident,...e.keyboardWindow}}function Zue(e){return Xue(Yue(Jue(e)))}function ede(e){return{...e.topologyScene,...e.installationScene,...e.viewportScene}}function tde(e){return Fue(ede(e))}const nde=e=>Math.min(1,Math.max(0,e));function rde(e,t,n){const r=n.targetWidth/Math.max(1,n.sourceWidth),a=n.targetHeight/Math.max(1,n.sourceHeight),o=e.map(s=>({id:s.residentId??s.label,label:s.label,kind:"ji-node",position:{x:s.x*r,y:s.y*a},energy:nde(s.energy??0),ratio:s.ratio,muted:!!s.residentMuted})),i={id:"oscillator-ball",kind:"oscillator-ball",position:{x:t.x*r,y:t.y*a},velocity:{x:t.vx*r,y:t.vy*a}};return o.push(i),{width:n.targetWidth,height:n.targetHeight,entities:o}}const H4=(e,t,n)=>Math.min(n,Math.max(t,e));function ade(e,t,n,r,a,o,i){const s=n/i.width,l=r/i.height,c=(a-i.left)*s,d=(o-i.top)*l,p=e.current.nodes;let f=null;for(let g=p.length-1;g>=0;g-=1){const y=p[g],x=10+y.energy*28;if(Math.hypot(y.x-c,y.y-d)<=x){f=g;break}}if(f===null)return;const b=p[f];t.current={nodeIndex:f,offsetX:c-b.x,offsetY:d-b.y}}function ode(e,t,n,r,a,o,i,s){const l=n/s.width,c=r/s.height,d=(o-s.left)*l,p=(i-s.top)*c,f=e.current.nodes,b=f.findIndex(y=>(y.residentId??y.label)===a);if(b===-1)return;const g=f[b];t.current={nodeIndex:b,offsetX:d-g.x,offsetY:p-g.y}}function hH(e,t,n,r,a,o,i){const s=t.current;if(s.nodeIndex===null)return;const l=n/i.width,c=r/i.height,d=(a-i.left)*l,p=(o-i.top)*c,f=e.current.nodes[s.nodeIndex];f&&(f.x=H4(d-s.offsetX,16,n-16),f.y=H4(p-s.offsetY,16,r-16))}function fH(e){e.current={nodeIndex:null,offsetX:0,offsetY:0}}function ide({topologyRefs:e,topologyDragRef:t,sourceWidth:n,sourceHeight:r,targetWidth:a,targetHeight:o,active:i,interactive:s=!1,attractCursor:l=!1,attractOscillatorBall:c=!1,residentWaveExcitationEnabled:d=!1,residentBallCouplingEnabled:p=!0,particleSoundsMuted:f=!1}){return{active:i,interactive:s,attractCursor:l,attractOscillatorBall:c,residentWaveExcitationEnabled:d,residentBallCouplingEnabled:p,particleSoundsMuted:f,getSnapshot:(b=a,g=o)=>rde(e.current.nodes,e.current.cursor,{sourceWidth:n,sourceHeight:r,targetWidth:b,targetHeight:g}),onNodeDragStart:(b,g,y,x)=>{ode(e,t,n,r,b,g,y,x)},onNodeDragMove:(b,g,y,x)=>{hH(e,t,n,r,g,y,x)},onNodeDragEnd:()=>{fH(t)}}}function sde(e,t,n,r,a){ade(t,n,r,a,e.clientX,e.clientY,e.currentTarget.getBoundingClientRect())}function lde(e,t,n,r,a){hH(t,n,r,a,e.clientX,e.clientY,e.currentTarget.getBoundingClientRect())}function cde(e){fH(e)}function ude(e){const{topologyRefs:t,topologyDragRef:n,sourceWidth:r,sourceHeight:a,targetWidth:o,targetHeight:i,active:s,attractCursor:l,attractOscillatorBall:c,residentWaveExcitationEnabled:d,residentBallCouplingEnabled:p,particleSoundsMuted:f}=e;return ide({topologyRefs:t,topologyDragRef:n,sourceWidth:r,sourceHeight:a,targetWidth:o,targetHeight:i,active:s,interactive:s,attractCursor:l,attractOscillatorBall:c,residentWaveExcitationEnabled:d,residentBallCouplingEnabled:p,particleSoundsMuted:f})}function dde(e){return{topologyRefs:e.topologyRefs,topologyDragRef:e.topologyDragRef,sourceWidth:e.sourceWidth,sourceHeight:e.sourceHeight,targetWidth:e.targetWidth,targetHeight:e.targetHeight,active:e.installationSharedFieldActive,attractCursor:e.installAttractCursor,attractOscillatorBall:e.installAttractOscillatorBall,residentWaveExcitationEnabled:e.installResidentsEnabled&&e.installResidentWaveExcitationEnabled,residentBallCouplingEnabled:e.installResidentsEnabled&&e.installResidentBallCouplingEnabled,particleSoundsMuted:e.particleSoundsMuted}}function mde(e){return{...e,topologyWidth:mu,topologyHeight:tc}}function pde(e){return{...e,sourceWidth:mu,sourceHeight:tc,targetWidth:vr,targetHeight:ir}}function hde(e){return{...e.refs,...e.selection,...e.system,...e.residentRuntime,...e.installationField,...e.residentConfigActions}}function fde(e){return{...e.refs,...e.installState,...e.particleState}}const VA={residentsEnabled:!0,residentVolume:fte,residentSystem:"ji",residentMode:"chromatic",nomadAttractors:{cursor:!0,oscillatorBall:!0},residentWaveExcitation:{sonarWaves:!0},residentBallCoupling:{oscillatorBall:!0},residentSound:"glass_needle",residentElasticPitch:!1},gde=(e,t)=>({...e,nomadAttractors:{...e.nomadAttractors,[t]:!e.nomadAttractors[t]}}),bde=e=>({...e,residentsEnabled:!e.residentsEnabled}),yde=(e,t)=>({...e,residentVolume:Math.min(1,Math.max(0,t))}),Sde=(e,t)=>{const n=Ka(t).some(r=>r.value===e.residentMode)?e.residentMode:Ka(t)[0]?.value??"chromatic";return{...e,residentSystem:t,residentMode:n}},vde=(e,t)=>({...e,residentMode:t}),Ade=(e,t)=>({...e,residentWaveExcitation:{...e.residentWaveExcitation,[t]:!e.residentWaveExcitation[t]}}),xde=(e,t)=>({...e,residentBallCoupling:{...e.residentBallCoupling,[t]:!e.residentBallCoupling[t]}}),Mde=(e,t)=>({...e,residentSound:t}),wde=(e,t)=>({...e,residentElasticPitch:!!t});function Rde(e){return{toggleInstallNomadAttractor:t=>{e.setInstallationFieldConfig(n=>gde(n,t))},toggleInstallResidents:()=>{e.setInstallationFieldConfig(t=>bde(t))},setInstallResidentVolumeLevel:t=>{e.setInstallationFieldConfig(n=>yde(n,t))},setInstallResidentSystemValue:t=>{e.setInstallationFieldConfig(n=>{const r=Sde(n,t);return e.retuneResidentsForConfig(r),r})},setInstallResidentModeValue:t=>{e.setInstallationFieldConfig(n=>{const r=vde(n,t);return e.applyResidentModeForConfig(r),r})},toggleInstallResidentWaveExcitation:t=>{e.setInstallationFieldConfig(n=>Ade(n,t))},toggleInstallResidentBallCoupling:t=>{e.setInstallationFieldConfig(n=>xde(n,t))},setInstallParticleSoundMode:t=>{e.updateNParams({particleMute:t==="all_off"})},setInstallResidentSoundPreset:t=>{e.setInstallationFieldConfig(n=>Mde(n,t))},setInstallResidentElasticPitch:t=>{e.setInstallationFieldConfig(n=>wde(n,t))},openInstallationTopologyRoom:()=>{e.setMyzelModeAndPower("installation"),e.setRoom("TOPOLOGY"),__xenScrollToResidentControls()}}}function Cde(e,t,n){for(let r=e.length-1;r>=0;r-=1){const a=e[r],o=10+a.energy*28;if(Math.hypot(a.x-t,a.y-n)<=o)return a.residentId??null}return null}function kde(e,t,n){for(let r=e.length-1;r>=0;r-=1){const a=e[r],o=10+a.energy*28;if(Math.hypot(a.x-t,a.y-n)<=o)return a.residentId??a.label}return null}function Pde(e){return{handleTopologyCanvasMouseDown:t=>{if(t.button!==0)return;const{x:n,y:r}=j4(t,e.topologyWidth,e.topologyHeight),a=kde(e.topologyRefs.current.nodes,n,r);e.setSelectedResidentId(a),sde(t,e.topologyRefs,e.topologyDragRef,e.topologyWidth,e.topologyHeight)},handleTopologyCanvasContextMenu:t=>{t.preventDefault();const{x:n,y:r}=j4(t,e.topologyWidth,e.topologyHeight),a=Cde(e.topologyRefs.current.nodes,n,r);a&&(e.topologyRefs.current.nodes.length<=1||(e.topologyRefs.current.nodes=e.topologyRefs.current.nodes.filter(o=>o.residentId!==a),e.setSelectedResidentId(o=>o===a?e.topologyRefs.current.nodes[0]?.residentId??null:o),e.setSystemState("Resident removed")))},handleTopologyCanvasMouseMove:t=>{lde(t,e.topologyRefs,e.topologyDragRef,e.topologyWidth,e.topologyHeight)},handleTopologyCanvasMouseUp:()=>{cde(e.topologyDragRef)}}}const PT="xensonar.resident.constellations.v1",gH=12,Ide=e=>e.map(t=>({x:t.x,y:t.y,freq:t.freq,energy:0,label:t.label,ratio:t.ratio,tuningCents:t.tuningCents??0,residentId:t.residentId,residentSystem:t.residentSystem,residentMode:t.residentMode,residentStepIndex:t.residentStepIndex,residentMuted:!!t.residentMuted,isCustomResident:!!t.isCustomResident,customResidentSound:t.customResidentSound,customResidentElasticPitch:!!t.customResidentElasticPitch,...nodalPersistedNodeFields(t)}));function Zm(e,t=0){const n=Number(e);return Number.isFinite(n)?n:t}function jl(e){return typeof e=="string"&&e.trim()?e:void 0}function Ede(e){if(!vt(e))return null;const t=jl(e.id)??`resident-constellation-import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,n=jl(e.name)??"Imported constellation",r=vt(e.config)?e.config:{},a=Array.isArray(e.nodes)?e.nodes.filter(vt).map(o=>({x:Zm(o.x,.5),y:Zm(o.y,.5),freq:Zm(o.freq,220),energy:0,label:jl(o.label)??"Resident",ratio:Zm(o.ratio,1),tuningCents:Zm(o.tuningCents,0),residentId:jl(o.residentId),residentSystem:jl(o.residentSystem),residentMode:jl(o.residentMode),residentStepIndex:Number.isFinite(Number(o.residentStepIndex))?Math.trunc(Number(o.residentStepIndex)):void 0,residentMuted:o.residentMuted===!0,isCustomResident:o.isCustomResident===!0,customResidentSound:jl(o.customResidentSound),customResidentElasticPitch:o.customResidentElasticPitch===!0,...nodalPersistedNodeFields(o)})):[];return{...nodalPersistedInstrument(e),id:t,name:n,createdAt:Zm(e.createdAt,Date.now()),config:{residentsEnabled:r.residentsEnabled===!0,residentSystem:jl(r.residentSystem)??"ji",residentMode:jl(r.residentMode)??"chromatic",residentSound:jl(r.residentSound)??"glass_needle",residentVolume:Zm(r.residentVolume,.5),residentElasticPitch:r.residentElasticPitch===!0},nodes:a}}function Nw(e){if(!Array.isArray(e))return[];const t=[],n=new Set;for(const r of e){const a=Ede(r);if(!(!a||n.has(a.id))&&(n.add(a.id),t.push(a),t.length>=gH))break}return t}function W4(e){return JSON.stringify({name:e.name.trim().toLocaleLowerCase(),config:e.config,nodes:e.nodes.map(t=>({x:Number(t.x).toFixed(3),y:Number(t.y).toFixed(3),freq:Number(t.freq).toFixed(3),label:t.label,ratio:Number(t.ratio).toFixed(5),tuningCents:Number(t.tuningCents??0).toFixed(3),residentSystem:t.residentSystem,residentMode:t.residentMode,residentStepIndex:t.residentStepIndex,residentMuted:!!t.residentMuted,isCustomResident:!!t.isCustomResident,customResidentSound:t.customResidentSound,customResidentElasticPitch:!!t.customResidentElasticPitch,...nodalPersistedNodeFields(t)}))})}function Fde(e){const{name:t,nodes:n,config:r}=e;return{id:`resident-constellation-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`,name:t.trim()||`Constellation ${new Date().toLocaleTimeString("de-DE",{hour:"2-digit",minute:"2-digit"})}`,createdAt:Date.now(),config:{residentsEnabled:r.residentsEnabled,residentSystem:r.residentSystem,residentMode:r.residentMode,residentSound:r.residentSound,residentVolume:r.residentVolume,residentElasticPitch:!!r.residentElasticPitch},nodes:Ide(n)}}function Tde(e){return e.nodes.map(t=>({x:t.x,y:t.y,freq:t.freq,energy:0,label:t.label,ratio:t.ratio,tuningCents:t.tuningCents??0,residentId:t.residentId,residentSystem:t.residentSystem,residentMode:t.residentMode,residentStepIndex:t.residentStepIndex,residentMuted:!!t.residentMuted,isCustomResident:!!t.isCustomResident,customResidentSound:t.customResidentSound,customResidentElasticPitch:!!t.customResidentElasticPitch,...nodalPersistedNodeFields(t)}))}function Ow(){if(typeof window>"u"||typeof localStorage>"u")return[];try{const e=localStorage.getItem(PT);return e?Nw(JSON.parse(e)):[]}catch{return[]}}function bH(e){if(!(typeof window>"u"||typeof localStorage>"u"))try{localStorage.setItem(PT,JSON.stringify(Nw(e)))}catch{}}function yH(){return{schemaVersion:1,entries:Ow()}}function SH(e){return vt(e)?{schemaVersion:1,entries:Nw(e.entries)}:null}function Lde(e){const t=SH(e.payload),n={present:!!t,importedCount:0,skippedCount:0,replacedCount:0};if(!t)return n;const r=Nw(t.entries),a=e.mode==="replace"?[]:Ow(),o=new Map(a.map(l=>[l.id,l])),i=new Set(a.map(W4)),s=[...a];for(const l of r){const c=s.findIndex(p=>p.id===l.id),d=W4(l);if(e.mode==="merge"&&(c>=0||i.has(d))){n.skippedCount+=1;continue}c>=0?(s[c]=l,o.set(l.id,l),i.add(d),n.replacedCount+=1):o.has(l.id)||(s.unshift(l),o.set(l.id,l),i.add(d),n.importedCount+=1)}return bH(s.slice(0,gH)),n}function Bde(e){return{addInstallationResident:()=>{const t=voe({nodes:e.topologyRefs.current.nodes,baseFreq:e.residentBaseHz,width:e.topologyWidth,height:e.topologyHeight,system:e.installationFieldConfigRef.current.residentSystem,mode:e.installationFieldConfigRef.current.residentMode,frequencyHz:e.residentAddFrequencyHz});t.customResidentSound=e.customResidentSoundPreset,t.customResidentElasticPitch=!!e.customResidentElasticPitch,e.setSelectedResidentId(t.residentId??null),e.setSystemState(`Resident added: ${t.freq.toFixed(1)} Hz`)},saveCurrentResidentConstellation:()=>{const t=Fde({name:e.residentConstellationName,nodes:e.topologyRefs.current.nodes,config:e.installationFieldConfigRef.current});__XenNodalInstallation.checkpoint(e.topologyRefs,t);e.setSavedResidentConstellations(n=>[t,...n.filter(r=>r.id!==t.id)].slice(0,12))},loadResidentConstellation:t=>{const n=e.savedResidentConstellations.find(r=>r.id===t);n&&(e.topologyRefs.current.nodes=Tde(n),__XenNodalInstallation.restore(e.topologyRefs,n),kS(e.topologyRefs.current.nodes,e.residentBaseHz,n.config.residentSystem,n.config.residentMode),e.setInstallationFieldConfig(r=>({...r,residentsEnabled:n.config.residentsEnabled,residentSystem:n.config.residentSystem,residentMode:n.config.residentMode,residentSound:n.config.residentSound,residentVolume:n.config.residentVolume,residentElasticPitch:!!n.config.residentElasticPitch})),e.setSelectedResidentId(e.topologyRefs.current.nodes[0]?.residentId??null),e.setResidentConstellationName(n.name),e.setSystemState(`Resident constellation loaded: ${n.name}`))},deleteResidentConstellation:t=>{e.setSavedResidentConstellations(n=>n.filter(r=>r.id!==t))}}}function Dde(e){return{...Pde(e.canvasHandlers),...Bde(e.residentActions),...Rde(e.installationFieldActions)}}function Nde(e){return Dde({canvasHandlers:{topologyRefs:e.topologyRefs,topologyDragRef:e.topologyDragRef,topologyWidth:e.topologyWidth,topologyHeight:e.topologyHeight,setSelectedResidentId:e.setSelectedResidentId,setSystemState:e.setSystemState},residentActions:{topologyRefs:e.topologyRefs,residentBaseHz:e.residentBaseHz,topologyWidth:e.topologyWidth,topologyHeight:e.topologyHeight,installationFieldConfigRef:e.installationFieldConfigRef,residentAddFrequencyHz:e.residentAddFrequencyHz,customResidentSoundPreset:e.customResidentSoundPreset,customResidentElasticPitch:e.customResidentElasticPitch,residentConstellationName:e.residentConstellationName,savedResidentConstellations:e.savedResidentConstellations,setSavedResidentConstellations:e.setSavedResidentConstellations,setInstallationFieldConfig:e.setInstallationFieldConfig,setSelectedResidentId:e.setSelectedResidentId,setResidentConstellationName:e.setResidentConstellationName,setSystemState:e.setSystemState},installationFieldActions:{setInstallationFieldConfig:e.setInstallationFieldConfig,retuneResidentsForConfig:e.retuneResidentsForConfig,applyResidentModeForConfig:e.applyResidentModeForConfig,updateNParams:e.updateNParams,setMyzelModeAndPower:e.setMyzelModeAndPower,setRoom:e.setRoom}})}function Ode(e){return{topologyNodes:e.topologyNodes,residentBaseHz:e.residentBaseHz}}function _de(e){return{topologyRefs:e.topologyRefs,topologyDragRef:e.topologyDragRef,setSelectedResidentId:e.setSelectedResidentId,setSystemState:e.setSystemState,residentBaseHz:e.residentBaseHz,installationFieldConfigRef:e.installationFieldConfigRef,residentAddFrequencyHz:e.residentAddFrequencyHz,customResidentSoundPreset:e.customResidentSoundPreset,customResidentElasticPitch:e.customResidentElasticPitch,residentConstellationName:e.residentConstellationName,savedResidentConstellations:e.savedResidentConstellations,setSavedResidentConstellations:e.setSavedResidentConstellations,setInstallationFieldConfig:e.setInstallationFieldConfig,setResidentConstellationName:e.setResidentConstellationName,retuneResidentsForConfig:e.retuneResidentsForConfig,applyResidentModeForConfig:e.applyResidentModeForConfig,updateNParams:e.updateNParams,setMyzelModeAndPower:e.setMyzelModeAndPower,setRoom:e.setRoom}}function zde(e){return{topologyRefs:e.topologyRefs,topologyDragRef:e.topologyDragRef,installationSharedFieldActive:e.installationSharedFieldActive,installAttractCursor:e.installAttractCursor,installAttractOscillatorBall:e.installAttractOscillatorBall,installResidentsEnabled:e.installResidentsEnabled,installResidentWaveExcitationEnabled:e.installResidentWaveExcitationEnabled,installResidentBallCouplingEnabled:e.installResidentBallCouplingEnabled,particleSoundsMuted:e.particleSoundsMuted}}function jde(e){return{retuneResidentsForConfig(t){const n=aI(t.residentSystem,t.residentMode);boe(e.topologyNodes,e.residentBaseHz,t.residentSystem,n)},applyResidentModeForConfig(t){const n=aI(t.residentSystem,t.residentMode);kS(e.topologyNodes,e.residentBaseHz,t.residentSystem,n)}}}function Gde(e){return jde(Ode(e))}function Hde(e){return Gde(e)}function Vde(e){return Nde(mde(_de(e)))}function Wde(e){return Vde(hde(e))}function qde(e){return ude(dde(pde(zde(e))))}function Qde(e){return qde(fde(e))}function Ude(e){const t=Hde(e.residentConfig),n=Wde({...e.roomSupport,residentConfigActions:t}),r=Qde(e.installationSharedField);return{...t,...n,installationSharedFieldController:r}}function Kde(e){return{...e.header,particleSystemLabel:e.status.particleSystemLabel,particleDisplayModeLabel:e.status.particleDisplayModeLabel,cursorHudHzLabel:e.status.cursorHudHz!==null?e.status.formatHzCompact(e.status.cursorHudHz):"-",gridTuningLabel:e.status.gridTuningLabel,gridModeLabel:e.status.gridModeLabel,gridBaseHzLabel:e.status.formatHzCompact(e.status.gridBaseHz,1),keyboardWindowRangeLabel:`${e.status.keyboardWindowStart+1}-${e.status.keyboardWindowEnd+1}`,keyboardWindowFirstHzLabel:e.status.keyboardWindowFirstHz!==null?e.status.formatHzCompact(e.status.keyboardWindowFirstHz):"-",keyboardWindowLastHzLabel:e.status.keyboardWindowLastHz!==null?e.status.formatHzCompact(e.status.keyboardWindowLastHz):"-",hotkeyModeLabel:e.status.hotkeyModeLabel,materialLoopNameLabel:e.status.materialLoopName?.trim()||"no Material Track",rootFollowLoopNameLabel:e.status.rootFollowLoopName?.trim()||"no Root Follow",drumPatternNameLabel:e.status.drumPatternName?.trim()||"no Drum Pattern",bassPatternNameLabel:e.status.bassPatternName?.trim()||"no Bass Pattern",onOpenMaterialLoopManager:e.status.onOpenMaterialLoopManager,onOpenRootFollowLoopManager:e.status.onOpenRootFollowLoopManager,onOpenDrumPatternManager:e.status.onOpenDrumPatternManager,onOpenBassPatternManager:e.status.onOpenBassPatternManager,onOpenGridTuningRack:e.status.onOpenGridTuningRack,materialLoopActive:e.status.materialLoopActive,rootFollowLoopActive:e.status.rootFollowLoopActive,materialLoopHotkeysActive:e.status.materialLoopHotkeysActive,rootFollowLoopHotkeysActive:e.status.rootFollowLoopHotkeysActive,octaveActive:e.status.octaveActive,sustainActive:e.status.sustainActive,swellActive:e.status.swellActive,dampActive:e.status.dampActive,expressionMode:e.status.expressionMode,echoActive:e.status.echoActive,drumActive:e.status.drumActive,bassActive:e.status.bassActive,gridActive:e.status.gridActive,onToggleEcho:e.status.onToggleEcho,driveActive:e.status.driveActive,...e.sideRails}}function $de({display:e,header:t,status:n,sideRails:r,grooveStatus:a}){const o=P.useMemo(()=>Zue(e),[e]),i=P.useMemo(()=>JG({entries:nM({drumPatterns:sw,exportedDrumConfigs:a.exportedDrumConfigs}),drumConfigMode:a.drumConfigMode,drumPattern:a.drumPattern,drumConfigId:a.drumConfigId}),[a.exportedDrumConfigs,a.drumConfigMode,a.drumPattern,a.drumConfigId]),s=P.useMemo(()=>fF.find(d=>d.value===a.bassPattern)??null,[a.bassPattern]),l=P.useMemo(()=>a.bassPatternMode==="clip"?eH(a.bassClipId):null,[a.bassPatternMode,a.bassClipId]),c=P.useMemo(()=>Kde({header:t,status:{...n,particleSystemLabel:o.particleSystemLabel,particleDisplayModeLabel:o.particleDisplayModeLabel,gridTuningLabel:o.gridTuningLabel,gridModeLabel:o.gridModeLabel,gridBaseHz:e.keyboardWindow.gridBase,keyboardWindowStart:o.keyboardWindowStart,keyboardWindowEnd:o.keyboardWindowEnd,keyboardWindowFirstHz:o.keyboardWindowFirstHz,keyboardWindowLastHz:o.keyboardWindowLastHz,drumPatternName:i?.name??null,bassPatternName:l?.name??s?.label??null},sideRails:r}),[t,n,r,o,e.keyboardWindow.gridBase,i,l,s]);return{...o,appResonanceChromeRuntimeArgs:c}}function Xde(){const[e,t]=P.useState(null),[n,r]=P.useState(null),[a,o]=P.useState(null),i=P.useRef(0),s=P.useRef([]);return{spectralForgeExternalAudioFile:e,setSpectralForgeExternalAudioFile:t,spectralForgeExternalAudioOrigin:n,setSpectralForgeExternalAudioOrigin:r,spectralForgeEntryScrollIntent:a,setSpectralForgeEntryScrollIntent:o,spectralForgeCutUploadSequenceRef:i,spectralForgeCutUploadRafIdsRef:s}}/* LIVEZONE-02: setRoom asks the shell's leave guard first (e.g. a running recording
   before the live zone is switched off). Functional updates bypass the guard. */
const __XEN_ACTIVE_ROOM_KEY="xensonar.ui.active-room.v1",__XEN_ROOM_SCROLL_KEY="xensonar.ui.room-scroll.v1",__XEN_PERSISTABLE_ROOMS=new Set(["RESONANCE","L3LAB","MULTITRACK","PSYLAB","TOPOLOGY","COMMONS","XENPOLAR"]);if(typeof history<"u"&&"scrollRestoration"in history){try{history.scrollRestoration="manual"}catch{}}function __xenReadSavedRoom(){try{const v=window.localStorage.getItem(__XEN_ACTIVE_ROOM_KEY);return v&&__XEN_PERSISTABLE_ROOMS.has(v)?v:"RESONANCE"}catch{return"RESONANCE"}}function __xenReadRoomScrollMap(){try{const raw=window.localStorage.getItem(__XEN_ROOM_SCROLL_KEY),obj=raw?JSON.parse(raw):null;return obj&&typeof obj==="object"?obj:{}}catch{return{}}}function __xenSaveRoomScroll(rm,y){if(!rm||!__XEN_PERSISTABLE_ROOMS.has(rm))return;try{const map=__xenReadRoomScrollMap();map[rm]=Math.max(0,Math.round(Number(y)||0));window.localStorage.setItem(__XEN_ROOM_SCROLL_KEY,JSON.stringify(map))}catch{}}function Yde(){/* ROOM-BOOT-01: the Song session (drums, tempo, sources) is restored by the Live Room. Boot there, then hop to the remembered room once it is restored: otherwise the Forge / Melodic Loop showed the default beat and edits made before visiting the Live Room were dropped. */const bootHopRef=P.useRef(void 0);if(bootHopRef.current===void 0){const saved=__xenReadSavedRoom();bootHopRef.current=saved!=="RESONANCE"?saved:null}const[e,rawSetRoom]=P.useState("RESONANCE"),leaveGuard=P.useRef(null),roomRef=P.useRef(e),restoringRef=P.useRef(!1),t=P.useCallback(next=>{if(typeof next!=="function"&&leaveGuard.current&&leaveGuard.current(next)===false)return;bootHopRef.current=null;if(typeof window<"u"&&!restoringRef.current)__xenSaveRoomScroll(roomRef.current,window.scrollY||0);rawSetRoom(next)},[]),[n,r]=P.useState(null),a=Xde(),o=sue(e);roomRef.current=e;P.useEffect(()=>{const target=bootHopRef.current;if(!target||typeof window>"u")return;let raf=0,dead=!1,frames=0;const t0=performance.now(),tick=()=>{if(dead||bootHopRef.current!==target)return;if(typeof __XenMainRoomSessionBridge>"u"||__XenMainRoomSessionBridge.bootDone?.())frames++;if(frames>=3||performance.now()-t0>5e3){bootHopRef.current=null;rawSetRoom(target);return}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);return()=>{dead=!0;cancelAnimationFrame(raf)}},[]);P.useEffect(()=>{if(typeof window>"u")return;try{if(__XEN_PERSISTABLE_ROOMS.has(e)&&!bootHopRef.current)window.localStorage.setItem(__XEN_ACTIVE_ROOM_KEY,e)}catch{}if(a.spectralForgeEntryScrollIntent)return;const map=__xenReadRoomScrollMap(),savedY=Number(map[e]),targetY=Number.isFinite(savedY)&&savedY>0?Math.round(savedY):0;if(targetY<=0){restoringRef.current=!1;window.scrollTo(0,0);return}restoringRef.current=!0;let cancelled=!1,rafId=0;const start=performance.now(),stop=()=>{cancelled=!0;restoringRef.current=!1;if(rafId)cancelAnimationFrame(rafId);window.removeEventListener("wheel",stop);window.removeEventListener("touchstart",stop);window.removeEventListener("pointerdown",stop);window.removeEventListener("keydown",stop)};window.addEventListener("wheel",stop,{passive:!0});window.addEventListener("touchstart",stop,{passive:!0});window.addEventListener("pointerdown",stop,{passive:!0});window.addEventListener("keydown",stop,{passive:!0});const attempt=()=>{if(cancelled)return;const maxScroll=Math.max(0,(document.documentElement.scrollHeight||0)-window.innerHeight);if(maxScroll>=targetY-12){window.scrollTo(0,targetY);stop();return}if(performance.now()-start>1400){if(maxScroll>0)window.scrollTo(0,Math.min(targetY,maxScroll));stop();return}rafId=requestAnimationFrame(attempt)};rafId=requestAnimationFrame(attempt);return stop},[e]);P.useEffect(()=>{if(typeof window>"u")return;let timer=0;const flush=()=>{if(restoringRef.current)return;__xenSaveRoomScroll(roomRef.current,window.scrollY||0)},onScroll=()=>{if(restoringRef.current)return;if(timer)return;timer=window.setTimeout(()=>{timer=0;flush()},160)};window.addEventListener("scroll",onScroll,{passive:!0});window.addEventListener("pagehide",flush);window.addEventListener("beforeunload",flush);return()=>{if(timer)clearTimeout(timer);window.removeEventListener("scroll",onScroll);window.removeEventListener("pagehide",flush);window.removeEventListener("beforeunload",flush)}},[]);return{room:e,setRoom:t,roomLeaveGuardRef:leaveGuard,familyRequestedActive:n,setFamilyRequestedActive:r,spectralForgeEntryUploadState:a,xenpolarShortcutActive:o}}function Jde({chrome:e,auxPanels:t,soundPaletteActions:n,corePanels:r}){return{chrome:e,auxPanels:t,soundPaletteActions:n,resonancePanels:r}}function Zde({presetMenus:e,waveControls:n,overtoneControls:r}){return{...e,...n,...r}}function eme({activity:e,canvas:t,audioReadiness:n,gridCursor:r,installationGate:a}){return{...e,...t,...n,...r,...a}}function tme({resonanceFxUiState:e,sharedFormatters:t,schwarmMaterialOptions:n,liveMastering:r}){return{collectiveMemory:{collectiveMemoryEnabled:e.collectiveMemoryEnabled,setCollectiveMemoryEnabled:e.setCollectiveMemoryEnabled,collectiveMemoryWindow:e.collectiveMemoryWindow,setCollectiveMemoryWindow:e.setCollectiveMemoryWindow,collectiveMemoryUi:e.collectiveMemoryUi,updateCollectiveMemoryUi:e.updateCollectiveMemoryUi,collectiveMemoryMonitor:e.collectiveMemoryMonitor},sharedFormatters:t,psychedelicSpiral:{psychedelicSpiralEnabled:e.psychedelicSpiralEnabled,setPsychedelicSpiralEnabled:e.setPsychedelicSpiralEnabled,psychedelicSpiralUi:e.psychedelicSpiralUi,setPsychedelicSpiralUi:e.setPsychedelicSpiralUi,psychedelicSpiralFollow:e.psychedelicSpiralFollow,setPsychedelicSpiralFollow:e.setPsychedelicSpiralFollow,updatePsychedelicSpiralSource:e.updatePsychedelicSpiralSource,psychedelicSpiralMonitor:e.psychedelicSpiralMonitor},enterHoldPsyFx:{enterHoldPsyFxEnabled:e.enterHoldPsyFxEnabled,setEnterHoldPsyFxEnabled:e.setEnterHoldPsyFxEnabled,enterHoldPsyFxUi:e.enterHoldPsyFxUi,setEnterHoldPsyFxUi:e.setEnterHoldPsyFxUi},schwarm:{schwarmEnabled:e.schwarmEnabled,setSchwarmEnabled:e.setSchwarmEnabled,schwarmUi:e.schwarmUi,setSchwarmUi:e.setSchwarmUi,schwarmMaterialOptions:n,updateSchwarmSource:e.updateSchwarmSource,schwarmMonitor:e.schwarmMonitor},runtimeMonitors:{controlPerfMonitor:e.controlPerfMonitor,transientRuntimeMonitor:e.transientRuntimeMonitor},liveMastering:r}}function nme(e){return"resonanceFxUiState"in e?tme(e):e}function rme(e){const{collectiveMemory:t,sharedFormatters:n,psychedelicSpiral:r,enterHoldPsyFx:a,schwarm:o,runtimeMonitors:i,liveMastering:s}=nme(e);return{...t,...n,...r,...a,...o,...i,...s}}function ame(e){return"source"in e&&"session"in e&&"exportActions"in e&&"timeline"in e}function ome(e){return{source:{recordingSourceMode:e.recordingSourceMode,setRecordingSourceMode:e.setRecordingSourceMode},session:{recordingState:e.recordingState,stopRecording:e.stopRecording,discardRecording:e.discardRecording,startRecording:e.startRecording,formatDuration:e.formatDuration,addRecordingMarker:e.addRecordingMarker,setRecordingState:e.setRecordingState,recordingMarkers:e.recordingMarkers,maxRecordingMs:e.maxRecordingMs},exportActions:{downloadRecordingWav:e.downloadRecordingWav,downloadRecordingCropWav:e.downloadRecordingCropWav,downloadRecordingFlac:e.downloadRecordingFlac,flacBusy:e.flacBusy,sendRecordingToMaterialForge:e.sendRecordingToMaterialForge},timeline:{recordingCrop:e.recordingCrop,setRecordingCrop:e.setRecordingCrop,recordingPreviewUrl:e.recordingPreviewUrl,recordingPreviewAudioRef:e.recordingPreviewAudioRef,recordingTimelineRef:e.recordingTimelineRef,handleTimelinePointerDown:e.handleTimelinePointerDown,recordingWaveform:e.recordingWaveform,recordingStereoPeaks:e.recordingStereoPeaks,recordingCropDraft:e.recordingCropDraft,setRecordingCropDraft:e.setRecordingCropDraft,recordingPlayheadMs:e.recordingPlayheadMs,savedCrops:e.savedCrops,addSavedCrop:e.addSavedCrop,toggleSavedCrop:e.toggleSavedCrop,renameSavedCrop:e.renameSavedCrop,removeSavedCrop:e.removeSavedCrop,clearSavedCrops:e.clearSavedCrops,snapMode:e.snapMode,setSnapMode:e.setSnapMode,gridBpm:e.gridBpm,setGridBpm:e.setGridBpm,countsPerBar:e.countsPerBar,setCountsPerBar:e.setCountsPerBar,gridOriginSec:e.gridOriginSec,setGridOriginSec:e.setGridOriginSec,analyzingGrid:e.analyzingGrid,analyzeTakeGrid:e.analyzeTakeGrid,takeAnalysis:e.takeAnalysis,microCorrectCrop:e.microCorrectCrop,addSongPartsAsCrops:e.addSongPartsAsCrops,seekTake:e.seekTake,auditionRange:e.auditionRange,cropLooping:e.cropLooping,stopCropLoop:e.stopCropLoop,getRecordedBuffer:e.getRecordedBuffer}}}function ime(e){if(!e||typeof e!=="object")return e;if(ame(e)){const{source:t,session:n,exportActions:r,timeline:a,...rest}=e;return{...rest,...t,...n,...r,...a}}return{...e}}function sme(e){return"resonanceFxUiState"in e||"collectiveMemory"in e}function lme(e){return sme(e)?rme(e):e}function cme(e){return{parallelEffects:lme(e.parallelEffects),grooveBass:e.grooveBass,recordingTake:ime(e.recordingTake),burstDiagnostics:e.burstDiagnostics}}function ume(e){const t=cme(e),{nParamsUI:n,updateNParams:r,...a}=t.grooveBass;return{...t.parallelEffects,...a,...t.recordingTake,...t.burstDiagnostics}}function dme({stage:e,resonanceControl:t,particleSystem:n,soundPalette:r}){return{...e,...t,...n,...r}}function mme(){return{dronePresets:dg,waveTimbreGradientPresets:uj,waveVolumeGradientPresets:dj,waveOvertoneModes:Vue,waveOvertoneArpRates:que,waveOvertoneArpPatterns:Wue,droneJiOvertones:oc,waveOvertoneMixPresets:mH,waveDecayPresets:mj}}function pme(e){return{setSelectedWaveOvertonePreset:t=>e.setSelectedWaveOvertonePreset(t)}}function hme({corePanelSource:e,soundPaletteActions:t,auxPanelArgs:n}){const r=dme(e),a=mme(),o=pme(t);return{...r,...a,...o,...n}}function fme({chrome:e,resonancePanels:t,auxPanels:n,soundPaletteActions:r}){const a=ume(n),o=hme({corePanelSource:t,soundPaletteActions:r,auxPanelArgs:a});return Eue({chrome:e,resonancePanels:o})}function gme({chrome:e,auxPanels:t,soundPaletteActions:n,stage:r,soundPalette:a,corePanels:o}){const i=eme(r),s=Zde(a),l=Jde({chrome:e,auxPanels:t,soundPaletteActions:n,corePanels:{stage:i,resonanceControl:o.resonanceControl,particleSystem:o.particleSystem,soundPalette:s}});return fme(l)}function bme({contracts:e,topology:t,installation:n,viewport:r}){return{room3Topology:e.room3Topology,room3RuntimeEntry:e.room3RuntimeEntry,topologyScene:{...t.handoffScene,...t.runtimeScene},installationScene:{...n.deviceScene,...n.residentScene},viewportScene:{...r.xenpolarScene,...r.gameArenaScene,...r.spectralForgeEntryScene}}}function yme(e){return{externalAudioUploadFile:e.spectralForgeExternalAudioFile,externalAudioUploadOrigin:e.spectralForgeExternalAudioOrigin,entryScrollIntent:e.spectralForgeEntryScrollIntent,onExternalAudioUploadConsumed:()=>{e.setSpectralForgeExternalAudioFile(null),e.setSpectralForgeExternalAudioOrigin(null)},onEntryScrollIntentConsumed:t=>{e.setSpectralForgeEntryScrollIntent(n=>n?.token===t?null:n)}}}function Sme({contracts:e,topology:t,installation:n,viewport:r}){return bme({contracts:e,topology:t,installation:n,viewport:{xenpolarScene:r.xenpolarScene,gameArenaScene:r.gameArenaScene,spectralForgeEntryScene:yme(r.spectralForgeEntryUploadState)}})}function vme(e){return e==="root-follow"?"Root-Follow-Loop":e==="particle-classic"?"Particle Mute Pattern":e==="keyboard-extension"?"Keyboard Extension":"Material Track"}function Ame({nParamsUI:e,cursorHudHz:t,materialLoopName:n,rootFollowLoopName:r,onOpenMaterialLoopManager:a,onOpenRootFollowLoopManager:o,onOpenDrumPatternManager:i,onOpenBassPatternManager:s,resonanceActionBadges:l,driveActive:c,formatHzCompact:d,onToggleEcho:__onToggleEcho}){return{cursorHudHz:t,hotkeyModeLabel:vme(e.resonanceHotkeyMode),materialLoopName:n,rootFollowLoopName:r,onOpenMaterialLoopManager:a,onOpenRootFollowLoopManager:o,onOpenDrumPatternManager:i,onOpenBassPatternManager:s,materialLoopActive:e.materialLoopActive,rootFollowLoopActive:e.rootFollowLoopActive,materialLoopHotkeysActive:e.resonanceHotkeyMode==="material",rootFollowLoopHotkeysActive:e.resonanceHotkeyMode==="root-follow",octaveActive:l.octave,sustainActive:l.sustain,swellActive:l.swell,dampActive:l.damp,expressionMode:l.expressionMode,echoActive:e.echoOn,/* STRIP-ACTIVE-01: Drums / Bass / Fretboard on → green like Material and Root Follow */drumActive:e.drumActive===true,bassActive:e.bassActive===true,gridActive:e.gridOn===true&&!(typeof __xenGridMuted==='function'&&__xenGridMuted(e)),onToggleEcho:__onToggleEcho,driveActive:c,formatHzCompact:d}}function xme({addLogoMarker:e,...t}){return{...t,onLogoClick:()=>{t.recordingActive&&e()}}}function Mme({addSideMarker:e,...t}){return{...t,addSideMarker:e}}function wme({exportedDrumConfigs:e,nParamsUI:t}){return{exportedDrumConfigs:e,drumConfigMode:t.drumConfigMode,drumPattern:t.drumPattern,drumConfigId:t.drumConfigId,bassPattern:t.bassPattern,bassPatternMode:t.bassPatternMode,bassClipId:t.bassClipId}}function Rme({audioTapMonitor:e,audioBurstRecorder:t,audioPairTherapistStatus:n,rootFollowHealth:r,activeStressScenarioId:a,onChangeStressScenarioId:o,workspacePackageActivationReport:i,audioBurstRuntime:s,exportContext:l,rootFollowRecoveryActions:c}){return{audioTapMonitor:e,audioBurstRecorder:t,audioPairTherapistStatus:n,rootFollowHealth:r,activeStressScenarioId:a,onChangeStressScenarioId:o,workspacePackageActivationReport:i,onStartAudioBurstRecorder:s.start,onStopAudioBurstRecorder:s.stop,onClearAudioBurstRecorder:s.clear,onExportAudioBurstRecorder:()=>s.exportLog(l),...c}}const ep=e=>Math.max(0,Math.min(1,Number.isFinite(e)?e:0));function vH(e,t){const n=ep(e.coherence*.7+(1-e.ballToNearestNodeNormDist)*.15+e.layoutSpread*.15),r=ep(e.constellationFlux*.7+e.myceliumBallSpeed*.3),a=ep((1-e.layoutSpread)*.45+e.coherence*.35+e.constellationBrightness*.2),o=ep(e.maxEnergy*.55+e.nearestNodeEnergy*.25+e.tension*.2),i=ep(e.constellationTension*.5+e.tensionField*.35+e.rawReality*.15),s=ep(e.myceliumBallSpeed*.55+Math.abs(e.constellationCentroidX-.5)*.25+Math.abs(e.constellationCentroidY-.5)*.2),l=ep(e.coherence*.4+(1-e.ballToNearestNodeNormDist)*.35+(1-e.constellationFlux)*.25);return{time:t,descriptors:{cohesion:n,turbulence:r,crystallization:a,pressure:o,fracture:i,orbitality:s,recurrence:l},spectralCentroidHz:e.dominantFreq}}function Cme(e){return"previewSource"in e}function kme(e){return{myceliumSnapshot:e.myceliumSnapshotRef.current,currentTimeSec:e.audioCtx?.currentTime??0,nextAbsoluteStep:e.nexusRefs.current.nextAbsoluteStep??0,rhythmForgeSeed:e.rhythmForgeSeedRef.current}}function Pme({myceliumSnapshot:e,currentTimeSec:t,nextAbsoluteStep:n,rhythmForgeSeed:r}){const a=vH(e,t);return{seed:r,barIndex:Math.max(0,Math.floor((n??0)/16)),descriptors:{...a.descriptors}}}function Ime(e){const t=Cme(e)?kme(e.previewSource):e.preview,{preview:n,previewSource:r,...a}={...e,preview:t};return{...a,drumPatterns:sw,drumKits:Ny,bassPatterns:fF,bassPreviewContext:Pme(t)}}function Eme({selection:e,presetCatalogSource:t,agentActions:n}){return{...e,...t,particleGradientPresets:MP,agentKeys:ej,particleVolumeMax:hF,...n}}function Fme(e){const{updateNParams:t,commitResonanceCursorY:n,nexusRefs:r,...a}=e;return a}function Tme({state:e,gridAndTuning:t,trafficRefs:n,toneActions:r,myzelInstallation:a}){return{...e,...t,...n,...r,...a}}const Rf={open:Jr({...ou.grainy,preset:"custom",powerMode:"rich",windowMs:46,stepMs:18,leadMs:76,startLeadMs:26,microDensity:1.42,sourceSpread:1.14,jitter:.46,maxGrainsPerWindow:58},"grainy"),balanced:Jr({...ou.flowing,preset:"custom",powerMode:"balanced",leadMs:108,startLeadMs:34,stepMs:34,maxGrainsPerWindow:18},"flowing"),pressureSafe:Jr({...ou.flowing,preset:"custom",powerMode:"safe",windowMs:72,stepMs:34,leadMs:92,startLeadMs:34,microDensity:.84,sourceSpread:.82,jitter:.16,maxGrainsPerWindow:22},"flowing"),studioDensity:Jr({...ou.grainy,preset:"custom",powerMode:"rich",windowMs:44,stepMs:16,leadMs:90,startLeadMs:30,microDensity:1.66,sourceSpread:1.18,jitter:.54,maxGrainsPerWindow:64},"grainy"),diagnosticStrict:Jr({...ou.flowing,preset:"custom",powerMode:"safe",windowMs:78,stepMs:38,leadMs:104,startLeadMs:38,microDensity:.76,sourceSpread:.78,jitter:.08,maxGrainsPerWindow:18},"flowing")},Lme={protectMaterialTrack:!0,protectDrums:!0,protectBass:!0,avoidCatchUpBursts:!0},AH={burstRecorderSensitivity:"normal",exposeBrowserAppTherapist:!0,exposeRejectedEvents:!0},Bme={...AH,burstRecorderSensitivity:"strict"},wI={holdGestureLoopWorkletBridge:!0,holdGestureLegacyFallback:!0,deferredSlot:!0,staleFailoverCandidates:!0,workletShadowMirroring:!0,liveReports:!0},Dme={...wI,workletShadowMirroring:!1},RI={holdGestureLoopWorkletBridge:!0,holdGestureLegacyFallback:!1,deferredSlot:!1,staleFailoverCandidates:!1,workletShadowMirroring:!1,liveReports:!1},Nme={...RI,holdGestureLoopWorkletBridge:!1,liveReports:!0};function Qc(e,t,n,r,a,o){return{mode:e,grid:t,customSegmentsPerBar:Number(t),fallbackPressureFloor:n,fallbackFullPressure:r,holdLastValidUnderLoad:a,catchUpOnGrid:o}}const $i={off64:Qc("off","64",.9,1,!1,!1),fallback32Balanced:Qc("fallback","32",.72,.94,!0,!0),fallback32Pressure:Qc("fallback","32",.66,.92,!0,!0),fallback32ParticlePressure:Qc("fallback","32",.68,.92,!0,!0),fallback16Live:Qc("fallback","16",.62,.88,!0,!0),fallback32LiveParticle:Qc("fallback","32",.62,.88,!0,!0),fallback64BalancedParticle:Qc("fallback","64",.72,.94,!0,!0),fallback64StudioParticle:Qc("fallback","64",.78,.98,!0,!0),strict16:Qc("strict","16",.5,.82,!0,!0)};function Cf(e){return{...e,preventCatchUpStorm:!0,preserveTransportContinuity:!0,preserveLastValidPitch:!0,voiceEngineMode:"legacy"}}function kf(e,t,n,r,a,o){return{mode:e,enabled:t,minAmbientMotionScale:n,attackMs:r,releaseMs:a,preserveRingWaveMotion:!0,preserveImpactImpulse:!0,impactPreserveWindowMs:o}}function Pf(e,t,n,r,a,o){return{mode:e,enabled:t,pressureFloor:n,fullEffectPressure:r,minAudioIntentScale:a,minFlushAdmissionScale:o,preserveStrongImpacts:!0,smoothAfterCrisisDistribution:!0}}function If(e){return{timeBasis:"hybrid",preserveStrongImpacts:!0,...e}}function Ef(e,t,n,r,a){return{admissionMode:e,maxDeferralMs:t,staleDropMs:n,preserveStrongAttacks:r,specialPathIsolation:a}}function Ff(e){return{...e,stableLanes:Lme,diagnostics:e.diagnostics??AH}}const CI={"open-687":Ff({id:"open-687",label:"Open",lineage:"6.8.7-style openness",summary:"More events are allowed to sound; suitable when musical density matters more than strict pressure safety.",granularRootFollow:Cf({mode:"grainy",settings:Rf.open,quantization:$i.off64,densityReductionUnderLoad:.12,lateGrainStrategy:"short-catch-up",staleWindowMs:42,overloadStrategy:"reduce-density"}),particles:If({intentMode:"open",catchUpStrategy:"smear",crisisMode:"off",smoothBeforeThin:!0,maxMicroDelayMs:18,pyramidMaxSubdivision:2,liberationMaxEventsPerWindow:8,maxAudioIntentsPerFrame:14,ambientMotion:kf("off",!1,1,600,900,180),loadReduction:Pf("off",!1,1,1,1,1),quantization:$i.off64,preferDiverseImpacts:!1}),waveStarter:Ef("open",14,30,!0,wI)}),balanced:Ff({id:"balanced",label:"Balanced",lineage:"gemeinsamer Ausgangspunkt",summary:"Preserves Root Follow flow and protects particles/Wave Starter without heavy thinning.",granularRootFollow:Cf({mode:"flowing",settings:Rf.balanced,quantization:$i.fallback32Balanced,densityReductionUnderLoad:.12,lateGrainStrategy:"smear",staleWindowMs:96,overloadStrategy:"continue-last-valid"}),particles:If({intentMode:"diverse",catchUpStrategy:"smear",crisisMode:"quantization-loosening",smoothBeforeThin:!0,maxMicroDelayMs:14,pyramidMaxSubdivision:2,liberationMaxEventsPerWindow:6,maxAudioIntentsPerFrame:10,ambientMotion:kf("gentle",!0,.82,650,1100,180),loadReduction:Pf("soft-taper",!0,.78,.96,.78,.78),quantization:$i.fallback64BalancedParticle,preferDiverseImpacts:!0}),waveStarter:Ef("defer",8,18,!0,Dme)}),"pressure-safe-6879":Ff({id:"pressure-safe-6879",label:"Drucksicher",lineage:"6.8.79-artige Entlastung",summary:"Reduces pressure and catch-up waves; particles are shaped more aggressively as audio intents.",granularRootFollow:Cf({mode:"flowing",settings:Rf.pressureSafe,quantization:$i.fallback32Pressure,densityReductionUnderLoad:.42,lateGrainStrategy:"drop",staleWindowMs:22,overloadStrategy:"continue-last-valid"}),particles:If({intentMode:"pressure-safe",catchUpStrategy:"drop",crisisMode:"quantization-pyramid",smoothBeforeThin:!0,maxMicroDelayMs:12,pyramidMaxSubdivision:4,liberationMaxEventsPerWindow:4,maxAudioIntentsPerFrame:7,ambientMotion:kf("gentle",!0,.76,520,950,190),loadReduction:Pf("adaptive-thin",!0,.72,.96,.62,.64),quantization:$i.fallback32ParticlePressure,preferDiverseImpacts:!0}),waveStarter:Ef("pressure-gated",7,14,!0,RI)}),"live-protection":Ff({id:"live-protection",label:"Live-Schutz",lineage:"Stabile Lanes zuerst",summary:"Material Track, drum/bass, and Root Follow continuity are protected; particles sacrifice detail early.",granularRootFollow:Cf({mode:"flowing",settings:Rf.pressureSafe,quantization:$i.fallback16Live,densityReductionUnderLoad:.48,lateGrainStrategy:"freeze",staleWindowMs:20,overloadStrategy:"continue-last-valid"}),particles:If({intentMode:"soloistic",catchUpStrategy:"jump",crisisMode:"stability-first",smoothBeforeThin:!1,maxMicroDelayMs:8,pyramidMaxSubdivision:2,liberationMaxEventsPerWindow:3,maxAudioIntentsPerFrame:5,ambientMotion:kf("viscous",!0,.66,420,900,220),loadReduction:Pf("adaptive-thin",!0,.68,.94,.58,.6),quantization:$i.fallback32LiveParticle,preferDiverseImpacts:!0}),waveStarter:Ef("pressure-gated",6,12,!0,RI)}),"studio-density":Ff({id:"studio-density",label:"Studio Density",lineage:"Dichte bewusst erlauben",summary:"Allows more grains and particles but raises diagnostic warnings earlier for browser/app pressure.",granularRootFollow:Cf({mode:"grainy",settings:Rf.studioDensity,quantization:$i.off64,densityReductionUnderLoad:.16,lateGrainStrategy:"short-catch-up",staleWindowMs:38,overloadStrategy:"reduce-density"}),particles:If({intentMode:"textural",catchUpStrategy:"smear",crisisMode:"quantization-liberation",smoothBeforeThin:!0,maxMicroDelayMs:20,pyramidMaxSubdivision:2,liberationMaxEventsPerWindow:9,maxAudioIntentsPerFrame:15,ambientMotion:kf("gentle",!0,.86,700,1250,170),loadReduction:Pf("soft-taper",!0,.84,.99,.82,.84),quantization:$i.fallback64StudioParticle,preferDiverseImpacts:!0}),waveStarter:Ef("defer",10,22,!0,wI)}),"diagnostic-strict":Ff({id:"diagnostic-strict",label:"Diagnostic Strict",lineage:"Strict-Test-/Vergleichsmodus",summary:"Strict drop/reject visibility for harness and browser/app comparisons.",granularRootFollow:Cf({mode:"flowing",settings:Rf.diagnosticStrict,quantization:$i.strict16,densityReductionUnderLoad:.55,lateGrainStrategy:"drop",staleWindowMs:16,overloadStrategy:"continue-last-valid"}),particles:If({intentMode:"pressure-safe",catchUpStrategy:"drop",crisisMode:"stability-first",smoothBeforeThin:!1,maxMicroDelayMs:6,pyramidMaxSubdivision:1,liberationMaxEventsPerWindow:2,maxAudioIntentsPerFrame:4,ambientMotion:kf("viscous",!0,.6,360,820,240),loadReduction:Pf("emergency-thin",!0,.62,.9,.44,.46),quantization:$i.strict16,preferDiverseImpacts:!0}),waveStarter:Ef("pressure-gated",5,10,!1,Nme),diagnostics:Bme})},Ome=["open-687","balanced","pressure-safe-6879","live-protection","studio-density","diagnostic-strict"];function F2(e){return CI[e??"balanced"]??CI.balanced}const T2=e=>CI[e]?e:"balanced";function _me(e){const t=F2(e.activePresetId),n=F2(e.particlePresetId),r=F2(e.waveStarterPresetId);return{activePresetId:t.id,particlePresetId:n.id,waveStarterPresetId:r.id,particleCrisisMode:e.particleCrisisMode,particleAmbientMotionMode:e.particleAmbientMotionMode,particleLoadReductionMode:e.particleLoadReductionMode,rootFollowQuantizationMode:e.rootFollowQuantizationMode,rootFollowQuantizationGrid:e.rootFollowQuantizationGrid,rootFollowQuantizationCustomSegments:e.rootFollowQuantizationCustomSegments,rootFollowVoiceEngineMode:e.rootFollowVoiceEngineMode,particleQuantizationMode:e.particleQuantizationMode,particleQuantizationGrid:e.particleQuantizationGrid,particleQuantizationCustomSegments:e.particleQuantizationCustomSegments,presetIds:Ome,selectedPreset:t,selectedParticlePreset:n,selectedWaveStarterPreset:r,currentGranularMode:e.currentGranularMode,currentGranularSettings:e.currentGranularSettings,audioBurstRecorder:e.audioBurstRecorder,onPresetChange:a=>{const o=T2(a);e.setActivePresetId(o),e.setParticlePresetId(o),e.setWaveStarterPresetId(o)},onParticlePresetChange:a=>e.setParticlePresetId(T2(a)),onWaveStarterPresetChange:a=>e.setWaveStarterPresetId(T2(a)),onParticleCrisisModeChange:a=>e.setParticleCrisisMode(a),onParticleAmbientMotionModeChange:a=>e.setParticleAmbientMotionMode(a),onParticleLoadReductionModeChange:a=>e.setParticleLoadReductionMode(a),onRootFollowQuantizationModeChange:a=>e.setRootFollowQuantizationMode(a),onRootFollowQuantizationGridChange:a=>e.setRootFollowQuantizationGrid(a),onRootFollowQuantizationCustomSegmentsChange:a=>e.setRootFollowQuantizationCustomSegments(a),onRootFollowVoiceEngineModeChange:a=>e.setRootFollowVoiceEngineMode(a),onParticleQuantizationModeChange:a=>e.setParticleQuantizationMode(a),onParticleQuantizationGridChange:a=>e.setParticleQuantizationGrid(a),onParticleQuantizationCustomSegmentsChange:a=>e.setParticleQuantizationCustomSegments(a),onApplyGranularRootFollowPreset:()=>e.applyGranularRootFollowSettings(t.granularRootFollow.settings,t.granularRootFollow.mode)}}function zme({nParamsUI:e,updateNParams:t}){return{rootFollowGranulation:{mode:e.rootFollowLoopGranulationMode,settings:e.rootFollowGranularSettings},updateRootFollowGranularSettings:(n,r)=>t({rootFollowGranularSettings:n,rootFollowLoopGranulationMode:r})}}function jme({uiPolicyState:e,rootFollowGranulationSource:t,audioBurstRecorder:n}){const{rootFollowGranulation:r,updateRootFollowGranularSettings:a}=zme(t);return{activePresetId:e.performanceCrisisPresetId,particlePresetId:e.particleCrisisPresetId,waveStarterPresetId:e.waveStarterCrisisPresetId,particleCrisisMode:e.particleCrisisMode,particleAmbientMotionMode:e.particleAmbientMotionMode,particleLoadReductionMode:e.particleLoadReductionMode,rootFollowQuantizationMode:e.rootFollowQuantizationMode,rootFollowQuantizationGrid:e.rootFollowQuantizationGrid,rootFollowQuantizationCustomSegments:e.rootFollowQuantizationCustomSegments,rootFollowVoiceEngineMode:e.rootFollowVoiceEngineMode,particleQuantizationMode:e.particleQuantizationMode,particleQuantizationGrid:e.particleQuantizationGrid,particleQuantizationCustomSegments:e.particleQuantizationCustomSegments,currentGranularMode:r.mode,currentGranularSettings:Jr(r.settings,r.mode),audioBurstRecorder:n,setActivePresetId:e.setPerformanceCrisisPresetId,setParticlePresetId:e.setParticleCrisisPresetId,setWaveStarterPresetId:e.setWaveStarterCrisisPresetId,setParticleCrisisMode:e.setParticleCrisisMode,setParticleAmbientMotionMode:e.setParticleAmbientMotionMode,setParticleLoadReductionMode:e.setParticleLoadReductionMode,setRootFollowQuantizationMode:e.setRootFollowQuantizationMode,setRootFollowQuantizationGrid:e.setRootFollowQuantizationGrid,setRootFollowQuantizationCustomSegments:e.setRootFollowQuantizationCustomSegments,setRootFollowVoiceEngineMode:e.setRootFollowVoiceEngineMode,setParticleQuantizationMode:e.setParticleQuantizationMode,setParticleQuantizationGrid:e.setParticleQuantizationGrid,setParticleQuantizationCustomSegments:e.setParticleQuantizationCustomSegments,applyGranularRootFollowSettings:a}}function Gme(e){return"drumPatterns"in e&&"drumKits"in e&&"bassPatterns"in e&&"bassPreviewContext"in e}function Hme(e){return Gme(e)?e:Ime(e)}function Vme(e){return"onStartAudioBurstRecorder"in e&&"onStopAudioBurstRecorder"in e&&"onExportAudioBurstRecorder"in e}function Wme(e){return Vme(e)?e:Rme(e)}function qme(e){return"activePresetId"in e&&"currentGranularSettings"in e&&"applyGranularRootFollowSettings"in e}function Qme(e){return qme(e)?e:jme(e)}function Ume(e){return"particleGradientPresets"in e&&"agentKeys"in e&&"particleVolumeMax"in e}function Kme(e){return Ume(e)?e:Eme(e)}function $me(e){return"nParamsUI"in e&&"gridTempoBpm"in e&&!("trafficRefs"in e)&&!("toneActions"in e)}function Xme(e){return $me(e)?e:Tme(e)}function Yme({materialTrack:e,burstDiagnostics:t,performanceCrisis:n,resonanceControl:r,particleSystem:a}){return{materialTrackPanelProps:Hme(e),burstDiagnosticsPanelProps:Wme(t),performanceCrisisPanelProps:_me(Qme(n)),resonanceControlRuntimeProps:Fme(Xme(r)),particleSystemRuntimeProps:Kme(a)}}function Jme({roomGate:e,resonanceScreenMount:t,roomSceneMount:n,performanceCrisisPanelMount:r}){return{...e,...t,...n,...r}}function Zme({room:e,setRoom:xsSetRoom,resonanceScreen:t,roomScenes:n,performanceCrisisPanelProps:r}){return Tue({...t,room:e,...n,setRoom:xsSetRoom,performanceCrisisPanelProps:r})}function epe({room:e,setRoom:xsSetRoom,resonanceScreen:t,roomScenes:n,performanceCrisisPanelProps:r}){const a=Jme({roomGate:{room:e,setRoom:xsSetRoom},resonanceScreenMount:{resonanceScreen:t},roomSceneMount:{roomScenes:n},performanceCrisisPanelMount:{performanceCrisisPanelProps:r}});return Zme(a)}function tpe({exportContextSource:e,recovery:t,...n}){return{...n,exportContext:e,rootFollowRecoveryActions:t}}function npe({selection:e,particlePresets:t,agentActions:n}){return{selection:e,presetCatalogSource:{particlePresets:t},agentActions:n}}function rpe({materialTrack:e,burstDiagnostics:t,performanceCrisis:n,resonanceControl:r,particleSystem:a}){return{materialTrack:e,burstDiagnostics:tpe(t),performanceCrisis:n,resonanceControl:r,particleSystem:npe(a)}}const Wl={enabled:!0,volume:.72,carrier:.78,sub:.55,formant:.7,overtone:.62,drive:.58,air:.5},tp=(e,t=1.5)=>Number.isFinite(e)?Math.max(0,Math.min(t,e)):0,ape=e=>({enabled:e?.enabled??Wl.enabled,volume:tp(e?.volume??Wl.volume,1.5),carrier:tp(e?.carrier??Wl.carrier),sub:tp(e?.sub??Wl.sub),formant:tp(e?.formant??Wl.formant),overtone:tp(e?.overtone??Wl.overtone),drive:tp(e?.drive??Wl.drive),air:tp(e?.air??Wl.air)}),ipe=()=>({obs:0,raw:0}),spe=e=>{const t=e.createBuffer(1,Math.max(1,e.sampleRate),e.sampleRate),n=t.getChannelData(0);for(let r=0;r<n.length;r+=1)n[r]=Math.random()*2-1;return t};function lpe(e,t,n,r){if(t._semanticDevice)return t._semanticDevice;if(!e||!n||typeof n.connect!="function")return null;const a=e.createOscillator(),o=e.createOscillator(),i=e.createGain(),s=e.createGain(),l=e.createOscillator(),c=e.createBufferSource(),d=e.createBiquadFilter(),p=e.createGain(),f=e.createGain();a.type="triangle",o.type="square",l.type="sawtooth",i.gain.value=1e-4,s.gain.value=0,p.gain.value=1e-4,f.gain.value=1e-4,c.buffer=r??spe(e),c.loop=!0,d.type="lowpass",d.frequency.value=120,d.Q.value=.5,a.connect(s),s.connect(o.frequency),o.connect(i),l.connect(d),c.connect(d),d.connect(p),i.connect(f),p.connect(f),f.connect(n),a.start(),o.start(),l.start(),c.start();const b={modulatorA:a,modulatorB:o,fmOutput:i,crossModIndex:s,rawSub:l,rawNoise:c,rawFilter:d,rawOutput:p,deviceMaster:f};return t._semanticDevice=b,b}const upe=(e,t=0)=>Number.isFinite(e)?Number(e):t,co=(e,t=0,n=1,r=t)=>{const a=upe(e,r);return Math.max(t,Math.min(n,a))},dpe=()=>{const t=new Float32Array(1024);for(let n=0;n<1024;n+=1){const r=n/1023*2-1;t[n]=Math.tanh(Math.sin(r*Math.PI*2.1)*1.45+r*.58)*.92}return t},mpe=()=>({relationEnergy:0,interference:0,sparkle:0});function hpe(e,t,n){if(t._topologicalResonator)return t._topologicalResonator;if(!e||!n||typeof n.connect!="function")return null;const r=[];for(let p=0;p<3;p+=1){const f=e.createOscillator(),b=e.createGain();f.type=p===0?"sine":p===1?"triangle":"sine",b.gain.value=1e-4,f.connect(b),r.push({osc:f,gain:b,fmSends:[]})}r.forEach((p,f)=>{r.forEach((b,g)=>{if(f===g)return;const y=e.createGain();y.gain.value=0,p.osc.connect(y),y.connect(b.osc.frequency),p.fmSends[g]=y})});const a=e.createGain();a.gain.value=1e-4;const o=e.createWaveShaper();o.curve=dpe(),o.oversample="2x",a.connect(o);const i=e.createGain();i.gain.value=1e-4;const l=[.014,.021,.031,.043].map(p=>{const f=e.createDelay(.12),b=e.createGain(),g=e.createGain();return f.delayTime.value=p,b.gain.value=.22,g.gain.value=1e-4,f.connect(b),b.connect(f),f.connect(g),g.connect(i),o.connect(f),{delay:f,feedback:b,wet:g}}),c=e.createGain();c.gain.value=1e-4,r.forEach(p=>{p.gain.connect(c),p.gain.connect(a)}),i.connect(c),c.connect(n),r.forEach(p=>p.osc.start());const d={voices:r,interferenceInput:a,interferenceShaper:o,combFilters:l,combSum:i,masterGain:c};return t._topologicalResonator=d,d}function gpe(e,t,n,r){return{semantic:lpe(e,t,n,r),topological:hpe(e,t,n)}}const nt=(e,t=0,n=1)=>Number.isFinite(e)?Math.max(t,Math.min(n,e)):t,ype=()=>({tension:0,rawTension:0,voidPressure:0,splash:0});function Spe(e,t,n,r,a){t.tension=0,t.rawTension=0,t.voidPressure=0,t.splash=0,n.obs=0,n.raw=0,r.relationEnergy=0,r.interference=0,r.sparkle=0,e.myzelMasterGain?.gain.setTargetAtTime(1e-4,a,.05),e.myzelConstellationGains.forEach(o=>o.gain.setTargetAtTime(1e-4,a,.04)),e.myzelDriveGain?.gain.setTargetAtTime(1,a,.06),e.myzelColorPostGain?.gain.setTargetAtTime(1,a,.06),e.myzelAirSend?.gain.setTargetAtTime(1e-4,a,.05),e.myzelAirWetGain?.gain.setTargetAtTime(1e-4,a,.08),e.myzelAirFeedback?.gain.setTargetAtTime(.35,a,.08),e._semanticDevice?.deviceMaster.gain.setTargetAtTime(1e-4,a,.05),e._topologicalResonator?.masterGain.gain.setTargetAtTime(1e-4,a,.05)}// P3: retire only explicitly owned Myzel nodes after a finite OFF fade.
// Never traverse nexusRefs as a whole: it also contains protected music lanes.
function __xenRetireMyzelNodes(ctx,nodes,masters=[],seconds=.16){
 const owned=new Set();
 function collect(value){if(!value||typeof value!=='object'||owned.has(value))return;
  if(typeof value.disconnect==='function'){owned.add(value);return;}
  if(Array.isArray(value)){for(const child of value)collect(child);}
  else if(Object.prototype.toString.call(value)==='[object Object]'){for(const child of Object.values(value))collect(child);}
 }
 for(const node of nodes)collect(node);
 if(!owned.size)return;
 const now=ctx.currentTime,fade=ctx.state==='running'?seconds:0;
 for(const master of masters)try{master?.gain.cancelScheduledValues(now);master?.gain.setTargetAtTime(0,now,.02);}catch{}
 for(const node of owned)if(typeof node.stop==='function')try{node.stop(now+fade);}catch{}
 const detach=()=>{for(const node of owned)try{node.disconnect();}catch{}};
 if(fade>0)setTimeout(detach,Math.ceil(fade*1000)+8);else detach();
}
const __xenLegacyMyzelFields=['myzelCarrierOsc','myzelSubOsc','myzelCarrierGain','myzelSubGain','myzelBodyGain','myzelLowpass','myzelPan','myzelDriveGain','myzelDriveShaper','myzelColorPostGain','myzelAirSend','myzelAirWetGain','myzelAirDelay','myzelAirFeedback','myzelAirHighpass','myzelMasterGain','myzelFormantFilters','myzelFormantGains','myzelOvertoneOscs','myzelOvertoneGains','myzelConstellationFilter','myzelConstellationOscs','myzelConstellationGains','_semanticDevice','_topologicalResonator'];
function __xenParkLegacyMyzel(ctx,refs){
 const nodes=__xenLegacyMyzelFields.map(key=>refs[key]);
 const masters=[refs.myzelMasterGain,refs.myzelAirWetGain,refs._semanticDevice?.deviceMaster,refs._topologicalResonator?.masterGain];
 for(const key of __xenLegacyMyzelFields)refs[key]=Array.isArray(refs[key])?[]:null;
 __xenRetireMyzelNodes(ctx,nodes,masters);
}
/* DEAD-MYZEL-01: the old Mycelium colour voice (vpe) never ran: Tpe passes myzelEnabled && !installationAudible, and
   myzelEnabled and installationSoundEnabled are only ever set together (toggle, Nodal autostart, leave, session, cold room).
   What stays is the park branch with its old dependencies, so legacy nodes built elsewhere (warmup) are still parked. */
function Ape(e){const{audioCtx:t,nexusActive:n,nexusRefs:r,myzelEnabled:a,myzelTopologyMode:o,nParamsUI:i,getInterpreterMyzelBaseHz:s,ensureMyzelSynth:l,refs:c,policies:d}=e;P.useEffect(()=>{if(!t)return;const b=r.current;Spe(b,c.myzelAudioFieldEnvelopeRef.current,c.semanticInteractionEnvelopeRef.current,c.topologicalResonatorEnvelopeRef.current,t.currentTime);c.myzelFieldSpaceBoostRef.current=0;__xenParkLegacyMyzel(t,b)},[t,n,r,a,o,i.bassRootMode,i.bassRootHz,s,l,d.myzelDriveEnabled,d.droneMinFreq,d.droneMaxFreq])}const MH=(e,t,n)=>Math.min(n,Math.max(t,e)),eS=e=>{if(!e)return null;if(e.toLowerCase()==="root")return 1;const t=e.match(/(\d+)\/(\d+)/);if(!t)return null;const n=Number(t[1]),r=Number(t[2]);return!Number.isFinite(n)||!Number.isFinite(r)||r===0?null:n/r},xpe=e=>Object.entries(e??{}).map(([t,n])=>({label:t,ratio:eS(t),amount:MH(n??0,0,1)})).filter(t=>t.ratio!==null&&t.amount>.01).sort((t,n)=>n.amount-t.amount).slice(0,3),Mpe=(e,t)=>{const n=eS(e);if(!n||!t.length)return 0;let r=0;for(const a of t){const o=Math.abs(Math.log2(n/a)*1200),i=MH(1-o/130,0,1);i>r&&(r=i)}return r},bt=(e,t,n)=>Math.min(n,Math.max(t,e)),c0=(e,t,n)=>e+(t-e)*bt(n,0,1),Ppe=(e,t,n)=>myzelGCreate(e,t,n),Ipe=()=>({nodeOsc:null,nodeOvertoneOsc:null,nodeColorOsc:null,nodeNoiseSource:null,nodeHoldGain:null,nodeAccentGain:null,nodeColorGain:null,nodeNoiseGain:null,nodeDriveGain:null,nodeDriveShaper:null,nodeMasterGain:null,nodePan:null,nodeFilter:null,demoRootOsc:null,demoRootSubOsc:null,demoRootGain:null,demoRootSubGain:null,demoRootFilter:null,demoRootPan:null,demoRootMasterGain:null,activeNodeLabel:null,activeNodeKey:null,activeNodeFreq:0,lastAccentAt:-1/0,wasActive:!1,activationStartedAt:-1/0,relationTensionEnv:0,relationTensionRaw:0,voidPressureEnv:0,tensionReleaseSplash:0}),Epe=(e,t,n)=>myzelGUpdate(e,t,n);function Fpe(e){const{installationAudible:installationAudible=true,audioCtx:t,myzelEnabled:n,myzelTopologyMode:r,myzelTopologyModeRef:a,nParamsUI:o,getInterpreterMyzelBaseHz:i,getLiveMasterBus:s,refs:l,policies:c}=e,d=P.useRef(i),p=P.useRef(s),f=P.useRef(c.isInstallationResidentBallCouplingActive);d.current=i,p.current=s,f.current=c.isInstallationResidentBallCouplingActive,P.useEffect(()=>{if(!t)return;const active=n&&installationAudible;if(active){const b=p.current(t,"space");Ppe(t,l.myzelLegacyAudioRef.current,b)}const g=A=>{Epe(t,l.myzelLegacyAudioRef.current,{enabled:A,audible:installationAudible,mode:"installation",couplingEnabled:f.current(l.installationSharedFieldActiveRef.current,l.installationFieldConfigRef.current),rootHz:o.bassRootMode==="fixed"?o.bassRootHz:d.current(),snapshot:l.myceliumSnapshotRef.current,mix:l.myzelInstallationMixRef.current})};if(!n||!installationAudible){g(!1);return}let y=0;const x=()=>{g(!0),y=requestAnimationFrame(x)};return y=requestAnimationFrame(x),()=>cancelAnimationFrame(y)},[t,n,r,a,o.bassRootMode,o.bassRootHz,installationAudible])}function Tpe(e){Ape({...e,myzelEnabled:e.myzelEnabled&&!e.installationAudible}),Fpe({...e,installationAudible:e.installationAudible&&!e.installationHumMuted})}const Lpe=({installationFieldConfig:e,installationFieldConfigRef:t,savedResidentConstellations:n,room3BodyEnabled:r,room3BodyEnabledRef:a,room3BodyControls:o,room3BodyControlsRef:i})=>{P.useEffect(()=>{t.current=e},[e,t]),P.useEffect(()=>{bH(n)},[n]),P.useEffect(()=>{a.current=r},[r,a]),P.useEffect(()=>{i.current=o},[o,i])},Bpe=({myzelTopologyMode:e,myzelTopologyModeRef:t,myzelInstallationMix:n,myzelInstallationMixRef:r,myzelInterpreterMix:a,myzelInterpreterMixRef:o,myzelCentralColorMixer:i,myzelCentralColorMixerRef:s})=>{P.useEffect(()=>{t.current=e},[e,t]),P.useEffect(()=>{r.current=n},[n,r]),P.useEffect(()=>{o.current=a},[a,o]),P.useEffect(()=>{s.current=ape(i)},[i,s])},Dpe=({nodalDeviceMatrix:e,nodalDeviceMatrixRef:t})=>{P.useEffect(()=>{t.current=eT(e)},[e,t])},Npe=e=>{Lpe(e),Bpe(e),Dpe(e)},Ope=e=>{const t=P.useCallback((a,o)=>{e(i=>tI(i,a,{enabled:o}))},[e]),n=P.useCallback((a,o)=>{e(i=>tI(i,a,{amount:o}))},[e]),r=P.useCallback((a,o,i)=>{e(s=>qae(s,a,o,i))},[e]);return{handleNodalDeviceEnabledChange:t,handleNodalDeviceAmountChange:n,handleNodalDeviceTargetChange:r}},Fd=()=>({tension:0,slimLayers:0,rawReality:0,maxEnergy:0,dominantFreq:0,activeNodeLabel:null,activeNodeId:null,activeNodeFreq:0,cursorNormalizedX:.5,cursorNormalizedY:.5,myceliumBallSpeed:0,nodeEnergyByLabel:{},layoutSpread:0,nearestNodeLabel:null,nearestNodeId:null,nearestNodeFreq:0,nearestNodeEnergy:0,ballToNearestNodeNormDist:1,coherence:.5,tensionField:0,constellationRatios:[1.25,1.5,1.875],constellationTension:0,constellationFlux:0,constellationBrightness:.5,constellationCentroidX:.5,constellationCentroidY:.5,myzelRelationTension:0,myzelVoidPressure:0,myzelLocalRoughness:0,myzelLocalBrightness:.5,myzelLocalBody:.5,myzelLocalFormant:.5,myzelSpatialWavefolder:0,myzelSpatialFormant:0,myzelSpatialShimmer:0,myzelSpatialBitcrusher:0,myzelSpatialSub:0,myzelSpatialResonator:0,myzelSpatialGrainBlur:0,myzelSpatialDrive:0,myzelSpatialChorus:0,myzelSpatialSpectralTilt:.5,myzelSpatialQ:.35,myzelClusterMass:0,myzelGestaltAsymmetry:0,myzelGestaltLinearity:0,myzelPaletteGlassAir:.28,myzelPaletteMetalCluster:0,myzelPaletteReedFormant:0,myzelPaletteUnstableNoise:0,myzelPaletteWarmChoir:.72,myzelNearestPresetId:null,myzelNearestPresetLabel:null,myzelNearestPrimaryFamily:null,myzelNearestAuraStrength:0,myzelNearestAuraRadius:0,myzelNearestModuleTypes:[],myzelTopologicalRelations:[],nodalRelationLayer:null,myzelTopologicalRelationCount:0,myzelPrimaryRelationInterference:0,myzelPrimaryRelationSparkle:0,myzelPrimaryRelationRatioA:1,myzelPrimaryRelationRatioB:1}),vn=(e,t,n)=>Math.min(n,Math.max(t,e)),wH=(e,t)=>vn(e/t,0,1),tu=(e,t,n)=>e+(t-e)*n,_pe=e=>{if(!e)return null;if(e.toLowerCase()==="root")return 1;const t=e.match(/(\d+)\/(\d+)/);if(!t)return null;const n=Number(t[1]),r=Number(t[2]);return!Number.isFinite(n)||!Number.isFinite(r)||r===0?null:n/r},zpe=e=>Object.entries(e.nodeEnergyByLabel).map(([t,n])=>{let r=n;return t===e.activeNodeLabel&&(r+=.24),t===e.nearestNodeLabel&&(r+=.18),[t,r]}).sort((t,n)=>n[1]-t[1]).slice(0,3),jpe=e=>{let t=e;for(;t<240;)t*=2;for(;t>2600;)t/=2;return vn(t,220,2800)};function IT(e,t){const n=vn(t,0,1),r=vn(e.maxEnergy,0,1),a=vn(e.rawReality,0,1),o=vn(e.tension,0,1),i=vn(e.slimLayers,0,1),s=wH(e.myceliumBallSpeed,12),l=vn(e.constellationTension??0,0,1),c=vn(e.constellationFlux??0,0,1),d=vn(e.constellationBrightness??.5,0,1),p=vn(((r-.5)*.18+(a-.5)*.1+(d-.5)*.12)*n,-.16,.16),f=vn((s*.13+o*.05+c*.08)*n,0,.22),b=vn((s*.06+(1-i)*.04+c*.05+l*.03)*n,0,.14),g=1-vn(e.cursorNormalizedY,0,1),y=vn(e.cursorNormalizedX*.5+g*.2+d*.3,0,1),x=tu(240,2800,y),A=vn(e.layoutSpread,0,1),M=tu(9.5,1.8,A),v=vn((r*.55+e.nearestNodeEnergy*.2+l*.15+c*.1)*n,0,1),w=vn(.04+v*.18+s*.04+g*.02*n+d*.03,0,.32);return{filterBias:p,vibratoBias:f,flangerBias:b,formantCenterHz:x,formantQ:M,formantWet:w}}function ET(e,t,n,r,a){const o=vn(t,0,1),i=wH(e.myceliumBallSpeed,12),s=vn(e.layoutSpread,0,1),l=vn(e.coherence,0,1),c=vn(e.tensionField,0,1),d=1-vn(e.ballToNearestNodeNormDist,0,1),p=vn(e.cursorNormalizedX,0,1),f=1-vn(e.cursorNormalizedY,0,1),b=zpe(e),g=(e.constellationRatios?.length?e.constellationRatios:[1.25,1.5,1.875]).slice(0,3),y=[1.25+p*.45,1.5+s*.22,1.875-f*.18],x=b.map(([N],W)=>{const V=_pe(N)??(N?.toLowerCase()==="root"?1:null),U=y[W]??1.25+W*.25,H=a==="field"?U:a==="ji"?V??U:V?tu(U,V,.72):U,q=g[W]??U,K=vn(.18+c*.22+i*.1+(e.constellationFlux??0)*.16,.12,.58);return tu(H,q,K)});for(;x.length<3;)x.push(y[x.length]??1.5);const A=b.map(([,N])=>vn(N,0,1.25));for(;A.length<3;)A.push(0);const M=Math.max(.001,A.reduce((N,W)=>N+W,0)),v=A.map((N,W)=>{const V=N/M,U=W===0?1:W===1?.78:.6,H=.018+V*.14,q=a==="field"?H*(.75+s*.35):H,K=1+(e.constellationTension??0)*.22+(e.constellationFlux??0)*.28;return vn(q*U*(.38+o*.95)*K,.004,.22)}),w=vn(p*.62+f*.38,0,1),k=x.map((N,W)=>jpe(n*N*(W===0?6:W===1?8:10))).map((N,W)=>{if(r==="scanner"){const U=.82+w*(.42+W*.05)+(e.constellationBrightness??.5)*.08;return N*U}if(r==="orbit"){const U=.92+i*.1+W*.015+(.5-Math.abs(p-.5))*.06;return N*U}const V=.84+d*.2+c*.12;return N*V}).map(N=>vn(N,170,3600)),I=A.map((N,W)=>{const V=N/M,U=r==="pressure"?.42+d*.7+c*.18:r==="orbit"?.4+l*.42+i*.12:.38+w*.5,H=1+(e.constellationTension??0)*.25+(e.constellationFlux??0)*.32;return vn((.04+V*.16)*U*o*(W===0?1:.8)*H,.008,.3)}),E=vn(r==="pressure"?tu(2.6,11,d*.68+c*.32):r==="orbit"?tu(2.4,7.2,i*.55+l*.45):tu(2.8,9,l*.58+(1-s)*.42),1.6,11),F=((e.constellationCentroidX??.5)-.5)*.42,L=vn((r==="orbit"?(p-.5)*(.95+i*.5):r==="scanner"?(p-.5)*.55:(p-.5)*.28)+F,-.98,.98),B=vn(r==="pressure"?(c*.08+i*.04+(e.constellationTension??0)*.06+(e.constellationFlux??0)*.08)*o:r==="orbit"?(i*.06+(1-l)*.03+(e.constellationFlux??0)*.08)*o:(w*.025+(1-l)*.03+(e.constellationBrightness??.5)*.03+(e.constellationFlux??0)*.05)*o,0,.2),O=vn(r==="pressure"?tu(260,1900,c*.34+e.rawReality*.22+d*.2+(e.constellationBrightness??.5)*.24):tu(360,2800,(1-s)*.22+e.maxEnergy*.16+(1-e.rawReality)*.08+l*.22+(e.constellationBrightness??.5)*.2+(e.constellationFlux??0)*.12),220,3600),T=vn((.035+o*.12)*(.5+d*.14+e.maxEnergy*.2+(e.constellationTension??0)*.16+(e.constellationFlux??0)*.12),.015,.26),_=vn((.045+o*.16)*(.46+e.maxEnergy*.36+(e.constellationTension??0)*.12+(e.constellationFlux??0)*.16),.015,.34),G=vn(.03+o*.1+e.rawReality*.025+(e.constellationBrightness??.5)*.03,.015,.18),j=vn(.04+(1-s)*.04+o*.05+(e.constellationTension??0)*.03,.02,.22);return{baseHz:n,masterGain:_,bodyGain:T,carrierGain:G,subGain:j,overtoneRatios:x,overtoneGains:v,formantCenters:k,formantGains:I,formantQ:E,lowpassHz:O,pan:L,shimmer:B}}const oo=(e,t,n)=>Math.min(n,Math.max(t,e)),RH=(e,t,n)=>{const r=oo(t,0,1),a=oo(e.constellationFlux??0,0,1),o=oo(e.constellationTension??e.tensionField??0,0,1),i=oo(e.constellationBrightness??.5,0,1),s=oo(e.coherence??0,0,1),l=oo((e.myceliumBallSpeed??0)/12,0,1),c=oo((1-(e.layoutSpread??0))*.62+(e.nearestNodeEnergy??0)*.38,0,1),d=oo(e.constellationCentroidX??.5,0,1),p=oo(e.constellationCentroidY??.5,0,1),f=oo(Math.abs(d-.5)*1.45+Math.abs(p-.5)*.8,0,1),b=oo(l*(1-s*.42)+a*.25,0,1),g=oo(n.roughness*.55+o*.3+a*.22+(1-s)*.16+f*.12,0,1),y=oo(n.air*.58+i*.26+a*.16+(1-c)*.12,0,1);return{gateGlobal:oo(r*(.72+n.coupling*.28)+a*.14,0,1),gateBody:oo(r*.58+a*.32+o*.18,0,1),gateShimmer:oo(r*.34+i*.38+y*.22,0,1),motion:l,coherence:s,tension:o,brightness:i,density:c,asymmetry:f,drift:b,roughness:g,air:y}},Q4={rootLevel:.62,ballLevel:.34,nodeLevel:.78,ballToneLevel:1,decay:.72,ballToneMode:"grid",webLevel:.7};new Map(fc.map(e=>[e.label,e.ratio]));const Gpe=(e,t,n)=>myzelRandomEffectAssignments(fc.map((r,a)=>({x:t*.1+Math.random()*t*.8,y:n*.1+Math.random()*n*.8,freq:e*r.ratio,energy:0,label:r.label,ratio:r.ratio,tuningCents:0,residentId:`resident-${a}-${Math.random().toString(36).slice(2,7)}`,residentSystem:"ji",residentMode:"chromatic",residentStepIndex:a,residentMuted:!1,isCustomResident:!1})));
const jr=(e,t,n)=>Math.min(n,Math.max(t,e));
const U4=(e,t,n)=>{let r=Number.isFinite(e)&&e>0?e:t;for(;r<t;)r*=2;for(;r>n;)r/=2;return jr(r,t,n)};
const K4={modeRatioMul:[1,1,1,1],modeGainMul:[1,1,1,1],qMul:1,exciterMul:1,noiseMul:1,pulseMul:1,highpassMul:1,lowpassMul:1,preDriveMul:1,postDriveMul:1,masterMul:1,groupBias:{}};
const $4={metallic:{modeRatioMul:[1,1.08,1.26,1.48],modeGainMul:[.86,1.02,1.18,1.26],qMul:1.18,exciterMul:.95,noiseMul:.92,pulseMul:1.08,highpassMul:1.16,lowpassMul:1.08,preDriveMul:1.08,postDriveMul:1.14,masterMul:1,groupBias:{shimmer:1.16,roughness:1.12}},vocal_choir:{modeRatioMul:[1,1.18,1.5,2.06],modeGainMul:[.82,1.18,1.14,.84],qMul:1.12,exciterMul:.88,noiseMul:.82,pulseMul:.96,highpassMul:.96,lowpassMul:.92,preDriveMul:.94,postDriveMul:1.02,masterMul:1,groupBias:{formant:1.22,shimmer:1.06}},reed_drone:{modeRatioMul:[1,1.14,1.78,2.58],modeGainMul:[.94,1.02,1.06,.84],qMul:1.08,exciterMul:.96,noiseMul:1.08,pulseMul:1.04,highpassMul:1.04,lowpassMul:.94,preDriveMul:1.08,postDriveMul:1.04,masterMul:1,groupBias:{formant:1.08,roughness:1.1}},pulse_matrix:{modeRatioMul:[1,1.12,1.62,2.1],modeGainMul:[.92,1.04,1.12,1],qMul:1.05,exciterMul:1.15,noiseMul:.9,pulseMul:1.22,highpassMul:1.04,lowpassMul:1.04,preDriveMul:1.12,postDriveMul:1.08,masterMul:1.02,groupBias:{roughness:1.08,shimmer:1.06}},glass_pipe:{modeRatioMul:[1,1.34,1.92,2.6],modeGainMul:[.56,.94,1.22,1.34],qMul:1.34,exciterMul:.84,noiseMul:.74,pulseMul:.94,highpassMul:1.3,lowpassMul:1.22,preDriveMul:.9,postDriveMul:1.12,masterMul:.98,groupBias:{fundamental:.84,formant:1.1,shimmer:1.24}},membrane_bloom:{modeRatioMul:[1,1.06,1.32,1.74],modeGainMul:[1.28,1.02,.76,.52],qMul:.82,exciterMul:1.22,noiseMul:.78,pulseMul:.9,highpassMul:.7,lowpassMul:.82,preDriveMul:1.08,postDriveMul:.94,masterMul:1.08,groupBias:{fundamental:1.22,shimmer:.72,roughness:.82}},bronze_reed:{modeRatioMul:[1,1.18,1.74,2.48],modeGainMul:[.88,1.08,1.02,.8],qMul:1.14,exciterMul:.96,noiseMul:1.12,pulseMul:1.06,highpassMul:1.06,lowpassMul:.96,preDriveMul:1.12,postDriveMul:1.08,masterMul:1.02,groupBias:{formant:1.1,roughness:1.16}},dust_bow:{modeRatioMul:[1,1.26,1.62,2.14],modeGainMul:[.92,1.02,1.08,1],qMul:1.02,exciterMul:.82,noiseMul:1.26,pulseMul:.88,highpassMul:1.08,lowpassMul:.92,preDriveMul:.98,postDriveMul:1.04,masterMul:1,groupBias:{fundamental:.9,shimmer:1.18,roughness:1.06}},cello:{modeRatioMul:[1,1.12,1.52,2.02],modeGainMul:[1.12,1.02,.88,.68],qMul:.94,exciterMul:1.02,noiseMul:.86,pulseMul:.94,highpassMul:.84,lowpassMul:.88,preDriveMul:1.04,postDriveMul:.98,masterMul:1.06,groupBias:{fundamental:1.14,formant:1.04}},saxophon:{modeRatioMul:[1,1.2,1.68,2.32],modeGainMul:[.94,1.1,1.04,.82],qMul:1.1,exciterMul:1.02,noiseMul:1.08,pulseMul:1,highpassMul:1.02,lowpassMul:.96,preDriveMul:1.1,postDriveMul:1.06,masterMul:1.02,groupBias:{formant:1.12,roughness:1.08}}};
const Hpe=e=>({...K4,...$4[e]??{},groupBias:{...K4.groupBias,...$4[e]?.groupBias??{}}});
const En=(e,t)=>({id:e,duration:t.duration??.22,attack:t.attack??.006,q:t.q??3.5,highpassHz:t.highpassHz??80,lowpassHz:t.lowpassHz??2600,noiseGain:t.noiseGain??0,bodyGain:t.bodyGain??1,voices:t.voices??[]});