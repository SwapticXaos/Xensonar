// Original test performance. A pair of independently excited takes in 5/4.
// Only the two stereo sums reach the processor. Separate lines are for evaluation.
export type Stereo = [Float32Array,Float32Array];
export const rate=44100;
export const blank=(n:number):Stereo=>[new Float32Array(n),new Float32Array(n)];
const tau=Math.PI*2;
const hz=(degree:number)=>110*2**(degree/31);
const beat=0.52;
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const chords=[
 [0,31,49,57,70],[-5,26,44,54,67],[-10,21,39,49,62],[-13,18,36,49,57],[-5,26,44,54,67],[0,31,49,57,70]
];
function random(seed:number){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
type Voice='wood'|'wire'|'reed'|'kick'|'air'|'rim';
function strike(out:Stereo,t:number,pitch:number,dur:number,v:number,pan:number,type:Voice,rand:()=>number){
 const sr=rate, start=Math.round(t*sr),f=hz(pitch)*(1+0.0016*(rand()-0.5));
 const n=Math.min(out[0].length-start,Math.ceil(dur*sr));
 const l=v*Math.sqrt(0.5-0.47*pan),r=v*Math.sqrt(0.5+0.47*pan);
 let a=rand()*tau,b=rand()*tau,prev=0, lp=0;
 const rateV=4.8+rand();
 for(let j=0;j<n;j++){
  const s=j/sr,q=s/dur,w=rand()*2-1;
  lp+=0.19*(w-lp);
  const noise=w-prev;prev=w;
  let y=0;
  if(type==='wire'){
   a+=tau*f/sr*(1+0.004*Math.exp(-32*s));
   const z=Math.exp(-4.8*s);
   y=(Math.sin(a)+0.48*Math.sin(2.001*a+b)*z+0.34*Math.sin(3.006*a)*z+
      0.21*Math.sin(5.012*a+b)*z*z+0.09*noise*Math.exp(-85*s))*Math.exp(-2.95*s)*clamp(s*270);
  }else if(type==='wood'){
   a+=tau*f/sr*(1+0.012*Math.exp(-30*s));
   y=Math.tanh(1.45*Math.sin(a)+0.43*Math.sin(2*a+b)+0.19*Math.sin(3*a)*Math.exp(-7*s))*clamp(s*80)*Math.exp(-1.6*s);
  }else if(type==='reed'){
   const bend=0.0105*Math.sin(tau*s*rateV+b)*clamp(s*4)-0.055*Math.exp(-38*s);
   a+=tau*f*(1+bend)/sr;
   const amp=clamp(s/0.048)*clamp((dur-s)/0.123)*(0.93+0.07*Math.sin(tau*s*3+b));
   y=amp*(Math.sin(a+0.16*Math.sin(2*a))+0.32*Math.sin(2*a+0.6)+0.24*Math.sin(3*a)*amp+0.10*lp);
  }else if(type==='kick'){
   a+=tau*(51+100*Math.exp(-40*s))/sr;
   y=(Math.sin(a)+0.22*noise*Math.exp(-130*s))*Math.exp(-12*s)*clamp(800*s);
  }else if(type==='rim'){
   y=(Math.sin(s*1280)+0.55*Math.sin(s*2771)+1.4*lp)*Math.exp(-31*s)+0.53*noise*Math.exp(-20*s);
  }else y=(noise+0.1*Math.sin(42300*s))*Math.exp(-6*q);
  const sample=y*clamp((n-1-j)/(sr*Math.min(0.036,dur/4)))*clamp(s*1500);
  out[0][start+j]+=l*sample;out[1][start+j]+=r*sample;
 }
}
function room(x:Stereo){
 // Sparse early reflections and a soft cross-channel tail on every stem.
 for(let c=0;c<2;c++)for(const [ms,g] of [[31+c*6,.12],[71-c*8,.09],[147+c*11,.13]]){
   const d=Math.round(rate*ms/1000);
   for(let i=d;i<x[c].length;i++)x[c][i]+=g*x[c][i-d];
 }
 const n=x[0].length;
 for(const ch of x)for(let i=0;i<n;i++)ch[i]*=0.62*clamp((n-1-i)/(0.28*rate));
}
export function score(seed=147,drift=1){
 const n=Math.round(beat*30*rate);
 const a=blank(n),b=blank(n),left=blank(n),right=blank(n);
 for(const side of [0,1]){
  const common=side?b:a;
  const rand=random(seed+side*518);
  function note(dest:Stereo,time:number,degree:number,duration:number,amp:number,pan:number,voice:Voice){
    const shift=side?drift*(0.059*Math.sin(time*0.68)+0.024*Math.sin(time*1.41)):0;
    const onset=.065+time*beat+shift+0.009*(rand()-.5);
    strike(dest,onset,degree,duration*beat,amp*(.92+.16*rand()),pan,voice,rand);
  }
  chords.forEach(([root,lo,mid,high,top],bar)=>{
   const at=bar*5;
   for(const [t,p,d,v] of [[0,root-31,1.64,.25],[1.76,root-13,.61,.135],[2.54,root,.42,.09],[3,root-31,1.25,.21],[4.5,root-5,.38,.115]]){
    note(common,at+t,p,d,v,0,'wood');
   }
   for(const t of [0,1.75,3])note(common,at+t,0,.68,t===0?.34:.24,0,'kick');
   for(const t of [1,2.77,4])note(common,at+t,0,.32,t===2.77?.032:.091,.14,'rim');
   for(let j=0;j<20;j++){
    if((j+bar)%5===3)continue;
    note(common,at+j/4+(j%2?.025:0),0,j===11?.44:.235,j%4?.020:.045,j%2?.56:-.38,'air');
   }
   const ost=[lo,mid,high,mid,lo+8,mid,high,lo+8,mid,high];
   ost.forEach((p,j)=>note(common,at+j*.5+(j%2?.024:0),p,1.38,j%3===0?.121:.075,Math.sin(j*1.2)*.49,'wire'));
   // Only A contains this upper line. It overlaps the other wire notes.
   if(!side){
    const line=[[0,top],[.78,top+5],[1.5,top-5],[2.24,top],[3,top+8],[3.77,top+5],[4.25,top]];
    for(const [j,[t,p]] of line.entries()){
      if((bar%2&&j>=3)||(!(bar%2)&&j===5))continue;
      note(left,at+t,p,1.6,j===0||j===4?.176:.136,-.26,'wire');
    }
   }else{
    const reply=bar%2?[[1.74,top+8,.68],[2.51,top+5,.42],[3,top,.89],[3.91,top-5,1.02]]:
      [[2.55,top+13,.36],[3.08,top+8,1.53]];
    for(const [t,p,d] of reply)note(right,at+t,p,d,.14,.31,'reed');
   }
  });
  room(common);
 }
 room(left);room(right);
 for(let c=0;c<2;c++)for(let j=0;j<n;j++){
   a[c][j]+=left[c][j];b[c][j]+=right[c][j];
 }
 return {a,b,left,right};
}
