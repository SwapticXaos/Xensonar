// Deliberately give the EQ the hidden targets. One least-squares scalar per
// frequency for the whole take, shared by both channels, same WOLA as the study.
const {__XenFFT:{fft}}=require('../../../src/audio/00_dsp_primitives.js');
const N=4096,H=512,K=N/2+1;
const window=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
function oracle(input,truth){
 const n=input[0].length;
 const y=[new Float32Array(n),new Float32Array(n)];
 const a=new Float64Array(K),b=a.slice(),norm=new Float64Array(n);
 const re=new Float64Array(N),im=re.slice(),r=re.slice(),s=re.slice();
 function stft(x,i,p,q){
   for(let j=0;j<N;j++){
     p[j]=(x[0][i+j]??0)*window[j];q[j]=(x[1][i+j]??0)*window[j];
   }
   fft(p,q);
 }
 for(let i=-N/2;i<=Math.ceil(n/H)*H-N/2;i+=H){
   stft(input,i,re,im);stft(truth,i,r,s);
   for(let j=0;j<N;j++){
    const k=j<K?j:N-j;
    a[k]+=re[j]*r[j]+im[j]*s[j];b[k]+=re[j]**2+im[j]**2;
   }
 }
 const gain=a.map((v,k)=>Math.min(1,Math.max(0,v/(b[k]+1e-18))));
 for(let i=-N/2;i<=Math.ceil(n/H)*H-N/2;i+=H){
   stft(input,i,re,im);
   for(let j=0;j<N;j++){
     const g=gain[j<K?j:N-j];re[j]*=g;im[j]*=g;
   }
   fft(re,im,true);
   for(let j=Math.max(0,-i);j<Math.min(N,n-i);j++){
      y[0][i+j]+=re[j]*window[j];y[1][i+j]+=im[j]*window[j];norm[i+j]+=window[j]**2;
   }
 }
 for(const channel of y)for(let i=0;i<n;i++)channel[i]/=norm[i];
 return y;
}
module.exports={oracle}
