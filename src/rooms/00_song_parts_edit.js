/* SONG-PARTS-EDIT-01 · the song parts as a WORKING COPY the user shapes: move a boundary, split, merge, change a letter;
 * snap to the bar / beat grid of the analysis (or free). The analysis offers, the user decides – edits persist per song
 * (localStorage, keyed by the audio) until "Reset to analysis". The same grid snaps the purple loop mask while dragging.
 * Pure functions + a tiny store; parts have the shape of __xenSongParts results. */
function __xenSongPartsEditFactory(/** @type {Storage | null} */ storage=null){
 const COLORS=['#38bdf8','#f472b6','#a3e635','#fbbf24','#a78bfa','#2dd4bf','#fb923c','#f87171','#818cf8','#e879f9','#facc15','#4ade80'];
/** @param {string | undefined} l */
 const letterIndex=l=>{const c=String(l||'A').charCodeAt(0)-65;return c>=0&&c<26?c:0};
/** @param {string | undefined} l */
 const colorOf=l=>COLORS[letterIndex(l)%COLORS.length];
 /* nearest grid time (binary search); mode 'bar' | 'beat' | 'count' | 'off' */
/**
 * @param {number} t
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 */
 function snapTime(t,grid,mode){
  if(mode==='segment'||mode==='count'||mode==='counts')mode='beat';/* parts: the analysis' count grid */
  const g=mode==='bar'?grid?.bars:mode==='beat'?grid?.segments:null;if(!g||!g.length||mode==='off')return t;
  let lo=0,hi=g.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(g[m]<=t)lo=m;else hi=m}
  return Math.abs(g[lo]-t)<=Math.abs(g[hi]-t)?g[lo]:g[hi];
 }
 /* the loop mask while dragging on the analyzed beat/bar grid: only the edge that moves snaps; a moved mask keeps its length and snaps its start */
/**
 * @param {import('../ts/wave/editorAndPaint').SecondsRange} range
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 * @param {'both' | 'start' | 'end' | 'move'} [edge]
 * @param {number} [total] length of the recording
 * @param {number | null} [anchorTime] where a new mask was begun
 * @returns {import('../ts/wave/editorAndPaint').SecondsRange}
 */
 function snapRange(range,grid,mode,edge='both',total=Infinity,anchorTime=null){
  if(!range||mode==='off'||!grid)return range;
  const g=(mode==='bar'?grid.bars:grid.segments)||[];
  if(!g.length)return range;
  let s=range.startSec,e=range.startSec+range.durationSec;
  const step=mode==='bar'?(Number(grid.barSec)||1):(Number(grid.barSec)/(Math.max(1,Number(grid.segmentsPerBar)||4))||.25);
  const minGap=Math.max(.05,Math.min(.25,step*.45));
  /* GRAB-EDGE-01: a moved mask keeps its length EXACTLY – if the nearest grid line would push its end past the file end (or its start
     below 0), it takes the nearest grid line where it still fits; none fits: unchanged (before, the end was cut and the Taktometer squeezed) */
  if(edge==='move'){
   const len=e-s;let ns=snapTime(s,grid,mode);
   if(ns<0||ns+len>total+1e-6){let /** @type {number | null} */ best=null;for(const t of g)if(t>=0&&t+len<=total+1e-6&&(best==null||Math.abs(t-s)<Math.abs(best-s)))best=t;if(best==null)return range;ns=best}
   return {startSec:ns,durationSec:len};
  }
  const nearestMatching=(/** @type {number} */ target,/** @type {(t: number) => boolean} */ pred)=>{let /** @type {number | null} */ best=null;for(const t of g)if(pred(t)&&(best==null||Math.abs(t-target)<Math.abs(best-target)))best=t;return best};
  if(edge==='end'){
   const cand=nearestMatching(e,t=>t>=s+minGap&&t<=total+1e-6);
   if(cand!=null)e=cand;
   else{const next=g.find(t=>t>s+.05&&t<=total+1e-6);if(next!=null)e=next}
  }else if(edge==='start'){
   const cand=nearestMatching(s,t=>t>=0&&t<=e-minGap);
   if(cand!=null)s=cand;
   else{let /** @type {number | null} */ prev=null;for(const t of g)if(t>=0&&t<e-.05)prev=t;if(prev!=null)s=prev}
  }else{
   const hasAnchor=anchorTime!=null&&Number.isFinite(Number(anchorTime));
   if(hasAnchor){
    const anchor=Math.max(0,Math.min(total,Number(anchorTime)));
    const dragLeft=s<anchor-1e-9;
    const sa=Math.max(0,Math.min(total,snapTime(anchor,grid,mode)));
    if(dragLeft){
     e=sa;
     const cand=nearestMatching(s,t=>t>=0&&t<=e-minGap);
     if(cand!=null)s=cand;
     else{let /** @type {number | null} */ prev=null;for(const t of g)if(t>=0&&t<e-.05)prev=t;if(prev!=null)s=prev}
    }else{
     s=sa;
     const cand=nearestMatching(e,t=>t>=s+minGap&&t<=total+1e-6);
     if(cand!=null)e=cand;
     else{const next=g.find(t=>t>s+.05&&t<=total+1e-6);if(next!=null)e=next}
    }
   }else{
    s=snapTime(s,grid,mode);e=snapTime(e,grid,mode);
    if(e-s<minGap){const next=g.find(t=>t>=s+minGap&&t<=total+1e-6);if(next!=null)e=next}
   }
  }
  if(e-s<.05)return range;
  return {startSec:Math.max(0,s),durationSec:Math.min(total,e)-Math.max(0,s)};
 }
 /* derived fields of a stretch from the grid: whole bars between its edges, loop = bar line to bar line */
/**
 * @param {number} start
 * @param {number} end
 * @param {number} S counts per bar
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').LoopStretch}
 */
 function stretch(start,end,S,grid,total){
  const bars=grid?.bars??[],eps=.05;
  const inside=bars.filter(t=>t>=start-eps&&t<end-eps),ls=inside.length?inside[0]:start;
  const after=bars.find(t=>t>=end-eps),le=after!=null&&after<=total+eps?after:end;
  const nb=Math.max(1,inside.filter(t=>t<le-eps).length||Math.round((le-ls)/Math.max(.1,grid?.barSec||2)));
  const loopEndSec=Math.max(ls+.05,le);return {loopStartSec:ls,loopEndSec,bars:nb,segments:nb*S,segmentsPerBar:S,bpm:60*nb*S/Math.max(1e-6,loopEndSec-ls)};
 }
 /* section colour: the part colour, hue turned per section (C1, C2 …) – shown in the lower half of the block */
/**
 * @param {string} hex
 * @param {number} k number of the section
 */
 function shade(hex,k){
  const n=parseInt(String(hex).slice(1),16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;
  let h=0,s0=d?d/(1-Math.abs(2*l-1)):0;if(d){h=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60}
  const turn=[-38,38,-76,76,-114,114][k%6]+(k>=6?18:0),H=((h+turn)%360+360)%360,L=Math.max(.28,Math.min(.62,l-.06+(k%2?.05:0))),S2=Math.min(1,s0+.1);
  const c=(1-Math.abs(2*L-1))*S2,x=c*(1-Math.abs((H/60)%2-1)),m=L-c/2,[R,G,B]=H<60?[c,x,0]:H<120?[x,c,0]:H<180?[0,c,x]:H<240?[0,x,c]:H<300?[x,0,c]:[c,0,x];
  return '#'+[R,G,B].map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
 }
/**
 * A stored part and the grid make the part that is shown.
 * @param {import('../ts/wave/songParts').PartDraft & Partial<import('../ts/wave/songParts').ShownPart>} p
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} i
 * @param {number} n
 * @param {number} total
 * @returns {import('../ts/wave/songParts').SongPart}
 */
 function derive(p,grid,i,n,total){
  const S=Math.max(1,p.segmentsPerBar||grid?.segmentsPerBar||4),startSec=i===0?0:p.startSec,endSec=i===n-1?total:p.endSec,color=colorOf(p.label);
  const /** @type {import('../ts/wave/songParts').SongPart} */ out={...p,index:i,startSec,endSec,...stretch(p.startSec,p.endSec,S,grid,total),color,colorIndex:letterIndex(p.label)};
  // sections (C1, C2 …): the cuts inside the part; each section is a selectable loop of whole bars with its own shade
  const cuts=(p.cuts??[]).filter(t=>t>startSec+.05&&t<endSec-.05).sort((x,y)=>x-y);out.cuts=cuts;
  out.subParts=cuts.length?[startSec,...cuts].map((st,k,arr)=>{const en=k+1<arr.length?arr[k+1]:endSec;return {startSec:st,endSec:en,...stretch(st,en,S,grid,total),shade:shade(color,k)}}):null;
  return out;
 }
 /* SONG-PART-TAGS-01: repetition number (A1, A2 … only when the letter occurs more than once) and section letters (A1a, A1b …);
    the repetition colour is the edge colour of a sent card. Palettes from __XenSongPartTint (main bundle) when present. */
 const OCC=globalThis.__XenSongPartTint?.OCC_COLORS??['#4ade80','#f43f5e','#facc15','#22d3ee','#c084fc','#fb923c','#e2e8f0','#84cc16'];
 /* SONG-PART-VARIANTS-01: a changed return keeps its letter and carries relation = {to, kind, transpose, changed, confidence}.
    "to" is the id of the part it was compared with, so it survives reordering; without that part (deleted, other letter) it lapses. */
/**
 * @param {Pick<import('../ts/wave/songParts').PartDraft, "id" | "relation">} p
 * @returns {Pick<import('../ts/wave/songParts').PartDraft, "id" | "relation">}
 */
 const link=p=>({...(p.id!=null?{id:p.id}:{}),...(p.relation?{relation:p.relation}:{})});
/**
 * @param {import('../ts/wave/songParts').PartDraft & Partial<import('../ts/wave/songParts').ShownPart>} p
 * @returns {import('../ts/wave/songParts').PartDraft & Partial<import('../ts/wave/songParts').ShownPart>}
 */
 const unlinked=p=>{const {id,relation,...rest}=p;return rest};
/** @type {<Part extends import('../ts/wave/songParts').SongPart>(p: Part, parts: Part[]) => Part | null} */
 const referenceOf=(p,parts)=>p.relation?parts.find(q=>q!==p&&q.id===/** @type {import('../ts/wave/songParts').PartRelationLink} */ (p.relation).to&&q.label===p.label)??null:null;
/** @param {import('../ts/wave/songParts').ShownPart} p */
 const unsure=p=>p?.mark&&p.relation?.confidence==='open'?'?':'';
/** @param {import('../ts/wave/songParts').ShownPart} p */
 const markedTag=p=>p.label+(p.repeats>1?p.occ:'')+(p.mark||'')+unsure(p)+(p.isDuplicate?'*':'');
/**
 * @param {import('../ts/wave/songParts').ShownPart} p
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 */
 function relationText(p,parts){
  const q=referenceOf(p,parts),r=/** @type {import('../ts/wave/songParts').PartRelationLink} */ (p.relation);if(!q||r.kind!=='variant')return '';
  const to=displayName(q),why=r.ambiguousTranspose?'several transpositions fit equally well':r.transpose?'same chords, '+(r.transpose>0?'+':'−')+Math.abs(r.transpose)+' semitone'+(Math.abs(r.transpose)>1?'s':'')
   :r.changed?.includes('timbre')?'same chords, different sound':r.changed?.includes('harmony')?'similar sound, different chords'
   :r.confidence==='open'?'grouped through other '+p.label+' parts, not by direct comparison':'';
  return 'variant of '+to+(why?': '+why:'')+(r.byUser?' (confirmed)':r.confidence==='open'?' (uncertain)':'');
 }
 /* the user's reading: 'variant' (keep the ′) or 'same' (no ′); "own part" is setLabel with a new letter */
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {'variant' | 'same'} kind
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function setReading(parts,i,kind,grid,total){
  const out=parts.map(clean),p=out[i];if(!p?.relation)return parts;
  out[i]={...p,relation:{...p.relation,kind,confidence:'clear',byUser:true},edited:true};return normalize(out,grid,total);
 }
/** @param {number} k */
 const subLetter=k=>k<26?String.fromCharCode(97+k):'z'+(k-25);
/**
 * @param {import('../ts/wave/songParts').SongPart[]} parts
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function tagParts(parts){
  const /** @type {Record<string, number>} */ dupCounts={};for(const p of parts)if(p.dupGroup)dupCounts[p.dupGroup]=(dupCounts[p.dupGroup]||0)+1;
  const /** @type {Record<string, Map<string, number>>} label -> distinct parts in order; copies share one number */ distinctByLabel={};
  const keyOfPart=(/** @type {import('../ts/wave/songParts').SongPart} */ p,/** @type {number} */ idx)=>{const activeDup=!!(p.dupGroup&&dupCounts[p.dupGroup]>=2);return activeDup?'g:'+p.dupGroup:'i:'+idx};
  parts.forEach((p,idx)=>{
   let m=distinctByLabel[p.label];if(!m){m=new Map();distinctByLabel[p.label]=m}
   const k=keyOfPart(p,idx);if(!m.has(k))m.set(k,m.size+1);
  });
  return parts.map((p,idx)=>{
   const isDuplicate=!!(p.dupGroup&&dupCounts[p.dupGroup]>=2);
   const m=distinctByLabel[p.label],k=keyOfPart(p,idx),occ=m.get(k)||1,repeats=m.size;
   const tag=p.label+(repeats>1?occ:'')+(isDuplicate?'*':'');
   const /** @type {import('../ts/wave/songParts').ShownPart} */ out={...p,occ,repeats,isDuplicate,tag,occColor:repeats>1?OCC[(occ-1)%OCC.length]:null,
    subParts:p.subParts?p.subParts.map((q,sk)=>({...q,tag:tag+subLetter(sk),subLetter:subLetter(sk)})):p.subParts};
   if(isDuplicate)out.dupGroup=p.dupGroup;else delete out.dupGroup;
   if(referenceOf(p,parts)){if(/** @type {import('../ts/wave/songParts').PartRelationLink} */ (p.relation).kind==='variant')out.mark='′';else delete out.mark}else{delete out.relation;delete out.mark}
   return out;
  });
 }
/**
 * @param {(import('../ts/wave/songParts').PartDraft & Partial<import('../ts/wave/songParts').ShownPart>)[]} parts
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function normalize(parts,grid,total){const n=parts.length;return tagParts(parts.map((p,i)=>derive({...p,edited:p.edited??false},grid,i,n,total)))}
 // editing starts from the parts as shown: sections found by the analysis become cuts the user can keep or remove
/**
 * @param {import('../ts/wave/songParts').ShownPart} p
 * @returns {import('../ts/wave/songParts').PartDraft & Partial<import('../ts/wave/songParts').ShownPart> & { cuts: number[] }}
 */
 const clean=p=>{const {subParts,...rest}=p;return {...rest,cuts:p.cuts??(subParts&&subParts.length>1?subParts.slice(1).map(q=>q.startSec):[])}};
 /** @template {{ dupGroup?: string }} Part @param {Part} p @returns {Part} an edited part is no exact copy any more */
 const withoutDup=p=>{const out={...p};delete out.dupGroup;return out};
 const within=(/** @type {number[] | undefined} */ cuts,/** @type {number} */ a,/** @type {number} */ b)=>(cuts??[]).filter(t=>t>a+.05&&t<b-.05);
 /* move the boundary between part i-1 and part i to time t (snapped); at least one grid step stays on each side */
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} t
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function moveBoundary(parts,i,t,grid,mode,total){
  if(i<=0||i>=parts.length)return parts;const a=parts[i-1],b=parts[i],min=(grid?.barSec??1)*(mode==='beat'?.25:1);
  let x=snapTime(t,grid,mode);x=Math.max(a.startSec+min,Math.min(b.endSec-min,x));if(!(x>a.startSec&&x<b.endSec))return parts;
  const out=parts.map(clean);out[i-1]={...withoutDup(out[i-1]),endSec:x,cuts:within(out[i-1].cuts,out[i-1].startSec,x),edited:true};out[i]={...withoutDup(out[i]),startSec:x,cuts:within(out[i].cuts,x,out[i].endSec),edited:true};return normalize(out,grid,total);
 }
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} t
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 * @param {number} total
 * @param {string | null} [label] letter of the right half
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function split(parts,i,t,grid,mode,total,label=null){
  const p=parts[i];if(!p)return parts;const x=snapTime(t,grid,mode),min=(grid?.barSec??1)*.5;if(!(x>p.startSec+min&&x<p.endSec-min))return parts;
  const out=parts.map(clean),c=withoutDup(out[i]);
  out.splice(i,1,{...c,endSec:x,cuts:within(c.cuts,c.startSec,x),edited:true},{...unlinked(c),startSec:x,cuts:within(c.cuts,x,c.endSec),label:label??nextLetter(parts),edited:true});return normalize(out,grid,total);
 }
 /** @type {(parts: import('../ts/wave/songParts').ShownPart[], i: number, grid: import('../ts/wave/songParts').SongGrid | null | undefined, total: number) => import('../ts/wave/songParts').ShownPart[]} */
 function merge(parts,i,grid,total){ // part i absorbs part i+1 (keeps the letter of i); the old boundary stays as a section cut
  if(i<0||i+1>=parts.length)return parts;const out=parts.map(clean),a=withoutDup(out[i]),b=out[i+1];
  out.splice(i,2,{...a,endSec:b.endSec,cuts:[...a.cuts,a.endSec,...b.cuts],edited:true});return normalize(out,grid,total);
 }
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {string} label
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function setLabel(parts,i,label,grid,total){const out=parts.map(clean);if(!out[i])return parts;if(out[i].label===label)return parts;
  const {relation,...rest}=withoutDup(out[i]);out[i]={...rest,label,edited:true};return normalize(out,grid,total)}
 /* subdivide: a section boundary at t (snapped), n even sections in whole bars, remove one boundary, remove all */
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} t
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function addCut(parts,i,t,grid,mode,total){
  const out=parts.map(clean),p=out[i];if(!p)return parts;const x=snapTime(t,grid,mode),min=(grid?.barSec??1)*(mode==='beat'?.25:.5);
  if(!(x>p.startSec+min&&x<p.endSec-min)||p.cuts.some(c=>Math.abs(c-x)<min))return parts;
  out[i]={...p,cuts:[...p.cuts,x].sort((a,b)=>a-b),edited:true};return normalize(out,grid,total);
 }
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} count
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function subdivideEven(parts,i,count,grid,total){
  const out=parts.map(clean),p=out[i];if(!p||!(count>=2))return parts;const eps=.05;
  const bars=(grid?.bars??[]).filter(t=>t>=p.startSec-eps&&t<p.endSec-eps);let /** @type {number[]} */ cuts=[];
  // whole bars when the part has enough of them, else whole segments (beats), else plain time
  const segs=(grid?.segments??[]).filter(t=>t>=p.startSec-eps&&t<p.endSec-eps);
  if(bars.length>=count){const step=bars.length/count;for(let k=1;k<count;k++)cuts.push(bars[Math.round(k*step)])}
  else if(segs.length>=count){const step=segs.length/count;for(let k=1;k<count;k++)cuts.push(segs[Math.round(k*step)])}
  else{const L=p.endSec-p.startSec;for(let k=1;k<count;k++)cuts.push(p.startSec+L*k/count)}
  cuts=[...new Set(cuts)].filter(t=>t>p.startSec+eps&&t<p.endSec-eps);if(!cuts.length)return parts;
  out[i]={...p,cuts,edited:true};return normalize(out,grid,total);
 }
/**
 * Removes the section boundary nearest to t.
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} t
 * @param {number} total
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function removeCut(parts,i,t,total,grid){
  const out=parts.map(clean),p=out[i];if(!p||!p.cuts.length)return parts;
  const k=p.cuts.reduce((best,c,j)=>Math.abs(c-t)<Math.abs(p.cuts[best]-t)?j:best,0);
  out[i]={...p,cuts:p.cuts.filter((_,j)=>j!==k),edited:true};return normalize(out,grid,total);
 }
 /* sections from an analysis of the part: boundaries snapped to the grid (bar / beat), duplicates and edge hits dropped */
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number[]} times
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function setCuts(parts,i,times,grid,mode,total){
  const out=parts.map(clean),p=out[i];if(!p)return parts;const min=(grid?.barSec??1)*(mode==='beat'?.25:.75);
  const /** @type {number[]} */ cuts=[];for(const t of [...times].sort((a,b)=>a-b)){const x=snapTime(t,grid,mode);if(x>p.startSec+min&&x<p.endSec-min&&!cuts.some(c=>Math.abs(c-x)<min))cuts.push(x)}
  if(!cuts.length)return parts;out[i]={...p,cuts,edited:true};return normalize(out,grid,total);
 }
 /* move section boundary k of part i (snapped), never past its neighbours */
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} k
 * @param {number} t
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').SnapMode} mode
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function moveCut(parts,i,k,t,grid,mode,total){
  const out=parts.map(clean),p=out[i];if(!p||!(k>=0&&k<p.cuts.length))return parts;const min=(grid?.barSec??1)*(mode==='beat'?.25:1);
  const lo=(k>0?p.cuts[k-1]:p.startSec)+min,hi=(k+1<p.cuts.length?p.cuts[k+1]:p.endSec)-min;if(!(hi>lo))return parts;
  const x=Math.max(lo,Math.min(hi,snapTime(t,grid,mode)));const cuts=p.cuts.slice();cuts[k]=x;out[i]={...p,cuts,edited:true};return normalize(out,grid,total);
 }
 /* a section every n bars (1 = every bar) */
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {number} nBars
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function subdivideEvery(parts,i,nBars,grid,total){
  const out=parts.map(clean),p=out[i];if(!p||!(nBars>0)||!Number.isFinite(nBars))return parts;const eps=.05;
  const bars=(grid?.bars??[]).filter(t=>t>p.startSec+eps&&t<p.endSec-eps),first=(grid?.bars??[]).find(t=>t>=p.startSec-eps)??p.startSec;
  let /** @type {number[]} */ cuts;
  if(Math.abs(nBars-Math.round(nBars))<1e-9)cuts=bars.filter((t,i)=>(grid?.mixed?i+(bars[0]===first?0:1):Math.round((t-first)/Math.max(.05,grid?.barSec||2)))%Math.round(nBars)===0);
  else{/* a fraction of bars (1.5, 2.25 …): counted in segments of the grid when it divides into whole segments, else in time */
   const S=Math.max(1,p.segmentsPerBar||grid?.segmentsPerBar||1),step=nBars*S,segs=(grid?.segments??[]).filter(t=>t>=first-eps&&t<p.endSec-eps);
   if(segs.length&&Math.abs(step-Math.round(step))<.01){const n=Math.round(step);cuts=segs.filter((t,k)=>k>0&&k%n===0)}
   else{const len=nBars*Math.max(.05,grid?.barSec||2);cuts=[];for(let t=first+len;t<p.endSec-eps;t+=len)cuts.push(t)}}
  cuts=cuts.filter(t=>t>p.startSec+eps&&t<p.endSec-eps);if(!cuts.length)return parts;
  out[i]={...p,cuts,edited:true};return normalize(out,grid,total);
 }
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} i
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function clearCuts(parts,i,grid,total){const out=parts.map(clean);if(!out[i])return parts;out[i]={...out[i],cuts:[],edited:true};return normalize(out,grid,total)}
/**
 * The first letter no part has yet.
 * @param {{ label: string }[]} parts
 */
 function nextLetter(parts){const used=new Set(parts.map(p=>p.label));for(let k=0;k<26;k++){const l=String.fromCharCode(65+k);if(!used.has(l))return l}return 'Z'}
 /* store: edits per song, persisted as the plain part list (start, end, letter, segments per bar) */
 const KEY='xensonar.songParts.edit.v1:',/** @type {Set<(what: string | null) => void>} told the song key, or 'kinds' | 'tonal' | 'snap' */ listeners=new Set(),
  /** @type {Map<string, import('../ts/wave/songParts').StoredEdit>} */ mem=new Map();
 const keyOf=(/** @type {Xen.SourceAsset | null | undefined} */ asset)=>asset?`${asset.fileName||asset.label||'audio'}|${(Number(asset.originalDuration)||0).toFixed(3)}|${asset.sampleRate||0}`:null;
/**
 * The working copy of this song, or null when nothing was edited.
 * @param {Xen.SourceAsset | null | undefined} asset
 * @returns {import('../ts/wave/songParts').StoredEdit | null}
 */
 function load(asset){const k=keyOf(asset);if(!k)return null;if(mem.has(k))return /** @type {import('../ts/wave/songParts').StoredEdit} */ (mem.get(k));
  try{const raw=storage?.getItem(KEY+k);const v=raw?JSON.parse(raw):null;if(v&&Array.isArray(v.parts)){mem.set(k,v);return v}}catch{}return null}
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 */
 function save(asset,parts){const k=keyOf(asset);if(!k)return;const v={savedAt:Date.now(),parts:parts.map(p=>({startSec:p.startSec,endSec:p.endSec,label:p.label,segmentsPerBar:p.segmentsPerBar,groups:p.groups??null,cuts:p.cuts??[],edited:!!p.edited,...(p.dupGroup?{dupGroup:p.dupGroup}:{}),...link(p)}))};
  mem.set(k,v);try{storage?.setItem(KEY+k,JSON.stringify(v))}catch{}listeners.forEach(f=>{try{f(k)}catch{}})}
/** @param {Xen.SourceAsset | null | undefined} asset */
 function clear(asset){const k=keyOf(asset);if(!k)return;mem.delete(k);try{storage?.removeItem(KEY+k)}catch{}listeners.forEach(f=>{try{f(k)}catch{}})}
 /* PART-NAMES-01: a name and a colour per KIND of part (letter), per song: all A parts are "Verse" and share the colour, their
    sections read "Verse 1", "Verse 2" in shades of it. The letter stays the identity (what returns), the name is what you read. */
 const KIND_KEY='xensonar.songParts.kinds.v1:',HEXC=/^#[0-9a-f]{6}$/i;
 /** @returns {import('../ts/wave/songParts').PartKinds} */ function kinds(/** @type {Xen.SourceAsset | null | undefined} */ asset){const k=keyOf(asset);if(!k)return {};try{const v=JSON.parse(storage?.getItem(KIND_KEY+k)||'{}');return v&&typeof v==='object'?v:{}}catch{return {}}}
 function setKind(/** @type {Xen.SourceAsset | null | undefined} */ asset,/** @type {string} */ letter,/** @type {{ name?: string | null; color?: string | null }} an empty value removes the entry */ patch){const k=keyOf(asset);if(!k||!letter)return;const all=kinds(asset),cur={...(all[letter]||{})};
  if('name' in patch){const n=String(patch.name??'').trim().slice(0,32);if(n&&n!==letter)cur.name=n;else delete cur.name}
  if('color' in patch){if(HEXC.test(patch.color||''))cur.color=String(patch.color).toLowerCase();else delete cur.color}
  if(Object.keys(cur).length)all[letter]=cur;else delete all[letter];
  try{Object.keys(all).length?storage?.setItem(KIND_KEY+k,JSON.stringify(all)):storage?.removeItem(KIND_KEY+k)}catch{}listeners.forEach(f=>{try{f('kinds')}catch{}})}
/**
 * Names and colours of the kinds onto the parts.
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {import('../ts/wave/songParts').PartKinds | null | undefined} kd
 * @returns {import('../ts/wave/songParts').ShownPart[]}
 */
 function decorate(parts,kd){if(!kd||!Object.keys(kd).length)return parts;return parts.map(p=>{const o=kd[p.label];if(!o)return p;const color=o.color||p.color;
  return {...p,...(o.name?{name:o.name}:{}),color,subParts:p.subParts?p.subParts.map((q,k)=>({...q,shade:o.color?shade(color,k):q.shade})):p.subParts}})}
 /* SONG-PART-TAGS-02: which unit a mask [a, b] belongs to, by CONTAINMENT (a part of a part counts, e.g. 4 of 7 bars):
    inside one section → {part, sub}; inside one part but across its sections → {part}; across parts → null.
    A part's or section's bounds include its bar-aligned loop range; a small tolerance absorbs grid edges. */
/**
 * @param {readonly import('../ts/wave/songParts').ShownPart[] | null | undefined} parts
 * @param {number} a
 * @param {number} b
 * @returns {import('../ts/wave/songParts').PartHit | null}
 */
 function unitForRange(parts,a,b){
  if(!Array.isArray(parts)||!(b>a))return null;const eps=Math.max(.06,(b-a)*.02);
  const lo=(/** @type {import('../ts/wave/songParts').PartSection} */ u)=>Math.min(u.startSec,u.loopStartSec??u.startSec),hi=(/** @type {import('../ts/wave/songParts').PartSection} */ u)=>Math.max(u.endSec,u.loopEndSec??u.endSec),inside=(/** @type {import('../ts/wave/songParts').PartSection} */ u)=>a>=lo(u)-eps&&b<=hi(u)+eps;
  for(const p of parts){if(!inside(p))continue;
   const subs=/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts)?.length>1?/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts):[];const k=subs.findIndex(inside);
   return k>=0?{part:p,sub:subs[k],subIndex:k}:{part:p,sub:null,subIndex:-1}}
  return null;
 }
 /* "Verse 2" (named kind, repeated) · "Verse" · "A2" · "A2*" (exact duplicate) · "B"; a section: "Verse 2a" / "A2*a" */
/** @param {import('../ts/wave/songParts').PartLabel | null | undefined} p */
 const plainName=p=>p?.name?p.name+(/** @type {number} */ (p.repeats)>1?' '+p.occ:'')+(p.isDuplicate?'*':''):(p?.tag||p?.label||'');
/** @param {import('../ts/wave/songParts').PartLabel | null | undefined} p */
 const displayName=p=>p?.mark?plainName(p).replace(/\*?$/,s=>p.mark+s):plainName(p);// "B2′", "Chorus 2′*"
/**
 * @param {import('../ts/wave/songParts').PartLabel | null | undefined} p
 * @param {import('../ts/wave/songParts').PartSection | null | undefined} q
 */
 const sectionName=(p,q)=>p?.name?plainName(p)+(/** @type {number} */ (p.repeats)>1||p.isDuplicate?'':' ')+(q?.subLetter??''):(q?.tag??'');
 /* the parts to show: the saved working copy (re-derived on the current grid) or the analysis, with names and colours */
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @param {import('../ts/wave/songParts').SongAnalysis | null | undefined} result
 * @returns {{ parts: import('../ts/wave/songParts').ShownPart[]; edited: boolean }}
 */
 function current(asset,result){const v=load(asset),kd=kinds(asset);if(!v||!result?.ok)return {parts:decorate(tagParts(result?.parts??[]),kd),edited:false};
  return {parts:decorate(normalize(v.parts,result.grid,result.durationSec),kd),edited:true}}
 /* SONG-PARTS-MANUAL-01: the finished song analysis is kept per song (without the novelty curve), so a song that was analysed
    once shows its parts at once after a reload; a new song is only analysed when the strip is clicked. At most MAX_RESULTS songs. */
 const RES_KEY='xensonar.songParts.analysis.v1:',RES_INDEX='xensonar.songParts.analysis.index.v1',MAX_RESULTS=24,/** @type {Map<string, import('../ts/wave/songParts').SongAnalysis>} */ resMem=new Map();
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @returns {import('../ts/wave/songParts').SongAnalysis | null}
 */
 function loadResult(asset){const k=keyOf(asset);if(!k)return null;if(resMem.has(k))return /** @type {import('../ts/wave/songParts').SongAnalysis} */ (resMem.get(k));
  try{const raw=storage?.getItem(RES_KEY+k);const v=raw?JSON.parse(raw):null;if(v?.ok&&Array.isArray(v.parts)){resMem.set(k,v);return v}}catch{}return null}
 function saveResult(/** @type {Xen.SourceAsset | null | undefined} */ asset,/** @type {import('../ts/wave/songParts').SongAnalysis | null | undefined} */ result){const k=keyOf(asset);if(!k||!result?.ok||!Array.isArray(result.parts))return;
  const {novelty,debug,...keep}=result;keep.analyzedAt=Date.now();resMem.set(k,keep);
  try{let /** @type {string[]} songs in the order of their last analysis */ idx=[];try{idx=JSON.parse(storage?.getItem(RES_INDEX)||'[]')}catch{}if(!Array.isArray(idx))idx=[];idx=idx.filter(x=>x!==k);idx.push(k);
   while(idx.length>MAX_RESULTS){const old=idx.shift();try{storage?.removeItem(RES_KEY+old);storage?.removeItem('xensonar.songParts.tonal.v1:'+old)}catch{}}
   storage?.setItem(RES_KEY+k,JSON.stringify(keep));storage?.setItem(RES_INDEX,JSON.stringify(idx))}catch{}}
/** @param {Xen.SourceAsset | null | undefined} asset */
 function clearResult(asset){const k=keyOf(asset);if(!k)return;resMem.delete(k);try{storage?.removeItem(RES_KEY+k)}catch{}}
 /* KEY-02: the pitch-line analysis of the Wave Editor (root in Hz, tuning, scale) per part, run on demand and kept per song.
    An entry belongs to a part when the two overlap by at least 80 % of each (edited boundaries keep a nearby result). */
 const TON_KEY='xensonar.songParts.tonal.v1:';
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @returns {import('../ts/wave/songParts').PitchLines[]}
 */
 function tonalList(asset){const k=keyOf(asset);if(!k)return [];try{const v=JSON.parse(storage?.getItem(TON_KEY+k)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @param {{ startSec: number; endSec: number } | null | undefined} range
 * @returns {import('../ts/wave/songParts').PitchLines | null}
 */
 function tonalFor(asset,range){if(!range)return null;let /** @type {import('../ts/wave/songParts').PitchLines | null} */ best=null,bo=0;for(const t of tonalList(asset)){const o=Math.min(t.endSec,range.endSec)-Math.max(t.startSec,range.startSec);
   if(o<=0)continue;const f=Math.min(o/Math.max(1e-9,t.endSec-t.startSec),o/Math.max(1e-9,range.endSec-range.startSec));if(f>=.8&&f>bo){bo=f;best=t}}return best}
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @param {import('../ts/wave/songParts').PitchLines | null} entry
 */
 function saveTonal(asset,entry){const k=keyOf(asset);if(!k||!entry)return;const list=tonalList(asset).filter(t=>!(Math.abs(t.startSec-entry.startSec)<.05&&Math.abs(t.endSec-entry.endSec)<.05));
  list.push(entry);list.sort((a,b)=>a.startSec-b.startSec);try{storage?.setItem(TON_KEY+k,JSON.stringify(list.slice(-64)))}catch{}listeners.forEach(f=>{try{f('tonal')}catch{}})}
/** @param {Xen.SourceAsset | null | undefined} asset */
 function clearTonal(asset){const k=keyOf(asset);if(!k)return;try{storage?.removeItem(TON_KEY+k)}catch{}listeners.forEach(f=>{try{f('tonal')}catch{}})}
 // mask snap mode (bar / beat / count / off), shared by the Wave Editor strip, purple mask, and Live Room green mask
 const SNAP_KEY='xensonar.songParts.snap.v1';let /** @type {string | null} */ snapMem=null;
/** @param {string | null} v */
 const normSnap=v=>v==='segment'||v==='count'||v==='counts'?'count':v==='bar'||v==='beat'||v==='off'?v:'bar';
 const usesSharedSnap=typeof localStorage!=='undefined'&&storage===localStorage&&typeof globalThis.__XenMaskSnap==='object'&&globalThis.__XenMaskSnap!==null;
 function snapMode(){
  if(usesSharedSnap)return globalThis.__XenMaskSnap.getSnapMode();
  let /** @type {string | null} */ v=null;if(storage){try{v=storage.getItem(SNAP_KEY)}catch{}}
  if(v==null)v=snapMem;
  return normSnap(v);
 }
/** @param {import('../ts/wave/songParts').SnapMode} m */
 function setSnapMode(m){
  const norm=normSnap(m);
  if(usesSharedSnap){globalThis.__XenMaskSnap.setSnapMode(norm);return;}
  snapMem=norm;try{storage?.setItem(SNAP_KEY,norm)}catch{}listeners.forEach(f=>{try{f('snap')}catch{}});
 }
 if(usesSharedSnap)globalThis.__XenMaskSnap.subscribeSnapMode(()=>listeners.forEach(f=>{try{f('snap')}catch{}}));
 /* SONG-PARTS-REORDER-01: horizontal drag-and-drop rearrangement of Song Parts (inspired by the library's
    swap vs insert-before / insert-after zones). Left 30 % of a block = insert before, middle 40 % = swap,
    right 30 % = insert after. Pure math + audio slice rearrangement with click-free micro-crossfades at seams. */
/**
 * @param {number} count
 * @param {number} draggedIndex
 * @param {number} targetIndex
 * @param {import('../ts/wave/songParts').ReorderOperation} operation
 * @returns {number[]}
 */
 function reorderIndices(count,draggedIndex,targetIndex,operation){
  const n=Math.max(0,Math.floor(Number(count)||0));
  const base=Array.from({length:n},(_,i)=>i);
  if(n<2||draggedIndex<0||draggedIndex>=n||targetIndex<0||targetIndex>=n||draggedIndex===targetIndex)return base;
  if(operation==='swap'){
   const next=base.slice();
   next[draggedIndex]=targetIndex;next[targetIndex]=draggedIndex;
   return next;
  }
  if(operation==='insert-before'||operation==='insert-after'){
   const rest=base.filter(i=>i!==draggedIndex);
   const pos=rest.indexOf(targetIndex);
   if(pos<0)return base;
   const insertAt=operation==='insert-before'?pos:pos+1;
   rest.splice(Math.max(0,Math.min(rest.length,insertAt)),0,draggedIndex);
   return rest;
  }
  return base;
 }
/**
 * Where the part under the pointer would land; null = nowhere.
 * @param {{ items: import('../ts/wave/songParts').PartBlock[]; pointerX: number; draggedIndex: number; insertBandRatio?: number; maxEdgePx?: number }} drag
 * @returns {import('../ts/wave/songParts').ReorderTarget | null}
 */
 function reorderZone({items,pointerX,draggedIndex,insertBandRatio=.30,maxEdgePx=36}){
  if(!Array.isArray(items)||items.length<2||!Number.isFinite(pointerX))return null;
  const sorted=[...items].filter(it=>Number.isInteger(it?.index)&&Number.isFinite(it.left)&&Number.isFinite(it.right)&&it.right>it.left).sort((a,b)=>a.left-b.left);
  if(sorted.length<2)return null;
  const first=sorted[0],last=sorted[sorted.length-1];
  const band=Math.max(.20,Math.min(.42,Number(insertBandRatio)||.30));
  const capPx=Number.isFinite(Number(maxEdgePx))&&Number(maxEdgePx)>0?Number(maxEdgePx):36;
  let /** @type {import('../ts/wave/songParts').ReorderOperation} */ operation,/** @type {import('../ts/wave/songParts').PartBlock} */ target;
  if(pointerX<first.left){operation='insert-before';target=first}
  else if(pointerX>last.right){operation='insert-after';target=last}
  else{
   target=sorted.find(it=>pointerX>=it.left&&pointerX<=it.right)??sorted.reduce((a,b)=>{
    const ca=(a.left+a.right)/2,cb=(b.left+b.right)/2;
    return Math.abs(cb-pointerX)<Math.abs(ca-pointerX)?b:a;
   },first);
   const w=Math.max(1,target.right-target.left);
   const edgePx=w>=28?Math.max(8,Math.min(w*band,capPx)):w*band;
   const dx=pointerX-target.left;
   operation=dx<=edgePx?'insert-before':dx>=w-edgePx?'insert-after':'swap';
  }
  let order=reorderIndices(sorted.length,draggedIndex,target.index,operation);
  let noop=order.every((v,i)=>v===i);
  // No dead no-op zones on other parts: if the inner edge of an adjacent neighbor would be a no-op
  // (e.g. dragging part 0 onto the left edge of part 1), promote smoothly to swapping with that neighbor.
  if(noop&&target.index!==draggedIndex&&(operation==='insert-before'||operation==='insert-after')){
   const swapOrder=reorderIndices(sorted.length,draggedIndex,target.index,'swap');
   if(!swapOrder.every((v,i)=>v===i)){
    operation='swap';
    order=swapOrder;
    noop=false;
   }
  }
  const insertX=operation==='insert-before'?target.left:operation==='insert-after'?target.right:(target.left+target.right)/2;
  let /** @type {number | null} */ leftNeighborIndex=null,/** @type {number | null} */ rightNeighborIndex=null;
  if(operation==='insert-before'||operation==='insert-after'){
   const withoutDragged=sorted.filter(it=>it.index!==draggedIndex);
   const pos=withoutDragged.findIndex(it=>it.index===target.index);
   if(pos>=0){
    leftNeighborIndex=operation==='insert-before'?(withoutDragged[pos-1]?.index??null):withoutDragged[pos].index;
    rightNeighborIndex=operation==='insert-before'?withoutDragged[pos].index:(withoutDragged[pos+1]?.index??null);
   }
  }
  return {operation,targetIndex:target.index,order,noop,insertX,leftNeighborIndex,rightNeighborIndex};
 }
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number[]} order old indices in their new order
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @param {import('../ts/wave/songParts').ChromaTimeline | null} [keyChroma]
 * @returns {import('../ts/wave/songParts').RearrangePlan | null}
 */
 function rearrangePlan(parts,order,grid,total,keyChroma=null){
  if(!Array.isArray(parts)||parts.length<2||!Array.isArray(order)||order.length!==parts.length)return null;
  const seen=new Set(order);
  if(seen.size!==parts.length||order.some(i=>!Number.isInteger(i)||i<0||i>=parts.length))return null;
  const durTotal=Number.isFinite(Number(total))&&Number(total)>0?Number(total):(parts[parts.length-1]?.endSec||0);
  const r3=(/** @type {number} */ t)=>Math.round(t*1000)/1000;
  let cursor=0;
  const /** @type {import('../ts/wave/songParts').PartSlice[]} */ slices=[],/** @type {(import('../ts/wave/songParts').PartDraft)[]} */ rawParts=[];
  for(let k=0;k<order.length;k++){
   const oldIdx=order[k],p=parts[oldIdx];
   const srcStart=oldIdx===0?0:p.startSec,srcEnd=oldIdx===parts.length-1?durTotal:p.endSec;
   const dur=Math.max(.001,srcEnd-srcStart);
   const dstStart=cursor,dstEnd=k===order.length-1?durTotal:cursor+dur;
   const shift=dstStart-srcStart;
   slices.push({oldIndex:oldIdx,newIndex:k,srcStartSec:srcStart,srcEndSec:srcEnd,dstStartSec:dstStart,dstEndSec:dstEnd,durationSec:dstEnd-dstStart,shiftSec:shift});
   const origCuts=p.cuts??(p.subParts&&p.subParts.length>1?p.subParts.slice(1).map(q=>q.startSec):[]);
   const shiftedCuts=origCuts.map(c=>c+shift).filter(c=>c>dstStart+.05&&c<dstEnd-.05);
   rawParts.push({startSec:dstStart,endSec:dstEnd,label:p.label,segmentsPerBar:p.segmentsPerBar,groups:p.groups??null,cuts:shiftedCuts,edited:true,...(p.dupGroup?{dupGroup:p.dupGroup}:{}),...link(p)});
   cursor=dstEnd;
  }
  const remapLines=(/** @type {number[]} */ lines)=>{
   if(!Array.isArray(lines)||!lines.length)return [];
   const /** @type {number[]} */ out=[];
   for(const sl of slices){
    for(const t of lines){
     if(t>=sl.srcStartSec-.001&&t<sl.srcEndSec-.001){
      const nt=r3(Math.max(0,Math.min(durTotal,t+sl.shiftSec)));
      if(!out.length||Math.abs(out[out.length-1]-nt)>.005)out.push(nt);
     }
    }
   }
   const lastOrig=lines[lines.length-1];
   if(Number.isFinite(lastOrig)&&Math.abs(lastOrig-durTotal)<=.05&&(!out.length||Math.abs(out[out.length-1]-durTotal)>.005))out.push(r3(durTotal));
   return out.sort((a,b)=>a-b);
  };
  const nextGrid=grid?{...grid,bars:remapLines(grid.bars),segments:remapLines(grid.segments)}:null;
  const nextChroma=remapChroma(slices,keyChroma,durTotal);
  const normParts=normalize(rawParts,nextGrid,durTotal);
  return {slices,parts:normParts,grid:nextGrid,keyChroma:nextChroma,durationSec:durTotal};
 }
 /* SMART-SPLICE-01: Phase-coherent, transient-aware, correlation-adaptive de-click seam splicer.
  * Delegates to __XenWaveCoreW01.smartSpliceSeam when loaded, with identical standalone fallback for unit tests. */
/**
 * @param {Float32Array[]} srcChannels
 * @param {Float32Array[]} outChannels
 * @param {number} sampleRate
 * @param {import('../ts/wave/songParts').Seam} opts
 */
 function smartSpliceSeam(srcChannels,outChannels,sampleRate,opts){
  if(globalThis.__XenWaveCoreW01?.smartSpliceSeam)return globalThis.__XenWaveCoreW01.smartSpliceSeam(srcChannels,outChannels,sampleRate,opts);
  if(!Array.isArray(srcChannels)||!srcChannels.length||!Array.isArray(outChannels)||outChannels.length!==srcChannels.length)return null;
  const sr=Math.max(1,Number(sampleRate)||44100);
  const srcLen=srcChannels[0].length,outLen=outChannels[0].length;
  const seam=Math.round(Number(opts?.seam)||0);
  const prevSrcEnd=Math.round(Number(opts?.prevSrcEnd)||0);
  const currSrcStart=Math.round(Number(opts?.currSrcStart)||0);
  const prevLen=Math.max(0,Math.min(seam,Math.round(Number(opts?.prevLen)||0)));
  const currLen=Math.max(0,Math.min(outLen-seam,Math.round(Number(opts?.currLen)||0)));
  if(prevLen<16||currLen<16||srcLen<16||opts?.targetMs===0)return null;
  const chCount=srcChannels.length,invCh=1/chCount;
  const monoSrc=(/** @type {number} */ idx)=>{if(idx<0||idx>=srcLen)return 0;let s=0;for(let c=0;c<chCount;c++)s+=srcChannels[c][idx];return s*invCh};
  const preWin=Math.max(16,Math.round(sr*.010)),headWin=Math.max(16,Math.round(sr*.005)),peakWin=Math.max(12,Math.round(sr*.004));
  let preSq=0,preCnt=0;
  const availPreB=Math.max(0,currSrcStart),availPostA=Math.max(0,srcLen-prevSrcEnd);
  if(availPreB>=Math.round(sr*.002)){
   const nPre=Math.min(preWin,availPreB);
   for(let i=1;i<=nPre;i++){const v=monoSrc(currSrcStart-i);preSq+=v*v;preCnt++}
  }else{
   const nPre=Math.min(preWin,prevLen);
   for(let i=1;i<=nPre;i++){const v=monoSrc(prevSrcEnd-i);preSq+=v*v;preCnt++}
  }
  let headSq=0,headCnt=0,headPeak=0;
  const nHead=Math.min(headWin,currLen,srcLen-currSrcStart);
  for(let i=0;i<nHead;i++){
   const v=monoSrc(currSrcStart+i);headSq+=v*v;headCnt++;
   if(i<peakWin){const av=Math.abs(v);if(av>headPeak)headPeak=av}
  }
  const rmsPre=preCnt>0?Math.sqrt(preSq/preCnt):0,rmsHead=headCnt>0?Math.sqrt(headSq/headCnt):0;
  const isTransient=headPeak>.035&&(rmsHead>Math.max(1e-4,rmsPre)*1.85||headPeak>Math.max(1e-4,rmsPre)*3.1);
  const reqMs=opts?.targetMs!=null&&Number.isFinite(Number(opts.targetMs))&&Number(opts.targetMs)>0?Math.max(2,Math.min(40,Number(opts.targetMs))):null;
  const baseMs=isTransient?Math.min(reqMs??6,6.5):(reqMs??16);
  const maxLeft=Math.min(Math.floor(prevLen/3),Math.round(sr*.032));
  const maxRight=Math.min(Math.floor(currLen/3),Math.round(sr*.032));
  const maxTotalSpan=maxLeft+maxRight;
  if(maxTotalSpan<8)return null;
  let L=Math.max(8,Math.min(Math.round(sr*baseMs/1000),maxTotalSpan));
  const minRealL=Math.max(8,Math.min(L,Math.round(sr*.005)));
  let useExtrap=false,loReal=Math.max(-maxLeft,-availPreB),hiReal=Math.min(maxRight-L,availPostA-L);
  if(loReal>hiReal){
   const maxRealLen=Math.min(maxRight,availPostA)+Math.min(maxLeft,availPreB);
   if(maxRealLen>=minRealL){L=Math.min(L,maxRealLen);loReal=Math.max(-maxLeft,-availPreB);hiReal=Math.min(maxRight-L,availPostA-L)}
   else{useExtrap=true;L=Math.max(8,Math.min(L,Math.round(sr*.008),maxTotalSpan));const wsEx=Math.max(-maxLeft,Math.min(maxRight-L,-Math.floor(L/2)));loReal=wsEx;hiReal=wsEx}
  }
  let /** @type {Float32Array[] | null} the sound continued past the end and before the start of the file */ extA=null,/** @type {Float32Array[] | null} */ extB=null;
  if(useExtrap){
   const needPostA=Math.max(0,(hiReal+L)-availPostA),needPreB=Math.max(0,-loReal-availPreB);
   const findPeriod=(/** @type {number} */ edgeIdx,/** @type {1 | -1} */ dir)=>{
    const avail=dir<0?Math.min(prevLen+availPostA,edgeIdx):Math.min(currLen+availPreB,srcLen-edgeIdx);
    const minT=Math.max(16,Math.round(sr*.002)),maxT=Math.min(Math.round(sr*.020),Math.floor(avail*.45)),corrW=Math.min(Math.round(sr*.006),Math.floor(avail*.35));
    if(maxT<=minT||corrW<16)return 0;
    let bestT=0,bestR=.55;const step=Math.max(1,Math.round(sr*.00015));
    for(let T=minT;T<=maxT;T+=step){
     let dot=0,ea=0,eb=0;
     for(let k=0;k<corrW;k++){const a=dir<0?monoSrc(edgeIdx-1-k):monoSrc(edgeIdx+k),b=dir<0?monoSrc(edgeIdx-1-k-T):monoSrc(edgeIdx+k+T);dot+=a*b;ea+=a*a;eb+=b*b}
     const den=Math.sqrt(ea*eb),r=den>1e-9?dot/den:0;if(r>bestR){bestR=r;bestT=T}
    }
    return bestT;
   };
   if(needPostA>0){
    const T=findPeriod(srcLen,-1);
    extA=srcChannels.map(ch=>{
     const buf=new Float32Array(needPostA),anchor=srcLen-1;let peak=0;
     const pkN=Math.min(srcLen,Math.round(sr*.02));for(let i=0;i<pkN;i++){const av=Math.abs(ch[anchor-i]||0);if(av>peak)peak=av}
     const lim=Math.max(peak*1.15,1e-4),canP=T>0&&anchor-T>=0,err=canP?(ch[anchor]-ch[anchor-T]):0;
     for(let k=0;k<needPostA;k++){
      const v=canP?ch[srcLen-T+(k%T)]+err*(1-(k+1)/(needPostA+1)):ch[Math.max(0,anchor-k)];
      buf[k]=v>lim?lim:v<-lim?-lim:v;
     }
     return buf;
    });
   }
   if(needPreB>0){
    const T=findPeriod(0,1);
    extB=srcChannels.map(ch=>{
     const buf=new Float32Array(needPreB);let peak=0;
     const pkN=Math.min(srcLen,Math.round(sr*.02));for(let i=0;i<pkN;i++){const av=Math.abs(ch[i]||0);if(av>peak)peak=av}
     const lim=Math.max(peak*1.15,1e-4),canP=T>0&&T<srcLen,err=canP?(ch[0]-ch[T]):0;
     for(let d=1;d<=needPreB;d++){
      const v=canP?ch[(T-(d%T))%T]+err*(1-d/(needPreB+1)):ch[Math.min(srcLen-1,d-1)];
      buf[d-1]=v>lim?lim:v<-lim?-lim:v;
     }
     return buf;
    });
   }
  }
  const sampleA=(/** @type {number} */ c,/** @type {number} */ t)=>{const idx=prevSrcEnd+t;if(idx>=0&&idx<srcLen)return srcChannels[c][idx];if(extA&&idx>=srcLen){const k=idx-srcLen;return k<extA[c].length?extA[c][k]:0}return 0};
  const sampleB=(/** @type {number} */ c,/** @type {number} */ t)=>{const idx=currSrcStart+t;if(idx>=0&&idx<srcLen)return srcChannels[c][idx];if(extB&&idx<0){const d=-idx;return d<=extB[c].length?extB[c][d-1]:0}return 0};
  const monoA=(/** @type {number} */ t)=>{let s=0;for(let c=0;c<chCount;c++)s+=sampleA(c,t);return s*invCh};
  const monoB=(/** @type {number} */ t)=>{let s=0;for(let c=0;c<chCount;c++)s+=sampleB(c,t);return s*invCh};
  const idealRaw=isTransient?(-L+Math.min(Math.floor(L*.15),Math.round(sr*.001))):-Math.floor(L/2);
  const ideal=Math.max(loReal,Math.min(hiReal,idealRaw));
  const searchRadius=useExtrap?0:Math.round(sr*(isTransient?.0015:.006));
  const searchLo=Math.max(loReal,ideal-searchRadius),searchHi=Math.min(hiReal,ideal+searchRadius);
  const searchStep=Math.max(1,Math.round(sr*.00025)),evalStride=L>160?Math.max(1,Math.floor(L/96)):1;
  let bestStart=ideal,bestScore=-Infinity,bestR=0;const maxDist=Math.max(1,searchHi-searchLo);
  const evalCand=(/** @type {number} */ ws)=>{
   let dot=0,ea=0,eb=0;
   for(let j=0;j<L;j+=evalStride){const a=monoA(ws+j),b=monoB(ws+j);dot+=a*b;ea+=a*a;eb+=b*b}
   const den=Math.sqrt(ea*eb),r=den>1e-10?dot/den:0;
   const tMid=ws+(L>>1),diffMid=Math.abs(monoA(tMid)-monoB(tMid));
   const scale=Math.sqrt((ea+eb)/Math.max(1,Math.ceil(L/evalStride)))+1e-5;
   const score=r-.18*Math.min(1.5,diffMid/scale)-.06*(Math.abs(ws-ideal)/maxDist);
   if(score>bestScore){bestScore=score;bestStart=ws;bestR=r}
  };
  evalCand(ideal);
  if(searchHi>searchLo){
   for(let ws=searchLo;ws<=searchHi;ws+=searchStep)evalCand(ws);
   if((searchHi-searchLo)%searchStep!==0)evalCand(searchHi);
  }
  if(!useExtrap&&bestR<-.35&&L>Math.round(sr*.006)){
   const tightL=Math.max(16,Math.round(sr*.006));
   const tLo=Math.max(-maxLeft,-availPreB,ideal-Math.round(sr*.008));
   const tHi=Math.min(maxRight-tightL,availPostA-tightL,ideal+Math.round(sr*.008));
   if(tLo<=tHi){
    let bestCross=Math.max(tLo,Math.min(tHi,bestStart+((L-tightL)>>1))),bestErr=Infinity;
    for(let ws=tLo;ws<=tHi;ws+=2){
     const tm=ws+(tightL>>1),da=monoA(tm)-monoB(tm);
     const sa=(monoA(tm+1)-monoA(tm-1))-(monoB(tm+1)-monoB(tm-1));
     const err=Math.abs(da)+.35*Math.abs(sa);
     if(err<bestErr){bestErr=err;bestCross=ws}
    }
    L=tightL;bestStart=bestCross;
   }
  }
  let dotAll=0,eaAll=0,ebAll=0;
  for(let c=0;c<chCount;c++)for(let j=0;j<L;j++){const a=sampleA(c,bestStart+j),b=sampleB(c,bestStart+j);dotAll+=a*b;eaAll+=a*a;ebAll+=b*b}
  const denAll=Math.sqrt(eaAll*ebAll),rExact=denAll>1e-10?Math.max(-1,Math.min(1,dotAll/denAll)):0;
  const rEff=Math.max(-.25,Math.min(1,rExact)),winEnd=bestStart+L;
  for(let c=0;c<chCount;c++){
   const out=outChannels[c];
   if(bestStart>0)for(let t=0;t<bestStart;t++)out[seam+t]=sampleA(c,t);
   if(winEnd<0)for(let t=winEnd;t<0;t++)out[seam+t]=sampleB(c,t);
   for(let j=0;j<L;j++){
    const p=(j+1)/(L+1),u=.5-.5*Math.cos(Math.PI*p),a=1-u,b=u;
    const denom=Math.sqrt(Math.max(.35,a*a+b*b+2*rEff*a*b));
    const gA=a/denom,gB=b/denom,t=bestStart+j;
    let y=gA*sampleA(c,t)+gB*sampleB(c,t);
    if(!Number.isFinite(y))y=0;
    out[seam+t]=y;
   }
  }
  return {winStart:bestStart,length:L,r:rExact,isTransient,usedExtrapolation:useExtrap};
 }
/**
 * @param {Float32Array[]} channels
 * @param {number} sampleRate
 * @param {import('../ts/wave/songParts').PartSlice[]} slices
 * @param {number | null} [crossfadeMs] 0 = hard cuts, null = chosen by the material
 */
 function rearrangeAudio(channels,sampleRate,slices,crossfadeMs=null){
  if(!Array.isArray(channels)||!channels.length||!Array.isArray(slices)||!slices.length)return null;
  const totalFrames=channels[0].length,sr=Math.max(1,Number(sampleRate)||44100);
  const frameSlices=[];
  let dstCursor=0;
  for(let k=0;k<slices.length;k++){
   const sl=slices[k];
   const s0=Math.max(0,Math.min(totalFrames,Math.round(sl.srcStartSec*sr)));
   const s1=Math.max(s0,Math.min(totalFrames,Math.round(sl.srcEndSec*sr)));
   let len=s1-s0;
   if(k===slices.length-1)len=Math.max(0,totalFrames-dstCursor);
   else if(dstCursor+len>totalFrames)len=Math.max(0,totalFrames-dstCursor);
   frameSlices.push({oldIndex:sl.oldIndex,srcStart:s0,srcEnd:Math.min(totalFrames,s0+len),dstStart:dstCursor,length:len});
   dstCursor+=len;
  }
  const nextChannels=channels.map(ch=>{
   const out=new Float32Array(totalFrames);
   for(const fs of frameSlices){
    if(fs.length>0){
     const avail=Math.min(fs.length,ch.length-fs.srcStart);
     if(avail>0)out.set(ch.subarray(fs.srcStart,fs.srcStart+avail),fs.dstStart);
    }
   }
   return out;
  });
  if(crossfadeMs!==0){
   for(let k=1;k<frameSlices.length;k++){
    const prev=frameSlices[k-1],curr=frameSlices[k];
    if(curr.srcStart===prev.srcEnd)continue;
    smartSpliceSeam(channels,nextChannels,sr,{
     seam:curr.dstStart,
     prevSrcEnd:prev.srcEnd,
     prevLen:prev.length,
     currSrcStart:curr.srcStart,
     currLen:curr.length,
     targetMs:crossfadeMs
    });
   }
  }
  return {channels:nextChannels,frames:totalFrames,slices:frameSlices};
 }
 /* SONG-PARTS-DUP-DEL-01: duplicate or delete a single Song Part (audio + parts + grid + chroma).
    Exact copies created by Duplicate share a dupGroup so both original and every clone display '*' (e.g. A2* / A2*),
    distinct from song-analysis repetition numbers (A1, A2). Removing clones until 1 remains clears '*' automatically. */
/**
 * @param {import('../ts/wave/songParts').PartSlice[]} slices
 * @param {import('../ts/wave/songParts').ChromaTimeline | null} keyChroma
 * @param {number} nextTotal
 * @returns {import('../ts/wave/songParts').ChromaTimeline | null}
 */
 function remapChroma(slices,keyChroma,nextTotal){
  let nextChroma=keyChroma;
  if(keyChroma?.v?.length&&keyChroma.hopSec>0){
   const hop=keyChroma.hopSec,srcBins=Math.floor(keyChroma.v.length/12);
   const dstBins=Math.max(1,Math.ceil(nextTotal/hop)),outV=new Array(dstBins*12).fill(0),/** @type {(number | null)[]} */ cents=[];
   for(let b=0;b<dstBins;b++){
    // A partial last bin must sample inside the edit, even after a reorder.
    const t=(b*hop+Math.min((b+1)*hop,nextTotal))/2;
    const sl=slices.find(s=>t>=s.dstStartSec&&t<s.dstEndSec)??slices[slices.length-1];
    const srcT=sl.srcStartSec+(t-sl.dstStartSec);
    const sb=Math.max(0,Math.min(srcBins-1,Math.floor(srcT/hop)));
    if(keyChroma.cents)cents.push(keyChroma.cents[sb]??null);
    for(let q=0;q<12;q++)outV[b*12+q]=keyChroma.v[sb*12+q];
   }
   nextChroma={...keyChroma,v:outV,...(keyChroma.cents?{cents}:{})};
  }
  return nextChroma;
 }
/**
 * Bar lines, counts and chroma move with their audio.
 * @param {import('../ts/wave/songParts').PartSlice[]} slices
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {import('../ts/wave/songParts').ChromaTimeline | null} keyChroma
 * @param {number} nextTotal
 */
 function remapTimeline(slices,grid,keyChroma,nextTotal){
  const r3=(/** @type {number} */ t)=>Math.round(t*1000)/1000;
  const remapLines=(/** @type {number[]} */ lines)=>{
   if(!Array.isArray(lines)||!lines.length)return [];
   const /** @type {number[]} */ out=[];
   for(const sl of slices){
    for(const t of lines){
     if(t>=sl.srcStartSec-.001&&t<sl.srcEndSec-.001){
      const nt=r3(Math.max(0,Math.min(nextTotal,t+sl.shiftSec)));
      if(!out.length||Math.abs(out[out.length-1]-nt)>.005)out.push(nt);
     }
    }
   }
   if(out.length&&Math.abs(out[out.length-1]-nextTotal)>.005)out.push(r3(nextTotal));
   return out.sort((a,b)=>a-b);
  };
  const nextGrid=grid?{...grid,bars:remapLines(grid.bars),segments:remapLines(grid.segments)}:null;
  const nextChroma=remapChroma(slices,keyChroma,nextTotal);
  return {grid:nextGrid,keyChroma:nextChroma};
 }
 let __dupSerial=0;
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} index
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @param {import('../ts/wave/songParts').ChromaTimeline | null} [keyChroma]
 * @returns {import('../ts/wave/songParts').DuplicatePlan | null}
 */
 function duplicatePartPlan(parts,index,grid,total,keyChroma=null){
  if(!Array.isArray(parts)||!parts.length||!Number.isInteger(index)||index<0||index>=parts.length)return null;
  const durTotal=Number.isFinite(Number(total))&&Number(total)>0?Number(total):(parts[parts.length-1]?.endSec||0);
  const src=parts[index];
  const srcStart=index===0?0:src.startSec,srcEnd=index===parts.length-1?durTotal:src.endSec;
  const dur=Math.max(.001,srcEnd-srcStart),nextTotal=durTotal+dur;
  const dupGroup=src.dupGroup||('dup-'+Date.now().toString(36)+'-'+(++__dupSerial)+'-'+Math.random().toString(36).slice(2,6));
  const /** @type {import('../ts/wave/songParts').PartSlice[]} */ slices=[],/** @type {import('../ts/wave/songParts').PartDraft[]} */ rawParts=[];
  const cutsOf=(/** @type {import('../ts/wave/songParts').ShownPart} */ p)=>p.cuts??(p.subParts&&p.subParts.length>1?p.subParts.slice(1).map(q=>q.startSec):[]);
  let cursor=0;
  for(let k=0;k<parts.length;k++){
   const p=parts[k];
   const s0=k===0?0:p.startSec,s1=k===parts.length-1?durTotal:p.endSec,d=Math.max(.001,s1-s0);
   const dst0=cursor,dst1=cursor+d,shift=dst0-s0;
   const grp=k===index?dupGroup:(p.dupGroup||null);
   slices.push({oldIndex:k,srcStartSec:s0,srcEndSec:s1,dstStartSec:dst0,dstEndSec:dst1,durationSec:d,shiftSec:shift});
   rawParts.push({startSec:dst0,endSec:dst1,label:p.label,segmentsPerBar:p.segmentsPerBar,groups:p.groups??null,
    cuts:cutsOf(p).map(c=>c+shift).filter(c=>c>dst0+.05&&c<dst1-.05),edited:true,...(grp?{dupGroup:grp}:{}),...link(p)});
   cursor=dst1;
   if(k===index){
    const cDst0=cursor,cDst1=cursor+d,cShift=cDst0-s0;
    slices.push({oldIndex:k,srcStartSec:s0,srcEndSec:s1,dstStartSec:cDst0,dstEndSec:cDst1,durationSec:d,shiftSec:cShift,isClone:true});
    rawParts.push({startSec:cDst0,endSec:cDst1,label:p.label,segmentsPerBar:p.segmentsPerBar,groups:p.groups??null,
     cuts:cutsOf(p).map(c=>c+cShift).filter(c=>c>cDst0+.05&&c<cDst1-.05),edited:true,dupGroup,...link({relation:p.relation})});// the copy is no reference of its own
    cursor=cDst1;
   }
  }
  if(rawParts.length)rawParts[rawParts.length-1].endSec=nextTotal;
  const {grid:nextGrid,keyChroma:nextChroma}=remapTimeline(slices,grid,keyChroma,nextTotal);
  const normParts=normalize(rawParts,nextGrid,nextTotal);
  return {slices,parts:normParts,grid:nextGrid,keyChroma:nextChroma,durationSec:nextTotal,insertedIndex:index+1,dupGroup,srcStartSec:srcStart,srcEndSec:srcEnd};
 }
/**
 * @param {Float32Array[]} channels
 * @param {number} sampleRate
 * @param {Partial<import('../ts/wave/songParts').DuplicatePlan & import('../ts/wave/songParts').ShownPart>} part plan or part: the stretch to repeat
 * @param {number} totalSec
 * @param {number | null} [crossfadeMs] 0 = hard cuts, null = chosen by the material
 */
 function duplicatePartAudio(channels,sampleRate,part,totalSec,crossfadeMs=null){
  if(!Array.isArray(channels)||!channels.length||!part)return null;
  const totalFrames=channels[0].length,sr=Math.max(1,Number(sampleRate)||44100);
  const sSec=Number(part.srcStartSec??part.startSec),eSec=Number(part.srcEndSec??part.endSec);
  if(!Number.isFinite(sSec)||!Number.isFinite(eSec))return null;
  const s0=Math.max(0,Math.min(totalFrames,Math.round(sSec*sr)));
  const s1=Math.max(s0,Math.min(totalFrames,Math.round(eSec*sr)));
  const segLen=s1-s0;
  if(segLen<=0)return null;
  const nextFrames=totalFrames+segLen;
  const nextChannels=channels.map(ch=>{
   const out=new Float32Array(nextFrames);
   if(s1>0)out.set(ch.subarray(0,s1),0);
   out.set(ch.subarray(s0,s1),s1);
   if(s1<totalFrames)out.set(ch.subarray(s1,totalFrames),s1+segLen);
   return out;
  });
  // Only seam 1 (s1 meeting s0) is non-contiguous; seam 2 (s1+segLen) continues naturally from ch[s1-1] to ch[s1].
  if(crossfadeMs!==0){
   smartSpliceSeam(channels,nextChannels,sr,{
    seam:s1,
    prevSrcEnd:s1,
    prevLen:s1,
    currSrcStart:s0,
    currLen:segLen,
    targetMs:crossfadeMs
   });
  }
  return {channels:nextChannels,frames:nextFrames,insertedStart:s1,insertedEnd:s1+segLen};
 }
/**
 * @param {import('../ts/wave/songParts').ShownPart[]} parts
 * @param {number} index
 * @param {import('../ts/wave/songParts').SongGrid | null | undefined} grid
 * @param {number} total
 * @param {import('../ts/wave/songParts').ChromaTimeline | null} [keyChroma]
 * @returns {import('../ts/wave/songParts').DeletePlan | null}
 */
 function deletePartPlan(parts,index,grid,total,keyChroma=null){
  if(!Array.isArray(parts)||parts.length<2||!Number.isInteger(index)||index<0||index>=parts.length)return null;
  const durTotal=Number.isFinite(Number(total))&&Number(total)>0?Number(total):(parts[parts.length-1]?.endSec||0);
  const rem=parts[index];
  const remStart=index===0?0:rem.startSec,remEnd=index===parts.length-1?durTotal:rem.endSec;
  const remDur=Math.max(.001,remEnd-remStart),nextTotal=Math.max(.05,durTotal-remDur);
  const /** @type {import('../ts/wave/songParts').PartSlice[]} */ slices=[],/** @type {import('../ts/wave/songParts').PartDraft[]} */ rawParts=[];
  const cutsOf=(/** @type {import('../ts/wave/songParts').ShownPart} */ p)=>p.cuts??(p.subParts&&p.subParts.length>1?p.subParts.slice(1).map(q=>q.startSec):[]);
  let cursor=0;
  for(let k=0;k<parts.length;k++){
   if(k===index)continue;
   const p=parts[k];
   const s0=k===0?0:p.startSec,s1=k===parts.length-1?durTotal:p.endSec,d=Math.max(.001,s1-s0);
   const dst0=cursor,dst1=cursor+d,shift=dst0-s0;
   slices.push({oldIndex:k,srcStartSec:s0,srcEndSec:s1,dstStartSec:dst0,dstEndSec:dst1,durationSec:d,shiftSec:shift});
   rawParts.push({startSec:dst0,endSec:dst1,label:p.label,segmentsPerBar:p.segmentsPerBar,groups:p.groups??null,
    cuts:cutsOf(p).map(c=>c+shift).filter(c=>c>dst0+.05&&c<dst1-.05),edited:true,...(p.dupGroup?{dupGroup:p.dupGroup}:{}),...link(p)});
   cursor=dst1;
  }
  if(!rawParts.length)return null;
  rawParts[0].startSec=0;
  rawParts[rawParts.length-1].endSec=nextTotal;
  const {grid:nextGrid,keyChroma:nextChroma}=remapTimeline(slices,grid,keyChroma,nextTotal);
  const normParts=normalize(rawParts,nextGrid,nextTotal);
  return {slices,parts:normParts,grid:nextGrid,keyChroma:nextChroma,durationSec:nextTotal,focusIndex:Math.min(index,normParts.length-1),remStartSec:remStart,remEndSec:remEnd};
 }
/**
 * @param {Float32Array[]} channels
 * @param {number} sampleRate
 * @param {Partial<import('../ts/wave/songParts').DeletePlan & import('../ts/wave/songParts').ShownPart>} part plan or part: the stretch to remove
 * @param {number} totalSec
 * @param {number | null} [crossfadeMs] 0 = hard cuts, null = chosen by the material
 */
 function deletePartAudio(channels,sampleRate,part,totalSec,crossfadeMs=null){
  if(!Array.isArray(channels)||!channels.length||!part)return null;
  const totalFrames=channels[0].length,sr=Math.max(1,Number(sampleRate)||44100);
  const sSec=Number(part.remStartSec??part.startSec),eSec=Number(part.remEndSec??part.endSec);
  if(!Number.isFinite(sSec)||!Number.isFinite(eSec))return null;
  const s0=Math.max(0,Math.min(totalFrames,Math.round(sSec*sr)));
  const s1=Math.max(s0,Math.min(totalFrames,Math.round(eSec*sr)));
  const segLen=s1-s0,nextFrames=totalFrames-segLen;
  if(segLen<=0||nextFrames<64)return null;
  const nextChannels=channels.map(ch=>{
   const out=new Float32Array(nextFrames);
   if(s0>0)out.set(ch.subarray(0,s0),0);
   if(s1<totalFrames)out.set(ch.subarray(s1,totalFrames),s0);
   return out;
  });
  if(crossfadeMs!==0&&s0>0&&s1<totalFrames){
   smartSpliceSeam(channels,nextChannels,sr,{
    seam:s0,
    prevSrcEnd:s0,
    prevLen:s0,
    currSrcStart:s1,
    currLen:totalFrames-s1,
    targetMs:crossfadeMs
   });
  }
  return {channels:nextChannels,frames:nextFrames,seamFrame:s0};
 }
 return Object.freeze({snapTime,snapRange,moveBoundary,split,merge,setLabel,addCut,subdivideEven,subdivideEvery,setCuts,moveCut,removeCut,clearCuts,shade,nextLetter,normalize,colorOf,keyOf,load,save,clear,kinds,setKind,decorate,displayName,plainName,sectionName,markedTag,unsure,relationText,setReading,tagParts,unitForRange,subLetter,OCC_COLORS:OCC,loadResult,saveResult,clearResult,tonalList,tonalFor,saveTonal,clearTonal,current,snapMode,setSnapMode,reorderIndices,reorderZone,rearrangePlan,rearrangeAudio,duplicatePartPlan,duplicatePartAudio,deletePartPlan,deletePartAudio,smartSpliceSeam,
  subscribe:(/** @type {(what: string | null) => void} */ f)=>(listeners.add(f),()=>listeners.delete(f))});
}
const __xenSongPartsEdit=__xenSongPartsEditFactory(typeof localStorage!=='undefined'?localStorage:null);
