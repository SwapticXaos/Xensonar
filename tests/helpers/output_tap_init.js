/* Test helper (init script, before the app loads): every AudioContext that connects to its destination also feeds an AudioWorklet tap.
   The tap keeps the rendered output (what would reach the speakers) with the audio-clock time of each 128-frame block.
   __tapFlush() fetches the blocks, __tapReset() clears them, __tapAnalyse(thr) lists sample jumps (second difference far above the local
   median in 10 ms windows) with their AudioContext time, __tapAround(t) shows the waveform at a time. Measurement only: never in the app. */
(()=>{const code=`class T extends AudioWorkletProcessor{constructor(){super();this.buf=[];this.n=0;this.port.onmessage=e=>{if(e.data==='flush'){this.port.postMessage({chunks:this.buf,t:currentTime});this.buf=[]}}}
process(inp){const a=inp[0];if(a&&a.length){const L=new Float32Array(a[0]);const R=new Float32Array(a[1]||a[0]);this.buf.push([L,R,currentTime])}else this.buf.push([new Float32Array(128),new Float32Array(128),currentTime]);return true}}registerProcessor('xen-test-tap',T);`;
const url='data:application/javascript;charset=utf-8,'+encodeURIComponent(code);
const taps=new WeakMap();window.__taps=[];
const orig=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...rest){const r=orig.call(this,dest,...rest);
 try{if(dest&&typeof AudioDestinationNode!=='undefined'&&dest instanceof AudioDestinationNode){const ctx=dest.context;let t=taps.get(ctx);
  if(!t){const input=ctx.createGain();t={input,node:null,ctx,chunks:[]};taps.set(ctx,t);window.__taps.push(t);
   ctx.audioWorklet.addModule(url).then(()=>{const n=new AudioWorkletNode(ctx,'xen-test-tap',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});const z=ctx.createGain();z.gain.value=0;orig.call(input,n);orig.call(n,z);orig.call(z,ctx.destination);t.node=n;t.start=ctx.currentTime;
    n.port.onmessage=e=>{for(const c of e.data.chunks)t.chunks.push(c)}}).catch(e=>console.warn('tap',e))}
  orig.call(this,t.input)}}catch(e){}
 return r};
window.__tapFlush=()=>Promise.all(window.__taps.filter(t=>t.node&&t.ctx.state!=='closed').map(t=>new Promise(res=>{const n=t.node;const h=e=>{res()};n.port.addEventListener('message',h,{once:true});n.port.postMessage('flush')})));
window.__tapReset=()=>{for(const t of window.__taps)t.chunks=[]};
window.__tapAnalyse=(thr=8)=>{/* the biggest context = the live room; second-difference spikes vs local median */
 const t=window.__taps.filter(t=>t.chunks.length).sort((a,b)=>b.chunks.length-a.chunks.length)[0];if(!t)return null;const n=t.chunks.length*128,L=new Float32Array(n);t.chunks.forEach((c,k)=>L.set(c[0],k*128));
 const sr=t.ctx.sampleRate,d=new Float32Array(n);for(let i=2;i<n;i++)d[i]=Math.abs(L[i]-2*L[i-1]+L[i-2]);
 const W=Math.round(sr*.01),events=[];let rms=0;for(let i=0;i<n;i++)rms+=L[i]*L[i];rms=Math.sqrt(rms/n);
 for(let s=0;s+W<=n;s+=W){const seg=Array.from(d.subarray(s,s+W)).sort((a,b)=>a-b),med=seg[W>>1]+1e-6,mx=seg[W-1];if(mx>thr*Math.max(med,seg[Math.floor(W*.9)])&&mx>0.01){let at=s;for(let i=s;i<s+W;i++)if(d[i]===mx)at=i;events.push({t:+(at/sr).toFixed(3),ctx:+(t.chunks[Math.floor(at/128)][2]+(at%128)/sr).toFixed(4),ratio:+(mx/med).toFixed(1),jump:+mx.toFixed(4)})}}
 return {seconds:+(n/sr).toFixed(2),rms:+rms.toFixed(4),events}};
})();
window.__tapAround=(ctxTime)=>{const t=window.__taps.filter(t=>t.chunks.length).sort((a,b)=>b.chunks.length-a.chunks.length)[0];const sr=t.ctx.sampleRate;const k=t.chunks.findIndex(c=>c[2]+128/sr>ctxTime);if(k<0)return null;
 const at=k*128+Math.round((ctxTime-t.chunks[k][2])*sr),n=t.chunks.length*128,L=new Float32Array(n);t.chunks.forEach((c,j)=>L.set(c[0],j*128));
 const r=(a,b)=>{let s=0;for(let i=Math.max(0,a);i<Math.min(n,b);i++)s+=L[i]*L[i];return +Math.sqrt(s/Math.max(1,b-a)).toFixed(4)};
 return {before20ms:r(at-Math.round(sr*.02),at-8),after20ms:r(at+8,at+Math.round(sr*.02)),samples:Array.from(L.subarray(at-6,at+6),v=>+v.toFixed(3))}};
