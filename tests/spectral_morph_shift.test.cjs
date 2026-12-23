// MORPH-SHIFT-01: a large frequency shift keeps the partial's level. A partial between two bins, shifted by a big ratio, used to have its
// copied lobe anchored at the bin of the largest interpolated magnitude — up to ratio × its offset away from the frequency its phase runs
// at (400 → 1600 Hz at 44.1 kHz: −5.8 dB, × 6: −18 dB). The copy is now centred on the target frequency.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
require('../src/audio/00_dsp_primitives.js');
new Function(fs.readFileSync(path.join(__dirname,'..','src/post-oct/015d-xen-wave-spaint-core-w01.js'),'utf8'))();
const P=globalThis.__XenSpectralPaintCore;
const level=(SR,src,to,lift)=>{
 const n=SR*3,a=SR/2,b=SR*5/2,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.22*Math.sin(2*Math.PI*src*i/SR);
 const rowOf=hz=>P.hzToU(hz,SR)*(P.ROWS-1),d=(rowOf(to)-rowOf(src))/(P.ROWS-1);
 const an=P.analyze({start:0,channels:[x]},SR,a,b),f=P.createFields(an,lift?['gain','dy','dx','lx','ly','lg','lv']:undefined);
 if(lift){f.lg[0].fill(1);f.ly[0].fill(d);f.lv[0].fill(1)}else f.dy[0].fill(d);
 const y=P.render(an,f).channels[0];let e=0;const i0=Math.round(SR*.7),i1=Math.round(SR*1.7);for(let i=i0;i<i1;i++)e+=y[i]*y[i];
 return 10*Math.log10(e/(i1-i0)/(.22*.22/2));
};
test('push: partials between bins shifted up to × 6 keep their level (±1 dB)',()=>{
 for(const [SR,src,to] of [[44100,400,1600],[44100,400,2400],[48000,430,1600],[48000,430,2400],[44100,430,2400]]){
  const l=level(SR,src,to,false);assert.ok(Math.abs(l)<1,SR+' Hz rate, '+src+' → '+to+' Hz: '+l.toFixed(2)+' dB');
 }
});
test('lift layer: the same (the layer runs through the same warp)',()=>{
 for(const [SR,src,to] of [[44100,400,1600],[48000,430,2400]]){const l=level(SR,src,to,true);assert.ok(Math.abs(l)<1,src+' → '+to+' Hz: '+l.toFixed(2)+' dB')}
});
test('the pulled tone is clean: no second component next to it (> 40 dB down within ±200 Hz)',()=>{
 const SR=44100,n=SR*3,a=SR/2,b=SR*5/2,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=.22*Math.sin(2*Math.PI*400*i/SR);
 const rowOf=hz=>P.hzToU(hz,SR)*(P.ROWS-1),an=P.analyze({start:0,channels:[x]},SR,a,b),f=P.createFields(an);f.dy[0].fill((rowOf(1600)-rowOf(400))/(P.ROWS-1));
 const y=P.render(an,f).channels[0],seg=y.subarray(SR/2,SR*3/2),L=seg.length;
 const amp=hz=>{let r=0,i2=0;for(let i=0;i<L;i++){const w=.5-.5*Math.cos(2*Math.PI*i/L);r+=seg[i]*w*Math.cos(2*Math.PI*hz*i/SR);i2-=seg[i]*w*Math.sin(2*Math.PI*hz*i/SR)}return 2*Math.hypot(r,i2)/(L/2)};
 const top=amp(1600);let side=0;for(let hz=1400;hz<=1800;hz+=5)if(Math.abs(hz-1600)>=15)side=Math.max(side,amp(hz));
 assert.ok(20*Math.log10(side/top)<-40,'strongest side component '+(20*Math.log10(side/top)).toFixed(1)+' dB');
});
