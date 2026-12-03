'use strict';
// LOOPREC-SEAM-01 (real app): an edited loop (bars trimmed / silent bars added) has soft seams: no jump at the wrap of the loop,
// at the cut, or between audio and the added silent bars. An unedited loop (front = back = 0) stays byte-exact as it was.
// LOOP-EDIT-SMOOTH-01: a PURE trim wraps audio into audio with the Wave Editor Loop Mask's seam repair (no fade to zero, no gap at every wrap);
// a tone whose trimmed wrap would jump is repaired ("continuation" from the take); with silent bars the audio still fades to 0 at its edges.
// The synthetic loop is a constant level (0.5) over 4 bars, the worst case for a hard cut: any cut would be a jump of 0.5.
// Usage: node tests/e2e/looprec_seam.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await (await b.newContext({viewport:{width:1440,height:1000}})).newPage();
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('file://'+html);await p.waitForTimeout(3500);await p.getByRole('button',{name:'Power'}).click();await p.waitForTimeout(2500);
 const r=await p.evaluate(()=>window.__xenProbe.draw.evalInBundle(`(async()=>{
  const rate=48000,bpm=120,bars=4,barFrames=2*rate,buf=new AudioBuffer({length:bars*barFrames,sampleRate:rate,numberOfChannels:2});
  buf.getChannelData(0).fill(.5);buf.getChannelData(1).fill(-.5);
  const src={bars,bpm,beatsPerBar:4,loopStartSec:0,loopEndSec:bars*2};
  const stat=(pcm,from,to)=>{let jump=0;for(let i=Math.max(1,from);i<to;i++)jump=Math.max(jump,Math.abs(pcm.left[i]-pcm.left[i-1]),Math.abs(pcm.right[i]-pcm.right[i-1]));return jump};
  const out={};
  for(const [name,f,k] of [['plain',0,0],['trimFront',-1,0],['trimBack',0,-1],['trimBoth',-1,-1],['padBack',0,2],['padFront',1,0],['trimFrontPadBack',-1,1]]){
   const d=await __xenRackRenderBarEdit(buf,src,f,k,()=>false,null,true),pcm=d.pcm,n=pcm.left.length,
    a0=d.plan.padLeftFrames,a1=a0+Math.max(0,Math.min(d.plan.readEndFrame,bars*barFrames)-d.plan.readStartFrame);
   out[name]={n,a0,a1,first:pcm.left[0],last:pcm.left[n-1],firstAudio:pcm.left[a0],lastAudio:pcm.left[a1-1],mid:pcm.left[(a0+a1)>>1],midR:pcm.right[(a0+a1)>>1],
    jump:stat(pcm,0,n),wrap:Math.abs(pcm.left[0]-pcm.left[n-1])};
  }
  /* a 220 Hz tone: trimming a bar makes the wrap jump (bar ends are not phase-continuous at 120 bpm / 48 kHz for 220.7 Hz) */
  const tone=new AudioBuffer({length:bars*barFrames,sampleRate:rate,numberOfChannels:2});for(let c=0;c<2;c++){const x=tone.getChannelData(c);for(let i=0;i<x.length;i++)x[i]=.5*Math.sin(2*Math.PI*220.7*i/rate+c)}
  for(const [name,f,k] of [['toneTrimFront',-1,0],['toneTrimBack',0,-1]]){const d=await __xenRackRenderBarEdit(tone,src,f,k,()=>false,null,true),L=d.pcm.left,n=L.length;
   const raw=tone.getChannelData(0),a=d.plan.readStartFrame,b=d.plan.readEndFrame,rawWrap=Math.abs(raw[a]-(raw[b-1]+(raw[b-1]-raw[b-2])));
   let rms=0;for(let i=n>>2;i<(n>>2)+4800;i++)rms+=L[i]*L[i];out[name]={rawWrap,wrap:Math.abs(L[0]-(L[n-1]+(L[n-1]-L[n-2]))),jump:stat(d.pcm,0,n),rms:Math.sqrt(rms/4800),n}}
  return JSON.stringify(out)})()`));
 const o=JSON.parse(r);
 // unedited loop: not touched at all
 assert.equal(o.plain.first,.5,'unedited loop plays as recorded (no fade)');assert.equal(o.plain.last,.5);
 for(const k of ['trimFront','trimBack','trimBoth']){const x=o[k];
  assert(x.firstAudio===.5&&x.lastAudio===.5,k+': a pure trim keeps its level at the wrap (no fade to 0, no gap): '+x.firstAudio+' / '+x.lastAudio);
  assert(x.wrap<.01,k+': wrap of the loop is continuous: '+x.wrap)}
 for(const k of ['toneTrimFront','toneTrimBack']){const x=o[k];
  assert(x.rawWrap>.05,k+': the plain cut would jump: '+x.rawWrap);assert(x.wrap<.02,k+': repaired wrap is continuous: '+x.wrap+' (raw '+x.rawWrap+')');
  assert(x.jump<.05,k+': no step bigger than the tone itself moves: '+x.jump);assert(x.rms>.3,k+': level kept: '+x.rms)}
 for(const k of ['trimFront','trimBack','trimBoth','padBack','padFront','trimFrontPadBack']){
  const x=o[k];
  if(['padBack','padFront','trimFrontPadBack'].includes(k)){
  assert.equal(x.firstAudio,0,k+': the audio starts at exactly 0');assert.equal(x.lastAudio,0,k+': the audio ends at exactly 0');
  assert.equal(x.wrap,0,k+': wrap of the loop is continuous (last = first = 0)');}
  assert(x.mid===.5&&x.midR===-.5,k+': the middle of the audio is untouched');
  assert(x.jump<.01,k+': no step between neighbouring samples above 0.01 (a hard cut would be 0.5): '+x.jump);
 }
 assert.deepEqual(errors,[]);
 console.log('looprec_seam OK',JSON.stringify(Object.fromEntries(Object.entries(o).map(([k,v])=>[k,+v.jump.toFixed(5)]))));
 await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
