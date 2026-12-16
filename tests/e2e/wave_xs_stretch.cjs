'use strict';
// XS-STRETCH-01 (real app, Wave Editor): Pitch / Time with the XS Hybrid engine (default) against the classic granular engine.
//  - the engine selector exists, XS Hybrid is the default, the notice names the engine and the attacks kept
//  - bass: a 55 Hz saw stretched × 1.5 keeps its harmonics clean (harmonic-to-gap ratio), clearly better than granular
//  - attacks: noise bursts stretched × 2 come out without pre-echo and as copies of the original attack
//  - length × 6 (beyond the granular range) works with XS Hybrid, the granular engine refuses it
// Usage: node tests/e2e/wave_xs_stretch.cjs dist/XenSonar_PROBE.html
const {chromium}=require('playwright');const assert=require('node:assert/strict');const path=require('node:path');
const html=path.resolve(process.argv[2]||'dist/XenSonar_PROBE.html');
(async()=>{
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:1000}});const p=await ctx.newPage();
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+html);await p.waitForTimeout(3500);
  await p.evaluate(()=>{
    window.__t={
      ed(){const w=globalThis.__XenWaveUIW01;return w.getEditor([...document.querySelectorAll('canvas')].find(c=>{try{return w.getEditor(c)?.doc?.frames>0&&!!w.getEditor(c).overlay}catch{return false}}))},
      async load(make,seconds){const sr=44100,n=Math.round(sr*seconds),L=make(n,sr);
        const bytes=__XenWaveCoreW01.encodeWav({channels:[L,Float32Array.from(L)],sampleRate:sr,frames:n},{format:'float32'});await __XenSendToWaveEditor.send(new File([bytes],'xs.wav',{type:'audio/wav'}));
        for(let k=0;k<200;k++){const e=(()=>{try{return this.ed()}catch{return null}})();if(e&&e.doc.frames===n&&e.nodes.length===0)break;await new Promise(ok=>setTimeout(ok,100))}
        const e=this.ed();e.doc=__XenWaveCoreW01.setSelection(e.doc,0,0);e.refresh(false);this.orig=Float32Array.from(e.doc.channels[0]);return {frames:e.doc.frames,rate:e.doc.sampleRate}},
      saw(n,sr){return Float32Array.from({length:n},(_,i)=>{let v=0;for(let h=1;h<=20;h++)v+=.2/h*Math.sin(2*Math.PI*55*h*i/sr+h*h*.3);return v})},
      bursts(n,sr){const x=new Float32Array(n);let s=1;this.ons=[];for(let o=Math.round(sr*.15);o<n-sr*.3;o+=Math.round(sr*.3)){this.ons.push(o);for(let i=0;i<sr*.08;i++){s=(s*1664525+1013904223)>>>0;x[o+i]+=.5*(s/4294967296*2-1)*Math.exp(-i/(sr*.012))}}return x},
      harmSNR(){const x=this.ed().doc.channels[0],sr=this.ed().doc.sampleRate,N=1<<16,a=Math.floor((x.length-N)/2),re=new Float64Array(N),im=new Float64Array(N);
        for(let i=0;i<N;i++)re[i]=x[a+i]*(.5-.5*Math.cos(2*Math.PI*i/N));__XenStretch.fft(re,im,N);let eh=0,eo=0;
        for(let k=1;k<N/2;k++){const f=k*sr/N;if(f<30||f>1100)continue;const e=re[k]*re[k]+im[k]*im[k],d=Math.abs(f/55-Math.round(f/55))*55;if(d<3)eh+=e;else if(d>8)eo+=e}return 10*Math.log10(eh/eo)},
      /* the stretched attacks: the original attack o lands near o × factor (outside the attack zones the map runs a little faster), found
         exactly by cross-correlation with the original's first 20 ms; pre-echo = energy 60…8 ms before against the 20 ms attack */
      attacks(f){const y=this.ed().doc.channels[0],x=this.orig,sr=this.ed().doc.sampleRate,W=Math.round(sr*.02);let pre=0,att=0,err=0;
        for(const o of this.ons.slice(1)){let c=0,bc=-1e9;for(let t=Math.round(o*f-sr*.2);t<Math.round(o*f+sr*.2);t++){let s=0;for(let i=0;i<W;i+=2)s+=y[t+i]*x[o+i];if(s>bc){bc=s;c=t}}
          for(let i=c-Math.round(sr*.06);i<c-Math.round(sr*.008);i++)pre+=y[i]*y[i];
          for(let i=0;i<W;i++){att+=y[c+i]*y[c+i];const d=y[c+i]-x[o+i];err+=d*d}}
        return {pre:10*Math.log10(pre/att),err:10*Math.log10(err/att)}},
      state(){const e=this.ed();return {frames:e.doc.frames,past:e.doc.history.past.length,notice:document.querySelector('[data-xwe-pitch-notice]')?.textContent||''}}}});
  const T=code=>p.evaluate(code);
  const apply=async(engine,pitch,time)=>{await p.locator('[data-xwe-pitch-engine]').selectOption(engine);await p.locator('[data-xwe-pitch]').fill(pitch);await p.locator('[data-xwe-time]').fill(time);const before=await T('__t.state().past');await p.locator('[data-xwe-chromatic-action="pitchtime"]').click();
    await p.waitForFunction(b=>{const s=__t.state();return s.past>b||/failed|Out of range|nothing to do|takes up to/.test(s.notice)},before,{timeout:180000});await p.waitForTimeout(300);return T('__t.state()')};
  const undo=async()=>{await T('__t.ed().runEdit("undo")');await p.waitForTimeout(500)};
  await T(`__t.load((n,sr)=>__t.saw(n,sr),4)`);await p.waitForSelector('[data-xwe-pitch-engine]');
  assert.equal(await p.locator('[data-xwe-pitch-engine]').inputValue(),'xs','XS Hybrid is the default engine');
  const notes=[];
  // ---- bass ----
  let st=await apply('xs','0','3/2');assert(/XS-2 Hybrid/.test(st.notice),'the notice names the engine: '+st.notice);const xsBass=await T('__t.harmSNR()');await undo();
  st=await apply('granular','0','3/2');assert(/Granular/.test(st.notice));const grBass=await T('__t.harmSNR()');await undo();
  notes.push('bass harmonics/gaps: XS '+xsBass.toFixed(1)+' dB, granular '+grBass.toFixed(1)+' dB');
  assert(xsBass>35&&xsBass-grBass>10,'XS keeps the bass partials clean: '+notes[0]);
  // ---- attacks ----
  await T(`__t.load((n,sr)=>__t.bursts(n,sr),3)`);
  st=await apply('xs','0','2');assert(/attacks? kept/.test(st.notice),'the notice counts the attacks kept: '+st.notice);const xsAtt=await T('__t.attacks(2)');await undo();
  st=await apply('granular','0','2');const grAtt=await T('__t.attacks(2)');await undo();
  notes.push('attacks ×2: XS pre-echo '+xsAtt.pre.toFixed(1)+' dB copy error '+xsAtt.err.toFixed(1)+' dB; granular pre-echo '+grAtt.pre.toFixed(1)+' dB copy error '+grAtt.err.toFixed(1)+' dB');
  assert(xsAtt.pre<-60,'no pre-echo with XS: '+notes[1]);assert(xsAtt.err<-30,'the attack is a copy of the original: '+notes[1]);
  // ---- range ----
  const past=(await T('__t.state()')).past;st=await apply('granular','0','6');assert(/Out of range/.test(st.notice)&&st.past===past,'granular refuses × 6');
  const fr=(await T('__t.state()')).frames;st=await apply('xs','0','6');assert(Math.abs(st.frames-fr*6)<=2,'XS stretches × 6: '+st.frames+' of '+fr*6);
  assert.deepEqual(errors,[]);console.log('PASS XS-STRETCH-01 Wave Editor (default engine, bass, attacks, range) · '+notes.join(' · '));await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
