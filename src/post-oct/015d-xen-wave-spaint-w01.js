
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
 ['donorExtract','','Extract Timbre · Shift+U — surgically isolate any spectral region (Freehand Lasso, Box, or Purple Mask) into clean raw timbre audio, auto-loaded into the Donor Brush and saveable to the Donor Library or Forge Carrier'],
 ['structure','','Extract Structure · Cross-Breed — capture the rhythm, bar slices & harmonic skeleton of one passage and reshape another (Slices, Hybrid, or Spectral Halo)'],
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
  if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0;void this.flushAutoSaveDraft()}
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
  if(!this.layersDock)this.layersDock=this.buildLayersDock();
  const slot=canvas.parentElement?.querySelector('[data-xwe-spectral-tools-slot]')||canvas.previousElementSibling?.querySelector?.('[data-xwe-spectral-tools-slot]');
  if(slot){if(this.toolsEl.parentElement!==slot)slot.replaceChildren(this.toolsEl)}
  else if(this.toolsEl.parentElement!==this.bar)this.bar.prepend(this.toolsEl);/* host without the slot: tools lead the parameter row */
  const host=ed.overlay.parentElement;
  if(host&&this.bar.parentElement!==host)host.insertBefore(this.bar,ed.overlay);
  if(host&&this.layersDock.parentElement!==host)host.insertBefore(this.layersDock,ed.overlay);
  if(!this._recipeLibUnsub&&MS()?.subscribe){
   this._recipeLibUnsub=MS().subscribe(ev=>{
    if(ev?.kind==='recipe'||ev?.kind==='clip')this.syncLayersUI();
   });
  }
  this.sync();
  void this.tryAutoRestoreClipDraft();
 }
 buildTools(){
  const wrap=$('div',{class:'xwe-paint-head','data-xwe-paint-tools':'true'});
  const tools=$('div',{class:'xwe-paint-tools',role:'group','aria-label':'Spectral tools'});
  for(const [id,,title] of TOOLS){
   const b=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-paint-tool':id,'aria-label':title.split(' — ')[0],title,'aria-pressed':'false',onclick:()=>this.setTool(this.tool===id&&id!=='select'?'select':id)});
   if(id==='morph')b.addEventListener('dblclick',e=>{e.preventDefault();if(this.tool!=='morph')this.setTool('morph');this.cycleMorphCursor()});
   b.innerHTML=iconFor(id);if(FORGE_ICON[id]&&root.__XenForgeToolIcons)b.dataset.xweForgeIcon='true';
   if(id==='partial'||id==='brush'||id==='stamp'||id==='donorExtract'||id==='clone'||id==='eraser')tools.append($('span',{class:'xwe-paint-sep','aria-hidden':'true'}));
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
  this.layersBtn=$('button',{type:'button',class:'xwe-paint-layers-btn','data-xwe-layers-toggle':'true','aria-pressed':'false',title:'Non-destructive Spectral Layers: mute, solo, mix opacity (0–100%), reorder, merge, or offset independent spectral edit layers · Shift+L',onclick:()=>this.toggleLayersDock()},'Layers (1)');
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
  this.syncLayersUI();
  if(!this._restoringDraft&&!this._restoringRecipe&&!this.isScratch()){
   const hasAnyWork=!!(this.dirty||(this.ed?.activePortableFxCount?.()>0));
   if(hasAnyWork)this.scheduleAutoSaveDraft();
   else if(this._autoSavedClipKey&&this._autoSavedClipKey===this.currentClipKey())void this.clearAutoSavedDraft();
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
   fade.connect(stopFade);stopFade.connect(ctx.destination);node.__fade=fade;node.__stopFade=stopFade;node.__ctx=ctx;
  }else{node.connect(ctx.destination)}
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
 /* ---------- Rhythm: time structure for every brush ---------- */
 buildRhythmGroup(){
  const g=$('div',{class:'xwe-paint-rhythm',role:'group','aria-label':'Rhythm','data-xwe-rhythm':'true'}),R=this.rhythm;
  const seg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Rhythm mode'});
  for(const [id,label,title] of [['off','Steady','The brush acts evenly in time'],['grid','Steps','The strength follows a step pattern on the Taktometer grid (from the purple mask: bars × counts) — e.g. an effect only on every third eighth'],['lfo','LFO','The strength swings with an LFO locked to the Taktometer steps'],['follow','Follow','The strength follows the material itself: its attacks (Onset) or its level (Level)']])
   seg.append($('button',{type:'button','data-xwe-rhythm-mode':id,title,'aria-pressed':'false',onclick:()=>{R.mode=id;this.rhythmChanged()}},label));
  const sel=(key,items,title)=>{const e=$('select',{class:'xwe-paint-select','data-xwe-rhythm-param':key,title});for(const [v,l] of items)e.append($('option',{value:v},l));e.addEventListener('change',()=>{R[key]=isNaN(+e.value)||key==='step'?e.value:Number(e.value);e.blur();this.rhythmChanged()});return e};
  const num=(key,label,min,max,step,fmt,title,scale=1)=>{const w=$('label',{class:'xwe-paint-slider',title}),inp=$('input',{type:'range',min,max,step,'data-xwe-rhythm-param':key}),out=$('span',{class:'xwe-paint-value'});inp.addEventListener('input',()=>{R[key]=Number(inp.value)/scale;out.textContent=fmt(R[key]);this.rhythmChanged()});w.append($('span',{class:'xwe-paint-label'},label),inp,out);w.sync=()=>{inp.value=String(Math.round(R[key]*scale));out.textContent=fmt(R[key])};return w};
  this.rhStep=sel('step',STEPS,'Step length (the beat = one count of the Taktometer)');
  this.rhPattern=$('div',{class:'xwe-rhythm-pattern','data-xwe-rhythm-pattern':'true',title:'Step pattern: click a step to switch it on / off · the length (number of steps before it repeats) is set with the last step you click with Shift'});
  for(let i=0;i<16;i++){const b=$('button',{type:'button',class:'xwe-rhythm-step','data-step':String(i),'aria-pressed':'false',onclick:e=>{if(e.shiftKey){R.len=i+1}else R.pattern[i]=R.pattern[i]?0:1;this.rhythmChanged()}});this.rhPattern.append(b)}
  this.rhLen=num('len','Len',1,16,1,v=>String(v),'Pattern length in steps (it repeats after that) — 3 with only the first step on = every third step');
  const pc=v=>Math.round(v*100)+' %';
  this.rhDuty=num('duty','Gate',5,100,5,pc,'How much of each step the gate stays open',100);
  this.rhSoft=num('soft','Soft',0,50,1,pc,'Soft edges of each gate (0 = hard on / off)',100);
  this.rhLfo=num('lfoSteps','Cycle',1,32,1,v=>v+' st','LFO cycle length in steps');
  this.rhShape=sel('shape',[['sine','Sine'],['tri','Triangle'],['up','Ramp up'],['down','Ramp down'],['square','Square']],'LFO shape');
  this.rhFollow=sel('follow',[['onset','Onset'],['level','Level']],'Follow the attacks (Onset) or the loudness (Level) of the material');
  this.rhDepth=num('depth','Depth',0,100,5,pc,'How deep the rhythm cuts in (100 % = down to nothing between the hits)',100);
  g.append($('span',{class:'xwe-paint-label xwe-rhythm-title'},'Rhythm'),seg,this.rhStep,this.rhPattern,this.rhLen,this.rhDuty,this.rhSoft,this.rhLfo,this.rhShape,this.rhFollow,this.rhDepth);this.rhSeg=seg;return g;
 }
 syncRhythm(){
  const R=this.rhythm,m=R.mode;if(!this.rhSeg)return;
  if(this.rhythmGroup)this.rhythmGroup.dataset.active=String(m!=='off');
  this.rhSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweRhythmMode===m)));
  this.rhStep.value=R.step;this.rhShape.value=R.shape;this.rhFollow.value=R.follow;
  this.rhStep.hidden=!(m==='grid'||m==='lfo');this.rhPattern.hidden=this.rhLen.hidden=this.rhDuty.hidden=this.rhSoft.hidden=m!=='grid';this.rhLfo.hidden=this.rhShape.hidden=m!=='lfo';this.rhFollow.hidden=m!=='follow';this.rhDepth.hidden=m==='off';
  [...this.rhPattern.children].forEach((b,i)=>{b.setAttribute('aria-pressed',String(!!R.pattern[i]));b.dataset.out=String(i>=R.len)});
  for(const x of [this.rhLen,this.rhLfo,this.rhDuty,this.rhSoft,this.rhDepth])x.sync();
 }
 rhythmChanged(){this.rhythmCache=null;this.syncRhythm();this.requestDraw()}
 /** the Taktometer grid: the purple mask is the loop of `bars` bars × `beatsPerBar` counts; one beat = one count. Falls back to the meta BPM, then 120 BPM 4/4 */
 meter(){
  const doc=this.ed.doc,sr=doc.sampleRate,m=this.ed.options.meterInfo?.()||null,sel=doc.selection,bars=Number(m?.bars)||0,bpb=Number(m?.beatsPerBar)||4,len=sel.end-sel.start;
  let beat=bars>0&&len>sr*.2?len/(bars*bpb):Number(m?.bpm)>0?sr*60/Number(m.bpm):sr*.5;
  return {beat,bpb,anchor:len>0?sel.start:0,from:bars>0&&len>sr*.2?'mask':Number(m?.bpm)>0?'bpm':'default'};
 }
 stepFrames(){const M=this.meter(),b=STEP_BEATS[this.rhythm.step];return Math.max(1,(b===0?M.bpb:b)*M.beat)}
 /** the rhythm as a factor 0…1 per session column (cached per stroke / setting) */
 rhythmCols(){
  const R=this.rhythm,s=this.session;if(R.mode==='off'||!s)return null;
  const key=s.id+'|'+s.lay.frames+'|'+JSON.stringify(R)+'|'+JSON.stringify(this.meter());if(this.rhythmCache?.key===key)return this.rhythmCache.v;
  const core=P(),M=s.lay.frames,v=new Float32Array(M),depth=R.depth,mt=this.meter(),step=this.stepFrames();
  const at=c=>s.lay.first+c*core.HOP+core.N/2;
  if(R.mode==='grid'){const len=Math.max(1,R.len),soft=Math.max(1e-3,R.soft),duty=R.duty;
   for(let c=0;c<M;c++){const x=(at(c)-mt.anchor)/step,i=Math.floor(x),ph=x-i,on=R.pattern[((i%len)+len)%len];let g=0;
    if(on){const e=soft*duty/2;g=ph<duty?Math.min(1,e>0?Math.min(ph/e,(duty-ph)/e,1):1):0;if(e>0)g=g*g*(3-2*g)}v[c]=1-depth*(1-g)}}
  else if(R.mode==='lfo'){const cyc=step*Math.max(1,R.lfoSteps);for(let c=0;c<M;c++){let ph=((at(c)-mt.anchor)/cyc)%1;if(ph<0)ph+=1;
   const sh=R.shape==='tri'?1-Math.abs(2*ph-1):R.shape==='up'?ph:R.shape==='down'?1-ph:R.shape==='square'?(ph<.5?1:0):.5-.5*Math.cos(2*Math.PI*ph);v[c]=1-depth*(1-sh)}}
  else if(R.mode==='follow'){
   /* level / attacks of the material per column (the document, mixed to mono), normalised to the window */
   const doc=s.doc,ch=doc.channels,N=core.N,lv=new Float64Array(M);for(let c=0;c<M;c++){const t0=Math.max(0,Math.round(at(c)-N/2)),t1=Math.min(doc.frames,t0+N);let e=0;for(const x of ch)for(let i=t0;i<t1;i+=2)e+=x[i]*x[i];lv[c]=Math.log(1e-12+e)}
   let mx=-Infinity,mn=Infinity;const f=new Float64Array(M);
   if(R.follow==='onset')for(let c=0;c<M;c++){const d=c>0?Math.max(0,lv[c]-Math.max(lv[c-1],c>1?lv[c-2]:-1e9)):0;f[c]=d}else for(let c=0;c<M;c++)f[c]=lv[c];
   for(let c=0;c<M;c++){mx=Math.max(mx,f[c]);mn=Math.min(mn,f[c])}
   if(R.follow==='onset'){/* an attack opens and decays over ~120 ms */let hold=0;const dec=Math.exp(-core.HOP/(doc.sampleRate*.12));for(let c=0;c<M;c++){hold=Math.max(f[c]/(mx||1),hold*dec);v[c]=1-depth*(1-hold)}}
   else for(let c=0;c<M;c++){const n=mx>mn?Math.max(0,(f[c]-(mx-9.2))/Math.max(1e-9,9.2)):1;/* the top 40 dB of the window */v[c]=1-depth*(1-Math.min(1,n))}
  }
  this.rhythmCache={key,v};return v;
 }
 /** step grid on the spectrum while a rhythmic brush is chosen (active steps brighter) */
 drawRhythm(ctx,W,H,k){
  const R=this.rhythm;if(R.mode!=='grid'&&R.mode!=='lfo')return;const doc=this.ed.doc,v=this.activeViewport(),span=Math.max(1,v.end-v.start),mt=this.meter(),step=this.stepFrames();if(step/span*W<3)return;
  ctx.save();const i0=Math.floor((v.start-mt.anchor)/step),i1=Math.ceil((v.end-mt.anchor)/step);
  for(let i=i0;i<=i1;i++){const x=(mt.anchor+i*step-v.start)/span*W,len=Math.max(1,R.len),on=R.mode==='lfo'||R.pattern[((i%len)+len)%len];
   if(R.mode==='grid'&&on){ctx.fillStyle='rgba(250,204,21,.07)';ctx.fillRect(x,0,step/span*W*R.duty,H)}
   ctx.fillStyle=on?'rgba(250,204,21,.45)':'rgba(250,204,21,.15)';ctx.fillRect(x,0,1*k,H)}
  ctx.restore();
 }
 /* ---------- Extract Timbre: surgical spectral timbre isolation (Freehand Lasso, Box, or Purple Mask) ---------- */
 buildExtractGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-extractgroup',role:'group','aria-label':'Extract Timbre','data-xwe-extract-group':'true'});
  const shapes=$('div',{class:'xwe-paint-seg',role:'group','aria-label':'Extraction shape'});
  for(const [id,label,title] of [
   ['lasso','Lasso','Freehand Lasso — trace around any spectral detail (melody, overtone cluster, voice, transient) like a Photoshop mask to isolate its raw timbre PCM'],
   ['rect','Box','Box — drag a time × frequency rectangle over the spectrum to isolate that band into clean raw timbre PCM'],
  ]){
   shapes.append($('button',{type:'button','data-xwe-extract-shape':id,title,'aria-pressed':'false',onclick:()=>{this.extractShape=id;this.savePrefs();this.syncExtract();this.requestDraw()}},label));
  }
  this.extractShapeSeg=shapes;
  this.extractMaskBtn=$('button',{type:'button','data-xwe-extract-from-mask':'true',title:'One-click capture: extract the current purple Loop Mask time range (full band) directly into the Donor Brush, ready to preview, save, or send to Forge',onclick:()=>this.captureDonorFromMask()},'From Mask');
  const softWrap=$('label',{class:'xwe-paint-slider',title:'Soft spectral edges (feather): 0 % = sharp cut, 25 % = smooth natural isolation without ringing'});
  this.extractSoftInput=$('input',{type:'range',min:0,max:100,step:1,'data-xwe-extract-soft':'true',value:String(Math.round(this.extractSoft*100))});
  this.extractSoftVal=$('span',{class:'xwe-paint-value'},Math.round(this.extractSoft*100)+' %');
  this.extractSoftInput.addEventListener('input',()=>{this.extractSoft=Number(this.extractSoftInput.value)/100;this.extractSoftVal.textContent=Math.round(this.extractSoft*100)+' %';this.savePrefs();this.requestDraw()});
  softWrap.append($('span',{class:'xwe-paint-label'},'Soft'),this.extractSoftInput,this.extractSoftVal);
  this.extractChanBtn=$('button',{type:'button','data-xwe-extract-mono':'true','aria-pressed':String(this.extractMono),title:'Toggle Mono (clean focused timbre, default) vs Stereo (preserves L/R stereo image)' ,onclick:()=>{this.extractMono=!this.extractMono;this.savePrefs();this.syncExtract()}},this.extractMono?'Mono':'Stereo');
  const modeTier=$('div',{class:'xwe-donor-tier xwe-extract-tier-mode'});
  modeTier.append(shapes,this.extractMaskBtn,softWrap,this.extractChanBtn);

  this.extractPlayBtn=$('button',{type:'button',class:'xwe-donor-play-btn','data-xwe-extract-preview':'true','aria-pressed':'false','aria-label':'Preview extracted timbre',title:'Play / Stop the isolated timbre audio you just extracted',onclick:()=>{
   if(this.donorPreviewNode){this.stopDonorPreview();return}
   const cur=this.currentDonorValue();
   if(cur)void this.previewDonor(cur);
   else this.notice('Draw a Lasso or Box on the spectrum (or click From Mask) to extract a timbre first.',2800);
  }},'▶');
  this.extractNameInput=$('input',{type:'text',class:'xwe-extract-name','data-xwe-extract-name':'true','aria-label':'Extracted donor name',placeholder:'Draw Lasso / Box on spectrum…',title:'Rename this extracted timbre before painting, saving to Donor Library, or activating in Forge'});
  this.extractNameInput.addEventListener('input',()=>{
   const d=this.donors.get(this.donorSlot);
   if(d&&d.kind==='song'){const v=this.extractNameInput.value.trim();if(v){d.name=v;this.fillDonorSelect()}}
  });
  this.extractNameInput.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'||e.key==='Escape')this.extractNameInput.blur()});
  this.extractPaintBtn=$('button',{type:'button',class:'xwe-extract-paint-btn','data-xwe-extract-paint':'true',title:'Switch straight to the Donor Brush (U) with this extracted timbre armed and ready to paint',onclick:()=>{if(!this.donorSlot){this.notice('Extract a region first (Lasso, Box, or From Mask).',2400);return}this.setTool('donor')}},'Paint →');
  this.extractFitBtn=$('button',{type:'button','data-xwe-extract-fit':'true',title:'Paint this clip once per continuous painted region. Drag the waveform to choose start and end.',onclick:()=>{
   const d=this.donors.get(this.donorSlot);if(!d)return;
   d.timing='fit';this.setTool('donor');this.donorParamChanged();
  }},'Fit →');
  this.extractSaveBtn=$('button',{type:'button','data-xwe-extract-save':'true',title:'Save this isolated raw audio clip as a permanent Donor Library entry (usable in Donor Brush, Donor Library, Dual Donor Assembly, and Forge)',onclick:()=>this.saveDonorToLibrary()},'Save to Library');
  this.extractForgeBtn=$('button',{type:'button','data-xwe-extract-forge':'true',title:'Send this isolated timbre directly to the Forge Carrier Donor (replaces scrolling down to Extract Timbre)',onclick:()=>this.activateDonorInForge()},'Use in Forge');
  const outTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-fusion xwe-extract-tier-result'});
  outTier.append(this.extractPlayBtn,this.extractNameInput,this.extractPaintBtn,this.extractFitBtn,this.extractSaveBtn,this.extractForgeBtn);
  g.append(modeTier,outTier);
  return g;
 }
 syncExtract(){
  this.extractShapeSeg?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweExtractShape===this.extractShape)));
  if(this.extractSoftInput){this.extractSoftInput.value=String(Math.round(this.extractSoft*100));if(this.extractSoftVal)this.extractSoftVal.textContent=Math.round(this.extractSoft*100)+' %'}
  if(this.extractChanBtn){this.extractChanBtn.textContent=this.extractMono?'Mono':'Stereo';this.extractChanBtn.setAttribute('aria-pressed',String(this.extractMono))}
  const d=this.donors.get(this.donorSlot),hasSong=d?.kind==='song',hasAny=!!d;
  if(this.extractNameInput&&document.activeElement!==this.extractNameInput){
   this.extractNameInput.value=hasAny?(d.name||''):'';
   this.extractNameInput.disabled=!hasSong;
   this.extractNameInput.placeholder=this.extractShape==='lasso'?'Trace freehand lasso on spectrum…':'Drag box on spectrum…';
  }
  if(this.extractFitBtn)this.extractFitBtn.disabled=!hasAny||!!this.extractBusy;
  if(this.extractPaintBtn)this.extractPaintBtn.disabled=!hasAny;
  if(this.extractSaveBtn)this.extractSaveBtn.disabled=!hasSong||!!this.extractBusy;
  if(this.extractForgeBtn){
   const acc=root.__XenDonorAccess;
   this.extractForgeBtn.hidden=!acc?.activate;
   this.extractForgeBtn.disabled=!hasAny||!!this.extractBusy;
   this.extractForgeBtn.textContent=this.extractBusy?'Sending…':'Use in Forge';
  }
  this.syncDonorPreviewUI();
 }
 /* ---------- Donor Brush (U): a donor's timbre painted into the existing sound ---------- */
 buildDonorGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-donorgroup',role:'group','aria-label':'Donor Brush','data-xwe-donor-group':'true'});
  this.donorPlayBtn=$('button',{type:'button',class:'xwe-donor-play-btn','data-xwe-donor-preview':'true','aria-pressed':'false','aria-label':'Preview donor sample',title:'Play / Stop Donor sample preview (listen before or after choosing a donor)',onclick:()=>{
   if(this.donorPreviewNode){this.stopDonorPreview();return}
   const cur=this.currentDonorValue(),first=this.donorItems().flatMap(gr=>gr.items)[0]?.value;
   const target=cur||first;
   if(target)void this.previewDonor(target);
   else this.notice('No donor available yet — use Extract Timbre (Lasso / Box / Mask) or open Library first.',2500);
  }},'▶');
  this.donorPickerBtn=$('button',{type:'button',class:'xwe-donor-picker-btn','data-xwe-donor-picker':'true','aria-haspopup':'listbox','aria-expanded':'false',title:'Choose a Donor — each entry has a ▶ Play button so you can audition samples before selecting',onclick:()=>this.toggleDonorPopover()},'— choose a donor — ▾');
  this.donorSelect=$('select',{class:'xwe-paint-select xwe-sr-only','data-xwe-donor-select':'true',tabindex:'-1','aria-hidden':'true',title:'Donor: surgical Extract Timbre clip, active Forge Donor, or Donor Library (incl. Dual Donor hybrids)'});
  this.donorSelect.addEventListener('change',()=>{const v=this.donorSelect.value;this.donorSelect.blur();this.selectDonor(v)});
  this.donorLibBtn=$('button',{type:'button','data-xwe-donor-library-btn':'true','aria-pressed':String(this.donorLibOpen),title:'Open the Donor Library (browse, preview, Sample Library, and “Use as Donor” — synced directly with this brush)',onclick:()=>{const acc=this.donorAccess();if(acc?.openLibrary)acc.openLibrary();else this.notice('Donor Library panel is unavailable in this view.',2500)}},'Library');
  this.donorCapBtn=$('button',{type:'button','data-xwe-donor-capture':'true','aria-pressed':'false',title:'Switch to Extract Timbre (Lasso / Box / Mask) · R — surgically isolate any region of this song as a donor',onclick:()=>this.setTool('donorExtract')},'Extract…');
  this.donorMaskBtn=$('button',{type:'button','data-xwe-donor-from-mask':'true',title:'One-click capture: turns your current purple Loop Mask selection directly into a Donor (up to 12 s) and arms Elastic Fusion immediately',onclick:()=>this.captureDonorFromMask()},'From Mask');
  this.donorChainBtn=$('button',{type:'button',class:'xwe-donor-chain-toggle','data-xwe-donor-chain-toggle':'true','aria-pressed':'false',title:'Route the Donor timbre through the active Offline Effect Chain before painting (e.g. add Distortion, EQ, Chorus, or Reverb to the Donor)',onclick:()=>this.setDonorUseChain(this.donorUseChain!==true)},'FX Chain: Off');
  const seg=(items,key,attr,label,after)=>{const gg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':label});for(const [id,text,title] of items)gg.append($('button',{type:'button',[attr]:id,title,'aria-pressed':'false',onclick:()=>{after(id);this.syncDonor()}},text));return gg};
  this.donorModes=seg([['fuse','Fuse','Timbre Weave (default, Forge Material Motion): transports the donor\'s full phase-coherent timbre along every carrier voice (melodies, chords, counter-moving glissandos), obeying the carrier\'s dynamics and phrasing — fresh donor attack on broken lines, elastic sustain on held notes'],
   ['res','Resonance','Resonance: your sound keeps its notes, partials and timing; only its spectral envelope (formants, body) moves towards the donor'],
   ['tex','Texture','Texture: your sound\'s envelope filled with the donor\'s clean, energy-matched transposed fine structure (grain, harmonics, roughness)'],
   ['mor','Morph','Morph: clean phase-coherent timbral morph towards the transposed donor spectrum (energy-matched to your sound)'],
   ['rep','Replace','Replace: phase-coherent donor transport takes over with the donor\'s own dynamics (level-matched to what was there)'],
   ['mot','Motion','Motion: the donor\'s band loudness contour — its rhythm and dynamics — is smoothly imposed on your sound without clipping'],
   ['pulse','Pulse','Original pulsing sample-mix variant: keeps the donor at its own fixed pitch (or + Pitch / Match) and pulses it rhythmically inside the song\'s loudness envelope — without melodic pitch-following']],'donorMode','data-xwe-donor-mode','Donor mode',id=>{this.donorMode=id});
  this.donorTiming=seg([['elastic','Elastic','Elastic (default): detects the donor\'s true Attack, Sustain Core and Release and stretches them seamlessly to every carrier note and attack — zero loop clicks, zero static mix-paste'],
   ['fit','Fit','Fit one donor journey to each continuous painted time region across modes and channels. Leave gaps to restart. Editing the path updates all paint using this donor.'],
   ['loop','Loop','Loop: seamless ping-pong traversal over the donor\'s active body from where you first paint it'],
   ['hits','Hits','Hits: locks the donor\'s attack to every energy transient of the song, pitched or percussive'],
   ['avg','Average','Average: the donor\'s time-averaged timbre without temporal evolution']],'','data-xwe-donor-timing','Donor timing',id=>{const d=this.donors.get(this.donorSlot);if(d){d.timing=id;this.donorParamChanged()}});
  const sl=(label,key,min,max,step,fmt,title)=>{const w=$('label',{class:'xwe-paint-slider',title}),inp=$('input',{type:'range',min,max,step,'data-xwe-donor-param':key}),out=$('span',{class:'xwe-paint-value'});
   inp.addEventListener('input',()=>{const d=this.donors.get(this.donorSlot);if(!d)return;d[key]=Number(inp.value);out.textContent=fmt(d[key]);this.donorParamChanged()});
   w.append($('span',{class:'xwe-paint-label'},label),inp,out);w.sync=d=>{inp.value=String(d?.[key]??0);out.textContent=fmt(d?.[key]??0);inp.disabled=!d;w.dataset.disabled=String(!d)};return w};
  this.donorSliders=[sl('Pitch','cents',-1200,1200,1,v=>(v>0?'+':'')+Math.round(v)+' ct','Transposes the donor\'s timbre relative to the note (or its root in Keep donor root mode)'),sl('Level','levelDb',-18,18,.5,v=>(v>0?'+':'')+v.toFixed(1)+' dB','Level of the donor against your sound')];
  const pick=(key,items,title)=>{const e=$('select',{class:'xwe-paint-select','data-xwe-donor-opt':key,title});for(const [v,l] of items)e.append($('option',{value:v},l));e.addEventListener('change',()=>{const d=this.donors.get(this.donorSlot);if(d){d[key]=key==='follow'?e.value==='on':e.value;this.donorParamChanged()}e.blur()});return e};
  this.donorFollow=pick('follow',[['on','Follows the song'],['off','Keep donor root']],'Follows the song (default, pitch-relative Timbre Donor): every carrier voice touched by the brush (melody, chord, counter-moving glissando — shown as pink skeleton lines) carries the donor\'s complete timbre along its own pitch trajectory, with fresh attacks on broken lines and elastic sustain on held notes. Keep donor root: keeps the donor\'s original absolute frequency anchor (+ Pitch / Match) as a rhythmic sample variation.');
  this.donorShape=pick('shape',[['formant','Formants stay'],['recipe','Recipe moves']],'Formants stay: only the donor\'s partial series moves onto the note, its resonances stay (natural, like a voice). Recipe moves: the donor\'s whole partial profile moves with the note (like an instrument).');
  this.donorVib=pick('vibrato',[['song','Steady on the note'],['donor','Donor vibrato']],'Steady on the note: the donor\'s partials sit exactly on the song\'s note. Donor vibrato: its own pitch motion (vibrato, small slides) rides on the note.');
  this.donorOct=pick('octave',[['exact','Note octave'],['near','Donor octave']],'Note octave: the donor sounds at the note\'s pitch. Donor octave: the note\'s pitch class in the donor\'s own register.');
  this.donorMatch=$('button',{type:'button',title:'Match: transposes the donor so its main pitch meets the main pitch of your sound in the window (nearest octave)',onclick:()=>this.matchDonorPitch()},'Match');
  this.donorBlend=$('select',{class:'xwe-paint-select','data-xwe-donor-blend':'true',title:'Blend to B: along each stroke the donor fades from this one (A, at the start of the stroke) to donor B (at its end) — two timbres in one gesture'});
  this.donorBlend.addEventListener('change',()=>{this.donorBlendSlot=this.donorBlend.value||null;this.donorBlend.blur()});
  this.donorSave=$('button',{type:'button','data-xwe-donor-save':'true',title:'Save this extracted audio clip as a new entry of the Donor Library (then usable in the Forge, the Dual Donor Assembly and here)',onclick:()=>this.saveDonorToLibrary()},'Save to Library');
  this.donorForgeBtn=$('button',{type:'button','data-xwe-donor-forge':'true',title:'Activate this donor directly as the live Forge Carrier Donor (no need to scroll down to Extract Timbre)',onclick:()=>this.activateDonorInForge()},'Use in Forge');
  this.donorChainPromptEl=$('div',{class:'xwe-donor-chain-prompt',role:'status','data-xwe-donor-chain-prompt':'true'});
  this.donorChainPromptEl.hidden=true;
  this.donorChainPromptEl.append(
   $('span',{class:'xwe-donor-chain-msg'},'Offline Effect Chain is active — apply it to Donor Brush?'),
   $('button',{type:'button',class:'xwe-donor-chain-yes','data-xwe-donor-chain-yes':'true',onclick:()=>this.setDonorUseChain(true)},'Yes'),
   $('button',{type:'button',class:'xwe-donor-chain-no','data-xwe-donor-chain-no':'true',onclick:()=>this.setDonorUseChain(false)},'No')
  );
  this.donorChainBtn.hidden=true;
  const srcTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-source'});
  srcTier.append(this.donorPlayBtn,this.donorPickerBtn,this.donorSelect,this.donorLibBtn,this.donorCapBtn,this.donorMaskBtn,this.donorSave,this.donorForgeBtn,this.donorChainBtn);
  const fuseTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-fusion'});
  fuseTier.append(this.donorModes,this.donorTiming,this.donorFollow,this.donorShape,this.donorVib,this.donorOct,this.donorBlend,...this.donorSliders,this.donorMatch);
  this.donorFit=this.buildDonorFit();
  g.append(srcTier,this.donorChainPromptEl,fuseTier,this.donorFit);return g;
 }
 buildDonorFit(){
  const panel=$('div',{class:'xwe-donor-tier xwe-donor-fit',role:'group','aria-label':'Fit donor to painted time'});
  const wave=$('canvas',{width:480,height:60,title:'Drag from cyan to pink to set the source path. Drag backwards to reverse. Click to hold one frame. Dots mark equal time steps.'});
  const readout=$('span',{class:'xwe-fit-time'});
  const current=()=>this.donors.get(this.donorSlot);
  const edit=patch=>{
   const d=current();if(!d)return;
   Object.assign(d,patch);this.donorParamChanged();
  };
  const at=e=>{const box=wave.getBoundingClientRect();return clamp((e.clientX-box.left)/Math.max(1,box.width),0,1)};
  let drag=null;
  wave.addEventListener('pointerdown',e=>{
   if(e.button!==0||drag)return;
   e.preventDefault();wave.setPointerCapture(e.pointerId);
   drag={id:e.pointerId,d:current(),start:at(e)};
   edit({fitFrom:drag.start,fitTo:drag.start});
  });
  const move=e=>{
   if(drag&&drag.id===e.pointerId&&drag.d===current())edit({fitTo:at(e)});
  };
  wave.addEventListener('pointermove',move);
  wave.addEventListener('pointerup',move);
  wave.addEventListener('lostpointercapture',()=>{drag=null});
  const range=(label,key,min,max,step,title)=>{
   const wrap=$('label',{class:'xwe-paint-slider',title},label);
   const input=$('input',{type:'range',min,max,step,'data-xwe-donor-param':key});
   input.addEventListener('input',()=>edit({[key]:Number(input.value)}));
   wrap.append(input);panel.append(wrap);return input;
  };
  panel.append(wave,readout);
  const from=range('From','fitFrom',0,1,.001,'Start in the donor clip');
  const to=range('To','fitTo',0,1,.001,'End in the donor clip. Set equal to From to freeze the timbre.');
  const bend=range('Bend','fitBend',-2,2,.05,'Left spends longer at the end, right lingers at the start. Centre is linear.');
  panel.append(
   $('button',{type:'button',onclick:()=>edit({fitFrom:+to.value,fitTo:+from.value,fitBend:-bend.value})},'Reverse'),
   $('button',{type:'button',onclick:()=>edit({fitTo:+from.value})},'Hold'),
   $('button',{type:'button',onclick:()=>edit({fitFrom:0,fitTo:1,fitBend:0})},'Full clip')
  );
  let source,peaks;
  panel.sync=d=>{
   panel.hidden=d?.timing!=='fit';if(panel.hidden)return;
   const a=d.fitFrom??0,b=d.fitTo??1,k=d.fitBend||0;
   from.value=a;to.value=b;bend.value=k;
   const seconds=d.channels[0].length/d.sr,time=x=>(x*seconds).toFixed(3)+'s';
   readout.textContent=a===b?'Hold '+time(a):time(a)+' → '+time(b);
   from.setAttribute('aria-valuetext',time(a));to.setAttribute('aria-valuetext',time(b));
   const ctx=wave.getContext?.('2d');if(!ctx)return;
   // Cache stereo peaks across pointer events. Native re-extraction replaces the PCM.
   if(source!==d.channels[0]){
    source=d.channels[0];peaks=new Float32Array(240);
    for(const ch of d.channels)for(let i=0;i<ch.length;i++){
     const x=Math.floor(i*240/ch.length);
     peaks[x]=Math.max(peaks[x],Math.abs(ch[i]));
    }
    const scale=26/Math.max(.00001,...peaks);
    for(let i=0;i<240;i++)peaks[i]*=scale;
   }
   ctx.clearRect(0,0,480,60);
   const lo=Math.min(a,b),hi=Math.max(a,b);
   ctx.fillStyle='#283350';ctx.fillRect(lo*480,0,(hi-lo)*480,60);
   for(let i=0;i<240;i++){
    ctx.fillStyle=i/240>=lo&&i/240<=hi?'#c4b5fd':'#475569';
    ctx.fillRect(i*2,30-peaks[i],2,1+2*peaks[i]);
   }
   const rate=Math.pow(2,k);
   for(let i=0;i<=8;i++){
    const x=2+476*(a+(b-a)*i/(i+rate*(8-i)));
    ctx.fillStyle=i===0?'#67e8f9':i===8?'#f9a8d4':'#fff';
    ctx.fillRect(x-2,i===0||i===8?0:28,4,i===0||i===8?60:4);
   }
  };
  return panel;
 }
 setDonorUseChain(use){
  const next=!!use;
  if(this.donorUseChain===next&&this.donorChainPromptEl?.hidden)return;
  this.donorUseChain=next;
  for(const d of this.donors.values()){d._chainCache=null;d._chainJob=null}
  if(this.session?.donorSent)this.session.donorSent={};
  this.syncDonorChainUI();
  if(next&&this.hasActiveOfflineChain())this.notice('Donor Brush: active Offline Effect Chain enabled for Donor timbre.',2800);
  else if(!next)this.notice('Donor Brush: Offline Effect Chain bypassed (clean Donor timbre).',2600);
  if(this.session&&this.allSessionFieldNames(this.session).some(n=>n.startsWith('dn:')))this.donorChainChanged(0);
 }
 donorChainChanged(delay=180){
  const s=this.session;if(!s)return;
  if(this.donorChainTimer)root.clearTimeout(this.donorChainTimer);
  const run=()=>{
   this.donorChainTimer=0;if(this.session!==s)return;
   if(s.donorSent)s.donorSent={};
   s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0);
  };
  if(delay<=0)run();else this.donorChainTimer=root.setTimeout(run,delay);
 }
 syncDonorChainUI(){
  const isDonor=this.tool==='donor'||(this.tool==='gradient'&&this.gradTool==='donor');
  const hasChain=this.hasActiveOfflineChain();
  if(this.donorChainPromptEl){
   /* NEVER show on FX Brush (fx) — only on Donor Brush while an enabled Offline Effect Chain is active and undecided */
   this.donorChainPromptEl.hidden=!(isDonor&&hasChain&&this.donorUseChain===null);
  }
  if(this.donorChainBtn){
   this.donorChainBtn.hidden=!hasChain;
   const on=hasChain&&this.donorUseChain===true;
   this.donorChainBtn.setAttribute('aria-pressed',String(on));
   this.donorChainBtn.textContent=on?'FX Chain: On':'FX Chain: Off';
  }
 }
 currentDonorValue(){
  const dk=this.donors.get(this.donorSlot);
  return dk?(dk.kind==='library'?'lib:'+dk.libId:this.donorSlot):'';
 }
 donorItems(){
  const groups=[],activeMark=this.donorActiveId||this.donorLastId||'',forgeD=this.donors.get('forge_active');
  if(forgeD)groups.push({label:'Active in Forge',items:[{value:forgeD.slot,label:'● '+forgeD.name,name:forgeD.name}]});
  if(this.donorLib.length)groups.push({label:'Donor Library',items:this.donorLib.map(e=>({value:'lib:'+e.id,label:(e.id===activeMark?'● ':'')+(e.favorite?'★ ':'')+e.name,name:e.name}))});
  const song=[...this.donors.values()].filter(d=>d.kind==='song');
  if(song.length)groups.push({label:'From this song',items:song.map(d=>({value:d.slot,label:d.name,name:d.name}))});
  return groups;
 }
 syncDonorPreviewUI(){
  const playing=!!this.donorPreviewNode,hasAny=this.donors.size>0||this.donorLib.length>0;
  if(this.donorPlayBtn){
   this.donorPlayBtn.textContent=playing?'■':'▶';
   this.donorPlayBtn.disabled=!playing&&!hasAny;
   this.donorPlayBtn.setAttribute('aria-pressed',String(playing));
   this.donorPlayBtn.setAttribute('aria-label',playing?'Stop donor preview':'Preview donor sample');
  }
  if(this.extractPlayBtn){
   const hasCur=!!this.donors.get(this.donorSlot);
   this.extractPlayBtn.textContent=playing?'■':'▶';
   this.extractPlayBtn.disabled=!playing&&!hasCur;
   this.extractPlayBtn.setAttribute('aria-pressed',String(playing));
   this.extractPlayBtn.setAttribute('aria-label',playing?'Stop extracted preview':'Preview extracted timbre');
  }
  if(this.donorPopover){
   this.donorPopover.querySelectorAll('[data-xwe-donor-row-preview]').forEach(btn=>{
    const isMe=playing&&btn.dataset.xweDonorRowPreview===this.donorPreviewKey;
    btn.textContent=isMe?'■':'▶';
    btn.setAttribute('aria-pressed',String(isMe));
   });
  }
 }
 stopDonorPreview(){
  this.donorPreviewToken++;
  if(this.donorPreviewNode){const nd=this.donorPreviewNode;this.donorPreviewNode=null;this.softStopPreviewNode(nd)}
  this.donorPreviewKey=null;
  this.syncDonorPreviewUI();
 }
 async previewDonor(valueOrSlot){
  const key=String(valueOrSlot||'');if(!key)return false;
  if(this.donorPreviewKey===key&&this.donorPreviewNode){this.stopDonorPreview();return false}
  this.stopDonorPreview();
  const token=++this.donorPreviewToken;
  let audio=null,name='';
  const direct=this.donors.get(key);
  if(direct?.channels?.length){
   if(direct._hiResPromise){try{await direct._hiResPromise}catch{}}
   if(this.donorPreviewToken!==token)return false;
   const chans=this.donorChainSig()?await this.ensureDonorChainAudio(direct,direct.sr):direct.channels;
   audio={channels:chans||direct.channels,sr:direct.sr};name=direct.name;
  }
  else if(key.startsWith('lib:')){
   const id=key.slice(4),slot=this.slotId('lib_'+id),loaded=this.donors.get(slot);
   if(loaded?.channels?.length){audio={channels:loaded.channels,sr:loaded.sr};name=loaded.name}
   else if(this.donorPreviewCache.has(id)){const c=this.donorPreviewCache.get(id);audio=c.audio;name=c.name}
   else{
    const acc=this.donorAccess();if(!acc?.load)return false;
    this.ed.setStatus('Loading donor preview…');
    try{
     const e=await acc.load(id),a=e.source?.sourceAsset,reg=e.selection?.fineLoopRange;
     const sliced=this.sliceDonorAudio(a,reg?.startSec,reg?.durationSec);
     if(!sliced)throw Error('Donor has no readable audio');
     audio={channels:sliced.channels,sr:sliced.sr};name=e.name||id;
     this.donorPreviewCache.set(id,{audio,name});/* up to 12 s each: keep the last 8 previewed library donors, not every one ever heard */
     while(this.donorPreviewCache.size>8)this.donorPreviewCache.delete(this.donorPreviewCache.keys().next().value);
    }catch(err){if(this.donorPreviewToken===token)this.notice('Donor preview failed: '+(err?.message||err),3000);return false}
   }
  }
  if(!audio||this.donorPreviewToken!==token)return false;
  try{
   this.ed.stopAudio?.({keepDonorPreview:true,keepContext:true});this.ed.options.stopSourcePreview?.();this.stopGridPreview();
   const len=audio.channels[0].length,sr=audio.sr||44100;
   const node=await this.playPreviewBuffer(audio.channels,sr,n=>{if(this.donorPreviewNode===n){this.donorPreviewNode=null;this.donorPreviewKey=null;this.syncDonorPreviewUI()}});
   if(!node){this.notice('Audio playback is unavailable in this browser.',2500);return false}
   if(this.donorPreviewToken!==token){try{node.stop();node.disconnect()}catch{}return false}
   this.donorPreviewNode=node;this.donorPreviewKey=key;
   this.syncDonorPreviewUI();
   this.ed.setStatus(`Previewing donor “${name}” (${(len/sr).toFixed(1)} s) · click ■ to stop.`);
   return true;
  }catch(err){
   if(this.donorPreviewToken===token){this.stopDonorPreview();this.notice('Donor preview failed: '+(err?.message||err),3000)}
   return false;
  }
 }
 closeDonorPopover(){
  if(this._donorPopOutside){document.removeEventListener('pointerdown',this._donorPopOutside,true);this._donorPopOutside=null}
  if(this._donorPopKey){document.removeEventListener('keydown',this._donorPopKey,true);this._donorPopKey=null}
  this.donorPopover?.remove();this.donorPopover=null;
  this.donorPickerBtn?.setAttribute('aria-expanded','false');
 }
 toggleDonorPopover(){
  if(this.donorPopover){this.closeDonorPopover();return}
  this.loadDonorLib();
  const pop=$('div',{class:'xwe-donor-popover',role:'listbox','aria-label':'Choose a Donor','data-xwe-donor-popover':'true'});
  this.donorPopover=pop;
  this.renderDonorPopover();
  document.body.append(pop);
  const r=this.donorPickerBtn?.getBoundingClientRect();
  if(r){
   const box=pop.getBoundingClientRect();
   const left=clamp(r.left,8,Math.max(8,(root.innerWidth||1200)-Math.max(260,box.width)-8));
   const below=(root.innerHeight||800)-r.bottom-8;
   const top=below>=180?r.bottom+4:Math.max(8,r.top-Math.min(320,box.height||220)-4);
   pop.style.left=left+'px';pop.style.top=top+'px';
  }
  this.donorPickerBtn?.setAttribute('aria-expanded','true');
  this._donorPopOutside=e=>{if(!pop.contains(e.target)&&!this.donorPickerBtn?.contains(e.target)&&!this.donorPlayBtn?.contains(e.target))this.closeDonorPopover()};
  this._donorPopKey=e=>{if(e.key==='Escape'){e.preventDefault();this.closeDonorPopover();this.donorPickerBtn?.focus?.()}};
  document.addEventListener('pointerdown',this._donorPopOutside,true);
  document.addEventListener('keydown',this._donorPopKey,true);
 }
 renderDonorPopover(){
  const pop=this.donorPopover;if(!pop)return;
  pop.replaceChildren();
  const groups=this.donorItems(),cur=this.currentDonorValue(),playing=!!this.donorPreviewNode;
  if(!groups.length){
   const empty=$('div',{class:'xwe-donor-pop-empty'},'No donors saved yet — capture from the purple mask, drag a rectangle (R), or open Library.');
   pop.append(empty);
  }else{
   for(const grp of groups){
    pop.append($('div',{class:'xwe-donor-pop-head'},grp.label));
    for(const it of grp.items){
     const row=$('div',{class:'xwe-donor-pop-row','data-selected':String(it.value===cur)});
     const isPlaying=playing&&this.donorPreviewKey===it.value;
     const playBtn=$('button',{type:'button',class:'xwe-donor-row-play','data-xwe-donor-row-preview':it.value,'aria-pressed':String(isPlaying),'aria-label':`Preview ${it.name}`,title:`Play / Stop preview of “${it.name}” before selecting`,onclick:e=>{e.stopPropagation();void this.previewDonor(it.value)}},isPlaying?'■':'▶');
     const pickBtn=$('button',{type:'button',class:'xwe-donor-row-pick','data-xwe-donor-row-pick':it.value,role:'option','aria-selected':String(it.value===cur),onclick:()=>{this.stopDonorPreview();this.closeDonorPopover();void this.selectDonor(it.value)}},it.label);
     row.append(playBtn,pickBtn);pop.append(row);
    }
   }
  }
  const foot=$('div',{class:'xwe-donor-pop-foot'});
  foot.append($('button',{type:'button',title:'Turn your current purple Loop Mask selection directly into a Donor in one click',onclick:()=>{this.closeDonorPopover();this.captureDonorFromMask()}},'+ Capture from Purple Mask'));
  pop.append(foot);
 }
 donorAccess(){
  if(root.__XenDonorAccess){this.attachDonorAccess();return root.__XenDonorAccess}
  const lib=root.__XenDonorLibrary;
  return lib?{list:()=>lib.list(),load:id=>lib.load(id),lastId:()=>null,active:()=>null}:null;
 }
 attachDonorAccess(){
  if(this._donorAccessUnsub||!root.__XenDonorAccess?.subscribe)return;
  this._donorAccessUnsub=root.__XenDonorAccess.subscribe(()=>{this.loadDonorLib(true)});
 }
 donorMaxSec(){return root.__XenDesktop?.isDesktop?30:12}
 sliceDonorAudio(asset,startSec,durationSec){
  const sr=Number(asset?.sampleRate)||0;
  const chans=asset?.channelCount>1&&asset.leftSamples&&asset.rightSamples?[asset.leftSamples,asset.rightSamples]:[asset?.monoSamples||asset?.leftSamples].filter(Boolean);
  if(!chans.length||!sr)return null;
  const st=Math.max(0,Math.floor((Number(startSec)||0)*sr)),dur=Number(durationSec)>0?Number(durationSec):chans[0].length/sr;
  const len=Math.min(chans[0].length-st,Math.round(Math.min(dur,this.donorMaxSec())*sr));
  if(len<16)return null;
  return {channels:chans.map(c=>c.slice(st,st+len)),sr,dur:len/sr};
 }
 syncActiveForgeDonor(fromEvent=false){
  if(this._activatingOwnDonor)return;
  const acc=this.donorAccess();if(!acc?.active)return;
  let act=null;try{act=acc.active()}catch{act=null}
  this.forgeActiveDonor=act;this.donorActiveId=act?.id||null;
  if(act?.id)this.donorLastId=act.id;
  if(!act?.source){
   if(fromEvent&&act?.id&&this.donorLib.some(e=>e.id===act.id))void this.selectDonor('lib:'+act.id);
   return;
  }
  const sliced=this.sliceDonorAudio(act.source,act.startSec,act.durationSec);if(!sliced)return;
  const libEntry=act.id?this.donorLib.find(e=>e.id===act.id):null;
  const slot=libEntry?this.slotId('lib_'+libEntry.id):'forge_active';
  const prev=this.donors.get(slot),same=prev&&prev.sourceRevision===act.sourceRevision&&prev.sr===sliced.sr&&prev.channels?.[0]?.length===sliced.channels[0].length;
  const name=libEntry?libEntry.name:(act.name||'Active Forge Donor');
  if(!same){
   this.donors.set(slot,{slot,name,kind:libEntry?'library':'forge',libId:libEntry?.id||null,sourceRevision:act.sourceRevision,channels:sliced.channels,sr:sliced.sr,band:null,timing:prev?.timing||'elastic',cents:prev?.cents||0,levelDb:prev?.levelDb||0,follow:prev?prev.follow:true,octave:prev?.octave||'exact',shape:prev?.shape||'formant',vibrato:prev?.vibrato||'song'});
   if(this.session?.donorSent)delete this.session.donorSent[slot];
  }else if(prev&&prev.name!==name){prev.name=name}
  if(fromEvent||!this.donorSlot){
   this.donorSlot=slot;this.stampPhase='stamping';
   if(fromEvent&&this.tool==='donor')this.notice(`Active Forge Donor synced: “${name}” (${sliced.dur.toFixed(1)} s) · ready to paint.`,3000);
  }
  const forgeUsed=this.donorSlot==='forge_active'||(this.session&&this.allSessionFieldNames(this.session).some(k=>k.startsWith('dn:forge_active:')));
  if(libEntry&&this.donors.has('forge_active')&&!forgeUsed)this.donors.delete('forge_active');
 }
 syncDonor(){
  const d=this.donors.get(this.donorSlot),acc=this.donorAccess(),fixedRoot=d?.follow===false||this.donorMode==='pulse';
  this.donorModes?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweDonorMode===this.donorMode)));
  this.donorTiming?.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.xweDonorTiming===(d?.timing||'elastic')));b.disabled=!d});
  this.donorFit?.sync(d);
  this.donorSliders?.forEach(x=>x.sync(d));if(this.donorMatch)this.donorMatch.disabled=!d||!fixedRoot;
  for(const [el,key,v] of [[this.donorFollow,'follow',d?.follow===false?'off':'on'],[this.donorShape,'shape',d?.shape||'formant'],[this.donorOct,'octave',d?.octave||'exact'],[this.donorVib,'vibrato',d?.vibrato||'song']])if(el){el.value=v;el.disabled=!d||(key==='follow'?this.donorMode==='pulse':fixedRoot)}
  this.donorCapBtn?.setAttribute('aria-pressed',String(this.tool==='donorExtract'));
  if(this.donorLibBtn){this.donorLibBtn.hidden=!acc?.openLibrary;this.donorLibBtn.setAttribute('aria-pressed',String(this.donorLibOpen))}
  this.fillDonorSelect();
  if(this.donorSave)this.donorSave.disabled=d?.kind!=='song'||!!this.extractBusy;
  if(this.donorForgeBtn){
   const access=root.__XenDonorAccess;
   this.donorForgeBtn.hidden=!access?.activate;
   this.donorForgeBtn.disabled=d?.kind!=='song'||!!this.extractBusy;
   this.donorForgeBtn.textContent=this.extractBusy?'Sending…':'Use in Forge';
  }
  if(this.donorBlend){const opts=[...this.donors.values()].filter(x=>x.slot!==this.donorSlot),sig=opts.map(x=>x.slot).join('|')+'#'+this.donorSlot;
   if(this.donorBlend.dataset.sig!==sig){this.donorBlend.dataset.sig=sig;this.donorBlend.replaceChildren($('option',{value:''},'no blend'),...opts.map(x=>$('option',{value:x.slot},'→ B: '+x.name)))}
   if(this.donorBlendSlot&&!opts.some(x=>x.slot===this.donorBlendSlot))this.donorBlendSlot=null;this.donorBlend.value=this.donorBlendSlot||'';this.donorBlend.disabled=!d||!opts.length}
  this.syncDonorChainUI();
 }
 fillDonorSelect(){
  const sel=this.donorSelect;if(!sel)return;
  const dk=this.donors.get(this.donorSlot),keep=dk?.kind==='library'?'lib:'+dk.libId:this.donorSlot;
  const activeMark=this.donorActiveId||this.donorLastId||'',forgeD=this.donors.get('forge_active');
  const sig=[...this.donors.values()].map(d=>d.slot+':'+d.name).join('|')+'#'+this.donorLib.map(e=>e.id+':'+(e.favorite?1:0)+':'+e.name).join('|')+'#'+activeMark;
  if(sel.dataset.sig!==sig){
   sel.dataset.sig=sig;
   sel.replaceChildren($('option',{value:''},this.donors.size||this.donorLib.length?'— choose a donor —':'no donor yet — open Library or capture (R)'));
   if(forgeD){const og=$('optgroup',{label:'Active in Forge'});og.append($('option',{value:forgeD.slot},'● '+forgeD.name));sel.append(og)}
   if(this.donorLib.length){const og=$('optgroup',{label:'Donor Library'});for(const e of this.donorLib){const pre=(e.id===activeMark?'● ':'')+(e.favorite?'★ ':'');og.append($('option',{value:'lib:'+e.id},pre+e.name))}sel.append(og)}
   const song=[...this.donors.values()].filter(d=>d.kind==='song');if(song.length){const og=$('optgroup',{label:'From this song'});for(const d of song)og.append($('option',{value:d.slot},d.name));sel.append(og)}
  }
  const v=keep&&[...sel.options].some(o=>o.value===keep)?keep:'';
  if(sel.value!==v)sel.value=v;
  if(this.donorPickerBtn){
   const opt=[...sel.options].find(o=>o.value===v);
   const txt=opt?.textContent||(this.donors.size||this.donorLib.length?'— choose a donor —':'no donor yet');
   this.donorPickerBtn.textContent=txt+' ▾';
   this.donorPickerBtn.dataset.hasDonor=String(!!v);
  }
  this.syncDonorPreviewUI();
  if(this.donorPopover)this.renderDonorPopover();
 }
 loadDonorLib(fromActiveEvent=false){
  const acc=this.donorAccess();if(!acc)return;
  Promise.resolve().then(()=>acc.list()).then(list=>{
   this.donorLib=(list||[]).map(e=>({id:e.id,name:e.name||e.id,favorite:!!e.favorite,sourceLabel:e.sourceLabel||''}));
   try{this.donorLastId=acc.lastId?.()||null}catch{this.donorLastId=null}
   this.syncActiveForgeDonor(fromActiveEvent);
   this.syncDonor();
  }).catch(e=>console.warn('[Spectral Paint] Donor Library unavailable:',e));
 }
 slotId(text){return String(text).replace(/[^A-Za-z0-9_-]/g,'_').slice(0,48)}
 async selectDonor(value){
  const tok=(this._donorSelectTok=(this._donorSelectTok||0)+1);
  if(!value){this.donorSlot=null;this.syncDonor();return}
  if(this.donors.has(value)){this.donorSlot=value;this.stampPhase='stamping';this.syncDonor();this.ed.setStatus('Donor “'+this.donors.get(value).name+'” · paint where its timbre should go.');return}
  if(!value.startsWith('lib:'))return;
  const id=value.slice(4),slot=this.slotId('lib_'+id),acc=this.donorAccess();if(this.donors.has(slot))return this.selectDonor(slot);if(!acc)return;
  this.ed.setStatus('Loading the donor from the Donor Library…');
  try{
   const e=await acc.load(id),a=e.source?.sourceAsset,reg=e.selection?.fineLoopRange;
   const sliced=this.sliceDonorAudio(a,reg?.startSec,reg?.durationSec);
   if(!sliced)throw Error('this donor has no readable audio');
   this.donors.set(slot,{slot,name:e.name||id,kind:'library',libId:id,channels:sliced.channels,sr:sliced.sr,band:null,timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
   if(this._donorSelectTok!==tok)return;
   this.donorSlot=slot;this.stampPhase='stamping';this.syncDonor();this.notice(`Donor “${e.name||id}” (${sliced.dur.toFixed(1)} s) · Elastic Fusion ready.`,3000);
  }catch(err){if(this._donorSelectTok===tok){this.notice('Donor could not be loaded: '+(err?.message||err),4000);this.syncDonor()}}
 }
 /** Encodes little-endian XEXT v1 binary payload for Desktop C++20 multi-core 3-band spectral isolation. */
 encodeNativeExtractPayload(excerpt,sr,a,b,region,opts={}){
  const chans=excerpt?.channels||[],C=Math.min(2,chans.length),exLen=chans[0]?.length||0;
  if(!C||!exLen)return null;
  const isLasso=region?.kind==='lasso'&&Array.isArray(region.points)&&region.points.length>=3;
  const pts=isLasso?region.points:[];
  const headerBytes=56,pcmBytes=C*exLen*4,ptBytes=pts.length*8;
  const buf=new ArrayBuffer(headerBytes+pcmBytes+ptBytes);
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  u8[0]=0x58;u8[1]=0x45;u8[2]=0x58;u8[3]=0x54; /* "XEXT" */
  dv.setUint32(4,1,true);
  let flags=8; /* bit3: threeBand (8192/4096/512) */
  if(opts.mono!==false)flags|=1;
  if(opts.normalize===true)flags|=2;
  if(isLasso)flags|=4;
  dv.setUint32(8,flags,true);
  dv.setUint32(12,C,true);
  dv.setFloat64(16,sr,true);
  dv.setInt32(24,Math.round(excerpt.start||0),true);
  dv.setInt32(28,exLen,true);
  dv.setInt32(32,Math.round(a),true);
  dv.setInt32(36,Math.round(b),true);
  dv.setFloat32(40,clamp(Number(opts.soft??.25),0,1),true);
  dv.setFloat32(44,clamp(Number(region?.u0??0),0,1),true);
  dv.setFloat32(48,clamp(Number(region?.u1??1),0,1),true);
  dv.setUint32(52,pts.length,true);
  let off=headerBytes;
  for(let c=0;c<C;c++){
   const f32=new Float32Array(buf,off,exLen);
   f32.set(chans[c]);
   off+=exLen*4;
  }
  for(let i=0;i<pts.length;i++){
   dv.setFloat32(off,Number(pts[i].frame)||0,true);
   dv.setFloat32(off+4,clamp(Number(pts[i].u)||0,0,1),true);
   off+=8;
  }
  return buf;
 }
 /** Desktop-only: asynchronously upgrades an extracted donor slot via C++20 3-band 8192/4096/512 isolation.
     Downstream preview/save/activate/render callers await d._hiResPromise so they always get the 3-band PCM. */
 upgradeDonorExtractNative(slot,excerpt,sr,a,b,region,opts={}){
  if(!root.__XenDesktop?.isDesktop||typeof root.fetch!=='function'||this._nativeExtractFailed)return null;
  const d=this.donors.get(slot);if(!d)return null;
  let payload=null;
  try{payload=this.encodeNativeExtractPayload(excerpt,sr,a,b,region,opts)}catch{return null}
  if(!payload)return null;
  const tok=String(root.__XenDesktop?.token||root.__xenDesktopToken||'');
  const p=root.fetch('/__xen_dsp_extract',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-xen-token':tok},body:payload}).then(async resp=>{
   if(!resp.ok){
    if(resp.status===404)this._nativeExtractFailed=true;
    return false;
   }
   if(resp.headers.get('x-xen-empty')==='1')return false;
   const ab=await resp.arrayBuffer();
   const outLen=Number(resp.headers.get('x-xen-frames'))||(b-a);
   const outCh=Math.max(1,Math.min(2,Number(resp.headers.get('x-xen-channels'))||(opts.mono!==false?1:excerpt.channels.length)));
   if(ab.byteLength<outCh*outLen*4)return false;
   const channels=[];
   for(let c=0;c<outCh;c++)channels.push(new Float32Array(ab,c*outLen*4,outLen).slice());
   const cur=this.donors.get(slot);
   if(!cur||cur!==d)return false;
   cur.channels=channels;cur.cache=null;cur._chainCache=null;cur._chainJob=null;cur.hiRes=true;cur.nativeEngine='cpp20-3band';
   if(this.session?.donorSent&&this.session.donorSent[slot]){
    delete this.session.donorSent[slot];
    if(this.allSessionFieldNames(this.session).some(k=>k.startsWith('dn:'+slot+':')))this.scheduleRender(0);
   }
   return true;
  }).catch(()=>false).finally(()=>{if(d._hiResPromise===p)d._hiResPromise=null});
  d._hiResPromise=p;
  return p;
 }
 /** Surgical Box capture: isolates the drawn time × frequency rectangle into clean, phase-coherent raw PCM audio
     (so preview, Donor Brush, Donor Library, and Forge Carrier Donor all receive the exact isolated timbre). */
 captureDonor(c){
  const ed=this.ed,doc=ed.doc,core=P(),sr=doc.sampleRate,a=this.geometry(c.x0,c.y0,c.lane),b=this.geometry(c.x1,c.y1,c.lane);
  const maxS=this.donorMaxSec();
  const f0=clamp(Math.round(Math.min(a.frame,b.frame)),0,doc.frames),f1=clamp(Math.min(Math.round(Math.max(a.frame,b.frame)),f0+sr*maxS),f0,doc.frames);
  const u0=clamp(Math.min(a.u,b.u),0,1),u1=clamp(Math.max(a.u,b.u),0,1);
  if(f1-f0<Math.max(core.HOP*4,Math.round(sr*.06))){
   this.notice('Extract Timbre: drag a wider Box (at least ~0.06 s), or click From Mask.',2800);return false;
  }
  const src=this.previewChannels()||doc.channels,lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),full=u1-u0>.97;
  let channels,nativeExcerpt=null;
  if(full){
   channels=src.slice(0,2).map(ch=>ch.slice(f0,f1));
   const fade=Math.min(Math.floor(channels[0].length/4),Math.max(16,Math.round(sr*.006)));
   for(const ch of channels)for(let i=0;i<fade;i++){const g=.5-.5*Math.cos(Math.PI*i/fade);ch[i]*=g;ch[ch.length-1-i]*=g}
   if(this.extractMono&&channels.length>1)channels=[core.extractMono(channels[0],channels[1])];
  }else{
   const pad=root.__XenDesktop?.isDesktop?8192:core.N,e0=Math.max(0,f0-pad),e1=Math.min(doc.frames,f1+pad);
   nativeExcerpt={start:e0,channels:src.slice(0,2).map(ch=>ch.subarray(e0,e1))};
   const res=core.extractRegion(nativeExcerpt,sr,f0,f1,{kind:'rect',u0,u1},{soft:this.extractSoft,mono:this.extractMono,normalize:false}/* DNA-BAND-01: keep the song's level (Resonance responds to it) */);
   if(res.empty||!res.channels){this.notice('The selected box is silent — drag over a visible sound in the spectrum.',3000);return false}
   channels=res.channels;
  }
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'',slot=this.slotId('song_'+n+'_'+Date.now());
  const dur=(f1-f0)/sr,name=`Box ${n} · ${dur.toFixed(2)}s${full?'':' · '+fmt(lo)+'–'+fmt(hi)+' Hz'}`;
  /* DNA-BAND-01: the captured band also limits what Resonance/Texture evaluate; without it the donor's gaps between its partials pull the carrier's own partials down */this.donors.set(slot,{slot,name,kind:'song',channels,sr,band:full?null:{lo,hi},isolated:!full,shapeKind:'rect',hzRange:{lo,hi},timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  if(!full&&nativeExcerpt)this.upgradeDonorExtractNative(slot,nativeExcerpt,sr,f0,f1,{kind:'rect',u0,u1},{soft:this.extractSoft,mono:this.extractMono,normalize:false});
  this.donorSlot=slot;this.stampPhase='stamping';
  this.lastExtractShape={kind:'rect',f0,f1,u0,u1,lane:c.lane??0,name};
  this.syncExtract();this.syncDonor();this.requestDraw();
  this.notice(`Extracted “${name}” (${channels.length>1?'Stereo':'Mono'}${!full&&root.__XenDesktop?.isDesktop?' · Hi-Res 3-Band':''}) · loaded into Donor Brush — click ▶ to hear, Paint →, Save to Library, or Use in Forge.`,4200);
  return true;
 }
 /** Surgical Freehand Lasso capture: rasterizes the arbitrary time-frequency polygon with smooth feathering
     and resynthesizes the exact isolated spectral content into clean, phase-coherent raw PCM audio. */
 captureDonorLasso(lasso){
  const ed=this.ed,doc=ed.doc,core=P(),sr=doc.sampleRate;
  if(!doc?.frames||!lasso?.points||lasso.points.length<3){this.notice('Extract Timbre Lasso: trace a closed region around a sound in the spectrum.',2800);return false}
  let f0=Infinity,f1=-Infinity,u0=1,u1=0;
  for(const p of lasso.points){
   if(p.frame<f0)f0=p.frame;if(p.frame>f1)f1=p.frame;
   if(p.u<u0)u0=p.u;if(p.u>u1)u1=p.u;
  }
  const maxS=this.donorMaxSec();
  f0=clamp(Math.floor(f0),0,doc.frames);
  f1=clamp(Math.min(Math.ceil(f1),f0+sr*maxS),f0,doc.frames);
  u0=clamp(u0,0,1);u1=clamp(u1,0,1);
  if(f1-f0<Math.max(core.HOP*4,Math.round(sr*.06))){
   this.notice('Extract Timbre Lasso: outline a slightly wider time span (at least ~0.06 s).',2800);return false;
  }
  const src=this.previewChannels()||doc.channels,pad=root.__XenDesktop?.isDesktop?8192:core.N,e0=Math.max(0,f0-pad),e1=Math.min(doc.frames,f1+pad);
  const excerpt={start:e0,channels:src.slice(0,2).map(ch=>ch.subarray(e0,e1))};
  const res=core.extractRegion(excerpt,sr,f0,f1,{kind:'lasso',points:lasso.points},{soft:this.extractSoft,mono:this.extractMono,normalize:false}/* DNA-BAND-01: keep the song's level (Resonance responds to it) */);
  if(res.empty||!res.channels){this.notice('The circled region is silent — trace around a visible sound in the spectrum.',3000);return false}
  const lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),dur=(f1-f0)/sr;
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'',slot=this.slotId('song_'+n+'_'+Date.now());
  const name=`Lasso ${n} · ${dur.toFixed(2)}s · ${fmt(lo)}–${fmt(hi)} Hz`;
  this.donors.set(slot,{slot,name,kind:'song',channels:res.channels,sr,band:u1-u0>.97?null:{lo,hi},isolated:true,shapeKind:'lasso',hzRange:{lo,hi},timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  this.upgradeDonorExtractNative(slot,excerpt,sr,f0,f1,{kind:'lasso',points:lasso.points,u0,u1},{soft:this.extractSoft,mono:this.extractMono,normalize:false});
  this.donorSlot=slot;this.stampPhase='stamping';
  this.lastExtractShape={kind:'lasso',points:lasso.points.map(p=>({frame:p.frame,u:p.u})),f0,f1,u0,u1,lane:lasso.lane??0,name};
  this.syncExtract();this.syncDonor();this.requestDraw();
  this.notice(`Extracted “${name}” (${res.channels.length>1?'Stereo':'Mono'}${root.__XenDesktop?.isDesktop?' · Hi-Res 3-Band':''}) · loaded into Donor Brush — click ▶ to hear, Paint →, Save to Library, or Use in Forge.`,4200);
  return true;
 }
 /** One-click capture of the current purple Loop Mask selection (up to 12 s Browser / 30 s Desktop) directly as a Donor */
 captureDonorFromMask(){
  const ed=this.ed,doc=ed.doc,core=P();if(!doc?.frames)return false;
  const sr=doc.sampleRate,sel=doc.selection||{start:0,end:0},maxS=this.donorMaxSec();
  let f0=Math.max(0,Math.round(sel.start||0)),f1=Math.min(doc.frames,Math.round(sel.end||0));
  if(f1<=f0){f0=0;f1=Math.min(doc.frames,Math.round(sr*maxS))}
  else if(f1-f0>sr*maxS){f1=f0+Math.round(sr*maxS)}
  if(f1-f0<Math.max(core.HOP*4,Math.round(sr*.06))){this.notice('Selection too short to capture as a donor (need at least ~0.06 s).',2800);return false}
  const src=this.previewChannels()||doc.channels;
  let channels=src.slice(0,2).map(ch=>ch.slice(f0,f1));
  const fade=Math.min(Math.floor(channels[0].length/4),Math.max(16,Math.round(sr*.006)));
  for(const ch of channels)for(let i=0;i<fade;i++){const g=.5-.5*Math.cos(Math.PI*i/fade);ch[i]*=g;ch[ch.length-1-i]*=g}
  if(this.extractMono&&channels.length>1)channels=[core.extractMono(channels[0],channels[1])];
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,slot=this.slotId('song_'+n+'_'+Date.now());
  const dur=(f1-f0)/sr,name=`Mask ${n} · ${(f0/sr).toFixed(2)}s +${dur.toFixed(2)}s`;
  this.donors.set(slot,{slot,name,kind:'song',channels,sr,band:null,isolated:false,shapeKind:'mask',timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  this.donorSlot=slot;this.stampPhase='stamping';
  this.lastExtractShape={kind:'rect',f0,f1,u0:0,u1:1,lane:0,name};
  this.syncExtract();this.syncDonor();this.requestDraw();
  this.notice(`Captured purple mask (${dur.toFixed(2)} s, ${channels.length>1?'Stereo':'Mono'}) · loaded into Donor Brush — ▶ to hear, Paint →, Save to Library, or Use in Forge.`,4000);
  return true;
 }
 /** the donor audio at the session rate (linear resampling — the brush reads spectra, not sample-exact audio) */
 donorAt(d,sr){
  if(d.sr===sr)return d.channels;if(d.cache?.sr===sr)return d.cache.ch;
  const r=d.sr/sr,n=Math.floor(d.channels[0].length/r),ch=d.channels.map(c=>{const o=new Float32Array(n);for(let i=0;i<n;i++){const x=i*r,j=x|0,f=x-j;o[i]=c[j]*(1-f)+(c[j+1]??c[j])*f}return o});
  d.cache={sr,ch};return ch;
 }
 /** Runs a Donor clip through the active Offline Effect Chain when Donor Brush FX Chain is enabled (cached per donor + sr + chain signature) */
 ensureDonorChainAudio(d,sr){
  const sig=this.donorChainSig();
  const base=this.donorAt(d,sr);
  if(!sig)return Promise.resolve(base);
  if(d._chainCache?.sr===sr&&d._chainCache?.sig===sig)return Promise.resolve(d._chainCache.ch);
  if(d._chainJob?.sr===sr&&d._chainJob?.sig===sig)return d._chainJob.p;
  const dsp=root.__XenWaveDSPW01,core=P();
  if(!dsp?.render||!core)return Promise.resolve(base);
  const maxLen=Math.round(this.donorMaxSec()*sr),minLen=core.N*2;
  const chans=base.map(c=>{
   const src=c.length>maxLen?c.subarray(0,maxLen):c;
   return src.length>=minLen?Float32Array.from(src):Float32Array.from({length:minLen},(_,i)=>src[i%src.length]||0);
  });
  const len=chans[0].length,nodes=this.chainDspNodes('__chain__',0,len);
  if(!nodes.length){d._chainCache={sr,sig,ch:base};return Promise.resolve(base)}
  const p=dsp.render({jobId:'spdnfx-'+(++this.job),documentId:this.ed.doc?.id||'donor',revision:this.ed.doc?.revision||0,sampleRate:sr,channels:chans,range:{start:0,end:len},nodes,tailMode:'truncate'}).then(res=>{
   const out=res.channels.slice(0,chans.length).map(c=>c.length===len?Float32Array.from(c):Float32Array.from(c.subarray(0,len)));
   d._chainCache={sr,sig,ch:out};
   if(d._chainJob?.sig===sig)d._chainJob=null;
   return out;
  }).catch(err=>{
   console.warn('[Spectral Paint] Donor Offline Chain failed:',err);
   if(d._chainJob?.sig===sig)d._chainJob=null;
   return base;
  });
  d._chainJob={sr,sig,p};
  return p;
 }
 /** Ensures all painted donors have their native 3-band isolation + Offline-Chain-processed PCM ready before renderNow() sends them to the worker */
 donorsReady(){
  const s=this.session,sig=this.donorChainSig();
  if(!s)return null;
  const slots=new Set();
  for(const n of this.allSessionFieldNames(s))if(n.startsWith('dn:'))slots.add(n.split(':')[1]);
  const waitHiRes=[],needChain=[];
  for(const slot of slots){
   const d=this.donors.get(slot);if(!d)continue;
   if(d._hiResPromise)waitHiRes.push(d._hiResPromise);
   if(sig&&!(d._chainCache?.sr===s.sr&&d._chainCache?.sig===sig))needChain.push(d);
  }
  if(!waitHiRes.length&&!needChain.length)return null;
  return Promise.all(waitHiRes).then(()=>needChain.length?Promise.all(needChain.map(d=>this.ensureDonorChainAudio(d,s.sr))):true).then(()=>true);
 }
 /** the donors painted in this session go to the worker once per session window (prepDonor analyses them at the session rate) */
 sendDonorSlot(s,slot){
  if(!s||!slot)return;
  const sig=this.donorChainSig(),sentKey=sig||'__dry__';
  s.donorSent||(s.donorSent={});if(s.donorSent[slot]===sentKey)return;
  const d=this.donors.get(slot),core=P();if(!d||!core)return;
  const maxLen=Math.round(this.donorMaxSec()*s.sr),minLen=core.N*2,highRes=!!root.__XenDesktop?.isDesktop;
  const srcChans=(sig&&d._chainCache?.sr===s.sr&&d._chainCache?.sig===sig)?d._chainCache.ch:this.donorAt(d,s.sr);
  const ex={start:0,channels:srcChans.map(c=>{
   const src=c.length>maxLen?c.subarray(0,maxLen):c;
   return src.length>=minLen?src:Float32Array.from({length:minLen},(_,i)=>src[i%src.length]||0);
  })};
  if(this.worker)this.worker.postMessage({kind:'donor',id:s.id,slot,excerpt:ex,sampleRate:s.sr,band:d.band,highRes});
  else{s.analysis.donors=s.analysis.donors||{};s.analysis.donors[slot]=core.prepDonor(ex,s.sr,d.band,{highRes})}
  s.donorSent[slot]=sentKey;
 }
 sendDonors(s){
  for(const n of this.allSessionFieldNames(s)){if(!n.startsWith('dn:'))continue;this.sendDonorSlot(s,n.split(':')[1])}
 }
 donorCfg(s){
  const out={},useWorker=!!this.worker;let sk=s.skel&&s.skelId===s.id?s.skel:null;
  const comp=this.compositeFields(s);
  for(const n of Object.keys(comp)){if(!n.startsWith('dn:'))continue;const slot=n.split(':')[1],d=this.donors.get(slot);if(!d||out[slot])continue;
   const fol=d.follow!==false,tm=d.timing||'elastic',wantsSkel=fol||tm==='elastic'||tm==='notes';
   if(wantsSkel&&!sk&&!useWorker)sk=this.skel();
   const needSkel=wantsSkel&&!sk&&useWorker;
   const onsets=tm==='hits'?this.hitOnsets(s):(tm==='elastic'||tm==='notes')?(sk?.notes?sk.onsets:(needSkel?null:this.hitOnsets(s))):null;
   out[slot]={timing:tm,fitFrom:d.fitFrom,fitTo:d.fitTo,fitBend:d.fitBend,cents:d.cents,levelDb:d.levelDb,anchor:s.donorAnchor?.[slot]??0,follow:fol,octave:d.octave||'exact',shape:d.shape||'formant',vibrato:d.vibrato||'song',needSkel,skel:fol&&sk?{f0:sk.f0,w:sk.w,vAmp:sk.vAmp,vid:sk.vid,age:sk.age,noteLen:sk.noteLen,maxNotes:sk.maxNotes}:null,flux:sk?.flux||null,onsets}}
  return out;
 }
 /** Request partials + carrier skeleton asynchronously from the worker's already-computed session analysis (0 ms main-thread block, zero duplicate FFT). */
 requestSkeleton(s){
  if(!s||(s.skel&&s.skelId===s.id)||s.skelPending)return;
  if(this.workerOK()){s.skelPending=true;this.worker.postMessage({kind:'skel',id:s.id});return}
  if(!this.stroke)this.skel();
 }
 /** the carrier skeleton of the session window (its notes per column, from the partial tracks of the original) */
 skel(){const s=this.session;if(!s)return null;if(s.skel&&s.skelId===s.id)return s.skel;s.skel=P().skeleton(this.tracks(),s.lay.frames);s.skelId=s.id;s.voices=null;return s.skel}
 /** the skeleton as continuous voices (grouped by persistent voiceId across glissandos, chords & portamentos) → [{id, m0, m1, ms, f0}] */
 voices(){
  const s=this.session;if(!s)return [];
  const sk=s.skel&&s.skelId===s.id?s.skel:null;
  if(!sk){this.requestSkeleton(s);return []}
  if(s.voices)return s.voices;const M=s.lay.frames,NN=sk.maxNotes,byId=new Map();
  for(let m=0;m<M;m++)for(let j=0;j<NN;j++){
   const idx=m*NN+j,f=sk.f0[idx],id=sk.vid[idx];if(!(f>0)||!(id>0))continue;
   let v=byId.get(id);if(!v){v={id,m0:m,m1:m,ms:[],f0:[]};byId.set(id,v)}
   v.m1=m;v.ms.push(m);v.f0.push(f);
  }
  s.voices=[...byId.values()].filter(v=>v.f0.length>=3);return s.voices;
 }
 /** the song's skeleton for aiming: its notes as pink lines (the voice the stroke follows brighter) */
 drawVoices(ctx,W,H,k,cachedRect=null){
  const s=this.session;if(!s)return;
  if(!(s.skel&&s.skelId===s.id)){this.requestSkeleton(s);return}
  const core=P(),doc=this.ed.doc,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv(),stereo=doc.channels.length===2,laneH=stereo?H/2:H,vs=this.voices();
  const X=c=>(s.lay.first+c*core.HOP+core.N/2-v.start)/span*W,Y=(hz,ln)=>ln*laneH+(1-(core.hzToU(hz,s.sr)-f.lo)/(f.hi-f.lo))*laneH,cur=null;
  ctx.save();ctx.lineCap='round';
  for(const vo of vs){const mEnd=vo.m1!=null?vo.m1:vo.m0+vo.f0.length;if(X(mEnd)<0||X(vo.m0)>W)continue;const on=vo===cur;
   for(let ln=0;ln<(stereo?2:1);ln++){ctx.beginPath();vo.f0.forEach((hz,i)=>{const col=vo.ms?vo.ms[i]:vo.m0+i,x=X(col),y=Y(hz,ln);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.setLineDash([6*k,3*k]);ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=2*k;ctx.strokeStyle=on?'rgba(249,168,212,1)':'rgba(249,168,212,.85)';ctx.lineWidth=(on?2.4:1.7)*k;ctx.stroke();ctx.setLineDash([])}}
  if(this.hover){/* which of the song's notes the brush reaches here: its partials inside the brush follow those notes */
   const g=this.geometry(this.hover.x,this.hover.y,null,cachedRect),b=this.brushAt(g),R=core.ROWS,du=b.rr/(R-1)*Math.max(.1,this.roundness),ns=this.notesInBrush(Math.round(b.col),g.u-du,g.u+du);
   const fmt=hz=>hz>=1000?(hz/1000).toFixed(2)+' kHz':hz.toFixed(0)+' Hz';
   const dk=this.donors.get(this.donorSlot),dTag=dk?`${this.donorMode} · ${dk.name.slice(0,22)} · `:'';
   const noteTxt=dk?.follow===false?'keep donor root':(ns.length?'follows '+ns.map(fmt).join(' + '):'no note here — body only');
   const ky=H/Math.max(1,g.rect.height);
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='top';
   ctx.fillText(dTag+noteTxt,(this.hover.x-g.rect.left)*k+8*k,(this.hover.y-g.rect.top)*ky+6*k)}
  ctx.restore();
 }
 /** the song's notes inside the brush at a column: those with a partial (n ≤ 16) within the brush's frequency span */
 notesInBrush(col,uLo,uHi){const s=this.session,sk=s?.skel&&s.skelId===s.id?s.skel:null,core=P();if(!sk||col<0||col>=s.lay.frames)return [];const lo=core.uToHz(uLo,s.sr),hi=core.uToHz(uHi,s.sr),out=[];
  for(let j=0;j<sk.maxNotes;j++){const f=sk.f0[col*sk.maxNotes+j];if(!(f>0))continue;for(let h=1;h<=16;h++){const p=h*f;if(p>hi*1.03)break;if(p>=lo*.97){out.push(f);break}}}return out}
 /** attacks of the song in the session window (energy flux of the original, peaks), per column: the column of the last attack */
 hitOnsets(s){
  if(s.hits&&s.hitsId===s.id)return s.hits;const core=P(),doc=s.doc,M=s.lay.frames,N=core.N,lv=new Float64Array(M),out=new Int32Array(M).fill(-1);
  for(let c=0;c<M;c++){const t0=Math.max(0,Math.round(s.lay.first+c*core.HOP)),t1=Math.min(doc.frames,t0+N);let e=0;for(const x of doc.channels)for(let i=t0;i<t1;i+=8)e+=x[i]*x[i];lv[c]=Math.log(1e-12+e)}
  const fl=new Float64Array(M);for(let c=1;c<M;c++)fl[c]=Math.max(0,lv[c]-lv[c-1]);let mx=0;for(const v of fl)mx=Math.max(mx,v);
  let last=-1,lastHit=-99;for(let c=0;c<M;c++){if(fl[c]>.35*mx&&fl[c]>=fl[c-1]&&fl[c]>=(fl[c+1]||0)&&c-lastHit>4){last=c;lastHit=c}out[c]=last}
  s.hits=out;s.hitsId=s.id;return out;
 }
 async saveDonorToLibrary(){
  const d=this.donors.get(this.donorSlot),acc=root.__XenDonorAccess;if(!d||d.kind!=='song'||!acc?.save||this.extractBusy)return false;
  const cleanName=String(this.extractNameInput?.value||d.name||'Spectral Extract').trim().replace(/\s+·\s+/g,' ').slice(0,60)||'Spectral Extract';
  d.name=cleanName;
  this.extractBusy=true;this.syncExtract();this.syncDonor();
  try{
   if(d._hiResPromise){try{await d._hiResPromise}catch{}}
   this.ed.setStatus('Saving the isolated timbre to the Donor Library…');
   await acc.save(cleanName,{channels:d.channels,sampleRate:d.sr,label:cleanName});
   this.notice('Saved to Donor Library: “'+cleanName+'” — available in Donor Brush, Donor Library, Dual Donor Assembly, and Forge.',3800);
   this.loadDonorLib();
   return true;
  }catch(err){
   this.notice('Could not save to the Donor Library: '+(err?.message||err),4000);
   return false;
  }finally{this.extractBusy=false;this.syncExtract();this.syncDonor()}
 }
 /** Directly activates the extracted raw timbre PCM as the live Forge Carrier Donor (no scrolling down to Extract Timbre). */
 async activateDonorInForge(){
  const d=this.donors.get(this.donorSlot),acc=root.__XenDonorAccess;if(!d||!d.channels?.length||!acc?.activate||this.extractBusy)return false;
  const cleanName=String(this.extractNameInput?.value||d.name||'Spectral Extract').trim().slice(0,60)||'Spectral Extract';
  if(d.kind==='song')d.name=cleanName;
  this.extractBusy=true;this._activatingOwnDonor=true;this.syncExtract();this.syncDonor();
  try{
   if(d._hiResPromise){try{await d._hiResPromise}catch{}}
   this.ed.setStatus(`Analyzing “${cleanName}” for Forge Carrier Donor…`);
   const ok=await acc.activate(cleanName,{channels:d.channels,sampleRate:d.sr,label:cleanName});
   if(ok)this.notice(`Forge Donor activated: “${cleanName}” — ready for Carrier figures and Donor Workshop.`,3800);
   return !!ok;
  }catch(err){
   this.notice('Could not activate Forge Donor: '+(err?.message||err),4000);
   return false;
  }finally{this.extractBusy=false;this._activatingOwnDonor=false;this.syncExtract();this.syncDonor()}
 }
 /** Blend to B: the stroke just painted fades from donor A (its start) to donor B (its end), by column along the stroke's direction */
 blendDonorStroke(st){
  const s=this.session,A=this.donorSlot,B=this.donorBlendSlot;if(!s||!A||!B||A===B||!this.donors.has(B))return;
  const md=this.donorMode,na='dn:'+A+':'+md,nb='dn:'+B+':'+md;this.ensureFields([nb]);const F=s.fields,R=P().ROWS,cols=[...st.base.keys()];if(!cols.length)return;
  const cStart=Math.round(this.brushAt(this.geometry(st.start.x,st.start.y,st.lane)).col),cEnd=Math.round(this.brushAt(this.geometry(st.last.x,st.last.y,st.lane)).col),span=cEnd-cStart||1;
  for(const c of cols){const t=clamp((c-cStart)/span,0,1),base=st.base.get(c),o=c*R;
   for(const ch of st.chans){const a=F[na][ch],b=F[nb][ch],ba=base[na]?.[ch],bb=base[nb]?.[ch];for(let r=0;r<R;r++){const add=a[o+r]-(ba?ba[r]:0);if(add<=0)continue;a[o+r]=(ba?ba[r]:0)+add*(1-t);b[o+r]=Math.min(1,(bb?bb[r]:0)+add*t)}}}
  s.version++;
 }
 donorParamChanged(){const s=this.session;this.syncDonor();if(!s||!this.allSessionFieldNames(s).some(n=>n.startsWith('dn:'+this.donorSlot+':')))return;if(this.donorTimer)root.clearTimeout(this.donorTimer);this.donorTimer=root.setTimeout(()=>{this.donorTimer=0;if(this.session!==s)return;s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0)},120)}
 /** main pitch: among the strong partial tracks (≥ 30 % of the strongest), the lowest */
 /** main pitch: the f0 whose multiples explain most of the partial weight (candidates: strong partials ÷ 1…8) minus a penalty for every
     harmonic it predicts (up to the highest strong partial) that has no partial at all — so neither a sub-octave (predicts gaps) nor an
     upper octave (leaves partials unexplained) wins */
 mainPitch(tracks){
  if(!tracks.length)return 0;const w=t=>t.a.reduce((x,y)=>x+y,0),mx=Math.max(...tracks.map(w)),strong=tracks.filter(t=>w(t)>=.05*mx),present=tracks.filter(t=>w(t)>=.005*mx);
  const top=Math.max(...strong.map(t=>t.med)),meanW=strong.reduce((a,t)=>a+w(t),0)/strong.length,near=(f,f0,n)=>Math.abs(1200*Math.log2(f/(n*f0)))<30;
  const score=f0=>{let s=0;for(const t of strong){const n=Math.round(t.med/f0);if(n>=1&&n<=60&&near(t.med,f0,n))s+=w(t)}
   let miss=0;for(let n=1;n*f0<=top*1.02&&n<=60;n++)if(!present.some(t=>near(t.med,f0,n)))miss++;return s-.5*meanW*miss};
  let best=-Infinity,bf=0;for(const t of strong.filter(t=>w(t)>=.3*mx))for(let n=1;n<=12;n++){const f=t.med/n;if(f<40)break;const v=score(f);if(v>best+1e-9){best=v;bf=f}}
  return bf;
 }
 donorTracks(d,sr){
  if(d.tracksCache?.sr===sr)return d.tracksCache.tr;
  const core=P(),ch=this.donorAt(d,sr),tr=core.partials(core.analyze({start:0,channels:ch.slice(0,2)},sr,0,ch[0].length));
  d.tracksCache={sr,tr};return tr;
 }
 matchDonorPitch(){
  const d=this.donors.get(this.donorSlot),s=this.session;if(!d)return;
  const fD=this.mainPitch(this.donorTracks(d,this.ed.doc.sampleRate));
  let tr=s?this.tracks():[];if(s&&this.lastDonorCol!=null)tr=tr.filter(t=>t.m0<=this.lastDonorCol+40&&t.m0+t.f.length>=this.lastDonorCol-40);
  const fC=this.mainPitch(tr);if(!fD||!fC){this.notice('Match: no clear pitch found '+(fD?'in your sound here':'in the donor')+'.',3000);return}
  let c=1200*Math.log2(fC/fD);c-=1200*Math.round(c/1200);d.cents=Math.round(c);this.notice(`Match: donor ${fD.toFixed(1)} Hz → ${(fD*Math.pow(2,d.cents/1200)).toFixed(1)} Hz (your sound ${fC.toFixed(1)} Hz, octave-equivalent).`,3500);this.donorParamChanged();
 }
 /* ---------- Partial (O): partials as objects ---------- */
 buildPartialGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-partials',role:'group','aria-label':'Partials','data-xwe-partial-group':'true'});
  this.pInfo=$('span',{class:'xwe-paint-value','data-xwe-partial-info':'true'});
  const sl=(label,key,min,max,step,fmt,title)=>{const w=$('label',{class:'xwe-paint-slider',title}),inp=$('input',{type:'range',min,max,step,'data-xwe-partial-param':key}),out=$('span',{class:'xwe-paint-value'});
   let dragging=false;
   const flush=()=>{if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}this.rewritePartials()};
   inp.value=String(this[key]);out.textContent=fmt(this[key]);
   inp.addEventListener('pointerdown',()=>{dragging=true});
   inp.addEventListener('pointerup',()=>{if(dragging){dragging=false;flush()}});
   inp.addEventListener('pointercancel',()=>{if(dragging){dragging=false;flush()}});
   inp.addEventListener('change',()=>{dragging=false;flush()});
   inp.addEventListener('input',()=>{
    this[key]=Number(inp.value);out.textContent=fmt(this[key]);this.requestDraw();
    if(dragging){if(this._pSliderTimer)root.clearTimeout(this._pSliderTimer);this._pSliderTimer=root.setTimeout(()=>{this._pSliderTimer=0;this.rewritePartials()},110)}
    else flush();
   });
   w.append($('span',{class:'xwe-paint-label'},label),inp,out);w.sync=()=>{inp.value=String(this[key]);out.textContent=fmt(this[key])};return w};
  this.pSliders=[sl('Level','pLevel',-36,12,.5,v=>(v>0?'+':'')+v.toFixed(1)+' dB','Level of the grabbed partials'),sl('Detune','pCents',-1200,1200,1,v=>(v>0?'+':'')+Math.round(v)+' ct','Retune the grabbed partials in cents (or drag a grabbed partial up / down)'),
   sl('Snap','pSnap',0,1,.01,v=>Math.round(v*100)+' %','Xen-Snap: pull each grabbed partial to the nearest step of the chosen tuning (100 % = exactly on it)'),
   sl('Donor','pDonor',0,1,.01,v=>Math.round(v*100)+' %','Donor overtones: give the grabbed partials the harmonic level profile of the donor chosen in the Donor tool (U) — partial n gets the level of the donor\'s n-th harmonic, level-neutral over the grabbed partials')];
  this.pEdoSel=$('select',{class:'xwe-paint-select','data-xwe-partial-edo':'true',title:'Tuning for Xen-Snap: an equal division of the octave (A4 = 440 Hz) or the harmonic series of the lowest grabbed partial'});
  for(const v of ['5','7','9','10','11','12','13','14','15','16','17','19','22','24','31','41','53'])this.pEdoSel.append($('option',{value:v},v+'-EDO'));this.pEdoSel.append($('option',{value:'harm'},'Harmonics'));
  this.pEdoSel.value=this.pEdo;this.pEdoSel.addEventListener('change',()=>{this.pEdo=this.pEdoSel.value;this.pEdoSel.blur();this.rewritePartials()});
  g.append(this.pInfo,...this.pSliders,this.pEdoSel,$('button',{type:'button',title:'Mute the grabbed partials',onclick:()=>{this.pLevel=-36;this.pSliders[0].sync();this.rewritePartials()}},'Mute'),$('button',{type:'button',title:'Let go of the grabbed partials (their edit stays)',onclick:()=>this.selectPartials(new Set())},'Release'));
  return g;
 }
 syncPartials(){
  const s=this.session,n=this.pSel.size;
  if(this.pInfo){
   if(n)this.pInfo.textContent=`${n} partial${n>1?'s':''} grabbed · drag ↕`;
   else if(s?.tracks)this.pInfo.textContent=`${s.tracks.length} partials · hover & click (Alt: family)`;
   else if(s?.skelPending)this.pInfo.textContent='Analyzing partials…';
   else this.pInfo.textContent='hover or click a partial';
  }
  this.pSliders?.forEach(x=>x.sync());
 }
 /** Prepares session + computes partial tracks asynchronously in the worker so lines & hover feedback appear immediately on tool activation (0 ms main-thread freeze). */
 ensurePartialsReady(){
  if(this.tool!=='partial'||!this.ed.doc||!this.painting())return;
  const view=this.activeViewport(),mid=view?Math.round((view.start+view.end)/2):null;
  const s=this.session&&sameAudioDoc(this.session.doc,this.ed.doc)?this.session:this.ensureSession(mid,0);
  if(!s)return;
  if(s.tracks&&s.tracksId===s.id)return;
  this.requestSkeleton(s);
  this.syncPartials();
 }
 /** the session's partial tracks (computed once per session window, from the original audio of the window) */
 tracks(){
  const s=this.session;if(!s)return [];if(s.tracks&&s.tracksId===s.id)return s.tracks;
  const core=P();s.tracks=core.partials(s.analysis||core.analyze(s.excerpt,s.sr,s.a,s.b));s.tracksId=s.id;this._tracksCache=null;this.syncPartials();return s.tracks;
 }
 /** Lazy cached normalized log-frequency array per track (eliminates tens of thousands of Math.log calls per hover frame). */
 trackU(t,sr){
  if(t._u&&t._uSr===sr)return t._u;
  const core=P(),arr=new Float32Array(t.f.length);
  for(let i=0;i<t.f.length;i++)arr[i]=t.a[i]?core.hzToU(t.f[i],sr):-1;
  t._u=arr;t._uSr=sr;return arr;
 }
 selectedRootHz(){
  const s=this.session;if(!s?.tracks||!this.pSel.size)return 0;
  let f0=Infinity;
  for(const t of s.tracks)if(this.pSel.has(t.id)&&t.med<f0)f0=t.med;
  return Number.isFinite(f0)?f0:0;
 }
 partialShiftCents(t,f0){
  if(!this.pSel.has(t.id))return 0;
  return this.pCents+this.pSnap*this.snapCents(t,f0||t.med);
 }
 /** Forgiving, shifted-frequency hit test across a ±2-column horizontal window so moved partials, thin lines, and 1-frame dropouts stay effortlessly grabbable. */
 partialHitAt(g,opts={}){
  const s=this.session;if(!s?.tracks?.length||!g)return null;
  const core=P(),L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),b=this.brushAt(g),col0=Math.round(b.col),uPtr=g.u,pxPerU=1/Math.max(1e-9,g.uPerPx);
  const f0=this.selectedRootHz(),preferSel=opts.preferSelected!==false;
  const maxUnsPx=opts.maxPx||14,maxSelPx=opts.maxSelPx||18;
  const dcOrder=[0,-1,1,-2,2];
  let best=null,bestScore=Infinity;
  for(const t of s.tracks){
   const mEnd=t.m0+t.f.length;
   if(col0<t.m0-2||col0>=mEnd+2)continue;
   const isSel=this.pSel.has(t.id);
   const du=isSel?(this.partialShiftCents(t,f0)/1200*Math.LN2/L):0;
   const uArr=this.trackU(t,s.sr);
   const limit=isSel?maxSelPx:maxUnsPx;
   let hitIdx=-1,hitDc=0,hitDist=Infinity,hitU=0;
   for(let k=0;k<dcOrder.length;k++){
    const dc=dcOrder[k],i=col0+dc-t.m0;
    if(i<0||i>=t.f.length||!t.a[i])continue;
    const uLine=uArr[i]+du;
    const dyPx=Math.abs(uLine-uPtr)*pxPerU;
    if(dyPx<hitDist){hitDist=dyPx;hitIdx=i;hitDc=dc;hitU=uLine;if(dc===0&&dyPx<=3)break}
   }
   if(hitIdx<0||hitDist>limit)continue;
   const score=hitDist+Math.abs(hitDc)*1.25-(preferSel&&isSel?3:0);
   if(score<bestScore){
    bestScore=score;
    const shiftCt=isSel?this.partialShiftCents(t,f0):0;
    best={track:t,isSel,distPx:hitDist,u:hitU,hz:t.f[hitIdx]*Math.pow(2,shiftCt/1200),col:t.m0+hitIdx,shiftCt};
   }
  }
  return best;
 }
 trackAt(g){return this.partialHitAt(g)?.track||null}
 /** the harmonic family of a partial: overlapping tracks forming the harmonic series n · f0 (± 32 cents).
     Works whether you Alt-click the fundamental OR an overtone (auto-detects a lower overlapping fundamental when it yields a richer harmonic series). */
 familyOf(t0){
  const tracks=this.tracks(),a0=t0.m0,b0=t0.m0+t0.f.length;
  const overlap=tracks.filter(t=>t.m0<b0&&t.m0+t.f.length>a0);
  const collect=f0=>{
   const out=new Set();
   for(const t of overlap){
    const n=Math.round(t.med/f0);
    if(n>=1&&n<=40&&Math.abs(1200*Math.log2(t.med/(n*f0)))<32)out.add(t.id);
   }
   return out;
  };
  let best=collect(t0.med);best.add(t0.id);
  let bestF0=t0.med;
  for(const cand of overlap){
   if(cand.med>=t0.med*.98)continue;
   const k=Math.round(t0.med/cand.med);
   if(k<2||k>12||Math.abs(1200*Math.log2(t0.med/(k*cand.med)))>=32)continue;
   const fam=collect(cand.med);
   if(!fam.has(t0.id)||fam.size<3)continue;
   if(fam.size>best.size||(fam.size===best.size&&cand.med<bestF0)){best=fam;bestF0=cand.med}
  }
  return best;
 }
 /** Updates cached hover hit + Harmonic Family preview + OS cursor state on the canvas. */
 syncPartialHover(cachedRect=null){
  if(this.tool!=='partial'||!this.painting()||!this.hover){this._pHover=null;this.syncPartialCursor();return null}
  const s=this.session;
  if(!s?.tracks?.length){this._pHover=null;this.syncPartialCursor();return null}
  const g=this.geometry(this.hover.x,this.hover.y,null,cachedRect);
  const alt=!!this.hover.alt,shift=!!this.hover.shift;
  const hit=this.partialHitAt(g,{preferSelected:!alt&&!shift});
  if(!hit){this._pHover=null;this.syncPartialCursor();return null}
  let famIds=null,famF0=hit.track.med;
  if(alt){
   if(this._pHover&&this._pHover.track.id===hit.track.id&&this._pHover.alt&&this._pHover.famIds){
    famIds=this._pHover.famIds;famF0=this._pHover.famF0;
   }else{
    famIds=this.familyOf(hit.track);
    let minF=Infinity;
    for(const t of s.tracks)if(famIds.has(t.id)&&t.med<minF)minF=t.med;
    if(Number.isFinite(minF))famF0=minF;
   }
  }
  this._pHover={...hit,alt,shift,famIds,famF0,g};
  this.syncPartialCursor();
  return this._pHover;
 }
 syncPartialCursor(){
  const canvas=this.targetCanvas();
  const other=this.isScratch()?this.ed.options.detailCanvas:this.ed.scratchCanvas;
  if(other&&other.dataset.xwePartialCursor!==undefined)delete other.dataset.xwePartialCursor;
  const htmlEl=typeof document!=='undefined'?document.documentElement:null;
  if(this._partialDragging){
   if(canvas&&canvas.dataset.xwePartialCursor!=='dragging')canvas.dataset.xwePartialCursor='dragging';
   if(htmlEl&&htmlEl.dataset.xwePartialDragging!=='true')htmlEl.dataset.xwePartialDragging='true';
   return;
  }
  if(htmlEl&&htmlEl.dataset.xwePartialDragging!==undefined)delete htmlEl.dataset.xwePartialDragging;
  if(!canvas)return;
  if(this.tool!=='partial'||!this.painting()||!this._pHover){
   if(canvas.dataset.xwePartialCursor!==undefined)delete canvas.dataset.xwePartialCursor;
   return;
  }
  const h=this._pHover;
  const mode=(h.isSel&&!h.shift&&!h.alt)?'grab':(h.alt?'family':'pick');
  if(canvas.dataset.xwePartialCursor!==mode)canvas.dataset.xwePartialCursor=mode;
 }
 selectPartials(set){this.pSel=set;this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.syncPartials();this.syncPartialHover();this.sync();this.requestDraw()}
 /** cents from a partial's median to the nearest step of the chosen tuning */
 snapCents(t,f0){
  if(this.pEdo==='harm'){const n=Math.max(1,Math.round(t.med/f0));return 1200*Math.log2(n*f0/t.med)}
  const step=1200/Number(this.pEdo),c=1200*Math.log2(t.med/440);return Math.round(c/step)*step-c;
 }
 /** writes Level / Detune / Snap of the grabbed partials as ONE undo step that is replaced while the sliders move (live) */
 rewritePartials(){
  const s=this.session;if(!s||!this.pSel.size)return;
  if(this.pEdit&&this.undoStack.at(-1)===this.pEdit){this.writeEntry(this.pEdit,'before');this.undoStack.pop()}
  this.pEdit=null;
  if(!this.pLevel&&!this.pCents&&!this.pSnap&&!this.pDonor){this.scheduleRender();this.sync();return}
  const core=P(),R=core.ROWS,L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),sel=this.tracks().filter(t=>this.pSel.has(t.id)),f0=Math.min(...sel.map(t=>t.med)),g0=Math.pow(10,this.pLevel/20),binHz=s.sr/core.N;
  /* Donor overtones: partial n (n = its median ÷ the lowest grabbed partial) moves towards the donor's n-th harmonic, level-neutral over the grabbed set */
  const dGain=new Map();
  if(this.pDonor>0){const prof=this.donorHarmonics();if(prof){const mean=t=>{let a=0,n=0;for(const v of t.a)if(v){a+=v;n++}return n?a/n:0};
   let ec=0,ed=0;const rows=sel.map(t=>{const n=Math.max(1,Math.round(t.med/f0)),c=mean(t),d=prof[n]||0;ec+=c*c;ed+=d*d;return [t,c,d]});const k=ed>0?Math.sqrt(ec/ed):0;
   for(const [t,c,d] of rows)if(c>0)dGain.set(t.id,Math.pow(clamp(Math.max(d*k,1e-4)/c,1/16,16),this.pDonor))}}
  this.ensureFields([]);
  const chans=this.paintChans(this.pLane);
  this.stroke={id:-2,tool:'partial',chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},alt:false,shift:false};
  const F=s.fields;
  for(const t of sel){
   const cents=this.pCents+this.pSnap*this.snapCents(t,f0),du=cents/1200*Math.LN2/L,dRow=du*(R-1),g=g0*(dGain.get(t.id)??1);
   const uArr=this.trackU(t,s.sr);
   for(let i=0;i<t.f.length;i++){
    if(!t.a[i])continue;const c=t.m0+i,f=t.f[i],rowT=uArr[i]*(R-1)+dRow,rowsPerBin=(R-1)*binHz/(f*L),hb=Math.max(3,2.2*rowsPerBin);
    const edge=Math.min(1,(i+1)/2,(t.f.length-i)/2);/* two frames of fade at the ends of the track */
    this.cells(c,c,rowT-hb,rowT+hb,(cc,r)=>edge*kern(Math.abs(r-rowT)/hb,.6),(ii,r,ch,b,w)=>{F.dy[ch][ii]=b.dy[ch][r]+(du-b.dy[ch][r])*w;F.gain[ch][ii]=b.gain[ch][r]*(1+(g-1)*w)});
   }
  }
  this.endStroke();this.pEdit=this.undoStack.at(-1)||null;
  this.ed.setStatus(`${sel.length} partial${sel.length>1?'s':''}: ${this.pLevel?(this.pLevel>0?'+':'')+this.pLevel.toFixed(1)+' dB ':''}${this.pCents?(this.pCents>0?'+':'')+Math.round(this.pCents)+' ct ':''}${this.pSnap?'· '+Math.round(this.pSnap*100)+' % snapped to '+(this.pEdo==='harm'?'the harmonic series':this.pEdo+'-EDO'):''}`);
 }
 /** the donor of the Donor tool as a harmonic level profile: [n] = mean magnitude of its partial at n · f0 (n = 1 … 40), from its main pitch */
 donorHarmonics(){
  const d=this.donors.get(this.donorSlot);if(!d){this.notice('Donor overtones: choose a donor in the Donor tool (U) first.',3000);return null}
  if(d.harm)return d.harm;const tr=this.donorTracks(d,this.ed.doc.sampleRate),f0=this.mainPitch(tr);
  if(!f0){this.notice('Donor overtones: the donor has no clear pitch.',3000);return null}
  const h=new Float64Array(41);for(const t of tr){const n=Math.round(t.med/f0);if(n<1||n>40||Math.abs(1200*Math.log2(t.med/(n*f0)))>35)continue;let a=0,k=0;for(const v of t.a)if(v){a+=v;k++}if(k)h[n]=Math.max(h[n],a/k)}
  d.harm=h;d.harmF0=f0;return h;
 }
 /** click / drag with the Partial tool:
     - Hover & click a highlighted partial (or Alt-click for its Harmonic Family) to grab it.
     - Drag an already-grabbed partial immediately, OR click-and-drag (> 4 px) in one smooth motion.
     - Accidental Alt-click / Shift-click misses NEVER wipe the existing selection.
     - Zero per-frame undo-snapshot GC storms while dragging: visual curves update at 120 fps, audio commits cleanly on release (or after 220 ms pause). */
 partialDown(event){
  const g=this.geometry(event.clientX,event.clientY),sr=this.ed.doc.sampleRate;
  this.pLane=g.lane;
  const s=this.ensureSession(g.frame,Math.round(sr*1.5));if(!s){this.sync();return}
  if(!s.tracks||s.tracksId!==s.id)this.tracks();
  const hit=this.partialHitAt(g,{preferSelected:!event.altKey&&!event.shiftKey});
  if(!hit){
   if(event.shiftKey||event.altKey){
    this.ed.setStatus('No partial under pointer — hover until a line lights up before clicking.');
    return;
   }
   if(this.pSel.size){
    this.selectPartials(new Set());
    this.ed.setStatus('Partial selection released (edits kept) · hover a partial to grab, or Alt-click for its harmonic family.');
   }else{
    this.ed.setStatus('No partial under pointer (zoom in with Alt + wheel to grab finer ones).');
   }
   return;
  }
  const t=hit.track;
  const alreadySelected=this.pSel.has(t.id)&&!event.shiftKey&&!event.altKey;
  if(!alreadySelected){
   const add=event.altKey?this.familyOf(t):new Set([t.id]);
   this.selectPartials(event.shiftKey?new Set([...this.pSel,...add]):add);
   this.ed.setStatus(`${this.pSel.size} partial${this.pSel.size>1?'s':''} grabbed (${Math.round(t.med)} Hz${event.altKey?' · harmonic family':''}) · drag up / down to retune · Level, Detune, Xen-Snap below.`);
   if(event.shiftKey)return;/* Shift-click is purely additive selection */
  }
  /* Immediate drag if already grabbed; or seamless one-motion grab-and-drag after 4 px vertical movement */
  const u0=g.u,yStart=event.clientY,c0=this.pCents,id=event.pointerId,core=P(),L=Math.log(core.maxHz(sr)/core.MIN_HZ);
  let activeDrag=alreadySelected,moved=false;
  const canvas=this.targetCanvas();
  if(activeDrag){this._partialDragging=true;this.syncPartialCursor()}
  try{canvas?.setPointerCapture?.(id)}catch{}
  const schedulePausedCommit=()=>{
   if(this._pDragCommitTimer)root.clearTimeout(this._pDragCommitTimer);
   this._pDragCommitTimer=root.setTimeout(()=>{this._pDragCommitTimer=0;if(activeDrag&&moved)this.rewritePartials()},220);
  };
  const move=e=>{
   if(e.pointerId!==id)return;
   e.stopPropagation();
   this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};
   if(!activeDrag){
    if(Math.abs(e.clientY-yStart)<4)return;
    activeDrag=true;this._partialDragging=true;this.syncPartialCursor();
   }
   const gg=this.geometry(e.clientX,e.clientY,g.lane);
   const nextCents=clamp(Math.round(c0+(gg.u-u0)*L/Math.LN2*1200),-1200,1200);
   if(nextCents!==this.pCents){
    this.pCents=nextCents;moved=true;
    this.syncPartials();
    schedulePausedCommit();
   }
   this.requestDraw();
  };
  const finish=e=>{
   if(e.pointerId!==id)return;
   e.stopPropagation();
   root.removeEventListener('pointermove',move,true);
   root.removeEventListener('pointerup',finish,true);
   root.removeEventListener('pointercancel',finish,true);
   try{canvas?.releasePointerCapture?.(id)}catch{}
   if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
   this._partialDragging=false;
   if(moved)this.rewritePartials();
   this.syncPartialHover();
   this.requestDraw();
  };
  root.addEventListener('pointermove',move,true);
  root.addEventListener('pointerup',finish,true);
  root.addEventListener('pointercancel',finish,true);
 }
 drawTracks(ctx,W,H,k){
  const s=this.session;if(!s?.tracks||!(W>0&&H>0))return;const core=P(),doc=this.ed.doc,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv(),stereo=doc.channels.length===2,laneH=stereo?H/2:H,lanes=stereo?2:1;
  const invSpanW=W/span,invFw=1/Math.max(1e-6,f.hi-f.lo),xOff=s.lay.first+core.N/2-v.start,hop=core.HOP;
  const X=c=>(xOff+c*hop)*invSpanW,Y=(u,ln)=>ln*laneH+(1-(u-f.lo)*invFw)*laneH;
  const L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),f0=this.selectedRootHz();
  /* 1) Cached offscreen bitmap for all background partial tracks (one batched stroke on zoom/viewport change, < 0.1 ms drawImage on hover!) */
  const cacheKey=`${s.tracksId}|${W}x${H}|${v.start}-${v.end}|${f.lo.toFixed(4)}-${f.hi.toFixed(4)}|${lanes}`;
  let tc=this._tracksCache;
  if(!tc||tc.key!==cacheKey){
   const cv=tc?.canvas||document.createElement('canvas');
   if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
   const g2=cv.getContext('2d');
   g2.clearRect(0,0,W,H);
   g2.save();g2.lineCap='round';g2.strokeStyle='rgba(255,255,255,.30)';g2.lineWidth=1*k;
   g2.beginPath();
   for(const t of s.tracks){
    const x0=X(t.m0),x1=X(t.m0+t.f.length);if(x1<0||x0>W)continue;
    const uArr=this.trackU(t,s.sr);
    const step=Math.max(1,Math.floor(t.f.length/Math.max(24,(x1-x0)*1.2)));
    for(let ln=0;ln<lanes;ln++){
     let on=false;
     for(let i=0;i<t.f.length;i+=step){
      if(!t.a[i]){on=false;continue}
      const x=X(t.m0+i),y=Y(uArr[i],ln);
      if(on)g2.lineTo(x,y);else{g2.moveTo(x,y);on=true}
     }
     const last=t.f.length-1;
     if(step>1&&last>0&&t.a[last]&&on)g2.lineTo(X(t.m0+last),Y(uArr[last],ln));
    }
   }
   g2.stroke();g2.restore();
   tc=this._tracksCache={key:cacheKey,canvas:cv};
  }
  ctx.drawImage(tc.canvas,0,0);
  /* 2) Highlight overlays: hovered Harmonic Family (violet-cyan), hovered single partial (cyan), and grabbed partials (bright gold) */
  const hov=this._pHover,hovId=hov?.track?.id??-1,hovFam=hov?.alt?hov.famIds:null;
  const strokeTrack=(t,du,color,width,glow)=>{
   const x0=X(t.m0),x1=X(t.m0+t.f.length);if(x1<0||x0>W)return;
   const uArr=this.trackU(t,s.sr);
   ctx.save();ctx.lineCap='round';ctx.strokeStyle=color;ctx.lineWidth=width*k;
   if(glow){ctx.shadowColor=glow;ctx.shadowBlur=6*k}
   ctx.beginPath();
   for(let ln=0;ln<lanes;ln++){
    let on=false;
    for(let i=0;i<t.f.length;i++){
     if(!t.a[i]){on=false;continue}
     const x=X(t.m0+i),y=Y(uArr[i]+du,ln);
     if(on)ctx.lineTo(x,y);else{ctx.moveTo(x,y);on=true}
    }
   }
   ctx.stroke();ctx.restore();
  };
  if(hovFam){
   for(const t of s.tracks){
    if(!hovFam.has(t.id)||t.id===hovId)continue;
    const du=this.pSel.has(t.id)?(this.partialShiftCents(t,f0)/1200*Math.LN2/L):0;
    strokeTrack(t,du,'rgba(167,139,250,.92)',2.1,'rgba(139,92,246,.55)');
   }
  }
  if(this.pSel.size){
   const grabbedHot=this._partialDragging||(hov&&hov.isSel&&!hov.alt&&!hov.shift);
   for(const t of s.tracks){
    if(!this.pSel.has(t.id))continue;
    const du=this.partialShiftCents(t,f0)/1200*Math.LN2/L;
    strokeTrack(t,du,grabbedHot?'rgba(254,240,138,1)':'rgba(250,204,21,.95)',grabbedHot?2.7:2.1,grabbedHot?'rgba(250,204,21,.65)':'rgba(250,204,21,.35)');
   }
  }
  if(hov&&(!hov.isSel||hov.alt||hov.shift)){
   const du=hov.isSel?(this.partialShiftCents(hov.track,f0)/1200*Math.LN2/L):0;
   strokeTrack(hov.track,du,hov.alt?'rgba(103,232,249,1)':'rgba(56,189,248,.98)',2.8,'rgba(56,189,248,.75)');
  }
 }
 buildStampGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-stamp',role:'group','aria-label':'Stamp','data-xwe-stamp-group':'true'});
  this.stampSelect=$('select',{class:'xwe-paint-select','aria-label':'Stamp','data-xwe-stamp-select':'true',title:'Stamp from the Spectral Forge library, the Atlas 2026 or your own captures'});
  this.stampSelect.addEventListener('change',()=>{this.selectStamp(this.stampSelect.value);this.stampSelect.blur()});
  const btn=(text,title,fn,attr)=>$('button',{type:'button',title,class:'xwe-stamp-xf-ctl',[attr||'data-xwe-stamp-act']:attr?'true':text,onclick:fn},text);
  this.captureBtn=$('button',{type:'button',title:'Capture (or right-click canvas to clear) — drag a rectangle over the spectrum: it becomes the stamp (Alt: cut it out as well)','aria-pressed':'false','data-xwe-stamp-capture':'true',onclick:()=>{if(this.stampPhase==='selecting'&&!this.stampCut){this.setStampPhase('stamping')}else{this.stampCut=false;this.setStampPhase('selecting')}}},'Capture');
  this.cutBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl',title:'Cut out — drag a rectangle to capture AND cut it out of the audio with Soft edges, ready to stamp elsewhere (same as Alt + Capture)','aria-pressed':'false','data-xwe-stamp-cut':'true',onclick:()=>{if(this.stampPhase==='selecting'&&this.stampCut){this.stampCut=false;this.setStampPhase('stamping')}else{this.stampCut=true;this.setStampPhase('selecting')}}},'Cut');
  this.stampPerspBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl xwe-stamp-persp-btn','data-xwe-stamp-perspective':'true','aria-haspopup':'dialog','aria-expanded':'false',title:'Perspective & Curvature Warp — drag A/B/C/D corners, mirror shape, bend AB/CD & AC/BD arches, curve skew and attractor',onclick:()=>this.toggleStampPerspective()});
  this.stampPerspBtn.innerHTML='<svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><path d="M4.2 3.2 L13.8 4.4 L16 14.8 L2 13.6 Z" fill="rgba(56,189,248,.16)" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round"/><path d="M3.1 8.4 Q9 6.7 14.9 9.6 M9 3.8 Q10.4 9 9 14.2" fill="none" stroke="currentColor" stroke-width="1" opacity=".78"/><circle cx="4.2" cy="3.2" r="1.4" fill="#67e8f9"/><circle cx="13.8" cy="4.4" r="1.4" fill="#67e8f9"/><circle cx="2" cy="13.6" r="1.4" fill="#c084fc"/><circle cx="16" cy="14.8" r="1.4" fill="#c084fc"/></svg><span>Perspective</span>';
  this.stampScratchBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl xwe-stamp-scratch-btn','data-xwe-stamp-to-scratch':'true',title:'Edit unwarped stamp motif in the Audio Scratchpad — soft-erase edges, morph, paint, or apply FX, then bring it back as a stamp (keeps Perspective warp separate)',onclick:()=>this.sendStampToScratchpad()});
  this.stampScratchBtn.innerHTML='<svg viewBox="0 0 18 18" width="14" height="14" aria-hidden="true"><rect x="2.2" y="3" width="13.6" height="12" rx="2.2" fill="rgba(192,132,252,.14)" stroke="currentColor" stroke-width="1.3"/><path d="M4.5 11.2 L7.2 7.5 L10 10.2 L12.2 6.8 L13.8 9" fill="none" stroke="#c084fc" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="13.4" cy="12.2" r="1.6" fill="#67e8f9"/></svg><span>Scratchpad</span>';
  this.timbreDnaBtn=$('button',{type:'button',class:'xwe-timbre-only-ctl','data-xwe-timbre-dna':'true','aria-pressed':'false',title:'Use the active Donor (from Extract Timbre or Donor Library) as the overtone source for Timbre Pen',onclick:()=>{if(!this.donors.get(this.donorSlot)){this.notice('No Donor loaded yet — extract one with Extract Timbre (Shift+U) or pick one in Donor Brush (U).',3400);return}this.timbreUseDonor=!this.isTimbreUsingDonor();this.syncStamp()}},'From Donor');
  this.timbreSourceReadout=$('span',{class:'xwe-paint-value xwe-paint-stamp-xf xwe-timbre-only-ctl','data-xwe-timbre-src':'true'});
  this.stampReadout=$('span',{class:'xwe-paint-value xwe-paint-stamp-xf xwe-stamp-xf-ctl','data-xwe-stamp-xf':'true'});
  g.append(this.timbreDnaBtn,this.stampSelect,this.captureBtn,this.cutBtn,
   btn('⇋','Mirror stamp motif horizontally (time · keeps Perspective shape)',()=>{this.stampXf.fx*=-1;this.syncStamp()}),btn('⇵','Mirror stamp motif vertically (frequency · keeps Perspective shape)',()=>{this.stampXf.fy*=-1;this.syncStamp()}),
   btn('↺','Rotate left · Q',()=>this.rotateStamp(-1)),btn('↻','Rotate right · E',()=>this.rotateStamp(1)),
   this.stampPerspBtn,this.stampScratchBtn,
   btn('1:1','Reset width, height, rotation and motif mirroring (keeps Perspective warp)',()=>{this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.syncStamp()}),this.stampReadout,this.timbreSourceReadout);
  return g;
 }
 /** Loads the active UNWARPED stamp motif into the Audio Scratchpad as real audio PCM so all Spectral Paint tools
     (soft/hard Eraser, Morph, Brush, FX, Partials…) and Offline FX can sculpt the motif independently of Perspective warp. */
 sendStampToScratchpad(){
  if(!this.stamp){this.loadStamps()}
  const st=this.stamp;
  if(!st){this.notice('No stamp active — capture or choose a stamp first.',2800);return false}
  const sr=this.ed.doc?.sampleRate||48000;
  const synth=stampToPcm(st,sr);
  if(!synth||!synth.channels?.[0]?.length){this.notice('Could not render stamp motif to Scratchpad.',2800);return false}
  if(typeof this.ed.loadScratchAudio!=='function'){this.notice('Audio Scratchpad is unavailable.',2500);return false}
  this.closeStampPerspective();
  const ok=this.ed.loadScratchAudio(synth.channels,synth.sampleRate,{label:synth.meta.baseName+' · Stamp',stampMeta:synth.meta,expandFocus:true});
  if(!ok)return false;
  this.markPadStampSynced();this._padStampOf=st;
  if(!this.spectral())this.ed.setViewMode?.('spectral');
  if(this.tool==='select'||this.tool==='stamp')this.setTool('eraser');
  else{this.sync();this.requestDraw()}
  this.notice(`Stamp motif “${synth.meta.baseName}” loaded in Scratchpad (unwarped) · soft-erase edges, morph, paint, or apply FX, then click “Pad → Stamp”.`,4600);
  return true;
 }
 /** STAMP-PAD-01: the Scratchpad's stamp motif as it is NOW — the pad's audio with its open (not yet applied) strokes — and a signature
     that changes with every edit. null when the pad holds no stamp motif. */
 padStampSource(){
  const ed=this.ed,active=ed.activeWorkspace==='scratch';
  const doc=active?ed.doc:ed.scratchContext?.doc,meta=active?ed.scratchStampMeta:ed.scratchContext?.stampMeta;
  if(!doc?.channels?.length||!meta)return null;
  let chans=doc.channels,rev=0;
  const st=active?{session:this.session,undoStack:this.undoStack,bypassPreview:this.bypassPreview}:ed.scratchContext?.paintState;
  const os=st?.session,open=!!os&&!st.bypassPreview&&st.undoStack?.length>0&&!st.undoStack[st.undoStack.length-1]?.cleared&&sameAudioDoc(os.doc,doc);
  if(open&&os.work){chans=os.work;rev=os.workRev||0}
  const sel=doc.selection,useSel=!!sel&&sel.end>sel.start&&(sel.start>0||sel.end<doc.frames);
  return {chans,sampleRate:doc.sampleRate,meta,start:useSel?sel.start:0,end:useSel?sel.end:doc.frames,sig:[doc.id,doc.revision,rev,useSel?sel.start+'-'+sel.end:'all'].join(':')};
 }
 markPadStampSynced(){this._padStampSig=this.padStampSource()?.sig||null}
 /** Before the stamp is used in the PROJECT: if its motif was changed in the Scratchpad since it was sent there (strokes still open
     included), the stamp follows those edits. Before, only the explicit “Pad → Stamp” carried them over: erased parts came back as soon as
     one stamped. Perspective warp, size, rotation and mirroring stay as they are. */
 syncStampFromPad(){
  if(this.isScratch())return false;
  const src=this.padStampSource();
  if(!src||src.sig===this._padStampSig)return false;
  /* only the stamp that came from (or was made from) the pad follows it — a stamp chosen since then stays as chosen */
  if(this.stamp&&this.stamp!==this._padStampOf)return false;
  this._padStampSig=src.sig;
  const stamp=pcmToStamp(src.chans,src.sampleRate,{start:src.start,end:src.end,meta:src.meta});
  if(!stamp){this.notice('The Scratchpad motif is silent: the stamp keeps its previous motif.',3000);return false}
  const at=this.captures.findIndex(c=>c===this.stamp||c.name===stamp.name);
  if(at>=0&&this.captures[at].kind==='capture')this.captures[at]=stamp;else this.captures.unshift(stamp);
  this.stamp=stamp;this._padStampOf=stamp;this.stampPhase='stamping';
  this.fillStampSelect();this.syncStamp();
  this.notice(`Stamp follows the Scratchpad edits (“${stamp.name}”).`,2600);
  return true;
 }
 /** Captures the edited Audio Scratchpad (auto-baking open spectral paint strokes & optional FX chain) back into the active Stamp motif
     while keeping persistent Perspective & Curvature warp completely separate and intact. */
 async captureStampFromScratchpad(){
  const ed=this.ed;
  const hasScratch=ed.activeWorkspace==='scratch'?!!ed.doc:!!ed.scratchContext?.doc;
  if(!hasScratch){this.notice('Audio Scratchpad is empty — send a stamp or paste audio into it first.',3000);return false}
  if(ed.activeWorkspace!=='scratch'){if(!ed.changeWorkspace?.('scratch'))return false}
  if(this.dirty){
   const baked=await this.apply();
   if(!baked)return false;
  }
  if(ed.nodes?.length&&typeof ed.applyChain==='function'){
   if(ed.doc&&ed.doc.selection.start===ed.doc.selection.end)ed.ensureScratchSelection?.();
   await ed.applyChain();
  }
  const doc=ed.doc;if(!doc?.channels?.length||!doc.frames){this.notice('Scratchpad has no audio.',2500);return false}
  const sel=doc.selection,useSel=sel&&sel.end>sel.start;
  const meta=ed.scratchStampMeta||ed.scratchContext?.stampMeta||null;
  const stamp=pcmToStamp(doc.channels,doc.sampleRate,{start:useSel?sel.start:0,end:useSel?sel.end:doc.frames,meta});
  if(!stamp){this.notice('Scratchpad audio is silent — nothing to capture into the stamp.',3000);return false}
  /* Keep captures tidy: if updating a previous Scratchpad edit of the same motif, replace its slot at the top */
  if(meta?.sourceId&&this.captures[0]?.name===stamp.name)this.captures[0]=stamp;
  else this.captures.unshift(stamp);
  this.stamp=stamp;
  this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};
  this.stampPhase='stamping';
  this.fillStampSelect();
  this._padStampSig=this.padStampSource()?.sig||null;this._padStampOf=stamp;/* the stamp IS the pad now: no second, automatic update */
  if(ed.projectContext)ed.changeWorkspace?.('project');
  ed.restoreSavedAudioScratchpad?.();
  this.setTool('stamp');
  this.syncStamp();
  const warped=!isStampWarpIdentity(this.stampWarp);
  this.notice(`Stamp motif updated from Scratchpad (“${stamp.name}”)${warped?' · persistent Perspective warp active':''} — click spectrum to stamp.`,4200);
  return true;
 }
 /** returns cached compiled warp (forward, outline, inverse LUT) for the persistent stampWarp */
 compiledStampWarp(){
  const key=stampWarpKey(this.stampWarp);
  if(this._stampWarpCache&&this._stampWarpCache.key===key)return this._stampWarpCache;
  this._stampWarpCache=compileStampWarp(this.stampWarp);
  return this._stampWarpCache;
 }
 setStampWarp(patch,{save=true}={}){
  this.stampWarp=normalizeStampWarp({...this.stampWarp,...patch});
  this._stampWarpCache=null;
  this.syncStamp();
  this.renderStampPerspective();
  if(save)this.savePrefs();
 }
 mirrorStampWarp(axis){
  this.stampWarp=mirrorStampWarpData(this.stampWarp,axis);
  this._stampWarpCache=null;
  this.syncStamp();
  this.renderStampPerspective();
  this.savePrefs();
 }
 resetStampWarp(){
  this.stampWarp=defaultStampWarp();
  this._stampWarpCache=null;
  this.syncStamp();
  this.renderStampPerspective();
  this.savePrefs();
 }
 closeStampPerspective(){
  if(this._perspPopOutside){document.removeEventListener('pointerdown',this._perspPopOutside,true);this._perspPopOutside=null}
  if(this._perspPopKey){document.removeEventListener('keydown',this._perspPopKey,true);this._perspPopKey=null}
  this.stampPerspPopover?.remove();this.stampPerspPopover=null;this._perspCanvas=null;this._perspSliders=null;this._perspModeBtns=null;this._perspMirrorBtns=null;this._perspDragging=false;
  this.stampPerspBtn?.setAttribute('aria-expanded','false');
 }
 toggleStampPerspective(){
  if(this.stampPerspPopover){this.closeStampPerspective();return}
  const pop=$('div',{class:'xwe-stamp-persp-pop',role:'dialog','aria-label':'Stamp Perspective and Curvature Warp','data-xwe-stamp-persp-popover':'true'});
  this.stampPerspPopover=pop;
  this.stampPerspBtn?.setAttribute('aria-expanded','true');
  const head=$('div',{class:'xwe-persp-head'});
  const titleWrap=$('div',{class:'xwe-persp-title-wrap'});
  titleWrap.append($('span',{class:'xwe-persp-title'},'Perspective & Warp'));
  const headActs=$('div',{class:'xwe-persp-head-acts'});
  const mirrorHBtn=$('button',{type:'button',class:'xwe-persp-mirror','data-xwe-persp-mirror':'h','aria-label':'Mirror stamp shape horizontally','aria-pressed':'false',title:'Mirror stamp shape horizontally (A/C ↔ B/D · also mirrors motif; use Stamp bar ⇋ to mirror motif only)',onclick:()=>this.mirrorStampWarp('h')},'⇋');
  const mirrorVBtn=$('button',{type:'button',class:'xwe-persp-mirror','data-xwe-persp-mirror':'v','aria-label':'Mirror stamp shape vertically','aria-pressed':'false',title:'Mirror stamp shape vertically (A/B ↔ C/D · also mirrors motif; use Stamp bar ⇵ to mirror motif only)',onclick:()=>this.mirrorStampWarp('v')},'⇵');
  this._perspMirrorBtns={h:mirrorHBtn,v:mirrorVBtn};
  const resetBtn=$('button',{type:'button',class:'xwe-persp-reset','data-xwe-persp-reset':'true',title:'Reset corners A–D, curvature, skew and attractor back to rectangle',onclick:()=>this.resetStampWarp()},'Reset');
  const closeBtn=$('button',{type:'button',class:'xwe-persp-close','aria-label':'Close Perspective panel',onclick:()=>this.closeStampPerspective()},'×');
  headActs.append(mirrorHBtn,mirrorVBtn,resetBtn,closeBtn);
  head.append(titleWrap,headActs);

  const stage=$('div',{class:'xwe-persp-stage'});
  const cv=$('canvas',{class:'xwe-persp-canvas',width:256,height:208,'data-xwe-persp-canvas':'true','aria-label':'Interactive Perspective quad A B C D and Attractor'});
  this._perspCanvas=cv;
  this._perspHover=null;
  const caption=$('div',{class:'xwe-persp-caption'},'Drag A–D corners (Shift: symmetric) · Drag ◎ attractor · Double-click handle to reset');
  stage.append(cv,caption);

  const PAD=34;
  const toCanvas=(x,y,W,H)=>[PAD+x*(W-PAD*2),PAD+y*(H-PAD*2)];
  const fromCanvas=(px,py,W,H)=>[(px-PAD)/Math.max(1,W-PAD*2),(py-PAD)/Math.max(1,H-PAD*2)];
  const hitTarget=(e)=>{
   const rect=cv.getBoundingClientRect();
   const W=rect.width||256,H=rect.height||208;
   const mx=e.clientX-rect.left,my=e.clientY-rect.top;
   const w=this.stampWarp;
   let best=null,bestD=16;
   for(const id of WARP_CORNERS){
    const [cx,cy]=toCanvas(w[id].x,w[id].y,W,H),d=Math.hypot(mx-cx,my-cy);
    if(d<bestD){bestD=d;best=id}
   }
   const [ax,ay]=toCanvas(w.attrX,w.attrY,W,H),da=Math.hypot(mx-ax,my-ay);
   if(da<bestD){bestD=da;best='attr'}
   return {hit:best,mx,my,W,H};
  };
  cv.addEventListener('pointermove',e=>{
   if(this._perspDragging)return;
   const {hit}=hitTarget(e);
   if(hit!==this._perspHover){this._perspHover=hit;cv.style.cursor=hit?'grab':'default';this.drawStampPerspectiveCanvas()}
  });
  cv.addEventListener('pointerleave',()=>{
   if(this._perspDragging)return;
   if(this._perspHover){this._perspHover=null;cv.style.cursor='default';this.drawStampPerspectiveCanvas()}
  });
  cv.addEventListener('dblclick',e=>{
   const {hit}=hitTarget(e);
   if(!hit)return;
   const def=defaultStampWarp();
   if(hit==='attr'){this.setStampWarp({attrX:.5,attrY:.5,attrPull:0});return}
   if(WARP_CORNERS.includes(hit))this.setStampWarp({[hit]:{...def[hit]}});
  });
  cv.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;
   const {hit}=hitTarget(e);
   if(!hit)return;
   e.preventDefault();e.stopPropagation();
   const pid=e.pointerId;
   this._perspDragging=true;this._perspHover=hit;cv.style.cursor='grabbing';
   try{cv.setPointerCapture?.(pid)}catch{}
   // If dragging the attractor while pull is still 0, engage a gentle positive pull so deformation is immediately visible
   if(hit==='attr'&&Math.abs(this.stampWarp.attrPull)<.04){
    this.setStampWarp({attrPull:.45},{save:false});
   }
   const symPair={A:'B',B:'A',C:'D',D:'C'};
   const move=ev=>{
    if(ev.pointerId!==pid)return;
    const rect=cv.getBoundingClientRect();
    const W=rect.width||256,H=rect.height||208;
    const [nx,ny]=fromCanvas(ev.clientX-rect.left,ev.clientY-rect.top,W,H);
    if(hit==='attr'){
     this.setStampWarp({attrX:clamp(nx,-.15,1.15),attrY:clamp(ny,-.15,1.15)},{save:false});
    }else{
     const patch={[hit]:{x:clamp(nx,-.35,1.35),y:clamp(ny,-.35,1.35)}};
     if(ev.shiftKey){
      const opp=symPair[hit];
      patch[opp]={x:clamp(1-nx,-.35,1.35),y:clamp(ny,-.35,1.35)};
     }
     this.setStampWarp(patch,{save:false});
    }
   };
   const up=ev=>{
    if(ev.pointerId!==pid)return;
    root.removeEventListener('pointermove',move,true);
    root.removeEventListener('pointerup',up,true);
    root.removeEventListener('pointercancel',up,true);
    this._perspDragging=false;cv.style.cursor='grab';
    this.savePrefs();
   };
   root.addEventListener('pointermove',move,true);
   root.addEventListener('pointerup',up,true);
   root.addEventListener('pointercancel',up,true);
  });

  // Bend Direction / Symmetry mode selector
  const modeRow=$('div',{class:'xwe-persp-modes',role:'group','aria-label':'Bend direction mode'});
  this._perspModeBtns=[];
  for(const [id,label,title] of WARP_MODES){
   const b=$('button',{type:'button',title,'data-xwe-persp-mode':id,'aria-pressed':String(this.stampWarp.bendMode===id),onclick:()=>this.setStampWarp({bendMode:id})},label);
   this._perspModeBtns.push(b);modeRow.append(b);
  }

  // Curvature sliders: AB↔CD, AC↔BD, Curve Skew (bend of bend), Attractor Pull
  const slidersBox=$('div',{class:'xwe-persp-sliders'});
  this._perspSliders={};
  const makeSlider=(key,label,title)=>{
   const row=$('div',{class:'xwe-persp-srow'});
   const top=$('div',{class:'xwe-persp-shead'});
   const lbl=$('span',{class:'xwe-persp-slabel',title},label);
   const val=$('span',{class:'xwe-persp-sval','data-xwe-persp-val':key},'0 %');
   const inp=$('input',{type:'range',min:-100,max:100,step:1,value:Math.round((this.stampWarp[key]||0)*100),'aria-label':label,'data-xwe-persp-slider':key,title:title+' · Double-click to reset'});
   inp.addEventListener('input',()=>this.setStampWarp({[key]:Number(inp.value)/100},{save:false}));
   inp.addEventListener('change',()=>this.savePrefs());
   inp.addEventListener('dblclick',()=>this.setStampWarp({[key]:0}));
   top.append(lbl,val);row.append(top,inp);slidersBox.append(row);
   this._perspSliders[key]={inp,val};
  };
  makeSlider('bendH','AB ↔ CD Arch','Bends the top (A–B) and bottom (C–D) edges vertically (pitch arch over time)');
  makeSlider('bendV','AC ↔ BD Bow','Bends the left (A–C) and right (B–D) edges horizontally (time bow across pitch)');
  makeSlider('bendSkew','Curve Skew','Bend of bend — shifts and inflects where the curvature peaks along each span');
  makeSlider('attrPull','Attractor Pull','Pulls (+) or repels (−) the curved mesh toward/away from the ◎ attractor point');

  pop.append(head,stage,modeRow,slidersBox);
  document.body.append(pop);
  const anchor=this.stampPerspBtn?.getBoundingClientRect?.();
  if(anchor){
   const box=pop.getBoundingClientRect();
   const vw=root.innerWidth||1280,vh=root.innerHeight||800;
   const left=clamp(anchor.left,8,Math.max(8,vw-box.width-8));
   const top=anchor.bottom+box.height+10<=vh?anchor.bottom+6:Math.max(8,anchor.top-box.height-6);
   pop.style.left=left+'px';pop.style.top=top+'px';
  }
  this._perspPopOutside=e=>{
   if(this._perspDragging)return;
   if(!pop.contains(e.target)&&!this.stampPerspBtn?.contains(e.target))this.closeStampPerspective();
  };
  this._perspPopKey=e=>{
   if(e.key==='Escape'){e.preventDefault();this.closeStampPerspective();this.stampPerspBtn?.focus?.()}
  };
  document.addEventListener('pointerdown',this._perspPopOutside,true);
  document.addEventListener('keydown',this._perspPopKey,true);
  this.renderStampPerspective();
 }
 renderStampPerspective(){
  if(!this.stampPerspPopover)return;
  const w=this.stampWarp;
  if(this._perspMirrorBtns){
   const flipH=((w.B.x+w.D.x)-(w.A.x+w.C.x))<0;
   const flipV=((w.C.y+w.D.y)-(w.A.y+w.B.y))<0;
   this._perspMirrorBtns.h?.setAttribute('aria-pressed',String(flipH));
   this._perspMirrorBtns.v?.setAttribute('aria-pressed',String(flipV));
  }
  if(this._perspModeBtns){
   for(const b of this._perspModeBtns)b.setAttribute('aria-pressed',String(b.dataset.xwePerspMode===w.bendMode));
  }
  if(this._perspSliders){
   for(const [key,el] of Object.entries(this._perspSliders)){
    const pct=Math.round((w[key]||0)*100);
    el.inp.value=String(pct);
    el.val.textContent=(pct>0?'+':'')+pct+' %';
   }
  }
  this.drawStampPerspectiveCanvas();
 }
 drawStampPerspectiveCanvas(){
  const cv=this._perspCanvas;if(!cv)return;
  const ctx=cv.getContext?.('2d');if(!ctx)return;
  const dpr=Math.min(2,root.devicePixelRatio||1),W=256,H=208;
  if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
  ctx.save();ctx.scale(dpr,dpr);
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#060b18';ctx.fillRect(0,0,W,H);
  const PAD=34,iw=W-PAD*2,ih=H-PAD*2;
  const sx=x=>PAD+x*iw,sy=y=>PAD+y*ih;

  // Subtle unwarped reference rectangle
  ctx.strokeStyle='rgba(148,163,184,.22)';ctx.lineWidth=1;ctx.setLineDash([3,3]);
  ctx.strokeRect(sx(0),sy(0),iw,ih);ctx.setLineDash([]);

  // Compiled forward warp
  const cw=this.compiledStampWarp(),w=this.stampWarp,pt={x:0,y:0};
  const mapPt=(u,v)=>{cw.forward(u,v,pt);return [sx(pt.x+.5),sy(pt.y+.5)]};

  // Fill warped silhouette (tinted with active stamp energy preview if available)
  ctx.beginPath();
  for(let k=0;k<cw.outline.length;k++){
   const [ox,oy]=cw.outline[k],x=sx(ox+.5),y=sy(oy+.5);
   if(k===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  ctx.closePath();
  ctx.fillStyle='rgba(56,189,248,.11)';ctx.fill();

  // Optional subtle live stamp preview dots inside the warped mesh (reflecting separate motif mirror fx/fy)
  const st=this.stamp;
  if(st&&st.data&&st.width>0&&st.height>0){
   const cols=18,rows=14,mfx=this.stampXf.fx<0,mfy=this.stampXf.fy<0;
   for(let j=0;j<rows;j++){
    const v=(j+.5)/rows,sv=mfy?1-v:v,ry=clamp(Math.floor(sv*st.height),0,st.height-1);
    for(let i=0;i<cols;i++){
     const u=(i+.5)/cols,su=mfx?1-u:u,rx=clamp(Math.floor(su*st.width),0,st.width-1);
     const amp=st.data[ry*st.width+rx];
     if(amp<.08)continue;
     const [px,py]=mapPt(u,v);
     ctx.fillStyle=`rgba(103,232,249,${clamp(amp*.45,.08,.45).toFixed(2)})`;
     ctx.fillRect(px-1.5,py-1.5,3,3);
    }
   }
  }

  // 8x8 curved perspective mesh grid
  const N=8,S=20;
  ctx.lineWidth=1;
  for(let g=0;g<=N;g++){
   const t=g/N,isEdge=g===0||g===N;
   ctx.strokeStyle=isEdge?'rgba(103,232,249,.9)':'rgba(148,163,184,.34)';
   ctx.lineWidth=isEdge?1.6:1;
   ctx.beginPath();
   for(let s=0;s<=S;s++){const [px,py]=mapPt(s/S,t);if(s===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)}
   ctx.stroke();
   ctx.beginPath();
   for(let s=0;s<=S;s++){const [px,py]=mapPt(t,s/S);if(s===0)ctx.moveTo(px,py);else ctx.lineTo(px,py)}
   ctx.stroke();
  }

  // Attractor ◎ handle + gravitational halo
  const ax=sx(w.attrX),ay=sy(w.attrY),pull=w.attrPull,aHot=this._perspHover==='attr';
  if(Math.abs(pull)>.02){
   const r1=14+Math.abs(pull)*22,r2=24+Math.abs(pull)*34;
   ctx.strokeStyle=pull>0?'rgba(192,132,252,.35)':'rgba(251,191,36,.35)';
   ctx.setLineDash([2,3]);ctx.lineWidth=1;
   ctx.beginPath();ctx.arc(ax,ay,r1,0,TAU);ctx.stroke();
   ctx.beginPath();ctx.arc(ax,ay,r2,0,TAU);ctx.stroke();
   ctx.setLineDash([]);
  }
  ctx.fillStyle=pull<0?'rgba(251,191,36,.22)':'rgba(192,132,252,.22)';
  ctx.strokeStyle=aHot?'#ffffff':(pull<0?'#fbbf24':'#c084fc');
  ctx.lineWidth=aHot?2:1.5;
  ctx.beginPath();ctx.arc(ax,ay,7.5,0,TAU);ctx.fill();ctx.stroke();
  ctx.fillStyle=pull<0?'#fde68a':'#e9d5ff';
  ctx.beginPath();ctx.arc(ax,ay,2.2,0,TAU);ctx.fill();

  // Four labeled corner handles A, B, C, D
  const cornerCols={A:'#67e8f9',B:'#38bdf8',C:'#a78bfa',D:'#c084fc'};
  ctx.font='700 9.5px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  for(const id of WARP_CORNERS){
   const [cx,cy]=[sx(w[id].x),sy(w[id].y)],hot=this._perspHover===id;
   ctx.fillStyle=hot?'#0f172a':'#081022';
   ctx.strokeStyle=hot?'#ffffff':cornerCols[id];
   ctx.lineWidth=hot?2.2:1.6;
   ctx.beginPath();ctx.arc(cx,cy,9,0,TAU);ctx.fill();ctx.stroke();
   ctx.fillStyle=hot?'#ffffff':cornerCols[id];
   ctx.fillText(id,cx,cy+.5);
  }
  ctx.restore();
 }
 /** loads the Forge presets at once and the Atlas 2026 variants in the background */
 loadStamps(){
  const lib=root.__XenForgeStampLibrary;
  if(!this.stampLib.length&&lib){try{this.stampLib=(lib.presets()||[]).map(p=>this.wrapStamp(p,'preset'))}catch(e){console.warn('[Spectral Paint] stamp presets unavailable:',e)}}
  if(!this.stamp&&this.stampLib.length&&this.stampPhase!=='selecting')this.stamp=this.stampLib[0];
  if(!this.stampAtlas&&lib?.atlas){this.stampAtlas=[];Promise.resolve().then(()=>lib.atlas()).then(list=>{this.stampAtlas=(list||[]).map(p=>this.wrapStamp(p,'atlas'));this.fillStampSelect()}).catch(e=>{console.warn('[Spectral Paint] Atlas 2026 unavailable:',e)})}
  this.fillStampSelect();
 }
 wrapStamp(p,kind){const s=p.stamp;return {id:(kind==='atlas'?'atlas:':'')+p.id,name:p.name,category:kind==='atlas'?'Atlas 2026':p.category,color:p.previewColor||'#70d8e3',width:s.width,height:s.height,data:s.data,grainData:s.grainData,ref:1,uPerRow:null,natU:null,kind}}
 allStamps(){return [...this.captures,...this.stampLib,...(this.stampAtlas||[])]}
 fillStampSelect(){
  const sel=this.stampSelect;if(!sel)return;
  const groups=new Map();for(const s of this.allStamps()){const k=s.kind==='capture'?'Captured':s.category==='Atlas 2026'?'Atlas 2026':String(s.category||'').replace(/^./,c=>c.toUpperCase());if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)}
  sel.replaceChildren();
  if(!groups.size)sel.append($('option',{value:''},'no stamps — click Capture'));
  for(const [k,list] of groups){const og=$('optgroup',{label:k});for(const s of list)og.append($('option',{value:s.id},s.name));sel.append(og)}
  if(this.stamp)sel.value=this.stamp.id;else sel.selectedIndex=-1;
 }
 selectStamp(id){const s=this.allStamps().find(x=>x.id===id);if(!s)return;this.stamp=s;this.timbreUseDonor=false;this.stampPhase='stamping';this.ed.setStatus(`Stamp “${s.name}” · click to place · right-click: clear & capture · Soft: edge feather · ←→ width · ↑↓ height · Q/E rotate · wheel size · Shift: original pitch · Alt carves`);this.syncStamp()}
 setStampPhase(phase){const has=this.tool==='donor'?!!this.donorSlot:!!this.stamp;this.stampPhase=phase==='selecting'||!has?'selecting':'stamping';if(this.tool==='donor'){this.ed.setStatus(this.stampPhase==='selecting'?'Donor capture: drag a rectangle over the part of this song whose timbre you want (its time span and band). Esc cancels.':'Donor: paint where its timbre should go.');this.syncDonor();this.requestDraw();return}this.ed.setStatus(this.stampPhase==='selecting'?(this.stampCut?'Cut out: drag a rectangle over the spectrum — it is cut out (with Soft edges) and loaded into the stamp. Esc cancels.':'Capture: drag a rectangle over the spectrum — it becomes the stamp (Cut or Alt: cut it out as well). Esc cancels.'):'Stamp: click to place it (right-click clears the stamp for a new capture).');this.syncStamp()}
 /** right-click on the spectrum clears the active stamp and switches to capture mode (like the Spectral Forge), suppressing the Wave Editor context menu */
 contextMenu(event){
  if(!this.painting())return false;
  if(this.capture||this.extractLasso){event.preventDefault();event.stopPropagation();this.capture=null;this.extractLasso=null;this.requestDraw();return true}
  if(this.tool==='donorExtract'&&this.lastExtractShape){event.preventDefault();event.stopPropagation();this.lastExtractShape=null;this.requestDraw();return true}
  /* CLONE-02: right-click clears the clone source and its kept offset — Alt-click sets a new one */
  if(this.tool==='clone'){event.preventDefault();event.stopPropagation();this.ed.closeMenu?.();const lasso=this.cloneShape==='lasso',had=lasso?!!(this.cloneLasso||this.cloneTrace):!!(this.cloneSrc||this.cloneOff);this.cloneSrc=null;this.cloneOff=null;this.cloneLasso=null;this.cloneTrace=null;
   this.notice(lasso?(had?'Clone lasso cleared — drag around the next structure to copy.':'No lasso yet — drag around the structure to copy.'):(had?'Clone source cleared — Alt-click a new place to copy from.':'No clone source set — Alt-click the place to copy from.'),2600);this.requestDraw();return true}
  if(this.tool==='stamp'||this.tool==='timbre'){
   event.preventDefault();event.stopPropagation();this.ed.closeMenu?.();
   const had=!!this.stamp;
   this.stamp=null;this.stampPhase='selecting';
   if(this.stampSelect)this.stampSelect.selectedIndex=-1;
   this.syncStamp();
   this.notice(had?'Stamp cleared — drag a rectangle to capture (Cut or Alt: cut out with soft edges).':'Capture mode — drag a rectangle over the spectrum (Cut or Alt: cut out).',3000);
   return true;
  }
  return false;
 }
 rotateStamp(dir){this.stampXf.rot=((this.stampXf.rot+dir*ROT_STEP)%TAU+TAU)%TAU;if(this.stampXf.rot>Math.PI)this.stampXf.rot-=TAU;this.syncStamp()}
 scaleStamp(kx,ky){const x=this.stampXf;x.sx=clamp(x.sx*kx,STAMP_MIN,STAMP_MAX);x.sy=clamp(x.sy*ky,STAMP_MIN,STAMP_MAX);this.syncStamp()}
 /** arrow keys like the Forge: a tap is fine (0.004), holding accelerates (after 2 / 4 / 6 s: 0.015 / 0.03 / 0.06) */
 arrowDelta(e){const now=performance.now();if(!e.repeat||!(e.key in this.arrowHold)){this.arrowHold[e.key]=now;return .004}const held=now-this.arrowHold[e.key];return held>=6000?.06:held>=4000?.03:held>=2000?.015:.004}
 syncStamp(){
  const x=this.stampXf,warped=!isStampWarpIdentity(this.stampWarp);
  if(this.stampReadout)this.stampReadout.textContent=`W ${x.sx.toFixed(2)} · H ${x.sy.toFixed(2)} · ${Math.round(x.rot*180/Math.PI)}°${x.fx<0?' ⇋':''}${x.fy<0?' ⇵':''}${warped?' · Warp':''}`;
  if(this.stampPerspBtn)this.stampPerspBtn.dataset.active=String(warped);
  if(this.stampScratchBtn)this.stampScratchBtn.disabled=!this.stamp;
  this.captureBtn?.setAttribute('aria-pressed',String(this.stampPhase==='selecting'&&!this.stampCut));
  this.cutBtn?.setAttribute('aria-pressed',String(this.stampPhase==='selecting'&&this.stampCut));
  if(this.stampSelect){if(this.stamp&&this.stampSelect.value!==this.stamp.id)this.stampSelect.value=this.stamp.id;else if(!this.stamp)this.stampSelect.selectedIndex=-1}
  if(this.timbreDnaBtn){
   const d=this.donors.get(this.donorSlot),useD=this.isTimbreUsingDonor();
   this.timbreDnaBtn.disabled=!d;
   this.timbreDnaBtn.setAttribute('aria-pressed',String(useD));
   this.timbreDnaBtn.title=d?`Use active Donor “${d.name}” as Timbre Pen overtone profile`:'Extract a Donor (Shift+U) or pick one in Donor Brush (U) to paint new melodies with its overtones';
  }
  if(this.timbreSourceReadout&&this.tool==='timbre'){
   const src=this.timbreSource();
   const detail=src?(src.broadband?'noise/air':(src.breathPct>=5?`${src.peaks.length}p · ${src.breathPct}% breath`:`${src.peaks.length}p · tonal`)):'';
   this.timbreSourceReadout.textContent=src?(src.sourceKind==='donor'?`Donor · ${String(src.sourceName||'Donor').slice(0,16)} · ${detail}`:detail):'no timbre';
  }
  if(this.stampPerspPopover)this.drawStampPerspectiveCanvas();
  this.ed.syncScratchStampUI?.();
  this.requestDraw();
 }
 /** geometry of a stamp placed at g: centre (column / row of the session grid), rows per stamp row, the rotated + warped half extents */
 stampPlace(g,shift){
  const st=this.stamp,s=this.session,core=P(),R=core.ROWS,sr=s?.sr||this.ed.doc.sampleRate,L=Math.log(core.maxHz(sr)/core.MIN_HZ);
  const uRow=st.uPerRow??Math.log(1000)/(st.height*L);/* Forge stamps: the height spans 20 Hz … 20 kHz at scale 1 */
  const natU=st.natU??core.hzToU(Math.sqrt(20*20000),sr),uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,u=shift?natU:uEff,x=this.stampXf,cos=Math.cos(x.rot),sin=Math.sin(x.rot);
  const cw=this.compiledStampWarp();
  let ex,ey;
  if(cw.identity){
   const hw=st.width/2,hh=st.height/2;
   ex=Math.abs(hw*x.sx*cos)+Math.abs(hh*x.sy*sin);
   ey=Math.abs(hw*x.sx*sin)+Math.abs(hh*x.sy*cos);
  }else{
   const xs=[cw.minX*st.width,cw.maxX*st.width],ys=[cw.minY*st.height,cw.maxY*st.height];
   ex=0;ey=0;
   for(const bx of xs)for(const by of ys){
    const sx=bx*x.sx,sy=by*x.sy;
    ex=Math.max(ex,Math.abs(cos*sx-sin*sy));
    ey=Math.max(ey,Math.abs(sin*sx+cos*sy));
   }
  }
  return {u,uRow,rpsr:uRow*(R-1),ex,ey,cos,sin,cw};
 }
 /** smoothstep soft-edge feather mask (0…1) inside [0, 1] × [0, 1]; stampSoft = 0 → hard rectangle, 1 → fades smoothly from centre to all four borders */
 stampEdge(ux,uy){
  const s=clamp(this.stampSoft,0,1);if(s<=1e-4)return 1;
  const dx=Math.min(ux,1-ux)*2,dy=Math.min(uy,1-uy)*2;
  const fx=dx>=s?1:(dx<=0?0:dx/s),fy=dy>=s?1:(dy<=0?0:dy/s);
  return (fx*fx*(3-2*fx))*(fy*fy*(3-2*fy));
 }
 /** stamp value (0…1) and grain at an offset from its centre, in stamp pixels (x = frames, y = stamp rows downwards).
     Perspective warp defines the shape (and its own mirrored orientation); stampXf.fx / fy mirror ONLY the motif inside that shape. */
 stampSample(ox,oy,pl,out){
  const st=this.stamp,x=this.stampXf,cw=pl?.cw||this.compiledStampWarp();
  const lx=(pl.cos*ox+pl.sin*oy)/x.sx,ly=(-pl.sin*ox+pl.cos*oy)/x.sy;
  let u,v,mask=1;
  if(cw.identity){
   u=lx/st.width+.5;v=ly/st.height+.5;
   if(u<0||v<0||u>1||v>1)return 0;
  }else{
   const uv={u:0,v:0};
   mask=cw.lookup(lx/st.width,ly/st.height,uv);
   if(!(mask>1e-4))return 0;
   u=uv.u;v=uv.v;
  }
  const su=x.fx<0?1-u:u,sv=x.fy<0?1-v:v;
  const px=su*st.width-.5,py=sv*st.height-.5;
  const edge=this.stampEdge(su,sv)*mask;if(!(edge>0))return 0;
  const x0=clamp(Math.floor(px),0,st.width-1),y0=clamp(Math.floor(py),0,st.height-1),x1=Math.min(st.width-1,x0+1),y1=Math.min(st.height-1,y0+1),fx=clamp(px-x0,0,1),fy=clamp(py-y0,0,1),W=st.width;
  const bil=A=>(A[y0*W+x0]*(1-fx)+A[y0*W+x1]*fx)*(1-fy)+(A[y1*W+x0]*(1-fx)+A[y1*W+x1]*fx)*fy;
  if(out)out.grain=st.grainData?bil(st.grainData):.7;
  return bil(st.data)*edge;
 }
 ghostImage(){
  const st=this.stamp;if(!st)return null;
  const softKey=Math.round(clamp(this.stampSoft,0,1)*100),cw=this.compiledStampWarp();
  const fx=this.stampXf.fx<0?-1:1,fy=this.stampXf.fy<0?-1:1,warpKey=cw.key+'|'+fx+','+fy;
  if(st.ghost&&st.ghostSoft===softKey&&st.ghostWarpKey===warpKey)return st.ghost;
  const hex=String(st.color||'#70d8e3').replace('#',''),col=hex.length===6?[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)):[112,216,227];
  const cv=document.createElement('canvas');
  if(cw.identity){
   cv.width=st.width;cv.height=st.height;const g=cv.getContext('2d'),img=g.createImageData(st.width,st.height),px=img.data;
   for(let y=0;y<st.height;y++){const sy=fy<0?st.height-1-y:y,uy=(sy+.5)/st.height;for(let x=0;x<st.width;x++){const sx=fx<0?st.width-1-x:x,i=y*st.width+x,v=st.data[sy*st.width+sx]*this.stampEdge((sx+.5)/st.width,uy),a=v>1e-4?clamp(1+20*Math.log10(v)/42,0,1):0;px[i*4]=col[0];px[i*4+1]=col[1];px[i*4+2]=col[2];px[i*4+3]=a*235}}
   g.putImageData(img,0,0);
  }else{
   const spanX=cw.maxX-cw.minX,spanY=cw.maxY-cw.minY;
   const gw=clamp(Math.round(st.width*spanX),24,256),gh=clamp(Math.round(st.height*spanY),24,256);
   cv.width=gw;cv.height=gh;const g=cv.getContext('2d'),img=g.createImageData(gw,gh),px=img.data,uv={u:0,v:0},W=st.width,H=st.height;
   for(let y=0;y<gh;y++){
    const ny=cw.minY+(y+.5)/gh*spanY;
    for(let x=0;x<gw;x++){
     const nx=cw.minX+(x+.5)/gw*spanX,m=cw.lookup(nx,ny,uv);
     if(m<=1e-4)continue;
     const su=fx<0?1-uv.u:uv.u,sv=fy<0?1-uv.v:uv.v;
     const sx=su*W-.5,sy=sv*H-.5,x0=clamp(Math.floor(sx),0,W-1),y0=clamp(Math.floor(sy),0,H-1),x1=Math.min(W-1,x0+1),y1=Math.min(H-1,y0+1),bx=clamp(sx-x0,0,1),by=clamp(sy-y0,0,1);
     const raw=(st.data[y0*W+x0]*(1-bx)+st.data[y0*W+x1]*bx)*(1-by)+(st.data[y1*W+x0]*(1-bx)+st.data[y1*W+x1]*bx)*by;
     const v=raw*this.stampEdge(su,sv)*m,a=v>1e-4?clamp(1+20*Math.log10(v)/42,0,1):0;
     const i=(y*gw+x)*4;px[i]=col[0];px[i+1]=col[1];px[i+2]=col[2];px[i+3]=a*235;
    }
   }
   g.putImageData(img,0,0);
  }
  Object.defineProperty(st,'ghost',{value:cv,configurable:true,writable:true});
  Object.defineProperty(st,'ghostSoft',{value:softKey,configurable:true,writable:true});
  Object.defineProperty(st,'ghostWarpKey',{value:warpKey,configurable:true,writable:true});
  return cv;
 }
 /** Whether Timbre Pen (C) should pull its overtone profile from the active DNA Donor instead of the Stamp selector */
 isTimbreUsingDonor(){
  const d=this.donors?.get(this.donorSlot);
  if(!d?.channels?.length)return false;
  if(this.timbreUseDonor===true)return true;
  if(this.timbreUseDonor===false)return false;
  /* Auto mode: if the user has a DNA Donor loaded and has not explicitly captured/chosen a custom stamp, use the DNA Donor! */
  return !this.stamp||this.stamp.kind!=='capture';
 }
 /** Clean overtone profile extracted directly from a DNA Donor's raw PCM (cached per donor + sampleRate) */
 timbreFromDonor(d,sr){
  if(!d?.channels?.length)return null;
  const core=P();if(!core)return null;
  if(d._timbreProfile&&d._timbreProfile.sr===sr)return d._timbreProfile.data;
  const chs=this.donorAt(d,sr),maxN=Math.min(chs[0].length,Math.round(sr*2.0));
  if(maxN<core.N)return null;
  const mono=new Float32Array(maxN);
  for(const c of chs)for(let i=0;i<maxN;i++)mono[i]+=c[i]/chs.length;
  const an=core.analyze({start:0,channels:[mono]},sr,0,maxN),lay=an.lay,ax=core.axis(sr),spec=an.spec[0],K=core.K,R=core.ROWS;
  const M=lay.frames;if(M<1)return null;
  const colE=new Float32Array(M);let maxE=0;
  for(let m=0;m<M;m++){const o=m*K;let e=0;for(let k=1;k<K-1;k++)e+=Math.hypot(spec.re[o+k],spec.im[o+k]);colE[m]=e;if(e>maxE)maxE=e}
  const rawProf=new Float32Array(R),activeFrames=[];let cnt=0;
  for(let m=0;m<M;m++){
   if(colE[m]<.3*maxE)continue;cnt++;activeFrames.push(m);const o=m*K;
   for(let r=0;r<R;r++){
    const y=R-1-r,hz=core.uToHz(r/(R-1),sr),kl=core.uToHz((r-.5)/(R-1),sr)/ax.binHz,kh=core.uToHz((r+.5)/(R-1),sr)/ax.binHz;let v=0;
    if(kh-kl<1){const kf=hz/ax.binHz,k0=Math.floor(kf),fr=kf-k0;if(k0>=1&&k0<K-1)v=Math.hypot(spec.re[o+k0],spec.im[o+k0])*(1-fr)+Math.hypot(spec.re[o+k0+1],spec.im[o+k0+1])*fr}
    else for(let k=Math.max(1,Math.ceil(kl));k<=Math.min(K-2,Math.floor(kh));k++)v=Math.max(v,Math.hypot(spec.re[o+k],spec.im[o+k]));
    rawProf[y]+=v;
   }
  }
  if(!cnt)return null;
  for(let y=0;y<R;y++)rawProf[y]/=cnt;
  const built=buildCleanTimbreProfile(rawProf,R,1/(R-1),sr,core,.98,resolveTimbrePeaks(spec,activeFrames,core,sr,R,R-1));
  const res=built?{...built,sourceKind:'donor',sourceName:d.name||'Donor'}:null;
  Object.defineProperty(d,'_timbreProfile',{value:{sr,data:res},configurable:true,writable:true});
  return res;
 }
 /** Timbre source: clean noise-floor-subtracted overtone profile from either the active DNA Donor or the current Stamp/Capture,
     with harmonic-supported fundamental refY and phase-coherent tonality so Timbre Pen (C) draws clean musical voices instead of buzz. */
 timbreSource(){
  const core=P(),sr=this.ed.doc?.sampleRate||48000;if(!core)return null;
  if(this.isTimbreUsingDonor()){
   const d=this.donors.get(this.donorSlot),dt=this.timbreFromDonor(d,sr);
   if(dt)return dt;
  }
  const st=this.stamp;if(!st)return null;if(st.timbre&&st.timbre.sr===sr)return st.timbre;
  const W=st.width,H=st.height,d=st.data,colE=new Float32Array(W);let maxE=0;
  for(let x=0;x<W;x++){let e=0;for(let y=0;y<H;y++)e+=d[y*W+x];colE[x]=e;if(e>maxE)maxE=e}
  const rawProf=new Float32Array(H);let n=0,gs=0,gn=0;
  for(let x=0;x<W;x++){if(colE[x]<.3*maxE)continue;n++;for(let y=0;y<H;y++){const v=d[y*W+x];rawProf[y]+=v;if(st.grainData&&v>.05){gs+=st.grainData[y*W+x]*v;gn+=v}}}
  if(!n)return null;
  for(let y=0;y<H;y++)rawProf[y]/=n;
  const L=Math.log(core.maxHz(sr)/core.MIN_HZ),uRow=st.uPerRow??Math.log(1000)/(H*L);
  const grainHint=st.kind==='capture'?null:(gn?gs/gn:null);
  const built=buildCleanTimbreProfile(rawProf,H,uRow,sr,core,grainHint,st.timbreResolved?.sr===sr?st.timbreResolved.data:null);
  if(!built)return null;
  const t={...built,sr,sourceKind:'stamp',sourceName:st.name||'Stamp'};
  Object.defineProperty(st,'timbre',{value:t,configurable:true,writable:true});
  return t;
 }
 syncSliderStates(){
  if(!this.sliders)return;
  const dis={hardness:this.profile==='hard',tone:this.tool==='brush'&&this.brushMode!=='paint',angle:this.roundness>=.98};
  for(const [k,el] of Object.entries(this.sliders)){
   const off=!!dis[k];
   el.dataset.disabled=String(off);
   const inp=el.querySelector('input');if(inp)inp.disabled=off;
  }
 }
 sync(){
  const spectral=this.spectral(),open=!!this.ed.overlay;
  if(this.toolsEl){
   this.toolsEl.hidden=!open;
   this.toolsEl.querySelectorAll('[data-xwe-paint-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintTool===this.tool)));
   const z=this.toolsEl.querySelector('[data-xwe-freq-zoom]');if(z){/* keeps its place in the Wave view (no re-wrap on Wave ⇄ Spectrum): a class, not [hidden] — the layered base rule [hidden]{display:none!important} beats any unlayered rule */z.classList.toggle('is-off',!spectral);z.inert=!spectral;z.setAttribute('aria-hidden',String(!spectral))}this.loupeBtn?.setAttribute('aria-pressed',String(!!this.loupeOn));
   if(this.zoomLabel){const f=this.fv(),sr=this.ed.doc?.sampleRate||48000,hz=u=>{const v=P().uToHz(u,sr);return v>=1000?(v/1000).toFixed(v>=10000?1:2)+'k':Math.round(v)+''};this.zoomLabel.textContent=f.hi-f.lo>.999?'':`${hz(f.lo)}–${hz(f.hi)} Hz`}
  }
  const bar=this.bar;
  if(bar){
   const t=this.tool,gt=t==='gradient'?this.gradTool:null,is=x=>t===x||gt===x;
   const hasArch=!!this.appliedArchiveForCurrentDoc();
   bar.hidden=!open||(!spectral&&t!=='structure')||(t==='select'&&!this.session&&!this.layersOpen&&!hasArch);/* folds away while Select is active and nothing is open */
   bar.dataset.tool=t;
   this.toolNameEl.textContent=t==='select'?'Spectral edits':toolName(t);
   this.brushModes.hidden=!is('brush');this.eraserModes.hidden=!is('eraser');this.morphModes.hidden=t!=='morph';if(this.morphAxes)this.morphAxes.hidden=t!=='morph';if(this.morphCrossSeg)this.morphCrossSeg.hidden=t!=='morph';if(this.starSpaceSeg)this.starSpaceSeg.hidden=t!=='morph'||!STAR_MODES.has(this.morphMode);if(this.morphQualSeg)this.morphQualSeg.hidden=t!=='morph';if(this.morphFormantBtn)this.morphFormantBtn.setAttribute('aria-pressed',String(!!this.morphFormant));if(this.morphStnBtn)this.morphStnBtn.setAttribute('aria-pressed',String(!!this.morphStn));{const ct=t==='clone',cl=ct&&this.cloneMode==='clone';this.cloneModes.hidden=!ct;this.cloneBlendSeg.hidden=!ct;this.cloneShapeSeg.hidden=!cl;this.cloneAlignSeg.hidden=!cl||this.cloneShape==='lasso';this.cloneAxisSeg.hidden=!cl;this.cloneSnapBtn.hidden=!cl||this.cloneAxis==='time';this.cloneSnapBtn.setAttribute('aria-pressed',String(this.cloneSnap))}this.gradSelect.hidden=t!=='gradient';if(t==='gradient')this.gradSelect.value=this.gradTool;this.vowelSeg.hidden=!is('formant');this.partialGroup.hidden=t!=='partial';if(this.liveGridGroup)this.liveGridGroup.hidden=t!=='livegrid';if(this.structureGroup)this.structureGroup.hidden=t!=='structure';this.fxGroup.hidden=!is('fx');if(this.extractGroup)this.extractGroup.hidden=t!=='donorExtract';this.donorGroup.hidden=!is('donor');this.rhythmGroup.hidden=!RHYTHM_TOOLS.has(t);if(!this.rhythmGroup.hidden)this.syncRhythm();if(t==='donorExtract')this.syncExtract();if(is('donor'))this.syncDonor();else this.syncDonorChainUI();if(t==='partial')this.syncPartials();if(t==='livegrid')this.refreshGridStatus?.();if(t==='structure')this.ed.syncStructureRibbon?.();this.phaseModes.hidden=!is('phase');this.stampGroup.hidden=t!=='stamp'&&t!=='timbre';this.stampGroup.dataset.mode=t;
   const tipT=TIP_TOOLS.has(t)||TIME_TIP_TOOLS.has(t)||t==='gradient';this.tipGroup.hidden=!tipT;this.curveCanvas.hidden=!tipT||this.profile!=='custom';if(!this.curveCanvas.hidden)this.drawCurve();
   this.tipGroup.querySelectorAll('[data-xwe-tip]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweTip===this.profile)));
   const show={size:!['stamp','select','line','partial','livegrid','donorExtract','structure'].includes(t),intensity:!['select','partial','livegrid','donorExtract','structure'].includes(t),soft:t==='stamp',hardness:TIP_TOOLS.has(t)||TIME_TIP_TOOLS.has(t)||t==='gradient',tone:t==='brush'||t==='line',partials:t==='harmonic',rolloff:t==='harmonic',density:t==='spray',roundness:TIP_TOOLS.has(t),angle:TIP_TOOLS.has(t),flow:AIR_TOOLS.has(t)};
   for(const [k,el] of Object.entries(this.sliders))el.hidden=!show[k];
   this.syncSliderStates();
   for(const [seg,key,attr] of [[this.cloneModes,'cloneMode','xweCloneMode'],[this.cloneShapeSeg,'cloneShape','xweCloneShape'],[this.cloneAlignSeg,'cloneAlign','xweCloneAlign'],[this.cloneAxisSeg,'cloneAxis','xweCloneAxis'],[this.cloneBlendSeg,'cloneMix','xweCloneBlend'],[this.phaseModes,'phaseMode','xwePhaseMode'],[this.brushModes,'brushMode','xweBrushMode'],[this.eraserModes,'eraserMode','xweEraserMode'],[this.morphModes,'morphMode','xweMorphMode'],[this.morphAxes,'morphAxis','xweMorphAxis'],[this.morphCrossSeg,'morphCrossMode','xweMorphCross'],[this.starSpaceSeg,'starSpaceMode','xweStarSpace'],[this.vowelSeg,'vowel','xweVowel']])
    seg?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===this[key])));
   const cm=MORPH_CURSOR_MODES.find(m=>m[0]===this.morphCursor)||MORPH_CURSOR_MODES[0];
   const morphToolBtn=this.toolsEl?.querySelector('[data-xwe-paint-tool="morph"]');
   if(morphToolBtn){
    morphToolBtn.title=`Morph · M — reshape the spectrum like an image; the sound follows (Phase-Warp) · Double-click here to change cursor style (current: ${cm[1]})`;
   }
   const pushBtn=this.morphModes?.querySelector('[data-xwe-morph-mode="push"]');
   if(pushBtn){
    pushBtn.title=`${pushBtn.dataset.xweBaseTitle||'Push morph'} · Double-click here to change cursor style (current: ${cm[1]})`;
   }
   const freeBtn=this.morphAxes?.querySelector('[data-xwe-morph-axis="free"]');
   if(freeBtn){
    freeBtn.dataset.xweMorphCursor=cm[0];
    freeBtn.title=`${freeBtn.dataset.xweBaseTitle||'Free morph'} · Double-click here to change cursor style (current: ${cm[1]})`;
   }
   this.engineSeg.hidden=t==='livegrid'||t==='donorExtract'||t==='structure';
   this.engineSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintEngine===this.engine)));
   const activeN=this.activeStrokeCount();
   if(!this.dirty&&this.bypassPreview)this.bypassPreview=false;
   if(this.layersBtn){
    const sL=this.session,lCount=sL?.layers?.length||1,anySolo=!!(sL&&LAY()?.hasAnySolo(sL.layers));
    this.layersBtn.setAttribute('aria-pressed',String(!!this.layersOpen));
    this.layersBtn.dataset.solo=String(anySolo);
    this.layersBtn.textContent=anySolo?`Layers (${lCount} · S)`:`Layers (${lCount})`;
   }
   if(this.reopenLayersBtn){
    const arch=this.appliedArchiveForCurrentDoc();
    this.reopenLayersBtn.hidden=!arch||!!this.session;
    if(arch)this.reopenLayersBtn.textContent=`Reopen Layers (${arch.layerCount})`;
   }
   if(this.abBtn){this.abBtn.disabled=!this.dirty;this.abBtn.setAttribute('aria-pressed',String(!!this.bypassPreview));this.abBtn.textContent=this.bypassPreview?'Orig':'A/B'}
   this.undoBtn.disabled=!this.undoStack.length;this.redoBtn.disabled=!this.redoStack.length;this.clearBtn.disabled=!this.session;this.applyBtn.disabled=!this.dirty||!!this.applying;
   this.applyBtn.textContent=activeN?`Apply Spectral (${activeN})`:'Apply Spectral';
   const hidePaintAct=(t==='livegrid'||t==='donorExtract'||t==='structure')&&!this.session;
   if(this.paintActions)this.paintActions.hidden=hidePaintAct;
   if(this.info)this.info.hidden=hidePaintAct;
   const s=this.session,sr=this.ed.doc?.sampleRate||48000,busy=this.needsRender();
   const suggestApply=!!(this.dirty&&(activeN>=SOFT_APPLY_STROKES||this.undoBytes()>=SOFT_APPLY_BYTES));
   const noticing=this.noticeUntil>performance.now();
   if(noticing)this.info.textContent=this.noticeText;
   else if(!s)this.info.textContent='paint anywhere';
   else if(this.bypassPreview)this.info.textContent=`A/B Original (bypassed · \\ to return) · ${activeN} stroke${activeN===1?'':'s'}`;
   else if(busy)this.info.textContent=`Rendering audio… · ${activeN} stroke${activeN===1?'':'s'} · ${(s.a/sr).toFixed(1)}–${(s.b/sr).toFixed(1)} s`;
   else if(suggestApply)this.info.textContent=`${activeN} open strokes · Apply Spectral recommended to bake & free memory`;
   else if(activeN){const al=this.activeLayer(s);this.info.textContent=`Audio synced · ${al?al.name+' · ':''}${activeN} edit${activeN===1?'':'s'} · ${(s.a/sr).toFixed(1)}–${(s.b/sr).toFixed(1)} s`}
   else if(this.undoStack.length)this.info.textContent='Cleared (Ctrl+Z restores)';
   else this.info.textContent=`${(s.a/sr).toFixed(1)}–${(s.b/sr).toFixed(1)} s · ready`;
   bar.dataset.rendering=String(busy);bar.dataset.bypass=String(!!this.bypassPreview);bar.dataset.suggestApply=String(suggestApply);
   if(t==='stamp'||t==='timbre')this.syncStamp();
   if(t!=='stamp'&&this.stampPerspPopover)this.closeStampPerspective();
  }
  this.syncLayersUI();
  const canvas=this.targetCanvas(),other=this.isScratch()?this.ed.options.detailCanvas:this.ed.scratchCanvas;
  if(other&&other.dataset.xwePaintTool!==undefined)delete other.dataset.xwePaintTool;
  if(canvas){if(this.painting())canvas.dataset.xwePaintTool=this.tool;else delete canvas.dataset.xwePaintTool}
  this.syncPartialCursor();
  this.syncMorphStarCursor();
  const ub=this.ed.undoApplyButton;if(ub)ub.disabled=!this.ed.canUndoDocument();
  if(this.ed.redoButton)this.ed.redoButton.disabled=!(this.redoStack.length||this.ed.doc?.history?.future?.length);
  this.ed.syncScratchStampUI?.();
  this.savePrefs();
  this.requestDraw();
 }
 savePrefs(){
  try{
   const raw=JSON.stringify({cloneShape:this.cloneShape,cloneAlign:this.cloneAlign,cloneAxis:this.cloneAxis,cloneMix:this.cloneMix,cloneSnap:this.cloneSnap,engine:this.engine,morphMode:this.morphMode,morphAxis:this.morphAxis,morphCrossMode:this.morphCrossMode,starSpaceMode:this.starSpaceMode,morphFormant:this.morphFormant,morphStn:this.morphStn,eraserMode:this.eraserMode,brushMode:this.brushMode,size:this.size,intensity:this.intensity,hardness:this.hardness,tone:this.tone,partials:this.partials,rolloff:this.rolloff,density:this.density,vowel:this.vowel,phaseMode:this.phaseMode,cloneMode:this.cloneMode,penPressure:this.penPressure,gradTool:this.gradTool,profile:this.profile,curve:this.curve,roundness:this.roundness,angle:this.angle,flow:this.flow,stampSoft:this.stampSoft,stampCut:this.stampCut,stampWarp:this.stampWarp,extractShape:this.extractShape,extractSoft:this.extractSoft,extractMono:this.extractMono,loupeMs:this.loupeMs,loupeOct:this.loupeOct,rhythm:this.rhythm,layersOpen:this.layersOpen,layerColorMode:this.layerColorMode});
   if(raw!==this._lastPrefsRaw){this._lastPrefsRaw=raw;root.localStorage?.setItem(SPAINT_PREFS_KEY,raw)}
  }catch{}
 }
 setEngine(id){
  if(!ENGINES.some(e=>e[0]===id)||id===this.engine)return;
  this.engine=id;const s=this.session;
  let cached=false;
  if(s){s.version++;if(this.dirty){cached=this.restoreCachedRender();if(!cached)this.scheduleRender(0)}}
  this.ed.setStatus(ENGINES.find(e=>e[0]===id)[2]+(this.dirty?(cached?' · cached render restored.':' · re-rendering the same strokes…'):''));this.sync();
 }
 blocked(operation){const n=this.activeStrokeCount();this.notice(`${operation} not applied · ${n} open spectral stroke${n===1?'':'s'} waiting. Click Apply Spectral (${n}) or Clear first.`,4800);this.sync()}
 /* ---------- vertical (frequency) zoom of the Loop-Mask spectrum ---------- */
 setFreqView(lo,hi){
  const span=clamp(hi-lo,1/48,1);let a=lo,b=lo+span;if(a<0){b-=a;a=0}if(b>1){a-=b-1;b=1}
  this.ed.freqView={lo:clamp(a,0,1),hi:clamp(b,0,1)};this.ed.options.onViewChange?.();this.sync();this.syncScroll(null);
 }
 zoomFreq(factor,atU=null){const f=this.fv(),c=atU??(f.lo+f.hi)/2,lo=c-(c-f.lo)*factor,hi=c+(f.hi-c)*factor;this.setFreqView(lo,hi)}
 /** Alt + wheel: zoom around the pointer's frequency; Alt + Shift + wheel: move the frequency window; Stamp tool: the wheel sizes the stamp */
 wheel(e){
  if(!this.spectral()||!this.ed.overlay)return false;
  if(!e.altKey){
   if(this.tool!=='stamp'||!this.stamp||this.stampPhase!=='stamping'||!this.painting())return false;
   e.preventDefault();e.stopPropagation();const k=(e.deltaY||e.deltaX)<0?1.085:1/1.085;this.scaleStamp(k,k);return true;
  }
  e.preventDefault();const g=this.geometry(e.clientX,e.clientY),f=this.fv(),d=Math.sign(e.deltaY||e.deltaX);
  if(e.shiftKey){const step=(f.hi-f.lo)*.12*-d;this.setFreqView(f.lo+step,f.hi+step)}else this.zoomFreq(d>0?1.25:1/1.25,g.u);
  return true;
 }
 /* ---------- keys (only while the Spectrum view is shown) ---------- */
 handleKey(e){
  if(!this.spectral()||!this.ed.overlay)return false;
  const altGr=!!(e.getModifierState?.('AltGraph')||(e.ctrlKey&&e.altKey&&!e.metaKey));
  const noMod=!e.ctrlKey&&!e.metaKey&&!e.altKey;
  if(e.key==='\\'&&this.dirty&&(noMod||altGr)){e.preventDefault();this.toggleBypass();return true}
  if((e.key==='['||e.key===']')&&(noMod||altGr)){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key===']'?1.2:1/1.2)),4,160);const inp=this.bar?.querySelector('[data-xwe-paint-param="size"]');if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  if(!noMod)return false;
  if((e.code==='Space'||e.key===' ')&&this.handleSpaceDown(e))return true;
  const k=String(e.key).toLowerCase();
  if((this.tool==='stamp'||this.tool==='timbre'||this.tool==='donor')&&this.stampKey(e))return true;
  if(e.key==='Escape'&&this.donorPopover){e.preventDefault();this.closeDonorPopover();this.donorPickerBtn?.focus?.();return true}
  if(e.key==='Escape'&&this.stampPerspPopover){e.preventDefault();this.closeStampPerspective();this.stampPerspBtn?.focus?.();return true}
  if(e.key==='Escape'&&this.loupePopover){e.preventDefault();this.closeLoupePopover();return true}
  if(e.key==='Escape'&&this.tool==='donorExtract'&&(this.extractLasso||this.capture||this.lastExtractShape)){e.preventDefault();this.extractLasso=null;this.capture=null;this.lastExtractShape=null;this.requestDraw();return true}
  if(e.key==='Escape'&&this.tool==='partial'&&this.pSel.size){e.preventDefault();this.selectPartials(new Set());this.ed.setStatus('Partial selection released (edits kept).');return true}
  if(e.key==='Escape'&&this.tool!=='select'){e.preventDefault();this.setTool('select');return true}
  if(k==='h'&&!e.shiftKey){e.preventDefault();this.setLoupe(!this.loupeOn);return true}
  if(k==='l'&&e.shiftKey){e.preventDefault();this.toggleLayersDock();return true}
  if(k==='u'&&e.shiftKey){e.preventDefault();this.setTool('donorExtract');return true}
  const tool=k?TOOLS.find(t=>t[1]&&t[1]===k):null;
  if(tool&&!e.shiftKey){e.preventDefault();this.setTool(tool[0]);return true}
  if(e.key==='-'||e.key==='+'||e.key==='='){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key==='-'?1/1.2:1.2)),4,160);const inp=this.bar?.querySelector('[data-xwe-paint-param="size"]');if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  return false;
 }
 /** the stamp's transform keys (as in the Forge; they come first, so E rotates here instead of choosing the eraser) */
 stampKey(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return false;
  const k=String(e.key).toLowerCase();
  if(this.tool==='donor'){if(k==='r'){e.preventDefault();this.setTool('donorExtract');return true}return false}
  if(e.key==='Escape'&&this.stampPhase==='selecting'&&this.stamp){e.preventDefault();this.capture=null;this.setStampPhase('stamping');return true}
  if(this.tool==='timbre'){if(k==='r'){e.preventDefault();this.setStampPhase('selecting');return true}if(e.key==='Enter'&&this.stamp&&this.stampPhase==='selecting'){e.preventDefault();this.stampPhase='stamping';this.sync();return true}return false}
  if(k==='q'||k==='e'){e.preventDefault();this.rotateStamp(k==='q'?-1:1);return true}
  if(e.key==='Enter'&&this.stamp&&this.stampPhase==='selecting'){e.preventDefault();this.setStampPhase('stamping');return true}
  const ax={ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(ax){e.preventDefault();const d=this.arrowDelta(e),x=this.stampXf;x.sx=clamp(x.sx+ax[0]*d,STAMP_MIN,STAMP_MAX);x.sy=clamp(x.sy+ax[1]*d,STAMP_MIN,STAMP_MAX);this.syncStamp();return true}
  return false;
 }
 /** the stamp keys also work while the focus is still on a button (e.g. the stamp icon just clicked): whenever the pointer is over the
     spectrum — never in text fields, menus or other rooms (elsewhere the letters belong to the instrument) */
 stampKeyScope(e){
  if(this.tool!=='stamp'&&this.tool!=='timbre'&&this.tool!=='donor'||!this.painting())return;
  const t=e.target;if(/INPUT|SELECT|TEXTAREA/.test(t?.tagName)||t?.isContentEditable||t?.closest?.('[role=menu],[role=listbox],[role=dialog]')&&!this.ed.dialog?.contains(t))return;
  if(!this.hover)return;/* only while the pointer is over the spectrum: elsewhere the letters belong to the instrument */
  if(this.stampKey(e))e.stopImmediatePropagation();
 }
 /* ---------- listening loupe: smooth overlap-add loop & H/V size controls ---------- */
 onLoupeBtnClick(){
  if(!this.loupeOn){
   this.setLoupe(true);
   this.openLoupePopover();
  }else if(this.loupePopover){
   this.setLoupe(false);
   this.closeLoupePopover();
  }else{
   this.openLoupePopover();
  }
 }
 toggleLoupePopover(){
  if(this.loupePopover)this.closeLoupePopover();
  else this.openLoupePopover();
 }
 closeLoupePopover(){
  if(this._loupePopDown){document.removeEventListener('pointerdown',this._loupePopDown,true);this._loupePopDown=null}
  if(this._loupePopKey){document.removeEventListener('keydown',this._loupePopKey,true);this._loupePopKey=null}
  this.loupePopover?.remove();this.loupePopover=null;this._loupePopCtrls=null;
 }
 syncLoupePopover(){
  const c=this._loupePopCtrls;if(!c)return;
  const full=this.loupeOct>=LOUPE_OCT_MAX-.05;
  c.toggleBtn.setAttribute('aria-pressed',String(!!this.loupeOn));
  c.toggleBtn.textContent=this.loupeOn?'On':'Off';
  const msNorm=Math.log(this.loupeMs/LOUPE_MS_MIN)/Math.log(LOUPE_MS_MAX/LOUPE_MS_MIN)*100;
  const octNorm=Math.log(this.loupeOct/LOUPE_OCT_MIN)/Math.log(LOUPE_OCT_MAX/LOUPE_OCT_MIN)*100;
  c.msSlider.value=String(Math.round(clamp(msNorm,0,100)));
  c.msVal.textContent=this.loupeMs>=1000?(this.loupeMs/1000).toFixed(2)+' s':this.loupeMs+' ms';
  c.octSlider.value=String(Math.round(clamp(octNorm,0,100)));
  c.octVal.textContent=full?'Full':this.loupeOct.toFixed(2)+' oct';
 }
 setLoupeSize({ms,oct}={}){
  let changedMs=false,changedOct=false;
  if(Number.isFinite(ms)){const next=clamp(Math.round(ms),LOUPE_MS_MIN,LOUPE_MS_MAX);if(next!==this.loupeMs){this.loupeMs=next;changedMs=true}}
  if(Number.isFinite(oct)){const next=clamp(oct,LOUPE_OCT_MIN,LOUPE_OCT_MAX);if(Math.abs(next-this.loupeOct)>1e-4){this.loupeOct=next;changedOct=true}}
  if(!changedMs&&!changedOct)return;
  this.syncLoupePopover();
  this.savePrefs();
  if(this.loupeOn&&this.hover){
   this.loupeMove(this.hover.x,this.hover.y,{forceSwap:changedMs});
  }else if(this.loupe&&changedOct){
   this.applyLoupeFilter(this.loupe.hz,this.loupeOct,this.ed.doc?.sampleRate||48000);
  }
  this.requestDraw();
 }
 openLoupePopover(){
  if(this.loupePopover){this.syncLoupePopover();return}
  const pop=$('div',{class:'xwe-loupe-pop',role:'dialog','aria-label':'Listening loupe size','data-xwe-loupe-popover':'true'});
  const head=$('div',{class:'xwe-loupe-head'});
  const title=$('span',{class:'xwe-loupe-title'},'Listening Loupe');
  const acts=$('div',{class:'xwe-loupe-acts'});
  const toggleBtn=$('button',{type:'button',class:'xwe-loupe-toggle','data-xwe-loupe-toggle':'true','aria-pressed':String(!!this.loupeOn),title:'Turn listening loupe on or off (H)',onclick:()=>{this.setLoupe(!this.loupeOn);this.syncLoupePopover()}},this.loupeOn?'On':'Off');
  const resetBtn=$('button',{type:'button',class:'xwe-loupe-reset','data-xwe-loupe-reset':'true',title:'Reset horizontal & vertical loupe size',onclick:()=>this.setLoupeSize({ms:LOUPE_MS_DEF,oct:LOUPE_OCT_DEF})},'Reset');
  const closeBtn=$('button',{type:'button',class:'xwe-loupe-close','aria-label':'Close loupe settings',onclick:()=>this.closeLoupePopover()},'×');
  acts.append(toggleBtn,resetBtn,closeBtn);
  head.append(title,acts);
  const body=$('div',{class:'xwe-loupe-sliders'});
  const makeRow=(key,labelText,hint,onInput)=>{
   const row=$('div',{class:'xwe-loupe-row'});
   const top=$('div',{class:'xwe-loupe-row-top'});
   const lbl=$('span',{class:'xwe-loupe-lbl'},labelText);
   const val=$('span',{class:'xwe-loupe-val'});
   top.append(lbl,val);
   const inp=$('input',{type:'range',min:'0',max:'100',step:'1','data-xwe-loupe-slider':key,'aria-label':labelText,title:hint});
   inp.addEventListener('input',()=>onInput(Number(inp.value)));
   row.append(top,inp);
   return {row,inp,val};
  };
  const rMs=makeRow('ms','↔ Horizontal (Time)','Time window length around the pointer (80 ms – 2.4 s)',v=>{
   const ms=LOUPE_MS_MIN*Math.pow(LOUPE_MS_MAX/LOUPE_MS_MIN,clamp(v,0,100)/100);
   this.setLoupeSize({ms});
  });
  const rOct=makeRow('oct','↕ Vertical (Freq)','Frequency bandwidth around the pointer (0.15 oct – Full spectrum)',v=>{
   const oct=LOUPE_OCT_MIN*Math.pow(LOUPE_OCT_MAX/LOUPE_OCT_MIN,clamp(v,0,100)/100);
   this.setLoupeSize({oct});
  });
  body.append(rMs.row,rOct.row);
  const foot=$('div',{class:'xwe-loupe-foot'},'H toggles listening · hover spectrum to audition');
  pop.append(head,body,foot);
  document.body.append(pop);
  this.loupePopover=pop;
  this._loupePopCtrls={toggleBtn,msSlider:rMs.inp,msVal:rMs.val,octSlider:rOct.inp,octVal:rOct.val};
  this.syncLoupePopover();
  const rect=this.loupeBtn?.getBoundingClientRect?.();
  if(rect){
   const pw=232,ph=158;
   const left=clamp(Math.round(rect.right-pw),8,Math.max(8,(root.innerWidth||1200)-pw-8));
   const top=rect.bottom+6+ph>(root.innerHeight||800)?Math.max(8,Math.round(rect.top-ph-6)):Math.round(rect.bottom+6);
   pop.style.left=left+'px';pop.style.top=top+'px';
  }
  this._loupePopDown=e=>{
   if(pop.contains(e.target)||this.loupeBtn?.contains(e.target))return;
   this.closeLoupePopover();
  };
  this._loupePopKey=e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();this.closeLoupePopover()}
  };
  document.addEventListener('pointerdown',this._loupePopDown,true);
  document.addEventListener('keydown',this._loupePopKey,true);
 }
 setLoupe(on){
  this.loupeOn=!!on;if(!on)this.loupeStop();
  this.ed.setStatus(on?'Listening loupe on: hover over the spectrum to hear a smooth loop under the pointer (H turns it off).':'Listening loupe off.');
  if(on&&this.hover)this.loupeMove(this.hover.x,this.hover.y,{forceSwap:true});
  this.syncLoupePopover();
  this.sync();
 }
 /** Persistent critically-damped 4th-order Butterworth HPF+LPF flat-top band window (zero high-Q resonance or startup pops). */
 ensureLoupeBus(ctx,hz,oct,sr){
  if(this._loupeBus&&this._loupeBus.ctx===ctx)return this._loupeBus;
  if(this._loupeBus){
   const old=this._loupeBus;this._loupeBus=null;
   try{old.input.disconnect();old.center.disconnect();old.hp1.disconnect();old.hp2.disconnect();old.lp1.disconnect();old.lp2.disconnect();old.makeup.disconnect()}catch{}
  }
  const input=ctx.createGain();input.gain.value=1;
  const center=ctx.createBiquadFilter();center.type='peaking';center.frequency.value=hz;center.Q.value=.7071;if(center.gain)center.gain.value=0;
  const hp1=ctx.createBiquadFilter();hp1.type='highpass';hp1.Q.value=.7071;
  const hp2=ctx.createBiquadFilter();hp2.type='highpass';hp2.Q.value=.7071;
  const lp1=ctx.createBiquadFilter();lp1.type='lowpass';lp1.Q.value=.7071;
  const lp2=ctx.createBiquadFilter();lp2.type='lowpass';lp2.Q.value=.7071;
  const makeup=ctx.createGain();makeup.gain.value=.78;
  input.connect(center);center.connect(hp1);hp1.connect(hp2);hp2.connect(lp1);lp1.connect(lp2);lp2.connect(makeup);makeup.connect(ctx.destination);
  this._loupeBus={ctx,input,center,hp1,hp2,lp1,lp2,makeup,filters:[center,hp1,hp2,lp1,lp2]};
  this.applyLoupeFilter(hz,oct,sr,true);
  return this._loupeBus;
 }
 applyLoupeFilter(hz,oct,sr,immediate=false){
  const bus=this._loupeBus;if(!bus)return {fLo:20,fHi:sr*.47,Q:1};
  const nyq=sr*.47,full=oct>=LOUPE_OCT_MAX-.05;
  const halfRatio=Math.pow(2,oct*.5);
  const fLo=full?20:clamp(hz/halfRatio,20,nyq*.92);
  const fHi=full?nyq:clamp(hz*halfRatio,Math.min(nyq,fLo*1.05),nyq);
  const r=Math.max(1.025,Math.sqrt(fHi/Math.max(20,fLo)));
  const r4=Math.pow(r,-4),passMag=full?1:1/((1+r4)*(1+r4));
  const targetGain=clamp(.76/Math.max(.34,passMag),.68,1.55);
  const now=bus.ctx.currentTime||0,tau=.028;
  const setParam=(param,val)=>{if(!param)return;if(immediate||typeof param.setTargetAtTime!=='function')param.value=val;else param.setTargetAtTime(val,now,tau)};
  setParam(bus.center.frequency,hz);
  setParam(bus.hp1.frequency,fLo);setParam(bus.hp2.frequency,fLo);
  setParam(bus.lp1.frequency,fHi);setParam(bus.lp2.frequency,fHi);
  setParam(bus.makeup.gain,targetGain);
  const bw=Math.max(1,fHi-fLo),Q=clamp(hz/bw,.25,30);
  if(this.loupe){this.loupe.hz=hz;this.loupe.fLo=fLo;this.loupe.fHi=fHi;this.loupe.oct=oct;this.loupe.Q=Q}
  return {fLo,fHi,Q};
 }
 /** Smooth overlap-add loop of loupeMs around the pointer through a critically-damped Butterworth band window of loupeOct octaves. */
 loupeMove(x,y,opts={}){
  const ed=this.ed,doc=ed.doc;if(!doc||!this.spectral()||!ed.overlay)return;
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;
  const g=this.geometry(x,y),core=P(),sr=doc.sampleRate,hz=clamp(core.uToHz(g.u,sr),30,sr*.45);
  const oct=clamp(this.loupeOct||LOUPE_OCT_DEF,LOUPE_OCT_MIN,LOUPE_OCT_MAX);
  const half=Math.max(Math.round(sr*(LOUPE_MS_MIN/2000)),Math.round(sr*(this.loupeMs/2000))),t=Math.round(g.frame);
  const ctx=ed.ensureAudioContext?.()||(ed.audioContext||=(()=>{try{return new AC({latencyHint:'playback'})}catch{return new AC()}})());
  if(!ctx)return;
  const lp=this.loupe,key=doc.id+'|'+doc.revision+'|'+(this.dirty&&!this.bypassPreview?this.session.renderedVersion:-1);
  if(lp&&!opts.forceSwap&&Math.abs(t-lp.t)<half*.5&&lp.half===half&&lp.key===key){
   ctx.resume?.();
   this.applyLoupeFilter(hz,oct,sr,false);
   this.requestDraw();
   return;
  }
  const nowPerf=performance.now();
  if(lp&&!opts.forceSwap&&nowPerf-(this._loupeLastSwapMs||0)<26){
   this.applyLoupeFilter(hz,oct,sr,false);
   if(!this._loupeSwapTimer){
    this._loupeSwapTimer=root.setTimeout(()=>{this._loupeSwapTimer=0;if(this.loupeOn&&this.hover)this.loupeMove(this.hover.x,this.hover.y,{forceSwap:true})},28);
   }
   this.requestDraw();
   return;
  }
  if(this._loupeSwapTimer){root.clearTimeout(this._loupeSwapTimer);this._loupeSwapTimer=0}
  this._loupeLastSwapMs=nowPerf;
  ed.options.stopSourcePreview?.();
  ed.stopAudio?.({keepContext:true,keepLoupe:true});
  ctx.resume?.();
  const bus=this.ensureLoupeBus(ctx,hz,oct,sr);
  const {fLo,fHi,Q}=this.applyLoupeFilter(hz,oct,sr,!lp);
  const src=this.previewChannels()||doc.channels,a=clamp(t-half,0,Math.max(0,doc.frames-2)),b=clamp(t+half,a+2,doc.frames),n=b-a;
  const buf=ctx.createBuffer(Math.min(2,src.length),n,sr);
  for(let c=0;c<buf.numberOfChannels;c++)buf.copyToChannel(buildLoupeLoopSamples(src[c],a,b,sr),c);
  const node=ctx.createBufferSource();node.buffer=buf;node.loop=true;
  const voiceGain=ctx.createGain(),now=ctx.currentTime||0,xfade=.042;
  voiceGain.gain.setValueAtTime(0,now);voiceGain.gain.linearRampToValueAtTime(1,now+xfade);
  node.connect(voiceGain);voiceGain.connect(bus.input);node.start(now);
  this.loupeStop(xfade);
  this.loupe={node,filters:bus.filters,gain:voiceGain,t,half,hz,fLo,fHi,oct,Q,key,a,b};this.requestDraw();
 }
 loupeStop(fade=.042){
  if(this._loupeSwapTimer){root.clearTimeout(this._loupeSwapTimer);this._loupeSwapTimer=0}
  const lp=this.loupe;if(!lp)return;this.loupe=null;
  try{
   const ctx=lp.gain.context,now=ctx.currentTime||0,gp=lp.gain.gain;
   if(typeof gp.cancelAndHoldAtTime==='function')gp.cancelAndHoldAtTime(now);
   else{gp.cancelScheduledValues(now);gp.setValueAtTime(gp.value,now)}
   gp.linearRampToValueAtTime(0,now+fade);
   lp.node.stop(now+fade+.015);
   root.setTimeout(()=>{try{lp.node.disconnect()}catch{}try{lp.gain.disconnect()}catch{}},Math.round((fade+.06)*1000));
  }catch{}
  this.requestDraw();
 }
 /* ---------- session ---------- */
 /** a short visible message on the spectrum and in the parameter row (the editor status line is for screen readers) */
 syncMorphStarCursor(){
  const canvas=this.targetCanvas(),other=this.isScratch()?this.ed.options.detailCanvas:this.ed.scratchCanvas;
  if(other&&other.dataset.xweMorphStarCursor!==undefined)delete other.dataset.xweMorphStarCursor;
  if(!canvas)return;
  const ax=this.hover?.shift?'vert':(this.morphAxis||'free');
  const onResizeEdge=canvas.dataset.xweWorkspaceEdge==='true'&&!this.stroke;
  const starActive=!onResizeEdge&&this.painting()&&this.tool==='morph'&&this.morphMode==='push'&&ax==='free'&&(this.morphCursor||'complement')!=='off';
  if(starActive){if(canvas.dataset.xweMorphStarCursor!=='true')canvas.dataset.xweMorphStarCursor='true'}
  else if(canvas.dataset.xweMorphStarCursor!==undefined)delete canvas.dataset.xweMorphStarCursor;
 }
 setMorphCursor(mode,announce=false){
  const entry=MORPH_CURSOR_MODES.find(m=>m[0]===mode)||MORPH_CURSOR_MODES[0];
  this.morphCursor=entry[0];
  try{root.localStorage?.setItem(MORPH_CURSOR_KEY,entry[0])}catch{}
  for(const inst of live){if(inst!==this){inst.morphCursor=entry[0];inst.sync();if(inst.hover)inst.updateCursorImmediate(null,true)}}
  this.sync();
  if(this.hover)this.updateCursorImmediate(null,true);
  if(announce)this.notice(`Star cursor: ${entry[1]} — ${entry[2]}`,2600);
 }
 cycleMorphCursor(){
  const idx=MORPH_CURSOR_MODES.findIndex(m=>m[0]===this.morphCursor);
  const next=MORPH_CURSOR_MODES[(idx+1)%MORPH_CURSOR_MODES.length][0];
  this.setMorphCursor(next,true);
 }
 notice(text,ms=4200){this.noticeText=text;this.noticeUntil=performance.now()+ms;this.ed.setStatus(text);if(this.info)this.info.textContent=text;this.requestDraw();if(this._noticeTimer)root.clearTimeout(this._noticeTimer);this._noticeTimer=root.setTimeout(()=>{this._noticeTimer=0;this.sync();this.requestDraw()},ms+30)}
 /** Painting works anywhere in the file (the purple mask only decides what is heard and sent on). The session is a window of at most
     20 s around where the stroke starts; a stroke outside an open session GROWS it (whole hops, the strokes keep their place); beyond
     20 s the open window is applied (one undo step) and a new one opens there. */
 ensureSession(atFrame=null,margin=0,brushSpan=0){
  const doc=this.ed.doc,core=P();if(!doc||!core)return null;
  if(this.session){
   if(sameAudioDoc(this.session.doc,doc))this.session.doc=doc;
   else this.discard('The audio changed: the open spectral edits were discarded.');
  }
  const sr=doc.sampleRate,view=this.activeViewport(),A=0,B=doc.frames,max=Math.round(MAX_SEC*sr);
  if(atFrame==null)atFrame=Math.round((view.start+view.end)/2);
  const w0=Math.max(A,atFrame-margin),w1=Math.min(B,atFrame+margin);
  if(this.session){
   const s=this.session;
   if(w0>=s.a&&w1<=s.b)return s;
   if(!this.dirty)this.discard(null);/* nothing painted yet: the window follows the brush */
   else{
    const H=core.HOP;let a2=s.a,b2=s.b;
    if(w0<s.a)a2=s.a-Math.min(Math.ceil((s.a-w0)/H),Math.floor((s.a-A)/H))*H;
    if(w1>s.b)b2=Math.min(B,w1);
    if(b2-a2<=max&&(a2<s.a||b2>s.b)){this.growSession(a2,b2);return this.session}
    /* Avoid slicing a circular brush dab into a semicircle against an invisible internal 20 s window edge:
       if the brush footprint (plus the STFT taper margin) overhangs s.a > A or s.b < B, auto-apply and re-center. */
    const edgePad=Math.ceil(core.N/2+2*H);
    const need=Math.min(Math.floor(max*.4),Math.max(0,brushSpan)+edgePad);
    const hitsInternalEdge=(s.a>A&&atFrame-need<s.a)||(s.b<B&&atFrame+need>s.b);
    if(atFrame>=s.a&&atFrame<=s.b&&!hitsInternalEdge)return s;
    if(!this.autoApply){
     this.notice(`Applying the open ${MAX_SEC} s spectral window (one undo step) — then paint on here.`);
     this.autoApply=this.apply().then(()=>{this.autoApply=null;this.notice('Applied. The stroke continues in a new window.',2500)});
    }
    return null;
   }
  }
  let a=A,b=B;
  if(b-a>max){
   /* WINDOW-VIEW-01: the window covers the whole visible part whenever that fits, so its edges lie off screen instead of cutting a
      hard seam through the spectrum you are working on; only a view wider than the window falls back to centring on the brush */
   let c=Math.round(atFrame??(A+B)/2);
   const vs=Math.max(A,Math.round(view.start)),ve=Math.min(B,Math.round(view.end)),pad=Math.round(2*core.N+core.HOP*4);
   if(ve-vs+2*pad<=max)c=clamp(c,ve+pad-max/2,vs-pad+max/2);else if(ve-vs<=max)c=Math.round((vs+ve)/2);
   c=clamp(c,A+max/2,B-max/2);
   a=Math.max(A,Math.floor((c-max/2)/core.HOP)*core.HOP);
   b=Math.min(B,a+max);
  }
  if((b-a)/sr<MIN_SEC){this.notice('The audio is shorter than '+MIN_SEC*1000+' ms: nothing to paint.');return null}
  const lay=core.layout(a,b),C=Math.min(2,doc.channels.length);
  const layApi=LAY();
  const firstLayer=layApi?layApi.createLayer({id:'ly_'+(++this._layerSeq),name:'Layer 1',colorIndex:0,frames:lay.frames,C}):null;
  const fields=firstLayer?firstLayer.fields:(()=>{const n=lay.frames*core.ROWS,f={gain:[],dy:[],dx:[]};for(let c=0;c<C;c++){const g=new Float32Array(n);g.fill(1);f.gain.push(g);f.dy.push(new Float32Array(n));f.dx.push(new Float32Array(n))}return f})();
  const e0=Math.max(0,a-core.N),e1=Math.min(doc.frames,b+core.N);
  const baseAsset=this.isScratch()?(this.ed.scratchPeakAsset?.asset||{channelCount:C,leftSamples:doc.channels[0],rightSamples:doc.channels[1],monoSamples:doc.channels[0],sampleRate:sr}):(this.ed.source?.sourceAsset||this.ed.committedAsset||null);
  this.session={id:++this.job,doc,sr,a,b,lay,C,fields,layers:firstLayer?[firstLayer]:[],activeLayerId:firstLayer?firstLayer.id:null,compKey:'',compFields:null,baseAsset,excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},
   preview:null,work:null,asset:null,vis:[],visDirty:null,version:0,renderedVersion:-1,renderCache:new Map()};
  this.undoStack=[];this.redoStack=[];this._layersHaveContent=false;
  this.initRunner(this.session);
  if(B-A>max)this.notice(`Painting in a ${MAX_SEC} s compute window (${(a/sr).toFixed(1)}–${(b/sr).toFixed(1)} s); it widens or commits automatically as you paint.`);
  return this.session;
 }
 /** the optional fields a tool writes are created the first time it is used in a session (defaults = no change) */
 ensureFields(names){
  const s=this.session,core=P(),n=s.lay.frames*core.ROWS;
  for(const name of names)if(!s.fields[name]){const d=core.FIELD_DEFAULTS[name]||0;s.fields[name]=Array.from({length:s.C},()=>{const f=new Float32Array(n);if(d)f.fill(d);return f})}
 }
 fieldsFor(tool){
  if(tool==='morph'){
   if(!this._spaceHeld)return [];
   if(this.morphCrossMode==='pin')return ['pin'];
   if(this.morphMode==='relax')return [];
   return ['lx','ly','lg','lv'];
  }
  if(tool==='clone')return this.cloneMix==='warp'?[]:['lx','ly','lg','lv'];/* Warp writes dx / dy (always there); Replace / Layer: the copy is a layer */
  if(tool==='brush')return this.brushMode==='paint'?['add','grain']:[];
  if(ADD_TOOLS.has(tool))return ['add','grain'];
  if(tool==='gradient')return this.fieldsFor(this.gradTool);
  if(tool==='fx')return ['fx:'+this.fxType];
  if(tool==='donor'){if(!this.donorSlot)return [];const f=['dn:'+this.donorSlot+':'+this.donorMode];if(this.donorBlendSlot&&this.donorBlendSlot!==this.donorSlot)f.push('dn:'+this.donorBlendSlot+':'+this.donorMode);return f}/* blend: B's field exists BEFORE the stroke, so its undo snapshot holds it */
  return FIELD_OF[tool]?[FIELD_OF[tool]]:[];
 }
 /** widen the open session to [a2, b2) (a2 lies whole hops before a): fields, undo steps and tint move by whole columns */
 growSession(a2,b2){
  const s=this.session,core=P(),R=core.ROWS,off=Math.round((s.a-a2)/core.HOP),lay=core.layout(a2,b2),n=lay.frames*R,doc=s.doc;
  const move=(arr,def)=>arr.map(old=>{const f=new Float32Array(n);if(def)f.fill(def);f.set(old.subarray(0,Math.min(old.length,n-off*R)),off*R);return f});
  if(s.layers?.length&&LAY()){
   LAY().growLayers(s.layers,lay.frames,off,s.C,core.FIELD_DEFAULTS,R);
   const al=this.activeLayer(s);if(al)s.fields=al.fields;
   s.compKey='';s.compFields=null;
  }else{
   for(const name of Object.keys(s.fields))s.fields[name]=move(s.fields[name],core.FIELD_DEFAULTS[name]||0);
  }
  const shift=e=>{
   if(e.kind==='layerOp'){
    if(LAY()){
     if(e.before?.layers)LAY().growLayers(e.before.layers,lay.frames,off,s.C,core.FIELD_DEFAULTS,R);
     if(e.after?.layers)LAY().growLayers(e.after.layers,lay.frames,off,s.C,core.FIELD_DEFAULTS,R);
    }
    return;
   }
   e.cols=e.cols.map(c=>c+off);e.c0+=off;e.c1+=off;for(const k of ['before','after'])e[k]=new Map([...e[k]].map(([c,v])=>[c+off,v]));
  };
  this.undoStack.forEach(shift);this.redoStack.forEach(shift);
  if(this.pending){this.pending.resolve(false);this.pending=null}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  this.cancelQueuedRenders();
  const e0=Math.max(0,a2-core.N),e1=Math.min(doc.frames,b2+core.N);
  Object.assign(s,{a:a2,b:b2,lay,id:++this.job,excerpt:{start:e0,channels:doc.channels.slice(0,s.C).map(ch=>ch.slice(e0,e1))},analysis:null,preview:null,work:null,workPool:null,asset:null,vis:[],visDirty:null,rendered:false,renderedVersion:-1,renderCache:new Map(),skel:null,skelId:0,skelPending:false,tracks:null,tracksId:0,voices:null,liveDirty:null});s.version++;
  if(s.matGraph&&MG())MG().updateSource(s.matGraph,{docId:doc.id,docRevision:doc.revision,sampleRate:s.sr,a:a2,b:b2,frames:lay.frames,C:s.C,N:core.N,hop:core.HOP,layFirst:lay.first});
  this.warp=null;this.warpImg=null;this.warpPx=null;s.wetKey={};s.wetJobs={};s.wetAssets={};s.donorSent={};if(s.donorAnchor)for(const k in s.donorAnchor)s.donorAnchor[k]+=off;this.pSel=new Set();this.pEdit=null;this.updateVis(0,lay.frames-1,0,R-1);this.initRunner(s);this.scheduleRender(0);
  this.notice(`Spectral window widened to ${(a2/s.sr).toFixed(1)}–${(b2/s.sr).toFixed(1)} s.`,2500);
 }
 cancelQueuedRenders(){
  this.renderQueued=false;
  if(this._queuedResolvers.length){const rs=this._queuedResolvers;this._queuedResolvers=[];for(const r of rs)try{r(false)}catch{}}
 }
 clearOverlay(){
  if(this.overlay){try{const ctx=this.overlay.getContext('2d');if(ctx)ctx.clearRect(0,0,this.overlay.width,this.overlay.height)}catch{}}
  this.hideCursorLayer();
  this.requestDraw();
 }
 discard(message){
  if(this.tick){root.clearInterval(this.tick);this.tick=0}
  if(this.stroke){this.stroke=null;this.finishStroke=null}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
  if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
  if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
  if(this._progDrawTimer){root.clearTimeout(this._progDrawTimer);this._progDrawTimer=0}
  this.loupeStop(.01);
  this.bypassPreview=false;this._partialDragging=false;this._pHover=null;this._tracksCache=null;this._layersHaveContent=false;this._renamingLayerId=null;
  this.session=null;this.undoStack=[];this.redoStack=[];this.warp=null;this.warpImg=null;this.warpPx=null;this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
  this.clearOverlay();
  if(message)this.ed.setStatus(message);
  this.notifySurfaceRedraw();this.sync();
 }
 /** the edit layer is dropped ONLY when the underlying PCM audio changes (never on purple mask or viewport changes) */
 docChanged(){
  if(this.gridCache&&!sameAudioDoc(this.gridCache.doc,this.ed.doc)){this.stopGridPreview();this.gridCache=null;this.gridMapView?.update(null)}
  if(this.gridJob&&!sameAudioDoc(this.gridDoc,this.ed.doc)){try{this.gridJob.abort()}catch{}}
  this.ed.refreshGridStatus?.();
  if(!this.session||this.applying){this.warp=null;this.warpImg=null;this.warpPx=null;this._tracksCache=null;this.clearOverlay();if(this.tool==='partial'&&!this.applying)this.ensurePartialsReady();if(!this.session&&!this.applying&&!this._restoringDraft)void this.tryAutoRestoreClipDraft();return}
  if(sameAudioDoc(this.session.doc,this.ed.doc)){this.session.doc=this.ed.doc;this.requestDraw();return}
  this.discard(this.dirty?'The audio changed: the open spectral edits were discarded.':null);
  if(this.tool==='partial')this.ensurePartialsReady();
  if(!this.applying&&!this._restoringDraft)void this.tryAutoRestoreClipDraft();
 }
 /* ---------- worker ---------- */
 workerOK(){
  if(this.worker||this.workerFailed)return !!this.worker;
  try{
   const body="const sessions=new Map();"+
    "self.onmessage=function(e){const d=e.data;try{if(d.kind==='init'){sessions.clear();sessions.set(d.id,P.analyze(d.excerpt,d.sampleRate,d.a,d.b));}"+
    "else if(d.kind==='skel'){const an=sessions.get(d.id);if(an){if(!an._tracks)an._tracks=P.partials(an);if(!an._skel)an._skel=P.skeleton(an._tracks,an.lay.frames);self.postMessage({kind:'skel',id:d.id,tracks:an._tracks,skel:an._skel});}}"+
    "else if(d.kind==='donor'){const an=sessions.get(d.id);if(an){an.donors=an.donors||{};an.donors[d.slot]=P.prepDonor(d.excerpt,d.sampleRate,d.band,d.highRes?{highRes:true}:null);}}"+
    "else if(d.kind==='wet'){const an=sessions.get(d.id);if(an){an.wets=an.wets||{};an.wets[d.slot]=P.analyze(d.excerpt,d.sampleRate,d.a,d.b);}}"+
    "else if(d.kind==='renderSub'){const subAn=P.analyze(d.excerpt,d.sampleRate,d.subA,d.subB);"+
    "const out=P.render(subAn,d.fields,{ipdLock:d.ipdLock,engine:d.engine,stn:d.stn,formantLock:d.formantLock,crossMode:d.crossMode,highBand:d.highBand!==false,wets:{},donors:{}});"+
    "self.postMessage({kind:'result',id:d.id,job:d.job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite,isSub:true},out.channels.map(c=>c.buffer));}"+
    "else if(d.kind==='render'){const an=sessions.get(d.id);if(!an)throw new Error('spectral session not analysed');const dn={};let wantSkel=false;for(const k in (d.donorCfg||{}))if(d.donorCfg[k]&&d.donorCfg[k].needSkel){wantSkel=true;break;}"+
    "if(wantSkel&&!an._skel){if(!an._tracks)an._tracks=P.partials(an);an._skel=P.skeleton(an._tracks,an.lay.frames);self.postMessage({kind:'skel',id:d.id,tracks:an._tracks,skel:an._skel});}"+
    "for(const k in (d.donorCfg||{}))if(an.donors&&an.donors[k]){const c=Object.assign({},d.donorCfg[k],{data:an.donors[k]});if(c.needSkel&&an._skel){const sk=an._skel;if(c.follow!==false)c.skel={f0:sk.f0,w:sk.w,vAmp:sk.vAmp,vid:sk.vid,age:sk.age,noteLen:sk.noteLen,maxNotes:sk.maxNotes};c.flux=sk.flux||null;if((c.timing==='elastic'||c.timing==='notes')&&sk.notes)c.onsets=sk.onsets;}dn[k]=c;}"+
    "const out=P.render(an,d.fields,{ipdLock:d.ipdLock,engine:d.engine,stn:d.stn,formantLock:d.formantLock,crossMode:d.crossMode,highBand:d.highBand!==false,wets:an.wets||{},donors:dn});"+
    "self.postMessage({kind:'result',id:d.id,job:d.job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite},out.channels.map(c=>c.buffer));}}"+
    "catch(err){self.postMessage({kind:'error',id:d.id,job:d.job,message:String(err&&err.message||err)});}};";
   this._workerHandle=this.spawnCoreWorker(body);
   this.worker=this._workerHandle.worker;
   this.worker.onmessage=e=>this.onWorker(e.data);
   this.worker.onerror=e=>{console.warn('[Spectral Paint] worker failed, computing on the main thread:',e.message);this.dropWorker();this.workerFailed=true;if(this.session)this.initRunner(this.session);this.scheduleRender(0)};
   return true;
  }catch(error){console.warn('[Spectral Paint] no worker, computing on the main thread:',error);this.workerFailed=true;return false}
 }
 dropWorker(){try{this._workerHandle?.dispose?.()}catch{}this._workerHandle=null;this.worker=null;this.workerBusy=false;if(this.pending){this.pending.resolve(false);this.pending=null}this.cancelQueuedRenders()}
 initRunner(s){
  /* STAMP-PAD-01: an 'init' clears EVERYTHING the worker held (the worker keeps one session). A session re-initialised after a workspace
     switch Project ⇄ Scratchpad (or after the worker fell back to the main thread) still believed its FX wets and donors were there:
     the next render silently left those strokes out, so painted FX / donor areas jumped back to the unedited sound. Send them again. */
  s.donorSent={};s.skelPending=false;
  const wets=Object.entries(s.wetAssets||{}).filter(([t,wa])=>wa&&s.wetKey?.[t]!=null);
  if(this.workerOK()){
   this.worker.postMessage({kind:'init',id:s.id,excerpt:s.excerpt,sampleRate:s.sr,a:s.a,b:s.b});
   for(const [t,wa] of wets)this.worker.postMessage({kind:'wet',id:s.id,slot:t,excerpt:{start:Math.round(wa.__specOffset||0),channels:chansOf(wa).slice(0,s.C)},sampleRate:s.sr,a:s.a,b:s.b});
  }else{
   s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);
   for(const [t,wa] of wets){s.analysis.wets=s.analysis.wets||{};s.analysis.wets[t]=P().analyze({start:Math.round(wa.__specOffset||0),channels:chansOf(wa).slice(0,s.C)},s.sr,s.a,s.b)}
  }
 }
 /** SPAINT-MEM-01: the full-length preview PCM (the song with the session window replaced by the rendered preview) lives in TWO pooled
     buffer sets per session (double buffering): the shown state keeps its set, the next result is written into the other one. Only the
     window is rewritten. Before, every render and every cached Undo/Redo allocated a fresh full-song copy (≈ 80 MB per stroke on a 4-minute
     stereo song), and the spectrogram cache kept them alive: GBs within minutes of painting. A recycled set is first retired from the
     spectrogram cache, so no unfinished picture ever reads overwritten PCM. */
 previewWork(s,preview){
  const src=s.doc.channels,len=preview?.[0]?.length||0;
  let pool=s.workPool;
  if(!pool||pool.src.length!==src.length||pool.src.some((ch,i)=>ch!==src[i])){pool=s.workPool={src:src.slice(),sets:[]}}
  let set=pool.sets.find(x=>x.ch!==s.work);/* at most two sets: one is shown, the other is free */
  if(!set){set={ch:src.map(ch=>ch.slice()),a:s.a,len:0};pool.sets.push(set)}
  else SPEC()?.retire?.(set.ch);
  /* undo what the previous state wrote here, then write this one */
  if(set.len)for(let c=0;c<set.ch.length;c++)set.ch[c].set(src[c].subarray(set.a,set.a+set.len),set.a);
  for(let c=0;c<Math.min(s.C,set.ch.length);c++)set.ch[c].set(preview[c].subarray(0,Math.min(len,src[c].length-s.a)),s.a);
  set.a=s.a;set.len=Math.min(len,src[0].length-s.a);
  s.workRev=++this._workRevSeq;
  return set.ch;
 }
 ensureMaterialGraph(s=this.session){
  if(!s||!MG())return null;
  const core=P();
  if(!s.matGraph){
   s.matGraph=MG().createGraph({
    docId:s.doc?.id||'',
    docRevision:s.doc?.revision||0,
    sampleRate:s.sr,
    a:s.a,
    b:s.b,
    frames:s.lay.frames,
    C:s.C,
    N:core.N,
    hop:core.HOP,
    layFirst:s.lay.first,
   });
  }
  this.syncFxGraphNode(s);
  return s.matGraph;
 }
 syncFxGraphNode(s=this.session){
  const mg=MG();
  if(!mg)return {invalidatedRender:false,fxChanged:false};
  const nodes=Array.isArray(this.ed?.nodes)?this.ed.nodes:[];
  const bypassed=!!this.ed?.bypass;
  const activeCount=nodes.filter(n=>n&&n.enabled!==false).length;
  const fxSig=mg.computeFxChainSignature?mg.computeFxChainSignature(nodes,bypassed):'fx:none';
  if(!s?.matGraph)return {invalidatedRender:false,fxChanged:false,fxCount:activeCount,fxBypassed:bypassed};
  return mg.setFxSignature(s.matGraph,fxSig,activeCount,bypassed);
 }
 materialRenderParams(s=this.session){
  return {
   engine:this.engine,
   ipdLock:(s?.C||1)===2,
   stn:!!this.morphStn,
   formantLock:!!this.morphFormant,
   crossMode:this.morphCrossMode==='fuse'?'fuse':'penetrate',
   paramRev:s?.paramRev||0,
  };
 }
 stackSig(){const pr=this.session?.paramRev||0,mOpt=(this.morphStn?'S':'')+(this.morphFormant?'F':'')+(this.morphCrossMode==='fuse'?'X':''),lSig=this.session?.layers?.length&&LAY()?LAY().layersSignature(this.session.layers):'';return this.engine+(mOpt?'|m'+mOpt:'')+(pr?'|p'+pr:'')+(lSig?'|L:'+lSig:'')+'|'+this.undoStack.map(e=>e.id||0).join(',')}
 /** Instant 0 ms restore of a previously rendered state via Material Dependency Graph (Solo/Mute/Opacity/A-B/Undo/Redo) — zero worker recompute */
 restoreCachedRender(){
  const s=this.session;if(!s||!this.dirty)return false;
  let preview=null,stateKey='';
  const mg=MG(),g=mg&&s.layers?.length?this.ensureMaterialGraph(s):null;
  if(g){
   const plan=mg.planEvaluation(g,{layers:s.layers,renderParams:this.materialRenderParams(s),forceFull:false});
   if(plan.mode==='cache-hit'&&plan.cached?.channels){
    preview=plan.cached.channels;
    stateKey=`sp:${this._instId}:${s.id}:mg:${plan.compositeKey}:${plan.renderParamsKey}`;
   }
  }
  if(!preview&&s.renderCache){
   const sig=this.stackSig(),hit=s.renderCache.get(sig);
   if(hit){preview=hit.preview;stateKey=hit.stateKey}
  }
  if(!preview)return false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  s.preview=preview;
  const work=this.previewWork(s,preview);
  s.work=work;
  const prevAsset=s.asset;
  s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
  this.seedSpectrum(s,prevAsset);
  s.rendered=true;s.renderedVersion=s.version;this.warp=null;s.liveDirty=null;
  this.notifySurfaceRedraw();
  this.notifyAudioChanged();
  this.sync();
  return true;
 }
 scheduleRender(delay=70){
  if(!this.session)return;
  if(this.renderTimer)root.clearTimeout(this.renderTimer);
  this.renderTimer=root.setTimeout(()=>{this.renderTimer=0;this.renderNow()},delay);this.sync();
 }
 flushQueuedRender(){
  if(!this.renderQueued||this.workerBusy||!this.session)return;
  this.renderQueued=false;
  const rs=this._queuedResolvers;this._queuedResolvers=[];
  this.renderNow().then(ok=>{for(const r of rs)try{r(ok)}catch{}});
 }
 canUseNativeMorph(s,fields,engine,donorCfg){
  const desk=root.__XenDesktop;
  if(!desk?.isDesktop||this._nativeMorphFailed||typeof root.fetch!=='function')return false;
  const tok=String(desk.token||root.__xenDesktopToken||'');
  if(!tok||engine!=='phase-warp')return false;
  if(!s||s.C<1||s.C>2||!s.excerpt?.channels||s.excerpt.channels.length<s.C||!(s.lay?.frames>0))return false;
  if(donorCfg&&Object.keys(donorCfg).length)return false;
  const NATIVE_IDS={gain:0,dy:1,dx:2,lx:3,ly:4,lg:5,lx1:6,ly1:7,lg1:8,lx2:9,ly2:10,lg2:11,lx3:12,ly3:13,lg3:14,lv:15,pin:16};
  for(const k of Object.keys(fields))if(!(k in NATIVE_IDS))return false;
  return true;
 }
 encodeNativeMorphPayload(s,fields,opts){
  const NATIVE_IDS={gain:0,dy:1,dx:2,lx:3,ly:4,lg:5,lx1:6,ly1:7,lg1:8,lx2:9,ly2:10,lg2:11,lx3:12,ly3:13,lg3:14,lv:15,pin:16};
  const defs=P().FIELD_DEFAULTS;
  const active=[];
  for(const [name,arr] of Object.entries(fields)){
   const id=NATIVE_IDS[name];if(id==null||!arr||arr.length<s.C)continue;
   const d=defs[name]||0;let any=false;
   for(let c=0;c<s.C&&!any;c++){const f=arr[c];for(let i=0;i<f.length;i++)if(f[i]!==d){any=true;break}}
   if(any)active.push([id,arr]);
  }
  const C=s.C,exLen=s.excerpt.channels[0].length|0,frames=s.lay.frames>>>0,perChFloats=frames*512;
  const totalBytes=48+C*exLen*4+active.length*(4+C*perChFloats*4);
  const buf=new ArrayBuffer(totalBytes),dv=new DataView(buf),u8=new Uint8Array(buf);
  u8[0]=0x58;u8[1]=0x4d;u8[2]=0x52;u8[3]=0x50; /* "XMRP" */
  let flags=0;
  if(opts.ipdLock)flags|=1;
  if(opts.stn)flags|=2;
  if(opts.formantLock)flags|=4;
  if(opts.crossMode==='fuse')flags|=8;
  if(opts.bass!==false)flags|=16;
  if(opts.highBand!==false)flags|=32;
  if(opts.onsetReset!==false)flags|=64;
  if(opts.attackLock!==false)flags|=128;
  if(opts.exactTime!==false)flags|=256;
  dv.setUint32(4,1,true);
  dv.setUint32(8,flags>>>0,true);
  dv.setUint32(12,C>>>0,true);
  dv.setFloat64(16,s.sr,true);
  dv.setInt32(24,Math.round(s.excerpt.start||0),true);
  dv.setInt32(28,exLen,true);
  dv.setInt32(32,s.a|0,true);
  dv.setInt32(36,s.b|0,true);
  dv.setUint32(40,frames,true);
  dv.setUint32(44,active.length>>>0,true);
  let off=48;
  for(let c=0;c<C;c++){new Float32Array(buf,off,exLen).set(s.excerpt.channels[c].subarray(0,exLen));off+=exLen*4}
  for(const [id,arr] of active){
   dv.setUint32(off,id>>>0,true);off+=4;
   for(let c=0;c<C;c++){new Float32Array(buf,off,perChFloats).set(arr[c].subarray(0,perChFloats));off+=perChFloats*4}
  }
  return buf;
 }
 /** starts a render of the current fields (single-flight: never piles up stale 28 MB jobs); resolves when THIS state's result is in */
 renderNow(){
  const s=this.session;if(!s)return Promise.resolve(false);
  const waitWet=this.wetsReady(),waitDn=this.donorsReady();
  if(waitWet||waitDn)return Promise.all([waitWet||true,waitDn||true]).then(rs=>rs.every(Boolean)&&this.session===s?this.renderNow():false);
  const sig=this.stackSig();
  /* Single-flight coalescing: if a worker or native C++20 morph job is already computing an earlier job, coalesce all newer edits into ONE follow-up render once it returns (0 MB extra copies, zero OOM pile-up). */
  if(this.workerBusy){
   if(this.pending&&this.pending.session===s&&this.pending.version===s.version&&this.pending.sig===sig&&!this.renderQueued)return this.pending.promise;
   this.renderQueued=true;this.sync();
   return new Promise(resolve=>{this._queuedResolvers.push(resolve)});
  }
  const waiting=this._queuedResolvers.length?this._queuedResolvers.splice(0):null;
  this.renderQueued=false;
  /* L+R coupling: the core keeps the stereo phase wherever L and R carry the same shift (L+R strokes); L- or R-only edits stay free */
  const job=++this.job,liveFields={},ipdLock=s.C===2,version=s.version,engine=this.engine,stn=this.morphStn,formantLock=this.morphFormant,crossMode=this.morphCrossMode==='fuse'?'fuse':'penetrate',highBand=engine!=='painterly';
  /* optional fields that are back at their default everywhere (undone, restored) are not sent: less copying, less worker memory */
  const comp=this.compositeFields(s);
  const defs=P().FIELD_DEFAULTS,neutral=(arr,d)=>arr.every(f=>{for(let i=0;i<f.length;i++)if(f[i]!==d)return false;return true});
  for(const [name,arr] of Object.entries(comp)){if(name!=='gain'&&name!=='dy'&&name!=='dx'&&neutral(arr,defs[name]||0))continue;liveFields[name]=arr}
  this.sendDonors(s);const donorCfg=this.donorCfg(s);
  const hasWets=!!Object.keys(s.wetAssets||{}).some(k=>s.wetKey?.[k]!=null);
  const hasDonors=!!Object.keys(donorCfg).length;
  const hasTimeWarp=!neutral(liveFields.dx,0)||Object.keys(liveFields).some(k=>k.startsWith('lx')||k.startsWith('ly')||k.startsWith('lg')||k==='lv'||k==='smear'||k==='freeze');
  const mg=MG(),g=mg&&s.layers?.length?this.ensureMaterialGraph(s):null;
  const useNative=this.canUseNativeMorph(s,liveFields,engine,donorCfg);
  const canIncremental=!!(g&&!hasWets&&!hasDonors&&!useNative&&engine==='phase-warp');
  const plan=g?mg.planEvaluation(g,{layers:s.layers,renderParams:this.materialRenderParams(s),hasTimeWarp,forceFull:!canIncremental}):null;
  /* MATERIAL-GRAPH-01: exact dependency cache hit restores audio in 0 ms without touching the worker */
  if(plan&&plan.mode==='cache-hit'&&plan.cached?.channels){
   const work=this.previewWork(s,plan.cached.channels);
   const stateKey=`sp:${this._instId}:${s.id}:mg:${plan.compositeKey}:${plan.renderParamsKey}`;
   const prevAsset=s.asset;
   s.preview=plan.cached.channels;s.work=work;
   s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
   this.seedSpectrum(s,prevAsset);
   s.rendered=true;s.renderedVersion=version;this.warp=null;s.liveDirty=null;
   this.notifySurfaceRedraw();this.sync();this.notifyAudioChanged();
   if(waiting)for(const r of waiting)try{r(true)}catch{}
   return Promise.resolve(true);
  }
  if(this.pending){this.pending.resolve(false);this.pending=null}
  let resFn=null;
  const p=new Promise(resolve=>{resFn=ok=>{resolve(ok);if(waiting)for(const r of waiting)try{r(ok)}catch{}}});
  const tStart=performance.now();
  this.pending={job,resolve:resFn,promise:p,session:s,version,sig,plan,tStart};
  /* MATERIAL-GRAPH-01: incremental dirty-column sub-window synthesis for localized strokes */
  if(plan&&plan.mode==='incremental'&&plan.sampleRange){
   const core=P(),R=core.ROWS,M=s.lay.frames,srRng=plan.sampleRange;
   const subA=Number.isFinite(srRng.renderA)?srRng.renderA:srRng.a;
   const subB=Number.isFinite(srRng.renderB)?srRng.renderB:srRng.b;
   const subLay=core.layout(subA,subB),subM=subLay.frames;
   const subFields={};
   for(const [name,arr] of Object.entries(liveFields)){
    const def=defs[name]||0;
    subFields[name]=arr.map(src=>{
     const dst=new Float32Array(subM*R);
     if(def)dst.fill(def);
     for(let sm=0;sm<subM;sm++){
      const gm=Math.round((subLay.first+sm*core.HOP-s.lay.first)/core.HOP);
      if(gm>=0&&gm<M)dst.set(src.subarray(gm*R,(gm+1)*R),sm*R);
     }
     return dst;
    });
   }
   const exStart=Math.max(0,subA-core.N),exEnd=Math.min(s.doc.frames,subB+core.N);
   const subExcerpt={start:exStart,channels:s.doc.channels.slice(0,s.C).map(ch=>ch.slice(exStart,exEnd))};
   if(this.worker){
    this.workerBusy=true;
    const transfer=[...Object.values(subFields).flat().map(f=>f.buffer),...subExcerpt.channels.map(c=>c.buffer)];
    this.worker.postMessage({kind:'renderSub',id:s.id,job,excerpt:subExcerpt,sampleRate:s.sr,subA,subB,fields:subFields,ipdLock,engine,stn,formantLock,crossMode,highBand},transfer);
   }else{
    root.setTimeout(()=>{try{const subAn=core.analyze(subExcerpt,s.sr,subA,subB);const out=core.render(subAn,subFields,{ipdLock,engine,stn,formantLock,crossMode,highBand,wets:{},donors:{}});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite,isSub:true})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
   }
   this.sync();return p;
  }
  const runJsFallback=()=>{
   const cloned={};
   for(const [name,arr] of Object.entries(liveFields))cloned[name]=arr.map(f=>f.slice());
   if(this.worker){this.workerBusy=true;this.worker.postMessage({kind:'render',id:s.id,job,fields:cloned,ipdLock,engine,stn,formantLock,crossMode,highBand,donorCfg},Object.values(cloned).flat().map(f=>f.buffer))}
   else root.setTimeout(()=>{try{if(!s.analysis)s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);const dn={};for(const [k,c] of Object.entries(donorCfg))if(s.analysis.donors?.[k])dn[k]={...c,data:s.analysis.donors[k]};const out=P().render(s.analysis,cloned,{ipdLock,engine,stn,formantLock,crossMode,highBand,wets:s.analysis.wets||{},donors:dn});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
  };
  if(useNative){
   this.workerBusy=true;
   const tok=String(root.__XenDesktop?.token||root.__xenDesktopToken||'');
   let payload=null;
   try{payload=this.encodeNativeMorphPayload(s,liveFields,{ipdLock,stn,formantLock,crossMode,bass:true,highBand,onsetReset:true,attackLock:true,exactTime:true})}catch{}
   if(payload){
    root.fetch('/__xen_dsp_morph',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-xen-token':tok},body:payload}).then(async resp=>{
     if(!resp.ok){
      if(resp.status===404)this._nativeMorphFailed=true;
      throw new Error('HTTP '+resp.status);
     }
     const ab=await resp.arrayBuffer(),outLen=s.b-s.a,expectBytes=s.C*outLen*4;
     if(ab.byteLength<expectBytes)throw new Error('short native morph response');
     const channels=[];
     for(let c=0;c<s.C;c++)channels.push(new Float32Array(ab,c*outLen*4,outLen));
     const peak=Number(resp.headers.get('x-xen-peak'))||0,nonFinite=Number(resp.headers.get('x-xen-nonfinite'))||0;
     this.onWorker({kind:'result',id:s.id,job,channels,peak,nonFinite});
    }).catch(()=>{
     if(!this.pending||this.pending.job!==job){this.onWorker({kind:'error',id:s.id,job,message:'superseded'});return}
     this.workerBusy=false;
     runJsFallback();
    });
    this.sync();return p;
   }
   this.workerBusy=false;
  }
  runJsFallback();
  this.sync();return p;
 }
 onWorker(d){
  if(d.kind==='skel'){
   const s=this.session;
   if(s&&d.id===s.id){
    s.skelPending=false;
    if(d.tracks){s.tracks=d.tracks;s.tracksId=s.id;this._tracksCache=null;this.syncPartials();if(this.tool==='partial'&&this.hover)this.syncPartialHover()}
    if(d.skel){s.skel=d.skel;s.skelId=s.id;s.voices=null}
    this.requestDraw();
   }
   return;
  }
  this.workerBusy=false;
  const p=this.pending;
  if(!p||d.job!==p.job){
   if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
   return;/* superseded */
  }
  this.pending=null;
  const s=this.session;
  if(d.kind==='error'||s!==p.session||d.id!==s?.id||p.version!==s.version){
   if(d.kind==='error'){console.warn('[Spectral Paint] render failed:',d.message);this.ed.setStatus('Spectral render failed: '+d.message)}
   p.resolve(false);this.sync();
   if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
   return;
  }
  let finalChannels=d.channels,finalPeak=d.peak,finalNonFinite=d.nonFinite||0;
  if(d.isSub&&p.plan?.mode==='incremental'&&p.plan.baseEntry?.channels&&MG()){
   const srRng=p.plan.sampleRange;
   const trimL=Math.max(0,srRng.trimLeft|0);
   const patchLen=Math.max(0,srRng.length|0);
   const patchCh=(trimL>0||patchLen<(d.channels[0]?.length||0))
    ?d.channels.map(ch=>ch.subarray(trimL,Math.min(ch.length,trimL+patchLen)))
    :d.channels;
   const spliced=MG().spliceIncrementalAudio(p.plan.baseEntry.channels,patchCh,srRng.offsetSamples,p.plan.fadeSamples);
   finalChannels=spliced.channels;finalPeak=spliced.peak;finalNonFinite=spliced.nonFinite;
  }
  const elapsedMs=Math.max(0,performance.now()-(p.tStart||performance.now()));
  this.commitRender(s,finalChannels,p.sig,p.version,{plan:p.plan,peak:finalPeak,nonFinite:finalNonFinite,elapsedMs});
  if(finalPeak>1)this.ed.setStatus(`Spectral preview peaks at ${(20*Math.log10(finalPeak)).toFixed(1)} dBFS: lower the intensity or apply gain later.`);
  this.notifySurfaceRedraw();this.sync();this.notifyAudioChanged();p.resolve(true);
  if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
 }
 /** takes a finished render of session s (worker, main thread or the parked-workspace finish) as the shown preview */
 commitRender(s,channels,sig,version,meta=null){
  const stateKey=`sp:${this._instId}:${s.id}:${sig||version}`,prevAsset=s.asset;
  s.preview=channels;
  const work=this.previewWork(s,channels);
  s.work=work;
  s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
  this.seedSpectrum(s,prevAsset);
  if(s.renderCache&&sig){
   s.renderCache.delete(sig);
   s.renderCache.set(sig,{preview:channels,stateKey,bytes:channels.reduce((n,c)=>n+c.byteLength,0)});
   /* instant Undo/Redo for the last steps: at most 12 states and RENDER_CACHE_BYTES of preview PCM (a 20 s stereo window ≈ 7 MB each) */
   let bytes=0;for(const v of s.renderCache.values())bytes+=v.bytes;
   while(s.renderCache.size>2&&(s.renderCache.size>12||bytes>RENDER_CACHE_BYTES)){const k=s.renderCache.keys().next().value;bytes-=s.renderCache.get(k).bytes;s.renderCache.delete(k)}
  }
  const mg=MG(),g=mg&&s.layers?.length?this.ensureMaterialGraph(s):null;
  if(g){
   const plan=meta?.plan;
   const compositeKey=plan?.compositeKey||mg.computeCompositeKey(s.layers);
   const renderParamsKey=plan?.renderParamsKey||mg.computeRenderParamsKey(this.materialRenderParams(s));
   const cacheKey=plan?.cacheKey||mg.computeRenderKey(g.source.fingerprint,compositeKey,renderParamsKey);
   mg.recordResult(g,{
    cacheKey,compositeKey,renderParamsKey,layers:s.layers,channels,
    peak:meta?.peak||0,nonFinite:meta?.nonFinite||0,
    mode:plan?.mode==='incremental'?'incremental':'full',
    reusedFraction:plan?.reusedFraction||0,
    elapsedMs:meta?.elapsedMs||0,
   });
  }
  s.rendered=true;s.renderedVersion=version;
 }
 /** STAMP-PAD-01: a new preview state starts its spectrogram from the state shown JUST BEFORE (all earlier strokes included), not from the
     unedited original. Seeded from the original, every render made the whole window (in the Scratchpad: the whole motif) flash back to the
     un-erased picture until the recompute had caught up — on every surface without the live overlay (overview, parked Scratchpad). */
 seedSpectrum(s,prevAsset){
  const api=SPEC();if(!api||!s.asset||api.hasState?.(s.asset))return;
  if(prevAsset&&prevAsset!==s.asset&&api.hasState?.(prevAsset)&&api.seedFrom?.(prevAsset,s.asset,s.a,s.b))return;
  if(s.baseAsset)api.seedFrom?.(s.baseAsset,s.asset,s.a,s.b);
 }
 /** the shown waveform/spectrum: the preview while a session with edits is open (works on both Project and Scratchpad) */
 displayAsset(asset){
  if(!asset)return asset;
  const ed=this.ed,scratchAsset=asset===ed.scratchPeakAsset?.asset,projectAsset=asset===ed.committedAsset||asset===ed.source?.sourceAsset,inScratch=this.isScratch();
  const s=this.session;
  if(s?.asset&&this.dirty&&!this.bypassPreview&&(asset===s.baseAsset||(inScratch?scratchAsset:projectAsset)))return s.asset;
  /* STAMP-PAD-01: the PARKED workspace (the Scratchpad while the project is edited, or the other way round) shows its open strokes too.
     Before, its canvas fell back to the unedited audio: erased parts reappeared until one switched back — and looked lost. */
  const ps=this.parkedPaint(),os=ps?.session;
  if(os?.asset&&(asset===os.baseAsset||(inScratch?projectAsset:scratchAsset)))return os.asset;
  return asset;
 }
 /** the open spectral session parked with the workspace that is NOT active (only when it carries visible edits) */
 parkedPaint(){
  const ed=this.ed,ps=this.isScratch()?ed.projectContext?.paintState:(ed.activeWorkspace==='project'?ed.scratchContext?.paintState:null);
  const st=ps?.undoStack;
  const hasUndo=!!(st?.length&&!st[st.length-1]?.cleared);
  const hasImported=!!(!st?.length&&ps?.session?.asset&&ps.session.layers?.some(l=>l&&l.visible!==false&&(l.rev>1||l.strokeCount>0||LAY()?.isLayerDirty?.(l,P().FIELD_DEFAULTS))));
  return ps?.session&&!ps.bypassPreview&&(hasUndo||hasImported)?ps:null;
 }
 previewChannels(){return this.hasPreview()?this.session.work:null}
 /* ---------- geometry ---------- */
 /** pointer → session coordinates in the visible frequency window; a stroke keeps the lane it started in */
 geometry(clientX,clientY,lockLane=null,cachedRect=null){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas(),g0=this._ovGeo;
  const rect=cachedRect||(g0&&g0.canvas===canvas&&g0.rect?.width>0&&performance.now()-g0.at<15000?g0.rect:canvas.getBoundingClientRect());
  const view=this.activeViewport(),span=Math.max(1,view.end-view.start),f=this.fv();
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height,y=clientY-rect.top,lane=lockLane??(stereo&&y>=laneH?1:0);
  const uRaw=f.lo+(f.hi-f.lo)*(1-(y-lane*laneH)/laneH),u=clamp(uRaw,0,1),xNorm=(clientX-rect.left)/rect.width,frameRaw=view.start+xNorm*span,frame=view.start+clamp(xNorm,0,1)*span;
  return {rect,laneH,lane,u,uRaw,laneLocked:lockLane!=null,frame,frameRaw,framesPerPx:span/rect.width,uPerPx:(f.hi-f.lo)/laneH,stereo};
 }
 /* ---------- strokes ---------- */
 pointerDown(event){
  const ed=this.ed;
  if(!this.painting()||event.button!==0||!ed.doc||ed.goldenMoveArmed)return false;
  /* while a painting tool is chosen the whole spectrum belongs to the brush: the purple mask is moved / resized on the Taktometer (or with the Mask tool, V).
     Offline Effect Chain stages no longer block Spectral Paint — they feed the FX Brush directly and are preserved cleanly on Apply Spectral. */
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  this._ovGeo=null;
  if(this._spaceHeld)this._spaceUsed=true;
  this.loupeStop();
  if(this.tool==='partial'){this.partialDown(event);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&this.cloneShape==='lasso'&&(event.altKey||!this.cloneLasso)){this.cloneLassoGesture(event);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&this.cloneShape!=='lasso'&&event.altKey){const g=this.geometry(event.clientX,event.clientY,this.laneLock);this.cloneSrc={frame:g.frame,u:g.u,lane:g.lane};this.cloneOff=null;this.notice('Clone source set at '+(g.frame/this.ed.doc.sampleRate).toFixed(2)+' s · '+Math.round(P().uToHz(g.u,this.ed.doc.sampleRate))+' Hz — now paint where it should appear.',3000);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&this.cloneShape!=='lasso'&&!this.cloneSrc){this.notice('Clone: Alt-click the place to copy from first.',2800);return true}
  if(this.tool==='donorExtract'){if(this.extractShape==='lasso')this.extractLassoGesture(event);else this.captureGesture(event);return true}
  if(this.tool==='stamp'&&this.stampPhase!=='selecting')this.syncStampFromPad();/* STAMP-PAD-01: the stamp follows its motif's Scratchpad edits */
  if(this.tool==='stamp'&&(this.stampPhase==='selecting'||!this.stamp)){this.captureGesture(event);return true}
  if(this.tool==='timbre'&&(this.stampPhase==='selecting'||!this.timbreSource())){this.captureGesture(event);return true}
  if(this.tool==='donor'&&!this.donorSlot){this.setTool('donorExtract');this.notice('No donor loaded yet — switched to Extract Timbre. Trace a Lasso, drag a Box, or click From Mask.',3800);return true}
  const g=this.geometry(event.clientX,event.clientY,this.laneLock);
  /* at least 1 s (and the brush / the stamp) of room around the stroke, so nothing thins out at a window edge */
  const brushSpan=()=>Math.ceil(this.tool==='stamp'&&this.stamp?this.stampPlace(g,event.shiftKey).ex*P().HOP:this.size*g.framesPerPx);
  const margin=()=>{const sr=this.ed.doc.sampleRate,cl=this.tool==='clone'?(this.cloneMode==='clone'&&this.cloneShape==='lasso'&&this.cloneLasso?Math.max(Math.abs(g.frame-this.cloneLasso.f0),Math.abs(g.frame-this.cloneLasso.f1)):this.cloneMode==='heal'?this.size*2*g.framesPerPx:Math.max(Math.abs(this.cloneOffset(g,'hover',false)?.frame||0),this.cloneSrc?Math.abs(g.frame-this.cloneSrc.frame):0)):0,st=this.tool==='stamp'&&this.stamp?this.stampPlace(g,event.shiftKey).ex*P().HOP:0;return Math.round(Math.max(sr,this.size*g.framesPerPx+sr*.5,st+sr*.5,cl+this.size*g.framesPerPx+sr*.25))};
  const s=this.ensureSession(g.frame,margin(),brushSpan());
  if(!s){
   if(this.autoApply){
    /* the open window is being applied: keep the gesture, replay it in the new window as soon as that is ready */
    const id=event.pointerId,first={clientX:event.clientX,clientY:event.clientY,altKey:event.altKey,shiftKey:event.shiftKey,pointerId:id,button:0},buf=[];let released=false;
    const keep=e=>{if(e.pointerId!==id)return;e.stopPropagation();buf.push({clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey,pointerId:id})};
    const rel=e=>{if(e.pointerId!==id)return;e.stopPropagation();released=true};
    root.addEventListener('pointermove',keep,true);root.addEventListener('pointerup',rel,true);root.addEventListener('pointercancel',rel,true);
    this.autoApply.then(()=>{
     root.removeEventListener('pointermove',keep,true);root.removeEventListener('pointerup',rel,true);root.removeEventListener('pointercancel',rel,true);
     const s2=this.ensureSession(this.geometry(first.clientX,first.clientY,this.laneLock).frame,margin(),brushSpan());if(!s2)return;
     this.startStroke(first,s2);for(const e of buf)this.strokeTo(e);
     if(released)this.finishStroke?.();
    });
   }
   this.sync();return true;
  }
  const al=this.activeLayer(s);
  if(al?.locked){
   this.notice(`Layer "${al.name}" is locked — unlock it or select another layer in Layers.`,3200);
   this.sync();return true;
  }
  if(al&&!al.visible&&!(LAY()?.hasAnySolo(s.layers)&&al.solo)){
   this.notice(`Layer "${al.name}" is hidden — click its eye icon to reveal or select another layer.`,3200);
   this.sync();return true;
  }
  this.startStroke(event,s);return true;
 }
 /** CLONE-LASSO-01 · trace the clone source: a freehand lasso around the structure (frame / u per point, on the lane where it starts) */
 cloneLassoGesture(event){
  const g0=this.geometry(event.clientX,event.clientY,this.laneLock),id=event.pointerId;
  this.cloneTrace={lane:g0.lane,pts:[{x:event.clientX,y:event.clientY,frame:g0.frame,u:g0.u}]};
  const move=e=>{if(e.pointerId!==id||!this.cloneTrace)return;e.stopPropagation();const pts=this.cloneTrace.pts,last=pts[pts.length-1];
   if(Math.hypot(e.clientX-last.x,e.clientY-last.y)<3)return;const g=this.geometry(e.clientX,e.clientY,this.cloneTrace.lane);pts.push({x:e.clientX,y:e.clientY,frame:g.frame,u:g.u});
   this.hover={...(this.hover||{}),x:e.clientX,y:e.clientY};this.requestDraw()};
  const up=e=>{if(e.pointerId!==id)return;e.stopPropagation();
   root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);
   const tr=this.cloneTrace;this.cloneTrace=null;
   if(!tr||e.type!=='pointerup'){this.requestDraw();return}
   const pts=tr.pts;let area=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];area+=a.x*b.y-b.x*a.y}area=Math.abs(area)/2;
   if(pts.length<4||area<120){this.notice('Lasso: trace around the structure to copy (a closed loop, not just a click).',2800);this.requestDraw();return}
   /* centroid of the polygon (area-weighted), in frames / u */
   let A=0,cf=0,cu=0;for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],cr=a.frame*b.u-b.frame*a.u;A+=cr;cf+=(a.frame+b.frame)*cr;cu+=(a.u+b.u)*cr}
   if(Math.abs(A)>1e-12){cf/=3*A;cu/=3*A}else{cf=pts.reduce((v,q)=>v+q.frame,0)/pts.length;cu=pts.reduce((v,q)=>v+q.u,0)/pts.length}
   const fr=pts.map(q=>q.frame),us=pts.map(q=>q.u);
   this.cloneLasso={lane:tr.lane,pts:pts.map(q=>({frame:q.frame,u:q.u})),cf,cu,f0:Math.min(...fr),f1:Math.max(...fr),u0:Math.min(...us),u1:Math.max(...us)};
   const sr=this.ed.doc.sampleRate;
   this.notice('Lasso set ('+((this.cloneLasso.f1-this.cloneLasso.f0)/sr).toFixed(2)+' s · '+Math.round(P().uToHz(this.cloneLasso.u0,sr))+'–'+Math.round(P().uToHz(this.cloneLasso.u1,sr))+' Hz) — click where the copy should go (hold and drag to place it) · Alt-drag: a new lasso · right-click: clear.',4200);
   this.requestDraw()};
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 /** the lasso as weights over session cells (inside = 1, a soft rim of (1 − Hardness) × 18 px inside the outline, outside = 0) × the
     background's gain there (an erased spot stays erased when it is copied) */
 cloneLassoMask(L,g,chans){
  const s=this.session,core=P(),R=core.ROWS,HOP=core.HOP,M=s.lay.frames,F=s.fields;
  const col=f=>(f-(s.lay.first+core.N/2))/HOP,pc=L.pts.map(q=>[col(q.frame),q.u*(R-1)]);
  const c0=Math.max(0,Math.floor(Math.min(...pc.map(q=>q[0])))),c1=Math.min(M-1,Math.ceil(Math.max(...pc.map(q=>q[0])))),r0=Math.max(0,Math.floor(Math.min(...pc.map(q=>q[1])))),r1=Math.min(R-1,Math.ceil(Math.max(...pc.map(q=>q[1]))));
  if(c0>c1||r0>r1)return null;
  const sx=HOP/g.framesPerPx,sy=1/((R-1)*g.uPerPx),feather=2+(1-(this.profile==='hard'?1:this.hardness))*18,w=c1-c0+1,h=r1-r0+1,n=pc.length;
  const P2=pc.map(q=>[q[0]*sx,q[1]*sy]),base=new Float32Array(w*h);
  for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
   const x=c*sx,y=r*sy;let inside=false,d2=Infinity;
   for(let i=0,j=n-1;i<n;j=i++){const [xi,yi]=P2[i],[xj,yj]=P2[j];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
    const ex=xi-xj,ey=yi-yj,L2=ex*ex+ey*ey,t=L2>0?clamp(((x-xj)*ex+(y-yj)*ey)/L2,0,1):0,dx=xj+t*ex-x,dy=yj+t*ey-y,dd=dx*dx+dy*dy;if(dd<d2)d2=dd}
   if(!inside)continue;const t=Math.min(1,Math.sqrt(d2)/feather);base[(c-c0)*h+(r-r0)]=t*t*(3-2*t)}
  const mask=chans.map(ch=>{const m=new Float32Array(w*h);for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){const i=(c-c0)*h+(r-r0);if(base[i])m[i]=base[i]*Math.max(0,F.gain[ch][c*R+r])}return m});
  return {c0,r0,w,h,mask};
 }
 /** CLONE-LASSO-01 · place the lasso's content at the pointer (the lasso centre follows it; axis lock / ♪ / Replace / Layer as for the
     brush clone). Every move rewrites the copy from the state before the stroke, so the copy can be dragged into place. */
 cloneLassoDab(g){
  const st=this.stroke,s=this.session,L=this.cloneLasso,Z=st.lasso;if(!s||!L||!Z)return;
  const core=P(),R=core.ROWS,HOP=core.HOP,M=s.lay.frames,F=s.fields,I=this.intensity,layer=this.cloneMix==='layer',warp=this.cloneMix==='warp';
  const off=this.cloneOffset(g,'dab',false);if(!off)return;st.off=off;
  const key=off.frame.toFixed(1)+'|'+off.u.toFixed(6);if(key===Z.key)return;Z.key=key;
  if(!Z.mask){Z.mask=this.cloneLassoMask(L,g,st.chans);if(!Z.mask){this.notice('Clone lasso: the traced structure lies outside the compute window — trace it again near where you work.',3500);return}
   const sr=this.ed.doc.sampleRate,colF=s.lay.first+core.N/2;if(L.f0<colF-HOP||L.f1>colF+(M-1)*HOP+HOP)this.notice('Clone lasso: part of the traced structure lies outside the '+MAX_SEC+' s compute window and is left out.',3500)}
  const {c0,r0,w,h,mask}=Z.mask,dcol=clamp(off.frame/HOP,-M,M),drow=off.u*(R-1),du=clamp(off.u,-1,1);
  const P0=Z.prev;
  const names=warp?['dx','dy']:['lx','ly','lg','lv'];
  if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const n of names){if(!b[n])continue;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++)F[n][ch][o+r]=b[n][ch][r]}}
  const t0=Math.max(0,Math.floor(c0+dcol)-1),t1=Math.min(M-1,Math.ceil(c0+w-1+dcol)+1),q0=Math.max(0,Math.floor(r0+drow)-1),q1=Math.min(R-1,Math.ceil(r0+h-1+drow)+1);
  const samp=(A,x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi;let v=0;for(const [ox,oy,k] of [[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]){const X=xi+ox,Y=yi+oy;if(k>0&&X>=0&&X<w&&Y>=0&&Y<h)v+=k*A[X*h+Y]}return v};
  if(t0<=t1&&q0<=q1)for(let c=t0;c<=t1;c++)for(let r=q0;r<=q1;r++)for(let k=0;k<st.chans.length;k++){
   const wv=samp(mask[k],c-dcol-c0,r-drow-r0);if(!(wv>1e-4))continue;
   if(!st.base.has(c))this.saveCol(c);const ch=st.chans[k],b=st.base.get(c),i=c*R+r;
   if(warp){const ww=Math.min(1,wv),dw=clamp(du,-.5,.5);F.dx[ch][i]=b.dx[ch][r]+(dcol-b.dx[ch][r])*ww;F.dy[ch][i]=b.dy[ch][r]+(dw-b.dy[ch][r])*ww;continue}/* Warp: the lasso's soft rim bulges in like the brush edge */
   const kk=clamp(wv*(layer?I:1),0,1);if(kk<b.lg[ch][r])continue;
   F.lg[ch][i]=kk;F.lx[ch][i]=dcol;F.ly[ch][i]=du;if(!layer)F.lv[ch][i]=Math.max(b.lv[ch][r],kk)}
  const d0=P0?Math.min(P0.c0,t0):t0,d1=P0?Math.max(P0.c1,t1):t1,e0=P0?Math.min(P0.r0,q0):q0,e1=P0?Math.max(P0.r1,q1):q1;
  Z.prev={c0:t0,c1:t1,r0:q0,r1:q1};this.liftDirty(d0,d1,e0,e1);
 }
 /** CLONE-02 · the clone offset (target − source; frames, log-axis u) for a brush position g. phase: 'hover' (preview), 'start' (a
     stroke begins: Aligned fixes it once, Per stroke anew), 'dab' (Pinned: every imprint reads around the source point). Axis locks
     drop the other component; ♪ snaps the pitch part to whole semitones. Heal: right next to the brush (Alt: the other side). */
 cloneOffset(g,phase,alt){
  const fEff=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame,uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u;
  if(this.cloneMode==='heal')return {frame:this.size*2*g.framesPerPx*(alt?-1:1),u:0};
  const src=this.cloneShape==='lasso'?(this.cloneLasso?{frame:this.cloneLasso.cf,u:this.cloneLasso.cu,lasso:true}:null):this.cloneSrc;if(!src)return null;
  let off;
  if(src.lasso)off={frame:fEff-src.frame,u:uEff-src.u};/* the lasso's centre follows the pointer */
  else if(this.cloneAlign==='aligned'){if(this.cloneOff)off=this.cloneOff;else{off={frame:fEff-src.frame,u:uEff-src.u};if(phase==='start')this.cloneOff=off}}
  else if(this.cloneAlign==='stroke'&&phase!=='hover'&&phase!=='start'&&this.stroke?.off0)off=this.stroke.off0;
  else off={frame:fEff-src.frame,u:uEff-src.u};
  let fr=this.cloneAxis==='pitch'?0:off.frame,du=this.cloneAxis==='time'?0:off.u;
  if(this.cloneSnap&&du){const sr=this.ed.doc.sampleRate,semi=Math.log(2)/12/Math.log(P().maxHz(sr)/P().MIN_HZ);du=Math.round(du/semi)*semi}
  return {frame:fr,u:du};
 }
 /** begins a stroke at a pointer position (a real event or a replayed one) and follows the pointer until it is released */
 startStroke(event,s){
  if(this.bypassPreview){this.bypassPreview=false;this.notifySurfaceRedraw()}
  const ed=this.ed,g=this.geometry(event.clientX,event.clientY,this.laneLock),tool=this.tool;
  const chans=this.paintChans(g.lane);
  this.ensureFields(this.fieldsFor(tool));
  if(tool==='fx'||(tool==='gradient'&&this.gradTool==='fx'))this.prewarmFx();
  /* copy-on-write: a column's fields are saved the first time this stroke touches it (undo needs only those) */
  this.stroke={id:event.pointerId,t0:performance.now(),tool,chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},start:{x:event.clientX,y:event.clientY,u:g.u,uRaw:g.uRaw,frame:g.frame,frameRaw:g.frameRaw},
   last:{x:event.clientX,y:event.clientY,u:g.u,uRaw:g.uRaw,frame:g.frame,frameRaw:g.frameRaw},lane:g.lane,alt:event.altKey,shift:event.shiftKey};
  if(tool==='donor'&&this.donorSlot){this.lastDonorCol=Math.round(this.brushAt(g).col);s.donorAnchor||(s.donorAnchor={});if(s.donorAnchor[this.donorSlot]==null)s.donorAnchor[this.donorSlot]=Math.round(this.brushAt(g).col)}/* the donor's time 0 sits where it is first painted */
  if(tool==='clone'){this.stroke.off=this.cloneOffset(g,'start',event.altKey);this.stroke.off0=this.stroke.off;if(this.cloneMode==='clone'&&this.cloneShape==='lasso'&&this.cloneLasso)this.stroke.lasso={key:'',prev:null,mask:null}}
  if(tool==='stamp'){this.placeStamp(g);this.endStroke();return}/* one click = one stamp = one undo step */
  this.penInput(event);
  if(tool==='morph'&&this._spaceHeld&&this.morphCrossMode==='pin'){this.ensureFields(['pin']);this.stroke.pinPaint=true}
  else if(tool==='morph'&&STAR_MODES.has(this.morphMode))this.starBegin(g,this._spaceHeld,event.altKey);
  else if(tool==='morph'&&this._spaceHeld&&this.morphMode!=='relax')this.liftBegin(g,event.altKey);
  if(tool!=='line'&&tool!=='gradient')this.dab(g,0,0);
  const timed=tool==='morph'&&!this.stroke.pinPaint&&this.morphMode!=='push'&&!STAR_MODES.has(this.morphMode)||tool==='spray'||AIR_TOOLS.has(tool)&&this.flow<1;
  if(timed){this.stroke.lastTick=performance.now();this.tick=root.setInterval(()=>{const st=this.stroke;if(!st)return;const now=performance.now();
   /* airbrush / held tools build up with the time that really passed, not with the number of timer ticks (a busy page ticks less often) */
   this.flowScale=Math.min(8,Math.max(.25,(now-st.lastTick)/TICK_MS));st.lastTick=now;const gg=this.geometry(st.last.x,st.last.y,st.lane);this.dab(gg,0,0);this.flowScale=1;this.requestDraw()},TICK_MS)}
  const move=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();this.stroke.alt=e.altKey;this.stroke.shift=e.shiftKey;this.penInput(e);this.strokeTo(e)};
  const up=e=>{if(e.pointerId!==this.stroke?.id)return;e.stopPropagation();finish()};
  const finish=()=>{this.finishStroke=null;root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()};
  this.finishStroke=finish;
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 strokeTo(e){
  const st=this.stroke;if(!st)return;
  const geo=this.cachedGeo(),rect=geo?.rect||this.targetCanvas()?.getBoundingClientRect?.()||null;
  if(st.tool==='line'||st.tool==='gradient'){const g=this.geometry(e.clientX,e.clientY,st.lane,rect);st.last={x:e.clientX,y:e.clientY,u:g.u,uRaw:g.uRaw,frame:g.frame,frameRaw:g.frameRaw};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};this.updateCursorImmediate(geo);this.requestDraw();return}
  const dx=e.clientX-st.last.x,dy=e.clientY-st.last.y,dist=Math.hypot(dx,dy),steps=Math.max(1,Math.ceil(dist/Math.max(2,this.size*.25)));
  const g1=this.geometry(e.clientX,e.clientY,st.lane,rect),dU=(g1.uRaw-st.last.uRaw)/steps,dF=((g1.frameRaw??g1.frame)-(st.last.frameRaw??st.last.frame))/steps;
  const s=this.session,doc=this.ed.doc;
  if(s&&doc&&(s.a>0||s.b<doc.frames)){
   const pad=this.size*g1.framesPerPx+P().N/2;
   if((s.a>0&&g1.frame-pad<s.a)||(s.b<doc.frames&&g1.frame+pad>s.b))st.clippedEdge=true;
  }
  for(let i=1;i<steps;i++){const t=i/steps;this.dab(this.geometry(st.last.x+dx*t,st.last.y+dy*t,st.lane,rect),dU,dF)}
  this.dab(g1,dU,dF);
  st.last={x:e.clientX,y:e.clientY,u:g1.u,uRaw:g1.uRaw,frame:g1.frame,frameRaw:g1.frameRaw};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};this.updateCursorImmediate(geo);this.requestDraw();
 }
 /** a pen: its pressure scales the strength of every imprint (0.15 … 1), its tilt turns a flat tip (tiltX/tiltY → angle) */
 penInput(e){const st=this.stroke;if(!st)return;if(e.pointerType==='pen'&&this.penPressure){st.pressure=clamp(Number(e.pressure)||0,.15,1);if((e.tiltX||e.tiltY)&&this.roundness<.98)st.tilt=Math.atan2(e.tiltY||0,e.tiltX||0)*180/Math.PI}else{st.pressure=1;st.tilt=null}}
 /** session column / row of a pointer position and the brush radii in columns / rows;
     when laneLocked (Space lock or active stroke), use unclamped uRaw & frameRaw so only the peeking crescent paints into the locked lane */
 brushAt(g){
  const s=this.session,core=P(),R=core.ROWS,uPos=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,fPos=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame;
  return {col:(fPos-(s.lay.first+core.N/2))/core.HOP,row:uPos*(R-1),rc:Math.max(.5,this.size*g.framesPerPx/core.HOP),rr:Math.max(.5,this.size*g.uPerPx*(R-1))};
 }
 /** Strength at distance d: full hard core, then the chosen profile. */
 tipKern(d){
  if(d>=1)return 0;
  const inner=this.profile==='hard'?0:Math.min(.98,this.hardness),t=d<=inner?0:(d-inner)/(1-inner);
  if(this.profile==='custom')return clamp(customTipWeight(t,this.curve),0,1);
  return clamp((PROFILE_FN[this.profile]||PROFILE_FN.smooth)(t),0,1);
 }
 /** The tip measures distance in screen coordinates so the same shape works at any zoom. */
 tipFn(g,col,row){
  const core=P(),pxC=core.HOP/g.framesPerPx,pxR=1/((core.ROWS-1)*g.uPerPx);
  const angle=(this.stroke?.tilt??this.angle)*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const rx=this.size,ry=Math.max(1,this.size*this.roundness);
  const hard=this.profile==='hard',inner=hard?0:Math.min(.98,this.hardness),fade=1-inner;
  const curve=this.curve;
  const profile=this.profile==='custom'?t=>customTipWeight(t,curve):PROFILE_FN[this.profile]||PROFILE_FN.smooth;
  const centre=clamp(profile(0),0,1);
  // A margin around each threshold keeps Math.hypot's rounding at the rim and core boundary.
  const roundingMargin=8*Number.EPSILON;
  const coreLimit=(hard?1:inner*inner)-roundingMargin,outerLimit=1+roundingMargin;
  return (c,r)=>{
   const x=(c-col)*pxC,y=-(r-row)*pxR;
   const u=(x*cos+y*sin)/rx,v=(-x*sin+y*cos)/ry;
   const distanceSquared=u*u+v*v;
   if(distanceSquared>outerLimit)return 0;
   if(distanceSquared<coreLimit)return centre;
   const distance=Math.hypot(u,v);
   if(distance>=1)return 0;
   return clamp(profile(distance<=inner?0:(distance-inner)/fade),0,1);
  };
 }
 tipFlow(tool){return AIR_TOOLS.has(tool)?Math.min(1,this.flow*(this.flowScale||1)):1}
 saveCol(c){const s=this.session,st=this.stroke,R=P().ROWS,o=c*R,v={};for(const n of Object.keys(s.fields))v[n]=s.fields[n].map(f=>f.slice(o,o+R));st.base.set(c,v);st.weight.set(c,new Float32Array(R))}
 /** visits the cells of a box; weight(c, r) → 0…1. Paint tools keep the strongest weight the stroke has given a cell (overlapping dabs do
     not pile up, a stroke is like one coat of paint); apply(i, r, ch, base, w, c) writes the fields from the column's state before the stroke */
 cells(c0,c1,r0,r1,weight,apply,keepMax=true,flow=1){
  const s=this.session,st=this.stroke,R=P().ROWS,M=s.lay.frames,f=this.fv();
  const rLo=this._spaceHeld&&f.lo>1e-4?Math.floor(f.lo*(R-1)):0;
  const rHi=this._spaceHeld&&f.hi<1-1e-4?Math.ceil(f.hi*(R-1)):(R-1);
  c0=Math.max(0,Math.floor(c0));c1=Math.min(M-1,Math.ceil(c1));r0=Math.max(rLo,Math.floor(r0));r1=Math.min(rHi,Math.ceil(r1));if(c0>c1||r0>r1)return false;
  let hit=false,hr0=R,hr1=-1,hc0=M,hc1=-1;const rm=st.id>=0&&st.tool&&RHYTHM_TOOLS.has(st.tool)?this.rhythmCols():null,pr=st.id>=0?(st.pressure??1):1;/* only real brush strokes, not programmatic ones (Alt-capture cut, partial edits) */
  for(let c=c0;c<=c1;c++){
   // Look up undo and flow data once per touched column. Empty columns never allocate.
   let base,wc;
   for(let r=r0;r<=r1;r++){
    let w=weight(c,r);if(!(w>0))continue;if(rm){w*=rm[c];if(!(w>0))continue}if(pr!==1)w*=pr;
    if(!base){
     base=st.base.get(c);
     if(!base){this.saveCol(c);base=st.base.get(c)}
     if(keepMax)wc=st.weight.get(c);
    }
    let ww=w;
    if(keepMax){if(flow<1){ww=Math.min(1,wc[r]+w*flow);if(ww<=wc[r]+1e-6)continue}else if(w<=wc[r])continue;wc[r]=ww}
    const i=c*R+r;
    for(const ch of st.chans)apply(i,r,ch,base,ww,c);
    hit=true;if(r<hr0)hr0=r;if(r>hr1)hr1=r;if(c<hc0)hc0=c;if(c>hc1)hc1=c;
   }
  }
  if(hit){
   const b=st.box;b.c0=Math.min(b.c0,hc0);b.c1=Math.max(b.c1,hc1);b.r0=Math.min(b.r0,hr0);b.r1=Math.max(b.r1,hr1);
   if(s.liveDirty){s.liveDirty.c0=Math.min(s.liveDirty.c0,hc0);s.liveDirty.c1=Math.max(s.liveDirty.c1,hc1)}
   else s.liveDirty={c0:hc0,c1:hc1};
   s.version++;
   if(this.stroke){
    const vd=s.visDirty;
    if(vd){vd.c0=Math.min(vd.c0,hc0);vd.c1=Math.max(vd.c1,hc1);vd.r0=Math.min(vd.r0,hr0);vd.r1=Math.max(vd.r1,hr1)}
    else s.visDirty={c0:hc0,c1:hc1,r0:hr0,r1:hr1};
    this.requestDraw();
   }else this.updateVis(hc0,hc1,hr0,hr1);
  }
  return hit;
 }
 /** writes for the paint tools: energy, cut, boost, the optional fields — all from the column's state before the stroke (base) */
 writer(tool,alt,grainOf){
  const F=this.session.fields,I=this.intensity,amp=Math.pow(10,-24*(1-I)/20),sgn=alt?-1:1;
  const cut=(i,r,ch,b,w)=>{const k=Math.max(0,1-I*w);F.gain[ch][i]=b.gain[ch][r]*k;if(F.add&&b.add)F.add[ch][i]=b.add[ch][r]*k};
  if((ADD_TOOLS.has(tool)||tool==='brush'&&this.brushMode==='paint')&&alt)return cut;
  if(ADD_TOOLS.has(tool)||tool==='brush'&&this.brushMode==='paint')return (i,r,ch,b,w,c)=>{
   const prevAdd=b.add[ch][r],addNow=amp*w;
   F.add[ch][i]=prevAdd+addNow;
   const g=grainOf?grainOf(c,r):this.tone,g0=b.grain[ch][r];
   F.grain[ch][i]=prevAdd<=1e-6?g:(g0*prevAdd+g*addNow)/(prevAdd+addNow);
  };
  if(tool==='brush')return (i,r,ch,b,w)=>{F.gain[ch][i]=b.gain[ch][r]*Math.pow(10,sgn*24*I*w/20)};
  if(tool==='formant')return (i,r,ch,b,w)=>{F.gain[ch][i]=b.gain[ch][r]*Math.pow(10,sgn*15*I*w/20)};
  if(tool==='eraser'&&this.eraserMode==='restore'){const defs=P().FIELD_DEFAULTS;return (i,r,ch,b,w)=>{const k=I*w;for(const n of Object.keys(F)){const d=defs[n]||0,v=b[n]?.[ch]?.[r];if(v!=null)F[n][ch][i]=v+(d-v)*k}}}
  if(tool==='eraser')return cut;
  if(tool==='phase'){const d=this.phaseMode==='robot'?-1:1;return alt?(i,r,ch,b,w)=>{F.phase[ch][i]=b.phase[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.phase[ch][i]=clamp(b.phase[ch][r]+d*I*w,-1,1)}}
  if(tool==='donor'){if(!this.donorSlot)return null;const n='dn:'+this.donorSlot+':'+this.donorMode;return alt?(i,r,ch,b,w)=>{F[n][ch][i]=(b[n]?.[ch]?.[r]||0)*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F[n][ch][i]=clamp((b[n]?.[ch]?.[r]||0)+I*w,0,1)}}
  if(tool==='fx'){const n='fx:'+this.fxType;return alt?(i,r,ch,b,w)=>{F[n][ch][i]=(b[n]?.[ch]?.[r]||0)*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F[n][ch][i]=clamp((b[n]?.[ch]?.[r]||0)+I*w,0,1)}}
  if(tool==='clone'&&this.cloneMix==='warp'){const off=this.stroke?.off;if(!off)return null;const M=this.session.lay.frames,dx=clamp(off.frame/P().HOP,-Math.max(400,M),Math.max(400,M)),du=clamp(off.u,-.5,.5);
   /* Warp (the original clone, unchanged): the warp reads the content at (m − dx, u − dy): the source, shifted by the offset. At a soft
      brush edge the offset is blended with what was there, so the reading point slides between brush and source — the copy bulges in. */
   return (i,r,ch,b,w)=>{F.dx[ch][i]=b.dx[ch][r]+(dx-b.dx[ch][r])*w;F.dy[ch][i]=b.dy[ch][r]+(du-b.dy[ch][r])*w}}
  if(tool==='clone'){const off=this.stroke?.off;if(!off)return null;const M=this.session.lay.frames,dx=clamp(off.frame/P().HOP,-M,M),du=clamp(off.u,-1,1),layer=this.cloneMix==='layer';
   /* CLONE-02 Replace / Layer: the copy is an ADDED layer (lx / ly = where it reads, lg = its weight). Replace fades the original out by
      the same weight (lv), so a soft brush edge crossfades source and original (no bulge, unlike Warp). Layer keeps the original
      (doubling). A stronger earlier copy in a cell stays. */
   return (i,r,ch,b,w)=>{const k=clamp(w*(layer?I:1),0,1);if(k<b.lg[ch][r])return;F.lg[ch][i]=k;F.lx[ch][i]=dx;F.ly[ch][i]=du;if(!layer)F.lv[ch][i]=Math.max(b.lv[ch][r],k)}}
  if(tool==='freeze')return alt?(i,r,ch,b,w)=>{F.freeze[ch][i]=b.freeze[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.freeze[ch][i]=clamp(b.freeze[ch][r]+I*w,0,1)};
  if(tool==='blur'||tool==='dodge'||tool==='threshold'||tool==='width'){const n=FIELD_OF[tool];return (i,r,ch,b,w)=>{F[n][ch][i]=clamp(b[n][ch][r]+sgn*I*w,-1,1)}}
  if(tool==='smear')return alt?(i,r,ch,b,w)=>{F.smear[ch][i]=b.smear[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.smear[ch][i]=clamp(b.smear[ch][r]+I*w,0,1)};
  return null;
 }
 /** one brush imprint; dU / dF = pointer motion since the last imprint (log-axis units / frames) for Push */
 dab(g,dU,dF){
  const s=this.session,st=this.stroke;if(!s||!st)return;
  const core=P(),R=core.ROWS,HOP=core.HOP,tool=st.tool,alt=st.alt,I=this.intensity,inner=Math.min(.98,this.hardness);
  const {col,row,rc,rr}=this.brushAt(g);
  const ellipse=(cc,rw,rcx,rrx,hard=inner,a=1)=>(c,r)=>a*kern(Math.hypot((c-cc)/rcx,(r-rw)/rrx),hard);
  if(tool==='morph'){st.g=g;return this.morphDab(col,row,rc,rr,inner,dU,dF)}
  if(tool==='clone'&&st.lasso)return this.cloneLassoDab(g);
  if(tool==='harmonic'){
   /* fundamental at the pointer, overtones at their OWN pitches (n · f0), each a thin line the core turns into a clean phase-coherent sine */
   const sr=s.sr,uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,f0=core.uToHz(uEff,sr),ratio=1-.8*this.rolloff,rrh=2.4,rch=Math.max(1,rc*.6),put=this.writer(tool,alt,()=>.98);
   if(Number.isFinite(f0)&&f0>1){
    for(let h=1;h<=Math.round(this.partials);h++){const u=core.hzToU(f0*h,sr);if(u<0)continue;if(u>1)break;const rw=u*(R-1),a=Math.pow(ratio,h-1);
     this.cells(col-rch,col+rch,rw-rrh,rw+rrh,ellipse(col,rw,rch,rrh,.35,a),put)}
   }
   return;
  }
  if(tool==='spray'){
   /* a burst of grains with random level and grain inside the brush; held still it keeps spraying (timed) */
   const n=Math.round(2+this.density*14),grain=new Map(),put=this.writer(tool,alt,(c,r)=>grain.get(c*R+r)??.5);
   for(let k=0;k<n;k++){const a=Math.random()*TAU,d=Math.sqrt(Math.random()),cc=col+Math.cos(a)*rc*d,rw=row+Math.sin(a)*rr*d,dc=Math.max(.7,rc*.09),dr=Math.max(1.4,rr*.09),lvl=.35+.65*Math.random(),gr=.15+.7*Math.random();
    this.cells(cc-dc,cc+dc,rw-dr,rw+dr,(c,r)=>{const w=lvl*kern(Math.hypot((c-cc)/dc,(r-rw)/dr),.3);if(w>0)grain.set(c*R+r,gr);return w},put)}
   return;
  }
  if(tool==='timbre'){
   /* the source's dual-layer spectral timbre laid along the stroke: harmonic partials (phase-coherent sine
      tracks, grain ~0.985) PLUS frequency-shaped breath/air residual (decorrelated grain ~0.06 when present) */
   const src=this.timbreSource();if(!src)return;
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u;
   const uStart=g.laneLocked&&Number.isFinite(st.start.uRaw)?st.start.uRaw:st.start.u;
   const rp=(st.shift?uStart:uEff)*(R-1),q=src.rpsr,P0=src.prof,B0=src.breathProf,H=P0.length;
   const at=(arr,y)=>{if(!arr||y<0||y>H-1)return 0;const y0=Math.floor(y),f=y-y0;return arr[y0]*(1-f)+(y0+1<H?arr[y0+1]:0)*f};
   const grainAt=(_c,r)=>{
    if(!B0)return src.grain;
    const y=src.refY-(r-rp)/q,tv=at(P0,y),bv=at(B0,y);
    if(tv<=1e-5&&bv>0)return .06;
    if(bv<=1e-5)return src.grain;
    return (tv*src.grain+bv*.06)/(tv+bv);
   };
   this.cells(col-rc,col+rc,rp+(src.refY-(H-1))*q,rp+src.refY*q,(c,r)=>{
    const t=this.tipKern(Math.abs(c-col)/rc);if(!t)return 0;
    const y=src.refY-(r-rp)/q,tv=at(P0,y),bv=B0?at(B0,y):0;
    return t*(tv+bv*(1-Math.min(1,tv*1.6)));
   },this.writer(tool,alt,grainAt),true,this.tipFlow(tool));
   return;
  }
  if(tool==='formant'){
   /* the vowel's formant envelope over the whole column (a vowel is a spectral shape), faded in time with the brush */
   const sr=s.sr,L=Math.log(core.maxHz(sr)/core.MIN_HZ),sig=.2*Math.LN2/L*(R-1),fs=VOWELS[this.vowel].map(([hz,lv])=>[core.hzToU(hz,sr)*(R-1),lv]);
   this.cells(col-rc,col+rc,0,R-1,(c,r)=>{const t=this.tipKern(Math.abs(c-col)/rc);if(!t)return 0;let e=0;for(const [fr,lv] of fs){const d=(r-fr)/sig;e=Math.max(e,lv*Math.exp(-d*d))}return t*e},this.writer(tool,alt),true,this.tipFlow(tool));
   return;
  }
  if(tool==='clone'&&this.cloneMode==='clone'&&this.cloneAlign==='pinned')st.off=this.cloneOffset(g,'dab',alt);/* Pinned: every imprint reads around the source point */
  const put=this.writer(tool,alt);if(!put)return;
  const tip=this.tipFn(g,col,row),flow=this.tipFlow(tool);
  if(tool==='noise'){const keep=this.tone;this.tone=0;this.cells(col-rc,col+rc,row-rr,row+rr,tip,put,true,flow);this.tone=keep;return}
  this.cells(col-rc,col+rc,row-rr,row+rr,tip,put,true,flow);
 }
 morphDab(col,row,rc,rr,inner,dU,dF){
  const st=this.stroke,F=this.session.fields,R=P().ROWS,HOP=P().HOP,I=this.intensity,alt=st.alt;
  if(st.pinPaint){
   this.cells(col-rc,col+rc,row-rr,row+rr,this.tipFn(st.g,col,row),(i,r,ch,base,w)=>{
    const PF=F.pin[ch];
    PF[i]=alt?Math.max(0,PF[i]*(1-w*I)):Math.min(1,Math.max(PF[i],w*I));
   },false);
   return;
  }
  if(st.lift)return this.liftDab(col,row,rc,rr);
  if(st.star)return this.starDab(col,row);
  let mode=this.morphMode;if(alt&&mode==='expand')mode='pinch';else if(alt&&mode==='pinch')mode='expand';
  const sgn=alt&&mode==='shear'?-1:1;
  const ax=st.shift?'vert':(this.morphAxis||'free'),allowY=ax!=='horiz',allowX=ax!=='vert';
  this.cells(col-rc,col+rc,row-rr,row+rr,this.tipFn(this.stroke.g,col,row),(i,r,ch,base,w,c)=>{
   const DY=F.dy[ch],DX=F.dx[ch],y0=base.dy[ch][r],x0=base.dx[ch][r];
   /* the field is BACKWARD (content at u − dy appears at u): adding the pointer motion makes the content follow the pointer */
   /* follow like the Gemini gesture: 85 % of the drag in frequency, 65 % in time at full intensity */
   if(mode==='push'){if(allowY)DY[i]=clamp(DY[i]+dU*w*I*.85*1.2,-.5,.5);if(allowX)DX[i]=clamp(DX[i]+dF/HOP*w*I*.65*1.2,-400,400)}
   /* Expand / Pinch / Shear approach a TARGET (relative to the stroke's start) a little more with every imprint, so holding or sweeping
      makes them stronger but they can never overshoot: a spread factor ≥ 1 would fold the spectrum over and read silence. Expand at full
      intensity spreads partials ~3× apart around the brush centre (upper ones up, lower ones down) — opposing motion, not a pitch shift. */
   else if(mode==='expand'||mode==='pinch'){
    if(ax==='horiz'){const T=(mode==='expand'?1:-1)*.6*I*(c-col),cur=DX[i]-x0;DX[i]=clamp(x0+cur+.08*w*(T*w-cur),-400,400)}
    else{const T=(mode==='expand'?1:-1)*.7*I*(r-row)/(R-1),cur=DY[i]-y0;DY[i]=clamp(y0+cur+.08*w*(T*w-cur),-.5,.5)}
   }
   else if(mode==='shear'){
    if(ax==='horiz'){const T=sgn*.6*I*((r-row)/Math.max(1,rr))*rc,cur=DX[i]-x0;DX[i]=clamp(x0+cur+.08*w*(T*w-cur),-400,400)}
    else{const T=sgn*.6*I*((c-col)/rc)*(rr/(R-1)),cur=DY[i]-y0;DY[i]=clamp(y0+cur+.08*w*(T*w-cur),-.5,.5)}
   }
   else if(mode==='relax'){const k=1-Math.min(1,.12*I*w);if(allowY)DY[i]*=k;if(allowX)DX[i]*=k;for(const [,,lgN] of P().LIFT_SLOTS)if(F[lgN])F[lgN][ch][i]*=k;if(F.lv)F.lv[ch][i]*=k;if(F.pin)F.pin[ch][i]*=k}
  },false);
 }
 /** Picks an unoccupied lift layer slot (0..3) over [c0..c1, r0..r1] so crossing Space-Lift strokes never overwrite each other. */
 pickLiftSlot(c0,c1,r0,r1,excludeIdx=-1){
  const s=this.session,core=P(),R=core.ROWS,F=s.fields,slots=core.LIFT_SLOTS,chans=this.stroke?.chans||[0];
  let bestIdx=-1,bestPeak=Infinity;
  for(let si=0;si<slots.length;si++){
   if(si===excludeIdx)continue;
   const lgArr=F[slots[si][2]];
   if(!lgArr){bestIdx=si;bestPeak=0;break}
   let peak=0;
   const stepC=Math.max(1,Math.floor((c1-c0)/24)),stepR=Math.max(1,Math.floor((r1-r0)/24));
   for(let c=c0;c<=c1&&peak<.02;c+=stepC)for(let r=r0;r<=r1&&peak<.02;r+=stepR)for(const ch of chans){const v=lgArr[ch][c*R+r];if(v>peak)peak=v}
   if(peak<.02){bestIdx=si;bestPeak=peak;break}
   if(peak<bestPeak){bestPeak=peak;bestIdx=si}
  }
  const chosen=bestIdx>=0?bestIdx:(excludeIdx===0?1:0);
  const slot=slots[chosen];
  this.ensureFields([...slot,'lv']);
  return {idx:chosen,lx:slot[0],ly:slot[1],lg:slot[2]};
 }
 /** SPACE-LIFT (Morph with Space held): the inside of the brush is lifted off and carried, the outside stays frozen. The lifted patch is
     an ADDED Phase-Warp layer (lx / ly = backward displacement, lg = its weight, in target cells) — it slides OVER the frozen spectrum
     instead of pushing or replacing it; the place it came from is vacated in the background (lv), unless Alt is held at the start (copy).
     Multiple crossing strokes automatically use independent slots (0..3) so lifted bands pass cleanly over and through each other. */
 /** MORPH-STAR-01/02 · Radial / Tempo star: normal drag warps the continuous field; holding Space engages either X-Split (2 independent
     crossing layers above & below the click pitch) or Band-Lift (only the brush band floats over the untouched background). */
 starBegin(g,spaceHeld=false,copy=false){
  const st=this.stroke,s=this.session;if(!st||!s)return;
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,{col,row,rc,rr}=this.brushAt(g);
  const rc1=Math.max(1,rc),rr1=Math.max(1,rr),inner=Math.min(.98,this.hardness);
  if(!spaceHeld){
   st.star={mode:this.morphMode,space:false,col,row,rc:rc1,rr:rr1,inner,prev:null,key:''};
   if(!this['_starHint_'+this.morphMode]){this['_starHint_'+this.morphMode]=true;
    this.notice(this.morphMode==='radial'?'Radial star: drag up = highs up and lows down from this pitch (down = they close in) · Hold Space: cross-layer X-Split / Band Lift.':'Tempo star: drag right = the band under the brush slows down around here, left = it speeds up · Hold Space: cross-layer X-Split / Band Lift.',4200)}
   return;
  }
  const sMode=this.starSpaceMode||'xsplit',W=this.morphMode==='tempo'?2*rc1:rc1;
  const c0=Math.max(0,Math.floor(col-W)),c1=Math.min(M-1,Math.ceil(col+W));
  const r0=sMode==='xsplit'?0:Math.max(0,Math.floor(row-rr1)),r1=sMode==='xsplit'?R-1:Math.min(R-1,Math.ceil(row+rr1));
  const slotA=this.pickLiftSlot(c0,c1,r0,r1,-1);
  const slotB=sMode==='xsplit'?this.pickLiftSlot(c0,c1,r0,r1,slotA.idx):null;
  /* Vacate lifted region from background (weighted by column/band mask so edges stay seamlessly attached) unless Alt = copy */
  if(!copy){
   const vacSel=(c,r)=>{
    if(sMode==='xsplit')return this.morphMode==='tempo'?1:kern(Math.abs(c-col)/rc1,inner);
    const wr=this.tipKern(Math.abs(r-row)/rr1);
    return this.morphMode==='tempo'?wr:wr*kern(Math.abs(c-col)/rc1,inner);
   };
   for(let c=c0;c<=c1;c++){
    if(!st.base.has(c))this.saveCol(c);
    const b=st.base.get(c);
    for(let r=r0;r<=r1;r++){const t=vacSel(c,r);if(!(t>1e-4))continue;for(const ch of st.chans)F.lv[ch][c*R+r]=1-(1-b.lv[ch][r])*(1-t)}
   }
   this.liftDirty(c0,c1,r0,r1);
  }
  st.star={mode:this.morphMode,space:true,spaceMode:sMode,copy:!!copy,col,row,rc:rc1,rr:rr1,inner,c0,c1,r0,r1,slotA,slotB,prev:null,key:''};
  if(!this._starSpaceHinted){this._starSpaceHinted=true;
   this.notice(sMode==='xsplit'?'Chaos-Stern + Space (X-Split): highs & lows split into 2 independent layers — drag down to cross them right through each other!':'Chaos-Stern + Space (Band): only the band under the brush floats & morphs over the untouched background.',4200)}
 }
 /** the warp of a star for its current drag: per column c (and row r) the displacement to ADD to the state before the stroke */
 starShape(S,dc,dr,R){
  const I=this.intensity,M=this.session.lay.frames;
  if(S.mode==='radial'){
   /* spread factors above / below the pivot (log frequency): a drag of a quarter of the axis ≈ e-fold at full intensity */
   const a=clamp(4*I*dr/(R-1),-1.2,1.2),bal=clamp(dc/(2*S.rc),-.9,.9),aU=a*(1+bal),aL=a*(1-bal),up=S.row/(R-1);
   const kU=1-Math.exp(-aU),kL=1-Math.exp(-aL),c0=Math.max(0,Math.floor(S.col-S.rc)),c1=Math.min(M-1,Math.ceil(S.col+S.rc));
   return {c0,c1,r0:0,r1:R-1,field:'dy',key:aU.toFixed(4)+'|'+aL.toFixed(4),
    at:(c,r)=>{const wt=kern(Math.abs(c-S.col)/S.rc,S.inner);if(!wt)return 0;const u=r/(R-1);return wt*(u-up)*(u>up?kU:kL)}};
  }
  /* tempo: around the pivot the band runs at 1/s for W1 columns each side, then a compensating ramp brings it back onto its own time
     at W = 2 brush radii — the time map stays monotone (no frame read twice backwards) and outside the window nothing changes */
  const sF=Math.exp(clamp(1.1*I*dc/S.rc,-1.1,1.1)),W=2*S.rc,W1=sF>=1?W/2:sF*W/2,outer=(W-W1/sF)/(W-W1);
  const T=d=>{const x=Math.abs(d),t=x<=W1?x/sF:W1/sF+(x-W1)*outer;return d<0?-t:t};
  const c0=Math.max(0,Math.floor(S.col-W)),c1=Math.min(M-1,Math.ceil(S.col+W)),r0=Math.max(0,Math.floor(S.row-S.rr)),r1=Math.min(R-1,Math.ceil(S.row+S.rr));
  return {c0,c1,r0,r1,field:'dx',key:sF.toFixed(4),
   at:(c,r)=>{const wr=kern(Math.abs(r-S.row)/S.rr,S.inner);if(!wr)return 0;const d=c-S.col;if(Math.abs(d)>=W)return 0;return wr*(d-T(d))}};
 }
 starDab(col,row){
  const st=this.stroke,S=st.star,s=this.session;if(!S||!s)return;
  const R=P().ROWS,M=s.lay.frames,F=s.fields,dc=col-S.col,dr=row-S.row,I=this.intensity;
  if(S.space){
   /* Space-Hold Chaos-Stern: writes into independent crossing lift layer(s) */
   const key=dc.toFixed(2)+'|'+dr.toFixed(2);if(key===S.key)return;S.key=key;
   const slots=S.slotB?[S.slotA,S.slotB]:[S.slotA];
   const P0=S.prev;
   if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const sl of slots)for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++){F[sl.lx][ch][o+r]=b[sl.lx][ch][r];F[sl.ly][ch][o+r]=b[sl.ly][ch][r];F[sl.lg][ch][o+r]=b[sl.lg][ch][r]}}
   const smooth=(x,a,b)=>{const u=clamp((x-a)/Math.max(1e-6,b-a),0,1);return u*u*(3-2*u)};
   const c0=S.c0,c1=S.c1;let r0=0,r1=R-1;
   if(S.mode==='radial'){
    const a=clamp(2.4*I*dr/(R-1),-.45,.45),bal=clamp(dc/(2*S.rc),-.9,.9);
    const shU=a*(1+bal),shL=-a*(1-bal);
    if(S.spaceMode==='xsplit'&&S.slotB){
     /* Upper half (slotA) & Lower half (slotB) cross straight through each other when dragged down (a < 0)! */
     for(let c=c0;c<=c1;c++){
      const wt=kern(Math.abs(c-S.col)/S.rc,S.inner);if(!(wt>1e-4))continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dyU=clamp(wt*shU,-.5,.5),dyL=clamp(wt*shL,-.5,.5);
      for(let r=0;r<R;r++){
       const rsU=r-dyU*(R-1),wU=wt*smooth(rsU,S.row-6,S.row+6);
       if(wU>1e-4&&rsU>=0&&rsU<R)for(const ch of st.chans){const wv=wU*Math.max(0,b.gain[ch][Math.round(rsU)]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.ly][ch][o+r]=dyU;F[S.slotA.lx][ch][o+r]=0}}
       const rsL=r-dyL*(R-1),wL=wt*(1-smooth(rsL,S.row-6,S.row+6));
       if(wL>1e-4&&rsL>=0&&rsL<R)for(const ch of st.chans){const wv=wL*Math.max(0,b.gain[ch][Math.round(rsL)]);if(wv>=b[S.slotB.lg][ch][r]){F[S.slotB.lg][ch][o+r]=wv;F[S.slotB.ly][ch][o+r]=dyL;F[S.slotB.lx][ch][o+r]=0}}
      }
     }
    }else{
     /* Band-Lift Radial: lifts only the brush band into slotA and shifts/spreads it over the untouched background */
     const sh=clamp(2.2*I*dr/(R-1),-.45,.45);
     for(let c=c0;c<=c1;c++){
      const wt=kern(Math.abs(c-S.col)/S.rc,S.inner);if(!(wt>1e-4))continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dy=clamp(wt*sh,-.5,.5);
      for(let r=0;r<R;r++){
       const rs=r-dy*(R-1);if(rs<S.r0-1||rs>S.r1+1)continue;
       const wB=wt*this.tipKern(Math.abs(rs-S.row)/S.rr);if(!(wB>1e-4))continue;
       const rIdx=clamp(Math.round(rs),0,R-1);
       for(const ch of st.chans){const wv=wB*Math.max(0,b.gain[ch][rIdx]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.ly][ch][o+r]=dy;F[S.slotA.lx][ch][o+r]=0}}
      }
     }
    }
   }else{
    /* Tempo Star + Space: monotone time map on lifted layer(s) — X-Split runs counter-tempo highs vs lows, Band stretches only the lifted band */
    const sF=Math.exp(clamp(1.1*I*dc/S.rc,-1.1,1.1)),W=2*S.rc;
    const mkT=sf=>{const W1=sf>=1?W/2:sf*W/2,outer=(W-W1/sf)/Math.max(1e-6,W-W1);return d=>{const x=Math.abs(d),t=x<=W1?x/sf:W1/sf+(x-W1)*outer;return d<0?-t:t}};
    const TU=mkT(sF),TL=mkT(1/sF);
    if(S.spaceMode==='xsplit'&&S.slotB){
     for(let c=c0;c<=c1;c++){
      const d=c-S.col;if(Math.abs(d)>=W)continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dxU=clamp(d-TU(d),-400,400),dxL=clamp(d-TL(d),-400,400);
      for(let r=0;r<R;r++){
       const wU=smooth(r,S.row-6,S.row+6),wL=1-wU;
       if(wU>1e-4)for(const ch of st.chans){const wv=wU*Math.max(0,b.gain[ch][r]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.lx][ch][o+r]=dxU;F[S.slotA.ly][ch][o+r]=0}}
       if(wL>1e-4)for(const ch of st.chans){const wv=wL*Math.max(0,b.gain[ch][r]);if(wv>=b[S.slotB.lg][ch][r]){F[S.slotB.lg][ch][o+r]=wv;F[S.slotB.lx][ch][o+r]=dxL;F[S.slotB.ly][ch][o+r]=0}}
      }
     }
    }else{
     r0=S.r0;r1=S.r1;
     for(let c=c0;c<=c1;c++){
      const d=c-S.col;if(Math.abs(d)>=W)continue;
      if(!st.base.has(c))this.saveCol(c);
      const b=st.base.get(c),o=c*R,dxB=clamp(d-TU(d),-400,400);
      for(let r=r0;r<=r1;r++){
       const wB=this.tipKern(Math.abs(r-S.row)/S.rr);if(!(wB>1e-4))continue;
       for(const ch of st.chans){const wv=wB*Math.max(0,b.gain[ch][r]);if(wv>=b[S.slotA.lg][ch][r]){F[S.slotA.lg][ch][o+r]=wv;F[S.slotA.lx][ch][o+r]=dxB;F[S.slotA.ly][ch][o+r]=0}}
      }
     }
    }
   }
   S.prev={c0,c1,r0,r1};
   this.liftDirty(c0,c1,r0,r1);
   return;
  }
  const sh=this.starShape(S,dc,dr,R);
  if(sh.key===S.key)return;S.key=sh.key;
  const P0=S.prev,lim=sh.field==='dy'?.5:400;
  /* 1. the previous shape falls back to the state before the stroke */
  if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++)F[P0.field][ch][o+r]=b[P0.field][ch][r]}
  /* 2. the new one on top of it */
  for(let c=sh.c0;c<=sh.c1;c++){let any=false;for(let r=sh.r0;r<=sh.r1;r++){const v=sh.at(c,r);if(!v)continue;if(!any){any=true;if(!st.base.has(c))this.saveCol(c)}
    const b=st.base.get(c),o=c*R;for(const ch of st.chans)F[sh.field][ch][o+r]=clamp(b[sh.field][ch][r]+v,-lim,lim)}}
  const d0=P0?Math.min(P0.c0,sh.c0):sh.c0,d1=P0?Math.max(P0.c1,sh.c1):sh.c1,e0=P0?Math.min(P0.r0,sh.r0):sh.r0,e1=P0?Math.max(P0.r1,sh.r1):sh.r1;
  S.prev={c0:sh.c0,c1:sh.c1,r0:sh.r0,r1:sh.r1,field:sh.field};
  this.liftDirty(d0,d1,e0,e1);
 }
 liftBegin(g,copy){
  const st=this.stroke,s=this.session;if(!st||!s)return;
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,{col,row,rc}=this.brushAt(g),rr=Math.max(.5,this.brushAt(g).rr*Math.max(.1,this.roundness));/* a flat tip (Roundness) grabs one line and still pulls it long */
  const c0=Math.max(0,Math.floor(col-rc)),c1=Math.min(M-1,Math.ceil(col+rc)),r0=Math.max(0,Math.floor(row-rr)),r1=Math.min(R-1,Math.ceil(row+rr));
  if(c0>c1||r0>r1)return;
  const slot=this.pickLiftSlot(c0,c1,r0,r1,-1);
  const w=c1-c0+1,h=r1-r0+1,mask=st.chans.map(()=>new Float32Array(w*h));
  /* MORPH-LIFT-02: the brush SELECTS in frequency (its profile across the rows picks the line(s) to grab, soft by Hardness) and takes
     them out over its whole width in time — at full weight, so the line is moved as a whole (a rubber band) instead of splitting into a
     part that stays and a part that moves. The elastic map is the identity at the rim in time, so the full-weight box has no seam.
     The patch's weight = that × the background's own gain there (an erased spot stays erased when it is lifted). */
  const sel=r=>this.tipKern(Math.abs(r-row)/Math.max(.5,rr));
  for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){const t=sel(r);if(!(t>0))continue;st.chans.forEach((ch,k)=>{mask[k][(c-c0)*h+(r-r0)]=t*Math.max(0,F.gain[ch][c*R+r])})}
  st.lift={col,row,rc:Math.max(1,rc),rr:Math.max(.5,rr),c0,c1,r0,r1,w,h,mask,slot,copy:!!copy,sx:1,sy:1,kx:0,ky:0,t:performance.now(),prev:null,key:''};
  if(!copy){/* vacate the source in the background: lv = 1 − (1 − lv)(1 − sel) */
   for(let c=c0;c<=c1;c++){if(!st.base.has(c))this.saveCol(c);
    const b=st.base.get(c);for(let r=r0;r<=r1;r++){const t=sel(r);if(!(t>0))continue;for(const ch of st.chans)F.lv[ch][c*R+r]=1-(1-b.lv[ch][r])*(1-t)}}
   this.liftDirty(c0,c1,r0,r1);
  }
  if(!this._liftHinted){this._liftHinted=true;this.notice('Space-Morph (Layer '+(slot.idx+1)+'): pulled out like a rubber band over everything else — overlapping Space strokes cross cleanly on separate layers'+(copy?' (Alt: copy)':' · Alt: copy')+'.',3800)}
 }
 liftDirty(c0,c1,r0,r1){
  const s=this.session,st=this.stroke,b=st.box;
  b.c0=Math.min(b.c0,c0);b.c1=Math.max(b.c1,c1);b.r0=Math.min(b.r0,r0);b.r1=Math.max(b.r1,r1);
  if(s.liveDirty){s.liveDirty.c0=Math.min(s.liveDirty.c0,c0);s.liveDirty.c1=Math.max(s.liveDirty.c1,c1)}else s.liveDirty={c0,c1};
  const vd=s.visDirty;if(vd){vd.c0=Math.min(vd.c0,c0);vd.c1=Math.max(vd.c1,c1);vd.r0=Math.min(vd.r0,r0);vd.r1=Math.max(vd.r1,r1)}else s.visDirty={c0,c1,r0,r1};
  s.version++;this.requestDraw();
 }
 liftDab(col,row,rc,rr){
  const st=this.stroke,L=st.lift,s=this.session;if(!L||!s)return;
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,I=this.intensity,ax=st.shift?'vert':(this.morphAxis||'free'),mode=this.morphMode;
  const sl=L.slot||{lx:'lx',ly:'ly',lg:'lg'};
  const now=performance.now(),dt=Math.min(.25,Math.max(0,(now-L.t)/1000));L.t=now;
  /* held modes act on the patch as a whole, with the time that really passed */
  if(mode==='expand'||mode==='pinch'){const f=Math.exp((mode==='expand'?1:-1)*1.1*I*dt);if(ax==='horiz')L.sx=clamp(L.sx*f,.25,4);else L.sy=clamp(L.sy*f,.25,4)}
  else if(mode==='shear'){if(ax==='horiz')L.kx=clamp(L.kx+.9*I*dt*(rc/Math.max(.5,rr)),-3*rc/Math.max(.5,rr),3*rc/Math.max(.5,rr));else L.ky=clamp(L.ky+.9*I*dt*(rr/Math.max(.5,rc)),-3*rr/Math.max(.5,rc),3*rr/Math.max(.5,rc))}
  const dc=ax==='vert'?0:col-L.col,dr=ax==='horiz'?0:row-L.row;
  const key=[dc.toFixed(3),dr.toFixed(3),L.sx.toFixed(4),L.sy.toFixed(4),L.kx.toFixed(4),L.ky.toFixed(4)].join('|');if(key===L.key)return;L.key=key;
  /* MORPH-LIFT-02 · ELASTIC: the lifted part is pulled out like a rubber band, not cut out and moved. Its ends stay attached at the rim
     of the brush (there the layer lies exactly on the vacated source, so the line never breaks), at the grab it follows the pointer. */
  const Rc=L.rc,a=L.col-Rc,bR=L.col+Rc,sx=L.sx,sy=L.sy,lCol=L.col,lRow=L.row,lKx=L.kx,lKy=L.ky,maxD=.85*Rc,maxH=.4*Rc,invSx=1/Math.max(1e-9,sx);
  const del=r=>clamp(dc+lKx*(r-lRow),-maxD,maxD),ct0=lCol+del(lRow);
  const tInv=(tc,r)=>{
   if(tc<=a||tc>=bR)return tc;
   const d=del(r),h=Math.min(maxH,.9*(Rc-Math.abs(d))*invSx),s1=lCol-h,t1_=lCol+d-sx*h,s2=lCol+h,t2_=lCol+d+sx*h;
   if(tc<=t1_)return a+(tc-a)*(s1-a)/Math.max(1e-9,t1_-a);
   if(tc<=t2_)return s1+(tc-t1_)*(s2-s1)/Math.max(1e-9,t2_-t1_);
   return s2+(tc-t2_)*(bR-s2)/Math.max(1e-9,bR-t2_);
  };
  /* the bend's curve IS the brush profile: Hardness = how long the pulled part stays flat at the top, the profile (smooth, linear, custom
     curve …) = the shape of its flanks — from the grab out to the rim, on each side */
  const phi=tc=>tc<=a||tc>=bR?0:this.tipKern(tc<ct0?(ct0-tc)/Math.max(1e-6,ct0-a):(tc-ct0)/Math.max(1e-6,bR-ct0));
  const t0=Math.max(0,Math.floor(a)-1),t1=Math.min(M-1,Math.ceil(bR)+1);
  let qa=Infinity,qb=-Infinity;for(const r of [L.r0,L.r1])for(const f of [0,1])for(const x of [a-ct0,bR-ct0]){const v=lRow+(r-lRow)*(1+(sy-1)*f)+f*(dr+lKy*x);if(v<qa)qa=v;if(v>qb)qb=v}
  const q0=Math.max(0,Math.floor(qa)-1),q1=Math.min(R-1,Math.ceil(qb)+1);
  /* 1. the previous shape of the layer falls back to the state before this stroke */
  const P0=L.prev;
  if(P0)for(let c=P0.c0;c<=P0.c1;c++){const b=st.base.get(c);if(!b)continue;const o=c*R;for(const ch of st.chans)for(let r=P0.r0;r<=P0.r1;r++){F[sl.lx][ch][o+r]=b[sl.lx][ch][r];F[sl.ly][ch][o+r]=b[sl.ly][ch][r];F[sl.lg][ch][o+r]=b[sl.lg][ch][r]}}
  /* 2. the layer in its new shape: every target cell reads the mask where it came from (zero-alloc bilinear) */
  const {c0,r0,w,h,mask}=L,chans=st.chans,nCh=chans.length,fLg=F[sl.lg],fLx=F[sl.lx],fLy=F[sl.ly],invRm1=1/(R-1);
  let wrote=false;
  if(t0<=t1&&q0<=q1)for(let c=t0;c<=t1;c++){
   const f=phi(c),invS=1/(1+(sy-1)*f),lift=f*(dr+lKy*(c-ct0)),cOff=c*R;
   for(let r=q0;r<=q1;r++){
    const rs=lRow+(r-lRow-lift)*invS;if(rs<r0-1||rs>r0+h)continue;
    const cs=tInv(c,rs);if(cs<c0-1||cs>c0+w)continue;
    const mx=cs-c0,my=rs-r0,xi=Math.floor(mx),yi=Math.floor(my),fx=mx-xi,fy=my-yi,omx=1-fx,omy=1-fy;
    const k00=omx*omy,k10=fx*omy,k01=omx*fy,k11=fx*fy;
    const x0Ok=xi>=0&&xi<w,x1Ok=xi+1>=0&&xi+1<w,y0Ok=yi>=0&&yi<h,y1Ok=yi+1>=0&&yi+1<h;
    const row0=xi*h,row1=(xi+1)*h;
    for(let k=0;k<nCh;k++){
     const A=mask[k];
     let wv=0;
     if(x0Ok){if(y0Ok&&k00>0)wv+=k00*A[row0+yi];if(y1Ok&&k01>0)wv+=k01*A[row0+yi+1]}
     if(x1Ok){if(y0Ok&&k10>0)wv+=k10*A[row1+yi];if(y1Ok&&k11>0)wv+=k11*A[row1+yi+1]}
     if(!(wv>1e-4))continue;
     if(!st.base.has(c))this.saveCol(c);
     const ch=chans[k],b=st.base.get(c),i=cOff+r;if(wv<b[sl.lg][ch][r])continue;
     fLg[ch][i]=wv;fLx[ch][i]=clamp(c-cs,-400,400);fLy[ch][i]=clamp((r-rs)*invRm1,-.5,.5);wrote=true;
    }
   }
  }
  const dc0=Math.min(t0,P0?P0.c0:t0),dc1=Math.max(t1,P0?P0.c1:t1),dr0=Math.min(q0,P0?P0.r0:q0),dr1=Math.max(q1,P0?P0.r1:q1);
  L.prev={c0:t0,c1:t1,r0:q0,r1:q1};
  if(wrote||P0)this.liftDirty(dc0,dc1,dr0,dr1);
 }
 /** Gradient: the chosen tool's effect rises from A to B (its curve = the tip profile read from the rim to the centre), in a corridor of
     ± Size around the drag (soft edges by Hardness). Geometry on SCREEN (like the tip), so the corridor looks and acts the same at any zoom. */
 gradientFill(){
  const st=this.stroke,s=this.session,core=P(),R=core.ROWS;if(!st||!s)return;
  const tool=this.gradTool,put=this.writer(tool,st.alt&&false);if(!put)return;
  let a={x:st.start.x,y:st.start.y},b={x:st.last.x,y:st.last.y};
  if(st.shift){if(Math.abs(b.x-a.x)>=Math.abs(b.y-a.y))b.y=a.y;else b.x=a.x}
  const L=Math.hypot(b.x-a.x,b.y-a.y);if(L<3){this.notice('Gradient: drag a little further (from where the effect starts to where it is full).',2500);return}
  const ux=(b.x-a.x)/L,uy=(b.y-a.y)/L,half=this.size,ga=this.geometry(a.x,a.y,st.lane),gb=this.geometry(b.x,b.y,st.lane),rect=ga.rect,laneTop=rect.top+st.lane*ga.laneH,f=this.fv();
  /* cell → screen: column / row back to pixels */
  const v=this.activeViewport(),span=Math.max(1,v.end-v.start),pxX=c=>rect.left+((s.lay.first+c*core.HOP+core.N/2)-v.start)/span*rect.width,pxY=r=>laneTop+(1-(r/(R-1)-f.lo)/(f.hi-f.lo))*ga.laneH;
  const prof=t=>this.tipKern(1-t);/* rim → centre: rises from 0 to 1 */
  const fall=!!st.alt,inner=this.profile==='hard'?1:Math.min(.98,this.hardness);
  const xs=[ga.frameRaw??ga.frame,gb.frameRaw??gb.frame].map(fr=>(fr-(s.lay.first+core.N/2))/core.HOP),ys=[ga.uRaw??ga.u,gb.uRaw??gb.u].map(u=>u*(R-1));
  const pad=c=>c,colPad=half*ga.framesPerPx/core.HOP+1,rowPad=half*ga.uPerPx*(R-1)+1;
  this.cells(Math.min(...xs)-colPad,Math.max(...xs)+colPad,Math.min(...ys)-rowPad,Math.max(...ys)+rowPad,(c,r)=>{
   const dx=pxX(c)-a.x,dy=pxY(r)-a.y,t=(dx*ux+dy*uy)/L,d=Math.abs(-dx*uy+dy*ux)/half;if(t<0||t>1||d>=1)return 0;
   const side=d<=inner?1:kern((d-inner)/(1-inner),0);return side*prof(fall?1-t:t);
  },put);
 }
 /** Line: a straight, thin tone line from press to release (Shift: constant pitch); the core plays it as a sine gliding along the line */
 lineDabs(){
  const st=this.stroke,s=this.session,core=P(),R=core.ROWS;if(!st||!s)return;
  const a=st.start,b=st.last,uA=a.uRaw??a.u,uB=st.shift?uA:(b.uRaw??b.u);
  const ca=((a.frameRaw??a.frame)-(s.lay.first+core.N/2))/core.HOP,cb=((b.frameRaw??b.frame)-(s.lay.first+core.N/2))/core.HOP,ra=uA*(R-1),rb=uB*(R-1);
  const g=this.geometry(b.x,b.y,st.lane),{rc}=this.brushAt(g),th=2.4,tc=Math.max(.8,rc*.1),put=this.writer('line',st.alt);/* a thin line: the core plays it as ONE sine at the painted pitch */
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(cb-ca),Math.abs(rb-ra)/th))*2);
  for(let k=0;k<=n;k++){const t=k/n,cc=ca+(cb-ca)*t,rw=ra+(rb-ra)*t;this.cells(cc-tc,cc+tc,rw-th,rw+th,(c,r)=>kern(Math.hypot((c-cc)/tc,(r-rw)/th),.4),put)}
 }
 /** Stamp: the stamp's picture (scaled, rotated, mirrored) becomes energy in the grid; Alt carves its shape out of what is there */
 placeStamp(g){
  const st=this.stroke,s=this.session,stamp=this.stamp;if(!st||!s||!stamp)return;
  const core=P(),R=core.ROWS,pl=this.stampPlace(g,st.shift),framePos=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame,col=(framePos-(s.lay.first+core.N/2))/core.HOP,row=pl.u*(R-1),I=this.intensity,F=s.fields;
  const sample={grain:.7},grains=new Map();
  const weight=(c,r)=>{const v=this.stampSample(c-col,-(r-row)/pl.rpsr,pl,sample);if(v>1e-4)grains.set(c*R+r,sample.grain);return v};
  let put;
  if(st.alt)put=(i,r,ch,b,v)=>{const vv=clamp(1+20*Math.log10(Math.max(v,1e-6))/42,0,1),k=Math.max(0,1-I*vv);F.gain[ch][i]=b.gain[ch][r]*k;if(F.add&&b.add)F.add[ch][i]=b.add[ch][r]*k};
  else{const amp=Math.pow(10,-24*(1-I)/20)*(stamp.ref||1);put=(i,r,ch,b,v,c)=>{F.add[ch][i]=b.add[ch][r]+amp*v;const gr=grains.get(c*R+r)??.7,g0=b.grain[ch][r];F.grain[ch][i]=g0+(gr-g0)*Math.min(1,v*4)}}
  this.cells(col-pl.ex,col+pl.ex,row-pl.ey*pl.rpsr,row+pl.ey*pl.rpsr,weight,put);
  if(st.box.c1<0)this.notice('The stamp lies outside the spectral window.',2500);
 }
 /** Capture (R): a rectangle drawn over the spectrum becomes a stamp — taken from the sound you hear (the preview while strokes are open).
     Alt: the rectangle is cut out of the audio as well (one stroke). */
 captureGesture(event){
  const g0=this.geometry(event.clientX,event.clientY,this.laneLock),id=event.pointerId;
  this.capture={x0:event.clientX,y0:event.clientY,x1:event.clientX,y1:event.clientY,lane:g0.lane,alt:event.altKey};
  const move=e=>{if(e.pointerId!==id||!this.capture)return;e.stopPropagation();Object.assign(this.capture,{x1:e.clientX,y1:e.clientY,alt:e.altKey});this.requestDraw()};
  const up=e=>{if(e.pointerId!==id)return;e.stopPropagation();root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);
   const c=this.capture;this.capture=null;this.requestDraw();if(c&&e.type==='pointerup'){if(this.tool==='donor'||this.tool==='donorExtract')this.captureDonor(c);else this.captureRect(c)}};
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);this.requestDraw();
 }
 /** Freehand Lasso gesture for DNA Extract: traces an arbitrary polygon over the time-frequency spectrum */
 extractLassoGesture(event){
  const g0=this.geometry(event.clientX,event.clientY,this.laneLock),id=event.pointerId;
  this.extractLasso={lane:g0.lane,points:[{x:event.clientX,y:event.clientY,frame:g0.frame,u:g0.u}]};
  const move=e=>{
   if(e.pointerId!==id||!this.extractLasso)return;
   e.stopPropagation();
   const pts=this.extractLasso.points,last=pts[pts.length-1];
   if(Math.hypot(e.clientX-last.x,e.clientY-last.y)<4)return;
   const g=this.geometry(e.clientX,e.clientY,this.extractLasso.lane);
   pts.push({x:e.clientX,y:e.clientY,frame:g.frame,u:g.u});
   this.requestDraw();
  };
  const up=e=>{
   if(e.pointerId!==id)return;
   e.stopPropagation();
   root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);
   const lasso=this.extractLasso;this.extractLasso=null;this.requestDraw();
   if(lasso&&e.type==='pointerup')this.captureDonorLasso(lasso);
  };
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);
  this.requestDraw();
 }
 captureRect(c){
  const ed=this.ed,doc=ed.doc,core=P(),R=core.ROWS,sr=doc.sampleRate,a=this.geometry(c.x0,c.y0,c.lane),b=this.geometry(c.x1,c.y1,c.lane);
  let f0=Math.round(Math.min(a.frame,b.frame)),f1=Math.round(Math.max(a.frame,b.frame));const u0=Math.min(a.u,b.u),u1=Math.max(a.u,b.u);
  if(f1-f0<core.HOP*3||(u1-u0)*(R-1)<3){this.notice('Capture: drag a larger rectangle over the spectrum.',2500);return}
  if(f1-f0>sr*8){f1=f0+sr*8;this.notice('Capture is limited to 8 s.',2500)}
  /* the sound as heard: the preview of open strokes, else the document; L+R → mid of both, L/R → the lane where the gesture happened */
  const src=this.previewChannels()||doc.channels,chs=src.length<2||ed.channel==='all'?src.slice(0,2):[src[clamp(c.lane??(ed.channel==='R'?1:0),0,src.length-1)]];
  const e0=Math.max(0,f0-core.N),e1=Math.min(doc.frames,f1+core.N),mono=new Float32Array(e1-e0);for(const ch of chs)for(let i=0;i<mono.length;i++)mono[i]+=ch[e0+i]/chs.length;
  const an=core.analyze({start:e0,channels:[mono]},sr,f0,f1),lay=an.lay,ax=core.axis(sr),spec=an.spec[0],K=core.K;
  const frames=[];for(let m=0;m<lay.frames;m++){const ctr=lay.first+m*core.HOP+core.N/2;if(ctr>=f0&&ctr<=f1)frames.push(m)}
  const r0=Math.ceil(u0*(R-1)),r1=Math.floor(u1*(R-1)),W=frames.length,H=r1-r0+1;if(W<2||H<2){this.notice('Capture: drag a larger rectangle over the spectrum.',2500);return}
  const mags=new Float32Array(W*H);let peak=0;
  for(let x=0;x<W;x++){const o=frames[x]*K,mag=k=>Math.hypot(spec.re[o+k],spec.im[o+k]);
   for(let y=0;y<H;y++){const r=r1-y,hz=core.uToHz(r/(R-1),sr),kl=core.uToHz((r-.5)/(R-1),sr)/ax.binHz,kh=core.uToHz((r+.5)/(R-1),sr)/ax.binHz;let v=0;
    if(kh-kl<1){const kf=hz/ax.binHz,k0=Math.floor(kf),fr=kf-k0;if(k0>=1&&k0<K-1)v=mag(k0)*(1-fr)+mag(k0+1)*fr}else for(let k=Math.max(1,Math.ceil(kl));k<=Math.min(K-2,Math.floor(kh));k++)v=Math.max(v,mag(k));
    mags[y*W+x]=v;if(v>peak)peak=v}}
  if(peak<=1e-9){this.notice('Capture: the rectangle is silent.',2500);return}
  for(let i=0;i<mags.length;i++)mags[i]/=peak;
  const n=this.captures.length+1,lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'';
  const stamp={id:'capture:'+n+':'+Date.now(),name:`Capture ${n} · ${((f1-f0)/sr).toFixed(2)} s · ${fmt(lo)}–${fmt(hi)} Hz`,category:'Captured',kind:'capture',color:'#67e8f9',width:W,height:H,data:mags,grainData:new Float32Array(W*H).fill(.85),
   ref:peak/((core.N/4)*.125),uPerRow:1/(R-1),natU:(r0+r1)/2/(R-1)};
  const resolved=resolveTimbrePeaks(spec,frames,core,sr,H,r1);
  if(resolved){for(let y=0;y<H;y++)resolved.noiseProf[y]/=peak;Object.defineProperty(stamp,'timbreResolved',{value:{sr,data:resolved},configurable:true})}
  this.captures.unshift(stamp);this.stamp=stamp;this.timbreUseDonor=false;this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.stampPhase='stamping';this.fillStampSelect();this.syncStamp();
  const doCut=!!(c.alt||this.stampCut);
  if(doCut){/* cut it out: gain 0 over the rectangle with matching soft edges as one undoable stroke */
   const mid=(f0+f1)/2,s=this.ensureSession(mid,Math.round((f1-f0)/2+sr*.5));
   if(s){const chans=this.paintChans(c.lane);
    this.stroke={id:-1,tool:'eraser',chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},alt:false,shift:false};
    const cA=(f0-(s.lay.first+core.N/2))/core.HOP,cB=(f1-(s.lay.first+core.N/2))/core.HOP,F=s.fields;
    const soft=clamp(this.stampSoft,0,1),edge=(x,lo,hi)=>clamp(Math.min(x-lo,hi-x)+1,0,1);
    const mask=(cc,r)=>soft>1e-4?this.stampEdge((cc-cA)/Math.max(1,cB-cA),(r-r0)/Math.max(1,r1-r0)):edge(cc,cA,cB)*edge(r,r0,r1);
    this.cells(cA-1,cB+1,r0-1,r1+1,mask,(i,r,ch,base,w)=>{const k=1-w;F.gain[ch][i]=base.gain[ch][r]*k;if(F.add&&base.add)F.add[ch][i]=base.add[ch][r]*k});
    this.endStroke();}
  }
  this.notice(this.tool==='timbre'?`${stamp.name} captured${doCut?' and cut out':''} · paint it along a stroke: its fundamental follows the pointer.`:`${stamp.name} captured${doCut?' and cut out':''} · click to place (Soft ${Math.round(this.stampSoft*100)} % · right-click: clear · Shift: original pitch).`,3500);
 }
 endStroke(){
  const st=this.stroke;
  if(st?.tool==='gradient'&&this.session){
   const lo=Math.min(st.start.frame,st.last.frame),hi=Math.max(st.start.frame,st.last.frame),sr=this.ed.doc.sampleRate;
   if(this.ensureSession(Math.round((lo+hi)/2),Math.round((hi-lo)/2+sr*.5))){this.ensureFields(this.fieldsFor('gradient'));this.gradientFill()}
  }
  if(st?.tool==='line'&&this.session){
   /* the line may reach beyond the window it started in: widen it first (nothing of this stroke is written yet) */
   const lo=Math.min(st.start.frame,st.last.frame),hi=Math.max(st.start.frame,st.last.frame),sr=this.ed.doc.sampleRate;
   if(this.ensureSession(Math.round((lo+hi)/2),Math.round((hi-lo)/2+sr*.5))){this.ensureFields(this.fieldsFor('line'));this.lineDabs()}
  }
  if(st?.tool==='donor'&&this.donorBlendSlot&&st.box.c1>=0)this.blendDonorStroke(st);
  const s=this.session;
  this.stroke=null;
  if(st&&st.tool!=='partial'&&this.pEdit){this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.syncPartials()}
  if(!st||!s||st.box.c1<0){this.flushVis();this.requestDraw();if(this.renderQueued&&!this.workerBusy)this.flushQueuedRender();return}
  const {c0,c1}=st.box,R=P().ROWS,al=this.activeLayer(s),F=al?al.fields:s.fields;
  /* undo entry: the touched columns before and after (whole columns, so later strokes with other row ranges compose exactly) */
  const cols=[...st.base.keys()].sort((a,b)=>a-b),fieldCount=Object.keys(F).length;
  const after=new Map(cols.map(c=>{const o=c*R,v={};for(const n of Object.keys(F))v[n]=F[n].map(f=>f.slice(o,o+R));return [c,v]}));
  const bytes=cols.length*fieldCount*s.C*R*4*2;
  let beforeRev=0,afterRev=0;
  if(al){
   beforeRev=al.rev||1;
   this._layerRevSeq=Math.max(this._layerRevSeq||1,beforeRev)+1;
   afterRev=this._layerRevSeq;
   al.rev=afterRev;al.strokeCount=(al.strokeCount||0)+1;
   const g=this.ensureMaterialGraph(s);
   if(g&&MG())MG().markDirtySpan(g,al.id,c0,c1,{hasTimeWarp:st.tool==='morph'||st.tool==='clone'||st.tool==='smear'||st.tool==='freeze'});
  }
  s.compKey='';s.compFields=null;this._layersHaveContent=true;
  this.undoStack.push({id:++this._strokeIdSeq,kind:'stroke',layerId:al?.id||null,beforeRev,afterRev,cols,before:st.base,after,c0,c1,bytes});this.redoStack=[];s.version++;
  /* Bound open-session undo memory without losing any painted fields: compact oldest snapshots beyond MAX_UNDO_BYTES while keeping >= 6 recent strokes undoable. */
  let uBytes=this.undoBytes(),pruned=0;
  while(this.undoStack.length>6&&uBytes>MAX_UNDO_BYTES){const drop=this.undoStack.shift();uBytes-=drop?.bytes||0;pruned++}
  if(pruned)this.notice(`Many open strokes (${this.activeStrokeCount()}) — oldest undo snapshots trimmed; click Apply Spectral to bake cleanly.`,4200);
  else if(st.clippedEdge)this.notice(`Reached the ${MAX_SEC} s spectral window edge — paint there again to auto-apply and continue seamlessly.`,3600);
  else if(this.activeStrokeCount()===SOFT_APPLY_STROKES)this.notice(`${SOFT_APPLY_STROKES} open spectral strokes — click Apply Spectral anytime to bake into 1 clean audio baseline.`,3800);
  this.flushVis();
  this.ed.setStatus(`Spectral stroke ${this.undoStack.length}${al?' on '+al.name:''} · rendering audio to match visual…`);
  this.scheduleRender();
  this.scheduleAutoSaveDraft();
 }
 writeEntry(entry,which){
  const s=this.session,R=P().ROWS;
  if(entry.kind==='layerOp'){
   const snap=entry[which];
   if(snap&&LAY()){
    s.layers=snap.layers.map(l=>({...l,fields:LAY().cloneFields(l.fields)}));
    s.activeLayerId=snap.activeLayerId||s.layers[0]?.id||null;
    const al=this.activeLayer(s);
    if(al)s.fields=al.fields;
   }
   s.compKey='';s.compFields=null;
   this.refreshLayersDirtyFlag(s);
   this.warp=null;s.liveDirty=null;s.visDirty=null;s.version++;
   this.updateVis(0,s.lay.frames-1,0,R-1);
   return;
  }
  const targetLayer=entry.layerId&&s.layers?.length?s.layers.find(l=>l.id===entry.layerId):this.activeLayer(s);
  const F=targetLayer?targetLayer.fields:s.fields;
  const defs=P().FIELD_DEFAULTS;
  /* a field created after this entry was recorded is still at its default in these columns (the later strokes are undone first) */
  for(const c of entry.cols){
   const v=entry[which].get(c),o=c*R;
   for(const n of Object.keys(v)){
    if(!F[n]){const d=defs[n]||0;F[n]=Array.from({length:s.C},()=>{const f=new Float32Array(s.lay.frames*R);if(d)f.fill(d);return f})}
    for(let ch=0;ch<s.C;ch++)F[n][ch].set(v[n][ch],o);
   }
  }
  if(targetLayer){
   const targetRev=which==='before'?entry.beforeRev:entry.afterRev;
   if(Number.isFinite(targetRev)&&targetRev>0){
    targetLayer.rev=targetRev;
   }else{
    this._layerRevSeq=Math.max(this._layerRevSeq||1,targetLayer.rev||1)+1;
    targetLayer.rev=this._layerRevSeq;
   }
   if(which==='before'&&!entry.cleared)targetLayer.strokeCount=Math.max(0,(targetLayer.strokeCount||0)-1);
   else if(which==='after'&&!entry.cleared)targetLayer.strokeCount=(targetLayer.strokeCount||0)+1;
   const g=this.ensureMaterialGraph(s);
   if(g&&MG()&&Number.isFinite(entry.c0)&&Number.isFinite(entry.c1))MG().markDirtySpan(g,targetLayer.id,entry.c0,entry.c1);
  }
  s.compKey='';s.compFields=null;
  this.refreshLayersDirtyFlag(s);
  this.warp=null;s.liveDirty=null;s.visDirty=null;s.version++;
  if(targetLayer&&(targetLayer.offsetCols||targetLayer.offsetRows))this.updateVis(0,s.lay.frames-1,0,R-1);
  else this.updateVis(entry.c0,entry.c1,0,R-1);
 }
 undo(){
  if(!this.undoStack.length||!this.session)return false;
  const e=this.undoStack.pop();this.writeEntry(e,'before');this.redoStack.push(e);
  if(e===this.pEdit){this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.syncPartials()}
  if(!this.dirty){
   if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
   if(this.pending){this.pending.resolve(false);this.pending=null}
   this.cancelQueuedRenders();
   this.session.preview=null;this.session.asset=null;this.warp=null;this.session.liveDirty=null;this.session.visDirty=null;this.session.renderedVersion=this.session.version;
   this.ed.options.onViewChange?.();this.ed.setStatus(e.kind==='layerOp'?`Undone: ${e.label||'layer action'}.`:'All spectral strokes undone · the original audio shows again (Redo brings them back).');
   this.notifyAudioChanged();
   if(this.ed?.activePortableFxCount?.()>0)this.scheduleAutoSaveDraft();
   else void this.clearAutoSavedDraft();
  }else{
   this.warp=null;this.session.liveDirty=null;
   this.ed.setStatus(e.kind==='layerOp'?`Undone: ${e.label||'layer action'}.`:(e.cleared?'Cleared spectral strokes restored.':'Spectral stroke undone.'));
   if(!this.restoreCachedRender())this.scheduleRender();
   this.scheduleAutoSaveDraft();
  }
  this.sync();return true;
 }
 redo(){
  if(!this.redoStack.length||!this.session)return false;
  const e=this.redoStack.pop();this.writeEntry(e,'after');this.undoStack.push(e);
  if(!this.dirty){
   if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
   if(this.pending){this.pending.resolve(false);this.pending=null}
   this.cancelQueuedRenders();
   this.session.preview=null;this.session.asset=null;this.warp=null;this.session.liveDirty=null;this.session.visDirty=null;this.session.renderedVersion=this.session.version;
   this.ed.options.onViewChange?.();this.ed.setStatus(e.kind==='layerOp'?`Redone: ${e.label||'layer action'}.`:'Spectral clear redone.');this.notifyAudioChanged();
   if(this.ed?.activePortableFxCount?.()>0)this.scheduleAutoSaveDraft();
   else void this.clearAutoSavedDraft();
   this.sync();return true;
  }
  this.warp=null;this.session.liveDirty=null;
  this.ed.setStatus(e.kind==='layerOp'?`Redone: ${e.label||'layer action'}.`:'Spectral stroke redone.');
  if(!this.restoreCachedRender())this.scheduleRender();
  this.scheduleAutoSaveDraft();
  this.sync();return true;
 }
 clear(onlyActive=false){
  const s=this.session;if(!s)return;
  const multi=s.layers&&s.layers.length>1;
  const al=this.activeLayer(s);
  if((onlyActive||multi)&&al?.locked){this.notice(`${al.name} is locked — unlock it in Spectral Layers to clear.`,2800);return}
  if(!this.dirty&&!onlyActive){this.discard('Spectral session closed · the original audio is untouched.');return}
  const core=P(),R=core.ROWS,M=s.lay.frames,F=al?al.fields:s.fields,defs=core.FIELD_DEFAULTS;
  const names=Object.keys(F),cols=[],before=new Map(),after=new Map();
  for(let c=0;c<M;c++){
   const o=c*R;let dirtyCol=false;
   for(const n of names){const d=defs[n]||0;for(let ch=0;ch<s.C;ch++){const a=F[n][ch];for(let r=0;r<R;r++)if(a[o+r]!==d){dirtyCol=true;break}if(dirtyCol)break}if(dirtyCol)break}
   if(!dirtyCol)continue;
   cols.push(c);
   const bv={},av={};
   for(const n of names){
    const d=defs[n]||0;
    bv[n]=F[n].map(f=>f.slice(o,o+R));
    av[n]=Array.from({length:s.C},()=>{const f=new Float32Array(R);if(d)f.fill(d);return f});
    for(let ch=0;ch<s.C;ch++)F[n][ch].fill(d,o,o+R);
   }
   before.set(c,bv);after.set(c,av);
  }
  if(!cols.length){
   if(onlyActive||multi){this.notice(`${al?.name||'Active layer'} is already empty.`,2400);return}
   this.discard('Spectral edits cleared · the original audio is untouched.');return;
  }
  const clearBytes=cols.length*names.length*s.C*R*4*2;
  if(al){al.rev=(al.rev||0)+1;al.strokeCount=0}
  s.compKey='';s.compFields=null;
  this.refreshLayersDirtyFlag(s);
  const stillDirty=this._layersHaveContent;
  this.undoStack.push({id:++this._strokeIdSeq,kind:'stroke',layerId:al?.id||null,cols,before,after,c0:cols[0],c1:cols[cols.length-1],cleared:!stillDirty,bytes:clearBytes});
  this.redoStack=[];this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.warp=null;s.liveDirty=null;s.visDirty=null;this.bypassPreview=false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  s.version++;
  this.updateVis(0,M-1,0,R-1);
  if(stillDirty){
   this.scheduleRender(0);
   this.scheduleAutoSaveDraft();
   this.notice(`Cleared ${al?.name||'active layer'} (other layers remain active) · Ctrl+Z restores it.`,3600);
  }else{
   s.preview=null;s.asset=null;s.renderedVersion=s.version;
   this.ed.options.onViewChange?.();
   this.notifyAudioChanged();
   void this.clearAutoSavedDraft();
   this.notice(multi?`Cleared ${al?.name||'active layer'} · Ctrl+Z brings it back.`:'Spectral strokes cleared · Ctrl+Z / ↶ Undo brings them back.',3800);
  }
  this.sync();
 }
 async apply(){
  if(this.applying)return false;
  const s=this.session,ed=this.ed;if(!s||!this.dirty)return true;
  this.bypassPreview=false;
  if(!sameAudioDoc(s.doc,ed.doc)){this.discard('The audio changed: the open spectral edits were discarded.');return false}
  s.doc=ed.doc;
  let paramDirty=false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0;paramDirty=true}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0;paramDirty=true}
  if(paramDirty){s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++}
  this.applying=true;
  if(this.applyBtn)this.applyBtn.disabled=true;
  try{
   if(this.pending||s.renderedVersion!==s.version){ed.setStatus('Finishing the spectral render…');if(!await this.renderNow())return false}
   if(this.session!==s||!sameAudioDoc(s.doc,ed.doc)||!s.preview)return false;
   s.doc=ed.doc;
   const core=root.__XenWaveCoreW01,doc=ed.doc,F=this.compositeFields(s),defs=P().FIELD_DEFAULTS;
   const untouched=c=>{for(const n of Object.keys(F)){const a=F[n][c],d=defs[n]||0;for(let i=0;i<a.length;i++)if(a[i]!==d)return false}return true};
   const channels=doc.channels.map((orig,c)=>{if(c>=s.C||untouched(c))return orig;const out=orig.slice();out.set(s.preview[c],s.a);return out});
   /* the purple mask stays as it was: it decides what is heard and sent on, painting does not move it */
   const edited=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:s.sr,selection:{...doc.selection}},{label:'spectral paint'});
   /* SPECTRAL-LAYERS-01: archive a sparse column snapshot + pre-bake doc so the user can reopen all layers non-destructively after Apply */
   const layerCount=s.layers?.length||1;
   if(LAY()&&s.layers?.length){
    const packed=LAY().packLayerStack(s,defs,P().ROWS);
    if(packed){
     const archKey=edited.id+':'+edited.revision;
     this._appliedLayerArchives.set(archKey,{packed,preDoc:doc,appliedId:edited.id,appliedRev:edited.revision,layerCount,engine:this.engine,savedAt:Date.now()});
     while(this._appliedLayerArchives.size>8){const firstKey=this._appliedLayerArchives.keys().next().value;this._appliedLayerArchives.delete(firstKey)}
    }
   }
   const preApplyDraft=this.currentDraftIdentity(doc);
   if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
   const strokes=this.activeStrokeCount(),adoptAsset=s.asset,dirtyRange={start:s.a,end:s.b};
   this.session=null;this.undoStack=[];this.redoStack=[];this._layersHaveContent=false;this.warp=null;this.warpImg=null;this.warpPx=null;this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
   this.clearOverlay();
   const layerNote=layerCount>1?`, ${layerCount} layers archived`:' · Reopen Layers available';
   await ed.publish(edited,`Spectral paint applied (${strokes} stroke${strokes>1?'s':''}, ${ENGINES.find(e=>e[0]===this.engine)[1]}${layerNote})`,{preserveChain:true,adoptAsset,dirtyRange});
   if(preApplyDraft)void this.clearAutoSavedDraft(preApplyDraft);
   return true;
  }finally{this.applying=false;this.sync()}
 }
 /* ---------- overlay: live picture, session frame, edit tint, brush ring, stamp ghost ---------- */
 flushVis(){
  const s=this.session;if(!s?.visDirty)return;
  const d=s.visDirty;s.visDirty=null;
  this.updateVis(d.c0,d.c1,d.r0,d.r1);
 }
 updateVis(c0,c1,r0,r1){
  const s=this.session;if(!s)return;const R=P().ROWS,M=s.lay.frames;
  c0=Math.max(0,c0|0);c1=Math.min(M-1,c1|0);r0=Math.max(0,r0|0);r1=Math.min(R-1,r1|0);
  if(c1<c0||r1<r0)return;
  const w=c1-c0+1,h=r1-r0+1;
  let img=this._visScratch;
  if(img&&(img.width!==w||img.height!==h))img=null;
  const layApi=LAY();
  /* Layer Color View: tint each effective spectral layer in its signature palette color so overlapping layers are visually distinguishable */
  if(this.layerColorMode&&layApi&&s.layers?.length){
   const eff=layApi.effectiveLayers(s.layers);
   for(let ch=0;ch<s.C;ch++){
    let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
    const g=v.getContext('2d');
    if(!img)img=this._visScratch=g.createImageData(w,h);
    const px=img.data;px.fill(0);
    for(let li=0;li<eff.length;li++){
     const layer=eff[li],LF=layer.fields;if(!LF)continue;
     const rgb=layApi.hexToRgb(layer.color),alpha=clamp(layer.opacity,0,1);
     const offC=layer.offsetCols|0,offR=layer.offsetRows|0;
     const G=LF.gain?.[ch],D=LF.dy?.[ch],X=LF.dx?.[ch],AD=LF.add?.[ch],LVF=LF.lv?.[ch],PINF=LF.pin?.[ch];
     const BL=LF.blur?.[ch],GT=LF.gate?.[ch],SM=LF.smear?.[ch],DG=LF.dodge?.[ch],PH=LF.phase?.[ch],WD=LF.width?.[ch],FZ=LF.freeze?.[ch];
     const names=Object.keys(LF),FXS=names.filter(n=>n.startsWith('fx:')).map(n=>LF[n][ch]),DNS=names.filter(n=>n.startsWith('dn:')).map(n=>LF[n][ch]);
     const LGS=P().LIFT_SLOTS.map(([,,lgN])=>LF[lgN]?.[ch]).filter(Boolean);
     for(let c=c0;c<=c1;c++){
      const sc=c-offC;if(sc<0||sc>=M)continue;
      const soff=sc*R;
      for(let r=r0;r<=r1;r++){
       const sr2=r-offR;if(sr2<0||sr2>=R)continue;
       const i=soff+sr2;
       let str=0;
       if(G){const gv=G[i]*(LVF?1-LVF[i]:1);if(gv>1.001)str=Math.max(str,Math.min(1,Math.log2(gv)/2.5));else if(gv<.999)str=Math.max(str,1-gv)}
       if(D||X){const mv=Math.min(1,(D?Math.abs(D[i])*R/20:0)+(X?Math.abs(X[i])/8:0));if(mv>.02)str=Math.max(str,mv)}
       if(AD&&AD[i]>1e-4)str=Math.max(str,Math.min(1,.35+AD[i]));
       if(PINF&&PINF[i]>.02)str=Math.max(str,PINF[i]);
       for(const A of LGS)if(A[i]>.02)str=Math.max(str,A[i]);
       for(const A of FXS)if(A[i]>1e-3)str=Math.max(str,A[i]);
       for(const A of DNS)if(A[i]>1e-3)str=Math.max(str,A[i]);
       if(BL&&BL[i])str=Math.max(str,Math.abs(BL[i]));
       if(DG&&DG[i])str=Math.max(str,Math.abs(DG[i]));
       if(SM&&SM[i])str=Math.max(str,SM[i]);
       if(GT&&GT[i])str=Math.max(str,Math.abs(GT[i]));
       if(PH&&PH[i])str=Math.max(str,Math.abs(PH[i]));
       if(WD&&WD[i])str=Math.max(str,Math.abs(WD[i]));
       if(FZ&&FZ[i])str=Math.max(str,FZ[i]);
       if(!(str>1e-3))continue;
       const sa=clamp(str*alpha*.72,0,.86),o=((r1-r)*w+(c-c0))*4;
       const da=px[o+3]/255,outA=sa+da*(1-sa);
       if(outA>1e-5){
        px[o]=(rgb[0]*sa+px[o]*da*(1-sa))/outA;
        px[o+1]=(rgb[1]*sa+px[o+1]*da*(1-sa))/outA;
        px[o+2]=(rgb[2]*sa+px[o+2]*da*(1-sa))/outA;
        px[o+3]=outA*255;
       }
      }
     }
    }
    g.putImageData(img,c0,R-1-r1);
   }
   this.requestDraw();
   return;
  }
  const F=this.compositeFields(s);
  // putImageData copies synchronously. All RGBA bytes are overwritten for each channel.
  const names=Object.keys(F);
  const fxNames=names.filter(n=>n.startsWith('fx:')),dnNames=names.filter(n=>n.startsWith('dn:'));
  for(let ch=0;ch<s.C;ch++){
   let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
   const g=v.getContext('2d');
   if(!img)img=this._visScratch=g.createImageData(w,h);
   const px=img.data,G=F.gain[ch],D=F.dy[ch],X=F.dx[ch];
   const FXS=fxNames.map(n=>F[n][ch]),DNS=dnNames.map(n=>F[n][ch]),AD=F.add?.[ch],BL=F.blur?.[ch],GT=F.gate?.[ch],SM=F.smear?.[ch],DG=F.dodge?.[ch],PH=F.phase?.[ch],WD=F.width?.[ch],FZ=F.freeze?.[ch],LVF=F.lv?.[ch],PINF=F.pin?.[ch];
   const LIFT_COLS=[[103,232,249],[244,114,182],[251,191,36],[52,211,153]];
   const LGS=P().LIFT_SLOTS.map(([,,lgN],si)=>F[lgN]?.[ch]?[F[lgN][ch],LIFT_COLS[si]]:null).filter(Boolean);
   for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
    const i=c*R+r,o=((r1-r)*w+(c-c0))*4,gain=G[i]*(LVF?1-LVF[i]:1),moved=Math.min(1,Math.abs(D[i])*R/20+Math.abs(X[i])/8);
    let lifted=0,lc=LIFT_COLS[0];for(let li=0;li<LGS.length;li++){const lv=LGS[li][0][i];if(lv>lifted){lifted=lv;lc=LGS[li][1]}}
    const pinned=PINF?PINF[i]:0;
    let cr=0,cg=0,cb=0,a=0;
    let fxv=0,dnv=0;for(const A of FXS)if(A[i]>fxv)fxv=A[i];for(const A of DNS)if(A[i]>dnv)dnv=A[i];
    if(lifted>.02){cr=lc[0];cg=lc[1];cb=lc[2];a=Math.min(1,lifted)*.7}/* crossing lift layers: cyan / magenta / amber / emerald */
    else if(pinned>.02){cr=99;cg=102;cb=241;a=Math.min(1,pinned)*.55}/* pinned protection shield: indigo */
    else if(moved>.02){cr=192;cg=132;cb=252;a=moved*.75}
    else if(fxv>1e-3){cr=251;cg=113;cb=60;a=fxv*.7}
    else if(dnv>1e-3){cr=244;cg=114;cb=208;a=dnv*.7}
    else if(AD&&AD[i]>1e-4){cr=255;cg=196;cb=92;a=Math.min(1,.35+AD[i])*.7}
    else if(gain>1.001){const t=Math.min(1,Math.log2(gain)/2.5);cr=255;cg=226;cb=150;a=t*.6}
    else if(gain<.999){cr=244;cg=63;cb=94;a=(1-gain)*.55}
    else if(BL&&BL[i]){cr=125;cg=211;cb=252;a=Math.abs(BL[i])*.6}
    else if(DG&&DG[i]){const p=DG[i]>0;cr=p?254:146;cg=p?240:94;cb=p?138:62;a=Math.abs(DG[i])*.6}
    else if(SM&&SM[i]){cr=244;cg=114;cb=182;a=SM[i]*.6}
    else if(GT&&GT[i]){cr=148;cg=163;cb=184;a=Math.abs(GT[i])*.6}
    else if(PH&&PH[i]){const p=PH[i]>0;cr=p?45:251;cg=p?212:146;cb=p?191:60;a=Math.abs(PH[i])*.6}
    else if(WD&&WD[i]){const p=WD[i]>0;cr=p?74:226;cg=p?222:232;cb=p?128:240;a=Math.abs(WD[i])*.6}
    else if(FZ&&FZ[i]){cr=224;cg=242;cb=254;a=FZ[i]*.7}
    px[o]=cr;px[o+1]=cg;px[o+2]=cb;px[o+3]=a*255;
   }
   g.putImageData(img,c0,R-1-r1);
  }
  this.requestDraw();
 }
 cachedGeo(force=false){
  const canvas=this.targetCanvas(),parent=canvas?.parentElement;
  if(!canvas)return null;
  const now=performance.now(),g0=this._ovGeo;
  if(!force&&g0&&g0.canvas===canvas&&g0.parent===parent&&g0.rect?.width>0&&g0.rect?.height>0&&now-g0.at<15000){
   return g0;
  }
  if(parent)this.watchOverlayGeometry(canvas,parent);
  const c=canvas.getBoundingClientRect();
  if(!(c&&c.width>0&&c.height>0))return null;
  const p=parent?.getBoundingClientRect?.();
  const sl=parent?.scrollLeft||0,st=parent?.scrollTop||0;
  const ovLeft=p?(c.left-p.left+sl):0,ovTop=p?(c.top-p.top+st):0;
  const g={at:now,canvas,parent,cw:canvas.clientWidth,ch:canvas.clientHeight,sl,st,rect:c,ovLeft,ovTop};
  if(parent)this._ovGeo=g;
  return g;
 }
 ensureOverlay(){
  const canvas=this.targetCanvas(),parent=canvas?.parentElement;if(!parent)return null;
  let el=this.overlay;
  if(!el||!el.isConnected||el.parentElement!==parent){
   if(!el)el=this.overlay=$('canvas',{class:'xwe-paint-overlay','aria-hidden':'true','data-xwe-paint-overlay':'true'});
   parent.classList?.add('xwe-playhead-owner');
   parent.append(el);
   this._ovGeo=null;
  }
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height;this._ovGeo=null}
  const g=this.cachedGeo();if(!g)return null;
  const l=g.ovLeft+'px',t=g.ovTop+'px',w=g.rect.width+'px',h=g.rect.height+'px';
  if(el.style.left!==l)el.style.left=l;
  if(el.style.top!==t)el.style.top=t;
  if(el.style.width!==w)el.style.width=w;
  if(el.style.height!==h)el.style.height=h;
  return {el,rect:g.rect,geo:g};
 }
 watchOverlayGeometry(canvas,parent){
  if(this._ovWatch?.canvas===canvas&&this._ovWatch.parent===parent)return;
  this.unwatchOverlayGeometry();
  const inval=()=>{this._ovGeo=null;this._spriteClipKey='';this._mirrorClipKey='';this._laneLockKey='';this._spriteTf='';this._mirrorTf='';this._laneLockTf='';this.cancelPendingHz()},RO=root.ResizeObserver,ro=RO?new RO(inval):null;
  try{ro?.observe(canvas);ro?.observe(parent)}catch{}
  root.addEventListener?.('scroll',inval,{passive:true,capture:true});root.addEventListener?.('resize',inval,{passive:true});
  this._ovWatch={canvas,parent,dispose:()=>{try{ro?.disconnect()}catch{}root.removeEventListener?.('scroll',inval,{capture:true});root.removeEventListener?.('resize',inval)}};
 }
 unwatchOverlayGeometry(){try{this._ovWatch?.dispose()}catch{}this._ovWatch=null;this._ovGeo=null}
 /* ---------- vertical scrollbar of the frequency window (right edge of the Loop-Mask spectrum; top = high) ---------- */
 syncScroll(rect){
  const canvas=this.ed.options.detailCanvas,parent=canvas?.parentElement,f=this.fv(),zoomed=f.hi-f.lo<.999;
  const visible=zoomed&&this.spectral()&&!!this.ed.overlay&&this.ed.activeWorkspace!=='scratch';
  if(!visible){if(this.scroll&&this.scroll.style.display!=='none')this.scroll.style.display='none';this._scrollKey='';return}
  if(!parent)return;
  let bar=this.scroll;
  if(!bar||!bar.isConnected){
   bar=this.scroll=$('div',{class:'xwe-freq-scroll','data-xwe-freq-scroll':'true',role:'scrollbar','aria-orientation':'vertical','aria-label':'Frequency window',title:'Frequency window: drag to move it up or down · click above / below to page · wheel moves it'});
   this.thumb=$('div',{class:'xwe-freq-thumb'});bar.append(this.thumb);parent.classList?.add('xwe-playhead-owner');parent.append(bar);
   bar.addEventListener('pointerdown',e=>this.scrollDown(e));
   bar.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();const v=this.fv(),step=(v.hi-v.lo)*.12*-Math.sign(e.deltaY||e.deltaX);this.setFreqView(v.lo+step,v.hi+step)},{passive:false});
   this._scrollKey='';
  }
  const c=rect||canvas.getBoundingClientRect();
  const sKey=`${Math.round(c.right)}|${Math.round(c.top)}|${Math.round(c.height)}|${parent.scrollLeft}|${parent.scrollTop}|${f.lo.toFixed(4)}|${f.hi.toFixed(4)}`;
  if(this._scrollKey===sKey&&bar.style.display==='block')return;
  this._scrollKey=sKey;
  const p=parent.getBoundingClientRect();
  Object.assign(bar.style,{display:'block',left:(c.right-p.left+parent.scrollLeft-12)+'px',top:(c.top-p.top+parent.scrollTop)+'px',height:c.height+'px'});
  this.thumb.style.top=((1-f.hi)*100)+'%';this.thumb.style.height=Math.max(4,(f.hi-f.lo)*100)+'%';
  bar.setAttribute('aria-valuenow',String(Math.round((1-f.hi)*100)));
 }
 scrollDown(e){
  if(e.button!==0)return;e.preventDefault();e.stopPropagation();
  const bar=this.scroll,r=bar.getBoundingClientRect(),f=this.fv(),span=f.hi-f.lo,y=(e.clientY-r.top)/r.height;
  if(e.target!==this.thumb){/* page towards the click */const top=1-f.hi;if(y<top)this.setFreqView(f.lo+span,f.hi+span);else if(y>top+span)this.setFreqView(f.lo-span,f.hi-span);return}
  const y0=e.clientY,lo0=f.lo,id=e.pointerId;try{bar.setPointerCapture(id)}catch{}
  const move=ev=>{if(ev.pointerId!==id)return;const d=(ev.clientY-y0)/r.height;this.setFreqView(lo0-d,lo0-d+span)};
  const up=ev=>{if(ev.pointerId!==id)return;bar.removeEventListener('pointermove',move);bar.removeEventListener('pointerup',up);bar.removeEventListener('pointercancel',up)};
  bar.addEventListener('pointermove',move);bar.addEventListener('pointerup',up);bar.addEventListener('pointercancel',up);
 }
 get onSpecProgress(){return this._onSpecProgress||(this._onSpecProgress=()=>this.requestDraw())}
 requestDraw(){if(this.frame)return;this.frame=root.requestAnimationFrame?.(()=>{this.frame=0;this.draw()})||0}
 /** true while the shown spectrum does not yet carry the current edits: the live picture stands in for it */
 liveNeeded(){
  const s=this.session;if(!s||this.bypassPreview||!this.dirty&&!this.stroke)return false;
  if(this.stroke||s.renderedVersion!==s.version||!s.asset)return true;
  const doc=this.ed.doc,c=this.targetCanvas(),v=this.activeViewport(),sr=doc.sampleRate;
  const pr=SPEC()?.progress(s.asset,{startSec:v.start/sr,durationSec:(v.end-v.start)/sr},c.width,c.height,chansOf(s.asset).length,this.fv());
  return !pr?.complete;/* until the spectrum of the rendered sound is fully computed */
 }
 /** revision-coupled state of the live morph/paint overlay so callers and tests can separate preview mismatch from sampling races */
 livePreviewState(){
  const s=this.session,w=this.warp;
  const active=this.liveNeeded();
  const synced=!!(s&&w&&w.sessionId===s.id&&w.version===s.version&&w.baseComplete);
  return {
   active,
   sessionId:s?s.id:null,
   version:s?s.version:null,
   renderedVersion:s?s.renderedVersion:null,
   warpSessionId:w?w.sessionId:null,
   warpVersion:w?w.version:null,
   baseVersion:w?w.baseVersion:null,
   baseComplete:!!w?.baseComplete,
   synced
  };
 }
 /** the live picture: the original's level image, warped with the same fields the sound gets (gain / dy / dx), plus painted energy,
     dodge / burn and threshold — coloured with the same table */
 liveImage(W,H){
  const s=this.session,doc=this.ed.doc,api=SPEC(),core=P();if(!api||!s?.baseAsset)return null;
  const v=this.activeViewport(),sr=doc.sampleRate,span=Math.max(1,v.end-v.start),range={startSec:v.start/sr,durationSec:span/sr},chs=chansOf(s.baseAsset),f=this.fv();
  const e=api.levels(s.baseAsset,chs,range,W,H,{freqView:f,onProgress:this.onSpecProgress});if(!e)return null;
  const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise',gainDb=this.ed.lastSpectralGain>0?20*Math.log10(this.ed.lastSpectralGain):0;
  /* Gather real wet spectrogram levels for any painted FX brush slot so the user sees the ACTUAL spectral transformation live while painting! */
  const F=this.compositeFields(s);
  const fieldNames=Object.keys(F);
  const fxEntries=fieldNames.filter(n=>n.startsWith('fx:')).map(n=>{
   const slot=n.slice(3),wa=s.wetAssets?.[slot];
   const we=wa?api.levels(wa,chansOf(wa),range,W,H,{freqView:f,onProgress:this.onSpecProgress}):null;
   return {name:n,slot,we};
  });
  const wetSig=fxEntries.map(x=>x.slot+':'+(x.we?.version||0)).join(',');
  const baseComplete=!!e.complete;
  const baseKey=e.version+'|'+(baseComplete?1:0)+'|'+wetSig+'|'+W+'x'+H+'|'+v.start+'-'+v.end+'|'+f.lo+'-'+f.hi+'|'+prof+'|'+gainDb.toFixed(2);
  const key=s.id+'|'+s.version+'|'+baseKey;
  if(this.warp?.key===key){this.warp.renderedVersion=s.renderedVersion;return this.warp}
  const lutKey=e.key+'|'+e.version+'|'+prof+'|'+gainDb.toFixed(2);
  let lut;
  if(this._warpLut?.key===lutKey)lut=this._warpLut.lut;
  else{lut=api.lutFor(e,prof,gainDb);this._warpLut={key:lutKey,lut}}
  const R=core.ROWS,HOP=core.HOP,lay=s.lay,M=lay.frames,lanes=chs.length,laneH=e.laneH,lv=e.levels;
  const x0=Math.max(0,Math.floor((s.a-v.start)/span*W)),x1=Math.min(W,Math.ceil((s.b-v.start)/span*W));if(x1<=x0)return null;
  const rw=x1-x0,rh=lanes*laneH;
  const freshBuf=!this.warpImg||this.warpImg.width!==rw||this.warpImg.height!==rh;
  if(freshBuf){this.warpImg=new ImageData(rw,rh);this.warpPx=new Uint32Array(this.warpImg.data.buffer)}
  const img=this.warpImg,px=this.warpPx,fw=f.hi-f.lo,invFw=1/Math.max(1e-9,fw),invSpanW=W/span,bg=lut[0];
  /* Incremental dirty-column strip during brush strokes: only recompute columns touched since last frame (<1 ms vs 35 ms full redraw). */
  const canIncr=!freshBuf&&this.warp?.sessionId===s.id&&this.warp?.baseKey===baseKey&&this.warp.x0===x0&&this.warp.x1===x1&&this.warp.H===rh&&!!s.liveDirty;
  let ux0=x0,ux1=x1;
  if(canIncr){
   const d=s.liveDirty,fLo=lay.first+core.N/2+(d.c0-1)*HOP,fHi=lay.first+core.N/2+(d.c1+2)*HOP;
   ux0=Math.max(x0,Math.floor((fLo-v.start)/span*W)-2);
   ux1=Math.min(x1,Math.ceil((fHi-v.start)/span*W)+2);
  }
  s.liveDirty=null;
  // A stroke outside this viewport leaves every visible pixel unchanged.
  if(canIncr&&ux1<=ux0){this.warp.key=key;this.warp.version=s.version;this.warp.renderedVersion=s.renderedVersion;this.warp.baseVersion=e.version;this.warp.baseComplete=baseComplete;return this.warp}
  /* Precompute per-y row mapping & painted-energy density once per (laneH, f.lo, f.hi, sr) — zero per-pixel closures or log/pow recomputes */
  const yKey=`${laneH}|${f.lo}|${f.hi}|${sr}`;
  let yt=this._warpYT;
  if(!yt||yt.key!==yKey){
   const uY=new Float32Array(laneH),r0Y=new Int32Array(laneH),r1Y=new Int32Array(laneH),rfY=new Float32Array(laneH),omrfY=new Float32Array(laneH),densY=new Float32Array(laneH);
   const L=Math.log(core.maxHz(sr)/core.MIN_HZ),binHz=sr/core.N;
   for(let y=0;y<laneH;y++){
    const u=f.lo+fw*(1-(y+.5)/laneH),rowF=clamp(u,0,1)*(R-1),r0=rowF|0,r1=Math.min(R-1,r0+1),rf=rowF-r0;
    uY[y]=u;r0Y[y]=r0;r1Y[y]=r1;rfY[y]=rf;omrfY[y]=1-rf;
    densY[y]=.125*Math.sqrt(Math.min(1,(R-1)*binHz/(core.uToHz(u,sr)*L)));
   }
   yt=this._warpYT={key:yKey,uY,r0Y,r1Y,rfY,omrfY,densY};
  }
  const {uY,r0Y,r1Y,rfY,omrfY,densY}=yt;
  /* Hoist per-lane FX & Donor field references ONCE before the pixel loop (zero per-column Object.keys/filter/map allocations). */
  const dnNames=fieldNames.filter(n=>n.startsWith('dn:'));
  const laneFx=Array.from({length:lanes},(_,ln)=>{const ch=Math.min(ln,s.C-1);return fxEntries.map(fx=>({A:F[fx.name][ch],lv:fx.we?.levels||null}))});
  const laneDn=Array.from({length:lanes},(_,ln)=>{const ch=Math.min(ln,s.C-1);return dnNames.map(n=>F[n][ch])});
  const hasAdd=!!F.add,hasDodge=!!F.dodge,hasGate=!!F.gate,hasFx=fxEntries.length>0,hasDn=dnNames.length>0,hasLv=!!F.lv,hasPin=!!F.pin;
  const liftSlots=core.LIFT_SLOTS.filter(([lxN,lyN,lgN])=>F[lgN]&&F[lxN]&&F[lyN]);
  const laneLift=liftSlots.length?Array.from({length:lanes},(_,ln)=>{
   const ch=Math.min(ln,s.C-1);
   return liftSlots.map(([lx,ly,lg])=>({x:F[lx][ch],y:F[ly][ch],gain:F[lg][ch]}));
  }):null;
  const pow10Lvl=this._pow10Lvl||(this._pow10Lvl=(()=>{const t=new Float32Array(256);for(let i=0;i<256;i++)t[i]=Math.pow(10,i/20);return t})());
  const LOG20=20*Math.LOG10E,LOG40=40*Math.LOG10E;
  for(let x=ux0;x<ux1;x++){
   const fpos=v.start+(x+.5)/W*span,colF=(fpos-(lay.first+core.N/2))/HOP,c0=clamp(Math.floor(colF),0,M-1),c1=Math.min(M-1,c0+1),cf=clamp(colF-c0,0,1),tau=core.taper(lay,clamp(Math.round(colF),0,M-1));
   const a=c0*R,b=c1*R,omcf=1-cf,xOff=x-x0;
   for(let ln=0;ln<lanes;ln++){
    const ch=Math.min(ln,s.C-1),G=F.gain[ch],DY=F.dy[ch],DX=F.dx[ch],AD=hasAdd?F.add[ch]:null,DG=hasDodge?F.dodge[ch]:null,GT=hasGate?F.gate[ch]:null,PF=hasPin?F.pin[ch]:null,FXS=laneFx[ln],DNS=laneDn[ln];
    const lnBase=ln*laneH,lifts=laneLift?.[ln];
    for(let y=0;y<laneH;y++){
     const r0=r0Y[y],r1=r1Y[y],rf=rfY[y],omrf=omrfY[y],a0=a+r0,a1=a+r1,b0=b+r0,b1=b+r1;
     const gVal=(G[a0]*omrf+G[a1]*rf)*omcf+(G[b0]*omrf+G[b1]*rf)*cf;
     let dyVal=(DY[a0]*omrf+DY[a1]*rf)*omcf+(DY[b0]*omrf+DY[b1]*rf)*cf;
     let dxVal=(DX[a0]*omrf+DX[a1]*rf)*omcf+(DX[b0]*omrf+DX[b1]*rf)*cf;
     if(PF&&tau>0){const pv=clamp(((PF[a0]*omrf+PF[a1]*rf)*omcf+(PF[b0]*omrf+PF[b1]*rf)*cf)*tau,0,1);if(pv>0){const keep=1-pv;dyVal*=keep;dxVal*=keep}}
     const lvVal=hasLv?((F.lv[ch][a0]*omrf+F.lv[ch][a1]*rf)*omcf+(F.lv[ch][b0]*omrf+F.lv[ch][b1]*rf)*cf):0;
     const gain=(1+(gVal-1)*tau)*(1-lvVal*tau),us=uY[y]-dyVal*tau,fs=fpos-dxVal*tau*HOP;
     const xs=((fs-v.start)*invSpanW)|0,ys=((1-(us-f.lo)*invFw)*laneH)|0;
     let level=0;
     if(xs>=0&&xs<W&&ys>=0&&ys<laneH){level=lv[(lnBase+ys)*W+xs];if(level&&gain!==1)level=gain<=1e-6?0:clamp(Math.round(level+LOG40*Math.log(gain)),1,255)}
     if(tau>0&&level){
      if(DG){const d=((DG[a0]*omrf+DG[a1]*rf)*omcf+(DG[b0]*omrf+DG[b1]*rf)*cf)*tau;if(d)level=clamp(Math.round(level+24*d*clamp((level-100)/140,0,1)),1,255)}
      if(GT){const g=((GT[a0]*omrf+GT[a1]*rf)*omcf+(GT[b0]*omrf+GT[b1]*rf)*cf)*tau;if(g&&level<220-2*(60-50*Math.abs(g)))level=g>0?(g>=.999?0:clamp(Math.round(level+LOG40*Math.log(1-g)),1,255)):clamp(Math.round(level+LOG40*Math.log(1-3*g)),1,255)}
     }
     if(lifts&&tau>0){/* Space-Lift & Cross-Morph: all active carried layers add as power over the background */
      for(let li=0;li<lifts.length;li++){
       const lift=lifts[li],LG=lift.gain,lgv=((LG[a0]*omrf+LG[a1]*rf)*omcf+(LG[b0]*omrf+LG[b1]*rf)*cf)*tau;
       if(lgv>1e-3){const LX=lift.x,LY=lift.y,lxv=((LX[a0]*omrf+LX[a1]*rf)*omcf+(LX[b0]*omrf+LX[b1]*rf)*cf)*tau,lyv=((LY[a0]*omrf+LY[a1]*rf)*omcf+(LY[b0]*omrf+LY[b1]*rf)*cf)*tau;
        const xs2=((fpos-lxv*HOP-v.start)*invSpanW)|0,ys2=((1-(uY[y]-lyv-f.lo)*invFw)*laneH)|0;
        if(xs2>=0&&xs2<W&&ys2>=0&&ys2<laneH){let l2=lv[(lnBase+ys2)*W+xs2];if(l2){l2=l2+LOG40*Math.log(lgv);if(l2>0){const l2i=l2>=255?255:(l2+.5)|0;level=level?clamp(Math.round(LOG20*Math.log(pow10Lvl[level]+pow10Lvl[l2i])),1,255):clamp(l2i,1,255)}}}}
      }
     }
     if(AD&&tau>0){const ad=((AD[a0]*omrf+AD[a1]*rf)*omcf+(AD[b0]*omrf+AD[b1]*rf)*cf)*tau;if(ad>1e-4){const la=2*(LOG20*Math.log(ad*densY[y])+127.5);if(la>0){const lai=la>=255?255:(la+.5)|0;level=level?clamp(Math.round(LOG20*Math.log(pow10Lvl[level]+pow10Lvl[lai])),1,255):clamp(lai,1,255)}}}
     let fxTint=0;
     if(hasFx&&tau>0){
      const pxIdx=(lnBase+y)*W+x;
      for(let fi=0;fi<FXS.length;fi++){
       const fx=FXS[fi],FA=fx.A,fv=Math.min(1,((FA[a0]*omrf+FA[a1]*rf)*omcf+(FA[b0]*omrf+FA[b1]*rf)*cf)*tau);
       if(fv<=1e-3)continue;
       if(fv>fxTint)fxTint=fv;
       if(fx.lv){const wl=fx.lv[pxIdx];level=clamp(Math.round(level+(wl-level)*fv),0,255)}
      }
     }
     let col=level?lut[level]:bg;
     if(fxTint>1e-3){/* subtle warm highlight marking the painted FX region on top of the live wet spectrum */const t=.28*fxTint,r=col&255,g=col>>8&255,b_=col>>16&255;col=(255<<24|Math.round(b_+(60-b_)*t)<<16|Math.round(g+(113-g)*t)<<8|Math.round(r+(251-r)*t))>>>0}
     if(hasDn&&tau>0){let dv=0;for(let di=0;di<DNS.length;di++){const DA=DNS[di],v_=((DA[a0]*omrf+DA[a1]*rf)*omcf+(DA[b0]*omrf+DA[b1]*rf)*cf);if(v_>dv)dv=v_}dv=Math.min(1,dv*tau);
      if(dv>1e-3){/* Donor brush: a pink glow matching the post-render tint */const t=.5*dv,r=col&255,g=col>>8&255,b_=col>>16&255;col=(255<<24|Math.round(b_+(208-b_)*t)<<16|Math.round(g+(114-g)*t)<<8|Math.round(r+(244-r)*t))>>>0}}
     px[(lnBase+y)*rw+xOff]=col;
    }
   }
  }
  const cv=this.warp?.canvas||document.createElement('canvas');
  if(cv.width!==rw||cv.height!==rh){cv.width=rw;cv.height=rh;cv.getContext('2d').putImageData(img,0,0)}
  else if(canIncr&&ux1>ux0)cv.getContext('2d').putImageData(img,0,0,ux0-x0,0,ux1-ux0,rh);
  else cv.getContext('2d').putImageData(img,0,0);
  this.warp={key,baseKey,canvas:cv,x0,x1,H:rh,sessionId:s.id,version:s.version,renderedVersion:s.renderedVersion,baseVersion:e.version,baseComplete};return this.warp;
 }
 draw(){
  const ed=this.ed,doc=ed.doc,now=performance.now(),show=this.spectral()&&!!ed.overlay&&!!doc&&(this.painting()||this.dirty||!!this.loupe||this.noticeUntil>now);
  if(!show){if(this.overlay&&this.overlay.style.display!=='none')this.overlay.style.display='none';this._edgeMask=0;this.hideCursorLayer();this.syncScroll(null);return}
  const s=this.session,isRendering=this.dirty&&!this.bypassPreview&&this.needsRender();
  const hasStatic=!!(s||this.noticeUntil>now||isRendering||(this.dirty&&this.bypassPreview)||this.capture||(this.extractLasso&&this.extractLasso.points.length>1)||(this.tool==='donorExtract'&&this.painting()&&this.lastExtractShape)||this.stroke?.tool==='gradient'||this.stroke?.tool==='line'||(this.tool==='partial'&&this.painting())||(RHYTHM_TOOLS.has(this.tool)&&this.painting()&&this.rhythm.mode!=='off')||(this.loupe&&this.hover));
  if(!hasStatic){
   if(this.overlay&&this.overlay.style.display!=='none')this.overlay.style.display='none';
   this._edgeMask=0;
   const g=this.cachedGeo();
   this.syncScroll(g?.rect||null);
   this.updateCursorImmediate(g);
   return;
  }
  const o=this.ensureOverlay();if(!o)return;const {el,rect,geo}=o;if(el.style.display!=='block')el.style.display='block';
  const ctx=el.getContext('2d'),W=el.width,H=el.height,k=W/Math.max(1,rect.width),ky=H/Math.max(1,rect.height),view=this.activeViewport(),span=Math.max(1,view.end-view.start),X=f=>(f-view.start)/span*W;
  ctx.clearRect(0,0,W,H);
  this._edgeMask=0;
  const stereo=doc.channels.length===2,laneH=stereo?H/2:H;
  if(s){
   if(sameAudioDoc(s.doc,doc))s.doc=doc;
   const core=P(),x0=X(s.a),x1=X(s.b),live=this.liveNeeded();
   let liveRect=null;
   if(live){const w=this.liveImage(W,H);if(w){ctx.drawImage(w.canvas,w.x0,0,w.x1-w.x0,Math.min(H,w.H));liveRect=w}}
   /* STAMP-PAD-01: in the Scratchpad the purple selection is painted INTO the canvas: the opaque live picture covered it while painting
      and it popped back with every finished render (a flicker on every stroke). Lay the same tint over the live picture. */
   if(liveRect&&this.isScratch()){const sel=doc.selection;if(sel&&sel.end>sel.start){const mv=ed.maskVertical||{top:0,bottom:1},lx0=Math.max(X(sel.start),liveRect.x0),lx1=Math.min(X(sel.end),liveRect.x1);if(lx1>lx0){ctx.save();ctx.fillStyle='rgba(170,104,237,.26)';ctx.fillRect(lx0,mv.top*H,lx1-lx0,Math.max(1,(mv.bottom-mv.top)*H));ctx.restore()}}}
   if(!live&&!this.bypassPreview){/* after the render the spectrum shows the RESULT; the tint only hints where was painted */
    this.flushVis();
    ctx.save();ctx.globalAlpha=.16;ctx.imageSmoothingEnabled=true;const f=this.fv();
    const cx0=X(s.lay.first+core.N/2-core.HOP/2),cw=X(s.lay.first+core.N/2-core.HOP/2+s.lay.frames*core.HOP)-cx0,R=core.ROWS;
    for(let ch=0;ch<s.C;ch++)if(s.vis[ch]){const sy=(1-f.hi)*(R-1),sh=(f.hi-f.lo)*(R-1);ctx.drawImage(s.vis[ch],0,sy,s.lay.frames,Math.max(1,sh),cx0,ch*laneH,cw,laneH)}
    ctx.restore();
   }
   /* Never draw a competing dashed "second mask" over the spectrum (the purple selection mask is the sole mask).
      Only on long files (> 20 s) with active open strokes inside a partial compute window, show a subtle 2 px bottom rail. */
   if(this.dirty&&!this.bypassPreview&&(s.a>0||s.b<doc.frames)){
    const rx0=clamp(x0,0,W),rx1=clamp(x1,0,W);
    if(rx1>rx0){ctx.save();ctx.fillStyle='rgba(103,232,249,.65)';ctx.fillRect(rx0,H-2*ky,rx1-rx0,2*ky);ctx.restore()}
    const hx=this.hover?(this.hover.x-rect.left)*k:null,near=(this.size*2+24)*k;
    const showL=s.a>0&&x0>=0&&x0<=W&&(this.stroke?.clippedEdge||(hx!=null&&Math.abs(hx-x0)<=near));
    const showR=s.b<doc.frames&&x1>=0&&x1<=W&&(this.stroke?.clippedEdge||(hx!=null&&Math.abs(hx-x1)<=near));
    this._edgeMask=(showL?1:0)|(showR?2:0);
    if(showL||showR){
     ctx.save();ctx.strokeStyle='rgba(103,232,249,.42)';ctx.lineWidth=1*k;ctx.setLineDash([4*k,4*k]);
     ctx.beginPath();
     if(showL){ctx.moveTo(x0,0);ctx.lineTo(x0,H)}
     if(showR){ctx.moveTo(x1,0);ctx.lineTo(x1,H)}
     ctx.stroke();ctx.restore();
    }
   }
   /* Keep the purple selection mask / yellow caret / split markers visibly drawn on top of opaque liveImage pixels! */
   if(liveRect&&!this.isScratch()&&typeof ed.drawEditOverlay==='function'){
    ctx.save();ctx.beginPath();ctx.rect(liveRect.x0,0,liveRect.x1-liveRect.x0,H);ctx.clip();
    ed.drawEditOverlay(ctx,{startSec:view.start/doc.sampleRate,durationSec:span/doc.sampleRate},W,H);
    ctx.restore();
   }
   if(live&&!this.stroke&&s.asset&&s.renderedVersion===s.version){
    /* Event-driven handoff: subscribe to the rendered asset's spectrogram progress instead of spinning 60 fps RAF. */
    SPEC()?.levels(s.asset,chansOf(s.asset),{startSec:view.start/doc.sampleRate,durationSec:span/doc.sampleRate},W,H,{freqView:this.fv(),onProgress:this.onSpecProgress});
   }
  }
  this.syncScroll(rect);
  if(this.noticeUntil>now){
   ctx.save();ctx.font=`600 ${11*k}px system-ui`;const tw=ctx.measureText(this.noticeText).width,px=10*k,py=6*k,x=48*k,y=H-(11*k+py*2)-8*k;/* bottom left: the brush works mostly higher up */
   ctx.fillStyle='rgba(2,6,23,.88)';ctx.strokeStyle='rgba(103,232,249,.8)';ctx.lineWidth=1*k;ctx.beginPath();ctx.roundRect?.(x,y,tw+px*2,11*k+py*2,5*k);ctx.fill();ctx.stroke();
   ctx.fillStyle='#e0f7ff';ctx.textBaseline='top';ctx.fillText(this.noticeText,x+px,y+py);ctx.restore();
  }
  if(isRendering){
   const t=(now%1100)/1100;ctx.fillStyle='rgba(103,232,249,.9)';ctx.fillRect(t*W*1.3-W*.3,H-2*ky,W*.3,2*ky);
   ctx.save();ctx.font=`600 ${10*k}px system-ui`;
   const label='Rendering audio…',padX=8*k,padY=4*k,dotR=3*k,tw=ctx.measureText(label).width,bw=tw+padX*2+dotR*2+6*k,bh=12*k+padY*2;
   const bx=Math.max(8*k,W-bw-10*k),by=8*ky;
   ctx.fillStyle='rgba(7,12,24,.90)';ctx.strokeStyle='rgba(34,211,238,.82)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   const pulse=.45+.55*Math.sin(t*TAU);
   ctx.fillStyle=`rgba(34,211,238,${pulse.toFixed(2)})`;ctx.beginPath();ctx.arc(bx+padX+dotR,by+bh/2,dotR,0,TAU);ctx.fill();
   ctx.fillStyle='#cffafe';ctx.textBaseline='middle';ctx.fillText(label,bx+padX+dotR*2+6*k,by+bh/2+.5*k);
   ctx.restore();
   if(!this._progDrawTimer)this._progDrawTimer=root.setTimeout(()=>{this._progDrawTimer=0;if(this.dirty&&!this.bypassPreview&&this.needsRender())this.requestDraw()},66);
  }else if(this.dirty&&this.bypassPreview){
   ctx.save();ctx.font=`600 ${10*k}px system-ui`;
   const label='A/B · Original audio (edits bypassed)',padX=8*k,padY=4*k,tw=ctx.measureText(label).width,bw=tw+padX*2,bh=12*k+padY*2;
   const bx=Math.max(8*k,W-bw-10*k),by=8*ky;
   ctx.fillStyle='rgba(24,16,6,.90)';ctx.strokeStyle='rgba(251,191,36,.85)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   ctx.fillStyle='#fef3c7';ctx.textBaseline='middle';ctx.fillText(label,bx+padX,by+bh/2+.5*k);
   ctx.restore();
  }
  if(this.capture){/* capture rectangle (Stamp / Timbre / DNA Extract Box) */
   const c=this.capture,isDNA=this.tool==='donorExtract'||this.tool==='donor',isCut=!isDNA&&!!(c.alt||this.stampCut),soft=isDNA?clamp(this.extractSoft,0,1):(this.tool==='stamp'?clamp(this.stampSoft,0,1):0);
   ctx.save();
   ctx.strokeStyle=isCut?'rgba(244,63,94,.95)':(isDNA?'rgba(244,114,208,.96)':'rgba(103,232,249,.95)');
   ctx.fillStyle=isCut?'rgba(244,63,94,.12)':(isDNA?'rgba(244,114,208,.12)':'rgba(103,232,249,.1)');
   ctx.lineWidth=1.5*k;ctx.setLineDash([6*k,3*k]);
   const rx=(Math.min(c.x0,c.x1)-rect.left)*k,ry=(Math.min(c.y0,c.y1)-rect.top)*ky,rw=Math.abs(c.x1-c.x0)*k,rh=Math.abs(c.y1-c.y0)*ky;ctx.fillRect(rx,ry,rw,rh);ctx.strokeRect(rx,ry,rw,rh);
   if(soft>.01&&soft<.99&&rw>6*k&&rh>6*ky){const ix=rw*soft*.35,iy=rh*soft*.35;ctx.strokeStyle=isDNA?'rgba(103,232,249,.75)':ctx.strokeStyle;ctx.setLineDash([2*k,3*k]);ctx.globalAlpha=.65;ctx.strokeRect(rx+ix,ry+iy,rw-2*ix,rh-2*iy);ctx.globalAlpha=1}
   ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle=isDNA?'#fbcfe8':'#e0f7ff';ctx.textBaseline='bottom';
   let label=(isCut?'capture + cut out':(isDNA?'extract timbre':'capture'))+(soft>.01?' · soft '+Math.round(soft*100)+' %':'');
   if(isDNA&&doc){
    const core=P(),ga=this.geometry(c.x0,c.y0,c.lane,rect),gb=this.geometry(c.x1,c.y1,c.lane,rect),dur=Math.abs(gb.frame-ga.frame)/doc.sampleRate;
    const fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'';
    label=`extract timbre · ${dur.toFixed(2)}s · ${fmt(core.uToHz(Math.min(ga.u,gb.u),doc.sampleRate))}–${fmt(core.uToHz(Math.max(ga.u,gb.u),doc.sampleRate))} Hz${soft>.01?' · soft '+Math.round(soft*100)+'%':''}`;
   }
   ctx.fillText(label,rx,Math.max(12*ky,ry-3*k));ctx.restore();
  }
  if(this.extractLasso&&this.extractLasso.points.length>1){/* live DNA Extract freehand lasso polygon */
   const pts=this.extractLasso.points,core=P(),sr=doc.sampleRate;
   let minX=Infinity,minY=Infinity,f0=Infinity,f1=-Infinity,u0=1,u1=0;
   ctx.save();
   ctx.beginPath();
   for(let i=0;i<pts.length;i++){
    const px=(pts[i].x-rect.left)*k,py=(pts[i].y-rect.top)*ky;
    if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    if(px<minX)minX=px;if(py<minY)minY=py;
    if(pts[i].frame<f0)f0=pts[i].frame;if(pts[i].frame>f1)f1=pts[i].frame;
    if(pts[i].u<u0)u0=pts[i].u;if(pts[i].u>u1)u1=pts[i].u;
   }
   ctx.closePath();
   ctx.fillStyle='rgba(244,114,208,.15)';ctx.fill();
   ctx.strokeStyle='rgba(2,6,23,.85)';ctx.lineWidth=3.2*k;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
   ctx.strokeStyle='rgba(103,232,249,.95)';ctx.lineWidth=1.6*k;ctx.setLineDash([6*k,3*k]);ctx.stroke();
   /* closing dotted segment from live cursor back to start anchor */
   const p0=pts[0],pN=pts[pts.length-1];
   ctx.setLineDash([2*k,3*k]);ctx.strokeStyle='rgba(244,114,208,.9)';ctx.lineWidth=1.3*k;
   ctx.beginPath();ctx.moveTo((pN.x-rect.left)*k,(pN.y-rect.top)*ky);ctx.lineTo((p0.x-rect.left)*k,(p0.y-rect.top)*ky);ctx.stroke();
   ctx.setLineDash([]);ctx.fillStyle='#67e8f9';ctx.beginPath();ctx.arc((p0.x-rect.left)*k,(p0.y-rect.top)*ky,3.2*k,0,TAU);ctx.fill();
   const dur=(f1-f0)/sr,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'';
   const lbl=`lasso · ${dur.toFixed(2)}s · ${fmt(core.uToHz(u0,sr))}–${fmt(core.uToHz(u1,sr))} Hz${this.extractSoft>.01?' · soft '+Math.round(this.extractSoft*100)+'%':''}`;
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='bottom';
   ctx.fillText(lbl,Math.max(6*k,minX),Math.max(13*ky,minY-4*ky));
   ctx.restore();
  }else if(this.tool==='donorExtract'&&this.painting()&&this.lastExtractShape&&!this.capture){/* subtle confirmation outline of the last extracted region (tracks zoom/scroll) */
   const sh=this.lastExtractShape,f=this.fv(),fw=Math.max(1e-6,f.hi-f.lo),ln=stereo?clamp(sh.lane??0,0,1):0,yOfU=u=>(ln+(1-(u-f.lo)/fw))*laneH;
   ctx.save();
   ctx.fillStyle='rgba(103,232,249,.09)';ctx.strokeStyle='rgba(244,114,208,.82)';ctx.lineWidth=1.4*k;ctx.setLineDash([5*k,3*k]);
   let lx=0,ly=0;
   if(sh.kind==='lasso'&&sh.points?.length>2){
    ctx.beginPath();
    let minX=Infinity,minY=Infinity;
    for(let i=0;i<sh.points.length;i++){
     const px=X(sh.points[i].frame),py=yOfU(sh.points[i].u);
     if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
     if(px<minX)minX=px;if(py<minY)minY=py;
    }
    ctx.closePath();ctx.fill();ctx.stroke();
    lx=minX;ly=minY;
   }else{
    const rx0=X(sh.f0),rx1=X(sh.f1),ry0=yOfU(sh.u1),ry1=yOfU(sh.u0);
    ctx.fillRect(rx0,ry0,rx1-rx0,ry1-ry0);ctx.strokeRect(rx0,ry0,rx1-rx0,ry1-ry0);
    lx=rx0;ly=ry0;
   }
   ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#a5f3fc';ctx.textBaseline='bottom';
   ctx.fillText(`✓ ${sh.name}`,clamp(lx,6*k,W-160*k),Math.max(13*ky,ly-3*ky));
   ctx.restore();
  }
  if(this.stroke?.tool==='gradient'){/* the gradient under construction: its corridor, brightening towards B, clipped truthfully to the active stereo lane */
   const st=this.stroke;let ax=(st.start.x-rect.left)*k,ay=(st.start.y-rect.top)*ky,bx=(st.last.x-rect.left)*k,by=(st.last.y-rect.top)*ky;
   if(st.shift){if(Math.abs(bx-ax)>=Math.abs(by-ay))by=ay;else bx=ax}
   const L=Math.hypot(bx-ax,by-ay);if(L>2){ctx.save();if(stereo){ctx.beginPath();ctx.rect(0,st.lane*laneH,W,laneH);ctx.clip()}ctx.translate(ax,ay);ctx.rotate(Math.atan2(by-ay,bx-ax));const h=this.size*ky,gr=ctx.createLinearGradient(0,0,L,0);
    for(let i=0;i<=10;i++){const t=i/10;gr.addColorStop(t,`rgba(250,204,21,${(.32*this.tipKern(1-(st.alt?1-t:t))).toFixed(3)})`)}
    ctx.fillStyle=gr;ctx.fillRect(0,-h,L,2*h);ctx.strokeStyle='rgba(250,204,21,.9)';ctx.setLineDash([5*k,3*k]);ctx.lineWidth=1.2*k;ctx.strokeRect(0,-h,L,2*h);ctx.setLineDash([]);
    ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';ctx.fillText((st.alt?'falls':'rises')+' · '+(this.gradSelect?.selectedOptions?.[0]?.textContent||this.gradTool),0,-h-3*k);ctx.restore()}
  }
  if(this.stroke?.tool==='line'){/* the line under construction, clipped truthfully to the active stereo lane */
   const st=this.stroke,ax=(st.start.x-rect.left)*k,ay=(st.start.y-rect.top)*ky,bx=(st.last.x-rect.left)*k,by=st.shift?ay:(st.last.y-rect.top)*ky;
   const col=st.alt?'rgba(244,63,94,.95)':'rgba(255,214,130,.95)';
   ctx.save();if(stereo){ctx.beginPath();ctx.rect(0,st.lane*laneH,W,laneH);ctx.clip()}
   ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);
   ctx.strokeStyle='rgba(0,0,0,.8)';ctx.lineWidth=4*k;ctx.stroke();
   ctx.strokeStyle=col;ctx.lineWidth=2*k;ctx.stroke();
   ctx.fillStyle=col;for(const [x,y] of [[ax,ay],[bx,by]]){ctx.beginPath();ctx.arc(x,y,3*k,0,TAU);ctx.fill()}ctx.restore();
  }
  if(this.tool==='partial'&&this.painting()){if(this.hover&&!this._partialDragging)this.syncPartialHover(rect);this.drawTracks(ctx,W,H,k)}
  if(this.tool==='donor'&&this.painting()&&this.session&&this.donors.get(this.donorSlot)?.follow!==false)this.drawVoices(ctx,W,H,k,rect);
  if(RHYTHM_TOOLS.has(this.tool)&&this.painting()&&this.rhythm.mode!=='off')this.drawRhythm(ctx,W,H,k);
  if(this.loupe&&this.hover){/* the region the loupe plays */
   const lp=this.loupe,core=P(),f=this.fv(),g=this.geometry(this.hover.x,this.hover.y,null,rect),sr=doc.sampleRate,laneTop=g.lane*g.laneH*ky,laneBot=(g.lane+1)*g.laneH*ky;
   const uh=u=>clamp((g.lane*g.laneH+(1-(u-f.lo)/(f.hi-f.lo))*g.laneH)*ky,laneTop,laneBot);
   const full=(lp.oct||this.loupeOct)>=LOUPE_OCT_MAX-.05;
   const y0=full?laneTop:uh(core.hzToU(lp.fHi||lp.hz,sr)),y1=full?laneBot:uh(core.hzToU(lp.fLo||lp.hz,sr));
   const x0=X(lp.a),x1=X(lp.b);ctx.save();ctx.fillStyle='rgba(250,204,21,.10)';ctx.strokeStyle='rgba(250,204,21,.85)';ctx.lineWidth=1.2*k;ctx.setLineDash([3*k,3*k]);ctx.fillRect(x0,y0,x1-x0,Math.max(4*ky,y1-y0));ctx.strokeRect(x0,y0,x1-x0,Math.max(4*ky,y1-y0));
   ctx.setLineDash([]);ctx.font=`600 ${9*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';
   const msLbl=this.loupeMs>=1000?(this.loupeMs/1000).toFixed(1)+'s':this.loupeMs+'ms',octLbl=full?'Full':(lp.oct||this.loupeOct).toFixed(1)+' oct';
   ctx.fillText(`listening · ${msLbl} · ${octLbl}`,x0+2*k,Math.max(laneTop+11*k,y0-2*k));ctx.restore();
  }
  this.updateCursorImmediate(geo,!this.stroke);
 }
 usesFastSprite(tool=this.tool){return FAST_SPRITE_TOOLS.has(tool)}
 clearHwCursor(extraCanvas=null){
  const clearEl=el=>{
   const st=el&&el.style;if(!st)return;
   if(typeof st.removeProperty==='function')st.removeProperty('cursor');
   else st.cursor='';
  };
  if(this._hwCursorTarget){clearEl(this._hwCursorTarget);this._hwCursorTarget=null;this._hwCursorKey=''}
  if(extraCanvas&&extraCanvas!==this._hwCursorTarget)clearEl(extraCanvas);
 }
 applyHwCursor(canvas,cssVal,key){
  if(!canvas||!cssVal)return;
  if(this._hwCursorTarget&&this._hwCursorTarget!==canvas)this.clearHwCursor();
  if(this._hwCursorTarget===canvas&&this._hwCursorKey===key)return;
  const st=canvas.style;if(!st)return;
  if(typeof st.setProperty==='function')st.setProperty('cursor',cssVal,'important');
  else st.cursor=cssVal;
  this._hwCursorTarget=canvas;
  this._hwCursorKey=key;
 }
 buildHwCursorCss(info,tool){
  if(!info||info.isLens||!this.spriteEl)return '';
  const cssSize=info.pad*2;
  if(!(cssSize>=8&&cssSize<=124))return '';
  const isStar=tool==='morph'&&info.cm&&info.cm!=='off';
  const cacheKey=`${this._spriteKey}|${isStar?1:0}`;
  if(!this._hwCursorCache)this._hwCursorCache=new Map();
  if(this._hwCursorCache.has(cacheKey))return this._hwCursorCache.get(cacheKey);
  try{
   let cv=this._hwCursorCanvas;
   if(!cv)cv=this._hwCursorCanvas=document.createElement('canvas');
   if(typeof cv.toDataURL!=='function')return '';
   if(cv.width!==cssSize||cv.height!==cssSize){cv.width=cssSize;cv.height=cssSize}
   const ctx=cv.getContext('2d');if(!ctx)return '';
   ctx.clearRect(0,0,cssSize,cssSize);
   ctx.imageSmoothingEnabled=true;
   ctx.drawImage(this.spriteEl,0,0,this.spriteEl.width,this.spriteEl.height,0,0,cssSize,cssSize);
   if(!isStar){
    /* Preserve crisp pinpoint center cross since hardware cursor replaces OS crosshair */
    const c=info.pad;
    ctx.save();
    ctx.beginPath();ctx.moveTo(c-4,c);ctx.lineTo(c+4,c);ctx.moveTo(c,c-4);ctx.lineTo(c,c+4);
    ctx.strokeStyle='rgba(2,6,23,.65)';ctx.lineWidth=2.2;ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1;ctx.stroke();
    ctx.restore();
   }
   const url=cv.toDataURL('image/png');
   if(!url||!url.startsWith('data:image/png'))return '';
   const css=`url("${url}") ${info.pad} ${info.pad}, ${isStar?'none':'crosshair'}`;
   if(this._hwCursorCache.size>=64){const first=this._hwCursorCache.keys().next().value;this._hwCursorCache.delete(first)}
   this._hwCursorCache.set(cacheKey,css);
   return css;
  }catch{return ''}
 }
 cancelPendingHz(){
  if(this._hzFrame){root.cancelAnimationFrame?.(this._hzFrame);this._hzFrame=0}
  this._hzPending=null;this._hzTf='';this._hzCtxKey='';
 }
 flushPendingHz(){
  const p=this._hzPending;this._hzPending=null;
  if(!p||!this.hzBadgeEl)return;
  if(this._hzTxt!==p.txt){this._hzTxt=p.txt;this.hzBadgeEl.textContent=p.txt}
  if(this.hzBadgeEl.style.display!=='block')this.hzBadgeEl.style.display='block';
  if(this._hzTf!==p.tf){this._hzTf=p.tf;this.hzBadgeEl.style.transform=p.tf}
 }
 hideFastSprites(){
  this.clearHwCursor();
  this.cancelPendingHz();
  if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
  this._lensState=null;this._lensDrawnKey='';
  this._spriteTf='';this._mirrorTf='';
  if(this.spriteClip&&this.spriteClip.style.display!=='none')this.spriteClip.style.display='none';
  if(this.mirrorClip&&this.mirrorClip.style.display!=='none')this.mirrorClip.style.display='none';
  if(this.hzBadgeEl&&this.hzBadgeEl.style.display!=='none')this.hzBadgeEl.style.display='none';
 }
 hideCursorOverlay(){
  if(this._curFrame){root.cancelAnimationFrame?.(this._curFrame);this._curFrame=0}
  if(this.cursorOverlay&&this.cursorOverlay.style.display!=='none'){
   this.cursorOverlay.style.display='none';
   try{const c=this.cursorOverlay.getContext('2d');if(c)c.clearRect(0,0,this.cursorOverlay.width,this.cursorOverlay.height)}catch{}
  }
 }
 hideLaneLock(){
  this._laneLockTf='';
  if(this.laneLockEl&&this.laneLockEl.style.display!=='none')this.laneLockEl.style.display='none';
 }
 hideCursorLayer(){
  this.hideFastSprites();
  this.hideCursorOverlay();
  this.hideLaneLock();
 }
 ensureSpriteLayers(parent){
  if(!this.spriteClip){
   this.spriteClip=$('div',{class:'xwe-paint-cursor-clip','aria-hidden':'true','data-xwe-paint-cursor-clip':'true'});
   this.spriteEl=$('canvas',{class:'xwe-paint-cursor-sprite','aria-hidden':'true','data-xwe-paint-cursor-sprite':'true'});
   this.spriteClip.append(this.spriteEl);
  }
  if(!this.spriteClip.isConnected||this.spriteClip.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');
   parent.append(this.spriteClip);
   this._spriteClipKey='';
  }
  if(!this.hzBadgeEl)this.hzBadgeEl=$('div',{class:'xwe-paint-cursor-hz','aria-hidden':'true','data-xwe-paint-cursor-hz':'true'});
  if(!this.hzBadgeEl.isConnected||this.hzBadgeEl.parentElement!==parent)parent.append(this.hzBadgeEl);
 }
 ensureMirrorLayers(parent){
  if(!this.mirrorClip){
   this.mirrorClip=$('div',{class:'xwe-paint-cursor-clip','aria-hidden':'true','data-xwe-paint-mirror-clip':'true'});
   this.mirrorSpriteEl=$('canvas',{class:'xwe-paint-cursor-sprite','aria-hidden':'true','data-xwe-paint-mirror-sprite':'true'});
   this.mirrorClip.append(this.mirrorSpriteEl);
  }
  if(!this.mirrorClip.isConnected||this.mirrorClip.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');
   parent.append(this.mirrorClip);
   this._mirrorClipKey='';
  }
 }
 ensureCursorOverlay(geo){
  const canvas=geo.canvas,parent=geo.parent;if(!parent)return null;
  let el=this.cursorOverlay;
  if(!el||!el.isConnected||el.parentElement!==parent){
   if(!el)el=this.cursorOverlay=$('canvas',{class:'xwe-paint-cursor-overlay','aria-hidden':'true','data-xwe-paint-cursor-overlay':'true'});
   parent.classList?.add('xwe-playhead-owner');
   parent.append(el);
  }
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height}
  const l=geo.ovLeft+'px',t=geo.ovTop+'px',w=geo.rect.width+'px',h=geo.rect.height+'px';
  if(el.style.left!==l)el.style.left=l;
  if(el.style.top!==t)el.style.top=t;
  if(el.style.width!==w)el.style.width=w;
  if(el.style.height!==h)el.style.height=h;
  return el;
 }
 traceChaosStar(ctx,hx,hy,srx,sry){
  const starRay=(ang,tip,neck,bR,bW,sw,base,tcR,tcW)=>{
   const c=Math.cos(ang),s=Math.sin(ang),ucR=neck+(tip-neck)*.08,ucW=sw*1.4;
   const X=(x,y)=>hx+(x*c-y*s)*srx,Y=(x,y)=>hy+(x*s+y*c)*sry;
   ctx.moveTo(X(base,-sw),Y(base,-sw));ctx.lineTo(X(neck,-sw),Y(neck,-sw));
   ctx.quadraticCurveTo(X(ucR,-ucW),Y(ucR,-ucW),X(bR,-bW),Y(bR,-bW));
   ctx.quadraticCurveTo(X(tcR,-tcW),Y(tcR,-tcW),X(tip,0),Y(tip,0));
   ctx.quadraticCurveTo(X(tcR,tcW),Y(tcR,tcW),X(bR,bW),Y(bR,bW));
   ctx.quadraticCurveTo(X(ucR,ucW),Y(ucR,ucW),X(neck,sw),Y(neck,sw));
   ctx.lineTo(X(base,sw),Y(base,sw));ctx.closePath();
  };
  ctx.beginPath();
  for(let i=0;i<4;i++){
   const ca=i*Math.PI/2,da=ca+Math.PI/4;
   starRay(ca,1,.58,.53,.20,.052,.14,.74,.072);
   starRay(da,.81,.47,.425,.158,.044,.13,.60,.055);
  }
  ctx.moveTo(hx,hy-.22*sry);ctx.lineTo(hx+.22*srx,hy);ctx.lineTo(hx,hy+.22*sry);ctx.lineTo(hx-.22*srx,hy);ctx.closePath();
 }
 /* Pure GPU-to-GPU live lens for Morph Chaos Star ('complement' & 'negative'):
    blits only the tiny star-sized patch from the spectrogram (+ live warp overlay when active)
    and applies W3C canvas blend modes ('difference' + 'luminosity') directly on GPU —
    ZERO getImageData() stalls, ZERO shadowBlur, ZERO stacking-context mix-blend-mode breakage. */
 drawChaosStarLens(ctx,hx,hy,srx,sry,cm,lensSrc){
  const srcCanvas=lensSrc?.canvas,rect=lensSrc?.rect;
  if(!srcCanvas||!rect||!(srcCanvas.width>0&&srcCanvas.height>0&&rect.width>0&&rect.height>0))return false;
  const lw=Math.max(4,Math.ceil(srx*2)),lh=Math.max(4,Math.ceil(sry*2));
  let lens=this._starLensCanvas;
  if(!lens)lens=this._starLensCanvas=document.createElement('canvas');
  if(lens.width!==lw||lens.height!==lh){lens.width=lw;lens.height=lh}
  const lctx=lens.getContext('2d');if(!lctx)return false;
  const cw=srcCanvas.width,ch=srcCanvas.height;
  const sk=cw/rect.width,sky=ch/rect.height;
  const dprX=lensSrc.dprX||lensSrc.dpr||1,dprY=lensSrc.dprY||lensSrc.dpr||1;
  const halfCssX=srx/dprX,halfCssY=sry/dprY;
  const sx0=(lensSrc.cx-halfCssX)*sk,sy0=(lensSrc.cy-halfCssY)*sky;
  const sw0=(halfCssX*2)*sk,sh0=(halfCssY*2)*sky;
  if(!(sw0>1e-3&&sh0>1e-3))return false;
  const x0=clamp(sx0,0,cw),y0=clamp(sy0,0,ch);
  const x1=clamp(sx0+sw0,0,cw),y1=clamp(sy0+sh0,0,ch);
  const sw=x1-x0,sh=y1-y0;
  const dx=((x0-sx0)/sw0)*lw,dy=((y0-sy0)/sh0)*lh;
  const dw=(sw/sw0)*lw,dh=(sh/sh0)*lh;
  const liveOv=lensSrc.overlay&&lensSrc.overlay.style?.display==='block'&&lensSrc.overlay.width===cw&&lensSrc.overlay.height===ch?lensSrc.overlay:null;
  if(cm==='complement'){
   const isLinuxDesktop=Boolean(root.__XenDesktop?.isDesktop)&&root.__XenDesktop?.shell!=='chromium'&&/Linux/i.test((root.navigator&&(root.navigator.platform||root.navigator.userAgent))||'');
   if(isLinuxDesktop)return false;
   /* Single-read GPU patch: copy srcCanvas (+ liveOv) ONCE into tiny local _starPatchCanvas,
      so WebKitGTK never reads the large spectrogram canvas twice per frame. */
   let patch=this._starPatchCanvas;
   if(!patch)patch=this._starPatchCanvas=document.createElement('canvas');
   if(patch.width!==lw||patch.height!==lh){patch.width=lw;patch.height=lh}
   const pctx=patch.getContext('2d');if(!pctx)return false;
   pctx.save();
   pctx.globalCompositeOperation='source-over';
   pctx.fillStyle='#050a14';
   pctx.fillRect(0,0,lw,lh);
   if(sw>0&&sh>0&&dw>0&&dh>0){
    pctx.drawImage(srcCanvas,x0,y0,sw,sh,dx,dy,dw,dh);
    if(liveOv)pctx.drawImage(liveOv,x0,y0,sw,sh,dx,dy,dw,dh);
   }
   pctx.restore();
   lctx.save();
   lctx.globalCompositeOperation='source-over';
   lctx.drawImage(patch,0,0);
   lctx.globalCompositeOperation='difference';
   lctx.fillStyle='#ffffff';
   lctx.fillRect(0,0,lw,lh);
   /* Restore exact original spectrogram luminance from tiny local patch: light stays light, dark stays dark */
   lctx.globalCompositeOperation='luminosity';
   lctx.drawImage(patch,0,0);
   lctx.globalCompositeOperation='source-over';
   lctx.restore();
  }else{
   lctx.save();
   lctx.globalCompositeOperation='source-over';
   lctx.fillStyle='#050a14';
   lctx.fillRect(0,0,lw,lh);
   if(sw>0&&sh>0&&dw>0&&dh>0){
    lctx.drawImage(srcCanvas,x0,y0,sw,sh,dx,dy,dw,dh);
    if(liveOv)lctx.drawImage(liveOv,x0,y0,sw,sh,dx,dy,dw,dh);
   }
   /* Exact 180° RGB inversion: true photographic negative */
   lctx.globalCompositeOperation='difference';
   lctx.fillStyle='#ffffff';
   lctx.fillRect(0,0,lw,lh);
   lctx.globalCompositeOperation='source-over';
   lctx.restore();
  }
  ctx.save();
  this.traceChaosStar(ctx,hx,hy,srx,sry);
  ctx.clip();
  ctx.drawImage(lens,hx-srx,hy-sry,srx*2,sry*2);
  ctx.restore();
  return true;
 }
 drawChaosStarTo(ctx,hx,hy,srx,sry,k,cm,prof,lensSrc=null){
  const [pr,pg,pb]=spectralStopRgb(prof,.72),[hr,hg,hb]=spectralStopRgb(prof,.88);
  const [cr,cg,cb]=compRgb(pr,pg,pb);
  const lw=Math.min(1.15*k,Math.max(.75*k,srx*.045));
  ctx.save();
  if(cm==='complement'||cm==='negative'){
   const drewLens=lensSrc?this.drawChaosStarLens(ctx,hx,hy,srx,sry,cm,lensSrc):false;
   if(!drewLens){
    this.traceChaosStar(ctx,hx,hy,srx,sry);
    ctx.fillStyle=cm==='negative'?'rgba(255,255,255,.18)':`rgba(${cr},${cg},${cb},.22)`;
    ctx.fill();
   }
  }else if(cm==='same'){
   this.traceChaosStar(ctx,hx,hy,srx,sry);
   const gRad=ctx.createRadialGradient(hx,hy,0,hx,hy,Math.max(srx,sry));
   gRad.addColorStop(0,`rgba(${hr},${hg},${hb},.20)`);
   gRad.addColorStop(1,`rgba(${pr},${pg},${pb},.30)`);
   ctx.fillStyle=gRad;ctx.fill();
  }
  /* Delicate crisp Chaos Star silhouette (preserves fine barbed rays & center diamond without chunky borders or center dots) */
  this.traceChaosStar(ctx,hx,hy,srx,sry);
  ctx.lineJoin='miter';ctx.miterLimit=6;
  ctx.lineWidth=lw+.65*k;ctx.strokeStyle='rgba(2,6,23,.40)';ctx.stroke();
  ctx.lineWidth=lw;
  ctx.strokeStyle=cm==='complement'?`rgba(${cr},${cg},${cb},.88)`:cm==='same'?`rgba(${hr},${hg},${hb},.90)`:cm==='negative'?'rgba(255,255,255,.72)':'rgba(255,255,255,.90)';
  ctx.stroke();
  ctx.restore();
 }
 renderCursorSprite(tool,k,ky){
  const dpr=Math.min(2,Math.max(1,Math.round((root.devicePixelRatio||k||1)*4)/4));
  const sz=Math.max(4,this.size||16);
  const isTip=TIP_TOOLS.has(tool),air=isTip&&this.flow<1;
  const m=tool==='morph'?this.morphMode:'',ax=tool==='morph'?(this.hover?.shift?'vert':(this.morphAxis||'free')):'';
  const cm=tool==='morph'&&m==='push'&&ax==='free'?(this.morphCursor||'complement'):'';
  const isLens=cm==='complement'||cm==='negative';
  const prof=cm?root.__XenWaveUIW01?.spectralProfile?.()||'turquoise':'';
  const tipKey=isTip?`${this.hardness.toFixed(3)}|${this.profile}|${this.profile==='custom'?this.curve.map(v=>v.toFixed(2)).join(','):''}|${this.roundness.toFixed(3)}|${this.angle}|${air?1:0}`:(this.hardness<.95&&tool!=='spray'?this.hardness.toFixed(3):'1');
  const key=`${tool}|${sz}|${dpr}|${tipKey}|${m}|${ax}|${cm}|${prof}`;
  const pad=Math.ceil(sz+(air?7:4))+4;
  if(this._spriteKey===key&&this._spriteInfo&&this._spriteInfo.pad===pad)return {...this._spriteInfo,rebuilt:false};
  this._spriteKey=key;
  const cssSize=pad*2,bw=Math.max(8,Math.ceil(cssSize*dpr)),bh=bw;
  const el=this.spriteEl;
  if(el.width!==bw||el.height!==bh){el.width=bw;el.height=bh}
  const cssPx=cssSize+'px';
  if(el.style.width!==cssPx)el.style.width=cssPx;
  if(el.style.height!==cssPx)el.style.height=cssPx;
  if(el.style.mixBlendMode!=='')el.style.mixBlendMode='';
  /* For live-lens Chaos Star modes ('complement'/'negative'), cache the outer brush ring on a tiny
     offscreen base canvas so each lens update only copies the ring + blits the tiny star patch. */
  let targetEl=el;
  if(isLens){
   if(!this._spriteBaseEl)this._spriteBaseEl=document.createElement('canvas');
   if(this._spriteBaseEl.width!==bw||this._spriteBaseEl.height!==bh){this._spriteBaseEl.width=bw;this._spriteBaseEl.height=bh}
   targetEl=this._spriteBaseEl;
  }
  const ctx=targetEl.getContext('2d');
  const hx=bw/2,hy=bh/2,r=sz*dpr,ry=r;
  const srx=Math.min(r*.74,Math.max(r*.52,36*dpr)),sry=srx;
  const info={pad,dpr,bw,bh,hx,hy,srx,sry,isLens,cm,prof};
  this._spriteInfo=info;
  if(!ctx)return {...info,rebuilt:true};
  ctx.clearRect(0,0,bw,bh);
  const strokeDual=(lw,col)=>{
   ctx.strokeStyle='rgba(2,6,23,.46)';ctx.lineWidth=lw+.85*dpr;ctx.stroke();
   ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.stroke();
  };
  ctx.save();
  if(isTip){
   ctx.save();ctx.translate(hx,hy);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));
   const gr=ctx.createRadialGradient(0,0,0,0,0,r);
   for(let i=0;i<=16;i++){const d=i/16;gr.addColorStop(d,`rgba(186,230,253,${(.28*this.tipKern(Math.min(.999,d))).toFixed(3)})`)}
   ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();
   ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.restore();
   strokeDual(1.2*dpr,'rgba(255,255,255,.90)');
   if(air){ctx.setLineDash([2*dpr,4*dpr]);ctx.beginPath();ctx.ellipse(hx,hy,r+4*dpr,ry+4*dpr,0,0,TAU);strokeDual(1.15*dpr,'rgba(255,255,255,.85)');ctx.setLineDash([])}
  }else{
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);strokeDual(1.2*dpr,'rgba(255,255,255,.90)');
   if(this.hardness<.95&&tool!=='spray'){ctx.save();ctx.globalAlpha=.45;ctx.setLineDash([3*dpr,3*dpr]);ctx.beginPath();ctx.ellipse(hx,hy,r*Math.max(.05,this.hardness),ry*Math.max(.05,this.hardness),0,0,TAU);strokeDual(1.1*dpr,'rgba(255,255,255,.88)');ctx.restore()}
  }
  if(tool==='morph'){
   const a=r*.5,ay=ry*.5,t=4*dpr,inward=m==='pinch',arrow=(x1,y1,x2,y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
   if(m==='push'&&ax==='free'){
    if(cm&&cm!=='off'&&!isLens){
     this.drawChaosStarTo(ctx,hx,hy,srx,sry,dpr,cm,prof);
    }
   }else{
    ctx.beginPath();
    if(m==='push'){
     if(ax!=='horiz'){arrow(hx,hy,hx,hy-ay);arrow(hx,hy,hx,hy+ay)}
     if(ax!=='vert'){arrow(hx,hy,hx+a,hy);arrow(hx,hy,hx-a,hy)}
    }else if(m==='expand'||m==='pinch'){
     const s1=inward?a:a*.3,s2=inward?a*.3:a,sy1=inward?ay:ay*.3,sy2=inward?ay*.3:ay;
     if(ax==='horiz'){arrow(hx-s1,hy,hx-s2,hy);arrow(hx+s1,hy,hx+s2,hy)}
     else{arrow(hx,hy-sy1,hx,hy-sy2);arrow(hx,hy+sy1,hx,hy+sy2)}
    }else if(m==='radial'){arrow(hx,hy-ay*.15,hx,hy-ay);arrow(hx,hy+ay*.15,hx,hy+ay);ctx.moveTo(hx-a*.5,hy);ctx.lineTo(hx+a*.5,hy)
    }else if(m==='tempo'){arrow(hx+a*.15,hy,hx+a,hy);arrow(hx-a*.15,hy,hx-a,hy);ctx.moveTo(hx,hy-ay*.5);ctx.lineTo(hx,hy+ay*.5)
    }else if(m==='shear'){
     if(ax==='horiz'){arrow(hx-a*.4,hy-ay,hx+a*.4,hy+ay)}
     else{arrow(hx-a,hy+ay*.4,hx+a,hy-ay*.4)}
    }else{ctx.ellipse(hx,hy,a*.45,ay*.45,0,0,Math.PI*1.6)}
    strokeDual(1.2*dpr,'rgba(255,255,255,.90)');
   }
  }
  ctx.restore();
  return {...info,rebuilt:true};
 }
 compositeChaosStarLens(){
  const st=this._lensState;
  if(!st||!this.spriteEl||!this._spriteBaseEl)return;
  const {info,canvas,overlay,cx,cy,rect}=st;
  const ctx=this.spriteEl.getContext('2d');if(!ctx)return;
  ctx.clearRect(0,0,info.bw,info.bh);
  ctx.drawImage(this._spriteBaseEl,0,0);
  this.drawChaosStarTo(ctx,info.hx,info.hy,info.srx,info.sry,info.dpr,info.cm,info.prof,{canvas,overlay,cx,cy,rect,dpr:info.dpr});
 }
 requestLensComposite(){
  if(typeof root.requestAnimationFrame!=='function'){this.compositeChaosStarLens();return}
  if(this._lensFrame)return;
  this._lensFrame=root.requestAnimationFrame(()=>{this._lensFrame=0;this.compositeChaosStarLens()});
 }
 renderMirrorSprite(tool,k,ky){
  const dpr=Math.min(2,Math.max(1,Math.round((root.devicePixelRatio||k||1)*4)/4));
  const sz=Math.max(4,this.size||16),isTip=TIP_TOOLS.has(tool);
  const key=`${isTip?1:0}|${sz}|${dpr}|${isTip?this.roundness.toFixed(3)+'|'+this.angle:''}`;
  const pad=Math.ceil(sz+4)+4;
  if(this._mirrorKey===key&&this._mirrorPad===pad)return pad;
  this._mirrorKey=key;this._mirrorPad=pad;
  const cssSize=pad*2,bw=Math.max(8,Math.ceil(cssSize*dpr));
  const el=this.mirrorSpriteEl;
  if(el.width!==bw||el.height!==bw){el.width=bw;el.height=bw}
  const cssPx=cssSize+'px';
  if(el.style.width!==cssPx)el.style.width=cssPx;
  if(el.style.height!==cssPx)el.style.height=cssPx;
  const ctx=el.getContext('2d');if(!ctx)return pad;
  ctx.clearRect(0,0,bw,bw);
  const hx=bw/2,hy=bw/2,r=sz*dpr,ry=r;
  ctx.save();ctx.globalAlpha=.38;ctx.setLineDash([4*dpr,3*dpr]);ctx.translate(hx,hy);
  if(isTip){ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU)}
  else{ctx.beginPath();ctx.ellipse(0,0,r,ry,0,0,TAU)}
  ctx.restore();
  ctx.save();ctx.globalAlpha=.38;ctx.setLineDash([4*dpr,3*dpr]);ctx.strokeStyle='rgba(255,255,255,.90)';ctx.lineWidth=1.2*dpr;ctx.stroke();ctx.restore();
  return pad;
 }
 updateLaneLockGuide(geo,doc,cx,cy){
  if(!this._spaceHeld||this.laneLock==null){this.hideLaneLock();return}
  const parent=geo.parent,rect=geo.rect,stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  const ln=stereo?clamp(this.laneLock,0,1):0,topY=ln*laneH,botY=topY+laneH;
  if(!this.laneLockEl){
   this.laneLockEl=$('div',{class:'xwe-paint-lane-lock','aria-hidden':'true','data-xwe-paint-lane-lock':'true'});
   this.laneLockBadgeEl=$('span',{class:'xwe-paint-lane-lock-badge'});
   this.laneLockEl.append(this.laneLockBadgeEl);
  }
  if(!this.laneLockEl.isConnected||this.laneLockEl.parentElement!==parent){
   parent.classList?.add('xwe-playhead-owner');parent.append(this.laneLockEl);this._laneLockKey='';
  }
  const lKey=`${geo.ovLeft.toFixed(1)}|${(geo.ovTop+topY).toFixed(1)}|${rect.width.toFixed(1)}|${laneH.toFixed(1)}`;
  if(this._laneLockKey!==lKey){
   this._laneLockKey=lKey;
   this.laneLockEl.style.left=geo.ovLeft+'px';
   this.laneLockEl.style.top=(geo.ovTop+topY)+'px';
   this.laneLockEl.style.width=rect.width+'px';
   this.laneLockEl.style.height=laneH+'px';
  }
  if(this.laneLockEl.style.display!=='block')this.laneLockEl.style.display='block';
  const lbl=stereo?`${ln===0?'L':'R'} LOCK · Space`:'EDGE LOCK · Space';
  if(this._laneLockTxt!==lbl){this._laneLockTxt=lbl;this.laneLockBadgeEl.textContent=lbl}
  const bw=Math.max(88,lbl.length*6.4+14),bh=18;
  const nearTop=Math.abs(cy-topY)<=Math.abs(cy-botY);
  const bx=clamp(cx-bw/2,6,Math.max(6,rect.width-bw-6)),by=nearTop?4:Math.max(4,laneH-bh-4);
  const lt=`translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0)`;
  if(this._laneLockTf!==lt){this._laneLockTf=lt;this.laneLockBadgeEl.style.transform=lt}
 }
 requestCursorDraw(){
  if(typeof root.requestAnimationFrame!=='function'){this.drawCursorOverlay();return}
  if(this._curFrame)return;
  this._curFrame=root.requestAnimationFrame(()=>{this._curFrame=0;this.drawCursorOverlay()});
 }
 drawCursorOverlay(geoHint=null){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas();
  const onResizeEdge=!this.isScratch()&&ed.options.detailCanvas?.dataset?.xweWorkspaceEdge==='true'&&!this.stroke;
  if(!this.hover||!this.painting()||onResizeEdge||!this.spectral()||!ed.overlay||!doc||!canvas){this.hideCursorOverlay();return}
  if(this.usesFastSprite(this.tool)){this.hideCursorOverlay();return}
  const geo=geoHint&&geoHint.canvas===canvas&&geoHint.rect?.width>0?geoHint:this.cachedGeo();
  if(!geo||!geo.parent||!(geo.rect?.width>0&&geo.rect?.height>0)){this.hideCursorOverlay();return}
  const el=this.ensureCursorOverlay(geo);if(!el)return;
  if(el.style.display!=='block')el.style.display='block';
  const ctx=el.getContext('2d');if(!ctx)return;
  const W=el.width,H=el.height,k=W/Math.max(1,geo.rect.width),ky=H/Math.max(1,geo.rect.height);
  ctx.clearRect(0,0,W,H);
  this.drawCursor(ctx,geo.rect,k,ky,W,H,true);
 }
 /* SPAINT-CURSOR-02: synchronous GPU-composited cursor move on pointermove.
    Fast sprite tools (Morph Chaos Star, Brush, Eraser, Dodge, Blur, FX, Donor, ...) move via a single translate3d() —
    ZERO overlay redraws, ZERO getImageData GPU stalls, ZERO shadowBlur, ZERO layout reflows! */
 updateCursorImmediate(geoHint=null,forceLens=false){
  const ed=this.ed,doc=ed.doc,canvas=this.targetCanvas();
  const onResizeEdge=!this.isScratch()&&ed.options.detailCanvas?.dataset?.xweWorkspaceEdge==='true'&&!this.stroke;
  const show=!!(this.hover&&this.painting()&&!onResizeEdge&&this.spectral()&&ed.overlay&&doc&&canvas);
  if(!show){this.hideCursorLayer();return}
  const geo=geoHint&&geoHint.canvas===canvas&&geoHint.rect?.width>0?geoHint:this.cachedGeo();
  if(!geo||!geo.parent||!(geo.rect?.width>0&&geo.rect?.height>0)){this.hideCursorLayer();return}
  const rect=geo.rect,parent=geo.parent,cx=this.hover.x-rect.left,cy=this.hover.y-rect.top;
  const ext=this.toolExtentPx(rect),exW=Math.max(this.size,ext.rx),exH=Math.max(this.size,ext.ry);
  if(cx<-exW||cx>rect.width+exW||cy<-exH||cy>rect.height+exH){this.hideCursorLayer();return}
  this.updateLaneLockGuide(geo,doc,cx,cy);
  const tool=this.tool;
  if(!this.usesFastSprite(tool)){
   this.hideFastSprites();
   if(!this.cursorOverlay||this.cursorOverlay.style.display!=='block'){
    if(this._curFrame){root.cancelAnimationFrame?.(this._curFrame);this._curFrame=0}
    this.drawCursorOverlay(geo);
   }else{
    this.requestCursorDraw();
   }
   return;
  }
  this.hideCursorOverlay();
  this.ensureSpriteLayers(parent);
  const wasHidden=this.spriteClip.style.display!=='block';
  const k=canvas.width/Math.max(1,rect.width),ky=canvas.height/Math.max(1,rect.height);
  const info=this.renderCursorSprite(tool,k,ky),pad=info.pad;
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height;
  const activeLane=this.stroke?this.stroke.lane:this.laneLock;
  const lane=activeLane??(stereo&&cy>=laneH?1:0);
  const relY=cy-lane*laneH;
  // A canvas CSS cursor disappears in the Space overhang area and cannot
  // clip to a locked channel. Use the same clipped sprite as the browser.
  const needsClip=cx<0||cx>=rect.width||cy<0||cy>=rect.height||
   (activeLane!=null&&(relY<pad||relY+pad>laneH));
  const isLinuxDesktop=Boolean(root.__XenDesktop?.isDesktop)&&root.__XenDesktop?.shell!=='chromium'&&/Linux/i.test((root.navigator&&(root.navigator.platform||root.navigator.userAgent))||'');
  const maxHwCursorPx=isLinuxDesktop?48:124;
  const hwCss=Boolean(root.__XenDesktop?.isDesktop)&&!needsClip&&!info.isLens&&pad*2<=maxHwCursorPx?this.buildHwCursorCss(info,tool):'';
  if(hwCss){
   /* Use the desktop's CSS cursor path where possible. Actual latency depends on the compositor. */
   this.applyHwCursor(canvas,hwCss,this._spriteKey);
   if(this.spriteClip.style.display!=='none')this.spriteClip.style.display='none';
   if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
   this._lensState=null;this._lensDrawnKey='';
  }else{
   if(this._hwCursorTarget)this.clearHwCursor();
   const clipTop=geo.ovTop+lane*laneH;
   const cKey=`${geo.ovLeft.toFixed(1)}|${clipTop.toFixed(1)}|${rect.width.toFixed(1)}|${laneH.toFixed(1)}`;
   if(this._spriteClipKey!==cKey){
    this._spriteClipKey=cKey;
    this.spriteClip.style.left=geo.ovLeft+'px';
    this.spriteClip.style.top=clipTop+'px';
    this.spriteClip.style.width=rect.width+'px';
    this.spriteClip.style.height=laneH+'px';
   }
   if(wasHidden)this.spriteClip.style.display='block';
   const sTf=`translate3d(${(cx-pad).toFixed(1)}px,${(relY-pad).toFixed(1)}px,0)`;
   if(this._spriteTf!==sTf){this._spriteTf=sTf;this.spriteEl.style.transform=sTf}
   if(info.isLens){
    const lensKey=`${this._spriteKey}|${Math.round(cx*2)}|${Math.round(cy*2)}`;
    this._lensState={info,canvas,overlay:this.overlay,cx,cy,rect,key:lensKey};
    if(forceLens||wasHidden||info.rebuilt){
     if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
     this._lensDrawnKey=lensKey;
     this.compositeChaosStarLens();
    }else if(this._lensDrawnKey!==lensKey){
     this._lensDrawnKey=lensKey;
     this.requestLensComposite();
    }
   }else{
    if(this._lensFrame){root.cancelAnimationFrame?.(this._lensFrame);this._lensFrame=0}
    this._lensState=null;this._lensDrawnKey='';
   }
  }
  if(stereo&&ed.channel==='all'){
   this.ensureMirrorLayers(parent);
   const mPad=this.renderMirrorSprite(tool,k,ky);
   const mirLane=1-lane,mirTop=geo.ovTop+mirLane*laneH;
   const mKey=`${geo.ovLeft.toFixed(1)}|${mirTop.toFixed(1)}|${rect.width.toFixed(1)}|${laneH.toFixed(1)}`;
   if(this._mirrorClipKey!==mKey){
    this._mirrorClipKey=mKey;
    this.mirrorClip.style.left=geo.ovLeft+'px';
    this.mirrorClip.style.top=mirTop+'px';
    this.mirrorClip.style.width=rect.width+'px';
    this.mirrorClip.style.height=laneH+'px';
   }
   if(this.mirrorClip.style.display!=='block')this.mirrorClip.style.display='block';
   const mTf=`translate3d(${(cx-mPad).toFixed(1)}px,${(relY-mPad).toFixed(1)}px,0)`;
   if(this._mirrorTf!==mTf){this._mirrorTf=mTf;this.mirrorSpriteEl.style.transform=mTf}
  }else if(this.mirrorClip&&this.mirrorClip.style.display!=='none'){
   this.mirrorClip.style.display='none';
   this._mirrorTf='';
  }
  const core=P(),f=this.fv();
  if(core){
   const u=clamp(f.lo+(f.hi-f.lo)*(1-relY/Math.max(1,laneH)),0,1),hz=core.uToHz(u,doc.sampleRate);
   const hzTxt=hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
   const bx=geo.ovLeft+clamp(cx+this.size+4,6,Math.max(6,rect.width-56));
   const by=geo.ovTop+clamp(cy-14,2,Math.max(2,rect.height-16));
   const hzTf=`translate3d(${bx.toFixed(1)}px,${by.toFixed(1)}px,0)`;
   const hzCtxKey=`${tool}|${lane}|${f.lo}|${f.hi}|${this.size}`;
   const needImmediate=this.hzBadgeEl.style.display!=='block'||this._hzCtxKey!==hzCtxKey||typeof root.requestAnimationFrame!=='function';
   this._hzCtxKey=hzCtxKey;
   if(needImmediate){
    if(this._hzFrame){root.cancelAnimationFrame?.(this._hzFrame);this._hzFrame=0}
    this._hzPending={txt:hzTxt,tf:hzTf};
    this.flushPendingHz();
   }else if(this._hzTxt!==hzTxt||this._hzTf!==hzTf){
    this._hzPending={txt:hzTxt,tf:hzTf};
    if(!this._hzFrame){
     this._hzFrame=root.requestAnimationFrame(()=>{this._hzFrame=0;this.flushPendingHz()});
    }
   }
  }
 }
 drawCursor(ctx,rect,k,ky,W,H,skipLaneLock=false){
  const doc=this.ed.doc,hx=(this.hover.x-rect.left)*k,hy=(this.hover.y-rect.top)*ky,r=this.size*k,ry=this.size*ky,tool=this.tool,core=P();
  const activeLane=this.stroke?this.stroke.lane:this.laneLock;
  const g=this.geometry(this.hover.x,this.hover.y,activeLane,rect),R=core.ROWS;
  const ext=this.toolExtentPx(rect),exW=Math.max(r,ext.rx*k),exH=Math.max(ry,ext.ry*ky);
  if(hx<-exW||hx>W+exW||hy<-exH||hy>H+exH)return;
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;
  const laneTop=(g.lane*g.laneH)*ky,lanePixH=g.laneH*ky,yOfU=u=>laneTop+(1-(u-this.fv().lo)/(this.fv().hi-this.fv().lo))*lanePixH;
  const clipToLane=lane=>{if(!g.stereo)return;ctx.beginPath();ctx.rect(0,(lane*g.laneH)*ky,W,lanePixH);ctx.clip()};
  const drawLaneLockGuide=()=>{
   if(skipLaneLock||!this._spaceHeld||this.laneLock==null)return;
   const ln=g.stereo?clamp(this.laneLock,0,1):0,topY=ln*lanePixH,botY=topY+lanePixH;
   const yTopDraw=Math.max(1*ky,topY),yBotDraw=Math.min(H-1*ky,botY);
   ctx.save();
   ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3.4*k;ctx.setLineDash([6*k,4*k]);
   ctx.beginPath();ctx.moveTo(0,yTopDraw);ctx.lineTo(W,yTopDraw);ctx.moveTo(0,yBotDraw);ctx.lineTo(W,yBotDraw);ctx.stroke();
   ctx.strokeStyle='rgba(103,232,249,.95)';ctx.lineWidth=1.8*k;ctx.stroke();ctx.setLineDash([]);
   const lbl=g.stereo?`${ln===0?'L':'R'} LOCK · Space`:'EDGE LOCK · Space';
   ctx.font=`700 ${10*k}px system-ui`;
   const tw=ctx.measureText(lbl).width,bw=tw+12*k,bh=16*k;
   const nearTop=Math.abs(hy-topY)<=Math.abs(hy-botY);
   const bx=clamp(hx-bw/2,6*k,W-bw-6*k),by=nearTop?clamp(topY+4*k,4*k,H-bh-4*k):clamp(botY-bh-4*k,4*k,H-bh-4*k);
   ctx.fillStyle='rgba(8,22,40,.92)';ctx.strokeStyle='rgba(103,232,249,.85)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   ctx.fillStyle='#a5f3fc';ctx.textBaseline='middle';ctx.fillText(lbl,bx+6*k,by+bh/2+.5*k);
   ctx.restore();
  };
  if(tool==='stamp'){
   if(this.stampPhase==='selecting'||!this.stamp){/* capture cross-hair */
    ctx.setLineDash([4*k,3*k]);ctx.strokeStyle=this.stampCut?'rgba(244,63,94,.95)':'rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(hx-12*k,hy);ctx.lineTo(hx+12*k,hy);ctx.moveTo(hx,hy-12*ky);ctx.lineTo(hx,hy+12*ky);ctx.stroke();
    ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle=this.stampCut?'#fecdd3':'#e0f7ff';ctx.textBaseline='bottom';ctx.fillText(this.stampCut?'drag to capture + cut out':'drag to capture (Cut / Alt: + cut out)',clamp(hx+8*k,6*k,W-180*k),clamp(hy-6*k,14*ky,H-4*ky));drawLaneLockGuide();ctx.restore();return;
   }
   /* the stamp's ghost: exactly the transform the sound gets (persistent warp + non-persistent scale/rotate/mirror), clipped truthfully to the active stereo lane */
   const pl=this.stampPlace(g,this.hover.shift),st=this.stamp,x=this.stampXf,img=this.ghostImage(),soft=clamp(this.stampSoft,0,1),cw=pl.cw;
   const kx=core.HOP/g.framesPerPx*k,ksy=pl.uRow/g.uPerPx*ky,cy=yOfU(pl.u);
   const traceStampOutline=()=>{
    ctx.beginPath();
    if(cw.identity){
     ctx.rect(-st.width/2,-st.height/2,st.width,st.height);
    }else{
     for(let i=0;i<cw.outline.length;i++){
      const ox=cw.outline[i][0]*st.width,oy=cw.outline[i][1]*st.height;
      if(i===0)ctx.moveTo(ox,oy);else ctx.lineTo(ox,oy);
     }
     ctx.closePath();
    }
   };
   ctx.save();clipToLane(g.lane);
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);ctx.globalAlpha=this.hover.alt?.55:.8;
   if(img){
    if(cw.identity)ctx.drawImage(img,-st.width/2,-st.height/2);
    else ctx.drawImage(img,cw.minX*st.width,cw.minY*st.height,(cw.maxX-cw.minX)*st.width,(cw.maxY-cw.minY)*st.height);
   }
   ctx.restore();
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);
   traceStampOutline();
   ctx.restore();
   ctx.strokeStyle=this.hover.alt?'rgba(244,63,94,.95)':(cw.identity?'rgba(255,255,255,.85)':'rgba(103,232,249,.92)');ctx.setLineDash([5*k,3*k]);ctx.stroke();
   if(soft>.01&&soft<.99){
    ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);ctx.beginPath();
    if(cw.identity){
     const iw=st.width*(1-soft),ih=st.height*(1-soft);
     ctx.rect(-iw/2,-ih/2,iw,ih);
    }else{
     const lo=soft*.5,hi=1-lo,seg=18,pt={x:0,y:0};
     let first=true;
     const push=(u,v)=>{cw.forward(u,v,pt);const px=pt.x*st.width,py=pt.y*st.height;if(first){ctx.moveTo(px,py);first=false}else ctx.lineTo(px,py)};
     for(let i=0;i<seg;i++)push(lo+(hi-lo)*i/seg,lo);
     for(let i=0;i<seg;i++)push(hi,lo+(hi-lo)*i/seg);
     for(let i=0;i<seg;i++)push(hi-(hi-lo)*i/seg,hi);
     for(let i=0;i<seg;i++)push(lo,hi-(hi-lo)*i/seg);
     ctx.closePath();
    }
    ctx.restore();ctx.globalAlpha=.45;ctx.setLineDash([2*k,3*k]);ctx.stroke();ctx.globalAlpha=1;
   }
   ctx.restore();
   if(doc.channels.length===2&&this.ed.channel==='all'){
    const mirLane=1-g.lane,mirCy=(mirLane*g.laneH+(cy/ky-g.lane*g.laneH))*ky;
    ctx.save();clipToLane(mirLane);ctx.globalAlpha=.38;ctx.setLineDash([4*k,3*k]);
    ctx.save();ctx.translate(hx,mirCy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx,x.sy);traceStampOutline();ctx.restore();
    ctx.strokeStyle=this.hover.alt?'rgba(244,63,94,.85)':'rgba(255,255,255,.85)';ctx.stroke();ctx.restore();
   }
   ctx.setLineDash([]);
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';ctx.fillText((this.hover.alt?'carve · ':'')+st.name+(cw.identity?'':' · warped')+(this.hover.shift?' · original pitch':'')+(soft>.01?' · soft '+Math.round(soft*100)+' %':''),clamp(hx+8*k,6*k,Math.max(6*k,W-150*k)),clamp(cy-6*k,14*ky,H-4*ky));
   drawLaneLockGuide();ctx.restore();return;
  }
  if(tool==='clone'){const sr=doc.sampleRate,v=this.activeViewport(),span=Math.max(1,v.end-v.start),f=this.fv();let off=this.stroke?.off||this.cloneOff;
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,fEff=g.laneLocked&&Number.isFinite(g.frameRaw)?g.frameRaw:g.frame;
   if(!this.stroke)off=this.cloneOffset(g,'hover',!!this.hover.alt);
   ctx.save();clipToLane(g.lane);
   if(this.cloneMode==='clone'&&this.cloneShape==='lasso'){/* CLONE-LASSO-01: the traced shape at the source (dashed) and where it lands (solid) */
    const X=fr=>(fr-v.start)/span*W,path=(pts,df,du)=>{ctx.beginPath();pts.forEach((q,i)=>{const x=X(q.frame+df),y=yOfU(q.u+du);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});ctx.closePath()};
    ctx.font=`600 ${10*k}px system-ui`;ctx.textBaseline='bottom';
    if(this.cloneTrace){ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([3*k,2*k]);path(this.cloneTrace.pts,0,0);ctx.stroke();ctx.setLineDash([])}
    else if(this.cloneLasso){const Lz=this.cloneLasso;ctx.save();ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([4*k,3*k]);path(Lz.pts,0,0);ctx.stroke();ctx.restore();
     if(off){ctx.save();path(Lz.pts,off.frame,off.u);ctx.fillStyle='rgba(103,232,249,.10)';ctx.fill();ctx.stroke();ctx.restore();
      const semi=off.u*Math.log(P().maxHz(sr)/P().MIN_HZ)/Math.log(2)*12;ctx.fillStyle='#f8fafc';ctx.fillText('lasso copy · '+(off.frame>=0?'+':'')+(off.frame/sr).toFixed(2)+' s · '+(semi>=0?'+':'')+semi.toFixed(this.cloneSnap?0:1)+' st · '+this.cloneMix,clamp(hx+8*k,6*k,Math.max(6*k,W-220*k)),clamp(hy-8*k,14*ky,H-4*ky))}}
    else{ctx.fillStyle='#fbcfe8';ctx.fillText('Drag around the structure to copy (lasso)',clamp(hx+8*k,6*k,Math.max(6*k,W-220*k)),clamp(hy-6*k,14*ky,H-4*ky));ctx.beginPath();ctx.arc(hx,hy,3*k,0,TAU);ctx.stroke()}
    ctx.restore();drawLaneLockGuide();ctx.restore();return}
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3*k;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;ctx.stroke();
   if(off){const sx=hx-off.frame/span*W,sy=hy+off.u/(f.hi-f.lo)*lanePixH;ctx.save();ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([4*k,3*k]);ctx.beginPath();ctx.ellipse(sx,sy,r,ry,0,0,TAU);ctx.moveTo(sx-6*k,sy);ctx.lineTo(sx+6*k,sy);ctx.moveTo(sx,sy-6*ky);ctx.lineTo(sx,sy+6*ky);ctx.stroke();ctx.setLineDash([2*k,4*k]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(hx,hy);ctx.stroke();ctx.restore()}
   ctx.restore();
   if(!off){ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='bottom';ctx.fillText('Alt-click: set the source',clamp(hx+8*k,6*k,Math.max(6*k,W-140*k)),clamp(hy-6*k,14*ky,H-4*ky))}
   drawLaneLockGuide();ctx.restore();return}
  if(tool==='partial'){
   const hov=this._partialDragging?null:this._pHover;
   const fmtHz=hz=>hz>=1000?(hz/1000).toFixed(2)+' kHz':hz.toFixed(1)+' Hz';
   const drawBadge=(text,bx,by,accent,border)=>{
    ctx.save();ctx.font=`600 ${10*k}px system-ui`;
    const padX=6*k,padY=3.5*k,tw=ctx.measureText(text).width,bw=tw+padX*2,bh=13*k+padY*2;
    let rx=bx+10*k,ry=by-bh-6*k;
    if(rx+bw>W-6*k)rx=Math.max(6*k,bx-bw-10*k);
    if(ry<4*k)ry=by+10*k;
    ctx.fillStyle='rgba(7,12,24,.90)';ctx.strokeStyle=border;ctx.lineWidth=1*k;
    ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(rx,ry,bw,bh,4*k);else ctx.rect(rx,ry,bw,bh);ctx.fill();ctx.stroke();
    ctx.fillStyle=accent;ctx.textBaseline='middle';ctx.fillText(text,rx+padX,ry+bh/2+.5*k);
    ctx.restore();
   };
   const drawVertArrows=(cx,cy,color)=>{
    const d=9*k,a=3.5*k;
    ctx.save();ctx.strokeStyle=color;ctx.lineWidth=1.5*k;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();
    ctx.moveTo(cx,cy-d-a);ctx.lineTo(cx,cy-d+2*k);ctx.moveTo(cx-a,cy-d);ctx.lineTo(cx,cy-d-a);ctx.lineTo(cx+a,cy-d);
    ctx.moveTo(cx,cy+d+a);ctx.lineTo(cx,cy+d-2*k);ctx.moveTo(cx-a,cy+d);ctx.lineTo(cx,cy+d+a);ctx.lineTo(cx+a,cy+d);
    ctx.stroke();ctx.restore();
   };
   if(this._partialDragging){
    const n=this.pSel.size,sign=this.pCents>0?'+':'';
    const rootHz=this.selectedRootHz(),shiftedRoot=rootHz?rootHz*Math.pow(2,this.pCents/1200):0;
    ctx.strokeStyle='#fde047';ctx.fillStyle='#fde047';ctx.lineWidth=1.8*k;
    ctx.beginPath();ctx.arc(hx,hy,5*k,0,TAU);ctx.stroke();
    drawVertArrows(hx,hy,'#fde047');
    drawBadge(`↕ ${n>1?`${n} partials · `:''}${sign}${Math.round(this.pCents)} ct${shiftedRoot?` · ${fmtHz(shiftedRoot)}`:''}`,hx,hy,'#fef08a','rgba(250,204,21,.85)');
    ctx.restore();return;
   }
   if(hov){
    const snapY=yOfU(hov.u),isGrab=hov.isSel&&!hov.alt&&!hov.shift,isFam=hov.alt;
    const strokeCol=isGrab?'#fde047':(isFam?'#c4b5fd':'#38bdf8');
    const borderCol=isGrab?'rgba(250,204,21,.82)':(isFam?'rgba(167,139,250,.85)':'rgba(56,189,248,.82)');
    const textCol=isGrab?'#fef08a':(isFam?'#e9d5ff':'#bae6fd');
    ctx.strokeStyle=strokeCol;ctx.lineWidth=1.8*k;
    ctx.beginPath();ctx.arc(hx,snapY,5.5*k,0,TAU);ctx.stroke();
    ctx.fillStyle=strokeCol;ctx.beginPath();ctx.arc(hx,snapY,2.2*k,0,TAU);ctx.fill();
    if(isGrab){
     drawVertArrows(hx,snapY,'#fde047');
     const n=this.pSel.size,ct=Math.round(this.pCents);
     drawBadge(`↕ Drag to retune${n>1?` (${n} grabbed)`:''} · ${fmtHz(hov.hz)}${ct?` (${ct>0?'+':''}${ct} ct)`:''}`,hx,snapY,textCol,borderCol);
    }else if(isFam){
     const fn=hov.famIds?.size||1;
     drawBadge(`${hov.shift?'+ Shift+Alt · Add':'Alt-click · Grab'} Harmonic Family (${fn} partial${fn>1?'s':''} · f0 ${fmtHz(hov.famF0)})`,hx,snapY,textCol,borderCol);
    }else{
     const offCt=Math.round((1200*Math.log2(hov.hz/440)%100+150)%100-50);
     drawBadge(`${hov.shift?'+ Shift · Add':'Click · Grab'} partial · ${fmtHz(hov.hz)} (${offCt>0?'+':''}${offCt} ct)`,hx,snapY,textCol,borderCol);
    }
    ctx.restore();return;
   }
   /* Empty space: subtle neutral reticle + helpful contextual hint so the user knows they are NOT locked on a partial yet */
   ctx.strokeStyle='rgba(255,255,255,.45)';ctx.lineWidth=1.1*k;
   ctx.beginPath();ctx.arc(hx,hy,4*k,0,TAU);ctx.stroke();
   if(this.session?.skelPending){
    drawBadge('Analyzing partials…',hx,hy,'#94a3b8','rgba(148,163,184,.45)');
   }else if(this.hover.alt){
    drawBadge('Alt · aim at a partial line for Harmonic Family',hx,hy,'#c4b5fd','rgba(167,139,250,.55)');
   }else if(this.pSel.size){
    drawBadge(`${this.pSel.size} grabbed · aim at gold line to drag (Esc to release)`,hx,hy,'#cbd5e1','rgba(148,163,184,.45)');
   }
   ctx.restore();return;
  }
  if(tool==='donorExtract'){
   const isLasso=this.extractShape==='lasso',hz=core.uToHz(g.u,doc.sampleRate);
   const hzTxt=hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz';
   ctx.strokeStyle='rgba(244,114,208,.95)';ctx.lineWidth=1.4*k;
   ctx.beginPath();ctx.moveTo(hx-10*k,hy);ctx.lineTo(hx-3*k,hy);ctx.moveTo(hx+3*k,hy);ctx.lineTo(hx+10*k,hy);
   ctx.moveTo(hx,hy-10*ky);ctx.lineTo(hx,hy-3*ky);ctx.moveTo(hx,hy+3*ky);ctx.lineTo(hx,hy+10*ky);ctx.stroke();
   ctx.strokeStyle='rgba(103,232,249,.95)';ctx.lineWidth=1.2*k;
   if(isLasso){ctx.setLineDash([2.5*k,2*k]);ctx.beginPath();ctx.ellipse(hx,hy,5.5*k,4.2*ky,-0.35,0,TAU);ctx.stroke();ctx.setLineDash([])}
   else{ctx.strokeRect(hx-4.5*k,hy-4.5*ky,9*k,9*ky)}
   const label=`${isLasso?'Trace lasso to extract timbre':'Drag box to extract timbre'} · ${hzTxt}`;
   ctx.save();ctx.font=`600 ${10*k}px system-ui`;
   const padX=6*k,padY=3*k,tw=ctx.measureText(label).width,bw=tw+padX*2,bh=13*k+padY*2;
   let bx=hx+11*k,by=hy-bh-6*k;if(bx+bw>W-6*k)bx=Math.max(6*k,hx-bw-11*k);if(by<4*k)by=hy+11*k;
   ctx.fillStyle='rgba(7,12,24,.90)';ctx.strokeStyle='rgba(244,114,208,.75)';ctx.lineWidth=1*k;
   ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(bx,by,bw,bh,4*k);else ctx.rect(bx,by,bw,bh);ctx.fill();ctx.stroke();
   ctx.fillStyle='#fbcfe8';ctx.textBaseline='middle';ctx.fillText(label,bx+padX,by+bh/2+.5*k);
   ctx.restore();ctx.restore();return;
  }
  /* Truthful stereo horizon clipping: the brush footprint is strictly clipped to the active lane [laneTop .. laneTop + lanePixH]
     so the circle / crescent always matches the exact edited frequency region pixel-for-pixel. */
  ctx.save();
  clipToLane(g.lane);
  if(TIP_TOOLS.has(tool)){
   /* the tip as it acts: its shape (roundness, angle) and its profile as a fill — bright where it is strong */
   const yRatio=ky/Math.max(1e-6,k);
   ctx.save();ctx.translate(hx,hy);ctx.scale(1,yRatio);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));
   const gr=ctx.createRadialGradient(0,0,0,0,0,r);for(let i=0;i<=16;i++){const d=i/16;gr.addColorStop(d,`rgba(186,230,253,${(.28*this.tipKern(Math.min(.999,d))).toFixed(3)})`)}
   ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.restore();
   ctx.save();ctx.translate(hx,hy);ctx.scale(1,yRatio);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.restore();
   ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3*k;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;ctx.stroke();
   if(this.flow<1){ctx.setLineDash([2*k,4*k]);ctx.beginPath();ctx.ellipse(hx,hy,r+4*k,ry+4*ky,0,0,TAU);ctx.stroke();ctx.setLineDash([])}/* airbrush */
  }else if(tool==='timbre'){
   const src=this.timbreSource();
   if(this.stampPhase==='selecting'||!src){ctx.restore();ctx.setLineDash([4*k,3*k]);ctx.beginPath();ctx.moveTo(hx-12*k,hy);ctx.lineTo(hx+12*k,hy);ctx.moveTo(hx,hy-12*ky);ctx.lineTo(hx,hy+12*ky);ctx.stroke();
    ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#e0f7ff';ctx.textBaseline='bottom';ctx.fillText('drag to capture a timbre (Alt: + cut out)',hx+8*k,clamp(hy-6*k,14*ky,H-4*ky));drawLaneLockGuide();ctx.restore();return}
   /* the source's partials + breath/air halo relative to the pointer (fundamental sits at the pointer) */
   const f=this.fv(),uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,uStart=this.stroke?(g.laneLocked&&Number.isFinite(this.stroke.start.uRaw)?this.stroke.start.uRaw:this.stroke.start.u):uEff,u0=this.hover.shift&&this.stroke?uStart:uEff;
   if(src.breathProf){
    const bp=src.breathProf,bh=bp.length,step=Math.max(1,Math.floor(bh/40));
    ctx.save();ctx.strokeStyle='rgba(103,232,249,.65)';
    for(let idx=0;idx<bh;idx+=step){
     const bv=bp[idx];if(bv<.025)continue;
     const u=u0+(src.refY-idx)*src.uRow;if(u<f.lo||u>f.hi)continue;
     const y=yOfU(u);ctx.globalAlpha=clamp(bv*.9,.08,.48);ctx.lineWidth=Math.max(1.5*k,step*src.uRow/(f.hi-f.lo)*lanePixH);
     ctx.beginPath();ctx.moveTo(hx-r*.92,y);ctx.lineTo(hx+r*.92,y);ctx.stroke();
    }
    ctx.restore();
   }
   ctx.strokeStyle='rgba(249,168,212,.95)';
   for(const [off,v] of src.peaks){const u=u0+off*src.uRow;if(u<f.lo||u>f.hi)continue;const y=yOfU(u);ctx.globalAlpha=.3+.7*v;ctx.lineWidth=(1+1.5*v)*k;ctx.beginPath();ctx.moveTo(hx-r,y);ctx.lineTo(hx+r,y);ctx.stroke()}
   ctx.globalAlpha=.9;ctx.lineWidth=1.3*k;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(hx-r,hy);ctx.lineTo(hx-r,hy-6*ky);ctx.moveTo(hx+r,hy);ctx.lineTo(hx+r,hy-6*ky);ctx.stroke();
  }else{
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);ctx.strokeStyle='rgba(2,6,23,.8)';ctx.lineWidth=3*k;ctx.stroke();ctx.strokeStyle='rgba(255,255,255,.92)';ctx.lineWidth=1.3*k;ctx.stroke();
   if(this.hardness<.95&&!['harmonic','spray','formant'].includes(tool)){ctx.globalAlpha=.45;ctx.setLineDash([3*k,3*k]);ctx.beginPath();ctx.ellipse(hx,hy,r*Math.max(.05,this.hardness),ry*Math.max(.05,this.hardness),0,0,TAU);ctx.stroke()}
  }
  ctx.setLineDash([]);ctx.globalAlpha=.9;
  if(tool==='harmonic'){/* where the overtones land */
   const uEff=g.laneLocked&&Number.isFinite(g.uRaw)?g.uRaw:g.u,f0=core.uToHz(uEff,doc.sampleRate),ratio=1-.8*this.rolloff;
   if(Number.isFinite(f0)&&f0>1){
    for(let h=1;h<=Math.round(this.partials);h++){const u=core.hzToU(f0*h,doc.sampleRate);if(u<this.fv().lo)continue;if(u>this.fv().hi)break;const y=yOfU(u);ctx.globalAlpha=.35+.6*Math.pow(ratio,h-1);ctx.beginPath();ctx.moveTo(hx-r*.8,y);ctx.lineTo(hx+r*.8,y);ctx.stroke()}
   }
   ctx.globalAlpha=.9;
  }
  if(tool==='formant'){/* the vowel's formants as bands across the brush */
   ctx.strokeStyle='rgba(249,168,212,.95)';for(const [hz,lv] of VOWELS[this.vowel]){const u=core.hzToU(hz,doc.sampleRate);if(u<this.fv().lo||u>this.fv().hi)continue;const y=yOfU(u);ctx.lineWidth=(1+2*lv)*k;ctx.beginPath();ctx.moveTo(hx-r,y);ctx.lineTo(hx+r,y);ctx.stroke()}
   ctx.lineWidth=1.3*k;ctx.strokeStyle='rgba(255,255,255,.9)';
  }
  if(tool==='morph'){
   const a=r*.5,ay=ry*.5,t=4*k,m=this.morphMode,inward=m==='pinch',ax=this.hover.shift?'vert':(this.morphAxis||'free'),arrow=(x1,y1,x2,y2)=>{ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);const ang=Math.atan2(y2-y1,x2-x1);ctx.lineTo(x2-t*Math.cos(ang-.5),y2-t*Math.sin(ang-.5));ctx.moveTo(x2,y2);ctx.lineTo(x2-t*Math.cos(ang+.5),y2-t*Math.sin(ang+.5))};
   if(m==='push'&&ax==='free'){
    const cm=this.morphCursor||'complement';
    if(cm!=='off'){
     const srx=Math.min(r*.74,Math.max(r*.52,36*k)),sry=srx*(ry/Math.max(1e-6,r));
     const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise';
     this.drawChaosStarTo(ctx,hx,hy,srx,sry,k,cm,prof,{canvas:this.targetCanvas(),overlay:this.overlay,cx:this.hover.x-rect.left,cy:this.hover.y-rect.top,rect,dprX:k,dprY:ky});
    }
   }else{
    ctx.beginPath();
    if(m==='push'){
     if(ax!=='horiz'){arrow(hx,hy,hx,hy-ay);arrow(hx,hy,hx,hy+ay)}
     if(ax!=='vert'){arrow(hx,hy,hx+a,hy);arrow(hx,hy,hx-a,hy)}
    }else if(m==='expand'||m==='pinch'){
     const s1=inward?a:a*.3,s2=inward?a*.3:a,sy1=inward?ay:ay*.3,sy2=inward?ay*.3:ay;
     if(ax==='horiz'){arrow(hx-s1,hy,hx-s2,hy);arrow(hx+s1,hy,hx+s2,hy)}
     else{arrow(hx,hy-sy1,hx,hy-sy2);arrow(hx,hy+sy1,hx,hy+sy2)}
    }else if(m==='radial'){arrow(hx,hy-ay*.15,hx,hy-ay);arrow(hx,hy+ay*.15,hx,hy+ay);ctx.moveTo(hx-a*.5,hy);ctx.lineTo(hx+a*.5,hy)
    }else if(m==='tempo'){arrow(hx+a*.15,hy,hx+a,hy);arrow(hx-a*.15,hy,hx-a,hy);ctx.moveTo(hx,hy-ay*.5);ctx.lineTo(hx,hy+ay*.5)
    }else if(m==='shear'){
     if(ax==='horiz'){arrow(hx-a*.4,hy-ay,hx+a*.4,hy+ay)}
     else{arrow(hx-a,hy+ay*.4,hx+a,hy-ay*.4)}
    }else{ctx.ellipse(hx,hy,a*.45,ay*.45,0,0,Math.PI*1.6)}
    ctx.stroke();
   }
  }
  ctx.restore();/* end active-lane clip */
  if(doc.channels.length===2&&this.ed.channel==='all'&&tool!=='partial'&&tool!=='timbre'){
   const mirLane=1-g.lane,mirY=(mirLane*g.laneH+(hy/ky-g.lane*g.laneH))*ky;
   ctx.save();clipToLane(mirLane);ctx.globalAlpha=.38;ctx.setLineDash([4*k,3*k]);ctx.translate(hx,mirY);
   if(TIP_TOOLS.has(tool)){ctx.scale(1,ky/Math.max(1e-6,k));ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU)}
   else{ctx.beginPath();ctx.ellipse(0,0,r,ry,0,0,TAU)}
   ctx.stroke();ctx.restore();
  }
  drawLaneLockGuide();
  const hz=core.uToHz(g.u,doc.sampleRate);
  ctx.globalAlpha=1;ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';
  ctx.fillText(hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz',clamp(hx+r+4*k,6*k,Math.max(6*k,W-56*k)),clamp(hy-2*k,14*ky,H-4*ky));
  ctx.restore();
 }
 /* ---------- SPECTRAL-LAYERS-01: Non-Destructive Multi-Layer Stack Controller & Dock UI ---------- */
 ensureSessionLayers(s){
  if(!s)return;
  const layApi=LAY();if(!layApi)return;
  if(!Array.isArray(s.layers)||!s.layers.length){
   const first=layApi.createLayer({id:'ly_'+(++this._layerSeq),name:'Layer 1',colorIndex:0,frames:s.lay.frames,C:s.C,fields:s.fields});
   s.layers=[first];
   s.activeLayerId=first.id;
  }
  const al=this.activeLayer(s)||s.layers[s.layers.length-1];
  if(al){s.activeLayerId=al.id;s.fields=al.fields}
 }
 activeLayer(s=this.session){
  if(!s?.layers?.length)return null;
  return s.layers.find(l=>l.id===s.activeLayerId)||s.layers[s.layers.length-1]||null;
 }
 allSessionFieldNames(s=this.session){
  if(!s)return [];
  if(!s.layers?.length)return Object.keys(s.fields||{});
  const set=new Set();
  for(const l of s.layers)if(l?.fields)for(const k of Object.keys(l.fields))set.add(k);
  return [...set];
 }
 compositeFields(s=this.session){
  if(!s)return null;
  const layApi=LAY();
  if(!layApi||!s.layers?.length)return s.fields;
  const sig=layApi.layersSignature(s.layers);
  if(s.compFields&&s.compKey===sig)return s.compFields;
  s.compFields=layApi.compositeLayers(s.layers,s.lay.frames,s.C,P().FIELD_DEFAULTS,{rows:P().ROWS});
  s.compKey=sig;
  return s.compFields;
 }
 refreshLayersDirtyFlag(s=this.session){
  if(!s){this._layersHaveContent=false;return false}
  const layApi=LAY();
  if(!layApi||!s.layers?.length){this._layersHaveContent=false;return false}
  const defs=P().FIELD_DEFAULTS;
  let any=false;
  for(const l of s.layers){if(layApi.isLayerDirty(l,defs)){any=true;break}}
  this._layersHaveContent=any;
  return any;
 }
 snapshotLayerStack(s){
  const layApi=LAY();
  if(!s?.layers?.length||!layApi)return null;
  return {
   activeLayerId:s.activeLayerId,
   layers:s.layers.map(l=>({...l,fields:layApi.cloneFields(l.fields)})),
  };
 }
 pushLayerOpUndo(s,label,beforeSnap){
  const afterSnap=this.snapshotLayerStack(s);
  if(!beforeSnap||!afterSnap)return;
  const R=P().ROWS,M=s.lay.frames;
  let fieldCount=0;
  for(const l of afterSnap.layers)fieldCount+=Object.keys(l.fields||{}).length;
  const bytes=Math.max(4096,fieldCount*M*R*s.C*4);
  this.undoStack.push({id:++this._strokeIdSeq,kind:'layerOp',label,before:beforeSnap,after:afterSnap,c0:0,c1:M-1,bytes});
  this.redoStack=[];
  let uBytes=this.undoBytes();
  while(this.undoStack.length>6&&uBytes>MAX_UNDO_BYTES){const drop=this.undoStack.shift();uBytes-=drop?.bytes||0}
 }
 invalidateLayerComposite(s,{immediate=true,status=''}={}){
  if(!s)return;
  s.compKey='';s.compFields=null;
  this.warp=null;s.liveDirty=null;s.visDirty=null;
  s.version++;
  this.refreshLayersDirtyFlag(s);
  this.updateVis(0,s.lay.frames-1,0,P().ROWS-1);
  if(status)this.ed.setStatus(status);
  if(this.dirty){
   if(immediate){
    if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
    if(!this.restoreCachedRender())this.scheduleRender(0);
   }else{
    if(this._layerOpacityTimer)root.clearTimeout(this._layerOpacityTimer);
    this._layerOpacityTimer=root.setTimeout(()=>{this._layerOpacityTimer=0;if(this.session===s&&this.dirty&&!this.restoreCachedRender())this.scheduleRender(0)},90);
   }
  }else{
   if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
   if(this.pending){this.pending.resolve(false);this.pending=null}
   this.cancelQueuedRenders();
   s.preview=null;s.asset=null;s.renderedVersion=s.version;
   this.ed.options.onViewChange?.();
   this.notifyAudioChanged();
  }
  if(this.dirty)this.scheduleAutoSaveDraft();
  else void this.clearAutoSavedDraft();
  if(immediate)this.sync();
 }
 appliedArchiveForCurrentDoc(){
  const doc=this.ed?.doc;if(!doc||!this._appliedLayerArchives?.size)return null;
  return this._appliedLayerArchives.get(doc.id+':'+doc.revision)||null;
 }
 async reopenAppliedLayers(){
  const arch=this.appliedArchiveForCurrentDoc();
  if(!arch||!LAY())return false;
  if(this.session){this.notice('Close or apply the current spectral session before reopening archived layers.',2800);return false}
  const ed=this.ed,core=P(),waveCore=root.__XenWaveCoreW01;
  const unpacked=LAY().unpackLayerStack(arch.packed,core.FIELD_DEFAULTS);
  if(!unpacked||!unpacked.layers.length)return false;
  const prevDoc=(waveCore?.undo&&ed.doc?.history?.past?.length)?waveCore.undo(ed.doc):arch.preDoc;
  const targetDoc=(prevDoc&&prevDoc!==ed.doc&&prevDoc.frames>=unpacked.b)?prevDoc:arch.preDoc;
  if(!targetDoc)return false;
  await ed.publish(targetDoc,`Reopened ${unpacked.layers.length} non-destructive spectral layer${unpacked.layers.length===1?'':'s'}`,{preserveChain:true});
  const doc=ed.doc;
  const lay=core.layout(unpacked.a,unpacked.b),C=Math.min(unpacked.C,doc.channels.length);
  const e0=Math.max(0,unpacked.a-core.N),e1=Math.min(doc.frames,unpacked.b+core.N);
  const baseAsset=this.isScratch()?(ed.scratchPeakAsset?.asset||{channelCount:C,leftSamples:doc.channels[0],rightSamples:doc.channels[1],monoSamples:doc.channels[0],sampleRate:doc.sampleRate}):(ed.source?.sourceAsset||ed.committedAsset||null);
  const al=unpacked.layers.find(l=>l.id===unpacked.activeLayerId)||unpacked.layers[unpacked.layers.length-1];
  this.session={
   id:++this.job,doc,sr:doc.sampleRate,a:unpacked.a,b:unpacked.b,lay,C,
   fields:al.fields,layers:unpacked.layers,activeLayerId:al.id,
   compKey:'',compFields:null,baseAsset,
   excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},
   donorAnchor:unpacked.donorAnchor||{},
   preview:null,work:null,asset:null,vis:[],visDirty:null,version:1,renderedVersion:-1,renderCache:new Map()
  };
  this.undoStack=[];this.redoStack=[];this.bypassPreview=false;
  this.refreshLayersDirtyFlag(this.session);
  this.layersOpen=true;
  this.savePrefs();
  this.initRunner(this.session);
  this.updateVis(0,lay.frames-1,0,core.ROWS-1);
  this.scheduleRender(0);
  this.notice(`Restored ${unpacked.layers.length} non-destructive Spectral Layer${unpacked.layers.length===1?'':'s'} — edit any layer live and Apply again when ready.`,3800);
  this.sync();
  return true;
 }
 toggleLayersDock(force){
  this.layersOpen=typeof force==='boolean'?force:!this.layersOpen;
  this.savePrefs();
  this.sync();
 }
 addLayer(){
  if(!this.session){
   const v=this.activeViewport();
   if(!this.ensureSession(Math.round((v.start+v.end)/2)))return null;
  }
  const s=this.session,layApi=LAY();if(!s||!layApi)return null;
  this.ensureSessionLayers(s);
  const before=this.snapshotLayerStack(s);
  const nextNum=s.layers.length+1;
  const layer=layApi.createLayer({
   id:'ly_'+(++this._layerSeq),
   name:`Layer ${nextNum}`,
   colorIndex:s.layers.length,
   frames:s.lay.frames,
   C:s.C,
  });
  const activeIdx=s.layers.findIndex(l=>l.id===s.activeLayerId);
  const insertAt=activeIdx>=0?activeIdx+1:s.layers.length;
  s.layers.splice(insertAt,0,layer);
  s.activeLayerId=layer.id;
  s.fields=layer.fields;
  this.pushLayerOpUndo(s,`Add ${layer.name}`,before);
  this.layersOpen=true;
  this.ed.setStatus(`Added ${layer.name} · new strokes paint onto ${layer.name}.`);
  this.sync();
  this.scheduleAutoSaveDraft();
  return layer;
 }
 selectLayer(id){
  const s=this.session;if(!s?.layers?.length)return;
  const target=s.layers.find(l=>l.id===id);if(!target)return;
  s.activeLayerId=target.id;
  s.fields=target.fields;
  this.ed.setStatus(`Active spectral layer: ${target.name}${target.locked?' (locked)':''}${!target.visible?' (hidden)':''}`);
  this.sync();
 }
 toggleLayerVisible(id){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const before=this.snapshotLayerStack(s);
  layer.visible=!layer.visible;
  this.pushLayerOpUndo(s,`${layer.visible?'Show':'Mute'} ${layer.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} ${layer.visible?'unmuted':'muted'}.`});
 }
 toggleLayerSolo(id){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const before=this.snapshotLayerStack(s);
  layer.solo=!layer.solo;
  this.pushLayerOpUndo(s,`${layer.solo?'Solo':'Unsolo'} ${layer.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:layer.solo?`Soloing ${layer.name} — only soloed layers affect audio & preview.`:`Released solo on ${layer.name}.`});
 }
 toggleLayerLock(id){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  layer.locked=!layer.locked;
  this.ed.setStatus(`${layer.name} ${layer.locked?'locked against painting':'unlocked'}.`);
  this.sync();
  this.scheduleAutoSaveDraft();
 }
 setLayerOpacity(id,val,immediate=false){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const next=clamp(Number(val),0,1);
  if(Math.abs(next-layer.opacity)<1e-4&&!immediate)return;
  layer.opacity=next;
  this.invalidateLayerComposite(s,{immediate,status:`${layer.name} opacity ${Math.round(next*100)}%.`});
 }
 setLayerBlend(id,mode){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  if(layer.blendMode===mode)return;
  const before=this.snapshotLayerStack(s);
  layer.blendMode=mode;
  this.pushLayerOpUndo(s,`Blend ${layer.name} → ${mode}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} blend mode: ${mode}.`});
 }
 nudgeLayerOffset(id,dCols,dRows){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const maxC=Math.max(1,s.lay.frames-1),maxR=P().ROWS-1;
  const nextC=clamp((layer.offsetCols|0)+(dCols|0),-maxC,maxC);
  const nextR=clamp((layer.offsetRows|0)+(dRows|0),-maxR,maxR);
  if(nextC===(layer.offsetCols|0)&&nextR===(layer.offsetRows|0))return;
  const before=this.snapshotLayerStack(s);
  layer.offsetCols=nextC;layer.offsetRows=nextR;
  this.pushLayerOpUndo(s,`Offset ${layer.name}`,before);
  const ms=Math.round(nextC*P().HOP*1000/s.sr);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} offset: ${ms>=0?'+':''}${ms} ms, ${nextR>=0?'+':''}${nextR} rows.`});
 }
 resetLayerOffset(id){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  if(!layer.offsetCols&&!layer.offsetRows)return;
  const before=this.snapshotLayerStack(s);
  layer.offsetCols=0;layer.offsetRows=0;
  this.pushLayerOpUndo(s,`Reset offset on ${layer.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`${layer.name} time & pitch offset reset.`});
 }
 renameLayer(id,nextName){
  const s=this.session;if(!s?.layers?.length)return;
  const layer=s.layers.find(l=>l.id===id);if(!layer)return;
  const clean=String(nextName||'').trim().slice(0,36);
  this._renamingLayerId=null;
  if(clean&&clean!==layer.name){layer.name=clean;this.ed.setStatus(`Renamed spectral layer to ${clean}.`);this.scheduleAutoSaveDraft()}
  this.sync();
 }
 duplicateActiveLayer(){
  const s=this.session,layApi=LAY();if(!s?.layers?.length||!layApi)return null;
  const al=this.activeLayer(s);if(!al)return null;
  const before=this.snapshotLayerStack(s);
  const copy=layApi.duplicateLayer(al,{
   id:'ly_'+(++this._layerSeq),
   name:`${al.name} Copy`,
   colorIndex:s.layers.length,
  });
  const idx=s.layers.findIndex(l=>l.id===al.id);
  s.layers.splice(idx+1,0,copy);
  s.activeLayerId=copy.id;
  s.fields=copy.fields;
  this.pushLayerOpUndo(s,`Duplicate ${al.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Duplicated ${al.name} → ${copy.name}.`});
  return copy;
 }
 moveLayer(id,dir){
  const s=this.session,layApi=LAY();if(!s?.layers?.length||!layApi)return;
  const idx=s.layers.findIndex(l=>l.id===id);
  const to=idx+dir;
  if(idx<0||to<0||to>=s.layers.length)return;
  const before=this.snapshotLayerStack(s);
  s.layers=layApi.reorderLayers(s.layers,idx,to);
  this.pushLayerOpUndo(s,`Reorder ${s.layers[to].name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Moved ${s.layers[to].name} ${dir>0?'up':'down'} in stack.`});
 }
 mergeLayerDown(){
  const s=this.session,layApi=LAY();if(!s?.layers?.length||s.layers.length<2||!layApi)return;
  const idx=s.layers.findIndex(l=>l.id===s.activeLayerId);
  if(idx<=0){this.notice('Select a layer above the bottom layer to Merge Down.',2600);return}
  const upper=s.layers[idx],lower=s.layers[idx-1];
  const before=this.snapshotLayerStack(s);
  const merged=layApi.mergeTwoLayers(lower,upper,s.lay.frames,s.C,P().FIELD_DEFAULTS,P().ROWS);
  s.layers.splice(idx-1,2,merged);
  s.activeLayerId=merged.id;
  s.fields=merged.fields;
  this.pushLayerOpUndo(s,`Merge ${upper.name} into ${lower.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Merged ${upper.name} down into ${lower.name}.`});
 }
 flattenLayers(){
  const s=this.session,layApi=LAY();if(!s?.layers?.length||s.layers.length<2||!layApi)return;
  const before=this.snapshotLayerStack(s);
  const flat=layApi.flattenEffectiveLayers(s.layers,s.lay.frames,s.C,P().FIELD_DEFAULTS,{
   id:'ly_'+(++this._layerSeq),
   name:'Flattened Spectral',
   rows:P().ROWS,
  });
  s.layers=[flat];
  s.activeLayerId=flat.id;
  s.fields=flat.fields;
  this.pushLayerOpUndo(s,'Flatten visible layers',before);
  this.invalidateLayerComposite(s,{immediate:true,status:'Flattened visible spectral layers into 1 layer.'});
 }
 deleteLayer(id){
  const s=this.session;if(!s?.layers?.length)return;
  const idx=s.layers.findIndex(l=>l.id===id);if(idx<0)return;
  const target=s.layers[idx];
  if(target.locked){this.notice(`${target.name} is locked — unlock it before deleting.`,2600);return}
  if(s.layers.length<=1){this.clear(true);return}
  const before=this.snapshotLayerStack(s);
  s.layers.splice(idx,1);
  if(s.activeLayerId===id){
   const next=s.layers[Math.min(idx,s.layers.length-1)];
   s.activeLayerId=next.id;s.fields=next.fields;
  }
  this.pushLayerOpUndo(s,`Delete ${target.name}`,before);
  this.invalidateLayerComposite(s,{immediate:true,status:`Deleted spectral layer ${target.name}.`});
 }
 exportRecipeJson(){
  const s=this.session,mg=MG(),layApi=LAY();
  if(!mg)return null;
  const doc=this.ed?.doc;
  const fxData=this.ed?.serializeFxChainForRecipe?.()||{bypass:!!this.ed?.bypass,tailMode:this.ed?.tailSelect?.value||'extend',stages:[],skippedNonPortable:0};
  const hasLayers=!!(s&&layApi);
  const hasFx=Array.isArray(fxData.stages)&&fxData.stages.length>0;
  if(!hasLayers&&!hasFx)return null;
  if(hasLayers)this.ensureSessionLayers(s);
  const layers=hasLayers?s.layers:[];
  const recipe=mg.exportMaterialRecipe({
   name:(doc?.name||'XenSonar')+' · Material Recipe',
   docMeta:{id:doc?.id||'',name:doc?.name||'',sampleRate:s?.sr||doc?.sampleRate||48000},
   sessionMeta:hasLayers
    ?{docId:doc?.id||'',sampleRate:s.sr,a:s.a,b:s.b,frames:s.lay.frames,C:s.C}
    :{docId:doc?.id||'',sampleRate:doc?.sampleRate||48000,a:0,b:doc?.frames||0,frames:0,C:doc?.channels?.length||1},
   layers,
   activeLayerId:hasLayers?s.activeLayerId:null,
   renderParams:hasLayers?this.materialRenderParams(s):{engine:this.engine,ipdLock:(doc?.channels?.length||1)===2,stn:!!this.morphStn,formantLock:!!this.morphFormant,crossMode:this.morphCrossMode==='fuse'?'fuse':'penetrate'},
   fxChain:fxData,
   layersApi:layApi||null,
   fieldDefs:P().FIELD_DEFAULTS,
  });
  return JSON.stringify(recipe);
 }
 saveMaterialRecipe(){
  const json=this.exportRecipeJson();
  if(!json){this.notice('Paint a spectral layer or add a Post-FX stage before saving a Material Recipe.',2600);return false}
  const docName=String(this.ed?.doc?.name||'xensonar').replace(/[^a-z0-9._-]+/gi,'_').replace(/^_+|_+$/g,'')||'xensonar';
  try{
   if(json.length<=1.5*1024*1024&&this.ed?.doc?.id){
    root.localStorage?.setItem('xensonar:material-recipe:'+this.ed.doc.id,json);
   }
  }catch{}
  try{
   const blob=new Blob([json],{type:'application/json'});
   const url=URL.createObjectURL(blob);
   const a=document.createElement('a');
   a.href=url;a.download=`${docName}.xensonar-recipe.json`;
   document.body.appendChild(a);a.click();a.remove();
   root.setTimeout(()=>URL.revokeObjectURL(url),4000);
  }catch{}
  const kb=Math.max(1,Math.round(json.length/1024));
  const lCnt=this.session?.layers?.length||0;
  const fxCnt=this.ed?.serializeFxChainForRecipe?.()?.stages?.length||0;
  const parts=[];
  if(lCnt)parts.push(`${lCnt} layer${lCnt===1?'':'s'}`);
  if(fxCnt)parts.push(`${fxCnt} FX`);
  this.ed.setStatus(`Saved Material Recipe (${parts.join(' + ')||'empty'}, ${kb} KB).`);
  return true;
 }
 importRecipeJson(raw,opts={}){
  const mg=MG(),layApi=LAY();
  if(!mg)return false;
  const parsedRaw=typeof raw==='string'?JSON.parse(raw):raw;
  const rawLayerCount=Array.isArray(parsedRaw?.layers?.items)?parsedRaw.layers.items.length:0;
  const doc=this.ed?.doc;
  let s=this.session;
  if(rawLayerCount>0&&!s){
   const srcA=Number(parsedRaw?.source?.a),srcB=Number(parsedRaw?.source?.b);
   const docFrames=Math.max(1,Number(doc?.frames)||0);
   let center,half;
   if(Number.isFinite(srcA)&&Number.isFinite(srcB)&&srcB>srcA&&srcA>=0&&srcA<docFrames){
    const clampedB=Math.min(docFrames,srcB);
    center=Math.round((srcA+clampedB)/2);
    half=Math.max(1,Math.ceil((clampedB-srcA)/2));
   }else{
    const v=this.activeViewport();
    center=Math.round((v.start+v.end)/2);
    half=undefined;
   }
   if(!this.ensureSession(center,half))return false;
   s=this.session;
  }
  const targetFrames=s?s.lay.frames:Math.max(1,Number(parsedRaw?.source?.frames)||1);
  const targetC=s?s.C:(doc?.channels?.length||1);
  const imported=mg.importMaterialRecipe(parsedRaw,{frames:targetFrames,C:targetC,layersApi:layApi,fieldDefs:P().FIELD_DEFAULTS});
  let restoredFxCount=0;
  if(opts.restoreFx!==false&&(imported.fxCount>0||opts.clearFxWhenEmpty)){
   this._restoringRecipe=true;
   try{
    restoredFxCount=this.ed?.restoreFxChainFromRecipe?.(imported.fxChain,{silent:true})||0;
   }finally{
    this._restoringRecipe=false;
   }
  }
  const parts=[];
  if(imported.layers.length)parts.push(`${imported.layers.length} layer${imported.layers.length===1?'':'s'}`);
  if(restoredFxCount)parts.push(`${restoredFxCount} FX`);
  const summaryLabel=parts.join(' + ')||'recipe';
  if(imported.layers.length>0&&s){
   const before=opts.silentUndo?null:this.snapshotLayerStack(s);
   // Advance _layerSeq past imported IDs so later Add/Duplicate never collides, and assign fresh
   // monotonic layer revs + clear stale render caches so Recipe B never hits Recipe A's audio.
   let maxSeq=this._layerSeq||0;
   for(const l of imported.layers){
    const m=String(l.id||'').match(/^ly_(\d+)$/);
    if(m)maxSeq=Math.max(maxSeq,Number(m[1]));
    this._layerRevSeq=Math.max(this._layerRevSeq||1,l.rev||1)+1;
    l.rev=this._layerRevSeq;
   }
   this._layerSeq=maxSeq;
   s.renderCache?.clear();
   s.matGraph?.cache?.clear();
   if(s.matGraph)s.matGraph.lastRender=null;
   s.layers=imported.layers;
   s.activeLayerId=imported.activeLayerId||s.layers[0]?.id||null;
   const al=this.activeLayer(s);
   if(al)s.fields=al.fields;
   if(imported.renderParams){
    if(imported.renderParams.engine)this.engine=imported.renderParams.engine;
    if(typeof imported.renderParams.formantLock==='boolean')this.morphFormant=imported.renderParams.formantLock;
    if(typeof imported.renderParams.stn==='boolean')this.morphStn=imported.renderParams.stn;
    if(imported.renderParams.crossMode)this.morphCrossMode=imported.renderParams.crossMode;
   }
   if(!opts.silentUndo&&before)this.pushLayerOpUndo(s,`Load Recipe (${summaryLabel})`,before);
   if(opts.openDock!==false)this.layersOpen=true;
   this.syncFxGraphNode(s);
   this.invalidateLayerComposite(s,{
    immediate:true,
    status:opts.statusText||`Loaded Material Recipe: ${summaryLabel}${imported.adapted?' (adapted to clip length)':''}.`,
   });
  }else{
   this.syncFxGraphNode();
   this.syncLayersUI();
   this.ed?.setStatus?.(opts.statusText||`Loaded Material Recipe: ${summaryLabel}.`);
  }
  if(opts.skipAutoSave){
   if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
  }
  return true;
 }
 currentDraftIdentity(doc=this.ed?.doc){
  if(!MS()||!doc?.frames||!doc.channels?.length)return null;
  const sourceAssetId=String(this.ed?.source?.sourceAsset?.id||'');
  const docName=doc.name||this.ed?.source?.label||'Audio';
  const scope=globalThis.__XenMultitrackRoundTrip?.draftScope?.(this.ed)||null;
  const context=JSON.stringify([scope,sourceAssetId,docName,doc.sampleRate,doc.frames]);
  const cached=this._draftIdentity;
  if(cached?.channels===doc.channels&&cached.context===context)return cached;
  const identity={context,scope,sourceAssetId,docName,frames:doc.frames,sampleRate:doc.sampleRate,channels:doc.channels,key:''};
  this._draftIdentity=identity;
  return identity;
 }
 currentClipKey(){return this.currentDraftIdentity()?.key||''}
 async resolveDraftKey(identity){
  if(!identity)return '';
  if(identity.key)return identity.key;
  if(!identity.task)identity.task=MS().computeClipKey(identity).then(key=>identity.key=key).catch(()=> '').finally(()=>{identity.task=null});
  return identity.task;
 }
 enqueueDraftWrite(run){
  const task=this._draftWrites.then(run);
  this._draftWrites=task.catch(()=>false);
  return this._draftWrites;
 }
 scheduleAutoSaveDraft(delayMs=650){
  const hasFx=!!(this.ed?.activePortableFxCount?.()>0);
  if(this._restoringDraft||this._restoringRecipe||this.isScratch()||!MS()||(!this.dirty&&!hasFx))return;
  if(this._autoSaveTimer)root.clearTimeout(this._autoSaveTimer);
  this._autoSaveTimer=root.setTimeout(()=>{
   this._autoSaveTimer=0;
   void this.flushAutoSaveDraft();
  },Math.max(120,delayMs|0));
 }
 async flushAutoSaveDraft(){
  if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
  const ms=MS(),s=this.session,doc=this.ed?.doc;
  const fxStages=this.ed?.serializeFxChainForRecipe?.()?.stages||[];
  const hasLayers=!!(s&&this.dirty);
  const hasFx=fxStages.length>0;
  if(!ms||!doc?.frames||(!hasLayers&&!hasFx)||this.isScratch()||this._restoringDraft||this._restoringRecipe)return false;
  const identity=this.currentDraftIdentity(doc),recipeJson=this.exportRecipeJson();
  if(!identity||!recipeJson)return false;
  const layers=hasLayers?(s.layers||[]):[],layApi=LAY();
  const entry={
   docName:identity.docName,
   sampleRate:doc.sampleRate,
   frames:doc.frames,
   C:doc.channels.length,
   layerCount:layers.length,
   activeLayerCount:layApi?layApi.effectiveLayers(layers).length:layers.length,
   fxCount:fxStages.length,
   recipeJson,
  };
  return this.enqueueDraftWrite(async()=>{
   const clipKey=await this.resolveDraftKey(identity);
   if(!clipKey){
    if(this.currentDraftIdentity()===identity&&this.layersDock)this.notice('Auto-save could not verify this audio. Export a Material Recipe to save the edits.',3600);
    return false;
   }
   const saved=await ms.saveClipDraft({...entry,clipKey});
   if(!saved)return false;
   if(this.currentDraftIdentity()===identity){
    this._autoSavedClipKey=clipKey;
    this._autoSavedAt=saved.updatedAt;
    this.syncLayersUI();
   }
   return true;
  });
 }
 async clearAutoSavedDraft(identity=this.currentDraftIdentity()){
  if(this._autoSaveTimer&&identity===this.currentDraftIdentity()){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0}
  const ms=MS();
  if(!ms||!identity)return false;
  return this.enqueueDraftWrite(async()=>{
   const clipKey=await this.resolveDraftKey(identity);
   if(!clipKey)return false;
   if(this._autoSavedClipKey===clipKey){this._autoSavedClipKey='';this._autoSavedAt=0}
   return ms.deleteClipDraft(clipKey);
  });
 }
 async tryAutoRestoreClipDraft(){
  const ms=MS();
  const canRestore=()=>!!(this.layersDock&&!this.session&&!this.applying&&!this._restoringDraft&&!this.isScratch()&&
   !this.ed?.nodes?.length&&!globalThis.__XenMultitrackRoundTrip?.pending?.());
  if(!ms||!canRestore())return false;
  const identity=this.currentDraftIdentity();
  if(!identity||identity.checked||this._draftLookup===identity)return false;
  this._draftLookup=identity;
  try{
   const clipKey=await this.resolveDraftKey(identity);
   if(!clipKey||this._draftLookup!==identity||!canRestore()||this.currentDraftIdentity()!==identity)return false;
   if(!ms.hasClipDraftSync(clipKey)){identity.checked=true;return false;}
   const rec=await ms.loadVerifiedClipDraft(clipKey);
   if(!rec?.recipeJson||this._draftLookup!==identity||!canRestore()||this.currentDraftIdentity()!==identity)return false;
   this._restoringDraft=true;
   try{
    const parts=[];
    if(rec.layerCount)parts.push(`${rec.layerCount} layer${rec.layerCount===1?'':'s'}`);
    if(rec.fxCount)parts.push(`${rec.fxCount} FX`);
    const ok=this.importRecipeJson(rec.recipeJson,{
     silentUndo:true,
     openDock:rec.layerCount>0?this.layersOpen:false,
     skipAutoSave:true,
     statusText:`Restored auto-saved Material Graph (${parts.join(' + ')||'draft'}).`,
    });
    if(ok){
     this._autoSavedClipKey=clipKey;
     this._autoSavedAt=rec.updatedAt||Date.now();
     this.sync();
    }
    identity.checked=true;
    return ok;
   }finally{
    this._restoringDraft=false;
   }
  }catch(_){
   return false;
  }finally{
   if(this._draftLookup===identity)this._draftLookup=null;
  }
 }
 earlierDraftKey(){
  const identity=this.currentDraftIdentity();
  if(!identity||this.isScratch())return '';
  return MS().legacyClipKey({...identity,C:identity.channels.length});
 }
 async exportEarlierDraft(){
  const key=this.earlierDraftKey();
  if(!key)return;
  try{
   const record=await MS().loadClipDraft(key);
   if(!record?.recipeJson){this.notice('Earlier draft could not be found.',2600);this.syncRecipeLibraryUI();return}
   const name=String(record.docName||'Audio').replace(/[^a-z0-9._-]+/gi,'_');
   const url=URL.createObjectURL(new Blob([record.recipeJson],{type:'application/json'}));
   const link=$('a',{href:url,download:name+'-earlier-draft.xensonar-recipe.json'});
   document.body.append(link);link.click();link.remove();
   root.setTimeout(()=>URL.revokeObjectURL(url),4000);
   this.notice('Earlier draft exported. Use Load Recipe after checking it belongs to this clip.',3600);
  }catch(_){this.notice('The earlier draft could not be exported.',3600)}
 }
 toggleRecipeLibrary(force){
  this.recipeLibOpen=typeof force==='boolean'?force:!this.recipeLibOpen;
  if(this.recipeLibOpen)void MS()?.listRecipes?.().then(()=>this.syncRecipeLibraryUI());
  this.syncLayersUI();
 }
 async saveRecipeToLibrary(rawName){
  const ms=MS();
  if(!ms){this.notice('Material Recipe storage is unavailable.',2600);return false}
  const json=this.exportRecipeJson();
  const layers=this.session?.layers||[];
  const fxData=this.ed?.serializeFxChainForRecipe?.()||{stages:[]};
  const fxCount=fxData.stages?.length||0;
  if(!json||(!layers.length&&!fxCount)){this.notice('Paint a spectral layer or add a Post-FX stage before saving to the library.',2600);return false}
  const tagParts=[];
  if(layers.length)tagParts.push(`${layers.length}L`);
  if(fxCount)tagParts.push(`${fxCount}FX`);
  const fallbackName=(this.ed?.doc?.name||this.ed?.source?.label||'Material')+' · '+tagParts.join('+');
  const name=String(rawName||'').trim()||fallbackName;
  const layApi=LAY(),defs=P().FIELD_DEFAULTS;
  const kinds=new Set();
  for(const l of layers){
   const sm=layApi?layApi.summarizeLayer(l,defs):null;
   if(sm?.kinds)for(const k of sm.kinds)if(k!=='Empty')kinds.add(k);
  }
  const fxNames=(fxData.stages||[]).map(st=>st.type).filter(Boolean).slice(0,2);
  const summaryParts=[...kinds].slice(0,2);
  if(!summaryParts.length&&fxNames.length)summaryParts.push(...fxNames);
  const summary=summaryParts.join(' · ');
  const rec=await ms.saveRecipe({name,recipeJson:json,layerCount:layers.length,fxCount,summary});
  if(this.recipeNameInput)this.recipeNameInput.value='';
  this.recipeLibOpen=true;
  const savedLabel=[];
  if(rec.layerCount)savedLabel.push(`${rec.layerCount} layer${rec.layerCount===1?'':'s'}`);
  if(rec.fxCount)savedLabel.push(`${rec.fxCount} FX`);
  this.ed.setStatus(`Saved "${rec.name}" to Material Recipe Library (${savedLabel.join(' + ')}).`);
  this.syncLayersUI();
  return true;
 }
 async applyRecipeFromLibrary(id){
  const ms=MS();if(!ms||!id)return false;
  const rec=await ms.loadRecipe(id);
  if(!rec?.recipeJson){this.notice('Saved recipe could not be loaded.',2600);this.syncRecipeLibraryUI();return false}
  try{
   const parts=[];
   if(rec.layerCount)parts.push(`${rec.layerCount} layer${rec.layerCount===1?'':'s'}`);
   if(rec.fxCount)parts.push(`${rec.fxCount} FX`);
   const ok=this.importRecipeJson(rec.recipeJson,{
    openDock:rec.layerCount>0,
    statusText:`Applied library recipe "${rec.name}" (${parts.join(' + ')||'recipe'}).`,
   });
   return ok;
  }catch(err){
   this.notice('Could not apply recipe: '+(err?.message||err),3400);
   return false;
  }
 }
 async deleteRecipeFromLibrary(id){
  const ms=MS();if(!ms||!id)return false;
  await ms.deleteRecipe(id);
  this.ed.setStatus('Removed recipe from Material Recipe Library.');
  this.syncLayersUI();
  return true;
 }
 syncRecipeLibraryUI(){
  const ms=MS(),recipes=ms?ms.listRecipesSync():[];
  if(this.recipeLibBtn){
   this.recipeLibBtn.textContent=recipes.length?`Library (${recipes.length})`:'Library';
   this.recipeLibBtn.setAttribute('aria-pressed',String(!!this.recipeLibOpen));
  }
  const drawer=this.recipeLibDrawer;
  if(!drawer)return;
  drawer.hidden=!this.recipeLibOpen;
  if(!this.recipeLibOpen)return;
  const hasSaveable=!!((this.session?.layers?.length)||(this.ed?.serializeFxChainForRecipe?.()?.stages?.length));
  if(this.recipeLibSaveBtn)this.recipeLibSaveBtn.disabled=!hasSaveable;
  if(this.earlierDraftBtn)this.earlierDraftBtn.hidden=!ms?.hasClipDraftSync(this.earlierDraftKey());
  const list=this.recipeLibListEl;
  if(!list)return;
  list.replaceChildren();
  if(!recipes.length){
   list.append($('div',{class:'xwe-recipe-lib-empty'},'No saved Material Recipes yet. Paint Spectral Layers or add Post-FX, enter a name above, and click Save to Library for 1-click recall on any clip.'));
   return;
  }
  for(const item of recipes){
   const row=$('div',{class:'xwe-recipe-lib-row','data-recipe-id':item.id});
   const info=$('div',{class:'xwe-recipe-lib-info'});
   const badgeParts=[];
   if(item.layerCount>0)badgeParts.push(`${item.layerCount}L`);
   if(item.fxCount>0)badgeParts.push(`${item.fxCount}FX`);
   const badge=badgeParts.length?badgeParts.join(' + '):'1L';
   info.append(
    $('span',{class:'xwe-recipe-lib-name'},item.name||'Material Recipe'),
    $('span',{class:'xwe-recipe-lib-meta'},`${badge}${item.summary?' · '+item.summary:''}`)
   );
   const acts=$('div',{class:'xwe-recipe-lib-acts'});
   acts.append(
    $('button',{type:'button',class:'xwe-layers-act xwe-recipe-apply-btn','data-xwe-recipe-apply':item.id,title:`Apply "${item.name}" non-destructively onto this audio`,onclick:()=>void this.applyRecipeFromLibrary(item.id)},'Apply'),
    $('button',{type:'button',class:'xwe-layer-ico xwe-layer-del','data-xwe-recipe-delete':item.id,'aria-label':`Delete recipe ${item.name}`,title:`Delete "${item.name}" from Library`,onclick:()=>void this.deleteRecipeFromLibrary(item.id)},'×')
   );
   row.append(info,acts);
   list.append(row);
  }
 }
 buildLayersDock(){
  const dock=$('section',{class:'xwe-layers-dock','data-xwe-layers-dock':'true','aria-label':'Non-destructive Spectral Layers',hidden:'hidden'});
  const head=$('div',{class:'xwe-layers-head'});
  const titleWrap=$('div',{class:'xwe-layers-title-wrap'});
  this.layersTitleEl=$('span',{class:'xwe-layers-title'},'Spectral Layers');
  this.layersMetaEl=$('span',{class:'xwe-layers-meta'},'Non-destructive');
  titleWrap.append(this.layersTitleEl,this.layersMetaEl);
  const headActs=$('div',{class:'xwe-layers-head-acts'});
  this.layerAddBtn=$('button',{type:'button',class:'xwe-layers-act xwe-layers-add','data-xwe-layer-add':'true',title:'Add a new independent spectral edit layer',onclick:()=>this.addLayer()},'+ Layer');
  this.layerDupBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-dup':'true',title:'Duplicate the active spectral layer with all its strokes',onclick:()=>this.duplicateActiveLayer()},'Duplicate');
  this.layerMergeBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-merge':'true',title:'Merge active layer down into the layer below it',onclick:()=>this.mergeLayerDown()},'Merge Down');
  this.layerFlatBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-flat':'true',title:'Flatten all currently audible layers into one clean layer',onclick:()=>this.flattenLayers()},'Flatten');
  this.layerColorBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-colors':'true','aria-pressed':String(!!this.layerColorMode),title:'Color-code the spectrogram overlay by layer palette instead of tool color',onclick:()=>{this.layerColorMode=!this.layerColorMode;this.savePrefs();if(this.session)this.updateVis(0,this.session.lay.frames-1,0,P().ROWS-1);this.sync()}},'Layer Colors');
  const closeBtn=$('button',{type:'button',class:'xwe-layers-close','aria-label':'Close Spectral Layers panel',title:'Close Spectral Layers (Shift+L)',onclick:()=>this.toggleLayersDock(false)},'×');
  headActs.append(this.layerAddBtn,this.layerDupBtn,this.layerMergeBtn,this.layerFlatBtn,this.layerColorBtn,closeBtn);
  head.append(titleWrap,headActs);
  this.layersListEl=$('div',{class:'xwe-layers-list',role:'list','aria-label':'Spectral layer stack'});
  this.layersInspectorEl=$('div',{class:'xwe-layers-inspector','data-xwe-layers-inspector':'true'});
  this.layersGraphEl=$('div',{class:'xwe-layers-graph','data-xwe-material-graph':'true'});
  this.layersGraphTextEl=$('span',{class:'xwe-layers-graph-lineage'},'Source → Layers → Ready');
  const graphActs=$('div',{class:'xwe-layers-graph-acts'});
  this.recipeFileInput=$('input',{type:'file',accept:'.json,.xensonar-recipe.json,application/json',hidden:'hidden',onchange:ev=>{
   const file=ev.target.files?.[0];ev.target.value='';if(!file)return;
   file.text().then(txt=>{try{this.importRecipeJson(txt)}catch(err){this.notice('Could not load recipe: '+(err?.message||err),3600)}});
  }});
  this.recipeLibBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-recipe-lib-toggle':'true','aria-pressed':'false',title:'Open built-in Material Recipe Library for 1-click recall across clips',onclick:()=>this.toggleRecipeLibrary()},'Library');
  this.recipeSaveBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-recipe-save':'true',title:'Export non-destructive Material Recipe (.xensonar-recipe.json)',onclick:()=>this.saveMaterialRecipe()},'Save Recipe');
  this.recipeLoadBtn=$('button',{type:'button',class:'xwe-layers-act','data-xwe-recipe-load':'true',title:'Import a saved Material Recipe onto this audio',onclick:()=>this.recipeFileInput?.click()},'Load Recipe');
  graphActs.append(this.recipeLibBtn,this.recipeSaveBtn,this.recipeLoadBtn,this.recipeFileInput);
  this.layersGraphEl.append(this.layersGraphTextEl,graphActs);
  this.recipeLibDrawer=$('div',{class:'xwe-recipe-lib-drawer','data-xwe-recipe-lib-drawer':'true',hidden:'hidden'});
  const saveBar=$('div',{class:'xwe-recipe-lib-savebar'});
  this.recipeNameInput=$('input',{
   type:'text',class:'xwe-recipe-lib-input','data-xwe-recipe-name':'true',maxlength:'72',
   placeholder:'Recipe name (e.g. Warm Air Lift)…',
   'aria-label':'Material Recipe name',
   onkeydown:ev=>{
    ev.stopPropagation();
    if(ev.key==='Enter'){ev.preventDefault();void this.saveRecipeToLibrary(this.recipeNameInput.value)}
   },
  });
  this.recipeLibSaveBtn=$('button',{type:'button',class:'xwe-layers-act xwe-layers-add','data-xwe-recipe-lib-save':'true',title:'Store current Spectral Layers in the built-in Material Recipe Library',onclick:()=>void this.saveRecipeToLibrary(this.recipeNameInput?.value||'')},'Save to Library');
  this.earlierDraftBtn=$('button',{type:'button',class:'xwe-layers-act',hidden:'hidden',title:'Export an earlier draft whose source audio cannot be verified automatically',onclick:()=>void this.exportEarlierDraft()},'Export Earlier Draft');
  saveBar.append(this.recipeNameInput,this.recipeLibSaveBtn,this.earlierDraftBtn);
  this.recipeLibListEl=$('div',{class:'xwe-recipe-lib-list','data-xwe-recipe-lib-list':'true'});
  this.recipeLibDrawer.append(saveBar,this.recipeLibListEl);
  dock.append(head,this.layersListEl,this.layersInspectorEl,this.layersGraphEl,this.recipeLibDrawer);
  return dock;
 }
 syncLayersUI(){
  const dock=this.layersDock;if(!dock)return;
  const open=this.spectral()&&this.layersOpen;
  dock.hidden=!open;
  if(!open)return;
  const s=this.session,layApi=LAY();
  const layers=s?.layers?.length?s.layers:[];
  const al=this.activeLayer(s);
  const anySolo=!!(layApi&&layApi.hasAnySolo(layers));
  if(this.layersMetaEl){
   if(!s){
    const arch=this.appliedArchiveForCurrentDoc();
    this.layersMetaEl.textContent=arch?`${arch.layerCount} archived · click Reopen Layers or paint to start`:'Ready · paint or click + Layer';
   }else{
    this.layersMetaEl.textContent=`${layers.length} layer${layers.length===1?'':'s'}${anySolo?' · SOLO':''}${al?` · Active: ${al.name}`:''}`;
   }
  }
  const activeIdx=al?layers.findIndex(l=>l.id===al.id):-1;
  if(this.layerDupBtn)this.layerDupBtn.disabled=!al;
  if(this.layerMergeBtn)this.layerMergeBtn.disabled=!(layers.length>=2&&activeIdx>0);
  if(this.layerFlatBtn)this.layerFlatBtn.disabled=layers.length<2;
  if(this.layerColorBtn)this.layerColorBtn.setAttribute('aria-pressed',String(!!this.layerColorMode));
  const list=this.layersListEl;
  const draggingOpacity=!!(this._draggingOpacityLayerId&&list&&list.querySelector(`input[data-xwe-layer-opacity="true"][data-layer-id="${this._draggingOpacityLayerId}"]`));
  if(!draggingOpacity)list.replaceChildren();
  if(!layers.length){
   this._draggingOpacityLayerId=null;
   const empty=$('div',{class:'xwe-layers-empty'});
   const arch=this.appliedArchiveForCurrentDoc();
   empty.append($('span',{},arch?`Your last ${arch.layerCount}-layer spectral edit is safely archived.`:'Layer 1 activates automatically on your first stroke, or create layers ahead of time.'));
   if(arch){
    empty.append($('button',{type:'button',class:'xwe-layers-act xwe-layers-reopen-inline',onclick:()=>this.reopenAppliedLayers()},`Reopen Layers (${arch.layerCount})`));
   }
   list.append(empty);
   this.layersInspectorEl.replaceChildren();
   this.layersInspectorEl.hidden=true;
   const fxNodes=Array.isArray(this.ed?.nodes)?this.ed.nodes:[];
   const activeFxCount=fxNodes.filter(n=>n&&n.enabled!==false).length;
   const fxSuffix=activeFxCount>0?` → ${activeFxCount} FX${this.ed?.bypass?' (Bypassed)':''}`:'';
   const autoTag=activeFxCount>0&&this._autoSavedClipKey&&this._autoSavedClipKey===this.currentClipKey()?' · Auto-saved':'';
   if(this.layersGraphTextEl)this.layersGraphTextEl.textContent=activeFxCount>0?`Source → 0 Layers${fxSuffix}${autoTag}`:'Source → Layers → Ready';
   if(this.layersGraphEl)this.layersGraphEl.setAttribute('data-graph-mode',activeFxCount>0?'full':'idle');
   if(this.recipeSaveBtn)this.recipeSaveBtn.disabled=!(this.ed?.serializeFxChainForRecipe?.()?.stages?.length);
   this.syncRecipeLibraryUI();
   return;
  }
  const defs=P().FIELD_DEFAULTS;
  if(!this._layerSummaryCache)this._layerSummaryCache=new WeakMap();
  const sVer=s?.version|0;
  /* Render top-to-bottom (highest index = top of stack); skip DOM teardown while dragging opacity slider */
  if(!draggingOpacity)for(let idx=layers.length-1;idx>=0;idx--){
   const layer=layers[idx];
   const isActive=layer.id===s.activeLayerId;
   const mutedBySolo=anySolo&&!layer.solo;
   let summary={dirty:false,kinds:['Empty']};
   if(layApi){
    const hit=this._layerSummaryCache.get(layer);
    const lRev=layer.rev|0;
    if(hit&&hit.rev===lRev&&hit.sVer===sVer){
     summary=hit.summary;
    }else{
     summary=layApi.summarizeLayer(layer,defs);
     this._layerSummaryCache.set(layer,{rev:lRev,sVer,summary});
    }
   }
   const row=$('div',{
    class:'xwe-layer-row',
    role:'listitem',
    'data-layer-id':layer.id,
    'data-active':String(isActive),
    'data-muted':String(!layer.visible||mutedBySolo),
    'data-solo':String(!!layer.solo),
    'data-locked':String(!!layer.locked),
   });
   row.addEventListener('click',e=>{
    if(e.target.closest('button,input,select'))return;
    this.selectLayer(layer.id);
   });
   const swatch=$('span',{class:'xwe-layer-swatch','aria-hidden':'true'});
   swatch.style.background=layer.color;
   const visBtn=$('button',{
    type:'button',class:'xwe-layer-ico','data-role':'visible','data-xwe-layer-vis':'true','aria-pressed':String(!!layer.visible),
    'aria-label':`${layer.visible?'Mute':'Show'} ${layer.name}`,
    title:layer.visible?'Mute layer (hide its spectral edits)':'Unmute layer',
    onclick:()=>this.toggleLayerVisible(layer.id),
   });
   visBtn.innerHTML=layer.visible
    ?'<svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="none"><path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" fill="currentColor"/></svg>'
    :'<svg aria-hidden="true" viewBox="0 0 16 16" width="13" height="13" fill="none"><path d="M2.5 2.5l11 11M6.4 4.3A6.8 6.8 0 0 1 8 4c4.1 0 6.5 4 6.5 4a12 12 0 0 1-2.1 2.5M4.1 5.6A12 12 0 0 0 1.5 8s2.4 4 6.5 4c.9 0 1.7-.2 2.4-.5" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
   const soloBtn=$('button',{
    type:'button',class:'xwe-layer-ico xwe-layer-solo','data-role':'solo','data-xwe-layer-solo':'true','aria-pressed':String(!!layer.solo),
    'aria-label':`Solo ${layer.name}`,
    title:'Solo layer (audition & display only soloed layers)',
    onclick:()=>this.toggleLayerSolo(layer.id),
   },'S');
   const lockBtn=$('button',{
    type:'button',class:'xwe-layer-ico xwe-layer-lock','data-role':'lock','data-xwe-layer-lock':'true','aria-pressed':String(!!layer.locked),
    'aria-label':`${layer.locked?'Unlock':'Lock'} ${layer.name}`,
    title:layer.locked?'Unlock layer for painting':'Lock layer against accidental strokes',
    onclick:()=>this.toggleLayerLock(layer.id),
   },layer.locked?'🔒':'🔓');
   const main=$('div',{class:'xwe-layer-main'});
   if(this._renamingLayerId===layer.id){
    const inp=$('input',{
     type:'text',class:'xwe-layer-rename','aria-label':`Rename ${layer.name}`,value:layer.name,maxlength:'36',
     onkeydown:ev=>{
      ev.stopPropagation();
      if(ev.key==='Enter'){ev.preventDefault();this.renameLayer(layer.id,inp.value)}
      else if(ev.key==='Escape'){ev.preventDefault();this._renamingLayerId=null;this.sync()}
     },
     onblur:()=>this.renameLayer(layer.id,inp.value),
    });
    main.append(inp);
    root.requestAnimationFrame?.(()=>{inp.focus();inp.select()});
   }else{
    const nameBtn=$('button',{
     type:'button',class:'xwe-layer-name',title:'Click to select · double-click to rename',
     onclick:()=>this.selectLayer(layer.id),
     ondblclick:ev=>{ev.stopPropagation();this._renamingLayerId=layer.id;this.sync()},
    },layer.name);
    main.append(nameBtn);
   }
   const tags=$('span',{class:'xwe-layer-tags'});
   const shownKinds=summary.kinds.slice(0,3);
   for(const k of shownKinds)tags.append($('span',{class:'xwe-layer-tag','data-empty':String(k==='Empty')},k));
   if(layer.blendMode&&layer.blendMode!=='normal')tags.append($('span',{class:'xwe-layer-tag xwe-layer-tag-mode'},layer.blendMode));
   if(layer.offsetCols||layer.offsetRows){
    const ms=Math.round((layer.offsetCols|0)*P().HOP*1000/s.sr);
    const parts=[];
    if(layer.offsetCols)parts.push(`${ms>=0?'+':''}${ms}ms`);
    if(layer.offsetRows)parts.push(`${layer.offsetRows>0?'+':''}${layer.offsetRows}r`);
    tags.append($('span',{class:'xwe-layer-tag xwe-layer-tag-off'},parts.join(' ')));
   }
   main.append(tags);

   const opWrap=$('label',{class:'xwe-layer-opacity',title:`${layer.name} mix opacity (0–100%)`});
   const opVal=$('span',{class:'xwe-layer-op-val'},`${Math.round(layer.opacity*100)}%`);
   const endOpDrag=()=>{if(this._draggingOpacityLayerId===layer.id){this._draggingOpacityLayerId=null;this.syncLayersUI()}};
   const opRange=$('input',{
    type:'range',min:'0',max:'100',step:'1',value:String(Math.round(layer.opacity*100)),
    'data-xwe-layer-opacity':'true',
    'data-layer-id':layer.id,
    'aria-label':`Opacity for ${layer.name}`,
    onpointerdown:()=>{this._draggingOpacityLayerId=layer.id},
    onpointerup:endOpDrag,
    onpointercancel:endOpDrag,
    onblur:endOpDrag,
    oninput:ev=>{
     this._draggingOpacityLayerId=layer.id;
     const v=Number(ev.target.value);
     opVal.textContent=`${Math.round(v)}%`;
     this.setLayerOpacity(layer.id,v/100,false);
    },
    onchange:ev=>{
     this._draggingOpacityLayerId=null;
     this.setLayerOpacity(layer.id,Number(ev.target.value)/100,true);
    },
   });
   opWrap.append(opRange,opVal);

   const acts=$('div',{class:'xwe-layer-row-acts'});
   const upBtn=$('button',{
    type:'button',class:'xwe-layer-ico','aria-label':`Move ${layer.name} up`,title:'Move layer up',
    disabled:idx>=layers.length-1?'disabled':null,
    onclick:()=>this.moveLayer(layer.id,1),
   },'↑');
   const dnBtn=$('button',{
    type:'button',class:'xwe-layer-ico','aria-label':`Move ${layer.name} down`,title:'Move layer down',
    disabled:idx<=0?'disabled':null,
    onclick:()=>this.moveLayer(layer.id,-1),
   },'↓');
   const delBtn=$('button',{
    type:'button',class:'xwe-layer-ico xwe-layer-del','aria-label':`Delete ${layer.name}`,
    title:layers.length>1?`Delete ${layer.name}`:`Clear ${layer.name}`,
    disabled:layer.locked?'disabled':null,
    onclick:()=>this.deleteLayer(layer.id),
   },'×');
   acts.append(upBtn,dnBtn,delBtn);
   row.append(swatch,visBtn,soloBtn,lockBtn,main,opWrap,acts);
   list.append(row);
  }

  /* Active layer inspector strip: Blend Mode + non-destructive Time/Pitch Offset + Clear Layer */
  const insp=this.layersInspectorEl;
  insp.replaceChildren();
  if(!al){insp.hidden=true;return}
  insp.hidden=false;
  const activeLbl=$('span',{class:'xwe-layers-insp-name'});
  const dot=$('span',{class:'xwe-layer-dot','aria-hidden':'true'});dot.style.background=al.color;
  activeLbl.append(dot,$('span',{},al.name));

  const blendLbl=$('label',{class:'xwe-layers-insp-ctl'});
  const blendSel=$('select',{'data-xwe-layer-blend':'true','aria-label':`Blend mode for ${al.name}`,onchange:ev=>this.setLayerBlend(al.id,ev.target.value)});
  for(const [val,label,tip] of (layApi?.BLEND_MODES||[['normal','Normal','']])){
   const opt=$('option',{value:val,title:tip},label);
   if(al.blendMode===val)opt.selected=true;
   blendSel.append(opt);
  }
  blendLbl.append($('span',{},'Blend'),blendSel);

  const ms=Math.round((al.offsetCols|0)*P().HOP*1000/s.sr);
  const timeCtl=$('div',{class:'xwe-layers-insp-nudge'});
  timeCtl.append(
   $('span',{class:'xwe-layers-insp-lbl'},'Time'),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-time':'-1','aria-label':`Shift ${al.name} earlier`,title:'Shift layer mask -4 STFT hops earlier',onclick:()=>this.nudgeLayerOffset(al.id,-4,0)},'−'),
   $('span',{class:'xwe-layers-insp-val'},`${ms>=0?'+':''}${ms} ms`),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-time':'1','aria-label':`Shift ${al.name} later`,title:'Shift layer mask +4 STFT hops later',onclick:()=>this.nudgeLayerOffset(al.id,4,0)},'+'),
  );
  const pitchCtl=$('div',{class:'xwe-layers-insp-nudge'});
  pitchCtl.append(
   $('span',{class:'xwe-layers-insp-lbl'},'Pitch'),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-pitch':'-1','aria-label':`Shift ${al.name} lower in pitch`,title:'Shift layer mask -4 log-frequency rows down',onclick:()=>this.nudgeLayerOffset(al.id,0,-4)},'−'),
   $('span',{class:'xwe-layers-insp-val'},`${(al.offsetRows|0)>=0?'+':''}${al.offsetRows|0} r`),
   $('button',{type:'button',class:'xwe-layer-nudge-btn','data-xwe-layer-pitch':'1','aria-label':`Shift ${al.name} higher in pitch`,title:'Shift layer mask +4 log-frequency rows up',onclick:()=>this.nudgeLayerOffset(al.id,0,4)},'+'),
  );
  const inspActs=$('div',{class:'xwe-layers-insp-acts'});
  if(al.offsetCols||al.offsetRows){
   inspActs.append($('button',{type:'button',class:'xwe-layers-act','data-xwe-layer-reset-offset':'true',title:'Reset time and pitch offset to 0',onclick:()=>this.resetLayerOffset(al.id)},'Reset Offset'));
  }
  inspActs.append($('button',{type:'button',class:'xwe-layers-act',title:`Rename ${al.name}`,onclick:()=>{this._renamingLayerId=al.id;this.sync()}},'Rename'));
  inspActs.append($('button',{type:'button',class:'xwe-layers-act xwe-layers-clear-one',disabled:al.locked?'disabled':null,title:`Clear all strokes on ${al.name} only`,onclick:()=>this.clear(true)},'Clear Layer'));
  insp.append(activeLbl,blendLbl,timeCtl,pitchCtl,inspActs);
  if(this.layersGraphTextEl){
   const mg=MG(),g=s&&mg?this.ensureMaterialGraph(s):null;
   const autoTag=(this.dirty||(this.ed?.activePortableFxCount?.()>0))&&this._autoSavedClipKey&&this._autoSavedClipKey===this.currentClipKey()?' · Auto-saved':'';
   if(g&&mg){
    const d=mg.describeGraph(g,layers);
    const fxTxt=d.fxCount>0?` → ${d.fxCount} FX${d.fxBypassed?' (Bypassed)':''}`:'';
    const modeTxt=d.mode==='incremental'?`Incremental (${d.reusedPct}% reused)`:d.modeLabel;
    this.layersGraphTextEl.textContent=`Source → ${d.activeLayers}/${d.totalLayers} Layers → ${modeTxt}${fxTxt}${autoTag}`;
    this.layersGraphEl?.setAttribute('data-graph-mode',d.mode);
   }else{
    this.layersGraphTextEl.textContent=`Source → Layers → Ready${autoTag}`;
    this.layersGraphEl?.setAttribute('data-graph-mode','idle');
   }
  }
  const hasPortableFx=!!(this.ed?.serializeFxChainForRecipe?.()?.stages?.length);
  if(this.recipeSaveBtn)this.recipeSaveBtn.disabled=!layers.length&&!hasPortableFx;
  this.syncRecipeLibraryUI();
 }
 unmount(){
  this._draftLookup=null;
  this._spaceHeld=false;this.laneLock=null;this._spaceUsed=false;this.setSpaceOverhangCursor(false);this._draggingOpacityLayerId=null;
  this._clearSpaceClickGuard?.();
  if(this.stroke){if(this.finishStroke)this.finishStroke();else{if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()}}
  if(this._autoSaveTimer){root.clearTimeout(this._autoSaveTimer);this._autoSaveTimer=0;void this.flushAutoSaveDraft()}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this._layerOpacityTimer){root.clearTimeout(this._layerOpacityTimer);this._layerOpacityTimer=0}
  if(this._progDrawTimer){root.clearTimeout(this._progDrawTimer);this._progDrawTimer=0}
  if(this._noticeTimer){root.clearTimeout(this._noticeTimer);this._noticeTimer=0}
  if(this._pSliderTimer){root.clearTimeout(this._pSliderTimer);this._pSliderTimer=0}
  if(this._pDragCommitTimer){root.clearTimeout(this._pDragCommitTimer);this._pDragCommitTimer=0}
  this._partialDragging=false;this._pHover=null;this._tracksCache=null;
  this.capture=null;this.extractLasso=null;this.loupeStop(.01);this.closeLoupePopover();this.stopDonorPreview();this.stopGridPreview(true);this.closeDonorPopover();this.closeStampPerspective();
  if(this.overlay)this.overlay.style.display='none';
  this.hideCursorLayer();
  this.unwatchOverlayGeometry();
  this._draftIdentity=null;
  this.bar?.remove();this.toolsEl?.remove();this.layersDock?.remove();this.bar=null;this.toolsEl=null;this.layersDock=null;this.recipeLibDrawer=null;this.recipeLibListEl=null;this.recipeNameInput=null;if(this.scroll)this.scroll.style.display='none';
  for(const c of [this.ed.options.detailCanvas,this.ed.scratchCanvas])if(c){delete c.dataset.xwePaintTool;delete c.dataset.xweMorphStarCursor;delete c.dataset.xwePartialCursor}
  if(typeof document!=='undefined'&&document.documentElement?.dataset.xwePartialDragging!==undefined)delete document.documentElement.dataset.xwePartialDragging;
 }
 dispose(){this.unmount();this._recipeLibUnsub?.();this._recipeLibUnsub=null;this.cancelPendingHz();this.clearHwCursor(this.ed?.options?.detailCanvas);this.bindScratchCanvas(null);if(this._loupeBus){const b=this._loupeBus;this._loupeBus=null;try{b.input.disconnect();b.center.disconnect();b.hp1.disconnect();b.hp2.disconnect();b.lp1.disconnect();b.lp2.disconnect();b.makeup.disconnect()}catch{}}this.gridCache=null;this.donorPreviewCache.clear();if(this._appliedLayerArchives)this._appliedLayerArchives.length=0;if(this.donors?.clear)this.donors.clear();if(this.captures)this.captures.length=0;this.warp=null;this.warpImg=null;this.warpPx=null;this._visScratch=null;if(this._gridUnsubs){for(const fn of this._gridUnsubs)try{fn()}catch{}this._gridUnsubs=[]}root.removeEventListener?.('xensonar:donor-library-changed',this.onDonorLibChanged);root.removeEventListener?.('xensonar:forge:donor-library-state',this.onDonorLibState);this._donorAccessUnsub?.();this._donorAccessUnsub=null;const c=this.ed.options.detailCanvas;c?.removeEventListener('pointermove',this.onHover);c?.removeEventListener('pointerleave',this.onLeave);c?.removeEventListener('wheel',this.onWheel);this.listenKeys(false);this.overlay?.remove();this.overlay=null;this.cursorOverlay?.remove();this.cursorOverlay=null;this.spriteClip?.remove();this.spriteClip=null;this.spriteEl=null;this._spriteBaseEl=null;this._starLensCanvas=null;this._starPatchCanvas=null;this._hwCursorCanvas=null;this._hwCursorCache?.clear();this._hwCursorCache=null;this._spriteInfo=null;this._lensState=null;this._lensDrawnKey='';this.mirrorClip?.remove();this.mirrorClip=null;this.mirrorSpriteEl=null;this.hzBadgeEl?.remove();this.hzBadgeEl=null;this.laneLockEl?.remove();this.laneLockEl=null;this.laneLockBadgeEl=null;this.scroll?.remove();this.scroll=null;this.dropWorker();this.session=null;live.delete(this)}
}
/** host loop / overview play: the preview of an open spectral session instead of its stored asset */
function findForAsset(asset){if(!asset)return null;for(const p of live){const ed=p.ed,s=p.session;if(ed?.activeWorkspace==='scratch')continue;if(asset===ed?.committedAsset||asset===ed?.source?.sourceAsset||asset===s?.baseAsset)return p}return null}
function previewAsset(asset){for(const p of live){const a=p.displayAsset(asset);if(a!==asset)return a}return null}
function needsRender(asset){const p=findForAsset(asset);return !!(p&&p.needsRender())}
async function ensureRendered(asset){const p=findForAsset(asset);if(!p||!p.needsRender())return true;return p.ensureRendered()}
root.__XenSpectralPaint=Object.freeze({create:editor=>new SpectralPaint(editor),previewAsset,needsRender,ensureRendered,compileStampWarp,defaultStampWarp,mirrorStampWarpData,isStampWarpIdentity,buildLoupeLoopSamples,buildCleanTimbreProfile,stampToPcm,pcmToStamp,ICONS:Object.freeze({...ICONS}),MAX_SEC,TOOLS:Object.freeze(TOOLS.map(t=>t[0]))});
})(typeof window!=='undefined'?window:globalThis);
