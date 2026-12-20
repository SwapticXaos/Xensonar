/* W01 UI: native DOM overlay; source owner remains lGe, PCM authority remains Core. */
(function(root){'use strict';
/* STAB-02: sliced whole-file edits. Above this many samples (all channels) a range edit runs in slices with a yield between them. */
const SLICE_MIN_SAMPLES=1<<20;
/* UNDO-STEPS-01: user setting for the number of undo steps (null = Auto: up to 64, limited by the memory budget). */
const UNDO_STEPS_KEY='xensonar.wave.undo-steps.v1',UNDO_STEP_CHOICES=[1,2,3,5,10,20,40];
const undoStepsSetting=()=>{try{const n=Number(localStorage.getItem(UNDO_STEPS_KEY));return UNDO_STEP_CHOICES.includes(n)?n:null}catch{return null}};
const drain=gen=>{for(;;){const s=gen.next();if(s.done)return s.value}};
const sliceYield=(()=>{let ch=null;const waits=[];return()=>new Promise(resolve=>{if(typeof MessageChannel==='undefined'){setTimeout(resolve,0);return}if(!ch){ch=new MessageChannel();ch.port1.onmessage=()=>{const w=waits.shift();if(w)w()}}waits.push(resolve);ch.port2.postMessage(0)})})();
// A published Wave revision owns one prepared native snapshot. Public AudioBuffers
// stay on the standard path. A seek or selection change can reuse the same PCM.
function releaseWavePreview(editor) {
  const cached = editor._previewBufCache;
  editor._previewBufCache = null;
  if (cached && editor._activePreviewBuffer === cached.buffer) editor._activePreviewBuffer = null;
  if (cached?.native) cached.buffer.dispose();
}

function handleWavePreviewUploadError(editor, failedBuf) {
  if (!editor) return;
  if (editor._previewBufCache?.buffer === failedBuf) {
    editor._previewBufCache = null;
  }
  if (editor._activePreviewBuffer === failedBuf && (editor.audioNode || editor._previewPreparing)) {
    editor._activePreviewBuffer = null;
    editor.stopAudio({ keepContext: true });
    editor.syncPlayButtonUI?.();
    editor.setStatus?.('Native preview upload failed — press Play to retry.');
  }
}

function wavePreviewSource(editor, cs, sr, previewRev, mode) {
  const ctx = editor.audioContext;
  const c0 = cs[0], c1 = cs[1] || null;
  const state = editor.doc?.audioStateId, revision = editor.doc?.revision;
  const session = previewRev ? editor.paint?.session : null;
  let bc = editor._previewBufCache;
  if (!(bc && bc.ctx === ctx && bc.sr === sr && bc.ch === cs.length && bc.c0 === c0 && bc.c1 === c1
      && bc.len === c0.length && bc.previewRev===previewRev && bc.mode === mode
      && bc.state === state && bc.revision === revision && bc.session === session
      && !(bc.native && (bc.buffer?.failed || bc.buffer?.released)))) {
    const native = ctx.__xenNative && typeof ctx._prepareWavePreview === 'function' && cs.length <= 2;
    let preparedRef = null;
    const buffer = native
      ? ctx._prepareWavePreview(cs, sr, {
          onError: () => handleWavePreviewUploadError(editor, preparedRef),
        })
      : ctx.createBuffer(cs.length, c0.length, sr);
    preparedRef = buffer;
    if (!native) cs.forEach((channel, index) => buffer.copyToChannel(channel, index));
    releaseWavePreview(editor);
    bc = editor._previewBufCache = {
      ctx, sr, ch: cs.length, c0, c1, len: c0.length, previewRev, mode, state, revision, session, native, buffer,
    };
  }
  const buffer = bc.buffer;
  const node = bc.native ? buffer.createSource() : ctx.createBufferSource();
  if (!bc.native) node.buffer = buffer;
  return {node, buffer};
}
const instances=new WeakMap(),canvasOwners=new WeakMap(),liveEditors=new Set()/* FORGE-SLEEP-01: editors that exist; awake = the Forge is the shown room (set only by the Forge lifecycle owner __setForgeWorkspaceVisible) */,peakCache=new WeakMap();let forgeAwake=typeof __forgeWorkspaceVisible==='boolean'?__forgeWorkspaceVisible:false,serial=0,clipboard=null,laneClipboard=null;
const $=(tag,attrs={},text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!=null)e.setAttribute(k,v)}if(text!=null)e.textContent=text;return e};
const button=(text,fn,attrs={})=>$('button',{type:'button',...attrs,onclick:fn},text);
// W20: styling and SVGs are exactly Chromatic Contour's static design assets.
// Event owners remain the original Wave Editor edit commands; this is not a second editor.
const CHROMATIC_EDIT_ASSETS=Object.freeze({"copy":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><rect height=\"14\" rx=\"1.6\" width=\"11\" x=\"8\" y=\"7\"></rect><path d=\"M16 7V5.1A2.1 2.1 0 0 0 13.9 3H6.2A2.2 2.2 0 0 0 4 5.2v11.7A2.1 2.1 0 0 0 6.1 19H8\"></path><path d=\"M11 11h5M11 14h5\"></path></svg>","accent":"#64caff","mid":"#203753","tip":"#2a4d6c"},"cut":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><circle cx=\"5.5\" cy=\"6\" r=\"2.5\"></circle><circle cx=\"5.5\" cy=\"18\" r=\"2.5\"></circle><path d=\"M7.5 8l11 10M7.5 16l11-10M18 6l2-2M18 18l2 2\"></path><circle cx=\"11.5\" cy=\"12\" fill=\"currentColor\" r=\".7\" stroke=\"none\"></circle></svg>","accent":"#ff8ca6","mid":"#342f47","tip":"#533d55"},"insert":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M5 13v7h14v-7M12 3v12M8 11l4 4 4-4M7 20v-3h10v3\"></path></svg>","accent":"#69ddab","mid":"#213948","tip":"#2c5257"},"overwrite":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><rect height=\"14\" rx=\"2\" width=\"15\" x=\"4.5\" y=\"5\"></rect><path d=\"M7.5 10h9M7.5 13h9\" opacity=\".6\"></path><path d=\"M9 16l3-3 3 3M12 13v5\"></path></svg>","accent":"#ffba70","mid":"#343540","tip":"#534947"},"mix":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M2.5 9c3-9 5 9 8 0s5 9 8 0 3-2 3-2M2.5 15c3-9 5 9 8 0s5 9 8 0 3-2 3-2\"></path><path d=\"M12 3v18\" opacity=\".52\"></path></svg>","accent":"#bca1ff","mid":"#2c3253","tip":"#41426c"},"delete":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M2 12h4l2-5 3.2 10 2.5-5h2.3M17 7l5 10M22 7l-5 10\"></path><path d=\"M4 5v3M4 16v3\" opacity=\".55\"></path></svg>","accent":"#ff6b89","mid":"#342b43","tip":"#53344e"},"trim":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M3 7V4h4M21 7V4h-4M3 17v3h4M21 17v3h-4\"></path><path d=\"M6 12h2l1.5-4 2.5 8 2-6 1 2h3\"></path><path d=\"M7 3v18M17 3v18\" opacity=\".4\"></path></svg>","accent":"#65e5d6","mid":"#203a4d","tip":"#2b5462"},"split":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M3 12h2l1.8-5 2.2 10 1.4-5h1.1M15 12h1l1.3-5 2.3 10 1.6-5H22\"></path><path d=\"M13 3v18\" stroke-dasharray=\"2 2\"></path></svg>","accent":"#ffd47c","mid":"#343842","tip":"#53504a"},"silence":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M3 9v6h4l5 4V5L7 9H3Z\"></path><path d=\"M16 8l6 8M22 8l-6 8\"></path></svg>","accent":"#9eaddc","mid":"#28334e","tip":"#394563"},"reverse":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M9 7 4 12l5 5M4 12h12a4 4 0 0 0 0-8h-3\"></path><path d=\"M17.5 15 12 19v-8z\" stroke-linejoin=\"round\"></path></svg>","accent":"#879bff","mid":"#253153","tip":"#33416c"},"invert":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M2 7h5M4.5 4.5v5M2 17h5M10 7h2l2-4 3 8 2-4h3M10 17h2l2 4 3-8 2 4h3\"></path></svg>","accent":"#e98de6","mid":"#312f4f","tip":"#4d3d66"},"normalize":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M3 5h18M3 19h18M3 12h2l1.5-3 2 6L11 4l2.5 16L16 8l1.5 7 1.5-3h2\"></path><path d=\"M20 3v4M20 17v4\"></path></svg>","accent":"#68d7e9","mid":"#213950","tip":"#2b5067"},"dcRemove":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M2 12h20\" opacity=\".5\" stroke-dasharray=\"2 2\"></path><path d=\"M3 8h2l1.5-4 2.5 8 3-7 2.5 7 2-4H21\"></path><path d=\"M12 14v7m-3-3 3 3 3-3\"></path></svg>","accent":"#b7e174","mid":"#2b3a41","tip":"#405348"},"envelope":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M2 20h20M3 18 7 8l5 5 4-8 5 7\"></path><circle cx=\"3\" cy=\"18\" fill=\"currentColor\" r=\"1.7\" stroke=\"none\"></circle><circle cx=\"7\" cy=\"8\" fill=\"currentColor\" r=\"1.7\" stroke=\"none\"></circle><circle cx=\"12\" cy=\"13\" fill=\"currentColor\" r=\"1.7\" stroke=\"none\"></circle><circle cx=\"16\" cy=\"5\" fill=\"currentColor\" r=\"1.7\" stroke=\"none\"></circle><circle cx=\"21\" cy=\"12\" fill=\"currentColor\" r=\"1.7\" stroke=\"none\"></circle></svg>","accent":"#ff9ed7","mid":"#34314e","tip":"#534262"},"gain":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M3 20h18M5 17v-4M9 17V9M13 17V6M17 17V3\"></path><path d=\"M18 9h5M20.5 6.5v5\"></path></svg>","accent":"#ffb673","mid":"#343441","tip":"#534848"},"insertSilence":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><path d=\"M3 7v10M21 7v10M9 6v12M15 6v12\"></path><path d=\"M5 12h3M16 12h3\" opacity=\".45\"></path></svg>","accent":"#8dbce9","mid":"#253550","tip":"#354967"},"analyze":{"svg":"<svg aria-hidden=\"true\" class=\"glyph\" fill=\"none\" focusable=\"false\" stroke=\"currentColor\" stroke-linecap=\"round\" stroke-linejoin=\"round\" stroke-width=\"1.7\" viewbox=\"0 0 24 24\"><circle cx=\"10\" cy=\"10\" r=\"6.4\"></circle><path d=\"M14.5 14.5 21 21M5.5 10h2l1.2-2.5 2.2 5 1.3-2.5h2.2\"></path></svg>","accent":"#73dbc5","mid":"#22394b","tip":"#2e515d"}});
const chromaticButton=(key,label,fn,attrs={})=>{
 const asset=CHROMATIC_EDIT_ASSETS[key];if(!asset)return button(label,fn,attrs);
 const control=button(label,fn,{...attrs,class:'xwe-chromatic-action','data-xwe-chromatic-action':key,'aria-label':label});
 control.style.setProperty('--xwe-accent',asset.accent);control.style.setProperty('--xwe-mid',asset.mid);control.style.setProperty('--xwe-tip',asset.tip);
 const icon=$('span',{class:'xwe-chromatic-mark','aria-hidden':'true'});icon.innerHTML=asset.svg;
 const name=$('span',{class:'xwe-chromatic-label'},label);control.replaceChildren(icon,name);
 return control;
};
const WAVE_UI_ICONS=Object.freeze({
 play:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="currentColor" focusable="false"><path d="M7.5 4.8a1.1 1.1 0 0 1 1.66-.95l11.2 6.8a1.1 1.1 0 0 1 0 1.9l-11.2 6.8A1.1 1.1 0 0 1 7.5 18.4V4.8Z"/></svg>',
 loop:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M17 2.8 20.5 6.3 17 9.8"/><path d="M3.5 11.5v-1.2a4 4 0 0 1 4-4h13"/><path d="M7 21.2 3.5 17.7 7 14.2"/><path d="M20.5 12.5v1.2a4 4 0 0 1-4 4h-13"/></svg>',
 stop:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="currentColor" focusable="false"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>',
 close:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" focusable="false"><path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5"/></svg>',
 snapZero:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M2.5 12h19" opacity=".45" stroke-dasharray="2 2"/><path d="M3.5 16.5C7 16.5 8.5 12 12 12s5-4.5 8.5-4.5"/><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/></svg>',
 stopwatch:'<svg aria-hidden="true" class="xwe-range-icon-svg" viewBox="0 0 24 24" fill="none" focusable="false"><rect x="8.6" y="1" width="6.8" height="2.3" rx="1" fill="#bae6fd"/><rect x="10.8" y="3.1" width="2.4" height="2.2" fill="#7dd3fc"/><path d="M17.3 5.7l1.8-1.8 1.5 1.5-1.8 1.8" fill="#7dd3fc"/><circle cx="12" cy="13.5" r="8.6" fill="#081224" stroke="#93c5fd" stroke-width="1.9"/><circle cx="12" cy="13.5" r="6.7" stroke="#38bdf8" stroke-opacity=".32" stroke-width=".9"/><path d="M12 13.5V7.1a6.4 6.4 0 0 1 4.9 2.3Z" fill="#38bdf8" fill-opacity=".22"/><path d="M12 6.8v1.5M12 18.7v1.5M5.3 13.5h1.5M17.2 13.5h1.5" stroke="#cbd5e1" stroke-width="1.35" stroke-linecap="round"/><path d="M12 13.5 16.2 9.7" stroke="#fb7185" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="13.5" r="1.5" fill="#f8fafc" stroke="#fb7185" stroke-width=".8"/></svg>',
 download:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M10 3v9.2"/><path d="M6.3 9 10 12.7 13.7 9"/><path d="M3.5 15v1.2A1.8 1.8 0 0 0 5.3 18h9.4a1.8 1.8 0 0 0 1.8-1.8V15"/></svg>',
 goldenInsertLeft:'<svg aria-hidden="true" class="xwe-gm-svg" viewBox="0 0 20 18" fill="none" focusable="false"><path d="M4.5 2v11.5M1.6 10.6 4.5 14.3 7.4 10.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><rect x="8.8" y="3.5" width="9.2" height="11" rx="1.6" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.35" stroke-opacity=".8"/></svg>',
 zoomSelection:'<svg aria-hidden="true" focusable="false" viewBox="0 0 22 18" width="20" height="16" fill="none"><rect x="1.5" y="2" width="11" height="10" rx="1.5" fill="rgba(168,85,247,.28)" stroke="#c084fc" stroke-width="1.3"/><path d="M3.2 7h1.2l1-2.4 1.4 4.8 1.4-3.6 1 1.2h1.6" stroke="#e9d5ff" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12.6" cy="9.2" r="4.6" fill="rgba(15,23,42,.35)" stroke="currentColor" stroke-width="1.7"/><path d="M16 12.6l4 4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
 fullView:'<svg aria-hidden="true" focusable="false" viewBox="0 0 26 16" width="24" height="15" fill="none"><path d="M1.5 8h4.5M1.5 8l2.6-2.6M1.5 8l2.6 2.6M24.5 8H20M24.5 8l-2.6-2.6M24.5 8l-2.6 2.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 8C8.8 5.2 10.8 3.8 13 3.8S17.2 5.2 18.8 8C17.2 10.8 15.2 12.2 13 12.2S8.8 10.8 7.2 8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="13" cy="8" r="2.1" fill="currentColor"/><circle cx="13.7" cy="7.3" r=".6" fill="#0b1020"/></svg>',
 viewWave:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 16" width="18" height="14" fill="none"><path d="M1 8h2l1.5-4 2 9 2-12 2 13 2-10 2 7 1.5-3H19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 viewSpectrum:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 16" width="18" height="14" fill="currentColor"><rect x="1" y="12.5" width="18" height="2" rx="1"/><rect x="2" y="9" width="15" height="1.6" rx=".8" opacity=".8"/><rect x="3" y="5.8" width="11" height="1.4" rx=".7" opacity=".6"/><rect x="5" y="3" width="7" height="1.2" rx=".6" opacity=".42"/><rect x="7" y=".8" width="4" height="1" rx=".5" opacity=".28"/></svg>',
 goldenInsertRight:'<svg aria-hidden="true" class="xwe-gm-svg" viewBox="0 0 20 18" fill="none" focusable="false"><rect x="2" y="3.5" width="9.2" height="11" rx="1.6" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.35" stroke-opacity=".8"/><path d="M15.5 2v11.5M12.6 10.6 15.5 14.3 18.4 10.6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 undoFire:'<svg aria-hidden="true" class="xwe-btn-svg xwe-undo-fire-svg" viewBox="0 0 24 22" focusable="false"><defs><radialGradient id="xwe-undo-fire-grad" cx="38%" cy="42%" r="68%" fx="34%" fy="40%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="28%" stop-color="#fde047"/><stop offset="56%" stop-color="#fb923c"/><stop offset="82%" stop-color="#ef4444"/><stop offset="100%" stop-color="#b91c1c"/></radialGradient></defs><path d="M9.4 2.4 2 8.7l7.4 6.3v-3.7h4.2c2.7 0 4.6 1.5 4.6 3.7 0 2.1-1.6 3.4-4 3.4H9.8v2.6h4.6c4.3 0 7.6-2.5 7.6-6.2 0-3.8-3.3-6.4-8.1-6.4H9.4V2.4Z" fill="url(#xwe-undo-fire-grad)" stroke="#fdba74" stroke-opacity=".72" stroke-width=".75" stroke-linejoin="round"/></svg>',
 redoGlow:'<svg aria-hidden="true" class="xwe-btn-svg xwe-redo-glow-svg" viewBox="0 0 24 22" focusable="false"><defs><radialGradient id="xwe-redo-glow-grad" cx="62%" cy="42%" r="68%" fx="66%" fy="40%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="28%" stop-color="#d9f99d"/><stop offset="58%" stop-color="#4ade80"/><stop offset="84%" stop-color="#16a34a"/><stop offset="100%" stop-color="#15803d"/></radialGradient></defs><path d="M14.6 2.4 22 8.7l-7.4 6.3v-3.7h-4.2c-2.7 0-4.6 1.5-4.6 3.7 0 2.1 1.6 3.4 4 3.4h4.4v2.6H9.6C5.3 21 2 18.5 2 14.8c0-3.8 3.3-6.4 8.1-6.4h4.5V2.4Z" fill="url(#xwe-redo-glow-grad)" stroke="#bbf7d0" stroke-opacity=".72" stroke-width=".75" stroke-linejoin="round"/></svg>',
 send:'<svg aria-hidden="true" class="xwe-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M21 3 10 14"/><path d="m21 3-6.6 18a.7.7 0 0 1-1.3.05L10 14l-7.05-3.1A.7.7 0 0 1 3 9.6L21 3Z"/></svg>',
 sendStable:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><circle cx="12" cy="12" r="7.4" stroke="#fbbf24" stroke-width="2" stroke-dasharray="30 9"/><path d="M17.8 6.4l1.1 3.7-3.8-.5" stroke="#fde68a" stroke-width="2"/><circle cx="12" cy="12" r="2.2" fill="#fbbf24" fill-opacity=".35" stroke="#fcd34d" stroke-width="1.5"/></svg>',
 sendPink:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 20 18" fill="none" focusable="false"><rect x="1.5" y="12.5" width="4.5" height="3.2" rx="1" fill="#f9a8d4"/><rect x="7" y="9" width="5.5" height="3.2" rx="1" fill="#ec4899"/><rect x="13.5" y="5.5" width="5" height="3.2" rx="1" fill="#c084fc"/><rect x="8.5" y="2.2" width="4" height="2.6" rx=".9" fill="#e9d5ff"/></svg>',
 sendRoot:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M3.5 9.2h12.8M3.5 13.5h12.8M3.5 17.8h12.8" stroke="#c084fc" stroke-width="1.3" stroke-opacity=".52"/><ellipse cx="7.4" cy="15.8" rx="2.7" ry="2" transform="rotate(-18 7.4 15.8)" fill="#c084fc"/><path d="M9.9 15.2V6.3l5.1-1.3v3" stroke="#e9d5ff" stroke-width="1.95"/><path d="M14.2 15.5h6.1m-2.3-2.4 2.6 2.4-2.6 2.4" stroke="#f0abfc" stroke-width="1.95"/></svg>',
 sendMultitrack:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 22 18" fill="none" focusable="false"><rect x="1.5" y="2.2" width="8.5" height="3.6" rx="1.1" fill="#22d3ee"/><rect x="11.5" y="2.2" width="9" height="3.6" rx="1.1" fill="#a855f7"/><rect x="4" y="7.2" width="11.5" height="3.6" rx="1.1" fill="#f59e0b"/><rect x="16.8" y="7.2" width="3.7" height="3.6" rx="1.1" fill="#ec4899"/><rect x="1.5" y="12.2" width="13.5" height="3.6" rx="1.1" fill="#10b981"/><rect x="16.3" y="12.2" width="4.2" height="3.6" rx="1.1" fill="#3b82f6"/><line x1="9.5" y1="1.2" x2="9.5" y2="16.8" stroke="#f8fafc" stroke-width="1.35" stroke-linecap="round"/></svg>',
 sendSample:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M4.5 4.5h12.2l2.8 2.8v12.2a1.4 1.4 0 0 1-1.4 1.4H5.9a1.4 1.4 0 0 1-1.4-1.4V4.5Z" fill="#7c3aed" fill-opacity=".24" stroke="#a78bfa" stroke-width="1.85"/><path d="M7.6 4.5v5h7.6v-5" fill="#c4b5fd" fill-opacity=".26" stroke="#ddd6fe" stroke-width="1.55"/><rect x="7.8" y="13.2" width="8.4" height="5.8" rx="1" fill="#a78bfa" fill-opacity=".22" stroke="#c4b5fd" stroke-width="1.55"/></svg>',
 sendDonor:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round" focusable="false"><rect x="3.4" y="4.5" width="3.8" height="15" rx="1" fill="#06b6d4" fill-opacity=".26" stroke="#22d3ee" stroke-width="1.7"/><rect x="8.8" y="6.8" width="3.8" height="12.7" rx="1" fill="#0891b2" fill-opacity=".24" stroke="#67e8f9" stroke-width="1.7"/><path d="M14.3 6.2l3.1 13.1" stroke="#38bdf8" stroke-width="1.9"/><path d="M17.2 7.2h4.2M19.3 5.1v4.2" stroke="#a5f3fc" stroke-width="2"/></svg>',
 sendCarrier:'<svg aria-hidden="true" class="xwe-send-svg" viewBox="0 0 28 24" fill="none" stroke-linecap="round" focusable="false"><defs><linearGradient id="xwe-send-carrier-grad" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#ef4444"/><stop offset="52%" stop-color="#fb923c"/><stop offset="100%" stop-color="#fde047"/></linearGradient></defs><path d="M3 18.5C9.5 18.5 11.5 13 17.5 13S23 16 25.5 15.5" stroke="url(#xwe-send-carrier-grad)" stroke-width="2.65"/><path d="M3 13.2C9.5 13.2 11.5 8.2 17.5 8.2S23 10.8 25.5 10.3" stroke="#2dd4bf" stroke-width="1.85" opacity=".9"/><path d="M3 8.2C9.5 8.2 11.5 4.2 17.5 4.2S23 6.2 25.5 5.8" stroke="#5eead4" stroke-width="1.4" opacity=".6"/></svg>'
});
/* icon-only button: the label lives in aria-label / title */
const iconButton=(iconKey,onClick,attrs)=>{const el=button('',onClick,attrs);el.innerHTML=WAVE_UI_ICONS[iconKey]||'';return el};
const setIconButtonContent=(el,iconKey,label,iconAfter=false)=>{
 if(!el)return;
 const icon=$('span',{class:'xwe-btn-icon','aria-hidden':'true'});
 icon.innerHTML=WAVE_UI_ICONS[iconKey]||'';
 if(!label){el.replaceChildren(icon);return}
 const text=$('span',{class:'xwe-btn-label'},label);
 el.replaceChildren(...(iconAfter?[text,icon]:[icon,text]));
};

const core=()=>root.__XenWaveCoreW01,dsp=()=>root.__XenWaveDSPW01;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),fmt=(v,n=3)=>Number(v||0).toFixed(n);
function channels(asset){return asset?.channelCount>1&&asset.leftSamples?.length&&asset.rightSamples?.length?[asset.leftSamples,asset.rightSamples]:[asset?.monoSamples||asset?.leftSamples||new Float32Array()]}
const peakMipCache=new WeakMap();
function buildChannelMip(samples){
 const n=samples.length;if(n<512)return null;
 const len0=(n+255)>>8,l0=new Float32Array(len0*2);
 for(let b=0;b<len0;b++){
  const i0=b<<8,i1=Math.min(n,i0+256);let lo=Infinity,hi=-Infinity;
  for(let i=i0;i<i1;i++){const v=samples[i]||0;if(v<lo)lo=v;if(v>hi)hi=v}
  l0[b*2]=lo===Infinity?0:lo;l0[b*2+1]=hi===-Infinity?0:hi;
 }
 const len1=(len0+15)>>4,l1=new Float32Array(len1*2);
 for(let b=0;b<len1;b++){
  const j0=b<<4,j1=Math.min(len0,j0+16);let lo=Infinity,hi=-Infinity;
  for(let j=j0;j<j1;j++){const a=l0[j*2],c=l0[j*2+1];if(a<lo)lo=a;if(c>hi)hi=c}
  l1[b*2]=lo===Infinity?0:lo;l1[b*2+1]=hi===-Infinity?0:hi;
 }
 return {n,len0,l0,len1,l1};
}
function getAssetMips(asset,cs){
 let mips=peakMipCache.get(asset);
 if(!mips||mips.length!==cs.length||mips.some((m,i)=>m&&m.n!==cs[i].length)){
  mips=cs.map(buildChannelMip);peakMipCache.set(asset,mips);
 }
 return mips;
}
function queryExactPeak(samples,mip,a,b,out,idx){
 let lo=Infinity,hi=-Infinity;
 const span=b-a;
 if(!mip||span<512){
  for(let i=a;i<b;i++){const y=samples[i]||0;if(y<lo)lo=y;if(y>hi)hi=y}
 }else{
  const scanRaw=(s,e)=>{for(let i=s;i<e;i++){const y=samples[i]||0;if(y<lo)lo=y;if(y>hi)hi=y}};
  const scanL0=(b0,b1)=>{const l0=mip.l0;for(let k=b0;k<b1;k++){const v0=l0[k*2],v1=l0[k*2+1];if(v0<lo)lo=v0;if(v1>hi)hi=v1}};
  const b0Start=(a+255)>>8,b0End=b>>8;
  if(b0Start<b0End){
   scanRaw(a,b0Start<<8);
   if(b0End-b0Start>=32){
    const b1Start=(b0Start+15)>>4,b1End=b0End>>4;
    if(b1Start<b1End){
     scanL0(b0Start,b1Start<<4);
     const l1=mip.l1;
     for(let k=b1Start;k<b1End;k++){const v0=l1[k*2],v1=l1[k*2+1];if(v0<lo)lo=v0;if(v1>hi)hi=v1}
     scanL0(b1End<<4,b0End);
    }else scanL0(b0Start,b0End);
   }else scanL0(b0Start,b0End);
   scanRaw(b0End<<8,b);
  }else scanRaw(a,b);
 }
 out[idx]=lo===Infinity?0:lo;out[idx+1]=hi===-Infinity?0:hi;
}
function peaks(asset,range,width){
 let cache=peakCache.get(asset);if(!cache){cache=new Map();peakCache.set(asset,cache)}
 const w=Math.max(1,Math.round(width));
 const key=[range.startSec,range.durationSec,w].join(':');
 if(cache.has(key)){const hit=cache.get(key);cache.delete(key);cache.set(key,hit);return hit}
 const sr=asset.sampleRate,cs=channels(asset),mips=getAssetMips(asset,cs);
 const start=Math.max(0,Math.floor(range.startSec*sr)),end=Math.min(cs[0].length,Math.ceil((range.startSec+range.durationSec)*sr)),span=Math.max(1,end-start);
 const result=cs.map((samples,ci)=>{
  const out=new Float32Array(w*2),mip=mips[ci];
  for(let x=0;x<w;x++){
   const a=start+Math.floor(x/w*span),b=Math.min(end,Math.max(a+1,start+Math.floor((x+1)/w*span)));
   queryExactPeak(samples,mip,a,b,out,x*2);
  }
  return out;
 });
 if(cache.size>=12)cache.delete(cache.keys().next().value);
 cache.set(key,result);return result;
}
/* WAVE-SPEC-01: view (Wave | Spectrum) and colour profiles, shared by every Wave Editor, remembered per browser */
const VIEW_KEY='xensonar.waveEditor.view.v1';
const viewPrefs=(()=>{const d={mode:'wave',wave:'classic',spectral:'turquoise',detailHeight:null,overviewScale:null,rangeUnit:'sec',goldenMoveMode:'mix',fxFocus:'morph',playMode:'play',exportFormat:'float32',exportScope:'full',editorOpen:false};try{const s=JSON.parse(root.localStorage?.getItem(VIEW_KEY)||'null');if(s&&typeof s==='object'){if(s.mode==='spectral')d.mode='spectral';if(typeof s.wave==='string')d.wave=s.wave;if(typeof s.spectral==='string')d.spectral=s.spectral;if(Number.isFinite(s.detailHeight)&&s.detailHeight>=124&&s.detailHeight<=900)d.detailHeight=Math.round(s.detailHeight);if(Number.isFinite(s.overviewScale)&&s.overviewScale>=0.3&&s.overviewScale<=1)d.overviewScale=clamp(Number(s.overviewScale),1/3,1);if(s.rangeUnit==='frame')d.rangeUnit='frame';if(['mix','insert-left','insert-right'].includes(s.goldenMoveMode))d.goldenMoveMode=s.goldenMoveMode;if(s.fxFocus==='scratch')d.fxFocus='scratch';if(s.playMode==='loop')d.playMode='loop';if(['float32','pcm24','pcm16','flac24','flac16'].includes(s.exportFormat))d.exportFormat=s.exportFormat;if(s.exportScope==='crop')d.exportScope='crop';if(typeof s.editorOpen==='boolean')d.editorOpen=s.editorOpen}}catch{}return d})();
function saveViewPrefs(){try{root.localStorage?.setItem(VIEW_KEY,JSON.stringify(viewPrefs))}catch{}}
// store the choice, update every editor's switch and repaint every open editor
function applyViewPrefs(){saveViewPrefs();for(const e of liveEditors){e.syncViewUI();if(e.enabled){e.options.onViewChange?.();e.drawScratchpad()}}}
const spectralApi=()=>root.__XenWaveSpectral||null;
const CLASSIC_WAVE={bg:'#030817',L:'#7dd3fc',R:'#c4a7ff',mid:'#33405a'};
function waveProfile(){return spectralApi()?.WAVE_PROFILES?.[viewPrefs.wave]||CLASSIC_WAVE}
function drawStereo(ctx,asset,range,width,height,gain=1,owner=null){
 if(!asset)return false;
 const editor=canvasOwners.get(ctx.canvas);asset=editor?.paint?.displayAsset(asset)||asset;/* SPECTRAL-PAINT-01: open spectral edits show (and sound) as their rendered preview */
 const hover=editor?.hoverChannelLabel,cs=channels(asset),lane=height/cs.length,prof=waveProfile();
 ctx.save();
 let spectral=false;
 if(viewPrefs.mode==='spectral'&&spectralApi()){const who=owner||editor,detail=!!editor&&ctx.canvas===editor.options.detailCanvas;if(detail)editor.lastSpectralGain=gain;try{spectral=spectralApi().draw(ctx,asset,cs,range,width,height,gain,{profile:viewPrefs.spectral,onProgress:who?.specProgress,freqView:detail?editor.freqView:null/* vertical zoom: the Loop-Mask spectrum only */})}catch(error){console.warn('[Wave Editor W01] spectral view failed:',error)}}
 if(!spectral){
  const sr=asset.sampleRate||48000,startF=Math.max(0,range.startSec*sr),spanF=Math.max(1e-6,range.durationSec*sr),spp=spanF/Math.max(1,width);
  ctx.fillStyle=prof.bg;ctx.fillRect(0,0,width,height);
  if(spp<1.5&&cs[0].length>=2){
   // Sample-accurate continuous waveform polyline when zoomed to <= 1.5 samples/px
   const i0=Math.max(0,Math.floor(startF)-1),i1=Math.min(cs[0].length-1,Math.ceil(startF+spanF)+1),drawDots=spp<0.2;
   for(let c=0;c<cs.length;c++){
    const middle=lane*(c+.5),samples=cs[c],col=c?prof.R:prof.L;
    ctx.strokeStyle=prof.mid;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,middle+.5);ctx.lineTo(width,middle+.5);ctx.stroke();
    ctx.strokeStyle=col;ctx.lineWidth=1.25;ctx.lineJoin='round';ctx.beginPath();
    for(let i=i0;i<=i1;i++){
     const px=(i-startF)/spanF*width,py=middle-clamp((samples[i]||0)*gain,-1,1)*lane*.41;
     if(i===i0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.stroke();
    if(drawDots){
     ctx.fillStyle=col;
     for(let i=i0;i<=i1;i++){
      const px=(i-startF)/spanF*width,py=middle-clamp((samples[i]||0)*gain,-1,1)*lane*.41;
      ctx.fillRect(px-1.5,py-1.5,3,3);
     }
    }
   }
  }else{
   const ps=peaks(asset,range,width);
   for(let c=0;c<ps.length;c++){
    const middle=lane*(c+.5),p=ps[c];
    ctx.strokeStyle=c?prof.R:prof.L;ctx.lineWidth=1;ctx.beginPath();
    for(let x=0;x<width;x++){ctx.moveTo(x+.5,middle-clamp(p[x*2+1]*gain,-1,1)*lane*.41);ctx.lineTo(x+.5,middle-clamp(p[x*2]*gain,-1,1)*lane*.41)}ctx.stroke();
    ctx.strokeStyle=prof.mid;ctx.beginPath();ctx.moveTo(0,middle+.5);ctx.lineTo(width,middle+.5);ctx.stroke();
   }
  }
 }
 for(let c=0;c<cs.length;c++){
  const ch=cs.length===1?'MONO':c?'R':'L',isHover=hover?.canvas===ctx.canvas&&hover?.channel===ch;
  const selected=editor?.channel==='all'||editor?.channel===ch;
  ctx.fillStyle=isHover?'#ffffff':selected?(c?'#e5cfff':'#b5f0ff'):'#72809a';
  const compact=lane<24;
  const fontPx=compact?(isHover?Math.max(10,Math.round(lane*.68)):Math.max(8,Math.round(lane*.54))):(isHover?16:11);
  const labelY=compact?lane*c+Math.max(fontPx,Math.round(lane*.76)):lane*c+18;
  ctx.font=`700 ${fontPx}px system-ui`;
  if(spectral){ctx.lineWidth=3;ctx.lineJoin='round';ctx.strokeStyle='rgba(0,0,0,.85)';ctx.strokeText(ch,24,labelY)}
  ctx.fillText(ch,24,labelY);
 }
 ctx.restore();return true;
}
function registry(){const r=dsp()?.getRegistry?.()||dsp()?.registry||[];return Array.isArray(r)?r:Object.entries(r).map(([type,v])=>({type,...v}))}
function selectableEffects(){const hasVst=!!root.__XenDesktop?.wavePlugin;return registry().filter(e=>e.type!=='fadeIn'&&e.type!=='fadeOut'&&(!e.desktopOnly||hasVst))}
function definitions(effect){const p=effect?.params||effect?.parameters||{};return Array.isArray(p)?p.map(x=>[x.key||x.id,x]):Object.entries(p).map(([key,value])=>[key,typeof value==='object'?value:{default:value}])}
const ENGLISH_EFFECT_TEXT=Object.freeze({
 'Effekte':'Effects','Lautstärke & Dynamik':'Gain & Dynamics','Delay & Raum':'Delay & Space','Verzerrung & Amp':'Distortion & Amp','Stereo & Kanäle':'Stereo & Channels',
 'Verstärkung':'Gain','Einblenden':'Fade In','Ausblenden':'Fade Out','Tiefpass':'Low-Pass Filter','Hochpass':'High-Pass Filter','Bandpass':'Band-Pass Filter','Kerbfilter':'Notch Filter','Parametrischer EQ':'Parametric EQ',
 'Kompressor':'Compressor','Algorithmischer Hall':'Reverb','Sättigung / Distortion':'Saturation / Distortion','Stereobreite':'Stereo Width',
 'Frequenz':'Frequency','Resonanz Q':'Resonance Q','Effektanteil':'Wet Mix','LFO-Frequenz':'LFO Rate','Bandverstärkung':'Band Gain','Schwelle':'Threshold','Verhältnis':'Ratio','Knie':'Knee','Aufholverstärkung':'Makeup Gain','Vorausschau':'Lookahead','Expansionsverhältnis':'Expansion Ratio','Delayzeit':'Delay Time','Rückkopplung':'Feedback','Raumgröße':'Room Size','Höhendämpfung':'High-Frequency Damping','Modulationstiefe':'Modulation Depth','Basisdelay':'Base Delay','Balance':'Balance','Kurvenexponent':'Curve Exponent'
});
/* MTW-03: an interval typed the XenSonar way: a frequency ratio (3/2, 7:4, 1.5x) or cents (50, -1200, "386.3 ct"). A plain number is cents for pitch and a factor for length. */
function parseInterval(text,kind){const t=String(text??'').trim().toLowerCase().replace(',','.');if(!t)return kind==='time'?1:1;
 let m=/^([+-]?\d*\.?\d+)\s*[/:]\s*(\d*\.?\d+)$/.exec(t);if(m){const a=Number(m[1]),b=Number(m[2]);return a>0&&b>0?a/b:NaN}
 m=/^x?\s*([+-]?\d*\.?\d+)\s*x$|^x\s*([+-]?\d*\.?\d+)$/.exec(t);if(m){const v=Number(m[1]??m[2]);return v>0?v:NaN}
 m=/^([+-]?\d*\.?\d+)\s*(c|ct|cent|cents)?$/.exec(t);if(!m)return NaN;const v=Number(m[1]);if(kind==='time'&&!m[2])return v>0?v:NaN;return Math.pow(2,v/1200)}
function displayText(t){return ENGLISH_EFFECT_TEXT[t]||t}
function displayEffect(effect){return displayText(effect?.label||effect?.type||'Effect')}
function category(effect){return displayText(effect.category||'Effects')}

function attach(options){const canvas=options.detailCanvas;if(!canvas)return()=>{};let inst=instances.get(canvas);if(inst){inst.update(options);return()=>{}}try{inst=new Editor(options)}catch(error){console.warn('[Wave Editor W01] source unsupported:',error);return()=>{}}instances.set(canvas,inst);liveEditors.add(inst);return()=>{inst.dispose();liveEditors.delete(inst);instances.delete(canvas)}}
class Editor{
 constructor(options){this.options=options;/* UNDO-MASK-01: mask / Taktometer steps of the host join this editor's Undo; each remembers how many audio edits existed then, so one Undo walks back in the order of the actions */this.maskUndo=[];this.onMaskUndoPush=()=>{const sel=this.doc?.selection;this.maskUndo.push({at:this.doc?.history?.past?.length||0,start:sel?.start,end:sel?.end});if(this.maskUndo.length>60)this.maskUndo.shift();if(this.undoApplyButton)this.undoApplyButton.disabled=!this.canUndoDocument()};globalThis.addEventListener?.('xensonar:mask-undo-push',this.onMaskUndoPush);this.bluePanFrame=null;this.bluePanHeld=null;this.rangeUnit=viewPrefs.rangeUnit||'sec';this.rangeStepTimer=null;this.rangeStepFrame=null;this.rangeStepHeld=null;this.bluePanStopOnBlur=()=>{this.stopBluePan();this.stopRangeStep()};this.bluePanStopOnVisibility=()=>{if(document.hidden){this.stopBluePan();this.stopRangeStep()}};root.addEventListener('blur',this.bluePanStopOnBlur);document.addEventListener('visibilitychange',this.bluePanStopOnVisibility);this.enabled=false;this.playMode=viewPrefs.playMode==='loop'?'loop':'play';this.loopPlaying=false;this.sendPopover=null;this.sendFilterOpen=false;this.sendOutside=null;this.sendBridgeUnsub=null;this.goldenMoveArmed=false;this.goldenMoveMode=viewPrefs.goldenMoveMode||'mix';this.goldenGesture=null;this.goldenInsertEdgeEl=null;this.goldenMoveGroup=null;this.doc=null;this.source=null;this.nodes=[];this.activeNode=null;this.eqVisible=false;this.channel='all';this.maskVertical={top:0,bottom:1};this.activeWorkspace='project';this.fxFocus=viewPrefs.fxFocus||'morph';this.scratchContext=null;this.projectContext=null;this.renderToken=0;this.lastResult=null;this.computeJob=null;this.computeNoticeTimer=null;this.status='Ready · Right-click either waveform for editing and effects.';this.update(options);this.context=e=>this.contextMenu(e);options.detailCanvas.addEventListener('contextmenu',this.context);options.overviewCanvas?.addEventListener('contextmenu',this.context);const region=options.detailCanvas.closest('[data-material-intake-gateway="true"]')||document;this.launchHost=region.querySelector('[data-xwe-launch-slot="true"]');this.launch=button('Wave Editor',()=>this.open(),{class:'xwe-launch',title:'Open stereo Wave Editor · right-click the waveform','aria-label':'Open Wave Editor'});this.launchClose=button('',()=>this.close(),{class:'xwe-launch-close','aria-label':'Close Wave Editor',title:'Close Wave Editor (Esc)',hidden:true});setIconButtonContent(this.launchClose,'close','Close',true);this.launchHost?.append(this.launch,this.launchClose);this.editPointerDown=e=>this.beginEditPointer(e);this.goldenDoubleClick=e=>this.toggleGoldenMove(e);this.channelPointerDown=e=>this.handleChannelPointerDown(e);
 this.hoverPointerMove=e=>this.onWavePointerMove(e);
 this.hoverPointerLeave=e=>this.onWavePointerLeave(e);
 for(const canvas of [options.overviewCanvas,options.detailCanvas])if(canvas){canvasOwners.set(canvas,this);canvas.addEventListener('pointerdown',this.channelPointerDown,true);canvas.addEventListener('pointermove',this.hoverPointerMove,true);canvas.addEventListener('pointerleave',this.hoverPointerLeave,true)}
 this.attachLoopMaskResize();
 this.attachOverviewResize();
 this.meterCanvas=null;
 this.meterPointerMove=e=>this.onMeterPointerMove(e);
 this.meterPointerLeave=e=>this.onMeterPointerLeave(e);
 this.meterPointerDown=e=>{if(e.button!==0)return;if(this.meterCanvas)this.meterCanvas.dataset.xweDownX=String(e.clientX);const region=this.meterPointerRegion(e);if(!region)return;this.beginEditPointer(e,region,this.meterCanvas)};
 this.meterDoubleClick=e=>{if(e.button!==0||!this.meterPointerRegion(e))return;if(this.meterCanvas){this.meterCanvas.dataset.xweSuppressClick='1';root.setTimeout(()=>{if(this.meterCanvas?.dataset.xweSuppressClick==='1')delete this.meterCanvas.dataset.xweSuppressClick},300)}this.stopAudio();this.options.stopSourcePreview?.();this.toggleGoldenMove(e,true)};
 this.bindMeterCanvas(options.meterCanvas);
 options.detailCanvas.addEventListener('pointerdown',this.editPointerDown,true);options.detailCanvas.addEventListener('dblclick',this.goldenDoubleClick,true);this.key=e=>this.handleKey(e);/* WAVE-KEYS-03: the edit keys belong to the editor when the LAST pointer press was inside its audio box (waveforms, Loop Mask, Taktometer, 'Wave Editor' button, editor panel, or portaled Spectral Paint popovers), even if the focus stayed on a button there */this.keyZone=e=>{const g=this.options.detailCanvas?.closest?.('[data-material-intake-gateway]')||this.options.detailCanvas?.parentElement,p=this.paint;this.pointerOwnsKeys=!!(g&&g.contains(e.target))||!!this.dialog?.contains(e.target)||!!p?.toolsEl?.contains(e.target)||!!p?.bar?.contains(e.target)||!!p?.layersDock?.contains(e.target)||!!p?.stampPerspPopover?.contains(e.target)||!!p?.donorPopover?.contains(e.target)||!!p?.loupePopover?.contains(e.target)};this.listenKeys(forgeAwake);this.eqLastConfigs=new Map();this.eqUnsubscribe=root.__XenWaveOfflineEQ?.subscribe(()=>{let changed=false;for(const n of this.nodes){if(n.type!=='liveRoomEQ')continue;const cfg=root.__XenWaveOfflineEQ.get(n.eqSourceKey);if(this.eqLastConfigs.get(n.eqSourceKey)!==cfg){this.eqLastConfigs.set(n.eqSourceKey,cfg);changed=true}}if(changed)this.invalidate()});this.vstPlugins=[];this.vstPluginsLoaded=false;this.vstUnsubscribe=root.__XenDesktop?.wavePlugin?.onChanged?.(ev=>{if(!ev||!ev.stageKey)return;const node=this.nodes.find(n=>n.type==='vstPlugin'&&n.vstStageKey===ev.stageKey);if(!node)return;if(typeof ev.stateB64==='string')node.vstStateB64=ev.stateB64;node.vstStateRev=Number(ev.stateVersion)||((node.vstStateRev||0)+1);this.invalidate();if(ev.closed)this.setStatus((node.pluginName||'Plug-in')+' state saved · Preview FX or Apply / Bake.')});this.vstRackUnsubscribe=root.__XenDesktop?.onRackChanged?.(()=>{void this.refreshVstPlugins(true)});if(root.__XenDesktop?.wavePlugin)void this.refreshVstPlugins(false)}
 handleKey(e){/* WAVE-KEYS-01: a mouse click on the waveform or the Taktometer leaves the focus on the focusable Forge panel that hosts the canvases (not on the canvas), so Delete/Backspace/Space/arrows were ignored until a button was clicked; that host counts as the editor's own focus */const host=this.options.detailCanvas?.closest?.('[tabindex]');
  /* WAVE-KEYS-03 room separation: FORGE-SLEEP-01 removes this listener while the Forge is parked */if(!this.options.detailCanvas?.isConnected)return;
  const p=this.paint,inPaintUI=!!(p?.toolsEl?.contains(e.target)||p?.bar?.contains(e.target)||p?.layersDock?.contains(e.target)||p?.stampPerspPopover?.contains(e.target)||p?.donorPopover?.contains(e.target)||p?.loupePopover?.contains(e.target));
  const editable=/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||!!e.target.isContentEditable,foreign=!this.dialog?.contains(e.target)&&!inPaintUI&&!!e.target.closest?.('[role=menu],[role=listbox],[role=dialog]'),zone=!!this.pointerOwnsKeys&&!editable&&!foreign,nav=!!e.target.closest?.('header')&&!e.target.closest('[data-xen-forge-room]')&&!editable&&!foreign;/* FORGE-SLEEP-01: the room navigation owns no edit key. Coming back by a header button leaves the focus on it; for the awake editor that counts as focus nowhere (Backspace/Delete/Ctrl+X cut at once, as after any other way in) */
  /* only the EDIT keys are taken when the focus is on the Forge panel or nowhere: Escape, Space and the arrows stay with whoever owns them (e.g. the Taktometer menu) */
  const editKey=['Delete','Backspace'].includes(e.key)||((e.ctrlKey||e.metaKey)&&['x','c','v','z','y'].includes(String(e.key).toLowerCase())),weak=(host&&e.target===host)||/^(BODY|HTML)$/.test(e.target.tagName)||zone||nav;/* WAVE-KEYS-02: in the import view the editor panel is not open (edits come from the right-click menu); the edit keys run the SAME runEdit as that menu there too (Delete/Backspace = Ripple Delete, Ctrl+X/C/V/Z/Y) while the waveform or its Forge panel has focus */
  const __arb=root.__XenRuntimeHygiene?.focusArbitrator;
  const __act=(e.code==='Space'||e.key===' ')?'space':((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='z'?(e.shiftKey?'redo':'undo'):((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='y'?'redo':null));
  if(__arb&&__act){
   const __t=__arb.resolveTarget({action:__act,inTextInputOrDialog:editable||foreign,activeEditorId:this.overlay?'wave-editor':null,visibleRoomId:'forge'});
   if(__t.tier==='pointer-gesture'&&__t.ownerId&&__t.ownerId!=='wave-editor-edit')return;
  }
  if(!this.overlay){if(!this.doc||this.menu?.contains(e.target)||!(e.target===this.options.detailCanvas||e.target===this.options.overviewCanvas||(host&&e.target===host)||/^(BODY|HTML)$/.test(e.target.tagName)||zone||nav)||editable)return;
   const mod=e.ctrlKey||e.metaKey,k=String(e.key).toLowerCase();let type=null;
   if(!mod&&['Delete','Backspace'].includes(e.key))type='delete';else if(mod&&!e.shiftKey&&!e.altKey&&k==='x')type='cut';else if(mod&&!e.shiftKey&&!e.altKey&&k==='c')type='copy';else if(mod&&!e.shiftKey&&!e.altKey&&k==='v')type='insert';else if(mod&&k==='z')type=e.shiftKey?'redo':'undo';else if(mod&&k==='y')type='redo';
   if(type){e.preventDefault();e.stopImmediatePropagation();this.runEdit(type)}return}
  const editorOwnsKey=this.dialog?.contains(e.target)||inPaintUI||e.target===this.options.detailCanvas||e.target===this.options.overviewCanvas||e.target===this.scratchCanvas||zone||(weak&&editKey);
  /* ESC-MENU-01: with the pointer over the editor (zone) the editor takes every key; an open Taktometer menu still gets Escape first (it closes the menu, not the editor) */
  if(e.key==='Escape'&&!this.dialog?.contains(e.target)&&!inPaintUI&&document.querySelector('[data-xwe-meter-menu]'))return;
  if(!this.overlay||this.menu?.contains(e.target)||!editorOwnsKey)return;if(e.target.closest?.('[data-xwe-view-controls]'))return;if(e.key==='Tab')return;const isRangeField=!!e.target?.dataset?.xweRangeField,input=/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||isRangeField,mod=e.ctrlKey||e.metaKey;
  if(e.target.closest?.('[data-xwe-grid-map-view]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  const inOpenPopover=[this.sendPopover,this.mixPopover,p?.donorPopover,p?.stampPerspPopover,p?.loupePopover].some(el=>el?.contains?.(e.target));
  /* When focus is on an interactive button/option inside an open popover (Send, Mix, Donor, Stamp Perspective, Loupe),
     let Enter/Space activate that control natively instead of toggling transport or hijacking it. */
  if(inOpenPopover&&!input&&(e.key==='Enter'||e.code==='Enter'||e.key===' '||e.code==='Space')){
   if(/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)||e.target.closest?.('button,a,summary,[role="button"],[role="option"],[role="menuitem"]'))return;
  }
  // Hotkeys only when editor or waveform owns focus; other XenSonar instruments keep their keyboard events.
  e.stopImmediatePropagation();
  /* SPACE-SCROLL-01: Space on a slider / checkbox / button input is the editor's Hold key, never a page scroll or a toggle */
  if(input&&!isRangeField&&(e.code==='Space'||e.key===' ')&&e.target.tagName==='INPUT'&&/^(range|checkbox|radio|button|submit|reset|color|file|image)$/i.test(e.target.type||'')){e.preventDefault();return}
  if(input){
   if(isRangeField){
    if(mod&&['z','y'].includes(String(e.key).toLowerCase())){e.preventDefault();if(String(e.key).toLowerCase()==='z')this.runEdit(e.shiftKey?'redo':'undo');else this.runEdit('redo');return}
    this.handleRangeInputKey(e);return;
   }
   if(e.key==='Escape'){e.preventDefault();if(this.sendPopover){this.closeSendPopover();this.sendButton?.focus({preventScroll:true});return}if(p?.donorPopover){p.closeDonorPopover();p.donorPickerBtn?.focus?.({preventScroll:true});return}if(p?.stampPerspPopover){p.closeStampPerspective();p.stampPerspBtn?.focus?.({preventScroll:true});return}if(p?.loupePopover){p.closeLoupePopover();return}e.target.blur?.()}
   return;
  }
  if(e.key==='Escape'){
   if(this.sendPopover){e.preventDefault();this.closeSendPopover();this.sendButton?.focus({preventScroll:true});return}
   if(this.mixPopover){e.preventDefault();this.closeMixPane();return}
   if(p?.donorPopover){e.preventDefault();p.closeDonorPopover();p.donorPickerBtn?.focus?.({preventScroll:true});return}
   if(p?.stampPerspPopover){e.preventDefault();p.closeStampPerspective();p.stampPerspBtn?.focus?.({preventScroll:true});return}
   if(p?.loupePopover){e.preventDefault();p.closeLoupePopover();return}
  }
  if(this.paint?.handleKey(e))return;
  if(e.key==='Escape'){e.preventDefault();if(this.goldenMoveArmed&&!this.goldenGesture){this.goldenMoveArmed=false;this.syncGoldenMoveUI();this.options.onViewChange?.();this.setStatus('Golden Move cancelled.');return}this.close();return}
  if(mod){const key=e.key.toLowerCase();if(['z','y','c','x','v','a'].includes(key)){e.preventDefault();if(key==='z')this.runEdit(e.shiftKey?'redo':'undo');if(key==='y')this.runEdit('redo');if(key==='c')this.runEdit('copy');if(key==='x')this.runEdit('cut');if(key==='v'){if(e.shiftKey)this.openMixPane();else this.runEdit(e.altKey?'overwrite':'insert')}if(key==='a'){this.doc=core().setSelection(this.doc,0,this.doc.frames);this.applySelection();this.refresh(false)}}return}
  if(e.code==='Space'||e.key===' '){e.preventDefault();return}/* Space is exclusively Hold-to-Lock lane/edge in Wave Editor — never playback */
  if(e.code==='Enter'||e.key==='Enter'){e.preventDefault();if(e.repeat)return;this.togglePlayTransport();return}/* Enter toggles Play / Loop cleanly without key-repeat crackle */
  if(e.key==='z'||e.key==='Z'){e.preventDefault();this.snapZero();return}
  if(['Delete','Backspace'].includes(e.key)){e.preventDefault();this.runEdit('delete');return}
  if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();let f=this.doc.selection.start;if(e.key==='Home')f=0;else if(e.key==='End')f=this.doc.frames;else f=clamp(f+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?Math.round(this.doc.sampleRate*.01):1),0,this.doc.frames);this.doc=core().setSelection(this.doc,f,f);this.applySelection();this.refresh(false)}
 }


 setFxFocus(target){
  if(target!=='morph'&&target!=='scratch')return;
  this.fxFocus=target;
  if(viewPrefs.fxFocus!==target){viewPrefs.fxFocus=target;saveViewPrefs()}
  this.fxLayout?.setAttribute('data-xwe-fx-focus',target);
  this.morphFocusButton?.setAttribute('aria-pressed',String(target==='morph'));
  this.scratchFocusButton?.setAttribute('aria-pressed',String(target==='scratch'));
  if(target==='scratch')this.drawScratchpad();
  else this.requestMorphRefresh();
  this.scheduleFxLayout();
 }
 retainExpandedScratchHeight(){
  if(this.fxFocus!=='scratch'||!this.fxLayout||!this.scratchRoot||!this.scratchRoot.isConnected)return;
  const previous=parseFloat(this.fxLayout.style.getPropertyValue('--xwe-scratch-retained-height'))||0;
  const current=this.scratchRoot.getBoundingClientRect().height;
  if(current>previous+1)this.fxLayout.style.setProperty('--xwe-scratch-retained-height',Math.ceil(current)+'px');
 }
 scheduleFxLayout(){
  if(this.fxMeasureFrame)root.cancelAnimationFrame(this.fxMeasureFrame);
  this.fxMeasureFrame=root.requestAnimationFrame(()=>{
   this.fxMeasureFrame=null;
   if(!this.fxLayout||!this.morphArea||!this.scratchRoot||!this.fxLayout.isConnected)return;
   if(this.fxFocus!=='morph'&&root.innerWidth>900){
    this.fxLayout.style.removeProperty('--xwe-morph-reserve');
    return;
   }
   // Determine the free top-right band before the full-width native morph editor.
   // Avoid cyclic layout growth by subtracting the previous reserved margin.
   const pane=this.fxLayout.getBoundingClientRect();
   const morph=this.morphArea.getBoundingClientRect();
   const old=Number.parseFloat(this.fxLayout.style.getPropertyValue('--xwe-morph-reserve'))||0;
   const naturalTop=morph.top-pane.top-old;
   const scratchTop=35;
   const available=naturalTop-scratchTop-8;
   const extra=Math.max(0,163-available);
   this.fxLayout.style.setProperty('--xwe-morph-reserve',extra.toFixed(1)+'px');
   const height=Math.max(163,Math.min(258,available+extra));
   this.fxLayout.style.setProperty('--xwe-scratch-compact-height',height.toFixed(1)+'px');
  });
 }
 workspaceSnapshot(){return {doc:this.doc,nodes:this.nodes,activeNode:this.activeNode,channel:this.channel,maskVertical:{...this.maskVertical},bypass:this.bypass||false,lastResult:null,activeParam:this.activeParam,curveHistory:this.curveHistory,stampMeta:this.activeWorkspace==='scratch'?(this.scratchStampMeta||null):null}}
 restoreWorkspace(snapshot){this.doc=snapshot.doc;this.nodes=snapshot.nodes;this.activeNode=snapshot.activeNode;this.channel=snapshot.channel;this.maskVertical={...snapshot.maskVertical};this.bypass=!!snapshot.bypass;this.activeParam=snapshot.activeParam;this.curveHistory=snapshot.curveHistory;this.lastResult=null;if(this.activeWorkspace==='scratch')this.scratchStampMeta=snapshot.stampMeta||null}
 changeWorkspace(which){
  if(which===this.activeWorkspace){this.drawScratchpad();return true}
  if(which==='scratch'&&!this.scratchContext){this.setStatus('Copy audio in the project and choose Paste to Scratchpad first — or click Stamp → Pad.');return false}
  this.abort('choice');this.stopAudio();releaseWavePreview(this);this.cancelEditGesture?.();this.goldenMoveArmed=false;this.goldenGesture=null;this.syncGoldenMoveUI();this.closeMixPane();
  const savedPaint=this.paint?.saveWorkspaceState?.()||null;
  const outSnap={...this.workspaceSnapshot(),paintState:savedPaint};
  if(this.activeWorkspace==='project')this.projectContext=outSnap;
  else this.scratchContext=outSnap;
  const next=which==='project'?this.projectContext:this.scratchContext;
  if(!next)return false;
  this.activeWorkspace=which;this.restoreWorkspace(next);
  // A parent navigator can change the project's range while Scratchpad owns
  // the active document. On return, no old FX target may become active again.
  if(which==='project')this.syncFxTargetsToSelection();
  this.dialog?.setAttribute('data-xwe-active-workspace',which);
  this.scratchRoot?.setAttribute('data-active',String(which==='scratch'));
  this.projectSwitch?.setAttribute('aria-pressed',String(which==='project'));
  if(this.previewTargetButton)this.previewTargetButton.textContent=which==='scratch'?'B · Scratchpad':'B · Project';
  if(this.scratchCanvas){this.scratchCanvas.style.cursor=which==='scratch'?'crosshair':'pointer'}
  this.syncScratchStampUI();
  this.paint?.restoreWorkspaceState?.(next.paintState||null);
  if(which==='project'&&this.paint?.tool==='stamp')this.paint.syncStampFromPad?.();/* STAMP-PAD-01: the stamp follows its motif's Scratchpad edits */
  if(this.overlay)this.refresh()
  this.options.onViewChange?.();this.setStatus(which==='scratch'?(this.scratchStampMeta?'Scratchpad active (Stamp motif · unwarped) · use any Spectral Paint tool or Offline FX, then click Pad → Stamp.':'Scratchpad active · Spectral Paint & Offline FX work locally here until copied or sent to Stamp.'):'Project active · use Insert, Mix Paste, or Stamp to place your edited Scratchpad audio.');
  return true;
 }
 /** Loads PCM directly into the independent Audio Scratchpad (e.g. an unwarped Stamp motif or freshly pasted Stereo/Mono clipboard) and activates Scratchpad editing. */
 loadScratchAudio(channels,sampleRate,{label='Scratchpad',stampMeta=null,expandFocus=false}={}){
  if(!channels?.length||!channels[0]?.length)return false;
  let preservedPriorAudio=false;
  if(stampMeta){
   /* Keep any existing Stereo/Mono Audio Scratchpad stashed while sculpting a Stamp motif so the two modes never destroy each other. */
   const curScratch=this.activeWorkspace==='scratch'
    ?{...this.workspaceSnapshot(),paintState:this.paint?.saveWorkspaceState?.()||null}
    :this.scratchContext;
   if(curScratch?.doc&&!curScratch.stampMeta){this.savedAudioScratchContext=curScratch;preservedPriorAudio=true}
  }else{
   this.savedAudioScratchContext=null;
  }
  const doc=core().create({sampleRate:sampleRate||48000,channels:channels.map(c=>Float32Array.from(c)),label});
  this.scratchPeakAsset=null;
  if(this.activeWorkspace==='scratch'){
   if(!preservedPriorAudio)this.paint?.discard?.(null);
   this.abort('choice');this.stopAudio();releaseWavePreview(this);
   if(!preservedPriorAudio)this.releaseOfflineEQState?.();
   this.doc=doc;this.nodes=[];this.activeNode=null;this.channel='all';this.maskVertical={top:0,bottom:1};this.bypass=false;this.lastResult=null;this.activeParam=null;this.curveHistory=null;
   this.scratchStampMeta=stampMeta||null;
   this.scratchContext={...this.workspaceSnapshot(),paintState:null};
   this.paint?.docChanged?.();
   this.paint?.sync?.();
  }else{
   this.scratchStampMeta=stampMeta||null;
   this.scratchContext={doc,nodes:[],activeNode:null,channel:'all',maskVertical:{top:0,bottom:1},bypass:false,lastResult:null,activeParam:null,curveHistory:null,stampMeta:stampMeta||null,paintState:null};
   this.changeWorkspace('scratch');
  }
  if(expandFocus)this.setFxFocus?.('scratch');
  this.syncScratchStampUI();
  this.refresh();
  this.drawScratchpad();
  return true;
 }
 /** Restores a previously stashed Stereo/Mono Audio Scratchpad after finishing a Stamp motif edit via Pad → Stamp. */
 restoreSavedAudioScratchpad(){
  if(this.activeWorkspace==='scratch'||!this.savedAudioScratchContext)return false;
  this.scratchContext=this.savedAudioScratchContext;
  this.savedAudioScratchContext=null;
  this.scratchStampMeta=this.scratchContext.stampMeta||null;
  this.scratchPeakAsset=null;
  this.syncScratchStampUI();
  this.drawScratchpad();
  return true;
 }
 syncScratchStampUI(){
  const hasScratch=this.activeWorkspace==='scratch'?!!this.doc:!!this.scratchContext?.doc;
  const meta=this.activeWorkspace==='scratch'?this.scratchStampMeta:(this.scratchContext?.stampMeta||null);
  if(this.scratchModeLabel){
   this.scratchModeLabel.textContent=this.activeWorkspace==='scratch'?(meta?'Editing: Scratchpad · Stamp Motif':'Editing: Scratchpad'):'Editing: Project';
  }
  if(this.scratchRoot)this.scratchRoot.setAttribute('data-stamp-mode',String(!!meta&&hasScratch));
  if(this.scratchToStampBtn){
   this.scratchToStampBtn.disabled=!hasScratch;
   this.scratchToStampBtn.dataset.ready=String(!!meta&&hasScratch);
  }
  if(this.scratchFromStampBtn){
   const hasStamp=!!(this.paint?.stamp||this.paint?.stampLib?.length);
   this.scratchFromStampBtn.disabled=!hasStamp&&!this.paint;
  }
 }
 ensureScratchSelection(){
  if(this.activeWorkspace!=='scratch'||!this.doc)return false;
  if(this.doc.selection.start===this.doc.selection.end){
   this.doc=core().setSelection(this.doc,0,this.doc.frames);
   this.maskVertical={top:0,bottom:1};
   if(this.channel!=='all')this.setChannel('all',true);
   this.refresh(false);this.drawScratchpad();
   return true;
  }
  return false;
 }
 async pasteToScratchpad(){
  if(!clipboard?.frames){
   const msg='Copy a selection from the project first, then click Paste.';
   this.setStatus(msg);
   this.paint?.notice?.(msg,3200);
   return false;
  }
  const existingDoc=this.activeWorkspace==='scratch'?this.doc:this.scratchContext?.doc;
  const existingMeta=this.activeWorkspace==='scratch'?this.scratchStampMeta:(this.scratchContext?.stampMeta||null);
  const sel=existingDoc?.selection;
  /* A deliberate sub-range inside a normal Audio Scratchpad splices into that range;
     an empty pad, a loaded Stamp motif, or a full-pad paste with a different channel count / sample rate
     creates a clean Scratchpad doc in the clipboard's native Stereo/Mono format (never downmixing Stereo to Mono
     and never getting blocked by stale Stamp FX or strokes). */
  const isSubRange=!!existingDoc&&!existingMeta&&!!sel&&sel.end>sel.start&&(sel.start>0||sel.end<existingDoc.frames);
  const needsFreshDoc=!existingDoc||!!existingMeta||(!isSubRange&&(existingDoc.channels.length!==clipboard.channels.length||existingDoc.sampleRate!==clipboard.sampleRate));
  if(needsFreshDoc){
   const ok=this.loadScratchAudio(clipboard.channels,clipboard.sampleRate,{label:'Scratchpad',stampMeta:null,expandFocus:false});
   if(ok)this.setStatus(`Pasted ${clipboard.frames} frames (${clipboard.channels.length===2?'Stereo':'Mono'}) into independent Scratchpad PCM.`);
   return ok;
  }
  if(this.activeWorkspace!=='scratch'&&!this.changeWorkspace('scratch'))return false;
  if(isSubRange&&this.doc.channels.length===1&&clipboard.channels.length===2){
   await this.runEdit('toStereo');
   if(this.doc.channels.length!==2)return false;
  }
  await this.runEdit('replace');
  return true;
 }
 scratchAction(type){
  if(this.activeWorkspace!=='scratch'&&!this.changeWorkspace('scratch'))return;
  return this.runEdit(type);
 }
 copyFromScratchpad(){
  if(!this.scratchContext&&this.activeWorkspace!=='scratch'){this.setStatus('Scratchpad is empty.');return}
  if(this.activeWorkspace!=='scratch'&&!this.changeWorkspace('scratch'))return;
  this.runEdit('copy');
  this.setStatus('Scratchpad selection copied · click the upper waveform and Insert or Mix Paste.');
 }
 syncScratchCanvasSize(){
  const canvas=this.scratchCanvas;
  if(!canvas)return false;
  const rect=canvas.getBoundingClientRect?.();
  const rw=rect?.width||canvas.clientWidth||0,rh=rect?.height||canvas.clientHeight||0;
  if(!(rw>=32&&rh>=32))return false;
  const tw=Math.max(64,Math.round(rw)),th=Math.max(64,Math.round(rh));
  if(canvas.width===tw&&canvas.height===th)return false;
  canvas.width=tw;canvas.height=th;
  return true;
 }
 drawScratchpad(){
  const canvas=this.scratchCanvas;
  if(!canvas)return;
  const resized=this.syncScratchCanvasSize();
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  ctx.fillStyle='#050a14';ctx.fillRect(0,0,w,h);
  const d=this.activeWorkspace==='scratch'?this.doc:this.scratchContext?.doc;
  this.scratchRoot?.setAttribute('data-has-audio',String(!!d));
  if(!d){
   ctx.save?.();
   ctx.fillStyle='#9ca3bb';ctx.font='12px system-ui';ctx.textBaseline='middle';
   const full='Copy above → Paste here → edit → Copy → place above';
   const fullW=typeof ctx.measureText==='function'?ctx.measureText(full).width:full.length*6.8;
   if(fullW<=w-24){
    ctx.textAlign='center';ctx.fillText(full,w/2,Math.min(h/2,Math.max(24,h*0.45)));
   }else{
    ctx.textAlign='center';const cy=Math.min(h/2,Math.max(28,h*0.45));
    ctx.fillText('Copy above → Paste here',w/2,cy-8);
    ctx.fillText('Edit → Copy → place above',w/2,cy+9);
   }
   ctx.restore?.();
   if(this.scratchInfo)this.scratchInfo.textContent='Empty';
   if(resized)this.paint?.requestDraw?.();
   return;
  }
  // Draw through the already shared stereo waveform renderer's canonical asset contract.
  // Using {channels:...} silently rendered MONO and no waveform.
  // W29/P6: cache the *asset identity*, not the changing selection/document wrapper.
  // drawStereo's existing WeakMap key is an asset object. A new wrapper on each
  // pointer redraw invalidated it even when every PCM frame was identical.
  // Revision AND channel references guard against a revised source (including
  // reloaded sources with reused document IDs). Only one Scratchpad asset is held.
  const prior=this.scratchPeakAsset;
  const __mc=globalThis.__XenContracts;
  const nextDesc=__mc&&typeof __mc.createMaterialDescriptor==='function'
   ?__mc.createMaterialDescriptor({id:d.id||'scratch',revision:d.revision,sampleRate:d.sampleRate,frames:d.frames,channels:d.channels})
   :null;
  const samePCM=nextDesc&&prior?.descriptor&&typeof __mc.isSameMaterialRevision==='function'
   ?__mc.isSameMaterialRevision(prior.descriptor,nextDesc)
   :(prior&&prior.revision===d.revision&&prior.frames===d.frames&&
     prior.sampleRate===d.sampleRate&&prior.left===d.channels[0]&&prior.right===(d.channels[1]||null));
  if(!samePCM){
   const asset={channelCount:d.channels.length,leftSamples:d.channels[0],rightSamples:d.channels[1],monoSamples:d.channels[0],sampleRate:d.sampleRate};
   this.scratchPeakAsset={revision:d.revision,frames:d.frames,sampleRate:d.sampleRate,left:d.channels[0],right:d.channels[1]||null,descriptor:nextDesc,asset};
  }
  drawStereo(ctx,this.scratchPeakAsset.asset,{startSec:0,durationSec:d.frames/Math.max(1,d.sampleRate)},w,h,1,this);
  const range=d.selection,from=Math.max(0,Math.min(w,range.start/Math.max(1,d.frames)*w)),to=Math.max(0,Math.min(w,range.end/Math.max(1,d.frames)*w));
  const vertical=(this.activeWorkspace==='scratch'?this.maskVertical:this.scratchContext?.maskVertical)||{top:0,bottom:1};
  const top=vertical.top*h,height=(vertical.bottom-vertical.top)*h;
  if(range.end>range.start){
   ctx.fillStyle='rgba(170,104,237,.26)';ctx.fillRect(from,top,Math.max(1,to-from),height);
   ctx.strokeStyle='#be9ffa';ctx.lineWidth=1.5;ctx.strokeRect(from+.5,top+.5,Math.max(1,to-from-1),Math.max(1,height-1));
  }
  this.scratchInfo&&(this.scratchInfo.textContent=`${(d.frames/d.sampleRate).toFixed(3)} s · ${d.channels.length===2?'Stereo':'Mono'} · ${d.frames} frames`);
  if(resized)this.paint?.requestDraw?.();
 }
 onScratchPointerMove(event){
  if(this.activeWorkspace!=='scratch'||!this.doc){this.scratchCanvas.style.cursor='pointer';return}
  if(this.paint?.painting?.()){this.scratchCanvas.style.cursor='';return}
  const gesture=this.selectionPointerRegion(event,this.scratchCanvas,this.doc,this.maskVertical,{start:0,end:this.doc.frames});
  this.scratchCanvas.style.cursor=gesture==='move'?'grab':gesture==='resize-left'||gesture==='resize-right'?'ew-resize':'crosshair';
 }
 beginScratchPointer(event){
  if(event.button!==0||(!this.scratchContext&&this.activeWorkspace!=='scratch'))return;
  if(!this.changeWorkspace('scratch'))return;
  if(this.paint?.pointerDown?.(event))return;
  event.preventDefault();event.stopPropagation();
  this.cancelEditGesture?.();
  const canvas=this.scratchCanvas,rect=canvas.getBoundingClientRect();if(!rect.width)return;
  const full={start:0,end:this.doc.frames},at=e=>Math.round(clamp((e.clientX-rect.left)/rect.width,0,1)*this.doc.frames);
  const mode=this.selectionPointerRegion(event,canvas,this.doc,this.maskVertical,full);
  if(mode==='select'&&this.doc.channels.length===2){
   const y=event.clientY-rect.top,requested=y<rect.height*.25?'L':y>rect.height*.75?'R':'all';
   if(this.channel!==requested)this.setChannel(requested);
  }
  const origin=at(event),prior={...this.doc.selection},vertical={...this.maskVertical},priorChannel=this.channel,id=event.pointerId;
  this.invalidate();
  // Keep selection state synchronous. refresh() already paints the entire scratch canvas.
  let frame=null;
  const redraw=()=>{frame=null;this.refresh(false)};
  const move=e=>{
   if(e.pointerId!==id)return;e.stopPropagation();
   if(mode==='move'){
    const span=prior.end-prior.start,shifted=clamp(prior.start+at(e)-origin,0,this.doc.frames-span);
    this.doc=core().setSelection(this.doc,shifted,shifted+span);
   }else if(mode==='resize-left')this.doc=core().setSelection(this.doc,at(e),prior.end);
   else if(mode==='resize-right')this.doc=core().setSelection(this.doc,prior.start,at(e));
   else this.doc=core().setSelection(this.doc,origin,at(e));
   if(frame===null)frame=root.requestAnimationFrame(redraw);
  };
  const clear=()=>{
   if(frame!==null){root.cancelAnimationFrame(frame);frame=null}
   this.cancelEditGesture=null;
   root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',finish,true);root.removeEventListener('pointercancel',cancel,true);root.removeEventListener('blur',cancel,true)};
  const finish=e=>{if(e?.pointerId!=null&&e.pointerId!==id)return;move(e);clear();redraw()};
  const cancel=e=>{if(e?.pointerId!=null&&e.pointerId!==id)return;clear();this.doc=core().setSelection(this.doc,prior.start,prior.end);this.maskVertical=vertical;if(this.channel!==priorChannel)this.setChannel(priorChannel,true);redraw()};
  this.cancelEditGesture=cancel;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',finish,true);root.addEventListener('pointercancel',cancel,true);root.addEventListener('blur',cancel,true);
 }
 setChannel(channel,preserveMask=false){
  if(this.doc?.channels.length<2&&channel!=='all')return;
  if(channel!==this.channel){this.lastResult=null;this.abort('choice')}
  this.channel=channel;
  this.syncFxTargetsToSelection();
  if(!preserveMask)this.maskVertical=channel==='L'?{top:0,bottom:.5}:channel==='R'?{top:.5,bottom:1}:{top:0,bottom:1};
  this.channelModes?.querySelectorAll('[data-xwe-channel-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.xweChannelMode===channel)));
  this.syncMixPaneTarget();
  this.options.onViewChange?.();this.setStatus(channel==='all'?'L+R linked · both channels selected.':`Channel ${channel} · editing the ${channel==='L'?'upper':'lower'} waveform.`);
 }
 goldenMoveArmedStatus(){
  if(this.goldenMoveMode==='insert-left')return 'Golden Move armed (↓ Insert · left edge) · drag the top border or Taktometer to insert at the pulsing left border; double-click again to cancel.';
  if(this.goldenMoveMode==='insert-right')return 'Golden Move armed (Insert ↓ · right edge) · drag the top border or Taktometer to insert at the pulsing right border; double-click again to cancel.';
  return 'Golden Move armed (Mix Paste) · drag the top border or Taktometer to move and mix original PCM; double-click again to cancel.';
 }
 hideGoldenInsertEdge(){
  if(this.goldenInsertEdgeEl&&this.goldenInsertEdgeEl.style.display!=='none')this.goldenInsertEdgeEl.style.display='none';
 }
 syncGoldenInsertEdge(visible,ratio,topRatio,heightRatio,blocked=false){
  const canvas=this.options.detailCanvas;
  if(!visible||!this.overlay||!this.goldenMoveArmed||this.goldenMoveMode==='mix'||this.activeWorkspace==='scratch'||!canvas?.parentElement){
   this.hideGoldenInsertEdge();return;
  }
  const parent=canvas.parentElement;
  let el=this.goldenInsertEdgeEl;
  if(!el||!el.isConnected){
   el=this.goldenInsertEdgeEl=$('div',{class:'xwe-golden-insert-edge','aria-hidden':'true'});
   parent.classList.add('xwe-playhead-owner');
   parent.append(el);
  }
  const c=canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
  if(!c.width||!c.height){this.hideGoldenInsertEdge();return}
  const px=c.left-p.left+parent.scrollLeft+c.width*clamp(ratio,0,1);
  const py=c.top-p.top+parent.scrollTop+c.height*clamp(topRatio,0,1);
  const ph=Math.max(4,c.height*clamp(heightRatio,0,1));
  el.style.left=px+'px';
  el.style.top=py+'px';
  el.style.height=ph+'px';
  el.dataset.side=this.goldenMoveMode==='insert-right'?'right':'left';
  el.dataset.blocked=String(!!blocked);
  if(el.style.display!=='block')el.style.display='block';
 }
 /* WAVE-SPEC: Wave / Spectrum and the colour profile of the current view; every open editor follows */
 get specProgress(){return this._specProgress||(this._specProgress=()=>this.requestSpecRedraw())}
 requestSpecRedraw(){
  if(this.specRedrawTimer)return;
  this.specRedrawTimer=root.setTimeout(()=>{this.specRedrawTimer=0;if(viewPrefs.mode!=='spectral'||!this.enabled)return;this.options.onViewChange?.();this.drawScratchpad()},50);
 }
 setViewMode(mode){
  if(mode!=='wave'&&mode!=='spectral')return;
  viewPrefs.mode=mode;applyViewPrefs();
  this.setStatus(mode==='spectral'?'Spectrum view · frequency over time (log, 30 Hz – 20 kHz), brightness = level · overtones run as horizontal lines.':'Wave view · amplitude over time.');
 }
 setViewProfile(id){
  const api=spectralApi(),table=viewPrefs.mode==='spectral'?api?.SPECTRAL_PROFILES:api?.WAVE_PROFILES;
  if(!table?.[id])return;
  viewPrefs[viewPrefs.mode==='spectral'?'spectral':'wave']=id;applyViewPrefs();
 }
 syncViewUI(){
  this.paint?.sync();
  const g=this.viewGroup;if(!g)return;
  const api=spectralApi(),spectral=viewPrefs.mode==='spectral';
  g.dataset.mode=viewPrefs.mode;
  g.querySelectorAll('[data-xwe-view-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweViewMode===viewPrefs.mode)));
  const sel=this.viewProfileSelect;if(!sel)return;
  const table=(spectral?api?.SPECTRAL_PROFILES:api?.WAVE_PROFILES)||{},current=spectral?viewPrefs.spectral:viewPrefs.wave,ids=Object.keys(table);
  if(sel.dataset.table!==viewPrefs.mode){sel.replaceChildren(...ids.map(id=>$('option',{value:id},table[id].label)));sel.dataset.table=viewPrefs.mode}
  sel.value=table[current]?current:ids[0]||'';
  sel.title=spectral?'Colour profile of the Spectrum view':'Colour profile of the Wave view';
  const p=waveProfile(),strip=spectral?api?.gradientCss(current):`linear-gradient(90deg,${p.L} 0 50%,${p.R} 50% 100%)`;
  sel.style.setProperty('--xwe-profile-strip',strip||'none');
 }
 syncGoldenMoveUI(){
  if(this.goldenMoveGroup){
   this.goldenMoveGroup.setAttribute('data-armed',String(!!this.goldenMoveArmed));
   this.goldenMoveGroup.querySelectorAll('[data-xwe-golden-move-mode]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.xweGoldenMoveMode===this.goldenMoveMode)));
   const armBtn=this.goldenMoveGroup.querySelector('[data-xwe-golden-move-arm]');
   if(armBtn)armBtn.setAttribute('aria-pressed',String(!!this.goldenMoveArmed));
  }
  if(!this.overlay||!this.goldenMoveArmed||this.goldenMoveMode==='mix'||this.activeWorkspace==='scratch')this.hideGoldenInsertEdge();
 }
 setGoldenMoveMode(mode){
  if(!['mix','insert-left','insert-right'].includes(mode))return;
  this.goldenMoveMode=mode;
  if(viewPrefs.goldenMoveMode!==mode){viewPrefs.goldenMoveMode=mode;saveViewPrefs()}
  this.syncGoldenMoveUI();
  if(this.goldenMoveArmed){
   this.setStatus(this.goldenMoveArmedStatus());
  }else{
   const label=mode==='insert-left'?'↓ Insert (left border)':mode==='insert-right'?'Insert ↓ (right border)':'Mix Paste';
   this.setStatus(`Golden Move mode: ${label} · double-click the purple mask top border or click Golden Move to arm.`);
  }
  this.options.onViewChange?.();
 }
 toggleGoldenMoveFromButton(){
  if(!this.overlay||!this.doc||this.activeWorkspace!=='project')return;
  if(!this.goldenMoveArmed&&this.doc.selection.end<=this.doc.selection.start){
   this.setStatus('Select a time range first to arm Golden Move.');return;
  }
  if(!this.goldenMoveArmed&&this.nodes.length){this.warnUnappliedFx('Golden Move');return}
  this.goldenMoveArmed=!this.goldenMoveArmed;
  this.goldenGesture=null;
  this.syncGoldenMoveUI();
  this.setStatus(this.goldenMoveArmed?this.goldenMoveArmedStatus():'Golden Move cancelled · purple selection moves normally.');
  this.options.onViewChange?.();
 }
 toggleGoldenMove(event,forcedMove=false){
  if(!this.overlay||event.button!==0||!this.doc||this.activeWorkspace!=='project')return;
  if(forcedMove){if(this.doc.selection.end<=this.doc.selection.start)return}
  else if(this.selectionPointerRegion(event)!=='move')return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  if(!this.goldenMoveArmed&&this.nodes.length){this.warnUnappliedFx('Golden Move');return}
  this.goldenMoveArmed=!this.goldenMoveArmed;
  this.goldenGesture=null;
  this.syncGoldenMoveUI();
  this.setStatus(this.goldenMoveArmed
    ?this.goldenMoveArmedStatus()
    :'Golden Move cancelled · purple selection moves normally.');
  this.options.onViewChange?.();
 }
 /* GOLDEN-FX-01: Insert = block jumps into the torn-open gap, pushes the rest aside and is welded in; Mix Paste = block glows, hovers and is baked in additively. Purely visual. */
 playGoldenFx(mode,sourceRange,destination,channel,targetChannel){
  const fx=root.__XenWaveGoldenFx,snapshot=this.goldenSnapshot,view=this.goldenSnapshotView;this.goldenSnapshot=null;this.goldenSnapshotView=null;
  if(!fx||!snapshot||!view||!this.doc||!this.overlay)return false;
  const sr=this.doc.sampleRate,stereo=this.doc.channels.length===2;
  const lane=c=>!stereo||c==='all'?{top:0,bottom:1}:c==='R'?{top:.5,bottom:1}:{top:0,bottom:.5};
  try{return fx.play({canvas:this.options.detailCanvas,snapshot,view,mode,stereo,sourceStartSec:sourceRange.start/sr,sourceEndSec:sourceRange.end/sr,destinationSec:destination/sr,laneFrom:lane(channel),laneTo:lane(targetChannel)})}
  catch(error){console.warn('[Wave Editor W01] Golden FX failed:',error);return false}
 }
 async applyGoldenMove(sourceRange,destination,channel,targetChannel=channel,mode=this.goldenMoveMode){
  if(!this.doc||!this.goldenMoveArmed||this.activeWorkspace!=='project')return false;
  if(this.warnUnappliedFx('Golden Move'))return false;
  if(!await this.commitPendingSpectral('Golden Move'))return false;
  if(mode==='insert-left'||mode==='insert-right'){
   if(destination>sourceRange.start&&destination<sourceRange.end){
    this.setStatus('Golden Move Insert: insertion edge is inside the source range — drag past the edge or switch ↓ Insert / Insert ↓.');
    return false;
   }
   if(destination===sourceRange.start||destination===sourceRange.end)return false;
   try{
    const next=core().edit(this.doc,{type:'moveInsert',range:sourceRange,position:destination,channels:channel});
    if(next===this.doc)return false;
    await this.publish(next,mode==='insert-left'?'Golden Move · ↓ Insert':'Golden Move · Insert ↓');
    this.playGoldenFx('insert',sourceRange,destination,channel,channel);
    return true;
   }catch(error){this.setStatus(error.message||String(error));return false}
  }
  if(destination===sourceRange.start&&targetChannel===channel)return false;
  try{
   const next=core().edit(this.doc,{type:'moveMix',range:sourceRange,position:destination,channels:channel,targetChannels:targetChannel});
   if(next===this.doc)return false;
   await this.publish(next,'Golden Move & Mix');
   if(targetChannel!==channel&&this.channel!==targetChannel)this.setChannel(targetChannel);
   this.playGoldenFx('mix',sourceRange,destination,channel,targetChannel);
   return true;
  }catch(error){this.setStatus(error.message||String(error));return false}
 }
 beginEditPointer(event,forcedMode=null,surfaceCanvas=null){
  if(!this.overlay||event.button!==0||!this.doc)return;
  const wasScratch=this.activeWorkspace==='scratch'||!!this._justLeftScratch;
  this._justLeftScratch=false;
  if(this.activeWorkspace==='scratch')this.changeWorkspace('project');
  if(!forcedMode&&!surfaceCanvas&&this.paint?.painting?.()){
   if(wasScratch){event.preventDefault();event.stopPropagation();return}
   if(this.paint?.pointerDown(event))return;/* SPECTRAL-PAINT-01: a paint tool owns the Loop-Mask surface (the mask handles stay with the mask) */
  }
  const target=surfaceCanvas||this.options.detailCanvas,rect=target?.getBoundingClientRect();
  if(!rect?.width)return;
  const verticalRect=this.options.detailCanvas?.getBoundingClientRect()||rect;
  // While the Wave Editor is expanded, the existing lower waveform is the edit surface.
  // Closed editor: keep the original P10 donor resize / nested selection gestures.
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  this.cancelEditGesture?.();root.__XenWaveGoldenFx?.stop();
  const rate=this.doc.sampleRate,view=this.doc.viewport;
  const at=e=>clamp(Math.round(view.start+clamp((e.clientX-rect.left)/rect.width,0,1)*(view.end-view.start)),0,this.doc.frames);
  const prior={...this.doc.selection};
  const localY=event.clientY-rect.top;
  const stereo=this.doc.channels.length===2,half=rect.height/2;
  const laneTop=stereo&&this.channel==='R'?half:0;
  const laneBottom=stereo&&this.channel!=='all'?laneTop+half:rect.height;
  const viewSpan=Math.max(1,view.end-view.start);
  const px=event.clientX;
  const hasRange=prior.start<prior.end;
  // Same region classifier drives cursor feedback and actual pointer gesture.
  const mode=forcedMode||this.selectionPointerRegion(event);
  // The two native stereo zero-lines are at height/4 and 3*height/4.
  // A fresh range/caret begins in L (above first line), L+R (between
  // lines), or R (below second line), regardless of the previous mode.
  // Edge resize and upper-border move retain their existing lane owner.
  if(mode==='select'&&stereo){
   const requested=localY<rect.height*.25?'L':localY>rect.height*.75?'R':'all';
   if(requested!==this.channel)this.setChannel(requested);
  }
  if(mode!=='move'&&this.goldenMoveArmed){this.goldenMoveArmed=false;this.goldenGesture=null;this.syncGoldenMoveUI();this.options.onViewChange?.()}
  const golden=mode==='move'&&this.goldenMoveArmed;
  const gesture={start:at(event),clientX:event.clientX,clientY:event.clientY,prior,vertical:{...this.maskVertical},priorChannel:this.channel,pointerId:event.pointerId,active:false,mode,golden};
  if(golden){
   if(this.nodes.length){this.warnUnappliedFx('Golden Move');return}
   this.goldenGesture={sourceStart:prior.start,sourceEnd:prior.end,channels:this.doc.channels,src:this.channel,dest:this.channel};
   /* GOLDEN-FX-01: the waveform as it looks BEFORE the move; the animation after release cuts it apart */
   this.goldenSnapshot=root.__XenWaveGoldenFx?.capture(this.options.detailCanvas)||null;this.goldenSnapshotView=this.lastDetailView?{...this.lastDetailView}:null;
  }
  // GM02: a single-channel Golden Move retargets by vertical drag, like a fresh mask does:
  // the mask centre above 3/8 = L, 3/8..5/8 = L+R, below 5/8 = R (starting from its own lane).
  const retarget=golden&&this.goldenMoveMode==='mix'&&stereo&&this.channel!=='all'&&this.goldenGesture;
  this.selectionGestureActive=true;
  root.__XenRuntimeHygiene?.focusArbitrator?.acquirePointer?.('wave-editor-edit',gesture.pointerId);
  let maskUndoPushed=false;
  const ensureMaskUndo=()=>{if(maskUndoPushed)return;maskUndoPushed=true;this.options.onMaskGestureStart?.()};/* UNDO-MASK-01: push lazily when the mask actually changes (never on a bare Taktometer click-to-play) */
  if(golden)ensureMaskUndo();
  /* BAR-METER-LIVE: the Taktometer (and the donor selection) follow the mask WHILE it is dragged, once per frame, as in the import view; before, they jumped at release. A Golden Move keeps its own commit at release. */
  let liveFrame=null,lastCountKey;
  /* SNAP-ALL-01: the purple mask snaps here exactly as in the closed (import) view: the host's snapMask (Bar / Beat / Segment / Off of the
     song-parts strip, Taktometer count) is the one owner. */
  /* GOLDEN-SNAP-01: a Golden Move also lands on the snap (its target start); it keeps its length and never counts the Taktometer. */
  const snapHook=typeof this.options.snapMask==='function'?this.options.snapMask:null;
  const snapDrag={mode:mode==='move'?'move':mode==='resize-left'?'resize-start':mode==='resize-right'?'resize-end':'new',anchorTime:gesture.start/rate,
   originalMask:{startSec:prior.start/rate,durationSec:Math.max(0,prior.end-prior.start)/rate},state:{}};
  /* SAME-MASK-01: with the host's maskRange the mask is computed by the import view's own gesture code ($_ + the one snap), from the pointer time */
  const rangeHook=typeof this.options.maskRange==='function'?this.options.maskRange:null;
  Object.assign(snapDrag,{startSec:snapDrag.mode==='new'?gesture.start/rate:snapDrag.originalMask.startSec,durationSec:snapDrag.mode==='new'?0:snapDrag.originalMask.durationSec});
  const hostSel=frame=>{let r=null;try{r=rangeHook(frame/rate,snapDrag)}catch(error){console.warn('[Wave Editor W01] mask range failed:',error)}
   if(!r||!(r.durationSec>0))return null;const s0=clamp(Math.round(r.startSec*rate),0,this.doc.frames),e0=clamp(Math.round((r.startSec+r.durationSec)*rate),0,this.doc.frames);return e0>s0?[s0,e0]:null};
  const snapSel=(a,b)=>{const lo=Math.min(a,b),hi=Math.max(a,b);if(!snapHook||hi<=lo)return [lo,hi];
   let r=null;try{r=snapHook({startSec:lo/rate,durationSec:(hi-lo)/rate},snapDrag)}catch(error){console.warn('[Wave Editor W01] snap failed:',error)}
   if(!r||!(r.durationSec>0))return [lo,hi];
   const s0=clamp(Math.round(r.startSec*rate),0,this.doc.frames),e0=clamp(Math.round((r.startSec+r.durationSec)*rate),0,this.doc.frames);
   return e0>s0?[s0,e0]:[lo,hi]};
  const cancelFrame=()=>{
   if(liveFrame!==null)root.cancelAnimationFrame(liveFrame);
   liveFrame=null;
  };
  const drawLiveSelection=()=>{
   this.refresh(false,false);
   if(golden)this.options.onViewChange?.();
   else this.applySelection();
  };
  const move=e=>{
   if(e.pointerId!==gesture.pointerId)return;
   e.stopPropagation();
   if(!gesture.active&&Math.max(Math.abs(e.clientX-gesture.clientX),Math.abs(e.clientY-gesture.clientY))<4)return;
   if(!gesture.active){ensureMaskUndo();this.invalidate()}gesture.active=true;
   if(gesture.mode==='move'){
    const span=gesture.prior.end-gesture.prior.start;
    const shifted=clamp(gesture.prior.start+at(e)-gesture.start,0,this.doc.frames-span);
    const [ms,me]=(rangeHook&&hostSel(at(e)))||snapSel(shifted,shifted+span);
    this.doc=core().setSelection(this.doc,ms,me);
    if(retarget){
     const centre=(gesture.priorChannel==='L'?.25:.75)+(e.clientY-gesture.clientY)/Math.max(1,verticalRect.height);
     const dest=centre<.375?'L':centre>.625?'R':'all';
     this.goldenGesture.dest=dest;
     this.maskVertical=dest==='L'?{top:0,bottom:.5}:dest==='R'?{top:.5,bottom:1}:{top:0,bottom:1};
    }
   }else{
    const [a,b]=gesture.mode==='resize-left'?[at(e),gesture.prior.end]:gesture.mode==='resize-right'?[gesture.prior.start,at(e)]:[gesture.start,at(e)];
    const [ss,se]=(rangeHook&&hostSel(at(e)))||snapSel(a,b);this.doc=core().setSelection(this.doc,ss,se);
   }
   /* COUNT-STEADY-01: when the snap just changed the Taktometer count (meta patch sent synchronously by the host's snap), the mask must
      reach the host in the SAME task – one render shows new count + new length. Before, the mask followed one frame later and the
      Taktometer painted the new count over the old length: the bar numbers jittered while dragging (the import view sends both at once). */
   const key=snapDrag.state?.countKey;
   if(!golden&&key!==lastCountKey){
    lastCountKey=key;
    cancelFrame();
    drawLiveSelection();
   }else if(liveFrame===null){
    liveFrame=root.requestAnimationFrame(()=>{
     liveFrame=null;
     drawLiveSelection();
    });
   }
  };
  const clear=()=>{cancelFrame();root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',cancel,true);root.removeEventListener('lostpointercapture',cancel,true);root.removeEventListener('blur',cancel,true);this.cancelEditGesture=null;this.selectionGestureActive=false;root.__XenRuntimeHygiene?.focusArbitrator?.releasePointer?.('wave-editor-edit')};
  const up=e=>{if(e.pointerId!==gesture.pointerId)return;e.stopPropagation();const redrawPending=liveFrame!==null;clear();
   if((gesture.active||gesture.golden)&&surfaceCanvas&&surfaceCanvas!==this.options.detailCanvas){
    surfaceCanvas.dataset.xweSuppressClick='1';
    root.setTimeout(()=>{if(surfaceCanvas.dataset.xweSuppressClick==='1')delete surfaceCanvas.dataset.xweSuppressClick},300);
   }
   if(gesture.golden){
    const gMode=this.goldenMoveMode||'mix';
    const destination=gMode==='insert-right'?this.doc.selection.end:this.doc.selection.start;
    const dest=gMode==='mix'?(this.goldenGesture?.dest||gesture.priorChannel):gesture.priorChannel;
    this.doc=core().setSelection(this.doc,gesture.prior.start,gesture.prior.end);
    this.goldenGesture=null;this.maskVertical=gesture.vertical;
    this.refresh(false);this.options.onViewChange?.();
    const moved=gMode==='insert-right'?destination!==gesture.prior.end:(destination!==gesture.prior.start||dest!==gesture.priorChannel);
    if(gesture.active&&moved)void this.applyGoldenMove(gesture.prior,destination,gesture.priorChannel,dest,gMode);
    return;
   }
   if(gesture.active){
    if(redrawPending)this.refresh(false,false);
    this.applySelection();
    try{this.options.onMaskGestureEnd?.(snapDrag.mode)}catch{}
   }else if(gesture.mode==='select'){ensureMaskUndo();this.setCursor(gesture.start)}else if(!surfaceCanvas||surfaceCanvas===this.options.detailCanvas){this.refresh(false);this.options.onViewChange?.()}
  };
  const cancel=e=>{if(e?.pointerId!=null&&e.pointerId!==gesture.pointerId)return;clear();if(snapHook)try{this.options.snapMaskCancel?.(snapDrag)}catch{}this.goldenGesture=null;this.goldenSnapshot=null;this.doc=core().setSelection(this.doc,gesture.prior.start,gesture.prior.end);this.maskVertical=gesture.vertical;if(this.channel!==gesture.priorChannel)this.setChannel(gesture.priorChannel,true);this.refresh(false);this.options.onViewChange?.()};
  this.cancelEditGesture=cancel;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',cancel,true);root.addEventListener('lostpointercapture',cancel,true);root.addEventListener('blur',cancel,true);
 }

 cachedCanvasRect(canvas){
  if(!canvas)return null;
  if(typeof globalThis.__xenGetCachedRect==='function')return globalThis.__xenGetCachedRect(canvas);
  const now=performance.now(),cache=this._rectCache||(this._rectCache=new WeakMap()),hit=cache.get(canvas);
  if(hit&&hit.rect&&hit.rect.width>0&&hit.rect.height>0&&now-hit.at<200)return hit.rect;
  const rect=canvas.getBoundingClientRect();
  cache.set(canvas,{rect,at:now});
  return rect;
 }
 // The visible L/R letters painted by drawStereo are the sole channel controls.
 // Never create a duplicate toolbar control, square badge, or a second pointer overlay.
 waveformChannelHit(event){
  if(!this.overlay||this.doc.channels.length!==2||this.paint?._spaceHeld)return null;
  const canvas=event.currentTarget,rect=this.cachedCanvasRect(canvas);
  if(!rect||!rect.width||!rect.height)return null;
  const x=event.clientX-rect.left,y=event.clientY-rect.top,half=rect.height/2,band=Math.min(25,Math.max(12,half-1));
  const ch=y<band?'L':y>=half&&y<half+band?'R':null;
  if(x<18||x>48||!ch)return null;
  // The blue viewport's left/right resize handles ALWAYS win over channel labels.
  if(canvas===this.options.overviewCanvas){
   const view=this.doc.viewport,scale=rect.width/Math.max(1,this.doc.frames);
   if([view.start,view.end].some(frame=>Math.abs(x-frame*scale)<12))return null;
  }else{
   const view=this.doc.viewport,span=Math.max(1,view.end-view.start);
   if([this.doc.selection.start,this.doc.selection.end].some(frame=>Math.abs(x-(frame-view.start)/span*rect.width)<10))return null;
  }
  return ch;
 }
 handleChannelPointerDown(event){
  if(event.button!==0)return;
  if(this.activeWorkspace==='scratch'){this._justLeftScratch=true;this.changeWorkspace('project')}
  const ch=this.waveformChannelHit(event);
  if(!ch)return;
  this._justLeftScratch=false;
  event.preventDefault();event.stopImmediatePropagation();event.stopPropagation();
  this.setChannel(ch);
 }
 applySavedDetailHeight(redraw=false){
  const h=viewPrefs.detailHeight,canvas=this.options?.detailCanvas;
  if(!canvas||!(h>=124&&h<=900))return;
  const pxCss=Math.round(clamp(h,124,900));
  if(canvas.style.height!==pxCss+'px')canvas.style.height=pxCss+'px';
  const syncBitmap=()=>{
   if(!canvas.isConnected)return;
   const r=canvas.getBoundingClientRect();
   if(!(r.width>10))return;
   const pixels=Math.max(124,Math.round(pxCss*canvas.width/Math.max(1,r.width)));
   if(canvas.height!==pixels){
    canvas.height=pixels;
    this.options.onViewChange?.();
    this.paint?.requestDraw?.();
   }else if(redraw){
    this.options.onViewChange?.();
    this.paint?.requestDraw?.();
   }
  };
  syncBitmap();
  if(!(canvas.getBoundingClientRect().width>10))root.requestAnimationFrame(syncBitmap);
 }
 attachLoopMaskResize(){
  const canvas=this.options.detailCanvas;
  canvas.dataset.xweWorkspaceResize='true';
  this.applySavedDetailHeight(false);
  this.detailResizeMove=e=>{
   const g=this.paint?._ovGeo,now=performance.now();
   let r=g&&g.canvas===canvas&&g.rect?.width&&now-g.at<15000?g.rect:null;
   if(!r){
    const c=this._detailRectCache;
    if(c&&now-c.at<1000)r=c.rect;
    else{r=canvas.getBoundingClientRect();this._detailRectCache={at:now,rect:r}}
   }
   const near=String(!this.paint?._spaceHeld&&e.clientY>=r.bottom-11&&e.clientY<=r.bottom+3);
   if(canvas.dataset.xweWorkspaceEdge!==near){
    canvas.dataset.xweWorkspaceEdge=near;
    this.paint?.syncMorphStarCursor?.();
    if(this.paint?.updateCursorImmediate)this.paint.updateCursorImmediate();
    else this.paint?.requestDraw?.();
   }
  };
  this.detailResizeDown=e=>{
   if(e.button!==0||this.paint?._spaceHeld)return;
   const r=canvas.getBoundingClientRect();
   if(e.clientY<r.bottom-11||e.clientY>r.bottom+3)return;
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   const initial=canvas.getBoundingClientRect().height,top=e.clientY,id=e.pointerId;
   let scheduled=0,pending=Math.round(initial);
   const queueHeight=y=>{
    pending=Math.round(clamp(initial+(y-top),124,900));
    if(scheduled)return;
    scheduled=root.requestAnimationFrame(()=>{scheduled=0;canvas.style.height=pending+'px'});
   };
   const finish=y=>{
    if(scheduled){root.cancelAnimationFrame(scheduled);scheduled=0}
    pending=Math.round(clamp(initial+(y-top),124,900));
    canvas.style.height=pending+'px';
    this._detailRectCache=null;
    this.loopClockGeo=null;
    if(this.paint)this.paint._ovGeo=null;
    viewPrefs.detailHeight=pending;saveViewPrefs();
    // Reallocate the bitmap ONCE at pointer release. Doing this on every
    // pointermove cleared the waveform each time and caused visible flashes.
    const pixels=Math.max(124,Math.round(pending*canvas.width/Math.max(1,r.width)));
    if(canvas.height!==pixels)canvas.height=pixels;
    this.options.onViewChange?.();
    this.paint?.requestDraw?.();
    for(const other of liveEditors){if(other!==this)other.applySavedDetailHeight(true)}
   };
   const move=ev=>{if(ev.pointerId===id)queueHeight(ev.clientY)};
   const up=ev=>{if(ev.pointerId!==id)return;finish(ev.clientY);clean()};
   const cancel=()=>{if(scheduled){root.cancelAnimationFrame(scheduled);scheduled=0}this._detailRectCache=null;this.loopClockGeo=null;if(this.paint)this.paint._ovGeo=null;this.applySavedDetailHeight(true);clean()};
   const clean=()=>{root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',cancel,true)};
   root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',cancel,true);
  };
  canvas.addEventListener('pointermove',this.detailResizeMove,true);
  canvas.addEventListener('pointerdown',this.detailResizeDown,true);
 }
 overviewHeightBounds(canvas=this.options?.overviewCanvas){
  const r=canvas?.getBoundingClientRect?.();
  const baseW=canvas?.width||1200;
  const defaultH=r&&r.width>10?Math.max(48,Math.round(r.width*(102/baseW))):102;
  const minH=Math.max(24,Math.round(defaultH/3));
  return {defaultH,minH,maxH:defaultH,rect:r};
 }
 applySavedOverviewHeight(redraw=false){
  const canvas=this.options?.overviewCanvas;
  if(!canvas)return;
  const sc=viewPrefs.overviewScale;
  const syncBitmap=()=>{
   if(!canvas.isConnected)return;
   const {defaultH,minH,maxH,rect:r}=this.overviewHeightBounds(canvas);
   if(!(r&&r.width>10))return;
   if(sc==null||sc>=0.995){
    if(canvas.style.height)canvas.style.height='';
    if(canvas.height!==102){canvas.height=102;this.options.onViewChange?.()}
    else if(redraw)this.options.onViewChange?.();
    return;
   }
   const pxCss=Math.round(clamp(defaultH*sc,minH,maxH));
   if(canvas.style.height!==pxCss+'px')canvas.style.height=pxCss+'px';
   const pixels=Math.max(32,Math.round(pxCss*canvas.width/Math.max(1,r.width)));
   if(canvas.height!==pixels){canvas.height=pixels;this.options.onViewChange?.()}
   else if(redraw)this.options.onViewChange?.();
  };
  syncBitmap();
  if(!(canvas.getBoundingClientRect?.().width>10))root.requestAnimationFrame?.(syncBitmap);
 }
 attachOverviewResize(){
  const canvas=this.options?.overviewCanvas;
  if(!canvas)return;
  canvas.dataset.xweOverviewResize='true';
  this.applySavedOverviewHeight(false);
  const edgeZone=r=>Math.min(10,Math.max(7,Math.round((r.height||34)*.28)));
  const isNearEdge=(e,r)=>e.clientY>=r.bottom-edgeZone(r)&&e.clientY<=r.bottom+3;
  this.overviewResizeMove=e=>{
   const now=performance.now();
   let r=this._overviewRectCache&&now-this._overviewRectCache.at<200?this._overviewRectCache.rect:null;
   if(!r){r=canvas.getBoundingClientRect();this._overviewRectCache={at:now,rect:r}}
   const near=String(isNearEdge(e,r));
   if(canvas.dataset.xweOverviewEdge!==near)canvas.dataset.xweOverviewEdge=near;
  };
  this.overviewResizeDown=e=>{
   if(e.button!==0)return;
   const r=canvas.getBoundingClientRect();
   if(!isNearEdge(e,r))return;
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   const {defaultH,minH,maxH}=this.overviewHeightBounds(canvas);
   const initial=clamp(r.height,minH,maxH),top=e.clientY,id=e.pointerId;
   let scheduled=0,pending=Math.round(initial);
   const queueHeight=y=>{
    pending=Math.round(clamp(initial+(y-top),minH,maxH));
    if(scheduled)return;
    scheduled=root.requestAnimationFrame(()=>{scheduled=0;canvas.style.height=pending+'px'});
   };
   const finish=y=>{
    if(scheduled){root.cancelAnimationFrame(scheduled);scheduled=0}
    pending=Math.round(clamp(initial+(y-top),minH,maxH));
    this._overviewRectCache=null;
    const scale=clamp(pending/Math.max(1,defaultH),1/3,1);
    if(scale>=0.99){
     viewPrefs.overviewScale=null;
     canvas.style.height='';
     if(canvas.height!==102)canvas.height=102;
    }else{
     viewPrefs.overviewScale=Math.round(scale*1000)/1000;
     canvas.style.height=pending+'px';
     const pixels=Math.max(32,Math.round(pending*canvas.width/Math.max(1,r.width)));
     if(canvas.height!==pixels)canvas.height=pixels;
    }
    saveViewPrefs();
    this.options.onViewChange?.();
    for(const other of liveEditors){if(other!==this)other.applySavedOverviewHeight(true)}
   };
   const move=ev=>{if(ev.pointerId===id)queueHeight(ev.clientY)};
   const up=ev=>{if(ev.pointerId!==id)return;finish(ev.clientY);clean()};
   const cancel=()=>{if(scheduled){root.cancelAnimationFrame(scheduled);scheduled=0}this._overviewRectCache=null;this.applySavedOverviewHeight(true);clean()};
   const clean=()=>{root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',cancel,true)};
   root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',cancel,true);
  };
  this.overviewResizeDblClick=e=>{
   const r=canvas.getBoundingClientRect();
   if(!isNearEdge(e,r))return;
   e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
   this._overviewRectCache=null;
   viewPrefs.overviewScale=null;saveViewPrefs();
   this.applySavedOverviewHeight(true);
   for(const other of liveEditors){if(other!==this)other.applySavedOverviewHeight(true)}
  };
  canvas.addEventListener('pointermove',this.overviewResizeMove,true);
  canvas.addEventListener('pointerdown',this.overviewResizeDown,true);
  canvas.addEventListener('dblclick',this.overviewResizeDblClick,true);
 }
 onWavePointerMove(event){
  const canvas=event.currentTarget;
  if(canvas===this.options.detailCanvas&&this.paint?.painting?.()){
   if('xweHoverHit' in canvas.dataset)delete canvas.dataset.xweHoverHit;
   if(this.hoverChannelLabel?.canvas===canvas){this.hoverChannelLabel=null;this.options.onViewChange?.()}
   return;
  }
  const ch=this.waveformChannelHit(event);
  const old=this.hoverChannelLabel;
  if(ch){
   if(canvas.dataset.xweHoverHit!=='channel')canvas.dataset.xweHoverHit='channel';
   if(!old||old.canvas!==canvas||old.channel!==ch){this.hoverChannelLabel={canvas,channel:ch};this.options.onViewChange?.()}
   return;
  }
  if(old?.canvas===canvas){this.hoverChannelLabel=null;this.options.onViewChange?.()}
  if(canvas!==this.options.detailCanvas||!this.overlay){if('xweHoverHit' in canvas.dataset)delete canvas.dataset.xweHoverHit;return}
  const region=this.selectionPointerRegion(event);
  if(region==='move'||region==='resize-left'||region==='resize-right'){if(canvas.dataset.xweHoverHit!==region)canvas.dataset.xweHoverHit=region}
  else if('xweHoverHit' in canvas.dataset)delete canvas.dataset.xweHoverHit;
 }
 onWavePointerLeave(event){
  const canvas=event.currentTarget;
  if('xweHoverHit' in canvas.dataset)delete canvas.dataset.xweHoverHit;
  if(canvas===this.options.detailCanvas&&canvas.dataset.xweWorkspaceEdge==='true'){
   canvas.dataset.xweWorkspaceEdge='false';
   this.paint?.syncMorphStarCursor?.();
   if(this.paint?.updateCursorImmediate)this.paint.updateCursorImmediate();
   else this.paint?.requestDraw?.();
  }
  if(canvas===this.options.overviewCanvas&&canvas.dataset.xweOverviewEdge==='true'){
   canvas.dataset.xweOverviewEdge='false';
  }
  if(this.hoverChannelLabel?.canvas===canvas){this.hoverChannelLabel=null;this.options.onViewChange?.()}
 }
 bindMeterCanvas(canvas){
  if(!this.meterPointerDown)return;
  const next=canvas||null;
  if(this.meterCanvas===next)return;
  if(this.meterCanvas){
   this.meterCanvas.removeEventListener('pointermove',this.meterPointerMove,true);
   this.meterCanvas.removeEventListener('pointerleave',this.meterPointerLeave,true);
   this.meterCanvas.removeEventListener('pointerdown',this.meterPointerDown,true);
   this.meterCanvas.removeEventListener('dblclick',this.meterDoubleClick,true);
   delete this.meterCanvas.dataset.xweHoverHit;
   delete this.meterCanvas.dataset.xweSuppressClick;
  }
  this.meterCanvas=next;
  if(next){
   next.addEventListener('pointermove',this.meterPointerMove,true);
   next.addEventListener('pointerleave',this.meterPointerLeave,true);
   next.addEventListener('pointerdown',this.meterPointerDown,true);
   next.addEventListener('dblclick',this.meterDoubleClick,true);
  }
 }
 meterPointerRegion(event){
  const canvas=this.meterCanvas;
  if(!canvas||!this.overlay||!this.doc||this.activeWorkspace!=='project')return null;
  const selection=this.doc.selection,view=this.doc.viewport;
  if(!view||selection.end<=selection.start)return null;
  const rect=this.cachedCanvasRect(canvas);
  if(!rect||!rect.width||!rect.height)return null;
  const span=Math.max(1,view.end-view.start);
  const rawLeft=(selection.start-view.start)/span*rect.width;
  const rawRight=(selection.end-view.start)/span*rect.width;
  if(rawRight<0||rawLeft>rect.width)return null;
  const left=clamp(rawLeft,0,rect.width),right=clamp(rawRight,0,rect.width);
  const x=event.clientX-rect.left;
  const w=Math.max(0,right-left);
  const edge=Math.min(11,Math.max(6,w*.18));
  const dl=Math.abs(x-left),dr=Math.abs(x-right);
  if(x>=left-4&&x<=left+edge&&(dl<=dr||x<left))return 'resize-left';
  if(x>=right-edge&&x<=right+4)return 'resize-right';
  if(x>=left-2&&x<=right+2)return 'move';
  return null;
 }
 onMeterPointerMove(event){
  const canvas=this.meterCanvas;
  if(!canvas)return;
  const region=this.meterPointerRegion(event);
  if(region){if(canvas.dataset.xweHoverHit!==region)canvas.dataset.xweHoverHit=region}
  else if('xweHoverHit' in canvas.dataset)delete canvas.dataset.xweHoverHit;
 }
 onMeterPointerLeave(){
  if(this.meterCanvas)delete this.meterCanvas.dataset.xweHoverHit;
 }
 selectionPointerRegion(event,canvas=this.options.detailCanvas,doc=this.doc,mask=this.maskVertical,view=doc?.viewport){
  if(!this.overlay||!doc)return 'select';
  const rect=this.cachedCanvasRect(canvas);
  if(!rect||!rect.width||!rect.height)return 'select';
  const selection=doc.selection;
  if(selection.end<=selection.start)return 'select';
  const y=event.clientY-rect.top,x=event.clientX-rect.left;
  const vertical=mask||{top:0,bottom:1};
  const laneTop=rect.height*vertical.top,laneBottom=rect.height*vertical.bottom;
  const span=Math.max(1,view.end-view.start);
  const rawLeft=(selection.start-view.start)/span*rect.width,rawRight=(selection.end-view.start)/span*rect.width;
  if(rawRight<0||rawLeft>rect.width)return 'select';
  /* GRAB-EDGE-01: a grabbed edge always resizes, never starts a new mask.
     - The mask is clipped to the view as it is drawn: a mask larger than the view has its edges at the view border (as in the import view).
     - The edges hold over the full height (an L- or R-only mask is also grabbed beside its lane).
     - Narrow mask: the NEAREST edge wins (before, the left one always did). */
  /* SAME-MASK-01: on the loop-mask canvas the import view's own hit test decides (host option maskHit = hA), so an edge grab is the same in both views */
  const hostHit=canvas===this.options.detailCanvas&&doc===this.doc&&typeof this.options.maskHit==='function';
  if(hostHit&&y>=0&&y<=rect.height){
   const r=doc.sampleRate,vs={startSec:view.start/r,durationSec:span/r},hit=this.options.maskHit((view.start+clamp(x/rect.width,0,1)*span)/r,{startSec:selection.start/r,durationSec:(selection.end-selection.start)/r},vs,vs.durationSec/Math.max(1,rect.width));
   if(hit==='resize-start')return 'resize-left';if(hit==='resize-end')return 'resize-right';
  }
  const left=clamp(rawLeft,0,rect.width),right=clamp(rawRight,0,rect.width),tol=9,dl=Math.abs(x-left),dr=Math.abs(x-right);
  if(!hostHit&&Math.min(dl,dr)<=tol&&y>=0&&y<=rect.height)return dr<dl||(dr===dl&&x>=right)?'resize-right':'resize-left';
  if(y<laneTop||y>laneBottom)return 'select';
  if(x>left&&x<right&&Math.abs(y-laneTop)<=Math.max(5,Math.min(8,rect.height*.07)))return 'move';
  // W17: no bottom edge on the purple mask; resize belongs to the entire
  // Loop Mask waveform's outer lower border (separate workflow).
  return 'select';
 }
 drawEditOverlay(ctx,view,w,h){
  const isDetail=ctx.canvas===this.options.detailCanvas;
  if(isDetail&&view?.durationSec)this.lastDetailView={startSec:view.startSec,durationSec:view.durationSec};/* GOLDEN-FX-01: geometry of the painted waveform */
  if(!this.overlay||!this.doc||!view?.durationSec){if(isDetail)this.hideGoldenInsertEdge();return}
  if(this.activeWorkspace==='scratch'){if(isDetail)this.hideGoldenInsertEdge();return}
  if(this.doc.markers?.length){
   ctx.save();ctx.fillStyle='rgba(107,241,210,.95)';ctx.strokeStyle='#6bf1d2';ctx.lineWidth=1.5;
   const visibleStart=view.startSec,visibleEnd=view.startSec+view.durationSec;
   for(const frame of this.doc.markers){
    const sec=frame/this.doc.sampleRate;
    if(sec<visibleStart||sec>visibleEnd)continue;
    const mx=Math.round((sec-visibleStart)/view.durationSec*w)+.5;
    ctx.beginPath();ctx.moveTo(mx-5,.5);ctx.lineTo(mx+5,.5);ctx.lineTo(mx,9);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(mx,9);ctx.lineTo(mx,16);ctx.stroke();
   }
   ctx.restore();
  }
  const a=this.doc.selection.start/this.doc.sampleRate,b=this.doc.selection.end/this.doc.sampleRate;
  if(b<view.startSec||a>view.startSec+view.durationSec){if(isDetail)this.hideGoldenInsertEdge();return}
  const x=clamp((a-view.startSec)/view.durationSec*w,0,w),end=clamp((b-view.startSec)/view.durationSec*w,0,w);
  const stereo=this.doc.channels.length===2;
  const vertical=this.maskVertical||{top:0,bottom:1};
  const y=h*vertical.top,laneH=h*(vertical.bottom-vertical.top);
  ctx.save();ctx.lineWidth=1;
  if(a===b){if(isDetail)this.hideGoldenInsertEdge();ctx.lineWidth=1.35;ctx.strokeStyle='#fbbf24';ctx.beginPath();ctx.moveTo(Math.round(x)+.5,y);ctx.lineTo(Math.round(x)+.5,y+laneH);ctx.stroke()}
  else{
   ctx.fillStyle=viewPrefs.mode==='spectral'?'rgba(168,85,247,.20)':'rgba(168,85,247,.16)';ctx.fillRect(x,y,end-x,laneH);
   if(this.goldenMoveArmed){
    // The actual edited PCM is unchanged during drag; draw a light ghost
    // from source samples, sampled at a bounded per-pixel cost.
    const ghost=this.goldenGesture;
    if(ghost&&this.selectionGestureActive){
     const frames=ghost.sourceEnd-ghost.sourceStart;
     const columns=Math.min(1200,Math.max(1,Math.round(end-x)));
     const idx=v=>v==='all'?ghost.channels.map((_,i)=>i):[v==='R'?1:0];
     const from=idx(ghost.src||this.channel),to=idx(ghost.dest||this.channel);
     const stereoLanes=ghost.channels.length===2&&to.length===2;
     if(viewPrefs.mode==='spectral'){
      /* WAVE-SPEC-02: in the Spectrum view the dragged ghost is the SPECTRUM of the source (slice of the picture taken at drag start), never a waveform */
      const snap=this.goldenSnapshot,sv=this.goldenSnapshotView;
      if(snap&&sv?.durationSec>0){
       const sr=this.doc.sampleRate,sw=snap.width,sh=snap.height,sx=(ghost.sourceStart/sr-sv.startSec)/sv.durationSec*sw,sW=(frames/sr)/sv.durationSec*sw;
       const stereoSrc=ghost.channels.length===2;
       ctx.save();ctx.globalAlpha=.9;
       for(let k=0;k<to.length;k++){
        const c=from.length===to.length?from[k]:from[0],srcY=stereoSrc?c*sh/2:0,srcH=stereoSrc?sh/2:sh;
        const dY=stereoLanes?y+k*laneH/2:y,dH=stereoLanes?laneH/2:laneH;
        const cx0=Math.max(0,sx),cx1=Math.min(sw,sx+sW);if(cx1-cx0<1||sW<=0)continue;
        ctx.drawImage(snap,cx0,srcY,cx1-cx0,srcH,x+(cx0-sx)/sW*(end-x),dY,(cx1-cx0)/sW*(end-x),dH);
       }
       ctx.restore();
      }
     }else{
     ctx.fillStyle='rgba(255,215,90,.78)';
     for(let k=0;k<to.length;k++){
      const c=from.length===to.length?from[k]:from[0];
      const cy=y+laneH*(stereoLanes?(k===0?.25:.75):.5);
      const hh=laneH*(stereoLanes?.24:.46);
      const channel=ghost.channels[c];
      for(let col=0;col<columns;col++){
       const lo=Math.floor(frames*col/columns),hi=Math.max(lo+1,Math.ceil(frames*(col+1)/columns));
       let min=0,max=0;
       for(let j=lo;j<hi;j+=Math.max(1,Math.floor((hi-lo)/8))){const v=channel[ghost.sourceStart+j]||0;min=Math.min(min,v);max=Math.max(max,v)}
       const top=cy-Math.min(1,max)*hh,btm=cy-Math.max(-1,min)*hh;
       ctx.fillRect(x+col*(end-x)/columns,top,Math.max(.7,(end-x)/columns),Math.max(1,btm-top));
      }
     }
     }
    }
   }
   ctx.strokeStyle=this.goldenMoveArmed?'#f6c453':viewPrefs.mode==='spectral'?'#d8b4fe':'rgba(192,132,252,.85)';
   ctx.lineWidth=this.goldenMoveArmed?2.2:viewPrefs.mode==='spectral'?1.8:1;
   ctx.strokeRect(x+.5,y+.5,Math.max(1,end-x-1),Math.max(1,laneH-1));
   if(this.goldenMoveArmed&&this.goldenMoveMode!=='mix'){
    const isRight=this.goldenMoveMode==='insert-right';
    const edgeSec=isRight?b:a;
    const edgeVisible=edgeSec>=view.startSec&&edgeSec<=view.startSec+view.durationSec;
    const edgeFrame=isRight?this.doc.selection.end:this.doc.selection.start;
    const blocked=!!(this.goldenGesture&&this.selectionGestureActive&&edgeFrame>this.goldenGesture.sourceStart&&edgeFrame<this.goldenGesture.sourceEnd);
    if(edgeVisible){
     const edgeX=clamp((edgeSec-view.startSec)/view.durationSec*w,1,Math.max(1,w-1));
     ctx.save();
     ctx.strokeStyle=blocked?'rgba(253,224,71,.42)':'#fef08a';
     ctx.lineWidth=isDetail?3:2.4;
     ctx.beginPath();ctx.moveTo(edgeX,y);ctx.lineTo(edgeX,y+laneH);ctx.stroke();
     ctx.fillStyle=blocked?'rgba(253,224,71,.45)':'#fde047';
     const tw=isDetail?5.5:4,th=isDetail?7.5:5.5;
     ctx.beginPath();ctx.moveTo(edgeX-tw,y);ctx.lineTo(edgeX+tw,y);ctx.lineTo(edgeX,y+th);ctx.closePath();ctx.fill();
     ctx.restore();
    }
    if(isDetail)this.syncGoldenInsertEdge(edgeVisible,(edgeSec-view.startSec)/view.durationSec,vertical.top,vertical.bottom-vertical.top,blocked);
   }else if(isDetail){
    this.hideGoldenInsertEdge();
   }
  }
  ctx.restore();
 }


 update(options){
  this.options=options;
  this.applySavedDetailHeight(false);
  this.bindMeterCanvas(options.meterCanvas);
  if(!options.source)return;
  let fresh=false;
  if(this.source?.sourceAsset!==options.source.sourceAsset){
   if(this.committedAsset===options.source.sourceAsset){
    this.staleSourceAssets?.clear();
    this.source=options.source;
   }else if(this.staleSourceAssets?.has(options.source.sourceAsset)){
    /* Ignore stale pre-commit React render echoes before onCommit flushes so we never revert committed audio or wipe Undo history. */
   }else{
    this.staleSourceAssets?.clear();
    this.committedAsset=null;
    this.abort();this.stopAudio();root.__XenWaveGoldenFx?.stop();if(this.goldenGesture)this.cancelEditGesture?.();this.goldenMoveArmed=false;this.goldenGesture=null;this.goldenSnapshot=null;this.syncGoldenMoveUI();
    releaseWavePreview(this);
    this.doc=core().create(options.source,{selection:options.selection,viewport:options.selection?.detailViewport});
    {const steps=undoStepsSetting();if(steps)this.doc=core().limitHistory(this.doc,steps);}
    this.scratchContext=null;this.savedAudioScratchContext=null;this.scratchStampMeta=null;this.projectContext=null;this.activeWorkspace='project';this.triangleZeroSource=null;
    this.syncScratchStampUI?.();
    this.releaseOfflineEQState();this.nodes=[];this.activeNode=null;this.lastResult=null;fresh=true;
    this.stopBluePan();this.stopRangeStep();
    if(this.doc.restoreWarning)this.setStatus(this.doc.restoreWarning);
    this.source=options.source;
    if(this.source?.sourceAsset&&this.doc?.audioStateId)spectralApi()?.linkState?.(this.source.sourceAsset,this.doc.audioStateId);
    this.paint?.docChanged();
   }
  }else if(this.committedAsset&&this.committedAsset===options.source.sourceAsset){
   this.staleSourceAssets?.clear();
  }
  let activeSelectionChanged=false;
  if(this.doc&&options.selection){
   // P2: the parent Import Audio navigator is a separate selection owner.
   // When Scratchpad is active, update the dormant *project* document instead
   // of erroneously moving the independent scratch selection.
   const context=this.activeWorkspace==='scratch'&&this.projectContext?this.projectContext:null;
   const owner=context||this;
   const rate=owner.doc.sampleRate,range=options.selection.fineLoopRange,view=options.selection.detailViewport;
   const rangeChanged=range&&(fresh||!this.incomingRange||range.startSec!==this.incomingRange.startSec||range.durationSec!==this.incomingRange.durationSec);
   const viewChanged=view&&(fresh||!this.incomingViewport||view.startSec!==this.incomingViewport.startSec||view.durationSec!==this.incomingViewport.durationSec);
   // Record the parent's new values before requesting any UI refresh: a
   // synchronous React rerender must not see the same update as new again.
   const outgoingEcho=!!(range&&this.pendingOutgoingRange&&range.startSec===this.pendingOutgoingRange.startSec&&range.durationSec===this.pendingOutgoingRange.durationSec);
   if(range){this.incomingRange={startSec:range.startSec,durationSec:range.durationSec};if(outgoingEcho)this.pendingOutgoingRange=null;}
   if(view)this.incomingViewport={startSec:view.startSec,durationSec:view.durationSec};
   // Do not overwrite a live pointer gesture or the editor's local caret with
   // an echo of the last outgoing parent selection.
   if(rangeChanged&&!this.selectionGestureActive&&!this.rangeStepHeld&&!outgoingEcho){
    this.goldenMoveArmed=false;this.goldenGesture=null;this.syncGoldenMoveUI();
    const previous=owner.doc.selection;
    const selected=core().setSelection(owner.doc,Math.round(range.startSec*rate),Math.round((range.startSec+range.durationSec)*rate));
    if(selected.selection.start!==previous.start||selected.selection.end!==previous.end){
     owner.doc=selected;
     if(!context){activeSelectionChanged=true;this.invalidate();if(this.audioNode)this.stopAudio();} // stale preview must not keep playing
     else context.lastResult=null;
     this.syncFxTargetsToSelection(context);
     if(!context&&this.nodes.length&&this.curveHint&&selected.selection.end<=selected.selection.start){
      this.curveHint.textContent='No active time range · select a purple region before Preview FX or Apply.';
     }
    }
   }
   if(viewChanged&&core().setViewport)owner.doc=core().setViewport(owner.doc,Math.round(view.startSec*rate),Math.round((view.startSec+view.durationSec)*rate));
  }
  if(this.overlay){
   this.refresh(false);
   if(activeSelectionChanged&&this.nodes.length){
    this.drawParameters();
    if(this.doc.selection.end<=this.doc.selection.start&&this.curveHint)
     this.curveHint.textContent='No active time range · select a purple region before Preview FX or Apply.';
   }
   this.syncSendPopover();
  }else if(this.doc&&viewPrefs.editorOpen&&forgeAwake){
   this.scheduleAutoOpen();
  }
 }

 cancelAutoOpen(){
  if(this.autoOpenFrame!=null){root.cancelAnimationFrame?.(this.autoOpenFrame);this.autoOpenFrame=null}
  if(this.autoOpenTimer!=null){root.clearTimeout?.(this.autoOpenTimer);this.autoOpenTimer=null}
  if(this._autoOpenBootRelease){const rel=this._autoOpenBootRelease;this._autoOpenBootRelease=null;try{rel()}catch{}}
 }
 scheduleAutoOpen(){
  if(!viewPrefs.editorOpen||!forgeAwake||!this.doc||this.overlay||this.disposed)return;
  if(this.autoOpenFrame!=null||this.autoOpenTimer!=null)return;
  const duringBoot=!!root.__XenBoot?.isBooting?.();
  if(duringBoot&&!this._autoOpenBootRelease){
   this._autoOpenBootRelease=root.__XenBoot.hold?.('wave-editor-auto-open',5000)||null;
  }
  const releaseBootHold=()=>{
   const rel=this._autoOpenBootRelease;
   if(!rel)return;
   this._autoOpenBootRelease=null;
   if(typeof root.requestAnimationFrame==='function'){
    root.requestAnimationFrame(()=>root.requestAnimationFrame(()=>{root.setTimeout(()=>{try{rel()}catch{}},140)}));
   }else{
    root.setTimeout(()=>{try{rel()}catch{}},140);
   }
  };
  const run=()=>{
   this.autoOpenFrame=null;
   this.autoOpenTimer=root.setTimeout(()=>{
    this.autoOpenTimer=null;
    if(!viewPrefs.editorOpen||!forgeAwake||!this.doc||this.overlay||this.disposed){releaseBootHold();return}
    if(this.options.detailCanvas&&this.options.detailCanvas.isConnected===false){releaseBootHold();return}
    this.open({silent:true,persist:false});
    releaseBootHold();
   },duringBoot?140:40);
  };
  if(typeof root.requestAnimationFrame==='function'){
   this.autoOpenFrame=duringBoot
    ?root.requestAnimationFrame(()=>{this.autoOpenFrame=root.requestAnimationFrame(run)})
    :root.requestAnimationFrame(run);
  }else run();
 }
 dispose(){if(this._strPlanTimer){clearTimeout(this._strPlanTimer);this._strPlanTimer=null}this.stopDetailRepair?.();this.detailCache=null;this.stopStructureTransfer?.();this.structureCache=null;releaseWavePreview(this);this.disposed=true;this.cancelAutoOpen();if(this._specProgress)spectralApi()?.removeOwner?.(this._specProgress);this.paint?.dispose();this.paint=null;this.detachPlayheadGeoObserver?.();globalThis.removeEventListener?.('xensonar:mask-undo-push',this.onMaskUndoPush);this.stopBluePan();this.stopRangeStep();root.removeEventListener('blur',this.bluePanStopOnBlur);document.removeEventListener('visibilitychange',this.bluePanStopOnVisibility);this.scratchPeakAsset=null;this.clearP5Warning();this.eqUnsubscribe?.();this.vstUnsubscribe?.();this.vstRackUnsubscribe?.();this.releaseOfflineEQState();this.closeSendPopover();this.closeMixPane();this.abort();this.stopAudio();this.close({persist:false});this.closeMenu();this.cancelEditGesture?.();this.goldenInsertEdgeEl?.remove();this.goldenInsertEdgeEl=null;this.launch?.remove();this.launchClose?.remove();this.bindMeterCanvas(null);for(const canvas of [this.options.overviewCanvas,this.options.detailCanvas])if(canvas){canvas.removeEventListener('pointerdown',this.channelPointerDown,true);canvas.removeEventListener('pointermove',this.hoverPointerMove,true);canvas.removeEventListener('pointerleave',this.hoverPointerLeave,true);canvasOwners.delete(canvas);delete canvas.dataset.xweHoverHit}
 this.options.detailCanvas?.removeEventListener('pointerdown',this.editPointerDown,true);this.options.detailCanvas?.removeEventListener('dblclick',this.goldenDoubleClick,true);this.options.detailCanvas?.removeEventListener('pointermove',this.detailResizeMove,true);this.options.detailCanvas?.removeEventListener('pointerdown',this.detailResizeDown,true);this.options.detailCanvas?.removeEventListener('contextmenu',this.context);if(this.options.overviewCanvas){this.options.overviewCanvas.removeEventListener('pointermove',this.overviewResizeMove,true);this.options.overviewCanvas.removeEventListener('pointerdown',this.overviewResizeDown,true);this.options.overviewCanvas.removeEventListener('dblclick',this.overviewResizeDblClick,true);this.options.overviewCanvas.removeEventListener('contextmenu',this.context)}this.listenKeys(false)}
 /* FORGE-SLEEP-01: the editor's document listeners exist only while the Forge is the shown room. Parked (another room shown) it owns no key and no pointer: Backspace = octave hold in the Live Room, Delete/Backspace in Nodal/Multitrack belong to those rooms */
 listenKeys(on){on=!!on;if(this.keysOn===on)return;this.keysOn=on;const m=on?'addEventListener':'removeEventListener';document[m]('keydown',this.key,true);document[m]('pointerdown',this.keyZone,true);this.paint?.listenKeys?.(on)/* the spectral tools' keys sleep with the editor */}
 setAwake(on){this.listenKeys(on);if(on){this.scheduleAutoOpen();return}this.cancelAutoOpen();this.pointerOwnsKeys=false;this.cancelEditGesture?.();this.closeMenu();this.closeSendPopover();this.closeMixPane();this.paint?.closeDonorPopover?.();this.paint?.closeStampPerspective?.();this.paint?.closeLoupePopover?.();this.stopBluePan();this.stopRangeStep();root.__XenWaveGoldenFx?.stop();this.stopAudio();releaseWavePreview(this)}
 setStatus(text){this.clearP5Warning();this.status=text;if(this.statusElement)this.statusElement.textContent=text}
 clearP5Warning(){if(this.p5WarningTimer!=null){root.clearTimeout(this.p5WarningTimer);this.p5WarningTimer=null}this.statusElement?.classList.remove('xwe-p5-warning')}
 async commitPendingSpectral(operation='Action'){
  if(!this.paint?.dirty)return true;
  const ok=await this.paint.apply();
  if(ok===false||this.paint?.dirty){
   this.setStatus(`${operation}: open spectral strokes could not be applied automatically.`);
   return false;
  }
  this.invalidate();
  return true;
 }
 warnUnappliedFx(operation='Audio edit'){
  if(!this.nodes?.length)return false;
  this.setStatus(`${operation} not applied · ${this.nodes.length} unapplied effect stage(s) preserved. Use Apply / Bake, or remove the stages (×) first.`);
  // W12 uses an invisible ARIA status. Only a blocked action needs brief visible feedback.
  if(this.statusElement){this.statusElement.classList.add('xwe-p5-warning');this.p5WarningTimer=root.setTimeout(()=>this.clearP5Warning(),5000)}
  return true;
 }
 setEnabled(value){this.enabled=value;this.options.onViewChange?.();this.launch?.setAttribute('aria-pressed',String(value));if(this.launchClose)this.launchClose.hidden=!value}
 range(){return {...this.doc.selection}}
 target(){return this.channel==='all'?'all':this.channel}
 // Keep every unapplied chain stage attached to the SINGLE visible purple range.
 // Morph automation is stored in absolute frames, so rebase it relatively whenever
 // the range moves/resizes; all stages and L/R ownership move together.
 syncFxTargetsToSelection(context=null){
  const owner=context||this,doc=owner.doc,nodes=owner.nodes;
  if(!doc||!nodes?.length)return false;
  const target={...doc.selection},channels=owner.channel==='all'?'all':owner.channel;
  if(!(target.end>target.start))return false; // A caret is not a valid FX range.
  let changed=false;
  for(const node of nodes){
   const old=node.targetRange||target;
   if(old.start===target.start&&old.end===target.end&&node.channels===channels)continue;
   const oldSpan=Math.max(1,old.end-old.start-1),newSpan=Math.max(1,target.end-target.start-1);
   if(old.start!==target.start||old.end!==target.end){
    const remap=points=>points.map(point=>({...point,frame:Math.round(target.start+clamp((point.frame-old.start)/oldSpan,0,1)*newSpan)}));
    for(const lane of Object.values(node.automation||{})){
     if(Array.isArray(lane?.points))lane.points=remap(lane.points);
    }
    // Undo snapshots are absolute too. Otherwise a later Morph Undo resurrects
    // automation from the old, now invisible location.
    for(const history of owner.curveHistory||[]){
     if(history.id===node.id&&Array.isArray(history.lane?.points))history.lane.points=remap(history.lane.points);
    }
   }
   node.targetRange={...target};node.channels=channels;changed=true;
  }
  if(changed&&!context){this.invalidate();this.requestMorphRefresh()}
  return changed;
 }
 // A cursor-only selection used to silently create a zero-frame FX stage
 // (and therefore no Morph). Honor the whole-audio default visibly.
 ensureEffectSelection(){
  if(!this.doc||this.doc.selection.end>this.doc.selection.start)return;
  this.doc=core().setSelection(this.doc,0,this.doc.frames);
  this.applySelection();this.refresh(false);
  this.setStatus('No range selected · the entire audio is now selected for the effect.');
 }
 abort(reason='replace'){
  this.stopDetailRepair?.();this.detailCache=null;this.stopStructureTransfer?.();this.structureCache=null;
  this.renderToken++;
  const controller=this.controller;
  const job=this.computeJob;
  this.controller=null;
  if(controller&&!controller.signal.aborted)controller.abort();
  if(job)this.finishComputeFeedback(job.token,reason==='choice'||reason==='manual');
 }
 beginComputeFeedback(token){
  this.clearComputeNotice();
  const job={token,startedAt:root.performance.now(),showTimer:null,longTimer:null};
  this.computeJob=job;
  if(this.computeStrip){this.computeStrip.hidden=true;this.progressElement.hidden=false;this.progressElement.removeAttribute('value');this.computeCancel.hidden=true;this.computeMessage.textContent='Processing…';}
  job.showTimer=root.setTimeout(()=>{
   if(this.computeJob!==job||!this.controller||this.controller.signal.aborted)return;
   this.computeStrip.hidden=false;
  },700);
  job.longTimer=root.setTimeout(()=>{
   if(this.computeJob!==job||!this.controller||this.controller.signal.aborted)return;
   this.computeStrip.hidden=false;this.computeCancel.hidden=false;
  },20000);
 }
 clearComputeNotice(){
  if(this.computeNoticeTimer!=null){root.clearTimeout(this.computeNoticeTimer);this.computeNoticeTimer=null;}
 }
 finishComputeFeedback(token,interrupted=false){
  const job=this.computeJob;
  if(!job||job.token!==token)return;
  root.clearTimeout(job.showTimer);root.clearTimeout(job.longTimer);
  this.computeJob=null;
  if(!this.computeStrip)return;
  this.computeCancel.hidden=true;
  // Don't flash for subsecond invisible work; explicitly stopping stale long work
  // is shown briefly, without adding a permanent button or shifting the panel.
  if(interrupted&&(root.performance.now()-job.startedAt>=600||!this.computeStrip.hidden)){
   this.computeStrip.hidden=false;this.progressElement.hidden=true;
   this.computeMessage.textContent='Interrupted';
   this.clearComputeNotice();
   this.computeNoticeTimer=root.setTimeout(()=>{if(!this.computeJob&&this.computeStrip){this.computeStrip.hidden=true;this.progressElement.hidden=false;}this.computeNoticeTimer=null;},1450);
  }else{this.computeStrip.hidden=true;this.progressElement.hidden=false;}
 }
 async publish(next,message,{consumeChain=false,preserveChain=false,adoptAsset=null,dirtyRange=null,materialized=null}={}){
  if(!next)return false;
  if(next===this.doc){this.setStatus('Nothing changed.');return false;}
  if(this.nodes.length&&!consumeChain&&!preserveChain)return !this.warnUnappliedFx(message||'Audio edit');
  if(preserveChain&&this.nodes.length){
   for(const n of this.nodes){
    if(n.targetRange){
     const s=clamp(n.targetRange.start,0,Math.max(0,next.frames-1));
     const e=clamp(n.targetRange.end,s,next.frames);
     n.targetRange={start:s,end:e};
    }
   }
  }
  if(this.activeWorkspace==='scratch'){
   this.retainExpandedScratchHeight();
   this.abort();this.stopAudio();releaseWavePreview(this);this.doc=next;this.lastResult=null;
   if(!preserveChain){this.releaseOfflineEQState();this.nodes=[];this.activeNode=null;}
   this.scratchContext={...this.workspaceSnapshot(),paintState:null};
   this.paint?.docChanged?.();
   this.refresh();this.drawScratchpad();
   this.setStatus(message+' · Scratchpad only · revision '+next.revision);return;
  }
  const prevDoc=this.doc,prevAsset=(this.committedAsset&&this.committedAsset===this.source?.sourceAsset)?this.committedAsset:(this.source?.sourceAsset||null);
  if(prevAsset&&prevDoc?.audioStateId)spectralApi()?.linkState?.(prevAsset,prevDoc.audioStateId);
  this.goldenMoveArmed=false;this.goldenGesture=null;this.syncGoldenMoveUI();this.abort();this.stopAudio();releaseWavePreview(this);root.__XenWaveGoldenFx?.stop();this.doc=next;
  if(next.channels.length===1&&this.channel==='R')this.channel='all';
  this.lastResult=null;
  if(!preserveChain){this.releaseOfflineEQState();this.nodes=[];this.activeNode=null;}
  // STAB-02: a sliced edit brings its result already materialized (same document, same prior source).
  const result=materialized&&materialized.doc===next&&materialized.prior===this.source&&materialized.result?materialized.result:core().materialize(next,this.source);
  const spec=spectralApi(),nextAsset=result.source.sourceAsset;
  if(spec&&nextAsset){
   if(adoptAsset)spec.adoptState?.(adoptAsset,nextAsset);
   if(!spec.hasState?.(nextAsset)&&prevAsset&&prevDoc&&next.frames===prevDoc.frames&&next.channels.length===prevDoc.channels.length&&next.sampleRate===prevDoc.sampleRate){
    let dr=dirtyRange;
    if(!dr){
     const last=next.history?.past?.[next.history.past.length-1];
     if(last&&!last.gain&&!last.permutation&&!last.sparse&&Number.isFinite(last.start)&&Number.isFinite(last.insert)&&last.remove===last.insert)dr={start:last.start,end:last.start+last.insert};
    }
    if(dr)spec.seedFrom?.(prevAsset,nextAsset,dr.start,dr.end);
   }
  }
  if(next.selection.start===next.selection.end&&result.selection?.fineLoopRange){
   const prior=this.options.selection?.fineLoopRange;
   // The Wave caret is local. Loop/Donor consumers must not receive a zero-duration region.
   const sr=next.sampleRate,min=next.frames?1/sr:0;
   const originalFrames=Math.round((prior?.durationSec||min)*sr);
   const length=Math.min(next.frames,Math.max(next.frames?1:0,originalFrames));
   const start=Math.min(Math.max(0,next.frames-length),Math.round((prior?.startSec||0)*sr));
   result.selection.fineLoopRange={startSec:start/sr,durationSec:length/sr};
   this.pendingOutgoingRange={...result.selection.fineLoopRange};
  }
  if(this.source?.sourceAsset&&this.source.sourceAsset!==result.source.sourceAsset){
   this.staleSourceAssets||=new Set();
   this.staleSourceAssets.add(this.source.sourceAsset);
   if(this.staleSourceAssets.size>16)this.staleSourceAssets.delete(this.staleSourceAssets.values().next().value);
  }
  this.committedAsset=result.source.sourceAsset;this.source=result.source;
  this.paint?.docChanged();
  if(!this.triangleGainPending){this.triangleZeroSource=null;globalThis.__XenForgeRawGain?.resetEditorGain()}
  globalThis.__XenForgeRawGain?.rebindCommitted(result.source);
  this.options.onCommit(result);
  this.options.onViewChange?.();
  this.drawScratchpad();this.setStatus(message+' · revision '+next.revision+(next.history.lastWarning?' · '+next.history.lastWarning:''));
  this.refresh();
 }

 async applyTriangleGain(next,prior){
  if(!this.overlay||this.activeWorkspace!=='project'||!this.doc)return false;
  if(this.warnUnappliedFx('Triangle Gain'))return false;
  if(!await this.commitPendingSpectral('Triangle Gain'))return false;
  if(!Number.isFinite(next)||next<0||next>4||!Number.isFinite(prior)||prior<0||prior>4)return false;
  if(next===prior)return true;
  const current=this.doc;
  let reference=current,factor;
  if(prior===0){
   const zero=this.triangleZeroSource;
   if(!zero||zero.doc.frames!==current.frames||zero.doc.channels.length!==current.channels.length){
    this.setStatus('Gain from mute needs an unchanged audio document; Undo restores the earlier audio.');return false;
   }
   reference=zero.doc;factor=next/zero.gain;
  }else{
   factor=next/prior;
   if(next===0)this.triangleZeroSource={doc:current,gain:prior};
  }
  try{
   // Compute from frozen source channels, then publish one atomic render. Never
   // modify the clipboard or rescale later Insert / Mix Paste operations.
   const channels=reference.channels.map(input=>{
    const output=new Float32Array(input.length);
    for(let i=0;i<input.length;i++){
     const sample=input[i]*factor;
     if(!Number.isFinite(sample)||Math.abs(sample)>3.4028234663852886e38)
       throw Error('Gain would exceed the supported Float32 amplitude; audio unchanged.');
     output[i]=sample;
    }
    return output;
   });
   const result={documentId:current.id,revision:current.revision,
     channels,sampleRate:current.sampleRate,selection:{...current.selection}};
   const edited=core().commitRender(current,result);
   if(edited===current)return true;
   this.triangleGainPending=true;
   try{await this.publish(edited,'Triangle Gain '+(next===0?'mute':(20*Math.log10(next)).toFixed(1)+' dB'))}
   finally{this.triangleGainPending=false}
   if(prior===0||next>0)this.triangleZeroSource=null;
   return true;
  }catch(error){
   if(next===0)this.triangleZeroSource=null;
   this.setStatus(error.message||String(error));return false;
  }
 }

 /* STAB-02: a whole-file range edit (gain, normalize, fades, reverse, …) of a long file runs in slices and gives the page back
    between them, so playback, drawing and input stay alive. While one runs, further edits wait in order behind it; an idle
    editor starts an edit at once, exactly as before. */
 runEdit(type,extra={}){
  const run=()=>this.runEditNow(type,extra),p=this.editBusy?this.editBusy.then(run,run):run();
  const tail=p.then(()=>{},()=>{});this.editBusy=tail;tail.then(()=>{if(this.editBusy===tail)this.editBusy=null});
  return p;
 }
 async slicedSteps(gen){let t=performance.now();for(;;){const s=gen.next();if(s.done)return s.value;if(performance.now()-t>8){await sliceYield();t=performance.now()}}}
 async computeEdit(base,op,label){
  const steps=core().editSteps?.(base,op);
  if(!steps||base.frames*base.channels.length<SLICE_MIN_SAMPLES)return {next:steps?drain(steps):core().edit(base,op)};
  this.setStatus(label+' …');
  const next=await this.slicedSteps(steps);
  if(this.doc!==base&&(this.doc?.channels!==base.channels||this.doc?.revision!==base.revision||this.doc?.id!==base.id)){this.setStatus(label+' discarded: the audio changed while it was being computed.');return {next:null}}
  const prior=this.source,materialized=next&&next!==base?{doc:next,prior,result:await this.slicedSteps(core().materializeSteps(next,prior))}:null;
  return {next,materialized};
 }
 async runEditNow(type,extra={}){try{if(!this.doc)return;
  /* SPECTRAL-PAINT-01: open strokes are the newest steps of the one undo chain; other audio edits automatically commit them first */
  if(type==='undo'&&this.paint?.undo())return;if(type==='redo'&&this.paint?.redo())return;
  if(type==='undo'&&this.takeMaskUndo())return;
  // P5: destructive edits may not silently clear a draft FX chain.
  // Undo/Redo preserve the active FX chain cleanly so Spectral Paint & FX Brush stay fluid.
  if(type!=='copy'&&type!=='undo'&&type!=='redo'&&this.nodes.length){
   this.warnUnappliedFx(this.operationLabel(type));return;
  }
  if(type!=='copy'&&type!=='undo'&&type!=='redo'&&this.paint?.dirty){
   if(!await this.commitPendingSpectral(this.operationLabel(type)))return;
  }
  const autoWhole=this.activeWorkspace==='scratch'&&!['undo','redo'].includes(type)?this.ensureScratchSelection():false;
  if(type==='copy'){clipboard=core().copy(this.doc,this.range(),this.target());for(const ed of liveEditors)ed.syncStructureClipboard?.();this.setStatus(`${clipboard.frames} frames copied across ${clipboard.channels.length} channel(s).`);return}if(type==='undo'||type==='redo'){if(!(type==='undo'?this.doc.history.past.length:this.doc.history.future.length))return;const base=this.doc,next=core()[type](base);let materialized=null;if(next!==base&&core().materializeSteps&&next.frames*next.channels.length>=SLICE_MIN_SAMPLES){const prior=this.source;materialized={doc:next,prior,result:await this.slicedSteps(core().materializeSteps(next,prior))};if(this.doc!==base)return}await this.publish(next,type==='undo'?'Edit undone':'Edit redone',{preserveChain:true,materialized});return}const selection=this.range();const op={type:type==='insert'&&selection.start<selection.end?'replace':type,range:selection,channels:this.target(),...extra};if(['insert','overwrite','replace','mix'].includes(type)){if(!clipboard?.frames)throw Error('Copy an audio selection first.');op.clipboard=clipboard}if(type==='cut'){clipboard=core().copy(this.doc,this.range(),this.target());for(const ed of liveEditors)ed.syncStructureClipboard?.()}if(type==='insertSilence'){op.frames=Math.max(1,Math.round(Number(this.silenceInput?.value||1)*this.doc.sampleRate));op.durationFrames=op.frames;op.durationSec=op.frames/this.doc.sampleRate}if(type==='gain')op.db=Number.isFinite(extra.db)?extra.db:Number(this.gainInput?.value||0);if(type==='normalize'){const t=Number(this.peakInput?.value);op.targetDb=Number.isFinite(t)?clamp(t,-60,0):-1}if(type==='fadeIn'||type==='fadeOut')op.curve=extra.curve||this.fadeCurve?.value||'linear';if(type==='trimSilence'||type==='stripSilence'){const t=Number(this.silenceThreshold?.value),m=Number(this.silenceMinMs?.value);op.thresholdDb=Number.isFinite(t)?clamp(t,-120,-6):-50;op.minSilenceMs=Number.isFinite(m)?clamp(m,5,60000):400;op.padMs=20}if(type==='swapChannels'&&this.doc.channels.length<2)throw Error('Swap L/R needs stereo audio.');if(type==='mix'){op.limitToSelection=true;op.existingGain=1;op.insertGain=1;op.crossfadeFrames=0;op.clip=false}const base=this.doc,label=this.operationLabel(type);const big=!!core().editSteps&&base.frames*base.channels.length>=SLICE_MIN_SAMPLES&&core().editSteps(base,op);if(big){const out=await this.computeEdit(base,op,label);if(!out.next)return;if(this.doc!==base&&(this.doc?.channels!==base.channels||this.doc?.revision!==base.revision))return;await this.publish(out.next,label+' applied',{materialized:out.materialized})}else await this.publish(core().edit(this.doc,op),label+' applied');
  if(this.activeWorkspace==='scratch'&&this.doc?.frames>0&&type!=='cut'&&autoWhole){
   // A whole-pad action stays visibly whole; never expand a deliberate subset.
   this.doc=core().setSelection(this.doc,0,this.doc.frames);
   this.refresh(false);this.drawScratchpad();
  }
 }catch(error){this.setStatus(error.message||String(error))}}
 operationLabel(type){return({copy:'Copy',cut:'Cut',insert:'Insert',overwrite:'Overwrite',replace:'Replace Selection',mix:'Mix Paste',delete:'Ripple Delete',trim:'Trim to Selection',silence:'Mute Selection',reverse:'Reverse',invert:'Invert Polarity',normalize:'Normalize Peak',dcRemove:'Remove DC',gain:'Amplify',fadeIn:'Fade In',fadeOut:'Fade Out',trimSilence:'Trim Silence (start / end)',stripSilence:'Strip Silence (gaps)',swapChannels:'Swap L ↔ R',insertSilence:'Insert Silence',split:'Add Split Marker',toMono:'Convert to Mono',toStereo:'Convert to Stereo',undo:'Undo',redo:'Redo'})[type]||type}
 contextMenu(event){
  if(!this.doc)return;
  const surface=event.currentTarget;
  const scratch=surface===this.scratchCanvas;
  if(scratch){if(this.activeWorkspace!=='scratch')this.changeWorkspace('scratch')}
  else if(this.activeWorkspace==='scratch')this.changeWorkspace('project');
  if((surface===this.options.detailCanvas||scratch)&&this.paint?.contextMenu?.(event))return;
  if(!scratch&&surface!==this.options.overviewCanvas&&surface!==this.options.detailCanvas)return;
  const bounds=surface.getBoundingClientRect();
  if(!bounds.width)return;
  const sec=this.doc.sampleRate,full={start:0,end:this.doc.frames},zoom=this.doc.viewport;
  const display=scratch?full:surface===this.options.overviewCanvas?full:zoom;
  const fraction=clamp((event.clientX-bounds.left)/bounds.width,0,1);
  const at=clamp(Math.round(display.start+fraction*(display.end-display.start)),0,this.doc.frames);
  event.preventDefault();event.stopPropagation();
  // Scratch context preserves empty selection: choosing a command will visibly
  // promote the entire pad. The project keeps its original caret semantics.
  if(!scratch&&(at<this.doc.selection.start||at>this.doc.selection.end||this.doc.selection.start===this.doc.selection.end)){
   this.invalidate();this.doc=core().setSelection(this.doc,at,at);
   this.refresh(false);this.options.onViewChange?.();
  }
  this.contextTarget=surface;
  // A context menu is NOT an opened Wave Editor. The Import Audio owner
  // must continue drawing the purple mask until the editor is actually mounted.
  if(this.overlay)this.setEnabled(true);
  this.menuX=event.clientX;this.menuY=event.clientY;
  this.menuPage('root');
 }

 /* UNDO-STEPS-01: right-click on Undo / Redo: how many undo steps are kept. */
 undoStepsMenu(event){
  event.preventDefault();event.stopPropagation();this.closeMenu();const opener=event.target?.closest?.('button')||this.undoApplyButton;
  const h=this.doc?.history,current=undoStepsSetting(),MB=n=>(n/1048576).toFixed(n<10485760?1:0)+' MB';
  const menu=$('div',{class:'xwe-menu',role:'menu','aria-label':'Undo steps','data-xwe-undo-steps-menu':'true'});this.menu=menu;
  menu.append($('div',{class:'xwe-menu-title'},'Undo steps'));
  if(h)menu.append($('div',{class:'xwe-menu-title','data-xwe-undo-steps-info':'true'},`Kept now: ${h.past.length} undo · ${h.future.length} redo · ${MB(h.bytes||0)} (memory limit ${MB(h.maxBytes)})`));
  const pick=n=>{try{if(n)localStorage.setItem(UNDO_STEPS_KEY,String(n));else localStorage.removeItem(UNDO_STEPS_KEY)}catch{}
   if(this.doc)this.doc=core().limitHistory(this.doc,n||64);this.closeMenu();this.refresh(false);
   this.setStatus(n?`Undo keeps the last ${n} step${n>1?'s':''}.`:'Undo steps: Auto (up to 64, limited by memory).')};
  const row=(label,n)=>menu.append(button((current===n?'✓ ':'   ')+label,()=>pick(n),{role:'menuitemradio','aria-checked':String(current===n),'data-xwe-undo-steps':String(n||'auto')}));
  row('Auto (up to 64, limited by memory)',null);
  for(const n of UNDO_STEP_CHOICES)row(n+(n===1?' step':' steps'),n);
  document.body.append(menu);const box=menu.getBoundingClientRect();
  menu.style.left=clamp(event.clientX,8,Math.max(8,innerWidth-box.width-8))+'px';menu.style.top=clamp(event.clientY,8,Math.max(8,innerHeight-box.height-8))+'px';
  this.menuOutside=e=>{if(!menu.contains(e.target))this.closeMenu()};
  this.menuKey=e=>{const items=[...menu.querySelectorAll('button')],index=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();this.closeMenu();opener?.focus?.()}if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus()}};
  document.addEventListener('pointerdown',this.menuOutside,true);document.addEventListener('keydown',this.menuKey,true);menu.querySelector('[aria-checked="true"]')?.focus()||menu.querySelector('button')?.focus();
 }
 closeMenu(){this.menu?.remove();this.menu=null;if(this.menuOutside)document.removeEventListener('pointerdown',this.menuOutside,true);if(this.menuKey)document.removeEventListener('keydown',this.menuKey,true)}
 menuPage(page){this.closeMenu();const menu=$('div',{class:'xwe-menu',role:'menu','aria-label':'Wave Editor Context Menu'});this.menu=menu;const row=(label,action)=>menu.append(button(label,()=>{this.closeMenu();action()},{role:'menuitem'}));if(page!=='root')row('‹ Back',()=>this.menuPage('root'));menu.append($('div',{class:'xwe-menu-title'},page==='root'?'Wave Editor · Selection':page));if(page==='root'){if(root.__XenDesktop?.wavePlugin&&!this.vstPluginsLoaded)void this.refreshVstPlugins(false);row('Open Editor & Effect Chain',()=>this.open());row('Edit ›',()=>this.menuPage('Edit'));for(const c of [...new Set(selectableEffects().map(category))])if(c!=='Stereo & Channels')row(c+' ›',()=>this.menuPage(c));row('Stereo & Channels ›',()=>this.menuPage('Stereo & Channels'));row('Analyze · Peaks / RMS / Loudness',()=>{this.open();this.analyze()});row('Export Audio (WAV / FLAC)',()=>{this.open();void this.downloadWav()})}else if(page==='Edit'){for(const key of ['undo','redo','copy','cut','insert','overwrite','mix','delete','trim','split','insertSilence','silence','reverse','invert','normalize','dcRemove','fadeIn','fadeOut','trimSilence','stripSilence'])row(this.operationLabel(key),()=>{if(key==='insertSilence'){this.open();this.runEdit('insertSilence')}else if(key==='mix'){this.open();this.openMixPane()}else this.runEdit(key)});row('Structure Transfer (Clipboard → Selection)',()=>{this.open();this.openStructurePanel()});row('Envelope',()=>this.openVolumeEnvelope())}else if(page==='VST3 / LV2 / AU Plug-ins'){if(this.vstPlugins?.length){for(const p of this.vstPlugins)row(p.name+(p.format?' · '+p.format:'')+(p.vendor?' ('+p.vendor+')':''),()=>{this.open();this.addVstPlugin(p)})}else row('No effect plug-ins scanned yet — Add empty stage',()=>{this.open();this.addVstPlugin()});row('Scan for VST3 / LV2 / AU Plug-ins…',()=>{root.__XenDesktop?.scanPlugins?.()})}else if(page==='Stereo & Channels'){row('Both Channels Linked',()=>{this.open();this.setChannel('all')});row('Edit L Only',()=>{this.open();this.setChannel('L')});if(this.doc.channels.length>1)row('Edit R Only',()=>{this.open();this.setChannel('R')});row('Convert to Mono',()=>this.runEdit('toMono'));row('Convert to Stereo',()=>this.runEdit('toStereo'));if(this.doc.channels.length>1)row('Swap L ↔ R',()=>this.runEdit('swapChannels'));for(const effect of selectableEffects().filter(x=>category(x)===page))row(displayEffect(effect),()=>{this.open();this.addNode(effect.type)})}else for(const effect of selectableEffects().filter(x=>category(x)===page))row(displayEffect(effect),()=>{this.open();this.addNode(effect.type)});document.body.append(menu);const box=menu.getBoundingClientRect();menu.style.left=clamp(this.menuX,8,Math.max(8,innerWidth-box.width-8))+'px';menu.style.top=clamp(this.menuY,8,Math.max(8,innerHeight-box.height-8))+'px';this.menuOutside=e=>{if(!menu.contains(e.target))this.closeMenu()};this.menuKey=e=>{const items=[...menu.querySelectorAll('button')],index=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();this.closeMenu();this.contextTarget?.focus?.()}if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus()}if(e.key==='ArrowLeft'&&page!=='root'){e.preventDefault();this.menuPage('root')}};document.addEventListener('pointerdown',this.menuOutside,true);document.addEventListener('keydown',this.menuKey,true);menu.querySelector('button')?.focus()}
 open({silent=false,persist=true}={}){
  if(!this.doc)return;
  this.cancelAutoOpen();
  this.closeMenu();
  if(this.overlay){
   if(persist&&!viewPrefs.editorOpen){viewPrefs.editorOpen=true;saveViewPrefs()}
   if(!silent)this.dialog.querySelector('button')?.focus({preventScroll:true});
   return;
  }
  const region=this.options.detailCanvas.closest('[data-material-intake-gateway="true"]')||document;
  const host=region.querySelector('[data-xwe-inline-slot="true"]');
  if(!host){this.setEnabled(false);this.setStatus('Wave Editor mount point not found next to the material timeline.');return}
  /* WAVE-LAZY-01: Spectral Paint (474 KB) stays uncompiled until the Wave Editor actually opens. */
  if(!root.__XenSpectralPaint&&typeof root.__XenLazyLoader?.loadChunk==='function'){
   try{root.__XenLazyLoader.loadChunk('wave-spaint')}catch(error){console.warn('[Wave Editor W01] spectral paint chunk failed:',error)}
  }
  if(persist&&!viewPrefs.editorOpen){viewPrefs.editorOpen=true;saveViewPrefs()}
  this.setEnabled(true);
  this.previousFocus=silent?null:document.activeElement;
  this.overlay=$('div',{class:'xwe-inline','data-xwe-editor':'open'});
  this.dialog=$('section',{class:'xwe-dialog',role:'region','aria-label':'XenSonar Stereo Wave Editor'});
  this.overlay.append(this.dialog);host.append(this.overlay);
  this.build();globalThis.__XenForgeRawGain?.setMode('gain',this);this.refresh();
  root.dispatchEvent(new CustomEvent('xensonar:wave-editor-visibility',{detail:{open:true}}));
  if(!silent)this.dialog.querySelector('button')?.focus({preventScroll:true});
 }
 close({persist=true}={}){
  this.cancelAutoOpen();
  if(persist&&viewPrefs.editorOpen){viewPrefs.editorOpen=false;saveViewPrefs()}
  if(globalThis.__XenMultitrackRoundTrip?.bound(this)){globalThis.__XenMultitrackRoundTrip.cancel('Wave Editor closed without applying the linked Multitrack edit.');window.dispatchEvent(new CustomEvent('xensonar:multitrack:roundtrip-navigate',{detail:{room:'MULTITRACK'}}));}
   this.goldenMoveArmed=false;this.goldenGesture=null;this.goldenSnapshot=null;root.__XenWaveGoldenFx?.stop();this.hideGoldenInsertEdge();this.stopBluePan();this.stopRangeStep();this.clearP5Warning();this.abort();this.tonalAbort?.abort();this.stopAudio();releaseWavePreview(this);this.cancelEditGesture?.();this.closeSendPopover();this.closeMixPane();
  const wasOpen=!!this.overlay;
  if(this.activeWorkspace==='scratch')this.changeWorkspace('project');
  this.paint?.unmount();this.toolbarObserver?.disconnect();this.toolbarObserver=null;this.scratchResizeObserver?.disconnect();this.scratchResizeObserver=null;if(this.scratchResizeFrame){root.cancelAnimationFrame?.(this.scratchResizeFrame);this.scratchResizeFrame=0}this.overlay?.remove();this.overlay=null;this.dialog=null;this.goldenMoveGroup=null;this.viewGroup=null;this.viewProfileSelect=null;this.rangeControls=null;this.rangeGroup=null;this.rangeIcon=null;this.rangeUnitToggle=null;this.rangeEndUnitToggle=null;this.rangeExpandGroup=null;for(const canvas of [this.options.overviewCanvas,this.options.detailCanvas,this.meterCanvas])if(canvas)delete canvas.dataset.xweHoverHit;this.hoverChannelLabel=null;
  if(wasOpen)root.dispatchEvent(new CustomEvent('xensonar:wave-editor-visibility',{detail:{open:false}}));
  if(wasOpen){globalThis.__XenForgeRawGain?.setMode('volume');this.setEnabled(false);this.previousFocus?.focus?.({preventScroll:true})}
 }

 closeMixPane(){this.mixPopover?.remove();this.mixPopover=null}
 // Mix Paste has no independent target snapshot: the Wave Editor document and
 // channel owner remain authoritative while the popup is open.
 syncMixPaneTarget(){
  const pane=this.mixPopover,doc=this.doc;
  if(!pane||!doc)return;
  const selected=doc.channels.length===1?'all':this.channel;
  for(const input of pane.querySelectorAll('[data-xwe-mix-channel]')){
   const ch=input.dataset.xweMixChannel;
   input.disabled=doc.channels.length===1?ch==='R':selected!=='all'&&selected!==ch;
  }
  const target=pane.querySelector('[data-xwe-mix-target]');
  if(target){
   const {start,end}=doc.selection;
   const lane=doc.channels.length===1?'Mono':selected==='all'?'L+R':selected;
   const location=start===end?`caret at frame ${start}`:`selection ${start}–${end}`;
   const label=`Target: ${lane} · ${location} · ${fmt(start/doc.sampleRate,6)} s`;
   if(target.textContent!==label)target.textContent=label;
  }
 }
 async openMixPane(){
  if(!this.doc)return;
  if(this.warnUnappliedFx('Mix Paste'))return;
  if(!await this.commitPendingSpectral('Mix Paste'))return;
  if(!this.overlay){this.open();if(!this.overlay)return}
  this.closeMixPane();
  if(!clipboard){this.setStatus('Mix Paste: copy audio first.');return}
  const pane=$('div',{class:'xwe-mix-popup',role:'dialog','aria-label':'Mix Paste – Stereo','data-xwe-mix-dialog':'true'});
  this.mixPopover=pane;
  pane.append($('h3',{},'Mix Paste · Added Audio'),$('p',{class:'xwe-small'},'7% added = 0.07× the clipboard signal. Existing audio stays at 100% unless you change it below.'));
  // Accessible confirmation of the live editor target; never an error or lock.
  pane.append($('p',{class:'xwe-small','data-xwe-mix-target':'true'}));
  const fields=$('div',{class:'xwe-mix-fields'}),values=this.mixPrefs||{existingL:100,insertL:100,existingR:100,insertR:100};
  const inputs={};
  for(const [key,label,ch] of [['insertL','Added audio L (%)','L'],['insertR','Added audio R (%)','R'],['existingL','Existing audio L (%)','L'],['existingR','Existing audio R (%)','R']]){
   const row=$('label',{class:'xwe-mix-field'},label);
   const input=$('input',{type:'number',min:0,max:400,step:1,'aria-label':label,'data-xwe-mix-channel':ch});
   input.value=String(values[key]);
   row.append(input);fields.append(row);inputs[key]=input;
  }
  const linkRow=$('label',{class:'xwe-mix-link'},'Link added L/R levels');
  const link=$('input',{type:'checkbox','aria-label':'Link added L/R levels'});
  link.checked=this.mixLinkChannels!==false;
  linkRow.prepend(link);
  link.addEventListener('change',()=>{
   if(!link.checked)return;
   const from=this.channel==='R'?'insertR':'insertL',to=from==='insertR'?'insertL':'insertR';
   inputs[to].value=inputs[from].value;
  });
  for(const [which,other] of [['insertL','insertR'],['insertR','insertL']]){
   inputs[which].addEventListener('input',()=>{if(link.checked)inputs[other].value=inputs[which].value});
  }
  pane.append(fields,linkRow);
  const actions=$('div',{class:'xwe-mix-actions'});
  actions.append(button('Cancel',()=>this.closeMixPane()),button('Mix',()=>{
   const next={};
   for(const [key,input] of Object.entries(inputs)){
    const n=Number(input.value);
    if(!Number.isFinite(n)||n<0||n>400){input.focus();this.setStatus('Mix Paste: enter percentages from 0 to 400.');return}
    next[key]=n;
   }
   this.mixPrefs=next;this.mixLinkChannels=link.checked;this.closeMixPane();
   this.runEdit('mix',{existingGainPerChannel:[next.existingL/100,next.existingR/100],insertGainPerChannel:[next.insertL/100,next.insertR/100]});
  },{class:'xwe-primary'}));
  pane.append(actions);this.dialog.append(pane);
  this.syncMixPaneTarget();
  const btn=this.dialog.querySelector('[data-xwe-mix-trigger]');
  const rect=btn?.getBoundingClientRect()||this.dialog.getBoundingClientRect(),box=pane.getBoundingClientRect();
  pane.style.left=clamp(rect.left,8,Math.max(8,innerWidth-box.width-8))+'px';
  pane.style.top=clamp(rect.bottom+5,8,Math.max(8,innerHeight-box.height-8))+'px';
  inputs.existingL?.focus({preventScroll:true});
 }

 build(){const dialog=this.dialog;dialog.replaceChildren();const head=$('header',{class:'xwe-head'}),headMain=$('div',{class:'xwe-head-main'}),title=$('div',{class:'xwe-title-with-channels'});title.append($('h2',{},'Wave Editor'));
 this.channelConvertButton=button(this.doc?.channels?.length===1?'Mono':'Stereo',()=>{
  if(this.doc?.channels.length===1)void this.runEdit('toStereo');
 },{'data-xwe-mono-stereo-toggle':'true','aria-label':this.doc?.channels?.length===1?'Convert Mono to Stereo':'Stereo source',title:'Mono: click to convert to stereo · Stereo: source already has two channels'});
 title.append(this.channelConvertButton);
 this.statusElement=$('output',{class:'xwe-status xwe-sr-only','aria-live':'polite'},this.status);
 this.progressElement=$('progress',{class:'xwe-progress',max:1});
 this.computeMessage=$('span',{class:'xwe-compute-message'},'Processing…');
 this.computeCancel=button('×',()=>{this.abort('manual');this.setStatus('Processing interrupted.')},{'aria-label':'Cancel long-running process',title:'Cancel this long-running job only',class:'xwe-compute-cancel',hidden:true});
 this.computeStrip=$('div',{class:'xwe-compute-strip','data-xwe-compute-status':'true',hidden:true});
 this.computeStrip.append(this.computeMessage,this.progressElement,this.computeCancel);
 /* Row 1 left-to-right: Title · Undo/Redo (inseparable) · Stopwatch Time & Frame Range (right-aligned) | Right dock: Play/Loop · Send */
 const undoRedoPair=$('div',{class:'xwe-undo-redo-pair',role:'group','aria-label':'Undo and Redo'});
 this.undoApplyButton=button('',()=>this.undoDocument(),{'aria-label':'Undo',title:'Undo last step in exact order: 1) open spectral brush strokes, 2) purple mask / bar changes, 3) committed audio & baked effect steps · Ctrl+Z · Right-click: set the number of undo steps (fewer = less memory)',class:'xwe-apply-undo'});
 setIconButtonContent(this.undoApplyButton,'undoFire','Undo');
 this.redoButton=button('',()=>this.runEdit('redo'),{'data-xwe-document-redo':'true','aria-label':'Redo',class:'xwe-apply-redo',title:'Redo last undone spectral stroke or committed audio step · Ctrl+Shift+Z · Right-click: set the number of undo steps (fewer = less memory)'});
 setIconButtonContent(this.redoButton,'redoGlow','Redo');
 undoRedoPair.append(this.undoApplyButton,this.redoButton);
 undoRedoPair.addEventListener('contextmenu',e=>this.undoStepsMenu(e)); // on the pair: a disabled button gets no events of its own
 const rangeGroup=this.buildRangeStrip();
 headMain.append(title,undoRedoPair,rangeGroup);
 const headActions=$('div',{class:'xwe-head-actions'});
 /* WAVE-TRANSPORT-01: Play (once) and Loop (continuous) share one right-click-switchable transport button; right-click toggles mode without moving hand. */
 this.playButton=button('',()=>this.togglePlayTransport(),{class:'xwe-btn-play','data-xwe-transport-button':'true','data-play-mode':this.playMode,'aria-label':'Play Audio','aria-pressed':'false'});
 this.playButton.addEventListener('contextmenu',e=>this.togglePlayMode(e));
 this.loopButton=this.playButton;
 this.syncPlayButtonUI();
 /* WAVE-SEND-01: Send opens a clean Mask Selection distribution popover right in the Wave Editor header (excludes Extract Timbre, which has its own DNA Extract tool). */
 this.sendButton=button('',()=>this.toggleSendPopover(),{class:'xwe-btn-send','data-xwe-send-trigger':'true','aria-label':'Send Mask Selection','aria-haspopup':'dialog','aria-expanded':'false',title:'Send the purple mask selection to rooms, sample/donor libraries, Multitrack, or Spectral Forge Carrier'});
 setIconButtonContent(this.sendButton,'send','Send');
 headActions.append(this.playButton,this.sendButton);
 head.append(headMain,headActions,this.statusElement,this.computeStrip);dialog.append(head);
 /* Row 2 left-to-right: Channels · View/Cursor/Snap · A/B & Fused WAV Download | Right dock: Preview FX (under Play) · Apply / Bake (under Loop) */
 const tool=$('div',{class:'xwe-toolbar'}),toolMain=$('div',{class:'xwe-toolbar-main'});
 this.channelModes=$('div',{class:'xwe-channel-modes',role:'group','aria-label':'Channel Selection'});
 for(const [value,label] of [['L','L'],['R','R'],['all','L+R']])this.channelModes.append(button(label,()=>this.setChannel(value),{'data-xwe-channel-mode':value,'aria-pressed':String(this.channel===value),title:value==='all'?'Edit Both Channels':`Edit Channel ${value}`}));
 if(this.doc.channels.length>1)toolMain.append(this.channelModes);
 const navGroup=$('div',{class:'xwe-tool-group xwe-tool-group-nav'});
 const snapZeroBtn=button('',()=>this.snapZero(),{class:'xwe-btn-snap-zero','data-xwe-snap-zero':'true',title:'Move the caret or both ends of the selection to the nearest zero crossing (within 5 ms): cuts, mutes and pastes then do not click · Z'});
 setIconButtonContent(snapZeroBtn,'snapZero','Snap Zero');
 const goldenGroup=$('div',{class:'xwe-golden-move-group',role:'group','aria-label':'Golden Move Mode','data-xwe-golden-move-group':'true','data-armed':String(!!this.goldenMoveArmed)});
 const goldenArmBtn=button('Golden Move',()=>this.toggleGoldenMoveFromButton(),{class:'xwe-gm-arm','data-xwe-golden-move-arm':'true','aria-pressed':String(!!this.goldenMoveArmed),title:'Arm or cancel Golden Move (or double-click the purple mask top border / bar meter)'});
 const gmMixBtn=button('Mix Paste',()=>this.setGoldenMoveMode('mix'),{class:'xwe-gm-btn','data-xwe-golden-move-mode':'mix','aria-pressed':String(this.goldenMoveMode==='mix'),title:'Golden Move: Mix Paste — cuts the selection and mixes it into the target position'});
 const gmInsLBtn=button('',()=>this.setGoldenMoveMode('insert-left'),{class:'xwe-gm-btn','data-xwe-golden-move-mode':'insert-left','aria-pressed':String(this.goldenMoveMode==='insert-left'),'aria-label':'Insert at left mask edge',title:'Golden Move: ↓ Insert — moves the selection and inserts it at the pulsing LEFT border of the golden mask'});
 setIconButtonContent(gmInsLBtn,'goldenInsertLeft','Insert');
 const gmInsRBtn=button('',()=>this.setGoldenMoveMode('insert-right'),{class:'xwe-gm-btn','data-xwe-golden-move-mode':'insert-right','aria-pressed':String(this.goldenMoveMode==='insert-right'),'aria-label':'Insert at right mask edge',title:'Golden Move: Insert ↓ — moves the selection and inserts it at the pulsing RIGHT border of the golden mask'});
 setIconButtonContent(gmInsRBtn,'goldenInsertRight','Insert',true);
 goldenGroup.append(goldenArmBtn,gmMixBtn,gmInsLBtn,gmInsRBtn);
 this.goldenMoveGroup=goldenGroup;
 const viewGroup=$('div',{class:'xwe-view-group',role:'group','aria-label':'Waveform view','data-xwe-view-group':'true'});
 /* WAVE-SPEC: icon buttons (a waveform / a little spectrogram with overtone lines) + profile select; the palette shows as a strip inside the select */
 const waveViewBtn=iconButton('viewWave',()=>this.setViewMode('wave'),{class:'xwe-view-btn','data-xwe-view-mode':'wave','aria-pressed':String(viewPrefs.mode==='wave'),'aria-label':'Wave view',title:'Wave view: amplitude over time'});
 const specViewBtn=iconButton('viewSpectrum',()=>this.setViewMode('spectral'),{class:'xwe-view-btn','data-xwe-view-mode':'spectral','aria-pressed':String(viewPrefs.mode==='spectral'),'aria-label':'Spectrum view',title:'Spectrum view (spectrogram): frequency over time on a log scale (30 Hz – 20 kHz), brightness = level. Overtones show as horizontal lines, noise as haze, attacks as vertical streaks.'});
 this.viewProfileSelect=$('select',{class:'xwe-view-profile','aria-label':'Colour profile','data-xwe-view-profile':'true',onchange:()=>this.setViewProfile(this.viewProfileSelect.value)});
 viewGroup.append(waveViewBtn,specViewBtn,this.viewProfileSelect);
 this.viewGroup=viewGroup;this.syncViewUI();
 navGroup.append(this.buildBlueViewControls(),button('← Start',()=>this.setCursor(this.doc.selection.start),{title:'Cursor ← Start'}),button('End →',()=>this.setCursor(this.doc.selection.end),{title:'Cursor → End'}),iconButton('zoomSelection',()=>{if(this.doc.selection.start===this.doc.selection.end){this.setStatus('Select an audio range before zooming.');return}this.setEditorViewport(this.doc.selection.start,this.doc.selection.end)},{class:'xwe-btn-zoom-sel','aria-label':'Zoom to Selection',title:'Zoom to Selection: fit the purple mask into the view'}),iconButton('fullView',()=>this.setEditorViewport(0,this.doc.frames),{class:'xwe-btn-full-view','aria-label':'Full View',title:'Full View: show the whole waveform'}),snapZeroBtn,goldenGroup);
 toolMain.append(navGroup);
 const utilGroup=$('div',{class:'xwe-tool-group xwe-tool-group-util'});
 const abOrig=button('A · Original',()=>this.preview('original'),{class:'xwe-btn-ab',title:'Audition the unmodified original audio as loaded (before all spectral & audio edits)'});
 this.previewTargetButton=button('B · Project',()=>this.preview('document'),{class:'xwe-btn-ab',title:'Audition the current project audio including any live open spectral paint strokes'});
 const exportGroup=$('div',{class:'xwe-export-group',role:'group','aria-label':'Download Audio (WAV / FLAC)','data-xwe-export-group':'true'});
 this.formatSelect=$('select',{'aria-label':'Export Format',class:'xwe-format-select','data-xwe-export-format':'true'});
 this.formatSelect.append(
  $('option',{value:'float32'},'WAV 32f'),
  $('option',{value:'pcm24'},'WAV 24'),
  $('option',{value:'pcm16'},'WAV 16'),
  $('option',{value:'flac24'},'FLAC 24'),
  $('option',{value:'flac16'},'FLAC 16')
 );
 this.formatSelect.value=viewPrefs.exportFormat||'float32';
 this.formatSelect.title='Export format: lossless WAV (32-bit float, 24-bit PCM, 16-bit PCM with TPDF dither) or lossless FLAC (24-bit / 16-bit)';
 this.formatSelect.addEventListener('change',()=>{viewPrefs.exportFormat=this.formatSelect.value;saveViewPrefs();this.syncExportUI()});
 this.exportScopeSelect=$('select',{'aria-label':'Export Scope',class:'xwe-scope-select','data-xwe-export-scope':'true'});
 this.exportScopeSelect.append($('option',{value:'full'},'Full'),$('option',{value:'crop'},'Crop'));
 this.exportScopeSelect.value=viewPrefs.exportScope||'full';
 this.exportScopeSelect.addEventListener('change',()=>{viewPrefs.exportScope=this.exportScopeSelect.value;saveViewPrefs();this.syncExportUI()});
 const wavExport=button('',()=>void this.downloadWav(),{class:'xwe-btn-export','data-xwe-export-btn':'true','aria-label':'Download Audio',title:'Download edited audio as WAV or FLAC'});
 this.exportButton=wavExport;
 exportGroup.append(this.formatSelect,this.exportScopeSelect,wavExport);
 this.syncExportUI();
 utilGroup.append(abOrig,this.previewTargetButton,exportGroup);
 /* WAVE-SPEC-04: view switch + A/B/WAV are ONE unit at the right end: wide editor = same row as the navigation; narrow = both move together into the next row, right-aligned */
 const endGroup=$('div',{class:'xwe-toolbar-end','data-xwe-toolbar-end':'true'});endGroup.append(viewGroup,utilGroup);
 toolMain.append(endGroup);
 /* One line: the end group sits at the right end. Wrapped: it starts at the LEFT edge under the channel buttons and reaches the right edge of
    Golden Move — view switch left, A/B/WAV exactly under Golden Move … Insert ↓ (Golden Move at least as wide as A/B/WAV). */
 this.toolbarObserver?.disconnect();
 const markWrap=()=>{
  endGroup.style.width='';goldenGroup.style.minWidth='';
  const wrapped=endGroup.offsetTop>navGroup.offsetTop+4;
  if(endGroup.dataset.wrapped!==String(wrapped))endGroup.dataset.wrapped=String(wrapped);
  if(!wrapped)return;
  const uw=Math.ceil(utilGroup.getBoundingClientRect().width);if(uw>goldenGroup.getBoundingClientRect().width)goldenGroup.style.minWidth=uw+'px';
  const span=Math.round(goldenGroup.getBoundingClientRect().right-endGroup.getBoundingClientRect().left);if(span>endGroup.scrollWidth)endGroup.style.width=span+'px';
 };
 if(root.ResizeObserver){this.toolbarObserver=new ResizeObserver(markWrap);this.toolbarObserver.observe(toolMain)}root.requestAnimationFrame?.(markWrap);
 const fxActions=$('div',{class:'xwe-fx-actions'});
 this.previewButton=button('▶ Preview FX',()=>this.preview('chain'),{class:'xwe-btn-preview',title:'Non-destructive audition of the Offline Effect Chain across the purple selection mask (does not modify audio)'});
 this.applyButton=button('Apply / Bake',()=>this.applyChain(),{class:'xwe-primary xwe-btn-apply',title:'Bake the Offline Effect Chain permanently across the purple selection mask into the project audio (one undoable step)'});
 fxActions.append(this.previewButton,this.applyButton);
 tool.append(toolMain,fxActions);dialog.append(tool);
 /* SPECTRAL-PAINT: tools in the Loop Mask header slot, parameters between Taktometer and editor */
 this.paint??=root.__XenSpectralPaint?.create(this)||null;this.paint?.mount();

 const body=$('div',{class:'xwe-body'}),edits=$('div',{class:'xwe-panel','data-xwe-edit-panel':'true'});edits.append($('h3',{},'Edit Audio'));const grid=$('div',{class:'xwe-edit-grid'});for(const key of ['copy','cut','insert','overwrite','mix','delete','trim','split','silence','reverse','invert','normalize','dcRemove'])grid.append(chromaticButton(key,this.operationLabel(key),()=>key==='mix'?this.openMixPane():this.runEdit(key),key==='mix'?{'data-xwe-mix-trigger':'true'}:{}));grid.append(chromaticButton('envelope','Envelope',()=>this.openVolumeEnvelope(),{title:'Draw a gain envelope with the original XenSonar Morph/Paint tool.'}));grid.append(chromaticButton('mix','Extract Structure',()=>this.openStructurePanel(),{'data-xwe-structure-trigger':'true',title:'Extract Structure & Cross-Breed: transfer rhythm, slices, harmony, or psychedelic halo from the copied clipboard passage onto the current selection.'}));edits.append(grid);edits.append(this.buildStructureTransfer());
 edits.append($('div',{class:'xwe-subhead'},'Level & Silence'));
 this.gainInput=this.field(edits,'Gain dB','number',0,{step:.5,min:-96,max:36});edits.append(chromaticButton('gain','Apply Gain',()=>this.runEdit('gain')));this.silenceInput=this.field(edits,'Silence duration (seconds)','number',1,{step:.1,min:.001,max:3600});edits.append(chromaticButton('insertSilence','Insert Silence',()=>this.runEdit('insertSilence')));
 this.lufsInput=this.field(edits,'Loudness target (LUFS)','number',this.lufsInput?.value||-14,{step:.5,min:-70,max:-5,title:'Programme loudness target after ITU-R BS.1770 / EBU R128. Typical: -14 streaming, -16 podcasts, -23 broadcast (EBU R128). The true peak is kept at or below -1 dBTP.','data-xwe-lufs-target':'true'});{const b=chromaticButton('normalize','Normalize Loudness',()=>this.normalizeLoudness(),{title:'Measure the selection (or the whole file when nothing is selected) and bring it to the loudness target with one gain step. Undo works as for every edit.'});b.setAttribute('data-xwe-chromatic-action','loudness');edits.append(b)}
 /* WAVE-REPAIR-01: peak target, fades with curves, silence tools, channels, restoration */
 this.peakInput=this.field(edits,'Peak target (dBFS)','number',this.peakInput?.value||-1,{step:.1,min:-60,max:0,'data-xwe-peak-target':'true',title:'Target of "Normalize Peak" (the loudest sample of the selection lands exactly here).'});
 edits.append($('div',{class:'xwe-subhead'},'Fades'));
 this.fadeCurve=$('select',{'aria-label':'Fade curve','data-xwe-fade-curve':'true'});for(const [v,l] of [['linear','Linear'],['equalPower','Equal power (crossfade-safe)'],['sCurve','S-curve (smooth)'],['exponential','Exponential (slow start / fast end)'],['logarithmic','Logarithmic (fast start)']])this.fadeCurve.append($('option',{value:v},l));
 {const row=$('label',{class:'xwe-field'},'Curve');row.append(this.fadeCurve);edits.append(row)}
 {const g=$('div',{class:'xwe-edit-grid'});for(const key of ['fadeIn','fadeOut']){const b=chromaticButton('envelope',this.operationLabel(key),()=>this.runEdit(key),{title:key==='fadeIn'?'Fade the selection in from silence with the chosen curve.':'Fade the selection out to silence with the chosen curve.'});b.setAttribute('data-xwe-chromatic-action',key);g.append(b)}edits.append(g)}
 edits.append($('div',{class:'xwe-subhead'},'Silence Tools'));
 this.silenceThreshold=this.field(edits,'Silence below (dBFS)','number',this.silenceThreshold?.value||-50,{step:1,min:-120,max:-6,'data-xwe-silence-threshold':'true'});
 this.silenceMinMs=this.field(edits,'Shortest gap to strip (ms)','number',this.silenceMinMs?.value||400,{step:10,min:5,max:60000,'data-xwe-silence-min':'true'});
 {const g=$('div',{class:'xwe-edit-grid'});
  const t=chromaticButton('trim',this.operationLabel('trimSilence'),()=>this.runEdit('trimSilence'),{title:'Cut the silence before the first and after the last sound (selection, or the whole file with no selection). 20 ms stay. One undo step.'});t.setAttribute('data-xwe-chromatic-action','trimSilence');
  const st=chromaticButton('delete',this.operationLabel('stripSilence'),()=>this.runEdit('stripSilence'),{title:'Remove every silent gap longer than the shortest gap (selection, or the whole file): pauses, breaths between takes, dead air. 20 ms stay on both sides, 3 ms fades at the joins. One undo step.'});st.setAttribute('data-xwe-chromatic-action','stripSilence');
  g.append(t,st);edits.append(g)}
 edits.append($('div',{class:'xwe-subhead'},'Channels'));
 {const g=$('div',{class:'xwe-edit-grid'});for(const key of ['swapChannels','toMono','toStereo']){const b=chromaticButton('invert',this.operationLabel(key),()=>this.runEdit(key));b.setAttribute('data-xwe-chromatic-action',key);g.append(b)}edits.append(g)}
 edits.append($('div',{class:'xwe-subhead'},'Restoration & Repair'));
 {const g=$('div',{class:'xwe-edit-grid','data-xwe-repair-grid':'true'});
  for(const [type,label,tip] of [['declick','De-Click','Clicks, pops, vinyl crackle'],['declip','De-Clip','Rebuild clipped peaks'],['denoise','Noise Reduction','Hiss, fan, room noise'],['dehum','De-Hum','50 / 60 Hz hum and buzz'],['deess','De-Esser','Sharp S sounds']]){const b=chromaticButton('dcRemove',label,()=>{this.addNode(type)},{title:tip+' · adds the effect to the Offline Effect Chain on the selection; Preview FX, then Apply / Bake.'});b.setAttribute('data-xwe-chromatic-action','repair-'+type);g.append(b)}
  const learn=chromaticButton('analyze','Learn Noise Profile',()=>this.learnNoiseProfile(),{title:'Select a moment that is only noise (no voice, no music), then press: Noise Reduction will remove exactly this noise.','data-xwe-learn-noise':'true'});learn.setAttribute('data-xwe-chromatic-action','learnNoise');g.append(learn);
  edits.append(g)}
 edits.append(this.buildDetailRepair());
 this.noiseNotice=$('p',{class:'xwe-small','data-xwe-noise-notice':'true','aria-live':'polite'},this.noiseProfile?'Noise profile learned ('+fmt(this.noiseProfile.frames/this.noiseProfile.sampleRate,2)+' s).':'');edits.append(this.noiseNotice);
 edits.append($('div',{class:'xwe-subhead'},'Pitch & Time'));
 this.pitchInput=this.field(edits,'Pitch (ratio or cents)','text',this.pitchInput?.value||'0',{'data-xwe-pitch':'true',title:'Retune the selection (or the whole file) without changing its length. A frequency ratio (3/2, 7:4, 81/80) or cents (50, -1200, 386.3). Between ¼ and 4.'});
 this.timeInput=this.field(edits,'Length × (factor or ratio)','text',this.timeInput?.value||'1',{'data-xwe-time':'true',title:'Make the selection (or the whole file) longer or shorter without changing its pitch. 2 = twice as long, 0.5 = half, 3/2 = one and a half. XS Hybrid: between ⅛ and 8; Granular: between ¼ and 4.'});
 {const row=$('label',{class:'xwe-field'},'Pitch / Time engine');const prev=this.pitchEngine?.value||'xs';this.pitchEngine=$('select',{'aria-label':'Pitch / Time engine','data-xwe-pitch-engine':'true',title:'XS Hybrid (XS-2): 4-band multi-resolution STN (tonal + noise + transient) phase vocoder, sample-accurate attacks, stereo IPD preserved. Length ⅛–8, pitch ¼–4. Granular: classic engine (¼–4).'});
 this.pitchEngine.append($('option',{value:'xs'},'XS-2 Hybrid (STN + attacks)'),$('option',{value:'granular'},'Granular (classic)'));this.pitchEngine.value=prev;row.append(this.pitchEngine);edits.append(row)}
 {const row=$('label',{class:'xwe-check',title:'Preserve vocal & instrument formants when shifting pitch (XS-2 Hybrid only): prevents chipmunk / monster timbre.'});const prev=!!this.pitchFormant?.checked;this.pitchFormant=$('input',{type:'checkbox','data-xwe-pitch-formant':'true'});this.pitchFormant.checked=prev;row.append(this.pitchFormant,' Formant Lock (preserve timbre)');edits.append(row)}
 this.pitchButton=chromaticButton('reverse','Apply Pitch / Time',()=>this.pitchTime(),{title:'Render with the chosen engine (XS-2 Hybrid by default; Granular = classic engine). One undoable edit.'});this.pitchButton.setAttribute('data-xwe-chromatic-action','pitchtime');edits.append(this.pitchButton);
 /* KEY-GRID-01/02/03: Live Room Harmony Grid now lives directly in the Spectral Tools row & top context bar under the Wave (015d-xen-wave-spaint-w01.js) */
 this.pitchNotice=$('p',{class:'xwe-small','data-xwe-pitch-notice':'true','aria-live':'polite'},'');edits.append(this.pitchNotice);
 edits.append($('div',{class:'xwe-subhead'},'Analysis'));
 edits.append(chromaticButton('analyze','Analyze Selection',()=>this.analyze()));this.analysisElement=$('div',{class:'xwe-analysis xwe-hidden'});edits.append(this.analysisElement);
 this.tonalButton=chromaticButton('analyze','Analyse Tempo · Root · Scale',()=>this.analyseTonal(),{'data-xwe-tonal-analysis':'true',title:'Tempo (BPM), root in Hz, tuning system (12-EDO, 19-EDO, just, Bohlen–Pierce …) and scale of the purple selection, each with an accuracy estimate. With no selection (caret only) the whole file; at most the first 2 minutes. Reads only: nothing is changed.'});this.tonalButton.setAttribute('data-xwe-chromatic-action','tonal-analysis');edits.append(this.tonalButton);this.tonalElement=$('div',{class:'xwe-tonal xwe-hidden','data-xwe-tonal-result':'true','aria-live':'polite'});edits.append(this.tonalElement);
 const shortcutHint=$('div',{class:'xwe-shortcuts-hint'});
 shortcutHint.innerHTML='<span><kbd>Click</kbd> Caret</span><span><kbd>Drag</kbd> Select</span><span><kbd>Ctrl+C/X/V</kbd> Edit</span><span><kbd>Z</kbd> Snap Zero</span><span><kbd>Enter</kbd> Play / Loop</span><span><kbd>Space</kbd> Hold: Lane Lock</span>';
 edits.append(shortcutHint);body.append(edits);
 const fx=$('div',{class:'xwe-panel xwe-fx-layout','data-xwe-fx-focus':this.fxFocus});this.fxLayout=fx;
 const fxHeader=$('div',{class:'xwe-fx-header','data-xwe-fx-header':'true'});
 fxHeader.append($('h3',{},'Offline Effect Chain'));
 // W21: native per-effect Morph button is the sole focus control.
 this.morphFocusButton=null;
 fx.append(fxHeader);
 const fxControls=$('div',{class:'xwe-fx-controls'});const add=$('div',{class:'xwe-toolbar xwe-fx-add-bar',style:'padding:0 0 9px;border:0'});this.fxSelect=$('select',{'aria-label':'Add effect'});for(const effect of selectableEffects())this.fxSelect.append($('option',{value:effect.type},displayEffect(effect)));add.append(this.fxSelect,button('+ Effect',()=>this.addNode(this.fxSelect.value),{class:'xwe-btn-add-fx'}),button('Live-Room EQ · Offline',()=>this.addOfflineEQ(),{class:'xwe-btn-eq','aria-label':'Live-Room EQ · Offline',title:'Process offline PCM with the existing Live-Room EQ'}));if(root.__XenDesktop?.wavePlugin)add.append(button('+ VST3 / LV2 / AU',()=>this.addVstPlugin(),{class:'xwe-btn-eq xwe-btn-vst','data-xwe-add-vst':'true','aria-label':'Add native VST3 / LV2 / AU plug-in',title:'Add a native VST3, LV2 or AudioUnit effect plug-in to the Offline Effect Chain (also works with Spectral FX-Brush)'}));this.bypassInput=$('input',{type:'checkbox',onchange:()=>{this.bypass=this.bypassInput.checked;this.invalidate()}});const bypass=$('label',{class:'xwe-bypass-toggle'},'Bypass Chain ');bypass.append(this.bypassInput);add.append(bypass);fxControls.append(add);this.chainElement=$('div',{class:'xwe-chain'});fxControls.append(this.chainElement);this.parametersElement=$('div',{class:'xwe-parameters'});fxControls.append(this.parametersElement);const laneHead=$('div',{class:'xwe-lane-head'});this.laneHead=laneHead;
 this.laneSelect=$('select',{'aria-label':'Automation Parameter',onchange:()=>{this.activeParam=this.laneSelect.value;this.modGestureBase=null;this.syncParamLaneHighlights();this.syncModStrip();this.requestMorphRefresh()}});
 this.interpolation=$('select',{'aria-label':'Interpolation',onchange:()=>{const lane=this.activeLane();if(lane){lane.interpolation=this.interpolation.value;this.invalidate();this.requestMorphRefresh()}}});
 this.interpolation.append($('option',{value:'linear'},'Linear'),$('option',{value:'hold'},'Steps'));
 this.modStripOpen=true;
 this.modGestureBase=null;
 this.modToggleBtn=button('Parameter Mod',()=>this.toggleModStrip(),{class:'xwe-mod-toggle','data-xwe-mod-toggle':'true','aria-pressed':'true',title:'Modulate the selected effect parameter from Audio Envelope, Spectral Brightness, Synced LFO, or the SpectralForge Carrier contour'});
 laneHead.append(this.laneSelect,this.interpolation,
  button('Copy Curve',()=>{laneClipboard=this.activeLane()?JSON.parse(JSON.stringify(this.activeLane())):null;this.setStatus('Automation curve copied.')}),
  button('Paste Curve',()=>this.lanePaste()),
  this.modToggleBtn);
 this.modStrip=this.buildModStrip();
 this.morphArea=$('div',{class:'xwe-morph-area','data-xwe-morph-area':'true'});this.morphArea.append(laneHead,this.modStrip);
 this.morphArea.addEventListener('click',event=>{
  if(this.fxFocus==='morph'||event.target.closest('button,input,select,textarea,.xwe-morph-mount,.xwe-offline-eq-host'))return;
  this.setFxFocus('morph');
 });
 this.nativeMorphHost=$('div',{class:'xwe-morph-mount','data-xwe-morph-host':'true'});
 this.nativeMorphHost.addEventListener('click',event=>{
  const target=event.target;
  if(target?.nodeType===1&&target.matches?.('div.font-semibold.text-pink-100')&&/· Morph\s*$/.test(target.textContent||''))this.setFxFocus('morph');
 });
 this.morphArea.append(this.nativeMorphHost);
 this.offlineEQHost=$('div',{class:'xwe-offline-eq-host','data-xwe-offline-eq-host':'true'});
 this.morphArea.append(this.offlineEQHost);
 this.curveHint=$('div',{class:'xwe-hint xwe-small'},'XenSonar Morph tools directly control the selected effect parameter.');
 this.morphArea.append(this.curveHint);fxControls.append(this.morphArea);fx.append(fxControls);

 this.scratchRoot=$('section',{class:'xwe-scratchpad','data-xwe-scratchpad':'true','data-active':String(this.activeWorkspace==='scratch'),'data-has-audio':String(!!this.scratchContext)});
 const scratchHeader=$('div',{class:'xwe-scratch-head'});
 this.scratchFocusButton=button('Audio Scratchpad',()=>{
  if(this.scratchContext&&this.activeWorkspace!=='scratch')this.changeWorkspace('scratch');
  this.setFxFocus('scratch');
 },{'aria-label':'Audio Scratchpad','aria-pressed':String(this.fxFocus==='scratch'),class:'xwe-fx-focus-button xwe-scratch-focus-button',title:'Expand the Audio Scratchpad and fold Frequency Morph'});
 scratchHeader.append(this.scratchFocusButton);
 this.scratchModeLabel=$('span',{class:'xwe-scratch-active'},'Editing: '+(this.activeWorkspace==='scratch'?'Scratchpad':'Project'));
 this.scratchInfo=$('span',{class:'xwe-scratch-info'},'Empty');
 scratchHeader.prepend(this.scratchModeLabel,this.scratchInfo);
 const scratchWorkspace=$('div',{class:'xwe-scratch-workspace'});
 const scratchActions=$('div',{class:'xwe-scratch-actions'});
 this.scratchFromStampBtn=button('Stamp → Pad',()=>this.paint?.sendStampToScratchpad?.(),{class:'xwe-scratch-stamp-btn','data-xwe-scratch-from-stamp':'true','aria-label':'Load unwarped Stamp motif into Scratchpad',title:'Load the active Stamp motif (unwarped) into the Audio Scratchpad to soft-erase edges, morph, paint, or apply FX'});
 this.scratchToStampBtn=button('Pad → Stamp',()=>void this.paint?.captureStampFromScratchpad?.(),{class:'xwe-scratch-stamp-btn xwe-scratch-stamp-out','data-xwe-scratch-to-stamp':'true','aria-label':'Use edited Scratchpad audio as Stamp motif',title:'Bake Scratchpad edits and load back as the active Stamp motif (keeps persistent Perspective warp separate & active)'});
 scratchActions.append(
  this.scratchFromStampBtn,
  this.scratchToStampBtn,
  button('Copy',()=>this.copyFromScratchpad(),{'aria-label':'Copy',title:'Copy selected scratch audio; select entire pad when no range exists'}),
  button('Paste',()=>void this.pasteToScratchpad(),{'aria-label':'Paste',title:'Paste shared clipboard into scratch (preserves Stereo/Mono; replaces Stamp or entire pad when no sub-range is selected)'}),
  button('Reverse',()=>this.scratchAction('reverse'),{'aria-label':'Reverse',title:'Reverse audio · selected range, or entire pad'}),
  button('Fade In',()=>this.scratchAction('fadeIn'),{'aria-label':'Fade In',title:'Fade from silence · selected range, or entire pad'}),
  button('Fade Out',()=>this.scratchAction('fadeOut'),{'aria-label':'Fade Out',title:'Fade to silence · selected range, or entire pad'})
 );
 this.scratchCanvas=$('canvas',{width:480,height:220,'aria-label':'Scratchpad waveform & spectral canvas · use any Spectral Paint tool, left-click to select, right-click for editing and effects','data-xwe-scratch-wave':'true'});
 canvasOwners.set(this.scratchCanvas,this);
 this.paint?.bindScratchCanvas?.(this.scratchCanvas);
 this.scratchCanvas.addEventListener('pointerdown',e=>this.beginScratchPointer(e),true);
 this.scratchCanvas.addEventListener('contextmenu',e=>this.contextMenu(e));
 this.scratchCanvas.addEventListener('pointermove',e=>this.onScratchPointerMove(e));
 this.scratchResizeObserver?.disconnect();
 this.scratchResizeObserver=null;
 if(root.ResizeObserver){
  const scheduleScratchResize=()=>{
   if(this.scratchResizeFrame)return;
   this.scratchResizeFrame=root.requestAnimationFrame?.(()=>{this.scratchResizeFrame=0;if(this.syncScratchCanvasSize())this.drawScratchpad()})||0;
  };
  this.scratchResizeObserver=new ResizeObserver(scheduleScratchResize);
  this.scratchResizeObserver.observe(this.scratchCanvas);
 }
 scratchWorkspace.append(scratchActions,this.scratchCanvas);
 this.syncScratchStampUI();
 fxHeader.append(scratchHeader);
 this.scratchRoot.append(scratchWorkspace);
 fx.append(this.scratchRoot);
 this.tailSelect=$('select',{'aria-label':'Effect Tail',onchange:()=>this.invalidate()});for(const [v,l] of [['extend','Tail · Overlay and extend project if needed (default)'],['overlay','Tail · Overlay existing project, truncate at its end'],['truncate','Tail · Truncate at selection end (intentional)']])this.tailSelect.append($('option',{value:v},l));const tail=$('div',{class:'xwe-field'});tail.append($('label',{},'Delay / Reverb'),this.tailSelect);this.tailSelect.style.maxWidth='260px';fx.append(tail);const presets=$('div',{class:'xwe-toolbar',style:'padding:8px 0;border:0'});presets.append(button('Save Chain',()=>this.savePreset()),button('Load Chain',()=>this.loadPreset()));this.presetInput=$('input',{type:'file',accept:'.json,application/json',class:'xwe-hidden',onchange:e=>this.readPreset(e.target.files[0])});presets.append(this.presetInput,button('Save Project',()=>this.saveProject()),button('Load Project',()=>this.projectInput.click()));this.projectInput=$('input',{type:'file',accept:'.xwe,application/x-xensonar-wave-project',class:'xwe-hidden',onchange:e=>this.readProject(e.target.files[0])});presets.append(this.projectInput);/* SEND-MT-01: the former bottom-right “Send Full Track to Multitrack” button lives in the top Send menu now (Send to Multitrack · Mask | Full Track). */
  this.roundTripButton=button('✓ Apply & Return to Multitrack',()=>this.applyAndReturnToMultitrack(),{class:'xwe-primary','data-xwe-apply-return':'true',title:'Bake pending FX, then replace ONLY the selected originating Multitrack clip at the same start position.'});
  const handoffActions=$('div',{class:'xwe-roundtrip-actions',style:'display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;padding:6px 0'});
  this.roundTripLabel=$('span',{class:'xwe-roundtrip-label','data-xwe-roundtrip-label':'true',style:'margin-right:auto;align-self:center;font-size:12px;opacity:.85'});handoffActions.append(this.roundTripLabel,this.roundTripButton);fx.style.position='relative';fx.append(presets,handoffActions);this.refreshRoundTripButton();body.append(fx);dialog.append(body);
}
 field(parent,label,type,value,attrs={}){const row=$('label',{class:'xwe-field'},label),input=$('input',{type,'aria-label':label,...attrs});if(type==='checkbox')input.checked=value;else input.value=value;row.append(input);parent.append(row);return input}
 refresh(rebuild=true,redrawScratch=true){if(!this.overlay)return;if(redrawScratch)this.drawScratchpad();
  if(this.channelConvertButton){const mono=this.doc?.channels?.length===1;this.channelConvertButton.textContent=mono?'Mono':'Stereo';this.channelConvertButton.disabled=!mono;this.channelConvertButton.setAttribute('aria-label',mono?'Convert Mono to Stereo':'Stereo source');this.channelConvertButton.title=mono?'Click to convert Mono to Stereo (copy channel; preserve amplitude; Undo supported)':'Already stereo (two original or edited channels)';}
 this.channelModes?.querySelectorAll('[data-xwe-channel-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweChannelMode===this.channel)));if(this.undoApplyButton)this.undoApplyButton.disabled=!this.canUndoDocument();if(this.redoButton)this.redoButton.disabled=!(this.paint?.redoStack?.length||this.doc?.history?.future?.length);this.syncRangeInputs(false);if(rebuild){this.drawChain();this.drawParameters();this.requestMorphRefresh()}this.syncMixPaneTarget();this.syncStructureClipboard?.();this.syncSendPopover();this.syncExportUI?.();this.setStatus(this.status);this.scheduleFxLayout();this.paint?.requestDraw?.()}
 applySelection(){
  this.syncFxTargetsToSelection();
  const selection=this.doc.selection;
  if(selection.start===selection.end){this.options.onViewChange?.();return}
  if(this.activeWorkspace==='scratch'){this.drawScratchpad();return}
  const update={fineLoopRange:{startSec:selection.start/this.doc.sampleRate,durationSec:(selection.end-selection.start)/this.doc.sampleRate},detailViewport:{startSec:this.doc.viewport.start/this.doc.sampleRate,durationSec:(this.doc.viewport.end-this.doc.viewport.start)/this.doc.sampleRate}};
  // Only a real range may update the pre-existing donor selection.
  this.pendingOutgoingRange={...update.fineLoopRange};
  this.options.onSelection?.(update);
  if(this.selectionGestureActive){
   const node=this.currentNode();
   if(node&&node.type!=='liveRoomEQ'&&this.curveHint)this.curveHint.textContent=`Target: ${fmt(node.targetRange.start/this.doc.sampleRate)}–${fmt(node.targetRange.end/this.doc.sampleRate)} s · ${node.channels==='all'?'L/R linked':node.channels} · Drag points; double-click to delete. Untouched automation uses the constant value.`;
  }else this.drawParameters();
  this.options.onViewChange?.();
 }


 // W30: pure blue-viewport navigation. Never edits purple selection, FX range or PCM.
 navigatorOwner(){return this.activeWorkspace==='scratch'&&this.projectContext?this.projectContext:this}
 navigatorDocument(){return this.navigatorOwner()?.doc||null}
 navigateView(start,end){
  const owner=this.navigatorOwner(),doc=owner?.doc;
  if(!doc)return false;
  const next=core().setViewport(doc,start,end);
  if(next===doc)return false;
  owner.doc=next;
  const v=next.viewport,sr=next.sampleRate,viewport={startSec:v.start/sr,durationSec:(v.end-v.start)/sr};
  this.incomingViewport={...viewport};
  if(this.options.selection?.fineLoopRange)this.options.onSelection?.({...this.options.selection,detailViewport:viewport});
  this.options.onViewChange?.();
  this.refresh(false);
  return true;
 }
 zoomBlueViewport(direction){
  const doc=this.navigatorDocument();if(!doc||doc.frames<=1)return false;
  const {start,end}=doc.viewport,span=end-start,minimum=Math.min(doc.frames,Math.max(2,Math.round(doc.sampleRate*.002)));
  const nextSpan=Math.max(minimum,Math.min(doc.frames,Math.round(span*(direction>0?.8:1.25))));
  if(nextSpan===span)return false;
  const center=(start+end)/2;
  const nextStart=clamp(Math.round(center-nextSpan/2),0,doc.frames-nextSpan);
  return this.navigateView(nextStart,nextStart+nextSpan);
 }
 panBlueViewport(direction,fraction=.012){
  const doc=this.navigatorDocument();if(!doc||doc.frames<=1)return false;
  const {start,end}=doc.viewport,span=end-start;
  const frames=Math.max(1,Math.round(span*fraction));
  const nextStart=clamp(start+(direction<0?-frames:frames),0,doc.frames-span);
  return this.navigateView(nextStart,nextStart+span);
 }
 stopBluePan(){
  if(this.bluePanFrame!=null){root.cancelAnimationFrame(this.bluePanFrame);this.bluePanFrame=null}
  this.bluePanHeld=null;
  this.dialog?.querySelectorAll('[data-xwe-nav-held]').forEach(b=>delete b.dataset.xweNavHeld);
 }
 startBluePan(direction,control,event){
  if(event.button!==0)return;
  event.preventDefault();this.stopBluePan();
  const doc=this.navigatorDocument();if(!doc||!doc.frames)return;
  this.panBlueViewport(direction,.012);
  this.bluePanHeld={direction,control,pointerId:event.pointerId,last:0,lastCommit:0,elapsed:0,remainder:0,initial:true};
  control.dataset.xweNavHeld='true';
  try{control.setPointerCapture(event.pointerId)}catch{}
  const tick=(now)=>{
   const state=this.bluePanHeld;if(!state||state.control!==control)return;
   if(!state.last){state.last=now;this.bluePanFrame=root.requestAnimationFrame(tick);return}
   const dt=Math.max(0,Math.min(.05,(now-state.last)/1000));state.last=now;state.elapsed+=dt;
   // Very slow start; acceleration is capped at 0.28 viewport widths/second.
   const ramp=Math.min(1,state.elapsed/1.8),speed=.065+.215*ramp*ramp*(3-2*ramp);
   const active=this.navigatorDocument();if(!active)return this.stopBluePan();
   state.remainder+=(active.viewport.end-active.viewport.start)*speed*dt;
   const delta=Math.floor(state.remainder);
   if(delta>0&&now-state.lastCommit>=36){state.lastCommit=now;state.remainder-=delta;const start=active.viewport.start+(direction<0?-delta:delta);this.navigateView(start,start+active.viewport.end-active.viewport.start)}
   this.bluePanFrame=root.requestAnimationFrame(tick);
  };
  this.bluePanFrame=root.requestAnimationFrame(tick);
 }
 buildBlueViewControls(){
  const group=$('div',{class:'xwe-view-controls',role:'group','aria-label':'Blue overview viewport · fine zoom and movement','data-xwe-view-controls':'true'});
  const icon=(kind)=>{
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
   svg.innerHTML=kind.startsWith('zoom')?'<circle cx="10" cy="10" r="6"/><path d="m14.5 14.5 6 6"/>'+(kind==='zoom-in'?'<path d="M10 7v6M7 10h6"/>':'<path d="M7 10h6"/>'):(kind==='pan-left'?'<path d="m15 5-8 7 8 7"/>':'<path d="m9 5 8 7-8 7"/>');
   return svg;
  };
  for(const [kind,label,callback] of [
   ['zoom-in','Zoom in blue viewport · magnifier +',()=>this.zoomBlueViewport(1)],
   ['zoom-out','Zoom out blue viewport · magnifier −',()=>this.zoomBlueViewport(-1)],
   ['pan-left','Move blue viewport left · hold for gentle acceleration',()=>this.panBlueViewport(-1)],
   ['pan-right','Move blue viewport right · hold for gentle acceleration',()=>this.panBlueViewport(1)]
  ]){
   const control=button('',()=>{if(kind.startsWith('zoom'))callback();else if(!control.__navPointerClick)callback();control.__navPointerClick=false},{type:'button',class:'xwe-view-control','data-xwe-view':kind,'aria-label':label,title:label});
   control.append(icon(kind));
   if(kind.startsWith('pan')){
    control.addEventListener('pointerdown',event=>{if(event.button!==0)return;control.__navPointerClick=true;this.startBluePan(kind==='pan-left'?-1:1,control,event)});
    const release=event=>{if(this.bluePanHeld?.pointerId===event.pointerId)this.stopBluePan()};
    control.addEventListener('pointerup',release);control.addEventListener('pointercancel',release);control.addEventListener('lostpointercapture',release);
   }
   group.append(control);
  }
  return group;
 }
 setEditorViewport(start,end){
  this.doc=core().setViewport(this.doc,start,end);
  const v=this.doc.viewport,sr=this.doc.sampleRate;
  const viewport={startSec:v.start/sr,durationSec:(v.end-v.start)/sr};
  if(this.activeWorkspace==='scratch'){this.refresh(false);this.drawScratchpad();return}
  this.incomingViewport={...viewport};
  const fineLoopRange=this.options.selection?.fineLoopRange;
  if(fineLoopRange)this.options.onSelection?.({...this.options.selection,detailViewport:viewport});
  this.options.onViewChange?.();this.refresh(false);
 }

 setCursor(frame){this.options.previewCue?.clear?.();this.invalidate();this.doc=core().setSelection(this.doc,frame,frame);this.applySelection();this.refresh(false);if(this.nodes.length&&this.curveHint)this.curveHint.textContent='No active time range · choose a purple selection before Preview FX or Apply. Existing automation is retained but not rendered.';this.setStatus(`Insertion caret · Frame ${frame} · ${fmt(frame/this.doc.sampleRate,6)} s. Ctrl+V = Insert · Ctrl+Alt+V = Overwrite · Ctrl+Shift+V = Mix.`)}
 parseRangeNumber(raw){
  const s=String(raw??'').trim().replace(',','.');
  if(!s)return NaN;
  const v=Number(s);
  return Number.isFinite(v)?v:NaN;
 }
 rangeDigitSpec(unit){
  const sr=this.doc?.sampleRate||48000,frames=Math.max(0,this.doc?.frames||0);
  if(unit==='sec'){
   const maxSec=frames/sr;
   const intDigits=Math.max(1,String(Math.floor(Math.max(0,maxSec))).length);
   return {unit:'sec',intDigits,decDigits:3,totalDigits:intDigits+3,sr,frames};
  }
  const intDigits=Math.max(4,String(Math.max(0,frames)).length);
  return {unit:'frame',intDigits,decDigits:0,totalDigits:intDigits,sr,frames};
 }
 formatRangeDisplay(value,unit){
  const spec=this.rangeDigitSpec(unit);
  if(unit==='sec'){
   const clamped=clamp(Number(value)||0,0,spec.frames/spec.sr);
   const fixed=clamped.toFixed(spec.decDigits);
   const [iPart,dPart]=fixed.split('.');
   return {text:iPart.padStart(spec.intDigits,'0')+'.'+dPart,spec};
  }
  const clamped=clamp(Math.round(Number(value)||0),0,spec.frames);
  return {text:String(clamped).padStart(spec.intDigits,'0'),spec};
 }
 renderRangeFieldDigits(ctrl){
  if(!ctrl||!this.doc)return;
  const {edge,display}=ctrl;
  const unit=this.rangeUnit||'sec';
  const sr=this.doc.sampleRate;
  const frameVal=this.doc.selection[edge];
  const rawVal=unit==='sec'?frameVal/sr:frameVal;
  const {text,spec}=this.formatRangeDisplay(rawVal,unit);
  const secInput=edge==='start'?this.startInput:this.endInput;
  const frmInput=edge==='start'?this.startFrameInput:this.endFrameInput;
  if(secInput){secInput.value=fmt(frameVal/sr,3);secInput.max=this.doc.frames/sr}
  if(frmInput){frmInput.value=String(Math.round(frameVal));frmInput.max=this.doc.frames}
  const isFocused=document.activeElement===display;
  const activeDigit=isFocused?clamp(ctrl.activeDigit??0,0,spec.totalDigits-1):-1;
  ctrl.activeDigit=isFocused?activeDigit:ctrl.activeDigit;
  ctrl.spec=spec;
  ctrl.text=text;
  let firstNonZero=text.search(/[1-9]/);
  const dotIdx=text.indexOf('.');
  if(firstNonZero<0)firstNonZero=dotIdx>0?dotIdx-1:text.length-1;
  else if(dotIdx>0&&firstNonZero>dotIdx)firstNonZero=dotIdx-1;
  const nodes=[];
  let digitIdx=0;
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(ch==='.'){
    const dot=$('span',{class:'xwe-num-dot','data-xwe-after-digit':String(digitIdx)},'.');
    nodes.push(dot);
    continue;
   }
   const dPos=digitIdx++;
   const isLeading=dPos<spec.intDigits&&i<firstNonZero;
   const cls='xwe-digit'+(isLeading?' is-leading-zero':'')+(dPos===activeDigit?' is-active':'');
   nodes.push($('span',{class:cls,'data-xwe-digit':String(dPos)},ch));
  }
  display.replaceChildren(...nodes);
  display.setAttribute('aria-valuenow',unit==='sec'?fmt(rawVal,3):String(Math.round(rawVal)));
 }
 toggleRangeUnit(){
  this.rangeUnit=this.rangeUnit==='sec'?'frame':'sec';
  if(viewPrefs.rangeUnit!==this.rangeUnit){viewPrefs.rangeUnit=this.rangeUnit;saveViewPrefs()}
  if(this.rangeControls){
   for(const ctrl of Object.values(this.rangeControls))ctrl.activeDigit=0;
  }
  this.syncRangeInputs();
 }
 syncRangeInputs(){
  if(!this.doc||!this.rangeControls)return;
  const isPoint=this.doc.selection.start===this.doc.selection.end;
  const unit=this.rangeUnit||'sec';
  const unitLabel=unit==='sec'?'sec':'Frame';
  if(this.rangeGroup){
   this.rangeGroup.dataset.xweRangeMode=isPoint?'point':'range';
   this.rangeGroup.dataset.xweRangeUnit=unit;
   this.rangeGroup.classList.toggle('is-single-point',isPoint);
  }
  if(this.rangeIcon){
   this.rangeIcon.title=isPoint
    ? `Caret position (${unit==='sec'?'seconds':'frames'})`
    : `Selection mask range (${unit==='sec'?'seconds':'frames'})`;
  }
  if(this.rangeUnitToggle){
   const toggleLabel=isPoint?(unit==='sec'?'Pos sec':'Frame'):(unit==='sec'?'Start sec':'Start Frame');
   if(this.rangeUnitToggle.textContent!==toggleLabel)this.rangeUnitToggle.textContent=toggleLabel;
   this.rangeUnitToggle.setAttribute('aria-label',`${toggleLabel} · Click to switch between Seconds and Frames`);
   this.rangeUnitToggle.setAttribute('aria-pressed',String(unit==='frame'));
  }
  if(this.rangeEndUnitToggle){
   const endLabel=unit==='sec'?'End sec':'End Frame';
   if(this.rangeEndUnitToggle.textContent!==endLabel)this.rangeEndUnitToggle.textContent=endLabel;
   this.rangeEndUnitToggle.setAttribute('aria-label',`${endLabel} · Click to switch between Seconds and Frames`);
   this.rangeEndUnitToggle.setAttribute('aria-pressed',String(unit==='frame'));
   this.rangeEndUnitToggle.hidden=isPoint;
  }
  if(this.rangeExpandGroup)this.rangeExpandGroup.hidden=isPoint;
  for(const ctrl of Object.values(this.rangeControls)){
   const hideField=isPoint&&ctrl.edge==='end';
   if(hideField&&document.activeElement===ctrl.display)ctrl.display.blur();
   ctrl.display.hidden=hideField;
   const fieldLabel=ctrl.edge==='start'
    ? (isPoint?(unit==='sec'?'Pos sec':'Frame'):`Start ${unitLabel}`)
    : `End ${unitLabel}`;
   if(ctrl.display.getAttribute('aria-label')!==fieldLabel)ctrl.display.setAttribute('aria-label',fieldLabel);
   this.renderRangeFieldDigits(ctrl);
  }
 }
 buildRangeStrip(){
  this.rangeControls={};
  const rangeGroup=$('div',{class:'xwe-tool-group xwe-tool-group-range is-single-point','data-xwe-range-mode':'point','data-xwe-range-unit':this.rangeUnit||'sec'});
  this.rangeGroup=rangeGroup;
  const rangeIcon=$('span',{class:'xwe-range-icon','aria-hidden':'true',title:'Position and selection range'});
  this.rangeIcon=rangeIcon;
  rangeIcon.innerHTML=WAVE_UI_ICONS.stopwatch;
  const unitToggle=button('Pos sec',()=>this.toggleRangeUnit(),{
   class:'xwe-unit-toggle xwe-unit-toggle-start','data-xwe-unit-toggle':'start','aria-pressed':String(this.rangeUnit==='frame'),
   title:'Click to switch between Seconds (sec) and Frames'
  });
  this.rangeUnitToggle=unitToggle;
  const endUnitToggle=button('End sec',()=>this.toggleRangeUnit(),{
   class:'xwe-unit-toggle xwe-unit-toggle-end','data-xwe-unit-toggle':'end','aria-pressed':String(this.rangeUnit==='frame'),
   title:'Click to switch between Seconds (sec) and Frames',hidden:true
  });
  this.rangeEndUnitToggle=endUnitToggle;
  this.startInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  this.endInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  this.startFrameInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  this.endFrameInput=$('input',{type:'hidden',value:'0','aria-hidden':'true'});
  const makeActionBtn=(action,dir,content,ariaText,titleText,cls,isHtml=false)=>{
   const btn=$('button',{type:'button',tabindex:'-1',class:`xwe-num-step ${cls}`,'aria-label':ariaText,title:titleText,'data-xwe-range-action':`${action}:${dir>0?'up':'down'}`});
   if(isHtml)btn.innerHTML=content;
   else btn.textContent=content;
   btn.addEventListener('pointerdown',ev=>{if(ev.button!==0)return;ev.preventDefault();btn.__xweStepPtr=true;this.startRangeStep(action,dir,btn,ev)});
   const release=ev=>{if(this.rangeStepHeld?.pointerId===ev.pointerId)this.stopRangeStep()};
   btn.addEventListener('pointerup',release);btn.addEventListener('pointercancel',release);btn.addEventListener('lostpointercapture',release);
   btn.addEventListener('click',ev=>{if(btn.__xweStepPtr){btn.__xweStepPtr=false;return}this.stepRangeAction(action,dir,ev,true,1)});
   return btn;
  };
  const makeDigitDisplay=(edge)=>{
   const hint='Click any digit and type 0–9 to replace immediately · ←/→ switch digit · ↑/↓ adjust (Shift = coarse, Alt = fine)';
   const display=$('div',{
    class:`xwe-num-digits xwe-num-digits-${edge}`,tabindex:'0',role:'spinbutton',
    'aria-label':edge==='start'?'Start sec':'End sec','data-xwe-range-field':edge,title:hint
   });
   const ctrl={edge,display,activeDigit:0,spec:null,text:''};
   this.rangeControls[edge]=ctrl;
   display.addEventListener('pointerdown',ev=>{
    if(ev.button!==0)return;
    ev.preventDefault();
    const digitEl=ev.target?.closest?.('[data-xwe-digit]');
    const dotEl=ev.target?.closest?.('[data-xwe-after-digit]');
    const maxD=Math.max(0,(ctrl.spec?.totalDigits||1)-1);
    if(digitEl)ctrl.activeDigit=clamp(Number(digitEl.dataset.xweDigit)||0,0,maxD);
    else if(dotEl)ctrl.activeDigit=clamp(Number(dotEl.dataset.xweAfterDigit)||0,0,maxD);
    else{
     const r=display.getBoundingClientRect();
     ctrl.activeDigit=(ev.clientX-r.left)<r.width*.5?0:maxD;
    }
    display.focus({preventScroll:true});
    this.renderRangeFieldDigits(ctrl);
   });
   display.addEventListener('focus',()=>{
    const maxD=Math.max(0,(ctrl.spec?.totalDigits||1)-1);
    if(ctrl.activeDigit==null||ctrl.activeDigit<0||ctrl.activeDigit>maxD)ctrl.activeDigit=0;
    this.renderRangeFieldDigits(ctrl);
   });
   display.addEventListener('blur',()=>{this.renderRangeFieldDigits(ctrl)});
   display.addEventListener('keydown',e=>this.handleRangeInputKey(e));
   return display;
  };
  const shiftLeft=makeActionBtn('shift',-1,'◀','Shift left','Move caret or entire selection mask left (hold to glide · Shift = coarse, Alt = fine)','xwe-num-shift xwe-num-shift-left');
  const startSteppers=$('div',{class:'xwe-num-steppers xwe-steppers-start',role:'group','aria-label':'Adjust start edge'});
  startSteppers.append(
   makeActionBtn('start',1,'▲','Increase start','Move start edge right · from caret opens mask (hold to glide)','xwe-num-step-up'),
   makeActionBtn('start',-1,'▼','Decrease start','Move start edge left · from caret opens mask leftward (hold to glide)','xwe-num-step-down')
  );
  const startDisplay=makeDigitDisplay('start');
  const expandOutMarkup='<span class="xwe-exp-chev">&lt;</span><span class="xwe-exp-tri">▲</span><span class="xwe-exp-chev">&gt;</span>';
  const expandInMarkup='<span class="xwe-exp-chev">&gt;</span><span class="xwe-exp-tri">▼</span><span class="xwe-exp-chev">&lt;</span>';
  const expandGroup=$('div',{class:'xwe-num-expand',role:'group','aria-label':'Expand or contract selection symmetrically','data-xwe-range-expand':'true',hidden:true});
  expandGroup.append(
   makeActionBtn('expand',1,expandOutMarkup,'Expand selection outward','Expand selection symmetrically in both directions (hold to glide)','xwe-num-step-up xwe-expand-out',true),
   makeActionBtn('expand',-1,expandInMarkup,'Contract selection inward','Contract selection symmetrically from both sides inward (hold to glide)','xwe-num-step-down xwe-expand-in',true)
  );
  this.rangeExpandGroup=expandGroup;
  const endDisplay=makeDigitDisplay('end');
  endDisplay.hidden=true;
  const endSteppers=$('div',{class:'xwe-num-steppers xwe-steppers-end',role:'group','aria-label':'Adjust end edge'});
  endSteppers.append(
   makeActionBtn('end',1,'▲','Increase end','Move end edge right · from caret opens mask rightward (hold to glide)','xwe-num-step-up'),
   makeActionBtn('end',-1,'▼','Decrease end','Move end edge left · from caret opens mask (hold to glide)','xwe-num-step-down')
  );
  const shiftRight=makeActionBtn('shift',1,'▶','Shift right','Move caret or entire selection mask right (hold to glide · Shift = coarse, Alt = fine)','xwe-num-shift xwe-num-shift-right');
  const box=$('div',{class:'xwe-num-box xwe-range-strip','data-xwe-range-strip':'true'});
  box.append(this.startInput,this.endInput,this.startFrameInput,this.endFrameInput,shiftLeft,startSteppers,startDisplay,expandGroup,endDisplay,endSteppers,shiftRight);
  rangeGroup.append(rangeIcon,unitToggle,box,endUnitToggle);
  return rangeGroup;
 }
 activeDigitStepFrames(ctrl){
  if(!ctrl||!this.doc||document.activeElement!==ctrl.display)return null;
  const unit=this.rangeUnit||'sec';
  const spec=ctrl.spec||this.rangeDigitSpec(unit);
  const dPos=clamp(ctrl.activeDigit??0,0,spec.totalDigits-1);
  if(unit==='sec'){
   const power=spec.intDigits-1-dPos;
   const secStep=Math.pow(10,power);
   return Math.max(1,Math.round(secStep*this.doc.sampleRate));
  }
  const power=spec.intDigits-1-dPos;
  return Math.max(1,Math.round(Math.pow(10,power)));
 }
 replaceRangeDigit(ctrl,digitChar){
  if(!ctrl||!this.doc)return false;
  const unit=this.rangeUnit||'sec';
  const spec=ctrl.spec||this.rangeDigitSpec(unit);
  const text=ctrl.text||this.formatRangeDisplay(unit==='sec'?this.doc.selection[ctrl.edge]/this.doc.sampleRate:this.doc.selection[ctrl.edge],unit).text;
  const dPos=clamp(ctrl.activeDigit??0,0,spec.totalDigits-1);
  let chars=text.split(''),seen=0,charIdx=-1;
  for(let i=0;i<chars.length;i++){
   if(chars[i]==='.')continue;
   if(seen===dPos){charIdx=i;break}
   seen++;
  }
  if(charIdx<0)return false;
  chars[charIdx]=digitChar;
  const nextNum=Number(chars.join(''));
  if(!Number.isFinite(nextNum))return false;
  const targetFrame=unit==='sec'?Math.round(nextNum*this.doc.sampleRate):Math.round(nextNum);
  const prev=this.doc.selection;
  const isPoint=prev.start===prev.end;
  const nextA=(isPoint||ctrl.edge==='start')?targetFrame:prev.start;
  const nextB=(isPoint||ctrl.edge==='end')?targetFrame:prev.end;
  ctrl.activeDigit=Math.min(spec.totalDigits-1,dPos+1);
  this.commitRangeSelection(nextA,nextB,true,true);
  return true;
 }
 handleRangeInputKey(e){
  if(e.__xweRangeHandled)return;
  const fieldId=e.target?.dataset?.xweRangeField;if(!fieldId)return;
  const ctrl=this.rangeControls?.[fieldId];if(!ctrl)return;
  const unit=this.rangeUnit||'sec';
  const spec=ctrl.spec||this.rangeDigitSpec(unit);
  const maxD=Math.max(0,spec.totalDigits-1);
  if(/^[0-9]$/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
   e.__xweRangeHandled=true;e.preventDefault();
   this.replaceRangeDigit(ctrl,e.key);
  }else if((e.key==='.'||e.key===',')&&unit==='sec'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=clamp(spec.intDigits,0,maxD);
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='ArrowLeft'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=clamp((ctrl.activeDigit??0)-1,0,maxD);
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='ArrowRight'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=clamp((ctrl.activeDigit??0)+1,0,maxD);
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='Home'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=0;this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='End'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.activeDigit=maxD;this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.__xweRangeHandled=true;e.preventDefault();
   const isPoint=this.doc.selection.start===this.doc.selection.end;
   this.stepRangeAction(isPoint?'shift':ctrl.edge,e.key==='ArrowUp'?1:-1,e,true,1);
  }else if(e.key==='Backspace'){
   e.__xweRangeHandled=true;e.preventDefault();
   const prevPos=clamp((ctrl.activeDigit??0)-1,0,maxD);
   ctrl.activeDigit=prevPos;
   this.replaceRangeDigit(ctrl,'0');
   ctrl.activeDigit=prevPos;
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='Delete'){
   e.__xweRangeHandled=true;e.preventDefault();
   const curPos=clamp(ctrl.activeDigit??0,0,maxD);
   this.replaceRangeDigit(ctrl,'0');
   ctrl.activeDigit=curPos;
   this.renderRangeFieldDigits(ctrl);
  }else if(e.key==='Escape'||e.key==='Enter'){
   e.__xweRangeHandled=true;e.preventDefault();
   ctrl.display.blur();
  }
 }
 commitRangeSelection(a,b,pushUndo=true,forceSync=true){
  if(!this.doc)return false;
  const prev=this.doc.selection;
  const nextA=clamp(Math.round(a),0,this.doc.frames),nextB=clamp(Math.round(b),0,this.doc.frames);
  const changed=nextA!==prev.start||nextB!==prev.end;
  if(changed){
   if(pushUndo)this.options.onMaskGestureStart?.();
   this.invalidate();
   this.doc=core().setSelection(this.doc,nextA,nextB);
   this.applySelection();
   this.refresh(false);
  }
  if(forceSync)this.syncRangeInputs();
  return changed;
 }
 stepRangeAction(action,dir,event,pushUndo=true,accel=1,holdState=null){
  if(!this.doc)return false;
  const sr=this.doc.sampleRate,frames=this.doc.frames,prev=this.doc.selection;
  const unit=this.rangeUnit||'sec';
  const activeCtrl=(action==='start'||action==='end')
   ? this.rangeControls?.[action]
   : (document.activeElement===this.rangeControls?.start?.display?this.rangeControls.start:document.activeElement===this.rangeControls?.end?.display?this.rangeControls.end:null);
  const focusedStep=(!event?.shiftKey&&!event?.altKey)?this.activeDigitStepFrames(activeCtrl):null;
  let stepFrames;
  if(focusedStep!=null){
   stepFrames=Math.max(1,Math.round(focusedStep*accel));
  }else if(unit==='sec'){
   const baseSec=event?.altKey?.001:event?.shiftKey?.1:.01;
   stepFrames=Math.max(1,Math.round(baseSec*accel*sr));
  }else{
   const baseFrames=event?.shiftKey?100:event?.altKey?10:1;
   stepFrames=Math.max(1,Math.round(baseFrames*accel));
  }
  const delta=stepFrames*(dir<0?-1:1),wasRange=prev.end>prev.start;
  let nextStart=prev.start,nextEnd=prev.end;
  if(action==='shift'){
   if(!wasRange){
    const nextPos=clamp(prev.start+delta,0,frames);
    nextStart=nextPos;nextEnd=nextPos;
   }else{
    const span=prev.end-prev.start;
    nextStart=clamp(prev.start+delta,0,Math.max(0,frames-span));
    nextEnd=nextStart+span;
   }
  }else if(action==='expand'){
   if(dir>0){
    nextStart=clamp(prev.start-stepFrames,0,prev.start);
    nextEnd=clamp(prev.end+stepFrames,prev.end,frames);
   }else{
    if(!wasRange)return false;
    if(prev.end-prev.start<=2*stepFrames){
     const mid=Math.round((prev.start+prev.end)/2);
     nextStart=mid;nextEnd=mid;
     const changed=this.commitRangeSelection(nextStart,nextEnd,pushUndo,true);
     this.stopRangeStep();
     return changed;
    }
    nextStart=prev.start+stepFrames;
    nextEnd=prev.end-stepFrames;
   }
  }else if(action==='start'){
   if(!wasRange){
    if(holdState?.fromRange)return false;
    const target=clamp(prev.start+delta,0,frames);
    nextStart=Math.min(prev.start,target);
    nextEnd=Math.max(prev.start,target);
    if(holdState&&dir>0&&nextEnd>prev.start)holdState.action='end';
   }else if(dir>0){
    const cand=prev.start+stepFrames;
    if(cand>=prev.end){nextStart=prev.end;nextEnd=prev.end}
    else{nextStart=cand;nextEnd=prev.end}
   }else{
    nextStart=clamp(prev.start-stepFrames,0,prev.end);
    nextEnd=prev.end;
   }
  }else if(action==='end'){
   if(!wasRange){
    if(holdState?.fromRange)return false;
    const target=clamp(prev.end+delta,0,frames);
    nextStart=Math.min(prev.end,target);
    nextEnd=Math.max(prev.end,target);
    if(holdState&&dir<0&&nextStart<prev.end)holdState.action='start';
   }else if(dir<0){
    const cand=prev.end-stepFrames;
    if(cand<=prev.start){nextStart=prev.start;nextEnd=prev.start}
    else{nextStart=prev.start;nextEnd=cand}
   }else{
    nextStart=prev.start;
    nextEnd=clamp(prev.end+stepFrames,prev.start,frames);
   }
  }
  return this.commitRangeSelection(nextStart,nextEnd,pushUndo,true);
 }
 stopRangeStep(){
  if(this.rangeStepTimer!=null){clearTimeout(this.rangeStepTimer);this.rangeStepTimer=null}
  if(this.rangeStepFrame!=null){root.cancelAnimationFrame(this.rangeStepFrame);this.rangeStepFrame=null}
  this.rangeStepHeld=null;
  this.dialog?.querySelectorAll('[data-xwe-step-held]').forEach(b=>delete b.dataset.xweStepHeld);
 }
 startRangeStep(action,dir,control,event){
  this.stopRangeStep();
  if(!this.doc)return;
  const mods={shiftKey:!!event?.shiftKey,altKey:!!event?.altKey};
  const fromRange=this.doc.selection.end>this.doc.selection.start;
  const holdState={action,dir,control,pointerId:event.pointerId,mods,fromRange,start:0,lastTick:0};
  this.rangeStepHeld=holdState;
  control.dataset.xweStepHeld='true';
  try{control.setPointerCapture(event.pointerId)}catch{}
  this.stepRangeAction(holdState.action,dir,mods,true,1,holdState);
  this.rangeStepTimer=setTimeout(()=>{
   this.rangeStepTimer=null;
   if(!this.rangeStepHeld||this.rangeStepHeld.control!==control)return;
   const tick=now=>{
    const state=this.rangeStepHeld;if(!state||state.control!==control)return;
    if(!state.start){state.start=now;state.lastTick=now}
    if(now-state.lastTick>=48){
     state.lastTick=now;
     const elapsed=Math.max(0,(now-state.start)/1000);
     const ramp=Math.min(1,elapsed/1.8),smooth=ramp*ramp*(3-2*ramp);
     const accel=(this.rangeUnit||'sec')==='sec'?(1+7*smooth):(1+63*smooth);
     this.stepRangeAction(state.action,state.dir,state.mods,false,accel,state);
    }
    this.rangeStepFrame=root.requestAnimationFrame(tick);
   };
   this.rangeStepFrame=root.requestAnimationFrame(tick);
  },240);
 }
 setRangeFromFields(pushUndo=false){
  if(!this.doc)return false;
  const sr=this.doc.sampleRate,sv=this.parseRangeNumber(this.startInput?.value),ev=this.parseRangeNumber(this.endInput?.value);
  if(!Number.isFinite(sv)||!Number.isFinite(ev)){this.syncRangeInputs();return false}
  return this.commitRangeSelection(Math.round(sv*sr),Math.round(ev*sr),pushUndo,true);
 }
 setRangeFromFrames(pushUndo=false){
  if(!this.doc)return false;
  const sv=this.parseRangeNumber(this.startFrameInput?.value),ev=this.parseRangeNumber(this.endFrameInput?.value);
  if(!Number.isFinite(sv)||!Number.isFinite(ev)){this.syncRangeInputs();return false}
  return this.commitRangeSelection(Math.round(sv),Math.round(ev),pushUndo,true);
 }
 addNode(type){if(type==='vstPlugin'){this.addVstPlugin();return}this.ensureScratchSelection();this.ensureEffectSelection();const effect=registry().find(x=>x.type===type);if(!effect)return;const params=Object.fromEntries(definitions(effect).map(([k,m])=>[k,m.default??m.defaultValue??0]));const node={id:'fx-'+(++serial),type,enabled:true,params,automation:{},targetRange:this.range(),channels:this.target(),version:1};if(type==='denoise'&&this.noiseProfile){node.noiseProfile=this.noiseProfile;node.params.profile=1}this.nodes.push(node);this.activeNode=node.id;this.activeParam=null;this.eqVisible=false;this.invalidate();this.refresh();this.setStatus(displayEffect(effect)+' added to FX chain · follows visible selection and channel.')}
 async refreshVstPlugins(redraw=false){
  const wp=root.__XenDesktop?.wavePlugin;if(!wp?.list)return [];
  try{
   const list=await wp.list();
   this.vstPlugins=Array.isArray(list)?list:[];
   this.vstPluginsLoaded=true;
   if(redraw&&!this.disposed&&this.overlay&&this.currentNode()?.type==='vstPlugin')this.drawParameters();
   return this.vstPlugins;
  }catch{return this.vstPlugins||[]}
 }
 addVstPlugin(plugin=null){
  if(!root.__XenDesktop?.wavePlugin){this.setStatus('VST3 / LV2 / AU plug-ins are available in the XenSonar Desktop app.');return}
  this.ensureScratchSelection();this.ensureEffectSelection();
  const effect=registry().find(x=>x.type==='vstPlugin');if(!effect)return;
  const params=Object.fromEntries(definitions(effect).map(([k,m])=>[k,m.default??m.defaultValue??0]));
  const id='vst-'+(++serial),stageKey='waveVst:'+(this.doc?.id||'doc')+':'+id;
  const picked=plugin||this.vstPlugins?.[0]||null;
  const node={id,type:'vstPlugin',enabled:true,vstStageKey:stageKey,pluginId:picked?.id||'',pluginName:picked?.name||'',pluginVendor:picked?.vendor||'',pluginFormat:picked?.format||'',vstStateB64:'',vstStateRev:1,params,automation:{},targetRange:this.range(),channels:this.target(),version:1};
  this.nodes.push(node);this.activeNode=id;this.activeParam=null;this.eqVisible=false;
  this.invalidate();this.refresh();
  if(!this.vstPluginsLoaded){
   void this.refreshVstPlugins(false).then(list=>{
    if(this.disposed||!this.nodes.includes(node))return;
    if(!node.pluginId&&list.length){
     const p=list[0];node.pluginId=p.id;node.pluginName=p.name;node.pluginVendor=p.vendor||'';node.pluginFormat=p.format||'';
     this.invalidate();if(this.overlay)this.refresh();
    }else if(this.overlay&&this.currentNode()===node)this.drawParameters();
   });
  }
  this.setStatus(picked?(picked.name+' ('+(picked.format||'Plug-in')+') added · Open Plugin UI, Preview FX, or Apply / Bake.'):'VST3 / LV2 / AU stage added · pick a plug-in or run Scan Plug-ins.');
 }
 async openVstEditor(node){
  const wp=root.__XenDesktop?.wavePlugin;
  if(!wp?.openEditor||!node)return;
  if(!node.pluginId){this.setStatus('Select a VST3 / LV2 / AU plug-in first (or click Scan Plug-ins).');return}
  this.setStatus('Opening '+(node.pluginName||'plug-in')+' UI…');
  try{
   const res=await wp.openEditor(node.vstStageKey,node.pluginId,node.vstStateB64||'');
   if(!res||!res.ok){this.setStatus('Plug-in UI error: '+(res?.error||'could not open plug-in'));return}
   if(typeof res.stateB64==='string'&&res.stateB64)node.vstStateB64=res.stateB64;
   if(res.stateVersion)node.vstStateRev=Number(res.stateVersion);
   this.setStatus((res.name||node.pluginName||'Plug-in')+' UI open · tweak parameters, then Preview FX or Apply / Bake.');
  }catch(err){this.setStatus('Plug-in UI error: '+(err?.message||err))}
 }
 addOfflineEQ(){this.ensureScratchSelection();this.ensureEffectSelection();
  const id='eq-'+(++serial),key='waveOffline:'+this.doc.id+':'+id;
  const node={id,type:'liveRoomEQ',enabled:true,eqSourceKey:key,targetRange:this.range(),channels:this.target(),params:{},automation:{},version:1};
  root.__XenWaveOfflineEQ?.registerRate(key,this.doc.sampleRate);
  this.nodes.push(node);this.activeNode=id;this.activeParam=null;this.eqVisible=true;
  this.invalidate();this.refresh();this.setStatus('Live-Room EQ · native EQ UI and Filter Planner, processing offline PCM only.');
 }
 offlineEqBinding(){
  const node=this.currentNode();
  if(!this.overlay||!this.offlineEQHost||!this.eqVisible||node?.type!=='liveRoomEQ')return null;
  return {host:this.offlineEQHost,key:node.eqSourceKey,close:()=>{this.eqVisible=false;this.requestMorphRefresh()}};
 }
 // The __XenEQ planner owns the filter-bank geometry and gain curve. The
 // existing W01 worker owns the PCM bake. This adapter just converts the
 // shared bank into its already-registered peaking and gain effect types.
 offlineDSPNodes(list=this.nodes){
  const bridge=root.__XenWaveOfflineEQ;
  return (list||[]).flatMap(node=>{
   if(node.type!=='liveRoomEQ')return [node];
   if(!node.enabled||!bridge)return [];
   const cfg=bridge.get(node.eqSourceKey);
   if(!cfg.enabled)return [];
   const plan=bridge.plan(cfg,this.doc.sampleRate);
   if(!plan||!Array.isArray(plan.filters))throw Error('Live-Room EQ: no valid filter plan.');
   const base={targetRange:node.targetRange,channels:node.channels,enabled:true,automation:{}};
   const expanded=[];
   if(Math.abs(plan.base||0)>1e-8)expanded.push({...base,id:node.id+':gain',type:'gain',params:{gainDb:clamp(plan.base,-96,36)}});
   for(let i=0;i<plan.filters.length;i++){
    const f=plan.filters[i];
    if(f.type!=='peaking')throw Error('Live-Room EQ: unsupported filter type '+f.type);
    if(!Number.isFinite(f.frequency)||!Number.isFinite(f.q)||!Number.isFinite(f.gain))throw Error('Live-Room EQ: non-finite filter parameter.');
    if(Math.abs(f.gain)<1e-8)continue;
    expanded.push({...base,id:node.id+':band'+i,type:'peaking',params:{frequency:clamp(f.frequency,20,20000),q:clamp(f.q,.1,30),gainDb:clamp(f.gain,-36,36)}});
   }
   return expanded;
  });
 }
 releaseOfflineEQState(){for(const n of this.nodes){if(n.type==='liveRoomEQ'){this.eqLastConfigs?.delete(n.eqSourceKey);root.__XenWaveOfflineEQ?.drop(n.eqSourceKey)}else if(n.type==='vstPlugin'&&n.vstStageKey){void root.__XenDesktop?.wavePlugin?.close?.(n.vstStageKey)}}this.eqVisible=false}
 hasNonPortableFxNodes(){return !this.bypass&&Array.isArray(this.nodes)&&this.nodes.some(n=>n&&n.enabled!==false&&(n.type==='liveRoomEQ'||n.type==='vstPlugin'))}
 activePortableFxCount(){return Array.isArray(this.nodes)?this.nodes.filter(n=>n&&n.enabled!==false&&n.type!=='liveRoomEQ'&&n.type!=='vstPlugin').length:0}
 serializeFxChainForRecipe(){
  const mg=root.__XenMaterialGraph;
  if(!mg?.serializeFxChain)return {bypass:!!this.bypass,tailMode:this.tailSelect?.value||'extend',stages:[],skippedNonPortable:0};
  return mg.serializeFxChain(this.nodes||[],{frames:this.doc?.frames||0,bypass:!!this.bypass,tailMode:this.tailSelect?.value||'extend'});
 }
 restoreFxChainFromRecipe(fxData,opts={}){
  const mg=root.__XenMaterialGraph;
  if(!mg?.deserializeFxChain||!this.doc?.frames)return 0;
  const allowed=new Set(selectableEffects().map(x=>x.type));
  const sel=this.doc.selection&&this.doc.selection.end>this.doc.selection.start
   ?this.doc.selection
   :null;
  const rebuilt=mg.deserializeFxChain(fxData,{
   frames:this.doc.frames,
   selection:sel,
   channelCount:this.doc.channels?.length||2,
   registryTypes:allowed,
   nextId:()=>'fx-'+(++serial),
  });
  this.releaseOfflineEQState();
  this.nodes=rebuilt.nodes;
  this.bypass=!!rebuilt.bypass;
  if(this.bypassInput)this.bypassInput.checked=this.bypass;
  if(this.tailSelect&&rebuilt.tailMode&&[...this.tailSelect.options].some(o=>o.value===rebuilt.tailMode)){
   this.tailSelect.value=rebuilt.tailMode;
  }
  this.activeNode=this.nodes[0]?.id||null;
  this.activeParam=null;
  this.eqVisible=false;
  this.invalidate();
  this.refresh();
  if(!opts.silent&&this.nodes.length){
   this.setStatus(`Restored ${this.nodes.length} Post-FX stage${this.nodes.length===1?'':'s'} from Material Recipe.`);
  }
  return this.nodes.length;
 }
 /** Non-destructively evaluate Source -> Spectral Layers (0 ms if cached) -> Portable Post-FX
     without mutating this.doc or consuming this.nodes. Used by Send to Multitrack and Roundtrips. */
 async renderNonDestructiveOutput({fullRange=true}={}){
  const doc=this.doc;
  if(!doc?.frames||!doc.channels?.length)throw Error('No audio to render.');
  const isScratch=this.activeWorkspace==='scratch';
  const hasSpectral=!!(!isScratch&&this.paint?.dirty&&!this.paint?.bypassPreview);
  let channels=doc.channels;
  let layerCount=0,activeLayerCount=0;
  if(hasSpectral){
   await this.paint.ensureRendered?.();
   const previewCh=this.paint.previewChannels?.();
   if(previewCh&&previewCh.length)channels=previewCh;
   const layers=this.paint.session?.layers||[];
   layerCount=layers.length;
   activeLayerCount=root.__XenSpectralLayers?.effectiveLayers?.(layers)?.length??layerCount;
  }
  const fxData=this.serializeFxChainForRecipe();
  const fxCount=Array.isArray(fxData.stages)?fxData.stages.length:0;
  const hasNonPortableFx=this.hasNonPortableFxNodes();
  const hasSel=!!(doc.selection&&doc.selection.end>doc.selection.start);
  if(!fullRange&&hasSel&&typeof this.syncFxTargetsToSelection==='function'){
   this.syncFxTargetsToSelection();
  }
  const activeNodes=this.bypass?[]:this.offlineDSPNodes().filter(n=>n&&n.enabled!==false);
  const hasActiveFx=activeNodes.length>0;
  let frames=channels[0]?.length||doc.frames;
  if(hasActiveFx){
   const renderRange=(!fullRange&&hasSel)?this.range():{start:0,end:frames};
   const clampedRange={start:clamp(renderRange.start,0,Math.max(0,frames-1)),end:clamp(renderRange.end,1,frames)};
   const clonedNodes=JSON.parse(JSON.stringify(activeNodes)).map(n=>{
    const nr=n.targetRange;
    if(!nr||nr.end<=nr.start||nr.end>frames||(!fullRange&&hasSel)){
     n.targetRange={start:clampedRange.start,end:clampedRange.end};
    }
    return n;
   });
   const result=await dsp().render({
    jobId:'w01-nd-'+(++serial),
    documentId:doc.id,
    revision:doc.revision,
    sampleRate:doc.sampleRate,
    channels,
    range:clampedRange,
    nodes:clonedNodes,
    tailMode:this.tailSelect?.value||'extend',
   });
   if(Array.isArray(result?.channels)&&result.channels.length){
    channels=result.channels;
    frames=result.frames||channels[0]?.length||frames;
   }
  }
  const hasLinkableGraph=!isScratch&&(hasSpectral||fxCount>0);
  let recipeJson=null,sourceBlob=null;
  if(hasLinkableGraph){
   recipeJson=hasSpectral?(this.paint?.exportRecipeJson?.()||null):null;
   if(!recipeJson&&root.__XenMaterialGraph?.exportMaterialRecipe&&fxCount>0){
    recipeJson=JSON.stringify(root.__XenMaterialGraph.exportMaterialRecipe({
     name:(doc.name||this.source?.label||'XenSonar')+' · Material Recipe',
     docMeta:{id:doc.id||'',name:doc.name||'',sampleRate:doc.sampleRate},
     sessionMeta:{docId:doc.id||'',sampleRate:doc.sampleRate,a:0,b:doc.frames,frames:0,C:doc.channels.length},
     layers:[],
     activeLayerId:null,
     fxChain:fxData,
    }));
   }
   if(recipeJson&&root.__XenWaveCoreW01?.encodeWav){
    sourceBlob=new Blob([root.__XenWaveCoreW01.encodeWav(doc,{format:'float32'})],{type:'audio/wav'});
   }
  }
  return {
   channels,
   sampleRate:doc.sampleRate,
   frames,
   hasSpectral,
   hasFx:fxCount>0,
   hasActiveFx,
   hasNonPortableFx,
   layerCount,
   activeLayerCount,
   fxCount,
   recipeJson,
   sourceBlob,
  };
 }
 currentNode(){return this.nodes.find(x=>x.id===this.activeNode)}
 invalidate(){this.lastResult=null;this.lastResultScope=null;this.abort('choice');this.paint?.onChainChanged?.()}
 // A PCM revision alone does not identify a rendered selection. Keep the
 // target, channel, tail policy, active workspace and render generation together
 // so even a delayed response from an already-invalidated job is rejected.
 renderScope(){const r=this.range();
  const sp=this.paint?.dirty&&!this.paint?.bypassPreview?`${this.paint.session?.id||0}:${this.paint.session?.version||0}:${this.paint.previewRevision?.()||0}`:'none';
  return {documentId:this.doc.id,revision:this.doc.revision,
  workspace:this.activeWorkspace,start:r.start,end:r.end,channel:this.target(),
  tailMode:this.tailSelect?.value||'extend',bypass:!!this.bypass,token:this.renderToken,spectralRev:sp}}
 scopeMatches(scope){if(!scope||!this.doc)return false;const now=this.renderScope();return Object.keys(now).every(key=>Object.is(now[key],scope[key]))}
 cachedRender(){return this.lastResult&&this.scopeMatches(this.lastResultScope)?this.lastResult:null}
 openVolumeEnvelope(){this.open();this.ensureScratchSelection();this.addNode('gain');this.activeParam='gainDb';this.refresh()}
 nodeDisplayLabel(node){
  if(node.type==='liveRoomEQ')return 'Live-Room EQ · Offline';
  if(node.type==='vstPlugin')return node.pluginName?(node.pluginName+(node.pluginFormat?' · '+node.pluginFormat:'')):'VST3 / LV2 / AU Plug-in';
  const effect=registry().find(x=>x.type===node.type)||{label:node.type};
  return displayEffect(effect);
 }
 drawChain(){this.retainExpandedScratchHeight();this.chainElement.replaceChildren();if(!this.nodes.length){this.chainElement.append($('div',{class:'xwe-small'},'No active effect stages. '+(this.activeWorkspace==='scratch'?'Scratchpad unchanged.':'Project unchanged.')));return}for(const [index,node] of this.nodes.entries()){const label=this.nodeDisplayLabel(node),slot=$('div',{class:'xwe-node','data-active':String(node.id===this.activeNode)}),enabled=$('input',{type:'checkbox','aria-label':label+' enabled',onchange:()=>{node.enabled=enabled.checked;this.invalidate()}});enabled.checked=node.enabled;slot.append(enabled,button(label,()=>{this.activeNode=node.id;this.activeParam=null;this.eqVisible=node.type==='liveRoomEQ';this.invalidate();this.refresh()}),button('‹',()=>{if(index){[this.nodes[index-1],this.nodes[index]]=[node,this.nodes[index-1]];this.invalidate();this.refresh() }},{title:'Move effect earlier'}),button('›',()=>{if(index<this.nodes.length-1){[this.nodes[index+1],this.nodes[index]]=[node,this.nodes[index+1]];this.invalidate();this.refresh()}},{title:'Move effect later'}),button('×',()=>{this.nodes.splice(index,1);if(node.type==='liveRoomEQ'){this.eqLastConfigs?.delete(node.eqSourceKey);root.__XenWaveOfflineEQ?.drop(node.eqSourceKey)}else if(node.type==='vstPlugin'&&node.vstStageKey){void root.__XenDesktop?.wavePlugin?.close?.(node.vstStageKey)}this.activeNode=this.nodes[Math.max(0,index-1)]?.id;this.eqVisible=this.currentNode()?.type==='liveRoomEQ';this.invalidate();this.refresh()},{title:'Remove effect'}));this.chainElement.append(slot)}}
 drawParameters(){
  this.parametersElement.replaceChildren();
  this.laneSelect.replaceChildren();
  const node=this.currentNode();
  if(this.laneHead)this.laneHead.hidden=!node||node.type==='liveRoomEQ';
  if(!node){
   this.parametersElement.append($('div',{class:'xwe-small xwe-mod-empty-hint','data-xwe-mod-empty-hint':'true'},'Add an effect above (+ Effect) to sculpt parameters, draw Morph curves, or open Parameter Modulation (Env Follower · Brightness · Synced LFO · Forge Carrier).'));
   this.syncModStrip();
   return;
  }
  if(node.type==='liveRoomEQ'){
   this.curveHint.textContent='Original XenSonar Live-Room EQ · Offline. Paint in the EQ panel, then Preview FX or Apply / Bake.';
   this.syncModStrip();
   return;
  }
  if(node.type==='vstPlugin'){
   const row=$('div',{class:'xwe-field xwe-param-full','data-xwe-vst-row':'true'});
   const sel=$('select',{'aria-label':'VST3 / LV2 / AU Plug-in','data-xwe-vst-select':'true'});
   const list=this.vstPlugins||[];
   if(!list.length){
    sel.append($('option',{value:''},this.vstPluginsLoaded?'No effect plug-ins found — click Scan Plug-ins':'Loading scanned plug-ins…'));
    if(!this.vstPluginsLoaded)void this.refreshVstPlugins(true);
   }else{
    sel.append($('option',{value:''},'— Choose VST3 / LV2 / AU effect ('+list.length+') —'));
    for(const p of list){
     const txt=p.name+(p.vendor?' · '+p.vendor:'')+(p.format?' ['+p.format+']':'');
     sel.append($('option',{value:p.id},txt));
    }
    if(node.pluginId&&!list.some(p=>p.id===node.pluginId)){
     sel.append($('option',{value:node.pluginId},(node.pluginName||node.pluginId)+' (not scanned)'));
    }
   }
   sel.value=node.pluginId||'';
   sel.addEventListener('change',()=>{
    const prevKey=node.vstStageKey;
    const picked=list.find(p=>p.id===sel.value)||null;
    if(prevKey)void root.__XenDesktop?.wavePlugin?.close?.(prevKey);
    node.pluginId=picked?.id||'';
    node.pluginName=picked?.name||'';
    node.pluginVendor=picked?.vendor||'';
    node.pluginFormat=picked?.format||'';
    node.vstStateB64='';
    node.vstStateRev=(node.vstStateRev||0)+1;
    this.invalidate();this.refresh();
    if(picked)this.setStatus(picked.name+' selected · click Open Plugin UI, Preview FX, or Apply / Bake.');
   });
   const openBtn=button('Open Plugin UI',()=>void this.openVstEditor(node),{class:'xwe-primary','data-xwe-vst-open':'true',title:'Open the plug-in’s native VST3 / LV2 / AU window to tweak parameters'});
   openBtn.disabled=!node.pluginId;
   const scanBtn=button('Scan Plug-ins…',()=>{root.__XenDesktop?.scanPlugins?.()},{'data-xwe-vst-scan':'true',title:'Scan system folders for VST3, LV2 and AudioUnit plug-ins'});
   const refreshBtn=button('↻',()=>{void this.refreshVstPlugins(true)},{title:'Refresh scanned plug-in list'});
   row.append(sel,openBtn,scanBtn,refreshBtn);
   this.parametersElement.append(row);
  }
  const effect=registry().find(x=>x.type===node.type);
  const defs=definitions(effect);
  for(const [key,meta] of defs){
   if(meta.automatable!==false&&meta.automateAllowed!==false){
    const label=displayText(meta.label||key);
    this.laneSelect.append($('option',{value:key},label+(meta.unit?' · '+meta.unit:'')));
   }
  }
  const laneOptions=Array.from(this.laneSelect.options||[]);
  if(!laneOptions.some(o=>o.value===this.activeParam))this.activeParam=laneOptions[0]?.value||null;
  if(this.activeParam)this.laneSelect.value=this.activeParam;
  const snapValue=(raw,meta)=>{
   const lo=Number.isFinite(meta.min)?meta.min:-Infinity,hi=Number.isFinite(meta.max)?meta.max:Infinity;
   let v=clamp(raw,lo,hi);
   if(Number.isFinite(meta.step)&&meta.step>0){
    const base=Number.isFinite(meta.min)?meta.min:0;
    v=clamp(Math.round((v-base)/meta.step)*meta.step+base,lo,hi);
   }
   const span=Number.isFinite(lo)&&Number.isFinite(hi)?hi-lo:1;
   const dec=Number.isFinite(meta.step)&&meta.step>=1?0:(span>=500?(Math.abs(v)<10?1:0):(span>=10?1:2));
   const p=Math.pow(10,dec);
   return Math.round(v*p)/p;
  };
  for(const [key,meta] of defs){
   const label=displayText(meta.label||key);
   const opts=(dsp()?.graphOptions?.(node.type,key))||meta.options||null;
   const automatable=meta.automatable!==false&&meta.automateAllowed!==false;
   if(opts&&opts.length){
    const row=$('label',{class:'xwe-field xwe-param-select-row','data-xwe-param-row':key});
    const input=$('select',{'aria-label':label,'data-xwe-param':key,onchange:()=>{
     node.params[key]=clamp(Number(input.value),meta.min??-Infinity,meta.max??Infinity);
     this.invalidate();this.requestMorphRefresh();
    }});
    opts.forEach((name,i)=>{if(i>=meta.min&&i<=meta.max)input.append($('option',{value:String(i)},name))});
    input.value=String(node.params[key]);
    row.append($('span',{class:'xwe-param-label-text'},label),input);
    this.parametersElement.append(row);
    continue;
   }
   const row=$('div',{class:'xwe-field xwe-param-row','data-xwe-param-row':key,'data-lane-active':String(key===this.activeParam)});
   const lo=Number.isFinite(meta.min)?meta.min:0,hi=Number.isFinite(meta.max)?meta.max:1;
   const defVal=Number.isFinite(meta.default)?meta.default:lo;
   const curVal=Number.isFinite(Number(node.params[key]))?clamp(Number(node.params[key]),lo,hi):defVal;
   node.params[key]=curVal;
   const numInput=$('input',{
    type:'number',class:'xwe-param-num',min:meta.min,max:meta.max,
    step:meta.step||(hi-lo>100?1:.01),'aria-label':label,'data-xwe-param':key
   });
   const slider=$('input',{
    type:'range',class:'xwe-param-slider',min:'0',max:'1000',step:'1',
    'aria-label':label+' slider','data-xwe-param-slider':key,
    title:`${label} · drag to adjust · double-click to reset (${defVal}${meta.unit?' '+meta.unit:''})`
   });
   const applyVal=(next,{fromSlider=false}={})=>{
    const v=fromSlider?snapValue(next,meta):clamp(next,lo,hi);
    node.params[key]=v;
    numInput.value=String(v);
    const norm=clamp(this.normalized(v,meta),0,1);
    slider.value=String(Math.round(norm*1000));
    slider.style?.setProperty?.('--xwe-pct',(norm*100).toFixed(2)+'%');
    this.invalidate();
    this.requestMorphRefresh();
   };
   const resetDefault=e=>{
    e?.preventDefault?.();
    applyVal(defVal);
   };
   const initNorm=clamp(this.normalized(curVal,meta),0,1);
   numInput.value=String(curVal);
   slider.value=String(Math.round(initNorm*1000));
   slider.style?.setProperty?.('--xwe-pct',(initNorm*100).toFixed(2)+'%');
   slider.addEventListener('input',()=>{
    const raw=this.denormalized(clamp(Number(slider.value)/1000,0,1),meta);
    applyVal(raw,{fromSlider:true});
   });
   slider.addEventListener('dblclick',resetDefault);
   numInput.addEventListener('change',()=>{
    const parsed=Number(numInput.value);
    applyVal(Number.isFinite(parsed)?parsed:curVal);
   });
   const lblBtn=$('button',{
    type:'button',class:'xwe-param-label',
    'data-automatable':String(automatable),
    title:(automatable?'Click to focus automation lane · ':'')+'Double-click to reset to default ('+defVal+(meta.unit?' '+meta.unit:'')+')',
    onclick:()=>{
     if(!automatable)return;
     this.activeParam=key;
     this.laneSelect.value=key;
     this.modGestureBase=null;
     this.syncParamLaneHighlights();
     this.syncModStrip();
     this.requestMorphRefresh();
    }
   },label);
   lblBtn.addEventListener('dblclick',resetDefault);
   const numWrap=$('span',{class:'xwe-param-readout'});
   numWrap.append(numInput,$('span',{class:'xwe-small xwe-param-unit'},meta.unit||''));
   if(automatable){
    const pCfg=node.modConfig?.[key];
    const pModOn=!!(pCfg&&Math.abs(pCfg.depth||0)>=1);
    const pModBtn=button(pModOn?`Mod ${pCfg.depth>0?'+':''}${Math.round(pCfg.depth)}%`:'Mod',()=>{
     this.activeParam=key;
     this.laneSelect.value=key;
     this.modGestureBase=null;
     this.modStripOpen=true;
     this.syncParamLaneHighlights();
     this.syncModStrip();
     this.requestMorphRefresh();
     this.modStrip?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    },{
     class:'xwe-param-mod-btn',
     'data-xwe-param-mod':key,
     'data-mod-active':String(pModOn),
     title:`Modulate ${label} via Env Follower, Brightness, Synced LFO, or Forge Carrier`
    });
    numWrap.append(pModBtn);
   }
   row.append(lblBtn,slider,numWrap);
   this.parametersElement.append(row);
  }
  if(node.type==='denoise'){
   const row=$('div',{class:'xwe-field xwe-param-full','data-xwe-noise-row':'true'});
   row.append($('span',{},node.noiseProfile?'Learned profile: '+fmt(node.noiseProfile.frames/node.noiseProfile.sampleRate,2)+' s of noise':'No learned profile (Auto is used)'),button(node.noiseProfile?'Re-learn from selection':'Learn from selection',()=>this.learnNoiseProfile(node)));
   this.parametersElement.append(row);
  }
  this.curveHint.textContent=`Target: ${fmt(node.targetRange.start/this.doc.sampleRate)}–${fmt(node.targetRange.end/this.doc.sampleRate)} s · ${node.channels==='all'?'L/R linked':node.channels} · Drag points; double-click to delete. Untouched automation uses the constant value.`;
  this.syncModStrip();
 }
 defaultModConfig(){return{source:'env',depth:0,smoothMs:35,shape:'sine',cycles:2,phaseDeg:0,read:'pitch',mode:'replace',invert:false}}
 activeModConfig(create=false){
  const node=this.currentNode(),key=this.activeParam;
  if(!node||!key)return this.defaultModConfig();
  if(!node.modConfig)node.modConfig={};
  if(create&&!node.modConfig[key])node.modConfig[key]=this.defaultModConfig();
  return node.modConfig[key]||this.defaultModConfig();
 }
 toggleModStrip(force){
  this.modStripOpen=typeof force==='boolean'?force:!this.modStripOpen;
  if(this.modStripOpen&&this.fxFocus!=='morph')this.setFxFocus('morph');
  this.syncModStrip();
 }
 buildModStrip(){
  const strip=$('div',{class:'xwe-mod-strip xwe-hidden','data-xwe-mod-strip':'true'});
  const head=$('div',{class:'xwe-mod-head'});
  this.modTitleEl=$('span',{class:'xwe-mod-title'},'◈ Parameter Modulation');
  this.modTargetEl=$('span',{class:'xwe-mod-target','data-xwe-mod-target':'true'},'');
  head.append(this.modTitleEl,this.modTargetEl);
  const row=$('div',{class:'xwe-mod-row'});
  this.modSourceEl=$('select',{'aria-label':'Modulation source','data-xwe-mod-source':'true'});
  this.modSourceEl.append(
   $('option',{value:'env'},'Env Follower'),
   $('option',{value:'bright'},'Brightness'),
   $('option',{value:'lfo'},'Synced LFO'),
   $('option',{value:'carrier'},'Forge Carrier')
  );
  this.modDepthEl=$('input',{type:'range',min:'-100',max:'100',step:'1',value:'0',class:'xwe-mod-range','aria-label':'Modulation depth','data-xwe-mod-depth':'true'});
  this.modDepthReadout=$('span',{class:'xwe-mod-val','data-xwe-mod-depth-val':'true'},'0%');
  const depthWrap=$('label',{class:'xwe-mod-ctrl',title:'Bipolar depth · positive pushes up, negative ducks down'});
  depthWrap.append($('span',{},'Depth'),this.modDepthEl,this.modDepthReadout);

  this.modSmoothEl=$('input',{type:'range',min:'5',max:'250',step:'1',value:'35',class:'xwe-mod-range xwe-mod-range-sm','aria-label':'Follower smoothing','data-xwe-mod-smooth':'true'});
  this.modSmoothVal=$('span',{class:'xwe-mod-val'},'35 ms');
  this.modSmoothWrap=$('label',{class:'xwe-mod-ctrl'});
  this.modSmoothWrap.append($('span',{},'Smooth'),this.modSmoothEl,this.modSmoothVal);

  this.modShapeEl=$('select',{'aria-label':'LFO shape','data-xwe-mod-shape':'true'});
  this.modShapeEl.append(
   $('option',{value:'sine'},'Sine'),
   $('option',{value:'triangle'},'Tri'),
   $('option',{value:'sawDown'},'Saw ↓'),
   $('option',{value:'sawUp'},'Saw ↑'),
   $('option',{value:'step'},'Step')
  );
  this.modCyclesEl=$('input',{type:'range',min:'0.5',max:'16',step:'0.5',value:'2',class:'xwe-mod-range xwe-mod-range-sm','aria-label':'LFO cycles','data-xwe-mod-cycles':'true'});
  this.modCyclesVal=$('span',{class:'xwe-mod-val'},'2×');
  this.modPhaseEl=$('input',{type:'range',min:'0',max:'360',step:'15',value:'0',class:'xwe-mod-range xwe-mod-range-xs','aria-label':'LFO phase','data-xwe-mod-phase':'true'});
  this.modPhaseVal=$('span',{class:'xwe-mod-val'},'0°');
  const cycWrap=$('label',{class:'xwe-mod-ctrl'});
  cycWrap.append($('span',{},'Cyc'),this.modCyclesEl,this.modCyclesVal);
  const phWrap=$('label',{class:'xwe-mod-ctrl'});
  phWrap.append($('span',{},'Ø'),this.modPhaseEl,this.modPhaseVal);
  this.modLfoWrap=$('span',{class:'xwe-mod-group'});
  this.modLfoWrap.append(this.modShapeEl,cycWrap,phWrap);

  this.modCarrierReadEl=$('select',{'aria-label':'Carrier signal','data-xwe-mod-carrier-read':'true'});
  this.modCarrierReadEl.append($('option',{value:'pitch'},'Pitch Contour'),$('option',{value:'energy'},'Energy'));
  this.modCarrierWrap=$('span',{class:'xwe-mod-group'});
  this.modCarrierWrap.append(this.modCarrierReadEl);

  this.modModeEl=$('select',{'aria-label':'Modulation combine mode','data-xwe-mod-mode':'true',title:'Replace overwrites the automation lane; Add modulates on top of your drawn Morph curve'});
  this.modModeEl.append($('option',{value:'replace'},'Replace'),$('option',{value:'add'},'Add to Curve'));

  this.modInvertBtn=button('Inv',()=>{
   const cfg=this.activeModConfig(true);
   cfg.invert=!cfg.invert;
   if(Math.abs(cfg.depth)<1)cfg.depth=60;
   this.applyModulation({commitHistory:true});
  },{class:'xwe-mod-mini','data-xwe-mod-invert':'true','aria-pressed':'false',title:'Invert modulation polarity'});

  this.modClearBtn=button('Clear',()=>this.clearModulation(),{class:'xwe-mod-mini','data-xwe-mod-clear':'true',title:'Clear modulation and flatten this automation lane'});
  this.modNoteEl=$('span',{class:'xwe-mod-note','data-xwe-mod-note':'true'},'');

  const onChange=(autoDepth=false)=>{
   const cfg=this.activeModConfig(true);
   cfg.source=this.modSourceEl.value;
   cfg.depth=Number(this.modDepthEl.value)||0;
   cfg.smoothMs=Number(this.modSmoothEl.value)||35;
   cfg.shape=this.modShapeEl.value;
   cfg.cycles=Number(this.modCyclesEl.value)||2;
   cfg.phaseDeg=Number(this.modPhaseEl.value)||0;
   cfg.read=this.modCarrierReadEl.value;
   cfg.mode=this.modModeEl.value;
   if(autoDepth&&Math.abs(cfg.depth)<1){
    cfg.depth=65;
    this.modDepthEl.value='65';
   }
   this.applyModulation({commitHistory:true});
  };
  this.modSourceEl.addEventListener('change',()=>onChange(true));
  this.modModeEl.addEventListener('change',()=>{this.modGestureBase=null;onChange(true)});
  this.modShapeEl.addEventListener('change',()=>onChange(true));
  this.modCarrierReadEl.addEventListener('change',()=>onChange(true));
  for(const sl of [this.modDepthEl,this.modSmoothEl,this.modCyclesEl,this.modPhaseEl]){
   sl.addEventListener('input',()=>onChange(false));
   sl.addEventListener('change',()=>{this.modGestureBase=null});
  }
  row.append(this.modSourceEl,depthWrap,this.modSmoothWrap,this.modLfoWrap,this.modCarrierWrap,this.modModeEl,this.modInvertBtn,this.modClearBtn);
  strip.append(head,row,this.modNoteEl);
  return strip;
 }
 syncModStrip(){
  if(!this.modStrip)return;
  const node=this.currentNode(),key=this.activeParam;
  const usable=!!(node&&key&&node.type!=='liveRoomEQ'&&node.type!=='offlineEQ');
  const cfg=this.activeModConfig(false);
  const active=usable&&Math.abs(cfg.depth||0)>=1;
  if(this.modToggleBtn){
   this.modToggleBtn.disabled=!usable;
   this.modToggleBtn.setAttribute('aria-pressed',String(this.modStripOpen&&usable));
   this.modToggleBtn.dataset.modActive=String(active);
   this.modToggleBtn.textContent=active?`Mod ${cfg.depth>0?'+':''}${Math.round(cfg.depth)}%`:'Parameter Mod';
  }
  if(this.parametersElement&&node){
   for(const btn of this.parametersElement.querySelectorAll('[data-xwe-param-mod]')){
    const pk=btn.getAttribute('data-xwe-param-mod');
    const pc=node.modConfig?.[pk];
    const on=!!(pc&&Math.abs(pc.depth||0)>=1);
    btn.dataset.modActive=String(on);
    btn.dataset.modFocused=String(pk===key);
    btn.textContent=on?`Mod ${pc.depth>0?'+':''}${Math.round(pc.depth)}%`:'Mod';
   }
  }
  this.modStrip.classList.toggle('xwe-hidden',!(this.modStripOpen&&usable));
  if(!usable)return;
  if(this.modTargetEl){
   const meta=this.paramMeta();
   this.modTargetEl.textContent='→ '+(meta?displayText(meta.label||key):key);
  }
  this.modSourceEl.value=cfg.source||'env';
  this.modDepthEl.value=String(Math.round(cfg.depth||0));
  this.modDepthReadout.textContent=`${cfg.depth>0?'+':''}${Math.round(cfg.depth||0)}%`;
  this.modSmoothEl.value=String(Math.round(cfg.smoothMs||35));
  this.modSmoothVal.textContent=`${Math.round(cfg.smoothMs||35)} ms`;
  this.modShapeEl.value=cfg.shape||'sine';
  this.modCyclesEl.value=String(cfg.cycles||2);
  this.modCyclesVal.textContent=`${cfg.cycles||2}×`;
  this.modPhaseEl.value=String(Math.round(cfg.phaseDeg||0));
  this.modPhaseVal.textContent=`${Math.round(cfg.phaseDeg||0)}°`;
  this.modCarrierReadEl.value=cfg.read||'pitch';
  this.modModeEl.value=cfg.mode||'replace';
  this.modInvertBtn.setAttribute('aria-pressed',String(!!cfg.invert));
  const src=cfg.source||'env';
  this.modSmoothWrap.classList.toggle('xwe-hidden',src!=='env'&&src!=='bright');
  this.modLfoWrap.classList.toggle('xwe-hidden',src!=='lfo');
  this.modCarrierWrap.classList.toggle('xwe-hidden',src!=='carrier');
  if(src==='carrier'){
   const grid=typeof pe!=='undefined'&&pe?.getState?pe.getState()?.spectralData:null;
   const mod=root.__XenWaveModW01;
   const probe=mod&&grid?mod.extractCarrierContour(grid,{steps:16,read:cfg.read}):{hasSignal:false};
   this.modNoteEl.textContent=probe.hasSignal?'Reading live SpectralForge Carrier figure.':'SpectralForge Workbench is currently empty — paint or load a Carrier figure to modulate from it.';
   this.modNoteEl.classList.toggle('xwe-hidden',false);
  }else{
   this.modNoteEl.textContent='';
   this.modNoteEl.classList.toggle('xwe-hidden',true);
  }
 }
 applyModulation({commitHistory=true}={}){
  const mod=root.__XenWaveModW01,node=this.currentNode(),key=this.activeParam,doc=this.doc;
  if(!mod||!node||!key||!doc)return;
  const cfg=this.activeModConfig(true);
  const range=node.targetRange;
  if(!range||range.end<=range.start)return;
  const gestureKey=`${doc.id}:${node.id}:${key}:${cfg.mode}`;
  if(!this.modGestureBase||this.modGestureBase.key!==gestureKey){
   if(commitHistory)this.laneHistory();
   const existing=node.automation[key];
   this.modGestureBase={key:gestureKey,points:existing?.points?existing.points.map(p=>({...p})):null,interpolation:existing?.interpolation||'linear'};
  }
  const depth=clamp((Number(cfg.depth)||0)/100,-1,1);
  const meta=this.paramMeta();
  if(Math.abs(depth)<0.005){
   if(this.modGestureBase.points&&cfg.mode==='add')node.automation[key]={interpolation:this.modGestureBase.interpolation,points:this.modGestureBase.points.map(p=>({...p}))};
   else delete node.automation[key];
   this.invalidate();this.syncModStrip();this.requestMorphRefresh();
   return;
  }
  let signal=null,bipolar=false;
  const steps=96;
  if(cfg.source==='env'){
   signal=mod.analyzeEnvelope(doc.channels,range.start,range.end,doc.sampleRate,{steps,smoothMs:cfg.smoothMs});
  }else if(cfg.source==='bright'){
   signal=mod.analyzeBrightness(doc.channels,range.start,range.end,doc.sampleRate,{steps,smoothMs:cfg.smoothMs});
  }else if(cfg.source==='lfo'){
   signal=mod.generateLfo({steps,shape:cfg.shape,cycles:cfg.cycles,phaseDeg:cfg.phaseDeg});
   bipolar=true;
  }else if(cfg.source==='carrier'){
   const grid=typeof pe!=='undefined'&&pe?.getState?pe.getState()?.spectralData:null;
   const res=mod.extractCarrierContour(grid,{steps,read:cfg.read});
   signal=res.signal;
   if(!res.hasSignal){
    this.syncModStrip();
    this.setStatus('Forge Carrier workbench is empty — paint a figure in SpectralForge to drive modulation.');
    return;
   }
  }
  if(!signal)return;
  const lane=mod.buildAutomationPoints({
   basePoints:this.modGestureBase.points,
   baseValue:Number(node.params[key]),
   signal,
   meta,
   range,
   depth,
   mode:cfg.mode,
   bipolar,
   invert:!!cfg.invert,
   interpolation:this.interpolation?.value||'linear'
  });
  node.automation[key]=lane;
  this.invalidate();
  this.syncModStrip();
  this.requestMorphRefresh();
  const srcLabel=cfg.source==='env'?'Envelope':cfg.source==='bright'?'Brightness':cfg.source==='lfo'?`LFO (${cfg.cycles}×)`:'Forge Carrier';
  this.setStatus(`Mod · ${displayText(meta.label||key)} ← ${srcLabel} (${cfg.depth>0?'+':''}${Math.round(cfg.depth)}%)`);
 }
 clearModulation(){
  const node=this.currentNode(),key=this.activeParam;
  if(!node||!key)return;
  this.laneHistory();
  if(node.modConfig&&node.modConfig[key])node.modConfig[key].depth=0;
  delete node.automation[key];
  this.modGestureBase=null;
  this.invalidate();
  this.syncModStrip();
  this.requestMorphRefresh();
  this.setStatus('Modulation cleared.');
 }
 syncParamLaneHighlights(){
  this.parametersElement?.querySelectorAll?.('[data-xwe-param-row]').forEach(el=>{
   if(el.dataset)el.dataset.laneActive=String(el.dataset.xweParamRow===this.activeParam);
  });
 }
 paramMeta(){const node=this.currentNode(),effect=registry().find(x=>x.type===node?.type);return definitions(effect).find(([key])=>key===this.activeParam)?.[1]||{min:0,max:1,default:0}}
 activeLane(create=false){const node=this.currentNode();if(!node||!this.activeParam)return null;if(create&&!node.automation[this.activeParam])node.automation[this.activeParam]={points:[],interpolation:'linear'};return node.automation[this.activeParam]}
 laneHistory(){const node=this.currentNode();if(!node)return;this.curveHistory||=[];this.curveHistory.push({id:node.id,param:this.activeParam,lane:this.activeLane()?JSON.parse(JSON.stringify(this.activeLane())):null});if(this.curveHistory.length>40)this.curveHistory.shift()}
 laneUndo(){const item=this.curveHistory?.pop();if(!item)return;const node=this.nodes.find(x=>x.id===item.id);if(!node)return;if(item.lane)node.automation[item.param]=item.lane;else delete node.automation[item.param];this.activeNode=node.id;this.activeParam=item.param;this.invalidate();this.refresh()}
 lanePaste(){if(!laneClipboard||!this.currentNode())return;this.laneHistory();const node=this.currentNode(),points=laneClipboard.points||[],lo=points[0]?.frame??node.targetRange.start,hi=points[points.length-1]?.frame??node.targetRange.end,meta=this.paramMeta();node.automation[this.activeParam]={interpolation:laneClipboard.interpolation,points:points.map(p=>({frame:Math.round(node.targetRange.start+(p.frame-lo)/Math.max(1,hi-lo)*(node.targetRange.end-node.targetRange.start-1)),value:clamp(p.value,meta.min,meta.max)}))};this.invalidate();this.requestMorphRefresh()}
 normalized(value,meta){const lo=meta.min??0,hi=meta.max??1;return (meta.scale==='log'||meta.log===true)&&lo>0?Math.log(clamp(value,lo,hi)/lo)/Math.log(hi/lo):(value-lo)/Math.max(1e-12,hi-lo)}
 denormalized(value,meta){const lo=meta.min??0,hi=meta.max??1;return (meta.scale==='log'||meta.log===true)&&lo>0?lo*Math.pow(hi/lo,value):lo+(hi-lo)*value}
 requestMorphRefresh(){this.options.onViewChange?.()}
 // W04: small data adapter only. G$ (shared MWCM) owns every curve gesture, brush,
 // warp, visual and undo button. W01 remains the owner of offline PCM automation.
 nativeMorphBinding(){
  const node=this.currentNode(),key=this.activeParam,host=this.nativeMorphHost;
  if(!this.overlay||!host||!node||!key||!this.doc)return null;
  const meta=this.paramMeta(),range=node.targetRange;
  if(range.end<=range.start)return null;
  const base=Number(node.params[key]),center=clamp(this.normalized(base,meta),0,1);
  const min=Math.max(0,Number.isFinite(meta.min)?meta.min:0),max=Number.isFinite(meta.max)?meta.max:1;
  const toSigned=value=>{const n=clamp(this.normalized(value,meta),0,1);return clamp(n>=center?(n-center)/Math.max(1e-7,1-center):(n-center)/Math.max(1e-7,center),-1,1)};
  const toValue=value=>this.denormalized(clamp(center+(value>=0?(1-center)*value:center*value),0,1),meta);
  const lane=node.automation[key],points=lane?.points?.slice().sort((a,b)=>a.frame-b.frame)||[];
  const read=count=>{
   if(!points.length)return new Array(count).fill(0);
   let index=0;
   return Array.from({length:count},(_,j)=>{
    const frame=range.start+(range.end-range.start-1)*j/Math.max(1,count-1);
    while(index+1<points.length&&points[index+1].frame<=frame)index++;
    const a=points[index],b=points[index+1];
    if(frame<=points[0].frame)return toSigned(points[0].value);
    if(!b||lane.interpolation==='hold')return toSigned(a.value);
    const t=clamp((frame-a.frame)/Math.max(1,b.frame-a.frame),0,1);
    return toSigned(this.denormalized(this.normalized(a.value,meta)*(1-t)+this.normalized(b.value,meta)*t,meta));
   });
  };
  return {host,key:this.doc.id+':'+node.id+':'+key,title:(displayText(meta.label||key))+' · Morph',expand:()=>this.setFxFocus('morph'),read,
   capture:()=>this.laneHistory(),undo:()=>this.laneUndo(),canUndo:!!this.curveHistory?.length,
   commit:(signed,message)=>{
    if(!this.nodes.includes(node)||!this.overlay)return;
    const values=Array.from(signed||[]);
    if(values.length<2)return;
    const steps=new Map();
    for(let j=0;j<values.length;j++){
     const frame=Math.round(range.start+(range.end-range.start-1)*j/(values.length-1));
     steps.set(frame,{frame,value:clamp(toValue(clamp(Number(values[j])||0,-1,1)),meta.min,meta.max)});
    }
    if(values.every(v=>Math.abs(Number(v)||0)<1e-7))delete node.automation[key];
    else node.automation[key]={interpolation:lane?.interpolation||'linear',points:[...steps.values()]};
    this.invalidate();this.setStatus('MWCM · '+(message||`${displayText(meta.label||key)} painted`));this.requestMorphRefresh();
   }};
 }
 async render(){
  // A caret is not a purple selection; never render an invisible old target.
  if(this.doc.selection.end<=this.doc.selection.start)throw Error('No active time range · select a purple region before Preview FX or Apply.');
  this.syncFxTargetsToSelection();
  this.abort('replace');
  const token=++this.renderToken,controller=new AbortController();this.controller=controller;
  const doc=this.doc,nodes=this.bypass?[]:this.offlineDSPNodes();
  this.beginComputeFeedback(token);
  try{
   if(this.paint?.dirty&&!this.paint?.bypassPreview&&this.paint?.needsRender?.()){
    this.setStatus('Finishing spectral render before Offline FX…');
    const spOk=await this.paint.ensureRendered();
    if(controller.signal.aborted||token!==this.renderToken)throw new DOMException('Outdated render discarded.','AbortError');
    if(!spOk&&this.paint?.dirty)throw Error('Spectral render failed before Offline FX preview.');
   }
   const scope=this.renderScope();
   const srcChannels=(this.paint?.previewChannels?.())||doc.channels;
   this.setStatus('Offline rendering…');
   const result=await dsp().render({jobId:'w01-'+(++serial),documentId:doc.id,revision:doc.revision,sampleRate:doc.sampleRate,channels:srcChannels,range:this.range(),nodes:JSON.parse(JSON.stringify(nodes)),tailMode:this.tailSelect?.value||'extend'},{signal:controller.signal,onProgress:p=>{
    if(token!==this.renderToken||!this.progressElement||this.computeJob?.token!==token)return;
    const n=typeof p==='number'?p:(p.progress||0);
    this.progressElement.value=Math.max(0,Math.min(1,n));
   }});
   if(controller.signal.aborted||!this.scopeMatches(scope))throw new DOMException('Outdated render discarded.','AbortError');
   this.lastResult=result;this.lastResultScope=scope;this.setStatus('Offline render ready · '+result.frames+' frames.');return result;
  }finally{
   if(this.controller===controller)this.controller=null;
   this.finishComputeFeedback(token);
  }
 }
 canUndoDocument(){return !!this.paint?.canUndo()||!!this.doc?.history?.past?.length||!!this.maskUndo?.length}
 takeMaskUndo(){const top=this.maskUndo?.[this.maskUndo.length-1];if(top==null||top.at<(this.doc?.history?.past?.length||0))return false;this.maskUndo.pop();globalThis.dispatchEvent(new CustomEvent('xensonar:mask-undo-run'));
  /* UNDO-MASK-03: a stray click collapses the mask to a caret only in THIS editor (the host still holds the old loop); the editor's own selection is put back too */
  if(this.doc&&Number.isFinite(top.start)&&Number.isFinite(top.end)&&top.end>top.start&&top.end<=this.doc.frames){this.doc=core().setSelection(this.doc,top.start,top.end);this.refresh(false);this.applySelection();this.options.onViewChange?.()}
  this.setStatus('Loop mask / bar count restored (undo).');if(this.undoApplyButton)this.undoApplyButton.disabled=!this.canUndoDocument();return true}
 async undoDocument(){if(this.canUndoDocument())await this.runEdit('undo');else this.setStatus('Nothing to undo.')}
 async applyChain(){try{
  if(this.paint?.dirty){
   if(!this.nodes?.length){await this.paint.apply();return}
   if(!await this.commitPendingSpectral('Apply / Bake'))return;
  }
  const result=this.cachedRender()||await this.render();
  if(!this.cachedRender()||this.cachedRender()!==result)throw new DOMException('Selection or FX changed during rendering.','AbortError');
  const next=core().commitRender(this.doc,result);
  await this.publish(next,this.activeWorkspace==='scratch'?'Effect chain applied to scratchpad':'Effect chain applied to project',{consumeChain:true});
 }catch(error){if(error.name!=='AbortError')this.setStatus(error.message)}}

 invalidatePlayheadGeo(){
  this.loopClockGeo=null;
  for(const entry of this.playheadElements||[])entry.geo=null;
 }
 attachPlayheadGeoObserver(canvases){
  if(this._phGeoCleanup)return;
  const inv=()=>this.invalidatePlayheadGeo();
  const ro=typeof root.ResizeObserver==='function'?new root.ResizeObserver(inv):null;
  const observed=new Set();
  for(const c of canvases||[]){
   if(!c)continue;
   if(ro&&!observed.has(c)){try{ro.observe(c);observed.add(c)}catch{}}
   if(c.parentElement&&ro&&!observed.has(c.parentElement)){try{ro.observe(c.parentElement);observed.add(c.parentElement)}catch{}}
  }
  root.addEventListener?.('resize',inv,{passive:true});
  this._phObserved=observed;
  this._phGeoCleanup=()=>{this._phObserved=null;ro?.disconnect();root.removeEventListener?.('resize',inv);this._phGeoCleanup=null};
 }
 detachPlayheadGeoObserver(){this._phGeoCleanup?.()}
 ensurePlayheads(){
  const canvases=this.activeWorkspace==='scratch'?[this.scratchCanvas]:[this.options.overviewCanvas,this.options.detailCanvas];
  if(this.playheadElements?.length===canvases.length&&this.playheadElements.every((entry,i)=>entry.canvas===canvases[i]))return;
  for(const entry of this.playheadElements||[])entry.el.remove();
  this.playheadElements=[];
  this.detachPlayheadGeoObserver();
  for(const canvas of canvases){
   if(!canvas?.parentElement)continue;
   const parent=canvas.parentElement;
   if(!parent.classList.contains('xwe-playhead-owner'))parent.classList.add('xwe-playhead-owner');
   const el=$('div',{class:'xwe-playhead','data-active':'false','aria-hidden':'true'});
   const time=canvas===this.options.detailCanvas?$('span',{class:'xwe-playhead-time'}):null;if(time){if(typeof document.createTextNode==='function')time.append(document.createTextNode(''));el.append(time)}
   parent.append(el);this.playheadElements.push({canvas,parent,el,time,lastLabel:''});
  }
  this.attachPlayheadGeoObserver(canvases);
 }
 clearPlayheads(){
  if(this.transportRaf!=null){root.cancelAnimationFrame(this.transportRaf);this.transportRaf=null}
  this.transport=null;
  for(const entry of this.playheadElements||[])entry.el.remove();
  this.playheadElements=[];
  this.syncPlayButtonUI();
 }
 updatePlayheads(rafMs){
  const t=this.transport;
  if(!t||!this.audioNode||!this.overlay)return;
  const ctx=this.audioContext,vc=globalThis.__XenVisualClock;
  let clock;
  if(vc&&t.vclk){
   clock=vc.step(t.vclk,ctx,t.startAudioTime,rafMs);
  }else{
   const ctxNow=ctx.currentTime,ctxElapsed=Math.max(0,ctxNow-t.startAudioTime);
   const perfNow=(Number.isFinite(rafMs)?rafMs:performance.now())*.001;
   clock=ctxElapsed;
   if(ctx.state==='running'){
    if(!Number.isFinite(t.startPerf)){t.startPerf=perfNow;t.lastPerf=perfNow;t.smoothClock=ctxElapsed;t.rate=1}
    if(perfNow<t.startPerf){t.lastPerf=perfNow;t.smoothClock=0;clock=0}
    else{
     const prev=Math.max(t.startPerf,t.lastPerf),dt=Math.max(0,Math.min(.1,perfNow-prev));
     t.lastPerf=perfNow;
     let next=t.smoothClock+dt*(t.rate||1);
     const err=ctxElapsed-next;
     if(err>.35||err<-1.5){next=ctxElapsed;t.rate=1}
     else if(err<-.04){t.rate=Math.max(.25,Math.min(.95,1+err*2));next=Math.max(t.smoothClock,t.smoothClock+dt*t.rate)}
     else if(err>.04){t.rate=Math.max(1.02,Math.min(1.4,1+err*1.2));next=Math.max(t.smoothClock,t.smoothClock+dt*t.rate)}
     else{t.rate=1}
     t.smoothClock=next;clock=next;
    }
   }else{t.lastPerf=perfNow;t.smoothClock=ctxElapsed;t.rate=1}
  }
  const at=Math.min(t.endFrame,t.startFrame+clock*t.sampleRate);
  const owner=this.doc;
  if(!owner)return;
  const entries=this.playheadElements||[];
  /* Measure geometry ONLY on start or resize (zero forced layout reads during 60/120 Hz playback!) */
  for(const entry of entries){
   // Hidden canvases stay zero-sized until ResizeObserver invalidates the cache.
   if(!entry.geo||((!entry.geo.w||!entry.geo.h)&&!this._phObserved?.has(entry.canvas))){
    const {canvas,parent}=entry,c=canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
    entry.geo={dx:c.left-p.left+(parent.scrollLeft||0),dy:c.top-p.top+(parent.scrollTop||0),w:c.width,h:c.height};
   }
  }
  const snap=vc?vc.snapPx:(v=>v);
  for(const entry of entries){
   const {canvas,el,time}=entry,g=entry.geo;
   if(!g||!g.w||!g.h){
    if(entry.lastVisible){entry.lastVisible=false;el.dataset.active='false';el.style.display='none'}
    continue;
   }
   // Upper wave is the entire source; lower wave is the currently zoomed viewport.
   const overview=canvas===this.options.overviewCanvas;
   const scratch=canvas===this.scratchCanvas;
   /* PLAYHEAD-SCALE-01: the upper (overview) and the Scratchpad canvas show the DOCUMENT (0 .. doc.frames). t.sourceFrames is the length of what is playing: with an effect chain whose
      echo / reverb tail extends the render it is LONGER than the document, so the playhead ran too early on these canvases (the lower, viewport based one was right). Only the A · Original
      comparison plays a buffer of another length and keeps its own length. */
   const docFrames=t.mode==='original'?t.sourceFrames:Math.max(1,owner.frames);
   const min=scratch?0:overview?0:owner.viewport.start,max=scratch?docFrames:overview?docFrames:owner.viewport.end;
   const ratio=(at-min)/Math.max(1,max-min);
   const visible=ratio>=0&&ratio<=1;
   if(entry.lastVisible!==visible){entry.lastVisible=visible;el.dataset.active=String(visible);el.style.display=visible?'block':'none'}
   if(visible){
    const px=snap(g.dx+g.w*Math.max(0,Math.min(1,ratio))),py=snap(g.dy);
    if(entry.lastPx!==px||entry.lastPy!==py){entry.lastPx=px;entry.lastPy=py;el.style.transform=`translate3d(${px}px,${py}px,0)`}
    if(entry.lastH!==g.h){entry.lastH=g.h;el.style.height=g.h+'px'}
    if(time){
     const label=clockLabel(at/t.sampleRate);
     if(entry.lastLabel!==label){entry.lastLabel=label;if(time.firstChild&&time.firstChild.nodeType===3)time.firstChild.nodeValue=label;else time.textContent=label}
    }
   }
  }
  this.transportRaf=root.requestAnimationFrame(ts=>this.updatePlayheads(ts));
 }
 startPlayhead(mode,range,sr,frames,startAt){
  this.ensurePlayheads();
  for(const entry of this.playheadElements||[]){entry.geo=null;entry.lastH=-1;entry.lastTop=NaN;entry.lastVisible=null;entry.lastPx=NaN;entry.lastPy=NaN;entry.lastLabel=''}
  const vc=globalThis.__XenVisualClock;
  const startAudioTime=Number.isFinite(startAt)?startAt:this.audioContext.currentTime;
  if(vc&&this.transport?.vclk)vc.invalidateAnchor?.(this.transport.vclk,this.audioContext,startAudioTime);
  try{root.__XenRuntimeHygiene?.audioContextRegistry?.register?.(this.audioContext,{owner:'wave-editor-preview',kind:'preview',sampleRate:this.audioContext?.sampleRate,sinkId:this.audioContext?.sinkId||'default'})}catch{}
  const perfNow=performance.now()*.001,lead=Math.max(0,startAudioTime-this.audioContext.currentTime);
  const vclk=vc?vc.create(this.audioContext,startAudioTime):null;
  this.transport={mode,startAudioTime,startFrame:range.start,endFrame:range.end,sampleRate:sr,sourceFrames:frames,startPerf:perfNow+lead,lastPerf:perfNow,smoothClock:0,rate:1,vclk};
  this.syncPlayButtonUI();
  this.updatePlayheads(perfNow*1000);
 }
 stopAudio(opts={}){this.stopDetailRepair?.();this.stopStructureTransfer?.();this._previewPreparing=false;this._activePreviewBuffer=null;const stopTok=this.playToken=(this.playToken||0)+1;if(this.audioNode){const old=this.audioNode,oldGain=this.audioGain,oldStopGain=this.audioStopGain,ctx=this.audioContext;this.audioNode=null;this.audioGain=null;this.audioStopGain=null;try{old.onended=null}catch{}const canFade=oldStopGain&&ctx&&ctx.state==='running'&&typeof oldStopGain.gain?.setValueAtTime==='function'&&typeof oldStopGain.gain?.linearRampToValueAtTime==='function';if(canFade){try{const t0=ctx.currentTime+.008;oldStopGain.gain.setValueAtTime(1,t0);oldStopGain.gain.linearRampToValueAtTime(0,t0+.012);old.stop(t0+.018);root.setTimeout(()=>{try{old.disconnect()}catch{}try{oldGain?.disconnect()}catch{}try{oldStopGain?.disconnect()}catch{}},80)}catch{try{old.stop()}catch{}try{old.disconnect()}catch{}try{oldGain?.disconnect()}catch{}try{oldStopGain?.disconnect()}catch{}}}else{try{old.stop()}catch{}try{old.disconnect()}catch{}try{oldGain?.disconnect()}catch{}try{oldStopGain?.disconnect()}catch{}}}if(!opts.keepGridPreview)this.paint?.stopGridPreview?.();if(!opts.keepDonorPreview)this.paint?.stopDonorPreview?.();if(!opts.keepLoupe)this.paint?.loupeStop?.();this.clearPlayheads();if(!opts.keepContext&&this.audioContext){const ctx=this.audioContext;root.setTimeout(()=>{if(this.playToken===stopTok&&!this.audioNode&&this.audioContext===ctx)ctx.suspend?.()},1200)}}
 /* PLAYHEAD-CLOCK: the running time above the Forge loop playhead (drawn on the canvas) as the same floating label the editor playhead carries */
 setLoopClock(sec){
  const canvas=this.options.detailCanvas,doc=this.doc;let el=this.loopClockEl;
  /* SEEK-JUMP-01: the clock label was removed / re-inserted (and display:none/block) around every jump of the playhead; each of those flips changed the height of the whole Import panel by ~12 px,
     so the picture jumped up and down for a frame on every Taktometer click. It now stays in the DOM and is only hidden by visibility (the geometry does not change). */
  if(sec==null||!Number.isFinite(sec)||!canvas?.parentElement||!doc?.viewport){if(el&&el.isConnected&&el.style.visibility!=='hidden')el.style.visibility='hidden';return}
  const parent=canvas.parentElement,view=doc.viewport,ratio=(sec*doc.sampleRate-view.start)/Math.max(1,view.end-view.start);
  if(ratio<0||ratio>1){if(el&&el.style.visibility!=='hidden')el.style.visibility='hidden';return}
  if(!el||!el.isConnected){el=this.loopClockEl=$('span',{class:'xwe-playhead-time xwe-loop-clock','aria-hidden':'true'});if(typeof document.createTextNode==='function')el.append(document.createTextNode(''));parent.classList.add('xwe-playhead-owner');parent.append(el);this.loopClockGeo=null;this.attachPlayheadGeoObserver([this.options.overviewCanvas,canvas])}
  /* SEEK-JANK-02: zero layout reads (no getBoundingClientRect/clientWidth/scrollLeft) inside the 60/120 Hz rAF hotpath; geometry is measured once and invalidated by ResizeObserver/resize. */
  let g=this.loopClockGeo;
  if(!g||!g.w||!g.h||g.parent!==parent){const c=canvas.getBoundingClientRect(),pr=parent.getBoundingClientRect();g=this.loopClockGeo={parent,dx:c.left-pr.left+(parent.scrollLeft||0),dy:c.top-pr.top+(parent.scrollTop||0),w:c.width,h:c.height}}
  const vc=globalThis.__XenVisualClock,snap=vc?vc.snapPx:(v=>v);
  const tx=snap(g.dx+g.w*ratio),ty=snap(g.dy-22);
  if(el.style.display!=='block')el.style.display='block';if(el.style.visibility!=='visible')el.style.visibility='visible';
  const label=clockLabel(sec);
  if(el.__lastLabel!==label){el.__lastLabel=label;if(el.firstChild&&el.firstChild.nodeType===3)el.firstChild.nodeValue=label;else el.textContent=label}
  if(el.__tx!==tx||el.__ty!==ty){el.__tx=tx;el.__ty=ty;el.style.transform=`translate3d(${tx}px,${ty}px,0) translateX(-50%)`}
  if(g.h>0&&el.__ph!==g.h){el.__ph=g.h;el.style.setProperty('--xwe-ph',(g.h+8)+'px')}/* per ELEMENT: a re-created label must get the playhead-line height too (the green line vanished otherwise) */
 }
 syncPlayButtonUI(){
  const btn=this.playButton;
  if(!btn)return;
  const mode=this.playMode==='loop'?'loop':'play';
  const active=!!(this.audioNode||this._previewPreparing||this.loopPlaying);
  btn.dataset.playMode=mode;
  if(this._previewPreparing){
   btn.dataset.rendering='true';
   setIconButtonContent(btn,'stop','Rendering…');
   btn.setAttribute('aria-pressed','true');
   btn.setAttribute('aria-label','Stop rendering preview');
   btn.title='Finishing spectral render · click to cancel · right-click switches Play / Loop mode';
   return;
  }
  delete btn.dataset.rendering;
  if(active){
   setIconButtonContent(btn,'stop','Stop');
   btn.setAttribute('aria-pressed','true');
   btn.setAttribute('aria-label',this.loopPlaying?'Stop Loop':'Stop Playback');
   btn.title=(this.loopPlaying?'Loop active · click to stop':'Playing · click to stop')+' · right-click to switch Play ⇄ Loop mode';
  }else if(mode==='loop'){
   setIconButtonContent(btn,'loop','Loop');
   btn.setAttribute('aria-pressed','false');
   btn.setAttribute('aria-label','Loop Audio (right-click for Play)');
   btn.title='Loop the purple selection mask (or from the yellow caret to the end) · Right-click to switch to Play (once)';
  }else{
   setIconButtonContent(btn,'play','Play');
   btn.setAttribute('aria-pressed','false');
   btn.setAttribute('aria-label','Play Audio (right-click for Loop)');
   btn.title='Play the selection once (from caret to end when no range is selected) · Right-click to switch to Loop';
  }
 }
 triggerLoopPlay(){
  if(this.audioNode||this._previewPreparing)this.stopAudio();
  let rangeOverride=null;
  if(this.doc&&this.activeWorkspace!=='scratch'&&this.doc.selection.start===this.doc.selection.end&&this.doc.frames>0){
   const sr=this.doc.sampleRate||44100,total=this.doc.frames/sr,caret=clamp(this.doc.selection.start/sr,0,total),startSec=caret>=total-.05?0:caret;
   rangeOverride={startSec,durationSec:Math.max(.05,total-startSec)};
  }
  return this.options.onLoopPlay?.(rangeOverride);
 }
 togglePlayTransport(){
  if(this.audioNode||this._previewPreparing){this.stopAudio();this.setStatus('Playback stopped.');return}
  if(this.loopPlaying){return this.triggerLoopPlay()}
  if(this.playMode==='loop'){return this.triggerLoopPlay()}
  return this.playSelection();
 }
 togglePlayMode(e){
  e.preventDefault();e.stopPropagation();
  if(this.audioNode||this._previewPreparing)this.stopAudio();
  if(this.loopPlaying){this.options.stopSourcePreview?.();this.loopPlaying=false}
  this.playMode=this.playMode==='loop'?'play':'loop';
  viewPrefs.playMode=this.playMode;saveViewPrefs();
  this.syncPlayButtonUI();
  this.setStatus(this.playMode==='loop'?'Transport mode: Loop · left-click to loop, right-click for Play.':'Transport mode: Play · left-click to play once, right-click for Loop.');
 }
 setLoopPlaying(on){this.loopPlaying=!!on;this.syncPlayButtonUI()}
 toggleSendPopover(){if(this.sendPopover)this.closeSendPopover();else this.openSendPopover()}
 closeSendPopover(){
  this.sendBridgeUnsub?.();this.sendBridgeUnsub=null;
  if(this.sendOutside){document.removeEventListener('pointerdown',this.sendOutside,true);this.sendOutside=null}
  this.sendPopover?.remove();this.sendPopover=null;
  this.sendButton?.setAttribute('aria-expanded','false');
 }
 sendMaskMetrics(){
  const doc=this.activeWorkspace==='scratch'?this.projectContext?.doc:this.doc;
  const sr=doc?.sampleRate||44100;
  if(doc&&doc.frames>0&&doc.selection&&doc.selection.end>doc.selection.start){
   const startSec=doc.selection.start/sr,endSec=doc.selection.end/sr;
   return {hasMask:true,startSec,endSec,durationSec:Math.max(0,endSec-startSec),startFrame:doc.selection.start,endFrame:doc.selection.end,sampleRate:sr};
  }
  const bridgeState=this.options.sendBridge?.getState?.();
  if(bridgeState?.hasMask&&Number.isFinite(bridgeState.maskSec)&&bridgeState.maskSec>0){
   const startSec=Number(bridgeState.maskStartSec)||0,durationSec=bridgeState.maskSec;
   return {hasMask:true,startSec,endSec:startSec+durationSec,durationSec,startFrame:Math.round(startSec*sr),endFrame:Math.round((startSec+durationSec)*sr),sampleRate:sr};
  }
  return {hasMask:false,startSec:0,endSec:0,durationSec:0,startFrame:0,endFrame:0,sampleRate:sr};
 }
 openSendPopover(){
  if(!this.dialog||!this.sendButton)return;
  this.closeMenu();this.closeMixPane();this.closeSendPopover();
  const bridge=this.options.sendBridge||null;
  const pane=$('div',{class:'xwe-send-popover',role:'dialog','aria-label':'Send','data-xwe-send-popover':'true'});
  this.sendPopover=pane;
  this.sendButton.setAttribute('aria-expanded','true');
  const head=$('div',{class:'xwe-send-head'});
  const headText=$('div',{class:'xwe-send-head-text'});
  headText.append($('h3',{},'Send'));
  const rangeEl=$('div',{class:'xwe-send-range','data-xwe-send-range':'true'});
  headText.append(rangeEl);
  const closeBtn=button('×',()=>{this.closeSendPopover();this.sendButton?.focus({preventScroll:true})},{class:'xwe-send-close','aria-label':'Close Send menu',title:'Close (Esc)'});
  head.append(headText,closeBtn);
  const nameWrap=$('label',{class:'xwe-send-name-field'});
  nameWrap.append($('span',{class:'xwe-send-name-label'},'Title'));
  const nameInput=$('input',{type:'text',class:'xwe-send-name-input','data-xwe-send-title':'true','aria-label':'Name Loop or Sample',placeholder:bridge?.getState?.()?.placeholder||'Name for loop / sample'});
  nameInput.value=bridge?.getTitle?.()??'';
  nameInput.addEventListener('input',()=>bridge?.setTitle?.(nameInput.value));
  nameWrap.append(nameInput);
  /* SEND-MT-01: ONE scope for every target in this menu — the purple Mask (default) or the Full Track */
  const scopeWrap=$('div',{class:'xwe-send-scope-row'});
  scopeWrap.append($('span',{class:'xwe-send-name-label'},'Send'));
  const scopeSeg=$('div',{class:'xwe-send-scope',role:'group','aria-label':'Send the purple Mask or the Full Track','data-xwe-send-scope-group':'true'});
  const scopeBtns=[['mask','Mask','Only the purple mask selection'],['full','Full Track','The entire track']].map(([v,l,t])=>button(l,()=>{this.sendScope=v;setFeedback('');this.syncSendPopover()},{class:'xwe-send-scope-btn','data-xwe-send-scope':v,'aria-pressed':'false',title:t}));
  scopeSeg.append(...scopeBtns);scopeWrap.append(scopeSeg);
  const unbakedBanner=$('div',{class:'xwe-send-warn','data-xwe-send-unbaked':'true',hidden:true},'Unbaked spectral strokes or FX chain are not included until Apply / Bake.');
  const feedbackEl=$('div',{class:'xwe-send-feedback',role:'status','aria-live':'polite','data-xwe-send-feedback':'true',hidden:true});
  const setFeedback=(msg,kind='ok')=>{if(!feedbackEl)return;if(!msg){feedbackEl.hidden=true;feedbackEl.textContent='';return}feedbackEl.hidden=false;feedbackEl.dataset.kind=kind;feedbackEl.textContent=msg};
  const makeRow=(key,label,sub,tone,iconKey,onRun)=>{
   const btn=$('button',{type:'button',class:'xwe-send-row','data-xwe-send-action':key,'data-tone':tone});
   const icon=$('span',{class:'xwe-send-row-icon','aria-hidden':'true','data-xwe-send-icon':iconKey});
   icon.innerHTML=WAVE_UI_ICONS[iconKey]||'';
   const main=$('span',{class:'xwe-send-row-main'},label);
   const meta=$('span',{class:'xwe-send-row-sub'},sub);
   const state=$('span',{class:'xwe-send-row-state','aria-hidden':'true'});
   btn.append(icon,main,meta,state);
   btn.addEventListener('click',async()=>{
    if(btn.disabled)return;
    btn.dataset.pending='true';state.textContent='…';
    try{
     const ok=await onRun();
     if(ok!==false){
      state.textContent='✓';btn.dataset.done='true';
      setFeedback(label+' sent.','ok');
      root.setTimeout(()=>{if(btn.isConnected){delete btn.dataset.done;if(state.textContent==='✓')state.textContent=''}},1800);
     }else{
      state.textContent='';
     }
    }catch(error){
     state.textContent='';
     setFeedback(String(error?.message||error||'Send failed.'),'err');
    }finally{
     delete btn.dataset.pending;
     this.syncSendPopover();
    }
   });
   return {btn,icon,main,meta,state};
  };
  const secRooms=$('div',{class:'xwe-send-section'});
  secRooms.append($('div',{class:'xwe-send-section-title'},'Rooms & Tracks'));
  const scope=()=>this.sendScope==='full'?'full':'mask';
  const prepSpectralSend=async(fn)=>{
   if(this.paint?.dirty&&!this.paint?.bypassPreview){
    const ok=await this.paint.ensureRendered?.();
    if(ok===false)return;
    await this.paint.flushAutoSaveDraft?.();
   }
   return fn?.();
  };
  const rowStable=makeRow('stable-loop','Send as Stable Loop','Material Track · Live Room','amber','sendStable',()=>prepSpectralSend(()=>bridge?.sendStableLoop?.(scope())));
  const rowPink=makeRow('pink-track','Send as Pink Track','Melodic Loop · direct audio lane','pink','sendPink',()=>prepSpectralSend(()=>bridge?.sendPinkTrack?.(scope())));
  const rowRoot=makeRow('root-follow','Use as Root Follow Loop','Root Follow · harmonic anchor','violet','sendRoot',()=>prepSpectralSend(()=>bridge?.sendRootFollow?.(scope())));
  const rowMt=makeRow('multitrack','Send to Multitrack','Room V · new track','sky','sendMultitrack',()=>scope()==='full'?this.sendToMultitrack():this.sendMaskToMultitrack());
  secRooms.append(rowStable.btn,rowPink.btn,rowRoot.btn,rowMt.btn);

  const secLib=$('div',{class:'xwe-send-section'});
  secLib.append($('div',{class:'xwe-send-section-title'},'Sample & Library · Length-Checked'));
  const rowSample=makeRow('save-sample','Save as Sample','Melodic Loop · Wave Starter · max 5.0 s','violet','sendSample',()=>bridge?.saveAsSample?.(scope()));
  const rowDonor=makeRow('donor-library','Add to Donor Library','Timbre donor reference · max 8.0 s','cyan','sendDonor',()=>bridge?.addToDonorLibrary?.(scope()));
  secLib.append(rowSample.btn,rowDonor.btn);

  const secCarrier=$('div',{class:'xwe-send-section'});
  secCarrier.append($('div',{class:'xwe-send-section-title'},'Spectral Forge Carrier'));
  const carrierSplit=$('div',{class:'xwe-send-carrier-split'});
  const carrierBtn=$('button',{type:'button',class:'xwe-send-row xwe-send-carrier-btn','data-xwe-send-action':'transform-carrier','data-tone':'ember'});
  const carrierIcon=$('span',{class:'xwe-send-row-icon','aria-hidden':'true','data-xwe-send-icon':'sendCarrier'});
  carrierIcon.innerHTML=WAVE_UI_ICONS.sendCarrier;
  const carrierMain=$('span',{class:'xwe-send-row-main'},'Transform to Carrier');
  const carrierSub=$('span',{class:'xwe-send-row-sub'},'Extract pitch lines from purple mask');
  const carrierState=$('span',{class:'xwe-send-row-state','aria-hidden':'true'});
  carrierBtn.append(carrierIcon,carrierMain,carrierSub,carrierState);
  carrierBtn.addEventListener('click',()=>{
   const st=bridge?.getState?.();
   if(st?.carrierBusy)bridge?.cancelCarrier?.();
   else void bridge?.transformToCarrier?.(this.sendScope==='full'?'full':'mask');
  });
  const filterBtn=button('Filter ▾',()=>{
   this.sendFilterOpen=!this.sendFilterOpen;
   this.syncSendPopover();
   this.positionSendPopover();
  },{class:'xwe-send-filter-toggle','data-xwe-send-carrier-filter-toggle':'true','aria-expanded':String(!!this.sendFilterOpen),title:'Pitch detection filters for Transform to Carrier'});
  carrierSplit.append(carrierBtn,filterBtn);

  const filterBox=$('div',{class:'xwe-send-carrier-filter','data-xwe-send-carrier-filter':'true',hidden:!this.sendFilterOpen});
  const filterGrid=$('div',{class:'xwe-send-filter-grid'});
  const makeSlider=(key,label,min,max,step,fmtVal)=>{
   const wrap=$('label',{class:'xwe-send-filter-field'});
   const top=$('span',{class:'xwe-send-filter-top'});
   const lbl=$('span',{},label);
   const out=$('output',{},'');
   top.append(lbl,out);
   const inp=$('input',{type:'range',min:String(min),max:String(max),step:String(step),'aria-label':label,'data-xwe-carrier-setting':key});
   inp.addEventListener('input',()=>{
    const next=Number(inp.value);
    out.textContent=fmtVal(next);
    bridge?.updateCarrierSettings?.({[key]:next});
   });
   wrap.append(top,inp);
   filterGrid.append(wrap);
   return {inp,out,fmtVal};
  };
  const sliders={
   voices:makeSlider('voices','Max simultaneous notes',1,6,1,v=>String(v)),
   noiseDb:makeSlider('noiseDb','Noise threshold',-70,-20,1,v=>v+' dB'),
   strictness:makeSlider('strictness','Detection strictness',0,1,.05,v=>Math.round(v*100)+' %'),
   minimumMs:makeSlider('minimumMs','Min note length',40,240,10,v=>v+' ms')
  };
  const regWrap=$('label',{class:'xwe-send-filter-field xwe-send-filter-range'});
  regWrap.append($('span',{class:'xwe-send-filter-top'},'Pitch range'));
  const regSelect=$('select',{'aria-label':'Pitch range','data-xwe-carrier-setting':'register'});
  for(const [val,txt] of [['standard','Voice / guitar · 65–1600 Hz'],['deep','Low · 35–1200 Hz'],['high','High · 100–3000 Hz']])regSelect.append($('option',{value:val},txt));
  regSelect.addEventListener('change',()=>bridge?.updateCarrierSettings?.({register:regSelect.value}));
  regWrap.append(regSelect);
  const filterHelp=$('p',{class:'xwe-send-filter-help'},'Higher strictness suppresses uncertain notes. Lower noise threshold for quiet voices.');
  filterBox.append(filterGrid,regWrap,filterHelp);
  const carrierFeedback=$('div',{class:'xwe-send-carrier-status',role:'status','aria-live':'polite','data-xwe-send-carrier-status':'true',hidden:true});
  secCarrier.append(carrierSplit,filterBox,carrierFeedback);

  pane.append(head,nameWrap,scopeWrap,unbakedBanner,secRooms,secLib,secCarrier,feedbackEl);
  pane._refs={rangeEl,nameInput,unbakedBanner,rowStable,rowPink,rowRoot,rowMt,scopeBtns,rowSample,rowDonor,carrierBtn,carrierMain,carrierSub,filterBtn,filterBox,sliders,regSelect,carrierFeedback};
  this.dialog.append(pane);
  if(bridge?.subscribe)this.sendBridgeUnsub=bridge.subscribe(()=>this.syncSendPopover());
  this.syncSendPopover();
  this.positionSendPopover();
  this.sendOutside=e=>{if(!pane.contains(e.target)&&!this.sendButton?.contains(e.target))this.closeSendPopover()};
  document.addEventListener('pointerdown',this.sendOutside,true);
  rowStable.btn.focus({preventScroll:true});
 }
 positionSendPopover(){
  const pane=this.sendPopover,btn=this.sendButton;
  if(!pane||!btn)return;
  const rect=btn.getBoundingClientRect(),box=pane.getBoundingClientRect();
  pane.style.left=clamp(rect.right-box.width,8,Math.max(8,(root.innerWidth||1280)-box.width-8))+'px';
  pane.style.top=clamp(rect.bottom+6,8,Math.max(8,(root.innerHeight||800)-box.height-8))+'px';
 }
 syncSendPopover(){
  const pane=this.sendPopover;
  if(!pane||!pane._refs)return;
  const r=pane._refs,bridge=this.options.sendBridge||null,st=bridge?.getState?.()||null;
  const m=this.sendMaskMetrics(),hasSource=!!(this.doc?.frames||st?.hasSource),busy=!!st?.busy;
  /* SEND-MT-01: one scope for every target — purple Mask (default) or Full Track; the length gates follow the scope */
  const full=this.sendScope==='full',pdoc=this.activeWorkspace==='scratch'?this.projectContext?.doc:this.doc;
  const fullSec=Number(st?.sourceSec)>0?Number(st.sourceSec):(pdoc?.frames?pdoc.frames/(pdoc.sampleRate||44100):0);
  const hasMask=full?fullSec>0:m.hasMask&&m.durationSec>0,lenSec=full?fullSec:m.durationSec,what=full?'track':'mask';
  for(const b of r.scopeBtns)b.setAttribute('aria-pressed',String(b.dataset.xweSendScope===(full?'full':'mask')));
  r.rangeEl.textContent=full?(fullSec>0?`Full track · ${fmt(fullSec,2)} s`:'No audio loaded'):(hasMask?`Purple mask · ${fmt(m.startSec,2)} s → ${fmt(m.endSec,2)} s (${fmt(m.durationSec,2)} s)`:'No purple mask range selected');
  if(document.activeElement!==r.nameInput&&st&&typeof st.title==='string'&&r.nameInput.value!==st.title)r.nameInput.value=st.title;
  r.nameInput.disabled=!hasSource;
  if(st?.placeholder)r.nameInput.placeholder=st.placeholder;
  r.unbakedBanner.hidden=!(this.paint?.dirty||this.nodes?.length);
  const caps=st?.capabilities||{};
  r.rowStable.btn.hidden=st?!caps.stableLoop:false;
  r.rowPink.btn.hidden=st?!caps.pinkTrack:false;
  r.rowRoot.btn.hidden=st?!caps.rootFollow:false;
  r.rowSample.btn.hidden=st?!caps.saveSample:false;
  r.rowStable.btn.disabled=!bridge||!hasSource||!hasMask||busy;
  /* the Melodic Loop holds at most maxPinkBars bars (64): a longer mask / track cannot become one pink track */
  const maskBars=Number(st?.maskBars)||0,maxBars=Number(st?.maxPinkBars)||64,pinkBars=maskBars>0&&m.durationSec>0?maskBars*lenSec/(full?m.durationSec:lenSec||1):0,pinkOk=!(pinkBars>maxBars+1e-6);
  r.rowPink.btn.disabled=!bridge||!hasSource||!hasMask||busy||!pinkOk;
  r.rowPink.meta.textContent=pinkOk?'Melodic Loop · direct audio lane':`Too long for the Melodic Loop (${fmt(pinkBars,1)} bars · max ${maxBars})`;
  r.rowRoot.btn.disabled=!bridge||!hasSource||!hasMask||busy;
  r.rowMt.meta.textContent=full?(this.activeWorkspace==='scratch'?'Room V · new track from the whole Scratchpad':'Room V · new track · whole track, song parts included'):(hasMask?'Room V · new track from the mask':'Select a purple mask — or switch to Full Track');
  r.rowMt.btn.disabled=!globalThis.__XenMultitrackInbox||(full?!this.doc?.frames:!hasSource||!hasMask);
  const sampleOk=hasMask&&lenSec<=5;
  r.rowSample.btn.disabled=!bridge||!hasSource||!sampleOk||busy;
  r.rowSample.meta.textContent=!hasMask?'Select a purple mask (≤ 5.0 s)':sampleOk?'Melodic Loop · Wave Starter · Particles':`${full?'Track':'Mask'} too long (${fmt(lenSec,2)} s · max 5.0 s)`;
  const donorOk=hasMask&&lenSec>=.025&&lenSec<=8;
  r.rowDonor.btn.disabled=!bridge||!hasSource||!donorOk||busy;
  r.rowDonor.meta.textContent=!hasMask?'Select a purple mask (25 ms – 8.0 s)':lenSec<.025?`${full?'Track':'Mask'} too short (min 25 ms)`:donorOk?'Save timbre reference in Donor Library':`${full?'Track':'Mask'} too long (${fmt(lenSec,2)} s · max 8.0 s)`;
  const cBusy=!!st?.carrierBusy,cStatus=st?.carrierStatus||{phase:'idle',progress:0,message:''},cSet=st?.carrierSettings||{voices:4,strictness:.5,noiseDb:-46,minimumMs:90,register:'standard'};
  if(cStatus.phase==='failed'&&cStatus.message&&!this.sendFilterOpen)this.sendFilterOpen=true;
  r.carrierBtn.disabled=!bridge||(!cBusy&&(!hasSource||!hasMask||busy||!!st?.micBusy));
  r.carrierBtn.setAttribute('aria-busy',String(cBusy));
  r.carrierBtn.dataset.busy=String(cBusy);
  r.carrierMain.textContent=cBusy?`Cancel · ${Math.round((cStatus.progress||0)*100)} %`:'Transform to Carrier';
  r.carrierSub.textContent=cBusy?'Analyzing fundamental pitches in background…':`Extract pitch lines from the ${what}`;
  r.filterBtn.setAttribute('aria-expanded',String(!!this.sendFilterOpen));
  r.filterBtn.textContent=this.sendFilterOpen?'Filter ▴':'Filter ▾';
  r.filterBox.hidden=!this.sendFilterOpen;
  for(const [k,ctrl] of Object.entries(r.sliders)){
   const val=cSet[k];
   if(val!=null){if(document.activeElement!==ctrl.inp)ctrl.inp.value=String(val);ctrl.out.textContent=ctrl.fmtVal(val)}
   ctrl.inp.disabled=cBusy||!bridge;
  }
  if(document.activeElement!==r.regSelect)r.regSelect.value=cSet.register||'standard';
  r.regSelect.disabled=cBusy||!bridge;
  if(cStatus.message){
   r.carrierFeedback.hidden=false;
   r.carrierFeedback.dataset.phase=cStatus.phase||'idle';
   r.carrierFeedback.textContent=cStatus.message;
  }else{
   r.carrierFeedback.hidden=true;
   r.carrierFeedback.textContent='';
  }
 }
 playSelection(){if(this.audioNode||this._previewPreparing){this.stopAudio();this.setStatus('Playback stopped.');return}return this.preview('document')}
 playFromSec(sec){if(!this.doc||!this.overlay||!Number.isFinite(sec))return false;if(this.activeWorkspace==='scratch')this.changeWorkspace('project');const sr=this.doc.sampleRate||44100,total=this.doc.frames||0;if(total<=0)return false;const from=clamp(Math.round(sec*sr),0,Math.max(0,total-1));void this.preview('document',{from,to:total});return true}
 /* TAKT-SEEK: restart the running preview at another point; strictly bound to the purple mask when clicking inside it, or play to file end when clicking outside / with no mask */
 seekToSec(sec){const t=this.transport;if(!this.audioNode||!t||!Number.isFinite(sec))return false;const sr=t.sampleRate||this.doc?.sampleRate||44100,total=t.sourceFrames||this.doc?.frames||0;if(total<=0)return false;const from=clamp(Math.round(sec*sr),0,Math.max(0,total-1));const sel=(this.activeWorkspace!=='scratch'&&this.doc?.selection&&this.doc.selection.end>this.doc.selection.start)?this.doc.selection:null;const insideMask=!!(sel&&from>=sel.start&&from<sel.end);const to=insideMask?((t.mode==='chain'&&t.endFrame>=sel.end)?Math.min(total,t.endFrame):Math.min(total,sel.end)):total;void this.preview(t.mode,{from,to});return true}
 /** Seamlessly hot-swaps running document playback at the current playhead when a spectral render finishes or A/B toggles. */
 refreshPlayingSpectralPreview(){
  const t=this.transport;
  if(!this.audioNode||!t||t.mode!=='document'||!this.audioContext)return false;
  const elapsed=Math.max(0,this.audioContext.currentTime-t.startAudioTime);
  const curFrame=clamp(Math.round(t.startFrame+elapsed*t.sampleRate),t.startFrame,Math.max(t.startFrame,t.endFrame-1));
  if(curFrame>=t.endFrame-Math.round(t.sampleRate*.03))return false;
  void this.preview('document',{from:curFrame,to:t.endFrame,silentStatus:true});
  return true;
 }
 ensureAudioContext(){
  const AC=root.AudioContext||root.webkitAudioContext;
  if(!AC)return null;
  const bufCfg=root.__xenWebAudioBuffer;
  // Wave Editor is offline/file audition, not a live instrument: always request a generous
  // playback buffer (>= 150 ms) and adopt any larger saved preset immediately on next Play.
  const cfgSec=Math.max(Number(bufCfg?.activeLatencySec)||0,Number(bufCfg?.latencySec)||0);
  const isElectron=root.__xenDesktopRuntime==='electron';
  const hint=isElectron||(Number.isFinite(cfgSec)&&cfgSec>0)?clamp(Math.max(.15,cfgSec),.15,.25):'playback';
  const tag=String(hint);
  if(this.audioContext&&this.audioContext.state!=='closed'&&this._audioContextLatencyTag===tag)return this.audioContext;
  if(this.audioContext&&!this.audioNode){
   const old=this.audioContext;
   this.audioContext=null;
   releaseWavePreview(this);
   try{old.close?.()?.catch?.(()=>{})}catch{}
  }
  if(!this.audioContext||this.audioContext.state==='closed'){
   try{this.audioContext=new AC({latencyHint:hint})}catch{this.audioContext=new AC()}
   // The rack toggle routes the live web instrument. Wave audition plays
   // locally, including offline-rendered plug-in effects and comparisons.
   if(isElectron)this.audioContext.__xenSkipDesktopTap=true;
   this._audioContextLatencyTag=tag;
  }
  return this.audioContext;
 }
 async preview(mode,opts){let playTok=0;try{if(mode!=='chain'&&this.controller)this.abort('choice');this.stopAudio({keepContext:true});this.options.stopSourcePreview?.();playTok=++this.playToken;
   if(mode==='document'&&this.paint?.dirty&&!this.paint?.bypassPreview&&this.paint?.needsRender?.()){
    this._previewPreparing=true;
    this.syncPlayButtonUI();
    this.setStatus('Finishing spectral render before playback…');
    const spOk=await this.paint.ensureRendered();
    if(this.playToken!==playTok||!this.overlay)return;
    this._previewPreparing=false;
    this.syncPlayButtonUI();
    if(!spOk&&this.paint?.dirty){this.clearPlayheads();this.setStatus('Spectral render failed — could not play edited preview.');return}
   }
   const usingSpectral=mode==='document'&&!!this.paint?.hasPreview?.();
   const previewRev=usingSpectral?(this.paint.previewRevision?.()||0):0;
   let cs=(usingSpectral&&this.paint.previewChannels())||this.doc.channels,sr=this.doc.sampleRate,range=this.range();if(range.start===range.end){range=range.start>=this.doc.frames?{start:0,end:this.doc.frames}:{start:range.start,end:this.doc.frames}}if(mode==='chain'){
   const result=this.cachedRender()||await this.render();
   if(this.playToken!==playTok||!this.overlay)return;
   if(this.cachedRender()!==result)throw new DOMException('Selection changed while preparing preview.','AbortError');
   range=this.range();cs=result.channels;
   // The selection names the DRY target, not the end of its wet echo/reverb.
   // Preview all rendered tails without changing the persistent selection.
   const tailEnd=Math.max(range.end,...(result.metrics?.effects||[]).map(effect=>(effect.end??range.end)+(effect.tailFrames||0)));
   range={start:range.start,end:Math.min(result.frames,tailEnd)};
   }else if(mode==='original'){cs=this.doc.original.channels;sr=this.doc.original.sampleRate||sr;range={start:Math.min(range.start,cs[0].length-1),end:Math.min(range.end,cs[0].length)}}if(opts&&Number.isFinite(opts.from)){this.options.previewCue?.clear?.();const total=cs[0].length,from=clamp(Math.round(opts.from),0,Math.max(0,total-1));range={start:from,end:clamp(Math.round(opts.to??range.end),from+1,total)}}else{const cueSec=this.options.previewCue?.get?.();if(cueSec!=null&&Number.isFinite(cueSec)){this.options.previewCue?.clear?.();const cueFrame=Math.round(cueSec*sr);if(cueFrame>=range.start&&cueFrame<range.end-1)range={start:cueFrame,end:range.end}}}const wasCold=!this.audioContext||this.audioContext.state!=='running';if(!this.ensureAudioContext())throw new Error('AudioContext unavailable');await this.audioContext.resume();if(this.playToken!==playTok||!this.overlay)return;if(this.audioNode){const prev=this.audioNode,pg=this.audioGain,psg=this.audioStopGain;this.audioNode=null;this.audioGain=null;this.audioStopGain=null;try{prev.onended=null;prev.stop()}catch{}try{prev.disconnect()}catch{}try{pg?.disconnect()}catch{}try{psg?.disconnect()}catch{}}const c0=cs[0];
   const {node,buffer}=wavePreviewSource(this,cs,sr,previewRev,mode);
   const start=clamp(range.start/sr,0,buffer.duration-.00001),duration=Math.max(1/sr,Math.min(range.end/sr,buffer.duration)-start),isDesk=root.__xenDesktopRuntime==='electron',lead=(wasCold||this.audioContext.currentTime<.05)?(isDesk?.055:.025):(isDesk?.02:.008),t0=this.audioContext.currentTime+lead;let gain=null,stopGain=null;if(typeof this.audioContext.createGain==='function'){gain=this.audioContext.createGain();stopGain=this.audioContext.createGain();stopGain.gain.value=1;const fadeIn=Math.min(.01,duration*.25);if(typeof gain.gain?.setValueAtTime==='function'&&typeof gain.gain?.linearRampToValueAtTime==='function'){gain.gain.value=0;gain.gain.setValueAtTime(0,t0);gain.gain.linearRampToValueAtTime(1,t0+fadeIn);if(duration>.024){gain.gain.setValueAtTime(1,t0+duration-.01);gain.gain.linearRampToValueAtTime(0,t0+duration)}}else if(gain.gain)gain.gain.value=1;node.connect(gain);gain.connect(stopGain);stopGain.connect(this.audioContext.destination)}else{node.connect(this.audioContext.destination)}node.start(t0,start,duration);this.audioNode=node;this._activePreviewBuffer=buffer;this.audioGain=gain;this.audioStopGain=stopGain;this.startPlayhead(mode,range,sr,c0.length,t0);node.onended=()=>{if(this.audioNode===node){this.audioNode=null;this._activePreviewBuffer=null;this.audioGain=null;this.audioStopGain=null;try{gain?.disconnect()}catch{}try{stopGain?.disconnect()}catch{}this.clearPlayheads();this.setStatus('Preview finished.')}};if(!opts?.silentStatus)this.setStatus((mode==='original'?'A · Original':mode==='document'?(this.activeWorkspace==='scratch'?'B · Scratchpad':usingSpectral?'B · Spectral Preview (synced)':this.paint?.dirty&&this.paint?.bypassPreview?'B · Original (Spectral A/B bypassed)':'B · Edited Project'):'Effect Chain')+' · real '+cs.length+'-channel preview (original floating-point level).')}catch(error){if(this.playToken===playTok){this._previewPreparing=false;this._activePreviewBuffer=null;this.clearPlayheads()}if(error.name!=='AbortError')this.setStatus(error.message)}finally{if(this.playToken===playTok)this._previewPreparing=false}}
  refreshRoundTripButton(){if(this.roundTripButton){const linked=!!globalThis.__XenMultitrackRoundTrip?.bound(this);
   this.roundTripButton.hidden=!linked;this.roundTripButton.style.display=linked?'':'none';
   if(this.roundTripLabel){this.roundTripLabel.textContent=linked?(globalThis.__XenMultitrackRoundTrip.status().label||'\u2702 Multitrack Clip'):'';this.roundTripLabel.hidden=!linked}}}
 workStateSignature(){
  if(!this.doc)return '';
  const mg=root.__XenMaterialGraph;
  const tailMode=this.tailSelect?.value||'extend';
  const fxSig=mg?.computeFxChainSignature?mg.computeFxChainSignature(this.nodes||[],!!this.bypass,tailMode):String(this.nodes?.length||0);
  const spSig=this.paint?.dirty?`${this.paint.session?.id||0}:${this.paint.session?.version||0}:${this.paint.session?.layers?.length||0}:${this.paint.bypassPreview?1:0}`:'clean';
  return `${this.doc.id}|${this.doc.revision}|${spSig}|${fxSig}`;
 }
 hasUnsavedWork(){
  if(!this.doc)return false;
  const dirty=!!(this.paint?.dirty||(this.nodes&&this.nodes.length)||(this.doc.history?.past?.length&&this.cleanRevision!==this.doc.revision));
  if(!dirty)return false;
  if(this._lastSentWorkSig&&this._lastSentWorkSig===this.workStateSignature())return false;
  return true;
 }
  async applyAndReturnToMultitrack(){const flow=globalThis.__XenMultitrackRoundTrip;
   if(!flow?.bound(this)){this.setStatus('This Wave document is not linked to a Multitrack clip.');return}
   const btn=this.roundTripButton;if(btn)btn.disabled=true;
   this.setStatus('Applying effects and returning to the original Multitrack clip…');
   try{const result=await flow.apply(this);this.setStatus('Clip '+result.clipId+' updated. Returning to Multitrack.');this.close();}
   catch(error){this.setStatus('Return failed: '+String(error?.message||error));}
   finally{if(btn)btn.disabled=false;this.refreshRoundTripButton()}}
 async sendToMultitrack(){
  const inbox=globalThis.__XenMultitrackInbox;
  if(!inbox){this.setStatus('Multitrack is not available in this build.');return false}
  if(!this.doc?.frames){this.setStatus('No audio to send.');return false}
  this.setStatus('Rendering non-destructive Material Graph for Multitrack…');
  try{
   const name=(this.activeWorkspace==='scratch'?'Scratchpad':(this.source?.label||'Wave Editor'));
   const out=await this.renderNonDestructiveOutput({fullRange:true});
   /* MT-SONGPARTS-01: the song parts of the strip travel along (not for the scratchpad, not when the length was edited) */
   const songParts=this.activeWorkspace==='scratch'?null:(globalThis.__xenSongPartsExport?.(this.source?.sourceAsset,out.frames/this.doc.sampleRate)??null);
   const r=await inbox.send({channels:out.channels,sampleRate:out.sampleRate,name,origin:'wave-editor',songParts});
   let linkedLayers=0,linkedFx=0;
   if((out.hasSpectral||out.hasFx)&&out.recipeJson&&r?.entry?.id&&root.__XenMaterialStore?.saveMaterialLink){
    await root.__XenMaterialStore.saveMaterialLink({
     materialId:r.entry.id,
     name,
     layerCount:out.layerCount,
     activeLayerCount:out.activeLayerCount,
     fxCount:out.fxCount,
     sampleRate:this.doc.sampleRate,
     frames:this.doc.frames,
     C:this.doc.channels.length,
     recipeJson:out.recipeJson,
     sourceBlob:out.sourceBlob,
    });
    linkedLayers=out.layerCount;
    linkedFx=out.fxCount;
   }
   const linkParts=[];
   if(linkedLayers)linkParts.push(`${linkedLayers} spectral layer${linkedLayers===1?'':'s'}`);
   if(linkedFx)linkParts.push(`${linkedFx} Post-FX`);
   const linkNote=linkParts.length?' with '+linkParts.join(' + ')+' linked non-destructively':'';
   this._lastSentWorkSig=this.workStateSignature();
   this.setStatus('Sent full track to Multitrack as a new track'+linkNote+(songParts?' with its '+songParts.parts.length+' song parts':'')+(r.sourceBpm?' · '+r.sourceBpm+' BPM detected':' · original speed')+'. Open Room V to see it.'+(out.hasNonPortableFx?' Live VST/EQ stages were rendered in the audio (re-bake if changing plug-in state).':''));
   return true;
  }catch(error){
   this.setStatus('Send Full Track to Multitrack failed: '+error.message);
   throw error;
  }
 }
 async sendMaskToMultitrack(){
  const inbox=globalThis.__XenMultitrackInbox;
  if(!inbox){this.setStatus('Multitrack is not available in this build.');return false}
  const doc=this.activeWorkspace==='scratch'?this.projectContext?.doc:this.doc;
  if(!doc?.frames){this.setStatus('No audio to send.');return false}
  const start=clamp(Math.floor(doc.selection?.start??0),0,doc.frames),end=clamp(Math.ceil(doc.selection?.end??0),0,doc.frames);
  if(end<=start){this.setStatus('Select a purple mask range first to send only the mask to Multitrack.');return false}
  let srcChannels=doc.channels;
  let includedFx=false;
  if(this.activeWorkspace!=='scratch'){
   const out=await this.renderNonDestructiveOutput({fullRange:false});
   srcChannels=out.channels;
   includedFx=out.hasActiveFx;
  }
  const sr=doc.sampleRate||44100,avail=srcChannels[0]?.length||doc.frames,cEnd=Math.min(end,avail),frames=Math.max(1,cEnd-start),fade=Math.min(Math.round(sr*.003),frames>>2);
  const sliced=srcChannels.map(ch=>{
   const out=ch.slice(start,cEnd);
   if(start>0)for(let i=0;i<fade;i++)out[i]*=(i+.5)/fade;
   if(cEnd<avail)for(let i=0;i<fade;i++)out[frames-1-i]*=(i+.5)/fade;
   return out;
  });
  const baseTitle=String(this.options.sendBridge?.getTitle?.()||'').trim()||this.source?.label||'Wave Editor';
  const name=`${baseTitle} · Mask`;
  this.setStatus('Sending purple mask selection to Multitrack…');
  try{
   const r=await inbox.send({channels:sliced,sampleRate:sr,name,origin:'wave-editor-mask',songParts:null});
   this.setStatus(`Sent purple mask (${fmt(frames/sr,2)} s) to Multitrack`+(includedFx?' (with Post-FX)':'')+(r?.sourceBpm?' · '+r.sourceBpm+' BPM detected':'')+'. Open Room V to see it.');
   return true;
  }catch(error){
   this.setStatus('Send Mask to Multitrack failed: '+(error?.message||error));
   throw error;
  }
 }
 syncExportUI(progressPct=null){
  const fmtVal=this.formatSelect?.value||viewPrefs.exportFormat||'float32';
  const isFlac=fmtVal==='flac16'||fmtVal==='flac24';
  const scopeVal=this.exportScopeSelect?.value||viewPrefs.exportScope||'full';
  const sel=this.doc?.selection,hasCrop=!!(this.doc&&sel&&sel.end>sel.start);
  if(this.exportScopeSelect){
   const cropOpt=this.exportScopeSelect.querySelector('option[value="crop"]');
   if(cropOpt)cropOpt.disabled=!hasCrop&&scopeVal!=='crop';
   const sr=this.doc?.sampleRate||48000;
   this.exportScopeSelect.title=hasCrop
    ?`Export scope: Full (${fmt((this.doc?.frames||0)/sr,2)} s) or Crop (${fmt((sel.end-sel.start)/sr,2)} s selection)`
    :'Export scope: Full (select a purple range to enable Crop)';
  }
  if(this.exportButton){
   const baseLabel=isFlac?'FLAC':'WAV';
   const label=progressPct!=null?`${Math.round(progressPct)}%`:'';
   setIconButtonContent(this.exportButton,'download',label);
   this.exportButton.disabled=!!this._exportBusy||!this.doc?.frames;
   this.exportButton.dataset.format=isFlac?'flac':'wav';
   const scopeLabel=scopeVal==='crop'?'Crop (selection)':'Full';
   this.exportButton.setAttribute('aria-label',`Download ${scopeLabel} as ${baseLabel}`);
   this.exportButton.title=`Download ${scopeLabel} as ${fmtVal.toUpperCase()}`;
  }
 }
 async downloadWav(){
  if(this._exportBusy||!this.doc?.frames)return false;
  const format=this.formatSelect?.value||viewPrefs.exportFormat||'float32';
  const scope=this.exportScopeSelect?.value||viewPrefs.exportScope||'full';
  const isFlac=format==='flac16'||format==='flac24';
  const doc=this.doc,sr=doc.sampleRate||48000;
  let exportRange={start:0,end:doc.frames};
  if(scope==='crop'){
   const sel=doc.selection;
   if(!sel||sel.end<=sel.start){
    const msg='Crop export requires an active purple selection — select a range or switch to Full.';
    this.setStatus(msg);this.paint?.notice?.(msg,3400);
    return false;
   }
   exportRange={start:clamp(Math.round(sel.start),0,doc.frames-1),end:clamp(Math.round(sel.end),1,doc.frames)};
   if(exportRange.end<=exportRange.start){this.setStatus('Selected crop range is empty.');return false}
  }
  const baseName=(this.activeWorkspace==='scratch'?'XenSonar_Scratchpad':(this.source?.label||'XenSonar')).replace(/[^\p{L}\p{N}_.-]/gu,'_');
  const scopeTag=scope==='crop'?'_crop':'';
  const unbakedNote=(this.nodes.length||this.paint?.dirty)?' Unbaked FX/spectral edits were not included: use Apply / Bake first.':'';
  try{
   if(isFlac){
    const flacEnc=root.__XenFlacEncode;
    if(!flacEnc?.encodeChannels)throw Error('FLAC encoder is unavailable in this build.');
    const frames=exportRange.end-exportRange.start;
    if(frames<16)throw Error('FLAC export requires at least 16 samples.');
    const bits=format==='flac24'?24:16;
    const chans=doc.channels.map(ch=>ch.subarray(exportRange.start,exportRange.end));
    this._exportBusy=true;
    this.syncExportUI(0);
    this.setStatus(`Encoding ${scope==='crop'?'cropped':'full'} audio as lossless ${bits}-bit FLAC…`);
    const blob=await flacEnc.encodeChannels(chans,sr,{bitsPerSample:bits,onProgress:p=>this.syncExportUI(clamp(Math.round((p||0)*100),0,99))});
    this.download(blob,`${baseName}_W01${scopeTag}_flac${bits}.flac`);
    this.setStatus(`Exported ${scope==='crop'?'cropped selection':'full audio'} (${fmt(frames/sr,2)} s) as ${bits}-bit FLAC.${unbakedNote}`);
    return true;
   }
   const data=core().encodeWav(doc,{format,dither:format==='pcm16',range:exportRange});
   const blob=data instanceof Blob?data:new Blob([data],{type:'audio/wav'});
   this.download(blob,`${baseName}_W01${scopeTag}_${format}.wav`);
   this.setStatus(`Exported ${scope==='crop'?'cropped selection':'full audio'} (${fmt((exportRange.end-exportRange.start)/sr,2)} s) as ${format} WAV.${unbakedNote}`);
   return true;
  }catch(error){
   const msg='Export failed: '+(error?.message||error);
   this.setStatus(msg);this.paint?.notice?.(msg,3600);
   return false;
  }finally{
   this._exportBusy=false;
   this.syncExportUI();
  }
 }
 download(blob,name){const url=URL.createObjectURL(blob),a=$('a',{href:url,download:name});a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 /* MTW-03 Pitch / Time for the selection (or the whole file): the SAME offline pitch engine as the Material Track and Room IV (granular, windowed sinc, transient guard), so a
    material sounds the same wherever it is retuned. Pitch as a ratio or in cents (microtonal: any value); length as a factor, pitch kept. Order as in Room IV, so no band is lost:
    longer = lengthen by resampling first, then shift up; shorter = shift down first, then shorten by resampling. Resampling uses the browser's own decoder (the audio is declared
    at another sample rate and decoded at the project rate). One undoable edit; unselected audio stays bit-identical, the seams are blended over 5 ms. */
 async pitchTime(){if(!this.doc?.frames)return;if(this.warnUnappliedFx('Pitch / Time'))return;if(!await this.commitPendingSpectral('Pitch / Time'))return;const engine=root.__XenOfflinePCM,doc=this.doc,sr=doc.sampleRate;
  const p=parseInterval(this.pitchInput?.value,'pitch'),s=parseInterval(this.timeInput?.value,'time');
  if(!Number.isFinite(p)||!Number.isFinite(s)){this.setNotice('Pitch: a ratio (3/2, 7:4) or cents (50, -1200). Length: a factor (2, 0.5) or a ratio (3/2).');return}
  if(Math.abs(p-1)<1e-6&&Math.abs(s-1)<1e-6){this.setNotice('Pitch 0 cents and length × 1: nothing to do.');return}
  const useXS=(this.pitchEngine?.value||'xs')==='xs'&&!!root.__XenStretchAsync;
  if(useXS){if(s<.125||s>8||p<.25||p>4){this.setNotice('Out of range (XS Hybrid): length between ⅛ and 8, pitch between ¼ and 4.');return}}
  else if(s<.25||s>4||p<.25||p>4||p*s<.25||p*s>4){this.setNotice('Out of range: pitch and length each between ¼ and 4, and pitch × length between ¼ and 4 (two octaves of granular shift).');return}
  if(!useXS&&!engine?.render){this.setNotice('The pitch engine is not available in this build.');return}
  const {range,whole}=this.measureRange(),a=range.start,b=range.end,L=b-a;if(L<Math.round(.05*sr)){this.setNotice('Select at least 50 ms for Pitch / Time.');return}
  const picked=this.channel==='all'||doc.channels.length<2?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  if(Math.abs(s-1)>=1e-6&&picked.length!==doc.channels.length){this.setNotice('A new length applies to both channels: choose L+R first.');return}
  const PAD=Math.round(.3*sr),total=L+2*PAD,most=Math.max(total,Math.round(total*s));
  /* XS Hybrid keeps per channel the input, one band, the rest and the output (at length × pitch before the resampler) in memory */
  if(useXS){const per=total*(3+Math.max(1,s*p)+Math.max(1,s));if(per*picked.length>2.4e8){const sec=Math.floor(2.4e8/picked.length/(3+Math.max(1,s*p)+Math.max(1,s))/sr-.6);this.setNotice('XS Hybrid takes up to about '+sec+' s of '+(picked.length>1?'stereo':'one channel')+' at these factors in one pass: select a shorter range.');return}}
  else if(2*(2*most*picked.length*4)+1048576>48*1024*1024){const sec=Math.floor(47e6/(16*picked.length)/sr/Math.max(1,s)-.6);this.setNotice('Pitch / Time takes up to about '+sec+' s of '+(picked.length>1?'stereo':'one channel')+' at this length factor in one pass: select a shorter range.');return}
  const button=this.pitchButton;if(button)button.disabled=true;this.setNotice('Rendering pitch / time …');
  try{
   /* The engine renders cyclically and guards transients, so the piece gets a margin of 0.3 s on both sides that falls away afterwards: the real neighbouring audio, at the ends of
      the file the audio mirrored (a silent margin would look like a hard attack and switch the phase alignment off), fading out over its outer 0.12 s towards the cyclic seam. */
   const N=doc.frames,taper=Math.round(.12*sr),mirror=i=>{if(N<2)return 0;const period=2*(N-1);i%=period;if(i<0)i+=period;return i<N?i:period-i};
   let data=picked.map(c=>{const x=doc.channels[c],o=new Float32Array(total);o.set(x.subarray(a,b),PAD);for(let d=1;d<=PAD;d++){const w=d>PAD-taper?.5+.5*Math.cos(Math.PI*(d-(PAD-taper))/taper):1;o[PAD-d]=x[mirror(a-d)]*w;o[PAD+L-1+d]=x[mirror(b-1+d)]*w}return o});
   const resample=async chs=>{const want=Math.max(1,Math.round(chs[0].length*s)),fake=Math.round(sr/s),Offline=root.OfflineAudioContext||root.webkitOfflineAudioContext;
    const bytes=core().encodeWav({channels:chs,sampleRate:fake,frames:chs[0].length},{format:'float32'}),buf=await new Offline(chs.length,1,sr).decodeAudioData(bytes);
    return chs.map((_,i)=>{const d=buf.getChannelData(Math.min(i,buf.numberOfChannels-1)),o=new Float32Array(want);o.set(d.subarray(0,Math.min(want,d.length)));return o})};
   let attacks=-1,xsBackend='';
   const useFormant=!!this.pitchFormant?.checked;
   if(useXS){/* XS-STRETCH-02: one pass for length and pitch (STN + optional Formant Lock, Native C++ accelerated on Desktop). */
    const out=[];attacks=0;for(let i=0;i<data.length;i+=2){const r=await root.__XenStretchAsync(data.slice(i,i+2),sr,{time:s,pitch:p,anchors:[PAD,PAD+L],formant:useFormant});out.push(...r.channels);attacks+=(r.onsets||[]).filter(o=>o.t>=PAD&&o.t<PAD+L).length;if(r.engine==='native-cpp')xsBackend=' Native C++'}
    data=out}
   const shift=useXS?1:p*s;if(!useXS&&s>1+1e-6)data=await resample(data);
   if(Math.abs(shift-1)>=1e-6){let r;for(let attempt=0;;attempt++){try{r=await engine.render({loop:true,rate:sr,sourceRate:sr,frames:data[0].length,pitch:shift,channels:data.map(c=>c.slice())});break}catch(e){if(attempt<8&&/capacity busy/i.test(String(e?.message||e))){await new Promise(ok=>setTimeout(ok,600));continue}throw e}}
    try{data=r.channels.map(c=>c.slice())}finally{r.release?.()}}
   if(!useXS&&s<1-1e-6)data=await resample(data);
   if(this.doc!==doc)throw Error('the audio changed while rendering; nothing was applied');
   const newLen=Math.max(1,Math.round(L*s)),off=Math.round(PAD*s),F=Math.min(Math.round(.005*sr),newLen>>2,L>>2);
   const channels=doc.channels.map((orig,c)=>{const k=picked.indexOf(c);if(k<0)return orig;const chData=data[k],chOff=Math.min(Math.max(0,off),Math.max(0,chData.length-newLen)),part=chData.subarray(chOff,Math.min(chData.length,chOff+newLen));const out=new Float32Array(doc.frames-L+newLen);out.set(orig.subarray(0,a));out.set(part,a);if(part.length<newLen){const hold=part.length?part[part.length-1]:0;out.fill(hold,a+part.length,a+newLen)}out.set(orig.subarray(b),a+newLen);
    if(a>0)for(let i=0;i<F;i++){const u=.5-.5*Math.cos(Math.PI*(i+.5)/F);out[a+i]=orig[a+i]*(1-u)+out[a+i]*u}
    if(b<doc.frames)for(let i=0;i<F;i++){const u=.5-.5*Math.cos(Math.PI*(i+.5)/F),at=a+newLen-F+i;out[at]=out[at]*(1-u)+orig[b-F+i]*u}
    return out});
   const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{start:a,end:a+newLen}},{label:'pitch / time'});
   const cents=1200*Math.log2(p),what=(Math.abs(p-1)>=1e-6?'pitch '+(cents>=0?'+':'')+fmt(cents,1)+' cents (× '+fmt(p,4)+')':'')+(Math.abs(p-1)>=1e-6&&Math.abs(s-1)>=1e-6?', ':'')+(Math.abs(s-1)>=1e-6?'length × '+fmt(s,4)+' ('+fmt(L/sr,2)+' → '+fmt(newLen/sr,2)+' s, pitch kept)':'');
   const how=useXS?' — XS-2 Hybrid'+xsBackend+(useFormant&&Math.abs(p-1)>=1e-6?', formant locked':'')+(attacks>0?', '+attacks+' attack'+(attacks===1?'':'s')+' kept':''):' — Granular';
   await this.publish(edited,'Pitch / Time: '+what+how);this.setNotice((whole?'Whole file: ':'Selection: ')+what+how+'. Undo brings the original back.')}
  catch(error){this.setNotice('Pitch / Time failed, nothing was changed: '+(error?.message||error))}
  finally{if(button)button.disabled=false}}
 /* a short visible line under the Pitch / Time controls (the editor status itself is for screen readers) */
 setNotice(text){this.setStatus(text);if(this.pitchNotice)this.pitchNotice.textContent=text}
 /* MTW-03: move the caret or both ends of the selection to the nearest zero crossing (within 5 ms), so that cuts, mutes and pastes do not click */
 snapZero(){const d=this.doc;if(!d?.frames)return;const win=Math.max(8,Math.round(d.sampleRate*.005)),chs=this.channel==='all'||d.channels.length<2?d.channels:[d.channels[this.channel==='R'?1:0]],sel=d.selection;
  const s=core().zeroCrossing(chs,sel.start,win),e=sel.end>sel.start?Math.max(s,core().zeroCrossing(chs,sel.end,win)):s;
  this.doc=core().setSelection(d,s,e);this.applySelection();this.refresh(false);this.setStatus(s===sel.start&&e===sel.end?'The selection already sits on zero crossings.':'Selection moved to zero crossings ('+(s-sel.start)+' / '+(e-sel.end)+' frames).')}
 /* MTW-01: what is measured. A caret without a range means the whole file. */
 buildDetailRepair(){
  const panel=$('details',{class:'xwe-detail-repair','data-xwe-detail-repair':'true'});
  const info=$('div',{class:'xwe-small','aria-live':'polite'},'Select a passage. Match its timing to the original, or choose Standalone.');
  const source=$('select',{'aria-label':'Repair reference'});
  for(const [id,title] of [['original','Original · same time'],['auto','Original · find passage'],['offset','Original · set start'],['none','Standalone']])source.append($('option',{value:id},title));
  const offset=$('input',{type:'number',step:.001,min:0,value:0,'aria-label':'Start in original (seconds)'});
  const position=$('label',{},'Original start (s)');position.append(offset);position.hidden=true;
  panel.append($('summary',{},'Detail Repair'),source,position);
  const presets=$('select',{'aria-label':'Repair starting point'});
  const recipes=[
   ['Balanced',60,35,50,0,0],
   ['Retune · keep overtones',70,15,25,15,0],
   ['Morph · recover attacks',40,20,70,50,0],
   ['Percussion · reduce smear',20,10,60,75,0],
   ['Dropouts only',0,0,0,0,100]
  ];
  for(const [i,[name]] of recipes.entries())presets.append($('option',{value:i},name));
  presets.append($('option',{value:'custom',disabled:''},'Custom'));
  panel.append(presets);
  const sliders={};
  for(const [key,name,value,tip] of [
   ['clarity','Clarity',60,'Reduce diffuse energy between spectral peaks. With a reference, act where the spectrum has become noisier.'],
   ['tone','Tone',35,'Approach the original balance across broad frequency bands while keeping edited pitches.'],
   ['attack','Transients',50,'Restore the original attack and decay contours, or lift attacks in Standalone mode.'],
   ['tails','De-smear',0,'Reduce pre-echo and tails in pauses near attacks that were clearly separated in the original.'],
   ['gaps','Dropouts',0,'Bridge digital silence up to 6 ms using matching nearby cycles from the edited sound.']
  ]){
   const row=$('label',{title:tip}),input=$('input',{type:'range',min:0,max:100,value,'aria-label':name}),val=$('span',{},value+'%');
   input.addEventListener('input',()=>{val.textContent=input.value+'%'});
   sliders[key]=input;row.append($('span',{},name),input,val);panel.append(row);
  }
  const listen=$('label',{class:'xwe-repair-listen',title:'Reduce the louder side of Preview / Before to the same selection RMS. Does not affect Difference or Apply.'});
  const match=$('input',{type:'checkbox'});listen.append(match,$('span',{},'Level-match A/B · preview only'));panel.append(listen);
  presets.addEventListener('input',()=>{
   const recipe=recipes[Number(presets.value)];if(!recipe)return;
   Object.values(sliders).forEach((input,i)=>{
    input.value=recipe[i+1];input.nextElementSibling.textContent=input.value+'%';
   });
  });
  const run=mode=>this.runDetailRepair(mode);
  const actions=$('div',{class:'xwe-edit-grid'});
  const preview=button('Preview',()=>run('play')),diff=button('Difference',()=>run('diff'),{title:'Listen to the repaired audio minus the current audio'});
  const compare=button('Before',()=>{const n=this.detailNode;if(n?.compareGrid){n.compareGrid(!n.originalActive);compare.setAttribute('aria-pressed',String(n.originalActive))}});
  compare.disabled=true;
  actions.append(preview,diff,compare,button('Apply repair',()=>run('apply'),{class:'xwe-primary'}));
  panel.append(actions,info);
  this.detailUI={source,offset,match,sliders,info,preview,diff,compare};
  panel.addEventListener('input',event=>{
   this.stopDetailRepair();
   if(event.target===match){info.textContent='Level matching '+(match.checked?'on':'off')+' for Preview / Before only.';return}
   if(event.target.type==='range')presets.value='custom';
   this.detailCache=null;
   position.hidden=source.value!=='offset';
   sliders.tone.disabled=sliders.tails.disabled=source.value==='none';
   info.textContent=source.value==='auto'?'Select a distinctive phrase with several clear attacks. Check the matched time before applying.':
    source.value==='none'?'Uses the current audio only. Tone and De-smear require the original.':'The reference supplies timing and spectral balance. Align the start after cuts.';
  });
  panel.addEventListener('toggle',()=>{if(!panel.open){this.stopDetailRepair();this.detailCache=null}});
  return panel;
 }
 stopDetailRepair(){
  this.detailToken=(this.detailToken||0)+1;
  this.detailJob?.abort();this.detailJob=null;
  if(this.detailNode){this.paint?.softStopPreviewNode(this.detailNode);this.detailNode=null}
  const ui=this.detailUI;if(!ui)return;
  ui.preview.textContent='Preview';ui.diff.textContent='Difference';
  ui.compare.disabled=true;ui.compare.setAttribute('aria-pressed','false');
 }
 runCoreWorkerJob(body,payload,transferables,signal,progress,fallbackFn,workerErrorMsg){
  return new Promise((resolve,reject)=>{
   let handle=null;
   try{handle=this.paint?.spawnCoreWorker?.(body)||null}catch{handle=null}
   if(!handle){
    return root.setTimeout(()=>{
     if(signal.aborted)return reject(new DOMException('Canceled','AbortError'));
     try{resolve(fallbackFn())}catch(e){reject(e)}
    },0);
   }
   const worker=handle.worker;
   const cancel=()=>finish(null,new DOMException('Canceled','AbortError'));
   const finish=(result,error)=>{
    signal.removeEventListener('abort',cancel);handle.dispose();if(error)reject(error);else resolve(result);
   };
   signal.addEventListener('abort',cancel,{once:true});
   worker.onmessage=({data})=>{
    if(data.progress!=null)progress(data.progress);
    else finish(data,data.error?new Error(data.error):null);
   };
   worker.onerror=e=>finish(null,new Error(e.message||workerErrorMsg));
   try{worker.postMessage(payload,transferables)}catch(e){finish(null,e)}
  });
 }
 renderDetailRepair(payload,signal,progress){
  const api=root.__XenWaveRepairDSP;
  const body=api.workerSource()+`
   self.onmessage=e=>{
    try{
     const d=e.data;
     const r=self.__XenWaveRepairDSP.factory().renderDetail(d.data,d.ref,d.sr,d.settings,
       progress=>self.postMessage({progress}));
     self.postMessage(r,r.channels.map(ch=>ch.buffer));
    }catch(error){self.postMessage({error:error.message})}
   };`;
  return this.runCoreWorkerJob(
   body,payload,[...payload.data,...(payload.ref||[])].map(ch=>ch.buffer),signal,progress,
   ()=>api.renderDetail(payload.data,payload.ref,payload.sr,payload.settings,progress),
   'Repair worker failed.'
  );
 }
 async runDetailRepair(mode){
  const ui=this.detailUI,doc=this.doc;if(!ui||!doc)return;
  const show=text=>{ui.info.textContent=text;this.setStatus(text)};
  if(this.detailJob||this.detailNode&&this.detailMode===mode&&mode!=='apply'){
   this.stopDetailRepair();show('Stopped.');return;
  }
  if(this.paint?.dirty){show('Apply or clear pending spectral edits first.');return}
  const {start:a,end:b}=doc.selection,sr=doc.sampleRate,original=doc.original;
  if(b<=a){show('Select audio to repair.');return}
  const settings=Object.fromEntries(Object.entries(ui.sliders).map(([k,v])=>[k,Number(v.value)/100]));
  const gapsOnly=settings.gaps&&!settings.clarity&&!settings.attack&&!settings.tone&&!settings.tails;
  const linked=!gapsOnly&&ui.source.value!=='none';
  const manual=linked&&ui.source.value==='offset',auto=linked&&ui.source.value==='auto';
  const base=manual?Math.round(Number(ui.offset.value)*sr):a;
  if(linked&&(!original?.channels?.length||original.sampleRate!==sr)){
   show('No matching original sample rate. Choose Standalone.');return;
  }
  if(linked&&!auto&&!manual&&original.channels[0].length!==doc.frames){
   show('Duration changed. Choose Find passage, set the original start or choose Standalone.');return;
  }
  if(linked&&!auto&&(base<0||!Number.isFinite(base)||manual&&!ui.offset.value||base+b-a>original.channels[0].length)){
   show('The selected passage does not fit at this position in the original.');return;
  }
  settings.auto=auto;
  if(!settings.clarity&&!settings.attack&&!settings.gaps&&(!linked||!settings.tone&&!settings.tails)){
   show('Raise an active repair control first.');return;
  }
  const picked=this.channel==='all'||doc.channels.length===1?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  const key=JSON.stringify([doc.id,doc.revision,doc.audioStateId,a,b,picked,linked,base,settings]);
  this.stopAudio({keepContext:true});this.options.stopSourcePreview?.();
  const token=this.detailToken,controller=this.detailJob=new AbortController();
  this.detailMode=mode;ui.preview.textContent='Cancel';
  try{
   const before=picked.map(i=>doc.channels[i].subarray(a,b));
   let result=this.detailCache?.key===key?this.detailCache.result:null;
   if(!result){
    const ref=linked?original.channels.filter((_,i)=>picked.length===doc.channels.length||original.channels.length===1||picked.includes(i)).map(ch=>auto?ch.slice():ch.slice(base,base+b-a)):null;
    show(auto?'Finding passage in original…':'Analysing selection…');
    result=await this.renderDetailRepair({data:before.map(ch=>ch.slice()),ref,sr,settings},controller.signal,p=>show('Repairing '+Math.round(p*100)+'%'));
   }
   if(token!==this.detailToken)return;
   if(this.doc!==doc||this.paint?.dirty||doc.selection.start!==a||doc.selection.end!==b){show('Edit changed. Run repair again.');return}
   this.detailCache={key,result};
   const {match,levelDb,deltaDb,gaps}=result.stats;
   const location=match?'Original '+(match.start/sr).toFixed(3)+'–'+(match.end/sr).toFixed(3)+' s · similarity '+Math.round(match.confidence*100)+'%':
    linked?'Original at '+(base/sr).toFixed(3)+' s':'Standalone';
   const summary=location+' · '+gaps+' gaps bridged · '+(deltaDb==null?'no difference':'Δ RMS '+deltaDb.toFixed(1)+' dB relative to edit');
   if(mode==='apply'){
    const channels=doc.channels.slice();
    picked.forEach((c,j)=>{channels[c]=channels[c].slice();channels[c].set(result.channels[j],a)});
    const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{...doc.selection}},{label:'Detail Repair'});
    this.detailCache=null;
    if(edited===doc){show('No changes detected.');return}
    await this.publish(edited,'Detail Repair',{preserveChain:true,dirtyRange:{start:a,end:b}});
    show(summary+' · Applied. Undo restores the previous edit.');return;
   }
   let audio=mode==='diff'?result.channels.map((ch,c)=>ch.map((v,i)=>v-before[c][i])):result.channels;
   let comparison=mode==='play'?before:null;
   const matched=comparison&&ui.match.checked;
   if(matched){
    const scale=Math.pow(10,-Math.abs(levelDb)/20);
    const attenuate=chs=>chs.map(ch=>ch.map(v=>v*scale));
    if(levelDb>0)audio=attenuate(audio);else comparison=attenuate(comparison);
   }
   const node=await this.paint.playPreviewBuffer(audio,sr,n=>{if(n===this.detailNode)this.stopDetailRepair()},comparison);
   if(token!==this.detailToken){if(node)this.paint.softStopPreviewNode(node);return}
   if(!node)throw Error('Playback unavailable.');
   this.detailNode=node;ui.compare.disabled=!node.compareGrid;
   ui.preview.textContent='Preview';(mode==='diff'?ui.diff:ui.preview).textContent='Stop';
   show(summary+(mode==='diff'?' · Difference only':matched?' · RMS matched':' · Before compares the current edit.'));
  }catch(e){if(token===this.detailToken)show('Repair failed: '+e.message)}
  finally{if(this.detailJob===controller){this.detailJob=null;if(!this.detailNode)ui.preview.textContent='Preview'}}
 }
 /* WAVE-STRUCTURE-01/03 · Extract Structure & Cross-Breed (Dedicated Blueprint DNA Slot + Playable Top Ribbon + Live Interactive Map) */
 getActiveStructureBlueprint(){
  const api=root.__XenWaveStructureDSP;
  if(this.structureBlueprint?.frames>0&&this.structureBlueprint.channels?.length){
   if(!this.structureBlueprint.profile&&api?.extractBlueprintProfile){
    this.structureBlueprint.profile=api.extractBlueprintProfile(this.structureBlueprint.channels,this.structureBlueprint.sampleRate||this.doc?.sampleRate||48000,48);
   }
   return this.structureBlueprint;
  }
  if(clipboard?.frames>0&&clipboard.channels?.length){
   if(!clipboard._structureProfile&&api?.extractBlueprintProfile){
    try{Object.defineProperty(clipboard,'_structureProfile',{value:api.extractBlueprintProfile(clipboard.channels,clipboard.sampleRate||this.doc?.sampleRate||48000,48),configurable:true,writable:true})}catch{}
   }
   return {
    channels:clipboard.channels,
    sampleRate:clipboard.sampleRate||this.doc?.sampleRate||48000,
    frames:clipboard.frames,
    source:'clipboard',
    ref:clipboard,
    profile:clipboard._structureProfile||api?.extractBlueprintProfile?.(clipboard.channels,clipboard.sampleRate||this.doc?.sampleRate||48000,48)||null
   };
  }
  return null;
 }
 captureStructureBlueprint(){
  if(!this.doc?.frames)return null;
  const sel=this.range(),sr=this.doc.sampleRate;
  if(sel.end-sel.start<Math.round(0.05*sr)){
   this.setStatus('Select at least 50 ms on the wave before capturing a Blueprint.');
   if(this.structureUI?.info)this.structureUI.info.textContent='Select at least 50 ms on the wave, then click Capture.';
   return null;
  }
  const snap=core().copy(this.doc,sel,this.target());
  const api=root.__XenWaveStructureDSP;
  const profile=api?.extractBlueprintProfile?.(snap.channels,snap.sampleRate||sr,48)||null;
  this.structureBlueprint={
   channels:snap.channels,
   sampleRate:snap.sampleRate||sr,
   frames:snap.frames,
   rangeSec:[sel.start/sr,sel.end/sr],
   source:'capture',
   ref:snap,
   profile
  };
  this.stopStructureTransfer();
  this.structureCache=null;
  this.syncStructureClipboard();
  this.syncStructureRibbon(true);
  const sec=snap.frames/(snap.sampleRate||sr);
  const msg=`Blueprint captured (${fmt(sec,2)} s · ${profile?.hits||0} accents). Now drag-select a target passage on the wave.`;
  this.setStatus(msg);
  if(this.structureUI?.info)this.structureUI.info.textContent=msg;
  return this.structureBlueprint;
 }
 importClipboardAsBlueprint(){
  if(!clipboard?.frames||!clipboard.channels?.length){
   this.setStatus('Clipboard is empty — copy a passage (Ctrl+C) or click Capture on a selection.');
   return null;
  }
  const sr=clipboard.sampleRate||this.doc?.sampleRate||48000;
  const api=root.__XenWaveStructureDSP;
  const channels=clipboard.channels.map(ch=>ch.slice());
  this.structureBlueprint={
   channels,
   sampleRate:sr,
   frames:clipboard.frames,
   rangeSec:null,
   source:'clipboard-locked',
   ref:clipboard,
   profile:api?.extractBlueprintProfile?.(channels,sr,48)||null
  };
  this.stopStructureTransfer();
  this.structureCache=null;
  this.syncStructureClipboard();
  this.syncStructureRibbon(true);
  this.setStatus(`Blueprint loaded from clipboard (${fmt(clipboard.frames/sr,2)} s).`);
  return this.structureBlueprint;
 }
 clearStructureBlueprint(){
  this._strPlanSource=null;this.structureBlueprint=null;
  this.stopStructureTransfer();
  this.structureCache=null;
  this.structureLivePlan=null;
  this.syncStructureClipboard();
  this.syncStructureRibbon(true);
 }
 openStructurePanel(){
  if(!this.overlay){this.open();if(!this.overlay)return}
  if(this.paint?.setTool){
   this.paint.setTool('structure');
   this.syncStructureClipboard();
   this.syncStructureRibbon(true);
   this.paint.bar?.scrollIntoView?.({block:'nearest',behavior:'smooth'});
   return;
  }
  const panel=this.structureUI?.panel;
  if(!panel)return;
  panel.open=true;
  this.syncStructureClipboard();
  panel.scrollIntoView?.({block:'nearest',behavior:'smooth'});
  this.structureUI.route?.focus?.({preventScroll:true});
 }
 buildStructureRibbon(){
  const rootEl=$('div',{class:'xwe-paint-structure','data-xwe-structure-group':'true'});
  const topRow=$('div',{class:'xwe-str-row'});

  /* Zone 1: Step 1 · Blueprint DNA Capture + Sparkline Capsule */
  const dnaZone=$('div',{class:'xwe-str-zone xwe-str-dna','data-ready':'false'});
  const capBtn=$('button',{type:'button',class:'xwe-str-capture','data-xwe-str-capture':'true',title:'Step 1: Capture the rhythm, bar slices & harmonic skeleton from the current purple selection into the Blueprint slot (independent of Ctrl+C)'},'1 · Capture');
  capBtn.addEventListener('click',()=>this.captureStructureBlueprint());
  const capsule=$('div',{class:'xwe-str-capsule','data-xwe-str-capsule':'true'});
  const spark=$('canvas',{class:'xwe-str-spark',width:168,height:44,'aria-hidden':'true'});
  const dnaMeta=$('span',{class:'xwe-str-dna-meta','data-xwe-str-dna-meta':'true'},'Select source → Capture');
  capsule.append(spark,dnaMeta);
  const clipBtn=$('button',{type:'button',class:'xwe-str-iconbtn','data-xwe-str-from-clip':'true',hidden:'hidden',title:'Load the current Ctrl+C audio clipboard into the Blueprint slot'},'Clip');
  clipBtn.addEventListener('click',()=>this.importClipboardAsBlueprint());
  const clearBtn=$('button',{type:'button',class:'xwe-str-iconbtn xwe-str-clear','data-xwe-str-clear':'true',hidden:'hidden','aria-label':'Clear captured Blueprint',title:'Clear captured Blueprint slot'},'×');
  clearBtn.addEventListener('click',()=>this.clearStructureBlueprint());
  const swapBtn=$('button',{type:'button',class:'xwe-str-iconbtn','data-xwe-str-swap':'true','aria-pressed':'false',title:'Swap roles A ↔ B: reshape the captured Blueprint using the current selection as structure'},'⇄');
  swapBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui)return;
   ui.swap.checked=!ui.swap.checked;
   ui.swap.dispatchEvent(new Event('input',{bubbles:true}));
  });
  dnaZone.append(capBtn,capsule,clipBtn,swapBtn,clearBtn);

  const routeSeg=$('div',{class:'xwe-paint-seg xwe-str-seg xwe-str-route-seg',role:'group','aria-label':'Structure path'});
  const routeBtns=[];
  for(const [id,lbl,tip] of [
   ['arrange','Slices','Rearrange native target audio slices directly along the Blueprint bar grid (clean, crisp, zero spectral smearing)'],
   ['hybrid','Hybrid','Arrange native target slices first, then blend spectral morphing per bar (drag bars vertically for depth)'],
   ['spectral','Spectral','Continuous STFT cross-breeding without a bar grid (melody skeleton, formants, psychedelic halo, counterpoint)']
  ]){
   const b=$('button',{type:'button','data-xwe-str-route':id,'aria-pressed':'false',title:tip},lbl);
   b.addEventListener('click',()=>{
    const ui=this.structureUI;if(!ui)return;
    if(original.checked){original.checked=false;updateExpression()}
    if(ui.route.value===id)return;
    ui.route.value=id;
    ui.route.dispatchEvent(new Event('input',{bubbles:true}));
   });
   routeBtns.push(b);routeSeg.append(b);
  }

  /* Row 2 Deck: Slices / Spectral Mode Chips + 3 Context-Aware Macro Sliders */
  const deckRow=$('div',{class:'xwe-str-row xwe-str-deck'});
  const playZone=$('div',{class:'xwe-str-zone xwe-str-play'});

  const patternWrap=$('div',{class:'xwe-str-group','data-xwe-str-group':'pattern'});
  const patternTag=$('span',{class:'xwe-str-tag'},'Arrange');
  const patternSeg=$('div',{class:'xwe-paint-seg xwe-str-seg',role:'group','aria-label':'Arrangement algorithm'});
  const patternBtns=[];
  for(const [id,lbl,tip] of [
   ['groove','Groove','Follow Blueprint timing & accents while keeping target events in chronological order'],
   ['mosaic','Mosaic','Recall matching target motifs whenever the Blueprint repeats a gesture'],
   ['contour','Contour','Trace the Blueprint melodic contour using the target’s own pitched notes'],
   ['fracture','Fracture','Strong Blueprint accents trigger rhythmic rolls and reversed fragments']
  ]){
   const b=$('button',{type:'button','data-xwe-str-pattern':id,'aria-pressed':'false',title:tip},lbl);
   b.addEventListener('click',()=>{
    const ui=this.structureUI;if(!ui)return;
    ui.pattern.value=id;
    ui.pattern.dispatchEvent(new Event('input',{bubbles:true}));
   });
   patternBtns.push(b);patternSeg.append(b);
  }
  const diceBtn=$('button',{type:'button',class:'xwe-str-dice','data-xwe-str-dice':'true',title:'Roll a new deterministic slice variation seed (updates the Structure Map immediately)'},'🎲');
  diceBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui||ui.seed.disabled)return;
   ui.seed.value=String(Number(ui.seed.value||1)%999999+1);
   ui.seed.dispatchEvent(new Event('input',{bubbles:true}));
  });
  patternSeg.append(diceBtn);
  patternWrap.append(patternTag,patternSeg);

  const deckDiv=$('span',{class:'xwe-str-divider','aria-hidden':'true'});

  const modeWrap=$('div',{class:'xwe-str-group','data-xwe-str-group':'spectral'});
  const modeTag=$('span',{class:'xwe-str-tag'},'Morph');
  const modeSeg=$('div',{class:'xwe-paint-seg xwe-str-seg',role:'group','aria-label':'Spectral transform mode'});
  const modeBtns=[];
  for(const [id,lbl,tip] of [
   ['groove','Groove','Sculpt arranged or raw target bands with Blueprint dynamics'],
   ['skeleton','Skeleton','Pull target partials onto Blueprint melody & chord lines while keeping target timbre'],
   ['cross','Cross','Fuse target tone with Blueprint formants & transient attacks'],
   ['alchemist','Halo','Transmute noise & grit into a tuned xenharmonic shimmer steered by the Blueprint'],
   ['shatter','Shatter','Blueprint hits trigger spectral freeze trails and pitch-stepped echoes'],
   ['mirror','Mirror','Place target into Blueprint negative-space pockets with inverted mirror harmony']
  ]){
   const b=$('button',{type:'button','data-xwe-str-mode':id,'aria-pressed':'false',title:tip},lbl);
   b.addEventListener('click',()=>{
    const ui=this.structureUI;if(!ui)return;
    ui.mode.value=id;
    ui.mode.dispatchEvent(new Event('input',{bubbles:true}));
   });
   modeBtns.push(b);modeSeg.append(b);
  }
  const gridBtn=$('button',{type:'button',class:'xwe-str-iconbtn xwe-str-gridbtn','data-xwe-str-grid':'true','aria-pressed':'false',title:'Lock spectral harmonies & halo to the active Live Room microtonal grid'},'🪜 Grid');
  gridBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui)return;
   ui.grid.value=ui.grid.value==='live'?'off':'live';
   ui.grid.dispatchEvent(new Event('input',{bubbles:true}));
  });
  modeWrap.append(modeTag,modeSeg,gridBtn);
  playZone.append(patternWrap,deckDiv,modeWrap);

  /* Zone 3: 3 Context-Aware Macro Sliders (always <= 3 visible!) */
  const macroZone=$('div',{class:'xwe-str-zone xwe-str-macros'});
  const makeMacro=(key,label,tip)=>{
   const wrap=$('label',{class:'xwe-str-macro',title:tip,'data-xwe-str-macro':key});
   const lbl=$('span',{class:'xwe-str-macro-lbl'},label);
   const input=$('input',{type:'range',min:0,max:100,value:80,'aria-label':label});
   const val=$('span',{class:'xwe-str-macro-val'},'80%');
   wrap.append(lbl,input,val);
   return {wrap,lbl,input,val};
  };
  const m1=makeMacro('m1','Accents','How strongly Blueprint accents or structure reshape the Target');
  const m2=makeMacro('m2','Depth','Spectral transformation depth or harmony pull');
  const m3=makeMacro('m3','Mix','Dry / Wet crossfade with click-free edges');
  const wireMacro=(macro,getTarget)=>{
   macro.input.addEventListener('input',()=>{
    const t=getTarget();if(!t)return;
    t.value=macro.input.value;
    if(t.nextElementSibling)t.nextElementSibling.textContent=t.value+'%';
    macro.val.textContent=t.value+'%';
    t.dispatchEvent(new Event('input',{bubbles:true}));
   });
  };
  wireMacro(m1,()=>{const ui=this.structureUI;if(!ui)return null;return ui.route.value==='spectral'?ui.sliders.structure:ui.controls.dynamics});
  wireMacro(m2,()=>{const ui=this.structureUI;if(!ui)return null;return ui.route.value==='arrange'?ui.controls.timing:ui.route.value==='hybrid'?ui.controls.depth:ui.sliders.harmony});
  wireMacro(m3,()=>this.structureUI?.sliders?.mix||null);
  macroZone.append(m1.wrap,m2.wrap,m3.wrap);

  /* Zone 4: Transport & Actions + Fine Drawer Toggle (pinned on Row 1 right) */
  const actZone=$('div',{class:'xwe-str-zone xwe-str-actions'});
  const previewBtn=$('button',{type:'button',class:'xwe-str-btn xwe-str-preview','data-xwe-str-preview':'true',title:'Non-destructive audition of the transformed target selection (Apply reuses this render)'},'▶ Preview');
  previewBtn.addEventListener('click',()=>this.runStructureTransfer('play'));
  const beforeBtn=$('button',{type:'button',class:'xwe-str-btn','data-xwe-str-before':'true','aria-pressed':'false',disabled:'',title:'Toggle between untouched original and transformed sound during preview'},'Before');
  beforeBtn.addEventListener('click',()=>{
   const n=this.structureNode;
   if(!n?.compareGrid)return;
   n.compareGrid(!n.originalActive);
   const on=String(!!n.originalActive);
   beforeBtn.setAttribute('aria-pressed',on);
   this.structureUI?.compare?.setAttribute('aria-pressed',on);
  });
  const applyBtn=$('button',{type:'button',class:'xwe-paint-apply xwe-str-apply','data-xwe-str-apply':'true',title:'Commit Extract Structure onto the purple target selection (1 undoable step)'},'Apply');
  applyBtn.addEventListener('click',()=>this.runStructureTransfer('apply'));
  const fineBtn=$('button',{type:'button',class:'xwe-str-btn xwe-str-fine-btn','data-xwe-str-fine-toggle':'true','aria-expanded':'false',title:'Show or hide fine controls (Presets, Bars, Steps/bar, Fit, Halo, Xen-Orbit, Difference, Seed)'},'⋯ Fine');
  actZone.append(previewBtn,beforeBtn,applyBtn,fineBtn);

  topRow.append(dnaZone,routeSeg,actZone);
  deckRow.append(playZone,macroZone);

  /* Row 2: Full-Width Live Interactive Structure Map Stage */
  const stage=$('div',{class:'xwe-str-stage','data-xwe-str-stage':'true'});
  const mapCanvas=$('canvas',{class:'xwe-str-map',width:1040,height:180,role:'img','data-xwe-str-map':'true','aria-label':'Interactive Structure Map. Click any bar header to switch its arrangement mode; in Hybrid mode drag vertically on a bar to scrub spectral depth.'});
  const stageFoot=$('div',{class:'xwe-str-stage-foot'});
  const stageReadout=$('span',{class:'xwe-str-readout','data-xwe-str-readout':'true'},'Step 1: Select a passage and click Capture (or Ctrl+C). Step 2: Select your target passage.');
  const resetBarsBtn=$('button',{type:'button',class:'xwe-str-reset-bars','data-xwe-str-reset-bars':'true',hidden:'hidden',title:'Reset all per-bar mode and spectral depth overrides back to global settings'},'Reset bars');
  resetBarsBtn.addEventListener('click',()=>{
   const ui=this.structureUI;if(!ui)return;
   for(const f of [...ui.overrides,...ui.depths])f.value='';
   ui.overrides[0]?.dispatchEvent(new Event('input',{bubbles:true}));
  });
  stageFoot.append(stageReadout,resetBarsBtn);
  stage.append(mapCanvas,stageFoot);

  /* Interactive pointer handling on the Full-Width Structure Map */
  const MODE_CYCLE=['','groove','mosaic','contour','fracture'];
  const DEPTH_STOPS=[0,10,20,25,30,40,50,60,70,75,80,90,100];
  const snapDepth=pct=>{
   let best=DEPTH_STOPS[0],dist=Infinity;
   for(const v of DEPTH_STOPS){const d=Math.abs(v-pct);if(d<dist){dist=d;best=v}}
   return best;
  };
  let dragBar=-1,hoverInfo=null;
  const hitTestBar=e=>{
   const ui=this.structureUI;if(!ui||ui.route.value==='spectral'||this.structureRibbonUI?.original.checked)return null;
   const rect=mapCanvas.getBoundingClientRect();
   if(!(rect.width>0&&rect.height>0))return null;
   const x=clamp((e.clientX-rect.left)/rect.width,0,0.9999);
   const y=clamp(e.clientY-rect.top,0,rect.height);
   const layout=this.structureLayout(),bars=layout.starts.length;
   const barIdx=layout.bars.findIndex(v=>v>x)-1;
   const inHeader=y<=24;
   const bodyY=clamp(1-(y-24)/Math.max(1,rect.height-24),0,1);
   return {barIdx,inHeader,bodyY,bars};
  };
  const setBarDepth=(barIdx,bodyY)=>{
   const ui=this.structureUI;if(!ui||ui.route.value!=='hybrid')return;
   const field=ui.depths[barIdx];if(!field)return;
   const pct=snapDepth(Math.round(bodyY*100));
   if(String(pct)===field.value)return;
   field.value=String(pct);
   field.dispatchEvent(new Event('input',{bubbles:true}));
  };
  mapCanvas.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;
   const hit=hitTestBar(e);if(!hit)return;
   const ui=this.structureUI;if(!ui)return;
   if(hit.inHeader){
    e.preventDefault();
    const field=ui.overrides[hit.barIdx];if(!field)return;
    const next=MODE_CYCLE[(MODE_CYCLE.indexOf(field.value)+1)%MODE_CYCLE.length];
    field.value=next;
    field.dispatchEvent(new Event('input',{bubbles:true}));
    return;
   }
   if(ui.route.value==='hybrid'){
    e.preventDefault();
    dragBar=hit.barIdx;
    mapCanvas.setPointerCapture?.(e.pointerId);
    setBarDepth(dragBar,hit.bodyY);
   }
  });
  mapCanvas.addEventListener('pointermove',e=>{
   const hit=hitTestBar(e);
   if(dragBar>=0&&hit){
    setBarDepth(dragBar,hit.bodyY);
    hoverInfo={barIdx:dragBar,inHeader:false,dragging:true};
    this.drawStructureRibbonMap(hoverInfo);
    return;
   }
   hoverInfo=hit?{barIdx:hit.barIdx,inHeader:hit.inHeader,dragging:false}:null;
   mapCanvas.style.cursor=hit?(hit.inHeader?'pointer':this.structureUI?.route?.value==='hybrid'?'ns-resize':'default'):'default';
   this.drawStructureRibbonMap(hoverInfo);
  });
  const endDrag=()=>{if(dragBar>=0){dragBar=-1;this.drawStructureRibbonMap(hoverInfo)}};
  mapCanvas.addEventListener('pointerup',endDrag);
  mapCanvas.addEventListener('pointercancel',endDrag);
  mapCanvas.addEventListener('pointerleave',()=>{if(dragBar<0){hoverInfo=null;this.drawStructureRibbonMap(null)}});
  mapCanvas.addEventListener('dblclick',e=>{
   const hit=hitTestBar(e);if(!hit||hit.inHeader)return;
   const ui=this.structureUI;if(!ui||ui.route.value!=='hybrid')return;
   const field=ui.depths[hit.barIdx];if(!field)return;
   field.value='';
   field.dispatchEvent(new Event('input',{bubbles:true}));
  });

  /* Row 3: Tier-2 Collapsible Fine Drawer (synchronized 2-way with structureUI) */
  const fineDrawer=$('div',{class:'xwe-str-fine','data-xwe-str-fine':'true',hidden:'hidden'});
  fineBtn.addEventListener('click',()=>{
   const open=fineDrawer.hidden;
   fineDrawer.hidden=!open;
   fineBtn.setAttribute('aria-expanded',String(open));
   fineBtn.setAttribute('aria-pressed',String(open));
  });
  const fineRow1=$('div',{class:'xwe-str-fine-row'});
  const fineField=(lbl,el)=>{const w=$('label',{class:'xwe-str-fine-field'});w.append($('span',{class:'xwe-paint-label'},lbl),el);return w};
  const fPreset=$('select',{class:'xwe-paint-select','aria-label':'Fine preset'});
  const fBars=$('select',{class:'xwe-paint-select','aria-label':'Fine bars'});
  for(const [value,title] of this.structureBarChoices())fBars.append($('option',{value},title));
  const fSteps=$('select',{class:'xwe-paint-select','aria-label':'Fine steps per bar'});
  fSteps.append($('option',{value:'auto'},'Auto · counts'));
  for(const n of [4,6,8,12,16,24,32])fSteps.append($('option',{value:String(n)},n+'/bar'));
  const fFit=$('select',{class:'xwe-paint-select','aria-label':'Fine time fit'});
  for(const [v,l] of [['stretch','Stretch'],['tile','Loop'],['crop','1:1']])fFit.append($('option',{value:v},l));
  const fSeed=$('input',{type:'number',class:'xwe-str-seed-in',min:1,max:999999,step:1,value:1,'aria-label':'Fine variation seed'});
  const fDiff=$('button',{type:'button',class:'xwe-str-btn','data-xwe-str-diff':'true',title:'Listen only to the difference (transformed minus untouched selection)'},'Difference');
  fDiff.addEventListener('click',()=>this.runStructureTransfer('diff'));
  const fMatchLbl=$('label',{class:'xwe-str-check',title:'Match Preview and Before RMS loudness for honest A/B comparison'});
  const fMatch=$('input',{type:'checkbox'});
  fMatchLbl.append(fMatch,$('span',{},'Level-match A/B'));
  fineRow1.append(
   fineField('Preset',fPreset),
   fineField('Grid',fBars),
   fineField('Steps',fSteps),
   fineField('Fit',fFit),
   fineField('Seed',fSeed),
   fDiff,
   fMatchLbl
  );

  const fineRow2=$('div',{class:'xwe-str-fine-sliders'});
  const fineSliders={};
  for(const [k,lbl,tip] of [
   ['timing','Timing','Straight grid (0%) to Blueprint groove timing (100%)'],
   ['flow','Legato','Connect sustained notes across steps. At zero, retrigger each step.'],
   ['dynamics','Accents','Follow Blueprint loudness & articulation'],
   ['structure','Structure','Strength of spectral rhythm & dynamics transfer'],
   ['harmony','Harmony','Pitch skeleton pull, slice match or mirror depth'],
   ['halo','Halo','Noise-to-Grid transmutation & shimmering overtones'],
   ['orbit','Xen-Orbit','Microtonal stereo orbital spread (>160 Hz)']
  ]){
   const w=$('label',{class:'xwe-str-fine-slider',title:tip});
   const inp=$('input',{type:'range',min:0,max:100,value:50,'aria-label':'Fine '+lbl});
   const out=$('span',{class:'xwe-str-macro-val'},'50%');
   w.append($('span',{class:'xwe-paint-label'},lbl),inp,out);
   fineSliders[k]={wrap:w,input:inp,val:out};
   fineRow2.append(w);
  }
  fineDrawer.append(fineRow1,fineRow2);

  /* Bind Fine drawer controls -> canonical structureUI */
  const bindVal=(el,getTarget,ev='input')=>{
   el.addEventListener(ev,()=>{
    const t=getTarget();if(!t)return;
    t.value=el.value;
    if(t.type==='range'&&t.nextElementSibling)t.nextElementSibling.textContent=t.value+'%';
    t.dispatchEvent(new Event('input',{bubbles:true}));
   });
  };
  bindVal(fPreset,()=>this.structureUI?.presets,'change');
  bindVal(fBars,()=>this.structureUI?.bars,'change');
  bindVal(fSteps,()=>this.structureUI?.steps,'change');
  bindVal(fFit,()=>this.structureUI?.fit,'change');
  bindVal(fSeed,()=>this.structureUI?.seed,'input');
  fMatch.addEventListener('change',()=>{
   const ui=this.structureUI;if(!ui)return;
   ui.match.checked=fMatch.checked;
   ui.match.dispatchEvent(new Event('input',{bubbles:true}));
  });
  for(const [k,fs] of Object.entries(fineSliders)){
   fs.input.addEventListener('input',()=>{
    const ui=this.structureUI;if(!ui)return;
    const t=k==='timing'||k==='flow'||k==='dynamics'?ui.controls[k]:ui.sliders[k];
    if(!t)return;
    t.value=fs.input.value;
    if(t.nextElementSibling)t.nextElementSibling.textContent=t.value+'%';
    fs.val.textContent=t.value+'%';
    t.dispatchEvent(new Event('input',{bubbles:true}));
   });
  }

  const expression=$('details',{class:'xwe-expression'});
  const caption=$('summary',{},'Expression · transfer performance');
  const palette=$('div',{class:'xwe-str-row'});
  const original=$('input',{type:'checkbox','aria-label':'Original order'});
  const order=$('label',{title:'Play the target continuously and use only the expression controls and Mix.'});
  order.append(original,$('span',{},'Original order'));
  const voice=$('select',{class:'xwe-paint-select','aria-label':'Melody voice'});
  for(const [id,title] of [['relative','Follow · target register'],['absolute','Follow · capture pitch'],['mirror','Mirror intervals'],['duet','Duet · add voice']])voice.append($('option',{value:id},title));
  const lane=$('div',{class:'xwe-str-row'}),fields={};
  for(const [key,name,min,tip] of [
   ['volume','Volume',-100,'Right follows capture dynamics. Left ducks the target on accents.'],
   ['melody','Melody',0,'Move voiced notes toward the capture. Best with one clear melodic line.'],
   ['bends','Bends',-100,'Transfer vibrato and small pitch scoops, independent of the notes. Negative values invert the bends.'],
   ['colour','Brightness',-100,'Follow bright and dark gestures, or invert their direction.'],
   ['pan','Pan',-100,'Follow or mirror stereo movement. Requires a stereo source and target.']
  ]){
   const f=makeMacro(key,name,tip);
   f.input.min=min;f.input.value=0;f.val.textContent='0%';
   fields[key]=f;lane.append(f.wrap);
  }
  const readExpression=()=>({original:original.checked,voice:voice.value,
   ...Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,Number(f.input.value)/100]))});
  const updateExpression=()=>{
   for(const f of Object.values(fields))f.val.textContent=f.input.value+'%';
   const active=Object.values(fields).some(f=>Number(f.input.value));
   caption.textContent='Expression · '+(original.checked?'Original order':active?'On · after transformation':'transfer performance');
   this.stopStructureTransfer();this.structureCache=null;
   this.syncStructureRibbon(true);
  };
  for(const [title,style,values] of [
   ['Breathe','relative',[90,0,0,45,25]],['Sing','relative',[70,100,0,20,0]],
   ['Duet','duet',[40,100,0,25,55]],['Answer','mirror',[-70,90,0,-40,-65]],['Vibrato','relative',[15,0,100,0,0]],['Reset','relative',[0,0,0,0,0]]
  ])palette.append(button(title,()=>{
   voice.value=style;
   if(title==='Reset')original.checked=false;
   Object.values(fields).forEach((f,i)=>f.input.value=values[i]);
   updateExpression();
  },{class:'xwe-str-btn'}));
  palette.append(voice,order);
  expression.append(caption,palette,lane,$('div',{class:'xwe-small'},'Negative values duck Volume or invert Bends, Brightness and Pan. Original order bypasses the selected transformation.'));
  expression.addEventListener('input',updateExpression);
  rootEl.append(topRow,deckRow,expression,stage,fineDrawer);

  this.structureRibbonUI={
   root:rootEl,readExpression,original,fields,dnaZone,capBtn,capsule,spark,dnaMeta,clipBtn,clearBtn,swapBtn,
   routeBtns,patternWrap,patternTag,patternSeg,patternBtns,diceBtn,deckDiv,modeWrap,modeTag,modeSeg,modeBtns,gridBtn,
   m1,m2,m3,previewBtn,beforeBtn,applyBtn,fineBtn,fineDrawer,
   stage,mapCanvas,stageReadout,resetBarsBtn,
   fPreset,fBars,fSteps,fFit,fSeed,fDiff,fMatch,fineSliders
  };
  return rootEl;
 }
 drawStructureSparkline(profileData,ready){
  const r=this.structureRibbonUI;if(!r?.spark)return;
  const cv=r.spark,ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#060d1c';
  ctx.fillRect(0,0,W,H);
  ctx.strokeStyle='rgba(148,163,184,0.16)';
  ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(0,H-5.5);ctx.lineTo(W,H-5.5);ctx.stroke();
  if(!ready||!profileData?.profile?.length){
   ctx.fillStyle='rgba(100,116,139,0.28)';
   for(let i=0;i<24;i++){
    const x=4+i*((W-8)/24);
    ctx.fillRect(x,H-10,3,4);
   }
   return;
  }
  const prof=profileData.profile,n=prof.length,step=(W-8)/n;
  for(let i=0;i<n;i++){
   const v=clamp(prof[i],0,1);
   const h=Math.max(2,v*(H-11));
   const x=4+i*step;
   ctx.fillStyle=v>0.72?'#fbbf24':v>0.36?'#38bdf8':'rgba(56,189,248,0.45)';
   ctx.fillRect(x,H-5-h,Math.max(1.5,step-1.2),h);
  }
 }
 scheduleStructureLivePlan(immediate=false){
  if(this._strPlanTimer){clearTimeout(this._strPlanTimer);this._strPlanTimer=null}
  const run=()=>{
   this._strPlanTimer=null;
   this.computeStructureLivePlan();
  };
  if(immediate)run();
  else this._strPlanTimer=setTimeout(run,28);
 }
 structureBarChoices(){
  return [['auto','Auto · Snap'],['meter','Taktometer'],['free','Free'],...Array.from({length:64},(_,i)=>[String(i+1),(i+1)+(i?' bars':' bar')])];
 }
 structureLayout(choice=this.structureUI?.bars.value,steps=this.structureUI?.steps.value){
  const doc=this.doc,sr=doc?.sampleRate||48000;
  const start=(doc?.selection.start||0)/sr,end=(doc?.selection.end||0)/sr;
  const bp=this.getActiveStructureBlueprint?.(),host=this.activeWorkspace!=='scratch';
  const timing=root.__XenWaveStructureDSP?.structureTiming;
  if(!timing||end<=start)return {bars:[0,1],ticks:[0,1],edges:[0,1],starts:[0],labels:['Free'],source:'Free'};
  const layout=timing({start,end,choice,steps:Number(steps)||'auto',
   shortest:Math.min(end-start,bp?.frames/(bp?.sampleRate||sr)||end-start),
   meta:host?this.options.meterInfo?.():null,...(host?this.options.structureGrid?.():null)});
  this.structureUI?.ensureBars?.(layout.starts.length);
  return layout;
 }
 computeStructureLivePlan(){
  const r=this.structureRibbonUI,ui=this.structureUI;
  if(!r||!ui||this.paint?.tool!=='structure')return;
  const bp=this.getActiveStructureBlueprint();
  const doc=this.doc;
  if(!bp||!doc?.frames){
   this.structureLivePlan=null;
   this.structureLiveError=null;
   this.drawStructureRibbonMap(null);
   return;
  }
  const {start:a,end:b}=doc.selection,sr=doc.sampleRate;
  if(b-a<Math.round(0.05*sr)){
   this.structureLivePlan=null;
   this.structureLiveError='Drag-select at least 50 ms on the wave as your Target passage.';
   this.drawStructureRibbonMap(null);
   return;
  }
  if(ui.route.value==='spectral'||r.original.checked){
   this.structureLivePlan={spectralOnly:true,length:b-a,targetSec:(b-a)/sr,bpSec:bp.frames/(bp.sampleRate||sr),bpProfile:bp.profile};
   this.structureLiveError=null;
   this.drawStructureRibbonMap(null);
   return;
  }
  const api=root.__XenWaveStructureDSP;
  if(!api?.previewArrangementPlan){this.drawStructureRibbonMap(null);return}
  const timingMap=this.structureLayout(),bars=timingMap.starts.length;
  const picked=this.channel==='all'||doc.channels.length===1?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  const opts={
   fit:ui.fit.value,
   swap:!!ui.swap.checked,
   blueprintSampleRate:bp.sampleRate||sr,
   arrangement:{
    mode:ui.pattern.value,
    timingMap,cells:timingMap.edges.length-1,
    seed:Number(ui.seed.value)||1,
    flow:Number(ui.controls.flow.value)/100,timing:Number(ui.controls.timing.value)/100,
    dynamics:Number(ui.controls.dynamics.value)/100,
    barModes:ui.overrides.slice(0,bars).map(v=>v.value)
   }
  };
  const sig=JSON.stringify([doc.id,doc.revision,a,b,picked,bp.frames,bp.sampleRate,opts]);
  if(this._strPlanSource===bp.channels&&this._strPlanSig===sig&&this.structureLivePlan&&!this.structureLivePlan.spectralOnly){
   this.drawStructureRibbonMap(null);
   return;
  }
  try{
   const target=picked.map(i=>doc.channels[i].subarray(a,b));
   const plan=api.previewArrangementPlan(target,bp.channels,sr,opts);
   this._strPlanSource=bp.channels;this._strPlanSig=sig;
   this.structureLivePlan=plan;
   this.structureLiveError=null;
  }catch(err){
   this._strPlanSig=null;
   this.structureLivePlan=null;
   this.structureLiveError=err?.message||'Adjust Bars / Steps or select a longer passage.';
  }
  this.drawStructureRibbonMap(null);
 }
 drawStructureRibbonMap(hoverInfo=null){
  const r=this.structureRibbonUI,ui=this.structureUI;
  if(!r?.mapCanvas||!ui)return;
  const cv=r.mapCanvas;
  const cssW=Math.max(420,Math.round(cv.clientWidth||960));
  const cssH=90;
  const dpr=Math.min(2,root.devicePixelRatio||1);
  if(cv.width!==Math.round(cssW*dpr)||cv.height!==Math.round(cssH*dpr)){
   cv.width=Math.round(cssW*dpr);
   cv.height=Math.round(cssH*dpr);
  }
  const ctx=cv.getContext('2d');
  ctx.save();
  ctx.scale(dpr,dpr);
  const W=cssW,H=cssH,HEAD=24,BODY=H-HEAD;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#070e1c';
  ctx.fillRect(0,0,W,H);

  const bp=this.getActiveStructureBlueprint();
  const route=ui.route.value;
  const layout=this.structureLayout(),bars=layout.starts.length;
  const defaultMode=ui.pattern.value;
  const globalDepth=Number(ui.controls.depth.value)/100;
  const hasOverrides=ui.overrides.slice(0,bars).some(v=>!!v.value)||(route==='hybrid'&&ui.depths.slice(0,bars).some(v=>v.value!==''));
  if(r.resetBarsBtn)r.resetBarsBtn.hidden=r.original.checked||!hasOverrides||route==='spectral';

  const modeShort={groove:'Groove',mosaic:'Mosaic',contour:'Contour',fracture:'Fracture'};
  const modeAccent={groove:'#38bdf8',mosaic:'#a78bfa',contour:'#34d399',fracture:'#fbbf24'};

  if(!bp){
   ctx.fillStyle='rgba(15,23,42,0.55)';
   ctx.fillRect(0,0,W,HEAD);
   ctx.strokeStyle='rgba(56,189,248,0.22)';
   ctx.setLineDash([4,4]);
   ctx.strokeRect(10.5,HEAD+10.5,W-21,BODY-21);
   ctx.setLineDash([]);
   ctx.fillStyle='#94a3b8';
   ctx.font='500 12px system-ui,-apple-system,sans-serif';
   ctx.textAlign='center';
   ctx.fillText('1 · Drag-select a source passage on the wave and click Capture   →   2 · Select your target passage to see the live bar map',W/2,HEAD+BODY/2+4);
   r.stageReadout.textContent='Blueprint slot empty · Capture a source passage or press Ctrl+C.';
   ctx.restore();
   return;
  }

  if(route==='spectral'||r.original.checked){
   /* Spectral continuous lane: show Blueprint accent silhouette vs Target timeline */
   ctx.fillStyle='rgba(15,23,42,0.72)';
   ctx.fillRect(0,0,W,HEAD);
   ctx.fillStyle='#c4b5fd';
   ctx.font='600 11px ui-monospace,SFMono-Regular,Menlo,monospace';
   ctx.textAlign='left';
   const activeModeLabel=ui.mode.options[ui.mode.selectedIndex]?.textContent||ui.mode.value;
   ctx.fillText(r.original.checked?'EXPRESSION · ORIGINAL ORDER':`SPECTRAL CONTINUOUS · ${activeModeLabel.toUpperCase()} · FIT ${ui.fit.value.toUpperCase()}`,10,16);
   const prof=bp.profile?.profile;
   if(prof?.length){
    const n=prof.length,bw=(W-20)/n;
    for(let i=0;i<n;i++){
     const v=clamp(prof[i],0,1),bh=Math.max(2,v*(BODY-16));
     ctx.fillStyle=v>0.7?'rgba(196,181,253,0.88)':'rgba(56,189,248,0.55)';
     ctx.fillRect(10+i*bw,H-8-bh,Math.max(2,bw-2),bh);
    }
   }
   r.stageReadout.textContent=r.original.checked?'Capture dynamics · continuous target · Preview to hear expression':this.structureLiveError||`Continuous STFT cross-breed (${activeModeLabel}) · Blueprint ${fmt(bp.frames/(bp.sampleRate||48000),2)} s · press ▶ Preview to audition.`;
   ctx.restore();
   return;
  }

  /* Bar header strip (clickable per bar) */
  ctx.fillStyle='rgba(148,163,184,.22)';
  for(const tick of layout.ticks)ctx.fillRect(Math.round(W*tick),HEAD,1,BODY);
  ctx.fillStyle='#0b1426';
  ctx.fillRect(0,0,W,HEAD);
  ctx.strokeStyle='rgba(148,163,184,0.18)';
  ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(0,HEAD-0.5);ctx.lineTo(W,HEAD-0.5);ctx.stroke();

  for(let bi=0;bi<bars;bi++){
   const x0=layout.bars[bi]*W,barW=layout.bars[bi+1]*W-x0;
   const ov=ui.overrides[bi]?.value||'';
   const activeM=ov||defaultMode;
   const dField=ui.depths[bi]?.value;
   const depthVal=route==='hybrid'?(dField===''||dField==null?globalDepth:Number(dField)/100):0;
   const isHov=hoverInfo&&hoverInfo.barIdx===bi;

   if(isHov&&hoverInfo.inHeader){
    ctx.fillStyle='rgba(56,189,248,0.16)';
    ctx.fillRect(x0,0,barW,HEAD-1);
   }else if(ov){
    ctx.fillStyle='rgba(251,191,36,0.10)';
    ctx.fillRect(x0,0,barW,HEAD-1);
   }
   if(bi>0){
    ctx.strokeStyle='rgba(148,163,184,0.22)';
    ctx.beginPath();ctx.moveTo(x0+0.5,0);ctx.lineTo(x0+0.5,H);ctx.stroke();
   }
   /* Header label */
   ctx.font='600 10.5px ui-monospace,SFMono-Regular,Menlo,monospace';
   ctx.textAlign='left';
   ctx.fillStyle=ov?modeAccent[activeM]:'#cbd5e1';
   const tag=layout.labels[bi]+(barW>=138?' · '+modeShort[activeM]:'');
   if(barW>=18)ctx.fillText(tag,x0+3,15,Math.max(1,barW-(route==='hybrid'&&barW>=78?43:6)));
   if(route==='hybrid'&&barW>=78){
    ctx.textAlign='right';
    ctx.fillStyle=dField!==''&&dField!=null?'#c4b5fd':'rgba(148,163,184,0.75)';
    ctx.fillText(Math.round(depthVal*100)+'%',x0+barW-6,15);
   }

   /* Hybrid per-bar spectral depth luminous veil */
   if(route==='hybrid'&&depthVal>0.005){
    const vh=depthVal*(BODY-4);
    const vy=H-vh;
    const grad=ctx.createLinearGradient(0,vy,0,H);
    grad.addColorStop(0,'rgba(167,139,250,0.26)');
    grad.addColorStop(1,'rgba(56,189,248,0.08)');
    ctx.fillStyle=grad;
    ctx.fillRect(x0+1,vy,Math.max(1,barW-2),vh);
    ctx.fillStyle=isHov&&!hoverInfo.inHeader?'#e9d5ff':'rgba(196,181,253,0.75)';
    ctx.fillRect(x0+1,vy,Math.max(1,barW-2),isHov&&!hoverInfo.inHeader?2:1.2);
   }
  }

  /* Step slice bars from live plan */
  const live=this.structureLivePlan;
  if(live?.plan?.length&&live.length>0){
   const scale=W/live.length;
   const usableH=BODY-10;
   for(let i=0;i<live.plan.length;i++){
    const st=live.plan[i];
    if(st.index<0)continue;
    const x=st.a*scale;
    const totalW=Math.max(1.5,(st.b-st.a)*scale);
    const w=totalW/st.repeats;
    const bh=Math.max(3,clamp(st.level,0.05,1)*usableH);
    const y=H-4-bh;
    const hue=(st.index*137.508)%360;
    ctx.fillStyle=`hsl(${hue.toFixed(1)} 74% 64%)`;
    for(let j=0;j<st.repeats;j++){
     const rx=x+j*w+(st.tied?-1.5:0.5);
     const rw=Math.max(1.1,w-1.4)+(st.tied?2:0);
     ctx.fillRect(rx,y,rw,bh);
    }
    if(st.reverse){
     ctx.fillStyle='#f8fafc';
     ctx.fillRect(x+0.5,H-3,Math.max(1.5,totalW-1),2.2);
    }
   }
   if(hoverInfo&&hoverInfo.barIdx>=0){
    const bi=hoverInfo.barIdx;
    const ov=ui.overrides[bi]?.value||'';
    const mName=modeShort[ov||defaultMode];
    const dField=ui.depths[bi]?.value;
    const dPct=Math.round((dField===''||dField==null?globalDepth:Number(dField)/100)*100);
    r.stageReadout.textContent=route==='hybrid'
     ?`${layout.source} · ${layout.labels[bi]} · ${mName}${ov?' (custom)':' (main)'} · Spectral depth ${dPct}% · click header to cycle mode · drag vertically for depth (dbl-click resets)`
     :`${layout.source} · ${layout.labels[bi]} · ${mName}${ov?' (custom)':' (main)'} · click bar header to cycle mode`;
   }else{
    r.stageReadout.textContent=`${layout.source} · ${live.plan.length} steps · ${live.hits} hits · ${live.used} target slices · same colour = recalled slice · click bar header to switch mode`+(route==='hybrid'?' · drag bar vertically for spectral depth':'');
   }
  }else if(this.structureLiveError){
   ctx.fillStyle='#fca5a5';
   ctx.font='500 11.5px system-ui,-apple-system,sans-serif';
   ctx.textAlign='center';
   ctx.fillText(this.structureLiveError,W/2,HEAD+BODY/2+4);
   r.stageReadout.textContent=this.structureLiveError;
  }else{
   r.stageReadout.textContent='Select a target passage on the wave to preview the live bar map.';
  }
  ctx.restore();
 }
 syncStructureRibbon(refreshPlan=false){
  const r=this.structureRibbonUI,ui=this.structureUI;
  if(!r||!ui)return;
  const bp=this.getActiveStructureBlueprint();
  const ready=!!bp;
  r.dnaZone.dataset.ready=String(ready);
  r.capBtn.textContent=ready?'Recapture':'1 · Capture';
  r.capBtn.dataset.guided=String(!ready);
  const clipDiffers=!!(clipboard?.frames>0&&clipboard.channels?.length&&(!this.structureBlueprint||this.structureBlueprint.ref!==clipboard));
  r.clipBtn.hidden=!clipDiffers;
  r.clearBtn.hidden=!this.structureBlueprint;
  r.swapBtn.setAttribute('aria-pressed',String(!!ui.swap.checked));
  if(ready){
   const sr=bp.sampleRate||this.doc?.sampleRate||48000;
   const sec=bp.frames/sr;
   const sel=this.doc?.selection,selSec=sel&&sel.end>sel.start?(sel.end-sel.start)/this.doc.sampleRate:0;
   const hits=bp.profile?.hits||0;
   const srcTag=bp.source==='clipboard'?'Clip':'DNA';
   r.dnaMeta.textContent=`${srcTag} ${fmt(sec,2)} s · ${hits} hits`+(selSec>0?` → ${fmt(selSec,2)} s`:'');
  }else{
   r.dnaMeta.textContent='Select source → Capture';
  }
  this.drawStructureSparkline(bp?.profile||null,ready);

  const route=ui.route.value;
  for(const b of r.routeBtns)b.setAttribute('aria-pressed',String(!r.original.checked&&b.dataset.xweStrRoute===route));
  const direct=r.original.checked;
  r.m1.wrap.hidden=r.m2.wrap.hidden=direct;
  r.fields.pan.input.disabled=!(bp?.channels?.length===2&&this.doc?.channels?.length===2&&this.channel==='all');
  r.patternWrap.hidden=direct||route==='spectral';
  r.patternTag.hidden=route!=='hybrid';
  for(const b of r.patternBtns)b.setAttribute('aria-pressed',String(b.dataset.xweStrPattern===ui.pattern.value));
  r.diceBtn.disabled=ui.seed.disabled;
  r.diceBtn.title=`Roll variation seed (current #${ui.seed.value}) — updates Structure Map live`;
  r.deckDiv.hidden=direct||route!=='hybrid';
  r.modeWrap.hidden=direct||route==='arrange';
  r.modeTag.hidden=route!=='hybrid';
  for(const b of r.modeBtns)b.setAttribute('aria-pressed',String(b.dataset.xweStrMode===ui.mode.value));
  r.gridBtn.hidden=route==='arrange';
  r.gridBtn.setAttribute('aria-pressed',String(ui.grid.value==='live'));

  /* Sync 3 context-aware macro sliders */
  if(route==='arrange'){
   r.m1.lbl.textContent='Accents';r.m1.input.value=ui.controls.dynamics.value;r.m1.val.textContent=ui.controls.dynamics.value+'%';
   r.m2.lbl.textContent='Timing';r.m2.input.value=ui.controls.timing.value;r.m2.val.textContent=ui.controls.timing.value+'%';
  }else if(route==='hybrid'){
   r.m1.lbl.textContent='Accents';r.m1.input.value=ui.controls.dynamics.value;r.m1.val.textContent=ui.controls.dynamics.value+'%';
   r.m2.lbl.textContent='Depth';r.m2.input.value=ui.controls.depth.value;r.m2.val.textContent=ui.controls.depth.value+'%';
  }else{
   r.m1.lbl.textContent='Follow';r.m1.input.value=ui.sliders.structure.value;r.m1.val.textContent=ui.sliders.structure.value+'%';
   r.m2.lbl.textContent='Harmony';r.m2.input.value=ui.sliders.harmony.value;r.m2.val.textContent=ui.sliders.harmony.value+'%';
  }
  r.m3.input.value=ui.sliders.mix.value;r.m3.val.textContent=ui.sliders.mix.value+'%';

  /* Populate Preset options once */
  if(!r.fPreset.options.length&&ui.presets.options.length){
   for(const opt of ui.presets.options){
    const o=$('option',{value:opt.value},opt.textContent);
    if(opt.disabled)o.disabled=true;
    r.fPreset.append(o);
   }
  }
  r.fPreset.value=ui.presets.value;
  r.fBars.value=ui.bars.value;
  r.fSteps.value=ui.steps.value;
  r.fFit.value=ui.fit.value;
  r.fSeed.value=ui.seed.value;
  r.fSeed.disabled=ui.seed.disabled;
  r.fMatch.checked=ui.match.checked;
  for(const [k,fs] of Object.entries(r.fineSliders)){
   const t=k==='timing'||k==='flow'||k==='dynamics'?ui.controls[k]:ui.sliders[k];
   if(!t)continue;
   fs.input.value=t.value;
   fs.input.disabled=t.disabled;
   fs.val.textContent=t.value+'%';
   fs.wrap.hidden=(k==='timing'||k==='flow'||k==='dynamics')?route==='spectral':route==='arrange';
  }
  r.fBars.parentElement.hidden=route==='spectral';
  r.fSteps.parentElement.hidden=route==='spectral'||this.structureLayout().source==='Free';
  r.fSeed.parentElement.hidden=route==='spectral';

  /* Transport button state sync (dim Preview/Apply until DNA or Clipboard is ready) */
  r.previewBtn.textContent=ui.preview.textContent==='Preview'?'▶ Preview':ui.preview.textContent;
  r.previewBtn.disabled=!ready&&!this.structureNode;
  r.fDiff.textContent=ui.diff.textContent;
  r.fDiff.disabled=!ready&&!this.structureNode;
  r.beforeBtn.disabled=ui.compare.disabled;
  r.beforeBtn.setAttribute('aria-pressed',ui.compare.getAttribute('aria-pressed')||'false');
  r.applyBtn.disabled=ui.apply.disabled||!ready;

  if(this.paint?.tool==='structure'){
   this.scheduleStructureLivePlan(!!refreshPlan);
  }
 }
 buildStructureTransfer(){
  const api=root.__XenWaveStructureDSP;
  const panel=$('details',{class:'xwe-detail-repair xwe-structure-panel xwe-structure','data-xwe-structure':'true','data-xwe-structure-panel':'true'});
  const blueprint=$('div',{class:'xwe-structure-blueprint','data-xwe-structure-blueprint':'true','data-ready':'false'},'Clipboard empty · Copy a passage (Ctrl+C), then select the target region.');
  const info=$('div',{class:'xwe-small','data-xwe-structure-info':'true','aria-live':'polite'},'Capture a phrase and select the target passage.');
  panel.append($('summary',{},'Extract Structure'),blueprint);

  const presets=$('select',{'aria-label':'Structure preset','data-xwe-structure-preset':'true'});
  const recipes=api?.PRESETS||[
   {name:'Rhythmic Mosaicing',mode:'groove',fit:'stretch',gridLock:false,structure:88,harmony:75,halo:20,orbit:30,mix:100},
   {name:'Sing Blueprint Melody',mode:'skeleton',fit:'stretch',gridLock:false,structure:70,harmony:85,halo:35,orbit:25,mix:100},
   {name:'Alien Hybrid Vocoder',mode:'cross',fit:'stretch',gridLock:false,structure:82,harmony:70,halo:40,orbit:48,mix:100},
   {name:'Broken Audio → Crystal Halo',mode:'alchemist',fit:'stretch',gridLock:true,structure:75,harmony:80,halo:88,orbit:62,mix:100},
   {name:'Psychedelic Time Shatter',mode:'shatter',fit:'stretch',gridLock:true,structure:85,harmony:78,halo:65,orbit:72,mix:100},
   {name:'Inverted Xen Counterpoint',mode:'mirror',fit:'stretch',gridLock:true,structure:80,harmony:82,halo:50,orbit:55,mix:100}
  ];
  const programs=[
   {name:'Mosaic · target notes only',route:'arrange',pattern:'mosaic',mode:'groove'},
   {name:'Contour → Harmonic Skeleton',route:'hybrid',pattern:'contour',mode:'skeleton',depth:55},
   {name:'Fracture → Transient Shatter',route:'hybrid',pattern:'fracture',mode:'shatter',depth:65},
   {name:'Groove → Spectral Cross-Breed',route:'hybrid',pattern:'groove',mode:'cross',depth:45},
   ...recipes
  ];
  for(const [i,rec] of programs.entries())presets.append($('option',{value:i},rec.name));
  presets.append($('option',{value:'custom',disabled:''},'Custom'));

  const modeSelect=$('select',{'aria-label':'Cross-breed mode','data-xwe-structure-mode':'true'});
  const modes=api?.MODES||[
   {id:'groove',label:'Groove & Slice Re-Map',desc:'Re-organizes target slices & dynamics along the clipboard rhythm & phrasing.'},
   {id:'skeleton',label:'Harmonic Skeleton Morph',desc:'Warps target partials onto the clipboard melody & chord lines while keeping target timbre.'},
   {id:'cross',label:'Spectral Cross-Breed',desc:'Fuses target tone with clipboard formants, transients & cross-spectral resonance.'},
   {id:'alchemist',label:'Psychedelic Halo (Noise → Grid)',desc:'Turns noise, grit & artifacts into a tuned shimmering aura steered by the clipboard.'},
   {id:'shatter',label:'Transient Shatter & Melt',desc:'Blueprint attacks trigger living spectral freeze-trails & pitch-stepped echoes.'},
   {id:'mirror',label:'Counterpoint & Mirror',desc:'Places target into the clipboard negative-space pockets with inverted mirror harmony.'}
  ];
  for(const m of modes)modeSelect.append($('option',{value:m.id},m.label));
  const modeDesc=$('p',{class:'xwe-small xwe-structure-mode-desc','data-xwe-structure-mode-desc':'true'},modes[0].desc);

  const row=$('div',{class:'xwe-structure-row'});
  const fitSelect=$('select',{'aria-label':'Time alignment','data-xwe-structure-fit':'true',title:'How the copied Blueprint maps onto the Target selection length'});
  for(const [v,l] of [['stretch','Fit: Stretch'],['tile','Fit: Loop'],['crop','Fit: 1:1']])fitSelect.append($('option',{value:v},l));
  const gridSelect=$('select',{'aria-label':'Tuning lock','data-xwe-structure-grid':'true',title:'Follow Blueprint pitches freely or quantize harmonies & halo onto the active Live Room microtonal grid'});
  gridSelect.append($('option',{value:'off'},'Grid: Blueprint'),$('option',{value:'live'},'Grid: Live Room'));
  row.append(fitSelect,gridSelect);
  const route=$('select',{'aria-label':'Processing path'});
  for(const [value,name] of [['arrange','Arrange · native slices'],['spectral','Spectral · continuous'],['hybrid','Hybrid · arrange → spectral']])route.append($('option',{value},name));
  const sequence=$('div',{class:'xwe-sequence'});
  const select=(title,choices,value)=>{
   const field=$('select',{'aria-label':title});
   for(const [key,name] of choices)field.append($('option',{value:key},name));
   field.value=value;sequence.append(field);return field;
  };
  const choices=[['mosaic','Mosaic · recall motifs'],['groove','Groove · follow rhythm'],['contour','Contour · trace melody'],['fracture','Fracture · reverse & repeat']];
  const mode=select('Structure mode',choices,'mosaic');
  const grid=$('div',{class:'xwe-structure-grid'});
  const bars=select('Bars per passage',this.structureBarChoices(),'auto');
  const steps=select('Steps per bar',[['auto','Auto · counts'],...[4,6,8,12,16,24,32].map(n=>[n,n+' steps/bar'])],'auto');
  grid.append(bars,steps);sequence.append(grid);
  const arrange=$('details',{class:'xwe-structure-bars'});
  arrange.append($('summary',{},'Arrange individual bars'));
  const overrides=[],barRows=[],depths=[];
  const ensureBars=count=>{for(let i=overrides.length+1;i<=count;i++){
   const row=$('label',{},'Bar '+i),field=$('select',{'aria-label':'Bar '+i+' mode'});
   field.append($('option',{value:''},'Follow main mode'));
   for(const [value,name] of choices)field.append($('option',{value},name.split(' · ')[0]));
   const amount=$('select',{'aria-label':'Bar '+i+' spectral depth',title:'Spectral layer on this bar'});
   for(const v of ['',0,10,20,25,30,40,50,60,70,75,80,90,100])amount.append($('option',{value:v},v===''?'Depth':v+'%'));
   depths.push(amount);overrides.push(field);barRows.push(row);row.append(field,amount);arrange.append(row);
  }};
  ensureBars(1);sequence.append(arrange);
  const controls={},controlRows={};
  for(const [id,title,value,tip] of [
   ['timing','Timing',100,'Straight grid to the timing of the copied phrase'],
   ['flow','Legato',80,'Connect sustained notes across steps. At zero, retrigger each step.'],
   ['dynamics','Accents',80,'Follow the loudness pattern of the copied phrase'],
   ['depth','Spectral depth',65,'Blend the spectral transformation into the arranged slices before the final mix']
  ]){
   const row=$('label',{title:tip}),input=$('input',{type:'range',min:0,max:100,value,'aria-label':title}),val=$('span',{},value+'%');
   input.addEventListener('input',()=>{val.textContent=input.value+'%'});
   controls[id]=input;controlRows[id]=row;row.append($('span',{},title),input,val);sequence.append(row);
  }
  const seed=$('input',{type:'number',min:1,max:999999,step:1,value:1,'aria-label':'Variation'});
  const vary=button('New variation',()=>{seed.value=Number(seed.value)%999999+1;seed.dispatchEvent(new Event('input',{bubbles:true}))});
  const variation=$('label',{});variation.append(seed,vary);sequence.append(variation);
  const map=$('canvas',{width:640,height:96,hidden:'',role:'img','aria-label':'Structure map. Height shows copied accents, matching colours show repeated target slices.'});
  const layers=$('div',{class:'xwe-layers'});
  layers.append(modeSelect,modeDesc);
  panel.append(presets,route,row,sequence,layers);


  const sliders={};
  for(const [key,name,value,tip] of [
   ['structure','Structure',88,'How strongly the Blueprint rhythm, dynamics, slices or negative space reshape the Target.'],
   ['harmony','Harmony / Warp',75,'Pitch skeleton pull, concatenative slice matching (Groove), geometric fusion (Cross), or mirror depth.'],
   ['halo','Halo & Infill',20,'Noise-to-Grid transmutation, xenharmonic ghost overtones (>1.4 kHz), and liquid-glass upper diffusion.'],
   ['orbit','Xen-Orbit',30,'Microtonal stereo L/R partial detune & orbital panning above 160 Hz (sub-bass stays strictly mono).'],
   ['mix','Mix',100,'Dry / Wet crossfade with click-free selection edges.']
  ]){
   const r=$('label',{class:'xwe-structure-slider-row',title:tip}),input=$('input',{type:'range',min:0,max:100,value,'aria-label':name,'data-xwe-structure-slider':key}),val=$('span',{class:'xwe-structure-slider-val'},value+'%');
   input.addEventListener('input',()=>{val.textContent=input.value+'%'});
   sliders[key]=input;r.append($('span',{},name),input,val);(key==='mix'?panel:layers).append(r);
  }

  const checks=$('div',{class:'xwe-structure-checks'});
  const swapLbl=$('label',{class:'xwe-repair-listen',title:'Flip roles: use the Selection as Blueprint and re-organize the Clipboard sound matter into this slot.'});
  const swap=$('input',{type:'checkbox','data-xwe-structure-swap':'true'});swapLbl.append(swap,$('span',{},'Swap A ↔ B'));
  const matchLbl=$('label',{class:'xwe-repair-listen',title:'Match Preview and Before RMS for honest A/B comparison (does not affect Apply).'});
  const match=$('input',{type:'checkbox','data-xwe-structure-match':'true'});matchLbl.append(match,$('span',{},'Level-match A/B'));
  checks.append(swapLbl,matchLbl);
  panel.append(checks);

  const syncDesc=()=>{
   const hybrid=route.value==='hybrid';
   sequence.hidden=route.value==='spectral';
   layers.hidden=gridSelect.hidden=route.value==='arrange';
   controlRows.depth.hidden=!hybrid;
   sliders.harmony.disabled=hybrid&&modeSelect.value==='groove';
   depths.forEach(v=>v.hidden=!hybrid);
   const count=this.structureLayout(bars.value,steps.value).starts.length;
   ensureBars(count);
   barRows.forEach((v,i)=>v.hidden=i>=count);
   seed.disabled=vary.disabled=overrides.slice(0,count).every(v=>(v.value||mode.value)==='groove');

   const found=modes.find(m=>m.id===modeSelect.value);
   if(found)modeDesc.textContent=hybrid&&found.id==='groove'?'Shape the arranged slices with the copied band dynamics. Timing stays with the arrangement.':found.desc;
   if(found?.id==='cross')modeDesc.textContent='Mix blueprint transients and formants into the target spectrum. The copied sound can be audible.';
   if(!sequence.hidden)info.textContent={
    mosaic:'Repeated gestures recall the same target slice.',
    groove:'Follow copied accents and rests in target order.',
    contour:'Trace pitch movement using available notes. Best with single-note lines.',
    fracture:'Strong accents trigger rolls and reversed fragments.'
   }[mode.value];
   else info.textContent='Follow detected events without a bar grid.';

  };
  syncDesc();
  presets.addEventListener('input',()=>{
   const program=programs[Number(presets.value)];if(!program)return;
   const rec={...recipes.find(r=>r.mode===program.mode),...program};
   route.value=rec.route||'spectral';mode.value=rec.pattern||'mosaic';
   for(const field of [...overrides,...depths])field.value='';
   for(const [id,value] of Object.entries({timing:100,flow:80,dynamics:80,depth:rec.depth??65})){
    controls[id].value=String(value);controls[id].nextElementSibling.textContent=value+'%';
   }
   seed.value='1';swap.checked=false;

   modeSelect.value=rec.mode;fitSelect.value=rec.fit;gridSelect.value=rec.gridLock?'live':'off';
   for(const k of ['structure','harmony','halo','orbit','mix']){
    sliders[k].value=String(rec[k]);sliders[k].nextElementSibling.textContent=rec[k]+'%';
   }
   syncDesc();
  });

  const run=action=>this.runStructureTransfer(action);
  const actions=$('div',{class:'xwe-edit-grid'});
  const preview=button('Preview',()=>run('play'),{'data-xwe-structure-preview':'true'});
  const diff=button('Difference',()=>run('diff'),{'data-xwe-structure-diff':'true',title:'Listen to the transformed audio minus the untouched selection'});
  const compare=button('Before',()=>{const n=this.structureNode;if(n?.compareGrid){n.compareGrid(!n.originalActive);compare.setAttribute('aria-pressed',String(n.originalActive));this.structureRibbonUI?.beforeBtn?.setAttribute('aria-pressed',String(n.originalActive))}},{'data-xwe-structure-before':'true'});
  compare.disabled=true;
  const apply=button('Apply',()=>run('apply'),{class:'xwe-primary','data-xwe-structure-apply':'true'});
  actions.append(preview,diff,compare,apply);
  panel.append(map,actions,info);

  this.structureUI={ensureBars,route,pattern:mode,bars,steps,seed,controls,overrides,depths,map,panel,blueprint,presets,mode:modeSelect,modeDesc,fit:fitSelect,grid:gridSelect,sliders,swap,match,preview,diff,compare,apply,info};
  panel.addEventListener('input',event=>{
   this.stopStructureTransfer();
   if(event.target===match){info.textContent='Level matching '+(match.checked?'on':'off')+' for Preview / Before only.';this.syncStructureRibbon(false);return}
   syncDesc();map.hidden=true;
   if(event.target!==presets&&event.target!==match)presets.value='custom';
   this.structureCache=null;
   this.syncStructureRibbon(event.target.type!=='range');
  });
  panel.addEventListener('toggle',()=>{
   if(panel.open)this.syncStructureClipboard();
   else{this.stopStructureTransfer();this.structureCache=null}
  });
  this.syncStructureClipboard();
  this.syncStructureRibbon(false);
  return panel;
 }
 syncStructureClipboard(){
  const ui=this.structureUI;if(!ui)return;
  const activeBp=this.getActiveStructureBlueprint();
  const bpRef=activeBp?.ref||null;
  if(ui.clip!==bpRef){
   this.stopStructureTransfer();this.structureCache=null;ui.map.hidden=true;ui.clip=bpRef;
  }
  const ready=!!(activeBp&&activeBp.frames>0&&activeBp.channels?.length);
  ui.blueprint.dataset.ready=String(ready);
  if(ready){
   const sec=activeBp.frames/(activeBp.sampleRate||this.doc?.sampleRate||48000);
   const chTxt=activeBp.channels.length>1?'Stereo':'Mono';
   const sel=this.doc?.selection,selSec=sel&&sel.end>sel.start?(sel.end-sel.start)/this.doc.sampleRate:0;
   const tag=activeBp.source==='capture'?'Captured Blueprint':'Blueprint';
   ui.blueprint.textContent=`${tag}: ${fmt(sec,2)} s · ${chTxt} (${activeBp.frames} fr)`+(selSec>0?` → Target ${fmt(selSec,2)} s`:' · Select target');
  }else{
   ui.blueprint.textContent='Blueprint empty · Capture a passage or copy (Ctrl+C), then select the target region.';
  }
  this.syncStructureRibbon(false);
 }
 stopStructureTransfer(){
  this.structureToken=(this.structureToken||0)+1;
  this.structureJob?.abort();this.structureJob=null;
  if(this.structureNode){this.paint?.softStopPreviewNode?.(this.structureNode);this.structureNode=null}
  const ui=this.structureUI;if(!ui)return;
  ui.apply.disabled=false;ui.preview.textContent='Preview';ui.diff.textContent='Difference';
  ui.compare.disabled=true;ui.compare.setAttribute('aria-pressed','false');
  const r=this.structureRibbonUI;
  if(r){
   r.applyBtn.disabled=false;r.previewBtn.textContent='▶ Preview';r.fDiff.textContent='Difference';
   r.beforeBtn.disabled=true;r.beforeBtn.setAttribute('aria-pressed','false');
  }
 }
 renderStructureTransfer(payload,signal,progress){
  const api=root.__XenWaveStructureDSP;
  if(!api)return Promise.reject(new Error('Structure Transfer DSP module is not loaded.'));
  const body=api.workerSource()+`
   self.onmessage=e=>{
    try{
     const d=e.data;
     const r=self.__XenWaveStructureDSP.factory().renderStructure(d.target,d.blueprint,d.sr,d.opts,
      p=>self.postMessage({progress:p}));
     self.postMessage(r,r.channels.map(ch=>ch.buffer));
    }catch(error){self.postMessage({error:error.message})}
   };`;
  return this.runCoreWorkerJob(
   body,payload,[...payload.target,...payload.blueprint].map(ch=>ch.buffer),signal,progress,
   ()=>api.renderStructure(payload.target,payload.blueprint,payload.sr,payload.opts,progress),
   'Structure worker failed.'
  );
 }
 async runStructureTransfer(action){
  const ui=this.structureUI;if(!ui||!this.doc)return;
  const r=this.structureRibbonUI;
  const show=text=>{ui.info.textContent=text;if(r?.stageReadout)r.stageReadout.textContent=text;this.setStatus(text)};
  if(this.structureJob||(this.structureNode&&this.structureMode===action&&action!=='apply')){
   this.stopStructureTransfer();show('Stopped.');return;
  }
  if(action==='apply'&&this.warnUnappliedFx('Structure Transfer'))return;
  if(this.paint?.dirty){
   if(action==='apply'){if(!await this.commitPendingSpectral('Structure Transfer'))return}
   else{show('Apply or clear pending spectral edits first.');return}
  }
  const activeBp=this.getActiveStructureBlueprint();
  if(!activeBp?.frames||!activeBp.channels?.length){
   show('Capture a Blueprint passage (or Ctrl+C) first, then select the Target region.');return;
  }
  const doc=this.doc;if(!doc||this.structureUI!==ui)return;
  const {start:a,end:b}=doc.selection,sr=doc.sampleRate,clip=activeBp.ref||activeBp;
  if(b-a<Math.round(0.05*sr)){show('Select at least 50 ms as the Target passage.');return}
  const maxFrames=Math.round(90*sr);
  const expression=this.structureRibbonUI?.readExpression?.();
  if(!expression?.original&&ui.route.value!=='arrange'&&(b-a>maxFrames||activeBp.frames/(activeBp.sampleRate||sr)>90)){
   show('Select passages up to 90 s for Structure Transfer.');return;
  }
  const gridLock=ui.route.value!=='arrange'&&ui.grid.value==='live';
  if(!expression?.original&&ui.route.value!=='spectral'&&!ui.seed.disabled&&!ui.seed.checkValidity()){show('Choose a variation from 1 to 999999.');return}
  const timingMap=this.structureLayout(),bars=timingMap.starts.length;

  const gridSnap=gridLock?root.__XenLiveGrid?.snapshot?.()||null:null;
  const opts={
   route:ui.route.value,expression,
   arrangement:ui.route.value==='spectral'?null:{
    mode:ui.pattern.value,timingMap,cells:timingMap.edges.length-1,seed:Number(ui.seed.value),
    flow:Number(ui.controls.flow.value)/100,timing:Number(ui.controls.timing.value)/100,dynamics:Number(ui.controls.dynamics.value)/100,
    barModes:ui.overrides.slice(0,bars).map(v=>v.value),
    depths:ui.depths.slice(0,bars).map(v=>v.value===''?null:Number(v.value)/100)
   },
   depth:Number(ui.controls.depth.value)/100,
   mode:ui.mode.value,
   fit:ui.fit.value,
   gridLock:!!(gridLock&&gridSnap?.allowed?.length),
   grid:gridSnap?{rootHz:gridSnap.rootHz,period:gridSnap.period,allowed:gridSnap.allowed.slice()}:null,
   structure:Number(ui.sliders.structure.value)/100,
   harmony:Number(ui.sliders.harmony.value)/100,
   halo:Number(ui.sliders.halo.value)/100,
   orbit:Number(ui.sliders.orbit.value)/100,
   mix:Number(ui.sliders.mix.value)/100,
   swap:!!ui.swap.checked,
   edgeBlend:a>0||b<doc.frames,
   blueprintSampleRate:activeBp.sampleRate||sr
  };
  const picked=this.channel==='all'||doc.channels.length===1?doc.channels.map((_,i)=>i):[this.channel==='R'?1:0];
  const key=JSON.stringify([doc.id,doc.revision,doc.audioStateId,a,b,picked,opts]);
  this.stopAudio({keepContext:true});this.options.stopSourcePreview?.();
  const token=this.structureToken,controller=this.structureJob=new AbortController();
  ui.apply.disabled=true;if(r)r.applyBtn.disabled=true;
  this.structureMode=action;ui.preview.textContent='Cancel';if(r)r.previewBtn.textContent='Cancel';
  try{
   const before=picked.map(i=>doc.channels[i].subarray(a,b));
   let result=this.structureCache?.clip===clip&&this.structureCache.key===key?this.structureCache.result:null;
   if(!result){
    show('Extracting blueprint structure…');
    result=await this.renderStructureTransfer({
     target:before.map(ch=>ch.slice()),
     blueprint:activeBp.channels.map(ch=>ch.slice()),
     sr,
     opts
    },controller.signal,p=>show('Cross-breeding structure '+Math.round(p*100)+'%'));
   }
   if(token!==this.structureToken)return;
   const latestBp=this.getActiveStructureBlueprint();
   const latestRef=latestBp?.ref||latestBp||null;
   if(this.doc!==doc||this.paint?.dirty||clip!==latestRef||doc.selection.start!==a||doc.selection.end!==b){show('Audio changed while rendering. Run again.');return}
   if(opts.arrangement&&!expression?.original&&JSON.stringify(timingMap)!==JSON.stringify(this.structureLayout())){show('Grid changed while rendering. Run again.');return}
   this.structureCache={clip,key,result};
   const st=result.stats||{};
   const gridNote=gridLock&&st.peakCount!=null?(st.gridLocked?` · Grid (${gridSnap.tuningLabel})`:' · Live Room Grid unavailable'):'';
   ui.map.hidden=!st.plan;
   if(st.plan){
    const {plan}=st;
    const map=ui.map,ctx=map.getContext('2d'),scale=map.width/(b-a);
    map.hidden=false;ctx.clearRect(0,0,map.width,map.height);
    plan.forEach(({a,b,level,index,repeats,reverse},i)=>{
     if(timingMap.starts.includes(i)){ctx.fillStyle='#8097b5';ctx.fillRect(a*scale,0,2,map.height)}
     if(index<0)return;
     const w=(b-a)*scale/repeats;
     ctx.fillStyle='hsl('+((index*137.508)%360)+' 72% 66%)';
     for(let j=0;j<repeats;j++)ctx.fillRect(a*scale+j*w,90-level*80,Math.max(.7,w-2),level*80);
     if(reverse){ctx.fillStyle='#fff';ctx.fillRect(a*scale,92,w*repeats,3)}
    });
    this.structureLivePlan={...st,length:b-a,bars,timingMap};
    this.drawStructureRibbonMap(null);
   }
   const detail=opts.mix===0?'Mix 0%':expression?.original?'Original order':st.plan?st.hits+' hits · '+st.used+' target slices · same colour = same slice'+(st.plan.some(x=>x.mode==='contour')?' · pitched '+st.voiced+' → '+st.targetVoiced:''):
    st.slicesB+'→'+st.slicesA+' slices · '+st.peakCount+' avg peaks';
   const summary=(st.deltaDb==null?'Unchanged':expression?.original?'Expression':opts.route==='arrange'?'Arrange':opts.mode)+' · '+detail+((expression?.melody||expression?.bends)&&st.expression?' · '+st.voicedPercent+'% voiced':'')+gridNote+(st.swapped?' · A↔B swapped':'')+(st.deltaDb==null?' · unchanged':' · Δ '+st.deltaDb.toFixed(1)+' dB');
   if(action==='apply'){
    const channels=doc.channels.slice();
    picked.forEach((c,j)=>{channels[c]=channels[c].slice();channels[c].set(result.channels[j],a)});
    const edited=core().commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{start:a,end:b}},{label:'Structure Transfer'});
    this.structureCache=null;
    if(edited===doc){show('No changes detected.');return}
    await this.publish(edited,'Structure Transfer ('+opts.mode+')',{preserveChain:true,dirtyRange:{start:a,end:b}});
    show(summary+' · Applied. Undo restores the previous audio.');return;
   }
   let audio=action==='diff'?result.channels.map((ch,c)=>ch.map((v,i)=>v-before[c][i])):result.channels;
   let comparison=action==='play'?before:null;
   const matched=comparison&&ui.match.checked&&Number.isFinite(st.levelDb);
   if(matched){
    const scale=Math.pow(10,-Math.abs(st.levelDb)/20);
    const attenuate=chs=>chs.map(ch=>ch.map(v=>v*scale));
    if(st.levelDb>0)audio=attenuate(audio);else comparison=attenuate(comparison);
   }
   if(!this.paint?.playPreviewBuffer)throw Error('Preview playback unavailable.');
   const node=await this.paint.playPreviewBuffer(audio,sr,n=>{if(n===this.structureNode)this.stopStructureTransfer()},comparison);
   if(token!==this.structureToken){if(node)this.paint.softStopPreviewNode(node);return}
   if(!node)throw Error('Playback unavailable.');
   this.structureNode=node;ui.compare.disabled=!node.compareGrid;
   ui.preview.textContent='Preview';(action==='diff'?ui.diff:ui.preview).textContent='Stop';
   if(r){
    r.beforeBtn.disabled=!node.compareGrid;
    r.previewBtn.textContent=action==='diff'?'▶ Preview':'Stop';
    r.fDiff.textContent=action==='diff'?'Stop':'Difference';
   }
   show(summary+(action==='diff'?' · Difference only':matched?' · RMS matched':' · Before compares untouched selection.'));
  }catch(e){if(token===this.structureToken)show('Structure Transfer failed: '+e.message)}
  finally{if(this.structureJob===controller){ui.apply.disabled=false;if(r)r.applyBtn.disabled=false;this.structureJob=null;if(!this.structureNode){ui.preview.textContent='Preview';if(r)r.previewBtn.textContent='▶ Preview'}}}
 }
 /* WAVE-REPAIR-01: the noise fingerprint for Noise Reduction, from the selected pure-noise moment (main thread, same STFT as the worker) */
 learnNoiseProfile(node){try{if(!this.doc)return;const api=root.__XenWaveRepairDSP;if(!api?.noiseProfile)throw Error('Restoration engine is not loaded.');
  const r=this.range();if(r.end<=r.start)throw Error('Select a moment that is only noise first (at least 50 ms).');
  const profile=api.noiseProfile(this.doc.channels,this.doc.sampleRate,r);this.noiseProfile=profile;
  const targets=node?[node]:this.nodes.filter(n=>n.type==='denoise');for(const n of targets){n.noiseProfile=profile;n.params.profile=1}
  if(targets.length)this.invalidate();
  const text=`Noise profile learned from ${fmt((r.end-r.start)/this.doc.sampleRate,2)} s.`+(targets.length?' Noise Reduction uses it now.':' Now select the audio to clean and add Noise Reduction (it uses the learned profile).');
  if(this.noiseNotice)this.noiseNotice.textContent=text;this.setStatus(text);this.drawParameters?.();return profile}catch(error){this.setStatus(error.message||String(error));if(this.noiseNotice)this.noiseNotice.textContent=error.message||String(error)}}
 measureRange(){const r=this.range();return r.end>r.start?{range:r,whole:r.start===0&&r.end===this.doc.frames}:{range:{start:0,end:this.doc.frames},whole:true}}
 analyze(){const {range,whole}=this.measureRange(),rows=[];for(const [index,samples] of this.doc.channels.entries()){let peak=0,sum=0,dc=0,clips=0;for(let f=range.start;f<range.end;f++){const v=samples[f];peak=Math.max(peak,Math.abs(v));sum+=v*v;dc+=v;if(Math.abs(v)>1)clips++}const count=Math.max(1,range.end-range.start);rows.push(`${this.doc.channels.length>1?index?'R':'L':'Mono'}  Peak ${peak?fmt(20*Math.log10(peak),2):'−∞'} dBFS · RMS ${sum?fmt(10*Math.log10(sum/count),2):'−∞'} dBFS\nDC ${fmt(dc/count,6)} · >0 dBFS ${clips} Frames`)}
  const m=core().loudness(this.doc.channels,this.doc.sampleRate,range),db=(v,unit)=>Number.isFinite(v)?fmt(v,1)+' '+unit:'−∞ '+unit;
  const programme=`Loudness ${db(m.integrated,'LUFS')} integrated${m.gated?'':' (shorter than 0.4 s: ungated)'}`+(m.shortTermMax!==null?` · range ${fmt(m.range,1)} LU · max short-term ${db(m.shortTermMax,'LUFS')}`:` · max momentary ${db(m.momentaryMax,'LUFS')}`)+`\nTrue peak ${db(m.truePeakDb,'dBTP')}`+(Number.isFinite(m.truePeakDb)&&Number.isFinite(m.integrated)?` · peak to loudness ${fmt(m.truePeakDb-m.integrated,1)} dB`:'')+(m.correlation!==null?` · L/R correlation ${m.correlation>=0?'+':''}${fmt(m.correlation,2)}`:'')+(m.truePeakDb>0?'\nTrue peak is above 0 dBTP: it will clip in PCM16 / PCM24 and after lossy encoding.':'');
  let repairText='';try{const d=root.__XenWaveRepairDSP?.diagnose?.(this.doc.channels,this.doc.sampleRate,range);if(d){const tips=[];
   if(d.clipRuns)tips.push(`${d.clipRuns} clipped peak(s) (flat tops) → De-Clip`);if(d.clicks)tips.push(`${d.clicks} click(s) / pop(s) → De-Click`);if(d.hum)tips.push(`hum at ${fmt(d.hum.hz,2)} Hz (+${fmt(d.hum.strengthDb,0)} dB over its surroundings) → De-Hum`);
   const floor=d.noiseFloorDb==null?'':d.noiseFloorDb<-110?'digital silence':fmt(d.noiseFloorDb,1)+' dBFS';
   repairText='\n\nRepair check'+(d.seconds<(range.end-range.start)/this.doc.sampleRate-0.01?` (first ${fmt(d.seconds,0)} s)`:'')+':'+(floor?` noise floor ${floor}`+(d.noiseFloorDb>-60&&d.noiseFloorDb<-20?' → Noise Reduction':''):'')+(tips.length?'\n· '+tips.join('\n· '):'\n· no clipping, clicks or hum found')}}catch(error){console.warn('[Wave Editor] repair check failed:',error)}
  this.lastMeasure={revision:this.doc.revision,range,loudness:m};this.analysisElement.classList.remove('xwe-hidden');this.analysisElement.textContent=`${whole?'Whole file':'Selection'}: ${range.end-range.start} Frames · ${fmt((range.end-range.start)/this.doc.sampleRate,2)} s\n`+rows.join('\n\n')+'\n\n'+programme+repairText;this.setStatus('Analysis of the edited '+(whole?'file.':'selection.'));this.analysisElement.scrollIntoView({block:'nearest'});return m}
 /* AUDIO-ANALYSE-01: tempo, root, tuning and scale of the selection (caret only = whole file), at most the first 2 minutes. Reads only: no edit, no history entry.
    The work runs in one Worker built on the first press (KALT); a second press cancels. */
 async analyseTonal(){
  if(!this.doc?.frames||!this.tonalButton)return;
  if(this.tonalAbort){this.tonalAbort.abort();return}
  const wa=root.__XenLazyLoader.loadChunk('wave-analysis');
  const doc=this.doc,sr=doc.sampleRate,{range,whole}=this.measureRange(),a=range.start,b=Math.min(range.end,a+Math.round(wa.MAX_SEC*sr)),out=this.tonalElement,show=text=>{out.classList.remove('xwe-hidden');out.textContent=text};
  if(b-a<4*sr){show('Select at least 4 seconds for the analysis, or place the caret to analyse the whole file.');this.setStatus('Analysis: select at least 4 seconds.');return}
  const picked=this.channel==='all'||doc.channels.length<2?doc.channels:[doc.channels[this.channel==='R'?1:0]],mono=new Float32Array(b-a);
  for(const channel of picked)for(let i=0;i<mono.length;i++)mono[i]+=channel[a+i]/picked.length;
  const abort=new AbortController(),button=this.tonalButton,name=button.querySelector('.xwe-chromatic-label'),label=name.textContent;this.tonalAbort=abort;
  const set=(fraction)=>{name.textContent='Cancel · '+Math.round(fraction*100)+' %';show('Analysing tempo, tuning and scale in the background … '+Math.round(fraction*100)+' %')};set(0);
  try{
    const result=await wa.run(mono,sr,{signal:abort.signal,onProgress:set});
    if(this.doc?.revision!==doc.revision){show('The audio was edited during the analysis. Press the button again.');return}
    result.sections=(result.sections||[]).map(s=>({...s,startSec:s.startSec+a/sr,endSec:s.endSec+a/sr}));
    const span=wa.time(a/sr)+'–'+wa.time(b/sr),cut=range.end>b?' · the first '+wa.time((b-a)/sr)+' of the '+wa.time((range.end-a)/sr)+' range (the limit is 2:00 per analysis)':'';
    show((whole?'Whole file ':'Selection ')+span+cut+'\n'+wa.text(result)+'\nEstimates from detected pitch lines; dense chords, drums and effects can blur them. Accuracy = how clearly the audio decides the value, not a measured error.');
    this.setStatus('Analysis done: '+(result.bpm?result.bpm.bpm.toFixed(1)+' BPM':'no steady pulse')+(result.tonal&&!result.tonal.none&&result.tonal.tuning.length?', root '+result.tonal.root.hz+' Hz, '+result.tonal.tuning[0].label:'')+'.');
    out.scrollIntoView({block:'nearest'});
  }catch(error){if(error?.name==='AbortError')show('Analysis canceled.');else{show('Analysis failed: '+(error?.message||error));this.setStatus('Analysis failed.')}}
  finally{if(this.tonalAbort===abort)this.tonalAbort=null;name.textContent=label}}
 /* MTW-01: bring the selection (or the whole file) to a loudness target with ONE gain step (the existing Gain edit: undo, channels and history as usual).
    The true peak stays at or below the ceiling: if the target would push it higher, the gain is reduced and the status says what was reached. */
 async normalizeLoudness(){if(!this.doc?.frames)return;if(this.warnUnappliedFx('Normalize Loudness'))return;if(!await this.commitPendingSpectral('Normalize Loudness'))return;const target=clamp(Number(this.lufsInput?.value),-70,-5),ceiling=-1;if(!Number.isFinite(target)){this.setStatus('Enter a loudness target in LUFS (for example -14).');return}
  const {range,whole}=this.measureRange(),picked=this.channel==='all'||this.doc.channels.length<2?this.doc.channels:[this.doc.channels[this.channel==='R'?1:0]],m=core().loudness(picked,this.doc.sampleRate,range);if(!Number.isFinite(m.integrated)){this.setStatus('Nothing to normalize: the '+(whole?'file':'selection')+' is silent.');return}
  let gain=target-m.integrated;const limited=m.truePeakDb+gain>ceiling;if(limited)gain=ceiling-m.truePeakDb;if(Math.abs(gain)<.005){this.setStatus(`Already at ${fmt(m.integrated,1)} LUFS.`);return}
  if(this.doc.selection.end<=this.doc.selection.start)this.doc=core().setSelection(this.doc,range.start,range.end);
  await this.runEdit('gain',{db:gain});
  const reached=m.integrated+gain,note=`Loudness ${fmt(m.integrated,1)} → ${fmt(reached,1)} LUFS (${gain>=0?'+':''}${fmt(gain,2)} dB), true peak ${fmt(m.truePeakDb+gain,1)} dBTP`+(limited?` · the target ${fmt(target,1)} LUFS was not reached: the true peak is held at ${ceiling} dBTP. Use the limiter or compressor first to go louder.`:'.');
  if(this.nodes.length)return;/* the edit was refused (unapplied effects): its own notice stays */
  if(this.analysisElement){this.analyze();this.analysisElement.textContent=note+'\n\n'+this.analysisElement.textContent}this.setStatus(note)}
 saveProject(){try{this.download(core().exportProject(this.doc),'XenSonar_W01_Project.xwe');this.setStatus('Lossless project exported with original audio and bounded undo history. Save unapplied FX separately as a chain preset.')}catch(error){this.setStatus(error.message)}}
 async readProject(file){if(!file)return;if(this.warnUnappliedFx('Load Project'))return;if(!await this.commitPendingSpectral('Load Project'))return;try{const next=core().decodeProject(await file.arrayBuffer());await this.publish(next,'Project file loaded')}catch(error){this.setStatus(error.message)}}
 async savePreset(){if(this.nodes.some(n=>n.type==='liveRoomEQ')){this.setStatus('Live-Room EQ: Apply / Bake before saving the chain preset. Offline curves must not be silently omitted.');return}const wp=root.__XenDesktop?.wavePlugin;if(wp?.getState){for(const n of this.nodes){if(n.type==='vstPlugin'&&n.vstStageKey){try{const st=await wp.getState(n.vstStageKey);if(st?.ok&&st.open&&typeof st.stateB64==='string'){n.vstStateB64=st.stateB64;if(st.stateVersion)n.vstStateRev=Number(st.stateVersion)}}catch{}}}}const preset={version:'xen-wave-chain-w01',sampleRate:this.doc.sampleRate,origin:this.doc.selection.start,nodes:this.nodes};this.download(new Blob([JSON.stringify(preset,null,2)],{type:'application/json'}),'XenSonar_W01_Effect Chain.json');this.setStatus('Effect chain saved with absolute automation frames.')}
 loadPreset(){this.presetInput.click()}
 async readPreset(file){if(!file)return;if(this.warnUnappliedFx('Load Chain Preset'))return;if(!await this.commitPendingSpectral('Load Chain Preset'))return;try{const p=JSON.parse(await file.text());if(!p||typeof p!=='object'||p.version!=='xen-wave-chain-w01'||!Array.isArray(p.nodes))throw Error('Not a W01 effect-chain preset.');const srcRate=Number(p.sampleRate)>0?Number(p.sampleRate):this.doc.sampleRate,rate=this.doc.sampleRate/srcRate,origin=Number.isFinite(Number(p.origin))?Number(p.origin):0,offset=this.doc.selection.start-origin*rate,allowed=new Set(selectableEffects().map(x=>x.type)),maxF=this.doc.frames;this.releaseOfflineEQState();this.nodes=p.nodes.filter(n=>n&&typeof n==='object'&&allowed.has(n.type)).map(n=>{const id=(n.type==='vstPlugin'?'vst-':'fx-')+(++serial);const rawS=Number.isFinite(Number(n.targetRange?.start))?Number(n.targetRange.start):origin,rawE=Number.isFinite(Number(n.targetRange?.end))?Number(n.targetRange.end):(rawS+Math.max(1,this.doc.selection.end-this.doc.selection.start));const tStart=clamp(Math.round(rawS*rate+offset),0,Math.max(0,maxF-1)),tEnd=clamp(Math.round(rawE*rate+offset),Math.min(maxF,tStart+1),maxF);const auto={};if(n.automation&&typeof n.automation==='object'){for(const [key,lane] of Object.entries(n.automation)){if(!lane||!Array.isArray(lane.points)||!lane.points.length)continue;const mapped=lane.points.filter(q=>q&&Number.isFinite(Number(q.frame))&&Number.isFinite(Number(q.value))).map(q=>({...q,frame:clamp(Math.round(Number(q.frame)*rate+offset),0,maxF),value:Number(q.value)})).sort((a,b)=>a.frame-b.frame);const dedup=[];for(const pt of mapped){if(dedup.length&&dedup[dedup.length-1].frame===pt.frame)dedup[dedup.length-1]=pt;else dedup.push(pt)}if(dedup.length)auto[key]={...lane,points:dedup}}}return {...n,id,...(n.type==='vstPlugin'?{vstStageKey:'waveVst:'+this.doc.id+':'+id,vstStateRev:1}:{}),targetRange:{start:tStart,end:tEnd},automation:auto}});this.activeNode=this.nodes[0]?.id;this.invalidate();this.refresh();this.setStatus('Chain preset aligned to the current selection.')}catch(error){this.setStatus(error.message)}}
}
/* PLAYHEAD-CLOCK: the running time above a playhead, e.g. 2:33.4; one formatter for the editor's own playhead and the Forge loop playhead (m:ss.t) */
function clockLabel(sec){const t=Math.max(0,Number(sec)||0),m=Math.floor(t/60),s=t-m*60,x=s.toFixed(1);return (x==='60.0'?(m+1)+':00.0':m+':'+(s<10?'0':'')+x)}
root.__XenWaveUIW01=Object.freeze({attach,setAwake(on){forgeAwake=!!on;spectralApi()?.setPaused?.(!forgeAwake);for(const e of liveEditors)e.setAwake(forgeAwake)},stopAllAudio(){for(const e of liveEditors){try{e.stopAudio()}catch{}try{e.paint?.loupeStop?.()}catch{}}},/* STAB-02: an edit is being computed in slices (autosaves wait for it: no full-size save copy next to the edit's own) */anyEditing(){for(const e of liveEditors)if(e.editBusy)return true;return false},anyPlaying(){for(const e of liveEditors)if(e.audioNode)return true;return false},peaks,drawStereo,clockLabel,parseInterval,enabled(canvas){const e=instances.get(canvas);return !!(e?.enabled&&e?.overlay)},anyOpen(){for(const e of liveEditors)if(e.overlay)return true;return false},open(canvas){instances.get(canvas)?.open()},getEditor(canvas){return instances.get(canvas)},drawEditSelection(ctx,canvas,view,width,height){instances.get(canvas)?.drawEditOverlay(ctx,view,width,height)},viewMode(){return viewPrefs.mode},spectralProfile(){return viewPrefs.spectral},editorOpenPref(){return !!viewPrefs.editorOpen},version:'W15-mixpaste-perchannel-percent'});
})(globalThis);
globalThis.__XenWaveUIW01;
