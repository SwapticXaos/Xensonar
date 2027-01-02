/**
 * Canonical Room Entry — Melodic Loop & Drum Workspace (js-018-xen-room-canonical)
 *
 * Opens the lazy-loaded canonical room IIFE and owns live Melodic Loop track
 * panning, Note Clip operations (__mlNoteClip / __MelodicNoteClipButtons),
 * transport controls, and workspace library hydration.
 * Domain subsystems are modularized sequentially across:
 *   - 03_canonical_melodic_samples_and_export.js   (Bundle actions, offline export & sample CRUD)
 *   - 04_canonical_melodic_editors_and_panels.js   (Navigators, Drum panel b7e, Note/Track editors)
 *   - 05_canonical_melodic_composer_and_canvas.js  (Primary Composer yQe, toolbars & piano-roll oUe)
 *   - 06_canonical_room_controller.js              (State hooks, eKe controller & Forge transfer)
 */
(()=>{"use strict";
function __mlSetLiveTrackPan(trackId, /** @type {number} */ value) {
  const playing = b9e(), node = playing?.trackPanners?.get(trackId);
  if (!node) return false;
  __xenSmoothMixParam(node.pan,__mlPan(value),/** @type {Xen.LoopPlayback} */ (playing).ctx);
  return true;
}
function __MelodicTrackMix({track, index, mutate, field}) {
  const pan = field === 'pan', value = Math.round((pan ? __mlPan(track.pan) : Math.max(0, Math.min(1, Number.isFinite(track.volume) ? track.volume : .8))) * 100);
  const label = track.label || `Instrument ${index + 1}`, name = pan ? 'pan' : 'volume';
  return u.jsxs('label', {className:'melodic-track-level '+(pan ? 'melodic-track-pan' : 'melodic-track-volume'), style:{'--xen-instrument-color':track.color||'#cbd5e1'}, title:pan ? 'Pan · double-click to centre' : 'Individual instrument playback volume', children:[
    u.jsx('span', {children:pan ? 'Pan' : 'Vol'}),
    u.jsx('input', {type:'range', min:pan ? -100 : 0, max:100, step:1, value, 'aria-label':label+' '+name,
      onChange:event=>set(Number(event.currentTarget.value)), ...(pan ? {onDoubleClick:()=>set(0)} : {})}),
    u.jsx('output', {children:pan ? value === 0 ? 'C' : (value < 0 ? 'L' : 'R') + Math.abs(value) : value+'%'})]});
  function set(/** @type {number} */ raw) {
    const next = pan ? __mlPan(raw / 100) : Math.max(0, Math.min(1, raw / 100));
    if (pan) __mlSetLiveTrackPan(track.id, next); else __mlSetLiveTrackVolume(track.id, next);
    mutate(composer=>{const own=composer.tracks.find(item=>item.id===track.id);if(own)own[field]=next;},label+': '+name+' '+raw,{history:false});
  }
}
function __MelodicTrackPan(props) { return u.jsx(__MelodicTrackMix, {...props,field:'pan'}); }
function __MelodicTrackVolume(props) { return u.jsx(__MelodicTrackMix, {...props,field:'volume'}); }
/* ML-MARK-01: "Mark" is the umbrella. A rectangle (or Ctrl+rectangle / clicked notes) marks note blocks = the existing
   selectedLoopNoteIds; Copy, Erase and the two mirrors then act on the marked notes. Without a marking, Copy and Erase
   arm the rectangle and act on release (ML-NOTECLIP-01 / ML-ERASE-01). Mirrors flip the stamp when one is loaded in Paste.
   ML-NOTECLIP-01 (WARM, UI only): rectangle copy of note blocks in the Melodic Loop.
   One owner for mode + clipboard. Placement REUSES the Scattered "pending grid projection":
   pasted notes are pending (pendingPitchAnchor + pendingGroup); the existing pending drag moves the whole
   figure in time and pitch and the existing release anchors it. Nothing here touches audio or storage. */
const __mlGK=(/** @type {Xen.ComposerNote} */ n)=>n.pendingGroup||n.trackId;
const __mlNoteClip=(()=>{
 let /** @type {import('../ts/melodic/composerGestures').NoteClipMode} */ mode='off',/** @type {import('../ts/melodic/composerGestures').NoteStamp | null} */ clip=null,/** @type {import('../ts/melodic/composerGestures').StampPlace | null} */ ghost=null,/** @type {import('../ts/melodic/composerGestures').NoteClipHost | null} */ host=null,/** @type {string[]} */ markIds=[],markedCount=0,/** @type {import('../ts/melodic/composerGestures').NoteClipSnapshot} */ snap={mode:'off',count:0,marked:0,ghost:null};const /** @type {Set<() => void>} */ subs=new Set();
 const markedNotes=(/** @type {Xen.LoopComposer} */ comp)=>{const ids=new Set(markIds);return comp.notes.filter(n=>ids.has(n.id))};
 const say=(/** @type {string} */ m)=>{try{host&&host.setStatus&&host.setStatus(m)}catch{}};
 const refresh=()=>{snap={mode,count:clip?clip.notes.length:0,marked:markedCount,ghost};for(const f of subs)try{f()}catch{}};
 /* Snapped target position of the figure for a pointer hit (same rule for the blinking preview and for placing). */
 const pos=(/** @type {Xen.LoopComposer} */ comp,/** @type {import('../ts/melodic/composerGestures').GridPointer} */ y)=>{const total=Xa(comp),maxCh=Ra(comp)-1;
  return {start:Math.max(0,Math.min(Math.max(0,total-/** @type {Xen.NoteStamp} */ (clip).span),Ed(comp,y.rawUnit,y.geometry.cellW))),base:Math.max(0,Math.min(Math.max(0,maxCh-/** @type {Xen.NoteStamp} */ (clip).maxRel),y.channelIndex))}};

 /* the same stretch for the loaded stamp (Paste) */
 let /** @type {import('../ts/melodic/composerGestures').StampStretch | null} */ clipV=null,/** @type {import('../ts/melodic/composerGestures').MarkStretch | null} */ markV=null;/* the original pitches and the accumulated factor of the running vertical stretch: every press projects from the ORIGINAL, so stretching and compressing again gives the first figure back (no rounding drift) */
 const scaleStamp=(/** @type {import('../ts/melodic/composerGestures').StampAxis} */ axis,/** @type {number} */ dir)=>{
  if(axis==='h'){const f=dir>0?1.1:1/1.1;if(f<1&&/** @type {Xen.NoteStamp} */ (clip).notes.some(c=>c.dur*f<.125)){say('Too short: the shortest note cannot get any shorter.');return {count:0}}
   clip={.../** @type {Xen.NoteStamp} */ (clip),notes:/** @type {Xen.NoteStamp} */ (clip).notes.map(c=>({...c,dStart:c.dStart*f,dur:c.dur*f,note:{...c.note,fadeInUnits:(c.note.fadeInUnits||0)*f,fadeOutUnits:(c.note.fadeOutUnits||0)*f}}))};
   clip.span=Math.max(...clip.notes.map(c=>c.dStart+c.dur));}
  else{if(!/** @type {Xen.NoteStamp} */ (clip).maxRel){say('The loaded figure sits on one pitch line.');return {count:0}}
   const cur=/** @type {Xen.NoteStamp} */ (clip).notes.map(c=>c.dChan);
   if(!clipV||clipV.res.length!==cur.length||clipV.res.some((v,i)=>v!==cur[i]))clipV={d:cur.slice(),mid:Math.max(...cur)/2,factor:1,res:cur.slice()};
   const proj=(/** @type {number} */ f)=>{const r=/** @type {import('../ts/melodic/composerGestures').StampStretch} */ (clipV).d.map(v=>Math.round(/** @type {import('../ts/melodic/composerGestures').StampStretch} */ (clipV).mid+(v-/** @type {import('../ts/melodic/composerGestures').StampStretch} */ (clipV).mid)*f)),low=Math.min(...r);return r.map(v=>v-low)};
   let f=clipV.factor,r=cur;
   for(let k=0;k<80&&r.every((v,i)=>v===cur[i]);k++){f=dir>0?f*1.04:f/1.04;if(f<.02){say('Cannot compress any further.');return {count:0}}r=proj(f)}
   if(r.every((v,i)=>v===cur[i]))return {count:0};
   clipV.factor=f;clipV.res=r;clip={.../** @type {Xen.NoteStamp} */ (clip),notes:/** @type {Xen.NoteStamp} */ (clip).notes.map((c,i)=>({...c,dChan:r[i]}))};clip.maxRel=Math.max(...r);}
  refresh();return {count:clip.notes.length};
 };
 /* Put these notes on the clipboard (import body excluded) and switch to Paste. */
 const load=(/** @type {Xen.LoopComposer} */ comp,/** @type {Xen.ComposerNote[]} */ hit)=>{
  const picked=hit.filter(n=>!fs(n)),skipped=hit.length-picked.length;
  if(!picked.length)return {count:0,skipped};
  const minStart=Math.min(...picked.map(n=>cn(comp,n))),minChan=Math.min(...picked.map(n=>wa(comp,n)));
  const notes=picked.map(n=>({note:structuredClone(n),dStart:cn(comp,n)-minStart,dChan:wa(comp,n)-minChan,dur:yr(comp,n)}));
  clip={notes,span:Math.max(...notes.map(c=>c.dStart+c.dur)),maxRel:Math.max(...notes.map(c=>c.dChan))};
  ghost=null;mode='paste';refresh();return {count:notes.length,skipped};
 };
 /* Delete these notes in one undo step (import body excluded). */
 const wipe=(/** @type {import('../ts/melodic/composerGestures').NoteClipHost} */ e,/** @type {Xen.ComposerNote[]} */ hit)=>{
  const comp=e.loopComposer,gone=hit.filter(n=>!fs(n)),skipped=hit.length-gone.length;
  if(!gone.length)return {count:0,skipped};
  const ids=new Set(gone.map(n=>n.id));
  e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ A)=>{A.notes=A.notes.filter(n=>!ids.has(n.id));if(ids.has(/** @type {string} */ (A.selectedNoteId)))A.selectedNoteId=null;YM(A)},'Notes erased ('+ids.size+').');
  e.setSelectedLoopNoteIds(k=>k.filter(i=>!ids.has(i)));
  return {count:ids.size,skipped};
 };
 return {
  subscribe:f=>(subs.add(f),()=>subs.delete(f)),snapshot:()=>snap,mode:()=>mode,
  /* The pointer handlers bind the live composer API on every render; the toolbar buttons act through it. */
  bind(/** @type {import('../ts/melodic/composerGestures').NoteClipHost} */ e){host=e;const sel=e&&e.selectedLoopNoteIds||[];
   /* A marking is deliberate (Mark rectangle); clicking elsewhere changes the selection and drops it, so a single clicked note never hijacks Copy/Erase. */
   if(markIds.length&&!markIds.every(id=>sel.includes(id)))markIds=[];
   if(markIds.length!==markedCount){markedCount=markIds.length;queueMicrotask(refresh)}},
  /* While a Mark/Copy/Erase rectangle is dragged only the highlight follows. refreshSelectionFromBox also rewrites the composer's selected note/track on every pointer move, which re-rendered the panels and made the whole page scroll jump up and down. */
  liveMark(/** @type {import('../ts/melodic/composerGestures').NoteClipHost} */ e,/** @type {import('../ts/melodic/composerGestures').NoteRectangle} */ box){const ids=e.loopComposer.notes.filter(n=>T7(e.loopComposer,n,box)).map(n=>n.id);
   e.setSelectedLoopNoteIds(prev=>prev.length===ids.length&&prev.every((v,i)=>v===ids[i])?prev:ids)},
  /* read-only: start, length and pitch line of the marked notes (tests, diagnosis) */
  inspectMarked(){if(!host)return [];const c=host.loopComposer;return markedNotes(c).map(n=>({s:cn(c,n),d:yr(c,n),c:wa(c,n),p:1200*Math.log2(Su(c.pitchLines[wa(c,n)]))}))},
  setMarked(/** @type {string[]} */ ids){markIds=ids.slice();markedCount=markIds.length;refresh()},
  setMode(/** @type {import('../ts/melodic/composerGestures').NoteClipMode} */ next){if(next==='paste'&&!clip)next='off';if(mode===next)return;mode=next;if(mode!=='paste')ghost=null;refresh()},
  clear(){clip=null;ghost=null;if(mode==='paste')mode='off';refresh()},
  /* Mirror the loaded figure: time reversed (fades swap) or pitch inverted around its own range. */
  flip(/** @type {import('../ts/melodic/composerGestures').StampAxis} */ axis){
   if(!clip)return;
   clip={...clip,notes:clip.notes.map(c=>{
    if(axis==='h'){const n=c.note,fi=n.fadeInUnits;return {...c,note:{...n,fadeInUnits:n.fadeOutUnits,fadeOutUnits:fi},dStart:/** @type {Xen.NoteStamp} */ (clip).span-(c.dStart+c.dur)}}
    return {...c,dChan:/** @type {Xen.NoteStamp} */ (clip).maxRel-c.dChan}})};
   refresh();
  },
  capture(/** @type {Xen.LoopComposer} */ comp,/** @type {import('../ts/melodic/composerGestures').NoteRectangle | null | undefined} */ box){
   if(!box)return {count:0,skipped:0};
   return load(comp,comp.notes.filter(n=>T7(comp,n,box)));
  },
  /* Copy the marked notes (no rectangle needed). */
  copyMarked(){
   if(!host)return {count:0,skipped:0};
   const comp=host.loopComposer,r=load(comp,markedNotes(comp));
   if(r.count){markIds=[];markedCount=0;host.setSelectedLoopNoteIds([]);refresh();say(r.count+' notes loaded'+(r.skipped?' ('+r.skipped+' material import notes skipped)':'')+'. Click on the grid to place them; right-click empties the clipboard, Paste stops.')}
   else say(r.skipped?'Only material import notes are marked; the import body is not copied.':'Nothing marked.');
   return r;
  },
  /* Erase the marked notes. */
  eraseMarked(){
   if(!host)return {count:0,skipped:0};
   const comp=host.loopComposer,r=wipe(host,markedNotes(comp));
   if(r.count){markIds=[];markedCount=0}
   say(r.count?r.count+' notes erased'+(r.skipped?' ('+r.skipped+' material import notes kept)':'')+'.':r.skipped?'Only material import notes are marked; the import body is not erased.':'Nothing marked.');
   if(r.count){if(mode==='mark')mode='off';refresh()}
   return r;
  },
  /* Mirror the marked notes in place around the middle of the marking: axis 'h' = reverse in time (fades swap), 'v' = invert the pitch order. One undo step. */
  flipMarked(/** @type {import('../ts/melodic/composerGestures').StampAxis} */ axis){
   if(!host)return {count:0};
   const comp=host.loopComposer,marked=markedNotes(comp),picked=marked.filter(n=>!fs(n));
   if(!picked.length){say(marked.length?'Only material import notes are marked; the import body is not mirrored.':'Nothing marked.');return {count:0}}
   const minS=Math.min(...picked.map(n=>cn(comp,n))),maxE=Math.max(...picked.map(n=>cn(comp,n)+yr(comp,n)));
   const minC=Math.min(...picked.map(n=>wa(comp,n))),maxC=Math.max(...picked.map(n=>wa(comp,n))),pick=new Set(picked.map(n=>n.id));
   host.mutateLoopComposer((/** @type {Xen.LoopComposer} */ A)=>{for(const n of A.notes){if(!pick.has(n.id))continue;
    if(axis==='h'){const st=cn(A,n),d=yr(A,n),fi=n.fadeInUnits;n.startUnit=minS+maxE-(st+d);n.fadeInUnits=n.fadeOutUnits;n.fadeOutUnits=fi}
    else{const ch=minC+maxC-wa(A,n);n.channelIndex=ch;n.lineId=A.pitchLines[ch]?.id??n.lineId}
    pr(A,n)}},axis==='h'?'Marked notes mirrored in time.':'Marked notes mirrored in pitch.');
   say(picked.length+' marked notes mirrored '+(axis==='h'?'in time':'in pitch')+'.');
   return {count:picked.length};
  },
  /* ML-MARK-02: stretch / compress the marked notes (or the loaded stamp in Paste), like the arrow keys of the Spectral Forge stamp. axis 'h' = time (positions and lengths, fades with them) around the start of the marking,
     axis 'v' = a real stretch of the pitches (in cents) around the middle of the marking, projected onto the nearest pitch lines from the ORIGINAL pitches: the intervals keep their proportions as far as the grid allows; each press goes on until at least one note lands on another line. dir +1 stretch, -1 compress. One undo step. */
  scale(/** @type {import('../ts/melodic/composerGestures').StampAxis} */ axis,/** @type {number} */ dir){
   const stamp=mode==='paste'&&clip;if(stamp)return scaleStamp(axis,dir);
   if(!host)return {count:0};
   const comp=host.loopComposer,marked=markedNotes(comp),picked=marked.filter(n=>!fs(n));
   if(!picked.length){say(marked.length?'Only material import notes are marked; the import body is not changed.':'Nothing marked.');return {count:0}}
   const pick=new Set(picked.map(n=>n.id));
   if(axis==='h'){
    const f=dir>0?1.1:1/1.1,minS=Math.min(...picked.map(n=>cn(comp,n))),maxE=Math.max(...picked.map(n=>cn(comp,n)+yr(comp,n)));
    if(minS+(maxE-minS)*f>Xa(comp)+1e-9){say('No room to the right: the marked notes would leave the loop.');return {count:0}}
    if(f<1&&picked.some(n=>yr(comp,n)*f<.125)){say('Too short: the shortest marked note cannot get any shorter.');return {count:0}}
    host.mutateLoopComposer(A=>{for(const n of A.notes){if(!pick.has(n.id))continue;const st=cn(A,n),d=yr(A,n);
     n.startUnit=minS+(st-minS)*f;n.durationUnits=d*f;n.fadeInUnits=(n.fadeInUnits||0)*f;n.fadeOutUnits=(n.fadeOutUnits||0)*f;pr(A,n)}},dir>0?'Marked notes stretched in time.':'Marked notes compressed in time.');
    say(picked.length+' marked notes '+(dir>0?'stretched':'compressed')+' in time.');return {count:picked.length};
   }
   const P=comp.pitchLines.map(l=>1200*Math.log2(Su(l))),cur={};for(const n of picked)cur[n.id]=wa(comp,n);
   const same=markV&&markV.ids.length===picked.length&&picked.every(n=>/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).res[n.id]===cur[n.id]);
   if(!same){const ps=picked.map(n=>P[cur[n.id]]),lo=Math.min(...ps),hi=Math.max(...ps);
    if(hi-lo<1e-6){say(dir>0?'All marked notes sit on one pitch: nothing to stretch.':'All marked notes already sit on one pitch.');return {count:0}}
    markV={ids:picked.map(n=>n.id),p:Object.fromEntries(picked.map(n=>[n.id,P[cur[n.id]]])),mid:(lo+hi)/2,factor:1,res:{...cur}}}
   const near=(/** @type {number} */ p)=>{let b=0,d=Infinity;for(let i=0;i<P.length;i++){const e=Math.abs(P[i]-p);if(e<d){d=e;b=i}}return b};
   const top=Math.max(...P),bot=Math.min(...P),gapT=top-Math.max(...P.filter(v=>v<top),bot),gapB=Math.min(...P.filter(v=>v>bot),top)-bot;
   const proj=(/** @type {number} */ f)=>{const r={};for(const id of /** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).ids){const p=/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).mid+(/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).p[id]-/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).mid)*f;if(p>top+gapT/2||p<bot-gapB/2)return null;r[id]=near(p)}return r};
   const sameRes=r=>/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).ids.every(id=>r[id]===cur[id]);
   let f=/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).factor,/** @type {any} */ r=cur;
   for(let k=0;k<120&&sameRes(r);k++){f=dir>0?f*1.04:f/1.04;if(f<.02){say('Cannot compress any further.');return {count:0}}r=proj(f);if(!r){say('No room: the marked notes would leave the pitch lines.');return {count:0}}}
   if(sameRes(r)){say('Nothing changes any more.');return {count:0}}
   /** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).factor=f;/** @type {import('../ts/melodic/composerGestures').MarkStretch} */ (markV).res=r;
   host.mutateLoopComposer((/** @type {Xen.LoopComposer} */ A)=>{for(const n of A.notes){const c=r[n.id];if(c==null)continue;n.channelIndex=c;n.lineId=A.pitchLines[c]?.id??n.lineId;pr(A,n)}},dir>0?'Marked notes stretched in pitch.':'Marked notes compressed in pitch.');
   say(picked.length+' marked notes '+(dir>0?'stretched':'compressed')+' in pitch (projected from the original pitches).');return {count:picked.length};
  },
  /* ML-MARK-03: grab one marked note and drag all marked notes together (time and pitch), like the Scattered figure. Returns true when the press started such a drag. */
  grab(/** @type {Xen.Props<'loopComposer'>} */ e,/** @type {import('../ts/melodic/composerGestures').GridPointer} */ y){
   if(!y.note||!markIds.includes(y.note.id)||fs(y.note))return false;
   const comp=e.loopComposer,ids=markedNotes(comp).filter(n=>!fs(n)),/** @type {Record<string, { s: number, c: number }>} */ starts={};
   let minS=Infinity,maxE=-Infinity,minC=Infinity,maxC=-Infinity;
   for(const n of ids){const s0=cn(comp,n),c0=wa(comp,n);starts[n.id]={s:s0,c:c0};minS=Math.min(minS,s0);maxE=Math.max(maxE,s0+yr(comp,n));minC=Math.min(minC,c0);maxC=Math.max(maxC,c0)}
   e.composerDragRef.current={type:'group-move',noteId:y.note.id,lead:y.note.id,starts,minS,maxE,minC,maxC,raw:y.rawUnit,ch:y.channelIndex,dU:0,dC:0,moved:false};
   e.setDraggedNoteIds?.(ids.map(n=>n.id));
   e.setComposerCursor('grabbing');say(ids.length+' marked notes: drag to move them together in time and pitch.');
   return true;
  },
  dragMove(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'>} */ e,/** @type {import('../ts/melodic/composerGestures').GroupDrag} */ x,/** @type {import('../ts/melodic/composerGestures').GridPointer} */ y){
   const comp=e.loopComposer,lead=x.starts[x.lead];if(!lead)return;
   const snapped=Ed(comp,lead.s+(y.rawUnit-x.raw),y.geometry.cellW);
   const dU=Math.max(-x.minS,Math.min(Xa(comp)-x.maxE,snapped-lead.s)),dC=Math.max(-x.minC,Math.min(Ra(comp)-1-x.maxC,y.channelIndex-x.ch));
   if(dU===x.dU&&dC===x.dC)return;
   const first=!x.moved;x.moved=true;x.dU=dU;x.dC=dC;
   e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ A)=>{for(const n of A.notes){const o=x.starts[n.id];if(!o)continue;const c=o.c+dC;n.startUnit=o.s+dU;n.channelIndex=c;n.lineId=A.pitchLines[c]?.id??n.lineId;pr(A,n)}},undefined,first?undefined:{history:false});
   const ln=e.loopComposer.notes.find(n=>n.id===x.lead);
   if(ln&&dC!==x.lastPreviewC){x.lastPreviewC=dC;e.previewComposerGesture({trackId:ln.trackId,channelIndex:lead.c+dC,note:{...ln,channelIndex:lead.c+dC},onlyOnChange:true,statusLabel:'Marked notes moved.'})}
  },
  /* ML-ERASE-01: Erase shares the Copy rectangle; release deletes the notes inside (one undo step). The material import body stays, as in Copy. */
  erase(/** @type {import('../ts/melodic/composerGestures').NoteClipHost} */ e,/** @type {import('../ts/melodic/composerGestures').NoteRectangle | null | undefined} */ box){
   if(!box)return {count:0,skipped:0};
   return wipe(e,e.loopComposer.notes.filter(n=>T7(e.loopComposer,n,box)));
  },
  /* Pointer over the grid in paste mode: the figure follows on the grid and blinks where it would land. */
  hover(/** @type {Xen.LoopComposer} */ comp,/** @type {import('../ts/melodic/composerGestures').GridPointer | null} */ y){
   const next=clip&&mode==='paste'&&y&&y.inGrid?pos(comp,y):null;
   if(!next&&!ghost)return;if(next&&ghost&&next.start===ghost.start&&next.base===ghost.base)return;
   ghost=next;refresh();
  },
  /* Blinking preview = the existing pending-note look; never stored in the composer. */
  ghostNotes(/** @type {Xen.LoopComposer} */ comp){
   if(!clip||!ghost)return [];
   return clip.notes.map((c,i)=>{const n=structuredClone(c.note),ch=Math.max(0,Math.min(comp.pitchLines.length-1,/** @type {import('../ts/melodic/composerGestures').StampPlace} */ (ghost).base+c.dChan));
    n.id='ml-clip-ghost-'+i;n.startUnit=/** @type {import('../ts/melodic/composerGestures').StampPlace} */ (ghost).start+c.dStart;n.channelIndex=ch;n.lineId=comp.pitchLines[ch]?.id??n.lineId;n.pendingPitchAnchor=true;return pr(comp,n)});
  },
  /* One click lays the figure down exactly where the preview blinks. One undo step. */
  place(/** @type {Xen.Props<'loopComposer' | 'mutateLoopComposer'>} */ e,/** @type {import('../ts/melodic/composerGestures').GridPointer} */ y){
   if(!clip||!clip.notes.length)return false;
   const comp=e.loopComposer,{start,base}=pos(comp,y),ids=[];
   e.mutateLoopComposer((/** @type {Xen.LoopComposer} */ A)=>{
    for(const c of /** @type {Xen.NoteStamp} */ (clip).notes){const n=structuredClone(c.note),ch=Math.max(0,Math.min(A.pitchLines.length-1,base+c.dChan));
     n.id=crypto.randomUUID();n.startUnit=start+c.dStart;n.channelIndex=ch;n.lineId=A.pitchLines[ch]?.id??n.lineId;delete n.pendingPitchAnchor;delete n.pendingGroup;ids.push(n.id);A.notes.push(pr(A,n))}
    A.selectedNoteId=ids[0];A.selectedTrackId=/** @type {Xen.NoteStamp} */ (clip).notes[0].note.trackId;
   },'Notes pasted ('+ids.length+').');
   e.setSelectedLoopNoteIds(ids);e.setComposerSelectionBox(null);
   return true;
  }
 };
})();
globalThis.__xenMlNoteClip=__mlNoteClip;
function __MelodicNoteClipButtons(){
 const s=P.useSyncExternalStore(__mlNoteClip.subscribe,__mlNoteClip.snapshot,__mlNoteClip.snapshot);
 P.useEffect(()=>{if(s.mode==='off')return;const k=(/** @type {KeyboardEvent} */ ev)=>{if(ev.key==='Escape')__mlNoteClip.setMode('off')};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[s.mode]);
 /* ML-MARK-02: with something marked (or a figure in Paste) the arrow keys stretch/compress, like the Spectral Forge stamp: left/right in time, up/down in pitch. */
 P.useEffect(()=>{if(!(s.marked>0||(s.mode==='paste'&&s.count>0)))return;const k=(/** @type {Xen.KeyInput} */ ev)=>{const t=ev.target,tag=t&&t.tagName;if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.shiftKey||tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(t&&t.isContentEditable))return;
  const m={ArrowRight:['h',1],ArrowLeft:['h',-1],ArrowUp:['v',1],ArrowDown:['v',-1]}[ev.key];if(!m)return;ev.preventDefault();__mlNoteClip.scale(m[0],m[1])};window.addEventListener('keydown',k);return()=>window.removeEventListener('keydown',k)},[s.marked,s.mode,s.count]);
 const key='rounded border border-neutral-700 bg-neutral-900/55 text-neutral-300 hover:bg-neutral-800';
 const on='rounded border border-emerald-500 bg-emerald-950/60 px-1.5 py-2 text-[11px] font-semibold text-emerald-100',off='rounded border border-neutral-700 bg-neutral-900/55 px-1.5 py-2 text-[11px] text-neutral-300 hover:bg-neutral-800';
 /* Counts are badges that take no layout space: a growing label would push every button to its right (the toolbar wobbled while marking). */
 const badge=(/** @type {number} */ n,/** @type {string} */ c)=>n?u.jsx('span',{'aria-hidden':true,className:'pointer-events-none absolute -right-1 -top-1.5 rounded-full px-1 text-[9px] font-semibold leading-[14px] text-white '+c,children:n}):null;
 const m=s.marked>0,stamp=s.mode==='paste'&&s.count>0,flipOn=m||s.count>0,scaleOn=stamp||m;
 /* Mirrors: the stamp while it is loaded in Paste, else the marked notes in place, else a loaded stamp. */
 const flip=(/** @type {import('../ts/melodic/composerGestures').StampAxis} */ axis)=>{if(stamp||!m)__mlNoteClip.flip(axis);else __mlNoteClip.flipMarked(axis)};
 const flipTitle=(/** @type {string} */ h)=>stamp?'Mirror the loaded figure '+h+' (Paste)':m?'Mirror the marked notes '+h+' in place':'Mark notes or load a figure with Copy first';
 /* Two rows in one column: Mark/Copy/Erase/Paste, and under them (same width, so flush under Mark) the six mirror / stretch / compress keys. */
 return u.jsxs('div',{className:'ml-noteclip-tools',children:[
  u.jsx('div',{className:'ml-noteclip-row',children:[
  u.jsx('button',{type:'button','data-ml-noteclip':'mark','aria-pressed':s.mode==='mark',onClick:()=>__mlNoteClip.setMode(s.mode==='mark'?'off':'mark'),
   title:'Mark: drag a rectangle over note blocks, then Copy, Erase, mirror, stretch or move them (grab a marked note and drag) · right-click cancels','aria-label':'Mark note blocks with a rectangle'+(s.marked?', '+s.marked+' marked':''),'data-count':s.marked,className:(s.mode==='mark'?on:off)+' relative',children:['▭ Mark',badge(s.marked,'bg-emerald-600')]}),
  u.jsx('button',{type:'button','data-ml-noteclip':'copy','aria-pressed':s.mode==='select',onClick:()=>{if(m&&s.mode!=='paste')__mlNoteClip.copyMarked();else __mlNoteClip.setMode(s.mode==='select'?'off':'select')},
   title:m?'Copy the marked notes':'Copy: drag a rectangle over note blocks to load them · right-click cancels','aria-label':'Copy note blocks',className:s.mode==='select'?on:off,children:'⧉ Copy'}),
  u.jsx('button',{type:'button','data-ml-noteclip':'erase','aria-pressed':s.mode==='erase',onClick:()=>{if(m&&s.mode!=='paste')__mlNoteClip.eraseMarked();else __mlNoteClip.setMode(s.mode==='erase'?'off':'erase')},
   title:m?'Erase the marked notes (one undo step)':'Erase: drag a rectangle over note blocks to delete them (one undo step) · right-click cancels','aria-label':'Erase note blocks',className:s.mode==='erase'?'rounded border border-rose-500 bg-rose-950/60 px-1.5 py-2 text-[11px] font-semibold text-rose-100':off,children:'⌫ Erase'}),
  u.jsx('button',{type:'button','data-ml-noteclip':'paste','aria-pressed':s.mode==='paste',disabled:!s.count,onClick:()=>__mlNoteClip.setMode(s.mode==='paste'?'off':'paste'),
   onContextMenu:ev=>{ev.preventDefault();__mlNoteClip.clear();__mlNoteClip.setMode('select')},
   title:s.count?'Paste: click on the grid to place the loaded notes, drag to move, release to set. Right-click empties it and returns to Copy.':'Nothing loaded yet. Use Copy first.','aria-label':'Paste loaded note blocks onto the grid',
   'data-count':s.count,className:(s.mode==='paste'?on:off+(s.count?'':' opacity-40'))+' relative',children:['⎘ Paste',badge(s.count,'bg-sky-600')]}),
  ]}),
  u.jsx('div',{className:'ml-noteclip-grid',children:[
  u.jsx('button',{type:'button','data-ml-noteclip':'flip-h',disabled:!flipOn,onClick:()=>flip('h'),title:flipTitle('horizontally (reverse in time)'),'aria-label':'Mirror horizontally',className:key+(flipOn?'':' opacity-40'),children:'⇆'}),
  u.jsx('button',{type:'button','data-ml-noteclip':'flip-v',disabled:!flipOn,onClick:()=>flip('v'),title:flipTitle('vertically (invert the pitch order)'),'aria-label':'Mirror vertically',className:key+(flipOn?'':' opacity-40'),children:'⇅'}),
  .../** @type {[id: string, axis: 'h' | 'v', direction: number, label: any, verb: string, what: string][]} */ ([['sh-p','h',1,0,'Stretch','in time'],['sh-m','h',-1,0,'Compress','in time'],['sv-p','v',1,0,'Stretch','in pitch'],['sv-m','v',-1,0,'Compress','in pitch']]).map(([k,ax,d,lab,verb,what])=>
   u.jsx('button',{key:k,type:'button','data-ml-noteclip':k,disabled:!scaleOn,onClick:()=>__mlNoteClip.scale(ax,d),title:scaleOn?verb+' '+(stamp?'the loaded figure ':'the marked notes ')+what+' (arrow keys: '+(ax==='h'?(d>0?'→':'←'):(d>0?'↑':'↓'))+')':'Mark notes first (or load a figure with Copy)','aria-label':verb+' '+what,className:key+(scaleOn?'':' opacity-40'),children:P.createElement('svg',{width:22,height:14,viewBox:'0 0 30 18','aria-hidden':'true',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round',style:{display:'block',transform:ax==='v'?'rotate(90deg)':undefined}},d>0?P.createElement('path',{d:'M14 9H3M7 5L3 9L7 13M16 9H27M23 5L27 9L23 13'}):P.createElement('path',{d:'M3 9H12M8 5L12 9L8 13M27 9H18M22 5L18 9L22 13'}))}))]})]});
}
function __MelodicTransportControls({phase, drums, pattern, onPlay, onStop, onDrums, onNext, placement='editor'}) {
  const idle=phase==='idle'||phase==='failed';
  return u.jsxs('div',{'data-ml-transport':placement,className:placement==='primary'?'melodic-transport-dock':'melodic-transport-inline',children:[
    u.jsx('button',{type:'button',onClick:idle?onPlay:onStop,style:{width:44,height:44,minWidth:44},
      'aria-label':idle?'Play active instruments as a loop':phase==='preparing'?'Cancel loop preparation':'Stop loop',
      title:idle?'▶ Listen to All Active Instruments':phase==='preparing'?'■ Cancel preparation':'■ Stop loop',
      className:'flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-violet-600/75 bg-violet-950/40 font-semibold text-violet-100 hover:bg-violet-900/50',children:idle?'▶':'■'}),
    u.jsx('button',{type:'button','aria-pressed':drums,onClick:onDrums,title:(drums?'Hide drums':'Enable current Drum Machine pattern')+' · '+(pattern||'Drums'),
      className:drums?'rounded border border-cyan-500 bg-cyan-950/65 px-1.5 py-2 text-[11px] font-semibold text-cyan-100':'rounded border border-neutral-700 bg-neutral-900/55 px-1.5 py-2 text-[11px] text-neutral-500 hover:text-neutral-200',children:u.jsxs(P.Fragment,{children:['+ ',u.jsx('span',{'aria-hidden':true,children:'🥁'})]}),'aria-label':'Drums'}),
    u.jsx('button',{type:'button',onClick:onNext,title:'Load next pattern in the shared Drum Machine','aria-label':'Drum Machine: Next Pattern',className:'rounded border border-neutral-700 px-1.5 py-2 text-xs text-neutral-300 hover:bg-neutral-800',children:'›'}),u.jsx(__MelodicNoteClipButtons,{})]});
}
function __mlNoteFields(note) {
  return [...(note.instrumentFields??[]),...(note.localField?[note.localField]:[])];
}
function __mlCaptureCustomInstrument(composer, note, /** @type {string} */ name) {
  const track=composer.tracks.find(item=>item.id===note.trackId);
  if (!track) throw Error('Instrument track is missing');
  const id=yW(track,note), previous=__mlCustomFind(id,composer), basePreset=previous?.basePreset??id;
  const voice={...previous?.voice};
  for (const key of __mlCustomVoiceKeys) if (note[key]!=null) voice[key]=note[key];
  const definition={name,basePreset,voice,fields:[...(previous?.fields??[]),...__mlNoteFields(note)]};
  if (basePreset.startsWith('nodal:')) definition.nodalInstrument=previous?.nodalInstrument??nodalFindInstrument(basePreset,composer);
  if (isSavedEntrophonSound(basePreset)) definition.entrophonInstrument=previous?.entrophonInstrument??entrophonFindInstrument(basePreset,composer);
  return __mlCustomDefinition(definition);
}
function __mlSaveCustomInstrument(composer, note, /** @type {string} */ name, mutate) {
  const definition=__mlCaptureCustomInstrument(composer,note,name), entries=__mlCustomList();
  if (entries.length>=48) throw Error('Custom instrument library is full (48 instruments)');
  let /** @type {string} */ id;
  do { id='custom:'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)+'@1'; } while(entries.some(entry=>entry.id===id));
  const next=[...entries,{id,instrument:definition}], text=JSON.stringify(next);
  // Persist first; a quota/storage failure must not claim that saving worked.
  localStorage.setItem(__mlCustomStorageKey,text);
  __mlCustomStoredText=text;__mlCustomStoredEntries=next;
  mutate(project=>{project.customInstruments={...project.customInstruments,[id]:definition};},'Saved custom instrument · '+definition.name,{history:false});
  return {id,instrument:definition};
}
function __mlEmbedCustomInstrument(/** @type {Xen.LoopComposer} */ composer,id) {
  if (!__mlCustomId(id)) return;
  const definition=__mlCustomFind(id,composer);
  if (!definition) throw Error('Custom instrument is missing');
  composer.customInstruments={...composer.customInstruments,[id]:definition};
}
function __mlCustomMenu(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  let saved=[];try{saved=__mlCustomList()}catch{}
  const entries=new Map(saved.map(entry=>[entry.id,entry.instrument]));
  const referenced=new Set([...(composer?.tracks??[]).map(track=>track.instrumentPreset),...(composer?.notes??[]).map(note=>note.instrumentPresetOverride)]);
  for (const [id,instrument] of Object.entries(composer?.customInstruments??{})) if (referenced.has(id)&&!entries.has(id)) entries.set(id,instrument);
  return entries.size?[{id:'custom',label:'Custom Instruments · Source + Curves',options:Array.from(entries,([id,instrument])=>({id,label:instrument.name,hint:'Original engine with saved block curves',originLabel:'Custom'}))}]:[];
}
function __MelodicCustomSave({composer,note,mutate}) {
  const [open,setOpen]=P.useState(false),[name,setName]=P.useState(''),[message,setMessage]=P.useState('');
  P.useEffect(()=>{setOpen(false);setMessage('');},[note.id]);
  if (!open) return u.jsxs(P.Fragment,{children:[u.jsx('button',{type:'button',className:'melodic-custom-save',onClick:()=>{setName((composer.tracks.find(track=>track.id===note.trackId)?.label||'Instrument')+' Custom');setOpen(true);},children:'Save as Custom Synth Instrument'}),message&&u.jsx('span',{role:'status',children:message})]});
  return u.jsxs('form',{className:'melodic-custom-save-form',onSubmit:event=>{event.preventDefault();try{const entry=__mlSaveCustomInstrument(composer,note,name,mutate);setMessage('Saved · '+entry.instrument.name+' · available in Custom Instruments');setOpen(false);}catch(error){setMessage(error.message);}},children:[
    u.jsxs('label',{children:['Instrument name',u.jsx('input',{'aria-label':'Custom instrument name',autoFocus:true,required:true,maxLength:96,value:name,onChange:event=>setName(event.currentTarget.value)})]}),
    u.jsx('button',{type:'submit',children:'Save Instrument'}),u.jsx('button',{type:'button',onClick:()=>setOpen(false),children:'Cancel'}),message&&u.jsx('span',{role:'status',children:message})]});
}
function nodalInstrumentMenu(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  // Library sound sources and currently referenced project snapshots are different entities.
  // Deleting a library entry must never silence an existing composition.
  const choices = new Map(), entries = (() => { try { return __XenNodalLibrary.list(); } catch { return []; } })();
  const referenced = new Set();
  for (const track of composer?.tracks ?? []) {
    if (track.instrumentPreset?.startsWith('nodal:')) referenced.add(track.instrumentPreset);
    for (const note of composer?.notes ?? []) if (note.trackId === track.id) {
      const id = note.instrumentPresetOverride || track.instrumentPreset;
      if (id?.startsWith('nodal:')) referenced.add(id);
    }
  }
  choices.set(__XenNodalFactoryTroodleKey, {instrument:__XenNodalBuiltinTroodle,kind:'factory'});
  for (const entry of entries) choices.set('nodal:' + entry.id + '@' + entry.revision, {instrument: entry.instrument, kind: 'library', entry});
  for (const [id, instrument] of Object.entries(composer?.nodalInstruments ?? {})) if (referenced.has(id)) {
    const stored = choices.get(id);
    // The project owns its snapshot; the library may only contribute a changed display name.
    choices.set(id, {...stored, instrument: stored?.instrument ?? instrument, kind: stored ? 'library' : 'project'});
  }
  if (!choices.size) return entrophonInstrumentMenu(composer).concat(/** @type {any[]} */ (__mlCustomMenu(composer)));
  const values = Array.from(choices, ([id, data]) => ({id, ...data}));
  const counts = new Map();
  for (const value of values) counts.set(value.instrument.name, (counts.get(value.instrument.name) ?? 0) + 1);
  const seen = new Map();
  return [{id: 'nodal', label: 'Nodal · Synthetic Instruments', options: values.map(value => {
    const {id, instrument, kind} = value;
    const index = (seen.get(instrument.name) ?? 0) + 1;
    seen.set(instrument.name, index);
    return {id, label: instrument.name + ' · ' + instrument.nodes.length + ' nodes' +
      (counts.get(instrument.name) > 1 ? ' · ' + index + '/' + counts.get(instrument.name) : '') +
      (kind === 'project' ? ' · in project' : kind === 'factory' ? ' · built-in preset' : ''), hint: 'Direct synthesis', baseHz: instrument.referenceHz, originLabel: 'Nodal'};
  })}].concat(/** @type {any[]} */ (entrophonInstrumentMenu(composer)),/** @type {any[]} */ (__mlCustomMenu(composer)));
}
function __mlContainsNodalTracks(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  if (!composer?.tracks || !composer?.notes) return false;
  const enabled = new Map(composer.tracks.filter(track => track.enabled !== false).map(track => [track.id, track]));
  return composer.notes.some(note => {
    const track = enabled.get(note.trackId);
    return !!track && (yW(track, note)?.startsWith('nodal:')||isSavedEntrophonSound(yW(track,note))||__mlCustomId(yW(track,note)));
  });
}
/* RFL-ML-DIRECT-01: a Melodic Loop reaches the Root Follow Loop as its note pattern and is SYNTHESIZED there at the followed root
   (built-in synths, Nodal and Entrophon instruments). Only raw audio inside the loop (sample blocks, imported material) is played as audio,
   granular or elastic: the loop is then a hybrid. Rendering the whole loop to audio (which the Root Follow Loop then granulates)
   is left only for sounds the direct path cannot synthesize yet: custom instruments.
   Track pan is no reason any more: the direct path pans every note (track pan / note pan override). */
function __mlRflUnsupportedPresets(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  if (!composer?.tracks || !composer?.notes) return [];
  const enabled = new Map(composer.tracks.filter(track => track.enabled !== false).map(track => [track.id, track]));
  const out = new Set();
  for (const note of composer.notes) {
    const track = enabled.get(note.trackId); if (!track) continue;
    const preset = yW(track, note);
    if (!__XenRflNodalDirect.supportsPreset(preset)) out.add(preset);
  }
  return [...out];
}
function __mlRflNodalBank(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  const bank = {};
  for (const track of composer?.tracks ?? []) for (const note of composer?.notes ?? []) {
    if (note.trackId !== track.id || track.enabled === false) continue;
    const preset = yW(track, note);
    if (typeof preset !== 'string' || !preset.startsWith('nodal:') || bank[preset]) continue;
    const instrument = nodalFindInstrument(preset, composer);
    if (!instrument) throw new Error('Nodal instrument missing: ' + preset);
    bank[preset] = __XenNodalModel.normalize(instrument);
  }
  return bank;
}
function __mlRflEntrophonBank(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  const bank = {};
  for (const track of composer?.tracks ?? []) for (const note of composer?.notes ?? []) {
    if (note.trackId !== track.id || track.enabled === false) continue;
    const preset = yW(track, note);
    if (typeof preset !== 'string' || !preset.startsWith('entrophon:') || bank[preset]) continue;
    const instrument = entrophonFindInstrument(preset, composer);
    if (!instrument) throw new Error('Entrophon instrument missing: ' + preset);
    bank[preset] = instrument;
  }
  return bank;
}
function __mlNodalRflConfig(/** @type {Xen.LoopComposer} */ composer) {
  if (__mlRflUnsupportedPresets(composer).length) return {
    sourceKind: 'material', renderMode: 'flowing', anchorGridStep: null,
    synthPattern: null, synthPatch: null, formantWindowPlan: null
  };
  const config = L9e({loopComposer: composer}), bank = __mlRflNodalBank(composer), entrophon = __mlRflEntrophonBank(composer);
  if (Object.keys(bank).length) config.synthPattern = {...config.synthPattern, nodalInstruments: bank};
  if (Object.keys(entrophon).length) config.synthPattern = {...config.synthPattern, entrophonInstruments: entrophon};
  return config;
}
function __mlRflRouteLabel(/** @type {Xen.LoopComposer | null | undefined} */ composer) {
  const unsupported = __mlRflUnsupportedPresets(composer);
  if (unsupported.length) return 'rendered audio assigned to Root Follow (custom instruments are not synthesized there yet)';
  const hasAudio = composer?.notes?.some(note => { const track = composer.tracks?.find(t => t.id === note.trackId); const p = track ? yW(track, note) : null;
    return typeof p === 'string' && p.startsWith('sample:') || note.noteClass === 'material-base' || note.noteClass === 'material-fragment'; });
  return hasAudio ? 'marked as Root Follow Loop (synthesized, audio blocks granular: hybrid)' : 'marked as Root Follow Loop (synthesized, no granulation)';
}
/* NodalLibraryManager, EntrophonLibraryManager & EntrophonSoundEditor live in src/rooms/01_canonical_instrument_managers.js */
function __f52FullDrumHitInspector({selectedHit}){
 const [expanded,setExpanded]=P.useState(false);
 const latest=__f52EnsureDrumGrid(__mlSharedDrumMachine.liveEdit?.grid||__mlGridFromSelection(__mlSharedDrumMachine.snapshot));
 const selected=selectedHit&&latest.laneOrder.includes(selectedHit.lane)&&selectedHit.index<latest.stepCount?selectedHit:null;
 const velocity=selected?latest.laneSteps[selected.lane]?.[selected.index]||0:0;
 const program=selected?WH(latest.stepPrograms?.[selected.lane]?.[selected.index],selected.lane,selected.index,velocity):null;
 const params=[['Velocity','velocity',0,1.25,velocity],['Microtiming','offset',-.45,.45,program?.microOffsetRatio||0],
  ['Pan','pan',-1,1,program?.layers?.[0]?.panOffset||0],['Chance','probability',0,1,program?.probability??1],
  ['Decay','decay',.2,2,program?.decayLock??1],['Tone','tone',0,1,program?.toneLock??1],['Hall (long reverb)','hall',0,1,program?.hall??0]];
 return u.jsxs('div',{className:'rounded border border-neutral-800 bg-neutral-950/70 px-3 py-2 text-xs',children:[
  u.jsx('button',{type:'button',onClick:()=>setExpanded(v=>!v),'aria-label':'Toggle full drum hit details',className:'text-amber-200',children:(expanded?'▾ ':'▸ ')+'Last Drum Hit'+(selected?' · '+(__f52DrumLaneNames[selected.lane]||selected.lane)+' · Step '+(selected.index+1):' · select a step')}),
  expanded&&selected?u.jsx(__F52HitScopeSwitch,{lane:selected.lane}):null,
  expanded&&(selected?u.jsx('div',{className:'mt-2 grid grid-cols-2 gap-3 md:grid-cols-3',children:params.map(([label,field,min,max,value])=>u.jsxs('label',{className:'flex flex-col gap-1 text-neutral-300',children:[label+' · '+Number(value).toFixed(2),u.jsx('input',{type:'range','aria-label':'Full Drum Hit '+label,min,max,step:.01,value,onChange:e=>__f52PatchDrumScoped(selected.lane,selected.index,field,Number(e.target.value)),className:'w-full'})]},field))}):u.jsx('div',{className:'pt-2 text-neutral-500',children:'Click a drum grid step to edit its individual timing, velocity and tone.'}))
 ]});
}
function __f52FullDrumSampleInspector({lane}){
 const [rows,setRows]=P.useState([]),[status,setStatus]=P.useState('');
 P.useEffect(()=>{let active=true;const refresh=()=>gs().then(items=>{if(active)setRows(items)}).catch(()=>{if(active)setStatus('Sample database unavailable.')});
  refresh();window.addEventListener('xensonar:melodic-sample-library-updated',refresh);
  return()=>{active=false;window.removeEventListener('xensonar:melodic-sample-library-updated',refresh)};
 },[]);
 const grid=__f52EnsureDrumGrid(__mlSharedDrumMachine.liveEdit?.grid||__mlGridFromSelection(__mlSharedDrumMachine.snapshot));
 const slot=grid.sampleSlots[lane]||{id:'',name:'',volume:1,pan:0};
 const name=__f52DrumLaneNames[lane]||lane;
 const patch=(delta)=>{const latest=__f52EnsureDrumGrid(__mlSharedDrumMachine.liveEdit?.grid||grid);
  latest.sampleSlots[lane]={...latest.sampleSlots[lane],...delta};__f52CommitSharedDrumGrid(latest)};
 /** @param {string} id */ const choose=id=>{const row=rows.find(v=>v.id===id);patch({id,name:row?.name||''});setStatus(row?'Linked '+row.name+'.':'Sample unlinked.')};
 const upload=async (/** @type {File} */ file)=>{if(!file)return;const source=__f351DrumSource(__mlSharedDrumMachine.snapshot);setStatus('Importing '+file.name+'…');
  try{const result=await __f52ImportDrumSample(file);setRows(await gs());
   if(source!==__f351DrumSource(__mlSharedDrumMachine.snapshot)){setStatus('Saved to database. Pattern changed — choose sample manually.');return;}
   patch({id:result.id,name:result.name});setStatus('Linked '+result.name+'.');
  }catch(error){setStatus('Import failed: '+(error?.message||String(error)))}}
 return u.jsxs('div',{className:'space-y-3 rounded border border-teal-800 bg-neutral-950/70 p-3 text-xs',children:[
  u.jsxs('div',{className:'flex items-center gap-2 font-medium text-teal-100',children:[u.jsx('span',{className:'h-2.5 w-2.5 rounded-full',style:{backgroundColor:__f52DrumLaneColors[lane]}}),name+' · Raw Audio']}),
  u.jsxs('label',{className:'block space-y-1 text-neutral-300',children:['Sample Database',u.jsxs('select',{'aria-label':name+' sample',value:slot.id||'',onChange:e=>choose(e.target.value),className:'w-full rounded border border-teal-800 bg-neutral-900 px-2 py-2 text-teal-50',children:[
   u.jsx('option',{value:'',children:'— No sample —'}),
   ...(slot.id&&!rows.some(row=>row.id===slot.id)?[u.jsx('option',{value:slot.id,children:'Missing: '+(slot.name||slot.id)})]:[]),
   ...rows.map(row=>u.jsx('option',{value:row.id,children:row.name+' · '+Number(row.durationSec||0).toFixed(1)+'s'},row.id))]})]}),
  u.jsx('label',{className:'block cursor-pointer rounded border border-teal-700 px-3 py-2 text-center text-teal-100',children:['Upload Raw Audio…',u.jsx('input',{type:'file',accept:'audio/*,.wav,.aiff,.aif,.flac,.mp3,.ogg,.m4a',className:'sr-only','aria-label':name+' upload',onChange:e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value='';}})]}),
  ...[['Volume','volume',0,2,.01],['Pan','pan',-1,1,.01]].map(([caption,field,min,max,step])=>u.jsxs('label',{className:'flex items-center gap-2 text-neutral-300',children:[u.jsx('span',{className:'w-12',children:caption}),u.jsx('input',{type:'range','aria-label':name+' '+field,min,max,step,value:slot[field]??(field==='volume'?1:0),onChange:e=>patch({[field]:Number(e.target.value)}),className:'flex-1'}),u.jsx('span',{className:'w-11 text-right',children:(slot[field]??(field==='volume'?1:0)).toFixed(2)})]},field)),
  u.jsx('p',{className:'text-[11px] text-neutral-500',children:'Sample references, timing markers and hit velocities belong to the same beat in both Drum Machine views.'}),
  status&&u.jsx('div',{role:'status',className:'text-teal-200',children:status})]});
}
function Jhe(/** @type {number} */ e,/** @type {number} */ t,/** @type {number} */ n,/** @type {number[]} */ r){const a=Math.max(1,Math.round(t||1)),o=No(n),s=clampNum(e,0,.999999)*a,l=Math.max(0,Math.min(a-1,Math.floor(s))),c=s-l,d=_T(o,r);let p=o-1;for(let f=0;f<o;f+=1)if(c>=d[f]&&c<d[f+1]){p=f;break}return l*o+p}
function pfe(e){ch();const t=e??(n=>n);return P.useSyncExternalStore(XH,()=>t(lc),()=>t(lc))}
function m0e(e){uh();const t=e??(n=>n);return P.useSyncExternalStore(mV,()=>t(Ei),()=>t(Ei))}
function uL(/** @type {string} */ e,t=[]){if(typeof e==="string"&&e.startsWith("entrophon:"))return entrophonFindInstrument(e)?.name??"Entrophon Instrument";if(__mlLiveId(e))return __mlLiveGroups().flatMap(g=>g.options).find(o=>o.id===e)?.label??e;return bW(e,t)?.label??e??"Sound"}
function jye(e,t){return e.includes(`· ${t}`)?e:`${e} · ${t}`}
function Gye(e=[],/** @type {Xen.LoopComposer | null} */ nodalComposer=null){const t=/** @type {any[]} */ ([...cL,...e.map(gW)]);return _ye.map(n=>({...n,options:t.filter((/** @type {any} */ r)=>r.groupId===n.id).sort((r,a)=>r.label.localeCompare(a.label)).map(r=>({id:r.id,label:jye(r.label,r.originLabel),hint:r.hint,originLabel:r.originLabel,baseHz:r.baseHz}))})).filter(n=>n.options.length>0).concat(/** @type {any[]} */ ([...nodalInstrumentMenu(nodalComposer),...__mlLiveGroups()]))}
function c7(/** @type {string} */ e){return typeof e=="string"&&(e===ag.carrierPink||e.startsWith(`${ag.carrierPink}:`))}
function Tp(/** @type {string} */ e){return l7(e)||c7(e)}
function d7(/** @type {Xen.ComposerNote | null} */ e){return!!e&&(c7(e.trackId)||e.noteClass==="carrier-field"||e.noteClass==="carrier-fragment"||!!e.carrierIntegralField)}
function TEe(/** @type {Xen.ComposerNote} */ e){return e?.noteClass==="carrier-fragment"}
function ps(/** @type {Xen.ComposerNote | null} */ e){return fs(e)||d7(e)}
function MM(/** @type {Xen.ComposerNote} */ e){return d7(e)?"carrier-field":fs(e)?"material":null}
function LEe(/** @type {Xen.ComposerNote} */ e){return MM(e)==="carrier-field"?"carrier-fragment":"material-fragment"}
function uc(/** @type {Xen.ComposerNote} */ e){const t=MM(e);return t==="carrier-field"?TEe(e)?"Carrier-Fragment":"Carrier Field Clip":t==="material"?u7(e)?"Material-Fragment":"Material Base":"Import Body"}
function BEe(e,/** @type {number} */ t,/** @type {number} */ n){if(!e||e.schemaVersion!=="carrier-integral-field-v1"||!Array.isArray(e.voices))return null;const r=Math.max(0,Math.min(1,Number.isFinite(t)?t:0)),a=Math.max(r+1e-4,Math.min(1,Number.isFinite(n)?n:1)),o=Math.max(1e-4,a-r),i=[];for(const s of e.voices){const l=Math.max(0,Math.min(1,s.startRatio)),c=Math.max(l,Math.min(1,s.startRatio+Math.max(1e-4,s.durationRatio))),d=Math.max(l,r),p=Math.min(c,a);p<=d+1e-4||i.push({...s,id:`${s.id||s.voiceId||"voice"}:slice:${r.toFixed(4)}-${a.toFixed(4)}`,startRatio:Math.max(0,Math.min(1,(d-r)/o)),durationRatio:Math.max(.001,Math.min(1,(p-d)/o))})}return{...e,label:`${e.label||"Carrier"} · Fragment`,voices:i,totalBeats:Math.max(1e-4,(e.totalBeats||1)*o)}}
function melodicInstrumentTracks(/** @type {Xen.LoopComposer} */ composer){return composer.tracks.filter(track=>!Tp(track.id))}
function removeLastMelodicInstrument(/** @type {Xen.LoopComposer} */ composer){
 const slots=melodicInstrumentTracks(composer);
 if(slots.length<=4)return null;
 const last=slots[slots.length-1];
 const id=last.id;
 composer.tracks=composer.tracks.filter(t=>t.id!==id);
 composer.notes=composer.notes.filter(n=>n.trackId!==id);
 composer.activeTrackIds=composer.activeTrackIds.filter(key=>key!==id);
 if(composer.selectedTrackId===id){composer.selectedTrackId=melodicInstrumentTracks(composer)[0]?.id??composer.tracks[0]?.id??null;composer.selectedNoteId=null}
 if(composer.selectedNoteId&&!composer.notes.some(n=>n.id===composer.selectedNoteId))composer.selectedNoteId=null;
 return last;
}
function addMelodicInstrument(/** @type {Xen.LoopComposer} */ composer){
 if(melodicInstrumentTracks(composer).length>=MELODIC_INSTRUMENT_LIMIT)return null;
 const template=[...Vp,...MELODIC_EXTRA_TRACKS].find(track=>!composer.tracks.some(existing=>existing.id===track.id));
 if(!template)return null;
 const track={...template};composer.tracks.push(track);composer.activeTrackIds=[...new Set([...composer.activeTrackIds,track.id])];composer.selectedTrackId=track.id;composer.selectedNoteId=null;
 return track;
}
function AO(/** @type {import('../ts/melodic/melodicRoom').AnalysisBundle} */ e,/** @type {string} */ t,/** @type {number} */ n,/** @type {number} */ r){const a=gE(e,t);return uQ(a,e.width,e.height,n,r)}
function LM(e){return e?e.slice():null}
function Ek(/** @type {Xen.SpectralGrid} */ e,t=null,n=null){return{spectral:e.cloneData(),warpTime:LM(t),warpPitch:LM(n)}}
function MO(/** @type {Xen.SpectralGrid} */ e,t,n){e.restoreData(t.spectral),n?.(LM(t.warpTime),LM(t.warpPitch))}
function gQ(/** @type {number} */ e,/** @type {number} */ t,/** @type {number} */ n,r=.05){const a=Math.max(r,Math.min(t,n));return{startSec:Math.max(0,Math.min(n-a,e)),durationSec:a}}
function tLe(e,t,/** @type {number} */ n,r=2.2){const a=Math.max(.15,Math.min(n,t*r)),o=e+t*.5;return gQ(o-a*.5,a,n,.15)}
async function FLe(){if(typeof indexedDB>"u")return;const e=await em(BM,"Failed to load SyntheticForge workspace projects");CQ(e.map(RQ))}
function TLe(){RO||(RO=!0,FLe().catch(e=>{console.warn("[xensonar][synthetic-forge-workspace-library][hydrate]",e)}))}
function LLe(e){TLe();const t=e??(n=>n);return P.useSyncExternalStore(n=>(ME.add(n),()=>ME.delete(n)),()=>t(xE),()=>t(xE))}
/**
 * A finished sound becomes a material as any other program could send it.
 * @param {import('../ts/melodic/melodicRoom').ExternalSound} e
 * @returns {import('../ts/live/materialLibrary').MaterialPackage}
 */
function WLe(e){const t=e.loopEndSec;return{schemaVersion:qT,id:`external-${e.name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g,"-")||"material"}-${Math.random().toString(36).slice(2,8)}`,name:e.name,role:"loop",audio:{kind:"wav",blob:e.blob,mimeType:e.blob.type||"audio/wav",durationSec:t},timing:{bpm:Number.isFinite(e.bpm)&&(e.bpm??0)>0?/** @type {number} */ (e.bpm):108,bars:Math.max(1,Math.round(e.bars)),beatsPerBar:Math.max(1,Math.round(e.beatsPerBar||4)),loopStartSec:Math.max(0,e.loopStartSec??0),loopEndSec:Math.max(0,e.loopEndSec),intendedLoopDurationSec:Math.max(0,e.intendedLoopDurationSec??e.loopEndSec)},guide:{segmentsPerBar:e.segmentsPerBar,markers16:e.markers16},pitch:{rootHz:e.rootHz??null},renderInfo:{sourceDevice:e.sourceDevice??"ExternalForgeExample",sourceVersion:e.sourceVersion??"0.1.0",renderMode:e.renderMode??"unknown",notes:e.notes,preferredMyzelGroup:e.preferredMyzelGroup,workspaceOrigin:e.workspaceOrigin,transitionGuard:e.transitionGuard,balanceCarrier:e.balanceCarrier,routeSummary:e.routeSummary,stabilizeBy:e.stabilizeBy},provenance:{createdAt:new Date().toISOString()}}}
