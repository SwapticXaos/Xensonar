/**
 * Multitrack Room — DSP, Fades, LUFS Mixdown, ZIP Export & Subcomponents
 *
 * Part 1 of js-020b-xen-room-multitrack (loaded immediately before 032-xen-room-multitrack.js).
 * Contains offline mixdown/LUFS normalization, fade envelopes, ZIP writer, embedded CSS, and clip subcomponents.
 */
(()=>{"use strict";
/* ROOM4-03 · Room IV · Multitrack (deferred chunk, evaluated on first open only).
 * Cold by contract: no timers, listeners or audio nodes while the room is closed.
 * Time is counted in BEATS (free beats per bar, free grid 1/N beat), never 4/4 by default.
 * Tracks reuse the shared Material lane chain (__xenMaterialLaneChain) with their own EQ key and
 * route through a room master gain into the live master input from the shell bridge.
 * Clips reference Material library entries by id (bs()); audio is never copied into the project.
 * Project data owner: IndexedDB "xensonar-multitrack-v1" / store "projects" / key "current". */
const DB='xensonar-multitrack-v1',STORE='projects',KEY='current',FORMAT='xensonar.multitrack',VERSION=2;
const uid=p=>p+'-'+(globalThis.crypto?.randomUUID?.()??(Date.now().toString(36)+Math.random().toString(36).slice(2,8)));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const num=(v,d)=>Number.isFinite(Number(v))?Number(v):d;
/* ROOM4-04: these are corruption guards only, far above any real arrangement. The old limits (64 tracks / 1024 clips) silently cut a bigger saved arrangement on the next load and then saved the cut version. */
const MAX_TRACKS=512,MAX_CLIPS=20000;
const COLORS=['#f59e0b','#38bdf8','#a78bfa','#34d399','#f472b6','#facc15','#fb7185','#60a5fa'];
/* MT-PARTS-01: a marker may carry a colour; it shades the arrangement up to the next marker (a "part"). Markers with the same name share it,
   so recurring parts stand out. Free: any number of parts, any names, no template. A marker without colour behaves exactly as before. */
const PART_COLORS=[['Amber','#f59e0b'],['Sky','#38bdf8'],['Violet','#a78bfa'],['Green','#34d399'],['Rose','#fb7185'],['Yellow','#facc15'],['Blue','#60a5fa'],['Orange','#fb923c'],['Teal','#2dd4bf'],['Grey','#a8a29e']];
const partKey=n=>String(n||'').trim().toLowerCase();
function partColors(markers){const named=new Map();for(const m of markers)if(m.color&&partKey(m.name)&&!named.has(partKey(m.name)))named.set(partKey(m.name),m.color);return markers.map(m=>m.color||named.get(partKey(m.name))||null)}
function partBands(markers,endBeat){const cols=partColors(markers),out=[];for(let i=0;i<markers.length;i++){if(!cols[i])continue;const a=markers[i].beat,b=i+1<markers.length?markers[i+1].beat:Math.max(a,endBeat);if(b>a)out.push({id:markers[i].id,a,b,color:cols[i],name:markers[i].name})}return out}
function blankTrack(i){return {id:uid('track'),name:'Track '+(i+1),volume:.8,pan:0,mute:false,solo:false,pitch:0,clips:[]}}
/** @returns {Xen.MultitrackProject} */
function blankProject(liveBpm){return {format:FORMAT,version:VERSION,id:KEY,name:'Untitled Arrangement',bpm:clamp(num(liveBpm,108),20,400),beatsPerBar:4,
 grid:{div:4,snap:true},zoom:28,trackHeight:64,loop:{on:false,start:0,end:16},master:{volume:.9},tracks:[blankTrack(0)],updatedAt:Date.now()}}
/* ROOM4-11 track EQ: the XenSonar EQ (A/B curves, morph, adaptive bands) is edited with the shared EQ panel under the key 'arrangement:<trackId>'.
   The PROJECT is the owner of the saved curve (track.eq), the shared EQ state is only the live copy: it is filled from the project and written back into it.
   Keeping it in the project makes it survive reload, Package Station export/import and a new browser profile. A flat EQ is never stored. */
const eqKey=id=>'arrangement:'+id;
const eqFlat=c=>!c||(c.enabled!==false&&!(c.a||[]).some(v=>v)&&!(c.b||[]).some(v=>v));
function sanitizeEq(e){if(!e||typeof e!=='object'||!Array.isArray(e.a)||!Array.isArray(e.b)||e.a.length>400||e.b.length>400)return undefined;
 const arr=a=>a.map(v=>Number.isFinite(Number(v))?clamp(Number(v),-1,1):0);const o={a:arr(e.a),b:arr(e.b),morph:clamp(num(e.morph,0),0,1),bands:Math.round(clamp(num(e.bands,12),4,24)),mode:e.mode==='raster'?'raster':'adaptive',low:clamp(num(e.low,-36),-60,-6),high:clamp(num(e.high,12),0,12),enabled:e.enabled!==false,manualCenters:(Array.isArray(e.manualCenters)?e.manualCenters:[]).slice(0,24).map(Number).filter(Number.isFinite)};
 return eqFlat(o)?undefined:o}
const eqPick=c=>({a:Array.from(c.a),b:Array.from(c.b),morph:c.morph,bands:c.bands,mode:c.mode,low:c.low,high:c.high,enabled:c.enabled!==false,manualCenters:Array.from(c.manualCenters||[])});
/* ROOM4-12 freeze: a frozen track is replaced by its bounce track (track.frozenBy = id of that track) and stays untouched but silent and free of DSP; unfreezing removes the bounce and wakes it up again. */
const isFrozen=(/** @type {Xen.MultitrackProject} */ project,/** @type {Xen.MultitrackTrack} */ t)=>!!t?.frozenBy&&project.tracks.some(x=>x.id===t.frozenBy);
/* ROOM4-09 track effect data (the audio builder is further down) */
const FX0=Object.freeze({lowCut:0,highCut:20000,drive:0,echoBeats:0,echoFb:.35,echoMix:.3,reverb:0,spiral:0,psy:0});
const fxOf=(/** @type {Xen.MultitrackTrack} */ t)=>({...FX0,...(t?.fx||{})});
/* project data of the master strip and the shared send buses (MT-MASTER-01, MT-SPIRAL-01, FX-NET-02/03): pure normalisers, next to the track effect data */
const SPIRAL_DEF=Object.freeze({drive:.42,color:.55,motion:.58,feedback:.34});
function spiralOf(/** @type {import('../ts/multitrack/multitrack').MultitrackSpiralConfig | undefined} */ raw){const m=/** @type {Partial<import('../ts/multitrack/multitrack').MultitrackSpiralConfig>} */ (raw||{});return {drive:clamp(num(m.drive,.42),0,1),color:clamp(num(m.color,.55),0,1),motion:clamp(num(m.motion,.58),0,1),feedback:clamp(num(m.feedback,.34),0,.9)}}
const PSY_DEF_PATCH='factory:Barber Spiral';
/** @param {import('../ts/multitrack/multitrack').MultitrackPsySendConfig | undefined} raw
 * @returns {import('../ts/multitrack/multitrack').MultitrackPsySendConfig} */
function psyOf(raw){return {patch:typeof raw?.patch==='string'&&raw.patch?raw.patch:PSY_DEF_PATCH,res:raw?.res==='fixed'?'fixed':'grid'}}
const MASTER_STRIP_DEF=Object.freeze({on:false,glue:.35,tape:0,air:0,ceil:-1});
function masterStripOf(/** @type {import('../ts/multitrack/multitrack').MultitrackMasterStrip} */ raw){const m=raw||{};return {on:m.on===true,glue:clamp(num(m.glue,.35),0,1),tape:clamp(num(m.tape,0),0,1),air:clamp(num(m.air,0),-6,9),ceil:clamp(num(m.ceil,-1),-12,-.1)}}
const fxShape=f=>(f.lowCut>0?'h':'')+(f.highCut<20000?'l':'')+(f.drive>0?'d':'')+(f.echoBeats>0&&f.echoMix>0?'e':'')+(f.reverb>0?'r':'')+(f.spiral>0?'s':'')+(f.psy>0?'p':'');
function sanitizeFx(/** @type {import('../ts/multitrack/multitrack').MultitrackTrackFx | undefined} */ f){if(!f||typeof f!=='object')return undefined;const o={lowCut:clamp(num(f.lowCut,0),0,8000),highCut:clamp(num(f.highCut,20000),200,20000),drive:clamp(num(f.drive,0),0,1),
 echoBeats:clamp(num(f.echoBeats,0),0,16),echoFb:clamp(num(f.echoFb,.35),0,.92),echoMix:clamp(num(f.echoMix,.3),0,1),reverb:clamp(num(f.reverb,0),0,1),spiral:clamp(num(f.spiral,0),0,1),psy:clamp(num(f.psy,0),0,1)};return fxShape(o)?o:undefined}
/* ROOM4-13 automation: piecewise-linear curves over beats, per track and parameter. Volume is a MULTIPLIER on the track fader (1 = fader unchanged), the others
   take over their knob while a curve exists. Log parameters (filter frequencies) are interpolated geometrically. Points are plain {b,v}; no curve = no extra node. */
const AUTO=Object.freeze({volume:{label:'Volume ×',min:0,max:2,def:1},pan:{label:'Pan',min:-1,max:1,def:0},reverb:{label:'Reverb send',min:0,max:1,def:0},echoMix:{label:'Echo mix',min:0,max:1,def:.3},
 lowCut:{label:'Low cut Hz',min:20,max:8000,def:20,log:true},highCut:{label:'High cut Hz',min:200,max:20000,def:20000,log:true}});
function sanitizeAuto(/** @type {Record<string, import('../ts/multitrack/multitrack').MultitrackAutoPoint[]> | undefined} */ a){if(!a||typeof a!=='object')return undefined;const out={};
 for(const name of Object.keys(AUTO)){const sp=AUTO[name],src=Array.isArray(a[name])?a[name]:null;if(!src)continue;
  const m=new Map();for(const q of src.slice(0,512)){if(!q||!Number.isFinite(Number(q.b))||!Number.isFinite(Number(q.v)))continue;m.set(Math.round(Math.max(0,Number(q.b))*1000)/1000,clamp(Number(q.v),sp.min,sp.max))}
  const pts=[...m].sort((x,y)=>x[0]-y[0]).map(([b,v])=>({b,v}));if(pts.length)out[name]=pts}
 return Object.keys(out).length?out:undefined}
function autoValue(/** @type {import('../ts/multitrack/multitrack').MultitrackAutoPoint[]} */ pts,sp,b){if(!pts.length)return sp.def;if(b<=pts[0].b)return pts[0].v;const n=pts.length;if(b>=pts[n-1].b)return pts[n-1].v;
 let i=1;while(i<n&&pts[i].b<b)i++;const a=pts[i-1],c=pts[i],f=(b-a.b)/Math.max(1e-9,c.b-a.b);return sp.log?a.v*Math.pow(c.v/a.v,f):a.v+(c.v-a.v)*f}
/* ramp targets after `from` up to and including `to` (log parameters are cut into short geometric steps) */
function autoEvents(pts,sp,from,to){const marks=[from,...pts.map(q=>q.b).filter(x=>x>from+1e-9&&x<to-1e-9),to],out=[];
 for(let i=1;i<marks.length;i++){const x=marks[i-1],y=marks[i];if(!(y>x+1e-9))continue;const n=sp.log?clamp(Math.ceil((y-x)*4),1,32):1;for(let k=1;k<=n;k++){const bb=x+(y-x)*k/n;out.push({b:bb,v:autoValue(pts,sp,bb)})}}return out}
const hasAuto=(/** @type {Xen.MultitrackTrack} */ t,name)=>!!t?.auto?.[name]?.length;
const FADE=Object.freeze(Object.assign(Object.create(null),{eq:u=>Math.sin(u*Math.PI/2),s:u=>.5-.5*Math.cos(u*Math.PI)}));/* no prototype: only these two names exist */
const FADE_NAME=Object.freeze({'':'linear',eq:'equal power',s:'S-curve'});
/* MTW-02: the level of a clip at the clip-relative beat x (0 … 1): fade-in from the clip start, fade-out to the clip end, each at most half the clip */
function fadeGeo(/** @type {Pick<Xen.MultitrackClip, 'fadeIn' | 'fadeOut' | 'fadeInShape' | 'fadeOutShape'>} */ clip,Lc){const half=Lc*.5;return {FI:Math.min(Math.max(0,num(clip.fadeIn,0)),half),FO:Math.min(Math.max(0,num(clip.fadeOut,0)),half),fin:FADE[/** @type {string} */ (clip.fadeInShape)]||null,fout:FADE[/** @type {string} */ (clip.fadeOutShape)]||null}}
function fadeLevel(g,Lc,x){let v=1;if(x<g.FI){const u=Math.max(0,x)/g.FI;v*=g.fin?g.fin(u):u}if(x>Lc-g.FO){const u=Math.max(0,Lc-x)/g.FO;v*=g.fout?g.fout(u):u}return v}
/* The level of ONE voice = any portion [xa,xb) of a clip (play from the cursor, a loop pass, an export range). It gets the level that belongs to its place in the clip
   (so starting inside a fade plays the fade from there), drawn with short linear ramps only (the same automation primitive as always: no value curves, nothing mixed),
   plus a 4 / 6 ms guard against clicks where the voice does not begin or end in a fade. */
function clipEnvelope(/** @type {AudioParam} */ param,/** @type {Xen.MultitrackClip} */ clip,lvl,tA,tB,spb,xa,xb,Lc){const g=fadeGeo(clip,Lc),dur=tB-tA,at=x=>tA+(x-xa)*spb;
 const gA=xa<=1e-9&&g.FI*spb>=.004?0:Math.min(dur*.5,.004),gB=xb>=Lc-1e-9&&g.FO*spb>=.006?0:Math.min(dur*.5,.006),x0=xa+gA/spb,x1=xb-gB/spb,marks=[];
 const sub=(a,b,shaped)=>{if(shaped)for(let k=0;k<=12;k++)marks.push(a+(b-a)*k/12);else marks.push(a,b)};if(g.FI>0)sub(0,g.FI,!!g.fin);if(g.FO>0)sub(Lc-g.FO,Lc,!!g.fout);marks.sort((p,q)=>p-q);
 param.setValueAtTime(0,tA);if(gA>0)param.linearRampToValueAtTime(lvl*fadeLevel(g,Lc,x0),tA+gA);let last=x0;
 for(const x of marks){if(x<=last+1e-9||x>=x1-1e-9)continue;param.linearRampToValueAtTime(lvl*fadeLevel(g,Lc,x),at(x));last=x}
 if(x1>last+1e-9)param.linearRampToValueAtTime(lvl*fadeLevel(g,Lc,x1),gB>0?tB-gB:tB);if(gB>0)param.linearRampToValueAtTime(0,tB)}
/* MT-SONGPARTS-01: the song parts a clip brought from the Wave Editor strip (A, B, C … and their sections C1, C2 …), in seconds of the
   clip's own audio, so trimming, splitting, copying and looping keep them in place. Saved with the project (per Multitrack session). */
const HEX=/^#[0-9a-f]{6}$/i;
function sanitizeSongParts(sp){if(!sp||typeof sp!=='object'||!Array.isArray(sp.parts))return undefined;const t=v=>Math.max(0,Math.round(num(v,0)*1000)/1000);
 const one=q=>q&&Number.isFinite(Number(q.s))&&Number.isFinite(Number(q.e))&&Number(q.e)>Number(q.s)?{s:t(q.s),e:t(q.e),l:String(q.l||'').slice(0,6),...(q.n?{n:String(q.n).slice(0,40)}:{}),c:HEX.test(q.c)?String(q.c).toLowerCase():'#a8a29e'}:null;
 const parts=sp.parts.slice(0,256).map(q=>{const o=one(q);if(!o)return null;const subs=(Array.isArray(q.subs)?q.subs:[]).slice(0,64).map(one).filter(Boolean);return subs.length>1?{...o,subs}:o}).filter(Boolean);
 return parts.length?{v:1,durationSec:t(sp.durationSec),parts}:undefined}
function sanitizeClip(c){const out={id:String(c.id||uid('clip')),materialId:String(c.materialId||''),startBeat:Math.max(0,num(c.startBeat,0)),
 inBeat:Math.max(0,num(c.inBeat,0)),gain:clamp(num(c.gain,1),0,2),fadeIn:clamp(num(c.fadeIn,0),0,256),fadeOut:clamp(num(c.fadeOut,0),0,256),muted:!!c.muted,fit:['natural','bpm'].includes(c.fit)?c.fit:'tempo'};if(num(c.sourceBpm,0)>0)out.sourceBpm=clamp(Number(c.sourceBpm),10,999);if(out.fit==='bpm'&&!out.sourceBpm)out.fit='natural';
 /* ROOM4-07: non-destructive warp. stretch multiplies the material cycle, warp 'grain' keeps the pitch, pitch is a granular offset in cents. Absent = original. */
 if(num(c.stretch,1)>0&&Math.abs(num(c.stretch,1)-1)>1e-9)out.stretch=clamp(Number(c.stretch),.05,20);if(c.warp==='grain')out.warp='grain';if(c.reverse)out.reverse=true;
 /* MTW-02: fade shapes. Absent = linear (exactly as before); 'eq' = equal power (sine quarter), 's' = S-curve. */
 if(FADE[c.fadeInShape])out.fadeInShape=c.fadeInShape;if(FADE[c.fadeOutShape])out.fadeOutShape=c.fadeOutShape;
 if(c.synth&&(c.synth.kind==='drum'||c.synth.kind==='bass')&&typeof c.synth.id==='string'&&c.synth.id){out.synth={kind:c.synth.kind,id:c.synth.id.slice(0,200),name:String(c.synth.name||'').slice(0,60)};if(c.warp==='synth')out.warp='synth'}if(Math.abs(num(c.pitch,0))>=.5)out.pitch=clamp(Number(c.pitch),-2400,2400);
 {const sp=sanitizeSongParts(c.songParts);if(sp)out.songParts=sp}
 if(Number.isFinite(Number(c.lenBeats))&&Number(c.lenBeats)>0)out.lenBeats=clamp(Number(c.lenBeats),1/64,1e5);else out.repeats=clamp(Math.round(num(c.repeats,1)),1,256);
 return out}
/** Any saved or imported project becomes a valid one; what is no project becomes a blank one.
 * @returns {Xen.MultitrackProject} */
function sanitize(raw,liveBpm){
 if(!raw||raw.format!==FORMAT||!Array.isArray(raw.tracks))return blankProject(liveBpm);
 const tracks=raw.tracks.slice(0,MAX_TRACKS).map((/** @type {Xen.MultitrackTrack} */ t,i)=>({id:String(t.id||uid('track')),name:String(t.name||('Track '+(i+1))).slice(0,60),volume:clamp(num(t.volume,.8),0,1.5),pan:clamp(num(t.pan,0),-1,1),
  mute:!!t.mute,solo:!!t.solo,pitch:clamp(num(t.pitch,0),-2400,2400),...(t.frozenBy?{frozenBy:String(t.frozenBy)}:{}),...(t.bounceOf?{bounceOf:String(t.bounceOf)}:{}),...(sanitizeFx(t.fx)?{fx:sanitizeFx(t.fx)}:{}),...(sanitizeEq(t.eq)?{eq:sanitizeEq(t.eq)}:{}),...(sanitizeAuto(t.auto)?{auto:sanitizeAuto(t.auto)}:{}),clips:(Array.isArray(t.clips)?t.clips:[]).slice(0,MAX_CLIPS).map(sanitizeClip).filter(c=>c.materialId)}));
 for(const t of tracks){if(t.frozenBy&&!tracks.some(x=>x.id===t.frozenBy&&x.id!==t.id))delete t.frozenBy}/* a freeze whose bounce track is gone is no freeze */
 const loop=raw.loop||{};const ls=Math.max(0,num(loop.start,0)),le=Math.max(ls+1/64,num(loop.end,ls+16));
 return {format:FORMAT,version:VERSION,id:KEY,name:String(raw.name||'Untitled Arrangement').slice(0,100),bpm:clamp(num(raw.bpm,108),20,400),
  beatsPerBar:clamp(num(raw.beatsPerBar,4),.5,64),grid:{div:clamp(Math.round(num(raw.grid?.div,4)),1,64),snap:raw.grid?.snap!==false},
  zoom:clamp(num(raw.zoom,28),.05,4000),trackHeight:clamp(num(raw.trackHeight,64),3,4000),loop:{on:!!loop.on,start:ls,end:le},master:{volume:clamp(num(raw.master?.volume,.9),0,1.5),reverbSize:clamp(num(raw.master?.reverbSize,2.2),.2,8),strip:masterStripOf(raw.master?.strip),spiral:spiralOf(raw.master?.spiral),psy:psyOf(raw.master?.psy)},
  markers:(Array.isArray(raw.markers)?raw.markers:[]).slice(0,256).filter(m=>m&&Number.isFinite(Number(m.beat))).map(m=>({id:String(m.id||uid('mk')),beat:Math.max(0,Number(m.beat)),name:String(m.name||'').slice(0,40),...(/^#[0-9a-f]{6}$/i.test(m.color)?{color:String(m.color).toLowerCase()}:{})})).sort((a,b)=>a.beat-b.beat),
  tracks:tracks.length?tracks:[blankTrack(0)],updatedAt:num(raw.updatedAt,Date.now())};
}
/* ---------- persistence (cold) ---------- */
const db=()=>__XenMultitrackInbox.db();// one database owner, shared with the Send-to-Multitrack inbox
async function loadProject(){const d=await db();return new Promise((ok,bad)=>{const q=d.transaction(STORE,'readonly').objectStore(STORE).get(KEY);q.onsuccess=()=>ok(q.result??null);q.onerror=()=>bad(q.error)})}
async function saveProject(p){const d=await db();return new Promise((ok,bad)=>{const tx=d.transaction(STORE,'readwrite');tx.objectStore(STORE).put({...p,updatedAt:Date.now()},KEY);tx.oncomplete=()=>ok(true);tx.onerror=()=>bad(tx.error)})}
/* MT-PROJECTS: more than one project. "current" stays the working project (every existing path keeps reading and writing it); the others are kept under "proj:<id>" in the same store.
   Starting a new project or opening another one puts the working project away under a new key first; nothing is deleted except by the explicit Delete of a project record
   (never the audio material: clips only reference the library). */
const ARCH='proj:';
const archTx=(mode,fn)=>db().then(d=>new Promise((ok,bad)=>{const tx=d.transaction(STORE,mode),r=fn(tx.objectStore(STORE));tx.oncomplete=()=>ok(r);tx.onerror=()=>bad(tx.error);tx.onabort=()=>bad(tx.error)}));
const archiveList=async()=>{const r=await archTx('readonly',st=>({k:st.getAllKeys(),v:st.getAll()}));const out=[];r.k.result.forEach((key,i)=>{if(typeof key==='string'&&key.startsWith(ARCH)){const x=r.v.result[i]||{};out.push({key,name:String(x.name||'Untitled').slice(0,100),bpm:num(x.bpm,0),tracks:(x.tracks||[]).length,clips:(x.tracks||[]).reduce((n,t)=>n+(t.clips?.length||0),0),updatedAt:num(x.updatedAt,0)})}});return out.sort((a,b)=>b.updatedAt-a.updatedAt)};
const archiveGet=async key=>(await archTx('readonly',st=>st.get(key))).result??null;
const archivePut=async(p,key)=>{const k=key||ARCH+uid('p');await archTx('readwrite',st=>st.put({...p,id:k,updatedAt:Date.now()},k));return k};
const archiveDelete=key=>typeof key==='string'&&key.startsWith(ARCH)?archTx('readwrite',st=>st.delete(key)):Promise.reject(Error('Not a saved project.'));
function XmtProjects({name,rev,actions}){
 const[open,setOpen]=P.useState(false),[items,setItems]=P.useState(null),[err,setErr]=P.useState('');
 P.useEffect(()=>{if(!open)return;let live=true;setErr('');setItems(null);archiveList().then(l=>{if(live)setItems(l)}).catch(()=>{if(live)setErr('Saved projects could not be read.')});return()=>{live=false}},[open,rev]);
 const date=t=>t?new Date(t).toLocaleString(undefined,{dateStyle:'short',timeStyle:'short'}):'';
 const btn=(label,run,extra={})=>u.jsx('button',{type:'button',onClick:run,...extra,children:label});
 return u.jsxs('span',{className:'xmt-projects','data-xmt-projects':'true',style:{position:'relative',display:'inline-flex',gap:6,alignItems:'center'},children:[
  btn('+ New project',()=>{setOpen(false);actions.create()},{title:'Start a new, empty project. The current project is kept in the project list.','data-xmt-new-project':'true'}),
  btn('Projects ▾',()=>setOpen(o=>!o),{'aria-expanded':open,title:'Your saved projects: open, copy, rename, delete','data-xmt-open-projects':'true'}),
  open?u.jsxs('div',{role:'dialog','aria-label':'Projects','data-xmt-project-list':'true',onKeyDown:e=>{if(e.key==='Escape'){e.stopPropagation();setOpen(false)}},style:{position:'absolute',right:0,top:'100%',zIndex:40,minWidth:360,maxHeight:380,overflow:'auto',background:'#0b0f14',border:'1px solid #3a4756',padding:8,display:'flex',flexDirection:'column',gap:6},children:[
   u.jsx('div',{style:{fontWeight:600},children:'Working project: '+name}),
   btn('Save a copy of the working project',()=>actions.copyCurrent().then(()=>setOpen(false)),{'data-xmt-copy-current':'true'}),
   err?u.jsx('div',{className:'muted',children:err}):null,
   items===null?u.jsx('div',{className:'muted',children:err||'Loading…'}):items.length?items.map(it=>u.jsxs('div',{'data-xmt-project':it.key,style:{display:'flex',flexDirection:'column',gap:2,borderTop:'1px solid #26303b',paddingTop:6},children:[
    u.jsx('div',{children:it.name}),u.jsx('div',{className:'muted',children:(it.bpm?Math.round(it.bpm*100)/100+' BPM · ':'')+it.tracks+' tracks · '+it.clips+' clips · '+date(it.updatedAt)}),
    u.jsxs('div',{style:{display:'flex',gap:6},children:[btn('Open',()=>actions.open(it.key).then(()=>setOpen(false)),{'data-xmt-project-open':it.key}),btn('Copy',()=>actions.copy(it.key).then(()=>actions.refresh()),{'data-xmt-project-copy':it.key}),btn('Rename',()=>actions.rename(it.key,it.name).then(()=>actions.refresh()),{'data-xmt-project-rename':it.key}),btn('Delete',()=>actions.remove(it.key,it.name).then(()=>actions.refresh()),{'data-xmt-project-delete':it.key})]})]},it.key))
    :u.jsx('div',{className:'muted',children:'No other saved projects yet. "+ New project" puts the current one here.'})]}):null]});
}
/* ---------- material library (read-only consumer) ---------- */
function materials(){try{return (bs().entries||[]).filter(e=>e&&e.id)}catch{return []}}
function matBeats(entry){const bars=num(entry?.bars,1),bpb=num(entry?.beatsPerBar,4);return Math.max(1/16,(bars>0?bars:1)*(bpb>0?bpb:4))}
/* Two conversions per clip: 'tempo' = bars x beats of the material (as the Live Room does);
   'natural' = real audio length at the project tempo, original speed (takes, free material). */
function naturalSec(entry){const a=num(entry?.loopStartSec,0),b=num(entry?.loopEndSec,num(entry?.durationSec,0));return Math.max(.01,b-a>0?b-a:num(entry?.durationSec,1))}
function baseCycleBeats(entry,clip,bpm){if(clip?.fit==='natural')return Math.max(1/64,naturalSec(entry)*bpm/60);if(clip?.fit==='bpm'&&clip.sourceBpm>0)return Math.max(1/64,naturalSec(entry)*clip.sourceBpm/60);return matBeats(entry)}
function cycleBeats(entry,clip,bpm){return Math.max(1/64,baseCycleBeats(entry,clip,bpm)*(clip?.stretch>0?clip.stretch:1))}
/** Length in beats: set by hand, otherwise the repeats of its material.
 * @returns {number} */
function clipLen(/** @type {Xen.MultitrackClip} */ c,lib,bpm){return /** @type {number} */ (c.lenBeats)>0?/** @type {number} */ (c.lenBeats):cycleBeats(lib.get(c.materialId),c,bpm)*(c.repeats||1)}
/* ROOM4-05: 'Original speed' clips keep their REAL length and in-point when the project tempo changes. Their stored length/in-point are in
   beats at the old tempo; without this a 4 s clip of 8 beats at 120 BPM became 8 s (looped twice) at 60 BPM. Other fits are beat-bound by design. */
/* MT-TEMPO: the tempo box used to commit on EVERY keystroke (typing 120 passed through 20 and re-timed every clip each time). The field keeps a draft and commits once (Enter / leaving the field /
   releasing the slider); the slider is logarithmic (20-400 BPM) so that a normal tempo is easy to hit, the box takes any value (comma or point), Up / Down = 1 BPM, Shift 10, Alt 0.1; Escape cancels. */
function XmtTempo({value,onCommit}){
 const[draft,setDraft]=P.useState(null);const shown=draft===null?String(Math.round(value*100)/100):draft;
 const done=raw=>{setDraft(null);const n=clamp(num(String(raw).replace(',','.'),value),20,400);if(Math.abs(n-value)>1e-6)onCommit(Math.round(n*100)/100)};
 const toPos=b=>Math.log(clamp(b,20,400)/20)/Math.log(20),fromPos=x=>20*Math.pow(20,x);
 return u.jsxs('label',{title:'Project tempo in BPM (20-400). Type a value and press Enter, or drag the slider. Clips in tempo-fit or source-tempo mode follow it by playback rate only.','data-xmt-tempo':'true',style:{display:'inline-flex',gap:4,alignItems:'center'},children:['Tempo',
  u.jsx('input',{type:'range',min:0,max:1000,step:1,'aria-label':'Tempo slider',value:Math.round(toPos(num(shown,value))*1000),style:{width:110},
   onChange:e=>setDraft(String(Math.round(fromPos(/** @type {any} */ (e.target).value/1000)*10)/10)),onPointerUp:()=>draft!==null&&done(shown),onKeyUp:()=>draft!==null&&done(shown),onBlur:()=>draft!==null&&done(shown)}),
  u.jsx(globalThis.__XenDigitInput,{value:draft!==null?num(draft,value):value,min:20,max:400,digits:3,decimals:1,commitOnBlurOrEnter:!0,'aria-label':'Tempo BPM','data-xmt-tempo-digits':'true',style:{height:24,padding:'0 5px'},
   onChange:v=>{setDraft(null);const n=clamp(v,20,400);if(Math.abs(n-value)>1e-6)onCommit(Math.round(n*100)/100)}}),'BPM']});
}
function retempo(/** @type {Xen.MultitrackProject} */ project,bpm){const f=project.bpm/bpm;if(!(f>0)||f===1)return {...project,bpm};const r=v=>Math.round(v*1e9)/1e9;
 return {...project,bpm,tracks:project.tracks.map(t=>t.clips.some(c=>c.fit==='natural')?{...t,clips:t.clips.map((/** @type {Xen.MultitrackClip} */ c)=>c.fit!=='natural'?c:{...c,...(/** @type {number} */ (c.lenBeats)>0?{lenBeats:Math.max(1/64,r(/** @type {number} */ (c.lenBeats)/f))}:{}),inBeat:r(c.inBeat/f)})}:t)}}
/* ---------- decoded audio: once per material, context-independent ---------- */
const audio=new Map();// materialId -> {status,buffer,peaks,error,size}
const audioListeners=new Set();const audioNotify=()=>{for(const f of audioListeners)f()};
function computePeaks(/** @type {AudioBuffer} */ buffer){const frames=buffer.length,bins=Math.max(64,Math.min(8192,Math.floor(frames/128))),out=new Float32Array(bins);
 for(let ch=0;ch<Math.min(2,buffer.numberOfChannels);ch++){const d=buffer.getChannelData(ch);for(let b=0;b<bins;b++){const a=Math.floor(b*frames/bins),z=Math.floor((b+1)*frames/bins);let m=out[b];for(let i=a;i<z;i+=2){const v=d[i]<0?-d[i]:d[i];if(v>m)m=v}out[b]=m}}return out}
function requestAudio(entry){if(!entry)return null;const size=entry.blob?.size??-1;let r=audio.get(entry.id);if(r&&(r.status!=='error'||r.size===size)&&(r.size===size||size<0))return r;
 r={status:'loading',buffer:null,peaks:null,error:'',size};audio.set(entry.id,r);
 r.promise=(async()=>{try{
   // Starter/demo materials receive their audio only on request (same owner as the Live Room).
   try{await __XenStarterMaterial.ensure({kind:'material',id:entry.id})}catch{}
   const fresh=materials().find(x=>x.id===entry.id)||entry;r.size=fresh.blob?.size??-1;
   const blob=__materialAudioBlob(fresh,'multitrack-decode');
   r.buffer=globalThis.__XenAudioDecode?.decode
    ?await globalThis.__XenAudioDecode.decode(blob,{name:fresh.name||'',type:blob.type||''})
    :await new (globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext)(1,1,48000).decodeAudioData(await blob.arrayBuffer());
   if(r.buffer&&typeof globalThis.__xenSealAudioBuffer==='function')globalThis.__xenSealAudioBuffer(r.buffer,1);
   r.peaks=computePeaks(r.buffer);r.status='ready';
  }catch(e){r.status='error';r.error=String(e?.message||e).slice(0,160)}finally{audioNotify()}})();return r}
/* ROOM4-05: one quiet line of facts about the clip's source audio, e.g. "Stereo · 48 kHz · 00:12.8". */
function sourceInfo(/** @type {AudioBuffer} */ b){if(!b)return 'decoding source …';const s=b.duration,m=Math.floor(s/60),r=(s-m*60).toFixed(1).padStart(4,'0'),ch=b.numberOfChannels;
 const hz=b.sampleRate/1000;return (ch===1?'Mono':ch===2?'Stereo':ch+' channels')+' · '+(Number.isInteger(hz)?hz:hz.toFixed(1).replace('.',','))+' kHz · '+String(m).padStart(2,'0')+':'+r}
/* ROOM4-05: decoded PCM is only needed while Room IV is open (cold-room contract); finished buffers are dropped on leaving, in-flight decodes are left alone. */
function releaseDecoded(){for(const [id,r] of [...audio])if(r.status!=='loading')audio.delete(id);for(const [k,v] of [...variants])if(v.status!=='loading')variants.delete(k);for(const [k,v] of [...synthVars])if(v.status!=='loading')synthVars.delete(k)}
function regionOf(entry,/** @type {AudioBuffer} */ buffer){const d=buffer.duration,a=clamp(num(entry?.loopStartSec,0),0,Math.max(0,d-.01)),b=clamp(num(entry?.loopEndSec,d),a+.01,d);return {a,b,len:b-a}}
/* One voice: a portion [pa,pb) of a clip, in beats, starting at audio time tA. Shared by live play and mixdown. */
/* ---------- ROOM4-07 · warp: stretch / compress, granular (pitch-keeping) fit and granular pitch ----------
   Nothing is stored: a variant is PCM derived from the untouched source and kept in RAM only (cold, rendered in the
   shared offline PCM worker that PITCH-HQ-01 uses). The clip only carries stretch / warp / pitch, so the original is
   always one reset away. Until a variant is ready (or if it cannot be rendered) the clip plays tape-style.
   R = source seconds per output second. Tape: playbackRate R, pitch follows. Granular: the pitch stays (times the
   offset). R>1 (compress): shift the source by pitch/R at equal length, play at R. R<1 (stretch): first lengthen the
   source by 1/R (plain resampling, pitch drops by R), then shift by pitch/R, play at rate 1 (full bandwidth). */
const variants=new Map();// key -> {status,buffer,error,promise,last}
const variantListeners=new Set();
function trimAudioCache(map,maxCount,maxBytes,keepRow){
 const rowBytes=v=>(v?.buffer?.length??0)*(v?.buffer?.numberOfChannels??1)*4;
 let bytes=0;for(const v of map.values())bytes+=rowBytes(v);
 if(map.size<=maxCount&&bytes<=maxBytes)return;
 const old=[...map].filter(([,v])=>v.status!=='loading'&&v!==keepRow).sort((x,y)=>x[1].last-y[1].last);
 for(const [k,v] of old){if(map.size<=maxCount&&bytes<=maxBytes)break;map.delete(k);bytes-=rowBytes(v)}
}
const pitchCentsOf=(/** @type {Xen.MultitrackClip} */ c,/** @type {Xen.MultitrackTrack | null} */ t)=>num(c?.pitch,0)+num(t?.pitch,0);
function variantPlan(/** @type {Xen.MultitrackClip} */ c,/** @type {Xen.MultitrackTrack | null} */ t,entry,/** @type {AudioBuffer} */ buffer,bpm){
 const cents=pitchCentsOf(c,t),grain=c.warp==='grain',rev=!!c.reverse;if(!grain&&Math.abs(cents)<.5&&!rev)return null;if(!entry||!buffer)return null;
 const r=regionOf(entry,buffer),spb=60/bpm,R=clamp(r.len/(cycleBeats(entry,c,bpm)*spb),.0625,16),p=Math.pow(2,cents/1200);
 const shift=grain?p/R:p,up=grain&&R<1?1/R:1;if(Math.abs(shift-1)<1e-4&&Math.abs(up-1)<1e-4&&!rev)return null;
 if(shift<.25||shift>4)return {error:'outside the granular range (¼× to 4×): playing tape-style'};
 const sr=buffer.sampleRate,a=Math.max(0,Math.round(r.a*sr)),b=Math.min(buffer.length,Math.max(a+1,Math.round(r.b*sr))),L=b-a,out=Math.round(L*up),ch=Math.min(2,buffer.numberOfChannels);
 if(L<Math.round(.03*sr)&&(Math.abs(shift-1)>=1e-4||Math.abs(up-1)>=1e-4))return {error:'too short for granular rendering: playing tape-style'};
 if(2*(2*out*ch*4)+1048576>48*1024*1024)return {error:'too long for granular rendering (about '+Math.floor(23.5e6/(ch*4*2)/sr)+' s after stretching): playing tape-style'};
 return {key:entry.id+'|'+a+'|'+b+'|'+shift.toFixed(5)+'|'+up.toFixed(5)+(rev?'|rev':''),a,b,L,out,ch,sr,shift,up,rev};
}
function requestVariant(plan,/** @type {AudioBuffer} */ buffer){
 if(!plan||plan.error)return null;let row=variants.get(plan.key);if(row&&row.status!=='error'){row.last=Date.now();return row}
 row={status:'loading',buffer:null,error:'',last:Date.now()};variants.set(plan.key,row);
 row.promise=(async()=>{try{
   let channels=[];for(let i=0;i<plan.ch;i++){const d=buffer.getChannelData(i).slice(plan.a,plan.b);if(plan.rev)d.reverse();channels.push(d)}
   if(plan.up>1+1e-6){// lengthen by plain resampling (cyclic, so the loop seam stays continuous)
    const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext,octx=new Offline(plan.ch,plan.out,plan.sr),region=octx.createBuffer(plan.ch,plan.L,plan.sr);
    channels.forEach((d,i)=>region.copyToChannel(d,i));const src=octx.createBufferSource();src.buffer=region;src.loop=true;src.playbackRate.value=1/plan.up;src.connect(octx.destination);src.start(0);
    const rendered=await octx.startRendering();channels=[];for(let i=0;i<plan.ch;i++)channels.push(rendered.getChannelData(i).slice(0,plan.out));
   }
   let data=channels,release=null;
   if(Math.abs(plan.shift-1)>=1e-4){
    for(let attempt=0;;attempt++){
     try{const result=await __xenSharedOfflinePCMWorker.render({loop:true,rate:plan.sr,sourceRate:plan.sr,frames:plan.out,pitch:plan.shift,channels:channels.map(c=>c.slice())});data=result.channels;release=result.release;break}
     catch(e){if(attempt<6&&/capacity busy/i.test(String(e?.message||e))){await new Promise(ok=>setTimeout(ok,700));continue}throw e}
    }
   }
   try{const out=new AudioBuffer({numberOfChannels:plan.ch,length:plan.out,sampleRate:plan.sr});data.forEach((d,i)=>out.copyToChannel(d,i));if(typeof globalThis.__xenSealAudioBuffer==='function')globalThis.__xenSealAudioBuffer(out,1);row.buffer=out;row.status='ready'}finally{release?.()}
   // keep RAM bounded by count and byte budget: drop least recently used finished variants
   trimAudioCache(variants,24,128*1024*1024,row);
  }catch(e){row.status='error';row.error=String(e?.message||e).slice(0,160)}finally{audioNotify();for(const f of variantListeners)f()}})();
 return row}
/* ---------- ROOM4-15 · the synthetic plan for drum and bass pattern clips ----------
   A clip that came from a drum or bass pattern remembers its source (clip.synth = {kind,id,name}). With warp 'synth' a tempo change or a stretch does NOT stretch the audio:
   the pattern is synthesised again by its own engine at the tempo the clip needs (project tempo divided by the stretch), so a snare stays a snare. One cycle is rendered
   (RAM only, like the granular variants) and then plays like any material at rate 1. Until it is ready, or when the engine cannot render it, the recorded audio plays (tape). */
const synthVars=new Map();
function synthPlan(/** @type {Xen.MultitrackClip | null | undefined} */ c,bpm){if(c?.warp!=='synth'||!c.synth)return null;const st=/** @type {number} */ (c.stretch)>0?/** @type {number} */ (c.stretch):1,bt=bpm/st;
 if(!(bt>=20&&bt<=400))return {error:'pattern tempo '+Math.round(bt)+' BPM is outside 20 to 400: playing the recorded audio'};
 return {key:'syn|'+c.synth.kind+'|'+c.synth.id+'|'+bt.toFixed(3),kind:c.synth.kind,id:c.synth.id,bpm:bt}}
function requestSynth(plan){if(!plan||plan.error)return null;let row=synthVars.get(plan.key);if(row&&row.status!=='error'){row.last=Date.now();return row}
 row={status:'loading',buffer:null,error:'',last:Date.now(),bpm:plan.bpm};synthVars.set(plan.key,row);
 row.promise=(async()=>{try{const owner=__XenRhythmSources.current;if(!owner)throw Error('open the Live Room once so that the pattern library is available');
   const r=await (plan.kind==='drum'?owner.renderDrum(plan.id,{bpm:plan.bpm}):owner.renderBass(plan.id,{bpm:plan.bpm})),sr=r.buffer.sampleRate;
   const n=Math.max(1,Math.min(r.buffer.length,Math.round(r.bars*r.beatsPerBar*60/r.bpm*sr))),fade=Math.min(n,Math.round(.003*sr)),out=new AudioBuffer({numberOfChannels:2,length:n,sampleRate:sr});
   for(let i=0;i<2;i++){const d=r.buffer.getChannelData(Math.min(i,r.buffer.numberOfChannels-1)).slice(0,n);for(let k=0;k<fade;k++)d[n-1-k]*=k/fade;out.copyToChannel(d,i)}
   row.buffer=out;row.status='ready';
   trimAudioCache(synthVars,16,64*1024*1024,row);
  }catch(e){row.status='error';row.error=String(e?.message||e).slice(0,160)}finally{audioNotify();for(const f of variantListeners)f()}})();
 return row}
/* What a voice really plays: the ready variant (whole buffer = one material cycle) or the source region (tape). */
function voiceSource(/** @type {Xen.MultitrackClip} */ c,/** @type {Xen.MultitrackTrack} */ t,entry,buffer,bpm){const sp=synthPlan(c,bpm);let buf=buffer,ent=entry,pre='',note='',ready=false;
 if(sp){if(sp.error){note=sp.error;pre='s!|'}else{const row=synthVars.get(sp.key);if(row?.status==='ready'){row.last=Date.now();buf=row.buffer;ent={...entry,loopStartSec:0,loopEndSec:row.buffer.duration};pre='s:'+sp.key+'|';ready=true}
  else{note=row?.status==='error'?'pattern render failed ('+row.error+'): playing the recorded audio':'rendering the pattern …';pre='s?'+(row?.status||'none')+'|'}}}
 const v=voiceSourceBase(c,t,ent,buf,bpm);return {...v,key:pre+v.key,state:v.state&&v.state!=='granular'?v.state:ready?'pattern '+Math.round(/** @type {any} */ (sp).bpm)+' BPM':(note||v.state)}}
function voiceSourceBase(/** @type {Xen.MultitrackClip} */ c,t,entry,buffer,bpm){const plan=variantPlan(c,t,entry,buffer,bpm);
 if(!plan)return {buffer,region:regionOf(entry,buffer),state:'',key:''};
 if(plan.error)return {buffer,region:regionOf(entry,buffer),state:plan.error,key:'!'};
 const row=variants.get(plan.key);if(row?.status==='ready'){row.last=Date.now();return {buffer:row.buffer,region:{a:0,b:row.buffer.duration,len:row.buffer.duration},state:'granular',key:plan.key}}
 return {buffer,region:regionOf(entry,buffer),state:row?.status==='error'?'render failed ('+row.error+'): playing the plain source':'rendering …',key:plan.key+'?'+(row?.status||'none')}}
function prepareVariants(/** @type {Xen.MultitrackProject} */ project,lib,wait){const jobs=[];for(const t of project.tracks){if(isFrozen(project,t))continue;for(const c of t.clips){const sy=requestSynth(synthPlan(c,project.bpm));if(sy?.promise&&sy.status==='loading')jobs.push(sy.promise);const e=lib.get(c.materialId),au=e?audio.get(e.id):null;if(!au||au.status!=='ready')continue;const row=requestVariant(variantPlan(c,t,e,au.buffer,project.bpm),au.buffer);if(row?.promise&&row.status==='loading')jobs.push(row.promise)}}return wait?Promise.all(jobs):null}
function planVoice(/** @type {OfflineAudioContext} */ ctx,dest,/** @type {Xen.MultitrackClip} */ clip,entry,sourceBuffer,pa,pb,tA,tB,spb,isStart,isEnd,track){
 const vs=voiceSource(clip,track,entry,sourceBuffer,60/spb),buffer=vs.buffer;
 const mb=cycleBeats(entry,clip,60/spb),r=vs.region,rate=clamp(r.len/(mb*spb),.0625,16),off=pa-clip.startBeat+clip.inBeat;
 const frac=((off/mb)%1+1)%1,offset=r.a+frac*r.len,dur=Math.max(.004,tB-tA),lvl=clip.muted?0:clip.gain;
 const fi=Math.min(dur*.5,isStart?Math.max(.004,clip.fadeIn*spb):.004),fo=Math.min(dur*.5,isEnd?Math.max(.006,clip.fadeOut*spb):.006);
 const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buffer;src.loop=true;src.loopStart=r.a;src.loopEnd=r.b;src.playbackRate.value=rate;
 /* MTW-02: clips without fades, and whole clips with linear fades, are scheduled exactly as before; everything else (a shape, or a voice that is only a part of a faded clip) gets the position-accurate level */
 if(!clip.fadeInShape&&!clip.fadeOutShape&&((isStart&&isEnd)||!(clip.fadeIn>0||clip.fadeOut>0))){g.gain.setValueAtTime(0,tA);g.gain.linearRampToValueAtTime(lvl,tA+fi);g.gain.setValueAtTime(lvl,tB-fo);g.gain.linearRampToValueAtTime(0,tB)}
 else clipEnvelope(g.gain,clip,lvl,tA,tB,spb,pa-clip.startBeat,pb-clip.startBeat,/** @type {number} */ (clip.lenBeats)>0?clip.lenBeats:mb*(clip.repeats||1));
 /* MTW-02 sample grid: a clip at its original speed starts ON a sample of the output. Off the grid the buffer source interpolates linearly between two samples for the whole clip,
    which dulls it (measured: white noise 2.6 dB quieter, the highs most). The shift is less than half a sample (about 10 µs). Tape-speed clips are interpolated anyway and stay as they were. */
 let tS=tA;if(Math.abs(rate-1)<1e-9&&buffer.sampleRate===ctx.sampleRate){const q=ctx.sampleRate;src.playbackRate.value=1;tS=Math.round(tA*q)/q;src.loopStart=Math.round(r.a*q)/q;src.loopEnd=Math.max(src.loopStart+1/q,Math.round(r.b*q)/q)}
 src.connect(g);g.connect(dest);src.start(tS,offset);src.stop(tB+.01);return {src,g,rate}}
/* ---------- ROOM4-09 · track effects: one builder for live play and for the mixdown (native nodes only) ----------
   Chain after the track EQ: low cut -> high cut -> drive -> master, plus a tempo-synced echo and a send into one shared
   reverb. A track without effects gets NO extra node (the signal path, and so the exported PCM, is exactly as before). */
/* effective effect settings: a parameter with a curve forces its stage to exist (its knob value is only the starting point) */
function fxEff(/** @type {Xen.MultitrackTrack} */ t){const f=fxOf(t),a=t?.auto;if(a){if(a.lowCut&&f.lowCut<=0)f.lowCut=AUTO.lowCut.min;if(a.highCut&&f.highCut>=20000)f.highCut=19999;if(a.reverb&&f.reverb<=0)f.reverb=.0001;if(a.echoMix&&f.echoBeats>0&&f.echoMix<=0)f.echoMix=.0001}return f}
const chainSig=(/** @type {Xen.MultitrackTrack} */ t)=>fxShape(fxEff(t))+(hasAuto(t,'volume')?'v':'');
function driveCurve(a){return globalThis.__XenCurves.tanh(1+a*8,1024,true)}
const driveMakeup=a=>1/Math.pow(1+a*8,.7);
/* Deterministic stereo impulse response (seeded noise, exponential decay, darker towards the end): the same tail live and in every export. */
/* MT-MASTER-01: the arrangement's master strip – the same chain for listening (live) and the mixdown (OfflineAudioContext), so both sound alike.
   Glue (bus compressor) → Tape (soft saturation, 4× oversampled) → Air (high shelf, also negative = warm) → Limit (soft limiter: never above the ceiling).
   Off = not in the signal path at all (the mixdown stays bit-identical to before). Stems and loudness matching stay raw (no strip). */
/* MT-SPIRAL-01: the Psychedelic Spiral (Live Room, see docs/REVIEW_LIVE_FX_2026-11-25.md) as a shared SEND bus of the arrangement, 100 % wet:
   wavefolder (4× oversampled) → two 4-stage all-pass phasers L / R swept by slow LFOs → stereo delays with crossed feedback (high-pass / low-pass
   in the loop, delay times breathing with a drift LFO) → glue compressor → low-pass. The same builder runs for listening and for the mixdown.
   Settings (project, master.spiral): drive (fold), color (tone / phaser range), motion (LFO speed and depth), feedback (crossed echo). */
/* unit gain for small signals (slope 1 at 0): the fold only folds where the drive pushes it, a quiet send stays quiet */
function foldCurve(drive){const n=4096,c=new Float32Array(n),k=1+drive*5,g=k*Math.PI/2;for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.sin(x*g)/g*1.4}return c}
function buildSpiralBus(/** @type {BaseAudioContext} */ ctx,raw,/** @type {GainNode} */ dest){const v0=spiralOf(raw),N=[],mk=n=>{N.push(n);return n},bq=(type,f,q)=>{const b=mk(ctx.createBiquadFilter());b.type=type;b.frequency.value=f;if(q!=null)b.Q.value=q;return b};
 const input=mk(ctx.createGain()),pre=bq('highpass',120,.6),tilt=bq('highshelf',2400),drv=mk(ctx.createGain()),fold=mk(ctx.createWaveShaper()),dc=bq('highpass',25,.7);fold.oversample='4x';
 input.connect(pre);pre.connect(tilt);tilt.connect(drv);drv.connect(fold);fold.connect(dc);
 const lfoS=mk(ctx.createOscillator()),lfoD=mk(ctx.createOscillator());lfoS.frequency.value=.11;lfoD.frequency.value=.037;lfoD.type='triangle';
 const merge=mk(ctx.createChannelMerger(2)),depths=[],sides=[];
 for(let c=0;c<2;c++){let tail=dc;const aps=[];for(let k=0;k<4;k++){const ap=bq('allpass',400*Math.pow(2.1,k)*(c?1.07:1),.7);tail.connect(ap);tail=ap;aps.push(ap);const d=mk(ctx.createGain());lfoS.connect(d);d.connect(ap.frequency);depths.push({d,base:ap.frequency.value})}
  const dl=mk(ctx.createDelay(2)),fb=mk(ctx.createGain()),hp=bq('highpass',180,.5),lp=bq('lowpass',3600,.5),dmod=mk(ctx.createGain());dl.delayTime.value=c?.31:.23;lfoD.connect(dmod);dmod.connect(dl.delayTime);
  tail.connect(dl);dl.connect(hp);hp.connect(lp);const out=mk(ctx.createGain());tail.connect(out);lp.connect(out);out.connect(merge,0,c);sides.push({dl,fb,lp,dmod,lpOut:lp})}
 /* crossed feedback: L echo feeds R delay, R echo feeds L delay */
 sides[0].lpOut.connect(sides[0].fb);sides[0].fb.connect(sides[1].dl);sides[1].lpOut.connect(sides[1].fb);sides[1].fb.connect(sides[0].dl);
 const comp=mk(ctx.createDynamicsCompressor()),post=bq('lowpass',9000,.5),output=mk(ctx.createGain());comp.threshold.value=-18;comp.ratio.value=3;comp.attack.value=.01;comp.release.value=.2;
 merge.connect(comp);comp.connect(post);post.connect(output);output.gain.value=.45;/* the Web Audio compressor adds its own make-up gain */output.connect(dest);lfoS.start();lfoD.start();
 const set=(raw2,now=ctx.currentTime)=>{const v=spiralOf(raw2),at=(/** @type {AudioParam} */ prm,x)=>prm.setTargetAtTime(x,now,.05);
  fold.curve=foldCurve(v.drive);at(drv.gain,.6+v.drive*2.4);at(tilt.gain,-6+v.color*12);at(post.frequency,3000+v.color*9000);
  at(lfoS.frequency,.03+v.motion*.6);at(lfoD.frequency,.01+v.motion*.12);for(const {d,base} of depths)at(d.gain,base*(.15+v.motion*.75));
  for(const sd of sides){at(sd.fb.gain,v.feedback);at(sd.dmod.gain,.002+v.motion*.012);at(sd.lp.frequency,1800+v.color*5200)}};
 set(v0);return {input,set,sig:JSON.stringify(v0),dispose(){try{lfoS.stop();lfoD.stop()}catch{}for(const n of N)try{n.disconnect()}catch{}}}}
/* FX-NET-02: the Psy Lab as a shared send bus (the patch's whole effect chain on the arrangement); master.psy = {patch: patch id} */
/* FX-NET-03: the crystal resonators of the send sit on the Live Room grid (as in the Psy Lab room) or on a fixed 220 Hz */
const psyRes=raw=>{const m=psyLab();return psyOf(raw).res==='grid'&&m?.gridRes?m.gridRes():[220]};
const psyLab=()=>{try{return __xenLoadDeferred('psylab')}catch{return null}};
function psyPatchOf(id){const m=psyLab(),list=m?.fxPatches?m.fxPatches():[];return list.find(p=>p.id===id)||list.find(p=>p.id===PSY_DEF_PATCH)||list[0]||null}
function buildPsyBus(/** @type {BaseAudioContext} */ ctx,raw,/** @type {GainNode} */ dest){const m=psyLab(),pat=psyPatchOf(psyOf(raw).patch);if(!m?.fxBus||!pat){const g=ctx.createGain();return {input:g,ready:Promise.resolve(),set(){},dispose(){try{g.disconnect()}catch{}},sig:''}}
 const b=m.fxBus(ctx,{params:pat.params,res:psyRes(raw),dest});return {...b,sig:pat.id,resSig:psyOf(raw).res,setPatch(id){const q=psyPatchOf(id);if(q){this.sig=q.id;b.set(q.params)}},setRes(raw2){this.resSig=psyOf(raw2).res;b.set(null,psyRes(raw2))}}}
function tapeCurve(amount){if(amount<=0){const c=new Float32Array(2048);for(let i=0;i<2048;i++)c[i]=i/2047*2-1;return c}return globalThis.__XenCurves.tanh(1+amount*7,2048,true)}
/* Limit: soft limiter lim·tanh(x/lim) – below the ceiling almost linear, never above it. The shaper sees x/4 (range ±4) and stores y/4; the post gain ×4 restores the level. */
function limitCurve(ceilDb){const n=4096,c=new Float32Array(n),lim=Math.pow(10,ceilDb/20);for(let i=0;i<n;i++){const x=(i/(n-1)*2-1)*4;c[i]=lim*Math.tanh(x/lim)/4}return c}
function buildMasterStrip(/** @type {BaseAudioContext} */ ctx,/** @type {import('../ts/multitrack/multitrack').MultitrackMasterStrip} */ st){const s=masterStripOf(st),input=ctx.createGain(),glue=ctx.createDynamicsCompressor(),tape=ctx.createWaveShaper(),air=ctx.createBiquadFilter(),pre=ctx.createGain(),clip=ctx.createWaveShaper(),post=ctx.createGain(),output=ctx.createGain();
 air.type='highshelf';air.frequency.value=9000;tape.oversample='4x';clip.oversample='4x';pre.gain.value=.25;post.gain.value=4;
 /* the Web Audio compressor adds its own make-up gain: Glue needs none; a compressor is NOT used as the limiter (its make-up made it louder, not safe) */
 input.connect(glue);glue.connect(tape);tape.connect(air);air.connect(pre);pre.connect(clip);clip.connect(post);post.connect(output);
 const set=(st2,now=ctx.currentTime)=>{const v=masterStripOf(st2),at=(/** @type {AudioParam} */ prm,x)=>prm.setTargetAtTime(x,now,.03);
  at(glue.threshold,-4-v.glue*22);at(glue.ratio,1+v.glue*3);at(glue.knee,12);glue.attack.value=.03;glue.release.value=.28;
  tape.curve=tapeCurve(v.tape);at(air.gain,v.air);clip.curve=limitCurve(v.ceil)};
 set(s);return {input,output,set,sig:()=>'on',dispose(){for(const n of [input,glue,tape,air,pre,clip,post,output])try{n.disconnect()}catch{}}}}
function reverbIR(/** @type {BaseAudioContext} */ ctx,size){const sr=ctx.sampleRate,n=Math.max(64,Math.round(clamp(size,.2,8)*sr)),buf=ctx.createBuffer(2,n,sr);
 for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);let seed=(0x9e3779b9^(ch*0x85ebca6b)^n)>>>0,lp=0,energy=0;const pre=Math.round(.012*sr);
  for(let i=pre;i<n;i++){seed=(seed+0x6d2b79f5)>>>0;let x=Math.imul(seed^(seed>>>15),1|seed);x=(x+Math.imul(x^(x>>>7),61|x))^x;const w=(((x^(x>>>14))>>>0)/4294967296)*2-1;
   const u=(i-pre)/(n-pre),k=.25+.7*u;lp+=(w-lp)*(1-k);const v=lp*Math.pow(1-u,2)*Math.exp(-3.2*u);d[i]=v;energy+=v*v}
  const g=energy>0?.5/Math.sqrt(energy):0;for(let i=pre;i<n;i++)d[i]*=g}
 if(typeof globalThis.__xenSealAudioBuffer==='function')globalThis.__xenSealAudioBuffer(buf,1);
 return buf}
const echoTime=(f,spb)=>clamp(f.echoBeats*spb,.005,4);
function fxTailSec(/** @type {Xen.MultitrackProject} */ project){let tail=0;const any=project.tracks.some(t=>t.solo),spb=60/project.bpm;
 for(const t of project.tracks){if(t.mute||(any&&!t.solo)||!(t.volume>0)||isFrozen(project,t))continue;const f=fxEff(t),sh=fxShape(f);
  if(sh.includes('e')){const fb=clamp(f.echoFb,0,.92);tail=Math.max(tail,echoTime(f,spb)*(fb>0?Math.min(40,Math.ceil(Math.log(.001)/Math.log(fb))):1))}
  if(sh.includes('r'))tail=Math.max(tail,clamp(num(project.master.reverbSize,2.2),.2,8))
  if(sh.includes('p'))tail=Math.max(tail,6);/* Psy Lab spiral echo / space cloud */
  if(sh.includes('s')){const fb=spiralOf(project.master.spiral).feedback;tail=Math.max(tail,.31*(fb>0?Math.min(40,Math.ceil(Math.log(.001)/Math.log(fb))):1)+.5)}}
 return Math.min(12,tail)}
function buildTrackFx(/** @type {BaseAudioContext} */ ctx,f,spb,/** @type {AudioNode} */ out,/** @type {GainNode} */ master,getReverb,getSpiral,getPsy){
 const shape=fxShape(f),nodes=[];let tail=out,hp=null,lp=null,ws=null,post=null,dl=null,fb=null,wet=null,send=null,ssend=null,psend=null;const add=n=>{tail.connect(n);nodes.push(n);tail=n;return n};
 if(shape.includes('h')){hp=add(ctx.createBiquadFilter());hp.type='highpass';hp.Q.value=.707;hp.frequency.value=f.lowCut}
 if(shape.includes('l')){lp=add(ctx.createBiquadFilter());lp.type='lowpass';lp.Q.value=.707;lp.frequency.value=f.highCut}
 if(shape.includes('d')){ws=add(ctx.createWaveShaper());ws.curve=driveCurve(f.drive);ws.oversample='2x';post=add(ctx.createGain());post.gain.value=driveMakeup(f.drive)}
 tail.connect(master);
 if(shape.includes('e')){dl=ctx.createDelay(4);dl.delayTime.value=echoTime(f,spb);fb=ctx.createGain();fb.gain.value=clamp(f.echoFb,0,.92);wet=ctx.createGain();wet.gain.value=f.echoMix;
  const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.frequency.value=4800;const body=ctx.createBiquadFilter();body.type='highpass';body.frequency.value=140;
  tail.connect(dl);dl.connect(tone);tone.connect(body);body.connect(fb);fb.connect(dl);body.connect(wet);wet.connect(master);nodes.push(dl,fb,wet,tone,body)}
 if(shape.includes('r')){send=ctx.createGain();send.gain.value=f.reverb;tail.connect(send);send.connect(getReverb());nodes.push(send)}
 if(shape.includes('s')&&getSpiral){ssend=ctx.createGain();ssend.gain.value=f.spiral;tail.connect(ssend);ssend.connect(getSpiral());nodes.push(ssend)}
 if(shape.includes('p')&&getPsy){psend=ctx.createGain();psend.gain.value=f.psy;tail.connect(psend);psend.connect(getPsy());nodes.push(psend)}
 let drive=f.drive;
 return {shape,
  params:{hp:hp?.frequency||null,lp:lp?.frequency||null,send:send?.gain||null,wet:wet?.gain||null},
  set(g,spb2,now,skip){skip=skip||{};// smoothed moves while playing (same shape only; a new shape rebuilds the chain). A parameter with a curve is never touched here.
   if(!skip.lowCut)hp?.frequency.setTargetAtTime(g.lowCut,now,.02);if(!skip.highCut)lp?.frequency.setTargetAtTime(g.highCut,now,.02);
   if(ws&&g.drive!==drive){drive=g.drive;ws.curve=driveCurve(drive);post.gain.setTargetAtTime(driveMakeup(drive),now,.02)}
   if(ssend)ssend.gain.setTargetAtTime(g.spiral,now,.02);if(psend)psend.gain.setTargetAtTime(g.psy,now,.02);
   if(dl){dl.delayTime.setTargetAtTime(echoTime(g,spb2),now,.05);/** @type {GainNode} */ (fb).gain.setTargetAtTime(clamp(g.echoFb,0,.92),now,.02);if(!skip.echoMix)/** @type {GainNode} */ (wet).gain.setTargetAtTime(g.echoMix,now,.02)}
   if(!skip.reverb)send?.gain.setTargetAtTime(g.reverb,now,.02)},
  dispose(){try{tail.disconnect()}catch{}for(const n of nodes){try{n.disconnect()}catch{}}}}}
/* ---------- ROOM4-14 · recording from an audio input (microphone / line in) straight onto a track ----------
   Cold: nothing exists until the user presses Rec. Capture is lossless 32-bit float PCM taken in an AudioWorklet on the SAME AudioContext as the playback,
   so the recording is placed by the shared sample clock (not by wall-clock guessing). Everything already on the tracks plays while recording (overdub);
   the input itself is not monitored (no feedback). Round-trip latency is compensated by the user's value. */
/* AUDIT-1117 (HOT while recording): the block is copied straight into one 4096-frame chunk per channel (no copy per render quantum,
   no allocation per block); a full chunk is transferred and replaced, i.e. one allocation per 4096 frames instead of three per 128. Same chunks, same PCM. */
/* LINE-IN-01: the capture itself (AudioWorklet, 32-bit float, level tap) lives in the shared __XenAudioCapture (033), so the
   Forge Line-In rack records with the same core; this wrapper keeps the Multitrack's own entry (audio bridge, input device). */
const recorder={
 async start(deviceId){const bridge=__xenMultitrackBridge.current;if(!bridge)throw Error('The audio bridge is not ready: open the Live Room once.');
  if(!navigator.mediaDevices?.getUserMedia)throw Error('This page cannot use an audio input (it needs HTTPS or localhost and a browser with microphone access).');
  const ctx=await bridge.ensureAudioReady();
  const stream=await navigator.mediaDevices.getUserMedia(__XenAudioCapture.constraints(deviceId));
  try{return await __XenAudioCapture.attach(ctx,stream)}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}},
 finish:h=>__XenAudioCapture.finish(h)};
/* the part of a capture that belongs to the timeline: it starts at the sample frame where playback started, shifted by the round-trip latency */
function recSlice(cap,t0,latencyMs){const sr=cap.sampleRate,start=Math.round(t0*sr)+Math.round(Math.max(0,latencyMs||0)/1000*sr)-cap.first,n=cap.channels[0].length;
 return cap.channels.map(c=>{if(start>=0)return c.slice(start);const o=new Float32Array(Math.max(0,n-start));o.set(c,-start);return o})}
/* ---------- live engine (hot only while playing) ---------- */
class Engine{
 constructor(){/** Set by start(), like `master`. @type {AudioContext} */ this.ctx=/** @type {any} */ (null);this.playing=false;this.voices=new Set();this.chains=new Map();this.timer=null;this.keys=new Set();this.segs=[];this.segSerial=0;/** Set by start(), before anything reads it. @type {Xen.MultitrackProject} */ this.project=/** @type {any} */ (null);this.lib=new Map();/** @type {GainNode} */ this.master=/** @type {any} */ (null);this.meter=null;this.sigs=new Map();this.metro=false;this.countIn=false;
  /** How far each automation lane is already scheduled, per track and parameter. @type {Map<string, { seg: number; beat: number }>} */
  this.autoPos=new Map()}
 spb(){return 60/this.project.bpm}
 gainFor(/** @type {Xen.MultitrackTrack} */ t){const any=this.project.tracks.some(x=>x.solo);return (t.mute||(any&&!t.solo))?0:t.volume}
 sigOf(/** @type {Xen.MultitrackTrack} */ t,/** @type {Xen.MultitrackClip} */ c){return t.id+'|'+c.materialId+'|'+c.startBeat+'|'+c.inBeat+'|'+clipLen(c,this.lib,this.project.bpm)+'|'+c.gain+'|'+c.fadeIn+(c.fadeInShape||'')+'|'+c.fadeOut+(c.fadeOutShape||'')+'|'+c.muted+'|'+c.fit+'|'+(c.sourceBpm||0)+'|'+(c.stretch||1)+'|'+(c.warp||'')+'|'+pitchCentsOf(c,t)+'|'+this.vkey(t,c)+'|'+fxShape(fxOf(t))+(isFrozen(this.project,t)?'|z':'')}
 vkey(/** @type {Xen.MultitrackTrack} */ t,/** @type {Xen.MultitrackClip} */ c){const e=this.lib.get(c.materialId),au=e?audio.get(e.id):null;return au?.status==='ready'?voiceSource(c,t,e,au.buffer,this.project.bpm).key:''}
 chainFor(/** @type {Xen.MultitrackTrack} */ t){let ch=this.chains.get(t.id);if(ch)return ch;const ctx=this.ctx,input=ctx.createGain(),gain=ctx.createGain();gain.gain.value=this.gainFor(t);
  let src=input,ag=null;if(hasAuto(t,'volume')){ag=ctx.createGain();ag.gain.value=1;input.connect(ag);src=ag}
  let fx=null;const chain=__xenMaterialLaneChain(ctx,{source:src,gain,panValue:t.pan,eqKey:__XenEQ.keyFor('arrangement',t.id),route:out=>{fx=buildTrackFx(ctx,fxEff(t),this.spb(),out,this.master,()=>this.reverbIn(),()=>this.spiralIn(),()=>this.psyIn())}});
  ch={input,ag,gain,pan:chain.pan,eq:chain.eq,output:chain.output,fx,tap:this.tap(chain.output),sig:chainSig(t),asig:JSON.stringify(t.auto||null)};this.chains.set(t.id,ch);return ch}
 /* MTW-02 meters: taps only (a fan-out after fader, pan and EQ; left and right apart, so a panned track reads right). They exist while playing, are not in the signal path and never in the export. */
 tap(/** @type {GainNode} */ node){const ctx=this.ctx;if(typeof ctx.createChannelSplitter!=='function'||typeof ctx.createAnalyser!=='function')return null;const sp=ctx.createChannelSplitter(2),a=ctx.createAnalyser(),b=ctx.createAnalyser();a.fftSize=b.fftSize=1024;node.connect(sp);sp.connect(a,0);sp.connect(b,1);return {sp,a,b,buf:new Float32Array(1024)}}
 untap(m){if(!m)return;for(const n of [m.sp,m.a,m.b]){try{n.disconnect()}catch{}}}
 peakOf(m){if(!m)return 0;let p=0;const d=m.buf;for(const an of [m.a,m.b]){an.getFloatTimeDomainData(d);for(let i=0;i<d.length;i++){const v=d[i]<0?-d[i]:d[i];if(v>p)p=v}}return p}
 trackLevel(id){return this.peakOf(this.chains.get(id)?.tap)}
 autoParam(ch,name){return name==='volume'?ch.ag?.gain:name==='pan'?ch.pan?.pan:name==='reverb'?ch.fx?.params.send:name==='echoMix'?ch.fx?.params.wet:name==='lowCut'?ch.fx?.params.hp:name==='highCut'?ch.fx?.params.lp:null}
 /* automation: exact linear ramps per scheduling window (no setTargetAtTime on automated parameters: they never mix, which Firefox does not like) */
 scheduleAuto(s,now,horizon,spb){const tOf=b=>s.t+(b-s.a)*spb,cur=Math.max(s.a,s.a+(now-s.t)/spb),end=Math.min(s.b,s.a+(horizon-s.t)/spb);
  for(const t of this.project.tracks){const au=t.auto;if(!au||isFrozen(this.project,t))continue;const ch=this.chains.get(t.id);if(!ch)continue;
   for(const name of Object.keys(au)){const pts=au[name],sp=AUTO[name],/** @type {AudioParam} */ prm=sp&&this.autoParam(ch,name);if(!prm||!pts.length)continue;const key='a|'+t.id+'|'+name,rec=this.autoPos.get(key),first=!rec||rec.seg!==s.i,from=first?cur:rec.beat;
    if(!(end>from+1e-6))continue;if(first){prm.cancelScheduledValues(Math.max(now,tOf(from)));prm.setValueAtTime(autoValue(pts,sp,from),Math.max(now,tOf(from)))}
    for(const e of autoEvents(pts,sp,from,end))prm.linearRampToValueAtTime(e.v,tOf(e.b));this.autoPos.set(key,{seg:s.i,beat:end})}}}

 psyIn(){if(this.psyb)return this.psyb.input;this.psyb=buildPsyBus(this.ctx,this.project.master.psy,this.master);return this.psyb.input}
 spiralIn(){if(this.spi)return this.spi.input;this.spi=buildSpiralBus(this.ctx,this.project.master.spiral,this.master);return this.spi.input}
 reverbIn(){if(this.rev)return this.rev.input;const ctx=this.ctx,input=ctx.createGain(),conv=ctx.createConvolver();conv.buffer=reverbIR(ctx,num(this.project.master.reverbSize,2.2));input.connect(conv);conv.connect(this.master);this.rev={input,conv,size:num(this.project.master.reverbSize,2.2)};return input}
 dropChain(id){const ch=this.chains.get(id);if(!ch)return;this.chains.delete(id);const now=this.ctx.currentTime;ch.gain.gain.setTargetAtTime(0,now,.01);
  setTimeout(()=>{try{ch.input.disconnect();ch.output.disconnect()}catch{}this.untap(ch.tap);try{ch.fx?.dispose()}catch{}try{ch.eq?.dispose?.()}catch{}},120)}
 async play(/** @type {Xen.MultitrackProject} */ project,fromBeat,lib){this.stop();this.project=project;this.lib=lib;const bridge=/** @type {any} */ (__xenMultitrackBridge.current);
  if(!bridge)throw Error('Audio bridge is not ready yet; open the Live Room once and come back.');
  const /** @type {AudioContext} */ ctx=await bridge.ensureAudioReady();this.ctx=ctx;
  const used=new Set();for(const t of project.tracks)for(const c of t.clips)used.add(c.materialId);
  await Promise.all([...used].map(id=>requestAudio(lib.get(id))?.promise));await prepareVariants(project,lib,true);
  this.master=ctx.createGain();this.master.gain.value=project.master.volume;
  /* MT-MASTER-01: master strip between the arrangement master and the Live Room master input (only when switched on) */
  this.strip=project.master.strip?.on?buildMasterStrip(ctx,project.master.strip):null;
  if(this.strip){this.master.connect(this.strip.input);this.meter=this.tap(this.strip.output);this.strip.output.connect(bridge.getMasterInput(ctx))}else{this.meter=this.tap(this.master);this.master.connect(bridge.getMasterInput(ctx))}
  /* ROOM4-10: the metronome has its own gain straight into the live master input: it is not on the arrangement master and never in the export */
  this.metroGain=ctx.createGain();this.metroGain.gain.value=.5;this.metroGain.connect(bridge.getMasterInput(ctx));
  for(const t of project.tracks)this.chainFor(t);
  const pre=this.metro&&this.countIn?project.beatsPerBar*60/project.bpm:0,t0=ctx.currentTime+.08+pre,from=Math.max(0,fromBeat),L=project.loop;
  if(pre>0){const spb0=60/project.bpm;for(let k=0;k<Math.round(project.beatsPerBar);k++)this.click(t0-pre+k*spb0,k===0)}
  this.autoPos=new Map();this.segs=[{i:++this.segSerial,a:from,b:L.on&&from<L.end?L.end:Infinity,t:t0}];this.playing=true;this.keys.clear();this.sigs=new Map();
  for(const t of project.tracks)for(const c of t.clips)this.sigs.set(c.id,this.sigOf(t,c));
  const tick=()=>{if(!this.playing)return;this.schedule();this.timer=setTimeout(tick,200)};tick()}
 click(t,accent){const /** @type {AudioContext} */ ctx=this.ctx;if(!ctx||!this.metroGain||t<ctx.currentTime-.02)return;const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=accent?1600:1000;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(accent?.9:.6,t+.002);g.gain.exponentialRampToValueAtTime(.0008,t+.045);o.connect(g);g.connect(this.metroGain);o.start(t);o.stop(t+.06);o.onended=()=>{try{g.disconnect()}catch{}}}
 extendSegments(horizon){const L=this.project.loop,spb=this.spb();let last=this.segs[this.segs.length-1];
  while(L.on&&last&&Number.isFinite(last.b)&&last.t+(last.b-last.a)*spb<horizon){const next={i:++this.segSerial,a:L.start,b:L.end,t:last.t+(last.b-last.a)*spb};this.segs.push(next);last=next}
  const now=this.ctx.currentTime;this.segs=this.segs.filter(s=>!Number.isFinite(s.b)||s.t+(s.b-s.a)*spb>now-.5);
  /* ROOM4-05: the planned-voice keys of loop passes that are gone must not accumulate for hours of looping */
  if(this.keys.size>64){const live=new Set(this.segs.map(s=>String(s.i)));for(const k of this.keys)if(!live.has(k.slice(0,k.indexOf('|'))))this.keys.delete(k)}}
 schedule(){const ctx=this.ctx,now=ctx.currentTime,horizon=now+1.5,spb=this.spb();this.extendSegments(horizon);
  for(const s of this.segs){if(s.t>horizon)continue;
   for(const t of this.project.tracks){if(isFrozen(this.project,t))continue;const ch=this.chainFor(t);
    for(const c of t.clips){const key=s.i+'|'+c.id;if(this.keys.has(key))continue;const entry=this.lib.get(c.materialId),au=entry?audio.get(entry.id):null;
     const cs=c.startBeat,ce=cs+clipLen(c,this.lib,this.project.bpm);let pa=Math.max(cs,s.a);const pb=Math.min(ce,s.b);if(pb<=pa){this.keys.add(key);continue}
     let tA=s.t+(pa-s.a)*spb;const tB=s.t+(pb-s.a)*spb;if(tA>horizon)continue;if(tB<=now+.02){this.keys.add(key);continue}
     if(!au||au.status!=='ready')continue;// picked up on a later tick once decoded
     const start=pa===cs;if(tA<now+.02){pa+=(now+.02-tA)/spb;tA=now+.02}
     this.keys.add(key);const v=planVoice(ctx,ch.input,c,entry,au.buffer,pa,pb,tA,tB,spb,start&&tA===s.t+(cs-s.a)*spb,pb===ce,t);
     const voice={...v,clipId:c.id,sig:this.sigs.get(c.id)};this.voices.add(voice);v.src.onended=()=>{this.voices.delete(voice);try{v.g.disconnect()}catch{}}}}
   this.scheduleAuto(s,now,horizon,spb);
   if(this.metro&&this.metroGain){const bpbN=this.project.beatsPerBar;for(let k=Math.ceil(s.a-1e-9);;k++){const tk=s.t+(k-s.a)*spb;if(k>=s.b-1e-9||tk>horizon)break;const key=s.i+'|m'+k;if(this.keys.has(key))continue;this.keys.add(key);if(tk>=now-.01)this.click(tk,Math.abs(k/bpbN-Math.round(k/bpbN))<1e-9)}}}}
 /* Edits while playing: mixer as AudioParam moves; changed/removed clips fade out and are re-planned from now. */
 update(/** @type {Xen.MultitrackProject} */ project,lib){if(!this.playing){this.project=project;this.lib=lib;return false}const old=/** @type {Xen.MultitrackProject} */ (this.project),posBefore=this.position();/* ROOM4-04: read the beat position with the OLD tempo before swapping the project */this.project=project;this.lib=lib;const ctx=this.ctx,now=ctx.currentTime;
  if(old.bpm!==project.bpm||old.loop.on!==project.loop.on||old.loop.start!==project.loop.start||old.loop.end!==project.loop.end||!!old.master.strip?.on!==!!project.master.strip?.on){this.restartBeat=posBefore;return true}
  if(this.strip&&JSON.stringify(old.master.strip)!==JSON.stringify(project.master.strip))this.strip.set(project.master.strip,ctx.currentTime);// caller restarts at the current beat
  this.master.gain.setTargetAtTime(project.master.volume,now,.02);
  if(this.psyb&&this.psyb.setPatch&&this.psyb.sig!==psyOf(project.master.psy).patch)this.psyb.setPatch(psyOf(project.master.psy).patch);
  if(this.psyb&&this.psyb.setRes&&this.psyb.resSig!==psyOf(project.master.psy).res)this.psyb.setRes(project.master.psy);
  if(this.spi&&this.spi.sig!==JSON.stringify(spiralOf(project.master.spiral))){this.spi.sig=JSON.stringify(spiralOf(project.master.spiral));this.spi.set(project.master.spiral,now)}
  if(this.rev&&this.rev.size!==num(project.master.reverbSize,2.2)){this.rev.size=num(project.master.reverbSize,2.2);this.rev.conv.buffer=reverbIR(ctx,this.rev.size)}
  for(const t of project.tracks){const f=fxEff(t);let ch=this.chains.get(t.id);if(ch&&ch.sig!==chainSig(t)){this.dropChain(t.id);ch=null}// another set of effects or a new volume curve: rebuild this track (its clips re-plan through their signature)
   ch=ch||this.chainFor(t);const skip={};for(const k of Object.keys(t.auto||{}))skip[k]=true;
   const asig=JSON.stringify(t.auto||null);if(ch.asig!==asig){const old=ch.asig&&ch.asig!=='null'?Object.keys(JSON.parse(ch.asig)):[];ch.asig=asig;
    for(const name of new Set([...old,...Object.keys(t.auto||{})])){const /** @type {AudioParam} */ prm=this.autoParam(ch,name);if(prm){prm.cancelScheduledValues(now);if(!skip[name])prm.setValueAtTime(name==='volume'?1:name==='pan'?t.pan:name==='reverb'?f.reverb:name==='echoMix'?f.echoMix:name==='lowCut'?f.lowCut:f.highCut,now)}}
    for(const k of [...this.autoPos.keys()])if(k.startsWith('a|'+t.id+'|'))this.autoPos.delete(k)}
   ch.gain.gain.setTargetAtTime(this.gainFor(t),now,.02);if(!skip.pan)ch.pan?.pan.setTargetAtTime(t.pan,now,.02);ch.fx?.set(f,this.spb(),now,skip)}
  for(const id of [...this.chains.keys()])if(!project.tracks.some(t=>t.id===id))this.dropChain(id);
  const sigs=new Map();for(const t of project.tracks)for(const c of t.clips){sigs.set(c.id,this.sigOf(t,c));const e=lib.get(c.materialId);if(e)requestAudio(e)}
  const changed=new Set();for(const [id,s] of this.sigs)if(sigs.get(id)!==s)changed.add(id);for(const id of sigs.keys())if(!this.sigs.has(id))changed.add(id);
  this.sigs=sigs;if(!changed.size)return false;
  for(const v of [...this.voices])if(changed.has(v.clipId)){try{v.g.gain.cancelScheduledValues(now);v.g.gain.setTargetAtTime(0,now,.006);v.src.stop(now+.05)}catch{}this.voices.delete(v)}
  for(const k of [...this.keys])if(changed.has(k.slice(k.indexOf('|')+1)))this.keys.delete(k);
  this.schedule();return false}
 position(rafMs){
  if(!this.playing||!this.ctx)return null;
  const vc=globalThis.__XenVisualClock;
  let now;
  if(Number.isFinite(rafMs)&&vc){
   // Anchor _vclk ONCE per playback session (t0 of the initial segment) instead of resetting whenever
   // extendSegments() prunes an expired loop pass — prevents mid-loop 1-frame snaps and velocity hiccups.
   if(!this._vclk){
    const s0=this.segs[0];
    this._vclkAnchor=s0?s0.t:(vc.audioNow(this.ctx));
    this._vclk=vc.create(this.ctx,this._vclkAnchor);
   }
   const elapsed=typeof vc.stepAudible==='function'
    ?vc.stepAudible(this._vclk,this.ctx,this._vclkAnchor,rafMs)
    :vc.step(this._vclk,this.ctx,this._vclkAnchor,rafMs);
   now=this._vclkAnchor+elapsed;
  }else{
   now=vc?(typeof vc.audibleNow==='function'?vc.audibleNow(this.ctx):vc.audioNow(this.ctx)):this.ctx.currentTime;
  }
  const spb=this.spb();
  for(const s of this.segs){
   const end=Number.isFinite(s.b)?s.t+(s.b-s.a)*spb:Infinity;
   if(now>=s.t&&now<end)return s.a+(now-s.t)/spb;
  }
  const s=this.segs[0];
  return s?Math.max(s.a,s.a+(now-s.t)/spb):null;
 }
 level(){return this.peakOf(this.meter)}
 stop(){this.playing=false;this._vclk=null;this._vclkAnchor=0;this._vclkSeg=null;clearTimeout(this.timer??undefined);this.timer=null;const ctx=this.ctx;
  if(ctx){const now=ctx.currentTime;for(const v of this.voices){try{v.g.gain.cancelScheduledValues(now);v.g.gain.setTargetAtTime(0,now,.008);v.src.stop(now+.06)}catch{}}}this.voices.clear();
  const chains=[...this.chains.values()],master=this.master,meter=this.meter,rev=this.rev,mg=this.metroGain,strip=this.strip,spi=this.spi,psyb=this.psyb;this.metroGain=null;this.strip=null;this.spi=null;this.psyb=null;this.chains.clear();this.master=null;this.meter=null;this.rev=null;
  setTimeout(()=>{for(const c of chains){try{c.input.disconnect();c.output.disconnect()}catch{}this.untap(c.tap);try{c.fx?.dispose()}catch{}try{c.eq?.dispose?.()}catch{}}try{mg?.disconnect()}catch{}try{rev?.input.disconnect();rev?.conv.disconnect()}catch{}try{master?.disconnect()}catch{}try{strip?.dispose()}catch{}try{spi?.dispose()}catch{}try{psyb?.dispose()}catch{}this.untap(meter)},120);this.keys.clear();this.segs=[]}
}
const engine=new Engine();
/* ---------- mixdown (cold, offline) ---------- */
/* ROOM4-05: every audible clip inside the range must have decoded audio; otherwise the export would silently omit it. */
function mixdownMissing(/** @type {Xen.MultitrackProject} */ project,lib,fromBeat,toBeat){
 const out=[],any=project.tracks.some(t=>t.solo);
 for(const t of project.tracks){if(t.mute||(any&&!t.solo)||!(t.volume>0)||isFrozen(project,t))continue;
  for(const c of t.clips){if(c.muted||!(c.gain>0))continue;const e=lib.get(c.materialId),cs=c.startBeat,ce=cs+clipLen(c,lib,project.bpm);if(Math.min(ce,toBeat)<=Math.max(cs,fromBeat))continue;
   const au=e?audio.get(e.id):null;if(!e||!au||au.status!=='ready')out.push({name:String(e?.name||c.materialId).slice(0,40),track:t.name,reason:e?(au?.error||au?.status||''):'material not found in the library'})}}
 return out}
/** @returns {Promise<any>} a WAV file (`blob`), or `channels` + `sampleRate` with opts.raw */
async function mixdown(project0,lib,fromBeat,toBeat,format,opts={}){
 /* ROOM4-12: opts.only = render just that track, unity = at neutral volume/pan/master (what a bounce stores: the new track brings its own volume and pan), raw = PCM instead of a WAV file */
 const project=opts.only?{...project0,tracks:project0.tracks.filter(t=>t.id===opts.only)}:project0;
 const used=new Set();for(const t of project.tracks)for(const c of t.clips)used.add(c.materialId);
 await Promise.all([...used].map(id=>requestAudio(lib.get(id))?.promise));
 await prepareVariants(project,lib,true);// ROOM4-07: export the same granular variants the arrangement plays
 const missing=opts.unity?mixdownMissing({...project,tracks:project.tracks.map(t=>({...t,mute:false,solo:false,volume:1}))},lib,fromBeat,toBeat):mixdownMissing(project,lib,fromBeat,toBeat);
 if(missing.length)throw Error('Export stopped, nothing was written: '+missing.length+' clip'+(missing.length>1?'s have':' has')+' no usable audio ('+missing.slice(0,3).map(m=>m.name+' on '+m.track+(m.reason?': '+m.reason:'')).join('; ')+(missing.length>3?'; …':'')+'). Re-import the material or delete those clips.');
 const sr=48000,spb=60/project.bpm,dur=(toBeat-fromBeat)*spb,tail=.05+(opts.tailSec!=null?opts.tailSec:fxTailSec(opts.unity?{...project,tracks:project.tracks.map(t=>({...t,mute:false,solo:false,volume:1}))}:project)),frames=Math.ceil((dur+tail)*sr);
 if(!(frames>0)||frames>sr*60*30)throw Error('Mixdown range must be between 0 and 30 minutes.');
 const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;const ctx=new Offline(2,frames,sr);
 const master=ctx.createGain();master.gain.value=opts.unity?1:project.master.volume;
 /* MT-MASTER-01: the mixdown runs through the same master strip as listening; stems / unity renders stay raw */
 const mstrip=!opts.unity&&project.master.strip?.on?buildMasterStrip(ctx,project.master.strip):null;if(mstrip){master.connect(mstrip.input);mstrip.output.connect(ctx.destination)}else master.connect(ctx.destination);const any=!opts.unity&&project.tracks.some(t=>t.solo);
 /* ROOM4-05: same lane chain as live play (gain -> pan -> track EQ), so the export matches what is heard. */
 const lanes=[];let revIn=null,spiBus=null,/** @type {any} */ psyBus=null;const getSpiral=()=>{if(!spiBus)spiBus=buildSpiralBus(ctx,project.master.spiral,master);return spiBus.input};const getPsy=()=>{if(!psyBus)psyBus=buildPsyBus(ctx,project.master.psy,master);return psyBus.input};const getReverb=()=>{if(revIn)return revIn;revIn=ctx.createGain();const conv=ctx.createConvolver();conv.buffer=reverbIR(ctx,num(project.master.reverbSize,2.2));revIn.connect(conv);conv.connect(master);return revIn};
 for(const t of project.tracks){if(isFrozen(project,t))continue;const g=ctx.createGain(),input=ctx.createGain();g.gain.value=opts.unity?1:(t.mute||(any&&!t.solo))?0:t.volume;
  let src=input,ag=null;if(hasAuto(t,'volume')){ag=ctx.createGain();ag.gain.value=1;input.connect(ag);src=ag}
  /** @type {{ shape: string; params: { hp: any; lp: any; send: any; wet: any; }; set(g: any, spb2: any, now: any, skip: any): void; dispose(): void; } | null} */
  let fxo=null;const lane=__xenMaterialLaneChain(ctx,{source:src,gain:g,panValue:opts.unity?0:t.pan,eqKey:__XenEQ.keyFor('arrangement',t.id),route:out=>{fxo=buildTrackFx(ctx,fxEff(t),spb,out,master,getReverb,getSpiral,getPsy)}});lanes.push(lane);
  const fx=/** @type {ReturnType<typeof buildTrackFx> | null} */ (fxo);
  for(const name of Object.keys(t.auto||{})){const pts=t.auto[name],sp=AUTO[name],/** @type {AudioParam} */ prm=name==='volume'?ag?.gain:name==='pan'?lane.pan?.pan:name==='reverb'?fx?.params.send:name==='echoMix'?fx?.params.wet:name==='lowCut'?fx?.params.hp:fx?.params.lp;if(!prm||!pts.length||!sp)continue;
   prm.setValueAtTime(autoValue(pts,sp,fromBeat),0);for(const e of autoEvents(pts,sp,fromBeat,toBeat))prm.linearRampToValueAtTime(e.v,(e.b-fromBeat)*spb)}
  for(const c of t.clips){const e=lib.get(c.materialId),au=e?audio.get(e.id):null;if(!au||au.status!=='ready')continue;const cs=c.startBeat,ce=cs+clipLen(c,lib,project.bpm);
   const pa=Math.max(cs,fromBeat),pb=Math.min(ce,toBeat);if(pb<=pa)continue;planVoice(ctx,input,c,e,au.buffer,pa,pb,(pa-fromBeat)*spb,(pb-fromBeat)*spb,spb,pa===cs,pb===ce,t)}}
 if(psyBus)await psyBus.ready;/* FX-NET-02: the Psy Lab worklet module must be loaded before rendering */
 let out;try{out=await ctx.startRendering()}finally{for(const l of lanes){try{l.eq?.dispose?.()}catch{}}}
 let channels=[out.getChannelData(0),out.getChannelData(1)],peak=0;for(const ch of channels)for(const v of ch){const a=v<0?-v:v;if(a>peak)peak=a}
 if(opts.raw)return {channels:channels.map(c=>c.slice()),sampleRate:sr,peak,seconds:dur+tail};
 const core=globalThis.__XenWaveCoreW01;if(!core?.encodeWav)throw Error('WAV encoder unavailable.');
 /* MTW-01: without a delivery step the rendered PCM goes to the encoder untouched (the export is byte-identical to before); measuring is read-only */
 let report=null;if(opts.finish||opts.measure){const fin=await finishMix(channels,sr,opts.finish||null);channels=fin.channels;report=fin;peak=fin.after.samplePeak}
 const bytes=core.encodeWav({channels,sampleRate:sr,frames:channels[0].length},{format,dither:format==='pcm16'});
 return {blob:new Blob([bytes],{type:'audio/wav'}),bytes,peak,seconds:dur,report}}
/* MTW-01 delivery step, one measuring owner (the Wave Editor core: BS.1770 loudness, true peak) and one limiter (the Wave Editor's look-ahead limiter in its worker).
   finish = {lufs:target} brings the mix to the loudness target with one gain; only when the true peak would pass the ceiling (-1 dBTP) the limiter takes the peaks,
   and a last trim keeps the true peak at the ceiling. The report says what was measured before and what was reached. finish = null only measures. */
const FINISH=Object.freeze({'':null,'lufs-14':{lufs:-14,label:'-14 LUFS'},'lufs-16':{lufs:-16,label:'-16 LUFS'},'lufs-23':{lufs:-23,label:'-23 LUFS'}});
async function finishMix(/** @type {Float32Array[]} */ channels,sr,finish){const core=/** @type {import('../ts/wave/wave').WaveCoreApi} */ (globalThis.__XenWaveCoreW01),before=core.loudness(channels,sr);
 if(!finish||!Number.isFinite(before.integrated))return {channels,before,after:before,gainDb:0,limited:false};
 const ceiling=-1,scale=(/** @type {Float32Array[]} */ list,db)=>{const k=Math.pow(10,db/20);return list.map(c=>{const o=new Float32Array(c.length);for(let i=0;i<c.length;i++)o[i]=c[i]*k;return o})};
 const gainDb=finish.lufs-before.integrated;let work=scale(channels,gainDb),limited=false,after=null;
 if(before.truePeakDb+gainDb>ceiling){const dsp=globalThis.__XenWaveDSPW01,n=work[0].length;if(!dsp?.render)throw Error('The limiter of the Wave Editor is not available.');
  const r=await dsp.render({sampleRate:sr,channels:work,range:{start:0,end:n},tailMode:'truncate',nodes:[{id:'mt-limit',type:'limiter',enabled:true,version:1,channels:'all',targetRange:{start:0,end:n},automation:{},params:{ceilingDb:ceiling-.3,releaseMs:120,lookaheadMs:5}}]});
  work=/** @type {Float32Array[]} */ (r.channels);limited=true;after=core.loudness(work,sr);if(after.truePeakDb>ceiling){work=scale(work,ceiling-after.truePeakDb);after=null}}
 after=after||core.loudness(work,sr);return {channels:work,before,after,gainDb,limited,target:finish.lufs}}
const fmtDb=(v,unit)=>Number.isFinite(v)?v.toFixed(1)+' '+unit:'silent';
/* MTW-01: all stems in ONE file: a store-only ZIP (WAV does not shrink, so no compression code is needed) */
/** CRC table, built once. @type {Uint32Array | null} */
zipStore.t=null;
function zipStore(files){let crcT=zipStore.t;if(!crcT){crcT=zipStore.t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;crcT[i]=c>>>0}}
 const enc=new TextEncoder(),now=new Date(),dt=((now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate()),tm=(now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1),parts=[],central=[];let at=0;
 for(const f of files){const name=enc.encode(f.name),data=f.bytes instanceof Uint8Array?f.bytes:new Uint8Array(f.bytes);let c=0xffffffff;for(let i=0;i<data.length;i++)c=crcT[(c^data[i])&255]^(c>>>8);c=(c^0xffffffff)>>>0;
  if(at+data.length+name.length+30>0xfff00000)throw Error('The stems are larger than 4 GB together: export fewer tracks or a shorter range.');
  const head=new DataView(new ArrayBuffer(30));head.setUint32(0,0x04034b50,true);head.setUint16(4,20,true);head.setUint16(6,0x800,true);head.setUint16(8,0,true);head.setUint16(10,tm,true);head.setUint16(12,dt,true);head.setUint32(14,c,true);head.setUint32(18,data.length,true);head.setUint32(22,data.length,true);head.setUint16(26,name.length,true);
  const cen=new DataView(new ArrayBuffer(46));cen.setUint32(0,0x02014b50,true);cen.setUint16(4,20,true);cen.setUint16(6,20,true);cen.setUint16(8,0x800,true);cen.setUint16(12,tm,true);cen.setUint16(14,dt,true);cen.setUint32(16,c,true);cen.setUint32(20,data.length,true);cen.setUint32(24,data.length,true);cen.setUint16(28,name.length,true);cen.setUint32(42,at,true);
  parts.push(head.buffer,name,data);central.push(cen.buffer,name);at+=30+name.length+data.length}
 let size=0;for(const c of central)size+=c.byteLength;const end=new DataView(new ArrayBuffer(22));end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,size,true);end.setUint32(16,at,true);
 return new Blob([...parts,...central,end.buffer],{type:'application/zip'})}
/* ---------- view ---------- */
const CSS=`.xmt{color:#e7e5e4;font:13px/1.35 system-ui,sans-serif;max-width:1500px;margin:0 auto;outline:none}
.xmt-head{position:relative;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px 24px;padding:4px 0 13px;margin:0 0 10px;border-bottom:1px solid #26252b}
.xmt-head::after{content:'';position:absolute;left:0;bottom:-1px;width:min(360px,55%);height:1px;background:linear-gradient(90deg,rgba(253,230,138,.65),rgba(253,230,138,.12) 68%,transparent);pointer-events:none}
.xmt-brand{display:block;min-width:0;flex:1 1 360px}
.xmt-title-row{display:flex;align-items:center;gap:11px;margin-top:4px;min-width:0}
.xmt-emblem{width:38px;height:38px;flex:0 0 38px;display:block;transform:translateY(-2px);filter:drop-shadow(0 0 12px rgba(253,230,138,.22))}
.xmt-head-copy{min-width:0}
.xmt-eyebrow{font-family:ui-sans-serif,system-ui,sans-serif;font-size:10px;font-weight:500;letter-spacing:.24em;text-transform:uppercase;color:#d9bc6e;line-height:1.2}
.xmt h2{font-family:Georgia,"Iowan Old Style","Palatino Linotype","Times New Roman",serif;font-size:clamp(24px,2.1vw,29px);font-weight:400;letter-spacing:-.025em;line-height:1.08;margin:0;color:#f7f1e1;text-wrap:balance;text-shadow:0 1px 18px rgba(253,230,138,.12)}
.xmt-sub{font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px;line-height:1.45;color:#a8a29e;margin:4px 0 0;max-width:68ch}
.xmt-head-side{display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex:0 1 auto}
.xmt-head-meta{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-variant-numeric:tabular-nums;color:#a8a29e;letter-spacing:.02em;white-space:nowrap}
.xmt-head-meta b{font-weight:500;color:#e7e0cf}
.xmt-head-controls{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.xmt-title-input{min-width:210px;background:#101013!important;border-color:#3a3840!important;padding:5px 10px!important;color:#f5f0e5!important;transition:border-color .16s ease,background-color .16s ease}
.xmt-title-input:hover{border-color:#57534e!important}
.xmt-title-input:focus{border-color:#e2c478!important;background:#141318!important}
@media(max-width:820px){.xmt-head{align-items:flex-start}.xmt-head-side{align-items:flex-start}.xmt-emblem{width:32px;height:32px;flex-basis:32px}}
@media(prefers-reduced-motion:reduce){.xmt-title-input{transition:none}}
.xmt .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.xmt .bar{background:#0b0b0d;border:1px solid #2b2b31;border-radius:10px;padding:8px 12px;margin:8px 0}
.xmt button{background:#18181b;color:#e7e5e4;border:1px solid #3f3f46;border-radius:6px;padding:4px 10px;cursor:pointer;font:inherit}
.xmt button:hover{background:#27272a}.xmt button[aria-pressed=true]{background:#fde68a;color:#111;border-color:#fde68a}.xmt button:disabled{opacity:.45;cursor:default}
.xmt button:focus-visible,.xmt input:focus-visible,.xmt select:focus-visible,.xmt-menu button:focus-visible{outline:2px solid #fbbf24;outline-offset:1px}
.xmt input,.xmt select{background:#111113;color:#e7e5e4;border:1px solid #3f3f46;border-radius:6px;padding:3px 6px;font:inherit}
.xmt input[type=number]{width:66px}.xmt label{display:inline-flex;gap:6px;align-items:center;color:#a8a29e}
.xmt .twrap{display:grid;grid-template-columns:minmax(0,1fr) 20px;grid-template-rows:auto 24px;gap:6px}
.xmt .xmt-ms{display:inline-flex;align-items:center;gap:4px;font-size:11px}.xmt .xmt-ms input{width:70px}.xmt .xmt-ms small{min-width:42px;opacity:.75}
.xmt .tracks{position:relative;grid-column:1;grid-row:1;min-width:0;overflow:auto;height:max(240px,calc(100vh - 360px));border:1px solid #2b2b31;border-radius:10px;background:#09090b;scrollbar-width:none}
.xmt .tracks::-webkit-scrollbar{display:none}
.xmt .trk.rr{position:sticky;top:0;z-index:6;background:#09090b;height:29px}
.xmt .rail{position:relative;border:1px solid #2b2b31;border-radius:8px;background:#0b0b0d;cursor:pointer;touch-action:none;overflow:hidden;box-sizing:border-box}
.xmt .rail.v{grid-column:2;grid-row:1;margin:30px 0 1px}.xmt .rail.h{grid-column:1;grid-row:2;margin-left:241px}
.xmt .rail i{position:absolute;border-radius:2px;opacity:.28;pointer-events:none}.xmt .rail.v i{left:4px;right:4px}.xmt .rail.v i.full{opacity:.85}.xmt .rail.h i{opacity:.8}
.xmt .rail.h s{position:absolute;top:0;bottom:0;width:1px;background:#3f3f46;pointer-events:none}.xmt .rail.h em{position:absolute;top:0;bottom:0;background:rgba(56,189,248,.14);pointer-events:none}
.xmt .thumb{position:absolute;border:1px solid #fde68a;background:rgba(253,230,138,.14);border-radius:6px;cursor:grab;box-sizing:border-box}
.xmt .rail.v .thumb{left:0;right:0;min-height:14px}.xmt .rail.h .thumb{top:0;bottom:0;min-width:14px}
.xmt .thumb b{position:absolute;background:rgba(253,230,138,.35)}.xmt .thumb b.t,.xmt .thumb b.e{left:0;right:0;height:6px;cursor:ns-resize}.xmt .thumb b.t{top:0}.xmt .thumb b.e{bottom:0}
.xmt .thumb b.l,.xmt .thumb b.r{top:0;bottom:0;width:6px;cursor:ew-resize}.xmt .thumb b.l{left:0}.xmt .thumb b.r{right:0}
.xmt .trk{display:grid;grid-template-columns:240px max-content;width:max-content;min-width:100%;border-bottom:1px solid #1f1f23;box-sizing:border-box;overflow:clip}
.xmt .hdr .tn{display:none}.xmt .trk.mini .hdr{padding:0 8px;justify-content:center;gap:0}.xmt .trk.mini .hdr .row{display:none}
.xmt .trk.mini .hdr .tn{display:block;font-size:10px;line-height:1.1;color:#d6d3d1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xmt .trk.mini .clip{top:1px;bottom:1px;border-radius:3px}.xmt .trk.mini .clip .nm{display:none}.xmt .trk.mini .clip canvas{top:0;height:100%}
.xmt .hdr{padding:6px 8px;background:#0f0f12;border-right:1px solid #26262b;display:flex;flex-direction:column;gap:4px;position:sticky;left:0;z-index:4}
.xmt .hdr .row{flex-wrap:nowrap;gap:4px}.xmt .hdr input[type=text]{width:104px}.xmt .hdr input[type=range]{width:44px;flex:1 1 44px;min-width:0}.xmt .hdr button{padding:2px 7px}.xmt .trk.compact .hdr{padding:3px 8px;justify-content:center}.xmt .trk.compact .hdr .row+.row{display:none}
.xmt .lane{position:relative}.xmt .part{position:absolute;top:0;bottom:0;pointer-events:none}.xmt .lane.drop{background:#1c1917}.xmt .ruler{position:relative;height:28px;cursor:pointer;border-bottom:1px solid #2b2b31}
.xmt .tick{position:absolute;top:0;bottom:0;border-left:1px solid #2a2a30}.xmt .tick.barl{border-left:1px solid #57534e}.xmt .tick span{position:absolute;top:4px;left:3px;font-size:10px;color:#a8a29e}
.xmt .loopr{position:absolute;top:0;height:6px;background:rgba(56,189,248,.25);border:1px solid #38bdf8;border-top:0}.xmt .loopr.off{background:rgba(120,113,108,.15);border-color:#57534e}
.xmt .clip{position:absolute;top:5px;bottom:5px;border-radius:6px;border:1px solid var(--c);background:color-mix(in srgb,var(--c) 28%,rgba(12,10,9,.8));
 color:#fafaf9;padding:0;overflow:hidden;text-align:left;font-size:12px;cursor:grab;touch-action:none}
.xmt .clip canvas{position:absolute;left:0;top:14px;width:100%;height:calc(100% - 14px);pointer-events:none;opacity:.85}
.xmt .clip .nm{position:absolute;left:5px;top:1px;right:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;text-shadow:0 1px 2px #000}
.xmt .clip .eg{position:absolute;top:0;bottom:50%;width:7px;cursor:ew-resize}.xmt .clip .eg.l{left:0}.xmt .clip .eg.r{right:0}
.xmt .clip .eg.s{top:50%;bottom:0;width:9px;cursor:col-resize}.xmt .clip .eg.s::after{content:'';position:absolute;bottom:1px;width:0;height:0;border:4px solid transparent;border-bottom-color:#fde68a;opacity:.55}
.xmt .clip .eg.s.l::after{left:0;border-left-color:#fde68a}.xmt .clip .eg.s.r::after{right:0;border-right-color:#fde68a}.xmt .clip:hover .eg.s::after,.xmt .clip[aria-selected=true] .eg.s::after{opacity:1}
.xmt .clip .fh{position:absolute;top:15px;width:10px;height:10px;border-radius:50%;background:#fafaf9;border:1px solid #0c0a09;box-shadow:0 0 0 1px rgba(250,250,249,.35);cursor:ew-resize;opacity:0;z-index:3}
.xmt .clip:hover .fh,.xmt .clip[aria-selected=true] .fh{opacity:.9}.xmt .trk.mini .clip .fh{display:none}
.xmt .clip:hover{background:color-mix(in srgb,var(--c) 38%,rgba(12,10,9,.8))}
.xmt .clip .sp{position:absolute;left:0;right:0;top:14px;bottom:0;pointer-events:none;overflow:hidden}
.xmt .clip .sp .spp{position:absolute;top:0;bottom:0;box-sizing:border-box;border-left:1px solid color-mix(in srgb,var(--pc) 85%,#000);background:linear-gradient(180deg,color-mix(in srgb,var(--pc) 42%,transparent),color-mix(in srgb,var(--pc) 22%,transparent));color:#fff;font:700 10px/12px system-ui,sans-serif;padding-left:3px;text-shadow:0 1px 2px #000;white-space:nowrap;overflow:hidden}
.xmt .clip .sp .sps{position:absolute;bottom:0;height:max(5px,min(14px,30%));box-sizing:border-box;border-left:1px solid rgba(0,0,0,.55);background:color-mix(in srgb,var(--pc) 80%,#0c0a09);color:#fff;font:600 9px/1 system-ui,sans-serif;padding:1px 0 0 3px;text-shadow:0 1px 1px #000;white-space:nowrap;overflow:hidden}
.xmt .trk.mini .clip .sp{top:0}.xmt .trk.mini .clip .sp .spp,.xmt .trk.mini .clip .sp .sps{font-size:0}
.xmt .clip[aria-selected=true]{outline:2px solid #fde68a;z-index:2}.xmt .clip.muted{opacity:.45}.xmt .clip.bad{--c:#ef4444!important}
.xmt .clip .rep{position:absolute;top:0;bottom:0;border-left:1px dashed rgba(253,230,138,.5);pointer-events:none}
.xmt .ph{position:absolute;top:0;bottom:0;left:0;width:2px;background:#fbbf24;pointer-events:none;z-index:5;display:none;will-change:transform;backface-visibility:hidden}
.xmt .mk{position:absolute;top:0;height:28px;width:0;padding:0;border:0;border-left:2px solid #f472b6;background:transparent;cursor:pointer;z-index:2;color:#f9a8d4;font-size:10px;text-align:left}.xmt .mk span{position:absolute;bottom:0;left:2px;white-space:nowrap;background:rgba(17,17,19,.8);padding:0 3px;border-radius:0 3px 3px 0;max-width:110px;overflow:hidden;text-overflow:ellipsis}.xmt .mk::before{content:'';position:absolute;top:0;left:0;border:5px solid transparent;border-top-color:#f472b6;border-left-color:#f472b6}
.xmt .trk.frozen .lane{opacity:.42;filter:saturate(.3)}.xmt .trk.frozen .clip{pointer-events:none}
.xmt .band{position:fixed;border:1px solid #fde68a;background:rgba(253,230,138,.12);pointer-events:none;z-index:50}
.xmt .cur{position:absolute;top:0;bottom:0;width:1px;background:#38bdf8;pointer-events:none;z-index:1}
.xmt .meter{position:relative;width:132px;height:8px;background:#1c1917;border-radius:4px;overflow:hidden;contain:strict}.xmt .meter i,.xmt .tm i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22c55e,#facc15 70%,#ef4444);background-size:132px 100%}
.xmt .meter::after{content:'';position:absolute;top:0;bottom:0;left:90.9%;width:1px;background:#a8a29e}
.xmt .meter.in{width:90px;outline:1px solid #3f3f46}.xmt .meter.in.over{outline:2px solid #ef4444}
.xmt .pk{min-width:92px;padding:2px 6px;font-variant-numeric:tabular-nums;color:#a8a29e;text-align:left}/* MT-PEAK-01: the over-level state is also called .clip, like the audio clips (.xmt .clip is absolutely positioned): reset it, else the chip becomes a red block over the transport */.xmt .pk.clip{position:static;inset:auto;display:inline-block;color:#fff;background:#b91c1c;border-color:#b91c1c}
.xmt .hdr .tm{position:absolute;left:3px;right:0;top:0;height:3px;background:#17171a;overflow:hidden;pointer-events:none;contain:strict}.xmt .hdr .tm i{background-size:240px 100%}
.xmt .hdr label{gap:3px}.xmt .hdr .row+.row label{flex:1 1 0;min-width:0}.xmt .hdr .row+.row label:last-child{flex:0 0 auto}.xmt .hdr .row input[type=number]{width:46px!important;padding:3px 4px}
.xmt table{border-collapse:collapse;width:100%}.xmt td,.xmt th{border-bottom:1px solid #26262b;padding:3px 6px;text-align:left}
.xmt .muted{color:#78716c}.xmt .warn{color:#fbbf24}.xmt .err{color:#f87171}.xmt .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.xmt-menu{position:fixed;z-index:1000;min-width:210px;background:#111113;border:1px solid #3f3f46;border-radius:8px;padding:4px;box-shadow:0 10px 30px #000a;font:13px system-ui,sans-serif}
.xmt-menu button{display:flex;justify-content:space-between;gap:16px;width:100%;background:none;border:0;color:#e7e5e4;padding:5px 10px;border-radius:5px;text-align:left;cursor:pointer;font:inherit}
.xmt-menu button:hover,.xmt-menu button:focus{background:#27272a}.xmt-menu button:disabled{opacity:.4}.xmt-menu small{color:#78716c}.xmt-menu hr{border:0;border-top:1px solid #2b2b31;margin:4px 2px}`;
function useStyle(){P.useEffect(()=>{if(document.getElementById('xen-multitrack-style'))return;const s=document.createElement('style');s.id='xen-multitrack-style';s.textContent=CSS;document.head.appendChild(s)},[])}
const gainDb=v=>v>0?(v>=1?'+':'')+(20*Math.log10(v)).toFixed(1)+' dB':'−∞ dB';
const fmtPos=(beat,bpb)=>{const bar=Math.floor(beat/bpb+1e-9)+1,b=beat-(bar-1)*bpb;return bar+'.'+(Math.round(b*100)/100+1)};
let clipboard=null;
function ClipWave({peaks,inBeat,len,mb,ppb,color,rev,fi,fo,fis,fos}){const ref=P.useRef(null);
 P.useEffect(()=>{const cv=ref.current;if(!cv||!peaks)return;const w=Math.max(1,Math.min(4096,Math.round(len*ppb))),h=48;cv.width=w;cv.height=h;const /** @type {CanvasRenderingContext2D} */ g=cv.getContext('2d');g.clearRect(0,0,w,h);g.fillStyle=color;
  const fg=fi>0||fo>0?fadeGeo({fadeIn:fi,fadeOut:fo,fadeInShape:fis,fadeOutShape:fos},len):null;/* MTW-02: the picture follows the fades */
  const n=peaks.length;for(let x=0;x<w;x++){const beat=inBeat+(x/w)*len,f0=((beat/mb)%1+1)%1,f=rev?1-f0:f0,v=(peaks[Math.max(0,Math.min(n-1,Math.floor(f*n)))]||0)*(fg?fadeLevel(fg,len,(x+.5)/w*len):1),y=Math.max(1,v*h*.95);g.fillRect(x,(h-y)/2,1,y)}
  if(fg){g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=1.25;const line=(a,b)=>{g.beginPath();const x0=a/len*w,x1=b/len*w,steps=Math.max(2,Math.min(64,Math.round(x1-x0)));for(let k=0;k<=steps;k++){const xb=a+(b-a)*k/steps,X=xb/len*w,Y=h-1-fadeLevel(fg,len,xb)*(h-2);k?g.lineTo(X,Y):g.moveTo(X,Y)}g.stroke()};if(fg.FI>0)line(0,fg.FI);if(fg.FO>0)line(len-fg.FO,len)}},[peaks,inBeat,len,mb,ppb,color,rev,fi,fo,fis,fos]);
 return peaks?u.jsx('canvas',{ref,'aria-hidden':'true'}):null}
/* MT-SONGPARTS-01: three levels in one clip – the clip colour on top (name band), the song parts in the middle (letters), their sections
   at the bottom (C1, C2 … in their own shades). Clip beats -> seconds of the audio exactly as the waveform maps them (cycle, in-point, reverse). */
/* clip beats of every part / section: [x0, x1) from the clip start, one entry per loop pass of the material */
function songPartsInClip(sp,inBeat,len,mb,a,nat,rev){const out={parts:/** @type {{ key: string; x0: number; x1: number; l: any; n: any; c: any; k: any; }[]} */ ([]),secs:/** @type {any[]} */ ([])};if(!sp?.parts?.length||!(len>0)||!(mb>0)||!(nat>0))return out;
 const k0=Math.floor(inBeat/mb),k1=Math.ceil((inBeat+len)/mb);
 const place=(q,k)=>{let fs=(q.s-a)/nat,fe=(q.e-a)/nat;if(fe<=0||fs>=1)return null;fs=Math.max(0,fs);fe=Math.min(1,fe);if(rev){const x=1-fe;fe=1-fs;fs=x}
  const x0=Math.max(0,k*mb-inBeat+fs*mb),x1=Math.min(len,k*mb-inBeat+fe*mb);return x1-x0>Math.max(1e-6,mb*1e-3)?{x0,x1,l:q.l,n:q.n,c:q.c,k}:null};/* a rounding crumb of the next loop pass (< 0.1 %) is no part */
 for(let k=k0;k<k1&&k-k0<64;k++)sp.parts.forEach((q,i)=>{const p=place(q,k);if(!p)return;p.subs=(q.subs||[]).map(r=>place(r,k)).filter(Boolean);out.parts.push({...p,key:'p'+i+':'+k});
  p.subs.forEach((r,j)=>out.secs.push({...r,key:'s'+i+'.'+j+':'+k}))});
 out.parts.sort((x,y)=>x.x0-y.x0);return out}
/* MT-SONGPARTS-02: the parts as the Wave Editor gets them on "Edit in Wave Editor": seconds of the rendered clip */
function songPartsForRender(sp,inBeat,len,mb,a,nat,rev,spb){const m=songPartsInClip(sp,inBeat,len,mb,a,nat,rev);if(!m.parts.length)return null;const t=x=>Math.round(x*spb*1000)/1000;
 return {v:1,durationSec:t(len),parts:m.parts.map((/** @type {any} */ p)=>({s:t(p.x0),e:t(p.x1),l:p.l,...(p.n?{n:p.n}:{}),c:p.c,subs:(p.subs||[]).map(r=>({s:t(r.x0),e:t(r.x1),l:r.l,...(r.n?{n:r.n}:{}),c:r.c}))}))}}
function ClipParts({sp,inBeat,len,mb,ppb,a,nat,rev}){
 const m=P.useMemo(()=>songPartsInClip(sp,inBeat,len,mb,a,nat,rev),[sp,inBeat,len,mb,a,nat,rev]);if(!m.parts.length)return null;
 return u.jsxs('div',{className:'sp','aria-hidden':'true','data-xmt-songparts':sp.parts.map(q=>q.l).join(' '),children:[
  ...m.parts.map(b=>{const w=(b.x1-b.x0)*ppb;return u.jsx('span',{className:'spp','data-xmt-part':b.l,title:b.n||b.l,style:{left:b.x0*ppb,width:w,'--pc':b.c},children:w>=14?(b.n&&w>=8*b.n.length?b.n:b.l):null},b.key)}),
  ...m.secs.map(b=>{const w=(b.x1-b.x0)*ppb;return u.jsx('span',{className:'sps','data-xmt-sec':b.l,style:{left:b.x0*ppb,width:w,'--pc':b.c},children:w>=24?(b.n&&w>=7*b.n.length?b.n:b.l):null},b.key)})]})}
function Menu({menu,close}){const ref=P.useRef(null);
 P.useEffect(()=>{if(!menu)return;const /** @type {HTMLElement} */ el=ref.current;el?.querySelector('button:not([disabled])')?.focus();
  const away=e=>{if(!el?.contains(e.target))close()};const key=(/** @type {Xen.KeyInput} */ e)=>{if(e.key==='Escape'){e.preventDefault();close()}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const bs=[...el.querySelectorAll('button:not([disabled])')];const i=bs.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length]?.focus()}};
  setTimeout(()=>document.addEventListener('pointerdown',away,true),0);el?.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',away,true);el?.removeEventListener('keydown',key)}},[menu]);
 if(!menu)return null;const x=Math.min(menu.x,innerWidth-240),y=Math.min(menu.y,innerHeight-28*menu.items.length-16);
 return u.jsx('div',{className:'xmt-menu',role:'menu','aria-label':menu.label,ref,style:{left:Math.max(4,x),top:Math.max(4,y)},children:menu.items.map((it,i)=>it==='-'?u.jsx('hr',{},'s'+i):
  u.jsxs('button',{type:'button',role:'menuitem',disabled:!!it.disabled,onClick:()=>{close();it.run()},children:[u.jsx('span',{className:it.icon==='wave-editor'?'xmt-open-wave':undefined,children:it.label}),it.key?u.jsx('small',{children:it.key}):null]},'m'+i))})}
