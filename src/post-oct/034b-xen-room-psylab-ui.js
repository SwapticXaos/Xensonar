/**
 * Psy Lab Room — Scoped Styles, Mandala Visualizer, Playfield & Room UI
 *
 * Part 2 of js-020c-xen-room-psylab (continues 034-xen-room-psylab.js).
 */
const CSS=`
.xpl{color:#e9e4ff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;padding:14px 16px 28px;max-width:1500px;margin:0 auto}
.xpl-head{position:relative;display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px 24px;padding:2px 0 13px;margin:0 0 12px;border-bottom:1px solid #2e244d}
.xpl-head::after{content:'';position:absolute;left:0;bottom:-1px;width:min(380px,58%);height:1px;background:linear-gradient(90deg,rgba(240,171,252,.72),rgba(126,238,255,.35) 55%,transparent);pointer-events:none}
.xpl-brand{display:block;min-width:0;flex:1 1 380px}
.xpl-title-row{display:flex;align-items:center;gap:11px;margin-top:4px;min-width:0}
.xpl-emblem{width:38px;height:38px;flex:0 0 38px;display:block;transform:translateY(-2px);filter:drop-shadow(0 0 13px rgba(240,171,252,.28))}
.xpl-head-copy{min-width:0}
.xpl-eyebrow{font-family:ui-sans-serif,system-ui,sans-serif;font-size:10px;font-weight:500;letter-spacing:.24em;text-transform:uppercase;color:#d9a8f5;line-height:1.2}
.xpl h2{font-family:Georgia,"Iowan Old Style","Palatino Linotype","Times New Roman",serif;font-size:clamp(24px,2.1vw,29px);font-weight:400;letter-spacing:-.025em;line-height:1.08;margin:0;color:#f6f1ff;text-wrap:balance;text-shadow:0 1px 20px rgba(216,180,254,.18)}
.xpl-sub{font-family:ui-sans-serif,system-ui,sans-serif;color:#aba2d1;font-size:12px;margin:4px 0 0;max-width:74ch;line-height:1.45}
.xpl-head-meta{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-variant-numeric:tabular-nums;color:#9f96c4;white-space:nowrap}
.xpl-head-meta b{font-weight:500;color:#e9e4ff}
.xpl-head-meta .sep{color:#5e5288}
@media(max-width:820px){.xpl-head{align-items:flex-start}.xpl-head-meta{justify-content:flex-start}.xpl-emblem{width:32px;height:32px;flex-basis:32px}}
.xpl-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
.xpl button,.xpl select,.xpl input[type=text],.xpl input[type=number]{background:#120d24;color:#efe9ff;border:1px solid #4b3d7a;border-radius:6px;padding:6px 10px;font:inherit;min-height:30px}
.xpl button{cursor:pointer}.xpl button:hover:not(:disabled){background:#22184a;border-color:#8f7bff}.xpl button:disabled{opacity:.45;cursor:default}
.xpl button[aria-pressed=true]{background:#3b1d5e;border-color:#ff7ad9;color:#ffd6f3}
.xpl :focus-visible{outline:2px solid #5ef2ff;outline-offset:2px}
.xpl-main{display:grid;grid-template-columns:minmax(320px,1.15fr) minmax(320px,1fr);gap:14px;align-items:start}
.xpl.xpl-large{max-width:1900px}
.xpl-large .xpl-main{grid-template-columns:minmax(0,1fr)}
.xpl-large .xpl-pad{width:min(100%,calc(82vh*1.8966));margin:0 auto}
.xpl-large .xpl-panels{grid-template-columns:repeat(auto-fill,minmax(280px,1fr))}
@media(max-width:980px){.xpl-main{grid-template-columns:minmax(0,1fr)}}
.xpl-pad{position:relative;border:1px solid #4b3d7a;border-radius:10px;overflow:hidden;background:#05030c;touch-action:none;aspect-ratio:1100/580;min-height:220px}
.xpl-pad canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.xpl-pad canvas.xpl-scope{opacity:.3;pointer-events:none}
.xpl-pad-hint{position:absolute;left:150px;bottom:8px;right:10px;color:#b9b0e0;font-size:10px;pointer-events:none;text-shadow:0 0 6px #000}
.xpl-readout{position:absolute;right:10px;top:8px;color:#ffe9a8;font-size:11px;pointer-events:none;text-shadow:0 0 6px #000;text-align:right}
.xpl-gridbox{margin-top:10px;border:1px solid #33285c;border-radius:8px;padding:8px 10px;background:rgba(18,13,36,.6)}
.xpl-gridbox .xen-gridctl{font-size:11px;color:#cfc6f2}
.xpl-gridbox .xen-gridctl button{border-color:#4b3d7a!important}
.xpl-gridbox .xen-gridctl-note{color:#ff9aa8}
.xpl-gridsub{margin-top:6px;color:#9f96c4;font-size:10px;line-height:1.45}
.xpl-metro{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 10px;padding:6px 8px;border:1px solid #33285c;border-radius:8px;background:rgba(18,13,36,.5)}
.xpl-metro label{color:#cfc6f2;font-size:11px;display:flex;align-items:center;gap:5px}
.xpl-beat{width:11px;height:11px;border-radius:50%;background:#2a2150;display:inline-block;transition:background .08s,box-shadow .08s}
.xpl-beat.on{background:#ffd166;box-shadow:0 0 8px #ffd166}.xpl-beat.hi{background:#ff7ad9;box-shadow:0 0 10px #ff7ad9}
.xpl-note{color:#9f96c4;font-size:10px;line-height:1.45}
.xpl-panels{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px}
.xpl-panel{border:1px solid #33285c;border-radius:8px;padding:9px 10px 10px;background:linear-gradient(160deg,rgba(40,22,78,.55),rgba(10,8,24,.75))}
.xpl-panel.is-collapsed{padding:7px 10px}
.xpl-panel.is-locked{border-color:#7c5b2b}
.xpl-panel-head{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0 0 2px}
.xpl-panel.is-collapsed .xpl-panel-head{margin-bottom:0}
.xpl .xpl-panel-toggle{display:inline-flex;align-items:center;gap:5px;flex:1 1 auto;min-width:0;text-align:left;background:none!important;border:none!important;padding:0!important;min-height:20px!important;font-size:11px;letter-spacing:.16em;color:#ffd166;font-weight:700}
.xpl .xpl-panel-toggle:hover{color:#fff!important}
.xpl-panel-dot{width:7px;height:7px;border-radius:50%;background:#ffd166;box-shadow:0 0 7px #ffd166;flex:0 0 auto}
.xpl-lock-btn{padding:2px 6px!important;min-height:22px!important;font-size:10px!important;border-color:#3e3268!important;color:#a79bc9!important}
.xpl-lock-btn[aria-pressed=true]{background:#4a3517!important;border-color:#f59e0b!important;color:#fde68a!important}
.xpl-panel h3{margin:0 0 2px;font-size:11px;letter-spacing:.2em;color:#ffd166}
.xpl-panel p{margin:4px 0 7px;color:#8f86b4;font-size:10px;line-height:1.4}
.xpl-morph{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 10px;padding:7px 10px;border:1px solid #44527a;border-radius:8px;background:rgba(16,22,48,.65)}
.xpl-morph label{color:#cfc6f2;font-size:11px;display:inline-flex;align-items:center;gap:5px}
.xpl-morph input[type=range]{width:170px;accent-color:#5ef2ff;cursor:pointer}
.xpl-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;align-items:center;margin-top:5px}
.xpl-row label{color:#cfc6f2;font-size:11px}
.xpl-val{color:#5ef2ff;font-size:11px;cursor:text;background:none!important;border:none!important;padding:0!important;min-height:0!important;text-align:right}
.xpl-row input[type=range]{grid-column:1/-1;width:100%;accent-color:#b28dff;cursor:pointer;margin:0}
.xpl-status{min-height:16px;color:#b9f5c8;font-size:11px;margin-top:8px}
.xpl-keys{color:#9f96c4;font-size:10px;margin-top:8px;line-height:1.5}
.xpl-modal-back{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(5,3,14,.76);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.xpl-modal{position:relative;width:min(460px,100%);border:1px solid #443570;border-radius:12px;background:linear-gradient(168deg,rgba(24,16,48,.98),rgba(10,7,22,.99));box-shadow:0 24px 64px rgba(0,0,0,.68),0 0 0 1px rgba(240,171,252,.08) inset;color:#e9e4ff;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;overflow:hidden}
.xpl-modal::before{content:'';position:absolute;left:0;right:0;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(240,171,252,.8) 28%,rgba(126,238,255,.55) 72%,transparent);pointer-events:none}
.xpl-modal-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px 13px;border-bottom:1px solid #2b2149}
.xpl-modal-brand{display:flex;align-items:center;gap:11px;min-width:0}
.xpl-modal-emblem{width:28px;height:28px;flex:0 0 28px;display:block;filter:drop-shadow(0 0 10px rgba(240,171,252,.22))}
.xpl-modal-eyebrow{font-family:ui-sans-serif,system-ui,sans-serif;font-size:9.5px;font-weight:500;letter-spacing:.22em;text-transform:uppercase;color:#d9a8f5;line-height:1.2}
.xpl-modal-title{font-family:Georgia,"Iowan Old Style","Palatino Linotype","Times New Roman",serif;font-size:21px;font-weight:400;letter-spacing:-.02em;line-height:1.12;margin:2px 0 0;color:#f6f1ff}
.xpl-modal-close{background:transparent;color:#aba2d1;border:1px solid #3a2e62;border-radius:6px;width:28px;height:28px;display:inline-flex;align-items:center;justify-content:center;font-size:16px;line-height:1;cursor:pointer;padding:0}
.xpl-modal-close:hover{background:#22184a;border-color:#8f7bff;color:#fff}
.xpl-modal-body{padding:16px 18px;display:flex;flex-direction:column;gap:12px}
.xpl-modal-desc{font-family:ui-sans-serif,system-ui,sans-serif;color:#b8afd9;font-size:12px;line-height:1.5;margin:0}
.xpl-modal-field{display:flex;flex-direction:column;gap:6px}
.xpl-modal-field span{font-family:ui-sans-serif,system-ui,sans-serif;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#cfc6f2}
.xpl-modal-input{width:100%;box-sizing:border-box;background:#0c081a;color:#f6f1ff;border:1px solid #524287;border-radius:7px;padding:9px 11px;font:13px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;outline:none}
.xpl-modal-input:focus{border-color:#7eeeff;box-shadow:0 0 0 2px rgba(94,242,255,.16)}
.xpl-modal-check{display:flex;align-items:flex-start;gap:8px;padding:9px 0;border-top:1px solid #261d42;border-bottom:1px solid #261d42;font-family:ui-sans-serif,system-ui,sans-serif;font-size:12px;color:#cfc6f2;cursor:pointer}
.xpl-modal-check input{margin-top:2px;accent-color:#d9a8f5}
.xpl-modal-check small{display:block;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#9f96c4;margin-top:2px}
.xpl-modal-warn{padding:8px 10px;border-radius:6px;border:1px solid rgba(255,209,102,.38);background:rgba(255,209,102,.08);color:#ffe29a;font-family:ui-sans-serif,system-ui,sans-serif;font-size:11.5px;line-height:1.45}
.xpl-modal-saved{display:flex;flex-direction:column;gap:6px}
.xpl-modal-saved-label{font-family:ui-sans-serif,system-ui,sans-serif;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#9f96c4}
.xpl-modal-saved-list{display:flex;flex-wrap:wrap;gap:6px;max-height:92px;overflow-y:auto}
.xpl-modal-saved-btn{background:#140e29;color:#d8cff7;border:1px solid #3a2e62;border-radius:5px;padding:4px 8px;font:11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;cursor:pointer}
.xpl-modal-saved-btn:hover,.xpl-modal-saved-btn.is-match{background:#251a4e;border-color:#d9a8f5;color:#fff}
.xpl-modal-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:13px 18px 16px;border-top:1px solid #2b2149;background:rgba(7,4,16,.45)}
.xpl-modal-btn{background:#140e29;color:#e9e4ff;border:1px solid #4b3d7a;border-radius:7px;padding:7px 14px;font:12px/1.2 ui-sans-serif,system-ui,sans-serif;font-weight:500;cursor:pointer;min-height:33px}
.xpl-modal-btn:hover:not(:disabled){background:#24194c;border-color:#8f7bff}
.xpl-modal-btn:disabled{opacity:.42;cursor:default}
.xpl-modal-btn.is-primary{background:linear-gradient(180deg,#5b2d86,#3d1d61);border-color:#d9a8f5;color:#fff;box-shadow:0 0 18px rgba(217,168,245,.18)}
.xpl-modal-btn.is-primary:hover:not(:disabled){background:linear-gradient(180deg,#6e38a1,#4b2476);border-color:#f0abfc}
.xpl-modal-btn.is-danger{background:linear-gradient(180deg,#691f3d,#471329);border-color:#e06c96;color:#ffe4ee}
.xpl-modal-btn.is-danger:hover:not(:disabled){background:linear-gradient(180deg,#80264a,#5a1934);border-color:#ff94b9}
.xpl-modal-btn.is-subtle{margin-right:auto;background:transparent;border-color:#35295b;color:#aba2d1}
.xpl-modal-btn.is-subtle:hover{background:#1c143a;color:#e9e4ff}
.xpl-modal :focus-visible{outline:2px solid #5ef2ff;outline-offset:2px}
`;
function useStyle(){P.useEffect(()=>{if(document.getElementById('xen-psylab-style'))return;const s=document.createElement('style');s.id='xen-psylab-style';s.textContent=CSS;document.head.appendChild(s)},[])}

/* One slider = one tiny component. Moving it writes to the engine and to the patch object, never to room state. */
function PsySlider({p,patchRef,engine,onTouched,onEditParam}){
 const[index, ,label]=p;const[value,setValue]=P.useState(()=>patchRef.current.params[index]);
 const apply=v=>{v=clamp(v,p[3],p[4]);patchRef.current.params[index]=v;engine.setParam(index,v);setValue(v);onTouched()};
 const id='xpl-p-'+p[1];
 return u.jsxs('div',{className:'xpl-row',children:[u.jsx('label',{htmlFor:id,children:label}),
  u.jsx('button',{type:'button',className:'xpl-val',title:'Click to type an exact value. Double-click the slider to reset.',onClick:()=>onEditParam(p,value,apply),children:fmt(p,value)}),
  u.jsx('input',{id,type:'range',min:0,max:1000,step:1,value:Math.round(toUnit(p,value)*1000),'data-psy-param':p[1],'aria-valuetext':fmt(p,value),
   onChange:e=>apply(fromUnit(p,Number(e.target.value)/1000)),onDoubleClick:()=>apply(p[5])})]})}


/* ---------- the mandala: full resolution, own canvas behind the pad ---------- */
/* Kaleidoscope (up to twelve arms, each mirrored) of two things at once: the stereo scope figure (left against right channel) and a ring of
   petals from the spectrum (log-spaced bins, loud partials grow outwards). Strokes fade out slowly (destination-out) so moving sound leaves a trail.
   It draws only into its own canvas, never into the pad. It belongs to this room: a host that plays the engine without a picture creates no analysers. */
const TAU=Math.PI*2;
/* Hairlines (lineWidth exactly 1) take the browser's fast path: about 25 times cheaper than a 1.1 px stroke in software-drawn canvases, and plain
   "source-over" is about 6 times cheaper than additive blending there. So the picture is made of one hairline path per colour band, not of dozens of strokes.
   Quality levels: the picture may lose frames, the sound never. The draw loop watches its own frame rate and steps down when the machine cannot keep
   about 40 frames per second while something sounds, and back up when there is plenty of room. */
const MANDALA_LEVELS=[{arms:4,step:16,petals:24,every:2},{arms:6,step:8,petals:48,every:1},{arms:6,step:4,petals:72,every:1},{arms:12,step:4,petals:96,every:1}];
const BANDS=3;
let fadeFrames=0;/* frames of fading after the last sound: about 70 frames leave nothing visible */
function faded(/** @type {CanvasRenderingContext2D} */ sg){if(++fadeFrames<70)return false;fadeFrames=0;sg.setTransform(1,0,0,1,0,0);sg.globalCompositeOperation='source-over';sg.clearRect(0,0,sg.canvas.width,sg.canvas.height);return true}
function paintMandala(/** @type {CanvasRenderingContext2D} */ sg,st,bufL,bufR,spec,peak,pitchHue){
 const W=sg.canvas.width,H=sg.canvas.height,lv=MANDALA_LEVELS[st.level];
 st.tick=(st.tick+1)%lv.every;if(st.tick!==0)return peak>.001; // skipped frame: keep what is on the canvas
 sg.setTransform(1,0,0,1,0,0);sg.globalCompositeOperation='destination-out';sg.fillStyle='rgba(0,0,0,'+((peak>.001?.2:.09)*lv.every)+')';sg.fillRect(0,0,W,H);
 if(!(peak>.001))return false;
 fadeFrames=0;
 const cx=W/2,cy=H/2,rad=Math.min(W,H)*.45,gain=rad*.62/Math.max(.2,peak*1.1),arms=lv.arms,step=lv.step,P=lv.petals,n=bufL.length,bins=spec.length,loud=st.loud+=(Math.min(1,peak*2.4+.15)-st.loud)*.1;
 st.hue=(st.hue+.9*lv.every)%360;const hue=(pitchHue+st.hue)%360,wedge=TAU/(arms*2);
 sg.globalCompositeOperation='source-over';sg.lineWidth=1;sg.lineJoin='miter';
 // petal heights: spectrum on a log-like axis, interpolated between bins and smoothed over time, so the ring flows instead of jittering
 const sm=st.petal;for(let j=0;j<=P;j++){const pos=1+Math.pow(j/P,1.7)*(bins*.62),i0=pos|0,fr=pos-i0,v=(spec[i0]*(1-fr)+spec[Math.min(bins-1,i0+1)]*fr)/255;sm[j]+=(v-sm[j])*.18}
 for(let band=0;band<BANDS;band++){
  const fig=new Path2D(),pet=new Path2D();
  for(let k=band;k<arms;k+=BANDS){
   const a0=k*TAU/arms+st.hue*.004;
   for(let mir=0;mir<2;mir++){const m=mir?-1:1;
    // the stereo figure: left against right channel, rotated and mirrored by hand (so that one path holds every arm)
    {const cs=Math.cos(a0),sn=Math.sin(a0);for(let i=0;i<n;i+=step){const x=bufL[i]*gain,y=bufR[i]*gain*m,px=cx+x*cs-y*sn,py=cy+x*sn+y*cs;if(i)fig.lineTo(px,py);else fig.moveTo(px,py)}}
    // the petals: one wedge of the spectrum ring, loud partials grow outwards
    for(let j=0;j<=P;j++){const r=rad*(.72+sm[j]*.17*loud),a=a0+m*(j/P*wedge),px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;if(j)pet.lineTo(px,py);else pet.moveTo(px,py)}
   }}
  const h=(hue+band*120)%360;
  sg.strokeStyle='hsla('+h+',92%,64%,.62)';sg.stroke(fig);
  sg.strokeStyle='hsla('+((h+45)%360)+',96%,72%,.5)';sg.stroke(pet);
 }
 return true}
/* frame-rate watcher: called once per drawn frame while the mandala is active */
function watchMandala(st,dtMs,now){
 st.dt+=(dtMs-st.dt)*.08;
 const since=now-st.changed;
 if(st.dt>27&&st.level>0&&since>1200){st.level--;st.changed=now;if(now-st.upAt<8000)st.holdUp=now+30000;if(st.el)st.el.dataset.quality=st.level}
 else if(st.dt<17.5&&st.level<MANDALA_LEVELS.length-1&&since>4000&&now>st.holdUp){st.level++;st.changed=now;st.upAt=now;if(st.el)st.el.dataset.quality=st.level}}

/* ---------- the pad: the Main Room's own pitch space ---------- */
/* Same canvas size (1100 x 580), same frequency range (gj) and the same grid layer as the Live Room. 'live': pitch runs up the page, the blue
   triangles sit at the left edge, the horizontal axis is intensity. 'piano': pitch runs left (low) to right (high), triangles on top, vertical axis is
   intensity. In piano view the layer is drawn through a 90 degree transform, so it is still the very same drawing code. */
const PAD_W=1100,PAD_H=580,SCOPE_W=1100,SCOPE_H=580;
/* orient: 'live' = pitch runs up the page, 'piano' = along the page. flip turns the direction of the pitch axis round (live: low on top, piano: high on the left).
   The view and the direction only change the picture and the pointer: the keys never depend on them. */
/** Pad geometry of the last canvas size. @type {{ key: string; geo: any }} */
const __xenPsyPadGeoCache={key:'',geo:null};
function padGeometry(orient,flip,log){const{min,max}=gj(),key=orient+'|'+(flip?1:0)+'|'+(log?1:0)+'|'+min+'|'+max;
 if(__xenPsyPadGeoCache.key===key&&__xenPsyPadGeoCache.geo)return __xenPsyPadGeoCache.geo;
 const piano=orient==='piano',ext=piano?PAD_W:PAD_H,len=piano?PAD_H:PAD_W,span=max-min,lspan=Math.log(max/min);
 // t: 0 at the low end of the range, 1 at the high end. Linear = the Main Room's own scale (higher intervals are wider). Logarithmic = every octave is the same width.
 // default direction: high end at y = 0 (top of the page / right end of the piano view)
 const geo={piano,flip:!!flip,log:!!log,ext,len,min,max,
  yOf:f=>{const t=log?Math.log(Math.max(f,min*.01)/min)/lspan:(f-min)/span,y=(flip?t:1-t)*ext;return y<0?0:y>ext?ext:y},
  freqOf:y=>{const c=y<0?0:y>ext?ext:y,t=flip?c/ext:1-c/ext;return log?min*Math.pow(max/min,t):min+t*span}};
 __xenPsyPadGeoCache.key=key;__xenPsyPadGeoCache.geo=geo;return geo}
/* pointer (client) to the layer's own coordinates */
function padLocal(/** @type {HTMLElement} */ canvas,/** @type {Xen.ClientPoint} */ e,geo,rect){const r=rect||canvas.getBoundingClientRect(),sx=(e.clientX-r.left)/Math.max(1,r.width)*PAD_W,sy=(e.clientY-r.top)/Math.max(1,r.height)*PAD_H;
 return geo.piano?{x:sy,y:PAD_W-sx}:{x:sx,y:sy}}
/* ball target: the nearest un-muted grid line when "Snap" (lockCursorToGrid) is on, else the free pitch */
function padTarget(p,geo,rows,y){if(p&&p.lockCursorToGrid&&rows.length){let best=null,bd=Infinity;for(const row of rows){if(!Number.isFinite(row.freq)||(p.cursorSnapAll!==true&&(row.manualMuted||row.modeMuted)))continue;const d=Math.abs(geo.yOf(row.freq)-y);if(d<bd){bd=d;best=row}}if(best)return{y:geo.yOf(best.freq),freq:best.freq}}
 return{y,freq:geo.freqOf(y)}}
/* intensity from the free axis: 'live' left to right, 'piano' bottom to top */
const padIntensity=(geo,x)=>clamp(geo.piano?1-x/geo.len:x/geo.len,0,1);

/* this room has no loops or slots on the letter keys: all three rows are pitch keys (32 positions), so the highlighted key window of the grid layer is the 32-key one */
const keyWindowViews=new WeakMap();
function keyWindowView(p){let v=keyWindowViews.get(p);if(!v){v=Object.create(p,{resonanceHotkeyMode:{value:'keyboard-extension',enumerable:true}});keyWindowViews.set(p,v)}return v}

/* One grid step up or down from a pitch, with the Live Room's own function (arrow keys with "Snap"): muted steps are skipped, the range ends are kept. */
function stepGridHz(p,hz,dir){return Qa(uZ(Zs(hz),dir,p.gridBase,p.gridTuning,__xenSnapMutedSteps(p),p.manualGridStepOffsets))}
/* Which key plays which grid line, written at the right end of the line (the Live Room's key window: 20 or, with the third row, 32 keys). Cached until the grid, the window or the view changes. */
const KEYCAPS_FIRST=['1','2','3','4','5','6','7','8','9','0','Q','W','E','R','T','Z','U','I','O','P'];
function keyLabelLines(p,geo,windowOffset,mirror){
 const caps=KEYCAPS_FIRST.concat(__XenKeyboardLayout.keycaps()),n=caps.length,out=[];
 for(let k=0;k<n;k++){const idx=mirror?n-1-k:k,hz=wF(p.gridBase,p.gridTuning,windowOffset,idx,p.manualGridMutedSteps,p.manualGridStepOffsets);if(hz===null||!Number.isFinite(hz)||hz<=0)continue;out.push({y:geo.yOf(hz),hz,cap:caps[k]})}
 out.sort((a,b)=>a.y-b.y);const kept=[];let lastY=-99;for(const e of out){if(e.y-lastY<9.5)continue;kept.push(e);lastY=e.y}
 return kept}
const __xenPsyKeyStripCache=new WeakMap();
/** @param {CanvasRenderingContext2D} g */
function paintKeyLabels(g,geo,lines,sig,scale){
 if(!lines.length)return;
 if(typeof document!=='undefined'&&typeof document.createElement==='function'&&sig){
  const stripW=44,stripH=geo.ext,sc=Math.max(1,scale||1);
  const pw=Math.ceil(stripW*sc),ph=Math.ceil(stripH*sc),key=sig+'|'+pw+'|'+ph;
  let cache=__xenPsyKeyStripCache.get(g);
  if(!cache){const cv=document.createElement('canvas');cache={cv,ctx:cv.getContext('2d'),key:''};__xenPsyKeyStripCache.set(g,cache)}
  if(cache.ctx){
   if(cache.key!==key){
    if(cache.cv.width!==pw||cache.cv.height!==ph){cache.cv.width=pw;cache.cv.height=ph}
    const /** @type {CanvasRenderingContext2D} */ c=cache.ctx;c.setTransform(sc,0,0,sc,0,0);c.clearRect(0,0,stripW,stripH);
    c.font='9px monospace';c.textAlign='right';c.fillStyle='rgba(215,195,255,.62)';
    for(const e of lines)c.fillText(e.cap,stripW-5,e.y-3);
    cache.key=key;
   }
   g.drawImage(cache.cv,geo.len-stripW,0,stripW,stripH);
   return;
  }
 }
 g.save();g.font='9px monospace';g.textAlign='right';g.fillStyle='rgba(215,195,255,.62)';for(const e of lines)g.fillText(e.cap,geo.len-5,e.y-3);g.restore()
}
const useGrid=()=>{P.useSyncExternalStore(__NodalBallGrid.subscribe,__NodalBallGrid.snapshot,__NodalBallGrid.snapshot);return __NodalBallGrid.params()};

function XenPsyLabRoom(){
 useStyle();
 const gridParams=useGrid(),keyboardLayout=P.useSyncExternalStore(__XenKeyboardLayout.subscribe,__XenKeyboardLayout.getSnapshot,__XenKeyboardLayout.getSnapshot);
 const initial=P.useMemo(()=>loadStore()||{working:{...sanitizePatch(FACTORY[0]),id:'working'},user:[],hold:false,snap:true,bounceSec:8,orient:'live',flip:false,mirror:false,large:false,log:false,edges:true,oct:0,metro:{...METRO_DEFAULT},collapsed:{}},[]);
 const patchRef=P.useRef(initial.working),engineRef=P.useRef(null),metroRef=P.useRef(null);if(!engineRef.current)engineRef.current=new PsyEngine();if(!metroRef.current)metroRef.current=new Metronome();
 const engine=engineRef.current,metro=metroRef.current;
 const[user,setUser]=P.useState(initial.user),[selected,setSelected]=P.useState(''),[epoch,setEpoch]=P.useState(0);
 const[hold,setHold]=P.useState(initial.hold),[bounceSec,setBounceSec]=P.useState(initial.bounceSec),[orient,setOrient]=P.useState(initial.orient),[oct,setOct]=P.useState(initial.oct),[flip,setFlip]=P.useState(initial.flip),[mirror,setMirror]=P.useState(initial.mirror),[large,setLarge]=P.useState(initial.large),[logAxis,setLogAxis]=P.useState(initial.log),[edges,setEdges]=P.useState(initial.edges);
 const[metroOn,setMetroOn]=P.useState(false),[metroCfg,setMetroCfg]=P.useState(initial.metro);
 const[status,setStatus]=P.useState(''),[busy,setBusy]=P.useState(false),[mutate,setMutate]=P.useState(.25);
 const[collapsed,setCollapsed]=P.useState(()=>sanitizeCollapsed(initial.collapsed));
 const[locked,setLocked]=P.useState(()=>({}));
 const[morphOpen,setMorphOpen]=P.useState(false),[morphA,setMorphA]=P.useState(FACTORY[0].id),[morphB,setMorphB]=P.useState(FACTORY[8]?.id||FACTORY[1].id),[morphAmt,setMorphAmt]=P.useState(0);
 const[dialog,setDialog]=P.useState(null);
 const modalOpenRef=P.useRef(false);modalOpenRef.current=!!dialog;
 const modalInputRef=P.useRef(/** @type {HTMLInputElement | null} */ (null));
 P.useEffect(()=>{if(!dialog)return;
  if(dialog.kind==='save'||dialog.kind==='param'){const el=modalInputRef.current;if(el){el.focus();el.select()}}
  const onKey=(/** @type {Xen.KeyInput} */ e)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setDialog(null)}};
  window.addEventListener('keydown',onKey,true);return()=>window.removeEventListener('keydown',onKey,true)},[dialog?.kind,dialog?.openedAt]);
 const undoRef=P.useRef([]),[undoCount,setUndoCount]=P.useState(0),morphSnapshotRef=P.useRef(null);
 const live=P.useRef({hold,user,bounceSec,orient,flip,mirror,large,log:logAxis,edges,oct,metro:metroCfg,collapsed});live.current={hold,user,bounceSec,orient,flip,mirror,large,log:logAxis,edges,oct,metro:metroCfg,collapsed};
 const padRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),canvasRef=P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),scopeRef=P.useRef(/** @type {HTMLCanvasElement | null} */ (null)),readoutRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),rootRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),beatRef=P.useRef(/** @type {HTMLSpanElement | null} */ (null));
 const held=P.useRef(new Map()),latched=P.useRef(new Map()),notesHz=P.useRef(new Map()),arrow=P.useRef({up:false,down:false,left:false,right:false,id:null}),intensity=P.useRef(.5),keyLines=P.useRef(/** @type {{ sig: string; lines: { y: number; hz: number; cap: string }[] }} */ ({sig:'',lines:[]})),saveTimer=P.useRef(0),noteSeq=P.useRef(100),tapTimes=P.useRef([]);
 const focus=P.useRef({x:PAD_W*.5,y:PAD_H*.5,inside:false}),ball=P.useRef({cursorX:PAD_W*.5,cursorY:PAD_H*.5,freq:0});
 const gridRef=P.useRef(null);gridRef.current=gridParams;

 const snapshot=()=>{const l=live.current;return{working:{...patchRef.current,id:'working'},user:l.user,hold:l.hold,snap:true,bounceSec:l.bounceSec,orient:l.orient,flip:l.flip,mirror:l.mirror,large:l.large,log:l.log,edges:l.edges,oct:l.oct,metro:l.metro,collapsed:l.collapsed}};
 const persist=P.useCallback(()=>{clearTimeout(saveTimer.current);saveTimer.current=setTimeout(()=>saveStore(snapshot()),600)},[]);
 const flush=P.useCallback(()=>{clearTimeout(saveTimer.current);saveStore(snapshot())},[]);
 P.useEffect(()=>{persist()},[hold,user,bounceSec,orient,flip,mirror,large,logAxis,edges,oct,metroCfg,collapsed,persist]);
 /* the crystal resonators follow the Main Room grid (and the octave shift) */
 P.useEffect(()=>{engine.setRes(gridResonators(gridParams,oct))},[gridParams,oct,engine]);
 P.useEffect(()=>{engine.setAll(patchRef.current.params);const onHide=()=>flush();window.addEventListener('pagehide',onHide);
  return()=>{window.removeEventListener('pagehide',onHide);flush();engine.dispose();metro.onBeat=null;metro.stop()}},[engine,metro,flush]);

 /* metronome: its own clock, its own output, never recorded */
 P.useEffect(()=>{metro.bpm=metroCfg.bpm;metro.beats=metroCfg.beats;metro.setVolume(metroCfg.vol)},[metroCfg,metro]);
 P.useEffect(()=>{metro.onBeat=hi=>{const el=/** @type {HTMLElement & { __off?: number }} */ (beatRef.current);if(!el)return;el.className='xpl-beat '+(hi?'hi':'on');clearTimeout(el.__off);el.__off=setTimeout(()=>{if(el)el.className='xpl-beat'},90)};
  if(metroOn)void metro.start().catch(e=>{setMetroOn(false);setStatus('Metronome: '+String(e?.message||e))});else metro.stop();return()=>{metro.onBeat=null}},[metroOn,metro]);
 const setMetro=patch=>setMetroCfg(c=>sanitizeMetro({...c,...patch}));
 const tapTempo=()=>{const now=performance.now(),t=tapTimes.current;if(t.length&&now-t[t.length-1]>2000)t.length=0;t.push(now);if(t.length>6)t.shift();
  if(t.length>=2){const bpm=60000/((t[t.length-1]-t[0])/(t.length-1));setMetro({bpm:Math.round(bpm*10)/10})}};
 const useLiveTempo=()=>{const bpm=__xenMultitrackBridge.current?.getLiveBpm?.();if(bpm>0){setMetro({bpm:Math.round(bpm*10)/10});setStatus('Metronome tempo taken from the Live Room: '+Math.round(bpm*10)/10+' BPM.')}else setStatus('The Live Room has no tempo yet.')};

 const release=P.useCallback(id=>{notesHz.current.delete(id);engine.noteOff(id)},[engine]);
 const panic=P.useCallback(()=>{held.current.clear();latched.current.clear();notesHz.current.clear();arrow.current.up=arrow.current.down=arrow.current.left=arrow.current.right=false;engine.allOff();setStatus('All notes off.')},[engine]);
 /* A note started by key or pad. With Hold on it keeps sounding until it is played again or Hold is switched off. */
 const start=P.useCallback((source,hz,vel)=>{const l=live.current;
  if(l.hold){const key=Math.round(1200*Math.log2(hz));const old=latched.current.get(key);if(old!==undefined){latched.current.delete(key);release(old);return null}
   const id=++noteSeq.current;latched.current.set(key,id);notesHz.current.set(id,hz/Math.pow(2,l.oct));engine.noteOn(id,hz,vel);return null}
  /* KEY-ORPHAN-01: a source that is still held means its release (keyup / pointerup) never arrived. The old note ends here; overwriting the entry left it
     sounding with no handle left (only leaving the room freed it). The same key pressed again is therefore always a way to silence it. */
  const prev=held.current.get(source);if(prev!==undefined){held.current.delete(source);release(prev)}
  const id=++noteSeq.current;held.current.set(source,id);notesHz.current.set(id,hz/Math.pow(2,l.oct));engine.noteOn(id,hz,vel);return id},[engine,release]);
 const stop=P.useCallback(source=>{const id=held.current.get(source);if(id===undefined)return;held.current.delete(source);release(id)},[release]);
 P.useEffect(()=>{if(!hold&&latched.current.size){for(const id of latched.current.values())release(id);latched.current.clear()}},[hold,release]);

 /* pad: pointer. The blue triangles work exactly like in the Live Room (click = mute/unmute, drag = fine tune, right click = new base). */
 const fmtReadout=(hz,extra='')=>{const p=gridRef.current,base=p?.gridBase||440;if(!(hz>0))return'';const ct=1200*Math.log2(hz/base);let rTxt='';if(p){const per=vF(p.gridTuning)||1200,f=((ct%per)+per)%per,near=f>per-1.5?0:f;if(near<1.5)rTxt=' · 1/1';else if(p.gridTuning==='ji'){const hit=fc.find(x=>Math.abs(x.cents-near)<=1.5);if(hit&&hit.label!=='Root')rTxt=' · '+hit.label}else{const sr=hc(p.gridTuning)?.stepRatios;if(sr){let best=null,bd=1.5;for(const[k,v]of Object.entries(sr)){const d=Math.abs(Number(k)-near);if(d<=bd){bd=d;best=v}}if(best)rTxt=' · '+best}}}return hz.toFixed(2)+' Hz'+rTxt+' · '+(ct>=0?'+':'')+ct.toFixed(0)+' ct'+extra};
 const handle=P.useRef(null),setMacro=P.useCallback(v=>{patchRef.current.params[37]=0;engine.setParam(37,v)},[engine]);
 P.useEffect(()=>{const canvas=canvasRef.current;if(!canvas)return;
  let cachedRect=null;const clearRect=()=>{cachedRect=null};const getRect=()=>cachedRect||(cachedRect=canvas.getBoundingClientRect());
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(clearRect):null;if(canvas instanceof Element)ro?.observe(canvas);
  window.addEventListener('resize',clearRect);window.addEventListener('scroll',clearRect,{capture:true,passive:true});
  const show=(hz,label)=>{if(readoutRef.current)readoutRef.current.textContent=fmtReadout(hz,label||'')};
  const down=(/** @type {Xen.PointerInput} */ e)=>{if(e.button!==0)return;e.preventDefault();/** @type {HTMLElement | null} */ (document.activeElement)?.blur?.();try{canvas.setPointerCapture(e.pointerId)}catch{};const p=liveGridParams();if(!p)return;
   cachedRect=canvas.getBoundingClientRect();
   const geo=padGeometry(live.current.orient,live.current.flip,live.current.log),pt=padLocal(canvas,e,geo,cachedRect),rows=__NodalBallGrid.rows(),hit=__XenGridHandles.hit(rows,geo.yOf,pt.x,pt.y);
   if(hit){handle.current={step:hit.stepIndex,startY:pt.y,base:p.manualGridStepOffsets?.[hit.stepIndex]??0,moved:false,pointer:e.pointerId};__XenGridHandles.beginDrag(hit);return}
   focus.current={x:pt.x,y:pt.y,inside:true};
   const tg=padTarget(p,geo,rows,pt.y),hz=tg.freq*Math.pow(2,live.current.oct);intensity.current=padIntensity(geo,pt.x);setMacro(intensity.current);start('pad:'+e.pointerId,hz,.9);show(hz)};
  const move=e=>{const p=liveGridParams(),geo=padGeometry(live.current.orient,live.current.flip,live.current.log),pt=padLocal(canvas,e,geo,getRect()),rows=__NodalBallGrid.rows();
   const h=handle.current;
   if(h&&h.pointer===e.pointerId){if(!h.moved&&Math.abs(pt.y-h.startY)<2)return;h.moved=true;__NodalBallGrid.setOffset(h.step,__XenGridHandles.dragOffset(h.base,h.startY,pt.y));return}
   focus.current={x:pt.x,y:pt.y,inside:true};
   canvas.style.cursor=__XenGridHandles.near(rows,geo.yOf,pt.x,pt.y)?(geo.piano?'ew-resize':'ns-resize'):'crosshair';
   const id=held.current.get('pad:'+e.pointerId);if(id===undefined||!p)return;
   const tg=padTarget(p,geo,rows,pt.y),hz=tg.freq*Math.pow(2,live.current.oct);engine.bend(id,hz);notesHz.current.set(id,tg.freq);intensity.current=padIntensity(geo,pt.x);setMacro(intensity.current);show(hz)};
  const up=e=>{const h=handle.current;if(h&&h.pointer===e.pointerId){handle.current=null;__XenGridHandles.endDrag();if(!h.moved)__NodalBallGrid.toggleMute(h.step)}stop('pad:'+e.pointerId)};
  const leave=()=>{focus.current.inside=false};
  const menu=(/** @type {Xen.MouseInput} */ e)=>{e.preventDefault();const geo=padGeometry(live.current.orient,live.current.flip,live.current.log),pt=padLocal(canvas,e,geo,getRect()),hit=__XenGridHandles.hit(__NodalBallGrid.rows(),geo.yOf,pt.x,pt.y);
   if(hit){const ref=__xenMainRootFromGridLine(hit),p=liveGridParams();if(ref!==null&&p&&Math.abs(ref-p.gridBase)>1e-7){__NodalBallGrid.update({gridBase:ref});setStatus('Grid base set to '+ref.toFixed(2)+' Hz.')}}};
  canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('pointerleave',leave);canvas.addEventListener('contextmenu',menu);
  return()=>{ro?.disconnect();window.removeEventListener('resize',clearRect);window.removeEventListener('scroll',clearRect,true);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('pointerleave',leave);canvas.removeEventListener('contextmenu',menu)}},[engine,setMacro,start,stop]);

 /* keyboard: the Live Room's own keys, with the third row on by default ("keyboard extension"): 1-0, Q-P and A-# play 32 grid steps, one key after the other
    (the third row follows the DE / EN keyboard layout of the Main Room). , ; . : switch the grid system, AltGr / right Ctrl the mode, [ and - shift the key window.
    Same guards as the Live Room: text fields keep their keys, a drop-down or a button never swallows a note. */
 P.useEffect(()=>{
  const inside=t=>t===document.body||!!rootRef.current?.contains(t);
  const announceGrid=()=>setTimeout(()=>{const q=__NodalBallGrid.params();if(q)setStatus('Grid: '+ti(j0,q.gridTuning)+' · '+ti(Ka(q.gridTuning),q.gridMode))},120);
  const goTo=(p,geo,newHz,code)=>{ // move the cursor to a pitch; a held pad note follows, else the arrow key sounds the new pitch while it is held
   const f=focus.current;f.y=geo.yOf(newHz);let bent=false;
   for(const[source,id]of held.current)if(source.startsWith('pad:')){engine.bend(id,newHz*Math.pow(2,live.current.oct));notesHz.current.set(id,newHz);bent=true}
   if(!bent)start('key:'+code,newHz*Math.pow(2,live.current.oct),.8);
   if(readoutRef.current)readoutRef.current.textContent=fmtReadout(newHz*Math.pow(2,live.current.oct))};
  const arrowDown=(/** @type {Xen.KeyInput} */ e)=>{const p=liveGridParams(),ar=arrow.current;if(!p)return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){ar[e.key==='ArrowLeft'?'left':'right']=true;return}
   const dir=e.key==='ArrowUp'?1:-1,geo=padGeometry(live.current.orient,live.current.flip,live.current.log);
   if(p.lockCursorToGrid){ // Snap: one grid step per press (the Live Room's own uZ), skipping muted steps
    if(e.repeat)return;const from=ball.current.freq||geo.freqOf(focus.current.y),to=stepGridHz(p,from,dir);if(to>0&&Number.isFinite(to))goTo(p,geo,to,e.code);return}
   // no Snap: the cursor glides while the key is held (moved in the draw loop)
   if(e.repeat)return;ar[dir>0?'up':'down']=true;start('key:'+e.code,geo.freqOf(focus.current.y)*Math.pow(2,live.current.oct),.8)};
  const down=(/** @type {Xen.KeyInput} */ e)=>{if(modalOpenRef.current||Qp(e.target)||!inside(e.target))return;
   // Arrow keys belong to the cursor, not to the page scroll (sliders and drop-downs that have the focus keep theirs)
   if(e.key.startsWith('Arrow')&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!(e.target?.matches?.('input[type=range],select'))){e.preventDefault();e.stopPropagation();arrowDown(e);return}
   const p=liveGridParams(),third=__xenThirdKeyboardRowIndex(e);
   // a key of the third row is a note first; only the other keys may switch the grid
   if(p&&third<0&&!e.metaKey&&pPe({event:e,params:__NodalBallGrid.params(),runWithAudio:fn=>fn(),changeGridTuning:__NodalBallGrid.changeTuning,setGridMode:__NodalBallGrid.changeMode,resetKeyboardWindow:__NodalBallGrid.resetWindow})){e.preventDefault();e.stopPropagation();announceGrid();return}
   if(e.ctrlKey||e.metaKey||e.altKey)return;
   if(e.code==='Escape'){e.preventDefault();panic();return}
   if(e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)setHold(h=>!h);return}
   if(dJ(e.code)){const d=mJ(e.code);if(d!==null){e.preventDefault();e.stopPropagation();__NodalBallGrid.shiftWindow(d)}return}
   let idx=third>=0?iw.length+third:AJ(e,HJ,VJ);if(idx<0||!p)return;e.preventDefault();e.stopPropagation();if(e.repeat)return;
   if(live.current.mirror)idx=yJ(idx,iw.length+12); // keys low → high instead of high → low (the Live Room's keyboard mirror): independent of the view
   const hz0=wF(p.gridBase,p.gridTuning,__NodalBallGrid.windowOffset(),idx,p.manualGridMutedSteps,p.manualGridStepOffsets);
   if(hz0===null||!Number.isFinite(hz0)||hz0<=0){if(readoutRef.current)readoutRef.current.textContent='muted step';return}
   const hz=hz0*Math.pow(2,live.current.oct);focus.current.y=padGeometry(live.current.orient,live.current.flip,live.current.log).yOf(hz0);start('key:'+e.code,hz,e.shiftKey?1:.8);if(readoutRef.current)readoutRef.current.textContent=fmtReadout(hz)};
  const up=(/** @type {Xen.KeyInput} */ e)=>{if(e.key.startsWith('Arrow')){const ar=arrow.current;ar[e.key==='ArrowUp'?'up':e.key==='ArrowDown'?'down':e.key==='ArrowLeft'?'left':'right']=false}stop('key:'+e.code)};
  const blur=()=>{for(const source of[...held.current.keys()])stop(source)};
  const hide=()=>{if(document.hidden)blur()};
  document.addEventListener('keydown',down,true);document.addEventListener('keyup',up,true);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',blur);
  return()=>{document.removeEventListener('keydown',down,true);document.removeEventListener('keyup',up,true);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',blur)}},[panic,start,stop]);

 /* drawing: the Live Room's grid layer (lines, green snapped line, blue triangles, cursor, ball) plus a scope figure behind it.
    Runs only while this room is mounted and the tab is visible. */
 P.useEffect(()=>{const canvas=canvasRef.current;if(!canvas)return;const g=/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));let raf=0,bufL=null,bufR=null,spec=null,last=performance.now(),sg=scopeRef.current?scopeRef.current.getContext('2d'):null,scopeBlank=true,scale=1,cachedW=canvas.clientWidth||PAD_W,lastReadout='';const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const cw=canvas.clientWidth;if(cw>0)cachedW=cw}):null;if(canvas instanceof Element)ro?.observe(canvas);const mandala={el:scopeRef.current,petal:new Float32Array(128),loud:.3,hue:0,level:MANDALA_LEVELS.length-2,tick:0,dt:16.7,changed:0,upAt:0,holdUp:0};
  const trk={s:{current:null},l:{current:0},c:{current:null},d:{current:0}},winRef={current:0},layer={ctx:g,state:ball.current,params:null,t:0,focusCursorRef:focus,getVisibleGridLines:()=>__NodalBallGrid.rows(),
   activeGridLineFreqRef:trk.s,activeGridLineSinceRef:trk.l,previousGridLineFreqRef:trk.c,previousGridLineAtRef:trk.d,keyboardWindowOffsetRef:winRef};
  const draw=now=>{raf=requestAnimationFrame(draw);if(document.hidden)return;const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
   const p=liveGridParams(),geo=padGeometry(live.current.orient,live.current.flip,live.current.log);
   // backing store: 1, 1.25 or 1.5 times the pad's own 1100 x 580 units, following the displayed size and the screen density (large view, high-density screens stay crisp)
   const want=Math.max(1,Math.min(1.5,Math.round((cachedW||PAD_W)*Math.min(2,window.devicePixelRatio||1)/PAD_W*4)/4)),bw=Math.round(PAD_W*want),bh=Math.round(PAD_H*want);
   if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;if(scopeRef.current){scopeRef.current.width=bw;scopeRef.current.height=bh;scopeBlank=true}scale=want}
   g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.clearRect(0,0,bw,bh);
   // mandala: its own canvas BEHIND the pad, full resolution, redrawn every frame while something sounds (fading trails), then left alone
   const /** @type {AnalyserNode} */ an=engine.anL;
   if(sg&&an){if(!bufL||bufL.length!==an.fftSize){bufL=new Float32Array(an.fftSize);bufR=new Float32Array(an.fftSize);spec=new Uint8Array(an.frequencyBinCount)}
    an.getFloatTimeDomainData(bufL);engine.anR.getFloatTimeDomainData(bufR);let peak=0;for(let i=0;i<bufL.length;i+=8){const a=Math.abs(bufL[i]),b=Math.abs(bufR[i]),m=a>b?a:b;if(m>peak)peak=m}
    // the colour follows the pitch of the ball: one turn per octave
    if(peak>.001||!scopeBlank){an.getByteFrequencyData(spec);const pitchHue=(Math.log2(Math.max(20,ball.current.freq||220))%1)*360;scopeBlank=!paintMandala(sg,mandala,bufL,bufR,spec,peak,pitchHue)&&faded(sg);if(peak>.001)watchMandala(mandala,dt*1000,now)}else mandala.dt=16.7}
   if(!p)return;
   // arrow keys without Snap: the cursor glides in pitch (up = higher, whatever the view), left / right move the intensity
   {const ar=arrow.current,f0=focus.current;
    if(ar.up||ar.down){const dir=(ar.up?1:0)-(ar.down?1:0);f0.y=Math.max(0,Math.min(geo.ext,f0.y+dir*(geo.flip?1:-1)*150*dt));const id=held.current.get(ar.up?'key:ArrowUp':'key:ArrowDown');if(id!==undefined){const hz=geo.freqOf(f0.y);engine.bend(id,hz*Math.pow(2,live.current.oct));notesHz.current.set(id,hz)}}
    if(ar.left||ar.right){intensity.current=Math.max(0,Math.min(1,intensity.current+((ar.right?1:0)-(ar.left?1:0))*.6*dt));setMacro(intensity.current)}}
   // ball follows the pointer; with Snap on it sits on the nearest grid line (frozen while tuning a grid triangle)
   const rows=__NodalBallGrid.rows(),f=focus.current,tg=padTarget(p,geo,rows,f.y),k=1-Math.pow(.65,dt*60),b=ball.current,dragRow=__XenGridHandles.drag.step!==null?__XenGridHandles.activeRow(rows):null;
   if(!dragRow){b.cursorX+=(f.x-b.cursorX)*k;b.cursorY+=(tg.y-b.cursorY)*k;b.freq=tg.freq}
   winRef.current=__NodalBallGrid.windowOffset();layer.params=keyWindowView(p);layer.edgeLines=live.current.edges;layer.t=now/1000;
   g.save();if(geo.piano)g.setTransform(0,scale,-scale,0,PAD_W*scale,0);else g.setTransform(scale,0,0,scale,0,0);
   __xenDrawMainGridLayer(/** @type {any} */ (layer),geo.len,geo.yOf,geo.freqOf);
   if(p.gridOn!==false){const lc=live.current,sig=p.gridTuning+'|'+p.gridBase+'|'+(p.manualGridMutedSteps||[]).join()+'|'+(p.manualGridStepOffsets||[]).join()+'|'+winRef.current+'|'+lc.mirror+'|'+lc.orient+'|'+lc.flip+'|'+lc.log+'|'+__XenKeyboardLayout.getSnapshot();
    if(keyLines.current.sig!==sig)keyLines.current={sig,lines:keyLabelLines(p,geo,winRef.current,lc.mirror)};paintKeyLabels(g,geo,keyLines.current.lines,sig,scale)}
   __xenPaintActiveNotes(g,geo,notesHz.current.values(),b.cursorY);
   g.restore();
   // frequency label next to the ball (or the grabbed octave row while tuning a grid triangle)
   if(readoutRef.current&&(dragRow||(f.inside&&!held.current.size))){const readoutHz=(dragRow?dragRow.freq:tg.freq)*Math.pow(2,live.current.oct),txt=fmtReadout(readoutHz);if(txt!==lastReadout){lastReadout=txt;readoutRef.current.textContent=txt}}};
  raf=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(raf);ro?.disconnect()}},[engine]);

 const touched=P.useCallback(()=>{persist()},[persist]);
 const pushUndo=P.useCallback(params=>{undoRef.current.push(params.slice());if(undoRef.current.length>24)undoRef.current.shift();setUndoCount(undoRef.current.length)},[]);
 const loadPatch=P.useCallback((p,note,recordUndo=true)=>{if(recordUndo)pushUndo(patchRef.current.params);const clean=sanitizePatch(p);patchRef.current={...clean,id:'working'};engine.setAll(clean.params);setEpoch(e=>e+1);setStatus(note||('Loaded “'+clean.name+'”.'));persist()},[engine,persist,pushUndo]);
 const doUndo=()=>{const prev=undoRef.current.pop();if(!prev)return;morphSnapshotRef.current=null;setUndoCount(undoRef.current.length);loadPatch({...patchRef.current,params:prev},'Undid last patch change.',false)};
 const all=P.useMemo(()=>[...FACTORY,...user],[user]);
 const onSelect=id=>{setSelected(id);const p=all.find(x=>x.id===id);if(p){loadPatch(p);setMorphA(p.id);setMorphAmt(0);morphSnapshotRef.current=null}};
 const selectedPatch=all.find(x=>x.id===selected),suggestion=selectedPatch?.grid,suggestionLabel=suggestion?ti(j0,suggestion):'';
 const openSaveDialog=()=>{const current=all.find(x=>x.id===selected);
  const initialName=current&&!current.id.startsWith('factory:')?current.name:(patchRef.current.name&&!FACTORY.some(f=>f.name===patchRef.current.name)?patchRef.current.name:'My Sound');
  setDialog({kind:'save',name:initialName,includeGrid:true,openedAt:Date.now()})};
 const commitSaveDialog=()=>{if(!dialog||dialog.kind!=='save')return;const cleanName=dialog.name.trim();if(!cleanName)return;
  const existing=user.find(x=>x.name===cleanName);
  const saved=sanitizePatch({...patchRef.current,name:cleanName,id:existing?existing.id:'user:'+uid(),grid:dialog.includeGrid?gridRef.current?.gridTuning:undefined});
  patchRef.current={...saved,id:'working'};
  setUser(list=>existing?list.map(x=>x.id===existing.id?saved:x):[...list,saved]);
  setSelected(saved.id);
  setDialog(null);
  setStatus((existing?'Updated “':'Saved “')+saved.name+'”'+(dialog.includeGrid?' (with current grid tuning as suggestion).':'.'))};
 const openDeleteDialog=()=>{const p=user.find(x=>x.id===selected);if(!p)return;setDialog({kind:'delete',patch:p,openedAt:Date.now()})};
 const commitDeleteDialog=()=>{if(!dialog||dialog.kind!=='delete')return;const p=dialog.patch;
  setUser(list=>list.filter(x=>x.id!==p.id));setSelected('');setDialog(null);setStatus('Deleted “'+p.name+'”.')};
 const openParamDialog=P.useCallback((p,value,apply)=>{setDialog({kind:'param',p,text:String(+value.toPrecision(6)),apply,error:'',openedAt:Date.now()})},[]);
 const commitParamDialog=()=>{if(!dialog||dialog.kind!=='param')return;const v=Number(String(dialog.text).replace(',','.'));
  if(!Number.isFinite(v)){setDialog(d=>d?{...d,error:'Please enter a valid number.'}:null);return}
  dialog.apply(v);setDialog(null)};
 const doMutate=()=>{const params=patchRef.current.params.slice();let moved=0;for(const p of PARAMS){if(p[8]==='hidden'||p[1]==='level'||locked[p[8]])continue;if(Math.random()<.55){const t=clamp(toUnit(p,params[p[0]])+(Math.random()-.5)*2*mutate*.6,0,1);params[p[0]]=fromUnit(p,t);moved++}}
  if(!moved){setStatus('All mutable sections are locked — unlock a module to mutate.');return}
  morphSnapshotRef.current=null;
  params[BY_KEY.delayFb[0]]=Math.min(params[BY_KEY.delayFb[0]],.95);loadPatch({...patchRef.current,params},'Mutated by '+Math.round(mutate*100)+' %. Use Undo to revert or Lock modules to protect them.')};
 const applyMorph=(amt,aId=morphA,bId=morphB)=>{
  const pA=all.find(x=>x.id===aId)||FACTORY[0],pB=all.find(x=>x.id===bId)||FACTORY[1];
  if(!morphSnapshotRef.current){morphSnapshotRef.current=patchRef.current.params.slice();pushUndo(morphSnapshotRef.current)}
  const t=clamp(amt,0,1),out=defaultParams();
  for(const p of PARAMS){if(p[8]==='hidden')continue;if(locked[p[8]]){out[p[0]]=patchRef.current.params[p[0]];continue}
   const uA=toUnit(p,pA.params[p[0]]),uB=toUnit(p,pB.params[p[0]]);out[p[0]]=fromUnit(p,uA+(uB-uA)*t)}
  setMorphAmt(t);patchRef.current={...patchRef.current,name:pA.name+' ↔ '+pB.name,params:out};engine.setAll(out);setEpoch(e=>e+1);persist();
  setStatus(`Morph ${Math.round((1-t)*100)}% ${pA.name} / ${Math.round(t*100)}% ${pB.name}`);
 };
 const notesForBounce=()=>{const out=[];for(const key of latched.current.keys())out.push(Math.pow(2,key/1200));if(out.length)return out.slice(0,6);const p=liveGridParams();return[(p?p.gridBase:220)*Math.pow(2,live.current.oct-1)]};
 const doBounce=async target=>{if(busy)return;setBusy(true);setStatus('Rendering '+bounceSec+' s offline …');
  try{const rate=engine.ctx?.sampleRate||48000,r=await bounce({params:patchRef.current.params.map((v,i)=>i===37?0:v),res:gridResonators(liveGridParams(),live.current.oct),notes:notesForBounce(),seconds:bounceSec,sampleRate:rate});
   if(!(r.peak>1e-4))throw Error('The render is silent (level, envelope or cutoff?).');
   const name='PsyLab · '+(all.find(x=>x.id===selected)?.name||'patch')+' · '+new Date().toISOString().slice(11,19).replace(/:/g,'');
   if(target==='multitrack'){await __XenMultitrackInbox.send({channels:[r.left,r.right],sampleRate:r.sampleRate,name,origin:'psylab'});setStatus('Sent “'+name+'” ('+bounceSec+' s, peak '+r.peak.toFixed(2)+'): it is now a Material and waits in Room V · Multitrack.')}
   else{const blob=await __xenRecorderFloatWav(r.left,r.right,r.sampleRate),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name.replace(/[^\w.-]+/g,'_')+'.wav';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);setStatus('Downloaded “'+a.download+'” (32-bit float WAV, peak '+r.peak.toFixed(2)+').')}}
  catch(e){setStatus('Bounce failed: '+String(e?.message||e))}finally{setBusy(false)}};
 const gridExtra=u.jsxs(u.Fragment,{children:[
  u.jsxs('label',{className:'xpl-note',children:[u.jsx('input',{type:'checkbox','aria-label':'Show grid lines',checked:gridParams?.gridOn!==false,onChange:e=>__NodalBallGrid.update({gridOn:e.target.checked})}),' Grid lines']}),
  u.jsxs('div',{className:'xpl-note',role:'radiogroup','aria-label':'Snap ball to grid',children:[' Snap ball: ',...[['scale','Scale','The pad lands on the open Grid tones; muted steps of the scale are skipped.'],['grid','Grid','The pad lands on every Grid line, muted steps included (chromatic).'],['free','Free','The pad glides freely, no Snap. The keys still play the open Grid tones (chords on the keys, a glissando lead on the pad).']].map(([m,l,tt])=>u.jsx('button',{key:m,type:'button',role:'radio','aria-checked':__xenCursorSnapMode(gridParams)===m,title:tt,style:{marginLeft:4,fontWeight:__xenCursorSnapMode(gridParams)===m?700:400,color:__xenCursorSnapMode(gridParams)===m?'#9fe8b0':undefined},onClick:()=>__NodalBallGrid.update({lockCursorToGrid:m!=='free',cursorSnapAll:m==='grid'}),children:l},m))]}),
  u.jsx('button',{type:'button',onClick:()=>{const n=Zd(gridParams.gridTuning);__NodalBallGrid.update({manualGridMutedSteps:[],manualGridStepOffsets:Array.from({length:n},()=>0)});setStatus('Grid reset: all steps on, offsets 0.')},children:'Grid reset'})]});

 const panels=GROUPS.map(([id,title,text])=>{
  const groupParams=PARAMS.filter(p=>p[8]===id);
  const isClosed=!!collapsed[id],isLocked=!!locked[id];
  const isActive=isClosed&&groupParams.some(p=>Math.abs(patchRef.current.params[p[0]]-/** @type {number} */ (p[5]))>1e-3);
  return u.jsxs('section',{className:'xpl-panel'+(isClosed?' is-collapsed':'')+(isLocked?' is-locked':''),'aria-label':title,'data-psy-panel':id,children:[
   u.jsxs('div',{className:'xpl-panel-head',children:[
    u.jsxs('button',{type:'button',className:'xpl-panel-toggle','data-psy-panel-toggle':id,'aria-expanded':!isClosed,
     onClick:()=>setCollapsed(c=>{const next={...c};if(next[id])delete next[id];else next[id]=true;return next}),children:[
      u.jsx('span',{'aria-hidden':'true',children:isClosed?'▸':'▾'}),
      u.jsx('span',{children:title}),
      isActive?u.jsx('span',{className:'xpl-panel-dot',title:'Modified in current patch'}):null
    ]}),
    u.jsx('button',{type:'button',className:'xpl-lock-btn','data-psy-lock':id,'aria-pressed':isLocked,
     title:isLocked?'Unlock module (allow Mutate & Morph)':'Lock module (protect from Mutate & Morph)',
     onClick:()=>setLocked(l=>({...l,[id]:!l[id]})),children:isLocked?'🔒':'🔓'})
   ]}),
   !isClosed?u.jsxs(u.Fragment,{children:[
    text?u.jsx('p',{children:text}):null,
    groupParams.map(p=>u.jsx(PsySlider,{p,patchRef,engine,onTouched:touched,onEditParam:openParamDialog},p[1]+':'+epoch))
   ]}):null
  ]},id);
 });
 const piano=orient==='piano';
 const activeGridLabel=gridParams?.gridTuning?ti(j0,gridParams.gridTuning):'';
 const activeBaseHz=gridParams?.gridBase>0?Math.round(gridParams.gridBase*10)/10:null;
 return u.jsxs('div',{className:'xpl'+(large?' xpl-large':''),ref:rootRef,'data-xen-psylab':'true',children:[
  u.jsxs('header',{className:'xpl-head',children:[
   u.jsx('div',{className:'xpl-brand',children:
    u.jsxs('div',{className:'xpl-head-copy',children:[
     u.jsx('div',{className:'xpl-eyebrow',children:'Room IV · Synthesis Lab'}),
     u.jsxs('div',{className:'xpl-title-row',children:[
      u.jsxs('svg',{className:'xpl-emblem',viewBox:'0 0 64 64',fill:'none','aria-hidden':'true',children:[
       u.jsxs('g',{fill:'#f0abfc',fillOpacity:.18,stroke:'#f0abfc',strokeOpacity:.84,strokeWidth:1.2,strokeLinejoin:'round',children:[
        u.jsx('polygon',{points:'32,3.5 37.5,10.2 26.5,10.2'}),
        u.jsx('polygon',{points:'60.5,32 53.8,37.5 53.8,26.5'}),
        u.jsx('polygon',{points:'32,60.5 26.5,53.8 37.5,53.8'}),
        u.jsx('polygon',{points:'3.5,32 10.2,26.5 10.2,37.5'}),
        u.jsx('polygon',{points:'11.85,11.85 20.47,12.70 12.70,20.47'}),
        u.jsx('polygon',{points:'52.15,11.85 43.53,12.70 51.30,20.47'}),
        u.jsx('polygon',{points:'11.85,52.15 20.47,51.30 12.70,43.53'}),
        u.jsx('polygon',{points:'52.15,52.15 43.53,51.30 51.30,43.53'})
       ]}),
       u.jsx('circle',{cx:32,cy:32,r:19.2,stroke:'#f0abfc',strokeOpacity:.78,strokeWidth:1.25}),
       u.jsx('ellipse',{cx:32,cy:32,rx:14.2,ry:6.8,transform:'rotate(-28 32 32)',stroke:'#7eeeff',strokeOpacity:.88,strokeWidth:1.2}),
       u.jsx('ellipse',{cx:32,cy:32,rx:14.2,ry:6.8,transform:'rotate(32 32 32)',stroke:'#f0abfc',strokeOpacity:.88,strokeWidth:1.2}),
       u.jsx('circle',{cx:32,cy:32,r:6.4,stroke:'#ffd166',strokeOpacity:.72,strokeWidth:1.05}),
       u.jsx('circle',{cx:32,cy:32,r:2.1,fill:'#f6f1ff'})
      ]}),
      u.jsx('h2',{children:window.__XenTitleArt?u.jsx(window.__XenTitleArt.Title,{react:P,room:'psylab',text:'Psychedelic Lab',height:31,smallHeight:24}):'Psychedelic Lab'})
     ]}),
     u.jsx('p',{className:'xpl-sub',children:'Feedback-FM hydra · Escher staircase · vocal formants · spiral echo · grid crystals · Lorenz chaos — on the Main Room grid.'})
    ]})
   }),
   activeGridLabel||activeBaseHz?u.jsxs('div',{className:'xpl-head-meta',children:[
    activeGridLabel?u.jsx('b',{children:activeGridLabel}):null,
    activeGridLabel&&activeBaseHz?u.jsx('span',{className:'sep','aria-hidden':'true',children:'·'}):null,
    activeBaseHz?u.jsxs('span',{children:[u.jsx('b',{children:activeBaseHz}),' Hz']}):null,
    u.jsx('span',{className:'sep','aria-hidden':'true',children:'·'}),
    u.jsxs('span',{children:['Oct ',u.jsx('b',{children:oct>0?'+'+oct:oct})]})
   ]}):null
  ]}),
  u.jsxs('div',{className:'xpl-bar',children:[
   u.jsxs('select',{'aria-label':'Patch',value:selected,onChange:e=>onSelect(e.target.value),children:[u.jsx('option',{value:'',children:'Working patch'}),
    u.jsx('optgroup',{label:'Factory',children:FACTORY.map(p=>u.jsx('option',{value:p.id,children:p.name},p.id))}),
    user.length?u.jsx('optgroup',{label:'Saved',children:user.map(p=>u.jsx('option',{value:p.id,children:p.name},p.id))}):null]}),
   suggestion&&gridParams&&gridParams.gridTuning!==suggestion?u.jsx('button',{type:'button',title:'This patch was made for another grid system. Switching changes the Main Room grid too.',onClick:()=>__NodalBallGrid.changeTuning(suggestion),children:'Grid → '+suggestionLabel}):null,
   u.jsx('button',{type:'button','data-psy-save':'true',onClick:openSaveDialog,title:'Save current sound settings to your Psychedelic Lab archive',children:'Save Sound …'}),
   u.jsx('button',{type:'button',onClick:openDeleteDialog,disabled:!user.some(x=>x.id===selected),children:'Delete'}),
   u.jsx('button',{type:'button',onClick:doMutate,title:'Move a random half of unlocked controls by the chosen amount',children:'Mutate'}),
   u.jsx('input',{type:'range','aria-label':'Mutation amount',min:.02,max:1,step:.01,value:mutate,onChange:e=>setMutate(Number(e.target.value)),style:{width:90,accentColor:'#ff7ad9'}}),
   u.jsx('button',{type:'button','data-psy-undo':true,disabled:undoCount===0,onClick:doUndo,title:'Revert last patch load, mutation or morph',children:'↶ Undo'}),
   u.jsx('button',{type:'button','data-psy-morph-toggle':true,'aria-pressed':morphOpen,onClick:()=>{setMorphOpen(v=>!v);morphSnapshotRef.current=null},title:'Morph smoothly between any two patches (A ↔ B)',children:'Morph A↔B'}),
   u.jsx('button',{type:'button','aria-pressed':hold,onClick:()=>setHold(h=>!h),title:'Notes keep sounding until you play them again (Space)',children:hold?'Hold: on':'Hold: off'}),
   u.jsx('button',{type:'button',onClick:panic,title:'Esc',children:'All notes off'}),
   u.jsx('button',{type:'button','aria-pressed':piano,onClick:()=>setOrient(piano?'live':'piano'),title:'Main Room view: pitch runs up the page, like in the Live Room. Piano view: pitch runs along the page. Only the picture changes, never the keys.','data-psy-orient':orient,children:piano?'View: piano ↔':'View: Main Room ↕'}),
   u.jsx('button',{type:'button','aria-pressed':flip,onClick:()=>setFlip(v=>!v),title:'Turn the direction of the pitch axis round. Only the picture and the pointer change, never the keys.','data-psy-flip':flip?'1':'0',children:piano?(flip?'Pitch: high on the left':'Pitch: low on the left'):(flip?'Pitch: low on top':'Pitch: high on top')}),
   u.jsx('button',{type:'button','aria-pressed':logAxis,onClick:()=>setLogAxis(v=>!v),title:'Linear: the Main Room\'s own spacing, higher intervals are wider. Logarithmic: every octave is equally wide, like the keys of a piano. Only the picture and the pointer change.','data-psy-log':logAxis?'1':'0',children:logAxis?'Spacing: logarithmic':'Spacing: linear'}),
   u.jsx('button',{type:'button','aria-pressed':edges,onClick:()=>setEdges(v=>!v),title:'Edges only: the grid lines are drawn at the two outer ends, the middle belongs to the mandala (the line of the ball and the notes that sound stay visible). Full: as in the Main Room.','data-psy-edges':edges?'1':'0',children:edges?'Grid lines: edges only':'Grid lines: full'}),
   u.jsx('button',{type:'button','aria-pressed':mirror,onClick:()=>{panic();setMirror(v=>!v)},title:'Which way the keys are tuned along the keyboard (the Live Room\'s keyboard mirror). High → low: key 1 plays the highest note of the key window, as in the Main Room. Low → high: key 1 plays the lowest, like a piano. Independent of the picture.','data-psy-mirror':mirror?'1':'0',children:mirror?'Keys: low → high':'Keys: high → low'}),
   u.jsx('button',{type:'button','aria-pressed':large,onClick:()=>setLarge(v=>!v),title:'A big play surface: the pad takes the full width and all controls move below it.','data-psy-large':large?'1':'0',children:large?'Large view: on':'Large view: off'}),
   u.jsxs('span',{className:'xpl-note',children:['Octave ',u.jsx('button',{type:'button','aria-label':'Octave down',onClick:()=>{panic();setOct(o=>clamp(o-1,-3,4))},children:'−'}),' ',oct>0?'+'+oct:oct,' ',u.jsx('button',{type:'button','aria-label':'Octave up',onClick:()=>{panic();setOct(o=>clamp(o+1,-3,4))},children:'+'})]}),
   u.jsx('span',{style:{flex:'1 1 20px'}}),
   u.jsxs('label',{className:'xpl-note',children:['Bounce ',u.jsx('input',{type:'number','aria-label':'Bounce length in seconds',min:.5,max:120,step:.5,value:bounceSec,onChange:e=>setBounceSec(clamp(Number(e.target.value)||8,.5,120)),style:{width:64}}),' s']}),
   u.jsx('button',{type:'button','data-psy-send-multitrack':'true',disabled:busy,onClick:()=>void doBounce('multitrack'),title:'Render the held notes (or the grid base) offline and store the result as Material; it appears in Room V',children:'Multitrack'}),
   u.jsx('button',{type:'button',disabled:busy,onClick:()=>void doBounce('wav'),children:'⤓ WAV'})]}),
  morphOpen?u.jsxs('div',{className:'xpl-morph','data-psy-morph-bar':true,children:[
   u.jsxs('label',{children:['A ',u.jsx('select',{'aria-label':'Morph Patch A',value:morphA,onChange:e=>{const v=e.target.value;setMorphA(v);applyMorph(morphAmt,v,morphB)},children:all.map(p=>u.jsx('option',{value:p.id,children:p.name},p.id))})]}),
   u.jsx('input',{type:'range','aria-label':'Morph A to B','data-psy-morph-slider':true,min:0,max:100,step:1,value:Math.round(morphAmt*100),onChange:e=>applyMorph(Number(e.target.value)/100)}),
   u.jsx('span',{className:'xpl-val',style:{minWidth:36},children:Math.round(morphAmt*100)+'%'}),
   u.jsxs('label',{children:['B ',u.jsx('select',{'aria-label':'Morph Patch B',value:morphB,onChange:e=>{const v=e.target.value;setMorphB(v);applyMorph(morphAmt,morphA,v)},children:all.map(p=>u.jsx('option',{value:p.id,children:p.name},p.id))})]}),
   u.jsx('button',{type:'button',onClick:()=>{const a=morphB,b=morphA;setMorphA(a);setMorphB(b);applyMorph(1-morphAmt,a,b)},children:'⇄ Swap'}),
   u.jsx('span',{className:'xpl-note',children:'Blends all unlocked modules smoothly in real time. Save Sound … to keep.'})
  ]}):null,
  u.jsxs('div',{className:'xpl-metro','data-psy-metro':'true',children:[
   u.jsx('button',{type:'button','aria-pressed':metroOn,onClick:()=>setMetroOn(v=>!v),title:'A click for you only: it goes straight to the speakers and is never recorded, mixed or bounced.',children:metroOn?'♩ Metronome: on':'♩ Metronome: off'}),
   u.jsx('span',{className:'xpl-beat',ref:beatRef,'aria-hidden':'true'}),
   u.jsxs('label',{children:['BPM ',u.jsx('input',{type:'number','aria-label':'Metronome BPM',min:20,max:400,step:.1,value:metroCfg.bpm,onChange:e=>setMetro({bpm:e.target.value}),style:{width:78}})]}),
   u.jsxs('label',{children:['Beats per bar ',u.jsx('input',{type:'number','aria-label':'Beats per bar',min:.5,max:64,step:.5,value:metroCfg.beats,onChange:e=>setMetro({beats:e.target.value}),style:{width:64}})]}),
   u.jsxs('label',{children:['Volume ',u.jsx('input',{type:'range','aria-label':'Metronome volume',min:0,max:1,step:.01,value:metroCfg.vol,onChange:e=>setMetro({vol:e.target.value}),style:{width:90,accentColor:'#ffd166'}})]}),
   u.jsx('button',{type:'button',onClick:tapTempo,title:'Tap the beat',children:'Tap'}),
   u.jsx('button',{type:'button',onClick:useLiveTempo,title:'Take the tempo of the Live Room',children:'= Live BPM'}),
   u.jsx('span',{className:'xpl-note',children:'Not in the recording.'})]}),
  u.jsxs('div',{className:'xpl-main',children:[
   u.jsxs('div',{children:[
    u.jsxs('div',{className:'xpl-pad',ref:padRef,children:[u.jsx('canvas',{ref:scopeRef,className:'xpl-scope',width:SCOPE_W,height:SCOPE_H,'aria-hidden':'true'}),u.jsx('canvas',{ref:canvasRef,width:PAD_W,height:PAD_H,role:'application','aria-label':piano?'Play pad: horizontal pitch, vertical intensity':'Play pad: vertical pitch, horizontal intensity',style:{cursor:'crosshair'}}),u.jsx('div',{className:'xpl-readout',ref:readoutRef}),
     u.jsx('div',{className:'xpl-pad-hint',children:(piano?(flip?'← high · pitch · low →':'← low · pitch · high →')+'   ↑ intensity   triangles on top':(flip?'↑ low · pitch · high ↓':'↑ high · pitch · low ↓')+'   → intensity   blue triangles')+': click = mute, drag = tune, right click = base'})]}),
    u.jsxs('div',{className:'xpl-gridbox',children:[u.jsx(__XenGridControls,{extra:gridExtra}),
     u.jsx('div',{className:'xpl-gridsub',children:['This is the Main Room grid: changes here change it there. Three pitch rows: 1–0 · Q–P · '+__XenKeyboardLayout.keycaps().join(' ')+' · 32 positions. “, ;” and “. :” switch the system, AltGr / right Ctrl the mode, “[” and “-” shift the key window. Keyboard: ',
      ...['de','en'].map(layout=>u.jsx('button',{key:layout,type:'button','aria-pressed':keyboardLayout===layout,'data-psy-layout':layout,style:{minHeight:22,padding:'1px 8px',marginRight:4},onClick:()=>{panic();__XenKeyboardLayout.set(layout)},title:'The same setting as the Live Room: it only changes the third row (A–# on a German keyboard, A–/ on an English one).',children:layout==='de'?'German':'English'}))]})]}),
    u.jsx('div',{className:'xpl-status',role:'status','aria-live':'polite',children:status}),
    u.jsx('div',{className:'xpl-keys',children:'Space = Hold. Esc = all notes off. Shift = louder. Click a value to type it exactly, double-click a slider to reset it. The header Rec records this room (not the metronome).'})]}),
   u.jsx('div',{className:'xpl-panels',children:panels})]}),
  dialog&&typeof document!=='undefined'?ao.createPortal(
   u.jsx('div',{className:'xpl-modal-back','data-psy-modal':dialog.kind,onPointerDown:e=>e.stopPropagation(),onClick:e=>{e.stopPropagation();if(e.target===e.currentTarget)setDialog(null)},onKeyDown:e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();setDialog(null)}},children:
    u.jsxs('section',{className:'xpl-modal',role:'dialog','aria-modal':'true','aria-label':dialog.kind==='save'?'Save Sound':dialog.kind==='delete'?'Delete Sound':dialog.p[2],children:[
     u.jsxs('header',{className:'xpl-modal-head',children:[
      u.jsxs('div',{className:'xpl-modal-brand',children:[
       u.jsxs('svg',{className:'xpl-modal-emblem',viewBox:'0 0 40 40',fill:'none','aria-hidden':'true',children:[
        u.jsx('circle',{cx:20,cy:20,r:18.2,stroke:'#f0abfc',strokeOpacity:.62,strokeWidth:1.1}),
        u.jsx('ellipse',{cx:20,cy:20,rx:13.4,ry:6.5,transform:'rotate(-28 20 20)',stroke:'#7eeeff',strokeOpacity:.78,strokeWidth:1}),
        u.jsx('ellipse',{cx:20,cy:20,rx:13.4,ry:6.5,transform:'rotate(32 20 20)',stroke:'#f0abfc',strokeOpacity:.82,strokeWidth:1}),
        u.jsx('circle',{cx:20,cy:20,r:2,fill:'#f6f1ff'})
       ]}),
       u.jsxs('div',{children:[
        u.jsx('div',{className:'xpl-modal-eyebrow',children:dialog.kind==='param'?'Room IV · Parameter Value':'Room IV · Sound Archive'}),
        u.jsx('h3',{className:'xpl-modal-title',children:dialog.kind==='save'?'Save Sound':dialog.kind==='delete'?'Delete Sound':dialog.p[2]})
       ]})
      ]}),
      u.jsx('button',{type:'button',className:'xpl-modal-close','aria-label':'Close dialog',onClick:()=>setDialog(null),children:'×'})
     ]}),
     dialog.kind==='save'?(()=>{const trimmed=dialog.name.trim(),match=trimmed?user.find(x=>x.name===trimmed):null;
      return u.jsxs('form',{onSubmit:e=>{e.preventDefault();commitSaveDialog()},children:[
       u.jsxs('div',{className:'xpl-modal-body',children:[
        u.jsx('p',{className:'xpl-modal-desc',children:'Store the current sound settings in your local Psychedelic Lab archive.'}),
        u.jsxs('label',{className:'xpl-modal-field',children:[
         u.jsx('span',{children:'Sound name'}),
         u.jsx('input',{ref:modalInputRef,className:'xpl-modal-input',type:'text',maxLength:80,placeholder:'e.g. Glass Hydra, Velvet Drift …',value:dialog.name,onChange:e=>setDialog(d=>d?{...d,name:e.target.value}:null)})
        ]}),
        match?u.jsx('div',{className:'xpl-modal-warn',role:'status',children:'“'+match.name+'” already exists — saving will replace the saved sound.'}):null,
        activeGridLabel?u.jsxs('label',{className:'xpl-modal-check',children:[
         u.jsx('input',{type:'checkbox',checked:!!dialog.includeGrid,onChange:e=>setDialog(d=>d?{...d,includeGrid:e.target.checked}:null)}),
         u.jsxs('span',{children:['Link current grid tuning as suggestion',u.jsx('small',{children:activeGridLabel+(activeBaseHz?' · '+activeBaseHz+' Hz':'')})]})
        ]}):null,
        user.length?u.jsxs('div',{className:'xpl-modal-saved',children:[
         u.jsx('span',{className:'xpl-modal-saved-label',children:'Saved sounds (click to overwrite)'}),
         u.jsx('div',{className:'xpl-modal-saved-list',children:user.map(p=>u.jsx('button',{type:'button',className:'xpl-modal-saved-btn'+(trimmed===p.name?' is-match':''),onClick:()=>setDialog(d=>d?{...d,name:p.name}:null),children:p.name},p.id))})
        ]}):null
       ]}),
       u.jsxs('footer',{className:'xpl-modal-foot',children:[
        u.jsx('button',{type:'button',className:'xpl-modal-btn',onClick:()=>setDialog(null),children:'Cancel'}),
        u.jsx('button',{type:'submit',className:'xpl-modal-btn is-primary',disabled:!trimmed,children:match?'Overwrite Sound':'Save Sound'})
       ]})
      ]})})():null,
     dialog.kind==='delete'?u.jsxs(u.Fragment,{children:[
      u.jsx('div',{className:'xpl-modal-body',children:
       u.jsx('p',{className:'xpl-modal-desc',children:'Delete the saved sound “'+dialog.patch.name+'” from your archive? The sound you hear right now stays active as your working patch.'})
      }),
      u.jsxs('footer',{className:'xpl-modal-foot',children:[
       u.jsx('button',{type:'button',className:'xpl-modal-btn',onClick:()=>setDialog(null),children:'Cancel'}),
       u.jsx('button',{type:'button',className:'xpl-modal-btn is-danger',onClick:commitDeleteDialog,children:'Delete Sound'})
      ]})
     ]}):null,
     dialog.kind==='param'?u.jsxs('form',{onSubmit:e=>{e.preventDefault();commitParamDialog()},children:[
      u.jsxs('div',{className:'xpl-modal-body',children:[
       u.jsx('p',{className:'xpl-modal-desc',children:'Range: '+dialog.p[3]+' … '+dialog.p[4]+(dialog.p[7]?' '+dialog.p[7]:'')+' · Default: '+fmt(dialog.p,dialog.p[5])}),
       u.jsxs('label',{className:'xpl-modal-field',children:[
        u.jsx('span',{children:'Exact value'}),
        u.jsx('input',{ref:modalInputRef,className:'xpl-modal-input',type:'text',inputMode:'decimal',value:dialog.text,onChange:e=>setDialog(d=>d?{...d,text:e.target.value,error:''}:null)})
       ]}),
       dialog.error?u.jsx('div',{className:'xpl-modal-warn',role:'alert',children:dialog.error}):null
      ]}),
      u.jsxs('footer',{className:'xpl-modal-foot',children:[
       u.jsx('button',{type:'button',className:'xpl-modal-btn is-subtle',onClick:()=>{dialog.apply(dialog.p[5]);setDialog(null)},children:'Reset Default'}),
       u.jsx('button',{type:'button',className:'xpl-modal-btn',onClick:()=>setDialog(null),children:'Cancel'}),
       u.jsx('button',{type:'submit',className:'xpl-modal-btn is-primary',children:'Apply'})
      ]})
     ]}):null
    ]})
   }),document.body):null]});
}
/* PsyEngine is exported on purpose: a host without a picture (a later Live Room hook-up: Enter / left mouse button / keyboard) loads this chunk on first use and
   creates new PsyEngine({visual:false}); no analyser, no canvas, no room UI. */
/* FX-NET-01: the patches a host can offer (factory first, then the user's own) and the offline effect render */
/* FX-NET-03: the Live Room grid for other hosts – all open degrees in Hz (muted steps left out) and the eight crystal pitches the Psy Lab room uses */
const gridHz=()=>{try{const p=liveGridParams();return p?gridNotes(p).filter(h=>h>0).sort((a,b)=>a-b):[]}catch{return []}};
const gridRes=()=>{try{return gridResonators(liveGridParams(),0)}catch{return [220]}};
const fxPatches=()=>{let user=[];try{user=loadStore()?.user||[]}catch{}return [...FACTORY,...user].map(p=>({id:p.id,name:p.name,params:p.params.slice()}))};
return Object.freeze({XenPsyLabRoom,PsyEngine,LiveHost,fxRender,fxPatches,fxBus,gridHz,gridRes,__test:Object.freeze({PARAMS,RANGES,FACTORY,toUnit,fromUnit,sanitizePatch,sanitizeMetro,moduleCode,STORE_KEY,Metronome})});
})()
