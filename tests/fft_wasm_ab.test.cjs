// NATIVE-PATH-01 A/B: the C++ FFT (native/dsp/xen_fft.cpp, wasm32) against the JS reference __XenFFT.
// Precision class is kept (f32 kernel for Float32Array, f64 for Float64Array), the contract is identical
// (forward / inverse / normalize), unsupported calls fall back, and the Spectral Paint render is the same.
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const prim=fs.readFileSync(path.join(root,'src/audio/00_dsp_primitives.js'),'utf8');
const core=fs.readFileSync(path.join(root,'src/post-oct/015d-xen-wave-spaint-core-w01.js'),'utf8');
function load(engine,withCore){
 const ctx={console,atob,WebAssembly,Math,Float32Array,Float64Array,Uint8Array,Uint32Array,Int32Array,Map,Set,Error,Object,Array,JSON,Number,performance};
 ctx.globalThis=ctx;ctx.__XEN_FFT_ENGINE=engine;vm.createContext(ctx);vm.runInContext(prim,ctx);if(withCore)vm.runInContext(core,ctx);return ctx;
}
const JS=load('js'),W=load('wasm');
let seed=7;const rnd=()=>((seed=seed*16807%2147483647)/2147483647*2-1);
const dft=(re,im,sign)=>{const n=re.length,or=new Float64Array(n),oi=new Float64Array(n);
 for(let k=0;k<n;k++){let a=0,b=0;for(let t=0;t<n;t++){const p=sign*2*Math.PI*((k*t)%n)/n,c=Math.cos(p),s=Math.sin(p);a+=re[t]*c-im[t]*s;b+=re[t]*s+im[t]*c}or[k]=a;oi[k]=b}return [or,oi]};
const relErr=(ar,ai,br,bi)=>{let e=0,m=0;for(let i=0;i<ar.length;i++){e=Math.max(e,Math.abs(ar[i]-br[i]),Math.abs(ai[i]-bi[i]));m=Math.max(m,Math.abs(br[i]),Math.abs(bi[i]))}return e/(m||1)};

test('engines: JS stays the default, wasm loads on request',()=>{
 assert.equal(JS.__XenFFT.engine,'js');assert.equal(W.__XenFFT.engine,'wasm');
 assert.ok(W.__XenFFT.createWasmFFT(),'module instantiates and passes its self-check');
});
test('accuracy vs exact DFT: wasm is as accurate as the JS FFT in both precisions, forward and inverse',()=>{
 for(const T of [Float32Array,Float64Array])for(const n of [4,8,64,512,1024])for(const inv of [false,true]){
  const xr=new T(n),xi=new T(n);for(let i=0;i<n;i++){xr[i]=rnd();xi[i]=rnd()}
  const [er,ei]=dft(Float64Array.from(xr),Float64Array.from(xi),inv?1:-1);if(inv)for(let i=0;i<n;i++){er[i]/=n;ei[i]/=n}
  const a=[xr.slice(),xi.slice()],b=[xr.slice(),xi.slice()];JS.__XenFFT.fft(a[0],a[1],inv);W.__XenFFT.fft(b[0],b[1],inv);
  const eJ=relErr(a[0],a[1],er,ei),eW=relErr(b[0],b[1],er,ei),lim=T===Float32Array?2e-6:1e-12;
  assert.ok(eW<lim,`${T.name} n=${n} inv=${inv}: wasm ${eW.toExponential(2)}`);
  assert.ok(eW<=Math.max(3*eJ,T===Float32Array?2e-7:1e-14),`${T.name} n=${n} inv=${inv}: wasm ${eW.toExponential(2)} vs JS ${eJ.toExponential(2)}`);
 }
});
test('large sizes agree with the JS FFT; normalize=false and round trip are identical in contract',()=>{
 for(const T of [Float32Array,Float64Array])for(const n of [2048,8192,65536]){
  const xr=new T(n),xi=new T(n);for(let i=0;i<n;i++){xr[i]=rnd();xi[i]=rnd()*.5}
  const a=[xr.slice(),xi.slice()],b=[xr.slice(),xi.slice()];JS.__XenFFT.fft(a[0],a[1],false);W.__XenFFT.fft(b[0],b[1],false);
  const d=relErr(b[0],b[1],a[0],a[1]);assert.ok(d<(T===Float32Array?5e-6:1e-12),`${T.name} n=${n}: ${d.toExponential(2)}`);
  const c=[b[0].slice(),b[1].slice()],e=[b[0].slice(),b[1].slice()];JS.__XenFFT.fft(c[0],c[1],true,false);W.__XenFFT.fft(e[0],e[1],true,false);
  assert.ok(relErr(e[0],e[1],c[0],c[1])<(T===Float32Array?5e-6:1e-12),'inverse without normalize');
  W.__XenFFT.fft(b[0],b[1],true);assert.ok(relErr(b[0],b[1],xr,xi)<(T===Float32Array?1e-5:1e-12),'round trip');
 }
});
test('unsupported calls fall back to the JS FFT with the same result',()=>{
 const cases=[[Float64Array,2],[Float64Array,131072]];
 for(const [T,n] of cases){const xr=new T(n),xi=new T(n);for(let i=0;i<n;i++){xr[i]=rnd();xi[i]=rnd()}
  const a=[xr.slice(),xi.slice()],b=[xr.slice(),xi.slice()];JS.__XenFFT.fft(a[0],a[1]);W.__XenFFT.fft(b[0],b[1]);assert.deepEqual(Array.from(b[0]),Array.from(a[0]),'n='+n)}
 const xr=Array.from({length:16},rnd),xi=new Array(16).fill(0),a=[xr.slice(),xi.slice()],b=[xr.slice(),xi.slice()];
 JS.__XenFFT.fft(a[0],a[1]);W.__XenFFT.fft(b[0],b[1]);assert.deepEqual(b[0],a[0],'plain arrays');
 const m=[new Float32Array(16),new Float64Array(16)];m[0][1]=1;const m2=[m[0].slice(),m[1].slice()];JS.__XenFFT.fft(m2[0],m2[1]);W.__XenFFT.fft(m[0],m[1]);assert.deepEqual(Array.from(m[0]),Array.from(m2[0]),'mixed types');
 assert.throws(()=>W.__XenFFT.fft(new Float64Array(12),new Float64Array(12)),/power of two/);
});
test('workerSource carries the wasm engine and runs standalone',()=>{
 const ctx={atob,WebAssembly,Math,Float32Array,Float64Array,Uint8Array,Uint32Array,Map,Error,Object,JSON};ctx.globalThis=ctx;vm.createContext(ctx);
 vm.runInContext(W.__XenFFT.workerSource(),ctx);assert.equal(ctx.__XenFFT.engine,'wasm');
 const r=new Float64Array(256),i=new Float64Array(256);r[3]=1;ctx.__XenFFT.fft(r,i);assert.ok(Math.abs(Math.hypot(r[5],i[5])-1)<1e-12);
 const js={atob,WebAssembly,Math,Float32Array,Float64Array,Uint8Array,Uint32Array,Map,Error,Object,JSON};js.globalThis=js;vm.createContext(js);
 vm.runInContext(JS.__XenFFT.workerSource(),js);assert.equal(js.__XenFFT.engine,undefined,'JS worker source unchanged');
});
test('Spectral Paint render (10 s stereo pitch shift) matches with the wasm FFT: only last-float32-bit flips (< -130 dB)',()=>{
 const SR=48000,n=SR*6,a=SR,b=SR*5,L=new Float32Array(n),R=new Float32Array(n);let s=3;
 for(let i=0;i<n;i++){s=s*16807%2147483647;const t=i/SR;L[i]=.2*Math.sin(2*Math.PI*220*t)+.1*Math.sin(2*Math.PI*663*t)+.02*(s/2147483647-.5);R[i]=L[i]*.9}
 const out=[];for(const ctx of [load('js',true),load('wasm',true)]){const P=ctx.__XenSpectralPaintCore;
  const an=P.analyze({start:0,channels:[L,R]},SR,a,b),f=P.createFields(an);for(const c of [0,1])f.dy[c].fill(.08);
  const t0=performance.now();const y=P.render(an,f);out.push({y:y.channels,ms:performance.now()-t0,engine:ctx.__XenFFT.engine})}
 let e=0,p=0;for(let c=0;c<2;c++)for(let i=0;i<out[0].y[c].length;i++){e=Math.max(e,Math.abs(out[0].y[c][i]-out[1].y[c][i]));p=Math.max(p,Math.abs(out[0].y[c][i]))}
 // The kernel is f64 like the JS FFT, but its operation order differs (Stockham radix-2 vs radix-4 DIT): the f64 values differ
 // around 1e-16, which can flip the last bit when the render writes its Float32Array output (one float32 ulp ≈ -144 dB at full scale).
 let ulp=0;for(let c=0;c<2;c++)for(let i=0;i<out[0].y[c].length;i++){const x=out[0].y[c][i],z=out[1].y[c][i];if(x!==z){const u=Math.abs(x-z)/Math.max(Math.abs(x),1e-30);if(u>ulp)ulp=u}}
 const db=20*Math.log10(e/p+1e-300);assert.ok(db<-130,'difference '+db.toFixed(1)+' dB');assert.ok(ulp<=2.5e-7,'at most ~2 float32 ulps per sample, got '+ulp.toExponential(2));
 console.log(`# spaint render 4 s stereo: js ${out[0].ms.toFixed(0)} ms, wasm ${out[1].ms.toFixed(0)} ms, difference ${db.toFixed(1)} dB`);
});
