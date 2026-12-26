'use strict';
// RFL-ML-DIRECT-01 (real app, probe build): a Melodic Loop pattern with a Nodal track plays in the Root Follow Loop as SYNTHESIS.
// The Root Follow entry carries the note pattern (sourceKind synth, renderMode direct) with the Nodal instrument embedded, exactly
// what the Melodic Loop sends now. Expected:
//   - every Nodal note reaches the Nodal worklet as a note at the followed root (no "missing"/"unprepared" after warm-up),
//   - the pattern's intervals survive (330/220 Hz lines -> frequency ratio 1.5 at any root),
//   - the notes follow the root: a different playfield position gives different note frequencies, same ratio,
//     and a SOUNDING note is retuned when the root moves (like the synth voices),
//   - no granulation: no AudioBufferSourceNode grains and no resident granular worklet for this loop,
//   - sound arrives on the RFL bus, and the left-panned Nodal track is louder on the left.
// Usage: node tests/e2e/rfl_melodic_direct.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await(await b.newContext({viewport:{width:1440,height:2200}})).newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{
  const W=window.AudioWorkletNode;window.__cap={on:false,notes:[],grains:0,resident:0,nodal:new Set(),L:0,R:0,n:0};
  window.AudioWorkletNode=class extends W{constructor(ctx,name,opt){super(ctx,name,opt);
   if(name==='xensonar-raw-resident-v1'&&__cap.on)__cap.resident++;
   if(name==='xensonar-nodal-instrument-v1'){const node=this,pm=this.port.postMessage.bind(this.port);
    this.port.postMessage=(m,t)=>{if(__cap.on&&m&&m.type==='note'&&__cap.nodal.has(node))__cap.notes.push({hz:m.options?.frequency,at:m.startSec});return t?pm(m,t):pm(m)}}}};
  const os=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(){if(__cap.on)__cap.grains++;return os.apply(this,arguments)};
  // the RFL Nodal players connect a mono StereoPanner to the RFL bus: remember the worklets that feed such a panner
  const oc=AudioNode.prototype.connect;AudioNode.prototype.connect=function(dest){const r=oc.apply(this,arguments);
   try{if(this instanceof W&&dest instanceof StereoPannerNode&&dest.channelCountMode==='explicit'&&dest.__xenRflNodal)__cap.nodal.add(this)}catch{}return r};
  const cp=BaseAudioContext.prototype.createStereoPanner;BaseAudioContext.prototype.createStereoPanner=function(){const n=cp.apply(this,arguments);
   const st=new Error().stack||'';if(/__xenRflNodalPlayer|__xenRflEntNote/.test(st)){n.__xenRflNodal=/__xenRflNodalPlayer/.test(st);
    const sp=this.createScriptProcessor(2048,2,2),z=this.createGain();z.gain.value=0;
    sp.onaudioprocess=ev=>{if(!__cap.on)return;const l=ev.inputBuffer.getChannelData(0),r=ev.inputBuffer.getChannelData(1);for(let i=0;i<l.length;i++){__cap.L+=l[i]*l[i];__cap.R+=r[i]*r[i]}__cap.n+=l.length};
    oc.call(n,sp);oc.call(sp,z);oc.call(z,this.destination)}return n};
 });
 await p.goto('file://'+html);await p.waitForTimeout(3500);
 const E=c=>p.evaluate(x=>window.__xenProbe.draw.evalInBundle(x),c);
 await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2000);
 // any material as the library entry that owns the Root Follow config
 const id=await E(`(async()=>{const sr=48000,L=new Float32Array(sr*2);for(let i=0;i<L.length;i++)L[i]=.3*Math.sin(2*Math.PI*220*i/sr);const d=await __XenMultitrackInbox.send({channels:[L,L],sampleRate:sr,name:'ml-direct-owner',origin:'probe',bpm:120,bars:1,enqueue:false});return d.entry.id})()`);
 const config=await E(`(()=>{const key=__XenNodalFactoryTroodleKey,instrument=__XenNodalBuiltinTroodle;
  const notes=[];for(let k=0;k<4;k++)notes.push({id:'n'+k,trackId:'nodal',startBeat:k,durationBeats:k?.5:3.5,lineHz:k%2?330:220,velocity:.9,gate:1,channelIndex:0,octaveOffset:0,gridStepOffset:0});
  notes.push({id:'s0',trackId:'synth',startBeat:.5,durationBeats:.5,lineHz:220,velocity:.6,gate:1,channelIndex:0,octaveOffset:0,gridStepOffset:0});
  return JSON.stringify({sourceKind:'synth',renderMode:'direct',anchorGridStep:0,formantWindowPlan:null,synthPatch:null,
   synthPattern:{bars:1,beatsPerBar:4,stepsPerBar:16,segmentCount:1,baseHz:220,tuning:'12edo',repetitionModel:'octave',activeTrackIds:['nodal','synth'],
    tracks:[{id:'nodal',label:'Nodal',instrumentPreset:key,enabled:true,volume:.9,pan:-.8},{id:'synth',label:'Synth',instrumentPreset:'subPulse',enabled:true,volume:.5,pan:0}],
    notes,nodalInstruments:{[key]:JSON.parse(JSON.stringify(instrument))}}})})()`);
 await E(`ri('rootFollowBankMembership',{entryId:'${id}',enabled:true,activate:true,config:${config}})`);
 const stored=JSON.parse(await E(`JSON.stringify(Object.keys(tg(${config}).synthPattern.nodalInstruments||{}))`));
 assert.deepEqual(stored,['nodal:factory:troodle'],'the entry normalization keeps the embedded Nodal instrument');
 const cv=await p.locator('canvas').first().boundingBox();
 const measure=async(yRatio)=>{await p.mouse.move(cv.x+cv.width*.5,cv.y+cv.height*yRatio);await p.waitForTimeout(900);
  await p.evaluate(()=>{__cap.notes=[];__cap.grains=0;__cap.L=0;__cap.R=0;__cap.n=0;__cap.on=true});await p.waitForTimeout(4200);
  return p.evaluate(()=>{__cap.on=false;return {notes:__cap.notes.slice(),grains:__cap.grains,rmsL:Math.sqrt(__cap.L/Math.max(1,__cap.n)),rmsR:Math.sqrt(__cap.R/Math.max(1,__cap.n))}})};
 await p.mouse.move(cv.x+cv.width*.5,cv.y+cv.height*.6);
 await p.evaluate(()=>{__cap.on=true});
 await E(`__NodalBallGrid.update({rootFollowLoopActive:true,rootFollowLoopId:'${id}'})`);await p.waitForTimeout(2500);
 const a=await measure(.62),c=await measure(.35);
 const stats=JSON.parse(await E('JSON.stringify(__XenRflNodalDirect.stats())')),resident=await p.evaluate(()=>__cap.resident);
 // P7.38.9: releasing the space bar moves sounding synth notes at once, not at the next window
 await E(`(()=>{const play=__xenP7389FastReconnectSynth;window.__reconnects=0;__xenP7389FastReconnectSynth=input=>{const moved=play(input);if(moved)window.__reconnects++;return moved}})()`);
 await p.evaluate(()=>document.activeElement?.blur());await p.keyboard.down('Space');await p.waitForTimeout(250);await p.keyboard.up('Space');await p.waitForTimeout(250);
 const reconnects=await p.evaluate(()=>window.__reconnects);
 await E(`__NodalBallGrid.update({rootFollowLoopActive:false})`);await p.waitForTimeout(600);
 const freqs=r=>[...new Set(r.notes.map(n=>Math.round(n.hz*100)/100))].sort((x,y)=>x-y);
 const fa=freqs(a),fc=freqs(c);
 console.log(JSON.stringify({stats,resident,A:{notes:a.notes.length,freqs:fa,grains:a.grains,rmsL:+a.rmsL.toFixed(4),rmsR:+a.rmsR.toFixed(4)},B:{notes:c.notes.length,freqs:fc,grains:c.grains,rmsL:+c.rmsL.toFixed(4),rmsR:+c.rmsR.toFixed(4)}}));
 assert.equal(errs.length,0,'no page error: '+errs.join(' | '));
 assert.ok(stats.played>=6,'Nodal notes are synthesized in the Root Follow Loop ('+stats.played+')');
 assert.equal(stats.missing,0,'the embedded instrument is found');
 for(const [name,r,f] of [['A',a,fa],['B',c,fc]]){
  assert.ok(r.notes.length>=6,name+': the Nodal worklet receives the pattern notes ('+r.notes.length+')');
  assert.equal(r.grains,0,name+': no AudioBufferSourceNode grains, i.e. no granulation of the Melodic Loop');
  const lo=f[0],hi=f[f.length-1];assert.ok(Math.abs(hi/lo-1.5)<.004,name+': pattern interval kept (330/220 = 1.5, got '+(hi/lo).toFixed(4)+')');
  assert.ok(r.rmsL>1e-3,name+': the Nodal track sounds on the RFL bus');
  assert.ok(r.rmsL>r.rmsR*2,name+': track pan -0.8 is kept (L '+r.rmsL.toFixed(4)+' / R '+r.rmsR.toFixed(4)+')');
 }
 assert.equal(resident,0,'no resident granular worklet for a synthesized loop');
 assert.ok(stats.retuned>=1,'a sounding Nodal note follows a root change (retuned '+stats.retuned+')');
 assert.ok(Math.abs(fa[0]/fc[0]-1)>.01,'the notes follow the root: another playfield position gives other frequencies ('+fa[0]+' vs '+fc[0]+')');
 assert.ok(reconnects>=1,'the released space bar reaches the sounding synth notes ('+reconnects+')');
 // Hybrid: the same loop plus a raw audio block (sample of the owner material). The audio block goes through the sample/granular
 // path (AudioBufferSourceNodes), the Nodal notes stay synthesized.
 // a real sample in the Melodic Loop sample library (IndexedDB), 1 s of 220 Hz as 16-bit WAV
 const sampleId=await E(`(async()=>{const sr=48000,n=sr,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
  for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.round(9000*Math.sin(2*Math.PI*220*i/sr)),true);
  const id='probe-ml-direct-sample',store=await AS('readwrite');await new Promise((ok,no)=>{const r=store.put({id,name:'probe tone',blob:new Blob([b],{type:'audio/wav'}),createdAt:Date.now()});r.onsuccess=ok;r.onerror=()=>no(r.error)});return id})()`);
 await E(`ri('rootFollowBankMembership',{entryId:'${id}',enabled:true,activate:true,config:(()=>{const c=${config};c.synthPattern.tracks.push({id:'audio',label:'Audio',instrumentPreset:'sample:${sampleId}',enabled:true,volume:.7,pan:0});c.synthPattern.activeTrackIds.push('audio');c.synthPattern.notes.push({id:'a0',trackId:'audio',startBeat:2,durationBeats:1,lineHz:220,velocity:.8,gate:1,channelIndex:0,octaveOffset:0,gridStepOffset:0});return c})()})`);
 const played0=JSON.parse(await E('JSON.stringify(__XenRflNodalDirect.stats())')).played;
 await E(`__NodalBallGrid.update({rootFollowLoopActive:true,rootFollowLoopId:'${id}'})`);await p.waitForTimeout(2500);
 const h=await measure(.5),played1=JSON.parse(await E('JSON.stringify(__XenRflNodalDirect.stats())')).played;
 await E(`__NodalBallGrid.update({rootFollowLoopActive:false})`);
 console.log(JSON.stringify({hybrid:{nodalNotes:h.notes.length,grains:h.grains,nodalPlayed:played1-played0}}));
 assert.ok(h.notes.length>=6&&played1-played0>=6,'hybrid: the Nodal notes are still synthesized');
 assert.ok(h.grains>=1,'hybrid: the raw audio block is played as audio (sample/granular path)');
 // RFL-ML-DIRECT-02: an Entrophon track (factory sound) is synthesized too: each note rendered by the C11 kernel at its followed
 // frequency (cached), one buffer source per note, no granulation.
 const ent=JSON.parse(await E(`JSON.stringify((()=>{const key='entrophon:factory:'+Yx[0].id+'@1';const c=${config};
  c.synthPattern.tracks=[{id:'ent',label:'Entrophon',instrumentPreset:key,enabled:true,volume:.9,pan:.6}];c.synthPattern.activeTrackIds=['ent'];
  c.synthPattern.notes=c.synthPattern.notes.filter(n=>n.trackId==='nodal').map(n=>({...n,trackId:'ent'}));delete c.synthPattern.nodalInstruments;
  c.synthPattern.entrophonInstruments={[key]:__xenEntrophonFactoryDefinition(key)};return c})())`));
 await E(`ri('rootFollowBankMembership',{entryId:'${id}',enabled:true,activate:true,config:${JSON.stringify(ent)}})`);
 assert.deepEqual(JSON.parse(await E(`JSON.stringify(Object.keys(tg(${JSON.stringify(ent)}).synthPattern.entrophonInstruments||{}))`)).length,1,'the entry normalization keeps the embedded Entrophon instrument');
 const e0=JSON.parse(await E('JSON.stringify(__XenRflEntrophonDirect.stats())'));
 await E(`__NodalBallGrid.update({rootFollowLoopActive:true,rootFollowLoopId:'${id}'})`);await p.waitForTimeout(3000);
 const ea=await measure(.62);
 const e1=JSON.parse(await E('JSON.stringify(__XenRflEntrophonDirect.stats())')),efreq=JSON.parse(await E('JSON.stringify(__XenRflEntrophonDirect.renderedFrequencies())'));
 const eb=await measure(.35);
 const e2=JSON.parse(await E('JSON.stringify(__XenRflEntrophonDirect.stats())')),efreq2=JSON.parse(await E('JSON.stringify(__XenRflEntrophonDirect.renderedFrequencies())'));
 await E(`__NodalBallGrid.update({rootFollowLoopActive:false})`);
 console.log(JSON.stringify({entrophon:{statsA:e1,freqsA:efreq,statsB:e2,freqsB:efreq2,sourcesA:ea.grains,sourcesB:eb.grains,rmsA:[+ea.rmsL.toFixed(4),+ea.rmsR.toFixed(4)]}}));
 assert.ok(e1.renders-e0.renders>=2&&e1.renderErrors===e0.renderErrors,'Entrophon notes are rendered by the C11 kernel at the followed root');
 assert.ok(e1.exact-e0.exact>=4,'cache hits: notes play from their exact synthesis ('+(e1.exact-e0.exact)+')');
 const pairs=f=>{for(const x of f)for(const y of f)if(Math.abs(y/x-1.5)<.002)return true;return false};
 assert.ok(pairs(efreq),'pattern interval 330/220 kept in the rendered frequencies ('+efreq.join(', ')+')');
 assert.ok(efreq2.length>efreq.length,'a new root renders the notes at new frequencies');
 assert.ok(ea.rmsR>1e-3&&ea.rmsR>ea.rmsL*1.5,'Entrophon sounds on the RFL bus with its track pan +0.6 (L '+ea.rmsL.toFixed(4)+' / R '+ea.rmsR.toFixed(4)+')');
 assert.ok(ea.grains>=4&&ea.grains<=12,'one buffer source per note, no grain stream ('+ea.grains+' sources in 4.2 s for 4 notes per bar)');
 console.log('PASS RFL-ML-DIRECT-01/02: Melodic Loop Nodal and Entrophon notes are synthesized at the followed root, intervals and pan kept, no granulation; raw audio blocks make it a hybrid');
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
