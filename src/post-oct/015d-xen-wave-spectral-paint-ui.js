/* WAVE-SPECTRAL-PAINT-UI (Gemini-Variante):
   Spektral-Mal-, Morph- & Stempel-Oberfläche + Blob-Web-Worker-Session für den Wave Editor.
   Zone: KALT (läuft nur im geöffneten Wave Editor, 0 Einfluss auf Live-Audio-Worklets).

   Layout (exakt wie gewünscht):
   - Horizontale Forge-Werkzeugleiste in der Loop-Mask-Kopfzeile (rechts neben ⓘ)
   - Transparente 60-fps Overlay-Canvas über der Loop-Mask-Wellenform (kein Host-Rerender beim Malen)
   - Einklappbare Parameter- & Resynthese-Leiste direkt unterhalb des Taktometers (vor Play/Loop/Wave Editor)
   - Drei wählbare Resynthese-Engines (Phase-Warp | S+T+N | Painterly)
   - Einheitliche Undo-Kette (Strich-Undo → Dokument-Undo), native Play/Loop/A/B-Kopplung,
     und atomares Apply mit smartSpliceSeam-Randglättung (≤ 20 s Sitzungsbudget). */
(function(root){
'use strict';
if (root.__XenSpectralPaintUI) return;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const Core = () => root.__XenSpectralPaintCore;

function el(tag, attrs, ...children){
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === 'class') node.className = v;
      else if (k === 'style' && typeof v === 'string') node.style.cssText = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, String(v));
    }
  }
  for (const ch of children) {
    if (ch == null) continue;
    node.append(typeof ch === 'string' ? document.createTextNode(ch) : ch);
  }
  return node;
}

/* ---------- Tool Definitions & Crisp Inline SVG Icons ---------- */
const TOOL_DEFS = [
  { id: 'select', label: 'Mask / Select (V)', short: 'Select',
    svg: '<path d="M5 3l12 8-5.5 1.4L9 18 5 3z" fill="currentColor" stroke="none"/>' },
  { id: 'brush', label: 'Brush · Draw & boost spectrum (Alt = attenuate)', short: 'Brush',
    svg: '<path d="M16.5 3.5l4 4L9 19l-5 1 1-5L16.5 3.5z"/><path d="M13.5 6.5l4 4"/>' },
  { id: 'morph', label: 'Morph / Warp · Push, Expand, Pinch, Shear, Relax', short: 'Morph',
    svg: '<path d="M3 12c3-5 6 5 9 0s6 5 9 0"/><path d="M12 4v3m0 10v3M9.5 6.5L12 4l2.5 2.5M9.5 17.5L12 20l2.5-2.5"/>' },
  { id: 'spray', label: 'Spray · Spectral granular mist (Alt = thin out)', short: 'Spray',
    svg: '<circle cx="6" cy="12" r="1.4" fill="currentColor"/><circle cx="10.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="11" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="6" r="1.1" fill="currentColor"/><circle cx="15" cy="12" r="1.6" fill="currentColor"/><circle cx="16" cy="17.5" r="1.1" fill="currentColor"/><circle cx="19.5" cy="9.5" r="1" fill="currentColor"/><circle cx="19.5" cy="14.5" r="1" fill="currentColor"/>' },
  { id: 'stamp', label: 'Stamp · Forge Atlas & Wave Capture (rotate, scale, flip)', short: 'Stamp',
    svg: '<path d="M9 4h6v3.5c0 1.4-1 2.5-1.5 3.5H10.5C10 10 9 8.9 9 7.5V4z"/><rect x="4" y="13" width="16" height="4" rx="1"/><path d="M5 19.5h14"/>' },
  { id: 'blurSharpen', label: 'Blur / Sharpen · Smooth spectrum (Alt = sharpen)', short: 'Blur',
    svg: '<path d="M12 3.5C12 3.5 6 10.5 6 14.5a6 6 0 0 0 12 0C18 10.5 12 3.5 12 3.5z"/><path d="M9.5 15a2.5 2.5 0 0 0 2.5 2.5" opacity=".7"/>' },
  { id: 'harmonicBrush', label: 'Harmonic Brush · Paint overtone series', short: 'Harmonic',
    svg: '<path d="M4 17.5h16M4 13.5h16M4 10h16M4 7h16" stroke-width="1.6"/><circle cx="8" cy="17.5" r="1.8" fill="currentColor"/>' },
  { id: 'noiseBrush', label: 'Noise Brush · Air & broadband texture', short: 'Noise',
    svg: '<path d="M3 12l2-4 2 7 2-9 2 10 2-8 2 6 2-5 2 3 2-1"/>' },
  { id: 'formant', label: 'Formant · Vocal resonance sculpting', short: 'Formant',
    svg: '<path d="M3 18c2 0 3-11 4.5-11S9.5 16 11 16s2-8 3.5-8 2.5 7 3.5 7 1.5-4 3-4"/>' },
  { id: 'dodgeBurn', label: 'Dodge / Burn · Brighten harmonics (Alt = darken)', short: 'Dodge',
    svg: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5a7.5 7.5 0 0 1 0 15z" fill="currentColor" stroke="none"/>' },
  { id: 'delaySmear', label: 'Delay Smear · Spectral time echoes', short: 'Smear',
    svg: '<rect x="3.5" y="7" width="4" height="10" rx="1" fill="currentColor"/><rect x="10" y="8" width="3.5" height="8" rx="1" opacity=".7" fill="currentColor"/><rect x="16" y="9" width="3" height="6" rx="1" opacity=".4" fill="currentColor"/>' },
  { id: 'threshold', label: 'Threshold Gate · Local quiet noise cut (Alt = restore)', short: 'Gate',
    svg: '<path d="M3 13h18" stroke-dasharray="2.5 2"/><path d="M4 17l3-9 3 6 3-10 3 9 4-4"/>' },
  { id: 'line', label: 'Line / Glissando · Straight tonal chirp line', short: 'Line',
    svg: '<path d="M4.5 18.5L19.5 5.5"/><circle cx="4.5" cy="18.5" r="1.7" fill="currentColor"/><circle cx="19.5" cy="5.5" r="1.7" fill="currentColor"/>' },
  { id: 'eraser', label: 'Eraser · Attenuate band or Restore original (Alt)', short: 'Eraser',
    svg: '<path d="M14.5 4.5l5 5-8.5 8.5H6l-2.5-2.5 11-11z"/><path d="M10.5 8.5l5 5M11 18h9"/>' }
];

const RESYNTH_MODES = [
  { id: 'phase-warp', label: 'Phase-Warp', title: 'Phase-locked instantaneous frequency warping + peak-locking + exact dry passthrough & stereo IPD' },
  { id: 'stn', label: 'S+T+N', title: 'Median-HPSS Harmonic / Percussive / Residual separation: keeps drum & pluck transients crisp while warping tonal layers' },
  { id: 'painterly', label: 'Painterly', title: 'Localized Fast Griffin-Lim (FGLA) with pinned halo frames: lush, velvety Forge-like amplitude resynthesis' }
];

const MORPH_MODES = [
  { id: 'push', label: 'Push', title: 'Drag frequency & time freely in 2D' },
  { id: 'expand', label: 'Expand', title: 'Push upper frequencies up and lower frequencies down simultaneously' },
  { id: 'pinch', label: 'Pinch', title: 'Pull frequencies inward toward cursor' },
  { id: 'shear', label: 'Shear', title: 'Swirl / shear time and frequency together' },
  { id: 'relax', label: 'Relax', title: 'Smoothly undo local morph distortion back to zero' }
];

function grainWord(g){
  return g < 0.2 ? 'Noisy' : g < 0.4 ? 'Gritty' : g < 0.6 ? 'Neutral' : g < 0.8 ? 'Smooth' : 'Tonal';
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function hzToNoteLabel(hz){
  if (!Number.isFinite(hz) || hz <= 10) return '';
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const name = NOTE_NAMES[((midi % 12) + 12) % 12] + (Math.floor(midi / 12) - 1);
  const hzStr = hz >= 1000 ? (hz / 1000).toFixed(2) + ' kHz' : Math.round(hz) + ' Hz';
  return `${name} · ${hzStr}`;
}

/* ---------- Blob Web Worker Launcher (100% Offline-Safe) ---------- */
function createSpectralWorker(){
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined' || !root.__XenSpectralPaintCoreFactory) return null;
  const workerScript = `
    (${root.__XenSpectralPaintCoreFactory.toString()})(self);
    const Core = self.__XenSpectralPaintCore;
    let analysis = null;
    let sessionId = 0;

    self.onmessage = function(ev){
      const msg = ev.data || {};
      try {
        if (msg.type === 'init') {
          sessionId = msg.sessionId;
          const channels = msg.channels.map(ab => new Float32Array(ab));
          analysis = Core.analyzeStereo(channels, msg.sampleRate);
          self.postMessage({
            type: 'ready',
            sessionId,
            activeCols: analysis.activeCols,
            numFrames: analysis.numFrames,
            sampleRate: analysis.sampleRate,
            maxHz: analysis.logMap.maxHz
          });
          return;
        }
        if (msg.type === 'render') {
          if (!analysis || msg.sessionId !== sessionId) return;
          const t0 = performance.now();
          const unpack = g => g ? {
            dx: new Float32Array(g.dx),
            dy: new Float32Array(g.dy),
            gain: new Float32Array(g.gain),
            blur: new Float32Array(g.blur),
            addMag: new Float32Array(g.addMag),
            addGrain: new Float32Array(g.addGrain),
            addSlope: new Float32Array(g.addSlope)
          } : null;
          const grid = {
            cols: msg.cols,
            rows: msg.rows,
            stereo: msg.stereo,
            L: unpack(msg.gridL),
            R: unpack(msg.gridR),
            hasEdits: msg.hasEdits
          };
          const out = Core.synthesize(analysis, grid, {
            mode: msg.mode,
            channelMode: msg.channelMode,
            transientProtect: msg.transientProtect,
            fglaIterations: msg.fglaIterations,
            dirtyStart: msg.dirtyStart,
            dirtyEnd: msg.dirtyEnd
          });
          const elapsedMs = performance.now() - t0;
          const transfers = out.map(c => c.buffer);
          self.postMessage({
            type: 'rendered',
            sessionId,
            jobId: msg.jobId,
            channels: transfers,
            elapsedMs
          }, transfers);
          return;
        }
        if (msg.type === 'capture') {
          if (!analysis || msg.sessionId !== sessionId) return;
          const patch = Core.capturePatchFromAnalysis(analysis, msg.c0, msg.c1, msg.r0, msg.r1, msg.channelMode);
          self.postMessage({
            type: 'captured',
            sessionId,
            captureId: msg.captureId,
            patch: {
              id: patch.id,
              label: patch.label,
              width: patch.width,
              height: patch.height,
              nativeCols: patch.nativeCols,
              nativeRows: patch.nativeRows,
              data: patch.data.buffer,
              grainData: patch.grainData.buffer
            }
          }, [patch.data.buffer, patch.grainData.buffer]);
          return;
        }
      } catch (err) {
        self.postMessage({ type: 'error', sessionId: msg.sessionId, jobId: msg.jobId, message: String(err?.message || err) });
      }
    };
  `;
  try {
    const blob = new Blob([workerScript], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    return worker;
  } catch (err) {
    console.warn('[SpectralPaint] Worker fallback to main thread:', err);
    return null;
  }
}

/* ---------- Forge 2026 Stamp Atlas & Library Discovery ---------- */
let forgeAtlasCache = null;
let forgeAtlasPromise = null;
const forgeAtlasListeners = new Set();

function trimStampTight(st){
  if (!st || !st.data || !st.width || !st.height) return st;
  const W = st.width, H = st.height, d = st.data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if ((d[y * W + x] || 0) > 0.03) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < x0 || y1 < y0) return st;
  const padX = Math.max(1, Math.round((x1 - x0 + 1) * 0.04));
  const padY = Math.max(1, Math.round((y1 - y0 + 1) * 0.04));
  const cx0 = Math.max(0, x0 - padX), cy0 = Math.max(0, y0 - padY);
  const cx1 = Math.min(W, x1 + 1 + padX), cy1 = Math.min(H, y1 + 1 + padY);
  const nw = cx1 - cx0, nh = cy1 - cy0;
  if (nw === W && nh === H) return st;
  const outD = new Float32Array(nw * nh);
  const outG = st.grainData ? new Float32Array(nw * nh) : null;
  for (let y = 0; y < nh; y++) {
    const srcOff = (cy0 + y) * W + cx0;
    outD.set(d.subarray(srcOff, srcOff + nw), y * nw);
    if (outG && st.grainData) outG.set(st.grainData.subarray(srcOff, srcOff + nw), y * nw);
  }
  return { width: nw, height: nh, data: outD, grainData: outG };
}

function getForgeWbPresets(){
  try {
    // eslint-disable-next-line no-undef
    if (typeof Wb !== 'undefined' && Array.isArray(Wb)) return Wb;
  } catch {}
  return Array.isArray(root.Wb) ? root.Wb : [];
}

function getForgeAtlasHandle(){
  try {
    // eslint-disable-next-line no-undef
    if (typeof __XenStampAtlas2026 !== 'undefined' && __XenStampAtlas2026) return __XenStampAtlas2026;
  } catch {}
  return root.__XenStampAtlas2026 || null;
}

function ensureForgeAtlasLoaded(onLoaded){
  if (forgeAtlasCache) return;
  if (onLoaded) forgeAtlasListeners.add(onLoaded);
  if (forgeAtlasPromise) return;
  const atlas = getForgeAtlasHandle();
  if (!atlas || typeof atlas.loadVariants !== 'function') return;
  const wb = getForgeWbPresets();
  forgeAtlasPromise = Promise.resolve(atlas.loadVariants(wb)).then(variants => {
    const parsed = [];
    for (const p of Array.isArray(variants) ? variants : []) {
      const raw = p?.stamp;
      if (raw && raw.data && raw.width && raw.height) {
        const trimmed = trimStampTight(raw);
        parsed.push({
          id: 'atlas:' + (p.id || p.name || parsed.length),
          label: p.name || p.label || p.id || 'Atlas Figure',
          width: trimmed.width,
          height: trimmed.height,
          data: trimmed.data,
          grainData: trimmed.grainData || null,
          source: 'atlas'
        });
      }
    }
    forgeAtlasCache = parsed;
    for (const fn of forgeAtlasListeners) {
      try { fn(); } catch {}
    }
    forgeAtlasListeners.clear();
  }).catch(() => {
    forgeAtlasPromise = null;
  });
}

let cachedWbStamps = null;
function getTrimmedWbStamps(){
  if (cachedWbStamps) return cachedWbStamps;
  const wb = getForgeWbPresets();
  if (!wb.length) return [];
  const out = [];
  for (const p of wb) {
    const raw = p?.stamp;
    if (raw && raw.data && raw.width && raw.height) {
      const trimmed = trimStampTight(raw);
      out.push({
        id: 'forge:' + (p.id || p.name || out.length),
        label: p.name || p.id || 'Forge Stamp',
        width: trimmed.width,
        height: trimmed.height,
        data: trimmed.data,
        grainData: trimmed.grainData || null,
        source: 'forge'
      });
    }
  }
  if (out.length) cachedWbStamps = out;
  return out;
}

function collectAvailableStamps(capturedStamps){
  const list = [];
  for (const cap of capturedStamps || []) {
    list.push({ ...cap, source: 'captured' });
  }
  if (Array.isArray(forgeAtlasCache) && forgeAtlasCache.length) {
    for (const st of forgeAtlasCache) list.push(st);
  }
  const builtins = Core()?.createBuiltinStamps?.() || [];
  for (const s of builtins) list.push({ ...s, source: 'builtin' });
  const wbStamps = getTrimmedWbStamps();
  for (const s of wbStamps) list.push(s);
  return list;
}

/* ---------- Spectral Paint Controller (1 per Wave Editor instance) ---------- */
const controllers = new WeakMap();

class SpectralPaintController {
  constructor(editor){
    this.editor = editor;
    this.activeTool = 'select';
    this.resynthMode = 'phase-warp';
    this.morphSubMode = 'push';
    this.eraserSubMode = 'attenuate';
    this.params = {
      size: 26,
      intensity: 0.72,
      hardness: 0.5,
      grain: 0.68,
      transientProtect: 0.85,
      numHarmonics: 7,
      harmonicDecay: 0.62,
      sprayDensity: 0.65
    };
    this.stamp = {
      selectedId: 'harmonic-comb',
      scaleX: 1.0,
      scaleY: 1.0,
      rotationDeg: 0,
      flipX: false,
      flipY: false,
      blendMode: 'add',
      capturing: false
    };
    this.capturedStamps = [];
    this.stampGhostCanvas = null;
    this.stampGhostId = '';

    // Active non-destructive session state
    this.session = null; // { id, docRevision, rangeStart, rangeEnd, sampleRate, stereo, cols, logMap, grid, previewChannels, fullPreviewChannels, fullPreviewAsset, dirtyStart, dirtyEnd, undoStack, redoStack, rendering, progress, elapsedMs }
    this.worker = null;
    this.workerReady = false;
    this.sessionSeq = 0;
    this.jobSeq = 0;
    this.pendingRenderTimer = 0;
    this.pendingRenderRequest = false;
    this.inFlightJob = 0;
    this.mainThreadAnalysis = null; // fallback if Worker unavailable

    // Interactive pointer state
    this.dragging = false;
    this.dragButton = 0;
    this.dragStrokeTileBefore = null;
    this.dragMinCol = Infinity;
    this.dragMaxCol = -1;
    this.dragStartPt = null;
    this.lastPt = null;
    this.hoverPt = null;
    this.morphVectors = []; // recent visual feedback vectors during drag
    this.strokeSeed = 1;
    this.captureRect = null;

    // DOM mounts
    this.toolsBar = null;
    this.paramBar = null;
    this.overlayCanvas = null;
    this.overlayCtx = null;
    this.overlayObserver = null;
    this.keyDownHandler = e => this.onKeyDown(e);
    this.wheelHandler = e => this.onWheel(e);

    this.mountUI();
    root.addEventListener('keydown', this.keyDownHandler, false);
  }

  channelMode(){
    const ch = this.editor?.channel;
    return ch === 'L' || ch === 'R' ? ch : 'all';
  }

  hasActiveEdits(){
    return !!(this.session && this.session.grid && this.session.grid.hasEdits);
  }

  canUndoStroke(){
    return !!(this.session && this.session.undoStack.length > 0);
  }

  canRedoStroke(){
    return !!(this.session && this.session.redoStack.length > 0);
  }

  getPreviewChannels(){
    if (!this.session || !this.session.fullPreviewChannels || !this.session.grid?.hasEdits) return null;
    return this.session.fullPreviewChannels;
  }

  getPreviewAsset(){
    if (!this.session || !this.session.fullPreviewAsset || !this.session.grid?.hasEdits) return null;
    return this.session.fullPreviewAsset;
  }

  /* ---------- Mount Horizontal Tool Bar in Loop Mask Header & Param Row Below Taktometer ---------- */
  mountUI(){
    const canvas = this.editor?.options?.detailCanvas;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;

    // 1. Horizontal tool bar in the Loop Mask header row (right side, beside ⓘ)
    const headerRow = canvas.previousElementSibling;
    if (headerRow && !headerRow.querySelector('.xsp-tools-bar')) {
      headerRow.classList.add('xsp-loopmask-head');
      const slot = headerRow.querySelector('[data-xwe-spectral-tools-slot]');
      this.toolsBar = this.buildToolsBar();
      if (slot) {
        slot.replaceChildren(this.toolsBar);
      } else {
        // Insert cleanly right before the info icon (last child) so it sits right beside ⓘ
        const infoNode = headerRow.lastElementChild;
        if (infoNode && infoNode !== headerRow.firstElementChild) {
          const rightWrap = el('div', { class: 'xsp-loopmask-right' });
          headerRow.insertBefore(rightWrap, infoNode);
          rightWrap.append(this.toolsBar, infoNode);
        } else {
          headerRow.append(this.toolsBar);
        }
      }
    }

    // 2. Collapsible Parameter & Resynthesis row directly below Taktometer (inside existing inline mount slot!)
    const inlineSlot = parent.querySelector('[data-xwe-inline-slot]') || parent.parentElement?.querySelector('[data-xwe-inline-slot]');
    if (inlineSlot && !inlineSlot.querySelector('.xsp-param-bar')) {
      this.paramBar = this.buildParamBar();
      inlineSlot.prepend(this.paramBar);
    }

    // 3. 60-fps transparent overlay canvas cleanly positioned directly over detailCanvas
    if (!this.overlayCanvas) {
      parent.classList.add('xwe-playhead-owner');
      this.overlayCanvas = el('canvas', {
        class: 'xsp-overlay-canvas',
        'data-testid': 'spectral-paint-overlay',
        'aria-label': 'Spectral paint interactive canvas'
      });
      this.overlayCtx = this.overlayCanvas.getContext('2d');
      parent.append(this.overlayCanvas);
      this.bindOverlayEvents();
      this.syncOverlayGeometry();
      if (root.ResizeObserver) {
        this.overlayObserver = new ResizeObserver(() => this.syncOverlayGeometry());
        this.overlayObserver.observe(canvas);
        this.overlayObserver.observe(parent);
      }
    }
    this.syncUI();
  }

  buildToolsBar(){
    const bar = el('div', {
      class: 'xsp-tools-bar',
      role: 'toolbar',
      'aria-label': 'Spectral paint tools',
      'data-testid': 'spectral-paint-toolbar'
    });
    this.toolButtons = new Map();
    for (const def of TOOL_DEFS) {
      const btn = el('button', {
        type: 'button',
        class: 'xsp-tool-btn' + (def.id === 'select' ? ' xsp-tool-select' : ''),
        'data-xsp-tool': def.id,
        'aria-label': def.label,
        'aria-pressed': String(def.id === this.activeTool),
        title: def.label,
        onClick: e => {
          e.stopPropagation();
          this.setTool(def.id === this.activeTool && def.id !== 'select' ? 'select' : def.id);
        }
      });
      btn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${def.svg}</svg>`;
      this.toolButtons.set(def.id, btn);
      bar.append(btn);
    }
    return bar;
  }

  buildParamBar(){
    const bar = el('div', {
      class: 'xsp-param-bar',
      'data-testid': 'spectral-paint-params',
      'data-xsp-dirty': 'false',
      hidden: ''
    });

    // Main row: Tool label + Resynthesis Mode + Core sliders (Size, Intensity, Hardness, Grain) + Actions
    const rowMain = el('div', { class: 'xsp-param-row' });

    this.activeToolLabel = el('span', { class: 'xsp-active-tool-name' }, 'Brush');
    rowMain.append(this.activeToolLabel);

    // Resynthesis Engine Segmented Switch
    const modeGroup = el('div', { class: 'xsp-seg-group', role: 'group', 'aria-label': 'Resynthesis engine' });
    this.modeButtons = new Map();
    for (const m of RESYNTH_MODES) {
      const btn = el('button', {
        type: 'button',
        class: 'xsp-seg-btn',
        'data-xsp-mode': m.id,
        'aria-pressed': String(m.id === this.resynthMode),
        title: m.title,
        onClick: () => this.setResynthMode(m.id)
      }, m.label);
      this.modeButtons.set(m.id, btn);
      modeGroup.append(btn);
    }
    rowMain.append(modeGroup);

    // Core sliders (matching Spectral Forge parameter strip)
    const makeSlider = (labelText, key, min, max, step, fmt) => {
      const valEl = el('span', { class: 'xsp-slider-val' }, fmt(this.params[key]));
      const input = el('input', {
        type: 'range',
        class: 'xsp-slider',
        min, max, step,
        value: this.params[key],
        'aria-label': labelText,
        'data-xsp-param': key,
        onInput: () => {
          const v = Number(input.value);
          this.params[key] = v;
          valEl.textContent = fmt(v);
          this.drawOverlay();
          if (key === 'transientProtect' && this.resynthMode === 'stn' && this.hasActiveEdits()) {
            this.scheduleRender(80, true);
          }
        }
      });
      const wrap = el('label', { class: 'xsp-slider-field' },
        el('span', { class: 'xsp-slider-lbl' }, labelText),
        input,
        valEl
      );
      return { wrap, input, valEl };
    };

    this.sizeCtrl = makeSlider('Size', 'size', 4, 96, 1, v => `${Math.round(v)}`);
    this.intCtrl = makeSlider('Intensity', 'intensity', 0.05, 1, 0.01, v => `${Math.round(v * 100)}%`);
    this.hardCtrl = makeSlider('Hardness', 'hardness', 0, 1, 0.01, v => `${Math.round(v * 100)}%`);
    this.grainCtrl = makeSlider('Grain', 'grain', 0, 1, 0.01, v => `${grainWord(v)}`);
    rowMain.append(this.sizeCtrl.wrap, this.intCtrl.wrap, this.hardCtrl.wrap, this.grainCtrl.wrap);

    // Right-aligned session info & actions
    const actions = el('div', { class: 'xsp-param-actions' });
    this.sessionMetaEl = el('span', { class: 'xsp-session-meta' }, '');
    this.strokeUndoBtn = el('button', {
      type: 'button', class: 'xsp-act-btn', title: 'Undo last spectral stroke (Ctrl+Z)', 'aria-label': 'Undo spectral stroke',
      onClick: () => this.undoStroke()
    }, '↶');
    this.strokeRedoBtn = el('button', {
      type: 'button', class: 'xsp-act-btn', title: 'Redo spectral stroke (Ctrl+Y)', 'aria-label': 'Redo spectral stroke',
      onClick: () => this.redoStroke()
    }, '↷');
    this.clearBtn = el('button', {
      type: 'button', class: 'xsp-act-btn', title: 'Discard unapplied spectral edits',
      onClick: () => this.discardSession()
    }, 'Clear');
    this.applyBtn = el('button', {
      type: 'button', class: 'xsp-act-btn xsp-act-apply', 'data-xsp-apply': 'true',
      title: 'Apply spectral edits permanently to the Wave document (1 Undo step, click-free seams)',
      onClick: () => this.applyToDocument()
    }, 'Apply Spectral');
    actions.append(this.sessionMetaEl, this.strokeUndoBtn, this.strokeRedoBtn, this.clearBtn, this.applyBtn);
    rowMain.append(actions);

    // Contextual sub-row (Morph modes / Stamp Atlas + Transform + Capture / Eraser modes / S+T+N Transient Guard / Harmonics)
    this.contextRow = el('div', { class: 'xsp-param-row xsp-param-context' });

    // Morph sub-controls
    this.morphGroup = el('div', { class: 'xsp-ctx-block' });
    this.morphGroup.append(el('span', { class: 'xsp-slider-lbl' }, 'Morph'));
    const morphSeg = el('div', { class: 'xsp-seg-group', role: 'group', 'aria-label': 'Morph mode' });
    this.morphButtons = new Map();
    for (const mm of MORPH_MODES) {
      const b = el('button', {
        type: 'button', class: 'xsp-seg-btn', 'data-xsp-morph': mm.id,
        'aria-pressed': String(mm.id === this.morphSubMode), title: mm.title,
        onClick: () => { this.morphSubMode = mm.id; this.syncUI(); }
      }, mm.label);
      this.morphButtons.set(mm.id, b);
      morphSeg.append(b);
    }
    this.morphGroup.append(morphSeg);

    // Stamp sub-controls (Forge Atlas + Capture + Rotate + Scale X/Y + Flip + Imprint/Add)
    this.stampGroup = el('div', { class: 'xsp-ctx-block xsp-stamp-block' });
    this.stampSelect = el('select', {
      class: 'xsp-select', 'aria-label': 'Stamp figure',
      onChange: () => { this.stamp.selectedId = this.stampSelect.value; this.stampGhostId = ''; this.drawOverlay(); }
    });
    this.captureBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'data-xsp-capture': 'true',
      'aria-pressed': 'false', title: 'Drag a rectangle on the spectrogram to capture a live stamp from this audio',
      onClick: () => { this.stamp.capturing = !this.stamp.capturing; this.captureRect = null; this.syncUI(); this.drawOverlay(); }
    }, 'Capture Wave');
    const makeStampSlider = (lbl, prop, min, max, step, fmt) => {
      const val = el('span', { class: 'xsp-slider-val' }, fmt(this.stamp[prop]));
      const inp = el('input', {
        type: 'range', class: 'xsp-slider xsp-slider-sm', min, max, step, value: this.stamp[prop],
        'aria-label': 'Stamp ' + lbl,
        onInput: () => { this.stamp[prop] = Number(inp.value); val.textContent = fmt(this.stamp[prop]); this.drawOverlay(); }
      });
      return { wrap: el('label', { class: 'xsp-slider-field' }, el('span', { class: 'xsp-slider-lbl' }, lbl), inp, val), inp, val };
    };
    this.rotCtrl = makeStampSlider('Rot', 'rotationDeg', -180, 180, 1, v => `${Math.round(v)}°`);
    this.sxCtrl = makeStampSlider('SX', 'scaleX', 0.25, 3, 0.05, v => `${v.toFixed(2)}×`);
    this.syCtrl = makeStampSlider('SY', 'scaleY', 0.25, 3, 0.05, v => `${v.toFixed(2)}×`);
    this.flipXBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'aria-pressed': 'false', title: 'Flip stamp horizontally (time reverse)',
      onClick: () => { this.stamp.flipX = !this.stamp.flipX; this.syncUI(); this.drawOverlay(); }
    }, 'Flip H');
    this.flipYBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'aria-pressed': 'false', title: 'Flip stamp vertically (invert pitch)',
      onClick: () => { this.stamp.flipY = !this.stamp.flipY; this.syncUI(); this.drawOverlay(); }
    }, 'Flip V');
    this.blendAddBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'aria-pressed': 'true', title: 'Add new spectral energy with Chirp phase',
      onClick: () => { this.stamp.blendMode = 'add'; this.syncUI(); }
    }, 'Add');
    this.blendImpBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'aria-pressed': 'false', title: 'Imprint / modulate existing audio with stamp shape',
      onClick: () => { this.stamp.blendMode = 'imprint'; this.syncUI(); }
    }, 'Imprint');
    const resetStampBtn = el('button', {
      type: 'button', class: 'xsp-act-btn', title: 'Reset stamp rotation, scale and flip',
      onClick: () => {
        this.stamp.rotationDeg = 0; this.stamp.scaleX = 1; this.stamp.scaleY = 1;
        this.stamp.flipX = false; this.stamp.flipY = false;
        this.rotCtrl.inp.value = '0'; this.rotCtrl.val.textContent = '0°';
        this.sxCtrl.inp.value = '1'; this.sxCtrl.val.textContent = '1.00×';
        this.syCtrl.inp.value = '1'; this.syCtrl.val.textContent = '1.00×';
        this.syncUI(); this.drawOverlay();
      }
    }, 'Reset');
    this.stampGroup.append(
      this.stampSelect, this.captureBtn,
      this.rotCtrl.wrap, this.sxCtrl.wrap, this.syCtrl.wrap,
      this.flipXBtn, this.flipYBtn,
      el('div', { class: 'xsp-seg-group' }, this.blendAddBtn, this.blendImpBtn),
      resetStampBtn
    );

    // Eraser sub-controls
    this.eraserGroup = el('div', { class: 'xsp-ctx-block' });
    this.eraserGroup.append(el('span', { class: 'xsp-slider-lbl' }, 'Eraser'));
    this.eraseAttenBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'aria-pressed': 'true', title: 'Carve / attenuate spectral energy down to silence',
      onClick: () => { this.eraserSubMode = 'attenuate'; this.syncUI(); }
    }, 'Attenuate');
    this.eraseRestBtn = el('button', {
      type: 'button', class: 'xsp-seg-btn', 'aria-pressed': 'false', title: 'Restore local region bit-cleanly back to original audio',
      onClick: () => { this.eraserSubMode = 'restore'; this.syncUI(); }
    }, 'Restore Original');
    this.eraserGroup.append(el('div', { class: 'xsp-seg-group' }, this.eraseAttenBtn, this.eraseRestBtn));

    // S+T+N Transient protection slider
    this.stnGroup = el('div', { class: 'xsp-ctx-block' });
    this.transCtrl = makeSlider('Transient Guard', 'transientProtect', 0, 1, 0.05, v => `${Math.round(v * 100)}%`);
    this.stnGroup.append(this.transCtrl.wrap);

    // Harmonic partials slider
    this.harmGroup = el('div', { class: 'xsp-ctx-block' });
    this.harmCtrl = makeSlider('Partials', 'numHarmonics', 2, 16, 1, v => `${Math.round(v)}`);
    this.harmGroup.append(this.harmCtrl.wrap);

    this.contextRow.append(this.morphGroup, this.stampGroup, this.eraserGroup, this.stnGroup, this.harmGroup);
    bar.append(rowMain, this.contextRow);
    this.refreshStampSelect();
    return bar;
  }

  refreshStampSelect(){
    if (!this.stampSelect) return;
    const stamps = collectAvailableStamps(this.capturedStamps);
    this.availableStamps = stamps;
    const prev = this.stamp.selectedId;
    this.stampSelect.replaceChildren();
    const groups = [
      { key: 'captured', label: 'Captured from Wave' },
      { key: 'atlas', label: 'Forge 2026 Atlas' },
      { key: 'builtin', label: 'Spectral Figures' },
      { key: 'forge', label: 'Forge Library' }
    ];
    for (const g of groups) {
      const items = stamps.filter(s => s.source === g.key);
      if (!items.length) continue;
      const og = el('optgroup', { label: g.label });
      for (const s of items) og.append(el('option', { value: s.id }, s.label));
      this.stampSelect.append(og);
    }
    if (stamps.some(s => s.id === prev)) this.stampSelect.value = prev;
    else if (stamps.length) { this.stamp.selectedId = stamps[0].id; this.stampSelect.value = stamps[0].id; }
  }

  currentStamp(){
    if (!this.availableStamps?.length) this.refreshStampSelect();
    return this.availableStamps?.find(s => s.id === this.stamp.selectedId) || this.availableStamps?.[0] || null;
  }

  /* ---------- Tool & Mode Selection ---------- */
  setTool(toolId){
    if (!TOOL_DEFS.some(t => t.id === toolId)) toolId = 'select';
    this.activeTool = toolId;
    this.stamp.capturing = false;
    this.captureRect = null;
    if (toolId !== 'select') {
      // Auto-switch into Spectrum view so painting operates immediately on the spectrogram
      if (this.editor?.getViewMode?.() !== 'spectral') {
        this.editor?.setViewMode?.('spectral');
      }
      if (toolId === 'stamp') {
        this.refreshStampSelect();
        ensureForgeAtlasLoaded(() => {
          this.refreshStampSelect();
          this.drawOverlay();
        });
      }
      this.ensureSession();
    }
    this.syncUI();
    this.syncOverlayGeometry();
    this.drawOverlay();
  }

  setResynthMode(modeId){
    if (!RESYNTH_MODES.some(m => m.id === modeId)) return;
    if (this.resynthMode === modeId) return;
    this.resynthMode = modeId;
    this.syncUI();
    if (this.hasActiveEdits()) {
      this.editor?.setStatus?.(`Spectral resynthesis: ${modeId} — re-rendering strokes…`);
      this.scheduleRender(10, true);
    }
  }

  syncUI(){
    const painting = this.activeTool !== 'select';
    const dirty = this.hasActiveEdits();

    if (this.toolButtons) {
      for (const [id, btn] of this.toolButtons) {
        const active = id === this.activeTool;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('is-active', active);
      }
    }
    if (this.modeButtons) {
      for (const [id, btn] of this.modeButtons) {
        const active = id === this.resynthMode;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('is-active', active);
      }
    }
    if (this.morphButtons) {
      for (const [id, btn] of this.morphButtons) {
        const active = id === this.morphSubMode;
        btn.setAttribute('aria-pressed', String(active));
        btn.classList.toggle('is-active', active);
      }
    }
    if (this.paramBar) {
      const showBar = painting || dirty;
      this.paramBar.hidden = !showBar;
      this.paramBar.setAttribute('data-xsp-dirty', String(dirty));
      this.paramBar.setAttribute('data-xsp-rendering', String(!!this.session?.rendering));
    }
    if (this.activeToolLabel) {
      const def = TOOL_DEFS.find(t => t.id === this.activeTool);
      this.activeToolLabel.textContent = def ? def.short : 'Select';
    }

    const showMorph = this.activeTool === 'morph';
    const showStamp = this.activeTool === 'stamp';
    const showEraser = this.activeTool === 'eraser';
    const showStn = this.resynthMode === 'stn';
    const showHarm = this.activeTool === 'harmonicBrush';
    if (this.morphGroup) this.morphGroup.hidden = !showMorph;
    if (this.stampGroup) this.stampGroup.hidden = !showStamp;
    if (this.eraserGroup) this.eraserGroup.hidden = !showEraser;
    if (this.stnGroup) this.stnGroup.hidden = !showStn;
    if (this.harmGroup) this.harmGroup.hidden = !showHarm;
    if (this.contextRow) {
      this.contextRow.hidden = !(showMorph || showStamp || showEraser || showStn || showHarm);
    }

    if (this.captureBtn) {
      this.captureBtn.setAttribute('aria-pressed', String(this.stamp.capturing));
      this.captureBtn.classList.toggle('is-active', this.stamp.capturing);
    }
    if (this.flipXBtn) {
      this.flipXBtn.setAttribute('aria-pressed', String(this.stamp.flipX));
      this.flipXBtn.classList.toggle('is-active', this.stamp.flipX);
    }
    if (this.flipYBtn) {
      this.flipYBtn.setAttribute('aria-pressed', String(this.stamp.flipY));
      this.flipYBtn.classList.toggle('is-active', this.stamp.flipY);
    }
    if (this.blendAddBtn && this.blendImpBtn) {
      this.blendAddBtn.setAttribute('aria-pressed', String(this.stamp.blendMode === 'add'));
      this.blendAddBtn.classList.toggle('is-active', this.stamp.blendMode === 'add');
      this.blendImpBtn.setAttribute('aria-pressed', String(this.stamp.blendMode === 'imprint'));
      this.blendImpBtn.classList.toggle('is-active', this.stamp.blendMode === 'imprint');
    }
    if (this.eraseAttenBtn && this.eraseRestBtn) {
      this.eraseAttenBtn.setAttribute('aria-pressed', String(this.eraserSubMode === 'attenuate'));
      this.eraseAttenBtn.classList.toggle('is-active', this.eraserSubMode === 'attenuate');
      this.eraseRestBtn.setAttribute('aria-pressed', String(this.eraserSubMode === 'restore'));
      this.eraseRestBtn.classList.toggle('is-active', this.eraserSubMode === 'restore');
    }
    if (this.strokeUndoBtn) this.strokeUndoBtn.disabled = !this.canUndoStroke();
    if (this.strokeRedoBtn) this.strokeRedoBtn.disabled = !this.canRedoStroke();
    if (this.clearBtn) this.clearBtn.disabled = !dirty;
    if (this.applyBtn) this.applyBtn.disabled = !dirty || !!this.session?.rendering;

    if (this.sessionMetaEl) {
      if (this.session) {
        const sr = this.session.sampleRate || 48000;
        const dur = (this.session.rangeEnd - this.session.rangeStart) / sr;
        const ms = this.session.elapsedMs ? ` · ${Math.round(this.session.elapsedMs)} ms` : '';
        const busy = this.session.rendering ? ' · Rendering…' : '';
        const capped = this.session.capped ? ' (20s window)' : '';
        this.sessionMetaEl.textContent = `${dur.toFixed(1)}s${capped}${ms}${busy}`;
      } else {
        this.sessionMetaEl.textContent = '';
      }
    }

    if (this.overlayCanvas) {
      this.overlayCanvas.classList.toggle('is-interactive', painting);
      this.overlayCanvas.setAttribute('data-active', String(painting));
      this.overlayCanvas.style.pointerEvents = painting ? 'auto' : 'none';
      this.overlayCanvas.style.cursor = painting ? (this.stamp.capturing ? 'crosshair' : 'none') : 'default';
    }
  }

  /* ---------- Session Lifecycle (<= 20 s Safe Undo Budget) ---------- */
  computeSessionRange(){
    const doc = this.editor?.doc;
    if (!doc || !doc.frames) return null;
    const sr = doc.sampleRate || 48000;
    const maxFrames = Math.round(Core().MAX_SESSION_SEC * sr);
    const sel = doc.selection;
    const vp = doc.viewport || { start: 0, end: doc.frames };
    let start = sel && sel.end > sel.start ? sel.start : vp.start;
    let end = sel && sel.end > sel.start ? sel.end : vp.end;
    start = clamp(Math.floor(start), 0, doc.frames - 1);
    end = clamp(Math.ceil(end), start + 1, doc.frames);
    let capped = false;
    if (end - start > maxFrames) {
      // Frame a 20 s window centered on viewport/selection so Undo stays strictly well under 64 MB
      const mid = Math.floor((start + end) * 0.5);
      start = clamp(mid - (maxFrames >> 1), 0, Math.max(0, doc.frames - maxFrames));
      end = Math.min(doc.frames, start + maxFrames);
      capped = true;
    }
    return { start, end, sr, capped };
  }

  ensureSession(){
    const doc = this.editor?.doc;
    if (!doc || !doc.frames || !Core()) return null;
    const range = this.computeSessionRange();
    if (!range) return null;

    if (this.session &&
        this.session.docRevision === doc.revision &&
        this.session.docId === doc.id &&
        this.session.rangeStart === range.start &&
        this.session.rangeEnd === range.end) {
      return this.session;
    }

    // Create fresh session for this audio revision & range
    const sr = range.sr;
    const sliceLen = range.end - range.start;
    const stereo = doc.channels.length > 1;
    const segChannels = doc.channels.slice(0, stereo ? 2 : 1).map(ch => ch.slice(range.start, range.end));
    const logMap = Core().createLogMap(sr, Core().LOG_ROWS);

    // Precompute exact activeCols matching analyzeStereo
    const pad = Core().FFT_SIZE;
    const numFrames = Math.max(1, Math.ceil((sliceLen + pad * 2 - Core().FFT_SIZE) / Core().HOP) + 1);
    const activeStartFrame = Math.max(0, Math.floor((pad - Core().FFT_SIZE / 2) / Core().HOP));
    const activeEndFrame = Math.min(numFrames - 1, Math.ceil((sliceLen + pad - Core().FFT_SIZE / 2) / Core().HOP));
    const cols = Math.max(1, activeEndFrame - activeStartFrame + 1);

    const sid = ++this.sessionSeq;
    const grid = Core().createEditGrid(cols, Core().LOG_ROWS, stereo);
    this.session = {
      id: sid,
      docId: doc.id,
      docRevision: doc.revision,
      rangeStart: range.start,
      rangeEnd: range.end,
      capped: range.capped,
      sampleRate: sr,
      stereo,
      cols,
      logMap,
      grid,
      previewChannels: null,
      fullPreviewChannels: null,
      fullPreviewAsset: null,
      undoStack: [],
      redoStack: [],
      rendering: false,
      elapsedMs: 0
    };
    this.workerReady = false;
    this.mainThreadAnalysis = null;

    if (!this.worker) {
      this.worker = createSpectralWorker();
      if (this.worker) {
        this.worker.onmessage = ev => this.onWorkerMessage(ev.data);
        this.worker.onerror = err => {
          console.warn('[SpectralPaint] Worker error, falling back:', err);
          this.worker = null;
        };
      }
    }

    if (this.worker) {
      const transfers = segChannels.map(c => c.slice().buffer);
      this.worker.postMessage({
        type: 'init',
        sessionId: sid,
        sampleRate: sr,
        channels: transfers
      }, transfers);
    } else {
      this.mainThreadAnalysis = Core().analyzeStereo(segChannels, sr);
      this.workerReady = true;
    }

    if (range.capped) {
      this.editor?.setStatus?.('Spectral Paint works on up to 20 s at a time (framed inside the current view for safe Undo).');
    }
    this.syncUI();
    return this.session;
  }

  onDocumentChanged(){
    const doc = this.editor?.doc;
    if (!this.session) return;
    if (!doc || doc.id !== this.session.docId || doc.revision !== this.session.docRevision) {
      this.session = null;
      this.workerReady = false;
      this.mainThreadAnalysis = null;
      this.syncUI();
      this.drawOverlay();
    }
  }

  onWorkerMessage(msg){
    if (!msg || !this.session || msg.sessionId !== this.session.id) return;
    if (msg.type === 'ready') {
      this.workerReady = true;
      if (this.pendingRenderRequest) {
        this.pendingRenderRequest = false;
        this.dispatchRender(true);
      }
      return;
    }
    if (msg.type === 'rendered') {
      if (msg.jobId < this.inFlightJob) return; // superseded
      const segOut = msg.channels.map(ab => new Float32Array(ab));
      this.installPreview(segOut, msg.elapsedMs);
      return;
    }
    if (msg.type === 'captured') {
      const p = msg.patch;
      const stampObj = {
        id: p.id,
        label: `Wave Capture #${this.capturedStamps.length + 1}`,
        width: p.width,
        height: p.height,
        nativeCols: p.nativeCols,
        nativeRows: p.nativeRows,
        data: new Float32Array(p.data),
        grainData: new Float32Array(p.grainData),
        source: 'captured'
      };
      this.capturedStamps.push(stampObj);
      this.stamp.selectedId = stampObj.id;
      this.stamp.capturing = false;
      this.stampGhostId = '';
      this.refreshStampSelect();
      this.syncUI();
      this.drawOverlay();
      this.editor?.setStatus?.(`Captured "${stampObj.label}" from audio — move cursor to stamp, rotate or scale.`);
      return;
    }
    if (msg.type === 'error') {
      this.session.rendering = false;
      this.syncUI();
      this.drawOverlay();
      this.editor?.setStatus?.('Spectral resynthesis failed: ' + msg.message);
    }
  }

  installPreview(segChannels, elapsedMs){
    const s = this.session;
    const doc = this.editor?.doc;
    if (!s || !doc) return;
    s.previewChannels = segChannels;
    s.rendering = false;
    s.elapsedMs = elapsedMs || 0;

    // Assemble full-document preview channels cleanly so playback & spectrogram display reflect the real rendered audio
    const full = doc.channels.map((orig, idx) => {
      const out = orig.slice();
      const seg = segChannels[Math.min(idx, segChannels.length - 1)];
      if (seg) out.set(seg.subarray(0, Math.min(seg.length, s.rangeEnd - s.rangeStart)), s.rangeStart);
      return out;
    });
    s.fullPreviewChannels = full;
    // Fresh object identity ensures WAVE-SPEC-01 spectrogram cache & Id.playLoop use the real rendered audio!
    const monoSamples = new Float32Array(doc.frames);
    if (full.length >= 2) {
      const chL = full[0], chR = full[1];
      for (let i = 0; i < doc.frames; i++) monoSamples[i] = 0.5 * (chL[i] + chR[i]);
    } else if (full[0]) {
      monoSamples.set(full[0]);
    }
    const baseAsset = this.editor?.options?.source?.sourceAsset || null;
    s.fullPreviewAsset = {
      ...(baseAsset ? { id: baseAsset.id, label: baseAsset.label } : {}),
      channels: full,
      channelData: full,
      channelCount: full.length,
      monoSamples,
      leftSamples: full[0] || monoSamples,
      rightSamples: full.length > 1 ? full[1] : null,
      sampleRate: doc.sampleRate,
      frames: doc.frames,
      durationSec: doc.frames / Math.max(1, doc.sampleRate),
      __spectralPreview: true,
      __baseSourceAsset: baseAsset
    };
    this.morphVectors = [];
    this.syncUI();
    this.drawOverlay();
    this.editor?.requestWaveRedraw?.();
  }

  scheduleRender(delayMs = 85, fullRange = false){
    if (!this.session) return;
    if (fullRange && this.session.grid) {
      this.session.grid.dirtyStart = 0;
      this.session.grid.dirtyEnd = this.session.cols - 1;
    }
    if (this.pendingRenderTimer) clearTimeout(this.pendingRenderTimer);
    this.pendingRenderTimer = setTimeout(() => {
      this.pendingRenderTimer = 0;
      this.dispatchRender(fullRange);
    }, delayMs);
  }

  dispatchRender(fullRange = false){
    const s = this.session;
    if (!s || !s.grid) return;
    if (!s.grid.hasEdits) {
      s.previewChannels = null;
      s.fullPreviewChannels = null;
      s.fullPreviewAsset = null;
      s.rendering = false;
      this.syncUI();
      this.drawOverlay();
      this.editor?.requestWaveRedraw?.();
      return;
    }
    if (!this.workerReady) {
      this.pendingRenderRequest = true;
      return;
    }

    const dirtyStart = fullRange ? 0 : clamp(s.grid.dirtyStart, 0, s.cols - 1);
    const dirtyEnd = fullRange ? s.cols - 1 : clamp(s.grid.dirtyEnd, dirtyStart, s.cols - 1);
    const jobId = ++this.jobSeq;
    this.inFlightJob = jobId;
    s.rendering = true;
    this.syncUI();
    this.drawOverlay();

    if (this.worker) {
      const pack = ch => ch ? {
        dx: ch.dx.slice().buffer,
        dy: ch.dy.slice().buffer,
        gain: ch.gain.slice().buffer,
        blur: ch.blur.slice().buffer,
        addMag: ch.addMag.slice().buffer,
        addGrain: ch.addGrain.slice().buffer,
        addSlope: ch.addSlope.slice().buffer
      } : null;
      const gL = pack(s.grid.L);
      const gR = pack(s.grid.R);
      const transfers = [];
      for (const g of [gL, gR]) if (g) transfers.push(...Object.values(g));

      this.worker.postMessage({
        type: 'render',
        sessionId: s.id,
        jobId,
        cols: s.cols,
        rows: s.grid.rows,
        stereo: s.stereo,
        hasEdits: s.grid.hasEdits,
        mode: this.resynthMode,
        channelMode: this.channelMode(),
        transientProtect: this.params.transientProtect,
        fglaIterations: 10,
        dirtyStart,
        dirtyEnd,
        gridL: gL,
        gridR: gR
      }, transfers);
    } else if (this.mainThreadAnalysis) {
      const t0 = performance.now();
      const out = Core().synthesize(this.mainThreadAnalysis, s.grid, {
        mode: this.resynthMode,
        channelMode: this.channelMode(),
        transientProtect: this.params.transientProtect,
        fglaIterations: 10,
        dirtyStart,
        dirtyEnd
      });
      this.installPreview(out, performance.now() - t0);
    }
  }

  /* ---------- Stroke Undo / Redo & Atomic Apply with smartSpliceSeam ---------- */
  undoStroke(){
    const s = this.session;
    if (!s || !s.undoStack.length) return false;
    const entry = s.undoStack.pop();
    const afterSnap = Core().captureTile(s.grid, entry.before.c0, entry.before.c1);
    s.redoStack.push({ before: entry.before, after: afterSnap });
    Core().restoreTile(s.grid, entry.before);
    this.syncUI();
    this.drawOverlay();
    this.scheduleRender(20, true);
    this.editor?.setStatus?.('Spectral stroke undone.');
    return true;
  }

  redoStroke(){
    const s = this.session;
    if (!s || !s.redoStack.length) return false;
    const entry = s.redoStack.pop();
    s.undoStack.push({ before: entry.before });
    Core().restoreTile(s.grid, entry.after);
    this.syncUI();
    this.drawOverlay();
    this.scheduleRender(20, true);
    this.editor?.setStatus?.('Spectral stroke redone.');
    return true;
  }

  discardSession(){
    if (!this.session) return;
    Core().clearEditGrid(this.session.grid);
    this.session.undoStack = [];
    this.session.redoStack = [];
    this.session.previewChannels = null;
    this.session.fullPreviewChannels = null;
    this.session.fullPreviewAsset = null;
    this.session.rendering = false;
    this.morphVectors = [];
    this.syncUI();
    this.drawOverlay();
    this.editor?.requestWaveRedraw?.();
    this.editor?.setStatus?.('Spectral edits cleared.');
  }

  async applyToDocument(){
    const s = this.session;
    const doc = this.editor?.doc;
    const waveCore = root.__XenWaveCoreW01;
    if (!s || !doc || !waveCore || !s.grid?.hasEdits) return false;
    if (!s.fullPreviewChannels) {
      this.dispatchRender(true);
      this.editor?.setStatus?.('Finishing spectral render before applying…');
      return false;
    }

    const sr = doc.sampleRate;
    const channels = doc.channels.map((orig, idx) => {
      const next = orig.slice();
      const rendered = s.fullPreviewChannels[Math.min(idx, s.fullPreviewChannels.length - 1)];
      next.set(rendered.subarray(s.rangeStart, s.rangeEnd), s.rangeStart);
      return next;
    });

    // Apply click-free smartSpliceSeam at both session boundaries when strictly inside the file!
    if (waveCore.smartSpliceSeam) {
      if (s.rangeStart > 0 && s.rangeStart < doc.frames) {
        waveCore.smartSpliceSeam(doc.channels, channels, sr, {
          seamFrame: s.rangeStart,
          leftSourceFrame: s.rangeStart,
          rightSourceFrame: s.rangeStart,
          rightChannels: s.fullPreviewChannels
        });
      }
      if (s.rangeEnd > s.rangeStart && s.rangeEnd < doc.frames) {
        waveCore.smartSpliceSeam(s.fullPreviewChannels, channels, sr, {
          seamFrame: s.rangeEnd,
          leftSourceFrame: s.rangeEnd,
          rightSourceFrame: s.rangeEnd,
          rightChannels: doc.channels
        });
      }
    }

    const edited = waveCore.commitRender(doc, {
      documentId: doc.id,
      revision: doc.revision,
      channels,
      sampleRate: sr,
      selection: doc.selection
    }, { label: `spectral paint (${this.resynthMode})` });

    this.session = null;
    this.workerReady = false;
    this.mainThreadAnalysis = null;
    await this.editor.publish(edited, `Spectral Paint (${this.resynthMode}) applied. Undo restores original.`);
    this.syncUI();
    this.drawOverlay();
    return true;
  }

  /* ---------- Overlay Geometry & Coordinate Mapping ---------- */
  syncOverlayGeometry(){
    const canvas = this.editor?.options?.detailCanvas;
    const ov = this.overlayCanvas;
    if (!canvas || !ov || !canvas.parentElement) return;
    const parent = canvas.parentElement;
    const c = canvas.getBoundingClientRect();
    const p = parent.getBoundingClientRect();
    if (!c.width || !c.height) return;
    ov.style.left = (c.left - p.left + parent.scrollLeft) + 'px';
    ov.style.top = (c.top - p.top + parent.scrollTop) + 'px';
    ov.style.width = c.width + 'px';
    ov.style.height = c.height + 'px';
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(c.width * dpr));
    const h = Math.max(1, Math.round(c.height * dpr));
    if (ov.width !== w || ov.height !== h) {
      ov.width = w;
      ov.height = h;
    }
  }

  clientToSpecPoint(clientX, clientY){
    const ov = this.overlayCanvas;
    const doc = this.editor?.doc;
    const s = this.session || this.ensureSession();
    if (!ov || !doc || !s) return null;
    const rect = ov.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;

    const px = clamp(clientX - rect.left, 0, rect.width);
    const py = clamp(clientY - rect.top, 0, rect.height);
    const nx = px / rect.width;
    const lanes = doc.channels.length > 1 ? 2 : 1;
    const laneH = rect.height / lanes;
    const laneIdx = Math.min(lanes - 1, Math.floor(py / Math.max(1, laneH)));
    const localY = clamp((py - laneIdx * laneH) / Math.max(1, laneH), 0, 1);

    // Map viewport x → exact sample → session grid column
    const vp = doc.viewport || { start: 0, end: doc.frames };
    const sample = vp.start + nx * Math.max(1, vp.end - vp.start);
    const colFrac = (sample - s.rangeStart) / Math.max(1, s.rangeEnd - s.rangeStart);
    const col = clamp(colFrac * (s.cols - 1), 0, s.cols - 1);
    const row = clamp(localY * (Core().LOG_ROWS - 1), 0, Core().LOG_ROWS - 1);
    const hz = s.logMap.rowToFreq(row);
    const inSession = sample >= s.rangeStart && sample <= s.rangeEnd;
    return { px, py, nx, laneIdx, lanes, laneH, localY, col, row, hz, inSession, width: rect.width, height: rect.height };
  }

  /* ---------- Pointer & Keyboard Handlers ---------- */
  bindOverlayEvents(){
    const ov = this.overlayCanvas;
    if (!ov) return;

    ov.addEventListener('pointerdown', e => {
      if (this.activeTool === 'select' || e.button !== 0) return;
      const s = this.ensureSession();
      if (!s) return;
      const pt = this.clientToSpecPoint(e.clientX, e.clientY);
      if (!pt) return;

      e.preventDefault();
      e.stopPropagation();
      try { ov.setPointerCapture(e.pointerId); } catch {}
      this.dragging = true;
      this.dragStartPt = pt;
      this.lastPt = pt;
      this.hoverPt = pt;
      this.strokeSeed++;

      if (this.activeTool === 'stamp' && this.stamp.capturing) {
        this.captureRect = { x0: pt.px, y0: pt.py, x1: pt.px, y1: pt.py, c0: pt.col, r0: pt.row, c1: pt.col, r1: pt.row };
        this.drawOverlay();
        return;
      }

      // Snapshot full session grid columns touched by this stroke (simple & fast: capture on pointerdown as baseline)
      this.dragBeforeFull = Core().captureTile(s.grid, 0, s.cols - 1);
      this.dragMinCol = Math.floor(pt.col);
      this.dragMaxCol = Math.ceil(pt.col);
      this.morphVectors = [];

      if (this.activeTool === 'stamp') {
        const st = this.currentStamp();
        if (st) {
          const span = Core().applyStamp(s.grid, {
            stamp: st,
            col: pt.col,
            row: pt.row,
            sampleRate: s.sampleRate,
            logMap: s.logMap,
            scaleX: this.stamp.scaleX,
            scaleY: this.stamp.scaleY,
            rotationDeg: this.stamp.rotationDeg,
            flipX: this.stamp.flipX,
            flipY: this.stamp.flipY,
            intensity: this.params.intensity,
            grain: this.params.grain,
            blendMode: this.stamp.blendMode,
            channelMode: this.channelMode(),
            invert: e.altKey
          });
          if (span) {
            this.dragMinCol = Math.min(this.dragMinCol, span.c0);
            this.dragMaxCol = Math.max(this.dragMaxCol, span.c1);
          }
          this.drawOverlay();
        }
        return;
      }

      if (this.activeTool === 'line') {
        this.drawOverlay();
        return;
      }

      // Apply initial dab for continuous tools
      const span = Core().applyToolDab(s.grid, {
        tool: this.activeTool,
        col: pt.col, row: pt.row, prevCol: pt.col, prevRow: pt.row,
        size: this.params.size,
        intensity: this.params.intensity,
        hardness: this.params.hardness,
        grain: this.params.grain,
        channelMode: this.channelMode(),
        invert: e.altKey,
        morphSubMode: this.morphSubMode,
        eraserSubMode: this.eraserSubMode,
        numHarmonics: this.params.numHarmonics,
        harmonicDecay: this.params.harmonicDecay,
        sprayDensity: this.params.sprayDensity,
        seed: this.strokeSeed,
        logMap: s.logMap
      });
      if (span) {
        this.dragMinCol = Math.min(this.dragMinCol, span.c0);
        this.dragMaxCol = Math.max(this.dragMaxCol, span.c1);
      }
      this.drawOverlay();
    });

    ov.addEventListener('pointermove', e => {
      if (this.activeTool === 'select') return;
      const pt = this.clientToSpecPoint(e.clientX, e.clientY);
      this.hoverPt = pt;
      if (!this.dragging || !pt || !this.session) {
        this.drawOverlay();
        return;
      }
      e.preventDefault();

      if (this.activeTool === 'stamp' && this.stamp.capturing && this.captureRect) {
        this.captureRect.x1 = pt.px;
        this.captureRect.y1 = pt.py;
        this.captureRect.c1 = pt.col;
        this.captureRect.r1 = pt.row;
        this.drawOverlay();
        return;
      }

      if (this.activeTool === 'line' || this.activeTool === 'stamp') {
        this.lastPt = pt;
        this.drawOverlay();
        return;
      }

      const prev = this.lastPt || pt;
      const span = Core().applyToolDab(this.session.grid, {
        tool: this.activeTool,
        col: pt.col, row: pt.row, prevCol: prev.col, prevRow: prev.row,
        size: this.params.size,
        intensity: this.params.intensity,
        hardness: this.params.hardness,
        grain: this.params.grain,
        channelMode: this.channelMode(),
        invert: e.altKey,
        morphSubMode: this.morphSubMode,
        eraserSubMode: this.eraserSubMode,
        numHarmonics: this.params.numHarmonics,
        harmonicDecay: this.params.harmonicDecay,
        sprayDensity: this.params.sprayDensity,
        seed: ++this.strokeSeed,
        logMap: this.session.logMap
      });
      if (span) {
        this.dragMinCol = Math.min(this.dragMinCol, span.c0);
        this.dragMaxCol = Math.max(this.dragMaxCol, span.c1);
      }
      if (this.activeTool === 'morph') {
        this.morphVectors.push({ x0: prev.px, y0: prev.py, x1: pt.px, y1: pt.py, mode: this.morphSubMode });
        if (this.morphVectors.length > 60) this.morphVectors.shift();
      }
      this.lastPt = pt;
      this.drawOverlay();
    });

    const endStroke = e => {
      if (!this.dragging) return;
      this.dragging = false;
      try { ov.releasePointerCapture(e.pointerId); } catch {}
      const s = this.session;
      if (!s) return;

      // Handle Wave-Capture rectangle finish
      if (this.activeTool === 'stamp' && this.stamp.capturing && this.captureRect) {
        const r = this.captureRect;
        this.captureRect = null;
        if (Math.abs(r.c1 - r.c0) >= 1 && Math.abs(r.r1 - r.r0) >= 2) {
          this.requestCapture(r.c0, r.c1, r.r0, r.r1);
        } else {
          this.stamp.capturing = false;
          this.syncUI();
        }
        this.drawOverlay();
        return;
      }

      // Handle Line tool commit on pointerup
      if (this.activeTool === 'line' && this.dragStartPt && this.lastPt) {
        const span = Core().applyToolDab(s.grid, {
          tool: 'line',
          col: this.lastPt.col, row: this.lastPt.row,
          prevCol: this.dragStartPt.col, prevRow: this.dragStartPt.row,
          size: Math.max(6, this.params.size * 0.55),
          intensity: this.params.intensity,
          hardness: Math.max(0.75, this.params.hardness),
          grain: Math.max(0.8, this.params.grain),
          channelMode: this.channelMode(),
          invert: e.altKey,
          logMap: s.logMap
        });
        if (span) {
          this.dragMinCol = Math.min(this.dragMinCol, span.c0);
          this.dragMaxCol = Math.max(this.dragMaxCol, span.c1);
        }
      }

      // Push compact tile diff onto stroke undo stack
      if (this.dragBeforeFull && this.dragMaxCol >= this.dragMinCol) {
        const c0 = clamp(this.dragMinCol, 0, s.cols - 1);
        const c1 = clamp(this.dragMaxCol, c0, s.cols - 1);
        // Slice only the touched columns from the pre-stroke snapshot to keep memory tiny!
        const rows = s.grid.rows;
        const off0 = c0 * rows, off1 = (c1 + 1) * rows;
        const sliceCh = ch => ({
          dx: ch.dx.slice(off0, off1), dy: ch.dy.slice(off0, off1),
          gain: ch.gain.slice(off0, off1), blur: ch.blur.slice(off0, off1),
          addMag: ch.addMag.slice(off0, off1), addGrain: ch.addGrain.slice(off0, off1),
          addSlope: ch.addSlope.slice(off0, off1)
        });
        const compactBefore = {
          c0, c1,
          hasEdits: this.dragBeforeFull.hasEdits,
          L: sliceCh(this.dragBeforeFull.L),
          R: this.dragBeforeFull.R ? sliceCh(this.dragBeforeFull.R) : null
        };
        s.undoStack.push({ before: compactBefore });
        if (s.undoStack.length > 40) s.undoStack.shift();
        s.redoStack = [];
      }
      this.dragBeforeFull = null;
      this.syncUI();
      this.drawOverlay();
      this.scheduleRender(75, false);
    };

    ov.addEventListener('pointerup', endStroke);
    ov.addEventListener('pointercancel', endStroke);
    ov.addEventListener('pointerleave', () => {
      if (!this.dragging) { this.hoverPt = null; this.drawOverlay(); }
    });
    ov.addEventListener('wheel', this.wheelHandler, { passive: false });
  }

  requestCapture(c0, c1, r0, r1){
    const s = this.session;
    if (!s) return;
    if (this.worker && this.workerReady) {
      this.worker.postMessage({
        type: 'capture',
        sessionId: s.id,
        captureId: Date.now(),
        c0, c1, r0, r1,
        channelMode: this.channelMode()
      });
    } else if (this.mainThreadAnalysis) {
      const p = Core().capturePatchFromAnalysis(this.mainThreadAnalysis, c0, c1, r0, r1, this.channelMode());
      this.capturedStamps.push({ ...p, label: `Wave Capture #${this.capturedStamps.length + 1}`, source: 'captured' });
      this.stamp.selectedId = p.id;
      this.stamp.capturing = false;
      this.stampGhostId = '';
      this.refreshStampSelect();
      this.syncUI();
      this.drawOverlay();
    }
  }

  onWheel(e){
    if (this.activeTool === 'select') return;
    e.preventDefault();
    if (this.activeTool === 'stamp') {
      if (e.shiftKey) {
        const delta = e.deltaY < 0 ? 0.1 : -0.1;
        this.stamp.scaleX = clamp(this.stamp.scaleX + delta, 0.25, 3);
        this.stamp.scaleY = clamp(this.stamp.scaleY + delta, 0.25, 3);
        if (this.sxCtrl) { this.sxCtrl.inp.value = String(this.stamp.scaleX); this.sxCtrl.val.textContent = `${this.stamp.scaleX.toFixed(2)}×`; }
        if (this.syCtrl) { this.syCtrl.inp.value = String(this.stamp.scaleY); this.syCtrl.val.textContent = `${this.stamp.scaleY.toFixed(2)}×`; }
      } else {
        const step = e.deltaY < 0 ? 5 : -5;
        let deg = this.stamp.rotationDeg + step;
        if (deg > 180) deg -= 360;
        if (deg < -180) deg += 360;
        this.stamp.rotationDeg = deg;
        if (this.rotCtrl) { this.rotCtrl.inp.value = String(deg); this.rotCtrl.val.textContent = `${Math.round(deg)}°`; }
      }
      this.drawOverlay();
    } else {
      const delta = e.deltaY < 0 ? 3 : -3;
      this.params.size = clamp(this.params.size + delta, 4, 96);
      if (this.sizeCtrl) { this.sizeCtrl.inp.value = String(this.params.size); this.sizeCtrl.val.textContent = `${Math.round(this.params.size)}`; }
      this.drawOverlay();
    }
  }

  onKeyDown(e){
    if (!this.editor?.overlay) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === 'v' || e.key === 'V') {
      if (this.activeTool !== 'select') { e.preventDefault(); this.setTool('select'); }
    } else if (e.key === '[') {
      if (this.activeTool !== 'select') {
        e.preventDefault();
        this.params.size = clamp(this.params.size - 4, 4, 96);
        if (this.sizeCtrl) { this.sizeCtrl.inp.value = String(this.params.size); this.sizeCtrl.val.textContent = `${Math.round(this.params.size)}`; }
        this.drawOverlay();
      }
    } else if (e.key === ']') {
      if (this.activeTool !== 'select') {
        e.preventDefault();
        this.params.size = clamp(this.params.size + 4, 4, 96);
        if (this.sizeCtrl) { this.sizeCtrl.inp.value = String(this.params.size); this.sizeCtrl.val.textContent = `${Math.round(this.params.size)}`; }
        this.drawOverlay();
      }
    }
  }

  /* ---------- 60-fps Transparent Overlay Drawing ---------- */
  buildStampGhost(st){
    const key = st.id + ':' + st.width + 'x' + st.height;
    if (this.stampGhostCanvas && this.stampGhostId === key) return this.stampGhostCanvas;
    const c = document.createElement('canvas');
    c.width = st.width;
    c.height = st.height;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(st.width, st.height);
    const d = img.data;
    for (let i = 0; i < st.data.length; i++) {
      const a = clamp(st.data[i], 0, 1);
      d[i * 4] = 56;
      d[i * 4 + 1] = 232;
      d[i * 4 + 2] = 248;
      d[i * 4 + 3] = Math.round(a * 175);
    }
    ctx.putImageData(img, 0, 0);
    this.stampGhostCanvas = c;
    this.stampGhostId = key;
    return c;
  }

  drawOverlay(){
    const ov = this.overlayCanvas;
    const ctx = this.overlayCtx;
    if (!ov || !ctx) return;
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = ov.width / dpr;
    const h = ov.height / dpr;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // 1. Subtle session range boundary ticks if active edits exist
    const s = this.session;
    const doc = this.editor?.doc;
    if (s && doc && s.grid?.hasEdits && doc.viewport) {
      const vp = doc.viewport;
      const span = Math.max(1, vp.end - vp.start);
      const x0 = clamp(((s.rangeStart - vp.start) / span) * w, 0, w);
      const x1 = clamp(((s.rangeEnd - vp.start) / span) * w, 0, w);
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x0 + 0.5, 0); ctx.lineTo(x0 + 0.5, h);
      ctx.moveTo(x1 - 0.5, 0); ctx.lineTo(x1 - 0.5, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. Morph vector trails during active drag (clear preview affordance before Worker finishes)
    if (this.morphVectors.length) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const v of this.morphVectors) {
        ctx.moveTo(v.x0, v.y0);
        ctx.lineTo(v.x1, v.y1);
      }
      ctx.stroke();
    }

    // 3. Line preview during drag
    if (this.dragging && this.activeTool === 'line' && this.dragStartPt && this.lastPt) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.9)';
      ctx.lineWidth = Math.max(1.5, this.params.size * 0.2);
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(this.dragStartPt.px, this.dragStartPt.py);
      ctx.lineTo(this.lastPt.px, this.lastPt.py);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 4. Wave-Capture selection rectangle
    if (this.captureRect) {
      const r = this.captureRect;
      const rx = Math.min(r.x0, r.x1), ry = Math.min(r.y0, r.y1);
      const rw = Math.abs(r.x1 - r.x0), rh = Math.abs(r.y1 - r.y0);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.14)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(rx + 0.5, ry + 0.5, rw, rh);
      ctx.setLineDash([]);
    }

    // 5. Live brush cursor / rotated stamp ghost + frequency HUD readout
    const pt = this.hoverPt;
    if (pt && this.activeTool !== 'select' && !this.stamp.capturing) {
      if (this.activeTool === 'stamp') {
        const st = this.currentStamp();
        if (st && s && doc?.viewport) {
          const ghost = this.buildStampGhost(st);
          const vpDur = Math.max(0.01, (doc.viewport.end - doc.viewport.start) / Math.max(1, doc.sampleRate));
          const stampSec = st.nativeCols ? (st.nativeCols * Core().HOP / s.sampleRate) : 0.65;
          const stampOct = st.nativeRows ? (st.nativeRows / ((Core().LOG_ROWS - 1) * (Math.LN2 / s.logMap.logRatio))) : 2.2;
          const totalOct = s.logMap.logRatio / Math.LN2;
          const gw = Math.max(10, (stampSec / vpDur) * w * this.stamp.scaleX);
          const gh = Math.max(10, (stampOct / totalOct) * pt.laneH * this.stamp.scaleY);
          const drawAt = (cy, laneIdx) => {
            ctx.save();
            ctx.beginPath();
            ctx.rect(0, laneIdx * pt.laneH, w, pt.laneH);
            ctx.clip();
            ctx.translate(pt.px, cy);
            ctx.rotate((this.stamp.rotationDeg * Math.PI) / 180);
            ctx.scale(this.stamp.flipX ? -1 : 1, this.stamp.flipY ? -1 : 1);
            ctx.drawImage(ghost, -gw * 0.5, -gh * 0.5, gw, gh);
            ctx.strokeStyle = 'rgba(103, 232, 249, 0.7)';
            ctx.lineWidth = 1;
            ctx.strokeRect(-gw * 0.5, -gh * 0.5, gw, gh);
            ctx.restore();
          };
          drawAt(pt.py, pt.laneIdx);
          if (pt.lanes === 2 && this.channelMode() === 'all') {
            const otherLane = pt.laneIdx === 0 ? 1 : 0;
            drawAt(pt.laneIdx === 0 ? pt.py + pt.laneH : pt.py - pt.laneH, otherLane);
          }
        }
      } else {
        const rx = Math.max(4, this.params.size * 0.55);
        const ry = Math.max(4, this.params.size * 0.55 * (pt.laneH / 120));
        const drawBrushRing = (cy, laneIdx, alpha) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, laneIdx * pt.laneH, w, pt.laneH);
          ctx.clip();
          ctx.strokeStyle = this.activeTool === 'eraser'
            ? `rgba(248, 113, 113, ${alpha})`
            : this.activeTool === 'morph'
            ? `rgba(196, 167, 255, ${alpha})`
            : `rgba(103, 232, 249, ${alpha})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(pt.px, cy, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Expand / Pinch directional arrows inside morph ring
          if (this.activeTool === 'morph' && (this.morphSubMode === 'expand' || this.morphSubMode === 'pinch')) {
            const dir = this.morphSubMode === 'expand' ? 1 : -1;
            ctx.beginPath();
            ctx.moveTo(pt.px, cy - 3); ctx.lineTo(pt.px, cy - Math.max(6, ry * 0.7) * dir);
            ctx.moveTo(pt.px, cy + 3); ctx.lineTo(pt.px, cy + Math.max(6, ry * 0.7) * dir);
            ctx.stroke();
          }
          // Fine center crosshair
          ctx.beginPath();
          ctx.moveTo(pt.px - 3, cy); ctx.lineTo(pt.px + 3, cy);
          ctx.moveTo(pt.px, cy - 3); ctx.lineTo(pt.px, cy + 3);
          ctx.stroke();
          ctx.restore();
        };
        drawBrushRing(pt.py, pt.laneIdx, 0.9);
        if (pt.lanes === 2 && this.channelMode() === 'all') {
          const otherLane = pt.laneIdx === 0 ? 1 : 0;
          drawBrushRing(pt.laneIdx === 0 ? pt.py + pt.laneH : pt.py - pt.laneH, otherLane, 0.45);
        }
      }

      // Crisp frequency + note coordinate label
      const noteTxt = hzToNoteLabel(pt.hz);
      if (noteTxt) {
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        const tw = ctx.measureText(noteTxt).width + 10;
        const bx = pt.px + 14 + tw > w ? pt.px - tw - 10 : pt.px + 14;
        const by = clamp(pt.py - 12, 4, h - 20);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
        ctx.fillRect(bx, by, tw, 16);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, 15);
        ctx.fillStyle = '#e2e8f0';
        ctx.textBaseline = 'middle';
        ctx.fillText(noteTxt, bx + 5, by + 8.5);
      }
    }

    // 6. Subtle 2-px bottom progress hairline while Worker synthesizes
    if (s && s.rendering) {
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, h - 2, w, 2);
    }

    ctx.restore();
  }

  dispose(){
    if (this.pendingRenderTimer) clearTimeout(this.pendingRenderTimer);
    root.removeEventListener('keydown', this.keyDownHandler, false);
    this.overlayObserver?.disconnect();
    this.worker?.terminate();
    this.worker = null;
    this.toolsBar?.remove();
    this.paramBar?.remove();
    this.overlayCanvas?.remove();
  }
}

function attach(editor){
  if (!editor) return null;
  let ctrl = controllers.get(editor);
  if (!ctrl) {
    ctrl = new SpectralPaintController(editor);
    controllers.set(editor, ctrl);
  } else {
    ctrl.mountUI();
    ctrl.onDocumentChanged();
  }
  activeController = ctrl;
  return ctrl;
}

let activeController = null;
function get(editor){ return editor ? controllers.get(editor) || null : null; }
function getActivePreviewAsset(sourceAsset){
  const ctrl = activeController;
  if (!ctrl || !ctrl.editor?.overlay || !ctrl.hasActiveEdits()) return null;
  const pa = ctrl.getPreviewAsset();
  if (!pa) return null;
  if (sourceAsset && pa.__baseSourceAsset && pa.__baseSourceAsset !== sourceAsset) return null;
  return pa;
}

root.__XenSpectralPaintUI = Object.freeze({ attach, get, getActivePreviewAsset, TOOL_DEFS, RESYNTH_MODES, MORPH_MODES });
})(typeof window !== 'undefined' ? window : globalThis);
