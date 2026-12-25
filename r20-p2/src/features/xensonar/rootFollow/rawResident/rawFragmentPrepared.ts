// PCM-only scoring is cold Worker work. Query arithmetic/order matches canonical microcuts.
export const RAW_FRAGMENT_PREPARATION_VERSION = 1;
export const RAW_FRAGMENT_MAX_FRAMES = 1_048_576;
export const RAW_FRAGMENT_BANK_BUDGET_BYTES = 32 * 1024 * 1024;
export const RAW_FRAGMENT_MAX_SAMPLE_ABS = 16;
export type RawFragmentMap = {
 version: number; sourceId: number; sr: number; n: number; duration: number; hop: number;
 amp: Float32Array; slope: Float32Array; energy: Float32Array; peak: Float32Array;
 base: Float64Array; cross: Uint8Array;
};
export function rawFragmentBankBytes(n: number, channels: number, sr: number) {
 const hop=Math.max(24,Math.min(128,Math.round(sr*.0012)));
 return n * (channels * 4 + 9) + 16 * Math.ceil(n / hop);
}
export function exactRawBankArray(a: ArrayBufferView) {
 return a.buffer instanceof ArrayBuffer && a.byteOffset === 0 && a.byteLength === a.buffer.byteLength;
}
export function validRawFragmentMap(map: RawFragmentMap, sr: number, n: number, sourceId: number, deep=false) {
 if (!map || map.version !== RAW_FRAGMENT_PREPARATION_VERSION || map.sourceId !== sourceId ||
 !Number.isInteger(sourceId) || sourceId<1 || n<2 || n>RAW_FRAGMENT_MAX_FRAMES || sr<8000 || sr>192000 || !Number.isFinite(sr) ||
 map.sr!==sr || map.n!==n || map.duration!==n/sr || map.hop!==Math.max(24,Math.min(128,Math.round(sr*.0012))) ||
 !(map.base instanceof Float64Array) || map.base.length!==n || !(map.cross instanceof Uint8Array) || map.cross.length!==n || !exactRawBankArray(map.base) || !exactRawBankArray(map.cross)) return false;
 const rows=Math.ceil(n/map.hop),coarse=[map.amp,map.slope,map.energy,map.peak];
 for(const a of coarse) if(!(a instanceof Float32Array) || a.length!==rows || !exactRawBankArray(a)) return false;
 // The dedicated producer verifies values before transfer. Consumer descriptor
 // validation never rescans a full bank on the AudioWorklet render thread.
 if(deep) {
  for(let i=0;i<n;i++)if(!Number.isFinite(map.base[i])||map.cross[i]>1)return false;
  for(const a of coarse)for(let i=0;i<a.length;i++)if(!Number.isFinite(a[i]))return false;
 }
 return true;
}
const clamp=(v: number,lo: number,hi: number)=>Math.max(lo,Math.min(hi,v));
const norm=(v: number,scale: number)=>1-clamp(Math.abs(v)/Math.max(.0001,scale),0,1);
export function prepareRawFragment(data: Float32Array[], sr: number, sourceId: number): RawFragmentMap {
 if(!Array.isArray(data)||data.length<1||data.length>2||!(data[0] instanceof Float32Array)||!Number.isFinite(sr)||sr<8000||sr>192000||!Number.isInteger(sourceId)||sourceId<1)throw new Error('fragment-pcm-descriptor');
 const n=data[0].length;
 if(n<2||n>RAW_FRAGMENT_MAX_FRAMES)throw new Error('fragment-frame-cap');
 for(const a of data){if(!(a instanceof Float32Array)||a.length!==n)throw new Error('fragment-channel-length');
  for(let i=0;i<n;i++)if(!Number.isFinite(a[i])||Math.abs(a[i])>RAW_FRAGMENT_MAX_SAMPLE_ABS)throw new Error('fragment-pcm-domain');}

 const mixed=(i: number)=>{i=clamp(i,0,n-1);let v=0;for(let c=0;c<data.length;c++)v+=data[c][i]??0;return v/data.length;};
 const hop=Math.max(24,Math.min(128,Math.round(sr*.0012))),rows=Math.max(1,Math.ceil(n/hop));
 const amp=new Float32Array(rows),slope=new Float32Array(rows),energy=new Float32Array(rows),peak=new Float32Array(rows);
 let prev=0;
 for(let f=0;f<rows;f++) {
  const center=Math.min(n-1,f*hop),radius=Math.max(12,Math.min(96,Math.floor(hop*.85))),left=Math.max(0,center-radius),right=Math.min(n-1,center+radius);
  let mix=0,rms=0,count=0,max=0;
  for(let c=0;c<data.length;c++){mix+=data[c][center]??0;for(let i=left;i<=right;i++){const v=data[c][i]??0;rms+=v*v;max=Math.max(max,Math.abs(v));count++;}}
  mix/=data.length;amp[f]=Math.abs(mix);slope[f]=Math.abs(mix-prev);energy[f]=Math.sqrt(rms/Math.max(1,count));peak[f]=max;prev=mix;
 }
 const base=new Float64Array(n),cross=new Uint8Array(n),localRadius=Math.max(6,Math.min(96,Math.round(sr*.00075)));
 for(let f=0;f<n;f++) {
  const sample=mixed(f),before=mixed(Math.max(0,f-1)),after=mixed(Math.min(n-1,f+1));
  const d=Math.abs(after-before)*.5;let rms=0,max=0,count=0;
  for(let i=Math.max(0,f-localRadius);i<=Math.min(n-1,f+localRadius);i+=Math.max(1,Math.floor(localRadius/12))) {const v=mixed(i);rms+=v*v;max=Math.max(max,Math.abs(v));count++;}
  // Keep exact original addition order and double precision. Proximity and bonus
  // follow these four static terms in the unchanged original score expression.
  base[f]=norm(sample,.035)*.31+norm(Math.sqrt(rms/Math.max(1,count)),.12)*.18+norm(max,.22)*.11+norm(d,.055)*.19;
  cross[f]=(before<=0&&after>=0)||(before>=0&&after<=0)?1:0;
 }
 return {version:RAW_FRAGMENT_PREPARATION_VERSION,sourceId,sr,n,duration:n/sr,hop,amp,slope,energy,peak,base,cross};
}
export function snapRawFragment(map: RawFragmentMap,requested: number,min: number,max: number,radius=.005) {
 min=clamp(min,0,Math.max(0,map.duration-.001));max=clamp(max,min,Math.max(min,map.duration-.001));requested=clamp(requested,min,max);radius=clamp(radius,0,.014);
 if(radius<=.0005||max-min<=.0005)return requested;
 const hopSec=map.hop/map.sr,req=Math.round(requested/hopSec),start=Math.max(0,Math.floor(Math.max(min,requested-radius)/hopSec));
 const end=Math.min(map.amp.length-1,Math.ceil(Math.min(max,requested+radius)/hopSec));if(end<=start)return requested;
 let coarse=req,score=-Infinity;const r=Math.max(1,Math.ceil(radius/hopSec));
 for(let f=start;f<=end;f++){const s=norm(map.amp[f]??0,.055)*.34+norm(map.energy[f]??0,.13)*.21+norm(map.peak[f]??0,.24)*.12+norm(map.slope[f]??0,.08)*.18+(1-clamp(Math.abs(f-req)/Math.max(1,r),0,1))*.15;if(s>score){score=s;coarse=f;}}
 const wanted=Math.round(requested*map.sr),center=coarse*map.hop,lo=Math.max(0,Math.ceil(min*map.sr)),hi=Math.min(map.n-2,Math.floor(max*map.sr));
 const preciseRadius=Math.max(16,Math.min(Math.round(radius*map.sr),Math.round(map.sr*.0045)));
 const left=Math.max(lo,center-preciseRadius),right=Math.min(hi,center+preciseRadius);if(right<=left)return clamp(coarse*hopSec,min,max);
 let best=clamp(center,left,right);score=-Infinity;
 for(let f=left;f<=right;f+=Math.max(1,Math.floor(map.sr/12000))){const s=map.base[f]+(1-clamp(Math.abs(f-wanted)/Math.max(1,preciseRadius),0,1))*.15+(map.cross[f] ? .16 : 0);if(s>score){score=s;best=f;}}
 return clamp(best/map.sr,min,max);
}
