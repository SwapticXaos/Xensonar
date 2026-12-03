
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
const P=()=>root.__XenSpectralPaintCore,SPEC=()=>root.__XenWaveSpectral;
const RENDER_CACHE_BYTES=48*1024*1024;
const MAX_SEC=20,MIN_SEC=.25,TICK_MS=30,TAU=Math.PI*2;
const svg=(body,w=20)=>`<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="${w}" height="${w}" fill="none">${body}</svg>`;
const ICONS={
 select:'<svg aria-hidden="true" focusable="false" viewBox="0 0 22 18" width="22" height="19" fill="none"><rect x="2" y="3" width="14" height="12" rx="1.5" fill="rgba(168,85,247,.25)" stroke="#c084fc" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M13 8.5l6.5 4-2.8.7 1.6 3.1-1.2.6-1.6-3.1-2.1 2Z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/></svg>',
 brush:svg('<path d="M16.5 3.5 9 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 10.7c-2.2-.2-3.8 1.4-3.6 3.6-.1 1.2-.9 2-2.3 2.3 2.8 1.4 6.6.6 7.6-2.3Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'),
 partial:svg('<path d="M2 15.5h16M2 11.5h16M2 3.5h16" stroke="currentColor" stroke-width="1" opacity=".35"/><path d="M2 7.8c3 0 4-.9 6.5-.9S13 8 18 7.2" stroke="#facc15" stroke-width="2" stroke-linecap="round"/><circle cx="9.5" cy="7" r="2.2" fill="#facc15"/>'),
 livegrid:svg('<path d="M2.5 5h15M2.5 10h15M2.5 15h15" stroke="currentColor" stroke-width="1.2" opacity=".35"/><path d="M2.5 5h15M2.5 15h15" stroke="#67e8f9" stroke-width="1.45" opacity=".88"/><path d="M6.5 2.5v15M13.5 2.5v15" stroke="currentColor" stroke-width="1.1" opacity=".28"/><circle cx="6.5" cy="15" r="2.2" fill="#67e8f9"/><circle cx="10.2" cy="10" r="2.2" fill="#facc15"/><circle cx="13.5" cy="5" r="2.2" fill="#67e8f9"/>'),
 timbre:svg('<path d="M2 15.5c3-6 6-8.5 9-8.5s4.6 2 7 1.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M5 11.2v3.6M8 8.6v3.4M11 7.3v2.8M14 7.7v2.1M17 7.9v1.4" stroke="#f9a8d4" stroke-width="1.3" stroke-linecap="round"/>'),
 line:svg('<path d="M4 15.5 16 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="4" cy="15.5" r="1.9" fill="#67e8f9"/><circle cx="16" cy="4.5" r="1.9" fill="#67e8f9"/>'),
 harmonic:svg('<path d="M3 16.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 12.5h11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".85"/><path d="M3 9h8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".7"/><path d="M3 6h6.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/><path d="M3 3.5h5" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".4"/>'),
 noise:svg('<g fill="currentColor"><circle cx="4" cy="5" r="1.1"/><circle cx="9" cy="3.5" r=".9" opacity=".7"/><circle cx="14.5" cy="5.5" r="1.2"/><circle cx="6.5" cy="9" r=".9" opacity=".8"/><circle cx="11.5" cy="9.5" r="1.1"/><circle cx="16.5" cy="10.5" r=".8" opacity=".6"/><circle cx="3.5" cy="13" r="1" opacity=".7"/><circle cx="8.5" cy="14" r="1.2"/><circle cx="13.5" cy="14.5" r=".9" opacity=".75"/><circle cx="6" cy="17" r=".8" opacity=".55"/><circle cx="16" cy="16.5" r="1.1"/></g>'),
 formant:svg('<path d="M2 15c2.2 0 2.6-9 5-9s2.6 6 4.6 6 2.4-4 3.8-4 1.6 7 2.6 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 17.5h16" stroke="currentColor" stroke-width="1" opacity=".4"/>'),
 phase:svg('<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.3" opacity=".55"/><path d="M10 10 15.6 5.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 3a7 7 0 0 1 6.6 4.7" stroke="#67e8f9" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/>'),
 width:svg('<path d="M10 4v12" stroke="currentColor" stroke-width="1.2" opacity=".45" stroke-dasharray="2 2"/><path d="M7.5 10H2.5M4.6 7.6 2.3 10l2.3 2.4M12.5 10h5M15.4 7.6l2.3 2.4-2.3 2.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'),
 freeze:svg('<path d="M10 2v16M3.1 6l13.8 8M3.1 14l13.8-8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M8 3.6 10 5.4l2-1.8M8 16.4l2-1.8 2 1.8" stroke="#bae6fd" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>'),
 loupe:svg('<path d="M4 9a6 6 0 1 1 9.4 4.9c-1 .7-1.4 1.6-1.4 2.6a2 2 0 0 1-3.8.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M7 9a3 3 0 1 1 4.6 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/><path d="M15.5 3.5l2 -1.5M16.5 7h2.3" stroke="#67e8f9" stroke-width="1.3" stroke-linecap="round"/>',19),
 donor:'<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28" width="20" height="20" fill="none" stroke="#f9a8d4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4c0 6 12 6 12 12s-12 6-12 12"/><path d="M20 4c0 6-12 6-12 12s12 6 12 12" opacity=".75"/><line x1="10" y1="8" x2="18" y2="8" stroke="#f8fafc" stroke-width="1.6" opacity=".85"/><line x1="9" y1="14" x2="19" y2="14" stroke="#f8fafc" stroke-width="1.6" opacity=".85"/><line x1="10" y1="20" x2="18" y2="20" stroke="#f8fafc" stroke-width="1.6" opacity=".85"/></svg>',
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
 ['timbre','c','Timbre · C — paints the timbre of a capture or stamp along your stroke; its fundamental follows the pointer (Shift: constant pitch) · R captures · Alt carves it out'],
 ['harmonic','a','Harmonic · A — a fundamental with its overtones at their own pitches (Partials, Roll-off) · Alt cuts the overtone series'],
 ['noise','n','Noise · N — paints noise without a pitch · Alt attenuates'],
 ['spray','s','Spray · S — sprays grains of energy while held (Density) · Alt sprays holes'],
 ['formant','f','Vowel · F — shapes the sound with the formants of a vowel (a e i o u) · Alt: the opposite'],
 ['stamp','t','Stamp · T — places a spectral stamp (Forge library, Atlas 2026, or capture one with R / right-click to clear & capture) · Soft: feathered edges · Cut / Alt-capture: cut out · ←→ width · ↑↓ height · Q/E rotate · wheel size · Shift: original pitch · Alt carves'],
 ['donor','u','Donor · U — mixes the timbre of a donor (Donor Library incl. Dual Donor hybrids, the last Forge donor, or another place of this song: R) into the existing sound, exactly where you paint · Resonance · Texture · Morph · Replace · Motion · Alt takes it back'],
 ['clone','q','Clone · Q — Alt-click sets the source; paint copies what is there, shifted in time AND frequency (aligned: the offset stays) · Heal: fills from right next to the brush (clicks, coughs, stray tones)'],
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
 ['morph','m','Morph · M — reshape the spectrum like an image; the sound follows (Phase-Warp)']];
const toolName=id=>TOOLS.find(t=>t[0]===id)[2].split(/ · | — /)[0];
/* tools that paint energy (add + grain); with Alt they cut instead */
const ADD_TOOLS=new Set(['line','harmonic','noise','spray','stamp','timbre']);
const FIELD_OF={blur:'blur',dodge:'dodge',smear:'smear',threshold:'gate',phase:'phase',width:'width',freeze:'freeze'};
const ENGINES=[['phase-warp','Precise','Phase-Warp: untouched cells stay exact; shifted partials keep their shape and coherent phase (Laroche/Dolson); transients stay sharp; L+R keeps the stereo phase'],
 ['painterly','Painterly','Painterly: the same shapes, but the phase is re-negotiated by Fast Griffin-Lim (warm start from Phase-Warp) — softer attacks, a smoother, floating texture. Slower to compute.']];
const MORPHS=[['push','Push','Drag: the spectrum under the brush follows the pointer in time and frequency (Shift: frequency only)'],
 ['expand','Expand','Hold: spreads the partials apart around the brush centre (upper ones up, lower ones down) · Alt = Pinch'],
 ['pinch','Pinch','Hold: pulls the partials together towards the brush centre · Alt = Expand'],
 ['shear','Shear','Hold: tilts the partials — later time goes up, earlier goes down (a glide) · Alt = the other way'],
 ['relax','Relax','Hold: lets the morph under the brush flow back to the original']];
/* vowel formants (Hz, relative level) — Peterson/Barney-like averages */
const VOWELS={a:[[730,1],[1090,.75],[2440,.45]],e:[[530,1],[1840,.8],[2480,.5]],i:[[270,1],[2290,.7],[3010,.5]],o:[[570,1],[840,.8],[2410,.35]],u:[[300,1],[870,.6],[2240,.3]]};
/* effects of the offline chain offered as FX brushes (English names; the chain's registry gives the parameters) */
const FX_BRUSHES=[['overdrive','Overdrive'],['hardDistortion','Hard Clip'],['fuzz','Fuzz'],['ampCrunch','Amp Crunch'],['wavefolder','Wavefolder'],['distortion','Saturation'],
 ['flanger','Flanger'],['chorus','Chorus'],['phaser','Phaser'],['tremolo','Tremolo'],['delay','Delay'],['reverb','Reverb'],['materialResonator','Material Resonator'],['tuningResonator','Tuning Resonator']];
const FX_PARAM_EN={'Drive':'Drive','Tone':'Tone','Bias':'Bias','Gate':'Gate','LFO-Frequenz':'Rate','Modulationstiefe':'Depth','Rückkopplung':'Feedback','Basisdelay':'Delay','Delayzeit':'Time','Raumgröße':'Room','Höhendämpfung':'Damping','Fold drive':'Fold','Shape sine ↔ triangle':'Shape','Memory (ring time)':'Ring','Pitch set':'Set','Material':'Material'};
/* rhythm (time structure) of a brush: the strength is multiplied by a pattern over time — Taktometer steps, an LFO, or the material itself */
const RHYTHM_TOOLS=new Set(['gradient','brush','line','timbre','harmonic','noise','spray','formant','donor','fx','dodge','blur','smear','phase','width','freeze','threshold','eraser','morph']);
const STEPS=[['1','1 bar'],['1/2','½'],['1/4','¼'],['1/8','⅛'],['1/16','1/16'],['1/8T','⅛T'],['1/16T','1/16T']];
const STEP_BEATS={'1':0,'1/2':2,'1/4':1,'1/8':.5,'1/16':.25,'1/8T':1/3,'1/16T':1/6};
const STAMP_MIN=.2,STAMP_MAX=4,ROT_STEP=Math.PI/32;
/* live instances, so the host loop can ask for the preview of its asset */
const live=new Set();
const chansOf=a=>a?.channelCount>1&&a.leftSamples&&a.rightSamples?[a.leftSamples,a.rightSamples]:[a?.monoSamples||a?.leftSamples].filter(Boolean);
/** smooth brush profile: 1 inside the hard core, smoothstep to 0 at the rim (d = distance / radius) */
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
/* tools with a round tip (shape, angle, flow apply); time-only tips: the tip profile acts along time */
const TIP_TOOLS=new Set(['clone','donor','fx','brush','noise','dodge','blur','smear','threshold','phase','width','freeze','eraser','morph']),TIME_TIP_TOOLS=new Set(['formant','timbre']);
/* below 100 % flow the strength builds up while painting over the same place or holding still (airbrush) */
const AIR_TOOLS=new Set(['donor','fx','brush','noise','dodge','blur','smear','threshold','phase','width','freeze','eraser','formant','timbre']);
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

let _spInstSeq=0;
class SpectralPaint{
 constructor(editor){
  this._instId=++_spInstSeq;
  const saved=loadSpaintPrefs();
  this.ed=editor;this.tool='select';
  this.engine=typeof saved?.engine==='string'?saved.engine:'phase-warp';
  this.morphMode=['push','expand','pinch','shear','swirl'].includes(saved?.morphMode)?saved.morphMode:'push';
  this.morphAxis=['free','vert','horiz'].includes(saved?.morphAxis)?saved.morphAxis:'free';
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
  this.penPressure=typeof saved?.penPressure==='boolean'?saved.penPressure:true;
  this.gradTool=typeof saved?.gradTool==='string'?saved.gradTool:'fx';
  const defRhy={mode:'off',step:'1/8',len:8,pattern:[1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0],duty:.6,soft:.15,lfoSteps:4,shape:'sine',depth:1,follow:'onset'};
  this.rhythm=saved?.rhythm&&typeof saved.rhythm==='object'?{...defRhy,...saved.rhythm,pattern:Array.isArray(saved.rhythm.pattern)&&saved.rhythm.pattern.length===16?saved.rhythm.pattern.map(v=>v?1:0):defRhy.pattern}:defRhy;
  this.donors=new Map();this.donorSlot=null;this.donorMode='fuse';this.donorLib=[];this.donorLastId=null;this.donorActiveId=null;this.forgeActiveDonor=null;this.donorLibOpen=false;this._donorAccessUnsub=null;this.donorPreviewNode=null;this.donorPreviewKey=null;this.donorPreviewToken=0;this.donorPreviewCache=new Map();this.donorPopover=null;this.fxType='overdrive';this.fxUserPickedQuick=false;this.fxParams={};this.pSel=new Set();this.pLane=0;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.pEdo='12';this.pEdit=null;
  this.profile=typeof saved?.profile==='string'&&PROFILE_FN[saved.profile]||saved?.profile==='custom'?saved.profile:'smooth';
  this.curve=Array.isArray(saved?.curve)&&saved.curve.length===6&&saved.curve.every(Number.isFinite)?saved.curve.map(v=>clamp(v,0,1)):[1,.92,.72,.45,.18,0];
  this.roundness=Number.isFinite(saved?.roundness)?clamp(saved.roundness,.1,1):1;
  this.angle=Number.isFinite(saved?.angle)?clamp(Math.round(saved.angle),-90,90):0;
  this.flow=Number.isFinite(saved?.flow)?clamp(saved.flow,.05,1):1;
  this.stampLib=[];this.stampAtlas=null;this.captures=[];this.stamp=null;this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.stampPhase='stamping';
  this.stampSoft=Number.isFinite(saved?.stampSoft)?clamp(saved.stampSoft,0,1):.25;
  this.stampCut=typeof saved?.stampCut==='boolean'?saved.stampCut:false;
  this._lastPrefsRaw='';
  this.arrowHold={};
  this.session=null;this.undoStack=[];this.redoStack=[];this._strokeIdSeq=0;this.stroke=null;this.hover=null;this.frame=0;this.tick=0;this.bypassPreview=false;this.gridCache=null;this.gridPreviewNode=null;
  this.worker=null;this.workerFailed=false;this.workerBusy=false;this.renderQueued=false;this._queuedResolvers=[];this.job=0;this.renderTimer=0;this.pending=null;
  this.onHover=e=>{if(this.loupeOn){this.loupeMove(e.clientX,e.clientY);if(!this.painting()){this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};this.requestDraw()}}if(!this.painting())return;this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};this.syncMorphStarCursor();this.requestDraw()};
  this.onLeave=()=>{this.loupeStop();if(this.hover){this.hover=null;this.syncMorphStarCursor();this.requestDraw()}};
  this.onWheel=e=>{this.wheel(e)};
  this.onKeyUp=e=>{delete this.arrowHold[e.key];if(e.key==='Shift'&&this.hover&&this.hover.shift){this.hover.shift=false;this.syncMorphStarCursor();this.requestDraw()}};
  this.onKeyDown=e=>{
   if(e.key==='Shift'&&this.hover&&!this.hover.shift){this.hover.shift=true;this.syncMorphStarCursor();this.requestDraw()}
   /* H (loupe) also works while the focus is still on a button of the spectral tools — as long as the pointer is over the spectrum */
   if(String(e.key).toLowerCase()==='h'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&this.spectral()&&this.ed.overlay&&this.hover&&!/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName)&&!e.target?.isContentEditable){e.preventDefault();e.stopImmediatePropagation();this.setLoupe(!this.loupeOn);return}
   this.stampKeyScope(e)};
  this.onDonorLibChanged=()=>{this.loadDonorLib()};
  this.onDonorLibState=e=>{this.donorLibOpen=!!e?.detail?.open;this.donorLibBtn?.setAttribute('aria-pressed',String(this.donorLibOpen))};
  root.addEventListener?.('xensonar:donor-library-changed',this.onDonorLibChanged);
  root.addEventListener?.('xensonar:forge:donor-library-state',this.onDonorLibState);
  this.attachDonorAccess();
  const c=editor.options.detailCanvas;c?.addEventListener('pointermove',this.onHover);c?.addEventListener('pointerleave',this.onLeave);c?.addEventListener('wheel',this.onWheel,{passive:false});
  this.listenKeys(!!editor.keysOn);/* FORGE-SLEEP-01: the window key listeners live only while the editor listens (not while the Forge is parked) */
  live.add(this);
 }
 listenKeys(on){on=!!on;if(this.keysOn===on)return;this.keysOn=on;const m=on?'addEventListener':'removeEventListener';root[m]?.('keyup',this.onKeyUp);root[m]?.('keydown',this.onKeyDown,true);if(!on){this.arrowHold={};this.loupeStop()}}
 /* ---------- state ---------- */
 spectral(){return root.__XenWaveUIW01?.viewMode?.()==='spectral'}
 painting(){return this.tool!=='select'&&this.tool!=='livegrid'&&this.spectral()&&!!this.ed.overlay&&this.ed.activeWorkspace!=='scratch'}
 get dirty(){return !!this.session&&this.undoStack.length>0&&!this.undoStack[this.undoStack.length-1]?.cleared}
 activeStrokeCount(){let n=0;for(let i=this.undoStack.length-1;i>=0;i--){if(this.undoStack[i]?.cleared)break;n++}return n}
 canUndo(){return this.undoStack.length>0}
 hasPreview(){return !!this.session?.preview&&this.dirty&&!this.bypassPreview}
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
  this.ed.options.onViewChange?.();
  this.ed.setStatus(next?'A/B Compare: hearing Original audio (open spectral strokes bypassed · click A/B or press \\ to return).':'A/B Compare: hearing open Spectral edits.');
  this.sync();this.requestDraw();
  return next;
 }
 fv(){return this.ed.freqView||{lo:0,hi:1}}
 setTool(tool){
  if(!TOOLS.some(t=>t[0]===tool))return;
  this.tool=tool;
  if(tool!=='select'&&!this.spectral())this.ed.setViewMode('spectral');
  if(tool==='stamp'||tool==='timbre')this.loadStamps();if(tool==='fx'||tool==='gradient')this.fillFxSelect(true);if(tool==='donor'||tool==='gradient')this.loadDonorLib();if(tool==='livegrid')this.refreshGridStatus?.();
  this.ed.setStatus(tool==='select'?'Select / Mask: the purple mask and Golden Move work as usual; spectral edits stay until Apply or Clear.':tool==='livegrid'?'Live Room Grid: select any chord or song section with the purple mask (or Taktometer), choose preset & options below the wave, then Preview or Apply.':TOOLS.find(t=>t[0]===tool)[2]+'. Paint anywhere; the sound is computed in a window of up to '+MAX_SEC+' s around the brush. Alt + wheel zooms the frequency axis.');
  this.sync();this.requestDraw();
  if(tool==='fx')this.prewarmFx();
  if(tool==='donor'&&this.session&&this.worker){this.requestSkeleton(this.session);if(this.donorSlot)this.sendDonorSlot(this.session,this.donorSlot)}
 }
 /* ---------- UI: tools (+ vertical zoom) in the Loop Mask header, parameters between Taktometer and editor ---------- */
 mount(){
  const ed=this.ed,canvas=ed.options.detailCanvas;if(!canvas||!ed.overlay)return;
  if(!this.toolsEl)this.toolsEl=this.buildTools();
  if(!this.bar)this.bar=this.buildParams();
  const slot=canvas.parentElement?.querySelector('[data-xwe-spectral-tools-slot]')||canvas.previousElementSibling?.querySelector?.('[data-xwe-spectral-tools-slot]');
  if(slot){if(this.toolsEl.parentElement!==slot)slot.replaceChildren(this.toolsEl)}
  else if(this.toolsEl.parentElement!==this.bar)this.bar.prepend(this.toolsEl);/* host without the slot: tools lead the parameter row */
  const host=ed.overlay.parentElement;
  if(host&&this.bar.parentElement!==host)host.insertBefore(this.bar,ed.overlay);
  this.sync();
 }
 buildTools(){
  const wrap=$('div',{class:'xwe-paint-head','data-xwe-paint-tools':'true'});
  const tools=$('div',{class:'xwe-paint-tools',role:'group','aria-label':'Spectral tools'});
  for(const [id,,title] of TOOLS){
   const b=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-paint-tool':id,'aria-label':title.split(' — ')[0],title,'aria-pressed':'false',onclick:()=>this.setTool(this.tool===id&&id!=='select'?'select':id)});
   if(id==='morph')b.addEventListener('dblclick',e=>{e.preventDefault();if(this.tool!=='morph')this.setTool('morph');this.cycleMorphCursor()});
   b.innerHTML=iconFor(id);if(FORGE_ICON[id]&&root.__XenForgeToolIcons)b.dataset.xweForgeIcon='true';
   if(id==='partial'||id==='brush'||id==='stamp'||id==='donor'||id==='eraser')tools.append($('span',{class:'xwe-paint-sep','aria-hidden':'true'}));
   tools.append(b);
  }
  const zoom=$('div',{class:'xwe-paint-tools xwe-paint-zoom',role:'group','aria-label':'Frequency zoom','data-xwe-freq-zoom':'true'});
  const zb=(icon,label,fn)=>{const b=$('button',{type:'button',class:'xwe-paint-tool','aria-label':label,title:label,onclick:fn});b.innerHTML=ICONS[icon];return b};
  this.zoomLabel=$('span',{class:'xwe-paint-zoom-label','aria-live':'polite'});
  this.loupeBtn=$('button',{type:'button',class:'xwe-paint-tool','data-xwe-loupe':'true','aria-pressed':'false','aria-label':'Listening loupe',title:'Listening loupe · H — hear what lies under the brush before you paint: a short loop around the pointer, band-passed to the brush\'s frequency range (the sound as it is now, with open strokes)',onclick:()=>this.setLoupe(!this.loupeOn)});this.loupeBtn.innerHTML=ICONS.loupe;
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
  this.phaseModes=seg([['whisper','Whisper','Scatters the phase every frame: the same colour without a steady pitch'],['robot','Robot','Pulls the phase straight every frame: a buzzing, metallic voice at the hop rate']],'phaseMode','data-xwe-phase-mode','Phase mode');
  this.cloneModes=seg([['clone','Clone','Clone: Alt-click a source, then paint — the content of the source (shifted by the same offset in time and frequency) appears under the brush'],['heal','Heal','Heal: fills the brush with what is right next to it in time (left of the brush; Alt: right) — for clicks, coughs and stray tones']],'cloneMode','data-xwe-clone-mode','Clone mode');
  this.vowelSeg=seg(Object.keys(VOWELS).map(v=>[v,v,'Vowel '+v+': formants '+VOWELS[v].map(f=>f[0]).join(' / ')+' Hz']),'vowel','data-xwe-vowel','Vowel');
  this.stampGroup=this.buildStampGroup();
  this.gradSelect=$('select',{class:'xwe-paint-select','data-xwe-grad-tool':'true',title:'Which effect the gradient lays down (with that tool\'s current settings)'});
  for(const [v,l] of [['fx','FX Brush'],['donor','Donor'],['brush','Brush'],['eraser','Eraser'],['dodge','Dodge / Burn'],['blur','Blur / Sharpen'],['smear','Delay Smear'],['phase','Phase'],['width','Width'],['freeze','Freeze'],['threshold','Threshold'],['formant','Vowel']])this.gradSelect.append($('option',{value:v},l));
  this.gradSelect.addEventListener('change',()=>{this.gradTool=this.gradSelect.value;this.gradSelect.blur();if(this.gradTool==='fx')this.fillFxSelect();if(this.gradTool==='donor')this.loadDonorLib();this.sync()});
  this.tipGroup=this.buildTipGroup();this.partialGroup=this.buildPartialGroup();this.liveGridGroup=this.buildLiveGridGroup();this.fxGroup=this.buildFxGroup();this.donorGroup=this.buildDonorGroup();this.rhythmGroup=this.buildRhythmGroup();
  ctx.append(this.cloneModes,this.gradSelect,this.donorGroup,this.fxGroup,this.partialGroup,this.liveGridGroup,this.brushModes,this.eraserModes,this.morphModes,this.morphAxes,this.phaseModes,this.vowelSeg,this.stampGroup);
  const slider=(label,key,min,max,scale,fmt,title)=>{const wrap=$('label',{class:'xwe-paint-slider',title,'data-xwe-paint-slider':key}),input=$('input',{type:'range',min,max,step:1,'data-xwe-paint-param':key}),out=$('span',{class:'xwe-paint-value'});
   input.value=String(Math.round(this[key]*scale));out.textContent=fmt(this[key]);
   input.addEventListener('input',()=>{this[key]=Number(input.value)/scale;out.textContent=fmt(this[key]);if(key==='roundness')this.syncSliderStates();this.savePrefs();this.requestDraw()});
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
  this.abBtn=$('button',{type:'button',class:'xwe-paint-ab','data-xwe-paint-ab':'true','aria-pressed':'false',title:'A/B compare: toggle between your open spectral edits and the untouched original audio (key: \\)',onclick:()=>this.toggleBypass()},'A/B');
  this.undoBtn=$('button',{type:'button',title:'Undo last spectral stroke (or restore Clear) · Ctrl+Z','aria-label':'Undo stroke',onclick:()=>this.undo()},'↶');
  this.redoBtn=$('button',{type:'button',title:'Redo spectral stroke · Ctrl+Shift+Z','aria-label':'Redo stroke',onclick:()=>this.redo()},'↷');
  this.clearBtn=$('button',{type:'button',title:'Clear open spectral strokes (reversible with Undo / Ctrl+Z)','onclick':()=>this.clear()},'Clear');
  this.applyBtn=$('button',{type:'button',class:'xwe-paint-apply',title:'Commit open spectral strokes into the Wave Editor audio as one undoable step (keeps Offline Effect Chain intact)','data-xwe-paint-apply':'true',onclick:()=>this.apply()},'Apply Spectral');
  act.append(this.abBtn,this.undoBtn,this.redoBtn,this.clearBtn,this.applyBtn);
  bar.append(this.toolNameEl,ctx,params,engine,this.info,act);return bar;
 }
 /** KEY-GRID-01/02/03: Live Room Harmony Grid controls directly under the Wave inside the Spectral Paint bar */
 buildLiveGridGroup(){
  const ed=this.ed;
  const g=$('div',{class:'xwe-paint-livegrid','data-xwe-live-grid-group':'true'});
  const liveGridOpts=()=>{
   const v=this.gridVoicing?.value||'keep';
   return {
    mapMode:this.gridMapMode?.value||'snap',
    spread:v==='spread1'?1:v==='spread2'?2:v==='tight1'?-1:v==='tetradSpread'?1:0,
    addVoice:v==='tetrad'||v==='tetradSpread',
    rootSource:this.gridRootSource?.value||'song',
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
   ['tune','Tune','Snap each voice cleanly to the nearest open Live Room grid step (keeps original chord voicing)','snap','keep'],
   ['mode','Mode Shift','Map detected source scale degrees order-preservingly onto the Live Room mode (e.g. Phrygian → Lydian, Minor → Major)','degree','keep'],
   ['open','Open Chord','Anchor the bass voice and spread upper chord voices upward across open Live Room grid steps','snap','spread1'],
   ['tetrad','+ Tetrad','Transform triads into 4-voice chords by synthesizing a missing color tone (7th/6th/9th) from the recording\'s own harmonic stems','snap','tetrad'],
  ];
  const presetBtns=[];
  const syncHarmonyPresets=()=>{
   const m=this.gridMapMode?.value||'snap',v=this.gridVoicing?.value||'keep';
   for(const [btn,pm,pv] of presetBtns)btn.setAttribute('aria-pressed',String(m===pm&&v===pv));
  };
  for(const [id,lbl,tip,pm,pv] of PRESETS){
   const b=$('button',{type:'button','data-xwe-live-grid-preset':id,'aria-pressed':'false',title:tip,onclick:()=>{
    if(this.gridMapMode)this.gridMapMode.value=pm;
    if(this.gridVoicing)this.gridVoicing.value=pv;
    if(this.gridStrength)this.gridStrength.value='100';
    syncHarmonyPresets();refreshGridStatus();
   }},lbl);
   presetBtns.push([b,pm,pv]);presetsRow.append(b);
  }
  this.gridStrength=$('select',{class:'xwe-paint-select','data-xwe-live-grid-strength':'true',title:'How far the notes move onto the grid (100 % = exact)'});
  for(const v of [100,75,50,25])this.gridStrength.append($('option',{value:String(v)},v+' %'));
  this.gridMapMode=$('select',{class:'xwe-paint-select','data-xwe-live-grid-map':'true',title:'Nearest step: snaps each voice to the closest open grid step (with chord collision avoidance). Mode map: maps detected source scale degrees order-preservingly onto the target Live Room mode (e.g. Phrygian → Lydian, Minor → Major).'});
  for(const [val,lbl] of [['snap','Nearest step'],['degree','Mode map (Scale → Scale)']])this.gridMapMode.append($('option',{value:val},lbl));
  this.gridVoicing=$('select',{class:'xwe-paint-select','data-xwe-live-grid-voicing':'true',title:'Voicing: keep chord spacing, spread upper chord voices across open grid steps, or synthesize a missing 4th chord voice (Triad → Tetrad) from the recording\'s own harmonic stems.'});
  for(const [val,lbl] of [['keep','Keep voicing'],['spread1','Spread +1 step'],['spread2','Spread +2 steps'],['tight1','Tighten −1 step'],['tetrad','+ 4th voice (Tetrad)'],['tetradSpread','+ 4th & Spread']])this.gridVoicing.append($('option',{value:val},lbl));
  this.gridRootSource=$('select',{class:'xwe-paint-select','data-xwe-live-grid-root':'true',title:'Song root: analysed automatically from the selection (works from 0.5 s up). Live Room root: anchors directly to the Live Room\'s root frequency.'});
  for(const [val,lbl] of [['song','Song root'],['live','Live Room root']])this.gridRootSource.append($('option',{value:val},lbl));
  for(const sel of [this.gridStrength,this.gridMapMode,this.gridVoicing,this.gridRootSource])sel.addEventListener('change',syncHarmonyPresets);
  ed.gridStrength=this.gridStrength;ed.gridMapMode=this.gridMapMode;ed.gridVoicing=this.gridVoicing;ed.gridRootSource=this.gridRootSource;
  const field=(lbl,el)=>{const w=$('label',{class:'xwe-livegrid-field'});w.append($('span',{class:'xwe-paint-label'},lbl),el);return w};
  this.gridPreviewBtn=$('button',{type:'button',class:'xwe-grid-preview-btn','data-xwe-live-grid-preview':'true','aria-pressed':'false',title:'Non-destructive audition of the Live Room Grid harmony transform on the purple selection (does not modify audio; Apply immediately reuses this render)',onclick:()=>this.previewLiveGrid(this.gridApplyElement,Number(this.gridStrength?.value||100)/100,liveGridOpts())},'▶ Preview');
  this.gridApplyBtn=$('button',{type:'button',class:'xwe-paint-apply xwe-livegrid-apply','data-xwe-live-grid':'true',title:'Retunes and re-harmonizes the purple selection (down to 0.5 s chords or a whole song part) onto the Live Room grid: tuning, mode and mute pattern. Carves moved source partials cleanly, supports Mode Map (e.g. Phrygian → Lydian, Minor → Major), Voicing Spread, and Triad → Tetrad (+ 4th voice). One undoable edit.',onclick:()=>this.applyLiveGrid(this.gridApplyElement,Number(this.gridStrength?.value||100)/100,liveGridOpts())});
  this.gridApplyBtn.append($('span',{class:'xwe-chromatic-label'},'Apply Live Room Grid'));
  this.gridApplyElement=$('span',{class:'xwe-livegrid-result xwe-hidden','data-xwe-live-grid-result':'true','aria-live':'polite'});
  ed.gridPreviewButton=this.gridPreviewBtn;ed.gridApplyButton=this.gridApplyBtn;ed.gridApplyElement=this.gridApplyElement;
  g.append(this.gridStatusBadge,presetsRow,field('Strength',this.gridStrength),field('Mapping',this.gridMapMode),field('Voicing',this.gridVoicing),field('Root',this.gridRootSource),this.gridPreviewBtn,this.gridApplyBtn,this.gridApplyElement);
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
  return JSON.stringify(rawList.map(n=>({
   id:n.id,type:n.type,en:n.enabled!==false,p:n.params||{},a:n.automation||{},
   eq:n.type==='liveRoomEQ'&&eqBridge?eqBridge.get(n.eqSourceKey):null
  })));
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
    if(s.fields['fx:'+slot])painted.push(slot);
   }
   if(painted.length){for(const slot of painted)this.fxChanged(slot)}
   else if(this.tool==='fx'&&this.isChainFx(this.fxType))this.prewarmFx();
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
 fxChanged(type){const s=this.session;if(!s)return;const hasPainted=Object.keys(s.fields).some(k=>k==='fx:'+type||(type==='__chain__'&&(k==='fx:__chain__'||k==='fx:__stage__')));if(!hasPainted)return;if(this.fxTimer)root.clearTimeout(this.fxTimer);this.fxTimer=root.setTimeout(()=>{this.fxTimer=0;if(this.session!==s)return;s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0)},180)}
 fxKey(type){if(this.isChainFx(type))return type+'|'+this.chainSignature(type);return type+'|'+JSON.stringify(this.fxValues(type))}
 /** the processed versions of the session window for every painted effect; null when all are ready, else a promise (true = ready) */
 wetsReady(){
  const s=this.session;if(!s)return null;s.wetKey||(s.wetKey={});s.wetJobs||(s.wetJobs={});
  const need=Object.keys(s.fields).filter(n=>n.startsWith('fx:')).map(n=>n.slice(3)).filter(t=>s.wetKey[t]!==this.fxKey(t));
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
    s.wetKey[type]=key;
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
 gridRange(){
  const ed=this.ed,doc=ed.doc,sr=doc.sampleRate,sel=doc.selection;let a=sel.start,b=sel.end,note='';
  if(b-a<sr*.5){a=0;b=doc.frames}
  const asset=ed.committedAsset||ed.source?.sourceAsset,ex=asset&&root.__xenSongPartsExport?.(asset,doc.frames/sr),parts=(ex?.parts||[]).map(p=>({s:Math.round(p.s*sr),e:Math.round(p.e*sr),l:p.l||p.n||''}));
  if(parts.length){const ov=parts.map(p=>({p,o:Math.max(0,Math.min(b,p.e)-Math.max(a,p.s))})).filter(x=>x.o>0);
   if(ov.length>1){const best=ov.sort((x,y)=>y.o-x.o)[0].p;a=Math.max(a,best.s);b=Math.min(b,best.e);note=`The mask spans ${ov.length} song parts: only part ${best.l||''} (${(a/sr).toFixed(2)}–${(b/sr).toFixed(2)} s) is transformed — one part at a time.`}}
  const max=Math.round(180*sr);if(b-a>max){b=a+max;note+=(note?' ':'')+'At most 3 minutes at once.'}
  return {a,b,note};
 }
 async playPreviewBuffer(channels,sr,onEnded){
  const AC=root.AudioContext||root.webkitAudioContext;
  if(!AC)return null;
  const wasCold=!this.ed.audioContext||this.ed.audioContext.state!=='running';
  const ctx=this.ed.audioContext||(this.ed.audioContext=new AC());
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
   node.connect(fade);fade.connect(stopFade);stopFade.connect(ctx.destination);node.__fade=fade;node.__stopFade=stopFade;node.__ctx=ctx;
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
    stopFade.gain.linearRampToValueAtTime(0,t0+.012);node.stop(t0+.018);
    root.setTimeout(()=>{try{node.disconnect()}catch{}try{fade?.disconnect()}catch{}try{stopFade.disconnect()}catch{}},80);
    return;
   }catch{}
  }
  try{node.stop()}catch{}try{node.disconnect()}catch{}try{fade?.disconnect()}catch{}try{stopFade?.disconnect()}catch{}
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
  btn.textContent=playing?'■ Stop':'▶ Preview';
  btn.setAttribute('aria-pressed',String(playing));
 }
 stopGridPreview(abortJob=true){
  this.gridPreviewToken=(this.gridPreviewToken||0)+1;
  if(abortJob&&this.gridJob){try{this.gridJob.abort()}catch{}}
  if(this.gridPreviewNode){const nd=this.gridPreviewNode;this.gridPreviewNode=null;this.softStopPreviewNode(nd)}
  this.syncGridPreviewUI();
 }
 gridCacheKey(doc,a,b,grid,strength,mapMode,spread,addVoice,rootSource){
  return [doc.id,doc.revision,doc.frames,doc.sampleRate,a,b,grid.tuningLabel,grid.modeLabel,grid.period,grid.rootHz,grid.allowed.join(','),Math.round(strength*1000),mapMode,spread,addVoice?1:0,rootSource,this.engine].join('|');
 }
 async computeLiveGrid(out,strength,opts,abort,forPreview){
  const ed=this.ed,doc=ed.doc,show=t=>{if(out){out.classList.remove('xwe-hidden');out.textContent=t}ed.setStatus(t.split('\n')[0])};
  const grid=root.__XenLiveGrid?.snapshot?.();
  if(!grid){show('No Live Room grid yet: open the Live Room once and choose a tuning / mode there.');return null}
  if(!grid.allowed.length){show(`The Live Room grid (${grid.tuningLabel} · ${grid.modeLabel}) has every step muted — nothing to snap to.`);return null}
  const sr=doc.sampleRate,{a,b,note}=this.gridRange();if(b-a<Math.round(sr*.5)){show('Select at least 0.5 seconds (or place the caret for the whole file / the part under it).');return null}
  const mapMode=opts.mapMode==='degree'?'degree':'snap',spread=Math.round(clamp(Number(opts.spread)||0,-2,2)),addVoice=!!opts.addVoice,rootSource=opts.rootSource==='live'?'live':'song';
  const key=this.gridCacheKey(doc,a,b,grid,strength,mapMode,spread,addVoice,rootSource);
  if(this.gridCache&&this.gridCache.key===key&&sameAudioDoc(this.gridCache.doc,doc)){
   return {...this.gridCache,cached:true};
  }
  const core=P(),C=Math.min(2,doc.channels.length);
  const e0=Math.max(0,a-core.N),e1=Math.min(doc.frames,b+core.N);
  const excerpt={start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))};
  let rootHz=0,rootName='',rootConf=1,sourceDegrees=null,rootDesc='';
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
   if(ed.doc!==doc)throw new DOMException('The audio changed during the analysis.','AbortError');
   const rt=res?.tonal&&!res.tonal.none?res.tonal.root:null;
   if(rt?.hz>0){
    rootHz=rt.hz;rootName=rt.name||'';rootConf=rt.confidence||0;
    if(res.tonal.degrees?.length>=2&&res.tonal.degreeCount>0){
     const pSrc=res.tonal.tuning?.[0]?.id==='13ED3'?1901.955:1200;
     sourceDegrees=res.tonal.degrees.map(d=>d*pSrc/res.tonal.degreeCount);
    }
    rootDesc=`song root ${rootName?rootName+' ':''}${rootHz.toFixed(2)} Hz (confidence ${Math.round(rootConf*100)} %)`;
   }else{
    const qAn=core.analyze(excerpt,sr,a,b),qEst=core.quickTonalEstimate?.(qAn,grid.period||1200);
    if(qEst?.rootHz>0){
     rootHz=qEst.rootHz;rootConf=qEst.confidence||0;sourceDegrees=qEst.degrees?.length>=2?qEst.degrees:null;
     rootDesc=`quick song root ${rootHz.toFixed(2)} Hz`;
    }
   }
   if(!(rootHz>0)){show('No clear root found in this range (no steady pitch lines). Try switching Root to “Live Room root”.');return null}
  }
  const g={rootHz,period:grid.period,allowed:grid.allowed,sourceDegrees};
  const extraTags=[mapMode==='degree'?'Mode map':'Nearest step',spread?`Spread ${spread>0?'+':''}${spread}`:'',addVoice?'+ 4th voice':''].filter(Boolean).join(' · ');
  const head=`Live Room grid ${grid.tuningLabel} · ${grid.modeLabel} (${grid.allowed.length}/${grid.steps.length} steps open${grid.bypassed?'; bypassed in Live Room, pattern still used':''}) · ${extraTags} on ${rootDesc}`;
  show(`${note?note+'\n':''}${head}\n${forPreview?'Rendering preview':'Retuning'} … 0 %`);
  const result=await this.runGridWorker({excerpt,sr,a,b,grid:g,strength,mapMode,spread,addVoice,engine:this.engine},abort.signal,f=>show(`${note?note+'\n':''}${head}\n${forPreview?'Rendering preview':'Retuning'} … ${Math.round(f*100)} %`));
  if(ed.doc!==doc)throw new DOMException('The audio changed during the transform.','AbortError');
  const pack={key,doc,a,b,C,sr,note,head,result,strength};
  this.gridCache=pack;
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
   const node=await this.playPreviewBuffer(chs,pack.sr,n=>{if(this.gridPreviewNode===n){this.gridPreviewNode=null;this.syncGridPreviewUI()}});
   if(!node){show('Audio playback is unavailable in this browser.');return}
   if(abort.signal.aborted||this.gridPreviewToken!==gTok||ed.overlay===null){try{node.stop();node.disconnect()}catch{}return}
   this.gridPreviewNode=node;this.syncGridPreviewUI();
   const st=pack.result.stats,addTxt=st.addedVoices?`, +${st.addedVoices} tetrad voice${st.addedVoices>1?'s':''}`:'';
   show(`${pack.note?pack.note+'\n':''}${pack.head}\nPreviewing ${(len/pack.sr).toFixed(2)} s (${st.moved}/${st.notes} notes moved, mean ${st.meanAbs.toFixed(0)} ct${addTxt}) — click Apply Live Room Grid to commit instantly.`);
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
   const channels=doc.channels.map((orig,c)=>{if(c>=C)return orig;const o=orig.slice();o.set(result.channels[c],a);return o});
   const edited=root.__XenWaveCoreW01.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:sr,selection:{...doc.selection}},{label:'Live Room grid'});
   this.gridCache=null;
   const st=result.stats,addTxt=st.addedVoices?`, +${st.addedVoices} tetrad voice${st.addedVoices>1?'s':''}`:'';
   await ed.publish(edited,`Live Room grid applied: ${st.moved} of ${st.notes} notes moved (mean ${st.meanAbs.toFixed(0)} ct${addTxt})`,{preserveChain:true,dirtyRange:{start:a,end:b}});
   ed.refreshGridStatus?.();
   show(`${note?note+'\n':''}${head}\n${st.moved} of ${st.notes} notes moved onto the grid (mean ${st.meanAbs.toFixed(0)} ct, strength ${Math.round(strength*100)} %${addTxt}). Undo takes it back.`);
  }catch(err){show(err?.name==='AbortError'?'Apply Live Room Grid canceled.':'Apply Live Room Grid failed: '+(err?.message||err))}
  finally{if(this.gridJob===abort)this.gridJob=null;if(lab)lab.textContent=label}
 }
 runGridWorker(msg,signal,onProgress){
  return new Promise((resolve,reject)=>{
   const body="self.onmessage=function(e){const d=e.data;try{const r=P.retuneRange(d.excerpt,d.sr,d.a,d.b,d.grid,{strength:d.strength,mapMode:d.mapMode,spread:d.spread,addVoice:d.addVoice,engine:d.engine,onProgress:function(p){self.postMessage({progress:p})}});self.postMessage({done:true,channels:r.channels,stats:r.stats},r.channels.map(function(c){return c.buffer}))}catch(err){self.postMessage({error:String(err&&err.message||err)})}};";
   const local=()=>{try{const r=P().retuneRange(msg.excerpt,msg.sr,msg.a,msg.b,msg.grid,{strength:msg.strength,mapMode:msg.mapMode,spread:msg.spread,addVoice:msg.addVoice,engine:msg.engine,onProgress});resolve(r)}catch(e){reject(e)}};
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
  const R=this.rhythm;if(R.mode!=='grid'&&R.mode!=='lfo')return;const doc=this.ed.doc,v=doc.viewport,span=Math.max(1,v.end-v.start),mt=this.meter(),step=this.stepFrames();if(step/span*W<3)return;
  ctx.save();const i0=Math.floor((v.start-mt.anchor)/step),i1=Math.ceil((v.end-mt.anchor)/step);
  for(let i=i0;i<=i1;i++){const x=(mt.anchor+i*step-v.start)/span*W,len=Math.max(1,R.len),on=R.mode==='lfo'||R.pattern[((i%len)+len)%len];
   if(R.mode==='grid'&&on){ctx.fillStyle='rgba(250,204,21,.07)';ctx.fillRect(x,0,step/span*W*R.duty,H)}
   ctx.fillStyle=on?'rgba(250,204,21,.45)':'rgba(250,204,21,.15)';ctx.fillRect(x,0,1*k,H)}
  ctx.restore();
 }
 /* ---------- Donor (U): a donor's timbre mixed into the existing sound ---------- */
 buildDonorGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-donorgroup',role:'group','aria-label':'Donor brush','data-xwe-donor-group':'true'});
  this.donorPlayBtn=$('button',{type:'button',class:'xwe-donor-play-btn','data-xwe-donor-preview':'true','aria-pressed':'false','aria-label':'Preview donor sample',title:'Play / Stop Donor sample preview (listen before or after choosing a donor)',onclick:()=>{
   if(this.donorPreviewNode){this.stopDonorPreview();return}
   const cur=this.currentDonorValue(),first=this.donorItems().flatMap(gr=>gr.items)[0]?.value;
   const target=cur||first;
   if(target)void this.previewDonor(target);
   else this.notice('No donor available yet — open Library, click From Mask, or Capture (R) first.',2500);
  }},'▶');
  this.donorPickerBtn=$('button',{type:'button',class:'xwe-donor-picker-btn','data-xwe-donor-picker':'true','aria-haspopup':'listbox','aria-expanded':'false',title:'Choose a Donor — each entry has a ▶ Play button so you can audition samples before selecting',onclick:()=>this.toggleDonorPopover()},'— choose a donor — ▾');
  this.donorSelect=$('select',{class:'xwe-paint-select xwe-sr-only','data-xwe-donor-select':'true',tabindex:'-1','aria-hidden':'true',title:'Donor: active Forge Donor (Use as Donor / Extract Timbre), Donor Library (also Dual Donor hybrids), or a capture from this song (R)'});
  this.donorSelect.addEventListener('change',()=>{const v=this.donorSelect.value;this.donorSelect.blur();this.selectDonor(v)});
  this.donorLibBtn=$('button',{type:'button','data-xwe-donor-library-btn':'true','aria-pressed':String(this.donorLibOpen),title:'Open the Donor Library (browse, preview, Sample Library, and “Use as Donor” — synced directly with this brush)',onclick:()=>{const acc=this.donorAccess();if(acc?.openLibrary)acc.openLibrary();else this.notice('Donor Library panel is unavailable in this view.',2500)}},'Library');
  this.donorCapBtn=$('button',{type:'button','data-xwe-donor-capture':'true','aria-pressed':'false',title:'Capture · R — drag a rectangle over another place of THIS song: its time span and band become the donor',onclick:()=>this.setStampPhase(this.stampPhase==='selecting'?'stamping':'selecting')},'Capture');
  this.donorMaskBtn=$('button',{type:'button','data-xwe-donor-from-mask':'true',title:'One-click capture: turns your current purple Loop Mask selection directly into a Donor (up to 12 s) and arms Elastic Fusion immediately',onclick:()=>this.captureDonorFromMask()},'From Mask');
  const seg=(items,key,attr,label,after)=>{const gg=$('div',{class:'xwe-paint-seg',role:'group','aria-label':label});for(const [id,text,title] of items)gg.append($('button',{type:'button',[attr]:id,title,'aria-pressed':'false',onclick:()=>{after(id);this.syncDonor()}},text));return gg};
  this.donorModes=seg([['fuse','Fuse','Timbre Weave (default, Forge Material Motion): transports the donor\'s full phase-coherent timbre along every carrier voice (melodies, chords, counter-moving glissandos), obeying the carrier\'s dynamics and phrasing — fresh donor attack on broken lines, elastic sustain on held notes'],
   ['res','Resonance','Resonance: your sound keeps its notes, partials and timing; only its spectral envelope (formants, body) moves towards the donor'],
   ['tex','Texture','Texture: your sound\'s envelope, filled with the donor\'s phase-coherent transposed fine structure (grain, noise, roughness)'],
   ['mor','Morph','Morph: the magnitude spectrum morphs towards the transposed donor spectrum (level-matched), carrier phase and timing stay'],
   ['rep','Replace','Replace: phase-coherent donor transport takes over with the donor\'s own dynamics (level-matched to what was there)'],
   ['mot','Motion','Motion: the donor\'s loudness contour per band — its rhythm and dynamics — is imposed on your sound'],
   ['pulse','Pulse','Original pulsing sample-mix variant: keeps the donor at its own fixed pitch (or + Pitch / Match) and pulses it rhythmically inside the song\'s loudness envelope — without melodic pitch-following']],'donorMode','data-xwe-donor-mode','Donor mode',id=>{this.donorMode=id});
  this.donorTiming=seg([['elastic','Elastic','Elastic (default): detects the donor\'s true Attack, Sustain Core and Release and stretches them seamlessly to every carrier note and attack — zero loop clicks, zero static mix-paste'],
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
  this.donorSave=$('button',{type:'button','data-xwe-donor-save':'true',title:'Save this capture from the song as a new entry of the Donor Library (then usable in the Forge, the Dual Donor Assembly and here)',onclick:()=>this.saveDonorToLibrary()},'Save to Library');
  const srcTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-source'});
  srcTier.append(this.donorPlayBtn,this.donorPickerBtn,this.donorSelect,this.donorLibBtn,this.donorCapBtn,this.donorMaskBtn,this.donorSave);
  const fuseTier=$('div',{class:'xwe-donor-tier xwe-donor-tier-fusion'});
  fuseTier.append(this.donorModes,this.donorTiming,this.donorFollow,this.donorShape,this.donorVib,this.donorOct,this.donorBlend,...this.donorSliders,this.donorMatch);
  g.append(srcTier,fuseTier);return g;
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
  if(direct?.channels?.length){audio={channels:direct.channels,sr:direct.sr};name=direct.name}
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
 sliceDonorAudio(asset,startSec,durationSec){
  const sr=Number(asset?.sampleRate)||0;
  const chans=asset?.channelCount>1&&asset.leftSamples&&asset.rightSamples?[asset.leftSamples,asset.rightSamples]:[asset?.monoSamples||asset?.leftSamples].filter(Boolean);
  if(!chans.length||!sr)return null;
  const st=Math.max(0,Math.floor((Number(startSec)||0)*sr)),dur=Number(durationSec)>0?Number(durationSec):chans[0].length/sr;
  const len=Math.min(chans[0].length-st,Math.round(Math.min(dur,12)*sr));
  if(len<16)return null;
  return {channels:chans.map(c=>c.slice(st,st+len)),sr,dur:len/sr};
 }
 syncActiveForgeDonor(fromEvent=false){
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
  const forgeUsed=this.donorSlot==='forge_active'||Object.keys(this.session?.fields||{}).some(k=>k.startsWith('dn:forge_active:'));
  if(libEntry&&this.donors.has('forge_active')&&!forgeUsed)this.donors.delete('forge_active');
 }
 syncDonor(){
  const d=this.donors.get(this.donorSlot),acc=this.donorAccess(),fixedRoot=d?.follow===false||this.donorMode==='pulse';
  this.donorModes?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweDonorMode===this.donorMode)));
  this.donorTiming?.querySelectorAll('button').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.xweDonorTiming===(d?.timing||'elastic')));b.disabled=!d});
  this.donorSliders?.forEach(x=>x.sync(d));if(this.donorMatch)this.donorMatch.disabled=!d||!fixedRoot;
  for(const [el,key,v] of [[this.donorFollow,'follow',d?.follow===false?'off':'on'],[this.donorShape,'shape',d?.shape||'formant'],[this.donorOct,'octave',d?.octave||'exact'],[this.donorVib,'vibrato',d?.vibrato||'song']])if(el){el.value=v;el.disabled=!d||(key==='follow'?this.donorMode==='pulse':fixedRoot)}
  this.donorCapBtn?.setAttribute('aria-pressed',String(this.tool==='donor'&&this.stampPhase==='selecting'));
  if(this.donorLibBtn){this.donorLibBtn.hidden=!acc?.openLibrary;this.donorLibBtn.setAttribute('aria-pressed',String(this.donorLibOpen))}
  this.fillDonorSelect();
  if(this.donorSave)this.donorSave.disabled=d?.kind!=='song';
  if(this.donorBlend){const opts=[...this.donors.values()].filter(x=>x.slot!==this.donorSlot),sig=opts.map(x=>x.slot).join('|')+'#'+this.donorSlot;
   if(this.donorBlend.dataset.sig!==sig){this.donorBlend.dataset.sig=sig;this.donorBlend.replaceChildren($('option',{value:''},'no blend'),...opts.map(x=>$('option',{value:x.slot},'→ B: '+x.name)))}
   if(this.donorBlendSlot&&!opts.some(x=>x.slot===this.donorBlendSlot))this.donorBlendSlot=null;this.donorBlend.value=this.donorBlendSlot||'';this.donorBlend.disabled=!d||!opts.length}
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
 /** Capture (R) with the Donor tool: another place of THIS song (as heard now) becomes a donor — its time span, and its band as the donor's band */
 captureDonor(c){
  const ed=this.ed,doc=ed.doc,core=P(),sr=doc.sampleRate,a=this.geometry(c.x0,c.y0,c.lane),b=this.geometry(c.x1,c.y1,c.lane);
  const f0=Math.round(Math.min(a.frame,b.frame)),f1=Math.min(Math.round(Math.max(a.frame,b.frame)),f0+sr*12),u0=Math.min(a.u,b.u),u1=Math.max(a.u,b.u);
  if(f1-f0<core.N*2){
   if(!this.donorSlot&&(this.donorLib.length||this.donors.size)){
    this.stampPhase='stamping';this.syncDonor();this.toggleDonorPopover();
    this.notice('Pick a donor (▶ to preview), click From Mask, or drag a rectangle (R) to capture.',3500);return;
   }
   this.notice('Donor capture: drag a wider rectangle (at least ~0.1 s), or click From Mask.',2500);return;
  }
  const src=this.previewChannels()||doc.channels,lo=core.uToHz(u0,sr),hi=core.uToHz(u1,sr),full=u1-u0>.97||u1-u0<.04;
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,fmt=v=>v>=1000?(v/1000).toFixed(1)+'k':Math.round(v)+'',slot=this.slotId('song_'+n+'_'+Date.now());
  this.donors.set(slot,{slot,name:`Song ${n} · ${(f0/sr).toFixed(2)} s +${((f1-f0)/sr).toFixed(2)} s${full?'':' · '+fmt(lo)+'–'+fmt(hi)+' Hz'}`,kind:'song',channels:src.slice(0,2).map(ch=>ch.slice(f0,f1)),sr,band:full?null:{lo,hi},timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  this.donorSlot=slot;this.stampPhase='stamping';this.syncDonor();this.notice('Captured as a donor · Elastic Fusion ready — paint where its timbre should fuse.',3500);
 }
 /** One-click capture of the current purple Loop Mask selection (up to 12 s) directly as a Donor */
 captureDonorFromMask(){
  const ed=this.ed,doc=ed.doc,core=P();if(!doc?.frames)return false;
  const sr=doc.sampleRate,sel=doc.selection||{start:0,end:0};
  let f0=Math.max(0,Math.round(sel.start||0)),f1=Math.min(doc.frames,Math.round(sel.end||0));
  if(f1-f0<core.N*2){f0=0;f1=Math.min(doc.frames,Math.round(sr*12))}
  else if(f1-f0>sr*12){f1=f0+Math.round(sr*12)}
  if(f1-f0<core.N*2){this.notice('Selection too short to capture as a donor (need at least ~0.1 s).',2800);return false}
  const src=this.previewChannels()||doc.channels;
  const n=[...this.donors.values()].filter(d=>d.kind==='song').length+1,slot=this.slotId('song_'+n+'_'+Date.now());
  const dur=(f1-f0)/sr;
  this.donors.set(slot,{slot,name:`Mask ${n} · ${(f0/sr).toFixed(2)} s +${dur.toFixed(2)} s`,kind:'song',channels:src.slice(0,2).map(ch=>ch.slice(f0,f1)),sr,band:null,timing:'elastic',cents:0,levelDb:0,follow:true,octave:'exact',shape:'formant',vibrato:'song'});
  this.donorSlot=slot;this.stampPhase='stamping';this.syncDonor();
  this.notice(`Captured purple mask (${dur.toFixed(2)} s) as donor · Elastic Fusion ready — paint anywhere on the spectrum.`,3500);
  return true;
 }
 /** the donor audio at the session rate (linear resampling — the brush reads spectra, not sample-exact audio) */
 donorAt(d,sr){
  if(d.sr===sr)return d.channels;if(d.cache?.sr===sr)return d.cache.ch;
  const r=d.sr/sr,n=Math.floor(d.channels[0].length/r),ch=d.channels.map(c=>{const o=new Float32Array(n);for(let i=0;i<n;i++){const x=i*r,j=x|0,f=x-j;o[i]=c[j]*(1-f)+(c[j+1]??c[j])*f}return o});
  d.cache={sr,ch};return ch;
 }
 /** the donors painted in this session go to the worker once per session window (prepDonor analyses them at the session rate) */
 sendDonorSlot(s,slot){
  if(!s||!slot)return;
  s.donorSent||(s.donorSent={});if(s.donorSent[slot])return;
  const d=this.donors.get(slot),core=P();if(!d||!core)return;
  const maxLen=Math.round(12*s.sr),minLen=core.N*2;
  const ex={start:0,channels:this.donorAt(d,s.sr).map(c=>{
   const src=c.length>maxLen?c.subarray(0,maxLen):c;
   return src.length>=minLen?src:Float32Array.from({length:minLen},(_,i)=>src[i%src.length]||0);
  })};
  if(this.worker)this.worker.postMessage({kind:'donor',id:s.id,slot,excerpt:ex,sampleRate:s.sr,band:d.band});
  else{s.analysis.donors=s.analysis.donors||{};s.analysis.donors[slot]=core.prepDonor(ex,s.sr,d.band)}
  s.donorSent[slot]=true;
 }
 sendDonors(s){
  for(const n of Object.keys(s.fields)){if(!n.startsWith('dn:'))continue;this.sendDonorSlot(s,n.split(':')[1])}
 }
 donorCfg(s){
  const out={},useWorker=!!this.worker;let sk=s.skel&&s.skelId===s.id?s.skel:null;
  for(const n of Object.keys(s.fields)){if(!n.startsWith('dn:'))continue;const slot=n.split(':')[1],d=this.donors.get(slot);if(!d||out[slot])continue;
   const fol=d.follow!==false,tm=d.timing||'elastic',wantsSkel=fol||tm==='elastic'||tm==='notes';
   if(wantsSkel&&!sk&&!useWorker)sk=this.skel();
   const needSkel=wantsSkel&&!sk&&useWorker;
   const onsets=tm==='hits'?this.hitOnsets(s):(tm==='elastic'||tm==='notes')?(sk?.notes?sk.onsets:(needSkel?null:this.hitOnsets(s))):null;
   out[slot]={timing:tm,cents:d.cents,levelDb:d.levelDb,anchor:s.donorAnchor?.[slot]??0,follow:fol,octave:d.octave||'exact',shape:d.shape||'formant',vibrato:d.vibrato||'song',needSkel,skel:fol&&sk?{f0:sk.f0,w:sk.w,vAmp:sk.vAmp,vid:sk.vid,age:sk.age,noteLen:sk.noteLen,maxNotes:sk.maxNotes}:null,flux:sk?.flux||null,onsets}}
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
  const core=P(),doc=this.ed.doc,v=doc.viewport,span=Math.max(1,v.end-v.start),f=this.fv(),stereo=doc.channels.length===2,laneH=stereo?H/2:H,vs=this.voices();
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
  const d=this.donors.get(this.donorSlot),acc=root.__XenDonorAccess;if(!d||d.kind!=='song'||!acc?.save)return;
  try{this.ed.setStatus('Saving the capture to the Donor Library…');await acc.save(d.name.replace(/\s+·\s+/g,' ').slice(0,60),{channels:d.channels,sampleRate:d.sr,label:d.name});
   this.notice('Saved to the Donor Library: “'+d.name+'” — usable in the Forge, the Dual Donor Assembly and here.',3500);this.loadDonorLib()}
  catch(err){this.notice('Could not save to the Donor Library: '+(err?.message||err),4000)}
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
 donorParamChanged(){const s=this.session;this.syncDonor();if(!s||!Object.keys(s.fields).some(n=>n.startsWith('dn:'+this.donorSlot+':')))return;if(this.donorTimer)root.clearTimeout(this.donorTimer);this.donorTimer=root.setTimeout(()=>{this.donorTimer=0;if(this.session!==s)return;s.paramRev=(s.paramRev||0)+1;this.warp=null;s.renderCache?.clear();s.version++;this.scheduleRender(0)},120)}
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
   inp.value=String(this[key]);out.textContent=fmt(this[key]);inp.addEventListener('input',()=>{this[key]=Number(inp.value);out.textContent=fmt(this[key]);this.rewritePartials()});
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
 syncPartials(){const s=this.session,n=this.pSel.size;if(this.pInfo)this.pInfo.textContent=n?`${n} partial${n>1?'s':''}`:(s?.tracks?`${s.tracks.length} partials found · click one`:'click a partial');this.pSliders?.forEach(x=>x.sync())}
 /** the session's partial tracks (computed once per session window, from the original audio of the window) */
 tracks(){
  const s=this.session;if(!s)return [];if(s.tracks&&s.tracksId===s.id)return s.tracks;
  const core=P();s.tracks=core.partials(s.analysis||core.analyze(s.excerpt,s.sr,s.a,s.b));s.tracksId=s.id;this.syncPartials();return s.tracks;
 }
 trackAt(g){
  const s=this.session,core=P(),R=core.ROWS,col=Math.round(this.brushAt(g).col),row=g.u*(R-1),pxRow=1/((R-1)*g.uPerPx);let best=null,bd=9;
  for(const t of this.tracks()){const i=col-t.m0;if(i<0||i>=t.f.length||!t.a[i])continue;const d=Math.abs(core.hzToU(t.f[i],s.sr)*(R-1)-row)*pxRow;if(d<bd){bd=d;best=t}}
  return best;
 }
 /** the harmonic family of a partial: partials overlapping it in time whose median frequency is n · f0 (± 30 cents) */
 familyOf(t0){
  const f0=t0.med,a0=t0.m0,b0=t0.m0+t0.f.length,out=new Set([t0.id]);
  for(const t of this.tracks()){if(t.m0>=b0||t.m0+t.f.length<=a0)continue;const n=Math.round(t.med/f0);if(n>=1&&n<=40&&Math.abs(1200*Math.log2(t.med/(n*f0)))<30)out.add(t.id)}
  return out;
 }
 selectPartials(set){this.pSel=set;this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.syncPartials();this.sync();this.requestDraw()}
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
   for(let i=0;i<t.f.length;i++){
    if(!t.a[i])continue;const c=t.m0+i,f=t.f[i],rowT=core.hzToU(f,s.sr)*(R-1)+dRow,rowsPerBin=(R-1)*binHz/(f*L),hb=Math.max(3,2.2*rowsPerBin);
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
 /** click / drag with the Partial tool */
 partialDown(event){
  const g=this.geometry(event.clientX,event.clientY),sr=this.ed.doc.sampleRate;
  this.pLane=g.lane;
  const s=this.ensureSession(g.frame,Math.round(sr*1.5));if(!s){this.sync();return}
  const t=this.trackAt(g);
  if(!t){if(!event.shiftKey)this.selectPartials(new Set());this.ed.setStatus('No partial under the pointer (zoom in to grab finer ones).');return}
  if(this.pSel.has(t.id)&&!event.shiftKey&&!event.altKey){/* drag a grabbed partial: Detune follows the pointer exactly */
   const u0=g.u,c0=this.pCents,id=event.pointerId,core=P(),L=Math.log(core.maxHz(sr)/core.MIN_HZ);let raf=0;
   const move=e=>{if(e.pointerId!==id)return;e.stopPropagation();const gg=this.geometry(e.clientX,e.clientY,g.lane);this.pCents=clamp(Math.round(c0+(gg.u-u0)*L/Math.LN2*1200),-1200,1200);this.syncPartials();if(!raf)raf=root.requestAnimationFrame(()=>{raf=0;this.rewritePartials()})};
   const up=e=>{if(e.pointerId!==id)return;e.stopPropagation();root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);if(raf){root.cancelAnimationFrame(raf);raf=0}this.rewritePartials()};
   root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);return;
  }
  const add=event.altKey?this.familyOf(t):new Set([t.id]);
  this.selectPartials(event.shiftKey?new Set([...this.pSel,...add]):add);
  this.ed.setStatus(`${this.pSel.size} partial${this.pSel.size>1?'s':''} grabbed (${Math.round(t.med)} Hz${event.altKey?' and its harmonic family':''}) · drag one up / down to retune · Level, Detune, Xen-Snap in the row below.`);
 }
 drawTracks(ctx,W,H,k){
  const s=this.session;if(!s?.tracks)return;const core=P(),doc=this.ed.doc,v=doc.viewport,span=Math.max(1,v.end-v.start),f=this.fv(),stereo=doc.channels.length===2,laneH=stereo?H/2:H;
  const X=c=>(s.lay.first+c*core.HOP+core.N/2-v.start)/span*W,Y=(hz,ln)=>ln*laneH+(1-(core.hzToU(hz,s.sr)-f.lo)/(f.hi-f.lo))*laneH;
  const L=Math.log(core.maxHz(s.sr)/core.MIN_HZ),f0=this.pSel.size?Math.min(...s.tracks.filter(t=>this.pSel.has(t.id)).map(t=>t.med)):0;
  ctx.save();ctx.lineCap='round';
  for(const t of s.tracks){
   const sel=this.pSel.has(t.id),x0=X(t.m0),x1=X(t.m0+t.f.length);if(x1<0||x0>W)continue;
   const shift=sel?(this.pCents+this.pSnap*this.snapCents(t,f0)):0,mul=Math.pow(2,shift/1200);
   for(let ln=0;ln<(stereo?2:1);ln++){
    ctx.beginPath();let on=false;
    for(let i=0;i<t.f.length;i++){if(!t.a[i]){on=false;continue}const x=X(t.m0+i),y=Y(t.f[i]*mul,ln);if(on)ctx.lineTo(x,y);else{ctx.moveTo(x,y);on=true}}
    ctx.strokeStyle=sel?'rgba(250,204,21,.95)':'rgba(255,255,255,.28)';ctx.lineWidth=(sel?2:1)*k;ctx.stroke();
   }
  }
  ctx.restore();
 }
 buildStampGroup(){
  const g=$('div',{class:'xwe-paint-seg xwe-paint-stamp',role:'group','aria-label':'Stamp','data-xwe-stamp-group':'true'});
  this.stampSelect=$('select',{class:'xwe-paint-select','aria-label':'Stamp','data-xwe-stamp-select':'true',title:'Stamp from the Spectral Forge library, the Atlas 2026 or your own captures'});
  this.stampSelect.addEventListener('change',()=>{this.selectStamp(this.stampSelect.value);this.stampSelect.blur()});
  const btn=(text,title,fn,attr)=>$('button',{type:'button',title,class:'xwe-stamp-xf-ctl',[attr||'data-xwe-stamp-act']:attr?'true':text,onclick:fn},text);
  this.captureBtn=$('button',{type:'button',title:'Capture · R (or right-click canvas to clear) — drag a rectangle over the spectrum: it becomes the stamp (Alt: cut it out as well)','aria-pressed':'false','data-xwe-stamp-capture':'true',onclick:()=>{if(this.stampPhase==='selecting'&&!this.stampCut){this.setStampPhase('stamping')}else{this.stampCut=false;this.setStampPhase('selecting')}}},'Capture');
  this.cutBtn=$('button',{type:'button',class:'xwe-stamp-xf-ctl',title:'Cut out — drag a rectangle to capture AND cut it out of the audio with Soft edges, ready to stamp elsewhere (same as Alt + Capture)','aria-pressed':'false','data-xwe-stamp-cut':'true',onclick:()=>{if(this.stampPhase==='selecting'&&this.stampCut){this.stampCut=false;this.setStampPhase('stamping')}else{this.stampCut=true;this.setStampPhase('selecting')}}},'Cut');
  this.stampReadout=$('span',{class:'xwe-paint-value xwe-paint-stamp-xf xwe-stamp-xf-ctl','data-xwe-stamp-xf':'true'});
  g.append(this.stampSelect,this.captureBtn,this.cutBtn,
   btn('⇋','Mirror in time',()=>{this.stampXf.fx*=-1;this.syncStamp()}),btn('⇵','Mirror in frequency',()=>{this.stampXf.fy*=-1;this.syncStamp()}),
   btn('↺','Rotate left · Q',()=>this.rotateStamp(-1)),btn('↻','Rotate right · E',()=>this.rotateStamp(1)),
   btn('1:1','Reset width, height, rotation and mirroring',()=>{this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.syncStamp()}),this.stampReadout);
  return g;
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
  if(!groups.size)sel.append($('option',{value:''},'no stamps — capture one (R)'));
  for(const [k,list] of groups){const og=$('optgroup',{label:k});for(const s of list)og.append($('option',{value:s.id},s.name));sel.append(og)}
  if(this.stamp)sel.value=this.stamp.id;else sel.selectedIndex=-1;
 }
 selectStamp(id){const s=this.allStamps().find(x=>x.id===id);if(!s)return;this.stamp=s;this.stampPhase='stamping';this.ed.setStatus(`Stamp “${s.name}” · click to place · right-click: clear & capture · Soft: edge feather · ←→ width · ↑↓ height · Q/E rotate · wheel size · Shift: original pitch · Alt carves`);this.syncStamp()}
 setStampPhase(phase){const has=this.tool==='donor'?!!this.donorSlot:!!this.stamp;this.stampPhase=phase==='selecting'||!has?'selecting':'stamping';if(this.tool==='donor'){this.ed.setStatus(this.stampPhase==='selecting'?'Donor capture: drag a rectangle over the part of this song whose timbre you want (its time span and band). Esc cancels.':'Donor: paint where its timbre should go.');this.syncDonor();this.requestDraw();return}this.ed.setStatus(this.stampPhase==='selecting'?(this.stampCut?'Cut out: drag a rectangle over the spectrum — it is cut out (with Soft edges) and loaded into the stamp. Esc cancels.':'Capture: drag a rectangle over the spectrum — it becomes the stamp (Cut or Alt: cut it out as well). Esc cancels.'):'Stamp: click to place it (right-click clears the stamp for a new capture).');this.syncStamp()}
 /** right-click on the spectrum clears the active stamp and switches to capture mode (like the Spectral Forge), suppressing the Wave Editor context menu */
 contextMenu(event){
  if(!this.painting())return false;
  if(this.capture){event.preventDefault();event.stopPropagation();this.capture=null;this.requestDraw();return true}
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
  const x=this.stampXf;
  if(this.stampReadout)this.stampReadout.textContent=`W ${x.sx.toFixed(2)} · H ${x.sy.toFixed(2)} · ${Math.round(x.rot*180/Math.PI)}°${x.fx<0?' ⇋':''}${x.fy<0?' ⇵':''}`;
  this.captureBtn?.setAttribute('aria-pressed',String(this.stampPhase==='selecting'&&!this.stampCut));
  this.cutBtn?.setAttribute('aria-pressed',String(this.stampPhase==='selecting'&&this.stampCut));
  if(this.stampSelect){if(this.stamp&&this.stampSelect.value!==this.stamp.id)this.stampSelect.value=this.stamp.id;else if(!this.stamp)this.stampSelect.selectedIndex=-1}
  this.requestDraw();
 }
 /** geometry of a stamp placed at g: centre (column / row of the session grid), rows per stamp row, the rotated half extents */
 stampPlace(g,shift){
  const st=this.stamp,s=this.session,core=P(),R=core.ROWS,sr=s?.sr||this.ed.doc.sampleRate,L=Math.log(core.maxHz(sr)/core.MIN_HZ);
  const uRow=st.uPerRow??Math.log(1000)/(st.height*L);/* Forge stamps: the height spans 20 Hz … 20 kHz at scale 1 */
  const natU=st.natU??core.hzToU(Math.sqrt(20*20000),sr),u=shift?natU:g.u,x=this.stampXf,cos=Math.cos(x.rot),sin=Math.sin(x.rot),hw=st.width/2,hh=st.height/2;
  const ex=Math.abs(hw*x.sx*cos)+Math.abs(hh*x.sy*sin),ey=Math.abs(hw*x.sx*sin)+Math.abs(hh*x.sy*cos);
  return {u,uRow,rpsr:uRow*(R-1),ex,ey,cos,sin};
 }
 /** smoothstep soft-edge feather mask (0…1) inside [0, 1] × [0, 1]; stampSoft = 0 → hard rectangle, 1 → fades smoothly from centre to all four borders */
 stampEdge(ux,uy){
  const s=clamp(this.stampSoft,0,1);if(s<=1e-4)return 1;
  const dx=Math.min(ux,1-ux)*2,dy=Math.min(uy,1-uy)*2;
  const fx=dx>=s?1:(dx<=0?0:dx/s),fy=dy>=s?1:(dy<=0?0:dy/s);
  return (fx*fx*(3-2*fx))*(fy*fy*(3-2*fy));
 }
 /** stamp value (0…1) and grain at an offset from its centre, in stamp pixels (x = frames, y = stamp rows downwards) */
 stampSample(ox,oy,pl,out){
  const st=this.stamp,x=this.stampXf;
  const lx=(pl.cos*ox+pl.sin*oy)/(x.sx*x.fx),ly=(-pl.sin*ox+pl.cos*oy)/(x.sy*x.fy),px=lx+st.width/2-.5,py=ly+st.height/2-.5;
  if(px<-.5||py<-.5||px>st.width-.5||py>st.height-.5)return 0;
  const edge=this.stampEdge((px+.5)/st.width,(py+.5)/st.height);if(!(edge>0))return 0;
  const x0=clamp(Math.floor(px),0,st.width-1),y0=clamp(Math.floor(py),0,st.height-1),x1=Math.min(st.width-1,x0+1),y1=Math.min(st.height-1,y0+1),fx=clamp(px-x0,0,1),fy=clamp(py-y0,0,1),W=st.width;
  const bil=A=>(A[y0*W+x0]*(1-fx)+A[y0*W+x1]*fx)*(1-fy)+(A[y1*W+x0]*(1-fx)+A[y1*W+x1]*fx)*fy;
  if(out)out.grain=st.grainData?bil(st.grainData):.7;
  return bil(st.data)*edge;
 }
 ghostImage(){
  const st=this.stamp;if(!st)return null;
  const softKey=Math.round(clamp(this.stampSoft,0,1)*100);
  if(st.ghost&&st.ghostSoft===softKey)return st.ghost;
  const cv=document.createElement('canvas');cv.width=st.width;cv.height=st.height;const g=cv.getContext('2d'),img=g.createImageData(st.width,st.height),px=img.data;
  const hex=String(st.color||'#70d8e3').replace('#',''),col=hex.length===6?[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)):[112,216,227];
  for(let y=0;y<st.height;y++){const uy=(y+.5)/st.height;for(let x=0;x<st.width;x++){const i=y*st.width+x,v=st.data[i]*this.stampEdge((x+.5)/st.width,uy),a=v>1e-4?clamp(1+20*Math.log10(v)/42,0,1):0;px[i*4]=col[0];px[i*4+1]=col[1];px[i*4+2]=col[2];px[i*4+3]=a*235}}
  g.putImageData(img,0,0);Object.defineProperty(st,'ghost',{value:cv,configurable:true,writable:true});Object.defineProperty(st,'ghostSoft',{value:softKey,configurable:true,writable:true});return cv;
 }
 /** Timbre source: the current stamp / capture collapsed to one spectral profile (mean of its sustained columns), with its reference
     row = the lowest clear partial (the fundamental) and the mean grain */
 timbreSource(){
  const st=this.stamp;if(!st)return null;if(st.timbre)return st.timbre;
  const W=st.width,H=st.height,d=st.data,colE=new Float32Array(W);let maxE=0;
  for(let x=0;x<W;x++){let e=0;for(let y=0;y<H;y++)e+=d[y*W+x];colE[x]=e;if(e>maxE)maxE=e}
  const prof=new Float32Array(H);let n=0,gs=0,gn=0;
  for(let x=0;x<W;x++){if(colE[x]<.3*maxE)continue;n++;for(let y=0;y<H;y++){const v=d[y*W+x];prof[y]+=v;if(st.grainData&&v>.05){gs+=st.grainData[y*W+x]*v;gn+=v}}}
  let mx=0;for(let y=0;y<H;y++){prof[y]/=Math.max(1,n);mx=Math.max(mx,prof[y])}
  if(mx<=0)return null;for(let y=0;y<H;y++)prof[y]/=mx;
  /* fundamental: scanning upwards from the bottom (y = H − 1 is the lowest pitch), the first local maximum of at least 25 % */
  let refY=H-1;for(let y=H-2;y>0;y--)if(prof[y]>=.25&&prof[y]>=prof[y+1]&&prof[y]>=prof[y-1]){refY=y;break}
  const core=P(),sr=this.ed.doc?.sampleRate||48000,L=Math.log(core.maxHz(sr)/core.MIN_HZ),uRow=st.uPerRow??Math.log(1000)/(H*L);
  const peaks=[];for(let y=1;y<H-1;y++)if(prof[y]>=.08&&prof[y]>=prof[y-1]&&prof[y]>prof[y+1])peaks.push([refY-y,prof[y]]);
  const t={prof,refY,rpsr:uRow*(core.ROWS-1),uRow,grain:gn?gs/gn:.8,peaks};Object.defineProperty(st,'timbre',{value:t,configurable:true});return t;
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
   bar.hidden=!open||!spectral||(t==='select'&&!this.session);/* folds away while Select is active and nothing is open */
   bar.dataset.tool=t;
   this.toolNameEl.textContent=t==='select'?'Spectral edits':toolName(t);
   this.brushModes.hidden=!is('brush');this.eraserModes.hidden=!is('eraser');this.morphModes.hidden=t!=='morph';if(this.morphAxes)this.morphAxes.hidden=t!=='morph';this.cloneModes.hidden=t!=='clone';this.gradSelect.hidden=t!=='gradient';if(t==='gradient')this.gradSelect.value=this.gradTool;this.vowelSeg.hidden=!is('formant');this.partialGroup.hidden=t!=='partial';if(this.liveGridGroup)this.liveGridGroup.hidden=t!=='livegrid';this.fxGroup.hidden=!is('fx');this.donorGroup.hidden=!is('donor');this.rhythmGroup.hidden=!RHYTHM_TOOLS.has(t);if(!this.rhythmGroup.hidden)this.syncRhythm();if(is('donor'))this.syncDonor();if(t==='partial')this.syncPartials();if(t==='livegrid')this.refreshGridStatus?.();this.phaseModes.hidden=!is('phase');this.stampGroup.hidden=t!=='stamp'&&t!=='timbre';this.stampGroup.dataset.mode=t;
   const tipT=TIP_TOOLS.has(t)||TIME_TIP_TOOLS.has(t)||t==='gradient';this.tipGroup.hidden=!tipT;this.curveCanvas.hidden=!tipT||this.profile!=='custom';if(!this.curveCanvas.hidden)this.drawCurve();
   this.tipGroup.querySelectorAll('[data-xwe-tip]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xweTip===this.profile)));
   const show={size:!['stamp','select','line','partial','livegrid'].includes(t),intensity:!['select','partial','livegrid'].includes(t),soft:t==='stamp',hardness:TIP_TOOLS.has(t)||TIME_TIP_TOOLS.has(t)||t==='gradient',tone:t==='brush'||t==='line',partials:t==='harmonic',rolloff:t==='harmonic',density:t==='spray',roundness:TIP_TOOLS.has(t),angle:TIP_TOOLS.has(t),flow:AIR_TOOLS.has(t)};
   for(const [k,el] of Object.entries(this.sliders))el.hidden=!show[k];
   this.syncSliderStates();
   for(const [seg,key,attr] of [[this.cloneModes,'cloneMode','xweCloneMode'],[this.phaseModes,'phaseMode','xwePhaseMode'],[this.brushModes,'brushMode','xweBrushMode'],[this.eraserModes,'eraserMode','xweEraserMode'],[this.morphModes,'morphMode','xweMorphMode'],[this.morphAxes,'morphAxis','xweMorphAxis'],[this.vowelSeg,'vowel','xweVowel']])
    seg?.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===this[key])));
   const freeBtn=this.morphAxes?.querySelector('[data-xwe-morph-axis="free"]');
   if(freeBtn){
    const cm=MORPH_CURSOR_MODES.find(m=>m[0]===this.morphCursor)||MORPH_CURSOR_MODES[0];
    freeBtn.dataset.xweMorphCursor=cm[0];
    freeBtn.title=`${freeBtn.dataset.xweBaseTitle||'Free morph'} · Cursor: ${cm[1]} (double-click cycles mode)`;
   }
   this.engineSeg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.xwePaintEngine===this.engine)));
   const activeN=this.activeStrokeCount();
   if(!this.dirty&&this.bypassPreview)this.bypassPreview=false;
   if(this.abBtn){this.abBtn.disabled=!this.dirty;this.abBtn.setAttribute('aria-pressed',String(!!this.bypassPreview));this.abBtn.textContent=this.bypassPreview?'Orig':'A/B'}
   this.undoBtn.disabled=!this.undoStack.length;this.redoBtn.disabled=!this.redoStack.length;this.clearBtn.disabled=!this.session;this.applyBtn.disabled=!this.dirty||!!this.applying;
   this.applyBtn.textContent=activeN?`Apply Spectral (${activeN})`:'Apply Spectral';
   const hidePaintAct=t==='livegrid'&&!this.session;
   if(this.paintActions)this.paintActions.hidden=hidePaintAct;
   if(this.info)this.info.hidden=hidePaintAct;
   const s=this.session,sr=this.ed.doc?.sampleRate||48000,busy=!!(this.pending||this.renderTimer);
   const noticing=this.noticeUntil>performance.now();
   if(noticing)this.info.textContent=this.noticeText;else this.info.textContent=s?`${(s.a/sr).toFixed(2)}–${(s.b/sr).toFixed(2)} s${this.bypassPreview?' · A/B Orig (bypassed)':busy?' · rendering…':activeN?' · '+activeN+' stroke'+(activeN>1?'s':''):this.undoStack.length?' · cleared (Ctrl+Z restores)':''}`:'paint anywhere';
   bar.dataset.rendering=String(busy);bar.dataset.bypass=String(!!this.bypassPreview);
   if(t==='stamp'||t==='timbre')this.syncStamp();
  }
  const canvas=this.ed.options.detailCanvas;
  if(canvas){if(this.painting())canvas.dataset.xwePaintTool=this.tool;else delete canvas.dataset.xwePaintTool}
  this.syncMorphStarCursor();
  const ub=this.ed.undoApplyButton;if(ub)ub.disabled=!this.ed.canUndoDocument();
  if(this.ed.redoButton)this.ed.redoButton.disabled=!(this.redoStack.length||this.ed.doc?.history?.future?.length);
  this.savePrefs();
  this.requestDraw();
 }
 savePrefs(){
  try{
   const raw=JSON.stringify({engine:this.engine,morphMode:this.morphMode,morphAxis:this.morphAxis,eraserMode:this.eraserMode,brushMode:this.brushMode,size:this.size,intensity:this.intensity,hardness:this.hardness,tone:this.tone,partials:this.partials,rolloff:this.rolloff,density:this.density,vowel:this.vowel,phaseMode:this.phaseMode,cloneMode:this.cloneMode,penPressure:this.penPressure,gradTool:this.gradTool,profile:this.profile,curve:this.curve,roundness:this.roundness,angle:this.angle,flow:this.flow,stampSoft:this.stampSoft,stampCut:this.stampCut,rhythm:this.rhythm});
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
  if(!this.spectral()||!this.ed.overlay||e.ctrlKey||e.metaKey||e.altKey)return false;
  const k=String(e.key).toLowerCase();
  if((this.tool==='stamp'||this.tool==='timbre'||this.tool==='donor')&&this.stampKey(e))return true;
  if(e.key==='\\'&&this.dirty){e.preventDefault();this.toggleBypass();return true}
  if(e.key==='Escape'&&this.tool!=='select'){e.preventDefault();this.setTool('select');return true}
  if(k==='h'&&!e.shiftKey){e.preventDefault();this.setLoupe(!this.loupeOn);return true}
  const tool=k?TOOLS.find(t=>t[1]&&t[1]===k):null;
  if(tool&&!e.shiftKey){e.preventDefault();this.setTool(tool[0]);return true}
  if(e.key==='['||e.key===']'){e.preventDefault();this.size=clamp(Math.round(this.size*(e.key===']'?1.2:1/1.2)),4,160);const inp=this.bar?.querySelector('[data-xwe-paint-param="size"]');if(inp){inp.value=String(this.size);inp.dispatchEvent(new Event('input'))}return true}
  return false;
 }
 /** the stamp's transform keys (as in the Forge; they come first, so E rotates here instead of choosing the eraser) */
 stampKey(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return false;
  const k=String(e.key).toLowerCase();
  if(e.key==='Escape'&&this.stampPhase==='selecting'&&(this.tool==='donor'?this.donorSlot:this.stamp)){e.preventDefault();this.capture=null;this.setStampPhase('stamping');return true}
  if(this.tool==='timbre'||this.tool==='donor'){if(k==='r'){e.preventDefault();this.setStampPhase('selecting');return true}if(e.key==='Enter'&&(this.tool==='donor'?this.donorSlot:this.stamp)){e.preventDefault();this.stampPhase='stamping';this.sync();return true}return false}
  if(k==='q'||k==='e'){e.preventDefault();this.rotateStamp(k==='q'?-1:1);return true}
  if(k==='r'){e.preventDefault();this.setStampPhase('selecting');return true}
  if(e.key==='Enter'&&this.stamp){e.preventDefault();this.setStampPhase('stamping');return true}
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
 /* ---------- listening loupe: hear the region under the brush before painting ---------- */
 setLoupe(on){
  this.loupeOn=!!on;if(!on)this.loupeStop();
  this.ed.setStatus(on?'Listening loupe on: hover over the spectrum to hear what lies under the brush (H turns it off).':'Listening loupe off.');
  if(on&&this.hover)this.loupeMove(this.hover.x,this.hover.y);this.sync();
 }
 /** a loop of ±(brush width, at least 120 ms) around the pointer, through two band-passes at the pointer's frequency whose width is the
     brush height; moving in frequency glides the filter, moving in time re-cuts the loop (crossfaded) */
 loupeMove(x,y){
  const ed=this.ed,doc=ed.doc;if(!doc||!this.spectral()||!ed.overlay||ed.activeWorkspace==='scratch')return;
  const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return;
  const g=this.geometry(x,y),core=P(),sr=doc.sampleRate,hz=clamp(core.uToHz(g.u,sr),30,sr*.45);
  const L=Math.log(core.maxHz(sr)/core.MIN_HZ),oct=Math.max(1/12,this.size*g.uPerPx*L/Math.LN2),bw=hz*(Math.pow(2,oct/2)-Math.pow(2,-oct/2)),Q=clamp(hz/bw,.4,30);
  const half=Math.max(Math.round(sr*.12),Math.round(this.size*g.framesPerPx)),t=Math.round(g.frame);
  const ctx=ed.audioContext||=new AC();
  const lp=this.loupe,key=doc.id+'|'+doc.revision+'|'+(this.dirty&&!this.bypassPreview?this.session.renderedVersion:-1);
  if(lp&&Math.abs(t-lp.t)<half*.5&&lp.half===half&&lp.key===key){ctx.resume?.();for(const f of lp.filters){f.frequency.setTargetAtTime(hz,ctx.currentTime,.03);f.Q.setTargetAtTime(Q,ctx.currentTime,.03)}lp.hz=hz;lp.Q=Q;return}
  ed.options.stopSourcePreview?.();
  ed.stopAudio?.({keepContext:true,keepLoupe:true});
  ctx.resume?.();
  const src=this.previewChannels()||doc.channels,a=clamp(t-half,0,doc.frames-1),b=clamp(t+half,a+1,doc.frames),n=b-a,fade=Math.min(Math.round(sr*.008),n>>2);
  const buf=ctx.createBuffer(Math.min(2,src.length),n,sr);
  for(let c=0;c<buf.numberOfChannels;c++){const d=src[c].slice(a,b);for(let i=0;i<fade;i++){const k=i/fade;d[i]*=k;d[n-1-i]*=k}buf.copyToChannel(d,c)}
  const node=ctx.createBufferSource();node.buffer=buf;node.loop=true;
  const filters=[0,1].map(()=>{const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=hz;f.Q.value=Q;return f});
  const gain=ctx.createGain();gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(.9,ctx.currentTime+.03);
  node.connect(filters[0]);filters[0].connect(filters[1]);filters[1].connect(gain);gain.connect(ctx.destination);node.start();
  this.loupeStop(.03);
  this.loupe={node,filters,gain,t,half,hz,Q,key,a,b};this.requestDraw();
 }
 loupeStop(fade=.04){
  const lp=this.loupe;if(!lp)return;this.loupe=null;
  try{
   const ctx=lp.gain.context,now=ctx.currentTime;
   lp.gain.gain.cancelScheduledValues(now);lp.gain.gain.setValueAtTime(lp.gain.gain.value,now);lp.gain.gain.linearRampToValueAtTime(0,now+fade);
   lp.node.stop(now+fade+.01);
   root.setTimeout(()=>{try{lp.node.disconnect()}catch{}for(const f of lp.filters||[])try{f.disconnect()}catch{}try{lp.gain.disconnect()}catch{}},Math.round((fade+.05)*1000));
  }catch{}
  this.requestDraw();
 }
 /* ---------- session ---------- */
 /** a short visible message on the spectrum and in the parameter row (the editor status line is for screen readers) */
 syncMorphStarCursor(){
  const canvas=this.ed.options.detailCanvas;
  if(!canvas)return;
  const ax=this.hover?.shift?'vert':(this.morphAxis||'free');
  const starActive=this.painting()&&this.tool==='morph'&&this.morphMode==='push'&&ax==='free'&&(this.morphCursor||'complement')!=='off';
  if(starActive){if(canvas.dataset.xweMorphStarCursor!=='true')canvas.dataset.xweMorphStarCursor='true'}
  else if(canvas.dataset.xweMorphStarCursor!==undefined)delete canvas.dataset.xweMorphStarCursor;
 }
 setMorphCursor(mode,announce=false){
  const entry=MORPH_CURSOR_MODES.find(m=>m[0]===mode)||MORPH_CURSOR_MODES[0];
  this.morphCursor=entry[0];
  try{root.localStorage?.setItem(MORPH_CURSOR_KEY,entry[0])}catch{}
  for(const inst of live){if(inst!==this){inst.morphCursor=entry[0];inst.sync()}}
  this.sync();
  if(announce)this.notice(`Star cursor: ${entry[1]} — ${entry[2]}`,2600);
 }
 cycleMorphCursor(){
  const idx=MORPH_CURSOR_MODES.findIndex(m=>m[0]===this.morphCursor);
  const next=MORPH_CURSOR_MODES[(idx+1)%MORPH_CURSOR_MODES.length][0];
  this.setMorphCursor(next,true);
 }
 notice(text,ms=4200){this.noticeText=text;this.noticeUntil=performance.now()+ms;this.ed.setStatus(text);if(this.info)this.info.textContent=text;this.requestDraw();root.setTimeout(()=>{this.sync();this.requestDraw()},ms+30)}
 /** Painting works anywhere in the file (the purple mask only decides what is heard and sent on). The session is a window of at most
     20 s around where the stroke starts; a stroke outside an open session GROWS it (whole hops, the strokes keep their place); beyond
     20 s the open window is applied (one undo step) and a new one opens there. */
 ensureSession(atFrame=null,margin=0){
  const doc=this.ed.doc,core=P();if(!doc||!core)return null;
  if(this.session){
   if(sameAudioDoc(this.session.doc,doc))this.session.doc=doc;
   else this.discard('The audio changed: the open spectral edits were discarded.');
  }
  const sr=doc.sampleRate,view=doc.viewport,A=0,B=doc.frames,max=Math.round(MAX_SEC*sr);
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
    if(atFrame>=s.a&&atFrame<=s.b)return s;/* inside, only the margin cannot grow (mask edge or 20 s): paint in the open window */
    this.notice(`Applying the open ${MAX_SEC} s spectral window (one undo step) — then paint on here.`);
    this.autoApply=this.apply().then(()=>{this.autoApply=null;this.notice('Applied. The stroke continues in a new window.',2500)});
    return null;
   }
  }
  let a=A,b=B;
  if(b-a>max){const c=clamp(Math.round(atFrame??(A+B)/2),A+max/2,B-max/2);a=Math.round(c-max/2);b=a+max}
  if((b-a)/sr<MIN_SEC){this.notice('The audio is shorter than '+MIN_SEC*1000+' ms: nothing to paint.');return null}
  const lay=core.layout(a,b),C=Math.min(2,doc.channels.length),n=lay.frames*core.ROWS;
  const fields={gain:[],dy:[],dx:[]};for(let c=0;c<C;c++){const g=new Float32Array(n);g.fill(1);fields.gain.push(g);fields.dy.push(new Float32Array(n));fields.dx.push(new Float32Array(n))}
  const e0=Math.max(0,a-core.N),e1=Math.min(doc.frames,b+core.N);
  this.session={id:++this.job,doc,sr,a,b,lay,C,fields,baseAsset:this.ed.source?.sourceAsset||this.ed.committedAsset||null,excerpt:{start:e0,channels:doc.channels.slice(0,C).map(ch=>ch.slice(e0,e1))},
   preview:null,work:null,asset:null,vis:[],visDirty:null,version:0,renderedVersion:-1,renderCache:new Map()};
  this.undoStack=[];this.redoStack=[];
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
  for(const name of Object.keys(s.fields))s.fields[name]=move(s.fields[name],core.FIELD_DEFAULTS[name]||0);
  const shift=e=>{e.cols=e.cols.map(c=>c+off);e.c0+=off;e.c1+=off;for(const k of ['before','after'])e[k]=new Map([...e[k]].map(([c,v])=>[c+off,v]))};
  this.undoStack.forEach(shift);this.redoStack.forEach(shift);
  if(this.pending){this.pending.resolve(false);this.pending=null}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  this.cancelQueuedRenders();
  const e0=Math.max(0,a2-core.N),e1=Math.min(doc.frames,b2+core.N);
  Object.assign(s,{a:a2,b:b2,lay,id:++this.job,excerpt:{start:e0,channels:doc.channels.slice(0,s.C).map(ch=>ch.slice(e0,e1))},analysis:null,preview:null,work:null,workPool:null,asset:null,vis:[],visDirty:null,rendered:false,renderedVersion:-1,renderCache:new Map(),skel:null,skelId:0,skelPending:false,tracks:null,tracksId:0,voices:null,liveDirty:null});s.version++;
  this.warp=null;this.warpImg=null;this.warpPx=null;s.wetKey={};s.wetJobs={};s.wetAssets={};s.donorSent={};if(s.donorAnchor)for(const k in s.donorAnchor)s.donorAnchor[k]+=off;this.pSel=new Set();this.pEdit=null;this.updateVis(0,lay.frames-1,0,R-1);this.initRunner(s);this.scheduleRender(0);
  this.notice(`Spectral window widened to ${(a2/s.sr).toFixed(1)}–${(b2/s.sr).toFixed(1)} s.`,2500);
 }
 cancelQueuedRenders(){
  this.renderQueued=false;
  if(this._queuedResolvers.length){const rs=this._queuedResolvers;this._queuedResolvers=[];for(const r of rs)try{r(false)}catch{}}
 }
 clearOverlay(){
  if(this.overlay){try{const ctx=this.overlay.getContext('2d');if(ctx)ctx.clearRect(0,0,this.overlay.width,this.overlay.height)}catch{}}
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
  this.loupeStop(.01);
  this.bypassPreview=false;
  this.session=null;this.undoStack=[];this.redoStack=[];this.warp=null;this.warpImg=null;this.warpPx=null;this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
  this.clearOverlay();
  if(message)this.ed.setStatus(message);
  this.ed.options.onViewChange?.();this.sync();
 }
 /** the edit layer is dropped ONLY when the underlying PCM audio changes (never on purple mask or viewport changes) */
 docChanged(){
  if(this.gridCache&&!sameAudioDoc(this.gridCache.doc,this.ed.doc)){this.stopGridPreview();this.gridCache=null}
  if(this.gridJob&&!sameAudioDoc(this.gridDoc,this.ed.doc)){try{this.gridJob.abort()}catch{}}
  this.ed.refreshGridStatus?.();
  if(!this.session||this.applying){this.warp=null;this.warpImg=null;this.warpPx=null;this.clearOverlay();return}
  if(sameAudioDoc(this.session.doc,this.ed.doc)){this.session.doc=this.ed.doc;this.requestDraw();return}
  this.discard(this.dirty?'The audio changed: the open spectral edits were discarded.':null);
 }
 /* ---------- worker ---------- */
 workerOK(){
  if(this.worker||this.workerFailed)return !!this.worker;
  try{
   const body="const sessions=new Map();"+
    "self.onmessage=function(e){const d=e.data;try{if(d.kind==='init'){sessions.clear();sessions.set(d.id,P.analyze(d.excerpt,d.sampleRate,d.a,d.b));}"+
    "else if(d.kind==='skel'){const an=sessions.get(d.id);if(an){if(!an._tracks)an._tracks=P.partials(an);if(!an._skel)an._skel=P.skeleton(an._tracks,an.lay.frames);self.postMessage({kind:'skel',id:d.id,tracks:an._tracks,skel:an._skel});}}"+
    "else if(d.kind==='donor'){const an=sessions.get(d.id);if(an){an.donors=an.donors||{};an.donors[d.slot]=P.prepDonor(d.excerpt,d.sampleRate,d.band);}}"+
    "else if(d.kind==='wet'){const an=sessions.get(d.id);if(an){an.wets=an.wets||{};an.wets[d.slot]=P.analyze(d.excerpt,d.sampleRate,d.a,d.b);}}"+
    "else if(d.kind==='render'){const an=sessions.get(d.id);if(!an)throw new Error('spectral session not analysed');const dn={};let wantSkel=false;for(const k in (d.donorCfg||{}))if(d.donorCfg[k]&&d.donorCfg[k].needSkel){wantSkel=true;break;}"+
    "if(wantSkel&&!an._skel){if(!an._tracks)an._tracks=P.partials(an);an._skel=P.skeleton(an._tracks,an.lay.frames);self.postMessage({kind:'skel',id:d.id,tracks:an._tracks,skel:an._skel});}"+
    "for(const k in (d.donorCfg||{}))if(an.donors&&an.donors[k]){const c=Object.assign({},d.donorCfg[k],{data:an.donors[k]});if(c.needSkel&&an._skel){const sk=an._skel;if(c.follow!==false)c.skel={f0:sk.f0,w:sk.w,vAmp:sk.vAmp,vid:sk.vid,age:sk.age,noteLen:sk.noteLen,maxNotes:sk.maxNotes};c.flux=sk.flux||null;if((c.timing==='elastic'||c.timing==='notes')&&sk.notes)c.onsets=sk.onsets;}dn[k]=c;}"+
    "const out=P.render(an,d.fields,{ipdLock:d.ipdLock,engine:d.engine,wets:an.wets||{},donors:dn});"+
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
  if(this.workerOK())this.worker.postMessage({kind:'init',id:s.id,excerpt:s.excerpt,sampleRate:s.sr,a:s.a,b:s.b});
  else s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);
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
  return set.ch;
 }
 stackSig(){const pr=this.session?.paramRev||0;return this.engine+(pr?'|p'+pr:'')+'|'+this.undoStack.map(e=>e.id||0).join(',')}
 /** Instant 0 ms restore of a previously rendered stroke state (Undo / Redo / engine toggle) — zero worker recompute & zero spectrogram rebuild */
 restoreCachedRender(){
  const s=this.session;if(!s||!s.renderCache||!this.dirty)return false;
  const sig=this.stackSig(),hit=s.renderCache.get(sig);if(!hit)return false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  s.preview=hit.preview;
  const work=this.previewWork(s,hit.preview);
  s.work=work;
  s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:hit.stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:hit.stateKey};
  s.rendered=true;s.renderedVersion=s.version;this.warp=null;s.liveDirty=null;
  this.ed.options.onViewChange?.();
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
 /** starts a render of the current fields (single-flight in the worker: never piles up stale 28 MB jobs); resolves when THIS state's result is in */
 renderNow(){
  const s=this.session;if(!s)return Promise.resolve(false);
  const wait=this.wetsReady();if(wait)return wait.then(ok=>ok&&this.session===s?this.renderNow():false);
  const sig=this.stackSig();
  /* Single-flight coalescing: if the worker is already computing an earlier job, coalesce all newer edits into ONE follow-up render once it returns (0 MB extra copies, zero OOM pile-up). */
  if(this.worker&&this.workerBusy){
   if(this.pending&&this.pending.session===s&&this.pending.version===s.version&&this.pending.sig===sig&&!this.renderQueued)return this.pending.promise;
   this.renderQueued=true;this.sync();
   return new Promise(resolve=>{this._queuedResolvers.push(resolve)});
  }
  const waiting=this._queuedResolvers.length?this._queuedResolvers.splice(0):null;
  this.renderQueued=false;
  /* L+R coupling: the core keeps the stereo phase wherever L and R carry the same shift (L+R strokes); L- or R-only edits stay free */
  const job=++this.job,fields={},ipdLock=s.C===2,version=s.version,engine=this.engine;
  /* optional fields that are back at their default everywhere (undone, restored) are not sent: less copying, less worker memory */
  const defs=P().FIELD_DEFAULTS,neutral=(arr,d)=>arr.every(f=>{for(let i=0;i<f.length;i++)if(f[i]!==d)return false;return true});
  for(const [name,arr] of Object.entries(s.fields)){if(name!=='gain'&&name!=='dy'&&name!=='dx'&&neutral(arr,defs[name]||0))continue;fields[name]=arr.map(f=>f.slice())}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  let resFn=null;
  const p=new Promise(resolve=>{resFn=ok=>{resolve(ok);if(waiting)for(const r of waiting)try{r(ok)}catch{}}});
  this.pending={job,resolve:resFn,promise:p,session:s,version,sig};
  this.sendDonors(s);const donorCfg=this.donorCfg(s);
  if(this.worker){this.workerBusy=true;this.worker.postMessage({kind:'render',id:s.id,job,fields,ipdLock,engine,donorCfg},Object.values(fields).flat().map(f=>f.buffer))}
  else root.setTimeout(()=>{try{if(!s.analysis)s.analysis=P().analyze(s.excerpt,s.sr,s.a,s.b);const dn={};for(const [k,c] of Object.entries(donorCfg))if(s.analysis.donors?.[k])dn[k]={...c,data:s.analysis.donors[k]};const out=P().render(s.analysis,fields,{ipdLock,engine,wets:s.analysis.wets||{},donors:dn});this.onWorker({kind:'result',id:s.id,job,channels:out.channels,peak:out.peak,nonFinite:out.nonFinite})}catch(error){this.onWorker({kind:'error',id:s.id,job,message:String(error?.message||error)})}},0);
  this.sync();return p;
 }
 onWorker(d){
  if(d.kind==='skel'){
   const s=this.session;
   if(s&&d.id===s.id){
    s.skelPending=false;
    if(d.tracks){s.tracks=d.tracks;s.tracksId=s.id;this.syncPartials()}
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
  const stateKey=`sp:${this._instId}:${s.id}:${p.sig||p.version}`;
  s.preview=d.channels;
  const work=this.previewWork(s,d.channels);
  s.work=work;
  s.asset=s.C>1?{channelCount:2,leftSamples:work[0],rightSamples:work[1],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey}:{channelCount:1,leftSamples:work[0],monoSamples:work[0],sampleRate:s.sr,__specStateKey:stateKey};
  if(s.baseAsset&&!SPEC()?.hasState?.(s.asset))SPEC()?.seedFrom?.(s.baseAsset,s.asset,s.a,s.b);
  if(s.renderCache&&p.sig){
   s.renderCache.delete(p.sig);
   s.renderCache.set(p.sig,{preview:d.channels,stateKey,bytes:d.channels.reduce((n,c)=>n+c.byteLength,0)});
   /* instant Undo/Redo for the last steps: at most 12 states and RENDER_CACHE_BYTES of preview PCM (a 20 s stereo window ≈ 7 MB each) */
   let bytes=0;for(const v of s.renderCache.values())bytes+=v.bytes;
   while(s.renderCache.size>2&&(s.renderCache.size>12||bytes>RENDER_CACHE_BYTES)){const k=s.renderCache.keys().next().value;bytes-=s.renderCache.get(k).bytes;s.renderCache.delete(k)}
  }
  s.rendered=true;s.renderedVersion=p.version;
  if(d.peak>1)this.ed.setStatus(`Spectral preview peaks at ${(20*Math.log10(d.peak)).toFixed(1)} dBFS: lower the intensity or apply gain later.`);
  this.ed.options.onViewChange?.();this.sync();p.resolve(true);
  if(this.renderQueued&&this.session&&!this.stroke)this.flushQueuedRender();
 }
 /** the shown waveform/spectrum: the preview while a session with edits is open */
 displayAsset(asset){const s=this.session;if(!s?.asset||!this.dirty||this.bypassPreview||this.ed.activeWorkspace==='scratch')return asset;const ed=this.ed;return asset&&(asset===ed.committedAsset||asset===ed.source?.sourceAsset||asset===s.baseAsset)?s.asset:asset}
 previewChannels(){return this.ed.activeWorkspace!=='scratch'&&this.hasPreview()?this.session.work:null}
 /* ---------- geometry ---------- */
 /** pointer → session coordinates in the visible frequency window; a stroke keeps the lane it started in */
 geometry(clientX,clientY,lockLane=null,cachedRect=null){
  const ed=this.ed,doc=ed.doc,canvas=ed.options.detailCanvas,rect=cachedRect||canvas.getBoundingClientRect(),view=doc.viewport,span=Math.max(1,view.end-view.start),f=this.fv();
  const stereo=doc.channels.length===2,laneH=stereo?rect.height/2:rect.height,y=clientY-rect.top,lane=lockLane??(stereo&&y>=laneH?1:0);
  const u=clamp(f.lo+(f.hi-f.lo)*(1-(y-lane*laneH)/laneH),0,1),frame=view.start+clamp((clientX-rect.left)/rect.width,0,1)*span;
  return {rect,laneH,lane,u,frame,framesPerPx:span/rect.width,uPerPx:(f.hi-f.lo)/laneH,stereo};
 }
 /* ---------- strokes ---------- */
 pointerDown(event){
  const ed=this.ed;
  if(!this.painting()||event.button!==0||!ed.doc||ed.goldenMoveArmed)return false;
  /* while a painting tool is chosen the whole spectrum belongs to the brush: the purple mask is moved / resized on the Taktometer (or with the Mask tool, V).
     Offline Effect Chain stages no longer block Spectral Paint — they feed the FX Brush directly and are preserved cleanly on Apply Spectral. */
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  this.loupeStop();
  if(this.tool==='partial'){this.partialDown(event);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&event.altKey){const g=this.geometry(event.clientX,event.clientY);this.cloneSrc={frame:g.frame,u:g.u,lane:g.lane};this.cloneOff=null;this.notice('Clone source set at '+(g.frame/this.ed.doc.sampleRate).toFixed(2)+' s · '+Math.round(P().uToHz(g.u,this.ed.doc.sampleRate))+' Hz — now paint where it should appear.',3000);return true}
  if(this.tool==='clone'&&this.cloneMode==='clone'&&!this.cloneSrc){this.notice('Clone: Alt-click the place to copy from first.',2800);return true}
  if((this.tool==='stamp'||this.tool==='timbre')&&(this.stampPhase==='selecting'||!this.stamp)){this.captureGesture(event);return true}
  if(this.tool==='donor'&&(this.stampPhase==='selecting'||!this.donorSlot)){if(!this.donorSlot&&this.stampPhase!=='selecting'){this.notice('Choose a donor above, or capture one from this song: drag a rectangle (R).',3500);this.stampPhase='selecting';this.syncDonor()}this.captureGesture(event);return true}
  const g=this.geometry(event.clientX,event.clientY);
  /* at least 1 s (and the brush / the stamp) of room around the stroke, so nothing thins out at a window edge */
  const margin=()=>{const sr=this.ed.doc.sampleRate,cl=this.tool==='clone'?(this.cloneMode==='heal'?this.size*2*g.framesPerPx:Math.abs(g.frame-(this.cloneOff?g.frame-this.cloneOff.frame:this.cloneSrc?.frame??g.frame))):0,st=this.tool==='stamp'&&this.stamp?this.stampPlace(g,event.shiftKey).ex*P().HOP:0;return Math.round(Math.max(sr,this.size*g.framesPerPx+sr*.5,st+sr*.5,cl+this.size*g.framesPerPx+sr*.25))};
  const s=this.ensureSession(g.frame,margin());
  if(!s){
   if(this.autoApply){
    /* the open window is being applied: keep the gesture, replay it in the new window as soon as that is ready */
    const id=event.pointerId,first={clientX:event.clientX,clientY:event.clientY,altKey:event.altKey,shiftKey:event.shiftKey,pointerId:id,button:0},buf=[];let released=false;
    const keep=e=>{if(e.pointerId!==id)return;e.stopPropagation();buf.push({clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey,pointerId:id})};
    const rel=e=>{if(e.pointerId!==id)return;e.stopPropagation();released=true};
    root.addEventListener('pointermove',keep,true);root.addEventListener('pointerup',rel,true);root.addEventListener('pointercancel',rel,true);
    this.autoApply.then(()=>{
     root.removeEventListener('pointermove',keep,true);root.removeEventListener('pointerup',rel,true);root.removeEventListener('pointercancel',rel,true);
     const s2=this.ensureSession(this.geometry(first.clientX,first.clientY).frame,margin());if(!s2)return;
     this.startStroke(first,s2);for(const e of buf)this.strokeTo(e);
     if(released)this.finishStroke?.();
    });
   }
   this.sync();return true;
  }
  this.startStroke(event,s);return true;
 }
 /** begins a stroke at a pointer position (a real event or a replayed one) and follows the pointer until it is released */
 startStroke(event,s){
  if(this.bypassPreview){this.bypassPreview=false;this.ed.options.onViewChange?.()}
  const ed=this.ed,g=this.geometry(event.clientX,event.clientY),tool=this.tool;
  const chans=this.paintChans(g.lane);
  this.ensureFields(this.fieldsFor(tool));
  if(tool==='fx'||(tool==='gradient'&&this.gradTool==='fx'))this.prewarmFx();
  /* copy-on-write: a column's fields are saved the first time this stroke touches it (undo needs only those) */
  this.stroke={id:event.pointerId,t0:performance.now(),tool,chans,base:new Map(),weight:new Map(),box:{c0:Infinity,c1:-1,r0:Infinity,r1:-1},start:{x:event.clientX,y:event.clientY,u:g.u,frame:g.frame},
   last:{x:event.clientX,y:event.clientY,u:g.u,frame:g.frame},lane:g.lane,alt:event.altKey,shift:event.shiftKey};
  if(tool==='donor'&&this.donorSlot){this.lastDonorCol=Math.round(this.brushAt(g).col);s.donorAnchor||(s.donorAnchor={});if(s.donorAnchor[this.donorSlot]==null)s.donorAnchor[this.donorSlot]=Math.round(this.brushAt(g).col)}/* the donor's time 0 sits where it is first painted */
  if(tool==='clone'){/* aligned clone: the offset (target − source) is fixed by the first stroke after a source was set, and kept */
   if(this.cloneMode==='clone'){if(!this.cloneOff&&this.cloneSrc)this.cloneOff={frame:g.frame-this.cloneSrc.frame,u:g.u-this.cloneSrc.u};this.stroke.off=this.cloneOff}
   else{const hop=this.size*2*g.framesPerPx;this.stroke.off={frame:event.altKey?-hop:hop,u:0}}}
  if(tool==='stamp'){this.placeStamp(g);this.endStroke();return}/* one click = one stamp = one undo step */
  this.penInput(event);
  if(tool!=='line'&&tool!=='gradient')this.dab(g,0,0);
  const timed=tool==='morph'&&this.morphMode!=='push'||tool==='spray'||AIR_TOOLS.has(tool)&&this.flow<1;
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
  const rect=this.ed.options.detailCanvas?.getBoundingClientRect?.()||null;
  if(st.tool==='line'||st.tool==='gradient'){const g=this.geometry(e.clientX,e.clientY,st.lane,rect);st.last={x:e.clientX,y:e.clientY,u:g.u,frame:g.frame};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};this.requestDraw();return}
  const dx=e.clientX-st.last.x,dy=e.clientY-st.last.y,dist=Math.hypot(dx,dy),steps=Math.max(1,Math.ceil(dist/Math.max(2,this.size*.25)));
  const g1=this.geometry(e.clientX,e.clientY,st.lane,rect),dU=(g1.u-st.last.u)/steps,dF=(g1.frame-st.last.frame)/steps;
  for(let i=1;i<=steps;i++){const t=i/steps;this.dab(this.geometry(st.last.x+dx*t,st.last.y+dy*t,st.lane,rect),dU,dF)}
  st.last={x:e.clientX,y:e.clientY,u:g1.u,frame:g1.frame};this.hover={x:e.clientX,y:e.clientY,shift:e.shiftKey,alt:e.altKey};this.requestDraw();
 }
 /** a pen: its pressure scales the strength of every imprint (0.15 … 1), its tilt turns a flat tip (tiltX/tiltY → angle) */
 penInput(e){const st=this.stroke;if(!st)return;if(e.pointerType==='pen'&&this.penPressure){st.pressure=clamp(Number(e.pressure)||0,.15,1);if((e.tiltX||e.tiltY)&&this.roundness<.98)st.tilt=Math.atan2(e.tiltY||0,e.tiltX||0)*180/Math.PI}else{st.pressure=1;st.tilt=null}}
 /** session column / row of a pointer position and the brush radii in columns / rows */
 brushAt(g){
  const s=this.session,core=P(),R=core.ROWS;
  return {col:(g.frame-(s.lay.first+core.N/2))/core.HOP,row:g.u*(R-1),rc:Math.max(.5,this.size*g.framesPerPx/core.HOP),rr:Math.max(.5,this.size*g.uPerPx*(R-1))};
 }
 /** strength of the tip at distance d (0 centre … 1 rim): the hard core (hardness) is full strength, then the chosen profile */
 tipKern(d){
  if(d>=1)return 0;const inner=this.profile==='hard'?0:Math.min(.98,this.hardness),t=d<=inner?0:(d-inner)/(1-inner);
  if(this.profile==='custom'){const c=this.curve,x=t*(c.length-1),i=Math.min(c.length-2,Math.floor(x)),f=x-i;return clamp(c[i]*(1-f)+c[i+1]*f,0,1)}
  return clamp((PROFILE_FN[this.profile]||PROFILE_FN.smooth)(t),0,1);
 }
 /** the brush tip as a weight over session cells: an ellipse of radius Size × Size·roundness, turned by the angle — on SCREEN, so the
     tip looks and acts the same at every zoom; a turned flat tip follows a glide */
 tipFn(g,col,row){
  const core=P(),R=core.ROWS,pxC=core.HOP/g.framesPerPx,pxR=1/((R-1)*g.uPerPx),a=(this.stroke?.tilt??this.angle)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),rx=this.size,ry=Math.max(1,this.size*this.roundness);
  return (c,r)=>{const x=(c-col)*pxC,y=-(r-row)*pxR,u=x*ca+y*sa,v=-x*sa+y*ca;return this.tipKern(Math.hypot(u/rx,v/ry))};
 }
 tipFlow(tool){return AIR_TOOLS.has(tool)?Math.min(1,this.flow*(this.flowScale||1)):1}
 saveCol(c){const s=this.session,st=this.stroke,R=P().ROWS,o=c*R,v={};for(const n of Object.keys(s.fields))v[n]=s.fields[n].map(f=>f.slice(o,o+R));st.base.set(c,v);st.weight.set(c,new Float32Array(R))}
 /** visits the cells of a box; weight(c, r) → 0…1. Paint tools keep the strongest weight the stroke has given a cell (overlapping dabs do
     not pile up, a stroke is like one coat of paint); apply(i, r, ch, base, w, c) writes the fields from the column's state before the stroke */
 cells(c0,c1,r0,r1,weight,apply,keepMax=true,flow=1){
  const s=this.session,st=this.stroke,R=P().ROWS,M=s.lay.frames;
  c0=Math.max(0,Math.floor(c0));c1=Math.min(M-1,Math.ceil(c1));r0=Math.max(0,Math.floor(r0));r1=Math.min(R-1,Math.ceil(r1));if(c0>c1||r0>r1)return false;
  let hit=false,hr0=R,hr1=-1,hc0=M,hc1=-1;const rm=st.id>=0&&st.tool&&RHYTHM_TOOLS.has(st.tool)?this.rhythmCols():null,pr=st.id>=0?(st.pressure??1):1;/* only real brush strokes, not programmatic ones (Alt-capture cut, partial edits) */
  for(let c=c0;c<=c1;c++){
   for(let r=r0;r<=r1;r++){
    let w=weight(c,r);if(!(w>0))continue;if(rm){w*=rm[c];if(!(w>0))continue}if(pr!==1)w*=pr;
    if(!st.base.has(c))this.saveCol(c);
    let ww=w;
    if(keepMax){const wc=st.weight.get(c);if(flow<1){ww=Math.min(1,wc[r]+w*flow);if(ww<=wc[r]+1e-6)continue}else if(w<=wc[r])continue;wc[r]=ww}
    const base=st.base.get(c),i=c*R+r;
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
   F.add[ch][i]=b.add[ch][r]+amp*w;const g=grainOf?grainOf(c,r):this.tone,g0=b.grain[ch][r];F.grain[ch][i]=g0+(g-g0)*Math.min(1,w*2.5)};
  if(tool==='brush')return (i,r,ch,b,w)=>{F.gain[ch][i]=b.gain[ch][r]*Math.pow(10,sgn*24*I*w/20)};
  if(tool==='formant')return (i,r,ch,b,w)=>{F.gain[ch][i]=b.gain[ch][r]*Math.pow(10,sgn*15*I*w/20)};
  if(tool==='eraser'&&this.eraserMode==='restore'){const defs=P().FIELD_DEFAULTS;return (i,r,ch,b,w)=>{const k=I*w;for(const n of Object.keys(F)){const d=defs[n]||0,v=b[n]?.[ch]?.[r];if(v!=null)F[n][ch][i]=v+(d-v)*k}}}
  if(tool==='eraser')return cut;
  if(tool==='phase'){const d=this.phaseMode==='robot'?-1:1;return alt?(i,r,ch,b,w)=>{F.phase[ch][i]=b.phase[ch][r]*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F.phase[ch][i]=clamp(b.phase[ch][r]+d*I*w,-1,1)}}
  if(tool==='donor'){if(!this.donorSlot)return null;const n='dn:'+this.donorSlot+':'+this.donorMode;return alt?(i,r,ch,b,w)=>{F[n][ch][i]=(b[n]?.[ch]?.[r]||0)*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F[n][ch][i]=clamp((b[n]?.[ch]?.[r]||0)+I*w,0,1)}}
  if(tool==='fx'){const n='fx:'+this.fxType;return alt?(i,r,ch,b,w)=>{F[n][ch][i]=(b[n]?.[ch]?.[r]||0)*Math.max(0,1-I*w)}:(i,r,ch,b,w)=>{F[n][ch][i]=clamp((b[n]?.[ch]?.[r]||0)+I*w,0,1)}}
  if(tool==='clone'){const off=this.stroke?.off;if(!off)return null;const dx=clamp(off.frame/P().HOP,-400,400),du=clamp(off.u,-.5,.5);
   /* the warp reads the content at (m − dx, u − dy): the source, shifted by the fixed offset */
   return (i,r,ch,b,w)=>{F.dx[ch][i]=b.dx[ch][r]+(dx-b.dx[ch][r])*w;F.dy[ch][i]=b.dy[ch][r]+(du-b.dy[ch][r])*w}}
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
  if(tool==='harmonic'){
   /* fundamental at the pointer, overtones at their OWN pitches (n · f0), each a thin line the core turns into a sine */
   const sr=s.sr,f0=core.uToHz(g.u,sr),ratio=1-.8*this.rolloff,rrh=2.4,rch=Math.max(1,rc*.6),put=this.writer(tool,alt);
   for(let h=1;h<=Math.round(this.partials);h++){const u=core.hzToU(f0*h,sr);if(u>1)break;const rw=u*(R-1),a=Math.pow(ratio,h-1);
    this.cells(col-rch,col+rch,rw-rrh,rw+rrh,ellipse(col,rw,rch,rrh,.35,a),put)}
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
   /* the source's spectral profile laid along the stroke: its fundamental sits at the pointer (Shift: at the stroke's start pitch), the
      partials keep their ratios (a shift on the log axis), the tip profile shapes it in time */
   const src=this.timbreSource();if(!src)return;
   const rp=(st.shift?st.start.u:g.u)*(R-1),q=src.rpsr,P0=src.prof,H=P0.length;
   const at=y=>{if(y<0||y>H-1)return 0;const y0=Math.floor(y),f=y-y0;return P0[y0]*(1-f)+(y0+1<H?P0[y0+1]:0)*f};
   this.cells(col-rc,col+rc,rp+(src.refY-(H-1))*q,rp+src.refY*q,(c,r)=>{const t=this.tipKern(Math.abs(c-col)/rc);return t?t*at(src.refY-(r-rp)/q):0},this.writer(tool,alt,()=>src.grain),true,this.tipFlow(tool));
   return;
  }
  if(tool==='formant'){
   /* the vowel's formant envelope over the whole column (a vowel is a spectral shape), faded in time with the brush */
   const sr=s.sr,L=Math.log(core.maxHz(sr)/core.MIN_HZ),sig=.2*Math.LN2/L*(R-1),fs=VOWELS[this.vowel].map(([hz,lv])=>[core.hzToU(hz,sr)*(R-1),lv]);
   this.cells(col-rc,col+rc,0,R-1,(c,r)=>{const t=this.tipKern(Math.abs(c-col)/rc);if(!t)return 0;let e=0;for(const [fr,lv] of fs){const d=(r-fr)/sig;e=Math.max(e,lv*Math.exp(-d*d))}return t*e},this.writer(tool,alt),true,this.tipFlow(tool));
   return;
  }
  const put=this.writer(tool,alt);if(!put)return;
  const tip=this.tipFn(g,col,row),flow=this.tipFlow(tool);
  if(tool==='noise'){const keep=this.tone;this.tone=0;this.cells(col-rc,col+rc,row-rr,row+rr,tip,put,true,flow);this.tone=keep;return}
  this.cells(col-rc,col+rc,row-rr,row+rr,tip,put,true,flow);
 }
 morphDab(col,row,rc,rr,inner,dU,dF){
  const st=this.stroke,F=this.session.fields,R=P().ROWS,HOP=P().HOP,I=this.intensity,alt=st.alt;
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
   else if(mode==='relax'){const k=1-Math.min(1,.12*I*w);if(allowY)DY[i]*=k;if(allowX)DX[i]*=k}
  },false);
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
  const v=this.ed.doc.viewport,span=Math.max(1,v.end-v.start),pxX=c=>rect.left+((s.lay.first+c*core.HOP+core.N/2)-v.start)/span*rect.width,pxY=r=>laneTop+(1-(r/(R-1)-f.lo)/(f.hi-f.lo))*ga.laneH;
  const prof=t=>this.tipKern(1-t);/* rim → centre: rises from 0 to 1 */
  const fall=!!st.alt,inner=this.profile==='hard'?1:Math.min(.98,this.hardness);
  const xs=[a.x,b.x].map(x=>(this.geometry(x,a.y,st.lane).frame-(s.lay.first+core.N/2))/core.HOP),ys=[ga.u,gb.u].map(u=>u*(R-1));
  const pad=c=>c,colPad=half*ga.framesPerPx/core.HOP+1,rowPad=half*ga.uPerPx*(R-1)+1;
  this.cells(Math.min(...xs)-colPad,Math.max(...xs)+colPad,Math.min(...ys)-rowPad,Math.max(...ys)+rowPad,(c,r)=>{
   const dx=pxX(c)-a.x,dy=pxY(r)-a.y,t=(dx*ux+dy*uy)/L,d=Math.abs(-dx*uy+dy*ux)/half;if(t<0||t>1||d>=1)return 0;
   const side=d<=inner?1:kern((d-inner)/(1-inner),0);return side*prof(fall?1-t:t);
  },put);
 }
 /** Line: a straight, thin tone line from press to release (Shift: constant pitch); the core plays it as a sine gliding along the line */
 lineDabs(){
  const st=this.stroke,s=this.session,core=P(),R=core.ROWS;if(!st||!s)return;
  const a=st.start,b=st.last,uB=st.shift?a.u:b.u;
  const ca=(a.frame-(s.lay.first+core.N/2))/core.HOP,cb=(b.frame-(s.lay.first+core.N/2))/core.HOP,ra=a.u*(R-1),rb=uB*(R-1);
  const g=this.geometry(b.x,b.y,st.lane),{rc}=this.brushAt(g),th=2.4,tc=Math.max(.8,rc*.1),put=this.writer('line',st.alt);/* a thin line: the core plays it as ONE sine at the painted pitch */
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(cb-ca),Math.abs(rb-ra)/th))*2);
  for(let k=0;k<=n;k++){const t=k/n,cc=ca+(cb-ca)*t,rw=ra+(rb-ra)*t;this.cells(cc-tc,cc+tc,rw-th,rw+th,(c,r)=>kern(Math.hypot((c-cc)/tc,(r-rw)/th),.4),put)}
 }
 /** Stamp: the stamp's picture (scaled, rotated, mirrored) becomes energy in the grid; Alt carves its shape out of what is there */
 placeStamp(g){
  const st=this.stroke,s=this.session,stamp=this.stamp;if(!st||!s||!stamp)return;
  const core=P(),R=core.ROWS,pl=this.stampPlace(g,st.shift),col=(g.frame-(s.lay.first+core.N/2))/core.HOP,row=pl.u*(R-1),I=this.intensity,F=s.fields;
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
  const g0=this.geometry(event.clientX,event.clientY),id=event.pointerId;
  this.capture={x0:event.clientX,y0:event.clientY,x1:event.clientX,y1:event.clientY,lane:g0.lane,alt:event.altKey};
  const move=e=>{if(e.pointerId!==id||!this.capture)return;e.stopPropagation();Object.assign(this.capture,{x1:e.clientX,y1:e.clientY,alt:e.altKey});this.requestDraw()};
  const up=e=>{if(e.pointerId!==id)return;e.stopPropagation();root.removeEventListener('pointermove',move,true);root.removeEventListener('pointerup',up,true);root.removeEventListener('pointercancel',up,true);
   const c=this.capture;this.capture=null;this.requestDraw();if(c&&e.type==='pointerup'){if(this.tool==='donor')this.captureDonor(c);else this.captureRect(c)}};
  root.addEventListener('pointermove',move,true);root.addEventListener('pointerup',up,true);root.addEventListener('pointercancel',up,true);this.requestDraw();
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
  this.captures.unshift(stamp);this.stamp=stamp;this.stampXf={sx:1,sy:1,rot:0,fx:1,fy:1};this.stampPhase='stamping';this.fillStampSelect();this.syncStamp();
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
  const {c0,c1}=st.box,R=P().ROWS,F=s.fields;
  /* undo entry: the touched columns before and after (whole columns, so later strokes with other row ranges compose exactly) */
  const cols=[...st.base.keys()].sort((a,b)=>a-b),after=new Map(cols.map(c=>{const o=c*R,v={};for(const n of Object.keys(F))v[n]=F[n].map(f=>f.slice(o,o+R));return [c,v]}));
  this.undoStack.push({id:++this._strokeIdSeq,cols,before:st.base,after,c0,c1});this.redoStack=[];s.version++;
  this.flushVis();
  this.ed.setStatus(`Spectral stroke ${this.undoStack.length} · the picture shows the result now; the sound follows… Play, Loop and B · Project hear it; Apply Spectral writes it.`);
  this.scheduleRender();
 }
 writeEntry(entry,which){
  const s=this.session,R=P().ROWS,F=s.fields;
  /* a field created after this entry was recorded is still at its default in these columns (the later strokes are undone first) */
  for(const c of entry.cols){const v=entry[which].get(c),o=c*R;for(const n of Object.keys(v))if(F[n])for(let ch=0;ch<s.C;ch++)F[n][ch].set(v[n][ch],o)}
  this.warp=null;s.liveDirty=null;s.visDirty=null;s.version++;this.updateVis(entry.c0,entry.c1,0,R-1);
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
   this.ed.options.onViewChange?.();this.ed.setStatus('All spectral strokes undone · the original audio shows again (Redo brings them back).');
  }else{
   this.warp=null;this.session.liveDirty=null;
   this.ed.setStatus(e.cleared?'Cleared spectral strokes restored.':'Spectral stroke undone.');
   if(!this.restoreCachedRender())this.scheduleRender();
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
   this.ed.options.onViewChange?.();this.ed.setStatus('Spectral clear redone.');this.sync();return true;
  }
  this.warp=null;this.session.liveDirty=null;
  this.ed.setStatus('Spectral stroke redone.');
  if(!this.restoreCachedRender())this.scheduleRender();
  this.sync();return true;
 }
 clear(){
  const s=this.session;if(!s)return;
  if(!this.dirty){this.discard('Spectral session closed · the original audio is untouched.');return}
  const core=P(),R=core.ROWS,M=s.lay.frames,F=s.fields,defs=core.FIELD_DEFAULTS;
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
  if(!cols.length){this.discard('Spectral edits cleared · the original audio is untouched.');return}
  this.undoStack.push({id:++this._strokeIdSeq,cols,before,after,c0:cols[0],c1:cols[cols.length-1],cleared:true});
  this.redoStack=[];this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;this.warp=null;s.liveDirty=null;s.visDirty=null;this.bypassPreview=false;
  if(this.renderTimer){root.clearTimeout(this.renderTimer);this.renderTimer=0}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this.donorTimer){root.clearTimeout(this.donorTimer);this.donorTimer=0}
  if(this.pending){this.pending.resolve(false);this.pending=null}
  this.cancelQueuedRenders();
  s.preview=null;s.asset=null;s.version++;s.renderedVersion=s.version;
  this.updateVis(cols[0],cols[cols.length-1],0,R-1);
  this.ed.options.onViewChange?.();
  this.notice('Spectral strokes cleared · Ctrl+Z / ↶ Undo brings them back.',3800);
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
   const core=root.__XenWaveCoreW01,doc=ed.doc,F=s.fields,defs=P().FIELD_DEFAULTS;
   const untouched=c=>{for(const n of Object.keys(F)){const a=F[n][c],d=defs[n]||0;for(let i=0;i<a.length;i++)if(a[i]!==d)return false}return true};
   const channels=doc.channels.map((orig,c)=>{if(c>=s.C||untouched(c))return orig;const out=orig.slice();out.set(s.preview[c],s.a);return out});
   /* the purple mask stays as it was: it decides what is heard and sent on, painting does not move it */
   const edited=core.commitRender(doc,{documentId:doc.id,revision:doc.revision,channels,sampleRate:s.sr,selection:{...doc.selection}},{label:'spectral paint'});
   const strokes=this.activeStrokeCount(),adoptAsset=s.asset,dirtyRange={start:s.a,end:s.b};
   this.session=null;this.undoStack=[];this.redoStack=[];this.warp=null;this.warpImg=null;this.warpPx=null;this.pSel=new Set();this.pEdit=null;this.pLevel=0;this.pCents=0;this.pSnap=0;this.pDonor=0;
   this.clearOverlay();
   await ed.publish(edited,`Spectral paint applied (${strokes} stroke${strokes>1?'s':''}, ${ENGINES.find(e=>e[0]===this.engine)[1]})`,{preserveChain:true,adoptAsset,dirtyRange});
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
  const s=this.session;if(!s)return;const R=P().ROWS,M=s.lay.frames,F=s.fields;
  for(let ch=0;ch<s.C;ch++){
   let v=s.vis[ch];if(!v){v=s.vis[ch]=document.createElement('canvas');v.width=M;v.height=R}
   const g=v.getContext('2d'),w=c1-c0+1,h=r1-r0+1,img=g.createImageData(w,h),px=img.data,G=F.gain[ch],D=F.dy[ch],X=F.dx[ch];
   const FXS=Object.keys(F).filter(n=>n.startsWith('fx:')).map(n=>F[n][ch]),DNS=Object.keys(F).filter(n=>n.startsWith('dn:')).map(n=>F[n][ch]),AD=F.add?.[ch],BL=F.blur?.[ch],GT=F.gate?.[ch],SM=F.smear?.[ch],DG=F.dodge?.[ch],PH=F.phase?.[ch],WD=F.width?.[ch],FZ=F.freeze?.[ch];
   for(let c=c0;c<=c1;c++)for(let r=r0;r<=r1;r++){
    const i=c*R+r,o=((r1-r)*w+(c-c0))*4,gain=G[i],moved=Math.min(1,Math.abs(D[i])*R/20+Math.abs(X[i])/8);
    let cr=0,cg=0,cb=0,a=0;
    let fxv=0,dnv=0;for(const A of FXS)if(A[i]>fxv)fxv=A[i];for(const A of DNS)if(A[i]>dnv)dnv=A[i];
    if(moved>.02){cr=192;cg=132;cb=252;a=moved*.75}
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
 ensureOverlay(){
  const canvas=this.ed.options.detailCanvas,parent=canvas?.parentElement;if(!parent)return null;
  let el=this.overlay;
  if(!el||!el.isConnected){el=this.overlay=$('canvas',{class:'xwe-paint-overlay','aria-hidden':'true','data-xwe-paint-overlay':'true'});parent.classList.add('xwe-playhead-owner');parent.append(el);this._ovGeo=null}
  if(el.width!==canvas.width||el.height!==canvas.height){el.width=canvas.width;el.height=canvas.height;this._ovGeo=null}
  this.watchOverlayGeometry(canvas,parent);
  const now=performance.now(),g0=this._ovGeo;
  let g=g0;
  /* SPAINT-PERF-02: no layout reads on the fast path (clientWidth / scrollLeft forced a reflow on EVERY painted frame): resize and scroll
     invalidate the cached geometry; a 250 ms re-measure still catches pure position shifts of the panel */
  if(!g||!g.rect.width||!g.rect.height||now-g.at>250||g.parent!==parent){
   const c=canvas.getBoundingClientRect(),p=parent.getBoundingClientRect();
   const l=(c.left-p.left+parent.scrollLeft)+'px',t=(c.top-p.top+parent.scrollTop)+'px',w=c.width+'px',h=c.height+'px';
   if(el.style.left!==l)el.style.left=l;
   if(el.style.top!==t)el.style.top=t;
   if(el.style.width!==w)el.style.width=w;
   if(el.style.height!==h)el.style.height=h;
   g=this._ovGeo={at:now,cw:canvas.clientWidth,ch:canvas.clientHeight,parent,sl:parent.scrollLeft,st:parent.scrollTop,rect:c};
  }
  return {el,rect:g.rect};
 }
 watchOverlayGeometry(canvas,parent){
  if(this._ovWatch?.canvas===canvas&&this._ovWatch.parent===parent)return;
  this.unwatchOverlayGeometry();
  const inval=()=>{this._ovGeo=null},RO=root.ResizeObserver,ro=RO?new RO(inval):null;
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
   this.thumb=$('div',{class:'xwe-freq-thumb'});bar.append(this.thumb);parent.classList.add('xwe-playhead-owner');parent.append(bar);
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
  const doc=this.ed.doc,c=this.ed.options.detailCanvas,v=doc.viewport,sr=doc.sampleRate;
  const pr=SPEC()?.progress(s.asset,{startSec:v.start/sr,durationSec:(v.end-v.start)/sr},c.width,c.height,chansOf(s.asset).length,this.fv());
  return !pr?.complete;/* until the spectrum of the rendered sound is fully computed */
 }
 /** the live picture: the original's level image, warped with the same fields the sound gets (gain / dy / dx), plus painted energy,
     dodge / burn and threshold — coloured with the same table */
 liveImage(W,H){
  const s=this.session,doc=this.ed.doc,api=SPEC(),core=P();if(!api||!s?.baseAsset)return null;
  const v=doc.viewport,sr=doc.sampleRate,span=Math.max(1,v.end-v.start),range={startSec:v.start/sr,durationSec:span/sr},chs=chansOf(s.baseAsset),f=this.fv();
  const e=api.levels(s.baseAsset,chs,range,W,H,{freqView:f,onProgress:this.onSpecProgress});if(!e)return null;
  const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise',gainDb=this.ed.lastSpectralGain>0?20*Math.log10(this.ed.lastSpectralGain):0;
  /* Gather real wet spectrogram levels for any painted FX brush slot so the user sees the ACTUAL spectral transformation live while painting! */
  const fieldNames=Object.keys(s.fields);
  const fxEntries=fieldNames.filter(n=>n.startsWith('fx:')).map(n=>{
   const slot=n.slice(3),wa=s.wetAssets?.[slot];
   const we=wa?api.levels(wa,chansOf(wa),range,W,H,{freqView:f,onProgress:this.onSpecProgress}):null;
   return {name:n,slot,we};
  });
  const wetSig=fxEntries.map(x=>x.slot+':'+(x.we?.version||0)).join(',');
  const baseKey=e.version+'|'+wetSig+'|'+W+'x'+H+'|'+v.start+'-'+v.end+'|'+f.lo+'-'+f.hi+'|'+prof+'|'+gainDb.toFixed(2);
  const key=s.version+'|'+baseKey;
  if(this.warp?.key===key)return this.warp;
  const lutKey=e.key+'|'+e.version+'|'+prof+'|'+gainDb.toFixed(2);
  let lut;
  if(this._warpLut?.key===lutKey)lut=this._warpLut.lut;
  else{lut=api.lutFor(e,prof,gainDb);this._warpLut={key:lutKey,lut}}
  const R=core.ROWS,HOP=core.HOP,lay=s.lay,M=lay.frames,lanes=chs.length,laneH=e.laneH,lv=e.levels,F=s.fields;
  const x0=Math.max(0,Math.floor((s.a-v.start)/span*W)),x1=Math.min(W,Math.ceil((s.b-v.start)/span*W));if(x1<=x0)return null;
  const rw=x1-x0,rh=lanes*laneH;
  const freshBuf=!this.warpImg||this.warpImg.width!==rw||this.warpImg.height!==rh;
  if(freshBuf){this.warpImg=new ImageData(rw,rh);this.warpPx=new Uint32Array(this.warpImg.data.buffer)}
  const img=this.warpImg,px=this.warpPx,fw=f.hi-f.lo,invFw=1/Math.max(1e-9,fw),invSpanW=W/span,bg=lut[0];
  /* Incremental dirty-column strip during brush strokes: only recompute columns touched since last frame (<1 ms vs 35 ms full redraw). */
  const canIncr=!freshBuf&&this.warp?.baseKey===baseKey&&this.warp.x0===x0&&this.warp.x1===x1&&this.warp.H===rh&&!!s.liveDirty;
  let ux0=x0,ux1=x1;
  if(canIncr){
   const d=s.liveDirty,fLo=lay.first+core.N/2+(d.c0-1)*HOP,fHi=lay.first+core.N/2+(d.c1+2)*HOP;
   ux0=Math.max(x0,Math.floor((fLo-v.start)/span*W)-2);
   ux1=Math.min(x1,Math.ceil((fHi-v.start)/span*W)+2);
  }
  s.liveDirty=null;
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
  const hasAdd=!!F.add,hasDodge=!!F.dodge,hasGate=!!F.gate,hasFx=fxEntries.length>0,hasDn=dnNames.length>0;
  for(let x=ux0;x<ux1;x++){
   const fpos=v.start+(x+.5)/W*span,colF=(fpos-(lay.first+core.N/2))/HOP,c0=clamp(Math.floor(colF),0,M-1),c1=Math.min(M-1,c0+1),cf=clamp(colF-c0,0,1),tau=core.taper(lay,clamp(Math.round(colF),0,M-1));
   const a=c0*R,b=c1*R,omcf=1-cf,xOff=x-x0;
   for(let ln=0;ln<lanes;ln++){
    const ch=Math.min(ln,s.C-1),G=F.gain[ch],DY=F.dy[ch],DX=F.dx[ch],AD=hasAdd?F.add[ch]:null,DG=hasDodge?F.dodge[ch]:null,GT=hasGate?F.gate[ch]:null,FXS=laneFx[ln],DNS=laneDn[ln];
    const lnBase=ln*laneH;
    for(let y=0;y<laneH;y++){
     const r0=r0Y[y],r1=r1Y[y],rf=rfY[y],omrf=omrfY[y],a0=a+r0,a1=a+r1,b0=b+r0,b1=b+r1;
     const gVal=(G[a0]*omrf+G[a1]*rf)*omcf+(G[b0]*omrf+G[b1]*rf)*cf;
     const dyVal=(DY[a0]*omrf+DY[a1]*rf)*omcf+(DY[b0]*omrf+DY[b1]*rf)*cf;
     const dxVal=(DX[a0]*omrf+DX[a1]*rf)*omcf+(DX[b0]*omrf+DX[b1]*rf)*cf;
     const gain=1+(gVal-1)*tau,us=uY[y]-dyVal*tau,fs=fpos-dxVal*tau*HOP;
     const xs=((fs-v.start)*invSpanW)|0,ys=((1-(us-f.lo)*invFw)*laneH)|0;
     let level=0;
     if(xs>=0&&xs<W&&ys>=0&&ys<laneH){level=lv[(lnBase+ys)*W+xs];if(level&&gain!==1)level=gain<=1e-6?0:clamp(Math.round(level+40*Math.log10(gain)),1,255)}
     if(tau>0&&level){
      if(DG){const d=((DG[a0]*omrf+DG[a1]*rf)*omcf+(DG[b0]*omrf+DG[b1]*rf)*cf)*tau;if(d)level=clamp(Math.round(level+24*d*clamp((level-100)/140,0,1)),1,255)}
      if(GT){const g=((GT[a0]*omrf+GT[a1]*rf)*omcf+(GT[b0]*omrf+GT[b1]*rf)*cf)*tau;if(g&&level<220-2*(60-50*Math.abs(g)))level=g>0?(g>=.999?0:clamp(Math.round(level+40*Math.log10(1-g)),1,255)):clamp(Math.round(level+40*Math.log10(1-3*g)),1,255)}
     }
     if(AD&&tau>0){const ad=((AD[a0]*omrf+AD[a1]*rf)*omcf+(AD[b0]*omrf+AD[b1]*rf)*cf)*tau;if(ad>1e-4){const la=2*(20*Math.log10(ad*densY[y])+127.5);level=level?clamp(Math.round(20*Math.log10(Math.pow(10,level/20)+Math.pow(10,la/20))),1,255):clamp(Math.round(la),1,255)}}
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
  this.warp={key,baseKey,canvas:cv,x0,x1,H:rh};return this.warp;
 }
 draw(){
  const ed=this.ed,doc=ed.doc,show=this.spectral()&&!!ed.overlay&&!!doc&&ed.activeWorkspace!=='scratch'&&(this.painting()||this.dirty||!!this.loupe||this.noticeUntil>performance.now());
  if(!show){if(this.overlay&&this.overlay.style.display!=='none')this.overlay.style.display='none';this.syncScroll(null);return}
  const o=this.ensureOverlay();if(!o)return;const {el,rect}=o;if(el.style.display!=='block')el.style.display='block';
  const ctx=el.getContext('2d'),W=el.width,H=el.height,k=W/Math.max(1,rect.width),ky=H/Math.max(1,rect.height),view=doc.viewport,span=Math.max(1,view.end-view.start),X=f=>(f-view.start)/span*W;
  ctx.clearRect(0,0,W,H);
  const s=this.session,stereo=doc.channels.length===2,laneH=stereo?H/2:H;
  if(s){
   if(sameAudioDoc(s.doc,doc))s.doc=doc;
   const core=P(),x0=X(s.a),x1=X(s.b),live=this.liveNeeded();
   let liveRect=null;
   if(live){const w=this.liveImage(W,H);if(w){ctx.drawImage(w.canvas,w.x0,0,w.x1-w.x0,Math.min(H,w.H));liveRect=w}}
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
   }
   /* Keep the purple selection mask / yellow caret / split markers visibly drawn on top of opaque liveImage pixels! */
   if(liveRect&&typeof ed.drawEditOverlay==='function'){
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
  if(this.noticeUntil>performance.now()){
   ctx.save();ctx.font=`600 ${11*k}px system-ui`;const tw=ctx.measureText(this.noticeText).width,px=10*k,py=6*k,x=48*k,y=H-(11*k+py*2)-8*k;/* bottom left: the brush works mostly higher up */
   ctx.fillStyle='rgba(2,6,23,.88)';ctx.strokeStyle='rgba(103,232,249,.8)';ctx.lineWidth=1*k;ctx.beginPath();ctx.roundRect?.(x,y,tw+px*2,11*k+py*2,5*k);ctx.fill();ctx.stroke();
   ctx.fillStyle='#e0f7ff';ctx.textBaseline='top';ctx.fillText(this.noticeText,x+px,y+py);ctx.restore();
  }
  if(this.pending||this.renderTimer){
   const t=(performance.now()%1100)/1100;ctx.fillStyle='rgba(103,232,249,.9)';ctx.fillRect(t*W*1.3-W*.3,H-2*ky,W*.3,2*ky);
   if(!this._progDrawTimer)this._progDrawTimer=root.setTimeout(()=>{this._progDrawTimer=0;if(this.pending||this.renderTimer)this.requestDraw()},66);
  }
  if(this.capture){/* capture rectangle */
   const c=this.capture,isCut=this.tool!=='donor'&&!!(c.alt||this.stampCut),soft=this.tool==='stamp'?clamp(this.stampSoft,0,1):0;
   ctx.save();ctx.strokeStyle=isCut?'rgba(244,63,94,.95)':'rgba(103,232,249,.95)';ctx.fillStyle=isCut?'rgba(244,63,94,.12)':'rgba(103,232,249,.1)';ctx.lineWidth=1.4*k;ctx.setLineDash([6*k,3*k]);
   const rx=(Math.min(c.x0,c.x1)-rect.left)*k,ry=(Math.min(c.y0,c.y1)-rect.top)*ky,rw=Math.abs(c.x1-c.x0)*k,rh=Math.abs(c.y1-c.y0)*ky;ctx.fillRect(rx,ry,rw,rh);ctx.strokeRect(rx,ry,rw,rh);
   if(soft>.01&&soft<.99&&rw>6*k&&rh>6*ky){const ix=rw*soft/2,iy=rh*soft/2;ctx.setLineDash([2*k,3*k]);ctx.globalAlpha=.55;ctx.strokeRect(rx+ix,ry+iy,rw-2*ix,rh-2*iy);ctx.globalAlpha=1}
   ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#e0f7ff';ctx.textBaseline='bottom';ctx.fillText((isCut?'capture + cut out':'capture')+(soft>.01?' · soft '+Math.round(soft*100)+' %':''),rx,ry-3*k);ctx.restore();
  }
  if(this.stroke?.tool==='gradient'){/* the gradient under construction: its corridor, brightening towards B */
   const st=this.stroke;let ax=(st.start.x-rect.left)*k,ay=(st.start.y-rect.top)*ky,bx=(st.last.x-rect.left)*k,by=(st.last.y-rect.top)*ky;
   if(st.shift){if(Math.abs(bx-ax)>=Math.abs(by-ay))by=ay;else bx=ax}
   const L=Math.hypot(bx-ax,by-ay);if(L>2){ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(by-ay,bx-ax));const h=this.size*ky,gr=ctx.createLinearGradient(0,0,L,0);
    for(let i=0;i<=10;i++){const t=i/10;gr.addColorStop(t,`rgba(250,204,21,${(.32*this.tipKern(1-(st.alt?1-t:t))).toFixed(3)})`)}
    ctx.fillStyle=gr;ctx.fillRect(0,-h,L,2*h);ctx.strokeStyle='rgba(250,204,21,.9)';ctx.setLineDash([5*k,3*k]);ctx.lineWidth=1.2*k;ctx.strokeRect(0,-h,L,2*h);ctx.setLineDash([]);
    ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';ctx.fillText((st.alt?'falls':'rises')+' · '+(this.gradSelect?.selectedOptions?.[0]?.textContent||this.gradTool),0,-h-3*k);ctx.restore()}
  }
  if(this.stroke?.tool==='line'){/* the line under construction */
   const st=this.stroke,ax=(st.start.x-rect.left)*k,ay=(st.start.y-rect.top)*ky,bx=(st.last.x-rect.left)*k,by=st.shift?ay:(st.last.y-rect.top)*ky;
   ctx.save();ctx.strokeStyle=st.alt?'rgba(244,63,94,.95)':'rgba(255,214,130,.95)';ctx.lineWidth=2*k;ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=3*k;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
   ctx.fillStyle=ctx.strokeStyle;for(const [x,y] of [[ax,ay],[bx,by]]){ctx.beginPath();ctx.arc(x,y,3*k,0,TAU);ctx.fill()}ctx.restore();
  }
  if(this.tool==='partial'&&this.painting())this.drawTracks(ctx,W,H,k);
  if(this.tool==='donor'&&this.painting()&&this.session&&this.donors.get(this.donorSlot)?.follow!==false)this.drawVoices(ctx,W,H,k,rect);
  if(RHYTHM_TOOLS.has(this.tool)&&this.painting()&&this.rhythm.mode!=='off')this.drawRhythm(ctx,W,H,k);
  if(this.loupe&&this.hover){/* the region the loupe plays */
   const lp=this.loupe,core=P(),f=this.fv(),g=this.geometry(this.hover.x,this.hover.y,null,rect),sr=doc.sampleRate,uh=u=>(g.lane*g.laneH+(1-(u-f.lo)/(f.hi-f.lo))*g.laneH)*ky;
   const bwOct=Math.log2((1+1/(2*lp.Q))/Math.max(.05,1-1/(2*lp.Q))),u0=core.hzToU(lp.hz,sr),du=bwOct*Math.LN2/Math.log(core.maxHz(sr)/core.MIN_HZ)/2;
   const x0=X(lp.a),x1=X(lp.b),y0=uh(u0+du),y1=uh(u0-du);ctx.save();ctx.fillStyle='rgba(250,204,21,.10)';ctx.strokeStyle='rgba(250,204,21,.85)';ctx.lineWidth=1.2*k;ctx.setLineDash([3*k,3*k]);ctx.fillRect(x0,y0,x1-x0,y1-y0);ctx.strokeRect(x0,y0,x1-x0,y1-y0);
   ctx.setLineDash([]);ctx.font=`600 ${9*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';ctx.fillText('listening',x0+2*k,y0-2*k);ctx.restore();
  }
  if(this.hover&&this.painting())this.drawCursor(ctx,rect,k,ky,W,H);
 }
 drawCursor(ctx,rect,k,ky,W,H){
  const doc=this.ed.doc,hx=(this.hover.x-rect.left)*k,hy=(this.hover.y-rect.top)*ky,r=this.size*k,ry=this.size*ky,tool=this.tool,core=P();
  const g=this.geometry(this.hover.x,this.hover.y,null,rect),R=core.ROWS;
  if(hx<-r||hx>W+r||hy<0||hy>H)return;
  ctx.save();ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.3*k;ctx.shadowColor='rgba(0,0,0,.9)';ctx.shadowBlur=3*k;
  const laneTop=(g.lane*g.laneH)*ky,yOfU=u=>laneTop+(1-(u-this.fv().lo)/(this.fv().hi-this.fv().lo))*g.laneH*ky;
  if(tool==='stamp'){
   if(this.stampPhase==='selecting'||!this.stamp){/* capture cross-hair */
    ctx.setLineDash([4*k,3*k]);ctx.strokeStyle=this.stampCut?'rgba(244,63,94,.95)':'rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(hx-12*k,hy);ctx.lineTo(hx+12*k,hy);ctx.moveTo(hx,hy-12*ky);ctx.lineTo(hx,hy+12*ky);ctx.stroke();
    ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle=this.stampCut?'#fecdd3':'#e0f7ff';ctx.textBaseline='bottom';ctx.fillText(this.stampCut?'drag to capture + cut out':'drag to capture (Cut / Alt: + cut out)',hx+8*k,hy-6*k);ctx.restore();return;
   }
   /* the stamp's ghost: exactly the transform the sound gets (stamp pixels → frames × stamp rows → screen) */
   const pl=this.stampPlace(g,this.hover.shift),st=this.stamp,x=this.stampXf,img=this.ghostImage(),soft=clamp(this.stampSoft,0,1);
   const kx=core.HOP/g.framesPerPx*k,ksy=pl.uRow/g.uPerPx*ky,cy=yOfU(pl.u);
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx*x.fx,x.sy*x.fy);ctx.globalAlpha=this.hover.alt?.55:.8;ctx.shadowBlur=0;
   if(img)ctx.drawImage(img,-st.width/2,-st.height/2);
   ctx.restore();
   ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx*x.fx,x.sy*x.fy);ctx.beginPath();ctx.rect(-st.width/2,-st.height/2,st.width,st.height);ctx.restore();
   ctx.strokeStyle=this.hover.alt?'rgba(244,63,94,.95)':'rgba(255,255,255,.85)';ctx.setLineDash([5*k,3*k]);ctx.stroke();
   if(soft>.01&&soft<.99){const iw=st.width*(1-soft),ih=st.height*(1-soft);ctx.save();ctx.translate(hx,cy);ctx.scale(kx,ksy);ctx.rotate(x.rot);ctx.scale(x.sx*x.fx,x.sy*x.fy);ctx.beginPath();ctx.rect(-iw/2,-ih/2,iw,ih);ctx.restore();ctx.globalAlpha=.45;ctx.setLineDash([2*k,3*k]);ctx.stroke();ctx.globalAlpha=1}
   ctx.setLineDash([]);
   ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';ctx.fillText((this.hover.alt?'carve · ':'')+st.name+(this.hover.shift?' · original pitch':'')+(soft>.01?' · soft '+Math.round(soft*100)+' %':''),hx+8*k,cy-6*k);
   ctx.restore();return;
  }
  if(tool==='clone'){const sr=doc.sampleRate,v=doc.viewport,span=Math.max(1,v.end-v.start),f=this.fv();let off=this.stroke?.off||this.cloneOff;
   if(!off&&this.cloneSrc&&this.cloneMode==='clone')off={frame:g.frame-this.cloneSrc.frame,u:g.u-this.cloneSrc.u};if(this.cloneMode==='heal')off={frame:this.size*2*g.framesPerPx*(this.hover.alt?-1:1),u:0};
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);ctx.stroke();
   if(off){const sx=hx-off.frame/span*W,sy=hy+off.u/(f.hi-f.lo)*g.laneH*ky;ctx.save();ctx.strokeStyle='rgba(249,168,212,.95)';ctx.setLineDash([4*k,3*k]);ctx.beginPath();ctx.ellipse(sx,sy,r,ry,0,0,TAU);ctx.moveTo(sx-6*k,sy);ctx.lineTo(sx+6*k,sy);ctx.moveTo(sx,sy-6*ky);ctx.lineTo(sx,sy+6*ky);ctx.stroke();ctx.setLineDash([2*k,4*k]);ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(hx,hy);ctx.stroke();ctx.restore()}
   else{ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fbcfe8';ctx.textBaseline='bottom';ctx.fillText('Alt-click: set the source',hx+8*k,hy-6*k)}
   ctx.restore();return}
  if(tool==='partial'){const tt=this.session?.tracks?this.trackAt(g):null;ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#fde68a';ctx.textBaseline='bottom';ctx.fillText(tt?`${tt.med.toFixed(1)} Hz · ${(1200*Math.log2(tt.med/440)%100+150)%100-50>0?'+':''}${Math.round((1200*Math.log2(tt.med/440)%100+150)%100-50)} ct`:'',hx+8*k,hy-4*k);ctx.beginPath();ctx.arc(hx,hy,4*k,0,TAU);ctx.stroke();ctx.restore();return}
  if(TIP_TOOLS.has(tool)){
   /* the tip as it acts: its shape (roundness, angle) and its profile as a fill — bright where it is strong */
   const yRatio=ky/Math.max(1e-6,k);
   ctx.save();ctx.translate(hx,hy);ctx.scale(1,yRatio);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));
   const gr=ctx.createRadialGradient(0,0,0,0,0,r);for(let i=0;i<=16;i++){const d=i/16;gr.addColorStop(d,`rgba(186,230,253,${(.28*this.tipKern(Math.min(.999,d))).toFixed(3)})`)}
   ctx.shadowBlur=0;ctx.fillStyle=gr;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.restore();
   ctx.save();ctx.translate(hx,hy);ctx.scale(1,yRatio);ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.restore();ctx.stroke();
   if(this.flow<1){ctx.setLineDash([2*k,4*k]);ctx.beginPath();ctx.ellipse(hx,hy,r+4*k,ry+4*ky,0,0,TAU);ctx.stroke();ctx.setLineDash([])}/* airbrush */
  }else if(tool==='timbre'){
   const src=this.timbreSource();
   if(this.stampPhase==='selecting'||!src){ctx.setLineDash([4*k,3*k]);ctx.beginPath();ctx.moveTo(hx-12*k,hy);ctx.lineTo(hx+12*k,hy);ctx.moveTo(hx,hy-12*ky);ctx.lineTo(hx,hy+12*ky);ctx.stroke();
    ctx.setLineDash([]);ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#e0f7ff';ctx.textBaseline='bottom';ctx.fillText('drag to capture a timbre (Alt: + cut out)',hx+8*k,hy-6*k);ctx.restore();return}
   /* the source's partials relative to the pointer (the fundamental sits at the pointer) */
   const f=this.fv(),u0=this.hover.shift&&this.stroke?this.stroke.start.u:g.u;ctx.strokeStyle='rgba(249,168,212,.95)';
   for(const [off,v] of src.peaks){const u=u0+off*src.uRow;if(u<f.lo||u>f.hi)continue;const y=yOfU(u);ctx.globalAlpha=.3+.7*v;ctx.lineWidth=(1+1.5*v)*k;ctx.beginPath();ctx.moveTo(hx-r,y);ctx.lineTo(hx+r,y);ctx.stroke()}
   ctx.globalAlpha=.9;ctx.lineWidth=1.3*k;ctx.strokeStyle='rgba(255,255,255,.9)';ctx.beginPath();ctx.moveTo(hx-r,hy);ctx.lineTo(hx-r,hy-6*ky);ctx.moveTo(hx+r,hy);ctx.lineTo(hx+r,hy-6*ky);ctx.stroke();
  }else{
   ctx.beginPath();ctx.ellipse(hx,hy,r,ry,0,0,TAU);ctx.stroke();
   if(this.hardness<.95&&!['harmonic','spray','formant'].includes(tool)){ctx.globalAlpha=.45;ctx.setLineDash([3*k,3*k]);ctx.beginPath();ctx.ellipse(hx,hy,r*Math.max(.05,this.hardness),ry*Math.max(.05,this.hardness),0,0,TAU);ctx.stroke()}
  }
  ctx.setLineDash([]);ctx.globalAlpha=.9;
  if(tool==='harmonic'){/* where the overtones land */
   const f0=core.uToHz(g.u,doc.sampleRate),ratio=1-.8*this.rolloff;
   for(let h=1;h<=Math.round(this.partials);h++){const u=core.hzToU(f0*h,doc.sampleRate);if(u>this.fv().hi)break;const y=yOfU(u);ctx.globalAlpha=.35+.6*Math.pow(ratio,h-1);ctx.beginPath();ctx.moveTo(hx-r*.8,y);ctx.lineTo(hx+r*.8,y);ctx.stroke()}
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
     const traceStar=()=>{
      ctx.beginPath();
      for(let i=0;i<4;i++){
       const ca=i*Math.PI/2,da=ca+Math.PI/4;
       starRay(ca,1,.58,.53,.20,.052,.14,.74,.072);
       starRay(da,.81,.47,.425,.158,.044,.13,.60,.055);
      }
      ctx.moveTo(hx,hy-.22*sry);ctx.lineTo(hx+.22*srx,hy);ctx.lineTo(hx,hy+.22*sry);ctx.lineTo(hx-.22*srx,hy);ctx.closePath();
     };
     const prof=root.__XenWaveUIW01?.spectralProfile?.()||'turquoise';
     const [pr,pg,pb]=spectralStopRgb(prof,.72),[hr,hg,hb]=spectralStopRgb(prof,.88);
     const [cr,cg,cb]=compRgb(pr,pg,pb);
     ctx.save();
     if(cm==='complement'||cm==='negative'){
      const baseCanvas=this.ed.options.detailCanvas;
      const pad=Math.ceil(2*k),bx=Math.max(0,Math.floor(hx-srx-pad)),by=Math.max(0,Math.floor(hy-sry-pad));
      const bx2=Math.min(W,Math.ceil(hx+srx+pad)),by2=Math.min(H,Math.ceil(hy+sry+pad)),bw=bx2-bx,bh=by2-by;
      if(bw>0&&bh>0&&baseCanvas&&baseCanvas.width>0&&baseCanvas.height>0){
       try{
        let lens=this._starLens;
        if(!lens){lens=this._starLens=document.createElement('canvas');this._starLensCtx=lens.getContext('2d',{willReadFrequently:true})}
        if(lens.width<bw||lens.height<bh){lens.width=Math.max(lens.width,bw);lens.height=Math.max(lens.height,bh)}
        const lctx=this._starLensCtx||lens.getContext('2d',{willReadFrequently:true});
        lctx.clearRect(0,0,bw,bh);
        lctx.drawImage(baseCanvas,bx,by,bw,bh,0,0,bw,bh);
        if(this.liveNeeded()&&this.warp?.canvas){
         const w=this.warp,wx0=Math.max(bx,w.x0),wx1=Math.min(bx2,w.x1),wy1=Math.min(by2,w.H);
         if(wx1>wx0&&wy1>by)lctx.drawImage(w.canvas,wx0-w.x0,by,wx1-wx0,wy1-by,wx0-bx,0,wx1-wx0,wy1-by);
        }
        const img=lctx.getImageData(0,0,bw,bh),d=img.data;
        if(cm==='complement'){
         for(let i=0;i<d.length;i+=4){
          const r0=d[i],g0=d[i+1],b0=d[i+2];
          const mx=r0>g0?(r0>b0?r0:b0):(g0>b0?g0:b0),mn=r0<g0?(r0<b0?r0:b0):(g0<b0?g0:b0),s=mx+mn;
          const r1=s-r0,g1=s-g0,b1=s-b0,dy=(.2126*r0+.7152*g0+.0722*b0)-(.2126*r1+.7152*g1+.0722*b1);
          const nr=r1+dy,ng=g1+dy,nb=b1+dy;
          d[i]=nr<0?0:(nr>255?255:(nr+.5)|0);
          d[i+1]=ng<0?0:(ng>255?255:(ng+.5)|0);
          d[i+2]=nb<0?0:(nb>255?255:(nb+.5)|0);
         }
        }else{
         for(let i=0;i<d.length;i+=4){d[i]=255-d[i];d[i+1]=255-d[i+1];d[i+2]=255-d[i+2]}
        }
        lctx.putImageData(img,0,0);
        ctx.save();traceStar();ctx.clip();ctx.shadowBlur=0;
        ctx.drawImage(lens,0,0,bw,bh,bx,by,bw,bh);
        ctx.restore();
       }catch{}
      }
     }else if(cm==='same'){
      ctx.save();traceStar();ctx.shadowBlur=0;
      const gRad=ctx.createRadialGradient(hx,hy,0,hx,hy,Math.max(srx,sry));
      gRad.addColorStop(0,`rgba(${hr},${hg},${hb},.20)`);
      gRad.addColorStop(1,`rgba(${pr},${pg},${pb},.36)`);
      ctx.fillStyle=gRad;ctx.fill();
      ctx.restore();
     }
     traceStar();
     ctx.lineJoin='miter';ctx.miterLimit=6;
     ctx.lineWidth=Math.min(1.25*k,Math.max(.75*k,srx*.07));
     ctx.shadowColor='rgba(0,0,0,.85)';ctx.shadowBlur=2.5*k;
     ctx.strokeStyle=cm==='complement'?`rgba(${cr},${cg},${cb},.86)`:cm==='same'?`rgba(${hr},${hg},${hb},.92)`:cm==='negative'?'rgba(255,255,255,.5)':'rgba(244,250,255,.86)';
     ctx.stroke();
     ctx.restore();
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
    }else if(m==='shear'){
     if(ax==='horiz'){arrow(hx-a*.4,hy-ay,hx+a*.4,hy+ay)}
     else{arrow(hx-a,hy+ay*.4,hx+a,hy-ay*.4)}
    }else{ctx.ellipse(hx,hy,a*.45,ay*.45,0,0,Math.PI*1.6)}
    ctx.stroke();
   }
  }
  if(doc.channels.length===2&&this.ed.channel==='all'&&tool!=='partial'){
   const mirY=((1-g.lane)*g.laneH+(hy/ky-g.lane*g.laneH))*ky;
   ctx.save();ctx.globalAlpha=.38;ctx.setLineDash([4*k,3*k]);ctx.translate(hx,mirY);
   if(TIP_TOOLS.has(tool)){ctx.scale(1,ky/Math.max(1e-6,k));ctx.rotate(this.angle*Math.PI/180);ctx.scale(1,Math.max(.02,this.roundness));ctx.beginPath();ctx.arc(0,0,r,0,TAU)}
   else{ctx.beginPath();ctx.ellipse(0,0,r,ry,0,0,TAU)}
   ctx.stroke();ctx.restore();
  }
  const hz=core.uToHz(g.u,doc.sampleRate);
  ctx.globalAlpha=1;ctx.font=`600 ${10*k}px system-ui`;ctx.fillStyle='#f8fafc';ctx.textBaseline='bottom';
  ctx.fillText(hz>=1000?(hz/1000).toFixed(2)+' kHz':Math.round(hz)+' Hz',hx+r+4*k,hy-2*k);
  ctx.restore();
 }
 unmount(){
  if(this.stroke){if(this.finishStroke)this.finishStroke();else{if(this.tick){root.clearInterval(this.tick);this.tick=0}this.endStroke()}}
  if(this.fxTimer){root.clearTimeout(this.fxTimer);this.fxTimer=0}
  if(this._progDrawTimer){root.clearTimeout(this._progDrawTimer);this._progDrawTimer=0}
  this.capture=null;this.loupeStop(.01);this.stopDonorPreview();this.stopGridPreview(true);this.closeDonorPopover();
  if(this.overlay)this.overlay.style.display='none';
  this.unwatchOverlayGeometry();
  this.bar?.remove();this.toolsEl?.remove();this.bar=null;this.toolsEl=null;if(this.scroll)this.scroll.style.display='none';
  const c=this.ed.options.detailCanvas;if(c){delete c.dataset.xwePaintTool;delete c.dataset.xweMorphStarCursor}
 }
 dispose(){this.unmount();this.gridCache=null;this.donorPreviewCache.clear();if(this._gridUnsubs){for(const fn of this._gridUnsubs)try{fn()}catch{}this._gridUnsubs=[]}root.removeEventListener?.('xensonar:donor-library-changed',this.onDonorLibChanged);root.removeEventListener?.('xensonar:forge:donor-library-state',this.onDonorLibState);this._donorAccessUnsub?.();this._donorAccessUnsub=null;const c=this.ed.options.detailCanvas;c?.removeEventListener('pointermove',this.onHover);c?.removeEventListener('pointerleave',this.onLeave);c?.removeEventListener('wheel',this.onWheel);this.listenKeys(false);this.overlay?.remove();this.overlay=null;this.scroll?.remove();this.scroll=null;this.dropWorker();this.session=null;live.delete(this)}
}
/** host loop / overview play: the preview of an open spectral session instead of its stored asset */
function previewAsset(asset){for(const p of live){const a=p.displayAsset(asset);if(a!==asset)return a}return null}
root.__XenSpectralPaint=Object.freeze({create:editor=>new SpectralPaint(editor),previewAsset,MAX_SEC,TOOLS:Object.freeze(TOOLS.map(t=>t[0]))});
})(typeof window!=='undefined'?window:globalThis);
