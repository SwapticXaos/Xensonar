const fs=require('fs'),path=require('path');const R=require('path').join(__dirname,'../../')+'/';
new Function(fs.readFileSync(R+'src/audio/00_dsp_primitives.js','utf8'))();
new Function(fs.readFileSync(R+'src/post-oct/015d-xen-wave-spaint-core-w01.js','utf8'))();
const P=globalThis.__XenSpectralPaintCore;
const SR=48000,n=SR*12,a=SR,b=SR*11;const L=new Float32Array(n),Rr=new Float32Array(n);
let s=1;for(let i=0;i<n;i++){s=s*16807%2147483647;const t=i/SR;L[i]=.2*Math.sin(2*Math.PI*220*t)+.1*Math.sin(2*Math.PI*663*t)+.02*(s/2147483647-.5);Rr[i]=L[i]*.9}
const ex={start:0,channels:[L,Rr]};
let t0=performance.now();const an=P.analyze(ex,SR,a,b);const tA=performance.now()-t0;
const f=P.createFields(an);for(const c of [0,1])f.dy[c].fill(.08);
t0=performance.now();P.render(an,f);const tR=performance.now()-t0;
console.log(JSON.stringify({seconds:10,analyzeMs:tA.toFixed(0),renderMs:tR.toFixed(0),frames:an.lay.frames,fftHook:!!globalThis.__XenFFT}));
