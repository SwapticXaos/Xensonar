/**
 * Wave Editor — Spectral Paint Core Session, Canvas & Workspace State
 *
 * Part of js-015d2-xen-chunk-wave-spaint. Owns the interactive 2D spectral paint
 * session (gain/dy/dx/grain/blur/gate/smear/dodge fields), overhang painting,
 * undo snapshots, and live spectrogram preview. UI mount & worker controls continue
 * in 015d-xen-wave-spaint-ui-controls-w01.js.
 */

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
(function (/** @type {Window & typeof globalThis} */ root) {
  "use strict";
  if (root.__XenSpectralPaint) return;
  /** @typedef {import('../ts/wave/spectralPaint').PaintSession} PaintSession */
  /** @typedef {import('../ts/wave/spectralPaint').PaintStroke} PaintStroke */
  /** @typedef {import('../ts/wave/spectralPaint').PaintLane} PaintLane */
  /** @typedef {import('../ts/wave/spectralPaint').PaintRenderReport} PaintRenderReport */
  /** @typedef {import('../ts/wave/spectralPaint').CanvasGeometry} CanvasGeometry */
  /** @typedef {import('../ts/wave/spectralPaint').SpaceClickGuard} SpaceClickGuard */
  /** @param {number} a @param {number} b */ const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  /** Makes an element; `on…` attributes become listeners.
   * @template {keyof HTMLElementTagNameMap} Tag
   * @param {Tag} tag
   * @param {Record<string, any>} [attrs]
   * @param {any} [text]
   * @returns {HTMLElementTagNameMap[Tag]} */
  const $ = (tag, attrs = {}, text) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v != null) e.setAttribute(k, v);
    }
    if (text != null) e.textContent = text;
    return e;
  };
  const P = () => /** @type {import('../ts/wave/editorAndPaint').SpectralCoreApi} */ (root.__XenSpectralPaintCore),
    LAY = () => /** @type {import('../ts/wave/wave').SpectralLayersApi} */ (root.__XenSpectralLayers),
    MG = () => root.__XenMaterialGraph,
    MS = () => /** @type {import('../ts/wave/wave').MaterialStoreApi} */ (root.__XenMaterialStore),
    SPEC = () => root.__XenWaveSpectral;
  const RENDER_CACHE_BYTES = 48 * 1024 * 1024;
  const MAX_UNDO_BYTES = 96 * 1024 * 1024,
    SOFT_APPLY_STROKES = 25,
    SOFT_APPLY_BYTES = 48 * 1024 * 1024;
  const PARK_SYNC_SEC = 8; /* STAMP-PAD-01: longest open window finished synchronously when its workspace is parked */
  const MAX_SEC = 20,
    MIN_SEC = 0.25,
    TICK_MS = 30,
    TAU = Math.PI * 2;
  const svg = (/** @type {string} */ body, w = 20) =>
    `<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="${w}" height="${w}" fill="none">${body}</svg>`;
  const ICONS = {
    select:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 22 18" width="22" height="19" fill="none"><rect x="2" y="3" width="14" height="12" rx="1.5" fill="rgba(168,85,247,.25)" stroke="#c084fc" stroke-width="1.4" stroke-dasharray="3 2"/><path d="M13 8.5l6.5 4-2.8.7 1.6 3.1-1.2.6-1.6-3.1-2.1 2Z" fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round"/></svg>',
    brush: svg(
      '<path d="M16.5 3.5 9 11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.4 10.7c-2.2-.2-3.8 1.4-3.6 3.6-.1 1.2-.9 2-2.3 2.3 2.8 1.4 6.6.6 7.6-2.3Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'
    ),
    partial: svg(
      '<path d="M2 15.5h16M2 11.5h16M2 3.5h16" stroke="currentColor" stroke-width="1" opacity=".35"/><path d="M2 7.8c3 0 4-.9 6.5-.9S13 8 18 7.2" stroke="#facc15" stroke-width="2" stroke-linecap="round"/><circle cx="9.5" cy="7" r="2.2" fill="#facc15"/>'
    ),
    livegrid: svg(
      '<path d="M2.5 5h15M2.5 10h15M2.5 15h15" stroke="currentColor" stroke-width="1.2" opacity=".35"/><path d="M2.5 5h15M2.5 15h15" stroke="#67e8f9" stroke-width="1.45" opacity=".88"/><path d="M6.5 2.5v15M13.5 2.5v15" stroke="currentColor" stroke-width="1.1" opacity=".28"/><circle cx="6.5" cy="15" r="2.2" fill="#67e8f9"/><circle cx="10.2" cy="10" r="2.2" fill="#facc15"/><circle cx="13.5" cy="5" r="2.2" fill="#67e8f9"/>'
    ),
    timbre: svg(
      '<path d="M2.2 7.6c2.2-2.4 4.6-2.8 7.2-2.4" stroke="#67e8f9" stroke-width="1.15" stroke-linecap="round" opacity=".82"/><path d="M2.2 11.4c2.4-2.8 5.2-3.2 8.2-2.6" stroke="#f9a8d4" stroke-width="1.4" stroke-linecap="round" opacity=".92"/><path d="M2.2 15.4c2.4-2.8 5.2-3.2 9.4-2.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M16.4 3.4l-4.1 6.7-.7 2.7 2.6-1.1 4.1-6.7Z" fill="#f9a8d4" fill-opacity=".35" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>'
    ),
    line: svg(
      '<path d="M4 15.5 16 4.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="4" cy="15.5" r="1.9" fill="#67e8f9"/><circle cx="16" cy="4.5" r="1.9" fill="#67e8f9"/>'
    ),
    harmonic: svg(
      '<path d="M3 16.5h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M3 12.5h11" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity=".85"/><path d="M3 9h8.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".7"/><path d="M3 6h6.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/><path d="M3 3.5h5" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".4"/>'
    ),
    noise: svg(
      '<g fill="currentColor"><circle cx="4" cy="5" r="1.1"/><circle cx="9" cy="3.5" r=".9" opacity=".7"/><circle cx="14.5" cy="5.5" r="1.2"/><circle cx="6.5" cy="9" r=".9" opacity=".8"/><circle cx="11.5" cy="9.5" r="1.1"/><circle cx="16.5" cy="10.5" r=".8" opacity=".6"/><circle cx="3.5" cy="13" r="1" opacity=".7"/><circle cx="8.5" cy="14" r="1.2"/><circle cx="13.5" cy="14.5" r=".9" opacity=".75"/><circle cx="6" cy="17" r=".8" opacity=".55"/><circle cx="16" cy="16.5" r="1.1"/></g>'
    ),
    formant: svg(
      '<path d="M2 15c2.2 0 2.6-9 5-9s2.6 6 4.6 6 2.4-4 3.8-4 1.6 7 2.6 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 17.5h16" stroke="currentColor" stroke-width="1" opacity=".4"/>'
    ),
    phase: svg(
      '<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.3" opacity=".55"/><path d="M10 10 15.6 5.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 3a7 7 0 0 1 6.6 4.7" stroke="#67e8f9" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="10" r="1.4" fill="currentColor"/>'
    ),
    width: svg(
      '<path d="M10 4v12" stroke="currentColor" stroke-width="1.2" opacity=".45" stroke-dasharray="2 2"/><path d="M7.5 10H2.5M4.6 7.6 2.3 10l2.3 2.4M12.5 10h5M15.4 7.6l2.3 2.4-2.3 2.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
    ),
    freeze: svg(
      '<path d="M10 2v16M3.1 6l13.8 8M3.1 14l13.8-8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M8 3.6 10 5.4l2-1.8M8 16.4l2-1.8 2 1.8" stroke="#bae6fd" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>'
    ),
    loupe: svg(
      '<path d="M4 9a6 6 0 1 1 9.4 4.9c-1 .7-1.4 1.6-1.4 2.6a2 2 0 0 1-3.8.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M7 9a3 3 0 1 1 4.6 2.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/><path d="M15.5 3.5l2 -1.5M16.5 7h2.3" stroke="#67e8f9" stroke-width="1.3" stroke-linecap="round"/>',
      19
    ),
    donorExtract:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 4c0 5 7.2 5 7.2 10s-7.2 5-7.2 10" stroke="#f9a8d4" stroke-width="1.85"/><path d="M11.7 4c0 5-7.2 5-7.2 10s7.2 5 7.2 10" stroke="#c084fc" stroke-width="1.85" opacity=".88"/><line x1="5.8" y1="8" x2="10.4" y2="8" stroke="#f8fafc" stroke-width="1.3" opacity=".9"/><line x1="5.4" y1="14" x2="10.8" y2="14" stroke="#f8fafc" stroke-width="1.3" opacity=".9"/><line x1="5.8" y1="20" x2="10.4" y2="20" stroke="#f8fafc" stroke-width="1.3" opacity=".9"/><path d="M21.8 6.8l2.2-2.2a1.95 1.95 0 0 1 2.75 2.75l-2.2 2.2Z" fill="#38bdf8" stroke="#bae6fd" stroke-width="1.25"/><path d="M20 5.6l4.6 4.6" stroke="#e0f2fe" stroke-width="1.8"/><path d="M20.6 7.8l-5 5-1.1 3.7 3.7-1.1 5-5Z" fill="#0ea5e9" fill-opacity=".28" stroke="#7dd3fc" stroke-width="1.4"/><path d="M16.1 12.3l2.6 2.6-3.9 1.2Z" fill="#38bdf8" stroke="none"/><path d="M14.6 19.5c1.1 1.4 1.7 2.3 1.7 3.1a1.7 1.7 0 1 1-3.4 0c0-.8.6-1.7 1.7-3.1Z" fill="#67e8f9" stroke="#e0f2fe" stroke-width=".6"/></svg>',
    structure:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="9.5" width="3" height="10" rx="1" fill="#38bdf8" fill-opacity=".32" stroke="#38bdf8" stroke-width="1.4"/><rect x="7.5" y="4.5" width="3" height="15" rx="1" fill="#fbbf24" fill-opacity=".35" stroke="#fbbf24" stroke-width="1.4"/><rect x="13.5" y="11" width="3" height="8.5" rx="1" fill="#a78bfa" fill-opacity=".35" stroke="#c4b5fd" stroke-width="1.4"/><rect x="18.5" y="6.5" width="3" height="13" rx="1" fill="#a78bfa" fill-opacity=".45" stroke="#c4b5fd" stroke-width="1.4"/><path d="M10.5 6.5c2.2-2.6 5.4-2.6 7.6-.2" stroke="#e0f2fe" stroke-width="1.4"/><path d="M16.4 3.9l2 2.5-3.1.4" stroke="#e0f2fe" stroke-width="1.35"/></svg>',
    donor:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 28 28" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 4c0 5 8 5 8 10s-8 5-8 10" stroke="#f9a8d4" stroke-width="1.85"/><path d="M13.5 4c0 5-8 5-8 10s8 5 8 10" stroke="#f472b6" stroke-width="1.85" opacity=".82"/><line x1="7" y1="8" x2="12" y2="8" stroke="#f8fafc" stroke-width="1.35" opacity=".9"/><line x1="6.5" y1="14" x2="12.5" y2="14" stroke="#f8fafc" stroke-width="1.35" opacity=".9"/><line x1="7" y1="20" x2="12" y2="20" stroke="#f8fafc" stroke-width="1.35" opacity=".9"/><path d="M24.2 4.4L18.6 15.2" stroke="#fde68a" stroke-width="2.2"/><path d="M17.4 14.5l2.5 1.3" stroke="#f8fafc" stroke-width="1.5"/><path d="M18.4 16.2c-2 .5-3 2.1-2.6 4.1.2.9-.4 1.8-1.5 2.1 2.7.8 5.4-.5 5.8-3.3.2-1.2-.5-2.4-1.7-2.9Z" fill="#f472b6" fill-opacity=".55" stroke="#fbcfe8" stroke-width="1.35"/><path d="M14.2 24.4c2.8.6 6.2.2 8.8-1.1" stroke="#f472b6" stroke-width="1.5" opacity=".85"/></svg>',
    clone: svg(
      '<circle cx="6" cy="6" r="3.2" stroke="#f9a8d4" stroke-width="1.4" stroke-dasharray="2 1.5"/><path d="M8.4 8.4 13 13" stroke="currentColor" stroke-width="1.3" stroke-dasharray="1.6 1.6"/><circle cx="14.5" cy="14.5" r="3.4" stroke="currentColor" stroke-width="1.6"/><path d="M14.5 12.6v3.8M12.6 14.5h3.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>'
    ),
    gradient: svg(
      '<defs><linearGradient id="xwpGradIc" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="currentColor" stop-opacity=".05"/><stop offset="1" stop-color="currentColor" stop-opacity=".85"/></linearGradient></defs><rect x="2.5" y="2.5" width="15" height="15" rx="2" fill="url(#xwpGradIc)" stroke="currentColor" stroke-width="1.1" opacity=".9"/><path d="M4.5 15.5 15.5 4.5" stroke="#facc15" stroke-width="1.6" stroke-linecap="round"/><circle cx="4.5" cy="15.5" r="1.6" fill="#facc15"/><circle cx="15.5" cy="4.5" r="1.6" fill="#facc15"/>'
    ),
    fx: svg(
      '<path d="M14.8 3.2 8.6 9.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8 9c-2.1-.2-3.6 1.3-3.4 3.4-.1 1.1-.8 1.9-2.1 2.2 2.6 1.3 6.2.6 7.1-2.2Z" fill="currentColor" fill-opacity=".35" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M14 11.5l1 2.2 2.3.4-1.7 1.5.5 2.3-2.1-1.2-2 1.2.4-2.3-1.7-1.5 2.3-.4Z" fill="#fb923c"/>'
    ),
    dodge: svg(
      '<circle cx="10" cy="10" r="5.6" stroke="currentColor" stroke-width="1.4"/><path d="M10 4.4a5.6 5.6 0 0 1 0 11.2Z" fill="currentColor"/><path d="M10 1.2v1.6M10 17.2v1.6M1.2 10h1.6M17.2 10h1.6M3.8 3.8l1.1 1.1M15.1 15.1l1.1 1.1M3.8 16.2l1.1-1.1M15.1 4.9l1.1-1.1" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".7"/>'
    ),
    smear: svg(
      '<path d="M2.5 10h9.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 6.5 15.8 10 12 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 6.5h4.5M4 13.5h4.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/><path d="M17.5 7v6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>'
    ),
    threshold: svg(
      '<path d="M2 8.5h16" stroke="#67e8f9" stroke-width="1.4" stroke-dasharray="2.4 1.6"/><path d="M4 17V4M8 17V6.5M12 17v-4M16 17v-2.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 13v-2.6M16 14.5v-3" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity=".25"/>'
    ),
    eraser: svg(
      '<path d="M3.5 12.6 10.8 5.3a1.6 1.6 0 0 1 2.3 0l2.6 2.6a1.6 1.6 0 0 1 0 2.3l-6 6H6.4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M7.2 8.9l4.9 4.9" stroke="currentColor" stroke-width="1.4"/><path d="M9.7 16.2H17" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'
    ),
    morph:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 64 64" width="26" height="26"><defs><linearGradient id="xenWpMorphBg02" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05112b"/><stop offset="1" stop-color="#0e2963"/></linearGradient><radialGradient id="xenWpMorphDome02" cx="42%" cy="44%" r="48%"><stop offset="0" stop-color="#38bdf8" stop-opacity=".36"/><stop offset=".55" stop-color="#2563eb" stop-opacity=".16"/><stop offset="1" stop-color="#05112b" stop-opacity="0"/></radialGradient><radialGradient id="xenWpMorphCore02" cx="50%" cy="52%" r="32%"><stop offset="0" stop-color="#020714" stop-opacity=".68"/><stop offset=".65" stop-color="#020714" stop-opacity=".32"/><stop offset="1" stop-color="#020714" stop-opacity="0"/></radialGradient><linearGradient id="xenWpMorphGold02" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe78a"/><stop offset=".5" stop-color="#ffc130"/><stop offset="1" stop-color="#e58805"/></linearGradient><clipPath id="xenWpMorphClip02"><rect width="64" height="64" rx="10"/></clipPath><filter id="xenWpMorphDrop02" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="1.6" flood-color="#010510" flood-opacity=".98"/></filter></defs><g clip-path="url(#xenWpMorphClip02)"><rect width="64" height="64" fill="url(#xenWpMorphBg02)"/><rect width="64" height="64" fill="url(#xenWpMorphDome02)"/><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8 -4.8L8 -2.2L8 0.4L7.9 2.8L7.9 5.1L7.8 7.4L7.6 9.6L7.4 11.8L7.1 14.2L6.8 16.6L6.5 19.3L6.2 22.3L6 25.4L5.9 28.8L5.9 32.4L6 36.1L6.2 39.9L6.5 43.6L6.7 47.3L7 50.9L7.2 54.4L7.4 57.8L7.6 61.2L7.7 64.4L7.8 67.6M57.1 -4.3L57.2 -1.5L57.3 1.4L57.4 4.2L57.5 7L57.6 9.9L57.8 12.9L57.9 16L58 19.4L58.1 22.9L58.1 26.6L58.1 30.4L58 34.2L57.9 37.8L57.8 41.2L57.6 44.2L57.5 47L57.4 49.6L57.2 52L57.2 54.4L57.1 56.9L57.1 59.5L57 62.3L57 65.1L57 68" stroke="#2557b8" stroke-width="1.35" opacity=".72"/><path d="M18.1 -5.4L18.2 -3.1L18.2 -0.9L18.3 1.1L18.3 2.9L18.2 4.5L18 6.1L17.8 7.7L17.4 9.5L16.8 11.6L16.1 14.1L15.4 17.2L14.8 20.9L14.5 24.9L14.5 29.1L14.8 33.3L15.1 37.6L15.6 41.7L16 45.8L16.4 49.7L16.8 53.5L17.1 57.2L17.4 60.7L17.6 64.1L17.7 67.4M48.3 -4.8L48.4 -2.1L48.6 0.5L48.8 3L49 5.6L49.3 8.2L49.6 10.9L49.9 13.9L50.2 17.2L50.4 20.9L50.4 24.9L50.3 29.2L50.1 33.4L49.8 37.5L49.4 41.2L49.1 44.5L48.7 47.4L48.5 49.9L48.3 52.2L48.1 54.5L48 56.9L48 59.4L48 62.2L48 65L48 67.9" stroke="#4282e6" stroke-width="1.55" opacity=".82"/><path d="M28.3 -5.7L28.5 -3.5L28.6 -1.5L28.8 0.3L29.1 1.9L29.3 3.4L29.5 4.8L29.6 6.3L29.7 8L29.5 10.1L29.1 12.7L28.1 16.3L26.5 21.6L25.9 26.4L25.7 30.7L25.7 34.8L25.9 38.7L26.1 42.6L26.4 46.4L26.7 50.1L27 53.7L27.2 57.3L27.4 60.7L27.6 64.1L27.7 67.4M38.4 -5.4L38.6 -3L38.8 -0.8L39.1 1.3L39.5 3.3L39.9 5.3L40.3 7.3L40.8 9.6L41.2 12.2L41.5 15.4L41.7 19.2L41.5 23.4L40.9 28L40 32.4L39.2 36.5L38.5 40.2L38.1 43.5L37.8 46.6L37.6 49.5L37.6 52.5L37.6 55.4L37.7 58.4L37.7 61.4L37.8 64.5L37.9 67.6" stroke="#68aaf9" stroke-width="1.75" opacity=".88"/><path d="M-4.1 6.2L-1.1 5.9L1.9 5.4L4.9 4.9L7.9 4.4L11 3.7L14.1 3.1L17.2 2.5L20.4 2L23.6 1.6L26.8 1.4L30.1 1.5L33.2 1.7L36.3 2.1L39.3 2.7L42.3 3.3L45.2 3.9L48 4.5L50.8 5.1L53.7 5.6L56.5 6L59.4 6.3L62.3 6.5L65.2 6.7L68.1 6.8" stroke="#2c63c9" stroke-width="1.65" opacity=".84"/><path d="M-4.2 13.6L-1.3 13L1.6 12.3L4.6 11.4L7.5 10.3L10.5 9.2L13.7 8.1L16.9 7L20.2 6.1L23.7 5.5L27.2 5.2L30.7 5.4L34.2 6L37.4 6.9L40.5 8L43.4 9.3L46.1 10.5L48.8 11.5L51.5 12.5L54.2 13.2L56.9 13.8L59.7 14.2L62.5 14.4L65.3 14.6L68.2 14.8" stroke="#5395f6" stroke-width="1.95" opacity=".92"/><path d="M-4.5 22L-1.7 21.2L1.1 20.2L3.9 18.9L6.7 17.5L9.5 15.9L12.4 14.3L15.5 12.8L18.8 11.6L22.5 10.7L26.5 10.5L30.9 11.2L35 12.6L38.5 14.6L41.6 16.6L44.4 18.6L47 20.3L49.6 21.8L52.1 22.9L54.6 23.6L57.2 24L59.9 24.2L62.6 24.2L65.4 24.2L68.3 24.1" stroke="#8fd0ff" stroke-width="2.35"/><path d="M-4.6 31L-1.9 30.2L0.8 29.1L3.4 27.9L6 26.6L8.5 25.1L11.1 23.7L13.7 22.5L16.5 21.7L19.6 21.5L23.2 22.2L28.1 24L33.2 25.8L37.2 27.5L40.6 29.5L43.6 31.4L46.4 33.2L49.1 34.5L51.8 35.3L54.4 35.6L57.1 35.5L59.8 35.1L62.6 34.6L65.4 34.1L68.3 33.7" stroke="#e4f6ff" stroke-width="2.65"/><path d="M-4.6 40.5L-1.8 39.9L0.9 39.2L3.5 38.3L6.1 37.4L8.7 36.4L11.3 35.5L14 34.9L16.8 34.6L19.9 34.7L23.3 35.4L27 36.5L30.9 38L34.7 39.6L38.3 41.3L41.7 42.9L44.9 44.3L48 45.3L50.9 45.8L53.8 45.8L56.6 45.4L59.5 44.8L62.4 44.1L65.3 43.4L68.2 42.9" stroke="#bde4ff" stroke-width="2.45"/><path d="M-4.4 50.2L-1.5 49.8L1.3 49.4L4.1 49L6.8 48.5L9.6 48L12.4 47.5L15.2 47.2L18.1 47L21.2 47L24.3 47.3L27.6 47.8L30.9 48.6L34.3 49.5L37.6 50.5L40.9 51.5L44.1 52.3L47.2 52.8L50.2 53.1L53.2 53.1L56.2 52.9L59.2 52.6L62.2 52.2L65.1 51.8L68.1 51.5" stroke="#78b8fc" stroke-width="2.1" opacity=".95"/><path d="M-4.2 58.6L-1.3 58.5L1.6 58.3L4.5 58.1L7.4 57.8L10.3 57.6L13.2 57.4L16.1 57.2L19.1 57.1L22.1 57.1L25.2 57.1L28.3 57.3L31.4 57.6L34.5 58L37.7 58.4L40.8 58.8L43.9 59.1L47 59.4L50 59.5L53 59.6L56.1 59.6L59.1 59.5L62 59.4L65 59.2L68 59.2" stroke="#4783e0" stroke-width="1.75" opacity=".88"/></g><rect width="64" height="64" fill="url(#xenWpMorphCore02)"/><g filter="url(#xenWpMorphDrop02)" stroke-linejoin="miter" stroke-miterlimit="6"><path d="M36 29.2L43.2 24.9Q41.5 23.4 39.1 22.7Q44.4 23.5 51.5 21.3Q46.2 26.5 44.4 31.6Q44.9 29.1 44.4 26.9L37.2 31.2ZM35.8 37L40.1 44.2Q41.6 42.5 42.3 40.1Q41.5 45.4 43.7 52.5Q38.5 47.2 33.4 45.4Q35.9 45.9 38.1 45.4L33.8 38.2ZM28 36.8L20.8 41.1Q22.5 42.6 24.9 43.3Q19.6 42.5 12.5 44.7Q17.8 39.5 19.6 34.4Q19.1 36.9 19.6 39.1L26.8 34.8ZM28.2 29L23.9 21.8Q22.4 23.5 21.7 25.9Q22.5 20.6 20.3 13.5Q25.5 18.8 30.6 20.6Q28.1 20.1 25.9 20.6L30.2 27.8Z" fill="url(#xenWpMorphGold02)" stroke="#020714" stroke-width="2.4" paint-order="stroke"/><path d="M51.5 21.3Q44.4 23.5 39.1 22.7Q41.5 23.4 44.2 25.7ZM43.7 52.5Q41.5 45.4 42.3 40.1Q41.6 42.5 39.3 45.2ZM12.5 44.7Q19.6 42.5 24.9 43.3Q22.5 42.6 19.8 40.3ZM20.3 13.5Q22.5 20.6 21.7 25.9Q22.4 23.5 24.7 20.8Z" fill="#fffbe8" opacity=".82"/><path d="M32 27.4L34.9 15.6Q32.1 15.8 29.4 17.1Q34.6 13.4 38.8 5.6Q38.9 14.5 41.8 20.2Q40 17.8 37.6 16.2L34.6 28.1ZM37.6 33L49.4 35.9Q49.2 33.1 47.9 30.4Q51.6 35.6 59.4 39.8Q50.5 39.9 44.8 42.8Q47.2 41 48.8 38.6L36.9 35.6ZM32 38.6L29.1 50.4Q31.9 50.2 34.6 48.9Q29.4 52.6 25.2 60.4Q25.1 51.5 22.2 45.8Q24 48.2 26.4 49.8L29.4 37.9ZM26.4 33L14.6 30.1Q14.8 32.9 16.1 35.6Q12.4 30.4 4.6 26.2Q13.5 26.1 19.2 23.2Q16.8 25 15.2 27.4L27.1 30.4Z" fill="url(#xenWpMorphGold02)" stroke="#020714" stroke-width="2.6" paint-order="stroke"/><path d="M38.8 5.6Q34.6 13.4 29.4 17.1Q32.1 15.8 36.4 15.5ZM59.4 39.8Q51.6 35.6 47.9 30.4Q49.2 33.1 49.5 37.4ZM25.2 60.4Q29.4 52.6 34.6 48.9Q31.9 50.2 27.6 50.5ZM4.6 26.2Q12.4 30.4 16.1 35.6Q14.8 32.9 14.5 28.6Z" fill="#fffce8" opacity=".88"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#020714" stroke-width="5.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#f59e0b" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M32.5 32.5L32.8 32.6L33.1 32.8L33.4 33.2L33.4 33.7L33.3 34.3L32.9 34.9L32.3 35.3L31.5 35.5L30.7 35.4L29.8 35L29.1 34.3L28.6 33.3L28.4 32.2L28.7 31L29.3 29.9L30.4 29L31.7 28.5L33.2 28.4L34.7 28.8L36.1 29.7L37.1 31.1L37.7 32.8L37.7 34.6L37.1 36.5L35.9 38.1L34.1 39.2" fill="none" stroke="#fffbe6" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32.2" cy="32.8" r="1.65" fill="#fffef2"/></g></g><rect x=".75" y=".75" width="62.5" height="62.5" rx="9.5" fill="none" stroke="#60a5fa" stroke-opacity=".42" stroke-width="1.5"/></svg>',
    zoomIn:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="19" height="19" fill="none"><path d="M10 2.5v15M6.5 6 10 2.5 13.5 6M6.5 14 10 17.5 13.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 10h4M16.5 8v4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    zoomOut:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="19" height="19" fill="none"><path d="M10 2.5v15M6.5 6 10 2.5 13.5 6M6.5 14 10 17.5 13.5 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.5 10h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    zoomFull:
      '<svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="19" height="19" fill="none"><rect x="4" y="2.5" width="12" height="15" rx="1.5" stroke="currentColor" stroke-width="1.3" opacity=".6"/><path d="M10 5v10M7.5 7.5 10 5l2.5 2.5M7.5 12.5 10 15l2.5-2.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };
  /* the Spectral Forge's own accepted artwork for the tools both share (stamp, blur/sharpen, spray, eraser, morph) — same look in both rooms */
  const FORGE_ICON = {
    stamp: "stamp",
    blur: "blurSharpen",
    spray: "spray",
    eraser: "erase",
    morph: "morph"
  };
  function iconFor(id) {
    const art = root.__XenForgeToolIcons?.[FORGE_ICON[id]];
    if (art) {
      const sz = id === "morph" ? 26 : 22;
      return art
        .replace("<svg ", `<svg width="${sz}" height="${sz}" `)
        .replace(/xenSf(\w+?)01/g, "xenWp$102");
    } /* own gradient / filter ids next to the Forge's */
    return ICONS[id];
  }
  /** @type {any[][]} */
  /** @type {any[]} */
  const TOOLS = [
    [
      "select",
      "v",
      "Mask · V — draw, move and resize the purple mask (what you hear and send on); Golden Move works as usual"
    ],
    [
      "partial",
      "o",
      "Partial · O — click a partial (overtone) to grab it over its whole length · Alt-click: its harmonic family · Shift adds · drag a grabbed partial up / down to retune it · Level, Detune and Xen-Snap act on the grabbed partials"
    ],
    [
      "livegrid",
      "",
      "Live Room Grid · Harmony — retune & re-harmonize the purple selection onto the Live Room tuning, mode and mute pattern (Tune, Mode Shift, Open Chord, + Tetrad)"
    ],
    [
      "brush",
      "b",
      "Brush · B — Paint adds energy where you paint (Tone: noise … tonal), Boost raises what is there · Alt attenuates"
    ],
    [
      "line",
      "l",
      "Line · L — a straight tone line from press to release (Shift: constant pitch) · Alt cuts along the line"
    ],
    [
      "harmonic",
      "a",
      "Harmonic · A — a fundamental with its overtones at their own pitches (Partials, Roll-off) · Alt cuts the overtone series"
    ],
    ["noise", "n", "Noise · N — paints noise without a pitch · Alt attenuates"],
    ["spray", "s", "Spray · S — sprays grains of energy while held (Density) · Alt sprays holes"],
    [
      "formant",
      "f",
      "Vowel · F — shapes the sound with the formants of a vowel (a e i o u) · Alt: the opposite"
    ],
    [
      "stamp",
      "t",
      "Stamp · T — places a spectral stamp (Forge library, Atlas 2026, or Capture / right-click to clear & capture) · Soft: feathered edges · Cut / Alt-capture: cut out · ←→ width · ↑↓ height · Q/E rotate · wheel size · Shift: original pitch · Alt carves"
    ],
    [
      "structure",
      "",
      "Extract Structure · Cross-Breed — capture the rhythm, bar slices & harmonic skeleton of one passage and reshape another (Slices, Hybrid, or Spectral Halo)"
    ],
    [
      "donorExtract",
      "",
      "Extract Timbre · Shift+U — surgically isolate any spectral region (Freehand Lasso, Box, or Purple Mask) into clean raw timbre audio, auto-loaded into the Donor Brush and saveable to the Donor Library or Forge Carrier"
    ],
    [
      "donor",
      "u",
      "Donor Brush · U — paints the timbre of a donor (extracted via Extract Timbre, Donor Library incl. Dual Donor hybrids, or active Forge Donor) into the existing sound · Fuse · Resonance · Texture · Morph · Replace · Motion · Alt takes it back"
    ],
    [
      "timbre",
      "c",
      "Timbre Pen · C — draw new pitched notes & glides carrying a Donor or Stamp's overtone structure + breath/air noise layer (stationary timbre; use Donor Brush U to imprint time-varying timbre onto existing audio) · Shift: lock pitch · Alt: carve"
    ],
    [
      "clone",
      "q",
      "Clone · Q — Alt-click sets the source, right-click clears it; paint copies what is there (Aligned / Per stroke / Pinned · Free / Time / Pitch · Replace / Layer · ♪ semitones) · Heal: fills from right next to the brush (clicks, coughs, stray tones)"
    ],
    [
      "gradient",
      "j",
      "Gradient · J — drag from A to B: the effect of the chosen tool (FX, Donor, Boost, Eraser, Dodge …) rises along the drag, in time and / or frequency, in a corridor of ± Size; the curve is the tip profile · Shift: straight in time or in frequency · Alt: the effect falls instead"
    ],
    [
      "fx",
      "x",
      "FX Brush · X — paints an effect of the offline chain (distortion, flanger, reverb …) exactly where you paint, as strongly as the tip says; adjust the effect afterwards and the painted region follows · Alt takes it back"
    ],
    [
      "dodge",
      "d",
      "Dodge / Burn · D — brightens the loud parts where you paint · Alt darkens them"
    ],
    ["blur", "k", "Blur / Sharpen · K — smooths the spectrum where you paint · Alt sharpens"],
    [
      "smear",
      "y",
      "Delay Smear · Y — smears echoes of the spectrum forward in time · Alt removes smear"
    ],
    [
      "phase",
      "p",
      "Phase · P — Whisper scatters the phase (same colour, no pitch), Robot pulls it straight (buzzing, metallic) · Alt takes it back"
    ],
    [
      "width",
      "w",
      "Width · W — widens the stereo image only where you paint (decorrelates L and R) · Alt narrows it to the middle"
    ],
    [
      "freeze",
      "i",
      "Freeze · I — holds the sound of the moment where you start painting, as long as you paint on in time · Alt releases"
    ],
    [
      "threshold",
      "g",
      "Threshold · G — thins out the quiet material where you paint · Alt lifts quiet zones"
    ],
    [
      "eraser",
      "e",
      "Eraser · E — Attenuate removes sound where you paint; Restore paints back to the original"
    ],
    [
      "morph",
      "m",
      "Morph · M — reshape the spectrum like an image; the sound follows (Phase-Warp) · Double-click here to change cursor style"
    ]
  ];
  const toolName = (/** @type {string} */ id) => TOOLS.find((t) => t[0] === id)[2].split(/ · | — /)[0];
  /* tools that paint energy (add + grain); with Alt they cut instead */
  const ADD_TOOLS = new Set(["line", "harmonic", "noise", "spray", "stamp", "timbre"]);
  const FIELD_OF = {
    blur: "blur",
    dodge: "dodge",
    smear: "smear",
    threshold: "gate",
    phase: "phase",
    width: "width",
    freeze: "freeze"
  };
  /** @type {any[][]} */
  /** @type {any[]} */
  const ENGINES = [
    [
      "phase-warp",
      "Precise",
      "Phase-Warp: untouched cells stay exact; shifted partials keep their shape and coherent phase (Laroche/Dolson); transients stay sharp; L+R keeps the stereo phase"
    ],
    [
      "painterly",
      "Painterly",
      "Painterly: the same shapes, but the phase is re-negotiated by Fast Griffin-Lim (warm start from Phase-Warp) — softer attacks, a smoother, floating texture. Slower to compute."
    ]
  ];
  const MORPHS = [
    [
      "push",
      "Push",
      "Drag: the spectrum under the brush follows the pointer in time and frequency (Shift: frequency only) · Double-click here to change cursor style"
    ],
    [
      "expand",
      "Expand",
      "Hold: spreads the partials apart around the brush centre (upper ones up, lower ones down) · Alt = Pinch · with Space: the grabbed part spreads elastically (anchored at the brush rim) over the frozen surrounding"
    ],
    ["pinch", "Pinch", "Hold: pulls the partials together towards the brush centre · Alt = Expand"],
    [
      "shear",
      "Shear",
      "Hold: tilts the partials — later time goes up, earlier goes down (a glide) · Alt = the other way"
    ],
    ["relax", "Relax", "Hold: lets the morph under the brush flow back to the original"],
    [
      "radial",
      "Radial",
      "Radial star — drag up from where you press: everything above that pitch moves up and everything below moves down, over the whole frequency axis (drag down: they close in) · drag right / left: more on the highs / on the lows · the brush width is the time span"
    ],
    [
      "tempo",
      "Tempo",
      "Tempo star — drag right / left from where you press: the band under the brush slows down / speeds up around that moment (time stretch of only those frequencies; the brush height picks the band, the effect fades out with it). Before and after, the band keeps its timing."
    ]
  ];
  /* vowel formants (Hz, relative level) — Peterson/Barney-like averages */
  const VOWELS = {
    a: [
      [730, 1],
      [1090, 0.75],
      [2440, 0.45]
    ],
    e: [
      [530, 1],
      [1840, 0.8],
      [2480, 0.5]
    ],
    i: [
      [270, 1],
      [2290, 0.7],
      [3010, 0.5]
    ],
    o: [
      [570, 1],
      [840, 0.8],
      [2410, 0.35]
    ],
    u: [
      [300, 1],
      [870, 0.6],
      [2240, 0.3]
    ]
  };
  /* effects of the offline chain offered as FX brushes (English names; the chain's registry gives the parameters) */
  const FX_BRUSHES = [
    ["overdrive", "Overdrive"],
    ["hardDistortion", "Hard Clip"],
    ["fuzz", "Fuzz"],
    ["ampCrunch", "Amp Crunch"],
    ["wavefolder", "Wavefolder"],
    ["distortion", "Saturation"],
    ["flanger", "Flanger"],
    ["chorus", "Chorus"],
    ["phaser", "Phaser"],
    ["tremolo", "Tremolo"],
    ["delay", "Delay"],
    ["reverb", "Reverb"],
    ["materialResonator", "Material Resonator"],
    ["tuningResonator", "Tuning Resonator"]
  ];
  const FX_PARAM_EN = {
    Drive: "Drive",
    Tone: "Tone",
    Bias: "Bias",
    Gate: "Gate",
    "LFO-Frequenz": "Rate",
    Modulationstiefe: "Depth",
    Rückkopplung: "Feedback",
    Basisdelay: "Delay",
    Delayzeit: "Time",
    Raumgröße: "Room",
    Höhendämpfung: "Damping",
    "Pre-Delay": "Pre-Delay",
    "Low-Cut": "Low-Cut",
    Modulation: "Mod",
    "Stereo Width": "Width",
    "Ping-Pong": "Ping-Pong",
    "Feedback High-Cut": "Hi-Cut",
    "Feedback Low-Cut": "Lo-Cut",
    "Stereo Offset": "Spread",
    "Sidechain HPF": "SC HPF",
    "Peak ↔ RMS": "RMS",
    Detection: "Detect",
    "Fold drive": "Fold",
    "Shape sine ↔ triangle": "Shape",
    "Memory (ring time)": "Ring",
    "Pitch set": "Set",
    Material: "Material"
  };
  /* rhythm (time structure) of a brush: the strength is multiplied by a pattern over time — Taktometer steps, an LFO, or the material itself */
  const RHYTHM_TOOLS = new Set([
    "gradient",
    "brush",
    "line",
    "timbre",
    "harmonic",
    "noise",
    "spray",
    "formant",
    "donor",
    "fx",
    "dodge",
    "blur",
    "smear",
    "phase",
    "width",
    "freeze",
    "threshold",
    "eraser",
    "morph"
  ]);
  const STEPS = [
    ["1", "1 bar"],
    ["1/2", "½"],
    ["1/4", "¼"],
    ["1/8", "⅛"],
    ["1/16", "1/16"],
    ["1/8T", "⅛T"],
    ["1/16T", "1/16T"]
  ];
  const STEP_BEATS = {
    1: 0,
    "1/2": 2,
    "1/4": 1,
    "1/8": 0.5,
    "1/16": 0.25,
    "1/8T": 1 / 3,
    "1/16T": 1 / 6
  };
  const STAMP_MIN = 0.2,
    STAMP_MAX = 4,
    ROT_STEP = Math.PI / 32;
  /* live instances, so the host loop can ask for the preview of its asset */
  const live = new Set();
  const chansOf = (a) =>
    a?.channelCount > 1 && a.leftSamples && a.rightSamples
      ? [a.leftSamples, a.rightSamples]
      : [a?.monoSamples || a?.leftSamples].filter(Boolean);
  /** smooth brush profile: 1 inside the hard core, smoothstep to 0 at the rim (d = distance / radius) */
  /* MORPH-STAR-01: drag gestures with a pivot where the stroke starts (not built up by holding) */
  const STAR_MODES = new Set(["radial", "tempo"]);
  /** @param {number} d @param {number} inner */ const kern = (d, inner) => {
    if (d >= 1) return 0;
    let w = d <= inner ? 1 : (1 - d) / (1 - inner);
    return w * w * (3 - 2 * w);
  };
  /* brush tip profiles: strength from the centre (t = 0, or the rim of the hard core) to the rim (t = 1) — how the effect sets in */
  const E45 = Math.exp(-4.5);
  const PROFILES = [
    ["hard", "Pen", (t) => 1, "Pen: full strength right up to the rim — a hard edge"],
    [
      "dome",
      "Dome",
      (t) => Math.sqrt(Math.max(0, 1 - t * t)),
      "Dome: flat and strong inside, falls off steeply at the rim"
    ],
    [
      "smooth",
      "Soft",
      (t) => {
        const s = 1 - t;
        return s * s * (3 - 2 * s);
      },
      "Soft: a smooth S-curve (the default)"
    ],
    ["linear", "Linear", (t) => 1 - t, "Linear: an even ramp from the centre to the rim"],
    [
      "bell",
      "Bell",
      (t) => (Math.exp(-4.5 * t * t) - E45) / (1 - E45),
      "Bell (Gauss): sets in very gently, long soft skirts — effects blend into their surroundings"
    ],
    ["spike", "Peak", (t) => Math.pow(1 - t, 3), "Peak: a strong core with a faint, wide skirt"],
    [
      "ring",
      "Ring",
      (t) => Math.pow(Math.sin(Math.PI * t), 0.8),
      "Ring: strongest half-way out, weak in the centre and at the rim (hardness widens the hole)"
    ],
    ["custom", "Curve", null, "Your own curve: drag the six points (centre left, rim right)"]
  ];
  const PROFILE_FN = Object.fromEntries(PROFILES.filter((p) => p[2]).map((p) => [p[0], p[2]]));
  function customTipWeight(/** @type {number} */ t, curve) {
    const x = t * (curve.length - 1),
      i = Math.min(curve.length - 2, Math.floor(x)),
      f = x - i;
    return curve[i] * (1 - f) + curve[i + 1] * f;
  }
  /* tools with a round tip (shape, angle, flow apply); time-only tips: the tip profile acts along time */
  const TIP_TOOLS = new Set([
      "clone",
      "donor",
      "fx",
      "brush",
      "noise",
      "dodge",
      "blur",
      "smear",
      "threshold",
      "phase",
      "width",
      "freeze",
      "eraser",
      "morph"
    ]),
    TIME_TIP_TOOLS = new Set(["formant", "timbre"]);
  /* below 100 % flow the strength builds up while painting over the same place or holding still (airbrush) */
  const AIR_TOOLS = new Set([
    "donor",
    "fx",
    "brush",
    "noise",
    "dodge",
    "blur",
    "smear",
    "threshold",
    "phase",
    "width",
    "freeze",
    "eraser",
    "formant",
    "timbre"
  ]);
  /* SPAINT-CURSOR-02: tools with a local reticle footprint rendered once into a tiny cached GPU sprite and moved synchronously via translate3d() on pointermove */
  const FAST_SPRITE_TOOLS = new Set([
    "morph",
    "brush",
    "noise",
    "donor",
    "fx",
    "dodge",
    "blur",
    "smear",
    "threshold",
    "phase",
    "width",
    "freeze",
    "eraser",
    "spray",
    "line",
    "gradient"
  ]);
  /** true when two immutable Wave Editor document wrappers share the exact same underlying PCM audio (selection/viewport edits create a new wrapper without changing PCM) */
  function sameAudioDoc(/** @type {Xen.WaveDocument} */ a, /** @type {Xen.WaveDocument} */ b) {
    if (a === b) return true;
    if (!a || !b) return false;
    if (
      a.id !== b.id ||
      a.revision !== b.revision ||
      a.frames !== b.frames ||
      a.sampleRate !== b.sampleRate
    )
      return false;
    const ac = a.channels,
      bc = b.channels;
    if (!ac || !bc || ac.length !== bc.length) return false;
    for (let i = 0; i < ac.length; i++) if (ac[i] !== bc[i]) return false;
    return true;
  }

  const MORPH_CURSOR_KEY = "xensonar.wave.morph-cursor.v1";
  const MORPH_CURSOR_MODES = Object.freeze([
    [
      "complement",
      "Complement",
      "Transparent with complementary hue (light stays light, dark stays dark)"
    ],
    ["transparent", "Transparent", "Fully transparent (outline only)"],
    ["same", "Matching", "Transparent in the colors of the active spectral profile"],
    ["negative", "Negative", "True negative (light and dark inverted)"],
    ["off", "Off", "No Chaos Star in cursor"]
  ]);
  const loadMorphCursor = () => {
    try {
      const v = root.localStorage?.getItem(MORPH_CURSOR_KEY);
      return MORPH_CURSOR_MODES.some((m) => m[0] === v) ? v : "complement";
    } catch {
      return "complement";
    }
  };
  const hexRgb = (h) => {
    const v = parseInt(String(h || "").replace("#", ""), 16);
    return Number.isFinite(v) ? [(v >> 16) & 255, (v >> 8) & 255, v & 255] : [103, 232, 249];
  };
  const compRgb = (/** @type {number} */ r, /** @type {number} */ g, /** @type {number} */ b) => {
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b,
      mn = r < g ? (r < b ? r : b) : g < b ? g : b,
      s = mx + mn,
      cr = s - r,
      cg = s - g,
      cb = s - b,
      dy = 0.2126 * r + 0.7152 * g + 0.0722 * b - (0.2126 * cr + 0.7152 * cg + 0.0722 * cb);
    return [
      clamp(Math.round(cr + dy), 0, 255),
      clamp(Math.round(cg + dy), 0, 255),
      clamp(Math.round(cb + dy), 0, 255)
    ];
  };
  const spectralStopRgb = (profId, /** @type {number} */ t) => {
    const sp = SPEC()?.SPECTRAL_PROFILES,
      p = sp?.[profId] || sp?.turquoise;
    const st = p?.stops;
    if (!st?.length) return [103, 232, 249];
    let i = 1;
    while (i < st.length - 1 && st[i][0] < t) i++;
    const [t0, c0] = st[i - 1],
      [t1, c1] = st[i],
      a = hexRgb(c0),
      b = hexRgb(c1),
      u = clamp((t - t0) / Math.max(1e-6, t1 - t0), 0, 1);
    return [
      Math.round(a[0] + (b[0] - a[0]) * u),
      Math.round(a[1] + (b[1] - a[1]) * u),
      Math.round(a[2] + (b[2] - a[2]) * u)
    ];
  };

  const SPAINT_PREFS_KEY = "xensonar.wave.spaint.prefs.v1";
  const loadSpaintPrefs = () => {
    try {
      const s = JSON.parse(root.localStorage?.getItem(SPAINT_PREFS_KEY) || "null");
      return s && typeof s === "object" ? s : null;
    } catch {
      return null;
    }
  };

  /* ---------- Clean Timbre Profile Extractor for Timbre Pen (C) ----------
   Separates the source spectrum into TWO physical layers:
   1) Sparse phase-coherent harmonic partials (`prof`, grain ~0.985) with harmonic-supported fundamental `refY`
   2) Frequency-shaped aperiodic breath / air / bow-noise residual (`breathProf`, grain ~0.06),
      gated cleanly so purely tonal sources stay 100% pure (zero buzz/hiss) while breathy/airy
      sources carry their true acoustic air component. */
  // Extract peaks in linear FFT space before mapping to the logarithmic paint grid.
  /* Pure Timbre DNA, Stamp Perspective Warp, Stamp↔PCM, and Loupe Loop live in
     src/ts/wave/spectralPaintWarpAndTimbre.ts (compiled as __XenTs_spectralPaintWarpAndTimbre). */
  const {
    resolveTimbrePeaks,
    buildCleanTimbreProfile,
    WARP_CORNERS,
    WARP_MODES,
    defaultStampWarp,
    normalizeStampWarp,
    mirrorStampWarpData,
    isStampWarpIdentity,
    stampWarpKey,
    compileStampWarp,
    LOUPE_MS_MIN,
    LOUPE_MS_MAX,
    LOUPE_MS_DEF,
    LOUPE_OCT_MIN,
    LOUPE_OCT_MAX,
    LOUPE_OCT_DEF,
    buildLoupeLoopSamples
  } = __XenTs_spectralPaintWarpAndTimbre;
  const stampToPcm = (stamp, sampleRate = 48000) =>
    __XenTs_spectralPaintWarpAndTimbre.stampToPcm(P(), stamp, sampleRate);
  const pcmToStamp = (/** @type {Float32Array[]} */ channels, sampleRate = 48000, opts = {}) =>
    __XenTs_spectralPaintWarpAndTimbre.pcmToStamp(P(), channels, sampleRate, opts);

  let _spInstSeq = 0;
  class SpectralPaint {
    constructor(/** @type {import('../ts/wave/editorAndPaint').WaveEditorHandle} */ editor) {
      this._instId = ++_spInstSeq;
      const saved = loadSpaintPrefs();
      this.ed = editor;
      this.tool = "select";
      this.engine = typeof saved?.engine === "string" ? saved.engine : "phase-warp";
      this.morphMode = [
        "push",
        "expand",
        "pinch",
        "shear",
        "swirl",
        "relax",
        "radial",
        "tempo"
      ].includes(saved?.morphMode)
        ? saved.morphMode
        : "push";
      this.morphAxis = ["free", "vert", "horiz"].includes(saved?.morphAxis)
        ? saved.morphAxis
        : "free";
      this.morphCrossMode = ["penetrate", "pin", "fuse"].includes(saved?.morphCrossMode)
        ? saved.morphCrossMode
        : "penetrate";
      this.starSpaceMode = ["xsplit", "band"].includes(saved?.starSpaceMode)
        ? saved.starSpaceMode
        : "xsplit";
      this.morphFormant = !!saved?.morphFormant;
      this.morphStn = saved?.morphStn !== false;
      this.morphCursor = loadMorphCursor();
      this.eraserMode = ["attenuate", "restore"].includes(saved?.eraserMode)
        ? saved.eraserMode
        : "attenuate";
      this.brushMode = ["paint", "boost"].includes(saved?.brushMode) ? saved.brushMode : "paint";
      this.size = Number.isFinite(saved?.size) ? clamp(Math.round(saved.size), 4, 160) : 26;
      this.intensity = Number.isFinite(saved?.intensity) ? clamp(saved.intensity, 0.05, 1) : 0.6;
      this.hardness = Number.isFinite(saved?.hardness) ? clamp(saved.hardness, 0, 1) : 0.5;
      this.tone = Number.isFinite(saved?.tone) ? clamp(saved.tone, 0, 1) : 0.7;
      this.partials = Number.isFinite(saved?.partials)
        ? clamp(Math.round(saved.partials), 1, 24)
        : 8;
      this.rolloff = Number.isFinite(saved?.rolloff) ? clamp(saved.rolloff, 0, 1) : 0.45;
      this.density = Number.isFinite(saved?.density) ? clamp(saved.density, 0, 1) : 0.5;
      this.vowel = typeof saved?.vowel === "string" && VOWELS[saved.vowel] ? saved.vowel : "a";
      this.phaseMode = ["whisper", "robot"].includes(saved?.phaseMode)
        ? saved.phaseMode
        : "whisper";
      this.cloneMode = ["clone", "heal"].includes(saved?.cloneMode) ? saved.cloneMode : "clone";
      this.cloneSrc = null;
      this.cloneOff = null;
      /* CLONE-02: how the offset follows (aligned = kept across strokes, stroke = every stroke starts at the source again, pinned = always
     reads around the source point), which axes it uses, whether the copy replaces or is layered on top, and semitone snapping */
      this.cloneAlign = ["aligned", "stroke", "pinned"].includes(saved?.cloneAlign)
        ? saved.cloneAlign
        : "aligned";
      this.cloneAxis = ["free", "time", "pitch"].includes(saved?.cloneAxis)
        ? saved.cloneAxis
        : "free";
      /* CLONE-MIX-01: Warp = the ORIGINAL clone (default, as before CLONE-02): the cells read the source through the warp field; Replace /
     Layer = the layer variants added with CLONE-02. Own key, so a saved 'replace' from the short time without Warp does not hide it. */
      this.cloneMix = ["warp", "replace", "layer"].includes(saved?.cloneMix)
        ? saved.cloneMix
        : "warp";
      this.cloneSnap = typeof saved?.cloneSnap === "boolean" ? saved.cloneSnap : false;
      /* CLONE-LASSO-01: the source can be a traced shape instead of a point; the copy keeps that shape */
      this.cloneShape = ["brush", "lasso"].includes(saved?.cloneShape) ? saved.cloneShape : "brush";
      this.cloneLasso = null;
      this.cloneTrace = null;
      this.penPressure = typeof saved?.penPressure === "boolean" ? saved.penPressure : true;
      this.gradTool = typeof saved?.gradTool === "string" ? saved.gradTool : "fx";
      const defRhy = {
        mode: "off",
        step: "1/8",
        len: 8,
        pattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
        duty: 0.6,
        soft: 0.15,
        lfoSteps: 4,
        shape: "sine",
        depth: 1,
        follow: "onset"
      };
      this.rhythm =
        saved?.rhythm && typeof saved.rhythm === "object"
          ? {
              ...defRhy,
              ...saved.rhythm,
              pattern:
                Array.isArray(saved.rhythm.pattern) && saved.rhythm.pattern.length === 16
                  ? saved.rhythm.pattern.map((v) => (v ? 1 : 0))
                  : defRhy.pattern
            }
          : defRhy;
      this.donors = new Map();
      this.donorSlot = null;
      this.donorMode = "fuse";
      this.donorLib = [];
      this.donorLastId = null;
      this.donorActiveId = null;
      this.forgeActiveDonor = null;
      this.donorLibOpen = false;
      this._donorAccessUnsub = null;
      this.donorPreviewNode = null;
      this.donorPreviewKey = null;
      this.donorPreviewToken = 0;
      this.donorPreviewCache = new Map();
      this.donorPopover = null;
      this.donorUseChain = null;
      this._donorHadChain = false;
      this.donorChainTimer = 0;
      this.fxType = "overdrive";
      this.fxUserPickedQuick = false;
      this.fxParams = {};
      this.pSel = new Set();
      this.pLane = 0;
      this.pLevel = 0;
      this.pCents = 0;
      this.pSnap = 0;
      this.pDonor = 0;
      this.pEdo = "12";
      this.pEdit = null;
      this.profile =
        (typeof saved?.profile === "string" && PROFILE_FN[saved.profile]) ||
        saved?.profile === "custom"
          ? saved.profile
          : "smooth";
      this.curve =
        Array.isArray(saved?.curve) &&
        saved.curve.length === 6 &&
        saved.curve.every(Number.isFinite)
          ? saved.curve.map((v) => clamp(v, 0, 1))
          : [1, 0.92, 0.72, 0.45, 0.18, 0];
      this.roundness = Number.isFinite(saved?.roundness) ? clamp(saved.roundness, 0.1, 1) : 1;
      this.angle = Number.isFinite(saved?.angle) ? clamp(Math.round(saved.angle), -90, 90) : 0;
      this.flow = Number.isFinite(saved?.flow) ? clamp(saved.flow, 0.05, 1) : 1;
      this.stampLib = [];
      this.stampAtlas = null;
      this.captures = [];
      /** The chosen stamp.
       * @type {import('../ts/wave/editorAndPaint').SpectralStamp | null} */
      this.stamp = null;
      this.stampXf = { sx: 1, sy: 1, rot: 0, fx: 1, fy: 1 };
      this.stampPhase = "stamping";
      this.stampWarp = normalizeStampWarp(saved?.stampWarp);
      this._stampWarpCache = null;
      this.stampPerspPopover = null;
      this._perspDragging = false;
      this.stampSoft = Number.isFinite(saved?.stampSoft) ? clamp(saved.stampSoft, 0, 1) : 0.25;
      this.stampCut = typeof saved?.stampCut === "boolean" ? saved.stampCut : false;
      this.extractShape = ["lasso", "rect"].includes(saved?.extractShape)
        ? saved.extractShape
        : "lasso";
      this.extractSoft = Number.isFinite(saved?.extractSoft)
        ? clamp(saved.extractSoft, 0, 1)
        : 0.25;
      this.extractMono = typeof saved?.extractMono === "boolean" ? saved.extractMono : true;
      this.loupeMs = Number.isFinite(saved?.loupeMs)
        ? clamp(Math.round(saved.loupeMs), LOUPE_MS_MIN, LOUPE_MS_MAX)
        : LOUPE_MS_DEF;
      this.loupeOct = Number.isFinite(saved?.loupeOct)
        ? clamp(saved.loupeOct, LOUPE_OCT_MIN, LOUPE_OCT_MAX)
        : LOUPE_OCT_DEF;
      this.loupePopover = null;
      this._loupeBus = null;
      this._loupeLastSwapMs = 0;
      this._loupeSwapTimer = 0;
      this.extractLasso = null;
      this.lastExtractShape = null;
      this.extractBusy = false;
      this._activatingOwnDonor = false;
      this._lastPrefsRaw = "";
      this._tracksCache = null;
      this._pHover = null;
      this._partialDragging = false;
      this._pSliderTimer = 0;
      this._pDragCommitTimer = 0;
      this._noticeTimer = 0;
      this._autoSaveTimer = 0;
      this._autoSavedClipKey = "";
      this._autoSavedAt = 0;
      this._restoringDraft = false;
      this._draftLookup = null;
      this._draftIdentity = null;
      /** @type {Promise<any>} */
      this._draftWrites = Promise.resolve();
      this.recipeLibOpen = false;
      this._recipeLibUnsub = null;
      this.arrowHold = {};
      /** @type {PaintLane | null} */
      this.laneLock = null;
      this._spaceHeld = false;
      this._spaceDownAt = 0;
      this._spaceUsed = false;
      this._lastPtr = null;
      /** @type {PaintSession | null} */
      this.session = null;
      this.undoStack = [];
      this.redoStack = [];
      this._strokeIdSeq = 0;
      this._workRevSeq = 0;
      /** @type {PaintStroke | null} */
      this.stroke = null;
      /** @type {import('../ts/wave/spectralPaint').HoverPoint | null} */
      this.hover = null;
      /** Until when the overlay shows the notice, on the clock of performance.now(). */
      this.noticeUntil = 0;
      /** How long the last preview render took. */
      this._lastRenderMs = 0;
      /** Column of the last donor stroke. @type {number | null} */
      this.lastDonorCol = null;
      this.frame = 0;
      this._curFrame = 0;
      this._lensFrame = 0;
      this._lensState = null;
      this._lensDrawnKey = "";
      this._spriteBaseEl = null;
      this._starLensCanvas = null;
      this._starPatchCanvas = null;
      this._edgeMask = 0;
      this._spriteKey = "";
      this._spriteInfo = null;
      this._mirrorKey = "";
      this._spriteClipKey = "";
      this._mirrorClipKey = "";
      this._spriteTf = "";
      this._mirrorTf = "";
      this._hzTxt = "";
      this._hzTf = "";
      this._hzFrame = 0;
      this._hzPending = null;
      this._hzCtxKey = "";
      this._laneLockKey = "";
      this._laneLockTxt = "";
      this._laneLockTf = "";
      this.tick = 0;
      this.bypassPreview = false;
      this.gridCache = null;
      this.gridPreviewNode = null;
      this.layersOpen = !!saved?.layersOpen;
      this.layerColorMode = !!saved?.layerColorMode;
      this._layerSeq = 0;
      this._layerOpacityTimer = 0;
      this._layersHaveContent = false;
      this._appliedLayerArchives = new Map();
      this.layersDock = null;
      this._renamingLayerId = null;
      this.worker = null;
      this.workerFailed = false;
      this.workerBusy = false;
      this.renderQueued = false;
      this._queuedResolvers = [];
      this.job = 0;
      this.renderTimer = 0;
      /** @type {Record<string, any> | null} */
      this.pending = null;
      const isSpaceEvent = (/** @type {Xen.KeyInput} */ e) => e && (e.code === "Space" || e.key === " ");
      /* SPACE-SCROLL-01: only fields that TAKE text (and selects) keep Space. A slider, checkbox or button with the focus (after setting
     Size / Hard / Round …) is not one: there Space belongs to the editor (hold = Lock / Lift) and must never scroll the page. */
      const isEditableTarget = (t) =>
        !t
          ? false
          : /SELECT|TEXTAREA/.test(t.tagName) ||
            (t.tagName === "INPUT" &&
              !/^(range|checkbox|radio|button|submit|reset|color|file|image)$/i.test(
                t.type || ""
              )) ||
            !!t.isContentEditable;
      const isPopoverTarget = (/** @type {HTMLElement} */ t) =>
        !!(
          t?.closest?.(
            '.xwe-donor-popover,.xwe-stamp-persp-pop,.xwe-loupe-pop,.xwe-send-popover,.xwe-menu,.xwe-mix-popover,.xwe-meter-popup,[role="menu"],[role="dialog"],[role="listbox"]'
          ) ||
          this.donorPopover?.contains?.(t) ||
          this.stampPerspPopover?.contains?.(t) ||
          this.loupePopover?.contains?.(t)
        );
      const clearSpaceClickGuard = () => {
        if (!this._spaceClickGuard) return;
        const g = this._spaceClickGuard;
        this._spaceClickGuard = null;
        root.removeEventListener?.("click", /** @type {EventListener} */ (g.fn), true);
        if (g.upFn) {
          root.removeEventListener?.("pointerup", g.upFn, true);
          root.removeEventListener?.("pointercancel", g.upFn, true);
        }
        if (g.tid) root.clearTimeout?.(g.tid);
      };
      this._clearSpaceClickGuard = clearSpaceClickGuard;
      this.onWinPtrMove = (/** @type {Xen.MouseInput} */ e) => {
        this._lastPtr = { x: e.clientX, y: e.clientY, shift: e.shiftKey, alt: e.altKey };
        if (
          this._spaceHeld &&
          this.canOverhangPaint() &&
          this.spectral() &&
          this.ed.overlay &&
          this.ed.doc?.channels?.length
        ) {
          const geo = this.cachedGeo(),
            r = geo?.rect;
          if (r && r.width > 0 && r.height > 0) {
            const stereo = this.ed.doc.channels.length === 2;
            const insideRect =
              e.clientX >= r.left &&
              e.clientX <= r.right &&
              e.clientY >= r.top &&
              e.clientY <= r.bottom;
            const inOverhang =
              !isPopoverTarget(e.target) && this.isInLaneOverhang(e.clientX, e.clientY, r);
            if (inOverhang || insideRect) {
              this.hover = { x: e.clientX, y: e.clientY, shift: e.shiftKey, alt: e.altKey };
              if (this.laneLock == null) {
                this.laneLock = stereo && e.clientY - r.top >= r.height / 2 ? 1 : 0;
                this._spaceUsed = true;
              } else {
                const nat = stereo && e.clientY - r.top >= r.height / 2 ? 1 : 0;
                if (nat !== this.laneLock || !insideRect) this._spaceUsed = true;
              }
              this.setSpaceOverhangCursor(!insideRect && inOverhang);
              this.syncMorphStarCursor();
              this.updateCursorImmediate(geo);
            } else if (!this.stroke) {
              this.setSpaceOverhangCursor(false);
              if (this.hover) {
                this.hover = null;
                this.syncMorphStarCursor();
                this.hideCursorLayer();
              }
            }
          }
        }
      };
      this.onWinPtrDown = (/** @type {Xen.PointerInput} */ e) => {
        if (
          !this._spaceHeld ||
          e.button !== 0 ||
          this.stroke ||
          !this.canOverhangPaint() ||
          !this.spectral() ||
          !this.ed.overlay ||
          !this.ed.doc?.channels?.length
        )
          return;
        const tc = this.targetCanvas(),
          r = tc?.getBoundingClientRect?.();
        if (!tc || !r || !(r.width > 0 && r.height > 0)) return;
        if (e.target === tc || isPopoverTarget(e.target))
          return; /* detailCanvas/scratchCanvas own clicks inside canvas; never hijack open popovers/menus */
        if (!this.isInLaneOverhang(e.clientX, e.clientY, r)) return;
        const stereo = this.ed.doc.channels.length === 2;
        if (this.laneLock == null)
          this.laneLock = stereo && e.clientY - r.top >= r.height / 2 ? 1 : 0;
        this._spaceUsed = true;
        this.hover = { x: e.clientX, y: e.clientY, shift: e.shiftKey, alt: e.altKey };
        /* Suppress the browser's synthetic click after overhang pointerup (including long held airbrush/morph strokes) */
        clearSpaceClickGuard();
        /** @type {SpaceClickGuard} */
        const guard = { fn: null, upFn: null, tid: 0 };
        guard.fn = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          ev.stopImmediatePropagation();
          if (this._spaceClickGuard === guard) clearSpaceClickGuard();
        };
        guard.upFn = () => {
          if (this._spaceClickGuard !== guard) return;
          root.removeEventListener?.("pointerup", /** @type {EventListener} */ (guard.upFn), true);
          root.removeEventListener?.("pointercancel", /** @type {EventListener} */ (guard.upFn), true);
          guard.upFn = null;
          guard.tid =
            root.setTimeout?.(() => {
              if (this._spaceClickGuard === guard) clearSpaceClickGuard();
            }, 80) || 0;
        };
        this._spaceClickGuard = guard;
        root.addEventListener?.("click", guard.fn, true);
        root.addEventListener?.("pointerup", guard.upFn, true);
        root.addEventListener?.("pointercancel", guard.upFn, true);
        this.pointerDown(e);
      };
      this.onHover = (/** @type {Xen.MouseInput} */ e) => {
        const tc = this.targetCanvas();
        if (e.currentTarget && tc && e.currentTarget !== tc) return;
        this._lastPtr = { x: e.clientX, y: e.clientY, shift: e.shiftKey, alt: e.altKey };
        if (!this.spectral() || !this.ed.overlay) return;
        this.hover = { x: e.clientX, y: e.clientY, shift: e.shiftKey, alt: e.altKey };
        const geo = this.cachedGeo(),
          r = geo?.rect;
        if (this._spaceHeld && this.ed.doc?.channels?.length && r && r.height > 0) {
          const stereo = this.ed.doc.channels.length === 2,
            nat = stereo && e.clientY - r.top >= r.height / 2 ? 1 : 0;
          if (this.laneLock == null) {
            this.laneLock = nat;
            this._spaceUsed = true;
          } else if (nat !== this.laneLock) this._spaceUsed = true;
          this.setSpaceOverhangCursor(false);
        }
        if (this.loupeOn) {
          this.loupeMove(e.clientX, e.clientY);
          if (!this.painting()) {
            this.requestDraw();
            return;
          }
        }
        if (!this.painting()) return;
        let needOverlay = false;
        if (this.tool === "partial") {
          this.ensurePartialsReady();
          const prev = this._pHover;
          this.syncPartialHover(r);
          if (
            this._pHover?.id !== prev?.id ||
            this._pHover?.alt !== prev?.alt ||
            this._pHover?.shift !== prev?.shift ||
            !!this._pHover !== !!prev
          )
            needOverlay = true;
        }
        if (
          this.dirty &&
          !this.bypassPreview &&
          this.session &&
          this.ed.doc &&
          (this.session.a > 0 || this.session.b < this.ed.doc.frames) &&
          r &&
          r.width > 0
        ) {
          const s = this.session,
            view = this.activeViewport(),
            span = Math.max(1, view.end - view.start);
          const x0 = ((s.a - view.start) / span) * r.width,
            x1 = ((s.b - view.start) / span) * r.width,
            hx = e.clientX - r.left,
            near = this.size * 2 + 24;
          const m =
            (s.a > 0 && x0 >= 0 && x0 <= r.width && Math.abs(hx - x0) <= near ? 1 : 0) |
            (s.b < this.ed.doc.frames && x1 >= 0 && x1 <= r.width && Math.abs(hx - x1) <= near
              ? 2
              : 0);
          if (m !== this._edgeMask) needOverlay = true;
        }
        this.syncMorphStarCursor();
        this.updateCursorImmediate(geo);
        if (needOverlay) this.requestDraw();
      };
      this.onLeave = (/** @type {Xen.FieldInput | null | undefined} */ e) => {
        const tc = this.targetCanvas();
        if (e?.currentTarget && tc && e.currentTarget !== tc) return;
        this.loupeStop();
        if (this._spaceHeld && this.canOverhangPaint()) return;
        if (this.hover || this._pHover) {
          const hadPartial = !!this._pHover,
            hadEdge = !!this._edgeMask;
          this.hover = null;
          this._pHover = null;
          this.syncPartialCursor();
          this.syncMorphStarCursor();
          this.hideCursorLayer();
          if (hadPartial || hadEdge) this.requestDraw();
        }
      };
      this.onWheel = (/** @type {Xen.WheelInput} */ e) => {
        const tc = this.targetCanvas();
        if (e.currentTarget && tc && e.currentTarget !== tc) return;
        this.wheel(e);
      };
      this.onKeyUp = (/** @type {Xen.KeyInput} */ e) => {
        delete this.arrowHold[e.key];
        if (isSpaceEvent(e)) {
          if (this._spaceHeld) {
            e.preventDefault();
            e.stopImmediatePropagation();
            this._spaceHeld = false;
            this.laneLock = null;
            this._spaceUsed = false;
            this.setSpaceOverhangCursor(false);
            const r = this.cachedGeo()?.rect;
            if (
              !this.stroke &&
              this.hover &&
              r &&
              (this.hover.x < r.left ||
                this.hover.x > r.right ||
                this.hover.y < r.top ||
                this.hover.y > r.bottom)
            ) {
              this.hover = null;
              this.syncMorphStarCursor();
              this.hideCursorLayer();
            } else {
              this.syncMorphStarCursor();
              this.updateCursorImmediate();
            }
            if (this.stroke) this.requestDraw();
            return;
          }
          if (this.ed.overlay && !isEditableTarget(e.target)) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
          }
        }
        let modChanged = false;
        if (e.key === "Shift" && this.hover && this.hover.shift) {
          this.hover.shift = false;
          modChanged = true;
        }
        if (e.key === "Alt" && this.hover && this.hover.alt) {
          this.hover.alt = false;
          modChanged = true;
        }
        if (modChanged) {
          if (this.tool === "partial") {
            this.syncPartialHover();
            this.requestDraw();
          }
          this.syncMorphStarCursor();
          this.updateCursorImmediate();
          if (this.stroke) this.requestDraw();
        }
      };
      this.onKeyDown = (/** @type {Xen.KeyInput} */ e) => {
        let modChanged = false;
        if (e.key === "Shift" && this.hover && !this.hover.shift) {
          this.hover.shift = true;
          modChanged = true;
        }
        if (e.key === "Alt" && this.hover && !this.hover.alt) {
          this.hover.alt = true;
          modChanged = true;
        }
        if (modChanged) {
          if (this.tool === "partial") {
            this.syncPartialHover();
            this.requestDraw();
          }
          this.syncMorphStarCursor();
          this.updateCursorImmediate();
          if (this.stroke) this.requestDraw();
        }
        if (
          isSpaceEvent(e) &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          (!isEditableTarget(e.target) || (e.target.tagName === "SELECT" && !!this.hover))
        ) {
          /* a select with the focus keeps Space only while the pointer is NOT over the spectrum */
          if (
            isPopoverTarget(e.target) &&
            (/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName) ||
              e.target.closest?.(
                'button,a,summary,[role="button"],[role="option"],[role="menuitem"]'
              ))
          )
            return;
          if (this.handleSpaceDown(e)) {
            e.stopImmediatePropagation();
            return;
          }
          if (
            this.ed.overlay &&
            (this.ed.pointerOwnsKeys ||
              this.ed.dialog?.contains(e.target) ||
              this.toolsEl?.contains(e.target) ||
              this.bar?.contains(e.target) ||
              this.layersDock?.contains(e.target))
          ) {
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
          }
        }
        /* H (loupe) also works while the focus is still on a button of the spectral tools — as long as the pointer is over the spectrum */
        if (
          String(e.key).toLowerCase() === "h" &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.shiftKey &&
          this.spectral() &&
          this.ed.overlay &&
          this.hover &&
          !isEditableTarget(e.target)
        ) {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.setLoupe(!this.loupeOn);
          return;
        }
        this.stampKeyScope(e);
      };
      this.onWindowBlur = () => {
        this.resetInteractionState({ finishStroke: true, clearHover: false });
      };
      this.onVisibilityChange = () => {
        if (typeof document !== "undefined" && document.hidden)
          this.resetInteractionState({ finishStroke: true, clearHover: true });
      };
      this.onDonorLibChanged = () => {
        this.loadDonorLib();
      };
      this.onDonorLibState = (e) => {
        this.donorLibOpen = !!e?.detail?.open;
        this.donorLibBtn?.setAttribute("aria-pressed", String(this.donorLibOpen));
      };
      root.addEventListener?.("xensonar:donor-library-changed", this.onDonorLibChanged);
      root.addEventListener?.("xensonar:forge:donor-library-state", this.onDonorLibState);
      this.attachDonorAccess();
      this._boundScratchCanvas = null;
      const c = editor.options.detailCanvas;
      c?.addEventListener("pointermove", this.onHover);
      c?.addEventListener("pointerleave", this.onLeave);
      c?.addEventListener("wheel", this.onWheel, { passive: false });
      if (editor.scratchCanvas) this.bindScratchCanvas(editor.scratchCanvas);
      this.listenKeys(
        !!editor.keysOn
      ); /* FORGE-SLEEP-01: the window key listeners live only while the editor listens (not while the Forge is parked) */
      live.add(this);
    }
    setSpaceOverhangCursor(/** @type {boolean} */ on) {
      if (typeof document === "undefined" || !document.documentElement) return;
      if (on) {
        if (document.documentElement.dataset.xweSpaceLock !== "true")
          document.documentElement.dataset.xweSpaceLock = "true";
      } else if (document.documentElement.dataset.xweSpaceLock !== undefined)
        delete document.documentElement.dataset.xweSpaceLock;
    }
    /** Monotonic per-instance layer revision generator — prevents MaterialGraph cache collisions across Undo/Clear/Merge/Grow. */
    nextLayerRev(/** @type {import('../ts/wave/wave').SpectralPaintLayer} */ layer) {
      this._layerRevSeq = Math.max(this._layerRevSeq || 1, layer?.rev || 1) + 1;
      if (layer) layer.rev = this._layerRevSeq;
      return this._layerRevSeq;
    }
    /** Cleanly commits any active brush/morph stroke and tears down its pointer/timer listeners. */
    finishActiveStroke() {
      if (!this.stroke) return false;
      if (typeof this.finishStroke === "function") {
        this.finishStroke();
      } else {
        if (this.tick) {
          root.clearInterval(this.tick);
          this.tick = 0;
        }
        this.endStroke();
      }
      return true;
    }
    /** Single-source-of-truth teardown for Space-lock, partial drag, hover modifiers, and cursor DOM attributes. */
    resetInteractionState({ finishStroke = false, clearHover = false } = {}) {
      if (finishStroke && this.stroke) this.finishActiveStroke();
      if (typeof this._abortPartialDrag === "function") this._abortPartialDrag(true);
      if (typeof this._abortGesture === "function") this._abortGesture();
      this.arrowHold = {};
      const hadLock = this._spaceHeld || this.laneLock != null;
      this._spaceHeld = false;
      this.laneLock = null;
      this._spaceUsed = false;
      this._partialDragging = false;
      this.capture = null;
      this.extractLasso = null;
      this.cloneTrace = null;
      this.setSpaceOverhangCursor(false);
      this._clearSpaceClickGuard?.();
      if (typeof document !== "undefined" && document.documentElement) {
        if (document.documentElement.dataset.xwePartialDragging !== undefined)
          delete document.documentElement.dataset.xwePartialDragging;
      }
      for (const c of [this.ed?.options?.detailCanvas, this.ed?.scratchCanvas]) {
        if (!c) continue;
        if ((clearHover || this.painting()) && c.dataset?.xweHoverHit !== undefined)
          delete c.dataset.xweHoverHit;
        if (
          c === this.ed?.scratchCanvas &&
          c.style &&
          (c.style.cursor === "grab" || c.style.cursor === "grabbing")
        )
          c.style.cursor = "";
      }
      let modReset = false;
      if (clearHover) {
        this.hover = null;
        this._pHover = null;
        this.hideCursorLayer?.();
      } else if (this.hover && (this.hover.shift || this.hover.alt)) {
        this.hover.shift = false;
        this.hover.alt = false;
        modReset = true;
      }
      this.syncPartialCursor?.();
      this.syncMorphStarCursor?.();
      if (!clearHover && (modReset || hadLock)) {
        if (modReset && this.tool === "partial") {
          this.syncPartialHover?.();
          this.requestDraw();
        }
        this.updateCursorImmediate?.();
      }
    }
    /** Active tool half-extents {rx, ry} in CSS pixels on the target canvas (exact for Stamp, Timbre, Harmonic, and Brushes) */
    toolExtentPx(rect) {
      const base = Math.max(12, this.size || 16);
      if (!rect || !(rect.width > 0 && rect.height > 0) || !this.ed.doc)
        return { rx: base, ry: base };
      const stereo = this.ed.doc.channels.length === 2,
        laneH = stereo ? rect.height / 2 : rect.height;
      if (this.tool === "stamp" && this.stamp && this.stampPhase !== "selecting") {
        const gRef = this.geometry(rect.left + rect.width / 2, rect.top + laneH / 2, 0, rect),
          pl = this.stampPlace(gRef, false);
        return {
          rx: Math.max(12, (pl.ex * P().HOP) / Math.max(1e-9, gRef.framesPerPx)),
          ry: Math.max(12, (pl.ey * pl.uRow) / Math.max(1e-9, gRef.uPerPx))
        };
      }
      if (this.tool === "timbre") {
        const src = this.timbreSource(),
          f = this.fv(),
          uPerPx = Math.max(1e-9, (f.hi - f.lo) / Math.max(1, laneH));
        const uSpan = src ? Math.max(src.refY, src.prof.length - 1 - src.refY) * src.uRow : 0;
        return { rx: base, ry: Math.max(base, uSpan / uPerPx) };
      }
      if (this.tool === "harmonic") return { rx: base, ry: Math.max(base, laneH * 0.55) };
      return { rx: base, ry: base };
    }
    /** True when the active tool paints/stamps footprints and supports symmetric boundary overhang editing (excludes capture/selection tools) */
    canOverhangPaint() {
      if (!this.painting()) return false;
      if (this.tool === "partial" || this.tool === "donorExtract") return false;
      if (this.tool === "stamp" && (this.stampPhase === "selecting" || !this.stamp)) return false;
      if (this.tool === "timbre" && (this.stampPhase === "selecting" || !this.timbreSource()))
        return false;
      return true;
    }
    /** True when (clientX, clientY) is within the overhang zone where the active tool still visually & audibly overlaps the locked lane
     — 100% symmetric across L top edge, center horizon, R bottom edge, Mono top/bottom edges, and left/right edges. */
    isInLaneOverhang(clientX, clientY, rect) {
      if (!rect || !(rect.width > 0 && rect.height > 0) || !this.ed.doc) return false;
      const { rx, ry } = this.toolExtentPx(rect);
      if (clientX < rect.left - rx || clientX > rect.right + rx) return false;
      const stereo = this.ed.doc.channels.length === 2,
        laneH = stereo ? rect.height / 2 : rect.height;
      if (this.laneLock != null) {
        const lane = stereo ? clamp(this.laneLock, 0, 1) : 0,
          laneTop = rect.top + lane * laneH,
          laneBot = laneTop + laneH;
        return clientY >= laneTop - ry && clientY <= laneBot + ry;
      }
      return clientY >= rect.top - ry && clientY <= rect.bottom + ry;
    }
    /** Hold Space over a spectrum (Stereo L/R or Mono) with any paint/stamp tool to lock the active channel lane and allow
     peeking-crescent / partial-stamp editing symmetrically across ALL boundaries (top of L, horizon, bottom of R, Mono top/bottom, left/right).
     Space NEVER triggers playback — Enter handles Play / Loop. */
    handleSpaceDown(/** @type {Xen.KeyInput} */ e) {
      if (this._spaceHeld) {
        e.preventDefault();
        return true;
      }
      if (
        !this.spectral() ||
        !this.ed.overlay ||
        !this.painting() ||
        !this.ed.doc?.channels?.length
      )
        return false;
      e.preventDefault();
      if (e.repeat) return true;
      const stereo = this.ed.doc.channels.length === 2;
      let /** @type {number | null} */ lane = null,
        inOverhangOutside = false;
      const geo = this.cachedGeo(),
        r = geo?.rect;
      if (this.stroke) {
        lane = this.stroke.lane;
      } else if (this.hover) {
        lane = stereo ? this.geometry(this.hover.x, this.hover.y, null, r).lane : 0;
        if (r && r.width > 0 && r.height > 0)
          inOverhangOutside =
            this.hover.x < r.left ||
            this.hover.x > r.right ||
            this.hover.y < r.top ||
            this.hover.y > r.bottom;
      } else if (this._lastPtr && r && r.width > 0 && r.height > 0) {
        if (this.isInLaneOverhang(this._lastPtr.x, this._lastPtr.y, r)) {
          this.hover = { ...this._lastPtr };
          lane = stereo && this._lastPtr.y - r.top >= r.height / 2 ? 1 : 0;
          inOverhangOutside =
            this._lastPtr.x < r.left ||
            this._lastPtr.x > r.right ||
            this._lastPtr.y < r.top ||
            this._lastPtr.y > r.bottom;
        }
      }
      this._spaceHeld = true;
      this.laneLock = lane;
      this._spaceDownAt = performance.now();
      this._spaceUsed = true;
      if (this.ed.options.detailCanvas?.dataset?.xweWorkspaceEdge === "true")
        this.ed.options.detailCanvas.dataset.xweWorkspaceEdge = "false";
      this.setSpaceOverhangCursor(inOverhangOutside);
      this.syncMorphStarCursor();
      this.updateCursorImmediate(geo);
      return true;
    }
    bindScratchCanvas(/** @type {HTMLCanvasElement | null} */ canvas) {
      if (this._boundScratchCanvas === canvas) return;
      if (this._boundScratchCanvas) {
        const old = this._boundScratchCanvas;
        old.removeEventListener("pointermove", this.onHover);
        old.removeEventListener("pointerleave", this.onLeave);
        old.removeEventListener("wheel", this.onWheel);
      }
      this._boundScratchCanvas = canvas || null;
      if (canvas) {
        canvas.addEventListener("pointermove", this.onHover);
        canvas.addEventListener("pointerleave", this.onLeave);
        canvas.addEventListener("wheel", this.onWheel, { passive: false });
      }
    }
    listenKeys(/** @type {boolean} */ on) {
      on = !!on;
      if (this.keysOn === on) return;
      this.keysOn = on;
      const m = on ? "addEventListener" : "removeEventListener";
      root[m]?.("keyup", /** @type {any} */ (this.onKeyUp), true);
      root[m]?.("keydown", /** @type {any} */ (this.onKeyDown), true);
      root[m]?.("blur", this.onWindowBlur);
      if (typeof document !== "undefined")
        document[m]?.("visibilitychange", this.onVisibilityChange);
      root[m]?.("pointermove", /** @type {any} */ (this.onWinPtrMove), true);
      root[m]?.("pointerdown", /** @type {any} */ (this.onWinPtrDown), true);
      if (!on) {
        this.resetInteractionState({ finishStroke: true, clearHover: true });
        this.loupeStop();
      }
    }
    /* ---------- state ---------- */
    isScratch() {
      return this.ed.activeWorkspace === "scratch" && !!this.ed.scratchCanvas;
    }
    targetCanvas() {
      return this.isScratch() ? this.ed.scratchCanvas : this.ed.options.detailCanvas;
    }
    activeViewport() {
      const doc = this.ed.doc;
      if (!doc) return { start: 0, end: 1 };
      return this.isScratch()
        ? { start: 0, end: Math.max(1, doc.frames) }
        : doc.viewport || { start: 0, end: Math.max(1, doc.frames) };
    }
    notifySurfaceRedraw() {
      this.ed.options.onViewChange?.();
      if (this.isScratch()) this.ed.drawScratchpad?.();
    }
    /** Saves per-workspace open spectral session when switching Project ⇄ Scratchpad so neither workspace loses edits. */
    saveWorkspaceState() {
      this.resetInteractionState({ finishStroke: true, clearHover: true });
      if (this._layerOpacityTimer) {
        root.clearTimeout(this._layerOpacityTimer);
        this._layerOpacityTimer = 0;
      }
      /* STAMP-PAD-01: edits still waiting on a debounce timer (partial sliders / drag, FX or donor parameters) were simply dropped here, so
     after switching back the picture and sound went back to the state before them. Commit them into the session first. */
      const s0 = this.session;
      if (s0 && (this._pSliderTimer || this._pDragCommitTimer)) {
        if (this._pSliderTimer) {
          root.clearTimeout(this._pSliderTimer);
          this._pSliderTimer = 0;
        }
        if (this._pDragCommitTimer) {
          root.clearTimeout(this._pDragCommitTimer);
          this._pDragCommitTimer = 0;
        }
        if (this.pSel.size) this.rewritePartials();
      }
      if (this._autoSaveTimer) {
        root.clearTimeout(this._autoSaveTimer);
        this._autoSaveTimer = 0;
        void this.flushAutoSaveDraft?.();
      }
      if (s0 && (this.fxTimer || this.donorTimer)) {
        s0.paramRev = (s0.paramRev || 0) + 1;
        this.warp = null;
        s0.renderCache?.clear();
        s0.matGraph?.cache?.clear();
        s0.version++;
      }
      if (this.renderTimer) {
        root.clearTimeout(this.renderTimer);
        this.renderTimer = 0;
      }
      if (this.fxTimer) {
        root.clearTimeout(this.fxTimer);
        this.fxTimer = 0;
      }
      if (this.donorTimer) {
        root.clearTimeout(this.donorTimer);
        this.donorTimer = 0;
      }
      if (this._pSliderTimer) {
        root.clearTimeout(this._pSliderTimer);
        this._pSliderTimer = 0;
      }
      if (this._pDragCommitTimer) {
        root.clearTimeout(this._pDragCommitTimer);
        this._pDragCommitTimer = 0;
      }
      if (this._progDrawTimer) {
        root.clearTimeout(this._progDrawTimer);
        this._progDrawTimer = 0;
      }
      if (this.pending) {
        this.pending.resolve(false);
        this.pending = null;
      }
      this.cancelQueuedRenders();
      this.loupeStop(0.01);
      this.hover = null;
      this._pHover = null;
      this._partialDragging = false;
      this.capture = null;
      this.extractLasso = null;
      /* STAMP-PAD-01: the parked workspace keeps showing (and, for a Stamp motif, feeding the stamp) its LAST RENDERED preview. A render still
     in flight is cancelled above, so finish it now: from the Undo/Redo cache, else on the main thread (short windows only). */
      if (
        s0 &&
        this.session === s0 &&
        this.dirty &&
        !this.bypassPreview &&
        (s0.renderedVersion !== s0.version || !s0.work)
      ) {
        if (!this.restoreCachedRender()) this.renderParkedSync(s0);
      }
      const snap = {
        session: this.session,
        undoStack: this.undoStack,
        redoStack: this.redoStack,
        bypassPreview: this.bypassPreview,
        pSel: this.pSel,
        pEdit: this.pEdit,
        pLane: this.pLane,
        pLevel: this.pLevel,
        pCents: this.pCents,
        pSnap: this.pSnap,
        pDonor: this.pDonor
      };
      this.session = null;
      this.undoStack = [];
      this.redoStack = [];
      this.bypassPreview = false;
      this.warp = null;
      this.warpImg = null;
      this.warpPx = null;
      this._tracksCache = null;
      this._ovGeo = null;
      this.pSel = new Set();
      this.pEdit = null;
      this.pLevel = 0;
      this.pCents = 0;
      this.pSnap = 0;
      this.pDonor = 0;
      this.clearOverlay();
      return snap;
    }
    /** renders the open strokes of s synchronously (main thread) into its preview — used when a workspace is parked mid-render.
     Donor strokes and FX strokes whose processed window is not ready yet stay with the last finished render. */
    renderParkedSync(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ s) {
      const core = P();
      if (!core || !s) return false;
      const comp = this.compositeFields(s);
      const names = Object.keys(comp);
      if (names.some((n) => n.startsWith("dn:"))) return false;
      if (
        names.some((n) => n.startsWith("fx:") && s.wetKey?.[n.slice(3)] !== this.fxKey(n.slice(3)))
      )
        return false;
      if (s.b - s.a > PARK_SYNC_SEC * s.sr) return false;
      try {
        const an = s.analysis || core.analyze(s.excerpt, s.sr, s.a, s.b),
          wets = {};
        for (const [t, wa] of Object.entries(s.wetAssets || {}))
          if (wa && comp["fx:" + t])
            wets[t] =
              an.wets?.[t] ||
              core.analyze(
                { start: Math.round(wa.__specOffset || 0), channels: chansOf(wa).slice(0, s.C) },
                s.sr,
                s.a,
                s.b
              );
        const defs = core.FIELD_DEFAULTS,
          fields = {};
        const neutral = (/** @type {Float32Array[]} */ arr, /** @type {number} */ d) =>
          arr.every((f) => {
            for (let i = 0; i < f.length; i++) if (f[i] !== d) return false;
            return true;
          });
        for (const [name, arr] of Object.entries(comp)) {
          if (name !== "gain" && name !== "dy" && name !== "dx" && neutral(arr, defs[name] || 0))
            continue;
          fields[name] = arr.map((f) => f.slice());
        }
        const out = core.render(an, fields, {
          ipdLock: s.C === 2,
          engine: this.engine,
          stn: this.morphStn,
          formantLock: this.morphFormant,
          crossMode: this.morphCrossMode === "fuse" ? "fuse" : "penetrate",
          highBand: this.engine !== "painterly",
          wets,
          donors: {}
        });
        if (!out?.channels?.length) return false;
        this.commitRender(s, out.channels, this.stackSig(), s.version);
        return true;
      } catch (error) {
        console.warn("[Spectral Paint] parked render failed:", error);
        return false;
      }
    }
    restoreWorkspaceState(snap) {
      this.warp = null;
      this.warpImg = null;
      this.warpPx = null;
      this._tracksCache = null;
      this._ovGeo = null;
      if (snap && snap.session && sameAudioDoc(snap.session.doc, this.ed.doc)) {
        this.session = snap.session;
        /** @type {PaintSession} */ (this.session).doc = this.ed.doc;
        this.undoStack = snap.undoStack || [];
        this.redoStack = snap.redoStack || [];
        this.bypassPreview = !!snap.bypassPreview;
        this.pSel = snap.pSel instanceof Set ? snap.pSel : new Set();
        this.pEdit = snap.pEdit || null;
        this.pLane = snap.pLane || 0;
        this.pLevel = snap.pLevel || 0;
        this.pCents = snap.pCents || 0;
        this.pSnap = snap.pSnap || 0;
        this.pDonor = snap.pDonor || 0;
        this.ensureSessionLayers(this.session);
        this.refreshLayersDirtyFlag(this.session);
        this.initRunner(/** @type {import('../ts/wave/spectralPaint').PaintSession} */ (this.session));
        if (this.dirty && this.needsRender()) this.scheduleRender(0);
      } else {
        this.session = null;
        this.undoStack = [];
        this.redoStack = [];
        this.bypassPreview = false;
        this._layersHaveContent = false;
        this.pSel = new Set();
        this.pEdit = null;
        this.pLevel = 0;
        this.pCents = 0;
        this.pSnap = 0;
        this.pDonor = 0;
      }
      this.clearOverlay();
      this.sync();
      this.requestDraw();
    }
    spectral() {
      return root.__XenWaveUIW01?.viewMode?.() === "spectral";
    }
    painting() {
      return (
        this.tool !== "select" &&
        this.tool !== "livegrid" &&
        this.tool !== "structure" &&
        this.spectral() &&
        !!this.ed.overlay &&
        !!this.ed.doc
      );
    }
    hasActiveUndoStroke() {
      for (let i = this.undoStack.length - 1; i >= 0; i--) {
        const e = this.undoStack[i];
        if (e?.cleared) return false;
        if (e?.kind === "layerOp") continue;
        return true;
      }
      return false;
    }
    get dirty() {
      return !!this.session && (this.hasActiveUndoStroke() || !!this._layersHaveContent);
    }
    activeStrokeCount() {
      let n = 0;
      for (let i = this.undoStack.length - 1; i >= 0; i--) {
        const e = this.undoStack[i];
        if (e?.cleared) break;
        if (e?.kind === "layerOp") continue;
        n++;
      }
      if (n === 0 && this._layersHaveContent && this.session?.layers?.length) {
        let sum = 0;
        for (const l of this.session.layers) sum += l?.strokeCount || 0;
        return Math.max(1, sum);
      }
      return n;
    }
    canUndo() {
      return this.undoStack.length > 0;
    }
    hasPreview() {
      return !!this.session?.preview && !!this.session?.work && this.dirty && !this.bypassPreview;
    }
    previewRevision() {
      return this.session?.workRev || 0;
    }
    undoBytes() {
      let b = 0;
      for (const e of this.undoStack) b += e?.bytes || 0;
      return b;
    }
    needsRender() {
      const s = this.session;
      if (!s || !this.dirty || this.bypassPreview) return false;
      return !!(
        this.renderTimer ||
        this.fxTimer ||
        this.donorTimer ||
        this._layerOpacityTimer ||
        this._pSliderTimer ||
        this._pDragCommitTimer ||
        this.pending ||
        this.renderQueued ||
        !s.rendered ||
        s.renderedVersion !== s.version ||
        !s.work ||
        !s.asset
      );
    }
    /** Guarantees that the audible preview PCM matches the currently visible live spectral edits before Play / Loop / Preview FX / Apply starts. */
    async ensureRendered() {
      if (this.stroke) this.finishActiveStroke();
      const s = this.session;
      if (!s || !this.dirty || this.bypassPreview) return true;
      if (this._layerOpacityTimer) {
        root.clearTimeout(this._layerOpacityTimer);
        this._layerOpacityTimer = 0;
      }
      if (this._pSliderTimer || this._pDragCommitTimer) {
        if (this._pSliderTimer) {
          root.clearTimeout(this._pSliderTimer);
          this._pSliderTimer = 0;
        }
        if (this._pDragCommitTimer) {
          root.clearTimeout(this._pDragCommitTimer);
          this._pDragCommitTimer = 0;
        }
        if (this.pSel.size) this.rewritePartials();
      }
      let paramDirty = false;
      if (this.fxTimer) {
        root.clearTimeout(this.fxTimer);
        this.fxTimer = 0;
        paramDirty = true;
      }
      if (this.donorTimer) {
        root.clearTimeout(this.donorTimer);
        this.donorTimer = 0;
        paramDirty = true;
      }
      if (paramDirty) {
        s.paramRev = (s.paramRev || 0) + 1;
        this.warp = null;
        s.renderCache?.clear();
        s.matGraph?.cache?.clear();
        s.version++;
      }
      if (this.renderTimer) {
        root.clearTimeout(this.renderTimer);
        this.renderTimer = 0;
      }
      for (let tries = 0; tries < 6; tries++) {
        if (this.session !== s || !this.dirty || this.bypassPreview) return true;
        if (!this.needsRender()) return true;
        if (this.restoreCachedRender()) return true;
        const ok = await this.renderNow();
        if (this.session !== s) return false;
        if (!this.needsRender()) return true;
        if (this.renderTimer) {
          root.clearTimeout(this.renderTimer);
          this.renderTimer = 0;
          continue;
        }
        if (!ok && !this.pending && !this.renderQueued) {
          if (tries >= 2) return false;
        }
      }
      return !this.needsRender();
    }
    /** Notifies active playback (Wave Editor Play or Forge Loop) so running audio smoothly catches up to new spectral renders or A/B toggles. */
    notifyAudioChanged() {
      const s = this.session,
        ed = this.ed;
      if (typeof ed?.refreshPlayingSpectralPreview === "function") {
        try {
          ed.refreshPlayingSpectralPreview();
        } catch {}
      }
      const baseAsset = s?.baseAsset || ed?.committedAsset || ed?.source?.sourceAsset || null;
      if (
        baseAsset &&
        typeof root.dispatchEvent === "function" &&
        typeof CustomEvent === "function"
      ) {
        try {
          root.dispatchEvent(
            new CustomEvent("xensonar:spectral-preview-updated", {
              detail: { baseAsset, asset: this.displayAsset(baseAsset) }
            })
          );
        } catch {}
      }
    }
    /** Smart stereo painting channels:
     - L+R ('all'): synchronous painting on BOTH stereo channels [0, 1].
     - Single-channel ('L' or 'R'): paints on whichever channel lane the pointer gesture actually happens in (never a dead stroke into the wrong lane!). */
    paintChans(/** @type {number} */ lane) {
      const C = this.session?.C ?? this.ed.doc?.channels?.length ?? 1;
      if (C < 2 || this.ed.channel === "all") return [...Array(Math.max(1, C)).keys()];
      const ch = lane != null ? clamp(lane, 0, C - 1) : this.ed.channel === "R" ? 1 : 0;
      return [ch];
    }
    toggleBypass(force) {
      if (!this.dirty && force !== false) return false;
      const next = force == null ? !this.bypassPreview : !!force;
      if (next === this.bypassPreview) return next;
      this.bypassPreview = next;
      this.notifySurfaceRedraw();
      this.ed.setStatus(
        next
          ? "A/B Compare: hearing Original audio (open spectral strokes bypassed · click A/B or press \\ to return)."
          : "A/B Compare: hearing open Spectral edits."
      );
      this.sync();
      this.requestDraw();
      this.notifyAudioChanged();
      return next;
    }
    /** The shown band.
     * @returns {import('../ts/wave/editorAndPaint').FrequencyView} */
    fv() {
      return this.isScratch() ? { lo: 0, hi: 1 } : this.ed.freqView || { lo: 0, hi: 1 };
    }
    /** @param {string} tool */ setTool(tool) {
      if (!TOOLS.some((t) => t[0] === tool)) return;
      this.resetInteractionState({ finishStroke: true, clearHover: false });
      this.tool = tool;
      this._ovGeo = null;
      if (tool !== "select" && tool !== "structure" && !this.spectral())
        this.ed.setViewMode("spectral");
      if (tool === "stamp" || tool === "timbre") this.loadStamps();
      if (tool === "stamp") this.syncStampFromPad();
      if (tool === "fx" || tool === "gradient") this.fillFxSelect(true);
      if (tool === "donor" || tool === "donorExtract" || tool === "gradient") this.loadDonorLib();
      if (tool === "livegrid") this.refreshGridStatus?.();
      if (tool === "structure") this.ed.syncStructureRibbon?.(true);
      if (tool === "donorExtract") {
        this.capture = null;
        this.extractLasso = null;
      }
      if (tool === "donor") {
        const hasChain = this.hasActiveOfflineChain();
        if (hasChain && !this._donorHadChain && this.donorUseChain === false)
          this.donorUseChain = null;
        this._donorHadChain = hasChain;
      }
      this.ed.setStatus(
        tool === "select"
          ? "Select / Mask: the purple mask and Golden Move work as usual; spectral edits stay until Apply or Clear."
          : tool === "livegrid"
            ? "Live Room Grid: select any chord or song section with the purple mask (or Taktometer), choose preset & options below the wave, then Preview or Apply."
            : tool === "donorExtract"
              ? "Extract Timbre: draw a freehand lasso (or Box) around any spectral detail — or click From Mask — to isolate clean timbre audio for the Donor Brush, Donor Library, or Forge Carrier."
              : TOOLS.find((t) => t[0] === tool)[2] +
                ". Paint anywhere; the sound is computed in a window of up to " +
                MAX_SEC +
                " s around the brush. Alt + wheel zooms the frequency axis."
      );
      this.sync();
      this.requestDraw();
      if (tool === "fx") this.prewarmFx();
      if (tool === "partial") this.ensurePartialsReady();
      if (tool === "donor" && this.session && this.worker) {
        this.requestSkeleton(this.session);
        if (this.donorSlot && !this.donorChainSig())
          this.sendDonorSlot(this.session, this.donorSlot);
      }
    }
    /* ---------- UI: tools (+ vertical zoom) in the Loop Mask header, parameters between Taktometer and editor ---------- */
