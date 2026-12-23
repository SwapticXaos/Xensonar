/**
 * Multitrack Room — Main Workspace Component & Export
 *
 * Part 2 of js-020b-xen-room-multitrack (continues 032-xen-room-multitrack-dsp.js).
 * Renders the XenMultitrackRoom timeline, transport, inspector, and room registration.
 */
/* ---------- room component ---------- */
function XenMultitrackRoom(){
 useStyle();
 const bridge=__xenMultitrackBridge.current;
 const [project,setProject]=P.useState(null),[sel,setSel]=P.useState(null),[trackSel,setTrackSel]=P.useState(null);
 const [libRev,setLibRev]=P.useState(0),[audioRev,setAudioRev]=P.useState(0),[pick,setPick]=P.useState(''),[cursor,setCursor]=P.useState(0),[playing,setPlaying]=P.useState(false);
 /* MT-FOLLOW-01: the view follows the playhead page by page (remembered per browser) */
 const [follow,setFollow]=P.useState(()=>{try{return localStorage.getItem('xensonar.multitrack.follow')!=='0'}catch{return true}}),followRef=P.useRef(true);followRef.current=follow;
 const [status,setStatus]=P.useState(''),[say,setSay]=P.useState(''),[listView,setListView]=P.useState(()=>{try{return localStorage.getItem('xensonar.mt.listview')==='1'}catch{return false}}),[menu,setMenu]=P.useState(null),[dropTrack,setDropTrack]=P.useState(null);
 /* ROOM4-10: multi-selection (group = every selected clip id, empty = single selection by `sel`), metronome (UI preference only), rubber band */
 const [group,setGroup]=P.useState([]),[band,setBand]=P.useState(null),[eqOpen,setEqOpen]=P.useState(null),[eqWide,setEqWide]=P.useState(()=>{try{return localStorage.getItem('xensonar.mt.eqwide')!=='0'}catch{return true}}),[autoLane,setAutoLane]=P.useState(null);
 const autoDrag=P.useRef(null);
 /* ROOM4-14 recording state (hooks live up here, before the early return that waits for the project) */
 const [recording,setRecording]=P.useState(false),[inputs,setInputs]=P.useState([]);
 const [recDevice,setRecDevice]=P.useState(()=>{try{return localStorage.getItem('xensonar.mt.recdev')||''}catch{return ''}}),[recLat,setRecLat]=P.useState(()=>{try{const v=localStorage.getItem('xensonar.mt.reclat');return v==null?null:Number(v)}catch{return null}});
 const recRef=P.useRef(null),recFinishRef=P.useRef(null),trackMeters=P.useRef(new Map()),meterFall=P.useRef(new Map()),peakRef=P.useRef(null),peakHold=P.useRef(0),inMeterRef=P.useRef(null);
 const [metro,setMetro]=P.useState(()=>{try{return localStorage.getItem('xensonar.mt.metro')==='1'}catch{return false}}),[countIn,setCountIn]=P.useState(()=>{try{return localStorage.getItem('xensonar.mt.countin')==='1'}catch{return false}});
 engine.metro=metro;engine.countIn=countIn;
 const toggleMetro=()=>{const v=!metro;setMetro(v);try{localStorage.setItem('xensonar.mt.metro',v?'1':'0')}catch{}announce(v?'Metronome on':'Metronome off')};
 const toggleCountIn=()=>{const v=!countIn;setCountIn(v);try{localStorage.setItem('xensonar.mt.countin',v?'1':'0')}catch{}announce(v?'Count-in on':'Count-in off')};
 const inGroup=id=>group.length>1&&group.includes(id);const selIds=()=>group.length>1?group.filter(id=>findClip(id)):(sel?[sel]:[]);
 const [exportFormat,setExportFormat]=P.useState(()=>{try{const v=localStorage.getItem('xensonar.mt.exportfmt');return ['pcm16','pcm24','float32'].includes(v)?v:'pcm16'}catch{return 'pcm16'}}),[exportFinish,setExportFinish]=P.useState(()=>{try{const v=localStorage.getItem('xensonar.mt.exportfinish');return ['','lufs-14','lufs-16','lufs-23'].includes(v)?v:''}catch{return ''}}),[busy,setBusy]=P.useState(false);
 const rootRef=P.useRef(null),keyRef=P.useRef(null),hist=P.useRef({past:[],future:[]}),saveTimer=P.useRef(null),phRef=P.useRef(null),meterRef=P.useRef(null),rafRef=P.useRef(0),meterCleanupRef=P.useRef(null),drag=P.useRef(null),projectRef=P.useRef(null),libRef=P.useRef(new Map());
 projectRef.current=project;
 const scrollRef=P.useRef(null),railRef=P.useRef(null),thumbRef=P.useRef(null),hrailRef=P.useRef(null),hthumbRef=P.useRef(null),rulerRef=P.useRef(null),totalRef=P.useRef(64),songEndRef=P.useRef(0),playFromRef=P.useRef(0),railDrag=P.useRef(null),pendingScroll=P.useRef(null),consumeRef=P.useRef(null),importRef=P.useRef(null),inboxWaiting=P.useRef(false);
 /* One overview bar per axis (Melodic Loop model, shared __xenViewportRail math): the bar IS the scrollbar
    and the zoom. Native scrollbars are hidden; wheel and trackpad scrolling still work and move the bars. */
 const viewGeo=()=>{const el=scrollRef.current,rr=rulerRef.current?.offsetHeight??29;return {el,uh:Math.max(20,(el?.clientHeight??300)-rr),uw:Math.max(40,(el?.clientWidth??800)-240)}};
 const vView=()=>{const p=projectRef.current,{el,uh}=viewGeo(),n=Math.max(1,p.tracks.length),h=p.trackHeight,vis=Math.min(n,uh/h);return {start:Math.min(Math.max(0,n-vis),(el?.scrollTop??0)/h),visible:vis,total:n,minVisible:Math.min(1,n)}};
 const hView=()=>{const p=projectRef.current,{el,uw}=viewGeo(),T=Math.max(1,totalRef.current),vis=Math.min(T,uw/p.zoom);return {start:Math.min(Math.max(0,T-vis),(el?.scrollLeft??0)/p.zoom),visible:vis,total:T,minVisible:Math.min(1,T)}};
 const setThumb=(th,v,x)=>{if(!th)return;const a=v.start/v.total*100,b=Math.min(100-a,v.visible/v.total*100);if(x){th.style.left=a+'%';th.style.width=b+'%'}else{th.style.top=a+'%';th.style.height=b+'%'}};
 const updateRail=()=>{if(!projectRef.current)return;setThumb(thumbRef.current,vView(),false);setThumb(hthumbRef.current,hView(),true)};
 P.useLayoutEffect(()=>{const el=scrollRef.current,ps=pendingScroll.current;if(el&&ps){if(ps.top!=null)el.scrollTop=ps.top;if(ps.left!=null)el.scrollLeft=ps.left;pendingScroll.current=null}updateRail()});
 P.useEffect(()=>{if(project)consumeRef.current?.()},[!!project]);
 const announce=t=>{setSay('');setTimeout(()=>setSay(t),20)};
 P.useEffect(()=>{let live=true;loadProject().then(raw=>{if(!live)return;
  const result=sanitize(raw,bridge?.getLiveBpm?.()),returned=__XenMultitrackRoundTrip.takeReceipt();
  pushEq(result);setProject(result);if(returned){const source=result.tracks.find(t=>t.id===returned.trackId)?.clips.find(c=>c.id===returned.clipId);
   if(source?.materialId===returned.newMaterialId){hist.current.past.push(returned.before);hist.current.future=[];setSel(returned.clipId);setTrackSel(returned.trackId);setCursor(returned.startBeat);setStatus('Returned from WAV Editor · originating clip updated · Undo available.');}}
  else{const error=__XenMultitrackRoundTrip.takeError();if(error)setStatus(error)}
 }).catch(()=>{if(live){setProject(blankProject(bridge?.getLiveBpm?.()));setStatus('Browser storage unavailable: this arrangement will not be kept after reload.')}});
  const off=typeof mV==='function'?mV(()=>{setLibRev(v=>v+1);if(inboxWaiting.current){inboxWaiting.current=false;consumeRef.current?.()}}):null;const onAudio=()=>setAudioRev(v=>v+1);audioListeners.add(onAudio);
  const keys=e=>{const t=e.target;if(t!==document.body&&!rootRef.current?.contains(t))return;keyRef.current?.(e)};document.addEventListener('keydown',keys);
  const inbox=()=>consumeRef.current?.();window.addEventListener('xensonar:multitrack-inbox',inbox);const resize=()=>updateRail();window.addEventListener('resize',resize);
   return()=>{live=false;off?.();audioListeners.delete(onAudio);releaseDecoded();document.removeEventListener('keydown',keys);window.removeEventListener('xensonar:multitrack-inbox',inbox);window.removeEventListener('resize',resize);engine.stop();recFinishRef.current?.(true);/* a running recording is kept: it arrives on a new track the next time the room opens */cancelAnimationFrame(rafRef.current);if(drag.current?.raf)cancelAnimationFrame(drag.current.raf);if(autoDrag.current?.raf)cancelAnimationFrame(autoDrag.current.raf);if(railDrag.current?.raf)cancelAnimationFrame(railDrag.current.raf);meterCleanupRef.current?.();clearTimeout(saveTimer.current);const p=projectRef.current;if(p)saveProject(p).catch(()=>{})}},[]);
 const lib=P.useMemo(()=>materials(),[libRev]);const libMap=P.useMemo(()=>new Map(lib.map(e=>[e.id,e])),[lib]);libRef.current=libMap;
 P.useEffect(()=>{if(!pick&&lib[0])setPick(lib[0].id)},[lib,pick]);
 // Cold preparation: decode what the arrangement uses (once per material) for waveforms and instant play.
 P.useEffect(()=>{if(!project?.tracks)return;for(const t of project.tracks)for(const c of t.clips){const e=libMap.get(c.materialId);if(e)requestAudio(e)}},[project?.tracks,libMap]);
 /* ROOM4-07: granular variants are rendered once the hand rests (not on every drag step); a finished variant re-plans its playing voices. */
 P.useEffect(()=>{if(!project?.tracks)return;const id=setTimeout(()=>prepareVariants(projectRef.current||project,libRef.current,false),320);return()=>clearTimeout(id)},[project?.tracks,project?.bpm,libMap,audioRev]);
 P.useEffect(()=>{const f=()=>{if(engine.playing&&engine.project)engine.update(engine.project,engine.lib)};variantListeners.add(f);return()=>variantListeners.delete(f)},[]);
 const persist=next=>{clearTimeout(saveTimer.current);saveTimer.current=setTimeout(()=>saveProject(next).catch(()=>setStatus('Saving failed; keep this tab open and export a mixdown.')),600)};
 /* MT-PROJECTS: switching projects. The working project is put away first (unless it is untouched); if that fails nothing changes. */
 const [projRev,setProjRev]=P.useState(0);
 const projectActions=(()=>{const untouched=p=>!p.tracks.some(t=>t.clips.length)&&(p.name||'')==='Untitled Arrangement';
  const switchTo=async(next,label)=>{const cur=projectRef.current;clearTimeout(saveTimer.current);
   try{if(cur&&!untouched(cur))await archivePut(cur)}catch{setStatus('The current project could not be put away; nothing was changed.');return false}
   stopPlayback();hist.current={past:[],future:[]};setSel(null);setTrackSel(null);setCursor(0);pushEq(next);setProject(next);projectRef.current=next;
   try{await saveProject(next)}catch{setStatus('Saving failed; keep this tab open and export a mixdown.')}setProjRev(v=>v+1);announce(label);setStatus(label);return true};
  return{refresh:()=>setProjRev(v=>v+1),
   create:async()=>{await switchTo(blankProject(bridge?.getLiveBpm?.()),'New project started; the previous one is in Projects.')},
   open:async key=>{let raw;try{raw=await archiveGet(key)}catch{raw=null}if(!raw){setStatus('That project could not be read.');return}const next=sanitize(raw,null);if(await switchTo(next,'Opened: '+next.name)){try{await archiveDelete(key)}catch{}}},
   copy:async key=>{try{const raw=await archiveGet(key);if(raw)await archivePut({...raw,name:String(raw.name||'Untitled').slice(0,92)+' (copy)'});setStatus('Copied.')}catch{setStatus('Copy failed.')}},
   copyCurrent:async()=>{const cur=projectRef.current;try{await archivePut({...cur,name:String(cur.name||'Untitled').slice(0,92)+' (copy)'});setProjRev(v=>v+1);setStatus('A copy of the working project was saved in Projects.')}catch{setStatus('Copy failed.')}},
   rename:async(key,old)=>{const v=window.prompt('Project name:',old);if(v===null)return;const name=String(v).trim().slice(0,100);if(!name)return;try{const raw=await archiveGet(key);if(raw)await archivePut({...raw,name},key)}catch{setStatus('Rename failed.')}},
   remove:async(key,name)=>{if(!window.confirm('Delete the project "'+name+'"? Your audio material in the library is not touched.'))return;try{await archiveDelete(key);setStatus('Project deleted.')}catch{setStatus('Delete failed.')}}}})();
 /* ROOM4-11: project <-> shared EQ state. pushEq: project -> live EQ (identity compare, so an unchanged curve costs nothing). The subscription below writes edits back (debounced). */
 const eqSeen=P.useRef(new Map());
 const eqFlatCurve=()=>({a:Array(360).fill(0),b:Array(360).fill(0),morph:0,enabled:true,manualCenters:[]});
 const pushEq=p=>{const seen=eqSeen.current;for(const t of p.tracks){const key=eqKey(t.id);if(t.eq){if(seen.get(key+'p')!==t.eq){__XenEQ.set(key,t.eq);seen.set(key+'p',t.eq);seen.set(key,__XenEQ.get(key))}}else if(seen.get(key+'p')){__XenEQ.set(key,eqFlatCurve());seen.delete(key+'p');seen.set(key,__XenEQ.get(key))}}};
 const keepEq=(target,cur)=>({...target,tracks:target.tracks.map(t=>{const c=cur.tracks.find(x=>x.id===t.id);if(!c)return t;const n={...t};if(c.eq)n.eq=c.eq;else delete n.eq;return n})});// EQ edits are not history steps: undoing something else must not roll them back
 const apply=(next,label)=>{pushEq(next);setProject(next);projectRef.current=next;if(engine.update(next,libRef.current)){const b=engine.restartBeat??engine.position()??cursor;engine.restartBeat=null;void play(b,next)}persist(next);if(label)announce(label)};
 const commit=(next,label)=>{const prev=projectRef.current;if(prev){hist.current.past.push(prev);if(hist.current.past.length>100)hist.current.past.shift();hist.current.future=[]}apply(next,label)};
 const undo=()=>{const h=hist.current;if(!h.past.length)return;h.future.push(projectRef.current);apply(keepEq(h.past.pop(),projectRef.current),'Undo')};
 const redo=()=>{const h=hist.current;if(!h.future.length)return;h.past.push(projectRef.current);apply(keepEq(h.future.pop(),projectRef.current),'Redo')};
 P.useEffect(()=>{let timer=null;const sync=()=>{timer=null;const p=projectRef.current;if(!p)return;let changed=false;const seen=eqSeen.current;
  const tracks=p.tracks.map(t=>{const key=eqKey(t.id),cfg=__XenEQ.get(key);if(cfg===seen.get(key))return t;seen.set(key,cfg);const e=eqFlat(cfg)?undefined:eqPick(cfg);if(!e&&!t.eq)return t;changed=true;seen.set(key+'p',e);const nt={...t};if(e)nt.eq=e;else delete nt.eq;return nt});
  if(changed){const next={...p,tracks};setProject(next);projectRef.current=next;persist(next)}};
  const off=__XenEQ.subscribe(()=>{clearTimeout(timer);timer=setTimeout(sync,250)});return()=>{off();clearTimeout(timer)}},[]);
 /* Inbox: every Send to Multitrack lands on a new track below the existing ones (an empty last track is reused). */
 consumeRef.current=async()=>{let items;try{items=await __XenMultitrackInbox.take()}catch{return}if(!items?.length)return;
  let p=projectRef.current;if(!p){for(const it of items)__XenMultitrackInbox.add(it,{quiet:true}).catch(()=>{});return}
  const lib=new Map(materials().map(e=>[e.id,e])),names=[],later=[];
  for(const it of items){const e=lib.get(it.materialId);if(!e){if((it.tries||0)<40)later.push({...it,tries:(it.tries||0)+1});continue}requestAudio(e);
   const last=p.tracks[p.tracks.length-1],reuse=!!last&&!last.clips.length;
   const fit=it.fit==='tempo'?'tempo':it.sourceBpm>0?'bpm':'natural',base={fit,sourceBpm:fit==='bpm'?it.sourceBpm:undefined},cycle=cycleBeats(e,base,p.bpm);
   const inBeat=fit==='bpm'?Math.max(0,num(it.offsetSec,0)*it.sourceBpm/60):0;
   const clip={id:uid('clip'),materialId:e.id,startBeat:Math.max(0,num(it.startBeat,0)),inBeat,lenBeats:Math.max(1/16,cycle-inBeat),gain:1,fadeIn:0,fadeOut:0,muted:false,...base,...(it.synth?{synth:it.synth,warp:'synth'}:{}),...(sanitizeSongParts(it.songParts)?{songParts:sanitizeSongParts(it.songParts)}:{})};
   const label=String(it.name||e.name||'Audio').slice(0,60),t={...(reuse?last:blankTrack(p.tracks.length)),name:label,clips:[clip]};
   p={...p,tracks:reuse?p.tracks.map(x=>x.id===last.id?t:x):[...p.tracks,t]};
   names.push(label+(it.sourceBpm>0?' · '+it.sourceBpm+' BPM'+(it.tempoSource==='detected'?' (detected, beat-aligned)':''):' · original speed'))}
  /* Material not in the library yet: put it back quietly; the next library change retries (no event loop). */
  inboxWaiting.current=later.length>0;for(const it of later)await __XenMultitrackInbox.add(it,{quiet:true}).catch(()=>{});
  if(names.length){commit(p,names.length+' new track(s) arrived');setStatus('Arrived on new tracks: '+names.join(' | '))}};
 const importFiles=async files=>{const list=[...(files||[])].filter(f=>f&&f.size);if(!list.length)return;setBusy(true);
  try{for(let i=0;i<list.length;i++){setStatus('Importing '+(i+1)+'/'+list.length+': '+list[i].name+' (tempo detection) …');await __XenMultitrackInbox.sendBlob({blob:list[i],name:list[i].name,origin:'multitrack-import'})}}
  catch(e){setStatus('Import failed: '+(e?.message||e))}finally{setBusy(false)}};
 /* View changes (track height, zoom) are not edits: no undo entry, no audio re-sync, saved at rest. */
 const applyView=(next,label)=>{setProject(next);projectRef.current=next;persist(next);if(label)announce(label)};
 const applyAxis=(axis,v)=>{const p=projectRef.current,{el,uh,uw}=viewGeo();if(!el||!p)return;
  if(axis==='x'){const T=Math.max(1,totalRef.current),vis=clamp(v.visible,Math.min(1,T),T),z=uw/vis,left=v.start*z;
   if(Math.abs(z-p.zoom)>1e-6*z){pendingScroll.current={left};applyView({...p,zoom:z})}else{el.scrollLeft=left;updateRail()}return}
  const n=Math.max(1,p.tracks.length),vis=clamp(v.visible,Math.min(1,n),n),h=uh/vis,top=v.start*h;
  if(Math.abs(h-p.trackHeight)>1e-6*h){pendingScroll.current={top};applyView({...p,trackHeight:h})}else{el.scrollTop=top;updateRail()}};
 const railDown=(e,axis,mode)=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();const r=(axis==='x'?hrailRef:railRef).current,rect=r.getBoundingClientRect(),c=axis==='x'?e.clientX:e.clientY;let view=axis==='x'?hView():vView();
  /* MT-NAV-SEEK: while the arrangement plays, a click in the timeline navigator also moves the play position there and keeps playing from that point (like the overview of the Wave Editor) */
  if(mode==='jump'&&axis==='x'&&engine.playing&&rect.width>0){const beat=snap(clamp((c-rect.left)/rect.width,0,1)*Math.max(1,totalRef.current));setCursor(beat);void play(beat)}
  /* MT-NAV-SEEK-02: a click WITHOUT dragging anywhere in the navigator (also inside the view window or on its edges) seeks while playing, as in the other rooms; a drag still only moves / zooms the view */
  const seek=axis==='x'&&mode!=='jump'&&engine.playing&&rect.width>0?{x:c,rect}:null;
  if(mode==='jump'){const j=__xenViewportRail.jump(rect,c,view,axis);applyAxis(axis,j);view={...view,start:j.start};mode='move'}
  railDrag.current={axis,seek,st:__xenViewportRail.begin(rect,mode,c,view,axis),raf:0,pending:null};r.setPointerCapture?.(e.pointerId)};
 const flushRail=d=>{if(!d||d.pending==null)return;const pos=d.pending;d.pending=null;applyAxis(d.axis,__xenViewportRail.move(d.st,pos))};
 const railMove=e=>{const d=railDrag.current;if(!d)return;d.pending=d.axis==='x'?e.clientX:e.clientY;if(!d.raf)d.raf=requestAnimationFrame(()=>{d.raf=0;if(railDrag.current===d)flushRail(d)})};
 const railUp=e=>{const d=railDrag.current;if(!d)return;if(d.raf){cancelAnimationFrame(d.raf);d.raf=0}flushRail(d);railDrag.current=null;
  if(d.seek&&e?.type==='pointerup'&&Math.abs(e.clientX-d.seek.x)<4&&engine.playing){const beat=snap(clamp((d.seek.x-d.seek.rect.left)/d.seek.rect.width,0,1)*Math.max(1,totalRef.current));setCursor(beat);void play(beat)}};
 const railFit=axis=>{const v=axis==='x'?hView():vView();applyAxis(axis,{start:0,visible:v.total});announce(axis==='x'?'Whole arrangement in view':'All tracks in view')};
 /* Keyboard for the bars (they replace the zoom slider): arrows scroll, Shift+arrows or +/- zoom, Home/End, Enter = show all. */
 const railKey=(e,axis)=>{const v=axis==='x'?hView():vView(),unit=axis==='x'?projectRef.current.beatsPerBar:1,k=e.key,back=axis==='x'?'ArrowLeft':'ArrowUp',fwd=axis==='x'?'ArrowRight':'ArrowDown';let nv=null;
  if((k===back||k===fwd)&&!e.shiftKey)nv={start:clamp(v.start+(k===fwd?unit:-unit),0,Math.max(0,v.total-v.visible)),visible:v.visible};
  else if(k==='+'||k==='='||(e.shiftKey&&k===back)){const vis=Math.max(v.minVisible,v.visible/1.25);nv={start:v.start+(v.visible-vis)/2,visible:vis}}
  else if(k==='-'||k==='_'||(e.shiftKey&&k===fwd)){const vis=Math.min(v.total,v.visible*1.25);nv={start:clamp(v.start-(vis-v.visible)/2,0,Math.max(0,v.total-vis)),visible:vis}}
  else if(k==='Home')nv={start:0,visible:v.visible};else if(k==='End')nv={start:Math.max(0,v.total-v.visible),visible:v.visible};else if(k==='Enter'){e.preventDefault();e.stopPropagation();railFit(axis);return}
  if(!nv)return;e.preventDefault();e.stopPropagation();applyAxis(axis,nv)};
 /* Ctrl/Cmd + wheel over the timeline zooms horizontally around the pointer (non-passive listener, room open only). */
 P.useEffect(()=>{const el=scrollRef.current;if(!el)return;const wheel=e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();const v=hView(),{uw}=viewGeo(),r=el.getBoundingClientRect(),f=clamp((e.clientX-r.left-240)/uw,0,1),at=v.start+f*v.visible,vis=clamp(v.visible*Math.exp(e.deltaY*.0015),v.minVisible,v.total);
  applyAxis('x',{start:clamp(at-f*vis,0,Math.max(0,v.total-vis)),visible:vis})};el.addEventListener('wheel',wheel,{passive:false});return()=>el.removeEventListener('wheel',wheel)},[!!project]);
 if(!project)return u.jsx('div',{className:'xmt',children:'Loading arrangement …'});
 const bpb=project.beatsPerBar,ppb=project.zoom,step=1/project.grid.div;
 const snap=b=>project.grid.snap?Math.round(b/step)*step:Math.round(b*1000)/1000;
 const len=c=>clipLen(c,libMap,project.bpm);const cyc=c=>cycleBeats(libMap.get(c.materialId),c,project.bpm);
 const mapClips=(p,fn)=>({...p,tracks:p.tracks.map(t=>({...t,clips:t.clips.map(c=>fn(c,t))}))});
 const updTrack=(id,patch,label)=>commit({...project,tracks:project.tracks.map(t=>t.id===id?{...t,...patch}:t)},label);
 const updClip=(cid,patch,label)=>commit(mapClips(project,c=>c.id===cid?{...c,...patch}:c),label);
 const findClip=(cid,p=project)=>{for(const t of p.tracks)for(const c of t.clips)if(c.id===cid)return {t,c};return null};
 const removeClip=cid=>{commit({...project,tracks:project.tracks.map(t=>({...t,clips:t.clips.filter(c=>c.id!==cid)}))},'Clip removed');setSel(null);rootRef.current?.focus({preventScroll:true})};
 /* ROOM4-10 markers: named flags on the ruler (beats, so they follow nothing but the grid), part of the project and of undo */
 const markers=project.markers||[];
 const setMarkers=(list,label)=>commit({...project,markers:[...list].sort((a,b)=>a.beat-b.beat)},label);
 const addMarker=beat=>{const b=Math.max(0,Math.round(beat*1000)/1000);if(markers.some(m=>Math.abs(m.beat-b)<1e-6)){announce('There is already a marker here');return}if(markers.length>=256){announce('Marker limit reached');return}setMarkers([...markers,{id:uid('mk'),beat:b,name:'Marker '+(markers.length+1)}],'Marker added at '+fmtPos(b,bpb))};
 const renameMarker=m=>{const n=window.prompt('Marker name',m.name||'');if(n==null)return;setMarkers(markers.map(x=>x.id===m.id?{...x,name:String(n).slice(0,40)}:x),'Marker renamed')};
 /* MT-PARTS-01: the colour belongs to the part name: setting it on one marker sets it on every marker with that name (one undo step) */
 const setPartColor=(m,color)=>{const k=partKey(m.name);setMarkers(markers.map(x=>(x.id===m.id||(k&&partKey(x.name)===k))?(color?{...x,color}:(({color:_,...rest})=>rest)(x)):x),color?'Part colour set'+(m.name?' for '+m.name:''):'Part colour removed'+(m.name?' from '+m.name:''))};
 const partColorItems=m=>{const cur=partColors(markers)[markers.findIndex(x=>x.id===m.id)];return [...PART_COLORS.map(([n,c])=>({label:u.jsxs('span',{'data-xmt-part-color':c,children:[u.jsx('b',{style:{color:c},children:cur===c?'◉ ':'● '}),'Part colour: '+n]}),run:()=>setPartColor(m,c)})),{label:'No part colour',run:()=>setPartColor(m,null),disabled:!cur}]};
 const markerMenu=(e,m)=>{const i=markers.findIndex(x=>x.id===m.id),next=markers[i+1];openMenu(e,m.name||'Marker',[{label:'Cursor here',run:()=>setCursor(m.beat)},{label:'Play from here',run:()=>{setCursor(m.beat);void play(m.beat)}},{label:'Loop to the next marker',run:()=>setLoop({start:m.beat,end:next.beat,on:true}),disabled:!next},{label:'Loop from the previous marker',run:()=>setLoop({start:markers[i-1].beat,end:m.beat,on:true}),disabled:i<1},'-',{label:'Rename …',run:()=>renameMarker(m)},{label:'Move to the cursor',run:()=>setMarkers(markers.map(x=>x.id===m.id?{...x,beat:Math.max(0,cursor)}:x),'Marker moved')},{label:'Delete marker',run:()=>setMarkers(markers.filter(x=>x.id!==m.id),'Marker deleted')},'-',...partColorItems(m)])};
/* ROOM4-13 automation lanes: click an empty place to add a point, drag to move it, double-click or right-click a point to delete it */
 const setAutoPts=(p,tid,name,pts)=>({...p,tracks:p.tracks.map(t=>{if(t.id!==tid)return t;const n={...t},a={...(t.auto||{})};if(pts&&pts.length)a[name]=pts;else delete a[name];const clean=sanitizeAuto(a);if(clean)n.auto=clean;else delete n.auto;return n})});
 const autoGeo=(name,w,h)=>{const sp=AUTO[name],lo=sp.log?Math.log(sp.min):sp.min,hi=sp.log?Math.log(sp.max):sp.max,pad=9;
  return {yOf:v=>pad+(1-((sp.log?Math.log(clamp(v,sp.min,sp.max)):clamp(v,sp.min,sp.max))-lo)/(hi-lo))*(h-2*pad),vOf:y=>{const f=clamp(1-(y-pad)/(h-2*pad),0,1),x=lo+f*(hi-lo);return clamp(sp.log?Math.exp(x):x,sp.min,sp.max)}}};
 const autoPointerDown=(e,t,name)=>{if(e.button!==0)return;e.preventDefault();const svg=e.currentTarget,r=svg.getBoundingClientRect(),g=autoGeo(name,r.width,r.height),pts=[...(t.auto?.[name]||[])];
  let idx=e.target.dataset?.i!==undefined?Number(e.target.dataset.i):-1;
  if(idx<0){const b=Math.max(0,snap((e.clientX-r.left)/ppb)),v=g.vOf(e.clientY-r.top);if(pts.some(q=>Math.abs(q.b-b)<1e-6)){idx=pts.findIndex(q=>Math.abs(q.b-b)<1e-6)}else{pts.push({b,v});pts.sort((x,y)=>x.b-y.b);idx=pts.findIndex(q=>q.b===b);const next=setAutoPts(projectRef.current,t.id,name,pts);setProject(next);projectRef.current=next}}
  svg.setPointerCapture(e.pointerId);autoDrag.current={tid:t.id,name,idx,rect:r,base:projectRef.current,start:{x:e.clientX,y:e.clientY},moved:idx>=0&&e.target.dataset?.i===undefined,g,raf:0,pending:null}};
 const flushAuto=d=>{if(!d||!d.pending)return;const ev=d.pending;d.pending=null;if(!d.moved&&Math.hypot(ev.x-d.start.x,ev.y-d.start.y)<3)return;d.moved=true;
  const base=projectRef.current,tr=base.tracks.find(x=>x.id===d.tid),pts=[...(tr?.auto?.[d.name]||[])];if(!pts[d.idx])return;
  const lo=pts[d.idx-1]?pts[d.idx-1].b+.001:0,hi=pts[d.idx+1]?pts[d.idx+1].b-.001:Infinity,b=clamp(snap((ev.x-d.rect.left)/ppb),lo,hi),v=d.g.vOf(ev.y-d.rect.top);
  if(pts[d.idx].b===b&&pts[d.idx].v===v)return;
  pts[d.idx]={b,v};const next=setAutoPts(base,d.tid,d.name,pts);setProject(next);projectRef.current=next};
 const autoPointerMove=e=>{const d=autoDrag.current;if(!d)return;d.pending={x:e.clientX,y:e.clientY};if(!d.raf)d.raf=requestAnimationFrame(()=>{d.raf=0;if(autoDrag.current===d)flushAuto(d)})};
 const autoPointerUp=()=>{const d=autoDrag.current;if(!d)return;if(d.raf){cancelAnimationFrame(d.raf);d.raf=0}flushAuto(d);autoDrag.current=null;const p=projectRef.current;if(p===d.base&&!d.moved)return;projectRef.current=d.base;commit(p,AUTO[d.name].label+' curve edited')};
 /* the pointer is captured by the lane while dragging, so double-click / right-click reach the lane, not the dot: find the nearest dot by distance */
 const autoNearest=(ev,t,name)=>{const r=ev.currentTarget.getBoundingClientRect(),g=autoGeo(name,r.width,r.height),x=ev.clientX-r.left,y=ev.clientY-r.top;let best=-1,bd=12;(t.auto?.[name]||[]).forEach((q,i)=>{const d=Math.hypot(q.b*ppb-x,g.yOf(q.v)-y);if(d<bd){bd=d;best=i}});return best};
 const autoDelete=(t,name,i)=>{const pts=[...(t.auto?.[name]||[])];pts.splice(i,1);commit(setAutoPts(project,t.id,name,pts),pts.length?'Point deleted':AUTO[name].label+' curve removed')};
 const removeClips=ids=>{const set=new Set(ids);commit({...project,tracks:project.tracks.map(t=>({...t,clips:t.clips.filter(c=>!set.has(c.id))}))},ids.length+' clips removed');setSel(null);setGroup([]);rootRef.current?.focus({preventScroll:true})};
 const patchClips=(ids,fn,label)=>{const set=new Set(ids);commit(mapClips(project,c=>set.has(c.id)?{...c,...fn(c)}:c),label)};
 const groupBounds=ids=>{let a=Infinity,b=0;for(const id of ids){const f=findClip(id);if(!f)continue;a=Math.min(a,f.c.startBeat);b=Math.max(b,f.c.startBeat+len(f.c))}return {a:a===Infinity?0:a,b}};
 const duplicateClips=ids=>{const {a,b}=groupBounds(ids),shift=b-a,made=[];const tracks=project.tracks.map(t=>{const add=t.clips.filter(c=>ids.includes(c.id)).map(c=>{const n={...fixedLen(c),id:uid('clip'),startBeat:c.startBeat+shift};made.push(n.id);return n});return add.length?{...t,clips:[...t.clips,...add]}:t});commit({...project,tracks},ids.length+' clips duplicated to '+fmtPos(a+shift,bpb));setGroup(made);setSel(made[0]||null)};
 const copyClips=ids=>{const {a}=groupBounds(ids),items=[];for(const t of project.tracks)for(const c of t.clips)if(ids.includes(c.id))items.push({tid:t.id,clip:{...fixedLen(c)},rel:c.startBeat-a});clipboard={group:items};announce(items.length+' clips copied')};
 const insertClip=(tid,c,label)=>{commit({...project,tracks:project.tracks.map(t=>t.id===tid?{...t,clips:[...t.clips,c]}:t)},label);setSel(c.id);setTrackSel(tid)};
 const fixedLen=c=>({...c,lenBeats:len(c),repeats:undefined});
 /* ROOM4-08: rhythm section as a source. The pattern is rendered once by its authentic owner (same path as the library
    audition), cut to its exact loop length and kept as a normal Material (lossless float WAV) with a known tempo. */
 const rhythm=(()=>{try{const l=__XenRhythmSources.current?.list?.();return l?{ready:true,drums:l.drums||[],bass:l.bass||[]}:{ready:false,drums:[],bass:[]}}catch{return {ready:false,drums:[],bass:[]}}})();
 const addRhythm=async(kind,id)=>{if(busy)return;const owner=__XenRhythmSources.current;if(!owner){setStatus('The rhythm section is not available yet: open the Live Room once.');return}
  setBusy(true);setStatus('Rendering '+(kind==='drum'?'drum pattern':'bass pattern')+' …');
  try{const r=await (kind==='drum'?owner.renderDrum(id):owner.renderBass(id)),sr=r.buffer.sampleRate,loopSec=r.bars*r.beatsPerBar*60/r.bpm;
   const n=Math.max(1,Math.min(r.buffer.length,Math.round(loopSec*sr))),fade=Math.min(n,Math.round(.003*sr));
   const channels=[0,1].map(i=>{const d=r.buffer.getChannelData(Math.min(i,r.buffer.numberOfChannels-1)).slice(0,n);for(let k=0;k<fade;k++)d[n-1-k]*=k/fade;return d});
   let peak=0;for(const d of channels)for(let k=0;k<n;k+=4){const a=d[k]<0?-d[k]:d[k];if(a>peak)peak=a}if(!(peak>1e-5))throw Error('the pattern rendered silent');
   await __XenMultitrackInbox.send({channels,sampleRate:sr,name:(kind==='drum'?'Drums · ':'Bass · ')+r.name,origin:kind==='drum'?'drum-pattern':'bass-pattern',bpm:r.bpm,bars:r.bars*r.beatsPerBar/4,startBeat:snap(cursor),synth:{kind,id,name:r.name}});
   announce((kind==='drum'?'Drum pattern ':'Bass pattern ')+r.name+' added')}
  catch(e){setStatus('Could not add the '+(kind==='drum'?'drum':'bass')+' pattern: '+String(e?.message||e))}finally{setBusy(false)}};
 /* ROOM4-07 warp edits: one factor scales cycle, length and in-point together, so the clip keeps its content. */
 const warpPatch=(c,stretch)=>{const cur=c.stretch>0?c.stretch:1,next=clamp(stretch,.05,20),f=next/cur;return {stretch:Math.abs(next-1)<1e-9?undefined:next,lenBeats:Math.max(1/64,len(c)*f),inBeat:c.inBeat*f,repeats:undefined}};
 const setStretch=(c,stretch,label)=>updClip(c.id,warpPatch(c,stretch),label||('Stretch ×'+(Math.round(clamp(stretch,.05,20)*1000)/1000)));
 const resetWarp=c=>updClip(c.id,{...warpPatch(c,1),warp:c.synth?'synth':undefined,pitch:undefined,reverse:undefined},'Original speed, pitch and direction restored');
 const startBand=e=>{if(e.button!==0||e.target!==e.currentTarget)return;const x0=e.clientX,y0=e.clientY,additive=e.shiftKey||e.ctrlKey||e.metaKey,base=additive?(group.length>1?group:(sel?[sel]:[])):[];let moved=false,r=null,raf=0;
  const rect=ev=>({l:Math.min(x0,ev.clientX),t:Math.min(y0,ev.clientY),r:Math.max(x0,ev.clientX),b:Math.max(y0,ev.clientY)});
  const cleanup=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',onVis);if(raf){cancelAnimationFrame(raf);raf=0}setBand(null)};
  const move=ev=>{if(!moved&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<4)return;moved=true;r=rect(ev);if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(r)setBand(r)})};
  const cancel=()=>{r=null;cleanup()};
  const onVis=()=>{if(document.hidden)cancel()};
  const up=()=>{cleanup();
   if(!moved||!r){if(!additive){setGroup([]);setSel(null)}return}
   const hit=[...(rootRef.current?.querySelectorAll('[data-clip]')||[])].filter(el=>{const q=el.getBoundingClientRect();return q.right>r.l&&q.left<r.r&&q.bottom>r.t&&q.top<r.b}).map(el=>el.dataset.clip),ids=[...new Set([...base,...hit])];
   setGroup(ids.length>1?ids:[]);setSel(ids[0]||null);announce(ids.length+(ids.length===1?' clip':' clips')+' selected')};
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',onVis)};
 const magnet=b=>{const s=snap(b),bar=Math.round(b/bpb)*bpb;return Math.abs(bar-b)*ppb<=8?Math.max(0,bar):s};
 const warpInfo=(c,t)=>{const e=libMap.get(c.materialId),a=e?audio.get(e.id):null;if(!a?.buffer)return '';const st=c.stretch>0?c.stretch:1,ct=pitchCentsOf(c,t),vs=voiceSource(c,t,e,a.buffer,project.bpm);
  const parts=[];if(Math.abs(st-1)>1e-9)parts.push((st>1?'stretched':'compressed')+' ×'+(Math.round(st*1000)/1000));if(c.reverse)parts.push('reversed');if(c.warp==='grain')parts.push('pitch kept');if(Math.abs(ct)>=.5)parts.push((ct>0?'+':'')+Math.round(ct)+' ct');if(vs.state==='granular')parts.push('granular ready');else if(vs.state&&vs.state!=='')parts.push(vs.state);return parts.join(' · ')};
 const duplicateClip=cid=>{const f=findClip(cid);if(!f)return;const n={...fixedLen(f.c),id:uid('clip'),startBeat:f.c.startBeat+len(f.c)};insertClip(f.t.id,n,'Clip duplicated to '+fmtPos(n.startBeat,bpb))};
 const splitClip=cid=>{const f=findClip(cid);if(!f)return;const c=fixedLen(f.c),at=cursor;if(!(at>c.startBeat+1e-9&&at<c.startBeat+c.lenBeats-1e-9)){announce('Place the cursor inside the clip to split');return}
  const a={...c,lenBeats:at-c.startBeat,fadeOut:0},b={...c,id:uid('clip'),startBeat:at,inBeat:c.inBeat+(at-c.startBeat),lenBeats:c.startBeat+c.lenBeats-at,fadeIn:0};
  commit({...project,tracks:project.tracks.map(t=>t.id===f.t.id?{...t,clips:t.clips.flatMap(x=>x.id===cid?[a,b]:[x])}:t)},'Clip split at '+fmtPos(at,bpb));setSel(b.id)};
 /* MTW-02 crossfade: where the clip overlaps a neighbour on its track, the earlier one fades out and the later one fades in over exactly the overlap (equal power: the level stays even for different material) */
 const crossfade=cid=>{const f=findClip(cid);if(!f)return;const patch=new Map(),a0=f.c.startBeat,a1=a0+len(f.c);let n=0,capped=false;
  for(const o of f.t.clips){if(o.id===cid)continue;const b0=o.startBeat,b1=b0+len(o),ov=Math.min(a1,b1)-Math.max(a0,b0);if(!(ov>1e-6))continue;
   if((b0>=a0&&b1<=a1)||(a0>=b0&&a1<=b1))continue;/* one lies inside the other: there is no crossing */
   const first=b0<a0?o:f.c,second=first===o?f.c:o,r=Math.round(ov*1000)/1000;if(ov>len(first)/2+1e-9||ov>len(second)/2+1e-9)capped=true;
   patch.set(first.id,{...(patch.get(first.id)||{}),fadeOut:r,fadeOutShape:'eq'});patch.set(second.id,{...(patch.get(second.id)||{}),fadeIn:r,fadeInShape:'eq'});n++}
  if(!n){announce('No crossfade: this clip does not overlap a neighbour on its track');setStatus('Crossfade: drag the clips on this track so that they overlap, then crossfade the overlap.');return}
  commit(mapClips(project,c=>patch.has(c.id)?{...c,...patch.get(c.id)}:c),'Crossfade over the overlap (equal power)'+(capped?'; a fade is at most half a clip long: shorten the overlap for a full crossfade':''))};
 /* MTW-04: level clips by ear-related loudness instead of by peak: the source audio of each clip is measured with the shared core (BS.1770) and the CLIP GAIN brings it to
    one working level (-18 LUFS leaves headroom for the mix). Nothing is rendered or rewritten; the gain stays within 0 … 2 (+6 dB) and the status says when that limit holds a clip back. */
 const LEVEL=-18;
 const loudnessGain=c=>{const e=libMap.get(c.materialId),au=e?audio.get(e.id):null;if(!au?.buffer)return null;const core=globalThis.__XenWaveCoreW01;if(!core?.loudness)return null;
  let row=au.loud;if(!row){const r=regionOf(e,au.buffer),sr=au.buffer.sampleRate,chs=Array.from({length:Math.min(2,au.buffer.numberOfChannels)},(_,i)=>au.buffer.getChannelData(i));row=au.loud=core.loudness(chs,sr,{start:Math.round(r.a*sr),end:Math.round(r.b*sr)})}
  if(!Number.isFinite(row.integrated))return {silent:true};const want=Math.pow(10,(LEVEL-row.integrated)/20),gain=clamp(want,0,2);return {gain:Math.round(gain*1000)/1000,from:row.integrated,capped:want>2}};
 const matchLoudness=ids=>{const made=new Map();let capped=0,skipped=0;for(const id of ids){const f=findClip(id);if(!f)continue;const g=loudnessGain(f.c);if(!g||g.silent){skipped++;continue}made.set(id,g);if(g.capped)capped++}
  if(!made.size){setStatus('Nothing to level yet (audio still loading, or silent).');return}
  commit(mapClips(project,c=>made.has(c.id)?{...c,gain:made.get(c.id).gain}:c),made.size===1?'Clip gain '+[...made.values()][0].gain.toFixed(2)+': '+[...made.values()][0].from.toFixed(1)+' → '+LEVEL+' LUFS':made.size+' clips levelled to '+LEVEL+' LUFS');
  setStatus((made.size===1?'Clip levelled: '+[...made.values()][0].from.toFixed(1)+' → '+(capped?(([...made.values()][0].from+6.02).toFixed(1)):LEVEL)+' LUFS (clip gain '+[...made.values()][0].gain.toFixed(2)+')':made.size+' clips levelled to '+LEVEL+' LUFS by their clip gain')+(capped?' · '+capped+' at the +6 dB limit of the clip gain (raise the track fader for more)':'')+(skipped?' · '+skipped+' skipped (silent or still loading)':'')+'.')};
 const copyClip=cid=>{const f=findClip(cid);if(f){clipboard=fixedLen(f.c);announce('Clip copied')}};
 const pasteAt=(tid,beat)=>{if(!clipboard){announce('Clipboard is empty');return}
  if(clipboard.group){const at=snap(beat),made=[];const tracks=project.tracks.map(t=>{const add=clipboard.group.filter(x=>x.tid===t.id||(!project.tracks.some(y=>y.id===x.tid)&&t.id===(tid||project.tracks[0]?.id))).map(x=>{const n={...x.clip,id:uid('clip'),startBeat:Math.max(0,at+x.rel)};made.push(n.id);return n});return add.length?{...t,clips:[...t.clips,...add]}:t});commit({...project,tracks},made.length+' clips pasted at '+fmtPos(at,bpb));setGroup(made);setSel(made[0]||null);return}insertClip(tid,{...clipboard,id:uid('clip'),startBeat:snap(beat)},'Clip pasted at '+fmtPos(snap(beat),bpb))};
 const moveClipToTrack=(cid,tid)=>{const f=findClip(cid);if(!f||f.t.id===tid)return;commit({...project,tracks:project.tracks.map(t=>t.id===f.t.id?{...t,clips:t.clips.filter(c=>c.id!==cid)}:t.id===tid?{...t,clips:[...t.clips,f.c]}:t)},'Clip moved to '+project.tracks.find(t=>t.id===tid)?.name);setTrackSel(tid)};
 const ends=project.tracks.flatMap(t=>t.clips.map(c=>c.startBeat+len(c)));const songEnd=ends.length?Math.max(...ends):0;
 const totalBeats=Math.max(bpb*16,songEnd+bpb*4,project.loop.end+bpb);
 const addTrack=(after)=>{const t=blankTrack(project.tracks.length);const i=after?project.tracks.findIndex(x=>x.id===after)+1:project.tracks.length;const tracks=[...project.tracks];tracks.splice(i,0,t);commit({...project,tracks},'Track added');setTrackSel(t.id);return t.id};
 /* ROOM4-12 bounce / freeze: the track (clips with warp, pitch, EQ and effects) is rendered once at neutral volume and pan; the new track brings its own volume and pan.
    Bounce keeps the original active. Freeze also puts it to sleep (no voices, no DSP) until Unfreeze removes the bounce and wakes it. Nothing is overwritten. */
 const bounceTrack=async(tid,freeze)=>{if(busy)return;const t=project.tracks.find(x=>x.id===tid);if(!t)return;if(isFrozen(project,t)){setStatus('This track is already frozen.');return}
  const live=t.clips.filter(c=>!c.muted&&c.gain>0);if(!live.length){setStatus('Nothing to bounce: the track has no audible clips.');return}
  const from=Math.min(...live.map(c=>c.startBeat)),to=Math.max(...live.map(c=>c.startBeat+len(c)));if(!(to>from)){setStatus('Nothing to bounce.');return}
  if(playing)stop();setBusy(true);setStatus((freeze?'Freezing ':'Bouncing ')+t.name+' …');
  try{const base=projectRef.current,r=await mixdown(base,libMap,from,to,'float32',{only:tid,unity:true,raw:true});if(!(r.peak>1e-5))throw Error('the track renders silent');
   const cur=projectRef.current;if(!cur.tracks.some(x=>x.id===tid))throw Error('the track was removed meanwhile');
   const done=await __XenMultitrackInbox.send({channels:r.channels,sampleRate:r.sampleRate,name:t.name+(freeze?' · frozen':' · bounce'),origin:'multitrack-bounce',bpm:cur.bpm,enqueue:false});
   requestAudio(done.entry);const beats=r.channels[0].length/r.sampleRate*cur.bpm/60,nid=uid('track');
   const clip={id:uid('clip'),materialId:done.entry.id,startBeat:from,inBeat:0,lenBeats:Math.max(1/16,beats),gain:1,fadeIn:0,fadeOut:0,muted:false,fit:'bpm',sourceBpm:cur.bpm};
   const nt={id:nid,name:t.name+(freeze?' ❄':' · bounce'),volume:t.volume,pan:t.pan,mute:freeze?t.mute:false,solo:freeze?t.solo:false,pitch:0,bounceOf:t.id,clips:[clip]};
   const tracks=[];for(const x of cur.tracks){tracks.push(x.id===tid&&freeze?{...x,frozenBy:nid,solo:false}:x);if(x.id===tid)tracks.push(nt)}
   commit({...cur,tracks},(freeze?'Track frozen: ':'Track bounced: ')+t.name+' · '+(Math.round(beats*100)/100)+' beats');setTrackSel(nid);setSel(clip.id);setGroup([])}
  catch(e){setStatus((freeze?'Freeze':'Bounce')+' failed, nothing was changed: '+String(e?.message||e))}finally{setBusy(false)}};
 const unfreezeTrack=tid=>{const orig=project.tracks.find(x=>x.id===tid&&isFrozen(project,x))||project.tracks.find(x=>isFrozen(project,x)&&x.frozenBy===tid);if(!orig)return;const bn=project.tracks.find(x=>x.id===orig.frozenBy);
  if(bn&&!window.confirm('Remove the frozen audio track "'+bn.name+'" and wake up "'+orig.name+'"? Its volume and pan stay.'))return;
  commit({...project,tracks:project.tracks.filter(x=>x.id!==bn?.id).map(x=>{if(x.id!==orig.id)return x;const n={...x,volume:bn?bn.volume:x.volume,pan:bn?bn.pan:x.pan,mute:bn?bn.mute:x.mute,solo:bn?bn.solo:x.solo};delete n.frozenBy;return n})},'Track unfrozen: '+orig.name);setTrackSel(orig.id)};
 const removeTrack=id=>{const t=project.tracks.find(x=>x.id===id);if(t?.clips.length&&!window.confirm('Remove "'+t.name+'" with '+t.clips.length+' clip(s)? Material in the library is not touched.'))return;
  commit({...project,tracks:project.tracks.filter(x=>x.id!==id)},'Track removed')};
 const duplicateTrack=id=>{const i=project.tracks.findIndex(t=>t.id===id);if(i<0)return;const s=project.tracks[i],t={...s,id:uid('track'),name:(s.name+' copy').slice(0,60),solo:false,clips:s.clips.map(c=>({...c,id:uid('clip')}))};
  const tracks=[...project.tracks];tracks.splice(i+1,0,t);commit({...project,tracks},'Track duplicated')};
 const moveTrack=(id,d)=>{const i=project.tracks.findIndex(t=>t.id===id),j=i+d;if(i<0||j<0||j>=project.tracks.length)return;const tracks=[...project.tracks];[tracks[i],tracks[j]]=[tracks[j],tracks[i]];commit({...project,tracks},'Track moved')};
 const addClipAt=(tid,beat,mid=pick)=>{const e=libMap.get(mid);if(!e){announce('Choose a material first');return}const target=tid&&project.tracks.some(t=>t.id===tid)?tid:project.tracks[0]?.id;if(!target)return;
  requestAudio(e);const fit=e.sessionTake?'natural':'tempo';insertClip(target,{id:uid('clip'),materialId:e.id,startBeat:snap(beat),inBeat:0,lenBeats:cycleBeats(e,{fit},project.bpm),gain:1,fadeIn:0,fadeOut:0,muted:false,fit},'Clip "'+(e.name||'material')+'" added at '+fmtPos(snap(beat),bpb))};
 const setLoop=patch=>commit({...project,loop:{...project.loop,...patch}},patch.on===undefined?'Loop '+fmtPos(patch.start??project.loop.start,bpb)+' – '+fmtPos(patch.end??project.loop.end,bpb):(patch.on?'Loop on':'Loop off'));
 /* MTW-02 meters: dB scale (-60 … +6 dBFS), instant rise and a slow fall, peak hold in dB for the master with a clip mark. Direct DOM writes from one rAF loop while playing: no React per frame. */
 const meterPos=v=>v>0?clamp((20*Math.log10(v)+60)/66,0,1)*100:0;
 const meterIdle=()=>{if(meterRef.current){meterRef.current.style.width='0';meterRef.current.__w=''}for(const el of trackMeters.current.values()){el.style.width='0';el.__w=''}meterFall.current.clear()};
 const meterShow=(el,key,v)=>{const fall=meterFall.current,pos=Math.max(meterPos(v),(fall.get(key)||0)-1.6);fall.set(key,pos);const w=pos.toFixed(1)+'%';if(el.__w!==w){el.__w=w;el.style.width=w}const bg=v>=1?'#ef4444':'';if(el.__bg!==bg){el.__bg=bg;el.style.background=bg}};
 const resetPeak=()=>{peakHold.current=0;if(peakRef.current){peakRef.current.textContent='peak —';peakRef.current.classList.remove('clip')}};
 const startMeters=()=>{meterCleanupRef.current?.();meterCleanupRef.current=null;
  let lastTrackCount=-1,cachedScrollH=0,cachedClientW=0,cachedScrollL=0,phShown=false,lastPx=NaN,meterSkip=0,geoDirty=true;
  const sc0=scrollRef.current;
  const onScroll=()=>{if(scrollRef.current)cachedScrollL=scrollRef.current.scrollLeft};
  const onResize=()=>{geoDirty=true};
  const ro=sc0&&typeof ResizeObserver==='function'?new ResizeObserver(onResize):null;
  if(sc0){cachedScrollL=sc0.scrollLeft;cachedClientW=sc0.clientWidth;cachedScrollH=sc0.scrollHeight;sc0.addEventListener('scroll',onScroll,{passive:true});if(sc0 instanceof Element)ro?.observe(sc0)}
  const cleanup=()=>{if(sc0)sc0.removeEventListener('scroll',onScroll);ro?.disconnect();if(meterCleanupRef.current===cleanup)meterCleanupRef.current=null};
  meterCleanupRef.current=cleanup;
  const loop=(rafTs)=>{const b=engine.position(rafTs);if(b===null){if(phRef.current&&phShown){phRef.current.style.display='none';phShown=false}meterIdle();cleanup();return}
  /* MT-END-01: without Loop the engine plans to infinity and played on silently after the last clip; the button stayed on Stop.
     Now it stops by itself once the song end plus 1.5 s of echo / reverb tail has passed and shows Play again (the cursor stays where
     playback started). Not while recording, and not when playback started behind the song end (metronome practice). */
  {const P0=projectRef.current,end=songEndRef.current,tail=1.5*(P0?.bpm||120)/60;if(P0&&!P0.loop.on&&!recRef.current&&end>0&&playFromRef.current<end&&b>=end+tail){stopPlayback();setStatus('End of the song · press Play to hear it again');return}}
  const sc=scrollRef.current,P0=projectRef.current,z=P0?.zoom||0,vc=globalThis.__XenVisualClock,snap=vc?vc.snapPx:(v=>v);
  const tc=P0?.tracks?.length??0;
  if(sc&&(geoDirty||tc!==lastTrackCount)){geoDirty=false;lastTrackCount=tc;cachedClientW=sc.clientWidth;cachedScrollH=sc.scrollHeight;cachedScrollL=sc.scrollLeft}
  if(phRef.current){const ph=phRef.current;if(!phShown){ph.style.display='block';phShown=true}if(cachedScrollH>0){const h=cachedScrollH+'px';if(ph.style.height!==h){ph.style.height=h;ph.style.bottom='auto'}}const px=snap(240+b*z);if(px!==lastPx){lastPx=px;ph.style.transform=`translate3d(${px}px,0,0)`}}
  /* MT-FOLLOW-01: page-wise follow – when the playhead leaves the visible timeline (right edge, or left after a loop jump / seek) the view jumps so it stands near the left edge again; not while the navigator is dragged */
  {if(followRef.current&&sc&&z>0&&!railDrag.current){const x=b*z,uw=Math.max(40,(cachedClientW||sc.clientWidth)-240);if(x>cachedScrollL+uw-6||x<cachedScrollL){const nextL=Math.max(0,x-uw*.05);sc.scrollLeft=nextL;cachedScrollL=nextL;updateRail()}}}
  if((meterSkip++&1)===0){
   const lv=engine.level();if(meterRef.current)meterShow(meterRef.current,'#master',lv);
   if(lv>peakHold.current+1e-9){peakHold.current=lv;const el=peakRef.current;if(el){el.textContent='peak '+(20*Math.log10(lv)).toFixed(1)+' dB';el.classList.toggle('clip',lv>=1)}}
   for(const [id,el] of trackMeters.current)meterShow(el,id,engine.trackLevel(id));
   const rt=recRef.current?.h?.tap;if(rt&&inMeterRef.current){const v=engine.peakOf(rt);meterShow(inMeterRef.current,'#input',v);if(v>=.999&&inMeterRef.current.parentNode)inMeterRef.current.parentNode.classList.add('over')}
  }
  rafRef.current=requestAnimationFrame(loop)};
  cancelAnimationFrame(rafRef.current);resetPeak();rafRef.current=requestAnimationFrame(loop)};
 async function play(from=cursor,p=projectRef.current){try{setStatus('Preparing audio …');playFromRef.current=from;await engine.play(p,from,libRef.current);setPlaying(true);startMeters();
   const bad=[];for(const t of p.tracks)for(const c of t.clips){const e=libRef.current.get(c.materialId),a=e?audio.get(e.id):null;if(!e||a?.status==='error')bad.push(c)}
   setStatus(bad.length?bad.length+' clip(s) cannot sound (missing or undecodable material; see the red clips).':'');announce('Playing from '+fmtPos(from,bpb))}
  catch(e){setStatus('Playback failed: '+(e?.message||e));setPlaying(false)}}
 const stopPlayback=()=>{const b=engine.position();engine.stop();setPlaying(false);cancelAnimationFrame(rafRef.current);meterCleanupRef.current?.();if(phRef.current)phRef.current.style.display='none';meterIdle();announce('Stopped'+(b!==null?' at '+fmtPos(b,bpb):''))};

 /* ROOM4-14 recording */
 const defaultLatency=()=>{const c=__xenMultitrackBridge.current&&engine.ctx;return c?Math.round(((c.baseLatency||0)+(c.outputLatency||0))*1000):0};
 const latencyMs=recLat==null?defaultLatency():recLat;
 const startRec=async()=>{if(busy||recRef.current)return;if(playing)stopPlayback();setStatus('Opening the audio input …');let h=null;
  try{h=await recorder.start(recDevice);recRef.current={h,startBeat:cursor,t0:null};await play(cursor);const t0=engine.segs[0]?.t;if(!(t0>0))throw Error('playback did not start');recRef.current.t0=t0;setRecording(true);setStatus('');announce('Recording from '+fmtPos(cursor,bpb));
   navigator.mediaDevices.enumerateDevices().then(l=>setInputs(l.filter(d=>d.kind==='audioinput'))).catch(()=>{})}
  catch(e){const r=recRef.current;recRef.current=null;if(h)await recorder.finish(h).catch(()=>{});engine.stop();setPlaying(false);setRecording(false);setStatus('Recording could not start: '+String(e?.name==='NotAllowedError'?'microphone access was refused':(e?.message||e)))}};
 const finishRec=async(viaInbox)=>{const r=recRef.current;if(!r)return;recRef.current=null;const pj=projectRef.current;
  try{if(!viaInbox){stopPlayback();setRecording(false)}else engine.stop();
   const cap=await recorder.finish(r.h),ch=recSlice(cap,r.t0||0,latencyMs),secs=ch[0].length/cap.sampleRate;
   if(secs<.05){if(!viaInbox)setStatus('Nothing was recorded.');return}
   let peak=0;for(const d of ch)for(let i=0;i<d.length;i+=8){const a=d[i]<0?-d[i]:d[i];if(a>peak)peak=a}
   const name='Recording '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
   if(viaInbox){await __XenMultitrackInbox.send({channels:ch,sampleRate:cap.sampleRate,name,origin:'multitrack-recording',bpm:pj?.bpm,startBeat:r.startBeat});return}
   const done=await __XenMultitrackInbox.send({channels:ch,sampleRate:cap.sampleRate,name,origin:'multitrack-recording',bpm:pj.bpm,enqueue:false});requestAudio(done.entry);
   const cur=projectRef.current,beats=secs*cur.bpm/60,clip={id:uid('clip'),materialId:done.entry.id,startBeat:r.startBeat,inBeat:0,lenBeats:Math.max(1/16,beats),gain:1,fadeIn:0,fadeOut:0,muted:false,fit:'bpm',sourceBpm:cur.bpm};
   const nt={...blankTrack(cur.tracks.length),name:'Rec '+(cur.tracks.filter(t=>/^Rec \d+/.test(t.name)).length+1),clips:[clip]};
   const at=cur.tracks.findIndex(t=>t.id===trackSel),tracks=[...cur.tracks];tracks.splice(at>=0?at+1:tracks.length,0,nt);
   commit({...cur,tracks},'Recorded '+secs.toFixed(1)+' s on '+nt.name+(peak<1e-4?' (the input was silent)':peak>=.999?' (the input clipped)':''));setTrackSel(nt.id);setSel(clip.id);setGroup([]);setStatus(peak<1e-4?'The input was silent: check the input device and its level.':'')}
  catch(e){if(!viaInbox)setStatus('Saving the recording failed: '+String(e?.message||e))}};
 recFinishRef.current=finishRec;
 const stop=()=>{if(recRef.current){void finishRec(false);return}stopPlayback()};

 const saveFile=(blob,name)=>{const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),4000)};
 const fileBase=()=>(project.name||'arrangement').replace(/[^\w\- .]+/g,'_');
 const exportRange=range=>{const [a,b]=range==='loop'?[project.loop.start,project.loop.end]:[0,songEnd];if(!(b>a))throw Error('Nothing to render.');return [a,b]};
 /* MTW-01: the status line reports what was delivered: length, programme loudness (BS.1770), true peak; with a loudness target also what was measured before */
 const exportMix=async(range)=>{setBusy(true);setStatus('Rendering mixdown …');try{const [a,b]=exportRange(range),fin=FINISH[exportFinish]||null;
   const r=await mixdown(project,libMap,a,b,exportFormat,{measure:true,finish:fin});saveFile(r.blob,fileBase()+(range==='loop'?'-loop':'')+(fin?' '+fin.label.replace(/\s+/g,''):'')+'.wav');
   const m=r.report,af=m.after,clipped=af.truePeakDb>0&&exportFormat!=='float32';
   setStatus('Mixdown ready: '+r.seconds.toFixed(1)+' s · '+fmtDb(af.integrated,'LUFS')+' · true peak '+fmtDb(af.truePeakDb,'dBTP')+(af.range>0?' · range '+af.range.toFixed(1)+' LU':'')
    +(fin&&Number.isFinite(m.before.integrated)?' · brought from '+fmtDb(m.before.integrated,'LUFS')+' to the target '+fin.label+(m.limited?' with the Wave Editor limiter (peaks held at −1 dBTP'+(Math.abs(af.integrated-fin.lufs)>.3?', so the result is '+fmtDb(af.integrated,'LUFS'):'')+')':' by gain only ('+(m.gainDb>=0?'+':'')+m.gainDb.toFixed(1)+' dB)'):'')
    +(clipped?' · CLIPPED in this format: lower Master, choose a loudness target or export 32-bit float':af.truePeakDb>-1&&!fin?' · less than 1 dB of headroom':''));announce('Mixdown exported')}
  catch(e){setStatus('Mixdown failed: '+(e?.message||e))}finally{setBusy(false)}};
 /* MTW-01 stems: every audible track alone through its own volume, pan, EQ, effects and the master volume, all with the same start and length, in ONE zip.
    The shared room is linear, so the stems add up to the mixdown (as mixed, without a loudness target). Frozen tracks are represented by their bounce track. */
 const exportStems=async(range)=>{if(busy)return;setBusy(true);try{const [a,b]=exportRange(range),p=projectRef.current,any=p.tracks.some(t=>t.solo);
   const list=p.tracks.filter(t=>!t.mute&&(!any||t.solo)&&t.volume>0&&!isFrozen(p,t)&&t.clips.some(c=>!c.muted&&c.gain>0&&Math.min(c.startBeat+len(c),b)>Math.max(c.startBeat,a)));
   if(!list.length)throw Error('no audible track in this range');const tailSec=fxTailSec(p),files=[],quiet=[];
   for(let i=0;i<list.length;i++){const t=list[i];setStatus('Rendering stem '+(i+1)+' of '+list.length+': '+t.name+' …');const r=await mixdown(p,libMap,a,b,exportFormat,{only:t.id,tailSec});if(!(r.peak>1e-6))quiet.push(t.name);
    files.push({name:String(p.tracks.indexOf(t)+1).padStart(2,'0')+' '+(t.name||'Track').replace(/[^\w\- .]+/g,'_')+'.wav',bytes:r.bytes})}
   saveFile(zipStore(files),fileBase()+(range==='loop'?'-loop':'')+' stems.zip');
   setStatus(files.length+' stems exported in one zip ('+exportFormat.replace('pcm','').replace('float32','32-bit float')+(exportFormat==='float32'?'':'-bit')+', same start and length; together they are the mixdown as mixed).'+(quiet.length?' Silent in this range: '+quiet.join(', ')+'.':''));announce('Stems exported')}
  catch(e){setStatus('Stem export failed, nothing was written: '+(e?.message||e))}finally{setBusy(false)}};
 /* MTW-01 mastering path: the mixdown (32-bit float, as mixed) goes to the Wave Editor through the one hand-off every room uses (SEND-WAVE). There the whole
    effect chain (EQ, compressor, limiter, automation), loudness analysis and the export wait; "Send to Multitrack" brings a master back as a track. */
 const masterInWave=async(range)=>{if(busy)return;if(__XenMultitrackRoundTrip.status().active){setStatus('A clip is still open in the Wave Editor. Apply & Return or close it first.');return}
  setBusy(true);setStatus('Rendering the mixdown for the Wave Editor …');let left=false;
  try{const [a,b]=exportRange(range),p=projectRef.current,r=await mixdown(p,libMap,a,b,'float32');if(!(r.peak>1e-6))throw Error('the mixdown is silent');
   clearTimeout(saveTimer.current);await saveProject(p);engine.stop();setPlaying(false);
   left=true;await __XenSendToWaveEditor.send(new File([r.blob],fileBase()+' · mixdown.wav',{type:'audio/wav'}))}
  catch(e){if(left)window.dispatchEvent(new CustomEvent('xensonar:multitrack:roundtrip-navigate',{detail:{room:'MULTITRACK'}}));setStatus('Could not open the mixdown in the Wave Editor: '+(e?.message||e))}finally{setBusy(false)}};
 const exportMenu=e=>{const r=project.loop.on?'loop':'song',what=project.loop.on?' (loop range)':' (whole song)';openMenu(e,'Export',[
  {label:'Mixdown'+what,run:()=>exportMix(r),disabled:busy||!songEnd},
  {label:'Stems: one file per track, zipped'+what,run:()=>void exportStems(r),disabled:busy||!songEnd},'-',
  {label:'Master in the Wave Editor'+what,icon:'wave-editor',run:()=>void masterInWave(r),disabled:busy||!songEnd}])};
  /* EDIT-RETURN-01: immutable clip render for the existing Wave Editor. Preserve
     arrangement placement, edit only the chosen clip, never mutate shared source. */
  const openClipInWave=async (track,clip)=>{
   if(busy){setStatus('Finish the current import or export before opening the Wave Editor.');return}
   if(__XenMultitrackRoundTrip.status().active){setStatus('A clip is still open in the Wave Editor ('+(__XenMultitrackRoundTrip.status().label||'Multitrack clip')+'). Return to the Forge and Apply & Return, or close the Wave Editor, first.');return}
   setBusy(true);
   try{
    const projectNow=projectRef.current,liveTrack=projectNow.tracks.find(t=>t.id===track.id);
    const liveClip=liveTrack?.clips.find(c=>c.id===clip.id);
    if(!liveClip)throw Error('Selected clip is no longer available.');
    const entry=libRef.current.get(liveClip.materialId);
    if(!entry)throw Error('Selected clip has no source material.');
    const decoder=requestAudio(entry);await decoder?.promise;
    if(decoder?.status!=='ready'||!decoder.buffer)throw Error('Source audio could not be decoded.');
    const duration=clipLen(liveClip,libRef.current,projectNow.bpm)*60/projectNow.bpm;
    if(!Number.isFinite(duration)||duration<.004||duration>300)throw Error('Clip edit needs between 4 ms and 5 minutes of audio.');
    const name=String(entry.name||'Multitrack clip');
    const cleanLinkEligible=!liveClip.reverse&&!(liveClip.stretch&&Math.abs(liveClip.stretch-1)>1e-4)&&!liveClip.warp&&!liveClip.pitch&&!(liveClip.inBeat>1e-4)&&Math.abs(duration-naturalSec(entry))<=Math.max(.08,naturalSec(entry)*.03);
    const matLink=cleanLinkEligible&&globalThis.__XenMaterialStore?.loadMaterialLink?await globalThis.__XenMaterialStore.loadMaterialLink(liveClip.materialId):null;
    let file=null,materialRecipeJson=null;
    if(matLink?.sourceBlob&&matLink?.recipeJson){
     file=new File([matLink.sourceBlob],name.replace(/[\\/:*?"<>|]/g,'_')+' · Multitrack source.wav',{type:'audio/wav'});
     materialRecipeJson=matLink.recipeJson;
    }else{
     const sr=48000,frames=Math.ceil(duration*sr),count=Math.max(1,Math.min(2,decoder.buffer.numberOfChannels));
     const Offline=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
     const ctx=new Offline(count,frames,sr),clean={...liveClip,gain:1,fadeIn:0,fadeOut:0,muted:false};
     {const row=requestVariant(variantPlan(clean,null,entry,decoder.buffer,projectNow.bpm),decoder.buffer);if(row?.promise)await row.promise}
     planVoice(ctx,ctx.destination,clean,entry,decoder.buffer,liveClip.startBeat,liveClip.startBeat+clipLen(liveClip,libRef.current,projectNow.bpm),0,duration,60/projectNow.bpm,true,true);
     const rendered=await ctx.startRendering();
     const channels=Array.from({length:count},(_,i)=>rendered.getChannelData(i));
     const encoder=globalThis.__XenWaveCoreW01;if(!encoder?.encodeWav)throw Error('Wave Editor WAV encoder unavailable.');
     const bytes=encoder.encodeWav({channels,sampleRate:sr,frames:rendered.length},{format:'float32'});
     file=new File([bytes],name.replace(/[\\/:*?"<>|]/g,'_')+' · Multitrack edit.wav',{type:'audio/wav'});
    }
    clearTimeout(saveTimer.current);await saveProject(projectNow);
    engine.stop();setPlaying(false);
    const songParts=liveClip.songParts?songPartsForRender(liveClip.songParts,liveClip.inBeat,clipLen(liveClip,libRef.current,projectNow.bpm),cycleBeats(entry,liveClip,projectNow.bpm),Math.max(0,num(entry.loopStartSec,0)),naturalSec(entry),!!liveClip.reverse,60/projectNow.bpm):null;
    await __XenMultitrackRoundTrip.open(file,{materialRecipeJson,songParts,beatsPerBar:projectNow.beatsPerBar||4,clipId:liveClip.id,trackId:liveTrack.id,materialId:liveClip.materialId,identity:__XenMultitrackRoundTrip.clipIdentity(liveClip),startBeat:liveClip.startBeat,bpm:projectNow.bpm,name,label:'\u2702 Multitrack Clip \u00b7 Track '+(projectNow.tracks.indexOf(liveTrack)+1)+' \u00b7 Bar '+(Math.floor(liveClip.startBeat/Math.max(.5,projectNow.beatsPerBar||4))+1)});
   }catch(error){setStatus('Wave Editor handoff failed: '+String(error?.message||error));}
   finally{setBusy(false)}
  };
 /* ---- context menus ---- */
 const openMenu=(e,label,items)=>{e.preventDefault();e.stopPropagation();const r=e.currentTarget?.getBoundingClientRect?.();setMenu({x:e.clientX||r?.left||40,y:e.clientY||r?.bottom||40,label,items})};
 const beatFromEvent=(e,el)=>{const r=el.getBoundingClientRect();return Math.max(0,(e.clientX-r.left)/ppb)};
 const setFit=(c,fit,sourceBpm=c.sourceBpm,label)=>{const nc={...c,fit,sourceBpm};updClip(c.id,{fit,sourceBpm,lenBeats:cycleBeats(libMap.get(c.materialId),nc,project.bpm),repeats:undefined},label)};
 const fitItems=c=>[
  {label:'Original speed (real audio length)'+(c.fit==='natural'?' ✓':''),run:()=>setFit(c,'natural',c.sourceBpm,'Original speed')},
  {label:'Fit bars × beats to tempo'+(c.fit==='tempo'?' ✓':''),run:()=>setFit(c,'tempo',c.sourceBpm,'Fitted to tempo')},
  c.sourceBpm?{label:'Fit source tempo '+c.sourceBpm+' BPM'+(c.fit==='bpm'?' ✓':''),run:()=>setFit(c,'bpm',c.sourceBpm,'Source tempo '+c.sourceBpm)}:null,
  c.sourceBpm?{label:'Source tempo ×2 (octave)',run:()=>setFit(c,'bpm',Math.round(c.sourceBpm*200)/100,'Source tempo '+Math.round(c.sourceBpm*200)/100)}:null,
  c.sourceBpm?{label:'Source tempo ÷2 (octave)',run:()=>setFit(c,'bpm',Math.round(c.sourceBpm*50)/100,'Source tempo '+Math.round(c.sourceBpm*50)/100)}:null,
  {label:'Set source tempo …',run:()=>{const v=Number(window.prompt('Source tempo of this audio (BPM):',String(c.sourceBpm||project.bpm)));if(v>10&&v<999)setFit(c,'bpm',v,'Source tempo '+v)}}].filter(Boolean);
 const clipMenu=(e,t,c)=>{if(inGroup(c.id)){const ids=selIds();openMenu(e,ids.length+' clips',[{label:'Duplicate '+ids.length+' clips',key:'Ctrl+D',run:()=>duplicateClips(ids)},{label:'Copy '+ids.length+' clips',key:'Ctrl+C',run:()=>copyClips(ids)},{label:'Mute / unmute all',key:'M',run:()=>{const all=ids.every(id=>findClip(id)?.c.muted);patchClips(ids,()=>({muted:!all}),all?'Clips unmuted':'Clips muted')}},
   {label:'Stretch all ×2',run:()=>patchClips(ids,c=>warpPatch(c,(c.stretch||1)*2),'Stretched ×2')},{label:'Compress all ×½',run:()=>patchClips(ids,c=>warpPatch(c,(c.stretch||1)/2),'Compressed ×½')},{label:'Reset warp on all',run:()=>patchClips(ids,c=>({...warpPatch(c,1),warp:c.synth?'synth':undefined,pitch:undefined,reverse:undefined}),'Warp reset')},{label:'Match loudness of all (clip gains to −18 LUFS)',run:()=>matchLoudness(ids)},'-',
   {label:'Set loop to the selection',run:()=>{const {a,b}=groupBounds(ids);setLoop({start:a,end:b,on:true})}},{label:'Select none',run:()=>setGroup([])},'-',{label:'Delete '+ids.length+' clips',key:'Del',run:()=>removeClips(ids)}]);return}
  setSel(c.id);setTrackSel(t.id);const others=project.tracks.filter(x=>x.id!==t.id);openMenu(e,'Clip',[
  {label:'Duplicate',key:'Ctrl+D',run:()=>duplicateClip(c.id)},{label:'Split at cursor',key:'S',run:()=>splitClip(c.id),disabled:!(cursor>c.startBeat&&cursor<c.startBeat+len(c))},
   {label:'Copy',key:'Ctrl+C',run:()=>copyClip(c.id)},
   {label:'Move to now (cursor)',run:()=>updClip(c.id,{startBeat:Math.max(0,snap(cursor))},'Clip moved to '+fmtPos(Math.max(0,snap(cursor)),bpb))},
   (()=>{const e=libMap.get(c.materialId),dur=len(c)*60/project.bpm;const eligible=!c.reverse&&!(c.stretch&&Math.abs(c.stretch-1)>1e-4)&&!c.warp&&!c.pitch&&!(c.inBeat>1e-4)&&(!e||Math.abs(dur-naturalSec(e))<=Math.max(.08,naturalSec(e)*.03));const ml=eligible?globalThis.__XenMaterialStore?.getLinkMetaSync?.(c.materialId):null;const parts=[];if(ml?.layerCount>0)parts.push(ml.layerCount+' Spectral Layer'+(ml.layerCount===1?'':'s'));if(ml?.fxCount>0)parts.push(ml.fxCount+' FX');return {label:parts.length?'Open in WAV Editor ('+parts.join(' · ')+')…':'Open in WAV Editor…',icon:'wave-editor',run:()=>void openClipInWave(t,c),disabled:busy}})(),
   {label:c.muted?'Unmute clip':'Mute clip',key:'M',run:()=>updClip(c.id,{muted:!c.muted},c.muted?'Clip unmuted':'Clip muted')},'-',
  {label:'Loop material ×2',run:()=>updClip(c.id,{lenBeats:len(c)*2,repeats:undefined},'Length '+len(c)*2+' beats')},{label:'Length = one material cycle',run:()=>updClip(c.id,{lenBeats:cyc(c),repeats:undefined},'Length reset')},
  ...fitItems(c),'-',
  {label:'Stretch ×2 (twice as long)',run:()=>setStretch(c,(c.stretch||1)*2)},{label:'Compress ×½ (half as long)',run:()=>setStretch(c,(c.stretch||1)/2)},
  {label:'Stretch to whole bars',run:()=>{const L=len(c),bars=Math.max(1,Math.round(L/bpb));setStretch(c,(c.stretch||1)*bars*bpb/L,'Stretched to '+bars+' bar'+(bars>1?'s':''))},disabled:Math.abs(len(c)/bpb-Math.round(len(c)/bpb))<1e-6},
  {label:c.warp==='grain'?'Warp: tape (pitch follows speed)':'Warp: granular (keep the pitch)',run:()=>updClip(c.id,{warp:c.warp==='grain'?undefined:'grain'},c.warp==='grain'?'Tape warp':'Granular warp: pitch kept')},
  c.synth?{label:c.warp==='synth'?'Warp: tape (stretch the recorded audio)':'Warp: pattern (play it again at the new tempo)',run:()=>updClip(c.id,{warp:c.warp==='synth'?undefined:'synth'},c.warp==='synth'?'Tape warp':'Pattern warp: the '+(c.synth.kind==='drum'?'drums':'bass')+' engine renders it at the new tempo')}:null,
  {label:c.reverse?'Play forwards again':'Reverse (play backwards)',run:()=>updClip(c.id,{reverse:c.reverse?undefined:true},c.reverse?'Clip plays forwards':'Clip reversed')},
  {label:'Match loudness (clip gain to −18 LUFS)',run:()=>matchLoudness([c.id])},
  {label:'Normalize gain (peak to −1 dB)',run:()=>{const pk=audio.get(c.materialId)?.peaks;let m=0;if(pk)for(const v of pk)if(v>m)m=v;if(!(m>0)){setStatus('Nothing to normalize yet (audio still loading or silent).');return}const g=clamp(.891/m,0,2);updClip(c.id,{gain:g},'Clip gain '+g.toFixed(2)+(g>=2?' (limit reached)':''))}},
  {label:'Reset stretch, pitch and direction (original)',run:()=>resetWarp(c),disabled:!(c.stretch||c.warp||c.pitch||c.reverse)},'-',
  {label:'Crossfade with the overlapping clip',key:'X',run:()=>crossfade(c.id)},
  {label:'Fade in/out: 1 beat',run:()=>updClip(c.id,{fadeIn:1,fadeOut:1},'Fades 1 beat')},{label:'Fade shape: '+(c.fadeInShape==='eq'&&c.fadeOutShape==='eq'?'linear':'equal power'),run:()=>{const eq=!(c.fadeInShape==='eq'&&c.fadeOutShape==='eq');updClip(c.id,{fadeInShape:eq?'eq':undefined,fadeOutShape:eq?'eq':undefined},eq?'Fades: equal power':'Fades: linear')}},{label:'Fades off',run:()=>updClip(c.id,{fadeIn:0,fadeOut:0},'Fades off')},
  {label:'Set loop to this clip',run:()=>setLoop({start:c.startBeat,end:c.startBeat+len(c),on:true})},'-',
  ...others.slice(0,8).map(o=>({label:'Move to '+o.name,run:()=>moveClipToTrack(c.id,o.id)})),others.length?'-':null,
  {label:'Delete clip',key:'Del',run:()=>removeClip(c.id)}].filter(Boolean))};
 const laneMenu=(e,t)=>{const beat=snap(beatFromEvent(e,e.currentTarget));setTrackSel(t.id);openMenu(e,'Track lane',[
  {label:'Add "'+(libMap.get(pick)?.name||'material')+'" here',run:()=>addClipAt(t.id,beat),disabled:!libMap.get(pick)},{label:'Paste here',key:'Ctrl+V',run:()=>pasteAt(t.id,beat),disabled:!clipboard},
  {label:'Set cursor here',run:()=>{setCursor(beat);announce('Cursor '+fmtPos(beat,bpb))}},{label:'Play from here',run:()=>{setCursor(beat);void play(beat)}},'-',
  {label:'Loop start here',run:()=>setLoop({start:beat,end:Math.max(beat+step,project.loop.end)})},{label:'Loop end here',run:()=>setLoop({end:Math.max(project.loop.start+step,beat)})},'-',
  {label:'Add track below',run:()=>addTrack(t.id)}])};
 const trackMenu=(e,t)=>{setTrackSel(t.id);openMenu(e,'Track',[
  {label:t.mute?'Unmute':'Mute',run:()=>updTrack(t.id,{mute:!t.mute},(t.mute?'Unmuted ':'Muted ')+t.name)},{label:t.solo?'Solo off':'Solo',run:()=>updTrack(t.id,{solo:!t.solo},(t.solo?'Solo off ':'Solo ')+t.name)},
  {label:'Reset volume and pan',run:()=>updTrack(t.id,{volume:.8,pan:0},'Mixer reset')},'-',
  isFrozen(project,t)||project.tracks.some(x=>isFrozen(project,x)&&x.frozenBy===t.id)?{label:'Unfreeze track (restore the original)',run:()=>unfreezeTrack(t.id)}:{label:'Freeze track (render it, put it to sleep)',run:()=>void bounceTrack(t.id,true),disabled:busy||!t.clips.length},
  {label:'Bounce to a new track (keep the original)',run:()=>void bounceTrack(t.id,false),disabled:busy||!t.clips.length||isFrozen(project,t)},'-',
  {label:'Duplicate track',run:()=>duplicateTrack(t.id)},{label:'Move up',run:()=>moveTrack(t.id,-1)},{label:'Move down',run:()=>moveTrack(t.id,1)},{label:'Add track below',run:()=>addTrack(t.id)},'-',
  {label:'Delete track',run:()=>removeTrack(t.id)}])};
 const rulerMenu=e=>{const beat=snap(beatFromEvent(e,e.currentTarget));openMenu(e,'Timeline',[
  {label:'Set cursor here',run:()=>setCursor(beat)},{label:'Play from here',run:()=>{setCursor(beat);void play(beat)}},{label:'Add marker here',key:'B',run:()=>addMarker(beat)},'-',
  {label:'Loop start here',run:()=>setLoop({start:beat,end:Math.max(beat+step,project.loop.end)})},{label:'Loop end here',run:()=>setLoop({end:Math.max(project.loop.start+step,beat)})},
  {label:project.loop.on?'Loop off':'Loop on',key:'L',run:()=>setLoop({on:!project.loop.on})},'-',
  {label:'Export mixdown (song)',run:()=>exportMix('song'),disabled:busy||!songEnd},{label:'Export mixdown (loop)',run:()=>exportMix('loop'),disabled:busy},{label:'Export stems (loop range), zipped',run:()=>void exportStems('loop'),disabled:busy},{label:'Master the loop range in the Wave Editor',icon:'wave-editor',run:()=>void masterInWave('loop'),disabled:busy}])};
 /* ---- keyboard ---- */
 const onKey=e=>{if(e.target.closest?.('input,select,textarea,.xmt-menu'))return;const mod=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
  if(mod&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
  if(e.key===' '){e.preventDefault();if(e.repeat)return;playing?stop():void play();return}
  if(k==='l'&&!mod){setLoop({on:!project.loop.on});return}
  if(e.key==='Home'){setCursor(0);announce('Cursor to start');return}
  /* MT-END-02: End = cursor to the end of the song (the last clip end) */
  if(e.key==='End'){const b=songEndRef.current||0;setCursor(b);announce('Cursor to the song end '+fmtPos(b,bpb));return}
  if(mod&&k==='v'){e.preventDefault();pasteAt(trackSel||project.tracks[0]?.id,cursor);return}
  if(mod&&k==='a'){e.preventDefault();const all=project.tracks.flatMap(t=>t.clips.map(c=>c.id));setGroup(all);setSel(all[0]||null);announce(all.length+' clips selected');return}
  if(k==='b'&&!mod){addMarker(cursor);return}
  if((e.key==='['||e.key===']')){const ms=project.markers||[];const to=e.key===']'?ms.find(m=>m.beat>cursor+1e-6):[...ms].reverse().find(m=>m.beat<cursor-1e-6);if(to){setCursor(to.beat);announce('Marker '+(to.name||fmtPos(to.beat,bpb)))}return}
  if(e.key==='Escape'&&group.length){setGroup([]);return}
  if(group.length>1){const ids=selIds();
   if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeClips(ids)}
   else if(mod&&k==='d'){e.preventDefault();duplicateClips(ids)}
   else if(mod&&k==='c'){e.preventDefault();copyClips(ids)}
   else if(k==='m'&&!mod){const all=ids.every(id=>findClip(id)?.c.muted);patchClips(ids,()=>({muted:!all}),all?'Clips unmuted':'Clips muted')}
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const d=(e.shiftKey?bpb:step)*(e.key==='ArrowLeft'?-1:1),{a}=groupBounds(ids),dd=Math.max(-a,d);patchClips(ids,c=>({startBeat:Math.max(0,c.startBeat+dd)}),ids.length+' clips moved '+(dd>=0?'+':'')+dd+' beats')}
   return}
  if(!sel)return;const f=findClip(sel);if(!f)return;
  if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){const el=rootRef.current?.querySelector('[data-clip="'+sel+'"]');const r=el?.getBoundingClientRect();clipMenu({preventDefault(){},stopPropagation(){},clientX:r?.left??60,clientY:r?.bottom??60,currentTarget:el},f.t,f.c);return}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const d=(e.shiftKey?bpb:step)*(e.key==='ArrowLeft'?-1:1);const nb=Math.max(0,snap(f.c.startBeat+d));updClip(sel,{startBeat:nb},'Clip at '+fmtPos(nb,bpb))}
  else if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();const i=project.tracks.findIndex(t=>t.id===f.t.id)+(e.key==='ArrowUp'?-1:1);if(project.tracks[i])moveClipToTrack(sel,project.tracks[i].id)}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();removeClip(sel)}
  else if(mod&&k==='d'){e.preventDefault();duplicateClip(sel)}
  else if(mod&&k==='c'){e.preventDefault();copyClip(sel)}
  else if(k==='s'&&!mod){splitClip(sel)}
  else if(k==='x'&&!mod){crossfade(sel)}
  else if(k==='m'&&!mod){updClip(sel,{muted:!f.c.muted},f.c.muted?'Clip unmuted':'Clip muted')}
  else if(e.key==='+'||e.key==='='){const m=cyc(f.c);updClip(sel,{lenBeats:len(f.c)+m,repeats:undefined},'Length '+(len(f.c)+m)+' beats')}
  else if(e.key==='-'){const m=cyc(f.c);updClip(sel,{lenBeats:Math.max(step,len(f.c)-m),repeats:undefined},'Length '+Math.max(step,len(f.c)-m)+' beats')}};
 keyRef.current=onKey;
 /* ---- pointer: move (also across tracks), Alt = copy, edges = trim ---- */
 const trackAt=(x,y)=>{for(const el of document.elementsFromPoint(x,y)){const id=el.dataset?.lane;if(id)return id}return null};
 const pointerDown=(e,t,c)=>{if(e.button!==0)return;e.stopPropagation();setTrackSel(t.id);const edge=e.target.dataset?.edge||'move';
  if(e.shiftKey||e.ctrlKey||e.metaKey){/* toggle in the multi-selection */const cur=group.length>1?group:(sel?[sel]:[]),has=cur.includes(c.id),next=has?cur.filter(x=>x!==c.id):[...cur,c.id];setGroup(next);setSel(next.includes(c.id)?c.id:(next[0]||null));announce(next.length+' clips selected');return}
  if(!inGroup(c.id)){setGroup([]);setSel(c.id)}else setSel(c.id);
  e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:c.id,from:t.id,mode:edge,x:e.clientX,start:c.startBeat,len:len(c),inBeat:c.inBeat,fi:Math.min(num(c.fadeIn,0),len(c)/2),fo:Math.min(num(c.fadeOut,0),len(c)/2),copy:e.altKey&&edge==='move',moved:false,base:projectRef.current,target:t.id,gids:inGroup(c.id)&&edge==='move'?selIds():null,raf:0,pending:null,lastKey:''}};
 const applyClipDrag=d=>{if(!d||!d.pending)return;const ev=d.pending;d.pending=null;if(!d.moved&&Math.abs(ev.x-d.x)<3&&d.mode!=='move')return;const db=(ev.x-d.x)/ppb,base=d.base;
  const f=findClip(d.id,base);if(!f)return;let c={...fixedLen(f.c)};const mb=cyc(c);
  if(d.gids){/* group move: every selected clip shifts by the same snapped amount on its own track; Alt copies the whole group */
   if(Math.abs(ev.x-d.x)<3&&!d.moved)return;d.moved=true;const ids=d.gids,minStart=Math.min(...ids.map(id=>findClip(id,base)?.c.startBeat??Infinity)),dd=Math.max(-minStart,snap(d.start+db)-d.start);
   const key='g:'+dd;if(key===d.lastKey)return;d.lastKey=key;
   if(d.copy&&!d.cmap){d.cmap={};for(const id of ids)d.cmap[id]=uid('clip')}
   const tracks=base.tracks.map(t=>{const mine=t.clips.filter(x=>ids.includes(x.id));if(!mine.length)return t;
    const moved=mine.map(x=>({...fixedLen(x),startBeat:Math.max(0,x.startBeat+dd),id:d.copy?d.cmap[x.id]:x.id}));
    return {...t,clips:d.copy?[...t.clips,...moved]:t.clips.map(x=>ids.includes(x.id)?moved.find(m=>m.id===x.id):x)}});
   const next={...base,tracks};setProject(next);projectRef.current=next;d.dd=dd;return}
  if(d.mode==='move'){const tgt=trackAt(ev.x,ev.y)||d.target;if(Math.abs(ev.x-d.x)<3&&tgt===d.from&&!d.moved)return;d.moved=true;
   c.startBeat=Math.max(0,snap(d.start+db));const key='m:'+tgt+'|'+c.startBeat;if(key===d.lastKey)return;d.lastKey=key;
   d.target=tgt;setDropTrack(tgt!==d.from?tgt:null);
   if(d.copy)c={...c,id:d.cid||(d.cid=uid('clip'))};
   const tracks=base.tracks.map(t=>{let clips=t.clips;if(!d.copy&&t.id===d.from)clips=clips.filter(x=>x.id!==d.id);if(t.id===tgt)clips=[...clips.filter(x=>x.id!==c.id),c];return {...t,clips}});
   const next={...base,tracks};setProject(next);projectRef.current=next;return}
  d.moved=true;
  if(d.mode==='fi'||d.mode==='fo'){/* MTW-02: fade length follows the handle, free of the grid (fades are usually shorter than a grid step), at most half the clip */
   const r3=v=>Math.round(clamp(v,0,d.len/2)*1000)/1000;if(d.mode==='fi')c.fadeIn=r3(d.fi+db);else c.fadeOut=r3(d.fo-db);
   const key='f:'+c.fadeIn+'|'+c.fadeOut;if(key===d.lastKey)return;d.lastKey=key;
   const next=mapClips(base,x=>x.id===d.id?{...x,fadeIn:c.fadeIn,fadeOut:c.fadeOut}:x);setProject(next);projectRef.current=next;return}
  if(d.mode==='sr'||d.mode==='sl'){// ROOM4-07: lower half of an edge stretches / compresses (snaps to the grid, bar lines attract)
   const s0=f.c.stretch>0?f.c.stretch:1,end=d.start+d.len;let L=d.mode==='sr'?magnet(end+db)-d.start:end-clamp(magnet(d.start+db),0,end-step);
   L=Math.max(step,L);const st=clamp(s0*L/d.len,.05,20),fk=st/s0;L=d.len*fk;c.lenBeats=L;c.inBeat=d.inBeat*fk;c.stretch=Math.abs(st-1)<1e-9?undefined:st;if(d.mode==='sl')c.startBeat=Math.max(0,end-L);
   const key='s:'+c.startBeat+'|'+c.lenBeats+'|'+(c.stretch??1);if(key===d.lastKey)return;d.lastKey=key;
   const next=mapClips(base,x=>x.id===d.id?c:x);setProject(next);projectRef.current=next;return}
  if(d.mode==='r')c.lenBeats=Math.max(step,snap(d.start+d.len+db)-d.start);
  else{const end=d.start+d.len,ns=clamp(snap(d.start+db),0,end-step);c.startBeat=ns;c.lenBeats=end-ns;c.inBeat=((d.inBeat+(ns-d.start))%mb+mb)%mb}
  const key='t:'+c.startBeat+'|'+c.lenBeats+'|'+c.inBeat;if(key===d.lastKey)return;d.lastKey=key;
  const next=mapClips(base,x=>x.id===d.id?c:x);setProject(next);projectRef.current=next};
 const pointerMove=e=>{const d=drag.current;if(!d)return;d.pending={x:e.clientX,y:e.clientY};if(!d.raf)d.raf=requestAnimationFrame(()=>{d.raf=0;if(drag.current===d)applyClipDrag(d)})};
 const pointerUp=()=>{const d=drag.current;if(!d)return;if(d.raf){cancelAnimationFrame(d.raf);d.raf=0}applyClipDrag(d);drag.current=null;setDropTrack(null);if(!d.moved)return;const p=projectRef.current;projectRef.current=d.base;
  if(d.gids){commit(p,d.gids.length+' clips '+(d.copy?'copied ':'moved ')+((d.dd||0)>=0?'+':'')+(Math.round((d.dd||0)*1000)/1000)+' beats');if(d.copy&&d.cmap){const nid=d.gids.map(i=>d.cmap[i]);setGroup(nid);setSel(nid[0])}return}
  const f=findClip(d.copy?d.cid:d.id,p);if(d.mode==='fi'||d.mode==='fo'){commit(p,(d.mode==='fi'?'Fade in ':'Fade out ')+(f?(d.mode==='fi'?f.c.fadeIn:f.c.fadeOut):0)+' beats ('+FADE_NAME[(f&&(d.mode==='fi'?f.c.fadeInShape:f.c.fadeOutShape))||'']+')');return}
  commit(p,(d.mode==='sr'||d.mode==='sl')?'Clip '+((f?.c.stretch||1)>=(findClip(d.id,d.base)?.c.stretch||1)?'stretched':'compressed')+' to '+(f?Math.round(len(f.c)*1000)/1000:0)+' beats (×'+(Math.round((f?.c.stretch||1)*1000)/1000)+(f?.c.warp==='grain'?', pitch kept':', tape')+')':d.mode!=='move'?'Clip length '+(f?len(f.c):0)+' beats':(d.copy?'Clip copied to ':'Clip moved to ')+fmtPos(f?.c.startBeat??0,bpb)+(f&&f.t.id!==d.from?' on '+f.t.name:''));if(d.copy&&f)setSel(f.c.id)};
 /* ---- render ---- */
 totalRef.current=totalBeats;songEndRef.current=songEnd;
 /* Ruler: beats when there is room, otherwise every k-th bar (labels never collide when zoomed far out). */
 const barEvery=Math.max(1,Math.ceil(26/Math.max(1e-6,bpb*ppb))),barStarts=[];for(let k=0;k*bpb<=totalBeats+1e-9;k++)barStarts.push(k*bpb);
 const ticks=[];for(let b=0;b<=totalBeats;b+=1){const isBar=Math.abs(b/bpb-Math.round(b/bpb))<1e-9;if(!isBar&&ppb<10)continue;if(isBar&&Math.round(b/bpb)%barEvery)continue;
  ticks.push(u.jsx('div',{className:'tick'+(isBar?' barl':''),style:{left:b*ppb},children:isBar?u.jsx('span',{children:Math.round(b/bpb)+1}):null},'t'+b))}
 if(!Number.isInteger(bpb))for(const b of barStarts){if(Math.abs(b-Math.round(b))<1e-9)continue;const k=Math.round(b/bpb);if(k%barEvery)continue;ticks.push(u.jsx('div',{className:'tick barl',style:{left:b*ppb},children:u.jsx('span',{children:k+1})},'tb'+k))}
 const th=project.trackHeight,tier=th>=58?'':th>=34?' compact':' mini',nT=project.tracks.length;
 const parts=partBands(markers,totalBeats),partCols=partColors(markers);
 const laneWidth=totalBeats*ppb,selF=sel?findClip(sel):null,selT=project.tracks.find(t=>t.id===trackSel)||null;
 const clipView=(t,ti,c)=>{const e=libMap.get(c.materialId),a=e?audio.get(e.id):null,L=len(c),mb=cyc(c),w=Math.max(10,L*ppb);
  const bad=!e||a?.status==='error',state=!e?'source missing in library':a?.status==='error'?'cannot decode: '+a.error:a?.status==='ready'?'':'loading audio';
  const reps=[];for(let k=Math.ceil((c.inBeat+1e-9)/mb);(k*mb-c.inBeat)<L-1e-9&&reps.length<64;k++){const x=(k*mb-c.inBeat)*ppb;if(x>0)reps.push(u.jsx('span',{className:'rep',style:{left:x}},'r'+k))}
  const clipDurSec=L*60/project.bpm;
  const linkEligible=!c.reverse&&!(c.stretch&&Math.abs(c.stretch-1)>1e-4)&&!c.warp&&!c.pitch&&!(c.inBeat>1e-4)&&(!e||Math.abs(clipDurSec-naturalSec(e))<=Math.max(.08,naturalSec(e)*.03));
  const matLink=linkEligible?globalThis.__XenMaterialStore?.getLinkMetaSync?.(c.materialId):null;
  const matBadgeParts=[];if(matLink?.layerCount>0)matBadgeParts.push(matLink.layerCount+'L');if(matLink?.fxCount>0)matBadgeParts.push(matLink.fxCount+'FX');
  const matBadge=matBadgeParts.length?' ◈'+matBadgeParts.join('+'):'';
  const matDescParts=[];if(matLink?.layerCount>0)matDescParts.push(matLink.layerCount+' Spectral Layer'+(matLink.layerCount===1?'':'s'));if(matLink?.fxCount>0)matDescParts.push(matLink.fxCount+' Post-FX');
  const matDesc=matDescParts.join(' + ');
  const name=e?(e.name||'material'):'missing material',color=COLORS[ti%COLORS.length],wi=warpInfo(c,t),st=c.stretch>0?c.stretch:1,tag=matBadge+(Math.abs(st-1)>1e-9?' ⇔×'+(Math.round(st*100)/100):'')+(c.warp==='grain'?' ≈':'')+(c.warp==='synth'?' ♬':'')+(Math.abs(pitchCentsOf(c,t))>=.5?' ♪':'')+(c.reverse?' ◀':'');
  return u.jsxs('button',{type:'button','data-clip':c.id,'data-xmt-material-layers':matLink?.layerCount>0?String(matLink.layerCount):undefined,'data-xmt-material-fx':matLink?.fxCount>0?String(matLink.fxCount):undefined,className:'clip'+(bad?' bad':'')+(c.muted?' muted':''),role:'option','aria-selected':group.length>1?group.includes(c.id):sel===c.id,style:{left:c.startBeat*ppb,width:w,'--c':color},
   title:name+(state?' — '+state:'')+(matDesc?'\nNon-destructive Material Graph linked: '+matDesc+' (right-click → Open in WAV Editor to edit non-destructively)':'')+(wi?'\n'+wi:'')+(c.songParts?'\nSong parts: '+c.songParts.parts.map(q=>(q.n||q.l)+(q.subs?' ('+q.subs.map(r=>r.n||r.l).join(' ')+')':'')).join(' · '):'')+'\nDrag: move (also to another track) · Alt+drag: copy · upper half of an edge: trim / loop · lower half of an edge: stretch / compress · round handles: fade in / out · X: crossfade an overlap · right-click: options','aria-label':name+', '+t.name+', starts at '+fmtPos(c.startBeat,bpb)+', '+L+' beats'+(matDesc?', '+matDesc+' linked':'')+(c.muted?', muted':'')+(state?', '+state:''),
   onPointerDown:ev=>pointerDown(ev,t,c),onPointerMove:pointerMove,onPointerUp:pointerUp,onPointerCancel:pointerUp,onLostPointerCapture:pointerUp,onContextMenu:ev=>clipMenu(ev,t,c),onFocus:()=>{setSel(c.id);setTrackSel(t.id)},
   children:[u.jsx(ClipWave,{peaks:a?.peaks??null,inBeat:c.inBeat,len:L,mb,ppb,color,rev:!!c.reverse,fi:c.fadeIn,fo:c.fadeOut,fis:c.fadeInShape,fos:c.fadeOutShape}),c.songParts&&e?u.jsx(ClipParts,{sp:c.songParts,inBeat:c.inBeat,len:L,mb,ppb,a:Math.max(0,num(e.loopStartSec,0)),nat:naturalSec(e),rev:!!c.reverse}):null,u.jsx('span',{className:'nm',children:name+tag+(state?' · '+state:'')}),reps,
    u.jsx('span',{className:'eg l','data-edge':'l','aria-hidden':'true'}),u.jsx('span',{className:'eg r','data-edge':'r','aria-hidden':'true'}),
    u.jsx('span',{className:'eg s l','data-edge':'sl','aria-hidden':'true'}),u.jsx('span',{className:'eg s r','data-edge':'sr','aria-hidden':'true'}),
    /* MTW-02 fade handles: drag sideways to set the fade length (they sit at the end of the fade, never on the trim edge) */
    w>=44?u.jsx('span',{className:'fh','data-edge':'fi','data-xmt-fade':'in','aria-hidden':'true',style:{left:clamp(Math.min(c.fadeIn,L/2)*ppb,9,w/2-2)-5}}):null,
    w>=44?u.jsx('span',{className:'fh','data-edge':'fo','data-xmt-fade':'out','aria-hidden':'true',style:{right:clamp(Math.min(c.fadeOut,L/2)*ppb,9,w/2-2)-5}}):null]},c.id)};
 const tapeInfo=c=>{const e=libMap.get(c.materialId),a=e?audio.get(e.id):null;if(!a?.buffer)return a?.status==='error'?'Cannot decode: '+a.error:'';
  const r=regionOf(e,a.buffer),R=r.len/(cyc(c)*60/project.bpm),x='×'+R.toFixed(3),how=c.warp==='grain'?(Math.abs(R-1)>.001?'speed '+x+', pitch kept (granular)':'original speed'):(Math.abs(R-1)>.01?'tape '+x+' (pitch follows)':'original speed');
  if(c.fit==='natural')return 'Real length '+naturalSec(e).toFixed(2)+' s · '+how;if(c.fit==='bpm')return 'Tempo '+c.sourceBpm+' → '+project.bpm+' BPM · '+how+' · stored audio unchanged';
  return 'Material '+(Number(e.bpm)||'?')+' BPM fitted to '+project.bpm+' BPM · '+how};
 const numIn=(label,value,min,max,stepv,onv,w)=>u.jsxs('label',{title:TIP[label],children:[label,u.jsx('input',{type:'number',min,max,step:stepv,value:Math.round(value*1000)/1000,style:w?{width:w}:null,onChange:e=>onv(num(e.target.value,value))})]});
 const fadeShape=(dir,c)=>{const key=dir==='in'?'fadeInShape':'fadeOutShape';return u.jsxs('select',{value:c[key]||'','aria-label':'Fade '+dir+' shape','data-xmt-fade-shape':dir,title:'Shape of the fade '+dir+'. Linear: even slope (right for the same sound crossing itself). Equal power: stays loud in the middle (right for crossfades between different sounds). S-curve: soft start and end.',onChange:e=>updClip(c.id,{[key]:e.target.value||undefined},'Fade '+dir+': '+FADE_NAME[e.target.value||'']),children:[u.jsx('option',{value:'',children:'linear'}),u.jsx('option',{value:'eq',children:'equal power'}),u.jsx('option',{value:'s',children:'S-curve'})]},'fs'+dir)};
 const TIP={Tempo:'Project tempo in BPM (20–400). Clips in tempo-fit or source-tempo mode follow it by playback rate only.',
  Length:'Clip length in beats. Longer than the material: the material loops.',In:'Offset into the material in beats (where the clip starts reading).',
  Gain:'Clip gain (0–2, 1 = unchanged).',Stretch:'Stretch (>1) or compress (<1) this clip. 1 = original. Same as dragging the lower half of a clip edge. Nothing is rewritten: reset brings the original back.',
  'Pitch ct':'Granular pitch offset of this clip in cents (100 = one 12-EDO semitone, any value in between is fine). Independent of the speed.','Track pitch ct':'Granular pitch offset for every clip on this track, in cents.','Echo beats':'Echo time in beats (0 = off). Any value works: 0.5 = eighth, 0.75 = dotted eighth, 0.333 = triplet. It follows the project tempo.','Room s':'Length of the shared reverb room in seconds (one room for all tracks).','Fade in':'Fade-in length in beats (at most half the clip). Also: drag the round handle at the top left of the clip.','Fade out':'Fade-out length in beats (at most half the clip). Also: drag the round handle at the top right of the clip.'};
 return u.jsxs('div',{className:'xmt',ref:rootRef,tabIndex:-1,children:[
  u.jsx('div',{className:'sr','aria-live':'polite',role:'status',children:say}),
  band?u.jsx('div',{className:'band',style:{left:band.l,top:band.t,width:band.r-band.l,height:band.b-band.t}}):null,
  u.jsx(Menu,{menu,close:()=>{setMenu(null);rootRef.current?.querySelector('[data-clip="'+sel+'"]')?.focus({preventScroll:true})}}),
  u.jsxs('header',{className:'xmt-head',children:[
   u.jsx('div',{className:'xmt-brand',children:
    u.jsxs('div',{className:'xmt-head-copy',children:[
     u.jsx('div',{className:'xmt-eyebrow',children:'Room V · Arrangement'}),
     u.jsxs('div',{className:'xmt-title-row',children:[
      u.jsxs('svg',{className:'xmt-emblem',viewBox:'0 0 64 64',fill:'none','aria-hidden':'true',children:[
       u.jsxs('g',{fill:'#fde68a',fillOpacity:.18,stroke:'#fde68a',strokeOpacity:.82,strokeWidth:1.2,strokeLinejoin:'round',children:[
        u.jsx('polygon',{points:'32,3.5 37.5,10.2 26.5,10.2'}),
        u.jsx('polygon',{points:'60.5,32 53.8,37.5 53.8,26.5'}),
        u.jsx('polygon',{points:'32,60.5 26.5,53.8 37.5,53.8'}),
        u.jsx('polygon',{points:'3.5,32 10.2,26.5 10.2,37.5'}),
        u.jsx('polygon',{points:'11.85,11.85 20.47,12.70 12.70,20.47'}),
        u.jsx('polygon',{points:'52.15,11.85 43.53,12.70 51.30,20.47'}),
        u.jsx('polygon',{points:'11.85,52.15 20.47,51.30 12.70,43.53'}),
        u.jsx('polygon',{points:'52.15,52.15 43.53,51.30 51.30,43.53'})
       ]}),
       u.jsx('circle',{cx:32,cy:32,r:19.2,stroke:'#fde68a',strokeOpacity:.78,strokeWidth:1.25}),
       u.jsx('circle',{cx:32,cy:32,r:14.6,stroke:'#fde68a',strokeOpacity:.24,strokeWidth:1,strokeDasharray:'2.5 3.5'}),
       u.jsx('line',{x1:21,y1:25.5,x2:36.5,y2:25.5,stroke:'#fde68a',strokeOpacity:.92,strokeWidth:1.8,strokeLinecap:'round'}),
       u.jsx('line',{x1:25,y1:32,x2:43,y2:32,stroke:'#f59e0b',strokeOpacity:.88,strokeWidth:1.8,strokeLinecap:'round'}),
       u.jsx('line',{x1:22.5,y1:38.5,x2:39.5,y2:38.5,stroke:'#38bdf8',strokeOpacity:.82,strokeWidth:1.8,strokeLinecap:'round'}),
       u.jsx('line',{x1:32,y1:19.5,x2:32,y2:44.5,stroke:'#fafaf9',strokeOpacity:.88,strokeWidth:1.2}),
       u.jsx('circle',{cx:32,cy:32,r:2.1,fill:'#fde68a'})
      ]}),
      u.jsx('h2',{children:window.__XenTitleArt?u.jsx(window.__XenTitleArt.Title,{react:P,room:'multitrack',text:'Multitrack',height:32,smallHeight:25}):'Multitrack'})
     ]}),
     u.jsx('p',{className:'xmt-sub',children:'Arrange harvested material on free-meter tracks · Live Room and Mycelium sleep while open · Right-click anywhere for options.'})
    ]})
   }),
   u.jsxs('div',{className:'xmt-head-side',children:[
    u.jsxs('div',{className:'xmt-head-meta',children:[
     u.jsx('b',{children:nT}),' ',nT===1?'track':'tracks',' · ',u.jsx('b',{children:project.bpm}),' BPM · ',u.jsx('b',{children:bpb}),' beats/bar'
    ]}),
    u.jsxs('div',{className:'xmt-head-controls',children:[
     u.jsx(XmtProjects,{name:project.name,rev:projRev,actions:projectActions}),
     u.jsx('input',{type:'text',className:'xmt-title-input','aria-label':'Arrangement name',title:'Name of this arrangement (used for the mixdown file name)',value:project.name,onChange:e=>commit({...project,name:e.target.value.slice(0,100)})})
    ]})
   ]})
  ]}),
  u.jsxs('div',{className:'bar row',children:[
   u.jsx('button',{type:'button',onClick:playing?stop:()=>void play(),title:'Play from the cursor / stop · Space','aria-label':playing?'Stop (Space)':'Play from cursor (Space)',children:playing?'■ Stop':'▶ Play'}),
   u.jsx('button',{type:'button',onClick:()=>{setCursor(0);announce('Cursor to start')},title:'Cursor to the start · Home','aria-label':'Cursor to start (Home)',children:'⏮'}),
   u.jsx('button',{type:'button','aria-pressed':metro,onClick:toggleMetro,title:'Metronome: a click on every beat, a higher one on the bar line. It is only for you: never in the mixdown.','data-xmt-metro':'true',children:'♩ Click'}),
   u.jsx('button',{type:'button','aria-pressed':countIn,disabled:!metro,onClick:toggleCountIn,title:'Count-in: one bar of clicks before playback starts (needs the metronome)','data-xmt-countin':'true',children:'1-bar count-in'}),
   u.jsx('button',{type:'button',onClick:()=>addMarker(cursor),title:'Add a marker at the cursor · B','data-xmt-addmarker':'true',children:'⚑ Marker'}),
   u.jsx('button',{type:'button','aria-pressed':project.loop.on,onClick:()=>setLoop({on:!project.loop.on}),title:'Loop '+fmtPos(project.loop.start,bpb)+' – '+fmtPos(project.loop.end,bpb)+' (right-click the ruler to set it)',children:'⟳ Loop'}),
   u.jsx('button',{type:'button','aria-pressed':recording,onClick:recording?stop:()=>void startRec(),title:recording?'Stop recording and put it on a new track':'Record from an audio input (microphone or line in) from the cursor while the arrangement plays. Use headphones: the input is not monitored. The recording is kept as lossless float audio.','data-xmt-rec':'true',style:recording?{background:'#dc2626',borderColor:'#dc2626',color:'#fff'}:null,disabled:!recording&&busy,children:recording?'■ Stop rec':'● Rec'}),
   recording?u.jsx('div',{className:'meter in','aria-hidden':'true','data-xmt-input-meter':'true',title:'Level of the audio input while recording, −60 to +6 dBFS (the mark is 0 dBFS). The frame turns red once the input has clipped: lower the input gain and record again.',children:u.jsx('i',{ref:inMeterRef})}):null,
   u.jsxs('select',{value:recDevice,disabled:recording,'aria-label':'Recording input',title:'Audio input for recording (names appear after the first permission)','data-xmt-rec-input':'true',onChange:e=>{setRecDevice(e.target.value);try{localStorage.setItem('xensonar.mt.recdev',e.target.value)}catch{}},children:[u.jsx('option',{value:'',children:'Default input'}),...inputs.filter(d=>d.deviceId&&d.deviceId!=='default').map(d=>u.jsx('option',{value:d.deviceId,children:d.label||'Input '+d.deviceId.slice(0,6)},d.deviceId))]}),
   u.jsxs('label',{title:'Round-trip latency in milliseconds (output + input). The recording is moved earlier by this amount so that it lines up with what you heard. Start with the preset and nudge it by ear.',children:['Latency ms',u.jsx('input',{type:'number',min:0,max:500,step:1,value:latencyMs,'data-xmt-rec-latency':'true',onChange:e=>{const v=clamp(num(e.target.value,0),0,500);setRecLat(v);try{localStorage.setItem('xensonar.mt.reclat',String(v))}catch{}}})]}),
   u.jsx('span',{className:'muted',children:'Cursor '+fmtPos(cursor,bpb)}),
   u.jsx(XmtTempo,{value:project.bpm,onCommit:v=>commit(retempo(project,clamp(v,20,400)))}),
   u.jsxs('label',{title:'Free: 3, 5, 7, 3.5 … beats per bar',children:['Beats/bar',u.jsx('input',{type:'number',min:.5,max:64,step:.5,value:bpb,onChange:e=>commit({...project,beatsPerBar:clamp(num(e.target.value,bpb),.5,64)})})]}),
   u.jsxs('label',{title:'Grid = 1/N beat, N free (2, 3, 5, 7 …)',children:['Grid 1/',u.jsx('input',{type:'number',min:1,max:64,step:1,value:project.grid.div,onChange:e=>commit({...project,grid:{...project.grid,div:clamp(Math.round(num(e.target.value,4)),1,64)}})}),'beat']}),
   u.jsx('button',{type:'button','aria-pressed':follow,'data-xmt-follow':'true',title:'Follow: while playing, the view turns the page when the playhead leaves it',onClick:()=>{const v=!follow;setFollow(v);try{localStorage.setItem('xensonar.multitrack.follow',v?'1':'0')}catch{}announce(v?'Follow on':'Follow off')},children:'Follow'}),
   u.jsx('button',{type:'button','aria-pressed':project.grid.snap,title:'Snap clips, cursor and edges to the grid',onClick:()=>commit({...project,grid:{...project.grid,snap:!project.grid.snap}},project.grid.snap?'Snap off':'Snap on'),children:'Snap'}),
      u.jsx('button',{type:'button',onClick:undo,title:'Undo · Ctrl+Z','aria-label':'Undo (Ctrl+Z)',children:'↶'}),u.jsx('button',{type:'button',onClick:redo,title:'Redo · Ctrl+Shift+Z','aria-label':'Redo (Ctrl+Shift+Z)',children:'↷'}),
   u.jsx('button',{type:'button','aria-pressed':listView,title:'Show all clips as an editable table (keyboard and screen reader friendly)',onClick:()=>setListView(v=>{const n=!v;try{localStorage.setItem('xensonar.mt.listview',n?'1':'0')}catch{}return n}),children:'List view'})]}),
  u.jsxs('div',{className:'bar row',children:[
   u.jsxs('label',{children:['Material',u.jsxs('select',{value:pick,onChange:e=>setPick(e.target.value),title:'Material from the library to place · double-click a track to insert it there','aria-label':'Material from the library',children:[
    lib.length?null:u.jsx('option',{value:'',children:'Library empty: send material from the Forge or Loop-Rec first'}),
    ...lib.map(e=>u.jsx('option',{value:e.id,children:(e.name||e.id)+' · '+matBeats(e)+' beats'+(e.bpm?' · '+e.bpm+' BPM':'')+(e.sessionTake?' · take':'')},e.id))]})]}),
   u.jsx('button',{type:'button',onClick:()=>addClipAt(trackSel,cursor),title:'Place the chosen material on the selected track at the cursor',disabled:!lib.length,children:'+ Clip at cursor'}),u.jsx('button',{type:'button',onClick:()=>addTrack(trackSel),title:'Add an empty track below the selected one',children:'+ Track'}),
   /* ROOM4-08: drum and bass patterns as direct sources (rendered by their own owners, no recording step) */
   u.jsxs('select',{value:'',disabled:busy||!rhythm.drums.length,'aria-label':'Add a drum pattern as a new track','data-xmt-add-drums':'true',title:rhythm.ready?'Render a drum pattern from the Live Room library and lay it on a new track at the cursor. It follows the project tempo; the pattern itself is not changed.':'Open the Live Room once so the drum library is available.',onChange:e=>{const id=e.target.value;if(id)void addRhythm('drum',id)},children:[u.jsx('option',{value:'',children:'+ Drums …'}),...rhythm.drums.map(d=>u.jsx('option',{value:d.id,children:d.name},d.id))]}),
   u.jsxs('select',{value:'',disabled:busy||!rhythm.bass.length,'aria-label':'Add a bass pattern as a new track','data-xmt-add-bass':'true',title:rhythm.ready?'Render a bass pattern or saved bass clip with the current bass sound and lay it on a new track at the cursor.':'Open the Live Room once so the bass library is available.',onChange:e=>{const id=e.target.value;if(id)void addRhythm('bass',id)},children:[u.jsx('option',{value:'',children:'+ Bass …'}),...rhythm.bass.map(d=>u.jsx('option',{value:d.id,children:d.name},d.id))]}),

   u.jsx('button',{type:'button',disabled:busy,onClick:()=>importRef.current?.click(),title:'Import audio files: each becomes a new track; tempo is detected and the clip is beat-aligned and fitted to the session tempo by playback rate (the file itself is kept unchanged).',children:'⤒ Import audio'}),
   u.jsx('input',{type:'file',ref:importRef,accept:'audio/*,audio/mpeg,.wav,.mp3,.ogg,.flac,.m4a,.aac',multiple:true,style:{display:'none'},onChange:e=>{const f=e.target.files;void importFiles(f);e.target.value=''}}),
   u.jsx('span',{style:{flex:1}}),
   u.jsxs('label',{children:['Master',u.jsx('input',{type:'range',min:0,max:1.5,step:.01,value:project.master.volume,title:'Master volume of the arrangement '+gainDb(project.master.volume),'aria-label':'Master volume','aria-valuetext':gainDb(project.master.volume),onChange:e=>commit({...project,master:{...project.master,volume:num(e.target.value,.9)}})})]}),
   /* MT-MASTER-01: master strip (Glue · Tape · Air · Limit) – listening and mixdown alike; stems stay raw */
   ...(()=>{const ms=project.master.strip||MASTER_STRIP_DEF,setMs=(patch,label)=>{const cur=projectRef.current||project;commit({...cur,master:{...cur.master,strip:{...(cur.master.strip||MASTER_STRIP_DEF),...patch}}},label)},/* from the CURRENT project: two quick changes must not overwrite each other */
     rng=(key,label,min,max,step,val,txt,title)=>u.jsxs('label',{className:'xmt-ms',title,children:[label,u.jsx('input',{type:'range',min,max,step,value:val,'aria-label':'Master '+label,'aria-valuetext':txt,'data-xmt-master-strip':key,onChange:e=>setMs({[key]:num(e.target.value,val)})}),u.jsx('small',{children:txt})]});
    return [u.jsx('button',{type:'button','aria-pressed':!!ms.on,'data-xmt-master-fx':'true',title:'Master strip: Glue (bus compressor), Tape (saturation), Air (high shelf), Limit (ceiling). Works for listening and for the mixdown; stems stay raw.',onClick:()=>setMs({on:!ms.on},ms.on?'Master FX off':'Master FX on'),children:'Master FX'}),
     ...(ms.on?[rng('glue','Glue',0,1,.01,ms.glue,Math.round(ms.glue*100)+'%','Bus compressor: holds the tracks together; more = denser'),
       rng('tape','Tape',0,1,.01,ms.tape,ms.tape>0?Math.round(ms.tape*100)+'%':'off','Soft saturation (oversampled): warmth and density, at the top it really drives'),
       rng('air','Air',-6,9,.5,ms.air,(ms.air>0?'+':'')+ms.air.toFixed(1)+' dB','High shelf at 9 kHz: plus = air and shine, minus = warm and dark'),
       rng('ceil','Limit',-12,-.1,.1,ms.ceil,ms.ceil.toFixed(1)+' dB','Limiter ceiling: nothing goes above it; lower = louder and harder')]:[])]})(),
   u.jsx('div',{className:'meter','aria-hidden':'true',title:'Master level of the arrangement, −60 to +6 dBFS (the mark is 0 dBFS). Red: above 0 dBFS.','data-xmt-master-meter':'true',children:u.jsx('i',{ref:meterRef})}),
   u.jsx('button',{type:'button',className:'pk',ref:peakRef,'data-xmt-peak':'true',title:'Highest master peak since playback started (sample peak before the Live Room master). Click to reset. The mixdown status line gives the exact loudness and true peak of the file.',onClick:resetPeak,children:'peak —'}),
   u.jsxs('select',{value:exportFormat,title:'Export format (mixdown and stems): 16-bit with TPDF dither, 24-bit, or 32-bit float (lossless headroom)',onChange:e=>{const v=e.target.value;setExportFormat(v);try{localStorage.setItem('xensonar.mt.exportfmt',v)}catch{}},'aria-label':'Mixdown format','data-xmt-export-format':'true',children:[u.jsx('option',{value:'pcm16',children:'WAV 16-bit (dither)'}),u.jsx('option',{value:'pcm24',children:'WAV 24-bit'}),u.jsx('option',{value:'float32',children:'WAV 32-bit float'})]}),
   u.jsxs('select',{value:exportFinish,title:'Loudness of the mixdown file (ITU-R BS.1770 / EBU R128). As mixed: nothing is changed, the status line only reports loudness and true peak. With a target the file is brought there by gain; if the peaks would pass −1 dBTP, the Wave Editor limiter holds them. Playback is not changed.',onChange:e=>{const v=e.target.value;setExportFinish(v);try{localStorage.setItem('xensonar.mt.exportfinish',v)}catch{}},'aria-label':'Mixdown loudness','data-xmt-export-finish':'true',children:[u.jsx('option',{value:'',children:'As mixed'}),u.jsx('option',{value:'lufs-14',children:'−14 LUFS (streaming)'}),u.jsx('option',{value:'lufs-16',children:'−16 LUFS (podcast)'}),u.jsx('option',{value:'lufs-23',children:'−23 LUFS (EBU R128)'})]}),
   u.jsx('button',{type:'button',disabled:busy||!songEnd,title:'Render the song (or the loop range when Loop is on) offline to a 48 kHz WAV file',onClick:()=>exportMix(project.loop.on?'loop':'song'),children:busy?'Rendering …':'⤓ Mixdown'+(project.loop.on?' (loop)':'')}),
   u.jsx('button',{type:'button',disabled:busy||!songEnd,'aria-label':'More export options','data-xmt-export-more':'true',title:'More: stems (one file per track, zipped) · open the mixdown in the Wave Editor for mastering',onClick:exportMenu,children:'⋯'})]}),
  status?u.jsx('div',{className:'warn',role:'alert',style:{margin:'4px 2px'},children:status}):null,
  listView?u.jsx('div',{className:'bar',children:u.jsx('table',{children:u.jsxs('tbody',{children:[
   u.jsxs('tr',{children:['Track','Material','Start (beat)','Position','Length','In','Gain','Fade in','Fade out','',''].map((h,i)=>u.jsx('th',{children:h},i))}),
   ...project.tracks.flatMap(t=>t.clips.map(c=>u.jsxs('tr',{children:[u.jsx('td',{children:t.name}),u.jsx('td',{children:libMap.get(c.materialId)?.name||u.jsx('span',{className:'err',children:'missing'})}),
    u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Start beat',value:c.startBeat,onChange:e=>updClip(c.id,{startBeat:Math.max(0,num(e.target.value,c.startBeat))})})}),
    u.jsx('td',{children:fmtPos(c.startBeat,bpb)}),
    u.jsx('td',{children:u.jsx('input',{type:'number',min:step,step,'aria-label':'Length in beats',value:len(c),onChange:e=>updClip(c.id,{lenBeats:Math.max(step,num(e.target.value,len(c))),repeats:undefined})})}),
    u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Offset into material (beats)',value:c.inBeat,onChange:e=>updClip(c.id,{inBeat:Math.max(0,num(e.target.value,c.inBeat))})})}),
    u.jsx('td',{children:u.jsx('input',{type:'number',min:0,max:2,step:.05,'aria-label':'Clip gain',value:c.gain,onChange:e=>updClip(c.id,{gain:clamp(num(e.target.value,1),0,2)})})}),
    u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Fade in (beats)',value:c.fadeIn,onChange:e=>updClip(c.id,{fadeIn:Math.max(0,num(e.target.value,0))})})}),
    u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Fade out (beats)',value:c.fadeOut,onChange:e=>updClip(c.id,{fadeOut:Math.max(0,num(e.target.value,0))})})}),
    u.jsx('td',{children:u.jsx('button',{type:'button','aria-pressed':c.muted,onClick:()=>updClip(c.id,{muted:!c.muted}),title:'Mute this clip · M',children:'Mute'})}),
    u.jsx('td',{children:u.jsx('button',{type:'button',onClick:()=>removeClip(c.id),title:'Remove this clip (the material stays in the library) · Delete','aria-label':'Remove clip',children:'Remove'})})]},c.id)))]})})}):null,
  u.jsxs('div',{className:'twrap',children:[u.jsxs('div',{className:'tracks',id:'xmt-tracks',ref:scrollRef,onScroll:updateRail,role:'listbox','aria-label':'Arrangement timeline. Arrows move the selected clip (Shift: a bar, Up/Down: other track); S split; Ctrl+D duplicate; Ctrl+C/V copy and paste; M mute; Delete removes; +/- loop length; L loop; Space plays; context menu key opens options.',children:[
   u.jsxs('div',{className:'trk rr',ref:rulerRef,children:[u.jsx('div',{className:'hdr',title:'Bars · click the ruler to set the cursor · right-click it for loop and export',children:u.jsx('span',{className:'muted',children:'Bars · right-click: loop, export'})}),
    u.jsxs('div',{className:'ruler',title:'Click: set the cursor · right-click: play from here, loop start/end, mixdown',style:{width:laneWidth},onClick:e=>{const b=snap(beatFromEvent(e,e.currentTarget));setCursor(b);announce('Cursor '+fmtPos(b,bpb))},onContextMenu:rulerMenu,children:[...parts.map(q=>u.jsx('div',{className:'part','data-xmt-part':q.id,style:{left:q.a*ppb,width:(q.b-q.a)*ppb,background:q.color+'38'}},'p'+q.id)),...ticks,...markers.map((m,mi)=>u.jsx('button',{type:'button',className:'mk',style:{left:m.beat*ppb,...(partCols[mi]?{borderLeftColor:partCols[mi],color:partCols[mi]}:null)},title:(m.name||'Marker')+' · '+fmtPos(m.beat,bpb)+'\nClick: cursor here · double-click: rename · right-click: options and part colour · keys [ and ] jump, B adds',onClick:ev=>{ev.stopPropagation();setCursor(m.beat);announce('Marker '+(m.name||fmtPos(m.beat,bpb)))},onDoubleClick:ev=>{ev.stopPropagation();renameMarker(m)},onContextMenu:ev=>{ev.stopPropagation();markerMenu(ev,m)},children:u.jsx('span',{children:m.name||''})},m.id)),
     u.jsx('div',{className:'loopr'+(project.loop.on?'':' off'),style:{left:project.loop.start*ppb,width:Math.max(2,(project.loop.end-project.loop.start)*ppb)},title:'Loop region'}),u.jsx('div',{className:'cur',style:{left:cursor*ppb}})]})]}),
   ...project.tracks.flatMap((t,ti)=>[u.jsxs('div',{className:'trk'+tier+(isFrozen(project,t)?' frozen':''),style:{height:th},onClick:()=>setTrackSel(t.id),children:[
    u.jsxs('div',{className:'hdr',onContextMenu:e=>trackMenu(e,t),style:{boxShadow:'inset 3px 0 0 '+(trackSel===t.id?'#fde68a':COLORS[ti%COLORS.length]+'55')},children:[u.jsx('span',{className:'tn',children:t.name+(t.eq?' · EQ':'')+(isFrozen(project,t)?' · ❄ frozen':'')}),
     u.jsx('span',{className:'tm','aria-hidden':'true','data-xmt-track-meter':t.id,children:u.jsx('i',{ref:el=>{if(el)trackMeters.current.set(t.id,el);else trackMeters.current.delete(t.id)}})}),
     u.jsxs('div',{className:'row',children:[u.jsx('input',{type:'text','aria-label':'Track name',title:'Track name',value:t.name,onChange:e=>updTrack(t.id,{name:e.target.value.slice(0,60)})}),
      u.jsx('button',{type:'button','aria-pressed':t.mute,title:'Mute track','aria-label':'Mute '+t.name,onClick:()=>updTrack(t.id,{mute:!t.mute},(t.mute?'Unmuted ':'Muted ')+t.name),children:'M'}),
      u.jsx('button',{type:'button','aria-pressed':t.solo,title:'Solo track','aria-label':'Solo '+t.name,onClick:()=>updTrack(t.id,{solo:!t.solo},(t.solo?'Solo off ':'Solo ')+t.name),children:'S'}),
      u.jsx('button',{type:'button','aria-label':'Track options for '+t.name,title:'Track options (also: right-click the track header)',onClick:e=>trackMenu(e,t),children:'⋯'})]}),
     u.jsxs('div',{className:'row',children:[u.jsxs('label',{children:['Vol',u.jsx('input',{type:'range',min:0,max:1.5,step:.01,value:t.volume,title:'Track volume '+gainDb(t.volume)+' · double-click: back to the default','aria-label':'Volume '+t.name,'aria-valuetext':gainDb(t.volume),onChange:e=>updTrack(t.id,{volume:num(e.target.value,t.volume)}),onDoubleClick:()=>updTrack(t.id,{volume:.8},'Volume reset')})]}),
      u.jsxs('label',{children:['Pan',u.jsx('input',{type:'range',min:-1,max:1,step:.01,value:t.pan,title:'Track pan '+(Math.abs(t.pan)<.005?'centre':Math.round(Math.abs(t.pan)*100)+(t.pan<0?' left':' right'))+' · double-click: centre','aria-label':'Pan '+t.name,onChange:e=>updTrack(t.id,{pan:num(e.target.value,t.pan)}),onDoubleClick:()=>updTrack(t.id,{pan:0},'Pan centred')})]}),
      u.jsxs('label',{title:TIP['Track pitch ct'],children:['♪',u.jsx('input',{type:'number',min:-2400,max:2400,step:1,value:Math.round(num(t.pitch,0)),style:{width:54},'aria-label':'Pitch of '+t.name+' in cents',onChange:e=>updTrack(t.id,{pitch:clamp(num(e.target.value,0),-2400,2400)})})]})]})]}),
    u.jsx('div',{className:'lane'+(dropTrack===t.id?' drop':''),'data-lane':t.id,style:{width:laneWidth},onContextMenu:e=>laneMenu(e,t),onPointerDown:startBand,
     onDoubleClick:e=>{if(e.target===e.currentTarget)addClipAt(t.id,beatFromEvent(e,e.currentTarget))},children:[...parts.map(q=>u.jsx('div',{className:'part',style:{left:q.a*ppb,width:(q.b-q.a)*ppb,background:q.color+'17'}},'p'+q.id)),...t.clips.map(c=>clipView(t,ti,c))]})]},t.id),
    autoLane&&autoLane.tid===t.id?(()=>{const name=autoLane.name,sp=AUTO[name],pts=t.auto?.[name]||[],H=96,g=autoGeo(name,laneWidth,H),W=Math.max(1,laneWidth);
     const line=pts.length?[`0,${g.yOf(pts[0].v)}`,...pts.map(q=>`${q.b*ppb},${g.yOf(q.v)}`),`${W},${g.yOf(pts[pts.length-1].v)}`].join(' '):'';
     const readout=v=>sp.log?Math.round(v)+' Hz':(Math.round(v*100)/100)+(name==='volume'?' ×':'');
     return u.jsxs('div',{className:'trk auto',style:{height:H},'data-xmt-auto-row':t.id+'|'+name,children:[
      u.jsxs('div',{className:'hdr',children:[u.jsx('span',{className:'tn',children:t.name+' · '+sp.label}),u.jsxs('div',{className:'row',children:[u.jsx('span',{className:'muted',children:'at cursor '+readout(autoValue(pts,sp,cursor))}),
       u.jsx('button',{type:'button',disabled:!pts.length,onClick:()=>commit(setAutoPts(project,t.id,name,[]),sp.label+' curve removed'),title:'Remove this curve; the knob is in charge again',children:'Clear'}),u.jsx('button',{type:'button',onClick:()=>setAutoLane(null),title:'Hide the lane (the curve stays)',children:'Hide'})]})]}),
      u.jsxs('svg',{className:'autol','data-xmt-auto-svg':'true',width:W,height:H,style:{width:laneWidth,height:H,display:'block',touchAction:'none',cursor:'crosshair'},onPointerDown:ev=>autoPointerDown(ev,t,name),onPointerMove:autoPointerMove,onPointerUp:autoPointerUp,onPointerCancel:autoPointerUp,onLostPointerCapture:autoPointerUp,onDoubleClick:ev=>{const i=autoNearest(ev,t,name);if(i>=0){ev.stopPropagation();autoDelete(t,name,i)}},onContextMenu:ev=>{ev.preventDefault();const i=autoNearest(ev,t,name);if(i>=0)autoDelete(t,name,i)},children:[
       u.jsx('line',{x1:0,x2:W,y1:g.yOf(sp.def),y2:g.yOf(sp.def),stroke:'#57534e','stroke-dasharray':'4 4'}),pts.length?u.jsx('polyline',{points:line,fill:'none',stroke:'#38bdf8','stroke-width':2}):u.jsx('text',{x:10,y:H/2,fill:'#78716c','font-size':12,children:'Click here to add the first point · drag to move · double-click a point to delete'}),
       ...pts.map((q,i)=>u.jsx('circle',{cx:q.b*ppb,cy:g.yOf(q.v),r:5,fill:'#fde68a',stroke:'#0c0a09','data-i':i,style:{cursor:'grab'},children:u.jsx('title',{children:'beat '+(Math.round(q.b*100)/100)+' · '+readout(q.v)})},i))]})]},t.id+'|auto')})():null]).filter(Boolean),
   u.jsx('div',{className:'ph',ref:phRef})]}),
   u.jsxs('div',{className:'rail v',ref:railRef,role:'scrollbar',tabIndex:0,'aria-orientation':'vertical','aria-controls':'xmt-tracks','aria-valuemin':0,'aria-valuemax':nT,'aria-valuenow':Math.round((scrollRef.current?.scrollTop??0)/th),
    'aria-label':'Track overview: drag the window to scroll, drag its top or bottom edge to change how many tracks are in view, click to jump, double-click shows all tracks. Keys: arrows scroll, Shift+arrows or plus/minus zoom, Enter shows all.',
    title:'Tracks · drag = scroll · drag top/bottom edge = how many tracks are in view (all … one) · click = jump · double-click = all tracks',onPointerDown:e=>railDown(e,'y','jump'),onPointerMove:railMove,onPointerUp:railUp,onPointerCancel:railUp,onLostPointerCapture:railUp,onDoubleClick:()=>railFit('y'),onKeyDown:e=>railKey(e,'y'),children:[
    ...project.tracks.map((t,i,a)=>u.jsx('i',{className:t.clips.length?'full':'',style:{top:(i/a.length*100)+'%',height:'calc('+(100/a.length)+'% - '+(a.length>40?0:2)+'px)',background:COLORS[i%COLORS.length]}},t.id)),
    u.jsxs('div',{className:'thumb',ref:thumbRef,onPointerDown:e=>railDown(e,'y','move'),children:[u.jsx('b',{className:'t',onPointerDown:e=>railDown(e,'y','resize-start')}),u.jsx('b',{className:'e',onPointerDown:e=>railDown(e,'y','resize-end')})]})]}),
   u.jsxs('div',{className:'rail h',ref:hrailRef,role:'scrollbar',tabIndex:0,'aria-orientation':'horizontal','aria-controls':'xmt-tracks','aria-valuemin':0,'aria-valuemax':Math.round(totalBeats),'aria-valuenow':Math.round((scrollRef.current?.scrollLeft??0)/ppb),
    'aria-label':'Timeline overview: drag the window to scroll, drag its left or right edge to zoom, click to jump, double-click shows the whole arrangement. Keys: arrows scroll by a bar, Shift+arrows or plus/minus zoom, Enter shows all.',
    title:'Timeline · drag = scroll · drag left/right edge = zoom · click = jump · double-click = whole arrangement · Ctrl+wheel over the tracks = zoom',onPointerDown:e=>railDown(e,'x','jump'),onPointerMove:railMove,onPointerUp:railUp,onPointerCancel:railUp,onLostPointerCapture:railUp,onDoubleClick:()=>railFit('x'),onKeyDown:e=>railKey(e,'x'),children:[
    ...barStarts.filter((b,k)=>k%Math.max(1,Math.ceil(barStarts.length/64))===0).map(b=>u.jsx('s',{style:{left:(b/totalBeats*100)+'%'}},'b'+b)),
    project.loop.on?u.jsx('em',{style:{left:(project.loop.start/totalBeats*100)+'%',width:((project.loop.end-project.loop.start)/totalBeats*100)+'%'}}):null,
    ...project.tracks.flatMap((t,ti)=>t.clips.slice(0,64).map(c=>u.jsx('i',{style:{left:(c.startBeat/totalBeats*100)+'%',width:'max(2px,'+(len(c)/totalBeats*100)+'%)',top:'calc(3px + '+(ti/nT)+' * (100% - 6px))',height:'max(2px,calc((100% - 6px) / '+nT+' - 1px))',background:COLORS[ti%COLORS.length]}},c.id))),
    u.jsxs('div',{className:'thumb',ref:hthumbRef,onPointerDown:e=>railDown(e,'x','move'),children:[u.jsx('b',{className:'l',onPointerDown:e=>railDown(e,'x','resize-start')}),u.jsx('b',{className:'r',onPointerDown:e=>railDown(e,'x','resize-end')})]})]})]}),
  group.length>1?u.jsxs('div',{className:'bar row','data-xmt-group':String(group.length),children:[u.jsx('strong',{children:group.length+' clips selected'}),u.jsx('span',{className:'muted',children:'drag one to move all · Del removes · Ctrl+D duplicates · Ctrl+C copies · Esc clears'}),
   u.jsx('button',{type:'button',onClick:()=>{const ids=selIds(),all=ids.every(id=>findClip(id)?.c.muted);patchClips(ids,()=>({muted:!all}),all?'Clips unmuted':'Clips muted')},title:'Mute / unmute all selected · M',children:'Mute'}),
   u.jsx('button',{type:'button',onClick:()=>duplicateClips(selIds()),title:'Duplicate the whole selection after itself · Ctrl+D',children:'Duplicate'}),
   u.jsx('button',{type:'button',onClick:()=>copyClips(selIds()),title:'Copy · Ctrl+C, paste at the cursor with Ctrl+V',children:'Copy'}),
   u.jsx('button',{type:'button',onClick:()=>matchLoudness(selIds()),'data-xmt-level':'true',title:'Bring every selected clip to the same loudness (−18 LUFS, measured like the mixdown: ITU-R BS.1770) with its clip gain. Nothing is rendered.',children:'Match loudness'}),
   u.jsx('button',{type:'button',onClick:()=>{const {a,b}=groupBounds(selIds());setLoop({start:a,end:b,on:true})},title:'Loop exactly the selected region',children:'Loop it'}),
   u.jsx('button',{type:'button',onClick:()=>removeClips(selIds()),title:'Remove all selected clips (the material stays in the library) · Delete',children:'Remove'}),
   u.jsx('button',{type:'button',onClick:()=>setGroup([]),children:'Select none'})]}):
  selF?u.jsxs('div',{className:'bar row',children:[u.jsx('strong',{children:libMap.get(selF.c.materialId)?.name||'missing material'}),
   u.jsx('span',{className:'muted',children:'on '+selF.t.name+' · starts '+fmtPos(selF.c.startBeat,bpb)}),
   u.jsx('span',{className:'muted','data-clip-source-info':'true',title:'Source audio of this clip (channels, sample rate, length). Bit depth is not shown: the decoded audio is internal floating point.',children:sourceInfo(audio.get(selF.c.materialId)?.buffer)}),
   numIn('Length',len(selF.c),step,1e5,step,v=>updClip(selF.c.id,{lenBeats:Math.max(step,v),repeats:undefined}),70),
   numIn('In',selF.c.inBeat,0,1e5,step,v=>updClip(selF.c.id,{inBeat:Math.max(0,v)})),
   numIn('Gain',selF.c.gain,0,2,.05,v=>updClip(selF.c.id,{gain:clamp(v,0,2)})),
   numIn('Fade in',selF.c.fadeIn,0,256,step,v=>updClip(selF.c.id,{fadeIn:Math.max(0,v)})),fadeShape('in',selF.c),
   numIn('Fade out',selF.c.fadeOut,0,256,step,v=>updClip(selF.c.id,{fadeOut:Math.max(0,v)})),fadeShape('out',selF.c),
   u.jsx('button',{type:'button','aria-pressed':selF.c.muted,title:'Mute this clip · M',onClick:()=>updClip(selF.c.id,{muted:!selF.c.muted}),children:'Mute'}),
   u.jsxs('label',{title:'How the clip is brought to the project tempo. All modes only change the playback rate (tape); the stored audio stays untouched, so the way back is lossless.',children:['Fit',u.jsxs('select',{value:selF.c.fit,onChange:e=>setFit(selF.c,e.target.value,selF.c.sourceBpm,'Fit changed'),children:[
    u.jsx('option',{value:'natural',children:'Original speed'}),u.jsx('option',{value:'tempo',children:'Bars × beats'}),selF.c.sourceBpm?u.jsx('option',{value:'bpm',children:'Source tempo '+selF.c.sourceBpm+' BPM'}):null]})]}),
   numIn('Stretch',selF.c.stretch>0?selF.c.stretch:1,.05,20,.01,v=>{if(v>0)setStretch(selF.c,v)},64),
   u.jsxs('label',{title:'Tape: speed and pitch move together (like a tape machine). Granular: the pitch stays where it is while the clip is stretched, compressed or fitted to the tempo; rendered in the background, the stored audio is never changed. Pattern (drum and bass clips): the engine plays the pattern again at the new tempo, like the Live Room, so hits keep their sound.',children:['Warp',u.jsxs('select',{value:selF.c.warp==='grain'?'grain':selF.c.warp==='synth'?'synth':'tape','aria-label':'Warp mode',onChange:e=>updClip(selF.c.id,{warp:e.target.value==='grain'?'grain':e.target.value==='synth'?'synth':undefined},e.target.value==='grain'?'Granular warp: pitch kept':e.target.value==='synth'?'Pattern warp: rendered again at the new tempo':'Tape warp'),children:[u.jsx('option',{value:'tape',children:'Tape'}),u.jsx('option',{value:'grain',children:'Granular (keep pitch)'}),selF.c.synth?u.jsx('option',{value:'synth',children:'Pattern (synthetic, '+(selF.c.synth.kind==='drum'?'drum':'bass')+' engine)'}):null]})]}),
   numIn('Pitch ct',num(selF.c.pitch,0),-2400,2400,1,v=>updClip(selF.c.id,{pitch:Math.abs(v)<.5?undefined:clamp(v,-2400,2400)}),64),
   u.jsx('button',{type:'button',disabled:!(selF.c.stretch||(selF.c.warp&&!(selF.c.synth&&selF.c.warp==='synth'))||selF.c.pitch||selF.c.reverse),onClick:()=>resetWarp(selF.c),title:'Back to the original: stretch 1, tape, pitch 0, forwards. The source audio was never changed.',children:'Reset warp'}),
   u.jsx('span',{className:'muted','data-clip-warp-info':'true',children:[tapeInfo(selF.c),warpInfo(selF.c,selF.t)].filter(Boolean).join(' — ')}),
   u.jsx('button',{type:'button',onClick:()=>removeClip(selF.c.id),title:'Remove this clip (the material stays in the library) · Delete',children:'Remove clip'})]}):null,
  /* ROOM4-09: effects of the selected track */
  selT?(()=>{const f=fxOf(selT),sh=fxShape(f),set=patch=>updTrack(selT.id,{fx:sanitizeFx({...f,...patch})});
   const sl=(label,title,value,min,max,stepv,on,show)=>u.jsxs('label',{title,children:[label,u.jsx('input',{type:'range',min,max,step:stepv,value,'aria-label':label+' of '+selT.name,style:{width:86},onChange:e=>on(num(e.target.value,value))}),u.jsx('span',{className:'muted',style:{minWidth:46},children:show})]});
   const lcV=f.lowCut>0?Math.log(f.lowCut/20)/Math.log(100):0,hcV=Math.log(f.highCut/200)/Math.log(100);
   return u.jsxs('div',{className:'bar row','data-xmt-fx':selT.id,children:[u.jsx('strong',{title:'Effects of the selected track, after its volume, pan and EQ. Playback and mixdown use the same chain.',children:'FX · '+selT.name}),
    sl('Low cut','Removes everything below this frequency (off at the left end).',lcV,0,1,.005,v=>set({lowCut:v<=.004?0:Math.round(20*Math.pow(100,v))}),f.lowCut>0?f.lowCut+' Hz':'off'),
    sl('High cut','Removes everything above this frequency (off at the right end).',hcV,0,1,.005,v=>set({highCut:v>=.996?20000:Math.round(200*Math.pow(100,v))}),f.highCut<20000?(f.highCut>=1000?(f.highCut/1000).toFixed(1)+' kHz':f.highCut+' Hz'):'off'),
    sl('Drive','Soft saturation. More drive is denser and a little louder.',f.drive,0,1,.01,v=>set({drive:v}),f.drive>0?Math.round(f.drive*100)+'%':'off'),
    numIn('Echo beats',f.echoBeats,0,16,.125,v=>set({echoBeats:Math.max(0,v)}),60),
    sl('Feedback','How long the echo repeats.',f.echoFb,0,.92,.01,v=>set({echoFb:v}),Math.round(f.echoFb*100)+'%'),
    sl('Echo mix','Level of the echo.',f.echoMix,0,1,.01,v=>set({echoMix:v}),Math.round(f.echoMix*100)+'%'),
    sl('Reverb','Send into the shared room.',f.reverb,0,1,.01,v=>set({reverb:v}),f.reverb>0?Math.round(f.reverb*100)+'%':'off'),
    numIn('Room s',num(project.master.reverbSize,2.2),.2,8,.1,v=>commit({...project,master:{...project.master,reverbSize:clamp(v,.2,8)}}),56),
    /* MT-SPIRAL-01: per-track send into the shared Psychedelic Spiral; its four settings belong to the project (like Room s) */
    /* FX-NET-02: per-track send into the shared Psy Lab chain; the patch belongs to the project */
    sl('Psy Lab','Send into the shared Psy Lab chain of the chosen patch (filter, crystal, shifter, spiral echo, space, chaos).',f.psy,0,1,.01,v=>set({psy:v}),f.psy>0?Math.round(f.psy*100)+'%':'off'),
    ...(f.psy>0?(()=>{const m=psyLab(),list=m?.fxPatches?m.fxPatches():[],cur=psyOf(project.master.psy).patch;return [u.jsxs('label',{title:'Psy Lab patch of the send (factory and your own patches)',children:['Patch',u.jsx('select',{'data-xmt-psy-patch':'true','aria-label':'Psy Lab patch of the send',value:cur,onChange:e=>{const c=projectRef.current||project;commit({...c,master:{...c.master,psy:{...psyOf(c.master.psy),patch:e.target.value}}},'Psy Lab patch '+e.target.selectedOptions[0]?.text)},children:list.map(p=>u.jsx('option',{value:p.id,children:p.name},p.id))})]}),
      u.jsxs('label',{title:'Where the crystal resonators of the Psy Lab chain sit: on the Live Room grid (as in the Psy Lab room) or on a fixed 220 Hz',children:['Crystal',u.jsx('select',{'data-xmt-psy-res':'true','aria-label':'Crystal pitches of the Psy Lab send',value:psyOf(project.master.psy).res,onChange:e=>{const c=projectRef.current||project;commit({...c,master:{...c.master,psy:{...psyOf(c.master.psy),res:e.target.value}}},'Psy Lab crystal: '+e.target.selectedOptions[0]?.text)},children:[u.jsx('option',{value:'grid',children:'Live Room grid'},'g'),u.jsx('option',{value:'fixed',children:'Fixed 220 Hz'},'f')]})]})]})():[]),
    sl('Spiral','Send into the shared Psychedelic Spiral (fold, phaser, crossed echo).',f.spiral,0,1,.01,v=>set({spiral:v}),f.spiral>0?Math.round(f.spiral*100)+'%':'off'),
    ...(f.spiral>0?(()=>{const sp=spiralOf(project.master.spiral),setSp=patch=>{const cur=projectRef.current||project;commit({...cur,master:{...cur.master,spiral:{...spiralOf(cur.master.spiral),...patch}}})};
     return [numIn('Fold',Math.round(sp.drive*100),0,100,1,v=>setSp({drive:clamp(v/100,0,1)}),50),numIn('Color',Math.round(sp.color*100),0,100,1,v=>setSp({color:clamp(v/100,0,1)}),50),
      numIn('Motion',Math.round(sp.motion*100),0,100,1,v=>setSp({motion:clamp(v/100,0,1)}),50),numIn('Regen',Math.round(sp.feedback*100),0,90,1,v=>setSp({feedback:clamp(v/100,0,.9)}),50)/* 'Regen' (regeneration): the echo already has a 'Feedback' knob */]})():[]),
    u.jsx('button',{type:'button',disabled:!sh,onClick:()=>updTrack(selT.id,{fx:undefined},'Effects off on '+selT.name),title:'Remove all effects from this track',children:'FX off'}),
    u.jsxs('label',{title:'Draw a curve over time for one parameter of this track. Volume is a multiplier on the fader; the other parameters take over their knob while a curve exists. Click the lane to add points.',children:['Automate',u.jsxs('select',{'data-xmt-auto-select':'true','aria-label':'Automation parameter of '+selT.name,value:autoLane&&autoLane.tid===selT.id?autoLane.name:'',onChange:e=>setAutoLane(e.target.value?{tid:selT.id,name:e.target.value}:null),children:[u.jsx('option',{value:'',children:'—'}),...Object.keys(AUTO).map(k=>u.jsx('option',{value:k,children:AUTO[k].label+(hasAuto(selT,k)?' ●':'')},k))]})]}),
    u.jsx('button',{type:'button','data-xmt-eq':selT.id,'aria-pressed':eqOpen===selT.id,onClick:()=>setEqOpen(eqOpen===selT.id?null:selT.id),title:'Open the XenSonar EQ for this track: draw two curves (A/B), morph between them, adaptive or raster bands. It is saved in the arrangement.',children:'EQ'+(selT.eq?' ●':'')})]})})():null,
  u.jsx(globalThis.__XenEqFlyout,{open:!!eqOpen&&project.tracks.some(t=>t.id===eqOpen),sourceKey:eqOpen?eqKey(eqOpen):'',owner:project.tracks.find(t=>t.id===eqOpen)?.name||'Track',onClose:()=>setEqOpen(null),expanded:eqWide,setExpanded:v=>{setEqWide(prev=>{const n=typeof v==='function'?v(prev):!!v;try{localStorage.setItem('xensonar.mt.eqwide',n?'1':'0')}catch{}return n})},extraProps:{'data-xmt-eq-panel':eqOpen},style:{left:Math.max(12,window.innerWidth-(eqWide?732:392)),top:90,width:Math.min(eqWide?720:380,window.innerWidth-24),maxHeight:window.innerHeight-110,'--xen-eq-canvas-height':'150px'}}),
  u.jsx('div',{className:'muted',style:{marginTop:6},children:'Drag clips anywhere (also onto another track; Alt = copy), drag clip edges to trim, double-click a lane to add the chosen material. Keys: Space play/stop · L loop · S split · X crossfade an overlap · Ctrl+D duplicate · Ctrl+C/V · M mute · ↑/↓ other track · Delete · Ctrl+Z undo.'})]});
}
/* FX-NET-01: the arrangement's Web Audio devices as building blocks for other hosts (the Wave Editor renders them offline) */
return Object.freeze({XenMultitrackRoom,NodeFx:Object.freeze({buildSpiralBus,spiralOf,SPIRAL_DEF,buildMasterStrip,masterStripOf,MASTER_STRIP_DEF})});
})()
