const fs=require('fs');new Function(fs.readFileSync(require('path').join(__dirname,'../../src')+'/audio/00_dsp_primitives.js','utf8'))();const J=globalThis.__XenFFT;
(async()=>{const {instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[2]||__dirname+'/fft.wasm'));const X=instance.exports,mem=()=>X.memory.buffer;
for(const N of [512,2048,8192]){
 const wr=new Float32Array(mem(),X.twRe(),N/2),wi=new Float32Array(mem(),X.twIm(),N/2);for(let k=0;k<N/2;k++){wr[k]=Math.cos(2*Math.PI*k/N);wi[k]=-Math.sin(2*Math.PI*k/N)}
 const re=new Float32Array(N),im=new Float32Array(N);for(let i=0;i<N;i++){re[i]=Math.sin(i*.37)+Math.cos(i*.011);im[i]=Math.sin(i*.05)}
 // correctness
 const a=re.slice(),b=im.slice();J.fft(a,b,false);
 const R=new Float32Array(mem(),X.bufRe(),N),I=new Float32Array(mem(),X.bufIm(),N);R.set(re);I.set(im);X.fft(N,0);
 let err=0,ref=0;for(let k=0;k<N;k++){err=Math.max(err,Math.abs(R[k]-a[k]),Math.abs(I[k]-b[k]));ref=Math.max(ref,Math.abs(a[k]))}
 const reps=Math.round(4e6/N);
 const run=f=>{for(let w=0;w<3;w++)for(let r=0;r<reps/10;r++)f();const t=performance.now();for(let r=0;r<reps;r++)f();return (performance.now()-t)*1000/reps};
 const tJ=run(()=>{a.set(re);b.set(im);J.fft(a,b,false)});
 const tW=run(()=>{R.set(re);I.set(im);X.fft(N,0);a.set(R);b.set(I)});
 const tW0=run(()=>{X.fft(N,0)});
 console.log(`N=${N}  JS ${tJ.toFixed(1)} µs  WASM+copy ${tW.toFixed(1)} µs  WASM pure ${tW0.toFixed(1)} µs  speedup ${(tJ/tW).toFixed(2)}x  relErr ${(err/ref).toExponential(1)}`);
}})();
