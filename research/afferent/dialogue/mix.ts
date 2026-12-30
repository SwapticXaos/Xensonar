import {blank,rate,type Stereo} from './score';
import type {Stems} from './separate';
export type Curves={a:Float32Array,b:Float32Array,floor:Float32Array};
export type Listen='a'|'b'|'left'|'right'|'null'|'duo'|'score'|'baseA'|'baseB';
export const knots=241;
export function preset(style:'solo'|'duet'|'arc'):Curves{
 const a=new Float32Array(knots), b=a.slice(),floor=a.slice();
 for(let i=0;i<knots;i++){
  const t=i/(knots-1);
  a[i]=style==='solo'?.95:style==='duet'?.8:.64+.25*Math.cos(4*Math.PI*t);
  b[i]=style==='solo'?0:style==='duet'?.8:.55-.41*Math.cos(6*Math.PI*t+.4);
  floor[i]=style==='arc'?.08+.68*Math.pow(Math.sin(Math.PI*(t+.4)),6):0;
 }
 return {a,b,floor};
}
function at(x:Float32Array,t:number){
 const i=t|0;return x[i]+((x[i+1]??x[i])-x[i])*(t-i);
}
export function mixdown(s:Stems,mode:Listen,curves:Curves){
 if(mode==='a'||mode==='b'||mode==='left'||mode==='right')return s[mode];
 const n=s.a[0].length,out=blank(n);
 for(let i=0;i<n;i++){
  const t=i*(knots-1)/(n-1),a=at(curves.a,t),b=at(curves.b,t),bed=at(curves.floor,t);
  for(let c=0;c<2;c++){
    const l=s.left[c][i],r=s.right[c][i];
    const x=s.a[c][i]-l, y=s.b[c][i]-r;
    switch(mode){
      case 'baseA':out[c][i]=x;break;
      case 'baseB':out[c][i]=y;break;
      case 'null':out[c][i]=(s.a[c][i]-s.b[c][i])*.5;break;
      case 'duo':out[c][i]=(l+r)*Math.SQRT1_2;break;
      case 'score':out[c][i]=a*l+b*r+bed*y;break;
    }
  }
 }
 return out;
}
export function trim(x:Stereo,match:boolean){
 const n=x[0].length;
 let peak=0,power=0;
 for(const ch of x)for(const v of ch){power+=v*v;peak=Math.max(peak,Math.abs(v))}
 const rms=Math.sqrt(power/(2*n));
 const gain=Math.min(peak>0?.89/peak:1,match&&rms>0?Math.min(5,.066/rms):1);
 const result=blank(n);
 for(let i=0;i<n;i++){
   const k=gain*Math.min(1,i/(.006*rate),(n-1-i)/(.012*rate));
   for(let c=0;c<2;c++)result[c][i]=k*x[c][i];
 }
 return {result,gain};
}
