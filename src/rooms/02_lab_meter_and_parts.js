/* Extracted from src/rooms/lab.js: Taktometer, Song Parts Strip & Meter Analysis Panel */
/* TAKT-PREVIEW-01: a reading of the Taktometer analysis (e.g. 2 × 5 + 2) shown ON the Taktometer before it is applied: segment ticks,
   group accents, bar lines; while the loop plays the current segment glows and each bar line lights up as it passes. Lives only
   while the Taktometer menu shows the analysis. */
const __xenTaktPreview=(()=>{let /** @type {import('../ts/wave/songParts').TaktPreview | null} */ v=null;const /** @type {Set<() => void>} */ ls=new Set(),emit=()=>ls.forEach(f=>{try{f()}catch{}});
 return {get:()=>v,set(/** @type {import('../ts/wave/songParts').TaktPreview | null} */ x){const k=x?JSON.stringify(x):null;if(k===(v?JSON.stringify(v):null))return;v=x||null;emit()},subscribe:(/** @type {() => void} */ f)=>(ls.add(f),()=>ls.delete(f))}})();
/* CUE-01: a start point for the next Play inside the purple mask (seconds of the source). "Subdivide at bar" puts the green playhead
   there; Play then starts from it (once), a running preview jumps there at once – as a left click into the Taktometer does. The mask
   stays where it is: the cue is no loop of its own. */
/** @type {import('../ts/wave/editorAndPaint').PreviewCue} */
const __xenPreviewCue=(()=>{let /** @type {number | null} */ sec=null;const /** @type {Set<() => void>} */ ls=new Set(),emit=()=>ls.forEach(f=>{try{f()}catch{}});
 const inside=(/** @type {number | null} */ v,/** @type {import('../ts/wave/editorAndPaint').SecondsRange | null | undefined} */ fr)=>/** @type {boolean} */ (v!=null&&fr&&v>=fr.startSec-1e-6&&v<fr.startSec+fr.durationSec-1e-3);
 return {get:()=>sec,set(v){sec=Number.isFinite(v)?v:null;emit()},clear(){if(sec!=null){sec=null;emit()}},inside,
  offsetIn(/** @type {any} */ fr){return inside(sec,fr)?/** @type {number} */ (sec)-fr.startSec:null},take(/** @type {any} */ fr){const o=inside(sec,fr)?/** @type {number} */ (sec)-fr.startSec:undefined;if(sec!=null){sec=null;emit()}return o},subscribe:f=>(ls.add(f),()=>ls.delete(f))}})();
/* TAKT-SEEK: left click on the Taktometer (on mouse-up without drag) = start playing immediately from that point (or jump live while playing); right click = Number of Bars / Segments. */
/**
 * @param {object} props
 * @param {Xen.Ref<HTMLCanvasElement | null>} props.canvasRef
 * @param {Xen.MaterialExport | null | undefined} props.meta
 * @param {((patch: Partial<Xen.MaterialExport>) => void) | null | undefined} props.onPatch
 * @param {boolean} props.disabled
 * @param {((ratio: number) => void) | null | undefined} props.onSeek a click: 0…1 of the mask
 * @param {import('../ts/forge/materialIntake').IntakeSource | null} [props.source]
 * @param {import('../ts/forge/materialIntake').IntakeSelection | null} [props.selection]
 * @param {((range: import('../ts/wave/editorAndPaint').SecondsRange, message?: string) => boolean) | null} [props.onApplyRange]
 * @param {(() => any) | null} [props.onListen]
 * @param {boolean} [props.visible]
 */
function __XenWaveTaktometer({canvasRef,meta,onPatch,disabled,onSeek,source=null,selection=null,onApplyRange=null,onListen=null,visible=true}){
 const [opened,setOpened]=P.useState(false),anchor=P.useRef(/** @type {HTMLDivElement | null} */ (null)),popupRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),downXRef=P.useRef(/** @type {number | null} */ (null));
 P.useEffect(()=>{if(!visible)setOpened(false)},[visible]);
 const [requestedLeft,setRequestedLeft]=P.useState(0),[box,setBox]=P.useState(/** @type {{ left: number; top?: number; bottom?: number; maxHeight: number } | null} */ (null));
 // The bar-meter spans the whole workspace. Anchor the settings to the
 // point clicked *within* that ruler, not to its permanently left-aligned DOM wrapper.
 const openAt=(/** @type {Xen.ClientPoint} */ event,/** @type {boolean} */ allowClose)=>{
  const rect=anchor.current?.getBoundingClientRect();
  if(rect)setRequestedLeft(Math.max(0,Math.min(rect.width,event.clientX-rect.left)));
  setOpened(previous=>allowClose?!previous:true);
 };
 /* TAKT-POPUP-02: the menu lives in a fixed layer on <body> (a portal), so no panel below can cover or clip it. It follows the
    ruler on every scroll (any scroller) and resize, opens below or – when there is no room – above, never leaves the window,
    and scrolls inside itself when the analysis is taller than the space. */
 P.useLayoutEffect(()=>{
  if(!opened)return;let raf=0;
  const place=()=>{raf=0;const a=anchor.current,pop=popupRef.current;if(!a)return;const r=a.getBoundingClientRect();
   const w=pop?pop.getBoundingClientRect().width:420,margin=8,below=innerHeight-r.bottom-margin,above=r.top-margin,down=below>=320||below>=above;
   const left=Math.max(margin,Math.min(r.left+requestedLeft,innerWidth-w-margin));
   const next=down?{left,top:Math.max(margin,r.bottom+4),maxHeight:Math.max(160,below-4)}:{left,bottom:Math.max(margin,innerHeight-r.top+4),maxHeight:Math.max(160,above-4)};
   setBox(prev=>prev&&prev.left===next.left&&prev.top===next.top&&prev.bottom===next.bottom&&prev.maxHeight===next.maxHeight?prev:next)};
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(place)};
  place();schedule();
  addEventListener('scroll',schedule,true);addEventListener('resize',schedule);
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;if(ro&&popupRef.current instanceof Element)ro.observe(popupRef.current);
  return()=>{removeEventListener('scroll',schedule,true);removeEventListener('resize',schedule);ro?.disconnect();if(raf)cancelAnimationFrame(raf)};
 },[opened,requestedLeft]);
 P.useEffect(()=>{
  if(!opened)return;
  const inside=(/** @type {Node} */ t)=>anchor.current?.contains(t)||popupRef.current?.contains(t);
  /* a press on a scrollbar (page or panel) is scrolling, not "somewhere else": the menu stays (Firefox reports the scroller as target) */
  const onScrollbar=(/** @type {Xen.MouseInput} */ event)=>{const el=event.target;if(!(el instanceof Element)||el===document.documentElement||el===document.body)return true;const r=el.getBoundingClientRect();
   return (el.scrollHeight>el.clientHeight+1&&event.clientX>=r.left+el.clientLeft+el.clientWidth)||(el.scrollWidth>el.clientWidth+1&&event.clientY>=r.top+el.clientTop+el.clientHeight)};
  const outside=(/** @type {any} */ event)=>{if(!inside(event.target)&&!onScrollbar(event))setOpened(false)};
  const escape=(/** @type {KeyboardEvent} */ event)=>{if(event.key==='Escape')setOpened(false)};
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('keydown',escape,true);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true)};
 },[opened]);
 P.useEffect(()=>{if(!opened)setBox(null)},[opened]);
 const edit=(/** @type {'guideSegments'} */ key,/** @type {Xen.FieldInput} */ event)=>{if(disabled||!onPatch)return;const value=Math.max(1,Math.min(16,Math.round(Number(event.currentTarget.value)||1)));onPatch({[key]:value})};
 const field=(/** @type {'bars' | 'guideSegments'} */ key,/** @type {string} */ label)=>u.jsxs('label',{children:[label,key==='bars'?u.jsx(__XenMaterialBarsInput,{value:meta?.bars??1,disabled:disabled||!onPatch,onCommit:(/** @type {number} */ bars)=>/** @type {NonNullable<typeof onPatch>} */ (onPatch)({bars}),'aria-label':label}):u.jsx('input',{type:'number',min:1,max:16,step:1,value:meta?.[key]??1,disabled:disabled||!onPatch,'aria-label':label,onChange:(/** @type {Xen.FieldInput} */ event)=>edit(/** @type {'guideSegments'} */ (key),event)})]});
 const menu=opened?u.jsxs('div',{ref:popupRef,'data-xwe-meter-menu':'true',className:'xwe-meter-popup xwe-meter-popup-fixed',
  style:{position:'fixed',left:box?.left??-9999,top:box?.top,bottom:box?.bottom,maxHeight:box?.maxHeight,overflowY:'auto',visibility:box?'visible':'hidden'},
  children:[u.jsx('div',{className:'xwe-meter-title','data-xwe-meter-title':true,children:'Taktometer'}),field('bars','Number of Bars'),field('guideSegments','Counts per Bar'),u.jsx('button',{type:'button',className:'xwe-meter-close','data-xwe-meter-close':true,onClick:()=>setOpened(false),title:'Close the Taktometer','aria-label':'Close the Taktometer',children:'×'}),u.jsx(__XenMeterAnalysisPanel,{meta,onPatch,disabled,source,selection,onApplyRange,onListen})]}):null;
 return u.jsxs('div',{ref:anchor,'data-xwe-meter-anchor':'true','data-xwe-meter-visible':String(!!visible),children:[
  u.jsx('canvas',{ref:canvasRef,width:1200,height:18,'data-xen-bar-meter':'true',title:visible?'Taktometer · Drag edges: resize selection (follows Snap) · Drag middle: move selection · Double-click: Golden Move · Left click: play immediately from here (jumps live while playing) · Right click: number of bars and counts':'Left click: play immediately from here',className:visible?'w-full border border-neutral-800 bg-black':'w-full border border-transparent bg-transparent',
   /** @param {Xen.PointerInput} event */
   onPointerDown:event=>{downXRef.current=event.button===0?event.clientX:null},onClick:(/** @type {Xen.MouseInput} */ event)=>{const el=event.currentTarget,rawDx=el.dataset.xweDownX;delete el.dataset.xweDownX;const sx=downXRef.current!=null?downXRef.current:(rawDx!=null&&rawDx!==''?Number(rawDx):null);downXRef.current=null;if(el.dataset.xweSuppressClick==='1'){delete el.dataset.xweSuppressClick;return}if(event.detail>=2)return;if(sx!=null&&Number.isFinite(sx)&&Math.abs(event.clientX-sx)>=4)return;if(disabled||!onSeek)return;const rect=el.getBoundingClientRect();if(rect.width>0)onSeek(Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)))},
   /** @param {Xen.MouseInput} event */
   onContextMenu:event=>{if(!visible)return;event.preventDefault();openAt(event,false)}}),
  visible&&menu&&typeof document!=='undefined'?ao.createPortal(menu,document.body):null
 ]});
}

/* SONG-PARTS-01: coloured strip of the whole upload above the overview. Letters by order of appearance (A, B, C …),
   a returning part has its letter and colour again. Click = blue view range and purple mask on the part (whole bars),
   Taktometer = its bars, segments per bar and BPM. No meter = one part, 1 bar, 1 segment. Runs in a Blob worker, once per audio. */
/** @type {WeakMap<Xen.SourceAsset, Promise<import('../ts/wave/songParts').SongAnalysis | import('../ts/wave/songParts').SongRefusal>>} running and finished analyses */
const __xenSongPartsCache=new WeakMap();
/* the latest finished strip analysis, so the Taktometer can count a mask the way its song part is counted */
/** @type {{ asset: Xen.SourceAsset; result: import('../ts/wave/songParts').SongAnalysis } | null} */
let __xenSongPartsLatest=null;
/* SONG-PARTS-REORDER-01: revision-indexed Song Parts snapshots keyed by Wave Editor doc.id + history depth,
   so rearranging parts and pressing Undo/Redo restores both audio and the colourful strip instantaneously. */
/** @type {Map<string, import('../ts/wave/songParts').PartsSnapshot>} key `<docId>:r<revision>` and `<docId>:d<undo depth>` */
const __xenSongPartsRevMap=new Map();
/**
 * @param {string} k
 * @param {import('../ts/wave/songParts').PartsSnapshot} snap
 */
function __xenSongPartsPutSnap(k,snap){
 __xenSongPartsRevMap.delete(k);
 __xenSongPartsRevMap.set(k,snap);
 while(__xenSongPartsRevMap.size>96){const first=__xenSongPartsRevMap.keys().next().value;__xenSongPartsRevMap.delete(/** @type {string} */ (first));}
}
/**
 * @param {string | null | undefined} docId
 * @param {number} depth number of undo steps
 * @param {import('../ts/wave/songParts').PartsSnapshot | null} snap
 * @param {number | null} [revision]
 */
function __xenSongPartsSaveRevSnap(docId,depth,snap,revision=null){
 if(!docId||!snap)return;
 if(Number.isInteger(revision))__xenSongPartsPutSnap(docId+':r'+revision,snap);
 if(Number.isInteger(depth))__xenSongPartsPutSnap(docId+':d'+depth,snap);
}
/**
 * @param {{ id?: string; revision?: number; history?: { past?: any[] } } | null | undefined} wMeta what the Wave Editor writes onto its recordings
 * @returns {import('../ts/wave/songParts').PartsSnapshot | null}
 */
function __xenSongPartsLoadRevSnap(wMeta){
 if(!wMeta?.id)return null;
 if(Number.isInteger(wMeta.revision)){
  const byRev=__xenSongPartsRevMap.get(wMeta.id+':r'+wMeta.revision);
  if(byRev)return byRev;
 }
 const depth=wMeta.history?.past?.length??0;
 return __xenSongPartsRevMap.get(wMeta.id+':d'+depth)||null;
}
/** @param {{ id?: string; history?: { past?: any[] } } | null | undefined} meta */
function __xenSongPartsHasUndoSnap(meta){
 if(!meta?.id||!(/** @type {number} */ (meta.history?.past?.length)>0))return false;
 return __xenSongPartsRevMap.has(meta.id+':d'+(/** @type {{ past: any[] }} */ (meta.history).past.length-1));
}
/* MT-SONGPARTS-01: the parts (working copy, else analysis) and their sections of an audio, compact and in seconds of that audio,
   for "Send to Multitrack": the clip then shows them (parts in the middle band, sections at the bottom). Only when the sent
   audio has the analysed length (an edit that changes the length would move every part). */
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @param {number} [durationSec]
 * @returns {import('../ts/wave/songParts').TravellingParts | null}
 */
function __xenSongPartsExport(asset,durationSec){
 if(!asset)return null;const sp=__xenSongPartsLatest,result=sp&&sp.asset===asset?sp.result:__xenSongPartsEdit.loadResult(asset);
 if(!result?.ok||!result.parts?.length||(Number.isFinite(durationSec)&&Math.abs(/** @type {number} */ (durationSec)-result.durationSec)>.05))return null;
 const E=__xenSongPartsEdit,parts=E.current(asset,result).parts,r3=(/** @type {number} */ t)=>Math.round(t*1000)/1000;
 if(parts.length<2&&!(/** @type {import('../ts/wave/songParts').PartSection[]} */ (parts[0]?.subParts)?.length>1))return null;
 return {v:1,durationSec:r3(result.durationSec),parts:parts.slice(0,256).map(p=>({s:r3(p.startSec),e:r3(p.endSec),l:E.markedTag(p).slice(0,6),...(p.name?{n:E.displayName(p)}:{}),c:p.color||E.colorOf(p.label),...(p.occColor?{o:p.occColor}:{}),
  subs:(/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts)?.length>1?/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts):[]).slice(0,64).map((q,k)=>({s:r3(q.startSec),e:r3(q.endSec),l:String(q.tag||(p.label+(k+1))).slice(0,6),...(p.name?{n:E.sectionName(p,q)}:{}),c:q.shade??E.shade(p.color||E.colorOf(p.label),k)}))}))};
}
globalThis.__xenSongPartsExport=__xenSongPartsExport;
/* SONG-PART-TAGS-01/02: which song part / section a mask is (containment, see __xenSongPartsEdit.unitForRange): the designation for
   the sent title and its two colours – main = the kind's colour (letter), sub = the section shade, else the repetition colour,
   else the main colour again. null = the mask spans parts (a free loop keeps its plain title). Only songs with real parts. */
/**
 * @param {Xen.SourceAsset | null | undefined} asset
 * @param {import('../ts/wave/editorAndPaint').SecondsRange | null | undefined} range
 * @returns {import('../ts/wave/songParts').PartTitle | null}
 */
function __xenSongPartForRange(asset,range){
 if(!asset||!range||!(range.durationSec>0))return null;const sp=__xenSongPartsLatest,result=sp&&sp.asset===asset?sp.result:__xenSongPartsEdit.loadResult(asset);
 if(!result?.ok||!result.parts?.length)return null;
 const E=__xenSongPartsEdit,parts=E.current(asset,result).parts;if(parts.length<2&&!(/** @type {import('../ts/wave/songParts').PartSection[]} */ (parts[0]?.subParts)?.length>1))return null;
 const hit=E.unitForRange(parts,range.startSec,range.startSec+range.durationSec);if(!hit)return null;
 const p=hit.part,q=hit.sub,main=p.color||E.colorOf(p.label);
 return q?{tag:q.tag,main,sub:q.shade||main,name:E.sectionName(p,q)}:{tag:p.tag||p.label,main,sub:p.occColor||main,name:E.plainName(p)};
}
/* MT-SONGPARTS-02: a Multitrack clip opened in the Wave Editor brings its parts along: the strip shows them at once (no analysis),
   on the bar grid of the Multitrack project (its tempo and bar, counted from where the clip sits). Stored like an analysis. */
/** @returns {import('../ts/wave/songParts').SongAnalysis | null} */ function __xenSongPartsFromRoundTrip(/** @type {Xen.SourceAsset | null | undefined} */ asset){
 const inc=globalThis.__XenMultitrackRoundTrip?.incomingSongParts?.();if(!inc||!asset?.monoSamples?.length||!(inc.bpm>0))return null;
 const D=Number(asset.originalDuration)||asset.monoSamples.length/asset.sampleRate;if(Math.abs(D-inc.durationSec)>.05)return null;
 const spb=60/inc.bpm,bpb=Math.max(.5,Number(inc.beatsPerBar)||4),S=Math.max(1,Math.round(bpb)),sb=Number(inc.startBeat)||0,r3=(/** @type {number} */ t)=>Math.round(t*1000)/1000;
 const lines=(/** @type {number} */ first,/** @type {number} */ step)=>{const /** @type {number[]} */ out=[];for(let t=first;t<=D+1e-6;t+=step)out.push(r3(t));return out};
 const grid={bars:lines(((bpb-(sb%bpb))%bpb)*spb,bpb*spb),segments:lines(((1-(sb%1))%1)*spb,spb),barSec:bpb*spb,segmentsPerBar:S};
 /* SONG-PART-TAGS-01: a clip part reads "A2" (kind A, 2nd time): the kind is the letter, the kind's name drops the repetition number */
 const kindOf=(/** @type {string} */ l)=>(String(l||'').match(/^[A-Z]/)||['A'])[0],kindName=(/** @type {import('../ts/wave/songParts').TravellingPart} */ q)=>q.n&&/\d/.test(String(q.l))?String(q.n).replace(/\s\d{1,2}′?\*?$/,''):q.n;
 /* SONG-PART-VARIANTS-01: "B2′" is a variant of the first B without ′ ("?" = uncertain); the reason does not travel */
 const plain=(/** @type {string} */ l)=>inc.parts.findIndex(q=>kindOf(q.l)===kindOf(l)&&!String(q.l).includes('′'));
 /** @type {(l: string) => { relation?: import('../ts/wave/songParts').PartRelationLink }} */
 const relationOf=l=>String(l).includes('′')?{relation:{to:plain(l),kind:'variant',transpose:0,changed:[],confidence:String(l).includes('?')?'open':'likely'}}:{};
 const E=__xenSongPartsEdit,parts=E.normalize(inc.parts.map((q,id)=>({id,...relationOf(q.l),startSec:q.s,endSec:q.e,label:kindOf(q.l),segmentsPerBar:S,cuts:(q.subs||[]).slice(1).map(r=>r.s)})),grid,D);
 const /** @type {import('../ts/wave/songParts').SongAnalysis} */ result={ok:true,rhythmic:true,fromMultitrack:true,durationSec:D,grid,segmentsPerBar:S,bpm:inc.bpm,parts};E.saveResult(asset,result);
 const seen=new Set();for(const q of inc.parts){const k=kindOf(q.l),nm=kindName(q);if(seen.has(k))continue;seen.add(k);if(nm||(q.c&&q.c!==E.colorOf(k)))E.setKind(asset,k,{...(nm?{name:nm}:{}),...(q.c&&q.c!==E.colorOf(k)?{color:q.c}:{})})}
 return result;
}
/* the last numbers typed into "Subdivide every / evenly" (for the next menu) and the parser for bar counts: 7, 1.5, 1,5, 3/2 */
const __xenSongSubdivideLast={every:'2',even:'4'};
/**
 * @param {string | number | null | undefined} v
 * @returns {number}
 */
function __xenParseBarsNumber(v){const t=String(v??'').trim().replace(',','.'),f=/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t);
 const n=f?Number(f[1])/Number(f[2]):/^\d*\.?\d+$/.test(t)?Number(t):NaN;return Number.isFinite(n)&&n>0?n:NaN}
/* KEY-02: the Wave Editor's analysis (pitch lines -> root in Hz, tuning system, scale; 015b) on one part, in its own worker.
   At most 2 minutes (the middle of a longer part). Only on request, one part after the other – never on upload. */
/** @returns {Promise<import('../ts/wave/songParts').PitchLines>} */ function __xenPartTonal(/** @type {Xen.SourceAsset} */ asset,/** @type {{ startSec: number; endSec: number }} */ part,/** @type {import('../ts/runtime/job').JobControl} */ {signal,onProgress}={}){
 const wa=__xenLoadChunk('wave-analysis'),sr=asset.sampleRate,L=part.endSec-part.startSec,max=wa.MAX_SEC||120;
 const a=part.startSec+Math.max(0,(L-max)/2),b=Math.min(part.endSec,a+max);
 if(b-a<4)return Promise.resolve({startSec:part.startSec,endSec:part.endSec,fromSec:a,toSec:b,ok:false,note:'shorter than 4 s'});
 const mono=asset.monoSamples.slice(Math.floor(a*sr),Math.min(asset.monoSamples.length,Math.ceil(b*sr)));
 return /** @type {Promise<import('../ts/wave/songParts').PitchLines>} */ (/** @type {Promise<import('../ts/wave/songParts').TonalAnswer>} */ (wa.run(mono,sr,{signal,onProgress})).then(res=>{const t=res?.tonal,ok=!!(t&&!t.none&&t.tuning?.length),r2=(/** @type {number} */ v)=>Math.round(v*100)/100;
  return {startSec:part.startSec,endSec:part.endSec,fromSec:a,toSec:b,analyzedAt:Date.now(),ok,note:ok?null:(t?.none?'no pitch grid fits clearly':res?.tonalNote||'no stable pitches'),
   root:ok?{hz:t.root.hz,name:t.root.name,approx:!!t.root.approx,cents:t.root.cents,confidence:t.root.confidence}:null,
   tuning:ok?{id:t.tuning[0].id,label:t.tuning[0].label,confidence:t.tuning[0].confidence}:null,concertA:ok?t.concertA:null,
   scale:ok&&t.scale?{name:t.scale.name,confidence:t.scale.confidence,alternatives:(t.scale.alternatives||[]).map((/** @type {{ name: string; rootHz: number }} */ x)=>x.name+' on '+x.rootHz+' Hz')}:null,
   degrees:ok?t.degrees:null,degreeCount:ok?t.degreeCount:null,bpm:res?.bpm?r2(res.bpm.bpm):null}}));
}
/* chroma key (KEY-01) and pitch-line result (KEY-02) side by side: same root / root inside the key / different */
/**
 * @param {import('../ts/wave/songParts').KeyReading | null} key
 * @param {import('../ts/wave/songParts').PitchLines | null} tonal
 */
function __xenTonalAgreement(key,tonal){return __XenTs_songStructure.tonalAgreement(key,tonal)}
/** @param {import('../ts/wave/songParts').PitchLines | null} t */
function __xenTonalText(t){if(!t)return '';if(!t.ok)return 'pitch lines: '+(t.note||'not determined');const pct=(/** @type {number | undefined} */ v)=>Math.round((v||0)*100)+' %';
 return 'pitch lines: '+(t.root.hz>=100?t.root.hz.toFixed(1):t.root.hz.toFixed(2))+' Hz '+(t.root.approx?'≈ ':'= ')+t.root.name+' · '+(t.scale?.name||'no single scale')+' · '+t.tuning.label+' ('+pct(t.scale?.confidence??t.root.confidence)+')'}
/* TAKT-SNAP-06: single source of truth for purple loop-mask snapping:
   - Bar     = ALWAYS what the Taktometer currently displays as 1 Bar (d0 / bars, or beatsPerBar * 60 / bpm from a caret),
               snapped onto the Taktometer's own bar lines (s0 + m * barSec). Never overridden by the static song-parts bar grid.
   - Segment = ALWAYS what the Taktometer currently displays as 1 Segment (barSec / guideSegments),
               snapped onto the Taktometer's own segment lines (s0 + m * segSec).
   - Beat    = ALWAYS derived from the automatic analysis's BPM / tracked beat grid (sp.result.grid.segments,
               else 60 / sp.result.bpm, else Taktometer beat fallback), independent of Taktometer Bar / Segment edits.
   - Off     = free; Taktometer keeps its bar count and stretches over the mask.
   File start (0) and end (total) are always reachable (FILE-EDGE-01), and the Taktometer count updates without warping barSec / BPM. */
/**
 * @param {Partial<import('../ts/wave/songParts').TaktometerSettings> | null | undefined} meta
 * @param {import('../ts/wave/songParts').MaskGesture | null | undefined} drag
 * @returns {import('../ts/wave/songParts').TaktometerUnits | null}
 */
function __xenTaktometerUnits(meta,drag){
 if(!meta)return null;
 const S=Math.max(1,Math.round(Number(meta.guideSegments)||1));
 const bars=__xenAudioMaterialBars(meta.bars??1);
 const d0=Number(drag?.originalMask?.durationSec)||0;
 let barSec=0;
 if(d0>0)barSec=d0/bars;
 else if(Number(meta.bpm)>0){const bpb=Math.max(1,Math.round(Number(meta.beatsPerBar)||S));barSec=bpb*60/Number(meta.bpm)}
 if(!(barSec>0)||!Number.isFinite(barSec))return null;
 return {S,bars,barSec,segSec:barSec/S};
}
/**
 * @param {Partial<import('../ts/wave/songParts').TaktometerSettings> | null | undefined} meta
 * @param {import('../ts/wave/songParts').MaskGesture | null | undefined} drag
 */
function __xenMaskSegSec(meta,drag){return __xenTaktometerUnits(meta,drag)?.segSec||0}
/**
 * @param {Partial<import('../ts/wave/songParts').TaktometerSettings> | null | undefined} meta
 * @param {import('../ts/forge/materialIntake').IntakeSource | null | undefined} source
 */
function __xenBeatsPerBar(meta,source){
 const sp=__xenSongPartsLatest,a=sp&&source&&sp.asset===source.sourceAsset?Number(sp.result?.grid?.segmentsPerBar||sp.result?.segmentsPerBar):NaN;
 if(Number.isFinite(a)&&a>=1)return Math.round(a);
 const S=Math.max(1,Math.round(Number(meta?.guideSegments)||1)),b=Number(meta?.beatsPerBar);
 if(Number.isFinite(b)&&b>=1&&Math.round(b)!==S&&S%Math.round(b)===0)return Math.round(b);
 return S>4&&S%4===0?4:S>3&&S%3===0?3:S;
}
/**
 * @param {import('../ts/forge/materialIntake').IntakeSource | null | undefined} source
 * @returns {import('../ts/wave/songParts').SongGrid | null}
 */
function __xenAnalysisBeatGrid(source){
 const sp=__xenSongPartsLatest;
 if(!sp||!source||sp.asset!==source.sourceAsset||!sp.result?.ok)return null;
 const g=sp.result.grid;
 if(sp.result.rhythmic&&/** @type {number} */ (g?.segments?.length)>=2)return /** @type {import('../ts/wave/songParts').SongGrid} */ (g);
 return null;
}
/**
 * Seconds of one beat: the tempo of the analysis, else the Taktometer.
 * @param {Partial<import('../ts/wave/songParts').TaktometerSettings> | null | undefined} meta
 * @param {import('../ts/wave/songParts').MaskGesture | null | undefined} drag
 * @param {import('../ts/forge/materialIntake').IntakeSource | null | undefined} source
 */
function __xenBeatStepSec(meta,drag,source){
 const sp=__xenSongPartsLatest;
 if(sp&&source&&sp.asset===source.sourceAsset&&Number(sp.result?.bpm)>0)return 60/Number(sp.result.bpm);
 const u=__xenTaktometerUnits(meta,drag);
 if(u)return u.barSec/Math.max(1,__xenBeatsPerBar(meta,source));
 return Number(meta?.bpm)>0?60/Number(/** @type {{ bpm?: number }} */ (meta).bpm):0;
}
/**
 * Even steps of `unit` seconds, counted from where the gesture began.
 * @param {import('../ts/wave/editorAndPaint').SecondsRange} range
 * @param {import('../ts/wave/songParts').MaskGesture} drag
 * @param {number} unit
 * @param {number} total
 * @returns {import('../ts/wave/editorAndPaint').SecondsRange}
 */
function __xenSnapLattice(range,drag,unit,total){
 if(!range||!drag||!(unit>0))return range;
 const lim=Number.isFinite(total)&&total>0?total:Infinity;
 const o=/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ (drag.originalMask),hasOrig=!!o&&Number(o.durationSec)>0;
 const anchorRaw=Number(drag.anchorTime),anchor=Math.max(0,Math.min(lim,Number.isFinite(anchorRaw)?anchorRaw:range.startSec));
 const s0=hasOrig?o.startSec:anchor;
 const e0=hasOrig?o.startSec+o.durationSec:anchor;
 if(drag.mode==='move'){
  const d=range.durationSec;if(!hasOrig||!(d>0))return range;
  let k=Math.round((range.startSec-s0)/unit);
  while(k<0&&s0+k*unit<-1e-6)k++;
  while(k>0&&s0+k*unit+d>lim+1e-6)k--;
  const ns=Math.max(0,Math.min(lim-d,s0+k*unit));
  return {startSec:ns,durationSec:d};
 }
 if(drag.mode==='resize-end'){
  const room=Math.max(0,lim-s0);
  let k=Math.max(1,Math.round((range.startSec+range.durationSec-s0)/unit));
  while(k>1&&k*unit>room+1e-6)k--;
  const d=Math.min(k*unit,room);
  return {startSec:s0,durationSec:Math.max(.05,d)};
 }
 if(drag.mode==='resize-start'){
  const minDur=Math.min(e0,.05);
  let m=Math.round((range.startSec-s0)/unit);
  while(s0+m*unit<-1e-6)m++;
  while(s0+m*unit>e0-minDur+1e-6&&s0+(m-1)*unit>=-1e-6)m--;
  let ns=Math.max(0,s0+m*unit);
  if(e0-ns<minDur-1e-6)ns=Math.max(0,e0-minDur);
  return {startSec:ns,durationSec:Math.max(.05,e0-ns)};
 }
 // drag.mode === 'new': anchor is where the pointer went down ("Start = 1" when dragging right)
 const dragLeft=range.startSec<anchor-1e-9;
 if(dragLeft){
  const room=Math.max(0,anchor);
  let k=Math.max(1,Math.round((anchor-range.startSec)/unit));
  while(k>1&&k*unit>room+1e-6)k--;
  const d=Math.min(k*unit,room);
  return {startSec:Math.max(0,anchor-d),durationSec:Math.max(.05,d)};
 }
 const room=Math.max(0,lim-anchor);
 let k=Math.max(1,Math.round((range.startSec+range.durationSec-anchor)/unit));
 while(k>1&&k*unit>room+1e-6)k--;
 const d=Math.min(k*unit,room);
 return {startSec:anchor,durationSec:Math.max(.05,d)};
}
/**
 * @param {number} durationSec
 * @param {import('../ts/wave/songParts').TaktometerUnits | null} units
 * @param {import('../ts/wave/songParts').SnapMode} mode
 */
function __xenTaktCountPatch(durationSec,units,mode){
 if(!units||!(durationSec>0))return null;
 const exactSegs=durationSec/units.segSec,rounded=Math.round(exactSegs);
 const tol=mode==='beat'?.025:.005;
 const segs=(rounded>=1&&Math.abs(exactSegs-rounded)<=tol)?rounded:Math.max(units.S/64,exactSegs);
 return __xenMeterAnalysis.metaPatch(segs,units.S,durationSec);
}
/* SNAP-ALL-01: the ONE snap for every drag of the purple loop mask. The import view (RGe) and the open Wave Editor (W01, option snapMask)
   both call this, so Bar / Beat / Segment always step and only Off is free. drag = {mode:'new'|'move'|'resize-start'|'resize-end',
   anchorTime, originalMask, state:{}} (state lives for one gesture); ctx = {source, total, exportMeta, onMetaPatch}. */
/**
 * @param {import('../ts/wave/editorAndPaint').SecondsRange} range
 * @param {import('../ts/wave/songParts').MaskGesture} drag
 * @param {import('../ts/wave/songParts').MaskGestureContext | null | undefined} ctx
 * @returns {import('../ts/wave/editorAndPaint').SecondsRange}
 */
function __xenSnapMaskGesture(range,drag,ctx){
 const mode=__xenSongPartsEdit.snapMode();if(!range||!drag||mode==='off')return range;
 const st=drag.state||(drag.state={}),m=ctx?.exportMeta;
 if(!st.meta0&&m)st.meta0={bars:m.bars,guideSegments:m.guideSegments,beatsPerBar:m.beatsPerBar,bpm:m.bpm};
 const total=Number(ctx?.total),lim=Number.isFinite(total)&&total>0?total:Infinity;
 const units=__xenTaktometerUnits(st.meta0,drag);
 let V=range;
 const mixedGrid=__xenAnalysisBeatGrid(ctx?.source);
 const mapped=mixedGrid?.mixed&&(mode==='bar'||mode==='beat');
 if(mapped){
  const edge=drag.mode==='resize-start'?'start':drag.mode==='resize-end'?'end':drag.mode==='move'?'move':'both';
  V=__xenSongPartsEdit.snapRange(range,mixedGrid,mode,edge,lim,drag.mode==='new'?drag.anchorTime:null);
 }else if(mode==='bar'||mode==='count'||mode==='segment'){
  const unit=units?(mode==='bar'?units.barSec:units.segSec):0;
  if(unit>0)V=__xenSnapLattice(range,drag,unit,lim);
 }else if(mode==='beat'){
  const beatGrid=__xenAnalysisBeatGrid(ctx?.source);
  if(beatGrid){
   const edge=drag.mode==='resize-start'?'start':drag.mode==='resize-end'?'end':drag.mode==='move'?'move':'both';
   V=__xenSongPartsEdit.snapRange(range,beatGrid,'beat',edge,lim,drag.mode==='new'?drag.anchorTime:null);
  }else{
   const beatSec=__xenBeatStepSec(st.meta0,drag,ctx?.source);
   if(beatSec>0)V=__xenSnapLattice(range,drag,beatSec,lim);
  }
 }
 /* FILE-EDGE-01: the start and the end of the AUDIO are always snap points so the full file stays reachable without squeezing the Taktometer. */
 const raw=range;
 if(Number.isFinite(total)&&total>0){
  const end=V.startSec+V.durationSec,rawEnd=raw.startSec+raw.durationSec;let s=V.startSec,e=end;
  if(drag.mode==='move'){
   if(raw.startSec<=1e-6||(raw.startSec<s&&s-raw.startSec>raw.startSec)){s=0;e=V.durationSec}
   else if(rawEnd>=total-1e-6||(rawEnd>end&&rawEnd-end>total-rawEnd)){e=total;s=Math.max(0,total-V.durationSec)}
  }else{
   const anchor=Number(drag.anchorTime);
   const dragLeft=drag.mode==='new'&&Number.isFinite(anchor)&&raw.startSec<anchor-1e-9;
   const movesEnd=drag.mode==='resize-end'||(drag.mode==='new'&&!dragLeft);
   const movesStart=drag.mode==='resize-start'||dragLeft;
   if(movesEnd&&(rawEnd>=total-1e-6||(rawEnd>end&&rawEnd-end>total-rawEnd)))e=total;
   if(movesStart&&(raw.startSec<=1e-6||(raw.startSec<s&&s-raw.startSec>raw.startSec)))s=0;
  }
  if(s!==V.startSec||e!==end)V={startSec:Math.max(0,s),durationSec:Math.max(.05,Math.min(total,e)-Math.max(0,s))};
 }
 // TAKT-SNAP-01/04: the Taktometer count follows the stepped window without warping barSec / BPM
 let patch=drag.mode!=='move'?__xenTaktCountPatch(V.durationSec,units,mode):null;
 if(mapped&&drag.mode!=='move'){
  const a=V.startSec,b=a+V.durationSec;
  const runs=st.meterRuns??(st.meterRuns=__XenTs_songStructure.meterRuns(mixedGrid));
  const run=runs.find(q=>a>=q.startSec-.035&&b<=q.endSec+.035);
  const ticks=mixedGrid.segments;
  const i=ticks.findIndex(t=>Math.abs(t-a)<.035),j=ticks.findIndex(t=>Math.abs(t-b)<.035);
  // A single Taktometer cannot encode several meters. Preserve the count
  // total across a change on the existing counting scale.
  if(i>=0&&j>i)patch=__xenMeterAnalysis.metaPatch(j-i,run?.segmentsPerBar||units?.S||mixedGrid.segmentsPerBar,V.durationSec);
  else if(run)patch=__xenMeterAnalysis.metaPatch(V.durationSec*run.bpm/60,run.segmentsPerBar,V.durationSec);
 }
 if(patch){const key=patch.guideSegments+':'+patch.bars+':'+V.durationSec.toFixed(4);if(key!==st.countKey){st.countKey=key;st.patched=true;ctx?.onMetaPatch?.(patch)}}
 return V;
}
/* SNAP-ALL-01: a cancelled gesture (Esc, blur, pointercancel) also gives the Taktometer its count back */
/**
 * @param {import('../ts/wave/songParts').MaskGesture | null | undefined} drag
 * @param {import('../ts/wave/songParts').MaskGestureContext | null | undefined} ctx
 */
function __xenSnapMaskCancel(drag,ctx){
 const st=drag?.state,m=st?.meta0;if(!st?.patched||!m)return;st.patched=false;st.countKey=null;
 const /** @type {Partial<import('../ts/wave/songParts').TaktometerSettings>} */ patch={};for(const k of /** @type {(keyof import('../ts/wave/songParts').TaktometerSettings)[]} */ (['bars','guideSegments','beatsPerBar','bpm']))if(Number.isFinite(Number(m[k]))&&m[k]!=null)patch[k]=m[k];
 if(Object.keys(patch).length)ctx?.onMetaPatch?.(patch);
}
/* SONG-PART-COLOR-RACK-01: Pinktrack HSV palette rack (2D saturation/value + 360° rainbow hue) + Pipette (EyeDropper) */
function __xenPartClamp01(/** @type {number} */ v){return Math.max(0,Math.min(1,v))}
/**
 * @typedef {{ h: number, s: number, v: number }} PartHsv hue 0…360, the others 0…1
 * @param {PartHsv} colour
 */
function __xenPartHsvToHex({h,s,v}){const H=((h%360)+360)%360,c=v*s,x=c*(1-Math.abs((H/60)%2-1)),m=v-c;let r=0,g=0,b=0;H<60?[r,g,b]=[c,x,0]:H<120?[r,g,b]=[x,c,0]:H<180?[r,g,b]=[0,c,x]:H<240?[r,g,b]=[0,x,c]:H<300?[r,g,b]=[x,0,c]:[r,g,b]=[c,0,x];const f=(/** @type {number} */ n)=>Math.round((n+m)*255).toString(16).padStart(2,'0');return '#'+f(r)+f(g)+f(b)}
function __xenPartHexToHsv(/** @type {string} */ hex){const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim());if(!m)return {h:198,s:.8,v:.9};const n=m[1],r=parseInt(n.slice(0,2),16)/255,g=parseInt(n.slice(2,4),16)/255,b=parseInt(n.slice(4,6),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d>1e-4){h=mx===r?60*(((g-b)/d)%6):mx===g?60*((b-r)/d+2):60*((r-g)/d+4);if(h<0)h+=360}return {h,s:mx<=0?0:d/mx,v:mx}}
/** @param {{ color: string, label: string, onChange?: (hex: string) => void }} props */
function __XenSongPartColorRack({color,label,onChange}){
 const h=P.createElement,safeHex=/^#[0-9a-f]{6}$/i.test(String(color||''))?String(color).toLowerCase():'#38bdf8';
 const [hsv,setHsv]=P.useState(()=>__xenPartHexToHsv(safeHex));
 const svRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),hueRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),nativeRef=P.useRef(/** @type {HTMLInputElement | null} */ (null)),hsvRef=P.useRef(hsv);hsvRef.current=hsv;
 P.useEffect(()=>{
  const curHex=__xenPartHsvToHex(hsvRef.current);
  if(curHex.toLowerCase()===safeHex)return;
  const parsed=__xenPartHexToHsv(safeHex);
  setHsv(prev=>({h:parsed.s<1e-3||parsed.v<1e-3?prev.h:parsed.h,s:parsed.s,v:parsed.v}));
 },[safeHex]);
 const apply=P.useCallback((/** @type {PartHsv} */ next)=>{
  const norm={h:((next.h%360)+360)%360,s:__xenPartClamp01(next.s),v:__xenPartClamp01(next.v)};
  hsvRef.current=norm;setHsv(norm);onChange?.(__xenPartHsvToHex(norm));
 },[onChange]);
 const pickAt=P.useCallback((/** @type {number} */ clientX,/** @type {number} */ clientY)=>{
  const rect=svRef.current?.getBoundingClientRect();
  if(!rect||rect.width<=0||rect.height<=0)return;
  apply({...hsvRef.current,s:__xenPartClamp01((clientX-rect.left)/rect.width),v:__xenPartClamp01(1-(clientY-rect.top)/rect.height)});
 },[apply]);
 const pickHueAt=P.useCallback((/** @type {number} */ clientX)=>{
  const rect=hueRef.current?.getBoundingClientRect();
  if(!rect||rect.width<=0)return;
  const frac=__xenPartClamp01((clientX-rect.left)/rect.width);
  apply({...hsvRef.current,h:frac>=1?359.9:frac*360});
 },[apply]);
 const openPipette=P.useCallback(()=>{
  if(typeof window!=='undefined'&&typeof window.EyeDropper==='function'){
   try{
    new window.EyeDropper().open().then(res=>{if(res?.sRGBHex)onChange?.(String(res.sRGBHex).toLowerCase())},()=>{});
    return;
   }catch{}
  }
  nativeRef.current?.click();
 },[onChange]);
 const hueDeg=Math.round(hsv.h),hueBg=`hsl(${hueDeg} 100% 50%)`;
 return h('div',{className:'xwe-song-color-rack','data-xwe-song-color-rack':true},
  h('div',{className:'xwe-song-color-head'},
   h('span',{className:'xwe-song-color-readout'},
    h('span',{className:'xwe-song-color-preview',style:{background:safeHex}}),
    h('span',{className:'xwe-song-color-hex'},safeHex.toUpperCase())),
   h('span',{className:'xwe-song-color-tools'},
    h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small xwe-song-color-pipette','data-xwe-song-pipette':true,title:'Pick any colour from screen (Pipette)',onClick:openPipette},
     h('svg',{className:'xwe-song-pipette-icon','aria-hidden':true,viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round'},
      h('path',{d:'M14.8 3.2a2.1 2.1 0 0 1 3 3l-2.1 2.1.7.7-1.4 1.4-4.2-4.2 1.4-1.4.7.7 1.9-2.3Z'}),
      h('path',{d:'M11.6 7.4 4.8 14.2a1.8 1.8 0 0 0-.5 1.1L4 17l1.7-.3a1.8 1.8 0 0 0 1.1-.5l6.8-6.8'})),
     h('span',null,'Pipette')),
    h('input',{ref:nativeRef,type:'color',tabIndex:-1,className:'xwe-song-color-native-hidden','data-xwe-song-colour-free':true,'aria-label':'Any colour for '+label,value:safeHex,onChange:(/** @type {Xen.FieldInput} */ e)=>onChange?.(e.currentTarget.value)}))),
  h('div',{ref:svRef,className:'xwe-song-color-sv','data-xwe-song-color-sv':true,style:{backgroundColor:hueBg,backgroundImage:'linear-gradient(to top, #000 0%, transparent 100%), linear-gradient(to right, #fff 0%, transparent 100%)'},
   onPointerDown:(/** @type {Xen.PointerInput} */ e)=>{e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}pickAt(e.clientX,e.clientY)},
   onPointerMove:(/** @type {Xen.PointerInput} */ e)=>{if(e.currentTarget.hasPointerCapture?.(e.pointerId))pickAt(e.clientX,e.clientY)}},
   h('span',{className:'xwe-song-color-thumb',style:{left:(hsv.s*100)+'%',top:((1-hsv.v)*100)+'%'}})),
  h('div',{ref:hueRef,role:'slider',tabIndex:0,'aria-label':'Hue for '+label,'aria-valuemin':0,'aria-valuemax':360,'aria-valuenow':hueDeg,'data-xwe-song-color-hue':true,className:'xwe-song-color-hue-bar',
   onPointerDown:(/** @type {Xen.PointerInput} */ e)=>{e.preventDefault();try{e.currentTarget.setPointerCapture(e.pointerId)}catch{}pickHueAt(e.clientX)},
   onPointerMove:(/** @type {Xen.PointerInput} */ e)=>{if(e.currentTarget.hasPointerCapture?.(e.pointerId))pickHueAt(e.clientX)},
   onKeyDown:(/** @type {Xen.KeyInput} */ e)=>{const step=e.shiftKey?15:3;if(e.key==='ArrowRight'||e.key==='ArrowUp'){e.preventDefault();apply({...hsvRef.current,h:(hsvRef.current.h+step)%360})}else if(e.key==='ArrowLeft'||e.key==='ArrowDown'){e.preventDefault();apply({...hsvRef.current,h:(hsvRef.current.h-step+360)%360})}}},
   h('span',{className:'xwe-song-color-hue-thumb',style:{left:(hsv.h/360*100)+'%',background:hueBg}})));
}
/**
 * @param {object} props
 * @param {import('../ts/forge/materialIntake').IntakeSource | null} props.source
 * @param {import('../ts/forge/materialIntake').IntakeSelection | null} props.selection
 * @param {(part: import('../ts/wave/songParts').LoopChoice) => void} [props.onSelectPart]
 * @param {(patch: import('../ts/wave/songParts').TaktometerSettings) => void} [props.onPatch]
 * @param {(seconds: number) => boolean | undefined} [props.onCue] true = the place lies in the mask
 * @param {(request: import('../ts/wave/songParts').ReorderRequest) => import('../ts/wave/songParts').PartAudioAnswer} [props.onReorderParts]
 * @param {(request: import('../ts/wave/songParts').PartAudioRequest) => import('../ts/wave/songParts').PartAudioAnswer} [props.onDuplicatePart]
 * @param {(request: import('../ts/wave/songParts').PartAudioRequest) => import('../ts/wave/songParts').PartAudioAnswer} [props.onDeletePart]
 * @param {() => string | boolean | void} [props.onUndoReorder]
 * @param {boolean} [props.canUndoReorder]
 */
function __XenSongPartsStrip({source,selection,onSelectPart,onPatch,onCue,onReorderParts,onDuplicatePart,onDeletePart,onUndoReorder,canUndoReorder=false}){
 const h=P.createElement,asset=source?.sourceAsset??null;
 const [state,setState]=P.useState(/** @type {import('../ts/forge/labState').SongPartsState} */ ({asset:null,status:'idle',result:null,error:''})),[nonce,setNonce]=P.useState(0);
 /* SONG-PARTS-MANUAL-01: no analysis on upload. A song analysed before shows its stored parts at once (persistent memory);
    otherwise the strip waits ('ready') until it is clicked. ↻ analyses again. Running jobs are shared per audio object. */
 const runRef=P.useRef(0),autoRef=P.useRef(/** @type {((fresh: boolean) => void) | null} */ (null)),E0=__xenSongPartsEdit;
 P.useEffect(()=>{const id=++runRef.current;
  if(!asset?.monoSamples?.length){setState({asset:null,status:'idle',result:null,error:''});return}
  const wMeta=asset.__waveEditorW01;
  const revSnap=__xenSongPartsLoadRevSnap(wMeta);
  if(revSnap?.result){
   E0.saveResult(asset,revSnap.result);
   if(Array.isArray(revSnap.parts))E0.save(asset,revSnap.parts);
   if(revSnap.kinds&&typeof revSnap.kinds==='object'){for(const [ltr,patch] of Object.entries(revSnap.kinds))E0.setKind(asset,ltr,patch)}
   __xenSongPartsLatest={asset,result:revSnap.result};
   setState({asset,status:'done',result:revSnap.result,error:'',stored:true});
   return;
  }
  const job=__xenSongPartsCache.get(asset),stored=job?null:(E0.loadResult(asset)??__xenSongPartsFromRoundTrip(asset));
  if(stored){__xenSongPartsLatest={asset,result:stored};setState({asset,status:'done',result:stored,error:'',stored:true});return}
  /* SONG-PARTS-AUTO-01: the audio is fully loaded here (samples present). Wait for startup splash & initial spectrogram
     burst to settle (and never fire in a hidden tab) before launching the background analysis worker; a click starts it at once. */
  if(!job){
   setState({asset,status:'ready',result:null,error:''});
   let cancelled=false,/** @type {ReturnType<typeof setTimeout> | null} */ tm=null,waitStarted=0;
   const scheduleCheck=(/** @type {number} */ delay)=>{
    if(cancelled||runRef.current!==id)return;
    tm=setTimeout(()=>{
     tm=null;
     if(cancelled||runRef.current!==id)return;
     if(typeof document!=='undefined'&&document.hidden){scheduleCheck(900);return}
     const specBusy=!!window.__XenWaveSpectral?.isBusy?.();
     if(specBusy&&performance.now()-waitStarted<4200){scheduleCheck(380);return}
     autoRef.current?.(false);
    },delay);
   };
   const bootWait=window.__XenBoot?.isBooting?.()&&window.__XenBoot.whenReady?window.__XenBoot.whenReady:Promise.resolve();
   bootWait.then(()=>{if(!cancelled&&runRef.current===id){waitStarted=performance.now();scheduleCheck(1600)}});
   return()=>{cancelled=true;runRef.current++;if(tm!=null)clearTimeout(tm)};
  }
  setState(prev=>({asset,status:'running',result:prev.asset===asset?prev.result:null,error:''}));
  job.then(result=>{if(runRef.current!==id)return;if(result?.ok)__xenSongPartsLatest={asset,result};setState({asset,status:result?.ok?'done':'error',result:result?.ok?result:null,error:result?.ok?'':(result?.reason||'Song analysis failed.')})},
   error=>{if(runRef.current===id)setState({asset,status:'error',result:null,error:String(error?.message??error)})});
  return()=>{runRef.current++};
 },[asset,nonce]);
 const analyzeSong=(/** @type {boolean} */ fresh)=>{if(!asset?.monoSamples?.length)return;if(fresh){__xenSongPartsCache.delete(asset);E0.clearResult(asset)}
  let job=__xenSongPartsCache.get(asset);if(!job){job=/** @type {Promise<import('../ts/wave/songParts').SongAnalysis | import('../ts/wave/songParts').SongRefusal>} */ (__xenAnalyzeSongParts(asset));__xenSongPartsCache.set(asset,job);job.catch(()=>__xenSongPartsCache.delete(asset))}
  job.then(result=>{if(result?.ok)E0.saveResult(asset,result)},()=>{});
  setState(prev=>({asset,status:'running',result:prev.asset===asset?prev.result:null,error:''}));setNonce(n=>n+1)};
 autoRef.current=analyzeSong;
 const r=state.asset===asset?state.result:null,D=r?.durationSec||source?.durationSec||0,fr=selection?.fineLoopRange;
 /* SONG-PARTS-EDIT-01: the strip shows the WORKING COPY (saved edits re-derived on the grid) or the analysis. Boundaries can be
    dragged (snap: bar / beat / off), a right click offers split / merge / letter / reset. Edits persist per song. */
 const E=__xenSongPartsEdit,[rev,setRev]=P.useState(0),[drag,setDrag]=P.useState(/** @type {import('../ts/wave/songParts').BoundaryDrag | null} */ (null)),[partDrag,setPartDrag]=P.useState(/** @type {import('../ts/wave/songParts').PartDrag | null} */ (null)),[menu,setMenu]=P.useState(/** @type {import('../ts/wave/songParts').PartMenu | null} */ (null)),stripRef=P.useRef(/** @type {HTMLDivElement | null} */ (null)),suppressPartClickRef=P.useRef(false),suppressClickTimerRef=P.useRef(/** @type {number | null} */ (null)),pendingNoteRef=P.useRef('');
 const [note,setNote]=P.useState('');
 /* KEY-01/02: the key of every part and section from the stored chroma timeline (free), the pitch lines on request.
    "Other key" for a returning letter only with another root: major / minor of the same root is the weakest call of a chroma. */
 const [tonalRun,setTonalRun]=P.useState(/** @type {import('../ts/wave/songParts').PitchLineRun | null} */ (null)),tonalAbort=P.useRef(/** @type {AbortController | null} */ (null));
 P.useEffect(()=>()=>{tonalAbort.current?.abort();if(suppressClickTimerRef.current)clearTimeout(suppressClickTimerRef.current);document.body?.classList?.remove('xwe-song-part-dragging')},[asset]);
 P.useEffect(()=>{const nextNote=pendingNoteRef.current||'';pendingNoteRef.current='';setNote(nextNote);setPartDrag(null);__xenPreviewCue.clear()},[asset]);// a new audio: carry over reorder note if any, else clear
 const keyOf=(/** @type {{ startSec: number; endSec: number }} */ q)=>r?.keyChroma?__xenSongParts.keyOfRange(r.keyChroma,q.startSec,q.endSec):null;
 const songKey=P.useMemo(()=>r?.keyChroma?__xenSongParts.keyOfRange(r.keyChroma,0,r.durationSec):null,[r]);
 const keyShort=(/** @type {import('../ts/wave/songParts').KeyReading | null} */ k)=>!k?'':!k.centerKnown?'?':k.root+(k.minor===null?'·':k.minor?'m':'');
 const keyText=(/** @type {import('../ts/wave/songParts').KeyReading | null} */ k)=>{
  if(!k)return '';
  const base=!k.centerKnown?'tonal center unclear':k.minor===null?k.name+(k.evidence.noThird?' (weak third)':' (mode open)'):'key '+k.name+(k.clarity==='clear'?'':' (likely)');
  const color=k.color?' · possible '+k.color:k.chromatic?' · chromatic spread':'';
  return base+color;
 };
 const keyDetail=(/** @type {import('../ts/wave/songParts').KeyReading | null} */ k)=>!k?'':keyText(k)+(k.tuningCents==null?'':' · 12-EDO offset '+(k.tuningCents>0?'+':'')+k.tuningCents+' ¢')+(k.centerKnown?' · third contrast (minor / major) '+k.evidence.minorThird.toFixed(2)+' / '+k.evidence.majorThird.toFixed(2):'');
 const runTonal=(/** @type {import('../ts/wave/songParts').ShownPart[]} */ list)=>{if(tonalAbort.current){tonalAbort.current.abort();return}
  const todo=list.filter(q=>q.endSec-q.startSec>=4);if(!todo.length||!asset){setNote('Key & scale: nothing to analyse (parts shorter than 4 s).');return}
  const ac=new AbortController();tonalAbort.current=ac;setNote('');let k=0;
  const done=(/** @type {string} */ msg)=>{if(tonalAbort.current===ac)tonalAbort.current=null;setTonalRun(null);setNote(msg)};
  const /** @type {() => void} */ step=()=>{if(ac.signal.aborted){done('Key & scale canceled after '+k+' of '+todo.length+'.');return}
   if(k>=todo.length){done('Key & scale (pitch lines): '+todo.length+' part'+(todo.length>1?'s':'')+' analysed. Hover a part for the result.');return}
   const q=todo[k];setTonalRun({i:k,n:todo.length,label:q.label,pct:0});
   __xenPartTonal(asset,q,{signal:ac.signal,onProgress:(/** @type {number} */ f)=>setTonalRun(v=>v&&{...v,pct:Math.round(f*100)})})
    .then(t=>{E.saveTonal(asset,t);k++;setTimeout(step,80)},
     err=>{if(err?.name==='AbortError'||ac.signal.aborted){done('Key & scale canceled after '+k+' of '+todo.length+'.');return}console.warn('[xensonar][song-parts] key & scale failed',err);k++;setTimeout(step,80)})};
  step()};
 P.useEffect(()=>E.subscribe(()=>setRev(v=>v+1)),[]);
 const snap=E.snapMode(),grid=r?.grid??null;
 const runs=P.useMemo(()=>__XenTs_songStructure.meterRuns(grid),[grid]);
 const view=P.useMemo(()=>r?E.current(asset,r):{parts:[],edited:false},[r,asset,rev]);
 const [cutDrag,setCutDrag]=P.useState(/** @type {import('../ts/wave/songParts').CutDrag | null} */ (null));
 const shown=drag?E.moveBoundary(view.parts,drag.i,drag.t,grid,snap,D):cutDrag?E.moveCut(view.parts,cutDrag.i,cutDrag.k,cutDrag.t,grid,snap,D):view.parts;
 const cutsOf=(/** @type {import('../ts/wave/songParts').ShownPart} */ p)=>p.cuts??(p.subParts&&p.subParts.length>1?p.subParts.slice(1).map(q=>q.startSec):[]);
 const secTag=(/** @type {import('../ts/wave/songParts').ShownPart} */ p,/** @type {number} */ k)=>p.subParts?.[k]?.tag??((p.tag||p.label)+E.subLetter(k));/* SONG-PART-TAGS-01 */
 const commit=(/** @type {import('../ts/wave/songParts').ShownPart[]} */ parts)=>{E.save(asset,parts)};
 const timeAt=(/** @type {number} */ clientX)=>{const rect=stripRef.current?.getBoundingClientRect();return rect?Math.max(0,Math.min(D,(clientX-rect.left)/Math.max(1,rect.width)*D)):0};
 const pct=(/** @type {number} */ v)=>(D>0?v/D*100:0)+'%',clock=(/** @type {number} */ t)=>{const r=Math.round(t);return Math.floor(r/60)+':'+String(r%60).padStart(2,'0')};
 const isActive=(/** @type {Pick<import('../ts/wave/songParts').LoopStretch, 'loopStartSec' | 'loopEndSec'>} */ p)=>!!fr&&Math.abs(fr.startSec-p.loopStartSec)<.02&&Math.abs(fr.startSec+fr.durationSec-p.loopEndSec)<.02;
 const infoBase=(/** @type {import('../ts/wave/songParts').ShownPart | import('../ts/wave/songParts').ShownSection} */ p)=>p.segmentsPerBar>1?`${E.displayName(p)} · ${clock(p.startSec)}–${clock(p.endSec)} · ${p.bars} bars × ${p.segmentsPerBar}${(p.groups??(p.ownMeter?null:r?.groups))?' ('+/** @type {number[]} */ (p.groups??/** @type {import('../ts/wave/songParts').SongAnalysis} */ (r).groups).join('+')+')':''} = ${p.segments} counts · ${/** @type {number} */ (p.bpm).toFixed(2)} BPM${p.ownMeter?' · own meter':''}${p.edited?' · edited':''}`:`${E.displayName(p)} · ${clock(p.startSec)}–${clock(p.endSec)} · no clear meter: 1 bar, 1 count`;
 /* what else a return changed against the part it refers to: length, meter */
 const differences=(/** @type {import('../ts/wave/songParts').ShownPart} */ p)=>{const r=__XenTs_songStructure.describePartReturn(shown,p);return r?.isReturn?__XenTs_songStructure.returnDifferences(r,E.displayName(shown[/** @type {number} */ (r.returnsFromIndex)])):''};
 const info=(/** @type {import('../ts/wave/songParts').ShownPart | import('../ts/wave/songParts').ShownSection} */ p)=>{const k=keyOf(p),t=E.tonalFor(asset,p),ag=__xenTonalAgreement(k,t);
  const other=!p.parent&&k&&k.clarity!=='unclear'?shown.find(q=>q!==p&&q.label===p.label&&(()=>{const k2=keyOf(q);return k2&&k2.clarity!=='unclear'&&k2.pc!==k.pc&&/** @type {number} */ (__xenSongParts.keyDistance(k,k2))>=2})()):null;
  const rel=p.parent?'':[E.relationText(p,shown),differences(p)].filter(Boolean).join(', ');
  return infoBase(p)+(rel?' · '+rel:'')+(k?' · '+keyDetail(k):'')+(other?' · other key than the '+p.label+' at '+clock(other.startSec):'')+(t?' · '+__xenTonalText(t)+(ag?' ('+ag+')':''):'')};
 const select=(/** @type {import('../ts/wave/songParts').LoopChoice} */ p)=>{onSelectPart?.(p);onPatch?.(__xenMeterAnalysis.metaPatch(p.segments,p.segmentsPerBar,p.loopEndSec-p.loopStartSec))};
 /* SONG-PARTS-02: two levels. Level 1 = the parts (letters, colours: what returns). Level 2 = sections inside a part (F1, F2 …):
    thin lines in the strip; the first click takes the whole part, a further click on it the section under the pointer */
 /** @type {(p: import('../ts/wave/songParts').ShownPart) => import('../ts/wave/songParts').ShownSection[]} */
 const subsOf=p=>(p.subParts??[]).map((q,k)=>({...q,label:q.tag??((p.tag||p.label)+E.subLetter(k)),name:p.name?E.sectionName(p,q):undefined,parent:p,segmentsPerBar:q.segmentsPerBar??p.segmentsPerBar,groups:p.groups,shade:q.shade??E.shade(p.color,k)}));
 const activeSub=shown.flatMap(subsOf).find(isActive)??null;
 const activeRun=runs.find(isActive);
 const active=activeSub??shown.find(isActive)??null,letterList=[...new Set(shown.map(p=>p.label))];
 const clickPart=(/** @type {import('../ts/wave/songParts').ShownPart} */ p,/** @type {Xen.ClientPoint} */ event)=>{if(suppressPartClickRef.current){suppressPartClickRef.current=false;return}if(menu){setMenu(null);return}setNote('');
  // Shift + click: a section boundary right at the mouse (snapped) – "here" is where you click
  if(event.shiftKey){const t=timeAt(event.clientX),next=E.addCut(view.parts,p.index,t,grid,snap,D);if(next!==view.parts){commit(next);setNote('Section boundary set in '+p.label+' at '+clock(E.snapTime(t,grid,snap))+'.')}return}
  const subs=subsOf(p);if(subs.length>1&&(isActive(p)||subs.some(isActive))){const t=timeAt(event.clientX);
   select(subs.find(q=>t>=q.startSec&&t<q.endSec)??subs[subs.length-1])}else select(p)};
 /* SONG-PARTS-REORDER-01: horizontal drag of a song part to swap (middle) or insert before / after (edges),
    inspired by the library drag-reorder UX. Activates after >= 5 px movement so normal clicks stay crisp. */
 const armSuppressClick=()=>{
  suppressPartClickRef.current=true;
  if(suppressClickTimerRef.current)clearTimeout(suppressClickTimerRef.current);
  suppressClickTimerRef.current=setTimeout(()=>{suppressPartClickRef.current=false;suppressClickTimerRef.current=null},80);
 };
 /**
  * @param {import('../ts/wave/songParts').ShownPart} p
  * @param {Xen.PointerInput} event
  */
 const startPartDrag=(p,event)=>{
  if(event.button!==0||event.shiftKey||shown.length<2||typeof onReorderParts!=='function'||!(D>0))return;
  const stripEl=stripRef.current;if(!stripEl)return;
  const dragIdx=Number.isInteger(p.index)?p.index:shown.indexOf(p);
  if(dragIdx<0)return;
  const startX=event.clientX,startY=event.clientY,pid=event.pointerId;
  const measureItems=()=>{
   const rect=stripEl.getBoundingClientRect();
   if(!(rect.width>0))return null;
   return {rect,items:shown.map((q,i)=>({index:Number.isInteger(q.index)?q.index:i,left:rect.left+(q.startSec/D)*rect.width,right:rect.left+(q.endSec/D)*rect.width}))};
  };
  if(!measureItems())return;
  let activeDrag=false,/** @type {import('../ts/wave/songParts').ReorderTarget | null} */ lastTarget=null,finished=false;
  const cleanup=()=>{
   if(finished)return;
   finished=true;
   window.removeEventListener('pointermove',onMove,true);
   window.removeEventListener('pointerup',onUp,true);
   window.removeEventListener('pointercancel',onCancel,true);
   window.removeEventListener('blur',onCancel);
   window.removeEventListener('keydown',onKey,true);
   document.body?.classList?.remove('xwe-song-part-dragging');
  };
  const onKey=(/** @type {Xen.KeyInput} */ ev)=>{if(ev.key==='Escape'){ev.preventDefault();cleanup();setPartDrag(null);if(activeDrag)armSuppressClick()}};
  const onMove=(/** @type {Xen.PointerInput} */ ev)=>{
   if(ev.pointerId!=null&&pid!=null&&ev.pointerId!==pid)return;
   if(activeDrag&&ev.pointerType==='mouse'&&ev.buttons===0){onUp(ev);return}
   if(!activeDrag&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<5)return;
   if(!activeDrag){
    activeDrag=true;
    suppressPartClickRef.current=true;
    setMenu(null);
    document.body?.classList?.add('xwe-song-part-dragging');
    try{window.getSelection?.()?.removeAllRanges?.()}catch{}
   }
   const measured=measureItems();
   if(!measured)return;
   const {rect,items}=measured;
   const offStrip=ev.clientY<rect.top-180||ev.clientY>rect.bottom+180;
   lastTarget=offStrip?null:E.reorderZone({items,pointerX:ev.clientX,draggedIndex:dragIdx,insertBandRatio:.30,maxEdgePx:36});
   setPartDrag({draggedIndex:dragIdx,pointerX:ev.clientX,pointerY:ev.clientY,target:lastTarget,stripRect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height}});
  };
  const onCancel=()=>{cleanup();setPartDrag(null);if(activeDrag)armSuppressClick()};
  const onUp=(/** @type {Xen.PointerInput} */ ev)=>{
   if(ev?.pointerId!=null&&pid!=null&&ev.pointerId!==pid)return;
   cleanup();setPartDrag(null);
   if(!activeDrag)return;
   armSuppressClick();
   if(lastTarget&&!lastTarget.noop){
    let /** @type {any} import('../ts/wave/songParts').PartAudioAnswer, or the message of an exception */ res=null;
    try{
     res=onReorderParts({draggedIndex:dragIdx,targetIndex:lastTarget.targetIndex,operation:lastTarget.operation,order:lastTarget.order,parts:shown,result:r});
    }catch(err){
     res={error:err?.message||String(err)};
    }
    if(res?.error){
     setNote(res.error);
    }else{
     const msg=typeof res==='string'?res:(typeof res?.msg==='string'?res.msg:'');
     if(res&&res.samePcm&&res.result){
      __xenSongPartsLatest={asset:/** @type {Xen.SourceAsset} */ (asset),result:res.result};
      setState({asset,status:'done',result:res.result,error:'',stored:true});
      if(msg)setNote(msg);
     }else if(msg){
      pendingNoteRef.current=msg;
      setNote(msg);
     }
    }
   }
  };
  window.addEventListener('pointermove',onMove,true);
  window.addEventListener('pointerup',onUp,true);
  window.addEventListener('pointercancel',onCancel,true);
  window.addEventListener('blur',onCancel);
  window.addEventListener('keydown',onKey,true);
 };
 // boundary drag (pointer capture on the handle; the preview follows the snap, the release saves the working copy)
 const startDrag=(/** @type {number} */ i,/** @type {Xen.PointerInput} */ event)=>{if(event.button!==0)return;event.preventDefault();event.stopPropagation();const /** @type {HTMLElement} */ el=event.currentTarget;try{el.setPointerCapture(event.pointerId)}catch{}
  setDrag({i,t:shown[i].startSec});
  const move=(/** @type {PointerEvent} */ e)=>setDrag({i,t:timeAt(e.clientX)}),end=(/** @type {PointerEvent} */ e)=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',cancel);
   const t=timeAt(e.clientX);setDrag(null);commit(E.moveBoundary(view.parts,i,t,grid,snap,D))},
   cancel=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',cancel);setDrag(null)};
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',cancel)};
 const startCutDrag=(/** @type {number} */ i,/** @type {number} */ k,/** @type {Xen.PointerInput} */ event)=>{if(event.button!==0)return;event.preventDefault();event.stopPropagation();const /** @type {HTMLElement} */ el=event.currentTarget;try{el.setPointerCapture(event.pointerId)}catch{}
  setCutDrag({i,k,t:cutsOf(shown[i])[k]});
  const off=()=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',cancel)},
   move=(/** @type {PointerEvent} */ e)=>setCutDrag({i,k,t:timeAt(e.clientX)}),end=(/** @type {PointerEvent} */ e)=>{off();setCutDrag(null);commit(E.moveCut(view.parts,i,k,timeAt(e.clientX),grid,snap,D))},cancel=()=>{off();setCutDrag(null)};
  el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',cancel)};
 P.useEffect(()=>{if(!menu)return;const esc=(/** @type {KeyboardEvent} */ e)=>{if(e.key==='Escape')setMenu(null)};
  document.addEventListener('keydown',esc,true);
  return()=>{document.removeEventListener('keydown',esc,true)}},[menu]);
 const act=(/** @type {() => void} */ fn)=>()=>{setMenu(null);fn()};
 // Scroll-proof document coordinates: anchored directly below the strip so page scrolling moves the whole menu smoothly into view.
 const openMenu=(/** @type {number} */ i,/** @type {number} */ t,/** @type {number} */ clientX,/** @type {number} */ clientY)=>{
  const rect=stripRef.current?.getBoundingClientRect();
  const sx=typeof window!=='undefined'?window.scrollX||0:0,sy=typeof window!=='undefined'?window.scrollY||0:0;
  const docX=clientX+sx,docY=(rect?rect.bottom+6:clientY)+sy;
  setMenu(prev=>prev&&prev.i===i?null:{i,t,x:docX,y:docY});
 };
 /* Subdivide by analysis (SUBDIVIDE-02): the part alone is analysed for sections – timbre/harmony novelty, loudness steps and
    tonal-centre changes, phrase distance ≥ 4 bars – and the boundaries go onto the bar grid of the song. "At bar" / "every" /
    "evenly" stay for the ear and the eye. */
 const subdivideByAnalysis=(/** @type {number} */ i)=>{const p=shown[i];if(!p||!asset)return;const L=p.endSec-p.startSec,bar=grid?.barSec??2;
  setNote('Analyzing part '+p.label+' for sections …');
  __xenAnalyzeSongParts(asset,{range:{startSec:p.startSec,endSec:p.endSec},sections:{}}).then(res=>{
   if(!res?.ok){setNote('Part '+p.label+': '+(res?.reason||'analysis failed')+'.');return}
   const times=res.sections??[];
   const next=E.setCuts(view.parts,i,times,grid,snap==='off'?'off':'bar',D);
   if(next===view.parts){setNote('Part '+p.label+': no clear inner sections found – try "Subdivide at bar" or "evenly".');return}
   commit(next);setNote('Part '+p.label+': '+/** @type {import('../ts/wave/songParts').PartSection[]} */ (next[i].subParts).length+' sections found by analysis ('+/** @type {import('../ts/wave/songParts').PartSection[]} */ (next[i].subParts).map(q=>q.bars).join(' + ')+' bars)'+(r?.keyChroma?' · keys '+/** @type {import('../ts/wave/songParts').PartSection[]} */ (next[i].subParts).map((q,k)=>(q.tag??p.label+(k+1))+' '+keyShort(keyOf(q))).join(', '):'')+'.');
  },error=>setNote('Part '+p.label+': analysis failed ('+String(error?.message??error)+').'))};
 /* bar lines inside a part (bar 1 = its first bar line): the choice for "Subdivide at bar" */
 const barsIn=(/** @type {import('../ts/wave/songParts').ShownPart} */ p)=>{const g=grid?.bars??[],eps=.05;return g.filter(t=>t>=p.startSec-eps&&t<p.endSec-eps)};
 const barAt=(/** @type {import('../ts/wave/songParts').ShownPart} */ p,/** @type {number} */ t)=>{const b=barsIn(p);let k=0;for(let j=0;j<b.length;j++)if(b[j]<=t+.05)k=j;return k+1};
 const runPartAudioOp=(/** @type {() => import('../ts/wave/songParts').PartAudioAnswer | undefined} */ fn)=>{
  let /** @type {any} import('../ts/wave/songParts').PartAudioAnswer, or the message of an exception */ res=null;
  try{res=fn?.()}catch(err){res={error:err?.message||String(err)}}
  if(res?.error){setNote(res.error);return}
  const msg=typeof res==='string'?res:(typeof res?.msg==='string'?res.msg:'');
  if(msg){pendingNoteRef.current=msg;setNote(msg)}
 };
 const menuEl=menu&&shown[menu.i]?(()=>{const i=menu.i,p=shown[i],t=E.snapTime(menu.t,grid,snap),mb=(/** @type {string} */ label,/** @type {() => void} */ fn,/** @type {import('../ts/wave/songParts').MenuButton} */ extra={})=>h('button',{type:'button',className:'xwe-song-menu-btn'+(extra.className?' '+extra.className:''),'data-xwe-song-action':extra.id,disabled:extra.disabled,title:extra.title,onClick:act(fn)},label);
  return h('div',{'data-xwe-song-menu':true,className:'xwe-song-menu',role:'menu',style:(()=>{const docW=typeof document!=='undefined'?document.documentElement.clientWidth:(typeof innerWidth!=='undefined'?innerWidth:1280);return {left:Math.max(6,Math.min(menu.x-20,docW-(menu.barPick?560:330))),top:Math.max(6,menu.y)}})()},
   h('div',{className:'xwe-song-menu-head'},
    h('div',{className:'xwe-song-menu-title'},'Part '+E.displayName(p)+(p.name?' ('+p.label+')':'')+' · '+clock(p.startSec)+'–'+clock(p.endSec)),
    h('button',{type:'button',className:'xwe-song-menu-close','aria-label':'Close part menu',title:'Close (or click the song part bar again / Esc)',onClick:()=>setMenu(null)},'×')),
   ...(()=>{const rel=E.relationText(p,shown);if(!rel)return [];const own=E.nextLetter(shown);
    return [h('div',{key:'rel',className:'xwe-song-menu-hint','data-xwe-song-relation':/** @type {import('../ts/wave/songParts').PartRelationLink} */ (p.relation).confidence},rel[0].toUpperCase()+rel.slice(1)+(differences(p)?', '+differences(p):'')),
     h('div',{key:'reading',className:'xwe-song-menu-row'},
      mb('Own part ('+own+')',()=>commit(E.setLabel(view.parts,i,own,grid,D)),{id:'reading-own',title:'Not the same kind of part: give it the new letter '+own}),
      /** @type {import('../ts/wave/songParts').PartRelationLink} */ (p.relation).byUser?null:mb('Keep as '+p.label+'′',()=>commit(E.setReading(view.parts,i,'variant',grid,D)),{id:'reading-variant',title:'It is a changed return: confirm the variant'}),
      mb('Same as '+p.label,()=>commit(E.setReading(view.parts,i,'same',grid,D)),{id:'reading-same',title:'Nothing important changed: remove the ′'}))]})(),
   mb('Split here at '+clock(t)+' ('+(snap==='off'?'free':'snapped to '+snap)+')',()=>commit(E.split(view.parts,i,menu.t,grid,snap,D)),{id:'split',disabled:!(t>p.startSec+.5&&t<p.endSec-.5)}),
   mb('Merge with next part',()=>commit(E.merge(view.parts,i,grid,D)),{id:'merge-next',disabled:i>=shown.length-1}),
   mb('Merge with previous part',()=>commit(E.merge(view.parts,i-1,grid,D)),{id:'merge-prev',disabled:i<=0}),
   h('div',{className:'xwe-song-menu-sep'},'Sections inside '+(p.tag||p.label)+' ('+(p.subParts?.length||1)+')'),
   mb('Subdivide by analysis (own analysis of '+p.label+')',()=>subdivideByAnalysis(i),{id:'subdivide-analysis'}),
   /* Subdivide at bar: the bar numbers of the part in columns of 16 (no endless list); choosing one moves the "here" line and puts the
      green playhead there (CUE-01) – Play lets you hear the place before you add the boundary */
   (()=>{const b=barsIn(p);if(b.length<2)return null;const n=Math.min(b.length,Math.max(2,menu.bar??barAt(p,menu.t))),bt=b[n-1];
    const choose=(/** @type {number} */ k)=>{setMenu(m=>m&&{...m,bar:k,barPick:false});const ok=onCue?.(b[k-1]);setNote(ok?'Bar '+k+' of '+p.label+' at '+clock(b[k-1])+': the green playhead is there – Play to hear it, Add to set the boundary.':'Bar '+k+' of '+p.label+' at '+clock(b[k-1])+' (outside the purple mask: click the part first to hear it).')};
    const rows=Math.min(16,b.length-1);
    return [h('div',{key:'bar',className:'xwe-song-menu-row'},'Subdivide at bar',
      h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small xwe-song-barbtn','data-xwe-song-bar':n,'aria-expanded':!!menu.barPick,'aria-label':'Bar of '+p.label+' to subdivide at: '+n,onClick:()=>setMenu(m=>m&&{...m,barPick:!m.barPick})},n+' · '+clock(bt)+' ▾'),
      h('span',{className:'xwe-song-menu-of'},'of '+b.length),
      h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small','data-xwe-song-action':'subdivide-bar',onClick:act(()=>commit(E.addCut(view.parts,i,bt,grid,'off',D)))},'Add')),
     menu.barPick?h('div',{key:'pick',className:'xwe-song-barpick',role:'listbox','aria-label':'Bars of '+p.label,style:{gridTemplateRows:'repeat('+rows+',auto)'}},
      ...b.slice(1).map((x,k)=>h('button',{key:k+2,type:'button',role:'option','aria-selected':k+2===n,'data-xwe-song-barpick':k+2,className:'xwe-song-barcell'+(k+2===n?' is-current':''),onClick:()=>choose(k+2)},
       h('b',null,String(k+2)),' '+clock(x)))):null]})(),
   /* free numbers, no preset buttons: every N bars (7, 1.5, 3/2 … – fractions are counted in segments) and evenly into N sections */
   (()=>{const ev=menu.every??__xenSongSubdivideLast.every,en=menu.even??__xenSongSubdivideLast.even,nEv=__xenParseBarsNumber(ev),nEn=Math.round(Number(en));
    const doEvery=()=>{if(!(nEv>0))return;__xenSongSubdivideLast.every=String(ev);const next=E.subdivideEvery(view.parts,i,nEv,grid,D);setMenu(null);
      if(next===view.parts)setNote('Part '+p.label+': no section boundary every '+ev+' bars inside '+(p.bars??'its')+' bars.');else commit(next)},
     doEven=()=>{if(!(nEn>=2))return;__xenSongSubdivideLast.even=String(nEn);const next=E.subdivideEven(view.parts,i,nEn,grid,D);setMenu(null);if(next!==view.parts)commit(next)};
    const field=(/** @type {'every' | 'even'} */ key,/** @type {string} */ value,/** @type {string} */ label,/** @type {() => void} */ onEnter)=>h('input',{type:'text',inputMode:'decimal',className:'xwe-song-menu-num','data-xwe-song-num':key,'aria-label':label,value,size:4,
     onChange:(/** @type {Xen.FieldInput} */ e)=>{const v=e.currentTarget.value;setMenu(m=>m&&{...m,[key]:v})},onKeyDown:(/** @type {Xen.KeyInput} */ e)=>{if(e.key==='Enter'){e.preventDefault();onEnter()}}});
    return [h('div',{key:'every',className:'xwe-song-menu-row'},'Subdivide every',field('every',ev,'Subdivide every how many bars',doEvery),'bars',
      h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small','data-xwe-song-action':'every',disabled:!(nEv>0),title:'a section boundary every '+ev+' bars from the start of '+p.label+' (fractions count in counts: 1.5 bars = '+(nEv>0?+(nEv*(p.segmentsPerBar||1)).toFixed(2):'–')+' counts)',onClick:doEvery},'Apply')),
     h('div',{key:'even',className:'xwe-song-menu-row'},'Subdivide evenly into',field('even',en,'Subdivide evenly into how many sections',doEven),'sections',
      h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small','data-xwe-song-action':'even',disabled:!(nEn>=2),title:nEn>=2?nEn+' sections of whole bars where the part has enough bars, else of whole counts':'at least 2',onClick:doEven},'Apply'))]})(),
   (()=>{const cuts=p.cuts??(p.subParts?.slice(1).map(q=>q.startSec)??[]),near=cuts.length?cuts.reduce((a,c)=>Math.abs(c-menu.t)<Math.abs(a-menu.t)?c:a,cuts[0]):null;
    return near!=null&&Math.abs(near-menu.t)<=Math.max(1.5*(grid?.barSec??2),(p.endSec-p.startSec)*.08)?mb('Remove the section boundary at '+clock(near),()=>commit(E.removeCut(view.parts,i,near,D,grid)),{id:'remove-section'}):null})(),
   (p.subParts?.length??0)>1?mb('Remove all sections of '+p.label,()=>commit(E.clearCuts(view.parts,i,grid,D)),{id:'clear-sections'}):null,
   h('div',{className:'xwe-song-menu-hint'},'Mouse: Shift + click sets a section boundary at the nearest bar · drag the lower handles · double click removes one'),
   h('div',{className:'xwe-song-menu-sep'},'Key'),
   h('div',{className:'xwe-song-menu-hint','data-xwe-song-keyline':true},(()=>{const k=keyOf(p),t=E.tonalFor(asset,p);return (k?keyDetail(k)[0].toUpperCase()+keyDetail(k).slice(1)+' (full mix)':'No key')+(t?' · '+__xenTonalText(t):'')})()),
   mb((E.tonalFor(asset,p)?'Analyse again: ':'')+'Key & scale of '+p.label+' (pitch lines: root in Hz, tuning, scale)',()=>runTonal([p]),{id:'tonal-part',disabled:!!tonalRun||p.endSec-p.startSec<4}),
   h('div',{className:'xwe-song-menu-sep'},'Parts'),
   h('div',{className:'xwe-song-menu-row'},'Kind:',...letterList.concat(E.nextLetter(shown)).map(l=>{const q=shown.find(x=>x.label===l);return h('button',{key:l,type:'button','data-xwe-song-letter':l,title:q?.name?l+' = '+q.name:'kind '+l,className:'xwe-song-letter'+(l===p.label?' is-current':''),style:{background:q?.color||E.colorOf(l)},onClick:act(()=>commit(E.setLabel(view.parts,i,l,grid,D)))},l)})),
   /* PART-NAMES-01: name and colour of the kind – every part of this letter, and its sections, follow */
   (()=>{const draft=menu.name??(p.name||''),saveName=()=>{E.setKind(asset,p.label,{name:draft});setNote(draft.trim()?'All '+p.label+' parts are now called "'+draft.trim()+'".':'Name of '+p.label+' removed.')};
    return [h('div',{key:'name',className:'xwe-song-menu-row'},'Name of all '+p.label+':',
      h('input',{type:'text',className:'xwe-song-menu-name','data-xwe-song-name':p.label,'aria-label':'Name of all '+p.label+' parts',placeholder:p.label+' (e.g. Verse, Chorus, Drop)',value:draft,maxLength:32,
       onChange:(/** @type {Xen.FieldInput} */ e)=>{const v=e.currentTarget.value;setMenu(m=>m&&{...m,name:v})},onKeyDown:(/** @type {Xen.KeyInput} */ e)=>{if(e.key==='Enter'){e.preventDefault();saveName();setMenu(null)}}}),
      h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small','data-xwe-song-action':'name',onClick:act(saveName)},'Set')),
     h('div',{key:'colour',className:'xwe-song-menu-row xwe-song-colours-head'},h('span',null,'Colour:'),
      (p.name||E.kinds(asset)[p.label]?.color)?h('button',{type:'button',className:'xwe-song-menu-btn xwe-song-menu-small','data-xwe-song-action':'kind-reset',title:'Back to the letter and its colour',onClick:act(()=>E.setKind(asset,p.label,{name:'',color:null}))},'Reset'):null),
     h(__XenSongPartColorRack,{key:'rack',color:p.color||'#38bdf8',label:p.label,onChange:(/** @type {string} */ c)=>E.setKind(asset,p.label,{color:c})})]})(),
   view.edited?mb('Reset all parts to the analysis',()=>E.clear(asset),{id:'reset'}):null,
   h('div',{className:'xwe-song-menu-sep'},'Part audio'),
   h('div',{className:'xwe-song-menu-footer-actions'},
    mb('Duplicate',()=>runPartAudioOp(()=>onDuplicatePart?.({index:i,parts:shown,result:r})),{id:'duplicate',className:'xwe-song-menu-btn-dup',disabled:typeof onDuplicatePart!=='function',title:'Insert an exact audio copy of '+E.displayName(p)+' right after it (marks original & copies with *)'}),
    mb('Delete',()=>runPartAudioOp(()=>onDeletePart?.({index:i,parts:shown,result:r})),{id:'delete',className:'xwe-song-menu-btn-del',disabled:typeof onDeletePart!=='function'||shown.length<2,title:shown.length<2?'Cannot delete the only remaining part':'Delete '+E.displayName(p)+' and remove its audio from the song (Undo available)'})))})():null;
 const caption=tonalRun?'Key & scale (pitch lines): part '+(tonalRun.i+1)+' of '+tonalRun.n+' · '+tonalRun.label+' · '+tonalRun.pct+' % · ■ Key cancels':note?note:state.status==='ready'?'Song parts: analysis starts in a moment (it is kept for this song)':state.status==='running'?'Analyzing the whole song … (step by step, in the background)':state.status==='error'?state.error:
  active?info(active):activeRun?`Meter · ${activeRun.bars} bars × ${activeRun.segmentsPerBar} counts · ${activeRun.bpm.toFixed(2)} BPM`:r?(r.rhythmic?`${shown.length} parts · ${letterList.length} kinds (${letterList.map(l=>shown.find(q=>q.label===l)?.name||l).join(' ')}) · ${runs.length>1?'mixed meter · '+runs.length+' spans':r.segmentsPerBar+' counts per bar · '+r.bpm.toFixed(2)+' BPM'}${r.tempo?.steady?' (weak pulse, meter uncertain)':''}${songKey?' · '+keyText(songKey):''} · click a part`:'One part · '+(r.reason||'no clear meter')):'';
 const pd=partDrag,pdTarget=pd?.target??null,pdActive=!!pd&&!!pdTarget&&!pdTarget.noop;
 const pdIsSwap=pdActive&&pdTarget.operation==='swap';
 const pdIsInsert=pdActive&&(pdTarget.operation==='insert-before'||pdTarget.operation==='insert-after');
 const dragHudEl=pd&&shown[pd.draggedIndex]?(()=>{
  const srcP=shown[pd.draggedIndex],srcName=E.displayName(srcP);
  let opTitle='NO CHANGE',opDetail='Drag onto another part or boundary',hudCls='xwe-song-drag-hud is-noop',opAttr='noop';
  if(!pdTarget){opTitle='CANCEL';opDetail='Outside strip';opAttr='cancel'}
  else if(pdIsSwap){
   const tgtP=shown[pdTarget.targetIndex];
   opTitle='⇄ SWAP';opDetail='with '+(tgtP?E.displayName(tgtP):'');hudCls='xwe-song-drag-hud is-swap';opAttr='swap';
  }else if(pdIsInsert){
   const lP=pdTarget.leftNeighborIndex!=null?shown[pdTarget.leftNeighborIndex]:null;
   const rP=pdTarget.rightNeighborIndex!=null?shown[pdTarget.rightNeighborIndex]:null;
   opTitle='⇥ INSERT';
   opDetail=(lP?E.displayName(lP)+' ▸ ':'Start ▸ ')+srcName+(rP?' ▸ '+E.displayName(rP):' ▸ End');
   hudCls='xwe-song-drag-hud is-insert';opAttr=pdTarget.operation;
  }
  const vw=typeof window!=='undefined'?window.innerWidth:1280;
  const x=Math.max(115,Math.min(vw-115,pd.pointerX));
  const y=Math.max(54,(pd.stripRect?.top??pd.pointerY)-10);
  return h('div',{className:hudCls,'data-xwe-song-drag-hud':true,'data-xwe-song-drag-op':opAttr,style:{left:x+'px',top:y+'px'}},
   h('span',{className:'xwe-song-drag-hud-swatch',style:{background:srcP.color}}),
   h('div',{className:'xwe-song-drag-hud-src'},
    h('strong',null,srcName),
    h('span',null,(srcP.bars??1)+' bars · '+clock(srcP.endSec-srcP.startSec))),
   h('div',{className:'xwe-song-drag-hud-op'},
    h('em',null,opTitle),
    h('b',null,opDetail)));
 })():null;
 return h('div',{className:'xwe-song-parts','data-xwe-song-parts':state.status,'data-xwe-song-edited':view.edited||undefined},
  h('div',{className:'xwe-song-caption'},h('span',{'data-xwe-song-caption':true,title:songKey?'Whole song · '+keyDetail(songKey):undefined},caption),
   h('span',{className:'xwe-song-tools'},
    canUndoReorder&&typeof onUndoReorder==='function'?h('button',{type:'button',className:'xwe-song-redo','data-xwe-song-undo':true,title:'Undo last song part arrangement (restores audio and parts)',onClick:()=>{const msg=onUndoReorder();if(typeof msg==='string'&&msg)setNote(msg)}},'↩ Undo'):null,
    view.edited?h('span',{className:'xwe-song-edited',title:'Your working copy of the parts (saved for this song). Right click a part → Reset to return to the analysis.'},'working copy'):null,
    h('label',{className:'xwe-song-snap','data-xwe-snap-active':snap!=='off'?'true':'false',title:'Snap for dragging the purple loop mask (and part boundaries): Bar = local bars in mixed meter, otherwise Taktometer bars · Beat = analyzed BPM beats · Count = current Taktometer counts (cell size) · Off = free'},
     h('svg',{className:'xwe-snap-icon','aria-hidden':true,focusable:'false',viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:2.1,strokeLinecap:'round',strokeLinejoin:'round'},
      h('path',{d:'M4 2.5v8.5a6 6 0 0 0 12 0V2.5'}),h('path',{d:'M2.5 2.5h3.5M14 2.5h3.5'}),h('path',{d:'M4 6.5h2.8M13.2 6.5h2.8'})),
     h('span',{className:'xwe-snap-label'},'Snap'),
     h('select',{'aria-label':'Snap','data-xwe-snap':true,value:snap,onChange:(/** @type {Xen.FieldInput} */ e)=>E.setSnapMode(e.currentTarget.value)},
     h('option',{value:'bar'},'Bar'),h('option',{value:'beat'},'Beat'),h('option',{value:'count'},'Count'),h('option',{value:'off'},'Off'))),
    r?.parts?.length?h('button',{type:'button',className:'xwe-song-redo xwe-song-tonal'+(tonalRun?' is-running':''),'data-xwe-song-tonal':true,
     title:tonalRun?'Cancel the key & scale analysis':'Key & scale of every part (pitch lines of the Wave Editor: root in Hz, tuning system, scale). One part after the other, in the background; kept for this song.',
     onClick:()=>runTonal(shown.filter(q=>!E.tonalFor(asset,q)))},
     tonalRun
      ?h('svg',{className:'xwe-key-icon','aria-hidden':true,focusable:'false',viewBox:'0 0 20 20',fill:'currentColor'},h('rect',{x:4.5,y:4.5,width:11,height:11,rx:1.8}))
      :h('svg',{className:'xwe-key-icon','aria-hidden':true,focusable:'false',viewBox:'0 0 20 20',fill:'none',stroke:'currentColor',strokeWidth:1.9,strokeLinecap:'round',strokeLinejoin:'round'},
       h('path',{d:'M8.5 14.2V3.2c2.8.8 5.2 2.1 6.2 4.3-.9-.6-2.5-.9-4.1-.7'}),
       h('ellipse',{cx:6.2,cy:14.6,rx:3.1,ry:2.3,transform:'rotate(-20 6.2 14.6)',fill:'currentColor',stroke:'none'})),
     h('span',{className:'xwe-key-label'},'Key')):null,
    asset?h('button',{type:'button',className:'xwe-song-redo','data-xwe-song-redo':true,disabled:state.status==='running',title:state.status==='ready'?'Analyze the song structure (parts, bars, BPM)':'Analyze the whole song again (your edited parts stay until you reset them)',onClick:()=>analyzeSong(state.status!=='ready')},'↻'):null)),
  runs.length>1?h('div',{className:'xwe-meter-map',role:'group','aria-label':'Meter changes'},
   ...runs.map((q,i)=>{
    const title=clock(q.startSec)+'–'+clock(q.endSec)+' · '+q.bars+' bars × '+q.segmentsPerBar+' counts · '+q.bpm.toFixed(2)+' BPM';
    return h('button',{key:q.startSec,type:'button','data-xwe-meter-run':q.segmentsPerBar,title,'aria-label':title,'aria-pressed':isActive(q),
      style:{left:pct(q.startSec),width:pct(q.endSec-q.startSec)},onClick:()=>select({...q,label:"M"+(i+1)})},
      q.segmentsPerBar,(q.endSec-q.startSec)/D>.1?' · '+q.bars+' bars':'')
   })):null,
  state.status==='ready'?h('button',{type:'button',className:'xwe-song-strip xwe-song-start','data-xwe-song-start':true,title:'Analyze the song structure now: parts, bars, counts, BPM. Runs once in the background and is kept for this song.',onClick:()=>analyzeSong(false)},
   h('span',{className:'xwe-song-start-icon','aria-hidden':true},'▶'),'Analyzing the song structure … (click to start now)'):
  h('div',{ref:stripRef,className:'xwe-song-strip'+(pd?' is-part-dragging':''),role:'group','aria-label':'Song parts'},
   ...shown.map(p=>{
     const isSrc=pd?.draggedIndex===p.index;
     const isSwapTgt=pdIsSwap&&pdTarget.targetIndex===p.index;
     const isInsLeft=pdIsInsert&&pdTarget.leftNeighborIndex===p.index;
     const isInsRight=pdIsInsert&&pdTarget.rightNeighborIndex===p.index;
     const canDragPart=shown.length>=2&&typeof onReorderParts==='function';
     const cls='xwe-song-part'+(isActive(p)?' is-active':subsOf(p).some(isActive)?' has-active-sub':'')+(p.edited?' is-edited':'')+(canDragPart?' is-draggable':'')+(isSrc?' is-drag-source':'')+(isSwapTgt?' is-swap-target':'')+(isInsLeft?' is-insert-neighbor-left':'')+(isInsRight?' is-insert-neighbor-right':'');
     return h('button',{key:'p'+p.index+':'+p.startSec.toFixed(2),type:'button',draggable:false,'data-xwe-song-part':p.label,'data-xwe-song-part-index':p.index,
       className:cls,style:{left:pct(p.startSec),width:pct(p.endSec-p.startSec),background:p.color},
       title:info(p)+' · click: view range, loop mask and Taktometer on this part'+(subsOf(p).length>1?' · click again: section '+subsOf(p).map(q=>q.label).join(' / '):'')+(canDragPart?' · drag horizontally: edges = insert between parts, middle = swap':'')+' · right click: split / merge / subdivide / letter · Shift + click: section boundary here','aria-label':'Part '+info(p),'aria-pressed':isActive(p)||subsOf(p).some(isActive),'data-xwe-song-subs':subsOf(p).length||undefined,
       onDragStart:event=>event.preventDefault(),
       onMouseDown:canDragPart?(/** @type {Xen.MouseInput} */ event)=>{if(event.button===0&&!event.shiftKey)event.preventDefault()}:undefined,
       onPointerDown:canDragPart?(/** @type {Xen.PointerInput} */ event)=>startPartDrag(p,event):undefined,
       onClick:(/** @type {Xen.MouseInput} */ event)=>clickPart(p,event),onContextMenu:(/** @type {Xen.MouseInput} */ event)=>{event.preventDefault();openMenu(p.index,timeAt(event.clientX),event.clientX,event.clientY)}},
       (p.endSec-p.startSec)/Math.max(1e-9,D)>.025?E.displayName(p):'',
       /* SONG-PART-VARIANTS-01: "?" = the analysis is not sure that this is a return; a click opens the choice */
       E.unsure(p)&&(p.endSec-p.startSec)/Math.max(1e-9,D)>.025?h('span',{className:'xwe-song-unsure','data-xwe-song-unsure':p.tag,'aria-hidden':true,onClick:(/** @type {Xen.MouseInput} */ event)=>{if(suppressPartClickRef.current)return;event.stopPropagation();openMenu(p.index,timeAt(event.clientX),event.clientX,event.clientY)}},'?'):null,
       /* SONG-PART-TAGS-01: the repetition (A1, A2 …) as a coloured edge – the same edge colour a sent card gets */
       p.occColor?h('span',{className:'xwe-song-occ','data-xwe-song-occ':p.tag,'aria-hidden':true,style:{'--occ':p.occColor}}):null,
       (()=>{const k=(p.endSec-p.startSec)/Math.max(1e-9,D)>.06?keyOf(p):null;return k?h('span',{className:'xwe-song-key'+(k.clarity==='unclear'?' is-unclear':''),'data-xwe-song-key':keyShort(k),'aria-hidden':true},keyShort(k)+(E.tonalFor(asset,p)?.ok?' ♪':'')):null})(),
       /* sections: the part colour on top, each section fades into its own shade below, labelled C1, C2 … */
       ...subsOf(p).map((q,k)=>{const span=Math.max(1e-9,p.endSec-p.startSec),l=(q.startSec-p.startSec)/span*100,w=(q.endSec-q.startSec)/span*100,wide=(q.endSec-q.startSec)/Math.max(1e-9,D)>.03;
        return h('span',{key:'s'+k,className:'xwe-song-sec'+(isActive(q)?' is-active':'')+(k?' has-line':''),'data-xwe-song-sub':q.label,style:{left:l+'%',width:w+'%','--sec':q.shade}},wide?h('span',{className:'xwe-song-sec-label'},q.name||q.label):null)}),
       isSwapTgt?h('span',{className:'xwe-song-swap-badge','data-xwe-song-swap-badge':true,'aria-hidden':true},'⇄'):null);
   }),
   pdIsInsert&&pd.stripRect?h('span',{className:'xwe-song-insert-marker','data-xwe-song-insert-marker':pdTarget.operation,'aria-hidden':true,style:{left:Math.max(0,Math.min(100,(pdTarget.insertX-pd.stripRect.left)/Math.max(1,pd.stripRect.width)*100))+'%'}}):null,
   ...shown.slice(1).map((p,k)=>h('span',{key:'h'+(k+1),className:'xwe-song-handle'+(drag?.i===k+1?' is-dragging':''),'data-xwe-song-handle':k+1,role:'separator','aria-label':'Boundary before part '+p.label+' at '+clock(p.startSec)+' · drag to move',
     title:'Drag to move this boundary (snap: '+snap+') · '+clock(p.startSec),style:{left:pct(p.startSec)},onPointerDown:(/** @type {Xen.PointerInput} */ e)=>startDrag(k+1,e),onContextMenu:(/** @type {Xen.MouseInput} */ e)=>{e.preventDefault();const t=timeAt(e.clientX),j=shown.findIndex(q=>t>=q.startSec&&t<q.endSec);openMenu(j<0?k+1:j,t,e.clientX,e.clientY)}})),
   ...shown.flatMap(p=>cutsOf(p).map((c,k)=>h('span',{key:'c'+p.index+':'+k,className:'xwe-song-cut-handle'+(cutDrag&&cutDrag.i===p.index&&cutDrag.k===k?' is-dragging':''),'data-xwe-song-cut':secTag(p,k+1),role:'separator',
     'aria-label':'Section boundary '+secTag(p,k)+' | '+secTag(p,k+1)+' at '+clock(c),title:'Section '+secTag(p,k)+' | '+secTag(p,k+1)+' at '+clock(c)+' · drag to move (snap: '+snap+') · double click to remove',
     style:{left:pct(c)},onPointerDown:(/** @type {Xen.PointerInput} */ e)=>startCutDrag(p.index,k,e),onContextMenu:(/** @type {Xen.MouseInput} */ e)=>{e.preventDefault();openMenu(p.index,timeAt(e.clientX),e.clientX,e.clientY)},onDoubleClick:(/** @type {Xen.MouseInput} */ e)=>{e.stopPropagation();commit(E.removeCut(view.parts,p.index,c,D,grid))}}))),
   menu&&shown[menu.i]?(()=>{const p=shown[menu.i],b=barsIn(p);if(b.length<2)return null;const n=Math.min(b.length,Math.max(2,menu.bar??barAt(p,menu.t))),t=b[n-1];return h('span',{className:'xwe-song-here','data-xwe-song-here':true,style:{left:pct(t)}},h('span',null,E.displayName(p)+' · bar '+n+' · '+clock(t)))})():null,
   cutDrag&&shown[cutDrag.i]?h('span',{className:'xwe-song-drag-time'},clock(cutsOf(shown[cutDrag.i])[cutDrag.k]??0)+(snap!=='off'?' · '+snap:'')):null,
   drag&&shown[drag.i]?h('span',{className:'xwe-song-drag-time'},clock(shown[drag.i].startSec)+(snap!=='off'?' · '+snap:'')):null,
   state.status==='running'?h('div',{className:'xwe-song-strip-wait'}):null),
  dragHudEl&&typeof document!=='undefined'?ao.createPortal(dragHudEl,document.body):null,
  menuEl&&typeof document!=='undefined'?ao.createPortal(menuEl,document.body):null);
}
/* METER-ANALYSIS-01: the analytic side of the Taktometer. Analyze = count the segments of the mask from the music around it
   and offer bar readings (12 = 2 × 5 + 2 = 12/5 bars, 3 × 4, 4 × 3 …) plus a precise correction when the mask is off the grid;
   Fit to target = Number of Bars × Number of Segments above, cut from where the mask starts along the segment grid of the music.
   Every apply writes bars = segments / S, beatsPerBar = guideSegments = S and bpm = 60 · segments / length (time truth). */
/**
 * @param {object} props
 * @param {Xen.MaterialExport | null | undefined} props.meta
 * @param {((patch: Partial<Xen.MaterialExport>) => void) | null | undefined} props.onPatch
 * @param {boolean} props.disabled
 * @param {import('../ts/forge/materialIntake').IntakeSource | null} props.source
 * @param {import('../ts/forge/materialIntake').IntakeSelection | null} props.selection
 * @param {((range: import('../ts/wave/editorAndPaint').SecondsRange, message?: string) => boolean) | null} props.onApplyRange
 * @param {(() => any) | null} [props.onListen]
 */
function __XenMeterAnalysisPanel({meta,onPatch,disabled,source,selection,onApplyRange,onListen=null}){
 const [hoverS,setHoverS]=P.useState(/** @type {number | null} */ (null));P.useEffect(()=>()=>__xenTaktPreview.set(null),[]);
 const h=P.createElement,A=__xenMeterAnalysis;
 const [result,setResult]=P.useState(/** @type {(import('../ts/wave/meterReading').MeterCount & { rangeKey: string }) | null} */ (null)),[chosen,setChosen]=P.useState(/** @type {number | null} */ (null)),[status,setStatus]=P.useState(''),[otherS,setOtherS]=P.useState(''),[undo,setUndo]=P.useState(/** @type {{ range: import('../ts/wave/editorAndPaint').SecondsRange | null; meta: Partial<Xen.MaterialExport> } | null} */ (null));
 const range=selection?.fineLoopRange??null,asset=source?.sourceAsset??null,ready=!disabled&&!!asset&&!!range&&!!onPatch;
 const rangeKey=range?range.startSec.toFixed(4)+':'+range.durationSec.toFixed(4):'';
 const stale=!!result&&result.rangeKey!==rangeKey;
 // TAKT-PREVIEW-01: the chosen reading (or the one under the pointer) is drawn on the Taktometer while the menu is open
 P.useEffect(()=>{const S=hoverS??chosen;if(!result||stale||!S||!(result.segments>0)){__xenTaktPreview.set(null);return}
  const rd=__xenMeterAnalysis.reading(result.segments,S),g=result.readings?.find(r=>r.segmentsPerBar===S)?.groups??null;__xenTaktPreview.set({segments:result.segments,segmentsPerBar:S,groups:g,label:rd.label})},[result,stale,chosen,hoverS]);
 const bars=__xenAudioMaterialBars(meta?.bars??1),seg=Math.max(1,Math.round(meta?.guideSegments??1)),total=bars*seg;
 const fmt=(/** @type {number} */ n)=>Number.isInteger(n)?String(n):String(Number(n.toFixed(3)));
 // a mask inside a song part (or one of its sections) is counted like that part: same segment length, same bar
 /** @type {(rg: import('../ts/wave/editorAndPaint').SecondsRange | null) => import('../ts/wave/meterReading').CountingHint | null} */
 const preferFor=rg=>{const sp=__xenSongPartsLatest;if(!rg||!sp||sp.asset!==asset||!sp.result?.rhythmic)return null;const c=rg.startSec+rg.durationSec/2;
  const parts=__xenSongPartsEdit.current(asset,sp.result).parts;
  for(const p of parts){if(c<p.startSec||c>=p.endSec)continue;const sub=(p.subParts??[]).findIndex(q=>c>=q.startSec&&c<q.endSec),q=sub>=0?/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts)[sub]:p;
   if(q.segments>0)return {segmentSec:(q.loopEndSec-q.loopStartSec)/q.segments,segmentsPerBar:q.segmentsPerBar??p.segmentsPerBar,groups:p.groups??sp.result.groups??null,label:(sub>=0&&/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts).length>1?/** @type {import('../ts/wave/songParts').PartSection[]} */ (p.subParts)[sub].tag:p.tag)??p.label};break}
  return null};
 const fitPrefer=ready?preferFor(range):null,fitPeriod=fitPrefer?.segmentSec??(result&&!stale?result.segmentPeriodSec:null);
 const run=(/** @type {number | null} forces the number of counts */ segments)=>{
  if(!ready)return;
  try{
   const prefer=segments?null:preferFor(range);
   const r=A.analyze(asset,range.startSec,range.durationSec,segments?{segments}:prefer?{prefer}:{});
   if(!r.ok){setResult(null);setStatus(r.reason);return}
   setResult({...r,rangeKey});setChosen(r.best?.segmentsPerBar??null);setStatus('')}
  catch(error){console.warn('[xensonar][meter-analysis]',error);setResult(null);setStatus('Analysis failed.')}
 };
 const remember=(/** @type {boolean} */ withRange)=>setUndo({range:withRange&&range?{startSec:range.startSec,durationSec:range.durationSec}:null,meta:{bars:meta?.bars??1,guideSegments:meta?.guideSegments??1,beatsPerBar:meta?.beatsPerBar??4,bpm:meta?.bpm,guideMarkers:Array.isArray(meta?.guideMarkers)?meta.guideMarkers.slice():undefined}});
 const restore=()=>{if(!undo)return;if(undo.range)onApplyRange?.(undo.range,'Taktometer: previous mask restored.');/** @type {NonNullable<typeof onPatch>} */ (onPatch)(undo.meta);setUndo(null);setResult(null);setStatus('Previous mask and bar settings restored.')};
 const applyMeta=(/** @type {number} */ segments,/** @type {number} */ S,/** @type {number} */ durationSec)=>/** @type {NonNullable<typeof onPatch>} */ (onPatch)(A.metaPatch(segments,S,durationSec));
 const applyReading=(/** @type {boolean} also cut the mask to the grid */ correct)=>{
  if(!result||!chosen||stale)return;
  if(correct){
   const c=A.cut(asset,result,result.segments);
   remember(true);
   if(!onApplyRange?.({startSec:c.startSec,durationSec:c.durationSec},'Taktometer: mask corrected to '+result.segments+' counts and read as '+A.reading(result.segments,chosen).label+'.'))return;
   applyMeta(result.segments,chosen,c.durationSec);
   setResult(null);setStatus('Mask corrected precisely · '+A.reading(result.segments,chosen).barsText+' bars of '+chosen+' · '+(60*result.segments/c.durationSec).toFixed(2)+' BPM.');return;
  }
  remember(false);
  applyMeta(result.segments,chosen,/** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ (range).durationSec);
  setStatus('Applied: '+A.reading(result.segments,chosen).barsText+' bars of '+chosen+' · '+(60*result.segments/ /** @type {import('../ts/wave/editorAndPaint').SecondsRange} */ (range).durationSec).toFixed(2)+' BPM.');
 };
 const fitTarget=()=>{
  if(!ready)return;
  try{const prefer=preferFor(range),before=range.durationSec;const r=A.fitTarget(asset,range.startSec,range.durationSec,{bars,segmentsPerBar:seg},prefer?{prefer}:{});
   if(!r.ok){setStatus(r.reason);return}
   const c=r.corrected;
   if(Math.abs(c.durationSec-before)<.02&&Math.abs(c.startSec-range.startSec)<.02){setStatus('Mask already fits: '+c.durationSec.toFixed(3)+' s = '+fmt(c.segments)+' counts ('+__xenFormatAudioMaterialBars(bars)+' × '+seg+') at '+r.segmentBpm.toFixed(2)+' BPM'+(prefer?' · counted like part '+prefer.label:'')+'. Nothing changed.');return}
   remember(true);
   if(!onApplyRange?.({startSec:c.startSec,durationSec:c.durationSec},'Taktometer: mask cut to '+fmt(c.segments)+' counts ('+__xenFormatAudioMaterialBars(bars)+' bars of '+seg+').'))return;
   applyMeta(c.segments,seg,c.durationSec);setResult(null);
   setStatus((Math.abs(c.durationSec-before)<.02?'Mask already fits: ':'Mask '+before.toFixed(2)+' s → ')+c.durationSec.toFixed(3)+' s = '+fmt(c.segments)+' counts ('+__xenFormatAudioMaterialBars(bars)+' × '+seg+') at '+r.segmentBpm.toFixed(2)+' BPM'+(prefer?' · counted like part '+prefer.label:'')+'.');
  }catch(error){setStatus(String(error?.message??error))}
 };
 const btn=(/** @type {string} */ label,/** @type {() => void} */ onClick,/** @type {import('../ts/wave/songParts').MenuButton} */ extra={})=>h('button',{type:'button',disabled:!ready||extra.disabled,onClick,title:extra.title,'data-xwe-meter-action':extra.id,className:'xwe-meter-btn'+(extra.primary?' is-primary':'')},label);
 const dev=result?Math.abs(result.deviationSec)*1000:0,startOff=result?Math.abs(result.startOffsetSec)*1000:0,off=!!result&&(dev>2||startOff>2);
 const pct=(/** @type {number} */ v)=>Math.round(v*100)+' %';
 return h('div',{className:'xwe-meter-analysis','data-xwe-meter-analysis':true},
  h('div',{className:'xwe-meter-row'},
   h('span',{'data-xwe-meter-total':true,title:'Number of Bars × Counts per Bar'},'Target: '+__xenFormatAudioMaterialBars(bars)+' × '+seg+' = '+fmt(total)+' counts'),
   btn('Analyze',()=>run(null),{id:'analyze',primary:true,title:'Count the musical counts of the purple mask from the music in and around it and propose bar readings'}),
   btn('Fit mask to '+fmt(total)+' counts'+(fitPeriod?' ≈ '+(total*fitPeriod).toFixed(1)+' s':''),fitTarget,{id:'fit',title:'Cut the purple mask to Number of Bars × Counts per Bar = '+fmt(total)+' counts, from where it starts, along the count grid'+(fitPrefer?' (counted like part '+fitPrefer.label+')':'')+'. The fields above are the target; the mask changes, the fields do not.'})),
  result?h('div',{'data-xwe-meter-result':true,className:'xwe-meter-result'},
   h('div',null,h('b',null,result.segments+' counts'),' · '+result.segmentBpm.toFixed(2)+' BPM per count · confidence '+pct(result.confidence),result.hierarchy?.fromPart?h('span',{'data-xwe-meter-from-part':true,className:'xwe-meter-ok'},' · counted like part '+result.hierarchy.fromPart):null),
   stale?h('div',{className:'xwe-meter-warn'},'The mask has moved since the analysis. Analyze again.'):
   off?h('div',{className:'xwe-meter-warn','data-xwe-meter-deviation':true},'Mask is off the grid: '+result.segmentsExact+' counts measured · end '+(result.deviationSec>0?'+':'−')+dev.toFixed(1)+' ms'+(startOff>2?' · start '+(result.startOffsetSec>0?'+':'−')+startOff.toFixed(1)+' ms':'')):
   h('div',{className:'xwe-meter-ok'},'Mask sits on the grid (±2 ms).'),
   result.levels?.length?h('div',{className:'xwe-meter-row'},'Tempo level:',...result.levels.map(l=>btn((l.segments<result.segments?'×½ · ':'×2 · ')+l.segments+' cnt · '+l.bpm.toFixed(1)+' BPM',()=>run(l.segments),{id:'level-'+l.segments}))):null,
   h('div',{className:'xwe-meter-readings',role:'radiogroup','aria-label':'Bar readings'},
    ...result.readings.filter((r,i)=>i<5||r.segmentsPerBar===3||r.segmentsPerBar===4||r.segmentsPerBar===chosen).map((r,i)=>h('button',{key:r.segmentsPerBar,type:'button',role:'radio','aria-checked':chosen===r.segmentsPerBar,'data-xwe-meter-reading':r.segmentsPerBar,
     className:'xwe-meter-reading'+(chosen===r.segmentsPerBar?' is-chosen':''),onClick:()=>setChosen(r.segmentsPerBar),onPointerEnter:()=>setHoverS(r.segmentsPerBar),onPointerLeave:()=>setHoverS(null),onFocus:()=>setHoverS(r.segmentsPerBar),onBlur:()=>setHoverS(null),
     title:r.barsText+' bars of '+r.segmentsPerBar+' counts = '+r.decimal+' bars'+(i===0?' · most likely reading':'')},
     h('b',null,r.label),' · '+r.barsText+' bars'+(r.mixed!==r.barsText?' ('+r.mixed+')':'')+(r.groups?' · '+r.groups.join('+'):'')))),
   h('label',{className:'xwe-meter-row'},'Other bar length',h('input',{type:'number',min:1,max:16,step:1,value:otherS,placeholder:'1–16','aria-label':'Counts per bar for this reading',
    onChange:(/** @type {Xen.FieldInput} */ e)=>{const v=e.currentTarget.value;setOtherS(v);const n=Math.round(Number(v));if(n>=1&&n<=16)setChosen(n)}}),
    chosen?h('span',null,'→ '+A.reading(result.segments,chosen).label+' = '+A.reading(result.segments,chosen).barsText+' bars'):null),
   h('div',{className:'xwe-meter-row xwe-meter-preview-row'},h('span',{className:'xwe-meter-preview-note'},'The Taktometer shows the chosen reading (hover another to compare).'),
    onListen?btn('▶ Listen',()=>onListen(),{id:'listen',title:'Play the purple mask: the counts of the chosen reading glow, bar lines light up'}):null),
   h('div',{className:'xwe-meter-row'},
    off&&!stale?btn('Correct & apply',()=>applyReading(true),{id:'correct-apply',primary:true,title:'Cut the mask exactly to '+result.segments+' counts on the real attacks, then write bars, counts and BPM'}):null,
    btn(off?'Apply as is':'Apply',()=>applyReading(false),{id:'apply',primary:!off,disabled:stale||!chosen,title:'Write bars, counts and BPM for the mask as it is (BPM follows from the mask length)'}))):null,
  undo?h('div',{className:'xwe-meter-row'},btn('Undo',restore,{id:'undo',title:'Restore the mask and the bar settings from before the last Taktometer apply'})):null,
  status?h('div',{role:'status','aria-live':'polite',className:'xwe-meter-status'},status):null);
}
