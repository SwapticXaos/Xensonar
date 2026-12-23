
/* SPECTRAL-PAINT · Mal-Sitzung im Wave Editor (Claude-Variante, docs/PLAN_SPECTRAL-PAINT_CLAUDE.md; Vergleich: docs/COMPARE_SPECTRAL-PAINT_CLAUDE-vs-GEMINI.md;
   Spezialpinsel + Stempel: docs/PATCH_SPECTRAL-PAINT-05.md).
   Werkzeuge (Kürzel wie in der Spectral Forge): Maske V · Teilton O (Teiltöne als Objekte: greifen, Familie, Level, Detune, Xen-Snap) · Pinsel B (Paint = Energie malen / Boost = Vorhandenes anheben; Alt = abschwächen) · Linie L ·
   Harmonisch A · Rauschen N · Spray S · Vokal F · Stempel T (Bibliothek der Forge + Atlas 2026 + Aufnahme R; ←→ Breite, ↑↓ Höhe, Q/E drehen,
   Rad = Größe, Spiegeln; Alt = ausstanzen) · Dodge/Burn D · Blur/Sharpen K · Delay Smear Y · Threshold G · Radierer E · Morph M.
   - Werkzeug-Icons und vertikaler Zoom in der „Loop Mask“-Kopfzeile (React-Slot im Host), Regler als einklappbare Zeile zwischen Taktometer
     und Editor. Pinselring, Stempel-Geist und LIVE-BILD auf einer eigenen Overlay-Ebene über der Loop-Mask-Wellenform.
   - Live-Bild: beim Malen/Morphen werden die Pegeldaten der Spektralansicht mit denselben Feldern verformt (gain/dy/dx) bzw. ergänzt
     (gemalte Energie, Dodge/Burn, Threshold), die der Klang bekommt — sofort; der Klang wird danach im Worker gerechnet.
   - Malen überall in der Datei (die lila Maske bestimmt nur, was man hört und weiterschickt); Sitzung = Fenster ≤ 20 s um den Pinsel, wächst mit.
     Felder je Kanal (Frames × 512 log-Zeilen): gain / dy / dx immer, add · grain · blur · gate · smear · dodge erst, wenn ein Werkzeug sie braucht.
   - Eine Undo-Kette (offene Striche zuerst), offene Sitzung sperrt andere Audio-Änderungen, Host-Loop / Play / B · Project hören die Vorschau,
     Apply = ein Undo-Schritt im Wave-Dokument. */
(function(root){'use strict';
if(root.__XenSpectralPaint)return;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const $=(tag,attrs={},text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==='class')e.className=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(v!=null)e.setAttribute(k,v)}if(text!=null)e.textContent=text;return e};
const P=()=>root.__XenSpectralPaintCore,LAY=()=>root.__XenSpectralLayers,MG=()=>root.__XenMaterialGraph,MS=()=>root.__XenMaterialStore,SPEC=()=>root.__XenWaveSpectral;
const RENDER_CACHE_BYTES=48*1024*1024;
const MAX_UNDO_BYTES=96*1024*1024,SOFT_APPLY_STROKES=25,SOFT_APPLY_BYTES=48*1024*1024;
const PARK_SYNC_SEC=8;/* STAMP-PAD-01: longest open window finished synchronously when its workspace is parked */
const MAX_SEC=20,MIN_SEC=.25,TICK_MS=30,TAU=Math.PI*2;
const svg=(body,w=20)=>`<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="${w}" height="${w}" fill="none">${body}</svg>`;
const ICONS={
 select:'<svg aria-hidden="true" focusable="false" viewBox="0 0 22 18" width="22" height="19" fill="none"><rect x="2" y="3" width="14" height="12" rx="1.5" fill="rgba(168,85,247,.25)" stroke="#c084fc" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M13 8.5l6.5 4-2.8.7 1.6 3.1-1.2.6-1.6-3.1-2.1 2Z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/></svg>',
 brush:svg('<path d="M16.5 3.5 9 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 10.7c-2.2-.2-3.8 1.4-3.6 3.6-.1 1.2-.9 2-2.3 2.3 2.8 1.4 6.6.6 7.6-2.3Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'),
 partial:svg('<path d="M2 15.5h16M2 11.5h16M2 3.5h16" stroke="currentColor" stroke-width="1" opacity=".35"/><path d="M2 7.8c3 0 4-.9 6.5-.9S13 8 18 7.2" stroke="#facc15" stroke-width="2" stroke-linecap="round"/><circle cx="9.5" cy="7" r="2.2" fill="#facc15"/>'),
 livegrid:svg('<path d="M2.5 5h15M2.5 10h15M2.5 15h15" stroke="currentColor" stroke-width="1.2" opacity=".35"/><path d="M2.5 5h15M2.5 15h15" stroke="#67e8f9" stroke-width="1.45" opacity=".88"/><path d="M6.5 2.5v15M13.5 2.5v15" stroke="currentColor" stroke-width="1.1" opacity=".28"/><circle cx="6.5" cy="15" r="2.2" fill="#67e8f9"/><circle cx="10.2" cy="10" r="2.2" fill="#facc15"/><circle cx="13.5" cy="5" r="2.2" fill="#67e8f9"/>'),
 timbre:svg('<path d="M2.2 7.6c2.2-2.4 4.6-2.8 7.2-2.4" stroke="#67e8f9" stroke-width="1.15" stroke-linecap="round" opacity=".82"/><path d="M2.2 11.4c2.4-2.8 5.2-3.2 8.2-2.6" stroke="#f9a8d4" stroke-width="1.4" stroke-linecap="round" opacity=".92"/><path d="M2.2 15.4c2.4-2.8 5.2-3.2 9.4-2.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16.4 3.4l-4.1 6.7-.7 2.7 2.6-1.1 4.1-6.7Z" fill="#f9a8d4" fill-opacity=".35" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>'),
 line:svg('<path d="M4 15.5 16 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="4" cy="15.5" r="1.9" fill="#67e8f9"/><circle cx="16" cy="4.5" r="1.9" fill="#67e8f9"/>'),
 harmonic:svg('<path d="M3 16.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 12.5h11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".85"/><path d="M3 9h8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".7"/><path d="M3 6h6.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/><path d="M3 3.5h5" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".4"/>'),
 noise:svg('<g fill="currentColor"><circle cx="4" cy="5" r="1.1"/><circle cx="9" cy="3.5" r=".9" opacity=".7"/><circle cx="14.5" cy="5.5" r="1.2"/><circle cx="6.5" cy="9" r=".9" opacity=".8"/><circle cx="11.5" cy="9.5" r="1.1"/><circle cx="16.5" cy="10.5" r=".8" opacity=".6"/><circle cx="3.5" cy="13" r="1" opacity=".7"/><circle cx="8.5" cy="14" r="1.2"/><circle cx="13.5" cy="14.5" r=".9" opacity=".75"/><circle cx="6" cy="17" r=".8" opacity=".55"/><circle cx="16" cy="16.5" r="1.1"/></g>'),
 formant:svg('<path d="M2 15c2.2 0 2.6-9 5-9s2.6 6 4.6 6 2.4-4 3.8-4 1.6 7 2.6 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 17.5h16" stroke="currentColor" stroke-width="1" opacity=".4"/>'),
 phase:svg('<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.3" opacity=".55"/><path d="M10 10 15.6 5.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 3a7 7 0 0 1 6.6 4.7" stroke="#67e8f9" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/>'),
 width:svg('<path d="M10 4v12" stroke="currentColor" stroke-width="1.2" opacity=".45" stroke-dasharray="2 2"/><path d="M7.5 10H2.5M4.6 7.6 2.3 10l2.3 2.4M12.5 10h5M15.4 7.6l2.3 2.4-2.3 2.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'),
 freeze:svg('<path d="M10 2v16M3.1 6l13.8 8M3.1 14l13.8-8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M8 3.6 10 5.4l2-1.8M8 16.4l2-1.8 2 1.8" stroke="#bae6fd" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>'),
 loupe:svg('<path d="M4 9a6 6 0 1 1 9.4 4.9c-1 .7-1.4 1.6-1.4 2.6a2 2 0 0 1-3.8.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M7 9a3 3 0 1 1 4.6 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/><path d="M15.5 3.5l2 -1.5M16.5 7h2.3" stroke="#67e8f9" stroke-width="1.3" stroke-linecap="round"/>',19),
 donorExtract:'<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 4c0 5 7.2 5 7.2 10s-7.2 5-7.2 10" stroke="#f9a8d4" stroke-width="1.85"/><path d="M11.7 4c0 5-7.2 5-7.2 10s7.2 5 7.2 10" stroke="#c084fc" stroke-width="1.85" opacity=".88"/><line x1="5.8" y1="8" x2="10.4" y2="8" stroke="#f8fafc" stroke-width="1.3" opacity=".9"/><line x1="5.4" y1="14" x2="10.8" y2="14" stroke="#f8fafc" stroke-width="1.3" opacity=".9"/><line x1="5.8" y1="20" x2="10.4" y2="20" stroke="#f8fafc" stroke-width="1.3" opacity=".9"/><path d="M21.8 6.8l2.2-2.2a1.95 1.95 0 0 1 2.75 2.75l-2.2 2.2Z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.25"/><path d="M20 5.6l4.6 4.6" stroke="#e0f2fe" stroke-width="1.8"/><path d="M20.6 7.8l-5 5-1.1 3.7 3.7-1.1 5-5Z" fill="#0ea5e9" fill-opacity=".28" stroke="#7dd3fc" stroke-width="1.4"/><path d="M16.1 12.3l2.6 2.6-3.9 1.2Z" fill="#38bdf8" stroke="none"/><path d="M14.6 19.5c1.1 1.4 1.7 2.3 1.7 3.1a1.7 1.7 0 1 1-3.4 0c0-.8.6-1.7 1.7-3.1Z" fill="#67e8f9" stroke="#e0f2fe" stroke-width=".6"/></svg>',
 structure:'<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="9.5" width="3" height="10" rx="1" fill="#38bdf8" fill-opacity=".32" stroke="#38bdf8" stroke-width="1.4"/><rect x="7.5" y="4.5" width="3" height="15" rx="1" fill="#fbbf24" fill-opacity=".35" stroke="#fbbf24" stroke-width="1.4"/><rect x="13.5" y="11" width="3" height="8.5" rx="1" fill="#a78bfa" fill-opacity=".35" stroke="#c4b5fd" stroke-width="1.4"/><rect x="18.5" y="6.5" width="3" height="13" rx="1" fill="#a78bfa" fill-opacity=".45" stroke="#c4b5fd" stroke-width="1.4"/><path d="M10.5 6.5c2.2-2.6 5.4-2.6 7.6-.2" stroke="#e0f2fe" stroke-width="1.4"/><path d="M16.4 3.9l2 2.5-3.1.4" stroke="#e0f2fe" stroke-width="1.35"/></svg>',
 donor:'<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4c0 5 8 5 8 10s-8 5-8 10" stroke="#f9a8d4" stroke-width="1.85"/><path d="M13.5 4c0 5-8 5-8 10s8 5 8 10" stroke="#f472b6" stroke-width="1.85" opacity=".82"/><line x1="7" y1="8" x2="12" y2="8" stroke="#f8fafc" stroke-width="1.35" opacity=".9"/><line x1="6.5" y1="14" x2="12.5" y2="14" stroke="#f8fafc" stroke-width="1.35" opacity=".9"/><line x1="7" y1="20" x2="12" y2="20" stroke="#f8fafc" stroke-width="1.35" opacity=".9"/><path d="M24.2 4.4L18.6 15.2" stroke="#fde68a" stroke-width="2.2"/><path d="M17.4 14.5l2.5 1.3" stroke="#f8fafc" stroke-width="1.5"/><path d="M18.4 16.2c-2 .5-3 2.1-2.6 4.1.2.9-.4 1.8-1.5 2.1 2.7.8 5.4-.5 5.8-3.3.2-1.2-.5-2.4-1.7-2.9Z" fill="#f472b6" fill-opacity=".55" stroke="#fbcfe8" stroke-width="1.35"/><path d="M14.2 24.4c2.8.6 6.2.2 8.8-1.1" stroke="#f472b6" stroke-width="1.5" opacity=".85"/></svg>',
 clone:svg('<circle cx="6" cy="6" r="3.2" stroke="#f9a8d4" stroke-width="1.4" stroke-dasharray="2 1.5"/><path d="M8.4 8.4 13 13" stroke="currentColor" stroke-width="1.3" stroke-dasharray="1.6 1.6"/><circle cx="14.5" cy="14.5" r="3.4" stroke="currentColor" stroke-width="1.6"/><path d="M14.5 12.6v3.8M12.6 14.5h3.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>'),
 gradient:svg('<defs><linearGradient id="xwpGradIc" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="currentColor" stop-opacity=".05"/><stop offset="1" stop-color="currentColor" stop-opacity=".85"/></linearGradient></defs><rect x="2.5" y="2.5" width="15" height="15" rx="2" fill="url(#xwpGradIc)" stroke="currentColor" stroke-width="1.1" opacity=".9"/><path d="M4.5 15.5 15.5 4.5" stroke="#facc15" stroke-width="1.6" stroke-linecap="round"/><circle cx="4.5" cy="15.5" r="1.6" fill="#facc15"/><circle cx="15.5" cy="4.5" r="1.6" fill="#facc15"/>'),
 fx:svg('<path d="M14.8 3.2 8.6 9.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8 9c-2.1-.2-3.6 1.3-3.4 3.4-.1 1.1-.8 1.9-2.1 2.2 2.6 1.3 6.2.6 7.1-2.2Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M14 11.5l1 2.2 2.3.4-1.7 1.5.5 2.3-2.1-1.2-2 1.2.4-2.3-1.7-1.5 2.3-.4Z" fill="#fb923c"/>'),
 dodge:svg('<circle cx="10" cy="10" r="5.6" stroke="currentColor" stroke-width="1.4"/><path d="M10 4.4a5.6 5.6 0 0 1 0 11.2Z" fill="currentColor"/><path d="M10 1.2v1.6M10 17.2v1.6M1.2 10h1.6M17.2 10h1.6M3.8 3.8l1.1 1.1M15.1 15.1l1.1 1.1M3.8 16.2l1.1-1.1M15.1 4.9l1.1-1.1" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>'),
 smear:svg('<path d="M2.5 10h9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 6.5 15.8 10 12 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 6.5h4.5M4 13.5h4.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/><path d="M17.5 7v6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>'),
 threshold:svg('<path d="M2 8.5h16" stroke="#67e8f9" stroke-width="1.4" stroke-dasharray="2.4 1.6"/><path d="M4 17V4M8 17V6.5M12 17v-4M16 17v-2.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 13v-2.6M16 14.5v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".25"/>'),
 eraser:svg('<path d="M3.5 12.6 10.8 5.3a1.6 1.6 0 0 1 2.3 0l2.6 2.6a1.6 1.6 0 0 1 0 2.3l-6 6H6.4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.2 8.9l4.9 4.9" stroke="currentColor" stroke-width="1.4"/><path d="M9.7 16.2H17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'),
 morph:'<svg aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="26" height="26"><defs><linearGradient id="xenWpMorphBg02" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05112b"/><stop offset="1" stop-color="#0e2963"/></linearGradient><radialGradient id="xenWpMorphDome02" cx="42%" cy="44%" r="48%"><stop offset="0" stop-color="#38bdf8" stop-opacity=".36"/><stop offset=".55" stop-color="#2563eb" stop-opacity=".16"/><stop offset="1" stop-color="#05112b" stop-opacity="0"/></radialGradient><radialGradient id="xenWpMorphCore02" cx="50%" cy="52%" r="32%"><stop offset="0" stop-color="#020714" stop-opacity=".68"/><stop offset=".65" stop-color="#020714" stop-opacity=".32"/><stop offset="1" stop-color="#020714" stop-opacity="0"/></radialGradient><linearGradient id="xenWpMorphGold02" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe78a"/><stop offset=".5" stop-color="#ffc130"/><stop offset="1" stop-color="#e58805"/></linearGradient><clipPath id="xenWpMorphClip02"><rect width="64" height="64" rx="10"/></clipPath><filter id="xenWpMorphDrop02" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="1.6" flood-color="#010510" flood-opacity=".98"/></filter></defs><g clip-path="url(#xenWpMorphClip02)"><rect width="64" height="64" fill="url(#xenWpMorphBg02)"/><rect width="64" height="64" fill="url(#xenWpMorphDome02)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8 -4.8L8 -2.2L8 0.4L7.9 2.8L7.9 5.1L7.8 7.4L7.6 9.6L7.4 11.8L7.1 14.2L6.8 16.6L6.5 19.3L6.2 22.3L6 25.4L5.9 28.8L5.9 32.4L6 36.1L6.2 39.9L6.5 43.6L6.7 47.3L7 50.9L7.2 54.4L7.4 57.8L7.6 61.2L7.7 64.4L7.8 67.6M57.1 -4.3L57.2 -1.5L57.3 1.4L57.4 4.2L57.5 7L57.6 9.9L57.8 12.9L57.9 16L58 19.4L58.1 22.9L58.1 26.6L58.1 30.4L58 34.2L57.9 37.8L57.8 41.2L57.6 44.2L57.5 47L57.4 49.6L57.2 52L57.2 54.4L57.1 56.9L57.1 59.5L57 62.3L57 65.1L57 68" stroke="#2557b8" stroke-width="1.35" opacity=".72"/><path d="M18.1 -5.4L18.2 -3.1L18.2 -0.9L18.3 1.1L18.3 2.9L18.2 4.5L18 6.1L17.8 7.7L17.4 9.5L16.8 11.6L16.1 14.1L15.4 17.2L14.8 20.9L14.5 24.9L14.5 29.1L14.8 33.3L15.1 37.6L15.6 41.7L16 45.8L16.4 49.7L16.8 53.5L17.1 57.2L17.4 60.7L17.6 64.1L17.7 67.4M48.3 -4.8L48.4 -2.1L48.6 0.5L48.8 3L49 5.6L49.3 8.2L49.6 10.9L49.9 13.9L50.2 17.2L50.4 20.9L50.4 24.9L50.3 29.2L50.1 33.4L49.8 37.5L49.4 41.2L49.1 44.5L48.7 47.4L48.5 49.9L48.3 52.2L48.1 54.5L48 56.9L48 59.4L48 62.2L48 65L48 67.9" stroke="#4282e6" stroke-width="1.55" opacity=".82"/><path d="M28.3 -5.7L28.5 -3.5L28.6 -1.5L28.8 0.3L29.1 1.9L29.3 3.4L29.5 4.8L29.6 6.3L29.7 8L29.5 10.1L29.1 12.7L28.1 16.3L26.5 21.6L25.9 26.4L25.7 30.7L25.7 34.8L25.9 38.7L26.1 42.6L26.4 46.4L26.7 50.1L27 53.7L27.2 57.3L27.4 60.7L27.6 64.1L27.7 67.4M38.4 -5.4L38.6 -3L38.8 -0.8L39.1 1.3L39.5 3.3L39.9 5.3L40.3 7.3L40.8 9.6L41.2 12.2L41.5 15.4L41.7 19.2L41.5 23.4L40.9 28L40 32.4L39.2 36.5L38.5 40.2L38.1 43.5L37.8 46.6L37.6 49.5L37.6 52.5L37.6 55.4L37.7 58.4L37.7 61.4L37.8 64.5L37.9 67.6" stroke="#68aaf9" stroke-width="1.75" opacity=".88"/><path d="M-4.1 6.2L-1.1 5.9L1.9 5.4L4.9 4.9L7.9 4.4L11 3.7L14.1 3.1L17.2 2.5L20.4 2L23.6 1.6L26.8 1.4L30.1 1.5L33.2 1.7L36.3 2.1L39.3 2.7L42.3 3.3L45.2 3.9L48 4.5L50.8 5.1L53.7 5.6L56.5 6L59.4 6.3L62.3 6.5L65.2 6.7L68.1 6.8" stroke="#2c63c9" stroke-width="1.65" opacity=".84"/><path d="M-4.2 13.6L-1.3 13L1.6 12.3L4.6 11.4L7.5 10.3L10.5 9.2L13.7 8.1L16.9 7L20.2 6.1L23.7 5.5L27.2 5.2L30.7 5.4L34.2 6L37.4 6.9L40.5 8L43.4 9.3L46.1 10.5L48.8 11.5L51.5 12.5L54.2 13.2L56.9 13.8L59.7 14.2L62.5 14.4L65.3 14.6L68.2 14.8" stroke="#5395f6" stroke-width="1.95" opacity=".92"/><path d="M-4.5 22L-1.7 21.2L1.1 20.2L3.9 18.9L6.7 17.5L9.5 15.9L12.4 14.3L15.5 12.8L18.8 11.6L22.5 10.7L26.5 10.5L30.9 11.2L35 12.6L38.5 14.6L41.6 16.6L44.4 18.6L47 20.3L49.6 21.8L52.1 22.9L54.6 23.6L57.2 24L59.9 24.2L62.6 24.2L65.4 24.2L68.3 24.1" stroke="#8fd0ff" stroke-width="2.35"/><path d="M-4.6 31L-1.9 30.2L0.8 29.1L3.4 27.9L6 26.6L8.5 25.1L11.1 23.7L13.7 22.5L16.5 21.7L19.6 21.5L23.2 22.2L28.1 24L33.2 25.8L37.2 27.5L40.6 29.5L43.6 31.4L46.4 33.2L49.1 34.5L51.8 35.3L54.4 35.6L57.1 35.5L59.8 35.1L62.6 34.6L65.4 34.1L68.3 33.7" stroke="#e4f6ff" stroke-width="2.65"/><path d="M-4.6 40.5L-1.8 39.9L0.9 39.2L3.5 38.3L6.1 37.4L8.7 36.4L11.3 35.5L14 34.9L16.8 34.6L19.9 34.7L23.3 35.4L27 36.5L30.9 38L34.7 39.6L38.3 41.3L41.7 42.9L44.9 44.3L48 45.3L50.9 45.8L53.8 45.8L56.6 45.4L59.5 44.8L62.4 44.1L65.3 43.4L68.2 42.9" stroke="#bde4ff" stroke-width="2.45"/><path d="M-4.4 50.2L-1.5 49.8L1.3 49.4L4.1 49L6.8 48.5L9.6 48L12.4 47.5L15.2 47.2L18.1 47L21.2 47L24.3 47.3L27.6 47.8L30.9 48.6L34.3 49.5L37.6 50.5L40.9 51.5L44.1 52.3L47.2 52.8L50.2 53.1L53.2 53.1L56.2 52.9L59.2 52.6L62.2 52.2L65.1 51.8L68.1 51.5" stroke="#78b8fc" stroke-width="2.1" opacity=".95"/><path d="M-4.2 58.6L-1.3 58.5L1.6 58.3L4.5 58.1L7.4 57.8L10.3 57.6L13.2 57.4L16.1 57.2L19.1 57.1L22.1 57.1L25.2 57.1L28.3 57.3L31.4 57.6L34.5 58L37.7 58.4L40.8 58.8L43.9 59.1L47 59.4L50 59.5L53 59.6L56.1 59.6L59.1 59.5L62 59.4L65 59.2L68 59.2" stroke="#4783e0" stroke-width="1.75" opacity=".88"/></g><rect width="64" height="64" fill="url(#xenWpMorphCore02)"/><g filter="url(#xenWpMorphDrop02)" stroke-linejoin="miter" stroke-miterlimit="6"><path d="M36 29.2L43.2 24.9Q41.5 23.4 39.1 22.7Q44.4 23.5 51.5 21.3Q46.2 26.5 44.4 31.6Q44.9 29.1 44.4 26.9L37.2 31.2ZM35.8 37L40.1 44.2Q41.6 42.5 42.3 40.1Q41.5 45.4 43.7 52.5Q38.5 47.2 33.4 45.4Q35.9 45.9 38.1 45.4L33.8 38.2ZM28 36.8L20.8 41.1Q22.5 42.6 24.9 43.3Q19.6 42.5 12.5 44.7Q17.8 39.5 19.6 34.4Q19.1 36.9 19.6 39.1L26.8 34.8ZM28.2 29L23.9 21.8Q22.4 23.5 21.7 25.9Q22.5 20.6 20.3 13.5Q25.5 18.8 30.6 20.6Q28.1 20.1 25.9 20.6L30.2 27.8Z" fill="url(#xenWpMorphGold02)" stroke="#020714" stroke-width="2.4" paint-order="stroke"/><path d="M51.5 21.3Q44.4 23.5 39.1 22.7Q41.5 23.4 44.2 25.7ZM43.7 52.5Q41.5 45.4 42.3 40.1Q41.6 42.5 39.3 45.2ZM12.5 44.7Q19.6 42.5 24.9 43.3Q22.5 42.6 19.8 40.3ZM20.3 13.5Q22.5 20.6 21.7 25.9Q22.4 23.5 24.7 20.8Z" fill="#fffbe8" opacity=".82"/><path d="M32 27.4L34.9 15.6Q32.1 15.8 29.4 17.1Q34.6 13.4 38.8 5.6Q38.9 14.5 41.8 20.2Q40 17.8 37.6 16.2L34.6 28.1ZM37.6 33L49.4 35.9Q49.2 33.1 47.9 30.4Q51.6 35.6 59.4 39.8Q50.5 39.9 44.8 42.8Q47.2 41 48.8 38.6L36.9 35.6ZM32 38.6L29.1 50.4Q31.9 50.2 34.6 48.9Q29.4 52.6 25.2 60.4Q25.1 51.5 22.2 45.8Q24 48.2 26.4 49.8L29.4 37.9ZM26.4 33L14.6 30.1Q14.8 32.9 16.1 35.6Q12.4 30.4 4.6 26.2Q13.5 26.1 19.2 23.2Q16.8 25 15.2 27.4L27.1 30.4Z" fill="url(#xenWpMorphGold02)" stroke="#020714" stroke-width="2.6" paint-order="stroke"/><path d="M38.8 5.6Q34.6 13.4 29.4 17.1Q32.1 15.8 36.4 15.5ZM59.4 39.8Q51.6 35.6 47.9 30.4Q49.2 33.1 49.5 37.4ZM25.2 60.4Q29.4 52.6 34.6 48.9Q31.9 50.2 27.6 50.5ZM4.6 26.2Q12.4 30.4 16.1 35.6Q14.8 32.9 14.5 28.6Z" fill="#fffce8" opacity=".88"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#020714" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#f59e0b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#fffbe6" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32.2" cy="32.8" r="1.65" fill="#fffef2"/></g></g><rect x=".75" y=".75" width="62.5" height="62.5" rx="9.5" fill="none" stroke="#60a5fa" stroke-opacity=".42" stroke-width="1.5"/></svg>',
 zoomIn:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="19" height="19" fill="none"><path d="M10 2.5v15M6.5 6 10 2.5 13.5 6M6.5 14 10 17.5 13.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 10h4M16.5 8v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
 zoomOut:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="19" height="19" fill="none"><path d="M10 2.5v15M6.5 6 10 2.5 13.5 6M6.5 14 10 17.5 13.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 10h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
 zoomFull:'<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="19" height="19" fill="none"><rect x="4" y="2.5" width="12" height="15" rx="1.5" stroke="currentColor" stroke-width="1.3" opacity=".6"/><path d="M10 5v10M7.5 7.5 10 5l2.5 2.5M7.5 12.5 10 15l2.5-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
/* the Spectral Forge's own accepted artwork for the tools both share (stamp, blur/sharpen, spray, eraser, morph) — same look in both rooms */
const FORGE_ICON={stamp:'stamp',blur:'blurSharpen',spray:'spray',eraser:'erase',morph:'morph'};
function iconFor(id){
 const art=root.__XenForgeToolIcons?.[FORGE_ICON[id]];
 if(art){const sz=id==='morph'?26:22;return art.replace('<svg ',`<svg width="${sz}" height="${sz}" `).replace(/xenSf(\w+?)01/g,'xenWp$102');}/* own gradient / filter ids next to the Forge's */
 return ICONS[id];
}
const TOOLS=[
 ['select','v','Mask · V — draw, move and resize the purple mask (what you hear and send on); Golden Move works as usual'],
 ['partial','o','Partial · O — click a partial (overtone) to grab it over its whole length · Alt-click: its harmonic family · Shift adds · drag a grabbed partial up / down to retune it · Level, Detune and Xen-Snap act on the grabbed partials'],
 ['livegrid','','Live Room Grid · Harmony — retune & re-harmonize the purple selection onto the Live Room tuning, mode and mute pattern (Tune, Mode Shift, Open Chord, + Tetrad)'],
 ['brush','b','Brush · B — Paint adds energy where you paint (Tone: noise … tonal), Boost raises what is there · Alt attenuates'],
 ['line','l','Line · L — a straight tone line from press to release (Shift: constant pitch) · Alt cuts along the line'],
 ['harmonic','a','Harmonic · A — a fundamental with its overtones at their own pitches (Partials, Roll-off) · Alt cuts the overtone series'],
 ['noise','n','Noise · N — paints noise without a pitch · Alt attenuates'],
 ['spray','s','Spray · S — sprays grains of energy while held (Density) · Alt sprays holes'],
 ['formant','f','Vowel · F — shapes the sound with the formants of a vowel (a e i o u) · Alt: the opposite'],
 ['stamp','t','Stamp · T — places a spectral stamp (Forge library, Atlas 2026, or Capture / right-click to clear & capture) · Soft: feathered edges · Cut / Alt-capture: cut out · ←→ width · ↑↓ height · Q/E rotate · wheel size · Shift: original pitch · Alt carves'],
 ['structure','','Extract Structure · Cross-Breed — capture the rhythm, bar slices & harmonic skeleton of one passage and reshape another (Slices, Hybrid, or Spectral Halo)'],
 ['donorExtract','','Extract Timbre · Shift+U — surgically isolate any spectral region (Freehand Lasso, Box, or Purple Mask) into clean raw timbre audio, auto-loaded into the Donor Brush and saveable to the Donor Library or Forge Carrier'],
 ['donor','u','Donor Brush · U — paints the timbre of a donor (extracted via Extract Timbre, Donor Library incl. Dual Donor hybrids, or active Forge Donor) into the existing sound · Fuse · Resonance · Texture · Morph · Replace · Motion · Alt takes it back'],
 ['timbre','c','Timbre Pen · C — draw new pitched notes & glides carrying a Donor or Stamp\'s overtone structure + breath/air noise layer (stationary timbre; use Donor Brush U to imprint time-varying timbre onto existing audio) · Shift: lock pitch · Alt: carve'],
 ['clone','q','Clone · Q — Alt-click sets the source, right-click clears it; paint copies what is there (Aligned / Per stroke / Pinned · Free / Time / Pitch · Replace / Layer · ♪ semitones) · Heal: fills from right next to the brush (clicks, coughs, stray tones)'],
 ['gradient','j','Gradient · J — drag from A to B: the effect of the chosen tool (FX, Donor, Boost, Eraser, Dodge …) rises along the drag, in time and / or frequency, in a corridor of ± Size; the curve is the tip profile · Shift: straight in time or in frequency · Alt: the effect falls instead'],
 ['fx','x','FX Brush · X — paints an effect of the offline chain (distortion, flanger, reverb …) exactly where you paint, as strongly as the tip says; adjust the effect afterwards and the painted region follows · Alt takes it back'],
 ['dodge','d','Dodge / Burn · D — brightens the loud parts where you paint · Alt darkens them'],
 ['blur','k','Blur / Sharpen · K — smooths the spectrum where you paint · Alt sharpens'],
 ['smear','y','Delay Smear · Y — smears echoes of the spectrum forward in time · Alt removes smear'],
 ['phase','p','Phase · P — Whisper scatters the phase (same colour, no pitch), Robot pulls it straight (buzzing, metallic) · Alt takes it back'],
 ['width','w','Width · W — widens the stereo image only where you paint (decorrelates L and R) · Alt narrows it to the middle'],
 ['freeze','i','Freeze · I — holds the sound of the moment where you start painting, as long as you paint on in time · Alt releases'],
 ['threshold','g','Threshold · G — thins out the quiet material where you paint · Alt lifts quiet zones'],
 ['eraser','e','Eraser · E — Attenuate removes sound where you paint; Restore paints back to the original'],
 ['morph','m','Morph · M — reshape the spectrum like an image; the sound follows (Phase-Warp) · Double-click here to change cursor style']];
const toolName=id=>TOOLS.find(t=>t[0]===id)[2].split(/ · | — /)[0];
/* tools that paint energy (add + grain); with Alt they cut instead */
const ADD_TOOLS=new Set(['line','harmonic','noise','spray','stamp','timbre']);
const FIELD_OF={blur:'blur',dodge:'dodge',smear:'smear',threshold:'gate',phase:'phase',width:'width',freeze:'freeze'};
const ENGINES=[['phase-warp','Precise','Phase-Warp: untouched cells stay exact; shifted partials keep their shape and coherent phase (Laroche/Dolson); transients stay sharp; L+R keeps the stereo phase'],
 ['painterly','Painterly','Painterly: the same shapes, but the phase is re-negotiated by Fast Griffin-Lim (warm start from Phase-Warp) — softer attacks, a smoother, floating texture. Slower to compute.']];
const MORPHS=[['push','Push','Drag: the spectrum under the brush follows the pointer in time and frequency (Shift: frequency only) · Double-click here to change cursor style'],
 ['expand','Expand','Hold: spreads the partials apart around the brush centre (upper ones up, lower ones down) · Alt = Pinch · with Space: the grabbed part spreads elastically (anchored at the brush rim) over the frozen surrounding'],
 ['pinch','Pinch','Hold: pulls the partials together towards the brush centre · Alt = Expand'],
 ['shear','Shear','Hold: tilts the partials — later time goes up, earlier goes down (a glide) · Alt = the other way'],
 ['relax','Relax','Hold: lets the morph under the brush flow back to the original'],
 ['radial','Radial','Radial star — drag up from where you press: everything above that pitch moves up and everything below moves down, over the whole frequency axis (drag down: they close in) · drag right / left: more on the highs / on the lows · the brush width is the time span'],
 ['tempo','Tempo','Tempo star — drag right / left from where you press: the band under the brush slows down / speeds up around that moment (time stretch of only those frequencies; the brush height picks the band, the effect fades out with it). Before and after, the band keeps its timing.']];
/* vowel formants (Hz, relative level) — Peterson/Barney-like averages */
const VOWELS={a:[[730,1],[1090,.75],[2440,.45]],e:[[530,1],[1840,.8],[2480,.5]],i:[[270,1],[2290,.7],[3010,.5]],o:[[570,1],[840,.8],[2410,.35]],u:[[300,1],[870,.6],[2240,.3]]};
/* effects of the offline chain offered as FX brushes (English names; the chain's registry gives the parameters) */
const FX_BRUSHES=[['overdrive','Overdrive'],['hardDistortion','Hard Clip'],['fuzz','Fuzz'],['ampCrunch','Amp Crunch'],['wavefolder','Wavefolder'],['distortion','Saturation'],
 ['flanger','Flanger'],['chorus','Chorus'],['phaser','Phaser'],['tremolo','Tremolo'],['delay','Delay'],['reverb','Reverb'],['materialResonator','Material Resonator'],['tuningResonator','Tuning Resonator']];
const FX_PARAM_EN={'Drive':'Drive','Tone':'Tone','Bias':'Bias','Gate':'Gate','LFO-Frequenz':'Rate','Modulationstiefe':'Depth','Rückkopplung':'Feedback','Basisdelay':'Delay','Delayzeit':'Time','Raumgröße':'Room','Höhendämpfung':'Damping','Pre-Delay':'Pre-Delay','Low-Cut':'Low-Cut','Modulation':'Mod','Stereo Width':'Width','Ping-Pong':'Ping-Pong','Feedback High-Cut':'Hi-Cut','Feedback Low-Cut':'Lo-Cut','Stereo Offset':'Spread','Sidechain HPF':'SC HPF','Peak ↔ RMS':'RMS','Detection':'Detect','Fold drive':'Fold','Shape sine ↔ triangle':'Shape','Memory (ring time)':'Ring','Pitch set':'Set','Material':'Material'};
/* rhythm (time structure) of a brush: the strength is multiplied by a pattern over time — Taktometer steps, an LFO, or the material itself */
const RHYTHM_TOOLS=new Set(['gradient','brush','line','timbre','harmonic','noise','spray','formant','donor','fx','dodge','blur','smear','phase','width','freeze','threshold','eraser','morph']);
const STEPS=[['1','1 bar'],['1/2','½'],['1/4','¼'],['1/8','⅛'],['1/16','1/16'],['1/8T','⅛T'],['1/16T','1/16T']];
const STEP_BEATS={'1':0,'1/2':2,'1/4':1,'1/8':.5,'1/16':.25,'1/8T':1/3,'1/16T':1/6};
const STAMP_MIN=.2,STAMP_MAX=4,ROT_STEP=Math.PI/32;
/* live instances, so the host loop can ask for the preview of its asset */
const live=new Set();
const chansOf=a=>a?.channelCount>1&&a.leftSamples&&a.rightSamples?[a.leftSamples,a.rightSamples]:[a?.monoSamples||a?.leftSamples].filter(Boolean);
/** smooth brush profile: 1 inside the hard core, smoothstep to 0 at the rim (d = distance / radius) */
/* MORPH-STAR-01: drag gestures with a pivot where the stroke starts (not built up by holding) */
const STAR_MODES=new Set(['radial','tempo']);
const kern=(d,inner)=>{if(d>=1)return 0;let w=d<=inner?1:(1-d)/(1-inner);return w*w*(3-2*w)};
/* brush tip profiles: strength from the centre (t = 0, or the rim of the hard core) to the rim (t = 1) — how the effect sets in */
const E45=Math.exp(-4.5);
const PROFILES=[
 ['hard','Pen',t=>1,'Pen: full strength right up to the rim — a hard edge'],
 ['dome','Dome',t=>Math.sqrt(Math.max(0,1-t*t)),'Dome: flat and strong inside, falls off steeply at the rim'],
 ['smooth','Soft',t=>{const s=1-t;return s*s*(3-2*s)},'Soft: a smooth S-curve (the default)'],
 ['linear','Linear',t=>1-t,'Linear: an even ramp from the centre to the rim'],
 ['bell','Bell',t=>(Math.exp(-4.5*t*t)-E45)/(1-E45),'Bell (Gauss): sets in very gently, long soft skirts — effects blend into their surroundings'],
 ['spike','Peak',t=>Math.pow(1-t,3),'Peak: a strong core with a faint, wide skirt'],
 ['ring','Ring',t=>Math.pow(Math.sin(Math.PI*t),.8),'Ring: strongest half-way out, weak in the centre and at the rim (hardness widens the hole)'],
 ['custom','Curve',null,'Your own curve: drag the six points (centre left, rim right)']];
const PROFILE_FN=Object.fromEntries(PROFILES.filter(p=>p[2]).map(p=>[p[0],p[2]]));
function customTipWeight(t,curve){
 const x=t*(curve.length-1),i=Math.min(curve.length-2,Math.floor(x)),f=x-i;
 return curve[i]*(1-f)+curve[i+1]*f;
}
/* tools with a round tip (shape, angle, flow apply); time-only tips: the tip profile acts along time */
const TIP_TOOLS=new Set(['clone','donor','fx','brush','noise','dodge','blur','smear','threshold','phase','width','freeze','eraser','morph']),TIME_TIP_TOOLS=new Set(['formant','timbre']);
/* below 100 % flow the strength builds up while painting over the same place or holding still (airbrush) */
const AIR_TOOLS=new Set(['donor','fx','brush','noise','dodge','blur','smear','threshold','phase','width','freeze','eraser','formant','timbre']);
/* SPAINT-CURSOR-02: tools with a local reticle footprint rendered once into a tiny cached GPU sprite and moved synchronously via translate3d() on pointermove */
const FAST_SPRITE_TOOLS=new Set(['morph','brush','noise','donor','fx','dodge','blur','smear','threshold','phase','width','freeze','eraser','spray','line','gradient']);
/** true when two immutable Wave Editor document wrappers share the exact same underlying PCM audio (selection/viewport edits create a new wrapper without changing PCM) */
function sameAudioDoc(a,b){
 if(a===b)return true;
 if(!a||!b)return false;
 if(a.id!==b.id||a.revision!==b.revision||a.frames!==b.frames||a.sampleRate!==b.sampleRate)return false;
 const ac=a.channels,bc=b.channels;
 if(!ac||!bc||ac.length!==bc.length)return false;
 for(let i=0;i<ac.length;i++)if(ac[i]!==bc[i])return false;
 return true;
}

const MORPH_CURSOR_KEY='xensonar.wave.morph-cursor.v1';
const MORPH_CURSOR_MODES=Object.freeze([
 ['complement','Complement','Transparent with complementary hue (light stays light, dark stays dark)'],
 ['transparent','Transparent','Fully transparent (outline only)'],
 ['same','Matching','Transparent in the colors of the active spectral profile'],
 ['negative','Negative','True negative (light and dark inverted)'],
 ['off','Off','No Chaos Star in cursor'],
]);
const loadMorphCursor=()=>{try{const v=root.localStorage?.getItem(MORPH_CURSOR_KEY);return MORPH_CURSOR_MODES.some(m=>m[0]===v)?v:'complement'}catch{return 'complement'}};
const hexRgb=h=>{const v=parseInt(String(h||'').replace('#',''),16);return Number.isFinite(v)?[(v>>16)&255,(v>>8)&255,v&255]:[103,232,249]};
const compRgb=(r,g,b)=>{const mx=r>g?(r>b?r:b):(g>b?g:b),mn=r<g?(r<b?r:b):(g<b?g:b),s=mx+mn,cr=s-r,cg=s-g,cb=s-b,dy=(.2126*r+.7152*g+.0722*b)-(.2126*cr+.7152*cg+.0722*cb);return [clamp(Math.round(cr+dy),0,255),clamp(Math.round(cg+dy),0,255),clamp(Math.round(cb+dy),0,255)]};
const spectralStopRgb=(profId,t)=>{
 const sp=SPEC()?.SPECTRAL_PROFILES,p=sp?.[profId]||sp?.turquoise;const st=p?.stops;
 if(!st?.length)return [103,232,249];
 let i=1;while(i<st.length-1&&st[i][0]<t)i++;
 const [t0,c0]=st[i-1],[t1,c1]=st[i],a=hexRgb(c0),b=hexRgb(c1),u=clamp((t-t0)/Math.max(1e-6,t1-t0),0,1);
 return [Math.round(a[0]+(b[0]-a[0])*u),Math.round(a[1]+(b[1]-a[1])*u),Math.round(a[2]+(b[2]-a[2])*u)];
};

const SPAINT_PREFS_KEY='xensonar.wave.spaint.prefs.v1';
const loadSpaintPrefs=()=>{
 try{const s=JSON.parse(root.localStorage?.getItem(SPAINT_PREFS_KEY)||'null');return s&&typeof s==='object'?s:null}catch{return null}
};

/* ---------- Clean Timbre Profile Extractor for Timbre Pen (C) ----------
   Separates the source spectrum into TWO physical layers:
   1) Sparse phase-coherent harmonic partials (`prof`, grain ~0.985) with harmonic-supported fundamental `refY`
   2) Frequency-shaped aperiodic breath / air / bow-noise residual (`breathProf`, grain ~0.06),
      gated cleanly so purely tonal sources stay 100% pure (zero buzz/hiss) while breathy/airy
      sources carry their true acoustic air component. */
// Extract peaks in linear FFT space before mapping to the logarithmic paint grid.
 // Sampling a Hann lobe on the log grid first can split a single off-bin tone into
 // two peaks and quantize every harmonic to a different frequency error.
function resolveTimbrePeaks(spec,frames,core,sr,H,topRow){
 const K=core.K,R=core.ROWS,binHz=sr/core.N,avg=new Float64Array(K);
 if(!frames.length)return null;
 for(const m of frames){const o=m*K;for(let k=1;k<K-1;k++)avg[k]+=Math.hypot(spec.re[o+k],spec.im[o+k])}
 for(let k=1;k<K-1;k++)avg[k]/=frames.length;
 const candidates=[];
 for(let k=2;k<K-2;k++){
  const v=avg[k];if(!(v>0&&v>=avg[k-1]&&v>avg[k+1]))continue;
  const l=Math.log(Math.max(1e-20,avg[k-1])),c=Math.log(v),r=Math.log(Math.max(1e-20,avg[k+1])),d=l-2*c+r;
  if(!(d<0))continue;
  const delta=clamp(.5*(l-r)/d,-.5,.5),hz=(k+delta)*binHz,y=topRow-core.hzToU(hz,sr)*(R-1);
  if(y<0||y>H-1)continue;
  // A resolved partial must stand above its neighbouring continuum, measured
  // outside the Hann main lobe. Do not invent tonal lines from broadband noise.
  const floor=[];for(let j=Math.max(1,k-6);j<=Math.min(K-2,k+6);j++)if(Math.abs(j-k)>=3)floor.push(avg[j]);
  floor.sort((a,b)=>a-b);
  if(v<3*Math.max(1e-20,floor[Math.floor(floor.length/2)]||0))continue;
  candidates.push({k,y,a:Math.exp(c-.25*(l-r)*delta)});
 }
 const max=candidates.reduce((a,p)=>Math.max(a,p.a),0);
 if(!(max>1e-12))return null;
 const peaks=candidates.filter(p=>p.a>=max*.055).sort((a,b)=>b.a-a.a).slice(0,24);
 if(!peaks.length)return null;
 const residual=avg.slice();
 for(const p of peaks)for(let k=Math.max(0,p.k-3);k<=Math.min(K-1,p.k+3);k++)residual[k]=0;
 const noiseProf=new Float32Array(H);
 for(let y=0;y<H;y++){const hz=core.uToHz((topRow-y)/(R-1),sr),x=hz/binHz,k=Math.floor(x),f=x-k;if(k>=1&&k<K-1)noiseProf[y]=residual[k]*(1-f)+residual[k+1]*f}
 return {peaks:peaks.map(p=>({y:p.y,a:p.a/max})),noiseProf};
}
function buildCleanTimbreProfile(rawProf,H,uRow,sr,core,grainHint=null,resolved=null){
 if(!rawProf||!(H>=4)||!core)return null;
 let mx=0;for(let y=0;y<H;y++)if(rawProf[y]>mx)mx=rawProf[y];
 if(!(mx>1e-12))return null;
 const norm=new Float32Array(H);
 for(let y=0;y<H;y++)norm[y]=rawProf[y]/mx;
 const L=Math.log(core.maxHz(sr)/core.MIN_HZ),rpsr=uRow*(core.ROWS-1);
 const win=clamp(Math.round(.025/Math.max(1e-5,uRow)),4,14);
 const clean=new Float32Array(H),floorArr=new Float32Array(H),buf=new Float32Array(win*2+1);
 let rawE=0,cleanE=0,cleanMax=0;
 for(let y=0;y<H;y++){
  const v=norm[y];rawE+=v*v;
  let bn=0;
  for(let dy=-win;dy<=win;dy++){
   if(Math.abs(dy)<=1)continue;
   const yy=y+dy;if(yy>=0&&yy<H)buf[bn++]=norm[yy];
  }
  let floor=0;
  if(bn>0){
   const sub=buf.subarray(0,bn);sub.sort();
   floor=sub[Math.floor(bn*.22)];
  }
  floorArr[y]=floor;
  const c=Math.max(0,v-floor*1.05);
  clean[y]=c;cleanE+=c*c;if(c>cleanMax)cleanMax=c;
 }
 const tonality=clamp(cleanE/Math.max(1e-12,rawE),0,1);
 const makeBroadband=()=>{
  const bp=new Float32Array(H);
  const subRow=H===core.ROWS?(H-1-Math.log(65/core.MIN_HZ)/(uRow*L)):H;
  for(let y=0;y<H;y++){
   const subW=y>subRow?clamp(1-(y-subRow)/Math.max(1,H-subRow),.25,1):1;
   bp[y]=norm[y]*subW;
  }
  const g=grainHint!=null?clamp(grainHint,.06,.35):.08;
  return {prof:new Float32Array(H),breathProf:bp,breathPct:100,refY:Math.floor(H/2),rpsr,uRow,grain:g,peaks:[],tonality:0,broadband:true};
 };
 if(!(cleanMax>1e-4))return makeBroadband();
 const rawPeaks=resolved?.peaks?.slice()||[];
 if(!rawPeaks.length)for(let y=1;y<H-1;y++){
  const v=clean[y];if(v<cleanMax*.055)continue;
  const l=clean[y-1],r=clean[y+1];
  if(v>=l&&v>r){
   const d=l-2*v+r,off=d<0?clamp(.5*(l-r)/d,-.5,.5):0;
   const pa=d<0?Math.min(v*1.2,v-.25*(l-r)*off):v;
   rawPeaks.push({y:y+off,a:pa/cleanMax});
  }
 }
 rawPeaks.sort((a,b)=>b.a-a.a);
 const minGap=Math.max(2,Math.round(.008/Math.max(1e-5,uRow)));
 const picked=[];
 for(const p of rawPeaks){
  if(picked.some(q=>Math.abs(q.y-p.y)<minGap))continue;
  picked.push(p);
  if(picked.length>=24)break;
 }
 if(!picked.length)return makeBroadband();
 /* Harmonic-supported fundamental detection: prefer lowest peak with real 2x/3x/4x overtone support,
    and avoid locking onto stray sub-45 Hz rumble when a stronger musical fundamental exists */
 const tolRows=Math.max(1.8,.014/Math.max(1e-5,uRow));
 const rumbleRow=H===core.ROWS?(H-1-Math.log(45/core.MIN_HZ)/(uRow*L)):Infinity;
 const cands=picked.filter(p=>p.a>=.18);
 const pool=cands.length?cands:[picked[0]];
 let bestCand=pool[0],bestScore=-1;
 for(const cand of pool){
  let hScore=cand.a;
  for(let h=2;h<=6;h++){
   const targetY=cand.y-Math.log(h)/(uRow*L);
   let bestMatch=0;
   for(const p of picked){
    const err=Math.abs(p.y-targetY);
    if(err<=tolRows){
     const m=p.a*(1-.4*(err/tolRows))/Math.sqrt(h);
     if(m>bestMatch)bestMatch=m;
    }
   }
   hScore+=bestMatch;
  }
  const lowBonus=1+.18*(cand.y/Math.max(1,H-1));
  const rumblePen=cand.y>rumbleRow?.45:1;
  const sc=hScore*lowBonus*rumblePen;
  if(sc>bestScore||(Math.abs(sc-bestScore)<1e-6&&cand.y>bestCand.y)){bestScore=sc;bestCand=cand}
 }
 const refY=bestCand.y;
 /* Sparse Gaussian partial profile: exact ZERO between partials so addEnergy() tracks pure phase-coherent sines */
 const sparse=new Float32Array(H);
 const sig=clamp(1.15/Math.max(.35,rpsr),.65,2.2),rad=Math.ceil(sig*2.6);
 let sMax=0;
 for(const p of picked){
  const y0=Math.max(0,Math.floor(p.y-rad)),y1=Math.min(H-1,Math.ceil(p.y+rad));
  for(let y=y0;y<=y1;y++){
   const d=(y-p.y)/sig,w=p.a*Math.exp(-.5*d*d);
   if(w>sparse[y])sparse[y]=w;
   if(sparse[y]>sMax)sMax=sparse[y];
  }
 }
 if(sMax>0)for(let y=0;y<H;y++)sparse[y]/=sMax;
 /* Breath / air / noise residual layer: smooth the continuum floor, gate out <3.5% noise floor so clean
    harmonic sources stay 100% pure, suppress sub-120 Hz rumble, and carve gently around strong partials */
 const breathProf=new Float32Array(H);
 const airCutRow=H===core.ROWS?(H-1-Math.log(120/core.MIN_HZ)/(uRow*L)):Infinity;
 let breathE=0,tonalE=0,breathMax=0;
 for(let y=0;y<H;y++){
  tonalE+=sparse[y]*sparse[y];
  let acc=0,cnt=0;
  for(let dy=-2;dy<=2;dy++){const yy=y+dy;if(yy>=0&&yy<H){acc+=resolved?.noiseProf?resolved.noiseProf[yy]/mx:floorArr[yy];cnt++}}
  const sm=cnt?acc/cnt:0;
  const gated=Math.max(0,sm-.035);
  if(gated<=0)continue;
  const lowTaper=y>airCutRow?clamp(1-(y-airCutRow)/Math.max(1,H-airCutRow),0,1):1;
  const peakCarve=1-.78*sparse[y];
  const bv=clamp(gated*.72*lowTaper*peakCarve,0,.55);
  breathProf[y]=bv;
  breathE+=bv*bv;
  if(bv>breathMax)breathMax=bv;
 }
 const hasBreath=breathMax>.018;
 const breathPct=hasBreath?Math.round(clamp(Math.sqrt(breathE)/Math.max(1e-6,Math.sqrt(tonalE)+Math.sqrt(breathE)),0,1)*100):0;
 picked.sort((a,b)=>b.y-a.y);
 const peaks=picked.map(p=>[refY-p.y,p.a]);
 const baseGrain=clamp(.95+.045*Math.sqrt(tonality),.95,.995);
 const grain=(grainHint!=null&&grainHint<.45)?clamp(.5*grainHint+.5*baseGrain,.65,.94):baseGrain;
 return {prof:sparse,breathProf:hasBreath?breathProf:null,breathPct,refY,rpsr,uRow,grain,peaks,tonality,broadband:false};
}

/* ---------- Stamp Perspective & Curvature Warp (persistent across captures, independent of non-persistent rotate/mirror/stretch) ---------- */
const WARP_CORNERS=['A','B','C','D'];
const WARP_MODES=[['arch','Arch','Parallel bend: opposite edges curve in the same direction'],
 ['bulge','Lens','Symmetric bulge / pinch: opposite edges bow outward or inward'],
 ['wave','S-Wave','Inflected S-curve bend across the span']];
const defaultStampWarp=()=>({
 A:{x:0,y:0},B:{x:1,y:0},C:{x:0,y:1},D:{x:1,y:1},
 bendH:0,bendV:0,bendSkew:0,bendMode:'arch',
 attrX:.5,attrY:.5,attrPull:0
});
function normalizeStampWarp(raw){
 const d=defaultStampWarp();
 if(!raw||typeof raw!=='object')return d;
 const pt=(p,def)=>({x:Number.isFinite(p?.x)?clamp(Number(p.x),-.35,1.35):def.x,y:Number.isFinite(p?.y)?clamp(Number(p.y),-.35,1.35):def.y});
 return {
  A:pt(raw.A,d.A),B:pt(raw.B,d.B),C:pt(raw.C,d.C),D:pt(raw.D,d.D),
  bendH:Number.isFinite(raw.bendH)?clamp(Number(raw.bendH),-1,1):0,
  bendV:Number.isFinite(raw.bendV)?clamp(Number(raw.bendV),-1,1):0,
  bendSkew:Number.isFinite(raw.bendSkew)?clamp(Number(raw.bendSkew),-1,1):0,
  bendMode:WARP_MODES.some(m=>m[0]===raw.bendMode)?raw.bendMode:'arch',
  attrX:Number.isFinite(raw.attrX)?clamp(Number(raw.attrX),-.15,1.15):.5,
  attrY:Number.isFinite(raw.attrY)?clamp(Number(raw.attrY),-.15,1.15):.5,
  attrPull:Number.isFinite(raw.attrPull)?clamp(Number(raw.attrPull),-1,1):0
 };
}
function mirrorStampWarpData(raw,axis){
 const w=normalizeStampWarp(raw);
 if(axis==='h'||axis==='x'){
  return normalizeStampWarp({
   ...w,
   A:{x:1-w.A.x,y:w.A.y},B:{x:1-w.B.x,y:w.B.y},
   C:{x:1-w.C.x,y:w.C.y},D:{x:1-w.D.x,y:w.D.y},
   bendH:-w.bendH,bendV:-w.bendV,
   attrX:1-w.attrX,attrY:w.attrY
  });
 }
 return normalizeStampWarp({
  ...w,
  A:{x:w.A.x,y:1-w.A.y},B:{x:w.B.x,y:1-w.B.y},
  C:{x:w.C.x,y:1-w.C.y},D:{x:w.D.x,y:1-w.D.y},
  bendH:-w.bendH,bendV:-w.bendV,
  attrX:w.attrX,attrY:1-w.attrY
 });
}
function isStampWarpIdentity(w){
 if(!w)return true;
 const e=1e-4;
 return Math.abs(w.A.x)<e&&Math.abs(w.A.y)<e&&Math.abs(w.B.x-1)<e&&Math.abs(w.B.y)<e&&
  Math.abs(w.C.x)<e&&Math.abs(w.C.y-1)<e&&Math.abs(w.D.x-1)<e&&Math.abs(w.D.y-1)<e&&
  Math.abs(w.bendH)<e&&Math.abs(w.bendV)<e&&Math.abs(w.attrPull)<e;
}
function stampWarpKey(w){
 const r=v=>Math.round(v*1000);
 return `${r(w.A.x)},${r(w.A.y)}|${r(w.B.x)},${r(w.B.y)}|${r(w.C.x)},${r(w.C.y)}|${r(w.D.x)},${r(w.D.y)}|${r(w.bendH)},${r(w.bendV)},${r(w.bendSkew)},${w.bendMode}|${r(w.attrX)},${r(w.attrY)},${r(w.attrPull)}`;
}
/** Compiles a persistent stampWarp into a fast forward evaluator, curved outline, and 160x160 inverse LUT (O(1) sampling for audio + ghost). */
function compileStampWarp(raw){
 const w=normalizeStampWarp(raw),key=stampWarpKey(w);
 if(isStampWarpIdentity(w)){
  const forward=(u,v,out)=>{out.x=u-.5;out.y=v-.5;return out};
  return {
   identity:true,key,warp:w,minX:-.5,maxX:.5,minY:-.5,maxY:.5,
   forward,
   lookup:(nx,ny,out)=>{const u=nx+.5,v=ny+.5;if(u<0||u>1||v<0||v>1)return 0;out.u=u;out.v=v;return 1},
   outline:[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]
  };
 }
 // Projective 3x3 homography from unit square (0,0)->A, (1,0)->B, (1,1)->D, (0,1)->C (falls back to bilinear if quad is concave/crossed)
 const x0=w.A.x,y0=w.A.y,x1=w.B.x,y1=w.B.y,x2=w.D.x,y2=w.D.y,x3=w.C.x,y3=w.C.y;
 const dx1=x1-x2,dx2=x3-x2,dx3=x0-x1+x2-x3,dy1=y1-y2,dy2=y3-y2,dy3=y0-y1+y2-y3;
 const det=dx1*dy2-dx2*dy1;
 let useProj=false,ha=0,hb=0,hc=x0,hd=0,he=0,hf=y0,hg=0,hh=0;
 if(Math.abs(det)>1e-6){
  hg=(dx3*dy2-dx2*dy3)/det;hh=(dx1*dy3-dx3*dy1)/det;
  if(Math.min(1,1+hg,1+hh,1+hg+hh)>.12){
   useProj=true;
   ha=x1-x0+hg*x1;hb=x3-x0+hh*x3;hd=y1-y0+hg*y1;he=y3-y0+hh*y3;
  }
 }
 const quadAt=(u,v,o)=>{
  if(useProj){const den=hg*u+hh*v+1;o.x=(ha*u+hb*v+hc)/den;o.y=(hd*u+he*v+hf)/den;return o}
  const u1=1-u,v1=1-v;
  o.x=v1*(u1*x0+u*x1)+v*(u1*x3+u*x2);
  o.y=v1*(u1*y0+u*y1)+v*(u1*y3+u*y2);
  return o;
 };
 const gamma=Math.pow(2,-w.bendSkew*1.4);
 const bendH=w.bendH,bendV=w.bendV,mode=w.bendMode,attrX=w.attrX,attrY=w.attrY,attrPull=w.attrPull;
 const prof=t=>{
  const ts=Math.pow(clamp(t,0,1),gamma);
  if(mode==='wave')return Math.sin(TAU*ts)*Math.sin(Math.PI*ts);
  return 4*ts*(1-ts);
 };
 const tmp0={x:0,y:0},tmp1={x:0,y:0};
 const forward=(u,v,out)=>{
  quadAt(u,v,out);
  let px=out.x,py=out.y;
  if(Math.abs(bendH)>1e-5){
   quadAt(0,v,tmp0);quadAt(1,v,tmp1);
   const ex=tmp1.x-tmp0.x,ey=tmp1.y-tmp0.y,len=Math.hypot(ex,ey)||1;
   // Normal pointing upward (-y on unwarped rect) so +bendH arches upward in frequency
   const nx=ey/len,ny=-ex/len,m=mode==='bulge'?(1-2*v):1,amt=bendH*.42*len*prof(u)*m;
   px+=nx*amt;py+=ny*amt;
  }
  if(Math.abs(bendV)>1e-5){
   quadAt(u,0,tmp0);quadAt(u,1,tmp1);
   const ex=tmp1.x-tmp0.x,ey=tmp1.y-tmp0.y,len=Math.hypot(ex,ey)||1;
   // Normal pointing rightward (+x on unwarped rect) so +bendV bows rightward in time
   const nx=ey/len,ny=-ex/len,m=mode==='bulge'?(2*u-1):1,amt=bendV*.42*len*prof(v)*m;
   px+=nx*amt;py+=ny*amt;
  }
  if(Math.abs(attrPull)>1e-5){
   // Pin the 4 exact corners while letting edges and interior bend organically toward/away from the attractor
   const au=Math.abs(2*u-1),av=Math.abs(2*v-1),u2=au*au,v2=av*av;
   const pin=1-(u2*u2*u2)*(v2*v2*v2);
   const dx=attrX-px,dy=attrY-py,d2=dx*dx+dy*dy;
   const fall=Math.exp(-d2/(2*.36*.36));
   const k=attrPull*.68*fall*pin;
   px+=dx*k;py+=dy*k;
  }
  out.x=px-.5;out.y=py-.5;
  return out;
 };
 // Sample M x M mesh to compute exact bounds and rasterize the inverse LUT
 const M=28,N1=M+1,gx=new Float32Array(N1*N1),gy=new Float32Array(N1*N1),pt={x:0,y:0};
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 for(let j=0;j<=M;j++){
  const v=j/M;
  for(let i=0;i<=M;i++){
   forward(i/M,v,pt);
   const idx=j*N1+i;gx[idx]=pt.x;gy[idx]=pt.y;
   if(pt.x<minX)minX=pt.x;if(pt.x>maxX)maxX=pt.x;
   if(pt.y<minY)minY=pt.y;if(pt.y>maxY)maxY=pt.y;
  }
 }
 const S=160,spanX=Math.max(1e-4,maxX-minX),spanY=Math.max(1e-4,maxY-minY);
 const padX=spanX*(2/S),padY=spanY*(2/S);
 minX-=padX;maxX+=padX;minY-=padY;maxY+=padY;
 const invW=(S-1)/(maxX-minX),invH=(S-1)/(maxY-minY);
 const lutU=new Float32Array(S*S).fill(-1),lutV=new Float32Array(S*S).fill(-1),lutM=new Float32Array(S*S);
 const rasterTri=(ax,ay,au,av,bx,by,bu,bv,cx,cy,cu,cv)=>{
  const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  if(Math.abs(area)<1e-9)return;
  const invA=1/area;
  const x0=clamp(Math.floor(Math.min(ax,bx,cx)),0,S-1),x1=clamp(Math.ceil(Math.max(ax,bx,cx)),0,S-1);
  const y0=clamp(Math.floor(Math.min(ay,by,cy)),0,S-1),y1=clamp(Math.ceil(Math.max(ay,by,cy)),0,S-1);
  for(let y=y0;y<=y1;y++){
   const py=y+.5;
   for(let x=x0;x<=x1;x++){
    const px=x+.5;
    const w0=((bx-px)*(cy-py)-(by-py)*(cx-px))*invA;
    if(w0<-1e-4)continue;
    const w1=((cx-px)*(ay-py)-(cy-py)*(ax-px))*invA;
    if(w1<-1e-4)continue;
    const w2=1-w0-w1;
    if(w2<-1e-4)continue;
    const idx=y*S+x;
    lutU[idx]=clamp(w0*au+w1*bu+w2*cu,0,1);
    lutV[idx]=clamp(w0*av+w1*bv+w2*cv,0,1);
    lutM[idx]=1;
   }
  }
 };
 for(let j=0;j<M;j++){
  const v0=j/M,v1=(j+1)/M;
  for(let i=0;i<M;i++){
   const u0=i/M,u1=(i+1)/M;
   const i00=j*N1+i,i10=i00+1,i01=i00+N1,i11=i01+1;
   const ax=(gx[i00]-minX)*invW,ay=(gy[i00]-minY)*invH;
   const bx=(gx[i10]-minX)*invW,by=(gy[i10]-minY)*invH;
   const cx=(gx[i01]-minX)*invW,cy=(gy[i01]-minY)*invH;
   const dx=(gx[i11]-minX)*invW,dy=(gy[i11]-minY)*invH;
   rasterTri(ax,ay,u0,v0,bx,by,u1,v0,dx,dy,u1,v1);
   rasterTri(ax,ay,u0,v0,dx,dy,u1,v1,cx,cy,u0,v1);
  }
 }
 // 1-texel UV dilation into immediate exterior neighbors so bilinear filtering at edges never blends invalid -1
 const dilU=new Float32Array(lutU),dilV=new Float32Array(lutV);
 for(let y=0;y<S;y++){
  for(let x=0;x<S;x++){
   const idx=y*S+x;if(lutM[idx]>0)continue;
   let su=0,sv=0,cnt=0;
   for(let dy=-1;dy<=1;dy++){const ny=y+dy;if(ny<0||ny>=S)continue;
    for(let dx=-1;dx<=1;dx++){const nx=x+dx;if(nx<0||nx>=S)continue;
     const ni=ny*S+nx;if(lutM[ni]>0){su+=lutU[ni];sv+=lutV[ni];cnt++}}}
   if(cnt){dilU[idx]=su/cnt;dilV[idx]=sv/cnt}
  }
 }
 const lookup=(nx,ny,out)=>{
  const fx=(nx-minX)*invW-.5,fy=(ny-minY)*invH-.5;
  if(fx<0||fy<0||fx>S-1||fy>S-1)return 0;
  const x0=Math.floor(fx),y0=Math.floor(fy),x1=Math.min(S-1,x0+1),y1=Math.min(S-1,y0+1),tx=fx-x0,ty=fy-y0;
  const i00=y0*S+x0,i10=y0*S+x1,i01=y1*S+x0,i11=y1*S+x1;
  const m=(lutM[i00]*(1-tx)+lutM[i10]*tx)*(1-ty)+(lutM[i01]*(1-tx)+lutM[i11]*tx)*ty;
  if(m<=1e-4)return 0;
  const w00=(1-tx)*(1-ty),w10=tx*(1-ty),w01=(1-tx)*ty,w11=tx*ty;
  let su=0,sv=0,ws=0;
  if(dilU[i00]>=0){su+=dilU[i00]*w00;sv+=dilV[i00]*w00;ws+=w00}
  if(dilU[i10]>=0){su+=dilU[i10]*w10;sv+=dilV[i10]*w10;ws+=w10}
  if(dilU[i01]>=0){su+=dilU[i01]*w01;sv+=dilV[i01]*w01;ws+=w01}
  if(dilU[i11]>=0){su+=dilU[i11]*w11;sv+=dilV[i11]*w11;ws+=w11}
  if(!(ws>0))return 0;
  out.u=clamp(su/ws,0,1);out.v=clamp(sv/ws,0,1);
  return m;
 };
 // Perimeter outline (AB -> BD -> DC -> CA) for exact curved ghost border rendering
 const outline=[],seg=24;
 for(let k=0;k<seg;k++){forward(k/seg,0,pt);outline.push([pt.x,pt.y])}
 for(let k=0;k<seg;k++){forward(1,k/seg,pt);outline.push([pt.x,pt.y])}
 for(let k=0;k<seg;k++){forward(1-k/seg,1,pt);outline.push([pt.x,pt.y])}
 for(let k=0;k<seg;k++){forward(0,1-k/seg,pt);outline.push([pt.x,pt.y])}
 return {identity:false,key,warp:w,minX,maxX,minY,maxY,forward,lookup,outline};
}

/** Synthesizes a raw UNWARPED stamp motif (independent of persistent Perspective warp and transient rotate/mirror/stretch)
    into mono audio PCM suitable for the Audio Scratchpad, with comfortable edge padding so soft-erasing, morphing, and FX tails never clip. */
function stampToPcm(stamp,sampleRate=48000){
 const core=P();
 if(!core||!stamp||!(stamp.width>0&&stamp.height>0)||!stamp.data?.length)return null;
 const sr=Math.max(8000,Math.round(Number(sampleRate)||48000));
 const W=stamp.width,H=stamp.height,R=core.ROWS,L=Math.log(core.maxHz(sr)/core.MIN_HZ);
 const uRow=stamp.uPerRow??Math.log(1000)/(H*L);
 const natU=clamp(stamp.natU??core.hzToU(Math.sqrt(20*20000),sr),.08,.92);
 const rpsr=uRow*(R-1);
 const padCols=Math.max(5,Math.min(12,Math.round(W*.16)));
 const totalCols=W+padCols*2;
 const totalFrames=Math.max(core.N*2,totalCols*core.HOP+core.N);
 const zeros=new Float32Array(totalFrames);
 const an=core.analyze({start:0,channels:[zeros]},sr,0,totalFrames);
 const fields=core.createFields(an,['gain','dy','add','grain']);
 const M=an.lay.frames,colCtr=(totalFrames/2-(an.lay.first+core.N/2))/core.HOP,rowCtr=natU*(R-1);
 const c0=Math.max(0,Math.floor(colCtr-W/2)),c1=Math.min(M-1,Math.ceil(colCtr+W/2));
 const rMin=Math.max(1,Math.floor(rowCtr-(H/2)*rpsr)),rMax=Math.min(R-2,Math.ceil(rowCtr+(H/2)*rpsr));
 const amp=stamp.ref||1,add=fields.add[0],grn=fields.grain[0];
 for(let c=c0;c<=c1;c++){
  const px=(c-colCtr)+W/2-.5;
  if(px<-.5||px>W-.5)continue;
  const x0=clamp(Math.floor(px),0,W-1),x1=Math.min(W-1,x0+1),fx=clamp(px-x0,0,1),o=c*R;
  for(let r=rMin;r<=rMax;r++){
   const py=-(r-rowCtr)/Math.max(1e-6,rpsr)+H/2-.5;
   if(py<-.5||py>H-.5)continue;
   const y0=clamp(Math.floor(py),0,H-1),y1=Math.min(H-1,y0+1),fy=clamp(py-y0,0,1);
   const v=(stamp.data[y0*W+x0]*(1-fx)+stamp.data[y0*W+x1]*fx)*(1-fy)+(stamp.data[y1*W+x0]*(1-fx)+stamp.data[y1*W+x1]*fx)*fy;
   if(!(v>1e-5))continue;
   add[o+r]=amp*v;
   const gr=stamp.grainData?((stamp.grainData[y0*W+x0]*(1-fx)+stamp.grainData[y0*W+x1]*fx)*(1-fy)+(stamp.grainData[y1*W+x0]*(1-fx)+stamp.grainData[y1*W+x1]*fx)*fy):.8;
   grn[o+r]=clamp(gr,0,1);
  }
 }
 const out=core.render(an,fields,{ipdLock:false,engine:'phase-warp'});
 const pcm=out.channels[0];
 let peak=0;for(let i=0;i<pcm.length;i++){const a=Math.abs(pcm[i]);if(a>peak)peak=a}
 if(peak>1e-6){const sc=.78/peak;for(let i=0;i<pcm.length;i++)pcm[i]*=sc}
 const baseName=String(stamp.name||'Stamp').replace(/\s*·\s*Scratch$/i,'');
 return {
  channels:[pcm],sampleRate:sr,
  meta:{sourceId:stamp.id||null,baseName,color:stamp.color||'#67e8f9',origWidth:W,origHeight:H,uPerRow:uRow,natU,r0:rMin,r1:rMax,padCols,ref:stamp.ref||1}
 };
}

/** Converts Scratchpad PCM (whole pad or purple selection) back into an unwarped Stamp motif, faithfully preserving
    soft-erased fades down to -60 dB while trimming dead exterior silence so the stamp stays tight. */
function pcmToStamp(channels,sampleRate=48000,opts={}){
 const core=P();
 if(!core||!channels?.length||!channels[0]?.length)return null;
 const sr=Math.max(8000,Math.round(Number(sampleRate)||48000)),total=channels[0].length,R=core.ROWS,K=core.K;
 const f0=clamp(Math.round(opts.start??0),0,Math.max(0,total-1));
 const f1=clamp(Math.round(opts.end??total),f0+1,total);
 if(f1-f0<core.HOP*2)return null;
 const e0=Math.max(0,f0-core.N),e1=Math.min(total,f1+core.N),mono=new Float32Array(e1-e0);
 const chCount=Math.min(2,channels.length);
 for(let c=0;c<chCount;c++){const ch=channels[c];for(let i=0;i<mono.length;i++)mono[i]+=ch[e0+i]/chCount}
 const an=core.analyze({start:e0,channels:[mono]},sr,f0,f1),lay=an.lay,ax=core.axis(sr),spec=an.spec[0];
 const frames=[];for(let m=0;m<lay.frames;m++){const ctr=lay.first+m*core.HOP+core.N/2;if(ctr>=f0&&ctr<=f1)frames.push(m)}
 const W0=frames.length;if(W0<2)return null;
 const full=new Float32Array(W0*R);let peak=0;
 for(let x=0;x<W0;x++){
  const o=frames[x]*K,mag=k=>Math.hypot(spec.re[o+k],spec.im[o+k]);
  for(let r=0;r<R;r++){
   const hz=core.uToHz(r/(R-1),sr),kl=core.uToHz((r-.5)/(R-1),sr)/ax.binHz,kh=core.uToHz((r+.5)/(R-1),sr)/ax.binHz;
   let v=0;
   if(kh-kl<1){const kf=hz/ax.binHz,k0=Math.floor(kf),fr=kf-k0;if(k0>=1&&k0<K-1)v=mag(k0)*(1-fr)+mag(k0+1)*fr}
   else for(let k=Math.max(1,Math.ceil(kl));k<=Math.min(K-2,Math.floor(kh));k++)v=Math.max(v,mag(k));
   full[x*R+r]=v;if(v>peak)peak=v;
  }
 }
 if(peak<=1e-9)return null;
 // Trim only pure exterior silence (< -60 dB) with a 2-cell margin so soft-erased fades stay completely intact
 const thr=peak*.001;
 let xMin=W0-1,xMax=0,rMin=R-1,rMax=0;
 for(let x=0;x<W0;x++){
  for(let r=0;r<R;r++){
   if(full[x*R+r]>thr){if(x<xMin)xMin=x;if(x>xMax)xMax=x;if(r<rMin)rMin=r;if(r>rMax)rMax=r}
  }
 }
 if(xMax<xMin||rMax<rMin)return null;
 xMin=Math.max(0,xMin-2);xMax=Math.min(W0-1,xMax+2);
 rMin=Math.max(0,rMin-2);rMax=Math.min(R-1,rMax+2);
 const W=Math.max(2,xMax-xMin+1),H=Math.max(2,rMax-rMin+1);
 const data=new Float32Array(W*H),grainData=new Float32Array(W*H);
 for(let x=0;x<W;x++){
  const sx=xMin+x;
  for(let y=0;y<H;y++){
   const r=rMax-y,v=full[sx*R+r]/peak;
   data[y*W+x]=v;
   // Local vertical sharpness gives tonal ridges high grain (~0.92) and noisy haze softer grain (~0.45)
   const vDn=r>0?full[sx*R+r-1]/peak:0,vUp=r<R-1?full[sx*R+r+1]/peak:0;
   const avgNbr=(vDn+vUp)*.5,sharp=v>1e-4?clamp((v-avgNbr*.6)/Math.max(v,1e-4),0,1):0;
   grainData[y*W+x]=clamp(.45+.47*sharp,0,1);
  }
 }
 const meta=opts.meta||null;
 const baseName=String(opts.name||meta?.baseName||'Scratchpad').replace(/\s*·\s*Scratch$/i,'');
 return {
  id:'scratch:'+Date.now(),
  name:`${baseName} · Scratch`,
  category:'Captured',
  kind:'capture',
  color:meta?.color||'#c084fc',
  width:W,height:H,data,grainData,
  ref:peak/((core.N/4)*.125),
  uPerRow:1/(R-1),
  natU:(rMin+rMax)/2/(R-1)
 };
}

/** Builds a click-free, zero-dropout seamlessly looping mono slice [a, b) via C¹ raised-cosine overlap-add crossfading. */
const LOUPE_MS_MIN=80,LOUPE_MS_MAX=2400,LOUPE_MS_DEF=320;
const LOUPE_OCT_MIN=.15,LOUPE_OCT_MAX=6,LOUPE_OCT_DEF=1;
function buildLoupeLoopSamples(srcCh,a,b,sr){
 const total=srcCh?.length||0;
 if(!total)return new Float32Array(2);
 const start=clamp(Math.floor(a),0,Math.max(0,total-1));
 const end=clamp(Math.floor(b),start+1,total);
 const n=Math.max(2,end-start);
 const out=new Float32Array(n);
 out.set(srcCh.subarray(start,start+n));
 const xf=Math.min(Math.round(sr*.045),Math.floor(n*.35));
 if(xf>=8&&end+xf<=total){
  /* Fold continuation [end .. end+xf) seamlessly into head [0 .. xf) so out[n-1] flows directly into out[0] */
  for(let i=0;i<xf;i++){
   const s=Math.sin(((i+.5)/xf)*(Math.PI*.5)),wHead=s*s,wTail=1-wHead;
   out[i]=srcCh[end+i]*wTail+srcCh[start+i]*wHead;
  }
 }else if(xf>=8&&start>=xf){
  /* Near file end: fold pre-roll [start-xf .. start) seamlessly into tail [n-xf .. n) */
  for(let i=0;i<xf;i++){
   const s=Math.sin(((i+.5)/xf)*(Math.PI*.5)),wPre=s*s,wEnd=1-wPre;
   out[n-xf+i]=srcCh[end-xf+i]*wEnd+srcCh[start-xf+i]*wPre;
  }
 }else{
  /* Short file fallback: smooth C¹ raised-cosine edge tapers (never linear corners) */
  const edge=Math.min(Math.max(4,xf),n>>2);
  for(let i=0;i<edge;i++){
   const s=Math.sin(((i+.5)/edge)*(Math.PI*.5)),w=s*s;
   out[i]*=w;
   out[n-1-i]*=w;
  }
 }
 return out;
}

let _spInstSeq=0;
class SpectralPaint{
 constructor(editor){
  this._instId=++_spInstSeq;
  const saved=loadSpaintPrefs();
  this.ed=editor;this.tool='select';
  this.engine=typeof saved?.engine==='string'?saved.engine:'phase-warp';
  this.morphMode=['push','expand','pinch','shear','swirl','relax','radial','tempo'].includes(saved?.morphMode)?saved.morphMode:'push';
  this.morphAxis=['free','vert','horiz'].includes(saved?.morphAxis)?saved.morphAxis:'free';
  this.morphCrossMode=['penetrate','pin','fuse'].includes(saved?.morphCrossMode)?saved.morphCrossMode:'penetrate';
  this.starSpaceMode=['xsplit','band'].includes(saved?.starSpaceMode)?saved.starSpaceMode:'xsplit';
  this.morphFormant=!!saved?.morphFormant;
  this.morphStn=saved?.morphStn!==false;
  this.morphCursor=loadMorphCursor();
  this.eraserMode=['attenuate','restore'].includes(saved?.eraserMode)?saved.eraserMode:'attenuate';
  this.brushMode=['paint','boost'].includes(saved?.brushMode)?saved.brushMode:'paint';
  this.size=Number.isFinite(saved?.size)?clamp(Math.round(saved.size),4,160):26;
  this.intensity=Number.isFinite(saved?.intensity)?clamp(saved.intensity,.05,1):.6;
  this.hardness=Number.isFinite(saved?.hardness)?clamp(saved.hardness,0,1):.5;
  this.tone=Number.isFinite(saved?.tone)?clamp(saved.tone,0,1):.7;
  this.partials=Number.isFinite(saved?.partials)?clamp(Math.round(saved.partials),1,24):8;
  this.rolloff=Number.isFinite(saved?.rolloff)?clamp(saved.rolloff,0,1):.45;
  this.density=Number.isFinite(saved?.density)?clamp(saved.density,0,1):.5;
  this.vowel=typeof saved?.vowel==='string'&&VOWELS[saved.vowel]?saved.vowel:'a';
  this.phaseMode=['whisper','robot'].includes(saved?.phaseMode)?saved.phaseMode:'whisper';
  this.cloneMode=['clone','heal'].includes(saved?.cloneMode)?saved.cloneMode:'clone';
  this.cloneSrc=null;this.cloneOff=null;
  /* CLONE-02: how the offset follows (aligned = kept across strokes, stroke = every stroke starts at the source again, pinned = always
     reads around the source point), which axes it uses, whether the copy replaces or is layered on top, and semitone snapping */
  this.cloneAlign=['aligned','stroke','pinned'].includes(saved?.cloneAlign)?saved.cloneAlign:'aligned';
  this.cloneAxis=['free','time','pitch'].includes(saved?.cloneAxis)?saved.cloneAxis:'free';
  /* CLONE-MIX-01: Warp = the ORIGINAL clone (default, as before CLONE-02): the cells read the source through the warp field; Replace /
     Layer = the layer variants added with CLONE-02. Own key, so a saved 'replace' from the short time without Warp does not hide it. */
  this.cloneMix=['warp','replace','layer'].includes(saved?.cloneMix)?saved.cloneMix:'warp';
  this.cloneSnap=typeof saved?.cloneSnap==='boolean'?saved.cloneSnap:false;
  /* CLONE-LASSO-01: the source can be a traced shape instead of a point; the copy keeps that shape */
  this.cloneShape=['brush','lasso'].includes(saved?.cloneShape)?saved.cloneShape:'brush';
  this.cloneLasso=null;this.cloneTrace=null;
  this.penPressure=typeof saved?.penPressure==='boolean'?saved.penPressure:true;
  this.gradTool=typeof saved?.gradTool==='string'?saved.gradTool:'fx';
  const defRhy={mode:'off',step:'1/8',len:8,pattern:[1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0],duty:.6,soft:.15,lfoSteps:4,shape:'sine',depth:1,follow:'onset'};
  this.rhythm=saved?.rhythm&&typeof saved.rhythm==='object'?{...defRhy,...saved.rhythm,pattern:Array.isArray(saved.rhythm.pattern)&&saved.rhythm.pattern.length===16?saved.rhythm.pattern.map(v=>v?1:0):defRhy.pattern}:defRhy;
  this.donors=new Map();this.donorSlot=null;this.donorMode='fuse';this.donorLib=[];this.donorLastId=null;this.donorActiveId=null;this.forgeActiveDonor=null;this.donorLibOpen=false;this._donorAccessUnsub=null;this.donorPreviewNode=null;this.donorPreviewKey=null;this.donorPreviewToken=0;this.donorPreviewCache=new Map();this.donorPopover=null;this.donorUseChain=null;this._donorHadChain=false;this.donorChainTimer=0;this.fxType='overdrive';this.fxUserPickedQuick=false;this.fxParams={};this.pSel=new Set();this.pLane=0;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.pEdo='12';this.pEdit=null;
  this.profile=typeof saved?.profile==='string'&&PROFILE_FN[saved.profile]||saved?.profile==='custom'?saved.profile:'smooth';
  this.curve=Array.isArray(saved?.curve)&&saved.curve.length===6&&saved.curve.every(Number.isFinite)?saved.curve.map(v=>clamp(v,0,1)):[1,.92,.72,.45,.18,0];
  this.roundness=Number.isFinite(saved?.roundness)?clamp(saved.roundness,.1,1):1;
  this.angle=Number.isFinite(saved?.angle)?clamp(Math.round(saved.angle),-90,90):0;
  this.flow=Number.isFinite(saved?.flow)?clamp(saved.flow,.05,1):1;
  this.stampLib=[];this.stampAtlas=null;this.captures=[];this.stamp=null;this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.stampPhase='stamping';
  this.stampWarp=normalizeStampWarp(saved?.stampWarp);
  this._stampWarpCache=null;this.stampPerspPopover=null;this._perspDragging=false;
  this.stampSoft=Number.isFinite(saved?.stampSoft)?clamp(saved.stampSoft,0,1):.25;
  this.stampCut=typeof saved?.stampCut==='boolean'?saved.stampCut:false;
  this.extractShape=['lasso','rect'].includes(saved?.extractShape)?saved.extractShape:'lasso';
  this.extractSoft=Number.isFinite(saved?.extractSoft)?clamp(saved.extractSoft,0,1):.25;
  this.extractMono=typeof saved?.extractMono==='boolean'?saved.extractMono:true;
  this.loupeMs=Number.isFinite(saved?.loupeMs)?clamp(Math.round(saved.loupeMs),LOUPE_MS_MIN,LOUPE_MS_MAX):LOUPE_MS_DEF;
  this.loupeOct=Number.isFinite(saved?.loupeOct)?clamp(saved.loupeOct,LOUPE_OCT_MIN,LOUPE_OCT_MAX):LOUPE_OCT_DEF;
  this.loupePopover=null;this._loupeBus=null;this._loupeLastSwapMs=0;this._loupeSwapTimer=0;
  this.extractLasso=null;this.lastExtractShape=null;this.extractBusy=false;this._activatingOwnDonor=false;
  this._lastPrefsRaw='';
  this._tracksCache=null;this._pHover=null;this._partialDragging=false;this._pSliderTimer=0;this._pDragCommitTimer=0;this._noticeTimer=0;
  this._autoSaveTimer=0;this._autoSavedClipKey='';this._autoSavedAt=0;this._restoringDraft=false;this._draftLookup=null;this._draftIdentity=null;this._draftWrites=Promise.resolve();this.recipeLibOpen=false;this._recipeLibUnsub=null;
  this.arrowHold={};
  this.laneLock=null;this._spaceHeld=false;this._spaceDownAt=0;this._spaceUsed=false;this._lastPtr=null;
  this.session=null;this.undoStack=[];this.redoStack=[];this._strokeIdSeq=0;this._workRevSeq=0;this.stroke=null;this.hover=null;this.frame=0;this._curFrame=0;this._lensFrame=0;this._lensState=null;this._lensDrawnKey='';this._spriteBaseEl=null;this._starLensCanvas=null;this._starPatchCanvas=null;this._edgeMask=0;this._spriteKey='';this._spriteInfo=null;this._mirrorKey='';this._spriteClipKey='';this._mirrorClipKey='';this._spriteTf='';this._mirrorTf='';this._hzTxt='';this._hzTf='';this._hzFrame=0;this._hzPending=null;this._hzCtxKey='';this._laneLockKey='';this._laneLockTxt='';this._laneLockTf='';this.tick=0;this.bypassPreview=false;this.gridCache=null;this.gridPreviewNode=null;
  this.layersOpen=!!saved?.layersOpen;this.layerColorMode=!!saved?.layerColorMode;this._layerSeq=0;this._layerOpacityTimer=0;this._layersHaveContent=false;this._appliedLayerArchives=new Map();this.layersDock=null;this._renamingLayerId=null;
  this.worker=null;this.workerFailed=false;this.workerBusy=false;this.renderQueued=false;this._queuedResolvers=[];this.job=0;this.renderTimer=0;this.pending=null;
  const isSpaceEvent=e=>e&&(e.code==='Space'||e.key===' ');
  /* SPACE-SCROLL-01: only fields that TAKE text (and selects) keep Space. A slider, checkbox or button with the focus (after setting
     Size / Hard / Round …) is not one: there Space belongs to the editor (hold = Lock / Lift) and must never scroll the page. */
  const isEditableTarget=t=>!t?false:(/SELECT|TEXTAREA/.test(t.tagName)||(t.tagName==='INPUT'&&!/^(range|checkbox|radio|button|submit|reset|color|file|image)$/i.test(t.type||''))||!!t.isContentEditable);
  const isPopoverTarget=t=>!!(t?.closest?.('.xwe-donor-popover,.xwe-stamp-persp-pop,.xwe-loupe-pop,.xwe-send-popover,.xwe-menu,.xwe-mix-popover,.xwe-meter-popup,[role="menu"],[role="dialog"],[role="listbox"]')||this.donorPopover?.contains?.(t)||this.stampPerspPopover?.contains?.(t)||this.loupePopover?.contains?.(t));
  const clearSpaceClickGuard=()=>{
   if(!this._spaceClickGuard)return;
   const g=this._spaceClickGuard;this._spaceClickGuard=null;
   root.removeEventListener?.('click',g.fn,true);
   if(g.upFn){root.removeEventListener?.('pointerup',g.upFn,true);root.removeEventListener?.('pointercancel',g.upFn,true)}
   if(g.tid)root.clearTimeout?.(g.tid);
  };
  this._clearSpaceClickGuard=clearSpaceClickGuard;
  this.onWinPtrMove=e=>{
   this._lastPtr={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
   if(this._spaceHeld&&this.canOverhangPaint()&&this.spectral()&&this.ed.overlay&&this.ed.doc?.channels?.length){
    const geo=this.cachedGeo(),r=geo?.rect;
    if(r&&r.width>0&&r.height>0){
     const stereo=this.ed.doc.channels.length===2;
     const insideRect=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
     const inOverhang=!isPopoverTarget(e.target)&&this.isInLaneOverhang(e.clientX,e.clientY,r);
     if(inOverhang||insideRect){
      this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
      if(this.laneLock==null){
       this.laneLock=stereo&&((e.clientY-r.top)>=r.height/2)?1:0;
       this._spaceUsed=true;
      }else{
       const nat=stereo&&((e.clientY-r.top)>=r.height/2)?1:0;
       if(nat!==this.laneLock||!insideRect)this._spaceUsed=true;
      }
      this.setSpaceOverhangCursor(!insideRect&&inOverhang);
      this.syncMorphStarCursor();
      this.updateCursorImmediate(geo);
     }else if(!this.stroke){
      this.setSpaceOverhangCursor(false);
      if(this.hover){this.hover=null;this.syncMorphStarCursor();this.hideCursorLayer()}
     }
    }
   }
  };
  this.onWinPtrDown=e=>{
   if(!this._spaceHeld||e.button!==0||this.stroke||!this.canOverhangPaint()||!this.spectral()||!this.ed.overlay||!this.ed.doc?.channels?.length)return;
   const tc=this.targetCanvas(),r=tc?.getBoundingClientRect?.();
   if(!tc||!r||!(r.width>0&&r.height>0))return;
   if(e.target===tc||isPopoverTarget(e.target))return;/* detailCanvas/scratchCanvas own clicks inside canvas; never hijack open popovers/menus */
   if(!this.isInLaneOverhang(e.clientX,e.clientY,r))return;
   const stereo=this.ed.doc.channels.length===2;
   if(this.laneLock==null)this.laneLock=stereo&&((e.clientY-r.top)>=r.height/2)?1:0;
   this._spaceUsed=true;
   this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
   /* Suppress the browser's synthetic click after overhang pointerup (including long held airbrush/morph strokes) */
   clearSpaceClickGuard();
   const guard={fn:null,upFn:null,tid:0};
   guard.fn=ev=>{ev.preventDefault();ev.stopPropagation();ev.stopImmediatePropagation();if(this._spaceClickGuard===guard)clearSpaceClickGuard()};
   guard.upFn=()=>{
    if(this._spaceClickGuard!==guard)return;
    root.removeEventListener?.('pointerup',guard.upFn,true);root.removeEventListener?.('pointercancel',guard.upFn,true);guard.upFn=null;
    guard.tid=root.setTimeout?.(()=>{if(this._spaceClickGuard===guard)clearSpaceClickGuard()},80)||0;
   };
   this._spaceClickGuard=guard;
   root.addEventListener?.('click',guard.fn,true);
   root.addEventListener?.('pointerup',guard.upFn,true);
   root.addEventListener?.('pointercancel',guard.upFn,true);
   this.pointerDown(e);
  };
  this.onHover=e=>{
   const tc=this.targetCanvas();if(e.currentTarget&&tc&&e.currentTarget!==tc)return;
   this._lastPtr={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
   if(!this.spectral()||!this.ed.overlay)return;
   this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
   const geo=this.cachedGeo(),r=geo?.rect;
   if(this._spaceHeld&&this.ed.doc?.channels?.length&&r&&r.height>0){
    const stereo=this.ed.doc.channels.length===2,nat=stereo&&((e.clientY-r.top)>=r.height/2)?1:0;
    if(this.laneLock==null){this.laneLock=nat;this._spaceUsed=true}else if(nat!==this.laneLock)this._spaceUsed=true;
    this.setSpaceOverhangCursor(false);
   }
   if(this.loupeOn){this.loupeMove(e.clientX,e.clientY);if(!this.painting()){this.requestDraw();return}}
   if(!this.painting())return;
   let needOverlay=false;
   if(this.tool==='partial'){
    this.ensurePartialsReady();
    const prev=this._pHover;this.syncPartialHover(r);
    if(this._pHover?.id!==prev?.id||this._pHover?.alt!==prev?.alt||this._pHover?.shift!==prev?.shift||!!this._pHover!==!!prev)needOverlay=true;
   }
   if(this.dirty&&!this.bypassPreview&&this.session&&this.ed.doc&&(this.session.a>0||this.session.b<this.ed.doc.frames)&&r&&r.width>0){
    const s=this.session,view=this.activeViewport(),span=Math.max(1,view.end-view.start);
    const x0=(s.a-view.start)/span*r.width,x1=(s.b-view.start)/span*r.width,hx=e.clientX-r.left,near=this.size*2+24;
    const m=(s.a>0&&x0>=0&&x0<=r.width&&Math.abs(hx-x0)<=near?1:0)|(s.b<this.ed.doc.frames&&x1>=0&&x1<=r.width&&Math.abs(hx-x1)<=near?2:0);
    if(m!==this._edgeMask)needOverlay=true;
   }
   this.syncMorphStarCursor();
   this.updateCursorImmediate(geo);
   if(needOverlay)this.requestDraw();
  };
  this.onLeave=e=>{
   const tc=this.targetCanvas();if(e?.currentTarget&&tc&&e.currentTarget!==tc)return;
   this.loupeStop();if(this._spaceHeld&&this.canOverhangPaint())return;
   if(this.hover||this._pHover){
    const hadPartial=!!this._pHover,hadEdge=!!this._edgeMask;
    this.hover=null;this._pHover=null;this.syncPartialCursor();this.syncMorphStarCursor();
    this.hideCursorLayer();
    if(hadPartial||hadEdge)this.requestDraw();
   }
  };
  this.onWheel=e=>{const tc=this.targetCanvas();if(e.currentTarget&&tc&&e.currentTarget!==tc)return;this.wheel(e)};
  this.onKeyUp=e=>{delete this.arrowHold[e.key];if(isSpaceEvent(e)){if(this._spaceHeld){e.preventDefault();e.stopImmediatePropagation();this._spaceHeld=false;this.laneLock=null;this._spaceUsed=false;this.setSpaceOverhangCursor(false);const r=this.cachedGeo()?.rect;if(!this.stroke&&this.hover&&r&&(this.hover.x<r.left||this.hover.x>r.right||this.hover.y<r.top||this.hover.y>r.bottom)){this.hover=null;this.syncMorphStarCursor();this.hideCursorLayer()}else{this.syncMorphStarCursor();this.updateCursorImmediate()}if(this.stroke)this.requestDraw();return}if(this.ed.overlay&&!isEditableTarget(e.target)){e.preventDefault();e.stopImmediatePropagation();return}}let modChanged=false;if(e.key==='Shift'&&this.hover&&this.hover.shift){this.hover.shift=false;modChanged=true}if(e.key==='Alt'&&this.hover&&this.hover.alt){this.hover.alt=false;modChanged=true}if(modChanged){if(this.tool==='partial'){this.syncPartialHover();this.requestDraw()}this.syncMorphStarCursor();this.updateCursorImmediate();if(this.stroke)this.requestDraw()}};
  this.onKeyDown=e=>{
   let modChanged=false;
   if(e.key==='Shift'&&this.hover&&!this.hover.shift){this.hover.shift=true;modChanged=true}
   if(e.key==='Alt'&&this.hover&&!this.hover.alt){this.hover.alt=true;modChanged=true}
   if(modChanged){if(this.tool==='partial'){this.syncPartialHover();this.requestDraw()}this.syncMorphStarCursor();this.updateCursorImmediate();if(this.stroke)this.requestDraw()}
   if(isSpaceEvent(e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(!isEditableTarget(e.target)||(e.target.tagName==='SELECT'&&!!this.hover))){/* a select with the focus keeps Space only while the pointer is NOT over the spectrum */
    if(isPopoverTarget(e.target)&&(/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)||e.target.closest?.('button,a,summary,[role="button"],[role="option"],[role="menuitem"]')))return;
    if(this.handleSpaceDown(e)){e.stopImmediatePropagation();return}
    if(this.ed.overlay&&(this.ed.pointerOwnsKeys||this.ed.dialog?.contains(e.target)||this.toolsEl?.contains(e.target)||this.bar?.contains(e.target)||this.layersDock?.contains(e.target))){e.preventDefault();e.stopImmediatePropagation();return}
   }
   /* H (loupe) also works while the focus is still on a button of the spectral tools — as long as the pointer is over the spectrum */
   if(String(e.key).toLowerCase()==='h'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&this.spectral()&&this.ed.overlay&&this.hover&&!isEditableTarget(e.target)){e.preventDefault();e.stopImmediatePropagation();this.setLoupe(!this.loupeOn);return}
   this.stampKeyScope(e)};
  this.onWindowBlur=()=>{this.arrowHold={};const hadLock=this._spaceHeld||this.laneLock!=null;this._spaceHeld=false;this.laneLock=null;this._spaceUsed=false;this.setSpaceOverhangCursor(false);clearSpaceClickGuard();if(this.hover&&(this.hover.shift||this.hover.alt)){this.hover.shift=false;this.hover.alt=false;if(this.tool==='partial'){this.syncPartialHover();this.requestDraw()}this.syncMorphStarCursor();this.updateCursorImmediate()}else if(hadLock)this.updateCursorImmediate()};
  this.onDonorLibChanged=()=>{this.loadDonorLib()};
  this.onDonorLibState=e=>{this.donorLibOpen=!!e?.detail?.open;this.donorLibBtn?.setAttribute('aria-pressed',String(this.donorLibOpen))};
  root.addEventListener?.('xensonar:donor-library-changed',this.onDonorLibChanged);
  root.addEventListener?.('xensonar:forge:donor-library-state',this.onDonorLibState);
  this.attachDonorAccess();
  this._boundScratchCanvas=null;
  const c=editor.options.detailCanvas;c?.addEventListener('pointermove',this.onHover);c?.addEventListener('pointerleave',this.onLeave);c?.addEventListener('wheel',this.onWheel,{passive:false});
  if(editor.scratchCanvas)this.bindScratchCanvas(editor.scratchCanvas);
  this.listenKeys(!!editor.keysOn);/* FORGE-SLEEP-01: the window key listeners live only while the editor listens (not while the Forge is parked) */
  live.add(this);
 }
 setSpaceOverhangCursor(on){
  if(typeof document==='undefined'||!document.documentElement)return;
  if(on){if(document.documentElement.dataset.xweSpaceLock!=='true')document.documentElement.dataset.xweSpaceLock='true'}
  else if(document.documentElement.dataset.xweSpaceLock!==undefined)delete document.documentElement.dataset.xweSpaceLock;
 }
 /** Active tool half-extents {rx, ry} in CSS pixels on the target canvas (exact for Stamp, Timbre, Harmonic, and Brushes) */
 toolExtentPx(rect){
  const base=Math.max(12,this.size||16);
  if(!rect||!(rect.width>0&&rect.height>0)||!this.ed.doc)return {rx:base,ry:base};
  const stereo=this.ed.doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  if(this.tool==='stamp'&&this.stamp&&this.stampPhase!=='selecting'){
   const gRef=this.geometry(rect.left+rect.width/2,rect.top+laneH/2,0,rect),pl=this.stampPlace(gRef,false);
   return {
    rx:Math.max(12,pl.ex*P().HOP/Math.max(1e-9,gRef.framesPerPx)),
    ry:Math.max(12,pl.ey*pl.uRow/Math.max(1e-9,gRef.uPerPx))
   };
  }
  if(this.tool==='timbre'){
   const src=this.timbreSource(),f=this.fv(),uPerPx=Math.max(1e-9,(f.hi-f.lo)/Math.max(1,laneH));
   const uSpan=src?Math.max(src.refY,src.prof.length-1-src.refY)*src.uRow:0;
   return {rx:base,ry:Math.max(base,uSpan/uPerPx)};
  }
  if(this.tool==='harmonic')return {rx:base,ry:Math.max(base,laneH*.55)};
  return {rx:base,ry:base};
 }
 /** True when the active tool paints/stamps footprints and supports symmetric boundary overhang editing (excludes capture/selection tools) */
 canOverhangPaint(){
  if(!this.painting())return false;
  if(this.tool==='partial'||this.tool==='donorExtract')return false;
  if(this.tool==='stamp'&&(this.stampPhase==='selecting'||!this.stamp))return false;
  if(this.tool==='timbre'&&(this.stampPhase==='selecting'||!this.timbreSource()))return false;
  return true;
 }
 /** True when (clientX, clientY) is within the overhang zone where the active tool still visually & audibly overlaps the locked lane
     — 100% symmetric across L top edge, center horizon, R bottom edge, Mono top/bottom edges, and left/right edges. */
 isInLaneOverhang(clientX,clientY,rect){
  if(!rect||!(rect.width>0&&rect.height>0)||!this.ed.doc)return false;
  const {rx,ry}=this.toolExtentPx(rect);
  if(clientX<rect.left-rx||clientX>rect.right+rx)return false;
  const stereo=this.ed.doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  if(this.laneLock!=null){
   const lane=stereo?clamp(this.laneLock,0,1):0,laneTop=rect.top+lane*laneH,laneBot=laneTop+laneH;
   return clientY>=laneTop-ry&&clientY<=laneBot+ry;
  }
  return clientY>=rect.top-ry&&clientY<=rect.bottom+ry;
 }
 /** Hold Space over a spectrum (Stereo L/R or Mono) with any paint/stamp tool to lock the active channel lane and allow
     peeking-crescent / partial-stamp editing symmetrically across ALL boundaries (top of L, horizon, bottom of R, Mono top/bottom, left/right).
     Space NEVER triggers playback — Enter handles Play / Loop. */
 handleSpaceDown(e){
  if(this._spaceHeld){e.preventDefault();return true}
  if(!this.spectral()||!this.ed.overlay||!this.painting()||!this.ed.doc?.channels?.length)return false;
  e.preventDefault();
  if(e.repeat)return true;
  const stereo=this.ed.doc.channels.length===2;
  let lane=null,inOverhangOutside=false;
  const geo=this.cachedGeo(),r=geo?.rect;
  if(this.stroke){
   lane=this.stroke.lane;
  }else if(this.hover){
   lane=stereo?this.geometry(this.hover.x,this.hover.y,null,r).lane:0;
   if(r&&r.width>0&&r.height>0)inOverhangOutside=this.hover.x<r.left||this.hover.x>r.right||this.hover.y<r.top||this.hover.y>r.bottom;
  }else if(this._lastPtr&&r&&r.width>0&&r.height>0){
   if(this.isInLaneOverhang(this._lastPtr.x,this._lastPtr.y,r)){
    this.hover={...this._lastPtr};
    lane=stereo&&((this._lastPtr.y-r.top)>=r.height/2)?1:0;
    inOverhangOutside=this._lastPtr.x<r.left||this._lastPtr.x>r.right||this._lastPtr.y<r.top||this._lastPtr.y>r.bottom;
   }
  }
  this._spaceHeld=true;
  this.laneLock=lane;
  this._spaceDownAt=performance.now();
  this._spaceUsed=true;
  if(this.ed.options.detailCanvas?.dataset?.xweWorkspaceEdge==='true')this.ed.options.detailCanvas.dataset.xweWorkspaceEdge='false';
  this.setSpaceOverhangCursor(inOverhangOutside);
  this.syncMorphStarCursor();
  this.updateCursorImmediate(geo);
  return true;
 }
 bindScratchCanvas(canvas){
  if(this._boundScratchCanvas===canvas)return;
  if(this._boundScratchCanvas){
   const old=this._boundScratchCanvas;
   old.removeEventListener('pointermove',this.onHover);
   old.removeEventListener('pointerleave',this.onLeave);
   old.removeEventListener('wheel',this.onWheel);
  }
  this._boundScratchCanvas=canvas||null;
  if(canvas){
   canvas.addEventListener('pointermove',this.onHover);
   canvas.addEventListener('pointerleave',this.onLeave);
   canvas.addEventListener('wheel',this.onWheel,{passive:false});
  }
 }
 listenKeys(on){on=!!on;if(this.keysOn===on)return;this.keysOn=on;const m=on?'addEventListener':'removeEventListener';root[m]?.('keyup',this.onKeyUp,true);root[m]?.('keydown',this.onKeyDown,true);root[m]?.('blur',this.onWindowBlur);root[m]?.('pointermove',this.onWinPtrMove,true);root[m]?.('pointerdown',this.onWinPtrDown,true);if(!on){this.arrowHold={};this._spaceHeld=false;this.laneLock=null;this._spaceUsed=false;this.setSpaceOverhangCursor(false);this._clearSpaceClickGuard?.();this.loupeStop()}}
 /* ---------- state ---------- */
 isScratch(){return this.ed.activeWorkspace==='scratch'&&!!this.ed.scratchCanvas}
 targetCanvas(){return this.isScratch()?this.ed.scratchCanvas:this.ed.options.detailCanvas}
 activeViewport(){const doc=this.ed.doc;if(!doc)return {start:0,end:1};return this.isScratch()?{start:0,end:Math.max(1,doc.frames)}:(doc.viewport||{start:0,end:Math.max(1,doc.frames)})}
 notifySurfaceRedraw(){this.ed.options.onViewChange?.();if(this.isScratch())this.ed.drawScratchpad?.()}
 /** Saves per-workspace open spectral session when switching Project ⇄ Scratchpad so neither workspace loses edits. */
 saveWorkspaceState(){
  if(this.stroke){if(this.finishStroke)this.finishStroke();else{if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()}}
  /* STAMP-PAD-01: edits still waiting on a debounce timer (partial sliders / drag, FX or donor parameters) were simply dropped here, so
     after switching back the picture and sound went back to the state before them. Commit them into the session first. */
  const s0=this.session;
  if(s0&&(this._pSliderTimer||this._pDragCommitTimer)){
   if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
   if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
   if(this.pSel.size)this.rewritePartials();
  }
  if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0;void this.flushAutoSaveDraft?.()}
  if(s0&&(this.fxTimer||this.donorTimer)){s0.paramRev=(s0.paramRev||0)+1;this.warp=null;s0.renderCache?.clear();s0.matGraph?.cache?.clear();s0.version++}
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
  if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
  if(this._progDrawTimer){root.clearTimeout(this._progDrawTimer);this._progDrawTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  this.loupeStop(.01);
  this.hover=null;this._pHover=null;this._partialDragging=false;this.capture=null;this.extractLasso=null;
  /* STAMP-PAD-01: the parked workspace keeps showing (and, for a Stamp motif, feeding the stamp) its LAST RENDERED preview. A render still
     in flight is cancelled above, so finish it now: from the Undo/Redo cache, else on the main thread (short windows only). */
  if(s0&&this.session===s0&&this.dirty&&!this.bypassPreview&&(s0.renderedVersion!==s0.version||!s0.work)){if(!this.restoreCachedRender())this.renderParkedSync(s0)}
  const snap={
   session:this.session,undoStack:this.undoStack,redoStack:this.redoStack,bypassPreview:this.bypassPreview,
   pSel:this.pSel,pEdit:this.pEdit,pLane:this.pLane,pLevel:this.pLevel,pCents:this.pCents,pSnap:this.pSnap,pDonor:this.pDonor
  };
  this.session=null;this.undoStack=[];this.redoStack=[];this.bypassPreview=false;
  this.warp=null;this.warpImg=null;this.warpPx=null;this._tracksCache=null;this._ovGeo=null;
  this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
  this.clearOverlay();
  return snap;
 }
 /** renders the open strokes of s synchronously (main thread) into its preview — used when a workspace is parked mid-render.
     Donor strokes and FX strokes whose processed window is not ready yet stay with the last finished render. */
 renderParkedSync(s){
  const core=P();if(!core||!s)return false;
  const comp=this.compositeFields(s);
  const names=Object.keys(comp);
  if(names.some(n=>n.startsWith('dn:')))return false;
  if(names.some(n=>n.startsWith('fx:')&&s.wetKey?.[n.slice(3)]!==this.fxKey(n.slice(3))))return false;
  if(s.b-s.a>PARK_SYNC_SEC*s.sr)return false;
  try{
   const an=s.analysis||core.analyze(s.excerpt,s.sr,s.a,s.b),wets={};
   for(const [t,wa] of Object.entries(s.wetAssets||{}))if(wa&&comp['fx:'+t])wets[t]=an.wets?.[t]||core.analyze({start:Math.round(wa.__specOffset||0),channels:chansOf(wa).slice(0,s.C)},s.sr,s.a,s.b);
   const defs=core.FIELD_DEFAULTS,fields={};
   const neutral=(arr,d)=>arr.every(f=>{for(let i=0;i<f.length;i++)if(f[i]!==d)return false;return true});
   for(const [name,arr] of Object.entries(comp)){if(name!=='gain'&&name!=='dy'&&name!=='dx'&&neutral(arr,defs[name]||0))continue;fields[name]=arr.map(f=>f.slice())}
   const out=core.render(an,fields,{ipdLock:s.C===2,engine:this.engine,stn:this.morphStn,formantLock:this.morphFormant,crossMode:this.morphCrossMode==='fuse'?'fuse':'penetrate',highBand:this.engine!=='painterly',wets,donors:{}});
   if(!out?.channels?.length)return false;
   this.commitRender(s,out.channels,this.stackSig(),s.version);
   return true;
  }catch(error){console.warn('[Spectral Paint] parked render failed:',error);return false}
 }
 restoreWorkspaceState(snap){
  this.warp=null;this.warpImg=null;this.warpPx=null;this._tracksCache=null;this._ovGeo=null;
  if(snap&&snap.session&&sameAudioDoc(snap.session.doc,this.ed.doc)){
   this.session=snap.session;this.session.doc=this.ed.doc;
   this.undoStack=snap.undoStack||[];this.redoStack=snap.redoStack||[];this.bypassPreview=!!snap.bypassPreview;
   this.pSel=snap.pSel instanceof Set?snap.pSel:new Set();this.pEdit=snap.pEdit||null;
   this.pLane=snap.pLane||0;this.pLevel=snap.pLevel||0;this.pCents=snap.pCents||0;this.pSnap=snap.pSnap||0;this.pDonor=snap.pDonor||0;
   this.ensureSessionLayers(this.session);
   this.refreshLayersDirtyFlag(this.session);
   this.initRunner(this.session);
   if(this.dirty&&this.needsRender())this.scheduleRender(0);
  }else{
   this.session=null;this.undoStack=[];this.redoStack=[];this.bypassPreview=false;this._layersHaveContent=false;
   this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
  }
  this.clearOverlay();
  this.sync();
  this.requestDraw();
 }
 spectral(){return root.__XenWaveUIW01?.viewMode?.()==='spectral'}
 painting(){return this.tool!=='select'&&this.tool!=='livegrid'&&this.tool!=='structure'&&this.spectral()&&!!this.ed.overlay&&!!this.ed.doc}
 hasActiveUndoStroke(){for(let i=this.undoStack.length-1;i>=0;i--){const e=this.undoStack[i];if(e?.cleared)return false;if(e?.kind==='layerOp')continue;return true}return false}
 get dirty(){return !!this.session&&(this.hasActiveUndoStroke()||!!this._layersHaveContent)}
 activeStrokeCount(){let n=0;for(let i=this.undoStack.length-1;i>=0;i--){const e=this.undoStack[i];if(e?.cleared)break;if(e?.kind==='layerOp')continue;n++}if(n===0&&this._layersHaveContent&&this.session?.layers?.length){let sum=0;for(const l of this.session.layers)sum+=l?.strokeCount||0;return Math.max(1,sum)}return n}
 canUndo(){return this.undoStack.length>0}
 hasPreview(){return !!this.session?.preview&&!!this.session?.work&&this.dirty&&!this.bypassPreview}
 previewRevision(){return this.session?.workRev||0}
 undoBytes(){let b=0;for(const e of this.undoStack)b+=e?.bytes||0;return b}
 needsRender(){
  const s=this.session;
  if(!s||!this.dirty||this.bypassPreview)return false;
  return !!(this.renderTimer||this.fxTimer||this.donorTimer||this._pSliderTimer||this._pDragCommitTimer||this.pending||this.renderQueued||!s.rendered||s.renderedVersion!==s.version||!s.work||!s.asset);
 }
 /** Guarantees that the audible preview PCM matches the currently visible live spectral edits before Play / Loop / Preview FX starts. */
 async ensureRendered(){
  const s=this.session;
  if(!s||!this.dirty||this.bypassPreview)return true;
  if(this._pSliderTimer||this._pDragCommitTimer){
   if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
   if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
   if(this.pSel.size)this.rewritePartials();
  }
  let paramDirty=false;
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0;paramDirty=true}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0;paramDirty=true}
  if(paramDirty){s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++}
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  for(let tries=0;tries<6;tries++){
   if(this.session!==s||!this.dirty||this.bypassPreview)return true;
   if(!this.needsRender())return true;
   if(this.restoreCachedRender())return true;
   const ok=await this.renderNow();
   if(this.session!==s)return false;
   if(!this.needsRender())return true;
   if(!ok&&!this.pending&&!this.renderQueued)return false;
  }
  return !this.needsRender();
 }
 /** Notifies active playback (Wave Editor Play or Forge Loop) so running audio smoothly catches up to new spectral renders or A/B toggles. */
 notifyAudioChanged(){
  const s=this.session,ed=this.ed;
  if(typeof ed?.refreshPlayingSpectralPreview==='function'){
   try{ed.refreshPlayingSpectralPreview()}catch{}
  }
  const baseAsset=s?.baseAsset||ed?.committedAsset||ed?.source?.sourceAsset||null;
  if(baseAsset&&typeof root.dispatchEvent==='function'&&typeof CustomEvent==='function'){
   try{
    root.dispatchEvent(new CustomEvent('xensonar:spectral-preview-updated',{detail:{baseAsset,asset:this.displayAsset(baseAsset)}}));
   }catch{}
  }
 }
 /** Smart stereo painting channels:
     - L+R ('all'): synchronous painting on BOTH stereo channels [0, 1].
     - Single-channel ('L' or 'R'): paints on whichever channel lane the pointer gesture actually happens in (never a dead stroke into the wrong lane!). */
 paintChans(lane){
  const C=this.session?.C??this.ed.doc?.channels?.length??1;
  if(C<2||this.ed.channel==='all')return [...Array(Math.max(1,C)).keys()];
  const ch=lane!=null?clamp(lane,0,C-1):(this.ed.channel==='R'?1:0);
  return [ch];
 }
 toggleBypass(force){
  if(!this.dirty&&force!==false)return false;
  const next=force==null?!this.bypassPreview:!!force;
  if(next===this.bypassPreview)return next;
  this.bypassPreview=next;
  this.notifySurfaceRedraw();
  this.ed.setStatus(next?'A/B Compare: hearing Original audio (open spectral strokes bypassed · click A/B or press \\ to return).':'A/B Compare: hearing open Spectral edits.');
  this.sync();this.requestDraw();
  this.notifyAudioChanged();
  return next;
 }
 fv(){return this.isScratch()?{lo:0,hi:1}:(this.ed.freqView||{lo:0,hi:1})}
 setTool(tool){
  if(!TOOLS.some(t=>t[0]===tool))return;
  this.tool=tool;
  this._ovGeo=null;
  if(tool!=='select'&&tool!=='structure'&&!this.spectral())this.ed.setViewMode('spectral');
  if(tool==='stamp'||tool==='timbre')this.loadStamps();if(tool==='stamp')this.syncStampFromPad();if(tool==='fx'||tool==='gradient')this.fillFxSelect(true);if(tool==='donor'||tool==='donorExtract'||tool==='gradient')this.loadDonorLib();if(tool==='livegrid')this.refreshGridStatus?.();if(tool==='structure')this.ed.syncStructureRibbon?.(true);
  if(tool==='donorExtract'){this.capture=null;this.extractLasso=null}
  if(tool==='donor'){
   const hasChain=this.hasActiveOfflineChain();
   if(hasChain&&!this._donorHadChain&&this.donorUseChain===false)this.donorUseChain=null;
   this._donorHadChain=hasChain;
  }
  this.ed.setStatus(tool==='select'?'Select / Mask: the purple mask and Golden Move work as usual; spectral edits stay until Apply or Clear.':tool==='livegrid'?'Live Room Grid: select any chord or song section with the purple mask (or Taktometer), choose preset & options below the wave, then Preview or Apply.':tool==='donorExtract'?'Extract Timbre: draw a freehand lasso (or Box) around any spectral detail — or click From Mask — to isolate clean timbre audio for the Donor Brush, Donor Library, or Forge Carrier.':TOOLS.find(t=>t[0]===tool)[2]+'. Paint anywhere; the sound is computed in a window of up to '+MAX_SEC+' s around the brush. Alt + wheel zooms the frequency axis.');
  this.sync();this.requestDraw();
  if(tool==='fx')this.prewarmFx();
  if(tool==='partial')this.ensurePartialsReady();
  if(tool==='donor'&&this.session&&this.worker){this.requestSkeleton(this.session);if(this.donorSlot&&!this.donorChainSig())this.sendDonorSlot(this.session,this.donorSlot)}
 }
 /* ---------- UI: tools (+ vertical zoom) in the Loop Mask header, parameters between Taktometer and editor ---------- */
 mount(){
  const ed=this.ed,canvas=ed.options.detailCanvas;if(!canvas||!ed.overlay)return;
  if(ed.keysOn&&!this.keysOn)this.listenKeys(true);
  if(ed.scratchCanvas)this.bindScratchCanvas(ed.scratchCanvas);
  if(!this.toolsEl)this.toolsEl=this.buildTools();
  if(!this.bar)this.bar=this.buildParams();
  if(!this.layersDock)this.layersDock=this.buildLayersDock?.();
  const slot=canvas.parentElement?.querySelector('[data-xwe-spectral-tools-slot]')||canvas.previousElementSibling?.querySelector?.('[data-xwe-spectral-tools-slot]');
  if(slot){if(this.toolsEl.parentElement!==slot)slot.replaceChildren(this.toolsEl)}
  else if(this.toolsEl.parentElement!==this.bar)this.bar.prepend(this.toolsEl);/* host without the slot: tools lead the parameter row */
  const host=ed.overlay.parentElement;
  if(host&&this.bar.parentElement!==host)host.insertBefore(this.bar,ed.overlay);
  if(host&&this.layersDock.parentElement!==host)host.insertBefore(this.layersDock,ed.overlay);
  if(!this._recipeLibUnsub&&MS()?.subscribe){
   this._recipeLibUnsub=MS().subscribe(ev=>{
    if(ev?.kind==='recipe'||ev?.kind==='clip')this.syncLayersUI?.();
   });
  }
  this.sync();
  void this.tryAutoRestoreClipDraft?.();
 }
 buildTools(){
  const wrap=$('div',{class:'xwe-paint-head','data-xwe-paint-tools':'true'});
  const tools=$('div',{class:'xwe-paint-tools',role:'group','aria-label':'Spectral tools'});
  for(const [id,,title] of TOOLS){
   const b=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-paint-tool':id,'aria-label':title.split(' — ')[0],title,'aria-pressed':'false',onclick:()=>this.setTool(this.tool===id&&id!=='select'?'select':id)});
   if(id==='morph')b.addEventListener('dblclick',e=>{e.preventDefault();if(this.tool!=='morph')this.setTool('morph');this.cycleMorphCursor()});
   b.innerHTML=iconFor(id);if(FORGE_ICON[id]&&root.__XenForgeToolIcons)b.dataset.xweForgeIcon='true';
   if(id==='partial'||id==='brush'||id==='stamp'||id==='structure'||id==='clone'||id==='eraser')tools.append($('span',{class:'xwe-paint-sep','aria-hidden':'true'}));
   tools.append(b);
  }
  const zoom=$('div',{class:'xwe-paint-tools xwe-paint-zoom',role:'group','aria-label':'Frequency zoom','data-xwe-freq-zoom':'true'});
  const zb=(icon,label,fn)=>{const b=$('button',{type:'button',class:'xwe-paint-tool','aria-label':label,title:label,onclick:fn});b.innerHTML=ICONS[icon];return b};
  this.zoomLabel=$('span',{class:'xwe-paint-zoom-label','aria-live':'polite'});
  this.loupeBtn=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-loupe':'true','aria-pressed':'false','aria-label':'Listening loupe',title:'Listening loupe · H — click to toggle & adjust horizontal (time) and vertical (frequency) loupe size · hover over the spectrum to hear a smooth loop under the pointer',onclick:()=>this.onLoupeBtnClick()});this.loupeBtn.innerHTML=ICONS.loupe;
  this.loupeBtn.addEventListener('contextmenu',e=>{e.preventDefault();this.toggleLoupePopover()});
  zoom.append(this.loupeBtn,zb('zoomIn','Zoom the frequency axis in (Alt + wheel over the spectrum)',()=>this.zoomFreq(1/1.6)),zb('zoomOut','Zoom the frequency axis out',()=>this.zoomFreq(1.6)),zb('zoomFull','Whole frequency range (30 Hz – 20 kHz)',()=>this.setFreqView(0,1)),this.zoomLabel);
  wrap.append(tools,zoom);return wrap;
 }
 buildParams(){
  const bar=$('div',{class:'xwe-paint-bar',role:'toolbar','aria-label':'Spectral paint','data-xwe-paint-bar':'true'});
  this.toolNameEl=$('span',{class:'xwe-paint-name'});
  const ctx=$('div',{class:'xwe-paint-context'});
  const seg=(items,key,attr,label)=>{const g=$('div',{class:'xwe-paint-seg',role:'group','aria-label':label});for(const [id,text,title] of items)g.append($('button',{type:'button',[attr]:id,title,'aria-pressed':'false',onclick:()=>{this[key]=id;this.sync()}},text));return g};
  this.brushModes=seg([['paint','Paint','Adds energy where you paint (Tone: noise … tonal)'],['boost','Boost','Raises what is already there (up to +24 dB)']],'brushMode','data-xwe-brush-mode','Brush mode');
  this.eraserModes=seg([['attenuate','Attenuate','Removes sound where you paint'],['restore','Restore','Paints the edit back to the original audio']],'eraserMode','data-xwe-eraser-mode','Eraser mode');
  this.morphModes=seg(MORPHS,'morphMode','data-xwe-morph-mode','Morph mode');
  const pushModeBtn=this.morphModes.querySelector('[data-xwe-morph-mode="push"]');
  if(pushModeBtn){pushModeBtn.dataset.xweBaseTitle='Drag: the spectrum under the brush follows the pointer in time and frequency (Shift: frequency only) · Hold Space: elastic Lift — the part under the brush is pulled out like a rubber band (its ends stay attached) and passes OVER the other lines, which stay (Alt at the start: copy)';pushModeBtn.addEventListener('dblclick',e=>{e.preventDefault();this.morphMode='push';this.morphAxis='free';this.cycleMorphCursor()})}
  const morphAxes=$('div',{class:'xwe-paint-seg xwe-morph-axes',role:'group','aria-label':'Morph direction','data-xwe-morph-axes':'true'});
  const MORPH_AXIS_ITEMS=[
   ['free','Free (pitch & time)','Free morph (default): moves both frequency and time freely in all directions',svg('<path d="M9.45 8.7L9.45 4.5Q9.23 4.18 8.1 4.95Q9.32 3 10 0.5Q10.68 3 11.9 4.95Q10.77 4.18 10.55 4.5L10.55 8.7ZM11.3 9.45L15.5 9.45Q15.82 9.23 15.05 8.1Q17 9.32 19.5 10Q17 10.68 15.05 11.9Q15.82 10.77 15.5 10.55L11.3 10.55ZM10.55 11.3L10.55 15.5Q10.77 15.82 11.9 15.05Q10.68 17 10 19.5Q9.32 17 8.1 15.05Q9.23 15.82 9.45 15.5L9.45 11.3ZM8.7 10.55L4.5 10.55Q4.18 10.77 4.95 11.9Q3 10.68 0.5 10Q3 9.32 4.95 8.1Q4.18 9.23 4.5 9.45L8.7 9.45ZM10.53 8.83L12.83 6.54Q12.88 6.22 11.8 6.08Q13.66 5.6 15.44 4.56Q14.4 6.34 13.92 8.2Q13.78 7.12 13.46 7.17L11.17 9.47ZM11.17 10.53L13.46 12.83Q13.78 12.88 13.92 11.8Q14.4 13.66 15.44 15.44Q13.66 14.4 11.8 13.92Q12.88 13.78 12.83 13.46L10.53 11.17ZM9.47 11.17L7.17 13.46Q7.12 13.78 8.2 13.92Q6.34 14.4 4.56 15.44Q5.6 13.66 6.08 11.8Q6.22 12.88 6.54 12.83L8.83 10.53ZM8.83 9.47L6.54 7.17Q6.22 7.12 6.08 8.2Q5.6 6.34 4.56 4.56Q6.34 5.6 8.2 6.08Q7.12 6.22 7.17 6.54L9.47 8.83ZM10 7.8L12.2 10L10 12.2L7.8 10Z" fill="currentColor"/>',22)],
   ['vert','Vertical only (pitch)','Vertical only: moves pitch / frequency up and down while keeping timing locked',svg('<path d="M10 1.6V18.4M6.1 5.6L10 1.6L13.9 5.6M6.1 14.4L10 18.4L13.9 14.4" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>',20)],
   ['horiz','Horizontal only (time)','Horizontal only: shifts / stretches timing left and right while keeping pitch locked',svg('<path d="M1.6 10H18.4M5.6 6.1L1.6 10L5.6 13.9M14.4 6.1L18.4 10L14.4 13.9" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>',20)],
  ];
  for(const [id,aria,title,ic] of MORPH_AXIS_ITEMS){
   const b=$('button',{type:'button','data-xwe-morph-axis':id,'aria-label':aria,title,'aria-pressed':'false',onclick:()=>{this.morphAxis=id;this.sync()}});
   if(id==='free'){b.dataset.xweBaseTitle=title;b.addEventListener('dblclick',e=>{e.preventDefault();this.morphAxis='free';this.cycleMorphCursor()})}
   b.innerHTML=ic;morphAxes.append(b);
  }
  this.morphAxes=morphAxes;
  const reRenderOpt=()=>{this.sync();if(this.session&&this.dirty)this.scheduleRender(0)};
  this.morphCrossSeg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Space cross mode','data-xwe-morph-cross-group':'true'});
  for(const [id,text,title] of [
   ['penetrate','Space: Pass','Space-Hold Cross: Pass — lifted layers glide freely over & through each other (up to 4 independent crossing layers)'],
   ['pin','Space: Pin','Space-Hold Cross: Pin — hold Space and paint protected anchor zones that resist morph warps (Alt: erase pin)'],
   ['fuse','Space: Fuse','Space-Hold Cross: Fuse — crossing layers exchange spectral formants right where they intersect']
  ])this.morphCrossSeg.append($('button',{type:'button','data-xwe-morph-cross':id,title,'aria-pressed':'false',onclick:()=>{this.morphCrossMode=id;reRenderOpt()}},text));
  this.starSpaceSeg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Star Space mode','data-xwe-star-space-group':'true'});
  for(const [id,text,title] of [
   ['xsplit','Star+Space: X-Split','Chaos-Stern + Space: splits at the click pitch into two independent layers (highs & lows) that can cross straight through each other'],
   ['band','Star+Space: Band','Chaos-Stern + Space: lifts only the frequency band under the brush onto a floating layer while the rest stays untouched']
  ])this.starSpaceSeg.append($('button',{type:'button','data-xwe-star-space':id,title,'aria-pressed':'false',onclick:()=>{this.starSpaceMode=id;this.sync()}},text));
  this.morphQualSeg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Morph quality options','data-xwe-morph-qual-group':'true'});
  this.morphFormantBtn=$('button',{type:'button','data-xwe-morph-formant':'true',title:'Formant Lock: preserve vocal / instrument body formants when morphing pitch vertically','aria-pressed':'false',onclick:()=>{this.morphFormant=!this.morphFormant;reRenderOpt()}},'Formant');
  this.morphStnBtn=$('button',{type:'button','data-xwe-morph-stn':'true',title:'STN Hybrid (Tonal / Noise / Transient): eliminates metallic vocoder ringing on cymbals, breath & reverb during time-stretching','aria-pressed':'true',onclick:()=>{this.morphStn=!this.morphStn;reRenderOpt()}},'STN');
  this.morphQualSeg.append(this.morphFormantBtn,this.morphStnBtn);
  this.phaseModes=seg([['whisper','Whisper','Scatters the phase every frame: the same colour without a steady pitch'],['robot','Robot','Pulls the phase straight every frame: a buzzing, metallic voice at the hop rate']],'phaseMode','data-xwe-phase-mode','Phase mode');
  this.cloneModes=seg([['clone','Clone','Clone: Alt-click a source, then paint — the content of the source appears under the brush · Right-click: clear the source (and its offset)'],['heal','Heal','Heal: fills the brush with what is right next to it in time (left of the brush; Alt: right) — for clicks, coughs and stray tones']],'cloneMode','data-xwe-clone-mode','Clone mode');
  /* CLONE-02 options (shown with Clone) */
  this.cloneShapeSeg=seg([['brush','Brush','Brush: Alt-click a source point, then paint with the brush'],['lasso','Lasso','Lasso: trace around the structure to copy (Alt-drag: a new lasso), then click where the copy should go — it lands in exactly that shape (hold and drag to place it) · Hardness = soft edge · Right-click: clear']],'cloneShape','data-xwe-clone-shape','Clone source shape');
  this.cloneAlignSeg=seg([['aligned','Aligned','Aligned: the offset between source and brush is set by the first stroke and kept for every further stroke (continue a copy across several strokes) · Right-click clears it'],
   ['stroke','Per stroke','Per stroke: every new stroke starts reading at the source point again (the offset is set anew at each stroke start)'],
   ['pinned','Pinned','Pinned: the brush always copies the spot around the source point, wherever you paint — repeat one sound moment along a stroke']],'cloneAlign','data-xwe-clone-align','Clone alignment');
  this.cloneAxisSeg=seg([['free','Free','Free: the copy is shifted in time and frequency'],['time','Time','Time only: copy from another moment at the SAME pitch (vertical offset ignored)'],['pitch','Pitch','Pitch only: copy from the SAME moment at another pitch (doubling, octaves; horizontal offset ignored)']],'cloneAxis','data-xwe-clone-axis','Clone axis');
  this.cloneBlendSeg=seg([['warp','Warp','Warp (the original clone): the cells under the brush read the source through the warp field — at a soft brush edge the reading point slides between brush and source, so the copy bulges and bends in softly · works for Heal and the Lasso too'],['replace','Replace','Replace: the copy crossfades in and the original under the brush fades out (soft brush edges blend cleanly)'],['layer','Layer','Layer: the copy is ADDED on top, the original stays (doubling, thickening) · Intensity = level of the copy']],'cloneMix','data-xwe-clone-blend','Clone mix');
  this.cloneSnapBtn=$('button',{type:'button','data-xwe-clone-snap':'true',title:'Semitones: the pitch offset snaps to whole semitones (octave = 12) — a clean musical transposition','aria-pressed':'false',onclick:()=>{this.cloneSnap=!this.cloneSnap;this.sync()}},'♪ Semitones');
  this.vowelSeg=seg(Object.keys(VOWELS).map(v=>[v,v,'Vowel '+v+': formants '+VOWELS[v].map(f=>f[0]).join(' / ')+' Hz']),'vowel','data-xwe-vowel','Vowel');
  this.stampGroup=this.buildStampGroup();
  this.gradSelect=$('select',{class:'xwe-paint-select','data-xwe-grad-tool':'true',title:'Which effect the gradient lays down (with that tool\'s current settings)'});
  for(const [v,l] of [['fx','FX Brush'],['donor','Donor'],['brush','Brush'],['eraser','Eraser'],['dodge','Dodge / Burn'],['blur','Blur / Sharpen'],['smear','Delay Smear'],['phase','Phase'],['width','Width'],['freeze','Freeze'],['threshold','Threshold'],['formant','Vowel']])this.gradSelect.append($('option',{value:v},l));
  this.gradSelect.addEventListener('change',()=>{this.gradTool=this.gradSelect.value;this.gradSelect.blur();if(this.gradTool==='fx')this.fillFxSelect();if(this.gradTool==='donor')this.loadDonorLib();this.sync()});
  this.tipGroup=this.buildTipGroup();this.partialGroup=this.buildPartialGroup();this.liveGridGroup=this.buildLiveGridGroup();this.structureGroup=this.ed.buildStructureRibbon?.()||$('div',{class:'xwe-paint-structure','data-xwe-structure-group':'true'});this.fxGroup=this.buildFxGroup();this.extractGroup=this.buildExtractGroup();this.donorGroup=this.buildDonorGroup();this.rhythmGroup=this.buildRhythmGroup();
  this.cloneSnapBtn.classList.add('xwe-paint-seg');
  ctx.append(this.cloneModes,this.cloneShapeSeg,this.cloneAlignSeg,this.cloneAxisSeg,this.cloneBlendSeg,this.cloneSnapBtn,this.gradSelect,this.extractGroup,this.donorGroup,this.fxGroup,this.partialGroup,this.liveGridGroup,this.structureGroup,this.brushModes,this.eraserModes,this.morphModes,this.morphAxes,this.morphCrossSeg,this.starSpaceSeg,this.morphQualSeg,this.phaseModes,this.vowelSeg,this.stampGroup);
  const cursorOnlyParams=new Set(['size','hardness','roundness','angle','flow']);
  const slider=(label,key,min,max,scale,fmt,title)=>{const wrap=$('label',{class:'xwe-paint-slider',title,'data-xwe-paint-slider':key}),input=$('input',{type:'range',min,max,step:1,'data-xwe-paint-param':key}),out=$('span',{class:'xwe-paint-value'});
   input.value=String(Math.round(this[key]*scale));out.textContent=fmt(this[key]);
   input.addEventListener('input',()=>{this[key]=Number(input.value)/scale;out.textContent=fmt(this[key]);if(key==='roundness')this.syncSliderStates();this.savePrefs();if(cursorOnlyParams.has(key)&&!this.stroke&&this.usesFastSprite()){if(this.hover)this.updateCursorImmediate(null,true)}else this.requestDraw()});
   wrap.append($('span',{class:'xwe-paint-label'},label),input,out);return wrap};
  const pct=v=>Math.round(v*100)+' %';
  const params=$('div',{class:'xwe-paint-params'});
  this.sliders={
   size:slider('Size','size',4,160,1,v=>v+' px','Brush radius on screen · [ and ]'),
   intensity:slider('Int','intensity',5,100,100,pct,'Intensity: energy level (up to a −18 dBFS sine), boost up to +24 dB, cut / restore strength, morph follow and speed'),
   soft:slider('Soft','stampSoft',0,100,100,pct,'Soft edges (feather) for Stamp and Cut-out: 0 % = hard rectangle, higher = smooth fade on all four edges to avoid hard seams'),
   hardness:slider('Hard','hardness',0,100,100,pct,'Hardness of the brush edge'),
   tone:slider('Tone','tone',0,100,100,v=>v<.15?'noise':v>.85?'tonal':pct(v),'Tone of the painted energy: 0 = noise (random phase), 100 = tonal (steady sines at the painted pitch)'),
   partials:slider('Partials','partials',1,24,1,v=>String(v),'Number of partials (fundamental + overtones) of the Harmonic brush'),
   rolloff:slider('Roll-off','rolloff',0,100,100,pct,'How fast the overtones get quieter (0 = all equal, 100 = steep)'),
   density:slider('Density','density',0,100,100,pct,'Grains per spray burst'),
   roundness:slider('Round','roundness',10,100,100,pct,'Roundness of the tip: 100 % = round, lower = a flat (elliptic) tip'),
   angle:slider('Angle','angle',-90,90,1,v=>Math.round(v)+'°','Angle of a flat tip on the screen (0° = flat along time, 90° = upright along frequency) — a tilted tip follows a glide'),
   flow:slider('Flow','flow',5,100,100,v=>v>=1?'coat':pct(v),'Flow: 100 % = one even coat per stroke · lower = airbrush, the strength builds up as you paint over the same place or hold still (up to Int)')};
  params.append(this.tipGroup,...Object.values(this.sliders),this.rhythmGroup);
  /* two engines for the SAME strokes: switching re-renders at once, so the sound can be compared directly */
  const engine=$('div',{class:'xwe-paint-seg xwe-paint-engines',role:'group','aria-label':'Resynthesis engine'});
  for(const [id,label,title] of ENGINES)engine.append($('button',{type:'button','data-xwe-paint-engine':id,title,'aria-pressed':'false',onclick:()=>this.setEngine(id)},label));
  this.engineSeg=engine;
  this.info=$('span',{class:'xwe-paint-info','aria-live':'polite'});
  const act=$('div',{class:'xwe-paint-actions'});
  this.paintActions=act;
  this.layersBtn=$('button',{type:'button',class:'xwe-paint-layers-btn','data-xwe-layers-toggle':'true','aria-pressed':'false',title:'Non-destructive Spectral Layers: mute, solo, mix opacity (0–100%), reorder, merge, or offset independent spectral edit layers · Shift+L',onclick:()=>this.toggleLayersDock?.()},'Layers (1)');
  this.reopenLayersBtn=$('button',{type:'button',class:'xwe-paint-reopen-btn','data-xwe-layers-reopen':'true',hidden:'hidden',title:'Restore the non-destructive Spectral Layer stack from before the last Apply Spectral so you can keep tweaking every layer live',onclick:()=>this.reopenAppliedLayers()},'Reopen Layers');
  this.abBtn=$('button',{type:'button',class:'xwe-paint-ab','data-xwe-paint-ab':'true','aria-pressed':'false',title:'A/B compare: toggle between your open spectral edits and the untouched original audio (key: \\)',onclick:()=>this.toggleBypass()},'A/B');
  this.undoBtn=$('button',{type:'button',title:'Undo last spectral stroke or layer action · Ctrl+Z','aria-label':'Undo stroke',onclick:()=>this.undo()},'↶');
  this.redoBtn=$('button',{type:'button',title:'Redo spectral stroke or layer action · Ctrl+Shift+Z','aria-label':'Redo stroke',onclick:()=>this.redo()},'↷');
  this.clearBtn=$('button',{type:'button',title:'Clear active spectral layer (reversible with Undo / Ctrl+Z)','onclick':()=>this.clear()},'Clear');
  this.applyBtn=$('button',{type:'button',class:'xwe-paint-apply',title:'Bake all visible spectral layers into the audio in one clean STFT pass (1 undo step — keeps a non-destructive Reopen Layers backup and preserves Offline Effect Chain)','data-xwe-paint-apply':'true',onclick:()=>this.apply()},'Apply Spectral');
  act.append(this.layersBtn,this.reopenLayersBtn,this.abBtn,this.undoBtn,this.redoBtn,this.clearBtn,this.applyBtn);
  bar.append(this.toolNameEl,ctx,params,engine,this.info,act);return bar;
 }
 /** KEY-GRID-01/02/03: Live Room Harmony Grid controls directly under the Wave inside the Spectral Paint bar */
 buildLiveGridGroup(){
  const ed=this.ed;
  const g=$('div',{class:'xwe-paint-livegrid','data-xwe-live-grid-group':'true'});
  const liveGridOpts=()=>{
   const v=this.gridVoicing?.value||'keep';
   const fm=this.gridFormant?.value||'auto';
   return {
    mapMode:this.gridMapMode?.value||'snap',
    spread:v==='spread1'?1:v==='spread2'?2:v==='tight1'?-1:v==='tetradSpread'?1:0,
    addVoice:v==='tetrad'||v==='tetradSpread',
    rootSource:this.gridRootSource?.value||'song',
    contour:this.gridContour?.value||'natural',
    material:this.gridMaterial?.value||'full',
    xenTimbre:Number(this.gridXenTimbre?.value||0),
    formantLock:fm==='on'?true:fm==='off'?false:undefined,
   };
  };
  this.gridStatusBadge=$('button',{type:'button',class:'xwe-harmony-status xwe-livegrid-wb-btn','data-xwe-live-grid-status':'true','data-xwe-live-grid-open-wb':'true',title:'Active Live Room grid (tuning, mode, open steps & root) — click to open the Grid Workbench'});
  const refreshGridStatus=()=>{
   const snap=root.__XenLiveGrid?.snapshot?.();
   if(!this.gridStatusBadge)return;
   if(!snap){
    this.gridStatusBadge.textContent='🪜 Open Grid Workbench';
    this.gridStatusBadge.dataset.ready='false';
    return;
   }
   const signature=[snap.rootHz,snap.period,snap.tuning,snap.mode,snap.allowed.join(',')].join('|');
   if(this.gridSignature&&signature!==this.gridSignature){this.stopGridPreview();this.gridMapView?.update(null)}
   this.gridSignature=signature;
   const hz=snap.rootHz>0?` · ${Math.round(snap.rootHz)} Hz`:'';
   this.gridStatusBadge.textContent=`🪜 ${snap.tuningLabel} · ${snap.modeLabel} (${snap.allowed.length}/${snap.steps.length})${hz}`;
   this.gridStatusBadge.dataset.ready=String(snap.allowed.length>0);
  };
  this.refreshGridStatus=refreshGridStatus;
  ed.gridStatusBadge=this.gridStatusBadge;
  ed.refreshGridStatus=refreshGridStatus;
  this.gridStatusBadge.addEventListener('click',()=>{
   if(typeof root.__XenOpenGridWorkbench==='function')root.__XenOpenGridWorkbench();
   else root.dispatchEvent?.(new CustomEvent('xensonar:open-grid-workbench'));
   refreshGridStatus();
  });
  g.addEventListener('pointerenter',refreshGridStatus);
  this._gridUnsubs=this._gridUnsubs||[];
  const unsubLive=root.__XenLiveGrid?.subscribe?.(refreshGridStatus);
  if(typeof unsubLive==='function')this._gridUnsubs.push(unsubLive);
  if(typeof root.addEventListener==='function'){
   root.addEventListener('xensonar:grid-modes-changed',refreshGridStatus);
   root.addEventListener('xensonar:grid-tuning-library-updated',refreshGridStatus);
   this._gridUnsubs.push(()=>{
    root.removeEventListener('xensonar:grid-modes-changed',refreshGridStatus);
    root.removeEventListener('xensonar:grid-tuning-library-updated',refreshGridStatus);
   });
  }
  const presetsRow=$('div',{class:'xwe-paint-seg xwe-livegrid-presets',role:'group','aria-label':'Harmony presets'});
  const PRESETS=[
   ['tune','Tune','Snap each voice cleanly to the nearest open Live Room grid step (keeps original chord voicing)','snap','keep',0],
   ['mode','Mode Shift','Map detected source scale degrees order-preservingly onto the Live Room mode (e.g. Phrygian → Lydian, Minor → Major)','degree','keep',0],
   ['morph','Period Morph','Auto-morph detected source period & scale onto the Live Room tuning period (e.g. 12-EDO ↔ Bohlen-Pierce 1902 ct, 7-EDO, 19-EDO)','morph','keep',0],
   ['lattice','Lattice','Polyphony-agnostic spectral lattice warp: bends all tonal partials onto the Live Room tuning lattice (ideal for dense mixes & xenharmonic worlds)','lattice','keep',0],
   ['xentimbre','Xen Timbre','Maps notes onto the Live Room mode AND bends upper harmonics (Sethares overtone morph) into the target tuning lattice','degree','keep',1],
   ['open','Open Chord','Anchor the bass voice and spread upper chord voices upward across open Live Room grid steps','snap','spread1',0],
   ['tetrad','+ Tetrad','Transform triads into 4-voice chords by synthesizing a missing color tone (7th/6th/9th) from the recording\'s own harmonic stems','snap','tetrad',0],
  ];
  const presetBtns=[];
  const syncHarmonyPresets=()=>{
   const m=this.gridMapMode?.value||'snap',v=this.gridVoicing?.value||'keep',xt=Number(this.gridXenTimbre?.value||0);
   for(const [btn,pm,pv,px] of presetBtns)btn.setAttribute('aria-pressed',String(m===pm&&v===pv&&Math.abs(xt-px)<.05));
  };
  for(const [id,lbl,tip,pm,pv,px] of PRESETS){
   const b=$('button',{type:'button','data-xwe-live-grid-preset':id,'aria-pressed':'false',title:tip,onclick:()=>{
    if(this.gridMapMode)this.gridMapMode.value=pm;
    if(this.gridVoicing)this.gridVoicing.value=pv;
    if(this.gridXenTimbre)this.gridXenTimbre.value=String(px);
    if(this.gridStrength)this.gridStrength.value='100';
    this.stopGridPreview();this.gridMapView?.update(null);syncHarmonyPresets();refreshGridStatus();
   }},lbl);
   presetBtns.push([b,pm,pv,px]);presetsRow.append(b);
  }
  this.gridStrength=$('select',{class:'xwe-paint-select','data-xwe-live-grid-strength':'true',title:'How far the notes move onto the grid (100 % = exact)'});
  for(const v of [100,75,50,25])this.gridStrength.append($('option',{value:String(v)},v+' %'));
  this.gridMapMode=$('select',{class:'xwe-paint-select','data-xwe-live-grid-map':'true',title:'Nearest step: snaps each voice to the closest open step. Mode map: maps detected source scale degrees onto the Live Room mode. Period morph: stretches/compresses detected source period onto the target tuning period (e.g. 12-EDO ↔ Bohlen-Pierce). Spectral lattice: warps all tonal spectral peaks directly onto the Live Room lattice (no 6-voice ceiling).'});
  for(const [val,lbl] of [['snap','Nearest step'],['degree','Mode map (Scale → Scale)'],['morph','Period morph (Auto → Target)'],['lattice','Spectral lattice (Full mix)']])this.gridMapMode.append($('option',{value:val},lbl));
  this.gridVoicing=$('select',{class:'xwe-paint-select','data-xwe-live-grid-voicing':'true',title:'Voicing: keep chord spacing, spread upper chord voices across open grid steps, or synthesize a missing 4th chord voice (Triad → Tetrad) from the recording\'s own harmonic stems.'});
  for(const [val,lbl] of [['keep','Keep voicing'],['spread1','Spread +1 step'],['spread2','Spread +2 steps'],['tight1','Tighten −1 step'],['tetrad','+ 4th voice (Tetrad)'],['tetradSpread','+ 4th & Spread']])this.gridVoicing.append($('option',{value:val},lbl));
  this.gridRootSource=$('select',{class:'xwe-paint-select','data-xwe-live-grid-root':'true',title:'Song root: analysed automatically from the selection. Live Room root: anchors directly to the Live Room\'s root frequency.'});
  for(const [val,lbl] of [['song','Song root'],['live','Live Room root']])this.gridRootSource.append($('option',{value:val},lbl));
  const choice=(key,title,values)=>{
   const el=$('select',{class:'xwe-paint-select',['data-xwe-live-grid-'+key]:'true',title});
   for(const [id,label] of values)el.append($('option',{value:id},label));
   return el;
  };
  this.gridContour=choice('contour','Natural moves the note centre and keeps bends. Steady corrects slow drift while retaining vibrato. Locked also corrects fast pitch changes within a note.',[
   ['natural','Natural'],['steady','Steady'],['locked','Locked']
  ]);
  this.gridMaterial=choice('material','Full shifts the complete sound. Mix uses HPSS to separate sustained partials from percussive attacks and noise. Voice keeps the spectral envelope in place.',[
   ['full','Full sound'],['mix','Mix · protect hits'],['voice','Voice · keep formants']
  ]);
  this.gridXenTimbre=choice('xentimbre','Sethares Xen-Timbre: bends upper harmonics (2×, 3×, 4×…) of each voice onto the Live Room target tuning lattice for consonant xenharmonic timbre.',[
   ['0','Natural (Harmonic)'],['0.5','Hybrid (50 % Xen)'],['1','Xen-Grid (100 %)']
  ]);
  this.gridFormant=choice('formant','Formant envelope preservation. Auto follows Sound (on for Voice). Keep formants locks vocal/instrument formants even in Mix · protect hits mode.',[
   ['auto','Auto'],['on','Keep formants'],['off','Off']
  ]);
  for(const sel of [this.gridStrength,this.gridMapMode,this.gridVoicing,this.gridRootSource,this.gridContour,this.gridMaterial,this.gridXenTimbre,this.gridFormant]){
   sel.addEventListener('change',()=>{this.stopGridPreview();this.gridMapView?.update(null);syncHarmonyPresets()});
  }
  ed.gridStrength=this.gridStrength;ed.gridMapMode=this.gridMapMode;ed.gridVoicing=this.gridVoicing;ed.gridRootSource=this.gridRootSource;ed.gridXenTimbre=this.gridXenTimbre;ed.gridFormant=this.gridFormant;
  const field=(lbl,el)=>{const w=$('label',{class:'xwe-livegrid-field'});w.append($('span',{class:'xwe-paint-label'},lbl),el);return w};
  this.gridPreviewBtn=$('button',{type:'button',class:'xwe-grid-preview-btn','data-xwe-live-grid-preview':'true','aria-pressed':'false',title:'Non-destructive audition of the Live Room Grid harmony transform on the purple selection (does not modify audio; Apply immediately reuses this render)',onclick:()=>this.previewLiveGrid(this.gridApplyElement,Number(this.gridStrength?.value||100)/100,liveGridOpts())},'▶ Preview');
  this.gridCompareBtn=$('button',{type:'button','data-xwe-grid-compare':'true','aria-pressed':'false',title:'Switch between original and retuned sound at the same playback position',onclick:()=>{
   const node=this.gridPreviewNode;
   if(!node?.compareGrid)return;
   node.compareGrid(!node.originalActive);this.syncGridPreviewUI();
  }},'Original');
  this.gridCompareBtn.disabled=true;this.gridMapView=this.buildGridMap();
  this.gridApplyBtn=$('button',{type:'button',class:'xwe-paint-apply xwe-livegrid-apply','data-xwe-live-grid':'true',title:'Retunes and re-harmonizes the purple selection (short notes, chords or a whole file) onto the Live Room grid: tuning, mode and mute pattern. Supports Nearest Step, Mode Map, Period Morph (12-EDO ↔ Bohlen-Pierce/xenharmonic), Spectral Lattice Warp, Sethares Xen-Timbre overtone morph, Voicing Spread, and Triad → Tetrad. One undoable edit.',onclick:()=>this.applyLiveGrid(this.gridApplyElement,Number(this.gridStrength?.value||100)/100,liveGridOpts())});
  this.gridApplyBtn.append($('span',{class:'xwe-chromatic-label'},'Apply Live Room Grid'));
  this.gridApplyElement=$('span',{class:'xwe-livegrid-result xwe-hidden','data-xwe-live-grid-result':'true','aria-live':'polite'});
  ed.gridPreviewButton=this.gridPreviewBtn;ed.gridApplyButton=this.gridApplyBtn;ed.gridApplyElement=this.gridApplyElement;
  g.append(this.gridStatusBadge,presetsRow,field('Strength',this.gridStrength),field('Mapping',this.gridMapMode),field('Overtones',this.gridXenTimbre),field('Voicing',this.gridVoicing),field('Root',this.gridRootSource),field('Pitch motion',this.gridContour),field('Sound',this.gridMaterial),field('Formants',this.gridFormant),this.gridPreviewBtn,this.gridCompareBtn,this.gridApplyBtn,this.gridApplyElement,this.gridMapView);
  syncHarmonyPresets();refreshGridStatus();
  return g;
 }
 /* ---------- stamp library (Spectral Forge presets + Atlas 2026 + own captures) ---------- */
 /** tip profile chooser (mini curves) + editable curve */
 buildTipGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-tipgroup',role:'group','aria-label':'Brush tip profile','data-xwe-tip-group':'true'});
  const icon=fn=>{let d='';for(let i=0;i<=24;i++){const x=i/24*2-1,w=fn(Math.abs(x));d+=(i?'L':'M')+(2+i*.75).toFixed(2)+' '+(15-12*w).toFixed(2)}return `<svg aria-hidden="true" viewBox="0 0 22 17" width="22" height="17" fill="none"><path d="M1 15.5h20" stroke="currentColor" stroke-width=".8" opacity=".35"/><path d="${d}" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`};
  this.tipIcon=icon;
  for(const [id,label,fn,title] of PROFILES){const b=$('button',{type:'button',class:'xwe-tip-btn','data-xwe-tip':id,title:label+' · '+title,'aria-label':label,'aria-pressed':'false',onclick:()=>{this.profile=id;this.sync()}});
   b.innerHTML=icon(fn||(t=>{const c=this.curve,x=t*(c.length-1),i=Math.min(c.length-2,Math.floor(x)),f=x-i;return c[i]*(1-f)+c[i+1]*f}));g.append(b)}
  /* the custom curve: six points, centre left → rim right, dragged up / down */
  const cv=this.curveCanvas=$('canvas',{class:'xwe-tip-curve',width:132,height:40,'data-xwe-tip-curve':'true',title:'Your brush curve: drag the points (left = centre of the tip, right = rim)'});
  const pick=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=1-(e.clientY-r.top)/r.height,i=clamp(Math.round(x*(this.curve.length-1)),0,this.curve.length-1);this.curve[i]=clamp((y-.08)/.84,0,1);this.drawCurve();this.refreshCustomIcon();this.requestDraw()};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();cv.setPointerCapture?.(e.pointerId);pick(e);const mv=ev=>pick(ev),up=()=>{cv.removeEventListener('pointermove',mv);cv.removeEventListener('pointerup',up)};cv.addEventListener('pointermove',mv);cv.addEventListener('pointerup',up)});
  g.append(cv);return g;
 }
 refreshCustomIcon(){const b=this.tipGroup?.querySelector('[data-xwe-tip="custom"]');if(b)b.innerHTML=this.tipIcon(t=>{const c=this.curve,x=t*(c.length-1),i=Math.min(c.length-2,Math.floor(x)),f=x-i;return c[i]*(1-f)+c[i+1]*f})}
 drawCurve(){
  const cv=this.curveCanvas;if(!cv)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height,c=this.curve,X=i=>6+i/(c.length-1)*(W-12),Y=v=>H-4-v*(H-8);
  g.clearRect(0,0,W,H);g.fillStyle='#0a1222';g.fillRect(0,0,W,H);g.strokeStyle='rgba(103,232,249,.25)';g.beginPath();g.moveTo(0,Y(0)+.5);g.lineTo(W,Y(0)+.5);g.stroke();
  g.strokeStyle='#67e8f9';g.lineWidth=1.6;g.beginPath();c.forEach((v,i)=>i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v)));g.stroke();
  g.fillStyle='#ecfeff';c.forEach((v,i)=>{g.beginPath();g.arc(X(i),Y(v),3.2,0,TAU);g.fill()});
 }
 /* ---------- FX brush (X): an effect of the offline chain, painted ---------- */
 fxRegistry(){const r=root.__XenWaveDSPW01?.getRegistry?.()||root.__XenWaveDSPW01?.registry||{};return r}
 fxDef(type){return this.fxRegistry()[type]||null}
 /** the main parameters of an effect: up to three, without wet mix and output level (the brush is the mix) */
 fxMainParams(type){const d=this.fxDef(type);if(!d?.params)return [];return Object.entries(d.params).filter(([k,m])=>typeof m==='object'&&k!=='wet'&&k!=='outputDb'&&m.type!=='hidden').slice(0,3)}
 fxValues(type){const d=this.fxDef(type),v=this.fxParams[type]||(this.fxParams[type]={});if(d?.params)for(const [k,m] of Object.entries(d.params))if(typeof m==='object'&&!(k in v))v[k]=m.default??0;if(d?.params?.wet)v.wet=1;return v}
 buildFxGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-fxgroup',role:'group','aria-label':'FX brush','data-xwe-fx-group':'true'});
  this.fxSelect=$('select',{class:'xwe-paint-select','data-xwe-fx-type':'true',title:'Effect or full Offline Effect Chain that the brush paints'});
  this.fxSelect.addEventListener('change',()=>{this.fxType=this.fxSelect.value;this.fxUserPickedQuick=!this.isChainFx(this.fxType);this.fxSelect.blur();this.buildFxParams();this.sync();this.prewarmFx()});
  this.fxParamsEl=$('span',{class:'xwe-paint-fxparams'});
  g.append(this.fxSelect,this.fxParamsEl);return g;
 }
 isChainFx(type){return type==='__chain__'||type==='__stage__'}
 fxStageLabel(node){
  if(!node)return '';
  if(node.type==='liveRoomEQ')return 'Live-Room EQ · Offline';
  if(node.type==='vstPlugin')return node.pluginName?(node.pluginName+(node.pluginFormat?' · '+node.pluginFormat:'')):'VST3 / LV2 / AU Plug-in';
  const def=this.fxDef(node.type);
  return def?.label||FX_BRUSHES.find(f=>f[0]===node.type)?.[1]||node.type;
 }
 chainDspNodes(type,excerptStart,len){
  const ed=this.ed,nodes=ed?.nodes||[];if(!nodes.length)return [];
  const rawList=type==='__stage__'?(ed.currentNode()?[{...ed.currentNode(),enabled:true,bypass:false}]:[{...nodes[nodes.length-1],enabled:true,bypass:false}]):nodes;
  const expanded=typeof ed.offlineDSPNodes==='function'?ed.offlineDSPNodes(rawList):rawList.filter(n=>n&&n.enabled!==false);
  return expanded.filter(n=>n&&n.enabled!==false&&n.bypass!==true).map(n=>{
   const auto={};
   for(const [k,lane] of Object.entries(n.automation||{})){
    if(!Array.isArray(lane?.points))continue;
    auto[k]={...lane,points:lane.points.map(q=>({...q,frame:clamp(Math.round(q.frame-excerptStart),0,Math.max(0,len-1))}))};
   }
   return {...JSON.parse(JSON.stringify(n)),id:'spfx-'+(n.id||n.type),enabled:true,targetRange:{start:0,end:len},channels:'all',automation:auto};
  });
 }
 chainSignature(type){
  const ed=this.ed,nodes=ed?.nodes||[];
  const rawList=type==='__stage__'?(ed?.currentNode()?[ed.currentNode()]:nodes.slice(-1)):nodes;
  const eqBridge=root.__XenWaveOfflineEQ;
  return JSON.stringify({bp:!!ed?.bypass,n:rawList.map(n=>({
   id:n.id,type:n.type,en:n.enabled!==false,bp:n.bypass===true,p:n.params||{},a:n.automation||{},
   eq:n.type==='liveRoomEQ'&&eqBridge?eqBridge.get(n.eqSourceKey):null,
   vst:n.type==='vstPlugin'?{pid:n.pluginId||'',rev:n.vstStateRev||0,len:n.vstStateB64?n.vstStateB64.length:0}:null
  }))});
 }
 hasActiveOfflineChain(){
  const ed=this.ed;if(!ed||ed.bypass)return false;
  return (ed.nodes||[]).some(n=>n&&n.enabled!==false&&n.bypass!==true);
 }
 donorChainSig(){
  return this.donorUseChain===true&&this.hasActiveOfflineChain()?this.chainSignature('__chain__'):'';
 }
 fillFxSelect(autoPreferChain=false){
  const sel=this.fxSelect;if(!sel)return;const reg=this.fxRegistry(),ed=this.ed,nodes=ed?.nodes||[];
  const enabledCount=nodes.filter(n=>n.enabled!==false).length,curNode=ed?.currentNode?.()||nodes[nodes.length-1]||null;
  const sig=nodes.map(n=>n.id+':'+n.type+':'+(n.enabled!==false?1:0)).join('|')+'#'+(curNode?.id||'')+'#'+Object.keys(reg).length;
  if(autoPreferChain&&nodes.length&&!this.fxUserPickedQuick&&!this.isChainFx(this.fxType))this.fxType='__chain__';
  if(!nodes.length&&this.isChainFx(this.fxType))this.fxType='overdrive';
  if(sel.dataset.sig!==sig){
   sel.dataset.sig=sig;
   sel.replaceChildren();
   if(nodes.length){
    const og=$('optgroup',{label:'Offline Effect Chain'});
    og.append($('option',{value:'__chain__'},`Active Chain (${enabledCount}/${nodes.length} stage${nodes.length===1?'':'s'})`));
    if(curNode)og.append($('option',{value:'__stage__'},`Selected Stage: ${this.fxStageLabel(curNode)}`));
    sel.append(og);
   }
   const qg=$('optgroup',{label:'Quick FX'});
   for(const [type,label] of FX_BRUSHES)if(reg[type]&&reg[type].available!==false)qg.append($('option',{value:type},label));
   if(qg.children.length)sel.append(qg);
  }
  const hasVal=[...sel.options].some(o=>o.value===this.fxType);
  if(!hasVal&&sel.options.length)this.fxType=sel.options[0].value;
  sel.value=this.fxType;
  this.buildFxParams();
 }
 onChainChanged(){
  const nodes=this.ed?.nodes||[];
  if(nodes.length&&!this.fxUserPickedQuick&&(this.tool==='fx'||this.gradTool==='fx'))this.fxType='__chain__';
  if(!nodes.length&&this.isChainFx(this.fxType))this.fxType='overdrive';
  this.fillFxSelect(false);
  const s=this.session;
  if(s){
   const painted=[];
   for(const slot of ['__chain__','__stage__']){
    if(s.wetKey)delete s.wetKey[slot];
    if(s.wetJobs)delete s.wetJobs[slot];
    if(s.wetAssets)delete s.wetAssets[slot];
    if(s.analysis?.wets)delete s.analysis.wets[slot];
    if(this.allSessionFieldNames(s).includes('fx:'+slot))painted.push(slot);
   }
   if(painted.length){for(const slot of painted)this.fxChanged(slot)}
   else if(this.tool==='fx'&&this.isChainFx(this.fxType))this.prewarmFx();
  }
  const hasChain=this.hasActiveOfflineChain();
  if(hasChain&&!this._donorHadChain&&this.donorUseChain===false)this.donorUseChain=null;
  this._donorHadChain=hasChain;
  for(const d of this.donors.values()){d._chainCache=null;d._chainJob=null}
  if(s&&this.donorUseChain===true){
   if(s.donorSent)s.donorSent={};
   if(this.allSessionFieldNames(s).some(n=>n.startsWith('dn:')))this.donorChainChanged();
  }
  this.syncDonorChainUI();
  this.syncFxGraphNode();
  this.syncLayersUI?.();
  if(!this._restoringDraft&&!this._restoringRecipe&&!this.isScratch()){
   const hasAnyWork=!!(this.dirty||(this.ed?.activePortableFxCount?.()>0));
   if(hasAnyWork)this.scheduleAutoSaveDraft?.();
   else if(this._autoSavedClipKey&&this._autoSavedClipKey===this.currentClipKey?.())void this.clearAutoSavedDraft?.();
  }
 }
 buildFxParams(){
  const box=this.fxParamsEl;if(!box)return;box.replaceChildren();const type=this.fxType;
  if(this.isChainFx(type)){
   const nodes=this.ed?.nodes||[],enabled=nodes.filter(n=>n.enabled!==false).length;
   const hint=type==='__chain__'?`Paints all ${enabled} enabled stage${enabled===1?'':'s'} from the Offline Effect Chain below — adjust any knob live`:`Paints the selected stage (${this.fxStageLabel(this.ed?.currentNode?.()||nodes[nodes.length-1])}) from the chain below`;
   box.append($('span',{class:'xwe-paint-fxhint',title:hint},type==='__chain__'?'Live from Offline Chain below':'Live from Selected Stage below'));
   return;
  }
  const vals=this.fxValues(type);
  for(const [k,m] of this.fxMainParams(type)){
   const label=FX_PARAM_EN[m.label]||m.label||k;
   if(Array.isArray(m.options)){const sel=$('select',{class:'xwe-paint-select','data-xwe-fx-param':k,title:label});m.options.forEach((o,i)=>sel.append($('option',{value:String(i)},o)));sel.value=String(Math.round(vals[k]));sel.addEventListener('change',()=>{vals[k]=Number(sel.value);sel.blur();this.fxChanged(type)});box.append(sel);continue}
   const log=m.log&&m.min>0,toUi=v=>log?Math.log(v/m.min)/Math.log(m.max/m.min)*1000:(v-m.min)/(m.max-m.min)*1000,fromUi=x=>log?m.min*Math.pow(m.max/m.min,x/1000):m.min+(m.max-m.min)*x/1000;
   const fmt=v=>(Math.abs(v)>=100?Math.round(v):Math.abs(v)>=10?v.toFixed(1):v.toFixed(2))+(m.unit?' '+m.unit:'');
   const w=$('label',{class:'xwe-paint-slider',title:label+' of the painted effect — the painted region follows at once'}),inp=$('input',{type:'range',min:0,max:1000,step:1,'data-xwe-fx-param':k}),out=$('span',{class:'xwe-paint-value'});
   inp.value=String(Math.round(toUi(vals[k])));out.textContent=fmt(vals[k]);
   inp.addEventListener('input',()=>{vals[k]=fromUi(Number(inp.value));out.textContent=fmt(vals[k]);this.fxChanged(type)});
   w.append($('span',{class:'xwe-paint-label'},label),inp,out);box.append(w);
  }
 }
 /** pre-computes the current FX brush wet spectrum if a session is open so live painting immediately shows the real spectral change */
 prewarmFx(){
  const s=this.session;if(!s||!this.fxType)return;
  s.wetKey||(s.wetKey={});s.wetJobs||(s.wetJobs={});
  if(s.wetKey[this.fxType]!==this.fxKey(this.fxType))void this.computeWet(s,this.fxType);
 }
 /** a parameter of an effect changed: its processed version is computed again (debounced) and the painted cells follow */
 fxChanged(type){const s=this.session;if(!s)return;const hasPainted=this.allSessionFieldNames(s).some(k=>k==='fx:'+type||(type==='__chain__'&&(k==='fx:__chain__'||k==='fx:__stage__')));if(!hasPainted)return;if(this.fxTimer)root.clearTimeout(this.fxTimer);this.fxTimer=root.setTimeout(()=>{this.fxTimer=0;if(this.session!==s)return;s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0)},180)}
 fxKey(type){if(this.isChainFx(type))return type+'|'+this.chainSignature(type);return type+'|'+JSON.stringify(this.fxValues(type))}
 /** the processed versions of the session window for every painted effect; null when all are ready, else a promise (true = ready) */
 wetsReady(){
  const s=this.session;if(!s)return null;s.wetKey||(s.wetKey={});s.wetJobs||(s.wetJobs={});
  const need=this.allSessionFieldNames(s).filter(n=>n.startsWith('fx:')).map(n=>n.slice(3)).filter(t=>s.wetKey[t]!==this.fxKey(t));
  if(!need.length)return null;
  return Promise.all(need.map(t=>this.computeWet(s,t))).then(r=>r.every(Boolean));
 }
 computeWet(s,type){
  const key=this.fxKey(type);if(s.wetJobs[type]?.key===key)return s.wetJobs[type].p;
  const d=root.__XenWaveDSPW01,len=s.excerpt.channels[0].length,origId=s.id;if(!d?.render)return Promise.resolve(false);
  let nodes,label;
  if(this.isChainFx(type)){
   nodes=this.chainDspNodes(type,s.excerpt.start,len);
   label=type==='__chain__'?'Active Offline Chain':'Selected Chain Stage';
   if(!nodes.length){
    this.notice('FX brush: no enabled stage in the Offline Effect Chain — enable a stage or pick a Quick FX.',3200);
    const dryEx={start:s.excerpt.start,channels:s.excerpt.channels.slice(0,s.C).map(c=>Float32Array.from(c))};
    if(this.worker)this.worker.postMessage({kind:'wet',id:s.id,slot:type,excerpt:dryEx,sampleRate:s.sr,a:s.a,b:s.b});
    else if(s.analysis?.wets)delete s.analysis.wets[type];
    if(s.wetAssets)delete s.wetAssets[type];
    s.wetKey[type]=key;
    this.warp=null;this.requestDraw();
    return Promise.resolve(true);
   }
  }else{
   nodes=[{id:'spfx-'+type,type,enabled:true,params:{...this.fxValues(type)},automation:{},targetRange:{start:0,end:len},channels:'all',version:1}];
   label=FX_BRUSHES.find(f=>f[0]===type)?.[1]||type;
  }
  this.ed.setStatus('FX brush: processing the window with '+label+'…');
  const p=d.render({jobId:'spfx-'+(++this.job),documentId:s.doc.id,revision:s.doc.revision,sampleRate:s.sr,channels:s.excerpt.channels,range:{start:0,end:len},nodes,tailMode:'truncate'}).then(res=>{
   if(this.session!==s||s.id!==origId||s.wetJobs[type]?.key!==key)return false;
   const chans=res.channels.slice(0,s.C).map(c=>c.length===len?Float32Array.from(c):Float32Array.from(c.subarray(0,len)));
   const ex={start:s.excerpt.start,channels:chans};
   if(this.worker)this.worker.postMessage({kind:'wet',id:s.id,slot:type,excerpt:ex,sampleRate:s.sr,a:s.a,b:s.b});
   else{s.analysis.wets=s.analysis.wets||{};s.analysis.wets[type]=P().analyze(ex,s.sr,s.a,s.b)}
   /* the wet excerpt, placed in the song by __specOffset / __specFrames, so liveImage() shows the REAL spectral effect while painting
      (SPAINT-MEM-01: no full-song copy per FX type any more — the spectrogram reads the excerpt in place) */
   s.wetAssets=s.wetAssets||{};
   s.wetAssets[type]=s.C>1?{channelCount:2,leftSamples:chans[0],rightSamples:chans[1],monoSamples:chans[0],sampleRate:s.sr,__specOffset:s.excerpt.start,__specFrames:s.doc.frames}:{channelCount:1,leftSamples:chans[0],monoSamples:chans[0],sampleRate:s.sr,__specOffset:s.excerpt.start,__specFrames:s.doc.frames};
   s.wetKey[type]=key;
   this.warp=null;this.requestDraw();
   const effs=res.metrics?.effects||[];
   if(this.isChainFx(type)&&effs.length&&effs.every(e=>e.neutral||e.bypassed)){
    this.notice('FX brush: your Offline Chain stage(s) are currently neutral (e.g. Gain 0 dB) — tweak a parameter below to see & hear the effect.',3800);
   }
   return true;
  }).catch(e=>{console.warn('[Spectral Paint] FX brush failed:',e);this.ed.setStatus('FX brush failed: '+(e?.message||e));return false});
  s.wetJobs[type]={key,p};return p;
 }
 /* ---------- KEY-GRID-01: Apply Live Room Grid (the Live Room's grid onto one song part, root from the song) ---------- */
 /** the range to transform: the purple mask (the whole file with a caret), at most ONE song part — the part with the largest overlap */
 buildGridMap(){
  const panel=$('div',{class:'xwe-grid-map','data-xwe-grid-map-view':'true'});
  const canvas=$('canvas',{width:1600,height:120,tabindex:'0',role:'slider','aria-label':'Detected notes and planned shifts. Use arrow keys to inspect notes.','aria-valuemin':'1'});
  const label=$('span',{class:'xwe-grid-map-readout'});
  panel.append(canvas,label);panel.hidden=true;
  let points=[],index=0;
  const inspect=i=>{
   index=clamp(i,0,points.length-1);
   const p=points[index];if(!p)return;
   const ctx=canvas.getContext('2d');
   ctx.clearRect(0,0,1600,120);
   for(const q of points){
    ctx.fillStyle=q===p?'#fff':'#94a3b8';ctx.fillRect(q.x,q.y-2,q.w,4);
    ctx.fillStyle=q.delta<0?'#f9a8d4':'#67e8f9';
    ctx.fillRect(q.x,q.ty-3,q.w,6);
    if(q===p){ctx.strokeStyle='#fde68a';ctx.strokeRect(q.x-2,Math.min(q.ty,q.y)-6,q.w+4,Math.abs(q.ty-q.y)+12)}
   }
   label.textContent=p.time.toFixed(2)+' s · '+p.from.toFixed(2)+' → '+p.to.toFixed(2)+' Hz · '+(p.delta>0?'+':'')+p.delta.toFixed(2)+' ct';
   canvas.setAttribute('aria-valuenow',String(index+1));
   canvas.setAttribute('aria-valuetext',label.textContent);
  };
  const pick=e=>{
   const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*1600/rect.width,y=(e.clientY-rect.top)*120/rect.height;
   let best=Infinity,idx=0;
   for(let i=0;i<points.length;i++){
    const q=points[i],d=Math.hypot(Math.max(0,q.x-x,x-q.x-q.w),Math.min(Math.abs(q.ty-y),Math.abs(q.y-y)));
    if(d<best){best=d;idx=i}
   }
   if(idx!==index)inspect(idx);
  };
  canvas.addEventListener('pointermove',pick);canvas.addEventListener('pointerdown',pick);
  canvas.addEventListener('keydown',e=>{
   const next={ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:points.length-1}[e.key];
   if(Number.isInteger(next)){e.preventDefault();e.stopPropagation();inspect(next)}
  });
  panel.update=pack=>{
   const notes=pack?.result.stats.events;
   panel.hidden=!notes?.length;points=[];if(panel.hidden)return;
   let lo=Infinity,hi=-Infinity;
   for(const n of notes){lo=Math.min(lo,n.from,n.to);hi=Math.max(hi,n.from,n.to)}
   const span=Math.max(.25,Math.log2(hi/lo)),y=f=>60-100*Math.log2(f/Math.sqrt(hi*lo))/span;
   const scale=1580/(pack.b-pack.a);
   points=notes.map(n=>({...n,time:n.start/pack.sr,x:10+(n.start-pack.a)*scale,w:Math.max(3,(n.end-n.start)*scale),y:y(n.from),ty:y(n.to)}));
   canvas.setAttribute('aria-valuemax',String(points.length));
   canvas.title='Grey shows the detected note centre. Cyan and pink show the planned pitch. Point or use ← and → to inspect.';
   inspect(0);
  };
  return panel;
 }
 gridRange(){
  const ed=this.ed,doc=ed.doc,sr=doc.sampleRate,sel=doc.selection;let a=sel.start,b=sel.end,note='';
  // A non-empty mask always has precedence, also across song-part markers.
  if(b<=a){
   const asset=ed.committedAsset||ed.source?.sourceAsset;
   const parts=asset&&root.__xenSongPartsExport?.(asset,doc.frames/sr)?.parts;
   const part=parts?.find(p=>p.s*sr<=a&&a<p.e*sr);
   a=part?Math.max(0,Math.round(part.s*sr)):0;
   b=part?Math.min(doc.frames,Math.round(part.e*sr)):doc.frames;
   if(part)note='Song part '+(part.l||part.n||'')+' under the caret.';
  }
  return {a,b,note};
 }
 async playPreviewBuffer(channels,sr,onEnded,original=null){
  const AC=root.AudioContext||root.webkitAudioContext;
  if(!AC)return null;
  const wasCold=!this.ed.audioContext||this.ed.audioContext.state!=='running';
  const ctx=this.ed.ensureAudioContext?.()||this.ed.audioContext||(this.ed.audioContext=(()=>{try{return new AC({latencyHint:'playback'})}catch{return new AC()}})());
  if(!ctx)return null;
  if(ctx.state==='suspended')await ctx.resume?.();
  const chCount=Math.max(1,channels.length),len=channels[0].length,rate=sr||44100;
  const buf=ctx.createBuffer(chCount,len,rate);
  for(let c=0;c<chCount;c++)buf.copyToChannel(channels[c],c);
  const node=ctx.createBufferSource();node.buffer=buf;
  const dur=len/rate,lead=(wasCold||ctx.currentTime<.05)?.025:.008,t0=ctx.currentTime+lead;
  if(typeof ctx.createGain==='function'){
   const fade=ctx.createGain(),stopFade=ctx.createGain(),fadeIn=Math.min(.01,dur*.25);
   stopFade.gain.value=1;
   if(typeof fade.gain?.setValueAtTime==='function'&&typeof fade.gain?.linearRampToValueAtTime==='function'){
    fade.gain.value=0;fade.gain.setValueAtTime(0,t0);fade.gain.linearRampToValueAtTime(1,t0+fadeIn);
    if(dur>.024){fade.gain.setValueAtTime(1,t0+dur-.01);fade.gain.linearRampToValueAtTime(0,t0+dur)}
   }
   if(original){
    // Both sources share the same audio clock and stop envelope.
    const dry=ctx.createBufferSource(),a=ctx.createGain(),b=ctx.createGain();
    dry.buffer=ctx.createBuffer(chCount,len,rate);
    for(let c=0;c<chCount;c++)dry.buffer.copyToChannel(original[c],c);
    a.gain.value=0;b.gain.value=1;
    dry.connect(a);a.connect(fade);node.connect(b);b.connect(fade);
    node.compareGrid=on=>{
     node.originalActive=on;
     const t=ctx.currentTime;
     for(const [gain,to] of [[a.gain,on?1:0],[b.gain,on?0:1]]){
      if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(t);
      else{gain.cancelScheduledValues(t);gain.setValueAtTime(gain.value,t)}
      gain.linearRampToValueAtTime(to,t+.018);
     }
    };
    node.__gridDry=dry;dry.start(t0);
   }else node.connect(fade);
   fade.connect(stopFade);stopFade.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx)||ctx.destination);node.__fade=fade;node.__stopFade=stopFade;node.__ctx=ctx;
  }else{node.connect(globalThis.__XenAudioSafety?.getSafeDestination?.(ctx)||ctx.destination)}
  node.onended=()=>{try{node.__fade?.disconnect()}catch{}try{node.__stopFade?.disconnect()}catch{}onEnded?.(node)};
  node.start(t0);
  return node;
 }
 softStopPreviewNode(node){
  if(!node||node.__stopping)return;
  node.__stopping=true;
  try{node.onended=null}catch{}
  const fade=node.__fade,stopFade=node.__stopFade,ctx=node.__ctx;
  if(stopFade&&ctx&&ctx.state==='running'&&typeof stopFade.gain?.setValueAtTime==='function'&&typeof stopFade.gain?.linearRampToValueAtTime==='function'){
   try{
    const t0=ctx.currentTime+.008;
    stopFade.gain.setValueAtTime(1,t0);
    stopFade.gain.linearRampToValueAtTime(0,t0+.012);node.stop(t0+.018);try{node.__gridDry?.stop(t0+.018)}catch{}
    root.setTimeout(()=>{try{node.disconnect()}catch{}try{node.__gridDry?.disconnect()}catch{}try{fade?.disconnect()}catch{}try{stopFade.disconnect()}catch{}},80);
    return;
   }catch{}
  }
  try{node.stop()}catch{}try{node.__gridDry?.stop()}catch{}try{node.disconnect()}catch{}try{node.__gridDry?.disconnect()}catch{}try{fade?.disconnect()}catch{}try{stopFade?.disconnect()}catch{}
 }
 /** Spawns a Blob Worker preloaded with canonical __XenFFT + SpectralPaintCore via __XenWorker.spawn */
 spawnCoreWorker(body){
  const fftSrc=typeof root.__XenFFT?.workerSource==='function'?root.__XenFFT.workerSource()+'\n':'';
  const src="'use strict';"+fftSrc+"const P=("+root.__XenSpectralPaintCoreSource+")();"+body;
  if(root.__XenWorker?.spawn)return root.__XenWorker.spawn(src);
  const url=URL.createObjectURL(new Blob([src],{type:'application/javascript'}));
  const worker=new Worker(url);
  return {worker,dispose:()=>{try{worker.terminate()}catch{}try{URL.revokeObjectURL(url)}catch{}}};
 }
 syncGridPreviewUI(){
  const btn=this.ed.gridPreviewButton;if(!btn)return;
  const playing=!!this.gridPreviewNode;
  if(this.gridCompareBtn){
   this.gridCompareBtn.disabled=!this.gridPreviewNode?.compareGrid;
   this.gridCompareBtn.setAttribute('aria-pressed',String(!!this.gridPreviewNode?.originalActive));
  }
  btn.textContent=playing?'■ Stop':'▶ Preview';
  btn.setAttribute('aria-pressed',String(playing));
 }
 stopGridPreview(abortJob=true){
  this.gridPreviewToken=(this.gridPreviewToken||0)+1;
  if(abortJob&&this.gridJob){try{this.gridJob.abort()}catch{}}
  if(this.gridPreviewNode){const nd=this.gridPreviewNode;this.gridPreviewNode=null;this.softStopPreviewNode(nd)}
  this.syncGridPreviewUI();
 }
 gridCacheKey(doc,a,b,grid,strength,mapMode,spread,addVoice,rootSource,contour,material,xenTimbre,formantLock){
  return [doc.id,doc.revision,doc.frames,doc.sampleRate,a,b,grid.tuningLabel,grid.modeLabel,grid.period,grid.rootHz,grid.allowed.join(','),Math.round(strength*1000),mapMode,spread,addVoice?1:0,rootSource,contour,material,Math.round((xenTimbre||0)*100),formantLock===true?'f1':formantLock===false?'f0':'fa',this.engine].join('|');
 }
 async computeLiveGrid(out,strength,opts,abort,forPreview){
  const ed=this.ed,doc=ed.doc,show=t=>{if(out){out.classList.remove('xwe-hidden');out.textContent=t}ed.setStatus(t.split('\n')[0])};
  const grid=root.__XenLiveGrid?.snapshot?.();
  if(!grid){show('No Live Room grid yet: open the Live Room once and choose a tuning / mode there.');return null}
  if(!grid.allowed.length){show(`The Live Room grid (${grid.tuningLabel} · ${grid.modeLabel}) has every step muted — nothing to snap to.`);return null}
  const sr=doc.sampleRate,{a,b,note}=this.gridRange(),minimum=Math.max(4096,Math.round(sr*.16));
  if(b-a<minimum){show('Select at least '+Math.ceil(minimum*1000/sr)+' ms of pitched audio. A caret selects the current part or file.');return null}
  const contour=['locked','steady'].includes(opts.contour)?opts.contour:'natural';
  const material=['mix','voice'].includes(opts.material)?opts.material:'full';
  const mapMode=['degree','morph','lattice'].includes(opts.mapMode)?opts.mapMode:'snap';
  const spread=Math.round(clamp(Number(opts.spread)||0,-2,2)),addVoice=!!opts.addVoice,rootSource=opts.rootSource==='live'?'live':'song';
  const xenTimbre=clamp(Number(opts.xenTimbre)||0,0,1);
  const formantLock=opts.formantLock===true?true:opts.formantLock===false?false:undefined;
  const key=this.gridCacheKey(doc,a,b,grid,strength,mapMode,spread,addVoice,rootSource,contour,material,xenTimbre,formantLock);
  if(this.gridCache&&this.gridCache.key===key&&sameAudioDoc(this.gridCache.doc,doc)){
   this.gridMapView?.update(this.gridCache);return {...this.gridCache,cached:true};
  }
  this.gridMapView?.update(null);
  const core=P(),C=Math.min(2,doc.channels.length);
  const pad=sr>=80000?8192:4096;
  const e0=Math.max(0,a-pad),e1=Math.min(doc.frames,b+pad);
  const excerpt={start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))};
  let rootHz=0,rootName='',rootConf=1,sourceDegrees=null,sourcePeriod=1200,rootDesc='';
  if(rootSource==='live'&&grid.rootHz>0){
   rootHz=grid.rootHz;rootDesc=`Live Room root ${rootHz.toFixed(2)} Hz`;
  }else{
   show(`${note?note+'\n':''}Analysing harmony & root of ${(a/sr).toFixed(2)}–${(b/sr).toFixed(2)} s …`);
   const wa=root.__XenLazyLoader?.loadChunk?.('wave-analysis');
   const picked=ed.channel==='all'||doc.channels.length<2?doc.channels:[doc.channels[ed.channel==='R'?1:0]];
   const selSec=(b-a)/sr;
   let res=null;
   if(wa&&selSec>=4){
    const bb=Math.min(b,a+Math.round(wa.MAX_SEC*sr)),mono=new Float32Array(bb-a);
    for(const ch of picked)for(let i=0;i<mono.length;i++)mono[i]+=ch[a+i]/picked.length;
    try{res=await wa.run(mono,sr,{signal:abort.signal,onProgress:f=>show(`${note?note+'\n':''}Analysing the root … ${Math.round(f*100)} %`)})}
    catch(e){if(e?.name==='AbortError')throw e;res=null}
   }
   if(!sameAudioDoc(ed.doc,doc))throw new DOMException('The audio changed during the analysis.','AbortError');
   const rt=res?.tonal&&!res.tonal.none?res.tonal.root:null;
   if(rt?.hz>0){
    rootHz=rt.hz;rootName=rt.name||'';rootConf=rt.confidence||0;
    const pSrc=res.tonal.period>0?res.tonal.period:(res.tonal.tuning?.[0]?.id==='13ED3'?1901.955:1200);
    sourcePeriod=pSrc;
    if(res.tonal.degrees?.length>=2&&res.tonal.degreeCount>0){
     sourceDegrees=res.tonal.degrees.map(d=>d*pSrc/res.tonal.degreeCount);
    }
    rootDesc=`song root ${rootName?rootName+' ':''}${rootHz.toFixed(2)} Hz (confidence ${Math.round(rootConf*100)} %)`;
   }else{
    const qAn=core.analyze(excerpt,sr,a,Math.min(b,a+sr*20)),qEst=core.quickTonalEstimate?.(qAn,grid.period||1200);
    if(qEst?.rootHz>0){
     rootHz=qEst.rootHz;rootConf=qEst.confidence||0;sourceDegrees=qEst.degrees?.length>=2?qEst.degrees:null;
     rootDesc=`quick song root ${rootHz.toFixed(2)} Hz`;
    }
   }
   if(!(rootHz>0)){show('No clear root found in this range (no steady pitch lines). Try switching Root to “Live Room root”.');return null}
  }
  const g={rootHz,period:grid.period,allowed:grid.allowed,sourceDegrees,sourcePeriod};
  const mapLabel=mapMode==='degree'?'Mode map':mapMode==='morph'?'Period morph':mapMode==='lattice'?'Spectral lattice':'Nearest step';
  const extraTags=[mapLabel,xenTimbre>0?`Xen overtones ${Math.round(xenTimbre*100)}%`:'',spread?`Spread ${spread>0?'+':''}${spread}`:'',addVoice?'+ 4th voice':'',contour,material,formantLock===true?'formant-lock':formantLock===false?'no-formant':''].filter(Boolean).join(' · ');
  const head=`Live Room grid ${grid.tuningLabel} · ${grid.modeLabel} (${grid.allowed.length}/${grid.steps.length} steps open${grid.bypassed?'; bypassed in Live Room, pattern still used':''}) · ${extraTags} on ${rootDesc}`;
  show(`${note?note+'\n':''}${head}\n${forPreview?'Rendering preview':'Retuning'} … 0 %`);
  const result=await this.runGridWorker({excerpt,sr,a,b,grid:g,strength,mapMode,spread,addVoice,contour,material,xenTimbre,formantLock,engine:this.engine},abort.signal,f=>show(`${note?note+'\n':''}${head}\n${forPreview?'Rendering preview':'Retuning'} … ${Math.round(f*100)} %`));
  if(abort.signal.aborted||!sameAudioDoc(ed.doc,doc))throw new DOMException('The audio changed during the transform.','AbortError');
  const gainInfo=result.stats.gain<1?' · level '+(20*Math.log10(result.stats.gain)).toFixed(1)+' dB':'';
  const pack={key,doc,a,b,C,sr,note,head:head+gainInfo,result,strength};
  this.gridCache=pack;this.gridMapView?.update(pack);
  return {...pack,cached:false};
 }
 async previewLiveGrid(out,strength=1,opts={}){
  const ed=this.ed,show=t=>{if(out){out.classList.remove('xwe-hidden');out.textContent=t}ed.setStatus(t.split('\n')[0])};
  if(this.gridPreviewNode){this.stopGridPreview();return}
  if(!ed.doc?.frames)return;
  if(this.gridJob){this.gridJob.abort();return}
  const doc=ed.doc,abort=new AbortController(),gTok=(this.gridPreviewToken=(this.gridPreviewToken||0)+1);this.gridJob=abort;this.gridDoc=doc;
  const pBtn=ed.gridPreviewButton;if(pBtn){pBtn.textContent='Cancel';pBtn.setAttribute('aria-pressed','true')}
  try{
   const pack=await this.computeLiveGrid(out,strength,opts,abort,true);
   if(!pack||abort.signal.aborted||this.gridPreviewToken!==gTok||ed.overlay===null)return;
   ed.stopAudio?.({keepGridPreview:true,keepContext:true});ed.options.stopSourcePreview?.();this.stopDonorPreview();
   const chs=pack.result.channels,len=chs[0].length;
   const node=await this.playPreviewBuffer(chs,pack.sr,n=>{if(this.gridPreviewNode===n){this.gridPreviewNode=null;this.syncGridPreviewUI()}},this.gridCompareBtn?doc.channels.slice(0,pack.C).map(ch=>ch.subarray(pack.a,pack.b)):null);
   if(!node){show('Audio playback is unavailable in this browser.');return}
   if(abort.signal.aborted||this.gridPreviewToken!==gTok||ed.overlay===null){this.softStopPreviewNode(node);return}
   this.gridPreviewNode=node;this.syncGridPreviewUI();
   const st=pack.result.stats,addTxt=st.addedVoices?`, +${st.addedVoices} tetrad voice${st.addedVoices>1?'s':''}`:'',xenTxt=st.xenMoved?', xen overtones':'';
   show(`${pack.note?pack.note+'\n':''}${pack.head}\nPreviewing ${(len/pack.sr).toFixed(2)} s (${st.moved}/${st.notes} notes moved, mean ${st.meanAbs.toFixed(1)} ct${addTxt}${xenTxt}) — click Apply Live Room Grid to commit instantly.`);
  }catch(err){show(err?.name==='AbortError'?'Live Room Grid preview canceled.':'Live Room Grid preview failed: '+(err?.message||err))}
  finally{if(this.gridJob===abort)this.gridJob=null;this.syncGridPreviewUI()}
 }
 async applyLiveGrid(out,strength=1,opts={}){
  const ed=this.ed,show=t=>{if(out){out.classList.remove('xwe-hidden');out.textContent=t}ed.setStatus(t.split('\n')[0])};
  this.stopGridPreview();
  if(!ed.doc?.frames)return;
  if(this.gridJob){this.gridJob.abort();return}
  if(this.dirty){
   show('Applying open spectral strokes before Live Room Grid …');
   const ok=await this.apply();
   if(!ok||this.dirty){show('Open spectral strokes could not be applied before Live Room Grid.');return}
  }
  const doc=ed.doc;if(!doc?.frames)return;
  const abort=new AbortController();this.gridJob=abort;this.gridDoc=doc;const btn=ed.gridApplyButton,lab=btn?.querySelector('.xwe-chromatic-label'),label=lab?.textContent;if(lab)lab.textContent='Cancel';
  try{
   const pack=await this.computeLiveGrid(out,strength,opts,abort,false);
   if(!pack)return;
   /* One undoable edit; purple mask and offline FX chain stay intact */
   const {a,b,C,sr,note,head,result}=pack;
   if(!result.stats.moved&&!result.stats.addedVoices&&!result.stats.xenMoved){
    show(result.stats.notes?'Detected notes already match the grid.':'No sustained pitches detected in this range.');return;
   }
   const channels=doc.channels.map((orig,c)=>{if(c>=C)return orig;const o=orig.slice();o.set(result.channels[c],a);return o});
   const edited=root.__XenWaveCoreW01.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{...doc.selection}},{label:'Live Room grid'});
   this.gridCache=null;
   const st=result.stats,addTxt=st.addedVoices?`, +${st.addedVoices} tetrad voice${st.addedVoices>1?'s':''}`:'',xenTxt=st.xenMoved?', xen overtones':'';
   await ed.publish(edited,`Live Room grid applied: ${st.moved} of ${st.notes} notes moved (mean ${st.meanAbs.toFixed(1)} ct${addTxt}${xenTxt})`,{preserveChain:true,dirtyRange:{start:a,end:b}});
   ed.refreshGridStatus?.();
   show(`${note?note+'\n':''}${head}\n${st.moved} of ${st.notes} notes moved onto the grid (mean ${st.meanAbs.toFixed(1)} ct, strength ${Math.round(strength*100)} %${addTxt}${xenTxt}). Undo takes it back.`);
  }catch(err){show(err?.name==='AbortError'?'Apply Live Room Grid canceled.':'Apply Live Room Grid failed: '+(err?.message||err))}
  finally{if(this.gridJob===abort)this.gridJob=null;if(lab)lab.textContent=label}
 }
 runGridWorker(msg,signal,onProgress){
  return new Promise((resolve,reject)=>{
   const body="self.onmessage=function(e){const d=e.data;try{const r=P.retuneRange(d.excerpt,d.sr,d.a,d.b,d.grid,{strength:d.strength,mapMode:d.mapMode,spread:d.spread,addVoice:d.addVoice,contour:d.contour,material:d.material,xenTimbre:d.xenTimbre,formantLock:d.formantLock,engine:d.engine,onProgress:function(p){self.postMessage({progress:p})}});self.postMessage({done:true,channels:r.channels,stats:r.stats},r.channels.map(function(c){return c.buffer}))}catch(err){self.postMessage({error:String(err&&err.message||err)})}};";
   const local=()=>{try{const r=P().retuneRange(msg.excerpt,msg.sr,msg.a,msg.b,msg.grid,{strength:msg.strength,mapMode:msg.mapMode,spread:msg.spread,addVoice:msg.addVoice,contour:msg.contour,material:msg.material,xenTimbre:msg.xenTimbre,formantLock:msg.formantLock,engine:msg.engine,onProgress});resolve(r)}catch(e){reject(e)}};
   let handle;try{handle=this.spawnCoreWorker(body)}catch{return root.setTimeout(local,0)}
   const w=handle.worker,done=()=>handle.dispose();
   w.onmessage=e=>{const d=e.data;if(d.progress!=null)onProgress?.(d.progress);else if(d.done){done();resolve(d)}else if(d.error){done();reject(new Error(d.error))}};
   w.onerror=e=>{done();reject(new Error(e.message||'worker failed'))};
   signal?.addEventListener('abort',()=>{done();reject(new DOMException('canceled','AbortError'))},{once:true});
   w.postMessage(msg,msg.excerpt.channels.map(c=>c.buffer));
  });
 }
