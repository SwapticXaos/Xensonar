'use strict';
/* The "second player": builds and records a short scene without the user interface and reports where that is impossible.
 *   node tools/bindings/second_player.cjs [--out dir] [--try-switch] [--more]
 * --try-switch adds one global switch for Power to a throwaway copy of the test build, to see whether that alone removes the only click.
 * --more adds an own loop from outside and a Nodal melody that is played note by note (see second_player_more.cjs for the single actions).
 * Needs the probe build (node tools/build.cjs --probe) and changes nothing in the app.
 * Every step is booked as
 *   open     works in the shipped page through a global (window.*)
 *   inside   the function exists and needs no control, but only the page's own code can reach it (used here through the test build)
 *   blocked  only a control of the interface does it; the script then presses that one control and goes on
 * The scene: Bohlen-Pierce grid, 96 BPM, own drum pattern, own bass line in Bohlen-Pierce steps, 8 bars recorded.
 * Run it alone: it records in real time, and a second run at the same moment can cause gaps.
 * It then listens to the result: are the kicks on the beat, does the bass play the pitches that were written? */
const {chromium}=require('playwright'),path=require('path'),fs=require('fs');
const root=path.join(__dirname,'../..'),oi=process.argv.indexOf('--out'),outDir=oi>0?path.resolve(process.argv[oi+1]):path.join(root,'dist/second-player');
const BPM=96,BARS=8,BAR=60/BPM*4,ROOT=55,BP=1200*Math.log2(3)/13;
/* step (of 64 = 4 bars of 16), length, Bohlen-Pierce degree */
const LINE=[[0,6,0],[6,2,3],[8,4,4],[14,2,0],[16,6,6],[22,2,4],[24,4,3],[30,2,1],[32,6,0],[38,2,3],[40,4,7],[46,2,6],[48,8,4],[56,4,3],[60,4,1]];
const DRUMS={kick:[0,10,16,22,26],snare:[4,12,20,28,31],hatClosed:[0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30]};
/* melody over 2 bars of 16: step, length, Bohlen-Pierce degree above 220 Hz */
const more=process.argv.includes('--more'),MELODY=[[0,6,7],[6,4,10],[10,6,9],[16,4,6],[20,4,7],[24,8,4]];
const note=(step,how,via,detail='')=>{console.log(how.padEnd(8),step.padEnd(34),via,detail?'· '+detail:'')};
let page=path.join(root,'dist/XenSonar_PROBE.html');
if(process.argv.includes('--try-switch')){const mark='globalThis.__XenLiveStemSource={',html=fs.readFileSync(page,'utf8');if(html.split(mark).length!==2)throw Error('place for the switch not found');
 page=path.join(outDir,'try-switch.html');fs.mkdirSync(outDir,{recursive:true});
 fs.writeFileSync(page,html.replace(mark,()=>`globalThis.__XenTryPower={on:()=>Gr?Promise.resolve():__f447TogglePower({nexusRefs:xn,nexusActive:!1,audioCtx:i,updateNParams:Mr,setNexusActive:xc,resetResonanceTransientState:Mm,ensureAudioReady:Bs,prewarmAudioRuntime:Ju})},`+mark))}
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});try{
 const p=await(await b.newContext({viewport:{width:1500,height:1000}})).newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message.slice(0,200)));
 await p.goto('file://'+page);await p.waitForFunction(()=>window.__xenProbe&&__xenProbe.bridge.available()&&__xenProbe.bridge.bootDone(),null,{timeout:60000});await p.waitForTimeout(1500);
 const inside=code=>p.evaluate(c=>__xenProbe.draw.evalInBundle(c),code);
 /* 1 grid */
 const g=await p.evaluate(async r=>{const ok=__XenLiveGrid.set({tuning:'bp',rootHz:r});await new Promise(f=>setTimeout(f,400));const s=__XenLiveGrid.snapshot();return {ok,t:s.tuning,p:Math.round(s.period)}},220);
 if(!g.ok||g.t!=='bp')throw Error('grid not set '+JSON.stringify(g));note('Grid: Bohlen-Pierce','open','__XenLiveGrid.set','period '+g.p+' cents');
 /* 2 tempo and levels */
 await p.evaluate(x=>__xenProbe.bridge.patch(x),{quantizeBpm:BPM,drumActive:true,drumKit:'dusty_tape',drumVolume:.6,bassActive:true,bassRootMode:'fixed',bassRootHz:ROOT,bassVolume:.3,materialLoopActive:false,rootFollowLoopActive:false});
 await p.waitForTimeout(500);const bpm=await p.evaluate(()=>__xenProbe.bridge.liveClock().bpm);if(bpm!==BPM)throw Error('tempo is '+bpm);
 note('Tempo and levels','inside','__XenMainRoomSessionBridge.patch',bpm+' BPM');
 /* 3 drums */
 const dr=await inside(`(()=>{const m=__mlSharedDrumMachine,D=${JSON.stringify(DRUMS)};let g=wg(__mlGridFromSelection(m.snapshot),2,16);
  for(const l of g.laneOrder)g.laneSteps[l]=Array(32).fill(0);g.stepPrograms={};
  const miss=Object.keys(D).filter(l=>!g.laneOrder.includes(l));for(const [l,s] of Object.entries(D))if(g.laneSteps[l])for(const i of s)g.laneSteps[l][i]=l==='hatClosed'?(i%4?.35:.55):(i===31?.4:.95);
  __f52CommitSharedDrumGrid(g,{newPattern:true});return JSON.stringify({lanes:g.laneOrder,miss,on:Object.values(m.liveEdit.grid.laneSteps).flat().filter(Boolean).length})})()`);
 const d=JSON.parse(dr);if(d.miss.length)throw Error('no such drum lane: '+d.miss+' of '+d.lanes);note('Own drum pattern','inside','__f52CommitSharedDrumGrid',d.on+' hits on 2 bars');
 /* 4 bass */
 const clip={id:'second-player',name:'Second Player',bars:4,stepsPerBar:16,stepCount:64,segmentCount:4,generatorMeta:{},events:LINE.map(([s,n,k],i)=>({id:'n'+i,startStep:s,durationSteps:n*.9,ratioFromRoot:2**(k*BP/1200),octave:0,velocity:.9,accent:s%16?.5:.9}))};
 const id=await inside(`Pce(${JSON.stringify(clip)},{name:'Second Player',params:__XenMainRoomSessionBridge.readBassTimbre()}).id`);
 await p.evaluate(i=>__xenProbe.bridge.patch({bassPatternMode:'clip',bassClipId:i}),id);note('Own bass line','inside','Pce (save clip) + bridge.patch',LINE.length+' notes in Bohlen-Pierce steps');
 /* 5 start */
 const ready=()=>p.evaluate(()=>!!globalThis.__XenLiveStemSource?.get?.());
 if(await ready())note('Start playing','open','already running');
 else if(await p.evaluate(()=>!!globalThis.__XenTryPower)){await p.evaluate(()=>__XenTryPower.on());await p.waitForFunction(()=>!!globalThis.__XenLiveStemSource?.get?.(),null,{timeout:20000});note('Start playing','trial','__XenTryPower.on','one added global, only in the throwaway copy')}
 else{await p.getByRole('button',{name:'Power',exact:true}).click();await p.waitForFunction(()=>!!globalThis.__XenLiveStemSource?.get?.(),null,{timeout:20000});note('Start playing','blocked','Power button','setNexusActive exists only inside the room component')}
 await p.waitForTimeout(1500);
 if(more){
  const id=await p.evaluate(async([BP,step])=>{const sr=48000,n=Math.round(sr*step*16),x=new Float32Array(n);[0,4,7,10,13,10,7,4].forEach((k,i)=>{const f=440*2**(k*BP/1200),a=Math.round(i*2*step*sr);for(let j=0;j<sr*.22&&a+j<n;j++)x[a+j]+=.4*Math.sin(2*Math.PI*f*j/sr)*Math.exp(-j/sr*14)*Math.min(1,j/200)});
   return (await __XenMultitrackInbox.send({channels:[x,x],sampleRate:sr,name:'Second Player Loop',origin:'second-player',bpm:60/step/4,bars:1,enqueue:false})).entry.id},[BP,60/BPM/4]);
  await p.evaluate(id=>__xenProbe.bridge.patch({materialLoopActive:true,materialLoopId:id}),id);note('Own loop','inside','__XenMultitrackInbox.send + patch','sending is open, playing is inside');
  await inside(`(async()=>{const s=__XenLiveStemSource.get(),i=__xenNodalFactoryInstrument('nodal:factory:prism'),h=await __XenNodalLive.createPlayer(s.ctx,s.roleGains.main,{acquire:()=>__XenNodalInstallation.current.acquireVoice(1)});await h.prepare(i);
   const M=${JSON.stringify(MELODY)},log=window.__melody=[];let bar=Math.ceil((__XenLiveTempo.beatAt(s.ctx.currentTime)-__XenLiveTempo.beatAt(GPe)+1)/8)*8+__XenLiveTempo.beatAt(GPe),k=0;window.__melodyTimer=setInterval(()=>{for(;;){const [st,n,d]=M[k],at=__XenLiveTempo.timeAt(bar+st/4);if(at>s.ctx.currentTime+1)return;const hz=220*2**(d*${BP}/1200);
    log.push({at,hz,len:n*${60/BPM/4},ok:!!h.noteOn(i,{frequency:hz,velocity:.8,gain:.5,durationSec:n*${60/BPM/4}},at)});if(++k===M.length){k=0;bar+=8}}},100)})()`);
  note('Melody, note by note','inside','__XenNodalLive.createPlayer / noteOn','the notes are given a time on the common clock');await p.waitForTimeout(1500)}
 /* 6 record: the Master Recorder lives in a component, the stem recorder is open */
 const master=await p.evaluate(()=>typeof globalThis.__XenLiveRecClock?.start==='function'||typeof globalThis.__XenMasterRecorder==='object');note('Record with the Master Recorder',master?'open':'blocked','useMasterRecorder','start and stop exist only inside the hook');
 const record=async sec=>{await p.evaluate(()=>{__XenStemRecorder.configure({mode:'roles',roles:['main','drone','rhythm','space'],tap:'after-eq'});return __XenStemRecorder.start({keep:true}).then(()=>1)});await p.waitForTimeout(sec*1000);
  return inside(`(async()=>{const r=await __XenStemRecorder.stop();const s=__XenStemRecorder.__lastKept();const st=__XenStemRecorder.snapshot();if(!s)throw Error('not recorded: '+JSON.stringify(st));const sr=s.ctx.sampleRate,n=s.done.frames;const out={};
   const pack=x=>{const u=new Uint8Array(x.buffer);let t='';for(let i=0;i<u.length;i+=32768)t+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
   return btoa(t)};
   for(let i=0;i<s.metas.length;i++)if(s.peaks[i]>1e-5)out[s.taps[i].id]=pack(await __xenLongMasterPCM.readFrames(s.metas[i],0,n));
   for(const m of s.metas)await __xenLongMasterPCM.remove(m.id,m.parts);__XenStemRecorder.reset();
   return JSON.stringify({sr,n,first:s.done.first,melody:window.__melody??[],beat:__XenLiveTempo.beatAt(s.done.first/sr)-__XenLiveTempo.beatAt(GPe),gaps:s.done.gaps,missing:s.done.missing,stems:out})})()`).then(JSON.parse)};
 const take=await record((BARS+4.2)*BAR);note('Record '+BARS+' bars','open','__XenStemRecorder.start / stop',(take.n/take.sr).toFixed(1)+' s, gaps '+take.gaps);
 note('Read the recording as sound','inside','__xenLongMasterPCM.readFrames','the open way sends it to the Multitrack');
 /* 7 listen: the bass is on the "main" stem, the drums are on "rhythm" */
 const pcm=k=>{const u=Buffer.from(take.stems[k]||'','base64');return new Float32Array(u.buffer.slice(u.byteOffset,u.byteOffset+u.length))};
 const bass=pcm('main'),drum=pcm('rhythm'),sr=take.sr,step=60/BPM/4*sr;if(!bass.length||!drum.length)throw Error('a stem is silent: '+Object.keys(take.stems));
 const sums=new Map();const energy=(x,from,len)=>{let c=sums.get(x);if(!c){c=new Float64Array(x.length/2+1);for(let i=0;i<x.length/2;i++)c[i+1]=c[i]+x[i*2]**2+x[i*2+1]**2;sums.set(x,c)}const i=Math.max(0,Math.round(from));return c[Math.min(c.length-1,Math.round(from+len))]-c[Math.min(c.length-1,i)]};
 /* where does a pattern of note starts fit best? attack = contrast of the energy just after and just before a start */
 const fit=(x,starts,loop,lo=0,hi=loop*step)=>{let best=[-1e9,lo];const L=loop*step,W=.02*sr;for(let o=lo;o<hi;o+=.001*sr){let v=0;for(let r=0;r<(take.n-W-o)/L;r++)for(const s of starts){const t=o+r*L+s*step;if(t<W||t+W>take.n)continue;const a=energy(x,t,W),z=energy(x,t-W,W);v+=(a-z)/(a+z+1e-6)}if(v>best[0])best=[v,o]}return best[1]};
 /* the app's own clock says where the 2-bar drum loop begins; its attacks must confirm that */
 const clock=((-take.beat%8+8)%8)*4*step,oDrum=fit(drum,DRUMS.kick.concat(DRUMS.snare),32,Math.max(0,clock-.4*step),clock+.4*step);
 console.log('drum attack against the clock',((oDrum-clock)/sr*1000).toFixed(1),'ms');
 /* strongest frequency near every written pitch, compared as Bohlen-Pierce degree */
 const Q=16,low=new Float32Array(Math.floor(bass.length/2/Q)).map((_,i)=>{let v=0;for(let j=0;j<Q;j++)v+=bass[(i*Q+j)*2];return v/Q});/* the written pitches lie below 160 Hz */
 const pitch=(from,len)=>{const n=Math.round(len/Q),at=Math.round(from/Q);let best=[0,0];for(let k=-1;k<9;k+=.05){const w=2*Math.PI*ROOT*2**(k*BP/1200)/sr*Q;let c=0,d=0;for(let i=0;i<n;i++){const v=(low[at+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/n));c+=v*Math.cos(w*i);d+=v*Math.sin(w*i)}const m=c*c+d*d;if(m>best[0])best=[m,k]}return best[1]};
 /* the bass loop is aligned by its pitches (whole steps from the drum loop), then its attacks give the exact time */
 const listen=o=>{let right=0,heard=0;const wrong=[];for(let r=-1;r<4;r++)for(const [s,n,k] of LINE){const t=o+(r*64+s)*step,len=Math.min(n*.8*step,.35*sr);if(t<0||t+.02*sr+len>take.n)continue;heard++;const got=pitch(t+.02*sr,len);Math.abs(got-k)<=.35?right++:wrong.push([s,k,+got.toFixed(2)])}return {right,heard,wrong}};
 let shift=0,most=-1;for(let q=0;q<64;q++){let v=0;for(const [s,n,k] of LINE.slice(0,8)){if(Math.abs(pitch(oDrum+(q+s)*step+.02*sr,Math.min(n*.8*step,.2*sr))-k)<=.35)v++}if(v>most){most=v;shift=q}}
 const near=oDrum+shift*step,oBass=fit(bass,LINE.map(n=>n[0]),64,near-.4*step,near+.4*step),apart=oBass-near,{right,heard,wrong}=listen(oBass);
 console.log('bass notes heard',heard,'on the written pitch',right,wrong.length?JSON.stringify(wrong):'');console.log('bass attack against the drum grid',(apart/sr*1000).toFixed(1),'ms; bass loop starts',shift%32,'steps after a drum loop');
 /* melody: at its time each written pitch must be much stronger than the same pitch is on average over the other notes */
 let melodyOk=true;if(more){const heardNotes=take.melody.map(m=>({...m,f:m.at*sr-take.first})).filter(m=>m.f>0&&m.f+.3*sr<take.n),power=(hz,from)=>{const n=Math.round(.25*sr),w=2*Math.PI*hz/sr;let c=0,d=0;for(let i=0;i<n;i++){const v=bass[(Math.round(from)+i)*2]*(.5-.5*Math.cos(2*Math.PI*i/n));c+=v*Math.cos(w*i);d+=v*Math.sin(w*i)}return c*c+d*d};
  const good=heardNotes.filter(m=>{const others=heardNotes.filter(o=>Math.abs(o.hz-m.hz)>1);return power(m.hz,m.f+.04*sr)>6*others.reduce((a,o)=>a+power(m.hz,o.f+.04*sr),0)/others.length});
  console.log('melody notes heard at their time and pitch',good.length,'of',heardNotes.length,'· refused',take.melody.filter(m=>!m.ok).length);melodyOk=good.length>=heardNotes.length*.9&&heardNotes.length>10}
 /* 8 bars from the start of the 4-bar bass loop as a 16 bit WAV */
 const from=Math.round(shift*step+oDrum+BARS*16*step>take.n?oDrum:oDrum+shift*step),len=Math.min(take.n-from,Math.round(BARS*16*step)),pk=(()=>{let m=0;for(let i=0;i<len*2;i++)m=Math.max(m,Math.abs((bass[from*2+i]||0)+(drum[from*2+i]||0)));return m})(),gain=.89/pk;
 const wav=Buffer.alloc(44+len*4);wav.write('RIFF',0);wav.writeUInt32LE(36+len*4,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(sr,24);wav.writeUInt32LE(sr*4,28);wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(len*4,40);
 for(let i=0;i<len*2;i++)wav.writeInt16LE(Math.round(((bass[from*2+i]||0)+(drum[from*2+i]||0))*gain*32767),44+i*2);
 fs.mkdirSync(outDir,{recursive:true});const file=path.join(outDir,more?'second-player_with-loop-and-melody.wav':'second-player_bohlen-pierce_96bpm.wav');fs.writeFileSync(file,wav);console.log((len/sr).toFixed(2)+' s written to '+file,'(peak was '+pk.toFixed(2)+')');console.log('page errors',errors.length,errors);
 if(!melodyOk||take.gaps||errors.length||right<heard*.9||Math.abs(apart/sr)>.03)process.exitCode=1;
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
