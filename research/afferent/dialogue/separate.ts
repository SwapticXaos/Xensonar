import {blank,rate,type Stereo} from './score';
declare const __XenFFT:{fft(re:Float64Array,im:Float64Array,inverse?:boolean):void};
const size=4096, bins=size/2+1, hop=512, bands=84;
const win=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/size));
function frame(x:Stereo,t:number,re:Float64Array,im:Float64Array){
 const start=t*hop-size/2;
 for(let j=0;j<size;j++){
   const k=start+j;
   re[j]=(x[0][k]??0)*win[j];im[j]=(x[1][k]??0)*win[j];
 }
 __XenFFT.fft(re,im);
}
const band=Int16Array.from({length:bins},(_,k)=>Math.max(0,Math.min(bands-1,Math.floor(10*Math.log2(k*rate/size/56)))));
function analyse(x:Stereo){
 const n=Math.ceil(x[0].length/hop)+1;
 const re=new Float64Array(size),im=new Float64Array(size);
 const mag=new Float32Array(n*bins),desc=new Float32Array(n*bands);
 let power=0;
 for(let t=0;t<n;t++){
  frame(x,t,re,im);
  for(let k=0;k<bins;k++){
   const j=(size-k)%size;
   // Paired bins of the packed stereo FFT cancel interchannel cross terms.
   const p=(re[k]**2+im[k]**2+re[j]**2+im[j]**2)*.5;
   mag[t*bins+k]=Math.sqrt(p);
   desc[t*bands+band[k]]+=p;
   power+=p;
  }
  let norm=0;
  for(let b=0;b<bands;b++){
   const j=t*bands+b;desc[j]=Math.pow(desc[j],.27);norm+=desc[j]**2;
  }
  for(let b=0;b<bands;b++)desc[t*bands+b]/=Math.sqrt(norm+1e-10);
 }
 return {mag,desc,n,power};
}
type Analysis=ReturnType<typeof analyse>;
// A constrained monotone path only decides which spectra to compare.
// No resampling, copying or warping of either performance.
function align(a:Analysis,b:Analysis){
 const n=a.n,radius=Math.min(32,Math.floor(n/5)),width=2*radius+1;
 const cost=new Float64Array(n*width).fill(Infinity), step=new Uint8Array(n*width);
 const offset=(i:number,j:number)=>i*width+j-i+radius;
 const read=(i:number,j:number)=>i<0||j<0||Math.abs(i-j)>radius?Infinity:cost[offset(i,j)];
 function distance(i:number,j:number){
  let dot=0;
  for(let k=0;k<bands;k++)dot+=a.desc[i*bands+k]*b.desc[j*bands+k];
  return Math.max(0,1-dot)+.018*((i-j)/radius)**2;
 }
 cost[offset(0,0)]=0;
 for(let i=1;i<n;i++)for(let j=Math.max(1,i-radius);j<=Math.min(i+radius,n-1);j++){
   const p=offset(i,j);
   const diag=read(i-1,j-1),wide=read(i-1,j-2)+.021+distance(i,j-1)*.5,tall=read(i-2,j-1)+.021+distance(i-1,j)*.5;
   const best=Math.min(diag,wide,tall);
   cost[p]=distance(i,j)+best;step[p]=best===diag?0:best===wide?1:2;
 }
 const ab=new Int32Array(n),ba=new Int32Array(n);
 for(let i=n-1,j=n-1;i>0&&j>0;){
   const code=step[offset(i,j)];
   ab[i]=j;ba[j]=i;
   if(code===1)ba[--j]=i;
   if(code===2)ab[--i]=j;
   i--;j--;
 }
 return {ab,ba};
}
function extract(x:Stereo,a:Analysis,b:Analysis,map:Int32Array,threshold:number){
 const n=x[0].length,out=blank(n),norm=new Float32Array(n);
 const re=new Float64Array(size),im=new Float64Array(size);
 const masks=new Float32Array(a.mag.length);
 const reference=new Float32Array(bins);
 const factor=threshold*Math.min(4,Math.max(.25,Math.sqrt(a.power/(1e-14+b.power))));
 for(let t=0;t<a.n;t++){
   const q=map[t]*bins,offset=t*bins;
   const prev=Math.max(0,q-bins),next=Math.min((a.n-1)*bins,q+bins);
   for(let k=0;k<bins;k++){
     reference[k]=Math.max(b.mag[q+k],.81*b.mag[prev+k],.81*b.mag[next+k]);
   }
   for(let k=0;k<bins;k++){
     const v=a.mag[offset+k];
     const ref=Math.max(reference[k],.65*(reference[k-1]??0),.65*(reference[k+1]??0));
     // Compare a small patch as well as an isolated bin. A quiet valley
     // between two attacks is weak evidence of a missing line.
     let own=0,other=0;
     for(let j=Math.max(0,t-3);j<=Math.min(a.n-1,t+3);j++){
       const r=j*bins+k,s=map[j]*bins+k;
       own+=a.mag[r]**2;other+=b.mag[s]**2;
     }
     const ratio=factor*(.45*ref/(v+1e-14)+.55*Math.sqrt(other/(own+1e-14)));
     const z=Math.max(0,1-ratio*ratio);
     masks[offset+k]=v<1e-9?0:z*z;
   }
 }
 for(let t=0;t<a.n;t++){
   frame(x,t,re,im);
   const p=t*bins;
   for(let k=0;k<bins;k++){
     const m=p+k;
     const s=.54*masks[m]+.13*((k?masks[m-1]:masks[m])+(k<bins-1?masks[m+1]:masks[m]))+.1*((masks[m-bins]??masks[m])+(masks[m+bins]??masks[m]));
     re[k]*=s;im[k]*=s;
     if(k&&k<bins-1){re[size-k]*=s;im[size-k]*=s}
   }
   __XenFFT.fft(re,im,true);
   const start=t*hop-size/2;
   for(let j=Math.max(0,-start);j<Math.min(size,n-start);j++){
      const i=start+j;
      out[0][i]+=re[j]*win[j];out[1][i]+=im[j]*win[j];norm[i]+=win[j]**2;
   }
 }
 for(const channel of out)for(let i=0;i<n;i++)channel[i]/=norm[i];
 return out;
}
export function split(a:Stereo,b:Stereo,follow=true,threshold=1.15){
 const n=a[0].length;
 if(n<4096||n>rate*24||[...a,...b].some(c=>c.length!==n||!c.every(Number.isFinite)))throw RangeError('Ungültige Ausschnitte');
 if(!(threshold>=.5&&threshold<=3))throw RangeError('Schwelle außerhalb des Bereichs');
 const x=analyse(a),y=analyse(b);
 const identity=Int32Array.from({length:x.n},(_,i)=>i);
 const {ab,ba}=follow?align(x,y):{ab:identity,ba:identity};
 const left=extract(a,x,y,ab,threshold),right=extract(b,y,x,ba,threshold);
 return {left,right,offsets:Float32Array.from(ab,(v,i)=>(v-i)*hop/rate)};
}
export type Stems=ReturnType<typeof split>&{a:Stereo,b:Stereo};
export function rms(x:Stereo){
 let s=0;for(const c of x)for(const y of c)s+=y*y;
 return Math.sqrt(s/(2*x[0].length));
}
