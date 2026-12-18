/* Extract Structure. Self-contained for the offline worker. All indices
   in the arrangement refer to the target, never to the clipboard. */
(function install(root){
'use strict';
function extractStructure(data,ref,sr,settings={},progress){
 const {mode:defaultMode='mosaic',cells=64,refRate=sr,seed=1,barModes=[]}=settings;
 const modes=['groove','mosaic','contour','fracture'];
 const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
 const mix=clamp(settings.mix??1),dynamics=clamp(settings.dynamics??.8),swing=clamp(settings.timing??1);
 const length=data[0]?.length,sourceLength=ref?.[0]?.length;
 if(!Number.isInteger(cells)||cells<2||cells>512||!modes.includes(defaultMode)||
    !Array.isArray(barModes)||barModes.length&&(cells%barModes.length||barModes.some(m=>m&&!modes.includes(m))))throw Error('Invalid structure settings.');
 if(!length||!sourceLength||!Number.isFinite(sr)||!Number.isFinite(refRate)||sr<8000||refRate<8000||
    data.some(x=>x.length!==length)||ref.some(x=>x.length!==sourceLength))throw Error('Select audio and copy a reference first.');
 if(Math.min(length/sr,sourceLength/refRate)/cells<.022)throw Error('Choose fewer divisions or longer passages (22 ms minimum per step).');
 let state=seed>>>0;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 // Normalized autocorrelation at a reduced sample rate. The earliest strong
 // maximum favours the fundamental over repeated periods. Discard weak fits.
 function pitch(x,a,b,rate){
  const step=Math.max(1,Math.floor(rate/6000)),n=Math.min(Math.floor((b-a)/step),600);
  if(n<100)return 0;
  const start=a+Math.floor((b-a-n*step)*.32),v=new Float64Array(n);
  let mean=0;
  for(let i=0;i<n;i++){
   for(let j=0;j<step;j++)v[i]+=x[start+i*step+j];
   mean+=v[i]/n;
  }
  for(let i=0;i<n;i++)v[i]-=mean;
  const hi=Math.min(Math.floor(n*.53),Math.floor(rate/step/48)),r=new Float64Array(hi+1);
  let best=0;
  for(let lag=2;lag<=hi;lag++){
   let dot=0,power=0;
   for(let j=lag;j<n;j++){
    const u=v[j],w=v[j-lag];dot+=2*u*w;power+=u*u+w*w;
   }
   r[lag]=dot/(power+1e-14);
   if(lag>rate/step/1500&&r[lag-1]>r[lag]&&r[lag-1]>=r[lag-2])best=Math.max(best,r[lag-1]);
  }
  for(let j=Math.max(3,Math.floor(rate/step/1500));j<hi;j++){
   if(r[j]>=Math.max(.63,best*.94)&&r[j]>r[j+1]&&r[j]>=r[j-1]){
    const offset=.5*(r[j-1]-r[j+1])/(r[j-1]+r[j+1]-2*r[j]);
    return Math.log2(rate/step/(j+offset));
   }
  }
  return 0;
 }
 function analyze(channels,rate){
  const n=channels[0].length,unit=n/cells,hop=Math.max(1,Math.round(rate*.003));
  const size=Math.ceil(n/hop),env=new Float64Array(size),air=new Float64Array(size);
  const energy=channels.map(()=>new Float64Array(size));
  for(let c=0;c<channels.length;c++){
   const x=channels[c];
   for(let i=0;i<n;i++){
    const j=Math.floor(i/hop),v=x[i];
    energy[c][j]+=v*v;env[j]+=v*v;air[j]+=(v-(x[i-1]||0))**2;
   }
  }
  let peak=0;
  for(let j=0;j<size;j++){
   env[j]=Math.sqrt(env[j]/(hop*channels.length));
   air[j]=Math.sqrt(air[j]/(hop*channels.length))*rate/48000;
   peak=Math.max(peak,env[j]);
  }
  if(!(peak>1e-7))throw Error('Both passages need audible material.');
  // Search around each subdivision for a rise in power or high-frequency
  // flux. Search windows are disjoint, preserving an ordered time map.
  const cuts=[0],radius=.39*unit;
  for(let i=1;i<cells;i++){
   const center=i*unit;
   let pos=center,best=.055;
   for(let j=Math.max(1,Math.ceil((center-radius)/hop));j<size&&j*hop<center+radius;j++){
    const prev=Math.max(0,j-2);
    const flux=(env[j]-env[prev]+.8*(air[j]-air[prev]))/(peak*.18+env[j]+air[j]);
    const score=flux*(1-.45*Math.abs(j*hop-center)/radius);
    if(score>best){best=score;pos=j*hop}
   }
   // Flux peaks slightly after the attack. Walk back along a rising
   // flank so a soft first frame cannot become a note in the prior rest.
   if(best>.055){
    for(let k=0;k<2&&pos-hop>=center-radius;k++){
     const j=Math.round(pos/hop);
     if(env[j-1]>=env[j]*.85||env[j-1]<peak*.004)break;
     pos-=hop;
    }
   }
   cuts.push(Math.round(pos));
  }
  cuts.push(n);
  const steps=[];
  let maximum=0;
  for(let i=0;i<cells;i++){
   const a=cuts[i],b=cuts[i+1],lo=Math.round(a/hop),hi=Math.min(size,Math.max(lo+1,Math.round(b/hop)));
   let power=0,high=0,front=0,left=0,right=0;
   for(let j=lo;j<hi;j++){
    power+=env[j]**2;high+=air[j]**2;
    if(j-lo<(hi-lo)*.33)front+=env[j]**2;
    left+=energy[0][j];right+=energy[1]?.[j]||0;
   }
   const level=Math.sqrt(power/Math.max(1,hi-lo));
   const note=level>.006*peak?pitch(channels[right>left?1:0],a,b,rate):0;
   const bright=Math.log2(.005+Math.sqrt(high/(power+1e-14)));
   steps.push({a,b,level,note,bright,attack:front/(power+1e-14)});
   maximum=Math.max(maximum,level);
  }
  const active=steps.filter(s=>s.level>maximum*.018);
  if(!active.length)throw Error('Could not find active steps.');
  for(const key of ['note','bright']){
   const list=active.filter(s=>key!=='note'||s.note);
   let min=Infinity,max=-Infinity;
   for(const s of list){min=Math.min(min,s[key]);max=Math.max(max,s[key])}
   for(const s of steps)s[key+'Rank']=(!list.length||max-min<.06||(key==='note'&&!s.note)) ? .5 : clamp((s[key]-min)/(max-min));
  }
  for(const s of steps){s.level/=maximum;s.rest=s.level<=.018}
  // Five-frame RMS for sub-step articulation, insensitive to polarity.
  const contour=env.map((_,j)=>{
   let sum=0;
   for(let k=-2;k<=2;k++)sum+=env[clamp(j+k,0,size-1)]**2;
   return Math.sqrt(sum/5)/maximum;
  });
  return {steps,active,unit,contour,hop};
 }
 const from=analyze(ref,refRate);progress?.(.3);
 const to=analyze(data,sr);progress?.(.6);
 const plan=[],events=[],uses=new Map(),motifs=[];
 const at=i=>Math.round((1-swing)*i*to.unit+swing*from.steps[i].a*length/sourceLength);
 let last=null;
 for(let i=0;i<cells;i++){
  const mode=barModes[Math.floor(i*barModes.length/cells)]||defaultMode;
  const s=from.steps[i],a=at(i),b=i===cells-1?length:at(i+1);
  const entry={a,b,mode,level:s.level,index:-1,repeats:1,reverse:false};
  plan.push(entry);
  if(s.rest)continue;
  // A repeated source gesture recalls the same target slice, even in a
  // different bar. Relative pitch keeps the target's own tuning vocabulary.
  const distance=t=>Math.abs(s.level-t.level)*.65+Math.abs(s.attack-t.attack)*.65+
   Math.abs(s.brightRank-t.brightRank)*.8+Math.abs(s.noteRank-t.noteRank)*1.3+
   (Boolean(s.note)!==Boolean(t.note) ? .35 : 0);
  const motif=mode==='mosaic'&&motifs.find(m=>distance(m.s)<.14);
  let pick=motif?.pick;
  if(!pick){
   let best=Infinity;
   for(const t of to.active){
    const time=Math.abs(t.a/to.unit-i),penalty=uses.get(t)||0;
    let score;
    if(mode==='groove')score=time;
    else if(mode==='contour'&&s.note)score=4*Math.abs(s.noteRank-t.noteRank)+(t.note?0:4)+.1*distance(t);
    else score=distance(t);
    if(mode!=='groove')score+=.04*Math.min(3,penalty)+random()*(mode==='fracture'?1.5:mode==='mosaic' ? .28 : .12)+(last===t ? .03 : 0);
    if(score<best){best=score;pick=t}
   }
   if(mode==='mosaic')motifs.push({s,pick});
  }
  last=pick;uses.set(pick,(uses.get(pick)||0)+1);
  entry.index=to.steps.indexOf(pick);
  if(mode==='fracture'){
   entry.repeats=Math.max(1,Math.min(Math.floor((b-a)/(.025*sr)),s.level>.72&&s.attack>.42?4:s.level>.48?2:1));
   entry.reverse=random()<.35;
  }
  const gain=clamp(s.level/pick.level,.12,2.2)**dynamics;
  for(let r=0;r<entry.repeats;r++){
   const start=a+Math.round(r*(b-a)/entry.repeats),end=a+Math.round((r+1)*(b-a)/entry.repeats);
   events.push({start,end,pick,s,gain:gain*(1-.12*r),reverse:entry.reverse!==(mode==='fracture'&&r%2===1)});
  }
 }
 // Replay at native pitch. Sustain short slices with overlapping repeats.
 // The same read head and crossfade are used for every target channel.
 const out=data.map(()=>new Float32Array(length));
 // Interpolate a linked, band-independent contour. Attenuate excess
 // sustain inside copied gestures without boosting quiet target noise.
 function envelope(track,index){
  const t=clamp(index/track.hop-.5,0,track.contour.length-1),j=Math.floor(t);
  return track.contour[j]+(t-j)*((track.contour[j+1]??track.contour[j])-track.contour[j]);
 }
 for(const {start,end,pick,s,gain,reverse} of events){
  const span=pick.b-pick.a,fade=Math.max(1,Math.floor(Math.min(sr*.003,span*.15,(end-start)*.16)));
  const stride=span-fade;
  for(let pos=start;pos<end;pos+=stride){
   const count=Math.min(span,end-pos);
   for(let j=0;j<count;j++){
    const i=pos+j,idx=reverse?pick.a+Math.min(span,end-start)-1-j:pick.a+j;
    const edge=Math.min(j,end-1-i,span-1-j);
    const w=edge>=fade?1:.5-.5*Math.cos(Math.PI*edge/fade);
    const u=reverse?(end-1-i)/(end-start):(i-start)/(end-start);
    const shape=envelope(from,s.a+u*(s.b-s.a))/s.level;
    const local=envelope(to,idx)/pick.level;
    const accent=1-dynamics*clamp(1-(shape+.025)/(local+.025));
    for(let c=0;c<data.length;c++)out[c][i]+=data[c][idx]*w*gain*accent;
   }
   if(pos+span>=end)break;
  }
 }
 let peak=1;
 for(const x of out)for(const v of x)peak=Math.max(peak,Math.abs(v));
 const fade=Math.max(1,Math.round(.004*sr));
 for(let i=0;i<length;i++){
  const wet=mix*(.5-.5*Math.cos(Math.PI*Math.min(1,i/fade,(length-1-i)/fade)));
  for(let c=0;c<data.length;c++){
   const x=data[c][i];out[c][i]=x+wet*(out[c][i]/peak-x);
  }
 }
 return {channels:out,stats:{plan,used:uses.size,hits:events.length,voiced:from.active.filter(s=>s.note).length,targetVoiced:to.active.filter(s=>s.note).length}};
}
root.__XenStructure=extractStructure;
})(typeof window==='undefined'?globalThis:window);
