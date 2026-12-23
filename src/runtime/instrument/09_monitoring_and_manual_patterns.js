const M2=400,w2=1760,A4=.1,tie=(e,t,n)=>Math.min(n,Math.max(t,e));function nie({nParamsUI:e,updateNParams:t,setParticleSystem:n,setChurchMode:r,changeGridTuning:a,setGridMode:o,onResetGrid:i,residentEnabled:s,residentVolume:l,residentSystem:c,residentMode:d,onToggleResidentEnabled:p,onResidentVolumeChange:f,onResidentSystemChange:b,onResidentModeChange:g,onOpenInstallationRoom:y,gridBaseInput:x,setGridBaseInput:A,commitGridBase:M,activeGridRack:v,activeGridTuningOptions:w,gridTuningLibraryOptions:R,openGridRack:k}){return u.jsxs("div",{className:"flex flex-col gap-3 border border-neutral-800 bg-neutral-900/50 p-4",children:[u.jsx("h3",{className:"mb-1 border-b border-neutral-800 pb-1 text-[10px] uppercase tracking-widest text-neutral-500",children:"Harmonic System"}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Reference Pitch / Root:",e.gridBase.toFixed(1)," Hz"]}),u.jsxs("div",{className:"flex items-center gap-3",children:[u.jsx(__XenRange,{type:"range",min:M2,max:w2,step:A4,value:e.gridBase,onChange:I=>{const E=tie(parseFloat(I.target.value),M2,w2),F=Math.round(E*10)/10;t({gridBase:F}),A(F.toFixed(1))},className:"w-full cursor-pointer"}),u.jsx(globalThis.__XenDigitInput,{value:e.gridBase,min:M2,max:w2,digits:4,decimals:1,suffix:"Hz","aria-label":"Reference Pitch Hz","data-xen-grid-base-digits":"true",onChange:v=>{const F=Math.round(tie(v,M2,w2)*10)/10;t({gridBase:F}),A(F.toFixed(1))},style:{height:28,padding:"0 6px"}})]}),u.jsx("div",{className:"mt-1 text-[11px] leading-relaxed text-neutral-500",children:"Grid System and Grid Mode use this reference pitch as the root and period anchor. The upper line of the playfield marks this value. Range: 400.0 to 1760.0 Hz."})]}),/* PARTICLE-HEAD-01: Particle System and Particle Mode moved to the header of the Particles band (fse) */u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 flex items-center justify-between text-xs text-neutral-400",children:[u.jsx("span",{children:"Grid System"}),u.jsx("span",{className:"text-emerald-400",children:"(; , / : .)"})]}),u.jsx("select",{value:e.gridTuning,onChange:I=>a(I.target.value),className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:w.map(I=>u.jsx("option",{value:I.value,children:I.label},I.value))}),u.jsxs("div",{className:"mt-2 flex items-center justify-between gap-2 text-[10px] text-neutral-500",children:[u.jsxs("span",{children:["Active Rack:",v.length," / 11 Slots"]}),u.jsx("button",{type:"button",onClick:k,className:"rounded border border-fuchsia-800/70 px-2 py-1 text-fuchsia-200 hover:bg-fuchsia-950/30",children:"Open Grid Workbench"})]})]}),u.jsxs("div",{className:"mt-2",children:[u.jsxs("label",{className:"mb-1 flex items-center justify-between text-xs text-neutral-400",children:[u.jsx("span",{children:"Grid Mode"}),u.jsx("span",{className:"text-emerald-400",children:"(AltGr / Ctrl)"})]}),u.jsx("select",{value:e.gridMode,onChange:I=>o(I.target.value),className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:Ka(e.gridTuning).map(I=>u.jsx("option",{value:I.value,children:I.label},I.value))})]}),u.jsxs("div",{children:[u.jsxs("div",{className:"mb-1 flex items-center justify-between text-xs text-neutral-400",children:[u.jsx("span",{children:"Resident System"}),u.jsx("button",{type:"button",onClick:y,title:"Open the Nodal Center: more Resident systems and controls",className:"text-emerald-400 underline underline-offset-4 hover:text-emerald-300",children:"(More choices here)"})]}),u.jsx("select",{value:c,onChange:I=>b(I.target.value),className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:R.map(I=>u.jsx("option",{value:I.value,children:I.label},I.value))})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 flex items-center justify-between text-xs text-neutral-400",children:[u.jsx("span",{children:"Resident Mode"}),u.jsx("span",{className:"text-emerald-400",children:"(Room III)"})]}),u.jsx("select",{value:d,onChange:I=>g(I.target.value),className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:Ka(c).map(I=>u.jsx("option",{value:I.value,children:I.label},I.value))})]}),u.jsxs("label",{className:"flex cursor-pointer items-center gap-2 text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:s,onChange:p}),"Residents on / off"]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Resident Volume:",(l*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:l,onChange:I=>f(parseFloat(I.target.value)),className:"w-full cursor-pointer"})]}),u.jsxs("div",{className:"mt-auto flex items-center gap-2 pt-2",children:[u.jsxs("label",{className:"flex cursor-pointer items-center gap-2 text-xs text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:e.rememberGrid,onChange:I=>t({rememberGrid:I.target.checked})}),"Save Grid"]}),u.jsx("button",{onClick:i,className:"ml-auto border border-neutral-700 bg-neutral-900 px-2 py-0.5 text-xs text-neutral-400 hover:bg-neutral-800",children:"Grid Reset"})]})]})}const s0=[16,24,27,32,64];function rie(e){const t=Number.isFinite(e)?Math.round(e):16,n=s0.findIndex(r=>r===t);return s0[(n+1+s0.length)%s0.length]}function aie(e){return s0.includes(Math.round(e))}function R2(e,t=16){const n=Number.isFinite(e)?Math.round(e):Math.round(t);return Math.max(1,Math.min(256,n))}const oie=(e,t,n)=>Math.min(n,Math.max(t,e));/* HKE1: Native hotkey panel, kept alongside Controls & Space.
   Uses the EXISTING main-room hotkey mode owner and the shared layout store. */
function __XenHotkeysPanel({mode,onChange}){
 P.useSyncExternalStore(__XenKeyboardLayout.subscribe,__XenKeyboardLayout.getSnapshot,__XenKeyboardLayout.getSnapshot);
 const keycaps=__XenKeyboardLayout.keycaps();
 const descriptions={
  "particle-classic":"A–# toggles individual particles.",
  "material":"A–L selects Material Track slots · Ö/Ä browse · # toggles.",
  "root-follow":"A–L selects Root Follow Loop slots · Ö/Ä browse · # toggles.",
  "keyboard-extension":"Three pitch rows: 1–0 · Q–P · "+keycaps.join(' ')+' · 32 positions.'
 };
 return u.jsxs('section',{className:'xen-hotkeys-new-panel',role:'group','aria-label':'Hotkeys A to hash',children:[
  u.jsx('h3',{children:'Hotkeys A–#'}),
  u.jsx('div',{className:'xen-hotkeys-new-targets',role:'group','aria-label':'Hotkey target',children:[
   ['particle-classic','Particles'],['material','Material Track'],['root-follow','Root Follow Loop'],['keyboard-extension','Keyboard Extension']
  ].map(([value,label])=>u.jsx('button',{type:'button','aria-pressed':mode===value,
    className:'xen-hotkeys-new-option',onClick:()=>onChange(value),children:label},value))}),
  u.jsxs('div',{className:'xen-hotkeys-new-layout',role:'group','aria-label':'Physical keyboard layout',children:[
   u.jsx('span',{children:'Keyboard'}),
   ...[['de','German'],['en','English']].map(([value,label])=>u.jsx('button',{type:'button',
    onClick:()=>__XenKeyboardLayout.set(value),'aria-pressed':__XenKeyboardLayout.getSnapshot()===value,
    children:label},value))]}),
  u.jsx(__XenKeyboardWindowControls,{}),
  u.jsx('p',{className:'xen-hotkeys-new-hint',role:'status',children:descriptions[mode]??descriptions.material})
 ]});
}
/* KBD-WINDOW: the Keyboard Window (which part of the Grid the keys play) with buttons next to its keys, so it can always be moved back whatever the browser or keyboard does with the keys.
   The same owner as the keys (__NodalBallGrid.shiftWindow / resetWindow); the row number is read on a slow timer while this panel is mounted. */
function __XenKeyboardWindowControls(){
 const layout=P.useSyncExternalStore(__XenKeyboardLayout.subscribe,__XenKeyboardLayout.getSnapshot,__XenKeyboardLayout.getSnapshot);
 const [pos,setPos]=P.useState(()=>({at:__NodalBallGrid.windowOffset(),of:__NodalBallGrid.rows().length}));
 P.useEffect(()=>{const t=setInterval(()=>{const at=__NodalBallGrid.windowOffset(),of=__NodalBallGrid.rows().length;setPos(p=>p.at===at&&p.of===of?p:{at,of})},300);return()=>clearInterval(t)},[]);
 const keys=layout==='en'?{down:'[',up:'-'}:{down:'Ü',up:'ß / ?'};
 const move=d=>{__NodalBallGrid.shiftWindow(d);setPos({at:__NodalBallGrid.windowOffset(),of:__NodalBallGrid.rows().length})};
 return u.jsxs('div',{className:'xen-hotkeys-new-layout','data-xen-keyboard-window':'',role:'group','aria-label':'Keyboard window',children:[
  u.jsx('span',{title:'Which part of the Grid the keys play. Start = the lowest Grid step.',children:'Keyboard window · row '+(pos.at+1)+' of '+pos.of}),
  u.jsx('button',{type:'button','aria-label':'Keyboard window up',title:'Keyboard window up (key '+keys.up+')',disabled:pos.at<=0,onClick:()=>move(-1),children:'▲'}),
  u.jsx('button',{type:'button','aria-label':'Keyboard window down',title:'Keyboard window down (key '+keys.down+')',onClick:()=>move(1),children:'▼'}),
  u.jsx('button',{type:'button','aria-label':'Keyboard window to the start',title:'Back to the lowest Grid step',disabled:pos.at<=0,onClick:()=>{__NodalBallGrid.resetWindow();setPos({at:__NodalBallGrid.windowOffset(),of:__NodalBallGrid.rows().length})},children:'⟲ start'})]});
}
/* LIVE-TEMPO-01 UI (zone WARM): "Tempo → X BPM in Y bars · Go". Hands a request to the Live Room tempo map (__XenLiveTempo, owner
   of musical time); the rhythm clock starts it at its next unscheduled 16th and glides evenly per beat; the tempo state is written once
   at the end. 1 bar = 4 beats (the Live Room bar, as Loop-Rec); fractional bars allowed. Moving the tempo slider takes over at once. */
function __XenTempoRampControl({bpm,commit}){
 const tick=P.useSyncExternalStore(__XenLiveTempo.subscribe,()=>{const q=__XenLiveTempo.snapshot();return q?q.state+'|'+q.to:''},()=>'');
 const run=tick?__XenLiveTempo.snapshot():null,[,force]=P.useState(0);
 P.useEffect(()=>{if(!run)return;const id=setInterval(()=>force(x=>x+1),150);return()=>clearInterval(id)},[!!run]);
 const [to,setTo]=P.useState(String(bpm)),[bars,setBars]=P.useState("8"),[unit,setUnit]=P.useState("bars");
 const num=(v,lo,hi,d)=>{const x=parseFloat(v);return Number.isFinite(x)?Math.max(lo,Math.min(hi,x)):d};
 /* LIVE-TEMPO-01: the length in Live Room bars (16 sixteenths, the bar of the drum grid and Loop-Rec) or in beats (any count, e.g. 7) */
 const go=()=>__XenLiveTempo.request(num(to,40,240,bpm),unit==="beats"?num(bars,.25,2048,8):num(bars,.25,512,8)*4,commit);
 const field="w-14 border border-neutral-800 bg-neutral-950 px-1 py-0.5 text-xs text-neutral-300";
 const live=run?.bpm;
 return u.jsxs("div",{"data-xen-tempo-ramp":run?"running":"idle",className:"flex flex-wrap items-center gap-1.5 text-xs text-neutral-400",title:"Glide the Live Room tempo: from the current tempo to the target over the given length, in Live Room bars (16 sixteenths = 4 beats, the bar of the drum grid and Loop-Rec) or in beats (any number, e.g. 7). Drums, bass, particles, Root Follow and Material loops and held Thunder patterns follow beat by beat. The tempo slider takes over at once.",children:[
  u.jsx("span",{children:"Tempo → "}),
  u.jsx(globalThis.__XenDigitInput,{value:num(to,40,240,bpm),min:40,max:240,digits:3,disabled:!!run,"aria-label":"Target tempo (BPM)","data-xen-tempo-ramp-to":!0,style:{height:22,padding:"0 4px"},onChange:v=>setTo(String(v)),onEnter:v=>__XenLiveTempo.request(num(v,40,240,bpm),unit==="beats"?num(bars,.25,2048,8):num(bars,.25,512,8)*4,commit)}),
  u.jsx("span",{children:"BPM in"}),
  u.jsx("input",{type:"number",min:.25,max:unit==="beats"?2048:512,step:unit==="beats"?1:.25,value:bars,disabled:!!run,onChange:ev=>setBars(ev.target.value),onKeyDown:ev=>{if(ev.key==="Enter")go()},className:field,"aria-label":unit==="beats"?"Glide length (beats)":"Glide length (bars)","data-xen-tempo-ramp-bars":!0}),
  u.jsxs("select",{value:unit,disabled:!!run,onChange:ev=>setUnit(ev.target.value),"aria-label":"Glide length unit","data-xen-tempo-ramp-unit":!0,className:"border border-neutral-800 bg-neutral-950 px-0.5 py-0.5 text-xs text-neutral-300",children:[u.jsx("option",{value:"bars",children:"bars"}),u.jsx("option",{value:"beats",children:"beats"})]}),
  run?u.jsx("button",{type:"button",onClick:()=>__XenLiveTempo.stop(commit),"data-xen-tempo-ramp-stop":!0,className:"rounded border border-amber-700/70 px-2 py-0.5 text-amber-100 hover:bg-amber-950/30",children:"Stop · "+(Number.isFinite(live)?live.toFixed(1):"…")+" → "+run.to}):
   u.jsx("button",{type:"button",onClick:go,"data-xen-tempo-ramp-go":!0,className:"rounded border border-cyan-700/70 px-2 py-0.5 text-cyan-100 hover:bg-cyan-950/30",children:"Go"})]})}
function iie({nParamsUI:e,updateNParams:t,onLockCursorToGridChange:n,onCursorSnapModeChange:snapModeFn,onQuantizeToggle:r,onQuantizeBpmChange:a,quantizeGrid:o,particleQuantizeReferenceBars:i,quantizeStepMs:s,onQuantizeGridChange:c,onQuantizeReferenceBarsChange:d}){const rcMode=__xenRightClickGridRootMode(e);return u.jsxs(u.Fragment,{children:[u.jsxs("section",{className:"xen-hotkeys-controls-pair xen-controls-settings-block","data-xen-controls-settings":"true","aria-label":"Controls and Settings",children:[u.jsx("h3",{className:"xen-controls-settings-heading",children:"Controls & Settings"}),u.jsxs("div",{className:"xen-controls-settings-grid",children:[u.jsxs("div",{className:"xen-controls-settings-col flex flex-col gap-2.5",children:[u.jsx("div",{className:"xen-controls-settings-subhead",children:"Pointer & Grid"}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Cursor Speed (Arrows): ",e.cursorSpeed.toFixed(1)]}),u.jsx(__XenRange,{type:"range",min:"1",max:"14",step:"0.5",value:e.cursorSpeed,onChange:f=>t({cursorSpeed:parseFloat(f.target.value)}),className:"w-full cursor-pointer"})]}),u.jsxs("label",{className:"flex cursor-pointer items-center gap-2 text-xs text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:e.gridOn,onChange:f=>t({gridOn:f.target.checked})}),"Show Tuning Grid"]}),u.jsx(__XenGridSpacingControl,{}),/* PSY-SNAP-02: three levels for the lead voice (mouse, Wave Starter, arrows); the Keyboard always plays the open tones */u.jsxs("div",{role:"radiogroup","aria-label":"Cursor snap",className:"flex flex-col gap-1",children:[u.jsx("span",{className:"text-xs text-neutral-400",children:"Snap Cursor to Grid"}),u.jsx("div",{className:"flex gap-1",children:[["scale","Scale","Mouse and arrow keys land on the open Grid tones; the muted steps of the scale are skipped."],["grid","Grid","Mouse and arrow keys land on every Grid line, muted steps included (chromatic): e.g. an exact micro-tonal third on the mouse above chords on the keys."],["free","Free","The mouse glides freely, no Snap."]].map(([m,l,tt])=>u.jsx("button",{type:"button",role:"radio","aria-checked":(!e.lockCursorToGrid?"free":e.cursorSnapAll===!0?"grid":"scale")===m,title:tt,onClick:()=>(typeof snapModeFn==="function"?snapModeFn(m):n(m!=="free")),className:"flex-1 border px-2 py-1 text-xs "+((!e.lockCursorToGrid?"free":e.cursorSnapAll===!0?"grid":"scale")===m?"border-emerald-500/70 bg-emerald-950/40 text-emerald-200":"border-neutral-700 bg-neutral-900 text-neutral-400 hover:text-neutral-200"),children:l},m))})]}),/* UI-HOLD-INTERVAL-01: right-click = Grid Root | Echo | Interval; the root aiming below only for Grid Root */u.jsx(__XenRightClickActionControl,{params:e,update:t}),__xenRightClickAction(e)==="root"&&u.jsxs("div",{role:"radiogroup","aria-label":"Right-click grid root","data-xen-rclick-root-mode":rcMode,className:"flex flex-col gap-1",children:[u.jsx("span",{className:"text-xs text-neutral-400",children:"Right-click Grid Root"}),u.jsx("div",{className:"flex gap-1",children:[["active","Active","Right-click in the playfield snaps to active (open) scale steps only."],["all","All Steps","Right-click in the playfield snaps to any grid step, including muted steps."],["free","Free","Right-click in the playfield sets the grid root to the exact cursor pitch."]].map(([m,l,tt])=>u.jsx("button",{type:"button",role:"radio","aria-checked":rcMode===m,"data-xen-rclick-root-option":m,title:tt,onClick:()=>t({rightClickGridRootMode:m}),className:"flex-1 border px-2 py-1 text-xs "+(rcMode===m?"border-amber-500/80 bg-amber-950/40 text-amber-100":"border-neutral-700 bg-neutral-900 text-neutral-400 hover:text-neutral-200"),children:l},m))}),u.jsx("p",{className:"text-[10px] leading-snug text-neutral-500",children:"Playfield right-click root aiming (Active = open steps, All = incl. muted, Free = exact pitch). Left-edge triangles always include muted steps."})]}),u.jsx(__XenHoldIntervalCards,{interval:__xenRightClickAction(e)==="interval"}),u.jsx("p",{className:"text-[10px] leading-snug text-neutral-500",children:"Keyboard always plays open Grid tones (pink lines); green line = mouse tone."})]}),u.jsx(__XenHotkeysPanel,{mode:e.resonanceHotkeyMode,onChange:mode=>t({resonanceHotkeyMode:mode})}),u.jsx(__XenTouchpadDock,{})]})]}),u.jsxs("div",{className:"xen-time-echo-with-touchpad flex flex-col gap-3 border border-neutral-800 bg-neutral-900/50 p-4",children:[u.jsx("h3",{className:"mb-1 border-b border-neutral-800 pb-1 text-[10px] uppercase tracking-widest text-neutral-500",children:"Time & Echo"}),u.jsxs("label",{className:"flex cursor-pointer items-center gap-2 text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:e.quantizeOn,onChange:f=>r(f.target.checked)}),"Particle Quantization"]}),u.jsxs("div",{children:[u.jsxs("div",{className:"mb-1 flex items-center justify-between gap-2 text-xs text-neutral-400",children:[u.jsx("label",{children:"Live Room Tempo"}),u.jsx(globalThis.__XenDigitInput,{value:e.quantizeBpm,min:40,max:240,digits:3,suffix:"BPM","aria-label":"Live Room Tempo BPM","data-xen-live-tempo-digits":"true",onChange:v=>a(Math.round(v)),style:{height:24,padding:"0 5px"}})]}),u.jsx(__XenRange,{type:"range",min:"40",max:"240",step:"1",value:e.quantizeBpm,onChange:f=>a(parseInt(f.target.value,10)),"aria-label":"Live Room Tempo","data-xen-main-room-tempo":"true",title:"Shared BPM for the main room; particle grid and loop lengths remain independent.",className:"w-full cursor-pointer"}),u.jsx(__XenTempoRampControl,{bpm:e.quantizeBpm,commit:v=>t({quantizeBpm:v})})]}),u.jsxs("div",{className:"grid grid-cols-2 gap-2","data-particle-quantization-in-time-echo":"true",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 flex items-center justify-between text-xs text-neutral-400",children:[u.jsx("span",{children:"Particle Grid"}),u.jsx("span",{className:"text-emerald-300",children:"(Tab)"})]}),u.jsxs("select",{value:aie(o)?String(R2(o)):"other",onChange:f=>{f.target.value!=="other"&&c(parseInt(f.target.value,10))},className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:[s0.map(f=>u.jsxs("option",{value:f,children:[f,"tel"]},f)),u.jsx("option",{value:"other",children:"other"})]}),u.jsx("input",{type:"number",min:1,max:256,step:1,value:R2(o),onChange:f=>c(R2(parseInt(f.target.value||"16",10))),className:"mt-2 w-full border border-neutral-800 bg-neutral-950 p-1 text-xs text-neutral-300","aria-label":"Particle Grid other segments"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Particle Reference: ",i," bars"]}),u.jsx("input",{type:"number",min:.125,max:16,step:.125,value:i,onChange:f=>d(Math.max(.125,Math.min(16,parseFloat(f.target.value||"1")))),className:"w-full border border-neutral-800 bg-neutral-950 p-1 text-xs text-neutral-300",title:"Reference span: slots are distributed across this number of bars"}),u.jsxs("div",{className:"mt-2 rounded border border-neutral-800 bg-neutral-950/50 px-2 py-1 text-xs text-neutral-500",children:["Step: ",s,"ms · Collisions select the active slots; without quantization, movement rhythm may still remain ordered."]})]})]}),u.jsx("hr",{className:"my-1 border-neutral-800"}),u.jsxs("label",{className:"flex cursor-pointer items-center gap-2 text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:e.echoOn,onChange:f=>t({echoOn:f.target.checked})}),"Particle Echo Enabled"]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Echo Tempo: ",e.echoTempo,"ms"]}),u.jsx(__XenRange,{type:"range",min:"100",max:"1000",step:"10",value:e.echoTempo,onChange:f=>t({echoTempo:parseInt(f.target.value,10)}),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Echo Decay: ",(oie(e.echoDecay??.6,0,.96)*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"0.96",step:"0.01",value:e.echoDecay??.6,onChange:f=>t({echoDecay:parseFloat(f.target.value)}),className:"w-full cursor-pointer"})]})]})]})}const sie=40,lie=240,cie=[{mode:"Off",label:"Aus",description:"Continuously Open"},{mode:"Puls 1/4",label:"Slow Pulse",description:"One Impulse per Beat"},{mode:"Puls 1/8",label:"Driving Pulse",description:"Two Pulses per Beat"},{mode:"Puls 1/16",label:"Stutter",description:"Four Pulses per Beat"},{mode:"Synkope",label:"Syncopation",description:"Offset 1/16 pattern"},{mode:"Custom",label:"Custom",description:"Custom 16th-Note Pattern"}],K6=[1,0,0,1,0,0,1,0,0,1,0,1,0,0,1,0];function Sy(e){const t=Array.from({length:16},(n,r)=>e?.[r]?1:0);return t.some(Boolean)?t:[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}function $6(e,t){return e==="Off"?Array.from({length:16},()=>1):e==="Puls 1/4"?[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0]:e==="Puls 1/8"?[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0]:e==="Puls 1/16"?Array.from({length:16},()=>1):e==="Synkope"?Array.from(K6):e==="Custom"?Sy(t):Array.from({length:16},()=>1)}function uie(e){return e==="Puls 1/4"?"1/4":e==="Puls 1/8"?"1/8":e==="Puls 1/16"||e==="Synkope"||e==="Custom"?"1/16":"durchgehend"}function die(e,t,n){return Math.min(n,Math.max(t,e))}function mie(e,t,n,r){if(e==="Off")return 1;const o=60/die(t,sie,lie),i=o/4;if(e==="Puls 1/4")return Math.max(0,1-Math.pow(n%o/o,1.5));if(e==="Puls 1/8"){const s=o/2;return Math.max(0,1-Math.pow(n%s/s,1.2))}if(e==="Puls 1/16")return Math.max(0,1-n%i/i);if(e==="Synkope"||e==="Custom"){const s=e==="Custom"?Sy(r):Array.from(K6),c=Math.floor(n/i)%16,d=n%i/i;return(s[c]??0)*Math.max(0,1-Math.pow(d,.7))}return 1}function pie(e,t){return{mode:e,steps:$6(e,t),subdivisionLabel:uie(e)}}function X6({title:e,open:t,onToggle:n,children:r,tabMode:i=false}){return u.jsxs("div",{className:"rounded border border-violet-800/70 bg-violet-950/20 p-2",children:[u.jsxs("button",{type:"button",onClick:n,role:i?"tab":void 0,"aria-selected":i?t:void 0,className:"flex w-full items-center justify-between rounded border border-violet-700 bg-violet-900/40 px-3 py-2 text-left text-sm text-violet-100 transition hover:bg-violet-900/60",children:[u.jsx("span",{children:e}),u.jsx("span",{className:"text-xs text-violet-300",children:t?"−":"+"})]}),t?u.jsx("div",{className:"mt-2",role:i?"tabpanel":void 0,children:r}):null]})}function U0(e,t=1){const n=typeof e=="number"&&Number.isFinite(e)?e:typeof e=="string"&&e.trim()!==""&&Number.isFinite(Number(e))?Number(e):t;return Math.max(1,Math.min(64,Math.round(n)))}function kw(e,t,n=!0){const r=U0(t,1),a=Array.isArray(e)?e:[];return Array.from({length:r},(o,i)=>{const s=a[i];return s===0?0:s===1||n?1:0})}function hie(e,t){const n=U0(e,1),r=U0(t,1);return n<=1?Array.from({length:r},()=>1):Array.from({length:r},(a,o)=>(o+1)%n===0?1:0)}function fie(e,t,n){const r=U0(t,1),a=kw(e,r);if(a.length<=0)return!0;const i=(Math.max(1,Math.round(Number(n)||1))-1)%a.length;return a[i]!==0}function gie(e,t){return kw(e,t).reduce((n,r)=>n+(r===0?0:1),0)}function x4(e,t){const n=U0(t,1),r=Array.isArray(e)?e:[];return Array.from({length:n},(a,o)=>r[o]===1?1:0)}const bie={neutral:{on:"border-emerald-500 bg-emerald-800/60 text-emerald-100",off:"border-neutral-800 bg-neutral-900 text-neutral-500 hover:bg-neutral-800"},violet:{on:"border-violet-400 bg-violet-700/55 text-violet-50",off:"border-violet-900/70 bg-violet-950/35 text-violet-300/45 hover:bg-violet-900/45"}};/* THUNDER_PITCH01: optional per-slot shift; neutral path retains original PCM and scheduler. */
/* THUNDER-HPM02-DYNAMICS01-BEGIN */
/* Neutral defaults preserve HPM01/legacy patterns. Slot microtiming is a
   fraction of this gesture's slot duration, NOT a global/grid rephase. */
/* STEMS-01: "Record stems → Multitrack" in the Master Recording panel. State lives in __XenStemRecorder; this control only starts / stops it and shows its message. */
function __XenStemRecorderControls({masterRecording,name}){
 /* REC-UI-02: one card. Head = what it does + the record button; then the setup as recognisable controls (segmented "Split" and
    "Tap", a switch for "also on Rec"), then the stems as coloured chips. Same state owner (__XenStemRecorder), same data-attributes. */
 const st=P.useSyncExternalStore(__XenStemRecorder.subscribe,__XenStemRecorder.snapshot,__XenStemRecorder.snapshot);
 const inst=st.setup.mode==='instruments',rec=st.phase==='recording',busy=st.phase==='starting'||st.phase==='finalizing'||st.phase==='sending',locked=rec||busy;
 P.useEffect(()=>{if(st.phase!=='done'&&st.phase!=='error')return;const t=setTimeout(()=>__XenStemRecorder.reset(),20000);return()=>clearTimeout(t)},[st.phase,st.message]);
 const fmt=ms=>{const s=Math.floor(ms/1000);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 const go=()=>{void __XenStemRecorder.start({name}).catch(()=>{})};
 const list=inst?st.setup.parts:st.setup.roles,items=inst?__XenStemRecorder.parts:__XenStemRecorder.roles;
 const seg=(a,b,second)=>[u.jsx("span",{className:"xen-seg-opt"+(second?"":" is-on"),children:a},"a"),u.jsx("span",{className:"xen-seg-opt"+(second?" is-on":""),children:b},"b")];
 return u.jsxs("div",{className:"xen-stems xen-rec-card"+(rec?" is-recording":""),role:"group","aria-label":"Record stems for the Multitrack",children:[
  u.jsxs("div",{className:"xen-rec-card-head",children:[
   u.jsxs("div",{className:"xen-rec-card-title",title:"Rec / Enough! records the stereo take. Stems are separate tracks in the Multitrack.",children:[u.jsx("b",{children:"Stems"}),u.jsx("span",{children:"separate tracks → Multitrack · up to 5 min"})]}),
   u.jsx("button",{type:"button","data-xen-stems-rec":"true","aria-pressed":rec,disabled:busy||(masterRecording&&!rec),onClick:()=>rec?void __XenStemRecorder.stop():go(),className:"xen-stems-rec"+(rec?" is-recording":""),
    title:"Record the Live Room as separate stems for up to 5 minutes and send them to the Multitrack as new tracks. The stems are taken before the master chain; the stereo take is not affected.",
    children:rec?"■ Stop stems · "+fmt(st.ms)+" / "+fmt(st.maxMs):busy?"Stems…":"● Record stems → Multitrack"})]}),
  u.jsxs("div",{className:"xen-stems-setup","data-xen-stems-setup":"true",role:"group","aria-label":"Stems to record",children:[
   u.jsxs("div",{className:"xen-stems-options",children:[
    u.jsxs("div",{className:"xen-rec-field",children:[u.jsx("span",{className:"xen-rec-field-label",children:"Split"}),
     u.jsx("button",{type:"button",className:"xen-seg","data-xen-stem-mode":st.setup.mode,"aria-pressed":inst,disabled:locked,onClick:()=>__XenStemRecorder.configure({mode:inst?"roles":"instruments"}),
      title:inst?"By instrument: the sound engines (particle, wave, keyboard lane, Psy Lab), Drone, Rhythm and the rest, as raw signals before the role EQ and level. Click for the four mixer roles.":"By role: the four mixer roles (Instruments, Drone, Rhythm, Space). Click to split the instruments into their sound engines.",
      children:seg("By role","By instrument",inst)})]}),
    inst?null:u.jsxs("div",{className:"xen-rec-field",children:[u.jsx("span",{className:"xen-rec-field-label",children:"Tap"}),
     u.jsx("button",{type:"button",className:"xen-seg","data-xen-stem-tap":st.setup.tap,"aria-pressed":st.setup.tap==="before-eq",disabled:locked,onClick:()=>__XenStemRecorder.configure({tap:st.setup.tap==="before-eq"?"after-eq":"before-eq"}),
      title:"Where the stems are taken: after the role EQ and level (default, the sum equals what enters the master chain) or before them (the raw role signal; EQ and automatic level are not in the stems).",
      children:seg("After EQ","Before EQ",st.setup.tap==="before-eq")})]}),
    u.jsxs("button",{type:"button",className:"xen-switch"+(st.setup.withTake?" is-on":""),"data-xen-stems-withtake":st.setup.withTake?"on":"off","aria-pressed":!!st.setup.withTake,disabled:locked||masterRecording,onClick:()=>__XenStemRecorder.configure({withTake:!st.setup.withTake}),
     title:"On: the Rec / Enough! button also records the stems chosen here (up to 5 minutes); \"Send to Multitrack\" of that take then sends them as separate tracks. Off: Rec records only the stereo take and Send to Multitrack sends it as ONE track.",
     children:[u.jsx("span",{className:"xen-switch-track","aria-hidden":true,children:u.jsx("i",{})}),u.jsx("span",{children:"Rec also records stems: "+(st.setup.withTake?"on":"off")})]})]}),
   u.jsx("div",{className:"xen-stem-chips",children:items.map(r=>{const on=list.includes(r.id);return u.jsxs("button",{type:"button",className:"xen-stem-chip"+(on?" is-on":""),"data-xen-stem-role":r.id,"aria-pressed":on,disabled:locked,title:r.hint+(on?" - recorded":" - not recorded"),
    onClick:()=>__XenStemRecorder.configure(inst?{parts:on?list.filter(x=>x!==r.id):[...list,r.id]}:{roles:on?list.filter(x=>x!==r.id):[...list,r.id]}),
    children:[u.jsx("i",{className:"xen-stem-dot","aria-hidden":true}),r.name]},r.id)})})]}),
  inst&&!locked?u.jsx("div",{"data-xen-stems-synths":"true",className:"xen-stems-note",children:__XenStemRecorder.describe()}):null,
  st.message?u.jsx("div",{role:"status",className:"xen-stems-note"+(st.phase==="error"?" is-error":" is-status"),children:st.message}):null]});
}
function __xenHoldSlotGain(values,index){
 const value=Array.isArray(values)&&values.length?values[((Math.round(index)%values.length)+values.length)%values.length]:undefined;
 return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(1.5,value)):1;
}
function __xenHoldMicroRatio(values,index){
 const value=Array.isArray(values)&&values.length?values[((Math.round(index)%values.length)+values.length)%values.length]:undefined;
 return typeof value==='number'&&Number.isFinite(value)?Math.max(-.45,Math.min(.45,value)):0;
}
function __xenHoldVolumeVector(values,count){
 const n=Math.max(1,Math.min(256,Math.round(Number(count)||1)));
 return Array.from({length:n},(_,index)=>__xenHoldSlotGain(values,index));
}
function __xenHoldMicroVector(values,count){
 const n=Math.max(1,Math.min(256,Math.round(Number(count)||1)));
 return Array.from({length:n},(_,index)=>__xenHoldMicroRatio(values,index));
}
function __xenHoldSlotDueMs(start,index,interval,ratios){
 const i=Math.max(0,Math.round(index));
 const delta=__xenHoldMicroRatio(ratios,i);
 return start+(i+Math.max(i===0?0:-.45,delta))*interval;
}
function __xenHoldExpressive(volumes,micro){
 return (Array.isArray(volumes)&&volumes.some((_,i)=>Math.abs(__xenHoldSlotGain(volumes,i)-1)>1e-6))||
        (Array.isArray(micro)&&micro.some((_,i)=>Math.abs(__xenHoldMicroRatio(micro,i))>1e-6));
}
/* THUNDER-HPM02-DYNAMICS01-END */
const __xenHoldPitchCache=new WeakMap();
function __xenHoldPitchValue(values,index){
 if(!Array.isArray(values)||index<0||index>=values.length)return 0;
 const raw=values[index];
 return typeof raw==='number'&&Number.isFinite(raw)?Math.max(-1200,Math.min(1200,Math.round(raw*1000)/1000)):0;
}
function __xenHoldPitchVector(values,count){
 const n=Math.max(1,Math.min(256,Math.round(Number(count)||1)));
 return Array.from({length:n},(_,index)=>__xenHoldPitchValue(values,index));
}
function __xenHoldPitchState(values){
 if(!Array.isArray(values)||!values.length)return null;
 if(__xenHoldPitchCache.has(values))return __xenHoldPitchCache.get(values);
 let active=false;
 const ratios=values.map((_,index)=>{
  const cents=__xenHoldPitchValue(values,index);
  if(cents===0)return 1;
  active=true;return Math.pow(2,cents/1200);
 });
 const first=ratios[0]??1;
 const captureRatios=first===1?ratios:ratios.map(r=>r/first);
 const state=active?{ratios,captureRatios,signature:values.map((_,i)=>__xenHoldPitchValue(values,i)).join(',')}:null;
 __xenHoldPitchCache.set(values,state);
 return state;
}
function __xenHoldPitchHz(hz,values,index){
 if(!Number.isFinite(hz)||!Array.isArray(values)||!values.length)return hz;
 const cents=__xenHoldPitchValue(values,index%values.length);
 return cents===0?hz:hz*(__xenHoldPitchState(values)?.ratios[index%values.length]??1);
}
function __xenHoldPitchStateHz(hz,state,index){
 return state?hz*(state.ratios[index%state.ratios.length]??1):hz;
}
/* THUNDER_PITCH02: fretless JI references and slot-native pitch witness. */
/* PITCH04: only in-app context menus are meaningful; never expose browser-native actions
   such as Print, Save As, Reload or Inspect on the XenSonar application surface.
   Use preventDefault only: existing app-specific right-click handlers must still run. */
if(typeof document!=='undefined' && !window.__xenNativeContextMenuGuardV4){
 window.__xenNativeContextMenuGuardV4=true;
 document.addEventListener('contextmenu',event=>{
  if(event.target.closest?.('#root,[data-xen-hold-pitch-popup]'))event.preventDefault();
 },true);
}
/* PITCH03: named reference marks, but the names are visible only while hovering a mark. */
const __xenHoldPitchJIRatios=Object.freeze([
 ['16/15',16/15,'Minor second'],['9/8',9/8,'Major second'],
 ['6/5',6/5,'Minor third'],['5/4',5/4,'Major third'],
 ['4/3',4/3,'Perfect fourth'],['45/32',45/32,'Augmented fourth (tritone)'],
 ['3/2',3/2,'Perfect fifth'],['8/5',8/5,'Minor sixth'],
 ['5/3',5/3,'Major sixth'],['9/5',9/5,'Minor seventh'],
 ['15/8',15/8,'Major seventh'],['2/1',2/1,'Octave']
]);
const __xenHoldPitchJITicks=Object.freeze([
 {cents:0,ratio:'1/1',name:'Unison (root)'},
 ...__xenHoldPitchJIRatios.flatMap(([ratio,value,name])=>{
  const cents=1200*Math.log2(value);
  const [numerator,denominator]=ratio.split('/');
  return [{cents,ratio,name},{cents:-cents,ratio:denominator+'/'+numerator,name:name+' descending'}];
 })
]);
/* HOLD-PLAYHEAD: the slot of the figure that was played last (set once per delivered pulse by the Hold scheduler: plain assignments). The Hold panel reads it to give the slot card a golden border and sleeps its rAF between pulses. */
const __xenHoldPlayheadListeners=new Set();
const __XenHoldPlayhead={lane:'',slot:-1,slots:0,plan:false,at:0,gap:450,serial:0,subscribe(fn){__xenHoldPlayheadListeners.add(fn);return()=>__xenHoldPlayheadListeners.delete(fn)},notify(){if(!__xenHoldPlayheadListeners.size)return;for(const fn of __xenHoldPlayheadListeners)try{fn()}catch{}}};
function __xenHoldPitchTickText(tick){
 return tick.ratio+' · '+tick.name+' · '+(tick.cents>0?'+':'')+Math.round(tick.cents)+' cents';
}
function __xenHoldPitchVisualPct(cents){
 const safe=Number.isFinite(cents)?Math.max(-1200,Math.min(1200,cents)):0;
 return 50-safe/24;
}
function __xenHoldPitchPointerCents(rect,y){
 if(!rect||!Number.isFinite(rect.height)||rect.height<=0||!Number.isFinite(y))return 0;
 return Math.round(Math.max(-1200,Math.min(1200,1200*(rect.top+rect.height/2-y)/(rect.height/2))));
}
/* One slot face for the Main Room cards and the Hold Pattern Studio: slot number over a red pitch line.
   The line sits at the slot's pitch inside the card (+1 period-octave = top edge, -1 = bottom edge, 0 = middle). */
function __xenHoldPitchSlotFace(index,cents){
 return u.jsxs(P.Fragment,{children:[
  u.jsx('span',{className:'xen-hold-pitch-preview','aria-hidden':'true',style:{top:__xenHoldPitchVisualPct(cents)+'%'}}),
  u.jsx('span',{className:'xen-hold-slot-number',children:index+1})
 ]});
}
function iT({label:e,steps:t,tone:n="neutral",maxColumns:r=16,onChange:a,pitches:Q,onPitchChange:W}){
 const o=kw(t,t.length||1),i=bie[n],s=Math.min(r,Math.max(1,o.length)),l=o.length<=4?"h-8":o.length<=8?"h-7":"h-6";
 const [popup,setPopup]=P.useState(null);
 const [hoveredTick,setHoveredTick]=P.useState(null);
 const dragPointer=P.useRef(null);
 const gridRef=P.useRef(null);/* PITCH05: quick tuning - a left click on ANOTHER slot of this ruler while one is open opens that slot's ruler at once */
 const skipSlotClick=P.useRef(false);
 const pitchesRef=P.useRef(Q);pitchesRef.current=Q;
 P.useEffect(()=>{
  if(!popup)return;
  const close=ev=>{if(ev.button===0&&!ev.target.closest?.('[data-xen-hold-pitch-popup]')&&!gridRef.current?.contains(ev.target))setPopup(null)};
  const key=ev=>{if(ev.key==='Escape')setPopup(null)};
  const hide=()=>{setPopup(null);setHoveredTick(null)};
  // PITCH04: while this ruler is open, any in-app right click resets this active slot.
  // Capture prevents other context-menu handlers from changing a different slot.
  const resetOnContextMenu=ev=>{
   if(!ev.target.closest?.('#root,[data-xen-hold-pitch-popup]'))return;
   /* PITCH05: a right click on ANOTHER slot of this row opens that slot's ruler (its own handler) and leaves the tuning of this one alone;
      on the open slot itself, on its ruler or anywhere else it still resets this slot to 0 */
   const hit=gridRef.current&&!ev.target.closest?.('[data-xen-hold-pitch-popup]')?ev.target.closest?.('button'):null;
   if(hit&&gridRef.current.contains(hit)){const at=[...gridRef.current.children].indexOf(hit);if(at>=0&&at!==popup.index)return}
   ev.preventDefault();ev.stopImmediatePropagation();
   setCents(popup.index,0);setHoveredTick(null);
  };
  window.addEventListener('contextmenu',resetOnContextMenu,true);
  window.addEventListener('pointerdown',close);window.addEventListener('keydown',key);
  window.addEventListener('resize',hide);window.addEventListener('scroll',hide,true);
  return()=>{window.removeEventListener('contextmenu',resetOnContextMenu,true);
   window.removeEventListener('pointerdown',close);window.removeEventListener('keydown',key);
   window.removeEventListener('resize',hide);window.removeEventListener('scroll',hide,true);dragPointer.current=null};
 },[popup]);
 const setCents=(index,value)=>{
  if(!W)return;
  const cents=Math.max(-1200,Math.min(1200,Math.round(value)));
  const old=__xenHoldPitchValue(pitchesRef.current,index);
  if(old===cents)return;
  const next=__xenHoldPitchVector(pitchesRef.current,o.length);
  next[index]=cents;
  pitchesRef.current=next;
  W(next);
 };
 const showPitch=(event,index)=>{
  if(!W)return;
  event.preventDefault();event.stopPropagation();
  const zone=event.currentTarget.closest('.xen-mainroom-hold-zone')?.getBoundingClientRect();
  const button=event.currentTarget.getBoundingClientRect();
  const vh=window.innerHeight,vw=window.innerWidth;
  const centerY=button.top+button.height/2;
  const possibleArm=Math.min(centerY-8,vh-centerY-8);
  const arm=Math.max(14,Math.min(Math.max(100,zone?.height??200),possibleArm));
  const left=Math.max(4,Math.min(vw-button.width-4,button.left));
  dragPointer.current=null;
  setHoveredTick(null);
  setPopup({index,centerY,left,top:centerY-arm,height:arm*2,width:button.width,slotHeight:button.height,
   tooltipSide:left+button.width+240<vw?'right':'left'});
 };
 const current=popup?__xenHoldPitchValue(Q,popup.index):0;
 const move=(ev)=>setCents(popup.index,__xenHoldPitchPointerCents(ev.currentTarget.getBoundingClientRect(),ev.clientY));
 return u.jsxs(P.Fragment,{children:[
  u.jsx('div',{ref:gridRef,'data-xensonar-shared-segment-pattern-grid':'true',className:'grid min-w-0 max-w-full gap-1 rounded border border-neutral-800 bg-neutral-950/60 p-2',
   style:{gridTemplateColumns:`repeat(${s}, minmax(0, 1fr))`},
   children:o.map((c,d)=>u.jsx('button',{type:'button',
    onPointerDown:ev=>{
     if(popup&&ev.button===0){skipSlotClick.current=true;
      if(W&&popup.index!==d)showPitch(ev,d);/* the value of the slot just tuned stays; the next slot's ruler opens */
      else{setPopup(null);setHoveredTick(null)}
      window.setTimeout(()=>{skipSlotClick.current=false},350)}
    },
    onClick:()=>{if(skipSlotClick.current){skipSlotClick.current=false;return}
     if(popup){setPopup(null);setHoveredTick(null);return}
     const p=o.map((f,b)=>b===d?f===0?1:0:f);a(p)},
    onContextMenu:W?event=>{
     if(popup?.index===d){event.preventDefault();event.stopPropagation();setCents(d,0);setHoveredTick(null)}
     else showPitch(event,d);
    }:undefined,
    className:`${l} rounded border text-center text-[10px] leading-none transition flex items-center justify-center ${c!==0?i.on:i.off} ${W?'xen-hold-pitch-slot':''}`,
    'aria-label':`${e} segment ${d+1}: ${c!==0?'on':'off'}`,
    title:`Segment ${d+1} ${c!==0?'deactivate':'activate'}${W?' · Right-click: fretless ±1 octave':''}`,
    children:W?__xenHoldPitchSlotFace(d,__xenHoldPitchValue(Q,d)):d+1},`${e}-${o.length}-${d}`))}),
  popup&&W&&typeof document!=='undefined'&&ao.createPortal(u.jsxs('div',{
   'data-xen-hold-pitch-popup':'true',className:'xen-thunder-pitch-slider',
   role:'slider',tabIndex:0,'aria-orientation':'vertical','aria-valuemin':-1200,'aria-valuemax':1200,'aria-valuenow':current,
   'aria-valuetext':`${current===0?'Original pitch':(current>0?'+':'')+current+' cents'}`,
   'aria-label':`${e} Slot ${popup.index+1} fretless pitch ±1 octave`,
   style:{position:'fixed',zIndex:20000,left:popup.left,top:popup.top,height:popup.height,width:popup.width},
   onContextMenu:ev=>{ev.preventDefault();ev.stopPropagation();setCents(popup.index,0);setHoveredTick(null)},
   onPointerDown:ev=>{if(ev.button!==0)return;ev.preventDefault();ev.stopPropagation();setHoveredTick(null);dragPointer.current=ev.pointerId;
    ev.currentTarget.setPointerCapture?.(ev.pointerId);move(ev)},
   onPointerMove:ev=>{if(dragPointer.current===ev.pointerId)move(ev)},
   onPointerUp:ev=>{if(dragPointer.current!==ev.pointerId)return;move(ev);dragPointer.current=null;
    if(ev.currentTarget.hasPointerCapture?.(ev.pointerId))ev.currentTarget.releasePointerCapture(ev.pointerId)},
   onPointerCancel:ev=>{if(dragPointer.current===ev.pointerId)dragPointer.current=null},
   onKeyDown:ev=>{const step=ev.shiftKey?1:5;
    const delta={ArrowUp:step,ArrowRight:step,ArrowDown:-step,ArrowLeft:-step,PageUp:100,PageDown:-100};
    if(Object.hasOwn(delta,ev.key)){ev.preventDefault();ev.stopPropagation();setCents(popup.index,current+delta[ev.key])}
    else if(ev.key==='Home'||ev.key==='End'){ev.preventDefault();ev.stopPropagation();setCents(popup.index,ev.key==='Home'?-1200:1200)}
   },children:[
    u.jsx('div',{className:'xen-hold-pitch-rail','aria-hidden':'true'}),
    ...__xenHoldPitchJITicks.map((tick,index)=>u.jsx('span',{
     'data-xen-ji-tick':tick.ratio,
     className:'xen-hold-pitch-tick'+(tick.cents===0?' is-root':''),
     style:{top:__xenHoldPitchVisualPct(tick.cents)+'%'},
     onPointerEnter:ev=>{if(ev.pointerType==='mouse'&&dragPointer.current===null)setHoveredTick(index)},
     onPointerLeave:()=>setHoveredTick(previous=>previous===index?null:previous),
     'aria-hidden':'true'},'ji-'+index)),
    u.jsx('span',{className:'xen-hold-pitch-center '+(o[popup.index]!==0?'is-on':'is-off'),
     style:{height:popup.slotHeight},children:__xenHoldPitchSlotFace(popup.index,current)}),
    u.jsx('span',{className:'xen-hold-pitch-thumb',style:{top:__xenHoldPitchVisualPct(current)+'%'},'aria-hidden':'true'}),
    hoveredTick!==null&&dragPointer.current===null&&u.jsx('span',{
     'data-xen-ji-tooltip':'true',className:'xen-hold-pitch-tooltip',role:'tooltip',
     style:{top:Math.max(5,Math.min(95,__xenHoldPitchVisualPct(__xenHoldPitchJITicks[hoveredTick].cents)))+'%',
      [popup.tooltipSide==='left'?'right':'left']:'calc(100% + 10px)'},
     children:__xenHoldPitchTickText(__xenHoldPitchJITicks[hoveredTick])})
   ]}),document.body)
 ]});
}
function yie({currentMode:e,currentCustomSteps:t,open:n,onToggle:r,onSelectMode:a,onChangeCustomSteps:o}){const[i,s]=P.useState(e),[l,c]=P.useState(Sy(t));P.useEffect(()=>{s(e)},[e]),P.useEffect(()=>{c(Sy(t))},[t]);const d=P.useMemo(()=>pie(i,l),[i,l]);return u.jsx(X6,{title:"Mute Pattern · 16 Steps",open:n,onToggle:r,children:u.jsxs("div",{className:"flex flex-col gap-2",children:[u.jsx("div",{className:"grid grid-cols-2 gap-2 sm:grid-cols-3",children:cie.map(p=>{const f=d.mode===p.mode;return u.jsx("button",{type:"button",onClick:()=>{s(p.mode),p.mode!=="Custom"&&c($6(p.mode)),a(p.mode)},className:`rounded border px-2 py-2 text-xs transition ${f?"border-violet-400 bg-violet-700/40 text-violet-100":"border-neutral-700 bg-neutral-950 text-neutral-300 hover:bg-neutral-900"}`,title:p.description,children:p.label},p.mode)})}),u.jsxs("div",{className:"flex items-center justify-between text-[11px] text-neutral-400",children:[u.jsx("span",{children:"16-Step Grid"}),u.jsx("span",{children:d.subdivisionLabel})]}),u.jsx(iT,{label:"Drone Rhythm",steps:d.steps,tone:"neutral",maxColumns:8,onChange:p=>{const f=Sy(p);s("Custom"),c(f),o(f),a("Custom")}})]})})}const Sie=[{key:"drone",label:"Drone"},{key:"particles",label:"Particles"},{key:"waves",label:"Wave Starter"},{key:"myzel",label:"Mycelium"}];/* The main-room Drone uses the existing preset owner and all legacy sounds. */
const __DroneVoiceChoices=[{value:'dark_sub',label:'Dark Sub · Refucktor'},{value:'ethereal_halo',label:'Ethereal Halo · Refucktor'},...dg.filter(item=>!['dark_sub','ethereal_halo'].includes(item.value))];
function __DroneVoiceChoice({preset,onChange}){
 const pilot=__DroneVoiceChoices.some(v=>v.value===preset);
 return u.jsxs('label',{'data-drone-voice':'true',className:'block text-xs text-violet-200',children:[u.jsx('span',{className:'mb-1 block',children:'Sound body'}),u.jsxs('select',{'aria-label':'Drone sound',value:preset,onChange:event=>onChange(event.target.value),className:'w-full border border-violet-800 bg-neutral-950 p-2 text-sm text-violet-100',children:[...__DroneVoiceChoices.map(item=>u.jsx('option',{value:item.value,children:item.label},item.value)),!pilot?u.jsx('option',{value:preset,children:'Bestehendes Projekt · '+preset}):null]})]});
}
function __XenDroneAnchorControls({params,update}){
 const hz=Math.max(27.5,Math.min(110,Number.isFinite(params.droneFixedHz)?params.droneFixedHz:55));
 const snapped=__xenDroneTargetHz(params);
 const position=Math.log2(hz/27.5)/2;
 return u.jsxs('div',{className:'rounded border border-violet-900/70 bg-neutral-950/70 p-3',children:[
 u.jsxs('div',{className:'mb-2 flex items-center justify-between gap-2',children:[u.jsx('span',{className:'text-xs font-semibold text-violet-200',children:'Grundfrequenz · 2 Bassoktaven'}),u.jsxs('output',{'aria-label':'Drone active frequency',className:'text-xs tabular-nums text-violet-100',children:[snapped.toFixed(2),' Hz']})]}),
 u.jsx(__XenRange,{type:'range',min:0,max:1,step:.001,value:position,'aria-label':'Drone-Grundfrequenz',onChange:event=>update({droneFixedHz:27.5*Math.pow(4,Number(event.target.value))}),className:'w-full cursor-pointer',style:{accentColor:'#b69de8'}}),
 u.jsxs('div',{className:'mt-2 flex items-center justify-between gap-3',children:[u.jsx('span',{className:'text-[10px] text-neutral-500',children:'27,5 Hz                                  110 Hz'}),u.jsxs('label',{className:'flex cursor-pointer items-center gap-2 text-xs text-neutral-300',children:[u.jsx('input',{type:'checkbox','aria-label':'Snap to Grid',checked:!!params.droneSnapToGrid,onChange:event=>update({droneSnapToGrid:event.target.checked}),style:{accentColor:'#b69de8'}}),u.jsx('span',{children:'Snap to Grid'})]})]}),
 u.jsx('p',{className:'mt-2 text-[10px] leading-snug text-neutral-500',children:params.droneSnapToGrid?'Next note in the current grid · knob position stays independent':'Free-floating · cursor follow only when enabled'})
 ]});
}

function __XenDroneStepWobbleEditor({steps,update}){
  const labels=['·','S','C','↑','G'];
  const names=['Neutral','Smooth Dip','Chop','Riser','Double Growl'];
  const values=Array.from({length:16},(_,i)=>Math.max(0,Math.min(4,Number(steps?.[i])||0)));
  return u.jsxs('div',{className:'rounded border border-violet-900/70 p-2',children:[
    u.jsx('p',{className:'mb-2 text-[10px] text-violet-200',children:'Wobble curves per step · click to cycle · independent of the mute grid'}),
    u.jsx('div',{className:'grid gap-1',style:{gridTemplateColumns:'repeat(8,minmax(0,1fr))'},children:values.map((v,i)=>u.jsxs('button',{type:'button',
      'aria-label':`Wobble Step ${i+1}: ${names[v]}`,
      title:`Step ${i+1}: ${names[v]}`,onClick:()=>update(values.map((x,j)=>j===i?(x+1)%5:x)),
      className:`min-w-0 rounded border py-1 text-xs ${v?'border-violet-400 bg-violet-800/50 text-violet-100':'border-neutral-800 bg-neutral-950 text-neutral-500'}`,
      children:[u.jsx('span',{className:'block text-[9px] opacity-60',children:i+1}),u.jsx('span',{className:'block font-semibold',children:labels[v]})]},i))}),
    u.jsx('p',{className:'mt-2 text-[9px] text-neutral-500',children:'· Neutral  · S Smooth Dip  · C Chop  · ↑ Riser  · G Double Growl'})
  ]});
}

function __XenLegacyDroneControls({onDronePresetChange:__chooseDrone,nParamsUI:e,droneVolume:t,setDroneVolume:n,onDroneTimbreChange:r,updateNParams:a,transientDriveUi:o,updateTransientDriveSource:i,myzelEnabled:s,myzelStep16ths:l,toggleMyzelEnabled:c,setMyzelStep16ths:d,droneEditorOpen:p,setDroneEditorOpen:f}){return u.jsxs("div",{className:"flex flex-col gap-3 border border-neutral-800 bg-neutral-900/50 p-4",children:[u.jsx("h3",{className:"mb-1 border-b border-neutral-800 pb-1 text-[10px] uppercase tracking-widest text-neutral-500",children:"Drone · Accompaniment · Drive"}),u.jsx(__DroneVoiceChoice,{preset:e.dronePreset,onChange:__chooseDrone}),
 u.jsxs('label',{className:'flex items-center gap-2 text-xs text-violet-200',children:[u.jsx('input',{type:'checkbox','aria-label':'Drone On',checked:e.droneEnabled===true,onChange:ev=>a({droneEnabled:ev.target.checked})}),u.jsx('span',{children:e.droneEnabled===true?'Drone On':'Drone Off'})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Master Volume:",(t*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:t,onChange:b=>n(parseFloat(b.target.value)),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Drone Timbre:",(e.droneTimbre*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:e.droneTimbre,onChange:b=>r(parseFloat(b.target.value)),className:"w-full cursor-pointer"})]}),u.jsxs("div",{className:"grid grid-cols-2 gap-2",children:[u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Vibrato"}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:e.droneVibrato,onChange:b=>a({droneVibrato:parseFloat(b.target.value)}),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Flanger"}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:e.droneFlanger,onChange:b=>a({droneFlanger:parseFloat(b.target.value)}),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-2 gap-2",children:[u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Drive Insert"}),u.jsxs("label",{className:"mb-1 flex cursor-pointer items-center gap-2 text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:!!e.droneDriveOn,onChange:b=>a({droneDriveOn:b.target.checked})}),u.jsx("span",{className:"text-xs text-neutral-400",children:e.droneDriveOn?"An":"Aus"})]})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"mb-1 block text-xs text-neutral-400",children:["Drive: ",((e.droneDriveAmount??.36)*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:e.droneDriveAmount??.36,onChange:b=>a({droneDriveAmount:parseFloat(b.target.value)}),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-3 gap-2",children:[u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Tone"}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:e.droneDriveTone??.56,onChange:b=>a({droneDriveTone:parseFloat(b.target.value)}),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Mix"}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:e.droneDriveMix??.48,onChange:b=>a({droneDriveMix:parseFloat(b.target.value)}),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Output"}),u.jsx(__XenRange,{type:"range",min:"0.3",max:"1.2",step:"0.01",value:e.droneDriveOutput??.9,onChange:b=>a({droneDriveOutput:parseFloat(b.target.value)}),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/40 p-2",children:[u.jsx("div",{className:"mb-2 text-[10px] uppercase tracking-widest text-neutral-500",children:"Drive Sources"}),u.jsx("div",{className:"grid grid-cols-2 gap-2",children:Sie.map(({key:b,label:g})=>{const y=o[b];return u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/50 p-2",children:[u.jsxs("label",{className:"mb-1 flex items-center gap-2 text-xs text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:y.enabled,onChange:x=>i(b,{enabled:x.target.checked})}),u.jsx("span",{children:g}),u.jsxs("span",{className:"ml-auto text-[10px] text-neutral-500",children:[(y.send*100).toFixed(0),"%"]})]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:y.send,onChange:x=>i(b,{send:parseFloat(x.target.value)}),className:"w-full cursor-pointer"})]},b)})})]}),u.jsxs("div",{className:"flex flex-col gap-2",children:[u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Drone Rhythm (Gate)"}),u.jsxs("select",{value:e.droneRhythm,onChange:b=>a({droneRhythm:b.target.value}),className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:[u.jsx("option",{value:"Off",children:"Off (continuous)"}),u.jsx("option",{value:"Puls 1/4",children:"Slow Pulse (1/4)"}),u.jsx("option",{value:"Puls 1/8",children:"Driving Pulse (1/8)"}),u.jsx("option",{value:"Puls 1/16",children:"Stutter (1/16)"}),u.jsx("option",{value:"Synkope",children:"Syncopation (Pattern)"}),u.jsx("option",{value:"Custom",children:"Custom (16 Step)"})]})]}),u.jsx(yie,{currentMode:e.droneRhythm,currentCustomSteps:e.droneRhythmCustomSteps??[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],open:p,onToggle:()=>f(b=>!b),onSelectMode:b=>a({droneRhythm:b}),onChangeCustomSteps:b=>a({droneRhythmCustomSteps:b,droneRhythm:"Custom"})})]}),u.jsxs("div",{className:"grid grid-cols-2 gap-2",children:[u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Mycelium / Living Room (shared)"}),u.jsx("button",{onClick:c,className:`w-full border px-3 py-2 text-sm ${s?"border-amber-500 bg-amber-900 text-amber-100":"border-neutral-700 text-neutral-200 hover:bg-neutral-900"}`,children:s?"Disable Mycelium":"Enable Mycelium"})]}),u.jsxs("div",{children:[u.jsx("label",{className:"mb-1 block text-xs text-neutral-400",children:"Mycelium Beat"}),u.jsx("select",{value:String(l),onChange:b=>d(parseInt(b.target.value,10)),className:"w-full border border-neutral-700 bg-neutral-950 p-1 text-sm text-neutral-300",children:Array.from({length:9},(b,g)=>g+1).map(b=>u.jsxs("option",{value:b,children:[b," / 16"]},b))})]})]})]})}

function vie({onDronePresetChange:__chooseDrone,nParamsUI:e,droneVolume:t,setDroneVolume:n,onDroneTimbreChange:r,updateNParams:a,transientDriveUi:o,updateTransientDriveSource:i,myzelEnabled:s,myzelStep16ths:l,toggleMyzelEnabled:c,setMyzelStep16ths:d}){
 const [workbenchOpen,setWorkbenchOpen]=P.useState(false);
 if(!__xenDroneIsPilot(e.dronePreset))return u.jsx(__XenLegacyDroneControls,{onDronePresetChange:__chooseDrone,nParamsUI:e,droneVolume:t,setDroneVolume:n,onDroneTimbreChange:r,updateNParams:a,transientDriveUi:o,updateTransientDriveSource:i,myzelEnabled:s,myzelStep16ths:l,toggleMyzelEnabled:c,setMyzelStep16ths:d,droneEditorOpen:workbenchOpen,setDroneEditorOpen:setWorkbenchOpen});
 const slider=(label,value,change)=>u.jsxs('label',{className:'block text-xs text-neutral-300',children:[u.jsxs('span',{className:'mb-1 flex justify-between gap-1',children:[label,u.jsxs('span',{className:'text-neutral-500 tabular-nums',children:[(value*100).toFixed(0),'%']})]}),u.jsx(__XenRange,{type:'range',min:0,max:1,step:.01,value,onChange:ev=>change(Number(ev.target.value)),className:'w-full cursor-pointer',style:{accentColor:'#ae95dd'}})]});
 return u.jsxs('section',{'data-xen-drone-pilot':'refucktor',className:'flex flex-col gap-3 border border-violet-900/70 bg-neutral-900/60 p-4',children:[
 u.jsxs('div',{className:'border-b border-violet-900/70 pb-2',children:[u.jsx('h3',{className:'text-[11px] font-semibold uppercase tracking-widest text-violet-200',children:'◉ Drone · Dark Ambient'}),u.jsx('p',{className:'mt-1 text-[10px] text-neutral-500',children:'Original Refucktor · freie Grundfrequenz · Cursor optional · Drone Workbench'})]}),
 u.jsx(__DroneVoiceChoice,{preset:e.dronePreset,onChange:__chooseDrone}),
 u.jsxs('label',{className:'flex items-center gap-2 text-xs text-violet-200',children:[u.jsx('input',{type:'checkbox','aria-label':'Drone On',checked:e.droneEnabled===true,onChange:ev=>a({droneEnabled:ev.target.checked})}),u.jsx('span',{children:e.droneEnabled===true?'Drone On':'Drone Off'})]}),
 u.jsx(__XenDroneAnchorControls,{params:e,update:a}),
 slider('Volume',t,n),
 slider('Filter coloration',e.droneTimbre,r),
 slider('Refucktor-Schweben · 0,11 Hz',e.droneVibrato,v=>a({droneVibrato:v})),u.jsxs('div',{className:'grid grid-cols-2 gap-3',children:[slider('Original-Echo',e.droneRefucktorEcho??.24,v=>a({droneRefucktorEcho:v})),slider('Echo-Feedback',e.droneRefucktorFeedback??.32,v=>a({droneRefucktorFeedback:v}))]}),
 u.jsx(X6,{title:'Drone Workbench · Rhythm & Wobble',open:workbenchOpen,onToggle:()=>setWorkbenchOpen(v=>!v),children:u.jsxs('div',{className:'mt-2 flex flex-col gap-3',children:[
 u.jsx('p',{className:'text-[10px] text-violet-300',children:'Independent mute pattern · 16 steps · separate from Root Follow, Beat, and Bass.'}),
 u.jsx(yie,{currentMode:e.droneRhythm||'Off',currentCustomSteps:e.droneRhythmCustomSteps,open:true,onToggle:()=>{},onSelectMode:mode=>a({droneRhythm:mode}),onChangeCustomSteps:steps=>a({droneRhythmCustomSteps:steps})}),
 u.jsx(__XenDroneStepWobbleEditor,{steps:e.droneStepWobbleShapes,update:steps=>a({droneStepWobbleShapes:steps})}),
 u.jsxs('label',{className:'flex items-center gap-2 text-xs text-violet-200',children:[u.jsx('input',{type:'checkbox','aria-label':'Drone Cursor Follow',checked:!!e.droneCursorFollow,onChange:ev=>a({droneCursorFollow:ev.target.checked})}),u.jsx('span',{children:'Cursor Follow · optional'})]}),
 e.droneCursorFollow?slider('Cursor-Spanne',e.droneCursorAmount??.5,value=>a({droneCursorAmount:value})):null,
 u.jsx('div',{className:'border-t border-violet-950 pt-2 text-[11px] font-semibold text-violet-200',children:'Dub / Wobble · filterbewegte Bassmodulation'}),
 u.jsxs('div',{className:'grid grid-cols-2 gap-2',children:[
 u.jsxs('label',{className:'text-xs text-neutral-300',children:[u.jsx('span',{children:'Wobble-Kurve'}),u.jsx('select',{'aria-label':'Drone Wobble Curve',value:e.droneWobbleShape||'Sine',onChange:ev=>a({droneWobbleShape:ev.target.value}),className:'w-full mt-1 rounded border border-violet-900 bg-neutral-950 p-2',children:['Sine','Triangle','Square','Saw Down','Growl'].map(shape=>u.jsx('option',{value:shape,children:shape},shape))})]}),
 u.jsxs('label',{className:'text-xs text-neutral-300',children:[u.jsx('span',{children:'Wobble-Rate'}),u.jsx('select',{'aria-label':'Drone Wobble Rate',value:e.droneWobbleRate||'1/8',onChange:ev=>a({droneWobbleRate:ev.target.value}),className:'w-full mt-1 rounded border border-violet-900 bg-neutral-950 p-2',children:['1/4','1/8','1/8T','1/16','1/32'].map(rate=>u.jsx('option',{value:rate,children:rate},rate))})]})]}),
 slider('Wobble Depth',e.droneWobbleDepth??0,value=>a({droneWobbleDepth:value})),
 slider('Dub Drive · saturation',e.droneDubDrive??0,value=>a({droneDubDrive:value})),
 slider('Space Flanger',e.droneFlanger??0,value=>a({droneFlanger:value})),
 u.jsx('p',{className:'text-[10px] text-neutral-500',children:'Wobble modulates the original Refucktor filter through its own AudioNode LFO. Drive precedes the legacy echo; at 0%, the original sound is unchanged.'})
 ]})}),
 u.jsx('p',{className:'text-[10px] text-neutral-600',children:'Original-Refucktor-Klangerzeugung → optionale Dub-Workbench → Refucktor-Echo → Kompressor → Drone-Bus. Legacy-Drone bleibt isoliert.'}) ]});
}
const Y6=()=>{const[e,t]=P.useState(()=>xp()),[n,r]=P.useState(0),a=P.useCallback(()=>{t(xp())},[]),o=P.useCallback(()=>{r(p=>p+1),t(xp())},[]);P.useEffect(()=>{const p=()=>{a(),o()};return window.addEventListener(xP,a),window.addEventListener(AP,o),window.addEventListener("storage",p),()=>{window.removeEventListener(xP,a),window.removeEventListener(AP,o),window.removeEventListener("storage",p)}},[o,a]);const i=P.useMemo(()=>cj(),[n]),s=P.useCallback(p=>{lj(p),t(xp())},[]),l=P.useCallback(()=>{OJ(),t(xp())},[]),c=P.useCallback(p=>ti(i,p),[i]),d=P.useCallback(p=>(p&&!e.includes(p)?[...e,p]:e).map(b=>({value:b,label:ti(i,b)})),[e,i]);return{activeGridRack:e,libraryOptions:i,setStoredActiveGridRack:s,resetStoredActiveGridRack:l,getLabel:c,getActiveOptions:d}},Aie=(e,t,n)=>Math.min(n,Math.max(t,e)),xie=400,Mie=1760;function wie(e){const{gridBase:t,gridTuning:n,updateNParams:r}=e,[a,o]=P.useState(()=>t.toFixed(1)),[l,c]=P.useState(!1),{activeGridRack:d,libraryOptions:p,setStoredActiveGridRack:f,resetStoredActiveGridRack:b,getActiveOptions:g}=Y6();P.useEffect(()=>{o(t.toFixed(1))},[t]);const y=x=>{const A=Number(x.replace(",",".")),M=Number.isFinite(A)?Aie(A,xie,Mie):t,v=Math.round(M*10)/10;r({gridBase:v}),o(v.toFixed(1))};return{gridBaseInput:a,setGridBaseInput:o,droneEditorOpen:l,setDroneEditorOpen:c,activeGridRack:d,gridTuningLibraryOptions:p,activeGridTuningOptions:g(n),commitGridBase:y,handleActiveRackChange:x=>f(x),handleResetActiveRack:()=>b()}}function __XenGridWorkbenchHost(e){const{nParamsUI:t,changeGridTuning:r}=e,[open,setOpen]=P.useState(!1),{activeGridRack:d,setStoredActiveGridRack:f,resetStoredActiveGridRack:b}=Y6();P.useEffect(()=>{globalThis.__XenOpenGridWorkbench=()=>setOpen(!0);const onEvt=()=>setOpen(!0);if(typeof window!=="undefined"){window.addEventListener(uI,onEvt);window.addEventListener("xensonar:open-grid-workbench",onEvt)}return()=>{if(typeof window!=="undefined"){window.removeEventListener(uI,onEvt);window.removeEventListener("xensonar:open-grid-workbench",onEvt)}}},[]);return u.jsx(U6,{open,currentTuning:t.gridTuning,currentMode:t.gridMode,currentRootHz:t.gridBase,activeRack:d,onClose:()=>setOpen(!1),onRackChange:x=>f(x),onActivateTuning:r,onResetRack:()=>b()})}function Rie(e){const{nParamsUI:t,updateNParams:n,changeGridTuning:r}=e,a=wie({gridBase:t.gridBase,gridTuning:t.gridTuning,updateNParams:n});__useQuickAdapter('grid',a.gridTuningLibraryOptions.map(x=>({id:x.value,name:x.label})),t.gridTuning,id=>{__XenBassGrid.clearLiveOverride();__XenQuick.setSelected('grid',id);r(id)});const openWb=()=>{if(typeof globalThis.__XenOpenGridWorkbench==="function")globalThis.__XenOpenGridWorkbench();else if(typeof window!=="undefined")window.dispatchEvent(new CustomEvent(uI))};return u.jsxs(u.Fragment,{children:[u.jsxs("div",{className:"xen-mainroom-control-triptych",children:[u.jsx(nie,{...e,gridBaseInput:a.gridBaseInput,setGridBaseInput:a.setGridBaseInput,commitGridBase:a.commitGridBase,activeGridRack:a.activeGridRack,activeGridTuningOptions:a.activeGridTuningOptions,gridTuningLibraryOptions:a.gridTuningLibraryOptions,openGridRack:openWb}),u.jsx(iie,{...e}),u.jsx(vie,{...e,droneEditorOpen:a.droneEditorOpen,setDroneEditorOpen:a.setDroneEditorOpen})]})]})}const J6="data-xensonar-master-recording-rack",Cie=`[${J6}="true"]`;function kie(e="smooth"){if(typeof document>"u")return!1;const t=document.querySelector(Cie);return t?(t.scrollIntoView({behavior:e,block:"start",inline:"nearest"}),!0):!1}function Pie(e="smooth"){if(typeof window>"u")return;const t=()=>kie(e);window.requestAnimationFrame(()=>{window.requestAnimationFrame(t)}),window.setTimeout(t,180)}

function __XenMasterTakeTimeline({
  durationMs,
  waveform,
  stereoPeaks,
  getRecordedBuffer,
  markers,
  playheadMs,
  crop,
  cropDraft,
  setCrop,
  setCropDraft,
  savedCrops,
  snapMode,
  setSnapMode,
  gridBpm,
  setGridBpm,
  countsPerBar,
  setCountsPerBar,
  gridOriginSec,
  analyzingGrid,
  analyzeTakeGrid,
  takeAnalysis,
  addSongPartsAsCrops,
  seekTake,
  auditionRange,
  cropLooping,
  stopCropLoop,
  formatDuration,
  focusRequest
}){
  const totalSec=Math.max(0.05,(Number(durationMs)||0)/1000);
  const [view,setView]=P.useState({start:0,end:totalSec});
  const [cursorStyle,setCursorStyle]=P.useState("crosshair");
  const [hoverEdge,setHoverEdge]=P.useState(null);
  const [canvasTick,setCanvasTick]=P.useState(0);
  const overviewRef=P.useRef(null);
  const detailRef=P.useRef(null);
  const dragRef=P.useRef(null);
  const ovDragRef=P.useRef(null);
  const draftRef=P.useRef(null);
  const viewRef=P.useRef(view);
  viewRef.current=view;

  const hasRhythmicAnalysis=!!(takeAnalysis?.analyzed&&takeAnalysis?.rhythmic);
  const effectiveSnapMode=hasRhythmicAnalysis?snapMode:"off";
  const analyzedParts=Array.isArray(takeAnalysis?.parts)?takeAnalysis.parts:[];

  // Reset viewport whenever take duration changes significantly
  P.useEffect(()=>{
    setView({start:0,end:totalSec});
  },[totalSec]);

  // Honor external focus requests (e.g., clicking "Focus" on a saved crop or a song part)
  P.useEffect(()=>{
    if(!focusRequest||!(focusRequest.endMs>focusRequest.startMs))return;
    const s=focusRequest.startMs/1000,e=focusRequest.endMs/1000,dur=Math.max(0.25,e-s);
    const pad=Math.max(dur*0.2,0.35);
    const ns=Math.max(0,s-pad),ne=Math.min(totalSec,e+pad);
    setView({start:ns,end:Math.max(ns+0.25,ne)});
  },[focusRequest?.seq]);

  // Keep canvas sharp on resize
  P.useEffect(()=>{
    if(typeof ResizeObserver!=="function")return;
    const ro=new ResizeObserver(()=>setCanvasTick(t=>t+1));
    if(detailRef.current instanceof Element)ro.observe(detailRef.current);
    if(overviewRef.current instanceof Element)ro.observe(overviewRef.current);
    return()=>ro.disconnect();
  },[]);

  const activeRange=cropDraft||crop||null;
  const activeMask=activeRange?{startSec:activeRange.startMs/1000,durationSec:Math.max(0.001,(activeRange.endMs-activeRange.startMs)/1000)}:null;

  const snapApi=globalThis.__XenMaskSnap;
  const clampView=(s,e)=>{
    const minSpan=Math.min(totalSec,0.4);
    let span=Math.max(minSpan,Math.min(totalSec,e-s));
    let ns=Math.max(0,Math.min(totalSec-span,s));
    return {start:ns,end:ns+span};
  };
  const zoomBy=(factor,centerRatio=0.5)=>{
    setView(cur=>{
      const span=Math.max(0.1,cur.end-cur.start);
      const center=cur.start+span*centerRatio;
      const nextSpan=Math.max(Math.min(totalSec,0.4),Math.min(totalSec,span*factor));
      const ns=center-nextSpan*centerRatio;
      return clampView(ns,ns+nextSpan);
    });
  };
  const zoomToCrop=()=>{
    if(!crop)return;
    const s=crop.startMs/1000,e=crop.endMs/1000,pad=Math.max((e-s)*0.2,0.3);
    setView(clampView(s-pad,e+pad));
  };
  const selectSongPart=part=>{
    if(!part)return;
    const s=Math.max(0,Number.isFinite(part.loopStartSec)?part.loopStartSec:part.startSec);
    const e=Math.min(totalSec,Number.isFinite(part.loopEndSec)?part.loopEndSec:part.endSec);
    if(!(e-s>=0.05))return;
    const next={startMs:Math.round(s*1000),endMs:Math.round(e*1000)};
    setCrop?.(next);
    const pad=Math.max((e-s)*0.15,0.3);
    setView(clampView(s-pad,e+pad));
  };

  // Snap helper using tracked beat/bar timestamps from Wave-Editor Song Structure Analysis when present
  const snapWithTrackedGrid=(raw,drag,mode)=>{
    if(mode==="off")return raw;
    const g=takeAnalysis?.grid;
    const pts=mode==="bar"?g?.bars:(mode==="beat"||mode==="count")?g?.segments:null;
    if(Array.isArray(pts)&&pts.length>=2){
      const nearest=t=>{
        let best=t,bestD=Infinity;
        for(let i=0;i<pts.length;i++){
          const d=Math.abs(pts[i]-t);
          if(d<bestD){bestD=d;best=pts[i];}
        }
        return best;
      };
      if(drag.mode==="move"){
        const dur=raw.durationSec;
        const ns=Math.max(0,Math.min(totalSec-dur,nearest(raw.startSec)));
        return {startSec:ns,durationSec:dur};
      }
      if(drag.mode==="resize-start"){
        const end=raw.startSec+raw.durationSec;
        const ns=Math.max(0,Math.min(end-0.05,nearest(raw.startSec)));
        return {startSec:ns,durationSec:Math.max(0.05,end-ns)};
      }
      if(drag.mode==="resize-end"){
        const ne=Math.max(raw.startSec+0.05,Math.min(totalSec,nearest(raw.startSec+raw.durationSec)));
        return {startSec:raw.startSec,durationSec:Math.max(0.05,ne-raw.startSec)};
      }
      const ns=Math.max(0,Math.min(totalSec-0.05,nearest(raw.startSec)));
      const ne=Math.max(ns+0.05,Math.min(totalSec,nearest(raw.startSec+raw.durationSec)));
      return {startSec:ns,durationSec:Math.max(0.05,ne-ns)};
    }
    if(snapApi&&typeof snapApi.snapRangeMusical==="function"){
      return snapApi.snapRangeMusical(raw,drag,{mode,bpm:gridBpm,countsPerBar,gridOriginSec,total:totalSec,minDur:0.05});
    }
    return raw;
  };

  // Helper: draw a stereo L/R waveform into a canvas rectangle
  const drawStereoWave=(ctx,w,h,vStart,vEnd,buf,stPeaks,monoPeaks,isOverview)=>{
    const laneH=h/2,midL=laneH*0.5,midR=laneH*1.5,ampScale=laneH*0.44;
    // Center divider & zero lines (Wave Editor palette)
    ctx.strokeStyle="rgba(51,64,90,0.85)";ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(0,Math.round(laneH)+0.5);ctx.lineTo(w,Math.round(laneH)+0.5);ctx.stroke();
    ctx.strokeStyle="rgba(148,163,184,0.14)";ctx.lineWidth=1;
    ctx.beginPath();
    ctx.moveTo(0,Math.round(midL)+0.5);ctx.lineTo(w,Math.round(midL)+0.5);
    ctx.moveTo(0,Math.round(midR)+0.5);ctx.lineTo(w,Math.round(midR)+0.5);
    ctx.stroke();

    const vSpan=Math.max(0.001,vEnd-vStart);
    if(buf&&buf.length>0&&buf.sampleRate>0){
      const ch0=buf.getChannelData(0),ch1=buf.numberOfChannels>1?buf.getChannelData(1):ch0;
      const sr=buf.sampleRate;
      const s0=Math.max(0,Math.floor(vStart*sr)),s1=Math.min(buf.length,Math.ceil(vEnd*sr));
      const spp=Math.max(1,(s1-s0)/w);
      const stride=Math.max(1,Math.floor(spp/(isOverview?8:14)));
      // Left channel (cyan #7dd3fc)
      ctx.strokeStyle=isOverview?"rgba(125,211,252,0.72)":"rgba(125,211,252,0.92)";
      ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const a=Math.floor(s0+x*spp),b=Math.min(buf.length,Math.ceil(s0+(x+1)*spp));
        let lo=0,hi=0;
        for(let i=a;i<b;i+=stride){const v=ch0[i];if(v<lo)lo=v;if(v>hi)hi=v;}
        ctx.moveTo(x+0.5,midL-Math.max(0.02,hi)*ampScale);
        ctx.lineTo(x+0.5,midL-Math.min(-0.02,lo)*ampScale);
      }
      ctx.stroke();
      // Right channel (violet #c4a7ff)
      ctx.strokeStyle=isOverview?"rgba(196,167,255,0.72)":"rgba(196,167,255,0.92)";
      ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const a=Math.floor(s0+x*spp),b=Math.min(buf.length,Math.ceil(s0+(x+1)*spp));
        let lo=0,hi=0;
        for(let i=a;i<b;i+=stride){const v=ch1[i];if(v<lo)lo=v;if(v>hi)hi=v;}
        ctx.moveTo(x+0.5,midR-Math.max(0.02,hi)*ampScale);
        ctx.lineTo(x+0.5,midR-Math.min(-0.02,lo)*ampScale);
      }
      ctx.stroke();
    }else if(stPeaks&&Array.isArray(stPeaks.left)&&stPeaks.left.length){
      const nP=stPeaks.left.length,pL=stPeaks.left,pR=Array.isArray(stPeaks.right)&&stPeaks.right.length===nP?stPeaks.right:pL;
      ctx.strokeStyle=isOverview?"rgba(125,211,252,0.72)":"rgba(125,211,252,0.92)";
      ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const t=vStart+(x/w)*vSpan;
        const idx=Math.max(0,Math.min(nP-1,Math.floor((t/totalSec)*nP)));
        const a=Math.max(0.02,pL[idx]||0)*ampScale;
        ctx.moveTo(x+0.5,midL-a);ctx.lineTo(x+0.5,midL+a);
      }
      ctx.stroke();
      ctx.strokeStyle=isOverview?"rgba(196,167,255,0.72)":"rgba(196,167,255,0.92)";
      ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const t=vStart+(x/w)*vSpan;
        const idx=Math.max(0,Math.min(nP-1,Math.floor((t/totalSec)*nP)));
        const a=Math.max(0.02,pR[idx]||0)*ampScale;
        ctx.moveTo(x+0.5,midR-a);ctx.lineTo(x+0.5,midR+a);
      }
      ctx.stroke();
    }else if(Array.isArray(monoPeaks)&&monoPeaks.length){
      const nP=monoPeaks.length;
      ctx.strokeStyle="rgba(125,211,252,0.72)";ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const t=vStart+(x/w)*vSpan;
        const idx=Math.max(0,Math.min(nP-1,Math.floor((t/totalSec)*nP)));
        const a=Math.max(0.02,monoPeaks[idx]||0)*ampScale;
        ctx.moveTo(x+0.5,midL-a);ctx.lineTo(x+0.5,midL+a);
      }
      ctx.stroke();
      ctx.strokeStyle="rgba(196,167,255,0.72)";ctx.lineWidth=1;ctx.beginPath();
      for(let x=0;x<w;x++){
        const t=vStart+(x/w)*vSpan;
        const idx=Math.max(0,Math.min(nP-1,Math.floor((t/totalSec)*nP)));
        const a=Math.max(0.02,monoPeaks[idx]||0)*ampScale;
        ctx.moveTo(x+0.5,midR-a);ctx.lineTo(x+0.5,midR+a);
      }
      ctx.stroke();
    }
    if(!isOverview){
      ctx.font="bold 9px ui-monospace, SFMono-Regular, monospace";
      ctx.fillStyle="rgba(125,211,252,0.85)";ctx.fillText("L",4,11);
      ctx.fillStyle="rgba(196,167,255,0.85)";ctx.fillText("R",4,Math.round(laneH)+11);
    }
  };
  const ovWaveCacheRef=P.useRef({cv:null,ctx:null,key:"",buf:null,stPeaks:null,mono:null});
  const detWaveCacheRef=P.useRef({cv:null,ctx:null,key:"",buf:null,stPeaks:null,mono:null});
  const blitStereoWave=(cacheRef,ctx,w,h,dpr,vStart,vEnd,buf,stPeaks,monoPeaks,isOverview)=>{
    const cache=cacheRef.current;
    const key=`${w}|${h}|${dpr}|${vStart.toFixed(4)}|${vEnd.toFixed(4)}|${totalSec.toFixed(4)}|${isOverview?1:0}`;
    if(!cache.cv||cache.key!==key||cache.buf!==buf||cache.stPeaks!==stPeaks||cache.mono!==monoPeaks){
      if(!cache.cv){cache.cv=document.createElement("canvas");cache.ctx=cache.cv.getContext("2d");}
      const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
      if(cache.cv.width!==pw||cache.cv.height!==ph){cache.cv.width=pw;cache.cv.height=ph;}
      const cctx=cache.ctx;
      if(cctx){
        cctx.save();cctx.setTransform(dpr,0,0,dpr,0,0);cctx.clearRect(0,0,w,h);
        drawStereoWave(cctx,w,h,vStart,vEnd,buf,stPeaks,monoPeaks,isOverview);
        cctx.restore();
      }
      cache.key=key;cache.buf=buf;cache.stPeaks=stPeaks;cache.mono=monoPeaks;
    }
    if(cache.cv)ctx.drawImage(cache.cv,0,0,w,h);
  };

  // Draw Overview Canvas (compact Stereo L/R)
  P.useEffect(()=>{
    const cv=overviewRef.current;if(!cv)return;
    const rect=cv.getBoundingClientRect();
    const w=Math.max(1,Math.floor(rect.width)),h=Math.max(1,Math.floor(rect.height));
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(cv.width!==w*dpr||cv.height!==h*dpr){cv.width=w*dpr;cv.height=h*dpr;}
    const ctx=cv.getContext("2d");if(!ctx)return;
    ctx.save();ctx.scale(dpr,dpr);
    ctx.fillStyle="#030817";ctx.fillRect(0,0,w,h);
    const buf=typeof getRecordedBuffer==="function"?getRecordedBuffer():null;
    const t2x=t=>(t/totalSec)*w;
    // Analyzed song part subtle tinting on overview
    for(const part of analyzedParts){
      const x0=t2x(part.startSec),x1=t2x(part.endSec);
      ctx.fillStyle=(part.color||"#38bdf8")+"18";
      ctx.fillRect(x0,0,Math.max(1,x1-x0),h);
    }
    blitStereoWave(ovWaveCacheRef,ctx,w,h,dpr,0,totalSec,buf,stereoPeaks,waveform,true);
    // Saved crops
    for(const sc of (savedCrops||[])){
      const x0=t2x(sc.startMs/1000),x1=t2x(sc.endMs/1000);
      ctx.fillStyle=sc.checked?"rgba(16,185,129,0.28)":"rgba(148,163,184,0.16)";
      ctx.fillRect(x0,1,Math.max(2,x1-x0),h-2);
    }
    // Active green mask
    if(activeMask){
      const x0=t2x(activeMask.startSec),x1=t2x(activeMask.startSec+activeMask.durationSec);
      ctx.fillStyle="rgba(52,211,153,0.34)";
      ctx.fillRect(x0,0,Math.max(2,x1-x0),h);
      ctx.strokeStyle="rgba(52,211,153,0.95)";ctx.lineWidth=1.5;
      ctx.strokeRect(x0+0.5,0.5,Math.max(1,x1-x0-1),h-1);
    }
    // Markers
    for(const m of (markers||[])){
      const mx=t2x((m.timeMs||0)/1000);
      ctx.strokeStyle=m.usedInCrop?"rgba(96,165,250,0.85)":"rgba(74,222,128,0.85)";
      ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(mx,0);ctx.lineTo(mx,h);ctx.stroke();
    }
    // Viewport indicator (cyan window)
    const vx0=t2x(view.start),vx1=t2x(view.end);
    if(view.end-view.start<totalSec-0.01){
      ctx.fillStyle="rgba(0,0,0,0.48)";
      if(vx0>0)ctx.fillRect(0,0,vx0,h);
      if(vx1<w)ctx.fillRect(vx1,0,w-vx1,h);
      ctx.strokeStyle="rgba(34,211,238,0.92)";ctx.lineWidth=1.5;
      ctx.strokeRect(vx0+0.5,0.5,Math.max(4,vx1-vx0-1),h-1);
    }
    // Playhead
    const px=t2x((Number(playheadMs)||0)/1000);
    ctx.strokeStyle="rgba(255,255,255,0.9)";ctx.lineWidth=1.4;
    ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h);ctx.stroke();
    ctx.restore();
  },[waveform,stereoPeaks,getRecordedBuffer,totalSec,view,activeMask?.startSec,activeMask?.durationSec,savedCrops,markers,playheadMs,analyzedParts,canvasTick]);

  // Draw Detail Canvas (compact Stereo L/R blocks + analyzed grid only when analyzed)
  P.useEffect(()=>{
    const cv=detailRef.current;if(!cv)return;
    const rect=cv.getBoundingClientRect();
    const w=Math.max(1,Math.floor(rect.width)),h=Math.max(1,Math.floor(rect.height));
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(cv.width!==w*dpr||cv.height!==h*dpr){cv.width=w*dpr;cv.height=h*dpr;}
    const ctx=cv.getContext("2d");if(!ctx)return;
    ctx.save();ctx.scale(dpr,dpr);
    ctx.fillStyle="#030817";ctx.fillRect(0,0,w,h);
    const vStart=view.start,vEnd=Math.max(vStart+0.05,view.end),vSpan=vEnd-vStart;
    const t2x=t=>((t-vStart)/vSpan)*w;

    // Analyzed Song Parts subtle background bands
    for(const part of analyzedParts){
      if(part.endSec<vStart||part.startSec>vEnd)continue;
      const x0=Math.max(0,t2x(part.startSec)),x1=Math.min(w,t2x(part.endSec));
      ctx.fillStyle=(part.color||"#38bdf8")+"12";
      ctx.fillRect(x0,0,Math.max(1,x1-x0),h);
    }

    // Musical grid lines ONLY after rhythmic analysis has run (never draw unanalyzed phantom lines!)
    if(hasRhythmicAnalysis){
      const tg=takeAnalysis?.grid;
      if(tg&&Array.isArray(tg.bars)&&tg.bars.length>=2){
        if(Array.isArray(tg.segments)&&tg.segments.length){
          ctx.strokeStyle=(effectiveSnapMode==="beat"||effectiveSnapMode==="count")?"rgba(52,211,153,0.28)":"rgba(148,163,184,0.14)";
          ctx.lineWidth=1;ctx.beginPath();
          for(let i=0;i<tg.segments.length;i++){
            const st=tg.segments[i];
            if(st<vStart||st>vEnd)continue;
            const gx=Math.round(t2x(st))+0.5;
            ctx.moveTo(gx,0);ctx.lineTo(gx,h);
          }
          ctx.stroke();
        }
        ctx.strokeStyle=effectiveSnapMode==="bar"?"rgba(52,211,153,0.44)":"rgba(148,163,184,0.32)";
        ctx.lineWidth=1;ctx.beginPath();
        for(let i=0;i<tg.bars.length;i++){
          const bt=tg.bars[i];
          if(bt<vStart||bt>vEnd)continue;
          const gx=Math.round(t2x(bt))+0.5;
          ctx.moveTo(gx,0);ctx.lineTo(gx,h);
        }
        ctx.stroke();
        ctx.fillStyle="rgba(148,163,184,0.72)";ctx.font="9px ui-monospace, SFMono-Regular, monospace";
        let lastLabelX=-40;
        for(let i=0;i<tg.bars.length;i++){
          const bt=tg.bars[i];
          if(bt<vStart||bt>vEnd)continue;
          const gx=t2x(bt);
          if(gx-lastLabelX>=28&&gx>=14&&gx<w-16){
            ctx.fillText(String(i+1),gx+3,10);
            lastLabelX=gx;
          }
        }
      }else if(snapApi&&typeof snapApi.gridLines==="function"){
        const gl=snapApi.gridLines(vStart,vEnd,{bpm:gridBpm,countsPerBar,gridOriginSec});
        if(gl.counts.length&&(effectiveSnapMode==="count"||gl.counts.length<=160)){
          ctx.strokeStyle=effectiveSnapMode==="count"?"rgba(52,211,153,0.18)":"rgba(148,163,184,0.08)";
          ctx.lineWidth=1;ctx.beginPath();
          for(const pt of gl.counts){const gx=Math.round(t2x(pt.t))+0.5;ctx.moveTo(gx,0);ctx.lineTo(gx,h);}
          ctx.stroke();
        }
        if(gl.beats.length){
          ctx.strokeStyle=effectiveSnapMode==="beat"?"rgba(52,211,153,0.28)":"rgba(148,163,184,0.16)";
          ctx.lineWidth=1;ctx.beginPath();
          for(const pt of gl.beats){const gx=Math.round(t2x(pt.t))+0.5;ctx.moveTo(gx,0);ctx.lineTo(gx,h);}
          ctx.stroke();
        }
        if(gl.bars.length){
          ctx.strokeStyle=effectiveSnapMode==="bar"?"rgba(52,211,153,0.44)":"rgba(148,163,184,0.32)";
          ctx.lineWidth=1;ctx.beginPath();
          for(const pt of gl.bars){const gx=Math.round(t2x(pt.t))+0.5;ctx.moveTo(gx,0);ctx.lineTo(gx,h);}
          ctx.stroke();
          ctx.fillStyle="rgba(148,163,184,0.72)";ctx.font="9px ui-monospace, SFMono-Regular, monospace";
          let lastLabelX=-40;
          for(const pt of gl.bars){
            const gx=t2x(pt.t);
            if(gx-lastLabelX>=28&&gx>=14&&gx<w-16){
              ctx.fillText(String(pt.index+1),gx+3,10);
              lastLabelX=gx;
            }
          }
        }
      }
    }

    // Saved crops background bands
    for(const sc of (savedCrops||[])){
      const s=sc.startMs/1000,e=sc.endMs/1000;
      if(e<vStart||s>vEnd)continue;
      const x0=Math.max(0,t2x(s)),x1=Math.min(w,t2x(e));
      ctx.fillStyle=sc.checked?"rgba(16,185,129,0.15)":"rgba(148,163,184,0.08)";
      ctx.fillRect(x0,0,Math.max(2,x1-x0),h);
      ctx.strokeStyle=sc.checked?"rgba(16,185,129,0.55)":"rgba(148,163,184,0.3)";
      ctx.lineWidth=1;ctx.setLineDash([3,3]);
      ctx.strokeRect(x0+0.5,0.5,Math.max(1,x1-x0-1),h-1);
      ctx.setLineDash([]);
      if(x1-x0>28){
        ctx.fillStyle=sc.checked?"rgba(110,231,183,0.92)":"rgba(148,163,184,0.75)";
        ctx.font="9px system-ui, sans-serif";
        ctx.fillText((sc.checked?"✓ ":"")+sc.label,x0+4,h-5);
      }
    }

    // True Stereo L/R Waveform (offscreen-cached per viewport/take so playhead ticks blit in O(1))
    const buf=typeof getRecordedBuffer==="function"?getRecordedBuffer():null;
    blitStereoWave(detWaveCacheRef,ctx,w,h,dpr,vStart,vEnd,buf,stereoPeaks,waveform,false);

    // Markers
    for(const m of (markers||[])){
      const mt=(m.timeMs||0)/1000;
      if(mt<vStart||mt>vEnd)continue;
      const mx=t2x(mt);
      ctx.strokeStyle=m.usedInCrop?"rgba(96,165,250,0.92)":"rgba(74,222,128,0.92)";
      ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(mx,0);ctx.lineTo(mx,h);ctx.stroke();
    }

    // Active Green Selection Mask
    if(activeMask){
      const ms=activeMask.startSec,me=ms+activeMask.durationSec;
      if(me>=vStart&&ms<=vEnd){
        const x0=Math.max(0,t2x(ms)),x1=Math.min(w,t2x(me)),mw=Math.max(2,x1-x0);
        ctx.fillStyle="rgba(16,185,129,0.22)";
        ctx.fillRect(x0,0,mw,h);
        ctx.strokeStyle="rgba(52,211,153,0.95)";ctx.lineWidth=1.5;
        ctx.strokeRect(x0+0.5,0.5,Math.max(1,mw-1),h-1);
        if(ms>=vStart-0.001){
          const hl=hoverEdge==="resize-start"||dragRef.current?.mode==="resize-start";
          ctx.fillStyle=hl?"rgba(110,231,183,0.95)":"rgba(52,211,153,0.82)";
          ctx.fillRect(x0,0,4,h);
          ctx.fillStyle="#022c22";
          ctx.fillRect(x0+1,h/2-10,2,20);
        }
        if(me<=vEnd+0.001){
          const hr=hoverEdge==="resize-end"||dragRef.current?.mode==="resize-end";
          ctx.fillStyle=hr?"rgba(110,231,183,0.95)":"rgba(52,211,153,0.82)";
          ctx.fillRect(Math.max(0,x1-4),0,4,h);
          ctx.fillStyle="#022c22";
          ctx.fillRect(Math.max(1,x1-3),h/2-10,2,20);
        }
        if(mw>48){
          let pill=formatDuration(activeMask.durationSec*1000);
          if(hasRhythmicAnalysis){
            const uInfo=snapApi?snapApi.musicalUnits({bpm:gridBpm,countsPerBar}):{barSec:2,countSec:0.5};
            const barsVal=(activeMask.durationSec/uInfo.barSec).toFixed(2);
            pill=`${pill} · ${barsVal} bars`;
          }
          ctx.font="10px ui-monospace, SFMono-Regular, monospace";
          const tw=ctx.measureText(pill).width+10;
          if(tw<mw-10){
            ctx.fillStyle="rgba(6,78,59,0.9)";
            ctx.fillRect(x0+6,3,tw,14);
            ctx.fillStyle="#a7f3d0";
            ctx.fillText(pill,x0+11,13);
          }
        }
      }
    }

    // Playhead
    const pt=(Number(playheadMs)||0)/1000;
    if(pt>=vStart&&pt<=vEnd){
      const px=t2x(pt);
      ctx.strokeStyle="rgba(255,255,255,0.95)";ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(px,0);ctx.lineTo(px,h);ctx.stroke();
      ctx.fillStyle="#ffffff";
      ctx.beginPath();ctx.moveTo(px-3.5,0);ctx.lineTo(px+3.5,0);ctx.lineTo(px,5);ctx.closePath();ctx.fill();
    }
    ctx.restore();
  },[waveform,stereoPeaks,getRecordedBuffer,totalSec,view,activeMask?.startSec,activeMask?.durationSec,savedCrops,markers,playheadMs,effectiveSnapMode,hasRhythmicAnalysis,takeAnalysis,analyzedParts,gridBpm,countsPerBar,gridOriginSec,hoverEdge,canvasTick]);

  // Escape-to-cancel active mask drag
  P.useEffect(()=>{
    const onKey=ev=>{
      if(ev.key==="Escape"&&dragRef.current){
        ev.preventDefault();
        dragRef.current=null;
        draftRef.current=null;
        setCropDraft?.(null);
      }
    };
    window.addEventListener("keydown",onKey);
    return()=>window.removeEventListener("keydown",onKey);
  },[setCropDraft]);

  const clientXToSec=(clientX,el,vStart,vEnd)=>{
    const rect=el.getBoundingClientRect();
    const ratio=Math.max(0,Math.min(1,(clientX-rect.left)/Math.max(1,rect.width)));
    return {sec:vStart+ratio*(vEnd-vStart),secPerPx:(vEnd-vStart)/Math.max(1,rect.width),ratio};
  };

  const onDetailPointerDown=ev=>{
    if(ev.button!==0)return;
    const el=detailRef.current;if(!el)return;
    const v=viewRef.current;
    const {sec,secPerPx}=clientXToSec(ev.clientX,el,v.start,v.end);
    const cur=crop?{startSec:crop.startMs/1000,durationSec:Math.max(0.05,(crop.endMs-crop.startMs)/1000)}:null;
    const mode=snapApi?snapApi.hitTest(sec,cur,secPerPx):"new";
    dragRef.current={
      pointerId:ev.pointerId,
      mode,
      anchorTime:sec,
      startX:ev.clientX,
      moved:false,
      startSec:cur?cur.startSec:sec,
      durationSec:cur?cur.durationSec:0,
      originalMask:cur?{...cur}:null
    };
    draftRef.current=null;
    try{el.setPointerCapture(ev.pointerId);}catch{}
  };

  const onDetailPointerMove=ev=>{
    const el=detailRef.current;if(!el)return;
    const v=viewRef.current;
    const {sec,secPerPx}=clientXToSec(ev.clientX,el,v.start,v.end);
    const drag=dragRef.current;
    if(!drag){
      const cur=crop?{startSec:crop.startMs/1000,durationSec:Math.max(0.05,(crop.endMs-crop.startMs)/1000)}:null;
      const hit=snapApi?snapApi.hitTest(sec,cur,secPerPx):"new";
      setHoverEdge(hit==="resize-start"||hit==="resize-end"?hit:null);
      setCursorStyle(hit==="resize-start"||hit==="resize-end"?"ew-resize":hit==="move"?"grab":"crosshair");
      return;
    }
    if(!drag.moved&&Math.abs(ev.clientX-drag.startX)<4)return;
    drag.moved=true;
    setCursorStyle(drag.mode==="resize-start"||drag.mode==="resize-end"?"ew-resize":drag.mode==="move"?"grabbing":"crosshair");
    const clampedSec=Math.max(0,Math.min(totalSec,sec));
    const raw=snapApi
      ?snapApi.rangeFromDrag(clampedSec,drag,totalSec,0.05)
      :{startSec:Math.min(drag.anchorTime,clampedSec),durationSec:Math.max(0.05,Math.abs(clampedSec-drag.anchorTime))};
    const activeSnap=ev.altKey?"off":effectiveSnapMode;
    const snapped=snapWithTrackedGrid(raw,drag,activeSnap);
    const nextDraft={startMs:Math.round(snapped.startSec*1000),endMs:Math.round((snapped.startSec+snapped.durationSec)*1000)};
    draftRef.current=nextDraft;
    setCropDraft?.(nextDraft);
  };

  const finishDetailDrag=(ev,cancelled)=>{
    const drag=dragRef.current;if(!drag)return;
    dragRef.current=null;
    try{detailRef.current?.releasePointerCapture?.(ev.pointerId);}catch{}
    setCursorStyle("crosshair");
    const draft=draftRef.current;
    draftRef.current=null;
    setCropDraft?.(null);
    if(cancelled)return;
    if(!drag.moved){
      seekTake?.(Math.round(drag.anchorTime*1000));
      return;
    }
    if(draft&&draft.endMs-draft.startMs>=50){
      setCrop?.(draft);
    }
  };

  const onDetailWheel=ev=>{
    if(Math.abs(ev.deltaY)<1)return;
    ev.preventDefault();
    const el=detailRef.current;if(!el)return;
    const rect=el.getBoundingClientRect();
    const ratio=Math.max(0,Math.min(1,(ev.clientX-rect.left)/Math.max(1,rect.width)));
    zoomBy(ev.deltaY>0?1.25:0.8,ratio);
  };

  const panOverviewTo=clientX=>{
    const el=overviewRef.current;if(!el)return;
    const rect=el.getBoundingClientRect();
    const ratio=Math.max(0,Math.min(1,(clientX-rect.left)/Math.max(1,rect.width)));
    const center=ratio*totalSec;
    const cur=viewRef.current;
    const span=cur.end-cur.start;
    if(span>=totalSec-0.01){
      seekTake?.(Math.round(center*1000));
      return;
    }
    setView(clampView(center-span/2,center+span/2));
  };

  const onOverviewPointerDown=ev=>{
    if(ev.button!==0)return;
    ovDragRef.current=ev.pointerId;
    try{overviewRef.current?.setPointerCapture?.(ev.pointerId);}catch{}
    panOverviewTo(ev.clientX);
  };
  const onOverviewPointerMove=ev=>{
    if(ovDragRef.current==null)return;
    panOverviewTo(ev.clientX);
  };
  const onOverviewPointerUp=ev=>{
    if(ovDragRef.current==null)return;
    ovDragRef.current=null;
    try{overviewRef.current?.releasePointerCapture?.(ev.pointerId);}catch{}
  };

  const zoomRatio=(totalSec/Math.max(0.05,view.end-view.start));

  return u.jsxs("div",{className:"xen-mrec-timeline","data-xen-master-timeline":"true",children:[
    // Analysis, Snap (gated on Analysis), BPM/Counts, Zoom & Loop Toolbar
    u.jsxs("div",{className:"xen-mrec-tl-bar",children:[
      u.jsxs("div",{className:"xen-mrec-tl-left",children:[
        u.jsx("button",{
          type:"button",
          "data-xen-master-analyze":"true",
          disabled:analyzingGrid,
          onClick:()=>analyzeTakeGrid?.(crop),
          title:"Run Wave-Editor audio & song-structure analysis to detect BPM, counts per bar, song parts (A/B/C…), and unlock Beat/Bar Snap",
          className:`xen-mrec-btn is-sm ${hasRhythmicAnalysis?"is-mint":"is-cyan"}`,
          children:analyzingGrid?"Analyzing…":(takeAnalysis?.analyzed?"↻ Re-Analyze":"Analyze Audio & Parts")
        }),
        u.jsxs("label",{className:"xen-mrec-tl-field",title:hasRhythmicAnalysis?"Snap green selection edges to analyzed Bar, Beat, Count, or Off (hold Alt while dragging to bypass)":"Run Analyze first to detect tempo & bar grid before enabling Snap",children:[
          u.jsx("span",{className:"xen-mrec-tl-label",children:"Snap"}),
          u.jsxs("select",{
            "data-xen-master-snap":"true",
            "aria-label":"Master recording crop snap mode",
            value:effectiveSnapMode,
            disabled:!hasRhythmicAnalysis,
            onChange:ev=>setSnapMode?.(ev.target.value),
            className:`xen-mrec-select ${hasRhythmicAnalysis?"is-active":""}`,
            children:hasRhythmicAnalysis?[
              u.jsx("option",{value:"bar",children:"Bar"}),
              u.jsx("option",{value:"beat",children:"Beat"}),
              u.jsx("option",{value:"count",children:"Count"}),
              u.jsx("option",{value:"off",children:"Off"})
            ]:[
              u.jsx("option",{value:"off",children:"Off (Analyze first)"})
            ]
          })
        ]}),
        hasRhythmicAnalysis&&u.jsxs("label",{className:"xen-mrec-tl-field",title:"Analyzed tempo in BPM (editable)",children:[
          u.jsx("span",{className:"xen-mrec-tl-label",children:"BPM"}),
          u.jsx(globalThis.__XenDigitInput,{
            value:Number.isFinite(Number(gridBpm))?Number(gridBpm):120,
            min:20,max:400,digits:3,decimals:1,
            "aria-label":"Take grid BPM",
            "data-xen-take-bpm-digits":"true",
            style:{height:22,padding:"0 4px"},
            onChange:v=>{if(Number.isFinite(v)&&v>=20&&v<=400)setGridBpm?.(v);}
          })
        ]}),
        hasRhythmicAnalysis&&u.jsxs("label",{className:"xen-mrec-tl-field",title:"Analyzed counts per bar (editable)",children:[
          u.jsx("span",{className:"xen-mrec-tl-label",children:"Counts/Bar"}),
          u.jsx("input",{
            type:"number",min:1,max:32,step:1,
            "aria-label":"Counts per bar",
            value:countsPerBar,
            onChange:ev=>{const v=parseInt(ev.target.value,10);if(Number.isFinite(v)&&v>=1&&v<=32)setCountsPerBar?.(v);},
            className:"xen-mrec-num w-12 tabular-nums"
          })
        ]}),
        !hasRhythmicAnalysis&&u.jsx("span",{className:"xen-mrec-tl-hint",children:takeAnalysis?.analyzed?"Ambient / free crop":"Analyze for BPM, song parts & grid snap"})
      ]}),
      u.jsxs("div",{className:"xen-mrec-tl-right",role:"group","aria-label":"Timeline zoom and preview",children:[
        u.jsx("button",{type:"button",onClick:()=>zoomBy(1.5,0.5),title:"Zoom out",className:"xen-mrec-btn is-sm is-icon",children:"−"}),
        u.jsx("button",{type:"button",onClick:()=>zoomBy(0.65,0.5),title:"Zoom in",className:"xen-mrec-btn is-sm is-icon",children:"+"}),
        u.jsx("button",{type:"button",onClick:()=>setView({start:0,end:totalSec}),disabled:zoomRatio<=1.01,title:"Show entire take",className:"xen-mrec-btn is-sm",children:"Fit"}),
        u.jsx("button",{type:"button",onClick:zoomToCrop,disabled:!crop,title:"Zoom timeline to active green selection",className:"xen-mrec-btn is-sm is-mint",children:"Zoom Crop"}),
        u.jsx("button",{
          type:"button",
          disabled:!crop&&!cropLooping,
          onClick:()=>cropLooping?stopCropLoop?.():auditionRange?.(crop,true),
          title:cropLooping?"Stop looping preview":"Loop playback over the active green selection",
          className:`xen-mrec-btn is-sm ${cropLooping?"is-mint-solid":"is-mint"}`,
          children:cropLooping?"■ Stop Loop":"▶ Loop Crop"
        })
      ]})
    ]}),

    // Wave-Editor Song Structure Strip (shown once Analyze detects parts)
    analyzedParts.length>0&&u.jsxs("div",{className:"flex flex-col gap-1","data-xen-master-song-parts":"true",children:[
      u.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400",children:[
        u.jsx("span",{children:`Song Structure (${analyzedParts.length} part${analyzedParts.length===1?"":"s"}) — click a part to crop & send`}),
        u.jsx("button",{
          type:"button",
          onClick:()=>addSongPartsAsCrops?.(),
          title:"Add all analyzed song parts to the checkable Kept Crops list below for batch Send / Download",
          className:"xen-mrec-btn is-xs is-cyan",
          children:"+ All Parts → Crops"
        })
      ]}),
      u.jsx("div",{
        className:"relative w-full overflow-hidden rounded border border-neutral-800 bg-[#030817]",
        style:{height:"24px"},
        children:analyzedParts.map((part,idx)=>{
          const leftPct=Math.max(0,Math.min(100,(part.startSec/totalSec)*100));
          const widthPct=Math.max(1.5,Math.min(100-leftPct,((part.endSec-part.startSec)/totalSec)*100));
          const col=part.color||"#38bdf8";
          const isSelected=crop&&Math.abs(crop.startMs-Math.round((Number.isFinite(part.loopStartSec)?part.loopStartSec:part.startSec)*1000))<40&&Math.abs(crop.endMs-Math.round((Number.isFinite(part.loopEndSec)?part.loopEndSec:part.endSec)*1000))<40;
          return u.jsx("button",{
            type:"button",
            onClick:()=>selectSongPart(part),
            title:`Part ${part.label} · ${formatDuration((part.loopEndSec-part.loopStartSec)*1000)}${part.bars?` · ${part.bars} bars`:""}${part.bpm?` · ${Math.round(part.bpm)} BPM`:""} — click to select as green crop`,
            style:{
              position:"absolute",
              left:`${leftPct}%`,
              width:`${widthPct}%`,
              top:0,
              bottom:0,
              backgroundColor:isSelected?`${col}55`:`${col}2e`,
              borderRight:"1px solid rgba(3,8,23,0.9)",
              borderBottom:isSelected?`2px solid ${col}`:"2px solid transparent",
              color:"#f8fafc",
              fontSize:"10px",
              fontWeight:600,
              lineHeight:"22px",
              overflow:"hidden",
              whiteSpace:"nowrap",
              textOverflow:"ellipsis",
              padding:"0 4px",
              cursor:"pointer"
            },
            children:`${part.label}${part.bars?` · ${part.bars}b`:""}`
          },`song-part-${idx}-${part.label}`);
        })
      })
    ]}),

    // Compact Balanced Stereo Overview Strip (38px explicit height)
    u.jsx("canvas",{
      ref:overviewRef,
      onPointerDown:onOverviewPointerDown,
      onPointerMove:onOverviewPointerMove,
      onPointerUp:onOverviewPointerUp,
      onPointerCancel:onOverviewPointerUp,
      style:{height:"38px",cursor:"pointer"},
      className:"block w-full rounded border border-neutral-800 select-none touch-none",
      title:"Stereo overview (L/R): click or drag to pan the zoomed view (or seek when zoomed out)."
    }),

    // Compact Stereo L/R Detail Waveform (84px total = 42px L + 42px R explicit height)
    u.jsx("canvas",{
      ref:detailRef,
      onPointerDown:onDetailPointerDown,
      onPointerMove:onDetailPointerMove,
      onPointerUp:ev=>finishDetailDrag(ev,false),
      onPointerCancel:ev=>finishDetailDrag(ev,true),
      onWheel:onDetailWheel,
      style:{height:"84px",cursor:cursorStyle},
      className:"block w-full rounded border border-neutral-800 select-none touch-none",
      title:"Stereo L/R crop view: drag to select green crop, drag edges to resize, drag inside to move, click to seek, wheel to zoom, Esc to cancel drag."
    })
  ]});
}

function Iie({
  recordingSourceMode:e,setRecordingSourceMode:t,recordingState:n,stopRecording:r,startRecording:a,
  formatDuration:o,addRecordingMarker:i,setRecordingState:s,recordingMarkers:l,maxRecordingMs:c,
  downloadRecordingWav:d,downloadRecordingCropWav:p,downloadRecordingFlac:f319DownloadFlac,
  flacBusy:f319FlacBusy,sendRecordingToMaterialForge:f,recordingCrop:b,setRecordingCrop,
  recordingPreviewUrl:g,recordingPreviewAudioRef:y,recordingWaveform:M,recordingStereoPeaks=null,recordingCropDraft:v,
  setRecordingCropDraft,recordingPlayheadMs:w,
  savedCrops=[],addSavedCrop,addSongPartsAsCrops,toggleSavedCrop,renameSavedCrop,removeSavedCrop,clearSavedCrops,
  snapMode="off",setSnapMode,gridBpm=120,setGridBpm,countsPerBar=4,setCountsPerBar,gridOriginSec=0,
  analyzingGrid=false,analyzeTakeGrid,takeAnalysis=null,microCorrectCrop,seekTake,auditionRange,cropLooping=false,stopCropLoop,getRecordedBuffer,
  downloadLongSessionPart,downloadLongSessionMarkers,deleteLongSessionTake,longArchiveList,selectLongArchive,onLongPreviewEnded,longStreamPlayer
}){
  const [useGreenCrop,setUseGreenCrop]=P.useState(true);
  const [format,setFormat]=P.useState("wav");
  const [syncTones,setSyncTones]=P.useState(false);
  const [batchBusy,setBatchBusy]=P.useState(false);
  const [focusRequest,setFocusRequest]=P.useState(null);

  // Auto-check active green crop whenever a fresh selection is made
  P.useEffect(()=>{if(b)setUseGreenCrop(true);},[b?.startMs,b?.endMs]);

  const checkedSaved=P.useMemo(()=>(savedCrops||[]).filter(item=>item.checked),[savedCrops]);
  const hasGreen=!!b&&b.endMs>b.startMs;
  const hasRhythmicAnalysis=!!(takeAnalysis?.analyzed&&takeAnalysis?.rhythmic);
  const targets=P.useMemo(()=>{
    if(checkedSaved.length>0){
      return checkedSaved.map(item=>({range:{startMs:item.startMs,endMs:item.endMs},label:item.label}));
    }
    if(hasGreen&&useGreenCrop){
      return [{range:b,label:null}];
    }
    return [{range:null,label:null}];
  },[checkedSaved,hasGreen,useGreenCrop,b]);

  const targetSummary=checkedSaved.length>0
    ?`${checkedSaved.length} checked crop${checkedSaved.length>1?"s":""}`
    :(hasGreen&&useGreenCrop?`Green selection (${o(b.endMs-b.startMs)})`:`Full take (${o(n.durationMs)})`);

  const isLongFullOnly=n.longSessionTake&&targets.length===1&&!targets[0].range;
  const busy=f319FlacBusy||batchBusy;
  const canDownload=n.hasTake&&!busy;
  const canSend=n.hasTake&&!busy&&!isLongFullOnly;
  const showTakeEditor=!!(n.hasTake&&(n.longSessionTake||g));
  const streamDurationMs=Math.max(1,Number(n.durationMs)||0);
  const streamPlayheadMs=Math.max(0,Math.min(streamDurationMs,Number(w)||0));

  const safeSlug=str=>String(str||"").trim().replace(/[^a-z0-9_-]/gi,"-").replace(/-+/g,"-").slice(0,40);

  const handleDownload=async()=>{
    if(!canDownload)return;
    setBatchBusy(true);
    try{
      for(const tg of targets){
        const nameOverride=tg.label?`${String(n.filenameBase||"").trim()||"xensonar-take"}-${safeSlug(tg.label)}`:null;
        if(format.startsWith("flac")){
          await f319DownloadFlac(tg.range?"crop":"full",{
            syncTones:!n.longSessionTake&&syncTones,
            bitDepth:format==="flac24"?24:16,
            rangeOverride:tg.range,
            nameOverride
          });
        }else if(n.longSessionTake){
          await downloadLongSessionPart(tg.range,nameOverride);
        }else{
          await d(tg.range,nameOverride);
        }
      }
    }finally{setBatchBusy(false);}
  };

  const handleSend=async dest=>{
    if(!canSend)return;
    setBatchBusy(true);
    try{
      const list=dest==="editor"?targets.slice(0,1):targets;
      for(let idx=0;idx<list.length;idx++){
        const tg=list[idx];
        const labelOverride=tg.label?`${String(n.filenameBase||"").trim()||"xensonar-take"} · ${tg.label}`:null;
        await f(tg.range?"crop":"full",dest,{
          rangeOverride:tg.range,
          labelOverride,
          skipNavigate:idx<list.length-1
        });
      }
    }finally{setBatchBusy(false);}
  };

  const formatMusicalSpan=range=>{
    if(!hasRhythmicAnalysis||!range||!(range.endMs>range.startMs))return "";
    const durSec=(range.endMs-range.startMs)/1000;
    const uInfo=globalThis.__XenMaskSnap?globalThis.__XenMaskSnap.musicalUnits({bpm:gridBpm,countsPerBar}):{barSec:2,countSec:0.5};
    const bars=(durSec/uInfo.barSec).toFixed(2);
    const counts=Math.round(durSec/uInfo.countSec);
    return `${bars} bars · ${counts} counts @ ${Math.round(gridBpm)} BPM`;
  };

  const toggleAllSaved=checked=>{
    for(const item of (savedCrops||[])){
      if(item.checked!==checked)toggleSavedCrop?.(item.id);
    }
  };

  return u.jsxs("div",{[J6]:"true",className:"xen-mrec-panel mt-4 bg-neutral-900/50 p-4 border border-neutral-800",children:[
    // Band 1: Header (title + concise storage/source info + primary transport)
    u.jsxs("div",{className:"xen-mrec-head",children:[
      u.jsxs("div",{className:"xen-mrec-info",children:[
        u.jsxs("div",{className:"xen-mrec-title-row",children:[
          u.jsx("span",{className:"xen-mrec-title",children:"Master Recording"}),
          u.jsx("span",{className:"xen-mrec-sep","aria-hidden":"true",children:"·"}),
          u.jsx("span",{className:"xen-mrec-format",children:"WAV · FLAC"}),
          u.jsx("span",{className:"xen-mrec-sep","aria-hidden":"true",children:"·"}),
          n.spilledToDisk||n.longSessionTake
            ?u.jsx("span",{className:"xen-mrec-mode-text is-disk",title:"Recording automatically spilled over into lossless IndexedDB disk storage past 15 minutes (up to 2 hours)",children:"Disk archive active (up to 2 h)"})
            :u.jsx("span",{className:"xen-mrec-mode-text",title:"Starts immediately in RAM and automatically transitions losslessly to disk storage past 15 minutes (up to 2 hours)",children:"Auto disk archive > 15 min (max 2 h)"})
        ]}),
        u.jsx("div",{className:"xen-mrec-help",children:"Records the full mix in RAM first, then losslessly to disk past 15 min (up to 2 h). Press F9 or click the logo to add a marker."}),
        u.jsx("div",{className:"xen-mrec-source",children:e==="without_drums"?"Source: mix without drums (live drums stay audible)":"Source: full mix including drums"})
      ]}),
      u.jsxs("div",{className:"xen-master-rec-controls xen-mrec-transport",children:[
        u.jsx(__XenRecordEnoughButton,{recordingActive:n.isRecording,recordingDurationLabel:o(n.durationMs),onActivate:()=>{n.isRecording?r():a()},placement:'rack'}),
        u.jsx("button",{type:"button",onClick:()=>i("logo"),disabled:!n.isRecording,className:"xen-master-rec-marker xen-mrec-marker"+(n.isRecording?" is-live":""),children:"Add Marker"})
      ]})
    ]}),

    // Band 2: Recording Setup (Take card + Stems card)
    u.jsxs("div",{className:"xen-mrec-cards",children:[
      u.jsxs("div",{className:"xen-rec-card xen-mrec-take",role:"group","aria-label":"Take",children:[
        u.jsx("div",{className:"xen-rec-card-head",children:u.jsxs("div",{className:"xen-rec-card-title",children:[u.jsx("b",{children:"Take"}),u.jsx("span",{children:"one stereo file"})]})}),
        u.jsxs("label",{className:"xen-master-take-name",children:[
          u.jsxs("span",{className:"xen-master-take-name-ink",children:[u.jsx("span",{className:"xen-master-take-name-glyph",children:"NAME"}),u.jsx("span",{className:"xen-master-take-name-colon",children:":"})]}),
          /* NAME-CLEAR-01: the field holds exactly what was typed (it may be empty); only the file name falls back to "xensonar-take" (shown as the placeholder). */
          u.jsx("input",{value:n.filenameBase??"",onChange:B=>s(O=>({...O,filenameBase:B.target.value})),className:"xen-master-take-input",placeholder:"xensonar-take","aria-label":"Take name"})
        ]}),
        u.jsxs("div",{className:"xen-rec-field xen-master-take-drums",role:"group","aria-label":"Drums in Take",children:[
          u.jsx("span",{className:"xen-rec-field-label xen-master-take-drums-label",children:"Drums in Take"}),
          u.jsxs("div",{className:"xen-seg is-split",children:[
            u.jsx("button",{type:"button",onClick:()=>t("with_drums"),disabled:n.isRecording,"aria-pressed":e==="with_drums",className:"xen-seg-opt"+(e==="with_drums"?" is-on":""),children:"with"}),
            u.jsx("button",{type:"button",onClick:()=>t("without_drums"),disabled:n.isRecording,"aria-pressed":e==="without_drums",className:"xen-seg-opt"+(e==="without_drums"?" is-on":""),children:"without"})
          ]})
        ]}),
        longArchiveList?.length>0&&u.jsxs("label",{className:"xen-mrec-archives-row",children:[
          u.jsx("span",{className:"xen-rec-field-label",children:"Browser archives"}),
          u.jsx("select",{disabled:n.isRecording,value:n.longSessionTake?n.longTakeId||"":"",onChange:ev=>selectLongArchive(ev.target.value),className:"xen-mrec-select xen-mrec-archive-select",children:[
            u.jsx("option",{value:"",children:"Choose saved session…"}),
            ...longArchiveList.map(meta=>u.jsx("option",{value:meta.id,children:new Date(meta.createdAt).toLocaleString()+" · "+Math.round(meta.frames/meta.sampleRate/60)+" min · "+meta.status},meta.id))
          ]})
        ]})
      ]}),
      u.jsx(__XenStemRecorderControls,{masterRecording:n.isRecording,name:n.filenameBase})
    ]}),

    // Band 3: Unified Take Workspace (Status & Archive -> Playback & Timeline -> Export & Send)
    u.jsxs("div",{className:"xen-rec-card xen-mrec-workspace",children:[
      // Workspace Header: Take status & disk archive actions
      u.jsxs("div",{className:"xen-mrec-ws-head",children:[
        u.jsxs("div",{className:"xen-mrec-ws-status",children:[
          u.jsx("div",{className:"xen-mrec-ws-summary tabular-nums",children:n.hasTake?`Take: ${o(n.durationMs)} · Markers: ${l.length}`:n.isRecording?`Recording: ${o(n.durationMs)} / ${o(c)}`:"No take yet"}),
          u.jsx("div",{className:`xen-mrec-ws-msg ${n.exportStatus==="error"?"is-error":n.exportStatus==="ready"?"is-ready":""}`,children:n.exportMessage||"Recorder ready."})
        ]}),
        n.hasTake&&n.longSessionTake&&u.jsxs("div",{className:"xen-mrec-archive-bar",children:[
          u.jsx("span",{className:"xen-mrec-archive-meta",children:"Lossless disk archive · full-length gapless stream · continuous WAV/FLAC"}),
          u.jsx("button",{type:"button",onClick:downloadLongSessionMarkers,className:"xen-mrec-btn is-sm is-mint",title:"Download all markers and session metadata as JSON",children:"⤓ Markers JSON"}),
          u.jsx("button",{type:"button",onClick:deleteLongSessionTake,className:"xen-mrec-btn is-sm is-danger",title:"Permanently delete this archived session from browser storage",children:"Delete archive…"})
        ]})
      ]}),

      // Workspace Body: Player + Stereo Timeline + Active Selection + Kept Crops
      showTakeEditor&&u.jsxs("div",{className:"xen-mrec-ws-body",children:[
        n.longSessionTake
          ?u.jsxs("div",{className:"xen-mrec-stream-player","data-xen-long-stream-player":"true",role:"region","aria-label":"Full-length disk archive playback",children:[
            u.jsx("button",{
              type:"button",
              "data-xen-long-stream-play":"true",
              onClick:()=>{if(longStreamPlayer?.playing){stopCropLoop?.();}else{longStreamPlayer?.togglePlay?.();}},
              className:`xen-mrec-stream-play ${longStreamPlayer?.playing?"is-playing":""}`,
              title:longStreamPlayer?.playing?"Pause streaming playback":"Play full-length recording seamlessly from disk archive",
              children:longStreamPlayer?.playing?"⏸ Pause":"▶ Play"
            }),
            u.jsxs("span",{className:"xen-mrec-stream-time tabular-nums",children:[
              o(streamPlayheadMs),
              " / ",
              o(streamDurationMs),
              longStreamPlayer?.buffering?" · Loading…":(cropLooping?" · Loop":"")
            ]}),
            u.jsx("input",{
              type:"range",
              min:0,
              max:streamDurationMs,
              step:100,
              value:streamPlayheadMs,
              "aria-label":"Seek position across full recording",
              onChange:ev=>seekTake?.(Number(ev.target.value)),
              className:"xen-mrec-stream-scrub"
            }),
            u.jsxs("div",{className:"xen-mrec-stream-vol",children:[
              u.jsx("button",{
                type:"button",
                onClick:()=>longStreamPlayer?.toggleMute?.(),
                className:"xen-mrec-btn is-xs",
                title:longStreamPlayer?.muted?"Unmute playback":"Mute playback",
                "aria-pressed":!!longStreamPlayer?.muted,
                children:longStreamPlayer?.muted?"Muted":"Vol"
              }),
              u.jsx("input",{
                type:"range",
                min:0,
                max:1,
                step:0.02,
                value:longStreamPlayer?.muted?0:(longStreamPlayer?.volume??1),
                "aria-label":"Playback volume",
                onChange:ev=>longStreamPlayer?.setVolume?.(parseFloat(ev.target.value)),
                className:"xen-mrec-stream-vol-slider"
              })
            ]})
          ]})
          :u.jsx("audio",{ref:y,src:g,controls:!0,onEnded:n.longSessionTake?()=>onLongPreviewEnded?.():void 0,className:"xen-mrec-audio"}),

        u.jsx(__XenMasterTakeTimeline,{
          durationMs:n.durationMs,
          waveform:M,
          stereoPeaks:recordingStereoPeaks,
          getRecordedBuffer,
          markers:l,
          playheadMs:w,
          crop:b,
          cropDraft:v,
          setCrop:setRecordingCrop,
          setCropDraft:setRecordingCropDraft,
          savedCrops,
          snapMode,
          setSnapMode,
          gridBpm,
          setGridBpm,
          countsPerBar,
          setCountsPerBar,
          gridOriginSec,
          analyzingGrid,
          analyzeTakeGrid,
          takeAnalysis,
          addSongPartsAsCrops,
          seekTake,
          auditionRange,
          cropLooping,
          stopCropLoop,
          formatDuration:o,
          focusRequest
        }),

        // Active Green Selection Row
        u.jsxs("div",{className:"xen-mrec-sel-row",children:[
          hasGreen
            ?u.jsxs("div",{className:"xen-mrec-sel-info",children:[
              u.jsxs("label",{className:"xen-mrec-check is-mint",title:"Check to export or send the active green selection (uncheck to target the full take without removing the selection)",children:[
                u.jsx("input",{type:"checkbox",checked:useGreenCrop&&checkedSaved.length===0,disabled:checkedSaved.length>0,onChange:ev=>setUseGreenCrop(ev.target.checked)}),
                u.jsx("span",{className:"font-medium",children:"Green selection"})
              ]}),
              u.jsx("span",{className:"xen-mrec-sel-range tabular-nums",children:`${o(b.startMs)} – ${o(b.endMs)} (${o(b.endMs-b.startMs)})`}),
              hasRhythmicAnalysis&&u.jsx("span",{className:"xen-mrec-sel-musical tabular-nums",children:formatMusicalSpan(b)})
            ]})
            :u.jsx("div",{className:"xen-mrec-sel-hint",children:hasRhythmicAnalysis?"Drag on the stereo waveform or click a song part above to crop. Single click seeks without clearing.":"Drag on the stereo waveform for a free crop, or click Analyze Audio & Parts to unlock Bar/Beat Snap and Song Parts."}),
          hasGreen&&u.jsxs("div",{className:"xen-mrec-sel-actions",children:[
            u.jsx("button",{
              type:"button",
              onClick:()=>microCorrectCrop?.(b),
              title:"Wave-Editor micro-correction: snap crop edges cleanly to sample-accurate zero-crossing attacks",
              className:"xen-mrec-btn is-sm is-cyan",
              children:"Fit Attacks"
            }),
            u.jsx("button",{
              type:"button",
              onClick:()=>addSavedCrop?.(b),
              title:"Save this green selection into the checkable crop list below",
              className:"xen-mrec-btn is-sm is-mint",
              children:"+ Keep Crop"
            }),
            u.jsx("button",{
              type:"button",
              onClick:()=>{stopCropLoop?.();setRecordingCrop?.(null);setRecordingCropDraft?.(null);},
              title:"Clear the active green selection",
              className:"xen-mrec-btn is-sm",
              children:"× Clear"
            })
          ]})
        ]}),

        // Saved Crops Checklist (multi-crop checkbox workflow)
        savedCrops.length>0&&u.jsxs("div",{className:"xen-mrec-crops-list","data-xen-saved-crops":"true",children:[
          u.jsxs("div",{className:"xen-mrec-crops-head",children:[
            u.jsx("span",{className:"xen-mrec-crops-title tabular-nums",children:`Kept Crops (${checkedSaved.length} / ${savedCrops.length} checked for Download / Send)`}),
            u.jsxs("div",{className:"xen-mrec-crops-bulk",children:[
              u.jsx("button",{type:"button",onClick:()=>toggleAllSaved(true),className:"xen-mrec-btn is-xs",children:"Check all"}),
              u.jsx("button",{type:"button",onClick:()=>toggleAllSaved(false),className:"xen-mrec-btn is-xs",children:"Uncheck all"}),
              u.jsx("button",{type:"button",onClick:()=>clearSavedCrops?.(),className:"xen-mrec-btn is-xs is-danger",children:"Clear list"})
            ]})
          ]}),
          savedCrops.map(item=>u.jsxs("div",{className:`xen-mrec-crop-row ${item.checked?"is-checked":""}`,children:[
            u.jsx("input",{type:"checkbox",checked:!!item.checked,"aria-label":`Select ${item.label}`,onChange:()=>toggleSavedCrop?.(item.id)}),
            u.jsx("input",{
              type:"text",value:item.label,"aria-label":"Crop label",placeholder:"Crop name",
              onChange:ev=>renameSavedCrop?.(item.id,ev.target.value),
              className:"xen-mrec-crop-name"
            }),
            u.jsx("span",{className:"xen-mrec-sel-range tabular-nums",children:`${o(item.startMs)} – ${o(item.endMs)} (${o(item.endMs-item.startMs)})`}),
            hasRhythmicAnalysis&&u.jsx("span",{className:"xen-mrec-sel-musical tabular-nums",children:formatMusicalSpan(item)}),
            u.jsxs("div",{className:"xen-mrec-crop-actions",children:[
              u.jsx("button",{type:"button",onClick:()=>{setRecordingCrop?.({startMs:item.startMs,endMs:item.endMs});setFocusRequest({startMs:item.startMs,endMs:item.endMs,seq:Date.now()});},title:"Load this crop into the green mask and zoom to it",className:"xen-mrec-btn is-xs",children:"Focus"}),
              u.jsx("button",{type:"button",onClick:()=>auditionRange?.({startMs:item.startMs,endMs:item.endMs},true),title:"Loop preview this crop",className:"xen-mrec-btn is-xs is-mint",children:"▶"}),
              u.jsx("button",{type:"button",onClick:()=>removeSavedCrop?.(item.id),title:"Remove crop from list",className:"xen-mrec-btn is-xs is-danger-hover",children:"×"})
            ]})
          ]},item.id))
        ]}),

        u.jsx("div",{className:"xen-mrec-legend",children:"Stereo L (cyan) / R (violet) · green lines = markers (F9 / logo); blue = exported marker. Hold Alt while dragging to bypass Snap."})
      ]}),

      // Workspace Footer: Clean 2-group Export & Send bar
      u.jsxs("div",{className:"xen-mrec-export-bar",children:[
        u.jsxs("div",{className:"xen-mrec-export-group",children:[
          u.jsxs("div",{className:"xen-mrec-target-readout",title:"Checked items that will be downloaded or sent",children:[
            u.jsx("span",{className:"xen-mrec-target-label",children:"Target"}),
            u.jsx("span",{className:`xen-mrec-target-val tabular-nums ${(checkedSaved.length>0||(hasGreen&&useGreenCrop))?"is-crop":"is-full"}`,children:n.hasTake?targetSummary:"—"})
          ]}),
          u.jsxs("div",{className:"xen-seg is-split xen-mrec-format-seg",role:"group","aria-label":"Export format",children:[
            u.jsx("button",{type:"button",onClick:()=>setFormat("wav"),disabled:busy,"aria-pressed":format==="wav",className:"xen-seg-opt"+(format==="wav"?" is-on":""),children:"WAV"}),
            u.jsx("button",{type:"button",onClick:()=>setFormat("flac24"),disabled:busy,"aria-pressed":format==="flac24",className:"xen-seg-opt"+(format==="flac24"?" is-on":""),children:"FLAC 24",title:"Lossless FLAC of quantized 24-bit integer PCM; Float32 WAV preserves exact original"}),
            u.jsx("button",{type:"button",onClick:()=>setFormat("flac16"),disabled:busy,"aria-pressed":format==="flac16",className:"xen-seg-opt"+(format==="flac16"?" is-on":""),children:"FLAC 16",title:"16-bit lossless integer PCM; the Float32-to-integer conversion is not bit-identical"})
          ]}),
          format.startsWith("flac")&&!n.longSessionTake&&u.jsxs("label",{className:"xen-mrec-check",title:"Add audible synchronization signals at recording markers for diagnostic analysis. Normal exports keep this off.",children:[u.jsx("input",{type:"checkbox",checked:syncTones,disabled:busy,onChange:event=>setSyncTones(event.target.checked)}),"Sync tones"]}),
          u.jsx("button",{type:"button",onClick:handleDownload,disabled:!canDownload,className:"xen-mrec-btn is-primary",title:`Download ${targetSummary} as ${format==="wav"?"WAV":format==="flac24"?"FLAC 24":"FLAC 16"}`,children:"⤓ Download"})
        ]}),
        u.jsxs("div",{className:"xen-mrec-send-group",role:"group","aria-label":"Send the take to another room",children:[
          u.jsx("button",{type:"button","data-xen-send-wave-editor":"true",onClick:()=>handleSend("editor"),disabled:!canSend,className:"xen-mrec-btn is-amber",title:isLongFullOnly?"Select or check a crop (up to 120 s) to send from a disk archive":`Send ${checkedSaved.length>1?"the first checked crop":targetSummary} to the Wave Editor`,children:"Send to Wave Editor"}),
          u.jsx("button",{type:"button","data-xen-send-multitrack":"true",onClick:()=>handleSend("multitrack"),disabled:!canSend,className:"xen-mrec-btn is-amber",title:isLongFullOnly?"Select or check a crop (up to 120 s) to send from a disk archive":`Send ${targetSummary} to Multitrack as new track(s) (lossless Float32, live tempo)`,children:"Send to Multitrack"}),
          u.jsx("button",{type:"button","data-xen-send-material-track":"true",onClick:()=>handleSend("material"),disabled:!canSend,className:"xen-mrec-btn is-mint",title:isLongFullOnly?"Select or check a crop (up to 120 s) to send from a disk archive":`Add ${targetSummary} directly to the Material Track with current BPM and counts per bar`,children:"Send to Material Track"})
        ]})
      ]})
    ]})
  ]});
}
const mI="xensonar:resonance-control-perf-monitor",pI="xensonar:resonance-transient-runtime-monitor";function Eie(e){typeof window>"u"||window.dispatchEvent(new CustomEvent(mI,{detail:e}))}function Fie(e){typeof window>"u"||window.dispatchEvent(new CustomEvent(pI,{detail:e}))}function Tie({initialControlPerfMonitor:e,initialTransientRuntimeMonitor:t}){const[n,r]=P.useState(e),[a,o]=P.useState(t);return P.useEffect(()=>{const i=l=>{r(l.detail)},s=l=>{o(l.detail)};return window.addEventListener(mI,i),window.addEventListener(pI,s),()=>{window.removeEventListener(mI,i),window.removeEventListener(pI,s)}},[]),u.jsxs(u.Fragment,{children:[u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/40 px-2 py-2 text-[11px] text-neutral-500",children:["Control Load ",u.jsxs("span",{className:"text-neutral-300",children:[(n.workRatio*100).toFixed(0),"%"]})," · ",n.taskRuns," Ticks/Window · ",n.avgWorkMs.toFixed(2),"ms work/frame"]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/40 px-2 py-2 text-[11px] text-neutral-500",children:["Transients",u.jsxs("span",{className:"text-neutral-300",children:[a.activeVoices,"/",a.hardLimit]})," · Load ",u.jsxs("span",{className:"text-neutral-300",children:[(a.load*100).toFixed(0),"%"]})," · Drop ",u.jsx("span",{className:"text-neutral-300",children:a.droppedVoices})," · Send-Trims ",u.jsx("span",{className:"text-neutral-300",children:a.gatedSends})]})]})}function Lie({collectiveMemoryEnabled:e,setCollectiveMemoryEnabled:t,collectiveMemoryWindow:n,setCollectiveMemoryWindow:r,collectiveMemoryUi:a,updateCollectiveMemoryUi:o,collectiveMemoryMonitor:i,formatHzCompact:s,psychedelicSpiralEnabled:l,setPsychedelicSpiralEnabled:c,psychedelicSpiralUi:d,setPsychedelicSpiralUi:p,psychedelicSpiralFollow:f,setPsychedelicSpiralFollow:b,updatePsychedelicSpiralSource:g,psychedelicSpiralMonitor:y,enterHoldPsyFxEnabled:x,setEnterHoldPsyFxEnabled:A,enterHoldPsyFxUi:M,setEnterHoldPsyFxUi:v,schwarmEnabled:w,setSchwarmEnabled:R,schwarmUi:k,setSchwarmUi:I,schwarmMaterialOptions:E,controlPerfMonitor:F,transientRuntimeMonitor:L,updateSchwarmSource:B,schwarmMonitor:O,liveMasteringEnabled:T,setLiveMasteringEnabled:_,liveMasteringStrength:G,setLiveMasteringStrength:j,liveMasteringGlue:N,setLiveMasteringGlue:W,liveMasteringAir:V,setLiveMasteringAir:U,liveMasterMonitor:H}){const [rackOpen,setRackOpen]=P.useState(false);const enabledCount=[e,l,x,w,T].filter(Boolean).length;
return u.jsxs("section",{className:"xen-effects-rack","aria-label":"Parallel effects",children:[
 u.jsxs("button",{type:"button",className:"xen-effects-rack-toggle",onClick:()=>setRackOpen(open=>!open),"aria-expanded":rackOpen,"aria-controls":"xen-effects-rack-content",children:[
  u.jsxs("span",{className:"xen-effects-rack-label",children:[u.jsx("span",{className:"xen-effects-rack-icon",children:"◈"}),u.jsxs("span",{children:[u.jsx("strong",{children:"Effects"}),u.jsx("small",{children:"Collective Memory · Spiral · Enter Hold · Swarm · Live Mastering"})]})]}),
  u.jsxs("span",{className:"xen-effects-rack-state",children:[u.jsxs("span",{className:"xen-effects-active-badge",children:[enabledCount," / 5 aktiv"]}),u.jsx("span",{className:"xen-effects-chevron",children:rackOpen?"▴":"▾"})]})
 ]}),
 rackOpen&&u.jsx("div",{id:"xen-effects-rack-content",className:"xen-effects-rack-content",children:u.jsxs("div",{className:"grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-3",children:[u.jsxs("div",{className:"xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",children:[u.jsx("h3",{className:"text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",children:"Collective Memory · Harmonic"}),u.jsxs("div",{className:"grid grid-cols-2 gap-2 items-end",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:e,onChange:q=>t(q.target.checked)}),"Effect Device Enabled"]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Memory Window:",n.toFixed(1),"s"]}),u.jsx(__XenRange,{type:"range",min:"2",max:"16",step:"0.5",value:n,onChange:q=>r(parseFloat(q.target.value)),className:"w-full cursor-pointer"})]})]}),u.jsx("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2",children:[["drone","Drone"],["particles","Particles"],["waves","Wave Starter"],["myzel","Mycelium"]].map(([q,K])=>{const Y=a[q];return u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/50 p-2 flex flex-col gap-2",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:Y.enabled,onChange:J=>o(q,{enabled:J.target.checked})}),K]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-[11px] text-neutral-500 mb-1",children:["Send ",(Y.send*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1.2",step:"0.01",value:Y.send,onChange:J=>o(q,{send:parseFloat(J.target.value)}),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-[11px] text-neutral-500 mb-1",children:["Wet ",(Y.wet*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:Y.wet,onChange:J=>o(q,{wet:parseFloat(J.target.value)}),className:"w-full cursor-pointer"})]})]},q)})}),u.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-neutral-500",children:[u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Energy ",u.jsxs("span",{className:"text-neutral-300",children:[((i?.energy??0)*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Brightness",u.jsxs("span",{className:"text-neutral-300",children:[((i?.brightness??0)*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Root ",u.jsx("span",{className:"text-neutral-300",children:i?s(i.harmonicRootHz):"—"})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Tension",u.jsxs("span",{className:"text-neutral-300",children:[((i?.intervalTension??0)*100).toFixed(0),"%"]})]})]}),u.jsx("div",{className:"text-xs text-neutral-500",children:"The device listens to the full mix, builds a harmonic memory over several seconds, and feeds Drone, Particles, Wave Starter and Mycelium back into the music bus as separate sends. Larger windows = slower memory; smaller windows = more reactive."})]}),u.jsxs("div",{className:"xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",children:[u.jsx("h3",{className:"text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",children:"Psychedelic Spiral · Parallel Device"}),u.jsxs("div",{className:"grid grid-cols-2 gap-2 items-end",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:l,onChange:q=>c(q.target.checked)}),"Spiral Device Enabled"]}),u.jsx("div",{className:"text-[11px] text-neutral-500",children:"Integrated carefully: not as a master effect, but as a coherent parallel space on the Space bus. Keyboard and grid controls remain untouched."})]}),u.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Drive ",(d.drive*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:d.drive,onChange:q=>p(K=>({...K,drive:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Color ",(d.color*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:d.color,onChange:q=>p(K=>({...K,color:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Motion ",(d.motion*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:d.motion,onChange:q=>p(K=>({...K,motion:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Feedback ",(d.feedback*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:d.feedback,onChange:q=>p(K=>({...K,feedback:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Bloom ",(d.bloom*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:d.bloom,onChange:q=>p(K=>({...K,bloom:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Mix ",(d.mix*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0.4",max:"1",step:"0.01",value:d.mix,onChange:q=>p(K=>({...K,mix:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Breite ",(d.stereoWidth*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:d.stereoWidth,onChange:q=>p(K=>({...K,stereoWidth:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Follow ",(f*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:f,onChange:q=>b(parseFloat(q.target.value)),className:"w-full cursor-pointer"})]})]}),u.jsx("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2",children:[["drone","Drone"],["particles","Particles"],["waves","Wave Starter"],["myzel","Mycelium"]].map(([q,K])=>{const Y=d[q];return u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/50 p-2 flex flex-col gap-2",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:Y.enabled,onChange:J=>g(q,{enabled:J.target.checked})}),K]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-[11px] text-neutral-500 mb-1",children:["Send ",(Y.send*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:Y.send,onChange:J=>g(q,{send:parseFloat(J.target.value)}),className:"w-full cursor-pointer"})]})]},q)})}),u.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-neutral-500",children:[u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Drive ",u.jsxs("span",{className:"text-neutral-300",children:[(y.drive*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Motion ",u.jsxs("span",{className:"text-neutral-300",children:[(y.motion*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Bloom ",u.jsxs("span",{className:"text-neutral-300",children:[(y.bloom*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Breite ",u.jsxs("span",{className:"text-neutral-300",children:[(y.width*100).toFixed(0),"%"]})]})]}),u.jsx("div",{className:"text-xs text-neutral-500",children:"The Spiral device sits as a modular parallel stage on the Space bus. Depending on send levels, it collects Drone, Particles, Wave Starter and Mycelium and therefore remains coherent with Room III instead of coloring everything with the same global master wash."})]}),u.jsxs("div",{className:"xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",children:[u.jsx("h3",{className:"text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",children:"Enter Hold · Psy Pulse Phaser"}),u.jsxs("div",{className:"flex items-center justify-between gap-3",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:x,onChange:q=>A(q.target.checked)}),"Device Enabled"]}),u.jsxs("div",{className:"text-xs text-neutral-500",children:["only applies while",u.jsx("span",{className:"text-neutral-300",children:"Enter"})," is held"]})]}),u.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-3 gap-3",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Depth ",(M.depth*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.depth,onChange:q=>v(K=>({...K,depth:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Color ",(M.color*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.color,onChange:q=>v(K=>({...K,color:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Flicker ",(M.flicker*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.flicker,onChange:q=>v(K=>({...K,flicker:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Mix ",(M.mix*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.mix,onChange:q=>v(K=>({...K,mix:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Bass Motion ",(M.bassMotion*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.bassMotion,onChange:q=>v(K=>({...K,bassMotion:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Output ",(M.outputGain*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0.3",max:"1.4",step:"0.01",value:M.outputGain,onChange:q=>v(K=>({...K,outputGain:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-1 md:grid-cols-2 gap-3",children:[u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/50 p-3",children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Wave Send ",(M.waveSend*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.waveSend,onChange:q=>v(K=>({...K,waveSend:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/50 p-3",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300 mb-1",children:[u.jsx("input",{type:"checkbox",checked:M.bassLink,onChange:q=>v(K=>({...K,bassLink:q.target.checked}))}),"Include Bass"]}),u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Bass Send ",(M.bassSend*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:M.bassSend,onChange:q=>v(K=>({...K,bassSend:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]})]}),u.jsx("div",{className:"text-xs text-neutral-500",children:"Enter remains the normal ring-wave trigger. While the key is held, Wave Starter receives a tempo-synced Psy Pulse Phaser; the bass can optionally join in with a darker, less hectic variant."})]}),u.jsxs("div",{className:"xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",children:[u.jsx("h3",{className:"text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",children:"Swarm Interpreter · Particle Body Reader"}),u.jsxs("div",{className:"grid grid-cols-2 gap-2 items-end",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:w,onChange:q=>R(q.target.checked)}),"Swarm Interpreter Enabled"]}),u.jsx("div",{className:"text-[11px] text-neutral-500",children:"Runs only when enabled sources actually have send level. Particle state is read; audio remains patchable as a modular parallel stage."})]}),u.jsxs("div",{className:"grid grid-cols-3 gap-2",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Amount ",(k.amount*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:k.amount,onChange:q=>I(K=>({...K,amount:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Interpretation ",(k.interpretiveBias*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:k.interpretiveBias,onChange:q=>I(K=>({...K,interpretiveBias:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Sensitivity ",(k.sensitivity*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:k.sensitivity,onChange:q=>I(K=>({...K,sensitivity:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-4 gap-2",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Memory ",k.memorySeconds.toFixed(1),"s"]}),u.jsx(__XenRange,{type:"range",min:"0.6",max:"4",step:"0.1",value:k.memorySeconds,onChange:q=>I(K=>({...K,memorySeconds:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Density ",(k.densityBias*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:k.densityBias,onChange:q=>I(K=>({...K,densityBias:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Weave ",(k.weave*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:k.weave,onChange:q=>I(K=>({...K,weave:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Update ",Math.round(k.updateMs),"ms"]}),u.jsx(__XenRange,{type:"range",min:"80",max:"260",step:"10",value:k.updateMs,onChange:q=>I(K=>({...K,updateMs:parseFloat(q.target.value)})),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-2 gap-2 items-end",children:[u.jsxs("div",{className:"grid grid-cols-2 gap-2",children:[u.jsxs("div",{children:[u.jsx("label",{className:"block text-xs text-neutral-400 mb-1",children:"Material"}),u.jsx("select",{value:k.material,onChange:q=>I(K=>({...K,material:q.target.value})),className:"w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",children:E.map(q=>u.jsx("option",{value:q.value,children:q.label},q.value))})]}),u.jsxs("div",{children:[u.jsx("label",{className:"block text-xs text-neutral-400 mb-1",children:"Pitch diversity"}),u.jsxs("select",{value:k.pitchEntropyMode??"chromatic12",onChange:q=>I(K=>({...K,pitchEntropyMode:q.target.value})),className:"w-full bg-neutral-950 border border-neutral-700 p-1 text-sm text-neutral-300",children:[u.jsx("option",{value:"chromatic12",children:"Classic 12"}),u.jsx("option",{value:"microtonal",children:"Microtonal"})]})]})]}),u.jsx(Tie,{initialControlPerfMonitor:F,initialTransientRuntimeMonitor:L})]}),u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/40 p-2",children:[u.jsx("div",{className:"mb-2 text-[10px] uppercase tracking-widest text-neutral-500",children:"Swarm Sources"}),u.jsx("div",{className:"grid grid-cols-2 gap-2",children:[["drone","Drone"],["particles","Particles"],["waves","Wave Starter"],["myzel","Mycelium"]].map(([q,K])=>{const Y=k[q];return u.jsxs("div",{className:"rounded border border-neutral-800 bg-neutral-950/50 p-2",children:[u.jsxs("label",{className:"mb-1 flex items-center gap-2 text-xs text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:Y.enabled,onChange:J=>B(q,{enabled:J.target.checked})}),u.jsx("span",{children:K}),u.jsxs("span",{className:"ml-auto text-[10px] text-neutral-500",children:[(Y.send*100).toFixed(0),"%"]})]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:Y.send,onChange:J=>B(q,{send:parseFloat(J.target.value)}),className:"w-full cursor-pointer"})]},q)})})]}),u.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] text-neutral-500",children:[u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Cohesion",u.jsxs("span",{className:"text-neutral-300",children:[((O?.descriptors.cohesion??0)*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Turbulence ",u.jsxs("span",{className:"text-neutral-300",children:[((O?.descriptors.turbulence??0)*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Crystal ",u.jsxs("span",{className:"text-neutral-300",children:[((O?.descriptors.crystallization??0)*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Pressure ",u.jsxs("span",{className:"text-neutral-300",children:[((O?.descriptors.pressure??0)*100).toFixed(0),"%"]})]})]}),u.jsx("div",{className:"text-xs text-neutral-500",children:"The Swarm Interpreter reads agent and particle states, not just the audio signal. This keeps the interpretation coupled to movement, density and recurrence. It can also be disabled as its own parallel stage and restrained through the update interval."})]}),u.jsxs("div",{className:"xen-effects-device bg-neutral-900/50 p-4 border border-neutral-800 flex flex-col gap-3",children:[u.jsx("h3",{className:"text-[10px] text-neutral-500 uppercase tracking-widest mb-1 border-b border-neutral-800 pb-1",children:"Live Mastering · Bus Glue"}),u.jsxs("div",{className:"grid grid-cols-2 gap-2 items-end",children:[u.jsxs("label",{className:"flex items-center gap-2 cursor-pointer text-sm text-neutral-300",children:[u.jsx("input",{type:"checkbox",checked:T,onChange:q=>_(q.target.checked)}),"Live Mastering Enabled"]}),u.jsx("div",{className:"text-[11px] text-neutral-500",children:"Adopted carefully: the bus concept is useful, but here it is a conservative insert between submix buses and the output stage so routing and keyboard control remain stable."})]}),u.jsxs("div",{className:"grid grid-cols-3 gap-2",children:[u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Balance ",(G*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:G,onChange:q=>j(parseFloat(q.target.value)),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Glue ",(N*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:N,onChange:q=>W(parseFloat(q.target.value)),className:"w-full cursor-pointer"})]}),u.jsxs("div",{children:[u.jsxs("label",{className:"block text-xs text-neutral-400 mb-1",children:["Air ",(V*100).toFixed(0),"%"]}),u.jsx(__XenRange,{type:"range",min:"0",max:"1",step:"0.01",value:V,onChange:q=>U(parseFloat(q.target.value)),className:"w-full cursor-pointer"})]})]}),u.jsxs("div",{className:"grid grid-cols-2 md:grid-cols-5 gap-2 text-[11px] text-neutral-500",children:[u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Main ",u.jsxs("span",{className:"text-neutral-300",children:[(H.main*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Drone ",u.jsxs("span",{className:"text-neutral-300",children:[(H.drone*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Rhythm ",u.jsxs("span",{className:"text-neutral-300",children:[(H.rhythm*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Space ",u.jsxs("span",{className:"text-neutral-300",children:[(H.space*100).toFixed(0),"%"]})]}),u.jsxs("div",{className:"border border-neutral-800 bg-neutral-950/40 px-2 py-1",children:["Trim ",u.jsxs("span",{className:"text-neutral-300",children:[(H.trim*100).toFixed(0),"%"]})]})]}),u.jsx("div",{className:"text-xs text-neutral-500",children:"Drone, Rhythm and Space run through separate submix paths, are gently balanced there, and only then feed the clip/limiter stage. Drums remain separate for stem recording; keyboard and window controls are untouched."})]})]})})]})}const Z6=[16,24,27,32,64],sT=24;Array.from({length:sT},()=>1);function Bie(){return{gestures:{wellenstart:{},klaviatur:{}},immediateHitCount:0,loopPulseCount:0,repeatAbsorbedCount:0,releaseCount:0,skippedCatchupCount:0,patternMutedPulseCount:0}}function eG(e){return Z6.includes(e)}function M4(e,t,n=sT){const r=Number.isFinite(e)?Math.round(e):n;if(eG(r))return r;const a=Number.isFinite(t)?Math.round(t):r;return Math.max(1,Math.min(256,a))}function l0(e,t){const n=Math.max(1,Math.min(256,Math.round(t))),r=Array.isArray(e)?e:[];return Array.from({length:n},(a,o)=>r[o]===0?0:1)}function tG(e,t,n){const r=l0(e,t);if(r.length<=0)return!0;const a=(Math.round(n)%r.length+r.length)%r.length;return r[a]!==0}function nG(e){const t=Math.max(30,Math.min(320,Number.isFinite(e.bpm)?e.bpm:108)),n=Math.max(1,Math.min(256,Math.round(e.segmentsPerBar)));return 24e4*Math.max(.125,Math.min(16,Number.isFinite(e.referenceBars??NaN)?Number(e.referenceBars):1))/t/n}const lT=e=>e.trim()||"unknown-hold-key",Ux=(e,t)=>e||t?"sustain-extend":"normal",Kx=(e,t)=>e||t?"apostrophe-safe-extend":"none";function rG(e,t,n){t&&(e.sustainExtendLatched=!0,e.sustainExtendSinceMs===null&&(e.sustainExtendSinceMs=n))}/* THUNDER-Q01: quantize only each new hold-gesture ATTACK, never its internal pattern.
 * Both lanes use the same AudioContext-origin lattice. A future boundary provides
 * a short scheduling lead; release before the boundary must cancel the gesture. */
function __xenThunderQ01AttackAtMs({enabled,nowMs,ctx,bpm,segmentsPerBar,referenceBars}){
 if(enabled!==true||!Number.isFinite(nowMs)||!ctx||ctx.state!=='running'||!Number.isFinite(ctx.currentTime))return null;
 const stepMs=nG({bpm,segmentsPerBar,referenceBars}),stepSec=stepMs/1000;
 if(!(stepSec>0))return null;
 const audioNow=ctx.currentTime,leadSec=.028;
 const slot=Math.ceil((audioNow+leadSec-1e-9)/stepSec);
 return nowMs+(slot*stepSec-audioNow)*1000;
}
function Die(e){const t=lT(e.keyId),n=e.state.gestures[e.lane],r=n[t],a=Number.isFinite(e.targetHz??NaN)?e.targetHz:r?.targetHz??null,o=e.sustainExtendActive===!0;if(r?.active){rG(r,o,e.nowMs);const s=r.sustainExtendLatched||o;return r.lastUpdatedAtMs=e.nowMs,r.segmentsPerBar=e.segmentsPerBar,r.intervalMs=e.intervalMs,r.referenceBars=e.referenceBars,r.targetHz=a,r.sustainExtendActive=s,r.articulation=Ux(o,r.sustainExtendLatched),r.extendPolicy=Kx(o,r.sustainExtendLatched),r.visualUpdateCount+=1,r}const lastStart=(e.state.lastStartByLane??(e.state.lastStartByLane={wellenstart:{},klaviatur:{}}))[e.lane];
  const previous=lastStart[t],quantized=Number.isFinite(e.quantizedAttackAtMs);
  const started=quantized?Math.max(e.quantizedAttackAtMs,Number.isFinite(previous)?previous+.01:-Infinity):Number.isFinite(previous)?Math.max(e.nowMs,previous+.01):e.nowMs;
  lastStart[t]=started;
  const i={lane:e.lane,keyId:t,active:!0,startedAtMs:started,lastUpdatedAtMs:e.nowMs,lastPulseAtMs:e.nowMs,nextPulseAtMs:quantized?started:e.nowMs+e.intervalMs,quantizedAttackPending:quantized,segmentsPerBar:e.segmentsPerBar,intervalMs:e.intervalMs,referenceBars:e.referenceBars,targetHz:a,sustainExtendActive:o,sustainExtendLatched:o,sustainExtendSinceMs:o?e.nowMs:null,articulation:Ux(o,o),extendPolicy:Kx(o,o),pulseCount:0,visualUpdateCount:1,repeatUpdateCount:0};return n[t]=i,i}function w4(e){const t=nG({bpm:e.bpm,segmentsPerBar:e.segmentsPerBar,referenceBars:e.referenceBars}),n=Math.max(1,Math.min(256,Math.round(e.segmentsPerBar))),r=lT(e.keyId);if(!Number.isFinite(e.nowMs)||!Number.isFinite(t))return{allowImmediateAudio:!1,visualRipple:!0,intervalMs:t,referenceBars:Math.max(.125,Math.min(16,Number.isFinite(e.referenceBars??NaN)?Number(e.referenceBars):1)),segmentsPerBar:n,lane:e.lane,keyId:r,targetHz:Number.isFinite(e.targetHz??NaN)?e.targetHz:null,sustainExtendActive:e.sustainExtendActive===!0,articulation:Ux(e.sustainExtendActive),extendPolicy:Kx(e.sustainExtendActive),reason:"gesture-invalid-clock"};const a=!!e.state.gestures[e.lane][r]?.active,o=Die({state:e.state,lane:e.lane,keyId:r,nowMs:e.nowMs,segmentsPerBar:n,intervalMs:t,referenceBars:Math.max(.125,Math.min(16,Number.isFinite(e.referenceBars??NaN)?Number(e.referenceBars):1)),targetHz:e.targetHz,sustainExtendActive:e.sustainExtendActive,quantizedAttackAtMs:e.quantizedAttackAtMs});if(e.deferFirstPulse&&!a&&!o.quantizedAttackPending){o.quantizedAttackPending=true;o.pulseCount=0;o.nextPulseAtMs=o.startedAtMs}
 return e.isRepeat&&a?(o.repeatUpdateCount+=1,e.state.repeatAbsorbedCount+=1,{allowImmediateAudio:!1,visualRipple:!0,intervalMs:t,referenceBars:o.referenceBars,segmentsPerBar:n,lane:e.lane,keyId:r,targetHz:o.targetHz,sustainExtendActive:o.sustainExtendActive,articulation:o.articulation,extendPolicy:o.extendPolicy,reason:"gesture-loop-owned-repeat"}):o.quantizedAttackPending&&!a?{
 allowImmediateAudio:false,visualRipple:true,intervalMs:t,referenceBars:o.referenceBars,segmentsPerBar:n,
 lane:e.lane,keyId:r,targetHz:o.targetHz,sustainExtendActive:o.sustainExtendActive,
 articulation:o.articulation,extendPolicy:o.extendPolicy,reason:"gesture-quantized-attack-pending"
 }:(o.lastPulseAtMs=e.nowMs,o.nextPulseAtMs=e.nowMs+t,o.pulseCount+=1,tG(e.activeSteps,n,0)?(e.state.immediateHitCount+=1,{allowImmediateAudio:!0,visualRipple:!0,intervalMs:t,referenceBars:o.referenceBars,segmentsPerBar:n,lane:e.lane,keyId:r,targetHz:o.targetHz,sustainExtendActive:o.sustainExtendActive,articulation:o.articulation,extendPolicy:o.extendPolicy,reason:a?"gesture-retarget-immediate-hit":"gesture-start-immediate-hit"}):(e.state.patternMutedPulseCount+=1,{allowImmediateAudio:!1,visualRipple:!0,intervalMs:t,referenceBars:o.referenceBars,segmentsPerBar:n,lane:e.lane,keyId:r,targetHz:o.targetHz,sustainExtendActive:o.sustainExtendActive,articulation:o.articulation,extendPolicy:o.extendPolicy,reason:"gesture-pattern-muted-step"}))}const __XenSampleClock04=(()=>{
 const sessions=new Map();let sequence=0;
 const key=(lane,code,epoch)=>lane+':'+code+':'+epoch;
 function get(ctx,lane,code,epoch){const id=key(lane,code,epoch);let s=sessions.get(id);if(!s||s.ctx!==ctx){s={ctx,lane,code,epoch,generation:1,ended:false,items:new Set()};sessions.set(id,s)}return s;}
 function live(t){return !!(t&&!t.cancelled&&!t.owner.ended&&t.generation===t.owner.generation&&t.ctx.state==='running');}
 function reserve(ctx,lane,code,epoch,atSec){const s=get(ctx,lane,code,epoch);for(const t of s.items)if(t.atSec+2<ctx.currentTime)s.items.delete(t);const t={ctx,atSec,owner:s,generation:s.generation,cancelled:s.ended,stop:null,id:++sequence};if(!t.cancelled)s.items.add(t);return t;}
 function attach(t,stop){if(!t)return false;t.stop=stop;if(!live(t)){try{stop()}catch{}return false}return true;}
 function finish(t){if(!t)return;const s=t.owner;s.items.delete(t);if(s.ended&&s.items.size===0)sessions.delete(key(s.lane,s.code,s.epoch));}
 function cancelKey(ctx,lane,code,epoch,terminal=true){const s=sessions.get(key(lane,code,epoch));if(!s||s.ctx!==ctx)return;const now=ctx.currentTime;s.generation++;s.ended=terminal;for(const t of [...s.items])if(t.atSec>now+.003||!t.stop){t.cancelled=true;try{t.stop?.()}catch{}s.items.delete(t)}if(terminal&&s.items.size===0)sessions.delete(key(lane,code,epoch));}
 function stopAll(ctx){for(const s of [...sessions.values()])if(s.ctx===ctx)cancelKey(ctx,s.lane,s.code,s.epoch,true);}
 const pooled=new WeakMap();
 function admitShared(t,start,end,allocate){
  if(!live(t)||!(end>start&&Number.isFinite(start)&&Number.isFinite(end)))return null;
  const ctx=t.ctx;let slots=pooled.get(ctx);if(!slots){slots=new Set();pooled.set(ctx,slots)}
  let slot=null;
  for(const candidate of slots){
   if(candidate.items.size>0&&[...candidate.items].every(item=>item.end<=start+1e-7||end<=item.start+1e-7)){slot=candidate;break}
  }
  if(!slot){const native=allocate();if(!native)return null;slot={native,items:new Set()};slots.add(slot)}
  const item={start,end,released:false};slot.items.add(item);
  return {...slot.native,release(){
   if(item.released)return;item.released=true;slot.items.delete(item);
   if(!slot.items.size){slots.delete(slot);slot.native.release?.()}
  }};
 }
 function stats(){return{sessions:sessions.size,pending:[...sessions.values()].reduce((n,s)=>n+s.items.size,0)};}
 return Object.freeze({reserve,attach,finish,live,cancelKey,stopAll,stats,admitShared});
})();
function Nie(e){
 if(!Number.isFinite(e.nowMs))return[];
 const limit=Math.max(1,Math.min(12,Math.round(e.maxPulses))),out=[];
 for(const lane of ["wellenstart","klaviatur"]){
  const gestures=e.state.gestures[lane];
  const laneSegments=Math.max(1,Math.min(256,Math.round(e.segmentsByLane[lane]??sT)));
  const laneBars=Math.max(.125,Math.min(16,Number.isFinite(e.referenceBarsByLane?.[lane]??NaN)?Number(e.referenceBarsByLane?.[lane]):1));
  const laneInterval=nG({bpm:e.bpm,segmentsPerBar:laneSegments,referenceBars:laneBars});
  for(const gesture of Object.values(gestures)){
   if(!gesture.active)continue;
   // THUNDER-HPP01: a Hold Pattern Plan gesture carries its own frozen pattern (resolved at attack).
   const ov=gesture.hpp,segments=ov?ov.slots:laneSegments,bars=ov?ov.bars:laneBars;
   const interval=ov?nG({bpm:e.bpm,segmentsPerBar:segments,referenceBars:bars}):laneInterval;
   const steps=ov?ov.steps:e.activeStepsByLane?.[lane],micro=ov?ov.micro:e.microByLane?.[lane],vols=ov?ov.volumes:e.volumesByLane?.[lane];
   const expressive=ov?gesture.hpm02Expressive===true:e.expressiveByLane?.[lane];
   gesture.segmentsPerBar=segments;gesture.intervalMs=interval;gesture.referenceBars=bars;
   const sustain=e.sustainExtendActive===true;
   rG(gesture,sustain,e.nowMs);
   gesture.sustainExtendActive=gesture.sustainExtendLatched||sustain;
   gesture.articulation=Ux(sustain,gesture.sustainExtendLatched);
   gesture.extendPolicy=Kx(sustain,gesture.sustainExtendLatched);
   if(!(e.sampleLanes?.[lane]===true&&e.sampleAudioCtx?.state==='running'&&!gesture.sustainExtendActive)&&gesture.sampleClock04Signature!==undefined){
    __XenSampleClock04.cancelKey(gesture.sampleClock04Ctx,lane,gesture.keyId,gesture.startedAtMs,true);
    delete gesture.sampleClock04Signature;
    gesture.pulseCount=Math.max(0,Math.floor((e.nowMs-gesture.startedAtMs)/interval));
    gesture.nextPulseAtMs=gesture.startedAtMs+(gesture.pulseCount+1)*interval;
   }
   if(e.sampleLanes?.[lane]===true&&e.sampleAudioCtx?.state==='running'&&!gesture.sustainExtendActive){
    const ctx=e.sampleAudioCtx;gesture.sampleClock04Ctx=ctx;
    const signature=(e.sampleSignatures?.[lane]??'')+(ov?'|'+ov.signature:'')+'|'+gesture.targetHz,horizon=Math.max(400,Math.min(650,Number(e.sampleLookaheadMs)||550));
    if(gesture.sampleClock04Signature!==signature){
     if(gesture.sampleClock04Signature!==undefined)__XenSampleClock04.cancelKey(ctx,lane,gesture.keyId,gesture.startedAtMs,false);
     gesture.sampleClock04Signature=signature;
     gesture.pulseCount=gesture.quantizedAttackPending?0:Math.max(1,Math.floor((e.nowMs-gesture.startedAtMs+.001)/interval)+1);
     gesture.nextPulseAtMs=gesture.startedAtMs+gesture.pulseCount*interval;
    }
    let planned=0;
    while(gesture.nextPulseAtMs-interval*.45<=e.nowMs+horizon&&planned<32&&out.length<96){
     const pulseIndex=gesture.pulseCount++,wasPending=pulseIndex===0&&gesture.quantizedAttackPending;let due=__xenHoldSlotDueMs(gesture.startedAtMs,pulseIndex,interval,micro);
     if(pulseIndex===0&&gesture.quantizedAttackPending)gesture.quantizedAttackPending=false;
     gesture.nextPulseAtMs+=interval;planned++;
     if(due<e.nowMs+8){if(wasPending&&due>=e.nowMs-70)due=e.nowMs+14;else{e.state.skippedCatchupCount++;continue}}
     const active=tG(steps,segments,pulseIndex);
     if(!active||__xenHoldSlotGain(vols,pulseIndex)===0){e.state.patternMutedPulseCount++;continue}
     out.push({lane,keyId:gesture.keyId,targetHz:gesture.targetHz,intervalMs:interval,segmentsPerBar:segments,referenceBars:bars,pulseIndex,sustainExtendActive:false,articulation:gesture.articulation,extendPolicy:gesture.extendPolicy,reason:'sample-audio-timeline-lookahead',sampleClock04:true,dueAtMs:due,slotGain:__xenHoldSlotGain(vols,pulseIndex)});
     e.state.loopPulseCount++;
    }
    continue;
   }
   if(!Number.isFinite(gesture.nextPulseAtMs)){gesture.nextPulseAtMs=e.nowMs+interval;continue}
   if(expressive){
    // Schedule each dynamic gesture with its own epoch and phase. Never create
    // early first attacks; future pulses are deferred and key-up checks the owner.
    const horizon=Math.max(300,Math.min(580,Number(e.sampleLookaheadMs)||550));
    let planned=0;
    while(gesture.nextPulseAtMs-interval*.45<=e.nowMs+horizon&&planned<32&&out.length<96){
     const index=gesture.pulseCount++,wasPending=index===0&&gesture.quantizedAttackPending;let due=__xenHoldSlotDueMs(gesture.startedAtMs,index,interval,micro);
     gesture.nextPulseAtMs+=interval;planned++;
     if(due<e.nowMs+6){if(wasPending&&due>=e.nowMs-70)due=e.nowMs+12;else{e.state.skippedCatchupCount++;continue}}
     if(!tG(steps,segments,index)||__xenHoldSlotGain(vols,index)===0){e.state.patternMutedPulseCount++;continue}
     if(index===0&&gesture.quantizedAttackPending)gesture.quantizedAttackPending=false;
     out.push({lane,keyId:gesture.keyId,targetHz:gesture.targetHz,intervalMs:interval,segmentsPerBar:segments,referenceBars:bars,pulseIndex:index,
      sustainExtendActive:gesture.sustainExtendActive,articulation:gesture.articulation,extendPolicy:gesture.extendPolicy,
      reason:'dynamic-slot-ahead',expressive:true,dueAtMs:due,slotGain:__xenHoldSlotGain(vols,index)});
     e.state.loopPulseCount++;
    }
    continue;
   }
   if(e.nowMs+.5<gesture.nextPulseAtMs)continue;
   // Keep musical phase anchored to the original start, not the latest RAF time.
   // If more than one step elapsed, discard stale steps, preserving pattern index.
   const late=Math.max(0,e.nowMs-gesture.nextPulseAtMs);
   const skipped=Math.floor(late/interval);
   if(skipped){gesture.pulseCount+=skipped;e.state.skippedCatchupCount+=skipped}
   const pulseIndex=gesture.pulseCount++;
   if(gesture.quantizedAttackPending)gesture.quantizedAttackPending=false;
   gesture.nextPulseAtMs+=(skipped+1)*interval;
   if(out.length>=limit){e.state.skippedCatchupCount++;continue}
   gesture.lastPulseAtMs=e.nowMs;
   const __c20cActive=tG(steps,segments,pulseIndex);
   globalThis.__XenC20C?.pulse({lane,keyId:gesture.keyId,epoch:gesture.startedAtMs,pulseIndex,
      active:__c20cActive,dueMs:gesture.nextPulseAtMs-(skipped+1)*interval,
      observedMs:e.nowMs,intervalMs:interval,segments,targetHz:gesture.targetHz});
   if(__c20cActive){
    out.push({lane,keyId:gesture.keyId,targetHz:gesture.targetHz,intervalMs:interval,segmentsPerBar:segments,referenceBars:bars,pulseIndex,sustainExtendActive:gesture.sustainExtendActive,articulation:gesture.articulation,extendPolicy:gesture.extendPolicy,reason:"gesture-loop-segment-pulse"});
    e.state.loopPulseCount++;
   }else {e.state.patternMutedPulseCount++;if(typeof __XenNodalSurfaces!=="undefined")__XenNodalSurfaces.muteFallbackHold?.(lane==="klaviatur"?"keyboard":"wave",gesture.keyId);}
  }
 }
 return out;
}
