/**
 * Multitrack Room — Stateless UI Panels (Header, Transport, Material/Master, List View, Inspector & Track FX)
 *
 * Part 2 of js-020b-xen-room-multitrack (loaded between 032-xen-room-multitrack-dsp.js and 032-xen-room-multitrack.js).
 */
const _me=__XenTs_multitrackEditMath;
const XMT_TOOLTIPS=Object.freeze({
 Tempo:'Project tempo in BPM (20–400). Clips in tempo-fit or source-tempo mode follow it by playback rate only.',
 Length:'Clip length in beats. Longer than the material: the material loops.',
 In:'Offset into the material in beats (where the clip starts reading).',
 Gain:'Clip gain (0–2, 1 = unchanged).',
 Stretch:'Stretch (>1) or compress (<1) this clip. 1 = original. Same as dragging the lower half of a clip edge. Nothing is rewritten: reset brings the original back.',
 'Pitch ct':'Granular pitch offset of this clip in cents (100 = one 12-EDO semitone, any value in between is fine). Independent of the speed.',
 'Track pitch ct':'Granular pitch offset for every clip on this track, in cents.',
 'Echo beats':'Echo time in beats (0 = off). Any value works: 0.5 = eighth, 0.75 = dotted eighth, 0.333 = triplet. It follows the project tempo.',
 'Room s':'Length of the shared reverb room in seconds (one room for all tracks).',
 'Fade in':'Fade-in length in beats (at most half the clip). Also: drag the round handle at the top left of the clip.',
 'Fade out':'Fade-out length in beats (at most half the clip). Also: drag the round handle at the top right of the clip.'
});

function xmtNumIn(/** @type {string} */ label,/** @type {number} */ value,/** @type {number} */ min,/** @type {number} */ max,/** @type {number} */ stepv,onv,/** @type {number=} */ w){
 return u.jsxs('label',{title:XMT_TOOLTIPS[label],children:[label,u.jsx('input',{type:'number',min,max,step:stepv,value:Math.round(value*1000)/1000,style:w?{width:w}:null,onChange:e=>onv(num(e.target.value,value))})]});
}

function xmtFadeShape(/** @type {string} */ dir,c,updClip){
 const key=dir==='in'?'fadeInShape':'fadeOutShape';
 return u.jsxs('select',{value:c[key]||'','aria-label':'Fade '+dir+' shape','data-xmt-fade-shape':dir,title:'Shape of the fade '+dir+'. Linear: even slope (right for the same sound crossing itself). Equal power: stays loud in the middle (right for crossfades between different sounds). S-curve: soft start and end.',onChange:e=>updClip(c.id,{[key]:e.target.value||undefined},'Fade '+dir+': '+FADE_NAME[e.target.value||'']),children:[u.jsx('option',{value:'',children:'linear'}),u.jsx('option',{value:'eq',children:'equal power'}),u.jsx('option',{value:'s',children:'S-curve'})]},'fs'+dir);
}

function XmtHeader({project,nT,bpb,projRev,projectActions,commit}){
 return u.jsxs('header',{className:'xmt-head',children:[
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
 ]});
}

function XmtTransportBar({project,bpb,playing,stop,play,cursor,setCursor,announce,metro,toggleMetro,countIn,toggleCountIn,addMarker,setLoop,recording,startRec,busy,inMeterRef,recDevice,setRecDevice,inputs,latencyMs,setRecLat,commit,follow,setFollow,undo,redo,listView,setListView}){
 return u.jsxs('div',{className:'bar row',children:[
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
  u.jsx('button',{type:'button',onClick:undo,title:'Undo · Ctrl+Z','aria-label':'Undo (Ctrl+Z)',children:'↶'}),
  u.jsx('button',{type:'button',onClick:redo,title:'Redo · Ctrl+Shift+Z','aria-label':'Redo (Ctrl+Shift+Z)',children:'↷'}),
  u.jsx('button',{type:'button','aria-pressed':listView,title:'Show all clips as an editable table (keyboard and screen reader friendly)',onClick:()=>setListView(v=>{const n=!v;try{localStorage.setItem('xensonar.mt.listview',n?'1':'0')}catch{}return n}),children:'List view'})]});
}

function XmtMaterialMasterBar({project,projectRef,pick,setPick,lib,addClipAt,trackSel,cursor,addTrack,busy,rhythm,addRhythm,importRef,importFiles,commit,meterRef,peakRef,resetPeak,exportFormat,setExportFormat,exportFinish,setExportFinish,songEnd,exportMix,exportMenu}){
 return u.jsxs('div',{className:'bar row',children:[
  u.jsxs('label',{children:['Material',u.jsxs('select',{value:pick,onChange:e=>setPick(e.target.value),title:'Material from the library to place · double-click a track to insert it there','aria-label':'Material from the library',children:[
   lib.length?null:u.jsx('option',{value:'',children:'Library empty: send material from the Forge or Loop-Rec first'}),
   ...lib.map(e=>u.jsx('option',{value:e.id,children:(e.name||e.id)+' · '+matBeats(e)+' beats'+(e.bpm?' · '+e.bpm+' BPM':'')+(e.sessionTake?' · take':'')},e.id))]})]}),
  u.jsx('button',{type:'button',onClick:()=>addClipAt(trackSel,cursor),title:'Place the chosen material on the selected track at the cursor',disabled:!lib.length,children:'+ Clip at cursor'}),
  u.jsx('button',{type:'button',onClick:()=>addTrack(trackSel),title:'Add an empty track below the selected one',children:'+ Track'}),
  /* ROOM4-08: drum and bass patterns as direct sources (rendered by their own owners, no recording step) */
  u.jsxs('select',{value:'',disabled:busy||!rhythm.drums.length,'aria-label':'Add a drum pattern as a new track','data-xmt-add-drums':'true',title:rhythm.ready?'Render a drum pattern from the Live Room library and lay it on a new track at the cursor. It follows the project tempo; the pattern itself is not changed.':'Open the Live Room once so the drum library is available.',onChange:e=>{const id=e.target.value;if(id)void addRhythm('drum',id)},children:[u.jsx('option',{value:'',children:'+ Drums …'}),...rhythm.drums.map(d=>u.jsx('option',{value:d.id,children:d.name},d.id))]}),
  u.jsxs('select',{value:'',disabled:busy||!rhythm.bass.length,'aria-label':'Add a bass pattern as a new track','data-xmt-add-bass':'true',title:rhythm.ready?'Render a bass pattern or saved bass clip with the current bass sound and lay it on a new track at the cursor.':'Open the Live Room once so the bass library is available.',onChange:e=>{const id=e.target.value;if(id)void addRhythm('bass',id)},children:[u.jsx('option',{value:'',children:'+ Bass …'}),...rhythm.bass.map(d=>u.jsx('option',{value:d.id,children:d.name},d.id))]}),
  u.jsx('button',{type:'button',disabled:busy,onClick:()=>importRef.current?.click(),title:'Import audio files: each becomes a new track; tempo is detected and the clip is beat-aligned and fitted to the session tempo by playback rate (the file itself is kept unchanged).',children:'⤒ Import audio'}),
  u.jsx('input',{type:'file',ref:importRef,accept:'audio/*,audio/mpeg,.wav,.mp3,.ogg,.flac,.m4a,.aac',multiple:true,style:{display:'none'},onChange:e=>{const f=e.target.files;void importFiles(f);e.target.value=''}}),
  u.jsx('span',{style:{flex:1}}),
  u.jsxs('label',{children:['Master',u.jsx('input',{type:'range',min:0,max:1.5,step:.01,value:project.master.volume,title:'Master volume of the arrangement '+gainDb(project.master.volume),'aria-label':'Master volume','aria-valuetext':gainDb(project.master.volume),onChange:e=>commit({...project,master:{...project.master,volume:num(e.target.value,.9)}})})]}),
  /* MT-MASTER-01: master strip (Glue · Tape · Air · Limit) – listening and mixdown alike; stems stay raw */
  ...(()=>{const ms=project.master.strip||MASTER_STRIP_DEF,setMs=(patch,/** @type {string=} */ label)=>{const cur=projectRef.current||project;commit({...cur,master:{...cur.master,strip:{...(cur.master.strip||MASTER_STRIP_DEF),...patch}}},label)},/* from the CURRENT project: two quick changes must not overwrite each other */
    rng=(/** @type {string} */ key,/** @type {string} */ label,/** @type {number} */ min,/** @type {number} */ max,/** @type {number} */ step,val,/** @type {string} */ txt,/** @type {string} */ title)=>u.jsxs('label',{className:'xmt-ms',title,children:[label,u.jsx('input',{type:'range',min,max,step,value:val,'aria-label':'Master '+label,'aria-valuetext':txt,'data-xmt-master-strip':key,onChange:e=>setMs({[key]:num(e.target.value,val)})}),u.jsx('small',{children:txt})]});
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
  u.jsx('button',{type:'button',disabled:busy||!songEnd,'aria-label':'More export options','data-xmt-export-more':'true',title:'More: stems (one file per track, zipped) · open the mixdown in the Wave Editor for mastering',onClick:exportMenu,children:'⋯'})]});
}

function XmtListView({project,libMap,step,bpb,len,updClip,removeClip}){
 return u.jsx('div',{className:'bar',children:u.jsx('table',{children:u.jsxs('tbody',{children:[
  u.jsxs('tr',{children:['Track','Material','Start (beat)','Position','Length','In','Gain','Fade in','Fade out','',''].map((h,i)=>u.jsx('th',{children:h},i))}),
  ...project.tracks.flatMap(t=>t.clips.map((/** @type {Xen.MultitrackClip} */ c)=>u.jsxs('tr',{children:[u.jsx('td',{children:t.name}),u.jsx('td',{children:libMap.get(c.materialId)?.name||u.jsx('span',{className:'err',children:'missing'})}),
   u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Start beat',value:c.startBeat,onChange:e=>updClip(c.id,{startBeat:Math.max(0,num(e.target.value,c.startBeat))})})}),
   u.jsx('td',{children:fmtPos(c.startBeat,bpb)}),
   u.jsx('td',{children:u.jsx('input',{type:'number',min:step,step,'aria-label':'Length in beats',value:len(c),onChange:e=>updClip(c.id,{lenBeats:Math.max(step,num(e.target.value,len(c))),repeats:undefined})})}),
   u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Offset into material (beats)',value:c.inBeat,onChange:e=>updClip(c.id,{inBeat:Math.max(0,num(e.target.value,c.inBeat))})})}),
   u.jsx('td',{children:u.jsx('input',{type:'number',min:0,max:2,step:.05,'aria-label':'Clip gain',value:c.gain,onChange:e=>updClip(c.id,{gain:clamp(num(e.target.value,1),0,2)})})}),
   u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Fade in (beats)',value:c.fadeIn,onChange:e=>updClip(c.id,{fadeIn:Math.max(0,num(e.target.value,0))})})}),
   u.jsx('td',{children:u.jsx('input',{type:'number',min:0,step,'aria-label':'Fade out (beats)',value:c.fadeOut,onChange:e=>updClip(c.id,{fadeOut:Math.max(0,num(e.target.value,0))})})}),
   u.jsx('td',{children:u.jsx('button',{type:'button','aria-pressed':c.muted,onClick:()=>updClip(c.id,{muted:!c.muted}),title:'Mute this clip · M',children:'Mute'})}),
   u.jsx('td',{children:u.jsx('button',{type:'button',onClick:()=>removeClip(c.id),title:'Remove this clip (the material stays in the library) · Delete','aria-label':'Remove clip',children:'Remove'})})]},c.id)))]})})});
}

function XmtSelectionBar({group,setGroup,selIds,findClip,patchClips,duplicateClips,copyClips,matchLoudness,groupBounds,setLoop,removeClips,selF,libMap,bpb,step,len,updClip,setFit,setStretch,resetWarp,tapeInfo,warpInfo,removeClip}){
 if(group.length>1){
  return u.jsxs('div',{className:'bar row','data-xmt-group':String(group.length),children:[u.jsx('strong',{children:group.length+' clips selected'}),u.jsx('span',{className:'muted',children:'drag one to move all · Del removes · Ctrl+D duplicates · Ctrl+C copies · Esc clears'}),
   u.jsx('button',{type:'button',onClick:()=>{const ids=selIds(),all=ids.every(id=>findClip(id)?.c.muted);patchClips(ids,()=>({muted:!all}),all?'Clips unmuted':'Clips muted')},title:'Mute / unmute all selected · M',children:'Mute'}),
   u.jsx('button',{type:'button',onClick:()=>duplicateClips(selIds()),title:'Duplicate the whole selection after itself · Ctrl+D',children:'Duplicate'}),
   u.jsx('button',{type:'button',onClick:()=>copyClips(selIds()),title:'Copy · Ctrl+C, paste at the cursor with Ctrl+V',children:'Copy'}),
   u.jsx('button',{type:'button',onClick:()=>matchLoudness(selIds()),'data-xmt-level':'true',title:'Bring every selected clip to the same loudness (−18 LUFS, measured like the mixdown: ITU-R BS.1770) with its clip gain. Nothing is rendered.',children:'Match loudness'}),
   u.jsx('button',{type:'button',onClick:()=>{const {a,b}=groupBounds(selIds());setLoop({start:a,end:b,on:true})},title:'Loop exactly the selected region',children:'Loop it'}),
   u.jsx('button',{type:'button',onClick:()=>removeClips(selIds()),title:'Remove all selected clips (the material stays in the library) · Delete',children:'Remove'}),
   u.jsx('button',{type:'button',onClick:()=>setGroup([]),children:'Select none'})]});
 }
 if(!selF)return null;
 return u.jsxs('div',{className:'bar row',children:[u.jsx('strong',{children:libMap.get(selF.c.materialId)?.name||'missing material'}),
  u.jsx('span',{className:'muted',children:'on '+selF.t.name+' · starts '+fmtPos(selF.c.startBeat,bpb)}),
  u.jsx('span',{className:'muted','data-clip-source-info':'true',title:'Source audio of this clip (channels, sample rate, length). Bit depth is not shown: the decoded audio is internal floating point.',children:sourceInfo(audio.get(selF.c.materialId)?.buffer)}),
  xmtNumIn('Length',len(selF.c),step,1e5,step,v=>updClip(selF.c.id,{lenBeats:Math.max(step,v),repeats:undefined}),70),
  xmtNumIn('In',selF.c.inBeat,0,1e5,step,v=>updClip(selF.c.id,{inBeat:Math.max(0,v)})),
  xmtNumIn('Gain',selF.c.gain,0,2,.05,v=>updClip(selF.c.id,{gain:clamp(v,0,2)})),
  xmtNumIn('Fade in',selF.c.fadeIn,0,256,step,v=>updClip(selF.c.id,{fadeIn:Math.max(0,v)})),xmtFadeShape('in',selF.c,updClip),
  xmtNumIn('Fade out',selF.c.fadeOut,0,256,step,v=>updClip(selF.c.id,{fadeOut:Math.max(0,v)})),xmtFadeShape('out',selF.c,updClip),
  u.jsx('button',{type:'button','aria-pressed':selF.c.muted,title:'Mute this clip · M',onClick:()=>updClip(selF.c.id,{muted:!selF.c.muted}),children:'Mute'}),
  u.jsxs('label',{title:'How the clip is brought to the project tempo. All modes only change the playback rate (tape); the stored audio stays untouched, so the way back is lossless.',children:['Fit',u.jsxs('select',{value:selF.c.fit,onChange:e=>setFit(selF.c,e.target.value,selF.c.sourceBpm,'Fit changed'),children:[
   u.jsx('option',{value:'natural',children:'Original speed'}),u.jsx('option',{value:'tempo',children:'Bars × beats'}),selF.c.sourceBpm?u.jsx('option',{value:'bpm',children:'Source tempo '+selF.c.sourceBpm+' BPM'}):null]})]}),
  xmtNumIn('Stretch',selF.c.stretch>0?selF.c.stretch:1,.05,20,.01,v=>{if(v>0)setStretch(selF.c,v)},64),
  u.jsxs('label',{title:'Tape: speed and pitch move together (like a tape machine). Granular: the pitch stays where it is while the clip is stretched, compressed or fitted to the tempo; rendered in the background, the stored audio is never changed. Pattern (drum and bass clips): the engine plays the pattern again at the new tempo, like the Live Room, so hits keep their sound.',children:['Warp',u.jsxs('select',{value:selF.c.warp==='grain'?'grain':selF.c.warp==='synth'?'synth':'tape','aria-label':'Warp mode',onChange:e=>updClip(selF.c.id,{warp:e.target.value==='grain'?'grain':e.target.value==='synth'?'synth':undefined},e.target.value==='grain'?'Granular warp: pitch kept':e.target.value==='synth'?'Pattern warp: rendered again at the new tempo':'Tape warp'),children:[u.jsx('option',{value:'tape',children:'Tape'}),u.jsx('option',{value:'grain',children:'Granular (keep pitch)'}),selF.c.synth?u.jsx('option',{value:'synth',children:'Pattern (synthetic, '+(selF.c.synth.kind==='drum'?'drum':'bass')+' engine)'}):null]})]}),
  xmtNumIn('Pitch ct',num(selF.c.pitch,0),-2400,2400,1,v=>updClip(selF.c.id,{pitch:Math.abs(v)<.5?undefined:clamp(v,-2400,2400)}),64),
  u.jsx('button',{type:'button',disabled:!(selF.c.stretch||(selF.c.warp&&!(selF.c.synth&&selF.c.warp==='synth'))||selF.c.pitch||selF.c.reverse),onClick:()=>resetWarp(selF.c),title:'Back to the original: stretch 1, tape, pitch 0, forwards. The source audio was never changed.',children:'Reset warp'}),
  u.jsx('span',{className:'muted','data-clip-warp-info':'true',children:[tapeInfo(selF.c),warpInfo(selF.c,selF.t)].filter(Boolean).join(' — ')}),
  u.jsx('button',{type:'button',onClick:()=>removeClip(selF.c.id),title:'Remove this clip (the material stays in the library) · Delete',children:'Remove clip'})]});
}

function XmtTrackFxBar({project,projectRef,selT,updTrack,commit,autoLane,setAutoLane,eqOpen,setEqOpen}){
 if(!selT)return null;
 const f=fxOf(selT),sh=fxShape(f),set=patch=>updTrack(selT.id,{fx:sanitizeFx({...f,...patch})});
 const sl=(/** @type {string} */ label,/** @type {string} */ title,/** @type {number} */ value,/** @type {number} */ min,/** @type {number} */ max,/** @type {number} */ stepv,on,/** @type {string} */ show)=>u.jsxs('label',{title,children:[label,u.jsx('input',{type:'range',min,max,step:stepv,value,'aria-label':label+' of '+selT.name,style:{width:86},onChange:e=>on(num(e.target.value,value))}),u.jsx('span',{className:'muted',style:{minWidth:46},children:show})]});
 const {lowCutPos:lcV,highCutPos:hcV}=_me.computeTrackFxFilterSliderPos(f.lowCut,f.highCut);
 return u.jsxs('div',{className:'bar row','data-xmt-fx':selT.id,children:[u.jsx('strong',{title:'Effects of the selected track, after its volume, pan and EQ. Playback and mixdown use the same chain.',children:'FX · '+selT.name}),
  sl('Low cut','Removes everything below this frequency (off at the left end).',lcV,0,1,.005,v=>set({lowCut:_me.fxSliderToLowCutHz(v)}),f.lowCut>0?f.lowCut+' Hz':'off'),
  sl('High cut','Removes everything above this frequency (off at the right end).',hcV,0,1,.005,v=>set({highCut:_me.fxSliderToHighCutHz(v)}),f.highCut<20000?(f.highCut>=1000?(f.highCut/1000).toFixed(1)+' kHz':f.highCut+' Hz'):'off'),
  sl('Drive','Soft saturation. More drive is denser and a little louder.',f.drive,0,1,.01,v=>set({drive:v}),f.drive>0?Math.round(f.drive*100)+'%':'off'),
  xmtNumIn('Echo beats',f.echoBeats,0,16,.125,v=>set({echoBeats:Math.max(0,v)}),60),
  sl('Feedback','How long the echo repeats.',f.echoFb,0,.92,.01,v=>set({echoFb:v}),Math.round(f.echoFb*100)+'%'),
  sl('Echo mix','Level of the echo.',f.echoMix,0,1,.01,v=>set({echoMix:v}),Math.round(f.echoMix*100)+'%'),
  sl('Reverb','Send into the shared room.',f.reverb,0,1,.01,v=>set({reverb:v}),f.reverb>0?Math.round(f.reverb*100)+'%':'off'),
  xmtNumIn('Room s',num(project.master.reverbSize,2.2),.2,8,.1,v=>commit({...project,master:{...project.master,reverbSize:clamp(v,.2,8)}}),56),
  /* MT-SPIRAL-01: per-track send into the shared Psychedelic Spiral; its four settings belong to the project (like Room s) */
  /* FX-NET-02: per-track send into the shared Psy Lab chain; the patch belongs to the project */
  sl('Psy Lab','Send into the shared Psy Lab chain of the chosen patch (filter, crystal, shifter, spiral echo, space, chaos).',f.psy,0,1,.01,v=>set({psy:v}),f.psy>0?Math.round(f.psy*100)+'%':'off'),
  ...(f.psy>0?(()=>{const m=psyLab(),list=m?.fxPatches?m.fxPatches():[],cur=psyOf(project.master.psy).patch;return [u.jsxs('label',{title:'Psy Lab patch of the send (factory and your own patches)',children:['Patch',u.jsx('select',{'data-xmt-psy-patch':'true','aria-label':'Psy Lab patch of the send',value:cur,onChange:e=>{const c=projectRef.current||project;commit({...c,master:{...c.master,psy:{...psyOf(c.master.psy),patch:e.target.value}}},'Psy Lab patch '+e.target.selectedOptions[0]?.text)},children:list.map(p=>u.jsx('option',{value:p.id,children:p.name},p.id))})]}),
    u.jsxs('label',{title:'Where the crystal resonators of the Psy Lab chain sit: on the Live Room grid (as in the Psy Lab room) or on a fixed 220 Hz',children:['Crystal',u.jsx('select',{'data-xmt-psy-res':'true','aria-label':'Crystal pitches of the Psy Lab send',value:psyOf(project.master.psy).res,onChange:e=>{const c=projectRef.current||project;commit({...c,master:{...c.master,psy:{...psyOf(c.master.psy),res:e.target.value}}},'Psy Lab crystal: '+e.target.selectedOptions[0]?.text)},children:[u.jsx('option',{value:'grid',children:'Live Room grid'},'g'),u.jsx('option',{value:'fixed',children:'Fixed 220 Hz'},'f')]})]})]})():[]),
  sl('Spiral','Send into the shared Psychedelic Spiral (fold, phaser, crossed echo).',f.spiral,0,1,.01,v=>set({spiral:v}),f.spiral>0?Math.round(f.spiral*100)+'%':'off'),
  ...(f.spiral>0?(()=>{const sp=spiralOf(project.master.spiral),setSp=patch=>{const cur=projectRef.current||project;commit({...cur,master:{...cur.master,spiral:{...spiralOf(cur.master.spiral),...patch}}})};
   return [xmtNumIn('Fold',Math.round(sp.drive*100),0,100,1,v=>setSp({drive:clamp(v/100,0,1)}),50),xmtNumIn('Color',Math.round(sp.color*100),0,100,1,v=>setSp({color:clamp(v/100,0,1)}),50),
    xmtNumIn('Motion',Math.round(sp.motion*100),0,100,1,v=>setSp({motion:clamp(v/100,0,1)}),50),xmtNumIn('Regen',Math.round(sp.feedback*100),0,90,1,v=>setSp({feedback:clamp(v/100,0,.9)}),50)/* 'Regen' (regeneration): the echo already has a 'Feedback' knob */]})():[]),
  u.jsx('button',{type:'button',disabled:!sh,onClick:()=>updTrack(selT.id,{fx:undefined},'Effects off on '+selT.name),title:'Remove all effects from this track',children:'FX off'}),
  u.jsxs('label',{title:'Draw a curve over time for one parameter of this track. Volume is a multiplier on the fader; the other parameters take over their knob while a curve exists. Click the lane to add points.',children:['Automate',u.jsxs('select',{'data-xmt-auto-select':'true','aria-label':'Automation parameter of '+selT.name,value:autoLane&&autoLane.tid===selT.id?autoLane.name:'',onChange:e=>setAutoLane(e.target.value?{tid:selT.id,name:e.target.value}:null),children:[u.jsx('option',{value:'',children:'—'}),...Object.keys(AUTO).map(k=>u.jsx('option',{value:k,children:AUTO[k].label+(hasAuto(selT,k)?' ●':'')},k))]})]}),
  u.jsx('button',{type:'button','data-xmt-eq':selT.id,'aria-pressed':eqOpen===selT.id,onClick:()=>setEqOpen(eqOpen===selT.id?null:selT.id),title:'Open the XenSonar EQ for this track: draw two curves (A/B), morph between them, adaptive or raster bands. It is saved in the arrangement.',children:'EQ'+(selT.eq?' ●':'')})]});
}
